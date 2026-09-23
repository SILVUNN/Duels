import { VERSION_LABEL } from "./version.js";
import { CHARACTER, WEAPONS } from "./config.js";

const el = (id) => document.getElementById(id);

const hudEl = el("hud");
const lobbyHintEl = el("lobbyHint");
const hpPlayerEl = el("hpPlayer");
const timerEl = el("timer");
const scorePlayerEl = el("scorePlayer");
const scoreBotEl = el("scoreBot");
const weaponNameEl = el("weaponName");
const ammoTextEl = el("ammoText");
const reloadTextEl = el("reloadText");
const bannerEl = el("banner");
const hitMarkerEl = el("hitMarker");
const blockerEl = el("blocker");
const countdownEl = el("countdown");
const endScreenEl = el("endScreen");
const endTitleEl = el("endTitle");
const endScoreEl = el("endScore");
const endProgressEl = el("endProgress");
const endExpLevelEl = el("endExpLevel");
const endExpFillEl = el("endExpFill");
const endExpTextEl = el("endExpText");
const mapLabelEl = el("mapLabel");
const difficultyLabelEl = el("difficultyLabel");
const weaponSelectPanelEl = el("weaponSelectPanel");
const weaponSelectOptions = [...document.querySelectorAll(".weaponSelectOption")];
const shopButtonEl = el("shopButton");
const shopScreenEl = el("shopScreen");
const shopStatusEl = el("shopStatus");
const shopBuyButtons = [...document.querySelectorAll(".shopBuyBtn")];
const shopCloseButtonEl = el("shopCloseButton");
const patchNotesButtonEl = el("patchNotesButton");
const patchNotesScreenEl = el("patchNotesScreen");
const patchNotesBodyEl = el("patchNotesBody");
const patchNotesCloseButtonEl = el("patchNotesCloseButton");
const rankButtonEl = el("rankButton");
const rankScreenEl = el("rankScreen");
const rankCloseButtonEl = el("rankCloseButton");
const profileLevelEl = el("profileLevel");
const profileExpFillEl = el("profileExpFill");
const profileExpTextEl = el("profileExpText");
const profileGemsEl = el("profileGems");
const rankLabelEl = el("rankLabel");
const rankBarFillEl = el("rankBarFill");
const rankPointsTextEl = el("rankPointsText");
const questRows = [...document.querySelectorAll(".questRow")];
const questResetTimerEl = el("questResetTimer");
const onlineCountEl = el("onlineCount");
const authGateEl = el("authGate");
const authFormEl = el("authForm");
const authUsernameEl = el("authUsername");
const authPasswordEl = el("authPassword");
const authErrorEl = el("authError");
const authLoginBtnEl = el("authLoginBtn");
const authSignupBtnEl = el("authSignupBtn");
const authUserLabelEl = el("authUserLabel");
const logoutButtonEl = el("logoutButton");
const pvpFindButtonEl = el("pvpFindButton");
const pvpPenaltyTextEl = el("pvpPenaltyText");
const matchmakingScreenEl = el("matchmakingScreen");
const matchmakingSubEl = el("matchmakingSub");
const matchCancelButtonEl = el("matchCancelButton");
const matchEnterButtonEl = el("matchEnterButton");
const chargeButtonEl = el("chargeButton");
const chargeScreenEl = el("chargeScreen");
const chargeStatusEl = el("chargeStatus");
const chargePackagesEl = el("chargePackages");
const chargePackageButtons = [...document.querySelectorAll(".chargePackageBtn")];
const chargeWidgetAreaEl = el("chargeWidgetArea");
const chargePayButtonEl = el("chargePayButton");
const chargeCloseButtonEl = el("chargeCloseButton");

let bannerTimeout = null;

// 로비(걸어다니는 대기공간)에서는 전투 HUD(타이머·점수·체력바·무기·카운트다운)를 숨기고
// 크로스헤어와 "Enter를 눌러 매치 시작" 힌트만 보여준다.
export function setHudMode(mode) {
  hudEl.classList.toggle("lobby-mode", mode === "lobby");
  lobbyHintEl.hidden = mode !== "lobby";
}

// 상대 체력은 일부러 표시하지 않는다 — 남은 체력을 정확히 읽고 사격 여부를
// 계산하는 것보다, 감으로 싸우는 편을 택한 설계 결정이다.
export function updateHUD({ playerHP, timeLeft, playerScore, botScore, weapon, state, countdownLeft }) {
  const playerPct = Math.max(0, (playerHP / CHARACTER.maxHP) * 100);
  hpPlayerEl.style.width = `${playerPct}%`;

  const m = Math.floor(Math.max(0, timeLeft) / 60);
  const s = Math.floor(Math.max(0, timeLeft) % 60);
  timerEl.textContent = `${m}:${String(s).padStart(2, "0")}`;

  scorePlayerEl.textContent = String(playerScore);
  scoreBotEl.textContent = String(botScore);

  weaponNameEl.textContent = weapon.def.name;
  ammoTextEl.textContent = weapon.def.melee
    ? "—"
    : weapon.def.reloadChunk != null
      ? `${weapon.ammo} / ${weapon.reserveAmmo}`
      : String(weapon.ammo);
  reloadTextEl.textContent = weapon.reloading ? "재장전 중…" : "";

  updateCountdown(state, countdownLeft);
}

// 라운드 시작 전 카운트다운(10초) — 남은 시간을 올림해서 10 → 9 → … → 1 로 보여 준다.
// 이 창은 무기 선택 시간도 겸하므로 #weaponSelectPanel도 같은 조건으로 같이 띄운다.
function updateCountdown(state, countdownLeft) {
  if (state !== "countdown") {
    countdownEl.classList.remove("show");
    weaponSelectPanelEl.classList.remove("show");
    return;
  }
  const n = Math.ceil(countdownLeft);
  countdownEl.textContent = n > 0 ? String(n) : "시작!";
  countdownEl.classList.add("show");
  weaponSelectPanelEl.classList.add("show");
}

export function showBanner(text, duration = 1400) {
  bannerEl.textContent = text;
  bannerEl.classList.add("show");
  if (bannerTimeout) clearTimeout(bannerTimeout);
  bannerTimeout = setTimeout(() => bannerEl.classList.remove("show"), duration);
}

// 상대를 맞췄을 때 부위(헤드/몸통)와 데미지를 잠깐 보여준다 — 체력바는 숨겨도
// 한 발이 얼마나 들어갔는지는 알려준다.
export function showHitMarker(amount, isHead) {
  hitMarkerEl.textContent = isHead ? `헤드샷 -${amount}` : `-${amount}`;
  hitMarkerEl.classList.toggle("headshot", isHead);
  // 연사 중 짧은 간격으로 다시 맞히면 애니메이션이 재생 중이라 그냥 두면 안 움직인다 —
  // 클래스를 뗐다 강제로 리플로우시킨 뒤 다시 붙여야 매번 처음부터 재생된다.
  hitMarkerEl.classList.remove("show");
  void hitMarkerEl.offsetWidth;
  hitMarkerEl.classList.add("show");
}

export function showMenu() {
  blockerEl.hidden = false;
}

export function hideMenu() {
  blockerEl.hidden = true;
}

export function onMenuClick(callback) {
  blockerEl.addEventListener("click", callback);
}

// ── 무기 상점 (구매 전용 — 장착은 라운드 시작 전 10초 무기 선택 창에서 키보드로 한다) ──

export function onShopButtonClick(callback) {
  shopButtonEl.addEventListener("click", (e) => {
    e.stopPropagation(); // 메뉴 클릭(=게임 시작)으로 새지 않게
    callback();
  });
}

export function onShopClose(callback) {
  shopCloseButtonEl.addEventListener("click", (e) => {
    e.stopPropagation();
    callback();
  });
}

export function onShopBuyClick(callback) {
  for (const btn of shopBuyButtons) {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      callback(btn.dataset.weapon);
    });
  }
}

export function showShop() {
  shopStatusEl.textContent = "";
  shopScreenEl.hidden = false;
}

export function hideShop() {
  shopScreenEl.hidden = true;
}

export function setShopStatus(text) {
  shopStatusEl.textContent = text ?? "";
}

// 이미 산 무기는 버튼을 "보유중"으로, 아직 출시 전인 무기(예: 강력 총 — 3일 뒤 출시,
// 사용자 확정)는 남은 시간으로 바꾸고 둘 다 비활성화한다.
export function syncShopUI(profile) {
  for (const btn of shopBuyButtons) {
    const weaponId = btn.dataset.weapon;
    const def = WEAPONS[weaponId];
    const owned = profile.isUnlocked(weaponId);
    const released = profile.isReleased(weaponId);
    btn.classList.toggle("owned", owned);
    btn.classList.toggle("comingSoon", !owned && !released);
    btn.disabled = owned || !released;
    const priceEl = btn.querySelector(".price");
    if (owned) {
      priceEl.textContent = "보유중";
    } else if (!released) {
      priceEl.textContent = formatReleaseCountdown(new Date(def.releaseAt).getTime() - Date.now());
    } else {
      priceEl.textContent = `💎${def.price}`;
    }
  }
}

// "N일 HH:MM:SS" 형태로 남은 시간을 보여준다 — 일일 퀘스트 타이머(하루 이내)와 달리
// 여러 날이 남을 수 있어 일 단위를 앞에 붙인다.
function formatReleaseCountdown(remainingMs) {
  const totalSec = Math.max(0, Math.floor(remainingMs / 1000));
  const days = Math.floor(totalSec / 86400);
  const h = String(Math.floor((totalSec % 86400) / 3600)).padStart(2, "0");
  const m = String(Math.floor((totalSec % 3600) / 60)).padStart(2, "0");
  const s = String(totalSec % 60).padStart(2, "0");
  return days > 0 ? `${days}일 ${h}:${m}:${s}` : `${h}:${m}:${s}`;
}

// 상점의 "출시 예정" 표시를 1초마다 갱신한다 — 상점 화면이 닫혀 있어도 가볍게 돈다.
// comingSoon 클래스는 syncShopUI가 아직 안 산 무기에만 붙이므로, 여기서는 시간이 다
// 됐을 때 구매 가능 상태로 바꿔주기만 하면 되고 별도로 profile을 참조할 필요가 없다.
function tickShopCountdowns() {
  for (const btn of shopBuyButtons) {
    if (!btn.classList.contains("comingSoon")) continue;
    const def = WEAPONS[btn.dataset.weapon];
    const remaining = new Date(def.releaseAt).getTime() - Date.now();
    const priceEl = btn.querySelector(".price");
    if (remaining <= 0) {
      btn.classList.remove("comingSoon");
      btn.disabled = false;
      priceEl.textContent = `💎${def.price}`;
    } else {
      priceEl.textContent = formatReleaseCountdown(remaining);
    }
  }
}
setInterval(tickShopCountdowns, 1000);

// ── 패치 노트 ────────────────────────────────────────────────────────
// 별도로 목록을 관리하지 않고 CHANGELOG.md(서버가 1. 게임/을 정적 파일로 그대로 서비스하니
// 같은 오리진에서 바로 받아진다)를 그 자리에서 읽어 보여준다 — 두 군데를 따로 관리하다
// 어긋나는 일을 원천적으로 없앤다. 처음 열 때 한 번만 받아오고 이후에는 캐시해 둔다.

export function onPatchNotesButtonClick(callback) {
  patchNotesButtonEl.addEventListener("click", (e) => {
    e.stopPropagation();
    callback();
  });
}

export function onPatchNotesClose(callback) {
  patchNotesCloseButtonEl.addEventListener("click", (e) => {
    e.stopPropagation();
    callback();
  });
}

export function hidePatchNotes() {
  patchNotesScreenEl.hidden = true;
}

let patchNotesLoaded = false;

export function showPatchNotes() {
  patchNotesScreenEl.hidden = false;
  if (!patchNotesLoaded) loadPatchNotes();
}

async function loadPatchNotes() {
  patchNotesBodyEl.textContent = "불러오는 중…";
  try {
    const res = await fetch("./CHANGELOG.md", { cache: "no-store" });
    if (!res.ok) throw new Error(`status ${res.status}`);
    const markdown = await res.text();
    patchNotesBodyEl.innerHTML = renderChangelogHtml(markdown);
    patchNotesLoaded = true;
  } catch {
    patchNotesBodyEl.textContent = "패치 노트를 불러오지 못했습니다.";
  }
}

// ── 랭크전 패널 ──────────────────────────────────────────────────────
// 랭크 점수 바는 예전엔 메뉴에 항상 떠 있었는데, 이제 "랭크전" 버튼을 눌러야 보인다 —
// 그 위에 현재 티어의 3D 모델(rankBadge.js)이 함께 뜬다. #rankLabel/#rankBarFill/
// #rankPointsText는 이 패널 안으로 옮겨졌을 뿐 id는 그대로라 syncProfileUI()의 갱신
// 로직은 손댈 필요가 없다.

export function onRankButtonClick(callback) {
  rankButtonEl.addEventListener("click", (e) => {
    e.stopPropagation();
    callback();
  });
}

export function onRankClose(callback) {
  rankCloseButtonEl.addEventListener("click", (e) => {
    e.stopPropagation();
    callback();
  });
}

export function showRank() {
  rankScreenEl.hidden = false;
}

export function hideRank() {
  rankScreenEl.hidden = true;
}

function escapeHtml(text) {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

// **굵게**와 `코드` 정도만 지원한다 — CHANGELOG.md가 실제로 쓰는 마크다운 문법이 이 둘뿐이다.
function inlineMarkdown(text) {
  return escapeHtml(text)
    .replace(/\*\*(.+?)\*\*/g, "<b>$1</b>")
    .replace(/`([^`]+)`/g, "<code>$1</code>");
}

// CHANGELOG.md를 화면에 그릴 HTML로 옮긴다. "## [미출시]"와 그 위 안내문은 아직 정식
// 릴리스가 아니라서 플레이어에게 보여줄 게 아니므로, 첫 "## [x.y.z]" 버전 섹션부터만 쓴다.
function renderChangelogHtml(markdown) {
  const firstVersionIdx = markdown.search(/^## \[\d+\.\d+\.\d+\]/m);
  const body = firstVersionIdx >= 0 ? markdown.slice(firstVersionIdx) : markdown;

  let html = "";
  let inList = false;
  let currentItem = null; // 지금 짓고 있는 <li> — 들여쓰기로 이어지는 다음 줄들을 이어붙인다

  function flushItem() {
    if (currentItem !== null) {
      html += `<li>${currentItem}</li>`;
      currentItem = null;
    }
  }
  function closeList() {
    flushItem();
    if (inList) {
      html += "</ul>";
      inList = false;
    }
  }

  for (const rawLine of body.split("\n")) {
    const line = rawLine.trimEnd();
    if (line.startsWith("## ")) {
      closeList();
      html += `<h3 class="patchVersion">${escapeHtml(line.slice(3))}</h3>`;
    } else if (line.startsWith("### ")) {
      closeList();
      html += `<h4 class="patchCategory">${escapeHtml(line.slice(4))}</h4>`;
    } else if (line.startsWith("- ")) {
      flushItem();
      if (!inList) {
        html += "<ul>";
        inList = true;
      }
      currentItem = inlineMarkdown(line.slice(2));
    } else if (inList && currentItem !== null && line.trim()) {
      currentItem += ` ${inlineMarkdown(line.trim())}`;
    }
  }
  closeList();
  return html;
}

// 레벨/경험치 바/보석과, 잠긴 무기 버튼의 자물쇠·가격 표시를 profile 상태에 맞춰 갱신한다.
// 구매 직후·퀘스트 수령 직후·메뉴가 다시 뜰 때마다 부른다.
export function syncProfileUI(profile) {
  profileLevelEl.textContent = `Lv.${profile.level}`;
  profileExpFillEl.style.width = `${(profile.exp / profile.expToNext) * 100}%`;
  profileExpTextEl.textContent = `${profile.exp} / ${profile.expToNext}`;
  profileGemsEl.textContent = `💎 ${profile.gems}`;

  const rankProgress = profile.rankProgress;
  rankLabelEl.textContent = rankProgress.label;
  rankBarFillEl.style.width = `${rankProgress.percent}%`;
  rankPointsTextEl.textContent =
    rankProgress.needed === null
      ? `${rankProgress.rp} RP (최고 단계)`
      : `${rankProgress.current} / ${rankProgress.needed}`;

  const statuses = profile.questStatus();
  for (const row of questRows) {
    const q = statuses.find((s) => s.id === row.dataset.quest);
    if (!q) continue;
    row.querySelector(".questBarFill").style.width = `${(q.progress / q.goal) * 100}%`;
    row.querySelector(".questProgress").textContent = q.claimed ? "완료" : `${q.progress}/${q.goal}`;
    row.classList.toggle("claimed", q.claimed);
    row.querySelector(".questClaim").hidden = q.claimed || !q.complete;
  }
}

// 완료된 퀘스트의 "받기" 버튼. 메뉴 클릭으로 게임이 시작되지 않게 stopPropagation한다.
export function onQuestClaim(callback) {
  for (const row of questRows) {
    row.querySelector(".questClaim").addEventListener("click", (e) => {
      e.stopPropagation();
      callback(row.dataset.quest);
    });
  }
}

// 일일 퀘스트는 한국 표준시(KST) 자정에 초기화된다(profile.js의 기준과 동일) — 다음
// 자정까지 남은 시간을 1초마다 갱신해 보여준다. 한국은 서머타임이 없어 UTC+9 고정 오프셋만
// 더하면 된다.
function msUntilNextKstMidnight() {
  const kstNow = new Date(Date.now() + 9 * 60 * 60 * 1000);
  const kstMidnight = Date.UTC(kstNow.getUTCFullYear(), kstNow.getUTCMonth(), kstNow.getUTCDate() + 1);
  return kstMidnight - kstNow.getTime();
}

function formatCountdown(ms) {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const h = String(Math.floor(totalSec / 3600)).padStart(2, "0");
  const m = String(Math.floor((totalSec % 3600) / 60)).padStart(2, "0");
  const s = String(totalSec % 60).padStart(2, "0");
  return `${h}:${m}:${s}`;
}

export function startQuestResetTimer() {
  const tick = () => {
    questResetTimerEl.textContent = formatCountdown(msUntilNextKstMidnight());
  };
  tick();
  setInterval(tick, 1000);
}

// 지금 1v1 대기열/대전 중인 인원수 — 봇 연습 모드는 서버와 연결이 없어 집계 대상이 아니다.
export function setOnlineCount(n) {
  onlineCountEl.textContent = String(n);
}

// 라운드 시작 전 10초 무기 선택 창의 표시를 지금 로드아웃·보유 여부에 맞춰 갱신한다 —
// 매 라운드 카운트다운이 시작될 때(onCountdownStart)와 키보드로 무기를 순환할 때 부른다.
export function syncWeaponSelectPanel(loadoutIndex, profile) {
  for (const opt of weaponSelectOptions) {
    const slot = Number(opt.dataset.slot);
    const index = Number(opt.dataset.index);
    const weaponId = opt.dataset.weapon;
    opt.classList.toggle("active", loadoutIndex[slot] === index);
    opt.classList.toggle("locked", !profile.isUnlocked(weaponId));
  }
}

// 매치가 끝나면 배너가 아니라 화면을 덮는 결과창을 띄운다. 예전에는 4초짜리
// 배너만 지나가고 조작이 잠긴 채로 남아 "게임이 안 끝난" 것처럼 보였다.
// rankResult는 1v1 대전(랭크전)이 끝났을 때만 넘어온다 — 봇 연습 매치는 undefined.
// expBefore는 profile.addMatchResult/addForfeitResult를 부르기 "전" 시점의
// {level, exp, expToNext} 스냅샷 — 경험치 바가 그 자리부터 실제로 차오르는 모션을 보여준다.
export function showEndScreen(winner, playerScore, botScore, progress, rankResult, expBefore) {
  endTitleEl.textContent = winner === "player" ? "매치 승리!" : "매치 패배";
  endTitleEl.classList.toggle("win", winner === "player");
  endTitleEl.classList.toggle("lose", winner !== "player");
  endScoreEl.textContent = `${playerScore} : ${botScore}`;
  let text = progress.leveledUp
    ? `+${progress.expGained} EXP · 레벨업! Lv.${progress.level} (+${progress.gemsGained}💎)`
    : `+${progress.expGained} EXP`;
  if (rankResult) {
    const sign = rankResult.delta >= 0 ? "+" : "";
    text += ` · ${sign}${rankResult.delta} RP (${rankResult.label})`;
  }
  endProgressEl.textContent = text;
  animateEndExpBar(expBefore, progress);
  endScreenEl.hidden = false;
}

let endExpAnimTimer = null;

// before 위치에서 즉시(트랜지션 없이) 시작해, 다음 프레임부터 실제로 얻은 만큼 채워
// 올라가는 걸 보여준다. 레벨업이 있었으면 100%까지 채우고 → "LEVEL UP!"과 함께 0%로
// 되돌아간 뒤 → 새 레벨에서 남은 만큼 다시 채우는 2단계로 나눈다.
function animateEndExpBar(before, progress) {
  if (endExpAnimTimer !== null) {
    clearTimeout(endExpAnimTimer);
    endExpAnimTimer = null;
  }
  endExpLevelEl.classList.remove("levelUp");
  endExpLevelEl.textContent = `Lv.${before.level}`;
  setExpFillInstant(Math.min(100, (before.exp / before.expToNext) * 100), before.exp, before.expToNext);

  const FILL_MS = 950;
  requestAnimationFrame(() => {
    if (!progress.leveledUp) {
      setExpFillAnimated(Math.min(100, (progress.exp / progress.expToNext) * 100), progress.exp, progress.expToNext);
      return;
    }
    setExpFillAnimated(100, before.expToNext, before.expToNext);
    endExpAnimTimer = setTimeout(() => {
      endExpLevelEl.textContent = "LEVEL UP!";
      endExpLevelEl.classList.add("levelUp");
      setExpFillInstant(0, 0, progress.expToNext);
      requestAnimationFrame(() => {
        setExpFillAnimated(Math.min(100, (progress.exp / progress.expToNext) * 100), progress.exp, progress.expToNext);
        endExpAnimTimer = setTimeout(() => {
          endExpLevelEl.textContent = `Lv.${progress.level}`;
          endExpLevelEl.classList.remove("levelUp");
        }, FILL_MS);
      });
    }, FILL_MS);
  });
}

// transition을 잠깐 꺼서 순간이동시키고, 다음 프레임에 다시 켜야 그 뒤의 애니메이션이
// 정상적으로 재생된다(트랜지션이 켜진 채로 값을 두 번 빠르게 바꾸면 중간 값에서 시작해버림).
function setExpFillInstant(percent, expText, expToNextText) {
  endExpFillEl.style.transition = "none";
  endExpFillEl.style.width = `${percent}%`;
  endExpTextEl.textContent = `${expText} / ${expToNextText}`;
  void endExpFillEl.offsetWidth; // 강제 리플로우 — 위 스타일을 즉시 반영시킨다
  endExpFillEl.style.transition = "";
}

function setExpFillAnimated(percent, expText, expToNextText) {
  endExpFillEl.style.width = `${percent}%`;
  endExpTextEl.textContent = `${expText} / ${expToNextText}`;
}

export function hideEndScreen() {
  endScreenEl.hidden = true;
}

// 메뉴 화면에서 M/N 키로 맵·봇 난이도를 고를 때 지금 선택된 값을 보여 준다.
export function setMapLabel(text) {
  mapLabelEl.textContent = text;
}

export function setDifficultyLabel(text) {
  difficultyLabelEl.textContent = text;
}

export function onRestartClick(callback) {
  el("restartButton").addEventListener("click", (e) => {
    e.stopPropagation();
    callback();
  });
}

export function showAuthGate() {
  authGateEl.hidden = false;
}

export function hideAuthGate() {
  authGateEl.hidden = true;
}

export function setAuthError(message) {
  authErrorEl.textContent = message ?? "";
  authErrorEl.hidden = !message;
}

// 요청이 오가는 동안 폼을 잠가서 이중 클릭으로 같은 요청이 중복 전송되지 않게 한다.
export function setAuthBusy(busy) {
  authLoginBtnEl.disabled = busy;
  authSignupBtnEl.disabled = busy;
  authUsernameEl.disabled = busy;
  authPasswordEl.disabled = busy;
}

// 폼 제출(Enter 포함)은 로그인으로, "계정 만들기" 버튼 클릭은 회원가입으로 구분해 받는다.
export function onAuthSubmit({ onLogin, onSignup }) {
  authFormEl.addEventListener("submit", (e) => {
    e.preventDefault();
    onLogin(authUsernameEl.value.trim(), authPasswordEl.value);
  });
  authSignupBtnEl.addEventListener("click", (e) => {
    e.preventDefault();
    onSignup(authUsernameEl.value.trim(), authPasswordEl.value);
  });
}

export function setAuthUser(username) {
  authUserLabelEl.textContent = username ? `${username}님` : "";
}

export function onLogoutClick(callback) {
  logoutButtonEl.addEventListener("click", (e) => {
    e.stopPropagation(); // 메뉴 클릭(=게임 시작)으로 번지지 않게
    callback();
  });
}

// ── 1v1 실시간 대전 매치메이킹 ──────────────────────────────────────────

export function onPvpFindClick(callback) {
  pvpFindButtonEl.addEventListener("click", (e) => {
    e.stopPropagation(); // 메뉴 클릭(=봇 연습 시작)으로 번지지 않게
    callback();
  });
}

// 랭크전 도중 이탈 페널티(profile.js의 pvpPenaltyRemainingMs) — 남은 시간이 있으면
// "1v1 대전 찾기" 버튼을 잠그고 카운트다운을 보여준다. 로그인 직후(남아 있던 페널티
// 반영)와 이탈 처리 직후에 main.js가 부른다. 페널티가 걸려 있는 동안만 1초마다 스스로를
// 다시 불러 갱신하다가, 풀리면 타이머를 멈춘다.
let pvpPenaltyTimerId = null;

export function syncPvpPenaltyUI(profile) {
  const remaining = profile.pvpPenaltyRemainingMs;
  if (remaining <= 0) {
    pvpFindButtonEl.disabled = false;
    pvpPenaltyTextEl.hidden = true;
    if (pvpPenaltyTimerId !== null) {
      clearInterval(pvpPenaltyTimerId);
      pvpPenaltyTimerId = null;
    }
    return;
  }
  pvpFindButtonEl.disabled = true;
  pvpPenaltyTextEl.hidden = false;
  pvpPenaltyTextEl.textContent = `이탈 페널티 — ${formatCountdown(remaining)} 후 다시 시도할 수 있습니다`;
  if (pvpPenaltyTimerId === null) {
    pvpPenaltyTimerId = setInterval(() => syncPvpPenaltyUI(profile), 1000);
  }
}

export function onMatchCancelClick(callback) {
  matchCancelButtonEl.addEventListener("click", (e) => {
    e.stopPropagation();
    callback();
  });
}

export function showMatchmakingWaiting() {
  matchmakingSubEl.textContent = "잠시만 기다려 주세요.";
  matchCancelButtonEl.hidden = false;
  matchEnterButtonEl.hidden = true;
  matchmakingScreenEl.hidden = false;
}

// 매칭 성공 시 곧바로 포인터락을 걸지 않는다 — requestPointerLock()은 사용자 제스처
// 직후에만 허용되는데, 비동기 매칭 대기를 거치면 그 유효기간이 지나 브라우저가 거부할 수
// 있다. 그래서 "클릭하여 입장" 버튼을 새로 띄우고 그 클릭에서 잠그게 한다.
export function showMatchmakingFound(opponentName, onEnter) {
  matchmakingSubEl.textContent = `상대를 찾았습니다: ${opponentName}`;
  matchCancelButtonEl.hidden = true;
  matchEnterButtonEl.hidden = false;
  matchmakingScreenEl.hidden = false;
  matchEnterButtonEl.onclick = (e) => {
    e.stopPropagation();
    onEnter();
  };
}

export function hideMatchmaking() {
  matchmakingScreenEl.hidden = true;
}

// ── 보석 현질(토스페이먼츠) ──────────────────────────────────────────

export function onChargeButtonClick(callback) {
  chargeButtonEl.addEventListener("click", (e) => {
    e.stopPropagation();
    callback();
  });
}

export function onChargeCloseClick(callback) {
  chargeCloseButtonEl.addEventListener("click", (e) => {
    e.stopPropagation();
    callback();
  });
}

// 패키지 버튼 라벨에 실제 가격(서버가 돌려준 1보석당 원)을 채운다 — 가격을 HTML에
// 하드코딩하지 않고 항상 서버 값을 따른다.
export function setChargePackagePrices(gemPriceKrw) {
  for (const btn of chargePackageButtons) {
    const gems = Number(btn.dataset.gems);
    btn.textContent = `${gems}개 · ${(gems * gemPriceKrw).toLocaleString("ko-KR")}원`;
  }
}

export function onChargePackageSelect(callback) {
  for (const btn of chargePackageButtons) {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      callback(Number(btn.dataset.gems));
    });
  }
}

export function onChargePayClick(callback) {
  chargePayButtonEl.addEventListener("click", (e) => {
    e.stopPropagation();
    callback();
  });
}

export function setChargeStatus(text) {
  chargeStatusEl.textContent = text ?? "";
}

// 결제 준비 중엔 패키지 버튼과 "결제하기"를 잠가서 중복 요청을 막는다.
export function setChargeBusy(busy) {
  for (const btn of chargePackageButtons) btn.disabled = busy;
  chargePayButtonEl.disabled = busy;
}

export function showChargeScreen() {
  chargeScreenEl.hidden = false;
  chargePackagesEl.hidden = false;
  chargeWidgetAreaEl.hidden = true;
  setChargeStatus("");
}

export function hideChargeScreen() {
  chargeScreenEl.hidden = true;
}

// 패키지를 고르고 나면 목록을 숨기고 결제 위젯 자리(+ "결제하기" 버튼)를 보여준다.
export function showChargeWidgetArea() {
  chargePackagesEl.hidden = true;
  chargeWidgetAreaEl.hidden = false;
}

// 메뉴 화면과 HUD 우측 하단, 그리고 탭 제목에 현재 버전을 찍습니다.
// 버그 제보를 받을 때 "어느 버전에서 났는지"를 바로 알 수 있게 하기 위한 표시입니다.
export function renderVersion() {
  el("menuVersion").textContent = VERSION_LABEL;
  el("versionBadge").textContent = VERSION_LABEL;
  document.title = `DUELS — 프로토타입 ${VERSION_LABEL}`;
}
