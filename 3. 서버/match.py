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

팀 매치메이킹(0. 설계/2. 게임 시스템.md "팀전 매치메이킹" 참고): 친구와 파티를 맺는
기능이 없어 1v1과 같은 혼자 큐 들어가기 방식이다. teamSize(1/2/3)별로 큐를 따로 두고,
같은 teamSize로 큐에 들어온 사람이 2×teamSize명 모이면 랭크로 정렬해 한 명씩 번갈아
두 팀에 나눠 담는다(스네이크 드래프트 — 짝수 인덱스가 A팀, 홀수 인덱스가 B팀) — 정확히
균등하진 않아도 양 팀 평균 랭크가 비슷하게 갈린다. 랭크 포인트 산정(개인 티어 vs 상대
팀 평균 티어)은 클라이언트(src/ranks.js의 computeRankDelta, src/profile.js의
applyRankResult)가 한다 — 서버는 매칭 시점의 랭크 포인트만 속일 수 없게 알려줄 뿐이다.
"""

import base64
import hashlib
import json
import sqlite3
import struct
import threading
import time
import uuid

import anticheat
from urllib.parse import parse_qs, urlsplit

import admin
import ranks

WS_GUID = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11"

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
_waiting = {1: [], 2: [], 3: []}  # teamSize -> [(username, _Conn, rank_index, rank_points), ...]
_rooms = {}  # room_id -> {"members": {username: _Conn}, "teams": {username: "A"|"B"}}
_player_room = {}  # username -> room_id


def init(db_path):
    global _db_path
    _db_path = db_path


# 시작 메뉴에 "지금 1v1 대기/대전 중" 인원수를 보여주기 위한 조회 함수 — server.py의
# /api/online-count 가 부른다. teamSize 구분 없이 대기열 전체 + 방에 들어가 있는 인원을
# 합친다(봇 연습 모드는 서버와 연결이 아예 없어 카운트에 포함되지 않는다 — 사용자와
# 확인한 범위).
def online_count():
    with _lock:
        waiting_count = sum(len(bucket) for bucket in _waiting.values())
        room_count = sum(len(room["members"]) for room in _rooms.values())
        return waiting_count + room_count


# 관리자 현황판(/api/admin/online-users)용 — 지금 대기열/방에 있는 유저 이름과 상태를
# 돌려준다. 메뉴/상점처럼 소켓 연결이 없는 사람은 여기 안 잡히고 admin.py의 하트비트로만
# 잡히므로, server.py가 이 목록과 admin.online_usernames()를 합쳐서 보여준다.
def active_sessions():
    with _lock:
        result = []
        for team_size, bucket in _waiting.items():
            for (username, _conn, _rank_index, _rank_points) in bucket:
                result.append({"username": username, "status": "queue", "teamSize": team_size})
        for room in _rooms.values():
            for username in room["members"]:
                result.append({"username": username, "status": "match", "teamSize": None})
        return result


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
            conns.extend(w[1] for w in bucket if w[0] != ADMIN_USERNAME)
        for room in _rooms.values():
            conns.extend(c for name, c in room["members"].items() if name != ADMIN_USERNAME)
    for c in conns:
        c.send({"type": "server_paused", "message": message})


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
def _lookup_rank_points(username):
    conn = sqlite3.connect(str(_db_path))
    conn.row_factory = sqlite3.Row
    try:
        row = conn.execute("SELECT data FROM profiles WHERE username = ?", (username,)).fetchone()
    finally:
        conn.close()
    if not row:
        return 0
    try:
        return int(json.loads(row["data"]).get("rankPoints", 0))
    except (json.JSONDecodeError, TypeError, ValueError):
        return 0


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

    def send(self, obj):
        try:
            with self._send_lock:
                _write_frame(self.wfile, json.dumps(obj, ensure_ascii=False).encode("utf-8"))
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


def _member_conn(username, target_username):
    """같은 방 안에서 target_username 한 명의 소켓만 — hit처럼 특정 한 명에게만 보낼 때
    쓴다. 같은 방이 아니거나(이미 나갔거나 공격자가 방에 없으면) None."""
    with _lock:
        room_id = _player_room.get(username)
        room = _rooms.get(room_id) if room_id else None
        if not room:
            return None
        return room["members"].get(target_username)


def _cleanup(username):
    """모든 teamSize 대기열/방에서 정리하고, 방에 있었다면 남은 전원(팀원+적)에게
    opponent_left를 알린다 — 누가 나갔는지는 username 필드로 알려준다(main.js가 그 사람이
    적인지 내 팀원인지 판단한다)."""
    remaining = []
    with _lock:
        for bucket in _waiting.values():
            bucket[:] = [w for w in bucket if w[0] != username]
        room_id = _player_room.pop(username, None)
        if room_id and room_id in _rooms:
            room = _rooms.pop(room_id)
            for name, c in room["members"].items():
                if name == username:
                    continue
                _player_room.pop(name, None)
                remaining.append(c)
    for c in remaining:
        c.send({"type": "opponent_left", "username": username})


def _try_form_room(username, conn, team_size, my_rank_index, my_rank_points):
    """대기열에 넣거나, 조건이 맞으면 그 자리에서 방을 만든다. 방이 만들어졌으면 각
    플레이어에게 보낼 matched 메시지 목록 [(conn, payload), ...]을 돌려주고, 아니면
    (대기열에 들어갔을 뿐) None을 돌려준다. 실제 전송은 락 밖에서 한다."""
    with _lock:
        bucket = _waiting[team_size]
        already_waiting = any(w[0] == username for w in bucket)
        if username in _player_room or already_waiting:
            return None  # 이미 대기/매치 중 — 중복 참가는 조용히 무시한다

        eligible_idxs = [i for i, w in enumerate(bucket) if abs(w[2] - my_rank_index) <= MAX_RANK_GAP]
        needed = team_size * 2 - 1
        if len(eligible_idxs) < needed:
            bucket.append((username, conn, my_rank_index, my_rank_points))
            return None

        chosen_idxs = eligible_idxs[:needed]
        chosen = [bucket[i] for i in chosen_idxs]
        for i in sorted(chosen_idxs, reverse=True):
            bucket.pop(i)

        all_players = chosen + [(username, conn, my_rank_index, my_rank_points)]
        # 랭크로 정렬한 뒤 한 명씩 번갈아 두 팀에 나눠 담는다(스네이크 드래프트) — 1v1은
        # 이 배열이 길이 2라 그냥 한 명씩 각 팀이 된다(기존 동작과 동일).
        all_players.sort(key=lambda p: p[2])
        team_a = all_players[0::2]
        team_b = all_players[1::2]

        room_id = str(uuid.uuid4())
        _rooms[room_id] = {
            "members": {p[0]: p[1] for p in all_players},
            "teams": {**{p[0]: "A" for p in team_a}, **{p[0]: "B" for p in team_b}},
        }
        for p in all_players:
            _player_room[p[0]] = room_id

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
            "mySlot": my_slot,
            "teammates": [{"username": m[0], "rankPoints": m[3]} for m in my_team if m[0] != name],
            "enemyTeam": [{"username": e[0], "rankPoints": e[3]} for e in enemy_team],
        }))
    return messages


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
    # 연결이 유지되는 동안 랭크는 안 바뀐다(같은 소켓으로 매치메이킹 중엔 다른 매치를 못
    # 뛴다) — 큐에 들어갈 때마다 DB를 다시 안 읽게 접속 시점에 한 번만 조회해 둔다.
    my_rank_points = _lookup_rank_points(username)
    my_rank_index = ranks.rank_index_for(my_rank_points)

    try:
        while True:
            opcode, payload = _read_frame(handler.rfile)
            if opcode == 0x8:  # close 프레임
                break
            if opcode != 0x1:  # 텍스트(JSON) 프레임만 처리
                continue
            try:
                msg = json.loads(payload.decode("utf-8"))
            except (UnicodeDecodeError, json.JSONDecodeError):
                continue
            if not isinstance(msg, dict):
                continue

            mtype = msg.get("type")

            if mtype == "queue_join":
                # 안티치트 — 의심 점수가 기준(BLOCK_SCORE)을 넘은 계정은 랭크전에 들어올 수
                # 없다(0. 설계/10. 안티치트.md). 영구 차단이 아니라 랭크전만 막는 것이고,
                # 점수는 시간이 지나면 깎인다. 연습 모드·AI 일반 매치는 그대로 할 수 있다.
                if anticheat.is_ranked_blocked(username):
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
                messages = _try_form_room(username, conn, team_size, my_rank_index, my_rank_points)
                if messages:
                    for target_conn, payload_out in messages:
                        target_conn.send(payload_out)

            elif mtype == "queue_leave":
                with _lock:
                    for bucket in _waiting.values():
                        bucket[:] = [w for w in bucket if w[0] != username]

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
                    reason = anticheat.check_state(
                        username, msg.get("x"), msg.get("y"), msg.get("z")
                    )
                    if reason:
                        anticheat.record_signal(username, "speed")
                        continue
                out = dict(msg)
                out["type"] = "opponent_state" if mtype == "state" else "opponent_death"
                out["from"] = username
                for member_conn in _other_members(username):
                    member_conn.send(out)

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
                    out["type"] = "opponent_hit"
                    out["from"] = username
                    target_conn.send(out)

            # 매치가 끝날 때 클라이언트가 보내는 통계 — 안티치트의 통계 탐지에만 쓴다
            # (0. 설계/10. 안티치트.md "통계 탐지"). 중계하지 않는다.
            elif mtype == "match_stats":
                anticheat.inspect_match_stats(username, msg.get("stats"))

            elif mtype == "leave":
                break

    except (ConnectionError, OSError, struct.error, UnicodeDecodeError):
        pass
    finally:
        anticheat.forget(username) # 초당 비율 계산용 메모리 기록(계정 점수는 DB에 남는다)
        _cleanup(username)
