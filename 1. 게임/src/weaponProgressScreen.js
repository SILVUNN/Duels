// 무기 진행도 창(사용자 요청 — "각 무기마다 무기 진행도 … 버튼을 추가해서 거기서 볼수 있게", 0. 설계/18. 무기 진행도.md).
// 시작 메뉴의 "무기 진행도" 버튼으로 연다. 왼쪽은 슬롯별 무기 카드(옆모습 그림 · 센 수 · 다음 단계까지 막대 · 받을 보상 수),
// 오른쪽은 고른 무기의 자세한 진행 — 큰 그림과 수, 다음 단계까지 막대와 그 보상, 단계 보상 사다리(받음 · 받을 수 있음 · 아직).
// 받기는 무기 하나씩(그 무기에서 닿은 단계를 한꺼번에) 또는 "모두 받기". 받으면 받은 조각 · 스킨이 창 위에 떠오른다.
// 세기와 보상 계산은 profile.js(weaponProgressStatus · claimWeaponProgress …), 단계 숫자는 config.js의 WEAPON_PROGRESS다.
// WebGL(카드 그림)은 main.js가 넘겨주는 renderThumbnails(상점 카드와 같은 것)를 쓴다.

import { t, translateWeaponName, translateSkinName, translateRarity } from "./language.js";
import { WEAPONS, WEAPON_PROGRESS, SKIN_DRAW, SKINS, WEAPON_BOARD_REWARDS } from "./config.js";
import { progressMilestone, progressSkinPool, progressSkinFallback, progressLabels } from "./weaponProgress.js";
import { playEaFinalize, playDrawJackpot } from "./uiSound.js";

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const SHARD = '<svg class="wpShard" aria-hidden="true" focusable="false"><use href="#eaShardSym"/></svg>';
const fmt = (n) => Number(n).toLocaleString("en-US");
const fmtShards = (n) => String(Math.round(n * 10) / 10);
const FIXED = WEAPON_PROGRESS.milestones.length;
const SLOTS = [1, 2, 3];

// 등수 색(사용자 요청 — "500위 이상 들면, 무기 진행도 탭에서 몇 킬 처치, 또는 사용 텍스트가 무지개색으로 변함" → "500등 부터 1000등
// 색깔 표시 다이아 101등 부터 500등까지 색깔 은하수") — 그 무기의 리더보드(3. 서버/leaderboard.py의 weapon_board) 등수에 따라 센 수와
// "처치" · "사용" 글자를 칠한다: 1 ~ 100위 무지개(.wpRainbow) · 101 ~ 500위 은하수(.wpGalaxy) · 501 ~ 1000위 다이아(.wpDiamond)
// (config.js의 WEAPON_BOARD_REWARDS.rankLooks). 등수는 창을 열 때마다 getWeaponRanks로 다시 받는다 — 못 받으면 그냥 평소 색이다.
const LOOK_CLASS = { rainbow: "wpRainbow", galaxy: "wpGalaxy", diamond: "wpDiamond" };
const LOOK_NAME = { rainbow: "wpLookRainbow", galaxy: "wpLookGalaxy", diamond: "wpLookDiamond" };
export function createWeaponProgressScreen({ getProfile, renderThumbnails = null, onChanged = () => {}, getWeaponRanks = null }) {
  const root = document.getElementById("weaponProgressScreen");
  const button = document.getElementById("weaponProgressButton");
  root.innerHTML =
    `<div class="wpPanel" role="dialog" aria-labelledby="wpTitle">` +
      `<div class="wpAura" aria-hidden="true"></div>` +
      `<header class="wpHead">` +
        `<div class="wpHeadText"><span class="wpEyebrow">WEAPON PROGRESS</span><h2 id="wpTitle"></h2><p class="wpSub"></p></div>` +
        `<div class="wpHeadSide">` +
          `<div class="wpWallet">${SHARD}<b class="wpWalletNum">0</b><small class="wpWalletHint"></small></div>` +
          `<button type="button" class="wpClaimAll"><span></span><i class="wpClaimAllNum">0</i></button>` +
        `</div>` +
      `</header>` +
      `<div class="wpBody">` +
        `<div class="wpList"></div>` +
        `<section class="wpDetail"></section>` +
      `</div>` +
      `<footer class="wpFoot"><p class="wpStatus" aria-live="polite"></p><button type="button" class="wpClose matchmakingBtn secondary"></button></footer>` +
      `<div class="wpToast" hidden></div>` +
    `</div>`;
  const $ = (sel) => root.querySelector(sel);
  const listEl = $(".wpList");
  const detailEl = $(".wpDetail");
  const statusEl = $(".wpStatus");
  const toastEl = $(".wpToast");
  const claimAllEl = $(".wpClaimAll");

  let selected = null;
  let ranks = {};
  let thumbs = new Map();
  let thumbsAsked = false;
  let toastTimer = 0;

  const kindLabel = (kind) => t(progressLabels(kind).unit);
  // 그 무기의 등수와 색 단계 — 1000위 밖이거나 기록이 없으면 null.
  const lookOf = (id) => {
    const rank = ranks[id];
    if (!Number.isInteger(rank) || rank < 1) return null;
    let from = 1;
    for (const tier of WEAPON_BOARD_REWARDS.rankLooks) {
      if (rank <= tier.upto) return { rank, look: tier.look, from, upto: tier.upto };
      from = tier.upto + 1;
    }
    return null;
  };
  // 센 수 칸 — 등수에 맞는 색(그리고 마우스를 올리면 몇 위 · 어느 색인지).
  // 무지개(1~100위)는 수 글자 뒤에 같은 글자를 흐리게 한 겹 더 깔아 무지개 빛무리를 만들고(data-text → CSS ::before),
  // 수 둘레에 반짝이는 별(wpSpark)을 단다 — 카드는 작게 3개, 상세는 크게 5개.
  const countHtml = (id, st, cls) => {
    const tier = lookOf(id);
    const tip = tier ? t("wpRankTip", tier.rank, t(LOOK_NAME[tier.look]), tier.from, tier.upto) : "";
    const num = fmt(st.count);
    const rainbow = tier?.look === "rainbow";
    const sparks = rainbow
      ? Array.from({ length: cls === "wpBig" ? 5 : 3 }, (_, i) => `<i class="wpSpark s${i + 1}" aria-hidden="true"></i>`).join("")
      : "";
    return `<span class="${cls}${tier ? ` ${LOOK_CLASS[tier.look]}` : ""}"${tier ? ` title="${esc(tip)}"` : ""}>` +
      `<b${rainbow ? ` data-text="${esc(num)}"` : ""}>${num}${sparks}</b><small>${esc(kindLabel(st.kind))}</small></span>`;
  };
  const rainbowClass = (id) => (lookOf(id)?.look === "rainbow" ? " rbTier" : "");
  // 상세의 등수 표시 — 무지개는 도는 무지개 테두리 + 앞에 반짝이 하나.
  const rankBadgeHtml = (id) => {
    const tier = lookOf(id);
    if (!tier) return "";
    const star = tier.look === "rainbow" ? `<i class="wpRankStar" aria-hidden="true"></i>` : "";
    return `<span class="wpRankBadge ${LOOK_CLASS[tier.look]}">${star}<span class="wpRankText">${esc(t("wpRankBadge", tier.rank))}</span></span>`;
  };
  const thumbStyle = (id) => (thumbs.get(id) ? ` style="--thumb:url(&quot;${thumbs.get(id)}&quot;)"` : "");

  function weaponIds(profile) {
    return Object.keys(WEAPONS).filter((id) => profile.isReleased(id));
  }

  // 한 단계의 보상 — 조각 칩, 스킨 단계면 등급 칩(안 가진 그 등급 스킨이 몇 종 남았는지, 없으면 대신 받는 조각).
  function rewardHtml(profile, weaponId, step, claimed) {
    const parts = [];
    if (step.skin) {
      const left = progressSkinPool(weaponId, step.skin).filter((s) => !profile.isSkinOwned(s.id)).length;
      const note = claimed ? "" : left > 0 ? t("wpSkinLeft", left) : t("wpSkinNone", fmtShards(progressSkinFallback(step.skin)));
      parts.push(
        `<span class="wpChip skin" data-rarity="${step.skin}"><i class="wpSkinGem" aria-hidden="true"></i>` +
        `<b>${esc(t("wpStepSkin", translateRarity(step.skin)))}</b>${note ? `<small>${esc(note)}</small>` : ""}</span>`,
      );
    }
    if (step.shards > 0) parts.push(`<span class="wpChip shard">${SHARD}<b>${esc(t("wpStepShards", fmtShards(step.shards)))}</b></span>`);
    return parts.join("");
  }

  function renderList(profile) {
    const ids = weaponIds(profile);
    listEl.innerHTML = SLOTS.map((slot) => {
      const cards = ids.filter((id) => WEAPONS[id].slot === slot).map((id) => {
        const st = profile.weaponProgressStatus(id);
        // 카드의 막대도 아직 닿지 않은 다음 단계까지, 글자는 지금까지 닿은 단계.
        const goalAt = progressMilestone(st.reached).at;
        const fromAt = st.reached > 0 ? progressMilestone(st.reached - 1).at : 0;
        const pct = Math.max(0, Math.min(100, ((st.count - fromAt) / Math.max(1, goalAt - fromAt)) * 100));
        const owned = profile.isUnlocked(id);
        return (
          `<button type="button" class="wpCard${id === selected ? " sel" : ""}${st.claimable ? " ready" : ""}${owned ? "" : " locked"}${thumbs.get(id) ? " hasThumb" : ""}${rainbowClass(id)}" data-weapon="${id}"${thumbStyle(id)}>` +
            `<span class="wpCardArt" aria-hidden="true"></span>` +
            `<span class="wpCardName">${esc(translateWeaponName(id))}</span>` +
            countHtml(id, st, "wpCardCount") +
            `<span class="wpMini"><i style="width:${pct.toFixed(1)}%"></i></span>` +
            `<span class="wpCardStep">${esc(t("wpStepN", st.reached))}</span>` +
            (st.claimable ? `<span class="wpDot">${st.claimable}</span>` : "") +
            (owned ? "" : `<span class="wpLock">${esc(t("wpNotOwned"))}</span>`) +
          `</button>`
        );
      }).join("");
      return cards ? `<div class="wpGroup"><span class="wpGroupLabel">${esc(t("wpSlot", slot))}</span><div class="wpGrid">${cards}</div></div>` : "";
    }).join("");
  }

  function renderDetail(profile) {
    if (!selected) {
      detailEl.innerHTML = "";
      return;
    }
    const st = profile.weaponProgressStatus(selected);
    const kind = kindLabel(st.kind);
    // 막대는 언제나 "아직 닿지 않은 다음 단계"까지 — 받을 것이 밀려 있어도 다음 목표가 보인다.
    const goal = progressMilestone(st.reached);
    const from = st.reached > 0 ? progressMilestone(st.reached - 1).at : 0;
    const pct = Math.max(0, Math.min(100, ((st.count - from) / Math.max(1, goal.at - from)) * 100));
    const left = Math.max(0, goal.at - st.count);
    // 받기 버튼이 줄 것 — 밀린 단계를 모두 더한다(조각 합 + 스킨 단계마다 등급 칩).
    let pending = "";
    if (st.claimable > 0) {
      let tenths = 0;
      const skins = [];
      for (let i = st.claimed; i < st.reached; i++) {
        const step = progressMilestone(i);
        tenths += Math.round((step.shards ?? 0) * 10);
        if (step.skin) skins.push(step);
      }
      pending = skins.map((step) => rewardHtml(profile, selected, { ...step, shards: 0 }, false)).join("") +
        (tenths > 0 ? `<span class="wpChip shard">${SHARD}<b>${esc(t("wpStepShards", fmtShards(tenths / 10)))}</b></span>` : "");
    }
    // 단계 사다리 — 정해 둔 열 단계 + 그 뒤로 이어지는 반복 단계 한 줄.
    const rows = [];
    for (let i = 0; i < FIXED; i++) {
      const step = progressMilestone(i);
      const state = i < st.claimed ? "done" : i < st.reached ? "ready" : i === st.reached ? "next" : "locked";
      rows.push(
        `<li class="wpStep ${state}${step.skin ? " skinStep" : ""}"${step.skin ? ` data-rarity="${step.skin}"` : ""} style="--i:${i}">` +
          `<span class="wpStepNode" aria-hidden="true">${state === "done" ? "✓" : i + 1}</span>` +
          `<span class="wpStepAt"><b>${fmt(step.at)}</b><small>${esc(kind)}</small></span>` +
          `<span class="wpStepReward">${rewardHtml(profile, selected, step, state === "done")}</span>` +
          `<span class="wpStepState">${esc(state === "done" ? t("wpStateDone") : state === "ready" ? t("wpStateReady") : state === "next" ? t("wpStateNext", fmt(left)) : "")}</span>` +
        `</li>`,
      );
    }
    const repeatDone = Math.max(0, st.claimed - FIXED);
    const repeatReady = Math.max(0, st.reached - Math.max(st.claimed, FIXED));
    const repeatState = repeatReady > 0 ? "ready" : st.reached >= FIXED ? "next" : "locked";
    const lastAt = progressMilestone(FIXED - 1).at;
    rows.push(
      `<li class="wpStep repeat ${repeatState}" style="--i:${FIXED}">` +
        `<span class="wpStepNode" aria-hidden="true">∞</span>` +
        `<span class="wpStepAt"><b>${fmt(lastAt + WEAPON_PROGRESS.repeatEvery)}~</b><small>${esc(t("wpRepeatEvery", fmt(WEAPON_PROGRESS.repeatEvery), kind))}</small></span>` +
        `<span class="wpStepReward"><span class="wpChip shard">${SHARD}<b>${esc(t("wpStepShards", fmtShards(WEAPON_PROGRESS.repeatShards)))}</b></span></span>` +
        `<span class="wpStepState">${esc(repeatReady > 0 ? t("wpStateReadyN", repeatReady) : repeatDone > 0 ? t("wpStateDoneN", repeatDone) : repeatState === "next" ? t("wpStateNext", fmt(left)) : "")}</span>` +
      `</li>`,
    );
    const owned = profile.isUnlocked(selected);
    detailEl.innerHTML =
      `<div class="wpHero${thumbs.get(selected) ? " hasThumb" : ""}${rainbowClass(selected)}"${thumbStyle(selected)}>` +
        `<span class="wpHeroArt" aria-hidden="true"></span>` +
        `<div class="wpHeroText">` +
          `<span class="wpKind ${st.kind}">${esc(t(progressLabels(st.kind).long))}</span>` +
          `<h3>${esc(translateWeaponName(selected))}${owned ? "" : `<em>${esc(t("wpNotOwned"))}</em>`}</h3>` +
          countHtml(selected, st, "wpBig") +
          rankBadgeHtml(selected) +
        `</div>` +
      `</div>` +
      `<div class="wpNext${st.claimable ? " ready" : ""}">` +
        `<div class="wpNextHead"><span>${esc(st.claimable ? t("wpReadyHead", st.claimable) : t("wpNextHead", st.reached + 1, fmt(goal.at), kind))}</span>` +
          `<b>${esc(t("wpLeft", fmt(left)))}</b></div>` +
        `<div class="wpBar"><i style="width:${pct.toFixed(2)}%"></i><span class="wpBarText">${fmt(st.count)} / ${fmt(goal.at)}</span></div>` +
        `<div class="wpNextRow"><div class="wpNextReward">${st.claimable ? pending : rewardHtml(profile, selected, goal, false)}</div>` +
          `<button type="button" class="wpClaim"${st.claimable ? "" : " disabled"}>${esc(st.claimable ? t("wpClaimN", st.claimable) : t("wpClaim"))}</button></div>` +
      `</div>` +
      `<h4 class="wpLadderTitle">${esc(t("wpLadder"))}</h4>` +
      `<ol class="wpLadder">${rows.join("")}</ol>`;
  }

  function renderHead(profile) {
    $("#wpTitle").textContent = t("wpTitle");
    $(".wpSub").textContent = t("wpSub");
    $(".wpWalletNum").textContent = fmtShards(profile.skinShards);
    $(".wpWalletHint").textContent = t("wpShardHint", SKIN_DRAW.shardsPerDraw);
    const n = profile.weaponProgressClaimable;
    claimAllEl.querySelector("span").textContent = t("wpClaimAll");
    claimAllEl.querySelector(".wpClaimAllNum").textContent = String(n);
    claimAllEl.disabled = n === 0;
    claimAllEl.classList.toggle("ready", n > 0);
    $(".wpClose").textContent = t("close");
  }

  function render() {
    const profile = getProfile();
    if (!profile) return;
    const ids = weaponIds(profile);
    if (!selected || !ids.includes(selected)) {
      // 처음 열면 받을 보상이 있는 무기, 없으면 가장 많이 센 무기, 그것도 없으면 첫 무기.
      selected = ids.find((id) => profile.weaponProgressStatus(id).claimable > 0)
        ?? ids.slice().sort((a, b) => profile.weaponProgressStatus(b).count - profile.weaponProgressStatus(a).count)[0]
        ?? null;
    }
    renderHead(profile);
    renderList(profile);
    renderDetail(profile);
  }

  function askThumbnails() {
    if (thumbsAsked || !renderThumbnails) return;
    thumbsAsked = true;
    // 창을 먼저 띄우고 다음 틈에 찍는다(상점과 같다) — 다 찍으면 카드 그림이 부드럽게 나타난다.
    setTimeout(() => {
      try {
        thumbs = renderThumbnails(Object.keys(WEAPONS));
      } catch {
        thumbs = new Map();
      }
      if (!root.hidden) render();
    }, 40);
  }

  function setStatus(text, tone = "") {
    statusEl.textContent = text ?? "";
    statusEl.dataset.tone = tone;
  }

  // 받은 것 — 창 위에 칩으로 떠올랐다 사라지고, 아래 줄에도 남는다.
  function showReward(out) {
    const skins = out.skins.map((id) => SKINS.find((s) => s.id === id)).filter(Boolean);
    const chips = [];
    for (const skin of skins) {
      chips.push(`<span class="wpGot skin" data-rarity="${skin.rarity}"><i class="wpSkinGem" aria-hidden="true"></i>` +
        `<small>${esc(t("wpGotSkin", translateRarity(skin.rarity)))}</small><b>${esc(translateSkinName(skin.id))}</b></span>`);
    }
    if (out.shards > 0) chips.push(`<span class="wpGot shard">${SHARD}<small>${esc(t("wpGotShardsLabel"))}</small><b>+${fmtShards(out.shards)}</b></span>`);
    toastEl.innerHTML = `<span class="wpToastTitle">${esc(t("wpGotTitle", out.steps))}</span><div class="wpToastChips">${chips.join("")}</div>`;
    toastEl.hidden = false;
    toastEl.classList.remove("on");
    void toastEl.offsetWidth;
    toastEl.classList.add("on");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.hidden = true;
      toastEl.classList.remove("on");
    }, 3400);
    const parts = [];
    if (out.shards > 0) parts.push(t("wpGotShards", fmtShards(out.shards)));
    for (const skin of skins) parts.push(t("wpGotSkinName", translateSkinName(skin.id)));
    if (out.fallbacks > 0) parts.push(t("wpGotFallback", out.fallbacks));
    setStatus(parts.join(" · "), "good");
    if (skins.length) playDrawJackpot(skins.some((s) => s.rarity === "superRare") ? 1 : 0);
    else playEaFinalize();
  }

  function claim(all) {
    const profile = getProfile();
    if (!profile) return;
    const out = all ? profile.claimAllWeaponProgress() : profile.claimWeaponProgress(selected);
    if (!out) {
      setStatus(t("wpNothing"), "error");
      return;
    }
    showReward(out);
    onChanged();
    render();
  }

  root.addEventListener("click", (e) => {
    e.stopPropagation(); // 메뉴 클릭(로비 입장 · 포인터 락)으로 번지지 않게
    if (e.target === root) return close(); // 바깥 어두운 곳을 누르면 닫힌다
    const card = e.target.closest(".wpCard");
    if (card) {
      selected = card.dataset.weapon;
      setStatus("");
      render();
      return;
    }
    if (e.target.closest(".wpClaim")) return claim(false);
    if (e.target.closest(".wpClaimAll")) return claim(true);
    if (e.target.closest(".wpClose")) return close();
  });
  document.addEventListener("keydown", (e) => {
    if (e.code === "Escape" && !root.hidden) close();
  });
  button?.addEventListener("click", (e) => {
    e.stopPropagation();
    open();
  });

  function open() {
    if (!getProfile()) return;
    setStatus("");
    toastEl.hidden = true;
    root.hidden = false;
    render();
    askThumbnails();
    refreshRanks();
  }

  // 내 무기별 등수를 받아 다시 그린다(무지개색). 실패하면 지난 값 그대로.
  function refreshRanks() {
    if (!getWeaponRanks) return;
    Promise.resolve(getWeaponRanks())
      .then((res) => {
        if (!res || typeof res.ranks !== "object") return;
        ranks = res.ranks ?? {};
        if (!root.hidden) render();
      })
      .catch(() => {});
  }

  function close() {
    root.hidden = true;
  }

  return { open, close, isOpen: () => !root.hidden, render };
}
