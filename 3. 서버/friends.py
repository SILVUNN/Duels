"""친구 — 0. 설계/11. 친구.md의 사용자 확정 규칙.

닉네임 검색으로 친구를 찾고(수락이 필요한 양방향 관계), 전판에 같이 했던 아군이 24시간
동안 추천 친구로 뜬다.

**왜 서버가 판정하나**: 이 프로젝트의 기본 모델은 "클라이언트가 계산하고 서버가 저장"인데
(2. 개발/3. 서버 기술 선택.md "신뢰 모델"), 친구는 **예외**다. 친구 관계는 두 계정에 걸친
값이라, 클라이언트가 "우리는 친구다"라고 주장하게 두면 남의 친구 목록에 자기를 끼워 넣을
수 있다. 신뢰도·휴면 방지와 달리 내 프로필 안의 숫자가 아니다.

**한 쌍을 한 줄로**: friends 테이블은 (user_a, user_b)를 **사전순으로 정렬해** 저장한다.
그러면 누가 신청했는지와 무관하게 한 번의 조회로 관계를 찾고, 같은 쌍이 두 줄로 들어가는
일을 기본키가 원천적으로 막는다. 누가 신청했는지는 requested_by가 따로 기억한다 — 수락
버튼은 받은 쪽에만 보여야 하기 때문이다.

**추천 친구의 만료**: 이 서버에는 cron이 없다. dormancy.py·season.py와 같은 **지연 평가**다
— 목록을 조회할 때 24시간이 지난 줄을 지우고 남은 것만 돌려준다.
"""

import sqlite3
import time

# 추천 친구가 목록에 남아 있는 시간 — 사용자 확정 "24시간 동안 친추를 안 했다면 추천 친구
# 목록에서 사라지게 된다". 기준 시각은 그 매치가 끝난 시각이다.
SUGGESTION_TTL_SECONDS = 24 * 60 * 60

# 검색 제한 — 한 글자만 넣고 전체 계정을 긁어가지 못하게 최소 길이를 두고, 돌려주는 수도
# 묶는다(0. 설계/11. 친구.md "검색 규칙").
MIN_QUERY_LENGTH = 2
MAX_SEARCH_RESULTS = 20

# 한 번에 추천으로 올릴 수 있는 아군 수 — 3v3의 아군은 최대 2명이라 넉넉한 상한이다.
MAX_SUGGEST_AT_ONCE = 8

_db_path = None


def init(db_path):
    """server.py가 시작할 때 한 번 부른다 — 테이블을 만들고 DB 경로를 기억한다."""
    global _db_path
    _db_path = db_path
    conn = _connect()
    try:
        conn.execute(
            """CREATE TABLE IF NOT EXISTS friends (
                 user_a TEXT NOT NULL,
                 user_b TEXT NOT NULL,
                 status TEXT NOT NULL,
                 requested_by TEXT NOT NULL,
                 created_at REAL NOT NULL,
                 PRIMARY KEY (user_a, user_b)
               )"""
        )
        conn.execute(
            """CREATE TABLE IF NOT EXISTS friend_suggestions (
                 username TEXT NOT NULL,
                 teammate TEXT NOT NULL,
                 expires_at REAL NOT NULL,
                 PRIMARY KEY (username, teammate)
               )"""
        )
        conn.commit()
    finally:
        conn.close()


def _connect():
    conn = sqlite3.connect(_db_path)
    conn.row_factory = sqlite3.Row
    return conn


# 한 쌍을 언제나 같은 순서로 — 이 함수를 거치지 않고 테이블을 건드리면 같은 쌍이 두 줄로
# 들어갈 수 있으니, 아래 모든 쿼리는 반드시 이걸 쓴다.
def _pair(a, b):
    return (a, b) if a <= b else (b, a)


def _relation(conn, me, other):
    """나와 상대의 관계 한 줄. 없으면 None."""
    user_a, user_b = _pair(me, other)
    return conn.execute(
        "SELECT * FROM friends WHERE user_a = ? AND user_b = ?", (user_a, user_b)
    ).fetchone()


def _account_exists(conn, username):
    """실제 계정인지 — 봇 계정(is_bot=1)은 친구 대상이 아니라 없는 것으로 본다."""
    row = conn.execute(
        "SELECT is_bot FROM accounts WHERE username = ?", (username,)
    ).fetchone()
    return bool(row) and not row["is_bot"]


# 관계를 화면이 쓰는 한 단어로 — 검색 결과의 버튼이 "친구 추가"인지 "신청함"인지 "친구"인지
# 정한다(0. 설계/11. 친구.md "검색 규칙").
def _relation_state(row, me):
    if not row:
        return "none"
    if row["status"] == "accepted":
        return "friend"
    return "outgoing" if row["requested_by"] == me else "incoming"


def _purge_expired(conn, now):
    """만료된 추천을 지운다 — 조회·변경 때마다 불러 지연 평가한다(cron이 없다)."""
    conn.execute("DELETE FROM friend_suggestions WHERE expires_at <= ?", (now,))


# ── 조회 ────────────────────────────────────────────────────────────────────

def overview(me, online_usernames, rank_lookup, now=None, status_lookup=None):
    """친구 화면이 필요한 네 목록을 한 번에 돌려준다 — 화면을 열 때 요청이 네 번 나가지
    않게 한다(0. 설계/11. 친구.md "API").

    online_usernames: 지금 접속 중인 아이디 집합(server.py가 모아서 넘긴다).
    rank_lookup: 아이디 목록을 받아 {아이디: 랭크표시} 를 돌려주는 함수.
    status_lookup: 아이디 목록 → {아이디: {"status": "queue"|"match", "live": {...}}}. 친구 줄에
      "매치 찾는 중"·"대전 중(스코어, 관전)"을 보여 주는 데 쓴다(0. 설계/12. 전적과 관전.md).
    """
    now = time.time() if now is None else now
    conn = _connect()
    try:
        _purge_expired(conn, now)
        conn.commit()
        rows = conn.execute(
            "SELECT * FROM friends WHERE user_a = ? OR user_b = ?", (me, me)
        ).fetchall()
        suggestions = conn.execute(
            "SELECT teammate, expires_at FROM friend_suggestions WHERE username = ?"
            " ORDER BY expires_at DESC",
            (me,),
        ).fetchall()
    finally:
        conn.close()

    friends, incoming, outgoing = [], [], []
    for row in rows:
        other = row["user_b"] if row["user_a"] == me else row["user_a"]
        entry = {"username": other, "since": row["created_at"]}
        if row["status"] == "accepted":
            friends.append(entry)
        elif row["requested_by"] == me:
            outgoing.append(entry)
        else:
            incoming.append(entry)

    suggested = [
        {"username": s["teammate"], "expiresAt": s["expires_at"]}
        for s in suggestions
        # 이미 친구이거나 신청이 오간 사람은 추천에서 빼고 보낸다 — 할 일이 없는 항목이다
        # (0. 설계/11. 친구.md "추천 친구"). 지우지는 않는다: 신청을 취소하면 남은
        # 24시간 동안 다시 추천으로 보여야 한다.
        if s["teammate"] not in {f["username"] for f in friends}
        and s["teammate"] not in {o["username"] for o in outgoing}
        and s["teammate"] not in {i["username"] for i in incoming}
    ]

    names = [e["username"] for e in friends + incoming + outgoing + suggested]
    ranks_by_name = rank_lookup(names) if names else {}
    for entry in friends + incoming + outgoing + suggested:
        entry["online"] = entry["username"] in online_usernames
        entry["rank"] = ranks_by_name.get(entry["username"])
    # 친구만 — 대전 중인지·매치를 찾는 중인지(받은/보낸 신청·추천에는 할 수 있는 게 없다).
    statuses = status_lookup([f["username"] for f in friends]) if status_lookup and friends else {}
    for entry in friends:
        st = statuses.get(entry["username"])
        entry["status"] = st["status"] if st else ("online" if entry["online"] else "offline")
        if st and st.get("live"):
            entry["live"] = st["live"]

    # 친구 목록은 대전 중 → 매치 찾는 중 → 접속 중 → 오프라인 순 — 관전·초대할 수 있는 상대를
    # 먼저 보여 준다. 같은 상태끼리는 이름순.
    order = {"match": 0, "queue": 1, "online": 2, "offline": 3}
    friends.sort(key=lambda e: (order.get(e.get("status"), 3), e["username"]))
    return {
        "friends": friends,
        "incoming": incoming,
        "outgoing": outgoing,
        "suggested": suggested,
    }


def search(me, query, online_usernames, rank_lookup, now=None):
    """닉네임으로 찾는다. 부분 일치이고, 앞부분이 같은 쪽을 위로 올린다."""
    now = time.time() if now is None else now
    text = (query or "").strip()
    if len(text) < MIN_QUERY_LENGTH:
        return {"error": f"{MIN_QUERY_LENGTH}글자 이상 입력해 주세요.", "results": []}

    conn = _connect()
    try:
        # LIKE의 특수문자(% _)를 그대로 넣으면 전체 검색이 되므로 이스케이프한다.
        escaped = text.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
        rows = conn.execute(
            "SELECT username FROM accounts"
            " WHERE is_bot = 0 AND username <> ? AND username LIKE ? ESCAPE '\\'"
            " ORDER BY username LIMIT ?",
            (me, f"%{escaped}%", MAX_SEARCH_RESULTS),
        ).fetchall()
        found = [r["username"] for r in rows]
        states = {}
        for name in found:
            states[name] = _relation_state(_relation(conn, me, name), me)
    finally:
        conn.close()

    lowered = text.lower()
    # 앞부분이 같은 쪽을 먼저 — "ab"로 찾으면 "abc"가 "xab"보다 위다.
    found.sort(key=lambda n: (not n.lower().startswith(lowered), n.lower()))
    ranks_by_name = rank_lookup(found) if found else {}
    return {
        "results": [
            {
                "username": name,
                "state": states[name],
                "online": name in online_usernames,
                "rank": ranks_by_name.get(name),
            }
            for name in found
        ]
    }


# ── 변경 ────────────────────────────────────────────────────────────────────

def request(me, other, now=None):
    """친구 신청. 상대가 이미 나에게 신청해 둔 상태면 그 자리에서 수락 처리한다 —
    서로 원한다는 뜻이니 기다릴 이유가 없다(0. 설계/11. 친구.md)."""
    now = time.time() if now is None else now
    other = (other or "").strip()
    if not other:
        return {"error": "아이디를 입력해 주세요."}
    if other == me:
        return {"error": "자기 자신에게는 친구 신청을 할 수 없습니다."}

    conn = _connect()
    try:
        if not _account_exists(conn, other):
            return {"error": "그 아이디의 계정을 찾을 수 없습니다."}
        row = _relation(conn, me, other)
        if row:
            if row["status"] == "accepted":
                return {"error": "이미 친구입니다."}
            if row["requested_by"] == me:
                return {"error": "이미 신청했습니다. 상대의 수락을 기다리는 중입니다."}
            # 상대가 먼저 보낸 신청이 있다 — 바로 친구가 된다.
            user_a, user_b = _pair(me, other)
            conn.execute(
                "UPDATE friends SET status = 'accepted', created_at = ?"
                " WHERE user_a = ? AND user_b = ?",
                (now, user_a, user_b),
            )
            _clear_suggestion(conn, me, other)
            conn.commit()
            return {"ok": True, "state": "friend"}

        user_a, user_b = _pair(me, other)
        conn.execute(
            "INSERT INTO friends (user_a, user_b, status, requested_by, created_at)"
            " VALUES (?, ?, 'pending', ?, ?)",
            (user_a, user_b, me, now),
        )
        conn.commit()
        return {"ok": True, "state": "outgoing"}
    finally:
        conn.close()


def accept(me, other, now=None):
    """받은 신청을 수락한다. 내가 보낸 신청은 내가 수락할 수 없다."""
    now = time.time() if now is None else now
    conn = _connect()
    try:
        row = _relation(conn, me, other or "")
        if not row or row["status"] != "pending":
            return {"error": "받은 친구 신청이 없습니다."}
        if row["requested_by"] == me:
            return {"error": "내가 보낸 신청은 수락할 수 없습니다."}
        user_a, user_b = _pair(me, other)
        conn.execute(
            "UPDATE friends SET status = 'accepted', created_at = ?"
            " WHERE user_a = ? AND user_b = ?",
            (now, user_a, user_b),
        )
        _clear_suggestion(conn, me, other)
        conn.commit()
        return {"ok": True, "state": "friend"}
    finally:
        conn.close()


def decline(me, other):
    """받은 신청 거절 / 보낸 신청 취소 — 둘 다 관계를 지운다. 거절 기록을 남기지 않아
    나중에 다시 신청할 수 있다(0. 설계/11. 친구.md)."""
    conn = _connect()
    try:
        row = _relation(conn, me, other or "")
        if not row or row["status"] != "pending":
            return {"error": "처리할 친구 신청이 없습니다."}
        user_a, user_b = _pair(me, other)
        conn.execute("DELETE FROM friends WHERE user_a = ? AND user_b = ?", (user_a, user_b))
        conn.commit()
        return {"ok": True, "state": "none"}
    finally:
        conn.close()


def remove(me, other):
    """친구 삭제 — 양방향 관계라 한 줄을 지우면 양쪽 모두에서 사라진다."""
    conn = _connect()
    try:
        row = _relation(conn, me, other or "")
        if not row or row["status"] != "accepted":
            return {"error": "친구가 아닙니다."}
        user_a, user_b = _pair(me, other)
        conn.execute("DELETE FROM friends WHERE user_a = ? AND user_b = ?", (user_a, user_b))
        conn.commit()
        return {"ok": True, "state": "none"}
    finally:
        conn.close()


def _clear_suggestion(conn, me, other):
    """친구가 됐으면 추천에서 지운다 — 양쪽 모두에서."""
    conn.execute(
        "DELETE FROM friend_suggestions WHERE (username = ? AND teammate = ?)"
        " OR (username = ? AND teammate = ?)",
        (me, other, other, me),
    )


# ── 추천 친구 ───────────────────────────────────────────────────────────────

def suggest(me, teammates, now=None):
    """전판에 같이 했던 아군을 추천에 올린다. 매치가 끝날 때 클라이언트가 부른다.

    받은 이름이 **실제 계정인지, 봇이 아닌지** 서버가 다시 확인한다 — 없는 이름을 보내
    목록을 더럽히지 못하게 한다. "정말 그 매치에 같이 있었는지"까지는 검증하지 않는다
    (0. 설계/11. 친구.md "설계 결정"의 근거 참고).

    **양쪽 모두에게** 올린다 — 같이 한 건 서로이므로, 상대의 추천 목록에도 내가 떠야 한다.
    """
    now = time.time() if now is None else now
    names = [n for n in (teammates or []) if isinstance(n, str)][:MAX_SUGGEST_AT_ONCE]
    expires_at = now + SUGGESTION_TTL_SECONDS
    added = []
    conn = _connect()
    try:
        _purge_expired(conn, now)
        for raw in names:
            other = raw.strip()
            if not other or other == me or not _account_exists(conn, other):
                continue
            # 이미 친구거나 신청이 오간 사이면 추천할 이유가 없다.
            row = _relation(conn, me, other)
            if row:
                continue
            # 같은 사람과 또 한 판 하면 24시간이 다시 시작된다 — expires_at을 새로 쓴다
            # (사용자 확정 해석, 0. 설계/11. 친구.md).
            for a, b in ((me, other), (other, me)):
                conn.execute(
                    "INSERT INTO friend_suggestions (username, teammate, expires_at)"
                    " VALUES (?, ?, ?)"
                    " ON CONFLICT(username, teammate) DO UPDATE SET expires_at = ?",
                    (a, b, expires_at, expires_at),
                )
            added.append(other)
        conn.commit()
    finally:
        conn.close()
    return {"ok": True, "added": added, "expiresAt": expires_at}


def hide_suggestion(me, other):
    """추천 친구를 숨긴다 — 내 목록에서만 지운다(상대 쪽은 그대로 둔다)."""
    conn = _connect()
    try:
        conn.execute(
            "DELETE FROM friend_suggestions WHERE username = ? AND teammate = ?",
            (me, other or ""),
        )
        conn.commit()
    finally:
        conn.close()
    return {"ok": True}


# 받은 신청 수 — 시작 메뉴의 친구 버튼에 붙는 배지용(0. 설계/11. 친구.md "화면").
def are_friends(me, other):
    """서로 친구(수락까지 끝난 관계)인가 — 방 초대(party.py)는 친구에게만 보낼 수 있다."""
    conn = _connect()
    try:
        row = _relation(conn, me, other)
    finally:
        conn.close()
    return bool(row) and row["status"] == "accepted"


def incoming_count(me, now=None):
    conn = _connect()
    try:
        row = conn.execute(
            "SELECT COUNT(*) AS n FROM friends"
            " WHERE status = 'pending' AND requested_by <> ?"
            " AND (user_a = ? OR user_b = ?)",
            (me, me, me),
        ).fetchone()
        return int(row["n"]) if row else 0
    finally:
        conn.close()
