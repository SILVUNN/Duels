// 3. 서버/server.py와 주고받는 계정·프로필 API 호출을 모아 둔다.
// 서버가 정적 파일과 API를 같은 오리진에서 함께 서비스하므로 상대 경로로 호출한다.

async function request(path, { method = "GET", token, body } = {}) {
  const headers = {};
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (token) headers["Authorization"] = `Bearer ${token}`;

  let res;
  try {
    res = await fetch(path, { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined });
  } catch {
    throw new Error("서버에 연결할 수 없습니다. 서버가 켜져 있는지 확인해 주세요.");
  }

  let data = null;
  try {
    data = await res.json();
  } catch {
    // 로그아웃처럼 본문이 없는 응답도 있다.
  }

  if (!res.ok) {
    throw new Error(data?.error ?? `요청이 실패했습니다 (${res.status})`);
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

export const confirmCharge = (token, { orderId, paymentKey, amount }) =>
  request("/api/charge/confirm", { method: "POST", token, body: { orderId, paymentKey, amount } });
