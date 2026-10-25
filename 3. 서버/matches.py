"""DUELS 전적 — 누구와 몇 대 몇으로 이기고 졌는지(사용자 요청 — "이제 전적이라는걸
만들어서 누구랑 몇대몇으로 이기거나 졌는지 볼 수 있고"). 설계는 0. 설계/12. 전적과 관전.md.

실시간 대전(match.py)은 서버가 판정하지 않고 중계만 한다 — 그래서 전적도 **두 단계**로 쌓는다.

1. **방이 만들어지는 순간** 서버가 기록을 연다(`create`). 누가 어느 팀이었고 그때 랭크 포인트가
   얼마였는지는 서버가 DB에서 직접 읽은 값이라 속일 수 없다. 상태는 `live`.
2. 매치가 끝나면 각 클라이언트가 **자기 쪽에서 본 결과**(스코어·처치·사망·RP 변동)를 보고하고
   (`report`), 서버가 그 사람의 팀(A/B)에 맞춰 스코어를 돌려 적는다. 스코어와 승패는 **처음 온
   보고**로 정하고, 처치·사망·RP는 사람마다 자기 것을 적는다. 누가 도중에 나가 방이 깨지면
   (`mark_left`) 보고가 없어도 "이탈"로 닫힌다.

서버가 매치 도중 꺼지면 `live`로 남은 기록이 생긴다 — 다시 켤 때 `close_stale`이 "중단됨"으로
닫는다(그 매치는 더 이상 끝날 방법이 없다).

AI 일반 매치·관리자 봇 랭크 매치는 서버를 거치지 않으므로 클라이언트가 끝난 뒤 직접 한 줄을
남긴다(`record_ai`). 혼자 하는 연습 모드는 남기지 않는다(전적이 아니라 연습이다).
"""

import json
import sqlite3
import threading
import time
import uuid

_db_path = None
_lock = threading.Lock()  # 보고가 같은 순간 둘 오면(양 팀이 동시에 끝남) 처음 것만 스코어로 쓴다

# 화면에 한 번에 돌려주는 최대 줄 수.
DEFAULT_LIMIT = 30
MAX_LIMIT = 60


def init(db_path):
    global _db_path
    _db_path = db_path
    conn = _connect()
    try:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS matches (
              id         TEXT PRIMARY KEY,
              kind       TEXT NOT NULL,      -- 'pvp'(랭크전) | 'normal'(일반 매치) | 'ai' | 'botRanked'
              team_size  INTEGER NOT NULL,
              started_at REAL NOT NULL,
              ended_at   REAL,
              status     TEXT NOT NULL,      -- 'live' | 'done' | 'abandoned'
              score_a    INTEGER,
              score_b    INTEGER,
              winner     TEXT,               -- 'A' | 'B' | 'draw' | NULL
              reason     TEXT,               -- 'score' | 'timeout' | 'forfeit' | 'left' | 'abandoned'
              leaver     TEXT,
              data       TEXT NOT NULL       -- {"teams": {"A": [...], "B": [...]}, "stats": {이름: {...}}}
            );
            CREATE TABLE IF NOT EXISTS match_players (
              match_id TEXT NOT NULL,
              username TEXT NOT NULL,
              team     TEXT NOT NULL,
              PRIMARY KEY (match_id, username)
            );
            CREATE INDEX IF NOT EXISTS idx_match_players_user ON match_players(username);
            CREATE INDEX IF NOT EXISTS idx_matches_started ON matches(started_at);
            """
        )
        conn.commit()
    finally:
        conn.close()


def _connect():
    conn = sqlite3.connect(str(_db_path), timeout=10)
    conn.row_factory = sqlite3.Row
    return conn


def close_stale(now=None):
    """서버가 켜질 때 부른다 — 지난번 실행에서 끝나지 못한 매치를 "중단됨"으로 닫는다."""
    now = time.time() if now is None else now
    conn = _connect()
    try:
        cur = conn.execute(
            "UPDATE matches SET status = 'abandoned', reason = 'abandoned', ended_at = COALESCE(ended_at, ?)"
            " WHERE status = 'live'",
            (now,),
        )
        conn.commit()
        return cur.rowcount
    finally:
        conn.close()


# ── 기록 열기 / 닫기 ─────────────────────────────────────────────────────────

def create(match_id, team_size, team_a, team_b, started_at, kind="pvp"):
    """방이 만들어진 순간. team_a/team_b: [{"username", "rankPoints"}, ...]."""
    data = {"teams": {"A": team_a, "B": team_b}, "stats": {}}
    conn = _connect()
    try:
        conn.execute(
            "INSERT OR IGNORE INTO matches (id, kind, team_size, started_at, status, data)"
            " VALUES (?, ?, ?, ?, 'live', ?)",
            (match_id, kind, team_size, started_at, json.dumps(data, ensure_ascii=False)),
        )
        for team, members in (("A", team_a), ("B", team_b)):
            for m in members:
                if m.get("username"):
                    conn.execute(
                        "INSERT OR IGNORE INTO match_players (match_id, username, team) VALUES (?, ?, ?)",
                        (match_id, m["username"], team),
                    )
        conn.commit()
    finally:
        conn.close()


def _int(v, lo=-1000, hi=1000):
    try:
        v = int(v)
    except (TypeError, ValueError):
        return None
    return max(lo, min(hi, v))


REASONS = {"score", "timeout", "forfeit", "left"}
OUTCOMES = {"win", "loss", "draw"}


def report(match_id, username, result, now=None):
    """한 사람의 결과 보고. result: {myScore, oppScore, kills, deaths, rpDelta, reason, outcome}.

    - 처치·사망·RP는 **사람마다 자기 것**을 적는다.
    - 스코어·승패·끝난 이유는 **처음 온 보고**로 정한다. 클라이언트마다 같은 라운드 판정을 하므로
      보통 둘이 같고, 다르더라도(늦게 도착한 마지막 피격 같은 경우) 기록이 뒤집히며 깜빡이는
      것보다 하나로 고정되는 쪽이 낫다.
    - 누가 나가 이미 "이탈"로 닫혔는데 스코어가 비어 있으면(창을 그냥 닫아 보고 없이 나간 경우)
      남은 사람의 보고로 스코어만 채운다.
    """
    now = time.time() if now is None else now
    if not isinstance(result, dict):
        return False
    with _lock:
        conn = _connect()
        try:
            row = conn.execute("SELECT * FROM matches WHERE id = ?", (match_id,)).fetchone()
            team_row = conn.execute(
                "SELECT team FROM match_players WHERE match_id = ? AND username = ?", (match_id, username)
            ).fetchone()
            if not row or not team_row:
                return False
            team = team_row["team"]
            other = "B" if team == "A" else "A"
            data = json.loads(row["data"])
            data.setdefault("stats", {})[username] = {
                "kills": _int(result.get("kills"), 0, 999),
                "deaths": _int(result.get("deaths"), 0, 999),
                "rpDelta": _int(result.get("rpDelta"), -200, 200),
            }
            fields = {"data": json.dumps(data, ensure_ascii=False)}
            mine, theirs = _int(result.get("myScore"), 0, 99), _int(result.get("oppScore"), 0, 99)
            has_score = mine is not None and theirs is not None
            score_a, score_b = ((mine, theirs) if team == "A" else (theirs, mine)) if has_score else (None, None)
            reason = result.get("reason") if result.get("reason") in REASONS else "score"
            if row["status"] == "live" and has_score:
                if reason == "forfeit":
                    winner = other  # 보고한 사람이 도중에 나갔다 — 그 팀이 진다(스코어와 무관)
                elif reason == "left":
                    # 누가 나가 끝났다 — 적이 나갔으면 이겼고 팀원이 나갔으면 졌다(클라이언트가 안다).
                    outcome = result.get("outcome")
                    winner = team if outcome == "win" else other if outcome == "loss" else None
                else:
                    winner = "draw" if score_a == score_b else ("A" if score_a > score_b else "B")
                fields.update(status="done", score_a=score_a, score_b=score_b, winner=winner, reason=reason, ended_at=now)
                if reason == "forfeit":
                    fields["leaver"] = username
            elif row["status"] == "done" and row["score_a"] is None and has_score:
                fields.update(score_a=score_a, score_b=score_b)
            sets = ", ".join(f"{k} = ?" for k in fields)
            conn.execute(f"UPDATE matches SET {sets} WHERE id = ?", (*fields.values(), match_id))
            conn.commit()
            return True
        finally:
            conn.close()


def mark_left(match_id, leaver, now=None):
    """누가 나가 방이 깨졌다(match.py의 _cleanup). 아직 결과 보고가 없었으면 "이탈"로 닫는다 —
    나간 사람의 팀이 진다. 이미 정상 종료된 매치(끝난 뒤 창을 닫은 경우)는 건드리지 않는다."""
    now = time.time() if now is None else now
    with _lock:
        conn = _connect()
        try:
            row = conn.execute("SELECT status FROM matches WHERE id = ?", (match_id,)).fetchone()
            team_row = conn.execute(
                "SELECT team FROM match_players WHERE match_id = ? AND username = ?", (match_id, leaver)
            ).fetchone()
            if not row or row["status"] != "live" or not team_row:
                return False
            winner = "B" if team_row["team"] == "A" else "A"
            conn.execute(
                "UPDATE matches SET status = 'done', reason = 'left', leaver = ?, winner = ?, ended_at = ?"
                " WHERE id = ?",
                (leaver, winner, now, match_id),
            )
            conn.commit()
            return True
        finally:
            conn.close()


def record_ai(username, result, rank_points, now=None):
    """AI 일반 매치·관리자 봇 랭크 매치 — 클라이언트가 끝난 뒤 한 줄을 남긴다."""
    now = time.time() if now is None else now
    if not isinstance(result, dict):
        return None
    kind = "botRanked" if result.get("kind") == "botRanked" else "ai"
    mine, theirs = _int(result.get("myScore"), 0, 99), _int(result.get("oppScore"), 0, 99)
    if mine is None or theirs is None:
        return None
    reason = result.get("reason") if result.get("reason") in ("score", "timeout", "forfeit") else "score"
    duration = _int(result.get("durationSec"), 0, 3600) or 0
    if reason == "forfeit":
        winner = "B"
    else:
        winner = "draw" if mine == theirs else ("A" if mine > theirs else "B")
    match_id = "ai-" + uuid.uuid4().hex
    data = {
        "teams": {
            "A": [{"username": username, "rankPoints": rank_points}],
            "B": [{"username": None, "ai": True, "difficulty": str(result.get("difficulty") or "")[:12],
                   "rankPoints": _int(result.get("botRankPoints"), 0, 100000)}],
        },
        "stats": {username: {
            "kills": _int(result.get("kills"), 0, 999),
            "deaths": _int(result.get("deaths"), 0, 999),
            "rpDelta": _int(result.get("rpDelta"), -200, 200),
        }},
    }
    conn = _connect()
    try:
        conn.execute(
            "INSERT INTO matches (id, kind, team_size, started_at, ended_at, status, score_a, score_b, winner, reason, leaver, data)"
            " VALUES (?, ?, 1, ?, ?, 'done', ?, ?, ?, ?, ?, ?)",
            (match_id, kind, now - duration, now, mine, theirs, winner, reason,
             username if reason == "forfeit" else None, json.dumps(data, ensure_ascii=False)),
        )
        conn.execute("INSERT INTO match_players (match_id, username, team) VALUES (?, ?, 'A')", (match_id, username))
        conn.commit()
    finally:
        conn.close()
    return match_id


def result_of(match_id):
    """끝난 매치의 결과(A/B 기준) — 관전 화면의 "매치 종료" 카드에 쓴다. 아직 없으면 None."""
    conn = _connect()
    try:
        row = conn.execute(
            "SELECT status, score_a, score_b, winner, reason, leaver FROM matches WHERE id = ?", (match_id,)
        ).fetchone()
    finally:
        conn.close()
    if not row or row["status"] == "live":
        return None
    result = {"winner": row["winner"], "reason": row["reason"], "leaver": row["leaver"]}
    if row["score_a"] is not None:
        result.update(a=row["score_a"], b=row["score_b"])
    return result


# ── 조회 ────────────────────────────────────────────────────────────────────

def _view(row, me, team):
    """한 줄을 "그 사람 쪽에서 본" 모양으로 — 내 팀/상대 팀, 내 스코어/상대 스코어, 승패."""
    data = json.loads(row["data"])
    teams = data.get("teams", {})
    other = "B" if team == "A" else "A"
    stats = data.get("stats", {})
    my_score = row["score_a"] if team == "A" else row["score_b"]
    their_score = row["score_b"] if team == "A" else row["score_a"]
    if row["status"] == "abandoned":
        outcome = "abandoned"
    elif row["winner"] == "draw":
        outcome = "draw"
    elif row["winner"] in ("A", "B"):
        outcome = "win" if row["winner"] == team else "loss"
    else:
        outcome = "unknown"

    def with_stats(members):
        return [{**m, **({"stats": stats[m["username"]]} if m.get("username") in stats else {})} for m in members]

    return {
        "id": row["id"],
        "kind": row["kind"],
        "teamSize": row["team_size"],
        "startedAt": row["started_at"],
        "endedAt": row["ended_at"],
        "outcome": outcome,
        "reason": row["reason"],
        "leaver": row["leaver"],
        "myScore": my_score,
        "theirScore": their_score,
        "myTeam": with_stats(teams.get(team, [])),
        "enemyTeam": with_stats(teams.get(other, [])),
        "me": stats.get(me),
    }


def history(username, limit=DEFAULT_LIMIT, kind=None):
    """그 사람의 끝난 매치(최근 것부터)와 요약. kind: None(전체) | 'pvp'(랭크전) | 'normal'(일반 매치)
    | 'ai'(AI·봇 랭크 — 이제는 관리자만 하지만, 예전 기록이 남아 있다)."""
    limit = max(1, min(MAX_LIMIT, int(limit or DEFAULT_LIMIT)))
    conn = _connect()
    try:
        rows = conn.execute(
            "SELECT m.*, p.team AS my_team FROM matches m JOIN match_players p ON p.match_id = m.id"
            " WHERE p.username = ? AND m.status != 'live' ORDER BY m.started_at DESC LIMIT 400",
            (username,),
        ).fetchall()
    finally:
        conn.close()
    views = [_view(r, username, r["my_team"]) for r in rows]
    summary = _summary(views)
    if kind in ("pvp", "normal"):
        views = [v for v in views if v["kind"] == kind]
    elif kind == "ai":
        views = [v for v in views if v["kind"] in ("ai", "botRanked")]
    return {"summary": summary, "matches": views[:limit]}


def _summary(views):
    """승·패·무, 승률, 지금 연승/연패, 최근 10판 흐름. 중단된 판은 세지 않는다."""
    counted = [v for v in views if v["outcome"] in ("win", "loss", "draw")]
    wins = sum(1 for v in counted if v["outcome"] == "win")
    losses = sum(1 for v in counted if v["outcome"] == "loss")
    draws = sum(1 for v in counted if v["outcome"] == "draw")
    streak_kind, streak = None, 0
    for v in counted:  # 최근 것부터
        if v["outcome"] == "draw":
            break
        if streak_kind is None:
            streak_kind = v["outcome"]
        if v["outcome"] != streak_kind:
            break
        streak += 1
    pvp = [v for v in counted if v["kind"] == "pvp"]
    return {
        "wins": wins, "losses": losses, "draws": draws, "total": len(counted),
        "winRate": round(wins / (wins + losses) * 100) if wins + losses else None,
        "streak": {"kind": streak_kind, "count": streak} if streak else None,
        "form": [v["outcome"] for v in counted[:10]],
        "pvp": {
            "wins": sum(1 for v in pvp if v["outcome"] == "win"),
            "losses": sum(1 for v in pvp if v["outcome"] == "loss"),
        },
        "kills": sum((v["me"] or {}).get("kills") or 0 for v in counted),
        "deaths": sum((v["me"] or {}).get("deaths") or 0 for v in counted),
    }
