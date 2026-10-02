// 3. 서버/server.py와 주고받는 계정·프로필 API 호출을 모아 둔다.
// 서버가 정적 파일과 API를 같은 오리진에서 함께 서비스하므로 상대 경로로 호출한다.

import { t } from "./language.js";

async function request(path, { method = "GET", token, body } = {}) {
  const headers = {};
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (token) headers["Authorization"] = `Bearer ${token}`;

  let res;
  try {
    res = await fetch(path, { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined });
  } catch {
    throw new Error(t("serverUnreachable"));
  }

  let data = null;
  try {
    data = await res.json();
  } catch {
    // 로그아웃처럼 본문이 없는 응답도 있다.
  }

  // data?.error는 서버(Python)가 한글로 직접 내려주는 메시지라 번역 대상 밖이다(사용자
  // 확정 범위는 클라이언트 화면 글씨 — 서버 응답 문구까지 바꾸려면 서버도 언어를 알아야
  // 해서 범위 밖으로 남겨 뒀다). 클라이언트에서만 나는 네트워크/HTTP 상태 에러만 번역한다.
  if (!res.ok) {
    throw new Error(data?.error ?? t("requestFailed", res.status));
  }
  return data;
}

export const signup = (username, password) =>
  request("/api/signup", { method: "POST", body: { username, password } });

export const login = (username, password) =>
  request("/api/login", { method: "POST", body: { username, password } });

export const logout = (token) => request("/api/logout", { method: "POST", token });

export const fetchProfile = (token) => request("/api/profile", { method: "GET", token });

export const fetchOnlineCount = () => request("/api/online-count", { method: "GET" });

export const saveProfile = (token, profile) => request("/api/profile", { method: "PUT", token, body: profile });

// ── 보석 현질(토스페이먼츠) ────────────────────────────────────────────

export const fetchChargeConfig = () => request("/api/charge/config", { method: "GET" });

export const createChargeOrder = (token, gems) =>
  request("/api/charge/create-order", { method: "POST", token, body: { gems } });

export const createEarlyAccessOrder = (token, weaponId) =>
  request("/api/charge/early-access/create-order", { method: "POST", token, body: { weaponId } });

// 코인 현질(사용자 확정 — 1코인 = 500원). 보석 현질과 같은 원칙으로 클라이언트는 "몇
// 개" 살지만 말하고 금액은 서버(3. 서버/payments.py)가 계산한다.
export const createCoinChargeOrder = (token, coins) =>
  request("/api/charge/coin/create-order", { method: "POST", token, body: { coins } });

export const confirmCharge = (token, { orderId, paymentKey, amount }) =>
  request("/api/charge/confirm", { method: "POST", token, body: { orderId, paymentKey, amount } });

// ── 투표(설문, 사용자 확정) ──────────────────────────────────────────
// 관리자 전용 판단(누가 만들고 닫을 수 있는지)·한 계정 한 표·부계정 악용 방지(기기
// 쿠키+IP 상한)는 전부 서버(3. 서버/polls.py)가 한다 — 여기는 그대로 전달만 한다.

export const fetchPolls = (token) => request("/api/polls", { method: "GET", token });

export const createPoll = (token, question, options) =>
  request("/api/polls", { method: "POST", token, body: { question, options } });

export const votePoll = (token, pollId, optionIndex) =>
  request(`/api/polls/${encodeURIComponent(pollId)}/vote`, { method: "POST", token, body: { optionIndex } });

export const closePoll = (token, pollId) =>
  request(`/api/polls/${encodeURIComponent(pollId)}/close`, { method: "POST", token });

// ── 리더보드(레벨/랭크전, 사용자 확정) ──────────────────────────────────
// 레벨/랭크 포인트는 클라이언트가 계산해 저장한 값을 서버가 그대로 정렬해 보여준다 —
// 다른 값들과 같은 신뢰 모델(2. 개발/3. 서버 기술 선택.md "신뢰 모델" 참고).

export const fetchLeaderboard = (token) => request("/api/leaderboard", { method: "GET", token });
