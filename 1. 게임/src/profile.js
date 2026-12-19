// 성장·경제 시스템: 레벨/경험치, 보석·코인, 무기 잠금 해제, 일일 퀘스트 진행도.
// 로그인 계정에 연결해 서버(3. 서버/server.py)에 저장한다 — 예전엔 브라우저 localStorage에
// 저장해 기기·브라우저마다 따로 놀았지만, 이제 같은 계정으로 로그인하면 어디서든 이어진다
// (0. 설계/7. 경제 시스템.md "저장" 참고). 레벨/경험치/보석 계산 자체는 지금도 이 파일이
// (즉 클라이언트가) 하고, 서버는 로그인한 계정에 최종 상태를 그대로 저장만 한다.

import { LEVEL, WEAPONS, SKINS, skinObtainable, DAILY_QUESTS, WEAPON_QUEST_CYCLE_DAYS, WEAPON_QUEST_TIERS, ROULETTE, ROULETTE_SKIN_RARITIES, SKIN_RARITIES, PASS, PASS_QUEST_RULES, SKIN_DRAW, COSMETICS, EARLY_ACCESS, DAILY_SHOP, PROFILE_DECO, MEMBERSHIP } from "./config.js";
import {
  PASS_MAX_TOKENS, passRewardFor, passBonusDraws, passLevelFor, kstDateKey, kstMonthKey, passResetAt, passDailyResetAt,
  pickPassQuests, passQuestById, normalizePass, passSkinChoices, passSkinFallbackGems, PASS_SKIN_GEMS,
} from "./pass.js";
import { drawPoolFor, drawRaritiesFor } from "./skinDraw.js";
import { progressKind, progressMilestone, milestonesReached, progressSkinPool, progressSkinFallback, normalizeWeaponProgress } from "./weaponProgress.js";
import { dailyShopPrice, dailyShopSeed, rollDailyShop, normalizeDailyShop, wishEligible, normalizeWishlist } from "./dailyShop.js";
import {
  tiersReached, tierGems, achievementPoints, normalizeAchievements, normalizeTitle, titleById, titleEarned, TITLES, ALL_ACHIEVEMENTS,
  ACHIEVEMENT_MAX_POINTS, ACHIEVEMENT_TOTAL_TIERS, normalizeSeasonHonors, normalizeFrame, ownsSeasonItem, seasonItems,
} from "./achievements.js";
import { EA_MAX_STAGE, eaPayout, eaPaidTenths, eaSuccessChance, eaEmptySlot, normalizeForge, EA_PROTECT, normalizeProtect } from "./earlyAccess.js";
import { saveProfile } from "./api.js";
import { toCurrency } from "./currency.js";
import { seasonAt, getRankInfo, rankTransition, computeRankDelta, applyProRegulation, getRankProgress, rankBonusBreakdown, normalizeRankPoints, addRankPoints, rankPointsGap, maxRankPoints } from "./ranks.js";
import {
  TRUST_START, TRUST_MAX, applyLeave as applyTrustLeave, applyCleanMatch as applyTrustCleanMatch,
  canPlayRanked, canPlayTeamMode, leavePenaltyFor, recoverAmountFor, trustLockLevel,
  normalizeTrust, normalizeCount,
} from "./trust.js";
import {
  dormancyStatus, DORMANCY_RECOVERY_MATCHES, normalizeCount as normalizeDormancyCount,
} from "./dormancy.js";

// 프로필 꾸미기의 저장 모양 — { theme: 테마 id 또는 "", showcase: [스킨 id …] }. 모르는 테마 · 깨진 값은 버린다(가졌는지는 쓸 때 본다).
export function normalizeProfileDeco(raw) {
  const r = raw && typeof raw === "object" ? raw : {};
  const known = PROFILE_DECO.themes.some((th) => th.id === r.theme) || PROFILE_DECO.shop.some((th) => th.id === r.theme) ||
    (typeof r.theme === "string" && /^c:[0-9a-f]{8}$/.test(r.theme));
  const theme = known && r.theme !== "aurora" ? r.theme : "";
  const showcase = [];
  for (const id of Array.isArray(r.showcase) ? r.showcase : []) {
    if (typeof id === "string" && id.length <= 40 && !showcase.includes(id)) showcase.push(id);
    if (showcase.length >= PROFILE_DECO.showcaseStoreMax) break; // 저장 상한 — 등급별 한도는 setProfileShowcase
  }
  return { theme, showcase };
}

// 산 배경 · 만든 커스텀 배경 — **서버만** 바꾼다(보석, 3. 서버/server.py의 normalize_deco_shop과 같은 모양).
// { owned: [상점 배경 id], customs: [{ id, top, bottom, glow, part, glowAt, shape, particles, pattern, density }], day: "YYYY-MM-DD"(KST), made: 그날 만든 수 }
export function normalizeCustomSpec(raw) {
  const r = raw && typeof raw === "object" ? raw : {};
  const c = PROFILE_DECO.custom;
  const color = (v, fb) => (typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : fb);
  const pick = (v, list, fb) => (list.includes(v) ? v : fb);
  return {
    top: color(r.top, c.start.top),
    bottom: color(r.bottom, c.start.bottom),
    glow: color(r.glow, c.start.glow),
    part: color(r.part, c.start.part),
    glowAt: pick(r.glowAt, c.glowAt, "none"),
    shape: pick(r.shape, c.shape, "none"),
    particles: pick(r.particles, c.particles, "none"),
    pattern: pick(r.pattern, c.pattern, "none"),
    density: pick(r.density, c.density, "mid"),
  };
}

export function normalizeMembership(raw) {
  const r = raw && typeof raw === "object" ? raw : {};
  const ms = (v) => (Number.isInteger(v) && v > 0 ? v : 0);
  return { premiumUntil: ms(r.premiumUntil), proUntil: ms(r.proUntil) };
}

// 지금 켜진 등급 — "pro" | "premium" | null(프로가 남아 있으면 프로).
export function membershipTierOf(m, at = Date.now()) {
  if (m?.proUntil > at) return "pro";
  if (m?.premiumUntil > at) return "premium";
  return null;
}

export function normalizeDecoShop(raw) {
  const r = raw && typeof raw === "object" ? raw : {};
  const owned = [...new Set((Array.isArray(r.owned) ? r.owned : []).filter((id) => PROFILE_DECO.shop.some((th) => th.id === id)))];
  const customs = [];
  for (const item of Array.isArray(r.customs) ? r.customs : []) {
    if (item && typeof item.id === "string" && /^[0-9a-f]{8}$/.test(item.id) && !customs.some((x) => x.id === item.id)) {
      customs.push({ id: item.id, ...normalizeCustomSpec(item) });
    }
  }
  return { owned, customs, day: typeof r.day === "string" ? r.day : "", made: Number.isInteger(r.made) && r.made > 0 ? r.made : 0 };
}

// 레벨업 필요 경험치 = 현재 레벨 × 10 (3. 레벨 시스템.md)
// 리더보드의 레벨 탭도 이 공식으로 "다음 레벨까지" 막대를 그린다(src/ui.js) — 공식이 두
// 곳에 복사돼 어긋나지 않게 여기 하나만 공개해 쓴다.
export function expToNext(level) {
  return level * LEVEL.expPerLevelStep;
}

// 일일 퀘스트는 한국 표준시(KST) 자정을 기준으로 초기화한다 — 기기의 시간대 설정과
// 무관하게 항상 같은 시각에 바뀌도록, 기기 로캘 대신 Asia/Seoul 타임존으로 직접 날짜를 뽑는다.
// 서버도 프로필을 불러오거나 저장할 때마다 같은 기준으로 한 번 더 검사한다(최종 판단은 서버
// 쪽 — 여러 기기·세션 사이 정합성 때문). 여기서는 로그인한 세션이 오래 열려 있는 동안에도
// 자정을 넘기면 바로 반영되도록 클라이언트에서도 확인한다.
// 전적 공개 범위 — 3. 서버/server.py의 HISTORY_PRIVACY와 같다.
const HISTORY_PRIVACY = ["all", "friends", "none"];

function todayKeyKST() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul" }).format(new Date());
}

// KST 달력 날짜 문자열(YYYY-MM-DD) 두 개 사이의 일수 차이. 실제 시각이 아니라 날짜만
// 비교하는 거라 항상 UTC 자정으로 파싱해 시간대 계산에 흔들리지 않게 한다(0. 설계/
// 7. 경제 시스템.md "무기 퀘스트").
function daysBetweenKstDates(from, to) {
  const a = Date.parse(`${from}T00:00:00Z`);
  const b = Date.parse(`${to}T00:00:00Z`);
  return Math.round((b - a) / 86400000);
}

// 계정 이름 + 주기 시작일이 같으면 항상 같은 문자열이 나오는 결정적(deterministic) 32비트
// 해시 — 무기 퀘스트에 뽑히는 무기가 Math.random() 대신 이 값으로 정해져야, 새로고침하거나
// 다른 기기에서 로그인해도 같은 주기 동안은 같은 무기가 유지된다.
function hashString(str) {
  let h = 0;
  for (let i = 0; i < str.length; i++) {
    h = (Math.imul(h, 31) + str.charCodeAt(i)) >>> 0;
  }
  return h;
}

// 무기 퀘스트 대상 풀 — 메디킷(회복 전용)과 워혼(이동속도 버프 전용)은 그 자체로 킬을
// 낼 수 없어 뺀다. 안 빼면 그 무기가 뽑힌 2일 동안 절대 못 깨는 퀘스트가 생긴다. 주먹·
// 수류탄·C4는 실제로 킬을 낼 수 있어 그대로 둔다(0. 설계/7. 경제 시스템.md).
const WEAPON_QUEST_POOL = Object.keys(WEAPONS).filter((id) => !WEAPONS[id].heal && !WEAPONS[id].speedBoost);

// 이번 주기에 뜰 무기 2종을 고른다. 정확히 2개만 뽑으면 되므로 셔플 대신 해시값의
// 몫/나머지로 서로 다른 인덱스 2개를 직접 뽑는다(겹치면 하나를 한 칸 민다).
function pickWeaponQuestTargets(username, cycleStart) {
  const pool = WEAPON_QUEST_POOL;
  const n = pool.length;
  const h = hashString(`${username}:${cycleStart}`);
  const first = h % n;
  let second = Math.floor(h / n) % n;
  if (second === first) second = (second + 1) % n;
  return [pool[first], pool[second]];
}

// 관리자 계정(사용자 지정) — 출시 예정 무기(강력 총·화염방사기 등 releaseAt이 있는 무기)를
// 다른 계정보다 먼저 상점에서 살 수 있다. 이 프로젝트의 다른 값들과 같은 클라이언트 신뢰
// 모델이라 서버가 따로 권한을 검증하지는 않는다.
const ADMIN_USERNAME = "wkjwjn";

// 관리자 계정은 랭크전에서 져서 포인트가 깎이더라도 프로 밑으로는 안 내려간다(문서
// 미기재 — 사용자 확정, applyRankResult 참고). 3600이 프로의 시작 기준점(0. 설계/
// 4. 랭크 시스템.md) — 원래 6000이었다가 전체 단계를 100점 균일 폭으로 맞추며 2700으로,
// 이후 루비/에메랄드/다이아 4단계·신화/마스터/듀얼 5단계가 늘며 다시 3600으로 바뀌었다.
// 원래는 로그인할 때도 이 바닥을 깔아 "항상 최상위 프로"였는데,
// 관리자 페이지에 생긴 랭크 포인트 직접 조정 기능(사용자 요청 — "원하는 티어나 랭크를
// wkjwjn 계정만 어드민 패널을 이용해서 오르락 내리락 할 수 있게")으로 새 배지 디자인을
// 등급별로 미리 보려면 로그인할 때마다 프로로 되돌려지면 안 돼서, 로그인 시점의 바닥은
// 뺐다(사용자 확정) — 그래서 createProfile()의 rankPoints는 이제 서버 값을 그대로 쓴다.
// 프로는 단계가 없는 마지막 티어라 진행도 바 대신 "RP (최고 단계)"로 표시된다
// (`ranks.js`의 `getRankProgress`).
//
// 이 하한이 지키려는 건 **"프로에 있던 관리자가 진짜 매치에서 의도치 않게 프로 밑으로
// 떨어지는 것"** 하나뿐이다. 그래서 두 경우에는 적용하지 않는다(아래 applyRankResult):
//
//   1. 관리자 전용 봇 랭크 매치 — 적용하면 시험 자체가 불가능하다. 실제로 그랬다:
//      에메랄드 3으로 내려 두고 한 판 이기면 에메랄드 4가 아니라 **프로로 끌어올려져**,
//      티어업·강등 모션을 만들어 볼 길이 없었다(사용자 지적 — "에메랄드 3 에서는
//      에메랄드 4로 승급해야지").
//   2. 매치 전에 이미 하한 아래였을 때 — 관리자 페이지로 일부러 낮춰 둔 점수를 한 판
//      했다고 프로로 되돌리면, 그 조정 기능이 무의미해진다.
const ADMIN_RANK_POINTS_FLOOR = 3600;

// 랭크전(1v1) 도중 이탈하면 다음 랭크전 큐 참가를 일정 시간 막는다(문서 미기재 — 사용자
// 확정): 1회차 5분, 2회차 30분, 3회차 1시간, 4회차부터는 계속 2시간. 연습 모드(봇) 이탈은
// 이 페널티와 무관하다.
const LEAVE_PENALTY_MS = [5, 30, 60].map((min) => min * 60 * 1000);
const LEAVE_PENALTY_MAX_MS = 120 * 60 * 1000;

// 랜덤 무기에 당첨됐는데 받을 무기가 하나도 안 남은 계정이면 이 보석을 대신 준다
// (사용자 확정 — "모든 무기가 다 있다면 걸릴시 대체 보상으로 50보석").
const ROULETTE_ALL_WEAPONS_OWNED_FALLBACK_GEMS = 50;

// 가중치 표에서 하나를 뽑아 그 index를 돌려준다. isAllowed를 지나는 칸만 뽑고, 남은 칸끼리의 비율은
// 그대로다. 지나는 칸이 없으면 표 전체에서 뽑는다 — 관리자가 아무것도 안 고른 평소 상태가 이 경우다.
function pickWeightedIndex(table, isAllowed) {
  const all = table.map((_, i) => i);
  const allowed = all.filter((i) => isAllowed(table[i]));
  const pool = allowed.length > 0 ? allowed : all;
  let roll = Math.random() * pool.reduce((sum, i) => sum + table[i].weight, 0);
  for (const i of pool) {
    roll -= table[i].weight;
    if (roll < 0) return i;
  }
  return pool[pool.length - 1];
}

// 관리자 페이지 "룰렛 결과 고르기"가 칸을 가리키는 이름 — 서버의 ROULETTE_FILTER_SLOTS와 같다.
function rouletteSlotKey(entry) {
  if (entry.skin) return "skin";
  return entry.weapon ? "weapon" : `gems${entry.gems}`;
}

// 관리자 계정이 아니면 언제나 빈 값이다 — 원래 확률표 그대로 돈다.
function readRouletteFilter(serverProfile, username) {
  const filter = username === ADMIN_USERNAME ? serverProfile?.adminRouletteFilter : null;
  return { slots: filter?.slots ?? [], rarities: filter?.rarities ?? [] };
}

// 관리자 페이지 "스킨 뽑기 결과 고르기"(사용자 요청 — "룰렛 처럼 개발자 계정인 wkjwjn 에만 확률 그거") — 룰렛과 같다.
// 관리자 계정이 아니면 언제나 빈 값이다 — 원래 확률표 그대로 뽑는다.
function readDrawFilter(serverProfile, username) {
  const filter = username === ADMIN_USERNAME ? serverProfile?.adminDrawFilter : null;
  return { rarities: filter?.rarities ?? [] };
}

// 관리자 페이지 "개발자 치트"(사용자 요청 — "개발자 계정은 관리자 페이지에서 치트 활성화하면, 플라이, 에임, 벽뚫 쓸수 있게. (단,
// 안티치트에는 안걸림)") — 플라이 · 에임 · 벽뚫. 관리자 계정이 아니면 언제나 모두 꺼져 있다(다른 계정은 서버가 값을 버린다).
function readAdminCheats(serverProfile, username) {
  const c = username === ADMIN_USERNAME ? serverProfile?.adminCheats : null;
  const mult = Number(c?.speedMult);
  return {
    fly: c?.fly === true, aim: c?.aim === true, noclip: c?.noclip === true, speed: c?.speed === true,
    speedMult: Number.isFinite(mult) ? Math.max(1, Math.min(20, mult)) : 2, // 스피드 배수 — 관리자 페이지에서 정한다(1 ~ 20)
  };
}

function leavePenaltyDuration(leaveCount) {
  return LEAVE_PENALTY_MS[leaveCount - 1] ?? LEAVE_PENALTY_MAX_MS;
}

// serverProfile: 로그인/회원가입/서버 조회로 받은 {level, exp, gems, unlockedWeapons, quests}.
export function createProfile(token, username, serverProfile) {
  const state = {
    username,
    level: serverProfile.level,
    exp: serverProfile.exp,
    // 보석·코인은 BigInt다 — 16자리를 넘어도 끝자리가 틀어지지 않게(src/currency.js,
    // 0. 설계/7. 경제 시스템.md "보유 한도"). 서버는 큰 값을 문자열로 보낸다.
    gems: toCurrency(serverProfile.gems),
    // 코인(사용자 요청으로 새로 만든 재화) — 일일 퀘스트 3개를 하루 안에 전부 받으면 1개
    // 생기고, 룰렛을 돌려 보석으로 바꾸는 데만 쓴다(0. 설계/7. 경제 시스템.md "코인과
    // 룰렛"). 이 필드가 없는 계정(이 기능 이전 프로필)은 0으로 시작한다.
    coins: toCurrency(serverProfile.coins ?? 0),
    rankPoints: normalizeRankPoints(serverProfile.rankPoints), // 이 필드가 생기기 전 계정은 0으로 시작. 상한 밖 · 숫자 아님도 여기서 바로잡는다
    // 이번 시즌 랭크전(1v1/2v2/3v3) 완료 횟수 — 서버(3. 서버/season.py)가 시즌 보상 지급 때 "1번
    // 이라도 참여했는지" 판단에 쓰고, 시즌이 바뀌면 0으로 되돌린다(0. 설계/4. 랭크 시스템.md "시즌 전환 시
    // 포인트 처리"). 이 필드가 생기기 전 계정은 0으로 시작한다.
    rankMatchesPlayed: serverProfile.rankMatchesPlayed ?? 0,
    // 이 랭크 포인트가 몇 번째 시즌 것인지 — 시즌이 바뀌면 서버(3. 서버/season.py)가 전원을 브론즈 1로 되돌리며
    // 올린다. 서버 값이 더 크면 그 랭크 묶음을 받아들인다(applyServerSeason).
    rankSeason: normalizeCount(serverProfile.rankSeason),
    pvpLeaveCount: serverProfile.pvpLeaveCount ?? 0,
    pvpPenaltyUntil: serverProfile.pvpPenaltyUntil ?? 0,
    // 신뢰도(사용자 요청, 0. 설계/8. 신뢰도.md) — 랭크전 도중 이탈로 깎이고 매치를 끝까지
    // 해서 되돌린다. 70 이하면 랭크전이, 50 이하면 단체전까지 막힌다. 위 pvpPenaltyUntil
    // (시간이 지나면 저절로 풀리는 큐 페널티)과는 **따로** 돌아간다.
    // 이 필드들이 없는 계정(이 기능 이전 프로필)은 100 / 0 / 0으로 시작한다 — 이미 이탈한
    // 적이 있어도 소급해서 깎지 않는다.
    trust: normalizeTrust(serverProfile.trust ?? TRUST_START),
    trustLeaveCount: normalizeCount(serverProfile.trustLeaveCount), // 깎인 횟수(다음 이탈의 감점 폭)
    trustCleanStreak: normalizeCount(serverProfile.trustCleanStreak), // 연속 완주(다음 완주의 회복 폭)
    // 관리자가 신뢰도를 바꾼 횟수 — 서버가 이보다 큰 번호를 들고 있으면 저장 때 서버 쪽 신뢰도를
    // 지키고 돌려준다(applyServerTrust, 3. 서버/server.py의 handle_admin_set_trust).
    trustRev: normalizeCount(serverProfile.trustRev),
    // 관리자가 랭크 포인트를 바꾼 횟수 — 신뢰도의 trustRev와 같은 방식(applyServerRank, 3. 서버/server.py의 handle_admin_rank_set).
    rankRev: normalizeCount(serverProfile.rankRev),
    // 휴면 방지 랭크 매치(사용자 요청, 0. 설계/9. 휴면 방지.md) — 다이아 이상은 주당
    // 요구 판수를 못 채우면 월요일 09:00 KST부터 매일 30점씩 깎인다. **판수를 세는 것만**
    // 여기서 하고, 경계 판정과 차감은 서버(3. 서버/dormancy.py)가 한다 — 접속하지 않는
    // 계정에도 적용돼야 하기 때문이다. 그래서 이 값들은 서버가 되돌려 주는 대로 받는다.
    dormancyMatches: normalizeDormancyCount(serverProfile.dormancyMatches),
    dormancyBoundary: normalizeDormancyCount(serverProfile.dormancyBoundary),
    dormancyPenaltyDays: normalizeDormancyCount(serverProfile.dormancyPenaltyDays),
    dormancyPenaltyLost: normalizeDormancyCount(serverProfile.dormancyPenaltyLost),
    dormancyRecoveryMatches: normalizeDormancyCount(serverProfile.dormancyRecoveryMatches),
    // 프로필 화면(사용자 요청 — "프로필이라는 걸 만들어서...")용 전적 통계. maxRankPoints는
    // 랭크 포인트가 오를 때마다(applyRankResult) 같이 갱신되는 "역대 최고점"이라, 시즌
    // 전환 강등(서버 season.py)으로 현재 rankPoints가 내려가도 이 값은 그대로 남는다 —
    // "최대 랭크"가 그 역대 최고점 기준으로 표시되는 이유다. 이 필드들이 없는 계정(이
    // 기능 이전 프로필)은 maxRankPoints만 지금 rankPoints로 시작하고(이미 쌓인 점수를
    // 0으로 깎지 않으려는 것) 나머지는 0으로 시작한다.
    maxRankPoints: maxRankPoints(serverProfile.maxRankPoints, serverProfile.rankPoints),
    totalKills: serverProfile.totalKills ?? 0,
    maxKillsInMatch: serverProfile.maxKillsInMatch ?? 0,
    deaths: serverProfile.deaths ?? 0,
    // 연승(0. 설계/3. 레벨 시스템.md "연승") — 지금 이어 가는 연승 · 역대 최고. addMatchResult가 바꾼다.
    winStreak: normalizeCount(serverProfile.winStreak),
    bestWinStreak: Math.max(normalizeCount(serverProfile.bestWinStreak), normalizeCount(serverProfile.winStreak)),
    // 이번 매치에서 지금까지 쌓은 킬 수 — 매치가 끝날 때(recordMatchKillCount) maxKillsInMatch와
    // 비교되고 0으로 리셋된다. 서버에 저장하지 않는 세션 전용 값이라 serverProfile에서
    // 읽어오지 않는다(새로고침하면 진행 중이던 매치 자체가 끊기므로 0으로 시작해도 된다).
    // 시즌 종료 강등 표식 — 서버(3. 서버/season.py)가 강등하면서 남기고, 클라이언트가
    // 모션을 한 번 띄운 뒤 지운다(clearSeasonReset). {from, to}는 강등 전/후 랭크 포인트다.
    pendingSeasonReset: serverProfile.pendingSeasonReset ?? null,
    killsThisMatch: 0,
    // 이번 매치에서 죽은 횟수 — 2v2/3v3 경험치에서 1회당 5씩 깎는 데 쓴다(사용자 확정).
    // killsThisMatch와 같은 이유로 서버에 저장하지 않는 세션 전용 값이다.
    deathsThisMatch: 0,
    unlockedWeapons: [...serverProfile.unlockedWeapons],
    quests: {
      date: serverProfile.quests.date,
      progress: { ...serverProfile.quests.progress },
      claimed: [...serverProfile.quests.claimed],
      // 오늘치 "일일 퀘스트 올클리어 코인"을 이미 줬는지 — claimed.length로 매번 다시
      // 계산하지 않고 별도 플래그로 남기는 이유는 claimQuest()가 그 자리에서 "방금 막
      // 다 채워졌는지"만 보고 딱 한 번만 지급해야 해서다(이 필드가 없는 계정은 false로
      // 시작 — 없다고 오늘 이미 받은 걸로 잘못 재지급하지 않는다, 아래 ensureDailyReset
      // 참고).
      coinClaimed: serverProfile.quests.coinClaimed ?? false,
    },
    // weaponQuests가 없는 계정(이 기능 이전에 만들어진 프로필)은 cycleStart를 아주 옛날로
    // 잡아 아래 ensureWeaponQuestReset()이 바로 첫 주기를 뽑아내게 한다.
    weaponQuests: {
      cycleStart: serverProfile.weaponQuests?.cycleStart ?? "1970-01-01",
      weapons: [...(serverProfile.weaponQuests?.weapons ?? [])],
      progress: { ...(serverProfile.weaponQuests?.progress ?? {}) },
      claimed: [...(serverProfile.weaponQuests?.claimed ?? [])],
    },
    // 스킨(코스메틱, 0. 설계/7. 경제 시스템.md "스킨") — ownedSkins는 산 스킨 id 목록,
    // equippedSkins는 무기 id → 그 무기에 지금 장착된 스킨 id(안 샀거나 해제했으면 없음).
    ownedSkins: [...(serverProfile.ownedSkins ?? [])],
    equippedSkins: { ...(serverProfile.equippedSkins ?? {}) },
    // 꾸미기(얼굴 · 위옷 · 바지, 0. 설계/15. 꾸미기.md) — ownedCosmetics는 가진 아이템 id 목록, equippedCosmetics는 부위
    // (face · top · pants) → 입은 아이템 id(안 입었으면 키가 없다). 스킨과 같은 신뢰 모델이다.
    ownedCosmetics: [...(serverProfile.ownedCosmetics ?? [])],
    equippedCosmetics: { ...(serverProfile.equippedCosmetics ?? {}) },
    // 얼리액세스(0. 설계/16. 조각 RPG.md) — 강화 슬롯과 보호권. 받는 것은 스킨 뽑기 조각(skinShardTenths)이다.
    eaForge: normalizeForge(serverProfile.eaForge),
    eaProtect: normalizeProtect(serverProfile.eaProtect),
    // 패스(0. 설계/13. 패스.md) — 토큰·수령·일일 패스 퀘스트는 여기서 계산해 저장한다(다른 진행
    // 상황과 같은 신뢰 모델). passRoyalMonth(로얄을 산 달)만은 서버가 쥔다 — 저장할 때 서버가 이
    // 값을 버리고 자기 값을 지키며, 바뀌는 건 결제 승인·루비 결제 응답(adoptServerProfile)뿐이다.
    rubies: normalizeCount(serverProfile.rubies),
    pass: normalizePass(serverProfile.pass),
    passRoyalMonth: typeof serverProfile.passRoyalMonth === "string" ? serverProfile.passRoyalMonth : "",
    // 관리자가 준 패스 토큰 중 이 계정이 이미 받아 넣은 누계 — 아래 applyPassTokenGrants 참고.
    passTokenGrantsApplied: normalizeCount(serverProfile.passTokenGrantsApplied),
    drawGrantsApplied: normalizeCount(serverProfile.drawGrantsApplied), // 스킨 뽑기(현금 · 관리자 지급) — 같은 방식이다
    winStreakGrantsApplied: normalizeCount(serverProfile.winStreakGrantsApplied), // 관리자가 준 연승 — 같은 방식이다
    levelGrantsApplied: normalizeCount(serverProfile.levelGrantsApplied), // 관리자 레벨 지급 · 차감 — 같은 방식이다
    levelTakesApplied: normalizeCount(serverProfile.levelTakesApplied),
    // 관리자 보석 · 코인 지급 · 차감과 시즌 보상 — 같은 방식이다(서버 default_profile의 gemGrants 설명). 지갑처럼 BigInt.
    gemGrantsApplied: toCurrency(serverProfile.gemGrantsApplied),
    gemTakesApplied: toCurrency(serverProfile.gemTakesApplied),
    coinGrantsApplied: toCurrency(serverProfile.coinGrantsApplied),
    passUltimateMonth: typeof serverProfile.passUltimateMonth === "string" ? serverProfile.passUltimateMonth : "", // 얼티밋도 서버가 쥔다
    // 스킨 뽑기(0. 설계/14. 스킨 뽑기.md) — 가진 뽑기 수와 모은 조각. 조각은 0.1개 단위라 10배한 정수로 쥔다
    // (0.1을 소수로 계속 더하면 오차가 쌓인다). 루비·패스와 같은 신뢰 모델로 여기서 계산해 저장한다.
    draws: normalizeCount(serverProfile.draws),
    skinShardTenths: normalizeCount(serverProfile.skinShardTenths),
    // 무기 진행도(0. 설계/18. 무기 진행도.md) — 무기 id → { count: 처치 · 사용 수(평생), claimed: 받은 단계 수 }. 다른 진행 상황과
    // 같은 신뢰 모델로 여기서 세고 저장한다. 이 기능 전의 처치는 무기별로 남아 있지 않아 모두 0에서 시작한다.
    weaponProgress: normalizeWeaponProgress(serverProfile.weaponProgress),
    // 일일 스킨 상점(0. 설계/20. 일일 스킨 상점.md) — { day: 칸을 뽑은 KST 날짜, items: [{ skinId, sold }], rerolls: 그날 다시 뽑은 횟수 }.
    // 다른 진행 상황과 같은 신뢰 모델로 여기서 뽑고 사고 저장한다(ensureDailyShop · buyDailySkin · rerollDailyShop).
    dailyShop: normalizeDailyShop(serverProfile.dailyShop),
    // 찜한 스킨(0. 설계/20. 일일 스킨 상점.md "찜하기") — 오늘의 상점에 오르면 알려 준다. 계정에 남아 어느 기기에서나 같다.
    wishlist: normalizeWishlist(serverProfile.wishlist),
    // 업적과 칭호(0. 설계/21. 업적과 칭호.md) — earned: 업적 id → 깬 단계 수(한 번 깬 단계는 남는다 — 관리자가 레벨을 깎아도),
    // seen: 업적 창에서 본 단계 수(그보다 많이 깼으면 NEW), stats: 이 기능부터 새로 세는 기록(승리 · 판 수 · 헤드샷 …).
    // title: 단 칭호 id(없으면 ""). 다른 진행 상황과 같은 신뢰 모델로 여기서 세고 저장한다.
    achievements: normalizeAchievements(serverProfile.achievements),
    title: normalizeTitle(serverProfile.title),
    // 시즌 프로 · 엘리트(0. 설계/21. 업적과 칭호.md "시즌 칭호와 테두리") — { "시즌 번호": "pro" | "elite" }. **서버만** 채운다
    // (3. 서버/season_honors.py — 등수는 서버만 안다). 게임은 받아서 칭호 · 테두리 · 업적에 쓴다. frame: 단 테두리 id(없으면 "").
    seasonHonors: normalizeSeasonHonors(serverProfile.seasonHonors),
    frame: normalizeFrame(serverProfile.frame),
    // 전적 공개 범위(0. 설계/12. 전적과 관전.md "전적 공개") — "all" | "friends" | "none". 서버가 남이 볼 때 막는다.
    historyPrivacy: HISTORY_PRIVACY.includes(serverProfile.historyPrivacy) ? serverProfile.historyPrivacy : "all",
    // 프로필 꾸미기(0. 설계/25. 프로필 꾸미기.md) — 배경 테마 id("" = 기본 오로라)와 진열장(가진 스킨 id, config.js의 PROFILE_DECO.showcaseMax
    // 개까지). 자기소개(bio)는 서버만 바꾼다(POST /api/profile/bio — 비속어 검사) — 여기는 받은 값을 들고만 있다.
    profileDeco: normalizeProfileDeco(serverProfile.profileDeco),
    bio: typeof serverProfile.bio === "string" ? serverProfile.bio : "",
    decoShop: normalizeDecoShop(serverProfile.decoShop),
    // 멤버십(0. 설계/26. 멤버십.md) — 프리미엄 · 프로가 끝나는 때(ms). **서버만** 바꾼다(결제 승인). 매일 보석은 서버가 지급 누계로 준다.
    membership: normalizeMembership(serverProfile.membership),
  };

  // 이번 매치의 패스 기록 — 서버에 저장하지 않는 세션 값(killsThisMatch와 같다). damage·headshotKills는
  // "한 판" 퀘스트(한 판 딜량 500 등)의 재료이고, startTokens는 결과창이 "Lv.12 → 13"을 그릴 출발점이다.
  let passMatch = { damage: 0, headshotKills: 0, startTokens: state.pass.tokens };
  // 새로 깬 업적 단계 — 메뉴가 하나씩 알림으로 띄우고 비운다(takeAchievementNotices). 저장할 때마다 단계를 다시 재므로(save)
  // 어디서 숫자가 올라도 빠지지 않는다. 처음 불러올 때 이미 닿아 있던 단계는 알림 없이 깬 것으로만 남긴다 — 기능이 생긴 날
  // 오래 한 계정에 알림이 수십 개 쏟아지지 않게(업적 창에는 NEW로 보인다).
  let achievementNotices = [];
  let onAchievement = null;
  updateAchievements();
  // 이번 매치 동안 끝낸 일일 패스 퀘스트 — 결과창이 한 줄씩 보여 주고 비운다(settlePassMatch).
  let passNotices = [];
  // 달이 바뀌며 지난달의 받지 않은 보상을 자동으로 받았을 때 — 메뉴가 한 번 알려 주고 비운다.
  let passCarryover = null;
  // 관리자가 고른 룰렛 결과 — 서버만 바꾸는 값이라 state에 넣지 않고 조회할 때마다 받아 둔다.
  let rouletteFilter = readRouletteFilter(serverProfile, username);
  // 관리자가 고른 스킨 뽑기 등급 — 위와 같다.
  let drawFilter = readDrawFilter(serverProfile, username);
  // 개발자 치트 — 위와 같다.
  let adminCheats = readAdminCheats(serverProfile, username);

  // ── 서버 저장 ────────────────────────────────────────────────────────
  // 저장은 **한 번에 하나씩, 항상 최신 상태로** 보낸다. 예전엔 save()가 부를 때마다
  // 곧바로 PUT을 날렸는데, 그러면 매치가 끝나는 순간 세 번(addMatchResult →
  // recordMatchKillCount → applyRankResult)이 동시에 떠서 서로를 덮었다. 서버가
  // ThreadingHTTPServer라 세 요청이 병행 처리되고, 마지막(랭크 포인트가 든) 요청이
  // 먼저 끝나 버리면 그 앞의 **옛 스냅샷이 나중에 DB에 덮어씌워져** 랭크 점수가
  // 사라졌다 — 30번 시험해 17번(57%) 유실로 재현된 실제 버그다(사용자 지적 —
  // "게임이 끝난 순간, 점수는 즉각 반영되도록, 새로고침해도 안 사라지게").
  //
  // 세 가지를 보장한다.
  //
  //   1. **합치기** — save()는 "보낼 게 있다"고만 표시하고, 실제 PUT은 마이크로태스크
  //      하나를 건너뛴 뒤에 보낸다. 그래서 매치 종료처럼 한 번에 여러 번 바뀌는
  //      경우도 지금 실행 중인 동기 코드가 다 끝난 **뒤** 최종 상태 하나로 나간다.
  //   2. **직렬화** — PUT이 날아가 있는 동안 또 바뀌면 끝날 때까지 기다렸다가 한 번
  //      더 보낸다. 두 개가 동시에 떠 있는 일이 없으니 순서가 뒤집힐 수도 없다.
  //   3. **재시도** — 실패하면 점점 긴 간격으로 다시 보낸다. 끝까지 안 되면
  //      saveFailed가 켜지고 화면이 그 사실을 알린다(main.js) — 조용히 유실되는 게
  //      제일 나쁘다.
  const SAVE_RETRY_DELAYS_MS = [500, 1000, 2000, 4000, 8000];

  let saveDirty = false; // 서버에 아직 못 보낸 변화가 있나
  let saveLoop = null; // 저장 루프가 돌고 있으면 그 Promise
  let saveFailed = false; // 재시도까지 다 실패했나 — 화면 경고용

  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  async function runSaveLoop() {
    // 지금 실행 중인 동기 코드(매치 종료처럼 state를 연달아 바꾸는 구간)가 끝나기를
    // 기다린다 — 그래야 상태 하나로 합쳐서 보낼 수 있다(위 1번).
    await Promise.resolve();
    try {
      while (saveDirty) {
        saveDirty = false;
        let sent = false;
        for (const delay of [0, ...SAVE_RETRY_DELAYS_MS]) {
          if (delay) await sleep(delay);
          try {
            const res = await saveProfile(token, state);
            // 관리자가 그 사이 신뢰도를 바꿨으면 서버가 그 값을 지켜 응답에 돌려준다 — 받아들인다.
            if (res?.profile) applyServerTrust(res.profile);
            // 관리자가 그 사이 랭크 포인트를 바꿨어도 같다.
            if (res?.profile) applyServerRank(res.profile);
            // 시즌이 바뀌어 서버가 브론즈 1로 되돌렸으면 그 값을 받는다(서버도 옛 포인트 덮어쓰기를 막는다).
            if (res?.profile) applyServerSeason(res.profile);
            // 로얄 패스 소유도 서버 값이 정답이다(다른 탭에서 결제했을 수 있다) — 서버는 이 값이 다른
            // 저장의 루비를 "로얄 구매 전 값"으로 보고 깎으므로, 바로 맞춰 둬야 다음 저장부터 루비가 온전하다.
            if (typeof res?.profile?.passRoyalMonth === "string") state.passRoyalMonth = res.profile.passRoyalMonth;
            if (typeof res?.profile?.passUltimateMonth === "string") state.passUltimateMonth = res.profile.passUltimateMonth;
            sent = true;
            break;
          } catch {
            // 네트워크가 끊겼거나 서버가 거부했다 — 아래에서 다시 보낸다.
          }
        }
        // 재시도 중에 상태가 또 바뀌었으면(saveDirty) 어차피 한 바퀴 더 돈다.
        saveFailed = !sent && !saveDirty;
      }
    } finally {
      saveLoop = null;
    }
  }

  // 상태를 바꾼 함수마다 부른다. 저장이 끝나기를 기다리지 않으므로(게임 진행을 막지
  // 않는다) 돌려주는 Promise는 보통 무시해도 된다 — 매치 종료처럼 "지금 확실히
  // 저장됐는지"가 중요한 곳만 flushSave()로 기다린다.
  function save() {
    const fresh = updateAchievements();
    if (fresh.length) {
      achievementNotices.push(...fresh);
      // 화면은 지금 실행 중인 일(매치 정산 등)이 끝난 뒤에 알린다.
      queueMicrotask(() => onAchievement?.());
    }
    saveDirty = true;
    saveFailed = false;
    if (!saveLoop) saveLoop = runSaveLoop();
    return saveLoop;
  }

  // 아직 못 보낸 변화가 전부 서버에 닿을 때까지 기다린다. 저장에 끝내 실패하면 false —
  // 부르는 쪽(main.js의 매치 종료)이 그때 화면에 경고를 띄운다.
  async function flushSave() {
    while (saveLoop) await saveLoop;
    return !saveFailed;
  }

  // 서버가 직접 바꾼 프로필을 그대로 받아들인다 — 판매 상품 구매(3. 서버/bundles.py)처럼
  // **서버가 계산 주체인** 경우에만 쓴다. 이 프로젝트는 보통 클라이언트가 계산하고 서버는
  // 저장만 하지만, 상품 구매는 판매 기간·1인당 구매 횟수를 서버만 알 수 있어 반대 방향이다.
  //
  // 이걸 안 하면 방금 받은 무기·보석이 **클라이언트의 다음 저장에 지워진다** — 저장은
  // 프로필을 통째로 덮어쓰므로, 메모리에 남은 옛 값이 서버의 새 값을 밀어낸다.
  //
  // 손대지 않는 것: killsThisMatch/deathsThisMatch는 서버에 없는 세션 전용 값이고,
  // quests/weaponQuests는 상품 구매가 건드리지 않는 값이면서 초기화 판단을 클라이언트가
  // 쥐고 있어(ensureDailyReset/ensureWeaponQuestReset) 덮어쓰면 오히려 어긋난다.
  // pendingSeasonReset도 같은 이유로 그대로 둔다.
  //
  // 저장도 부르지 않는다 — 서버가 이미 가진 값이라 되돌려 보낼 이유가 없다.
  function adoptServerProfile(serverProfile) {
    state.level = serverProfile.level;
    state.exp = serverProfile.exp;
    state.gems = toCurrency(serverProfile.gems);
    state.coins = toCurrency(serverProfile.coins ?? 0);
    state.rankPoints = normalizeRankPoints(serverProfile.rankPoints);
    state.rankMatchesPlayed = serverProfile.rankMatchesPlayed ?? 0;
    state.rankSeason = normalizeCount(serverProfile.rankSeason);
    state.pvpLeaveCount = serverProfile.pvpLeaveCount ?? 0;
    state.pvpPenaltyUntil = serverProfile.pvpPenaltyUntil ?? 0;
    state.trust = normalizeTrust(serverProfile.trust ?? TRUST_START);
    state.trustLeaveCount = normalizeCount(serverProfile.trustLeaveCount);
    state.trustCleanStreak = normalizeCount(serverProfile.trustCleanStreak);
    state.trustRev = normalizeCount(serverProfile.trustRev);
    state.rankRev = normalizeCount(serverProfile.rankRev);
    state.dormancyMatches = normalizeDormancyCount(serverProfile.dormancyMatches);
    state.dormancyBoundary = normalizeDormancyCount(serverProfile.dormancyBoundary);
    state.dormancyPenaltyDays = normalizeDormancyCount(serverProfile.dormancyPenaltyDays);
    state.dormancyPenaltyLost = normalizeDormancyCount(serverProfile.dormancyPenaltyLost);
    state.dormancyRecoveryMatches = normalizeDormancyCount(serverProfile.dormancyRecoveryMatches);
    state.maxRankPoints = maxRankPoints(serverProfile.maxRankPoints, state.rankPoints);
    state.totalKills = serverProfile.totalKills ?? 0;
    state.maxKillsInMatch = serverProfile.maxKillsInMatch ?? 0;
    state.winStreak = normalizeCount(serverProfile.winStreak);
    state.bestWinStreak = Math.max(normalizeCount(serverProfile.bestWinStreak), state.winStreak);
    state.deaths = serverProfile.deaths ?? 0;
    state.unlockedWeapons = [...serverProfile.unlockedWeapons];
    state.ownedSkins = [...(serverProfile.ownedSkins ?? [])];
    state.equippedSkins = { ...(serverProfile.equippedSkins ?? {}) };
    state.ownedCosmetics = [...(serverProfile.ownedCosmetics ?? [])];
    state.equippedCosmetics = { ...(serverProfile.equippedCosmetics ?? {}) };
    state.eaForge = normalizeForge(serverProfile.eaForge);
    state.eaProtect = normalizeProtect(serverProfile.eaProtect);
    // 루비·로얄 소유 — 루비로 로얄을 사면 서버가 루비를 깎고 로얄을 켠 프로필을 돌려준다. 패스 진행
    // 상황(토큰·수령)은 클라이언트가 쥐는 값이라 건드리지 않는다(quests와 같은 이유).
    state.rubies = normalizeCount(serverProfile.rubies);
    // 지갑을 서버 값으로 받았으니 "이미 받은 지급 누계"도 서버 값으로 맞춘다 — 서버 지갑에 들어 있는 지급까지만 받은 것이다.
    state.gemGrantsApplied = toCurrency(serverProfile.gemGrantsApplied);
    state.gemTakesApplied = toCurrency(serverProfile.gemTakesApplied);
    state.coinGrantsApplied = toCurrency(serverProfile.coinGrantsApplied);
    if (typeof serverProfile.passRoyalMonth === "string") state.passRoyalMonth = serverProfile.passRoyalMonth;
    if (typeof serverProfile.passUltimateMonth === "string") state.passUltimateMonth = serverProfile.passUltimateMonth;
    applyServerHonors(serverProfile);
    // 산 배경 · 만든 커스텀 배경(서버만 바꾼다)
    state.decoShop = normalizeDecoShop(serverProfile.decoShop);
    state.membership = normalizeMembership(serverProfile.membership);
  }

  // 배경을 사거나 만들면 서버가 그 배경을 입힌 프로필을 돌려준다 — 고른 배경도 서버 값으로(adoptServerProfile 뒤에 부른다).
  function adoptServerDecoTheme(serverProfile) {
    state.profileDeco.theme = normalizeProfileDeco(serverProfile?.profileDeco).theme;
  }

  // 시즌 프로 · 엘리트 기록은 서버만 바꾼다 — 받은 값이 다르면 그대로 쓴다. 바뀌었으면 true.
  function applyServerHonors(serverProfile) {
    if (!serverProfile || typeof serverProfile.seasonHonors !== "object") return false;
    const next = normalizeSeasonHonors(serverProfile.seasonHonors);
    if (JSON.stringify(next) === JSON.stringify(state.seasonHonors)) return false;
    state.seasonHonors = next;
    return true;
  }

  // 서버가 **혼자** 바꾸는 값만 골라 받아들인다 — 새로고침 없이 화면에 반영하기 위한
  // 길이다(사용자 요청 — "새로고침 안해도 바로 반영되게"). 지금은 휴면 방지 차감
  // (0. 설계/9. 휴면 방지.md)과 시즌 종료 강등이 여기 해당한다.
  //
  // adoptServerProfile(상품 구매 뒤)과 달리 보석·레벨·무기처럼 **클라이언트가 계산하는
  // 값은 절대 건드리지 않는다** — 그쪽을 덮어쓰면 아직 저장되지 않은 방금의 변화가
  // 사라진다. 그리고 서버가 실제로 경계를 넘겼을 때(dormancyBoundary가 앞설 때)만
  // 반영한다. 부르는 쪽(main.js의 pollProfile)이 "로비에 있고 저장 중이 아닐 때"만
  // 부르므로, 그 순간 이 클라이언트의 값과 서버의 값은 같은 지점에서 출발한다.
  //
  // 바뀐 게 있으면 true — 부르는 쪽이 그때만 화면을 다시 그린다.
  function syncServerOwnedState(serverProfile) {
    let changed = false;
    rouletteFilter = readRouletteFilter(serverProfile, state.username);
    drawFilter = readDrawFilter(serverProfile, state.username);
    adminCheats = readAdminCheats(serverProfile, state.username);
    const boundary = normalizeDormancyCount(serverProfile.dormancyBoundary);
    if (boundary > state.dormancyBoundary) {
      state.dormancyBoundary = boundary;
      state.dormancyMatches = normalizeDormancyCount(serverProfile.dormancyMatches);
      state.dormancyPenaltyDays = normalizeDormancyCount(serverProfile.dormancyPenaltyDays);
      state.dormancyPenaltyLost = normalizeDormancyCount(serverProfile.dormancyPenaltyLost);
      state.dormancyRecoveryMatches = normalizeDormancyCount(serverProfile.dormancyRecoveryMatches);
      // 랭크 포인트는 이 경계 처리에서 깎였을 수 있다 — 서버 값이 더 낮을 때만 내린다.
      // (올리지는 않는다: 올라가는 쪽은 언제나 이 클라이언트가 계산해 올려 보낸 값이다.)
      const serverRp = normalizeRankPoints(serverProfile.rankPoints, state.rankPoints);
      if (serverRp < state.rankPoints) state.rankPoints = serverRp;
      changed = true;
    }
    // 로얄 패스 — 다른 탭·기기에서 산 로얄도 새로고침 없이 켜진다(이 값은 서버만 바꾼다).
    if (typeof serverProfile.passRoyalMonth === "string" && serverProfile.passRoyalMonth !== state.passRoyalMonth) {
      state.passRoyalMonth = serverProfile.passRoyalMonth;
      changed = true;
    }
    if (typeof serverProfile.passUltimateMonth === "string" && serverProfile.passUltimateMonth !== state.passUltimateMonth) {
      state.passUltimateMonth = serverProfile.passUltimateMonth;
      changed = true;
    }
    // 멤버십 — 다른 탭 · 기기에서 결제해 켜진 것도 새로고침 없이(이 값은 서버만 바꾼다, 0. 설계/26. 멤버십.md).
    const membershipNow = normalizeMembership(serverProfile.membership);
    if (JSON.stringify(membershipNow) !== JSON.stringify(state.membership)) {
      state.membership = membershipNow;
      changed = true;
    }
    // 관리자가 준 패스 토큰·얼리액세스 티켓도 새로고침 없이 들어온다 — 받아 넣은 뒤 저장까지 해야 다음 조회에서 또 받지 않는다.
    if (applyAdminGrants(serverProfile)) {
      save();
      changed = true;
    }
    // 시즌이 바뀌었다 — 서버가 전원을 브론즈 1로 되돌렸다. 시즌 번호로 가린다(applyServerSeason).
    if (applyServerSeason(serverProfile)) changed = true;
    // 관리자가 랭크 포인트를 바꿨다(applyServerRank).
    if (applyServerRank(serverProfile)) changed = true;
    // 시즌 프로 · 엘리트를 받았다(서버가 리더보드 등수로 준다) — 새로고침 없이 칭호 · 테두리가 열리고 업적("프로 시즌" 등)도 다시 잰다.
    if (applyServerHonors(serverProfile)) {
      save();
      changed = true;
    }
    // 시즌 종료 표식 — 관리자 페이지 "시즌 종료(테스트)"처럼 시즌 번호와 함께 오지 않는 경우를 위해 남겨 둔다.
    if (serverProfile.pendingSeasonReset && !state.pendingSeasonReset) {
      state.pendingSeasonReset = serverProfile.pendingSeasonReset;
      state.rankPoints = normalizeRankPoints(serverProfile.rankPoints, state.rankPoints);
      changed = true;
    }
    return changed;
  }

  // 아직 서버로 못 보낸 변화가 있나 — 위 syncServerOwnedState를 부를 안전한 때인지
  // 판단하는 데 쓴다(저장이 날아가는 중이면 서버 값이 한 박자 과거다).
  function hasPendingSave() {
    return saveLoop !== null || saveDirty;
  }

  // 이 두 줄은 위 저장 큐 선언보다 **뒤**에 있어야 한다 — 날짜/주기가 바뀌어 있으면
  // 그 자리에서 save()를 부르고, save()는 위의 let saveDirty/saveLoop를 읽기 때문에
  // 선언 전에 부르면 TDZ(초기화 전 접근)로 터진다.
  ensureDailyReset();
  ensureWeaponQuestReset();
  ensurePassReset();
  ensurePassDaily();
  ensureDailyShop();
  if (applyAdminGrants(serverProfile)) save(); // 접속하지 않은 동안 관리자가 준 패스 토큰, 사거나 받은 스킨 뽑기
  // 접속하지 않은 동안 지난 얼리액세스 조각 지급과 오늘의 무료 보호권 — 메뉴가 들어오자마자 한 번 알린다(takeInitialForge).
  let initialForge = { ...settleForge(), protect: 0 };
  initialForge.protect = ensureProtectDaily();

  function ensureDailyReset() {
    const today = todayKeyKST();
    // 업적 "출석" — 접속한 날(KST) 수. 날짜를 숫자(20261213)로 남겨 같은 날은 한 번만 센다.
    const dayNum = Number(today.replaceAll("-", ""));
    const achStats = state.achievements.stats;
    if (Number.isInteger(dayNum) && achStats.lastDay !== dayNum) {
      // 업적 "연속 출석" — 어제도 들어왔으면 이어지고, 아니면 1일부터 다시.
      const prev = String(achStats.lastDay);
      const prevKey = prev.length === 8 ? `${prev.slice(0, 4)}-${prev.slice(4, 6)}-${prev.slice(6, 8)}` : "";
      achStats.dayStreak = prevKey && daysBetweenKstDates(prevKey, today) === 1 ? achStats.dayStreak + 1 : 1;
      achStats.bestDayStreak = Math.max(achStats.bestDayStreak, achStats.dayStreak);
      achStats.lastDay = dayNum;
      achStats.days += 1;
      save();
    }
    if (state.quests.date !== today) {
      state.quests = { date: today, progress: {}, claimed: [], coinClaimed: false };
      save();
    }
  }

  // 무기 퀘스트는 2일마다 초기화되며, 그때마다 무기 2종을 새로 뽑는다(0. 설계/
  // 7. 경제 시스템.md "무기 퀘스트"). 일일 퀘스트와 달리 이 판단은 서버가 아니라
  // 클라이언트가 전담한다 — 같은 문서의 "저장" 절 참고.
  function ensureWeaponQuestReset() {
    const today = todayKeyKST();
    if (daysBetweenKstDates(state.weaponQuests.cycleStart, today) >= WEAPON_QUEST_CYCLE_DAYS) {
      state.weaponQuests = {
        cycleStart: today,
        weapons: pickWeaponQuestTargets(state.username, today),
        progress: {},
        claimed: [],
      };
      save();
    }
  }

  function addExp(amount) {
    state.exp += amount;
    let levelsGained = 0;
    // 경험치가 아주 많이 들어오면(관리자가 준 큰 연승의 보너스 등) 한 레벨씩 세는 아래 줄이 수천만 번 돈다. 필요 경험치가
    // 레벨 × 단계라 레벨 L부터 k레벨을 올리는 데 드는 양은 단계 × (kL + k(k − 1) / 2)이다 — 그 식으로 한 번에 건너뛰고(안전하게
    // 한 레벨 덜), 남은 몇 레벨만 아래 줄이 센다. 결과는 한 레벨씩 센 것과 같다.
    if (state.exp > expToNext(state.level) * 64) {
      const step = LEVEL.expPerLevelStep;
      const b = 2 * state.level - 1;
      const k = Math.floor((-b + Math.sqrt(b * b + (8 * state.exp) / step)) / 2) - 1;
      if (k > 0) {
        state.exp -= step * (k * state.level + (k * (k - 1)) / 2);
        state.level += k;
        levelsGained += k;
      }
    }
    while (state.exp >= expToNext(state.level)) {
      state.exp -= expToNext(state.level);
      state.level++;
      levelsGained++;
    }
    const gemsGained = levelsGained * LEVEL.gemsPerLevelUp;
    if (gemsGained > 0) addGems(gemsGained);
    return { leveledUp: levelsGained > 0, gemsGained };
  }

  // 보석·코인은 BigInt, amount는 보통 숫자다 — BigInt끼리만 더하고 뺄 수 있어 바꿔서 쓴다.
  // 더한 결과는 보유 한도(30자리)에서 멈춘다 — 넘친 만큼은 사라진다.
  function addGems(amount) {
    state.gems = toCurrency(state.gems + toCurrency(amount));
  }

  function trySpendGems(amount) {
    const cost = toCurrency(amount);
    if (state.gems < cost) return false;
    state.gems -= cost;
    // 업적 "보석 사용" — 쓴 보석의 합(10억에서 멈춘다)
    const st = state.achievements.stats;
    st.gemsSpent = Number(BigInt(st.gemsSpent) + cost > 1_000_000_000n ? 1_000_000_000n : BigInt(st.gemsSpent) + cost);
    return true;
  }

  function addCoins(amount) {
    state.coins = toCurrency(state.coins + toCurrency(amount));
  }

  function trySpendCoins(amount) {
    const cost = toCurrency(amount);
    if (state.coins < cost) return false;
    state.coins -= cost;
    return true;
  }

  function isUnlocked(weaponId) {
    const def = WEAPONS[weaponId];
    // 보석 가격(price)도 현금 전용 가격(cashPriceWon)도 없으면 기본 무기(공짜)다 — 산탄총처럼
    // price 없이 cashPriceWon만 있는 "현금 전용 무기"(사용자 확정 — "보석으로 못 삼")를
    // 여기서 공짜로 취급하면 안 된다.
    if (!def?.price && !def?.cashPriceWon) return true;
    // 정식 출시 전 무기(adminOnly — 스토퍼)는 관리자가 아니면 가지고 있어도(판매 상품 등으로 받았어도) 못 쓴다(사용자 확정).
    if (def.adminOnly && state.username !== ADMIN_USERNAME) return false;
    return state.unlockedWeapons.includes(weaponId);
  }

  // 강력 총처럼 def.releaseAt(출시 시각)이 있는 무기가 아직 출시 전인지 — 클라이언트
  // 기기 시각 기준이다(이 프로젝트의 다른 값들과 같은 신뢰 모델, 치트 방지는 범위 밖).
  // releaseAt이 없는 무기는 항상 출시된 것으로 취급하고, 관리자 계정은 출시일과 무관하게
  // 항상 구매할 수 있다(사용자 확정).
  function isReleased(weaponId) {
    if (state.username === ADMIN_USERNAME) return true;
    // 정식 출시 전 무기(config.js의 adminOnly — 스토퍼)는 관리자만 — 출시 시각이 따로 없다(사용자 확정, "정식 출시 하고 나서").
    if (WEAPONS[weaponId]?.adminOnly) return false;
    const releaseAt = WEAPONS[weaponId]?.releaseAt;
    if (!releaseAt) return true;
    return Date.now() >= new Date(releaseAt).getTime();
  }

  // 상점(=시작 메뉴 무기 버튼)에서 무기를 산다. 보석이 모자라거나 아직 출시 전이면
  // 아무 것도 바꾸지 않고 false.
  function purchaseWeapon(weaponId) {
    if (isUnlocked(weaponId)) return true;
    if (!isReleased(weaponId)) return false;
    const def = WEAPONS[weaponId];
    if (!trySpendGems(def.price)) return false;
    state.unlockedWeapons.push(weaponId);
    save();
    return true;
  }

  function isSkinOwned(skinId) {
    if (state.ownedSkins.includes(skinId)) return true;
    // 정식 출시 전 무기(adminOnly — 스토퍼)의 스킨은 관리자가 가진 것으로 친다 — 뽑기로 뽑지 않아도 장착해 보고 고칠 수 있어야
    // 한다. 저장에는 남기지 않는다.
    if (state.username !== ADMIN_USERNAME) return false;
    const skin = SKINS.find((s) => s.id === skinId);
    return Boolean(skin && WEAPONS[skin.weaponId]?.adminOnly);
  }

  // 무기 id를 주면 지금 그 무기에 장착된 스킨 id를 돌려준다 — 없으면(안 샀거나 해제) null,
  // 즉 기본 모양을 쓴다는 뜻이다(src/viewmodel.js의 setWeapon이 이 값을 받는다).
  function equippedSkinFor(weaponId) {
    return state.equippedSkins[weaponId] ?? null;
  }

  // 스킨을 보유시키고 바로 장착한다 — 룰렛 당첨 · 패스 50레벨 · 스킨 뽑기 · 오늘의 상점이 함께 쓴다. 받자마자 바로 장착되는 건
  // 예전 상점 구매 때 정한 원칙(사용자 확정)을 그대로 이어 쓴 것이다. 상점에서 보석으로 사는 길은 없어졌다(사용자 요청).
  function grantSkin(def) {
    state.ownedSkins.push(def.id);
    state.equippedSkins[def.weaponId] = def.id;
    // 가졌으니 더 기다릴 일이 없다 — 찜 목록에서 뺀다.
    if (state.wishlist.includes(def.id)) state.wishlist = state.wishlist.filter((id) => id !== def.id);
  }

  // 이미 산 스킨을 장착/해제 토글한다 — 장착 중이면 기본 모양으로 되돌리고, 해제돼 있으면
  // 다시 장착한다. 안 산 스킨이면 false. 해제할 때는 null을 넣는 대신 키 자체를 지운다 —
  // null을 넣으면 서버(server.py)의 "equippedSkins 값은 전부 문자열"이라는 검증에 걸려
  // 프로필 저장 전체가 실패했었다(equippedSkinFor는 어차피 키가 없어도 ?? null로
  // 똑같이 처리하니 동작은 그대로다). 한 번 산 스킨은 ownedSkins에 그대로 남으니 다시
  // 살 필요는 없다 — 이 토글은 장착 여부만 바꾼다.
  function toggleSkin(skinId) {
    const def = SKINS.find((s) => s.id === skinId);
    if (!def || !isSkinOwned(skinId)) return false;
    if (state.equippedSkins[def.weaponId] === skinId) {
      delete state.equippedSkins[def.weaponId];
    } else {
      state.equippedSkins[def.weaponId] = skinId;
    }
    save();
    return true;
  }

  // ── 꾸미기(얼굴 · 위옷 · 바지) ─────────────────────────────────────────────
  function isCosmeticOwned(id) {
    return state.ownedCosmetics.includes(id);
  }

  // 부위(face · top · pants)에 지금 입은 아이템 id — 없으면 null(기본 모습). 가진 것만 돌려준다.
  function equippedCosmeticFor(slot) {
    const id = state.equippedCosmetics[slot] ?? null;
    return id && isCosmeticOwned(id) ? id : null;
  }

  // 지금 입은 세 부위 — 상대에게 위치 보고로 알리고(main.js), 옷장 미리보기가 입힌다.
  function outfit() {
    return { face: equippedCosmeticFor("face"), top: equippedCosmeticFor("top"), pants: equippedCosmeticFor("pants") };
  }

  // 입기/벗기 토글 — 그 부위에 입고 있던 다른 아이템은 벗겨진다. 안 가진 것이면 false. 벗을 때는 스킨처럼 키를 지운다.
  function toggleCosmetic(id) {
    const def = COSMETICS.find((c) => c.id === id);
    if (!def || !isCosmeticOwned(id)) return false;
    if (state.equippedCosmetics[def.slot] === id) delete state.equippedCosmetics[def.slot];
    else state.equippedCosmetics[def.slot] = id;
    save();
    return true;
  }

  function bumpQuestProgress(track, amount = 1) {
    ensureDailyReset();
    state.quests.progress[track] = (state.quests.progress[track] ?? 0) + amount;
  }

  // 매치 성과로 받을 경험치를 계산한다 — 규칙은 0. 설계/3. 레벨 시스템.md "경험치 획득"
  // (사용자 확정 — "이제부터 받는 EXP는 게임의 성과에 따라 받는다"). 예전엔 승패 두
  // 가지뿐이었다(승리 50 / 패배 25).
  //
  //   1. 기준 경험치는 라운드 스코어로 정한다 — 3:0 완승 100 … 0:3 완패 10.
  //   2. 10분 제한시간으로 끝났거나(timedOut) 누군가 퇴장해 중단된 매치는 스코어 표를 쓸 수
  //      없다(3점이 안 나왔으므로) — 라운드 점수가 앞선 쪽 25, 뒤진 쪽 10이고 완전 동점이면
  //      양쪽 다 25다(사용자 확정).
  //   3. 2v2/3v3만 처치 +5 / 사망 -5를 더한다(사용자 확정). 다 계산한 뒤에도 minMatchExp(10)
  //      아래로는 내려가지 않는다 — 사망이 많아도 "기존에 받는 10 EXP 정도 이하로는 떨어지지
  //      않는다"는 사용자 확정 조건이다.
  //
  // 화면에 내역을 그대로 보여줄 수 있도록(결과창의 경험치 내역) 계산 과정을 전부 돌려준다.
  function matchExpBreakdown({ myScore, oppScore, timedOut, teamMode }) {
    const scoreKey = `${myScore}:${oppScore}`;
    const tableExp = timedOut ? undefined : LEVEL.matchExp[scoreKey];
    // 표에 없는 스코어(제한시간 종료·중도 퇴장)는 우세/열세로 가린다.
    const base = tableExp ?? (oppScore > myScore ? LEVEL.drawBehindExp : LEVEL.drawAheadExp);
    const kills = teamMode ? state.killsThisMatch : 0;
    const deaths = teamMode ? state.deathsThisMatch : 0;
    const killBonus = kills * LEVEL.killExp;
    const deathPenalty = deaths * LEVEL.deathExp;
    const raw = base + killBonus - deathPenalty;
    const total = Math.max(LEVEL.minMatchExp, raw);
    return {
      base, kills, deaths, killBonus, deathPenalty, total, teamMode,
      byScore: tableExp !== undefined, // 스코어 표로 정한 기준이냐(아니면 우세/열세냐)
      floored: total > raw, // 하한에 걸려 깎임이 덜 반영됐나 — 결과창에서 안내한다
    };
  }

  // 매치가 끝날 때마다 부른다 — 성과만큼 경험치를 주고, "매치 플레이"/"매치 승리" 퀘스트
  // 진행도를 함께 올린다.
  //
  // 반드시 recordMatchKillCount()보다 **먼저** 불러야 한다 — 그쪽이 이번 매치 처치·사망
  // 수를 0으로 되돌리기 때문에, 순서가 뒤바뀌면 2v2/3v3 가산이 전부 0이 된다.
  //
  // ranked(랭크전 — 관리자의 봇 랭크 매치 포함)면 경험치를 주지 않는다(사용자 확정 — "랭크를
  // 할때엔 경험치를 주지 않는다", 0. 설계/3. 레벨 시스템.md "랭크전은 경험치가 없다"). 랭크전의
  // 보상은 랭크 포인트이고, 경험치는 일반 매치에서 번다. 내역(breakdown)은 그대로 계산해 둔다 —
  // 결과창의 성과 태그(완승·접전·제한시간)와 "내 팀" 표기가 그 값을 쓴다. 퀘스트·신뢰도 회복은
  // 랭크전도 똑같이 받는다.
  // opponentLeft: 누가 나가서 끝난 판(main.js의 onOpponentLeft) — 패스 퀘스트 "한 판 동안 한 번도 안
  // 죽기"는 끝까지 간 판만 센다(상대가 일찍 나가 준 판으로 깨면 의미가 없다).
  //
  // 연승(사용자 요청, 0. 설계/3. 레벨 시스템.md "연승") — streak가 참인 판(사람과 하는 랭크전 · 일반 매치)만 센다. 이기면 1 오르고,
  // 지거나 비기면 0이 된다. 2연승부터 (N - 1) × 5 경험치를 더 주는데, **일반 매치에서만** 준다(랭크전 승리는 연승 숫자만
  // 올린다 — 사용자 확정). 관리자의 봇 · 연습 매치는 streak가 거짓이라 연승을 잇지도 끊지도 않는다.
  function addMatchResult({ won, myScore, oppScore, timedOut = false, teamMode = false, ranked = false, opponentLeft = false, streak = false }) {
    const computed = matchExpBreakdown({ myScore, oppScore, timedOut, teamMode });
    const streakInfo = streak ? advanceWinStreak(won) : null;
    const streakBonus = streakInfo && !ranked ? streakInfo.bonus : 0;
    const breakdown = ranked
      ? { ...computed, total: 0, ranked: true, streak: streakInfo, streakBonus: 0 }
      : { ...computed, matchTotal: computed.total, total: computed.total + streakBonus, streak: streakInfo, streakBonus };
    const { leveledUp, gemsGained } = ranked ? { leveledUp: false, gemsGained: 0 } : addExp(breakdown.total);
    bumpQuestProgress("matches");
    if (won) bumpQuestProgress("wins");
    // 업적 — 끝까지 한 판 · 승리 · 랭크전 승리 · 한 번도 안 죽은 승리(상대가 나가 끝난 판은 빼고).
    const achStats = state.achievements.stats;
    achStats.matches += 1;
    if (ranked) {
      achStats.rankedMatches += 1;
      // 랭크전 연승 — 랭크전끼리만 잇는다(일반 매치 연승과 따로).
      achStats.rankedStreak = won ? achStats.rankedStreak + 1 : 0;
      achStats.rankedBestStreak = Math.max(achStats.rankedBestStreak, achStats.rankedStreak);
    }
    // 한 판 최고 피해 · 헤드샷 처치 — 패스가 이번 판 동안 센 값(settlePassMatch가 아래에서 비우기 전에 읽는다).
    achStats.bestDamage = Math.max(achStats.bestDamage, Math.round(passMatch.damage));
    achStats.bestHeadshots = Math.max(achStats.bestHeadshots, passMatch.headshotKills);
    if (won) {
      achStats.wins += 1;
      if (ranked) achStats.rankedWins += 1;
      if (teamMode) achStats.teamWins += 1;
      else achStats.duelWins += 1;
      if (!opponentLeft && state.deathsThisMatch === 0) {
        achStats.flawless += 1;
        if (ranked) achStats.rankedFlawless += 1;
      }
      // 완승(상대 0점) · 접전 승리(1점 차) — 상대가 나가 끝난 판은 빼고.
      if (!opponentLeft && Number.isFinite(myScore) && Number.isFinite(oppScore)) {
        if (oppScore === 0) achStats.shutouts += 1;
        else if (myScore - oppScore === 1) achStats.clutchWins += 1;
      }
    }
    // 끝까지 한 매치는 신뢰도를 되돌려 준다(0. 설계/8. 신뢰도.md). **연습 모드도 센다** —
    // 신뢰도가 70 이하로 떨어지면 랭크전 자체를 못 돌리니, 랭크전만 완주로 셌다면 한 번
    // 잠긴 계정은 영원히 풀 길이 없다.
    const trustGained = gainTrustForCleanMatch();
    // 패스 — 랭크전·일반 매치·봇 매치 모두 승리 3 / 패배 1토큰(사용자 확정, 0. 설계/13. 패스.md).
    const pass = settlePassMatch({ won, completed: true, noDeath: !opponentLeft && state.deathsThisMatch === 0 });
    save();
    return {
      leveledUp, level: state.level, expGained: breakdown.total, gemsGained,
      exp: state.exp, expToNext: expToNext(state.level), breakdown,
      trust: state.trust, trustGained, pass,
    };
  }

  // 연승을 한 판만큼 진행한다 — 이기면 +1(최고 기록도 갱신), 아니면 0. 돌려주는 값: { count: 이번 판 뒤의 연승,
  // bonus: 이번 판의 연승 보너스 경험치(2연승부터 (N - 1) × 5), broken: 이번 판에 끊긴 연승(2연승 이상이었을 때만, 아니면 0) }.
  function advanceWinStreak(won) {
    const before = state.winStreak;
    if (won) {
      state.winStreak = before + 1;
      state.bestWinStreak = Math.max(state.bestWinStreak, state.winStreak);
    } else {
      state.winStreak = 0;
    }
    const count = state.winStreak;
    return {
      count,
      best: state.bestWinStreak,
      bonus: count >= LEVEL.winStreakShowFrom ? (count - 1) * LEVEL.winStreakExp : 0,
      broken: !won && before >= LEVEL.winStreakShowFrom ? before : 0,
    };
  }

  // 끝까지 한 랭크전 **한 판**을 휴면 방지에 반영한다(0. 설계/9. 휴면 방지.md). 도중
  // 이탈한 판은 부르지 않는다(사용자 확정 — "매치 도중에 이탈한 판은 한걸로 인정되지
  // 않습니다") — main.js의 onMatchEnd에서만 부르고 forfeitMatch에서는 부르지 않는다.
  //
  // 차감 중이라면 그 판은 **차감을 멈추기 위한 3판**으로 센다 — 주간 바에는 들어가지
  // 않는다(사용자 확정 — "그 3판은 휴면 방지 랭크 매치 바에 포함되지 않는다").
  function recordRankedMatchForDormancy() {
    if (state.dormancyPenaltyDays > 0) {
      state.dormancyRecoveryMatches += 1;
      if (state.dormancyRecoveryMatches >= DORMANCY_RECOVERY_MATCHES) {
        // 멈춘다 — 다음 날 09:00에 더 깎이지 않는다. 이미 깎인 점수는 돌려주지 않는다
        // (사용자 확정 — "1번 깍이는건 확정").
        state.dormancyPenaltyDays = 0;
        state.dormancyPenaltyLost = 0;
        state.dormancyRecoveryMatches = 0;
      }
    } else {
      state.dormancyMatches += 1;
    }
    save();
  }

  // 관리자가 바꾼 신뢰도(관리자 페이지 "신뢰도 조정")를 받아들인다 — 서버 프로필의 조정 번호가 내
  // 것보다 클 때만. 클라이언트는 프로필을 통째로 저장하므로 이걸 안 하면 다음 저장이 관리자 조정을
  // 옛 값으로 덮는다(서버도 막지만, 화면이 바뀐 값을 보여줘야 한다). 바뀌었으면 true —
  // main.js가 신뢰도 화면·랭크전 버튼을 다시 그린다(onServerTrustChange).
  let onServerTrustChange = null;

  // 관리자가 랭크 포인트를 바꿨다 — 서버의 번호(rankRev)가 내 것보다 클 때만 그 점수를 받는다. 바뀌었으면 true.
  function applyServerRank(serverProfile) {
    const rev = normalizeCount(serverProfile?.rankRev);
    if (rev <= state.rankRev) return false;
    state.rankPoints = normalizeRankPoints(serverProfile.rankPoints, state.rankPoints);
    state.maxRankPoints = maxRankPoints(state.maxRankPoints, state.rankPoints);
    state.rankRev = rev;
    return true;
  }

  function applyServerTrust(serverProfile) {
    const rev = normalizeCount(serverProfile?.trustRev);
    if (rev <= state.trustRev) return false;
    state.trust = normalizeTrust(serverProfile.trust ?? TRUST_START);
    state.trustLeaveCount = normalizeCount(serverProfile.trustLeaveCount);
    state.trustCleanStreak = normalizeCount(serverProfile.trustCleanStreak);
    state.trustRev = rev;
    onServerTrustChange?.();
    return true;
  }

  // 시즌이 바뀌어 서버가 전원을 브론즈 1로 되돌렸을 때(0. 설계/4. 랭크 시스템.md "시즌 전환 시 포인트 처리") —
  // 서버의 시즌 번호가 내 것보다 클 때만 랭크 묶음(포인트 · 시즌 판수 · 휴면 방지 · 시즌 종료 표식)을 받는다.
  // 바뀌었으면 true — main.js가 화면을 다시 그리고 시즌 종료 모션을 띄운다(onServerSeasonChange).
  let onServerSeasonChange = null;

  function applyServerSeason(serverProfile) {
    const season = normalizeCount(serverProfile?.rankSeason);
    if (season <= state.rankSeason) return false;
    state.rankSeason = season;
    state.rankPoints = normalizeRankPoints(serverProfile.rankPoints);
    state.rankMatchesPlayed = serverProfile.rankMatchesPlayed ?? 0;
    state.pendingSeasonReset = serverProfile.pendingSeasonReset ?? null;
    state.dormancyMatches = normalizeDormancyCount(serverProfile.dormancyMatches);
    state.dormancyPenaltyDays = normalizeDormancyCount(serverProfile.dormancyPenaltyDays);
    state.dormancyPenaltyLost = normalizeDormancyCount(serverProfile.dormancyPenaltyLost);
    state.dormancyRecoveryMatches = normalizeDormancyCount(serverProfile.dormancyRecoveryMatches);
    onServerSeasonChange?.();
    return true;
  }

  // 매치를 끝까지 했을 때의 신뢰도 회복 — 실제로 오른 양을 돌려준다(상한 100에 걸리면 0).
  function gainTrustForCleanMatch() {
    const next = applyTrustCleanMatch(state.trust, state.trustLeaveCount, state.trustCleanStreak);
    state.trust = next.trust;
    state.trustLeaveCount = next.leaveCount;
    state.trustCleanStreak = next.cleanStreak;
    return next.gained;
  }

  // 매치 도중 Esc로 이탈하면(main.js의 forfeitMatch) 패배로 기록하되 경험치는 0이다 — 끝까지
  // 싸우고 진 것(스코어에 따라 10~35)보다 더 가혹한 페널티를 둬서 이탈을 억제한다. breakdown이
  // null이라 결과창은 내역 대신 "도중 이탈" 한 줄만 띄운다. "매치 플레이" 퀘스트 진행도는 그대로
  // 올라간다(실제로 매치가 진행되긴 했으므로).
  //
  // 신뢰도는 **어느 매치에서든** 깎는다 — 랭크전·일반 매치·봇 매치(관리자의 연습·봇 랭크 매치)
  // 전부(사용자 확정 — "나가면 신뢰도가 깍이게 (봇 매치도)", "연습 모드도 깎음",
  // 0. 설계/8. 신뢰도.md "깎이는 규칙"). 예전엔 랭크전 이탈만 깎았다.
  // queuePenalty(랭크전 이탈)면 추가로 다음 **랭크전** 큐 참가를 일정 시간 막는다 — 시간이
  // 지나면 풀리는 단기 제재라 일반 매치는 막지 않는다. 그 동안 일반 매치로 신뢰도를 되돌린다.
  // streak(사람과 하는 판)이면 이탈은 패배라 연승도 끊긴다.
  function addForfeitResult({ queuePenalty = false, streak = false } = {}) {
    bumpQuestProgress("matches");
    const streakInfo = streak ? advanceWinStreak(false) : null;
    if (queuePenalty) {
      state.pvpLeaveCount += 1;
      state.pvpPenaltyUntil = Date.now() + leavePenaltyDuration(state.pvpLeaveCount);
    }
    // 관리자 계정은 나가도 신뢰도가 깎이지 않는다(사용자 요청 — "관리자 계정만 나가도 신뢰도가
    // 안 깍인다") — 기능을 시험하느라 판을 자주 끊기 때문이다. 연속 완주 기록도 그대로 둔다.
    const trustExempt = state.username === ADMIN_USERNAME;
    let trustLost = 0;
    if (!trustExempt) {
      // trustLeaveCount는 **이번 이탈 전까지의 횟수**를 그대로 넘긴다(applyTrustLeave가
      // +1 해서 돌려준다). 위 pvpLeaveCount처럼 미리 1을 올려 두고 -1을 넘기면 안 된다 —
      // 그러면 처음에 -1이 들어가 횟수가 0에 머물러 영원히 -5만 깎인다(테스트로 잡았다).
      const next = applyTrustLeave(state.trust, state.trustLeaveCount);
      trustLost = next.lost;
      state.trust = next.trust;
      state.trustLeaveCount = next.leaveCount;
      state.trustCleanStreak = next.cleanStreak;
    }
    // 도중 이탈은 패스 토큰도 없다 — 끝까지 한 판만 센다. 그 판 도중에 이미 끝낸 퀘스트는 그대로 남는다.
    const pass = settlePassMatch({ won: false, completed: false });
    save();
    return {
      leveledUp: false, level: state.level, expGained: 0, gemsGained: 0,
      exp: state.exp, expToNext: expToNext(state.level), breakdown: null,
      trust: state.trust, trustLost, trustExempt, pass, streak: streakInfo,
    };
  }

  // 시즌 종료 강등 모션을 띄운 뒤 부른다 — 표식을 지우고 서버에도 반영해서 다음 로그인
  // 때 같은 모션이 또 뜨지 않게 한다.
  function clearSeasonReset() {
    if (!state.pendingSeasonReset) return;
    state.pendingSeasonReset = null;
    save();
  }

  function addHeadshot() {
    bumpQuestProgress("headshots");
    state.achievements.stats.headshots += 1; // 업적 "헤드샷" — 헤드샷으로 낸 처치
    save();
  }

  // 1v1/2v2/3v3 대전(랭크전)이 끝날 때만 부른다 — 봇 연습 매치는 랭크 대상이 아니다. 상대
  // 랭크 포인트는 서버가 매칭 시점에 DB에서 직접 읽어 보내준 값이라 상대가 속일 수 없다
  // (2. 개발/3. 서버 기술 선택.md "실시간 대전" 절 참고). 0 아래로는 안 내려간다.
  //
  // opponentRankPointsList는 상대 팀 전원의 랭크 포인트 배열이다(사용자 확정 — "개인 티어
  // vs 상대 팀 평균 티어", 0. 설계/4. 랭크 시스템.md "2v2/3v3 랭크 포인트" 참고). 1v1은
  // 원소 1개짜리 배열이라 평균이 그 한 명의 티어 그대로다. 과거 호출(숫자 하나)도 그대로
  // 배열로 감싸 받아 하위 호환을 유지한다.
  // testMatch: 관리자 전용 봇 랭크 매치냐(main.js의 botRankedMatch) — 하한을 적용하지 않는다.
  // **최종 점수 = 범위 점수(티어 차이) + 랭크 보너스(내 랭크) + 성과 점수.** 앞의 둘이 큰
  // 틀을 정하고(사용자 확정 — "랭크 보너스 점수 + 범위 점수가 최종 점수야"), 성과 점수가
  // 판마다 조금씩 흔든다(사용자 확정 — "그 얻는 점수가 매판 조금씩은 달라져야지").
  // computeRankDelta가 셋 다 계산한다.
  // performance: { myScore, oppScore, kills, deaths } — 안 주면 성과 점수 0(예전 동작).
  function applyRankResult(won, opponentRankPointsList, { testMatch = false, performance = null } = {}) {
    // 들어온 값이 무엇이든 정상 범위의 정수로 맞춰 계산한다 — 숫자가 아닌 값이 하나라도 섞이면 결과가 NaN이 됐다.
    const before = normalizeRankPoints(state.rankPoints);
    const myTierIndex = getRankInfo(before).tierIndex;
    const raw = Array.isArray(opponentRankPointsList) ? opponentRankPointsList : [opponentRankPointsList];
    const list = raw.map((rp) => normalizeRankPoints(rp, before));
    if (list.length === 0) list.push(before); // 상대 점수를 모르면 같은 티어로 본다
    const avgOpponentTierIndex = list.reduce((sum, rp) => sum + getRankInfo(rp).tierIndex, 0) / list.length;

    // 상대와의 티어 차이가 하는 일은 **점수를 더(덜) 주는 것 하나뿐**이다(사용자 확정 —
    // "점수만 더 주는 거지"). 센 상대를 이기면 더 받고 약한 상대에게 지면 더 깎이는 그
    // 정도가 0. 설계/4. 랭크 시스템.md의 차이별 증감표(= ranks.js의 DELTA_RANGES — 그 판마다
    // 범위 안에서 무작위)다.
    // 티어가 올라가는 건 그렇게 쌓인 점수가 100점 경계를 넘은 결과이지, 한 판으로 티어를
    // 건너뛰게 만드는 게 아니다. 관리자 봇 랭크 매치도 이 점에서는 똑같다 — 봇의 랭크를
    // 골라 차이를 만들면 그만큼 점수를 더 받을 뿐이다.
    //
    // testMatch가 하는 일은 아래 하한을 면제하는 것 하나뿐이다. 하한을 걸면 어느 티어로
    // 내려 두고 시작해도 한 판 만에 프로로 끌어올려져 시험 자체가 불가능하다(위
    // ADMIN_RANK_POINTS_FLOOR 주석). 진짜 랭크전에서, 그것도 매치 전에 이미 하한 위였을
    // 때만 건다.
    const floor =
      state.username === ADMIN_USERNAME && !testMatch && before >= ADMIN_RANK_POINTS_FLOOR
        ? ADMIN_RANK_POINTS_FLOOR
        : 0;
    // 프로 점수 레귤레이션 — 프로(3600점) 위로 100점마다 이기면 덜 받고 지면 더 잃는다(ranks.js의
    // applyProRegulation). 단계는 매치에 들어갈 때의 점수(before)로 잰다 — 랭크 보너스와 같은 기준이다.
    const rawDelta = computeRankDelta(myTierIndex, avgOpponentTierIndex, won, performance);
    const regulatedDelta = applyProRegulation(rawDelta, before, won);
    // 아주 큰 점수(BigInt)도 끝자리까지 맞게 더한다(ranks.js의 addRankPoints).
    state.rankPoints = maxRankPoints(floor, addRankPoints(before, regulatedDelta));
    // 화면에 보여줄 증감은 실제로 바뀐 폭 그대로다 — 하한에 걸렸을 때 "+22"처럼 사실과
    // 다른 숫자가 뜨지 않는다.
    const delta = Number(rankPointsGap(state.rankPoints, before));
    state.rankMatchesPlayed += 1;
    // 프로필 화면의 "최대 랭크"용 — 역대 최고점을 따로 기억해 둔다(시즌 리셋 — 브론즈 1 — 으로
    // rankPoints가 내려가도 이 값은 그대로 남는다).
    if (state.rankPoints > state.maxRankPoints) state.maxRankPoints = state.rankPoints;
    // 업적 — 승급(티어 · 랭크가 오른 횟수) · 한 판 최고 점수 · 랭크전을 뛴 시즌 수(시즌 번호 + 1을 남겨 같은 시즌은 한 번만).
    const achStats = state.achievements.stats;
    const moved = rankTransition(before, state.rankPoints);
    if (moved && (moved.kind === "rankUp" || moved.kind === "tierUp")) achStats.promotions += 1;
    if (delta > 0) achStats.bestRankGain = Math.max(achStats.bestRankGain, Math.min(delta, 1_000_000_000));
    const seasonMark = seasonAt().number + 1;
    if (achStats.lastRankSeason !== seasonMark) {
      achStats.lastRankSeason = seasonMark;
      achStats.rankSeasons += 1;
    }
    save();
    const info = getRankInfo(state.rankPoints);
    // transition은 단계가 실제로 바뀌었을 때만 들어온다(ranks.js의 rankTransition) —
    // 화면(src/main.js)이 이걸 보고 티어업/랭크업/강등 모션을 띄운다.
    return {
      delta, rankPoints: state.rankPoints, label: info.label, rank: info.rank, division: info.division,
      transition: rankTransition(before, state.rankPoints),
      // 결과창에 "브론즈 +10 RP · 라운드 +12 RP"처럼 왜 그 점수인지 적기 위한 내역
      // (사용자 확정). 랭크 보너스는 **매치 전** 랭크(myTierIndex)로 판정한다 — 그 판에서
      // 랭크가 바뀌어도 그 판의 보너스는 들어갈 때의 랭크를 따른다.
      // 레귤레이션으로 바뀐 몫도 한 줄로 적는다 — 안 그러면 내역을 더한 값과 실제 증감이 어긋나 보인다.
      performance: [
        ...rankBonusBreakdown(myTierIndex, won, performance),
        ...(regulatedDelta !== rawDelta ? [{ kind: "proRegulation", rp: regulatedDelta - rawDelta }] : []),
      ],
    };
  }

  // 퀘스트 목록 + 진행도 + 수령 가능 여부를 화면에 그대로 그릴 수 있는 형태로 돌려준다.
  function questStatus() {
    ensureDailyReset();
    return DAILY_QUESTS.map((q) => {
      const progress = Math.min(q.goal, state.quests.progress[q.track] ?? 0);
      return { ...q, progress, complete: progress >= q.goal, claimed: state.quests.claimed.includes(q.id) };
    });
  }

  function claimQuest(questId) {
    ensureDailyReset();
    const quest = DAILY_QUESTS.find((q) => q.id === questId);
    if (!quest || state.quests.claimed.includes(questId)) return false;
    if ((state.quests.progress[quest.track] ?? 0) < quest.goal) return false;
    state.quests.claimed.push(questId);
    addGems(quest.reward);
    state.achievements.stats.quests += 1; // 업적 "일일 퀘스트"
    // 일일 퀘스트 3개를 오늘 안에 전부 "받기"까지 마치면(진행도만 채운 게 아니라 실제
    // 수령까지) 코인 1개를 추가로 준다(사용자 확정) — 방금 이 호출로 막 다 채워졌을 때만
    // 한 번, coinClaimed로 같은 날 중복 지급을 막는다.
    if (!state.quests.coinClaimed && DAILY_QUESTS.every((q) => state.quests.claimed.includes(q.id))) {
      state.quests.coinClaimed = true;
      addCoins(1);
    }
    save();
    return true;
  }

  // 룰렛의 "랜덤 무기" 칸이 줄 수 있는 무기 목록 — 아직 안 가졌고, 이미 출시됐고,
  // **보석으로 살 수 있는**(price가 있는) 무기만이다.
  //
  // price가 없는 무기를 빼는 이유가 둘 있다. 기본 지급 무기(돌격소총·핸드건·주먹·C4)는
  // 애초에 전부 가지고 있어 줄 게 없고, 산탄총처럼 **현금 전용**(cashPriceWon만 있고
  // price가 없는, 사용자 확정 — "보석으로 못 삼") 무기는 공짜 룰렛으로 풀면 "보석으로도
  // 못 사게 해 둔" 결정과 정면으로 어긋난다(설계 결정).
  //
  // 그래서 "모든 무기가 다 있다"(= 50보석 대체 보상)의 뜻도 **보석으로 살 수 있는 무기를
  // 전부 가졌다**가 된다 — 현금 전용 무기를 안 샀다고 영영 대체 보상을 못 받진 않는다.
  function rouletteWeaponPool() {
    return Object.values(WEAPONS).filter(
      (def) => def.price && !isUnlocked(def.id) && isReleased(def.id),
    );
  }

  // 코인 1개를 써서 룰렛을 돌려 보석(또는 사용자 요청 — "2%의 확률로 랜덤 스킨",
  // "1%의 확률로 랜덤 무기")을
  // 얻는다(config.js의 ROULETTE 확률표). 코인이 없으면 null. 가중치 누적합 위에 0~100
  // 난수를 떨어뜨려 등수를 고른다 — 반환하는 index는 화면(src/ui.js)이 룰렛 휠을 실제로
  // 당첨된 칸에 맞춰 멈추는 애니메이션에 쓴다.
  function spinRoulette() {
    if (!trySpendCoins(1)) return null;
    state.achievements.stats.rouletteSpins += 1; // 업적 "룰렛"
    const index = pickWeightedIndex(ROULETTE, (e) => rouletteFilter.slots.includes(rouletteSlotKey(e)));
    const entry = ROULETTE[index];
    if (entry.weapon) {
      const pool = rouletteWeaponPool();
      if (pool.length === 0) {
        // 받을 무기가 안 남았으면 당첨을 날리는 대신 고정된 보석을 준다(스킨 칸과 같은 방식).
        addGems(ROULETTE_ALL_WEAPONS_OWNED_FALLBACK_GEMS);
        save();
        return { gems: ROULETTE_ALL_WEAPONS_OWNED_FALLBACK_GEMS, index, skinId: null, weaponId: null };
      }
      const picked = pool[Math.floor(Math.random() * pool.length)];
      state.unlockedWeapons.push(picked.id);
      save();
      return { gems: 0, index, skinId: null, weaponId: picked.id };
    }
    if (entry.skin) {
      // 등급을 먼저 정하고(config.js의 ROULETTE_SKIN_RARITIES) 그 등급의 안 가진 스킨 중에서 고른다.
      const { rarity } = ROULETTE_SKIN_RARITIES[
        pickWeightedIndex(ROULETTE_SKIN_RARITIES, (e) => rouletteFilter.rarities.includes(e.rarity))
      ];
      const unowned = SKINS.filter((s) => s.rarity === rarity && !s.drawOnly && skinObtainable(s) && !isSkinOwned(s.id)); // 뽑기 전용 스킨은 뽑기에서만
      if (unowned.length === 0) {
        // 그 등급을 전부 가진 계정은 그 등급의 스킨 값만큼 보석을 받는다(사용자 확정 — "룰렛에서 그 등급에
        // 맞는 스킨을 전부 보유할시, 그 등급의 보석 많큼을 얻고"). 다른 등급으로 다시 뽑지 않는다 — 그러면
        // 화면에 적힌 등급 확률이 거짓이 된다(설계 결정). 얼티밋은 상점 값이 없어 따로 정해 둔 보석을 준다.
        const gems = SKIN_RARITIES[rarity].price ?? SKIN_RARITIES[rarity].rouletteGems ?? 0;
        addGems(gems);
        save();
        return { gems, index, skinId: null, weaponId: null, rarity };
      }
      const picked = unowned[Math.floor(Math.random() * unowned.length)];
      grantSkin(picked);
      save();
      return { gems: 0, index, skinId: picked.id, weaponId: null, rarity };
    }
    const gems = entry.gems;
    addGems(gems);
    save();
    return { gems, index, skinId: null, weaponId: null };
  }

  // 상대를 죽였을 때 main.js가 어떤 무기로 죽였는지와 함께 부른다. 총 킬 수·이번 매치
  // 킬 수(프로필 화면, 사용자 요청)는 무기 종류와 무관하게 항상 올라간다 — 무기 퀘스트
  // 진행도만 그 무기가 이번 주기에 뽑힌 대상일 때로 한정한다(기존 동작 그대로).
  function addKill(weaponId) {
    state.totalKills += 1;
    state.killsThisMatch += 1;
    ensureWeaponQuestReset();
    if (state.weaponQuests.weapons.includes(weaponId)) {
      state.weaponQuests.progress[weaponId] = (state.weaponQuests.progress[weaponId] ?? 0) + 1;
    }
    if (progressKind(weaponId) === "kills") bumpWeaponProgress(weaponId);
    save();
  }

  // ── 무기 진행도(0. 설계/18. 무기 진행도.md) ─────────────────────────────────────────────
  // 총 · 근접 무기는 처치(위 addKill), 던지는 것 · 까는 것 · 쓰는 것은 쓴 횟수(아래 addWeaponUse)로 센다(weaponProgress.js의
  // progressKind). 단계에 닿아도 저절로 주지 않고 무기 진행도 창에서 받는다 — 스킨이 나오는 단계에서 무엇이 나왔는지 보여 준다.
  function bumpWeaponProgress(weaponId) {
    if (!WEAPONS[weaponId]) return;
    const entry = state.weaponProgress[weaponId] ?? (state.weaponProgress[weaponId] = { count: 0, claimed: 0 });
    entry.count += 1;
  }

  // 던지고 · 쓴 순간, 스토퍼가 상대를 묶은 순간, 상대가 내 지뢰를 밟은 순간 main.js가 부른다(사용자 매치에서만 — 사용자 지정 방 ·
  // 로비에서는 부르지 않는다). 처치로 세는 무기는 addKill이 센다.
  function addWeaponUse(weaponId) {
    if (progressKind(weaponId) === "kills") return;
    bumpWeaponProgress(weaponId);
    save();
  }

  // 그 무기에서 닿았지만 아직 안 받은 단계를 한꺼번에 받는다. 받은 게 없으면 null.
  //   { weaponId, steps: 받은 단계 수, shards: 받은 조각 합, skins: [받은 스킨 id], fallbacks: 스킨 대신 조각을 받은 횟수 }
  // 스킨 단계는 그 무기의 그 등급 스킨 중 **안 가진 것**에서 고르게 하나를 준다(받자마자 장착 — grantSkin). 다 가졌거나 하나도
  // 없으면 대신 조각(WEAPON_PROGRESS.skinFallbackShards)을 준다 — 같은 등급 스킨 단계가 아직 없으니 중복 처리는 이 경우뿐이다.
  function claimWeaponProgressQuiet(weaponId) {
    const entry = state.weaponProgress[weaponId];
    if (!entry) return null;
    const reached = milestonesReached(entry.count);
    if (entry.claimed >= reached) return null;
    const out = { weaponId, steps: 0, shards: 0, skins: [], fallbacks: 0 };
    let tenths = 0;
    while (entry.claimed < reached) {
      const step = progressMilestone(entry.claimed);
      tenths += Math.round((step.shards ?? 0) * 10);
      if (step.skin) {
        const pool = progressSkinPool(weaponId, step.skin).filter((skin) => !isSkinOwned(skin.id));
        if (pool.length) {
          const skin = pool[Math.floor(Math.random() * pool.length)];
          grantSkin(skin);
          out.skins.push(skin.id);
        } else {
          tenths += Math.round(progressSkinFallback(step.skin) * 10);
          out.fallbacks += 1;
        }
      }
      entry.claimed += 1;
      out.steps += 1;
    }
    state.skinShardTenths += tenths;
    out.shards = tenths / 10;
    return out;
  }

  function claimWeaponProgress(weaponId) {
    const out = claimWeaponProgressQuiet(weaponId);
    if (out) save();
    return out;
  }

  // 모든 무기의 받을 단계를 한꺼번에 — { steps, shards, skins, fallbacks, weapons: [받은 무기 id] }. 받은 게 없으면 null.
  function claimAllWeaponProgress() {
    const total = { steps: 0, shards: 0, skins: [], fallbacks: 0, weapons: [] };
    let tenths = 0;
    for (const weaponId of Object.keys(state.weaponProgress)) {
      const out = claimWeaponProgressQuiet(weaponId);
      if (!out) continue;
      total.steps += out.steps;
      tenths += Math.round(out.shards * 10);
      total.skins.push(...out.skins);
      total.fallbacks += out.fallbacks;
      total.weapons.push(weaponId);
    }
    if (!total.steps) return null;
    total.shards = tenths / 10;
    save();
    return total;
  }

  // 무기 진행도 창이 그대로 그릴 수 있는 한 덩어리 — 무기 하나: { weaponId, kind, count, claimed, reached, claimable, next, prevAt }.
  //   next: 다음에 닿을 단계(받을 게 남았으면 그 첫 단계), prevAt: 그 앞 단계의 수(막대의 출발점)
  function weaponProgressStatus(weaponId) {
    const entry = state.weaponProgress[weaponId] ?? { count: 0, claimed: 0 };
    const reached = milestonesReached(entry.count);
    const nextIndex = Math.min(entry.claimed, reached) < reached ? entry.claimed : reached;
    return {
      weaponId,
      kind: progressKind(weaponId),
      count: entry.count,
      claimed: entry.claimed,
      reached,
      claimable: Math.max(0, reached - entry.claimed),
      nextIndex,
      next: progressMilestone(nextIndex),
      prevAt: nextIndex > 0 ? progressMilestone(nextIndex - 1).at : 0,
    };
  }

  // 받을 단계가 남은 수(모든 무기 합) — 메뉴 버튼의 배지.
  function weaponProgressClaimable() {
    let n = 0;
    for (const entry of Object.values(state.weaponProgress)) n += Math.max(0, milestonesReached(entry.count) - entry.claimed);
    return n;
  }

  // 본인이 죽었을 때 main.js가 부른다(연습 모드·랭크전 공통).
  function addDeath() {
    state.deaths += 1;
    state.deathsThisMatch += 1;
    save();
  }

  // 매치가 끝날 때(승패·이탈·상대 퇴장 전부 포함) main.js가 부른다 — 이번 매치에서 쌓은
  // 킬 수를 "1판 최대 킬 수"(프로필 화면)와 비교해 갱신하고, 다음 매치를 위해 0으로
  // 되돌린다.
  function recordMatchKillCount() {
    if (state.killsThisMatch > state.maxKillsInMatch) {
      state.maxKillsInMatch = state.killsThisMatch;
    }
    state.killsThisMatch = 0;
    state.deathsThisMatch = 0;
    save();
  }

  // 무기 퀘스트 목록(이번 주기에 뽑힌 무기 2종) + 현재 단계 진행도를 화면에 그대로 그릴 수
  // 있는 형태로 돌려준다. 무기마다 단계 하나만 보여준다 — 받으면 다음 단계로 넘어가고,
  // 4단계를 다 받으면 done이 true가 된다.
  function weaponQuestStatus() {
    ensureWeaponQuestReset();
    return state.weaponQuests.weapons.map((weaponId) => {
      const claimedCount = state.weaponQuests.claimed.filter((id) => id.startsWith(`${weaponId}:`)).length;
      const done = claimedCount >= WEAPON_QUEST_TIERS.length;
      const tier = WEAPON_QUEST_TIERS[Math.min(claimedCount, WEAPON_QUEST_TIERS.length - 1)];
      const kills = state.weaponQuests.progress[weaponId] ?? 0;
      const progress = Math.min(tier.goal, kills);
      return {
        weaponId,
        weaponName: WEAPONS[weaponId].name,
        goal: tier.goal,
        reward: tier.reward,
        progress,
        complete: !done && kills >= tier.goal,
        done,
      };
    });
  }

  function claimWeaponQuest(weaponId) {
    ensureWeaponQuestReset();
    if (!state.weaponQuests.weapons.includes(weaponId)) return false;
    const claimedCount = state.weaponQuests.claimed.filter((id) => id.startsWith(`${weaponId}:`)).length;
    const tier = WEAPON_QUEST_TIERS[claimedCount];
    if (!tier) return false; // 이미 4단계를 다 받았다
    if ((state.weaponQuests.progress[weaponId] ?? 0) < tier.goal) return false;
    state.weaponQuests.claimed.push(`${weaponId}:${claimedCount}`);
    addGems(tier.reward);
    state.achievements.stats.weaponQuests += 1; // 업적 "무기 퀘스트"
    save();
    return true;
  }

  // ── 패스(0. 설계/13. 패스.md) ─────────────────────────────────────────────
  // 무료 트랙 + 로얄 트랙, 100레벨, 토큰 10개마다 1레벨, 매달 1일 0시(KST) 리셋(사용자 확정).

  function passLevel() {
    return passLevelFor(state.pass.tokens);
  }

  function passUltimateActive() {
    return state.passUltimateMonth !== "" && state.passUltimateMonth === state.pass.month;
  }

  // 트랙 → 받은 레벨 목록. 얼티밋을 사면 서버가 로얄도 함께 켠다(battle_pass.py의 grant_ultimate).
  function passClaimed(track) {
    return { free: state.pass.claimedFree, royal: state.pass.claimedRoyal, ultimate: state.pass.claimedUltimate }[track];
  }
  function passTrackOpen(track) {
    return track === "free" || (track === "royal" && passRoyalActive()) || (track === "ultimate" && passUltimateActive());
  }

  function passRoyalActive() {
    return state.passRoyalMonth !== "" && state.passRoyalMonth === state.pass.month;
  }

  // 토큰을 더한다 — 100레벨(1000토큰)에서 멈춘다. 실제로 더해진 양을 돌려준다.
  function addPassTokens(amount) {
    const before = state.pass.tokens;
    state.pass.tokens = Math.min(PASS_MAX_TOKENS, before + Math.max(0, amount));
    return state.pass.tokens - before;
  }

  // 관리자가 준 패스 토큰, 현금으로 사거나 관리자가 준 스킨 뽑기를 받아 넣는다. 둘 다 클라이언트가 쥐고 저장마다 통째로 덮어쓰는 값이라
  // 서버가 그 값을 직접 올리면 접속 중인 사람의 다음 저장에 지워진다. 그래서 서버는 지급 누계만 쥐고, 여기서
  // "누계 - 이미 받은 누계"만큼 더한다. 넣은 값과 받은 누계가 같은 저장으로 올라가므로 저장이 실패해도 두 번
  // 들어가거나 사라지지 않는다.
  function applyAdminGrants(serverProfile) {
    let changed = false;
    const tokens = normalizeCount(serverProfile?.passTokenGrants);
    if (tokens > state.passTokenGrantsApplied) {
      ensurePassReset();
      addPassTokens(tokens - state.passTokenGrantsApplied);
      state.passTokenGrantsApplied = tokens;
      changed = true;
    }
    const draws = normalizeCount(serverProfile?.drawGrants);
    if (draws > state.drawGrantsApplied) {
      state.draws += draws - state.drawGrantsApplied;
      state.drawGrantsApplied = draws;
      changed = true;
    }
    // 관리자가 준 연승(사용자 요청 — "연승은 관리자 페이지에서도 줄 수 있게") — 지금 연승에 더하고 최고 연승도 맞춘다.
    const streak = normalizeCount(serverProfile?.winStreakGrants);
    if (streak > state.winStreakGrantsApplied) {
      state.winStreak += streak - state.winStreakGrantsApplied;
      state.bestWinStreak = Math.max(state.bestWinStreak, state.winStreak);
      state.winStreakGrantsApplied = streak;
      changed = true;
    }
    // 관리자 레벨 지급 · 차감(사용자 요청 — "레벨 관리자 페이지에서 깍을수도 있게"). 올릴 때는 레벨만 올리고(경험치 그대로), 내릴 때는
    // 1 아래로 안 내려가고 경험치를 새 레벨의 필요 경험치 안으로 줄인다 — 안 그러면 다음 경험치에서 한꺼번에 도로 올라간다.
    const levelUp = normalizeCount(serverProfile?.levelGrants);
    if (levelUp > state.levelGrantsApplied) {
      state.level += levelUp - state.levelGrantsApplied;
      state.levelGrantsApplied = levelUp;
      changed = true;
    }
    const levelDown = normalizeCount(serverProfile?.levelTakes);
    if (levelDown > state.levelTakesApplied) {
      state.level = Math.max(1, state.level - (levelDown - state.levelTakesApplied));
      state.exp = Math.min(state.exp, Math.max(0, expToNext(state.level) - 1));
      state.levelTakesApplied = levelDown;
      changed = true;
    }
    // 보석 · 코인 — 지급 누계의 차이만큼 더하고, 차감 누계의 차이만큼 뺀다(0 아래로는 안 내려간다).
    const gemUp = toCurrency(serverProfile?.gemGrants);
    if (gemUp > state.gemGrantsApplied) {
      state.gems = toCurrency(state.gems + (gemUp - state.gemGrantsApplied));
      state.gemGrantsApplied = gemUp;
      changed = true;
    }
    const gemDown = toCurrency(serverProfile?.gemTakes);
    if (gemDown > state.gemTakesApplied) {
      const d = gemDown - state.gemTakesApplied;
      state.gems = state.gems > d ? state.gems - d : 0n;
      state.gemTakesApplied = gemDown;
      changed = true;
    }
    const coinUp = toCurrency(serverProfile?.coinGrants);
    if (coinUp > state.coinGrantsApplied) {
      state.coins = toCurrency(state.coins + (coinUp - state.coinGrantsApplied));
      state.coinGrantsApplied = coinUp;
      changed = true;
    }
    return changed;
  }

  // 50레벨 스킨을 아직 안 골랐나 — 트랙이 열려 있고 50레벨에 닿았을 때만.
  function passSkinPending(track) {
    return passTrackOpen(track) && passLevel() >= PASS.skinReward.level && !state.pass.skinPicks[track];
  }

  function passSkinCandidates(track) {
    return passSkinChoices(state.username, state.pass.month, track, isSkinOwned);
  }

  // 50레벨 스킨을 받는다. 후보에 있는 스킨만 받을 수 있고, 그 등급을 다 가졌으면(후보 없음) 스킨 값을
  // 보석으로 준다. 그 칸의 스킨 뽑기(얼티밋 5 · 로얄 3 · 무료 1, 사용자 확정)도 이때 함께 준다. 못 받으면 null.
  function claimPassSkin(track, skinId) {
    ensurePassReset();
    if (!passSkinPending(track)) return null;
    const draws = passBonusDraws(track, PASS.skinReward.level);
    const choices = passSkinCandidates(track);
    if (choices.length === 0) {
      const gems = passSkinFallbackGems(track);
      state.pass.skinPicks[track] = PASS_SKIN_GEMS;
      addGems(gems);
      state.draws += draws;
      save();
      return { gems, draws };
    }
    const skin = choices.find((s) => s.id === skinId);
    if (!skin) return null;
    state.pass.skinPicks[track] = skin.id;
    grantSkin(skin);
    state.draws += draws;
    save();
    return { skin, draws };
  }

  // 달이 바뀌었으면 새 패스로 넘어간다. 그 전에 **지난달에 받지 않은 보상을 자동으로 넣어 준다**
  // (설계 결정 — 도달한 레벨의 보상은 이미 번 것이다. 수령 버튼을 안 눌렀다고 사라지면 억울하다).
  // 로얄 보상은 지난달에 로얄이었을 때만 — passRoyalMonth가 지난달 값으로 남아 있어 알 수 있다.
  // 일일 패스 퀘스트는 날짜 단위라 여기서 건드리지 않는다.
  function ensurePassReset() {
    const month = kstMonthKey();
    if (state.pass.month === month) return;
    if (state.pass.month) {
      const lastLevel = passLevelFor(state.pass.tokens);
      const wasRoyal = state.passRoyalMonth === state.pass.month;
      const wasUltimate = state.passUltimateMonth === state.pass.month;
      let gems = 0;
      let coins = 0;
      let draws = 0;
      for (let level = 1; level <= lastLevel; level++) {
        const free = !state.pass.claimedFree.includes(level) && passRewardFor("free", level);
        const royal = wasRoyal && !state.pass.claimedRoyal.includes(level) && passRewardFor("royal", level);
        const ultimate = wasUltimate && !state.pass.claimedUltimate.includes(level) && passRewardFor("ultimate", level);
        for (const r of [free, royal, ultimate]) {
          if (r) { gems += r.gems; coins += r.coins; draws += r.draws; }
        }
      }
      // 고르지 않은 50레벨 스킨은 후보의 첫 번째를 넣어 준다. 장착은 바꾸지 않는다 — 고른 적 없는 스킨이
      // 다음 매치에 갑자기 손에 들려 있으면 안 된다. 그 등급을 다 가졌으면 받을 때와 같이 보석으로 준다.
      let skins = 0;
      for (const track of ["free", "royal", "ultimate"]) {
        if (!passSkinPending(track)) continue;
        draws += passBonusDraws(track, PASS.skinReward.level);
        const [skin] = passSkinCandidates(track);
        if (skin) {
          state.ownedSkins.push(skin.id);
          skins += 1;
        } else {
          gems += passSkinFallbackGems(track);
        }
      }
      if (gems > 0) addGems(gems);
      if (coins > 0) addCoins(coins);
      if (draws > 0) state.draws += draws;
      if (gems > 0 || coins > 0 || draws > 0 || skins > 0) passCarryover = { month: state.pass.month, gems, coins, draws, skins };
    }
    state.pass = { ...normalizePass(null), month, daily: state.pass.daily };
    passMatch.startTokens = 0;
    save();
  }

  // 날짜가 바뀌었으면 오늘의 일일 패스 퀘스트 5개(등급마다 하나)를 새로 뽑는다. 연승 기록도
  // 그날 것이라 같이 0으로 돌아간다.
  function ensurePassDaily() {
    const today = kstDateKey();
    const daily = state.pass.daily;
    if (daily.date === today && daily.ids.length > 0) return;
    state.pass.daily = {
      date: today,
      ids: pickPassQuests(state.username, today, isUnlocked),
      progress: {},
      done: [],
      streak: 0,
    };
    save();
  }

  // 일일 패스 퀘스트 진행 — metric이 같은 오늘의 퀘스트를 올린다. scope가 "best"인 퀘스트(한 판
  // 딜량 · 연승 등)는 value가 "지금까지의 최고값"이라 더하지 않고 큰 쪽을 남긴다. 다 채우면 그
  // 자리에서 등급만큼 토큰을 넣고(받기 버튼 없이) 결과창에 보여 줄 알림을 쌓는다. 저장은 부르는
  // 쪽이 한다 — 맞힐 때마다 저장하면 연사 무기 한 탄창에 요청이 수십 번 나간다.
  function passQuestEvent(metric, value) {
    if (!(value > 0)) return false;
    ensurePassDaily();
    const daily = state.pass.daily;
    let completed = false;
    for (const id of daily.ids) {
      const quest = passQuestById(id);
      if (!quest || quest.metric !== metric || daily.done.includes(id)) continue;
      const before = daily.progress[id] ?? 0;
      const next = quest.scope === "best" ? Math.max(before, value) : before + value;
      daily.progress[id] = Math.min(quest.goal, next);
      if (next >= quest.goal) {
        daily.done.push(id);
        const tokens = PASS.questTokens[quest.grade] ?? 0;
        addPassTokens(tokens);
        passNotices.push({ id, grade: quest.grade, tokens });
        state.achievements.stats.passQuests += 1; // 업적 "패스 퀘스트"
        completed = true;
      }
    }
    return completed;
  }

  // 적에게 피해를 넣었을 때(main.js의 damageOpponent) — 봇·사람 공통.
  function passOnDamage(amount, weaponId, isHead) {
    if (!(amount > 0)) return;
    passMatch.damage += amount;
    state.achievements.stats.totalDamage = Math.min(1_000_000_000, state.achievements.stats.totalDamage + Math.round(amount)); // 업적 "누적 피해"
    let completed = passQuestEvent("damage", amount);
    completed = passQuestEvent("matchDamage", passMatch.damage) || completed;
    if (isHead) {
      completed = passQuestEvent("headshots", 1) || completed;
      if (weaponId === "sniper") completed = passQuestEvent("sniperHeadshots", 1) || completed;
    }
    if (completed) save();
  }

  // 내가 적을 처치했을 때(main.js — 봇은 damageOpponent, 사람은 onOpponentDeath). myHp는 그 순간
  // 내 체력, distance는 나와 쓰러진 적 사이 거리(m)다.
  function passOnKill({ weaponId, isHead = false, alive = true, myHp = 0, distance = 0 }) {
    passQuestEvent("kills", 1);
    if (isHead) {
      passQuestEvent("headshotKills", 1);
      passMatch.headshotKills += 1;
      passQuestEvent("matchHeadshotKills", passMatch.headshotKills);
    }
    if (WEAPONS[weaponId]?.melee) passQuestEvent("meleeKills", 1);
    if (weaponId === "fist") passQuestEvent("fistKills", 1);
    if (alive && myHp > 0 && myHp <= PASS_QUEST_RULES.clutchHp) passQuestEvent("clutchKill", 1);
    if (distance > PASS_QUEST_RULES.longKillDistance) passQuestEvent("longKill", 1);
    save();
  }

  // 라운드가 끝났을 때 — won은 내 팀이 이겼나, seconds는 교전 시작부터 걸린 시간, kills는 그
  // 라운드에 내가 직접 잡은 수, damageTaken은 그 라운드에 내가 받은 피해다.
  function passOnRoundEnd({ won, seconds, alive, hp, damageTaken, kills }) {
    if (!won) return;
    passQuestEvent("roundsWon", 1);
    if (kills >= 1) {
      if (seconds <= PASS_QUEST_RULES.fastRoundSeconds) passQuestEvent("fastRoundWin", 1);
      if (alive && hp >= PASS_QUEST_RULES.healthyRoundHp) passQuestEvent("healthyRoundWin", 1);
      if (alive && damageTaken === 0) passQuestEvent("untouchedRoundWin", 1);
    }
    save();
  }

  // 매치가 끝났을 때 패스를 정산한다 — 끝까지 한 판(completed)이면 승리 3 / 패배 1토큰(사용자 확정),
  // 도중 이탈이면 0이다(addForfeitResult). 결과창에 그릴 한 덩어리를 돌려주고 이번 판 기록을 비운다.
  function settlePassMatch({ won, completed, noDeath = false }) {
    ensurePassReset();
    ensurePassDaily();
    const levelBefore = passLevelFor(passMatch.startTokens);
    let matchTokens = 0;
    if (completed) {
      matchTokens = addPassTokens(won ? PASS.winTokens : PASS.lossTokens);
      passQuestEvent("matchesCompleted", 1);
      if (won) passQuestEvent("wins", 1);
      if (noDeath) passQuestEvent("noDeathMatch", 1);
    }
    // 연승은 오늘 끝까지 이긴 판이 이어진 수 — 지거나 비기거나 나가면 0으로 돌아간다.
    state.pass.daily.streak = completed && won ? state.pass.daily.streak + 1 : 0;
    passQuestEvent("winStreak", state.pass.daily.streak);
    const quests = passNotices;
    passNotices = [];
    passMatch = { damage: 0, headshotKills: 0, startTokens: state.pass.tokens };
    const level = passLevel();
    return {
      matchTokens,
      quests,
      levelBefore,
      level,
      tokens: state.pass.tokens,
      intoLevel: level >= PASS.levels ? PASS.tokensPerLevel : state.pass.tokens - level * PASS.tokensPerLevel,
      tokensPerLevel: PASS.tokensPerLevel,
      maxed: level >= PASS.levels,
    };
  }

  // 받을 수 있는 트랙 보상 개수 — 메뉴의 패스 카드 숫자 배지.
  function passClaimableCount() {
    ensurePassReset();
    const level = passLevel();
    const tracks = ["free", "royal", "ultimate"].filter(passTrackOpen);
    let count = 0;
    for (let lv = 1; lv <= level; lv++) {
      for (const track of tracks) if (passRewardFor(track, lv) && !passClaimed(track).includes(lv)) count++;
    }
    return count + tracks.filter(passSkinPending).length;
  }

  // 트랙 보상 하나를 받는다. 못 받으면(아직 도달 못 함·이미 받음·로얄 아님·빈 칸) null.
  function claimPassReward(track, level) {
    ensurePassReset();
    if (!passTrackOpen(track)) return null;
    if (!Number.isInteger(level) || level < 1 || level > passLevel()) return null;
    const list = passClaimed(track);
    if (list.includes(level)) return null;
    const reward = passRewardFor(track, level);
    if (!reward) return null;
    list.push(level);
    if (reward.gems > 0) addGems(reward.gems);
    if (reward.coins > 0) addCoins(reward.coins);
    if (reward.draws > 0) state.draws += reward.draws;
    save();
    return reward;
  }

  // 받을 수 있는 걸 전부 받는다 — 합계를 돌려준다(아무것도 없으면 count 0).
  function claimAllPassRewards() {
    ensurePassReset();
    const level = passLevel();
    const tracks = ["free", "royal", "ultimate"].filter(passTrackOpen);
    const total = { gems: 0, coins: 0, draws: 0, count: 0 };
    for (let lv = 1; lv <= level; lv++) {
      for (const track of tracks) {
        const list = passClaimed(track);
        const reward = passRewardFor(track, lv);
        if (!reward || list.includes(lv)) continue;
        list.push(lv);
        total.gems += reward.gems;
        total.coins += reward.coins;
        total.draws += reward.draws;
        total.count += 1;
      }
    }
    if (total.gems > 0) addGems(total.gems);
    if (total.coins > 0) addCoins(total.coins);
    if (total.draws > 0) state.draws += total.draws;
    if (total.count > 0) save();
    return total;
  }

  // 루비 뽑기 — 10보석을 내고 25% 루비 1개 / 70% 꽝 / 5% 10보석 돌려받기(사용자 확정). 보석이
  // 모자라면 null. 룰렛(spinRoulette)과 같은 신뢰 모델로 여기서 굴린다.
  function drawRuby() {
    const draw = PASS.rubyDraw;
    if (!trySpendGems(draw.costGems)) return null;
    const total = draw.rubyWeight + draw.nothingWeight + draw.refundWeight;
    const roll = Math.random() * total;
    let outcome = "nothing";
    if (roll < draw.rubyWeight) {
      outcome = "ruby";
      state.rubies += 1;
    } else if (roll >= draw.rubyWeight + draw.nothingWeight) {
      outcome = "refund";
      addGems(draw.costGems);
    }
    save();
    return { outcome, rubies: state.rubies };
  }

  // 패스 화면이 그대로 그릴 수 있는 한 덩어리.
  function passStatus() {
    ensurePassReset();
    ensurePassDaily();
    const p = state.pass;
    const level = passLevel();
    const maxed = level >= PASS.levels;
    return {
      month: p.month,
      resetAt: passResetAt(p.month),
      dailyResetAt: passDailyResetAt(p.daily.date),
      level,
      maxLevel: PASS.levels,
      tokens: p.tokens,
      tokensPerLevel: PASS.tokensPerLevel,
      intoLevel: maxed ? PASS.tokensPerLevel : p.tokens - level * PASS.tokensPerLevel,
      maxed,
      royal: passRoyalActive(),
      ultimate: passUltimateActive(),
      rubies: state.rubies,
      claimedFree: new Set(p.claimedFree),
      claimedRoyal: new Set(p.claimedRoyal),
      claimedUltimate: new Set(p.claimedUltimate),
      claimable: passClaimableCount(),
      // 50레벨 스킨 — 트랙별로 고른 스킨 id와, 아직 안 골랐으면 후보. 얼티밋부터 — "모두 받기"가 이 순서로 고르게 한다.
      skinPicks: { ...p.skinPicks },
      skinPending: ["ultimate", "royal", "free"].filter(passSkinPending).map((track) => ({
        track,
        rarity: PASS.skinReward.rarities[track],
        choices: passSkinCandidates(track),
      })),
      streak: p.daily.streak,
      quests: p.daily.ids.map((id) => {
        const quest = passQuestById(id);
        if (!quest) return null;
        return {
          ...quest,
          progress: Math.min(quest.goal, p.daily.progress[id] ?? 0),
          done: p.daily.done.includes(id),
          tokens: PASS.questTokens[quest.grade] ?? 0,
        };
      }).filter(Boolean),
    };
  }

  // ── 얼리액세스(0. 설계/16. 조각 RPG.md) ────────────────────────────────────────────────
  // 슬롯마다 0단계에서 강화한다(보석 10개, 실패하면 깨져 0단계로). "최종 결정"하면 그 시각부터 24시간마다 그 단계의
  // 조각을 받고, 2번 받으면 깨진다(빈 0단계 슬롯으로). 결정한 슬롯은 보석 100개로 버릴 수 있다. 예전 얼리액세스 티켓의
  // 규칙 그대로이고 받는 것만 스킨 뽑기 조각이다(사용자 요청).

  // 접속하지 않은 동안 지난 지급 — 메뉴가 들어오자마자 한 번 알린다.
  function takeInitialForge() {
    const value = initialForge;
    initialForge = { gained: 0, expired: 0, protect: 0 };
    return value;
  }

  // 결정한 슬롯의 지급을 따라잡는다 — 지난 지급 시각만큼 한꺼번에 넣고, 2번을 다 받았으면 깨뜨린다.
  // 넣은 조각(보이는 값)과 깨진 슬롯 수를 돌려준다.
  // gained — 이번에 들어온 조각 전부, lump — 그중 하루 한 번 몫으로 들어온 것(10분마다 조금씩 들어오는 10단계 이상은 빼고 센다 —
  // 메뉴가 그 조각마다 배너를 띄우지 않게, main.js).
  function settleForge(now = Date.now()) {
    let gainedTenths = 0;
    let lumpTenths = 0;
    let expired = 0;
    state.eaForge.items.forEach((item, index) => {
      if (!item.finalizedAt) return;
      const payout = eaPayout(item.stage);
      const due = Math.max(0, Math.min(payout.count, Math.floor((now - item.finalizedAt) / payout.intervalMs)));
      if (due > item.paid) {
        const got = eaPaidTenths(payout, due) - eaPaidTenths(payout, item.paid);
        gainedTenths += got;
        if (!payout.drip) lumpTenths += got;
        item.paid = due;
      }
      if (item.paid >= payout.count) {
        state.eaForge.items[index] = eaEmptySlot();
        expired += 1;
      }
    });
    if (gainedTenths > 0) {
      state.skinShardTenths += gainedTenths;
      // 업적 "조각 RPG 수확" — 받은 조각(0.1개 단위로 쌓는다)
      const st = state.achievements.stats;
      st.eaShardTenths = Math.min(1_000_000_000, st.eaShardTenths + gainedTenths);
    }
    if (gainedTenths > 0 || expired > 0) save();
    return { gained: gainedTenths / 10, lump: lumpTenths / 10, expired };
  }

  function forgeItem(index) {
    return Number.isInteger(index) ? state.eaForge.items[index] ?? null : null;
  }

  // 강화 한 번 — 결정하지 않은 슬롯만. 보석이 모자라면 { outcome: "noGems" }. 성공하면 단계가 하나 오르고, 실패하면 깨져
  // 0단계로 돌아간다. protect가 켜져 있고 보호권이 있으면 실패해도 단계를 지킨다 — 보호권은 실패해서 실제로 막았을 때만
  // 1장 쓴다. 0단계는 깨져도 잃을 게 없어 쓰지 않는다.
  function upgradeForge(index, { protect = false } = {}) {
    settleForge();
    const item = forgeItem(index);
    if (!item || item.finalizedAt || item.stage >= EA_MAX_STAGE) return null;
    if (!trySpendGems(EARLY_ACCESS.upgradeCostGems)) return { outcome: "noGems" };
    const from = item.stage;
    // 관리자 계정은 누르면 무조건 성공한다(사용자 요청 — "관리자 계정은 누르면 무저껀 성공하게") — 높은 단계를 시험할 수 있게.
    const success = hasUnlimitedProtect() || Math.random() * 100 < eaSuccessChance(from);
    // 업적 — 강화 성공 · 최고 단계 · 깨짐(8단계 이상에서 깨짐은 따로) · 보호권이 막음
    const st = state.achievements.stats;
    if (success) {
      item.stage = from + 1;
      st.eaUpgrades += 1;
      st.eaBest = Math.max(st.eaBest, item.stage);
    } else if (protect && from > 0 && (hasUnlimitedProtect() || state.eaProtect.count > 0)) {
      if (!hasUnlimitedProtect()) state.eaProtect.count -= 1;
      st.eaProtects += 1;
      save();
      return { outcome: "protected", from, stage: from, protectLeft: hasUnlimitedProtect() ? "∞" : state.eaProtect.count };
    } else {
      item.stage = 0;
      if (from > 0) {
        st.eaBreaks += 1;
        if (from >= 8) st.eaHighBreaks += 1;
      }
    }
    save();
    return { outcome: success ? "success" : "broken", from, stage: item.stage };
  }

  // 보호권 — 그날(KST) 처음 볼 때 무료 1장. 이미 3장이면 그날 몫은 없다. 넣은 장수를 돌려준다.
  function ensureProtectDaily() {
    const today = todayKeyKST();
    const p = state.eaProtect;
    if (p.freeDay === today) return 0;
    p.freeDay = today;
    const give = Math.max(0, Math.min(EA_PROTECT.freePerDay, EA_PROTECT.max - p.count));
    p.count += give;
    save();
    return give;
  }

  // 보석 50개로 1장 — 하루 3번까지, 3장을 가지고 있으면 못 산다.
  function buyProtect() {
    ensureProtectDaily();
    const today = todayKeyKST();
    const p = state.eaProtect;
    if (p.buyDay !== today) {
      p.buyDay = today;
      p.buys = 0;
    }
    if (p.count >= EA_PROTECT.max) return { ok: false, reason: "full" };
    const limit = protectBuyLimit();
    if (p.buys >= limit) return { ok: false, reason: "limit", limit };
    if (!trySpendGems(EA_PROTECT.priceGems)) return { ok: false, reason: "noGems" };
    p.count += 1;
    p.buys += 1;
    save();
    return { ok: true, count: p.count, buysLeft: limit - p.buys };
  }

  // 멤버십 혜택 값 — 켜진 등급의 값, 없으면 base(0. 설계/26. 멤버십.md).
  function memberPerk(key, base) {
    const tier = membershipTierOf(state.membership);
    return tier ? MEMBERSHIP.tiers[tier][key] : base;
  }

  // 보호권을 하루에 살 수 있는 수 — 기본 3번, 프리미엄 5번 · 프로 10번.
  function protectBuyLimit() {
    return memberPerk("protectBuyPerDay", EA_PROTECT.buyPerDay);
  }

  // 자기소개 글자 수 60 · 80 · 100, 진열장 칸 4 · 5 · 5, 오늘의 상점 칸 3 · 4 · 5(사용자 확정).
  function bioLimit() {
    return memberPerk("bioMax", PROFILE_DECO.bioMax);
  }

  function showcaseLimit() {
    return memberPerk("showcaseMax", PROFILE_DECO.showcaseMax);
  }

  function dailyShopSlots() {
    return memberPerk("dailyShopSlots", DAILY_SHOP.slots);
  }

  // 관리자 계정은 보호권이 줄지 않는다(예전 사용자 확정 — "관리자 계정인 wkjwjn 계정은 무한 보호권"). 강화도 늘 성공한다(upgradeForge).
  function hasUnlimitedProtect() {
    return state.username === ADMIN_USERNAME;
  }

  function protectStatus() {
    const today = todayKeyKST();
    const p = state.eaProtect;
    const buys = p.buyDay === today ? p.buys : 0;
    if (hasUnlimitedProtect()) {
      return {
        count: EA_PROTECT.max, max: EA_PROTECT.max, price: EA_PROTECT.priceGems, buys, buyLimit: protectBuyLimit(),
        canBuy: false, freeToday: true, unlimited: true,
      };
    }
    return {
      count: p.count, max: EA_PROTECT.max, price: EA_PROTECT.priceGems, buys, buyLimit: protectBuyLimit(),
      canBuy: p.count < EA_PROTECT.max && buys < protectBuyLimit(), freeToday: p.freeDay === today,
    };
  }

  // 최종 결정 — 1단계 이상에서만. 그 순간부터 24시간마다 지급이 시작되고 더는 강화할 수 없다.
  function finalizeForge(index) {
    settleForge();
    const item = forgeItem(index);
    if (!item || item.finalizedAt || item.stage < 1) return false;
    item.finalizedAt = Date.now();
    item.paid = 0;
    item.pv = 2; // 지급 방식의 판(earlyAccess.js의 EA_PAYOUT_VERSION)
    state.achievements.stats.eaFinalizes += 1; // 업적 "조각 RPG 결정"
    save();
    return true;
  }

  // 결정한 슬롯을 2일이 다 가기 전에 버린다 — 보석 100개. 남은 지급은 사라지고 빈 슬롯이 된다.
  function discardForge(index) {
    settleForge();
    const item = forgeItem(index);
    if (!item || !item.finalizedAt) return null;
    if (!trySpendGems(EARLY_ACCESS.discardCostGems)) return { ok: false, reason: "noGems" };
    state.eaForge.items[index] = eaEmptySlot();
    save();
    return { ok: true };
  }

  // 슬롯 한 칸 추가 — 보석 500개, 5칸까지.
  function addForgeSlot() {
    if (state.eaForge.slots >= EARLY_ACCESS.maxSlots) return { ok: false, reason: "max" };
    if (!trySpendGems(EARLY_ACCESS.extraSlotCostGems)) return { ok: false, reason: "noGems" };
    state.eaForge.slots += 1;
    state.eaForge.items.push(eaEmptySlot());
    save();
    return { ok: true, slots: state.eaForge.slots };
  }

  // 얼리액세스 화면이 그대로 그릴 수 있는 한 덩어리.
  function forgeStatus() {
    return {
      shards: state.skinShardTenths / 10,
      protect: protectStatus(),
      alwaysSucceed: hasUnlimitedProtect(), // 관리자 계정 — 강화가 늘 성공한다
      slotCount: state.eaForge.slots,
      maxSlots: EARLY_ACCESS.maxSlots,
      slots: state.eaForge.items.map((item, index) => {
        const finalized = Boolean(item.finalizedAt);
        const payout = eaPayout(item.stage);
        return {
          index,
          stage: item.stage,
          finalized,
          paid: item.paid,
          payout,
          nextChance: finalized ? null : eaSuccessChance(item.stage),
          nextPayoutAt: finalized ? item.finalizedAt + (item.paid + 1) * payout.intervalMs : null,
          // 지금까지 받은 조각 · 다 받으면 받을 조각 — 10분마다 받는 단계의 "받음 12.3 / 170"
          received: finalized ? eaPaidTenths(payout, item.paid) / 10 : 0,
          total: eaPaidTenths(payout, payout.count) / 10,
          endsAt: finalized ? item.finalizedAt + payout.count * payout.intervalMs : null,
        };
      }),
    };
  }

  function takePassCarryover() {
    const value = passCarryover;
    passCarryover = null;
    return value;
  }

  // ── 스킨 뽑기(0. 설계/14. 스킨 뽑기.md) ──────────────────────────────────────────────
  // 등급을 먼저 정하고(구역의 확률표 — skinDraw.js의 drawRaritiesFor, 사용자 확정 확률), 그 등급의 뽑기 스킨 중 하나를 고르게 뽑는다. 이미 가진
  // 스킨이 나오면 그 등급의 조각을 준다(사용자 확정 — "다 있다면 조각, 다 없는데 중복이면 조각"). 룰렛과 달리 안 가진
  // 것만 골라 주지 않는다 — 중복이 조각이 되는 게 이 뽑기의 규칙이다. 룰렛과 같은 신뢰 모델로 여기서 굴린다.
  // zone — 뽑기 창의 구역("moon" 달빛 뽑기 · "classic" 기본 스킨 뽑기, skinDraw.js의 DRAW_ZONES). 나오는 스킨과 확률이 다르다.
  // 관리자 계정은 관리자 페이지에서 고른 등급 안에서만 나온다(drawFilter — 고른 것끼리의 비율은 원래 확률표, 그 구역에 고른 등급이
  // 하나도 없으면 원래 확률표 그대로).
  function drawSkin(zone = "moon") {
    if (state.draws <= 0) return null;
    const rarities = drawRaritiesFor(zone);
    const { rarity } = rarities[pickWeightedIndex(rarities, (e) => drawFilter.rarities.includes(e.rarity))];
    const pool = drawPoolFor(rarity, zone);
    const skin = pool[Math.floor(Math.random() * pool.length)] ?? null;
    state.draws -= 1;
    state.achievements.stats.draws += 1; // 업적 "스킨 뽑기"
    // 꾸미기 뽑기 — 처음 받은 아이템은 그 부위에 바로 입는다(스킨을 받자마자 장착하는 원칙과 같다).
    if (zone === "outfit") {
      if (!skin || isCosmeticOwned(skin.id)) {
        const tenths = Math.round((SKIN_DRAW.shards[rarity] ?? 0) * 10);
        state.skinShardTenths += tenths;
        save();
        return { rarity, cosmeticId: skin?.id ?? null, duplicate: true, shards: tenths / 10 };
      }
      state.ownedCosmetics.push(skin.id);
      state.equippedCosmetics[skin.slot] = skin.id;
      save();
      return { rarity, cosmeticId: skin.id, duplicate: false, shards: 0 };
    }
    if (!skin || isSkinOwned(skin.id)) {
      const tenths = Math.round((SKIN_DRAW.shards[rarity] ?? 0) * 10);
      state.skinShardTenths += tenths;
      save();
      return { rarity, skinId: skin?.id ?? null, duplicate: true, shards: tenths / 10 };
    }
    grantSkin(skin);
    save();
    return { rarity, skinId: skin.id, duplicate: false, shards: 0 };
  }

  // 조각으로 뽑기 1개를 산다(사용자 확정 — 조각 20개로 뽑기 1개, 1개 → 10개 → 20개. SKIN_DRAW.shardsPerDraw). 조각이 모자라면 false.
  function exchangeShardsForDraw() {
    const cost = Math.round(SKIN_DRAW.shardsPerDraw * 10);
    if (state.skinShardTenths < cost) return false;
    state.skinShardTenths -= cost;
    state.draws += 1;
    state.achievements.stats.shardTrades += 1; // 업적 "조각 교환"
    save();
    return true;
  }

  // ── 업적과 칭호(0. 설계/21. 업적과 칭호.md) ───────────────────────────────────────────────
  // 업적이 세는 숫자 — config.js ACHIEVEMENTS의 stat. 이미 있던 기록(처치 · 레벨 · 랭크 · 수집 · 무기 진행도)은 그대로 쓰고,
  // 새로 세는 기록은 achievements.stats에서 읽는다.
  function achievementValue(def) {
    const st = state.achievements.stats;
    switch (def.stat) {
      case "kills": return state.totalKills;
      case "headshots": return st.headshots;
      case "bestMatch": return state.maxKillsInMatch;
      case "wins": return st.wins;
      case "streak": return state.bestWinStreak;
      case "flawless": return st.flawless;
      case "weaponMaster": return Math.max(0, ...Object.values(state.weaponProgress).map((entry) => entry.count));
      case "maxRank": return getRankInfo(state.maxRankPoints).rankIndex;
      case "rankedWins": return st.rankedWins;
      case "level": return state.level;
      case "matches": return st.matches;
      case "quests": return st.quests;
      case "passLevel": return Math.max(st.passBest, passLevel());
      case "skins": return state.ownedSkins.length;
      case "legendarySkins": return state.ownedSkins.filter((id) => SKINS.find((s) => s.id === id)?.rarity === "legendary").length;
      case "ultimateSkins": return state.ownedSkins.filter((id) => SKINS.find((s) => s.id === id)?.rarity === "ultimate").length;
      case "weapons": return Object.keys(WEAPONS).filter((id) => !WEAPONS[id].adminOnly && isUnlocked(id)).length;
      case "cosmetics": return state.ownedCosmetics.length;
      case "draws": return st.draws;
      case "dailyBuys": return st.dailyBuys;
      // 2026-12 추가
      case "duelWins": return st.duelWins;
      case "teamWins": return st.teamWins;
      case "shutouts": return st.shutouts;
      case "clutchWins": return st.clutchWins;
      case "totalDamage": return st.totalDamage;
      case "bestDamage": return st.bestDamage;
      case "bestHeadshots": return st.bestHeadshots;
      case "deaths": return state.deaths ?? 0;
      case "rankedMatches": return st.rankedMatches;
      case "seasonPro": return Object.keys(state.seasonHonors).length;
      case "seasonElite": return Object.values(state.seasonHonors).filter((h) => h === "elite").length;
      case "days": return st.days;
      case "weaponSteps": return Object.values(state.weaponProgress).reduce((sum, entry) => sum + (entry.claimed ?? 0), 0);
      case "versatile": return Object.values(state.weaponProgress).filter((entry) => entry.count >= 100).length;
      case "achTiers": return Object.entries(state.achievements.earned).reduce((sum, [id, n]) => sum + (id === "achTiers" ? 0 : n), 0);
      case "heroicSkins": return countSkinsOf("heroic");
      case "divineSkins": return countSkinsOf("divine");
      case "titlesOwned": return ownedTitleCount();
      // 2026-12 두 번째 추가
      case "proDivision": return getRankInfo(state.maxRankPoints).rank === "프로" ? getRankInfo(state.maxRankPoints).division ?? 0 : 0;
      case "rankedFlawless": return st.rankedFlawless;
      case "rankedBestStreak": return st.rankedBestStreak;
      case "promotions": return st.promotions;
      case "bestRankGain": return st.bestRankGain;
      case "rankSeasons": return st.rankSeasons;
      case "bestDayStreak": return st.bestDayStreak;
      case "passQuests": return st.passQuests;
      case "weaponQuests": return st.weaponQuests;
      case "eaUpgrades": return st.eaUpgrades;
      // 조각 RPG 최고 단계 — 센 최고와 지금 슬롯의 단계 중 큰 쪽(이 업적 전에 올려 둔 슬롯도 들어간다)
      case "eaBest": return Math.max(st.eaBest, ...state.eaForge.items.map((item) => item.stage ?? 0));
      case "eaShards": return Math.floor(st.eaShardTenths / 10);
      case "eaFinalizes": return st.eaFinalizes;
      case "eaBreaks": return st.eaBreaks;
      case "eaHighBreaks": return st.eaHighBreaks;
      case "eaProtects": return st.eaProtects;
      case "eaSlots": return state.eaForge.slots;
      case "rareSkins": return countSkinsOf("rare");
      case "superRareSkins": return countSkinsOf("superRare");
      case "oneWeaponSkins": return Math.max(0, ...Object.values(ownedSkinsByWeapon()));
      case "skinWeapons": return Object.keys(ownedSkinsByWeapon()).length;
      case "gemsSpent": return st.gemsSpent;
      case "shardTrades": return st.shardTrades;
      case "rouletteSpins": return st.rouletteSpins;
      // 무기 업적 — 그 무기의 무기 진행도 수(처치 · 쓴 횟수 …)
      case "weapon": return state.weaponProgress[def.weapon]?.count ?? 0;
      default: return 0;
    }
  }

  // 무기 id → 가진 스킨 수(가진 것이 있는 무기만).
  function ownedSkinsByWeapon() {
    const out = {};
    for (const id of state.ownedSkins) {
      const weaponId = SKINS.find((skin) => skin.id === id)?.weaponId;
      if (weaponId) out[weaponId] = (out[weaponId] ?? 0) + 1;
    }
    return out;
  }

  function countSkinsOf(rarity) {
    return state.ownedSkins.filter((id) => SKINS.find((s) => s.id === id)?.rarity === rarity).length;
  }

  // 가진 칭호 수 — 업적 칭호 + 시즌 칭호(엘리트를 받은 시즌은 프로 칭호도 가져 둘로 센다).
  function ownedTitleCount() {
    const fromAchievements = TITLES.filter((title) => titleEarned(title, state.achievements.earned, state.seasonHonors)).length;
    const fromSeasons = Object.values(state.seasonHonors).reduce((sum, h) => sum + (h === "elite" ? 2 : 1), 0);
    return fromAchievements + fromSeasons;
  }

  // 단계를 다시 잰다 — 새로 깬 단계 [{ id, tier }]를 돌려준다. 한 번 깬 단계는 숫자가 내려가도 남는다. 패스 레벨은 달마다
  // 돌아가므로 지금까지의 최고를 stats.passBest에 남겨 둔다.
  function updateAchievements() {
    const st = state.achievements.stats;
    st.passBest = Math.max(st.passBest, passLevel());
    const fresh = [];
    // "업적 사냥꾼"(깬 단계 수) · "칭호 수집가"(가진 칭호 수)는 다른 업적을 따라가므로, 더 바뀌지 않을 때까지 몇 바퀴 돈다.
    for (let pass = 0; pass < 4; pass++) {
      let moved = false;
      for (const def of ALL_ACHIEVEMENTS) {
        const reached = tiersReached(def, achievementValue(def));
        const before = state.achievements.earned[def.id] ?? 0;
        if (reached <= before) continue;
        state.achievements.earned[def.id] = reached;
        moved = true;
        for (let tier = before + 1; tier <= reached; tier++) fresh.push({ id: def.id, tier });
      }
      if (!moved) break;
    }
    // 새로 깬 단계마다 보석(2 · 3 · 5 · 10 · 20, 사용자 확정 — config.js의 ACHIEVEMENT_GEMS). 이미 깬 단계(earned에 남은 것)는 다시
    // 세지 않으므로 이 보상이 생기기 전에 깬 단계는 주지 않는다(사용자 확정). 알림(achToast)에도 같은 수가 뜬다.
    for (const f of fresh) addGems(tierGems(f.tier));
    return fresh;
  }

  // 업적 창이 그대로 그리는 한 덩어리.
  //   list: [{ id, cat, tiers, value, earned, seen }], points · maxPoints, tiers · totalTiers(깬 단계 / 전체), unseen(NEW 단계 수),
  //   titles: [{ id, achId, tier, rarity, earned }], title(단 칭호)
  function achievementStatus() {
    const { earned, seen } = state.achievements;
    const list = ALL_ACHIEVEMENTS.map((def) => ({
      id: def.id, cat: def.cat, tiers: def.tiers, value: achievementValue(def), weapon: def.weapon ?? null,
      earned: earned[def.id] ?? 0, seen: seen[def.id] ?? 0,
    }));
    return {
      list,
      points: achievementPoints(earned),
      maxPoints: ACHIEVEMENT_MAX_POINTS,
      tiers: list.reduce((sum, a) => sum + a.earned, 0),
      totalTiers: ACHIEVEMENT_TOTAL_TIERS,
      unseen: unseenAchievements(),
      titles: TITLES.map((title) => ({ ...title, earned: titleEarned(title, earned, state.seasonHonors) })),
      // 시즌 칭호 · 테두리 — 가진 시즌 것 + 이번 시즌 것(못 가졌으면 잠김). 칭호와 테두리가 같은 목록이다.
      seasonTitles: seasonItems(state.seasonHonors, seasonAt().number),
      title: equippedTitle(),
      frame: equippedFrame(),
    };
  }

  function unseenAchievements() {
    let n = 0;
    for (const [id, tier] of Object.entries(state.achievements.earned)) n += Math.max(0, tier - (state.achievements.seen[id] ?? 0));
    return n;
  }

  // 업적 창을 열었다 — 지금까지 깬 단계를 본 것으로 남긴다(NEW가 사라진다).
  function markAchievementsSeen() {
    if (!unseenAchievements()) return;
    state.achievements.seen = { ...state.achievements.earned };
    save();
  }

  // 단 칭호 — 깬 칭호만(혹시 저장된 칭호의 단계가 없으면 없는 것으로 본다).
  function equippedTitle() {
    const title = titleById(state.title);
    return title && titleEarned(title, state.achievements.earned, state.seasonHonors) ? title.id : "";
  }

  // ── 프로필 꾸미기(0. 설계/25. 프로필 꾸미기.md) ──
  // 테마를 열었나 — 레벨 또는 역대 최고 랭크 점수. 조건이 없는 테마는 처음부터 열려 있다.
  function profileThemeUnlocked(id) {
    // 보석 상점 배경은 산 것, 커스텀("c:" + id)은 만든 것만.
    if (PROFILE_DECO.shop.some((th) => th.id === id)) return state.decoShop.owned.includes(id);
    if (typeof id === "string" && id.startsWith("c:")) return state.decoShop.customs.some((c) => c.id === id.slice(2));
    const def = PROFILE_DECO.themes.find((th) => th.id === id);
    if (!def) return false;
    if (def.level && state.level < def.level) return false;
    if (def.rankPoints && state.maxRankPoints < def.rankPoints) return false;
    return true;
  }

  // 지금 보이는 테마 — 저장된 테마가 (관리자가 레벨을 깎는 등으로) 잠겼으면 기본.
  function profileTheme() {
    const id = state.profileDeco.theme;
    return id && profileThemeUnlocked(id) ? id : "aurora";
  }

  function setProfileTheme(id) {
    if (!profileThemeUnlocked(id) || profileTheme() === id) return false;
    state.profileDeco.theme = id === "aurora" ? "" : id;
    save();
    return true;
  }

  // 진열장 — 가진 스킨만, 같은 것은 한 번, 멤버십 등급의 칸 수까지(4 · 5 · 5). 순서가 곧 진열 순서다. 멤버십이 끝나 칸이 줄어도 이미
  // 진열한 만큼은 그대로 둔다 — 빼기만 되고 더 넣을 수는 없다(서버의 handle_save_profile도 같다).
  function profileShowcase() {
    return state.profileDeco.showcase.filter((id) => isSkinOwned(id));
  }

  // 지금 진열할 수 있는 칸 수 — 등급 한도, 이미 그보다 많이 진열해 둔 사람은 그 수(멤버십이 끝난 뒤).
  function showcaseCap() {
    return Math.min(PROFILE_DECO.showcaseStoreMax, Math.max(showcaseLimit(), state.profileDeco.showcase.length));
  }

  function setProfileShowcase(ids) {
    const next = [];
    for (const id of Array.isArray(ids) ? ids : []) {
      if (typeof id === "string" && isSkinOwned(id) && !next.includes(id)) next.push(id);
      if (next.length >= showcaseCap()) break;
    }
    if (JSON.stringify(next) === JSON.stringify(state.profileDeco.showcase)) return false;
    state.profileDeco.showcase = next;
    save();
    return true;
  }

  // 자기소개는 서버가 검사해 남긴 값을 받아 들고만 있는다(main.js가 POST /api/profile/bio 뒤에 부른다).
  function applyBio(bio) {
    state.bio = typeof bio === "string" ? bio : "";
  }

  // 전적 공개 범위를 바꾼다(설정 → 계정).
  function setHistoryPrivacy(value) {
    if (!HISTORY_PRIVACY.includes(value) || state.historyPrivacy === value) return false;
    state.historyPrivacy = value;
    save();
    return true;
  }

  // 단 테두리 — 가진 것만.
  function equippedFrame() {
    return ownsSeasonItem(state.seasonHonors, state.frame) ? state.frame : "";
  }

  // 테두리를 단다("" — 떼기). 안 가진 테두리면 false.
  function equipFrame(id) {
    if (id && !ownsSeasonItem(state.seasonHonors, id)) return false;
    state.frame = id || "";
    save();
    return true;
  }

  // 칭호를 단다("" — 떼기). 안 깬 칭호면 false.
  function equipTitle(id) {
    if (id) {
      const title = titleById(id);
      if (!title || !titleEarned(title, state.achievements.earned, state.seasonHonors)) return false;
    }
    state.title = id || "";
    save();
    return true;
  }

  function takeAchievementNotices() {
    const out = achievementNotices;
    achievementNotices = [];
    return out;
  }

  // ── 일일 스킨 상점(0. 설계/20. 일일 스킨 상점.md) ─────────────────────────────────────────
  // 칸은 계정 이름 · 날짜 · 다시 뽑은 횟수로 정해지는 씨앗으로 뽑는다(src/dailyShop.js) — 새로고침해도 같은 칸이다.
  // 칸 수는 멤버십 등급까지(3 · 4 · 5칸 — dailyShopSlots).
  function rollDailyItems(day, rerolls, avoid = []) {
    return rollDailyShop({ seed: dailyShopSeed(state.username, day, rerolls), isOwned: isSkinOwned, avoid, slots: dailyShopSlots() })
      .map((skinId) => ({ skinId, sold: false }));
  }

  // KST 날짜가 바뀌었으면 오늘의 칸을 새로 뽑고 다시 뽑기 횟수를 되돌린다. 새로 뽑았으면 true.
  // 같은 날 멤버십이 켜지거나 올라 칸 수가 늘면 있던 칸은 그대로 두고 모자란 칸만 더 뽑는다(설계 결정 — 산 칸 · 보던 칸이 바뀌지
  // 않게). 끝나서 칸 수가 줄면 오늘 칸은 그대로 두고 다음 날부터 줄인다. 칸을 더한 것은 새로 뽑은 것이 아니라 false다.
  function ensureDailyShop() {
    const today = todayKeyKST();
    if (state.dailyShop.day === today) {
      topUpDailyShop();
      return false;
    }
    state.dailyShop = { day: today, items: rollDailyItems(today, 0), rerolls: 0, wishSeen: false };
    save();
    return true;
  }

  function topUpDailyShop() {
    const shop = state.dailyShop;
    const need = dailyShopSlots() - shop.items.length;
    if (need <= 0) return;
    const have = shop.items.map((item) => item.skinId);
    // 씨앗은 날짜 · 다시 뽑은 횟수 · 지금 칸 수로 정한다 — 새로고침해도 같은 칸이 더해진다.
    const extra = rollDailyShop({
      seed: dailyShopSeed(state.username, shop.day, `${shop.rerolls}+${have.length}`),
      isOwned: (id) => isSkinOwned(id) || have.includes(id),
      slots: need,
    });
    if (!extra.length) return; // 올릴 스킨이 더 없다
    shop.items.push(...extra.map((skinId) => ({ skinId, sold: false })));
    if (extra.some((id) => state.wishlist.includes(id))) shop.wishSeen = false; // 더한 칸에 찜한 스킨 — 다시 알린다
    save();
  }

  // 상점 화면이 그대로 그리는 한 덩어리.
  //   items: [{ index, skinId, weaponId, rarity, price, sold: 여기서 샀나, owned: 가졌나(다른 곳에서 얻었어도) }]
  //   resetAt: 다음 KST 자정(epoch ms), rerollsLeft · rerollsPerDay · rerollCost
  function dailyShopStatus() {
    ensureDailyShop();
    const shop = state.dailyShop;
    return {
      day: shop.day,
      resetAt: Date.parse(`${shop.day}T00:00:00+09:00`) + 86400000,
      items: shop.items.map((item, index) => {
        const def = SKINS.find((s) => s.id === item.skinId);
        return {
          index,
          skinId: item.skinId,
          weaponId: def.weaponId,
          rarity: def.rarity,
          price: dailyShopPrice(def.rarity),
          sold: item.sold,
          owned: isSkinOwned(item.skinId),
          wished: state.wishlist.includes(item.skinId),
        };
      }),
      slots: dailyShopSlots(),
      rerollsLeft: Math.max(0, DAILY_SHOP.rerollsPerDay - shop.rerolls),
      rerollsPerDay: DAILY_SHOP.rerollsPerDay,
      rerollCost: DAILY_SHOP.rerollCost,
      // 오늘 칸 중 찜한 스킨(아직 안 샀고 안 가진 것)의 수와, 그걸 이미 봤나(상점을 열었나).
      wishedToday: shop.items.filter((item) => state.wishlist.includes(item.skinId) && !item.sold && !isSkinOwned(item.skinId)).length,
      wishSeen: shop.wishSeen,
    };
  }

  // 상점을 열었다 — 오늘 칸에 찜한 스킨이 있다는 알림(시작 메뉴 상점 단추의 배지)을 끈다.
  function markDailyWishSeen() {
    ensureDailyShop();
    if (state.dailyShop.wishSeen) return;
    state.dailyShop.wishSeen = true;
    save();
  }

  // ── 찜하기 ──
  // 찜할 수 있나 — 오늘의 상점에 오를 수 있고(얼티밋 · 달빛 · 출시 전 무기 스킨은 아니다) 아직 안 가진 스킨.
  function canWish(skinId) {
    return wishEligible(skinId) && !isSkinOwned(skinId);
  }

  function isWished(skinId) {
    return state.wishlist.includes(skinId) && !isSkinOwned(skinId);
  }

  // 찜 ↔ 해제. 돌려주는 값: true(찜했다) · false(해제했다) · null(찜할 수 없는 스킨).
  function toggleWish(skinId) {
    if (state.wishlist.includes(skinId)) {
      state.wishlist = state.wishlist.filter((id) => id !== skinId);
      save();
      return false;
    }
    if (!canWish(skinId)) return null;
    state.wishlist.push(skinId);
    save();
    return true;
  }

  // 오늘의 칸 하나를 산다 — 보석을 내고 스킨을 받아 바로 장착한다(grantSkin — 다른 곳에서 받을 때와 같다). skinId는 화면이 본 칸과
  // 지금 칸이 같은지 확인하는 데 쓴다(그 사이 날짜가 바뀌었거나 다시 뽑았으면 사지 않는다).
  //   { ok: true, skinId, weaponId, rarity, price } | { ok: false, reason: "expired" | "missing" | "owned" | "noGems" }
  function buyDailySkin(index, skinId) {
    if (ensureDailyShop()) return { ok: false, reason: "expired" };
    const item = state.dailyShop.items[index];
    if (!item || item.skinId !== skinId) return { ok: false, reason: "missing" };
    const def = SKINS.find((s) => s.id === item.skinId);
    const price = dailyShopPrice(def?.rarity);
    if (!def || price == null) return { ok: false, reason: "missing" };
    if (item.sold || isSkinOwned(def.id)) return { ok: false, reason: "owned" };
    if (!trySpendGems(price)) return { ok: false, reason: "noGems" };
    grantSkin(def);
    item.sold = true;
    state.achievements.stats.dailyBuys += 1; // 업적 "오늘의 상점"
    save();
    return { ok: true, skinId: def.id, weaponId: def.weaponId, rarity: def.rarity, price };
  }

  // 오늘의 칸을 전부 새로 뽑는다(하루 DAILY_SHOP.rerollsPerDay번, 한 번에 rerollCost 보석 — 사용자 확정). 산 칸도 새 칸으로 바뀐다.
  // 새로 뽑을 스킨이 하나도 없으면(살 수 있는 스킨을 다 가졌으면) 보석을 받지 않는다.
  //   { ok: true, left } | { ok: false, reason: "expired" | "limit" | "empty" | "noGems" }
  function rerollDailyShop() {
    if (ensureDailyShop()) return { ok: false, reason: "expired" };
    const shop = state.dailyShop;
    if (shop.rerolls >= DAILY_SHOP.rerollsPerDay) return { ok: false, reason: "limit" };
    const items = rollDailyItems(shop.day, shop.rerolls + 1, shop.items.map((item) => item.skinId));
    if (!items.length) return { ok: false, reason: "empty" };
    if (!trySpendGems(DAILY_SHOP.rerollCost)) return { ok: false, reason: "noGems" };
    shop.rerolls += 1;
    shop.items = items;
    shop.wishSeen = true; // 다시 뽑기는 상점 안에서만 한다 — 새 칸을 지금 보고 있다
    save();
    return { ok: true, left: DAILY_SHOP.rerollsPerDay - shop.rerolls };
  }

  // 다음 무기 퀘스트 초기화 시각(epoch ms) — 카운트다운 표시용.
  function weaponQuestResetAt() {
    ensureWeaponQuestReset();
    return Date.parse(`${state.weaponQuests.cycleStart}T00:00:00+09:00`) + WEAPON_QUEST_CYCLE_DAYS * 86400000;
  }

  return {
    get level() { return state.level; },
    get exp() { return state.exp; },
    get expToNext() { return expToNext(state.level); },
    get gems() { return state.gems; },
    get coins() { return state.coins; },
    get rankPoints() { return state.rankPoints; },
    // 이번 시즌 랭크전 판수 — 랭크전 허브의 "이번 시즌 랭크전" 칸(src/ui.js)이 읽는다.
    get rankMatchesPlayed() { return state.rankMatchesPlayed; },
    get rankLabel() { return getRankInfo(state.rankPoints).label; },
    get rankProgress() { return getRankProgress(state.rankPoints); },
    // 프로필 화면(사용자 요청)의 "최대 랭크" — 역대 최고 랭크 포인트 기준이다.
    get maxRankInfo() { return getRankInfo(state.maxRankPoints); },
    get totalKills() { return state.totalKills; },
    get maxKillsInMatch() { return state.maxKillsInMatch; },
    // 연승 — 프로필 화면(2연승부터 보인다)과 결과창이 읽는다.
    get winStreak() { return state.winStreak; },
    get bestWinStreak() { return state.bestWinStreak; },
    // 이번 매치의 처치·사망 — RP 성과 보정에 쓴다(사용자 확정). recordMatchKillCount()가
    // 매치 끝에 0으로 되돌리므로, 그보다 **먼저** 읽어야 한다(main.js의 onMatchEnd).
    get killsThisMatch() { return state.killsThisMatch; },
    // 이번 매치에 준 피해 — 결과창의 "이번 판 기록"(main.js의 matchSummary). 정산(addMatchResult) 때 0으로 돌아간다.
    get matchDamage() { return passMatch.damage; },
    get deathsThisMatch() { return state.deathsThisMatch; },
    get deaths() { return state.deaths; },
    get pvpPenaltyRemainingMs() { return Math.max(0, state.pvpPenaltyUntil - Date.now()); },
    // 신뢰도(0. 설계/8. 신뢰도.md). 막는 판단은 화면(ui.js)과 참가 지점(main.js)이 모두
    // 여기를 거치게 해서 기준치를 두 곳에 적지 않는다.
    get trust() { return state.trust; },
    get trustMax() { return TRUST_MAX; },
    get canPlayRanked() { return canPlayRanked(state.trust); },
    get canPlayTeamMode() { return canPlayTeamMode(state.trust); },
    get trustLock() { return trustLockLevel(state.trust); },
    // 다음에 이탈하면 얼마나 깎이나 / 다음에 완주하면 얼마나 돌아오나 — 신뢰도 화면에 쓴다.
    get nextTrustPenalty() { return leavePenaltyFor(state.trustLeaveCount); },
    get nextTrustRecovery() { return recoverAmountFor(state.trustCleanStreak); },
    get trustLeaveCount() { return state.trustLeaveCount; },
    get trustCleanStreak() { return state.trustCleanStreak; },
    // 휴면 방지 바(0. 설계/9. 휴면 방지.md)가 쓰는 한 덩어리 — 요구 판수는 지금 랭크
    // 구간에서 나오고, 남은 시간은 다음 월요일 09:00 KST까지다.
    get dormancy() {
      return dormancyStatus({
        rankIndex: getRankInfo(state.rankPoints).rankIndex,
        matches: state.dormancyMatches,
        penaltyDays: state.dormancyPenaltyDays,
        penaltyLost: state.dormancyPenaltyLost,
        recoveryMatches: state.dormancyRecoveryMatches,
      }, Date.now());
    },
    get weaponQuestResetAt() { return weaponQuestResetAt(); },
    get rubies() { return state.rubies; },
    get passRoyal() { return passRoyalActive(); },
    get passUltimate() { return passUltimateActive(); },
    get passLevel() { return passLevel(); },
    get passClaimable() { return passClaimableCount(); },
    get draws() { return state.draws; },
    get skinShards() { return state.skinShardTenths / 10; },
    get weaponProgressClaimable() { return weaponProgressClaimable(); },
    // 개발자 계정(wkjwjn)인지 — 관리자가 /admin에서 예약한 새 버전 공개를 건너뛰는 건
    // 서버가 로그인 쿠키로 직접 판단한다(3. 서버/server.py). 여기 profile.isAdmin은
    // main.js가 "방금 로그인한 게 관리자면 한 번 새로고침"하는 데만 쓴다 — 로그인 응답으로
    // 쿠키가 막 심어졌을 때, 이미 로드된 페이지는 그 전(예약 중이던 예전 버전)일 수
    // 있어서다.
    get username() { return state.username; },
    // 아직 보여주지 않은 시즌 종료 강등이 있으면 {from, to}, 없으면 null.
    get pendingSeasonReset() { return state.pendingSeasonReset; },
    get isAdmin() { return state.username === ADMIN_USERNAME; },
    get adminCheats() { return adminCheats; }, // 개발자 치트(플라이 · 에임 · 벽뚫) — 관리자 계정만 켜질 수 있다
    get trustRev() { return state.trustRev; },
    applyServerTrust,
    // 관리자 조정으로 신뢰도가 바뀌었을 때 부를 함수 — main.js가 화면을 다시 그리는 데 쓴다.
    set onServerTrustChange(fn) { onServerTrustChange = fn; },
    // 시즌이 바뀌어 랭크가 브론즈 1로 돌아갔을 때 부를 함수 — main.js가 화면을 다시 그리고 모션을 띄운다.
    set onServerSeasonChange(fn) { onServerSeasonChange = fn; },
    isUnlocked,
    isReleased,
    purchaseWeapon,
    isSkinOwned,
    equippedSkinFor,
    toggleSkin,
    isCosmeticOwned,
    equippedCosmeticFor,
    toggleCosmetic,
    get outfit() { return outfit(); },
    addMatchResult,
    addForfeitResult,
    recordRankedMatchForDormancy,
    syncServerOwnedState,
    hasPendingSave,
    applyRankResult,
    addHeadshot,
    addKill,
    addWeaponUse,
    weaponProgressStatus,
    claimWeaponProgress,
    claimAllWeaponProgress,
    dailyShopStatus,
    buyDailySkin,
    rerollDailyShop,
    markDailyWishSeen,
    canWish,
    isWished,
    toggleWish,
    get wishCount() { return state.wishlist.filter((id) => !isSkinOwned(id)).length; },
    achievementStatus,
    markAchievementsSeen,
    equipTitle,
    equipFrame,
    takeAchievementNotices,
    get title() { return equippedTitle(); },
    get frame() { return equippedFrame(); },
    get historyPrivacy() { return state.historyPrivacy; },
    get profileTheme() { return profileTheme(); },
    // 멤버십 — 지금 등급("pro" | "premium" | null)과 끝나는 때(ms, 그 등급의)
    get membershipTier() { return membershipTierOf(state.membership); },
    get membershipUntil() {
      const tier = membershipTierOf(state.membership);
      return tier === "pro" ? state.membership.proUntil : tier === "premium" ? state.membership.premiumUntil : 0;
    },
    get membership() { return { ...state.membership }; },
    // 산 배경 · 만든 커스텀 배경 · 오늘(KST) 더 만들 수 있는 수
    get decoShop() {
      const made = state.decoShop.day === todayKeyKST() ? state.decoShop.made : 0;
      const tier = membershipTierOf(state.membership);
      return { owned: [...state.decoShop.owned], customs: state.decoShop.customs.map((c) => ({ ...c })), madeToday: made,
        customMax: tier ? MEMBERSHIP.tiers[tier].customMax : PROFILE_DECO.customMax };
    },
    customSpecOf: (themeId) => (typeof themeId === "string" && themeId.startsWith("c:") ? state.decoShop.customs.find((c) => c.id === themeId.slice(2)) ?? null : null),
    adoptServerDecoTheme,
    get profileShowcase() { return profileShowcase(); },
    get bio() { return state.bio; },
    // 멤버십 등급에 따른 한도 — 자기소개 글자 수, 진열장 칸 수(이미 더 진열해 둔 사람은 그 수)
    get bioMax() { return bioLimit(); },
    get showcaseMax() { return showcaseCap(); },
    profileThemeUnlocked,
    setProfileTheme,
    setProfileShowcase,
    applyBio,
    setHistoryPrivacy,
    get seasonHonors() { return { ...state.seasonHonors }; },
    get achievementUnseen() { return unseenAchievements(); },
    // 새 업적 단계를 깼을 때 부를 함수 — main.js가 알림을 띄운다.
    set onAchievement(fn) { onAchievement = fn; },
    addDeath,
    recordMatchKillCount,
    clearSeasonReset,
    questStatus,
    claimQuest,
    weaponQuestStatus,
    drawSkin,
    settleForge,
    takeInitialForge,
    upgradeForge,
    ensureProtectDaily,
    buyProtect,
    finalizeForge,
    discardForge,
    addForgeSlot,
    forgeStatus,
    exchangeShardsForDraw,
    claimWeaponQuest,
    spinRoulette,
    passStatus,
    passOnDamage,
    passOnKill,
    passOnRoundEnd,
    claimPassReward,
    claimAllPassRewards,
    claimPassSkin,
    drawRuby,
    takePassCarryover,
    // 매치 종료처럼 "지금 확실히 저장됐는지"가 중요한 곳에서 기다린다 — 다 보냈으면
    // true, 재시도까지 실패했으면 false(위 저장 큐 주석 참고).
    flushSave,
    // 서버가 주체로 바꾼 프로필을 반영한다(판매 상품 구매) — 위 주석 참고.
    adoptServerProfile,
  };
}
