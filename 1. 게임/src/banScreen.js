// 밴 화면 — 랭크전에서 판마다 시작 전에 무기를 밴한다(사용자 확정 — 이제 모든 랭크, 봇 랭크전도. 0. 설계/4. 랭크 시스템.md
// "구역별 규칙", "1명이면 3개 밴, 2명이면 1명당 1개 밴은 필수, 나머지 1개는 아무나 밴 가능, 3명이면 각각 1개씩 밴. 단, 슬롯마다
// 1개씩만 밴 가능").
//
// 사용자 요청 — "좀 더 고급지게 밴 픽 화면 나오는거, 이것도 총 미리보기 같은게 나오면서, 그리고 훨씬 더 세련되게"로 다시 만들었다.
//   - 슬롯마다 한 줄, 무기는 그림 카드(상점 카드와 같은 옆모습 그림)로 늘어선다. 카드에 커서를 올리거나 고르면 오른쪽 진열대에서
//     그 무기가 3D로 돈다(상점 미리보기와 같은 것) — 아래에 수치 막대(피해량 · 연사 · 탄창 · 재장전).
//   - 밴이 들어가면 카드에 붉은 "BAN" 도장이 쾅 찍히고(소리도), 상대 팀의 밴은 끝난 뒤 하나씩 주황 도장으로 공개된다. 오른쪽에는
//     양 팀의 밴이 나란히 정리된다.
//   - 위쪽에는 이번 매치의 맵 · 3판2선의 몇 판째, 오른쪽 위에 줄어드는 고리 타이머(5초 남으면 붉게 뛴다).
//
// 양 팀이 동시에, 서로의 밴을 모른 채 고른다. 같은 팀의 밴은 서버가 바로바로 알려 주고(update), 상대 팀의 밴은 끝난 뒤에
// 공개된다(reveal). 규칙 검사·마감·못 고른 몫 채우기는 서버(봇 랭크전은 main.js)가 한다 — 이 화면은 받아 줄 수 있는 것만
// 누를 수 있게 막아 줄 뿐이다. WebGL(3D 미리보기 · 카드 그림)은 main.js가 만드는 함수를 받아 쓴다.

import { t, translateWeaponName } from "./language.js";
import { WEAPONS } from "./config.js";
import { playBanStamp } from "./uiSound.js";

const SLOTS = [1, 2, 3];
const RING = 2 * Math.PI * 28; // 타이머 고리 둘레(index.html의 원 반지름 28)
const REVEAL_STEP = 0.32; // 상대 밴 도장이 하나씩 찍히는 간격(초)

// 진열대 아래 수치 막대 — 상점(ui.js의 SHOP_STATS)과 같은 항목 · 같은 계산이다.
const STATS = [
  { key: "shopStatDamage", of: (w) => (w.bodyDamage ?? 0) * (w.pelletsPerShot ?? 1), text: (v) => String(v) },
  { key: "shopStatRate", of: (w) => (w.fireDelay ? 1 / w.fireDelay : 0), text: (v) => `${v.toFixed(1)}/s` },
  { key: "shopStatMag", of: (w) => w.maxAmmo ?? 0, text: (v) => String(v) },
  { key: "shopStatReload", of: (w) => w.reloadTime ?? 0, text: (v) => `${v}s`, lowIsGood: true },
];
for (const stat of STATS) stat.max = Math.max(...Object.values(WEAPONS).map(stat.of));

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

export function createBanScreen({ onBan, createPreview = null, renderThumbnails = null }) {
  const $ = (id) => document.getElementById(id);
  const root = $("banScreen");
  const gameEl = $("banGameLabel");
  const mapEl = $("banMapChip");
  const timerEl = $("banTimer");
  const timerNumEl = $("banTimerNum");
  const timerBarEl = $("banTimerBar");
  const hintEl = $("banHint");
  const rowsEl = $("banRows");
  const statusEl = $("banStatus");
  const confirmEl = $("banConfirm");
  const canvasEl = $("banPreviewCanvas");
  const stageStampEl = $("banPreviewStamp");
  const nameEl = $("banPreviewName");
  const metaEl = $("banPreviewMeta");
  const statsEl = $("banPreviewStats");
  const noteEl = $("banPreviewNote");
  const resultEl = $("banResult");
  const oursEl = $("banResultOurs");
  const theirsEl = $("banResultTheirs");
  const mapArtEl = $("banMapArt");
  const mapArtNameEl = $("banMapArtName");

  // { me, team: [이름...], slotWeapons, teamBans, enemyBans, selected: {slot, weapon}|null, pending, deadline, seconds, revealed }
  let state = null;
  let timer = null;
  let preview = null;
  let shown = null; // 진열대에 올라 있는 무기 { slot, weapon }
  const thumbs = new Map(); // 무기 id → 카드 그림(dataURL) — 한 번 찍으면 다시 찍지 않는다
  let cards = []; // { el, slot, weapon }
  const rowStates = new Map(); // 슬롯 → 줄머리의 "밴: …" 칸
  const stamped = new Set(); // 이미 도장을 찍은 카드 — 다시 그릴 때 도장 모션을 되풀이하지 않게

  // 서버가 보내는 teamBans의 키는 문자열("1")이다(JSON) — 숫자 슬롯으로 읽는다.
  const banOf = (bans, slot) => bans?.[slot] ?? bans?.[String(slot)] ?? null;

  function counts() {
    const out = Object.fromEntries(state.team.map((name) => [name, 0]));
    for (const slot of SLOTS) {
      const ban = banOf(state.teamBans, slot);
      if (ban?.by && ban.by in out) out[ban.by] += 1;
    }
    return out;
  }

  // 지금 내가 하나 더 밴할 수 있나 — 남은 칸이 "아직 하나도 못 한 다른 팀원 수" 이상이어야 한다(서버와 같은 규칙).
  function canBanMore() {
    const taken = SLOTS.filter((slot) => banOf(state.teamBans, slot)).length;
    if (taken >= 3) return false;
    const c = counts();
    const waiting = state.team.filter((name) => name !== state.me && c[name] === 0).length;
    return 3 - (taken + 1) >= waiting;
  }

  const banOwner = (slot, weapon) => {
    const ours = banOf(state.teamBans, slot)?.weapon === weapon;
    const theirs = state.revealed && banOf(state.enemyBans, slot)?.weapon === weapon;
    return { ours, theirs };
  };

  // 진열대 — 3D 미리보기, 이름, 수치 막대, 밴 상태 안내.
  function showPreview(slot, weapon) {
    shown = { slot, weapon };
    if (!preview && createPreview) {
      try {
        preview = createPreview(canvasEl);
        preview.setAccent?.(0xff4d5e);
      } catch {
        preview = null; // WebGL이 없으면 진열대는 이름과 수치만 보인다
      }
    }
    preview?.setWeapon(weapon);
    nameEl.textContent = translateWeaponName(weapon);
    metaEl.textContent = t("banSlotLabel", slot);
    const def = WEAPONS[weapon] ?? {};
    statsEl.innerHTML = STATS.filter((stat) => stat.of(def) > 0).map((stat) => {
      const value = stat.of(def);
      const fill = stat.lowIsGood ? 1 - (value / stat.max) * 0.86 : Math.sqrt(value / stat.max);
      return `<div class="shopStat"><span>${esc(t(stat.key))}</span><span class="shopStatBar"><i style="--v:${(fill * 100).toFixed(1)}%"></i></span><b>${stat.text(value)}</b></div>`;
    }).join("");
    const { ours, theirs } = state ? banOwner(slot, weapon) : { ours: false, theirs: false };
    stageStampEl.className = ours ? "bwStageStamp ours" : theirs ? "bwStageStamp theirs" : "bwStageStamp";
    noteEl.textContent = ours ? t("banPreviewOurs") : theirs ? t("banPreviewTheirs") : t("banPreviewNote");
  }

  function applyThumb(card) {
    const url = thumbs.get(card.weapon);
    if (url) card.el.querySelector(".bwThumb").style.setProperty("--thumb", `url('${url}')`);
  }

  // 카드 그림은 화면을 연 다음 틈에 한 번 찍는다(상점 카드와 같은 함수) — 찍는 동안 화면이 멈춰 보이지 않게.
  function ensureThumbs() {
    if (!renderThumbnails || !state) return;
    const ids = [...new Set(SLOTS.flatMap((slot) => state.slotWeapons[slot]))].filter((id) => !thumbs.has(id));
    if (!ids.length) return;
    setTimeout(() => {
      try {
        for (const [id, url] of renderThumbnails(ids, { width: 220, height: 120 })) thumbs.set(id, url);
      } catch {
        return; // 그림이 실패해도 카드는 이름으로 동작한다
      }
      for (const card of cards) applyThumb(card);
      // 공개 정리 칸은 다시 그리지 않고 그림만 채운다 — 다시 그리면 하나씩 들어오는 모션이 처음부터 되풀이된다.
      for (const mini of resultEl.querySelectorAll(".bwMini[data-weapon]")) {
        const url = thumbs.get(mini.dataset.weapon);
        if (url) mini.querySelector("i").style.setProperty("--thumb", `url('${url}')`);
      }
    }, 30);
  }

  function build() {
    rowsEl.innerHTML = "";
    cards = [];
    rowStates.clear();
    stamped.clear();
    SLOTS.forEach((slot, rowIndex) => {
      const row = document.createElement("section");
      row.className = "bwRow";
      row.style.setProperty("--row", rowIndex);
      row.innerHTML = `<div class="bwRowHead"><span class="bwSlotNo">${slot}</span><span class="bwSlotName">${esc(t("banSlotLabel", slot))}</span><span class="bwRowState"></span></div><div class="bwCards"></div>`;
      rowStates.set(slot, row.querySelector(".bwRowState"));
      const list = row.querySelector(".bwCards");
      state.slotWeapons[slot].forEach((weapon, i) => {
        const el = document.createElement("button");
        el.type = "button";
        el.className = "bwCard";
        el.style.setProperty("--i", i);
        el.style.setProperty("--row", rowIndex);
        el.innerHTML = `<span class="bwThumb"></span><span class="bwName">${esc(translateWeaponName(weapon))}</span><span class="bwTag"></span><span class="bwStamp">BAN</span>`;
        const card = { el, slot, weapon };
        // 잠긴 카드도 커서를 올리면 진열대에 보인다 — 그래서 disabled 대신 표시(locked)로 막는다(disabled 버튼은 마우스 사건이 안 온다).
        el.addEventListener("mouseenter", () => showPreview(slot, weapon));
        el.addEventListener("mouseleave", () => {
          const sel = state?.selected;
          if (sel) showPreview(sel.slot, sel.weapon);
        });
        el.addEventListener("click", (e) => {
          e.stopPropagation();
          if (!state || el.classList.contains("locked")) return;
          state.selected = { slot, weapon };
          showPreview(slot, weapon);
          render();
        });
        el.addEventListener("dblclick", (e) => { // 두 번 누르면 바로 밴
          e.stopPropagation();
          if (state?.selected?.slot === slot && state.selected.weapon === weapon && !confirmEl.disabled) confirmEl.click();
        });
        applyThumb(card);
        cards.push(card);
        list.append(el);
      });
      rowsEl.append(row);
    });
  }

  function stamp(card, kind, delay = 0) {
    const key = `${kind}:${card.slot}:${card.weapon}`;
    if (stamped.has(key)) return;
    stamped.add(key);
    card.el.style.setProperty("--stampDelay", `${delay}s`);
    card.el.classList.remove("stampIn");
    void card.el.offsetWidth;
    card.el.classList.add("stampIn");
    setTimeout(() => playBanStamp(kind === "theirs"), delay * 1000);
  }

  function miniHtml(ban, enemy, i) {
    if (!ban) return "";
    const url = thumbs.get(ban.weapon);
    const by = enemy ? "" : ban.by ?? t("banAuto");
    return `<div class="bwMini${enemy ? " enemy" : ""}" data-weapon="${esc(ban.weapon)}" style="--d:${(enemy ? 0.15 + i * REVEAL_STEP : 0).toFixed(2)}s"><i${url ? ` style="--thumb:url('${url}')"` : ""}></i><b>${esc(translateWeaponName(ban.weapon))}</b>${by ? `<em>${esc(by)}</em>` : ""}</div>`;
  }
  function renderResult() {
    if (!state?.revealed || state.resultDrawn) return;
    state.resultDrawn = true;
    oursEl.innerHTML = SLOTS.map((slot, i) => miniHtml(banOf(state.teamBans, slot), false, i)).join("");
    theirsEl.innerHTML = SLOTS.map((slot, i) => miniHtml(banOf(state.enemyBans, slot), true, i)).join("");
  }

  function render() {
    const more = !state.revealed && canBanMore() && !state.pending;
    let revealIndex = 0;
    for (const card of cards) {
      const { slot, weapon, el } = card;
      const mine = banOf(state.teamBans, slot);
      const { ours, theirs } = banOwner(slot, weapon);
      el.classList.toggle("bannedOurs", ours);
      el.classList.toggle("bannedTheirs", theirs && !ours);
      el.classList.toggle("bannedBoth", ours && theirs);
      el.classList.toggle("selected", state.selected?.slot === slot && state.selected?.weapon === weapon);
      el.classList.toggle("locked", !more || Boolean(mine));
      el.querySelector(".bwTag").textContent = ours ? (mine.by ?? t("banAuto")) : theirs ? t("banEnemyTag") : "";
      if (ours) stamp(card, "ours");
      if (theirs && !ours) stamp(card, "theirs", 0.15 + revealIndex++ * REVEAL_STEP);
    }
    for (const slot of SLOTS) {
      const mine = banOf(state.teamBans, slot);
      const theirs = state.revealed ? banOf(state.enemyBans, slot) : null;
      rowStates.get(slot).innerHTML = (mine ? `<span class="ours">${esc(t("banOurShort", translateWeaponName(mine.weapon)))}</span>` : `<span>${esc(t("banSlotOpen"))}</span>`)
        + (theirs ? `<span class="theirs">${esc(t("banTheirShort", translateWeaponName(theirs.weapon)))}</span>` : "");
    }
    const c = counts();
    const teamTaken = SLOTS.filter((slot) => banOf(state.teamBans, slot)).length;
    statusEl.textContent = state.revealed ? t("banRevealed") : t("banStatusLine", teamTaken, c[state.me] ?? 0);
    const sel = state.selected;
    confirmEl.disabled = !more || !sel || Boolean(banOf(state.teamBans, sel.slot));
    confirmEl.textContent = sel && !confirmEl.disabled ? t("banConfirmWeapon", translateWeaponName(sel.weapon)) : t("banConfirm");
    confirmEl.hidden = state.revealed;
    resultEl.hidden = !state.revealed;
    root.classList.toggle("revealed", state.revealed);
    renderResult();
    if (shown) showPreview(shown.slot, shown.weapon);
  }

  function tick() {
    if (!state) return;
    const leftMs = Math.max(0, state.deadline - performance.now());
    const left = Math.ceil(leftMs / 1000);
    timerNumEl.textContent = state.revealed ? "✓" : left > 0 ? String(left) : t("banClosing");
    const frac = state.revealed ? 0 : leftMs / (state.seconds * 1000);
    timerBarEl.style.strokeDashoffset = String(RING * (1 - frac));
    timerEl.classList.toggle("urgent", !state.revealed && left <= 5);
    timerEl.classList.toggle("done", state.revealed);
  }

  confirmEl.addEventListener("click", (e) => {
    e.stopPropagation();
    const sel = state?.selected;
    if (!sel || confirmEl.disabled) return;
    state.pending = true;
    state.selected = null;
    onBan(sel.slot, sel.weapon);
    render();
  });

  return {
    // game: 몇 번째 판, bestOf: 3이면 3판2선, team: 나를 포함한 우리 팀 이름들, mapName: 이번 매치의 맵(이미 정해져 있다)
    open({ game, bestOf, seconds, slotWeapons, me, team, mapName = "", mapImage = null }) {
      state = {
        me, team, slotWeapons, teamBans: {}, enemyBans: {}, selected: null, pending: false, revealed: false, seconds,
        deadline: performance.now() + seconds * 1000,
      };
      mapEl.textContent = mapName ? t("banMapLabel", mapName) : "";
      // 머리에 깔리는 맵 미리보기(사용자 요청 — "잡혔을때 맵 미리보기가 뜨면서 볼수 있게") — 그림이 없으면 감춘다.
      mapArtEl.style.setProperty("--map", mapImage ? `url('${mapImage}')` : "none");
      mapArtEl.hidden = !mapImage;
      mapArtNameEl.textContent = mapName;
      gameEl.textContent = bestOf > 1 ? t("banGameOf", game, bestOf) : "";
      hintEl.textContent = team.length === 1 ? t("banHintSolo") : team.length === 2 ? t("banHintDuo") : t("banHintTrio");
      timerBarEl.style.strokeDasharray = String(RING);
      root.hidden = false;
      root.classList.remove("revealed");
      // 들어오는 모션을 판마다 다시 — 3판2선의 다음 판 밴도 새로 열린다.
      root.classList.remove("entering");
      void root.offsetWidth;
      root.classList.add("entering");
      build();
      clearInterval(timer);
      timer = setInterval(tick, 100);
      tick();
      render();
      showPreview(1, slotWeapons[1][0]);
      preview?.start();
      ensureThumbs();
    },
    // 우리 팀의 밴이 바뀌었다(서버 값) — 보낸 밴이 받아들여졌는지도 여기서 안다.
    update(teamBans) {
      if (!state) return;
      state.teamBans = teamBans ?? {};
      state.pending = false;
      render();
    },
    // 끝났다 — 양 팀의 밴을 공개한다. myBans/enemyBans는 서버의 ban_done에서 내 팀·상대 팀 몫.
    reveal(myBans, enemyBans) {
      if (!state) return;
      state.teamBans = myBans ?? {};
      state.enemyBans = enemyBans ?? {};
      state.revealed = true;
      state.pending = false;
      state.selected = null;
      tick();
      render();
    },
    close() {
      clearInterval(timer);
      timer = null;
      state = null;
      shown = null;
      preview?.stop();
      root.hidden = true;
    },
    get isOpen() {
      return state !== null;
    },
  };
}
