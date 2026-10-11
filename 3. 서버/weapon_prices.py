"""`1. 게임/src/config.js`의 WEAPONS 표 중 `price`(보석 가격)만 그대로 들고 있는다 —
얼리액세스 결제(payments.py) 금액을 서버가 클라이언트를 신뢰하지 않고 직접 계산하는 데
쓴다(2. 개발/3. 서버 기술 선택.md "현질"·"얼리액세스" 절과 같은 원칙 — 실제 돈이 걸린
계산은 클라이언트 말을 그대로 믿지 않는다). `1. 게임/src/config.js`와 같은 표다 — 무기
가격이 바뀌면 두 파일을 함께 고친다. 가격이 없는 기본 무기(돌격소총·핸드건·주먹 등)는
얼리액세스 대상이 아니므로 여기 없다.
"""

WEAPON_GEM_PRICES = {
    "burstRifle": 35,
    "sniper": 70,
    "rpg": 45,
    "paintballGun": 350,
    "flamethrower": 275,
    "minigun": 400,
    "spray": 5,
    "strongGun": 60,
    "doubleHandgun": 40,
    "scythe": 40,
    "knife": 30,
    "medkit": 200,
    "grenade": 10,
    "warhorn": 40,
    "spring": 100,
}

# 현질 전용 무기(산탄총, 사용자 확정 — "보석으로 못 삼")의 정액 현금 가격 — 보석 가격이
# 전혀 없고 이 금액으로만 산다. 보석 가격 × 50원 공식(얼리액세스)과는 무관한 별도 가격이라
# WEAPON_GEM_PRICES에는 올리지 않는다. payments.create_early_access_order가 weapon_id가
# 여기 있으면 이 금액을 그대로 쓴다. 원래 20만원이었는데 "너무 비싸다"(사용자 피드백)는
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
    "sniper",
    "rpg",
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
)
