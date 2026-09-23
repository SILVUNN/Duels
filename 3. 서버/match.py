"""DUELS 1v1 실시간 대전 — 웹소켓 매치메이킹 + 중계.

`server.py`의 `DuelsHandler.do_GET`이 경로 `/ws`를 여기 `handle()`로 넘긴다. Flask/외부
패키지 없이 표준 라이브러리만으로 RFC6455 웹소켓 핸드셰이크와 텍스트(JSON) 프레임
read/write를 직접 구현한다(2. 개발/3. 서버 기술 선택.md 참고).

판정 권위 모델: **클라이언트 신뢰 + 서버는 중계만.** 이 모듈은 두 소켓 사이 메시지를 그대로
전달할 뿐 위치·데미지를 검증/재계산하지 않는다. 완전한 서버 권위(치트 방지)는 로드맵
"그 이후" 항목으로 의도적으로 범위 밖에 뒀다.

`http.server.ThreadingHTTPServer`가 연결마다 스레드를 주므로, 이 모듈의 `handle()`은 매치가
끝날 때까지(몇 분) 그 스레드를 블로킹 루프로 붙들고 있는다 — `daemon_threads`가 기본 True라
다른 접속을 막지 않는다.
"""

import base64
import hashlib
import json
import sqlite3
import struct
import threading
import time
import uuid
from urllib.parse import parse_qs, urlsplit

import ranks

WS_GUID = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11"

# 랭크전 매치메이킹 범위: 내 rankIndex ± MAX_RANK_GAP(0. 설계/4. 랭크 시스템.md의 랭크별
# 매치 범위 표를 대입해 검증한 결과 이 공식 하나로 정확히 재현된다).
MAX_RANK_GAP = 2

_db_path = None

# 동시 접근 보호 대상: 대기열, 방(room_id -> {username: _Conn}), 유저 -> 방 매핑.
# 락은 이 세 dict/list를 건드리는 짧은 구간에만 걸고, 실제 소켓 전송(블로킹 I/O)은 락 밖에서 한다.
_lock = threading.Lock()
_waiting = []  # [(username, _Conn), ...] — 선착순 큐
_rooms = {}  # room_id -> {username: _Conn}
_player_room = {}  # username -> room_id


def init(db_path):
    global _db_path
    _db_path = db_path


# 시작 메뉴에 "지금 1v1 대기/대전 중" 인원수를 보여주기 위한 조회 함수 — server.py의
# /api/online-count 가 부른다. 대기열 + 방에 들어가 있는 인원을 합친다(봇 연습 모드는
# 서버와 연결이 아예 없어 카운트에 포함되지 않는다 — 사용자와 확인한 범위).
def online_count():
    with _lock:
        return len(_waiting) + sum(len(members) for members in _rooms.values())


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


# 랭크전(=1v1 대전 찾기) 매치메이킹에 쓸 랭크 포인트 — 클라이언트가 아니라 서버가 DB에서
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
    """한 웹소켓 연결의 송신 쪽. 방마다 2명뿐이고 한 소켓은 항상 상대방 스레드만 쓰기
    때문에(자기 자신은 자기 소켓에 안 쓴다) 쓰기 경합이 없어 락이 필요 없다."""

    def __init__(self, wfile):
        self.wfile = wfile

    def send(self, obj):
        try:
            _write_frame(self.wfile, json.dumps(obj, ensure_ascii=False).encode("utf-8"))
        except OSError:
            pass  # 상대가 이미 끊었으면 조용히 무시 — 다음 read에서 정리된다


def _find_peer(username):
    with _lock:
        room_id = _player_room.get(username)
        members = _rooms.get(room_id) if room_id else None
        if not members:
            return None
        return next((c for name, c in members.items() if name != username), None)


def _cleanup(username):
    """대기열/방에서 정리하고, 방에 있었다면 상대에게 opponent_left를 알린다."""
    peer = None
    with _lock:
        _waiting[:] = [w for w in _waiting if w[0] != username]
        room_id = _player_room.pop(username, None)
        if room_id and room_id in _rooms:
            members = _rooms.pop(room_id)
            other_name = next((n for n in members if n != username), None)
            if other_name:
                peer = members[other_name]
                _player_room.pop(other_name, None)
    if peer:
        peer.send({"type": "opponent_left"})


_RELAY_TYPE = {"state": "opponent_state", "hit": "opponent_hit", "death": "opponent_death"}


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
                matched_with = None
                with _lock:
                    already_waiting = any(w[0] == username for w in _waiting)
                    if username not in _player_room and not already_waiting:
                        # 랭크전 매치메이킹: 대기열에서 내 rankIndex와 MAX_RANK_GAP 이내인
                        # 첫 상대를 찾는다(0. 설계/4. 랭크 시스템.md의 랭크별 매치 범위).
                        # 맞는 사람이 없으면 그냥 대기열에 들어간다 — FIFO 안에서도 먼저
                        # 온 사람을 우선한다.
                        for i, (other_name, other_conn, other_rank_index, other_rank_points) in enumerate(_waiting):
                            if abs(other_rank_index - my_rank_index) <= MAX_RANK_GAP:
                                _waiting.pop(i)
                                room_id = str(uuid.uuid4())
                                _rooms[room_id] = {username: conn, other_name: other_conn}
                                _player_room[username] = room_id
                                _player_room[other_name] = room_id
                                matched_with = (other_name, other_conn, other_rank_points)
                                break
                        else:
                            _waiting.append((username, conn, my_rank_index, my_rank_points))
                if matched_with:
                    other_name, other_conn, other_rank_points = matched_with
                    start_at = time.time() + 2.0
                    conn.send({
                        "type": "matched", "opponent": other_name, "startAt": start_at,
                        "opponentRankPoints": other_rank_points,
                    })
                    other_conn.send({
                        "type": "matched", "opponent": username, "startAt": start_at,
                        "opponentRankPoints": my_rank_points,
                    })

            elif mtype == "queue_leave":
                with _lock:
                    _waiting[:] = [w for w in _waiting if w[0] != username]

            elif mtype in _RELAY_TYPE:
                peer = _find_peer(username)
                if peer:
                    out = dict(msg)
                    out["type"] = _RELAY_TYPE[mtype]
                    peer.send(out)

            elif mtype == "leave":
                break

    except (ConnectionError, OSError, struct.error, UnicodeDecodeError):
        pass
    finally:
        _cleanup(username)
