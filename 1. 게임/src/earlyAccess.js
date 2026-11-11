// 얼리액세스(0. 설계/16. 얼리액세스.md) — 상태 없는 계산만 모은다: 단계별 확률 · 조각, 지급 시각, 저장값 모양 맞추기.
// 슬롯 상태(단계 · 결정 시각 · 받은 횟수)와 보호권은 profile.js가 쥔다. 예전 얼리액세스 티켓(earlyTickets.js)의 강화 슬롯을
// 그대로 살렸고, 받는 것만 티켓에서 스킨 뽑기 조각으로 바뀌었다(사용자 요청).

import { EARLY_ACCESS } from "./config.js";

// 최고 단계 — 확률표의 칸 수다(0→1 … 9→10이라 10단계).
export const EA_MAX_STAGE = EARLY_ACCESS.successChance.length;
const EA_PAYOUT_MS = EARLY_ACCESS.payoutIntervalHours * 3600 * 1000;

// 그 단계로 결정했을 때의 지급 — 한 번에 주는 조각(0.1개 단위의 정수 tenths와 보이는 값), 간격, 횟수(= 유지 일수).
export function eaPayout(stage) {
  const shards = EARLY_ACCESS.shardsPerDay[stage] ?? 0;
  return { shards, tenths: Math.round(shards * 10), intervalMs: EA_PAYOUT_MS, count: EARLY_ACCESS.payoutCount, days: EARLY_ACCESS.payoutCount };
}

// 지금 단계에서 다음 단계로 오를 확률(%) — 최고 단계면 null.
export function eaSuccessChance(stage) {
  return stage < EA_MAX_STAGE ? EARLY_ACCESS.successChance[stage] : null;
}

export function eaEmptySlot() {
  return { stage: 0, finalizedAt: 0, paid: 0 };
}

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
    const paid = finalizedAt && Number.isInteger(it.paid) ? Math.max(0, Math.min(EARLY_ACCESS.payoutCount, it.paid)) : 0;
    out.push({ stage, finalizedAt, paid });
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
    buys: int(r.buys, EA_PROTECT.buyPerDay),
  };
}
