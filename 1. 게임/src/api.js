// 3. 서버/server.py와 주고받는 계정·프로필 API 호출을 모아 둔다.
// 서버가 정적 파일과 API를 같은 오리진에서 함께 서비스하므로 상대 경로로 호출한다.

import { t } from "./language.js";
import { jsonReplacer } from "./currency.js";

// keepalive: 페이지를 새로고침·이동해도 이 요청만은 끝까지 보내게 한다. 보통 fetch는
// 페이지가 떠나는 순간 취소되는데, 프로필 저장이 그렇게 끊기면 방금 딴 랭크 점수가
// 사라진다(사용자 지적 — "새로고침해도 안 사라지게"). 브라우저가 keepalive 요청 본문을
// 64KB로 제한하지만 프로필 JSON은 그보다 훨씬 작아 문제가 없다.
async function request(path, { method = "GET", token, body, keepalive = false } = {}) {
  const headers = {};
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (token) headers["Authorization"] = `Bearer ${token}`;

  let res;
  try {
    res = await fetch(path, {
      method,
      headers,
      keepalive,
      // 보석·코인은 BigInt다 — 16자리를 넘으면 문자열로 보낸다(src/currency.js)
      body: body !== undefined ? JSON.stringify(body, jsonReplacer) : undefined,
    });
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
    const err = new Error(data?.error ?? t("requestFailed", res.status));
    err.status = res.status; // 부르는 쪽이 "서버가 이 API를 모른다(404)"처럼 상태로 가를 때 쓴다
    // 서버가 실패 까닭을 기계가 읽을 이름으로도 주면(2단계 인증의 "expired" · "wait" 등) 그대로 싣는다 — 부르는 쪽이 이것으로
    // 화면 언어에 맞는 안내를 고른다.
    if (typeof data?.code === "string") err.code = data.code;
    if (Number.isFinite(data?.retryAfter)) err.retryAfter = data.retryAfter;
    throw err;
  }
  return data;
}

// pid — 이 페이지의 번호(main.js의 PRESENCE_ID). 한 계정은 한 곳에서만 플레이한다(3. 서버/presence.py) —
// 다른 기기·브라우저가 플레이 중이면 로그인이 "ALREADY_PLAYING"으로 거절된다.
export const signup = (username, password, pid) =>
  request("/api/signup", { method: "POST", body: { username, password, pid } });

export const login = (username, password, pid) =>
  request("/api/login", { method: "POST", body: { username, password, pid } });

// 2단계 인증(0. 설계/24. 계정 관리.md "2단계 인증", 3. 서버/two_factor.py) — 켜 둔 계정은 login이 세션 대신
// { twoFactor: true, ticket, emailHint }를 준다. 등록한 이메일 주소를 적어 인증 번호(영문 대문자 · 숫자 6자리, 1분)를 받고,
// 그 번호가 맞으면 verify가 login과 같은 응답(token · profile …)을 준다.
export const sendLoginCode = (ticket, email) =>
  request("/api/login/2fa/send", { method: "POST", body: { ticket, email } });

export const verifyLoginCode = (ticket, code) =>
  request("/api/login/2fa/verify", { method: "POST", body: { ticket, code } });

// 설정 → 계정에서 켜고 끈다 — 켤 때는 그 이메일로 받은 번호로 주소가 내 것인지 확인하고, 끌 때는 비밀번호를 받는다.
export const fetchTwoFactor = (token) => request("/api/account/2fa", { method: "GET", token });
export const sendTwoFactorSetupCode = (token, email) =>
  request("/api/account/2fa/send", { method: "POST", token, body: { email } });
export const enableTwoFactor = (token, email, code) =>
  request("/api/account/2fa/enable", { method: "POST", token, body: { email, code } });
export const disableTwoFactor = (token, password) =>
  request("/api/account/2fa/disable", { method: "POST", token, body: { password } });

// 저장된 세션으로 다시 들어올 때 먼저 자리를 잡는다 — 다른 곳에서 플레이 중이면 "ALREADY_PLAYING".
export const claimPresence = (token, pid) =>
  request("/api/presence/claim", { method: "POST", token, body: { pid } });

// 창을 닫거나 새로고침할 때 자리를 바로 푼다 — 안 그러면 다른 기기는 90초를 기다려야 한다. 떠나는 중이라
// fetch 대신 sendBeacon을 쓰고, 헤더를 못 붙여 토큰을 본문에 싣는다.
export function leavePresence(token, pid) {
  try {
    navigator.sendBeacon?.("/api/presence/leave", JSON.stringify({ token, pid }));
  } catch { /* 못 보내도 90초 뒤 저절로 풀린다 */ }
}

export const logout = (token) => request("/api/logout", { method: "POST", token });

export const fetchProfile = (token) => request("/api/profile", { method: "GET", token });

// 자기소개(0. 설계/25. 프로필 꾸미기.md) — 서버가 비속어를 검사해 남긴다(실패하면 code "profanity"). 배경 테마 · 진열장은 프로필 저장에 실린다.
export const saveProfileBio = (token, bio) => request("/api/profile/bio", { method: "POST", token, body: { bio } });
// 보석 상점 배경 사기 · 커스텀 배경 만들기(50 보석, 하루 3개) · 지우기 — 서버가 보석을 깎고 바뀐 프로필 전체를 돌려준다({ profile }).
// 실패하면 code: "gems"(보석 부족) · "daily"(오늘 다 만듦) · "full"(30개 참) · "owned" · "theme" · "missing".
export const buyProfileTheme = (token, theme) => request("/api/profile/theme/buy", { method: "POST", token, body: { theme } });
export const createCustomTheme = (token, spec) => request("/api/profile/theme/custom", { method: "POST", token, body: { spec } });
export const deleteCustomTheme = (token, id) => request("/api/profile/theme/custom/delete", { method: "POST", token, body: { id } });

export const fetchOnlineCount = () => request("/api/online-count", { method: "GET" });

// ── 관리자 페이지(3. 서버/admin/) 연동 ──────────────────────────────────
// 접속자 현황판이 "지금 메뉴/상점에 머무는 사람"까지 보려면 매치 중이 아닌 로그인
// 세션도 스스로 알려야 한다 — match.py의 대기열/방에는 안 잡히기 때문이다.
// 이 창이 계속 플레이 중이라는 소식도 겸한다(pid) — 그 사이 다른 기기가 자리를 잡았으면 "ALREADY_PLAYING".
export const sendHeartbeat = (token, pid) => request("/api/heartbeat", { method: "POST", token, body: { pid } });

// 알림(신고 결과 등) — 하트비트가 준 것을 보여 준 뒤 읽음으로 표시한다(3. 서버/notices.py).
export const markNoticesRead = (token, ids) => request("/api/notices/read", { method: "POST", token, body: { ids } });

// 클럽 태그 — 이름 목록 → {이름: 태그}(src/clubTag.js가 화면에 보이는 이름을 모아 묻는다, 3. 서버/clubs.py의 tag_map).
export const fetchClubTags = (token, names) => request("/api/club-tags", { method: "POST", token, body: { names } });

// 계정 관리(0. 설계/24. 계정 관리.md) — 둘 다 지금 비밀번호를 다시 받는다.
export const changePassword = (token, current, next) =>
  request("/api/account/password", { method: "POST", token, body: { current, next } });
export const renameAccount = (token, name, password) =>
  request("/api/account/rename", { method: "POST", token, body: { name, password } });

// 로그인 여부와 무관하다 — 로그인 화면에도 공지를 띄울 수 있어야 한다.
export const fetchAnnouncement = () => request("/api/announcement", { method: "GET" });

// 관리자가 서버를 일시정지했는지 — 로그인 여부와 무관하게 폴링한다(src/main.js의
// pollServerStatus). 로그인했다면 토큰도 같이 보낸다 — 서버가 그 계정이 관리자
// (wkjwjn)인지 봐서 응답에 exempt를 실어 준다(사용자 요청 — "관리자 계정인 wkjwjn만
// 서버 일시정지를 해도 할수 있게"). token이 없으면(로그인 전) 그냥 공개 조회다.
export const fetchServerStatus = (token) => request("/api/server-status", { method: "GET", token });

// 관리자가 만든 곡을 메뉴 배경음악으로 골랐을 때 그 곡 데이터(0. 설계/23. 노래 만들기.md) — { id, rev, song }.
export const fetchMenuSong = () => request("/api/menu-song", { method: "GET" });

export const saveProfile = (token, profile) =>
  request("/api/profile", { method: "PUT", token, body: profile, keepalive: true });

// ── 보석 현질(토스페이먼츠) ────────────────────────────────────────────

export const fetchChargeConfig = () => request("/api/charge/config", { method: "GET" });

export const createChargeOrder = (token, gems) =>
  request("/api/charge/create-order", { method: "POST", token, body: { gems } });

// 현금 전용 무기(산탄총) 주문 — 클라이언트는 weaponId만 말하고 금액은 서버가 가격표에서 읽는다.
export const createWeaponOrder = (token, weaponId) =>
  request("/api/charge/weapon/create-order", { method: "POST", token, body: { weaponId } });

// 스킨 뽑기 주문(1개 5,000원, 사용자 확정) — 개수만 말하고 금액은 서버가 계산한다.
export const createDrawOrder = (token, count) =>
  request("/api/charge/draws/create-order", { method: "POST", token, body: { count } });

// 코인 현질(사용자 확정 — 1코인 = 1000원, 원래 500원이었다). 보석 현질과 같은 원칙으로 클라이언트는 "몇
// 개" 살지만 말하고 금액은 서버(3. 서버/payments.py)가 계산한다.
export const createCoinChargeOrder = (token, coins) =>
  request("/api/charge/coin/create-order", { method: "POST", token, body: { coins } });

export const confirmCharge = (token, { orderId, paymentKey, amount }) =>
  request("/api/charge/confirm", { method: "POST", token, body: { orderId, paymentKey, amount } });

// ── 투표(설문, 사용자 확정) ──────────────────────────────────────────
// 관리자 전용 판단(누가 만들고 닫을 수 있는지)·한 계정 한 표·부계정 악용 방지(기기
// 쿠키+IP 상한)는 전부 서버(3. 서버/polls.py)가 한다 — 여기는 그대로 전달만 한다.

// 맵 메이커 — 0. 설계/6. 맵/6. 맵 메이커.md
export const fetchMyMaps = (token) => request("/api/maps/mine", { method: "GET", token });
export const fetchBrowseMaps = (token, sort) => request(`/api/maps/browse?sort=${encodeURIComponent(sort)}`, { method: "GET", token });
export const fetchCustomMap = (token, code) => request(`/api/maps/${encodeURIComponent(code)}`, { method: "GET", token });
export const saveCustomMap = (token, code, map) => request("/api/maps/save", { method: "POST", token, body: { code, map } });
export const deleteCustomMap = (token, code) => request("/api/maps/delete", { method: "POST", token, body: { code } });
export const publishCustomMap = (token, code, on) => request("/api/maps/publish", { method: "POST", token, body: { code, on } });
export const likeCustomMap = (token, code, on) => request("/api/maps/like", { method: "POST", token, body: { code, on } });

export const fetchPolls = (token) => request("/api/polls", { method: "GET", token });

export const createPoll = (token, question, options) =>
  request("/api/polls", { method: "POST", token, body: { question, options } });

export const votePoll = (token, pollId, optionIndex) =>
  request(`/api/polls/${encodeURIComponent(pollId)}/vote`, { method: "POST", token, body: { optionIndex } });

export const closePoll = (token, pollId) =>
  request(`/api/polls/${encodeURIComponent(pollId)}/close`, { method: "POST", token });

// ── 판매 상품(관리자가 만드는 묶음 상품, 사용자 요청) ──────────────────
// 판매 기간·1인당 구매 횟수·실제 지급은 전부 서버(3. 서버/bundles.py)가 판단한다 —
// 이 프로젝트의 다른 값들과 달리 클라이언트를 신뢰하지 않는 쪽이다(기기 시계를 돌리거나
// 새로고침해서 한정 상품을 다시 사는 걸 막아야 해서다, bundles.py 주석 참고).

// 지금 상점에 띄울 상품 목록 — 내 남은 구매 횟수가 함께 온다.
export const fetchBundles = (token) => request("/api/bundles", { method: "GET", token });

// 보석으로 사는 상품 — 서버가 그 자리에서 보석을 깎고 지급하고, 갱신된 프로필 전체를
// 돌려준다. 부르는 쪽은 그걸 profile.adoptServerProfile()로 반영해야 한다.
export const buyBundleWithGems = (token, bundleId) =>
  request("/api/bundles/buy", { method: "POST", token, body: { bundleId } });

// 현금으로 사는 상품의 결제 주문 — 금액은 서버가 상품 정의에서 직접 읽는다.
export const createBundleOrder = (token, bundleId) =>
  request("/api/charge/bundle/create-order", { method: "POST", token, body: { bundleId } });

// ── 패스(0. 설계/13. 패스.md) ──────────────────────────────────────────
// 로얄 트랙 소유만 서버가 판단한다(3. 서버/battle_pass.py) — 돈이나 루비를 내고 사는 것이라서다.

// 루비 5개로 이번 달 로얄을 산다 — 서버가 루비를 깎고 로얄을 켠 프로필 전체를 돌려준다. 부르는 쪽은
// 먼저 저장을 끝까지 보내고(flushSave), 받은 프로필을 profile.adoptServerProfile()로 반영해야 한다.
export const buyRoyalPassWithRubies = (token) =>
  request("/api/pass/royal/buy-rubies", { method: "POST", token, body: {} });

// 얼티밋 패스를 루비로 산다 — 쓰는 법은 위 로얄과 같다. 서버가 로얄도 함께 켠다.
export const buyUltimatePassWithRubies = (token) =>
  request("/api/pass/ultimate/buy-rubies", { method: "POST", token, body: {} });

// 패스를 현금으로 사는 결제 주문(tier: "royal" 20,000원 / "ultimate" 40,000원) — 금액은 서버가 정한다.
export const createPassOrder = (token, tier = "royal") =>
  request("/api/charge/pass/create-order", { method: "POST", token, body: { tier } });

// 멤버십(0. 설계/26. 멤버십.md) 현금 결제 주문 — { tier: "premium" | "pro" }. 승인은 다른 결제와 같은 /api/charge/confirm.
export const createMembershipOrder = (token, tier) =>
  request("/api/charge/membership/create-order", { method: "POST", token, body: { tier } });

// ── 리더보드(레벨/랭크전, 사용자 확정) ──────────────────────────────────
// 레벨/랭크 포인트는 클라이언트가 계산해 저장한 값을 서버가 그대로 정렬해 보여준다 —
// 다른 값들과 같은 신뢰 모델(2. 개발/3. 서버 기술 선택.md "신뢰 모델" 참고).

export const fetchLeaderboard = (token) => request("/api/leaderboard", { method: "GET", token });
// 무기별 리더보드 — 고른 무기 하나({rows, myRank, total, limit}), 내 무기별 등수({ranks: {무기 id: 등수}, limit}) — 3. 서버/leaderboard.py.
export const fetchWeaponLeaderboard = (token, weaponId) =>
  request(`/api/leaderboard/weapon?id=${encodeURIComponent(weaponId)}`, { method: "GET", token });
export const fetchMyWeaponRanks = (token) => request("/api/leaderboard/my-weapons", { method: "GET", token });

// 얼티밋이 세상에 몇 개 있는지(사용자 요청 — "얼티밋 등급은 몇개가 존재하는지 볼수 있다") — 아이템(무기 스킨 · 꾸미기) id마다 그것을
// 가진 계정 수. 한 계정은 1개로 센다(3. 서버/skin_owners.py). { owners: { id: 수 } }
export const fetchItemOwners = (token, ids) =>
  request(`/api/skins/owners?ids=${encodeURIComponent(ids.join(","))}`, { method: "GET", token });

// 라운드가 끝날 때 그 라운드의 무기별 피해·사용 시간을 보고한다(관리자 페이지 "총" 탭,
// 사용자 요청). 실패해도 플레이에 영향이 없어야 하므로 부르는 쪽에서 조용히 무시한다.
export const reportWeaponStats = (token, weapons) =>
  request("/api/weapon-stats", { method: "POST", token, body: { weapons } });

// ── 클럽 (0. 설계/17. 클럽.md, 서버는 3. 서버/clubs.py) ────────────────────────────
// 판정은 전부 서버가 한다(친구와 같다 — 여러 계정에 걸친 값이다). 바꾸는 요청은 바뀐 뒤의 overview를 함께 돌려주고,
// create는 보석 50개를 깎은 프로필(profile)도 준다 — 부르는 쪽은 먼저 저장을 끝까지 보내고(flushSave) 받은 프로필을
// profile.adoptServerProfile()로 반영해야 한다(보석 상품 구매와 같다).
export const fetchClub = (token) => request("/api/club", { method: "GET", token });
// action: list · create · join · cancel · leave · kick · transfer · accept · decline · settings
export const clubRequest = (token, action, body = {}) =>
  request(`/api/club/${action}`, { method: "POST", token, body });

// ── 친구 (0. 설계/11. 친구.md, 서버는 3. 서버/friends.py) ──────────────────────────
// 관계를 바꾸는 요청은 전부 **바뀐 뒤의 목록(overview)**을 함께 돌려준다 — 화면이 곧바로
// 다시 조회하지 않아도 된다.
// 플레이어 신고(0. 설계/22. 신고.md) — 방금 함께 한 매치(matchId)의 사람만.
export const reportPlayer = (token, { matchId, target, reason, note }) =>
  request("/api/reports", { method: "POST", token, body: { matchId, target, reason, note } });

export const fetchFriends = (token) => request("/api/friends", { method: "GET", token });
export const searchFriends = (token, query) =>
  request("/api/friends/search", { method: "POST", token, body: { query } });
export const sendFriendRequest = (token, username) =>
  request("/api/friends/request", { method: "POST", token, body: { username } });
export const acceptFriend = (token, username) =>
  request("/api/friends/accept", { method: "POST", token, body: { username } });
export const declineFriend = (token, username) =>
  request("/api/friends/decline", { method: "POST", token, body: { username } });
export const removeFriend = (token, username) =>
  request("/api/friends/remove", { method: "POST", token, body: { username } });
export const hideFriendSuggestion = (token, username) =>
  request("/api/friends/hide-suggestion", { method: "POST", token, body: { username } });
// 전판에 같은 팀이던 사람들을 추천 친구로 올린다(매치가 끝날 때).
export const suggestFriends = (token, teammates) =>
  request("/api/friends/suggest", { method: "POST", token, body: { teammates } });

// ── 방(파티)과 초대 (0. 설계/11. 친구.md "초대와 방", 서버는 3. 서버/party.py) ──────────────
// 전부 POST /api/party/<동작> 하나의 모양이다. 성공하면 바뀐 뒤의 { party, invites }가 온다.
// poll은 메뉴에 있는 동안 3초마다 — 초대가 왔는지, 방장이 매치를 찾기 시작했는지 여기서 안다.
const partyCall = (token, action, body = {}) =>
  request(`/api/party/${action}`, { method: "POST", token, body });
// ready — 일반 매치를 같이 찾을 수 있나, rankedReady — 랭크전까지(신뢰도·이탈 페널티까지 통과).
export const pollParty = (token, ready, rankedReady) => partyCall(token, "poll", { ready, rankedReady });
export const inviteToParty = (token, username) => partyCall(token, "invite", { username });
export const cancelPartyInvite = (token, username) => partyCall(token, "cancel-invite", { username });
export const acceptPartyInvite = (token, from) => partyCall(token, "accept", { from });
export const declinePartyInvite = (token, from) => partyCall(token, "decline", { from });
export const leaveParty = (token) => partyCall(token, "leave");
export const kickFromParty = (token, username) => partyCall(token, "kick", { username });
export const startPartySearch = (token, teamSize, mode = "ranked") => partyCall(token, "search", { teamSize, mode });
export const cancelPartySearch = (token) => partyCall(token, "search-cancel");

// ── 전적 (0. 설계/12. 전적과 관전.md) ──────────────────────────────────────────
// 그 사람의 끝난 매치·요약·지금 하고 있는 매치(관전용). kind: "all" | "pvp" | "ai".
export function fetchMatchHistory(token, username, kind = "all") {
  return request(`/api/matches?username=${encodeURIComponent(username)}&kind=${encodeURIComponent(kind)}`, { token });
}

// AI 일반 매치·봇 랭크 매치의 결과 — 실시간 대전과 달리 서버를 거치지 않아 끝난 뒤 따로 보낸다.
export function recordAiMatch(token, result) {
  return request("/api/matches/ai", { method: "POST", token, body: { result } });
}
