"""투표(설문) 기능 — server.py가 /api/polls* 요청을 여기로 위임한다(사용자 확정).

규칙:
- 관리자 계정(wkjwjn)만 투표를 만들 수 있다.
- 계정마다 한 투표에 한 번만 투표할 수 있다(polls_votes의 PRIMARY KEY(poll_id, username)로
  DB 차원에서도 보장한다 — ThreadingHTTPServer라 동시 요청이 있을 수 있어 사전 확인만으론
  부족하다).
- 부계정 악용 방지(사용자 확정 "부계를 쓰거나 악용한다면 걸러내줘"): 로그인과 무관한
  기기 쿠키(server.py의 duels_device)로 "같은 기기에서 다른 계정으로 또 투표"를 막고,
  같은 IP에서 온 표 수에도 느슨한 상한(MAX_VOTES_PER_IP)을 둬 기기 쿠키를 지우고
  계속 새 계정을 만드는 것도 어느 정도 막는다. 상한을 낮게 잡으면 가정/사무실처럼
  같은 공인 IP를 쓰는 정상적인 사용자들까지 막히므로, "명백한 대량 투표만 막는다"는
  선에서 느슨하게 잡았다 — 완벽한 방지는 아니고 문서 미기재 설계 결정이다.
- 관리자 계정만 투표를 닫을 수 있다. 닫힌 투표는 더 이상 표를 받지 않는다.
"""

import json
import secrets
import sqlite3
from datetime import datetime, timezone

ADMIN_USERNAME = "wkjwjn"

# 같은 IP에서 한 투표에 허용하는 최대 표 수(사용자 확정 없음 — 설계 결정). 가정/사무실
# 공유 IP를 배려해 넉넉히 잡되, 대량 투표만 막을 수 있게 아주 크지는 않게 했다.
MAX_VOTES_PER_IP = 5

MAX_OPTIONS = 10
MAX_QUESTION_LEN = 200
MAX_OPTION_LEN = 80

_db_path = None


def init(db_path):
    global _db_path
    _db_path = db_path


def _get_db():
    conn = sqlite3.connect(str(_db_path))
    conn.row_factory = sqlite3.Row
    return conn


def _now_iso():
    return datetime.now(timezone.utc).isoformat()


def _new_poll_id():
    return "poll_" + secrets.token_hex(8)


def create_poll(username, question, options):
    if username != ADMIN_USERNAME:
        return None, "투표는 관리자 계정만 만들 수 있습니다."
    # 문자열이 아니면(숫자 등) 빈 질문으로 본다 — 예전엔 .strip()에서 터져 요청이 응답 없이 끊겼다.
    question = question.strip() if isinstance(question, str) else ""
    if not question:
        return None, "질문을 입력해 주세요."
    if len(question) > MAX_QUESTION_LEN:
        return None, f"질문은 {MAX_QUESTION_LEN}자 이내로 입력해 주세요."
    if not isinstance(options, list):
        return None, "선택지 형식이 올바르지 않습니다."
    cleaned = [str(o).strip() for o in options if str(o).strip()]
    if len(cleaned) < 2:
        return None, "선택지를 2개 이상 입력해 주세요."
    if len(cleaned) > MAX_OPTIONS:
        return None, f"선택지는 {MAX_OPTIONS}개까지만 만들 수 있습니다."
    if any(len(o) > MAX_OPTION_LEN for o in cleaned):
        return None, f"선택지는 각각 {MAX_OPTION_LEN}자 이내로 입력해 주세요."

    poll_id = _new_poll_id()
    conn = _get_db()
    try:
        conn.execute(
            "INSERT INTO polls (poll_id, question, options, created_by, created_at, closed, closed_at) "
            "VALUES (?, ?, ?, ?, ?, 0, NULL)",
            (poll_id, question, json.dumps(cleaned, ensure_ascii=False), username, _now_iso()),
        )
        conn.commit()
    finally:
        conn.close()
    return {"pollId": poll_id}, None


def list_polls(username):
    """전체 투표 목록 — 각 선택지별 표 수와 내가 이미 뭘 찍었는지(myVote)를 함께 돌려준다."""
    conn = _get_db()
    try:
        polls = conn.execute("SELECT * FROM polls ORDER BY created_at DESC").fetchall()
        result = []
        for p in polls:
            options = json.loads(p["options"])
            counts = [0] * len(options)
            for row in conn.execute(
                "SELECT option_index, COUNT(*) AS c FROM poll_votes WHERE poll_id = ? GROUP BY option_index",
                (p["poll_id"],),
            ):
                if 0 <= row["option_index"] < len(counts):
                    counts[row["option_index"]] = row["c"]
            mine = conn.execute(
                "SELECT option_index FROM poll_votes WHERE poll_id = ? AND username = ?",
                (p["poll_id"], username),
            ).fetchone()
            result.append({
                "pollId": p["poll_id"],
                "question": p["question"],
                "options": options,
                "counts": counts,
                "total": sum(counts),
                "closed": bool(p["closed"]),
                "createdBy": p["created_by"],
                "createdAt": p["created_at"],
                "myVote": mine["option_index"] if mine else None,
            })
        return result
    finally:
        conn.close()


def cast_vote(username, poll_id, option_index, device_id, ip):
    conn = _get_db()
    try:
        poll = conn.execute("SELECT * FROM polls WHERE poll_id = ?", (poll_id,)).fetchone()
        if poll is None:
            return None, "투표를 찾을 수 없습니다."
        if poll["closed"]:
            return None, "이미 마감된 투표입니다."
        options = json.loads(poll["options"])
        if not isinstance(option_index, int) or not (0 <= option_index < len(options)):
            return None, "올바르지 않은 선택지입니다."

        if conn.execute(
            "SELECT 1 FROM poll_votes WHERE poll_id = ? AND username = ?", (poll_id, username)
        ).fetchone():
            return None, "이미 투표했습니다."

        if device_id and conn.execute(
            "SELECT 1 FROM poll_votes WHERE poll_id = ? AND device_id = ?", (poll_id, device_id)
        ).fetchone():
            return None, "이 기기에서는 이미 다른 계정으로 투표했습니다."

        if ip:
            ip_count = conn.execute(
                "SELECT COUNT(*) AS c FROM poll_votes WHERE poll_id = ? AND ip = ?", (poll_id, ip)
            ).fetchone()["c"]
            if ip_count >= MAX_VOTES_PER_IP:
                return None, "같은 네트워크에서 투표가 너무 많이 발생해 더 받을 수 없습니다."

        try:
            conn.execute(
                "INSERT INTO poll_votes (poll_id, username, option_index, device_id, ip, created_at) "
                "VALUES (?, ?, ?, ?, ?, ?)",
                (poll_id, username, option_index, device_id, ip, _now_iso()),
            )
            conn.commit()
        except sqlite3.IntegrityError:
            # 동시 요청 등으로 사전 확인을 통과한 뒤 먼저 들어온 표가 있었던 경우 —
            # PRIMARY KEY(poll_id, username)가 최종 방어선이다.
            return None, "이미 투표했습니다."
        return True, None
    finally:
        conn.close()


def close_poll(username, poll_id):
    if username != ADMIN_USERNAME:
        return None, "투표는 관리자 계정만 닫을 수 있습니다."
    conn = _get_db()
    try:
        poll = conn.execute("SELECT * FROM polls WHERE poll_id = ?", (poll_id,)).fetchone()
        if poll is None:
            return None, "투표를 찾을 수 없습니다."
        if poll["closed"]:
            return None, "이미 마감된 투표입니다."
        conn.execute(
            "UPDATE polls SET closed = 1, closed_at = ? WHERE poll_id = ?",
            (_now_iso(), poll_id),
        )
        conn.commit()
        return True, None
    finally:
        conn.close()
