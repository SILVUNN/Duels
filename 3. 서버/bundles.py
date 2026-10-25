"""관리자가 만드는 판매 상품(묶음 상품) — 무기·보석·코인을 묶어 돈 또는 보석으로 판다.

사용자 요청 — "관리자 페이지에서 돈으로 살수 있는 상품 (여기엔 아무 무기 또는 보석 및
코인을 묶어서 판매할수 있다) 돈 말고도 보석으로 살 수 있게도 만들 수 있음 돈 또는 보석은
관리자가 정하고, 그 상품 기간도 관리자가 정할 수 있게. ... 한번 구매하면 끝인 상품인지,
여러번 살수 있는지 횟수를 정할수도 있다."

`server.py`가 `/api/admin/bundles*`(관리자)와 `/api/bundles*`(플레이어) 요청을 여기로
위임한다. 화면은 게임의 상점(`1. 게임/index.html`의 `#skinShopScreen`, 스킨 목록 아래)에
붙는다.

## 왜 지급을 서버가 하나

이 프로젝트는 레벨·보석·무기 잠금 해제를 **클라이언트가 계산하고 서버는 저장만** 하는
신뢰 모델이다(2. 개발/3. 서버 기술 선택.md "신뢰 모델"). 상품 구매는 그 예외다 — 두
가지가 서버에만 있기 때문이다.

  1. **구매 횟수 제한** — "한 번만 살 수 있는 상품"을 클라이언트가 세면 새로고침하거나
     다른 기기로 로그인해 얼마든지 다시 살 수 있다.
  2. **판매 기간** — 기간이 지난 상품을 클라이언트 시각으로 판단하면 기기 시계를 돌려
     되살릴 수 있다.

그래서 보석 결제까지 서버가 직접 처리하고(`buy_with_gems`), 지급된 프로필을 응답으로
돌려준다. 클라이언트는 그걸 그대로 받아 자기 상태에 덮어쓴다(`src/profile.js`의
`adoptServerProfile`) — 그러지 않으면 클라이언트가 다음에 프로필을 통째로 저장할 때
방금 받은 무기·보석이 지워진다.

현금 결제는 보석·얼리액세스 현질과 같은 토스페이먼츠 흐름을 탄다 — 주문을 먼저 만들고
(`payments.create_bundle_order`), 승인된 뒤에 `grant`가 불린다.
"""

import json
import secrets
import sqlite3
import time
from datetime import datetime, timezone

import currency
from weapon_prices import ALL_WEAPON_IDS, FREE_WEAPON_IDS, substitute_gems_for

# 관리자가 오타로 비정상적인 값을 넣어 상품이 사실상 공짜가 되거나 영구히 남는 걸 막는
# 상한. "상품"으로 쓰기에 충분히 넉넉한 범위다.
MAX_PRICE_CASH = 10_000_000   # 원
MAX_PRICE_GEMS = 1_000_000    # 보석
MAX_ITEM_AMOUNT = 1_000_000   # 묶음에 담는 보석/코인 개수
MAX_PURCHASE_LIMIT = 1000     # 1인당 구매 횟수 (0은 무제한)
MAX_NAME_LEN = 60
MAX_WEAPONS_PER_BUNDLE = 20

CURRENCIES = ("cash", "gems")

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


def _now_ms():
    return time.time() * 1000


def _new_bundle_id():
    return "b_" + secrets.token_hex(8)


# ── 만들기/지우기 (관리자) ────────────────────────────────────────────────
def create_bundle(created_by, data):
    """관리자 페이지가 보낸 상품 정의를 검증해 저장한다. (상품, None) 또는 (None, 오류)."""
    if not isinstance(data, dict):
        return None, "잘못된 형식입니다."

    name = data.get("name")
    if not isinstance(name, str) or not name.strip():
        return None, "상품 이름을 입력해 주세요."
    name = name.strip()
    if len(name) > MAX_NAME_LEN:
        return None, f"상품 이름은 {MAX_NAME_LEN}자 이내여야 합니다."

    currency = data.get("currency")
    if currency not in CURRENCIES:
        return None, "결제 수단은 현금 또는 보석이어야 합니다."

    price = data.get("price")
    if not isinstance(price, int) or isinstance(price, bool) or price <= 0:
        return None, "가격은 1 이상의 정수여야 합니다."
    max_price = MAX_PRICE_CASH if currency == "cash" else MAX_PRICE_GEMS
    if price > max_price:
        return None, f"가격이 너무 큽니다({max_price:,} 이하)."

    weapons = data.get("weapons", [])
    if not isinstance(weapons, list) or not all(isinstance(w, str) for w in weapons):
        return None, "무기 목록 형식이 잘못됐습니다."
    # 중복은 조용히 걷어낸다 — 같은 무기를 두 번 담아도 잠금 해제는 한 번뿐이라
    # 거부할 이유가 없다. 순서는 관리자가 고른 순서를 지킨다.
    seen = set()
    weapons = [w for w in weapons if not (w in seen or seen.add(w))]
    if len(weapons) > MAX_WEAPONS_PER_BUNDLE:
        return None, f"무기는 한 상품에 {MAX_WEAPONS_PER_BUNDLE}개까지 담을 수 있습니다."
    unknown = [w for w in weapons if w not in ALL_WEAPON_IDS]
    if unknown:
        return None, f"알 수 없는 무기입니다: {', '.join(unknown)}"

    gems = data.get("gems", 0)
    coins = data.get("coins", 0)
    for label, value in (("보석", gems), ("코인", coins)):
        if not isinstance(value, int) or isinstance(value, bool) or value < 0:
            return None, f"{label} 수량은 0 이상의 정수여야 합니다."
        if value > MAX_ITEM_AMOUNT:
            return None, f"{label} 수량이 너무 큽니다({MAX_ITEM_AMOUNT:,} 이하)."

    if not weapons and not gems and not coins:
        return None, "상품에 담을 무기·보석·코인 중 하나는 있어야 합니다."

    starts_at_ms, error = _parse_optional_ms(data.get("startsAtMs"), "판매 시작 시각")
    if error:
        return None, error
    ends_at_ms, error = _parse_optional_ms(data.get("endsAtMs"), "판매 종료 시각")
    if error:
        return None, error
    if starts_at_ms is not None and ends_at_ms is not None and ends_at_ms <= starts_at_ms:
        return None, "판매 종료 시각이 시작 시각보다 빠릅니다."
    # 이미 지난 종료 시각은 거부한다 — 만들자마자 안 보이는 상품은 관리자가 의도한 게
    # 아니라 입력 실수일 가능성이 훨씬 크다.
    if ends_at_ms is not None and ends_at_ms <= _now_ms():
        return None, "판매 종료 시각이 이미 지났습니다."

    purchase_limit = data.get("purchaseLimit", 1)
    if not isinstance(purchase_limit, int) or isinstance(purchase_limit, bool) or purchase_limit < 0:
        return None, "구매 횟수는 0(무제한) 이상의 정수여야 합니다."
    if purchase_limit > MAX_PURCHASE_LIMIT:
        return None, f"구매 횟수는 {MAX_PURCHASE_LIMIT} 이하여야 합니다(무제한은 0)."

    bundle_id = _new_bundle_id()
    conn = _get_db()
    try:
        conn.execute(
            "INSERT INTO bundles (bundle_id, name, currency, price, weapons, gems, coins, "
            "starts_at_ms, ends_at_ms, purchase_limit, created_by, created_at, removed) "
            "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)",
            (bundle_id, name, currency, price, json.dumps(weapons), gems, coins,
             starts_at_ms, ends_at_ms, purchase_limit, created_by, _now_iso()),
        )
        conn.commit()
        row = conn.execute("SELECT * FROM bundles WHERE bundle_id = ?", (bundle_id,)).fetchone()
        return _row_to_dict(row, conn), None
    finally:
        conn.close()


def _parse_optional_ms(value, label):
    """비었으면(None/"") None — 시작은 "지금부터", 종료는 "무기한"을 뜻한다."""
    if value is None or value == "":
        return None, None
    if not isinstance(value, (int, float)) or isinstance(value, bool):
        return None, f"{label} 형식이 잘못됐습니다."
    if value <= 0:
        return None, f"{label} 형식이 잘못됐습니다."
    return float(value), None


def remove_bundle(bundle_id):
    """상품을 내린다. 행을 지우지 않고 removed만 세우는 이유는 이미 팔린 주문
    (orders.bundle_id)과 구매 기록(bundle_purchases)이 가리키는 대상이 사라지면
    과거 결제를 설명할 수 없게 되기 때문이다."""
    conn = _get_db()
    try:
        cur = conn.execute("UPDATE bundles SET removed = 1 WHERE bundle_id = ? AND removed = 0", (bundle_id,))
        conn.commit()
        if cur.rowcount == 0:
            return False, "그 상품을 찾을 수 없습니다."
        return True, None
    finally:
        conn.close()


# ── 조회 ──────────────────────────────────────────────────────────────────
def _total_sold(conn, bundle_id):
    row = conn.execute(
        "SELECT COALESCE(SUM(count), 0) AS n FROM bundle_purchases WHERE bundle_id = ?", (bundle_id,)
    ).fetchone()
    return int(row["n"])


def _row_to_dict(row, conn=None):
    d = {
        "bundleId": row["bundle_id"],
        "name": row["name"],
        "currency": row["currency"],
        "price": int(row["price"]),
        "weapons": json.loads(row["weapons"]),
        "gems": int(row["gems"]),
        "coins": int(row["coins"]),
        "startsAtMs": row["starts_at_ms"],
        "endsAtMs": row["ends_at_ms"],
        "purchaseLimit": int(row["purchase_limit"]),
        "createdBy": row["created_by"],
        "createdAt": row["created_at"],
        "removed": bool(row["removed"]),
    }
    if conn is not None:
        d["sold"] = _total_sold(conn, row["bundle_id"])
    return d


def list_bundles():
    """관리자 페이지용 — 내린 상품까지 전부, 만든 순서 역순으로."""
    conn = _get_db()
    try:
        rows = conn.execute("SELECT * FROM bundles ORDER BY created_at DESC").fetchall()
        return [_row_to_dict(row, conn) for row in rows]
    finally:
        conn.close()


def _purchased_count(conn, bundle_id, username):
    row = conn.execute(
        "SELECT count FROM bundle_purchases WHERE bundle_id = ? AND username = ?",
        (bundle_id, username),
    ).fetchone()
    return int(row["count"]) if row else 0


def _on_sale(bundle, now_ms):
    """판매 기간 안인가 — 시작 전이면 아직, 종료 뒤면 끝났다."""
    if bundle["startsAtMs"] is not None and now_ms < bundle["startsAtMs"]:
        return False
    if bundle["endsAtMs"] is not None and now_ms >= bundle["endsAtMs"]:
        return False
    return True


def visible_bundles(username):
    """플레이어 상점에 띄울 상품 — 지금 판매 기간 안이고 내려지지 않은 것만.

    이미 구매 한도를 다 쓴 상품도 **빼지 않고** 보낸다(remaining=0) — 화면에 "구매 완료"로
    남겨 두는 게, 산 상품이 목록에서 사라져 "내가 뭘 샀는지" 알 수 없게 되는 것보다 낫다.

    이미 가진 무기는 `ownedWeapons`로 표시하고 그만큼의 대체 보상을 `substituteGems`에
    담아 보낸다 — 사기 **전에** "이 무기는 이미 있어서 보석으로 받는다"를 보여줄 수 있게
    하려는 것이다(_grant의 대체 보상 주석 참고). 안 보여주면 무기를 기대하고 샀는데
    보석이 들어온 이유를 알 수 없다.
    """
    now_ms = _now_ms()
    conn = _get_db()
    try:
        row = conn.execute("SELECT data FROM profiles WHERE username = ?", (username,)).fetchone()
        unlocked = json.loads(row["data"]).get("unlockedWeapons", []) if row else []
        rows = conn.execute(
            "SELECT * FROM bundles WHERE removed = 0 ORDER BY created_at DESC"
        ).fetchall()
        out = []
        for row in rows:
            bundle = _row_to_dict(row)
            if not _on_sale(bundle, now_ms):
                continue
            purchased = _purchased_count(conn, bundle["bundleId"], username)
            bundle["purchased"] = purchased
            # 무제한(purchaseLimit 0)은 remaining을 None으로 — 화면이 "횟수 제한 없음"으로 읽는다.
            bundle["remaining"] = None if bundle["purchaseLimit"] == 0 else max(0, bundle["purchaseLimit"] - purchased)
            owned = [w for w in bundle["weapons"] if owns_weapon(w, unlocked)]
            bundle["ownedWeapons"] = owned
            bundle["substituteGems"] = sum(substitute_gems_for(w) for w in owned)
            out.append(bundle)
        return out
    finally:
        conn.close()


# ── 구매 ──────────────────────────────────────────────────────────────────
def _check_purchasable(conn, bundle_id, username, currency):
    """살 수 있나 — (상품, None) 또는 (None, 오류). 보석/현금 공통 관문이다."""
    row = conn.execute("SELECT * FROM bundles WHERE bundle_id = ?", (bundle_id,)).fetchone()
    if row is None:
        return None, "그 상품을 찾을 수 없습니다."
    bundle = _row_to_dict(row)
    if bundle["removed"]:
        return None, "판매가 종료된 상품입니다."
    if not _on_sale(bundle, _now_ms()):
        return None, "지금은 판매 기간이 아닙니다."
    if bundle["currency"] != currency:
        return None, "이 상품의 결제 수단이 아닙니다."
    if bundle["purchaseLimit"] != 0:
        purchased = _purchased_count(conn, bundle_id, username)
        if purchased >= bundle["purchaseLimit"]:
            return None, "이미 구매 한도를 모두 사용했습니다."
    return bundle, None


def owns_weapon(weapon_id, unlocked):
    """그 계정이 이 무기를 이미 가지고 있나 — 기본 무기는 잠금 해제 목록에 없어도 가진
    것으로 본다(모든 계정이 처음부터 쓸 수 있다, `1. 게임/src/profile.js`의 isUnlocked와
    같은 규칙)."""
    return weapon_id in FREE_WEAPON_IDS or weapon_id in unlocked


def _grant(conn, username, bundle):
    """상품 내용을 프로필에 넣는다. 호출하는 쪽이 트랜잭션을 쥐고 있어야 한다.

    **이미 가진 무기는 대체 보상으로 바뀐다**(사용자 요청 — "이미 그 무기가 있다면 대체
    보상으로 그 무기를 사는데 필요한 보석을 대신 지급해줘") — 그 무기를 사는 데 필요한
    보석을 대신 준다(weapon_prices.substitute_gems_for). 룰렛이 "받을 무기가 안 남았으면
    보석을 준다"로 처리하는 것과 같은 원칙이고, 다른 점은 고정값이 아니라 **그 무기의
    가격만큼**이라는 것이다.

    무엇을 줬는지(granted)를 함께 돌려줘서 화면이 "무기 2종 + 이미 가진 1종 대신 보석
    70"처럼 설명할 수 있게 한다 — 안 그러면 플레이어는 무기를 기대했는데 보석이 들어온
    이유를 알 수 없다.
    """
    row = conn.execute("SELECT data FROM profiles WHERE username = ?", (username,)).fetchone()
    if row is None:
        return None, "계정을 찾을 수 없습니다."
    profile = json.loads(row["data"])
    unlocked = profile.setdefault("unlockedWeapons", [])

    granted_weapons = []
    substituted = []  # [{"weaponId": ..., "gems": ...}] — 이미 가져서 보석으로 바뀐 것
    substitute_gems = 0
    for weapon_id in bundle["weapons"]:
        if owns_weapon(weapon_id, unlocked):
            gems = substitute_gems_for(weapon_id)
            substitute_gems += gems
            substituted.append({"weaponId": weapon_id, "gems": gems})
            continue
        unlocked.append(weapon_id)
        granted_weapons.append(weapon_id)

    total_gems = bundle["gems"] + substitute_gems
    if total_gems:
        profile["gems"] = currency.clamp(profile.get("gems", 0) + total_gems)
    if bundle["coins"]:
        profile["coins"] = currency.clamp(profile.get("coins", 0) + bundle["coins"])
    conn.execute("UPDATE profiles SET data = ? WHERE username = ?", (json.dumps(profile), username))
    granted = {
        "weapons": granted_weapons,
        "gems": total_gems,
        "bundleGems": bundle["gems"],
        "substituteGems": substitute_gems,
        "substituted": substituted,
        "coins": bundle["coins"],
    }
    return profile, None, granted


def _record_purchase(conn, bundle_id, username):
    conn.execute(
        "INSERT INTO bundle_purchases (bundle_id, username, count, last_at) VALUES (?, ?, 1, ?) "
        "ON CONFLICT(bundle_id, username) DO UPDATE SET count = count + 1, last_at = excluded.last_at",
        (bundle_id, username, _now_iso()),
    )


def buy_with_gems(username, bundle_id):
    """보석으로 사는 상품 — 기간·한도·잔액을 확인하고 그 자리에서 깎고 지급한다.

    보석을 깎는 것과 상품을 주는 것이 한 트랜잭션 안에 있어야 한다 — 따로 커밋하면
    중간에 끊겼을 때 보석만 사라지거나 상품만 공짜로 나간다. 갱신된 프로필 전체를
    돌려주므로 클라이언트가 그대로 자기 상태에 덮어쓴다(adoptServerProfile).
    """
    conn = _get_db()
    try:
        conn.execute("BEGIN IMMEDIATE")
        bundle, error = _check_purchasable(conn, bundle_id, username, "gems")
        if error:
            conn.rollback()
            return None, error

        row = conn.execute("SELECT data FROM profiles WHERE username = ?", (username,)).fetchone()
        if row is None:
            conn.rollback()
            return None, "계정을 찾을 수 없습니다."
        profile = json.loads(row["data"])
        if profile.get("gems", 0) < bundle["price"]:
            conn.rollback()
            return None, "보석이 부족합니다."

        profile["gems"] = profile.get("gems", 0) - bundle["price"]
        conn.execute("UPDATE profiles SET data = ? WHERE username = ?", (json.dumps(profile), username))

        profile, error, granted = _grant(conn, username, bundle)
        if error:
            conn.rollback()
            return None, error
        _record_purchase(conn, bundle_id, username)
        conn.commit()
        return {"profile": profile, "bundle": bundle, "granted": granted}, None
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def check_cash_purchasable(username, bundle_id):
    """현금 결제 주문을 만들기 **전에** 부른다(payments.create_bundle_order) — 기간이
    지났거나 한도를 다 쓴 상품의 결제창이 열리는 것부터 막는다."""
    conn = _get_db()
    try:
        return _check_purchasable(conn, bundle_id, username, "cash")
    finally:
        conn.close()


def grant_paid_bundle(conn, username, bundle_id):
    """현금 결제가 승인된 뒤 payments.confirm_order가 부른다 — 그쪽이 이미 쥐고 있는
    트랜잭션에 지급과 구매 기록을 함께 싣는다(결제 승인과 지급이 따로 커밋되면 안 된다).

    여기서 기간·한도를 다시 보지 않는다 — 이미 돈을 받은 결제다. 결제창을 여는 시점에
    check_cash_purchasable로 걸렀고, 그 사이 기간이 끝났다고 받은 돈만큼의 상품을 안
    주는 건 더 나쁘다(설계 결정).
    """
    row = conn.execute("SELECT * FROM bundles WHERE bundle_id = ?", (bundle_id,)).fetchone()
    if row is None:
        return None, "그 상품을 찾을 수 없습니다."
    bundle = _row_to_dict(row)
    profile, error, _granted = _grant(conn, username, bundle)
    if error:
        return None, error
    _record_purchase(conn, bundle_id, username)
    return profile, None


def get_bundle(bundle_id):
    conn = _get_db()
    try:
        row = conn.execute("SELECT * FROM bundles WHERE bundle_id = ?", (bundle_id,)).fetchone()
        return _row_to_dict(row, conn) if row else None
    finally:
        conn.close()
