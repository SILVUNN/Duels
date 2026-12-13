"""알림 — 플레이어에게 한 번 보여 주고 닫는 소식(0. 설계/24. 계정 관리.md "신고 결과 알림").

사용자 요청 — "신고 결과 알림". 신고를 받아 신뢰도가 깎였을 때 · 기각돼 돌려받았을 때(받은 사람), 내가 넣은 신고가 처리됐을 때
(넣은 사람) 알린다. 하트비트(20초) 응답에 읽지 않은 알림을 실어 보내고(server.py의 handle_heartbeat), 게임이 메뉴에서 보여 준 뒤
읽음으로 표시한다(POST /api/notices/read). 문구는 게임이 언어에 맞춰 만든다 — 여기는 종류와 숫자만 든다.

종류(kind)와 data:
  reportTrust     신고를 받아 신뢰도가 깎였다  {"amount": 3, "reason": "cheat"}
  reportRefund    그 신고가 기각돼 돌려받았다 {"amount": 3}
  reportResolved  내가 넣은 신고가 처리됐다   {"status": "done" | "dismissed", "target": "아이디"}
  weaponReward    무기 리더보드 보상을 받았다 {"day": "YYYY-MM-DD", "total": 보석, "items": [{"weapon", "rank", "gems"}]}
                  (weapon_rewards.py — 매일 낮 12시)
"""

import json
import sqlite3
import time

# seasonHonor — 시즌 프로 · 엘리트 칭호와 테두리를 받았다(season_honors.py, {season, honor}).
KINDS = ("reportTrust", "reportRefund", "reportResolved", "weaponReward", "seasonHonor")
MAX_UNREAD = 10  # 한 번에 보내는 개수 — 오래 안 들어온 사람에게 수십 개가 한꺼번에 뜨지 않게
KEEP_SEC = 60 * 24 * 3600  # 읽은 알림은 60일 뒤에 지운다

_db_path = None


def init(db_path):
    global _db_path
    _db_path = db_path
    conn = _connect()
    try:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS notices (
              id          INTEGER PRIMARY KEY AUTOINCREMENT,
              username    TEXT NOT NULL,
              kind        TEXT NOT NULL,
              data        TEXT NOT NULL,
              created_at  REAL NOT NULL,
              read        INTEGER NOT NULL DEFAULT 0
            );
            CREATE INDEX IF NOT EXISTS idx_notices_user ON notices(username, read);
            """
        )
        conn.execute("DELETE FROM notices WHERE read = 1 AND created_at < ?", (time.time() - KEEP_SEC,))
        conn.commit()
    finally:
        conn.close()


def _connect():
    conn = sqlite3.connect(str(_db_path), timeout=10)
    conn.row_factory = sqlite3.Row
    return conn


def add(conn, username, kind, data, now=None):
    """알림 하나를 남긴다 — 부르는 쪽의 연결(conn)과 같은 트랜잭션에서(신고 처리와 함께 커밋되게). 커밋은 부르는 쪽이 한다."""
    if kind not in KINDS or not username:
        return
    conn.execute(
        "INSERT INTO notices (username, kind, data, created_at) VALUES (?, ?, ?, ?)",
        (username, kind, json.dumps(data, ensure_ascii=False), time.time() if now is None else now),
    )


def unread(username):
    """읽지 않은 알림 — 오래된 것부터 MAX_UNREAD개."""
    conn = _connect()
    try:
        rows = conn.execute(
            "SELECT id, kind, data, created_at FROM notices WHERE username = ? AND read = 0 ORDER BY id LIMIT ?",
            (username, MAX_UNREAD),
        ).fetchall()
    finally:
        conn.close()
    out = []
    for row in rows:
        try:
            out.append({"id": row["id"], "kind": row["kind"], "data": json.loads(row["data"]), "at": int(row["created_at"] * 1000)})
        except ValueError:
            continue
    return out


def mark_read(username, ids):
    """게임이 보여 준 알림을 읽음으로 — 자기 알림만 바뀐다."""
    if not isinstance(ids, list):
        return 0
    clean = [i for i in ids[:50] if isinstance(i, int) and not isinstance(i, bool)]
    if not clean:
        return 0
    conn = _connect()
    try:
        cur = conn.execute(
            f"UPDATE notices SET read = 1 WHERE username = ? AND id IN ({','.join('?' * len(clean))})", (username, *clean)
        )
        conn.commit()
        return cur.rowcount
    finally:
        conn.close()
