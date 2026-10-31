// 얼리액세스 티켓(0. 설계/14. 얼리액세스 티켓.md) — 상태 없는 계산만 모은다: 단계별 확률·장수, 지급
// 시각, 무기의 티켓 가격, 저장값 모양 맞추기. 슬롯 상태(단계·결정 시각·받은 횟수)는 profile.js가 쥔다.

import { EARLY_TICKETS, WEAPONS } from "./config.js";

// 최고 단계 — 확률표의 칸 수다(0→1 … 9→10이라 10단계).
export const EA_MAX_STAGE = EARLY_TICKETS.successChance.length;

export const EA_PAYOUT_MS = EARLY_TICKETS.payoutIntervalHours * 3600 * 1000;
const EA_DAY_MS = 24 * 3600 * 1000;

// 그 단계로 결정했을 때의 지급 — 한 번에 주는 장수, 간격, 횟수, 유지 일수. 1~8단계는 24시간마다 3번(3일)이고, 9·10단계는
// 한 시간마다 96번(4일)이다. 받은 횟수(paid)도 이 단위로 센다.
export function eaPayout(stage) {
  const perHour = EARLY_TICKETS.ticketsPerHour[stage];
  if (perHour) {
    const days = EARLY_TICKETS.hourlyPayoutDays;
    return { amount: perHour, intervalMs: 3600 * 1000, count: days * 24, days, hourly: true };
  }
  const days = EARLY_TICKETS.payoutCount;
  return { amount: EARLY_TICKETS.ticketsPerDay[stage] ?? 0, intervalMs: EA_PAYOUT_MS, count: days, days, hourly: false };
}

export function eaTicketsPerDay(stage) {
  const { amount, intervalMs } = eaPayout(stage);
  return amount * Math.round(EA_DAY_MS / intervalMs);
}

// 지금 단계에서 다음 단계로 오를 확률(%) — 최고 단계면 null.
export function eaSuccessChance(stage) {
  return stage < EA_MAX_STAGE ? EARLY_TICKETS.successChance[stage] : null;
}

// 그 무기를 얼리액세스 티켓으로 살 때 필요한 장수 — 보석 가격 ÷ 5, 나누어떨어지지 않으면 올림(설계 결정 —
// 내림이면 가격이 조금씩 깎인다). 보석 가격이 없는 무기(기본 무기·현금 전용 무기)는 티켓으로 못 산다(null)
// — 현금 전용 무기는 "보석으로 못 삼"이 사용자 확정이라, 보석 가격에서 나오는 티켓 가격도 없다.
export function eaWeaponTicketPrice(weaponId) {
  const price = WEAPONS[weaponId]?.price;
  if (!price) return null;
  return Math.ceil(price / EARLY_TICKETS.weaponTicketDivisor);
}

// 지금 얼리액세스 중인 무기인가 — 출시일(releaseAt)이 아직 안 왔고 티켓 가격이 있다. 관리자 계정은 상점에서
// 출시일과 무관하게 살 수 있지만(profile.js의 isReleased), 얼리액세스 목록은 **실제 출시일**로 정한다 —
// 관리자 화면에서도 무엇이 얼리액세스인지 그대로 보여야 시험할 수 있다.
export function isEarlyAccessWeapon(weaponId, now = Date.now()) {
  const def = WEAPONS[weaponId];
  if (!def?.releaseAt || eaWeaponTicketPrice(weaponId) === null) return false;
  return now < new Date(def.releaseAt).getTime();
}

export function earlyAccessWeaponIds(now = Date.now()) {
  return Object.keys(WEAPONS).filter((id) => isEarlyAccessWeapon(id, now));
}

function emptySlot() {
  return { stage: 0, finalizedAt: 0, paid: 0 };
}

export function eaEmptySlot() {
  return emptySlot();
}

// 서버에서 받은 슬롯 덩어리를 쓸 수 있는 모양으로 맞춘다 — 이 기능 이전 계정은 통째로 없다(슬롯 1칸).
// 서버(3. 서버/server.py의 normalize_ea_forge)와 같은 기본값이다.
export function normalizeForge(raw) {
  const r = raw && typeof raw === "object" ? raw : {};
  const slots = Math.max(EARLY_TICKETS.startSlots, Math.min(EARLY_TICKETS.maxSlots, Number.isInteger(r.slots) ? r.slots : EARLY_TICKETS.startSlots));
  const items = Array.isArray(r.items) ? r.items : [];
  const out = [];
  for (let i = 0; i < slots; i++) {
    const it = items[i] && typeof items[i] === "object" ? items[i] : {};
    const stage = Number.isInteger(it.stage) ? Math.max(0, Math.min(EA_MAX_STAGE, it.stage)) : 0;
    const finalizedAt = Number.isFinite(it.finalizedAt) && it.finalizedAt > 0 && stage > 0 ? it.finalizedAt : 0;
    const paid = finalizedAt && Number.isInteger(it.paid) ? Math.max(0, Math.min(eaPayout(stage).count, it.paid)) : 0;
    out.push({ stage, finalizedAt, paid });
  }
  return { slots, items: out };
}

// 보호권 — { count: 가진 장수, freeDay: 마지막으로 무료를 준 날(KST "YYYY-MM-DD"), buyDay·buys: 그날 산 횟수 }.
// 서버(3. 서버/server.py의 normalize_ea_protect)와 같은 한도로 맞춘다. 이 기능 이전 계정은 통째로 없다(0장).
export const EA_PROTECT = EARLY_TICKETS.protect;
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
