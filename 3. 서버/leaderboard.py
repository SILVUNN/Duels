"""레벨/랭크전/연승/킬 리더보드 — server.py가 /api/leaderboard 요청을 여기로 위임한다(사용자 확정).

profiles 테이블 전체를 훑어 레벨/랭크 포인트로 정렬한다. 이 프로젝트 규모(소규모 하비
프로젝트)에서는 사용자 수가 많지 않아 인덱스나 캐시 없이 요청마다 다시 계산해도 충분하다
(문서 미기재 설계 결정) — 나중에 사용자가 많아지면 그때 다시 생각한다.

레벨/경험치/랭크 포인트는 이 프로젝트의 다른 값들과 같은 클라이언트 신뢰 모델이다
(2. 개발/3. 서버 기술 선택.md "신뢰 모델" 참고) — 리더보드도 프로필에 저장된 값을 그대로
보여줄 뿐 따로 검증하지 않는다(치트 방지는 범위 밖, 같은 문서에 이미 명시돼 있다).
"""

import json
import sqlite3
import time

import admin
import ranks

LEVEL_LIMIT = 50
# 랭크 리더보드는 레벨보다 넓게 보여준다(사용자 확정 — "리더보드에는 상위 500등까지
# 들어갈수 있어") — season.py의 LEADERBOARD_RANK_LIMIT과 같은 값으로 유지한다.
RANK_LIMIT = 500
# 연승 랭킹(사용자 요청 — "연승 랭킹, 현재 최대") — 2연승 이상만 올린다(연승은 2연승부터 보인다 — 0. 설계/3. 레벨 시스템.md
# "연승"). 길이는 랭크 리더보드와 같다.
STREAK_LIMIT = 500
STREAK_MIN = 2
# 킬 랭킹(사용자 요청 — "킬수 리더보드도 만들어줘: 24시간, 3일, 7일, 1달, 1년, 전체"). "전체"는 프로필의 총 킬 수(프로필 화면의
# "총 킬 수"와 같은 값)이고, 기간(24시간 ~ 1년)은 **그 총 킬 수가 늘어난 기록**(kill_log)을 기간마다 더한다 — 프로필을 저장할 때마다
# 늘어난 만큼(server.py의 handle_save_profile → record_kills)을 그 시각과 함께 남긴다. 그래서 기간도 전체와 같은 처치(연습 · 봇 ·
# 사람과 한 매치 모두)를 센다.
#   예전에는 기간만 전적(matches.py)의 "사람과 한 매치(랭크전 · 일반 매치)" 처치를 셌다(AI · 봇 매치는 뺐다). 그런데 봇 매치만 한
# 계정은 기간이 모두 비고 전체만 차서, 전체만 되고 나머지는 안 되는 것처럼 보였다(사용자 지적 — "킬 왜 전체만 되고, 나머지는 왜
# 안되?"). 전적에는 처치가 안 적힌 판도 많았다. kill_log를 처음 만들 때는 그때까지 전적에 남은 처치(모든 종류)를 끝난 시각으로
# 한 번 옮겨 담는다(_backfill_kill_log). 1킬 이상인 사람만 올린다. 길이는 랭크 리더보드와 같다.
KILL_LIMIT = 500
KILL_PERIODS = (("24h", 86400), ("3d", 3 * 86400), ("7d", 7 * 86400), ("30d", 30 * 86400), ("365d", 365 * 86400))
# 저장 한 번에 늘어날 수 있는 처치의 상한 — 이상한 값(클라이언트 신뢰 모델)이 기간 표를 망치지 않게.
KILL_DELTA_MAX = 1000
# 기간 집계는 잠깐 담아 둔다 — 리더보드를 연 사람이 몰려도 매번 다시 세지 않게.
KILL_CACHE_SEC = 20
_kill_cache = {"at": 0.0, "totals": None}

_db_path = None


def init(db_path):
    global _db_path
    _db_path = db_path
    conn = _get_db()
    try:
        created = conn.execute("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'kill_log'").fetchone() is None
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS kill_log (
              username TEXT NOT NULL,
              at       REAL NOT NULL,
              kills    INTEGER NOT NULL
            );
            CREATE INDEX IF NOT EXISTS idx_kill_log_at ON kill_log(at);
            """
        )
        if created:
            _backfill_kill_log(conn)
        # 1년이 넘은 기록은 어떤 기간에도 들지 않는다 — 켤 때마다 지운다.
        conn.execute("DELETE FROM kill_log WHERE at < ?", (time.time() - KILL_PERIODS[-1][1] - 86400,))
        conn.commit()
    finally:
        conn.close()


def _backfill_kill_log(conn):
    """kill_log를 처음 만들 때 한 번 — 그때까지 전적에 남은 처치(랭크전 · 일반 · AI · 봇 매치 모두)를 그 판이 끝난 시각으로 옮긴다."""
    try:
        rows = conn.execute("SELECT started_at, ended_at, data FROM matches WHERE status != 'live'").fetchall()
    except sqlite3.OperationalError:
        return  # 전적 테이블이 아직 없다(처음 켠 서버)
    batch = []
    for row in rows:
        try:
            stats = json.loads(row["data"]).get("stats") or {}
        except (json.JSONDecodeError, AttributeError):
            continue
        for name, st in stats.items():
            kills = _count(st.get("kills")) if isinstance(st, dict) else 0
            if kills:
                batch.append((name, row["ended_at"] or row["started_at"], min(kills, KILL_DELTA_MAX)))
    conn.executemany("INSERT INTO kill_log (username, at, kills) VALUES (?, ?, ?)", batch)


def record_kills(conn, username, before, after, now=None):
    """프로필 저장 때 총 킬 수가 늘었으면 늘어난 만큼을 남긴다(같은 연결 · 같은 트랜잭션 — 저장과 함께 커밋된다)."""
    delta = _count(after) - _count(before)
    if delta <= 0:
        return
    conn.execute(
        "INSERT INTO kill_log (username, at, kills) VALUES (?, ?, ?)",
        (username, time.time() if now is None else now, min(delta, KILL_DELTA_MAX)),
    )
    _kill_cache["totals"] = None  # 방금 늘어난 처치가 바로 보이게


def _get_db():
    conn = sqlite3.connect(str(_db_path))
    conn.row_factory = sqlite3.Row
    return conn


def _pack(sorted_entries, username, extra_fields, limit):
    top = [
        {"rank": i + 1, "username": e["username"], **{k: e[k] for k in extra_fields}}
        for i, e in enumerate(sorted_entries[:limit])
    ]
    my_rank = next((i + 1 for i, e in enumerate(sorted_entries) if e["username"] == username), None)
    return top, my_rank


def _count(value):
    """연승 같은 0 이상의 정수로 — 이상한 값(문자열 · 음수 · 없음)은 0."""
    try:
        return max(0, int(value or 0))
    except (TypeError, ValueError):
        return 0


def _rank_entries():
    """랭크 순서로 줄 세운 (아이디, 랭크 포인트) 목록 — 리더보드와 똑같은 기준(차단 계정 제외 · 포인트 내림차순 · 같으면
    아이디순)이다. 등수만 따로 필요한 곳(rank_positions)이 리더보드와 다른 등수를 내지 않게 한 곳에서 센다."""
    conn = _get_db()
    try:
        rows = conn.execute("SELECT username, data FROM profiles").fetchall()
    finally:
        conn.close()
    banned = admin.banned_usernames()
    entries = []
    for row in rows:
        if row["username"] in banned:
            continue
        try:
            data = json.loads(row["data"])
        except json.JSONDecodeError:
            continue
        entries.append((row["username"], ranks.clamp_rank_points(data.get("rankPoints", 0)) or 0))
    entries.sort(key=lambda e: (-e[1], e[0]))
    return entries


def _period_kills(now=None):
    """기간마다 {아이디: 처치 수} — kill_log에서 그 기간 안에 늘어난 처치를 더한다(20초 동안 담아 둔다)."""
    now = time.time() if now is None else now
    if _kill_cache["totals"] is not None and now - _kill_cache["at"] < KILL_CACHE_SEC:
        return _kill_cache["totals"]
    totals = {key: {} for key, _ in KILL_PERIODS}
    conn = _get_db()
    try:
        for key, secs in KILL_PERIODS:
            for row in conn.execute("SELECT username, SUM(kills) AS k FROM kill_log WHERE at >= ? GROUP BY username", (now - secs,)):
                totals[key][row["username"]] = int(row["k"] or 0)
    except sqlite3.OperationalError:
        pass  # kill_log가 아직 없다 — 기간 킬은 모두 0
    finally:
        conn.close()
    _kill_cache.update(at=now, totals=totals)
    return totals


def rank_positions(usernames):
    """아이디 목록 → {아이디: 랭크 리더보드 등수(1부터)}. 클럽 구성원 · 전적처럼 남의 표시 랭크(프로 · 엘리트 · 듀얼 5 —
    등수로 정해진다, 1. 게임/src/ranks.js의 getDisplayRankInfo)를 그려야 하는 곳이 쓴다. 500위 밖도 실제 등수를 준다."""
    wanted = {u for u in usernames if isinstance(u, str)}
    if not wanted:
        return {}
    return {name: i + 1 for i, (name, _) in enumerate(_rank_entries()) if name in wanted}


def get_leaderboard(username):
    conn = _get_db()
    try:
        rows = conn.execute("SELECT username, data FROM profiles").fetchall()
    finally:
        conn.close()

    # 차단된 계정은 풀릴 때까지 리더보드에서 완전히 뺀다(사용자 요청 — "차단된 계정은
    # 리더보드에 풀릴때가지 안뜨게"). 차단 중엔 로그인도 막혀 있어(server.py의
    # require_auth) username 인자가 차단된 계정 자신일 일은 없다 — 남들 눈에만 안 보이면
    # 된다.
    banned = admin.banned_usernames()

    entries = []
    for row in rows:
        if row["username"] in banned:
            continue
        try:
            data = json.loads(row["data"])
        except json.JSONDecodeError:
            continue
        rank_points = ranks.clamp_rank_points(data.get("rankPoints", 0)) or 0  # 상한 밖의 옛 값도 잘라 보인다
        win_streak = _count(data.get("winStreak"))
        entries.append({
            "username": row["username"],
            "level": data.get("level", 1),
            "exp": data.get("exp", 0),
            "rankPoints": rank_points,
            # 역대 최고 점수 — 시즌이 바뀌어 지금 점수가 내려가도 남는다(프로필의 "최대 랭크"와 같은 값).
            "maxRankPoints": max(rank_points, ranks.clamp_rank_points(data.get("maxRankPoints", 0)) or 0),
            "winStreak": win_streak,
            "bestWinStreak": max(win_streak, _count(data.get("bestWinStreak"))),
            "totalKills": _count(data.get("totalKills")),
        })

    # 레벨은 레벨 → 그 안의 경험치 순, 랭크는 포인트 순 — 동점이면 아이디로 묶어 순서가
    # 매 요청마다 흔들리지 않게 한다.
    by_level = sorted(entries, key=lambda e: (-e["level"], -e["exp"], e["username"]))
    by_rank = sorted(entries, key=lambda e: (-e["rankPoints"], e["username"]))

    # 랭크전 "최대"(사용자 요청 — "랭크전도 현재 최대") — 역대 최고 점수 순.
    by_rank_max = sorted(entries, key=lambda e: (-e["maxRankPoints"], e["username"]))
    # 연승 — "현재"는 지금 이어 가는 연승, "최대"는 역대 최고 연승. 같으면 다른 쪽(최고/현재)이 큰 사람이 위, 그다음 아이디.
    by_streak = sorted((e for e in entries if e["winStreak"] >= STREAK_MIN),
                       key=lambda e: (-e["winStreak"], -e["bestWinStreak"], e["username"]))
    by_streak_best = sorted((e for e in entries if e["bestWinStreak"] >= STREAK_MIN),
                            key=lambda e: (-e["bestWinStreak"], -e["winStreak"], e["username"]))

    level_top, my_level_rank = _pack(by_level, username, ["level", "exp"], LEVEL_LIMIT)
    rank_top, my_rank_rank = _pack(by_rank, username, ["rankPoints"], RANK_LIMIT)
    rank_max_top, my_rank_max_rank = _pack(by_rank_max, username, ["rankPoints", "maxRankPoints"], RANK_LIMIT)
    streak_fields = ["winStreak", "bestWinStreak", "level", "exp"]
    streak_top, my_streak_rank = _pack(by_streak, username, streak_fields, STREAK_LIMIT)
    streak_best_top, my_streak_best_rank = _pack(by_streak_best, username, streak_fields, STREAK_LIMIT)

    # 킬 — 기간마다 처치 수 순, 같으면 레벨 · 경험치가 높은 사람이 위, 그다음 아이디. 차단 · 지운 계정은 위 entries에 없어 빠진다.
    by_name = {e["username"]: e for e in entries}
    period_kills = _period_kills()
    kill_tables = {key: period_kills[key] for key, _ in KILL_PERIODS}
    # 전체 — 프로필의 총 킬 수. 다만 1년치 합보다 작게 보이지 않게 큰 쪽을 쓴다(프로필 저장이 늦거나 예전 값이 남은 경우).
    year = period_kills[KILL_PERIODS[-1][0]]
    kill_tables["all"] = {e["username"]: max(e["totalKills"], year.get(e["username"], 0)) for e in entries}
    by_kills = {}
    my_kills_rank = {}
    for key, table in kill_tables.items():
        rows = [{"username": name, "kills": kills, "level": by_name[name]["level"], "exp": by_name[name]["exp"]}
                for name, kills in table.items() if kills >= 1 and name in by_name]
        rows.sort(key=lambda e: (-e["kills"], -e["level"], -e["exp"], e["username"]))
        by_kills[key], my_kills_rank[key] = _pack(rows, username, ["kills", "level", "exp"], KILL_LIMIT)

    return {
        "byKills": by_kills,
        "myKillsRank": my_kills_rank,
        "byLevel": level_top,
        "myLevelRank": my_level_rank,
        "byRank": rank_top,
        "myRankRank": my_rank_rank,
        "byRankMax": rank_max_top,
        "myRankMaxRank": my_rank_max_rank,
        "byStreak": streak_top,
        "myStreakRank": my_streak_rank,
        "byStreakBest": streak_best_top,
        "myStreakBestRank": my_streak_best_rank,
        "totalPlayers": len(entries),
    }
