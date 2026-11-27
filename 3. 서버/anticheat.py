"""안티치트 — 0. 설계/10. 안티치트.md의 사용자 확정 규칙.

**이 파일이 하는 일은 차단이 아니라 탐지다.** 이 게임은 클라이언트가 계산하고 서버는
저장·중계만 하는 구조라(2. 개발/3. 서버 기술 선택.md "신뢰 모델"), 브라우저에서 자기 쪽
값을 바꾸는 것 자체를 막을 방법이 없다. 그래서 여기서는 **사람이 낼 수 없는 값**을 잡아
거부하고, 기록하고, 관리자에게 알린다.

설계 원칙 두 가지가 코드 전체를 지배한다:

1. **거짓 양성이 거짓 음성보다 나쁘다.** 모든 기준은 "잘하는 사람"이 아니라 "사람이 절대
   못 하는 값"에 둔다. 기준에 걸리는 멀쩡한 플레이어가 있다면 기준이 틀린 것이다.
2. **거부해도 안전한 것만 거부한다.** 매치 중 메시지(이동·피격)는 하나 버려도 그 프레임만
   손해다. 반면 프로필 저장은 그 사람의 모든 진행 상황이라, 판단이 틀렸을 때 막으면
   레벨·보석·무기가 사라진다 — 그래서 프로필 쪽은 **기록만** 한다.

자동 영구 차단도 하지 않는다. 점수가 쌓이면 랭크전만 막고, 최종 차단은 관리자가 사람 눈으로
보고 기존 차단 기능으로 한다.
"""

import json
import sqlite3
import time

import balance

# ── 값 상한 (0. 설계/10. 안티치트.md "값 검증") ──────────────────────────────
# 1. 게임/src/config.js의 CHARACTER.moveSpeed(100) × moveSpeedScale(0.28) = 28 units/sec가 평소 속도다.
# 정상 최고 속도는 칼(+15)을 들고 워혼(+55) 효과 중에 슬라이딩(1.8배)할 때의 85.68다 — 상한은 그 위로 잡는다.
# (워혼이 +65였을 때는 90.72였다. 워혼을 다시 올리더라도 95.2를 넘기 전까지는 상한을 그대로 둬도 된다.)
# 예전 1.6배(44.8)는 슬라이딩 첫 순간(50)보다 낮아서, 정상 슬라이딩 한 번에 과속 신호가 2번 쌓였다.
MAX_SPEED = 28.0 * 3.4
# 로켓 점프는 예외다 — 1. 게임/src/config.js의 rpg.selfPushMax(95)만큼 빨라지므로, 폭발 직후
# BLAST_WINDOW_MS 동안만 상한을 그만큼 올린다. 로켓은 최대 4.5초 날아가므로, 그 안에 RPG를 든 적이
# 있는 사람의 신고만 받는다(RPG_HELD_WINDOW_MS) — 터지기 전에 다른 무기로 바꿔도 잡히지 않는다.
# 낫 대쉬도 같은 길로 간다 — 첫 순간 속도가 세기(지금 135, 그때 110)와 같아서, 예전엔 정상 대쉬 한 번에 보고 2개가 거부되고
# 과속 신호가 2번(50점) 쌓였다. 3번이면 랭크전 차단선(120점)을 넘었다.
BLAST_SPEED_BONUS = 95.0
BLAST_WINDOW_MS = 1600
RPG_HELD_WINDOW_MS = 6000
BOOST_WEAPONS = ("rpg", "scythe")  # 빠른 이동을 신고할 수 있는 무기
# 한 보고 간격에 이만큼 넘게 뛰면 순간이동이다(정상 보고 간격은 50ms 안팎).
MAX_JUMP_DISTANCE = 40.0
# 한 사람이 1초에 입힐 수 있는 피해 총량의 상한 — 가장 센 조합보다 넉넉히 위.
MAX_DAMAGE_PER_SECOND = 600.0
# 한 방 최대 — 칼 뒤치기 · 스나이퍼 헤드샷 200, 최대 체력 200이라 400이면 충분히 넉넉하다.
MAX_SINGLE_DAMAGE = 400.0
# 1초에 보낼 수 있는 피격 메시지 수 — 미니건 연사 + 산탄 알갱이를 다 합쳐도 그 안이다.
MAX_HITS_PER_SECOND = 30

# 프로필 쪽(기록만 한다)
MAX_CURRENCY_GAIN_PER_SAVE = 2000
# 한 번 저장에 랭크 포인트가 이만큼 움직이면 기록한다. 정상 최대치보다 넉넉히 위여야
# 한다 — 정상 승리가 여기에 닿으면 선량한 사용자에게 의심 점수가 쌓인다.
# 정상 최대는 브론즈가 6티어 위 상대를 완승했을 때로, 범위 최대 +50 + 랭크 보너스 +10 +
# 성과 +10 = **+70**이다(1. 게임/src/ranks.js의 computeRankDelta — 범위 점수는 범위 안에서
# 무작위라 최대값으로 잡는다). 처음엔 60이었는데 성과 점수가 들어오면서 정상치가 그 위로
# 올라가 80으로 올렸다. 그 뒤 프로 점수 레귤레이션(0. 설계/4. 랭크 시스템.md)이 생기며 높은 프로는
# 한 판에 **최대 1000점**까지 잃게 됐다(사용자 확정, 2026-11 — 100점 → 200점 → "한번에 떨어질수 있는 최대 점수: 1000점") —
# 그래서 1000을 넘을 때만(1001 이상) 기록한다.
MAX_RANK_POINT_DELTA_PER_SAVE = 1001

# ── 의심 점수 (0. 설계/10. 안티치트.md "통계 탐지") ───────────────────────────
SIGNAL_WEIGHTS = {
    "accuracy": 40,       # 20발 이상에서 명중률 98% 이상
    "headshot": 35,       # 10킬 이상에서 헤드샷 90% 이상
    "reaction": 45,       # 적이 보인 뒤 80ms 안에 명중이 3회 이상
    "damage": 30,         # 거부된 과도한 피해
    "speed": 25,          # 거부된 과속·순간이동
    "fire_rate": 30,      # 거부된 과도한 연사
    "currency": 20,       # 프로필에서 재화가 비정상적으로 늘었다
    "rank_points": 20,    # 프로필에서 랭크 포인트가 비정상적으로 움직였다
}

WARN_SCORE = 50       # 관리자 페이지에 노란 경고
BLOCK_SCORE = 120     # 랭크전 차단 + 빨간 경고
BAN_SUGGEST_SCORE = 200  # 차단 추천 표시

# 멀쩡히 플레이하면 하루 10점씩 깎인다 — 한 번 걸린 게 평생 낙인이 되지 않게.
DECAY_PER_DAY = 10
DAY_MS = 24 * 60 * 60 * 1000

_db_path = None

# 초당 비율을 보려면 최근 기록이 필요하다 — DB까지 갈 일이 아니라 메모리에 둔다
# (서버가 재시작되면 비어도 괜찮다, 비율 검사는 "지금 1초" 얘기다).
_recent_hits = {}   # username -> [(timestamp, damage), ...]
_last_state = {}    # username -> (timestamp, x, y, z)
_last_respawn = {}  # username -> 마지막으로 리스폰을 받아 준 시각(ms)
_last_blast = {}    # username -> 마지막으로 로켓 점프를 받아 준 시각(ms)
_last_rpg = {}      # username -> 마지막으로 RPG를 들고 있던 시각(ms)
# 개발자 치트를 켠 계정(사용자 요청 — "개발자 계정은 관리자 페이지에서 치트 활성화하면, 플라이, 에임, 벽뚫 쓸수 있게. (단, 안티치트에는
# 안걸림)") — 관리자 계정만 들어오고(server.py의 handle_admin_set_cheats · 켤 때 프로필에서 다시 읽는다), 들어 있는 동안은 어떤 검사도
# 하지 않는다: 위치 · 피격은 그대로 중계하고, 신호 · 통계 · 프로필 변화도 기록하지 않는다.
_cheat_exempt = set()


def set_cheat_exempt(username, on):
    if on:
        _cheat_exempt.add(username)
    else:
        _cheat_exempt.discard(username)


def is_cheat_exempt(username):
    return username in _cheat_exempt

# 리스폰(라운드 시작 때 스폰 자리로 돌아감)은 수십 미터 순간이동이라 그대로 두면 매 라운드
# "순간이동"으로 잡힌다. 클라이언트가 리스폰 번호를 바꿔 보내면 다음 보고 한 번은 거리 검사를
# 건너뛴다 — 다만 라운드는 짧아도 정산 3초 + 카운트다운 10초라, 그보다 자주 오는 "리스폰"은
# 받아 주지 않는다(순간이동 치트가 이 길로 새지 않게).
RESPAWN_MIN_GAP_MS = 8000


def note_respawn(username, now_ms=None):
    """리스폰을 알렸다 — 받아 줬으면 True(다음 위치 보고 하나는 거리 검사를 건너뛴다)."""
    if now_ms is None:
        now_ms = _now_ms()
    last = _last_respawn.get(username)
    if last is not None and now_ms - last < RESPAWN_MIN_GAP_MS:
        return False
    _last_respawn[username] = now_ms
    _last_state.pop(username, None)
    return True


def note_weapon(username, weapon, now_ms=None):
    """위치 보고에 실린 무기를 기록한다 — note_blast가 RPG·낫을 쓴 사람인지 볼 때 쓴다."""
    if weapon in BOOST_WEAPONS:
        _last_rpg[username] = _now_ms() if now_ms is None else now_ms


def note_blast(username, now_ms=None):
    """로켓 점프나 낫 대쉬를 알렸다 — 받아 줬으면 True(잠시 속도 상한이 올라간다)."""
    if now_ms is None:
        now_ms = _now_ms()
    held = _last_rpg.get(username)
    if held is None or now_ms - held > RPG_HELD_WINDOW_MS:
        return False
    _last_blast[username] = now_ms
    return True


def init(db_path):
    global _db_path
    _db_path = db_path
    conn = _get_db()
    try:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS anticheat_flags (
                username TEXT PRIMARY KEY,
                score REAL NOT NULL DEFAULT 0,
                signals TEXT NOT NULL DEFAULT '{}',
                updated_at REAL NOT NULL DEFAULT 0,
                last_decay_at REAL NOT NULL DEFAULT 0
            )
            """
        )
        conn.commit()
    finally:
        conn.close()


def _get_db():
    conn = sqlite3.connect(_db_path)
    conn.row_factory = sqlite3.Row
    return conn


def _now_ms():
    return time.time() * 1000


# ── 의심 점수 쌓기/깎기 ──────────────────────────────────────────────────────
def record_signal(username, kind, count=1):
    """신호 하나를 기록하고 의심 점수를 올린다. 올라간 뒤 총점을 돌려준다.

    같은 종류가 여러 번이면 count로 넘긴다 — 한 매치에서 10번 과속한 것과 1번 과속한 것은
    다르게 봐야 하지만, 한 번에 다 더하면 과하다. 그래서 **제곱근**으로 눌러 담는다:
    10번이 1번의 10배가 아니라 약 3배가 된다.
    """
    if _db_path is None or not username or username in _cheat_exempt:
        return 0.0
    weight = SIGNAL_WEIGHTS.get(kind)
    if weight is None:
        return 0.0
    gain = weight * (max(1, count) ** 0.5)
    conn = _get_db()
    try:
        conn.execute("BEGIN IMMEDIATE")
        row = conn.execute(
            "SELECT score, signals, last_decay_at FROM anticheat_flags WHERE username = ?",
            (username,),
        ).fetchone()
        now = _now_ms()
        if row is None:
            score, signals, last_decay = 0.0, {}, now
        else:
            score = float(row["score"])
            try:
                signals = json.loads(row["signals"])
            except (json.JSONDecodeError, TypeError):
                signals = {}
            last_decay = float(row["last_decay_at"] or now)
            score, last_decay = _decayed(score, last_decay, now)
        signals[kind] = int(signals.get(kind, 0)) + max(1, count)
        score += gain
        conn.execute(
            """
            INSERT INTO anticheat_flags (username, score, signals, updated_at, last_decay_at)
            VALUES (?, ?, ?, ?, ?)
            ON CONFLICT(username) DO UPDATE SET
                score = excluded.score, signals = excluded.signals,
                updated_at = excluded.updated_at, last_decay_at = excluded.last_decay_at
            """,
            (username, score, json.dumps(signals), now, last_decay),
        )
        conn.commit()
        return score
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def _decayed(score, last_decay_at, now):
    """지난 시간만큼 점수를 깎는다. (새 점수, 새 기준시각)을 돌려준다."""
    days = (now - last_decay_at) / DAY_MS
    if days < 1:
        return score, last_decay_at
    whole = int(days)
    return max(0.0, score - DECAY_PER_DAY * whole), last_decay_at + whole * DAY_MS


def get_score(username):
    """지금 의심 점수(깎임을 반영한 값). 기록이 없으면 0."""
    if _db_path is None or not username:
        return 0.0
    conn = _get_db()
    try:
        row = conn.execute(
            "SELECT score, last_decay_at FROM anticheat_flags WHERE username = ?", (username,)
        ).fetchone()
        if row is None:
            return 0.0
        score, _ = _decayed(float(row["score"]), float(row["last_decay_at"] or _now_ms()), _now_ms())
        return score
    finally:
        conn.close()


def is_ranked_blocked(username):
    """랭크전 참가를 막아야 하나 — 의심 점수가 BLOCK_SCORE 이상이면 막는다."""
    return get_score(username) >= BLOCK_SCORE


# ── 매치 중 값 검증 (거부해도 안전한 쪽) ─────────────────────────────────────
def check_state(username, x, y, z, now_ms=None):
    """위치 보고 하나를 검사한다. 받아들일 만하면 None, 아니면 거부 이유 문자열.

    거부하면 부르는 쪽(match.py)이 **그 보고를 중계하지 않는다** — 상대 화면에서 그 프레임만
    예전 위치에 머물고, 다음 정상 보고에서 따라잡는다.
    """
    if now_ms is None:
        now_ms = _now_ms()
    try:
        x, y, z = float(x), float(y), float(z)
    except (TypeError, ValueError):
        return "좌표가 숫자가 아님"
    if not all(abs(v) < 1e6 for v in (x, y, z)):
        return "좌표가 맵 범위를 완전히 벗어남"

    prev = _last_state.get(username)
    _last_state[username] = (now_ms, x, y, z)
    if prev is None or username in _cheat_exempt:
        return None
    pt, px, py, pz = prev
    dt = (now_ms - pt) / 1000.0
    if dt <= 0:
        return None
    distance = ((x - px) ** 2 + (z - pz) ** 2) ** 0.5  # 수평 거리만 — 낙하·점프는 정상이다
    if distance > MAX_JUMP_DISTANCE:
        return f"순간이동({distance:.1f}m)"
    # 아주 오랜만의 보고(탭 전환 등)는 속도로 보지 않는다 — dt가 커서 속도가 낮게 나오지만,
    # 반대로 dt가 아주 작을 때 속도가 터무니없이 커지는 쪽을 막아야 한다.
    if dt < 0.016:
        return None
    limit = MAX_SPEED
    blast = _last_blast.get(username)
    if blast is not None and now_ms - blast < BLAST_WINDOW_MS:
        limit += BLAST_SPEED_BONUS
    if distance / dt > limit:
        return f"과속({distance / dt:.0f} units/s)"
    return None


def check_hit(username, amount, now_ms=None):
    """피격 보고 하나를 검사한다. 받아들일 만하면 None, 아니면 거부 이유 문자열."""
    if username in _cheat_exempt:
        return None
    if now_ms is None:
        now_ms = _now_ms()
    try:
        amount = float(amount)
    except (TypeError, ValueError):
        return "피해량이 숫자가 아님"
    if amount < 0:
        return "피해량이 음수"
    # 관리자 밸런스 패치로 피해를 올리거나 딜레이를 줄였으면 한도도 그만큼 넓어진다(balance.py의 damage_caps).
    max_single, max_per_second, max_hits = balance.damage_caps(MAX_SINGLE_DAMAGE, MAX_DAMAGE_PER_SECOND, MAX_HITS_PER_SECOND)
    if amount > max_single:
        return f"한 방 피해 과다({amount:.0f})"

    window = _recent_hits.setdefault(username, [])
    cutoff = now_ms - 1000
    window[:] = [(t, d) for (t, d) in window if t >= cutoff]
    if len(window) >= max_hits:
        return f"초당 피격 과다({len(window) + 1}회)"
    total = sum(d for (_t, d) in window) + amount
    if total > max_per_second:
        return f"초당 피해 과다({total:.0f})"
    window.append((now_ms, amount))
    return None


def forget(username):
    """매치가 끝나거나 접속이 끊길 때 메모리 기록을 비운다(계정별 누적 점수는 DB에 남는다)."""
    _recent_hits.pop(username, None)
    _last_state.pop(username, None)
    _last_respawn.pop(username, None)
    _last_blast.pop(username, None)
    _last_rpg.pop(username, None)


# ── 프로필 값 검증 (기록만 한다) ─────────────────────────────────────────────
def inspect_profile_change(username, old, new):
    """프로필 저장 전후를 비교해 비정상적인 증가를 **기록만** 한다.

    절대 거부하지 않는다 — 저장을 막으면 판단이 틀렸을 때 그 사람의 진행 상황이 사라진다
    (파일 머리말의 원칙 2). 기록된 신호 종류 목록을 돌려준다.
    """
    if username in _cheat_exempt:
        return []
    if not isinstance(old, dict) or not isinstance(new, dict):
        return []
    found = []

    def num(d, key):
        try:
            return float(d.get(key, 0) or 0)
        except (TypeError, ValueError):
            return 0.0

    # 관리자 지급 · 시즌 보상을 받아 넣은 만큼(지급 누계 …Applied가 늘어난 만큼)은 정상 증가라 뺀다.
    granted = (num(new, "gemGrantsApplied") - num(old, "gemGrantsApplied")) - (num(new, "gemTakesApplied") - num(old, "gemTakesApplied")) \
        + (num(new, "coinGrantsApplied") - num(old, "coinGrantsApplied"))
    gain = (num(new, "gems") - num(old, "gems")) + (num(new, "coins") - num(old, "coins")) - granted
    if gain >= MAX_CURRENCY_GAIN_PER_SAVE:
        record_signal(username, "currency")
        found.append("currency")
    rp_delta = abs(num(new, "rankPoints") - num(old, "rankPoints"))
    if rp_delta >= MAX_RANK_POINT_DELTA_PER_SAVE:
        record_signal(username, "rank_points")
        found.append("rank_points")
    return found


# ── 매치 통계 (0. 설계/10. 안티치트.md "통계 탐지") ──────────────────────────
def inspect_match_stats(username, stats):
    """매치가 끝날 때 클라이언트가 보고한 통계를 본다. 기록된 신호 목록을 돌려준다.

    통계 자체도 클라이언트가 보낸 값이라 조작될 수 있다 — 하지만 **핵을 쓰면서 통계까지
    위조하는 것**은 한 단계 더 나아간 일이고, 조작한 통계가 "사람 같은" 값이면 그건 이미
    핵의 이득을 스스로 지운 셈이다. 공짜로 잡히는 것부터 잡는다.
    """
    if username in _cheat_exempt:
        return []
    if not isinstance(stats, dict):
        return []
    found = []

    def num(key):
        try:
            return float(stats.get(key, 0) or 0)
        except (TypeError, ValueError):
            return 0.0

    shots, hits = num("shots"), num("hits")
    if shots >= 20 and hits / shots >= 0.98:
        record_signal(username, "accuracy")
        found.append("accuracy")
    kills, headshots = num("kills"), num("headshotKills")
    if kills >= 10 and headshots / kills >= 0.9:
        record_signal(username, "headshot")
        found.append("headshot")
    if num("instantReactions") >= 3:
        record_signal(username, "reaction")
        found.append("reaction")
    return found


# ── 관리자 페이지 ────────────────────────────────────────────────────────────
def report(limit=50):
    """의심 점수가 쌓인 계정 목록 — 점수 내림차순. 관리자 페이지가 그대로 그린다."""
    if _db_path is None:
        return {"rows": [], "thresholds": _thresholds()}
    conn = _get_db()
    try:
        rows = conn.execute(
            "SELECT username, score, signals, updated_at, last_decay_at FROM anticheat_flags"
        ).fetchall()
    finally:
        conn.close()
    now = _now_ms()
    out = []
    for row in rows:
        score, _ = _decayed(float(row["score"]), float(row["last_decay_at"] or now), now)
        if score <= 0:
            continue
        try:
            signals = json.loads(row["signals"])
        except (json.JSONDecodeError, TypeError):
            signals = {}
        out.append({
            "username": row["username"],
            "score": round(score, 1),
            "signals": signals,
            "updatedAt": row["updated_at"],
            "level": ("ban" if score >= BAN_SUGGEST_SCORE
                      else "block" if score >= BLOCK_SCORE
                      else "warn" if score >= WARN_SCORE else "watch"),
        })
    out.sort(key=lambda r: -r["score"])
    return {"rows": out[:limit], "thresholds": _thresholds()}


def _thresholds():
    return {"warn": WARN_SCORE, "block": BLOCK_SCORE, "banSuggest": BAN_SUGGEST_SCORE}


def reset(username):
    """한 계정의 의심 기록을 지운다 — 거짓 양성을 되돌리는 길(관리자 전용)."""
    if _db_path is None or not username:
        return False
    conn = _get_db()
    try:
        conn.execute("DELETE FROM anticheat_flags WHERE username = ?", (username,))
        conn.commit()
        return True
    finally:
        conn.close()
