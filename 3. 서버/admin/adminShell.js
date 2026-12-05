// 관리자 페이지의 틀 — 왼쪽 메뉴로 화면을 나누고, 상단 상태줄을 채우고, Ctrl+K 빠른 이동을 맡는다. 기능은 전부 admin.js에
// 있고 이 파일은 화면을 고르기만 한다. admin.js가 그린 값을 고치지 않고 읽어 오므로 admin.js는 이 파일을 모른다.

const el = (id) => document.getElementById(id);
const views = [...document.querySelectorAll(".view")];
const navItems = [...document.querySelectorAll(".navItem")];
const STORE_KEY = "duels.admin.view";

function usable(id) {
  const item = navItems.find((n) => n.dataset.view === id);
  return item && !item.hidden;
}
function showView(id) {
  if (!usable(id)) id = "overview";
  for (const view of views) view.hidden = view.dataset.view !== id;
  for (const item of navItems) item.classList.toggle("active", item.dataset.view === id);
  const item = navItems.find((n) => n.dataset.view === id);
  el("viewTitle").textContent = item.querySelector(".navLabel").textContent;
  el("viewSub").textContent = item.dataset.sub;
  document.title = `${el("viewTitle").textContent} · DUELS Control`;
  window.scrollTo(0, 0);
  if (location.hash !== `#${id}`) history.replaceState(null, "", `#${id}`);
  try { localStorage.setItem(STORE_KEY, id); } catch { /* 저장을 못 해도 화면은 돈다 */ }
}
for (const item of navItems) item.addEventListener("click", () => showView(item.dataset.view));

// 처음 고를 화면 — 주소의 #, 지난번 화면, 현황 순서. 역할(관리자 여부)이 정해진 뒤에야 메뉴가 보이므로 그때 고른다.
function firstView() {
  let saved = null;
  try { saved = localStorage.getItem(STORE_KEY); } catch { /* 없으면 현황 */ }
  showView(location.hash.slice(1) || saved || "overview");
}
new MutationObserver(() => { if (!el("dashboard").hidden) firstView(); })
  .observe(el("dashboard"), { attributes: true, attributeFilter: ["hidden"] });
window.addEventListener("hashchange", () => showView(location.hash.slice(1)));
if (!el("dashboard").hidden) firstView();

// 상단 상태줄 — 현황 화면의 값을 그대로 옮겨 온다. 어느 화면에 있어도 서버 상태가 보여야 한다.
function mirror(from, to) {
  const copy = () => { to.textContent = from.textContent; };
  new MutationObserver(copy).observe(from, { childList: true, characterData: true, subtree: true });
  copy();
}
mirror(el("statOnline"), el("topOnline"));
mirror(el("statMatch"), el("topMatch"));
const badge = el("pauseBadge");
function copyServerState() {
  const paused = badge.classList.contains("paused");
  el("topServer").classList.toggle("paused", paused);
  el("topServer").classList.toggle("ok", badge.classList.contains("ok"));
  el("topServerText").textContent = paused ? "일시정지 중" : badge.classList.contains("ok") ? "정상 운영" : "확인 중";
  setBadge("ops", paused ? "!" : "");
}
new MutationObserver(copyServerState).observe(badge, { attributes: true, childList: true });
copyServerState();

// 메뉴 숫자 — 손봐야 할 일이 있는 곳을 메뉴에서 바로 알린다.
function setBadge(view, text) {
  const node = navItems.find((n) => n.dataset.view === view)?.querySelector(".navBadge");
  if (!node) return;
  node.textContent = text;
  node.hidden = !text;
}
// "계정" 배지 — 안티치트에 걸린 계정 수 + 처리 전 신고 수(신고함, admin.js의 renderReports가 data-open에 적는다).
function copyAnticheat() {
  const flagged = el("anticheatList").querySelectorAll(".acRow").length + (Number(el("reportList").dataset.open) || 0);
  setBadge("accounts", flagged ? String(flagged) : "");
}
new MutationObserver(copyAnticheat).observe(el("anticheatList"), { childList: true });
new MutationObserver(copyAnticheat).observe(el("reportList"), { childList: true, attributes: true, attributeFilter: ["data-open"] });

// 로그인한 사람 — 이름 첫 글자를 동그라미에 넣는다.
function copyUser() { el("whoamiAvatar").textContent = el("whoamiLabel").textContent.trim().charAt(0).toUpperCase(); }
new MutationObserver(copyUser).observe(el("whoamiLabel"), { childList: true });

// ── 빠른 이동 ─────────────────────────────────────────────────────────────
const palette = el("palette");
const input = el("paletteInput");
const list = el("paletteList");
let results = [];
let cursor = 0;

function entries() {
  return [...document.querySelectorAll(".view .card")].filter((card) => !card.hidden).map((card) => ({
    card,
    view: card.closest(".view").dataset.view,
    title: card.querySelector("h2").textContent,
    sub: card.querySelector(".cardSub")?.textContent ?? "",
    group: navItems.find((n) => n.dataset.view === card.closest(".view").dataset.view).querySelector(".navLabel").textContent,
  }));
}
function renderPalette() {
  const q = input.value.trim().toLowerCase();
  results = entries().filter((e) => !q || `${e.title} ${e.sub} ${e.group}`.toLowerCase().includes(q));
  cursor = Math.min(cursor, Math.max(0, results.length - 1));
  list.replaceChildren(...results.map((e, i) => {
    const row = document.createElement("li");
    row.className = i === cursor ? "on" : "";
    const title = document.createElement("span");
    title.textContent = e.title;
    const group = document.createElement("small");
    group.textContent = e.group;
    row.append(title, group);
    row.addEventListener("mousemove", () => {
      if (cursor === i) return;
      cursor = i;
      renderPalette();
    });
    row.addEventListener("click", () => jump(e));
    return row;
  }));
  if (!results.length) {
    const none = document.createElement("li");
    none.className = "none";
    none.textContent = "찾는 기능이 없습니다";
    list.append(none);
  }
}
function openPalette() {
  input.value = "";
  cursor = 0;
  palette.hidden = false;
  renderPalette();
  input.focus();
}
function closePalette() { palette.hidden = true; }
function jump(entry) {
  closePalette();
  showView(entry.view);
  entry.card.scrollIntoView({ block: "center" });
  entry.card.classList.remove("flash");
  void entry.card.offsetWidth;
  entry.card.classList.add("flash");
}
el("paletteButton").addEventListener("click", openPalette);
input.addEventListener("input", () => {
  cursor = 0;
  renderPalette();
});
palette.addEventListener("mousedown", (e) => { if (e.target === palette) closePalette(); });
window.addEventListener("keydown", (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k" && !el("dashboard").hidden && !el("paletteButton").hidden) {
    e.preventDefault();
    if (palette.hidden) openPalette();
    else closePalette();
    return;
  }
  if (palette.hidden) return;
  if (e.key === "Escape") closePalette();
  else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
    e.preventDefault();
    const step = e.key === "ArrowDown" ? 1 : -1;
    cursor = results.length ? (cursor + step + results.length) % results.length : 0;
    renderPalette();
  } else if (e.key === "Enter" && results[cursor]) jump(results[cursor]);
});
