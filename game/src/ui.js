const el = (id) => document.getElementById(id);

const hpPlayerEl = el("hpPlayer");
const hpBotEl = el("hpBot");
const timerEl = el("timer");
const scorePlayerEl = el("scorePlayer");
const scoreBotEl = el("scoreBot");
const weaponNameEl = el("weaponName");
const ammoTextEl = el("ammoText");
const reloadTextEl = el("reloadText");
const bannerEl = el("banner");
const blockerEl = el("blocker");

let bannerTimeout = null;

export function updateHUD({ playerHP, botHP, timeLeft, playerScore, botScore, weapon }) {
  const playerPct = Math.max(0, (playerHP / 200) * 100);
  const botPct = Math.max(0, (botHP / 200) * 100);
  hpPlayerEl.style.width = `${playerPct}%`;
  hpBotEl.style.width = `${botPct}%`;

  const m = Math.floor(Math.max(0, timeLeft) / 60);
  const s = Math.floor(Math.max(0, timeLeft) % 60);
  timerEl.textContent = `${m}:${String(s).padStart(2, "0")}`;

  scorePlayerEl.textContent = String(playerScore);
  scoreBotEl.textContent = String(botScore);

  weaponNameEl.textContent = weapon.def.name;
  ammoTextEl.textContent = weapon.def.melee ? "—" : String(weapon.ammo);
  reloadTextEl.textContent = weapon.reloading ? "재장전 중…" : "";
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
