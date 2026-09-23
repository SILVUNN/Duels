// 보석 현질(토스페이먼츠 결제위젯 v2) — index.html의 <script src="https://js.tosspayments.com/v2/standard">
// 가 전역 window.TossPayments를 만들어 둔 뒤에만 이 파일의 함수들을 쓸 수 있다.
//
// 금액 위변조 방지(2. 개발/3. 서버 기술 선택.md "실시간 대전" 절과 같은 원칙): 여기서는
// "몇 보석 살지"만 서버에 말하고, 실제 결제 금액(원)은 서버가 계산해 돌려준 값을 그대로
// widgets.setAmount()에 넣는다 — 클라이언트가 금액을 조작해도 승인 단계에서 서버가 자기가
// 저장해 둔 금액과 다시 대조하므로 의미가 없다.

import { fetchChargeConfig, createChargeOrder } from "./api.js";

let tossPaymentsInstance = null;
let cachedClientKey = null;

function getTossPayments(clientKey) {
  if (!tossPaymentsInstance || cachedClientKey !== clientKey) {
    if (!window.TossPayments) {
      throw new Error("결제 모듈을 불러오지 못했습니다. 인터넷 연결을 확인해 주세요.");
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

export function requestPayment(widgets, { orderId, gems, username }) {
  const origin = window.location.origin;
  return widgets.requestPayment({
    orderId,
    orderName: `보석 ${gems}개`,
    successUrl: `${origin}/charge-result.html?flow=success`,
    failUrl: `${origin}/charge-result.html?flow=fail`,
    customerName: username,
  });
}
