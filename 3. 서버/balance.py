"""무기 밸런스 패치 — 0. 설계/5. 아이템/총기류/0. 무기 개요.md "관리자 밸런스 패치".

사용자 요청: "관리자 페이지에서 wkjwjn 계정이 밸런스 패치 할수 있게. 각 총별로 재장전 대기 시간, 발의 수, 범위,
데미지(얼굴 및 몸통), 1발당의 딜레이 등등 ... 바꾸려면 정말로 바꾸시겠습니까? 가 뜨고, 실수 방지를 위해 확실합니까? 가
뜨면서 2차로 해야 인게임에 실제로 적용됨. 또한 전후에 있는 총 밸런스 패치내용은 패치노트 탭에서 밸런스라고 따로 안에 있음."

**무엇을 저장하나**: 패치 한 번 = 한 줄(balance_patches). 줄마다 바뀐 칸 목록(무기 · 칸 경로 · 전 값 · 후 값)을 JSON으로
든다. 지금 적용된 값(overrides)은 따로 저장하지 않고 패치를 처음부터 차례로 겹쳐 만든다 — 같은 칸을 여러 번 바꿔도 마지막
값이 남는다. 그래서 "지금 값"과 "패치 기록"이 서로 어긋날 수 없다.

**칸 경로**: 1. 게임/src/config.js의 무기 정의 안의 숫자 하나를 가리킨다 — "bodyDamage", "damageFalloff.bodyNear",
"chargeStages.2.body"처럼 점으로 잇는다(배열은 칸 번호). 게임(src/balance.js의 applyOverrides)이 같은 규칙으로 기본값 위에
덮어쓴다. 서버는 기본값을 모른다 — 전 값은 관리자 페이지가 보내 온 것을 그대로 기록한다(관리자만 보낼 수 있다).

**판정은 게임이 한다**: 피해 · 연사 · 재장전은 쏘는 쪽 게임이 계산한다(2. 개발/3. 서버 기술 선택.md). 서버는 값을 나눠 주고,
안티치트의 한도(anticheat.py의 한 방 · 초당 피해, 초당 피격 수)가 올린 값 때문에 정상 공격을 막지 않게 넓혀 주기만 한다
(damage_caps).
"""

import json
import math
import re
import sqlite3
import time

import weapon_prices

MAX_CHANGES_PER_PATCH = 200
MAX_NOTE = 200
MAX_VALUE = 100000  # 숫자 한 칸의 상한 — 실수로 0을 몇 개 더 붙여도 게임이 망가지지 않게
# 바꿀 수 없는 칸 — 숫자이지만 밸런스가 아니다(슬롯 · 가격은 서버의 다른 표와 묶여 있다, 모션 시간은 보이는 것뿐이다).
LOCKED_KEYS = {"slot", "price", "cashPriceWon", "throwWindup"}
_PATH_RE = re.compile(r"^[A-Za-z][A-Za-z0-9]{0,40}(\.[A-Za-z0-9]{1,40}){0,3}$")
# 피해 칸 — 경로의 마지막 이름이 이것이면 피해다(안티치트 한도를 넓힐 때 본다).
DAMAGE_KEYS = {
    "bodyDamage", "headDamage", "damage", "explosionDamage", "backstabDamage",
    "body", "head", "bodyNear", "bodyFar", "headNear", "headFar",
}
DELAY_KEYS = {"fireDelay", "burstFireDelay"}

_db_path = None
_cache = None  # (rev, patches, overrides, limits) — 패치가 들어오면 비운다


def init(db_path):
    global _db_path
    _db_path = db_path
    conn = _connect()
    try:
        conn.execute(
            """CREATE TABLE IF NOT EXISTS balance_patches (
                 id INTEGER PRIMARY KEY AUTOINCREMENT,
                 created_at INTEGER NOT NULL,
                 by_user TEXT NOT NULL,
                 note TEXT NOT NULL DEFAULT '',
                 changes TEXT NOT NULL,
                 limits TEXT NOT NULL DEFAULT '{}'
               )"""
        )
        conn.commit()
    finally:
        conn.close()


def _connect():
    conn = sqlite3.connect(_db_path)
    conn.row_factory = sqlite3.Row
    return conn


def _load():
    global _cache
    if _cache is not None:
        return _cache
    if _db_path is None:  # init 전(안티치트만 따로 시험할 때) — 패치가 없는 것과 같다
        return (0, [], {}, {})
    conn = _connect()
    try:
        rows = conn.execute("SELECT id, created_at, note, changes, limits FROM balance_patches ORDER BY id").fetchall()
    finally:
        conn.close()
    patches = []
    overrides = {}
    limits = {}
    for row in rows:
        try:
            changes = json.loads(row["changes"])
            limits = json.loads(row["limits"]) or limits  # 마지막 패치가 계산해 보낸 한도
        except ValueError:
            continue
        patches.append({"id": row["id"], "at": row["created_at"], "note": row["note"], "changes": changes})
        for c in changes:
            overrides.setdefault(c["weapon"], {})[c["path"]] = c["after"]
    rev = patches[-1]["id"] if patches else 0
    _cache = (rev, patches, overrides, limits)
    return _cache


def rev():
    """마지막 패치 번호 — 게임이 상태 조회(/api/server-status)로 이 값이 바뀐 걸 보고 새 값을 받아 간다."""
    return _load()[0]


def state():
    """GET /api/balance가 그대로 돌려주는 값 — 지금 적용된 값과, 패치 노트 "밸런스" 탭이 보여 줄 기록(최신이 앞)."""
    current_rev, patches, overrides, _limits = _load()
    return {"rev": current_rev, "overrides": overrides, "patches": list(reversed(patches))}


def _number(value):
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        return None
    value = float(value)
    if not math.isfinite(value) or value < 0 or value > MAX_VALUE:
        return None
    return int(value) if value.is_integer() else round(value, 4)


def _clean_limits(limits):
    """관리자 페이지가 패치를 적용한 무기 표 전체로 계산해 보낸 안티치트 한도 — 한 방 최대 피해 · 1초당 최대 피해 ·
    1초당 최대 피격 수. 숫자가 아니거나 터무니없으면 버린다."""
    out = {}
    if not isinstance(limits, dict):
        return out
    for key in ("single", "perSecond", "hitsPerSecond"):
        value = _number(limits.get(key))
        if value is not None and value > 0:
            out[key] = value
    return out


def apply_patch(changes, note, by_user, limits=None, now=None):
    """관리자 페이지가 두 번 확인받은 뒤 보낸 패치를 검사해 기록한다. (state, 오류)를 돌려준다."""
    global _cache
    if not isinstance(changes, list) or not changes:
        return None, "바꾼 값이 없습니다."
    if len(changes) > MAX_CHANGES_PER_PATCH:
        return None, f"한 번에 {MAX_CHANGES_PER_PATCH}칸까지만 바꿀 수 있습니다."
    clean = []
    seen = set()
    for c in changes:
        if not isinstance(c, dict):
            return None, "형식이 잘못됐습니다."
        weapon = c.get("weapon")
        path = c.get("path")
        if weapon not in weapon_prices.ALL_WEAPON_IDS:
            return None, f"없는 무기입니다: {weapon}"
        if not isinstance(path, str) or not _PATH_RE.match(path) or path.split(".")[0] in LOCKED_KEYS:
            return None, f"바꿀 수 없는 칸입니다: {path}"
        if (weapon, path) in seen:
            return None, f"같은 칸이 두 번 들어 있습니다: {weapon} {path}"
        seen.add((weapon, path))
        after = _number(c.get("after"))
        if after is None:
            return None, f"{weapon} {path}: 0 이상 {MAX_VALUE} 이하의 숫자만 넣을 수 있습니다."
        before = c.get("before")
        before = None if before is None else _number(before)
        if before == after:
            continue  # 안 바뀐 칸은 빼고 기록한다
        clean.append({"weapon": weapon, "path": path, "before": before, "after": after})
    if not clean:
        return None, "바뀐 값이 없습니다."
    note = note.strip()[:MAX_NOTE] if isinstance(note, str) else ""
    conn = _connect()
    try:
        conn.execute(
            "INSERT INTO balance_patches (created_at, by_user, note, changes, limits) VALUES (?, ?, ?, ?, ?)",
            (
                int((now if now is not None else time.time()) * 1000), by_user, note,
                json.dumps(clean, ensure_ascii=False), json.dumps(_clean_limits(limits)),
            ),
        )
        conn.commit()
    finally:
        conn.close()
    _cache = None
    return state(), None


def damage_caps(single_base, per_second_base, hits_base):
    """안티치트 한도를 지금 밸런스에 맞춰 넓힌다 — 올린 피해 · 줄인 딜레이 때문에 정상 공격이 막히지 않게.
    기본 한도보다 좁히지는 않는다(밸런스로 피해를 내려도 한도는 그대로다). 마지막 패치에 실려 온 한도(관리자 페이지가 무기 표
    전체로 계산한 값)에 여유 25%를 두고, 바뀐 칸만으로 어림한 값과 견줘 큰 쪽을 쓴다."""
    _rev, _patches, overrides, limits = _load()
    top_damage = 0.0
    min_delay = None
    for fields in overrides.values():
        for path, value in fields.items():
            key = path.split(".")[-1]
            if key in DAMAGE_KEYS:
                top_damage = max(top_damage, float(value))
            elif key in DELAY_KEYS and value > 0:
                min_delay = value if min_delay is None else min(min_delay, value)
    single = max(single_base, top_damage, limits.get("single", 0) * 1.25)
    per_second = max(per_second_base, single * 1.5, limits.get("perSecond", 0) * 1.25)
    hits = hits_base if min_delay is None else max(hits_base, math.ceil(3 / min_delay))
    hits = max(hits, math.ceil(limits.get("hitsPerSecond", 0) * 1.25))
    return single, per_second, hits
