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
    "shotgun": 1500,
}

# 현질 전용 무기(산탄총, 사용자 확정)의 정액 현금 가격 — 보석 가격 × 50원 공식(얼리액세스)과는
# 무관한 별도 가격이다. 출시일 자체가 없는 무기라 "기다림을 건너뛴다"는 의미가 없고, 그냥
# 보석(1500개) 또는 이 금액(20만원) 중 하나를 고르는 구조다. payments.create_early_access_order가
# weapon_id가 여기 있으면 이 금액을 그대로 쓰고, 없으면 기존 보석×50원 공식으로 돌아간다.
WEAPON_CASH_PRICES_WON = {
    "shotgun": 200_000,
}
