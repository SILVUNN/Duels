// DUELS 관리자 페이지 — 접속자 현황·전체 공지·서버 일시정지(계획 수립 시 사용자 요청
// 3가지 필수 기능) + 강제 로그아웃(추가 제안). 빌드 도구 없이 바로 도는 순수 JS다
// (이 저장소의 다른 코드와 같은 제약, 2. 개발/0. 개발 규칙.md 참고).
//
// 인증은 게임 계정 체계를 그대로 쓴다 — 새 로그인 시스템을 따로 만들지 않고 /api/login을
// 호출한 뒤 /api/admin/whoami로 관리자인지 확인한다. 토큰은 게임 클라이언트의
// localStorage 키와 겹치지 않게 별도 키에 저장한다(이 페이지와 게임을 같은 브라우저에서
// 같이 열어도 서로 영향이 없게 하려는 것).
//
// type="module"로 로드된다 — 게임 클라이언트가 같은 서버에서 서빙하는 /src/ranks.js의
// 랭크 표·색을 그대로 가져다 쓴다(랭크 포인트 조정 카드), 데이터를 여기 또 옮겨 적어
// 어긋날 일이 없게 하려는 것이다.
import { RANK_TIERS, RANK_COLORS, getRankInfo } from "/src/ranks.js";
import { TRUST_MAX, TRUST_RANKED_MIN, TRUST_TEAM_MIN, trustLockLevel } from "/src/trust.js";
// 무기 이름도 게임 쪽 정의를 그대로 가져다 쓴다 — 여기 또 적어 두면 무기가 늘거나
// 이름이 바뀔 때 관리자 페이지만 옛 이름으로 남는다.
import { WEAPONS, BASE_WEAPONS } from "/src/config.js";
import { progressKind } from "/src/weaponProgress.js";
// 밸런스 패치 — 칸 이름 · 좋아지는 방향 · 덮어쓰기 규칙을 게임과 같은 파일에서 가져온다(패치 노트와 판정이 어긋나지 않게).
import {
  balanceState, setBalanceState, applyOverrides, statInfo, statOrder, numericPaths, getPath, formatStatValue,
  changeDirection, verdictOf,
} from "/src/balance.js";
// 메뉴 배경음악 목록도 게임 쪽 정의를 그대로 가져다 쓴다 — 곡 이름을 여기 또 적어
// 두면 곡을 바꿀 때 관리자 페이지만 옛 이름으로 남는다.
import { MENU_TRACKS } from "/src/menuSound.js";
// 노래 만들기(0. 설계/23. 노래 만들기.md) — 편집기는 따로 둔 파일이고, 여기서는 띄우고 메뉴 배경음악 카드와 이어 주기만 한다.
import { initSongEditor } from "./songEditor.js";

const TOKEN_KEY = "duels.admin.token";
const REFRESH_MS = 3000;
// 관리자 계정이 하나뿐이라 이 계정은 강제 로그아웃 대상에서 제외한다(사용자 확정 —
// "wkjwjn 계정은 강제 로그아웃 못 시키게") — 서버(3. 서버/server.py의 handle_admin_kick)가
// 최종적으로 막지만, 여기서도 버튼을 안 보여줘서 헷갈리지 않게 한다.
const ADMIN_USERNAME = "wkjwjn";

const el = (id) => document.getElementById(id);

let token = null;

function storeToken(t) {
  token = t;
  try { localStorage.setItem(TOKEN_KEY, t); } catch { /* 무시 */ }
}
function loadStoredToken() {
  try { return localStorage.getItem(TOKEN_KEY); } catch { return null; }
}
function clearStoredToken() {
  token = null;
  try { localStorage.removeItem(TOKEN_KEY); } catch { /* 무시 */ }
}

async function request(path, { method = "GET", body } = {}) {
  const headers = {};
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (token) headers["Authorization"] = `Bearer ${token}`;
  const res = await fetch(path, { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined });
  let data = null;
  try { data = await res.json(); } catch { /* 본문 없는 응답 */ }
  if (!res.ok) {
    const err = new Error(data?.error ?? `요청이 실패했습니다 (${res.status})`);
    if (typeof data?.code === "string") err.code = data.code; // 2단계 인증의 "ticket" · "wait" 등
    if (Number.isFinite(data?.retryAfter)) err.retryAfter = data.retryAfter;
    throw err;
  }
  return data;
}

// ── 로그인 ──────────────────────────────────────────────────────────
// 관리자든 일반 계정이든 로그인만 하면 들어올 수 있다(사용자 요청 — "일반인들은
// 웹사이트로 로그인시에 접속자 현황만 볼수 있게", 뒤에 "총 탭은 볼 수 있게"). 일시정지·공지·차단·강제 로그아웃
// 카드(.adminOnly)는 관리자가 아니면 숨긴다 — 실제 조작 권한은 각 API가 서버에서
// require_admin()으로 다시 검사하므로, 여기서 숨기는 건 화면 정리일 뿐이다.
let isAdmin = false;

function showLogin() {
  el("loginScreen").hidden = false;
  el("dashboard").hidden = true;
  stopPolling();
}

function showDashboard(username, admin) {
  isAdmin = admin;
  el("loginScreen").hidden = true;
  el("dashboard").hidden = false;
  el("whoamiLabel").textContent = admin ? `${username}님 (관리자)` : `${username}님`;
  el("viewerNotice").hidden = admin;
  // 좌상단 "관리자" 꼬리표도 일반 계정에겐 숨긴다(사용자 확인 — "왼쪽 상단에 있는
  // 관리자도 안 뜨게") — 카드뿐 아니라 이 페이지가 관리자 전용 도구라는 표시 자체를
  // 일반 계정에게는 보이지 않게 한다.
  el("headerBrandTag").hidden = !admin;
  document.querySelectorAll(".adminOnly").forEach((card) => { card.hidden = !admin; });
  if (admin) loadRouletteFilter();
  renderBalanceView();
  if (admin) noteBalanceFollow();
  startPolling();
}

// 이 서버가 다른 서버의 밸런스를 따라가는 중이면(3. 서버/balance.py "다른 서버를 따라가기" — 사용자 요청 "18080을 8080에 맞춰")
// 패치를 준비하기 전에 알린다. 여기서 보낸 패치는 서버가 거절한다.
async function noteBalanceFollow() {
  try {
    const state = await request("/api/balance");
    if (state.following) {
      setStatusText("balStatus", "이 서버는 다른 서버(원본)의 밸런스를 따라갑니다 — 패치는 원본 서버의 관리자 페이지에서 하세요. 원본에서 패치하면 여기에도 5초 안에 들어옵니다.");
    }
  } catch {
    // 알림일 뿐이다 — 못 받아도 패치를 보내면 서버가 같은 말로 거절한다
  }
}

async function tryResumeSession() {
  const stored = loadStoredToken();
  if (!stored) {
    showLogin();
    return;
  }
  token = stored;
  try {
    const who = await request("/api/admin/whoami");
    showDashboard(who.username, who.isAdmin);
  } catch {
    clearStoredToken();
    showLogin();
  }
}

el("loginForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const username = el("loginUsername").value.trim();
  const password = el("loginPassword").value;
  const errorEl = el("loginError");
  const button = el("loginButton");
  errorEl.hidden = true;
  button.disabled = true;
  try {
    const loginResult = await request("/api/login", { method: "POST", body: { username, password } });
    // 2단계 인증을 켜 둔 계정 — 게임과 똑같이 등록한 이메일로 받은 번호를 넣어야 들어온다(아래 loginTfForm).
    if (loginResult.twoFactor) {
      startAdminTwoFactor(loginResult);
      return;
    }
    await finishLogin(loginResult.token);
  } catch (err) {
    token = null;
    errorEl.textContent = err.message;
    errorEl.hidden = false;
  } finally {
    button.disabled = false;
  }
});

// 로그인 자체는 모든 계정이 할 수 있다(게임과 같은 API) — 관리자인지는 whoami가 알려주는 isAdmin으로 판단해서 보여줄 카드만
// 가른다(위 showDashboard 참고).
async function finishLogin(newToken) {
  token = newToken;
  const who = await request("/api/admin/whoami");
  storeToken(newToken);
  showDashboard(who.username, who.isAdmin);
}

// ── 2단계 인증(0. 설계/24. 계정 관리.md "2단계 인증", 3. 서버/two_factor.py) ───────────────────────────
// 비밀번호가 맞으면 로그인 표(ticket)가 온다 → 등록한 이메일 주소를 적어 번호(영문 대문자 · 숫자 6자리, 1분)를 받고 넣는다.
let adminTf = null; // { ticket, codeDeadline, resendAt, timer }

function setTfError(text) {
  el("loginTfError").textContent = text ?? "";
  el("loginTfError").hidden = !text;
}

function tickAdminTf() {
  if (!adminTf) return;
  const now = Date.now();
  const wait = Math.ceil((adminTf.resendAt - now) / 1000);
  const send = el("loginTfSend");
  send.disabled = adminTf.busy || wait > 0;
  send.textContent = wait > 0 ? `${wait}초 뒤 다시 받기` : adminTf.sent ? "다시 받기" : "인증 번호 받기";
  const left = adminTf.codeDeadline ? Math.max(0, adminTf.codeDeadline - now) : 0;
  const sec = Math.ceil(left / 1000);
  el("loginTfTimer").textContent = left > 0 ? `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")} 남음` : "";
  el("loginTfTimer").classList.toggle("low", left > 0 && sec <= 10);
  if (adminTf.codeDeadline && left <= 0) {
    adminTf.codeDeadline = 0;
    setTfError("인증 번호의 효력이 사라졌습니다(1분) — 다시 받아 주세요.");
  }
}

function startAdminTwoFactor({ ticket, emailHint }) {
  stopAdminTwoFactor();
  adminTf = { ticket, codeDeadline: 0, resendAt: 0, sent: false, busy: false, timer: setInterval(tickAdminTf, 250) };
  el("loginForm").hidden = true;
  el("loginTfForm").hidden = false;
  el("loginTfNote").textContent = `이 계정은 2단계 인증을 켜 두었습니다. 등록한 이메일 주소(${emailHint ?? ""})를 적고 받은 인증 번호 6자리를 넣어 주세요.`;
  el("loginTfEmail").value = "";
  el("loginTfCode").value = "";
  setTfError(null);
  tickAdminTf();
  el("loginTfEmail").focus();
}

function stopAdminTwoFactor(message) {
  if (adminTf) clearInterval(adminTf.timer);
  adminTf = null;
  el("loginTfForm").hidden = true;
  el("loginForm").hidden = false;
  const errorEl = el("loginError");
  errorEl.textContent = message ?? "";
  errorEl.hidden = !message;
}

async function sendAdminTfCode() {
  if (!adminTf || adminTf.busy || Date.now() < adminTf.resendAt) return;
  const email = el("loginTfEmail").value.trim();
  if (!email) {
    setTfError("이메일 주소를 적어 주세요.");
    return;
  }
  const tf = adminTf;
  tf.busy = true;
  setTfError(null);
  tickAdminTf();
  try {
    const res = await request("/api/login/2fa/send", { method: "POST", body: { ticket: tf.ticket, email } });
    const now = Date.now();
    tf.sent = true;
    tf.codeDeadline = now + (res.expiresIn ?? 60) * 1000;
    tf.resendAt = now + (res.resendIn ?? 15) * 1000;
    el("loginTfCode").value = "";
    el("loginTfCode").focus();
  } catch (err) {
    if (err.code === "ticket") return stopAdminTwoFactor(err.message);
    if (err.code === "wait") tf.resendAt = Date.now() + (err.retryAfter ?? 15) * 1000;
    setTfError(err.message);
  } finally {
    tf.busy = false;
    tickAdminTf();
  }
}

el("loginTfSend").addEventListener("click", sendAdminTfCode);
el("loginTfEmail").addEventListener("keydown", (e) => {
  if (e.key !== "Enter") return;
  e.preventDefault();
  sendAdminTfCode();
});
el("loginTfCode").addEventListener("input", (e) => {
  e.target.value = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
});
el("loginTfBack").addEventListener("click", () => stopAdminTwoFactor(null));
el("loginTfForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!adminTf || adminTf.busy) return;
  const code = el("loginTfCode").value;
  if (!adminTf.sent) return setTfError("먼저 인증 번호를 받아 주세요.");
  if (code.length < 6) return setTfError("인증 번호 6자리를 모두 넣어 주세요.");
  const tf = adminTf;
  tf.busy = true;
  el("loginTfVerify").disabled = true;
  setTfError(null);
  try {
    const res = await request("/api/login/2fa/verify", { method: "POST", body: { ticket: tf.ticket, code } });
    stopAdminTwoFactor(null);
    await finishLogin(res.token);
  } catch (err) {
    token = null;
    if (err.code === "ticket" || !adminTf) return stopAdminTwoFactor(err.message);
    if (err.code === "expired" || err.code === "locked") tf.codeDeadline = 0;
    setTfError(err.message);
  } finally {
    tf.busy = false;
    el("loginTfVerify").disabled = false;
    tickAdminTf();
  }
});

el("logoutButton").addEventListener("click", async () => {
  try { await request("/api/logout", { method: "POST" }); } catch { /* 어차피 로컬 토큰은 지운다 */ }
  clearStoredToken();
  showLogin();
});

// ── 서버 일시정지 ────────────────────────────────────────────────────
// 배지 안의 점(.dot)은 CSS가 일시정지 중일 때만 깜빡이게 한다(admin.css의 pulseDot) —
// textContent로 통째로 덮어쓰면 그 점 span까지 같이 지워지므로 innerHTML로 다시 그린다.
function renderPauseState(state) {
  const badge = el("pauseBadge");
  const since = el("pauseSince");
  if (state.paused) {
    badge.innerHTML = `<span class="dot"></span>일시정지 중`;
    badge.className = "badge paused";
    since.textContent = state.since ? `${new Date(state.since).toLocaleString("ko-KR")}부터 (${state.by ?? "-"})` : "";
    el("pauseMessageInput").value = state.message ?? "";
  } else {
    badge.innerHTML = `<span class="dot"></span>정상 운영 중`;
    badge.className = "badge ok";
    since.textContent = "";
  }
}

async function refreshPauseState() {
  try {
    const state = await request("/api/server-status");
    renderPauseState(state);
  } catch (err) {
    console.error("서버 상태 갱신 실패:", err);
  }
}

function setPauseActionStatus(text, kind) {
  const p = el("pauseActionStatus");
  p.textContent = text;
  p.className = `status ${kind ?? ""}`;
}

el("pauseStartButton").addEventListener("click", async () => {
  const message = el("pauseMessageInput").value.trim();
  try {
    const state = await request("/api/admin/pause", { method: "POST", body: { paused: true, message } });
    renderPauseState(state);
    setPauseActionStatus("서버를 일시정지했습니다 — 접속 중인 유저에게 즉시 알렸습니다.", "ok");
  } catch (err) {
    setPauseActionStatus(err.message, "error");
  }
});

el("pauseStopButton").addEventListener("click", async () => {
  try {
    const state = await request("/api/admin/pause", { method: "POST", body: { paused: false, message: "" } });
    renderPauseState(state);
    setPauseActionStatus("서버 일시정지를 해제했습니다.", "ok");
  } catch (err) {
    setPauseActionStatus(err.message, "error");
  }
});

// ── 점검 예고(4. 배포/README.md "코드 갱신") ──────────────────────────────────────
// 배포 전에 건다 — 새 매치를 막고, 진행 중인 매치 수가 0이 되면 서버를 다시 켜도 된다(4. 배포/deploy.sh는 이걸 자동으로 한다).
function setMaintenanceActionStatus(text, kind) {
  const p = el("maintenanceActionStatus");
  p.textContent = text;
  p.className = `status ${kind ?? ""}`;
}

const SCHEDULE_PHASE = (sched) => {
  if (!sched) return "";
  if (sched.started) return "점검 중(서버 일시정지)";
  if (sched.drainStarted) return "점검 예고 중(새 매치 막음)";
  return "예정";
};

function renderSchedule(sched) {
  const box = el("scheduleInfo");
  if (!sched) {
    box.textContent = "예약된 점검이 없습니다.";
    return;
  }
  const fmt = (ms) => new Date(ms).toLocaleString("ko-KR", { month: "numeric", day: "numeric", weekday: "short", hour: "numeric", minute: "2-digit" });
  box.innerHTML = `<b>${escapeHtml(fmt(sched.startAt))} ~ ${escapeHtml(fmt(sched.endAt))}</b> · ${SCHEDULE_PHASE(sched)}`
    + (sched.message ? ` · ${escapeHtml(sched.message)}` : "")
    + `<br>시작 10분 전부터 새 매치를 막고, 시작하면 점검 화면, 끝나면 저절로 풀립니다(예약한 사람 ${escapeHtml(sched.by ?? "")}).`;
}

function renderMaintenance({ maintenance, activeMatches, schedule }) {
  if (schedule !== undefined) renderSchedule(schedule);
  const badge = el("maintenanceBadge");
  const on = Boolean(maintenance);
  badge.className = `badge ${on ? "paused" : "ok"}`;
  badge.innerHTML = `<span class="dot"></span>${on ? "점검 예고 중" : "꺼짐"}`;
  if (!on) {
    el("maintenanceInfo").textContent = `진행 중인 매치 ${activeMatches}개`;
    return;
  }
  const left = Math.max(0, Math.round((maintenance.deadline - Date.now()) / 1000));
  const time = left > 0 ? `남은 시간 ${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}` : "기다리는 시간이 끝났습니다";
  el("maintenanceInfo").textContent = activeMatches === 0
    ? `진행 중인 매치 0개 — 지금 서버를 다시 켜도 됩니다 · ${time}`
    : `진행 중인 매치 ${activeMatches}개 · ${time}`;
}

async function refreshMaintenance() {
  try {
    renderMaintenance(await request("/api/admin/maintenance"));
  } catch {
    // 폴링 중 한 번 실패하는 건 조용히 넘긴다 — 다른 카드와 같다.
  }
}

el("maintenanceStartButton").addEventListener("click", async () => {
  const minutes = Number(el("maintenanceMinutesInput").value);
  if (!Number.isFinite(minutes) || minutes < 1 || minutes > 60) {
    setMaintenanceActionStatus("기다리는 시간은 1 ~ 60분입니다.", "error");
    return;
  }
  try {
    const res = await request("/api/admin/maintenance", {
      method: "POST", body: { minutes, message: el("maintenanceMessageInput").value.trim() },
    });
    renderMaintenance(res);
    setMaintenanceActionStatus("점검 예고를 걸었습니다 — 새 매치를 막고, 대기 중이던 사람은 로비로 돌려보냈습니다.", "ok");
  } catch (err) {
    setMaintenanceActionStatus(err.message, "error");
  }
});

function setScheduleActionStatus(text, kind) {
  const p = el("scheduleActionStatus");
  p.textContent = text;
  p.className = `status ${kind ?? ""}`;
}

el("scheduleButton").addEventListener("click", async () => {
  const value = el("scheduleStartInput").value; // 이 브라우저의 시각(한국 시간)
  const startAt = value ? new Date(value).getTime() : NaN;
  const minutes = Number(el("scheduleMinutesInput").value);
  if (!Number.isFinite(startAt)) {
    setScheduleActionStatus("시작 시각을 골라 주세요.", "error");
    return;
  }
  try {
    const res = await request("/api/admin/maintenance/schedule", {
      method: "POST", body: { startAt, minutes, message: el("scheduleMessageInput").value.trim() },
    });
    renderMaintenance(res);
    setScheduleActionStatus("점검을 예약했습니다 — 지금부터 게임 메뉴에 \"점검 예정\"이 뜹니다.", "ok");
  } catch (err) {
    setScheduleActionStatus(err.message, "error");
  }
});

el("scheduleCancelButton").addEventListener("click", async () => {
  try {
    renderMaintenance(await request("/api/admin/maintenance/schedule/cancel", { method: "POST", body: {} }));
    setScheduleActionStatus("예약을 취소했습니다 — 예약이 건 점검 예고 · 일시정지도 함께 풀었습니다.", "ok");
  } catch (err) {
    setScheduleActionStatus(err.message, "error");
  }
});

el("maintenanceCancelButton").addEventListener("click", async () => {
  try {
    renderMaintenance(await request("/api/admin/maintenance/cancel", { method: "POST", body: {} }));
    setMaintenanceActionStatus("점검 예고를 거뒀습니다 — 다시 매치를 찾을 수 있습니다.", "ok");
  } catch (err) {
    setMaintenanceActionStatus(err.message, "error");
  }
});

// ── 신고함(0. 설계/22. 신고.md) ──────────────────────────────────────────────
let reportView = "open"; // "open"(처리 전) | "all"
const REPORT_STATUS_TEXT = { open: "처리 전", done: "처리함", dismissed: "기각" };

function setReportActionStatus(text, kind) {
  const p = el("reportActionStatus");
  p.textContent = text;
  p.className = `status ${kind ?? ""}`;
}

function renderReports(res) {
  const list = el("reportList");
  list.dataset.open = String(res.openCount ?? 0); // 왼쪽 메뉴 "계정"의 배지(adminShell.js)
  el("reportViewOpenButton").classList.toggle("on", reportView === "open");
  el("reportViewAllButton").classList.toggle("on", reportView === "all");
  const rows = res.reports ?? [];
  if (rows.length === 0) {
    list.innerHTML = `<p class="anticheatEmpty">${reportView === "open" ? "처리할 신고가 없습니다." : "받은 신고가 없습니다."}</p>`;
    return;
  }
  list.innerHTML = rows.map((r) => {
    const when = new Date(r.createdAt).toLocaleString("ko-KR");
    const open = r.status === "open";
    const handled = open ? "" : ` · ${REPORT_STATUS_TEXT[r.status] ?? r.status}(${escapeHtml(r.handledBy ?? "")})`;
    const actions = open
      ? `<button type="button" class="secondary" data-report="${r.id}" data-status="done">처리함</button>
         <button type="button" class="secondary" data-report="${r.id}" data-status="dismissed">기각</button>`
      : `<button type="button" class="secondary" data-report="${r.id}" data-status="open">다시 열기</button>`;
    return `
      <div class="acRow rpRow${open ? "" : " closed"}">
        <div class="acMain">
          <span class="acName">${escapeHtml(r.target)}</span>
          <span class="pill ${r.reason === "cheat" ? "bad" : "warn"}">${escapeHtml(r.reasonLabel)}</span>
          <span class="acScore">처리 전 신고 ${r.openAgainst}건</span>
          ${r.trustTaken > 0 ? `<span class="pill neutral">신뢰도 -${r.trustTaken} · 기각하면 돌려줌</span>` : ""}
        </div>
        <div class="acSignals">
          <span class="acSignal">신고한 사람 <b>${escapeHtml(r.reporter)}</b></span>
          <span class="acSignal">매치 <b>${escapeHtml(String(r.matchId).slice(0, 8))}</b></span>
        </div>
        ${r.note ? `<p class="rpNote">${escapeHtml(r.note)}</p>` : ""}
        <div class="acFoot">
          <span class="acWhen">${escapeHtml(when)}${handled}</span>
          <span class="rpActions">
            ${actions}
            <button type="button" class="secondary" data-ban="${escapeHtml(r.target)}">차단 칸에 넣기</button>
          </span>
        </div>
      </div>`;
  }).join("");
}

async function refreshReports() {
  try {
    renderReports(await request(`/api/admin/reports?status=${reportView}`));
  } catch {
    // 폴링 중 한 번 실패하는 건 조용히 넘긴다 — 다른 카드와 같다.
  }
}

el("reportViewOpenButton").addEventListener("click", () => { reportView = "open"; refreshReports(); });
el("reportViewAllButton").addEventListener("click", () => { reportView = "all"; refreshReports(); });
el("reportList").addEventListener("click", async (e) => {
  const ban = e.target.closest("[data-ban]");
  if (ban) {
    // 차단은 사람이 정한다 — 아래 "플레이어 차단" 칸에 아이디만 넣어 두고 그 카드로 옮겨 간다.
    el("banUsernameInput").value = ban.dataset.ban;
    el("banCard").scrollIntoView({ behavior: "smooth", block: "center" });
    el("banReasonInput").focus();
    return;
  }
  const button = e.target.closest("[data-report]");
  if (!button) return;
  button.disabled = true;
  try {
    const res = await request("/api/admin/reports/resolve", {
      method: "POST", body: { id: Number(button.dataset.report), status: button.dataset.status, view: reportView },
    });
    renderReports(res);
    setReportActionStatus(`신고를 "${REPORT_STATUS_TEXT[button.dataset.status]}"(으)로 바꿨습니다.`, "ok");
  } catch (err) {
    setReportActionStatus(err.message, "error");
    button.disabled = false;
  }
});

// ── 접속자 현황 ──────────────────────────────────────────────────────
const STATUS_LABEL = { menu: "메뉴/상점", queue: "대기열", match: "대전 중" };
const STATUS_PILL_CLASS = { menu: "pill-menu", queue: "pill-queue", match: "pill-match" };

function renderOnlineUsers({ users, total, queueCount, matchCount }, stats) {
  el("statOnline").textContent = total;
  el("statQueue").textContent = queueCount;
  el("statMatch").textContent = matchCount;
  if (stats) {
    el("statTotalAccounts").textContent = stats.totalAccounts;
    el("statSignupsToday").textContent = stats.signupsToday;
  }

  const body = el("onlineUsersBody");
  body.innerHTML = "";
  el("onlineUsersEmpty").hidden = users.length > 0;
  for (const u of users) {
    const tr = document.createElement("tr");
    const statusText = STATUS_LABEL[u.status] ?? u.status;
    const pillClass = STATUS_PILL_CLASS[u.status] ?? "pill-menu";
    const teamLabel = u.teamSize ? ` ${u.teamSize}v${u.teamSize}` : "";
    tr.innerHTML = `<td>${escapeHtml(u.username)}</td><td><span class="pill ${pillClass}">${statusText}${teamLabel}</span></td><td></td>`;
    if (isAdmin && u.username !== ADMIN_USERNAME) {
      const kickBtn = document.createElement("button");
      kickBtn.type = "button";
      kickBtn.className = "danger";
      kickBtn.textContent = "강제 로그아웃";
      kickBtn.addEventListener("click", () => kickUser(u.username));
      tr.lastElementChild.appendChild(kickBtn);
    }
    body.appendChild(tr);
  }
}

// "2026-10-04 00:00" 같은 hour_key를 "10/04 00시"처럼 짧게 보여준다.
function formatHourLabel(hourKey) {
  const m = hourKey.match(/^(\d{4})-(\d{2})-(\d{2}) (\d{2}):00$/);
  if (!m) return hourKey;
  return `${m[2]}/${m[3]} ${m[4]}시`;
}

// ── 시간당 평균 동접자 — 꺾은선 그래프(사용자 요청 — "꺽은선그래프로") ────────────
const SVG_NS = "http://www.w3.org/2000/svg";
const HOURLY_CHART_W = 760;
const HOURLY_CHART_H = 170;
const HOURLY_PAD = { top: 16, right: 54, bottom: 24, left: 34 };

function svgEl(tag, attrs) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  return node;
}

// 눈금 간격을 "1/2/5/10의 10의 거듭제곱 배"로 골라 0/5/10처럼 깔끔한 숫자가 되게 한다 —
// 대략 4~5개 정도의 눈금이 나오도록 목표를 잡는다.
function niceStep(rawMax) {
  const target = rawMax / 4 || 1;
  const mag = Math.pow(10, Math.floor(Math.log10(target)));
  const norm = target / mag;
  const step = norm < 1.5 ? 1 : norm < 3 ? 2 : norm < 7 ? 5 : 10;
  return step * mag;
}

// x축에 시간 라벨을 전부 찍으면 겹치므로, 처음·마지막을 반드시 넣고 나머지는 균등하게
// maxLabels개만 고른다.
function pickLabelIndices(n, maxLabels) {
  if (n <= maxLabels) return [...Array(n).keys()];
  const idxs = new Set([0, n - 1]);
  for (let i = 1; i < maxLabels - 1; i++) {
    idxs.add(Math.round((i * (n - 1)) / (maxLabels - 1)));
  }
  return [...idxs].sort((a, b) => a - b);
}

function renderHourlyChart(hours) {
  const container = el("hourlyStats");
  container.innerHTML = "";
  if (hours.length === 0) {
    container.innerHTML = `<span class="empty">아직 쌓인 기록이 없습니다 — 1분마다 하나씩 쌓입니다.</span>`;
    return;
  }

  const n = hours.length;
  const rawMax = Math.max(1, ...hours.map((h) => h.average));
  const step = niceStep(rawMax);
  const tickCount = Math.max(1, Math.ceil(rawMax / step));
  const yMax = tickCount * step;
  const plotW = HOURLY_CHART_W - HOURLY_PAD.left - HOURLY_PAD.right;
  const plotH = HOURLY_CHART_H - HOURLY_PAD.top - HOURLY_PAD.bottom;
  const baseline = HOURLY_PAD.top + plotH;
  const xAt = (i) => HOURLY_PAD.left + (n === 1 ? plotW / 2 : (i / (n - 1)) * plotW);
  const yAt = (v) => HOURLY_PAD.top + plotH - (v / yMax) * plotH;

  const svg = svgEl("svg", {
    viewBox: `0 0 ${HOURLY_CHART_W} ${HOURLY_CHART_H}`,
    width: "100%",
    height: String(HOURLY_CHART_H),
    id: "hourlyChartSvg",
    preserveAspectRatio: "none",
  });

  // 가로 그리드 + y축 라벨(깔끔한 숫자) — 마크 스펙: 눈금선은 1px 실선, 눈에 덜 띄게.
  for (let t = 0; t <= tickCount; t++) {
    const v = t * step;
    const y = yAt(v);
    svg.appendChild(svgEl("line", {
      class: "hourlyGridLine", x1: HOURLY_PAD.left, x2: HOURLY_CHART_W - HOURLY_PAD.right, y1: y, y2: y,
    }));
    const label = svgEl("text", { class: "hourlyAxisLabel", x: HOURLY_PAD.left - 8, y: y + 3, "text-anchor": "end" });
    label.textContent = String(Math.round(v * 10) / 10);
    svg.appendChild(label);
  }

  // x축 시간 라벨
  for (const i of pickLabelIndices(n, 6)) {
    const label = svgEl("text", {
      class: "hourlyAxisLabel", x: String(xAt(i)), y: String(HOURLY_CHART_H - 6), "text-anchor": "middle",
    });
    label.textContent = formatHourLabel(hours[i].hourKey);
    svg.appendChild(label);
  }

  const points = hours.map((h, i) => [xAt(i), yAt(h.average)]);
  const linePath = points.map((p, i) => `${i === 0 ? "M" : "L"}${p[0]},${p[1]}`).join(" ");
  const areaPath = n === 1
    ? ""
    : `M${points[0][0]},${baseline} ${points.map((p) => `L${p[0]},${p[1]}`).join(" ")} L${points[n - 1][0]},${baseline} Z`;

  if (areaPath) svg.appendChild(svgEl("path", { class: "hourlyAreaFill", d: areaPath }));
  svg.appendChild(svgEl("path", { class: "hourlyLinePath", d: linePath }));

  // 마지막 점은 늘 보이는 직접 라벨(마크 스펙 — "Lines -> value at the end.") + 링으로
  // 선 위에서도 또렷하게 분리해 보인다.
  const [lastX, lastY] = points[n - 1];
  svg.appendChild(svgEl("circle", { class: "hourlyEndRing", cx: lastX, cy: lastY, r: 6 }));
  svg.appendChild(svgEl("circle", { class: "hourlyEndDot", cx: lastX, cy: lastY, r: 4 }));
  const endLabel = svgEl("text", {
    class: "hourlyEndLabel", x: String(Math.min(lastX + 8, HOURLY_CHART_W - 6)), y: String(lastY - 10), "text-anchor": "end",
  });
  endLabel.textContent = `${hours[n - 1].average}명`;
  svg.appendChild(endLabel);

  // 크로스헤어(호버 시 가장 가까운 시간으로 스냅) — 기본으로 포함해야 하는 인터랙션.
  const crosshairLine = svgEl("line", {
    class: "hourlyCrosshairLine", x1: "0", x2: "0", y1: String(HOURLY_PAD.top), y2: String(baseline), opacity: "0",
  });
  const crosshairDot = svgEl("circle", { class: "hourlyCrosshairDot", r: "5", cx: "0", cy: "0", opacity: "0" });
  svg.appendChild(crosshairLine);
  svg.appendChild(crosshairDot);

  const hit = svgEl("rect", {
    class: "hourlyHit", x: String(HOURLY_PAD.left), y: "0", width: String(plotW), height: String(HOURLY_CHART_H),
  });
  svg.appendChild(hit);
  container.appendChild(svg);

  const tooltip = document.createElement("div");
  tooltip.className = "hourlyTooltip";
  tooltip.hidden = true;
  container.appendChild(tooltip);

  function showAt(i) {
    const [x, y] = points[i];
    crosshairLine.setAttribute("x1", x);
    crosshairLine.setAttribute("x2", x);
    crosshairLine.setAttribute("opacity", "1");
    crosshairDot.setAttribute("cx", x);
    crosshairDot.setAttribute("cy", y);
    crosshairDot.setAttribute("opacity", "1");

    const rectBounds = svg.getBoundingClientRect();
    tooltip.style.left = `${(x / HOURLY_CHART_W) * rectBounds.width}px`;
    tooltip.style.top = `${(y / HOURLY_CHART_H) * rectBounds.height - 10}px`;
    // 값(평균)이 Strong, 시간/샘플 수는 보조 정보 — 툴팁에선 값을 먼저 본다.
    tooltip.innerHTML = "";
    const strong = document.createElement("strong");
    strong.textContent = `${hours[i].average}명`;
    const meta = document.createElement("span");
    meta.className = "hourlyTooltipMeta";
    meta.textContent = `${formatHourLabel(hours[i].hourKey)} · 샘플 ${hours[i].sampleCount}회`;
    tooltip.appendChild(strong);
    tooltip.appendChild(meta);
    tooltip.hidden = false;
  }

  function hideCrosshair() {
    crosshairLine.setAttribute("opacity", "0");
    crosshairDot.setAttribute("opacity", "0");
    tooltip.hidden = true;
  }

  hit.addEventListener("pointermove", (e) => {
    const rectBounds = svg.getBoundingClientRect();
    const relX = ((e.clientX - rectBounds.left) / rectBounds.width) * HOURLY_CHART_W;
    const idx = n === 1 ? 0 : Math.round(((relX - HOURLY_PAD.left) / plotW) * (n - 1));
    showAt(Math.min(n - 1, Math.max(0, idx)));
  });
  hit.addEventListener("pointerleave", hideCrosshair);
}

async function refreshOnlineUsers() {
  try {
    const [online, stats] = await Promise.all([
      request("/api/admin/online-users"),
      request("/api/admin/stats"),
    ]);
    renderOnlineUsers(online, stats);
  } catch (err) {
    console.error("접속자 현황 갱신 실패:", err);
    return; // 다음 주기에 다시 시도
  }
  // 차트 렌더링은 따로 try로 감싼다 — 여기서 버그가 나도 위 숫자/목록 갱신은
  // 계속되게 한다(실제로 겪은 문제: 차트 쪽 예외가 조용히 삼켜져서 전체가 안
  // 갱신되는 것처럼 보였다).
  try {
    const { hours } = await request("/api/admin/online-history");
    renderHourlyChart(hours);
  } catch (err) {
    console.error("시간당 평균 동접자 차트 갱신 실패:", err);
  }
}

// ── 전체 공지 ────────────────────────────────────────────────────────
function renderCurrentAnnouncement(announcement) {
  const box = el("currentAnnouncement");
  if (!announcement) {
    box.innerHTML = `<span class="empty">현재 등록된 공지가 없습니다.</span>`;
    return;
  }
  box.innerHTML = `${escapeHtml(announcement.message)}<span class="meta">${escapeHtml(announcement.createdBy)} · ${new Date(announcement.createdAt).toLocaleString("ko-KR")}</span>`;
}

function renderAnnouncementHistory(list) {
  const ul = el("announcementHistory");
  ul.innerHTML = "";
  for (const a of list) {
    const li = document.createElement("li");
    li.innerHTML = `${escapeHtml(a.message)}<span class="meta">${a.active ? "🟢 현재 공지 · " : ""}${escapeHtml(a.createdBy)} · ${new Date(a.createdAt).toLocaleString("ko-KR")}</span>`;
    ul.appendChild(li);
  }
}

async function refreshAnnouncements() {
  try {
    const [{ announcement }, { announcements }] = await Promise.all([
      request("/api/announcement"),
      request("/api/admin/announcements"),
    ]);
    renderCurrentAnnouncement(announcement);
    renderAnnouncementHistory(announcements);
  } catch (err) {
    console.error("공지 갱신 실패:", err);
  }
}

function setAnnouncementActionStatus(text, kind) {
  const p = el("announcementActionStatus");
  p.textContent = text;
  p.className = `status ${kind ?? ""}`;
}

el("announcementSubmitButton").addEventListener("click", async () => {
  const input = el("announcementInput");
  try {
    await request("/api/admin/announcement", { method: "POST", body: { message: input.value } });
    input.value = "";
    setAnnouncementActionStatus("공지를 등록했습니다.", "ok");
    refreshAnnouncements();
  } catch (err) {
    setAnnouncementActionStatus(err.message, "error");
  }
});

el("announcementClearButton").addEventListener("click", async () => {
  try {
    await request("/api/admin/announcement/clear", { method: "POST" });
    setAnnouncementActionStatus("현재 공지를 해제했습니다.", "ok");
    refreshAnnouncements();
  } catch (err) {
    setAnnouncementActionStatus(err.message, "error");
  }
});

// ── 강제 로그아웃 ────────────────────────────────────────────────────
function setKickActionStatus(text, kind) {
  const p = el("kickActionStatus");
  p.textContent = text;
  p.className = `status ${kind ?? ""}`;
}

async function kickUser(username) {
  if (username === ADMIN_USERNAME) {
    setKickActionStatus("관리자 계정은 강제 로그아웃할 수 없습니다.", "error");
    return;
  }
  try {
    await request("/api/admin/kick", { method: "POST", body: { username } });
    setKickActionStatus(`${username} 계정을 강제 로그아웃했습니다.`, "ok");
    refreshOnlineUsers();
  } catch (err) {
    setKickActionStatus(err.message, "error");
  }
}

el("kickButton").addEventListener("click", () => {
  const username = el("kickUsernameInput").value.trim();
  if (!username) return;
  kickUser(username);
  el("kickUsernameInput").value = "";
});

// ── 임시 비밀번호(0. 설계/24. 계정 관리.md) ─────────────────────────────────
// 두 번 눌러야 만든다 — 한 번 만들면 그 사람의 비밀번호가 바로 바뀌어 되돌릴 수 없다.
let resetPasswordArmed = { username: "", at: 0 };

function setResetPasswordStatus(text, kind) {
  const p = el("resetPasswordStatus");
  p.textContent = text;
  p.className = `status ${kind ?? ""}`;
}

el("resetPasswordButton").addEventListener("click", async () => {
  const username = el("resetPasswordUsernameInput").value.trim();
  el("resetPasswordResult").hidden = true;
  if (!username) return;
  if (username === ADMIN_USERNAME) {
    setResetPasswordStatus("관리자 계정의 비밀번호는 여기서 바꿀 수 없습니다.", "error");
    return;
  }
  if (resetPasswordArmed.username !== username || Date.now() - resetPasswordArmed.at > 5000) {
    resetPasswordArmed = { username, at: Date.now() };
    setResetPasswordStatus(`${username} 계정의 비밀번호를 바꿉니다. 맞으면 5초 안에 한 번 더 누르세요.`, "");
    return;
  }
  resetPasswordArmed = { username: "", at: 0 };
  try {
    const res = await request("/api/admin/reset-password", { method: "POST", body: { username } });
    el("resetPasswordValue").textContent = res.password;
    el("resetPasswordResult").hidden = false;
    setResetPasswordStatus(`${res.username} 계정에 임시 비밀번호를 만들고 모든 로그인을 끊었습니다.`, "ok");
    refreshOnlineUsers();
  } catch (err) {
    setResetPasswordStatus(err.message, "error");
  }
});

// 2단계 인증 끄기 — 등록한 이메일을 잃은 사람용. 이것도 두 번 눌러야 한다.
let resetTwoFactorArmed = { username: "", at: 0 };
el("resetTwoFactorButton").addEventListener("click", async () => {
  const username = el("resetPasswordUsernameInput").value.trim();
  el("resetPasswordResult").hidden = true;
  if (!username) return;
  if (resetTwoFactorArmed.username !== username || Date.now() - resetTwoFactorArmed.at > 5000) {
    resetTwoFactorArmed = { username, at: Date.now() };
    setResetPasswordStatus(`${username} 계정의 2단계 인증을 끕니다. 맞으면 5초 안에 한 번 더 누르세요.`, "");
    return;
  }
  resetTwoFactorArmed = { username: "", at: 0 };
  try {
    const res = await request("/api/admin/two-factor-off", { method: "POST", body: { username } });
    setResetPasswordStatus(res.wasOn ? `${res.username} 계정의 2단계 인증을 껐습니다.` : `${res.username} 계정은 2단계 인증을 켜 두지 않았습니다.`, "ok");
  } catch (err) {
    setResetPasswordStatus(err.message, "error");
  }
});

el("resetPasswordCopy").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(el("resetPasswordValue").textContent);
    setResetPasswordStatus("임시 비밀번호를 복사했습니다.", "ok");
  } catch {
    setResetPasswordStatus("복사하지 못했습니다. 직접 골라 복사해 주세요.", "error");
  }
});

// ── 플레이어 차단(기간제, 사용자 요청) ──────────────────────────────────
// 강제 로그아웃과 달리 끊은 뒤 지정한 기간(분/시간/일을 골라 "원하는 기간") 동안
// 로그인 자체를 막는다 — 실제 판단은 서버(3. 서버/admin.py의 active_ban)가 한다.
function setBanActionStatus(text, kind) {
  const p = el("banActionStatus");
  p.textContent = text;
  p.className = `status ${kind ?? ""}`;
}

function formatRemaining(ms) {
  if (ms <= 0) return "곧 해제";
  const totalMin = Math.ceil(ms / 60000);
  const days = Math.floor(totalMin / 1440);
  const hours = Math.floor((totalMin % 1440) / 60);
  const mins = totalMin % 60;
  const parts = [];
  if (days) parts.push(`${days}일`);
  if (hours) parts.push(`${hours}시간`);
  if (mins || parts.length === 0) parts.push(`${mins}분`);
  return `${parts.join(" ")} 후 해제`;
}

function renderBanList(bans) {
  const ul = el("banList");
  ul.innerHTML = "";
  el("banListEmpty").hidden = bans.length > 0;
  for (const b of bans) {
    const li = document.createElement("li");
    const info = document.createElement("div");
    info.className = "banInfo";
    const remaining = formatRemaining(b.untilMs - Date.now());
    const reasonPart = b.reason ? ` · 사유: ${escapeHtml(b.reason)}` : "";
    info.innerHTML = `<strong>${escapeHtml(b.username)}</strong><span class="meta">${remaining} · ${new Date(b.untilMs).toLocaleString("ko-KR")}까지${reasonPart} · ${escapeHtml(b.bannedBy)}</span>`;
    li.appendChild(info);
    const unbanBtn = document.createElement("button");
    unbanBtn.type = "button";
    unbanBtn.className = "secondary";
    unbanBtn.textContent = "해제";
    unbanBtn.addEventListener("click", () => unbanUser(b.username));
    li.appendChild(unbanBtn);
    ul.appendChild(li);
  }
}

async function refreshBans() {
  try {
    const { bans } = await request("/api/admin/bans");
    renderBanList(bans);
  } catch (err) {
    console.error("차단 목록 갱신 실패:", err);
  }
}

async function unbanUser(username) {
  try {
    await request("/api/admin/unban", { method: "POST", body: { username } });
    setBanActionStatus(`${username} 계정의 차단을 해제했습니다.`, "ok");
    refreshBans();
  } catch (err) {
    setBanActionStatus(err.message, "error");
  }
}

el("banButton").addEventListener("click", async () => {
  const username = el("banUsernameInput").value.trim();
  const duration = Number(el("banDurationInput").value);
  const unitMinutes = Number(el("banUnitSelect").value);
  const reason = el("banReasonInput").value.trim();
  if (!username) {
    setBanActionStatus("아이디를 입력해 주세요.", "error");
    return;
  }
  if (username === ADMIN_USERNAME) {
    setBanActionStatus("관리자 계정은 차단할 수 없습니다.", "error");
    return;
  }
  if (!Number.isFinite(duration) || duration <= 0) {
    setBanActionStatus("기간을 올바르게 입력해 주세요.", "error");
    return;
  }
  try {
    await request("/api/admin/ban", {
      method: "POST",
      body: { username, durationMinutes: duration * unitMinutes, reason },
    });
    setBanActionStatus(`${username} 계정을 차단했습니다.`, "ok");
    el("banUsernameInput").value = "";
    el("banReasonInput").value = "";
    refreshBans();
    refreshOnlineUsers();
  } catch (err) {
    setBanActionStatus(err.message, "error");
  }
});

// ── 랭크 포인트 조정(관리자 전용, 사용자 요청 — "다른 사람의 티어도 오르락 내리락
// 하게 할 수 있게") ────────────────────────────────────────────────────────
// 원래는 관리자(wkjwjn) 자신만 대상이었는데(새 랭크 배지를 매치 없이 미리 보기용) —
// 지금도 아이디 칸에 wkjwjn을 넣으면 그대로 그 용도로 쓸 수 있다. 서버
// (3. 서버/server.py의 handle_admin_rank_set/_lookup)가 대상 계정을 body의 username으로
// 받아 그 계정의 프로필을 바꾼다.
function setRankAdjustStatus(text, kind) {
  const p = el("rankAdjustStatus");
  p.textContent = text;
  p.className = `status ${kind ?? ""}`;
}

function renderRankAdjustCurrent(rankPoints) {
  const info = getRankInfo(rankPoints);
  el("rankAdjustCurrent").textContent = `${rankPoints} (${info.label})`;
  el("rankAdjustInput").value = rankPoints;
}

function targetUsername(inputEl, statusSetter) {
  const username = inputEl.value.trim();
  if (!username) {
    statusSetter("아이디를 입력해 주세요.", "error");
    return null;
  }
  return username;
}

async function lookupRank() {
  const username = targetUsername(el("rankAdjustUsernameInput"), setRankAdjustStatus);
  if (!username) return;
  try {
    const result = await request("/api/admin/rank-lookup", { method: "POST", body: { username } });
    renderRankAdjustCurrent(result.rankPoints);
    setRankAdjustStatus(`${username} 계정의 현재 랭크 포인트를 불러왔습니다.`, "ok");
  } catch (err) {
    setRankAdjustStatus(err.message, "error");
  }
}

// rankPoints는 숫자 또는 숫자 문자열 — 랭크 포인트는 100자리까지라(0. 설계/4. 랭크 시스템.md "랭크 포인트 상한") 16자리가 넘는
// 값은 브라우저 숫자로 바꾸면 끝자리를 잃는다. 입력칸의 글자를 그대로 보낸다(서버는 둘 다 정수로 읽는다).
async function setRankPoints(rankPoints) {
  const username = targetUsername(el("rankAdjustUsernameInput"), setRankAdjustStatus);
  if (!username) return;
  const ok = typeof rankPoints === "string" ? /^[0-9]+$/.test(rankPoints) : Number.isInteger(rankPoints) && rankPoints >= 0;
  if (!ok) {
    setRankAdjustStatus("0 이상의 정수를 입력해 주세요.", "error");
    return;
  }
  try {
    const result = await request("/api/admin/rank-adjust", { method: "POST", body: { username, rankPoints } });
    renderRankAdjustCurrent(result.rankPoints);
    setRankAdjustStatus(`${username} 계정의 랭크 포인트를 ${result.rankPoints}로 설정했습니다 — 게임 탭을 새로고침하면 반영됩니다.`, "ok");
  } catch (err) {
    setRankAdjustStatus(err.message, "error");
  }
}

// 랭크마다 바로 그 등급(1단계, 프로는 단계 없음)으로 뛰어넘는 버튼 — RANK_TIERS/
// RANK_COLORS를 그대로 써서 게임의 랭크 표가 바뀌면 이 버튼들도 자동으로 따라간다.
function buildRankJumpButtons() {
  const container = el("rankJumpButtons");
  container.innerHTML = "";
  const representative = RANK_TIERS.filter((tier) => tier.division === 1 || tier.division === null);
  for (const tier of representative) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.textContent = tier.division ? `${tier.rank} ${tier.division}` : tier.rank;
    const color = RANK_COLORS[tier.rank];
    if (color) {
      btn.style.borderColor = color;
      btn.style.color = color;
    }
    btn.addEventListener("click", () => setRankPoints(tier.min));
    container.appendChild(btn);
  }
}

el("rankAdjustLookupButton").addEventListener("click", lookupRank);
el("rankAdjustButton").addEventListener("click", () => {
  setRankPoints(el("rankAdjustInput").value.trim());
});

buildRankJumpButtons();

// ── 신뢰도 조정(관리자 전용, 사용자 요청 — "관리자 페이지에서 신뢰도 조정할 수 있게") ──────
// 0. 설계/8. 신뢰도.md "관리자 조정". 값을 **바꾼다**(더하기가 아니다). "100으로 초기화"는 이탈
// 기록·연속 완주까지 0으로 — 처음 상태 그대로. 접속 중인 계정에도 20초 안에 반영된다(서버의
// trustRev, src/main.js의 하트비트). 기준치는 게임과 같은 src/trust.js에서 읽는다.
function setTrustAdjustStatus(text, kind) {
  const p = el("trustAdjustStatus");
  p.textContent = text;
  p.className = `status ${kind ?? ""}`;
}

const TRUST_LOCK_LABELS = { none: "양호", ranked: "랭크전 잠김", team: "단체전까지 잠김" };

function renderTrustAdjustCurrent(r) {
  el("trustAdjustCurrent").textContent =
    `${r.trust} (${TRUST_LOCK_LABELS[trustLockLevel(r.trust)]}) · 이탈 기록 ${r.trustLeaveCount} · 연속 완주 ${r.trustCleanStreak}`;
  el("trustAdjustInput").value = r.trust;
}

async function lookupTrust() {
  const username = targetUsername(el("trustAdjustUsernameInput"), setTrustAdjustStatus);
  if (!username) return;
  try {
    renderTrustAdjustCurrent(await request("/api/admin/trust-lookup", { method: "POST", body: { username } }));
    setTrustAdjustStatus(`${username} 계정의 신뢰도를 불러왔습니다.`, "ok");
  } catch (err) {
    setTrustAdjustStatus(err.message, "error");
  }
}

async function setTrust(body) {
  const username = targetUsername(el("trustAdjustUsernameInput"), setTrustAdjustStatus);
  if (!username) return;
  if (!body.reset && !(Number.isFinite(body.trust) && body.trust >= 0 && body.trust <= TRUST_MAX)) {
    setTrustAdjustStatus(`0~${TRUST_MAX} 사이의 숫자를 입력해 주세요.`, "error");
    return;
  }
  try {
    const result = await request("/api/admin/set-trust", { method: "POST", body: { username, ...body } });
    renderTrustAdjustCurrent(result);
    setTrustAdjustStatus(
      `${username} 계정의 신뢰도를 바꿨습니다: ${result.before} → ${result.trust}${body.reset ? " (이탈 기록·연속 완주도 0)" : ""} — 접속 중이면 20초 안에 게임에도 반영됩니다.`,
      "ok",
    );
  } catch (err) {
    setTrustAdjustStatus(err.message, "error");
  }
}

// 기준치 바로 위·아래로 뛰는 버튼 — 잠김/풀림을 시험하기 좋게.
function buildTrustJumpButtons() {
  const container = el("trustJumpButtons");
  container.innerHTML = "";
  const jumps = [
    { value: TRUST_MAX, label: `${TRUST_MAX} · 최고`, color: "#7ee0a1" },
    { value: TRUST_RANKED_MIN + 1, label: `${TRUST_RANKED_MIN + 1} · 랭크전 가능`, color: "#5eead4" },
    { value: TRUST_RANKED_MIN, label: `${TRUST_RANKED_MIN} · 랭크전 잠김`, color: "#ffd166" },
    { value: TRUST_TEAM_MIN + 1, label: `${TRUST_TEAM_MIN + 1} · 단체전 가능`, color: "#ffb86b" },
    { value: TRUST_TEAM_MIN, label: `${TRUST_TEAM_MIN} · 단체전 잠김`, color: "#ff7a7a" },
    { value: 0, label: "0", color: "#e28080" },
  ];
  for (const jump of jumps) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.textContent = jump.label;
    btn.style.borderColor = jump.color;
    btn.style.color = jump.color;
    btn.addEventListener("click", () => setTrust({ trust: jump.value }));
    container.appendChild(btn);
  }
}

el("trustAdjustLookupButton").addEventListener("click", lookupTrust);
el("trustAdjustButton").addEventListener("click", () => {
  const raw = el("trustAdjustInput").value.trim();
  setTrust({ trust: raw === "" ? NaN : Number(raw) }); // 빈칸이 0으로 읽혀 신뢰도가 0이 되면 안 된다
});
el("trustResetButton").addEventListener("click", () => setTrust({ reset: true }));
buildTrustJumpButtons();

// ── 시즌 종료(테스트, 관리자 전용 — 사용자 확정 "관리자 계정인 wkjwjn 관리자 페이지에
// 시즌 종료라는 걸 만들어서 관리자 계정만 시즌이 종료되게. 단, 다른 계정은 타격을 받지
// 않고, 테스트용이다") — 서버(handle_admin_end_season_test)가 require_admin()으로 확인한
// 이 계정 하나의 포인트에만 시즌 리셋(브론즈 1)을 적용한다. 시즌 번호·다른 계정과는 무관해 아이디
// 입력 칸도 없다.
function setEndSeasonStatus(text, kind) {
  const p = el("endSeasonStatus");
  p.textContent = text;
  p.className = `status ${kind ?? ""}`;
}

el("endSeasonButton").addEventListener("click", async () => {
  try {
    const result = await request("/api/admin/end-season-test", { method: "POST" });
    const before = getRankInfo(result.before).label;
    const after = getRankInfo(result.after).label;
    setEndSeasonStatus(
      `${before} (${result.before}) → ${after} (${result.after})로 시즌 리셋했습니다 — 게임 탭을 새로고침하면 반영됩니다.`,
      "ok",
    );
    if (el("rankAdjustUsernameInput").value.trim() === ADMIN_USERNAME) {
      renderRankAdjustCurrent(result.after);
    }
  } catch (err) {
    setEndSeasonStatus(err.message, "error");
  }
});

// 보석·코인 수량 입력 — 보유 한도가 30자리라(0. 설계/7. 경제 시스템.md "보유 한도") 16자리를
// 넘는 수도 넣을 수 있다. 그런 수는 JS 숫자로 바꾸는 순간 끝자리가 틀어지므로 숫자 문자열
// 그대로 보낸다 — 서버(3. 서버/currency.py의 parse_amount)가 둘 다 정수로 읽는다. 1 이상의
// 정수가 아니면 null.
function currencyAmount(raw) {
  const digits = String(raw).trim().replace(/^0+(?=[0-9])/, "");
  if (!/^[0-9]+$/.test(digits) || digits === "0") return null;
  return digits.length <= 15 ? Number(digits) : digits;
}

// ── 보석 지급(관리자 전용, 사용자 요청 — "원하는 계정에 보석 줄 수 있고") ──────────
// 설정이 아니라 지급(누적)이다 — 서버(handle_admin_give_gems)가 현재 보유량에 더한다.
function setGiveGemsStatus(text, kind) {
  const p = el("giveGemsStatus");
  p.textContent = text;
  p.className = `status ${kind ?? ""}`;
}

el("giveGemsButton").addEventListener("click", async () => {
  const username = targetUsername(el("giveGemsUsernameInput"), setGiveGemsStatus);
  if (!username) return;
  const amount = currencyAmount(el("giveGemsAmountInput").value);
  if (amount === null) {
    setGiveGemsStatus("1 이상의 정수를 입력해 주세요.", "error");
    return;
  }
  try {
    const result = await request("/api/admin/give-gems", { method: "POST", body: { username, amount } });
    setGiveGemsStatus(`${username} 계정에 보석 ${amount}개를 지급했습니다 — 접속 중이면 몇 초 안에, 아니면 다음 접속 때 들어갑니다.`, "ok");
    el("giveGemsAmountInput").value = "";
  } catch (err) {
    setGiveGemsStatus(err.message, "error");
  }
});

// 보석 제거(사용자 요청 — "보석 제거도 가능하게") — 같은 카드의 아이디/수량 입력을
// 그대로 쓰고, 서버(handle_admin_take_gems)가 0 아래로는 안 내려가게 뺀다.
el("takeGemsButton").addEventListener("click", async () => {
  const username = targetUsername(el("giveGemsUsernameInput"), setGiveGemsStatus);
  if (!username) return;
  const amount = currencyAmount(el("giveGemsAmountInput").value);
  if (amount === null) {
    setGiveGemsStatus("1 이상의 정수를 입력해 주세요.", "error");
    return;
  }
  try {
    const result = await request("/api/admin/take-gems", { method: "POST", body: { username, amount } });
    setGiveGemsStatus(`${username} 계정에서 보석 ${amount}개를 제거했습니다(0 아래로는 안 내려감) — 접속 중이면 몇 초 안에, 아니면 다음 접속 때 빠집니다.`, "ok");
    el("giveGemsAmountInput").value = "";
  } catch (err) {
    setGiveGemsStatus(err.message, "error");
  }
});

// ── 코인 지급(관리자 전용, 사용자 요청 — "코인이랑 레벨도 관리자 페이지에서 줄 수
// 있게") — 보석 지급과 완전히 같은 패턴이다(서버의 handle_admin_give_coins가 현재
// 보유량에 더한다).
function setGiveCoinsStatus(text, kind) {
  const p = el("giveCoinsStatus");
  p.textContent = text;
  p.className = `status ${kind ?? ""}`;
}

el("giveCoinsButton").addEventListener("click", async () => {
  const username = targetUsername(el("giveCoinsUsernameInput"), setGiveCoinsStatus);
  if (!username) return;
  const amount = currencyAmount(el("giveCoinsAmountInput").value);
  if (amount === null) {
    setGiveCoinsStatus("1 이상의 정수를 입력해 주세요.", "error");
    return;
  }
  try {
    const result = await request("/api/admin/give-coins", { method: "POST", body: { username, amount } });
    setGiveCoinsStatus(`${username} 계정에 코인 ${amount}개를 지급했습니다 — 접속 중이면 몇 초 안에, 아니면 다음 접속 때 들어갑니다.`, "ok");
    el("giveCoinsAmountInput").value = "";
  } catch (err) {
    setGiveCoinsStatus(err.message, "error");
  }
});

// ── 레벨 지급(관리자 전용, 사용자 요청 — "코인이랑 레벨도 관리자 페이지에서 줄 수
// 있게") — 보석/코인 지급과 같은 패턴으로, 현재 레벨에 그대로 더한다(경험치는 손대지
// 않는다, 서버의 handle_admin_give_levels 참고).
function setGiveLevelsStatus(text, kind) {
  const p = el("giveLevelsStatus");
  p.textContent = text;
  p.className = `status ${kind ?? ""}`;
}

// 지급 · 차감(사용자 요청 — "레벨 관리자 페이지에서 깍을수도 있게") — 서버는 지급 · 차감 누계만 올리고, 대상의 게임이 그 차이만큼
// 레벨을 고친다(연승 지급과 같은 방식 — 레벨은 게임이 저장마다 덮어쓰는 값이라 서버가 직접 바꾸면 접속 중인 사람에게 지워진다).
async function adjustLevels(take) {
  const username = targetUsername(el("giveLevelsUsernameInput"), setGiveLevelsStatus);
  if (!username) return;
  const amount = Number(el("giveLevelsAmountInput").value);
  if (!Number.isInteger(amount) || amount <= 0) {
    setGiveLevelsStatus("1 이상의 정수를 입력해 주세요.", "error");
    return;
  }
  if (take && !window.confirm(`${username} 계정의 레벨을 ${amount.toLocaleString()}만큼 깎습니다. 계속할까요?`)) return;
  try {
    await request(take ? "/api/admin/take-levels" : "/api/admin/give-levels", { method: "POST", body: { username, amount } });
    setGiveLevelsStatus(
      `${username} 계정의 레벨을 ${amount.toLocaleString()}만큼 ${take ? "깎았습니다(1 아래로는 안 내려감)" : "올렸습니다"} — 접속 중이면 몇 초 안에, 아니면 다음 접속 때 들어갑니다.`,
      "ok",
    );
    el("giveLevelsAmountInput").value = "";
  } catch (err) {
    setGiveLevelsStatus(err.message, "error");
  }
}
el("giveLevelsButton").addEventListener("click", () => adjustLevels(false));
el("takeLevelsButton").addEventListener("click", () => adjustLevels(true));

// ── 패스 토큰 지급(관리자 전용, 사용자 요청 — "관리자 페이지에서 토큰 줄수 있음") — 서버는 지급 누계만
// 올리고, 대상의 게임 클라이언트가 그 차이만큼 패스에 더한다(서버의 handle_admin_give_pass_tokens 참고).
function setGivePassTokensStatus(text, kind) {
  const p = el("givePassTokensStatus");
  p.textContent = text;
  p.className = `status ${kind ?? ""}`;
}

el("givePassTokensButton").addEventListener("click", async () => {
  const username = targetUsername(el("givePassTokensUsernameInput"), setGivePassTokensStatus);
  if (!username) return;
  const amount = Number(el("givePassTokensAmountInput").value);
  if (!Number.isInteger(amount) || amount <= 0) {
    setGivePassTokensStatus("1 이상의 정수를 입력해 주세요.", "error");
    return;
  }
  try {
    await request("/api/admin/give-pass-tokens", { method: "POST", body: { username, amount } });
    setGivePassTokensStatus(`${username} 계정에 패스 토큰 ${amount}개를 지급했습니다.`, "ok");
    el("givePassTokensAmountInput").value = "";
  } catch (err) {
    setGivePassTokensStatus(err.message, "error");
  }
});

// ── 스킨 뽑기 지급(관리자 전용) — 얼리액세스 티켓 지급 자리를 이었다(얼리액세스는 사용자 요청으로 없어졌다). 패스 토큰과 같다.
function setGiveDrawsStatus(text, kind) {
  const p = el("giveDrawsStatus");
  p.textContent = text;
  p.className = `status ${kind ?? ""}`;
}

el("giveDrawsButton").addEventListener("click", async () => {
  const username = targetUsername(el("giveDrawsUsernameInput"), setGiveDrawsStatus);
  if (!username) return;
  const amount = Number(el("giveDrawsAmountInput").value);
  if (!Number.isInteger(amount) || amount <= 0) {
    setGiveDrawsStatus("1 이상의 정수를 입력해 주세요.", "error");
    return;
  }
  try {
    await request("/api/admin/give-draws", { method: "POST", body: { username, amount } });
    setGiveDrawsStatus(`${username} 계정에 스킨 뽑기 ${amount}개를 지급했습니다.`, "ok");
    el("giveDrawsAmountInput").value = "";
  } catch (err) {
    setGiveDrawsStatus(err.message, "error");
  }
});

// ── 연승 지급(관리자 전용, 사용자 요청 — "연승은 관리자 페이지에서도 줄 수 있게") — 지금 연승에 더한다. 스킨 뽑기와 같은
// 지급 누계 방식이라 접속 중인 게임이 몇 초 안에 받아 넣는다(최고 연승도 함께 오른다).
function setGiveWinStreakStatus(text, kind) {
  const p = el("giveWinStreakStatus");
  p.textContent = text;
  p.className = `status ${kind ?? ""}`;
}

el("giveWinStreakButton").addEventListener("click", async () => {
  const username = targetUsername(el("giveWinStreakUsernameInput"), setGiveWinStreakStatus);
  if (!username) return;
  const amount = Number(el("giveWinStreakAmountInput").value);
  if (!Number.isInteger(amount) || amount <= 0) {
    setGiveWinStreakStatus("1 이상의 정수를 입력해 주세요.", "error");
    return;
  }
  try {
    await request("/api/admin/give-win-streak", { method: "POST", body: { username, amount } });
    setGiveWinStreakStatus(`${username} 계정에 ${amount.toLocaleString()}연승을 더했습니다.`, "ok");
    el("giveWinStreakAmountInput").value = "";
  } catch (err) {
    setGiveWinStreakStatus(err.message, "error");
  }
});

// ── 멤버십 지급 · 해제(관리자 전용, 사용자 요청 — "관리자 페이지에서 멤버십을 줄수 있다", 0. 설계/26. 멤버십.md "관리자 지급") ──
// 서버(handle_admin_membership)가 한 트랜잭션에서 바꾸고 지금 상태를 돌려준다. 해제는 실수 방지로 두 번 눌러야 한다(4초 안에).
const MEMBERSHIP_TIER_NAME = { premium: "프리미엄", pro: "프로" };
const MEMBERSHIP_TIER_OBJ = { premium: "프리미엄을", pro: "프로를" }; // 받침에 맞춘 조사
const MEMBERSHIP_TIER_SUBJ = { premium: "프리미엄이", pro: "프로가" };

function setGiveMembershipStatus(text, kind) {
  const p = el("giveMembershipStatus");
  p.textContent = text;
  p.className = `status ${kind ?? ""}`;
}

function membershipUntilText(until, now) {
  if (!(until > now)) return null;
  const d = new Date(until);
  const left = Math.ceil((until - now) / 86400000);
  return `${d.getFullYear()}. ${d.getMonth() + 1}. ${d.getDate()}. ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}까지(${left}일 남음)`;
}

function renderMembershipCurrent(result) {
  const parts = [];
  for (const tier of ["pro", "premium"]) {
    const text = membershipUntilText(result[`${tier}Until`], result.now);
    if (text) parts.push(`${MEMBERSHIP_TIER_NAME[tier]} ${text}`);
  }
  el("giveMembershipCurrent").textContent = parts.length
    ? `${result.username} — ${parts.join(" · ")}${result.tier ? ` · 지금 적용: ${MEMBERSHIP_TIER_NAME[result.tier]}` : ""}`
    : `${result.username} — 없음`;
}

async function membershipRequest(action, body) {
  const username = targetUsername(el("giveMembershipUsernameInput"), setGiveMembershipStatus);
  if (!username) return null;
  const result = await request(`/api/admin/membership/${action}`, { method: "POST", body: { username, ...body } });
  renderMembershipCurrent(result);
  return result;
}

el("giveMembershipLookupButton").addEventListener("click", async () => {
  try {
    const result = await membershipRequest("lookup", {});
    if (result) setGiveMembershipStatus(`${result.username} 계정의 멤버십을 불러왔습니다.`, "ok");
  } catch (err) {
    setGiveMembershipStatus(err.message, "error");
  }
});
el("giveMembershipUsernameInput").addEventListener("keydown", (e) => {
  if (e.key === "Enter") el("giveMembershipLookupButton").click();
});
el("giveMembershipUsernameInput").addEventListener("input", () => {
  el("giveMembershipCurrent").textContent = "-";
});

el("giveMembershipButton").addEventListener("click", async () => {
  const tier = el("giveMembershipTierSelect").value;
  const days = Number(el("giveMembershipDaysInput").value);
  if (!Number.isInteger(days) || days < 1 || days > 3650) {
    setGiveMembershipStatus("일 수는 1~3650 사이의 정수로 입력해 주세요.", "error");
    return;
  }
  try {
    const result = await membershipRequest("give", { tier, days });
    if (!result) return;
    setGiveMembershipStatus(
      `${result.username} 계정에 ${MEMBERSHIP_TIER_NAME[tier]} ${days}일을 지급했습니다${result.dailyGems ? " — 오늘 몫 보석도 함께 들어갑니다" : ""}.`,
      "ok",
    );
  } catch (err) {
    setGiveMembershipStatus(err.message, "error");
  }
});

let revokeMembershipArmed = null; // { username, tier, timer } — 4초 안에 같은 대상으로 한 번 더 누르면 해제
el("revokeMembershipButton").addEventListener("click", async () => {
  const username = targetUsername(el("giveMembershipUsernameInput"), setGiveMembershipStatus);
  if (!username) return;
  const tier = el("giveMembershipTierSelect").value;
  const btn = el("revokeMembershipButton");
  if (!revokeMembershipArmed || revokeMembershipArmed.username !== username || revokeMembershipArmed.tier !== tier) {
    clearTimeout(revokeMembershipArmed?.timer);
    revokeMembershipArmed = {
      username,
      tier,
      timer: setTimeout(() => {
        revokeMembershipArmed = null;
        btn.textContent = "해제";
      }, 4000),
    };
    btn.textContent = "한 번 더 눌러 해제";
    setGiveMembershipStatus(`${username} 계정의 ${MEMBERSHIP_TIER_OBJ[tier]} 지금 끝냅니다 — 4초 안에 한 번 더 누르세요.`, "");
    return;
  }
  clearTimeout(revokeMembershipArmed.timer);
  revokeMembershipArmed = null;
  btn.textContent = "해제";
  try {
    const result = await membershipRequest("revoke", { tier });
    if (!result) return;
    setGiveMembershipStatus(
      result.wasOn
        ? `${result.username} 계정의 ${MEMBERSHIP_TIER_OBJ[tier]} 해제했습니다(이미 준 보석은 그대로).`
        : `${result.username} 계정은 ${MEMBERSHIP_TIER_SUBJ[tier]} 켜져 있지 않았습니다.`,
      "ok",
    );
  } catch (err) {
    setGiveMembershipStatus(err.message, "error");
  }
});

// ── 룰렛 결과 고르기(관리자 전용, 사용자 요청 — "관리자 계정은 관리자 페이지에서 원하는것만 나오게 고를수
// 있어") — 추첨은 게임 클라이언트가 하므로 고른 칸을 관리자 프로필에 저장해 둔다(서버의
// handle_admin_set_roulette_filter). 체크 중인 칸을 지우지 않게 폴링하지 않고 들어올 때 한 번만 읽는다.
const rouletteSlotBoxes = [...document.querySelectorAll("[data-roulette-slot]")];
const rouletteRarityBoxes = [...document.querySelectorAll("[data-roulette-rarity]")];

function setRouletteFilterStatus(text, kind) {
  const p = el("rouletteFilterStatus");
  p.textContent = text;
  p.className = `status ${kind ?? ""}`;
}

function showRouletteFilter({ slots, rarities }) {
  for (const box of rouletteSlotBoxes) box.checked = slots.includes(box.dataset.rouletteSlot);
  for (const box of rouletteRarityBoxes) box.checked = rarities.includes(box.dataset.rouletteRarity);
}

async function loadRouletteFilter() {
  try {
    const { profile } = await request("/api/profile");
    showRouletteFilter(profile.adminRouletteFilter ?? { slots: [], rarities: [] });
    showDrawFilter(profile.adminDrawFilter ?? { rarities: [] });
    showCheats(profile.adminCheats ?? {});
  } catch (err) {
    setRouletteFilterStatus(err.message, "error");
  }
}

async function saveRouletteFilter(body, doneText) {
  try {
    showRouletteFilter(await request("/api/admin/roulette-filter", { method: "POST", body }));
    setRouletteFilterStatus(doneText, "ok");
  } catch (err) {
    setRouletteFilterStatus(err.message, "error");
  }
}

// 등급을 고르면 스킨 칸도 함께 켠다 — 스킨 칸에 걸려야 등급 룰렛이 돈다.
for (const box of rouletteRarityBoxes) {
  box.addEventListener("change", () => {
    if (box.checked) rouletteSlotBoxes.find((b) => b.dataset.rouletteSlot === "skin").checked = true;
  });
}

el("rouletteFilterSaveButton").addEventListener("click", () => {
  const slots = rouletteSlotBoxes.filter((b) => b.checked).map((b) => b.dataset.rouletteSlot);
  const rarities = rouletteRarityBoxes.filter((b) => b.checked).map((b) => b.dataset.rouletteRarity);
  const none = slots.length === 0 && rarities.length === 0;
  saveRouletteFilter({ slots, rarities }, none ? "원래 확률로 돌립니다." : "저장했습니다. 체크한 것만 나옵니다.");
});

el("rouletteFilterClearButton").addEventListener("click", () => {
  saveRouletteFilter({ slots: [], rarities: [] }, "원래 확률로 돌립니다.");
});

// ── 스킨 뽑기 결과 고르기(관리자 전용, 사용자 요청 — "룰렛 처럼 개발자 계정인 wkjwjn 에만 확률 그거") — 위 룰렛과 같은
// 방식이다. 뽑기도 게임 클라이언트가 굴리므로 고른 등급을 관리자 프로필에 저장해 둔다(서버의 handle_admin_set_draw_filter).
const drawRarityBoxes = [...document.querySelectorAll("[data-draw-rarity]")];

function setDrawFilterStatus(text, kind) {
  const p = el("drawFilterStatus");
  p.textContent = text;
  p.className = `status ${kind ?? ""}`;
}

function showDrawFilter({ rarities }) {
  for (const box of drawRarityBoxes) box.checked = rarities.includes(box.dataset.drawRarity);
}

async function saveDrawFilter(rarities, doneText) {
  try {
    showDrawFilter(await request("/api/admin/draw-filter", { method: "POST", body: { rarities } }));
    setDrawFilterStatus(doneText, "ok");
  } catch (err) {
    setDrawFilterStatus(err.message, "error");
  }
}

el("drawFilterSaveButton").addEventListener("click", () => {
  const rarities = drawRarityBoxes.filter((b) => b.checked).map((b) => b.dataset.drawRarity);
  saveDrawFilter(rarities, rarities.length === 0 ? "원래 확률로 뽑습니다." : "저장했습니다. 체크한 등급만 나옵니다.");
});

el("drawFilterClearButton").addEventListener("click", () => {
  saveDrawFilter([], "원래 확률로 뽑습니다.");
});

// ── 개발자 치트(관리자 전용, 사용자 요청 — "개발자 계정은 관리자 페이지에서 치트 활성화하면, 플라이, 에임, 벽뚫 쓸수 있게. (단,
// 안티치트에는 안걸림)") — 켠 치트를 관리자 프로필에 저장한다(서버의 handle_admin_set_cheats가 안티치트 예외도 함께 건다).
const cheatBoxes = [...document.querySelectorAll("[data-cheat]")];

function setCheatStatus(text, kind) {
  const p = el("cheatStatus");
  p.textContent = text;
  p.className = `status ${kind ?? ""}`;
}

function showCheats(cheats) {
  for (const box of cheatBoxes) box.checked = cheats[box.dataset.cheat] === true;
  if (cheats.speedMult != null) el("cheatSpeedInput").value = cheats.speedMult;
}

// 지금 고른 치트 + 스피드 배수(1 ~ 20, 서버가 한 번 더 자른다).
function chosenCheats(allOff = false) {
  const body = Object.fromEntries(cheatBoxes.map((b) => [b.dataset.cheat, allOff ? false : b.checked]));
  body.speedMult = Number(el("cheatSpeedInput").value) || 2;
  return body;
}

async function saveCheats(body) {
  try {
    const saved = await request("/api/admin/cheats", { method: "POST", body });
    showCheats(saved);
    const on = cheatBoxes.filter((b) => saved[b.dataset.cheat]).map((b) => {
      const name = b.parentElement.textContent.split(" — ")[0];
      return b.dataset.cheat === "speed" ? `${name} ×${saved.speedMult}` : name;
    });
    setCheatStatus(on.length ? `켰습니다: ${on.join(" · ")} — 켜 둔 동안 안티치트에 걸리지 않습니다.` : "모두 껐습니다.", "ok");
  } catch (err) {
    setCheatStatus(err.message, "error");
  }
}

el("cheatSaveButton").addEventListener("click", () => {
  saveCheats(chosenCheats());
});

el("cheatClearButton").addEventListener("click", () => {
  saveCheats(chosenCheats(true));
});

// ── 버전 공개 예약(관리자 전용, 사용자 요청 — "관리자 페이지에서 원하는 시간대에
// 버전업 할 수 있게", "원래있던 15분 뒤랑 1시간 뒤 업데이트 빼고", "커밋하면 버전이
// 아래에 떠서 고를 수 있게", "아무것도 안 적으면 10분뒤에 버전업 되게") ─────────────────
const SCHEDULE_DEFAULT_DELAY_MS = 10 * 60 * 1000;
let selectedReleaseCommit = null; // null이면 "최신(HEAD)" — 목록에서 고르면 그 커밋으로 바뀐다.

function setReleaseScheduleStatus(text, kind) {
  const p = el("releaseScheduleStatus");
  p.textContent = text;
  p.className = `status ${kind ?? ""}`;
}

function renderReleaseSchedule({ scheduled, visibleAt, clean }) {
  const currentEl = el("releaseScheduleCurrent");
  if (scheduled) {
    currentEl.textContent = `예약됨 — ${new Date(visibleAt).toLocaleString("ko-KR")}에 공개됩니다.`;
  } else if (!clean) {
    currentEl.textContent = "커밋하지 않은 변경이 있습니다 — 커밋해야 예약할 수 있습니다.";
  } else {
    currentEl.textContent = "예약된 공개가 없습니다 — 지금 커밋이 이미 모두에게 보입니다.";
  }
}

function renderReleaseVersionList(versions) {
  const container = el("releaseVersionList");
  container.innerHTML = "";
  if (versions.length === 0) {
    container.innerHTML = `<span class="empty">아직 버전을 올린 커밋이 없습니다.</span>`;
    return;
  }
  // 목록에 없는 커밋을 고른 채로 남아 있으면 혼란스러우니, 매번 다시 그릴 때 유효한
  // 선택인지 확인한다 — 없으면 "최신"으로 되돌린다.
  if (selectedReleaseCommit && !versions.some((v) => v.commit === selectedReleaseCommit)) {
    selectedReleaseCommit = null;
  }
  versions.forEach((v, i) => {
    const row = document.createElement("div");
    const isSelected = selectedReleaseCommit ? v.commit === selectedReleaseCommit : i === 0;
    row.className = `releaseVersionRow${isSelected ? " selected" : ""}`;
    const label = document.createElement("span");
    label.className = "version";
    label.textContent = `v${v.version}${i === 0 ? " (최신)" : ""}`;
    const date = document.createElement("span");
    date.className = "date";
    date.textContent = new Date(v.committedAt).toLocaleString("ko-KR");
    row.appendChild(label);
    row.appendChild(date);
    row.addEventListener("click", () => {
      selectedReleaseCommit = i === 0 ? null : v.commit;
      renderReleaseVersionList(versions);
    });
    container.appendChild(row);
  });
}

async function refreshReleaseSchedule() {
  try {
    const result = await request("/api/admin/release-schedule");
    renderReleaseSchedule(result);
    renderReleaseVersionList(result.versions ?? []);
  } catch (err) {
    console.error("공개 예약 조회 실패:", err);
  }
}

el("releaseScheduleButton").addEventListener("click", async () => {
  const raw = el("releaseScheduleInput").value;
  // 비워 두면 10분 뒤로 기본 적용한다(사용자 요청 — "아무것도 안 적으면 10분뒤에
  // 버전업 되게") — 매번 정확한 시각을 고르지 않아도 되는 빠른 기본값이다.
  const visibleAt = raw ? new Date(raw).getTime() : Date.now() + SCHEDULE_DEFAULT_DELAY_MS;
  if (!Number.isFinite(visibleAt)) {
    setReleaseScheduleStatus("시각을 올바르게 선택해 주세요.", "error");
    return;
  }
  try {
    await request("/api/admin/schedule-release", {
      method: "POST",
      body: { visibleAt, commit: selectedReleaseCommit },
    });
    const when = raw ? new Date(raw).toLocaleString("ko-KR") : "10분 뒤";
    setReleaseScheduleStatus(`공개 시각을 예약했습니다 (${when}).`, "ok");
    refreshReleaseSchedule();
  } catch (err) {
    setReleaseScheduleStatus(err.message, "error");
  }
});

el("releaseScheduleClearButton").addEventListener("click", async () => {
  try {
    await request("/api/admin/schedule-release/clear", { method: "POST" });
    setReleaseScheduleStatus("예약을 지웠습니다 — 지금 커밋이 바로 공개됩니다.", "ok");
    el("releaseScheduleInput").value = "";
    refreshReleaseSchedule();
  } catch (err) {
    setReleaseScheduleStatus(err.message, "error");
  }
});

// ── 타임립스(관리자 전용, 사용자 요청 — "타임립스라는 걸 관리자 페이지인 wkjwin
// 계정만 쓸수 있게 하고 이건 지금까지 나온 버전중 아무 버전으로 돌아갈수 있는
// 장치야. 단 최신버전을 돌아가기를 누르면 다시 돌아가지고, 원래 보유중 이었던
// 것들은 그대로 남는다", "v0.1.0부터 모든 버전을 ... 다 돌아다닐수 있게",
// "다른 계정에는 아무런 영향이 없다") — 버전 공개 예약과 달리 "언제 공개할지"가
// 아니라 "내 화면에 지금 바로 어느 버전을 보여줄지"다. 목록 맨 위에 항상 "현재
// 버전"(디스크, commit 없음)을 두고, 그 아래로 지금까지 나온 모든 버전을 보여준다.
// 줄마다 있는 "돌아가기"를 누르면 그 자리에서 바로 전환된다 — 서버
// (handle_admin_time_travel)가 commit을 null로 받으면 "현재 버전"으로 돌아간 것으로
// 보고 상태를 지운다. 이 상태는 관리자 쿠키가 있을 때만 적용되므로(server.py의
// serve_time_travel_file_if_needed) 다른 계정의 화면·데이터에는 전혀 영향이 없다.
function setTimeTravelStatus(text, kind) {
  const p = el("timeTravelStatus");
  p.textContent = text;
  p.className = `status ${kind ?? ""}`;
}

function renderTimeTravelCurrent({ activeCommit, activeVersion, currentVersion }) {
  el("timeTravelCurrent").textContent = activeCommit
    ? `지금 v${activeVersion}(옛 버전)을 보고 있습니다 — 다른 계정에는 영향 없습니다.`
    : `지금 현재 버전(v${currentVersion})을 보고 있습니다.`;
}

function renderTimeTravelVersionList({ activeCommit, currentVersion, versions }) {
  const container = el("timeTravelVersionList");
  container.innerHTML = "";

  const makeRow = (label, dateText, commit, isActive) => {
    const row = document.createElement("div");
    row.className = `releaseVersionRow${isActive ? " selected" : ""}`;
    const labelEl = document.createElement("span");
    labelEl.className = "version";
    labelEl.textContent = label;
    const dateEl = document.createElement("span");
    dateEl.className = "date";
    dateEl.textContent = dateText;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.textContent = "돌아가기";
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      travelTo(commit);
    });
    row.append(labelEl, dateEl, btn);
    return row;
  };

  container.appendChild(makeRow(`v${currentVersion} (현재)`, "", null, !activeCommit));
  for (const v of versions) {
    container.appendChild(makeRow(
      `v${v.version}`,
      new Date(v.committedAt).toLocaleString("ko-KR"),
      v.commit,
      activeCommit === v.commit,
    ));
  }
}

async function refreshTimeTravel() {
  try {
    const result = await request("/api/admin/time-travel");
    renderTimeTravelCurrent(result);
    renderTimeTravelVersionList(result);
  } catch (err) {
    console.error("타임립스 상태 조회 실패:", err);
  }
}

async function travelTo(commit) {
  try {
    const result = await request("/api/admin/time-travel", { method: "POST", body: { commit } });
    setTimeTravelStatus(
      commit
        ? `v${result.activeVersion}(으)로 이동했습니다 — 이 탭을 새로고침하면 반영됩니다.`
        : "현재 버전으로 돌아왔습니다 — 이 탭을 새로고침하면 반영됩니다.",
      "ok",
    );
    refreshTimeTravel();
  } catch (err) {
    setTimeTravelStatus(err.message, "error");
  }
}

// ── 폴링 ────────────────────────────────────────────────────────────
let pollTimer = null;

// ── 총(무기) 통계 ─────────────────────────────────────────────────────
// 보여주는 값은 두 가지다(사용자 확정 — "무기별 1초당 넣을수 있는 최대 데미지랑,
// 쓰인 총의 횟수"):
//
//   1초당 최대 피해 — 설정값(/src/config.js의 WEAPONS)에서 **그 자리에서 계산**한다.
//     실제 플레이와 무관한 이론치라 서버를 거치지 않고, 그래서 무기 수치를 고치면
//     관리자 페이지가 즉시 따라온다. 구간(24시간/3일/…)과도 무관하다.
//   쓰인 횟수 — 서버에 쌓인 실제 기록이고, 구간 탭에 따라 달라진다.
let weaponStatsHours = 24;

// "1초당 넣을 수 있는 최대 데미지" — **가장 잘 맞혔을 때**를 기준으로 한 이론상 최대치다.
// 한 주기에 들어가는 피해 ÷ 한 주기 길이이고, 재장전은 "최대"의 뜻에 맞춰 빼고 본다
// (1초 안에는 어차피 어느 무기도 탄창이 바닥나지 않는다 — 메디킷만 예외인데 피해가 없어
// 목록에서 빠진다).
//
// 주기 계산이 무기마다 다르다. 실제 발사 코드(1. 게임/src/weapons.js의 fire())를 보고 맞췄다:
//
//   일반      fireDelay마다 1발
//   점사      점사 안에서는 burstFireDelay로 빨리 나가고, 마지막 발을 쏜 뒤에만 fireDelay를
//             기다린다. 그래서 한 주기 = (발수-1) × burstFireDelay + fireDelay다
//             — fireDelay만 주기로 보면 점사소총이 실제보다 60% 높게 나온다.
//   산탄      pelletsPerShot발이 **한 번에** 나간다 — 한 번 쏠 때 피해가 그만큼 곱절이 된다.
//             지금은 쓰는 무기가 없다(스프레이는 v0.195.1에서 4발 점사로 바뀌어 위의 점사 공식을 탄다).
//   쿨다운형  C4처럼 fireDelay가 아니라 cooldown이 주기다.
//
// 피해가 아예 없는 무기(메디킷·워혼)는 null — 목록에서 빠진다.
function maxDpsOf(def) {
  if (!def) return null;
  // 바늘 — 깔고 기다리는 시간이 없어(fireDelay 0) 쏘는 간격으로는 셀 수 없다. 바늘 하나가 한 사람을 한 번 솟을 때 한 번 찌르므로
  // "바늘 하나의 1초당 피해" = 피해 ÷ (나와 있는 시간 + 사라져 있는 시간).
  if (def.surfacePlace) {
    const cycle = (def.upTime ?? 0) + (def.downTime ?? 0);
    return def.damage && cycle > 0 ? def.damage / cycle : null;
  }
  const perHit = Math.max(
    def.headDamage ?? 0, def.bodyDamage ?? 0,
    def.backstabDamage ?? 0, def.damage ?? 0, def.explosionDamage ?? 0,
  );
  const burst = def.burstCount ?? 1;
  const pellets = def.pelletsPerShot ?? 1;
  const period = def.cooldown ?? (burst > 1
    ? (burst - 1) * (def.burstFireDelay ?? def.fireDelay) + def.fireDelay
    : def.fireDelay);
  if (!perHit || !period) return null;
  return (perHit * burst * pellets) / period;
}

function renderWeaponStats(weapons) {
  const body = document.getElementById("weaponStatsBody");
  const empty = document.getElementById("weaponStatsEmpty");
  if (!body) return;

  // 기록이 있든 없든 **모든 무기**를 보여준다 — 1초당 최대 피해는 쓰인 적 없는 무기에도
  // 있는 값이고, 비교하려면 다 보여야 한다. 쓰인 횟수는 기록에서 채운다.
  const used = new Map(weapons.map((w) => [w.weaponId, w.rounds]));
  const rows = Object.values(WEAPONS)
    .map((def) => ({ def, maxDps: maxDpsOf(def), uses: used.get(def.id) ?? 0 }))
    .filter((r) => r.maxDps !== null) // 메디킷·워혼처럼 피해가 없는 건 뺀다
    .sort((a, b) => b.uses - a.uses || b.maxDps - a.maxDps);

  empty.hidden = rows.length > 0;
  const topUses = rows[0]?.uses ?? 0;
  // 막대는 가장 센 무기를 100%로 본다 — 숫자만 늘어놓으면 크기 비교가 머릿속에서
  // 일어나야 하는데, 막대를 깔면 표를 보는 순간 순위가 눈에 들어온다.
  const maxDps = Math.max(...rows.map((r) => r.maxDps), 1);
  body.innerHTML = rows.map((r) => {
    // 제일 많이 쓰인 총에만 표를 붙인다 — 아무도 안 쓴 기간이면(전부 0) 붙이지 않는다.
    const top = topUses > 0 && r.uses === topUses;
    const cls = [top ? "topWeapon" : "", r.uses === 0 ? "unused" : ""].filter(Boolean).join(" ");
    return `<tr${cls ? ` class="${cls}"` : ""}>` +
      `<td>${top ? '<span class="topMark">최다</span> ' : ""}${escapeHtml(r.def.name ?? r.def.id)}</td>` +
      `<td class="num dpsCell" style="--bar: ${(r.maxDps / maxDps * 100).toFixed(1)}%">` +
        `<span>${r.maxDps.toFixed(1)}</span></td>` +
      `<td class="num">${r.uses.toLocaleString()}</td></tr>`;
  }).join("");
}

async function refreshWeaponStats() {
  try {
    const data = await request(`/api/admin/weapon-stats?hours=${weaponStatsHours}`);
    renderWeaponStats(data.weapons ?? []);
  } catch (err) {
    console.error("무기 통계 조회 실패:", err); // 폴링이라 다음 주기에 다시 시도한다
  }
}

document.getElementById("weaponRangeTabs")?.addEventListener("click", (e) => {
  const btn = e.target.closest(".rangeTab");
  if (!btn) return;
  weaponStatsHours = Number(btn.dataset.hours);
  for (const other of btn.parentElement.children) other.classList.toggle("active", other === btn);
  refreshWeaponStats();
});

// ── 판매 상품(사용자 요청 — "관리자 페이지에서 돈으로 살수 있는 상품") ───────────────
// 무기·보석·코인을 묶어 현금 또는 보석으로 파는 상품을 만들고 내린다. 판매 기간·1인당
// 구매 횟수·실제 지급은 전부 서버(3. 서버/bundles.py)가 판단한다 — 여기는 입력을 모아
// 보내고 등록된 목록을 보여주기만 한다.
//
// 무기 목록은 /src/config.js의 WEAPONS를 그대로 읽어 그린다 — 여기 또 적어 두면 무기가
// 늘어날 때 관리자 페이지만 옛 목록으로 남는다(이 파일의 다른 카드와 같은 원칙).

// 상품에 담긴 무기를 플레이어가 **이미 가지고 있으면** 그 무기를 사는 데 필요한 보석을
// 대신 준다(사용자 요청, 3. 서버/weapon_prices.py의 substitute_gems_for). 그래서 칩마다
// 그 금액을 함께 보여준다 — 묶음의 실제 값어치를 가늠하는 데 바로 쓰인다.
//
// 보석 가격이 없는 무기는 두 종류로 갈린다.
//   - 기본 무기(돌격소총·핸드건·주먹·C4): 모든 계정이 처음부터 가져서 **담아도 주는 게
//     없다**(대체 보상도 0). "기본"으로 표시해 담기 전에 알 수 있게 한다.
//   - 현금 전용(산탄총): 보석 가격이 없어 현금 가격을 보석으로 환산한 값이 뜬다.
// 1보석 = 50원 (사용자 확정) — 원본은 3. 서버/weapon_prices.py의
// EARLY_ACCESS_GEM_MULTIPLIER다. 배율이 바뀌면 두 곳을 함께 고친다(관리자 페이지는
// 파이썬 상수를 가져올 수 없어 여기 한 줄을 복사해 둔다).
const GEM_TO_WON = 50;

function bundleWeaponChipNote(def) {
  if (def.price) return `보석 ${def.price}`;
  if (def.cashPriceWon) return `보석 ${Math.floor(def.cashPriceWon / GEM_TO_WON)}`;
  return "기본";
}

function renderBundleWeaponPicker() {
  el("bundleWeaponPicker").innerHTML = Object.values(WEAPONS)
    .map(
      (def) => `
        <label class="bundleWeaponChip${def.price || def.cashPriceWon ? "" : " free"}">
          <input type="checkbox" value="${def.id}">
          <span>${escapeHtml(def.name)}</span>
          <span class="bundleChipNote">${escapeHtml(bundleWeaponChipNote(def))}</span>
        </label>`,
    )
    .join("");
}

// 칩을 누르면 .on이 붙어 "고른 것"이 그 자리에서 보이게 한다(체크박스 자체는 숨겨 둔다).
el("bundleWeaponPicker").addEventListener("change", (e) => {
  const box = e.target.closest("input[type=checkbox]");
  if (!box) return;
  box.closest(".bundleWeaponChip").classList.toggle("on", box.checked);
});

// 결제 수단에 따라 가격 단위 표시를 바꾼다 — "9900"이 원인지 보석인지 헷갈리면
// 자릿수를 한참 잘못 넣는다.
el("bundleCurrencySelect").addEventListener("change", () => {
  el("bundlePriceUnit").textContent = el("bundleCurrencySelect").value === "cash" ? "원" : "보석";
});

function selectedBundleWeapons() {
  return [...el("bundleWeaponPicker").querySelectorAll("input[type=checkbox]:checked")].map((b) => b.value);
}

// <input type="datetime-local">은 "지역 시각 문자열"을 준다(타임존 없음) — new Date()로
// 파싱하면 브라우저의 지역 시각으로 읽히므로, 관리자가 자기 시계로 고른 그 시각이 그대로
// epoch ms가 된다. 서버는 epoch ms만 다루므로 시간대 해석이 한 군데로 모인다.
function localDateTimeToMs(value) {
  if (!value) return null;
  const ms = new Date(value).getTime();
  return Number.isFinite(ms) ? ms : null;
}

function resetBundleForm() {
  el("bundleNameInput").value = "";
  el("bundlePriceInput").value = "";
  el("bundleGemsInput").value = "";
  el("bundleCoinsInput").value = "";
  el("bundleStartsInput").value = "";
  el("bundleEndsInput").value = "";
  el("bundleLimitInput").value = "1";
  for (const box of el("bundleWeaponPicker").querySelectorAll("input[type=checkbox]")) {
    box.checked = false;
    box.closest(".bundleWeaponChip").classList.remove("on");
  }
}

el("bundleResetButton").addEventListener("click", () => {
  resetBundleForm();
  setBundleFormStatus("", null);
});

function setBundleFormStatus(text, kind) {
  const p = el("bundleFormStatus");
  p.textContent = text;
  p.className = "status" + (kind ? ` ${kind}` : "");
}

el("bundleCreateButton").addEventListener("click", async () => {
  const button = el("bundleCreateButton");
  // 숫자 칸은 비어 있으면 0으로 본다 — "보석 없음"을 0으로 일일이 적게 할 이유가 없다.
  const num = (id, fallback = 0) => {
    const raw = el(id).value.trim();
    return raw === "" ? fallback : Number(raw);
  };
  const body = {
    name: el("bundleNameInput").value.trim(),
    currency: el("bundleCurrencySelect").value,
    price: num("bundlePriceInput"),
    weapons: selectedBundleWeapons(),
    gems: num("bundleGemsInput"),
    coins: num("bundleCoinsInput"),
    purchaseLimit: num("bundleLimitInput", 1),
    startsAtMs: localDateTimeToMs(el("bundleStartsInput").value),
    endsAtMs: localDateTimeToMs(el("bundleEndsInput").value),
  };
  // 정수가 아니면 서버가 거부하므로, 소수점이 들어간 경우를 여기서 먼저 잡아 준다.
  for (const [key, label] of [["price", "가격"], ["gems", "보석"], ["coins", "코인"], ["purchaseLimit", "구매 횟수"]]) {
    if (!Number.isInteger(body[key])) {
      setBundleFormStatus(`${label}은(는) 정수로 입력해 주세요.`, "error");
      return;
    }
  }
  button.disabled = true;
  setBundleFormStatus("만들고 있습니다…", null);
  try {
    const { bundle } = await request("/api/admin/bundles", { method: "POST", body });
    setBundleFormStatus(`"${bundle.name}" 상품을 만들었습니다.`, "ok");
    resetBundleForm();
    await refreshBundles();
  } catch (err) {
    setBundleFormStatus(err.message, "error");
  } finally {
    button.disabled = false;
  }
});

// 내리기 — 행을 지우지 않고 판매만 멈춘다(이미 팔린 주문이 이 상품을 가리킨다).
el("bundleAdminList").addEventListener("click", async (e) => {
  const button = e.target.closest(".bundleRemoveButton");
  if (!button) return;
  const name = button.dataset.name;
  if (!window.confirm(`"${name}" 상품을 내립니까? 플레이어 상점에서 바로 사라집니다.`)) return;
  button.disabled = true;
  try {
    await request("/api/admin/bundles/delete", { method: "POST", body: { bundleId: button.dataset.bundle } });
    setBundleFormStatus(`"${name}" 상품을 내렸습니다.`, "ok");
    await refreshBundles();
  } catch (err) {
    setBundleFormStatus(err.message, "error");
    button.disabled = false;
  }
});

function bundleStateTag(bundle) {
  const now = Date.now();
  if (bundle.removed) return '<span class="bundleStateTag done">내림</span>';
  if (bundle.startsAtMs != null && now < bundle.startsAtMs) return '<span class="bundleStateTag soon">판매 전</span>';
  if (bundle.endsAtMs != null && now >= bundle.endsAtMs) return '<span class="bundleStateTag done">종료</span>';
  return '<span class="bundleStateTag live">판매 중</span>';
}

function bundlePeriodText(bundle) {
  const fmt = (ms) => new Date(ms).toLocaleString("ko-KR", {
    year: "2-digit", month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit",
  });
  if (bundle.startsAtMs == null && bundle.endsAtMs == null) return "기간 제한 없음";
  if (bundle.startsAtMs == null) return `${fmt(bundle.endsAtMs)}까지`;
  if (bundle.endsAtMs == null) return `${fmt(bundle.startsAtMs)}부터`;
  return `${fmt(bundle.startsAtMs)} ~ ${fmt(bundle.endsAtMs)}`;
}

function bundleContentsText(bundle) {
  const parts = [];
  if (bundle.weapons.length > 0) {
    parts.push(bundle.weapons.map((id) => WEAPONS[id]?.name ?? id).join(", "));
  }
  if (bundle.gems > 0) parts.push(`보석 ${bundle.gems.toLocaleString("ko-KR")}`);
  if (bundle.coins > 0) parts.push(`코인 ${bundle.coins.toLocaleString("ko-KR")}`);
  return parts.join(" + ");
}

// 3초 폴링이 매번 innerHTML을 갈아끼우면 클릭이 중간에 끊길 수 있어, 내용이 실제로
// 바뀌었을 때만 다시 그린다.
let lastBundleListJson = null;

function renderBundleAdminList(bundles) {
  const json = JSON.stringify(bundles);
  if (json === lastBundleListJson) return;
  lastBundleListJson = json;

  if (bundles.length === 0) {
    el("bundleAdminList").innerHTML = '<p class="empty">아직 만든 상품이 없습니다.</p>';
    return;
  }
  el("bundleAdminList").innerHTML = bundles
    .map((b) => {
      const price = b.currency === "cash"
        ? `${b.price.toLocaleString("ko-KR")}원`
        : `보석 ${b.price.toLocaleString("ko-KR")}`;
      const limit = b.purchaseLimit === 0 ? "무제한" : `1인 ${b.purchaseLimit}회`;
      return `
        <div class="bundleAdminRow${b.removed ? " removed" : ""}">
          <div class="bundleAdminInfo">
            <span class="bundleAdminName">${bundleStateTag(b)}${escapeHtml(b.name)}</span>
            <span class="bundleAdminDetail">${escapeHtml(price)} · ${escapeHtml(bundleContentsText(b))}</span>
            <span class="bundleAdminMeta">${escapeHtml(limit)} · ${escapeHtml(bundlePeriodText(b))} · 누적 ${b.sold}회 판매</span>
          </div>
          ${b.removed ? "" : `<button type="button" class="bundleRemoveButton secondary"
             data-bundle="${escapeHtml(b.bundleId)}" data-name="${escapeHtml(b.name)}">내리기</button>`}
        </div>`;
    })
    .join("");
}

async function refreshBundles() {
  try {
    const { bundles } = await request("/api/admin/bundles");
    renderBundleAdminList(bundles);
  } catch {
    // 폴링 중 한 번 실패하는 건 조용히 넘긴다(다음 주기에 다시 받는다) — 다른 카드와 같다.
  }
}

// ── 시험용 봇 계정 (사용자 요청) ───────────────────────────────────────
// 리더보드·랭크 경계처럼 사람이 많아야 확인되는 것을 시험하려고 계정을 한꺼번에 만들고
// 한꺼번에 지운다. 봇 판별은 accounts.is_bot 표식이다(3. 서버/bots.py).

function setBotStatus(text, kind) {
  const el2 = el("botStatus");
  el2.textContent = text;
  el2.className = "status" + (kind ? ` ${kind}` : "");
}

el("botCreateButton").addEventListener("click", async () => {
  const button = el("botCreateButton");
  const count = Number(el("botCountInput").value.trim());
  const rankPoints = Number(el("botRankInput").value.trim());
  if (!Number.isInteger(count) || count <= 0) {
    setBotStatus("개수는 1 이상의 정수로 입력해 주세요.", "error");
    return;
  }
  if (!Number.isInteger(rankPoints) || rankPoints < 0) {
    setBotStatus("랭크 포인트는 0 이상의 정수로 입력해 주세요.", "error");
    return;
  }
  button.disabled = true;
  setBotStatus("만들고 있습니다…", null);
  try {
    const res = await request("/api/admin/bots", { method: "POST", body: { count, rankPoints } });
    setBotStatus(`봇 ${res.created}개를 만들었습니다 (전체 ${res.total}개).`, "ok");
    await refreshBots();
  } catch (err) {
    setBotStatus(err.message, "error");
  } finally {
    button.disabled = false;
  }
});

el("botDeleteButton").addEventListener("click", async () => {
  const button = el("botDeleteButton");
  // 지우는 건 되돌릴 수 없으니 개수를 보여주고 한 번 묻는다.
  const now = el("botCountValue").textContent;
  if (!window.confirm(`봇 계정 ${now}개를 전부 지웁니다. 되돌릴 수 없습니다. 계속할까요?`)) return;
  button.disabled = true;
  setBotStatus("지우고 있습니다…", null);
  try {
    const res = await request("/api/admin/bots/delete-all", { method: "POST" });
    setBotStatus(`봇 계정 ${res.deleted}개를 지웠습니다.`, "ok");
    await refreshBots();
  } catch (err) {
    setBotStatus(err.message, "error");
  } finally {
    button.disabled = false;
  }
});

// ── 안티치트 (사용자 요청 — "핵을 잡는 안티치트 기능을 넣어줘") ──────────────
// 0. 설계/10. 안티치트.md: 이 구조에서는 차단이 아니라 **탐지**다. 자동 영구 차단은 하지
// 않으므로 이 목록이 "사람이 판단할 재료"다. 점수가 기준을 넘으면 랭크전만 자동으로 막힌다.
const ANTICHEAT_SIGNAL_LABELS = {
  accuracy: "명중률 98% 이상",
  headshot: "헤드샷 90% 이상",
  reaction: "반응 80ms 이내",
  damage: "과도한 피해 거부",
  speed: "과속·순간이동 거부",
  fire_rate: "과도한 연사 거부",
  currency: "재화 비정상 증가",
  rank_points: "랭크 포인트 비정상 변동",
};

const ANTICHEAT_LEVEL_TEXT = {
  watch: { label: "관찰", cls: "neutral" },
  warn: { label: "경고", cls: "warn" },
  block: { label: "랭크전 차단", cls: "bad" },
  ban: { label: "차단 추천", cls: "bad" },
};

function setAnticheatStatus(text, kind) {
  const node = el("anticheatStatus");
  node.textContent = text;
  node.className = `status ${kind ?? ""}`.trim();
}

async function refreshAnticheat() {
  try {
    const res = await request("/api/admin/anticheat");
    renderAnticheat(res);
  } catch {
    // 폴링 중 한 번 실패하는 건 조용히 넘긴다 — 다른 카드와 같다.
  }
}

function renderAnticheat(res) {
  const th = res.thresholds ?? {};
  el("anticheatThresholds").textContent =
    `경고 ${th.warn ?? "—"}점 · 랭크전 차단 ${th.block ?? "—"}점 · 차단 추천 ${th.banSuggest ?? "—"}점 · 멀쩡히 플레이하면 하루 10점씩 깎입니다`;
  const list = el("anticheatList");
  const rows = res.rows ?? [];
  if (rows.length === 0) {
    list.innerHTML = `<p class="anticheatEmpty">걸린 계정이 없습니다. 기준이 "사람이 못 하는 값"이라 이게 정상입니다.</p>`;
    return;
  }
  list.innerHTML = rows.map((row) => {
    const level = ANTICHEAT_LEVEL_TEXT[row.level] ?? ANTICHEAT_LEVEL_TEXT.watch;
    const signals = Object.entries(row.signals ?? {})
      .sort((a, b) => b[1] - a[1])
      .map(([kind, count]) => `<span class="acSignal">${escapeHtml(ANTICHEAT_SIGNAL_LABELS[kind] ?? kind)} <b>${count}</b></span>`)
      .join("");
    const when = row.updatedAt ? new Date(row.updatedAt).toLocaleString("ko-KR") : "—";
    return `
      <div class="acRow">
        <div class="acMain">
          <span class="acName">${escapeHtml(row.username)}</span>
          <span class="pill ${level.cls}">${level.label}</span>
          <span class="acScore">${row.score}점</span>
        </div>
        <div class="acSignals">${signals}</div>
        <div class="acFoot">
          <span class="acWhen">${escapeHtml(when)}</span>
          <button type="button" class="acReset" data-username="${escapeHtml(row.username)}">기록 초기화</button>
        </div>
      </div>`;
  }).join("");
}

// 기록 초기화 — 거짓 양성을 되돌리는 길이다(설계 문서 "관리자 페이지").
el("anticheatList").addEventListener("click", async (e) => {
  const button = e.target.closest(".acReset");
  if (!button) return;
  const username = button.dataset.username;
  if (!username) return;
  button.disabled = true;
  try {
    const res = await request("/api/admin/anticheat/reset", { method: "POST", body: { username } });
    renderAnticheat(res);
    setAnticheatStatus(`${username} 의심 기록을 지웠습니다.`, "ok");
  } catch (err) {
    setAnticheatStatus(err.message, "error");
  } finally {
    button.disabled = false;
  }
});

// 봇에게 주기(사용자 요청) — 레벨 · 연승 · 무기별 처치 · 킬 수(3. 서버/bots.py의 give). 무기 목록은 게임 설정(WEAPONS)을 그대로
// 읽고, 무기마다 무엇을 세는지(처치 · 맞힘 · 대쉬 · 묶음 · 밟힘 · 사용 — /src/weaponProgress.js의 progressKind)를 이름 옆에 붙인다.
const BOT_GIVE_KIND_LABEL = { kills: "처치", uses: "사용", binds: "묶음", triggers: "밟힘", hits: "맞힘", dashes: "대쉬" };
const BOT_GIVE_NAME = { level: "레벨", winStreak: "연승", weaponCount: "무기 기록", kills: "킬" };
{
  const select = el("botGiveWeapon");
  select.innerHTML = [1, 2, 3].map((slot) => {
    const opts = Object.values(WEAPONS).filter((w) => w.slot === slot)
      .map((w) => `<option value="${w.id}">${w.name} (${BOT_GIVE_KIND_LABEL[progressKind(w.id)] ?? "처치"})</option>`).join("");
    return opts ? `<optgroup label="${slot}번 슬롯">${opts}</optgroup>` : "";
  }).join("");
  el("botGiveKind").addEventListener("change", () => {
    select.hidden = el("botGiveKind").value !== "weaponCount";
  });
}

function setBotGiveStatus(text, kind) {
  const p = el("botGiveStatus");
  p.textContent = text;
  p.className = "status" + (kind ? ` ${kind}` : "");
}

el("botGiveButton").addEventListener("click", async () => {
  const button = el("botGiveButton");
  const kind = el("botGiveKind").value;
  const amount = Number(el("botGiveAmount").value.trim());
  const target = el("botGiveTarget").value.trim();
  const weapon = el("botGiveWeapon").value;
  const spread = el("botGiveSpread").checked;
  if (!Number.isSafeInteger(amount) || amount <= 0) {
    setBotGiveStatus("얼마나 줄지 1 이상의 정수로 입력해 주세요.", "error");
    return;
  }
  button.disabled = true;
  setBotGiveStatus("주고 있습니다…", null);
  try {
    const res = await request("/api/admin/bots/give", { method: "POST", body: { target, kind, amount, weapon, spread } });
    const what = kind === "weaponCount" ? `${WEAPONS[weapon]?.name ?? weapon} ${BOT_GIVE_KIND_LABEL[progressKind(weapon)] ?? "처치"}` : BOT_GIVE_NAME[kind];
    setBotGiveStatus(`${target || `봇 ${res.bots.toLocaleString("ko-KR")}개`}에게 ${what} ${spread ? `1 ~ ${amount.toLocaleString("ko-KR")} 무작위로 ` : ""}` +
      `총 ${res.given.toLocaleString("ko-KR")}만큼 줬습니다. 리더보드에 몇 초 안에 보입니다.`, "ok");
  } catch (err) {
    setBotGiveStatus(err.message, "error");
  } finally {
    button.disabled = false;
  }
});

async function refreshBots() {
  try {
    const res = await request("/api/admin/bots");
    el("botCountValue").textContent = res.count.toLocaleString("ko-KR");
    el("botDeleteButton").disabled = res.count === 0;
  } catch {
    // 폴링 중 한 번 실패하는 건 조용히 넘긴다 — 다른 카드와 같다.
  }
}

// ── 메뉴 배경음악 선택 (사용자 요청) ──────────────────────────────────
// 고른 곡은 /api/server-status 응답에 실려 모든 접속자에게 5초 안에 퍼진다(게임이 5초마다 묻는다). 아래 "노래 만들기"로 만든 곡도 함께 고른다.

let currentMenuTrack = null;
// 관리자 페이지에서 만든 곡 — 노래 만들기 편집기(songEditor.js)가 받아 와 알려 준다. 게임에 들어 있는 곡 뒤에 따로 묶어 보인다.
let customSongs = [];
let songsRequested = false;

const songEditor = initSongEditor({
  request,
  onSongsChange(list) {
    customSongs = list;
    renderMenuTracks();
  },
  onMenuTrackChange(id) {
    currentMenuTrack = id;
    renderMenuTracks();
  },
  getMenuTrack: () => currentMenuTrack,
});

function renderMenuTracks() {
  const builtIn = MENU_TRACKS.map((track) => `
    <button type="button" class="menuTrackBtn${track.id === currentMenuTrack ? " on" : ""}"
            data-track="${escapeHtml(track.id)}">
      <span class="menuTrackName">${escapeHtml(track.name)}</span>
      <span class="menuTrackMeta">${track.bpm} BPM · 약 ${Math.round(track.bars * track.cycles * 4 * 60 / track.bpm)}초</span>
      <span class="menuTrackState">${track.id === currentMenuTrack ? "재생 중" : "고르기"}</span>
    </button>`).join("");
  const custom = customSongs.map(({ id, name, song }) => `
    <div class="menuTrackItem">
      <button type="button" class="menuTrackBtn${id === currentMenuTrack ? " on" : ""}" data-track="${escapeHtml(id)}">
        <span class="menuTrackName">${escapeHtml(name)}</span>
        <span class="menuTrackMeta">직접 만듦 · ${song.bpm} BPM · ${song.bars}마디 · 한 바퀴 ${Math.round(song.bars * 4 * 60 / song.bpm)}초</span>
        <span class="menuTrackState">${id === currentMenuTrack ? "재생 중" : "고르기"}</span>
      </button>
      <button type="button" class="ghost menuTrackEdit" data-edit="${escapeHtml(id)}">편집</button>
    </div>`).join("");
  el("menuTrackList").innerHTML = builtIn + (custom ? `<p class="menuTrackGroup">직접 만든 노래</p>${custom}` : "");
  songEditor.menuTrackChanged();
}

el("menuTrackList").addEventListener("click", async (e) => {
  const editBtn = e.target.closest("[data-edit]");
  if (editBtn) {
    songEditor.edit(editBtn.dataset.edit);
    return;
  }
  const btn = e.target.closest(".menuTrackBtn");
  if (!btn || btn.dataset.track === currentMenuTrack) return;
  const p = el("menuMusicStatus");
  p.className = "status";
  p.textContent = "바꾸는 중…";
  try {
    const res = await request("/api/admin/menu-track", { method: "POST", body: { track: btn.dataset.track } });
    currentMenuTrack = res.track;
    renderMenuTracks();
    const name = MENU_TRACKS.find((x) => x.id === res.track)?.name ?? customSongs.find((x) => x.id === res.track)?.name ?? res.track;
    p.className = "status ok";
    p.textContent = `"${name}"(으)로 바꿨습니다 — 접속자들은 5초 안에 적용됩니다.`;
  } catch (err) {
    p.className = "status error";
    p.textContent = err.message;
  }
});

async function refreshMenuTrack() {
  try {
    const res = await request("/api/admin/menu-track");
    if (res.track !== currentMenuTrack) {
      currentMenuTrack = res.track;
      renderMenuTracks();
    }
  } catch {
    // 폴링 중 한 번 실패하는 건 조용히 넘긴다 — 다른 카드와 같다.
  }
}

function refreshAll() {
  // 접속자 현황과 총 통계는 모두에게 보여준다 — 그 외(일시정지/공지/차단)는 관리자 전용 카드가
  // 숨겨져 있을 때 굳이 실패할 요청(403)을 보낼 필요가 없다.
  refreshOnlineUsers();
  refreshWeaponStats();
  if (!isAdmin) return;
  refreshPauseState();
  refreshMaintenance();
  refreshReports();
  refreshAnnouncements();
  refreshBans();
  refreshReleaseSchedule();
  refreshTimeTravel();
  refreshBundles();
  refreshBots();
  refreshAnticheat();
  refreshMenuTrack();
  // 만든 곡 목록은 곡 데이터까지 담겨 무겁다 — 폴링하지 않고 처음 한 번만 받는다(저장 · 지우기는 편집기가 목록을 직접 고친다).
  if (!songsRequested) {
    songsRequested = true;
    songEditor.refresh();
  }
}

function startPolling() {
  refreshAll();
  pollTimer = setInterval(refreshAll, REFRESH_MS);
}

function stopPolling() {
  if (pollTimer) clearInterval(pollTimer);
  pollTimer = null;
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

// ── 밸런스(사용자 요청 — "관리자 페이지에서 wkjwjn 계정이 밸런스 패치 할수 있게. 각 총별로 재장전 대기 시간, 발의 수, 범위,
// 데미지(얼굴 및 몸통), 1발당의 딜레이 등등. 또한 관리자 페이지에서 총 정보 다 알수 있게 ... 바꾸려면 정말로 바꾸시겠습니까? 가
// 뜨고, 실수 방지를 위해 확실합니까? 가 뜨면서 2차로 해야 인게임에 실제로 적용됨") ─────────────────────────────────────────────
//
// WEAPONS는 지금 값(기본값 + 지금까지의 패치), BASE_WEAPONS는 패치 전 기본값이다(둘 다 /src/config.js). 고친 값은 적용하기 전까지
// balPending에만 있다 — 여러 무기를 한 번에 고쳐 패치 하나로 보낼 수 있다. 적용은 3. 서버/balance.py가 검사 · 기록하고, 돌려준
// 상태로 이 페이지의 WEAPONS도 같은 자리에서 고친다(게임과 같은 applyOverrides).
const SLOT_NAMES = { 1: "1번 슬롯", 2: "2번 슬롯", 3: "3번 슬롯" };
const BAL_VERDICT = { buff: { cls: "vBuff", label: "버프", mark: "▲" }, nerf: { cls: "vNerf", label: "너프", mark: "▼" }, adjust: { cls: "vAdjust", label: "조정", mark: "−" } };
const balPending = new Map(); // "무기|칸" → { weapon, path, before, after }
let balSelected = null;

// 이 사람에게 보여 줄 무기 — 정식 출시 전 무기(adminOnly)는 관리자만.
function visibleWeaponIds() {
  return Object.keys(WEAPONS).filter((id) => isAdmin || !WEAPONS[id].adminOnly);
}

// 판정 없이 쏘면 바로 맞는 총(사거리 칸이 없으면 끝없이 닿는다) — 이런 총에는 "범위" 칸을 새로 넣을 수 있게 보여 준다.
function isHitscanGun(def) {
  return !def.melee && !def.throwable && !def.placeable && !def.projectile && !def.flameRadius &&
    (def.bodyDamage !== undefined || def.damageFalloff !== undefined);
}

// 무기 하나에서 바꿀 수 있는 칸 — 기본값 · 지금 값에 있는 숫자 칸 전부, 범위가 없는 총이면 "범위"를 하나 더.
function balanceFields(id) {
  const paths = new Set([...numericPaths(BASE_WEAPONS[id]), ...numericPaths(WEAPONS[id])]);
  if (isHitscanGun(WEAPONS[id])) paths.add("range");
  return [...paths].sort((a, b) => statOrder(a) - statOrder(b));
}

function balKey(weapon, path) { return `${weapon}|${path}`; }
function pendingValue(weapon, path) { return balPending.get(balKey(weapon, path))?.after; }

// 값 하나를 표에 쓸 글자로. 범위가 없는 총은 "무제한".
function balText(id, path, value) {
  if (value === undefined || value === null) return path === "range" && isHitscanGun(WEAPONS[id]) ? "무제한" : "—";
  return formatStatValue(value, statInfo(path).unit);
}

function arrowHtml(dir) {
  const kind = dir > 0 ? "buff" : dir < 0 ? "nerf" : "adjust";
  return `<span class="vMark ${BAL_VERDICT[kind].cls}">${BAL_VERDICT[kind].mark}</span>`;
}

// ── 총 정보 표 ──
// 칸 하나 — 지금 값(고치는 중이면 새 값). 기본값과 다르면 점, 고치는 중이면 노란 칸.
function infoCell(id, path, valueOf = (def) => getPath(def, path)) {
  const current = valueOf(WEAPONS[id]);
  const base = valueOf(BASE_WEAPONS[id]);
  const pending = pendingValue(id, path);
  const shown = pending ?? current;
  const cls = ["num", pending !== undefined ? "pendingCell" : "", current !== base ? "patchedCell" : ""].filter(Boolean).join(" ");
  const title = current !== base ? ` title="기본값 ${escapeHtml(balText(id, path, base))}"` : "";
  return `<td class="${cls}"${title}>${escapeHtml(balText(id, path, shown))}</td>`;
}

function renderWeaponInfo() {
  const body = el("weaponInfoBody");
  if (!body) return;
  const ids = visibleWeaponIds().sort((a, b) => (WEAPONS[a].slot ?? 9) - (WEAPONS[b].slot ?? 9));
  body.innerHTML = ids.map((id) => {
    const def = WEAPONS[id];
    // 몸통 · 얼굴 칸 — 산탄총처럼 거리에 따라 줄면 가까울 때 값, 수류탄 · 지뢰처럼 한 가지 피해뿐이면 그 값.
    const bodyPath = def.bodyDamage !== undefined ? "bodyDamage" : def.damageFalloff ? "damageFalloff.bodyNear" : def.damage !== undefined ? "damage" : def.explosionDamage !== undefined ? "explosionDamage" : "bodyDamage";
    const headPath = def.headDamage !== undefined ? "headDamage" : def.damageFalloff ? "damageFalloff.headNear" : "headDamage";
    const dps = maxDpsOf(applyPendingTo(id));
    return `<tr data-weapon="${escapeHtml(id)}" class="${balSelected === id ? "selected" : ""}${isAdmin ? " pickable" : ""}">` +
      `<td><b>${escapeHtml(def.name ?? id)}</b>${def.adminOnly ? ' <span class="tagSmall">출시 전</span>' : ""}</td>` +
      `<td>${escapeHtml(SLOT_NAMES[def.slot] ?? "-")}</td>` +
      infoCell(id, bodyPath) + infoCell(id, headPath) +
      infoCell(id, "fireDelay") + infoCell(id, "reloadTime") + infoCell(id, "reloadChunk") + infoCell(id, "maxAmmo") + infoCell(id, "range") +
      `<td class="num">${dps === null ? "—" : dps.toFixed(1)}</td></tr>`;
  }).join("");
}

el("weaponInfoBody")?.addEventListener("click", (e) => {
  const row = e.target.closest("tr[data-weapon]");
  if (!row || !isAdmin) return;
  selectBalanceWeapon(row.dataset.weapon);
  el("balanceEditCard").scrollIntoView({ behavior: "smooth", block: "start" });
});

// 고치는 중인 값을 얹은 무기 정의(복사본) — 1초당 최대 피해 · 안티치트 한도 계산용.
function applyPendingTo(id) {
  const fields = {};
  for (const c of balPending.values()) if (c.weapon === id) fields[c.path] = c.after;
  if (!Object.keys(fields).length) return WEAPONS[id];
  const copy = JSON.parse(JSON.stringify(WEAPONS[id]));
  applyOverrides({ [id]: copy }, { [id]: fields });
  return copy;
}

// ── 고치기 ──
function renderBalancePicker() {
  const picker = el("balWeaponPicker");
  if (!picker) return;
  const ids = visibleWeaponIds();
  picker.innerHTML = [1, 2, 3].map((slot) => {
    const chips = ids.filter((id) => WEAPONS[id].slot === slot).map((id) => {
      const count = [...balPending.values()].filter((c) => c.weapon === id).length;
      return `<button type="button" class="balChipBtn${balSelected === id ? " on" : ""}" data-weapon="${escapeHtml(id)}">` +
        `${escapeHtml(WEAPONS[id].name ?? id)}${count ? `<span class="balChipCount">${count}</span>` : ""}</button>`;
    }).join("");
    return chips ? `<div class="balSlot"><span class="balSlotLabel">${SLOT_NAMES[slot]}</span>${chips}</div>` : "";
  }).join("");
}

el("balWeaponPicker")?.addEventListener("click", (e) => {
  const chip = e.target.closest("[data-weapon]");
  if (chip) selectBalanceWeapon(chip.dataset.weapon);
});

function selectBalanceWeapon(id) {
  balSelected = id;
  renderBalancePicker();
  renderBalanceFields();
  renderWeaponInfo();
}

function renderBalanceFields() {
  const body = el("balFieldsBody");
  const title = el("balFieldsTitle");
  if (!body) return;
  if (!balSelected) {
    title.textContent = "위에서 무기를 고르세요";
    body.innerHTML = "";
    return;
  }
  const id = balSelected;
  title.textContent = `${WEAPONS[id].name ?? id} — 칸 ${balanceFields(id).length}개`;
  body.innerHTML = balanceFields(id).map((path) => {
    const info = statInfo(path);
    const base = getPath(BASE_WEAPONS[id], path);
    const current = getPath(WEAPONS[id], path);
    const pending = pendingValue(id, path);
    return `<tr data-path="${escapeHtml(path)}"${pending !== undefined ? ' class="pendingRow"' : ""}>` +
      `<td>${escapeHtml(info.name)}${info.dir === 0 ? ' <span class="tagSmall">방향 없음</span>' : ""}<span class="meta">${escapeHtml(path)}</span></td>` +
      `<td class="num">${escapeHtml(balText(id, path, base))}</td>` +
      `<td class="num${current !== base ? " patchedCell" : ""}">${escapeHtml(balText(id, path, current))}</td>` +
      `<td class="num"><input type="number" class="balInput" min="0" step="any" value="${pending ?? ""}" placeholder="${escapeHtml(balText(id, path, current))}"></td>` +
      `<td class="balDelta">${pending !== undefined ? deltaHtml({ path, before: current ?? null, after: pending }) : ""}</td></tr>`;
  }).join("");
}

// 바뀌는 정도 — "▲ +2" 같은 꼴. 방향이 있으면 초록/빨강, 없으면 회색.
function deltaHtml(change) {
  const dir = changeDirection(change);
  if (change.before === null || change.before === undefined) return `${arrowHtml(0)}<span class="vNew">새로 넣음</span>`;
  const diff = Math.round((change.after - change.before) * 10000) / 10000;
  return `${arrowHtml(dir)}<span class="${BAL_VERDICT[dir > 0 ? "buff" : dir < 0 ? "nerf" : "adjust"].cls}">${diff > 0 ? "+" : ""}${diff}</span>`;
}

el("balFieldsBody")?.addEventListener("input", (e) => {
  const input = e.target.closest(".balInput");
  if (!input || !balSelected) return;
  const path = input.closest("tr").dataset.path;
  const key = balKey(balSelected, path);
  const current = getPath(WEAPONS[balSelected], path);
  const value = input.value.trim() === "" ? NaN : Number(input.value);
  if (!Number.isFinite(value) || value < 0 || value === current) balPending.delete(key);
  else balPending.set(key, { weapon: balSelected, path, before: current ?? null, after: value });
  // 그 줄만 다시 그린다 — 표 전체를 다시 그리면 입력 중인 칸의 커서가 날아간다.
  const row = input.closest("tr");
  const change = balPending.get(key);
  row.classList.toggle("pendingRow", Boolean(change));
  row.querySelector(".balDelta").innerHTML = change ? deltaHtml(change) : "";
  renderBalancePicker();
  renderBalancePending();
  renderWeaponInfo();
});

// 적용하기 전에 모아 둔 변경 — 무기별로 묶어 판정(버프/너프/조정)과 함께.
function pendingByWeapon() {
  const byWeapon = new Map();
  for (const c of balPending.values()) {
    if (!byWeapon.has(c.weapon)) byWeapon.set(c.weapon, []);
    byWeapon.get(c.weapon).push(c);
  }
  return byWeapon;
}

// 차례는 게임 패치 노트의 "밸런스" 탭과 같다 — 버프 → 너프 → 조정(사용자 확정), 한 무기 안의 칸도 ▲ → ▼ → −.
const VERDICT_RANK = { buff: 0, nerf: 1, adjust: 2 };
const dirRank = (c) => { const d = changeDirection(c); return d > 0 ? 0 : d < 0 ? 1 : 2; };
function changeListHtml(byWeapon, { compact = false } = {}) {
  const groups = [...byWeapon]
    .map(([id, changes]) => [id, [...changes].sort((a, b) => dirRank(a) - dirRank(b))])
    .sort((a, b) => VERDICT_RANK[verdictOf(a[1])] - VERDICT_RANK[verdictOf(b[1])]);
  return groups.map(([id, changes]) => {
    const v = BAL_VERDICT[verdictOf(changes)];
    const head = `<div class="balListHead"><b>${escapeHtml(WEAPONS[id]?.name ?? id)}</b><span class="vPill ${v.cls}">${v.mark} ${v.label}</span>${compact ? `<span class="meta">${changes.length}칸</span>` : ""}</div>`;
    if (compact) return `<div class="balListWeapon">${head}</div>`;
    const rows = changes.map((c) => {
      const info = statInfo(c.path);
      return `<li>${arrowHtml(changeDirection(c))}<span class="balListStat">${escapeHtml(info.name)}</span>` +
        `<span class="balListFrom">${escapeHtml(balText(c.weapon, c.path, c.before))}</span> → <b>${escapeHtml(balText(c.weapon, c.path, c.after))}</b></li>`;
    }).join("");
    return `<div class="balListWeapon">${head}<ul>${rows}</ul></div>`;
  }).join("");
}

function renderBalancePending() {
  const box = el("balPending");
  if (!box) return;
  const byWeapon = pendingByWeapon();
  el("balApplyButton").disabled = balPending.size === 0;
  el("balApplyButton").textContent = balPending.size ? `적용하기 (${byWeapon.size}개 무기 · ${balPending.size}칸)` : "적용하기";
  box.innerHTML = balPending.size
    ? `<p class="balPendingTitle">이번 패치에 들어갈 변경</p>${changeListHtml(byWeapon)}`
    : "";
}

el("balResetButton")?.addEventListener("click", () => {
  balPending.clear();
  setStatusText("balStatus", "");
  renderBalanceView();
});

function setStatusText(id, text, kind = "") {
  const node = el(id);
  node.textContent = text;
  node.className = `status${kind ? ` ${kind}` : ""}`;
}

// ── 두 번 확인 ──
// 1단계 "정말로 바꾸시겠습니까?" — 바뀌는 칸을 전부 보여 준다. 2단계 "확실합니까?" — 실수 방지로 한 번 더, 무기별 판정만.
// 두 번째에서 확인을 눌러야만 서버로 보낸다.
let balConfirmStep = 0;
function openBalanceConfirm(step) {
  balConfirmStep = step;
  const byWeapon = pendingByWeapon();
  el("balConfirmStep").textContent = `${step} / 2단계 확인`;
  if (step === 1) {
    el("balConfirmTitle").textContent = "정말로 바꾸시겠습니까?";
    el("balConfirmText").textContent = `무기 ${byWeapon.size}개의 ${balPending.size}칸을 아래처럼 바꿉니다.`;
    el("balConfirmList").innerHTML = changeListHtml(byWeapon);
    el("balConfirmOk").textContent = "바꾸기";
    el("balConfirmOk").className = "";
  } else {
    el("balConfirmTitle").textContent = "확실합니까?";
    el("balConfirmText").textContent = "실수 방지를 위해 한 번 더 확인합니다 — 누르는 즉시 인게임에 적용됩니다(매치 중인 사람은 로비로 돌아온 뒤).";
    el("balConfirmList").innerHTML = changeListHtml(byWeapon, { compact: true });
    el("balConfirmOk").textContent = "네, 인게임에 적용합니다";
    el("balConfirmOk").className = "danger";
  }
  el("balConfirm").hidden = false;
  el("balConfirmOk").focus();
}
function closeBalanceConfirm() {
  balConfirmStep = 0;
  el("balConfirm").hidden = true;
}

el("balApplyButton")?.addEventListener("click", () => {
  if (!isAdmin || balPending.size === 0) return;
  setStatusText("balStatus", "");
  openBalanceConfirm(1);
});
el("balConfirmCancel")?.addEventListener("click", closeBalanceConfirm);
el("balConfirm")?.addEventListener("click", (e) => { if (e.target === el("balConfirm")) closeBalanceConfirm(); });
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && balConfirmStep) closeBalanceConfirm(); });
el("balConfirmOk")?.addEventListener("click", async () => {
  if (balConfirmStep === 1) {
    openBalanceConfirm(2);
    return;
  }
  if (balConfirmStep !== 2) return;
  const button = el("balConfirmOk");
  button.disabled = true;
  try {
    const state = await request("/api/admin/balance", {
      method: "POST",
      body: { changes: [...balPending.values()], note: el("balNoteInput").value, limits: balanceLimits() },
    });
    applyOverrides(WEAPONS, state.overrides);
    setBalanceState(state);
    balPending.clear();
    el("balNoteInput").value = "";
    closeBalanceConfirm();
    setStatusText("balStatus", `적용했습니다 — 밸런스 패치 #${state.rev}. 게임은 몇 초 안에(매치 중이면 로비로 돌아온 뒤) 새 값을 씁니다.`, "ok");
    renderBalanceView();
  } catch (err) {
    closeBalanceConfirm();
    setStatusText("balStatus", err.message, "error");
  } finally {
    button.disabled = false;
  }
});

// 안티치트 한도 — 이번 패치를 얹은 무기 표 전체에서 한 방 최대 피해 · 1초당 최대 피해 · 1초당 최대 피격 수를 계산해 함께
// 보낸다. 서버(balance.py의 damage_caps)가 여유를 두고 한도를 그만큼 넓힌다 — 피해를 올렸는데 정상 공격이 치트로 막히지 않게.
const DAMAGE_FIELD_NAMES = new Set(["bodyDamage", "headDamage", "damage", "explosionDamage", "backstabDamage", "body", "head", "bodyNear", "bodyFar", "headNear", "headFar"]);
function balanceLimits() {
  let single = 0;
  let perSecond = 0;
  let hitsPerSecond = 0;
  for (const id of Object.keys(WEAPONS)) {
    const def = applyPendingTo(id);
    for (const path of numericPaths(def)) {
      if (DAMAGE_FIELD_NAMES.has(path.split(".").pop())) single = Math.max(single, getPath(def, path));
    }
    perSecond = Math.max(perSecond, maxDpsOf(def) ?? 0);
    const burst = def.burstCount ?? 1;
    const period = def.cooldown ?? (burst > 1 ? (burst - 1) * (def.burstFireDelay ?? def.fireDelay) + def.fireDelay : def.fireDelay);
    if (period > 0) hitsPerSecond = Math.max(hitsPerSecond, (burst * (def.pelletsPerShot ?? 1)) / period);
  }
  return { single, perSecond, hitsPerSecond };
}

// ── 기록 ──
function renderBalanceHistory() {
  const box = el("balHistory");
  if (!box) return;
  const patches = balanceState.patches
    .map((p) => ({ ...p, changes: p.changes.filter((c) => isAdmin || !WEAPONS[c.weapon]?.adminOnly) }))
    .filter((p) => p.changes.length);
  if (!patches.length) {
    box.innerHTML = '<p class="empty">아직 밸런스 패치가 없습니다.</p>';
    return;
  }
  box.innerHTML = patches.map((p) => {
    const byWeapon = new Map();
    for (const c of p.changes) {
      if (!byWeapon.has(c.weapon)) byWeapon.set(c.weapon, []);
      byWeapon.get(c.weapon).push(c);
    }
    return `<div class="balHistoryItem"><div class="balHistoryHead"><b>밸런스 패치 #${p.id}</b>` +
      `<span class="meta">${escapeHtml(new Date(p.at).toLocaleString("ko-KR"))}</span></div>` +
      (p.note ? `<p class="balHistoryNote">${escapeHtml(p.note)}</p>` : "") +
      `<div class="balHistoryList">${changeListHtml(byWeapon)}</div></div>`;
  }).join("");
}

function renderBalanceView() {
  if (balSelected && !visibleWeaponIds().includes(balSelected)) balSelected = null;
  if (!balSelected && isAdmin) balSelected = visibleWeaponIds()[0] ?? null;
  renderWeaponInfo();
  renderBalancePicker();
  renderBalanceFields();
  renderBalancePending();
  renderBalanceHistory();
}

// 무기 칩 목록은 한 번만 그린다 — WEAPONS는 고정이라 폴링으로 다시 그릴 이유가 없고,
// 다시 그리면 관리자가 골라 둔 체크가 풀린다.
renderBundleWeaponPicker();
renderMenuTracks(); // 곡 목록은 고정이라 한 번만 그린다(선택 표시는 refreshMenuTrack이 갱신)

tryResumeSession();
