// 일일 스킨 상점(사용자 요청 — "일일 스킨 상점을 만들어 주는데, 상점 안에다가 만들어주고", 0. 설계/20. 일일 스킨 상점.md).
// 상태 없는 규칙만 둔다 — 어떤 스킨이 나올 수 있나, 오늘의 칸을 어떻게 뽑나, 저장된 값의 모양. 실제 상태(오늘 날짜 · 칸 · 다시 뽑은
// 횟수)와 사고 다시 뽑는 일은 profile.js(ensureDailyShop · buyDailySkin · rerollDailyShop)가, 화면은 ui.js(renderDailyShop)가 맡는다.
//
// 칸은 계정 이름 · 날짜 · 다시 뽑은 횟수로 정해지는 씨앗으로 뽑는다(무기 퀘스트의 대상 무기와 같은 방식) — 저장이 닿기 전에
// 새로고침하거나 다른 기기에서 열어도 같은 칸이 나오고, 새로고침으로 공짜 다시 뽑기를 할 수 없다.
import { SKINS, DAILY_SHOP, skinObtainable } from "./config.js";

export const DAILY_SHOP_MAX_ITEMS = 8; // 저장된 칸 수의 상한(서버의 DAILY_SHOP_MAX_ITEMS와 같다)

// 등급의 보석 가격 — 상점에서 팔지 않는 등급(얼티밋)은 null.
export function dailyShopPrice(rarity) {
  return DAILY_SHOP.prices[rarity] ?? null;
}

// 그 등급에서 상점에 오를 수 있는 스킨 — 얼티밋(가격 없음) · 달빛 스킨(뽑기 전용 drawOnly) · 출시 전 무기 스킨은 빠진다
// (사용자 확정 — "얼티밋이랑 달빛 스킨들은 나오지 않는다", 출시 전 무기는 룰렛 · 패스와 같은 기준 skinObtainable).
export function dailyShopPool(rarity) {
  if (dailyShopPrice(rarity) == null) return [];
  return SKINS.filter((s) => s.rarity === rarity && !s.drawOnly && skinObtainable(s));
}

function hashString(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619) >>> 0;
  return h;
}

// 씨앗 하나로 0 이상 1 미만의 수를 차례로 내는 작은 난수기(mulberry32).
function seededRandom(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function dailyShopSeed(username, day, rerolls) {
  return hashString(`dailyShop:${username}:${day}:${rerolls}`);
}

// 오늘의 칸을 뽑는다 — 스킨 id 목록(최대 slots개). 칸마다 등급을 확률대로 따로 뽑고, 그 등급에서 아직 안 가진 스킨 하나를
// 고른다. 한 상점 안에서 같은 스킨은 두 번 나오지 않는다. 그 등급에 남은 스킨이 없으면 남은 스킨이 있는 등급끼리 확률을 다시 나눠
// 뽑는다(다 가진 등급 때문에 칸이 비지 않게). 아무 등급에도 남은 게 없으면 칸이 그만큼 적다.
//   avoid: 다시 뽑을 때 방금까지 있던 스킨 — 다른 스킨이 남아 있으면 피한다(다시 뽑았는데 같은 것이 또 나오지 않게)
//   slots: 칸 수 — 멤버십 등급에 따라 3 · 4 · 5(profile.js의 dailyShopSlots)
export function rollDailyShop({ seed, isOwned, avoid = [], slots = DAILY_SHOP.slots }) {
  const rand = seededRandom(seed);
  const picked = [];
  const avoidSet = new Set(avoid);
  const candidates = (rarity) => {
    const base = dailyShopPool(rarity).filter((s) => !isOwned(s.id) && !picked.includes(s.id));
    const fresh = base.filter((s) => !avoidSet.has(s.id));
    return fresh.length ? fresh : base;
  };
  for (let i = 0; i < slots; i++) {
    const live = DAILY_SHOP.rarities.filter((r) => r.weight > 0 && candidates(r.rarity).length > 0);
    if (!live.length) break;
    const total = live.reduce((sum, r) => sum + r.weight, 0);
    let roll = rand() * total;
    let rarity = live[live.length - 1].rarity;
    for (const r of live) {
      roll -= r.weight;
      if (roll < 0) {
        rarity = r.rarity;
        break;
      }
    }
    const pool = candidates(rarity);
    picked.push(pool[Math.floor(rand() * pool.length)].id);
  }
  return picked;
}

// 저장된 값의 모양을 맞춘다 — { day: "YYYY-MM-DD" | "", items: [{ skinId, sold }], rerolls }. 모르는 스킨 · 상점에 오르지 않는
// 스킨(dailyShopPool 밖 — 얼티밋 · 달빛 · 출시 전 무기) · 겹친 칸은 버린다.
export function normalizeDailyShop(raw) {
  const r = raw && typeof raw === "object" ? raw : {};
  const day = typeof r.day === "string" && /^\d{4}-\d{2}-\d{2}$/.test(r.day) ? r.day : "";
  const items = [];
  for (const it of Array.isArray(r.items) ? r.items : []) {
    if (items.length >= DAILY_SHOP_MAX_ITEMS) break;
    const def = it && typeof it.skinId === "string" ? SKINS.find((s) => s.id === it.skinId) : null;
    if (!def || !dailyShopPool(def.rarity).includes(def) || items.some((x) => x.skinId === def.id)) continue;
    items.push({ skinId: def.id, sold: it.sold === true });
  }
  const rerolls = Number.isInteger(r.rerolls) ? Math.max(0, Math.min(DAILY_SHOP.rerollsPerDay, r.rerolls)) : 0;
  // wishSeen — 오늘의 칸에 찜한 스킨이 있다는 걸 이미 봤나(상점을 열었나). 새로 뽑히면 false로 돌아가 다시 알린다.
  return { day, items, rerolls, wishSeen: r.wishSeen === true };
}

// ── 찜하기(사용자 요청 — "스킨 찜하기 + 오늘의 상점 알림", 0. 설계/20. 일일 스킨 상점.md "찜하기") ──────────────────────
// 갖고 싶은 스킨을 찜해 두면 그 스킨이 오늘의 상점에 올라온 날 알려 준다. 오늘의 상점에 오를 수 있는 스킨(dailyShopPool)만 찜할 수
// 있다 — 얼티밋 · 달빛 스킨은 영영 올라오지 않으니 찜해도 알릴 날이 없다. 확률은 바꾸지 않는다(설계 결정 — 찜은 알림일 뿐이다).
export const WISHLIST_MAX = 128; // 저장 모양의 상한(서버의 WISHLIST_MAX와 같다) — 상점에 오를 수 있는 스킨 수보다 넉넉하다

export function wishEligible(skinId) {
  const def = SKINS.find((s) => s.id === skinId);
  return Boolean(def) && dailyShopPool(def.rarity).includes(def);
}

// 저장된 찜 목록의 모양을 맞춘다 — 찜할 수 있는 스킨 id만, 겹치지 않게, 찜한 순서대로.
export function normalizeWishlist(raw) {
  const out = [];
  for (const id of Array.isArray(raw) ? raw : []) {
    if (out.length >= WISHLIST_MAX) break;
    if (typeof id === "string" && !out.includes(id) && wishEligible(id)) out.push(id);
  }
  return out;
}
