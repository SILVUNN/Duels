// 사격장 화면(0. 설계/19. 사격장.md) — 무기 고르기 창(B)과 왼쪽 위 기록판. 맵 · 과녁은 shootingRange.js, 판정 연결은 main.js다.
//
// 무기 고르기 창 — 슬롯별로 **모든 무기**가 카드로 늘어선다(상점과 같은 옆모습 그림 · 이름 · 보유/체험 · 피해 · 연사 · 탄창).
// 누르면 그 무기가 그 슬롯에 들어가고 손에 든 채 사격장으로 돌아간다. 창을 여는 동안 마우스가 풀린다(main.js가 이때의 잠금
// 풀림을 "사격장에서 나가기"로 보지 않는다).
// 기록판 — 지금 든 무기의 명중률 · 헤드샷 · DPS(연속 사격 구간) · 처치 시간(가득 찬 체력에서 처치까지, 최고 기록) · 누적 피해 ·
// 처치. 무기마다 따로 쌓이고 사격장을 나가면 사라진다 — 어디에도 저장하지 않는다.

import { t, translateWeaponName } from "./language.js";
import { WEAPONS } from "./config.js";

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const fmt = (n) => Number(n).toLocaleString("en-US");
// 이만큼 안 쏘면 DPS 구간이 새로 시작한다 — 느린 무기(스나이퍼 2초 등)도 연달아 쏘면 한 구간이 되게 무기의 발사 간격을 본다.
const engageGapMs = (id) => Math.max(2500, ((WEAPONS[id]?.fireDelay ?? 0) * 1.5 + 0.6) * 1000);
const newEngage = (id, now) => ({ id, start: now, last: now, damage: 0, hits: 0, firstHit: 0, firstDamage: 0, lastHit: 0 });

// 무기 한 장의 짧은 설명 — 총은 몸/머리 피해 · 연사 · 탄창, 나머지는 무엇을 하는 무기인지.
function weaponFacts(def) {
  const facts = [];
  if (def.heal) facts.push(t("rangeKindHeal", def.quickHeal ?? def.carefulHeal ?? 0));
  else if (def.speedBoost) facts.push(t("rangeKindBoost", def.speedBoost.amount, def.speedBoost.duration));
  else if (def.surfacePlace) facts.push(t("rangeKindNeedle", def.damage ?? 0)); // 바늘 — 붙여 두면 찌른다
  else if (def.placeable) facts.push(t("rangeKindPlace", def.explosionDamage ?? 0));
  else if (def.rootSeconds) facts.push(t("rangeKindRoot", def.rootSeconds));
  else if (def.throwable) facts.push(t("rangeKindThrow", def.damage ?? def.bodyDamage ?? 0));
  else if (def.launchSelf) facts.push(t("rangeKindLaunch", def.bodyDamage ?? 0));
  else {
    const pellets = def.pelletsPerShot ?? 1;
    const body = (def.bodyDamage ?? 0) * pellets;
    const head = (def.headDamage ?? def.bodyDamage ?? 0) * pellets;
    if (body) facts.push(def.melee ? t("rangeDmgMelee", body) : t("rangeDmg", body, head));
    if (def.fireDelay && !def.melee) facts.push(`${(1 / def.fireDelay).toFixed(1)}/s`);
    if (def.reloadChunk) facts.push(t("rangeMag", def.reloadChunk));
  }
  return facts;
}

export function createRangeUi({ renderThumbnails = null, getSlots, isOwned, currentIn, onPick, onClose }) {
  const picker = document.getElementById("rangePicker");
  const panel = document.getElementById("rangePanel");
  let thumbs = new Map();
  let thumbsAsked = false;
  let pickerOpen = false;

  // ── 기록 ──
  let stats = new Map(); // weaponId → { shots, hits, heads, damage, kills, bestTtk, lastTtk }
  let engage = newEngage(null, 0);
  let currentId = null;
  let renderQueued = false;
  const statFor = (id) => {
    let s = stats.get(id);
    if (!s) stats.set(id, (s = { shots: 0, hits: 0, heads: 0, damage: 0, kills: 0, bestTtk: null, lastTtk: null }));
    return s;
  };
  const queue = () => {
    if (renderQueued) return;
    renderQueued = true;
    requestAnimationFrame(() => {
      renderQueued = false;
      renderPanel();
    });
  };

  function noteShot(id, count = 1) {
    const now = performance.now();
    if (engage.id !== id || now - engage.last > engageGapMs(id)) engage = newEngage(id, now);
    engage.last = now;
    statFor(id).shots += count;
    queue();
  }
  function noteHit(id, amount, isHead) {
    const s = statFor(id);
    s.hits += 1;
    if (isHead) s.heads += 1;
    s.damage += amount;
    const now = performance.now();
    if (engage.id !== id || now - engage.last > engageGapMs(id)) engage = newEngage(id, now);
    if (engage.hits === 0) {
      engage.firstHit = now;
      engage.firstDamage = amount;
    }
    engage.hits += 1;
    engage.damage += amount;
    engage.lastHit = now;
    engage.last = Math.max(engage.last, now);
    queue();
  }
  function noteKill(id, ttk) {
    const s = statFor(id);
    s.kills += 1;
    if (ttk != null) {
      s.lastTtk = ttk;
      s.bestTtk = s.bestTtk == null ? ttk : Math.min(s.bestTtk, ttk);
    }
    queue();
  }
  function setWeapon(id) {
    currentId = id;
    queue();
  }
  function reset() {
    stats = new Map();
    engage = newEngage(null, 0);
    queue();
  }

  function renderPanel() {
    if (panel.hidden || !currentId) return;
    const def = WEAPONS[currentId];
    const s = statFor(currentId);
    const acc = s.shots ? Math.round((Math.min(s.hits, s.shots) / s.shots) * 100) : null;
    // DPS — 이번 연속 사격 구간의 첫 명중부터 마지막 명중까지 들어간 피해의 속도(첫 발은 출발점이라 빼고 센다). 두 발은 맞아야 보인다.
    const span = (engage.lastHit - engage.firstHit) / 1000;
    const dps = engage.id === currentId && engage.hits >= 2 && span > 0.01 ? Math.round((engage.damage - engage.firstDamage) / span) : null;
    // 처치 시간 — 한 발에 쓰러뜨렸으면 "한 방".
    const sec = (v) => (v == null ? "—" : v < 0.05 ? t("rangeOneShot") : t("rangeSec", v.toFixed(2)));
    const row = (label, value, sub = "") => `<div class="rgRow"><span>${esc(label)}</span><b>${value}</b>${sub ? `<small>${sub}</small>` : ""}</div>`;
    panel.innerHTML =
      `<div class="rgHead"><span class="rgEyebrow">SHOOTING RANGE</span>` +
        `<span class="rgOwn ${isOwned(currentId) ? "own" : "trial"}">${esc(isOwned(currentId) ? t("rangeOwned") : t("rangeTrial"))}</span></div>` +
      `<div class="rgName">${esc(translateWeaponName(currentId))}</div>` +
      `<div class="rgFacts">${weaponFacts(def).map((f) => `<span>${esc(f)}</span>`).join("")}</div>` +
      `<div class="rgGrid">` +
        row(t("rangeAccuracy"), acc == null ? "—" : `${acc}%`, s.shots ? `${fmt(Math.min(s.hits, s.shots))}/${fmt(s.shots)}` : "") +
        row(t("rangeHeadshots"), fmt(s.heads)) +
        row("DPS", dps == null ? "—" : fmt(dps)) +
        row(t("rangeTtk"), sec(s.lastTtk), s.bestTtk != null && s.bestTtk >= 0.05 ? esc(t("rangeBest", s.bestTtk.toFixed(2))) : "") +
        row(t("rangeDamage"), fmt(s.damage)) +
        row(t("rangeKills"), fmt(s.kills)) +
      `</div>` +
      `<div class="rgKeys">${t("rangeKeys")}</div>`;
  }

  // ── 무기 고르기 창 ──
  function renderPicker() {
    const slots = getSlots();
    const sections = [1, 2, 3].map((slot) => {
      const cards = slots[slot].map((id) => {
        const def = WEAPONS[id];
        const owned = isOwned(id);
        const on = currentIn(slot) === id;
        const thumb = thumbs.get(id);
        return (
          `<button type="button" class="rpCard${on ? " on" : ""}${thumb ? " hasThumb" : ""}" data-slot="${slot}" data-weapon="${id}"${thumb ? ` style="--thumb:url(&quot;${thumb}&quot;)"` : ""}>` +
            `<span class="rpArt" aria-hidden="true"></span>` +
            `<span class="rpName">${esc(translateWeaponName(id))}</span>` +
            `<span class="rpFacts">${weaponFacts(def).slice(0, 3).map((f) => `<i>${esc(f)}</i>`).join("")}</span>` +
            `<span class="rpTag ${owned ? "own" : "trial"}">${esc(owned ? t("rangeOwned") : t("rangeTrial"))}</span>` +
            (on ? `<span class="rpOn">${esc(t("rangeEquipped"))}</span>` : "") +
          `</button>`
        );
      }).join("");
      return `<section class="rpSlot"><h3><b>${slot}</b>${esc(t("rangeSlotName", slot))}</h3><div class="rpGrid">${cards}</div></section>`;
    }).join("");
    picker.innerHTML =
      `<div class="rpPanel" role="dialog" aria-labelledby="rpTitle">` +
        `<header class="rpHead"><div><span class="rpEyebrow">SHOOTING RANGE</span><h2 id="rpTitle">${esc(t("rangePickTitle"))}</h2>` +
          `<p>${esc(t("rangePickSub"))}</p></div>` +
          `<button type="button" class="rpClose matchmakingBtn">${esc(t("rangeBack"))}</button></header>` +
        `<div class="rpBody">${sections}</div>` +
      `</div>`;
  }

  function askThumbnails() {
    if (thumbsAsked || !renderThumbnails) return;
    thumbsAsked = true;
    setTimeout(() => {
      try {
        thumbs = renderThumbnails(Object.keys(WEAPONS));
      } catch {
        thumbs = new Map();
      }
      if (pickerOpen) renderPicker();
    }, 40);
  }

  picker.addEventListener("click", (e) => {
    e.stopPropagation();
    const card = e.target.closest(".rpCard");
    if (card) {
      closePicker();
      onPick(Number(card.dataset.slot), card.dataset.weapon);
      return;
    }
    if (e.target.closest(".rpClose") || e.target === picker) {
      closePicker();
      onClose();
    }
  });

  function openPicker() {
    pickerOpen = true;
    renderPicker();
    picker.hidden = false;
    askThumbnails();
  }
  function closePicker() {
    pickerOpen = false;
    picker.hidden = true;
  }

  return {
    get pickerOpen() { return pickerOpen; },
    openPicker,
    closePicker,
    showPanel(on) {
      panel.hidden = !on;
      if (on) queue();
    },
    noteShot,
    noteHit,
    noteKill,
    setWeapon,
    reset,
  };
}
