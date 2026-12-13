"""레벨/랭크전/연승/킬 리더보드 — server.py가 /api/leaderboard 요청을 여기로 위임한다(사용자 확정).

profiles 테이블 전체를 훑어 레벨/랭크 포인트로 정렬한다. 이 프로젝트 규모(소규모 하비
프로젝트)에서는 사용자 수가 많지 않아 인덱스나 캐시 없이 요청마다 다시 계산해도 충분하다
(문서 미기재 설계 결정) — 나중에 사용자가 많아지면 그때 다시 생각한다.

레벨/경험치/랭크 포인트는 이 프로젝트의 다른 값들과 같은 클라이언트 신뢰 모델이다
(2. 개발/3. 서버 기술 선택.md "신뢰 모델" 참고) — 리더보드도 프로필에 저장된 값을 그대로
보여줄 뿐 따로 검증하지 않는다(치트 방지는 범위 밖, 같은 문서에 이미 명시돼 있다).
"""

import json
import re
import sqlite3
import threading
import time

import admin
import currency
import ranks
import season_honors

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
# 무기별(사용자 요청 — "무기별로 리더보드에 킬수, 사용수 써주고, 500위 이상 들면, 무기 진행도 탭에서 몇 킬 처치, 또는 사용 텍스트가
# 무지개색으로 변함"). 값은 프로필의 무기 진행도(weaponProgress — {무기 id: {count, claimed}})의 count다: 총 · 근접 무기는 그 무기로
# 친 처치, 던지는 것 · 까는 것 · 쓰는 것은 쓴 횟수(어느 쪽인지는 게임이 정한다 — 1. 게임/src/weaponProgress.js의 progressKind).
# 1 이상인 사람만 올린다. 무기가 수십 개라 공통 JSON에 싣지 않고 무기 하나씩 따로 준다(weapon_board).
# 길이는 1000위 — 매일 낮 12시 보상이 1000위까지 나간다(사용자 요청 — "각 무기별로 받는 보석수는 1000등까지", weapon_rewards.py).
# 무기 진행도 창의 글자 색은 등수 단계마다 다르다 — 1 ~ 100위 무지개 · 101 ~ 500위 은하수 · 501 ~ 1000위 다이아(게임이 정한다,
# 1. 게임/src/config.js의 WEAPON_BOARD_REWARDS.rankLooks). 서버는 등수만 준다(my_weapon_ranks).
WEAPON_LIMIT = 1000
_WEAPON_ID_RE = re.compile(r"^[A-Za-z0-9_]{1,40}$")
# 기간 집계는 잠깐 담아 둔다 — 리더보드를 연 사람이 몰려도 매번 다시 세지 않게.
KILL_CACHE_SEC = 20
_kill_cache = {"at": 0.0, "totals": None}

# 리더보드 표 자체를 잠깐 담아 둔다(사용자 요청 — "리더보드 더 짧게 걸리게"). 예전엔 요청마다 모든 프로필을 읽어 파싱하고
# 여러 번 정렬했다 — 계정 1만 개면 한 번에 0.17초, 그동안 서버의 다른 일(실시간 대전 중계)이 멈췄다. 표는 누구에게나 같으므로
# 한 번 만든 것(_board)을 나눠 쓰고, 요청마다 다른 건 "내 등수"뿐이라 미리 만들어 둔 {아이디: 등수} 표에서 바로 찾는다.
#   - 프로필이 저장되면 "낡음" 표시만 하고(mark_dirty), 다음 요청 때 BOARD_MIN_AGE초가 지났으면 새로 만든다 — 판이 끝나고
#     리더보드를 열면 내 새 점수가 바로 보이고, 저장이 몰려도 새로 만드는 건 BOARD_MIN_AGE초에 한 번뿐이다.
#   - 저장이 없어도 BOARD_MAX_AGE초마다 새로 만든다(관리자 조정 · 차단처럼 프로필 저장을 거치지 않는 변화).
#   - 응답 JSON도 공통 부분은 한 번만 만들어 둔다(leaderboard_body) — 표가 수천 줄이라 매번 만드는 것도 일이다.
BOARD_MIN_AGE = 5.0
BOARD_MAX_AGE = 30.0
_board = {"at": 0.0, "dirty": True, "data": None}
_board_lock = threading.Lock()

_db_path = None


def mark_dirty():
    """프로필이 바뀌었다 — 다음 요청 때(BOARD_MIN_AGE초가 지났으면) 표를 새로 만든다."""
    _board["dirty"] = True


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
    mark_dirty()


def forget_kill_cache():
    """기간 킬 합계를 다시 세게 한다 — 관리자가 봇에게 킬을 줬을 때(bots.give)."""
    _kill_cache["totals"] = None
    mark_dirty()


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


_FIELDS = ("level", "exp", "rankPoints", "maxRankPoints", "winStreak", "bestWinStreak", "totalKills", "weaponProgress")


def _weapon_counts(raw):
    """프로필의 무기 진행도 → {무기 id: 센 수}(1 이상만). json_extract는 객체를 JSON 글자로 돌려준다."""
    if isinstance(raw, str):
        try:
            raw = json.loads(raw)
        except ValueError:
            return {}
    if not isinstance(raw, dict):
        return {}
    out = {}
    for weapon_id, entry in raw.items():
        if not isinstance(weapon_id, str) or not _WEAPON_ID_RE.match(weapon_id) or not isinstance(entry, dict):
            continue
        count = _count(entry.get("count"))
        if count >= 1:
            out[weapon_id] = count
    return out


def _read_entries():
    """차단 계정을 뺀 모든 사람의 리더보드 값. SQLite가 프로필 JSON에서 필요한 값만 바로 뽑는다(json_extract — 파이썬에서 프로필을
    통째로 파싱하는 것보다 훨씬 빠르다). 깨진 JSON이 하나라도 있으면 그 질의가 실패하므로 예전 방식(하나씩 파싱)으로 돌아간다."""
    banned = admin.banned_usernames()
    conn = _get_db()
    try:
        try:
            cols = ", ".join(f"json_extract(data, '$.{f}')" for f in _FIELDS)
            rows = [(r[0], dict(zip(_FIELDS, r[1:]))) for r in conn.execute(f"SELECT username, {cols} FROM profiles")]
        except sqlite3.OperationalError:
            rows = []
            for r in conn.execute("SELECT username, data FROM profiles"):
                try:
                    rows.append((r["username"], json.loads(r["data"])))
                except (json.JSONDecodeError, TypeError):
                    continue
    finally:
        conn.close()
    entries = []
    for name, data in rows:
        if name in banned:
            continue
        rank_points = ranks.clamp_rank_points(data.get("rankPoints") or 0) or 0  # 상한 밖의 옛 값도 잘라 보인다
        win_streak = _count(data.get("winStreak"))
        level = data.get("level")
        exp = data.get("exp")
        entries.append({
            "username": name,
            "level": level if level is not None else 1,
            "exp": exp if exp is not None else 0,
            "rankPoints": rank_points,
            # 역대 최고 점수 — 시즌이 바뀌어 지금 점수가 내려가도 남는다(프로필의 "최대 랭크"와 같은 값).
            "maxRankPoints": max(rank_points, ranks.clamp_rank_points(data.get("maxRankPoints") or 0) or 0),
            "winStreak": win_streak,
            "bestWinStreak": max(win_streak, _count(data.get("bestWinStreak"))),
            "totalKills": _count(data.get("totalKills")),
            "weapons": _weapon_counts(data.get("weaponProgress")),
        })
    return entries


def _top_and_index(sorted_entries, extra_fields, limit):
    """정렬된 목록 → (위에서 limit줄, {아이디: 등수} — 500위 밖도 실제 등수)."""
    top = [
        {"rank": i + 1, "username": e["username"], **{k: e[k] for k in extra_fields}}
        for i, e in enumerate(sorted_entries[:limit])
    ]
    return top, {e["username"]: i + 1 for i, e in enumerate(sorted_entries)}


def _build_board():
    """리더보드 표 전체 — 탭마다 위 몇 줄과 등수 표, 그리고 그 공통 부분의 JSON."""
    entries = _read_entries()
    # 레벨은 레벨 → 그 안의 경험치 순, 랭크는 포인트 순 — 동점이면 아이디로 묶어 순서가 매 요청마다 흔들리지 않게 한다.
    by_level = sorted(entries, key=lambda e: (-e["level"], -e["exp"], e["username"]))
    by_rank = sorted(entries, key=lambda e: (-e["rankPoints"], e["username"]))
    # 랭크전 "최대"(사용자 요청 — "랭크전도 현재 최대") — 역대 최고 점수 순.
    by_rank_max = sorted(entries, key=lambda e: (-e["maxRankPoints"], e["username"]))
    # 연승 — "현재"는 지금 이어 가는 연승, "최대"는 역대 최고 연승. 같으면 다른 쪽(최고/현재)이 큰 사람이 위, 그다음 아이디.
    by_streak = sorted((e for e in entries if e["winStreak"] >= STREAK_MIN),
                       key=lambda e: (-e["winStreak"], -e["bestWinStreak"], e["username"]))
    by_streak_best = sorted((e for e in entries if e["bestWinStreak"] >= STREAK_MIN),
                            key=lambda e: (-e["bestWinStreak"], -e["winStreak"], e["username"]))
    shared = {}
    index = {}
    shared["byLevel"], index["level"] = _top_and_index(by_level, ["level", "exp"], LEVEL_LIMIT)
    shared["byRank"], index["rank"] = _top_and_index(by_rank, ["rankPoints"], RANK_LIMIT)
    shared["byRankMax"], index["rankMax"] = _top_and_index(by_rank_max, ["rankPoints", "maxRankPoints"], RANK_LIMIT)
    streak_fields = ["winStreak", "bestWinStreak", "level", "exp"]
    shared["byStreak"], index["streak"] = _top_and_index(by_streak, streak_fields, STREAK_LIMIT)
    shared["byStreakBest"], index["streakBest"] = _top_and_index(by_streak_best, streak_fields, STREAK_LIMIT)

    # 킬 — 기간마다 처치 수 순, 같으면 레벨 · 경험치가 높은 사람이 위, 그다음 아이디. 차단 · 지운 계정은 위 entries에 없어 빠진다.
    by_name = {e["username"]: e for e in entries}
    period_kills = _period_kills()
    kill_tables = {key: period_kills[key] for key, _ in KILL_PERIODS}
    # 전체 — 프로필의 총 킬 수. 다만 1년치 합보다 작게 보이지 않게 큰 쪽을 쓴다(프로필 저장이 늦거나 예전 값이 남은 경우).
    year = period_kills[KILL_PERIODS[-1][0]]
    kill_tables["all"] = {e["username"]: max(e["totalKills"], year.get(e["username"], 0)) for e in entries}
    shared["byKills"] = {}
    index["kills"] = {}
    for key, table in kill_tables.items():
        rows = [{"username": name, "kills": kills, "level": by_name[name]["level"], "exp": by_name[name]["exp"]}
                for name, kills in table.items() if kills >= 1 and name in by_name]
        rows.sort(key=lambda e: (-e["kills"], -e["level"], -e["exp"], e["username"]))
        shared["byKills"][key], index["kills"][key] = _top_and_index(rows, ["kills", "level", "exp"], KILL_LIMIT)
    shared["totalPlayers"] = len(entries)
    shared_json = json.dumps(currency.js_safe(shared), ensure_ascii=False)

    # 무기별 — 센 수 순, 같으면 레벨 · 경험치가 높은 사람이 위, 그다음 아이디(킬과 같다). 공통 JSON에는 싣지 않는다.
    per_weapon = {}
    for e in entries:
        for weapon_id, count in e["weapons"].items():
            per_weapon.setdefault(weapon_id, []).append(
                {"username": e["username"], "count": count, "level": e["level"], "exp": e["exp"]})
    weapons = {}
    for weapon_id, rows in per_weapon.items():
        rows.sort(key=lambda r: (-r["count"], -r["level"], -r["exp"], r["username"]))
        top, idx = _top_and_index(rows, ["count", "level", "exp"], WEAPON_LIMIT)
        weapons[weapon_id] = {"rows": top, "index": idx, "total": len(rows)}
    # 시즌 프로 · 엘리트 칭호와 테두리(season_honors.py) — 새 등수로 조건에 맞는데 아직 못 받은 사람에게 바로 준다("도달하면 바로",
    # 사용자 확정). 실패해도 리더보드는 그대로 나간다.
    try:
        season_honors.grant_from_board(by_rank)
    except Exception as err:
        print(f"[시즌 칭호] 주기 실패: {err}", flush=True)
    return {"shared": shared, "index": index, "json": shared_json, "weapons": weapons}


def _snapshot():
    """지금 쓸 리더보드 표 — 너무 오래됐거나(낡음 표시 뒤 BOARD_MIN_AGE초, 아니면 BOARD_MAX_AGE초) 없으면 새로 만든다."""
    def fresh():
        data = _board["data"]
        if data is None:
            return None
        age = time.time() - _board["at"]
        return data if age < BOARD_MIN_AGE or (not _board["dirty"] and age < BOARD_MAX_AGE) else None
    data = fresh()
    if data is not None:
        return data
    with _board_lock:  # 여러 요청이 한꺼번에 와도 새로 만드는 건 한 번이다
        data = fresh()
        if data is not None:
            return data
        _board["dirty"] = False  # 만드는 동안 들어온 저장은 다시 낡음 표시를 남긴다
        data = _build_board()
        _board.update(at=time.time(), data=data)
        return data


def _my_ranks(index, username):
    return {
        "myKillsRank": {key: table.get(username) for key, table in index["kills"].items()},
        "myLevelRank": index["level"].get(username),
        "myRankRank": index["rank"].get(username),
        "myRankMaxRank": index["rankMax"].get(username),
        "myStreakRank": index["streak"].get(username),
        "myStreakBestRank": index["streakBest"].get(username),
    }


def rank_positions(usernames):
    """아이디 목록 → {아이디: 랭크 리더보드 등수(1부터)}. 클럽 구성원 · 전적처럼 남의 표시 랭크(프로 · 엘리트 · 듀얼 5 —
    등수로 정해진다, 1. 게임/src/ranks.js의 getDisplayRankInfo)를 그려야 하는 곳이 쓴다. 500위 밖도 실제 등수를 준다.
    리더보드와 같은 표(_snapshot)를 쓴다 — 리더보드와 다른 등수를 내지 않게."""
    wanted = {u for u in usernames if isinstance(u, str)}
    if not wanted:
        return {}
    index = _snapshot()["index"]["rank"]
    return {name: index[name] for name in wanted if name in index}


def get_leaderboard(username):
    """리더보드 응답(dict) — 공통 표 + 내 등수."""
    board = _snapshot()
    return {**board["shared"], **_my_ranks(board["index"], username)}


def leaderboard_body(username):
    """리더보드 응답을 바로 보낼 JSON 바이트로 — 공통 부분은 만들어 둔 글을 그대로 쓰고 내 등수만 붙인다."""
    board = _snapshot()
    mine = json.dumps(_my_ranks(board["index"], username), ensure_ascii=False)
    return (board["json"][:-1] + "," + mine[1:]).encode("utf-8")


def weapon_board(weapon_id, username):
    """무기 하나의 리더보드 — 위에서 WEAPON_LIMIT줄 · 내 등수(순위 밖이면 실제 등수, 기록이 없으면 None) · 그 무기를 쓴 사람 수."""
    if not isinstance(weapon_id, str) or not _WEAPON_ID_RE.match(weapon_id):
        return None
    board = _snapshot()
    table = board.get("weapons", {}).get(weapon_id) or {"rows": [], "index": {}, "total": 0}
    return {
        "weapon": weapon_id,
        "rows": table["rows"],
        "myRank": table["index"].get(username),
        "total": table["total"],
        "totalPlayers": board["shared"].get("totalPlayers", 0),
        "limit": WEAPON_LIMIT,
    }


def my_weapon_ranks(username):
    """내 무기별 등수 {무기 id: 등수} — 무기 진행도 창이 등수 단계(무지개 · 은하수 · 다이아)에 맞춰 센 수를 칠한다."""
    weapons = _snapshot().get("weapons", {})
    ranks_out = {}
    for weapon_id, table in weapons.items():
        rank = table["index"].get(username)
        if rank is not None:
            ranks_out[weapon_id] = rank
    return {"ranks": ranks_out, "limit": WEAPON_LIMIT}


def weapon_reward_ranks():
    """매일 낮 12시 보상(weapon_rewards.py)용 — 지금 이 순간의 무기별 위 WEAPON_LIMIT명 {무기 id: [(아이디, 등수), ...]}.
    담아 둔 표(최대 30초 전)가 아니라 새로 센다 — "그 시각의 등수"라는 약속을 지키게. 새로 센 표는 리더보드에도 그대로 쓴다."""
    with _board_lock:
        _board["dirty"] = False
        data = _build_board()
        _board.update(at=time.time(), data=data)
    return {weapon_id: [(row["username"], row["rank"]) for row in table["rows"]]
            for weapon_id, table in data.get("weapons", {}).items()}
