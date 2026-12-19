"""보석·코인 현질(토스페이먼츠 결제) — 주문 생성/승인.

`server.py`가 `/api/charge/*` 요청을 여기로 위임한다. 표준 라이브러리(`http.client`)만으로
토스페이먼츠 결제 승인 API(https://api.tosspayments.com/v1/payments/confirm)를 직접 호출한다
— pip 패키지 없이 https 하나 부르는 거라 이 프로젝트의 "표준 라이브러리만" 원칙이 안 깨진다.

금액 위변조 방지 흐름(2. 개발/3. 서버 기술 선택.md 참고): 클라이언트는 "몇 개 살지"만
말하고, 금액(개수 × GEM_PRICE_KRW 또는 COIN_PRICE_KRW)은 항상 서버가 계산해 주문(orders)에
먼저 저장해 둔다. 결제 위젯이 보내는 successUrl의 amount는 그 저장값과 반드시 대조한 뒤에만
토스 승인 API를 부른다 — 토스 공식 문서가 명시적으로 요구하는 절차다. 코인(사용자 확정 —
1코인 = 1000원, 원래 500원이었다가 "코인 가격을 다 2배로 올려줘"로 올랐다)은 보석과
똑같은 흐름을 그대로 타되 kind='coins' 주문으로 구분한다(create_coin_order/confirm_order 참고).
"""

import base64
import http.client
import json
import secrets
import sqlite3
from datetime import datetime, timezone

import battle_pass
import bundles
import currency
import membership
from weapon_prices import WEAPON_CASH_PRICES_WON

GEM_PRICE_KRW = 100  # 1보석 = 100원 (사용자 확정, 2026-12 — "보석 개당의 가격이 100원으로 줄었다". 처음엔 200원 — 설계 결정, 0. 설계/7. 경제 시스템.md)
COIN_PRICE_KRW = 1000  # 1코인 = 1000원 (사용자 확정 — "코인 가격을 다 2배로 올려줘",
# 0. 설계/7. 경제 시스템.md "코인과 룰렛", 원래 500원이었다)

DRAW_PRICE_KRW = 5000  # 스킨 뽑기 1개 = 5,000원(사용자 확정, 0. 설계/14. 스킨 뽑기.md). 1. 게임/src/config.js의 SKIN_DRAW.priceWon과 같다.
# 많이 사면 1개 값이 내려간다(사용자 요청 — "많이 샀을때 가격 인하: 5개: 20000원, 10개: 40000원, 20개: 80000원") — 셋 다
# 1개 4,000원이라 "5개 이상이면 1개 4,000원"으로 정했다. config.js의 SKIN_DRAW.bulkPriceWon · bulkMin과 같다.
DRAW_BULK_PRICE_KRW = 4000
DRAW_BULK_MIN = 5


def draw_amount(count):
    """스킨 뽑기 count개의 값 — 5개 이상이면 1개 4,000원, 그 밑은 5,000원."""
    return count * (DRAW_BULK_PRICE_KRW if count >= DRAW_BULK_MIN else DRAW_PRICE_KRW)

_db_path = None
_client_key = None
_secret_key = None


def load_env(path):
    """.env 파일을 KEY=VALUE 줄 단위로 파싱한다. 없으면 빈 dict — 서버가 죽지 않는다."""
    env = {}
    try:
        with open(path, encoding="utf-8") as f:
            for line in f:
                line = line.strip()
                if not line or line.startswith("#") or "=" not in line:
                    continue
                key, _, value = line.partition("=")
                env[key.strip()] = value.strip()
    except FileNotFoundError:
        pass
    return env


def init(db_path, client_key, secret_key):
    global _db_path, _client_key, _secret_key
    _db_path = db_path
    _client_key = client_key or None
    _secret_key = secret_key or None


def configured():
    """키가 준비됐는지 — 안 됐으면 /api/charge/* 는 503을 돌려준다."""
    return bool(_client_key and _secret_key)


def client_key():
    return _client_key


def _get_db():
    conn = sqlite3.connect(str(_db_path))
    conn.row_factory = sqlite3.Row
    return conn


def _now_iso():
    return datetime.now(timezone.utc).isoformat()


def _new_order_id():
    # 영문/숫자/-/_ 6~64자 요구사항(토스 문서)을 넉넉히 만족한다.
    return "gem_" + secrets.token_hex(12)


def create_order(username, gems):
    """gems 개수만 받아 금액은 서버가 직접 계산해 pending 주문을 만든다."""
    if not isinstance(gems, int) or gems <= 0 or gems > 100_000:
        return None, "보석 개수가 올바르지 않습니다."

    order_id = _new_order_id()
    amount = gems * GEM_PRICE_KRW

    conn = _get_db()
    try:
        conn.execute(
            "INSERT INTO orders (order_id, username, gems, amount, status, payment_key, created_at, kind, weapon_id) "
            "VALUES (?, ?, ?, ?, 'pending', NULL, ?, 'gems', NULL)",
            (order_id, username, gems, amount, _now_iso()),
        )
        conn.commit()
    finally:
        conn.close()

    return {"orderId": order_id, "amount": amount, "gems": gems}, None


def create_coin_order(username, coins):
    """coins 개수만 받아 금액(coins × COIN_PRICE_KRW)은 서버가 직접 계산해 pending 주문을
    만든다 — 보석 현질(create_order)과 완전히 같은 원칙이다. orders 테이블에 코인 전용
    컬럼을 새로 만들지 않고, 이미 있는 gems 컬럼(주문한 "개수")을 그대로 재사용한다 —
    kind='weapon' 주문이 weapon_id 컬럼을 재사용하는 것과 같은 방식이다."""
    if not isinstance(coins, int) or coins <= 0 or coins > 100_000:
        return None, "코인 개수가 올바르지 않습니다."

    order_id = _new_order_id()
    amount = coins * COIN_PRICE_KRW

    conn = _get_db()
    try:
        conn.execute(
            "INSERT INTO orders (order_id, username, gems, amount, status, payment_key, created_at, kind, weapon_id) "
            "VALUES (?, ?, ?, ?, 'pending', NULL, ?, 'coins', NULL)",
            (order_id, username, coins, amount, _now_iso()),
        )
        conn.commit()
    finally:
        conn.close()

    return {"orderId": order_id, "amount": amount, "coins": coins}, None


def create_weapon_order(username, weapon_id):
    """현금 전용 무기(산탄총처럼 WEAPON_CASH_PRICES_WON에 정액이 있는 무기)를 사는 주문 — weaponId만 받아
    금액은 서버가 가격표에서 읽는다. 클라이언트가 가격을 불러주게 하면 더 싼 무기인 척 속일 수 있어서다.
    예전엔 출시 전 무기를 보석 가격 × 50원에 미리 받는 얼리액세스 주문도 이 길로 왔는데, 얼리액세스가
    없어지며(사용자 요청) 현금 전용 무기만 남았다."""
    amount = WEAPON_CASH_PRICES_WON.get(weapon_id)
    if amount is None:
        return None, "현금으로 살 수 없는 무기입니다."

    order_id = _new_order_id()
    conn = _get_db()
    try:
        conn.execute(
            "INSERT INTO orders (order_id, username, gems, amount, status, payment_key, created_at, kind, weapon_id) "
            "VALUES (?, ?, 0, ?, 'pending', NULL, ?, 'weapon', ?)",
            (order_id, username, amount, _now_iso(), weapon_id),
        )
        conn.commit()
    finally:
        conn.close()

    return {"orderId": order_id, "amount": amount, "weaponId": weapon_id}, None


def create_draw_order(username, count):
    """스킨 뽑기 count개를 사는 주문 — 금액(draw_amount — 5개 이상이면 싸다)은 서버가 계산한다. 코인 주문처럼
    gems 컬럼에 "개수"를 적는다. 승인되면 지급 누계(drawGrants)에 더해, 클라이언트가 그 차이만큼 받아 넣는다."""
    if not isinstance(count, int) or isinstance(count, bool) or count <= 0 or count > 100:
        return None, "뽑기 개수가 올바르지 않습니다."

    order_id = _new_order_id()
    amount = draw_amount(count)
    conn = _get_db()
    try:
        conn.execute(
            "INSERT INTO orders (order_id, username, gems, amount, status, payment_key, created_at, kind, weapon_id) "
            "VALUES (?, ?, ?, ?, 'pending', NULL, ?, 'draws', NULL)",
            (order_id, username, count, amount, _now_iso()),
        )
        conn.commit()
    finally:
        conn.close()

    return {"orderId": order_id, "amount": amount, "count": count}, None


def create_bundle_order(username, bundle_id):
    """관리자가 만든 판매 상품(bundles.py)을 현금으로 사는 주문 — 금액은 클라이언트가
    말하지 않고 서버가 상품 정의에서 직접 읽는다(보석·무기 주문과 같은 원칙).

    주문을 만들기 전에 bundles.check_cash_purchasable로 판매 기간·구매 한도를 먼저
    확인한다 — 기간이 끝났거나 이미 다 산 상품의 결제창이 열리는 것부터 막는다.
    """
    bundle, error = bundles.check_cash_purchasable(username, bundle_id)
    if error:
        return None, error

    order_id = _new_order_id()
    amount = int(bundle["price"])

    conn = _get_db()
    try:
        conn.execute(
            "INSERT INTO orders (order_id, username, gems, amount, status, payment_key, created_at, kind, weapon_id, bundle_id) "
            "VALUES (?, ?, 0, ?, 'pending', NULL, ?, 'bundle', NULL, ?)",
            (order_id, username, amount, _now_iso(), bundle_id),
        )
        conn.commit()
    finally:
        conn.close()

    return {"orderId": order_id, "amount": amount, "bundleId": bundle_id, "name": bundle["name"]}, None


def create_pass_order(username, tier="royal"):
    """로얄 패스(이번 달)를 현금으로 사는 주문 — 금액(battle_pass.ROYAL_PRICE_KRW, 20,000원)은
    서버가 정한다. 이미 이번 달 로얄이면 결제창을 열지 않는다. weapon_id 칸은 비어 있는 다른 주문
    종류처럼 재사용해 **주문한 달**을 적어 둔다(관리자가 주문 기록을 볼 때 어느 달 패스인지 알 수
    있게) — 실제 지급은 승인 시점의 달에 한다(confirm_order)."""
    ultimate = tier == "ultimate"
    error = battle_pass.check_cash_purchasable(username, "ultimate" if ultimate else "royal")
    if error:
        return None, error

    order_id = _new_order_id()
    amount = battle_pass.ULTIMATE_PRICE_KRW if ultimate else battle_pass.ROYAL_PRICE_KRW
    month = battle_pass.current_month()

    conn = _get_db()
    try:
        conn.execute(
            "INSERT INTO orders (order_id, username, gems, amount, status, payment_key, created_at, kind, weapon_id) "
            "VALUES (?, ?, 0, ?, 'pending', NULL, ?, ?, ?)",
            (order_id, username, amount, _now_iso(), "passUltimate" if ultimate else "pass", month),
        )
        conn.commit()
    finally:
        conn.close()

    return {"orderId": order_id, "amount": amount, "month": month}, None


def create_membership_order(username, tier):
    """멤버십(0. 설계/26. 멤버십.md)을 현금으로 사는 주문 — 금액(membership.TIERS)은 서버가 정한다. 이미 켜져 있어도 살 수 있다(30일을
    그 끝에서 더 늘린다). weapon_id 칸은 다른 주문 종류처럼 재사용해 **등급**을 적어 둔다 — 승인 때 그 등급을 켠다(confirm_order)."""
    if tier not in membership.TIERS:
        return None, "멤버십 등급이 올바르지 않습니다."
    order_id = _new_order_id()
    amount = membership.TIERS[tier]["price"]
    conn = _get_db()
    try:
        conn.execute(
            "INSERT INTO orders (order_id, username, gems, amount, status, payment_key, created_at, kind, weapon_id) "
            "VALUES (?, ?, 0, ?, 'pending', NULL, ?, 'membership', ?)",
            (order_id, username, amount, _now_iso(), tier),
        )
        conn.commit()
    finally:
        conn.close()
    return {"orderId": order_id, "amount": amount, "tier": tier, "days": membership.TIERS[tier]["days"]}, None


def _call_toss_confirm(payment_key, order_id, amount):
    auth = base64.b64encode(f"{_secret_key}:".encode("utf-8")).decode("ascii")
    body = json.dumps({"paymentKey": payment_key, "orderId": order_id, "amount": amount}).encode("utf-8")
    conn = http.client.HTTPSConnection("api.tosspayments.com", timeout=15)
    try:
        conn.request(
            "POST",
            "/v1/payments/confirm",
            body=body,
            headers={
                "Authorization": f"Basic {auth}",
                "Content-Type": "application/json",
            },
        )
        resp = conn.getresponse()
        raw = resp.read().decode("utf-8")
        try:
            data = json.loads(raw) if raw else {}
        except json.JSONDecodeError:
            data = {"message": raw}
        return resp.status == 200, data
    finally:
        conn.close()


def confirm_order(username, order_id, payment_key, amount):
    """주문 소유자·금액·중복승인 여부를 확인한 뒤에만 토스 승인 API를 부른다.
    성공하면 그 자리에서 profiles.gems를 더하고 갱신된 gems 총량을 돌려준다."""
    conn = _get_db()
    try:
        order = conn.execute("SELECT * FROM orders WHERE order_id = ?", (order_id,)).fetchone()
        if order is None:
            return None, "주문을 찾을 수 없습니다."
        if order["username"] != username:
            return None, "본인의 주문이 아닙니다."
        if order["status"] == "paid":
            return None, "이미 처리된 주문입니다."
        if order["status"] != "pending":
            return None, "이미 실패 처리된 주문입니다."
        if int(order["amount"]) != int(amount):
            conn.execute("UPDATE orders SET status = 'failed' WHERE order_id = ?", (order_id,))
            conn.commit()
            return None, "결제 금액이 일치하지 않습니다."

        ok, toss_result = _call_toss_confirm(payment_key, order_id, int(order["amount"]))
        if not ok:
            conn.execute("UPDATE orders SET status = 'failed' WHERE order_id = ?", (order_id,))
            conn.commit()
            return None, toss_result.get("message", "결제 승인에 실패했습니다.")

        conn.execute(
            "UPDATE orders SET status = 'paid', payment_key = ? WHERE order_id = ?",
            (payment_key, order_id),
        )

        row = conn.execute("SELECT data FROM profiles WHERE username = ?", (username,)).fetchone()
        profile = json.loads(row["data"])
        if order["kind"] == "bundle":
            # 상품 지급과 구매 횟수 기록은 bundles.py가 한다 — 지금 쥐고 있는 트랜잭션에
            # 그대로 실어서, 결제 승인과 지급이 따로 커밋되는 일이 없게 한다.
            granted, grant_error = bundles.grant_paid_bundle(conn, username, order["bundle_id"])
            if grant_error:
                conn.rollback()
                return None, grant_error
            profile = granted
        elif order["kind"] == "pass":
            # 승인되는 시점의 달로 켠다 — 월말 자정 직전에 결제창을 열고 1일에 승인돼도 돈 낸 패스가
            # 끝난 달에 걸려 사라지지 않게 한다(battle_pass.py).
            battle_pass.grant_royal(profile)
        elif order["kind"] == "passUltimate":
            battle_pass.grant_ultimate(profile)
        elif order["kind"] == "membership":
            # 멤버십 — 그 등급을 30일 늘리고(남아 있으면 그 끝에서), 오늘 몫의 보석도 바로 준다(membership.py).
            membership.grant(profile, order["weapon_id"])
            membership.daily_grant(profile)
        elif order["kind"] in ("weapon", "earlyaccess"):  # earlyaccess — 얼리액세스가 없어지기 전에 만든 주문
            unlocked = profile.setdefault("unlockedWeapons", [])
            if order["weapon_id"] not in unlocked:
                unlocked.append(order["weapon_id"])
        elif order["kind"] == "draws":
            profile["drawGrants"] = int(profile.get("drawGrants", 0) or 0) + int(order["gems"])
        elif order["kind"] == "coins":
            profile["coins"] = currency.clamp(profile.get("coins", 0) + int(order["gems"]))
        else:
            profile["gems"] = currency.clamp(profile.get("gems", 0) + int(order["gems"]))
        conn.execute("UPDATE profiles SET data = ? WHERE username = ?", (json.dumps(profile), username))

        conn.commit()
        return profile, None
    finally:
        conn.close()
