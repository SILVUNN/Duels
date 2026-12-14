// 얼리액세스(0. 설계/16. 조각 RPG.md) — 상태 없는 계산만 모은다: 단계별 확률 · 조각, 지급 시각, 저장값 모양 맞추기.
// 슬롯 상태(단계 · 결정 시각 · 받은 횟수)와 보호권은 profile.js가 쥔다. 예전 얼리액세스 티켓(earlyTickets.js)의 강화 슬롯을
// 그대로 살렸고, 받는 것만 티켓에서 스킨 뽑기 조각으로 바뀌었다(사용자 요청).

import { EARLY_ACCESS } from "./config.js";

// 최고 단계 — 확률표의 칸 수다(0→1 … 14→15라 15단계).
export const EA_MAX_STAGE = EARLY_ACCESS.successChance.length;
const EA_DAY_MS = EARLY_ACCESS.payoutIntervalHours * 3600 * 1000;
const EA_DRIP_MS = EARLY_ACCESS.dripIntervalMinutes * 60 * 1000;
const EA_DRIP_PER_DAY = Math.round(EA_DAY_MS / EA_DRIP_MS); // 144 — 하루를 10분씩 나눈 칸 수

// 그 단계로 결정했을 때의 지급.
//   shards · tenths  하루 몫(보이는 값과 0.1개 단위 정수)
//   drip             10분마다 나눠 주나(dripFromStage 이상) — 아니면 24시간마다 하루 몫을 한 번에
//   perDay           하루에 몇 번 주나(1 또는 144), intervalMs는 그 간격, count는 다 받기까지의 횟수(유지 일수 × perDay)
// 몇 번째 지급까지 얼마를 받았는지는 eaPaidTenths로 센다 — 1/144로 나누면 0.1개 단위가 안 맞아서, 누계를 내림해 두 번 사이의 차를 준다
// (그래서 하루가 지날 때마다 받은 합이 정확히 하루 몫이 된다).
export function eaPayout(stage) {
  const shards = EARLY_ACCESS.shardsPerDay[stage] ?? 0;
  const days = EARLY_ACCESS.payoutCount;
  const drip = stage >= EARLY_ACCESS.dripFromStage;
  const perDay = drip ? EA_DRIP_PER_DAY : 1;
  return { shards, tenths: Math.round(shards * 10), drip, perDay, intervalMs: drip ? EA_DRIP_MS : EA_DAY_MS, count: days * perDay, days };
}

// k번째 지급까지 받은 조각의 누계(0.1개 단위 정수).
export function eaPaidTenths(payout, k) {
  return Math.floor((payout.tenths * k) / payout.perDay);
}

// 지금 단계에서 다음 단계로 오를 확률(%) — 최고 단계면 null.
export function eaSuccessChance(stage) {
  return stage < EA_MAX_STAGE ? EARLY_ACCESS.successChance[stage] : null;
}

export function eaEmptySlot() {
  return { stage: 0, finalizedAt: 0, paid: 0, pv: 0 };
}

// 지급 방식의 판 — 2부터 paid가 "지급 횟수"다(10분마다 주는 단계면 10분 칸 수). 그 전(pv 없음)엔 모든 단계가 하루 한 번이라 paid가
// "받은 날 수"였다 — 그런 슬롯이 10분 지급 단계면 받은 날 수 × 144로 옮겨, 이미 받은 날을 다시 주지 않는다.
const EA_PAYOUT_VERSION = 2;

// 서버에서 받은 슬롯 덩어리를 쓸 수 있는 모양으로 맞춘다 — 처음엔 통째로 없다(슬롯 1칸).
// 서버(3. 서버/server.py의 normalize_ea_forge)와 같은 기본값 · 한도다.
export function normalizeForge(raw) {
  const r = raw && typeof raw === "object" ? raw : {};
  const slots = Math.max(EARLY_ACCESS.startSlots, Math.min(EARLY_ACCESS.maxSlots, Number.isInteger(r.slots) ? r.slots : EARLY_ACCESS.startSlots));
  const items = Array.isArray(r.items) ? r.items : [];
  const out = [];
  for (let i = 0; i < slots; i++) {
    const it = items[i] && typeof items[i] === "object" ? items[i] : {};
    const stage = Number.isInteger(it.stage) ? Math.max(0, Math.min(EA_MAX_STAGE, it.stage)) : 0;
    const finalizedAt = Number.isFinite(it.finalizedAt) && it.finalizedAt > 0 && stage > 0 ? it.finalizedAt : 0;
    const payout = eaPayout(stage);
    let paid = finalizedAt && Number.isInteger(it.paid) ? Math.max(0, it.paid) : 0;
    if (finalizedAt && it.pv !== EA_PAYOUT_VERSION && payout.drip) paid *= payout.perDay;
    paid = Math.min(payout.count, paid);
    out.push({ stage, finalizedAt, paid, pv: finalizedAt ? EA_PAYOUT_VERSION : 0 });
  }
  return { slots, items: out };
}

// 보호권 — { count: 가진 장수, freeDay: 마지막으로 무료를 준 날(KST "YYYY-MM-DD"), buyDay · buys: 그날 산 횟수 }.
// 서버(3. 서버/server.py의 normalize_ea_protect)와 같은 한도로 맞춘다.
export const EA_PROTECT = EARLY_ACCESS.protect;
export function normalizeProtect(raw) {
  const r = raw && typeof raw === "object" ? raw : {};
  const day = (v) => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : "");
  const int = (v, max) => (Number.isInteger(v) ? Math.max(0, Math.min(max, v)) : 0);
  return {
    count: int(r.count, EA_PROTECT.max),
    freeDay: day(r.freeDay),
    buyDay: day(r.buyDay),
    buys: int(r.buys, 10), // 멤버십(프로)이면 하루 10번까지 산다 — 모양의 상한은 그 값(0. 설계/26. 멤버십.md)
  };
}
