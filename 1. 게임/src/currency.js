// 보석·코인 수량 — 0. 설계/7. 경제 시스템.md "보유 한도".
//
// 브라우저의 보통 숫자(Number)는 16자리(2^53 - 1)를 넘으면 끝자리를 잃는다. 그래서 보석·코인은
// **BigInt**로 들고 있는다(src/profile.js). 서버와 주고받는 경계만 맞추면 된다.
// - 받을 때: 서버(3. 서버/currency.py)는 16자리 이하면 숫자, 넘으면 숫자 문자열로 보낸다.
//   toCurrency가 둘 다 BigInt로 바꾸고 0 ~ 한도로 자른다.
// - 보낼 때: JSON.stringify는 BigInt를 못 다룬다(TypeError). jsonReplacer가 16자리 이하면
//   숫자, 넘으면 문자열로 바꾼다 — 서버는 둘 다 정수로 읽는다.
// 화면에 찍을 때는 `${n}`처럼 그대로 쓰면 된다(BigInt도 숫자만 찍힌다, "n"은 붙지 않는다).
// Number와 섞어 비교(<, >=)하는 것은 되지만 더하기·빼기는 안 되므로 그때는 BigInt로 바꾼다.

import { CURRENCY_MAX_DIGITS } from "./config.js";

export const CURRENCY_MAX = 10n ** BigInt(CURRENCY_MAX_DIGITS) - 1n;
const SAFE_MAX = BigInt(Number.MAX_SAFE_INTEGER);

export function toCurrency(value) {
  let n = 0n;
  if (typeof value === "bigint") n = value;
  else if (typeof value === "number" && Number.isFinite(value)) n = BigInt(Math.trunc(value));
  else if (typeof value === "string" && /^[0-9]+$/.test(value)) n = BigInt(value);
  if (n < 0n) return 0n;
  return n > CURRENCY_MAX ? CURRENCY_MAX : n;
}

export function jsonReplacer(_key, value) {
  if (typeof value !== "bigint") return value;
  return value <= SAFE_MAX && value >= -SAFE_MAX ? Number(value) : value.toString();
}
