"""0. 설계/4. 랭크 시스템.md 표 — 매치메이킹 범위 계산에 쓰는 rankIndex뿐 아니라, 시즌
전환 때 티어를 오르내리는 계산(season.py)에도 division까지 있는 전체 표가 필요해서
여기 하나로 모아 둔다(승패 포인트 계산 자체는 클라이언트 신뢰 모델이라 서버는 안 한다,
2. 개발/3. 서버 기술 선택.md "실시간 대전" 절과 같은 원칙). `1. 게임/src/ranks.js`와
같은 표를 들고 있다 — 문서가 바뀌면 두 파일을 함께 고친다.
"""

import re

# (rankIndex, division, min) — min 오름차순, division은 프로(마지막 줄)만 None이다.
# 단계 폭은 전부 100점 균일이지만(사용자 확정), 랭크마다 단계 "개수"는 다르다(사용자
# 확정 — "루비, 에메랄드, 다이아는 4티어가 있고, 신화, 마스터, 듀얼은 5티어까지 있어") —
# 브론즈/실버/골드 3단계, 루비/에메랄드/다이아 4단계, 신화/마스터/듀얼 5단계.
_RANK_TIERS = [
    (0, 1, 0), (0, 2, 100), (0, 3, 200),                      # 브론즈 1/2/3
    (1, 1, 300), (1, 2, 400), (1, 3, 500),                    # 실버 1/2/3
    (2, 1, 600), (2, 2, 700), (2, 3, 800),                    # 골드 1/2/3
    (3, 1, 900), (3, 2, 1000), (3, 3, 1100), (3, 4, 1200),    # 루비 1/2/3/4
    (4, 1, 1300), (4, 2, 1400), (4, 3, 1500), (4, 4, 1600),   # 에메랄드 1/2/3/4
    (5, 1, 1700), (5, 2, 1800), (5, 3, 1900), (5, 4, 2000),   # 다이아 1/2/3/4
    (6, 1, 2100), (6, 2, 2200), (6, 3, 2300), (6, 4, 2400), (6, 5, 2500),  # 신화 1~5
    (7, 1, 2600), (7, 2, 2700), (7, 3, 2800), (7, 4, 2900), (7, 5, 3000),  # 마스터 1~5
    (8, 1, 3100), (8, 2, 3200), (8, 3, 3300), (8, 4, 3400), (8, 5, 3500),  # 듀얼 1~5 (프로 추가되며 다른 랭크처럼 단계가 생겼다)
    (9, None, 3600),                                           # 프로 — 새 최상위 랭크(사용자 확정)
]

MAX_RANK_INDEX = 9

# 랭크 포인트 상한(사용자 지적 — "랭크 숫자가 너무 높으면 감당하지 못하는 문제", "e+ ~~ 로 바뀌지 않게 해줘", "9,007,199,254,740,991
# 왜 이게 최대??" → "더"). 0 ~ 10^100 - 1(100자리)이다. Python 정수는 자릿수 제한이 없고, 브라우저로 보낼 때는 9천조가 넘으면 숫자 문자열로
# 보낸다(currency.js_safe — 게임은 BigInt로 받는다). `1. 게임/src/config.js`의 RANK_POINTS_MAX_DIGITS와 같은 값이다
# (0. 설계/4. 랭크 시스템.md "랭크 포인트 상한").
MAX_DIGITS = 100
MAX_RANK_POINTS = 10 ** MAX_DIGITS - 1
_DIGITS = re.compile(r"[0-9]+")


def clamp_rank_points(value):
    """랭크 포인트를 0 ~ MAX_RANK_POINTS 정수로 맞춘다. 정수 · 정수로 떨어지는 실수 · 숫자만 있는 문자열을 받는다.
    숫자가 아니거나(None · NaN · 무한 · 다른 문자열) 참/거짓이면 None."""
    if isinstance(value, bool):
        return None
    if isinstance(value, str):
        v = value.strip()
        if not _DIGITS.fullmatch(v):
            return None
        digits = v.lstrip("0") or "0"
        # 너무 긴 문자열은 끝까지 정수로 바꾸지 않는다 — 어차피 상한이다.
        return MAX_RANK_POINTS if len(digits) > MAX_DIGITS else int(digits)
    if isinstance(value, float):
        if value != value or value in (float("inf"), float("-inf")):
            return None
        value = int(value)
    if not isinstance(value, int):
        return None
    return max(0, min(MAX_RANK_POINTS, value))

# 랭크(rankIndex)별 단계 개수 — 랭크 표 순서를 셀 때 쓴다(예전엔 시즌 전환 2단계 강등이 division을
# 눌러 담는 데도 썼는데, 이제 시즌 리셋은 전원 브론즈 1이다 — season.py). 프로는 단계가 없어 여기 없다.
DIVISIONS_PER_RANK = {0: 3, 1: 3, 2: 3, 3: 4, 4: 4, 5: 4, 6: 5, 7: 5, 8: 5}


def rank_index_for(rp):
    rank_index = 0
    for idx, _division, min_rp in _RANK_TIERS:
        if min_rp <= rp:
            rank_index = idx
        else:
            break
    return rank_index


# season.py의 시즌 리셋(모션 표식을 남길지) 판단용 — rp가 속한 (rankIndex, division)을 돌려준다
# (division은 프로일 때만 None).
def tier_for(rp):
    result = _RANK_TIERS[0]
    for tier in _RANK_TIERS:
        if tier[2] <= rp:
            result = tier
        else:
            break
    return result[0], result[1]


# (rankIndex, division)에 해당하는 시작 포인트 — 시즌 전환으로 강등된 뒤 포인트를 그
# 티어 시작점으로 리셋할 때 쓴다(season.py, 사용자 확정 — "점수는 그 티어 및 랭크
# 시작점수에서 시작").
def min_rp_for(rank_index, division):
    for idx, div, min_rp in _RANK_TIERS:
        if idx == rank_index and div == division:
            return min_rp
    return 0
