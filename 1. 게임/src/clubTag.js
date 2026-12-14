// 클럽 태그(0. 설계/17. 클럽.md "태그") — 사용자 요청: "클럽에 필수 앞 닉네임을 써놓으면, 그 클럽에 가입하였을때 강제로
// 닉네임 앞에 예시로: WAK/ 원래 닉네임으로 표기된다". 클럽장이 태그를 정해 두면 그 클럽 사람의 이름은 어디서든 "태그/ 이름"이다.
//
// 이름을 그리는 곳은 많다(매치 점수판 · 매치 성사 카드 · 리더보드 · 친구 · 방 · 전적 · 관전 · 클럽 · 신고 창 · 내 이름).
// 응답마다 태그를 싣는 대신, 화면에 그릴 때 displayName(이름)을 부르면 모르는 이름을 모아 서버에 한 번에 묻고
// (POST /api/club-tags, 3. 서버/clubs.py의 tag_map), 답이 오면 이미 그려 둔 이름(data-club-name이 붙은 요소)을 그 자리에서
// 고친다 — 각 화면이 다시 그리지 않아도 된다. 그래서 이름은 nameHtml(이름) 또는 setNameText(요소, 이름)으로 그린다.
// 아이디 자체(데이터 · data-user · 누를 때 쓰는 값)는 그대로 둔다 — 태그는 보이는 글자에만 붙는다.

//
// 테두리(0. 설계/21. 업적과 칭호.md "시즌 칭호와 테두리")도 같은 길로 묻는다 — 같은 응답의 frames(이름 → 단 테두리 id)를 받아,
// 이미 그려 둔 아바타(data-frame-user가 붙은 요소)의 테두리를 그 자리에서 고친다(frameOf · paintFrame).

//
// 멤버십 전용 마크(0. 설계/26. 멤버십.md)도 같은 응답의 marks(이름 → "premium" | "pro")로 받는다. 이름 요소에 data-member를 달면 CSS가
// 이름 바로 뒤에 마크를 그린다(::after) — 이름 글자를 고쳐 써도(textContent) 마크가 지워지지 않는다.

import { fetchClubTags } from "./api.js";
import { parseSeasonId } from "./achievements.js";

const TTL_MS = 2 * 60 * 1000; // 이만큼 지나면 다시 묻는다(가입 · 탈퇴 · 태그 변경이 다른 사람 화면에도 따라가게)
const RETRY_MS = 15 * 1000; // 묻다가 실패했으면 이만큼 뒤에 다시
const BATCH = 200; // 서버가 한 번에 받는 이름 수

const known = new Map(); // 이름 → { tag, frame, mark, at }
const MARKS = ["premium", "pro"];
const pinnedMarks = new Map(); // 내 마크 — 산 직후 서버 답(2분마다)보다 게임이 아는 값이 맞다
const effectiveMark = (name) => (pinnedMarks.has(name) ? pinnedMarks.get(name) : known.get(name)?.mark ?? "");
const entryOf = (name) => known.get(name) ?? { tag: "", frame: "", mark: "", at: 0 };

export function markOf(name) {
  if (typeof name !== "string" || !name) return "";
  want(name);
  return effectiveMark(name);
}

// 내 멤버십 마크를 고정한다(main.js — 프로필을 받을 때마다). "" — 없음.
export function pinMark(name, mark) {
  if (typeof name !== "string" || !name) return;
  const value = MARKS.includes(mark) ? mark : "";
  if (pinnedMarks.get(name) === value) return;
  pinnedMarks.set(name, value);
  repaint(new Set([name]));
}
const pending = new Set();
let flushTimer = 0;
let tokenOf = () => null;

// 로그인 토큰을 알려 준다(main.js) — 로그인 전에는 묻지 않고 이름만 그린다.
export function setClubTagToken(getter) {
  tokenOf = getter;
}

export const formatClubName = (name, tag) => (tag ? `${tag}/ ${name}` : name);

export function clubTagOf(name) {
  if (typeof name !== "string" || !name) return "";
  want(name);
  return known.get(name)?.tag ?? "";
}

export function displayName(name) {
  return formatClubName(name, clubTagOf(name));
}

export function nameHtml(name) {
  const safe = escapeHtml(name);
  const mark = markOf(name);
  return `<span class="clubName" data-club-name="${safe}"${mark ? ` data-member="${mark}"` : ""}>${escapeHtml(displayName(name))}</span>`;
}

// ── 테두리 ──
// 내 테두리는 서버 답보다 게임이 아는 값이 맞다(바꾼 직후 저장이 닿기 전에 서버가 옛 값을 줄 수 있다) — pinFrame으로 고정해 둔다.
const pinnedFrames = new Map();
const effectiveFrame = (name) => (pinnedFrames.has(name) ? pinnedFrames.get(name) : known.get(name)?.frame ?? "");

export function frameOf(name) {
  if (typeof name !== "string" || !name) return "";
  want(name);
  return effectiveFrame(name);
}

export function pinFrame(name, frame) {
  if (typeof name !== "string" || !name) return;
  const value = typeof frame === "string" ? frame : "";
  if (pinnedFrames.get(name) === value) return;
  pinnedFrames.set(name, value);
  repaint(new Set([name]));
}

// 테두리 그림 — 아바타 안에 넣는 링(+ 큰 아바타에서만 보이는 "S1 PRO" 판). 모르는 id면 빈 글.
export function frameHtml(frameId) {
  const parsed = parseSeasonId(frameId);
  if (!parsed) return "";
  return `<i class="avFrame" data-frame="${parsed.honor}" aria-hidden="true"><i class="avFrameGlow"></i><b>S${parsed.season}</b></i>`;
}

// 아바타 요소의 테두리를 갈아 끼운다(없으면 뗀다).
export function paintFrame(el, frameId) {
  if (!el) return;
  el.querySelector(":scope > .avFrame")?.remove();
  const html = frameHtml(frameId);
  el.classList.toggle("framed", Boolean(html));
  if (html) el.insertAdjacentHTML("beforeend", html);
}

// 이 아바타는 그 사람의 테두리를 따라간다 — 지금 아는 값으로 그리고, 답이 오면 repaint가 고친다.
export function trackFrame(el, name) {
  if (!el) return;
  el.dataset.frameUser = name ?? "";
  paintFrame(el, frameOf(name ?? ""));
}

// 이미 아는 테두리를 바로 넣는다 — 매치 명단(서버가 frame을 싣는다).
export function rememberFrame(name, frame) {
  if (typeof name !== "string" || !name) return;
  const entry = known.get(name);
  const value = typeof frame === "string" ? frame : "";
  if (entry && entry.frame === value) return;
  known.set(name, { ...entryOf(name), frame: value, at: entry?.at ?? 0 });
  if (!pinnedFrames.has(name)) repaint(new Set([name]));
}

export function setNameText(el, name) {
  if (!el) return;
  el.dataset.clubName = name ?? "";
  el.textContent = displayName(name ?? "");
  paintMark(el, markOf(name ?? ""));
}

function paintMark(el, mark) {
  if (mark) el.dataset.member = mark;
  else delete el.dataset.member;
}

// 이미 아는 태그를 바로 넣는다 — 매치 명단(서버가 clubTag를 싣는다) · 내 클럽 구성원. 묻지 않고 곧장 그린다.
export function rememberClubTag(name, tag) {
  if (typeof name !== "string" || !name || typeof tag !== "string") return;
  const before = known.get(name)?.tag;
  known.set(name, { ...entryOf(name), tag, at: Date.now() });
  if (before !== tag) repaint(new Set([name]));
}

// 클럽에 들고 나거나 태그를 바꿨을 때(내 화면) — 다 잊고 지금 보이는 이름을 다시 묻는다.
export function refreshClubTags() {
  known.clear();
  for (const el of document.querySelectorAll("[data-club-name]")) want(el.dataset.clubName);
  for (const el of document.querySelectorAll("[data-frame-user]")) want(el.dataset.frameUser);
}

function want(name) {
  const entry = known.get(name);
  if (entry && Date.now() - entry.at < TTL_MS) return;
  if (pending.has(name)) return;
  pending.add(name);
  if (!flushTimer) flushTimer = setTimeout(flush, 60);
}

async function flush() {
  flushTimer = 0;
  const token = tokenOf();
  const names = [...pending].slice(0, BATCH);
  for (const n of names) pending.delete(n);
  if (!token || names.length === 0) {
    pending.clear();
    return;
  }
  // 답을 기다리는 동안 같은 이름을 또 묻지 않게 — 지금 값(없으면 "")을 방금 받은 것으로 둔다.
  const now = Date.now();
  for (const n of names) known.set(n, { ...entryOf(n), at: now });
  try {
    const res = await fetchClubTags(token, names);
    const changed = new Set();
    for (const n of names) {
      const tag = typeof res?.tags?.[n] === "string" ? res.tags[n] : "";
      const frame = typeof res?.frames?.[n] === "string" ? res.frames[n] : "";
      const mark = MARKS.includes(res?.marks?.[n]) ? res.marks[n] : "";
      const before = known.get(n);
      if (before?.tag !== tag || before?.frame !== frame || before?.mark !== mark) changed.add(n);
      known.set(n, { tag, frame, mark, at: Date.now() });
    }
    if (changed.size) repaint(changed);
  } catch {
    for (const n of names) known.set(n, { ...entryOf(n), at: now - TTL_MS + RETRY_MS });
  }
  if (pending.size && !flushTimer) flushTimer = setTimeout(flush, 60);
}

// 이미 그려 둔 이름을 새 태그로 고친다.
function repaint(names) {
  for (const el of document.querySelectorAll("[data-club-name]")) {
    const name = el.dataset.clubName;
    if (names.has(name)) {
      el.textContent = formatClubName(name, known.get(name)?.tag ?? "");
      paintMark(el, effectiveMark(name));
    }
  }
  for (const el of document.querySelectorAll("[data-frame-user]")) {
    const name = el.dataset.frameUser;
    if (names.has(name)) paintFrame(el, effectiveFrame(name));
  }
}

function escapeHtml(text) {
  return String(text ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}
