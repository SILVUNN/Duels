// 보석·코인 아이콘. 예전엔 두 재화 모두 이모지(💎)만 썼는데, 사용자 요청("보석 아이콘도
// 너가 따로 만들어주고")으로 이모지 대신 직접 그린 아이콘으로 바꿨다 — 이 저장소의 다른
// 자산(사운드 등)과 같은 원칙으로 외부 이미지 파일을 쓰지 않고 인라인 SVG로 그 자리에서
// "그린다".
//
// 실제 도형(테이블·왕관·파빌리온 다섯 면에 그라디언트를 입힌 브릴리언트 컷 보석, 금속
// 그라디언트+별 각인 동전 — 사용자 요청 "보석이랑 코인을 좀 더 세련되게")은 index.html 맨
// 위의 숨겨진 <svg><defs> 스프라이트에 한 번만 정의돼 있다. 여기 이 파일의
// GEM_ICON_SVG/COIN_ICON_SVG는 그 정의를 <use href="#...">로 참조만 하는 아주 짧은
// 문자열이라, 상점 목록처럼 한 화면에 여러 번 찍어도 매번 도형 마크업을 통째로 복사하지
// 않는다 — 표준 SVG 스프라이트 기법.

export const GEM_ICON_SVG =
  '<svg class="currencyIcon gemIcon" width="14" height="14" aria-hidden="true" focusable="false"><use href="#gemIconSym"/></svg>';

// 같은 보석 도형을 .currencyIcon 바깥에서 쓰고 싶을 때(룰렛 휠 칸 라벨처럼 크기를 그 자리에
// 맞춰야 하는 자리). .currencyIcon은 style.css에서 26px로 못 박혀 있어서 — 재화 표시를 한
// 군데서 키우려고 일부러 그렇게 해 뒀다 — 그 클래스를 빼고 호출한 쪽이 크기를 정하게 한다.
export function gemShapeHtml(className) {
  return `<svg class="${className}" aria-hidden="true" focusable="false"><use href="#gemIconSym"/></svg>`;
}

export const COIN_ICON_SVG =
  '<svg class="currencyIcon coinIcon" width="14" height="14" aria-hidden="true" focusable="false"><use href="#coinIconSym"/></svg>';

// 룰렛의 "랜덤 스킨" 칸을 가리키는 선물 상자. 재화가 아니라 룰렛 전용 표식이라 보석처럼
// .currencyIcon 크기(26px)에 묶지 않고, 쓰는 쪽이 클래스로 크기를 정한다.
export function giftShapeHtml(className) {
  return `<svg class="${className}" aria-hidden="true" focusable="false"><use href="#giftIconSym"/></svg>`;
}

// 룰렛의 "랜덤 무기" 칸을 가리키는 소총 실루엣. 선물 상자(랜덤 스킨)와 같은 이유로
// .currencyIcon 크기에 묶지 않고, 쓰는 쪽이 클래스로 크기를 정한다.
export function weaponShapeHtml(className) {
  return `<svg class="${className}" aria-hidden="true" focusable="false"><use href="#weaponIconSym"/></svg>`;
}

// 상점 가격 표시(`💎30` 자리)에 쓰던 문자열을 아이콘+숫자 HTML로 그대로 대체한다.
export function gemPriceHtml(amount) {
  return `${GEM_ICON_SVG}${amount}`;
}

export function coinAmountHtml(amount) {
  return `${COIN_ICON_SVG}${amount}`;
}

// 루비(패스 로얄을 사는 재화, 0. 설계/13. 패스.md) — 보석·코인과 같은 스프라이트 방식(#rubyIconSym).
export const RUBY_ICON_SVG =
  '<svg class="currencyIcon rubyIcon" width="14" height="14" aria-hidden="true" focusable="false"><use href="#rubyIconSym"/></svg>';

export function rubyAmountHtml(amount) {
  return `${RUBY_ICON_SVG}${amount}`;
}

// 보석·코인·루비·패스 토큰 도형을 .currencyIcon(26px 고정) 바깥에서 쓰고 싶을 때 — 패스 트랙 칸처럼
// 크기를 그 자리에 맞춰야 하는 곳. 크기는 className으로 쓰는 쪽이 정한다(gemShapeHtml과 같다).
export function symbolShapeHtml(symbolId, className) {
  return `<svg class="${className}" aria-hidden="true" focusable="false"><use href="#${symbolId}"/></svg>`;
}
