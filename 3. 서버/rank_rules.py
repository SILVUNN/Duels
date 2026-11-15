"""랭크 구역별 규칙 — 매칭 구역·밴픽·3판2선·무기 보유 조건·참가 조건·시즌 무료 무기(0. 설계/4. 랭크 시스템.md "구역별 규칙").

사용자 확정(2026-11) — "이제부터는 브론즈, 실버, 골드, 루비, 에메랄드는 밴픽만, 다이아, 신화, 마스터, 듀얼, 프로는 밴픽 +
3판 2선", "랭크전은 20레벨 이상에 각 슬롯당 랭크전 무료 무기 포함해서 3개 이상 + 계정이 생성된지 3일이 되야됨".
매칭 구역은 규칙이 같은 둘로 나눴다(사용자 확정 — 한 판 안의 규칙이 늘 같게). 신화 이상은 예전처럼 무기가 더 필요하다
(사용자 확정 — 5·4·5 유지).

| 줄 | 랭크(rankIndex) | 매칭 구역 | 밴픽 | 3판2선 | 슬롯별 최소 무기 |
|---|---|---|---|---|---|
| 0 | 브론즈·실버·골드·루비·에메랄드 (0~4) | 0 | O | — | 1번 3 · 2번 3 · 3번 3 |
| 1 | 다이아 (5) | 1 | O | O | 1번 3 · 2번 3 · 3번 3 |
| 2 | 신화·마스터·듀얼·프로 (6~9) | 1 | O | O | 1번 5 · 2번 4 · 3번 5 |

`1. 게임/src/config.js`의 RANKED_RULES와 `src/rankRules.js`가 같은 표·같은 공식을 들고 있다 — 바꾸면 세 곳을 함께
고친다. 서버가 따로 들고 있는 이유는 매칭(구역)과 참가 조건을 클라이언트 말만 믿고 정하지 않기 위해서다.
"""

import weapon_prices

# 줄마다 (가장 높은 rankIndex, 매칭 구역, 밴픽, 몇 판 중 이기기, 슬롯별 최소 무기 수)
ZONES = (
    (4, 0, True, 1, {1: 3, 2: 3, 3: 3}),
    (5, 1, True, 3, {1: 3, 2: 3, 3: 3}),
    (9, 1, True, 3, {1: 5, 2: 4, 3: 5}),
)
BAN_SECONDS = 30  # 밴 시간 — 양 팀이 동시에 고른다(사용자 확정)
MIN_LEVEL = 20  # 랭크전을 하려면 이 레벨 이상(사용자 확정)
MIN_ACCOUNT_DAYS = 3  # 계정을 만든 지 이만큼 지나야 한다(사용자 확정)
# 일반 매치 — 랭크 규칙이 없다(밴픽 없이 한 판).
NO_RULES = {"zone": 0, "row": 0, "bans": False, "bestOf": 1, "minWeapons": None}

# 슬롯별 무기 — `1. 게임/src/player.js`의 loadout 배열과 같은 목록·같은 순서다(2. 개발/scripts/check-loadout.mjs가
# 어긋나지 않았는지 검사한다). 단, 정식 출시 전 무기(config.js의 adminOnly — 스토퍼)는 넣지 않는다 — 넣으면 시즌 무료 무기를
# 고르는 목록 길이가 달라져 시즌 중간에 무료 무기가 바뀌고, 밴픽에도 보인다(src/main.js의 slotWeaponIds도 같은 이유로 뺀다).
SLOT_WEAPONS = {
    1: ("assaultRifle", "burstRifle", "sniper", "rpg", "paintballGun", "flamethrower", "minigun", "shotgun", "bow", "bombLauncher"),
    2: ("handgun", "spray", "strongGun", "doubleHandgun", "warhorn"),
    3: ("fist", "medkit", "grenade", "knife", "scythe", "spring", "c4"),
}


def _row_for(rank_index):
    for row, zone in enumerate(ZONES):
        if rank_index <= zone[0]:
            return row
    return len(ZONES) - 1


def zone_for(rank_index):
    """매칭 구역 — 같은 구역끼리만 만난다(브론즈~에메랄드 / 다이아 이상)."""
    return ZONES[_row_for(rank_index)][1]


def rules_for(rank_index):
    row = _row_for(rank_index)
    _top, zone, bans, best_of, need = ZONES[row]
    return {"zone": zone, "row": row, "bans": bans, "bestOf": best_of, "minWeapons": need}


def _is_free_default(weapon_id):
    """가격이 없는 기본 무기(돌격소총·핸드건·주먹) — 모든 계정이 처음부터 가진다(src/profile.js의 isUnlocked와 같다)."""
    return weapon_id not in weapon_prices.WEAPON_GEM_PRICES and weapon_id not in weapon_prices.WEAPON_CASH_PRICES_WON


def season_free_weapons(season_number):
    """이번 시즌 랭크전에서 슬롯마다 하나씩 무료로 쓰게 해 주는 무기 — 시즌 번호로 정해져 모두에게 같다.
    기본 무기와 현금 전용 무기(산탄총)는 후보에서 뺀다. src/rankRules.js의 seasonFreeWeapons와 같은 공식이다."""
    out = {}
    for slot, ids in SLOT_WEAPONS.items():
        pool = [w for w in ids if not _is_free_default(w) and w not in weapon_prices.WEAPON_CASH_PRICES_WON]
        out[slot] = pool[(season_number * 7 + slot * 3) % len(pool)]
    return out


def weapon_counts(unlocked, season_number):
    """슬롯마다 랭크전에서 쓸 수 있는 무기 수 — 가진 무기 + 기본 무기 + 이번 시즌 무료 무기."""
    owned = set(unlocked or [])
    free = season_free_weapons(season_number)
    return {
        slot: sum(1 for w in ids if w in owned or _is_free_default(w) or free[slot] == w)
        for slot, ids in SLOT_WEAPONS.items()
    }


def missing_weapons(unlocked, rank_index, season_number):
    """랭크전 참가 조건을 못 채웠으면 {슬롯: (가진 수, 필요한 수)}, 채웠으면 None."""
    need = rules_for(rank_index)["minWeapons"]
    if not need:
        return None
    have = weapon_counts(unlocked, season_number)
    short = {slot: (have[slot], n) for slot, n in need.items() if have[slot] < n}
    return short or None
