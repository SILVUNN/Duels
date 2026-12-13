"""시즌 프로 · 엘리트 전용 칭호와 테두리 — 0. 설계/21. 업적과 칭호.md "시즌 칭호와 테두리".

사용자 요청(2026-12): "프로 및 엘레트 전용 칭호 및 테두리 (시즌 몇 프로 또는 엘리트) 테두리는 색깔에 맞게" — 언제 주나는
"도달하면 바로"(사용자 확정): 시즌 N 동안 한 번이라도 프로(3600점 이상 · 랭크 리더보드 500위 안)나 엘리트(5000점 이상 · 100위 안)가
되면 그 자리에서 "시즌 N 프로" · "시즌 N 엘리트" 칭호와 같은 이름의 테두리를 받는다. 나중에 떨어져도 남는다. 엘리트면 프로도 함께 가진다.

- 판단은 **서버가** 한다 — 등수는 서버만 안다(리더보드). 리더보드 표를 새로 만들 때마다(leaderboard._snapshot → grant_from_board)
  위 500줄을 훑어 조건에 맞는데 아직 못 받은 사람에게 준다. 판이 끝나면 게임이 곧바로 내 등수를 묻기 때문에(랭크전 창 · 결과)
  그때 표가 새로 만들어지며 바로 받는다.
- 받은 기록의 원본은 `season_honors` 표다(시즌 · 아이디 → "pro" | "elite"). 프로필의 `seasonHonors`({"시즌 번호": 등급})는 그 사본이고,
  게임이 보낸 값은 저장 때 버리고 이 표로 다시 채운다(server.py의 handle_save_profile) — 고쳐 보낸 프로필로 칭호가 생기지 않게.
  단 칭호 · 테두리가 시즌 것인데 이 표에 없으면 저장 때 뗀다.
- 받으면 알림(notices.py "seasonHonor")이 로비에 뜨고, 게임은 5초마다 받는 프로필(syncServerOwnedState)로 새로고침 없이 받아 간다.
- 시험용 봇 계정은 등수를 차지해도 받지 않는다(무기 리더보드 보상과 같은 결정). 차단된 계정은 리더보드에서 빠져 받지 않는다.
- 시즌이 막 끝나 아직 전원 브론즈 1 리셋(season.py)이 안 된 순간에는 주지 않는다 — 지난 시즌 점수로 새 시즌 칭호가 나가지 않게.
"""

import json
import sqlite3
import threading
import time

import notices
import season

HONORS = ("pro", "elite")
# 1. 게임/src/ranks.js의 PRO_RANK_CUTOFF · ELITE와 같은 값(0. 설계/4. 랭크 시스템.md "프로" · "엘리트").
PRO_MIN_RANK_POINTS = 3600
PRO_RANK_CUTOFF = season.PRO_RANK_CUTOFF
ELITE_MIN_RANK_POINTS = season.ELITE_MIN_RANK_POINTS
ELITE_RANK_CUTOFF = season.ELITE_RANK_CUTOFF

_db_path = None
_lock = threading.Lock()


def _connect():
    conn = sqlite3.connect(str(_db_path), timeout=10)
    conn.row_factory = sqlite3.Row
    return conn


def init(db_path):
    global _db_path
    _db_path = db_path
    conn = _connect()
    try:
        conn.execute(
            """CREATE TABLE IF NOT EXISTS season_honors (
                 season   INTEGER NOT NULL,
                 username TEXT NOT NULL,
                 honor    TEXT NOT NULL,      -- "pro" | "elite"(엘리트면 프로도 가진 것으로 본다)
                 at       REAL NOT NULL,      -- 처음 받은 시각(엘리트로 오르면 그 시각으로 고친다)
                 PRIMARY KEY (season, username)
               )"""
        )
        conn.execute("CREATE INDEX IF NOT EXISTS idx_season_honors_user ON season_honors(username)")
        conn.commit()
    finally:
        conn.close()


def honors_of(username, conn=None):
    """아이디 → {"시즌 번호": "pro" | "elite"}."""
    own = conn is None
    conn = conn or _connect()
    try:
        rows = conn.execute("SELECT season, honor FROM season_honors WHERE username = ?", (username,)).fetchall()
    finally:
        if own:
            conn.close()
    return {str(int(r["season"])): r["honor"] for r in rows if r["honor"] in HONORS}


def owns(honors, item_id):
    """칭호 · 테두리 id("s1pro" · "s1elite")를 가졌나. 시즌 것이 아니면 None(판단하지 않는다)."""
    parsed = parse_id(item_id)
    if parsed is None:
        return None
    number, honor = parsed
    have = honors.get(str(number))
    return have == "elite" or (have == "pro" and honor == "pro")


def parse_id(item_id):
    """"s12elite" → (12, "elite"). 시즌 것이 아니면 None."""
    if not isinstance(item_id, str) or not item_id.startswith("s"):
        return None
    for honor in HONORS:
        if item_id.endswith(honor):
            digits = item_id[1:-len(honor)]
            if digits.isdigit() and len(digits) <= 5:
                return int(digits), honor
    return None


def _ready_for(number):
    """시즌 number의 칭호를 줘도 되나 — 지난 시즌들의 리셋이 다 끝났어야 한다(지난 점수로 주지 않게)."""
    if number <= 0:
        return False
    state = season._load_state()
    applied = state.get("transitionAppliedSeason")
    return applied is not None and applied >= number - 1


def grant_from_board(by_rank, now=None):
    """리더보드 랭크 순서(점수 내림차순, 차단 계정 뺌) → 조건에 맞는데 아직 못 받은 사람에게 준다. 준 사람 수."""
    number = season.current_season_number()
    if not _ready_for(number):
        return 0
    wanted = {}
    for i, entry in enumerate(by_rank[:PRO_RANK_CUTOFF]):
        points = entry.get("rankPoints", 0)
        if points < PRO_MIN_RANK_POINTS:
            break  # 점수 순이라 아래는 모두 모자란다
        elite = points >= ELITE_MIN_RANK_POINTS and i < ELITE_RANK_CUTOFF
        wanted[entry["username"]] = "elite" if elite else "pro"
    if not wanted:
        return 0
    at = time.time() if now is None else now
    granted = 0
    with _lock:
        conn = _connect()
        try:
            have = {r["username"]: r["honor"] for r in conn.execute(
                "SELECT username, honor FROM season_honors WHERE season = ?", (number,))}
            todo = {u: h for u, h in wanted.items() if have.get(u) != "elite" and have.get(u) != h}
            if not todo:
                return 0
            marks = ",".join("?" * len(todo))
            bots = {r["username"] for r in conn.execute(
                f"SELECT username FROM accounts WHERE is_bot = 1 AND username IN ({marks})", list(todo))}
            conn.execute("BEGIN IMMEDIATE")
            for username, honor in todo.items():
                if username in bots:
                    continue
                row = conn.execute("SELECT data FROM profiles WHERE username = ?", (username,)).fetchone()
                if not row:
                    continue
                conn.execute(
                    "INSERT INTO season_honors (season, username, honor, at) VALUES (?, ?, ?, ?)"
                    " ON CONFLICT(season, username) DO UPDATE SET honor = excluded.honor, at = excluded.at",
                    (number, username, honor, at),
                )
                try:
                    data = json.loads(row["data"])
                except (json.JSONDecodeError, TypeError):
                    data = None
                if isinstance(data, dict):
                    data["seasonHonors"] = honors_of(username, conn)
                    conn.execute("UPDATE profiles SET data = ? WHERE username = ?", (json.dumps(data), username))
                notices.add(conn, username, "seasonHonor", {"season": number, "honor": honor}, at)
                granted += 1
            conn.commit()
        except Exception:
            conn.rollback()
            raise
        finally:
            conn.close()
    if granted:
        print(f"[시즌 칭호] 시즌 {number} — {granted}명에게 프로 · 엘리트 칭호와 테두리", flush=True)
    return granted


def frames_of(usernames):
    """이름 목록 → {이름: 단 테두리 id}(단 것만). 게임이 남의 아바타에 테두리를 그린다(/api/club-tags 응답의 frames)."""
    names = [u for u in dict.fromkeys(usernames) if isinstance(u, str) and u][:200]
    if not names:
        return {}
    conn = _connect()
    try:
        rows = conn.execute(
            f"SELECT username, json_extract(data, '$.frame') AS frame FROM profiles WHERE username IN ({','.join('?' * len(names))})",
            names,
        ).fetchall()
    except sqlite3.OperationalError:
        return {}
    finally:
        conn.close()
    return {r["username"]: r["frame"] for r in rows if isinstance(r["frame"], str) and parse_id(r["frame"])}
