"""DUELS 방(파티)과 초대 — 0. 설계/11. 친구.md "초대와 방".

사용자 확정 — "친구면 초대 할수 있다. (먼저 방을 만들면 초대할 수 있다. (방을 만들면 1명에서
최대 2명까지 초대 가능하다)", "친구 탭에서는 친추하면 친구를 초대할 수도 있어 (온라인인 얘만)".
초대는 받은 사람이 **수락해야** 들어온다(사용자 선택). 모인 사람은 **같은 팀으로** 랭크전
대기열에 함께 들어간다(사용자 선택 — "같은 팀으로 매치 찾기", 실제 묶음 매칭은 match.py).

방은 **메모리에만** 둔다(match.py의 대기열·방과 같다) — 서버가 다시 켜지면 사라지지만, 방은
"지금 같이 하려고 모인 사람들"이라 오래 남길 값이 아니다. DB에 두면 오히려 접속을 끊고 떠난
사람이 남은 방이 쌓인다.

실시간 연결(웹소켓)은 매치를 찾을 때만 열린다 — 메뉴에 있는 사람에게 초대를 바로 밀어 줄
통로가 없다. 그래서 클라이언트가 **3초마다 /api/party/poll**로 물어보고(src/main.js의
partyPoll), 서버는 그 요청을 받을 때 그 자리에서 만료·이탈을 정리한다(지연 평가 — 이 프로젝트
에는 주기 실행이 없다. friends.py의 추천 만료와 같은 방식).
"""

import threading
import time
import uuid

MAX_MEMBERS = 3  # 방장 포함 — "1명에서 최대 2명까지 초대"
INVITE_TTL_SEC = 60  # 초대는 1분 안에 수락하지 않으면 사라진다(설계 결정)
# 이 시간 동안 poll이 없으면 방에서 뺀다 — 창을 닫았거나 연결이 끊긴 사람이 자리를 차지하고
# 있으면 남은 사람이 매치를 못 찾는다. poll이 3초 주기라 여유를 넉넉히 둔다.
STALE_SEC = 20
# 팀원이 "준비됨"을 알린 지 이 시간이 지났으면 준비 안 된 것으로 본다(매치 중이거나 창을
# 닫았을 수 있다).
READY_FRESH_SEC = 10

_lock = threading.Lock()
_parties = {}  # party_id -> 방 (아래 _new_party 모양)
_member_party = {}  # username -> party_id
_last_poll = {}  # username -> 마지막 poll 시각
# username -> (일반 매치 준비됨, 랭크전까지 준비됨, 알린 시각). 랭크전은 신뢰도 70 초과·이탈
# 페널티 없음이 더 필요해서 따로 받는다(0. 설계/8. 신뢰도.md).
_ready = {}

# 방이 매치를 찾는 도중 누가 빠지거나 거절하면, 이미 대기열에 들어가 있는 팀원들을 match.py가
# 빼내야 한다. match.py가 이 모듈을 가져다 쓰는 쪽이라(순환 참조를 피하려고) 반대 방향은
# 콜백으로 잇는다 — match.init_party_hooks()가 채운다.
on_search_cancelled = None  # (party_id, reason) -> None


def _new_party(host):
    return {
        "id": str(uuid.uuid4()),
        "host": host,
        "members": [host],  # 들어온 순서 — 방장이 나가면 다음 사람이 방장이 된다
        "invites": {},  # 초대받은 아이디 -> 만료 시각
        "status": "idle",  # "idle" | "searching"
        "teamSize": None,  # 찾는 중인 인원(2/3)
        "mode": None,  # 찾는 중인 종류 — "ranked"(랭크전) | "normal"(일반 매치)
        "searchId": 0,  # 찾기를 시작할 때마다 1씩 — 팀원이 같은 찾기를 두 번 따라 들어가지 않게
    }


def _snapshot(party, now):
    return {
        "id": party["id"],
        "host": party["host"],
        "members": [
            {"username": m, "ready": _is_ready(m, now), "rankedReady": _is_ready(m, now, "ranked")}
            for m in party["members"]
        ],
        "invites": [
            {"username": u, "expiresAt": exp} for u, exp in party["invites"].items()
        ],
        "status": party["status"],
        "teamSize": party["teamSize"],
        "mode": party["mode"],
        "searchId": party["searchId"],
    }


def _is_ready(username, now, mode="normal"):
    ready, ranked_ok, at = _ready.get(username, (False, False, 0))
    if now - at > READY_FRESH_SEC:
        return False
    return bool(ranked_ok) if mode == "ranked" else bool(ready)


def _remove_member_locked(username, now, reason):
    """username을 방에서 뺀다(락 안에서 부른다). 찾는 중이었으면 취소할 방 id를 돌려준다."""
    party_id = _member_party.pop(username, None)
    party = _parties.get(party_id) if party_id else None
    if not party:
        return None
    if username in party["members"]:
        party["members"].remove(username)
    cancelled = None
    if party["status"] == "searching":
        party["status"] = "idle"
        party["teamSize"] = None
        party["mode"] = None
        cancelled = (party_id, reason)
    if not party["members"]:
        _parties.pop(party_id, None)
    elif party["host"] == username:
        # 방장이 나가면 가장 먼저 들어온 남은 사람이 방장을 이어받는다(설계 결정) — 방을
        # 통째로 없애면 남은 친구들이 처음부터 다시 모여야 한다.
        party["host"] = party["members"][0]
    return cancelled


def _purge_locked(now):
    """만료된 초대와 오래 응답이 없는 사람을 정리한다. 취소할 찾기 목록을 돌려준다."""
    cancelled = []
    for party in list(_parties.values()):
        for u, exp in list(party["invites"].items()):
            if exp <= now:
                party["invites"].pop(u, None)
        for m in list(party["members"]):
            if now - _last_poll.get(m, now) > STALE_SEC:
                c = _remove_member_locked(m, now, "stale")
                if c:
                    cancelled.append(c)
    return cancelled


def _fire_cancels(cancelled):
    # 락 밖에서 부른다 — match.py의 콜백이 자기 락을 잡고 소켓에 쓴다.
    for party_id, reason in cancelled:
        if on_search_cancelled:
            on_search_cancelled(party_id, reason)


def _state_locked(me, now):
    party_id = _member_party.get(me)
    party = _parties.get(party_id) if party_id else None
    invites = []
    for p in _parties.values():
        exp = p["invites"].get(me)
        if exp and p["id"] != party_id:
            invites.append({
                "from": p["host"],
                "partyId": p["id"],
                "size": len(p["members"]),
                "expiresAt": exp,
            })
    return {"party": _snapshot(party, now) if party else None, "invites": invites}


def _ok(me, now):
    """변경 요청의 성공 응답 — 바뀐 뒤의 상태를 그대로 돌려줘 화면이 곧바로 다시 그리게 한다."""
    return {"ok": True, **_state_locked(me, now)}


# ── 조회 ──────────────────────────────────────────────────────────────


def poll(me, ready, ranked_ready=None, now=None):
    """3초마다 — "아직 있다"와 "지금 매치를 같이 찾을 수 있다(ready — 일반 매치, ranked_ready —
    랭크전까지)"를 알리고 상태를 받는다. ranked_ready를 안 보내는 예전 클라이언트는 ready를 그대로
    랭크전 준비로도 본다(예전엔 ready가 곧 랭크전 준비였다)."""
    now = now or time.time()
    ranked_ready = ready if ranked_ready is None else ranked_ready
    with _lock:
        _last_poll[me] = now
        _ready[me] = (bool(ready), bool(ready) and bool(ranked_ready), now)
        cancelled = _purge_locked(now)
        state = _state_locked(me, now)
    _fire_cancels(cancelled)
    return state


def party_of(username):
    """match.py가 대기열 참가를 검증할 때 — 이 사람이 속한 방의 사본(없으면 None)."""
    with _lock:
        party_id = _member_party.get(username)
        party = _parties.get(party_id) if party_id else None
        if not party:
            return None
        return {
            "id": party["id"],
            "host": party["host"],
            "members": list(party["members"]),
            "status": party["status"],
            "teamSize": party["teamSize"],
            "mode": party["mode"],
            "searchId": party["searchId"],
        }


def in_multi_party(username):
    """두 명 이상인 방에 있나 — 이런 사람은 혼자 대기열에 들어갈 수 없다(방장이 같이 찾는다)."""
    with _lock:
        party = _parties.get(_member_party.get(username))
        return bool(party) and len(party["members"]) > 1


# ── 방 만들기·초대 ────────────────────────────────────────────────────


def create(me, now=None):
    now = now or time.time()
    with _lock:
        if me not in _member_party:
            party = _new_party(me)
            _parties[party["id"]] = party
            _member_party[me] = party["id"]
        _last_poll[me] = now
        return _ok(me, now)


def invite(me, target, is_friend, is_online, now=None):
    """초대 — 방이 없으면 그 자리에서 만든다(친구 줄의 "초대"를 누르는 것이 곧 방 만들기).
    is_friend(a, b)·is_online(name)은 server.py가 넘긴다(친구 관계는 DB, 접속은 하트비트)."""
    now = now or time.time()
    if target == me:
        return {"error": "자기 자신은 초대할 수 없습니다."}
    if not is_friend(me, target):
        return {"error": "친구만 초대할 수 있습니다."}
    if not is_online(target):
        return {"error": "접속 중인 친구만 초대할 수 있습니다."}
    with _lock:
        _purge_locked(now)
        party_id = _member_party.get(me)
        party = _parties.get(party_id) if party_id else None
        if not party:
            party = _new_party(me)
            _parties[party["id"]] = party
            _member_party[me] = party["id"]
        if party["host"] != me:
            return {"error": "방장만 초대할 수 있습니다."}
        if party["status"] == "searching":
            return {"error": "매치를 찾는 중에는 초대할 수 없습니다."}
        if target in party["members"]:
            return {"error": "이미 방에 있습니다."}
        # 남은 초대도 자리를 차지한다 — 셋 다 수락하면 정원을 넘기 때문이다.
        if len(party["members"]) + len(party["invites"]) >= MAX_MEMBERS and target not in party["invites"]:
            return {"error": f"방은 최대 {MAX_MEMBERS}명입니다."}
        party["invites"][target] = now + INVITE_TTL_SEC
        _last_poll[me] = now
        return _ok(me, now)


def cancel_invite(me, target, now=None):
    now = now or time.time()
    with _lock:
        party = _parties.get(_member_party.get(me))
        if party and party["host"] == me:
            party["invites"].pop(target, None)
        return _ok(me, now)


def accept(me, host, now=None):
    now = now or time.time()
    cancelled = []
    with _lock:
        _purge_locked(now)
        party = _parties.get(_member_party.get(host))
        if not party or party["host"] != host or me not in party["invites"]:
            return {"error": "초대가 만료되었습니다."}
        if party["status"] == "searching":
            return {"error": "방장이 이미 매치를 찾고 있습니다."}
        if len(party["members"]) >= MAX_MEMBERS:
            party["invites"].pop(me, None)
            return {"error": "방이 가득 찼습니다."}
        # 다른 방에 있었다면 거기서 나와 옮긴다 — 한 사람은 한 방에만 있다.
        if _member_party.get(me) and _member_party[me] != party["id"]:
            c = _remove_member_locked(me, now, "left")
            if c:
                cancelled.append(c)
        party["invites"].pop(me, None)
        party["members"].append(me)
        _member_party[me] = party["id"]
        _last_poll[me] = now
        result = _ok(me, now)
    _fire_cancels(cancelled)
    return result


def decline(me, host, now=None):
    now = now or time.time()
    with _lock:
        party = _parties.get(_member_party.get(host))
        if party:
            party["invites"].pop(me, None)
        return _ok(me, now)


def leave(me, now=None):
    now = now or time.time()
    with _lock:
        c = _remove_member_locked(me, now, "left")
        result = _ok(me, now)
    _fire_cancels([c] if c else [])
    return result


def kick(me, target, now=None):
    now = now or time.time()
    with _lock:
        party = _parties.get(_member_party.get(me))
        if not party or party["host"] != me:
            return {"error": "방장만 내보낼 수 있습니다."}
        if target == me or target not in party["members"]:
            return {"error": "방에 없는 사람입니다."}
        c = _remove_member_locked(target, now, "kicked")
        result = _ok(me, now)
    _fire_cancels([c] if c else [])
    return result


# ── 같이 매치 찾기 ────────────────────────────────────────────────────


def start_search(me, team_size, mode="ranked", now=None):
    """방장이 "랭크전 매치"나 "일반 매치"를 누르면 — 방을 찾는 중으로 바꾼다. 팀원들의 poll이
    이걸 보고 "함께 입장"을 띄운다(src/main.js). 실제 묶음 매칭은 각자 웹소켓으로 들어와야
    시작된다."""
    now = now or time.time()
    mode = mode if mode in ("ranked", "normal") else "ranked"
    with _lock:
        _purge_locked(now)
        party = _parties.get(_member_party.get(me))
        if not party or party["host"] != me:
            return {"error": "방장만 매치를 시작할 수 있습니다."}
        size = len(party["members"])
        if size < 2:
            return {"error": "방에 친구가 없습니다."}
        if team_size not in (2, 3) or team_size < size:
            return {"error": f"{size}명 방은 {size}v{size} 이상으로만 찾을 수 있습니다."}
        not_ready = [m for m in party["members"] if m != me and not _is_ready(m, now)]
        if not_ready:
            return {"error": f"{', '.join(not_ready)} 님이 아직 준비되지 않았습니다(매치 중이거나 메뉴 밖).", "notReady": not_ready}
        if mode == "ranked":
            # 메뉴에는 있지만 신뢰도·이탈 페널티로 랭크전만 막힌 팀원 — 일반 매치는 같이 할 수 있다.
            blocked = [m for m in party["members"] if m != me and not _is_ready(m, now, "ranked")]
            if blocked:
                return {"error": f"{', '.join(blocked)} 님은 지금 랭크전을 할 수 없습니다(신뢰도·이탈 페널티) — 일반 매치는 같이 할 수 있습니다.",
                        "notReady": blocked}
        party["status"] = "searching"
        party["teamSize"] = team_size
        party["mode"] = mode
        party["searchId"] += 1
        party["invites"].clear()  # 찾는 동안엔 사람이 바뀌면 안 된다
        return _ok(me, now)


def cancel_search(me, reason="declined", now=None):
    """팀원이 "거절"했거나 시간 안에 안 들어왔을 때 — 찾기를 취소한다(방은 그대로)."""
    now = now or time.time()
    cancelled = []
    with _lock:
        party = _parties.get(_member_party.get(me))
        if party and party["status"] == "searching":
            party["status"] = "idle"
            party["teamSize"] = None
            party["mode"] = None
            cancelled.append((party["id"], reason))
        result = _ok(me, now)
    _fire_cancels(cancelled)
    return result


def end_search(party_id, search_id=None):
    """match.py가 부른다 — 묶음이 방(매치)에 들어갔거나 대기열에서 빠졌을 때. 방은 남는다."""
    with _lock:
        party = _parties.get(party_id)
        if party and (search_id is None or party["searchId"] == search_id):
            party["status"] = "idle"
            party["teamSize"] = None
            party["mode"] = None


def reset_for_tests():
    with _lock:
        _parties.clear()
        _member_party.clear()
        _last_poll.clear()
        _ready.clear()
