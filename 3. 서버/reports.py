"""플레이어 신고 — 0. 설계/22. 신고.md. server.py가 /api/reports, /api/admin/reports* 요청을 여기로 위임한다.

규칙:
- 같이 한 사람과의 매치(랭크전 · 일반 매치 — matches.py에 남는 것)에서 그 매치에 함께 있던 사람만 신고할 수 있다. 아무 아이디나
  신고할 수 있으면 모르는 사람을 괴롭히는 데 쓰인다. 매치가 시작된 지 REPORT_WINDOW_SEC 안에만 받는다.
- 한 매치에서 같은 사람은 한 번만(PRIMARY KEY가 아니라 사전 확인 + UNIQUE 인덱스로 막는다), 하루(24시간)에 MAX_PER_DAY건까지.
- 결과는 알림(notices.py)으로 알린다(사용자 요청 — "신고 결과 알림"): 받은 사람에게는 신뢰도가 깎였을 때 · 기각돼 돌려받았을 때,
  넣은 사람에게는 관리자가 처리하거나 기각했을 때. 누가 신고했는지는 받은 사람에게 알리지 않는다(보복 방지).
- **신고를 받으면 신뢰도가 TRUST_PENALTY 깎인다**(사용자 확정 — "신고를 먹으면 신뢰도가 깍인다", 0. 설계/8. 신뢰도.md "신고").
  한 매치에서 같은 사람은 여럿이 신고해도 한 번만 깎인다(상대 팀이 짜고 몰아서 신고해도 한 판에 한 번). 관리자가 그 신고를
  **기각하면 돌려준다**. 관리자 계정은 깎이지 않는다(이탈과 같다). 차단 · 계정 정지 같은 제재는 여전히 관리자가 정한다.
"""

import json
import sqlite3
import time

import notices

REASONS = ("cheat", "abuse", "name", "troll", "other")
REASON_LABELS = {"cheat": "핵 · 부정 프로그램", "abuse": "욕설 · 비매너", "name": "부적절한 이름 · 칭호",
                 "troll": "고의 트롤 · 방치", "other": "기타"}
MAX_NOTE = 200
MAX_PER_DAY = 20
REPORT_WINDOW_SEC = 3 * 24 * 3600
STATUSES = ("open", "done", "dismissed")
TRUST_PENALTY = 3  # 신고 한 번(한 매치)에 깎이는 신뢰도 — 첫 이탈(5)보다 작게(설계 결정)
TRUST_MAX = 100
ADMIN_USERNAME = "wkjwjn"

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
        # 이 신고로 깎인 신뢰도(기각하면 돌려준다) — v0.212.0의 표에는 없던 칸이라 없으면 더한다.
        cols = {row["name"] for row in conn.execute("PRAGMA table_info(reports)")}
        if "trust_taken" not in cols:
            conn.execute("ALTER TABLE reports ADD COLUMN trust_taken INTEGER NOT NULL DEFAULT 0")
        conn.commit()
    finally:
        conn.close()


def _connect():
    conn = sqlite3.connect(str(_db_path), timeout=10)
    conn.row_factory = sqlite3.Row
    return conn


def _change_trust(conn, username, delta):
    """그 계정의 신뢰도를 delta만큼(0 ~ 100) 바꾸고 trustRev를 올린다 — 게임이 다음 하트비트(20초)에 새 값을 받아 가고,
    그 전에 저장이 와도 서버 값을 지킨다(server.py의 handle_save_profile, 관리자 신뢰도 조정과 같은 방식). 실제로 바뀐 양을 돌려준다."""
    row = conn.execute("SELECT data FROM profiles WHERE username = ?", (username,)).fetchone()
    if not row:
        return 0
    profile = json.loads(row["data"])
    before = int(profile.get("trust", TRUST_MAX) or 0)
    after = max(0, min(TRUST_MAX, before + delta))
    if after == before:
        return 0
    profile["trust"] = after
    profile["trustRev"] = int(profile.get("trustRev", 0) or 0) + 1
    conn.execute("UPDATE profiles SET data = ? WHERE username = ?", (json.dumps(profile), username))
    return after - before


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
            cur = conn.execute(
                "INSERT INTO reports (reporter, target, reason, note, match_id, created_at, status) VALUES (?, ?, ?, ?, ?, ?, 'open')",
                (reporter, target, reason, note, match_id, now),
            )
            # 신뢰도 — 이 매치에서 이 사람이 아직 안 깎였을 때만(기각돼 돌려받은 신고는 "안 깎인" 것으로 본다).
            charged = conn.execute("SELECT 1 FROM reports WHERE target = ? AND match_id = ? AND trust_taken > 0",
                                   (target, match_id)).fetchone()
            if not charged and target != ADMIN_USERNAME:
                taken = -_change_trust(conn, target, -TRUST_PENALTY)
                if taken > 0:
                    conn.execute("UPDATE reports SET trust_taken = ? WHERE id = ?", (taken, cur.lastrowid))
                    notices.add(conn, target, "reportTrust", {"amount": taken, "reason": reason}, now)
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
            "trustTaken": row["trust_taken"],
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
        row = conn.execute("SELECT reporter, target, status, trust_taken FROM reports WHERE id = ?", (report_id,)).fetchone()
        if not row:
            return "없는 신고입니다."
        conn.execute(
            "UPDATE reports SET status = ?, handled_by = ?, handled_at = ? WHERE id = ?",
            (status, None if status == "open" else by, None if status == "open" else now, report_id),
        )
        # 기각 — 잘못된 신고였다. 이 신고로 깎인 신뢰도를 돌려준다(다시 열어도 다시 깎지는 않는다).
        if status == "dismissed" and row["trust_taken"] > 0:
            refunded = _change_trust(conn, row["target"], row["trust_taken"])
            conn.execute("UPDATE reports SET trust_taken = 0 WHERE id = ?", (report_id,))
            if refunded > 0:
                notices.add(conn, row["target"], "reportRefund", {"amount": refunded}, now)
        # 넣은 사람에게 결과를 — 열린 신고가 처음 닫힐 때만(처리함 ↔ 기각을 오가며 고쳐도 알림이 여러 번 가지 않게).
        if row["status"] == "open" and status in ("done", "dismissed"):
            notices.add(conn, row["reporter"], "reportResolved", {"status": status, "target": row["target"]}, now)
        conn.commit()
    finally:
        conn.close()
    return None
