import { VERSION_LABEL } from "./version.js";
import { CHARACTER, WEAPONS } from "./config.js";

const el = (id) => document.getElementById(id);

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
const mapLabelEl = el("mapLabel");
const difficultyLabelEl = el("difficultyLabel");
const loadoutButtons = [...document.querySelectorAll(".loadoutBtn")];
const profileLevelEl = el("profileLevel");
const profileExpFillEl = el("profileExpFill");
const profileExpTextEl = el("profileExpText");
const profileGemsEl = el("profileGems");
const questRows = [...document.querySelectorAll(".questRow")];
const authGateEl = el("authGate");
const authFormEl = el("authForm");
const authUsernameEl = el("authUsername");
const authPasswordEl = el("authPassword");
const authErrorEl = el("authError");
const authLoginBtnEl = el("authLoginBtn");
const authSignupBtnEl = el("authSignupBtn");
const authUserLabelEl = el("authUserLabel");
const logoutButtonEl = el("logoutButton");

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

// 시작 메뉴의 무기 선택 버튼. 버튼 클릭이 메뉴 전체의 "클릭해서 시작"으로
// 새지 않도록 stopPropagation한다 — 안 그러면 무기를 고르자마자 바로 시작돼 버린다.
//
// 버튼이 곧 상점이다: 잠긴 무기를 누르면 callback이 구매를 시도하고, 성공(true 반환)
// 했을 때만 "선택됨" 표시로 넘어간다 — 보석이 모자라 실패하면 화면은 그대로 둔다.
export function onLoadoutSelect(callback) {
  for (const btn of loadoutButtons) {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const slot = Number(btn.dataset.slot);
      const index = Number(btn.dataset.index);
      if (!callback(slot, index)) return;
      for (const other of loadoutButtons) {
        if (Number(other.dataset.slot) === slot) other.classList.remove("active");
      }
      btn.classList.add("active");
    });
  }
}

// 레벨/경험치 바/보석과, 잠긴 무기 버튼의 자물쇠·가격 표시를 profile 상태에 맞춰 갱신한다.
// 구매 직후·퀘스트 수령 직후·메뉴가 다시 뜰 때마다 부른다.
export function syncProfileUI(profile) {
  profileLevelEl.textContent = `Lv.${profile.level}`;
  profileExpFillEl.style.width = `${(profile.exp / profile.expToNext) * 100}%`;
  profileExpTextEl.textContent = `${profile.exp} / ${profile.expToNext}`;
  profileGemsEl.textContent = `💎 ${profile.gems}`;

  for (const btn of loadoutButtons) {
    const weaponId = btn.dataset.weapon;
    if (!weaponId) continue; // 무료 기본 무기 버튼에는 data-weapon이 없다
    const def = WEAPONS[weaponId];
    const locked = !profile.isUnlocked(weaponId);
    btn.classList.toggle("locked", locked);
    let badge = btn.querySelector(".price");
    if (locked) {
      if (!badge) {
        badge = document.createElement("span");
        badge.className = "price";
        btn.appendChild(badge);
      }
      badge.textContent = `🔒${def.price}`;
    } else {
      badge?.remove();
    }
  }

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
export function showEndScreen(winner, playerScore, botScore, progress) {
  endTitleEl.textContent = winner === "player" ? "매치 승리!" : "매치 패배";
  endTitleEl.classList.toggle("win", winner === "player");
  endTitleEl.classList.toggle("lose", winner !== "player");
  endScoreEl.textContent = `${playerScore} : ${botScore}`;
  endProgressEl.textContent = progress.leveledUp
    ? `+${progress.expGained} EXP · 레벨업! Lv.${progress.level} (+${progress.gemsGained}💎)`
    : `+${progress.expGained} EXP`;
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

// 메뉴 화면과 HUD 우측 하단, 그리고 탭 제목에 현재 버전을 찍습니다.
// 버그 제보를 받을 때 "어느 버전에서 났는지"를 바로 알 수 있게 하기 위한 표시입니다.
export function renderVersion() {
  el("menuVersion").textContent = VERSION_LABEL;
  el("versionBadge").textContent = VERSION_LABEL;
  document.title = `DUELS — 프로토타입 ${VERSION_LABEL}`;
}
