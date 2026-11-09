// 랭크 구역별 규칙 계산 — 구역·밴픽·3판2선·무기 보유 조건·시즌 무료 무기(0. 설계/4. 랭크 시스템.md "구역별 규칙").
// 표는 config.js의 RANKED_RULES이고, `3. 서버/rank_rules.py`가 같은 표와 같은 공식을 들고 있다(서버가 매칭과
// 참가 조건을 다시 검사한다). 시즌 무료 무기의 공식을 바꾸면 두 파일을 함께 고친다 — 다르면 화면이 보여 주는 무료
// 무기와 서버가 세는 무기가 어긋난다.
//
// slotWeapons — 슬롯별 무기 id 목록 { 1: [...], 2: [...], 3: [...] }. player.js의 loadout 순서 그대로다.

import { WEAPONS, RANKED_RULES } from "./config.js";
import { getRankInfo, seasonAt } from "./ranks.js";

// 그 rankIndex가 규칙표(RANKED_RULES.zones)의 몇째 줄인가 — 0 브론즈~에메랄드, 1 다이아, 2 신화 이상.
export function zoneForRankIndex(rankIndex) {
  const i = RANKED_RULES.zones.findIndex((zone) => rankIndex <= zone.maxRankIndex);
  return i === -1 ? RANKED_RULES.zones.length - 1 : i;
}

// 그 랭크 포인트의 구역 규칙 — { zone(규칙표 줄), matchZone, bans, bestOf, minWeapons }
export function rankedRulesFor(rankPoints) {
  const zone = zoneForRankIndex(getRankInfo(rankPoints).rankIndex);
  return { zone, ...RANKED_RULES.zones[zone] };
}

// 랭크전 참가 조건 중 레벨 · 계정 나이(사용자 확정 — "20레벨 이상 ... 계정이 생성된지 3일") — 못 채운 것만 담아 돌려준다.
// createdAt은 서버가 알려 준 계정 생성 시각(ISO), 모르면 계정 나이는 보지 않는다(판정은 서버가 큐에서 다시 한다).
// { level: { have, need }?, hoursLeft? } — 다 채웠으면 null.
export function rankedEntryShortfall(level, createdAt, now = Date.now()) {
  const out = {};
  if (level < RANKED_RULES.minLevel) out.level = { have: level, need: RANKED_RULES.minLevel };
  const created = createdAt ? Date.parse(createdAt) : NaN;
  if (Number.isFinite(created)) {
    const left = created + RANKED_RULES.minAccountDays * 86400000 - now;
    if (left > 0) out.hoursLeft = Math.max(1, Math.ceil(left / 3600000));
  }
  return Object.keys(out).length ? out : null;
}

// 가격이 없는 기본 무기(돌격소총·핸드건·주먹) — profile.js의 isUnlocked가 공짜로 보는 무기와 같다.
const isFreeDefault = (id) => !WEAPONS[id]?.price && !WEAPONS[id]?.cashPriceWon;

// 이번 시즌 랭크전에서 슬롯마다 하나씩 무료로 쓰게 해 주는 무기 — 시즌 번호로 정해져 모두에게 같다(설계 결정 —
// 관리자가 고를 일이 없게). 기본 무기와 현금 전용 무기(산탄총)는 후보에서 뺀다.
export function seasonFreeWeapons(slotWeapons, seasonNumber = seasonAt().number) {
  const out = {};
  for (const slot of [1, 2, 3]) {
    const pool = slotWeapons[slot].filter((id) => !isFreeDefault(id) && !WEAPONS[id]?.cashPriceWon);
    out[slot] = pool[(seasonNumber * 7 + slot * 3) % pool.length];
  }
  return out;
}

// 슬롯마다 랭크전에서 쓸 수 있는 무기 수 — 가진 무기(기본 무기 포함) + 이번 시즌 무료 무기.
export function rankedWeaponCounts(isUnlocked, slotWeapons, seasonNumber = seasonAt().number) {
  const free = seasonFreeWeapons(slotWeapons, seasonNumber);
  const counts = {};
  for (const slot of [1, 2, 3]) counts[slot] = slotWeapons[slot].filter((id) => isUnlocked(id) || free[slot] === id).length;
  return counts;
}

// 랭크전 무기 조건을 못 채웠으면 { 슬롯: { have, need } }, 채웠으면 null. 모든 랭크에 적용된다(신화부터는 더 많다).
export function rankedWeaponShortfall(isUnlocked, rankPoints, slotWeapons, seasonNumber = seasonAt().number) {
  const need = rankedRulesFor(rankPoints).minWeapons;
  if (!need) return null;
  const have = rankedWeaponCounts(isUnlocked, slotWeapons, seasonNumber);
  const short = {};
  for (const slot of [1, 2, 3]) if (have[slot] < need[slot]) short[slot] = { have: have[slot], need: need[slot] };
  return Object.keys(short).length ? short : null;
}
