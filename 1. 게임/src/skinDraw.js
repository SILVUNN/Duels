// 스킨 뽑기(0. 설계/14. 스킨 뽑기.md) — 상태 없는 계산만 모은다. 가진 뽑기 수 · 조각은 profile.js가 쥐고, 화면은 ui.js가 그린다.
// 얼리액세스 티켓(earlyTickets.js)이 있던 자리다 — 사용자 요청으로 얼리액세스가 없어지고 이것으로 바뀌었다.

import { SKINS, SKIN_DRAW, COSMETICS } from "./config.js";

// 뽑기 구역 — 뽑기 창 위의 탭(사용자 요청 — "원래 스킨들도 뽑기 탭에서 다른 구역으로만 나눠줘"). 두 구역은 뽑기 · 조각을
// 함께 쓰고 나오는 스킨과 확률이 다르다.
//   moon    달빛 뽑기 — 이번 뽑기 테마(달빛)의 뽑기 전용 스킨(drawOnly). 얼티밋(달빛 칼 · 얼티밋 스나이퍼) 0.1%가 있다
//   classic 기본 스킨 뽑기 — 원래 있던 스킨(뽑기 전용이 아닌 것). 얼티밋이 없고 그만큼 신성이 높다(사용자 요청)
//   outfit  꾸미기 뽑기 — 무기 스킨이 아니라 얼굴 · 위옷 · 바지(config.js의 COSMETICS, 0. 설계/15. 꾸미기.md)
export const DRAW_ZONES = ["moon", "classic", "outfit"];

// 그 구역의 등급 확률표(흔한 것 → 드문 것).
export function drawRaritiesFor(zone = "moon") {
  if (zone === "outfit") return SKIN_DRAW.outfitRarities;
  return zone === "classic" ? SKIN_DRAW.classicRarities : SKIN_DRAW.rarities;
}

// 그 구역 · 등급에서 뽑힐 수 있는 스킨. 달빛 구역에 그 등급의 뽑기 전용 스킨이 하나도 없으면 그 등급의 다른 스킨에서 고른다
// (빈 등급에 걸려 조각만 나오지 않게).
export function drawPoolFor(rarity, zone = "moon") {
  if (zone === "outfit") return COSMETICS.filter((c) => c.rarity === rarity);
  // 얼티밋은 그 구역에 놓인 것만(config.js의 drawZone) — 달빛 뽑기는 달빛 칼 · 얼티밋 스나이퍼(얼티밋에 걸리면 둘 중 하나를 고르게).
  if (rarity === "ultimate") return SKINS.filter((s) => s.rarity === rarity && s.drawZone === zone);
  // 스토퍼 스킨은 스토퍼가 정식 출시 전(관리자 전용)이어도 기본 스킨 구역에서 나온다(사용자 요청 — "뽑기에 추가하고").
  if (zone === "classic") return SKINS.filter((s) => s.rarity === rarity && !s.drawOnly);
  const pool = SKINS.filter((s) => s.rarity === rarity && s.drawOnly);
  return pool.length ? pool : SKINS.filter((s) => s.rarity === rarity);
}

// 뽑기 count개의 현금 값 — bulkMin개 이상이면 1개 값이 내려간다(사용자 요청 — "많이 샀을때 가격 인하"). prices는 서버가 충전
// 설정으로 알려 준 값이 있으면 그것을 넘긴다. 실제로 받는 금액은 주문 때 서버가 정한다(3. 서버/payments.py의 draw_amount).
export function drawPriceWon(count, prices = SKIN_DRAW) {
  return count * (count >= prices.bulkMin ? prices.bulkPriceWon : prices.priceWon);
}

// 이미 가진 스킨이 나왔을 때 대신 받는 조각(사용자 확정).
export function drawShardsFor(rarity) {
  return SKIN_DRAW.shards[rarity] ?? 0;
}
