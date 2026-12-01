// 업적과 칭호(사용자 요청 — "업적과 칭호 만들어줘", 0. 설계/21. 업적과 칭호.md) — 상태 없는 규칙만 둔다. 단계 · 칭호 · 점수의 원본은
// config.js의 ACHIEVEMENTS · ACHIEVEMENT_POINTS다. 숫자를 세고 깬 단계를 남기는 일은 profile.js(achievementValue ·
// updateAchievements), 화면은 ui.js(업적 창 · 칭호 칩)가 맡는다.
import { ACHIEVEMENTS, ACHIEVEMENT_POINTS } from "./config.js";

export const ACHIEVEMENT_CATS = ["combat", "rank", "growth", "collection"];

// 새로 세기 시작한 기록(이 기능 전에는 남아 있지 않아 0에서 시작한다) — 프로필의 achievements.stats에 쥔다.
export const ACHIEVEMENT_STAT_KEYS = ["wins", "matches", "headshots", "rankedWins", "flawless", "quests", "draws", "dailyBuys", "passBest"];

const BY_ID = new Map(ACHIEVEMENTS.map((def) => [def.id, def]));

export function achievementById(id) {
  return BY_ID.get(id) ?? null;
}

// 값이 몇 단계까지 닿았나(0 = 아직 없음).
export function tiersReached(def, value) {
  let n = 0;
  for (const need of def.tiers) {
    if (value >= need) n += 1;
    else break;
  }
  return n;
}

// 단계 하나의 점수 — 1단계부터 ACHIEVEMENT_POINTS 차례. 표보다 단계가 많으면 마지막 값.
export function tierPoints(tier) {
  return ACHIEVEMENT_POINTS[Math.min(tier, ACHIEVEMENT_POINTS.length) - 1] ?? 0;
}

// 깬 단계들의 점수 합.
export function achievementPoints(earned) {
  let sum = 0;
  for (const def of ACHIEVEMENTS) {
    const n = Math.min(def.tiers.length, earned[def.id] ?? 0);
    for (let tier = 1; tier <= n; tier++) sum += tierPoints(tier);
  }
  return sum;
}

export const ACHIEVEMENT_MAX_POINTS = achievementPoints(Object.fromEntries(ACHIEVEMENTS.map((def) => [def.id, def.tiers.length])));
export const ACHIEVEMENT_TOTAL_TIERS = ACHIEVEMENTS.reduce((sum, def) => sum + def.tiers.length, 0);

// 칭호 — { id: "kills3", achId: "kills", tier: 3, rarity }. 업적 순서 · 단계 순서대로.
export const TITLES = ACHIEVEMENTS.flatMap((def) =>
  Object.entries(def.titles ?? {})
    .map(([tier, rarity]) => ({ id: `${def.id}${tier}`, achId: def.id, tier: Number(tier), rarity }))
    .sort((a, b) => a.tier - b.tier));
const TITLE_BY_ID = new Map(TITLES.map((title) => [title.id, title]));

export function titleById(id) {
  return typeof id === "string" ? TITLE_BY_ID.get(id) ?? null : null;
}

// 그 단계까지 깼으면 그 칭호를 가진다.
export function titleEarned(title, earned) {
  return Boolean(title) && (earned[title.achId] ?? 0) >= title.tier;
}

// 저장된 값의 모양을 맞춘다 — { earned: { 업적 id: 깬 단계 수 }, seen: { 업적 id: 본 단계 수 }, stats: { 새로 세는 기록 } }.
// 모르는 업적 · 깨진 값은 버리고, 단계 수는 그 업적의 단계 수를 넘지 않는다. 본 단계는 깬 단계를 넘지 않는다.
export function normalizeAchievements(raw) {
  const r = raw && typeof raw === "object" ? raw : {};
  const count = (v, top) => (Number.isInteger(v) ? Math.max(0, Math.min(top, v)) : 0);
  const earned = {};
  const seen = {};
  for (const def of ACHIEVEMENTS) {
    const e = count(r.earned?.[def.id], def.tiers.length);
    if (e) earned[def.id] = e;
    const s = Math.min(e, count(r.seen?.[def.id], def.tiers.length));
    if (s) seen[def.id] = s;
  }
  const stats = {};
  for (const key of ACHIEVEMENT_STAT_KEYS) stats[key] = count(r.stats?.[key], 1_000_000_000);
  return { earned, seen, stats };
}

export function normalizeTitle(raw) {
  return titleById(raw) ? raw : "";
}
