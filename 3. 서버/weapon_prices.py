"""`1. 게임/src/config.js`의 WEAPONS 표 중 `price`(보석 가격)만 그대로 들고 있는다 —
현금 결제(payments.py)와 판매 상품(bundles.py)의 금액 · 대체 보상을 서버가 클라이언트를 신뢰하지
않고 직접 계산하는 데 쓴다(2. 개발/3. 서버 기술 선택.md "현질" 절과 같은 원칙 — 실제 돈이 걸린
계산은 클라이언트 말을 그대로 믿지 않는다). `1. 게임/src/config.js`와 같은 표다 — 무기
가격이 바뀌면 두 파일을 함께 고친다. 가격이 없는 기본 무기(돌격소총·핸드건·주먹 등)는 여기 없다.

**관리자 밸런스 패치로 바꿀 수 있다**(사용자 확정, 2026-12 — "이제부터는 관리자 페이지에서 밸런스에서 바꿀수 있다"). 아래 표는
기본값이고, 지금 값은 gem_price()가 패치(balance.py의 price 칸)를 겹쳐 돌려준다. 게임도 같은 패치를 받아 상점 · 구매에 쓴다.
"""

# 2026-12 가격 인상(사용자 확정 — 보석 1개가 200원에서 100원이 되면서, payments.py의 GEM_PRICE_KRW). 괄호는 그 전 값.

WEAPON_GEM_PRICES = {
    "burstRifle": 50,  # (35)
    "bow": 20,  # (15) 활(사용자 요청 — "활도 넣어줘")
    "sniper": 85,  # (70)
    "rpg": 65,  # (45)
    "bombLauncher": 425,  # (350)
    "paintballGun": 450,  # (350)
    "flamethrower": 375,  # (275)
    "minigun": 500,  # (400)
    "spray": 10,  # (5)
    "strongGun": 75,  # (60)
    "doubleHandgun": 150,  # (120)
    "scythe": 55,  # (40)
    "knife": 45,  # (30)
    "medkit": 300,  # (200)
    "grenade": 20,  # (10)
    "warhorn": 80,  # (50)
    "spring": 125,  # (100)
    # C4는 3번 슬롯 무기가 되면서 보석 가격이 붙었다(사용자 확정) — 예전엔 모든 계정이
    # 상시 소지하는 공짜 가젯이라 이 표에 없었다.
    "c4": 75,  # (55) 지뢰(예전 C4)
    "stopper": 175,  # (150) 스토퍼 — 정식 출시 전이라 지금은 관리자 계정만 쓴다
    "needle": 85,  # (80, 임시였다) 바늘 — 출시 미정 · 관리자만
}

# 현질 전용 무기(산탄총, 사용자 확정 — "보석으로 못 삼")의 정액 현금 가격 — 보석 가격이
# 전혀 없고 이 금액으로만 산다 — WEAPON_GEM_PRICES에는 올리지 않는다. payments.create_weapon_order가
# 이 금액을 그대로 쓴다. 원래 20만원이었는데 "너무 비싸다"(사용자 피드백)는
# 이유로 7,500원으로 내렸다.
WEAPON_CASH_PRICES_WON = {
    "shotgun": 7_500,
}

# 전체 무기 id — 관리자가 만드는 판매 상품(bundles.py)에 담긴 무기가 실제로 존재하는지
# 검증하는 데 쓴다. 가격표(위 두 표)와 달리 **공짜 기본 무기까지 모두** 들어간다:
# 상품으로 묶어 파는 건 "가격이 있는 무기"가 아니라 아무 무기나 될 수 있어서다(사용자
# 요청 — "여기엔 아무 무기 ... 묶어서 판매할수 있다"). `1. 게임/src/config.js`의
# DEFAULT_WEAPONS 키 목록과 같은 순서로 맞춰 둔다 — 무기를 추가하면 두 파일을 함께 고친다.
ALL_WEAPON_IDS = (
    "assaultRifle",
    "burstRifle",
    "bow",
    "sniper",
    "rpg",
    "bombLauncher",
    "paintballGun",
    "flamethrower",
    "minigun",
    "shotgun",
    "handgun",
    "spray",
    "strongGun",
    "doubleHandgun",
    "fist",
    "scythe",
    "knife",
    "medkit",
    "grenade",
    "warhorn",
    "spring",
    "c4",
    "stopper",
    "needle",
)


# 현금 전용 무기를 "보석으로 치면 얼마"로 바꾸는 배율(사용자 확정): 1보석 = 50원 — 아래
# substitute_gems_for가 쓴다. 예전엔 얼리액세스 금액(보석 가격 × 50원)도 이 배율을 썼는데, 얼리액세스가
# 없어지며(사용자 요청) 대체 보상에만 남았다.
CASH_WON_PER_SUBSTITUTE_GEM = 50

# 가격이 아예 없는 무기 — 모든 계정이 처음부터 가지고 있는 기본 무기다(돌격소총·핸드건·
# 주먹·C4). `1. 게임/src/profile.js`의 isUnlocked()가 "price도 cashPriceWon도 없으면 공짜"로
# 판단하는 것과 같은 규칙을 서버에서도 쓴다.
FREE_WEAPON_IDS = tuple(
    w for w in ALL_WEAPON_IDS if w not in WEAPON_GEM_PRICES and w not in WEAPON_CASH_PRICES_WON
)


def gem_price(weapon_id):
    """지금 보석 가격 — 관리자 밸런스 패치(price 칸)가 있으면 그 값, 없으면 위 표. 보석 가격이 없는 무기는 None.
    balance.py가 이 모듈을 가져오므로(무기 id 검사) 순환을 피해 쓸 때 가져온다."""
    base = WEAPON_GEM_PRICES.get(weapon_id)
    if base is None:
        return None
    import balance
    value = balance.weapon_value(weapon_id, "price", base)
    return int(value) if value >= 1 else base


def substitute_gems_for(weapon_id):
    """그 무기를 사는 데 필요한 보석 — 판매 상품에 든 무기를 **이미 가지고 있을 때**
    대신 지급할 양이다(사용자 요청 — "이미 그 무기가 있다면 대체 보상으로 그 무기를
    사는데 필요한 보석을 대신 지급해줘").

    세 가지로 갈린다.

      1. 보석 가격이 있는 무기 → 그 가격 그대로(관리자 밸런스 패치로 바뀌었으면 바뀐 값). 요청 문장 그대로의 경우다.
      2. **현금 전용** 무기(산탄총 — 사용자 확정 "보석으로 못 삼") → 보석 가격이 아예
         없어 "필요한 보석"을 직접 읽을 수 없다. 이미 있는 보석↔현금 배율로 환산한다
         (7,500원 ÷ 50 = 150보석). 보석으로 **팔지는** 않지만, 이미 가진 값어치를
         보상하는 것은 그 결정과 어긋나지 않는다(설계 결정).
      3. **기본 무기**(돌격소총·핸드건·주먹·C4) → 사는 데 필요한 보석이 0이므로 0이다.
         모든 계정이 처음부터 가지고 있어 상품에 담아도 실제로 주는 게 없다 — 관리자
         페이지의 무기 선택 칩에 "기본"이라고 표시해 담기 전에 알 수 있게 해 뒀다.
    """
    gem_price_now = gem_price(weapon_id)  # 밸런스 패치로 바뀐 가격까지
    if gem_price_now is not None:
        return gem_price_now
    cash_price = WEAPON_CASH_PRICES_WON.get(weapon_id)
    if cash_price is not None:
        return cash_price // CASH_WON_PER_SUBSTITUTE_GEM
    return 0
