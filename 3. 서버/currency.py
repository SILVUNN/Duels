"""보석·코인 보유 한도와 큰 정수 주고받기 (0. 설계/7. 경제 시스템.md "보유 한도").

보석·코인은 각각 **30자리**(10^30 - 1)까지 가진다(사용자 요청 — "최대 표시 가능한 보석 및
코인의 수는 몇자리까지야?" → "더 늘려봐"). 예전엔 이 한도가 따로 없었지만, 실제로는 브라우저가
숫자를 배정밀도 실수로 받아 **16자리**(2^53 - 1)를 넘으면 끝자리가 틀어졌다.

Python 정수는 자릿수 제한이 없어 서버 계산은 그대로 두고, 경계 두 곳만 챙긴다.
- **보낼 때**: JSON 숫자로 보내면 브라우저가 16자리에서 잘라 버리므로, 그보다 큰 정수는
  문자열로 보낸다(js_safe). 클라이언트(src/profile.js)는 둘 다 BigInt로 받는다. 작은 값은
  예전처럼 숫자 그대로라, 새로고침 전의 옛 클라이언트도 평소 값에서는 그대로 돈다.
- **받을 때·더할 때**: 숫자든 숫자 문자열이든 받아(parse_amount) 0 ~ MAX로 자른다(clamp).
  한도를 넘게 받으면 넘친 만큼은 사라진다.
"""

import re

MAX_DIGITS = 30
MAX = 10 ** MAX_DIGITS - 1
JS_SAFE_MAX = 2 ** 53 - 1  # 브라우저 Number가 정확히 담는 가장 큰 정수 (16자리)

_DIGITS = re.compile(r"[0-9]+")


def clamp(value):
    """보유량을 0 ~ MAX 안으로 자른다."""
    return max(0, min(MAX, int(value)))


def parse_amount(value):
    """정수 하나로 읽는다 — JSON 정수, 정수로 떨어지는 실수(옛 클라이언트의 1e+21 같은 값),
    숫자만 있는 문자열을 받는다. 그 밖의 모양은 None.

    문자열이 한도보다 길면 끝까지 읽지 않고 MAX보다 큰 값 하나로 본다 — 어차피 clamp에서
    잘리고, 엄청나게 긴 문자열을 정수로 바꾸느라 서버가 붙잡히지 않게 한다."""
    if isinstance(value, bool):
        return None
    if isinstance(value, int):
        return value
    if isinstance(value, float):
        return int(value) if value.is_integer() else None
    if isinstance(value, str) and _DIGITS.fullmatch(value):
        digits = value.lstrip("0") or "0"
        return int(digits) if len(digits) <= MAX_DIGITS else MAX + 1
    return None


def js_safe(obj):
    """응답 JSON에서 브라우저 Number로 정확히 못 담는 정수를 문자열로 바꾼 사본."""
    if isinstance(obj, bool):
        return obj
    if isinstance(obj, int):
        return str(obj) if abs(obj) > JS_SAFE_MAX else obj
    if isinstance(obj, dict):
        return {k: js_safe(v) for k, v in obj.items()}
    if isinstance(obj, (list, tuple)):
        return [js_safe(v) for v in obj]
    return obj
