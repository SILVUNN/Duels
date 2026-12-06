"""관리자 페이지(`/admin`) 기능 — 접속자 현황 집계, 전체 공지, 서버 일시정지 상태.

server.py가 /api/admin/*, /api/heartbeat, /api/announcement, /api/server-status 요청을
여기로 위임한다(polls.py/leaderboard.py와 같은 "파일 하나가 역할 하나" 구조). 관리자
판정(ADMIN_USERNAME 비교) 자체는 server.py의 require_admin()이 맡는다 — 이 모듈은 그
결과(username)를 그대로 받아서 쓸 뿐 권한을 다시 검사하지 않는다.

일시정지로 실제 연결을 끊는 건 여기가 아니라 match.py가 한다. match.py가 이미
is_paused()를 쓰려고 이 모듈을 가져다 쓰므로, 반대로 이 모듈이 match.py를 가져다 쓰면
순환 참조가 생긴다 — 그래서 server.py가 set_paused() 다음에 match.broadcast_pause()를
직접 이어서 부르는 방식으로 두 모듈을 연결했다(server.py의 handle_admin_pause 참고).
"""

import json
import sqlite3
import threading
import time
from datetime import datetime, timezone
from pathlib import Path
from zoneinfo import ZoneInfo

# "시간당 평균 동접자 수"는 하루 경계처럼 자정 기준으로 쪼개는 값은 아니지만, 다른 KST
# 기준 값들(일일 퀘스트 등)과 표시가 어긋나지 않도록 시간 구간도 한국 표준시로 자른다.
KST = ZoneInfo("Asia/Seoul")

_db_path = None
_pause_path = None

# 접속자 현황판(하트비트) — 메모리에만 둔다. match.py의 대기열/방(_waiting/_rooms)과 같은
# 신뢰 모델로, 서버가 재시작되면 리셋돼도 상관없는 "지금 이 순간" 지표다. 메뉴/상점처럼
# 소켓 연결이 없는 화면에 머무는 로그인 유저는 match.online_count()에 안 잡히므로,
# 클라이언트가 20초마다 /api/heartbeat를 불러 여기 적립한다(src/main.js의
# sendHeartbeatIfLoggedIn).
ONLINE_THRESHOLD_SEC = 60
_heartbeat_lock = threading.Lock()
_last_seen = {}  # username -> time.time()

# 서버 일시정지 — pause_state.json에 영속화해 서버를 재시작해도 유지된다(release_state.json과
# 같은 선례, 3. 서버/.gitignore에 커밋하지 않도록 추가해 둔다). 메모리 캐시를 따로 두는
# 이유는 모든 /api/* 요청·/ws 연결마다 파일을 다시 읽는 게 낭비이기 때문이다 — set_paused()를
# 부를 때만 다시 쓴다.
_pause_lock = threading.Lock()
_pause_cache = {"paused": False, "message": "", "since": None, "by": None}

MAX_ANNOUNCEMENT_LEN = 300
MAX_BAN_REASON_LEN = 200
# "원하는 기간" 아무 값이나 받되, 오타로 숫자가 비정상적으로 커져 사실상 영구 차단이
# 되는 걸 막는 상한 — 1년(분 단위)이면 "임시 차단" 용도로 충분히 넉넉하다.
MAX_BAN_MINUTES = 365 * 24 * 60


def init(db_path, pause_path):
    global _db_path, _pause_path
    _db_path = db_path
    _pause_path = Path(pause_path)
    _load_pause_state()


def _get_db():
    conn = sqlite3.connect(str(_db_path))
    conn.row_factory = sqlite3.Row
    return conn


def _now_iso():
    return datetime.now(timezone.utc).isoformat()


# ── 서버 일시정지 ────────────────────────────────────────────────────
def _load_pause_state():
    global _pause_cache
    try:
        _pause_cache = json.loads(_pause_path.read_text(encoding="utf-8"))
    except (FileNotFoundError, json.JSONDecodeError, OSError):
        _pause_cache = {"paused": False, "message": "", "since": None, "by": None}


def is_paused():
    with _pause_lock:
        return bool(_pause_cache.get("paused"))


def pause_state():
    with _pause_lock:
        return dict(_pause_cache)


def set_paused(paused, message, by):
    global _pause_cache
    with _pause_lock:
        _pause_cache = {
            "paused": bool(paused),
            "message": (message or "").strip(),
            "since": time.time() * 1000 if paused else None,
            "by": by,
        }
        _pause_path.write_text(json.dumps(_pause_cache, ensure_ascii=False), encoding="utf-8")
        return dict(_pause_cache)


# ── 점검 예고(배포 전 대기 — 4. 배포/README.md "배포") ────────────────────────
# 켜면 새 매치를 막고(match.py — 대기열 · 대전 방도 비운다) 게임 화면 위쪽에 "곧 점검"이 뜬다. 진행 중인 매치는 끝까지 한다 —
# 다 끝나면(또는 정한 시간이 지나면) 배포 스크립트(4. 배포/deploy.sh)가 새 코드로 서버를 다시 띄운다. 파일에 남기지 않는다 —
# 서버가 다시 켜지면 점검은 끝난 것이다.
_maintenance_lock = threading.Lock()
_maintenance = None  # {"startedAt": ms, "deadline": ms, "message": str, "by": 아이디} 또는 None
MAINTENANCE_MAX_MINUTES = 60


def start_maintenance(minutes, message, by, deadline_ms=None):
    """deadline_ms를 주면 그 시각까지(점검 예약이 시작 시각에 맞춰 건다), 아니면 지금부터 minutes분."""
    global _maintenance
    now = time.time() * 1000
    if deadline_ms is None:
        minutes = max(1.0, min(float(MAINTENANCE_MAX_MINUTES), float(minutes)))
        deadline_ms = now + minutes * 60 * 1000
    with _maintenance_lock:
        _maintenance = {"startedAt": now, "deadline": float(deadline_ms),
                        "message": (message or "").strip()[:200], "by": by}
        return dict(_maintenance)


def cancel_maintenance():
    global _maintenance
    with _maintenance_lock:
        _maintenance = None


def maintenance_state():
    with _maintenance_lock:
        return dict(_maintenance) if _maintenance else None


# ── 점검 예약 ──────────────────────────────────────────────────────────────
# 시작 시각 · 점검 시간을 정해 두면 서버가 알아서 진행한다(server.py의 maintenance_tick): 예약한 때부터 게임 메뉴에 "점검 예정"이
# 뜨고 → 시작 SCHEDULE_DRAIN_LEAD_MIN분 전에 점검 예고(새 매치 막기)가 걸리고 → 시작 시각에 서버 일시정지(점검 화면) → 끝나는
# 시각에 일시정지를 푼다. 점검 중에 서버를 다시 켜도(배포) 이어지도록 파일(DATA_DIR)에 남긴다.
SCHEDULE_DRAIN_LEAD_MIN = 10
SCHEDULE_MIN_MINUTES = 5
SCHEDULE_MAX_MINUTES = 12 * 60
SCHEDULE_MAX_AHEAD_DAYS = 30
_schedule_lock = threading.Lock()


def _schedule_path():
    return _pause_path.with_name("maintenance_schedule.json")


def schedule_state():
    """{"startAt", "endAt"(ms), "message", "by", "drainStarted", "started"} 또는 None."""
    with _schedule_lock:
        try:
            state = json.loads(_schedule_path().read_text(encoding="utf-8"))
        except (FileNotFoundError, json.JSONDecodeError, OSError):
            return None
        return state if isinstance(state, dict) and "startAt" in state and "endAt" in state else None


def _write_schedule(state):
    path = _schedule_path()
    if state is None:
        try:
            path.unlink()
        except FileNotFoundError:
            pass
        return
    path.write_text(json.dumps(state, ensure_ascii=False), encoding="utf-8")


def schedule_maintenance(start_ms, minutes, message, by):
    """(상태, 오류 문구)."""
    now = time.time() * 1000
    if not isinstance(start_ms, (int, float)) or isinstance(start_ms, bool):
        return None, "시작 시각을 골라 주세요."
    if not isinstance(minutes, (int, float)) or isinstance(minutes, bool):
        return None, "점검 시간(분)을 숫자로 넣어 주세요."
    if start_ms < now + 60 * 1000:
        return None, "시작 시각은 지금부터 1분 뒤 이후여야 합니다."
    if start_ms > now + SCHEDULE_MAX_AHEAD_DAYS * 24 * 3600 * 1000:
        return None, f"{SCHEDULE_MAX_AHEAD_DAYS}일 안으로만 예약할 수 있습니다."
    if not SCHEDULE_MIN_MINUTES <= minutes <= SCHEDULE_MAX_MINUTES:
        return None, f"점검 시간은 {SCHEDULE_MIN_MINUTES}분 ~ {SCHEDULE_MAX_MINUTES // 60}시간입니다."
    state = {"startAt": float(start_ms), "endAt": float(start_ms) + float(minutes) * 60 * 1000,
             "message": (message or "").strip()[:200], "by": by, "createdAt": now,
             "drainStarted": False, "started": False}
    with _schedule_lock:
        _write_schedule(state)
    return dict(state), None


def update_schedule(**changes):
    with _schedule_lock:
        try:
            state = json.loads(_schedule_path().read_text(encoding="utf-8"))
        except (FileNotFoundError, json.JSONDecodeError, OSError):
            return None
        state.update(changes)
        _write_schedule(state)
        return dict(state)


def cancel_schedule():
    with _schedule_lock:
        _write_schedule(None)


# ── 접속자 현황(하트비트) ──────────────────────────────────────────────
def touch(username):
    with _heartbeat_lock:
        _last_seen[username] = time.time()


def rename_seen(old, new):
    """이름 바꾸기 — 메뉴에 있다는 기록을 새 이름으로 옮긴다(바꾼 직후에도 친구 목록에 "접속 중"으로 보이게)."""
    with _heartbeat_lock:
        if old in _last_seen:
            _last_seen[new] = _last_seen.pop(old)


def online_usernames():
    cutoff = time.time() - ONLINE_THRESHOLD_SEC
    with _heartbeat_lock:
        return {u for u, t in _last_seen.items() if t >= cutoff}


# ── 전체 공지 ─────────────────────────────────────────────────────────
def create_announcement(username, message):
    message = (message or "").strip()
    if not message:
        return None, "공지 내용을 입력해 주세요."
    if len(message) > MAX_ANNOUNCEMENT_LEN:
        return None, f"공지는 {MAX_ANNOUNCEMENT_LEN}자 이내로 입력해 주세요."
    conn = _get_db()
    try:
        # 한 번에 하나만 "현재 공지"로 보여준다 — 여러 개를 동시에 띄우면 어느 게 최신인지
        # 헷갈린다(사용자 확정 없음, 설계 결정). 과거 공지는 지우지 않고 active만 끈다 —
        # 관리자 화면의 이력 목록에서 계속 보인다.
        conn.execute("UPDATE announcements SET active = 0 WHERE active = 1")
        now = _now_iso()
        cur = conn.execute(
            "INSERT INTO announcements (message, created_at, created_by, active) VALUES (?, ?, ?, 1)",
            (message, now, username),
        )
        conn.commit()
        return {"id": cur.lastrowid, "message": message, "createdAt": now, "createdBy": username}, None
    finally:
        conn.close()


def clear_announcement():
    conn = _get_db()
    try:
        conn.execute("UPDATE announcements SET active = 0 WHERE active = 1")
        conn.commit()
    finally:
        conn.close()


def active_announcement():
    conn = _get_db()
    try:
        row = conn.execute(
            "SELECT id, message, created_at, created_by FROM announcements WHERE active = 1 ORDER BY id DESC LIMIT 1"
        ).fetchone()
    finally:
        conn.close()
    if not row:
        return None
    return {"id": row["id"], "message": row["message"], "createdAt": row["created_at"], "createdBy": row["created_by"]}


def list_announcements(limit=20):
    conn = _get_db()
    try:
        rows = conn.execute(
            "SELECT id, message, created_at, created_by, active FROM announcements ORDER BY id DESC LIMIT ?",
            (limit,),
        ).fetchall()
    finally:
        conn.close()
    return [
        {
            "id": r["id"], "message": r["message"], "createdAt": r["created_at"],
            "createdBy": r["created_by"], "active": bool(r["active"]),
        }
        for r in rows
    ]


# ── 플레이어 차단(기간제) ───────────────────────────────────────────────
# "강제 로그아웃"(server.py의 handle_admin_kick)과는 다르다 — 강제 로그아웃은 그 순간
# 접속만 끊고 바로 다시 로그인할 수 있지만, 여기는 끊은 뒤 지정한 기간 동안 로그인 자체를
# 막는다(사용자 요청 — "플레이어를 원하는 기간동안 차단할수 있는 기능"). 차단 여부는
# server.py의 handle_login/require_auth가 매 요청마다 이 모듈에 물어서 판단한다 —
# 세션 테이블과 달리 DB에 영속화해 서버가 재시작돼도 차단이 풀리지 않는다.
def ban_user(username, duration_minutes, reason, by):
    if not isinstance(username, str) or not username:
        return None, "아이디를 입력해 주세요."
    try:
        duration_minutes = float(duration_minutes)
    except (TypeError, ValueError):
        return None, "기간을 올바르게 입력해 주세요."
    if duration_minutes <= 0:
        return None, "기간은 0보다 커야 합니다."
    if duration_minutes > MAX_BAN_MINUTES:
        return None, "기간이 너무 깁니다(최대 1년)."
    reason = (reason or "").strip()
    if len(reason) > MAX_BAN_REASON_LEN:
        return None, f"사유는 {MAX_BAN_REASON_LEN}자 이내로 입력해 주세요."
    until_ms = time.time() * 1000 + duration_minutes * 60_000
    conn = _get_db()
    try:
        # username이 PK라 같은 계정을 다시 차단하면(기간 연장 등) 그냥 덮어쓴다.
        conn.execute(
            "INSERT OR REPLACE INTO bans (username, until_ms, reason, banned_by, created_at) "
            "VALUES (?, ?, ?, ?, ?)",
            (username, until_ms, reason, by, _now_iso()),
        )
        conn.commit()
    finally:
        conn.close()
    return {"username": username, "untilMs": until_ms, "reason": reason, "bannedBy": by}, None


def unban_user(username):
    conn = _get_db()
    try:
        conn.execute("DELETE FROM bans WHERE username = ?", (username,))
        conn.commit()
    finally:
        conn.close()


# 로그인/매 요청마다 부른다 — 기간이 지났으면(지금 시각이 until_ms를 넘겼으면) 차단이
# 아니라 None을 돌려준다. 행을 지우지는 않는다 — list_active_bans()가 만료된 행은
# 알아서 걸러낸다(사용자 확정 없음, 설계 결정 — 지워도 되지만 굳이 매 요청마다 쓰기를
# 늘릴 이유가 없다).
def active_ban(username):
    conn = _get_db()
    try:
        row = conn.execute("SELECT * FROM bans WHERE username = ?", (username,)).fetchone()
    finally:
        conn.close()
    if not row or row["until_ms"] <= time.time() * 1000:
        return None
    return {
        "username": row["username"], "untilMs": row["until_ms"],
        "reason": row["reason"], "bannedBy": row["banned_by"],
    }


def list_active_bans():
    now = time.time() * 1000
    conn = _get_db()
    try:
        rows = conn.execute(
            "SELECT * FROM bans WHERE until_ms > ? ORDER BY until_ms ASC", (now,)
        ).fetchall()
    finally:
        conn.close()
    return [
        {
            "username": r["username"], "untilMs": r["until_ms"], "reason": r["reason"],
            "bannedBy": r["banned_by"], "createdAt": r["created_at"],
        }
        for r in rows
    ]


# 지금 차단 중인 아이디 집합만 — list_active_bans()보다 가볍다. leaderboard.py가 차단된
# 계정을 리더보드에서 빼는 데 쓴다(사용자 요청 — "차단된 계정은 리더보드에 풀릴때가지
# 안뜨게").
def banned_usernames():
    now = time.time() * 1000
    conn = _get_db()
    try:
        rows = conn.execute("SELECT username FROM bans WHERE until_ms > ?", (now,)).fetchall()
    finally:
        conn.close()
    return {r["username"] for r in rows}


# ── 시간당 평균 동접자 수(사용자 요청) ───────────────────────────────────
# server.py의 백그라운드 스레드(_run_online_sampler)가 ONLINE_SAMPLE_INTERVAL_SEC마다
# "지금 접속자 수"를 재서 record_online_sample()로 넘긴다. 매 샘플을 다 저장하지 않고
# 시간(한국 표준시 기준) 단위로 합계·횟수만 누적해 두는 이유는, 나중에 평균(합계/횟수)만
# 보여주면 되고 샘플 하나하나를 DB에 쌓으면 테이블이 끝없이 커지기 때문이다.
def _hour_key(ts=None):
    ts = ts if ts is not None else time.time()
    return datetime.fromtimestamp(ts, KST).strftime("%Y-%m-%d %H:00")


def record_online_sample(count):
    hour_key = _hour_key()
    conn = _get_db()
    try:
        conn.execute(
            "INSERT OR IGNORE INTO hourly_stats (hour_key, sample_sum, sample_count) VALUES (?, 0, 0)",
            (hour_key,),
        )
        conn.execute(
            "UPDATE hourly_stats SET sample_sum = sample_sum + ?, sample_count = sample_count + 1 "
            "WHERE hour_key = ?",
            (count, hour_key),
        )
        conn.commit()
    finally:
        conn.close()


# ── 무기별 사용 통계 (관리자 페이지 "총" 탭, 사용자 요청) ──────────────────
# 라운드가 끝날 때마다 클라이언트가 그 라운드에서 무기별로 입힌 피해와 들고 있던 시간을
# 보고한다. 동접자 통계(hourly_stats)와 같은 "시간 버킷" 방식으로 누적해서, 24시간/3일/
# 7일/1달 같은 구간 합계를 hour_key 문자열 비교 하나로 구한다.
#
# entries: [{"weaponId": "sniper", "damage": 240, "heldMs": 31200}, ...]
# 한 라운드에 한 무기가 한 번만 들어온다(클라이언트가 라운드 단위로 합쳐 보낸다) —
# 그래서 rounds는 들어온 항목마다 1씩 올리면 "그 무기가 쓰인 라운드 수"가 된다.
def record_weapon_round(entries):
    hour_key = _hour_key()
    rows = []
    for entry in entries if isinstance(entries, list) else []:
        if not isinstance(entry, dict):
            continue
        weapon_id = entry.get("weaponId")
        if not isinstance(weapon_id, str) or not weapon_id or len(weapon_id) > 40:
            continue
        try:
            damage = max(0.0, float(entry.get("damage", 0)))
            held_ms = max(0, int(entry.get("heldMs", 0)))
        except (TypeError, ValueError):
            continue
        # 한 라운드는 길어야 1분이다(0. 설계/2. 게임 시스템.md) — 말도 안 되는 값이
        # 들어와 평균을 망가뜨리지 않게 상한만 둔다(치트 방지가 아니라 오염 방지).
        if held_ms > 10 * 60 * 1000 or damage > 100000:
            continue
        rows.append((weapon_id, damage, held_ms))
    if not rows:
        return
    conn = _get_db()
    try:
        for weapon_id, damage, held_ms in rows:
            conn.execute(
                "INSERT OR IGNORE INTO weapon_stats (hour_key, weapon_id) VALUES (?, ?)",
                (hour_key, weapon_id),
            )
            conn.execute(
                "UPDATE weapon_stats SET damage = damage + ?, held_ms = held_ms + ?, rounds = rounds + 1 "
                "WHERE hour_key = ? AND weapon_id = ?",
                (damage, held_ms, hour_key, weapon_id),
            )
        conn.commit()
    finally:
        conn.close()


# 최근 hours시간의 무기별 합계. rounds(쓰인 라운드 수)가 많은 순으로 돌려주므로 첫 줄이
# "제일 많이 쓰인 총"이다(사용자 요청). dps는 **그 무기를 들고 있던 시간 기준**이다 —
# 들고만 있고 안 쏜 시간도 포함되므로, "실제 교전에서 이 총이 초당 얼마나 피해를 내는가"로
# 읽어야 한다(이론상 최대 DPS가 아니다).
def weapon_totals(hours=24):
    cutoff = _hour_key(time.time() - hours * 3600)
    conn = _get_db()
    try:
        rows = conn.execute(
            "SELECT weapon_id, SUM(damage) AS damage, SUM(held_ms) AS held_ms, SUM(rounds) AS rounds "
            "FROM weapon_stats WHERE hour_key >= ? GROUP BY weapon_id",
            (cutoff,),
        ).fetchall()
    finally:
        conn.close()
    out = []
    for r in rows:
        held_s = (r["held_ms"] or 0) / 1000
        out.append({
            "weaponId": r["weapon_id"],
            "damage": round(r["damage"] or 0, 1),
            "heldSeconds": round(held_s, 1),
            "rounds": r["rounds"] or 0,
            "dps": round((r["damage"] or 0) / held_s, 1) if held_s >= 1 else 0,
        })
    out.sort(key=lambda w: (-w["rounds"], -w["damage"], w["weaponId"]))
    return out


# 최근 hours시간(지금 진행 중인, 아직 다 안 채워진 시간 포함)의 평균 동접자 수를 오래된
# 시간부터 순서대로 돌려준다 — 관리자 페이지가 막대 그래프로 그린다(admin.js의
# renderHourlyStats).
def hourly_averages(hours=24):
    conn = _get_db()
    try:
        rows = conn.execute(
            "SELECT hour_key, sample_sum, sample_count FROM hourly_stats ORDER BY hour_key DESC LIMIT ?",
            (hours,),
        ).fetchall()
    finally:
        conn.close()
    result = [
        {
            "hourKey": r["hour_key"],
            "average": round(r["sample_sum"] / r["sample_count"], 1) if r["sample_count"] else 0,
            "sampleCount": r["sample_count"],
        }
        for r in rows
    ]
    result.reverse()
    return result
