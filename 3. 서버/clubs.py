"""클럽 — 0. 설계/17. 클럽.md.

사용자 요청: "보석이 제일 중요한 재화인데 쓰이는 곳에 거의 없음. (이 문제는 클럽 개설에도 보석을
써야 되게 만들 것이다.) 클럽을 개설하는 데 필요한 보석의 수: 50개 / 최대 인원수: 50명".

**왜 서버가 판정하나**: 친구(friends.py)와 같은 이유다 — 클럽은 여러 계정에 걸친 값이라, 클라이언트가
"나는 이 클럽 소속이다"라고 주장하게 두면 남의 클럽에 자기를 끼워 넣을 수 있다. 개설 비용(보석 50개)도
여기서 깎는다 — 클라이언트가 깎고 따로 알리면, 깎지 않고 만들기만 하는 길이 생긴다. 깎는 것과 만드는 것은
**한 트랜잭션**이고, 갱신된 프로필 전체를 돌려준다(보석 상품 구매와 같은 길 — bundles.buy_with_gems,
클라이언트는 src/profile.js의 adoptServerProfile로 받아들인다).

**한 사람은 한 클럽**: club_members의 기본키가 username이라 두 클럽에 동시에 들어가는 일을 표가 원천적으로
막는다. 클럽장은 clubs.leader 한 칸이 기억한다(역할 칸을 줄마다 두면 클럽장이 둘이 되는 순간이 생길 수 있다).

**등급 4단계**(사용자 확정 — 4단계 안을 골랐다): 클럽장 · 부클럽장 · 운영진 · 멤버. 클럽장은 위의 clubs.leader가, 나머지
셋은 club_members.role("vice" · "officer" · "member")이 기억한다 — 클럽장 줄의 role 칸은 쓰지 않는다(_role_of). 권한은
"윗등급이 아랫등급을" 원칙 하나로 판정한다(ROLE_RANK):
  - 개발자   (관리자 계정만 — 사용자 요청 "wkjwjn 계정은 클럽에 있는 누구든지 추방 가능. (클럽장의 한단계 위인 등급인 개발자)")
             클럽장보다 한 단계 위. 클럽장까지 누구든 내보내고, 클럽장이 아닌 사람의 등급을 바꾸고, 클럽 설정을 바꾼다.
             클럽장 자리는 여전히 "넘기기"로만 옮긴다 — 개발자가 클럽장을 내보내면 탈퇴 때와 같은 차례로 다음 클럽장이 선다.
  - 클럽장   모든 권한 — 클럽장 넘기기 · 설정 · 누구든 올리기/내리기 · 내보내기
  - 부클럽장 운영진 · 멤버를 올리기/내리기(운영진까지) · 내보내기, 가입 신청 처리
  - 운영진   가입 신청 수락 · 거절
  - 멤버     권한 없음

**태그**(사용자 요청 — "클럽에 필수 앞 닉네임을 써놓으면, 그 클럽에 가입하였을때 강제로 닉네임 앞에 예시로: WAK/ 원래 닉네임으로
표기된다"): 클럽장이 태그를 정해 두면 구성원의 이름은 어디서든 "태그/ 이름"으로 보인다. 구성원이 끌 수 없다(클럽이 정한다).
표시는 게임이 한다 — 서버는 이름 → 태그를 알려 준다(tag_map, server.py의 /api/club-tags · 매치 명단). 아이디 자체는 바뀌지 않는다
(로그인 · 친구 · 전적의 열쇠는 그대로). 규칙은 TAG_MIN ~ TAG_MAX자 영문 · 숫자 · 한글, 비속어 · 운영자 사칭 금지, 다른 클럽과
겹치지 않게(대소문자 무시). 비워 두면 태그 없음.

**정원**: 가입·수락은 전부 BEGIN IMMEDIATE 안에서 인원을 세고 넣는다 — 마지막 한 자리에 두 사람이 동시에
들어와 51명이 되는 일이 없다.
"""

import json
import re
import sqlite3
import time

import currency
import profanity

# 사용자 확정 — "클럽을 개설하는데 필요한 보석의 수: 50개", "최대 인원수: 50명".
# 1. 게임/src/config.js의 CLUB과 같은 값으로 유지한다(화면에 적히는 값이다 — 판정은 여기가 한다).
CREATE_COST_GEMS = 50
MAX_MEMBERS = 50

# 아래는 설계 결정(0. 설계/17. 클럽.md) — 사용자가 정한 건 개설 비용과 정원 둘뿐이다.
NAME_MIN = 2
NAME_MAX = 12
DESCRIPTION_MAX = 60
BADGE_ICONS = 8      # 엠블럼 그림 수(src/ui.js의 CLUB_ICONS와 같다)
BADGE_COLORS = 8     # 엠블럼 색 수(src/ui.js의 CLUB_COLORS와 같다)
JOIN_MODES = ("open", "approval")  # 바로 가입 / 운영진 이상이 수락해야 가입

# 등급 — 숫자가 클수록 윗등급. "leader"는 저장하지 않고 clubs.leader에서, "developer"는 관리자 아이디에서 나온다(_role_of).
ROLE_RANK = {"member": 0, "officer": 1, "vice": 2, "leader": 3, "developer": 4}
ASSIGNABLE_ROLES = ("vice", "officer", "member")  # 올리기/내리기로 줄 수 있는 등급(클럽장은 "넘기기"로만)
REVIEW_RANK = ROLE_RANK["officer"]  # 가입 신청을 처리할 수 있는 가장 낮은 등급
MANAGE_RANK = ROLE_RANK["vice"]     # 등급 바꾸기 · 내보내기를 할 수 있는 가장 낮은 등급
MAX_REQUESTS_PER_USER = 5   # 한 사람이 동시에 넣어 둘 수 있는 가입 신청
MAX_REQUESTS_PER_CLUB = 50  # 한 클럽에 쌓일 수 있는 가입 신청
LIST_LIMIT = 40             # 목록·검색 한 번에 돌려주는 클럽 수

# 이름에 쓸 수 있는 글자 — 한글 · 영문 · 숫자 · 밑줄 · 가운데 공백.
_NAME_RE = re.compile(r"^[0-9A-Za-z가-힣_ ]+$")

# 태그(위 "태그") — 이름 앞에 붙어 늘 보이니 짧게. 운영진으로 보이는 말은 막는다(대소문자 · 띄어쓰기 무시).
TAG_MIN = 2
TAG_MAX = 5
_TAG_RE = re.compile(r"^[0-9A-Za-z가-힣]+$")
_TAG_RESERVED = {"admin", "gm", "dev", "duels", "mod", "staff", "관리자", "운영자", "운영", "개발자", "개발", "공식", "운영진"}

_db_path = None

# 공식 클럽(파란 체크) — 관리자 계정이 들어 있는 클럽(사용자 요청 — "관리자 계정인 wkjwjn 계정 클럽에는 파란 체크 표시가 있게").
# 관리자 아이디는 server.py의 ADMIN_USERNAME이 원본이라 init으로 받는다(여기 또 적으면 한쪽만 바뀐다).
_admin_username = None


def init(db_path, admin_username=None):
    """server.py가 시작할 때 한 번 부른다 — 표를 만들고 DB 경로 · 관리자 아이디를 기억한다."""
    global _db_path, _admin_username
    _db_path = db_path
    _admin_username = admin_username
    conn = _connect()
    try:
        conn.execute(
            """CREATE TABLE IF NOT EXISTS clubs (
                 club_id INTEGER PRIMARY KEY AUTOINCREMENT,
                 name TEXT NOT NULL,
                 name_key TEXT NOT NULL UNIQUE,
                 description TEXT NOT NULL DEFAULT '',
                 badge INTEGER NOT NULL DEFAULT 0,
                 color INTEGER NOT NULL DEFAULT 0,
                 join_mode TEXT NOT NULL DEFAULT 'open',
                 leader TEXT NOT NULL,
                 created_at REAL NOT NULL
               )"""
        )
        conn.execute(
            """CREATE TABLE IF NOT EXISTS club_members (
                 username TEXT PRIMARY KEY,
                 club_id INTEGER NOT NULL,
                 joined_at REAL NOT NULL
               )"""
        )
        # 등급 칸 — 4단계 등급이 생기기 전(v0.185.0)에 만든 표에는 없어서 나중에 붙인다. 그때 있던 사람은 전부 멤버다.
        cols = {row[1] for row in conn.execute("PRAGMA table_info(club_members)")}
        if "role" not in cols:
            conn.execute("ALTER TABLE club_members ADD COLUMN role TEXT NOT NULL DEFAULT 'member'")
        conn.execute("CREATE INDEX IF NOT EXISTS club_members_club ON club_members (club_id)")
        club_cols = {row[1] for row in conn.execute("PRAGMA table_info(clubs)")}
        if "tag" not in club_cols:
            conn.execute("ALTER TABLE clubs ADD COLUMN tag TEXT NOT NULL DEFAULT ''")
        if "tag_key" not in club_cols:
            conn.execute("ALTER TABLE clubs ADD COLUMN tag_key TEXT NOT NULL DEFAULT ''")
        conn.execute("CREATE UNIQUE INDEX IF NOT EXISTS clubs_tag_key ON clubs (tag_key) WHERE tag_key != ''")
        conn.execute(
            """CREATE TABLE IF NOT EXISTS club_requests (
                 club_id INTEGER NOT NULL,
                 username TEXT NOT NULL,
                 created_at REAL NOT NULL,
                 PRIMARY KEY (club_id, username)
               )"""
        )
        conn.commit()
    finally:
        conn.close()


def _connect():
    conn = sqlite3.connect(_db_path)
    conn.row_factory = sqlite3.Row
    return conn


# ── 입력 다듬기 ──────────────────────────────────────────────────────────────

def _clean_name(value):
    """클럽 이름을 다듬어 (이름, 오류)로 돌려준다 — 앞뒤 공백을 떼고 가운데 공백은 하나로 줄인다."""
    if not isinstance(value, str):
        return None, "클럽 이름을 입력해 주세요."
    name = " ".join(value.split())
    if not NAME_MIN <= len(name) <= NAME_MAX:
        return None, f"클럽 이름은 {NAME_MIN}~{NAME_MAX}자로 지어 주세요."
    if not _NAME_RE.match(name):
        return None, "클럽 이름에는 한글 · 영문 · 숫자 · 밑줄 · 공백만 쓸 수 있습니다."
    # 비속어 · 욕설 — 띄어 쓰거나 숫자를 끼워 피해 가는 것까지 본다(profanity.py).
    if not profanity.is_clean(name):
        return None, "클럽 이름에 쓸 수 없는 말이 들어 있습니다. 다른 이름을 골라 주세요."
    return name, None


def _clean_tag(value):
    """태그를 다듬어 (태그, 오류)로 — 빈 값이면 ("", None)(태그 없음)."""
    if value is None:
        return "", None
    if not isinstance(value, str):
        return None, "태그를 다시 확인해 주세요."
    tag = "".join(value.split())
    if not tag:
        return "", None
    if not TAG_MIN <= len(tag) <= TAG_MAX:
        return None, f"태그는 {TAG_MIN}~{TAG_MAX}자로 정해 주세요."
    if not _TAG_RE.match(tag):
        return None, "태그에는 한글 · 영문 · 숫자만 쓸 수 있습니다."
    if tag.casefold() in _TAG_RESERVED:
        return None, "운영진으로 보일 수 있는 태그는 쓸 수 없습니다."
    if not profanity.is_clean(tag):
        return None, "태그에 쓸 수 없는 말이 들어 있습니다. 다른 태그를 골라 주세요."
    return tag, None


def _tag_taken(conn, tag, except_club=None):
    if not tag:
        return False
    row = conn.execute("SELECT club_id FROM clubs WHERE tag_key = ?", (tag.casefold(),)).fetchone()
    return bool(row) and row["club_id"] != except_club


# 같은 이름인지 견줄 때 쓰는 열쇠 — 대소문자와 공백을 무시한다("Night Owls" = "nightowls").
def _name_key(name):
    return "".join(name.split()).casefold()


def _clean_description(value):
    if not isinstance(value, str):
        return ""
    return " ".join(value.split())[:DESCRIPTION_MAX]


def _clean_index(value, count):
    return value if isinstance(value, int) and not isinstance(value, bool) and 0 <= value < count else 0


def _clean_join_mode(value):
    return value if value in JOIN_MODES else "open"


# ── 조회 도우미 ──────────────────────────────────────────────────────────────

def _membership(conn, username):
    return conn.execute("SELECT * FROM club_members WHERE username = ?", (username,)).fetchone()


def _club(conn, club_id):
    return conn.execute("SELECT * FROM clubs WHERE club_id = ?", (club_id,)).fetchone()


def _role_of(club, member_row):
    """한 사람의 실제 등급 — 관리자 계정은 어디서든 개발자, 클럽장은 clubs.leader가 정하고, 나머지는 줄의 role 칸이다."""
    if _admin_username and member_row["username"] == _admin_username:
        return "developer"
    if member_row["username"] == club["leader"]:
        return "leader"
    role = member_row["role"] if "role" in member_row.keys() else "member"
    return role if role in ASSIGNABLE_ROLES else "member"


def _member_count(conn, club_id):
    return conn.execute("SELECT COUNT(*) AS n FROM club_members WHERE club_id = ?", (club_id,)).fetchone()["n"]


def _verified(conn, club_id):
    """공식 클럽인가 — 관리자 계정이 구성원(등급 무관)으로 들어 있으면 그렇다. 관리자가 나가면 표시도 사라진다."""
    if not _admin_username:
        return False
    return conn.execute(
        "SELECT 1 FROM club_members WHERE club_id = ? AND username = ?", (club_id, _admin_username)
    ).fetchone() is not None


def _club_card(conn, row):
    """목록 · 신청 줄에 쓰는 클럽 한 장(구성원 목록 없이)."""
    return {
        "verified": _verified(conn, row["club_id"]),
        "id": row["club_id"],
        "name": row["name"],
        "tag": row["tag"],
        "description": row["description"],
        "badge": row["badge"],
        "color": row["color"],
        "joinMode": row["join_mode"],
        "leader": row["leader"],
        "memberCount": _member_count(conn, row["club_id"]),
        "maxMembers": MAX_MEMBERS,
    }


def config():
    """화면이 적어야 하는 수(개설 비용 · 정원 · 글자 수) — 값의 원본은 이 파일이다."""
    return {
        "createCost": CREATE_COST_GEMS,
        "maxMembers": MAX_MEMBERS,
        "nameMin": NAME_MIN,
        "nameMax": NAME_MAX,
        "descriptionMax": DESCRIPTION_MAX,
        "tagMin": TAG_MIN,
        "tagMax": TAG_MAX,
        "maxRequests": MAX_REQUESTS_PER_USER,
    }


def overview(me, online_usernames=(), rank_lookup=None, position_lookup=None):
    """클럽 화면이 필요한 것을 한 번에 — 내 클럽(구성원 · 클럽장이면 받은 가입 신청) 또는 내가 넣어 둔 신청.

    online_usernames: 지금 접속 중인 아이디 집합. rank_lookup: 아이디 목록 → {아이디: 랭크 포인트}.
    position_lookup: 아이디 목록 → {아이디: 랭크 리더보드 등수} — 엘리트 · 프로처럼 등수로 정해지는 랭크를 화면이 그리게 한다.
    """
    conn = _connect()
    try:
        result = {"config": config(), "club": None, "requests": [], "pending": 0}
        mine = _membership(conn, me)
        if not mine:
            rows = conn.execute(
                "SELECT c.*, r.created_at AS requested_at FROM club_requests r JOIN clubs c ON c.club_id = r.club_id"
                " WHERE r.username = ? ORDER BY r.created_at DESC",
                (me,),
            ).fetchall()
            result["requests"] = [{**_club_card(conn, row), "requestedAt": row["requested_at"]} for row in rows]
            return result

        club = _club(conn, mine["club_id"])
        members = conn.execute(
            "SELECT username, joined_at, role FROM club_members WHERE club_id = ? ORDER BY joined_at, username",
            (club["club_id"],),
        ).fetchall()
        is_leader = club["leader"] == me
        my_role = _role_of(club, mine)
        requests = []
        if ROLE_RANK[my_role] >= REVIEW_RANK:
            requests = conn.execute(
                "SELECT username, created_at FROM club_requests WHERE club_id = ? ORDER BY created_at",
                (club["club_id"],),
            ).fetchall()
    finally:
        conn.close()

    names = [m["username"] for m in members] + [r["username"] for r in requests]
    ranks = rank_lookup(names) if rank_lookup else {}
    positions = position_lookup(names) if position_lookup else {}
    online = set(online_usernames)
    member_list = [
        {
            "username": m["username"],
            "role": _role_of(club, m),
            "joinedAt": m["joined_at"],
            "online": m["username"] in online,
            "rankPoints": ranks.get(m["username"], 0),
            "rankPosition": positions.get(m["username"]),
        }
        for m in members
    ]
    # 윗등급부터(클럽장 → 부클럽장 → 운영진 → 멤버), 같은 등급 안에서는 접속 중인 사람, 그다음 먼저 들어온 순서.
    member_list.sort(key=lambda m: (-ROLE_RANK[m["role"]], not m["online"], m["joinedAt"], m["username"]))
    result["club"] = {
        "verified": any(m["username"] == _admin_username for m in member_list) if _admin_username else False,
        "id": club["club_id"],
        "name": club["name"],
        "tag": club["tag"],
        "description": club["description"],
        "badge": club["badge"],
        "color": club["color"],
        "joinMode": club["join_mode"],
        "leader": club["leader"],
        "createdAt": club["created_at"],
        "memberCount": len(member_list),
        "maxMembers": MAX_MEMBERS,
        "isLeader": is_leader,
        "canEdit": is_leader or my_role == "developer",  # 클럽 설정을 바꿀 수 있나(클럽장 · 개발자)
        "myRole": my_role,
        "roleCounts": {role: sum(1 for m in member_list if m["role"] == role) for role in ROLE_RANK},
        "members": member_list,
        "requests": [
            {"username": r["username"], "createdAt": r["created_at"], "online": r["username"] in online,
             "rankPoints": ranks.get(r["username"], 0), "rankPosition": positions.get(r["username"])}
            for r in requests
        ],
    }
    result["pending"] = len(requests)
    return result


def list_clubs(me, query=""):
    """클럽 목록 — 사람 많은 순(같으면 먼저 생긴 순). query가 있으면 이름에 그 글자가 든 클럽만."""
    key = _name_key(query) if isinstance(query, str) else ""
    conn = _connect()
    try:
        sql = (
            "SELECT c.*, (SELECT COUNT(*) FROM club_members m WHERE m.club_id = c.club_id) AS members"
            " FROM clubs c"
        )
        params = []
        if key:
            escaped = key.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
            sql += " WHERE c.name_key LIKE ? ESCAPE '\\'"
            params.append(f"%{escaped}%")
        sql += " ORDER BY members DESC, c.created_at LIMIT ?"
        params.append(LIST_LIMIT)
        rows = conn.execute(sql, params).fetchall()
        requested = {
            r["club_id"] for r in conn.execute("SELECT club_id FROM club_requests WHERE username = ?", (me,))
        }
        clubs = []
        for row in rows:
            card = _club_card(conn, row)
            card["requested"] = row["club_id"] in requested
            clubs.append(card)
        return {"clubs": clubs}
    finally:
        conn.close()


# ── 바꾸기 ───────────────────────────────────────────────────────────────────
# 전부 (결과, 오류)가 아니라 **dict 하나**를 돌려준다 — 실패면 {"error": 문구}. server.py가 "error"가 있으면
# 400으로 보낸다(friends.py · party.py와 같은 약속).

def _write(action):
    """BEGIN IMMEDIATE 안에서 action(conn)을 돌리고 커밋한다. action이 {"error"}를 돌려주면 되돌린다."""
    conn = _connect()
    try:
        conn.execute("BEGIN IMMEDIATE")
        result = action(conn)
        if "error" in result:
            conn.rollback()
        else:
            conn.commit()
        return result
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def create(me, name, description="", badge=0, color=0, join_mode="open", tag="", now=None):
    """클럽을 만든다 — 보석 50개를 깎고, 만든 사람이 클럽장이 된다. 갱신된 프로필을 함께 돌려준다."""
    now = time.time() if now is None else now
    clean, error = _clean_name(name)
    if error:
        return {"error": error}
    clean_tag, error = _clean_tag(tag)
    if error:
        return {"error": error}

    def action(conn):
        if _membership(conn, me):
            return {"error": "이미 클럽에 가입해 있습니다. 먼저 탈퇴해 주세요."}
        if conn.execute("SELECT 1 FROM clubs WHERE name_key = ?", (_name_key(clean),)).fetchone():
            return {"error": "이미 있는 클럽 이름입니다."}
        if _tag_taken(conn, clean_tag):
            return {"error": "다른 클럽이 이미 쓰는 태그입니다."}
        row = conn.execute("SELECT data FROM profiles WHERE username = ?", (me,)).fetchone()
        if row is None:
            return {"error": "계정을 찾을 수 없습니다."}
        profile = json.loads(row["data"])
        gems = currency.parse_amount(profile.get("gems", 0)) or 0
        if gems < CREATE_COST_GEMS:
            return {"error": f"보석이 부족합니다. 클럽을 만들려면 보석 {CREATE_COST_GEMS}개가 필요합니다."}
        profile["gems"] = gems - CREATE_COST_GEMS
        conn.execute("UPDATE profiles SET data = ? WHERE username = ?", (json.dumps(profile), me))
        cur = conn.execute(
            "INSERT INTO clubs (name, name_key, description, badge, color, join_mode, leader, created_at, tag, tag_key)"
            " VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
            (clean, _name_key(clean), _clean_description(description), _clean_index(badge, BADGE_ICONS),
             _clean_index(color, BADGE_COLORS), _clean_join_mode(join_mode), me, now, clean_tag, clean_tag.casefold()),
        )
        conn.execute(
            "INSERT INTO club_members (username, club_id, joined_at, role) VALUES (?, ?, ?, 'member')",
            (me, cur.lastrowid, now),
        )
        conn.execute("DELETE FROM club_requests WHERE username = ?", (me,))
        return {"ok": True, "clubId": cur.lastrowid, "profile": profile}

    return _write(action)


def join(me, club_id, now=None):
    """가입 — 열린 클럽은 바로 들어가고(state "joined"), 승인제 클럽은 신청을 넣는다(state "requested")."""
    now = time.time() if now is None else now

    def action(conn):
        if _membership(conn, me):
            return {"error": "이미 클럽에 가입해 있습니다."}
        club = _club(conn, club_id) if isinstance(club_id, int) else None
        if not club:
            return {"error": "그런 클럽이 없습니다."}
        if _member_count(conn, club["club_id"]) >= MAX_MEMBERS:
            return {"error": f"클럽이 가득 찼습니다. (최대 {MAX_MEMBERS}명)"}
        if club["join_mode"] == "open":
            conn.execute(
                "INSERT INTO club_members (username, club_id, joined_at, role) VALUES (?, ?, ?, 'member')",
                (me, club["club_id"], now),
            )
            conn.execute("DELETE FROM club_requests WHERE username = ?", (me,))
            return {"ok": True, "state": "joined", "name": club["name"]}
        if conn.execute(
            "SELECT 1 FROM club_requests WHERE club_id = ? AND username = ?", (club["club_id"], me)
        ).fetchone():
            return {"ok": True, "state": "requested", "name": club["name"]}
        mine = conn.execute("SELECT COUNT(*) AS n FROM club_requests WHERE username = ?", (me,)).fetchone()["n"]
        if mine >= MAX_REQUESTS_PER_USER:
            return {"error": f"가입 신청은 한 번에 {MAX_REQUESTS_PER_USER}곳까지 넣을 수 있습니다."}
        theirs = conn.execute(
            "SELECT COUNT(*) AS n FROM club_requests WHERE club_id = ?", (club["club_id"],)
        ).fetchone()["n"]
        if theirs >= MAX_REQUESTS_PER_CLUB:
            return {"error": "이 클럽은 받은 신청이 너무 많습니다. 나중에 다시 신청해 주세요."}
        conn.execute(
            "INSERT INTO club_requests (club_id, username, created_at) VALUES (?, ?, ?)",
            (club["club_id"], me, now),
        )
        return {"ok": True, "state": "requested", "name": club["name"]}

    return _write(action)


def cancel_request(me, club_id):
    def action(conn):
        conn.execute("DELETE FROM club_requests WHERE club_id = ? AND username = ?", (club_id, me))
        return {"ok": True}

    return _write(action)


def leave(me):
    """탈퇴 — 클럽장이 나가면 가장 먼저 들어온 사람이 클럽장이 되고, 마지막 한 사람이 나가면 클럽이 사라진다."""
    def action(conn):
        mine = _membership(conn, me)
        if not mine:
            return {"error": "가입한 클럽이 없습니다."}
        club = _club(conn, mine["club_id"])
        conn.execute("DELETE FROM club_members WHERE username = ?", (me,))
        heir = _heir(conn, club)
        if heir is None:
            conn.execute("DELETE FROM club_requests WHERE club_id = ?", (club["club_id"],))
            conn.execute("DELETE FROM clubs WHERE club_id = ?", (club["club_id"],))
            return {"ok": True, "name": club["name"], "disbanded": True}
        if club["leader"] == me:
            conn.execute("UPDATE clubs SET leader = ? WHERE club_id = ?", (heir["username"], club["club_id"]))
            return {"ok": True, "name": club["name"], "newLeader": heir["username"]}
        return {"ok": True, "name": club["name"]}

    return _write(action)


def _heir(conn, club):
    """클럽장이 빠질 때 다음 클럽장 — 가장 높은 등급(부클럽장 → 운영진 → 멤버), 같은 등급이면 가장 먼저 들어온 사람.
    개발자(관리자 계정)는 맨 마지막 차례다 — 다른 사람이 아무도 없을 때만 클럽장 자리를 맡는다."""
    return conn.execute(
        "SELECT username FROM club_members WHERE club_id = ?"
        " ORDER BY username = ?, CASE role WHEN 'vice' THEN 0 WHEN 'officer' THEN 1 ELSE 2 END, joined_at, username LIMIT 1",
        (club["club_id"], _admin_username or ""),
    ).fetchone()


def _my_club(conn, me):
    """(클럽 줄, 내 구성원 줄, 내 등급) — 클럽이 없으면 (None, None, None)."""
    mine = _membership(conn, me)
    club = _club(conn, mine["club_id"]) if mine else None
    if not club:
        return None, None, None
    return club, mine, _role_of(club, mine)


def _leader_club(conn, me):
    """내가 클럽장인 클럽 한 줄, 아니면 None(클럽장 자리를 기준으로 본다 — 관리자 계정이 클럽장이어도 등급은 개발자다)."""
    club, _, _ = _my_club(conn, me)
    return club if club and club["leader"] == me else None


def _settings_club(conn, me):
    """클럽 설정을 바꿀 수 있는(클럽장 또는 개발자) 내 클럽, 아니면 None."""
    club, _, role = _my_club(conn, me)
    return club if club and (club["leader"] == me or role == "developer") else None


def _target_in(conn, club, target):
    """같은 클럽의 구성원이면 (그 줄, 등급), 아니면 (None, None)."""
    theirs = _membership(conn, target) if isinstance(target, str) else None
    if not theirs or theirs["club_id"] != club["club_id"]:
        return None, None
    return theirs, _role_of(club, theirs)


def kick(me, target):
    """내보내기 — 부클럽장 이상이, 자기보다 낮은 등급만. 개발자는 클럽장까지 내보낸다 — 그러면 다음 클럽장이 선다(_heir)."""
    def action(conn):
        club, _, my_role = _my_club(conn, me)
        if not club or ROLE_RANK[my_role] < MANAGE_RANK:
            return {"error": "부클럽장 이상만 할 수 있습니다."}
        if target == me:
            return {"error": "자신은 내보낼 수 없습니다. 탈퇴를 눌러 주세요."}
        theirs, their_role = _target_in(conn, club, target)
        if not theirs:
            return {"error": "우리 클럽 구성원이 아닙니다."}
        if ROLE_RANK[their_role] >= ROLE_RANK[my_role]:
            return {"error": "자신보다 낮은 등급만 내보낼 수 있습니다."}
        conn.execute("DELETE FROM club_members WHERE username = ?", (target,))
        if their_role == "leader":
            heir = _heir(conn, club)  # 내보낸 사람이 클럽장이었다 — 나 말고도 누군가 남아 있다(나는 개발자)
            conn.execute("UPDATE clubs SET leader = ? WHERE club_id = ?", (heir["username"], club["club_id"]))
            return {"ok": True, "newLeader": heir["username"]}
        return {"ok": True}

    return _write(action)


def set_role(me, target, role):
    """등급 바꾸기(올리기 · 내리기) — 부클럽장 이상이, 자기보다 낮은 사람을 자기보다 낮은 등급으로만.
    클럽장은 누구든 부클럽장 · 운영진 · 멤버로, 부클럽장은 운영진 · 멤버를 운영진 · 멤버로 바꾼다."""
    if role not in ASSIGNABLE_ROLES:
        return {"error": "바꿀 수 없는 등급입니다."}

    def action(conn):
        club, _, my_role = _my_club(conn, me)
        if not club or ROLE_RANK[my_role] < MANAGE_RANK:
            return {"error": "부클럽장 이상만 할 수 있습니다."}
        theirs, their_role = _target_in(conn, club, target)
        if not theirs or target == me:
            return {"error": "우리 클럽의 다른 구성원에게만 할 수 있습니다."}
        if ROLE_RANK[their_role] >= ROLE_RANK[my_role] or ROLE_RANK[role] >= ROLE_RANK[my_role]:
            return {"error": "자신보다 낮은 등급만 바꿀 수 있습니다."}
        if their_role == "leader":  # 개발자라도 클럽장 자리는 등급 바꾸기로 못 옮긴다 — 넘기기로만
            return {"error": "클럽장은 넘기기로만 바뀝니다."}
        if their_role == role:
            return {"ok": True, "role": role, "from": their_role}
        conn.execute("UPDATE club_members SET role = ? WHERE username = ?", (role, target))
        return {"ok": True, "role": role, "from": their_role}

    return _write(action)


def transfer(me, target):
    """클럽장 넘기기 — 넘긴 사람은 부클럽장이 된다(설계 결정 — 멤버로 떨어뜨리면 넘기기를 망설이게 된다)."""
    def action(conn):
        club = _leader_club(conn, me)
        if not club:
            return {"error": "클럽장만 할 수 있습니다."}
        theirs, _ = _target_in(conn, club, target)
        if target == me or not theirs:
            return {"error": "우리 클럽의 다른 구성원에게만 넘길 수 있습니다."}
        conn.execute("UPDATE clubs SET leader = ? WHERE club_id = ?", (target, club["club_id"]))
        conn.execute("UPDATE club_members SET role = 'vice' WHERE username = ?", (me,))
        conn.execute("UPDATE club_members SET role = 'member' WHERE username = ?", (target,))
        return {"ok": True}

    return _write(action)


def _reviewer_club(conn, me):
    """가입 신청을 처리할 수 있는(운영진 이상) 내 클럽, 아니면 None."""
    club, _, role = _my_club(conn, me)
    return club if club and ROLE_RANK[role] >= REVIEW_RANK else None


def accept(me, target, now=None):
    now = time.time() if now is None else now

    def action(conn):
        club = _reviewer_club(conn, me)
        if not club:
            return {"error": "운영진 이상만 할 수 있습니다."}
        request = conn.execute(
            "SELECT 1 FROM club_requests WHERE club_id = ? AND username = ?", (club["club_id"], target)
        ).fetchone()
        if not request:
            return {"error": "그 사람의 가입 신청이 없습니다."}
        if _membership(conn, target):
            # 그 사이 다른 클럽에 들어갔다 — 신청만 지운다(되돌리지 않게 오류가 아니라 정상 응답으로).
            conn.execute("DELETE FROM club_requests WHERE username = ?", (target,))
            return {"ok": True, "gone": True}
        if _member_count(conn, club["club_id"]) >= MAX_MEMBERS:
            return {"error": f"클럽이 가득 찼습니다. (최대 {MAX_MEMBERS}명)"}
        conn.execute(
            "INSERT INTO club_members (username, club_id, joined_at, role) VALUES (?, ?, ?, 'member')",
            (target, club["club_id"], now),
        )
        conn.execute("DELETE FROM club_requests WHERE username = ?", (target,))
        return {"ok": True}

    return _write(action)


def decline(me, target):
    def action(conn):
        club = _reviewer_club(conn, me)
        if not club:
            return {"error": "운영진 이상만 할 수 있습니다."}
        conn.execute("DELETE FROM club_requests WHERE club_id = ? AND username = ?", (club["club_id"], target))
        return {"ok": True}

    return _write(action)


def update_settings(me, description=None, join_mode=None, badge=None, color=None, tag=None):
    """클럽장(또는 개발자)이 소개 · 가입 방식 · 엠블럼 · 태그를 바꾼다. 이름은 못 바꾼다(설계 결정). tag가 None이면 그대로, ""면 지운다."""
    clean_tag = None
    if tag is not None:
        clean_tag, error = _clean_tag(tag)
        if error:
            return {"error": error}

    def action(conn):
        club = _settings_club(conn, me)
        if not club:
            return {"error": "클럽장만 할 수 있습니다."}
        if clean_tag is not None:
            if _tag_taken(conn, clean_tag, except_club=club["club_id"]):
                return {"error": "다른 클럽이 이미 쓰는 태그입니다."}
            conn.execute("UPDATE clubs SET tag = ?, tag_key = ? WHERE club_id = ?",
                         (clean_tag, clean_tag.casefold(), club["club_id"]))
        conn.execute(
            "UPDATE clubs SET description = ?, join_mode = ?, badge = ?, color = ? WHERE club_id = ?",
            (
                club["description"] if description is None else _clean_description(description),
                club["join_mode"] if join_mode is None else _clean_join_mode(join_mode),
                club["badge"] if badge is None else _clean_index(badge, BADGE_ICONS),
                club["color"] if color is None else _clean_index(color, BADGE_COLORS),
                club["club_id"],
            ),
        )
        # 열린 클럽으로 바꾸면 쌓여 있던 신청은 뜻이 없다 — 지운다(신청자가 다시 눌러 바로 들어온다).
        if join_mode == "open":
            conn.execute("DELETE FROM club_requests WHERE club_id = ?", (club["club_id"],))
        return {"ok": True}

    return _write(action)


def club_of(username):
    """한 사람의 클럽 요약(프로필 · 전적에 띄운다) — {id, name, badge, color, role, memberCount, maxMembers, verified}. 없으면 None."""
    if not isinstance(username, str):
        return None
    conn = _connect()
    try:
        mine = _membership(conn, username)
        club = _club(conn, mine["club_id"]) if mine else None
        if not club:
            return None
        return {
            "id": club["club_id"],
            "name": club["name"],
            "tag": club["tag"],
            "badge": club["badge"],
            "color": club["color"],
            "role": _role_of(club, mine),
            "memberCount": _member_count(conn, club["club_id"]),
            "maxMembers": MAX_MEMBERS,
            "verified": _verified(conn, club["club_id"]),
        }
    finally:
        conn.close()


def tag_map(usernames):
    """이름 목록 → {이름: 태그}(태그가 없거나 클럽이 없으면 "") — 게임이 이름 앞에 "태그/ "를 붙인다(위 "태그")."""
    names = [u for u in dict.fromkeys(usernames) if isinstance(u, str) and u][:200]
    out = {u: "" for u in names}
    if not names:
        return out
    conn = _connect()
    try:
        rows = conn.execute(
            f"SELECT m.username, c.tag FROM club_members m JOIN clubs c ON c.club_id = m.club_id"
            f" WHERE m.username IN ({','.join('?' * len(names))})",
            names,
        ).fetchall()
    finally:
        conn.close()
    for row in rows:
        out[row["username"]] = row["tag"] or ""
    return out


def tag_of(username):
    return tag_map([username]).get(username, "") if isinstance(username, str) else ""
