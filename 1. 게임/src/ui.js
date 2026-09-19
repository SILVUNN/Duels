import { VERSION_LABEL } from "./version.js";
import { CHARACTER } from "./config.js";

const el = (id) => document.getElementById(id);

const hpPlayerEl = el("hpPlayer");
const timerEl = el("timer");
const scorePlayerEl = el("scorePlayer");
const scoreBotEl = el("scoreBot");
const weaponNameEl = el("weaponName");
const ammoTextEl = el("ammoText");
const reloadTextEl = el("reloadText");
const bannerEl = el("banner");
const blockerEl = el("blocker");
const countdownEl = el("countdown");
const endScreenEl = el("endScreen");
const endTitleEl = el("endTitle");
const endScoreEl = el("endScore");
const mapLabelEl = el("mapLabel");
const difficultyLabelEl = el("difficultyLabel");
const loadoutButtons = [...document.querySelectorAll(".loadoutBtn")];

let bannerTimeout = null;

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
  ammoTextEl.textContent = weapon.def.melee ? "—" : String(weapon.ammo);
  reloadTextEl.textContent = weapon.reloading ? "재장전 중…" : "";

  updateCountdown(state, countdownLeft);
}

// 라운드 시작 전 카운트다운. 남은 시간을 올림해서 3 → 2 → 1 로 보여 준다.
function updateCountdown(state, countdownLeft) {
  if (state !== "countdown") {
    countdownEl.classList.remove("show");
    return;
  }
  const n = Math.ceil(countdownLeft);
  countdownEl.textContent = n > 0 ? String(n) : "시작!";
  countdownEl.classList.add("show");
}

export function showBanner(text, duration = 1400) {
  bannerEl.textContent = text;
  bannerEl.classList.add("show");
  if (bannerTimeout) clearTimeout(bannerTimeout);
  bannerTimeout = setTimeout(() => bannerEl.classList.remove("show"), duration);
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

// 시작 메뉴의 무기 선택 버튼. 버튼 클릭이 메뉴 전체의 "클릭해서 시작"으로
// 새지 않도록 stopPropagation한다 — 안 그러면 무기를 고르자마자 바로 시작돼 버린다.
export function onLoadoutSelect(callback) {
  for (const btn of loadoutButtons) {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const slot = Number(btn.dataset.slot);
      const index = Number(btn.dataset.index);
      for (const other of loadoutButtons) {
        if (Number(other.dataset.slot) === slot) other.classList.remove("active");
      }
      btn.classList.add("active");
      callback(slot, index);
    });
  }
}

// Esc로 메뉴가 다시 뜰 때, 게임 중 1/3 키로 슬롯을 바꿨을 수 있으니 버튼 표시를 맞춘다.
export function syncLoadoutUI(loadoutIndex) {
  for (const btn of loadoutButtons) {
    const slot = Number(btn.dataset.slot);
    const index = Number(btn.dataset.index);
    btn.classList.toggle("active", loadoutIndex[slot] === index);
  }
}

// 매치가 끝나면 배너가 아니라 화면을 덮는 결과창을 띄운다. 예전에는 4초짜리
// 배너만 지나가고 조작이 잠긴 채로 남아 "게임이 안 끝난" 것처럼 보였다.
export function showEndScreen(winner, playerScore, botScore) {
  endTitleEl.textContent = winner === "player" ? "매치 승리!" : "매치 패배";
  endTitleEl.classList.toggle("win", winner === "player");
  endTitleEl.classList.toggle("lose", winner !== "player");
  endScoreEl.textContent = `${playerScore} : ${botScore}`;
  endScreenEl.hidden = false;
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

// 메뉴 화면과 HUD 우측 하단, 그리고 탭 제목에 현재 버전을 찍습니다.
// 버그 제보를 받을 때 "어느 버전에서 났는지"를 바로 알 수 있게 하기 위한 표시입니다.
export function renderVersion() {
  el("menuVersion").textContent = VERSION_LABEL;
  el("versionBadge").textContent = VERSION_LABEL;
  document.title = `DUELS — 프로토타입 ${VERSION_LABEL}`;
}
