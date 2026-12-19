// 업적과 칭호(사용자 요청 — "업적과 칭호 만들어줘", 0. 설계/21. 업적과 칭호.md) — 상태 없는 규칙만 둔다. 단계 · 칭호 · 점수의 원본은
// config.js의 ACHIEVEMENTS · WEAPON_ACHIEVEMENTS · ACHIEVEMENT_POINTS다. 숫자를 세고 깬 단계를 남기는 일은 profile.js(achievementValue ·
// updateAchievements), 화면은 ui.js(업적 창 · 칭호 칩 · 테두리)가 맡는다.
//
// 시즌 칭호와 테두리(사용자 요청, 2026-12 — "프로 및 엘레트 전용 칭호 및 테두리 (시즌 몇 프로 또는 엘리트) 테두리는 색깔에 맞게") —
// 시즌 N에 프로 · 엘리트가 되면 서버가 준다(3. 서버/season_honors.py, "도달하면 바로" — 사용자 확정). id는 "s" + 시즌 번호 + 등급
// ("s1pro" · "s1elite")이고 칭호와 테두리가 같은 id를 쓴다. 가졌는지는 프로필의 seasonHonors({"시즌 번호": "pro" | "elite"})로 본다.
import { ACHIEVEMENTS, ACHIEVEMENT_POINTS, ACHIEVEMENT_GEMS, WEAPON_ACHIEVEMENTS, WEAPONS } from "./config.js";
import { progressKind } from "./weaponProgress.js";

export const ACHIEVEMENT_CATS = ["combat", "rank", "growth", "collection", "weapon"];

// 새로 세기 시작한 기록(이 기능 전에는 남아 있지 않아 0에서 시작한다) — 프로필의 achievements.stats에 쥔다.
// 3. 서버/server.py의 ACHIEVEMENT_STAT_KEYS와 같게 유지한다.
export const ACHIEVEMENT_STAT_KEYS = [
  "wins", "matches", "headshots", "rankedWins", "flawless", "quests", "draws", "dailyBuys", "passBest",
  "duelWins", "teamWins", "shutouts", "clutchWins", "totalDamage", "bestDamage", "bestHeadshots", "rankedMatches", "days", "lastDay",
  "rankedFlawless", "rankedStreak", "rankedBestStreak", "promotions", "bestRankGain", "rankSeasons", "lastRankSeason", "dayStreak", "bestDayStreak", "passQuests", "weaponQuests",
  "eaUpgrades", "eaBest", "eaShardTenths", "eaFinalizes", "eaBreaks", "eaHighBreaks", "eaProtects", "gemsSpent", "shardTrades", "rouletteSpins",
];

// 무기 업적 — 무기마다 하나. 정식 출시 전 무기(adminOnly)는 빠진다(출시되면 저절로 들어온다).
export const weaponAchievementId = (weaponId) => `w${weaponId[0].toUpperCase()}${weaponId.slice(1)}`;
const WEAPON_ACHS = WEAPON_ACHIEVEMENTS.ids
  .filter((weaponId) => WEAPONS[weaponId] && !WEAPONS[weaponId].adminOnly)
  .map((weaponId) => ({
    id: weaponAchievementId(weaponId),
    cat: "weapon",
    stat: "weapon",
    weapon: weaponId,
    tiers: WEAPON_ACHIEVEMENTS.tiers[progressKind(weaponId)] ?? WEAPON_ACHIEVEMENTS.tiers.kills,
    titles: { [WEAPON_ACHIEVEMENTS.titleTier]: WEAPON_ACHIEVEMENTS.titleRarity },
  }));

// 화면 · 점수 · 단계가 쓰는 전체 업적(설정의 업적 + 무기 업적).
export const ALL_ACHIEVEMENTS = [...ACHIEVEMENTS, ...WEAPON_ACHS];

const BY_ID = new Map(ALL_ACHIEVEMENTS.map((def) => [def.id, def]));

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

// 단계 하나의 보석 보상 — 1단계부터 ACHIEVEMENT_GEMS 차례(2 · 3 · 5 · 10 · 20, 사용자 확정). 표보다 단계가 많으면 마지막 값.
export function tierGems(tier) {
  return ACHIEVEMENT_GEMS[Math.min(tier, ACHIEVEMENT_GEMS.length) - 1] ?? 0;
}

// 깬 단계들의 점수 합.
export function achievementPoints(earned) {
  let sum = 0;
  for (const def of ALL_ACHIEVEMENTS) {
    const n = Math.min(def.tiers.length, earned[def.id] ?? 0);
    for (let tier = 1; tier <= n; tier++) sum += tierPoints(tier);
  }
  return sum;
}

export const ACHIEVEMENT_MAX_POINTS = achievementPoints(Object.fromEntries(ALL_ACHIEVEMENTS.map((def) => [def.id, def.tiers.length])));
export const ACHIEVEMENT_TOTAL_TIERS = ALL_ACHIEVEMENTS.reduce((sum, def) => sum + def.tiers.length, 0);

// 업적 칭호 — { id: "kills3", achId: "kills", tier: 3, rarity }. 업적 순서 · 단계 순서대로.
export const TITLES = ALL_ACHIEVEMENTS.flatMap((def) =>
  Object.entries(def.titles ?? {})
    .map(([tier, rarity]) => ({ id: `${def.id}${tier}`, achId: def.id, tier: Number(tier), rarity }))
    .sort((a, b) => a.tier - b.tier));
const TITLE_BY_ID = new Map(TITLES.map((title) => [title.id, title]));

// ── 시즌 칭호 · 테두리 ──────────────────────────────────────────────────────────────
export const SEASON_HONORS = ["pro", "elite"];

// "s12elite" → { season: 12, honor: "elite" }. 시즌 것이 아니면 null.
export function parseSeasonId(id) {
  const m = typeof id === "string" ? /^s(\d{1,5})(pro|elite)$/.exec(id) : null;
  return m ? { season: Number(m[1]), honor: m[2] } : null;
}

export const seasonItemId = (season, honor) => `s${season}${honor}`;

// 시즌 칭호 한 개 — 업적 칭호와 같은 모양에 seasonal · season · honor가 붙는다. 색 등급(rarity)은 랭크 이름 그대로("pro" · "elite").
function seasonTitle(id) {
  const parsed = parseSeasonId(id);
  return parsed ? { id, seasonal: true, season: parsed.season, honor: parsed.honor, rarity: parsed.honor } : null;
}

// 시즌 기록 { "시즌 번호": "pro" | "elite" } — 모양만 맞춘다(서버가 채우는 값).
export function normalizeSeasonHonors(raw) {
  const out = {};
  if (!raw || typeof raw !== "object") return out;
  for (const [key, honor] of Object.entries(raw)) {
    if (/^\d{1,5}$/.test(key) && SEASON_HONORS.includes(honor)) out[String(Number(key))] = honor;
  }
  return out;
}

// 그 시즌 칭호 · 테두리를 가졌나 — 엘리트를 받은 시즌은 프로 것도 가진다.
export function ownsSeasonItem(honors, id) {
  const parsed = parseSeasonId(id);
  if (!parsed) return false;
  const have = honors?.[String(parsed.season)];
  return have === "elite" || (have === "pro" && parsed.honor === "pro");
}

// 업적 창 · 프로필이 보여 줄 시즌 칭호(테두리) 목록 — 가진 시즌 것 + 이번 시즌 것(못 가졌으면 잠김). 최근 시즌이 위, 엘리트가 먼저.
// 지난 시즌에 못 받은 것은 이제 받을 수 없어 보이지 않는다.
export function seasonItems(honors, currentSeason) {
  const seasons = new Set(Object.keys(honors ?? {}).map(Number));
  if (currentSeason > 0) seasons.add(currentSeason);
  return [...seasons]
    .sort((a, b) => b - a)
    .flatMap((season) => ["elite", "pro"].map((honor) => seasonTitle(seasonItemId(season, honor))))
    .filter((item) => item.season === currentSeason || ownsSeasonItem(honors, item.id))
    .map((item) => ({ ...item, earned: ownsSeasonItem(honors, item.id), current: item.season === currentSeason }));
}

export function titleById(id) {
  if (typeof id !== "string") return null;
  return TITLE_BY_ID.get(id) ?? seasonTitle(id);
}

// 그 칭호를 가졌나 — 업적 칭호는 그 단계까지 깼으면, 시즌 칭호는 서버가 준 시즌 기록으로.
export function titleEarned(title, earned, honors) {
  if (!title) return false;
  if (title.seasonal) return ownsSeasonItem(honors, title.id);
  return (earned[title.achId] ?? 0) >= title.tier;
}

// 저장된 값의 모양을 맞춘다 — { earned: { 업적 id: 깬 단계 수 }, seen: { 업적 id: 본 단계 수 }, stats: { 새로 세는 기록 } }.
// 모르는 업적 · 깨진 값은 버리고, 단계 수는 그 업적의 단계 수를 넘지 않는다. 본 단계는 깬 단계를 넘지 않는다.
export function normalizeAchievements(raw) {
  const r = raw && typeof raw === "object" ? raw : {};
  const count = (v, top) => (Number.isInteger(v) ? Math.max(0, Math.min(top, v)) : 0);
  const earned = {};
  const seen = {};
  for (const def of ALL_ACHIEVEMENTS) {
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

// 단 테두리 — 지금은 시즌 프로 · 엘리트 테두리뿐이다.
export function normalizeFrame(raw) {
  return parseSeasonId(raw) ? raw : "";
}
