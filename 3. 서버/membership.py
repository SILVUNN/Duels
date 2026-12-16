"""멤버십 — 프리미엄 · 프로(0. 설계/26. 멤버십.md).

사용자 확정(2026-12): "가지고 있을수 있는 커스텀 배경의 수는 최대 5개지만, 프리미엄에 가입하면 최대 10개, 프로는 최대 15개, 또한 얼리엑세스
보호권이 하루에 살수 있는게 최대 3개에서 5개, 프로는 10개, 또한 전용 마크도 생긴다. 프리미엄은 하루에 보석 5개, 프로는 하루에 10개이다.
가격은 프리미엄은 10000원, 프로는 25000원".

- 현금(토스페이먼츠)으로만 산다 — 주문 · 승인은 payments.py(kind "membership", weapon_id 칸에 등급).
- 한 번 사면 **30일**(설계 결정). 이미 같은 등급이 남아 있으면 그 끝에서 30일을 더 늘린다. 등급마다 끝나는 때를 따로 쥐어서, 프리미엄이
  남은 채로 프로를 사도 프리미엄 날짜는 사라지지 않는다(프로가 끝나면 남은 프리미엄으로 돌아간다).
- 매일 보석 — 멤버십이 켜진 날 처음 프로필을 받을 때(로그인 · 메뉴의 주기 조회) 그날 몫을 지급 누계(gemGrants)에 더한다. 산 날도 바로 준다.
  같은 날 프리미엄을 받은 뒤 프로로 올리면 그날은 차이만 더 준다(그날 준 수 — dailyGiven).
  접속하지 않은 날 몫은 쌓이지 않는다(설계 결정 — 매일 접속 보상).
- 관리자 페이지에서 줄 수도 있다(사용자 요청 — "관리자 페이지에서 멤버십을 줄수 있다") — 일 수를 정해 늘리고(grant의 days), 해제(revoke)도 된다.
- 프로필의 "membership"은 **서버만** 바꾼다 — 게임이 저장하며 보낸 값은 버리고 서버 값을 둔다(server.py의 handle_save_profile).
"""

import sqlite3
import time
from datetime import datetime
from zoneinfo import ZoneInfo

import currency

KST = ZoneInfo("Asia/Seoul")
DAY_MS = 24 * 60 * 60 * 1000

# 1. 게임/src/config.js의 MEMBERSHIP과 같게 유지한다.
# 자기소개 글자 수(bio_max) · 진열장 칸 수(showcase_max)도 등급마다 다르다(사용자 확정 — "프리미엄: 자기소개 글: 80자, 프로:100자, …
# 진열: 둘다 5개"). 오늘의 상점 칸 수(일반 3 · 프리미엄 4 · 프로 5)는 게임이 뽑으므로 config.js에만 있다.
TIERS = {
    "premium": {"price": 10000, "days": 30, "daily_gems": 5, "custom_max": 10, "protect_buys": 5, "bio_max": 80, "showcase_max": 5},
    "pro": {"price": 25000, "days": 30, "daily_gems": 10, "custom_max": 15, "protect_buys": 10, "bio_max": 100, "showcase_max": 5},
}
BASE = {"custom_max": 5, "protect_buys": 3, "bio_max": 60, "showcase_max": 4}

_db_path = None


def init(db_path):
    global _db_path
    _db_path = str(db_path)


def now_ms():
    return int(time.time() * 1000)


def today_kst():
    return datetime.now(KST).date().isoformat()


def normalize(value):
    v = value if isinstance(value, dict) else {}

    def ms(x):
        return x if isinstance(x, int) and not isinstance(x, bool) and 0 <= x < 10 ** 15 else 0

    day = v.get("dailyDay")
    given = v.get("dailyGiven")
    return {
        "premiumUntil": ms(v.get("premiumUntil")),
        "proUntil": ms(v.get("proUntil")),
        "dailyDay": day if isinstance(day, str) and len(day) == 10 else "",
        # 그날 준 보석 수 — 같은 날 프리미엄에서 프로로 올리면 차이(5개)만 더 준다.
        "dailyGiven": given if isinstance(given, int) and not isinstance(given, bool) and 0 <= given <= 1000 else 0,
    }


def tier_of(profile, at=None):
    """지금 켜진 등급 — "pro" | "premium" | None. 프로가 남아 있으면 프로."""
    m = normalize((profile or {}).get("membership"))
    at = now_ms() if at is None else at
    if m["proUntil"] > at:
        return "pro"
    if m["premiumUntil"] > at:
        return "premium"
    return None


def perk(profile, key):
    tier = tier_of(profile)
    return TIERS[tier][key] if tier else BASE[key]


def grant(profile, tier, at=None, days=None):
    """결제가 승인되면 그 등급을 30일 늘린다(남아 있으면 그 끝에서). 관리자 지급은 일 수를 정해 준다(days)."""
    if tier not in TIERS:
        return False
    at = now_ms() if at is None else at
    days = TIERS[tier]["days"] if days is None else days
    m = normalize(profile.get("membership"))
    key = "proUntil" if tier == "pro" else "premiumUntil"
    m[key] = max(m[key], at) + days * DAY_MS
    profile["membership"] = m
    return True


def revoke(profile, tier, at=None):
    """관리자 해제 — 그 등급을 지금 끝낸다(다른 등급의 남은 기간은 그대로). 켜져 있었으면 True. 이미 준 보석은 거두지 않는다."""
    if tier not in TIERS:
        return False
    at = now_ms() if at is None else at
    m = normalize(profile.get("membership"))
    key = "proUntil" if tier == "pro" else "premiumUntil"
    was_on = m[key] > at
    m[key] = 0
    profile["membership"] = m
    return was_on


def daily_grant(profile, at=None):
    """오늘(KST) 몫의 보석을 아직 안 줬으면 지급 누계에 더한다. 줬으면 True."""
    tier = tier_of(profile, at)
    if not tier:
        return False
    m = normalize(profile.get("membership"))
    today = today_kst()
    given = m["dailyGiven"] if m["dailyDay"] == today else 0
    gems = TIERS[tier]["daily_gems"] - given
    if gems <= 0:
        return False
    m["dailyDay"], m["dailyGiven"] = today, given + gems
    profile["membership"] = m
    profile["gemGrants"] = currency.clamp(int(currency.parse_amount(profile.get("gemGrants", 0) or 0) or 0) + gems)
    return True


def marks_of(usernames):
    """이름 목록 → {이름: "premium" | "pro"}(켜진 사람만). 이름 옆 전용 마크(/api/club-tags 응답의 marks)."""
    names = [u for u in dict.fromkeys(usernames) if isinstance(u, str) and u][:200]
    if not names or not _db_path:
        return {}
    conn = sqlite3.connect(_db_path)
    conn.row_factory = sqlite3.Row
    try:
        rows = conn.execute(
            "SELECT username, json_extract(data, '$.membership.premiumUntil') AS pu, json_extract(data, '$.membership.proUntil') AS pr"
            f" FROM profiles WHERE username IN ({','.join('?' * len(names))})",
            names,
        ).fetchall()
    except sqlite3.OperationalError:
        return {}
    finally:
        conn.close()
    at = now_ms()
    out = {}
    for r in rows:
        tier = tier_of({"membership": {"premiumUntil": r["pu"], "proUntil": r["pr"]}}, at)
        if tier:
            out[r["username"]] = tier
    return out
