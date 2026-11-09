// 스킨 뽑기(0. 설계/14. 스킨 뽑기.md) — 상태 없는 계산만 모은다. 가진 뽑기 수 · 조각은 profile.js가 쥐고, 화면은 ui.js가 그린다.
// 얼리액세스 티켓(earlyTickets.js)이 있던 자리다 — 사용자 요청으로 얼리액세스가 없어지고 이것으로 바뀌었다.

import { SKINS, SKIN_DRAW } from "./config.js";

// 그 등급에서 뽑힐 수 있는 스킨 — 이번 뽑기(달빛)의 뽑기 전용 스킨(drawOnly)이고, 얼티밋은 얼티밋 스킨(달빛 칼)이다.
// 그 등급에 뽑기 전용 스킨이 하나도 없으면 그 등급의 다른 스킨에서 고른다(빈 등급에 걸려 조각만 나오지 않게).
export function drawPoolFor(rarity) {
  const pool = SKINS.filter((s) => s.rarity === rarity && (s.drawOnly || rarity === "ultimate"));
  return pool.length ? pool : SKINS.filter((s) => s.rarity === rarity);
}

// 이미 가진 스킨이 나왔을 때 대신 받는 조각(사용자 확정).
export function drawShardsFor(rarity) {
  return SKIN_DRAW.shards[rarity] ?? 0;
}
