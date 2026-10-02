import * as THREE from "three";
import { CAMERA, CHARACTER, WEAPONS, SKINS } from "./config.js";
import { buildMap, getSpawnPoint } from "./map.js";
import { Player } from "./player.js";
import { Bot } from "./bot.js";
import { RemotePlayer } from "./remotePlayer.js";
import { createMultiplayer } from "./multiplayer.js";
import { RoundManager } from "./round.js";
import { createViewmodel } from "./viewmodel.js";
import { createRankBadge } from "./rankBadge.js";
import { createProfile } from "./profile.js";
import { startVersionCheck } from "./versionCheck.js";
import { signup, login, logout, fetchProfile, fetchOnlineCount, fetchPolls, createPoll, votePoll, closePoll, fetchLeaderboard } from "./api.js";
import { getChargeConfig, createOrder as createChargeOrder, createEarlyAccessPaymentOrder, createCoinOrder, mountChargeWidget, requestPayment as requestChargePayment } from "./payments.js";
import {
  updateHUD, showBanner, showMenu, hideMenu, onMenuClick, renderVersion, startOpeningScreen,
  showEndScreen, hideEndScreen, onRestartClick, setMapLabel, setDifficultyLabel,
  syncWeaponSelectPanel, showHitMarker, setScopeOverlay, syncProfileUI, onQuestClaim, onWeaponQuestClaim,
  showAuthGate, hideAuthGate, setAuthError, setAuthBusy, onAuthSubmit, setAuthUser, onLogoutClick,
  onPvpFindClick, showMatchmakingWaiting, showMatchmakingFound, hideMatchmaking,
  syncPvpPenaltyUI,
  startQuestResetTimer, startWeaponQuestResetTimer, setOnlineCount,
  onChargeButtonClick, onChargeCloseClick, onChargePackageSelect, onChargePayClick,
  showChargeScreen, hideChargeScreen, showChargeWidgetArea, setChargeStatus, setChargeBusy,
  setChargePackagePrices, setChargeCoinPackagePrices, onChargeCoinPackageSelect, setHudMode,
  onRouletteButtonClick, onRouletteClose, showRoulette, hideRoulette, setRouletteStatus,
  syncRouletteUI, onRouletteSpinClick, spinRouletteWheel,
  onEarlyAccessPayClick, onEarlyAccessClose, showEarlyAccessScreen, hideEarlyAccessScreen,
  showEarlyAccessWidgetArea, setEarlyAccessStatus, setEarlyAccessBusy,
  onShopButtonClick, onShopClose, onShopBuyClick, showShop, hideShop, syncShopUI, setShopStatus,
  onSkinShopButtonClick, onSkinShopClose, onSkinBuyClick, showSkinShop, hideSkinShop,
  syncSkinShopUI, setSkinShopStatus,
  onPatchNotesButtonClick, onPatchNotesClose, showPatchNotes, hidePatchNotes,
  onRankButtonClick, onRankClose, showRank, hideRank,
  onSettingsButtonClick, onSettingsClose, showSettings, hideSettings,
  onPollButtonClick, onPollClose, showPoll, hidePoll, setPollStatus,
  onPollCreateSubmit, clearPollCreateForm, renderPollList, onPollVoteClick, onPollAdminClose,
  onLeaderboardButtonClick, onLeaderboardClose, showLeaderboard, hideLeaderboard,
  setLeaderboardStatus, renderLeaderboard,
} from "./ui.js";
import { playAssaultRifleShot, playBurstRifleShot } from "./weaponSound.js";
import { getActionForCode } from "./keybinds.js";
import { t, getLanguage, translateWeaponName, translateSkinName } from "./language.js";

// WebGL 사용 가능 여부와 무관하게 항상 3초 뒤 걷힌다 — 아래 WebGL 체크가 실패해 스크립트가
// 일찍 멈추더라도 오프닝 화면이 영원히 덮여 있지 않도록, 다른 초기화보다 먼저 시작해 둔다.
startOpeningScreen();

// WebGL을 못 쓰는 환경(하드웨어 가속 꺼짐, 오래된 브라우저, 일부 가상 환경 등)에서는
// THREE.WebGLRenderer 생성이 그대로 예외를 던져 화면이 아무 반응 없이 멈춘 것처럼 보인다.
// 미리 검사해서 이유를 알려주는 편이 콘솔 에러만 남기고 죽는 것보다 낫다.
function webglAvailable() {
  try {
    const canvas = document.createElement("canvas");
    return !!(window.WebGLRenderingContext && (canvas.getContext("webgl2") || canvas.getContext("webgl")));
  } catch {
    return false;
  }
}

if (!webglAvailable()) {
  document.getElementById("blocker").innerHTML = `
    <div id="menu">
      <h1>DUELS</h1>
      <p class="sub">${t("webglUnavailable")}</p>
      <p class="cta">${t("webglUnavailableCta")}</p>
    </div>`;
  throw new Error("WebGL을 사용할 수 없어 게임을 시작할 수 없습니다."); // 콘솔에만 남는 진단용 메시지
}

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0a0d12);
scene.fog = new THREE.Fog(0x0a0d12, 120, 320);

scene.add(new THREE.AmbientLight(0xffffff, 0.55));
const sun = new THREE.DirectionalLight(0xffffff, 0.8);
sun.position.set(60, 120, 40);
scene.add(sun);

const camera = new THREE.PerspectiveCamera(CAMERA.fov, window.innerWidth / window.innerHeight, 0.1, 1000);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
document.body.appendChild(renderer.domElement);

// 맵 전용 그룹 — 맵을 바꿀 때 이 그룹만 통째로 지우고 다시 짓는다.
let mapGroup = new THREE.Group();
scene.add(mapGroup);
let colliders = [];
let obstacles = [];
let spawns = null;
// 로비의 떠다니는 보석 장식처럼, 맵이 "매 프레임 살짝 돌려줘야 하는" 메시를 들고 있을 때만
// 쓴다(map.js의 buildLobby 참고) — 전투 맵은 안 써서 항상 빈 배열이다.
let mapDecorations = [];

function rebuildMap(mapId) {
  scene.remove(mapGroup);
  mapGroup = new THREE.Group();
  const result = buildMap(mapGroup, mapId);
  scene.add(mapGroup);

  colliders = result.colliders;
  obstacles = result.obstacles;
  spawns = result.spawns;
  mapDecorations = result.decorations ?? [];

  if (player) player.colliders = colliders;
  if (practiceBot) {
    practiceBot.colliders = colliders;
    practiceBot.setBounds(result.bounds);
  }
}

const player = new Player(camera, renderer.domElement, colliders);
const practiceBot = new Bot(scene, colliders);
// 현재 라운드/사격 판정이 상대하는 대상 — 연습 모드에선 practiceBot, 1v1 대전 중엔
// RemotePlayer로 바뀐다. 둘 다 hp/alive/group.position/hittables 같은 최소 인터페이스가
// 같아서 이 변수 하나만 바꾸면 나머지 로직(hitscan, C4, round.js 등)은 그대로 쓸 수 있다.
let opponent = practiceBot;
let pvpMode = false;
// 무기 퀘스트 킬 판정용 — 상대에게 마지막으로 명중시킨 무기 id. 연습 모드는 이 값을 안 쓰고
// (그 자리에서 바로 opponent.alive를 확인할 수 있으므로) PvP에서만 쓴다 — 상대가 죽었다는
// death 메시지에는 어떤 무기로 죽였는지가 안 담겨 오기 때문에(0. 설계/7. 경제 시스템.md
// "무기 퀘스트" 참고), "죽기 직전 마지막으로 맞힌 무기"로 근사한다.
let lastHitWeaponId = null;
let currentOpponentRankPoints = null; // matched 메시지로 받은, 서버가 DB에서 읽은 상대 랭크
const multiplayer = createMultiplayer();
// 로그인 후 곧장 매치가 아니라 걸어다니는 대기공간(로비)부터 보여준다 — 실제 매치 맵은
// startPracticeMatch()/enterPvpWaitingRoom()이 그때 다시 rebuildMap("basic")으로 지어 준다.
let appState = "lobby"; // "lobby" | "pvpWaiting" | "match"
rebuildMap("lobby");
setHudMode("lobby");

const viewmodel = createViewmodel(window.innerWidth / window.innerHeight);
viewmodel.setWeapon(player.activeWeapon.def); // 로그인 전이라 스킨 정보가 없다 — 기본 모양으로 시작
player.onSlotChange = (weapon) => viewmodel.setWeapon(weapon.def, profile?.equippedSkinFor(weapon.def.id));

const rankBadge = createRankBadge(document.getElementById("rankBadgeCanvas"));

let profile = null; // 로그인 성공 후에 채워진다 — 그 전까지는 시작 메뉴 자체가 가려져 있다.

function syncRendererSize() {
  const aspect = window.innerWidth / window.innerHeight;
  camera.aspect = aspect;
  camera.updateProjectionMatrix();
  viewmodel.resize(aspect);
  renderer.setSize(window.innerWidth, window.innerHeight);
}

window.addEventListener("resize", syncRendererSize);
// 전체화면 전환 시 브라우저가 resize 이벤트를 곧바로 안 주는 경우가 있어(특히 진입
// 직후) 따로도 맞춘다 — 전환 애니메이션이 끝난 뒤 값이 확정되도록 한 프레임 늦춰 부른다.
document.addEventListener("fullscreenchange", () => {
  requestAnimationFrame(syncRendererSize);
});

renderVersion();
startVersionCheck();
startQuestResetTimer();
startWeaponQuestResetTimer(() => profile); // profile은 로그인 전엔 null — 타이머 쪽에서 그때는 건너뛴다

// 시작 메뉴의 "지금 1v1 대기/대전 중" 인원수 — 로그인 여부와 무관하게 5초마다 갱신한다.
// 실패해도(서버 재시작 등) 조용히 넘어가고 다음 주기에 다시 시도한다.
function pollOnlineCount() {
  fetchOnlineCount().then(({ count }) => setOnlineCount(count)).catch(() => {});
}
pollOnlineCount();
setInterval(pollOnlineCount, 5000);

// ── 로그인 ────────────────────────────────────────────────────────────
// 로그인하기 전에는 시작 메뉴 대신 계정 화면만 뜬다(#blocker는 기본 hidden). 세션 토큰만
// localStorage에 남기고, 레벨/보석 등 실제 진행 상황은 로그인한 계정으로 서버
// (3. 서버/server.py)에 저장한다 — 0. 설계/7. 경제 시스템.md "저장" 참고.
const SESSION_KEY = "duels.session.token";
let sessionToken = null;
let currentUsername = null;

function storeToken(token) {
  try { localStorage.setItem(SESSION_KEY, token); } catch { /* 프라이빗 모드 등 — 세션 유지만 안 될 뿐 */ }
}
function loadStoredToken() {
  try { return localStorage.getItem(SESSION_KEY); } catch { return null; }
}
function clearStoredToken() {
  try { localStorage.removeItem(SESSION_KEY); } catch { /* 무시 */ }
}

// freshLogin: 방금 아이디/비밀번호로 로그인·회원가입했을 때만 true다(세션 재사용 때는
// false) — 서버가 이번 응답에서 "관리자" 쿠키를 막 심어 줬는데, 이미 로드된 페이지는
// 그 전에 받은(지연 적용 중이던) 예전 파일일 수 있어 한 번 새로고침해 최신을 받는다.
// 세션 재사용 때는 쿠키가 이전부터 있었으니 애초에 최신 파일로 로드됐을 것이다.
function enterGame(token, username, serverProfile, { freshLogin = false } = {}) {
  sessionToken = token;
  currentUsername = username;
  storeToken(token);
  profile = createProfile(token, username, serverProfile);
  setAuthUser(username);
  if (freshLogin && profile.isAdmin) {
    location.reload();
    return;
  }
  hideAuthGate();
  syncProfileUI(profile);
  syncPvpPenaltyUI(profile);
  showMenu();
}

// 새로고침 후에도 로그인 상태가 이어지도록, 저장해 둔 세션 토큰으로 먼저 재로그인을 시도한다.
async function tryResumeSession() {
  const token = loadStoredToken();
  if (!token) {
    showAuthGate();
    return;
  }
  try {
    const { profile: serverProfile, username } = await fetchProfile(token);
    enterGame(token, username, serverProfile);
  } catch {
    clearStoredToken(); // 세션이 만료됐거나 서버가 안 떠 있는 상태 — 다시 로그인하게 한다
    showAuthGate();
  }
}

onAuthSubmit({
  onLogin: async (username, password) => {
    if (!username || !password) {
      setAuthError(t("authFillRequired"));
      return;
    }
    setAuthError(null);
    setAuthBusy(true);
    try {
      const { token, profile: serverProfile, username: name } = await login(username, password);
      enterGame(token, name, serverProfile, { freshLogin: true });
    } catch (err) {
      setAuthError(err.message);
    } finally {
      setAuthBusy(false);
    }
  },
  onSignup: async (username, password) => {
    if (!username || !password) {
      setAuthError(t("authFillRequired"));
      return;
    }
    setAuthError(null);
    setAuthBusy(true);
    try {
      const { token, profile: serverProfile, username: name } = await signup(username, password);
      enterGame(token, name, serverProfile, { freshLogin: true });
    } catch (err) {
      setAuthError(err.message);
    } finally {
      setAuthBusy(false);
    }
  },
});

onLogoutClick(async () => {
  if (sessionToken) {
    try { await logout(sessionToken); } catch { /* 어차피 로컬 세션은 지운다 */ }
  }
  clearStoredToken();
  sessionToken = null;
  currentUsername = null;
  profile = null;
  setAuthUser(null);
  hideMenu();
  showAuthGate();
});

tryResumeSession();

// 메뉴를 클릭해 게임을 시작하는 순간(사용자 제스처)에 전체화면도 함께 요청한다 — 포인터락과
// 같은 이유로, 나중에 따로 요청하면 제스처가 아니라 브라우저가 거부할 수 있다. 이미
// 전체화면이거나 브라우저가 지원하지 않으면 조용히 무시한다(전체화면은 필수 기능이 아니다).
function requestFullscreenIfPossible() {
  if (document.fullscreenElement) return;
  document.documentElement.requestFullscreen?.().catch(() => {});
}

onMenuClick(() => {
  requestFullscreenIfPossible();
  player.controls.lock();
});
player.controls.addEventListener("lock", () => {
  hideMenu();
  hideMatchmaking(); // 대기 중 Esc로 띄웠던 "계속 대기/입장" 안내도 다시 잠기면 같이 걷힌다
});
player.controls.addEventListener("unlock", () => {
  // 교전 중(active)에 포인터락이 풀리면(Esc 등) 그 즉시 패배 처리한다 — keydown에서
  // Escape를 직접 감지하는 방식은 브라우저가 Esc로 포인터락을 풀 때 그 이벤트보다 먼저/
  // 나중에 처리될지가 보장되지 않아 안 될 때가 있었다. "unlock" 이벤트는 원인과 무관하게
  // 포인터락이 실제로 풀린 시점을 항상 정확히 알려주므로 여기서 처리한다. 라운드 사이
  // 무기 선택 시간(countdown)에 상점을 보려고 여는 건 여기 해당하지 않는다(state가 다르다).
  if (appState === "match" && roundManager.state === "active") {
    forfeitMatch();
    return;
  }
  // 1v1 상대를 기다리는 중에 Esc를 누르면 정상 메뉴로 돌아가지 않는다("매칭 상관없이
  // 바로 이동" 요청과 함께 확정 — 대기열에서 나갈 방법을 안 준다). 매칭은 백그라운드에서
  // 계속되고, 화면에는 "클릭하면 계속 대기" 안내만 뜬다.
  if (appState === "pvpWaiting") {
    showMatchmakingWaiting(() => player.controls.lock());
    return;
  }
  // 매치가 끝나서 푼 잠금이면 시작 메뉴 대신 결과창이 떠 있어야 한다.
  if (roundManager.state !== "matchEnd") {
    showMenu();
    syncProfileUI(profile); // 게임 중 헤드샷/매치로 퀘스트 진행도가 바뀌었을 수 있다
  }
});

// ── 무기 상점 (구매 전용 — 장착은 라운드 시작 전 10초 무기 선택 창에서 키보드로 한다) ──
onShopButtonClick(() => {
  syncShopUI(profile);
  showShop();
});
onShopClose(hideShop);
onShopBuyClick((weaponId) => {
  // 아직 출시 전인 무기는 보석으로 살 수 없다 — 대신 돈을 내고 바로 받는 얼리액세스로
  // 보낸다(사용자 확정, 아래 "얼리액세스" 절).
  if (!profile.isReleased(weaponId)) {
    openEarlyAccessScreen(weaponId);
    return;
  }
  if (!profile.purchaseWeapon(weaponId)) {
    setShopStatus(t("shopNotEnoughGems"));
    return;
  }
  syncProfileUI(profile);
  syncShopUI(profile);
  setShopStatus(t("shopPurchaseComplete", translateWeaponName(weaponId)));
});

// ── 스킨 상점 (무기 상점과 분리된 별도 화면 — 사용자 확정, 0. 설계/7. 경제 시스템.md
// "스킨") — 안 산 스킨은 구매, 이미 산 스킨은 장착/해제 토글로 같은 버튼이 겸한다. ──
onSkinShopButtonClick(() => {
  syncSkinShopUI(profile);
  showSkinShop();
});
onSkinShopClose(hideSkinShop);
onSkinBuyClick((skinId) => {
  const def = SKINS.find((s) => s.id === skinId);
  const alreadyOwned = profile.isSkinOwned(skinId);
  const ok = alreadyOwned ? profile.toggleSkin(skinId) : profile.purchaseSkin(skinId);
  if (!ok) {
    setSkinShopStatus(t("shopNotEnoughGems"));
    return;
  }
  syncProfileUI(profile);
  syncSkinShopUI(profile);
  const nowEquipped = profile.equippedSkinFor(def.weaponId) === skinId;
  const skinName = translateSkinName(skinId);
  setSkinShopStatus(
    alreadyOwned
      ? nowEquipped ? t("skinEquippedStatus", skinName) : t("skinUnequippedStatus", skinName)
      : t("skinPurchaseComplete", skinName),
  );
  // 지금 들고 있는 무기가 이 스킨의 대상이면 1인칭 모델도 바로 갱신한다 — 상점은 매치
  // 중이 아니라 화면엔 안 보이지만, 다음 매치에서 곧장 반영되도록 상태를 맞춰 둔다.
  if (player.activeWeapon.def.id === def.weaponId) {
    viewmodel.setWeapon(player.activeWeapon.def, profile.equippedSkinFor(def.weaponId));
  }
});

// ── 룰렛(사용자 확정, 0. 설계/7. 경제 시스템.md "코인과 룰렛") — 일일 퀘스트 3개를 하루
// 안에 전부 "받기"까지 마치면 생기는 코인을 여기서 소모해 보석을 뽑는다. ──
let rouletteSpinning = false;
onRouletteButtonClick(() => {
  syncRouletteUI(profile);
  showRoulette();
});
onRouletteClose(hideRoulette);
onRouletteSpinClick(async () => {
  if (rouletteSpinning) return;
  const result = profile.spinRoulette();
  if (!result) {
    setRouletteStatus(t("rouletteNotEnoughCoins"));
    return;
  }
  rouletteSpinning = true;
  syncProfileUI(profile);
  syncRouletteUI(profile); // 코인을 바로 깎아 보여준다 — 스핀 도중 중복 클릭도 이걸로 막는다(코인 0 → 버튼 잠김)
  setRouletteStatus("");
  await spinRouletteWheel(result.index);
  setRouletteStatus(t("rouletteResult", result.gems));
  syncRouletteUI(profile); // 애니메이션 중 코인이 바뀌진 않지만, disabled 상태를 다시 한번 확실히 맞춘다
  rouletteSpinning = false;
});

onPatchNotesButtonClick(showPatchNotes);
onPatchNotesClose(hidePatchNotes);

// ── 설정 (조작 키 변경) ──────────────────────────────────────────────
// 실제 키 읽기/쓰기/저장은 keybinds.js가 다 하고, 여기서는 화면을 여닫기만 한다.
onSettingsButtonClick(showSettings);
onSettingsClose(hideSettings);

// ── 랭크전 (점수 바 + 티어 모델) ──────────────────────────────────────
onRankButtonClick(() => {
  syncProfileUI(profile);
  rankBadge.setTier(profile.rankProgress);
  rankBadge.start();
  showRank();
});
onRankClose(() => {
  rankBadge.stop();
  hideRank();
});

// ── 투표(설문, 사용자 확정) ──────────────────────────────────────────
// wkjwjn 계정만 만들고 닫을 수 있다 — 서버(3. 서버/polls.py)가 실제 권한을 검사하고,
// 여기서는 profile.isAdmin으로 만들기 폼·마감 버튼을 보여줄지만 결정한다(화면 편의일
// 뿐 강제력은 없다). 한 계정 한 표·부계정 악용 방지(기기 쿠키+IP 상한)도 서버가 판단해
// 에러 메시지로 알려주면 그대로 보여준다.
async function loadPolls() {
  try {
    const { polls } = await fetchPolls(sessionToken);
    renderPollList(polls, profile.isAdmin);
  } catch (err) {
    setPollStatus(err.message);
  }
}

onPollButtonClick(() => {
  clearPollCreateForm();
  showPoll(profile.isAdmin);
  loadPolls();
});
onPollClose(hidePoll);

onPollCreateSubmit(async (question, options) => {
  if (!question || options.length < 2) {
    setPollStatus(t("pollNeedTwoOptions"));
    return;
  }
  try {
    await createPoll(sessionToken, question, options);
    clearPollCreateForm();
    setPollStatus(t("pollCreateComplete"));
    loadPolls();
  } catch (err) {
    setPollStatus(err.message);
  }
});

onPollVoteClick(async (pollId, optionIndex) => {
  try {
    await votePoll(sessionToken, pollId, optionIndex);
    setPollStatus(t("pollVoteComplete"));
    loadPolls();
  } catch (err) {
    setPollStatus(err.message);
  }
});

onPollAdminClose(async (pollId) => {
  try {
    await closePoll(sessionToken, pollId);
    setPollStatus(t("pollCloseComplete"));
    loadPolls();
  } catch (err) {
    setPollStatus(err.message);
  }
});

// ── 리더보드(레벨/랭크전, 사용자 확정) ──────────────────────────────────
onLeaderboardButtonClick(() => {
  showLeaderboard();
  fetchLeaderboard(sessionToken)
    .then((data) => renderLeaderboard(data, currentUsername))
    .catch((err) => setLeaderboardStatus(err.message));
});
onLeaderboardClose(hideLeaderboard);

onQuestClaim((questId) => {
  if (profile.claimQuest(questId)) {
    showBanner(t("questRewardBanner"), 1200);
    syncProfileUI(profile);
  }
});

onWeaponQuestClaim((weaponId) => {
  if (profile.claimWeaponQuest(weaponId)) {
    showBanner(t("weaponQuestRewardBanner"), 1200);
    syncProfileUI(profile);
  }
});

// ── 보석 현질(토스페이먼츠) ──────────────────────────────────────────
// 결제 성공/실패는 항상 charge-result.html로 리다이렉트됐다 돌아오는 흐름이라(토스 위젯이
// 브라우저 최상위 창을 이동시킨다), 보석이 실제로 늘어난 건 다음 로그인/새로고침 때
// tryResumeSession()의 fetchProfile()이 그대로 반영한다 — 여기서 따로 동기화하지 않는다.
let chargeConfig = null;
let currentChargeOrder = null;

onChargeButtonClick(async () => {
  if (!sessionToken) return;
  showChargeScreen();
  setChargeStatus(t("loading"));
  try {
    chargeConfig = await getChargeConfig();
  } catch (err) {
    setChargeStatus(err.message);
    return;
  }
  if (!chargeConfig.enabled) {
    setChargeStatus(t("chargeUnavailable"));
    return;
  }
  setChargeStatus("");
  setChargePackagePrices(chargeConfig.gemPriceKrw);
  setChargeCoinPackagePrices(chargeConfig.coinPriceKrw);
});

onChargeCloseClick(() => {
  hideChargeScreen();
  currentChargeOrder = null;
});

onChargePackageSelect(async (gems) => {
  if (!chargeConfig?.enabled) return;
  setChargeBusy(true);
  setChargeStatus(t("creatingOrder"));
  try {
    const order = await createChargeOrder(sessionToken, gems);
    const widgets = await mountChargeWidget({
      clientKey: chargeConfig.clientKey,
      username: currentUsername,
      amount: order.amount,
      methodsSelector: "#chargeMethods",
      agreementSelector: "#chargeAgreement",
    });
    currentChargeOrder = { ...order, widgets, kind: "gems" };
    showChargeWidgetArea();
    setChargeStatus(t("chargePackageBtn", order.gems, order.amount.toLocaleString("ko-KR")));
  } catch (err) {
    setChargeStatus(err.message);
  } finally {
    setChargeBusy(false);
  }
});

// 코인 패키지(사용자 확정 — 1코인 = 500원) — 보석 패키지와 같은 위젯 자리·결제 버튼을
// 쓰되, 주문 생성만 다른 API(createCoinOrder)를 부르고 currentChargeOrder.kind로 어느
// 쪽 주문인지 기억해 뒀다가 결제 클릭·리다이렉트(extraParams)에서 구분한다.
onChargeCoinPackageSelect(async (coins) => {
  if (!chargeConfig?.enabled) return;
  setChargeBusy(true);
  setChargeStatus(t("creatingOrder"));
  try {
    const order = await createCoinOrder(sessionToken, coins);
    const widgets = await mountChargeWidget({
      clientKey: chargeConfig.clientKey,
      username: currentUsername,
      amount: order.amount,
      methodsSelector: "#chargeMethods",
      agreementSelector: "#chargeAgreement",
    });
    currentChargeOrder = { ...order, widgets, kind: "coins" };
    showChargeWidgetArea();
    setChargeStatus(t("chargeCoinPackageBtn", order.coins, order.amount.toLocaleString("ko-KR")));
  } catch (err) {
    setChargeStatus(err.message);
  } finally {
    setChargeBusy(false);
  }
});

onChargePayClick(async () => {
  if (!currentChargeOrder) return;
  setChargeBusy(true);
  try {
    const isCoins = currentChargeOrder.kind === "coins";
    await requestChargePayment(currentChargeOrder.widgets, {
      orderId: currentChargeOrder.orderId,
      gems: currentChargeOrder.gems,
      orderName: isCoins ? t("coinsOrderName", currentChargeOrder.coins) : undefined,
      username: currentUsername,
      extraParams: isCoins ? { kind: "coins" } : {},
    });
    // 성공하면 브라우저가 토스 결제창으로 이동한다 — 보통 여기 이후 코드는 실행되지 않는다.
  } catch (err) {
    setChargeStatus(err.message);
    setChargeBusy(false);
  }
});

// ── 얼리액세스 결제(아직 출시일이 안 된 무기를 돈 내고 바로 받기, 사용자 확정) ──────────
// 가격은 서버가 정한다(3. 서버/payments.py) — 보석 충전과 같은 원칙으로, 클라이언트는
// weaponId만 말하고 금액(보석 가격 × 50원)은 서버가 계산한다.
let currentEarlyAccessOrder = null;

async function openEarlyAccessScreen(weaponId) {
  const weaponName = translateWeaponName(weaponId);
  showEarlyAccessScreen(weaponName);
  setEarlyAccessStatus(t("loading"));
  try {
    chargeConfig = chargeConfig ?? await getChargeConfig();
  } catch (err) {
    setEarlyAccessStatus(err.message);
    return;
  }
  if (!chargeConfig.enabled) {
    setEarlyAccessStatus(t("chargeUnavailable"));
    return;
  }
  setEarlyAccessBusy(true);
  try {
    const order = await createEarlyAccessPaymentOrder(sessionToken, weaponId);
    const widgets = await mountChargeWidget({
      clientKey: chargeConfig.clientKey,
      username: currentUsername,
      amount: order.amount,
      methodsSelector: "#earlyAccessMethods",
      agreementSelector: "#earlyAccessAgreement",
    });
    currentEarlyAccessOrder = { ...order, widgets };
    showEarlyAccessWidgetArea();
    setEarlyAccessStatus(t("earlyAccessStatus", weaponName, order.amount.toLocaleString("ko-KR")));
  } catch (err) {
    setEarlyAccessStatus(err.message);
  } finally {
    setEarlyAccessBusy(false);
  }
}

onEarlyAccessClose(() => {
  hideEarlyAccessScreen();
  currentEarlyAccessOrder = null;
});

onEarlyAccessPayClick(async () => {
  if (!currentEarlyAccessOrder) return;
  setEarlyAccessBusy(true);
  try {
    await requestChargePayment(currentEarlyAccessOrder.widgets, {
      orderId: currentEarlyAccessOrder.orderId,
      orderName: t("earlyAccessOrderName", translateWeaponName(currentEarlyAccessOrder.weaponId)),
      username: currentUsername,
      extraParams: { kind: "earlyaccess", weaponId: currentEarlyAccessOrder.weaponId },
    });
    // 성공하면 브라우저가 토스 결제창으로 이동한다 — 보통 여기 이후 코드는 실행되지 않는다.
  } catch (err) {
    setEarlyAccessStatus(err.message);
    setEarlyAccessBusy(false);
  }
});

let c4Cooldown = 0;
const activeC4 = [];
const activeGrenades = [];
const activeRockets = [];
const activeExplosions = [];

function placeC4() {
  if (c4Cooldown > 0 || !canPlayerAct()) return;
  c4Cooldown = WEAPONS.c4.cooldown;

  const geo = new THREE.SphereGeometry(0.8, 12, 12);
  const mat = new THREE.MeshStandardMaterial({ color: 0xff3333, emissive: 0x440000 });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.copy(camera.position);
  mesh.position.y = 0.8;
  scene.add(mesh);
  activeC4.push({ mesh, timer: WEAPONS.c4.fuseTime });
}

// 라운드가 끝나면 남은 폭탄/수류탄/로켓도 같이 치운다 — 안 그러면 다음 라운드 대기 중에 터진다.
function clearThrowables() {
  for (const bomb of activeC4) scene.remove(bomb.mesh);
  activeC4.length = 0;
  c4Cooldown = 0;

  for (const g of activeGrenades) scene.remove(g.mesh);
  activeGrenades.length = 0;

  for (const r of activeRockets) scene.remove(r.mesh);
  activeRockets.length = 0;

  for (const e of activeExplosions) {
    scene.remove(e.mesh);
    e.mesh.geometry.dispose();
    e.mesh.material.dispose();
  }
  activeExplosions.length = 0;

  flameStreamMesh.visible = false; // Esc 이탈 등으로 갑자기 멈춰도 화염이 안 남게 한다
}

function updateC4(dt) {
  if (c4Cooldown > 0) c4Cooldown -= dt;

  for (let i = activeC4.length - 1; i >= 0; i--) {
    const bomb = activeC4[i];
    bomb.timer -= dt;
    if (bomb.timer <= 0) {
      detonateC4(bomb);
      activeC4.splice(i, 1);
    }
  }
}

function detonateC4(bomb) {
  scene.remove(bomb.mesh);
  const radius = WEAPONS.c4.explosionRadius;

  if (opponent.alive && bomb.mesh.position.distanceTo(opponent.group.position) <= radius) {
    damageOpponent("c4", WEAPONS.c4.explosionDamage, false);
    showHitMarker(WEAPONS.c4.explosionDamage, "body");
  }
  if (player.alive && bomb.mesh.position.distanceTo(camera.position) <= radius) {
    damageLocalPlayer(WEAPONS.c4.explosionDamage);
  }
}

// 수류탄: 문서상 "맞추면 데미지"만 있고 폭발 반경 규정이 없어, 직격 판정만 한다 (C4처럼 범위
// 폭발이 아니다). 포물선으로 날아가다 상대에 닿거나, 바닥에 떨어지거나, 일정 시간이 지나면 사라진다.
function throwGrenade() {
  const dir = new THREE.Vector3();
  camera.getWorldDirection(dir);
  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.5, 10, 10),
    new THREE.MeshStandardMaterial({ color: 0x4a5a2a }),
  );
  mesh.position.copy(camera.position);
  scene.add(mesh);
  activeGrenades.push({ mesh, velocity: dir.multiplyScalar(WEAPONS.grenade.throwSpeed), life: 3 });
}

function updateGrenades(dt) {
  for (let i = activeGrenades.length - 1; i >= 0; i--) {
    const g = activeGrenades[i];
    g.velocity.y -= CHARACTER.gravity * 0.5 * dt;
    g.mesh.position.addScaledVector(g.velocity, dt);
    g.life -= dt;

    let remove = g.life <= 0 || g.mesh.position.y <= 0.5;
    if (opponent.alive && g.mesh.position.distanceTo(opponent.group.position) < 3) {
      damageOpponent("grenade", WEAPONS.grenade.damage, false);
      showHitMarker(WEAPONS.grenade.damage, "body");
      remove = true;
    }

    if (remove) {
      scene.remove(g.mesh);
      activeGrenades.splice(i, 1);
    }
  }
}

// RPG 로켓: 히트스캔이 아니라 실제로 날아가다 상대에 직격하거나 바닥에 닿으면 터진다
// (0. 설계/5. 아이템/총기류/0. 무기 개요.md "RPG·페인트볼 건 구현"). 수류탄과 달리 거의
// 중력 없이 일직선으로 날아간다.
function fireRocket() {
  const def = WEAPONS.rpg;
  const dir = new THREE.Vector3();
  camera.getWorldDirection(dir);

  const group = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(0.12, 0.12, 0.5, 10),
    new THREE.MeshStandardMaterial({ color: 0x33383f }),
  );
  body.rotation.x = Math.PI / 2;
  group.add(body);
  const nose = new THREE.Mesh(
    new THREE.ConeGeometry(0.12, 0.3, 10),
    new THREE.MeshStandardMaterial({ color: 0xaa2222 }),
  );
  nose.rotation.x = -Math.PI / 2;
  nose.position.z = -0.4;
  group.add(nose);

  group.position.copy(camera.position);
  group.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, -1), dir);
  scene.add(group);
  activeRockets.push({
    mesh: group,
    direction: dir.clone(), // 넉백 방향 — 명중 시점 카메라가 아니라 발사 당시 방향을 쓴다
    velocity: dir.multiplyScalar(def.rocketSpeed),
    life: 3,
  });
}

function updateRockets(dt) {
  const def = WEAPONS.rpg;
  for (let i = activeRockets.length - 1; i >= 0; i--) {
    const r = activeRockets[i];
    r.mesh.position.addScaledVector(r.velocity, dt);
    r.life -= dt;

    const groundHit = r.mesh.position.y <= 0.3; // "땅에 닿으면 바로 폭발"
    let directHit = false;

    if (opponent.alive) {
      const distToBody = r.mesh.position.distanceTo(opponent.group.position);
      const headPos = opponent.headMesh?.getWorldPosition(new THREE.Vector3());
      const distToHead = headPos ? r.mesh.position.distanceTo(headPos) : Infinity;
      directHit = distToHead < 2 || distToBody < 2;
      if (directHit) {
        const isHead = distToHead < distToBody;
        const dmg = isHead ? def.headDamage : def.bodyDamage;
        applyDamage({ def }, isHead ? "head" : "body", { body: dmg, head: dmg }, r.direction);
      }
    }

    if (directHit || groundHit || r.life <= 0) {
      explodeRocket(r.mesh.position, def, directHit);
      scene.remove(r.mesh);
      activeRockets.splice(i, 1);
    }
  }
}

// 로켓이 터지는 자리에서 한 번에 처리한다: 이펙트 + (직격이 아니었다면) 스플래시 데미지 +
// 반경 안의 상대/나 둘 다에게 넉백(수평)·공중 띄우기(수직)를 건다. 직격이면 위에서 이미
// 데미지를 줬으니 스플래시로 중복 지급하지 않는다. "자기가 쏜 발에는 데미지가 안 닳는다"는
// 원래 규칙대로 자신에게는 스플래시 데미지도 안 준다 — 뜨는 효과만 적용된다(무료 로켓 점프).
function explodeRocket(position, def, alreadyDamaged) {
  spawnExplosionEffect(position);

  const hitOpponent = opponent.alive && position.distanceTo(opponent.group.position) < def.explosionRadius;
  if (hitOpponent && !alreadyDamaged) {
    applyDamage({ def }, "body", { body: def.bodyDamage, head: def.bodyDamage });
  }
  if (hitOpponent) {
    const dir = opponent.group.position.clone().sub(position).normalize(); // 폭발점 → 상대 방향
    opponent.applyKnockback?.(dir.x * def.knockback, dir.z * def.knockback);
    opponent.applyLaunch?.(def.launchStrength);
  }

  if (player.alive && position.distanceTo(camera.position) < def.explosionRadius) {
    player.applyLaunch(def.launchStrength);
  }
}

// 짧게 커지면서 옅어지는 주황 구체 하나로 폭발을 표현한다 — 프로젝트 전반의 단순한
// 스타일(파티클 시스템 없이 기본 지오메트리)에 맞춘다.
function spawnExplosionEffect(position) {
  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(1, 12, 12),
    new THREE.MeshBasicMaterial({ color: 0xffaa33, transparent: true, opacity: 0.9 }),
  );
  mesh.position.copy(position);
  mesh.scale.setScalar(0.25);
  scene.add(mesh);
  activeExplosions.push({ mesh, life: 0.3, maxLife: 0.3 });
}

function updateExplosions(dt) {
  for (let i = activeExplosions.length - 1; i >= 0; i--) {
    const e = activeExplosions[i];
    e.life -= dt;
    const t = 1 - Math.max(0, e.life) / e.maxLife;
    e.mesh.scale.setScalar(0.25 + t * 2.5);
    e.mesh.material.opacity = 0.9 * (1 - t);
    if (e.life <= 0) {
      scene.remove(e.mesh);
      e.mesh.geometry.dispose();
      e.mesh.material.dispose();
      activeExplosions.splice(i, 1);
    }
  }
}

// 화염방사기 전용 화염 줄기 — 연사 속도(0.15초)가 빨라 발사마다 새로 만들면 여러 개가
// 겹쳐 지저분해지므로, 하나만 두고 매 프레임 표시 여부·길이·방향만 갱신한다. 총구 쪽은
// 좁고 먼 쪽은 넓은 원기둥으로 퍼져나가는 화염 느낌을 낸다("불을 발사한다", 사용자 확정).
// CylinderGeometry(radiusTop, radiusBottom, ...)에서 로컬 +Y가 카메라 방향(dir)으로 회전하고
// 메쉬 중심이 카메라에서 range/2만큼 앞에 있으므로, radiusTop은 사거리 끝(먼 쪽), radiusBottom은
// 카메라 바로 앞(거리 0, 총구 쪽)에 온다 — 처음엔 이걸 거꾸로(넓은 쪽을 radiusBottom=카메라
// 바로 앞) 둬서 화면이 계속 뒤덮였다("화면 전체를 뒤덮지 말라니까"). radiusTop(먼 쪽)을 넓게,
// radiusBottom(총구 쪽)을 좁게 바로잡았다.
const flameStreamMesh = new THREE.Mesh(
  new THREE.CylinderGeometry(0.55, 0.05, 1, 10, 1, true),
  new THREE.MeshBasicMaterial({
    color: 0xff7a1a, transparent: true, opacity: 0.32, side: THREE.DoubleSide, depthWrite: false,
  }),
);
flameStreamMesh.visible = false;
scene.add(flameStreamMesh);

function updateFlameStream() {
  const def = WEAPONS.flamethrower;
  const activelyFiring = player.activeWeapon.def.id === "flamethrower"
    && firing && player.activeWeapon.ammo > 0 && canPlayerAct();
  if (!activelyFiring) {
    flameStreamMesh.visible = false;
    return;
  }
  const dir = new THREE.Vector3();
  camera.getWorldDirection(dir);
  flameStreamMesh.visible = true;
  flameStreamMesh.scale.set(1, def.range, 1); // 원기둥 기본 길이 1을 사거리(range)만큼 늘린다
  flameStreamMesh.position.copy(camera.position).addScaledVector(dir, def.range / 2);
  flameStreamMesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
  flameStreamMesh.material.opacity = 0.2 + Math.random() * 0.16; // 살짝 일렁이는 느낌
}

// 라운드 시작 전 10초(countdown 상태) 동안만 쓰는 무기 선택 순환 — 포인터락을 유지한 채
// 키보드로만 조작한다(0. 설계/2. 게임 시스템.md "라운드 시작 전 무기 선택" 참고).
// 슬롯 숫자를 "다시" 눌렀을 때만 순환해야 하는데, Player._onKey가 이미 같은 키로
// activeSlot을 먼저 바꿔버려서 사후에 player.activeSlot을 비교하면 처음 누름과 다시 누름을
// 구분할 수 없다 — 그래서 이 파일이 직접 마지막으로 누른 슬롯 숫자를 따로 기억한다.
let lastDigitSlot = null;

function cycleLoadoutSlot(slot) {
  const list = player.loadout[slot];
  const unlockedIdx = list.map((_, i) => i).filter((i) => profile.isUnlocked(list[i].def.id));
  if (unlockedIdx.length <= 1) return; // 고를 게 하나뿐이면 순환할 게 없다
  const pos = unlockedIdx.indexOf(player.loadoutIndex[slot]);
  const next = unlockedIdx[(pos + 1) % unlockedIdx.length];
  player.selectLoadout(slot, next); // 활성 슬롯이면 onSlotChange가 뷰모델(1인칭 총 모델)도 갱신한다
  syncWeaponSelectPanel(player.loadoutIndex, profile);
}

const roundManager = new RoundManager({
  player,
  bot: opponent,
  respawnPlayer: () => {
    clearThrowables();
    player.spawnAt(getSpawnPoint(spawns, "red", CHARACTER.eyeHeight));
  },
  respawnBot: () => opponent.spawnAt(getSpawnPoint(spawns, "blue", 0)),
  onCountdownStart: () => {
    lastDigitSlot = null;
    syncWeaponSelectPanel(player.loadoutIndex, profile);
  },
  onRoundEnd: (winner, playerScore, botScore) => {
    const text = winner === "player" ? t("roundWin") : winner === "bot" ? t("roundLose") : t("roundDraw");
    showBanner(`${text}  (${playerScore} : ${botScore})`);
  },
  onMatchEnd: (winner, playerScore, botScore) => {
    firing = false;
    const expBefore = { level: profile.level, exp: profile.exp, expToNext: profile.expToNext };
    const progress = profile.addMatchResult(winner === "player");
    // 봇 연습 매치는 랭크 대상이 아니다 — 1v1 대전(pvpMode)일 때만 랭크 포인트를 매긴다.
    const rankResult = pvpMode
      ? profile.applyRankResult(winner === "player", currentOpponentRankPoints)
      : undefined;
    showEndScreen(winner, playerScore, botScore, progress, rankResult, expBefore);
    player.controls.unlock();
    if (pvpMode) endPvpMatch();
  },
});

roundManager.respawnPlayer();
roundManager.respawnBot();

function restartMatch() {
  firing = false; // 결과창의 "다시 하기" 클릭이 그대로 사격 입력으로 이어지지 않게
  hideEndScreen();
  roundManager.resetMatch();
  player.controls.lock();
}

onRestartClick(restartMatch);

// 교전 중(active) Esc로 이탈하면 패배 처리하고 경험치는 0이다 — 정상 패배(25exp)보다 더
// 가혹하게 둬서 도중 이탈을 억제한다(사용자 확인 완료). 라운드 사이 무기 선택/상점 확인을
// 위한 Esc는 여기 해당하지 않는다(countdown 상태는 대상이 아님).
function forfeitMatch() {
  firing = false;
  const expBefore = { level: profile.level, exp: profile.exp, expToNext: profile.expToNext };
  const rankResult = pvpMode
    ? profile.applyRankResult(false, currentOpponentRankPoints)
    : undefined;
  const progress = profile.addForfeitResult(pvpMode);
  showEndScreen("bot", roundManager.playerScore, roundManager.botScore, progress, rankResult, expBefore);
  roundManager.forceMatchEnd();
  if (pvpMode) endPvpMatch();
  syncPvpPenaltyUI(profile);
}

// ── 1v1 실시간 대전 ──────────────────────────────────────────────────
// 매치메이킹 성공 시 opponent를 RemotePlayer로 바꾸고, 매치가 끝나면(승패든 상대 이탈이든)
// 다시 practiceBot으로 되돌린다 — "다시 하기"/Enter는 항상 연습 모드를 재시작하고, 1v1은
// 매번 메뉴에서 새로 "대전 찾기"를 눌러야 한다(끊긴 소켓으로 이어서 재시작하지 않는다).
function endPvpMatch() {
  pvpMode = false;
  opponent = practiceBot;
  roundManager.setOpponent(practiceBot);
  multiplayer.disconnect();
}

// "1v1 대전 찾기"를 누르는 그 즉시(매칭 성공 여부와 무관하게) 대전 맵으로 순간이동한다
// (사용자 확정 — "찾고 입장하기"의 2단계 클릭 대신 바로 이동). 아직 상대가 없으니
// roundManager는 건드리지 않는다 — appState가 "match"가 아니라 "pvpWaiting"인 동안은
// roundManager.update()가 안 불려서(위 animate() 참고) 라운드가 저절로 시작되지 않고,
// 그냥 빈 맵을 자유롭게 돌아다니게만 된다.
function enterPvpWaitingRoom() {
  appState = "pvpWaiting";
  pvpMode = true;
  rebuildMap("basic"); // 두 클라이언트가 같은 맵을 보도록 강제 고정 — M키로 갈라지면 판정이 어긋난다
  setHudMode("pvpWaiting");
  requestFullscreenIfPossible();
  player.controls.lock(); // 이 클릭(사용자 제스처) 안에서 걸어야 브라우저가 허용한다
}

// 연결 실패 등으로 매칭 자체가 무산됐을 때 로비로 되돌린다.
function leavePvpWaitingRoom() {
  appState = "lobby";
  pvpMode = false;
  rebuildMap("lobby");
  setHudMode("lobby");
}

// 실제로 라운드를 시작한다 — 포인터가 이미 잠긴 상태여야 한다(잠금 자체는 호출부에서
// 사용자 제스처 안에 걸려 있어야 함). 맵은 enterPvpWaitingRoom에서 이미 지어 뒀다.
function beginPvpRound(opponentName, opponentRankPoints) {
  currentOpponentRankPoints = opponentRankPoints ?? 0;
  appState = "match";
  opponent = new RemotePlayer(scene);
  roundManager.setOpponent(opponent);
  setHudMode("match");
  roundManager.resetMatch();
  showBanner(t("opponentBanner", opponentName), 1500); // 이제 "찾았습니다" 화면 없이 곧장 시작하니 이름은 배너로 알려준다
}

// 로비에서 Enter를 누르면 봇 연습 매치를 시작한다 — 이미 포인터락 상태라 재잠금은 필요 없고,
// 걷던 자리에서 곧바로 매치 맵으로 장면만 바뀐다. M키로 골라 둔 맵(MAP_CYCLE[mapIndex])을
// 그대로 쓴다 — 예전엔 여기서 "basic"을 그대로 박아 둬서, M으로 다른 맵을 골라 로비를
// 걸어다녀도 실제 매치는 항상 기본 맵에서 시작되는 버그가 있었다(발견 즉시 수정).
function startPracticeMatch() {
  appState = "match";
  opponent = practiceBot;
  roundManager.setOpponent(practiceBot);
  rebuildMap(MAP_CYCLE[mapIndex].id);
  setHudMode("match");
  roundManager.resetMatch();
}

multiplayer.onOpponentState((msg) => opponent.applyNetworkState?.(msg));

multiplayer.onOpponentHit((msg) => damageLocalPlayer(msg.amount));

multiplayer.onOpponentDeath(() => {
  opponent.reportDeath?.();
  profile.addKill(lastHitWeaponId); // 근사 판정 — 위 lastHitWeaponId 선언부 주석 참고
});

multiplayer.onOpponentLeft(() => {
  if (!pvpMode) return;
  firing = false;
  const expBefore = { level: profile.level, exp: profile.exp, expToNext: profile.expToNext };
  const progress = profile.addMatchResult(true); // 상대가 나갔으니 승리 처리
  const rankResult = profile.applyRankResult(true, currentOpponentRankPoints);
  showBanner(t("opponentLeft"), 1500);
  showEndScreen("player", roundManager.playerScore, roundManager.botScore, progress, rankResult, expBefore);
  player.controls.unlock();
  endPvpMatch();
});

// 이미 맵에 들어와 기다리던 중이므로(enterPvpWaitingRoom), 포인터가 여전히 잠겨 있는
// 보통의 경우엔 클릭 한 번 없이 그 자리에서 곧장 라운드가 시작된다. 대기 중 Esc를 눌러
// 잠금이 풀려 있던 드문 경우에만 "상대를 찾았습니다 — 클릭하면 입장" 화면을 잠깐 보여준다
// (그 클릭이 requestPointerLock에 필요한 새 사용자 제스처 역할을 한다).
multiplayer.onMatched((msg) => {
  if (player.controls.isLocked) {
    beginPvpRound(msg.opponent, msg.opponentRankPoints);
  } else {
    showMatchmakingFound(msg.opponent, () => {
      player.controls.lock();
      beginPvpRound(msg.opponent, msg.opponentRankPoints);
    });
  }
});

multiplayer.onError((message) => {
  showBanner(message, 1800);
  hideMatchmaking();
  if (appState === "pvpWaiting") {
    leavePvpWaitingRoom();
    player.controls.unlock();
  }
});

onPvpFindClick(() => {
  if (!sessionToken) return;
  if (profile.pvpPenaltyRemainingMs > 0) return; // 이탈 페널티 중 — 버튼이 잠겨 있지만 방어적으로 한 번 더 막는다
  enterPvpWaitingRoom();
  multiplayer.connect(sessionToken)
    .then(() => multiplayer.joinQueue())
    .catch(() => {
      showBanner(t("matchmakingUnavailable"), 1800);
      leavePvpWaitingRoom();
      player.controls.unlock();
    });
});

// 맵/봇 난이도는 메뉴가 떠 있을 때(포인터 잠금 전)만 M/N 키로 바꾼다 — 대전 도중 바뀌면
// 위치·시야 판정이 애매해지므로, 바꾸는 즉시 매치를 새로 시작한다.
const MAP_CYCLE = [{ id: "basic" }, { id: "sniper" }, { id: "neon" }];
const DIFFICULTY_CYCLE = [{ id: "easy" }, { id: "normal" }, { id: "hard" }];
let mapIndex = 0;
let difficultyIndex = 1;

// 라벨은 language.js의 mapLabels/difficultyLabels 사전에서 지금 언어로 찾는다 — 언어를
// 바꿔도 지금 고른 맵/난이도가 바뀐 채로 다시 그려야 하므로 함수로 뽑아 두고, 언어 변경
// 이벤트에서도 다시 부른다(아래 "duels:languagechange").
function refreshCycleLabels() {
  setMapLabel(t("mapLabels")[MAP_CYCLE[mapIndex].id]);
  setDifficultyLabel(t("difficultyLabels")[DIFFICULTY_CYCLE[difficultyIndex].id]);
}
refreshCycleLabels();

document.addEventListener("keydown", (e) => {
  if (player.controls.isLocked) return;
  if (e.code === "KeyM") {
    // M은 라벨만 바꾼다 — 예전엔 여기서 곧장 rebuildMap(MAP_CYCLE[mapIndex].id)을 불러
    // 고른 전투 맵을 그 자리에서 미리 지었는데, 그러면 메뉴를 보는 동안(아직 포인터 잠금
    // 전) 화면 뒤에서 "로비" 대신 전투 맵이 미리 깔려 있다가, 클릭해서 들어가면 꾸며 둔
    // 로비 없이 곧장 빈 전투 맵 위에 서 있게 됐다(사용자 확정 — "네온 맵도 시작 전에
    // 로비로 이동되야지"). 이제 로비는 M과 무관하게 항상 그대로이고, 고른 맵은
    // startPracticeMatch()가 실제로 매치를 시작할 때만 짓는다.
    mapIndex = (mapIndex + 1) % MAP_CYCLE.length;
    refreshCycleLabels();
    roundManager.resetMatch();
  }
  if (e.code === "KeyN") {
    difficultyIndex = (difficultyIndex + 1) % DIFFICULTY_CYCLE.length;
    practiceBot.setDifficulty(DIFFICULTY_CYCLE[difficultyIndex].id); // 난이도는 봇 AI 개념이라 연습 모드 봇에만 적용한다
    refreshCycleLabels();
  }
});

// 시작 메뉴에 계속 떠 있는(=설정을 열어도 뒤에 남아 있는) 것들 중 [data-i18n]만으로는
// 못 바꾸는 부분들 — profile이 있어야 하는 퀘스트/랭크 표시, 맵·난이도 라벨을 다시 그린다.
// 조작 안내(hintLine 등)와 슬롯 라벨은 ui.js가 같은 이벤트로 스스로 처리한다.
window.addEventListener("duels:languagechange", () => {
  refreshCycleLabels();
  if (profile) syncProfileUI(profile);
});

const raycaster = new THREE.Raycaster();
const _center = new THREE.Vector2(0, 0);
const _forward = new THREE.Vector3();
const _toBot = new THREE.Vector3();
const _opponentFacing = new THREE.Vector3();
const _toAttacker = new THREE.Vector3();
const _upAxis = new THREE.Vector3(0, 1, 0);
const _dashDir = new THREE.Vector3(); // 낫 특수공격 — camera.getWorldDirection()을 담는 스크래치

function canPlayerAct() {
  return player.controls.isLocked && player.alive && roundManager.state === "active";
}

// 조준 시야각을 목표치로 부드럽게 옮기고, 마우스 감도를 같은 비율로 낮춘다 — 화면상
// 같은 거리를 움직이려면 실제로는 더 적게 돌리면 되므로 시야각이 좁을수록 정밀해진다.
function updateAim(dt) {
  const zoomFov = player.activeWeapon.def.zoomFov;
  const scoped = aiming && canPlayerAct() && !!zoomFov;
  const targetFov = scoped ? zoomFov : CAMERA.fov;
  if (Math.abs(camera.fov - targetFov) > 0.01) {
    camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 10);
    camera.updateProjectionMatrix();
  }
  player.controls.pointerSpeed = camera.fov / CAMERA.fov;
  setScopeOverlay(scoped, zoomFov); // 조준 가능한 총(zoomFov 있음)만 원형 스코프 뷰로 덮는다
}

// 총알 판정: 조준선에서 레이를 쏘되 맵 오브젝트도 함께 검사한다.
// 예전에는 봇 메시만 검사해서 벽 너머로도 총알이 맞았다 — 엄폐물이 생긴 뒤로는 치명적이다.
// maxRange가 있으면(화염방사기처럼 근접 사거리인 무기) 그 거리를 넘어서는 못 맞힌다 —
// 문서 미기재라 무기 정의의 def.range를 그대로 재사용한다(설계 결정).
function hitscan(maxRange) {
  if (!opponent.alive) return null;
  raycaster.far = maxRange ?? Infinity;
  raycaster.setFromCamera(_center, camera);
  const hits = raycaster.intersectObjects([...opponent.hittables, ...obstacles], false);
  if (hits.length === 0) return null;
  return hits[0].object.userData.hitType ?? null; // 벽에 먼저 막혔거나 사거리 밖이면 null
}

// 근접 판정: 조준선에 정확히 맞출 필요 없이, 사거리 안 + 정면 각도 안이면 맞는다.
// 3.5 units + 픽셀 단위 조준을 요구하던 예전 방식은 사실상 맞출 수 없었다.
// def.backstabDamage가 있는 무기(칼)만 추가로 "백스탭"인지 확인한다 — 주먹 등 나머지
// 근접무기는 항상 "body"만 돌려준다(기존 동작 그대로).
function meleeScan(def) {
  if (!opponent.alive) return null;

  _toBot.subVectors(opponent.group.position, camera.position);
  _toBot.y = 0;
  const distance = _toBot.length() - CHARACTER.radius; // 상대 몸통 표면까지
  if (distance > def.range) return null;

  camera.getWorldDirection(_forward);
  _forward.y = 0;
  _forward.normalize();
  _toBot.normalize();

  const angle = THREE.MathUtils.radToDeg(_forward.angleTo(_toBot));
  if (angle > def.meleeAngle) return null;
  if (def.backstabDamage && isBackstab()) return "backstab";
  return "body";
}

// 상대가 나(공격자)에게 등을 보이고 있는지 — 상대가 바라보는 방향과 "상대→나" 방향
// 사이 각도가 충분히 벌어져 있으면(BACKSTAB_ANGLE 이상) 나는 상대 시야 밖 뒤쪽에 있다는
// 뜻이다(문서 미기재 — 설계 결정, 값 자체는 임의로 넉넉히 잡았다). 연습 모드 봇은 매
// 프레임 플레이어를 그대로 바라보도록 고정돼 있어(bot.js의 group.lookAt) 이 조건이
// 구조적으로 절대 성립하지 않는다 — 즉 봇 상대로는 백스탭이 나오지 않는다(알려진 범위,
// RPG 넉백과 같은 이유로 1v1 대전 상대만 실제 시선 방향을 갖는다).
const BACKSTAB_ANGLE = 120;
function isBackstab() {
  _opponentFacing.set(0, 0, -1).applyAxisAngle(_upAxis, opponent.group.rotation.y);
  _toAttacker.subVectors(camera.position, opponent.group.position);
  _toAttacker.y = 0;
  _toAttacker.normalize();
  return THREE.MathUtils.radToDeg(_opponentFacing.angleTo(_toAttacker)) >= BACKSTAB_ANGLE;
}

// 판정 권위 모델(2. 개발/3. 서버 기술 선택.md): 연습 모드에선 로컬 봇 hp를 바로 깎지만,
// 1v1 대전에선 "내가 맞혔다"는 내 화면 기준의 낙관적 판단일 뿐이라 직접 깎지 않고 상대에게
// hit 메시지만 보낸다 — 실제로 체력을 까는 건 그 메시지를 받은 상대 쪽 클라이언트 자신이다.
function damageOpponent(weaponId, amount, isHead) {
  lastHitWeaponId = weaponId;
  if (pvpMode) {
    multiplayer.sendHit({ amount, isHead });
  } else {
    opponent.takeDamage(amount);
    if (!opponent.alive) profile.addKill(weaponId);
  }
}

// 반대로 내가 맞았다는 통보(opponent_hit)를 받았을 때 내 체력은 내가 직접 깎는다 — 그게
// 죽음으로 이어지면 상대에게 death를 보고해 양쪽 라운드 판정이 어긋나지 않게 한다.
function damageLocalPlayer(amount) {
  player.takeDamage(amount);
  if (pvpMode && !player.alive) multiplayer.sendDeath();
}

// RPG처럼 def.knockback이 있는 무기가 맞혔을 때만 상대를 밀어낸다. knockDir을 안 넘기면
// 카메라가 보는 방향으로 민다(히트스캔 기준과 동일). 로켓은 발사 후 시간이 지나 카메라가
// 돌아가 있을 수 있어 명중 시점의 실제 이동 방향을 직접 넘긴다. 상대가 RemotePlayer(1v1
// 대전)면 위치를 직접 제어하지 않는 신뢰 모델이라 applyKnockback이 없고, 옵셔널 체이닝으로
// 조용히 무시된다 — 지금은 연습 모드의 봇만 실제로 밀려난다(알려진 범위,
// 0. 설계/2. 게임 시스템.md 참고).
function applyDamage(weapon, hitType, dmg, knockDir) {
  if (!hitType) return;
  const isHead = hitType === "head";
  const isBackstabHit = hitType === "backstab";
  const amount = isBackstabHit ? weapon.def.backstabDamage : isHead ? dmg.head : dmg.body;
  damageOpponent(weapon.def.id, amount, isHead);
  showHitMarker(amount, isBackstabHit ? "backstab" : isHead ? "head" : "body");
  if (isHead) profile.addHeadshot();
  if (weapon.def.knockback) {
    const dir = knockDir ?? camera.getWorldDirection(_forward);
    opponent.applyKnockback?.(dir.x * weapon.def.knockback, dir.z * weapon.def.knockback);
  }
}

// weapon.fire()/useSpecial()의 반환값을 실제 효과로 옮긴다 — 사격/근접 타격 배열,
// 자가 치유(heal), 투척(throw), 이동속도 버프(speedBoost), 조준 방향 대쉬(dash) 다섯
// 가지 모양을 여기서 한 곳에 모아 처리한다.
function resolveAction(weapon, result) {
  if (!result) return;

  if (result.heal) {
    player.heal(result.heal);
    return;
  }

  if (result.speedBoost) {
    player.applySpeedBoost(result.speedBoost.amount, result.speedBoost.duration);
    return;
  }

  if (result.dash) {
    // "쳐다보는 방향으로 대쉬"(사용자 확정) — 카메라가 지금 보는 3D 방향(피치 포함)을
    // 그대로 player.applyDash에 넘긴다. 위를 보면 위로, 정면을 보면 앞으로 튀어 나간다.
    player.applyDash(result.dash, camera.getWorldDirection(_dashDir));
    return;
  }

  if (result.throw) {
    if (weapon.def.id === "grenade") {
      throwGrenade();
    } else if (weapon.def.id === "rpg") {
      viewmodel.onFire();
      for (let i = 0; i < result.count; i++) fireRocket();
    }
    return;
  }

  viewmodel.onFire();
  // 사용자 확정 — 무기 발사음(현재는 돌격소총·점사소총만). 점사소총은 burstCount 덕에 한
  // 트리거에도 weapon.fire()가 발마다 따로 불려 resolveAction도 발마다 도니, 여기서
  // 한 번 재생하면 "따따딱" 세 발이 각각 소리난다(src/weapons.js의 burstIndex 참고).
  if (weapon.def.id === "assaultRifle") playAssaultRifleShot();
  else if (weapon.def.id === "burstRifle") playBurstRifleShot();
  // 스프링("점프력을 더 올려준다" + 허버링) — 명중 여부와 무관하게 휘두를 때마다 뜬다.
  // RPG 로켓 점프와 같은 순수 수직 물리(applyLaunch)를 쓰되, 낫의 대쉬와 달리 조준 방향을
  // 타지 않는다. hoverDuration을 같이 넘기면 정점에서 그 시간만큼 허버링한다(사용자
  // 확정, 0. 설계/5. 아이템/총기류/3. 3번 슬롯 (유틸리티).md "스프링" 참고).
  if (weapon.def.launchSelf) player.applyLaunch(weapon.def.launchSelf, weapon.def.hoverDuration ?? 0);
  for (const dmg of result) {
    applyDamage(weapon, weapon.def.melee ? meleeScan(weapon.def) : hitscan(weapon.def.range), dmg);
  }
}

function handlePrimaryFire() {
  if (!canPlayerAct()) return;
  const weapon = player.activeWeapon;
  const result = weapon.fire();
  // 스나이퍼는 조준 중 한 발을 쏘면 반동으로 스코프가 풀린다("스코프 킥", 사용자 확정) —
  // X를 계속 누르고 있어도 다시 조준되지 않고, 한 번 떼었다 다시 눌러야 스코프가 켜진다
  // (아래 sniperScopeLocked 선언부 주석 참고). result가 null이면(탄약 없음 등 실제로
  // 못 쐈으면) 스코프를 풀지 않는다.
  if (result && weapon.def.id === "sniper" && aiming) {
    aiming = false;
    sniperScopeLocked = true;
  }
  resolveAction(weapon, result);
}

function handleSpecial() {
  if (!canPlayerAct()) return;
  const weapon = player.activeWeapon;
  resolveAction(weapon, weapon.useSpecial?.());
}

// 좌클릭을 누르고 있는 동안 계속 발사한다. 실제 발사 간격은 무기의 fireDelay가 정한다
// (돌격소총 0.5초 / 핸드건 0.4초 — 설계 문서 수치).
let firing = false;

// 조준(스코프) 키를 누르고 있으면 조준 상태 — 시야각이 무기별로 좁아져 상대가 더 크게
// 보인다(0. 설계/5. 아이템/총기류/0. 무기 개요.md "조준(스코프) 확정" 참고). 총이 아닌
// 무기(주먹·메디킷·수류탄)는 zoomFov가 없어 눌러도 아무 효과가 없다.
let aiming = false;

// 스나이퍼로 조준 중 한 발을 쏘면 스코프가 풀리는데(스코프 킥, handlePrimaryFire 참고),
// 이 값이 true인 동안은 조준 키를 계속 눌러 둔 상태여도(브라우저 키 반복 이벤트 포함)
// 다시 조준되지 않는다 — 실제로 손을 떼는 순간(up 이벤트)에만 풀린다.
let sniperScopeLocked = false;

// 발사/조준은 설정 화면(keybinds.js)에서 키보드 키로도, 마우스 버튼으로도 바꿀 수 있어
// 마우스·키보드 이벤트를 둘 다 듣고 getActionForCode로 "지금 이 입력이 무슨 기능인지"를
// 물어본다 — 기본값은 각각 좌클릭/X 키라 기존 동작과 동일하다.
document.addEventListener("mousedown", (e) => {
  const action = getActionForCode(`Mouse${e.button}`);
  if (action === "fire") firing = true;
  else if (action === "aim" && !sniperScopeLocked) aiming = true;
});
document.addEventListener("mouseup", (e) => {
  const action = getActionForCode(`Mouse${e.button}`);
  if (action === "fire") firing = false;
  else if (action === "aim") { aiming = false; sniperScopeLocked = false; }
});
document.addEventListener("keydown", (e) => {
  const action = getActionForCode(e.code);
  if (action === "fire") firing = true;
  else if (action === "aim" && !sniperScopeLocked) aiming = true;
});
document.addEventListener("keyup", (e) => {
  const action = getActionForCode(e.code);
  if (action === "fire") firing = false;
  else if (action === "aim") { aiming = false; sniperScopeLocked = false; }
});
window.addEventListener("blur", () => { firing = false; aiming = false; sniperScopeLocked = false; });

// 조준/발사를 마우스 우클릭에 배정한 경우, 그 우클릭에 브라우저 컨텍스트 메뉴가 뜨지
// 않게 막는다 — 포인터가 잠겨 있는 동안(실제 플레이 중)에만 막는다.
document.addEventListener("contextmenu", (e) => {
  if (player.controls.isLocked) e.preventDefault();
});

document.addEventListener("keydown", (e) => {
  // 결과창에서는 포인터 잠금이 풀려 있으므로 잠금 검사보다 먼저 처리한다.
  if (e.code === "Enter" && roundManager.state === "matchEnd") {
    restartMatch();
    return;
  }
  if (!player.controls.isLocked) return;
  // 로비를 걷다가 Enter를 누르면 봇 연습 매치를 시작한다.
  if (e.code === "Enter" && appState === "lobby") {
    startPracticeMatch();
    return;
  }
  const action = getActionForCode(e.code);
  if (action === "special") handleSpecial();
  if (action === "placeC4") placeC4();

  // 라운드 시작 전 10초(무기 선택 시간) 동안만: 같은 슬롯 숫자를 다시 누르면 그 슬롯 안
  // 무기를 순환한다. Player._onKey가 이미 이 키로 activeSlot을 바꿨으니, 여기서는 "이번에
  // 누른 슬롯이 저번과 같은가"만 이 파일이 직접 기억해 판단한다.
  if (appState === "match" && roundManager.state === "countdown") {
    const slot = { Digit1: 1, Digit2: 2, Digit3: 3 }[e.code];
    if (slot) {
      if (lastDigitSlot === slot) cycleLoadoutSlot(slot);
      lastDigitSlot = slot;
    }
  }
});

const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.1);

  if (player.controls.isLocked) {
    if (appState === "lobby" || appState === "pvpWaiting") {
      // 로비, 그리고 1v1 상대를 기다리는 동안(대전 맵에 순간이동한 채로 대기 —
      // "매칭 상관없이 바로 이동" 요청): 둘 다 전투/라운드 없이 그냥 걸어다니기만 한다.
      // roundManager.update()를 안 부르니 state가 그대로 멈춰 있어 canPlayerAct()가
      // 자연히 false가 되고, 사격도 저절로 막힌다(별도 방어 코드 불필요).
      player.update(dt);
    } else if (roundManager.state === "active") {
      // 점사(burstCount) 무기는 트리거를 한 번만 눌러도(짧게 클릭해도) 마우스를 뗀 뒤까지
      // "따따딱" 나머지 발이 자동으로 마저 나가야 한다 — midBurst가 그동안 계속 참이라
      // firing이 꺼져도 이 프레임 루프가 이어서 fire()를 불러 준다.
      if (firing || player.activeWeapon.midBurst) handlePrimaryFire();
      player.update(dt);
      // RemotePlayer.update(dt)는 뒤의 봇 전용 인자(플레이어 위치/피격 콜백)를 그냥 무시한다 —
      // 그래서 여기서 모드 분기 없이 같은 호출로 연습 모드/1v1 대전 둘 다 처리된다.
      opponent.update(dt, camera.position, (dmg) => damageLocalPlayer(dmg));
      if (pvpMode) {
        multiplayer.sendState({
          pos: [camera.position.x, Math.max(0, player.feetY), camera.position.z],
          rotY: camera.rotation.y,
          hp: player.hp,
          alive: player.alive,
        });
      }
      updateC4(dt);
      updateGrenades(dt);
      updateRockets(dt);
      updateExplosions(dt);
      updateFlameStream();
    } else {
      player.activeWeapon.update(dt);
      flameStreamMesh.visible = false; // 교전 중이 아니면(대기·재장전 등) 화염도 안 보여야 한다
    }
    if (appState === "match") roundManager.update(dt);
  }

  for (const deco of mapDecorations) deco.rotation.y += dt * (deco.userData.spinSpeed ?? 0.3);

  updateAim(dt);

  viewmodel.update(dt, {
    moving: player.moving,
    reloading: player.activeWeapon.reloading,
    reloadProgress: player.activeWeapon.reloadProgress,
    ready: roundManager.state === "active",
  });

  updateHUD({
    playerHP: player.hp,
    timeLeft: roundManager.timeLeft,
    playerScore: roundManager.playerScore,
    botScore: roundManager.botScore,
    weapon: player.activeWeapon,
    state: roundManager.state,
    countdownLeft: roundManager.countdownLeft,
  });

  renderer.render(scene, camera);

  // 뷰모델은 월드를 다 그린 뒤 깊이만 지우고 덧그린다 — 벽에 파고들지 않게.
  renderer.autoClear = false;
  renderer.clearDepth();
  renderer.render(viewmodel.scene, viewmodel.camera);
  renderer.autoClear = true;
}

animate();
