// 무기 진행도(사용자 요청, 0. 설계/18. 무기 진행도.md) — 상태 없는 계산만 모은다. 무기마다 센 수와 받은 단계 수는 profile.js가
// 쥐고(state.weaponProgress), 화면은 weaponProgressScreen.js가 그린다. 단계 · 보상 숫자는 config.js의 WEAPON_PROGRESS가 원본이다.

import { WEAPONS, SKINS, WEAPON_PROGRESS, skinObtainable } from "./config.js";

// 무엇을 세나 — "쏘는 총은 킬수로, 던지는거, 투척용, 쓰는 용이 쓴 횟수로"(사용자 확정).
//   uses  던지는 것(수류탄 · 스토퍼), 까는 것(지뢰), 쓰는 것(메디킷 · 워혼 · 스프링) — 쓸 때마다 1
//   kills 그 밖의 전부(총, 주먹 · 칼 · 낫) — 그 무기로 막타를 친 처치마다 1
// 스프링은 근접 판정이 있지만 점프용 도구라 쓴 횟수로 센다(설계 결정 — 처치로 세면 거의 오르지 않는다).
// 기준 변경(사용자 요청, 2026-12 — "스토퍼: 상대를 묶은 횟수, 지뢰: 상대가 밟은 횟수") — 무기 정의의 progressBy가 있으면 그것이다:
//   binds    스토퍼 — 내 올가미가 상대를 묶을 때마다 1(던지기만 하고 빗나가면 세지 않는다)
//   triggers 지뢰 — 상대가 내 지뢰를 밟아 터질 때마다 1(깔기만 해서는 세지 않는다)
// 그 뒤 다시(사용자 요청 — "수류탄은 맞춘 횟수, 낫은 대쉬 횟수"):
//   hits     수류탄 — 터져서 상대에게 피해가 들어갈 때마다 1(상대 한 명마다)
//   dashes   낫 — 대쉬(특수 공격)를 쓸 때마다 1(낫으로 친 처치는 더는 세지 않는다)
// 바꾸기 전에 쌓인 수(던진 · 깐 횟수)는 그대로 둔다(받은 단계 보상을 되돌리지 않게 — 설계 결정).
export function progressKind(weaponId) {
  const def = WEAPONS[weaponId];
  if (!def) return "kills";
  if (def.progressBy) return def.progressBy;
  return def.throwable || def.placeable || def.heal || def.speedBoost || def.launchSelf ? "uses" : "kills";
}

// 종류마다 붙는 글자(언어 키) — 짧은 단위 · 긴 설명 · 리더보드 표 머리 · 리더보드 "N…" 문구.
export const PROGRESS_LABELS = {
  kills: { unit: "wpKindKills", long: "wpKindKillsLong", col: "leaderboardColKills", count: "leaderboardWeaponKills" },
  uses: { unit: "wpKindUses", long: "wpKindUsesLong", col: "leaderboardColUses", count: "leaderboardWeaponUses" },
  binds: { unit: "wpKindBinds", long: "wpKindBindsLong", col: "leaderboardColBinds", count: "leaderboardWeaponBinds" },
  triggers: { unit: "wpKindTriggers", long: "wpKindTriggersLong", col: "leaderboardColTriggers", count: "leaderboardWeaponTriggers" },
  hits: { unit: "wpKindHits", long: "wpKindHitsLong", col: "leaderboardColHits", count: "leaderboardWeaponHits" },
  dashes: { unit: "wpKindDashes", long: "wpKindDashesLong", col: "leaderboardColDashes", count: "leaderboardWeaponDashes" },
};
export const progressLabels = (kind) => PROGRESS_LABELS[kind] ?? PROGRESS_LABELS.kills;

const FIXED = WEAPON_PROGRESS.milestones;
const LAST = FIXED[FIXED.length - 1];

// index번째 단계(0부터) — 정해 둔 단계가 끝나면 repeatEvery마다 repeatShards가 끝없이 이어진다.
export function progressMilestone(index) {
  if (index < FIXED.length) return FIXED[index];
  const extra = index - FIXED.length + 1;
  return { at: LAST.at + extra * WEAPON_PROGRESS.repeatEvery, shards: WEAPON_PROGRESS.repeatShards };
}

// count까지 닿은 단계 수 — 반복 구간은 셈으로 바로 낸다(관리자 계정의 큰 수에서도 한 번에).
export function milestonesReached(count) {
  let n = 0;
  while (n < FIXED.length && count >= FIXED[n].at) n++;
  if (n < FIXED.length) return n;
  return n + Math.floor((count - LAST.at) / WEAPON_PROGRESS.repeatEvery);
}

// 단계 보상으로 나올 수 있는 그 무기 · 그 등급의 스킨 — 패스와 같은 기준으로 뽑기 전용(달빛 뽑기의 drawOnly)과 출시 전 무기의
// 스킨은 빠진다(설계 결정 — 뽑기 전용 스킨은 뽑기에서만 나온다는 규칙을 지킨다).
export function progressSkinPool(weaponId, rarity) {
  return SKINS.filter((s) => s.weaponId === weaponId && s.rarity === rarity && !s.drawOnly && skinObtainable(s));
}

// 스킨 대신 받는 조각(그 등급을 다 가졌거나 하나도 없을 때).
export function progressSkinFallback(rarity) {
  return WEAPON_PROGRESS.skinFallbackShards[rarity] ?? 0;
}

// 저장된 값의 모양을 맞춘다 — { 무기 id: { count, claimed } }. 모르는 무기 · 깨진 칸은 버리고, 받은 단계가 닿은 단계보다 많으면 줄인다.
export function normalizeWeaponProgress(raw) {
  const out = {};
  if (!raw || typeof raw !== "object") return out;
  for (const [id, v] of Object.entries(raw)) {
    if (!WEAPONS[id] || !v || typeof v !== "object") continue;
    const count = Math.max(0, Math.floor(Number(v.count) || 0));
    const claimed = Math.min(milestonesReached(count), Math.max(0, Math.floor(Number(v.claimed) || 0)));
    if (count > 0 || claimed > 0) out[id] = { count, claimed };
  }
  return out;
}
