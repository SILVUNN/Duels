"""패스(무료 트랙 · 로얄 트랙 · 얼티밋 트랙) — 유료 트랙 소유와 루비로 사기.

사용자 요청 — "패스라는 거를 만들어줘. 무료 트랙은 공짜로 얻을수 있고, 위에 로얄 트랙은
20000원 으로 살수 있어. 이 패스는 1달마다 리셋되고 ... 로얄 패스 사려면 루비 5개 필요해".
규칙 원본은 `0. 설계/13. 패스.md`.

## 왜 로얄 소유만 서버가 쥐나

토큰·패스 레벨·보상 수령·일일 패스 퀘스트·루비 뽑기는 다른 진행 상황(경험치·보석·일일
퀘스트)과 같은 신뢰 모델이다 — 클라이언트(`1. 게임/src/profile.js`)가 계산하고 서버는 모양만
검사해 저장한다(2. 개발/3. 서버 기술 선택.md "신뢰 모델").

**로얄 트랙 소유(`passRoyalMonth`)만은 예외**다. 돈(토스페이먼츠) 또는 루비를 내고 사는 것이라,
클라이언트가 이 값을 써 넣을 수 있으면 결제 없이 로얄을 켤 수 있다. 그래서:

  1. 프로필 저장(`server.py`의 handle_save_profile)은 클라이언트가 보낸 값을 버리고 **DB에 있던
     값을 그대로 지킨다**.
  2. 값을 바꾸는 길은 둘뿐이다 — 현금 결제 승인(`payments.confirm_order`, kind='pass')과
     루비 결제(`buy_royal_with_rubies`). 둘 다 바뀐 프로필 전체를 돌려주고, 클라이언트는 그걸
     받아들인다(`profile.js`의 adoptServerProfile).

`passRoyalMonth`는 로얄을 산 **달(KST, "YYYY-MM")** 하나다. 달이 바뀌면 값이 그대로여도 이번
달과 다르니 저절로 로얄이 아니게 된다 — 패스는 매달 리셋되고, 로얄도 매달 새로 산다.
지난달 값을 지우지 않고 두는 이유: 달이 바뀐 직후 클라이언트가 지난달의 받지 않은 로얄 보상을
자동으로 챙겨 줄 때(profile.js의 ensurePassReset) "지난달에 로얄이었나"를 알아야 한다.

얼티밋(`passUltimateMonth`)도 똑같이 서버가 쥔다(사용자 확정 — "로얄 패스 위에 얼티밋 패스가 생긴다.
이거는 루비 15개 또는 4만원"). 얼티밋을 사면 로얄도 함께 켜진다(`grant_ultimate`) — 상위 패스를 샀는데
아래 트랙이 잠겨 있으면 이상하다(설계 결정). 이미 로얄이어도 값은 같다(할인하지 않는다).
"""

import json
import sqlite3
from datetime import datetime
from zoneinfo import ZoneInfo

KST = ZoneInfo("Asia/Seoul")

# 로얄 트랙 가격 — 클라이언트 표시값은 `1. 게임/src/config.js`의 PASS(royalCashPriceWon /
# royalRubyPrice)에 같은 숫자로 있다. 실제로 받는 금액·개수는 언제나 여기 값이다(클라이언트가
# 가격을 말하지 않는다 — 보석·코인 현질과 같은 원칙, payments.py 참고).
ROYAL_PRICE_KRW = 20000  # 사용자 확정 — "로얄 트랙은 20000원 으로 살수 있어"
ROYAL_PRICE_RUBIES = 5   # 사용자 확정 — "로얄 패스 사려면 루비 5개 필요해"
ULTIMATE_PRICE_KRW = 40000   # 사용자 확정 — "얼티밋 패스 ... 루비 15개 또는 4만원"
ULTIMATE_PRICE_RUBIES = 15

_db_path = None


def init(db_path):
    global _db_path
    _db_path = db_path


def current_month():
    """이번 패스의 달 — 한국 표준시 기준 "YYYY-MM". 매달 1일 0시(KST)에 바뀐다."""
    return datetime.now(KST).strftime("%Y-%m")


def is_royal(profile):
    return isinstance(profile, dict) and profile.get("passRoyalMonth") == current_month()


def grant_royal(profile):
    """이번 달 로얄을 켠다 — 결제 승인과 루비 결제가 같은 줄을 쓴다."""
    profile["passRoyalMonth"] = current_month()
    return profile


def is_ultimate(profile):
    return isinstance(profile, dict) and profile.get("passUltimateMonth") == current_month()


def grant_ultimate(profile):
    """이번 달 얼티밋을 켠다 — 로얄도 함께 켠다."""
    profile["passUltimateMonth"] = current_month()
    return grant_royal(profile)


def check_cash_purchasable(username, tier="royal"):
    """현금 결제 주문을 만들기 전에 — 이미 가진 패스면 결제창을 열지 않는다. 얼티밋이 있으면 로얄도 켜져 있다."""
    conn = sqlite3.connect(str(_db_path))
    conn.row_factory = sqlite3.Row
    try:
        row = conn.execute("SELECT data FROM profiles WHERE username = ?", (username,)).fetchone()
    finally:
        conn.close()
    if row is None:
        return "프로필을 찾을 수 없습니다."
    profile = json.loads(row["data"])
    if tier == "ultimate" and is_ultimate(profile):
        return "이번 달 얼티밋 패스를 이미 가지고 있습니다."
    if tier == "royal" and is_royal(profile):
        return "이번 달 로얄 패스를 이미 가지고 있습니다."
    return None


def _buy_with_rubies(username, price, owned, grant, name):
    """루비로 이번 달 유료 트랙을 산다. 성공하면 (바뀐 프로필, None), 아니면 (None, 오류 문구).

    루비 개수는 클라이언트가 계산해 저장해 둔 값을 그대로 쓴다(루비 뽑기는 클라이언트가 한다 —
    룰렛과 같은 신뢰 모델). 그래서 부르는 쪽(main.js)은 이 요청 **전에** 저장을 끝까지 보내야
    한다(profile.flushSave) — 방금 뽑은 루비가 아직 서버에 없으면 "루비가 모자랍니다"가 뜬다.
    """
    conn = sqlite3.connect(str(_db_path))
    conn.row_factory = sqlite3.Row
    try:
        conn.execute("BEGIN IMMEDIATE")
        row = conn.execute("SELECT data FROM profiles WHERE username = ?", (username,)).fetchone()
        if row is None:
            conn.rollback()
            return None, "프로필을 찾을 수 없습니다."
        profile = json.loads(row["data"])
        if owned(profile):
            conn.rollback()
            return None, f"이번 달 {name}를 이미 가지고 있습니다."
        rubies = int(profile.get("rubies", 0) or 0)
        if rubies < price:
            conn.rollback()
            return None, f"루비가 모자랍니다 ({rubies}/{price})."
        profile["rubies"] = rubies - price
        grant(profile)
        conn.execute("UPDATE profiles SET data = ? WHERE username = ?", (json.dumps(profile), username))
        conn.commit()
        return profile, None
    except sqlite3.Error:
        conn.rollback()
        return None, f"{name}를 사지 못했습니다. 잠시 뒤 다시 시도해 주세요."
    finally:
        conn.close()


def buy_royal_with_rubies(username):
    return _buy_with_rubies(username, ROYAL_PRICE_RUBIES, is_royal, grant_royal, "로얄 패스")


def buy_ultimate_with_rubies(username):
    return _buy_with_rubies(username, ULTIMATE_PRICE_RUBIES, is_ultimate, grant_ultimate, "얼티밋 패스")


def _int_list(value, low, high):
    if not isinstance(value, list):
        return []
    out = []
    for v in value:
        if isinstance(v, bool) or not isinstance(v, int):
            continue
        if low <= v <= high and v not in out:
            out.append(v)
    return out


def _str_list(value, limit=50):
    if not isinstance(value, list):
        return []
    return [v for v in value if isinstance(v, str) and len(v) <= 64][:limit]


def default_pass():
    return {
        "month": "",
        "tokens": 0,
        "claimedFree": [],
        "claimedRoyal": [],
        "claimedUltimate": [],
        "skinPicks": {"free": "", "royal": "", "ultimate": ""},  # 50레벨에서 고른 스킨(0. 설계/13. 패스.md)
        "daily": {"date": "", "ids": [], "progress": {}, "done": [], "streak": 0},
    }


def normalize_pass(value):
    """클라이언트가 보낸 패스 진행 상황의 모양을 맞춘다 — 깨진 칸은 **기본값으로 되돌린다**.

    다른 칸(quests 등)은 모양이 틀리면 저장 전체를 거부하지만, 패스는 새로 생긴 덩어리라 옛
    클라이언트·부분적으로 깨진 값이 프로필 저장 전체(레벨·보석·무기)를 막으면 안 된다.
    수치 계산은 클라이언트가 하고(신뢰 모델), 여기는 범위와 타입만 본다.
    """
    base = default_pass()
    if not isinstance(value, dict):
        return base
    month = value.get("month")
    if isinstance(month, str) and len(month) <= 7:
        base["month"] = month
    tokens = value.get("tokens")
    if isinstance(tokens, int) and not isinstance(tokens, bool):
        base["tokens"] = max(0, min(100000, tokens))
    base["claimedFree"] = _int_list(value.get("claimedFree"), 1, 1000)
    base["claimedRoyal"] = _int_list(value.get("claimedRoyal"), 1, 1000)
    base["claimedUltimate"] = _int_list(value.get("claimedUltimate"), 1, 1000)
    picks = value.get("skinPicks")
    if isinstance(picks, dict):
        for track in base["skinPicks"]:
            pick = picks.get(track)
            if isinstance(pick, str) and len(pick) <= 64:
                base["skinPicks"][track] = pick
    daily = value.get("daily")
    if isinstance(daily, dict):
        date = daily.get("date")
        if isinstance(date, str) and len(date) <= 10:
            base["daily"]["date"] = date
        base["daily"]["ids"] = _str_list(daily.get("ids"), 10)
        base["daily"]["done"] = _str_list(daily.get("done"), 10)
        progress = daily.get("progress")
        if isinstance(progress, dict):
            base["daily"]["progress"] = {
                k: v for k, v in list(progress.items())[:20]
                if isinstance(k, str) and len(k) <= 64
                and isinstance(v, (int, float)) and not isinstance(v, bool) and 0 <= v <= 10_000_000
            }
        streak = daily.get("streak")
        if isinstance(streak, int) and not isinstance(streak, bool):
            base["daily"]["streak"] = max(0, min(1000, streak))
    return base
