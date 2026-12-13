"""이름(아이디) 바꾸기 — 0. 설계/24. 계정 관리.md.

사용자 요청 — "이름도 바꿀수 있게". 이 게임의 이름은 곧 로그인 아이디이고(따로 닉네임이 없다) 거의 모든 표의 열쇠라, 이름을 바꾸면
그 아이디가 든 **모든 칸을 한 트랜잭션에서** 새 이름으로 고친다(rename_everywhere) — 친구 · 클럽 · 전적 · 신고 · 산 기록 · 만든 맵이
새 이름으로 따라온다. 서버(server.py의 handle_account_rename)가 비밀번호 · 규칙 · 쓰고 있는지를 먼저 확인하고 부른다.

규칙(설계 결정):
- 한 계정은 RENAME_COOLDOWN_SEC(30일)에 한 번 — 자주 바꾸면 신고 · 친구가 누구인지 따라가기 어렵다.
- 버린 이름은 RESERVE_SEC(30일) 동안 다른 사람이 쓰지 못한다 — 바꾸자마자 남이 그 이름을 가져가 그 사람인 척하지 못하게.
  원래 주인은 다시 쓸 수 있다.
- 바꾼 기록은 name_history에 남는다(관리자가 예전 이름으로 찾을 수 있게).
"""

import json
import sqlite3
import time

RENAME_COOLDOWN_SEC = 30 * 24 * 3600
RESERVE_SEC = 30 * 24 * 3600

# 아이디가 든 칸 — (표, 열). 관리자만 채우는 칸(공지 · 투표 · 상품 · 노래 · 밸런스 패치를 만든 사람, 차단한 사람, 신고를 처리한
# 사람)은 뺐다 — 관리자 계정은 이름을 바꿀 수 없다. 표를 새로 만들어 아이디를 넣으면 **여기에도 더한다**(빠지면 바꾼 사람의 그 기록이
# 옛 이름에 남아 사라진 것처럼 보인다). friends와 matches.data는 모양이 특별해 아래에서 따로 고친다.
COLUMNS = (
    ("accounts", "username"),
    ("profiles", "username"),
    ("sessions", "username"),
    ("anticheat_flags", "username"),
    ("bans", "username"),
    ("bundle_purchases", "username"),
    ("club_members", "username"),
    ("club_requests", "username"),
    ("clubs", "leader"),
    ("custom_map_likes", "username"),
    ("custom_maps", "owner"),
    ("friend_suggestions", "username"),
    ("friend_suggestions", "teammate"),
    ("kill_log", "username"),
    ("match_players", "username"),
    ("matches", "leaver"),
    ("orders", "username"),
    ("poll_votes", "username"),
    ("reports", "reporter"),
    ("reports", "target"),
    ("notices", "username"),
    ("name_history", "username"),
    ("season_honors", "username"),
    ("two_factor", "username"),
)


def init(db_path):
    conn = sqlite3.connect(str(db_path), timeout=10)
    try:
        _create(conn)
        conn.commit()
    finally:
        conn.close()


def _create(conn):
    conn.executescript(
        """
        CREATE TABLE IF NOT EXISTS name_history (
          old_name    TEXT NOT NULL,
          username    TEXT NOT NULL,   -- 지금 이름(다시 바꾸면 함께 고친다)
          changed_at  REAL NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_name_history_user ON name_history(username);
        CREATE INDEX IF NOT EXISTS idx_name_history_old ON name_history(old_name);
        """
    )


def last_rename_at(conn, username):
    row = conn.execute("SELECT MAX(changed_at) AS at FROM name_history WHERE username = ?", (username,)).fetchone()
    return row["at"] if row and row["at"] is not None else None


def reserved(conn, name, owner=None, now=None):
    """최근(RESERVE_SEC 안)에 다른 계정이 버린 이름인가 — owner는 그 이름을 쓰던 본인(다시 써도 된다). 대소문자는 가리지 않는다."""
    now = time.time() if now is None else now
    row = conn.execute(
        "SELECT username FROM name_history WHERE old_name = ? COLLATE NOCASE AND changed_at > ?",
        (name, now - RESERVE_SEC),
    ).fetchone()
    return bool(row) and row["username"] != owner


def _columns(conn, table):
    return {row[1] for row in conn.execute(f"PRAGMA table_info({table})")}


def rename_everywhere(conn, old, new, now=None):
    """old가 든 모든 칸을 new로 — 부르는 쪽이 커밋한다(하나라도 실패하면 통째로 되돌아가게)."""
    now = time.time() if now is None else now
    existing = {row[0] for row in conn.execute("SELECT name FROM sqlite_master WHERE type = 'table'")}
    for table, column in COLUMNS:
        if table in existing and column in _columns(conn, table):
            conn.execute(f"UPDATE {table} SET {column} = ? WHERE {column} = ?", (new, old))

    # 친구 — 한 쌍을 (user_a, user_b) 사전순으로 저장한다(friends.py). 이름이 바뀌면 순서가 뒤집힐 수 있어 다시 넣는다.
    if "friends" in existing:
        rows = conn.execute("SELECT * FROM friends WHERE user_a = ? OR user_b = ?", (old, old)).fetchall()
        conn.execute("DELETE FROM friends WHERE user_a = ? OR user_b = ?", (old, old))
        for row in rows:
            other = row["user_b"] if row["user_a"] == old else row["user_a"]
            user_a, user_b = sorted((new, other))
            requested_by = new if row["requested_by"] == old else row["requested_by"]
            conn.execute(
                "INSERT INTO friends (user_a, user_b, status, requested_by, created_at) VALUES (?, ?, ?, ?, ?)",
                (user_a, user_b, row["status"], requested_by, row["created_at"]),
            )

    # 전적 — 팀 명단(teams.A/B의 username)과 개인 기록(stats의 열쇠)에 이름이 들어 있다. 위에서 match_players를 이미 고쳤으니
    # 새 이름으로 그 매치들을 찾는다.
    if "matches" in existing and "match_players" in existing:
        ids = [row[0] for row in conn.execute("SELECT DISTINCT match_id FROM match_players WHERE username = ?", (new,))]
        for match_id in ids:
            row = conn.execute("SELECT data FROM matches WHERE id = ?", (match_id,)).fetchone()
            if not row:
                continue
            try:
                data = json.loads(row["data"])
            except ValueError:
                continue
            changed = False
            for members in (data.get("teams") or {}).values():
                for member in members if isinstance(members, list) else []:
                    if isinstance(member, dict) and member.get("username") == old:
                        member["username"] = new
                        changed = True
            stats = data.get("stats")
            if isinstance(stats, dict) and old in stats:
                stats[new] = stats.pop(old)
                changed = True
            if changed:
                conn.execute("UPDATE matches SET data = ? WHERE id = ?", (json.dumps(data, ensure_ascii=False), match_id))

    conn.execute("INSERT INTO name_history (old_name, username, changed_at) VALUES (?, ?, ?)", (old, new, now))
