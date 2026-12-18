"""DUELS 1v1/2v2/3v3 실시간 대전(사용자 요청 — "2대2 및 3대3도 추가해줘") — 웹소켓
매치메이킹 + 중계.

`server.py`의 `DuelsHandler.do_GET`이 경로 `/ws`를 여기 `handle()`로 넘긴다. Flask/외부
패키지 없이 표준 라이브러리만으로 RFC6455 웹소켓 핸드셰이크와 텍스트(JSON) 프레임
read/write를 직접 구현한다(2. 개발/3. 서버 기술 선택.md 참고).

판정 권위 모델: **클라이언트 신뢰 + 서버는 중계만.** 이 모듈은 방 안 소켓들 사이 메시지를
그대로 전달할 뿐 위치·데미지를 검증/재계산하지 않는다. 완전한 서버 권위(치트 방지)는 로드맵
"그 이후" 항목으로 의도적으로 범위 밖에 뒀다.

`http.server.ThreadingHTTPServer`가 연결마다 스레드를 주므로, 이 모듈의 `handle()`은 매치가
끝날 때까지(몇 분) 그 스레드를 블로킹 루프로 붙들고 있는다 — `daemon_threads`가 기본 True라
다른 접속을 막지 않는다.

팀 매치메이킹(0. 설계/2. 게임 시스템.md "팀전 매치메이킹" 참고): teamSize(1/2/3)별로 큐를
따로 두고, 큐에는 **묶음** 단위로 들어간다 — 혼자 들어온 사람은 1명짜리 묶음, 친구와 방을
만들어 같이 들어온 사람들은(0. 설계/11. 친구.md "초대와 방", party.py) 2~3명짜리 묶음이다.
묶음은 **절대 쪼개지지 않고 같은 팀**이 된다. 묶음들의 인원 합이 2×teamSize가 되고 두 팀으로
정확히 나눠지는 조합을 먼저 온 순서대로 찾고, 나누는 방법이 여럿이면 양 팀 랭크 포인트
합이 가장 비슷한 쪽을 고른다(_split_teams). 랭크 포인트 산정(개인 티어 vs 상대
팀 평균 티어)은 클라이언트(src/ranks.js의 computeRankDelta, src/profile.js의
applyRankResult)가 한다 — 서버는 매칭 시점의 랭크 포인트만 속일 수 없게 알려줄 뿐이다.

매치 종류(mode)는 둘이다 — **랭크전**("ranked")과 **일반 매치**("normal", 사용자 요청 — "다른
계정들을 봇 매치 못함. 일반 매치로 대체되서 사람 잡힘", 0. 설계/2. 게임 시스템.md "일반 매치").
대기열은 (종류, 인원)마다 따로다. 일반 매치는 랭크 포인트가 움직이지 않으므로 랭크 범위
(MAX_RANK_GAP)를 보지 않고 먼저 온 사람끼리 바로 잡는다 — 팀을 나눌 때 양 팀 점수 합을
비슷하게 맞추는 것(_split_teams)은 똑같이 한다.
"""

import base64
import collections
import hashlib
import json
from datetime import datetime
import random
import sqlite3
import struct
import threading
import time
import uuid

import clubs
import anticheat
import currency
from urllib.parse import parse_qs, urlsplit

import admin
import balance
import maps
import matches
import party
import rank_rules
import ranks
import season

WS_GUID = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11"

# 스토퍼(1. 게임/src/config.js의 stopper.rootSeconds — 사용자 확정 "1.75초 동안 제자리에 묶어놓을")가 피격 통보로 실어
# 보내는 묶는 시간의 상한. 같은 값으로 유지한다.
STOPPER_ROOT_MAX = 1.75

# 바늘(1. 게임/src/config.js의 needle — 사용자 요청 "설치한 사람 외의 다른 사람이 밟으면 3데미지가 들어간다. (아군도 들어감)").
# 깐 사람의 게임이 찔렀다고 알리면(needle_hit) 서버가 피해량을 정해 그 사람에게 보낸다 — 아군에게도 간다(hit는 적에게만 간다).
# 고친 게임이 아군을 마구 찌르지 못하게: 피해량은 무기 표의 값(관리자 밸런스 패치 포함 — balance.weapon_value), 알린 적 있는 바늘만,
# 한 바늘이 한 사람을 한 번 솟을 때(나와 있는 시간 + 사라져 있는 시간) 한 번만.
NEEDLE_DEFAULTS = {"damage": 3, "upTime": 2, "downTime": 2}
NEEDLE_DAMAGE_MAX = 50  # 패치로 무엇을 넣어도 한 번에 이보다 크게는 보내지 않는다
NEEDLE_MAX_PER_ROOM = 1000  # 한 사람이 한 방에서 알릴 수 있는 바늘 수(매치마다 100개 · 3판 · 넉넉히)

# polls.py와 같은 이유로 server.py에서 가져오지 않고 여기 따로 둔다(순환 참조 방지) —
# 서버 일시정지 중에도 관리자 본인의 매치메이킹은 막지 않는다(사용자 요청 — "관리자
# 계정인 wkjwjn만 서버 일시정지를 해도 할수 있게").
ADMIN_USERNAME = "wkjwjn"

# 랭크전 매치메이킹 범위: 내 rankIndex ± MAX_RANK_GAP(0. 설계/4. 랭크 시스템.md의 랭크별
# 매치 범위 표를 대입해 검증한 결과 이 공식 하나로 정확히 재현된다). 2v2/3v3도 같은
# 공식을 그대로 쓴다 — 큐에 들어온 순서(FIFO)대로, 이 범위 안에 드는 사람만 같은 방에
# 넣는다.
MAX_RANK_GAP = 2

_db_path = None

# 동시 접근 보호 대상: teamSize별 대기열, 방(room_id -> {"members": {username: _Conn},
# "teams": {username: "A"/"B"}}), 유저 -> 방 매핑. 락은 이 dict/list들을 건드리는 짧은
# 구간에만 걸고, 실제 소켓 전송(블로킹 I/O)은 락 밖에서 한다.
_lock = threading.Lock()
# (종류, teamSize) -> [묶음, ...]. 묶음 = {"members": [(username, _Conn, rank_index, rank_points), ...],
#   "rank_index": 묶음에서 가장 높은 랭크 단계, "party": 방 id 또는 None, "search_id": 방의 찾기 번호}
_waiting = {("ranked", 1): [], ("ranked", 2): [], ("ranked", 3): [],
            ("normal", 1): [], ("normal", 2): [], ("normal", 3): []}
_rooms = {}  # room_id -> {"members": {username: _Conn}, "teams": {username: "A"|"B"}}
_player_room = {}  # username -> room_id
# 방(파티)으로 찾는 중인데 아직 팀원이 다 웹소켓으로 들어오지 않은 묶음 — 다 모여야 대기열에
# 들어간다. party_id -> {"teamSize", "mode", "searchId", "members": {username: (_Conn, rank_index, rank_points)}}
_party_pending = {}

# ── 관전 (0. 설계/12. 전적과 관전.md) ─────────────────────────────────────────
# 관전자는 방 안에서 오가는 중계(위치·사망·스코어)를 **서버에서 5초 늦춰** 받는다(사용자 확정 —
# "다른 사람이 관전할때는 5초 정도의 딜레이가 있다. 이는 미리 알려주는것을 방지하기 위해"). 지연을
# 클라이언트에 맡기면 코드를 고쳐 실시간으로 볼 수 있으므로 서버가 강제한다 — 관전 소켓에는 5초가
# 지난 메시지만 나간다.
SPECTATE_DELAY = 5.0
# 방마다 최근 이만큼의 중계를 들고 있는다 — 관전자가 막 들어왔을 때 "5초 전 그 순간"부터 바로
# 보여 주려면, 들어온 시각보다 앞선 메시지가 필요하다(없으면 5초 동안 빈 화면이다).
SPECTATE_HISTORY = SPECTATE_DELAY + 1.5
MAX_SPECTATORS = 10  # 한 방의 관전자 수 상한 — 관전자마다 초당 수십 개 메시지를 따로 보낸다

MODES = ("ranked", "normal")
# 매치 맵 — 방을 만들 때 서버가 고른다. 랭크전은 기존 다섯 맵만 나온다(사용자 확정 — "랭크는 현재 있는 맵 5개만 할 수
# 있다"), 일반 매치에는 오로라 설원이 더해진다. id는 1. 게임/src/main.js의 MAP_CYCLE과 같다.
RANKED_MAPS = ("basic", "sniper", "neon", "universe", "sakura")
NORMAL_MAPS = RANKED_MAPS + ("frost", "harbor", "plains")  # 일반 매치 전용 — 오로라 설원, 항구 야적장, 바람의 평원(사용자 확정: 랭크전은 기존 다섯 맵만)


def _pick_map(mode):
    return random.choice(NORMAL_MAPS if mode == "normal" else RANKED_MAPS)


MODE_KIND = {"ranked": "pvp", "normal": "normal"}  # 전적(matches.py)에 남기는 kind

# 커스텀 맵 대전 — 방 코드로 모이는 연습 매치(0. 설계/6. 맵/6. 맵 메이커.md). 대기열을 거치지 않고, 전적에 남기지 않으며,
# 랭크전·일반 매치의 맵 목록에는 들어가지 않는다. 방 코드는 말로 불러 주기 쉽게 맵 코드보다 짧다.
CUSTOM_ROOM_CODE_LENGTH = 5
_custom_rooms = {}  # 방 코드 -> {"code", "mapCode", "mapData", "teamSize", "host", "players": [(이름, 연결, 랭크 포인트)]}
_custom_by_user = {}  # 이름 -> 방 코드


def _custom_status(room):
    return {
        "type": "custom_room", "code": room["code"], "joined": len(room["players"]),
        "total": room["teamSize"] * 2, "name": room["mapData"].get("name"), "host": room["host"],
    }


def _custom_leave_locked(username):
    """대기 중인 방에서 뺀다 — 방장이 나가면 방이 없어진다. 소식을 전할 (연결, 메시지) 목록을 돌려준다."""
    code = _custom_by_user.pop(username, None)
    room = _custom_rooms.get(code)
    if room is None:
        return []
    room["players"] = [p for p in room["players"] if p[0] != username]
    if room["host"] == username or not room["players"]:
        _custom_rooms.pop(code, None)
        for p in room["players"]:
            _custom_by_user.pop(p[0], None)
        return [(p[1], {"type": "error", "message": "방장이 방을 닫았습니다."}) for p in room["players"]]
    status = _custom_status(room)
    return [(p[1], status) for p in room["players"]]


def _custom_create(username, conn, rank_points, map_code, team_size):
    data, error = maps.load_for_room(username, map_code)
    if error:
        return [(conn, {"type": "error", "message": error})]
    with _lock:
        if username in _player_room or username in _custom_by_user:
            return [(conn, {"type": "error", "message": "이미 매치나 방에 있습니다."})]
        code = maps.new_code(CUSTOM_ROOM_CODE_LENGTH)
        while code in _custom_rooms:
            code = maps.new_code(CUSTOM_ROOM_CODE_LENGTH)
        room = {
            "code": code, "mapCode": map_code, "mapData": data, "teamSize": team_size, "host": username,
            "players": [(username, conn, rank_points)],
        }
        _custom_rooms[code] = room
        _custom_by_user[username] = code
        return [(conn, _custom_status(room))]


def _custom_join(username, conn, rank_points, code):
    with _lock:
        room = _custom_rooms.get(code)
        if room is None:
            return [(conn, {"type": "error", "message": "방을 찾을 수 없습니다."})]
        if username in _player_room or username in _custom_by_user:
            return [(conn, {"type": "error", "message": "이미 매치나 방에 있습니다."})]
        room["players"].append((username, conn, rank_points))
        _custom_by_user[username] = code
        if len(room["players"]) < room["teamSize"] * 2:
            status = _custom_status(room)
            return [(p[1], status) for p in room["players"]]
        return _custom_start_locked(room)


def _custom_start_locked(room):
    """인원이 찼다 — 들어온 차례대로 번갈아 두 팀이 된다."""
    _custom_rooms.pop(room["code"], None)
    team_a = room["players"][0::2]
    team_b = room["players"][1::2]
    map_id = f"custom:{room['mapCode']}"
    room_id = str(uuid.uuid4())
    _rooms[room_id] = {
        "id": room_id,
        "members": {p[0]: p[1] for p in room["players"]},
        "teams": {**{p[0]: "A" for p in team_a}, **{p[0]: "B" for p in team_b}},
        "teamSize": room["teamSize"],
        "mode": "custom",
        "map": map_id,
        "mapData": room["mapData"],
        "startedAt": time.time(),
        "roster": {
            "A": [_roster_entry(p[0], p[2]) for p in team_a],
            "B": [_roster_entry(p[0], p[2]) for p in team_b],
        },
        "history": collections.deque(),
        "spectators": [],
        "status": None,
    }
    start_at = time.time() + 2.0
    messages = []
    for p in room["players"]:
        _custom_by_user.pop(p[0], None)
        _player_room[p[0]] = room_id
        p[1].room_id = room_id
        p[1].custom = True
        mine, enemy = (team_a, team_b) if p in team_a else (team_b, team_a)
        messages.append((p[1], {
            "type": "matched", "startAt": start_at, "matchId": room_id, "mode": "custom",
            "map": map_id, "mapData": room["mapData"],
            "side": "A" if mine is team_a else "B",
            "mySlot": mine.index(p),
            "teammates": [_roster_entry(m[0], m[2]) for m in mine if m[0] != p[0]],
            "enemyTeam": [_roster_entry(e[0], e[2]) for e in enemy],
        }))
    threading.Thread(target=_count_play, args=(room["mapCode"],), daemon=True).start()
    return messages


def _count_play(map_code):
    try:
        maps.record_play(map_code)
    except Exception as err:  # 판수가 안 올라간다고 매치를 못 하면 안 된다
        print(f"[match] 맵 판수를 세지 못했습니다: {err}")


def _mode(value):
    """클라이언트가 보낸 종류 — 없거나 이상하면 랭크전(예전 클라이언트는 이 값을 안 보낸다)."""
    return value if value in MODES else "ranked"


# 묶음 매칭에서 "몇 개 묶음까지 조합을 따져 볼지" — 대기열 앞쪽 12개면 2^12 = 4096가지라
# 순식간이고, 그보다 뒤에 선 묶음은 앞 묶음이 빠지면 자연히 앞으로 온다.
_PICK_WINDOW = 12


def init(db_path):
    global _db_path
    _db_path = db_path


# 시작 메뉴에 "지금 1v1 대기/대전 중" 인원수를 보여주기 위한 조회 함수 — server.py의
# /api/online-count 가 부른다. teamSize 구분 없이 대기열 전체 + 방에 들어가 있는 인원을
# 합친다(봇 연습 모드는 서버와 연결이 아예 없어 카운트에 포함되지 않는다 — 사용자와
# 확인한 범위).
def online_count():
    with _lock:
        waiting_count = sum(len(g["members"]) for bucket in _waiting.values() for g in bucket)
        pending_count = sum(len(p["members"]) for p in _party_pending.values())
        room_count = sum(len(room["members"]) for room in _rooms.values())
        return waiting_count + pending_count + room_count


# 관리자 현황판(/api/admin/online-users)용 — 지금 대기열/방에 있는 유저 이름과 상태를
# 돌려준다. 메뉴/상점처럼 소켓 연결이 없는 사람은 여기 안 잡히고 admin.py의 하트비트로만
# 잡히므로, server.py가 이 목록과 admin.online_usernames()를 합쳐서 보여준다.
def active_sessions():
    with _lock:
        result = []
        for (mode, team_size), bucket in _waiting.items():
            for group in bucket:
                for (username, _conn, _rank_index, _rank_points) in group["members"]:
                    result.append({"username": username, "status": "queue", "teamSize": team_size, "mode": mode})
        for pending in _party_pending.values():
            for username in pending["members"]:
                result.append({"username": username, "status": "queue", "teamSize": pending["teamSize"],
                               "mode": pending.get("mode", "ranked")})
        for room in _rooms.values():
            for username in room["members"]:
                result.append({"username": username, "status": "match", "teamSize": None,
                               "mode": room.get("mode", "ranked")})
        return result


def is_busy(username):
    """대기열 · 파티 대기 · 대전 방 · 커스텀 방 중 하나에 있나 — 이름 바꾸기(server.py의 handle_account_rename)가 막는다.
    매치 도중에 이름이 바뀌면 방 명단 · 점수 · 결과 기록이 옛 이름으로 남아 어긋난다."""
    with _lock:
        if username in _player_room or username in _custom_by_user:
            return True
        if any(username in pending["members"] for pending in _party_pending.values()):
            return True
        return any(m[0] == username for bucket in _waiting.values() for group in bucket for m in group["members"])


# 관리자가 서버를 일시정지하면(server.py의 handle_admin_pause) 지금 대기열/방에 있는 모든
# 연결에 즉시 알린다 — 받은 클라이언트(src/multiplayer.js의 onServerPaused)가 스스로
# 매치를 정리하고 연결을 끊는다. 여기서 직접 소켓을 닫지 않는 이유는 이 프로젝트의 다른
# 이탈 처리(_cleanup)와 같은 모델을 쓰기 위해서다 — 클라이언트가 "leave"를 보내거나
# 연결을 끊으면 각자의 핸들러 스레드가 알아서 정리한다. 관리자 본인의 연결은 빼고
# 보낸다 — 일시정지 중에도 관리자는 예외라 매치가 중간에 끊기면 안 된다(사용자 요청,
# 위 ADMIN_USERNAME 참고).
def broadcast_pause(message):
    with _lock:
        conns = []
        for bucket in _waiting.values():
            for group in bucket:
                conns.extend(m[1] for m in group["members"] if m[0] != ADMIN_USERNAME)
        for pending in _party_pending.values():
            conns.extend(c for name, (c, _ri, _rp) in pending["members"].items() if name != ADMIN_USERNAME)
        for room in _rooms.values():
            conns.extend(c for name, c in room["members"].items() if name != ADMIN_USERNAME)
        for room in _custom_rooms.values():
            conns.extend(p[1] for p in room["players"] if p[0] != ADMIN_USERNAME)
    for c in conns:
        c.send({"type": "server_paused", "message": message})


# ── 점검 예고(admin.start_maintenance) — 새 매치를 막고, 진행 중인 매치는 끝까지 둔다 ───────────────────────
# 문구는 서버가 보내는 다른 오류처럼 한글이다. 게임은 점검을 /api/server-status로 미리 알아 자기 언어로 먼저 막으므로
# (src/main.js의 findMatch), 이 문구는 그 사이에 들어온 요청에만 보인다.
MAINTENANCE_MESSAGE = "곧 서버 점검이 시작돼 새 매치를 시작할 수 없습니다. 점검이 끝난 뒤 다시 찾아 주세요."


def active_match_count():
    """지금 진행 중인 매치(대전 방) 수 — 점검 예고 중 배포 스크립트가 0이 되기를 기다린다(4. 배포/drain.py)."""
    with _lock:
        return len(_rooms)


def drain_waiting():
    """점검 예고가 켜지는 순간 — 대기열 · 친구 방 찾기 · 모이는 중인 대전 방을 모두 비우고 알린다. 받은 게임은 로비로 돌아간다
    (error · party_cancel 처리). 진행 중인 매치(_rooms)는 건드리지 않는다."""
    solo, parties = [], []
    with _lock:
        for bucket in _waiting.values():
            for group in bucket:
                if group.get("party"):
                    parties.append((group["party"], group.get("search_id"), [m[1] for m in group["members"]]))
                else:
                    solo.extend(m[1] for m in group["members"])
            bucket.clear()
        for party_id, pending in _party_pending.items():
            parties.append((party_id, pending.get("searchId"), [c for (c, _ri, _rp) in pending["members"].values()]))
        _party_pending.clear()
        for room in _custom_rooms.values():
            solo.extend(p[1] for p in room["players"])
        _custom_rooms.clear()
        _custom_by_user.clear()
    for c in solo:
        c.send({"type": "error", "message": MAINTENANCE_MESSAGE})
    for party_id, search_id, conns in parties:
        party.end_search(party_id, search_id)
        for c in conns:
            c.send({"type": "party_cancel", "reason": "maintenance", "message": MAINTENANCE_MESSAGE})


def _lookup_username(token):
    if not token or not _db_path:
        return None
    conn = sqlite3.connect(str(_db_path))
    conn.row_factory = sqlite3.Row
    try:
        row = conn.execute("SELECT username FROM sessions WHERE token = ?", (token,)).fetchone()
    finally:
        conn.close()
    return row["username"] if row else None


# 랭크전(="대전 찾기") 매치메이킹에 쓸 랭크 포인트 — 클라이언트가 아니라 서버가 DB에서
# 직접 읽는다. 상대가 자기 랭크를 속여서 유리한 상대를 고를 수 없게 하려는 것이다
# (2. 개발/3. 서버 기술 선택.md "실시간 대전" 절의 판정 권위 원칙과 같은 이유).
def _lookup_profile(username):
    conn = sqlite3.connect(str(_db_path))
    conn.row_factory = sqlite3.Row
    try:
        row = conn.execute("SELECT data FROM profiles WHERE username = ?", (username,)).fetchone()
    finally:
        conn.close()
    try:
        return json.loads(row["data"]) if row else {}
    except (json.JSONDecodeError, TypeError):
        return {}


# 매치 명단 한 줄 — 이름 · 랭크 포인트 · 단 칭호(0. 설계/21. 업적과 칭호.md). 칭호는 매치가 잡히는 순간 DB에서 읽는다 — 접속한
# 뒤에 칭호를 바꿔도 다음 매치에 맞게 보인다. 모양이 이상하면 빈 값(게임은 모르는 칭호를 그리지 않는다).
def _lookup_title(username):
    title = _lookup_profile(username).get("title")
    return title if isinstance(title, str) and 0 < len(title) <= 40 and title.isascii() and title.isalnum() else ""


def _lookup_frame(username):
    frame = _lookup_profile(username).get("frame")
    return frame if isinstance(frame, str) and 0 < len(frame) <= 40 and frame.isascii() and frame.isalnum() else ""


def _roster_entry(username, rank_points):
    # clubTag — 클럽 태그(0. 설계/17. 클럽.md "태그"). 게임이 명단을 받자마자 "태그/ 이름"으로 그린다(따로 묻지 않아도 되게).
    # frame — 단 테두리(시즌 프로 · 엘리트, 0. 설계/21. 업적과 칭호.md). 매치 성사 카드의 아바타에 두른다.
    return {"username": username, "rankPoints": rank_points, "title": _lookup_title(username), "frame": _lookup_frame(username),
            "clubTag": clubs.tag_of(username)}


def _lookup_rank_points(username):
    # 상한(ranks.MAX_RANK_POINTS) 밖의 옛 값 · 숫자가 아닌 값도 여기서 바로잡는다 — 상대 화면에 "프로 3e+31"처럼 보이지 않게.
    return ranks.clamp_rank_points(_lookup_profile(username).get("rankPoints", 0)) or 0


def _account_age_days(username):
    """계정을 만든 지 며칠이 지났나(소수) — 모르면 None."""
    conn = sqlite3.connect(str(_db_path))
    conn.row_factory = sqlite3.Row
    try:
        row = conn.execute("SELECT created_at FROM accounts WHERE username = ?", (username,)).fetchone()
    finally:
        conn.close()
    if not row:
        return None
    try:
        created = datetime.fromisoformat(row["created_at"])
    except (TypeError, ValueError):
        return None
    now = datetime.now(created.tzinfo) if created.tzinfo else datetime.now()
    return (now - created).total_seconds() / 86400


def _ranked_entry_error(username, rank_index):
    """랭크전 참가 조건(사용자 확정 — 레벨 20 이상 · 계정 생성 3일 이후 · 슬롯별 무기, rank_rules.py)을 못 채웠으면 화면에
    띄울 문구, 채웠으면 None. 큐에 들어갈 때마다 DB의 지금 값으로 다시 본다 — 클라이언트 말만 믿지 않는다."""
    profile = _lookup_profile(username)
    try:
        level = int(profile.get("level", 1))
    except (TypeError, ValueError):
        level = 1
    if level < rank_rules.MIN_LEVEL:
        return f"{username}님은 레벨 {rank_rules.MIN_LEVEL}부터 랭크전을 할 수 있습니다(지금 레벨 {level})."
    age = _account_age_days(username)
    if age is not None and age < rank_rules.MIN_ACCOUNT_DAYS:
        hours = max(1, int((rank_rules.MIN_ACCOUNT_DAYS - age) * 24 + 0.999))
        return f"{username}님은 계정을 만든 지 {rank_rules.MIN_ACCOUNT_DAYS}일이 지나야 랭크전을 할 수 있습니다({hours}시간 남음)."
    unlocked = profile.get("unlockedWeapons")
    short = rank_rules.missing_weapons(unlocked if isinstance(unlocked, list) else [], rank_index, season.current_season_number())
    if not short:
        return None
    detail = " · ".join(f"{slot}번 {have}/{need}개" for slot, (have, need) in sorted(short.items()))
    return f"{username}님은 랭크전에 필요한 무기가 부족합니다({detail}, 이번 시즌 무료 무기 포함)."


# json.loads의 parse_constant — NaN · Infinity는 표준 JSON이 아니라 받지 않는다(server.py의 reject_json_constant와 같다).
def _reject_json_constant(name):
    raise ValueError(f"JSON에 {name}은 쓸 수 없습니다")


def _do_handshake(handler):
    key = handler.headers.get("Sec-WebSocket-Key")
    if not key:
        handler.send_error(400, "Not a websocket handshake")  # HTTP 상태줄은 ASCII만
        return False
    accept = base64.b64encode(hashlib.sha1((key + WS_GUID).encode("ascii")).digest()).decode("ascii")
    handler.send_response(101, "Switching Protocols")
    handler.send_header("Upgrade", "websocket")
    handler.send_header("Connection", "Upgrade")
    handler.send_header("Sec-WebSocket-Accept", accept)
    handler.end_headers()
    return True


def _recv_exact(rfile, n):
    buf = b""
    while len(buf) < n:
        chunk = rfile.read(n - len(buf))
        if not chunk:
            raise ConnectionError("연결이 끊겼습니다")
        buf += chunk
    return buf


def _read_frame(rfile):
    b1, b2 = _recv_exact(rfile, 2)
    opcode = b1 & 0x0F
    masked = (b2 & 0x80) != 0
    length = b2 & 0x7F
    if length == 126:
        length = struct.unpack("!H", _recv_exact(rfile, 2))[0]
    elif length == 127:
        length = struct.unpack("!Q", _recv_exact(rfile, 8))[0]
    mask_key = _recv_exact(rfile, 4) if masked else None
    payload = _recv_exact(rfile, length) if length else b""
    if masked:
        payload = bytes(b ^ mask_key[i % 4] for i, b in enumerate(payload))
    return opcode, payload


def _write_frame(wfile, payload, opcode=0x1):
    length = len(payload)
    if length < 126:
        header = struct.pack("!BB", 0x80 | opcode, length)
    elif length < 65536:
        header = struct.pack("!BBH", 0x80 | opcode, 126, length)
    else:
        header = struct.pack("!BBQ", 0x80 | opcode, 127, length)
    wfile.write(header + payload)
    wfile.flush()


class _Conn:
    """한 웹소켓 연결의 송신 쪽. 2v2/3v3부터는 방 하나에 최대 6명까지 있을 수 있어 여러
    스레드가 같은 상대의 conn에 동시에 쓸 수 있다(예: 적 둘이 동시에 나를 맞혀 각자의
    스레드가 내 conn.send를 부르는 경우) — 그래서 send 자체에 락을 건다. 1v1 시절에는
    "한 소켓은 항상 상대방 스레드만 쓴다"는 전제로 락이 없었지만 더는 안전하지 않다."""

    def __init__(self, wfile):
        self.wfile = wfile
        self._send_lock = threading.Lock()
        # 이 연결이 들어간 방(= 전적 기록 id). 첫 사람이 나가면 방이 통째로 지워지므로
        # (_cleanup), 그 뒤에 도착하는 남은 사람의 결과 보고도 기록을 찾을 수 있게 따로 둔다.
        self.room_id = None
        self.custom = False  # 커스텀 맵 대전 — 전적과 안티치트 통계에 넣지 않는다

    def send(self, obj):
        try:
            with self._send_lock:
                # 큰 정수(9천조 넘는 랭크 포인트 등)는 문자열로 — 브라우저 숫자가 끝자리를 잃지 않게(currency.js_safe).
                _write_frame(self.wfile, json.dumps(currency.js_safe(obj), ensure_ascii=False).encode("utf-8"))
        except OSError:
            pass  # 상대가 이미 끊었으면 조용히 무시 — 다음 read에서 정리된다


def _other_members(username):
    """같은 방의 나머지 전원(팀원+적 모두) — state/death 브로드캐스트에 쓴다."""
    with _lock:
        room_id = _player_room.get(username)
        room = _rooms.get(room_id) if room_id else None
        if not room:
            return []
        return [c for name, c in room["members"].items() if name != username]


def _note_needle(username, needle_id):
    """username이 바늘 하나를 깔았다고 알렸다 — 방에 그 번호를 적는다(needle_hit가 알린 적 있는 바늘인지 본다). 더 못 깔면 False."""
    with _lock:
        room_id = _player_room.get(username)
        room = _rooms.get(room_id) if room_id else None
        if not room:
            return False
        placed = room.setdefault("needles", {}).setdefault(username, set())
        if needle_id not in placed and len(placed) >= NEEDLE_MAX_PER_ROOM:
            return False
        placed.add(needle_id)
        return True


def _needle_value(path):
    value = balance.weapon_value("needle", path, NEEDLE_DEFAULTS[path])
    return value if isinstance(value, (int, float)) and value >= 0 else NEEDLE_DEFAULTS[path]


def _needle_target(username, target_username, needle_id):
    """바늘 피해를 보낼 곳 — (소켓, 같은 팀인가) 또는 None. 같은 방의 **나 아닌 누구나**(아군 포함). 알린 적 없는 바늘이거나, 같은
    바늘이 같은 사람을 한 주기(나와 있는 + 사라져 있는 시간) 안에 또 찌르면 None."""
    cycle_ms = (_needle_value("upTime") + _needle_value("downTime")) * 1000
    now = _server_ms()
    with _lock:
        room_id = _player_room.get(username)
        room = _rooms.get(room_id) if room_id else None
        if not room or target_username == username:
            return None
        target_conn = room["members"].get(target_username)
        if not target_conn or needle_id not in room.get("needles", {}).get(username, ()):
            return None
        last = room.setdefault("needle_hits", {})
        key = (username, needle_id, target_username)
        # 0.8배 — 두 게임의 시계 · 전송 지연이 조금 달라도 제 주기의 찌르기는 지나가게.
        if now - last.get(key, -1e18) < cycle_ms * 0.8:
            return None
        if len(last) > 20000:
            last.clear()
        last[key] = now
        teams = room.get("teams", {})
        return target_conn, teams.get(username) is not None and teams.get(username) == teams.get(target_username)


def _member_conn(username, target_username):
    """같은 방 안에서 target_username 한 명의 소켓만 — hit처럼 특정 한 명에게만 보낼 때
    쓴다. 같은 방이 아니거나(이미 나갔거나 공격자가 방에 없으면) None.
    **상대 팀만** 돌려준다 — 게임은 적에게만 hit를 보낸다(src/main.js의 sendHit). 예전엔 자기 자신이나 팀원도 골라져,
    고친 클라이언트가 팀원을 쏘아 죽일 수 있었다."""
    with _lock:
        room_id = _player_room.get(username)
        room = _rooms.get(room_id) if room_id else None
        if not room:
            return None
        teams = room.get("teams", {})
        my_team, target_team = teams.get(username), teams.get(target_username)
        if my_team is None or target_team is None or my_team == target_team:
            return None
        return room["members"].get(target_username)


def _pull_group_locked(username):
    """username이 든 묶음(대기열) 또는 모이는 중인 방 묶음을 통째로 빼낸다(락 안에서).
    같이 빠지는 **다른** 팀원들의 소켓과 방 id를 돌려준다 — 묶음은 쪼개지지 않으므로 한 명이
    나가면 그 묶음은 대기열에 남을 수 없다."""
    for bucket in _waiting.values():
        for group in bucket:
            if any(m[0] == username for m in group["members"]):
                bucket.remove(group)
                others = [m[1] for m in group["members"] if m[0] != username]
                return others, group.get("party"), group.get("search_id")
    for party_id, pending in list(_party_pending.items()):
        if username in pending["members"]:
            _party_pending.pop(party_id)
            others = [c for name, (c, _ri, _rp) in pending["members"].items() if name != username]
            return others, party_id, pending["searchId"]
    return [], None, None


def _cancel_party_search(party_id, reason, message=None):
    """party.py가 부른다 — 찾는 도중 팀원이 거절·이탈해 방의 찾기가 취소됐을 때. 이미
    대기열(또는 모이는 중)에 들어가 있는 팀원 전원에게 party_cancel을 보내 대기실에서
    빼낸다(src/main.js의 onPartyCancel). message가 있으면 화면에 그 문구를 그대로 띄운다."""
    conns = []
    with _lock:
        pending = _party_pending.pop(party_id, None)
        if pending:
            conns.extend(c for (c, _ri, _rp) in pending["members"].values())
        for bucket in _waiting.values():
            for group in list(bucket):
                if group.get("party") == party_id:
                    bucket.remove(group)
                    conns.extend(m[1] for m in group["members"])
    for c in conns:
        c.send({"type": "party_cancel", "reason": reason, **({"message": message} if message else {})})


party.on_search_cancelled = _cancel_party_search


def _cleanup(username):
    """모든 teamSize 대기열/방에서 정리하고, 방에 있었다면 남은 전원(팀원+적)에게
    opponent_left를 알린다 — 누가 나갔는지는 username 필드로 알려준다(main.js가 그 사람이
    적인지 내 팀원인지 판단한다). 방(파티) 묶음으로 기다리던 중이었으면 같은 묶음의 팀원들도
    대기열에서 빠지고 party_cancel을 받는다."""
    remaining = []
    ended_room = None
    with _lock:
        custom_news = _custom_leave_locked(username)
        group_others, party_id, search_id = _pull_group_locked(username)
        room_id = _player_room.pop(username, None)
        if room_id and room_id in _rooms:
            room = _rooms.pop(room_id)
            ended_room = (room_id, room)
            for name, c in room["members"].items():
                if name == username:
                    continue
                _player_room.pop(name, None)
                remaining.append(c)
    for target, news in custom_news:
        target.send(news)
    if ended_room:
        # 전적 — 아직 결과 보고가 없었으면 "이탈"로 닫는다(나간 사람의 팀이 진다). 남은 사람에게
        # opponent_left를 보내기 **전에** 해야 한다 — 그 사람의 결과 보고가 이 뒤에 온다.
        # 커스텀 맵 대전은 연습이라 전적이 없다.
        if ended_room[1].get("mode") != "custom":
            try:
                matches.mark_left(ended_room[0], username)
            except Exception as err:
                print(f"[match] 전적을 닫지 못했습니다: {err}")
        _end_spectators(ended_room[1])
    if party_id:
        party.end_search(party_id, search_id)
    for c in group_others:
        c.send({"type": "party_cancel", "reason": "left", "username": username})
    for c in remaining:
        c.send({"type": "opponent_left", "username": username})


# ── 밴픽 · 3판2선 (0. 설계/4. 랭크 시스템.md "구역별 규칙") ──────────────────────────────────
# 랭크전은 판마다 시작 전에 무기를 밴한다(사용자 확정, 2026-11 — 모든 랭크). 양 팀이 **동시에**(서로의 밴을 모른 채) 30초 안에
# 팀당 3개 — 슬롯마다 1개씩 — 를 고르고, 밴된 무기는 그 판에서 **양 팀 모두** 못 쓴다(사용자 확정).
# 1명 팀은 혼자 3개, 2명 팀은 한 사람당 1개는 필수이고 남은 1개는 누구든, 3명 팀은 한 사람당 1개다.
# 서버가 판정 권위다 — 누가 무엇을 밴했는지, 언제 끝나는지를 모두가 같은 값으로 받아야 해서다.
# 시간 안에 못 고른 몫은 서버가 무작위로 채운다(필수 밴이니까).
#
# 다이아 이상은 여기에 3판2선이 붙는다 — 판마다 밴을 새로 하고 맵은 그대로다(사용자 확정 — "맵은 그대로 하되,
# 밴픽은 다시"). 판의 승패는 각 클라이언트가 정해 보고하고(game_end), 서버가 모아 시리즈 점수를 매긴다.
GAME_REPORT_WAIT = 5.0  # 한 사람이 판 결과를 보고한 뒤 나머지를 기다리는 시간
SERIES_BREAK = 4.0  # 판이 끝나고 다음 판 밴을 시작하기까지 — 결과를 볼 틈


def _team_members(room, team):
    return [name for name, side in room["teams"].items() if side == team]


def _begin_ban_locked(room, game):
    room["ban"] = {"game": game, "teams": {"A": {}, "B": {}}, "counts": {name: 0 for name in room["members"]}, "done": False}


def _schedule_ban_timeout(room_id, game):
    # 화면이 뜨는 데 걸리는 틈을 조금 더 준다 — 클라이언트의 시계가 0이 된 뒤에 서버가 마감한다.
    timer = threading.Timer(rank_rules.BAN_SECONDS + 1.5, _ban_timeout, args=(room_id, game))
    timer.daemon = True
    timer.start()


def _ban_team_update(room, team):
    ban = room["ban"]
    payload = {"type": "ban_update", "game": ban["game"], "teamBans": ban["teams"][team]}
    return [(room["members"][name], payload) for name in _team_members(room, team) if name in room["members"]]


def _apply_ban(username, slot, weapon):
    """한 사람의 밴 — 받아들였든 아니든 그 팀에 지금 팀 밴을 다시 알린다(화면을 서버 값에 맞춘다)."""
    with _lock:
        room = _rooms.get(_player_room.get(username))
        ban = room.get("ban") if room else None
        if not ban or ban["done"]:
            return []
        team = room["teams"][username]
        team_bans = ban["teams"][team]
        ok = slot in rank_rules.SLOT_WEAPONS and weapon in rank_rules.SLOT_WEAPONS[slot] and slot not in team_bans
        if ok:
            # 나머지 팀원 중 아직 하나도 못 한 사람이 있으면 그 사람 몫(1개씩)은 남겨 둔다.
            waiting = sum(1 for n in _team_members(room, team) if n != username and ban["counts"].get(n, 0) == 0)
            ok = 3 - (len(team_bans) + 1) >= waiting
        if not ok:
            return _ban_team_update(room, team)
        team_bans[slot] = {"weapon": weapon, "by": username}
        ban["counts"][username] = ban["counts"].get(username, 0) + 1
        messages = _ban_team_update(room, team)
        if all(len(ban["teams"][t]) == 3 for t in ("A", "B")):
            messages += _finish_ban_locked(room)
        return messages


def _finish_ban_locked(room):
    """밴을 마감한다 — 못 채운 몫은 무작위로 채우고, 양 팀의 밴을 모두에게 공개한다."""
    ban = room["ban"]
    for team in ("A", "B"):
        team_bans = ban["teams"][team]
        free_slots = lambda: [s for s in (1, 2, 3) if s not in team_bans]  # noqa: E731
        # 필수 밴(한 사람당 1개)을 못 한 사람 몫부터, 그다음 남은 칸을 채운다.
        for name in _team_members(room, team):
            if ban["counts"].get(name, 0) == 0 and free_slots():
                slot = random.choice(free_slots())
                team_bans[slot] = {"weapon": random.choice(rank_rules.SLOT_WEAPONS[slot]), "by": name, "auto": True}
                ban["counts"][name] = 1
        for slot in free_slots():
            team_bans[slot] = {"weapon": random.choice(rank_rules.SLOT_WEAPONS[slot]), "by": None, "auto": True}
    ban["done"] = True
    payload = {"type": "ban_done", "game": ban["game"], "bans": {t: ban["teams"][t] for t in ("A", "B")}}
    return [(c, payload) for c in room["members"].values()]


def _ban_timeout(room_id, game):
    with _lock:
        room = _rooms.get(room_id)
        ban = room.get("ban") if room else None
        if not ban or ban["game"] != game or ban["done"]:
            return
        messages = _finish_ban_locked(room)
    for target, payload in messages:
        target.send(payload)


def _report_game(username, game, winner):
    """3판2선 — 한 판의 결과 보고. 방 전원이 보고하면(또는 첫 보고 뒤 GAME_REPORT_WAIT초가 지나면) 정한다."""
    with _lock:
        room = _rooms.get(_player_room.get(username))
        series = room.get("series") if room else None
        if not series or series["over"] or game != series["game"]:
            return []
        first = not series["reports"]
        series["reports"][username] = winner if winner in ("A", "B") else None
        if len(series["reports"]) < len(room["members"]):
            if first:
                timer = threading.Timer(GAME_REPORT_WAIT, _resolve_game_late, args=(room["id"], game))
                timer.daemon = True
                timer.start()
            return []
        return _resolve_game_locked(room)


def _resolve_game_late(room_id, game):
    with _lock:
        room = _rooms.get(room_id)
        series = room.get("series") if room else None
        if not series or series["over"] or series["game"] != game or not series["reports"]:
            return
        messages = _resolve_game_locked(room)
    for target, payload in messages:
        target.send(payload)


def _resolve_game_locked(room):
    """보고를 모아 판의 승자를 정한다 — 가장 많이 나온 답, 동률이면 무승부. 시리즈가 끝났는지도 정한다."""
    series = room["series"]
    votes = collections.Counter(series["reports"].values())
    ranked_votes = votes.most_common()
    winner = ranked_votes[0][0]
    if len(ranked_votes) > 1 and ranked_votes[1][1] == ranked_votes[0][1]:
        winner = None
    game = series["game"]
    if winner:
        series["wins"][winner] += 1
    wins = series["wins"]
    best_of = room["rules"]["bestOf"]
    need = best_of // 2 + 1
    over = wins["A"] >= need or wins["B"] >= need or game >= best_of
    series_winner = "A" if wins["A"] > wins["B"] else "B" if wins["B"] > wins["A"] else None
    series["over"] = over
    series["game"] = game + 1
    series["reports"] = {}
    payload = {
        "type": "series", "game": game, "winner": winner, "wins": dict(wins), "over": over,
        "seriesWinner": series_winner if over else None, **({} if over else {"nextGame": game + 1, "breakSeconds": SERIES_BREAK}),
    }
    if not over:
        timer = threading.Timer(SERIES_BREAK, _start_next_game, args=(room["id"], game + 1))
        timer.daemon = True
        timer.start()
    return [(c, payload) for c in room["members"].values()]


def _start_next_game(room_id, game):
    with _lock:
        room = _rooms.get(room_id)
        series = room.get("series") if room else None
        if not series or series["over"] or series["game"] != game:
            return
        _begin_ban_locked(room, game)
        conns = list(room["members"].values())
    for c in conns:
        c.send({"type": "ban_start", "game": game, "seconds": rank_rules.BAN_SECONDS})
    _schedule_ban_timeout(room_id, game)


def _split_teams(groups, team_size):
    """묶음들을 쪼개지 않고 두 팀(각 team_size명)으로 나눈다. 나누는 방법이 여럿이면 양 팀의
    랭크 포인트 합이 가장 비슷한 쪽을 고른다 — 혼자 온 사람만 있으면 예전 스네이크 드래프트처럼
    양 팀 평균이 비슷하게 갈린다. 나눌 수 없으면 None."""
    best = None
    n = len(groups)
    for mask in range(1 << n):
        team_a = [g for i, g in enumerate(groups) if mask >> i & 1]
        team_b = [g for i, g in enumerate(groups) if not mask >> i & 1]
        if sum(len(g["members"]) for g in team_a) != team_size:
            continue
        if sum(len(g["members"]) for g in team_b) != team_size:
            continue
        gap = abs(
            sum(m[3] for g in team_a for m in g["members"])
            - sum(m[3] for g in team_b for m in g["members"])
        )
        if best is None or gap < best[0]:
            best = (gap, team_a, team_b)
    if best is None:
        return None
    return [m for g in best[1] for m in g["members"]], [m for g in best[2] for m in g["members"]]


def _pick_groups(candidates, group, team_size):
    """대기열 앞쪽 묶음(candidates, 먼저 온 순서) 중 새 묶음(group)과 함께 두 팀을 정확히
    채우는 조합을 찾는다 — 먼저 온 묶음이 들어간 조합을 우선한다(순번 합이 작은 쪽). 찾으면
    (고른 묶음들, A팀, B팀), 없으면 None."""
    need = team_size * 2 - len(group["members"])
    window = candidates[:_PICK_WINDOW]
    best = None
    for mask in range(1, 1 << len(window)):
        chosen = [g for i, g in enumerate(window) if mask >> i & 1]
        if sum(len(g["members"]) for g in chosen) != need:
            continue
        order = sum(i for i in range(len(window)) if mask >> i & 1)
        if best is not None and order >= best[0]:
            continue
        split = _split_teams(chosen + [group], team_size)
        if split:
            best = (order, chosen, split)
    if best is None:
        return None
    return best[1], best[2][0], best[2][1]


def _try_form_room(group, team_size, mode="ranked"):
    """묶음을 대기열에 넣거나, 조건이 맞으면 그 자리에서 방을 만든다. 방이 만들어졌으면 각
    플레이어에게 보낼 matched 메시지 목록 [(conn, payload), ...]을 돌려주고, 아니면
    (대기열에 들어갔을 뿐) None을 돌려준다. 실제 전송은 락 밖에서 한다."""
    names = {m[0] for m in group["members"]}
    with _lock:
        bucket = _waiting[(mode, team_size)]
        # 다른 종류·인원의 대기열에 서 있어도 중복이다 — 두 줄에 동시에 서면 두 방에 잡힌다.
        already_waiting = any(m[0] in names for b in _waiting.values() for g in b for m in g["members"])
        if any(n in _player_room for n in names) or already_waiting:
            return None  # 이미 대기/매치 중 — 중복 참가는 조용히 무시한다

        # 랭크 범위는 묶음의 **가장 높은** 랭크 단계로 잰다 — 높은 친구가 낮은 친구와 묶여
        # 낮은 판에 내려가 쉽게 이기는 길을 막는다(설계 결정). 일반 매치는 범위를 보지 않는다.
        # 랭크전은 ±2랭크 안이면서 **같은 구역**끼리만 만난다(사용자 확정 — "각 구역별로만 만날수 있다", rank_rules.py).
        # 구역은 규칙이 같은 둘(브론즈~에메랄드 밴픽 · 다이아 이상 밴픽 + 3판2선)이라 한 판 안의 규칙이 늘 같다.
        if mode == "ranked":
            zone = rank_rules.zone_for(group["rank_index"])
            candidates = [
                g for g in bucket
                if abs(g["rank_index"] - group["rank_index"]) <= MAX_RANK_GAP and rank_rules.zone_for(g["rank_index"]) == zone
            ]
        else:
            candidates = list(bucket)
        picked = _pick_groups(candidates, group, team_size)
        if picked is None:
            bucket.append(group)
            return None
        chosen, team_a, team_b = picked
        for g in chosen:
            bucket.remove(g)
        all_players = team_a + team_b
        # 구역 규칙(밴픽·3판2선) — 같은 구역끼리만 잡히므로 누구 랭크로 재도 같다. 일반 매치는 규칙이 없다.
        rules = rank_rules.rules_for(max(p[2] for p in all_players)) if mode == "ranked" else rank_rules.NO_RULES

        room_id = str(uuid.uuid4())
        _rooms[room_id] = {
            "id": room_id,
            "members": {p[0]: p[1] for p in all_players},
            "teams": {**{p[0]: "A" for p in team_a}, **{p[0]: "B" for p in team_b}},
            "teamSize": team_size,
            "mode": mode,
            "rules": rules,
            "series": {"game": 1, "wins": {"A": 0, "B": 0}, "reports": {}, "over": False} if rules["bestOf"] > 1 else None,
            "map": _pick_map(mode),
            "startedAt": time.time(),
            "roster": {
                "A": [_roster_entry(p[0], p[3]) for p in team_a],
                "B": [_roster_entry(p[0], p[3]) for p in team_b],
            },
            # 관전 — 최근 중계(시각, 메시지)와 관전자들, 마지막으로 보고된 스코어(A/B 기준).
            "history": collections.deque(),
            "spectators": [],
            "status": None,
        }
        for p in all_players:
            _player_room[p[0]] = room_id
            p[1].room_id = room_id
        if rules["bans"]:
            _begin_ban_locked(_rooms[room_id], 1)
        finished_parties = [(g["party"], g.get("search_id")) for g in chosen + [group] if g.get("party")]

    # 방(파티)의 찾기는 여기서 끝난다 — 방 자체는 남아 다음 판도 같이 찾을 수 있다.
    for party_id, search_id in finished_parties:
        party.end_search(party_id, search_id)

    # 전적 기록을 연다 — 누가 어느 팀이었고 그때 랭크 포인트가 얼마였는지는 서버가 DB에서 읽은
    # 값이라 속일 수 없다(matches.py). 결과는 끝날 때 각자 보고한다.
    try:
        room = _rooms.get(room_id)
        if room:
            matches.create(room_id, team_size, room["roster"]["A"], room["roster"]["B"], room["startedAt"],
                           kind=MODE_KIND[mode])
    except Exception as err:  # 전적이 안 남는다고 매치를 못 하면 안 된다
        print(f"[match] 전적 기록을 열지 못했습니다: {err}")

    start_at = time.time() + 2.0
    messages = []
    for p in all_players:
        name, p_conn = p[0], p[1]
        my_team = team_a if name in {m[0] for m in team_a} else team_b
        enemy_team = team_b if my_team is team_a else team_a
        my_slot = next(i for i, m in enumerate(my_team) if m[0] == name)
        messages.append((p_conn, {
            "type": "matched",
            "startAt": start_at,
            "matchId": room_id,
            # 랭크전이냐 일반 매치냐 — 클라이언트는 랭크전일 때만 랭크 포인트를 매긴다.
            "mode": mode,
            "map": _rooms[room_id]["map"],
            # 내 팀이 A인지 B인지 — A는 빨간 스폰, B는 파란 스폰에 선다(src/main.js). 예전엔 이
            # 값이 없어 **양 팀 모두 자기를 빨간 스폰에 세웠다**(같은 자리에서 시작하던 버그).
            "side": "A" if my_team is team_a else "B",
            "mySlot": my_slot,
            "teammates": [_roster_entry(m[0], m[3]) for m in my_team if m[0] != name],
            "enemyTeam": [_roster_entry(e[0], e[3]) for e in enemy_team],
            # 구역 규칙 — 밴픽이면 첫 판의 밴이 이 메시지와 함께 시작된다(아래 "밴픽").
            "rules": {"bans": rules["bans"], "bestOf": rules["bestOf"], "banSeconds": rank_rules.BAN_SECONDS},
            **({"ban": {"game": 1, "seconds": rank_rules.BAN_SECONDS}} if rules["bans"] else {}),
        }))
    if rules["bans"]:
        _schedule_ban_timeout(room_id, 1)
    return messages


def _party_conns(party_id, username, conn):
    """대기열에 막 들어간 방 묶음의 소켓 전부(방금 들어온 사람 포함)."""
    with _lock:
        for bucket in _waiting.values():
            for g in bucket:
                if g.get("party") == party_id:
                    return [m[1] for m in g["members"]]
    return [conn]


def _solo_group(username, conn, rank_index, rank_points):
    return {"members": [(username, conn, rank_index, rank_points)], "rank_index": rank_index, "party": None}


def _join_party_queue(username, conn, team_size, rank_index, rank_points, party_id, search_id, mode="ranked"):
    """방(파티)으로 찾는 팀원 한 명이 웹소켓으로 들어왔을 때 — 방의 찾기가 지금 유효한지
    확인하고 모이는 자리에 넣는다. 팀원이 다 모이면 한 묶음으로 대기열에 넣는다.
    돌려주는 값: ("error", 메시지) | ("waiting", (소켓들, 들어온 이름들, 정원)) |
    ("messages", [...]) | ("queued", None) | ("zone", 소켓들 — 랭크 구역이 다른 팀원이 섞였다)."""
    snap = party.party_of(username)
    if (not snap or snap["id"] != party_id or snap["status"] != "searching"
            or snap["searchId"] != search_id or snap["teamSize"] != team_size
            or snap.get("mode", "ranked") != mode):
        return ("error", "방의 매치 찾기가 이미 끝났거나 취소되었습니다.")
    with _lock:
        pending = _party_pending.get(party_id)
        if not pending or pending["searchId"] != search_id:
            pending = {"teamSize": team_size, "mode": mode, "searchId": search_id, "members": {}}
            _party_pending[party_id] = pending
        pending["members"][username] = (conn, rank_index, rank_points)
        if set(pending["members"]) != set(snap["members"]):
            # 아직 다 안 모였다 — 들어와 있는 사람들에게 "몇 명 들어왔는지"를 알린다.
            conns = [c for (c, _ri, _rp) in pending["members"].values()]
            return ("waiting", (conns, sorted(pending["members"]), len(snap["members"])))
        _party_pending.pop(party_id, None)
        # 방장이 앞에 오도록 방의 순서대로 — 팀 안 자리(mySlot) 순서가 방 순서와 같아진다.
        members = [(name, *pending["members"][name]) for name in snap["members"]]
        # 랭크전은 구역마다 따로 만나므로(rank_rules.py), 구역이 다른 친구끼리는 같이 찾을 수 없다.
        if mode == "ranked" and len({rank_rules.zone_for(m[2]) for m in members}) > 1:
            conns = [m[1] for m in members]
            return ("zone", conns)
    group = {
        "members": members,
        "rank_index": max(m[2] for m in members),
        "party": party_id,
        "search_id": search_id,
    }
    messages = _try_form_room(group, team_size, mode)
    return ("messages", messages) if messages else ("queued", None)


# ── 관전 ────────────────────────────────────────────────────────────────────
# 방 안의 중계를 시각과 함께 쌓아 두고(history), 관전자마다 자기 줄(queue)에 넣는다. 관전자
# 연결마다 작은 펌프 스레드가 돌며 **5초가 지난 것만** 보낸다(_pump). 막 들어온 관전자에게는
# 방의 최근 6.5초를 줄에 먼저 넣어 줘서, 5초 전 그 순간부터 곧바로 화면이 채워진다.

class _Spectator:
    def __init__(self, conn, username):
        self.conn = conn
        self.username = username
        self.queue = collections.deque()
        self.lock = threading.Lock()
        self.closed = False

    def push(self, t, msg):
        with self.lock:
            self.queue.append((t, msg))


def _pump(spec):
    while not spec.closed:
        cutoff = time.time() - SPECTATE_DELAY
        due = []
        with spec.lock:
            while spec.queue and spec.queue[0][0] <= cutoff:
                due.append(spec.queue.popleft()[1])
        for msg in due:
            spec.conn.send(msg)
            if msg.get("type") == "spectate_end":
                spec.closed = True
                break
        time.sleep(0.03)


def _record_for_spectators(username, msg, now=None):
    """username이 든 방의 최근 중계에 msg를 남기고, 그 방 관전자들의 줄에도 넣는다."""
    now = time.time() if now is None else now
    with _lock:
        room_id = _player_room.get(username)
        room = _rooms.get(room_id) if room_id else None
        if not room:
            return
        history = room["history"]
        history.append((now, msg))
        cutoff = now - SPECTATE_HISTORY
        while history and history[0][0] < cutoff:
            history.popleft()
        specs = list(room["spectators"])
    for spec in specs:
        spec.push(now, msg)


def _clamp_num(v, lo, hi):
    try:
        v = float(v)
    except (TypeError, ValueError):
        return None
    return max(lo, min(hi, v))


# 동시 사망 판정(0. 설계/2. 게임 시스템.md "동시 사망") — 라운드 승패는 화면마다 따로 정하므로, 두 사람이
# 거의 같은 순간에 죽었을 때 양쪽이 같은 답을 내려면 **같은 시계**가 필요하다. 그 시계가 이 서버다.
# 이 프로세스 안에서만 비교하므로 벽시계가 아닌 단조 시계를 쓴다(ms, 소수점 셋째 자리 = 1µs).
_DEATH_HIT_MAX_AGE_MS = 10_000  # 막타 시각(hitSt)이 이보다 오래됐거나 미래면 믿지 않고 받은 시각을 쓴다


def _server_ms():
    return round(time.monotonic() * 1000, 3)


def _death_time(msg):
    """사망 시각 — 상대에게 맞아 죽었으면 그 피격을 중계한 시각(hitSt), 스스로 죽었으면 death를 받은 지금."""
    now = _server_ms()
    hit_st = msg.get("hitSt")
    if isinstance(hit_st, (int, float)) and not isinstance(hit_st, bool) and now - _DEATH_HIT_MAX_AGE_MS <= hit_st <= now:
        return round(float(hit_st), 3)
    return now


def _clean_round_stats(msg):
    """상세 정보 표의 한 줄 — 킬·도움·데스·데미지. 숫자가 아니면 그 메시지를 버린다."""
    out = {}
    for key, top in (("k", 99), ("a", 99), ("d", 99), ("dmg", 1_000_000)):
        value = _clamp_num(msg.get(key), 0, top)
        if value is None:
            return None
        out[key] = int(value)
    return out


# 다른 사람 화면에 보여 주기만 하는 것들 — 메시지 종류별 벡터의 (이름, 상한). 피해는 쏜 사람이 hit로 보낸다.
_PROJECTILE_VECTORS = {
    "grenade": (("pos", 2000), ("vel", 400)),
    "rocket": (("pos", 2000), ("dir", 2)),
    "bomb": (("pos", 2000), ("vel", 400)),
    "c4": (("pos", 2000), ("dir", 2)),
}


def _clean_projectile(msg):
    """좌표는 맵을 크게 넘지 않게, 속도·방향은 넉넉히 위에서 자르고, 숫자가 아니면 그 메시지를 버린다."""
    out = {}
    for key, top in _PROJECTILE_VECTORS[msg.get("type")]:
        values = msg.get(key)
        if not isinstance(values, list) or len(values) != 3:
            return None
        clean = [_clamp_num(v, -top, top) for v in values]
        if None in clean:
            return None
        out[key] = clean
    skin = msg.get("skin")
    out["skin"] = skin if isinstance(skin, str) and len(skin) <= 32 else None
    # 지뢰(예전 C4)는 번호가 붙는다 — 밟혀 터졌다는 소식(c4_boom)이 어느 지뢰인지 가리킨다.
    if msg.get("type") == "c4":
        mine_id = msg.get("id")
        out["id"] = mine_id if isinstance(mine_id, int) and not isinstance(mine_id, bool) and 0 < mine_id < 1_000_000 else 0
    return out


def _record_status(username, msg):
    """클라이언트가 2초에 네 번 보내는 스코어·라운드 단계. 각자 "내 팀 : 상대" 기준으로 보내므로
    서버가 그 사람의 팀(A/B)에 맞춰 돌려 적는다. 다른 선수에게는 중계하지 않는다(관전 전용)."""
    sc = msg.get("sc")
    if not (isinstance(sc, list) and len(sc) == 2):
        return
    mine, theirs = _clamp_num(sc[0], 0, 99), _clamp_num(sc[1], 0, 99)
    if mine is None or theirs is None:
        return
    phase = msg.get("ph") if msg.get("ph") in ("countdown", "active", "transition", "matchEnd") else None
    with _lock:
        room_id = _player_room.get(username)
        room = _rooms.get(room_id) if room_id else None
        if not room:
            return
        team = room["teams"].get(username)
        a, b = (int(mine), int(theirs)) if team == "A" else (int(theirs), int(mine))
        status = {"a": a, "b": b, "phase": phase,
                  "cd": _clamp_num(msg.get("cd"), 0, 60), "mt": _clamp_num(msg.get("mt"), 0, 3600)}
        room["status"] = status
    _record_for_spectators(username, {"type": "spec_status", "from": username, **status})


def _end_spectators(room):
    """방이 깨졌다 — 관전자들 줄 끝에 "매치 종료"를 넣는다(이것도 5초 뒤에 도착한다)."""
    specs = list(room.get("spectators") or [])
    if not specs:
        return
    try:
        final = matches.result_of(room["id"])
    except Exception:
        final = None
    status = room.get("status") or {}
    msg = {"type": "spectate_end", "a": status.get("a"), "b": status.get("b")}
    if final:
        msg.update(final)
    now = time.time()
    for spec in specs:
        spec.push(now, msg)


def _delayed_status(room, now=None):
    """관전 화면과 같은 시점(5초 전)의 스코어 — 친구 목록·전적 화면의 "대전 중" 표시에 쓴다.
    실시간 스코어를 바로 보여 주면 관전 지연과 어긋나고, 지연을 둔 뜻도 흐려진다."""
    now = time.time() if now is None else now
    cutoff = now - SPECTATE_DELAY
    for t, msg in reversed(room["history"]):
        if t <= cutoff and msg.get("type") == "spec_status":
            return msg
    return None


def live_info(username):
    """username이 지금 대전 중이면 그 방의 요약(관전 버튼·친구 목록용), 아니면 None."""
    with _lock:
        room_id = _player_room.get(username)
        room = _rooms.get(room_id) if room_id else None
        if not room:
            return None
        st = _delayed_status(room) or {}
        return {
            "matchId": room_id,
            "teamSize": room["teamSize"],
            "mode": room.get("mode", "ranked"),
            "startedAt": room["startedAt"],
            "myTeam": room["teams"].get(username),
            "teams": room["roster"],
            "score": {"a": st.get("a", 0), "b": st.get("b", 0)},
            "phase": st.get("phase"),
            "spectators": len(room["spectators"]),
            "spectatable": len(room["spectators"]) < MAX_SPECTATORS,
        }


def _serve_spectator(handler, conn, username, target):
    """관전 연결 하나를 끝까지 붙든다(handle()과 같은 연결당 스레드 모델)."""
    spec = None
    start = None
    error = None
    with _lock:
        room_id = _player_room.get(target)
        room = _rooms.get(room_id) if room_id else None
        if not room:
            error = "not_live"
        elif username in room["members"]:
            error = "in_match"
        elif len(room["spectators"]) >= MAX_SPECTATORS:
            error = "full"
        else:
            spec = _Spectator(conn, username)
            for t, msg in room["history"]:
                spec.queue.append((t, msg))
            room["spectators"].append(spec)
            start = {
                "type": "spectate_start",
                "matchId": room_id,
                "delay": SPECTATE_DELAY,
                "teamSize": room["teamSize"],
                "mode": room.get("mode", "ranked"),
                "startedAt": room["startedAt"],
                "teams": room["roster"],
                "target": target,
                "map": room.get("map", "basic"),
                "mapData": room.get("mapData"),
            }
    if error:
        conn.send({"type": "spectate_error", "reason": error})
        return
    conn.send(start)
    threading.Thread(target=_pump, args=(spec,), daemon=True).start()
    try:
        while True:
            opcode, payload = _read_frame(handler.rfile)
            if opcode == 0x8:
                break
            if opcode != 0x1:
                continue
            try:
                msg = json.loads(payload.decode("utf-8"), parse_constant=_reject_json_constant)
            except ValueError:  # UnicodeDecodeError · JSONDecodeError · NaN/Infinity(그대로 중계하면 받는 브라우저의 JSON.parse가 버린다)
                continue
            if not isinstance(msg, dict):
                continue
            if msg.get("type") == "ping":
                conn.send({"type": "pong", "t": msg.get("t")})
            elif msg.get("type") == "leave":
                break
    except (ConnectionError, OSError, struct.error, UnicodeDecodeError):
        pass
    finally:
        spec.closed = True
        with _lock:
            for room in _rooms.values():
                if spec in room["spectators"]:
                    room["spectators"].remove(spec)


def handle(handler):
    """server.py DuelsHandler.do_GET 에서 경로가 /ws 일 때 호출한다."""
    query = parse_qs(urlsplit(handler.path).query)
    token = (query.get("token") or [None])[0]
    username = _lookup_username(token)
    if not username:
        # HTTP 상태줄은 latin-1로만 인코딩된다 — 한글을 넣으면 UnicodeEncodeError로 이
        # 요청 스레드가 죽는다(실제로 겪은 버그). 여기 메시지는 클라이언트 화면에 그대로
        # 노출되지 않으니 ASCII로만 적는다.
        handler.send_error(401, "Login required")
        return
    # 일시정지 여부는 누구인지 안 뒤에 검사한다 — 관리자 본인은 예외로 계속 매치메이킹을
    # 쓸 수 있어야 한다(사용자 요청, 위 ADMIN_USERNAME 주석 참고).
    if admin.is_paused() and username != ADMIN_USERNAME:
        # HTTP 상태줄은 latin-1로만 인코딩된다 — 한글(관리자가 적은 사유)을 그대로 넣으면
        # UnicodeEncodeError가 난다(바로 위와 같은 이유) — ASCII로만 적는다.
        handler.send_error(503, "Server paused")
        return

    if not _do_handshake(handler):
        return
    handler.close_connection = True

    conn = _Conn(handler.wfile)
    # 관전 연결 — /ws?token=..&spectate=<보고 싶은 사람>. 대기열·방과 무관한 별도 흐름이다.
    spectate_target = (query.get("spectate") or [None])[0]
    if isinstance(spectate_target, str) and spectate_target:
        _serve_spectator(handler, conn, username, spectate_target[:40])
        return
    # 연결이 유지되는 동안 랭크는 안 바뀐다(같은 소켓으로 매치메이킹 중엔 다른 매치를 못
    # 뛴다) — 큐에 들어갈 때마다 DB를 다시 안 읽게 접속 시점에 한 번만 조회해 둔다.
    my_rank_points = _lookup_rank_points(username)
    my_rank_index = ranks.rank_index_for(my_rank_points)
    last_respawn_seq = None  # 위치 보고의 리스폰 번호(rs) — 바뀌면 리스폰 순간이동이다
    last_blast_seq = None  # 위치 보고의 로켓 점프 번호(bs) — 바뀌면 잠시 빠른 비행을 봐준다

    try:
        while True:
            opcode, payload = _read_frame(handler.rfile)
            if opcode == 0x8:  # close 프레임
                break
            if opcode != 0x1:  # 텍스트(JSON) 프레임만 처리
                continue
            try:
                msg = json.loads(payload.decode("utf-8"), parse_constant=_reject_json_constant)
            except ValueError:  # UnicodeDecodeError · JSONDecodeError · NaN/Infinity(그대로 중계하면 받는 브라우저의 JSON.parse가 버린다)
                continue
            if not isinstance(msg, dict):
                continue

            mtype = msg.get("type")

            if mtype == "queue_join":
                mode = _mode(msg.get("mode"))
                # 점검 예고 중 — 새 매치를 시작하지 않는다(위 drain_waiting). 방으로 찾던 중이면 방 전체의 찾기를 멈춘다.
                if admin.maintenance_state():
                    party_id = msg.get("partyId")
                    if isinstance(party_id, str) and party_id:
                        party.end_search(party_id, msg.get("searchId"))
                        _cancel_party_search(party_id, "maintenance", MAINTENANCE_MESSAGE)
                        conn.send({"type": "party_cancel", "reason": "maintenance", "message": MAINTENANCE_MESSAGE})
                    else:
                        conn.send({"type": "error", "message": MAINTENANCE_MESSAGE})
                    continue
                # 안티치트 — 의심 점수가 기준(BLOCK_SCORE)을 넘은 계정은 랭크전에 들어올 수
                # 없다(0. 설계/10. 안티치트.md). 영구 차단이 아니라 랭크전만 막는 것이고,
                # 점수는 시간이 지나면 깎인다. 일반 매치는 그대로 할 수 있다.
                if mode == "ranked" and anticheat.is_ranked_blocked(username):
                    conn.send({
                        "type": "error",
                        "message": "비정상 플레이 기록으로 랭크전 참가가 제한되었습니다. 문의해 주세요.",
                    })
                    continue
                # teamSize(1/2/3, 사용자 요청 — "2대2 및 3대3도 추가해줘") — 생략되거나
                # 이상한 값이면 1(1v1)로 본다.
                team_size = msg.get("teamSize")
                if team_size not in (1, 2, 3):
                    team_size = 1
                party_id = msg.get("partyId")
                # 랭크전 참가 조건 — 레벨 20 · 계정 생성 3일 · 슬롯별 무기(rank_rules.py). 방으로 찾는 중이면 한 사람이라도
                # 모자라면 방 전체의 찾기를 멈춘다 — 혼자 빠지면 묶음이 깨진다.
                weapons_error = _ranked_entry_error(username, my_rank_index) if mode == "ranked" else None
                if weapons_error:
                    if isinstance(party_id, str) and party_id:
                        party.end_search(party_id, msg.get("searchId"))
                        _cancel_party_search(party_id, "weapons", weapons_error)
                        conn.send({"type": "party_cancel", "reason": "weapons", "message": weapons_error})
                    else:
                        conn.send({"type": "error", "message": weapons_error})
                    continue
                if isinstance(party_id, str) and party_id:
                    # 방(파티)으로 같이 찾기 — 0. 설계/11. 친구.md "초대와 방".
                    kind, value = _join_party_queue(
                        username, conn, team_size, my_rank_index, my_rank_points,
                        party_id, msg.get("searchId"), mode,
                    )
                    if kind == "error":
                        conn.send({"type": "party_cancel", "reason": "stale", "message": value})
                    elif kind == "zone":
                        party.end_search(party_id, msg.get("searchId"))
                        for member_conn in value:
                            member_conn.send({
                                "type": "party_cancel", "reason": "zone",
                                "message": "랭크 구역이 다른 친구와는 랭크전을 함께 할 수 없습니다(브론즈~에메랄드 · 다이아 이상).",
                            })
                    elif kind == "waiting":
                        conns, joined, total = value
                        for member_conn in conns:
                            member_conn.send({"type": "party_waiting", "joined": joined, "total": total})
                    elif kind == "messages":
                        for target_conn, payload_out in value:
                            target_conn.send(payload_out)
                    elif kind == "queued":
                        # 팀원이 다 모였다 — 모두에게 "이제 상대를 찾는다"를 알린다.
                        for member_conn in _party_conns(party_id, username, conn):
                            member_conn.send({"type": "party_queued"})
                    continue
                if party.in_multi_party(username):
                    # 친구와 방에 있는 동안 혼자 찾으면 방장이 같이 찾을 때 묶음이 깨진다.
                    conn.send({"type": "error", "message": "방에 있는 동안은 방장이 매치를 찾습니다."})
                    continue
                messages = _try_form_room(_solo_group(username, conn, my_rank_index, my_rank_points), team_size, mode)
                if messages:
                    for target_conn, payload_out in messages:
                        target_conn.send(payload_out)

            elif mtype == "custom_create" and admin.maintenance_state():
                conn.send({"type": "error", "message": MAINTENANCE_MESSAGE})  # 점검 예고 중 — 대전 방도 새로 열지 않는다

            elif mtype == "custom_create":
                team_size = msg.get("teamSize") if msg.get("teamSize") in (1, 2, 3) else 1
                map_code = msg.get("mapCode")
                map_code = map_code.upper()[:12] if isinstance(map_code, str) else ""
                for target, news in _custom_create(username, conn, my_rank_points, map_code, team_size):
                    target.send(news)

            elif mtype == "custom_join" and admin.maintenance_state():
                conn.send({"type": "error", "message": MAINTENANCE_MESSAGE})  # 점검 예고 중 — 대전 방도 새로 열지 않는다

            elif mtype == "custom_join":
                code = msg.get("code")
                code = code.strip().upper()[:12] if isinstance(code, str) else ""
                for target, news in _custom_join(username, conn, my_rank_points, code):
                    target.send(news)

            elif mtype == "queue_leave":
                with _lock:
                    custom_news = _custom_leave_locked(username)
                    others, party_id, search_id = _pull_group_locked(username)
                for target, news in custom_news:
                    target.send(news)
                if party_id:
                    party.end_search(party_id, search_id)
                for c in others:
                    c.send({"type": "party_cancel", "reason": "left", "username": username})

            # 핑(사용자 요청 — "핑이랑 fps가 우측 상단에 뜨도록"): 상대에게 중계하지 않고
            # 서버가 받은 즉시 그대로 돌려준다 — 클라이언트가 보낸 시각(t)을 그대로 실어
            # 보내면, 클라이언트는 "지금 - t"로 왕복 시간(RTT)을 직접 계산한다(src/
            # multiplayer.js의 startPinging 참고).
            elif mtype == "ping":
                conn.send({"type": "pong", "t": msg.get("t")})

            # state(위치/회전/체력)·death(사망)는 같은 방의 나머지 전원(팀원+적)에게
            # 전부 뿌린다 — 2v2/3v3부터는 모두가 서로의 위치/생사를 알아야 한다. 누구
            # 얘기인지는 from으로 알려준다(src/main.js의 findRemoteByUsername 참고).
            elif mtype in ("state", "death"):
                # 안티치트 — 위치 보고가 사람이 낼 수 없는 값이면(과속·순간이동) **중계하지
                # 않는다**(0. 설계/10. 안티치트.md). 그 프레임만 상대 화면에서 예전 자리에
                # 머물고 다음 정상 보고에서 따라잡으므로, 거부해도 안전한 쪽이다.
                if mtype == "state":
                    # 클라이언트는 위치를 pos: [x, y, z]로 보낸다(src/main.js). 예전엔 여기서
                    # x/y/z 필드를 읽어 **모든 위치 보고가 "좌표가 숫자가 아님"으로 거부**됐다 —
                    # 상대가 화면에서 움직이지 않고, 보낼 때마다 과속 신호가 쌓였다(v0.102.0부터).
                    pos = msg.get("pos")
                    if isinstance(pos, list) and len(pos) >= 3:
                        x, y, z = pos[0], pos[1], pos[2]
                    else:
                        x, y, z = msg.get("x"), msg.get("y"), msg.get("z")
                    # 리스폰 번호가 바뀌었으면 스폰 자리로 돌아간 순간이동이다(anticheat.note_respawn).
                    respawn_seq = msg.get("rs")
                    if respawn_seq is not None and respawn_seq != last_respawn_seq:
                        last_respawn_seq = respawn_seq
                        anticheat.note_respawn(username)
                    anticheat.note_weapon(username, msg.get("w"))
                    blast_seq = msg.get("bs")
                    if blast_seq is not None and blast_seq != last_blast_seq:
                        last_blast_seq = blast_seq
                        anticheat.note_blast(username)
                    reason = anticheat.check_state(username, x, y, z)
                    if reason:
                        anticheat.record_signal(username, "speed")
                        continue
                out = dict(msg)
                out["type"] = "opponent_state" if mtype == "state" else "opponent_death"
                out["from"] = username
                if mtype == "death":
                    # 사망 시각은 서버가 정해 모두에게 같은 값을 준다 — 죽은 본인에게도 돌려준다(동시 사망 판정).
                    out.pop("hitSt", None)
                    out["at"] = _death_time(msg)
                    conn.send({"type": "death_at", "at": out["at"]})
                for member_conn in _other_members(username):
                    member_conn.send(out)
                _record_for_spectators(username, {**out, "type": "spec_state" if mtype == "state" else "spec_death"})

            # 스코어·라운드 단계 — 관전 화면 전용(다른 선수에게는 보내지 않는다).
            elif mtype == "status":
                _record_status(username, msg)

            # 매치가 끝날 때 각자 보내는 결과 — 전적에 남긴다(matches.py). 방이 이미 지워졌어도
            # (먼저 나간 사람이 있으면 방이 통째로 사라진다) 이 연결이 들어갔던 방 id로 찾는다.
            elif mtype == "match_result":
                if conn.room_id and not conn.custom:
                    try:
                        matches.report(conn.room_id, username, msg.get("result"))
                    except Exception as err:
                        print(f"[match] 결과를 남기지 못했습니다: {err}")

            # hit(피격)은 쏜 사람이 맞힌 적 한 명(target)에게만 간다 — 2v2/3v3부터는 적이
            # 여럿이라 "나머지 전원"이 아니라 "그 한 명"에게만 가야 한다.
            elif mtype == "hit":
                # 안티치트 — 한 방 피해·초당 피해·초당 횟수 상한을 넘으면 중계하지 않는다.
                # 맞은 사람의 체력은 "자기 자신"이 최종 권위라(아래 판정 권위 모델), 이
                # 메시지를 버리면 그 피해는 아예 일어나지 않은 것이 된다.
                reason = anticheat.check_hit(username, msg.get("amount"))
                if reason:
                    kind = "fire_rate" if "횟수" in reason else "damage"
                    anticheat.record_signal(username, kind)
                    continue
                target = msg.get("target")
                target_conn = _member_conn(username, target) if isinstance(target, str) else None
                if target_conn:
                    out = dict(msg)
                    # 스토퍼(1. 게임/src/config.js의 stopper — 펼쳐진 자리 근처의 상대가 그 자리에서 못 움직인다)의 묶는 시간 —
                    # 숫자가 아니면 빼고, 무기 표의 값(STOPPER_ROOT_MAX)보다 길게는 넘기지 않는다. 클라이언트가 멋대로 긴 묶기를
                    # 보내도 1.75초가 끝이다.
                    root = out.pop("root", None)
                    if isinstance(root, (int, float)) and not isinstance(root, bool) and root > 0:
                        out["root"] = min(float(root), STOPPER_ROOT_MAX)
                    out["type"] = "opponent_hit"
                    out["from"] = username
                    out["st"] = _server_ms()  # 이 피격으로 죽으면 그 사람의 사망 시각이 된다(위 _death_time)
                    target_conn.send(out)

            # 라운드 제한시간이 끝났을 때 각자 보내는 "그 순간의 내 체력"(0. 설계/2. 게임 시스템.md "시간 초과 판정") — 같은 방
            # 나머지 전원에게 뿌린다. 모두가 같은 숫자들로 승패를 정해야 두 화면이 어긋나지 않는다.
            elif mtype == "time_up":
                rnd, hp = msg.get("round"), msg.get("hp")
                if (isinstance(rnd, int) and not isinstance(rnd, bool) and 1 <= rnd <= 1000
                        and isinstance(hp, (int, float)) and not isinstance(hp, bool)):
                    out = {"type": "opponent_time_up", "from": username, "round": rnd, "hp": max(0.0, min(10000.0, float(hp)))}
                    for member_conn in _other_members(username):
                        member_conn.send(out)

            # 라운드가 끝날 때 각자 보내는 자기 기록 — 상세 정보(V) 표(0. 설계/2. 게임 시스템.md). 같은 방
            # 나머지 전원에게 뿌린다. 표시 전용이라 점수·보상에 쓰이지 않고, 숫자 범위만 맞춘다.
            elif mtype == "round_stats":
                out = _clean_round_stats(msg)
                if out:
                    out["type"] = "opponent_round_stats"
                    out["from"] = username
                    for member_conn in _other_members(username):
                        member_conn.send(out)

            # 던진 폭탄·쏜 로켓·놓은 C4 — 같은 방 나머지 전원의 화면에 보여 준다(0. 설계/7. 경제 시스템.md "상대에게도 보인다").
            elif mtype in _PROJECTILE_VECTORS:
                out = _clean_projectile(msg)
                if out:
                    out["type"] = f"opponent_{mtype}"
                    out["from"] = username
                    for member_conn in _other_members(username):
                        member_conn.send(out)

            # 지뢰가 밟혀 터졌다 — 깐 사람이 판정해 알린다. 다른 화면들도 같은 지뢰(from · id)를 터뜨린다(피해는 hit로 따로 온다).
            elif mtype == "c4_boom":
                mine_id = msg.get("id")
                if isinstance(mine_id, int) and not isinstance(mine_id, bool) and 0 < mine_id < 1_000_000:
                    out = {"type": "opponent_c4_boom", "id": mine_id, "from": username}
                    for member_conn in _other_members(username):
                        member_conn.send(out)

            # 바늘을 깔았다(1. 게임/src/config.js의 needle) — 같은 방 나머지 전원의 화면에 같은 바늘을 보여 준다.
            elif mtype == "needle":
                needle_id = msg.get("id")
                pos, normal = msg.get("pos"), msg.get("dir")
                if (isinstance(needle_id, int) and not isinstance(needle_id, bool) and 0 < needle_id < 1_000_000
                        and isinstance(pos, list) and len(pos) == 3 and isinstance(normal, list) and len(normal) == 3):
                    clean_pos = [_clamp_num(v, -2000, 2000) for v in pos]
                    clean_dir = [_clamp_num(v, -2, 2) for v in normal]
                    if None not in clean_pos and None not in clean_dir and _note_needle(username, needle_id):
                        out = {"type": "opponent_needle", "from": username, "id": needle_id, "pos": clean_pos, "dir": clean_dir}
                        for member_conn in _other_members(username):
                            member_conn.send(out)

            # 내 바늘이 누군가를 찔렀다 — 깐 사람이 판정해 알린다. 피해량은 서버가 정하고(무기 표 · 밸런스 패치), 아군에게도 간다.
            elif mtype == "needle_hit":
                needle_id = msg.get("id")
                target = msg.get("target")
                if isinstance(needle_id, int) and not isinstance(needle_id, bool) and isinstance(target, str):
                    found = _needle_target(username, target, needle_id)
                    if found:
                        target_conn, friendly = found
                        amount = min(float(_needle_value("damage")), NEEDLE_DAMAGE_MAX)
                        out = {"type": "opponent_hit", "amount": amount, "isHead": False, "from": username,
                               "st": _server_ms(), "needle": True}
                        if friendly:
                            out["friendly"] = True  # 아군의 바늘 — 맞은 게임이 처치 · 도움으로 치지 않는다
                        target_conn.send(out)

            # 매치가 끝날 때 클라이언트가 보내는 통계 — 안티치트의 통계 탐지에만 쓴다
            # (0. 설계/10. 안티치트.md "통계 탐지"). 중계하지 않는다.
            elif mtype == "match_stats":
                if not conn.custom:
                    anticheat.inspect_match_stats(username, msg.get("stats"))

            # 밴픽 — 슬롯 하나에 무기 하나. 서버가 규칙을 검사하고 팀에 알린다(위 "밴픽 · 3판2선").
            elif mtype == "ban":
                slot = msg.get("slot")
                weapon = msg.get("weapon")
                if isinstance(slot, int) and isinstance(weapon, str):
                    for target, payload_out in _apply_ban(username, slot, weapon):
                        target.send(payload_out)

            # 3판2선 — 한 판이 끝났을 때 각자 보고하는 승자(A/B, 무승부면 null).
            elif mtype == "game_end":
                game = msg.get("game")
                if isinstance(game, int):
                    for target, payload_out in _report_game(username, game, msg.get("winner")):
                        target.send(payload_out)

            elif mtype == "leave":
                break

    except (ConnectionError, OSError, struct.error, UnicodeDecodeError):
        pass
    finally:
        anticheat.forget(username) # 초당 비율 계산용 메모리 기록(계정 점수는 DB에 남는다)
        _cleanup(username)
