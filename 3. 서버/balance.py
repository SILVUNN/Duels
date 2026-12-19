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

**다른 서버를 따라가기(follow)**: 사용자 요청 — "8080이랑 18080이랑 밸런스 연동이 안되면 어떡해", "18080을 8080에 맞춰". 서버마다
DB가 따로라 한 서버에서 한 패치가 다른 서버에는 없었다. 환경변수 DUELS_BALANCE_SOURCE에 원본 서버 주소를 주면 이 서버는 패치
기록을 직접 받지 않고, SYNC_SECONDS마다 원본의 기록(GET /api/balance/log)을 받아 **자기 기록을 원본과 똑같게** 만든다(번호까지 같다).
기록을 자기 DB에 그대로 두므로 원본이 꺼져 있어도 마지막으로 받은 값으로 돈다. 따라가는 서버에서는 패치를 받지 않는다(두 기록이
다시 갈라지지 않게) — 원본 서버의 관리자 페이지에서 한다.
"""

import json
import math
import re
import sqlite3
import threading
import time
import urllib.error
import urllib.request

import weapon_prices

MAX_CHANGES_PER_PATCH = 200
MAX_NOTE = 200
MAX_VALUE = 100000  # 숫자 한 칸의 상한 — 실수로 0을 몇 개 더 붙여도 게임이 망가지지 않게
# 바꿀 수 없는 칸 — 숫자이지만 밸런스가 아니다(슬롯 · 현금 가격은 서버의 다른 표와 묶여 있다, 모션 시간은 보이는 것뿐이다).
# 보석 가격(price)은 바꿀 수 있다(사용자 확정, 2026-12 — "이제부터는 관리자 페이지에서 밸런스에서 바꿀수 있다"). 서버도 그 값을 쓴다
# (weapon_prices.gem_price). 단 원래 보석 가격이 있는 무기만, 1 이상의 정수로만 — 0이 되면 게임이 공짜 기본 무기로 본다.
LOCKED_KEYS = {"slot", "cashPriceWon", "throwWindup"}
_PATH_RE = re.compile(r"^[A-Za-z][A-Za-z0-9]{0,40}(\.[A-Za-z0-9]{1,40}){0,3}$")
# 피해 칸 — 경로의 마지막 이름이 이것이면 피해다(안티치트 한도를 넓힐 때 본다).
DAMAGE_KEYS = {
    "bodyDamage", "headDamage", "damage", "explosionDamage", "backstabDamage",
    "body", "head", "bodyNear", "bodyFar", "headNear", "headFar",
}
DELAY_KEYS = {"fireDelay", "burstFireDelay"}

SYNC_SECONDS = 5  # 따라가는 서버가 원본의 기록을 확인하는 간격

_db_path = None
_cache = None  # (rev, patches, overrides, limits) — 패치가 들어오면 비운다
_source = None  # 따라가는 원본 서버 주소(DUELS_BALANCE_SOURCE) — 없으면 이 서버가 원본이다
_sync_lock = threading.Lock()


def init(db_path, source=None):
    global _db_path, _source
    _db_path = db_path
    _source = (source or "").strip().rstrip("/") or None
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


def weapon_value(weapon, path, default):
    """지금 적용된 무기 수치 하나 — 패치가 있으면 그 값, 없으면 default(1. 게임/src/config.js의 기본값). 서버가 피해량을 직접 정하는
    곳(match.py의 바늘)이 쓴다 — 관리자 페이지에서 바꾼 값이 게임과 서버에 같이 들어가게."""
    value = _load()[2].get(weapon, {}).get(path)
    return value if isinstance(value, (int, float)) and not isinstance(value, bool) else default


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
        if path == "price":
            if weapon not in weapon_prices.WEAPON_GEM_PRICES:
                return None, f"{weapon}: 보석 가격이 없는 무기(기본 무기 · 현금 전용)는 가격을 바꿀 수 없습니다."
            if after < 1 or after != int(after):
                return None, f"{weapon} 가격: 1 이상의 정수만 넣을 수 있습니다."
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


def following():
    """따라가는 원본 서버 주소 — 이 서버가 원본이면 None."""
    return _source


def log():
    """GET /api/balance/log — 패치 기록 전부(한도 · 패치한 사람 포함, 오래된 것부터). 다른 서버가 이 서버를 따라올 때 받아 간다.
    한도는 공개된 무기 값으로 계산한 것이라 숨길 것이 없다."""
    conn = _connect()
    try:
        rows = conn.execute("SELECT id, created_at, by_user, note, changes, limits FROM balance_patches ORDER BY id").fetchall()
    finally:
        conn.close()
    out = []
    for row in rows:
        try:
            out.append({"id": row["id"], "at": row["created_at"], "by": row["by_user"], "note": row["note"],
                        "changes": json.loads(row["changes"]), "limits": json.loads(row["limits"] or "{}")})
        except ValueError:
            continue
    return {"patches": out}


def _clean_log_row(item):
    """원본 서버가 보낸 기록 한 줄을 검사한다 — 형식이 틀리면 None(그 줄은 버린다)."""
    if not isinstance(item, dict):
        return None
    pid, at, by, note, changes = item.get("id"), item.get("at"), item.get("by"), item.get("note"), item.get("changes")
    if not (isinstance(pid, int) and not isinstance(pid, bool) and pid > 0 and isinstance(at, int) and not isinstance(at, bool)):
        return None
    if not isinstance(changes, list) or not changes or len(changes) > MAX_CHANGES_PER_PATCH:
        return None
    clean = []
    for c in changes:
        if not isinstance(c, dict):
            return None
        weapon, path, after = c.get("weapon"), c.get("path"), _number(c.get("after"))
        if weapon not in weapon_prices.ALL_WEAPON_IDS or not isinstance(path, str) or not _PATH_RE.match(path) or after is None:
            return None
        before = c.get("before")
        clean.append({"weapon": weapon, "path": path, "before": None if before is None else _number(before), "after": after})
    return (
        pid, at, (by if isinstance(by, str) else "")[:40], (note if isinstance(note, str) else "")[:MAX_NOTE],
        json.dumps(clean, ensure_ascii=False), json.dumps(_clean_limits(item.get("limits"))),
    )


def sync_from_source(timeout=4):
    """원본 서버의 패치 기록을 받아 이 서버의 기록을 똑같게 만든다. 바뀌었으면 True(게임들은 balanceRev가 바뀐 걸 보고 새 값을
    받아 간다). 원본에 닿지 못하면 예외를 그대로 올린다 — 부르는 쪽이 지금 값을 그대로 둔다."""
    global _cache
    if not _source:
        return False
    request = urllib.request.Request(f"{_source}/api/balance/log", headers={"User-Agent": "duels-balance-follow"})
    with urllib.request.urlopen(request, timeout=timeout) as response:
        data = json.loads(response.read().decode("utf-8"))
    items = data.get("patches") if isinstance(data, dict) else None
    if not isinstance(items, list):
        raise ValueError("원본 서버의 밸런스 기록 형식이 아닙니다")
    incoming = [row for row in (_clean_log_row(item) for item in items) if row]
    with _sync_lock:
        conn = _connect()
        try:
            current = [tuple(row) for row in conn.execute(
                "SELECT id, created_at, by_user, note, changes, limits FROM balance_patches ORDER BY id")]
            if current == incoming:
                return False
            conn.execute("DELETE FROM balance_patches")
            conn.executemany(
                "INSERT INTO balance_patches (id, created_at, by_user, note, changes, limits) VALUES (?, ?, ?, ?, ?, ?)", incoming)
            conn.commit()
        finally:
            conn.close()
        _cache = None
    return True


def run_follower():
    """따라가는 서버의 배경 스레드 — SYNC_SECONDS마다 원본과 맞춘다. 원본이 꺼져 있으면 마지막으로 받은 값으로 돌며, 끊기거나
    다시 닿을 때만 한 줄씩 알린다(5초마다 같은 경고가 쌓이지 않게)."""
    reachable = None
    while True:
        try:
            changed = sync_from_source()
            if reachable is not True:
                print(f"밸런스: {_source}의 값을 따라갑니다 (패치 {rev()}번까지)", flush=True)
            elif changed:
                print(f"밸런스: {_source}에서 새 패치를 받았습니다 (패치 {rev()}번까지)", flush=True)
            reachable = True
        except (OSError, ValueError, urllib.error.URLError) as err:
            if reachable is not False:
                print(f"밸런스: {_source}에 닿지 못해 마지막으로 받은 값을 씁니다 ({err})", flush=True)
            reachable = False
        time.sleep(SYNC_SECONDS)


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
