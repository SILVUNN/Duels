"""무기 리더보드 보상 — 0. 설계/18. 무기 진행도.md "리더보드 보상".

사용자 요청(2026-12): "리더보드 유지에 대한 보상을 받는다. 한국 시간대로 오후 12시까지 유지시에 1등은 100보석, 2등은 50보석, 3등은
25보석, 4등부터 10등은 15보석, 11등부터 100등은 10보석, 101등 부터 500등은 5보석. 단, 그때까지 유지 실패시 보상이 주어지지 않는다
(만약 1등이었다 보상을 받는 시점으로 4등으로 떨어지면, 4등에 맞는 보상을 받게 된다). 또한 각 무기별로 받는 보석수는 1000등까지
받는다 (501등 부터 1000등까지는 3보석)" — 어느 리더보드에 주나는 "무기 리더보드만"(사용자 확정).

규칙:
- 매일 한국 시간 **낮 12시**, 그 순간의 무기별 등수(leaderboard.weapon_reward_ranks — 담아 둔 표가 아니라 새로 센다)대로 준다.
  그 전까지 몇 위였는지는 상관없다(사용자 확정 — 떨어졌으면 떨어진 등수의 보상).
- **무기마다 따로** 준다 — 여러 무기에서 순위에 들면 다 더해 받는다.
- 보석은 지갑이 아니라 지급 누계(gemGrants)에 더한다 — 그 순간 접속 중인 게임이 옛 지갑으로 다음 저장에 덮어쓰지 않게(시즌 보상과
  같은 길, season.py). 게임이 몇 초 안에(메뉴에 있으면) 차이만큼 지갑에 넣는다. 받은 내역은 알림(notices.py "weaponReward")으로 뜬다.
- 하루에 한 번 — 준 날은 weapon_reward_days 표에 남긴다(같은 날 두 번 주지 않는다, 서버를 다시 켜도). 서버가 낮 12시에 꺼져 있었으면
  켜지는 순간 그날 몫을 그때의 등수로 준다. 여러 날 꺼져 있었으면 밀린 날은 주지 않고 마지막 하루만 준다(설계 결정).
- 처음 켤 때(표가 비어 있을 때)는 지금까지의 정오는 준 것으로 치고 **다음 낮 12시부터** 준다 — 새 기능을 올린 순간 갑자기 나가지 않게.
- 차단된 계정은 리더보드에서 빠지므로 받지 않는다. 시험용 봇 계정(accounts.is_bot)은 등수는 차지해도 받지 않는다(설계 결정).
"""

import json
import sqlite3
import threading
import time
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo

import currency
import leaderboard
import notices

KST = ZoneInfo("Asia/Seoul")
PAY_HOUR_KST = 12
# (이 등수까지, 보석) — 위에서부터 처음 맞는 줄. 1. 게임/src/config.js의 WEAPON_BOARD_REWARDS와 같게 유지한다(화면에 적는 값).
REWARD_TABLE = ((1, 100), (2, 50), (3, 25), (10, 15), (100, 10), (500, 5), (1000, 3))
CHECK_EVERY_SEC = 20

_db_path = None
_lock = threading.Lock()


def reward_for(rank):
    if not isinstance(rank, int) or rank < 1:
        return 0
    for upto, gems in REWARD_TABLE:
        if rank <= upto:
            return gems
    return 0


def due_day(now=None):
    """지금 기준으로 마지막으로 지난 낮 12시(한국 시간)의 날짜 "YYYY-MM-DD"."""
    now_kst = datetime.fromtimestamp(time.time() if now is None else now, KST)
    pay_today = now_kst.replace(hour=PAY_HOUR_KST, minute=0, second=0, microsecond=0)
    day = now_kst.date() if now_kst >= pay_today else (now_kst - timedelta(days=1)).date()
    return day.isoformat()


def next_pay_at(now=None):
    """다음 낮 12시(한국 시간)의 시각(초)."""
    now_kst = datetime.fromtimestamp(time.time() if now is None else now, KST)
    pay = now_kst.replace(hour=PAY_HOUR_KST, minute=0, second=0, microsecond=0)
    if now_kst >= pay:
        pay += timedelta(days=1)
    return pay.timestamp()


def _connect():
    conn = sqlite3.connect(str(_db_path), timeout=10)
    conn.row_factory = sqlite3.Row
    return conn


def init(db_path, now=None):
    global _db_path
    _db_path = db_path
    conn = _connect()
    try:
        conn.execute(
            """CREATE TABLE IF NOT EXISTS weapon_reward_days (
                 day       TEXT PRIMARY KEY,   -- 그날 낮 12시(한국 시간) 몫 "YYYY-MM-DD"
                 paid_at   REAL NOT NULL,
                 players   INTEGER NOT NULL,   -- 받은 사람 수(0이면 "처음 켤 때 건너뜀" 또는 받을 사람이 없었다)
                 gems      INTEGER NOT NULL    -- 나간 보석 합
               )"""
        )
        # 처음 켜는 서버 — 지금까지의 정오는 준 것으로 친다(다음 낮 12시부터).
        if conn.execute("SELECT 1 FROM weapon_reward_days LIMIT 1").fetchone() is None:
            conn.execute("INSERT INTO weapon_reward_days (day, paid_at, players, gems) VALUES (?, ?, 0, 0)",
                         (due_day(now), time.time() if now is None else now))
        conn.commit()
    finally:
        conn.close()


def last_paid_day():
    conn = _connect()
    try:
        row = conn.execute("SELECT MAX(day) AS d FROM weapon_reward_days").fetchone()
        return row["d"] if row else None
    finally:
        conn.close()


def maybe_pay(now=None):
    """낮 12시가 지났는데 그날 몫을 아직 안 줬으면 준다. 준 결과(dict) 또는 None."""
    day = due_day(now)
    with _lock:
        last = last_paid_day()
        if last is not None and last >= day:
            return None
        return _pay(day, now)


def _pay(day, now=None):
    ranks = leaderboard.weapon_reward_ranks()  # {무기 id: [(아이디, 등수), ...]} — 지금 이 순간 새로 센 표
    per_user = {}
    for weapon_id, rows in ranks.items():
        for username, rank in rows:
            gems = reward_for(rank)
            if gems > 0:
                per_user.setdefault(username, []).append({"weapon": weapon_id, "rank": rank, "gems": gems})
    paid_at = time.time() if now is None else now
    conn = _connect()
    try:
        conn.execute("BEGIN IMMEDIATE")
        # 다른 스레드 · 다른 프로세스가 그사이 줬다 — 두 번 주지 않는다.
        if conn.execute("SELECT 1 FROM weapon_reward_days WHERE day = ?", (day,)).fetchone():
            conn.rollback()
            return None
        bots = {row["username"] for row in conn.execute("SELECT username FROM accounts WHERE is_bot = 1")}
        players = 0
        total_gems = 0
        for username, items in per_user.items():
            if username in bots:
                continue
            row = conn.execute("SELECT data FROM profiles WHERE username = ?", (username,)).fetchone()
            if not row:
                continue
            try:
                data = json.loads(row["data"])
            except (json.JSONDecodeError, TypeError):
                continue
            total = sum(item["gems"] for item in items)
            data["gemGrants"] = currency.clamp(int(currency.parse_amount(data.get("gemGrants", 0) or 0) or 0) + total)
            conn.execute("UPDATE profiles SET data = ? WHERE username = ?", (json.dumps(data), username))
            items.sort(key=lambda item: (-item["gems"], item["rank"], item["weapon"]))
            notices.add(conn, username, "weaponReward", {"day": day, "total": total, "items": items[:40]}, paid_at)
            players += 1
            total_gems += total
        conn.execute("INSERT INTO weapon_reward_days (day, paid_at, players, gems) VALUES (?, ?, ?, ?)",
                     (day, paid_at, players, total_gems))
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()
    print(f"[무기 리더보드 보상] {day} 낮 12시 몫 — {players}명에게 보석 {total_gems}개", flush=True)
    return {"day": day, "players": players, "gems": total_gems}


def run_scheduler():
    """server.py가 띄우는 스레드 — CHECK_EVERY_SEC마다 낮 12시가 지났는지 본다."""
    while True:
        try:
            maybe_pay()
        except Exception as err:  # 한 번 실패해도 서버 전체가 죽으면 안 된다 — 다음 주기에 다시
            print(f"[무기 리더보드 보상] 지급 실패: {err}", flush=True)
        time.sleep(CHECK_EVERY_SEC)


def info(now=None):
    """화면이 적는 값 — 다음 지급 시각(밀리초)과 보상 표."""
    return {
        "nextPayAt": int(next_pay_at(now) * 1000),
        "hourKst": PAY_HOUR_KST,
        "table": [{"upto": upto, "gems": gems} for upto, gems in REWARD_TABLE],
    }
