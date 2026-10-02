"""`1. 게임/src/config.js`의 WEAPONS 표 중 `price`(보석 가격)만 그대로 들고 있는다 —
얼리액세스 결제(payments.py) 금액을 서버가 클라이언트를 신뢰하지 않고 직접 계산하는 데
쓴다(2. 개발/3. 서버 기술 선택.md "현질"·"얼리액세스" 절과 같은 원칙 — 실제 돈이 걸린
계산은 클라이언트 말을 그대로 믿지 않는다). `1. 게임/src/config.js`와 같은 표다 — 무기
가격이 바뀌면 두 파일을 함께 고친다. 가격이 없는 기본 무기(돌격소총·핸드건·주먹 등)는
얼리액세스 대상이 아니므로 여기 없다.
"""

WEAPON_GEM_PRICES = {
    "burstRifle": 30,
    "sniper": 65,
    "rpg": 25,
    "paintballGun": 350,
    "flamethrower": 300,
    "minigun": 400,
    "spray": 5,
    "strongGun": 75,
    "doubleHandgun": 40,
    "scythe": 40,
    "knife": 30,
    "medkit": 200,
    "grenade": 10,
    "warhorn": 50,
    "spring": 100,
}
