"""플레이어 신고 — 0. 설계/22. 신고.md. server.py가 /api/reports, /api/admin/reports* 요청을 여기로 위임한다.

규칙:
- 같이 한 사람과의 매치(랭크전 · 일반 매치 — matches.py에 남는 것)에서 그 매치에 함께 있던 사람만 신고할 수 있다. 아무 아이디나
  신고할 수 있으면 모르는 사람을 괴롭히는 데 쓰인다. 매치가 시작된 지 REPORT_WINDOW_SEC 안에만 받는다.
- 한 매치에서 같은 사람은 한 번만(PRIMARY KEY가 아니라 사전 확인 + UNIQUE 인덱스로 막는다), 하루(24시간)에 MAX_PER_DAY건까지.
- 신고는 기록일 뿐 자동 제재는 없다 — 관리자가 신고함(관리자 페이지 › 계정)에서 보고 차단 · 기각을 정한다.
"""

import sqlite3
import time

REASONS = ("cheat", "abuse", "name", "troll", "other")
REASON_LABELS = {"cheat": "핵 · 부정 프로그램", "abuse": "욕설 · 비매너", "name": "부적절한 이름 · 칭호",
                 "troll": "고의 트롤 · 방치", "other": "기타"}
MAX_NOTE = 200
MAX_PER_DAY = 20
REPORT_WINDOW_SEC = 3 * 24 * 3600
STATUSES = ("open", "done", "dismissed")

_db_path = None


def init(db_path):
    global _db_path
    _db_path = db_path
    conn = _connect()
    try:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS reports (
              id          INTEGER PRIMARY KEY AUTOINCREMENT,
              reporter    TEXT NOT NULL,
              target      TEXT NOT NULL,
              reason      TEXT NOT NULL,
              note        TEXT NOT NULL,
              match_id    TEXT NOT NULL,
              created_at  REAL NOT NULL,
              status      TEXT NOT NULL,   -- 'open' | 'done'(처리함) | 'dismissed'(기각)
              handled_by  TEXT,
              handled_at  REAL
            );
            CREATE UNIQUE INDEX IF NOT EXISTS idx_reports_once ON reports(reporter, target, match_id);
            CREATE INDEX IF NOT EXISTS idx_reports_status ON reports(status, created_at);
            """
        )
        conn.commit()
    finally:
        conn.close()


def _connect():
    conn = sqlite3.connect(str(_db_path), timeout=10)
    conn.row_factory = sqlite3.Row
    return conn


def create(reporter, target, reason, note, match_id, now=None):
    """신고 하나를 남긴다 — (결과, 오류 문구). 오류 문구는 화면에 그대로 보인다."""
    now = time.time() if now is None else now
    if not isinstance(target, str) or not target or not isinstance(match_id, str) or not match_id:
        return None, "신고할 사람과 매치를 골라 주세요."
    if target == reporter:
        return None, "자기 자신은 신고할 수 없습니다."
    if reason not in REASONS:
        return None, "신고 사유를 골라 주세요."
    note = note.strip()[:MAX_NOTE] if isinstance(note, str) else ""
    conn = _connect()
    try:
        match = conn.execute("SELECT started_at FROM matches WHERE id = ?", (match_id,)).fetchone()
        if not match:
            return None, "신고할 수 있는 매치가 아닙니다."
        if now - match["started_at"] > REPORT_WINDOW_SEC:
            return None, "끝난 지 오래된 매치는 신고할 수 없습니다."
        names = {row["username"] for row in conn.execute(
            "SELECT username FROM match_players WHERE match_id = ?", (match_id,))}
        if reporter not in names or target not in names:
            return None, "그 매치에 함께 있던 사람만 신고할 수 있습니다."
        if conn.execute("SELECT 1 FROM reports WHERE reporter = ? AND target = ? AND match_id = ?",
                        (reporter, target, match_id)).fetchone():
            return None, "이 매치에서 이미 신고한 사람입니다."
        today = conn.execute("SELECT COUNT(*) AS n FROM reports WHERE reporter = ? AND created_at > ?",
                             (reporter, now - 24 * 3600)).fetchone()["n"]
        if today >= MAX_PER_DAY:
            return None, f"신고는 하루에 {MAX_PER_DAY}번까지 할 수 있습니다."
        try:
            conn.execute(
                "INSERT INTO reports (reporter, target, reason, note, match_id, created_at, status) VALUES (?, ?, ?, ?, ?, ?, 'open')",
                (reporter, target, reason, note, match_id, now),
            )
            conn.commit()
        except sqlite3.IntegrityError:  # 동시에 두 번 눌렀다 — 위 확인과 UNIQUE 인덱스 사이의 틈
            return None, "이 매치에서 이미 신고한 사람입니다."
    finally:
        conn.close()
    return {"ok": True}, None


def listing(status="open", limit=200):
    """관리자 신고함 — 최근 것부터. 같은 사람이 받은 처리 전 신고 수(openAgainst)를 함께 준다(여러 사람이 신고한 계정이 먼저 보이게)."""
    conn = _connect()
    try:
        if status in STATUSES:
            rows = conn.execute("SELECT * FROM reports WHERE status = ? ORDER BY created_at DESC LIMIT ?", (status, limit)).fetchall()
        else:
            rows = conn.execute("SELECT * FROM reports ORDER BY created_at DESC LIMIT ?", (limit,)).fetchall()
        open_against = {row["target"]: row["n"] for row in conn.execute(
            "SELECT target, COUNT(*) AS n FROM reports WHERE status = 'open' GROUP BY target")}
        open_count = sum(open_against.values())
    finally:
        conn.close()
    return {
        "reports": [{
            "id": row["id"], "reporter": row["reporter"], "target": row["target"], "reason": row["reason"],
            "reasonLabel": REASON_LABELS.get(row["reason"], row["reason"]), "note": row["note"], "matchId": row["match_id"],
            "createdAt": row["created_at"] * 1000, "status": row["status"], "handledBy": row["handled_by"],
            "handledAt": row["handled_at"] * 1000 if row["handled_at"] else None,
            "openAgainst": open_against.get(row["target"], 0),
        } for row in rows],
        "openCount": open_count,
    }


def resolve(report_id, status, by, now=None):
    """관리자가 신고를 처리함(done) · 기각(dismissed)으로 닫거나, 다시 열린 상태(open)로 되돌린다."""
    if status not in STATUSES or not isinstance(report_id, int) or isinstance(report_id, bool):
        return "잘못된 요청입니다."
    now = time.time() if now is None else now
    conn = _connect()
    try:
        cur = conn.execute(
            "UPDATE reports SET status = ?, handled_by = ?, handled_at = ? WHERE id = ?",
            (status, None if status == "open" else by, None if status == "open" else now, report_id),
        )
        conn.commit()
        if cur.rowcount == 0:
            return "없는 신고입니다."
    finally:
        conn.close()
    return None
