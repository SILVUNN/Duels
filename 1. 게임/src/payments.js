// 보석 현질(토스페이먼츠 결제위젯 v2) — index.html의 <script src="https://js.tosspayments.com/v2/standard">
// 가 전역 window.TossPayments를 만들어 둔 뒤에만 이 파일의 함수들을 쓸 수 있다.
//
// 금액 위변조 방지(2. 개발/3. 서버 기술 선택.md "실시간 대전" 절과 같은 원칙): 여기서는
// "몇 보석 살지"만 서버에 말하고, 실제 결제 금액(원)은 서버가 계산해 돌려준 값을 그대로
// widgets.setAmount()에 넣는다 — 클라이언트가 금액을 조작해도 승인 단계에서 서버가 자기가
// 저장해 둔 금액과 다시 대조하므로 의미가 없다.

import { fetchChargeConfig, createChargeOrder, createWeaponOrder, createDrawOrder, createCoinChargeOrder, createBundleOrder, createPassOrder, createMembershipOrder } from "./api.js";
import { t } from "./language.js";

let tossPaymentsInstance = null;
let cachedClientKey = null;

function getTossPayments(clientKey) {
  if (!tossPaymentsInstance || cachedClientKey !== clientKey) {
    if (!window.TossPayments) {
      throw new Error(t("paymentModuleUnavailable"));
    }
    tossPaymentsInstance = window.TossPayments(clientKey);
    cachedClientKey = clientKey;
  }
  return tossPaymentsInstance;
}

export const getChargeConfig = () => fetchChargeConfig();

// 결제 위젯을 두 selector 안에 그려 넣고, 결제 버튼 클릭 시 부를 requestPayment 함수를
// 돌려준다 — 렌더링(비동기)과 "결제하기" 클릭 시점이 다르므로 함수로 분리했다.
export async function mountChargeWidget({ clientKey, username, amount, methodsSelector, agreementSelector }) {
  const tossPayments = getTossPayments(clientKey);
  const widgets = tossPayments.widgets({ customerKey: username });

  await widgets.setAmount({ currency: "KRW", value: amount });
  await Promise.all([
    widgets.renderPaymentMethods(methodsSelector),
    widgets.renderAgreement(agreementSelector),
  ]);

  return widgets;
}

export async function createOrder(token, gems) {
  return createChargeOrder(token, gems);
}

// 현금 전용 무기(산탄총, 사용자 확정 — "보석으로 못 삼") 주문 — 가격은 클라이언트가 정하지 않는다, 서버가 weaponId만
// 받아 가격표에서 읽는다(3. 서버/payments.py의 create_weapon_order).
export async function createWeaponPaymentOrder(token, weaponId) {
  return createWeaponOrder(token, weaponId);
}

// 스킨 뽑기 count개 주문(1개 5,000원, 사용자 확정) — 금액은 서버가 계산한다(3. 서버/payments.py의 create_draw_order).
export async function createDrawPaymentOrder(token, count) {
  return createDrawOrder(token, count);
}

// 코인 현질(사용자 확정 — 1코인 = 1000원, 원래 500원이었다). 가격은 보석과 마찬가지로 서버가 정한다
// (3. 서버/payments.py의 create_coin_order).
export async function createCoinOrder(token, coins) {
  return createCoinChargeOrder(token, coins);
}

// 관리자가 만든 판매 상품(묶음 상품, 사용자 요청)의 현금 결제 주문 — 가격은 서버가 상품
// 정의에서 직접 읽는다(3. 서버/payments.py의 create_bundle_order). 판매 기간이 끝났거나
// 구매 한도를 다 쓴 상품이면 주문 자체가 거부되므로 결제창이 열리지 않는다.
export async function createBundlePaymentOrder(token, bundleId) {
  return createBundleOrder(token, bundleId);
}

// 로얄·얼티밋 패스(이번 달)의 현금 결제 주문(사용자 확정 — 로얄 20,000원, 얼티밋 40,000원). 금액은 서버가
// 정하고(3. 서버/battle_pass.py), 이미 이번 달 가진 패스면 주문 자체가 거부된다.
export async function createPassPaymentOrder(token, tier = "royal") {
  return createPassOrder(token, tier);
}

// 멤버십(0. 설계/26. 멤버십.md) — 프리미엄 10,000원 · 프로 25,000원(30일). 금액은 서버가 정한다.
export async function createMembershipPaymentOrder(token, tier) {
  return createMembershipOrder(token, tier);
}

// extraParams는 charge-result.html이 결제 종류(보석 충전/얼리액세스/상품)를 구분해 다른
// 안내를 보여주는 데 쓴다 — 토스가 successUrl/failUrl에 자기 파라미터(orderId 등)를
// 덧붙여 그대로 리다이렉트하므로, 여기서 미리 넣어 둔 값도 그때 함께 돌아온다.
export function requestPayment(widgets, { orderId, orderName, gems, username, extraParams = {} }) {
  const origin = window.location.origin;
  const successQs = new URLSearchParams({ flow: "success", ...extraParams }).toString();
  const failQs = new URLSearchParams({ flow: "fail", ...extraParams }).toString();
  return widgets.requestPayment({
    orderId,
    orderName: orderName ?? t("gemsOrderName", gems),
    successUrl: `${origin}/charge-result.html?${successQs}`,
    failUrl: `${origin}/charge-result.html?${failQs}`,
    customerName: username,
  });
}
