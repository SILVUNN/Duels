// 패스(0. 설계/13. 패스.md) — 상태 없는 계산만 모은다: 보상표, 토큰 → 레벨, 이번 달·오늘 열쇠,
// 일일 패스 퀘스트 뽑기. 진행 상황(토큰·수령·퀘스트 진행도)은 profile.js가 쥐고 저장한다.

import { PASS, PASS_QUESTS, SKINS, SKIN_RARITIES, skinObtainable } from "./config.js";

// 화면에 늘어놓는 순서도 이 순서다 — 쉬운 것부터.
export const PASS_GRADES = ["easy", "normal", "hard", "extreme", "impossible"];

// 100레벨 × 10토큰. 이보다 많이 모은 토큰은 쓸 데가 없어 여기서 멈춘다.
export const PASS_MAX_TOKENS = PASS.levels * PASS.tokensPerLevel;

// 트랙("free" | "royal" | "ultimate")의 그 레벨 보상 — { gems, coins, draws } 또는 빈 칸이면 null. 보석·코인은 위에서부터
// 보고 레벨이 every로 나누어떨어지는 첫 규칙을 쓰고(config.js의 PASS.rewards), 스킨 뽑기는 따로 더해지는 보너스(PASS.bonus)다.
// 규칙은 every 대신 level로 그 레벨 하나만 가리킬 수 있다. 스킨을 고르는 레벨(PASS.skinReward — 50레벨)은 보상표에 없는
// 칸이다 — 받았는지는 pass.skinPicks로 따로 세고, 그 칸의 뽑기(passBonusDraws)는 스킨을 받을 때 함께 준다.
function ruleMatches(rule, level) {
  return rule.level ? rule.level === level : level % rule.every === 0;
}

export function passBonusDraws(track, level) {
  return (PASS.bonus?.[track] ?? [])
    .filter((b) => ruleMatches(b, level))
    .reduce((sum, b) => sum + (b.draws ?? 0), 0);
}

export function passRewardFor(track, level) {
  if (level === PASS.skinReward.level) return null;
  const rule = (PASS.rewards[track] ?? []).find((r) => ruleMatches(r, level));
  const reward = { gems: rule?.gems ?? 0, coins: rule?.coins ?? 0, draws: passBonusDraws(track, level) };
  return reward.gems || reward.coins || reward.draws ? reward : null;
}

// 한 트랙을 끝까지 채우면 받는 합 — 패스 상자의 숫자 칩(보석 · 코인 · 뽑기)에 쓴다. 50레벨(스킨 칸)의 뽑기도 센다.
export function passTrackTotals(track) {
  let gems = 0;
  let coins = 0;
  let draws = passBonusDraws(track, PASS.skinReward.level);
  for (let level = 1; level <= PASS.levels; level++) {
    const r = passRewardFor(track, level);
    if (r) { gems += r.gems; coins += r.coins; draws += r.draws; }
  }
  return { gems, coins, draws };
}

export function passLevelFor(tokens) {
  return Math.min(PASS.levels, Math.floor(Math.max(0, tokens) / PASS.tokensPerLevel));
}

// 한국 표준시 날짜 "YYYY-MM-DD" — 기기 시간대와 무관하게(profile.js의 todayKeyKST와 같은 방법).
export function kstDateKey(date = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul" }).format(date);
}

// 이번 패스의 달 "YYYY-MM" — 서버(3. 서버/battle_pass.py의 current_month)와 같은 기준이다.
export function kstMonthKey(date = new Date()) {
  return kstDateKey(date).slice(0, 7);
}

// 그 달 패스가 끝나는 시각(다음 달 1일 0시 KST, epoch ms).
export function passResetAt(monthKey) {
  const [y, m] = monthKey.split("-").map(Number);
  const nextY = m === 12 ? y + 1 : y;
  const nextM = m === 12 ? 1 : m + 1;
  return Date.parse(`${nextY}-${String(nextM).padStart(2, "0")}-01T00:00:00+09:00`);
}

// 다음 날 0시 KST — 일일 패스 퀘스트가 바뀌는 시각.
export function passDailyResetAt(dateKey) {
  return Date.parse(`${dateKey}T00:00:00+09:00`) + 86400000;
}

function hashString(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h;
}

// 50레벨 스킨 선택에서 다 가진 등급의 대체 보상을 받았다는 표시 — pass.skinPicks[track]에 스킨 id 대신 들어간다.
export const PASS_SKIN_GEMS = "#gems";

// 다 가졌을 때 대신 주는 보석 — 그 등급 스킨의 상점 가격(룰렛의 "스킨 칸" 대체 보상과 같은 생각).
export function passSkinFallbackGems(track) {
  return SKIN_RARITIES[PASS.skinReward.rarities[track]]?.price ?? 0;
}

// 50레벨 스킨 후보 — 그 등급 스킨을 계정·달·트랙으로 정해지는 순서로 늘어놓고, 안 가진 것의 앞에서
// 3개를 쓴다. 저장 없이 계산만 하므로 새로고침해도 후보가 바뀌지 않고(다시 뽑기가 안 된다), 후보 하나를
// 룰렛 · 뽑기로 받으면 그 자리만 다음 스킨으로 채워진다. 해시가 스킨 id부터 먹어야 순서가 고르게 섞인다.
export function passSkinChoices(username, month, track, isOwned) {
  const rarity = PASS.skinReward.rarities[track];
  const rank = new Map(SKINS.map((skin) => [skin.id, hashString(`${skin.id}:${username}:${month}:${track}`)]));
  return SKINS
    .filter((skin) => skin.rarity === rarity && !skin.drawOnly && skinObtainable(skin)) // 뽑기 전용 · 출시 전 무기 스킨은 빠진다
    .sort((a, b) => rank.get(a.id) - rank.get(b.id))
    .filter((skin) => !isOwned(skin.id))
    .slice(0, PASS.skinReward.choices);
}

// 오늘의 일일 패스 퀘스트 — 등급마다 하나씩, 다섯 개(사용자 확정). 계정 이름 + 날짜 + 등급으로
// 정해지는 값이라 새로고침하거나 다른 기기에서 로그인해도 그날은 같은 퀘스트다(무기 퀘스트와 같은
// 방식). 안 가진 무기가 필요한 퀘스트(weapon)는 뺀다 — 뽑혀 봐야 깰 수 없다. 등급마다 무기 없이
// 깰 수 있는 퀘스트가 넉넉해서 빈 칸이 생기지 않는다.
export function pickPassQuests(username, dateKey, ownsWeapon) {
  return PASS_GRADES.map((grade) => {
    const pool = PASS_QUESTS.filter((q) => q.grade === grade && (!q.weapon || ownsWeapon(q.weapon)));
    if (pool.length === 0) return null;
    return pool[hashString(`${username}:${dateKey}:${grade}`) % pool.length].id;
  }).filter(Boolean);
}

export function passQuestById(id) {
  return PASS_QUESTS.find((q) => q.id === id) ?? null;
}

function intList(value, low, high) {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.filter((v) => Number.isInteger(v) && v >= low && v <= high))];
}

// 서버에서 받은 패스 덩어리를 쓸 수 있는 모양으로 맞춘다 — 이 기능 이전 계정은 통째로 없다.
// 서버(battle_pass.normalize_pass)와 같은 기본값이다.
export function normalizePass(raw) {
  const p = raw && typeof raw === "object" ? raw : {};
  const daily = p.daily && typeof p.daily === "object" ? p.daily : {};
  const progress = daily.progress && typeof daily.progress === "object" ? daily.progress : {};
  const picks = p.skinPicks && typeof p.skinPicks === "object" ? p.skinPicks : {};
  return {
    month: typeof p.month === "string" ? p.month : "",
    tokens: Number.isFinite(p.tokens) ? Math.max(0, Math.floor(p.tokens)) : 0,
    claimedFree: intList(p.claimedFree, 1, PASS.levels),
    claimedRoyal: intList(p.claimedRoyal, 1, PASS.levels),
    claimedUltimate: intList(p.claimedUltimate, 1, PASS.levels),
    skinPicks: {
      free: typeof picks.free === "string" ? picks.free : "",
      royal: typeof picks.royal === "string" ? picks.royal : "",
      ultimate: typeof picks.ultimate === "string" ? picks.ultimate : "",
    },
    daily: {
      date: typeof daily.date === "string" ? daily.date : "",
      ids: Array.isArray(daily.ids) ? daily.ids.filter((id) => typeof id === "string") : [],
      progress: Object.fromEntries(Object.entries(progress).filter(([, v]) => Number.isFinite(v))),
      done: Array.isArray(daily.done) ? daily.done.filter((id) => typeof id === "string") : [],
      streak: Number.isFinite(daily.streak) ? Math.max(0, Math.floor(daily.streak)) : 0,
    },
  };
}
