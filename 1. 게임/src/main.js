import * as THREE from "three";
import { CAMERA, CHARACTER, WEAPONS, SKINS, MAP, MATCH, PASS, SKIN_DRAW, RANKED_RULES, EARLY_ACCESS } from "./config.js";
import { buildMap, getSpawnPoint } from "./map.js";
import { registerCustomMap, customMapData } from "./customMap.js";
import { createMapMaker } from "./mapMaker.js";
import { Player } from "./player.js";
import { Bot } from "./bot.js";
import { RemotePlayer } from "./remotePlayer.js";
import { createMultiplayer } from "./multiplayer.js";
import { createSpectator } from "./spectator.js";
import { RoundManager } from "./round.js";
import { createViewmodel, buildC4WorldMesh, thrownGrenadeLook } from "./viewmodel.js";
import { captureMapPreview } from "./mapPreview.js";
import { createRankBadge } from "./rankBadge.js";
import { createRoulette3D } from "./roulette3d.js";
import { createWeaponPreview, renderWeaponThumbnails } from "./weaponPreview.js";
import { createOutfitPreview, renderOutfitThumbnails } from "./outfitPreview.js";
import { createGemPreview, renderGemThumbnails, renderCoinThumbnails, gemPileFor } from "./gemPreview.js";
import { coinPileFor } from "./coinModel.js";
import { createProfile } from "./profile.js";
// 시즌 종료 강등 모션에서 "강등 전/후가 어느 티어였는지"를 가리는 데 쓴다.
import { getRankInfo, getDisplayRankInfo, maxRankPoints, ELITE } from "./ranks.js";
// 신뢰도 기준치까지 몇 점 남았는지 — 막는 조건과 안내 문구가 같은 곳에서 나오게 한다
// (0. 설계/8. 신뢰도.md, src/trust.js).
import { pointsToUnlockRanked, TRUST_RANKED_MIN } from "./trust.js";
import { startVersionCheck } from "./versionCheck.js";
// 랭크 구역별 규칙 — 밴픽·3판2선·무기 조건·시즌 무료 무기(0. 설계/4. 랭크 시스템.md "구역별 규칙").
import { rankedRulesFor, rankedWeaponCounts, rankedEntryShortfall, seasonFreeWeapons } from "./rankRules.js";
import { createBanScreen } from "./banScreen.js";
import { createWeaponProgressScreen } from "./weaponProgressScreen.js";
import { buildRangeMap, createRangeTargets } from "./shootingRange.js";
import { createRangeUi } from "./rangeUi.js";
import { setClubTagToken, rememberClubTag, rememberFrame, pinFrame, pinMark, displayName } from "./clubTag.js";
import {
  reportWeaponStats, signup, login, saveProfileBio, buyProfileTheme, createCustomTheme, deleteCustomTheme, sendLoginCode, verifyLoginCode, fetchTwoFactor, sendTwoFactorSetupCode, enableTwoFactor, disableTwoFactor, logout, fetchProfile, sendHeartbeat, markNoticesRead, changePassword, renameAccount, claimPresence, leavePresence, fetchAnnouncement, fetchServerStatus, fetchMenuSong, fetchPolls, createPoll, votePoll, closePoll, fetchLeaderboard, fetchWeaponLeaderboard, fetchMyWeaponRanks,
  fetchBundles, buyBundleWithGems,
  fetchClub, clubRequest,
  reportPlayer,
  fetchFriends, searchFriends, sendFriendRequest, acceptFriend, declineFriend, removeFriend, hideFriendSuggestion,
  suggestFriends,
  pollParty, inviteToParty, cancelPartyInvite, acceptPartyInvite, declinePartyInvite, leaveParty, kickFromParty,
  startPartySearch, cancelPartySearch, fetchMatchHistory, recordAiMatch, buyRoyalPassWithRubies, buyUltimatePassWithRubies, fetchItemOwners } from "./api.js";
import { getChargeConfig, createOrder as createChargeOrder, createWeaponPaymentOrder, createDrawPaymentOrder, createCoinOrder, createBundlePaymentOrder, createPassPaymentOrder, createMembershipPaymentOrder, mountChargeWidget, requestPayment as requestChargePayment } from "./payments.js";
import {
  updateHUD, showBanner, showMenu, hideMenu, onMenuClick, renderVersion, startOpeningScreen,
  showEndScreen, hideEndScreen, isEndScreenOpen, onRestartClick, setMapLabel, setDifficultyLabel, setTeamSizeLabel,
  syncWeaponSelectPanel, showHitMarker, setScopeOverlay, syncProfileUI, onQuestClaim, onWeaponQuestClaim,
  showAuthGate, hideAuthGate, setAuthError, setAuthBusy, onAuthSubmit, setAuthUser, onLogoutClick,
  onPvpFindClick, showMatchmakingWaiting, hideMatchmaking, hideBanner,
  syncMatchmakingAdmin, onBotRankedClick, onNormalFindClick, syncPlayModes, onTeamSizePick, showNormalPicker, onNormalPick, botRankPointsFor, playRankMotion, clearLadderPin,
  syncPvpPenaltyUI, setEndSaveWarning, setMyRankPosition, getMyRankPosition, showRankGate, showMatchIntro, hideMatchIntro,
  startMatchWaitTimer, stopMatchWaitTimer, updateMatchWaitTimer,
  startQuestResetTimer, startWeaponQuestResetTimer, startSeasonCountdownTimer, setOnlineCount,
  onChargeButtonClick, onChargeCloseClick, onChargePackageSelect, onChargePayClick,
  showChargeScreen, hideChargeScreen, showChargeWidgetArea, setChargeStatus, setChargeBusy, attachChargePreview,
  setChargePackagePrices, setChargeCoinPackagePrices, onChargeCoinPackageSelect, setChargeDrawPackagePrices, onChargeDrawPackageSelect, setHudMode,
  onRouletteButtonClick, onRouletteClose, showRoulette, hideRoulette, setRouletteStatus,
  syncRouletteUI, onRouletteSpinClick, spinRouletteWheel, spinRouletteSkinRound, leaveRouletteSkinRound,
  onCashPayClick, onCashPayClose, showCashPayScreen, hideCashPayScreen,
  showCashPayWidgetArea, setCashPayStatus, setCashPayBusy,
  onShopButtonClick, onShopClose, onShopBuyClick, showShop, hideShop, syncShopUI, setShopStatus,
  attachWeaponPreview, attachThumbnailRenderer, playShopUnlockMotion, attachRankBadge,
  onSkinShopButtonClick, onSkinShopClose, onSkinBuyClick, showSkinShop, hideSkinShop,
  syncSkinShopUI, setSkinShopStatus, attachSkinPreview,
  onDailyShopBuy, onDailyShopReroll, onDailyShopExpire, celebrateDailyPurchase, celebrateDailyReroll,
  onTitleEquip, onFrameEquip, onAchievementScreenOpen, showAchievementScreen, refreshAchievementScreen, hideAchievementScreen,
  queueAchievementToasts, refreshProfileAchievements, onWishToggle,
  screenCovered, onGraphicsChange, setMaintenance, setReportContext, onReportSubmit,
  renderBundles, attachBundleArt, onBundleBuyClick, setBundleStatus,
  onPatchNotesButtonClick, onPatchNotesClose, showPatchNotes, hidePatchNotes, onBalanceUpdated,
  onRulesButtonClick, onRulesClose, showRules, hideRules,
  onProfileButtonClick, onProfileClose, showProfileScreen, hideProfileScreen, setProfileExtras, onLevelDetailOpen, showLevelDetail,
  onRankButtonClick, onRankClose, onRankPlay, showRank, hideRank, onEndLobbyClick, attachRoulette3D,
  onTrustButtonClick, onTrustClose, showTrust, hideTrust, syncTrustUI,
  onFriendsButtonClick, onFriendsClose, onFriendsSearch, showFriends, hideFriends, isFriendsOpen,
  setFriendsMessage, setFriendsBadge, renderFriends, renderFriendSearch,
  onClubButtonClick, onClubClose, onClubSearch, showClub, hideClub, isClubOpen, setClubMessage, setClubBadge, setClubBusy,
  renderClub, renderClubList, syncClubGems, setClubHandlers, resetClubForm, closeClubSettings, onProfileClubClick,
  renderParty, setFriendsPartyContext, showPartyToast, hidePartyToast, partyToastKey, acceptPartyToast,
  syncDormancyUI, startDormancyTimer, stopDormancyTimer,
  onSettingsButtonClick, onSettingsClose, showSettings, hideSettings, setAccountInfo, onAccountRename, onAccountPassword, onHistoryPrivacyChange, renderHistoryPrivacy, onTwoFactorSettings, startLoginTwoFactor, onProfileDeco, onMembershipButtonClick, onMembershipBuy, showMembership, hideMembership, showNotices,
  onPollButtonClick, onPollClose, showPoll, hidePoll, setPollStatus,
  onPollCreateSubmit, clearPollCreateForm, renderPollList, onPollVoteClick, onPollAdminClose,
  onLeaderboardButtonClick, onLeaderboardClose, showLeaderboard, hideLeaderboard, setLeaderboardWeaponFetcher,
  setLeaderboardStatus, renderLeaderboard,
  updateNetStats,
  onLeaderboardPlayerClick,
  onHistoryButtonClick, onHistoryClose, onHistoryBack, setHistoryHandlers, showHistory, hideHistory,
  setHistoryLoading, setHistoryError, renderHistory,
  showSpectateHud, hideSpectateHud, updateSpectateHud, updateSpectateTags, addSpectateFeed, showSpectateEnd,
  showSpectateLost, onSpectateExit, onSpectatePrev, onSpectateNext, onSpectateView,
  showPauseOverlay, hidePauseOverlay, showAnnouncementModal, hideAnnouncementModal, onAnnouncementClose,
  showAlreadyPlaying, hideAlreadyPlaying, onAlreadyPlayingSwitch, syncRankRules,
  onPassCardClick, onPassClose, showPass, hidePass, isPassOpen, syncPassUI, setPassStatus, onPassClaim,
  onPassClaimAll, onPassSkinConfirm, showPassSkinPicker, hidePassSkinPicker, playPassSkinWon, onRubyDraw, onRoyalBuyRubies, onRoyalBuyCash, onUltimateBuyRubies, onUltimateBuyCash, setPassBusy, playRubyDrawResult,
  onDrawButtonClick, onDrawClose, showDrawScreen, hideDrawScreen, syncDrawUI, setDrawStatus, setDrawHandlers, playDrawReveal, setDrawZone,
  attachOutfitThumbnailRenderer, attachWardrobePreview, setWardrobeHandlers, onWardrobeButtonClick, onWardrobeClose, showWardrobe, hideWardrobe,
  ultimateItemIds, setItemOwnerCounts,
  syncWardrobeUI, setWardrobeStatus,
  onEarlyTicketButtonClick, onEarlyTicketClose, showEarlyTickets, hideEarlyTickets, isEarlyTicketsOpen,
  syncEarlyTicketUI, setEarlyTicketStatus, setEarlyTicketHandlers, playEarlyTicketFx, playEarlyTicketUpgrade, isEaProtectOn,
  renderScoreboard, setScoreboardOpen, showRoundWin,
} from "./ui.js";
import {
  playWeaponFire, playEnemyShot, playScytheDash, playGrenadePin, playBowDraw, playBowNock,
  SKIN_SOUNDS, playMeleeImpact, playExplosion, playVoidBlast, playPixelBlast, playKillFlourish, playArcadeBlast, playCyberBlast, playAngelBlast, playEclipseBlast, playEnergyBlast, playCrystalBlast, playGeodeBlast, playPlasmaBlast, playDemonSplat, playPixelSplat, playWaterSplash, playGrenadeBounce, playC4Beep, playPaintSplat, updateWeaponLoops, startRocketLoop,
  primeWeaponSounds, playBandage, playReloadSound, playAkatMeow, playSkinDraw, playStopperBind, playNeedlePop, playNeedleStab,
} from "./weaponSound.js";
import { createStopperFx } from "./stopperFx.js";
import { buildNeedleTrap, buildNeedleGhost, needlePhase, needleRise, NEEDLE_LENGTH } from "./needleTrap.js";
import { applyOverrides, setBalanceState, fetchBalance, balanceState } from "./balance.js";
import { createFlameFx, createPaintFx, createStreakFx, createBubbleFx, createCannonballFx, PAINT_COLORS, CANDY_COLORS, DEMON_PAINT_COLORS, PIXEL_PAINT_COLORS } from "./weaponFx.js";
import { createExplosionFx } from "./explosionFx.js";
import { createKillFx, setKillFxViewHeight } from "./killFx.js";
import { segmentClosest, boxFaceNormal, blastFalloff, blastPushDir } from "./rocketMath.js";
// 라운드 시작 카운트다운·적 사망 효과음(사용자 요청 — "게임 시작할때 10초 카운트다운에
// 효과음 넣어줘. 그리고 적이 죽는 소리도").
import { playCountdownTick, playRoundStart, playDeathSound } from "./matchSound.js";
import { setMenuTrack, customTrackRev, loadCustomTrack } from "./menuSound.js";
import { isSongId } from "./songMaker.js";
import { attachButtonClickSound } from "./uiSound.js";
import { getActionForCode } from "./keybinds.js";
import { getPreference } from "./preferences.js";
import { createMatchBoard } from "./matchBoard.js";
import { t, getLanguage, translateWeaponName, translateSkinName, translateRarity, translateCosmeticName } from "./language.js";

// WebGL 사용 가능 여부와 무관하게 항상 3초 뒤 걷힌다 — 아래 WebGL 체크가 실패해 스크립트가
// 일찍 멈추더라도 오프닝 화면이 영원히 덮여 있지 않도록, 다른 초기화보다 먼저 시작해 둔다.
startOpeningScreen();

// 버튼 누르는 소리(사용자 요청) — document에 한 번 위임해 붙인다. WebGL 체크보다 먼저
// 붙여 두는 이유: WebGL을 못 쓰는 환경에서도 로그인 화면 버튼은 눌리기 때문이다.
attachButtonClickSound();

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

// 조명은 맵마다 다르다(맵이 돌려주는 env — 아래 applyMapEnv). 여기 값은 맵을 짓기 전의 기본값이다.
const ambientLight = new THREE.AmbientLight(0xffffff, 0.55);
scene.add(ambientLight);
const hemiLight = new THREE.HemisphereLight(0xffffff, 0x444444, 0);
scene.add(hemiLight);
const sun = new THREE.DirectionalLight(0xffffff, 0.8);
sun.position.set(60, 120, 40);
// 그림자(사용자 요청 — "맵이 엄청 디테일 하고 세련되게") — 해 하나만 그림자를 드리운다. 그림자
// 카메라는 맵 크기에 맞춰 applyMapEnv가 넓힌다.
sun.castShadow = getPreference("shadows") === 1; // 설정에서 그림자를 끄면 그림자 판을 아예 그리지 않는다(applyGraphicsSettings)
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.6;
scene.add(sun);
scene.add(sun.target);

const camera = new THREE.PerspectiveCamera(CAMERA.fov, window.innerWidth / window.innerHeight, 0.1, 1000);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
// 렌더링 해상도 — 화면 배율(최대 2)에 설정의 그래픽 해상도(100 · 75 · 50%)를 곱한다(아래 applyGraphicsSettings).
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2) * getPreference("renderScale"));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.appendChild(renderer.domElement);

// 맵 전용 그룹 — 맵을 바꿀 때 이 그룹만 통째로 지우고 다시 짓는다.
let mapGroup = new THREE.Group();
scene.add(mapGroup);
let colliders = [];
let obstacles = [];
// 깔린 바늘(아래 "바늘") — 라운드가 바뀌어도 남는다. 새 매치(판) · 맵이 바뀔 때만 치운다(clearNeedles). 여기(맨 위)에 선언한다 —
// 모듈을 읽는 도중 첫 rebuildMap("lobby")이 clearNeedles를 불러서, 더 아래 선언하면 "선언 전에 접근" 오류로 게임이 뜨지 않는다.
const activeNeedles = [];
let needleSeq = 0; // 내가 이번 매치에 깐 바늘 번호 — 피해 통보(needle_hit)가 어느 바늘인지 가리킨다
let spawns = null;
// 로비의 떠다니는 보석 장식처럼, 맵이 "매 프레임 살짝 돌려줘야 하는" 메시를 들고 있을 때만
// 쓴다(map.js의 buildLobby 참고) — 전투 맵은 안 써서 항상 빈 배열이다.
let mapDecorations = [];
let currentMapId = null;

// 맵이 돌려준 분위기(하늘·안개·조명·그림자 범위)를 장면에 적용한다(src/map.js의 env).
function applyMapEnv(env) {
  if (!env) return;
  scene.background = new THREE.Color(env.background);
  scene.fog = new THREE.Fog(env.fog[0], env.fog[1], env.fog[2]);
  ambientLight.intensity = env.ambient;
  if (env.hemi) {
    hemiLight.color.set(env.hemi[0]);
    hemiLight.groundColor.set(env.hemi[1]);
    hemiLight.intensity = env.hemi[2];
  } else {
    hemiLight.intensity = 0;
  }
  sun.color.set(env.sun.color);
  sun.intensity = env.sun.intensity;
  const dir = new THREE.Vector3(...env.sun.dir).normalize();
  const r = env.shadowRadius ?? 160;
  // 그림자 카메라 — 맵 전체를 덮는 정사각형. 해를 맵 반지름보다 멀리 두어 담 꼭대기까지 들어오게 한다.
  sun.position.copy(dir.multiplyScalar(r + 120));
  sun.target.position.set(0, 0, 0);
  const cam = sun.shadow.camera;
  cam.left = -r;
  cam.right = r;
  cam.top = r;
  cam.bottom = -r;
  cam.near = 1;
  cam.far = (r + 120) * 2 + 60;
  cam.updateProjectionMatrix();
}

// 맵을 바꿀 때 예전 맵의 지오메트리·재질을 GPU에서 내린다 — 꾸밈이 많아진 뒤로 지우지 않으면 맵을
// 오갈 때마다 쌓인다. 텍스처는 src/mapArt.js가 캐시해 다음에 또 쓰므로 여기서 버리지 않는다.
function disposeMapGroup(group) {
  group.traverse((obj) => {
    if (obj.geometry) obj.geometry.dispose();
    const mats = Array.isArray(obj.material) ? obj.material : obj.material ? [obj.material] : [];
    for (const m of mats) m.dispose();
  });
}

function rebuildMap(mapId) {
  currentMapId = mapId;
  clearNeedles(); // 깔린 바늘은 그 맵의 것이다
  scene.remove(mapGroup);
  disposeMapGroup(mapGroup);
  mapGroup = new THREE.Group();
  const result = mapId === "range" ? buildRangeMap(mapGroup) : buildMap(mapGroup, mapId); // 사격장은 shootingRange.js가 짓는다
  scene.add(mapGroup);
  applyMapEnv(result.env);

  colliders = result.colliders;
  obstacles = result.obstacles;
  spawns = result.spawns;
  mapDecorations = result.decorations ?? [];

  if (player) {
    player.colliders = colliders;
    player.bounds = result.bounds;
  }
  if (practiceBot) {
    practiceBot.colliders = colliders;
    practiceBot.setBounds(result.bounds);
  }
}

// 투명 + 양면 재질을 한 번에 그리기(성능 최적화 — 오래된 기기). three.js는 이런 재질을 뒷면 → 앞면 두 번에 나눠 그리는데, 그때마다
// 재질을 "다시 맞춰야 함"으로 표시해 셰이더 열쇠를 다시 계산하고 프로그램을 갈아 끼운다 — 사격장에서는 한 재질이 한 프레임에 150번씩
// 다시 맞춰지고 있었다. 순서가 상관없는 것(가산 혼합 — 빛 · 빛무리)과 납작한 판(평면 · 고리 · 원 — 한 삼각형은 앞이든 뒤든 한쪽만
// 보인다)은 한 번에 그려도 화면이 똑같다. 닫힌 투명 물체(유리 상자 등)는 예전처럼 두 번 그린다. 재질을 그리기 직전에 three.js가
// 부르는 자리(material.onBeforeRender)에서 한 번만 표시한다.
const FLAT_GEOMETRIES = new Set(["PlaneGeometry", "CircleGeometry", "RingGeometry", "ShapeGeometry"]);
THREE.Material.prototype.onBeforeRender = function singlePassWhenSafe(_renderer, _scene, _camera, geometry) {
  if (this.forceSinglePass || this.transparent !== true || this.side !== THREE.DoubleSide) return;
  if (this.blending === THREE.AdditiveBlending || FLAT_GEOMETRIES.has(geometry?.type)) this.forceSinglePass = true;
};

// 숨겨 두고 꺼내 쓰는 것들의 묶음 — 폭발 · 처치 · 무기 효과의 입자 풀(1,300개 넘는 스프라이트)과 사격장 과녁. 대부분 늘 숨어
// 있는데, three.js는 숨은 물체의 행렬도 매 프레임 다시 계산한다(장면 전체 갱신의 절반이 이것이었다). 이 묶음은 움직이지 않는
// 원점이라 자기 행렬은 건너뛰고, **보이는 것만** 갱신한다 — 숨었다가 다시 보이면 그 프레임에 바로 갱신되니 화면은 똑같다.
// 여기 넣는 것은 숨어 있는 동안 위치를 읽을 일이 없는 것뿐이다(효과 · 쓰러진 과녁).
const poolLayer = new THREE.Group();
poolLayer.matrixAutoUpdate = false;
poolLayer.updateMatrixWorld = function updateVisibleOnly(force) {
  for (const child of this.children) if (child.visible) child.updateMatrixWorld(force);
};
scene.add(poolLayer);

const player = new Player(camera, renderer.domElement, colliders);
const practiceBot = new Bot(scene, colliders);
// 사격장의 과녁 인형(0. 설계/19. 사격장.md) — 사격장에 있는 동안만 opponents가 된다(startRange).
const rangeTargets = createRangeTargets(poolLayer);
// 현재 라운드/사격 판정이 상대하는 적 "팀" — 연습 모드에선 [practiceBot] 하나뿐이고, 랭크
// 대전(1v1/2v2/3v3, 사용자 요청 — "2대2 및 3대3도 추가해줘") 중엔 RemotePlayer 1~3명으로
// 바뀐다. 전부 hp/alive/group.position/hittables 같은 최소 인터페이스를 가져서, 이 배열의
// 내용만 바꾸면 나머지 로직(hitscan, C4, round.js 등)은 "적 한 명" 대신 "적 팀 전체"를
// 루프로 도는 것만 다를 뿐 그대로 쓸 수 있다.
let opponents = [practiceBot];
// 내 편의 다른 사람들 — 연습 모드·1v1은 항상 빈 배열이고, 2v2/3v3에서만 RemotePlayer로
// 채워진다. 팀원은 각자 자기 클라이언트가 스스로 움직이므로 여기선 위치만 네트워크로 받아
// 렌더링한다(히트스캔 대상이 아니다 — 프렌들리 파이어 없음, 0. 설계/2. 게임 시스템.md).
let teammates = [];
let pvpMode = false;
// 이번 매치의 구역 규칙(서버가 matched로 알려 준다, 3. 서버/rank_rules.py) — 밴픽을 하나, 몇 판 중 이기나.
const NO_RANKED_RULES = { bans: false, bestOf: 1 };
// 계정을 만든 시각(서버가 프로필과 함께 알려 준다) — 랭크전 참가 조건 "계정 생성 3일"을 화면에 보여 주는 데 쓴다.
let accountCreatedAt = null;
let matchRules = NO_RANKED_RULES;
// 이번 판에 밴된 무기 — 양 팀 모두 못 쓴다(사용자 확정). 판마다 새로 정한다.
let bannedWeapons = new Set();
// 3판2선 — { game: 지금 몇 번째 판, wins: { A, B } }. 서버가 판마다 정해 준 점수다. 3판2선이 아니면 null.
let series = null;
// 이번 매치에서 내가 배정받은 팀 안 스폰 자리(0~2) — 서버의 matched 메시지가 알려준다.
// 1v1/연습 모드는 항상 0(가운데 자리, map.js의 teamSpawns 참고).
let mySlot = 0;

// 2v2/3v3이냐 — 경험치의 처치/사망 가산이 이때만 붙는다(사용자 확정 — "2대2나 3대3인
// 경우, 상대 처치 횟수 + 기존에 받는 EXP로 계산됨"). 연습 모드(봇 하나)와 랭크 1v1은
// 둘 다 적이 한 명이고 팀원이 없어서 false가 된다. 팀원이 중간에 나가도(opponents가 2명
// 이상 그대로) 팀전으로 남는다.
// ── 무기별 사용 통계 (관리자 페이지 "총" 탭, 사용자 요청) ──────────────────
// 라운드마다 "어떤 무기로 얼마나 피해를 줬고 그 무기를 몇 초나 들고 있었는지"를 모아,
// 라운드가 끝날 때 서버에 한 번 보낸다(3. 서버/admin.py의 record_weapon_round).
// 관리자 페이지가 이 값으로 무기별 DPS와 쓰인 라운드 수를 보여준다.
//
// 라운드 단위로 보내는 이유: 서버가 "그 무기가 쓰인 라운드 수"를 셀 수 있어야 하는데,
// 매치 단위로 합치면 한 매치에서 몇 라운드를 썼는지가 사라진다.
//
// 들고 있던 시간은 **교전 중(active)일 때만** 잰다 — 카운트다운·정산 시간까지 세면
// 무기와 상관없는 시간이 섞여 DPS가 통째로 낮아진다.
const roundWeaponStats = new Map(); // weaponId → { damage, heldMs }

// 안티치트용 매치 통계(0. 설계/10. 안티치트.md "통계 탐지") — 매치가 끝날 때 서버로 보내고
// 비운다. 서버는 이 값으로 "사람이 낼 수 없는 숫자"(명중률 98%, 헤드샷 90%, 반응 80ms)를
// 찾는다. 이 값들도 클라이언트가 보내는 거라 조작될 수 있지만, 조작해서 "사람 같은" 값을
// 만들면 그건 이미 핵의 이득을 스스로 지운 셈이다 — 공짜로 잡히는 것부터 잡는다.
let matchStats = { shots: 0, hits: 0, kills: 0, headshotKills: 0, instantReactions: 0 };
function resetMatchStats() {
  matchStats = { shots: 0, hits: 0, kills: 0, headshotKills: 0, instantReactions: 0 };
  enemyVisibleSince.clear();
}

// 적이 내 화면에 "보이기 시작한" 시각 — 반응 시간을 재는 기준이다. 사람은 적을 알아보고
// 조준해 쏘기까지 최소 150ms 안팎이 걸리므로, 80ms 안에 맞히는 일이 반복되면 사람이 아니다.
const enemyVisibleSince = new Map(); // 적 객체 → 보이기 시작한 시각(ms)
const INSTANT_REACTION_MS = 80;

function noteShotFired() {
  matchStats.shots += 1;
}

// 결과창의 "이번 판 기록"(사용자 요청 — "마지막에 뜨는 엔딩 화면도 옆으로 더 크고, 더 화려하게") — 처치 · 사망 · 쏜 수 · 맞힌 수 ·
// 헤드샷 처치 · 준 피해. 매치를 정산하면(addMatchResult · flushMatchStats) 비워지므로 그 전에 부른다.
function matchSummary() {
  return {
    kills: profile.killsThisMatch, deaths: profile.deathsThisMatch,
    shots: matchStats.shots, hits: matchStats.hits, headshotKills: matchStats.headshotKills,
    damage: profile.matchDamage ?? 0,
  };
}

function noteHitLanded(enemy) {
  matchStats.hits += 1;
  const since = enemyVisibleSince.get(enemy);
  if (since != null && performance.now() - since <= INSTANT_REACTION_MS) {
    matchStats.instantReactions += 1;
  }
}

function noteKill(isHead) {
  matchStats.kills += 1;
  if (isHead) matchStats.headshotKills += 1;
}

// 매치가 끝날 때 한 번 보낸다. 랭크전(pvpMode)만 — 연습·AI 일반 매치는 서버와 연결이 없다.
// 안티치트의 반응 시간 신호용 — 적이 내 시야(화면 중앙 기준 ±40도) 안에 **처음 들어온
// 시각**을 기록한다. 시야를 벗어나면 지워서, 다시 들어올 때 새로 재기 시작한다.
// 가려짐까지 보지는 않는다(매 프레임 레이캐스트는 비싸다) — 그래서 이 값은 "실제로 보인
// 시간"보다 길게 잡힐 수 있고, 그건 **의심을 덜 사는 쪽**이라 안전한 방향의 오차다.
const ENEMY_FOV_COS = Math.cos((40 * Math.PI) / 180);
const _toEnemy = new THREE.Vector3();
const _viewDir = new THREE.Vector3();
function trackEnemyVisibility() {
  camera.getWorldDirection(_viewDir);
  const now = performance.now();
  for (const enemy of opponents) {
    if (!enemy.alive) {
      enemyVisibleSince.delete(enemy);
      continue;
    }
    _toEnemy.subVectors(enemy.group.position, camera.position);
    if (_toEnemy.lengthSq() < 0.0001) continue;
    const inView = _viewDir.dot(_toEnemy.normalize()) >= ENEMY_FOV_COS;
    if (inView) {
      if (!enemyVisibleSince.has(enemy)) enemyVisibleSince.set(enemy, now);
    } else {
      enemyVisibleSince.delete(enemy);
    }
  }
}

function flushMatchStats() {
  const stats = matchStats;
  const wasPvp = pvpMode && !isCustomMatch();
  resetMatchStats();
  if (!wasPvp || (stats.shots === 0 && stats.hits === 0)) return;
  multiplayer.sendMatchStats(stats);
}

function weaponStatFor(weaponId) {
  let entry = roundWeaponStats.get(weaponId);
  if (!entry) {
    entry = { damage: 0, heldMs: 0 };
    roundWeaponStats.set(weaponId, entry);
  }
  return entry;
}

// 라운드가 끝날 때 한 번 보내고 비운다. 로그인 전이거나 보낼 게 없으면 아무것도 안 한다.
// 실패해도 조용히 넘어간다 — 통계 때문에 플레이가 끊기면 안 된다.
function flushWeaponStats() {
  if (roundWeaponStats.size === 0) return;
  const weapons = [...roundWeaponStats].map(([weaponId, v]) => ({
    weaponId, damage: Math.round(v.damage), heldMs: Math.round(v.heldMs),
  }));
  roundWeaponStats.clear();
  if (!sessionToken) return;
  reportWeaponStats(sessionToken, weapons).catch(() => {});
}

// 관리자 전용 — 봇과 하는 랭크 매치(사용자 요청 — "관리자 계정만 랭크 매치에 들어갔을때
// 봇이랑 하기 추가좀"). 켜져 있으면 pvpMode가 아니어도 랭크 포인트가 실제로 반영된다.
// 혼자서 티어업·강등 모션을 시험해 보라고 둔 길이라, 팀전은 지원하지 않고 봇 하나와
// 1v1로만 붙는다(모션을 보는 데는 그걸로 충분하다).
let botRankedMatch = false;
let botRankedMap = "basic"; // 봇 랭크전의 맵 — 시작할 때 랭크 맵 다섯 중 무작위(startBotRankedMatch)
let botBan = null; // 봇 랭크전의 밴 — { game, mine: { 슬롯: { weapon, by } }, timer }
// 사람과 하는 매치의 종류 — "ranked"(랭크전) | "normal"(일반 매치, 랭크 포인트가 안 움직인다).
// 대기열에 들어갈 때 정하고, 서버의 matched가 한 번 더 확정해 준다(3. 서버/match.py).
//
// 일반 매치는 예전 "AI와 일반 매치"를 대신한다(사용자 요청 — "다른 계정들을 봇 매치 못함.
// 일반 매치로 대체되서 사람 잡힘"). 이제 봇과 붙는 매치(연습 모드·봇 랭크 매치)는 전부
// 관리자 전용이고, 일반 계정은 사람과만 붙는다 — 0. 설계/2. 게임 시스템.md "일반 매치".
let pvpMatchMode = "ranked";
// 결과창의 "다시 하기"가 무엇을 다시 할지 — 방금 끝난 매치의 종류.
// "practice"(관리자 연습) | "botRanked" | "ranked" | "normal"
let lastMatchKind = null;
// 그 매치에서 봇이 가진 랭크 포인트 — 시작할 때 고정한다(관리자가 고른 ±2단계).
let botRankPoints = 0;

// 이 매치가 랭크 대상이냐 — 사람과 하는 랭크전이거나, 관리자의 봇 랭크 매치이거나.
// 일반 매치는 랭크 포인트도 휴면 방지 판수도 움직이지 않는다.
function isRankedMatch() {
  return (pvpMode && pvpMatchMode === "ranked") || botRankedMatch;
}

// 지금 매치의 종류 — 결과창·"다시 하기"에 쓴다. endPvpMatch가 pvpMode를 끄기 **전에** 불러야 한다.
function currentMatchKind() {
  if (pvpMode) return pvpMatchMode;
  return botRankedMatch ? "botRanked" : "practice";
}

// 연승을 세는 판인가 — 사람과 하는 랭크전 · 일반 매치, 그리고 **봇 매치**(봇 연습 · 봇 랭크 매치 — 관리자만 할 수 있다).
// 처음엔 봇 매치를 빼 두었는데 "봇 매치 이겼는데 보너스 안줌"(사용자 지적) — 봇 매치는 관리자만 하므로 연승을 부풀릴 걱정이 없어
// 넣었다. 보너스 경험치는 경험치를 주는 판(일반 매치 · 봇 연습)에서만 나가고, 랭크전 · 봇 랭크 매치는 연승 숫자만 올린다
// (랭크전은 경험치가 없다 — profile.js의 addMatchResult). 맵 메이커 대전("custom")은 연습이라 잇지도 끊지도 않는다.
function countsForWinStreak(kind = currentMatchKind()) {
  return kind === "ranked" || kind === "normal" || kind === "practice" || kind === "botRanked";
}

// 맵 메이커로 만든 맵의 대전 — 연습이라 경험치·보석·랭크·퀘스트·신뢰도·전적·통계가 움직이지 않는다
// (0. 설계/6. 맵/6. 맵 메이커.md). 친구끼리 처치를 주고받는 보상 악용을 막는다.
function isCustomMatch() {
  return pvpMode && pvpMatchMode === "custom";
}

// 무기 진행도의 "쓴 횟수"(던지는 것 · 쓰는 것) · 스토퍼의 "묶은 횟수" · 지뢰의 "밟힌 횟수"(0. 설계/18. 무기 진행도.md) — 처치
// (profile.addKill)와 같은 기준으로 매치에서만 센다: 로비 · 맵 메이커 시험 걷기 · 사용자 지정 방은 세지 않는다.
function noteWeaponUse(weaponId) {
  if (profile && appState === "match" && !isCustomMatch()) profile.addWeaponUse(weaponId);
}

function isTeamMatch() {
  return opponents.length > 1 || teammates.length > 0;
}
// 무기 퀘스트 킬 판정용 — 적에게 마지막으로 명중시킨 무기 id. 연습 모드는 이 값을 안 쓰고
// (그 자리에서 바로 opponents[i].alive를 확인할 수 있으므로) PvP에서만 쓴다 — 상대가
// 죽었다는 death 메시지에는 어떤 무기로 죽였는지가 안 담겨 오기 때문에(0. 설계/7. 경제
// 시스템.md "무기 퀘스트" 참고), "죽기 직전 마지막으로 맞힌 무기"로 근사한다.
let lastHitWeaponId = null;
// 실시간 대전에서 내 팀이 서는 스폰 — 서버 matched의 side(A 빨강 · B 파랑). 연습 모드는 늘 빨강.
// 예전엔 이 값이 없어 양 팀 모두 자기를 빨간 스폰에 세워 같은 자리에서 시작했다.
let mySide = "red";
// 팀 옷 색 — 위쪽 점수판의 파란 팀·빨간 팀과 같은 색이다(관전 화면 spectator.js의 TEAM_COLOR와도 같다).
const SIDE_BODY_COLOR = { red: 0xc8384a, blue: 0x3a72d8 };

// 상세 정보(V) 표 — 사용자 요청 "v를 누르면 상세 정보를 볼수 있다 … 매 라운드 업데이트 된다". 값은 matchBoard.js가
// 들고, 여기서는 킬·데스·데미지가 일어나는 자리마다 적어 넣는다.
const board = createMatchBoard();
const BOT_ROW = "__bot"; // 연습 봇의 줄 — 사람 아이디와 겹치지 않는다
// 이번 라운드에 나를 맞힌 사람들 — 죽을 때 함께 보고해 막타가 아닌 사람에게 도움이 붙는다.
const roundAttackers = new Set();

function refreshScoreboard() {
  const blue = mySide === "blue" ? roundManager.playerScore : roundManager.botScore;
  const red = mySide === "blue" ? roundManager.botScore : roundManager.playerScore;
  renderScoreboard(board.view(), blue, red);
}

function startMatchBoard() {
  if (!profile) return;
  const enemySide = mySide === "red" ? "blue" : "red";
  board.reset([
    { id: profile.username, name: profile.username, side: mySide, me: true, title: profile.title },
    ...teammates.map((r) => ({ id: r.username, name: r.username, side: mySide, title: r.title ?? "" })),
    ...opponents.map((r) => (r === practiceBot
      ? { id: BOT_ROW, name: t("scoreboardBot"), side: enemySide, local: true }
      : { id: r.username, name: r.username, side: enemySide, title: r.title ?? "" })),
  ]);
  roundAttackers.clear();
  setScoreboardOpen(false);
  refreshScoreboard();
}
// 지금 그 무기에 낀 스킨 id(없으면 null). 판정·스탯은 그대로이고 생김새·소리·이펙트만 바꾼다.
function equippedSkin(weaponId) {
  return profile?.equippedSkinFor(weaponId) ?? null;
}
// 입은 꾸미기(0. 설계/15. 꾸미기.md) — 위치 보고에 [얼굴, 위옷, 바지]로 싣는다. 안 입은 부위는 "".
function outfitCode() {
  const o = profile?.outfit;
  return o ? [o.face ?? "", o.top ?? "", o.pants ?? ""] : ["", "", ""];
}
// 발사음 id — 소리가 따로 있는 스킨이면 그 스킨 id, 아니면 무기 id다.
function fireSoundId(weaponId) {
  const skin = equippedSkin(weaponId);
  return SKIN_SOUNDS.has(skin) ? skin : weaponId;
}

// 상대·팀원이 쐈다 — 위치 보고의 발사 번호(f)가 늘 때 부른다. 내 화면에서 그 자리의 소리·반동·이펙트를
// 낸다(무기 소리는 weaponSound.js, 스킨의 물줄기·빛줄기는 weaponFx.js). 몰려 오면 세 발까지만.
const SHOT_STREAKS = {
  dualWaterGun: { color: 0xc4ecff, radius: 0.045, length: 9, life: 0.16 },
  dualEnergyPistol: { color: 0x9ff5ff, radius: 0.05, length: 6, life: 0.1, additive: true },
  slimeMachine: { color: 0x8dff3e, radius: 0.06, length: 8, life: 0.12 },
  voidHandgun: { color: 0xc98bff, radius: 0.05, length: 7, life: 0.1, additive: true },
  angelPistol: { color: 0xffe9a0, radius: 0.05, length: 7, life: 0.1, additive: true },
  cyberHandgun: { color: 0x9ffbff, radius: 0.04, length: 6, life: 0.07, additive: true },
  voidRifle: { color: 0xc98bff, radius: 0.04, length: 6, life: 0.08, additive: true },
  auroraBurstRifle: { color: 0x9dffe0, radius: 0.036, length: 7, life: 0.07, additive: true },
  cyberMinigun: { color: 0x9ffbff, radius: 0.032, length: 7, life: 0.06, additive: true },
  crystalMinigun: { color: 0xc8f4ff, radius: 0.032, length: 7, life: 0.06, additive: true },
  crystalBurstRifle: { color: 0xc8f4ff, radius: 0.04, length: 6, life: 0.08, additive: true },
  crystalStrongGun: { color: 0xc8f4ff, radius: 0.065, length: 9, life: 0.1, additive: true },
  cyberStrongGun: { color: 0x9ffbff, radius: 0.06, length: 9, life: 0.09, additive: true },
  voidPistol: { color: 0xc98bff, radius: 0.045, length: 6, life: 0.08, additive: true },
  voidSniper: { color: 0xc98bff, radius: 0.12, length: 46, life: 0.17, additive: true },
  energySniper: { color: 0x9ff5ff, radius: 0.11, length: 46, life: 0.17, additive: true },
  dragonSniper: { color: 0xffa64a, radius: 0.15, length: 46, life: 0.2, additive: true },
  ultimateSniper: { color: 0xffffff, radius: 0.16, length: 50, life: 0.24, additive: true, prism: true }, // 흰 속 · 무지개 겉(weaponFx.js)
  demonSpray: { color: 0xff5a24, radius: 0.2, length: 8, life: 0.13, additive: true },
  cyberSpray: { color: 0x9ffbff, radius: 0.05, length: 8, life: 0.08, additive: true },
  voidBurstRifle: { color: 0xc98bff, radius: 0.04, length: 6, life: 0.08, additive: true },
  cyberShotgun: { color: 0x9ffbff, radius: 0.05, length: 8, life: 0.08, additive: true },
};
// 줄기를 내 화면의 월드에도 그리는 스킨 — 물줄기처럼 1인칭 모형이 혼자 그리기에는 긴 것들이다.
const WORLD_STREAK = new Set(["voidSniper", "energySniper", "dragonSniper", "ultimateSniper", "demonSpray"]);
// 상대가 쏠 때 총구에서 튀는 빛 — 내 화면의 내 총은 1인칭 모형이 따로 그린다.
const SHOT_SPARKS = {
  akat: { count: 5, speed: 18, spread: 0.3, colors: [0xffb3c9, 0xfff1dc, 0xee9a45], life: 0.3, size: 0.28, grav: 10 },
  voidShotgun: { count: 16, speed: 46, spread: 0.2, colors: [0xc98bff, 0xe6ccff, 0x9b4dff], life: 0.3, size: 0.42, grav: 0 },
  cyberScythe: { count: 14, speed: 15, spread: 0.7, colors: [0x2ff3ff, 0xff2fb4, 0xc8feff], life: 0.4, size: 0.34, grav: 0 },
  cyberSpray: { count: 14, speed: 34, spread: 0.3, colors: [0x2ff3ff, 0xff2fb4, 0xc8feff], life: 0.3, size: 0.34, grav: 0 },
  crystalMinigun: { count: 5, speed: 26, spread: 0.3, colors: [0xbff4ff, 0xffffff, 0xc98bff], life: 0.28, size: 0.26, grav: 14 },
  crystalBurstRifle: { count: 8, speed: 30, spread: 0.26, colors: [0xbff4ff, 0xffffff, 0xc98bff], life: 0.3, size: 0.3, grav: 14 },
  pixelSpray: { count: 10, speed: 30, spread: 0.3, colors: [0xffd23c, 0xff4fa3, 0x8fe6ff], life: 0.3, size: 0.32, grav: 10 },
  crystalStrongGun: { count: 12, speed: 32, spread: 0.3, colors: [0xbff4ff, 0xffffff, 0xc98bff], life: 0.34, size: 0.34, grav: 14 },
  cyberShotgun: { count: 14, speed: 40, spread: 0.24, colors: [0x2ff3ff, 0xff2fb4, 0xc8feff], life: 0.3, size: 0.36, grav: 0 },
  reaperScythe: { count: 16, speed: 15, spread: 0.7, colors: [0xff2a3a, 0xffc9a0, 0xb0101e], life: 0.5, size: 0.42, grav: -4 },
  crystalScythe: { count: 16, speed: 16, spread: 0.7, colors: [0xbff4ff, 0xffffff, 0xc98bff], life: 0.45, size: 0.36, grav: 14 },
  cyberStrongGun: { count: 10, speed: 30, spread: 0.28, colors: [0x2ff3ff, 0xff2fb4, 0xc8feff], life: 0.3, size: 0.32, grav: 0 },
  pixelDoubleHandgun: { count: 6, speed: 26, spread: 0.3, colors: [0xffd23c, 0xd8342a, 0x6f8fd8], life: 0.26, size: 0.28, grav: 10 },
};
const DEMON_EMBERS = { count: 22, speed: 34, spread: 0.32, colors: [0xffc04a, 0xff6a24, 0xe0301e], life: 0.55, size: 0.42, grav: 16 };
// 줄기와 함께 총구에서 튀는 불티 — 내 화면과 상대 화면이 같다.
const STREAK_EMBERS = {
  demonSpray: DEMON_EMBERS,
  dragonSniper: { count: 26, speed: 30, spread: 0.3, colors: [0xffd08a, 0xff8a24, 0xd8300c], life: 0.6, size: 0.46, grav: -5 },
  ultimateSniper: { count: 28, speed: 32, spread: 0.34, colors: [0xff3d4a, 0xff8f2e, 0xffe14a, 0x4dff8a, 0x3ad7ff, 0x4f6bff, 0xb562ff, 0xffffff], life: 0.55, size: 0.4, grav: 3 }, // 일곱 빛깔 조각
};
const SPRING_SPARKS = {
  candySpring: { count: 30, speed: 24, spread: 0.9, colors: [0xff7eb6, 0xfff6f2, 0x5fe3c0, 0xffdf5a, 0xb678ff], life: 0.95, size: 0.5, grav: 34 },
  jumpBooster: { count: 26, speed: 30, spread: 0.7, colors: [0x6fe6ff, 0xffffff, 0xff9a3c], life: 0.5, size: 0.4, grav: 12 },
  voidSpring: { count: 24, speed: 22, spread: 0.8, colors: [0xc98bff, 0xffffff, 0x7a3dff], life: 0.6, size: 0.42, grav: 4 },
  crystalSpring: { count: 26, speed: 24, spread: 0.8, colors: [0xbff4ff, 0xffffff, 0xc98bff], life: 0.7, size: 0.4, grav: 18 },
};
// 스프링 스킨이 발밑에서 내는 것 — 사탕 가루, 또는 추진기의 불똥과 연기. 판정과 무관하다.
function springFx(skin, feet) {
  const at = feet.clone();
  at.y += 0.5;
  if (skin === "pixelSpring") explosionFx.pixelPuff(at, _worldUp);
  const sparks = SPRING_SPARKS[skin];
  if (!sparks) return;
  explosionFx.burstSparks(at, _worldUp, sparks);
  if (skin === "jumpBooster") explosionFx.muzzleSmoke(at, _worldDown, { count: 9, size: 1, strength: 1.4 });
}
// 화염방사기 스킨이 내는 불꽃 모양(weaponFx.js의 setStyle과 소리가 함께 쓴다).
function flameStyle(skin) {
  return skin === "smokeLauncher" ? "smoke" : skin === "pixelFlamethrower" ? "pixel" : skin === "voidFlamethrower" ? "void" : "fire";
}
const REMOTE_FLAME_HOLD_MS = 220; // 화염방사기는 발 단위가 아니라 쏘는 동안 계속 나간다
function onRemoteShots(remote, count) {
  if (remote.weaponId === "flamethrower") {
    remote.flameUntil = performance.now() + REMOTE_FLAME_HOLD_MS;
    return;
  }
  const { distance, pan } = spatialFor(remote.group.position);
  const sound = SKIN_SOUNDS.has(remote.skinId) ? remote.skinId : remote.weaponId;
  const streak = SHOT_STREAKS[remote.skinId];
  for (let i = 0; i < Math.min(3, count); i++) {
    setTimeout(() => {
      if (!remote.alive) return;
      remote.kick();
      playEnemyShot(sound, distance, pan);
      if (remote.weaponId === "spring") {
        springFx(remote.skinId, remote.group.position);
      } else if (streak) {
        streakFx.fire(remote.muzzlePosition(_remoteMuzzle), remote.lookDirection(_remoteDir), streak);
        if (STREAK_EMBERS[remote.skinId]) explosionFx.burstSparks(_remoteMuzzle, _remoteDir, STREAK_EMBERS[remote.skinId]);
      } else if (SHOT_SPARKS[remote.skinId]) {
        explosionFx.burstSparks(remote.muzzlePosition(_remoteMuzzle), remote.lookDirection(_remoteDir), SHOT_SPARKS[remote.skinId]);
      } else if (remote.skinId === "bubbleCannon") {
        bubbleFx.burst(remote.muzzlePosition(_remoteMuzzle), remote.lookDirection(_remoteDir));
      } else if (POWDER_SMOKE[remote.skinId]) {
        remotePowderShot(remote);
      } else if (remote.weaponId === "paintballGun") {
        // 상대의 페인트볼도 날아간다. 어디에 맞았는지는 쏜 쪽만 알아서 자국은 남기지 않는다.
        const origin = remote.muzzlePosition(new THREE.Vector3());
        const target = origin.clone().addScaledVector(remote.lookDirection(_remoteDir), 70);
        paintFx.fire(origin, target, null, null, paintPalette(remote.skinId), remote.skinId === "pixelPaintball", remote.skinId === "demonPaintball" ? LAVA_SHOT : null);
      }
    }, i * 45);
  }
}

// 흑색화약을 쓰는 강력 총 스킨 — 쏠 때 총구에 흰 연기가 뭉친다. 내가 쏠 때는 조준을 가리지 않게 옅게,
// 상대가 쏠 때는 멀리서도 보이게 짙게 낸다.
const POWDER_SMOKE = {
  retroHandgun: { mine: { count: 3, size: 0.5, strength: 1 }, theirs: { count: 5, size: 0.8, strength: 1.4 } },
  retroBombLauncher: { mine: { count: 6, size: 0.8, strength: 1.4 }, theirs: { count: 9, size: 1.2, strength: 2 } },
  retroStrongGun: { mine: { count: 5, size: 0.7, strength: 1.4 }, theirs: { count: 6, size: 1, strength: 1.8 } },
  retroSniper: { mine: { count: 4, size: 0.6, strength: 1.2 }, theirs: { count: 7, size: 1.1, strength: 1.9 } },
  voidSpray: { mine: { count: 6, size: 0.8, strength: 1.3, kind: 9 }, theirs: { count: 9, size: 1.1, strength: 1.5, kind: 9 } },
  cannonLauncher: { mine: { count: 8, size: 1, strength: 1.5 }, theirs: { count: 12, size: 1.5, strength: 2.2 } },
  retroRpg: { mine: { count: 7, size: 0.9, strength: 1.4 }, theirs: { count: 10, size: 1.3, strength: 2 } },
};
function powderShot(skin, def) {
  const smoke = POWDER_SMOKE[skin];
  if (!smoke) return;
  camera.getWorldDirection(_flameDir);
  const origin = muzzleWorld(new THREE.Vector3(), _flameDir);
  explosionFx.muzzleSmoke(origin, _flameDir, smoke.mine);
  if (skin !== "cannonLauncher") return;
  const { target, normal, hit } = shotImpact(def.range ?? 400);
  const face = normal?.clone(); // 포탄이 닿을 때쯤엔 공용 벡터가 다음 발의 값으로 바뀌어 있다
  cannonballFx.fire(origin, target, hit ? () => cannonImpact(target, face) : null);
}
function remotePowderShot(remote) {
  const origin = remote.muzzlePosition(new THREE.Vector3());
  const dir = remote.lookDirection(new THREE.Vector3());
  explosionFx.muzzleSmoke(origin, dir, POWDER_SMOKE[remote.skinId].theirs);
  if (remote.skinId !== "cannonLauncher") return;
  // 어디에 맞았는지는 쏜 쪽만 안다 — 내 화면에서는 그 방향의 첫 벽·바닥까지 날아간다.
  const { point, normal, blocked } = firstObstacle(origin, dir);
  cannonballFx.fire(origin, point, blocked ? () => cannonImpact(point, normal) : null);
}
// 포탄이 닿은 자리 — 작은 폭발만 보인다. 피해는 강력 총의 한 발 그대로라 주변에 튀지 않는다.
function cannonImpact(at, normal) {
  explosionFx.explode(at, { normal: normal ?? _worldUp, size: 0.3, scorch: Boolean(normal) });
  playExplosion({ ...spatialFor(at), size: 0.4 });
}

// 상대가 화염방사기를 쏘는 동안 그 총구에서 불꽃(스킨이면 연기)이 나간다.
function updateRemoteFlame(remote, dt) {
  if (!remote.alive || !(remote.flameUntil > performance.now())) return;
  remote.flameEmitter ??= { debt: 0 };
  remote.flameEmitter.style = flameStyle(remote.skinId);
  flameFx.emit(
    remote.flameEmitter, dt, remote.muzzlePosition(_remoteMuzzle), remote.lookDirection(_remoteDir),
    WEAPONS.flamethrower.range,
  );
}

// 위치 보고에 싣는 값(관전·안티치트용) — 리스폰 번호(바뀌면 서버가 그 순간이동을 봐준다), 로켓 점프
// 번호(바뀌면 잠시 빠른 비행을 봐준다), 지금까지 쏜 횟수(관전 화면이 발사음을 낸다).
let spawnSeq = 0;
let blastSeq = 0;
let shotSeq = 0;
let statusTimer = 0; // 스코어·라운드 단계 보고(초당 4번) 간격
let aiMatchStartedAt = 0; // AI 일반 매치·봇 랭크 매치의 시작 시각 — 전적의 경기 시간
// 마지막 명중이 헤드샷이었나 — 사람 상대에서는 "죽었다"는 통보만 오므로(머리였는지는 안
// 온다) 안티치트 통계의 헤드샷 처치 수를 이 값으로 근사한다(무기 퀘스트가 lastHitWeaponId를
// 쓰는 것과 같은 방식이다).
let lastHitWasHead = false;
// 이번 라운드의 패스 퀘스트 재료(0. 설계/13. 패스.md) — 내가 직접 잡은 수와 내가 받은 피해. 라운드가
// 시작될 때(onRoundStart) 0으로 돌리고, 끝날 때(onRoundEnd) profile.passOnRoundEnd로 넘긴다.
let roundKills = 0;
let roundDamageTaken = 0;
let currentEnemyRankPoints = []; // matched 메시지로 받은, 서버가 DB에서 읽은 적 팀 전원의 랭크
const multiplayer = createMultiplayer();
// 로그인 후 곧장 매치가 아니라 걸어다니는 대기공간(로비)부터 보여준다 — 실제 매치 맵은
// startPracticeMatch()/enterPvpWaitingRoom()이 그때 다시 rebuildMap("basic")으로 지어 준다.
let appState = "lobby"; // "lobby" | "pvpWaiting" | "match" | "spectate"(남의 매치를 관전 중) | "mapTest"(맵 메이커의 시험 걷기) | "range"(사격장)
let mapEditing = false;

rebuildMap("lobby");
setHudMode("lobby");

const viewmodel = createViewmodel(window.innerWidth / window.innerHeight);
// 재장전 모션의 각 동작(탄창 멈치·빠짐·꽂힘·노리쇠…)이 지나갈 때 그 소리를 낸다(src/reloadAnim.js).
viewmodel.onReloadEvent((name, weaponId) => {
  playReloadSound(name, weaponId);
  if (name === "boltForward" && equippedSkin(weaponId) === "akat") playAkatMeow();
});
viewmodel.setWeapon(player.activeWeapon.def); // 로그인 전이라 스킨 정보가 없다 — 기본 모양으로 시작
player.onSlotChange = (weapon) => {
  const skin = profile?.equippedSkinFor(weapon.def.id);
  viewmodel.setWeapon(weapon.def, skin);
  playSkinDraw(skin); // 레전드 스킨은 꺼낼 때 전용 소리가 난다
  if (appState === "range") rangeUi.setWeapon(weapon.def.id); // 사격장 기록판은 손에 든 무기의 기록을 보인다
};

const rankBadge = createRankBadge(document.getElementById("rankBadgeCanvas"));

// 무기 상점의 3D 미리보기 — 랭크 배지와 같은 이유로 WebGL은 여기서(위 webglAvailable()
// 검사를 지난 뒤에) 만들고, 화면을 쥐고 있는 ui.js에 넘겨준다. 열고 닫을 때의 start/stop과
// "어느 무기를 보여줄지"는 ui.js가 알아서 한다.
attachWeaponPreview(createWeaponPreview(document.getElementById("shopPreviewCanvas")));
// 상점 카드 썸네일 — 상점을 처음 열 때 한 번만 찍는다(src/weaponPreview.js).
attachThumbnailRenderer(renderWeaponThumbnails);
// 꾸미기(얼굴 · 위옷 · 바지) — 옷장의 도는 사람과 카드 그림. 옷장 미리보기는 처음 열 때 만든다(ui.js).
attachOutfitThumbnailRenderer(renderOutfitThumbnails);
attachWardrobePreview(createOutfitPreview);
// 스킨 상점 미리보기도 같은 모듈을 한 번 더 만들어 쓴다(사용자 요청 — "스킨 상점도
// 미리보기 나오고") — 스킨은 스킨 id로 모델이 등록돼 있어 넘기는 id만 다르다.
attachSkinPreview(createWeaponPreview(document.getElementById("skinShopPreviewCanvas")));
attachChargePreview(createGemPreview(document.getElementById("chargePreviewCanvas")), renderGemThumbnails, renderCoinThumbnails, coinPileFor);
attachBundleArt({
  preview: createGemPreview(document.getElementById("skinShopTreasureCanvas")),
  weapons: renderWeaponThumbnails, gems: renderGemThumbnails, coins: renderCoinThumbnails, gemPile: gemPileFor, coinPile: coinPileFor,
});

// 랭크전 패널의 랭크 사다리에서 커서를 올린 랭크의 배지를 미리 보여주려면 ui.js가 이 배지를
// 쥐고 있어야 한다(무기 상점 미리보기와 같은 구조) — 열고 닫을 때의 start/stop은 그대로
// 아래 onRankButtonClick/onRankClose가 맡는다.
attachRankBadge(rankBadge);
// 3D 룰렛 휠(src/roulette3d.js) — 랭크 배지와 같은 이유로 여기서 만들어 ui.js에 넘긴다. 열고 닫을 때의
// start/stop과 "어느 칸에 멈출지"는 ui.js가 맡는다.
attachRoulette3D(createRoulette3D(document.getElementById("rouletteCanvas")));

let profile = null; // 로그인 성공 후에 채워진다 — 그 전까지는 시작 메뉴 자체가 가려져 있다.
// pollServerStatus()가 로그인 전부터(관리자 예외 판단용) 참조해야 해서 "로그인" 절의
// 나머지 세션 상태보다 먼저 선언해 둔다.
let sessionToken = null;

const _bufferSize = new THREE.Vector2();
function syncRendererSize() {
  const aspect = window.innerWidth / window.innerHeight;
  camera.aspect = aspect;
  camera.updateProjectionMatrix();
  viewmodel.resize(aspect);
  renderer.setSize(window.innerWidth, window.innerHeight);
  setKillFxViewHeight(renderer.getDrawingBufferSize(_bufferSize).y); // 처치 이펙트의 점 입자 크기를 그리는 픽셀에 맞춘다
}

// 설정의 그래픽(렌더링 해상도 · 그림자)을 바로 적용한다 — 새로고침하지 않아도 된다. 그림자를 끄면 해가 그림자를 드리우지 않아
// 매 프레임의 그림자 판 그리기가 통째로 빠진다(재질은 three.js가 알아서 다시 맞춘다).
function applyGraphicsSettings() {
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2) * getPreference("renderScale"));
  sun.castShadow = getPreference("shadows") === 1;
  syncRendererSize();
}
onGraphicsChange(applyGraphicsSettings);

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
startSeasonCountdownTimer();

// 시작 메뉴의 "지금 1v1 대기/대전 중" 인원수 — 로그인 여부와 무관하게 5초마다 갱신한다. 따로 묻지 않고 아래 서버 상태
// 조회(pollServerStatus)의 응답에 실려 온다(성능 최적화 — 같은 주기의 요청 둘을 하나로 합쳤다).
//
// 탭이 가려져 있으면(최소화 · 다른 탭) 서버 상태 · 프로필을 묻지 않는다 — 보이지 않는 화면을 위해 접속자마다 서버에 요청을
// 보내던 것을 줄였다(성능 최적화). 다시 보이는 순간 한 번 바로 묻는다(아래 visibilitychange). 파티 조회는 그대로 둔다 — 다른 탭에
// 있어도 파티장의 "함께 입장"을 따라가야 한다.
const pageHidden = () => document.hidden;

// ── 관리자 페이지 연동: 서버 일시정지(사용자 요청) ───────────────────────────────
// 로그인 화면을 포함해 항상 폴링한다 — 관리자가 서버를 멈추면 아직 로그인도 안 한
// 사람까지 전부 막아야 한다("모든 접속자의 일괄 접속 일시 차단"). 이미 매치/대기열에
// 들어가 있던 사람은 이 폴링보다 먼저 웹소켓으로 즉시 알림을 받는다(아래
// multiplayer.onServerPaused). 로그인한 상태라면 토큰을 같이 보낸다 — 서버가 그
// 계정이 관리자(wkjwjn)인지 봐서 exempt를 알려준다(사용자 요청 — "관리자 계정인
// wkjwjn만 서버 일시정지를 해도 할수 있게"). 로그인 전(토큰 없음)엔 누군지 모르니
// 당연히 예외를 못 받는다.
let wasServerPaused = false;
let maintenanceActive = false; // 점검 예고 중 — 새 매치(랭크전 · 일반 매치 · 대전 방)를 시작하지 않는다
async function pollServerStatus() {
  if (pageHidden()) return;
  try {
    const { paused, message, exempt, menuTrack, menuSongRev, balanceRev, online, maintenance, maintenanceSchedule } = await fetchServerStatus(sessionToken);
    if (typeof online === "number") setOnlineCount(online);
    // 점검 예고(4. 배포/README.md "코드 갱신") — 화면 맨 위에 남은 시간을 띄우고, 그동안 새 매치를 막는다(findMatch).
    maintenanceActive = Boolean(maintenance);
    setMaintenance(maintenance ?? null, maintenanceSchedule ?? null); // 점검 예약은 시작 전까지 메뉴에 "점검 예정"으로 뜬다
    // 관리자 밸런스 패치 — 번호가 바뀌었으면 새 무기 값을 받아 온다(로비에 있을 때만, 아래 refreshBalance).
    if (typeof balanceRev === "number" && balanceRev !== balanceState.rev) refreshBalance();
    // 관리자가 고른 메뉴 배경음악을 반영한다(사용자 요청) — 이미 폴링하는 응답에 실려
    // 오므로 요청이 따로 들지 않는다. 메뉴에 머문 채 바뀌면 그 자리에서 곡이 교체된다
    // (src/menuSound.js의 setMenuTrack).
    if (menuTrack) applyMenuTrack(menuTrack, menuSongRev);
    if (paused && !exempt) {
      wasServerPaused = true;
      showPauseOverlay(message);
    } else if (wasServerPaused) {
      wasServerPaused = false;
      if (paused && exempt) {
        // 관리자는 일시정지 중에도 바로 이어서 쓸 수 있다 — 새로고침 없이 점검 화면만 걷어낸다.
        hidePauseOverlay();
      } else {
        // 완전히 해제됐다 — 멈춰 있던 동안 쌓인 상태를 일일이 복구하는 대신, 새 버전
        // 감지(versionCheck.js)와 같은 방식으로 아예 새로고침해 깨끗하게 다시 시작한다.
        location.reload();
      }
    }
  } catch {
    // 네트워크 문제 등 — 다음 주기에 다시 시도한다
  }
}
pollServerStatus();
setInterval(pollServerStatus, 5000);

// 관리자가 만든 곡(0. 설계/23. 노래 만들기.md)이면 곡 데이터를 먼저 받아 넣고 튼다 — 받기 전에 setMenuTrack을 부르면 모르는
// id라 1번 곡이 나온다. 관리자가 그 곡을 고쳐 저장하면 판(menuSongRev)이 바뀌어 다시 받는다. 받지 못하면 다음 폴링(5초)에 다시.
let menuSongLoading = false;
async function applyMenuTrack(id, rev) {
  if (!isSongId(id) || customTrackRev(id) === rev) {
    setMenuTrack(id);
    return;
  }
  if (menuSongLoading) return;
  menuSongLoading = true;
  try {
    const got = await fetchMenuSong();
    if (got?.id && got.song) {
      loadCustomTrack(got.id, got.rev, got.song);
      if (got.id === id) setMenuTrack(id);
    }
  } catch {
    // 다음 폴링에 다시 시도한다
  } finally {
    menuSongLoading = false;
  }
}
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) pollServerStatus();
});

// 관리자 밸런스 패치(0. 설계/5. 아이템/총기류/0. 무기 개요.md "관리자 밸런스 패치") — 게임을 켠 채로 있어도 새 값이 들어오게 한다.
// **로비에 있을 때만** 덮어쓴다: 매치 도중에 값이 바뀌면 나와 상대가 서로 다른 값으로 싸우게 된다(피해는 쏘는 쪽이 계산한다).
// 매치 중이면 그냥 두고, 로비로 돌아온 뒤의 다음 상태 조회(5초마다)가 다시 부른다. 무기 정의를 그 자리에서 고치므로(applyOverrides)
// 손에 든 무기도 다음 사격부터 새 값을 쓴다.
let balanceRefreshing = false;
async function refreshBalance() {
  if (balanceRefreshing || appState !== "lobby") return;
  balanceRefreshing = true;
  try {
    const state = await fetchBalance();
    if (!state || appState !== "lobby") return;
    applyOverrides(WEAPONS, state.overrides);
    setBalanceState(state);
    onBalanceUpdated();
    if (profile) syncShopUI(profile); // 가격(price)도 밸런스 패치로 바뀐다 — 상점 카드의 값을 바로 다시 쓴다
  } finally {
    balanceRefreshing = false;
  }
}

// 서버가 혼자 바꾸는 값(휴면 방지 차감 — 0. 설계/9. 휴면 방지.md, 시즌 종료 강등)을
// **새로고침 없이** 화면에 반영한다(사용자 요청 — "새로고침 안해도 바로 반영되게").
// 예전에는 다음 로그인 때까지 옛 숫자가 그대로 떠 있었다.
//
// 세 가지 조건에서만 조회한다:
//   - 로그인했고(sessionToken) 프로필이 만들어져 있을 때
//   - **로비에 있을 때** — 매치/대기 중에는 이 클라이언트가 값을 쥐고 있고, 프레임을
//     쓰는 중에 굳이 네트워크를 쓸 이유도 없다
//   - **저장 중이 아닐 때** — 보내는 중이면 서버 값이 한 박자 과거라, 그걸 받아들이면
//     방금의 변화가 되돌아간다
//
// 서버 쪽 GET /api/profile도 이 조회를 받을 때 휴면 경계를 따라잡는다(3. 서버/server.py) —
// 그래서 로비에 가만히 있어도 월요일 09:00이 지나는 순간 바가 그 자리에서 바뀐다.
const PROFILE_SYNC_INTERVAL_MS = 5000;

async function pollProfile() {
  if (!sessionToken || !profile || pageHidden()) return;
  if (appState !== "lobby") return;
  if (profile.hasPendingSave()) return;
  try {
    const { profile: serverProfile, accountCreatedAt: created } = await fetchProfile(sessionToken);
    if (created) accountCreatedAt = created;
    if (!profile.syncServerOwnedState(serverProfile)) return;
    // 바뀐 것이 있다 — 메뉴·랭크 화면·휴면 바를 그 자리에서 다시 그린다.
    syncProfileUI(profile);
    pinMark(currentUsername, profile.membershipTier ?? ""); // 다른 탭에서 켠 멤버십 · 끝난 멤버십
    syncPassUI(profile); // 관리자가 준 패스 토큰·다른 탭에서 산 패스
    syncDormancyUI(profile);
    syncTrustUI(profile);
    maybeShowSeasonResetMotion();
  } catch {
    // 네트워크 문제 등 — 다음 주기에 다시 시도한다
  }
}
setInterval(pollProfile, PROFILE_SYNC_INTERVAL_MS);
// 관리자 페이지 탭에서 돌아오면 바로 한 번 받는다 — 주기를 기다리면 방금 고른 룰렛 결과가 다음 스핀에 안 들어가
// 안 되는 것처럼 보인다(사용자 지적). 가려진 탭은 타이머가 느려져 주기가 1분까지 늘어난다.
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) pollProfile();
});

// ── 관리자 페이지 연동: 전체 공지(사용자 요청) ───────────────────────────────────
// 새 공지(이전에 확인한 적 없는 id)가 뜨면 모달로 한 번만 보여준다 — 확인한 공지 id를
// localStorage에 남겨서다(새 공지가 다시 올라오면 id가 달라 또 뜬다).
const SEEN_ANNOUNCEMENT_KEY = "duels.announcement.seenId";
let currentAnnouncementId = null;
function loadSeenAnnouncementId() {
  try { return localStorage.getItem(SEEN_ANNOUNCEMENT_KEY); } catch { return null; }
}
function storeSeenAnnouncementId(id) {
  try { localStorage.setItem(SEEN_ANNOUNCEMENT_KEY, String(id)); } catch { /* 무시 */ }
}
async function pollAnnouncement() {
  try {
    const { announcement } = await fetchAnnouncement();
    if (announcement && String(announcement.id) !== loadSeenAnnouncementId()) {
      currentAnnouncementId = announcement.id;
      showAnnouncementModal(announcement.message);
    }
  } catch {
    // 네트워크 문제 등 — 다음 주기에 다시 시도한다
  }
}
onAnnouncementClose(() => {
  if (currentAnnouncementId != null) storeSeenAnnouncementId(currentAnnouncementId);
  hideAnnouncementModal();
});
pollAnnouncement();
setInterval(pollAnnouncement, 30000);

// ── 로그인 ────────────────────────────────────────────────────────────
// 로그인하기 전에는 시작 메뉴 대신 계정 화면만 뜬다(#blocker는 기본 hidden). 세션 토큰만
// localStorage에 남기고, 레벨/보석 등 실제 진행 상황은 로그인한 계정으로 서버
// (3. 서버/server.py)에 저장한다 — 0. 설계/7. 경제 시스템.md "저장" 참고.
const SESSION_KEY = "duels.session.token";
let currentUsername = null;
// 이 페이지의 번호 — 페이지를 열 때마다 새로 만든다. 한 계정 한 곳 접속(아래)에서 "어느 창이 자리를 잡았나"를 가른다.
const PRESENCE_ID = globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;

function storeToken(token) {
  try { localStorage.setItem(SESSION_KEY, token); } catch { /* 프라이빗 모드 등 — 세션 유지만 안 될 뿐 */ }
}
function loadStoredToken() {
  try { return localStorage.getItem(SESSION_KEY); } catch { return null; }
}
function clearStoredToken() {
  try { localStorage.removeItem(SESSION_KEY); } catch { /* 무시 */ }
}

// 관리자 페이지의 접속자 현황판(사용자 요청)에 "지금 메뉴/상점 등에 머물고 있다"를
// 알린다 — 대기열/대전 중이면 match.py가 이미 세고 있어 겹쳐도 상관없다(서버가 하트비트와
// 합쳐서 보여준다). 실패해도(네트워크 문제 등) 조용히 넘어가고 다음 주기에 다시 시도한다.
// 하트비트 응답에는 관리자가 신뢰도를 바꾼 횟수(trustRev)가 실려 온다 — 내가 아는 것보다 크면
// 관리자 페이지에서 내 신뢰도를 조정한 것이니 프로필을 다시 받아 신뢰도만 바꾼다(메뉴에 가만히
// 있어 저장할 일이 없는 사람도 20초 안에 반영된다, 0. 설계/8. 신뢰도.md "관리자 조정").
function sendHeartbeatIfLoggedIn() {
  if (!sessionToken) return;
  const token = sessionToken;
  sendHeartbeat(token, PRESENCE_ID)
    .then((res) => {
      if (token === sessionToken) deliverNotices(token, res?.notices);
      if (!profile || token !== sessionToken || !(res?.trustRev > profile.trustRev)) return null;
      return fetchProfile(token).then((data) => {
        if (profile && token === sessionToken) profile.applyServerTrust(data?.profile ?? data);
      });
    })
    .catch((err) => {
      // 이 창이 오래 잠든 사이 다른 기기·브라우저가 이 계정으로 들어왔다 — 이 창은 밀려났다. 새로고침하면
      // 지금 상태를 다 버리고 "이미 누가 플레이 중입니다" 화면에서 그쪽이 나가기를 기다린다(tryResumeSession).
      if (err.message === "ALREADY_PLAYING" && token === sessionToken) location.reload();
    });
}
setInterval(sendHeartbeatIfLoggedIn, 20000);
setClubTagToken(() => sessionToken); // 클럽 태그는 로그인한 뒤에만 묻는다(src/clubTag.js)
// 리더보드 무기 탭 — 고른 무기 하나씩 서버에 묻는다(src/ui.js의 ensureLeaderboardWeapon).
setLeaderboardWeaponFetcher((weaponId) => (sessionToken ? fetchWeaponLeaderboard(sessionToken, weaponId) : Promise.resolve(null)));

// 알림(신고 결과 등, 3. 서버/notices.py) — 로비(시작 메뉴)에 있을 때만 띄운다. 매치 · 관전 · 사격장 · 맵 메이커 중에는
// 그대로 두면 서버가 읽지 않은 채로 갖고 있다가 다음 하트비트(20초)에 다시 준다. 띄운 뒤 바로 읽음으로 표시하고, 표시
// 요청이 닿기 전에 다음 하트비트가 같은 알림을 또 줘도 두 번 띄우지 않는다(shownNoticeIds).
const shownNoticeIds = new Set();
function deliverNotices(token, list) {
  if (!Array.isArray(list) || list.length === 0) return;
  if (appState !== "lobby" || mapEditing) return;
  const fresh = list.filter((n) => Number.isInteger(n?.id) && !shownNoticeIds.has(n.id));
  if (fresh.length === 0) return;
  for (const n of fresh) shownNoticeIds.add(n.id);
  showNotices(fresh);
  markNoticesRead(token, fresh.map((n) => n.id)).catch(() => {
    // 못 보냈으면 다음 하트비트에 다시 온다 — 그때는 다시 띄워도 된다.
    for (const n of fresh) shownNoticeIds.delete(n.id);
  });
}

// ── 설정 → 계정: 비밀번호 · 이름 바꾸기(0. 설계/24. 계정 관리.md) ────────────────────────────────
onAccountPassword((current, next) => {
  if (!sessionToken) return Promise.reject(new Error(t("accountPasswordNeeded")));
  return changePassword(sessionToken, current, next);
});

// 이름은 곧 로그인 아이디다. 서버가 친구 · 클럽 · 전적을 새 이름으로 옮기면, 이 창은 같은 세션 그대로 다시 불러와
// 새 이름으로 모든 화면을 다시 그린다(여러 곳이 이름을 들고 있어 하나하나 고치는 것보다 확실하다). 바꾸기 전에 진행 상황을
// 먼저 저장한다 — 저장 요청이 이름을 바꾸는 순간과 겹치면 옛 이름으로 가서 사라질 수 있다.
// 전적 공개 범위(설정 → 계정, 0. 설계/12. 전적과 관전.md "전적 공개") — 계정에 남기고 바로 저장한다.
onHistoryPrivacyChange((value) => {
  if (!profile || !profile.setHistoryPrivacy(value)) return;
  renderHistoryPrivacy(profile.historyPrivacy, { changed: true });
  profile.flushSave?.();
});

// 프로필 꾸미기(0. 설계/25. 프로필 꾸미기.md) — 배경 테마 · 진열장은 프로필에 남겨 바로 저장하고, 자기소개는 서버가 비속어를 검사해 남긴다.
onProfileDeco({
  setTheme: (id) => {
    if (!profile || !profile.setProfileTheme(id)) return false;
    profile.flushSave?.();
    return true;
  },
  setShowcase: (ids) => {
    if (!profile || !profile.setProfileShowcase(ids)) return false;
    profile.flushSave?.();
    return true;
  },
  saveBio: async (text) => {
    if (!sessionToken || !profile) throw new Error(t("accountPasswordNeeded"));
    const res = await saveProfileBio(sessionToken, text);
    profile.applyBio(res?.bio ?? "");
    return profile.bio;
  },
  // 보석 상점 배경 · 커스텀 배경(50 보석, 하루 3개) — 서버가 보석을 깎고 바뀐 프로필 전체를 돌려준다. 그 전에 내 진행 상황을 먼저
  // 저장해 두고(서버가 돌려준 프로필로 덮어도 잃는 것이 없게), 받은 프로필을 그대로 받아들인다(상품 구매와 같은 길).
  buyTheme: (themeId) => decoServerChange(() => buyProfileTheme(sessionToken, themeId)),
  createCustom: (spec) => decoServerChange(() => createCustomTheme(sessionToken, spec)),
  deleteCustom: (id) => decoServerChange(() => deleteCustomTheme(sessionToken, id)),
});

async function decoServerChange(call) {
  if (!sessionToken || !profile) throw new Error(t("accountPasswordNeeded"));
  await profile.flushSave();
  const res = await call();
  if (res?.profile) {
    profile.adoptServerProfile(res.profile);
    profile.adoptServerDecoTheme(res.profile);
    syncProfileUI(profile); // 위 막대의 보석 수
  }
  return res;
}

// 2단계 인증 켜고 끄기(설정 → 계정, 3. 서버/two_factor.py) — 화면은 ui.js의 onTwoFactorSettings가 맡는다.
const needSession = () => Promise.reject(new Error(t("accountPasswordNeeded")));
onTwoFactorSettings({
  load: () => (sessionToken ? fetchTwoFactor(sessionToken) : needSession()),
  send: (email) => (sessionToken ? sendTwoFactorSetupCode(sessionToken, email) : needSession()),
  enable: (email, code) => (sessionToken ? enableTwoFactor(sessionToken, email, code) : needSession()),
  disable: (password) => (sessionToken ? disableTwoFactor(sessionToken, password) : needSession()),
});

onAccountRename(async (name, password) => {
  if (!sessionToken || !profile) throw new Error(t("accountPasswordNeeded"));
  await profile.flushSave();
  const token = sessionToken;
  const res = await renameAccount(token, name, password);
  currentUsername = res?.username ?? name;
  setTimeout(() => location.reload(), 1400);
  return res;
});

// ── 한 계정 한 곳 접속(사용자 확정 — "이미 다른곳에 로그인이 되어 있고 다른 기기또는 브라우저로 접속을 시도하면,
// 이미 누가 플레이중입니다라고 뜨고, 한쪽이 나갈때까지 못하게", 3. 서버/presence.py) ────────────────────────
// 같은 브라우저의 탭들은 로그인 토큰을 함께 쓰므로 같은 자리로 본다. 창을 닫거나 새로고침하면 자리를 바로 풀고
// (안 그러면 다른 기기는 90초를 기다린다), 뒤로 가기 캐시에서 되살아나면 바로 다시 잡는다.
window.addEventListener("pagehide", () => {
  if (sessionToken) leavePresence(sessionToken, PRESENCE_ID);
});
window.addEventListener("pageshow", (e) => {
  if (e.persisted) sendHeartbeatIfLoggedIn();
});

// 저장된 세션으로 들어오려는데 다른 곳이 플레이 중일 때 — 안내를 띄우고 몇 초마다 다시 잡아 본다. 그쪽이
// 나가면 그대로 이어서 들어간다. 다른 계정으로 로그인하려면 이 세션을 버린다.
const PRESENCE_RETRY_MS = 5000;
let presenceRetryTimer = null;
function waitForPresence(token) {
  showAlreadyPlaying();
  clearTimeout(presenceRetryTimer);
  presenceRetryTimer = setTimeout(() => {
    presenceRetryTimer = null;
    tryResumeSession();
  }, PRESENCE_RETRY_MS);
  onAlreadyPlayingSwitch(() => {
    clearTimeout(presenceRetryTimer);
    presenceRetryTimer = null;
    hideAlreadyPlaying();
    logout(token).catch(() => {});
    clearStoredToken();
    showAuthGate();
  });
}

// freshLogin: 방금 아이디/비밀번호로 로그인·회원가입했을 때만 true다(세션 재사용 때는
// false) — 서버가 이번 응답에서 "관리자" 쿠키를 막 심어 줬는데, 이미 로드된 페이지는
// 그 전에 받은(지연 적용 중이던) 예전 파일일 수 있어 한 번 새로고침해 최신을 받는다.
// 세션 재사용 때는 쿠키가 이전부터 있었으니 애초에 최신 파일로 로드됐을 것이다.
function enterGame(token, username, serverProfile, { freshLogin = false } = {}) {
  sessionToken = token;
  currentUsername = username;
  storeToken(token);
  sendHeartbeatIfLoggedIn(); // 관리자 현황판에 바로 반영되도록 다음 20초를 기다리지 않고 한 번 더 보낸다
  refreshFriends(); // 친구 버튼의 받은 신청 배지를 바로 채운다
  refreshClub(); // 클럽 버튼의 가입 신청 배지(내가 클럽장일 때)
  profile = createProfile(token, username, serverProfile);
  pinFrame(username, profile.frame); // 내 테두리는 서버에 묻지 않고 게임 값으로 그린다(src/clubTag.js)
  pinMark(username, profile.membershipTier ?? ""); // 내 멤버십 마크도(0. 설계/26. 멤버십.md)
  setAccountInfo({ username, isAdmin: profile.isAdmin }); // 설정 → 계정의 "지금 이름"
  renderHistoryPrivacy(profile.historyPrivacy); // 설정 → 계정의 전적 공개 범위
  // 관리자가 신뢰도를 바꿔 서버 값을 받아들였을 때 — 신뢰도 화면·칩·랭크전 버튼 잠금을 다시 그린다.
  profile.onServerTrustChange = () => {
    syncTrustUI(profile);
    showBanner(t("trustAdjustedByAdmin", profile.trust), 2600);
  };
  // 시즌이 바뀌어 서버가 랭크를 브론즈 1로 되돌렸을 때(저장 응답으로 알게 된 경우) — 랭크 표시를 다시 그리고,
  // 매치 중이 아니면 시즌 종료 모션을 바로 띄운다(매치 중이면 다음 메뉴 갱신 때 뜬다).
  profile.onServerSeasonChange = () => {
    syncProfileUI(profile);
    if (appState !== "match") maybeShowSeasonResetMotion();
  };
  // 새 업적 단계 — 알림은 교전 중에는 쌓아 두고(아래 flushAchievementNotices), 계정 줄의 NEW 배지는 바로 맞춘다.
  pendingAchievementNotices = [];
  wishAnnouncedDay = ""; // 다른 계정으로 들어왔을 수 있다 — 오늘의 찜 알림을 이 계정 기준으로 다시 본다
  profile.onAchievement = () => {
    pendingAchievementNotices.push(...profile.takeAchievementNotices());
    syncProfileUI(profile);
    flushAchievementNotices();
  };
  setAuthUser(username);
  startPartyPolling(); // 방 초대·"함께 입장"을 받으려면 메뉴에 있는 동안 계속 물어야 한다
  if (freshLogin && profile.isAdmin) {
    location.reload();
    return;
  }
  hideAuthGate();
  syncProfileUI(profile);
  syncTrustUI(profile); // 신뢰도 화면 + 랭크전 버튼 잠금(0. 설계/8. 신뢰도.md)
  syncPvpPenaltyUI(profile);
  syncMatchmakingAdmin(profile); // 관리자 전용 "봇과 랭크 매치" 버튼 보임/숨김
  syncPlayModes(profile); // 봇 매치(연습 모드)는 관리자만 — 일반 계정은 로비 Enter가 일반 매치 찾기다
  showMenu();
  maybeShowSeasonResetMotion();
  // 달이 바뀌어 지난달 패스의 받지 않은 보상을 자동으로 넣었으면(profile.js의 ensurePassReset) 한 번 알린다.
  const carryover = profile.takePassCarryover();
  if (carryover) showBanner(t("passCarryover", carryover.gems, carryover.coins, carryover.draws, carryover.skins), 3600);
  // 접속하지 않은 동안 들어온 얼리액세스 조각 · 오늘의 무료 보호권도 한 번 알린다.
  const forge = profile.takeInitialForge();
  if (forge.gained > 0) showBanner(t("eaPayoutBanner", forge.gained), 3200);
  else if (forge.protect > 0) showBanner(t("eaProtectFree"), 2800);
  // 내 리더보드 등수를 받아 랭크 표시에 반영한다("상위 500위까지만 프로 · 상위 100위는 엘리트") — 기다리지
  // 않는다, 받으면 그때 다시 그린다.
  refreshMyRankPosition().then(() => {
    if (profile) syncProfileUI(profile);
  });
}

// 시즌이 끝나 서버가 랭크를 떨어뜨렸으면(3. 서버/season.py) 로그인 직후 그 사실을 모션으로
// 알려준다(사용자 요청 — "랭크 시즌이 끝날떄, 랭크가 떨어지는 모션이 나오고"). 표식은
// 서버가 남기고 여기서 한 번 보여준 뒤 지운다 — 다음 로그인 때 또 뜨면 안 된다.
//
// 떨어진 폭이 두 단계라 랭크 자체가 바뀔 수도, 같은 랭크 안에서만 내려갈 수도 있는데
// 둘 다 "seasonReset" 한 종류로 보여준다 — 플레이어에게 중요한 건 "시즌이 끝나서 내려갔다"
// 라는 사실이지 몇 칸인지가 아니다.
function maybeShowSeasonResetMotion() {
  const reset = profile?.pendingSeasonReset;
  if (!reset) return;
  profile.clearSeasonReset();
  playRankMotion("seasonReset", getRankInfo(reset.from), getRankInfo(reset.to));
}

// 새로고침 후에도 로그인 상태가 이어지도록, 저장해 둔 세션 토큰으로 먼저 재로그인을 시도한다.
async function tryResumeSession() {
  const token = loadStoredToken();
  if (!token) {
    showAuthGate();
    return;
  }
  try {
    // 먼저 플레이 자리를 잡는다 — 다른 기기·브라우저가 이 계정으로 플레이 중이면 들어가지 않고 기다린다.
    // 서버가 이 API를 모르면(404) 제한 없이 들어간다 — 게임 파일은 저장하는 즉시 바뀌지만 서버 코드는 서버를
    // 다시 켜야 바뀐다. 예전엔 이 404를 세션 만료로 보고 로그아웃시켜, 관리자 계정은 로그인 직후 새로고침
    // (enterGame의 freshLogin)마다 다시 로그아웃돼 아예 들어갈 수 없었다(사용자 지적).
    try {
      await claimPresence(token, PRESENCE_ID);
    } catch (err) {
      if (err.status !== 404) throw err;
    }
    hideAlreadyPlaying();
    const { profile: serverProfile, username, accountCreatedAt: created } = await fetchProfile(token);
    accountCreatedAt = created ?? null;
    enterGame(token, username, serverProfile);
  } catch (err) {
    if (err.message === "ALREADY_PLAYING") {
      waitForPresence(token);
      return;
    }
    // 서버 일시정지 중이면 세션은 멀쩡해도 /api/profile이 503(SERVER_PAUSED)을 준다 —
    // 이걸 "세션 만료"로 착각해 토큰을 지워버리면 일시정지가 풀린 뒤 또 로그인해야
    // 한다(실제로 겪은 버그). 토큰은 그대로 두고 아무것도 안 한다 — pollServerStatus()가
    // 곧 점검 화면을 띄우고, 해제되면 새로고침되면서 이 함수가 다시 정상적으로 이어간다.
    if (err.message === "SERVER_PAUSED") return;
    hideAlreadyPlaying();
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
      const res = await login(username, password, PRESENCE_ID);
      // 2단계 인증을 켜 둔 계정(0. 설계/24. 계정 관리.md "2단계 인증") — 세션 대신 로그인 표가 온다. 등록한 이메일로 받은 번호가
      // 맞아야 같은 모양의 로그인 응답이 온다(verify). 화면은 ui.js의 startLoginTwoFactor가 맡는다.
      if (res?.twoFactor) {
        startLoginTwoFactor(res, {
          send: (email) => sendLoginCode(res.ticket, email),
          verify: async (code) => {
            let done;
            try {
              done = await verifyLoginCode(res.ticket, code);
            } catch (err) {
              // 번호는 맞았지만 다른 곳에서 플레이 중이거나(표는 이미 썼다) 그 사이 이용 제한이 걸렸다 — 로그인 단계로 돌아간다.
              if (err.message === "ALREADY_PLAYING" || err.status === 403) {
                const stop = new Error(err.message === "ALREADY_PLAYING" ? t("alreadyPlayingLogin") : err.message);
                stop.abort = true;
                throw stop;
              }
              throw err;
            }
            accountCreatedAt = done.accountCreatedAt ?? null;
            enterGame(done.token, done.username, done.profile, { freshLogin: true });
          },
        });
        return;
      }
      accountCreatedAt = res.accountCreatedAt ?? null;
      enterGame(res.token, res.username, res.profile, { freshLogin: true });
    } catch (err) {
      // 다른 기기·브라우저에서 이 계정으로 플레이 중이다 — 그쪽이 나간 뒤 다시 로그인해야 한다.
      setAuthError(err.message === "ALREADY_PLAYING" ? t("alreadyPlayingLogin") : err.message);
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
      const { token, profile: serverProfile, username: name, accountCreatedAt: created } = await signup(username, password, PRESENCE_ID);
      accountCreatedAt = created ?? new Date().toISOString();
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
    try { await leaveParty(sessionToken); } catch { /* 20초 응답이 없으면 서버가 알아서 뺀다 */ }
    try { await logout(sessionToken); } catch { /* 어차피 로컬 세션은 지운다 */ }
  }
  stopPartyPolling();
  clearStoredToken();
  sessionToken = null;
  currentUsername = null;
  profile = null;
  setAuthUser(null);
  setFriendsBadge(0);
  setClubBadge(0);
  resetClubForm();
  hideFriends();
  hideClub();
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
  closeScoreboard();
  // 밴 중에는 커서로 고르느라 일부러 풀어 둔다 — 이탈이 아니다(아래 "밴픽 · 3판2선").
  if (appState === "ban") return;
  // 사격장 — Esc로 나간다. 무기 고르기 창을 여느라 푼 잠금이면 나가는 게 아니다.
  if (appState === "range") {
    if (rangeUi.pickerOpen) return;
    exitRange();
    return;
  }
  // 매치가 시작된 뒤(무기 선택 시간 포함) 포인터락이 풀리면(Esc 등) 그 즉시 패배 처리한다
  // — 사용자 확정: "봇 매치든 사람 매치든 잡히고 총 고르는 순간부터 나가면 지게".
  //
  // 예전에는 교전 중(active)에만 패배로 처리하고, 무기 선택 시간(countdown)의 Esc는
  // "상점을 보려고 여는 것"으로 봐서 그냥 메뉴를 띄웠다. 그러면 불리해 보일 때 라운드
  // 시작 전에 빠져나가는 길이 남는다 — 그래서 매치 중 어느 상태든 똑같이 패배다.
  // 상태가 "matchEnd"면 이미 끝난 매치라 해당하지 않는다(round.js가 onMatchEnd를 부르기
  // **전에** state를 matchEnd로 바꿔 두므로, 매치 종료 때의 unlock은 여기 걸리지 않는다).
  //
  // keydown에서 Escape를 직접 감지하지 않는 이유: 브라우저가 Esc로 포인터락을 풀 때 그
  // 이벤트보다 먼저/나중에 처리될지가 보장되지 않아 안 될 때가 있었다. "unlock" 이벤트는
  // 원인과 무관하게 포인터락이 실제로 풀린 시점을 항상 정확히 알려준다.
  //
  // 무기 자체를 고르는 건 1/2/3 키라 Esc가 필요 없다 — 없어지는 것은 "라운드 사이에 Esc로
  // 상점을 열어 보는" 길뿐이다(사용자 확정으로 그 편의를 포기한다).
  if (appState === "match" && roundManager.state !== "matchEnd") {
    forfeitMatch();
    return;
  }
  // 1v1 상대를 기다리는 중에 Esc를 누르면 정상 메뉴로 돌아가지 않는다("매칭 상관없이
  // 바로 이동" 요청과 함께 확정 — 대기열에서 나갈 방법을 안 준다). 매칭은 백그라운드에서
  // 계속되고, 화면에는 "클릭하면 계속 대기" 안내만 뜬다.
  if (appState === "mapTest") {
    endMapTest();
    return;
  }
  // 대전 방은 Esc로 나간다 — 대기열과 달리 친구가 오지 않으면 끝없이 기다리게 된다.
  if (appState === "pvpWaiting" && pvpMatchMode === "custom") {
    multiplayer.leaveQueue();
    multiplayer.disconnect();
    leavePvpWaitingRoom();
    pvpMatchMode = "ranked";
    mapMaker.open();
    return;
  }
  if (appState === "pvpWaiting") {
    syncMatchmakingAdmin(profile); // 관리자면 여기서 "봇과 랭크 매치"를 고를 수 있다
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
  const def = WEAPONS[weaponId];
  // 산탄총처럼 보석 가격이 없고 정액 현금으로만 사는 "현질 전용 무기"(사용자 확정 —
  // "보석으로 못 삼") — isReleased 체크 없이 항상 현금 결제 화면으로 보낸다.
  if (def.cashPriceWon) {
    openWeaponPurchase(weaponId);
    return;
  }
  // 출시 전 무기는 출시될 때까지 기다린다 — 예전엔 티켓이나 돈으로 먼저 받는 얼리액세스가 있었는데, 사용자 요청으로
  // 없어졌다. 관리자 계정은 isReleased가 늘 참이라 여기 걸리지 않는다.
  if (!profile.isReleased(weaponId)) {
    setShopStatus(t("shopNotReleasedYet", translateWeaponName(weaponId)));
    return;
  }
  if (!profile.purchaseWeapon(weaponId)) {
    setShopStatus(t("shopNotEnoughGems"));
    return;
  }
  syncProfileUI(profile);
  syncShopUI(profile);
  setShopStatus(t("shopPurchaseComplete", translateWeaponName(weaponId)));
  playShopUnlockMotion(weaponId); // 보석으로 해제한 순간의 연출(사용자 요청)
});

// ── 스킨 상점 (무기 상점과 분리된 별도 화면 — 사용자 확정, 0. 설계/7. 경제 시스템.md
// "스킨") — 안 산 스킨은 구매, 이미 산 스킨은 장착/해제 토글로 같은 버튼이 겸한다. ──
onSkinShopButtonClick(() => {
  syncSkinShopUI(profile);
  showSkinShop();
  // 오늘 칸에 찜한 스킨이 있다는 알림은 상점을 열었으니 본 것이다 — 상점 단추의 ♥ 배지를 끈다.
  profile.markDailyWishSeen();
  syncProfileUI(profile);
  loadBundles(); // 스킨 목록 아래 "상품"(사용자 요청) — 서버가 지금 판매 중인 것만 보낸다
  refreshUltimateOwners();
});

// 얼티밋이 세상에 몇 개 있는지(사용자 요청 — "얼티밋 등급은 몇개가 존재하는지 볼수 있다") — 스킨 상점 · 뽑기 · 옷장을 열 때마다
// 서버에서 새로 받는다(가진 계정 수, 한 계정은 1개 — 3. 서버/skin_owners.py). 못 받으면 그 표만 안 뜬다.
function refreshUltimateOwners() {
  if (!sessionToken) return;
  fetchItemOwners(sessionToken, ultimateItemIds())
    .then((data) => setItemOwnerCounts(data?.owners))
    .catch(() => {});
}
onSkinShopClose(hideSkinShop);

// ── 판매 상품(관리자가 만드는 묶음 상품, 사용자 요청) ────────────────────────────────
// 상점을 열 때마다 새로 불러온다 — 관리자가 수시로 만들고 내리고, 판매 기간도 그 사이
// 끝날 수 있어서 화면에 캐시해 두면 없는 상품을 사려고 누르게 된다.
// 마지막으로 받은 목록 — 구매 버튼이 누른 상품의 가격·결제 수단·이름을 알아야 해서
// 들고 있는다(버튼에는 id만 심어 둔다).
let lastBundles = [];

async function loadBundles() {
  if (!sessionToken) return;
  setBundleStatus(t("bundleLoading"));
  try {
    const { bundles } = await fetchBundles(sessionToken);
    lastBundles = bundles;
    renderBundles(bundles);
    setBundleStatus("");
  } catch (err) {
    // 상품을 못 불러와도 스킨 상점 자체는 쓸 수 있어야 하므로 목록만 비운다.
    lastBundles = [];
    renderBundles([]);
    setBundleStatus(err.message);
  }
}

let bundleBuyBusy = false;

onBundleBuyClick(async (bundleId) => {
  if (!sessionToken || bundleBuyBusy) return;
  const bundle = lastBundles.find((b) => b.bundleId === bundleId);
  if (!bundle) return;

  // 현금 상품은 기존 결제 흐름(토스페이먼츠)으로 넘긴다 — 승인·지급은 charge-result.html로
  // 돌아온 뒤 서버가 처리한다(3. 서버/payments.py의 confirm_order).
  if (bundle.currency === "cash") {
    openBundleChargeScreen(bundle);
    return;
  }

  bundleBuyBusy = true;
  setBundleStatus(t("bundleBuying"));
  try {
    // 먼저 지금까지의 변화를 다 저장한다 — 서버가 상품을 지급한 프로필을 돌려주면
    // 그걸 그대로 받아들이므로(adoptServerProfile), 아직 안 올라간 로컬 변화가 있으면
    // 그 지점에서 사라진다.
    await profile.flushSave();
    const { profile: serverProfile, granted } = await buyBundleWithGems(sessionToken, bundleId);
    profile.adoptServerProfile(serverProfile);
    syncProfileUI(profile);
    syncShopUI(profile); // 상품으로 받은 무기가 무기 상점에서 "보유"로 보이게
    syncSkinShopUI(profile);
    await loadBundles(); // 남은 구매 횟수·보유 무기를 다시 받아 화면을 맞춘다
    // 이미 가진 무기가 보석으로 바뀌었으면 그 사실까지 알린다(사용자 요청) — 무기를
    // 기대하고 샀는데 보석이 들어온 이유를 모르면 고장으로 읽힌다. loadBundles()가
    // 상태 줄을 비우므로 그 뒤에 쓴다.
    setBundleStatus(
      granted?.substituteGems
        ? t("bundlePurchaseCompleteSubstitute", bundle.name, granted.substituted.length, granted.substituteGems)
        : t("bundlePurchaseComplete", bundle.name),
    );
  } catch (err) {
    setBundleStatus(err.message);
  } finally {
    bundleBuyBusy = false;
  }
});
// 스킨 카드 — 가진 스킨은 장착/해제만 한다. 상점에서 스킨을 팔지 않게 됐다(사용자 요청 — "그냥 스킨을 상점에서 보석으로
// 살수 있는걸 삭제해줘. 그냥 무슨 스킨 가지고 있는지, 장착만 하고 볼수 있게"). 안 가진 스킨은 얻는 곳만 알려 준다 — 보석으로
// 사는 곳은 맨 위의 오늘의 상점(아래 onDailyShopBuy)뿐이다.
onSkinBuyClick((skinId) => {
  const def = SKINS.find((s) => s.id === skinId);
  const skinName = translateSkinName(skinId);
  if (!profile.isSkinOwned(skinId)) {
    setSkinShopStatus(t("skinNotOwnedStatus", skinName));
    return;
  }
  if (!profile.toggleSkin(skinId)) return;
  syncProfileUI(profile);
  syncSkinShopUI(profile);
  const nowEquipped = profile.equippedSkinFor(def.weaponId) === skinId;
  setSkinShopStatus(nowEquipped ? t("skinEquippedStatus", skinName) : t("skinUnequippedStatus", skinName));
  // 지금 들고 있는 무기가 이 스킨의 대상이면 1인칭 모델도 바로 갱신한다 — 상점은 매치
  // 중이 아니라 화면엔 안 보이지만, 다음 매치에서 곧장 반영되도록 상태를 맞춰 둔다.
  if (player.activeWeapon.def.id === def.weaponId) {
    viewmodel.setWeapon(player.activeWeapon.def, profile.equippedSkinFor(def.weaponId));
  }
});

// ── 찜하기(사용자 요청 — "스킨 찜하기 + 오늘의 상점 알림", 0. 설계/20. 일일 스킨 상점.md "찜하기") ─────────────────────
// 카드 · 미리보기의 ♥로 찜 ↔ 해제. 찜한 스킨이 오늘의 상점에 오르면 그날 처음 메뉴에 있을 때 한 번 알리고(배너), 상점을 열 때까지
// 상점 단추에 ♥ 배지를 단다(ui.js의 syncWishBadge). 날짜가 바뀌는 것도 메뉴에 있는 동안 1초마다 본다.
onWishToggle((skinId) => {
  const result = profile.toggleWish(skinId);
  if (result === null) {
    setSkinShopStatus(t("wishNotAllowed"));
    return;
  }
  syncSkinShopUI(profile);
  setSkinShopStatus(t(result ? "wishAdded" : "wishRemoved", translateSkinName(skinId)));
});

let wishAnnouncedDay = "";
function announceWishedDaily() {
  if (!profile || appState === "match" || appState === "ban") return;
  const st = profile.dailyShopStatus();
  if (st.day === wishAnnouncedDay) return;
  wishAnnouncedDay = st.day;
  syncProfileUI(profile); // 날짜가 바뀌었으면 상점 단추의 ♥ 배지도 새 칸으로
  if (st.wishSeen || !st.wishedToday) return;
  const names = st.items.filter((item) => item.wished && !item.sold && !item.owned).map((item) => translateSkinName(item.skinId));
  showBanner(t("wishInShopBanner", names.join(", ")), 4200);
}
setInterval(announceWishedDaily, 1000);

// ── 업적과 칭호(사용자 요청 — "업적과 칭호 만들어줘", 0. 설계/21. 업적과 칭호.md) ──────────────────────────────
// 깨는 판단은 profile.js(저장할 때마다 단계를 다시 잰다). 여기서는 달성 알림을 띄울 때를 고르고(교전 · 밴 중에는 쌓아 두었다가
// 끝나면), 업적 창 · 칭호 달기를 잇는다.
let pendingAchievementNotices = [];
function flushAchievementNotices() {
  if (!pendingAchievementNotices.length || appState === "match" || appState === "ban") return;
  queueAchievementToasts(pendingAchievementNotices);
  pendingAchievementNotices = [];
}
setInterval(flushAchievementNotices, 1000);

onAchievementScreenOpen((tab) => {
  if (!profile) return;
  showAchievementScreen(profile.achievementStatus(), { tab });
  // 연 순간 NEW로 보인 단계는 본 것으로 남긴다(다음에 열면 NEW가 사라진다) — 화면은 연 순간의 NEW를 그대로 보여 준다.
  profile.markAchievementsSeen();
  syncProfileUI(profile);
  refreshProfileAchievements(profile);
});

onTitleEquip((titleId) => {
  if (!profile.equipTitle(titleId)) return;
  syncProfileUI(profile);
  refreshAchievementScreen(profile.achievementStatus());
  refreshProfileAchievements(profile);
});
// 테두리(시즌 프로 · 엘리트, 0. 설계/21. 업적과 칭호.md) — 달면 내 아바타(계정 줄 · 프로필 · 리더보드 · 친구 …)가 그 자리에서 바뀐다.
onFrameEquip((frameId) => {
  if (!profile.equipFrame(frameId)) return;
  pinFrame(currentUsername, profile.frame);
  refreshAchievementScreen(profile.achievementStatus());
});

// ── 일일 스킨 상점(사용자 요청 — "일일 스킨 상점을 만들어 주는데, 상점 안에다가 만들어주고", 0. 설계/20. 일일 스킨 상점.md) ──
// 상점 맨 위 "오늘의 상점" 칸을 사고(받자마자 장착 — 다른 곳에서 스킨을 받을 때와 같다) 하루 세 번까지 다시 뽑는다. 두 번 누르기는
// ui.js가 이미 거쳤다.
const DAILY_SHOP_FAIL = {
  noGems: "shopNotEnoughGems",
  expired: "dailyShopExpired",
  owned: "dailyShopOwnedStatus",
  missing: "dailyShopExpired",
  limit: "dailyShopRerollLimit",
  empty: "dailyShopEmpty",
};

onDailyShopBuy((index, skinId) => {
  const result = profile.buyDailySkin(index, skinId);
  syncSkinShopUI(profile);
  if (!result.ok) {
    setSkinShopStatus(t(DAILY_SHOP_FAIL[result.reason] ?? "dailyShopExpired"));
    return;
  }
  syncProfileUI(profile);
  setSkinShopStatus(t("dailyShopBought", translateSkinName(result.skinId)));
  celebrateDailyPurchase(result.skinId, result.rarity);
  // 지금 들고 있는 무기의 스킨이면 1인칭 모델도 바로 바꾼다(스킨 카드의 장착과 같은 이유).
  if (player.activeWeapon.def.id === result.weaponId) {
    viewmodel.setWeapon(player.activeWeapon.def, profile.equippedSkinFor(result.weaponId));
  }
});

onDailyShopReroll(() => {
  const result = profile.rerollDailyShop();
  syncSkinShopUI(profile);
  if (!result.ok) {
    setSkinShopStatus(t(DAILY_SHOP_FAIL[result.reason] ?? "dailyShopExpired"));
    return;
  }
  syncProfileUI(profile);
  setSkinShopStatus(t("dailyShopRerolled", result.left));
  celebrateDailyReroll();
});

// 상점을 연 채로 KST 자정을 넘겼다 — 새 칸으로 다시 그린다(dailyShopStatus가 날짜를 보고 새로 뽑는다).
onDailyShopExpire(() => {
  if (!profile) return;
  syncSkinShopUI(profile);
  setSkinShopStatus(t("dailyShopExpired"));
});

// ── 룰렛(사용자 확정, 0. 설계/7. 경제 시스템.md "코인과 룰렛") — 일일 퀘스트 3개를 하루
// 안에 전부 "받기"까지 마치면 생기는 코인을 여기서 소모해 보석을 뽑는다. ──
let rouletteSpinning = false;
onRouletteButtonClick(() => {
  syncRouletteUI(profile);
  showRoulette();
  pollProfile(); // 관리자가 고른 룰렛 결과를 돌리기 전에 받아 둔다
});
onRouletteClose(hideRoulette);
onRouletteSpinClick(async () => {
  if (rouletteSpinning) return;
  leaveRouletteSkinRound();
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
  // 스킨 칸이면 등급을 정하는 룰렛이 한 번 더 돈다(사용자 확정). 결과는 이미 정해져 있고, 이건 보여 주는 순서다.
  if (result.rarity) {
    setRouletteStatus(t("rouletteSkinRound"));
    await spinRouletteSkinRound(result.rarity);
  }
  // 스킨 당첨(사용자 요청 — "2%의 확률로 랜덤 스킨")이면 보석 문구 대신 스킨 이름을
  // 보여준다 — 스킨 상점 구매(onSkinBuyClick)와 같은 이유로, 지금 들고 있는 무기가 이
  // 스킨 대상이면 1인칭 모델도 바로 갱신한다.
  if (result.weaponId) {
    // 랜덤 무기 당첨(사용자 요청 — "1%의 확률로 랜덤 무기 1개"). 상점 목록이 바로
    // "보유"로 바뀌도록 다시 그린다 — 보석으로 산 경우(onWeaponBuyClick)와 같은 처리다.
    setRouletteStatus(t("rouletteResultWeapon", translateWeaponName(result.weaponId)));
    syncShopUI(profile);
  } else if (result.skinId) {
    const skinDef = SKINS.find((s) => s.id === result.skinId);
    setRouletteStatus(t("rouletteResultSkin", translateSkinName(result.skinId)));
    if (skinDef && player.activeWeapon.def.id === skinDef.weaponId) {
      viewmodel.setWeapon(player.activeWeapon.def, profile.equippedSkinFor(skinDef.weaponId));
    }
  } else if (result.rarity) {
    setRouletteStatus(t("rouletteResultSkinGems", translateRarity(result.rarity), result.gems));
  } else {
    setRouletteStatus(t("rouletteResult", result.gems));
  }
  syncRouletteUI(profile); // 애니메이션 중 코인이 바뀌진 않지만, disabled 상태를 다시 한번 확실히 맞춘다
  rouletteSpinning = false;
});

onPatchNotesButtonClick(showPatchNotes);
onPatchNotesClose(hidePatchNotes);
onRulesButtonClick(showRules);
onRulesClose(hideRules);
onProfileButtonClick(() => {
  showProfileScreen(profile);
  refreshClub(); // 프로필의 클럽 칸(내 클럽 · 등급)을 최신으로 — 받으면 열려 있는 프로필을 다시 그린다
  // 프로필 v2(사용자 요청 — "프로필에 훨씬 더 정보가 더 많고") — 전적 요약(승률 · 최근 10판)과 리더보드 등수를 받아 채운다.
  // 못 받으면 false — 그 칸은 "—"로 남는다.
  if (!sessionToken || !currentUsername) return;
  fetchMatchHistory(sessionToken, currentUsername, "all")
    .then((data) => setProfileExtras({ history: data }))
    .catch(() => setProfileExtras({ history: false }));
  fetchLeaderboard(sessionToken)
    .then((data) => {
      setMyRankPosition(data.myRankRank);
      setProfileExtras({ leaderboard: data });
    })
    .catch(() => setProfileExtras({ leaderboard: false }));
});
onProfileClose(hideProfileScreen);
// 레벨 상세 — 시작 메뉴의 레벨 상자를 누르면 뜬다(0. 설계/3. 레벨 시스템.md "레벨 상세").
onLevelDetailOpen(() => showLevelDetail(profile));

// ── 설정 (조작 키 변경) ──────────────────────────────────────────────
// 실제 키 읽기/쓰기/저장은 keybinds.js가 다 하고, 여기서는 화면을 여닫기만 한다.
onSettingsButtonClick(showSettings);
onSettingsClose(hideSettings);

// ── 랭크전 (점수 바 + 티어 모델) ──────────────────────────────────────
// "상위 500위까지만 프로 · 5000점 이상 상위 100위는 엘리트"를 본인 화면에도 적용하려면(사용자 지적 — "랭크전 눌렀을떄 랭크도
// 듀얼 5로 표시가 되야지") 내 **리더보드 등수**가 필요하다 — 점수만으로는 알 수 없다.
// 서버가 리더보드 응답에 실어 주는 myRankRank를 받아 ui.js에 넘긴다.
//
// 언제 다시 받나: 로그인 직후, 랭크전 패널을 열 때, 랭크전이 끝났을 때. 남이 나를 추월해도
// 내 등수가 바뀌므로 "패널을 열 때"가 가장 중요하다 — 그 순간이 사용자가 등급을 확인하는
// 시점이다. 실패하면 등수를 null로 두지 않고 **직전 값을 그대로 유지**한다 — 일시적인
// 네트워크 오류로 듀얼 5가 프로로 되돌아가 보이면 더 헷갈린다.
async function refreshMyRankPosition() {
  if (!sessionToken) return;
  try {
    const data = await fetchLeaderboard(sessionToken);
    setMyRankPosition(data.myRankRank);
  } catch {
    // 등수를 못 받았으면 직전 값을 그대로 쓴다.
  }
}

// 랭크전 창의 "이 구간 규칙" 칸 — 내 구역의 규칙, 무기 조건과 지금 가진 수, 이번 시즌 무료 무기.
function refreshRankRules() {
  if (!profile) return;
  const rules = rankedRulesFor(profile.rankPoints);
  const slots = slotWeaponIds();
  syncRankRules({
    zone: rules.zone,
    need: rules.minWeapons,
    have: rankedWeaponCounts(profile.isUnlocked, slots),
    free: seasonFreeWeapons(slots),
    entry: rankedEntryShortfall(profile.level, accountCreatedAt),
    level: profile.level,
    minLevel: RANKED_RULES.minLevel,
    minDays: RANKED_RULES.minAccountDays,
  });
}

onRankButtonClick(async () => {
  // 먼저 지금 아는 값으로 바로 띄운다 — 네트워크를 기다리느라 패널이 늦게 뜨면 안 된다.
  rankBadge.setTier(syncProfileUI(profile));
  refreshRankRules();
  rankBadge.start();
  // 휴면 방지 바(0. 설계/9. 휴면 방지.md) — 다이아 미만이면 스스로 숨는다. 기한까지
  // 남은 시간을 보여줘야 해서 화면이 떠 있는 동안만 1초 타이머를 돌린다.
  syncDormancyUI(profile);
  startDormancyTimer(profile);
  showRank();
  // 등수를 받아 온 뒤 한 번 더 그린다. 패널과 배지가 같은 값을 쓰도록 syncProfileUI가
  // 돌려준 진행도를 그대로 배지에 넘긴다.
  await refreshMyRankPosition();
  rankBadge.setTier(syncProfileUI(profile));
});
function closeRankPanel() {
  rankBadge.stop();
  stopDormancyTimer();
  clearLadderPin(); // 다음에 열 때 남의 랭크가 고정된 채로 떠 있지 않게
  hideRank();
}
onRankClose(closeRankPanel);
// 랭크전 허브의 [랭크전 시작](사용자 요청 — "랭크전을 훨씬 더 세련되게 해줘") — 메뉴의 [랭크전 매치]와
// 같은 길이다. 막혔으면(이탈 페널티 · 신뢰도 · 방장 아님) findMatch가 배너로 이유를 알리고 패널은 그대로 둔다.
// 클릭 안에서 부르므로 대기실로 옮기며 포인터를 잠글 수 있다.
onRankPlay(() => {
  if (findMatch("ranked")) closeRankPanel();
});

// 신뢰도 화면(사용자 요청 — "현재 자기 계정의 신뢰도를 볼 수 있게 신뢰도 버튼도 넣어줘").
// 값은 전부 프로필에 있으니 네트워크를 기다릴 것이 없다 — 그 자리에서 그리고 띄운다.
onTrustButtonClick(() => {
  syncTrustUI(profile);
  showTrust();
});
onTrustClose(hideTrust);

// ── 패스(사용자 요청 — "이제는 패스라는 거를 만들어줘", 0. 설계/13. 패스.md) ─────────────────────
// 진행 상황은 전부 프로필에 있어 그 자리에서 그린다. 로얄 구매만 서버를 거친다 — 루비 결제는 서버가
// 루비를 깎고 로얄을 켠 프로필을 돌려주고, 현금 결제는 토스 결제창(무기 얼리액세스와 같은 화면)으로 간다.
function refreshPass() {
  syncPassUI(profile);
  syncProfileUI(profile); // 받은 보석·코인·루비를 재화 줄에도 바로
}

onPassCardClick(() => {
  if (!profile) return;
  setPassStatus("");
  syncPassUI(profile);
  showPass();
});
onPassClose(hidePass);

// 50레벨 스킨 — 후보가 있으면 고르는 창을 열고, 그 등급을 다 가졌으면 고를 게 없으니 보석을 바로 준다.
function openPassSkinPick(pending) {
  if (pending.choices.length > 0) {
    showPassSkinPicker(pending);
    return;
  }
  const result = profile.claimPassSkin(pending.track);
  hidePassSkinPicker();
  if (!result) return;
  setPassStatus(t("passSkinGems", result.gems, result.draws));
  syncProfileUI(profile);
  refreshPass();
}

onPassClaim((track, level) => {
  if (level === PASS.skinReward.level) {
    const pending = profile.passStatus().skinPending.find((p) => p.track === track);
    if (pending) openPassSkinPick(pending);
    return;
  }
  const reward = profile.claimPassReward(track, level);
  if (!reward) return;
  setPassStatus(t("passClaimedOne", level, reward.gems, reward.coins, reward.draws));
  refreshPass();
});

onPassClaimAll(() => {
  const total = profile.claimAllPassRewards();
  // 스킨은 대신 골라 줄 수 없다 — 나머지를 받은 뒤 고르는 창을 띄운다(받을 게 스킨뿐이어도 여기로 온다).
  const [pending] = profile.passStatus().skinPending;
  if (total.count > 0 || !pending) setPassStatus(total.count > 0 ? t("passClaimedAll", total.count, total.gems, total.coins, total.draws) : t("passNothingToClaim"));
  refreshPass();
  if (pending) openPassSkinPick(pending);
});

onPassSkinConfirm((track, skinId) => {
  const result = profile.claimPassSkin(track, skinId);
  // 창이 열린 채 달이 넘어가면 후보가 바뀐다 — 닫고 다시 그린다(지난달 스킨은 자동으로 들어갔다).
  if (!result) {
    hidePassSkinPicker();
    refreshPass();
    return;
  }
  setPassStatus(t("passSkinGot", translateSkinName(skinId), result.draws));
  syncSkinShopUI(profile);
  // 스킨 상점에서 샀을 때와 같이, 지금 든 무기의 스킨이면 1인칭 모델도 맞춰 둔다.
  if (player.activeWeapon.def.id === result.skin.weaponId) {
    viewmodel.setWeapon(player.activeWeapon.def, profile.equippedSkinFor(result.skin.weaponId));
  }
  refreshPass();
  playPassSkinWon(() => {
    const [next] = profile.passStatus().skinPending;
    if (next && isPassOpen()) openPassSkinPick(next);
    else hidePassSkinPicker();
  });
});

onRubyDraw(() => {
  const result = profile.drawRuby();
  if (!result) {
    setPassStatus(t("passRubyNoGems"), true);
    return;
  }
  playRubyDrawResult(result.outcome);
  refreshPass();
});

let royalBuyBusy = false;

async function buyPassWithRubies(buy, busyKey, doneKey) {
  royalBuyBusy = true;
  setPassBusy(true);
  setPassStatus(t(busyKey));
  try {
    // 서버는 저장된 루비 개수로 판단한다 — 방금 뽑은 루비가 아직 안 올라갔으면 먼저 보낸다(보석 상품 구매와 같다).
    await profile.flushSave();
    const { profile: serverProfile } = await buy(sessionToken);
    profile.adoptServerProfile(serverProfile);
    setPassStatus(t(doneKey));
    refreshPass();
  } catch (err) {
    setPassStatus(err.message, true);
  } finally {
    royalBuyBusy = false;
    setPassBusy(false);
  }
}

onRoyalBuyRubies(() => {
  if (!sessionToken || royalBuyBusy || profile.passRoyal) return;
  buyPassWithRubies(buyRoyalPassWithRubies, "passRoyalBuying", "passRoyalBought");
});
onUltimateBuyRubies(() => {
  if (!sessionToken || royalBuyBusy || profile.passUltimate) return;
  buyPassWithRubies(buyUltimatePassWithRubies, "passUltimateBuying", "passUltimateBought");
});

// ── 스킨 뽑기(사용자 요청 — 얼리액세스를 완전히 없애고 "그걸 대체할 건 뽑기야", 0. 설계/14. 스킨 뽑기.md) ──────────
// 이번 뽑기는 달빛 테마다(사용자 확정). 뽑기 · 조각 교환은 프로필(클라이언트) 계산이고, 현금 구매만 서버를 거친다.
function refreshDraws() {
  syncDrawUI(profile);
  syncProfileUI(profile); // 메뉴의 뽑기 칩
  syncSkinShopUI(profile); // 뽑은 스킨이 상점에서 "장착중"으로
}

onDrawButtonClick(() => {
  if (!profile) return;
  setDrawStatus("");
  syncDrawUI(profile);
  showDrawScreen();
  pollProfile(); // 막 결제했거나 관리자가 준 뽑기를 받아 둔다
  refreshUltimateOwners();
});
onDrawClose(hideDrawScreen);

// ── 얼리액세스(사용자 요청 — "이제 얼리엑세스 살릴건데 다른 방식으로", 0. 설계/16. 조각 RPG.md) ─────────────────────────
// 강화 · 결정 · 버리기 · 슬롯 추가 · 보호권 모두 프로필(클라이언트) 계산이다 — 그 자리에서 다시 그린다. 받는 조각은 스킨 뽑기 조각이다.
function refreshEarlyTickets() {
  syncEarlyTicketUI(profile);
  syncProfileUI(profile); // 보석 · 조각 칩
  syncDrawUI(profile); // 뽑기 창의 조각 수
}

onEarlyTicketButtonClick(() => {
  if (!profile) return;
  profile.settleForge();
  // 창을 연 채로 자정을 넘겼을 수도 있다 — 그날의 무료 보호권을 여기서도 챙긴다.
  setEarlyTicketStatus(profile.ensureProtectDaily() > 0 ? t("eaProtectFree") : "", "good");
  syncEarlyTicketUI(profile);
  showEarlyTickets();
});
onEarlyTicketClose(hideEarlyTickets);

setEarlyTicketHandlers({
  // 결과는 여기서 바로 정해져 저장되고, 화면은 강화 연출(ui.js의 playEarlyTicketUpgrade — 기 모으기 → 터짐)이 결과를 보일 때 바뀐다.
  upgrade(index) {
    const result = profile.upgradeForge(index, { protect: isEaProtectOn() });
    if (!result) return;
    if (result.outcome === "noGems") {
      setEarlyTicketStatus(t("eaNoGems", EARLY_ACCESS.upgradeCostGems), "error");
      return;
    }
    setEarlyTicketStatus("");
    playEarlyTicketUpgrade(index, result, () => {
      refreshEarlyTickets();
      if (result.outcome === "protected") {
        setEarlyTicketStatus(t("eaProtected", result.from, result.protectLeft), "good");
        return;
      }
      setEarlyTicketStatus(
        result.outcome === "success" ? t("eaUpgradeSuccess", result.stage) : t("eaUpgradeBroken", result.from),
        result.outcome === "success" ? "good" : "bad",
      );
    });
  },
  // 보호권 사기 — 보석 50개, 하루 3번, 3장을 가지고 있으면 못 산다.
  buyProtect() {
    const result = profile.buyProtect();
    if (!result.ok) {
      const P = EARLY_ACCESS.protect;
      setEarlyTicketStatus(
        result.reason === "full" ? t("eaProtectFullMsg", P.max) : result.reason === "limit" ? t("eaProtectLimitMsg", result.limit ?? P.buyPerDay) : t("eaNoGems", P.priceGems),
        "error",
      );
      syncEarlyTicketUI(profile);
      return;
    }
    refreshEarlyTickets();
    setEarlyTicketStatus(t("eaProtectBought", result.count, EARLY_ACCESS.protect.max), "good");
  },
  finalize(index) {
    if (!profile.finalizeForge(index)) return;
    refreshEarlyTickets();
    playEarlyTicketFx(index, "final");
    const slot = profile.forgeStatus().slots[index];
    setEarlyTicketStatus(t(slot.payout.drip ? "eaFinalizedDrip" : "eaFinalized", slot.stage, slot.payout.shards, slot.payout.days), "good");
  },
  discard(index) {
    const result = profile.discardForge(index);
    if (!result) return;
    if (!result.ok) {
      setEarlyTicketStatus(t("eaNoGems", EARLY_ACCESS.discardCostGems), "error");
      syncEarlyTicketUI(profile);
      return;
    }
    refreshEarlyTickets();
    setEarlyTicketStatus(t("eaDiscarded"));
  },
  addSlot() {
    const result = profile.addForgeSlot();
    if (!result.ok) {
      setEarlyTicketStatus(result.reason === "max" ? t("eaSlotsMax") : t("eaNoGems", EARLY_ACCESS.extraSlotCostGems), "error");
      return;
    }
    refreshEarlyTickets();
    setEarlyTicketStatus(t("eaSlotAdded", result.slots), "good");
  },
  // 창이 열려 있는 동안 1초마다 — 지급 시각이 지나면 그 자리에서 넣고 다시 그린다.
  tick() {
    if (profile?.ensureProtectDaily() > 0) {
      syncEarlyTicketUI(profile);
      setEarlyTicketStatus(t("eaProtectFree"), "good");
    }
    const result = profile?.settleForge();
    if (!result || (result.gained === 0 && result.expired === 0)) return;
    refreshEarlyTickets();
    if (result.gained > 0) setEarlyTicketStatus(t("eaPayoutBanner", result.gained), "good");
  },
});

// 창이 닫혀 있어도 10초마다 지급을 따라잡는다 — 메뉴의 조각 칩이 저절로 오르고, 매치 중이 아니면 배너로 알린다. 10단계 이상의
// 10분마다 들어오는 조각(result.gained 중 lump가 아닌 몫)은 칩만 오르고 배너를 띄우지 않는다 — 10분마다 배너가 뜨면 성가시다.
setInterval(() => {
  if (!profile || isEarlyTicketsOpen()) return;
  if (profile.ensureProtectDaily() > 0 && appState !== "match") showBanner(t("eaProtectFree"), 2600);
  const result = profile.settleForge();
  if (result.gained === 0 && result.expired === 0) return;
  syncProfileUI(profile);
  syncDrawUI(profile);
  if (result.lump > 0 && appState !== "match") showBanner(t("eaPayoutBanner", result.lump), 2600);
}, 10000);

// ── 사격장(사용자 요청 — "사격장 만들어줘 (모든 무기를 체험해볼수 있게)", 0. 설계/19. 사격장.md) ─────────────────────────────
// 시작 메뉴 PLAY 판의 "사격장" 카드로 들어간다. 매치가 아니다 — 라운드 · 시간 · 상대 없이 과녁 인형(shootingRange.js)을 쏜다.
// 가진 무기든 아니든 **출시된 모든 무기**를 들 수 있고(canUseWeapon), 낀 스킨은 그대로 보인다(처치 이펙트까지). 무엇을 해도
// 기록에 남지 않는다 — 처치 · 헤드샷 · 피해 · 퀘스트 · 패스 · 무기 진행도 · 안티치트 통계 · 무기별 통계를 모두 건너뛴다
// (damageOpponent · applyDamage · resolveAction · noteWeaponUse가 appState로 가린다). 탄은 다 쓰면 바로 다시 차고, 내 지뢰에
// 맞아도 체력 1에서 멈춘다. Esc로 메뉴에 돌아온다.
let rangeHurtAt = 0;
const rangeUi = createRangeUi({
  renderThumbnails: renderWeaponThumbnails,
  getSlots: () => {
    const ids = (slot) => player.loadout[slot].map((w) => w.def.id).filter((id) => profile?.isReleased(id));
    return { 1: ids(1), 2: ids(2), 3: ids(3) };
  },
  isOwned: (id) => Boolean(profile?.isUnlocked(id)),
  currentIn: (slot) => player.loadout[slot][player.loadoutIndex[slot]]?.def.id,
  onPick: (slot, weaponId) => {
    const index = player.loadout[slot].findIndex((w) => w.def.id === weaponId);
    if (index >= 0) {
      if (player.activeSlot === slot) player.selectLoadout(slot, index);
      else {
        player.loadoutIndex[slot] = index;
        player.activeSlot = slot;
        player.onSlotChange?.(player.activeWeapon);
      }
    }
    lastDigitSlot = slot;
    rangeUi.setWeapon(player.activeWeapon.def.id);
    player.controls.lock();
  },
  onClose: () => player.controls.lock(),
});

function startRange() {
  if (!profile || appState !== "lobby") return;
  appState = "range";
  firing = false;
  aiming = false;
  lastDigitSlot = null;
  hideMenu();
  rebuildMap("range");
  practiceBot.group.visible = false;
  opponents = rangeTargets.list;
  teammates = [];
  rangeTargets.setActive(true);
  player.spawnAt(getSpawnPoint(spawns, "red", CHARACTER.eyeHeight, 0));
  camera.quaternion.identity(); // 사격선 너머(북쪽, -z)를 본다
  rangeHurtAt = 0;
  setHudMode("range");
  rangeUi.reset();
  rangeUi.setWeapon(player.activeWeapon.def.id);
  rangeUi.showPanel(true);
  showBanner(t("rangeEnterBanner"), 3600);
  player.controls.lock();
}

// toMenu — 메뉴로 돌아가나. 사격장에서 파티의 "함께 입장"을 받으면 메뉴 없이 곧장 대기실로 간다(followPartySearch).
function exitRange({ toMenu = true } = {}) {
  firing = false;
  aiming = false;
  rangeUi.closePicker();
  rangeUi.showPanel(false);
  clearThrowables();
  rangeTargets.setActive(false);
  opponents = [practiceBot];
  appState = "lobby";
  ensureUsableLoadout(); // 사격장에서 든 안 가진 무기는 내려놓는다 — 매치에는 가진 무기만 든다
  rebuildMap("lobby");
  setHudMode("lobby");
  player.spawnAt(getSpawnPoint(spawns, "red", CHARACTER.eyeHeight, 0));
  if (!toMenu) return;
  showMenu();
  syncProfileUI(profile);
}

function openRangePicker() {
  if (appState !== "range" || rangeUi.pickerOpen) return;
  firing = false;
  aiming = false;
  rangeUi.openPicker();
  player.controls.unlock();
}

// 과녁에 맞았다 — 기록판에만 적는다(어떤 기록 · 보상에도 들어가지 않는다). 쓰러뜨리면 낀 스킨의 처치 이펙트가 뜬다.
function rangeHit(enemy, weaponId, amount, isHead, root) {
  if (root > 0 && enemy.alive !== false) {
    const look = weaponId === "stopper" ? equippedSkin("stopper") : null;
    stopperFx.bind(enemy, root, look);
    playStopperBind(false, spatialFor(enemy.group.position), look);
    enemy.applyRoot?.(root);
  }
  const wasAlive = enemy.alive;
  const dealt = Math.max(0, Math.min(amount, enemy.hp));
  rangeUi.noteHit(weaponId, dealt, isHead);
  if (amount > 0) enemy.takeDamage(amount);
  if (wasAlive && !enemy.alive) {
    rangeUi.noteKill(weaponId, enemy.lastTtk);
    playDeathSound(spatialFor(enemy.group.position));
    killFlourish(enemy.group.position, equippedSkin(weaponId));
  }
}

// 사격장의 매 프레임 — 든 무기 셋은 탄을 다 쓰면 바로 다시 찬다(던지는 것 · 지뢰 · 메디킷도), 4초 안 맞으면 체력이 다시 찬다.
// 탄이 없는 무기(주먹 · 칼 · 낫 · 스프링 · 워혼 · 스토퍼 — 대기 시간만 있다)는 채울 것이 없어 건너뛴다. 탄만 채우고(refillAmmo)
// 대기 시간은 그대로 둔다 — 예전엔 resetAmmo로 채워서 이 무기들이 늘 "탄 0"으로 보여 매 프레임 대기 시간 · 당기기가 지워졌다
// (사용자 지적 — "주먹, 칼, 낫, 스프링은 계속 써지고, 스토퍼는 작동도 안해").
function updateRangeExtras(dt) {
  for (const slot of [1, 2, 3]) {
    const w = player.loadout[slot][player.loadoutIndex[slot]];
    if (!w || !((w.def.maxAmmo ?? 0) > 0 || (w.def.reloadChunk ?? 0) > 0)) continue;
    if (w.ammo <= 0 && w.reserveAmmo <= 0 && !w.reloading) w.refillAmmo();
  }
  if (player.alive && player.hp < CHARACTER.maxHP && performance.now() - rangeHurtAt > 4000) {
    player.heal(Math.min(CHARACTER.maxHP - player.hp, 90 * dt));
  }
}

document.getElementById("rangeButton")?.addEventListener("click", (e) => {
  e.stopPropagation(); // 메뉴 클릭(로비 입장)으로 번지지 않게
  requestFullscreenIfPossible();
  startRange();
});
// 무기 고르기 창을 Esc로 닫으면(잠금은 이미 풀려 있다) 창만 닫고 화면 클릭으로 다시 잠근다. 창 없이 풀려 있을 때 Esc는 나가기.
document.addEventListener("keydown", (e) => {
  if (appState !== "range" || player.controls.isLocked || e.code !== "Escape") return;
  if (rangeUi.pickerOpen) {
    rangeUi.closePicker();
    showBanner(t("rangeResume"), 2400);
  } else {
    exitRange();
  }
});
renderer.domElement.addEventListener("click", () => {
  if (appState === "range" && !player.controls.isLocked && !rangeUi.pickerOpen) player.controls.lock();
});

// ── 무기 진행도(0. 설계/18. 무기 진행도.md) — 시작 메뉴의 "무기 진행도" 버튼으로 여는 창. 세기는 profile.addKill(처치) ·
// addWeaponUse(던지기 · 깔기 · 쓰기, 아래 noteWeaponUse)가 하고, 받은 조각 · 스킨은 메뉴의 칩 · 뽑기 창 · 상점에 바로 보인다.
const weaponProgressScreen = createWeaponProgressScreen({
  getProfile: () => profile,
  renderThumbnails: renderWeaponThumbnails, // 무기 카드 그림 — 상점 카드와 같은 것
  // 내 무기별 리더보드 등수 — 500위 안인 무기는 센 수가 무지개색이다(3. 서버/leaderboard.py의 my_weapon_ranks). 열기 전에 진행 상황을
  // 먼저 저장해 방금 센 수가 등수에 들어가게 한다(서버는 저장된 프로필로 센다).
  getWeaponRanks: async () => {
    if (!sessionToken) return null;
    await profile?.flushSave?.().catch?.(() => {});
    return fetchMyWeaponRanks(sessionToken);
  },
  onChanged: () => {
    syncProfileUI(profile); // 조각 칩 · 무기 진행도 배지
    syncDrawUI(profile); // 뽑기 창의 조각 수
  },
});

// ── 옷장(0. 설계/15. 꾸미기.md) — 꾸미기 뽑기에서 얻은 얼굴 · 위옷 · 바지를 입는다. 입은 것은 프로필에 저장되고, 매치에서는
// 위치 보고(outfitCode)로 상대 화면의 내 몸에 입혀진다.
function wardrobeGun() {
  const id = player.activeWeapon.def.id;
  return { weaponId: id, skinId: equippedSkin(id) };
}
onWardrobeButtonClick(() => {
  if (!profile) return;
  showWardrobe(profile, wardrobeGun());
  refreshUltimateOwners();
});
onWardrobeClose(hideWardrobe);
setWardrobeHandlers({
  toggle(id) {
    if (!profile.toggleCosmetic(id)) return;
    const on = Object.values(profile.outfit).includes(id);
    setWardrobeStatus(t(on ? "wardrobeEquipped" : "wardrobeUnequipped", translateCosmeticName(id)), "good");
    syncWardrobeUI(profile);
  },
  openDraw() {
    hideWardrobe();
    setDrawZone("outfit");
    setDrawStatus("");
    syncDrawUI(profile);
    showDrawScreen();
  },
});

let drawBusy = false;
setDrawHandlers({
  // zone 구역에서 count번 뽑는다(1번 · 10번). 결과는 이미 정해져 있고, 화면은 카드를 한 장씩 뒤집어 보여 준다.
  async draw(count, zone) {
    if (drawBusy) return;
    const results = [];
    for (let i = 0; i < count; i++) {
      const r = profile.drawSkin(zone);
      if (!r) break;
      results.push(r);
    }
    if (results.length === 0) {
      setDrawStatus(t("drawNoDraws"), "error");
      return;
    }
    drawBusy = true;
    syncDrawUI(profile);
    syncProfileUI(profile);
    // 지금 들고 있는 무기의 스킨을 뽑았으면 1인칭 모델도 바로 바꾼다(룰렛 당첨과 같다).
    for (const r of results) {
      const def = !r.duplicate && SKINS.find((s) => s.id === r.skinId);
      if (def && player.activeWeapon.def.id === def.weaponId) viewmodel.setWeapon(player.activeWeapon.def, profile.equippedSkinFor(def.weaponId));
    }
    try {
      await playDrawReveal(results);
    } finally {
      drawBusy = false;
    }
    const got = results.filter((r) => !r.duplicate).length;
    const shards = results.reduce((sum, r) => sum + r.shards, 0);
    setDrawStatus(t("drawResult", got, Math.round(shards * 10) / 10), "good");
    refreshDraws();
  },
  exchange() {
    if (!profile.exchangeShardsForDraw()) {
      setDrawStatus(t("drawNoShards", SKIN_DRAW.shardsPerDraw), "error");
      return;
    }
    refreshDraws();
    setDrawStatus(t("drawExchanged", SKIN_DRAW.shardsPerDraw), "good");
  },
  buy(count) {
    hideDrawScreen();
    openDrawPurchase(count);
  },
});

// 현금(20,000원)은 현금 전용 무기 · 스킨 뽑기 · 판매 상품과 같은 결제 화면(#cashPayScreen)을 쓴다 — 패스 창을 닫고 연다.
function openPassCheckout({ nameKey, orderNameKey, tier, kind }) {
  hidePass();
  openCashCheckout(t(nameKey), "passRoyalCashTitle", () => createPassPaymentOrder(sessionToken, tier), (order) => ({
    orderName: t(orderNameKey, order.month),
    extraParams: { kind },
  }));
}
onRoyalBuyCash(() => {
  if (!sessionToken || profile.passRoyal) return;
  openPassCheckout({ nameKey: "passRoyalName", orderNameKey: "passRoyalOrderName", tier: "royal", kind: "pass" });
});
onUltimateBuyCash(() => {
  if (!sessionToken || profile.passUltimate) return;
  openPassCheckout({ nameKey: "passUltimateName", orderNameKey: "passUltimateOrderName", tier: "ultimate", kind: "passUltimate" });
});

// ── 멤버십(사용자 확정 — 프리미엄 10,000원 · 프로 25,000원, 0. 설계/26. 멤버십.md) ──────────────────────────
// 위 막대의 [멤버십] → 두 장의 카드 → [가입하기]는 다른 현금 상품과 같은 결제 화면(#cashPayScreen)이다. 승인되면 서버가 30일을 켜고
// 오늘 몫의 보석을 지급 누계에 더한다(3. 서버/payments.py · membership.py) — 결제 결과 페이지에서 돌아오면 새로 받은 프로필에 들어 있다.
onMembershipButtonClick(() => {
  if (profile) showMembership(profile);
});
onMembershipBuy((tier) => {
  if (!sessionToken) return;
  hideMembership();
  const name = t(`msTier_${tier}`);
  openCashCheckout(name, "cashPurchaseTitle", () => createMembershipPaymentOrder(sessionToken, tier), (order) => ({
    orderName: t("msOrderName", name, order.days),
    extraParams: { kind: "membership", tier },
  }));
});

// ── 친구(사용자 요청 — "친구추가는 어케해? 친구 버튼도 만들어줘 프로필 옆에다가") ──────────
// 규칙은 0. 설계/11. 친구.md, 판정은 서버(3. 서버/friends.py)가 한다. 관계를 바꾸는 요청은
// 전부 바뀐 뒤의 목록을 돌려주므로 그걸로 바로 다시 그린다 — 새로고침 없이 반영된다.
let lastFriendSearch = "";

function applyFriendsOverview(overview) {
  renderFriends(overview, friendActions);
  // 검색 결과의 버튼 상태(친구 추가 → 수락 대기 등)도 바뀌었을 수 있다 — 같은 검색을 다시 한다.
  if (lastFriendSearch) runFriendSearch(lastFriendSearch, { quiet: true });
}

async function friendAction(call, username, okMessage) {
  if (!sessionToken) return;
  try {
    const res = await call(sessionToken, username);
    if (res.overview) applyFriendsOverview(res.overview);
    if (okMessage) setFriendsMessage(okMessage(username, res), "ok");
  } catch (err) {
    setFriendsMessage(err.message, "error");
    refreshFriends(); // 버튼이 눌린 채(비활성) 남지 않게 다시 그린다
  }
}

const friendActions = {
  request: (u) => friendAction(sendFriendRequest, u, (name, res) =>
    res.state === "friend" ? t("friendsNowFriends", displayName(name)) : t("friendsRequestSent", displayName(name))),
  accept: (u) => friendAction(acceptFriend, u, (name) => t("friendsNowFriends", displayName(name))),
  decline: (u) => friendAction(declineFriend, u, null),
  cancel: (u) => friendAction(declineFriend, u, null), // 보낸 신청 취소도 서버에선 같은 "decline"
  remove: (u) => friendAction(removeFriend, u, (name) => t("friendsRemoved", displayName(name))),
  hide: (u) => friendAction(hideFriendSuggestion, u, null),
  invite: (u) => partyAction(inviteToParty, u, (name) => t("partyInviteSent", displayName(name))), // 방 초대(아래 "방(파티)")
  // 대전 중인 친구 관전(5초 지연) · 친구의 전적(0. 설계/12. 전적과 관전.md)
  spectate: (u) => startSpectating(u),
  history: (u) => {
    hideFriends();
    hideClub();
    openHistory(u);
  },
};

async function refreshFriends() {
  if (!sessionToken) return;
  try {
    applyFriendsOverview(await fetchFriends(sessionToken));
  } catch {
    if (isFriendsOpen()) setFriendsMessage(t("friendsLoadFailed"), "error");
  }
}

async function runFriendSearch(query, { quiet = false } = {}) {
  if (!sessionToken) return;
  lastFriendSearch = query;
  if (!query) {
    renderFriendSearch(null, friendActions);
    return;
  }
  try {
    const res = await searchFriends(sessionToken, query);
    renderFriendSearch(res.results ?? [], friendActions);
    if (!quiet) setFriendsMessage("");
  } catch (err) {
    renderFriendSearch(null, friendActions);
    if (!quiet) setFriendsMessage(err.message, "error"); // "2글자 이상 입력해 주세요." 등 서버 문구
  }
}

onFriendsButtonClick(() => {
  showFriends();
  refreshFriends();
});
onFriendsClose(hideFriends);
onFriendsSearch((query) => runFriendSearch(query));

// 친구 버튼의 받은 신청 배지 — 메뉴에 있는 동안 30초마다 확인한다(누가 신청했는지 눌러 보지
// 않아도 알게). 매치 중에는 화면에 메뉴가 없으니 건너뛴다. 클럽(가입 신청 배지 · 열려 있는 클럽 화면)도 같이 본다.
setInterval(() => {
  if (sessionToken && appState !== "match") {
    refreshFriends();
    refreshClub();
  }
}, 30000);

// ── 클럽(사용자 요청 — "클럽을 개설하는데 필요한 보석의 수: 50개", "최대 인원수: 50명", 0. 설계/17. 클럽.md) ──────────
// 판정은 서버(3. 서버/clubs.py)가 한다. 바꾸는 요청은 전부 바뀐 뒤의 overview를 돌려주므로 그걸로 바로 다시 그린다.
// 개설만 보석이 든다 — 서버가 50개를 깎은 프로필을 돌려주고 그걸 받아들인다(보석 상품 구매와 같은 길).
let lastClubQuery = "";
let clubBusy = false;

function applyClubOverview(overview) {
  renderClub(overview);
  if (profile) syncClubGems(profile);
}

async function refreshClub() {
  if (!sessionToken) return;
  try {
    applyClubOverview(await fetchClub(sessionToken));
  } catch {
    if (isClubOpen()) setClubMessage(t("clubLoadFailed"), "error");
  }
}

// 클럽 목록(query가 있으면 검색 결과). 클럽이 없는 사람의 화면에만 쓰인다.
async function loadClubList(query = lastClubQuery) {
  if (!sessionToken) return;
  lastClubQuery = query;
  try {
    const res = await clubRequest(sessionToken, "list", { query });
    renderClubList({ clubs: res.clubs ?? [], query });
  } catch (err) {
    if (isClubOpen()) setClubMessage(err.message, "error");
  }
}

async function clubAction(action, body, okMessage) {
  if (!sessionToken || clubBusy) return null;
  clubBusy = true;
  try {
    const res = await clubRequest(sessionToken, action, body);
    if (res.overview) applyClubOverview(res.overview);
    setClubMessage(okMessage ? okMessage(res) : "", "ok");
    // 클럽이 없는 화면이면 목록의 인원 · 버튼(가입 신청 ↔ 신청 취소)도 바뀌었을 수 있다.
    if (!res.overview?.club) loadClubList();
    return res;
  } catch (err) {
    setClubMessage(err.message, "error"); // "클럽이 가득 찼습니다" 등 서버 문구
    refreshClub(); // 화면이 실제 상태와 어긋나 있지 않게 다시 받는다
    return null;
  } finally {
    clubBusy = false;
  }
}

setClubHandlers({
  create: async (form) => {
    if (!sessionToken || clubBusy) return;
    clubBusy = true;
    setClubBusy(true);
    setClubMessage(t("clubCreating"));
    try {
      // 서버는 저장된 보석으로 판단하고, 깎은 프로필을 돌려준다 — 아직 안 올라간 로컬 변화가 있으면 그걸 받아들이는
      // 순간 사라지므로 먼저 다 저장한다(보석 상품 구매와 같다).
      await profile.flushSave();
      const res = await clubRequest(sessionToken, "create", form);
      profile.adoptServerProfile(res.profile);
      syncProfileUI(profile);
      resetClubForm();
      applyClubOverview(res.overview);
      setClubMessage(t("clubCreated", res.overview?.club?.name ?? form.name), "ok");
    } catch (err) {
      setClubMessage(err.message, "error"); // "보석이 부족합니다" · "이미 있는 클럽 이름입니다" 등
    } finally {
      clubBusy = false;
      setClubBusy(false);
    }
  },
  join: (id) => clubAction("join", { clubId: id }, (res) => t(res.state === "joined" ? "clubJoined" : "clubRequested", res.name)),
  cancel: (id) => clubAction("cancel", { clubId: id }, () => t("clubRequestCanceled")),
  leave: () => clubAction("leave", {}, (res) => t(res.disbanded ? "clubDisbanded" : "clubLeft", res.name)),
  // 개발자가 클럽장을 내보냈으면 서버가 정한 새 클럽장을 함께 알린다.
  kick: (u) => clubAction("kick", { username: u }, (res) => (res?.newLeader ? t("clubKickedLeader", u, res.newLeader) : t("clubKicked", u))),
  // 등급 바꾸기(부클럽장 이상) — 올렸는지 내렸는지에 따라 문구가 다르다.
  role: (u, role) => clubAction("role", { username: u, role }, (res) =>
    t(clubRoleUp(res.from, res.role) ? "clubPromoted" : "clubDemoted", u, t(`clubRole_${res.role}`))),
  transfer: (u) => clubAction("transfer", { username: u }, () => t("clubTransferred", u)),
  accept: (u) => clubAction("accept", { username: u }, (res) => t(res.gone ? "clubAcceptGone" : "clubAccepted", u)),
  decline: (u) => clubAction("decline", { username: u }, null),
  saveSettings: async (form) => {
    if (await clubAction("settings", form, () => t("clubSaved"))) closeClubSettings();
  },
  // 구성원 이름을 누르면 그 사람의 전적(0. 설계/12. 전적과 관전.md).
  history: (u) => {
    hideClub();
    openHistory(u);
  },
});

const CLUB_ROLE_ORDER = ["member", "officer", "vice", "leader"];
const clubRoleUp = (from, to) => CLUB_ROLE_ORDER.indexOf(to) > CLUB_ROLE_ORDER.indexOf(from);

function openClubScreen() {
  showClub();
  if (profile) syncClubGems(profile);
  refreshClub();
  loadClubList("");
}
onClubButtonClick(openClubScreen);
// 프로필의 클럽 칸을 누르면 클럽 창으로(클럽이 없으면 찾기 · 만들기 화면).
onProfileClubClick(() => {
  hideProfileScreen();
  openClubScreen();
});
onClubClose(hideClub);
onClubSearch((query) => loadClubList(query));

// 전판에 같은 팀이던 사람을 추천 친구로 올린다(0. 설계/11. 친구.md "추천 친구"). 매치가
// 끝나는 모든 길(끝까지 한 판·도중 이탈·상대 퇴장)이 endPvpMatch를 지나므로 거기서 부른다.
function suggestTeammatesAsFriends() {
  if (!sessionToken) return;
  const names = teammates.map((tm) => tm.username).filter((n) => n && n !== currentUsername);
  if (names.length === 0) return; // 1v1·연습 모드는 아군이 없다
  suggestFriends(sessionToken, names).catch(() => { /* 추천이 안 올라가도 게임에는 지장 없다 */ });
}

// ── 방(파티)과 초대 (사용자 확정 — "친구 탭에서는 친추하면 친구를 초대할 수도 있어 (온라인인
// 얘만)", 0. 설계/11. 친구.md "초대와 방", 서버는 3. 서버/party.py) ─────────────────────────
// 메뉴에 있을 땐 실시간 연결이 없어서 3초마다 서버에 묻는다(partyPoll). 그 응답 하나로
//   - 친구 창의 "내 방" 카드와 친구 줄의 "초대" 버튼을 다시 그리고,
//   - 받은 초대가 있으면 화면 위에 알림을 띄우고,
//   - 방장이 매치를 찾기 시작했으면 팀원에게 "함께 입장"을 띄운다.
// 같이 찾는 흐름: 방장이 랭크전 매치 → 서버가 방을 "찾는 중"으로 → 팀원이 "함께 입장"(클릭
// 또는 Y) → 각자 웹소켓으로 들어오면 서버가 다 모인 뒤 **한 묶음(같은 팀)**으로 대기열에 넣는다.
const PARTY_POLL_MS = 3000;
const PARTY_FOLLOW_SECONDS = 30; // 팀원이 "함께 입장"을 누를 시간 — 지나면 거절로 본다
let partyState = { party: null, invites: [] };
let partyPollTimer = null;
let partySearch = null; // 지금 방으로 같이 찾는 중 — { partyId, searchId, teamSize }
let handledSearchId = null; // 이미 따라 들어갔거나 거절한 방장의 찾기 번호(같은 걸 두 번 띄우지 않게)
const declinedInvites = new Set(); // 알림에서 거절한 초대(같은 초대가 만료 전 poll로 다시 와도 안 띄운다)

// 지금 방장과 같이 매치를 찾을 수 있나 — 서버가 방장의 찾기를 이 값으로 막는다. 방으로 찾는
// 판은 늘 단체전이라 신뢰도 50 초과가 필요하고, 랭크전은 거기에 신뢰도 70 초과·이탈 페널티
// 없음까지 필요하다(0. 설계/8. 신뢰도.md). mode를 안 주면 일반 매치 기준.
function isPartyReady(mode = "normal") {
  const ready = Boolean(profile) && appState === "lobby" && profile.canPlayTeamMode;
  if (mode !== "ranked") return ready;
  return ready && profile.canPlayRanked && !(profile.pvpPenaltyRemainingMs > 0);
}

const partyActions = {
  leave: () => partyAction(leaveParty, null, () => t("partyLeft")),
  kick: (u) => partyAction(kickFromParty, u, null),
  cancelInvite: (u) => partyAction(cancelPartyInvite, u, null),
  acceptInvite: (from) => acceptInvite(from),
  declineInvite: (from) => declineInvite(from),
};

async function partyAction(call, arg, okMessage) {
  if (!sessionToken) return;
  try {
    const res = arg == null ? await call(sessionToken) : await call(sessionToken, arg);
    applyPartyState(res);
    if (okMessage) setFriendsMessage(okMessage(arg, res), "ok");
  } catch (err) {
    setFriendsMessage(err.message, "error");
    partyPoll(); // 버튼이 눌린 채(비활성) 남지 않게 다시 그린다
  }
}

async function acceptInvite(from) {
  if (!sessionToken) return;
  try {
    applyPartyState(await acceptPartyInvite(sessionToken, from));
    showBanner(t("partyJoined", from), 1800);
    setFriendsMessage(t("partyJoined", from), "ok");
  } catch (err) {
    showBanner(err.message, 1800);
    setFriendsMessage(err.message, "error");
    partyPoll();
  }
}

function declineInvite(from) {
  if (!sessionToken) return;
  declinedInvites.add(from);
  declinePartyInvite(sessionToken, from).then(applyPartyState).catch(() => {});
}

async function partyPoll() {
  if (!sessionToken) return;
  try {
    applyPartyState(await pollParty(sessionToken, isPartyReady("normal"), isPartyReady("ranked")));
  } catch { /* 한 번 놓쳐도 3초 뒤에 다시 묻는다 */ }
}

function startPartyPolling() {
  stopPartyPolling();
  partyPoll();
  partyPollTimer = setInterval(partyPoll, PARTY_POLL_MS);
}

function stopPartyPolling() {
  if (partyPollTimer) clearInterval(partyPollTimer);
  partyPollTimer = null;
  partyState = { party: null, invites: [] };
  hidePartyToast();
}

function applyPartyState(res) {
  if (!res || !currentUsername) return;
  partyState = { party: res.party ?? null, invites: res.invites ?? [] };
  const { party, invites } = partyState;
  renderParty(partyState, currentUsername, partyActions);
  setFriendsPartyContext(currentUsername, party);

  // 방장이 찾기를 접었거나(팀원 거절 등) 방이 사라졌으면 띄워 둔 "함께 입장"도 걷는다.
  const toastKey = partyToastKey();
  if (toastKey?.startsWith("follow:") && !(party?.status === "searching" && toastKey === `follow:${party.searchId}`)) {
    hidePartyToast();
  }

  // 방장이 매치를 찾기 시작했다 — 팀원에게 "함께 입장".
  if (party && party.status === "searching" && party.host !== currentUsername
      && party.searchId !== handledSearchId && !partySearch) {
    showPartyToast({
      key: `follow:${party.searchId}`,
      kind: "follow",
      title: t("partyFollowTitle", displayName(party.host), `${party.teamSize}v${party.teamSize} ${t(party.mode === "normal" ? "modeNormal" : "modeRanked")}`),
      sub: t("partyFollowSub"),
      acceptLabel: t("partyFollowAccept"),
      seconds: PARTY_FOLLOW_SECONDS,
      onAccept: () => followPartySearch(party),
      onDecline: () => {
        handledSearchId = party.searchId;
        cancelPartySearch(sessionToken).then(applyPartyState).catch(() => {});
      },
    });
    return;
  }

  // 받은 초대 — 가장 먼저 온 것 하나만 위에 띄운다(나머지는 친구 창의 "받은 초대"에 있다).
  const invite = invites.find((i) => !declinedInvites.has(i.from));
  if (invite && !partyToastKey()?.startsWith("follow:")) {
    const seconds = Math.max(1, Math.round(invite.expiresAt - Date.now() / 1000));
    showPartyToast({
      key: `invite:${invite.partyId}`,
      kind: "invite",
      title: t("partyInviteTitle", displayName(invite.from)),
      sub: t("partyInviteSub", invite.size, 3),
      acceptLabel: t("partyAcceptKey"),
      seconds,
      onAccept: () => acceptInvite(invite.from),
      onDecline: () => declineInvite(invite.from),
    });
  } else if (!invite && partyToastKey()?.startsWith("invite:")) {
    hidePartyToast(); // 초대가 만료됐거나 다른 곳(친구 창)에서 처리했다
  }
}

// 방장이 시작한 찾기를 따라 들어간다 — "함께 입장"(클릭이나 Y 키) 안에서 불려야 포인터 잠금이 된다.
function followPartySearch(party) {
  if (appState === "range") exitRange({ toMenu: false }); // 사격장에 있었다 — 정리하고 그대로 따라 들어간다
  handledSearchId = party.searchId;
  const mode = party.mode === "normal" ? "normal" : "ranked";
  if (!isPartyReady(mode)) {
    showBanner(t("partyCannotFollow"), 2000);
    cancelPartySearch(sessionToken).then(applyPartyState).catch(() => {});
    return;
  }
  partySearch = { partyId: party.id, searchId: party.searchId, teamSize: party.teamSize, mode };
  pvpMatchMode = mode;
  hideFriends();
  hideClub();
  enterPvpWaitingRoom();
  showBanner(t("partyFollowing", party.host), 1800);
  connectAndQueue(party.teamSize, partySearch, mode);
}

function connectAndQueue(teamSize, partyInfo = null, mode = "ranked") {
  multiplayer.connect(sessionToken)
    .then(() => multiplayer.joinQueue(teamSize, partyInfo, mode))
    .catch(() => {
      showBanner(t("matchmakingUnavailable"), 1800);
      if (partyInfo) cancelPartySearch(sessionToken).catch(() => {});
      partySearch = null;
      leavePvpWaitingRoom();
      player.controls.unlock();
    });
}

// 방장 — "랭크전 매치"나 "일반 매치"를 누르면 방 사람들과 같은 팀으로 찾는다. 인원보다 작은
// 판(2명 방의 1v1)은 못 하므로, 고른 인원이 모자라면 방 인원에 맞춰 올린다.
function startPartyMatchmaking(party, mode = "ranked") {
  // 방으로 찾는 판은 늘 단체전(2v2·3v3)이라, 단체전이 막힌 신뢰도(0. 설계/8. 신뢰도.md)면 못 찾는다.
  if (!profile.canPlayTeamMode) {
    showBanner(t("trustTeamBlocked", profile.trust), 2200);
    return false;
  }
  let teamSize = TEAM_SIZE_CYCLE[teamSizeIndex];
  if (teamSize < party.members.length) {
    teamSizeIndex = TEAM_SIZE_CYCLE.indexOf(party.members.length);
    teamSize = TEAM_SIZE_CYCLE[teamSizeIndex];
    refreshCycleLabels();
  }
  hideFriends();
  hideClub();
  pvpMatchMode = mode;
  enterPvpWaitingRoom(); // 클릭(사용자 제스처) 안에서 — 서버 응답을 기다리면 포인터 잠금이 거부된다
  startPartySearch(sessionToken, teamSize, mode)
    .then((res) => {
      applyPartyState(res);
      partySearch = { partyId: res.party.id, searchId: res.party.searchId, teamSize, mode };
      handledSearchId = res.party.searchId;
      showBanner(t("partySearchStarted", `${teamSize}v${teamSize} ${t(mode === "normal" ? "modeNormal" : "modeRanked")}`), 2200);
      connectAndQueue(teamSize, partySearch, mode);
    })
    .catch((err) => {
      showBanner(err.message, 2600);
      leavePvpWaitingRoom();
      player.controls.unlock();
    });
  return true;
}

// 같이 찾던 중 누가 거절하거나 나갔다 — 서버(match.py)가 묶음을 대기열에서 뺐다.
function abortPartySearch(message) {
  partySearch = null;
  hidePartyToast();
  if (appState !== "pvpWaiting") return;
  multiplayer.disconnect();
  hideMatchmaking();
  leavePvpWaitingRoom();
  if (player.controls.isLocked) player.controls.unlock();
  showBanner(message, 2600);
  partyPoll();
}

multiplayer.onPartyWaiting((msg) => {
  if (appState === "pvpWaiting") showBanner(t("partyWaitingMembers", msg.joined.length, msg.total), 1600);
});
multiplayer.onPartyQueued(() => {
  if (appState === "pvpWaiting") showBanner(t("partyAllJoined"), 1800);
});
multiplayer.onPartyCancel((msg) => {
  abortPartySearch(msg.message
    ?? (msg.reason === "left" && msg.username ? t("partyCancelLeft", displayName(msg.username)) : t("partyCancelDeclined")));
});

// 알림이 떠 있을 때 Y — 로비를 걷는 중(포인터 잠금)에는 알림의 버튼을 누를 수 없다. 이 키가
// 조작 키로 쓰이고 있으면(설정에서 Y에 무언가를 묶었으면) 가로채지 않는다.
document.addEventListener("keydown", (e) => {
  if (e.code !== "KeyY" || e.repeat || !partyToastKey()) return;
  if (getActionForCode("KeyY")) return;
  if (isTypingTarget(e.target)) return;
  e.preventDefault();
  acceptPartyToast();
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
  // 예전 서버면 화면 값으로(실제 금액은 주문 때 서버가 정한다). 5개 이상은 1개 값이 내려간다(사용자 요청).
  setChargeDrawPackagePrices({
    priceWon: chargeConfig.drawPriceKrw ?? SKIN_DRAW.priceWon,
    bulkPriceWon: chargeConfig.drawBulkPriceKrw ?? SKIN_DRAW.bulkPriceWon,
    bulkMin: chargeConfig.drawBulkMin ?? SKIN_DRAW.bulkMin,
  });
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

// 코인 패키지(사용자 확정 — 1코인 = 1000원, 원래 500원이었다) — 보석 패키지와 같은 위젯 자리·결제 버튼을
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

// 스킨 뽑기 묶음(사용자 요청 — "충전에서 살 수 있게, 1개당 5000원으로") — 코인과 같은 흐름이고 주문만 뽑기 주문이다.
// 승인되면 서버가 지급 누계(drawGrants)에 더하고 게임이 받아 넣는다(뽑기 창의 구매 버튼과 같은 주문).
onChargeDrawPackageSelect(async (count) => {
  if (!chargeConfig?.enabled) return;
  setChargeBusy(true);
  setChargeStatus(t("creatingOrder"));
  try {
    const order = await createDrawPaymentOrder(sessionToken, count);
    const widgets = await mountChargeWidget({
      clientKey: chargeConfig.clientKey,
      username: currentUsername,
      amount: order.amount,
      methodsSelector: "#chargeMethods",
      agreementSelector: "#chargeAgreement",
    });
    currentChargeOrder = { ...order, widgets, kind: "draws" };
    showChargeWidgetArea();
    setChargeStatus(t("chargeDrawPackageBtn", order.count, order.amount.toLocaleString("ko-KR")));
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
    const kind = currentChargeOrder.kind;
    await requestChargePayment(currentChargeOrder.widgets, {
      orderId: currentChargeOrder.orderId,
      gems: currentChargeOrder.gems,
      orderName: kind === "coins" ? t("coinsOrderName", currentChargeOrder.coins)
        : kind === "draws" ? t("drawOrderName", currentChargeOrder.count) : undefined,
      username: currentUsername,
      extraParams: kind === "coins" ? { kind: "coins" } : kind === "draws" ? { kind: "draws", count: String(currentChargeOrder.count) } : {},
    });
    // 성공하면 브라우저가 토스 결제창으로 이동한다 — 보통 여기 이후 코드는 실행되지 않는다.
  } catch (err) {
    setChargeStatus(err.message);
    setChargeBusy(false);
  }
});

// ── 현금 결제 창(#cashPayScreen) — 현금 전용 무기 · 스킨 뽑기 · 판매 상품 · 패스가 함께 쓴다 ──────────
// 금액은 서버가 정한다(3. 서버/payments.py) — 클라이언트는 무엇을 몇 개 살지만 말한다. 예전엔 출시 전 무기를 돈 내고 먼저
// 받는 얼리액세스도 이 창을 썼는데, 사용자 요청으로 없어졌다.
let currentCashOrder = null;

// 창을 열고 주문을 만들어 결제 위젯을 띄운다 — createOrder는 주문을 만드는 함수, describe는 그 주문의 주문명과 결제창에 실을 값이다.
async function openCashCheckout(title, titleKey, createOrder, describe) {
  showCashPayScreen(title, titleKey);
  setCashPayStatus(t("loading"));
  try {
    chargeConfig = chargeConfig ?? await getChargeConfig();
  } catch (err) {
    setCashPayStatus(err.message);
    return;
  }
  if (!chargeConfig.enabled) {
    setCashPayStatus(t("chargeUnavailable"));
    return;
  }
  setCashPayBusy(true);
  try {
    const order = await createOrder();
    const widgets = await mountChargeWidget({
      clientKey: chargeConfig.clientKey,
      username: currentUsername,
      amount: order.amount,
      methodsSelector: "#cashPayMethods",
      agreementSelector: "#cashPayAgreement",
    });
    currentCashOrder = { ...order, widgets, ...describe(order) };
    showCashPayWidgetArea();
    setCashPayStatus(t("cashPayStatus", title, order.amount.toLocaleString("ko-KR")));
  } catch (err) {
    setCashPayStatus(err.message);
  } finally {
    setCashPayBusy(false);
  }
}

// 현금 전용 무기(산탄총, 사용자 확정 — "보석으로 못 삼")를 산다.
function openWeaponPurchase(weaponId) {
  const weaponName = translateWeaponName(weaponId);
  openCashCheckout(weaponName, "cashPurchaseTitle", () => createWeaponPaymentOrder(sessionToken, weaponId), () => ({
    orderName: t("cashPurchaseOrderName", weaponName),
    extraParams: { kind: "weapon", weaponId },
  }));
}

// 스킨 뽑기 count개를 산다(1개 5,000원, 사용자 확정).
function openDrawPurchase(count) {
  const title = t("drawOrderName", count);
  openCashCheckout(title, "cashPurchaseTitle", () => createDrawPaymentOrder(sessionToken, count), () => ({
    orderName: title,
    extraParams: { kind: "draws", count: String(count) },
  }));
}

// 관리자가 만든 판매 상품을 현금으로 살 때 — 같은 현금 결제 창을 쓴다(제목 · 주문명만 다르다).
function openBundleChargeScreen(bundle) {
  openCashCheckout(bundle.name, "cashPurchaseTitle", () => createBundlePaymentOrder(sessionToken, bundle.bundleId), () => ({
    orderName: t("cashPurchaseOrderName", bundle.name),
    extraParams: { kind: "bundle", bundleId: bundle.bundleId },
  }));
}

onCashPayClose(() => {
  hideCashPayScreen();
  currentCashOrder = null;
});

onCashPayClick(async () => {
  if (!currentCashOrder) return;
  setCashPayBusy(true);
  try {
    // orderName/extraParams는 화면을 연 쪽이 미리 정해 둔다 — 같은 결제 화면을 현금 전용 무기 · 스킨 뽑기 ·
    // 판매 상품(묶음) · 패스가 함께 쓰기 때문이다.
    await requestChargePayment(currentCashOrder.widgets, {
      orderId: currentCashOrder.orderId,
      orderName: currentCashOrder.orderName,
      username: currentUsername,
      extraParams: currentCashOrder.extraParams,
    });
    // 성공하면 브라우저가 토스 결제창으로 이동한다 — 보통 여기 이후 코드는 실행되지 않는다.
  } catch (err) {
    setCashPayStatus(err.message);
    setCashPayBusy(false);
  }
});

const activeC4 = [];
const activeGrenades = [];
const activeLassos = []; // 스토퍼 올가미(아래 updateLassos)
const activeRockets = [];

// 지뢰(예전 C4)를 발 밑에 놓는다(사용자 확정 — "C4는 지뢰로 개편 ... 설치하면 상대가 밟으면 터져. 제한시간은 없어. 단,
// 개수를 3개", 0. 설계/5. 아이템/총기류/3. 3번 슬롯 (유틸리티).md "지뢰"). 개수는 무기 자신의 탄약(라운드당 3개)이 센다.
// 깔린 지뢰는 시간이 지나도 터지지 않고, 적이 밟을 때까지(또는 라운드가 끝날 때까지) 남는다.
let mineSeq = 0; // 내가 깐 지뢰의 번호 — 터졌다는 소식(c4_boom)을 다른 화면이 어느 지뢰인지 찾는 데 쓴다
function placeC4() {
  const skin = equippedSkin("c4");
  // 모델의 원점이 바닥이다 — 지금 서 있는 바닥(엄폐물 위일 수도 있다)에 놓는다.
  const at = camera.position.clone().setY(Math.max(0, player.feetY));
  // 설치할 때 보던 방향으로 눕혀 둔다 — 늘 같은 방향을 보고 있으면 "놓았다"는 느낌이 없다.
  const look = camera.getWorldDirection(_forward);
  const id = ++mineSeq;
  setC4(at, look.x, look.z, skin, false, { id });
  const sp = spatialFor(at);
  playC4Beep(0, sp.distance, sp.pan, skin); // 깔리는 순간 한 번 — 작동을 시작한다는 신호
  if (pvpMode) multiplayer.sendC4({ pos: at.toArray(), dir: [look.x, 0, look.z], skin, id });
}

// 지뢰 하나를 놓는다. remote면 다른 사람이 깐 것을 내 화면에 보여 줄 뿐이다 — 밟혔는지 판정하고 피해를 매기는 건 깐 쪽이고,
// 터지면 그쪽이 c4_boom으로 알려 온다(owner · id로 찾는다).
function setC4(position, faceX, faceZ, skin, remote = false, { id = 0, owner = null } = {}) {
  const mesh = buildC4WorldMesh(skin);
  mesh.position.copy(position);
  mesh.rotation.y = Math.atan2(faceX, faceZ);
  scene.add(mesh);
  activeC4.push({ mesh, armLeft: WEAPONS.c4.armTime, age: 0, light: mesh.userData.light, skin, remote, id, owner });
}

// 섬세한 치유(붕대 감기) 진행 상태 — { weapon, t, seconds, amount, nextWrap } 또는 null.
// 함수들은 아래 startBandage 쪽에 있지만, 선언은 여기 둔다: 첫 라운드 준비(respawnPlayer →
// clearThrowables → cancelBandage)가 모듈을 읽는 도중에 불려서, 더 아래 선언하면 "선언 전에
// 접근" 예외가 난다.
let bandage = null;

// 라운드가 끝나면 남은 폭탄/수류탄/로켓도 같이 치운다 — 안 그러면 다음 라운드 대기 중에 터진다.
function clearThrowables() {
  for (const bomb of activeC4) scene.remove(bomb.mesh);
  activeC4.length = 0;

  for (const g of activeGrenades) scene.remove(g.mesh);
  activeGrenades.length = 0;
  activeLassos.length = 0; // 뻗어 있던 올가미도(밧줄 토막은 아래 stopperFx.clear가 숨긴다)

  for (const r of activeRockets) {
    scene.remove(r.mesh);
    r.whoosh?.stop();
  }
  activeRockets.length = 0;
  explosionFx.clear(); // 남은 불덩이·연기·그을음도 라운드가 바뀌면 지운다
  killFx.clear();

  flameFx.clear(); // Esc 이탈 등으로 갑자기 멈춰도 불꽃이 안 남게 한다
  cancelBandage();
  paintFx.clear(); // 라운드가 바뀌면 페인트 자국도 지운다
  stopperFx.clear(); // 뻗어 있던 밧줄 · 다리에 감긴 밧줄도
  streakFx.clear();
  bubbleFx.clear();
  cannonballFx.clear();
}

// 깔린 지뢰 — 작동하기 전(armTime)에는 경고등이 빠르게, 작동한 뒤에는 느리게 숨 쉬듯 깜빡인다. 내가 깐 지뢰는 적의 발이
// 가까이 오면(triggerRadius, 높이도 비슷해야 한다 — 엄폐물 위아래로 지나가는 건 밟은 게 아니다) 그 자리에서 터진다.
const _mineFeet = new THREE.Vector3();
function updateC4(dt) {
  const def = WEAPONS.c4;
  for (let i = activeC4.length - 1; i >= 0; i--) {
    const mine = activeC4[i];
    mine.age += dt;
    mine.armLeft = Math.max(0, mine.armLeft - dt);
    mine.mesh.userData.idle?.(dt);
    if (mine.light) {
      const armed = mine.armLeft <= 0;
      const on = armed ? mine.age % 1.6 < 0.14 : Math.sin(mine.age * Math.PI * 2 * 6) > 0;
      mine.light.material.emissiveIntensity = on ? 2.6 : 0.2;
    }
    if (mine.remote || mine.armLeft > 0) continue;
    const stepped = opponents.some((enemy) => {
      if (!enemy.alive) return false;
      _mineFeet.copy(enemy.group.position);
      const dy = Math.abs(_mineFeet.y - mine.mesh.position.y);
      _mineFeet.y = mine.mesh.position.y;
      return dy <= 2.5 && _mineFeet.distanceTo(mine.mesh.position) <= def.triggerRadius;
    });
    if (stepped) {
      activeC4.splice(i, 1);
      noteWeaponUse("c4"); // 상대가 내 지뢰를 밟았다 — 지뢰의 무기 진행도는 이 횟수로 센다(사용자 요청 — "지뢰: 상대가 밟은 횟수")
      detonateC4(mine);
    }
  }
}

function detonateC4(bomb) {
  scene.remove(bomb.mesh);
  // 밟히는 순간의 "딸깍" — 터지는 소리와 겹쳐 들린다.
  const sp0 = spatialFor(bomb.mesh.position);
  playC4Beep(1, sp0.distance, sp0.pan, bomb.skin);
  if (bomb.skin === "voidBomb") {
    explosionFx.voidBlast(bomb.mesh.position, { size: 1.3 });
    playVoidBlast({ ...spatialFor(bomb.mesh.position), size: 1.45 });
  } else if (bomb.skin === "cyberBomb") {
    explosionFx.cyberBlast(bomb.mesh.position, { size: 1.3 });
    playCyberBlast({ ...spatialFor(bomb.mesh.position), size: 1.45 });
  } else if (bomb.skin === "pixelBomb") {
    explosionFx.pixelBlast(bomb.mesh.position, { size: 1.3 });
    playPixelBlast({ ...spatialFor(bomb.mesh.position), size: 1.45 });
  } else {
    explosionFx.explode(bomb.mesh.position, { size: 1.3 });
    playExplosion({ ...spatialFor(bomb.mesh.position), size: 1.45 });
  }
  shakeCamera(bomb.mesh.position, 1.3, WEAPONS.c4.explosionRadius);
  if (bomb.remote) return; // 다른 사람의 지뢰는 터지는 모습만 — 피해는 깐 쪽이 보낸다
  if (pvpMode) multiplayer.sendC4Boom({ id: bomb.id }); // 다른 화면에서도 같은 지뢰가 터지게
  const radius = WEAPONS.c4.explosionRadius;

  // 2v2/3v3(사용자 요청)에서는 폭발 반경 안의 적이 여러 명일 수 있어 전부 돈다 —
  // 1v1/연습 모드는 opponents가 원소 1개짜리 배열이라 예전과 똑같이 동작한다.
  for (const enemy of opponents) {
    if (enemy.alive && bomb.mesh.position.distanceTo(enemy.group.position) <= radius) {
      damageOpponent(enemy, "c4", WEAPONS.c4.explosionDamage, false);
      showHitMarker(WEAPONS.c4.explosionDamage, "body");
    }
  }
  if (player.alive && bomb.mesh.position.distanceTo(camera.position) <= radius) {
    damageLocalPlayer(WEAPONS.c4.explosionDamage);
  }
}

// ── 바늘(사용자 요청 — "바늘은 바닥, 벽, 오브젝트 위에 설치할수 있고, 설치한 시점으로 부터 2초뒤에 튀어나옴. 2초뒤에 사라졌다가 다시
// 나타남. 라운드가 끝나도 사라지지 않고, 개수는 100개 … 한번 설치한건 다시 돌려놓을수 없고, 설치한 사람 외의 다른 사람이 밟으면
// 3데미지가 들어간다. (아군도 들어감) 1번 설치하고, 기다리는 시간은 없다", 0. 설계/5. 아이템/총기류/3. 3번 슬롯 (유틸리티).md "바늘") ──
// 조준한 면에 바늘판을 붙인다(모양 · 오르내림은 needleTrap.js). **깐 사람의 화면이 판정한다**(지뢰와 같다) — 내 바늘이 솟아 있는 동안
// 닿은 사람(적 · 아군)에게 한 번 솟을 때 한 번씩 피해를 보낸다. 다른 사람 화면에는 needle로 알려 같은 자리에 같은 바늘이 오르내린다.
const MAX_REMOTE_NEEDLES = 600; // 다른 사람이 깐 바늘을 보여 주는 상한(다섯 명 × 100 + 여유)
const _needleUp = new THREE.Vector3(0, 1, 0);
const _needleQuat = new THREE.Quaternion();
const _needleSpinQuat = new THREE.Quaternion();
const _needleMid = new THREE.Vector3();
let needleGhost = null; // 설치할 자리 미리보기(반투명 판)
let needlePopBudget = 4; // 튀어나오는 소리를 한꺼번에 너무 많이 내지 않게(초당 6번까지 차오른다)
let needleNoticeAt = -Infinity;
let pendingNeedleAt = null; // handlePrimaryFire가 찾은 자리 — resolveAction이 바로 쓴다

// 지금 조준한 곳에 바늘을 붙일 수 있나 — 눈에서 placeRange 안의 첫 면(바닥 · 벽 · 엄폐물 같은 물체). 사람이 먼저 가리면 못 붙인다.
// { point, normal(면의 바깥 방향) } 또는 null.
function needleTarget() {
  raycaster.far = WEAPONS.needle.placeRange;
  raycaster.setFromCamera(_center, camera);
  const people = [...opponents, ...teammates].filter((p) => p.alive && p.hittables).flatMap((p) => p.hittables);
  const hit = raycaster.intersectObjects([...people, ...obstacles], false)[0];
  if (!hit || hit.object.userData.hitType || !hit.face) return null;
  const normal = hit.face.normal.clone().transformDirection(hit.object.matrixWorld).normalize();
  if (normal.dot(raycaster.ray.direction) > 0) normal.negate(); // 뒷면에 맞았으면 나를 보는 쪽으로
  return { point: hit.point.clone(), normal };
}

// 판을 면에 붙인다 — 판의 윗면(+Y)이 면의 바깥을 보고, 면 위에서는 번호마다 조금씩 돌려 놓는다(모두 같은 방향이면 찍어 낸 듯하다).
function orientNeedle(obj, point, normal, id) {
  _needleQuat.setFromUnitVectors(_needleUp, normal);
  _needleSpinQuat.setFromAxisAngle(_needleUp, (id * 0.77) % (Math.PI * 2));
  obj.quaternion.copy(_needleQuat).multiply(_needleSpinQuat);
  obj.position.copy(point).addScaledVector(normal, 0.01); // 면과 겹쳐 깜빡이지 않게 살짝 띄운다
}

// 바늘 하나를 놓는다. remote면 다른 사람이 깐 것을 보여 줄 뿐이다 — 찔렸는지는 깐 쪽이 판정해 hit로 보낸다.
function setNeedle(point, normal, { remote = false, id = 0, owner = null } = {}) {
  const trap = buildNeedleTrap(1);
  const n = normal.clone().normalize();
  orientNeedle(trap.group, point, n, id);
  trap.setRise(0);
  scene.add(trap.group);
  activeNeedles.push({ group: trap.group, setRise: trap.setRise, normal: n, age: 0, id, owner, remote, cycle: -1, hit: new Set() });
}

function placeNeedle(target) {
  const id = ++needleSeq;
  setNeedle(target.point, target.normal, { id });
  if (pvpMode) multiplayer.sendNeedle({ pos: target.point.toArray(), dir: target.normal.toArray(), id });
}

// 새 매치(판)가 시작되거나 맵이 바뀌면 — 라운드가 바뀔 때는 부르지 않는다(사용자 확정 — "라운드가 끝나도 사라지지 않고").
function clearNeedles() {
  for (const n of activeNeedles) scene.remove(n.group);
  activeNeedles.length = 0;
  needleSeq = 0;
}

// 몸이 바늘에 닿았나 — 바늘 한가운데(판에서 바늘 길이의 절반쯤 나온 점)가 그 사람 몸 높이 안에 있고, 몸 가운데에서 수평으로
// hitRadius 안이면 찔린다. 바닥 바늘은 밟으면, 벽 바늘은 벽에 붙어 지나가면 닿는다. 뛰어넘으면 닿지 않는다.
function needleTouches(who) {
  if (!who?.alive || !who.group || who.group.visible === false) return false;
  const feet = who.group.position;
  if (_needleMid.y < feet.y - 0.4 || _needleMid.y > feet.y + CHARACTER.height) return false;
  return Math.hypot(_needleMid.x - feet.x, _needleMid.z - feet.z) <= WEAPONS.needle.hitRadius;
}

function stabWithNeedle(n, who, enemy) {
  if (n.hit.has(who) || !needleTouches(who)) return;
  n.hit.add(who); // 이번에 솟은 동안에는 이 사람을 다시 찌르지 않는다
  playNeedleStab(spatialFor(who.group.position));
  const dmg = WEAPONS.needle.damage;
  if (enemy) {
    noteWeaponUse("needle"); // 상대가 내 바늘을 밟았다 — 바늘의 무기 진행도는 이 횟수로 센다(지뢰와 같은 "밟힘")
    damageOpponent(who, "needle", dmg, false, 0, { needleId: n.id });
    showHitMarker(dmg, "body");
  } else if (pvpMode && who.username) {
    // 아군도 찔린다(사용자 확정 — "아군도 들어감"). 내 통계 · 처치에는 넣지 않는다 — 피해만 보낸다.
    multiplayer.sendNeedleHit({ target: who.username, id: n.id });
  }
}

// 깔린 바늘 — 오르내리고, 내가 깐 바늘은 솟아 있는 동안 닿은 사람을 찌른다. 피해는 교전 중(라운드 진행 · 사격장)에만 준다 —
// 카운트다운에 스폰 자리에 깔린 바늘이 찌르지 않게(설계 결정). 오르내림은 라운드 사이에도 계속된다.
function updateNeedles(dt) {
  if (!activeNeedles.length) return;
  const def = WEAPONS.needle;
  const judging = (appState === "match" && roundManager.state === "active") || appState === "range";
  needlePopBudget = Math.min(4, needlePopBudget + dt * 6);
  for (const n of activeNeedles) {
    n.age += dt;
    const phase = needlePhase(n.age, def);
    n.setRise(needleRise(n.age, def));
    if (phase.up && phase.cycle !== n.cycle) {
      n.cycle = phase.cycle;
      n.hit.clear(); // 새로 솟았다 — 다시 찌를 수 있다
      const sp = spatialFor(n.group.position);
      if (sp.distance < 30 && needlePopBudget >= 1) { // 가까운 것만, 한꺼번에 많이 나지 않게
        needlePopBudget -= 1;
        playNeedlePop(sp);
      }
    }
    if (n.remote || !phase.up || !judging) continue;
    _needleMid.copy(n.group.position).addScaledVector(n.normal, NEEDLE_LENGTH * 0.45);
    for (const who of opponents) stabWithNeedle(n, who, true);
    for (const who of teammates) stabWithNeedle(n, who, false);
  }
}

// 바늘을 들고 있으면 붙일 자리에 반투명 판을 미리 보여 준다(붙일 면이 없으면 숨는다).
function updateNeedleGhost() {
  const weapon = player.activeWeapon;
  const target = weapon.def.surfacePlace && weapon.ammo > 0 && canPlayerAct() ? needleTarget() : null;
  if (!target) {
    if (needleGhost) needleGhost.visible = false;
    return;
  }
  if (!needleGhost) {
    needleGhost = buildNeedleGhost();
    scene.add(needleGhost);
  }
  orientNeedle(needleGhost, target.point, target.normal, needleSeq + 1);
  needleGhost.visible = true;
}

// 수류탄: 문서상 "맞추면 데미지"만 있고 폭발 반경 규정이 없어, 직격 판정만 한다 (C4처럼 범위
// 폭발이 아니다). 포물선으로 날아가다 상대에 닿거나, 바닥에 떨어지거나, 일정 시간이 지나면 사라진다.
// 수류탄 — 사용자 요청("때면은 던져지게. 그리고 맟춰지게. 바닥으로 사라지지 말고")으로
// 세 가지를 고쳤다(0. 설계/5. 아이템/총기류/3. 3번 슬롯 (유틸리티).md "던지기"):
//   1. 떼는 순간 던져진다(입력은 handleFireReleased, 여기는 실제로 날리는 쪽)
//   2. 적의 **몸 중심**을 기준으로 판정한다 — 예전엔 발밑 기준이라 거의 안 맞았다
//   3. 바닥·벽에 닿으면 **튕긴다** — 예전엔 그 자리에서 사라졌다. 신관(3초)에 터진다
// 그 뒤 "수류탄을 훨씬 더 멀리 던질 수 있고, 땅에 닿기 까지는 절대 터지지 않는다"(사용자 요청)로 — 중력을 줄여(def.gravityScale)
// 2.5배 멀리 날아가고, 땅(바닥 · 엄폐물 윗면)에 한 번이라도 닿기 전에는 신관이 다 돼도 터지지 않는다(g.landed). 공중에서 적에게
// 맞아도 터지지 않고 몸에 맞고 튕겨 떨어진다(updateGrenades).
const GRENADE_RADIUS = 0.5;

function throwGrenade() {
  const def = WEAPONS.grenade;
  const dir = new THREE.Vector3();
  camera.getWorldDirection(dir);
  // 눈 바로 앞에서 출발한다 — 카메라 위치에서 그대로 내보내면 자기 몸 안에서 생긴다.
  const start = camera.position.clone().addScaledVector(dir, 2);
  const velocity = dir.clone().multiplyScalar(def.throwSpeed);
  const skin = equippedSkin("grenade");
  launchGrenade(start, velocity, grenadeStyle(skin)); // 던진 뒤에 스킨을 바꿔도 이 폭탄은 그대로다
  if (pvpMode) multiplayer.sendGrenade({ pos: start.toArray(), vel: velocity.toArray(), skin });
}

// 폭탄 하나를 띄운다. remote면 상대가 던진 것을 내 화면에 보여 줄 뿐이다 — 피해는 던진 쪽이 계산한다
// (판정 권위 모델, 2. 개발/3. 서버 기술 선택.md). 같은 물리로 굴러가므로 터지는 자리도 거의 같다.
function grenadeStyle(skin) {
  if (THROWN_LOOK_SKINS.has(skin)) return skin; // 달빛 스킨 — 손에 든 폭탄 모양 그대로 날아간다(viewmodel.js의 thrownGrenadeLook)
  if (skin === "crystalGrenade") return "crystal"; // 크리스탈 수류탄 — 손에 든 정동 그대로 날아가 결정 가시 폭발로 터진다
  return skin === "waterBalloon" ? "water" : skin === "voidGrenade" ? "void" : skin === "energyGrenade" ? "energy" : skin === "pixelGrenade" ? "pixel" : null;
}
const THROWN_LOOK_SKINS = new Set(["moonRabbitGrenade", "moonGrenade"]);
// 폭탄 런처의 탄 — 기본은 심지에 불이 붙은 검은 폭탄, 픽셀 스킨은 네모난 도트 폭탄, 공허 스킨은 공허 수류탄과 같은 구슬이다.
let bombParts = null;
function buildBombMesh(style) {
  if (style === "void") return explosionFx.buildVoidGrenade(GRENADE_RADIUS);
  if (style === "arcade") return explosionFx.buildArcadeBomb();
  if (style === "crystal") return explosionFx.buildCrystalBomb(GRENADE_RADIUS);
  if (style === "plasma") return explosionFx.buildPlasmaBomb(GRENADE_RADIUS * 1.1); // 에너지 런처 — 플라스마 구슬
  bombParts ??= {
    ball: new THREE.SphereGeometry(GRENADE_RADIUS * 1.15, 18, 14),
    hoop: new THREE.TorusGeometry(GRENADE_RADIUS * 1.17, 0.05, 8, 26),
    cube: new THREE.BoxGeometry(1, 1, 1),
    iron: new THREE.MeshStandardMaterial({ color: 0x1b1d22, roughness: 0.42, metalness: 0.5 }),
    brass: new THREE.MeshStandardMaterial({ color: 0xd9a441, roughness: 0.3, metalness: 0.6 }),
    spark: new THREE.MeshBasicMaterial({ color: 0xffc04a }),
    navy: new THREE.MeshStandardMaterial({ color: 0x1b2138, roughness: 0.62 }),
    slate: new THREE.MeshStandardMaterial({ color: 0x6f8fd8, roughness: 0.62 }),
  };
  const p = bombParts;
  const group = new THREE.Group();
  const part = (geo, mat, x, y, z, sx = 1, sy = sx, sz = sx) => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    mesh.scale.set(sx, sy, sz);
    group.add(mesh);
    return mesh;
  };
  if (style === "pixel") {
    part(p.cube, p.navy, 0, 0, 0, 0.95);
    part(p.cube, p.slate, -0.26, 0.26, -0.26, 0.26);
    part(p.cube, p.slate, 0, 0.6, 0, 0.24);
    part(p.cube, p.spark, 0, 0.84, 0, 0.24);
  } else {
    part(p.ball, p.iron, 0, 0, 0);
    part(p.hoop, p.brass, 0, 0, 0);
    part(p.hoop, p.brass, 0, 0, 0, 0.72).position.y = 0.4;
    part(p.cube, p.brass, 0, 0.6, 0, 0.26, 0.14, 0.26);
    part(p.cube, p.spark, 0, 0.76, 0, 0.13);
  }
  return group;
}
const BOMB_TRAIL = {
  fire: { count: 2, speed: 3, spread: 1, colors: [0xffc04a, 0xff7a24], life: 0.34, size: 0.3, grav: 4 },
  void: { count: 2, speed: 3, spread: 1, colors: [0xc98bff, 0x7a3dff], life: 0.34, size: 0.3, grav: 0 },
  pixel: { count: 2, speed: 3, spread: 1, colors: [0xffd23c, 0xff4fa3], life: 0.34, size: 0.3, grav: 4 },
  crystal: { count: 2, speed: 3, spread: 1, colors: [0xbff4ff, 0xc98bff, 0xffffff], life: 0.36, size: 0.3, grav: 6 },
  plasma: { count: 3, speed: 4, spread: 1, colors: [0x55efff, 0xffffff, 0x9ff5ff], life: 0.3, size: 0.32, grav: 0 }, // 에너지 런처 — 전기 불티
};
function bombStyle(skin) {
  return skin === "voidBombLauncher" ? "void" : skin === "pixelLauncher" ? "pixel" : skin === "pixelBombLauncher" ? "arcade" : skin === "crystalBombLauncher" ? "crystal" : skin === "energyLauncher" ? "plasma" : null;
}
function launchBomb(position, velocity, style, remote = false) {
  const mesh = buildBombMesh(style);
  mesh.position.copy(position);
  scene.add(mesh);
  activeGrenades.push({
    mesh,
    velocity,
    fuse: WEAPONS.bombLauncher.fuseTime,
    spin: new THREE.Vector3(Math.random() * 6 - 3, Math.random() * 6 - 3, Math.random() * 6 - 3),
    style,
    remote,
    bomb: true,
    direct: new Set(), // 직격으로 이미 맞은 적 — 폭발 피해를 또 받지 않는다
  });
}
// 폭탄은 수류탄과 같이 튕기며 날아가지만(updateGrenades) 사람에게 닿으면 바로 터진다. 판정은 로켓과 같다 — 이번 프레임에
// 지나온 구간(_segA → _segB)이 몸통 축에 닿았나 보고, 머리 높이면 얼굴 직격이다. 상대가 쏜 폭탄은 내 몸에 닿아도 터지는
// 것으로 그린다 — 피해는 쏜 쪽이 계산하므로 내 화면의 폭발이 늦지 않게 하는 것뿐이다.
function bombHitsBody(feet) {
  _headTop.copy(feet).setY(feet.y + CHARACTER.height);
  const c = segmentClosest(_segA, _segB, feet, _headTop);
  return c.distSq <= ROCKET_HIT_RADIUS * ROCKET_HIT_RADIUS ? c : null;
}
function checkBombContact(g) {
  const def = WEAPONS.bombLauncher;
  for (const enemy of opponents) {
    if (!enemy.alive) continue;
    const c = bombHitsBody(_feet.copy(enemy.group.position));
    if (!c) continue;
    g.fuse = 0;
    if (g.remote) return;
    g.direct.add(enemy);
    const isHead = c.t * CHARACTER.height > CHARACTER.eyeHeight - 0.9;
    const dmg = isHead ? def.headDamage : def.bodyDamage;
    applyDamage({ def }, { hitType: isHead ? "head" : "body", enemy }, { body: dmg, head: dmg }, g.velocity.clone().normalize());
    return;
  }
  if (g.remote && player.alive && bombHitsBody(_feet.copy(camera.position).setY(camera.position.y - CHARACTER.eyeHeight))) g.fuse = 0;
}
function explodeBomb(g) {
  const def = WEAPONS.bombLauncher;
  const at = g.mesh.position;
  const scorch = at.y < 1.2;
  if (g.remote) rocketBlast(at, def, _worldUp, scorch, g.style);
  else explodeRocket(at, def, g.direct, _worldUp, scorch, g.style);
}
function fireBomb() {
  const def = WEAPONS.bombLauncher;
  const skin = equippedSkin("bombLauncher");
  const look = new THREE.Vector3();
  camera.getWorldDirection(look);
  // 벽에 바짝 붙어 쏘면 포구가 벽 속이다 — 눈과 포구 사이에 벽(또는 바닥)이 있으면 그 앞에서 출발시킨다(fireRocket과 같은 이유).
  let room = 2.2;
  _rocketRay.set(camera.position, look);
  for (const box of rocketBlockers()) {
    if (box.containsPoint(camera.position)) continue;
    if (_rocketRay.intersectBox(box, _rocketHit)) room = Math.min(room, _rocketHit.distanceTo(camera.position));
  }
  if (look.y < -0.01) room = Math.min(room, camera.position.y / -look.y);
  const start = camera.position.clone().addScaledVector(look, Math.max(0.2, room - 0.7));
  const velocity = look.clone().multiplyScalar(def.launchSpeed);
  velocity.y += def.launchLift;
  launchBomb(start, velocity, bombStyle(skin));
  if (player.cheats.aim) activeGrenades[activeGrenades.length - 1].cheat = true; // 개발자 치트 에임 — 적을 따라가고 벽을 지난다
  powderShot(skin, def);
  if (pvpMode) multiplayer.sendBomb({ pos: start.toArray(), vel: velocity.toArray(), skin });
}
const ENERGY_TRAIL = { count: 3, speed: 5, spread: 1, colors: [0x55efff, 0xffffff], life: 0.28, size: 0.3, grav: 0 };
function buildGrenadeMesh(style) {
  if (style === "water") return explosionFx.buildWaterBalloon(GRENADE_RADIUS);
  if (style === "void") return explosionFx.buildVoidGrenade(GRENADE_RADIUS);
  if (style === "energy") return explosionFx.buildEnergyGrenade(GRENADE_RADIUS);
  if (style === "pixel") return pixelGrenadeMesh();
  if (style === "crystal") {
    const look = thrownGrenadeLook("crystalGrenade", GRENADE_RADIUS);
    if (look) return look;
  }
  if (THROWN_LOOK_SKINS.has(style)) {
    const look = thrownGrenadeLook(style, GRENADE_RADIUS);
    if (look) return look;
  }
  return new THREE.Mesh(
    new THREE.SphereGeometry(GRENADE_RADIUS, 12, 10),
    new THREE.MeshStandardMaterial({ color: 0x4a5a2a, roughness: 0.75 }),
  );
}
// 픽셀 수류탄 — 국방색 도트 칸으로 쌓은 작은 공. 위에 회색 신관과 노란 핀이 얹혀 있다.
let pixelGrenadeParts = null;
function pixelGrenadeMesh() {
  pixelGrenadeParts ??= {
    cube: new THREE.BoxGeometry(1, 1, 1),
    dark: new THREE.MeshStandardMaterial({ color: 0x3c6b2c, roughness: 0.6 }),
    light: new THREE.MeshStandardMaterial({ color: 0x6fa046, roughness: 0.6 }),
    metal: new THREE.MeshStandardMaterial({ color: 0xb4bdd0, roughness: 0.5, metalness: 0.1 }),
    pin: new THREE.MeshStandardMaterial({ color: 0xffd23c, roughness: 0.5 }),
  };
  const p = pixelGrenadeParts;
  const group = new THREE.Group();
  const s = GRENADE_RADIUS * 0.56;
  const cell = (mat, x, y, z, k = 1) => {
    const mesh = new THREE.Mesh(p.cube, mat);
    mesh.position.set(x * s, y * s, z * s);
    mesh.scale.setScalar(s * k);
    group.add(mesh);
  };
  for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) for (let z = -1; z <= 1; z++) {
    if (Math.abs(x) + Math.abs(y) + Math.abs(z) > 2) continue;
    cell(y === 0 ? p.light : p.dark, x, y, z);
  }
  cell(p.metal, 0, 1.6, 0, 0.7);
  cell(p.pin, 0.7, 1.7, 0, 0.35);
  return group;
}
function launchGrenade(position, velocity, style, remote = false) {
  const mesh = buildGrenadeMesh(style);
  mesh.position.copy(position);
  scene.add(mesh);
  activeGrenades.push({
    mesh,
    velocity,
    fuse: WEAPONS.grenade.fuseTime ?? 3,
    spin: new THREE.Vector3(Math.random() * 6 - 3, Math.random() * 6 - 3, Math.random() * 6 - 3),
    style,
    remote,
  });
}

// 적의 **몸 중심** — 발밑(group.position)이 아니라 거기서 눈높이의 절반만큼 올린 지점이다.
// 예전에는 발밑을 기준으로 재서, 수류탄이 가슴을 정통으로 지나가도 거리가 3을 넘어
// 판정이 거의 안 걸렸다(사용자 지적 — "그리고 맟춰지게").
const _bodyCenter = new THREE.Vector3();
function enemyBodyCenter(enemy) {
  return _bodyCenter.copy(enemy.group.position).setY(enemy.group.position.y + CHARACTER.eyeHeight * 0.5);
}

// 수류탄이 터진다 — 반경 안의 적 전원에게 피해를 준다(자기 자신은 전역 규칙상 안 맞는다).
function explodeGrenade(position, style = null, remote = false) {
  const def = WEAPONS.grenade;
  // 예전엔 수류탄이 터져도 **보이는 것도 들리는 것도 없었다** — 피해만 들어갔다.
  if (style === "water") {
    explosionFx.splash(position, { size: 0.8 });
    playWaterSplash(spatialFor(position));
  } else if (style === "void") {
    explosionFx.voidBlast(position, { size: 0.8, scorch: position.y < 1.2 });
    playVoidBlast({ ...spatialFor(position), size: 0.9 });
    shakeCamera(position, 0.8, def.explosionRadius ?? 9);
  } else if (style === "energy") {
    explosionFx.energyBlast(position, { size: 0.8, scorch: position.y < 1.2 });
    playEnergyBlast({ ...spatialFor(position), size: 0.9 });
    shakeCamera(position, 0.8, def.explosionRadius ?? 9);
  } else if (style === "pixel") {
    explosionFx.pixelBlast(position, { size: 0.8, scorch: position.y < 1.2 });
    playPixelBlast({ ...spatialFor(position), size: 0.9 });
    shakeCamera(position, 0.8, def.explosionRadius ?? 9);
  } else if (style === "crystal") { // 크리스탈 수류탄 — 원석이 터지며 결정 꽃이 피고 땅에서 결정 가시가 두 겹 물결로 솟았다 부서진다
    explosionFx.geodeBlast(position, { size: 0.85, scorch: position.y < 1.2 });
    playGeodeBlast({ ...spatialFor(position), size: 1.0 });
    shakeCamera(position, 0.8, def.explosionRadius ?? 9);
  } else {
    explosionFx.explode(position, { size: 0.8, scorch: position.y < 1.2 });
    playExplosion({ ...spatialFor(position), size: 0.9 });
    shakeCamera(position, 0.8, def.explosionRadius ?? 9);
  }
  if (remote) return;
  const radius = def.explosionRadius ?? 9;
  let hitAny = false;
  for (const enemy of opponents) {
    if (!enemy.alive) continue;
    if (position.distanceTo(enemyBodyCenter(enemy)) > radius) continue;
    damageOpponent(enemy, "grenade", def.damage, false);
    noteWeaponUse("grenade"); // 상대를 맞혔다 — 수류탄의 무기 진행도는 맞힌 횟수로 센다(사용자 요청 — "수류탄은 맞춘 횟수")
    hitAny = true;
  }
  if (hitAny) showHitMarker(def.damage, "body");
}

// 스토퍼(올가미 밧줄, config.js의 stopper) — 한쪽 끝을 손에 쥔 채 올가미를 던진다(사용자 확정 — "밧줄을 잡아서 던지는 거야",
// "묶이는 범위: 12 -> 20, 던져지는 최대 범위: 15 -> 30", "중간에 걸리면 거기서 즉시 묶인다"). 올가미는 조준 방향으로 ropeSpeed로 뻗어
// 나가 눈에서 range(30)까지 닿는다. 그중 bindRange(20) 안에서 상대 몸에 걸리면(ropeHits) 그 자리에서 즉시 그 상대의 다리를 감고(damageOpponent의
// root — 피해 0) 밧줄이 잠깐 팽팽히 당겨졌다가 거둬들여진다. 끝까지 뻗었거나 벽 · 바닥에 걸리면
// 빈 올가미를 손으로 거둬들인다. 다른 사람 화면에는 수류탄 중계(skin "stopper" · pos = 쥔 손 · vel = 방향 × 길이)를 타고 같은 올가미가
// 뻗는다 — 판정은 던진 쪽 화면만 하고, 남의 화면에서는 보여 주기만 한다(날 맞혔으면 묶이는 건 던진 쪽이 보낸 hit로).
const LASSO_LOOP = 1.0; // 올가미 고리 반지름(보이는 것) — 걸리는 넓이(config.js의 loopReach)와 맞춘다
const LASSO_HOLD = 0.3; // 걸린 뒤 밧줄이 팽팽히 당겨져 있는 시간
const LASSO_BACK = 0.22; // 거둬들이는 시간
const _lassoHand = new THREE.Vector3();
const _lassoTip = new THREE.Vector3();
const _lassoFeet = new THREE.Vector3();

// 밧줄을 쥔 내 손 — 1인칭 손 모델(viewmodel.js의 makeLasso)은 따로 그려지므로, 세상 쪽 밧줄은 **화면에서 그 손이 보이는 자리**
// (던지며 앞으로 뻗은 손 — 화면 오른쪽 아래, 정규화 좌표 0.32 · -0.42)를 지나는 시선 위, 눈에서 1.6 앞에서 시작한다.
function lassoHandWorld(out) {
  out.set(0.32, -0.42, 1).unproject(camera).sub(camera.position).normalize();
  return out.multiplyScalar(1.6).add(camera.position);
}
// 올가미 끝이 그 사람 몸(발끝 ~ 머리 높이의 세로 막대)에서 몸통 굵기(CHARACTER.radius의 0.6 — 실제 히트박스) + loopReach 안인가.
function ropeHits(at, feet) {
  const top = feet.y + CHARACTER.eyeHeight + 0.6;
  const dy = at.y < feet.y ? feet.y - at.y : at.y > top ? at.y - top : 0;
  return Math.hypot(at.x - feet.x, at.z - feet.z, dy) <= CHARACTER.radius * 0.6 + WEAPONS.stopper.loopReach;
}
// 내가 던진 올가미는 **던지는 순간 총처럼 판정한다**("너무 안 묶이는데" — 사용자 지적): 날아가는 동안 판정하면 0.2초 사이에 상대가
// 옆으로 5 넘게 움직여(이동 속도 28) 거의 안 걸렸다. 조준선을 따라 막히는 곳 · 걸리는 사람을 미리 찾아 두고(lassoTrace), 밧줄은 그
// 자리까지 뻗어 가 닿는 순간 묶는다(updateLassos). 보이는 것만 날아간다.
function lassoTrace(origin, dir) {
  const def = WEAPONS.stopper;
  const tip = new THREE.Vector3();
  for (let d = 1.2 + LASSO_STEP; d < def.range + LASSO_STEP; d += LASSO_STEP) {
    const at = Math.min(d, def.range);
    tip.copy(origin).addScaledVector(dir, at);
    if (tip.y <= 0.15 || colliders.some((box) => box.containsPoint(tip))) return { stopAt: at, target: null };
    if (at <= def.bindRange) {
      const enemy = opponents.find((e) => e.alive && ropeHits(tip, e.group.position));
      if (enemy) return { stopAt: at, target: enemy, offset: tip.clone().sub(enemy.group.position) };
    }
  }
  return { stopAt: def.range, target: null };
}
// 스토퍼 스킨(공허 · 드래곤)은 밧줄 · 올가미 · 감기는 모습이 다르다(src/stopperFx.js의 look). 다른 화면에는 수류탄 중계의 skin 칸에
// "stopper:스킨 id"로 실어 보낸다(서버는 skin을 32자까지 그대로 넘긴다). 받는 쪽은 스토퍼 스킨 id가 아니면 무시한다.
const STOPPER_LOOKS = new Set(SKINS.filter((s) => s.weaponId === "stopper").map((s) => s.id));
function stopperLookOf(relaySkin) {
  const look = typeof relaySkin === "string" && relaySkin.startsWith("stopper:") ? relaySkin.slice(8) : null;
  return STOPPER_LOOKS.has(look) ? look : null;
}
function throwStopper() {
  const def = WEAPONS.stopper;
  const dir = new THREE.Vector3();
  camera.getWorldDirection(dir);
  const origin = camera.position.clone();
  const { stopAt, target, offset } = lassoTrace(origin, dir);
  const look = equippedSkin("stopper");
  activeLassos.push({ origin, dir, dist: 1.2, range: def.range, stopAt, catchTarget: target, catchOffset: offset, phase: "out", t: 0, remote: false, look });
  if (pvpMode) {
    multiplayer.sendGrenade({
      pos: lassoHandWorld(new THREE.Vector3()).toArray(), vel: dir.clone().multiplyScalar(def.range).toArray(),
      skin: look ? `stopper:${look}` : "stopper",
    });
  }
}
// 남이 던진 올가미 — pos(그 사람 손)에서 vel 방향으로 |vel|(최대 range)만큼.
function startRemoteLasso(msg) {
  const hand = new THREE.Vector3(...msg.pos);
  const dir = new THREE.Vector3(...msg.vel);
  const range = Math.min(dir.length(), WEAPONS.stopper.range);
  if (!(range > 0.5)) return;
  dir.normalize();
  activeLassos.push({ origin: hand, hand, dir, dist: 0, range, phase: "out", t: 0, remote: true, from: msg.from, look: stopperLookOf(msg.skin) });
}
function lassoCatch(l, target, legs) {
  l.phase = "hold";
  l.t = 0;
  l.target = target;
  l.legs = legs;
}
function lassoRetract(l, from) {
  l.phase = "back";
  l.t = 0;
  l.backFrom = from.clone();
}
// 남이 던진 올가미 끝이 tip에 왔다 — 바닥 · 벽에 막혔거나 누가 걸렸으면 그에 맞게 넘기고 true. canBind가 아니면(묶이는 범위 너머)
// 막힘만 본다. 내 올가미는 던질 때 lassoTrace로 미리 정한다.
const LASSO_STEP = 0.5;
function lassoStep(l, tip, canBind) {
  const def = WEAPONS.stopper;
  if (tip.y <= 0.15 || colliders.some((box) => box.containsPoint(tip))) {
    lassoRetract(l, tip); // 바닥 · 벽에 걸렸다 — 빈 올가미를 거둬들인다
    return true;
  }
  if (!canBind) return false; // 묶이는 범위(20) 너머 끝자락은 뻗어 보이기만 한다
  if (player.alive && ropeHits(tip, _lassoFeet.copy(camera.position).setY(camera.position.y - CHARACTER.eyeHeight))) {
    lassoCatch(l, null, _lassoFeet.clone().setY(_lassoFeet.y + 1.2)); // 내가 걸렸다 — 묶이는 건 던진 쪽이 보낸 hit로
    return true;
  }
  const thrower = findRemoteByUsername(l.from);
  const other = [...opponents, ...teammates].find((o) => o !== thrower && o.alive && o.group && ropeHits(tip, o.group.position));
  if (!other) return false;
  stopperFx.bind(other, def.rootSeconds, l.look);
  playStopperBind(false, spatialFor(other.group.position), l.look);
  lassoCatch(l, other, null);
  return true;
}
function updateLassos(dt) {
  const def = WEAPONS.stopper;
  stopperFx.beginRopes();
  for (let i = activeLassos.length - 1; i >= 0; i--) {
    const l = activeLassos[i];
    l.t += dt;
    const hand = l.remote ? l.hand : lassoHandWorld(_lassoHand);
    if (l.phase === "out" && !l.remote) {
      // 내 올가미 — 던질 때 정해 둔 자리(stopAt)까지 뻗고, 닿는 순간 걸린 사람을 묶는다(없으면 거둬들인다).
      l.dist = Math.min(l.stopAt, l.dist + def.ropeSpeed * dt);
      const tip = _lassoTip.copy(l.origin).addScaledVector(l.dir, l.dist);
      // 걸릴 사람이 정해졌으면 그 사람이 지금 있는 자리로 향한다 — 날아가는 0.1초 남짓 사이에 움직여도 밧줄이 허공에 닿지 않게.
      if (l.catchTarget) tip.copy(l.catchTarget.group.position).add(l.catchOffset).sub(l.origin).multiplyScalar(l.dist / l.stopAt).add(l.origin);
      if (l.dist >= l.stopAt) {
        if (l.catchTarget?.alive) {
          damageOpponent(l.catchTarget, "stopper", 0, false, def.rootSeconds); // 피해 없이 묶기만 — 감기는 모습 · 소리도 거기서
          noteWeaponUse("stopper"); // 상대를 묶었다 — 스토퍼의 무기 진행도는 이 횟수로 센다(사용자 요청 — "스토퍼: 상대를 묶은 횟수")
          lassoCatch(l, l.catchTarget, null);
        } else {
          lassoRetract(l, tip); // 끝까지 뻗었거나 벽 · 바닥에 막혔다 — 빈 올가미를 거둬들인다
        }
      } else {
        stopperFx.line(hand, tip, { sag: 0.12, wave: 0.1, loop: LASSO_LOOP, spin: l.t * 10, taper: true, look: l.look });
      }
    }
    if (l.phase === "out" && l.remote) {
      // 남의 올가미(보여 주기만) — 이번 프레임에 지나온 구간 전체를 LASSO_STEP 간격으로 훑는다. 끝점만 보면 프레임이 떨어졌을 때
      // 올가미가 몸을 건너뛴다. 처음 막히거나 걸린 자리에서 멈춘다.
      const from = l.dist;
      const to = Math.min(l.range, l.dist + def.ropeSpeed * dt);
      const tip = _lassoTip;
      for (let d = Math.min(to, from + LASSO_STEP); ; d = Math.min(to, d + LASSO_STEP)) {
        l.dist = d;
        tip.copy(l.origin).addScaledVector(l.dir, d);
        if (lassoStep(l, tip, d <= def.bindRange)) break; // 막혔거나 걸렸다
        if (d >= to) break;
      }
      if (l.phase === "out" && l.dist >= l.range) lassoRetract(l, tip); // 밧줄 길이 끝 — 빈 올가미를 거둬들인다
      if (l.phase === "out") stopperFx.line(hand, tip, { sag: 0.12, wave: 0.1, loop: LASSO_LOOP, spin: l.t * 10, look: l.look });
    }
    if (l.phase === "hold") {
      // 팽팽히 당긴다 — 손에서 상대 다리(정강이 높이)까지 곧게, 살짝 떨린다.
      const legs = l.target ? _lassoTip.copy(l.target.group.position).setY(l.target.group.position.y + 1.2) : _lassoTip.copy(l.legs);
      if (l.t >= LASSO_HOLD || (l.target && !l.target.alive)) lassoRetract(l, legs);
      else stopperFx.line(hand, legs, { sag: 0.02, wave: 0.04 * (1 - l.t / LASSO_HOLD), taper: !l.remote, look: l.look });
    }
    if (l.phase === "back") {
      const k = Math.min(1, l.t / LASSO_BACK);
      const tip = _lassoTip.copy(l.backFrom).lerp(hand, k * k);
      if (k >= 1) {
        activeLassos.splice(i, 1);
        continue;
      }
      stopperFx.line(hand, tip, { sag: 0.5 * (1 - k) + 0.05, loop: l.target || l.legs ? 0 : LASSO_LOOP * (1 - k * 0.5), spin: l.t * 6, taper: !l.remote, look: l.look });
    }
  }
  stopperFx.endRopes();
}

// 이번 프레임에 지나온 구간(from → 지금 자리)이 벽 · 엄폐물에 걸렸나 — 걸렸으면 처음 닿은 면 바로 앞에 세우고 그 축의 속도를
// 뒤집는다(튕김). 폭탄 런처의 탄은 초속 100이라 한 프레임에 1.7유닛 넘게 움직여서, 움직인 뒤의 점만 보면 얇은 벽을 건너뛰거나
// 벽 깊숙이 박힌 채 반대쪽으로 밀려 나갔다(사용자 지적 — "폭탄 런처를 벽쪽에다 쐈을때 들어가는 버그"). 상자를 탄 반지름만큼
// 키워 두고 구간을 광선으로 쏴 보는 것이라, 탄이 벽에 닿는 순간을 놓치지 않는다. 윗면에 닿았으면 "top"을 돌려준다.
const _sweepRay = new THREE.Ray();
const _sweepDir = new THREE.Vector3();
const _sweepHit = new THREE.Vector3();
const _sweepBest = new THREE.Vector3();
const _sweepBox = new THREE.Box3();
function sweepGrenade(g, from, bounce) {
  const to = g.mesh.position;
  _sweepDir.subVectors(to, from);
  const dist = _sweepDir.length();
  if (dist < 1e-6) return null;
  _sweepDir.divideScalar(dist);
  _sweepRay.set(from, _sweepDir);
  let best = Infinity;
  let bestBox = null;
  for (const box of colliders) {
    _sweepBox.copy(box).expandByScalar(GRENADE_RADIUS);
    if (_sweepBox.containsPoint(from)) continue; // 이미 안에서 출발했다 — 아래 밀어내기가 맡는다
    if (!_sweepRay.intersectBox(_sweepBox, _sweepHit)) continue;
    const d = _sweepHit.distanceTo(from);
    if (d <= dist && d < best) {
      best = d;
      bestBox = box;
      _sweepBest.copy(_sweepHit);
    }
  }
  if (!bestBox) return null;
  // 닿은 면 — 키운 상자의 여섯 면 가운데 닿은 점에서 가장 가까운 면.
  _sweepBox.copy(bestBox).expandByScalar(GRENADE_RADIUS);
  let axis = "x";
  let sign = -1;
  let gap = Infinity;
  for (const a of ["x", "y", "z"]) {
    const dMin = Math.abs(_sweepBest[a] - _sweepBox.min[a]);
    const dMax = Math.abs(_sweepBest[a] - _sweepBox.max[a]);
    if (dMin < gap) { gap = dMin; axis = a; sign = -1; }
    if (dMax < gap) { gap = dMax; axis = a; sign = 1; }
  }
  to.copy(_sweepBest);
  to[axis] += sign * 0.01; // 면에서 살짝 떼어 둔다 — 다음 프레임에 "안에서 출발"로 잡히지 않게
  g.velocity[axis] = -g.velocity[axis] * bounce;
  return axis === "y" && sign > 0 ? "top" : "side";
}

// ── 개발자 치트(사용자 요청 — "개발자 계정은 관리자 페이지에서 치트 활성화하면, 플라이, 에임, 벽뚫 쓸수 있게. (단, 안티치트에는
// 안걸림)") ────────────────────────────────────────────────────────────────────────
// 켜고 끄는 곳은 관리자 페이지("시험 도구" → 개발자 치트)이고, 값은 관리자 프로필의 adminCheats다(관리자 계정이 아니면 늘 꺼짐).
// 플라이 · 벽뚫은 player.js가, 에임은 아래 cheatAim이 맡는다. 서버의 안티치트는 치트를 켠 동안 이 계정을 검사하지 않는다
// (3. 서버/anticheat.py의 set_cheat_exempt).
const NO_CHEATS = Object.freeze({ fly: false, aim: false, noclip: false, speed: false, speedMult: 1 });
const CHEAT_AIM_CONE = Math.cos((70 * Math.PI) / 180); // 지금 보는 쪽에서 70° 안의 적만 노린다(뒤돌아 휙 돌지 않게)
const _aimHead = new THREE.Vector3();
const _aimBest = new THREE.Vector3();
const _aimDir = new THREE.Vector3();
const _aimLook = new THREE.Vector3();
const _aimRay = new THREE.Ray();
const _aimHit = new THREE.Vector3();
const _aimMatrix = new THREE.Matrix4();
const _aimQuat = new THREE.Quaternion();
let cheatBadgeEl = null;
function syncCheats() {
  const cheats = profile?.isAdmin ? profile.adminCheats : NO_CHEATS;
  player.cheats = cheats;
  // 켜져 있는 동안 화면 왼쪽 위에 작게 표시한다 — 켜 둔 걸 잊고 정상 플레이로 착각하지 않게.
  const on = [cheats.fly && "FLY", cheats.aim && "AIM", cheats.noclip && "NOCLIP", cheats.speed && `SPEED ×${cheats.speedMult}`].filter(Boolean);
  if (!cheatBadgeEl && on.length) {
    cheatBadgeEl = document.createElement("div");
    cheatBadgeEl.style.cssText = "position:fixed;left:12px;top:12px;z-index:60;padding:3px 9px;border-radius:6px;font:800 11px/1.4 sans-serif;" +
      "letter-spacing:.08em;color:#9fe3ff;background:rgba(10,30,50,.72);border:1px solid rgba(90,190,255,.55);pointer-events:none";
    document.body.append(cheatBadgeEl);
  }
  if (cheatBadgeEl) {
    cheatBadgeEl.textContent = `DEV CHEATS · ${on.join(" · ")}`;
    cheatBadgeEl.hidden = on.length === 0;
  }
}
// 에임의 "아무 데서 쏴도 맞게"(사용자 요청 — "에임핵은 아무데서 쏴도 맞게") — 어느 쪽을 보든, 벽 너머든, 사거리 밖이든
// 쏘는 순간 **가장 가까운 살아 있는 적**에게 맞는다. 총 · 활 · 스프레이는 머리, 근접 무기는 몸통(칼은 뒤치기), 화염방사기는
// 몸통이다. 로켓 · 폭탄은 그 적을 따라 날아가며 벽 · 바닥에 막히지 않는다(steerToCheatTarget). 수류탄 · 올가미는 그대로다.
const _cheatSteer = new THREE.Vector3();
const _rocketForward = new THREE.Vector3(0, 0, -1);
const _cheatTo = new THREE.Vector3();
function cheatTarget(from) {
  let best = null;
  let bestD = Infinity;
  for (const enemy of opponents) {
    if (!enemy.alive) continue;
    const d = enemy.group.position.distanceToSquared(from);
    if (d < bestD) {
      bestD = d;
      best = enemy;
    }
  }
  return best;
}
function cheatHit(def) {
  const enemy = cheatTarget(camera.position);
  if (!enemy) return null;
  const hitType = def.melee ? (def.backstabDamage ? "backstab" : "body") : def.flameRadius ? "body" : "head";
  return { hitType, enemy, distance: enemy.group.position.distanceTo(camera.position) };
}
// 날아가는 탄의 방향(dir, 단위 벡터)을 가장 가까운 적의 몸 가운데 쪽으로 바로 돌린다. mesh가 있으면 앞(-Z)을 그쪽으로 세운다.
function steerToCheatTarget(pos, dir, mesh) {
  const enemy = cheatTarget(pos);
  if (!enemy) return;
  _cheatTo.copy(enemy.group.position);
  _cheatTo.y += CHARACTER.height * 0.6;
  _cheatTo.sub(pos);
  if (_cheatTo.lengthSq() < 1e-6) return;
  dir.copy(_cheatTo.normalize());
  if (mesh) mesh.quaternion.setFromUnitVectors(_rocketForward, dir);
}

// 에임 — 앞쪽 70° 안에서 벽에 가리지 않은 적 가운데 지금 보는 쪽과 가장 가까운 적의 머리로 조준을 바로 붙인다.
function cheatAim() {
  camera.getWorldDirection(_aimLook);
  let bestDot = CHEAT_AIM_CONE;
  let found = false;
  for (const enemy of opponents) {
    if (!enemy.alive) continue;
    _aimHead.copy(enemy.group.position);
    _aimHead.y += CHARACTER.eyeHeight - 0.15;
    _aimDir.subVectors(_aimHead, camera.position);
    const dist = _aimDir.length();
    if (dist < 0.5) continue;
    _aimDir.divideScalar(dist);
    const d = _aimDir.dot(_aimLook);
    if (d < bestDot) continue;
    _aimRay.set(camera.position, _aimDir);
    let blocked = false;
    for (const box of colliders) {
      if (box.containsPoint(camera.position)) continue; // 벽뚫로 벽 안에 들어가 있을 때 — 그 벽은 보지 않는다
      if (_aimRay.intersectBox(box, _aimHit) && _aimHit.distanceTo(camera.position) < dist - 0.3) {
        blocked = true;
        break;
      }
    }
    if (blocked) continue;
    bestDot = d;
    found = true;
    _aimBest.copy(_aimHead);
  }
  if (!found) return;
  _aimMatrix.lookAt(camera.position, _aimBest, camera.up);
  _aimQuat.setFromRotationMatrix(_aimMatrix);
  camera.quaternion.copy(_aimQuat); // 바로 붙인다 — 이번 프레임에 나가는 발이 머리로 간다
}

const _bodyNormal = new THREE.Vector3();
function updateGrenades(dt) {
  const def = WEAPONS.grenade;
  const bounce = def.bounce ?? 0.45;
  const grenadeFall = CHARACTER.gravity * (def.gravityScale ?? 0.5); // 폭탄 런처의 탄은 예전 그대로 0.5배
  for (let i = activeGrenades.length - 1; i >= 0; i--) {
    const g = activeGrenades[i];
    if (g.cheat) {
      // 개발자 치트 에임으로 쏜 폭탄 — 중력 없이 가장 가까운 적의 몸 가운데로 곧장 날아가고 벽에 막히지 않는다.
      const speed = Math.max(40, g.velocity.length());
      _cheatSteer.copy(g.velocity).normalize();
      steerToCheatTarget(g.mesh.position, _cheatSteer, null);
      g.velocity.copy(_cheatSteer).multiplyScalar(speed);
    } else {
      g.velocity.y -= (g.bomb ? CHARACTER.gravity * 0.5 : grenadeFall) * dt;
    }
    _segA.copy(g.mesh.position);
    g.mesh.position.addScaledVector(g.velocity, dt);
    g.fuse -= dt;
    // 벽을 먼저 본다 — 벽 너머의 사람을 직격하거나 벽을 뚫고 지나가지 않게.
    const wall = g.cheat ? null : sweepGrenade(g, _segA, bounce);
    if (wall === "top") g.landed = true; // 엄폐물 윗면도 땅이다 — 옆면에는 튕긴다
    if (g.bomb && wall === "top") g.fuse = 0;
    if (g.bomb && g.fuse > 0) {
      _segB.copy(g.mesh.position);
      checkBombContact(g);
      // 날아가는 동안 심지 불티가 꼬리처럼 흩어진다 — 어디로 가는지 눈으로 따라갈 수 있어야 피하고 노릴 수 있다.
      g.trail = (g.trail ?? 0) - dt;
      if (g.trail <= 0) {
        g.trail = 0.045;
        if (g.style === "arcade") explosionFx.arcadeTrail(g.mesh.position);
        else explosionFx.burstSparks(g.mesh.position, g.velocity, BOMB_TRAIL[g.style] ?? BOMB_TRAIL.fire);
      }
    }
    // 굴러가는 느낌 — 공이 미끄러지듯 움직이면 쇠구슬처럼 보이지 않는다.
    g.mesh.rotation.x += g.spin.x * dt;
    g.mesh.rotation.y += g.spin.y * dt;
    g.mesh.rotation.z += g.spin.z * dt;
    if (g.style === "void") explosionFx.updateVoidGrenade(g.mesh, dt);
    if (g.style === "energy") {
      explosionFx.updateEnergyGrenade(g.mesh, dt);
      g.trail = (g.trail ?? 0) - dt;
      if (g.trail <= 0) { // 날아가며 전기 불티를 흘린다
        g.trail = 0.05;
        explosionFx.burstSparks(g.mesh.position, g.velocity, ENERGY_TRAIL);
      }
    }
    if (g.style === "arcade") explosionFx.updateArcadeBomb(g.mesh, dt);
    if (g.style === "plasma") explosionFx.updatePlasmaBomb(g.mesh, dt);
    if (g.style === "crystal" && !g.bomb) { // 크리스탈 수류탄 — 날아가며 결정 가루를 흘린다(어디로 가는지 따라갈 수 있게)
      g.trail = (g.trail ?? 0) - dt;
      if (g.trail <= 0) {
        g.trail = 0.06;
        explosionFx.burstSparks(g.mesh.position, g.velocity, BOMB_TRAIL.crystal);
      }
    }

    // ── 바닥 — 사라지지 않고 튕긴다(사용자 요청 — "바닥으로 사라지지 말고") ──
    if (g.mesh.position.y <= GRENADE_RADIUS) {
      g.mesh.position.y = GRENADE_RADIUS;
      g.landed = true;
      if (g.bomb) {
        g.fuse = 0; // 폭탄 런처의 탄은 튕기지 않고 땅에 닿는 순간 터진다(사용자 확정)
      } else if (g.velocity.y < 0) {
        // 튕길 힘이 남아 있으면 튕기고, 다 죽었으면 **그 자리에 눕힌다**.
        // 눕히는 처리가 없으면 매 프레임 중력으로 조금 내려갔다 되튕기며 미세하게
        // 떨리고(테스트에서 "튕김 140회"로 드러났다) 영원히 안 멈춘다.
        if (-g.velocity.y > 2) {
          playGrenadeBounce(-g.velocity.y, g.style);
          g.velocity.y = -g.velocity.y * bounce;
          g.velocity.x *= 0.72; // 바닥과의 마찰로 수평도 줄어든다
          g.velocity.z *= 0.72;
          g.spin.multiplyScalar(0.7);
        } else {
          g.velocity.y = 0;
          // 구르다 멈춘다 — 수평 속도와 회전을 함께 줄인다.
          g.velocity.x *= 1 - Math.min(1, dt * 3);
          g.velocity.z *= 1 - Math.min(1, dt * 3);
          g.spin.multiplyScalar(1 - Math.min(1, dt * 4));
        }
      }
    }

    // ── 벽·엄폐물 — 닿으면 튕겨 나온다 ──
    for (const box of g.cheat ? [] : colliders) {
      if (!box.containsPoint(g.mesh.position)) continue;
      // 가장 얕게 빠져나갈 수 있는 축으로 밀어내고, 그 축의 속도만 뒤집는다.
      const toMin = g.mesh.position.clone().sub(box.min);
      const toMax = box.max.clone().sub(g.mesh.position);
      const options = [
        ["x", toMin.x, -1], ["x", toMax.x, 1],
        ["y", toMin.y, -1], ["y", toMax.y, 1],
        ["z", toMin.z, -1], ["z", toMax.z, 1],
      ].sort((a, b) => a[1] - b[1]);
      const [axis, depth, sign] = options[0];
      g.mesh.position[axis] += sign * (depth + GRENADE_RADIUS);
      g.velocity[axis] = -g.velocity[axis] * bounce;
      if (axis === "y" && sign > 0) g.landed = true; // 엄폐물 윗면도 땅이다 — 옆면에는 튕긴다
      if (g.bomb && axis === "y" && sign > 0) g.fuse = 0;
      break;
    }

    // ── 적에게 닿으면 몸에 맞고 튕겨 나온다 ── 땅에 닿기 전에는 절대 터지지 않는다(사용자 요청 — 예전엔 그 자리에서 터졌다).
    // 몸을 선 기둥(발밑 ~ 키, 반지름 reach)으로 보고 옆면에서는 옆으로 되튕기고, 머리 위에 떨어지면 위로 튄다. 공으로 보면 비스듬히
    // 맞은 수류탄이 트램펄린처럼 하늘로 솟았다(헤드리스 시험에서 드러났다). 개발자 치트 에임 폭탄(g.cheat — 중력 없이 적에게
    // 곧장 날아간다)만 예전처럼 닿는 순간 터진다. 폭탄 런처의 탄은 위 checkBombContact가 따로 맡는다.
    let exploded = false;
    for (const enemy of g.bomb ? [] : opponents) {
      if (!enemy.alive) continue;
      const feet = enemy.group.position;
      const pos = g.mesh.position;
      if (pos.y < feet.y || pos.y > feet.y + CHARACTER.height + GRENADE_RADIUS) continue;
      const reach = CHARACTER.radius + GRENADE_RADIUS;
      _bodyNormal.set(pos.x - feet.x, 0, pos.z - feet.z);
      const side = _bodyNormal.length();
      if (side > reach) continue;
      if (g.cheat) {
        explodeGrenade(pos, g.style, g.remote);
        exploded = true;
        break;
      }
      const onHead = pos.y > feet.y + CHARACTER.height - 0.4 && g.velocity.y < 0;
      if (onHead) _bodyNormal.set(0, 1, 0);
      else if (side < 1e-4) _bodyNormal.set(0, 0, 1);
      else _bodyNormal.divideScalar(side);
      const into = g.velocity.dot(_bodyNormal);
      if (into < 0) {
        g.velocity.addScaledVector(_bodyNormal, -(1 + bounce) * into);
        g.velocity.x *= 0.6; // 몸에 부딪히며 힘이 빠진다 — 발치로 떨어진다
        g.velocity.z *= 0.6;
        g.spin.multiplyScalar(0.6);
        playGrenadeBounce(-into, g.style);
      }
      if (onHead) pos.y = feet.y + CHARACTER.height + GRENADE_RADIUS;
      else pos.set(feet.x + _bodyNormal.x * reach, pos.y, feet.z + _bodyNormal.z * reach);
      break;
    }

    // ── 신관이 다 되면 놓인 자리에서 터진다 ── 수류탄은 땅에 한 번이라도 닿은 뒤에만(g.landed) — 공중에서 시간이 다 되면 닿는 순간 터진다.
    if (!exploded && g.fuse <= 0 && (g.bomb || g.landed)) {
      if (g.bomb) explodeBomb(g);
      else explodeGrenade(g.mesh.position, g.style, g.remote);
      exploded = true;
    }

    if (exploded) {
      scene.remove(g.mesh);
      activeGrenades.splice(i, 1);
    }
  }
}

// RPG 로켓: 히트스캔이 아니라 실제로 날아가는 발사체다(0. 설계/5. 아이템/총기류/0. 무기 개요.md
// "RPG·페인트볼 건 구현", "RPG — 더 크고 리얼하게"). 더 리얼하게(사용자 요청 — "RPG 범위를 넓혀주고
// 더 리얼하게. 터지는것도 더 크고 더 소리 좋게"):
//   - 눈 한가운데가 아니라 **어깨의 발사관 끝**에서 나가 조준점(크로스헤어가 가리키는 곳)으로 날아간다.
//   - 발사관을 떠날 땐 느리다가 추진기가 붙으며 빨라진다(config.js의 rocketLaunchSpeed → rocketSpeed).
//   - 예전엔 벽·엄폐물을 **그냥 통과**했다. 이제 맞은 면에서 터진다.
//   - 프레임마다 점 하나가 아니라 **지나온 구간 전체**로 판정한다 — 빨라진 로켓이 한 프레임에 2.5유닛씩
//     움직여, 점 판정이면 사람·얇은 벽을 건너뛸 수 있다.
//   - 날아가는 동안 꼬리 불꽃·연기 줄·불빛, 지나가는 "쉬이익"(소리가 로켓을 따라간다).
const explosionFx = createExplosionFx(poolLayer);
// 레전드 스킨의 처치 이펙트. 달빛 칼(얼티밋)은 맵 전체로 퍼지므로 지금 맵의 크기(player.bounds — rebuildMap이 정한다)를 그때그때
// 읽고, 저무는 하늘과 달은 내 카메라 기준으로 띄운다.
const killFx = createKillFx(poolLayer, explosionFx, CHARACTER.height, () => player.bounds, () => camera);
setKillFxViewHeight(renderer.getDrawingBufferSize(new THREE.Vector2()).y); // 그래픽 해상도를 낮춰 둔 채 켜도 점 입자 크기가 맞게
// 처치 이펙트(사용자 요청 — "죽일떄 레전드 스킨들은 처치 이펙트 넣어줘 (다)") — 쓰러진 자리(발밑)에 막타 친 무기의 스킨 상징을 띄운다.
// 레전드가 아니면 killFx.play가 아무것도 하지 않는다. 보이는 것뿐이고 판정·보상과는 상관없다.
const _killAt = new THREE.Vector3();
function killFlourish(feet, skinId) {
  if (!feet || !skinId) return;
  const theme = killFx.play(skinId, feet);
  if (!theme) return;
  const where = spatialFor(_killAt.copy(feet).setY(feet.y + CHARACTER.eyeHeight * 0.6));
  // 얼티밋(달빛 칼 · 얼티밋 스나이퍼)은 맵 전체에서 터지는 이펙트라 소리도 맵 어디서나 크게 들린다 — 거리는 방향(좌우)만 남기고 거의 줄이지 않는다.
  playKillFlourish(theme, theme === "ultimate" || theme === "prism" ? { ...where, distance: where.distance * 0.12 } : where);
}
const _rocketRay = new THREE.Ray();
const _rocketHit = new THREE.Vector3();
const _segA = new THREE.Vector3();
const _segB = new THREE.Vector3();
const _feet = new THREE.Vector3();
const _headTop = new THREE.Vector3();
const _rocketRight = new THREE.Vector3();
const _rocketUp = new THREE.Vector3();
const _myFeet = new THREE.Vector3();
const ROCKET_HIT_RADIUS = 1.9; // 몸통 축에서 이 거리 안을 지나가면 직격(예전 "2유닛 이내"와 같은 크기)
const MAX_REMOTE_ROCKETS = 12; // 조작된 클라이언트가 메시지를 쏟아부어도 내 화면이 멈추지 않게
const MAX_REMOTE_BOMBS = 8;

// 맵의 투명 천장(담 높이에 깐 판정용 상자)은 로켓을 막지 않는다 — 하늘로 쏜 로켓이 허공에서 터지면
// 이상하다. 담 위로 넘어간 로켓은 수명이 다하면 조용히 사라진다.
function rocketBlockers() {
  return colliders.filter((box) => box.min.y < MAP.wallHeight - 0.01);
}

// from에서 dir로 나아가 처음 닿는 벽·바닥(없으면 멀리 있는 점). blocked면 point에서 맞은 것이고 normal이 그 면이다.
const _worldUp = new THREE.Vector3(0, 1, 0);
const _worldDown = new THREE.Vector3(0, -1, 0);
function firstObstacle(from, dir) {
  _rocketRay.set(from, dir);
  let best = 400;
  let normal = null;
  for (const box of rocketBlockers()) {
    if (box.containsPoint(from)) continue;
    if (_rocketRay.intersectBox(box, _rocketHit)) {
      const d = _rocketHit.distanceTo(from);
      if (d < best) {
        best = d;
        normal = boxFaceNormal(box, _rocketHit);
      }
    }
  }
  if (dir.y < -0.01 && from.y / -dir.y < best) { // 바닥
    best = from.y / -dir.y;
    normal = _worldUp;
  }
  return { point: from.clone().addScaledVector(dir, best), normal, blocked: normal !== null };
}

// 조준점 — 크로스헤어가 가리키는 첫 장애물(없으면 멀리). 발사관이 어깨에 있어 눈과 어긋나므로,
// 로켓은 발사관 끝에서 **이 점을 향해** 나간다(그래야 크로스헤어에 맞는다).
function aimPoint(dir) {
  return firstObstacle(camera.position, dir).point;
}

// 지금 RPG에 낀 스킨의 탄 모양(공허 런처면 "void", 픽셀 RPG면 "pixel"). 쏜 뒤에 스킨을 바꿔도 날아가는 탄은 그대로다.
function rocketStyle(skin) {
  return skin === "voidLauncher" ? "void" : skin === "pixelRpg" ? "pixel" : skin === "angelRpg" ? "angel" : skin === "eclipseLauncher" ? "eclipse" : null;
}

function fireRocket() {
  const def = WEAPONS.rpg;
  const skin = equippedSkin("rpg");
  const style = rocketStyle(skin);
  const look = new THREE.Vector3();
  camera.getWorldDirection(look);
  _rocketRight.set(1, 0, 0).applyQuaternion(camera.quaternion);
  _rocketUp.set(0, 1, 0).applyQuaternion(camera.quaternion);
  // 발사관 끝 — 눈에서 오른쪽 아래 앞(1인칭 모델의 발사관과 같은 자리).
  const start = camera.position.clone()
    .addScaledVector(_rocketRight, 0.55).addScaledVector(_rocketUp, -0.32).addScaledVector(look, 1.6);
  // 벽에 바짝 붙어 쏘면 발사관 끝이 벽 속이다 — 그대로 내보내면 "출발한 상자는 안 막는다" 규칙 때문에
  // 로켓이 벽을 뚫고 나간다. 눈에서 발사관 끝까지 사이에 벽(또는 바닥)이 있으면 그 면에서 바로 터진다.
  const muzzleDist = start.distanceTo(camera.position) + 0.2;
  let blockedNear = Infinity;
  _rocketRay.set(camera.position, look);
  for (const box of rocketBlockers()) {
    if (box.containsPoint(camera.position)) continue;
    if (_rocketRay.intersectBox(box, _rocketHit)) blockedNear = Math.min(blockedNear, _rocketHit.distanceTo(camera.position));
  }
  if (look.y < -0.01) blockedNear = Math.min(blockedNear, camera.position.y / -look.y);
  if (blockedNear <= muzzleDist) {
    const at = camera.position.clone().addScaledVector(look, Math.max(0.4, blockedNear - 0.3));
    explodeRocket(at, def, new Set(), look.clone().negate(), true, style);
    if (pvpMode) multiplayer.sendRocket({ pos: at.toArray(), dir: look.toArray(), skin }); // 바로 앞 벽에서 곧장 터진다
    return;
  }
  const target = aimPoint(look);
  const dir = target.clone().sub(start);
  // 코앞(발사관보다 가까운 곳)을 겨눴으면 그냥 시선 방향으로 — 뒤로 쏘는 일이 없게.
  if (dir.dot(look) < 0.5) dir.copy(look);
  dir.normalize();

  launchRocket(start, dir, style);
  if (player.cheats.aim) activeRockets[activeRockets.length - 1].cheat = true; // 개발자 치트 에임 — 적을 따라가고 벽을 지난다
  powderShot(skin, def); // 레트로 RPG의 흰 화약 연기
  if (pvpMode) multiplayer.sendRocket({ pos: start.toArray(), dir: dir.toArray(), skin });
}

const ANGEL_MUZZLE = { count: 18, speed: 26, spread: 0.5, colors: [0xffe9a0, 0xffffff, 0xffc860], life: 0.5, size: 0.42, grav: -2 };
// 월식 런처 — 발사관 앞으로 은빛 달가루가 퍼진다(불이 아니라 빛이다).
const ECLIPSE_MUZZLE = { count: 22, speed: 22, spread: 0.6, colors: [0xffffff, 0xdfe8ff, 0xffe9bf], life: 0.6, size: 0.4, grav: -1 };
// 로켓 하나를 띄운다. remote면 다른 사람이 쏜 것을 내 화면에 보여 줄 뿐이다 — 피해는 쏜 쪽이 계산한다
// (수류탄의 launchGrenade와 같다). 같은 속도로 날아가므로 터지는 자리도 거의 같다.
function launchRocket(start, dir, style, remote = null) {
  const def = WEAPONS.rpg;
  const mesh = explosionFx.buildRocket(style);
  mesh.position.copy(start);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, -1), dir);
  scene.add(mesh);
  if (style === "pixel") explosionFx.pixelPuff(start, dir);
  else if (style === "angel") explosionFx.burstSparks(start, dir, ANGEL_MUZZLE);
  else if (style === "eclipse") explosionFx.burstSparks(start, dir, ECLIPSE_MUZZLE);
  else explosionFx.muzzleSmoke(start, dir, style === "void" ? { count: 9, strength: 1.3, kind: 9 } : undefined);
  activeRockets.push({
    mesh,
    direction: dir.clone(), // 넉백 방향 — 명중 시점 카메라가 아니라 발사 당시 방향을 쓴다
    age: 0,
    life: def.rocketLife ?? 4.5,
    whoosh: startRocketLoop({ low: style === "void", pixel: style === "pixel", angel: style === "angel", eclipse: style === "eclipse" }),
    style,
    remote,
  });
}

// 다른 사람의 로켓이 이번 구간에서 사람에게 닿는 비율(없으면 null). 쏜 사람의 편은 지나간다.
function remoteRocketHit(rocket, blockedAt) {
  const bodies = rocket.remote.fromEnemy ? teammates.filter((m) => m.alive).map((m) => m.group.position) : opponents.filter((e) => e.alive).map((e) => e.group.position);
  if (rocket.remote.fromEnemy && player.alive) bodies.push(_myFeet.copy(camera.position).setY(camera.position.y - CHARACTER.eyeHeight));
  let first = null;
  for (const feet of bodies) {
    _headTop.copy(feet).setY(feet.y + CHARACTER.height);
    const c = segmentClosest(_segA, _segB, feet, _headTop);
    if (c.distSq <= ROCKET_HIT_RADIUS * ROCKET_HIT_RADIUS && c.s <= blockedAt && (first === null || c.s < first)) first = c.s;
  }
  return first;
}

function updateRockets(dt) {
  const def = WEAPONS.rpg;
  const blockers = rocketBlockers();
  for (let i = activeRockets.length - 1; i >= 0; i--) {
    const r = activeRockets[i];
    r.age += dt;
    r.life -= dt;
    // 추진 — 발사 속도에서 순항 속도로(처음엔 느리고 점점 붙는다).
    const boost = Math.min(1, r.age / (def.rocketBoostTime ?? 0.35));
    const speed = (def.rocketLaunchSpeed ?? def.rocketSpeed) + (def.rocketSpeed - (def.rocketLaunchSpeed ?? def.rocketSpeed)) * boost * boost;
    const step = speed * dt;
    // 개발자 치트 에임으로 쏜 로켓 — 매 프레임 가장 가까운 적의 몸 가운데로 방향을 튼다(아래에서 벽 · 바닥에도 막히지 않는다).
    if (r.cheat) steerToCheatTarget(r.mesh.position, r.direction, r.mesh);
    _segA.copy(r.mesh.position);
    _segB.copy(_segA).addScaledVector(r.direction, step);

    // 이번 구간에서 가장 먼저 닿는 것 — 벽·엄폐물 / 바닥 / 사람. along은 구간 안의 비율(0~1).
    let hit = null;
    _rocketRay.set(_segA, r.direction);
    for (const box of r.cheat ? [] : blockers) {
      if (box.containsPoint(_segA)) continue; // 상자 안에서 출발(맵 가장자리에 붙어 쏜 경우) — 안 막는다
      if (_rocketRay.intersectBox(box, _rocketHit)) {
        const d = _rocketHit.distanceTo(_segA);
        if (d <= step && (!hit || d / step < hit.along)) {
          hit = { along: d / step, kind: "wall", normal: boxFaceNormal(box, _rocketHit) };
        }
      }
    }
    if (!r.cheat && _segB.y <= 0.15 && _segA.y > 0.15) {
      const along = (_segA.y - 0.15) / (_segA.y - _segB.y);
      if (!hit || along < hit.along) hit = { along, kind: "ground", normal: new THREE.Vector3(0, 1, 0) };
    }
    const directHitEnemies = new Set();
    const blockedAt = hit ? hit.along : Infinity; // 벽·바닥에 먼저 닿는 지점 — 그 너머의 사람은 못 맞힌다
    if (r.remote) {
      const along = remoteRocketHit(r, blockedAt);
      if (along !== null) hit = { along, kind: "enemy", normal: r.direction.clone().negate() };
    }
    // 다른 사람의 로켓은 보여 주기만 한다 — 터지는 모습만 있고 아래 피해 계산은 쏜 사람의 화면에서 한다.
    const blast = (at, normal, scorch) => {
      if (r.remote) rocketBlast(at, def, normal, scorch, r.style);
      else explodeRocket(at, def, directHitEnemies, normal, scorch, r.style);
    };
    for (const enemy of r.remote ? [] : opponents) {
      if (!enemy.alive) continue;
      _feet.copy(enemy.group.position);
      _headTop.copy(_feet).setY(_feet.y + CHARACTER.height);
      const c = segmentClosest(_segA, _segB, _feet, _headTop);
      if (c.distSq > ROCKET_HIT_RADIUS * ROCKET_HIT_RADIUS || c.s > blockedAt) continue;
      directHitEnemies.add(enemy);
      // 머리 높이(눈높이 근처)를 지나가며 맞았으면 머리 직격.
      const isHead = c.t * CHARACTER.height > CHARACTER.eyeHeight - 0.9;
      const dmg = isHead ? def.headDamage : def.bodyDamage;
      applyDamage({ def }, { hitType: isHead ? "head" : "body", enemy }, { body: dmg, head: dmg }, r.direction);
      if (!hit || c.s < hit.along) hit = { along: c.s, kind: "enemy", normal: r.direction.clone().negate() };
    }

    if (hit) {
      // 맞은 자리 — 면에서 살짝 앞으로 당긴다(폭발 중심이 벽 속에 박히면 차폐 검사가 어긋난다).
      const at = _segA.clone().addScaledVector(r.direction, Math.max(0, hit.along * step - 0.3));
      r.mesh.position.copy(at);
      blast(at, hit.normal, hit.kind !== "enemy");
      removeRocket(i);
      continue;
    }
    r.mesh.position.copy(_segB);
    // 꼬리(노즐) 자리 — 로켓 중심에서 진행 방향 반대로 0.6.
    explosionFx.updateRocket(r.mesh, dt, _segA.addScaledVector(r.direction, -0.6), _segB.clone().addScaledVector(r.direction, -0.6), boost);
    const sp = spatialFor(r.mesh.position);
    r.whoosh?.update(sp.distance, sp.pan, boost);
    if (r.life <= 0) {
      // 수명이 다했다 — 아직 경기장 안(담 높이 아래)이면 그 자리에서 터지고, 담 위로 넘어갔으면 조용히 사라진다.
      if (r.mesh.position.y < MAP.wallHeight) blast(r.mesh.position.clone(), new THREE.Vector3(0, 1, 0), false);
      removeRocket(i);
    }
  }
}

function removeRocket(index) {
  const r = activeRockets[index];
  scene.remove(r.mesh);
  r.whoosh?.stop();
  activeRockets.splice(index, 1);
  if (activeRockets.length === 0) explosionFx.rocketGone();
}

// 폭발 중심에서 사람까지 가로막는 벽·엄폐물이 있나 — 있으면 폭발이 가려진다(더 리얼하게). 사람
// 바로 앞(0.6)까지만 본다 — 그 사람이 서 있는 발판·벽에 붙어 있어도 가려지지 않게.
function blastBlocked(from, to) {
  const dist = from.distanceTo(to);
  if (dist < 0.6) return false;
  _rocketRay.set(from, to.clone().sub(from).divideScalar(dist));
  for (const box of rocketBlockers()) {
    if (box.containsPoint(from) || box.containsPoint(to)) continue;
    if (_rocketRay.intersectBox(box, _rocketHit) && _rocketHit.distanceTo(from) < dist - 0.6) return true;
  }
  return false;
}

// 로켓이 터지는 자리에서 한 번에 처리한다: 이펙트 + (직격이 아니었다면) 스플래시 데미지 +
// 반경 안의 적/나 둘 다에게 넉백(수평)·공중 띄우기(수직)를 건다. 직격이었던 적(위
// updateRockets가 모아 둔 alreadyDamagedEnemies)에게는 위에서 이미 데미지를 줬으니
// 스플래시로 중복 지급하지 않는다. "자기가 쏜 발에는 데미지가 안 닳는다"는 원래 규칙대로
// 자신에게는 스플래시 데미지도 안 준다 — 뜨는 효과만 적용된다(무료 로켓 점프).
// 스플래시·넉백·띄우기는 거리에 따라 줄고(blastFalloff), 벽·엄폐물 뒤에 있으면 가려진다(blastBlocked).
function explodeRocket(position, def, alreadyDamagedEnemies, normal = new THREE.Vector3(0, 1, 0), scorch = true, style = null) {
  rocketBlast(position, def, normal, scorch, style);

  for (const enemy of opponents) {
    if (!enemy.alive) continue;
    const center = enemyBodyCenter(enemy);
    // 거리는 상대 몸(발끝 ~ 머리)에서 가장 가까운 곳까지 — 예전엔 몸 가운데(발에서 3 위)까지 재서, 관리자 밸런스 패치로 폭발 반경을
    // 3보다 작게(2) 줄이자 발밑 · 바로 옆 바닥에 맞혀도 피해가 하나도 안 들어갔다(사용자 지적 — "RPG로 적을 맞춰도 데미지가 안
    // 들어가는 문제"). 가림 검사는 그대로 몸 가운데로 본다.
    const d = blastDistanceToBody(position, enemy.group.position);
    if (d >= def.explosionRadius || blastBlocked(position, center)) continue;
    const power = blastFalloff(def, d);
    if (!alreadyDamagedEnemies.has(enemy)) {
      const dmg = Math.max(1, Math.round(def.bodyDamage * power));
      applyDamage({ def }, { hitType: "body", enemy }, { body: dmg, head: dmg });
    }
    const dir = enemy.group.position.clone().sub(position).setY(0).normalize(); // 폭발점 → 적 방향
    enemy.applyKnockback?.(dir.x * def.knockback * power, dir.z * def.knockback * power);
    enemy.applyLaunch?.(def.launchStrength * power);
  }

  // 자기 자신은 데미지 없이 날아가기만 한다(로켓 점프). 거리는 **내 몸(발끝 ~ 머리)에서 가장 가까운 곳**까지 잰다 — 예전엔 몸
  // 가운데(발에서 3)까지 재서, 관리자 밸런스 패치로 폭발 반경을 3보다 작게(2) 줄이자 발밑에 쏴도 늘 반경 밖이라 아예 안 날아갔다
  // (사용자 지적 — "RPG 자기한테 쏴도 안 날라가").
  // 로켓 점프가 닿는 거리는 피해 반경과 따로 잰다(selfBlastRadius, 기본 11 — 예전 폭발 반경) — 피해 반경을 줄여도 공중에서 발밑
  // 바닥에 한 발 더 쏘는 로켓 점프가 씹히지 않게(사용자 지적 — "2번째로 쏘는 발이 자기쪽으로 땅으로 쏴도 씹히는 문제").
  const myD = blastDistanceToMe(position);
  if (def.selfLaunchStrength && player.alive && myD < selfBlastRadius(def) && !blastBlocked(position, camera.position)) {
    launchFromBlast(def, position, myD);
  }
}

// 터지는 모습과 소리 — 판정과 무관하다.
function rocketBlast(position, def, normal, scorch, style) {
  if (style === "void") {
    explosionFx.voidBlast(position, { normal, size: 1.15, scorch });
    playVoidBlast({ ...spatialFor(position), size: 1.35 });
  } else if (style === "pixel") {
    explosionFx.pixelBlast(position, { normal, size: 1.15, scorch });
    playPixelBlast({ ...spatialFor(position), size: 1.35 });
  } else if (style === "angel") {
    explosionFx.angelBlast(position, { normal, size: 1.15, scorch });
    playAngelBlast({ ...spatialFor(position), size: 1.35 });
  } else if (style === "eclipse") {
    explosionFx.eclipseBlast(position, { normal, size: 1.15, scorch });
    playEclipseBlast({ ...spatialFor(position), size: 1.35 });
  } else if (style === "arcade") {
    explosionFx.arcadeBlast(position, { normal, size: 1.15, scorch });
    playArcadeBlast({ ...spatialFor(position), size: 1.35 });
  } else if (style === "crystal") {
    explosionFx.crystalBlast(position, { normal, size: 1.15, scorch });
    playCrystalBlast({ ...spatialFor(position), size: 1.35 });
  } else if (style === "plasma") { // 에너지 런처
    explosionFx.plasmaBlast(position, { normal, size: 1.15, scorch });
    playPlasmaBlast({ ...spatialFor(position), size: 1.35 });
  } else {
    explosionFx.explode(position, { normal, size: 1.15, scorch });
    playExplosion({ ...spatialFor(position), size: 1.35 });
  }
  shakeCamera(position, 1.15, def.explosionRadius);
}

// 로켓 점프 — 몸 가운데에서 selfFullRadius 안이면 다 받고 반경 끝에서 5분의 1로 준다. 멀리서 터진 폭발도 예전
// 띄우기(launchStrength)보다 약해지지는 않는다. 서버가 빠른 비행을 과속으로 잡지 않도록 번호를
// 올려 알린다(blastSeq, 3. 서버/anticheat.py).
const _blastLook = new THREE.Euler();
// 폭발점에서 몸(발끝 ~ 머리 꼭대기)의 세로 막대까지 가장 가까운 거리 — 발밑에서 터지면 0에 가깝다. 나 · 상대 모두 같은 식이다.
function blastDistanceToBody(position, feet) {
  const y = THREE.MathUtils.clamp(position.y, feet.y, feet.y + CHARACTER.height);
  return Math.hypot(position.x - feet.x, position.y - y, position.z - feet.z);
}
const _myFeetForBlast = new THREE.Vector3();
function blastDistanceToMe(position) {
  return blastDistanceToBody(position, _myFeetForBlast.copy(camera.position).setY(camera.position.y - CHARACTER.eyeHeight));
}
// 로켓 점프가 닿는 거리 — 따로 정하지 않았으면 폭발 반경과 같다.
function selfBlastRadius(def) {
  return def.selfBlastRadius ?? def.explosionRadius;
}
function launchFromBlast(def, position, distance) {
  // 다 받는 반경(selfFullRadius)이 폭발 반경보다 크면(밸런스 패치로 반경만 줄인 경우) 반경 안은 전부 다 받는다 — 예전 식은
  // 분모가 음수가 되어 오히려 가장 약하게(0.2) 띄웠다.
  const reach = selfBlastRadius(def);
  const full = Math.min(def.selfFullRadius ?? reach, reach);
  const close = distance <= full ? 1
    : THREE.MathUtils.clamp(1 - (distance - full) / Math.max(0.001, reach - full), 0.2, 1);
  const input = player.inputHeading();
  const yaw = _blastLook.setFromQuaternion(camera.quaternion, "YXZ").y;
  const [x, z] = blastPushDir(
    camera.position.x - position.x, camera.position.z - position.z,
    input && [input.x, input.z], [-Math.sin(yaw), -Math.cos(yaw)],
  );
  const up = Math.max(def.launchStrength * blastFalloff(def, distance), def.selfLaunchStrength * close);
  player.applyBlast(up, x * def.selfPush * close, z * def.selfPush * close);
  blastSeq++;
}

// 화면 흔들림 — 폭발이 가까울수록 세게, 0.6초에 걸쳐 잦아든다(그리기 직전에만 카메라를 살짝
// 옮겼다가 그린 뒤 되돌린다 — 조준·판정에 쓰는 카메라 위치는 그대로다).
let shakeAmp = 0;
let shakeTime = 0;
function shakeCamera(position, size, radius) {
  const d = position.distanceTo(camera.position);
  const amp = size * Math.max(0, 1 - d / (radius * 4)) * 0.32;
  if (amp > shakeAmp * Math.max(0, 1 - shakeTime / 0.6)) {
    shakeAmp = amp;
    shakeTime = 0;
  }
}
const _shakeOffset = new THREE.Vector3();

// 화염방사기의 불꽃 — 입자로 뿜는다(사용자 요청 — "화염방사기는 불을 내뿜고").
// 예전엔 반투명 원뿔 하나라 "주황 깔때기"처럼 보였고 벽도 뚫고 나갔다. 이제 불덩이가
// 커지며 식고, 연기가 피어오르고, 벽에 닿으면 거기서 번진다(src/weaponFx.js).
// 데미지 판정은 예전 그대로 hitscan이 한다 — 여기는 보이는 것만.
const flameFx = createFlameFx(poolLayer, () => colliders);
const streakFx = createStreakFx(poolLayer);
const bubbleFx = createBubbleFx(poolLayer);
const cannonballFx = createCannonballFx(poolLayer, (from, to) => explosionFx.smokeLine(from, to, 2));
const _remoteMuzzle = new THREE.Vector3();
const _remoteDir = new THREE.Vector3();
// 페인트볼 건의 페인트 알·자국·방울(사용자 요청 — "말 그대로 페인트를 발사해서").
const paintFx = createPaintFx(poolLayer);
// 스토퍼(올가미 밧줄) — 쥔 손에서 뻗는 밧줄 · 걸린 상대 다리에 감긴 밧줄(src/stopperFx.js).
const stopperFx = createStopperFx(poolLayer);
let rootTotal = 0; // 내가 지금 묶인 시간 전체(화면의 묶임 막대 비율)

// 스토퍼(밧줄)에 맞아 내 다리가 묶였다(사용자 요청 — "맞추면 상대를 1.75초 동안 제자리에 묶어놓을"). 상대가 보낸 시간은 무기 표의 값을
// 넘지 못하게 한 번 더 자른다(서버도 자른다 — 3. 서버/match.py).
function rootLocalPlayer(seconds) {
  const sec = Math.min(Number(seconds) || 0, WEAPONS.stopper.rootSeconds);
  if (!(sec > 0) || !player.alive) return;
  player.applyRoot(sec);
  rootTotal = Math.max(player.rootLeft, sec);
  playStopperBind(true);
}
const _flameOrigin = new THREE.Vector3();
const _flameDir = new THREE.Vector3();
const _camRight = new THREE.Vector3();
const _camUp = new THREE.Vector3();

// 총구 자리(월드) — 뷰모델은 따로 그리는 장면이라 월드 좌표가 없다. 화면에서 총이 보이는
// 자리(오른쪽 아래 앞)에 맞춰 카메라 기준으로 잡는다. 조준 중이면 화면 가운데로 모인다.
function muzzleWorld(out, forward) {
  _camRight.set(1, 0, 0).applyQuaternion(camera.quaternion);
  _camUp.set(0, 1, 0).applyQuaternion(camera.quaternion);
  const aim = aiming ? 1 : 0;
  return out.copy(camera.position)
    .addScaledVector(forward, 1.1)
    .addScaledVector(_camRight, 0.42 * (1 - aim))
    .addScaledVector(_camUp, -0.34 * (1 - aim) - 0.08 * aim);
}

let flameActive = false;
function updateFlameStream(dt) {
  const def = WEAPONS.flamethrower;
  flameActive = player.activeWeapon.def.id === "flamethrower"
    && firing && player.activeWeapon.ammo > 0 && canPlayerAct();
  camera.getWorldDirection(_flameDir);
  flameFx.setStyle(flameStyle(equippedSkin("flamethrower")));
  for (const remote of [...opponents, ...teammates]) {
    if (remote.applyNetworkState) updateRemoteFlame(remote, dt);
  }
  flameFx.update(dt, flameActive, flameActive ? muzzleWorld(_flameOrigin, _flameDir) : null, _flameDir, def.range);
}

// 보이는 탄이 닿을 자리 — 판정은 hitscan이 이미 했고, 여기는 **같은 방향·같은 사거리**로 처음 닿는
// 곳(벽·바닥·사람)을 찾는다. 사람에게 맞으면 normal이 없다(움직이는 몸에 자국을 붙일 수 없다).
const _shotHitNormal = new THREE.Vector3();
function shotImpact(range) {
  camera.getWorldDirection(_flameDir);
  raycaster.far = range;
  raycaster.setFromCamera(_center, camera);
  const targets = opponents.filter((e) => e.alive).flatMap((e) => e.hittables);
  const hits = raycaster.intersectObjects([...targets, ...obstacles], false);
  const hit = hits[0];
  let target;
  let normal = null;
  if (hit) {
    target = hit.point.clone();
    if (!hit.object.userData.hitType && hit.face) {
      normal = _shotHitNormal.copy(hit.face.normal).transformDirection(hit.object.matrixWorld);
    }
  } else {
    target = camera.position.clone().addScaledVector(_flameDir, range);
  }
  return { target, normal, hit };
}

// 페인트볼 — 보이는 알을 쏜다.
function firePaintball(def) {
  const { target, normal, hit } = shotImpact(def.range ?? 200);
  const origin = muzzleWorld(new THREE.Vector3(), _flameDir);
  const skin = equippedSkin("paintballGun");
  const pixel = skin === "pixelPaintball";
  const demon = skin === "demonPaintball";
  const onImpact = (at) => {
    (pixel ? playPixelSplat : demon ? playDemonSplat : playPaintSplat)(spatialFor(at));
    if (demon) explosionFx.burstSparks(at, normal ?? _worldUp, DEMON_SPLAT); // 용암이 닿은 자리에 불티가 튄다
  };
  paintFx.fire(origin, target, normal, hit ? onImpact : null, paintPalette(skin), pixel, demon ? LAVA_SHOT : null);
}
const LAVA_TRAIL = { count: 2, speed: 3, spread: 1, colors: [0xffc04a, 0xff6a24], life: 0.3, size: 0.24, grav: 8 };
const LAVA_SHOT = { trail: (position) => explosionFx.burstSparks(position, _worldUp, LAVA_TRAIL) };
const DEMON_SPLAT = { count: 14, speed: 16, spread: 0.7, colors: [0xffc04a, 0xff6a24, 0xe0301e], life: 0.5, size: 0.34, grav: 14 };
function paintPalette(skin) {
  if (skin === "demonPaintball") return DEMON_PAINT_COLORS;
  return skin === "candyLauncher" ? CANDY_COLORS : skin === "pixelPaintball" ? PIXEL_PAINT_COLORS : PAINT_COLORS;
}

// 라운드 시작 전 10초(countdown 상태) 동안만 쓰는 무기 선택 순환 — 포인터락을 유지한 채
// 키보드로만 조작한다(0. 설계/2. 게임 시스템.md "라운드 시작 전 무기 선택" 참고).
// 슬롯 숫자를 "다시" 눌렀을 때만 순환해야 하는데, Player._onKey가 이미 같은 키로
// activeSlot을 먼저 바꿔버려서 사후에 player.activeSlot을 비교하면 처음 누름과 다시 누름을
// 구분할 수 없다 — 그래서 이 파일이 직접 마지막으로 누른 슬롯 숫자를 따로 기억한다.
let lastDigitSlot = null;

// 슬롯별 무기 id — player.js의 loadout 순서 그대로(랭크 구역 규칙·밴 화면이 쓴다).
// 랭크전 규칙(밴픽 · 시즌 무료 무기 · 무기 수 조건)이 보는 슬롯별 무기 — 정식 출시 전 무기(config.js의 adminOnly — 스토퍼)는
// 뺀다. 넣으면 서버 목록(3. 서버/rank_rules.py)과 길이가 달라져 시즌 무료 무기가 시즌 중간에 바뀌고, 밴픽 화면에도 보인다.
function slotWeaponIds() {
  const ids = (slot) => player.loadout[slot].map((w) => w.def.id).filter((id) => !WEAPONS[id]?.adminOnly);
  return { 1: ids(1), 2: ids(2), 3: ids(3) };
}

// 이번 판에 이 무기를 들 수 있나 — 밴된 무기는 누구도 못 들고, 랭크전에서는 이번 시즌 무료 무기도 든다
// (0. 설계/4. 랭크 시스템.md "구역별 규칙").
function canUseWeapon(weaponId) {
  if (appState === "range") return Boolean(profile?.isReleased(weaponId)); // 사격장 — 안 가진 무기도 체험한다(출시 전 무기만 빼고)
  if (bannedWeapons.has(weaponId)) return false;
  if (profile?.isUnlocked(weaponId)) return true;
  return isRankedMatch() && Object.values(seasonFreeWeapons(slotWeaponIds())).includes(weaponId);
}

// 무기 선택 창에 넘기는 값 — 들 수 있는지, 밴, 이번 시즌 무료 무기(랭크전일 때만 표시).
function weaponAccess() {
  return {
    isUnlocked: canUseWeapon,
    banned: bannedWeapons,
    free: isRankedMatch() ? Object.values(seasonFreeWeapons(slotWeaponIds())) : [],
  };
}

// 지금 고른 무기를 이번 판에 못 들면(밴됐거나, 지난 랭크전에서 고른 무료 무기를 일반 매치에서는 못 들거나) 그
// 슬롯에서 들 수 있는 첫 무기로 바꾼다. 루비 이상은 슬롯마다 무기가 3개 이상이라 밴 둘을 빼도 하나는 남는다.
function ensureUsableLoadout() {
  for (const slot of [1, 2, 3]) {
    const list = player.loadout[slot];
    if (canUseWeapon(list[player.loadoutIndex[slot]].def.id)) continue;
    const usable = list.findIndex((w) => canUseWeapon(w.def.id));
    if (usable !== -1) player.selectLoadout(slot, usable);
  }
}

function cycleLoadoutSlot(slot) {
  const list = player.loadout[slot];
  const unlockedIdx = list.map((_, i) => i).filter((i) => canUseWeapon(list[i].def.id));
  if (unlockedIdx.length <= 1) return; // 고를 게 하나뿐이면 순환할 게 없다
  const pos = unlockedIdx.indexOf(player.loadoutIndex[slot]);
  const next = unlockedIdx[(pos + 1) % unlockedIdx.length];
  player.selectLoadout(slot, next); // 활성 슬롯이면 onSlotChange가 뷰모델(1인칭 총 모델)도 갱신한다
  syncWeaponSelectPanel(player.loadoutIndex, weaponAccess());
}

const roundManager = new RoundManager({
  player: [player],
  bot: opponents,
  // 동시 사망 판정(사용자 확정 — 0.001초 안에 함께 죽으면 무승부) — 사람과 하는 매치는 서버가 정한 사망
  // 시각으로 잰다. 봇 매치는 round.js가 스스로 잰다.
  isNetworked: () => pvpMode,
  deathTimeOf: (who) => who.deathAt ?? null,
  // 시간 초과 판정(사용자 확정 — 0. 설계/2. 게임 시스템.md "시간 초과 판정") — 사람과 하는 매치는 각자 제한시간이 끝난 순간의
  // 자기 체력을 보고하고(onTimeUp), 모두 같은 숫자(보고된 체력)로 승패를 정한다. 예전엔 상대 체력을 마지막 위치 보고로 읽어,
  // 끝나기 직전에 맞힌 피해가 한쪽 화면에만 들어가 두 화면의 승패가 갈렸다.
  timeUpHpOf: (who) => (who.timeUpReport && who.timeUpReport.round === roundManager.roundNo ? who.timeUpReport.hp : null),
  onTimeUp: () => {
    firing = false;
    const report = { round: roundManager.roundNo, hp: Math.max(0, player.hp) };
    player.timeUpReport = report;
    if (pvpMode) multiplayer.sendTimeUp(report);
  },
  // 매치 전체 제한시간 — 랭크전(봇 랭크 매치 포함)은 20분, 일반 매치·맵 메이커 대전은 10분(사용자 확정, 2. 게임
  // 시스템.md "매치 제한시간과 무승부"). 새 판을 시작할 때 묻는다 — 그때는 매치 종류가 이미 정해져 있다
  // (beginPvpRound가 pvpMatchMode를, startBotRankedMatch가 botRankedMatch를 resetMatch 전에 정한다).
  matchTimeLimit: () => (isRankedMatch() ? MATCH.rankedMatchTimeLimit : MATCH.matchTimeLimit),
  respawnPlayer: () => {
    clearThrowables();
    // 바늘은 라운드가 바뀌어도 남고 개수도 이어진다(사용자 확정) — 새 매치(판)의 첫 라운드에서만 치우고 다시 채운다.
    const newMatch = roundManager.roundNo <= 1;
    if (newMatch) clearNeedles();
    // mySlot(사용자 요청 — "2대2 및 3대3도 추가해줘")은 1v1/연습 모드에선 항상 0이라
    // 예전과 같은 가운데 자리에 선다.
    player.spawnAt(getSpawnPoint(spawns, mySide, CHARACTER.eyeHeight, mySlot), { keepMatchAmmo: !newMatch });
    spawnSeq++;
  },
  // 적 팀 전원을 각자 다른 자리(인덱스)에 스폰한다 — 연습 모드는 opponents가 [practiceBot]
  // 하나뿐이라 예전과 같은 자리(인덱스 0) 한 군데에만 선다.
  respawnBot: () => opponents.forEach((enemy, i) => enemy.spawnAt(getSpawnPoint(spawns, mySide === "red" ? "blue" : "red", 0, i))),
  onCountdownStart: () => {
    lastDigitSlot = null;
    ensureUsableLoadout();
    syncWeaponSelectPanel(player.loadoutIndex, weaponAccess());
  },
  // 10 → 1 숫자가 바뀔 때마다 틱, 0에서 시작음(0. 설계/2. 게임 시스템.md "라운드 시작
  // 카운트다운"). 소리를 내는 것 말고는 아무것도 하지 않는다.
  onCountdownTick: (secondsLeft) => {
    playCountdownTick(secondsLeft);
    // 쏘기 전에 무기 소리 재료를 미리 만들어 둔다 — 첫 발이 끊기지 않게(두 번째부터는 바로 돌아온다).
    primeWeaponSounds();
  },
  onMatchReset: startMatchBoard,
  onRoundStart: () => {
    roundKills = 0;
    roundDamageTaken = 0;
    roundAttackers.clear();
    playRoundStart();
  },
  onRoundEnd: (winner, playerScore, botScore) => {
    const text = winner === "player" ? t("roundWin") : winner === "bot" ? t("roundLose") : t("roundDraw");
    // 라운드를 이기면 화려하게(사용자 요청 — "라운드를 이기면 더 화려하게 이겼다고 뜨게"). 매치를 끝내는 마지막
    // 라운드는 곧바로 결과창이 뜨므로 연출이 그 밑에 깔린다 — 그때는 예전 알림만 낸다.
    const blueScore = mySide === "blue" ? playerScore : botScore;
    const redScore = mySide === "blue" ? botScore : playerScore;
    if (winner === "player" && playerScore < MATCH.roundsToWinMatch) showRoundWin({ side: mySide, blue: blueScore, red: redScore });
    else showBanner(`${text}  (${playerScore} : ${botScore})`);
    // 상세 정보 표는 여기서만 바뀐다. 내 기록을 방 사람들에게도 보낸다 — 마지막 라운드도 onMatchEnd가 소켓을
    // 닫기 전이라 간다.
    const mine = board.commit();
    if (pvpMode) multiplayer.sendRoundStats(mine);
    refreshScoreboard();
    flushWeaponStats(); // 이 라운드의 무기별 피해·사용 시간을 서버에 보낸다
    // 패스 라운드 퀘스트(20초 안에 이기기 · 체력 150 이상 · 한 대도 안 맞고) — 걸린 시간은 라운드
    // 제한시간에서 남은 시간을 뺀 값이다(게임 시계라 탭을 잠깐 내려도 어긋나지 않는다).
    profile?.passOnRoundEnd({
      won: winner === "player",
      seconds: MATCH.roundTimeLimit - roundManager.timeLeft,
      alive: player.alive,
      hp: player.hp,
      damageTaken: roundDamageTaken,
      kills: roundKills,
    });
  },
  // info는 RoundManager가 넘기는 { timedOut } — 10분 제한시간으로 끝났으면 true이고,
  // 그때는 winner가 "draw"일 수도 있다(라운드 점수까지 같은 경우).
  onMatchEnd: (winner, playerScore, botScore, info = {}) => {
    firing = false;
    closeScoreboard();
    if (isCustomMatch()) {
      finishCustomMatch(winner === "draw" ? "mmResultDraw" : winner === "player" ? "mmResultWin" : "mmResultLoss", playerScore, botScore);
      return;
    }
    // 3판2선의 한 판 — 보상·랭크 포인트는 시리즈가 끝날 때 한 번이다(아래 finishMatch, 위 onSeries).
    if (series && pvpMode) {
      reportSeriesGame(winner);
      return;
    }
    if (series && botRankedMatch) {
      botRankedSeriesGame(winner);
      return;
    }
    finishMatch(winner, playerScore, botScore, info);
  },
});

// 매치를 마무리한다 — 경험치·랭크 포인트·전적·결과창. 보통은 매치가 끝나는 순간(onMatchEnd), 3판2선이면 시리즈가
// 끝났을 때(onSeries) 판 점수(예: 2 : 1)를 playerScore/botScore로 받아 한 번 부른다(info.series).
function finishMatch(winner, playerScore, botScore, info = {}) {
  firing = false;
  closeScoreboard();
  // 3판2선은 서버가 시리즈를 끝낸다 — 이 화면의 판이 아직 돌고 있었어도 여기서 멈춘다. 안 그러면 그 판이 나중에
  // 끝날 때 onMatchEnd가 (시리즈가 이미 비워져) 이 함수를 한 번 더 불러 보상이 두 번 들어간다.
  roundManager.forceMatchEnd();
  const matchKind = currentMatchKind(); // endPvpMatch가 pvpMode를 끄기 전에 잡아 둔다
  const expBefore = { level: profile.level, exp: profile.exp, expToNext: profile.expToNext };
  // 전적에 남길 처치·사망 — 아래 recordMatchKillCount가 0으로 되돌리기 전에 잡아 둔다.
  const matchKills = profile.killsThisMatch;
  const matchDeaths = profile.deathsThisMatch;
  const summary = matchSummary(); // 결과창의 "이번 판 기록" — 아래에서 통계 · 피해가 비워지기 전에 잡아 둔다
  // addMatchResult와 applyRankResult 둘 다 recordMatchKillCount보다 먼저 불러야 한다 —
  // 그쪽이 이번 매치 처치·사망 수를 0으로 되돌리는데, 둘 다 그 값을 읽는다
  // (경험치는 addMatchResult, 성과 점수는 applyRankResult).
  // 매치 중에 나가면 그 자리에서 패배 처리되므로(위 unlock 핸들러의 forfeitMatch) 여기
  // 오는 건 끝까지 한 매치뿐이다 — 평소 경험치 계산을 그대로 쓴다. 단 랭크전(봇 랭크 매치
  // 포함)은 경험치를 주지 않는다(사용자 확정 — "랭크를 할때엔 경험치를 주지 않는다").
  const progress = profile.addMatchResult({
    won: winner === "player",
    myScore: playerScore,
    oppScore: botScore,
    timedOut: Boolean(info.timedOut),
    teamMode: isTeamMatch(),
    ranked: isRankedMatch(),
    streak: countsForWinStreak(matchKind),
  });
  // 봇 연습 매치는 랭크 대상이 아니다 — 1v1/2v2/3v3 대전(pvpMode)일 때만 랭크 포인트를
  // 매긴다. currentEnemyRankPoints는 적 팀 전원의 랭크 포인트 배열이다(개인 티어 vs
  // 상대 팀 평균 티어, profile.js의 applyRankResult 참고).
  // 봇 연습 매치는 랭크 대상이 아니고, 제한시간 무승부(winner === "draw")도 승패가
  // 갈리지 않았으니 랭크 포인트를 건드리지 않는다(설계 결정 — 0. 설계/4. 랭크 시스템.md).
  // 관리자의 봇 랭크 매치는 상대 랭크 포인트를 내 것과 같게 둬서(티어 차이 0) 승 +22 /
  // 패 -19가 나오게 한다 — 시험용이라 결과가 예측 가능한 게 낫다.
  const rankResult = isRankedMatch() && winner !== "draw"
    ? profile.applyRankResult(
        winner === "player",
        botRankedMatch ? [botRankPoints] : currentEnemyRankPoints,
        {
          testMatch: botRankedMatch,
          // 그 매치에서 어떻게 이기고 졌는지 — 라운드 스코어와 처치/사망이 성과 점수로
          // 더해져 **판마다 점수가 조금씩 달라진다**(사용자 확정 — "그 얻는 점수가 매판
          // 조금씩은 달라져야지", 0. 설계/4. 랭크 시스템.md "성과 점수").
          // recordMatchKillCount()가 이 값을 0으로 되돌리기 **전에** 읽어야 한다.
          performance: {
            myScore: playerScore,
            oppScore: botScore,
            kills: profile.killsThisMatch,
            deaths: profile.deathsThisMatch,
          },
        },
      )
    : undefined;
  // 처치·사망 수를 0으로 되돌리는 건 **applyRankResult 뒤**다 — 성과 점수가 이 값을
  // 읽기 때문이다(위 performance). 앞에서 부르면 K/D 항이 늘 0이 된다.
  profile.recordMatchKillCount(); // 프로필 화면의 "1판 최대 킬 수"(사용자 요청) 갱신
  flushMatchStats(); // 안티치트 통계 — endPvpMatch가 소켓을 닫기 전에 보내야 한다
  // 전적 — 이것도 소켓이 닫히기 전에(봇 랭크 매치는 HTTP로). botRankedMatch를 끄기 전이다.
  reportMatchResult({
    myScore: playerScore, oppScore: botScore, rankResult, kills: matchKills, deaths: matchDeaths,
    reason: info.timedOut ? "timeout" : "score",
    outcome: winner === "player" ? "win" : winner === "bot" ? "loss" : "draw",
  });
  // 끝까지 한 랭크전은 휴면 방지 판수로 센다(0. 설계/9. 휴면 방지.md). 도중 이탈
  // (forfeitMatch)에서는 일부러 부르지 않는다 — 사용자 확정 "매치 도중에 이탈한 판은
  // 한걸로 인정되지 않습니다". 제한시간 무승부도 끝까지 한 판이라 센다.
  // botRankedMatch를 끄기 **전에** 불러야 isRankedMatch()가 아직 참이다.
  if (isRankedMatch()) profile.recordRankedMatchForDormancy();
  player.controls.unlock();
  if (pvpMode) endPvpMatch();
  endBotRankedMatch();
  lastMatchKind = matchKind;
  // 끝까지 한 매치는 신뢰도를 되돌려 준다(profile.addMatchResult) — 기준치를 다시
  // 넘었으면 이 호출로 랭크전 버튼이 풀린다(0. 설계/8. 신뢰도.md).
  syncTrustUI(profile);
  const saved = commitMatchResult();
  // 단계가 바뀌었으면 전환 모션을 **먼저** 보여주고, 끝난 뒤에 결과창을 띄운다(사용자
  // 요청). 결과창을 먼저 띄우고 그 위에 덮으면, 가려진 동안 경험치 바 애니메이션이
  // 혼자 끝나 버려서 모션이 사라졌을 땐 이미 다 차 있다.
  showAfterRankMotion(rankResult, () => {
    showEndScreen(winner, playerScore, botScore, progress, rankResult, expBefore, { matchKind, summary });
    saved.then(setEndSaveWarning);
  });
}

roundManager.respawnPlayer();
roundManager.respawnBot();

// "다시 하기" — 방금 한 것과 같은 걸 한 판 더. 사람과 한 매치(랭크전·일반 매치)였으면 같은
// 종류로 다시 **찾는다**. 예전엔 여기서 늘 봇 연습 매치가 다시 시작됐는데, 이제 봇 매치는
// 관리자 전용이다(사용자 요청 — "다른 계정들을 봇 매치 못함"). 다시 찾을 수 없으면(신뢰도가
// 깎여 랭크전이 막혔거나, 방장이 아니라 직접 못 찾는 경우) 로비로 돌아간다 — 이유는 배너로.
function restartMatch() {
  firing = false; // 결과창의 "다시 하기" 클릭이 그대로 사격 입력으로 이어지지 않게
  if (lastMatchKind === "ranked" || lastMatchKind === "normal") {
    hideEndScreen();
    // 판 초기화는 상대가 잡혔을 때 beginPvpRound가 한다 — 여기서 미리 하면 대기실로 옮기기 전
    // 한 프레임 동안 연습 봇과의 판이 시작될 수 있다.
    if (!findMatch(lastMatchKind)) leaveToLobby();
    return;
  }
  if (!profile?.isAdmin) {
    leaveToLobby();
    return;
  }
  hideEndScreen();
  if (lastMatchKind === "botRanked") { // 봇 랭크전은 밴픽 · 맵 고르기부터 새로 한다
    startBotRankedMatch();
    return;
  }
  roundManager.resetMatch();
  player.controls.lock();
}

onRestartClick(restartMatch);

// 결과창에서 로비(시작 화면)로 돌아간다(사용자 요청 — "판이 끝나면, 로비(시작 화면)로
// 돌아가기 버튼도 추가해줘"). 예전에는 결과창에서 나갈 길이 "다시 하기" 하나뿐이라,
// 상점에 들르거나 랭크를 보려면 또 한 판을 시작했다가 나와야 했다.
//
// 포인터를 잠그지 않는다 — 시작 메뉴는 포인터가 풀린 상태에서 보는 화면이다. 그래서
// 매치 중이던 상태(pvpMode·대기 타이머)를 정리하고 로비 맵으로 되돌린 뒤 메뉴를 띄운다.
// ── 맵 메이커 (0. 설계/6. 맵/6. 맵 메이커.md) ────────────────────────────────────
let mapTestCount = 0;
const mapMaker = createMapMaker({
  getToken: () => sessionToken,
  canOpen: () => Boolean(profile) && appState === "lobby",
  onEditingChange: (on) => { mapEditing = on; },
  onTest: startMapTest,
  onCreateRoom: (mapCode, teamSize) => startCustomRoom((socket) => socket.createCustomRoom(mapCode, teamSize)),
  onJoinRoom: (code) => startCustomRoom((socket) => socket.joinCustomRoom(code)),
});

// 만든 맵을 직접 걸어 본다 — 라운드도 사격도 없다. Esc(포인터 잠금이 풀리면)로 편집 화면에 돌아간다.
function startMapTest(data) {
  const id = `custom:test-${++mapTestCount}`;
  registerCustomMap(id, data);
  appState = "mapTest";
  hideMenu();
  rebuildMap(id);
  setHudMode("lobby");
  player.spawnAt(getSpawnPoint(spawns, "red", CHARACTER.eyeHeight, 0));
  showBanner(t("mmTestHint"), 3000);
  player.controls.lock();
}
function endMapTest() {
  appState = "lobby";
  rebuildMap("lobby");
  setHudMode("lobby");
  mapMaker.resumeEditor();
}

// 대전 방 — 클릭(사용자 제스처) 안에서 대기실로 옮긴다. 방 코드는 서버가 알려 주면 대기 표시에 띄운다.
function startCustomRoom(request) {
  if (maintenanceActive) {
    showBanner(t("maintenanceNoMatch"), 2600);
    return;
  }
  pvpMatchMode = "custom";
  hideMenu();
  enterPvpWaitingRoom();
  multiplayer.connect(sessionToken)
    .then(() => request(multiplayer))
    .catch(() => {
      showBanner(t("matchmakingUnavailable"), 1800);
      leavePvpWaitingRoom();
      player.controls.unlock();
    });
}
multiplayer.onCustomRoom((msg) => {
  startMatchWaitTimer(t("mmRoomWaiting", msg.code, msg.joined, msg.total));
  showBanner(t("mmRoomEscHint"), 3000);
});
// 브라우저는 Esc 직후 잠시 포인터 잠금을 거절한다 — 테스트를 곧바로 다시 누르면 잠기지 않은 채로 맵에 서게 된다. 그때는 클릭으로
// 다시 잠그고, Esc로도 돌아갈 수 있게 한다(잠겨 있을 때의 Esc는 브라우저가 먹고 unlock 이벤트로 온다).
document.addEventListener("keydown", (e) => {
  if (appState === "mapTest" && e.code === "Escape" && !player.controls.isLocked) endMapTest();
});
renderer.domElement.addEventListener("click", () => {
  if (appState === "mapTest" && !player.controls.isLocked) player.controls.lock();
});

// 커스텀 맵 대전의 끝 — 결과창·보상 없이 맵 메이커로 돌아온다.
function finishCustomMatch(resultKey, myScore, theirScore) {
  const line = `${t(resultKey)} · ${myScore} : ${theirScore}`;
  roundManager.forceMatchEnd();
  endPvpMatch();
  appState = "lobby";
  pvpMatchMode = "ranked";
  stopMatchWaitTimer();
  rebuildMap("lobby");
  setHudMode("lobby");
  roundManager.resetMatch();
  player.controls.unlock();
  hideMenu();
  mapMaker.open(line);
}

function leaveToLobby() {
  firing = false;
  hideEndScreen();
  if (pvpMode) endPvpMatch(); // 소켓이 남아 있으면 닫는다(이미 끝났으면 아무 일 없음)
  endBotRankedMatch();
  appState = "lobby";
  pvpMode = false;
  stopMatchWaitTimer();
  rebuildMap("lobby");
  setHudMode("lobby");
  roundManager.resetMatch(); // 다음에 들어올 때 지난 판 점수가 남아 있지 않게
  showMenu();
  syncProfileUI(profile); // 방금 얻은 경험치·보석·랭크를 메뉴에 바로 반영한다
  syncTrustUI(profile);
  syncPvpPenaltyUI(profile);
}

onEndLobbyClick(leaveToLobby);

// 교전 중(active) Esc로 이탈하면 패배 처리하고 경험치는 0이다 — 정상 패배(스코어에 따라
// 10~35, 0. 설계/3. 레벨 시스템.md)보다 더
// 가혹하게 둬서 도중 이탈을 억제한다(사용자 확인 완료). 라운드 사이 무기 선택/상점 확인을
// 위한 Esc는 여기 해당하지 않는다(countdown 상태는 대상이 아님).
function forfeitMatch() {
  firing = false;
  if (isCustomMatch()) { // 보상이 없는 연습이라 나가도 신뢰도가 깎이지 않는다
    finishCustomMatch("mmResultLeft", roundManager.playerScore, roundManager.botScore);
    return;
  }
  const matchKind = currentMatchKind();
  const [myScoreNow, oppScoreNow] = resultScores(); // 3판2선이면 판 점수
  const expBefore = { level: profile.level, exp: profile.exp, expToNext: profile.expToNext };
  const summary = matchSummary(); // 결과창의 "이번 판 기록" — 아래에서 통계 · 피해가 비워지기 전에 잡아 둔다
  const rankResult = isRankedMatch()
    ? profile.applyRankResult(false, botRankedMatch ? [botRankPoints] : currentEnemyRankPoints, { testMatch: botRankedMatch })
    : undefined;
  flushMatchStats(); // 도중 이탈도 그때까지의 통계는 보낸다(소켓이 닫히기 전에)
  reportMatchResult({
    myScore: myScoreNow, oppScore: oppScoreNow, rankResult,
    kills: profile.killsThisMatch, deaths: profile.deathsThisMatch, reason: "forfeit", outcome: "loss",
  });
  // 신뢰도는 **어느 매치에서든** 나가면 깎인다 — 랭크전·일반 매치·봇 매치(관리자 연습 포함,
  // 사용자 확정 — "나가면 신뢰도가 깍이게 (봇 매치도)", "연습 모드도 깎음"). 시간이 지나면
  // 풀리는 큐 페널티는 예전처럼 랭크전 이탈에만 건다 — 그 동안에도 일반 매치로 신뢰도를
  // 되돌릴 수 있어야 한다(0. 설계/8. 신뢰도.md).
  const progress = profile.addForfeitResult({ queuePenalty: matchKind === "ranked", streak: countsForWinStreak(matchKind) });
  profile.recordMatchKillCount(); // 프로필 화면의 "1판 최대 킬 수"(사용자 요청) 갱신
  roundManager.forceMatchEnd();
  if (pvpMode) endPvpMatch();
  endBotRankedMatch();
  lastMatchKind = matchKind;
  // 신뢰도가 깎여 랭크전이 막혔을 수 있다 — syncTrustUI가 신뢰도 화면과 랭크전 버튼
  // 잠금(큐 페널티 포함)을 한 번에 갱신한다.
  syncTrustUI(profile);
  const saved = commitMatchResult();
  showAfterRankMotion(rankResult, () => {
    showEndScreen("bot", myScoreNow, oppScoreNow, progress, rankResult, expBefore, { matchKind, summary });
    saved.then(setEndSaveWarning);
  });
}

// ── 전적 (0. 설계/12. 전적과 관전.md) ─────────────────────────────────────────────
// 끝난 매치를 서버에 남긴다. 실시간 대전은 같은 웹소켓으로 보낸다 — 서버가 방 명단으로 내 팀을
// 알아 스코어를 A/B로 돌려 적는다. AI 일반 매치·봇 랭크 매치는 서버를 거치지 않으니 HTTP로 한 줄.
// 혼자 하는 연습 모드는 남기지 않는다(전적이 아니라 연습이다).
function matchStatusPayload() {
  return {
    sc: [roundManager.playerScore, roundManager.botScore],
    ph: roundManager.state === "timeUp" ? "active" : roundManager.state, // 판정을 기다리는 잠깐은 관전 화면에 "교전 중"으로
    cd: Math.round(roundManager.countdownLeft * 10) / 10,
    mt: Math.round(roundManager.matchTimeLeft),
  };
}

function reportMatchResult({ myScore, oppScore, reason, outcome, rankResult, kills, deaths }) {
  const result = { myScore, oppScore, kills, deaths, rpDelta: rankResult?.delta ?? null, reason, outcome };
  if (pvpMode) {
    multiplayer.sendStatus(matchStatusPayload()); // 관전 화면의 마지막 스코어
    multiplayer.sendMatchResult(result);
    return;
  }
  // 봇 매치는 이제 관리자만 한다 — 연습 모드는 예전처럼 남기지 않고, 봇 랭크 매치만 남긴다.
  if (botRankedMatch && sessionToken) {
    recordAiMatch(sessionToken, {
      ...result,
      kind: botRankedMatch ? "botRanked" : "ai",
      difficulty: DIFFICULTY_CYCLE[difficultyIndex].id,
      botRankPoints: botRankedMatch ? botRankPoints : null,
      durationSec: Math.round((performance.now() - aiMatchStartedAt) / 1000),
    }).catch(() => { /* 전적이 안 남아도 게임에는 지장 없다 */ });
  }
}

// 전적 화면 — 내 것, 그리고 친구·리더보드·매치 카드에서 고른 다른 사람 것.
let historyViewing = null;
let historyKind = "all";
async function openHistory(username = currentUsername, kind = "all") {
  if (!sessionToken || !username) return;
  historyViewing = username;
  historyKind = kind;
  setHistoryLoading(username, username === currentUsername);
  showHistory();
  try {
    const data = await fetchMatchHistory(sessionToken, username, kind);
    if (historyViewing !== username || historyKind !== kind) return; // 그 사이 다른 걸 열었다
    renderHistory(data, currentUsername, kind);
  } catch (err) {
    setHistoryError(err.message);
  }
}

setHistoryHandlers({
  openUser: (u) => openHistory(u),
  spectate: (u) => startSpectating(u),
  filter: (kind) => openHistory(historyViewing, kind),
});
onHistoryButtonClick(() => openHistory(currentUsername));
onHistoryClose(hideHistory);
onHistoryBack(() => openHistory(currentUsername));
onLeaderboardPlayerClick((u) => {
  hideLeaderboard();
  openHistory(u);
});

// ── 관전 (0. 설계/12. 전적과 관전.md) ──────────────────────────────────────────────
// 친구 목록·전적 화면의 "관전"에서 들어온다. 메뉴(로비)에서만 들어갈 수 있고, 들어가면 실시간
// 대전과 같은 basic 맵을 지어 그 위에서 선수들을 그린다. 지연(5초)은 서버가 건다.
const spectator = createSpectator({
  scene,
  camera,
  dom: renderer.domElement,
  getSpawns: () => spawns,
  setMap: (id, mapData) => {
    if (mapData) registerCustomMap(id, mapData);
    const mapId = onlineMapId(id);
    if (mapId !== currentMapId) rebuildMap(mapId);
  },
  ui: {
    show: showSpectateHud,
    hide: hideSpectateHud,
    update: updateSpectateHud,
    tags: updateSpectateTags,
    feed: addSpectateFeed,
    end: showSpectateEnd,
    lost: showSpectateLost,
  },
});
let spectateReturn = null; // 관전 전 카메라 자리·연습 봇이 보였는지 — 나올 때 되돌린다

async function startSpectating(username) {
  if (!sessionToken || appState !== "lobby" || spectator.active || player.controls.isLocked) return;
  hideFriends();
  hideClub();
  hideHistory();
  hideMenu();
  spectateReturn = { pos: camera.position.clone(), quat: camera.quaternion.clone(), botVisible: practiceBot.group.visible };
  appState = "spectate";
  rebuildMap("basic");
  practiceBot.group.visible = false;
  setHudMode("spectate");
  try {
    await spectator.start(sessionToken, username);
  } catch (err) {
    stopSpectating();
    const errors = t("spectateErrors") ?? {};
    showBanner(errors[err.message] ?? errors.not_live, 2600);
  }
}

function stopSpectating() {
  if (appState !== "spectate") return;
  spectator.stop();
  appState = "lobby";
  rebuildMap("lobby");
  if (spectateReturn) {
    camera.position.copy(spectateReturn.pos);
    camera.quaternion.copy(spectateReturn.quat);
    practiceBot.group.visible = spectateReturn.botVisible;
  }
  spectateReturn = null;
  setHudMode("lobby");
  showMenu();
  if (profile) syncProfileUI(profile);
}

onSpectateExit(stopSpectating);
onSpectatePrev(() => spectator.prev());
onSpectateNext(() => spectator.next());
onSpectateView(() => spectator.cycleView());
window.addEventListener("keydown", (e) => {
  if (appState === "spectate" && e.code === "Escape") stopSpectating();
});

// ── 1v1/2v2/3v3 실시간 대전(사용자 요청 — "2대2 및 3대3도 추가해줘") ──────────────────
// 매치메이킹 성공 시 opponents(적 팀)·teammates(내 편의 다른 사람들)를 RemotePlayer로
// 채우고, 매치가 끝나면(승패든 누군가 이탈이든) 다시 연습 모드(practiceBot 하나, 팀원
// 없음)로 되돌린다 — 결과창의 "다시 하기"/Enter는 같은 종류의 매치를 **새로 찾는다**(restartMatch,
// 끊긴 소켓으로 이어서 재시작하지 않는다).
function endPvpMatch() {
  pvpMode = false;
  hideMatchIntro();
  matchRules = NO_RANKED_RULES;
  bannedWeapons = new Set();
  series = null;
  banScreen.close();
  suggestTeammatesAsFriends(); // 아군 목록을 비우기 전에 — 추천 친구(0. 설계/11. 친구.md)
  // 2v2/3v3부터는 매치마다 RemotePlayer를 최대 5개(적 최대 3 + 팀원 최대 2) 새로 만든다 —
  // 참조만 끊고 scene에 남겨두면 매치를 반복할수록 안 보이는 메시가 계속 쌓인다.
  //
  // **연습 봇은 빼면 안 된다.** practiceBot은 매치마다 새로 만드는 게 아니라 처음 한 번만
  // 만들어 계속 쓰는 하나뿐인 객체다. 그런데 대기실(enterPvpWaitingRoom)은 pvpMode만 켜고
  // opponents는 [practiceBot] 그대로 두므로, 상대가 안 잡힌 상태에서 이 함수가 불리면
  // (관리자의 "봇과 랭크 매치", 또는 대기 중 서버 일시정지) 연습 봇이 씬에서 빠져 버린다 —
  // 아래에서 참조는 [practiceBot]으로 되돌려 놓으니 코드는 멀쩡해 보이는데 화면에서만
  // 사라진다. 실제로 "랭크전에서 봇이 안 보이는" 버그였다(사용자 지적).
  for (const rp of [...opponents, ...teammates]) {
    if (rp !== practiceBot) scene.remove(rp.group);
  }
  // 혹시 이전 버전에서 이미 빠져 있었더라도 되살린다 — 이미 자식이면 아무 일도 없다.
  scene.add(practiceBot.group);
  opponents = [practiceBot];
  teammates = [];
  mySide = "red";
  roundManager.setOpponent(opponents);
  roundManager.setMyTeam([player]);
  multiplayer.disconnect();
}

// "대전 찾기"를 누르는 그 즉시(매칭 성공 여부와 무관하게) 대전 맵으로 순간이동한다
// (사용자 확정 — "찾고 입장하기"의 2단계 클릭 대신 바로 이동). 아직 상대가 없으니
// roundManager는 건드리지 않는다 — appState가 "match"가 아니라 "pvpWaiting"인 동안은
// roundManager.update()가 안 불려서(위 animate() 참고) 라운드가 저절로 시작되지 않고,
// 그냥 빈 맵을 자유롭게 돌아다니게만 된다.
function onlineMapId(id) {
  if (typeof id === "string" && id.startsWith("custom:") && customMapData(id)) return id;
  return MAP_CYCLE.some((m) => m.id === id) ? id : "basic";
}

function enterPvpWaitingRoom() {
  setReportContext(null); // 지난 매치의 신고 대상 — 새 매치가 잡히면 다시 채운다
  appState = "pvpWaiting";
  pvpMode = true;
  rebuildMap("basic"); // 상대를 찾는 동안 돌아다니는 자리 — 실제 맵은 매치가 잡히면 서버가 정한다(beginPvpRound)
  setHudMode("pvpWaiting");
  // 얼마나 기다렸는지 HUD 맨 위에 보여준다(사용자 요청) — 무엇을 찾는 중인지도 함께.
  const size = partySearch?.teamSize ?? TEAM_SIZE_CYCLE[teamSizeIndex];
  startMatchWaitTimer(pvpMatchMode === "custom" ? t("mmRoomOpening") : `${t(pvpMatchMode === "normal" ? "modeNormal" : "modeRanked")} · ${size}v${size}`);
  requestFullscreenIfPossible();
  player.controls.lock(); // 이 클릭(사용자 제스처) 안에서 걸어야 브라우저가 허용한다
}

// 연결 실패 등으로 매칭 자체가 무산됐을 때 로비로 되돌린다.
function leavePvpWaitingRoom() {
  appState = "lobby";
  pvpMode = false;
  rebuildMap("lobby");
  setHudMode("lobby");
  stopMatchWaitTimer();
}

// 실제로 라운드를 시작한다 — 포인터가 이미 잠긴 상태여야 한다(잠금 자체는 호출부에서
// 사용자 제스처 안에 걸려 있어야 함). 맵은 enterPvpWaitingRoom에서 이미 지어 뒀다. msg는
// 서버의 matched 메시지 그대로다: { mySlot, teammates: [{username, rankPoints}, ...],
// enemyTeam: [{username, rankPoints}, ...] } — teammates는 1v1이면 빈 배열이다.
function beginPvpRound(msg) {
  preparePvpMatch(msg);
  roundManager.resetMatch();
  // "찾았습니다" 화면에서 기다리지 않고 곧장 시작한다. 대신 화면 위쪽에 "매치 성사" 카드가 잠깐 떠서 맵 미리보기 · 양 팀을
  // 보여 주고 사라진다(사용자 요청 — "잡혔을때 맵 미리보기가 뜨면서 볼수 있게. 그리고 더 세련되게") — 클릭을 막지 않는다.
  const size = msg.enemyTeam.length;
  showMatchIntro({
    mapName: currentMapName(),
    image: currentMapPreview(),
    mode: pvpMatchMode === "custom" ? t("matchIntroCustom") : pvpMatchMode === "ranked" ? t("matchIntroRanked") : t("matchIntroNormal", size),
    myTeam: [{ name: currentUsername, title: profile?.title ?? "" }, ...msg.teammates.map((tm) => ({ name: tm.username, title: tm.title ?? "" }))],
    enemyTeam: msg.enemyTeam.map((e) => ({ name: e.username, title: e.title ?? "" })),
  });
}

// 지금 맵의 이름과 미리보기 그림(src/mapPreview.js) — 그림은 맵마다 한 번만 찍는다. 맵 메이커의 맵은 같은 id라도 고쳐질 수
// 있어 다시 찍는다.
const mapPreviewCache = new Map();
function currentMapName() {
  return currentMapId ? customMapData(currentMapId)?.name ?? t("mapLabels")[currentMapId] ?? "" : "";
}
function currentMapPreview() {
  if (!currentMapId) return null;
  const custom = currentMapId.startsWith("custom:");
  if (!custom && mapPreviewCache.has(currentMapId)) return mapPreviewCache.get(currentMapId);
  const url = captureMapPreview(renderer, scene, player.bounds, { restore: () => renderer.render(scene, camera) });
  if (url && !custom) mapPreviewCache.set(currentMapId, url);
  return url;
}

// 매치 자리를 차린다 — 맵·팀·상대를 맞추고 매치 상태로 들어가되, 라운드는 아직 시작하지 않는다(밴픽이 있으면
// 밴이 끝난 뒤에 startPvpGame이 시작한다).
function preparePvpMatch(msg) {
  if (msg.mode === "ranked" || msg.mode === "normal" || msg.mode === "custom") pvpMatchMode = msg.mode;
  if (msg.mapData) registerCustomMap(msg.map, msg.mapData); // 맵 메이커의 맵은 서버가 데이터까지 함께 보낸다
  // 맵은 서버가 방마다 고른다 — 같은 방의 모두가 같은 맵에 서야 판정이 맞는다(3. 서버/match.py의 _pick_map).
  // 대기하는 동안은 기본 맵에 있었으므로, 다른 맵이 뽑혔으면 라운드를 시작하기 전에 여기서 짓는다.
  const mapId = onlineMapId(msg.map);
  if (mapId !== currentMapId) rebuildMap(mapId);
  mySlot = msg.mySlot ?? 0;
  mySide = msg.side === "B" ? "blue" : "red";
  shotSeq = 0;
  currentEnemyRankPoints = msg.enemyTeam.map((e) => e.rankPoints ?? 0);
  appState = "match";
  // 옷 색은 실제 팀 색이다 — 위쪽 점수판의 파란 팀·빨간 팀과 맞아야 누가 어느 팀인지 읽힌다. 예전엔 적이 늘
  // 빨강·팀원이 늘 파랑이라, 내가 빨간 팀이면 표기와 반대였다.
  const enemyColor = SIDE_BODY_COLOR[mySide === "red" ? "blue" : "red"];
  opponents = msg.enemyTeam.map((e) => {
    const remote = new RemotePlayer(scene, { bodyColor: enemyColor });
    remote.username = e.username;
    remote.title = typeof e.title === "string" ? e.title : ""; // 단 칭호(서버가 명단에 싣는다 — 3. 서버/match.py의 _roster_entry)
    rememberClubTag(e.username, e.clubTag); // 클럽 태그 — 점수판 · 매치 성사 카드가 "태그/ 이름"으로 그린다
    rememberFrame(e.username, e.frame); // 단 테두리 — 매치 성사 카드의 아바타에 두른다
    return remote;
  });
  teammates = msg.teammates.map((tm) => {
    const remote = new RemotePlayer(scene, { bodyColor: SIDE_BODY_COLOR[mySide], ally: true });
    remote.username = tm.username;
    remote.title = typeof tm.title === "string" ? tm.title : "";
    rememberClubTag(tm.username, tm.clubTag);
    rememberFrame(tm.username, tm.frame);
    return remote;
  });
  roundManager.setOpponent(opponents);
  roundManager.setMyTeam([player, ...teammates]);
  setHudMode("match");
  stopMatchWaitTimer(); // 상대를 찾았다 — 대기 시간 표시를 걷는다
}

// ── 밴픽 · 3판2선(사용자 확정, 0. 설계/4. 랭크 시스템.md "구역별 규칙") ──────────────────────────────
// 랭크전은 판마다 시작 전에 밴을 한다(사용자 확정, 2026-11 — 모든 랭크). 밴은 커서로 고르므로 그동안은 포인터를 풀고 "ban" 상태로 둔다 —
// 라운드 시계가 돌지 않고, 잠금이 풀려도 이탈로 치지 않는다(위 unlock 처리). 판정·마감은 서버가 한다.
// 다이아 이상은 3판2선이다 — 판이 끝날 때마다 내가 본 승자를 서버에 보고하고(sideOf), 서버가 정한 시리즈 점수를 받아
// 끝났으면 매치를 마무리하고(finishMatch), 아니면 같은 맵에서 다음 판 밴을 기다린다.
const BAN_REVEAL_MS = 2500; // 밴이 끝나고 양 팀 밴을 보여 주는 시간 — 그 뒤에 판이 시작된다
const banScreen = createBanScreen({
  onBan: (slot, weapon) => (pvpMode ? multiplayer.sendBan(slot, weapon) : botRankedBan(slot, weapon)),
  createPreview: createWeaponPreview, // 진열대의 3D 미리보기 — 상점과 같은 것
  renderThumbnails: renderWeaponThumbnails, // 무기 카드 그림 — 상점 카드와 같은 것
});

const mySideLetter = () => (mySide === "blue" ? "B" : "A");
const enemySideLetter = () => (mySide === "blue" ? "A" : "B");

function startBanPhase({ game, seconds }) {
  appState = "ban";
  firing = false;
  bannedWeapons = new Set();
  hideBanner();
  if (player.controls.isLocked) player.controls.unlock();
  banScreen.open({
    game,
    bestOf: matchRules.bestOf,
    seconds,
    slotWeapons: slotWeaponIds(),
    me: currentUsername,
    team: [currentUsername, ...teammates.map((tm) => tm.username)],
    // 맵은 매치가 잡힐 때(봇 랭크전은 시작할 때) 랭크 맵 다섯 중 무작위로 이미 정해져 있다 — 밴하면서 미리 본다(사용자 요청 —
    // "잡혔을때 맵 미리보기가 뜨면서 볼수 있게"). 머리에 그 맵을 하늘에서 찍은 그림이 깔린다.
    mapName: currentMapName(),
    mapImage: currentMapPreview(),
  });
}

// 밴이 끝나 판을 시작한다(첫 판이든 3판2선의 다음 판이든) — 라운드 점수·시계는 판마다 새로, 맵은 그대로다.
function startPvpGame() {
  banScreen.close();
  appState = "match";
  setHudMode("match");
  roundManager.resetMatch();
  const label = series ? t("seriesGameStart", series.game, series.wins[mySideLetter()], series.wins[enemySideLetter()]) : "";
  relockAfterBan(label);
}

// 밴이 끝나면 클릭 없이 바로 조작된다(사용자 요청 — "랭크전도 누르면 시작 X, 바로 시작"). 예전엔 밴 화면이 커서를 쓰느라 포인터
// 잠금을 풀어 둔 채로 판이 시작돼 "화면을 클릭하면 조작"을 한 번 더 눌러야 했다(일반 매치는 밴이 없어 바로 시작한다). 잠금을
// 게임 스스로 풀었으니(exitPointerLock) 브라우저가 클릭 없이 다시 잠그는 것을 허락한다. Esc로 직접 풀었을 때처럼 막히면 예전처럼
// 클릭 안내를 띄운다.
function relockAfterBan(label = "") {
  if (!player.controls.isLocked) {
    try {
      player.controls.domElement.requestPointerLock()?.catch?.(() => {});
    } catch {
      // 막혔다 — 아래에서 클릭 안내로 넘어간다
    }
  }
  setTimeout(() => {
    if (appState !== "match") return;
    if (player.controls.isLocked) {
      if (label) showBanner(label, 2200);
    } else {
      promptClickToPlay(label);
    }
  }, 250);
}

// 잠금이 풀린 채 판이 시작됐으면 "클릭하면 조작" 안내를 띄운다(위 document 클릭이 잠근다). 잠겨 있으면 앞말만 잠깐.
function promptClickToPlay(prefix = "") {
  if (player.controls.isLocked) {
    if (prefix) showBanner(prefix, 2200);
    return;
  }
  clickToPlayHintShown = true;
  showBanner(prefix ? `${prefix} · ${t("clickToPlayHint")}` : t("clickToPlayHint"), MATCH.countdownTime * 1000);
}

multiplayer.onBanStart((msg) => {
  if (!pvpMode || !matchRules.bans) return;
  if (series) series.game = msg.game;
  startBanPhase(msg);
});
multiplayer.onBanUpdate((msg) => {
  if (appState === "ban") banScreen.update(msg.teamBans);
});
multiplayer.onBanDone((msg) => {
  if (appState !== "ban") return;
  const bans = msg.bans ?? {};
  bannedWeapons = new Set(Object.values(bans).flatMap((team) => Object.values(team ?? {}).map((b) => b.weapon)));
  banScreen.reveal(bans[mySideLetter()], bans[enemySideLetter()]);
  const game = msg.game;
  setTimeout(() => {
    // 그 사이 매치가 끝났으면(상대가 나갔다 등) 시작하지 않는다.
    if (appState === "ban" && pvpMode && (!series || series.game === game)) startPvpGame();
  }, BAN_REVEAL_MS);
});

// 3판2선의 한 판이 끝났다 — 내가 본 승자를 보고하고 서버의 판정을 기다린다(보상은 시리즈가 끝날 때 한 번).
function reportSeriesGame(winner) {
  const side = winner === "player" ? mySideLetter() : winner === "bot" ? enemySideLetter() : null;
  multiplayer.sendGameEnd(series.game, side);
  if (player.controls.isLocked) player.controls.unlock(); // 다음 판 밴은 커서로 고른다
  const key = winner === "player" ? "seriesGameWon" : winner === "bot" ? "seriesGameLost" : "seriesGameDraw";
  showBanner(`${t(key, series.game)} · ${t("seriesWaiting")}`, 6000);
}

multiplayer.onSeries((msg) => {
  if (!series || !pvpMode) return;
  series.wins = { A: msg.wins?.A ?? 0, B: msg.wins?.B ?? 0 };
  const mine = series.wins[mySideLetter()];
  const theirs = series.wins[enemySideLetter()];
  if (!msg.over) {
    const key = msg.winner === mySideLetter() ? "seriesGameWon" : msg.winner ? "seriesGameLost" : "seriesGameDraw";
    showBanner(`${t(key, msg.game)} · ${t("seriesScore", mine, theirs)}`, (msg.breakSeconds ?? 4) * 1000);
    return;
  }
  const winner = msg.seriesWinner === mySideLetter() ? "player" : msg.seriesWinner ? "bot" : "draw";
  finishMatch(winner, mine, theirs, { series: true });
});

// 결과에 쓰는 점수 — 3판2선이면 판 점수(예: 2 : 1), 아니면 라운드 점수.
function resultScores() {
  if (!series) return [roundManager.playerScore, roundManager.botScore];
  return [series.wins[mySideLetter()], series.wins[enemySideLetter()]];
}

// 로비에서 Enter를 누르면 봇 연습 매치를 시작한다 — 이미 포인터락 상태라 재잠금은 필요 없고,
// 걷던 자리에서 곧바로 매치 맵으로 장면만 바뀐다. M키로 골라 둔 맵(MAP_CYCLE[mapIndex])을
// 그대로 쓴다 — 예전엔 여기서 "basic"을 그대로 박아 둬서, M으로 다른 맵을 골라 로비를
// 걸어다녀도 실제 매치는 항상 기본 맵에서 시작되는 버그가 있었다(발견 즉시 수정). 연습
// 모드는 항상 1대1(practiceBot 하나)이다 — 팀 연습은 범위 밖(사용자 요청은 랭크전 2v2/3v3).
// 랭크 단계가 바뀌었으면 전환 모션을 먼저 재생하고 그 뒤에 show()를 부른다. 안 바뀌었으면
// 곧바로 부른다 — 평범한 매치마다 모션이 끼어들면 금세 성가셔진다.
// 매치가 끝날 때마다(승패·이탈·상대 퇴장 전부) 부른다 — 방금 바뀐 점수를 **그 자리에서**
// 반영하고, 서버에 실제로 저장됐는지까지 확인한다(사용자 지적 — "게임이 끝난 순간, 점수는
// 즉각 반영되도록, 새로고침해도 안 사라지게").
//
//   - syncProfileUI: 시작 메뉴의 랭크 패널·사다리·경험치 바를 지금 값으로 다시 그린다.
//     예전엔 결과창을 닫고 Esc로 메뉴에 돌아갈 때까지(main.js의 unlock 처리) 안 갱신돼서,
//     메뉴에 뜬 랭크가 한 판 전 값으로 남아 있었다.
//   - flushSave: profile.js의 저장 큐가 이번 매치의 변화를 PUT 하나로 합쳐 보내고, 그게
//     서버에 닿을 때까지 기다린다. 기다리는 동안 게임은 멈추지 않는다(await 하지 않는다).
//
// 저장은 **지금 바로** 시작한다 — 랭크 전환 모션(최대 몇 초)이 끝나기를 기다리면 그
// 사이에 새로고침한 플레이어가 점수를 잃는다. 반대로 성공/실패를 결과창에 알리는 건
// 결과창이 뜬 **뒤**여야 한다(showEndScreen이 경고 줄을 다시 숨기므로). 그래서 이 함수는
// 저장 Promise만 돌려주고, 부르는 쪽이 결과창을 띄운 다음 setEndSaveWarning으로 넘긴다.
function commitMatchResult() {
  syncProfileUI(profile);
  // 랭크 포인트가 바뀌었으면 등수도 바뀐다 — 저장이 끝난 뒤에 받아야 서버가 새 점수로
  // 정렬한 등수를 준다. 기다리지 않고, 받으면 그때 다시 그린다.
  const saved = profile.flushSave();
  latestPositionRefresh = saved.then(() => refreshMyRankPosition());
  latestPositionRefresh.then(() => {
    if (profile) syncProfileUI(profile);
  });
  return saved;
}
// 매치 뒤 새 등수를 받는 중인 Promise — 엘리트 승급 · 강등 모션이 새 등수를 기다릴 때 쓴다(아래 eliteAwareTransition).
let latestPositionRefresh = Promise.resolve();

// 엘리트 ↔ 프로 · 듀얼 전환 모션(사용자 요청 — "엘리트에서 프로 또는 듀얼로 떨어질때 강등 모션, 프로에서 엘리트로 오르는 승급
// 모션, 듀얼에서 엘리트로 오르는 승급 모션도 추가 좀"). 엘리트는 점수만이 아니라 **리더보드 등수**(5000점 이상 · 상위 100위)로
// 정해져서, 점수만 보는 rankTransition(ranks.js)으로는 잡히지 않았다. 매치 전 등수로 본 표시 랭크와, 저장이 끝난 뒤 서버가 다시
// 정렬한 새 등수로 본 표시 랭크를 견줘 엘리트가 되었거나 잃었으면 그 모션을 띄운다(프로 1위 밖으로 밀려 보이던 듀얼 5에서 바로
// 엘리트가 되는 것도 같다). 매치 전후 둘 다 5000점 아래면 엘리트와 상관없으니 기다리지 않고 점수 판정 그대로 간다. 새 등수는
// 2.5초까지만 기다린다 — 그 안에 못 받으면 점수 판정으로 넘어간다.
async function eliteAwareTransition(rankResult) {
  const tr = rankResult?.transition ?? null;
  const after = Number(rankResult?.rankPoints);
  const before = after - Number(rankResult?.delta ?? 0);
  if (!rankResult || !Number.isFinite(after) || !Number.isFinite(before)) return tr;
  if (Math.max(before, after) < ELITE.minRp) return tr;
  const fromDisplay = getDisplayRankInfo(before, getMyRankPosition());
  await Promise.race([latestPositionRefresh, new Promise((resolve) => setTimeout(resolve, 2500))]);
  const toDisplay = getDisplayRankInfo(after, getMyRankPosition());
  if (fromDisplay.elite === toDisplay.elite) return tr;
  return { kind: toDisplay.elite ? "rankUp" : "rankDown", from: fromDisplay, to: toDisplay };
}

function showAfterRankMotion(rankResult, show) {
  eliteAwareTransition(rankResult).then((tr) => {
    if (!tr) {
      show();
      return;
    }
    playRankMotion(tr.kind, tr.from, tr.to).then(show);
  });
}

// 관리자가 대기 화면에서 "봇과 랭크 매치"를 누르면 — 대기열에서 빠지고(진짜 상대가
// 잡히면 둘이 겹친다) 봇 하나와 랭크 매치를 시작한다. 연습 매치와 같은 준비 과정에
// botRankedMatch만 켜 두는 구조라, 라운드 진행·결과창은 전부 기존 경로를 그대로 탄다.
function startBotRankedMatch() {
  if (!profile?.isAdmin) return; // 버튼 자체가 관리자에게만 보이지만 한 번 더 막는다
  hideMatchmaking();
  stopMatchWaitTimer(); // 기다리기를 그만두고 봇과 시작한다
  if (pvpMode) endPvpMatch();
  botRankedMatch = true;
  // 고른 봇 랭크를 지금 고정한다 — 매치가 끝날 때 다시 물으면 그 사이 바뀐 내 점수를
  // 기준으로 계산돼 "고른 차이"와 어긋난다.
  botRankPoints = botRankPointsFor(profile);
  // 봇 랭크전도 사람과 하는 랭크전과 같은 규칙이다(사용자 확정 — "총 밴픽할 수 있게, AI랑 해도", "티어대로 똑같이") —
  // 높은 쪽 랭크의 밴픽 · 3판2선을 따르고, 맵은 랭크 맵 다섯 중 무작위로 정해진다("랭크전은 매치 시작전에 랜덤으로 맵이
  // 정해져. 그 5개 중에"). 사람과 할 때는 서버가 같은 일을 한다(3. 서버/match.py).
  matchRules = rankedRulesFor(maxRankPoints(profile.rankPoints, botRankPoints));
  series = matchRules.bestOf > 1 ? { game: 1, wins: { A: 0, B: 0 } } : null;
  bannedWeapons = new Set();
  const rankedMaps = MAP_CYCLE.filter((m) => !m.normalOnly);
  botRankedMap = rankedMaps[Math.floor(Math.random() * rankedMaps.length)].id;
  startPracticeMatch();
  if (appState !== "ban") player.controls.lock();
}

// 봇 랭크전이 끝났다(마쳤든 나갔든) — 규칙 · 시리즈 · 밴을 거둔다.
function endBotRankedMatch() {
  if (botBan) clearTimeout(botBan.timer);
  botBan = null;
  if (botRankedMatch && !pvpMode) {
    matchRules = NO_RANKED_RULES;
    series = null;
    bannedWeapons = new Set();
    banScreen.close();
  }
  botRankedMatch = false;
}

// ── 봇 랭크전의 밴픽 · 3판2선 — 서버 대신 게임이 판정한다(사람과 할 때의 규칙과 같다, 위 "밴픽 · 3판2선") ──
function startBotRankedBan() {
  const game = series?.game ?? 1;
  botBan = { game, mine: {}, timer: setTimeout(finishBotRankedBan, (RANKED_RULES.banSeconds + 0.5) * 1000) };
  startBanPhase({ game, seconds: RANKED_RULES.banSeconds });
}
function botRankedBan(slot, weapon) {
  if (!botBan) return;
  if (!botBan.mine[slot] && slotWeaponIds()[slot]?.includes(weapon)) botBan.mine[slot] = { weapon, by: currentUsername };
  banScreen.update({ ...botBan.mine });
  if (Object.keys(botBan.mine).length === 3) finishBotRankedBan();
}
// AI의 밴 — 슬롯마다 하나, 내가 랭크전에서 쓸 수 있는 무기(가진 무기 + 시즌 무료 무기) 가운데서 고른다. 아무거나 밴하면
// 내가 갖지도 않은 무기를 밴하는 일이 잦아 밴이 아무 의미가 없다.
function botRankedBanPick(slot) {
  const slots = slotWeaponIds();
  const free = seasonFreeWeapons(slots)[slot];
  const usable = slots[slot].filter((id) => profile.isUnlocked(id) || id === free);
  const pool = usable.length ? usable : slots[slot];
  return pool[Math.floor(Math.random() * pool.length)];
}
function finishBotRankedBan() {
  if (!botBan) return;
  clearTimeout(botBan.timer);
  const slots = slotWeaponIds();
  const mine = { ...botBan.mine };
  for (const slot of [1, 2, 3]) {
    if (!mine[slot]) mine[slot] = { weapon: slots[slot][Math.floor(Math.random() * slots[slot].length)], by: null, auto: true };
  }
  const ai = {};
  for (const slot of [1, 2, 3]) ai[slot] = { weapon: botRankedBanPick(slot), by: "AI" };
  const game = botBan.game;
  botBan = null;
  bannedWeapons = new Set([...Object.values(mine), ...Object.values(ai)].map((b) => b.weapon));
  banScreen.reveal(mine, ai);
  setTimeout(() => {
    if (appState === "ban" && botRankedMatch && !pvpMode && (!series || series.game === game)) startBotRankedGame();
  }, BAN_REVEAL_MS);
}
function startBotRankedGame() {
  banScreen.close();
  appState = "match";
  setHudMode("match");
  setPracticeBotWeapon();
  roundManager.resetMatch();
  relockAfterBan(series ? t("seriesGameStart", series.game, series.wins.A, series.wins.B) : "");
}
// 3판2선의 한 판이 끝났다 — 시리즈 점수를 매기고, 끝났으면 매치를 마무리하고 아니면 4초 쉬고 다음 판 밴을 한다(맵은 그대로).
function botRankedSeriesGame(winner) {
  if (winner === "player") series.wins.A += 1;
  else if (winner === "bot") series.wins.B += 1;
  const mine = series.wins.A;
  const theirs = series.wins.B;
  if (mine >= 2 || theirs >= 2 || series.game >= 3) {
    finishMatch(mine > theirs ? "player" : theirs > mine ? "bot" : "draw", mine, theirs, { series: true });
    return;
  }
  if (player.controls.isLocked) player.controls.unlock(); // 다음 판 밴은 커서로 고른다
  const key = winner === "player" ? "seriesGameWon" : winner === "bot" ? "seriesGameLost" : "seriesGameDraw";
  showBanner(`${t(key, series.game)} · ${t("seriesScore", mine, theirs)}`, 4000);
  const next = ++series.game;
  setTimeout(() => {
    if (botRankedMatch && !pvpMode && series?.game === next) startBotRankedBan();
  }, 4000);
}

// 연습 모드 봇이 들 무기 — 매치마다 바꿔서 여러 총을 상대해 보게 한다(사용자 요청 —
// "실제 총 들고 플레이어 처럼 쏘게"). 손에 든 모습과 발사음까지 그 무기로 바뀐다.
// 데미지·연사·탄창은 전부 그 무기의 config.js 수치를 그대로 쓴다.
const BOT_WEAPON_POOL = ["assaultRifle", "burstRifle", "sniper", "shotgun", "spray"];

function startPracticeMatch() {
  // 봇과 붙는 매치는 관리자 전용이다(사용자 요청 — "다른 계정들을 봇 매치 못함"). 부르는 쪽
  // (로비 Enter·봇 랭크 매치·다시 하기)이 이미 가려 부르지만 한 번 더 막는다.
  if (!profile?.isAdmin) return;
  setReportContext(null); // 봇은 신고할 대상이 아니다
  appState = "match";
  mySide = "red";
  aiMatchStartedAt = performance.now();
  opponents = [practiceBot];
  // 매치마다 무기를 새로 골라 준다 — 늘 소총만 상대하지 않게.
  setPracticeBotWeapon();
  teammates = [];
  mySlot = 0;
  roundManager.setOpponent(opponents);
  roundManager.setMyTeam([player]);
  rebuildMap(botRankedMatch ? botRankedMap : MAP_CYCLE[mapIndex].id);
  setHudMode("match");
  // 봇 랭크전에 밴이 있으면 판을 바로 시작하지 않고 밴부터 한다(위 startBotRankedMatch).
  if (botRankedMatch && matchRules.bans) {
    startBotRankedBan();
    return;
  }
  roundManager.resetMatch();
}

// 연습 봇의 무기 — 밴된 무기는 들지 않는다(봇 랭크전).
function setPracticeBotWeapon() {
  const pool = BOT_WEAPON_POOL.filter((id) => !bannedWeapons.has(id));
  const list = pool.length ? pool : ["assaultRifle"];
  practiceBot.setWeapon(list[Math.floor(Math.random() * list.length)]);
}

// msg.from(상태/사망을 보고한 사람의 username)으로 적 팀·내 팀원 중 누구 얘기인지 찾는다 —
// 2v2/3v3부터는 상대가 한 명이 아니라 꼭 필요하다. 못 찾으면(예: 막 나간 사람의 늦게 도착한
// 메시지) undefined — 옵셔널 체이닝으로 조용히 무시된다.
function findRemoteByUsername(username) {
  return opponents.find((e) => e.username === username) ?? teammates.find((tm) => tm.username === username);
}

multiplayer.onOpponentState((msg) => {
  const remote = findRemoteByUsername(msg.from);
  if (!remote?.applyNetworkState) return;
  remote.applyNetworkState(msg);
  const shots = remote.noteShots(msg.f);
  if (shots > 0) onRemoteShots(remote, shots);
});
multiplayer.onOpponentGrenade((msg) => {
  if (msg.skin === "stopper" || msg.skin?.startsWith?.("stopper:")) { // 스토퍼 올가미 — 수류탄 중계를 같이 쓴다(pos = 던진 사람 손, vel = 방향 × 밧줄 길이, skin = "stopper:스킨")
    startRemoteLasso(msg);
    return;
  }
  launchGrenade(
    new THREE.Vector3(...msg.pos), new THREE.Vector3(...msg.vel), grenadeStyle(msg.skin), true,
  );
});
multiplayer.onOpponentBomb((msg) => {
  if (activeGrenades.filter((g) => g.bomb && g.remote).length >= MAX_REMOTE_ROCKETS) return;
  launchBomb(new THREE.Vector3(...msg.pos), new THREE.Vector3(...msg.vel), bombStyle(msg.skin), true);
});
multiplayer.onOpponentC4((msg) => {
  if (activeC4.filter((bomb) => bomb.remote).length >= MAX_REMOTE_BOMBS) return;
  const skin = SKINS.some((s) => s.id === msg.skin && s.weaponId === "c4") ? msg.skin : null; // 받는 쪽은 스킨 id를 믿지 않는다
  setC4(new THREE.Vector3(...msg.pos), msg.dir[0], msg.dir[2], skin, true, { id: msg.id, owner: msg.from });
});
// 다른 사람이 깐 바늘 — 같은 자리에 같은 바늘이 오르내린다(찔렀는지는 깐 쪽이 판정해 hit로 보낸다).
multiplayer.onOpponentNeedle((msg) => {
  if (activeNeedles.filter((n) => n.remote).length >= MAX_REMOTE_NEEDLES) return;
  const normal = new THREE.Vector3(...msg.dir);
  if (normal.lengthSq() < 0.25) return;
  const pos = new THREE.Vector3(...msg.pos);
  setNeedle(pos, normal, { remote: true, id: msg.id, owner: msg.from });
  const sp = spatialFor(pos); // 가까이서 깔면 그 자리에서 "철컥" — 소리로도 알아챌 수 있게
  if (sp.distance < 40) playWeaponFire("needle", { ...sp, volume: 0.7 });
});
// 다른 사람이 깐 지뢰를 누군가 밟았다 — 깐 쪽이 판정해 알려 온다. 피해는 따로 hit로 온다.
multiplayer.onOpponentC4Boom((msg) => {
  const i = activeC4.findIndex((mine) => mine.remote && mine.owner === msg.from && mine.id === msg.id);
  if (i === -1) return;
  const [mine] = activeC4.splice(i, 1);
  detonateC4(mine);
});
multiplayer.onOpponentRocket((msg) => {
  if (activeRockets.filter((r) => r.remote).length >= MAX_REMOTE_ROCKETS) return;
  const dir = new THREE.Vector3(...msg.dir);
  if (dir.lengthSq() < 0.01) return; // 받는 쪽이 정규화한다 — 0 벡터면 어디로도 못 날아간다
  dir.normalize();
  const shooter = findRemoteByUsername(msg.from);
  launchRocket(new THREE.Vector3(...msg.pos), dir, rocketStyle(msg.skin), { fromEnemy: !teammates.includes(shooter) });
});

// 서버가 target(나)에게만 중계하므로 늘 내 얘기다. msg.from은 날 맞힌 사람 — 내가
// 죽으면 그 이름을 killer로 되보고해 처치가 정확히 그 사람에게만 잡히게 한다.
multiplayer.onOpponentHit((msg) => {
  // 바늘(needle)에 찔렸다 — 아군의 바늘(friendly)이면 누구의 처치 · 도움도 아니고 붕대도 끊지 않는다(상대가 쏜 게 아니다).
  if (msg.needle) playNeedleStab({ distance: 0, pan: 0 });
  damageLocalPlayer(msg.amount, msg.friendly ? null : msg.from, msg.st);
  if (msg.root) rootLocalPlayer(msg.root); // 스토퍼(밧줄)에 맞았다 — 그 자리에 묶인다
});
// 서버가 정한 내 사망 시각 — 다른 사람들도 같은 값을 받는다. 그 사이 되살아났으면(다음 라운드) 지난 판 소식이다.
// 다른 사람의 "제한시간이 끝난 순간의 체력"(위 timeUpHpOf) — 몇 번째 라운드 것인지와 함께 그 사람에게 붙여 둔다.
multiplayer.onOpponentTimeUp((msg) => {
  const who = findRemoteByUsername(msg.from);
  if (who && Number.isInteger(msg.round) && typeof msg.hp === "number") who.timeUpReport = { round: msg.round, hp: msg.hp };
});

multiplayer.onDeathAt((msg) => {
  if (!player.alive && typeof msg.at === "number") player.deathAt = msg.at;
});

// 라운드가 끝날 때 다른 사람이 보낸 자기 기록 — 상세 정보 표의 그 사람 줄을 채운다.
multiplayer.onOpponentRoundStats((msg) => {
  board.applyRemote(msg.from, msg);
  refreshScoreboard();
});

multiplayer.onOpponentDeath((msg) => {
  const dead = findRemoteByUsername(msg.from);
  dead?.reportDeath?.(msg.at);
  // 도움 — 막타는 아니지만 그 라운드에 그 적을 맞힌 사람. 죽은 사람이 자기를 맞힌 사람들을 함께 보고한다.
  if (opponents.includes(dead) && msg.killer !== profile.username && Array.isArray(msg.assists) && msg.assists.includes(profile.username)) {
    board.addMine("assists");
  }
  // 적이 쓰러지는 소리(사용자 요청) — 누가 잡았든 **적이 죽으면** 난다. 내 팀원이 죽은
  // 것까지 같은 소리를 내면 "잡았다"는 신호로 오해된다.
  if (dead && opponents.includes(dead)) {
    playDeathSound(spatialFor(dead.group.position));
  }
  // 처치 이펙트 — 막타가 내 것이면 그 무기에 낀 스킨, 남의 것이면 그 사람이 들고 있는 스킨(위치 보고의 sk)으로 그린다.
  if (dead?.group) {
    const killerSkin = msg.killer === profile.username ? equippedSkin(lastHitWeaponId) : findRemoteByUsername(msg.killer)?.skinId;
    killFlourish(dead.group.position, killerSkin);
  }
  // 적이 죽었고 **그 막타가 내 것일 때만** 내 처치로 센다. 예전엔 적이 누구 손에 죽었든
  // 전부 내 킬로 셌는데(1v1에선 죽일 수 있는 사람이 나뿐이라 결과가 같았다), 2v2/3v3에서는
  // 팀원이 잡은 적까지 내 처치가 돼 버린다 — 처치 수가 그대로 경험치가 되면서(사용자 확정)
  // 그냥 둘 수 없는 차이가 됐다. killer는 죽은 사람이 직접 보고한 "날 맞힌 마지막 사람"이다
  // (multiplayer.js의 sendDeath 참고). killer가 없는 옛 클라이언트/자해 사망은 세지 않는다.
  if (opponents.includes(dead) && msg.killer === profile.username) {
    if (!isCustomMatch()) profile.addKill(lastHitWeaponId);
    board.addMine("kills");
    noteKill(lastHitWasHead);
    roundKills += 1;
    profile.passOnKill({
      weaponId: lastHitWeaponId,
      isHead: lastHitWasHead,
      alive: player.alive,
      myHp: player.hp,
      distance: dead.group ? camera.position.distanceTo(dead.group.position) : 0,
    });
  }
});

multiplayer.onOpponentLeft((msg) => {
  if (!pvpMode) return;
  firing = false;
  // 아직 판이 시작되기 전(대기실)에 누가 나갔다 — 잡히는 순간 곧바로 시작하므로(아래 onMatched) 드물다.
  // 판이 시작되지도 않았으니 승패·랭크 포인트를 매기지 않고 취소만 한다. 예전엔 여기서도
  // 아래 결과 처리를 그대로 타서, 들어가 보지도 못한 판이 패배(랭크전이면 점수 하락)로 남았다.
  // 밴 중("ban")에 나간 건 이미 잡힌 매치에서 나간 것이라 아래 결과 처리를 탄다.
  if (appState === "pvpWaiting") {
    hideMatchmaking();
    endPvpMatch();
    leavePvpWaitingRoom();
    if (!player.controls.isLocked) showMenu();
    showBanner(t("matchCancelledBeforeStart"), 2200);
    return;
  }
  // 판을 "끝남"으로 먼저 못 박는다 — 아래 player.controls.unlock()이 포인터 잠금을 풀면 "unlock"
  // 처리(위)가 appState가 "match"이고 판이 안 끝났으면 **도중 이탈(forfeitMatch)**로 본다. 예전엔
  // 이걸 안 해서, 상대가 나가 이긴 사람의 결과창이 곧바로 "패배 · 경험치 0"으로 뒤집혔다 —
  // 이제는 어느 매치든 이탈하면 신뢰도가 깎이니 남은 사람의 신뢰도까지 깎였을 것이다.
  roundManager.forceMatchEnd();
  banScreen.close(); // 밴 중에 나갔으면 밴 화면도 걷는다
  // 결과에 남길 점수 — 3판2선이면 판 점수(resultScores). endPvpMatch가 시리즈를 지우기 전에 잡아 둔다.
  const [myScoreNow, oppScoreNow] = resultScores();
  // 2v2/3v3부터는 "상대"가 아니라 적이든 내 팀원이든 누구나 나갈 수 있다 — 단순화를 위해
  // 누구든 한 명이라도 나가면 그 자리에서 매치를 끝낸다(인원이 모자란 채로 계속하는
  // 처리는 범위 밖). 나간 사람이 적이면 승리, 내 팀원이면 패배로 본다 — 1v1에서는 나갈 수
  // 있는 사람이 항상 적이라 예전과 똑같이 "상대가 나가면 승리"가 된다.
  const leaverWasEnemy = opponents.some((e) => e.username === msg.username);
  if (isCustomMatch()) {
    finishCustomMatch("mmResultOpponentLeft", roundManager.playerScore, roundManager.botScore);
    return;
  }
  const expBefore = { level: profile.level, exp: profile.exp, expToNext: profile.expToNext };
  const matchKills = profile.killsThisMatch;
  const matchDeaths = profile.deathsThisMatch;
  const summary = matchSummary(); // 결과창의 "이번 판 기록" — 아래에서 통계 · 피해가 비워지기 전에 잡아 둔다
  // 3점이 나오기 전에 끊긴 매치라 스코어 표(3:0 … 0:3)를 쓸 수 없다 — 제한시간 종료와
  // 같은 "우세 25 / 열세 10" 기준으로 준다(설계 결정). 남은 쪽이 상대 퇴장만으로 완승
  // 100을 받으면 고의 퇴장을 악용할 여지가 생긴다.
  // 랭크전이면 경험치는 없다(위 onMatchEnd와 같은 규칙) — endPvpMatch 전이라 isRankedMatch()가 아직 맞다.
  const progress = profile.addMatchResult({
    won: leaverWasEnemy,
    myScore: myScoreNow,
    oppScore: oppScoreNow,
    timedOut: true,
    teamMode: isTeamMatch(),
    ranked: isRankedMatch(),
    opponentLeft: true,
    streak: countsForWinStreak(),
  });
  profile.recordMatchKillCount(); // 프로필 화면의 "1판 최대 킬 수"(사용자 요청) 갱신
  const matchKind = currentMatchKind();
  const rankResult = isRankedMatch() ? profile.applyRankResult(leaverWasEnemy, currentEnemyRankPoints) : undefined;
  // 전적 — 서버가 이미 "이탈"로 닫아 뒀다(match.py의 _cleanup). 스코어와 내 처치·RP만 채운다.
  reportMatchResult({
    myScore: myScoreNow, oppScore: oppScoreNow, rankResult,
    kills: matchKills, deaths: matchDeaths, reason: "left", outcome: leaverWasEnemy ? "win" : "loss",
  });
  showBanner(t("opponentLeft"), 1500);
  // 여기는 랭크 전환 모션을 띄우지 않는다(기존 동작 그대로) — 결과창이 바로 뜨므로
  // 저장 결과도 그 뒤에 바로 반영한다.
  const saved = commitMatchResult();
  lastMatchKind = matchKind;
  showEndScreen(leaverWasEnemy ? "player" : "bot", myScoreNow, oppScoreNow, progress, rankResult, expBefore, { matchKind, summary });
  saved.then(setEndSaveWarning);
  player.controls.unlock();
  endPvpMatch();
});

// 관리자가 서버를 일시정지하면(관리자 페이지, 사용자 요청) 지금 대기열/대전 중인 모든
// 연결이 받는다 — 매치를 안전하게 정리하고 점검 화면을 띄운다. appState를 "lobby"로
// 먼저 바꿔 두는 이유는, 아래 unlock()이 쏘는 "unlock" 이벤트 리스너가 appState가
// "match"면 패배(forfeitMatch)로 처리해 버리기 때문이다 — 이건 플레이어 잘못이 아니라
// 관리자 조치이므로 패배 처리하면 안 된다.
// 대전 서버와의 연결이 끊겼다(서버 재시작 · 업데이트 배포 · 인터넷 끊김) — 서버는 이미 나를 나간 사람으로 처리했다(3. 서버/
// match.py의 _cleanup — 상대는 "상대가 나갔습니다"로 이긴다). 예전엔 화면이 이를 몰라, 대기 중이면 영영 "찾는 중"에 머물고
// 매치 중이면 멈춘 상대를 앞에 두고 라운드 · 매치 제한시간(최대 10분)이 끝날 때까지 혼자 남았다. 창을 닫고 나간 것과 같이
// 결과는 매기지 않고, 로비로 돌려보낸 뒤 알린다. 이미 끝난 매치(결과창)는 건드리지 않는다.
multiplayer.onClosed(() => {
  if (!pvpMode || (appState === "match" && roundManager.state === "matchEnd")) return;
  firing = false;
  partySearch = null;
  hideMatchmaking();
  // 아래에서 포인터 잠금을 풀 때 "unlock" 처리가 도중 이탈(forfeitMatch)로 보지 않게 판을 먼저 끝낸다.
  if (appState === "match") roundManager.forceMatchEnd();
  endPvpMatch();
  if (pvpMatchMode === "custom") pvpMatchMode = "ranked";
  appState = "lobby";
  stopMatchWaitTimer();
  rebuildMap("lobby");
  setHudMode("lobby");
  roundManager.resetMatch(); // 다음에 들어올 때 끊긴 판의 점수가 남아 있지 않게(leaveToLobby와 같다)
  if (player.controls.isLocked) player.controls.unlock(); // "unlock" 처리가 시작 메뉴를 띄운다
  else {
    showMenu();
    syncProfileUI(profile);
  }
  showBanner(t("matchConnectionLost"), 3500);
});

onReportSubmit((report) => reportPlayer(sessionToken, report));

multiplayer.onServerPaused((msg) => {
  firing = false;
  if (pvpMode) endPvpMatch();
  appState = "lobby";
  rebuildMap("lobby");
  setHudMode("lobby");
  if (player.controls.isLocked) player.controls.unlock();
  hideMatchmaking();
  showPauseOverlay(msg.message);
});

// 이미 맵에 들어와 기다리던 중이므로(enterPvpWaitingRoom), 클릭 한 번 없이 그 자리에서 곧장 라운드가 시작된다.
//
// 대기 중 Esc를 눌러 잠금이 풀려 있어도 "입장" 화면 없이 곧바로 시작한다(사용자 확정 — "잡혔으면 입장하기 그딴건
// 안뜨고, 바로 이동되게, 그래야 평등하니"). 예전엔 클릭할 때까지 이 화면만 라운드를 시작하지 않아, 상대 화면에서는
// 라운드가 먼저 흐르고 점수·시간이 어긋났다(검수 체크리스트 02). 브라우저는 클릭 없이 마우스를 잡지 못하므로 조작만
// 클릭 뒤에 된다 — 그 사이에도 카운트다운(무기 선택 10초)은 상대와 똑같이 흐른다. 클릭은 아래 document 클릭이 받는다.
let clickToPlayHintShown = false;
multiplayer.onMatched((msg) => {
  const arrivedAt = performance.now(); // 아래 catchUpCountdown — 맵을 짓느라 흐른 시간을 잰다
  partySearch = null; // 방으로 찾던 중이었다면 찾기는 여기서 끝난다(방은 남는다)
  hidePartyToast();
  hideMatchmaking();
  // 구역 규칙 — 랭크전은 밴부터(msg.ban), 다이아 이상은 3판2선이다(위 "밴픽 · 3판2선").
  matchRules = msg.rules ?? NO_RANKED_RULES;
  series = matchRules.bestOf > 1 ? { game: 1, wins: { A: 0, B: 0 } } : null;
  bannedWeapons = new Set();
  // 결과창의 "신고"(0. 설계/22. 신고.md) — 전적에 남는 랭크전 · 일반 매치만. 맵 메이커 대전은 전적이 없어 신고할 매치가 없다.
  setReportContext(msg.mode === "custom" || typeof msg.matchId !== "string" ? null : {
    matchId: msg.matchId,
    players: [
      ...msg.enemyTeam.map((e) => ({ username: e.username, ally: false })),
      ...msg.teammates.map((tm) => ({ username: tm.username, ally: true })),
    ],
  });
  if (msg.ban && matchRules.bans) {
    preparePvpMatch(msg);
    startBanPhase(msg.ban);
    return;
  }
  beginPvpRound(msg);
  catchUpCountdown(arrivedAt);
  if (!player.controls.isLocked) promptClickToPlay();
});

// 매치가 잡힌 순간부터 맵을 짓고 미리보기를 찍느라 흐른 시간만큼 첫 카운트다운을 당긴다. 모두가 같은 순간에 "잡혔다"를
// 받지만, 예전엔 카운트다운이 맵을 다 지은 **뒤에** 10초부터 시작해 느린 컴퓨터일수록 늦게 시작했다 — 그 차이(오래된 기기는
// 몇 초)만큼 빠른 쪽이 먼저 움직이고 쏠 수 있었고, 라운드 시계도 끝까지 어긋났다. 뺀 시간은 다음 프레임의 시계에서 또 빼지
// 않게 시계를 지금으로 맞춘다(그 프레임의 dt는 0.1초로 잘려서, 지은 시간이 그대로 사라졌었다).
function catchUpCountdown(since) {
  const spent = (performance.now() - since) / 1000;
  if (roundManager.state === "countdown" && spent > 0) {
    roundManager.countdownLeft = Math.max(0.05, roundManager.countdownLeft - spent);
  }
  clock.getDelta();
}
document.addEventListener("click", () => {
  if (appState === "match" && !player.controls.isLocked && roundManager.state !== "matchEnd") player.controls.lock();
});
player.controls.addEventListener("lock", () => {
  if (!clickToPlayHintShown) return;
  clickToPlayHintShown = false;
  hideBanner();
});

multiplayer.onError((message) => {
  partySearch = null;
  showBanner(message, 1800);
  hideMatchmaking();
  if (pvpMatchMode === "custom") multiplayer.disconnect(); // 방이 없거나 닫혔다 — 다음 방은 새 연결로 들어간다
  if (appState === "pvpWaiting") {
    leavePvpWaitingRoom();
    // 잠겨 있으면 잠금을 풀고 "unlock" 처리가 메뉴를 띄운다. 이미 풀려 있었으면(대기 중 Esc를 눌러 "계속 대기"
    // 안내를 띄워 둔 채 방장이 방을 닫았다) 풀 잠금이 없어 그 처리가 오지 않는다 — 예전엔 메뉴도 없는 빈 로비에
    // 갇혔다(사용자 확정 — "한쪽이 나가면 나갈수 있다"). 그때는 여기서 바로 메뉴를 띄운다.
    if (player.controls.isLocked) player.controls.unlock();
    else {
      showMenu();
      syncProfileUI(profile);
    }
  }
});

onBotRankedClick(startBotRankedMatch);

// 랭크전 참가 조건 — 하나라도 못 채웠으면 조건 창(ui.js의 showRankGate)을 띄우고 true. 레벨 20 · 계정 생성 3일 · 슬롯별 무기
// (이번 시즌 무료 무기 포함, 신화부터 5·4·5) · 신뢰도(0. 설계/4. 랭크 시스템.md "참가 조건", 8. 신뢰도.md). 방으로 찾으면 팀원의 조건은
// 서버가 따로 검사한다(3. 서버/match.py의 _ranked_entry_error).
function showRankGateIfBlocked() {
  const entry = rankedEntryShortfall(profile.level, accountCreatedAt);
  const need = rankedRulesFor(profile.rankPoints).minWeapons;
  const have = rankedWeaponCounts(profile.isUnlocked, slotWeaponIds());
  const weaponsOk = !need || [1, 2, 3].every((slot) => have[slot] >= need[slot]);
  const rows = [
    { ok: !entry?.level, label: t("rankGateLevel", RANKED_RULES.minLevel), detail: t("rankGateLevelNow", profile.level) },
    {
      ok: !entry?.hoursLeft,
      label: t("rankGateAccount", RANKED_RULES.minAccountDays),
      detail: entry?.hoursLeft ? t("rankGateAccountLeft", entry.hoursLeft) : t("rankGateOk"),
    },
    {
      ok: weaponsOk,
      label: t("rankGateWeapons", need ? need[1] : 0, need ? need[2] : 0, need ? need[3] : 0),
      detail: [1, 2, 3].map((slot) => t("rankedWeaponsSlot", slot, have[slot], need?.[slot] ?? 0)).join(" · "),
    },
    { ok: profile.canPlayRanked, label: t("rankGateTrust", TRUST_RANKED_MIN), detail: t("rankGateTrustNow", profile.trust) },
  ];
  if (rows.every((row) => row.ok)) return false;
  const hint = !weaponsOk ? t("rankGateHintWeapons") : !profile.canPlayRanked ? t("trustLockRanked", profile.trust, pointsToUnlockRanked(profile.trust)) : "";
  showRankGate(rows, hint);
  syncTrustUI(profile);
  return true;
}

// 사람과 매치를 찾는다 — mode: "ranked"(랭크전) | "normal"(일반 매치, 랭크 포인트가 안 움직인다).
// 시작 메뉴의 두 버튼, 로비의 Enter(일반 계정), 결과창의 "다시 하기"가 전부 여기로 온다.
// 사용자 제스처(클릭·키) 안에서 불려야 한다 — 대기실로 옮기며 포인터를 잠근다.
// 찾기를 시작했으면 true, 막혔으면(이유는 배너로) false.
function findMatch(mode) {
  if (!sessionToken || !profile) return false;
  // 곧 서버 점검 — 서버도 막지만(3. 서버/match.py) 대기실로 옮기기 전에 내 언어로 알린다. 진행 중인 매치는 끝까지 한다.
  if (maintenanceActive) {
    showBanner(t("maintenanceNoMatch"), 2600);
    return false;
  }
  if (mode === "ranked") {
    // 이탈 페널티 중 — 버튼이 잠겨 있지만 방어적으로 한 번 더 막는다. 큐 페널티는 랭크전만
    // 막는다 — 그 동안에도 일반 매치로 신뢰도를 되돌릴 수 있어야 한다(0. 설계/8. 신뢰도.md).
    if (profile.pvpPenaltyRemainingMs > 0) {
      showBanner(t("pvpPenaltyBanner"), 2200);
      return false;
    }
    // 참가 조건(사용자 요청 — "랭크전 만약 20레벨이 안 넘거나 조건 미달성시, 눌렀을때 조건이 뜨면서 못 들어감") — 레벨 · 계정 나이 ·
    // 슬롯별 무기 · 신뢰도를 한꺼번에 보고, 하나라도 못 채웠으면 조건 창을 띄우고 들어가지 않는다. 서버도 큐에서 다시 본다.
    if (showRankGateIfBlocked()) return false;

  }
  // 친구와 방에 있으면(2명 이상) 방장만 찾을 수 있고, 방 사람들과 같은 팀으로 찾는다.
  const party = partyState.party;
  if (party && party.members.length > 1) {
    if (party.host !== currentUsername) {
      showBanner(t("partyHostStarts", party.host), 2200);
      return false;
    }
    return startPartyMatchmaking(party, mode);
  }
  // 신뢰도 50 이하면 단체전(2v2·3v3)은 랭크전이든 일반 매치든 못 한다 — T키에서도 막지만, 골라
  // 둔 뒤에 신뢰도가 깎였을 수 있다. 1v1로 되돌리고 알린다(1v1 일반 매치는 언제나 할 수 있다).
  if (TEAM_SIZE_CYCLE[teamSizeIndex] > 1 && !profile.canPlayTeamMode) {
    teamSizeIndex = 0;
    refreshCycleLabels();
    showBanner(t("trustTeamBlocked", profile.trust), 2200);
    return false;
  }
  pvpMatchMode = mode;
  enterPvpWaitingRoom();
  // T키로 골라 둔 인원(1v1/2v2/3v3, 사용자 요청)을 큐 참가 시 서버에 알린다 — 서버가 같은
  // 종류·인원을 고른 사람들만 모아 양 팀을 짠다(3. 서버/match.py).
  connectAndQueue(TEAM_SIZE_CYCLE[teamSizeIndex], null, mode);
  return true;
}

onPvpFindClick(() => findMatch("ranked"));
// 일반 매치는 누르면 인원(1v1/2v2/3v3)부터 고른다(사용자 요청 — "1대1, 2대2, 3대3은 일반매치 누르면은
// 고를수 있게"). 방(파티)에 있는데 방장이 아니면 고를 것도 없이 이유만 알린다.
onNormalFindClick(() => {
  if (!sessionToken || !profile) return;
  const party = partyState.party;
  const inParty = party && party.members.length > 1;
  if (inParty && party.host !== currentUsername) {
    showBanner(t("partyHostStarts", party.host), 2200);
    return;
  }
  showNormalPicker({ teamBlocked: !profile.canPlayTeamMode, minSize: inParty ? party.members.length : 1 });
});
// 고른 칸은 그대로 "다음 일반 매치 인원"으로 남는다(로비 Enter·한 판 더 찾기도 이 값을 쓴다).
onNormalPick((size) => {
  if (selectTeamSize(size - 1)) findMatch("normal");
});
onTeamSizePick((size) => selectTeamSize(size - 1));

// 맵/봇 난이도/랭크전 인원은 메뉴가 떠 있을 때(포인터 잠금 전)만 M/N/T 키로 바꾼다 — 대전
// 도중 바뀌면 위치·시야 판정이 애매해지므로, 맵을 바꾸는 즉시 매치를 새로 시작한다.
// 유니버스(사용자 요청 — "맵도 1개 더 만들어줘. 이름은 유니버스")는 0. 설계/6. 맵/3. 유니버스 맵.md,
// 벚꽃 신사(사용자 요청 — "맵도 1개 만들어줘", "둘다 엄청 고퀄하게")는 0. 설계/6. 맵/4. 벚꽃 신사 맵.md,
// 오로라 설원(사용자 요청 — "노래랑 맵 1개씩 더 추가해줘. 단 랭크는 현재 있는 맵 5개만")은 0. 설계/6. 맵/5. 오로라 설원 맵.md.
// normalOnly는 랭크전에 나오지 않는 맵이다 — 사람과 하는 매치의 맵은 서버가 고르므로(match.py의 RANKED_MAPS) 이 표식은
// 관리자의 봇 랭크 매치에서만 쓰인다.
// 항구 야적장(사용자 요청 — "맵의 크기가 크고, 장애물이 많은 맵 만들어줘")은 0. 설계/6. 맵/7. 항구 야적장 맵.md — 오로라 설원처럼 일반 매치 전용이다.
// 바람의 평원(사용자 요청 — "엄청 넓은 맵도 만들어줘")은 0. 설계/6. 맵/8. 바람의 평원 맵.md — 가장 넓은 맵, 일반 매치 전용이다.
const MAP_CYCLE = [{ id: "basic" }, { id: "sniper" }, { id: "neon" }, { id: "universe" }, { id: "sakura" }, { id: "frost", normalOnly: true }, { id: "harbor", normalOnly: true }, { id: "plains", normalOnly: true }];
const DIFFICULTY_CYCLE = [{ id: "easy" }, { id: "normal" }, { id: "hard" }];
// 랭크전 인원(1v1/2v2/3v3, 사용자 요청 — "2대2 및 3대3도 추가해줘") — 연습 모드와는 무관
// 하고, "대전 찾기"로 큐에 들어갈 때 이 값을 서버에 함께 보낸다(onPvpFindClick 참고).
const TEAM_SIZE_CYCLE = [1, 2, 3];
let mapIndex = 0;
let difficultyIndex = 1;
let teamSizeIndex = 0;

// 매치 인원을 바꾼다 — T키, 메뉴의 랭크전 인원 칸, 일반 매치 인원 고르기 창이 모두 여기로 온다.
// 신뢰도가 50 이하면 단체전(2v2·3v3)을 고를 수조차 없다(사용자 요청 — "신뢰도가 50 이하로 떨어지게
// 된다면 2대2, 3대3 등 일반전의 단체전도 못하게 된다", 0. 설계/8. 신뢰도.md) — 1v1로 되돌리고 알린다.
// profile은 로그인 전엔 null이다 — 로그인 화면에서 T를 눌러도 터지지 않게 함께 본다.
function selectTeamSize(index) {
  if (index > 0 && profile && !profile.canPlayTeamMode) {
    teamSizeIndex = 0; // 막힌 인원이 라벨에 남아 있으면 혼란스럽다
    refreshCycleLabels();
    showBanner(t("trustTeamBlocked", profile.trust), 2200);
    return false;
  }
  teamSizeIndex = index;
  refreshCycleLabels();
  return true;
}

// 라벨은 language.js의 mapLabels/difficultyLabels 사전에서 지금 언어로 찾는다 — 언어를
// 바꿔도 지금 고른 맵/난이도가 바뀐 채로 다시 그려야 하므로 함수로 뽑아 두고, 언어 변경
// 이벤트에서도 다시 부른다(아래 "duels:languagechange"). 팀 인원 라벨("1v1" 등)은 숫자+v라
// 언어와 무관해서 번역 사전을 거치지 않는다.
function refreshCycleLabels() {
  setMapLabel(t("mapLabels")[MAP_CYCLE[mapIndex].id]);
  setDifficultyLabel(t("difficultyLabels")[DIFFICULTY_CYCLE[difficultyIndex].id]);
  const teamSize = TEAM_SIZE_CYCLE[teamSizeIndex];
  setTeamSizeLabel(`${teamSize}v${teamSize}`);
}
refreshCycleLabels();

document.addEventListener("keydown", (e) => {
  if (player.controls.isLocked) return;
  // 글자를 치는 중이면 단축키가 아니다 — 예전엔 로그인 아이디 · 비밀번호, 맵 이름, 투표 질문에 "t"를 치면 랭크전 인원이,
  // "m"을 치면 맵이 바뀌었다(아이디 "tester"를 치면 인원이 3v3이 돼 있었다).
  if (isTypingTarget(e.target)) return;
  // 시작 메뉴(로비)에서만 바꾼다. 예전엔 매치 중이라도 포인터만 풀려 있으면(잡히고 클릭하기 전 · 밴 · 결과창) M이
  // roundManager.resetMatch()를 불러 판이 처음부터 다시 시작됐다 — 사람과 하는 매치면 상대와 점수가 어긋나고, 결과창에서
  // 누르면 끝난 매치가 "진행 중"으로 돌아가 다음 Esc가 도중 이탈(신뢰도 차감)로 처리됐다. 맵 메이커 편집 화면도 제외한다.
  if (appState !== "lobby" || mapEditing) return;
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
  if (e.code === "KeyT") {
    // T는 인원만 바꾼다 — 실제로 몇 명을 모을지는 매치를 찾는 순간 서버에 알린다.
    selectTeamSize((teamSizeIndex + 1) % TEAM_SIZE_CYCLE.length);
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
  return player.controls.isLocked && player.alive && (roundManager.state === "active" || appState === "range");
}

// 키를 누른 곳이 글자 입력칸인가 — 그때 누른 키는 게임 단축키로 쓰지 않는다.
function isTypingTarget(target) {
  return target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement
    || Boolean(target?.isContentEditable);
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
  player.controls.pointerSpeed = (camera.fov / CAMERA.fov) * getPreference("mouseSensitivity"); // 설정의 마우스 감도
  // 무기 def를 그대로 넘긴다 — 그 총에 달린 조준기(def.scope)에 따라 화면이 달라진다
  // (사용자 요청 — "각 총마다 총에 달려있는 스코프로 보도록 해줘").
  setScopeOverlay(scoped, player.activeWeapon.def);
}

// 총알 판정: 조준선에서 레이를 쏘되 맵 오브젝트도 함께 검사한다.
// 예전에는 봇 메시만 검사해서 벽 너머로도 총알이 맞았다 — 엄폐물이 생긴 뒤로는 치명적이다.
// maxRange가 있으면(화염방사기처럼 근접 사거리인 무기) 그 거리를 넘어서는 못 맞힌다 —
// 문서 미기재라 무기 정의의 def.range를 그대로 재사용한다(설계 결정).
//
// 2v2/3v3(사용자 요청)부터는 적이 여러 명이라 "맞았는지"뿐 아니라 "누가 맞았는지"도 알아야
// 한다 — 살아있는 적 전원의 히트박스를 한 번에 레이캐스트해 가장 가까운 것 하나만 쓴다
// (벽이 더 가까우면 그게 먼저 잡혀 벽에 막힌 것으로 처리된다, 기존 동작 그대로). 반환값을
// { hitType, enemy } 객체로 바꿔 "맞았다/아니다"뿐 아니라 "누구를 맞혔는지"까지 돌려준다.
function hitscan(maxRange) {
  const aliveEnemies = opponents.filter((e) => e.alive);
  if (aliveEnemies.length === 0) return null;
  raycaster.far = maxRange ?? Infinity;
  raycaster.setFromCamera(_center, camera);
  const targets = aliveEnemies.flatMap((e) => e.hittables);
  const hits = raycaster.intersectObjects([...targets, ...obstacles], false);
  if (hits.length === 0) return null;
  const hitMesh = hits[0].object;
  const hitType = hitMesh.userData.hitType ?? null; // 벽에 먼저 막혔거나 사거리 밖이면 null
  if (!hitType) return null;
  const enemy = aliveEnemies.find((e) => e.hittables.includes(hitMesh));
  // distance는 산탄총의 거리별 데미지(damageFalloff)에만 쓰인다(사용자 요청 — "가까이
  // 있을수록 데미지가 더 세지고 멀리 떨어져있을수록 더 데미지가 적게") — 다른 무기는
  // applyDamage가 이 값을 그냥 무시한다.
  return { hitType, enemy, distance: hits[0].distance };
}

// 화염방사기 판정 — 조준선 한 줄이 아니라 보이는 불길이다(사용자 요청 — "범위가 좀 더 넓어진다"). 불길은 총구에서 사거리 끝까지 def.flameRadius만큼 벌어지는
// 원뿔이고, 몸이 그 안에 조금이라도 들면 맞는다. 벽 너머는 맞지 않는다. 1화염은 1발이라 가장 가까운 적 하나만 맞는다(2v2·3v3에서 여럿을 한꺼번에 태우지 않는다).
// 헤드샷 구분이 없는 무기라 부위는 늘 몸통이다.
const _flameFar = new THREE.Vector3();
const _flameBody = new THREE.Vector3();
const BODY_RADIUS = CHARACTER.radius * 0.75; // 충돌 반지름보다 보이는 몸이 좁다
function flameScan(def) {
  camera.getWorldDirection(_flameDir);
  _flameFar.copy(camera.position).addScaledVector(_flameDir, def.range);
  let best = null;
  for (const enemy of opponents) {
    if (!enemy.alive) continue;
    const feet = enemy.group.position;
    _headTop.copy(feet).setY(feet.y + CHARACTER.height);
    const c = segmentClosest(camera.position, _flameFar, feet, _headTop);
    const reach = c.s >= 1 ? BODY_RADIUS : def.flameRadius * c.s + BODY_RADIUS; // 사거리 끝을 넘어선 곳에는 원뿔이 없다
    if (c.distSq > reach * reach) continue;
    const distance = c.s * def.range;
    if (best && distance >= best.distance) continue;
    _flameBody.copy(feet).lerp(_headTop, c.t).sub(camera.position);
    const toBody = _flameBody.length();
    raycaster.set(camera.position, _flameBody.normalize());
    raycaster.far = Math.max(0.01, toBody - 0.3); // 몸 바로 앞까지만 — 발끝을 겨눌 때 바닥에 막히지 않게
    if (raycaster.intersectObjects(obstacles, false).length) continue;
    best = { hitType: "body", enemy, distance };
  }
  return best;
}

// 근접 판정: 조준선에 정확히 맞출 필요 없이, 사거리 안 + 정면 각도 안이면 맞는다.
// 3.5 units + 픽셀 단위 조준을 요구하던 예전 방식은 사실상 맞출 수 없었다.
// def.backstabDamage가 있는 무기(칼)만 추가로 "백스탭"인지 확인한다 — 주먹 등 나머지
// 근접무기는 항상 "body"만 돌려준다(기존 동작 그대로). 2v2/3v3에서는 사거리·각도 안에
// 적이 여럿 들어올 수 있어 가장 가까운 적 하나만 맞힌다.
function meleeScan(def) {
  camera.getWorldDirection(_forward);
  _forward.y = 0;
  _forward.normalize();

  let best = null;
  for (const enemy of opponents) {
    if (!enemy.alive) continue;
    _toBot.subVectors(enemy.group.position, camera.position);
    _toBot.y = 0;
    const distance = _toBot.length() - CHARACTER.radius; // 적 몸통 표면까지
    if (distance > def.range) continue;
    _toBot.normalize();
    const angle = THREE.MathUtils.radToDeg(_forward.angleTo(_toBot));
    if (angle > def.meleeAngle) continue;
    if (!best || distance < best.distance) best = { enemy, distance };
  }
  if (!best) return null;
  const hitType = def.backstabDamage && isBackstab(best.enemy) ? "backstab" : "body";
  return { hitType, enemy: best.enemy };
}

// 적이 나(공격자)에게 등을 보이고 있는지 — 적이 바라보는 방향과 "적→나" 방향 사이 각도가
// 충분히 벌어져 있으면(BACKSTAB_ANGLE 이상) 나는 적 시야 밖 뒤쪽에 있다는 뜻이다(문서
// 미기재 — 설계 결정, 값 자체는 임의로 넉넉히 잡았다). 연습 모드 봇은 매 프레임 플레이어를
// 그대로 바라보도록 고정돼 있어(bot.js의 group.lookAt) 이 조건이 구조적으로 절대 성립하지
// 않는다 — 즉 봇 상대로는 백스탭이 나오지 않는다(알려진 범위, RPG 넉백과 같은 이유로
// 실시간 대전 상대만 실제 시선 방향을 갖는다).
const BACKSTAB_ANGLE = 120;
function isBackstab(enemy) {
  _opponentFacing.set(0, 0, -1).applyAxisAngle(_upAxis, enemy.group.rotation.y);
  _toAttacker.subVectors(camera.position, enemy.group.position);
  _toAttacker.y = 0;
  _toAttacker.normalize();
  return THREE.MathUtils.radToDeg(_opponentFacing.angleTo(_toAttacker)) >= BACKSTAB_ANGLE;
}

// 판정 권위 모델(2. 개발/3. 서버 기술 선택.md): 연습 모드에선 로컬 봇 hp를 바로 깎지만,
// 랭크 대전에선 "내가 맞혔다"는 내 화면 기준의 낙관적 판단일 뿐이라 직접 깎지 않고 그
// 적에게만 hit 메시지를 보낸다(target으로 누구인지 지정 — 2v2/3v3부터는 적이 여럿이라
// 서버가 "나한테만" 중계하던 1v1과 달리 꼭 필요하다) — 실제로 체력을 까는 건 그 메시지를
// 받은 적 쪽 클라이언트 자신이다.
// 어떤 지점이 내 시야 기준 왼쪽인지 오른쪽인지(-1 ~ 1) — 적 사망음을 그쪽에서 들리게
// 하는 데 쓴다(사용자 요청 "더 고퀄하게"). 카메라의 오른쪽 벡터와 대상 방향의 내적이
// 그대로 좌우 성분이다. 거리는 함께 돌려줘 음량에 쓴다.
const _panRight = new THREE.Vector3();
const _panTo = new THREE.Vector3();
function spatialFor(position) {
  _panTo.subVectors(position, camera.position);
  const distance = _panTo.length();
  if (distance < 0.001) return { distance: 0, pan: 0 };
  _panTo.divideScalar(distance);
  _panRight.set(1, 0, 0).applyQuaternion(camera.quaternion);
  return { distance, pan: THREE.MathUtils.clamp(_panRight.dot(_panTo), -1, 1) };
}

// root — 스토퍼(밧줄)처럼 맞힌 상대를 그 자리에 묶는 무기면 묶는 시간(초). 사람 상대는 피격 통보에 실어 보내고(그쪽 게임이
// 자기를 묶는다), 봇은 여기서 바로 묶는다. 어느 쪽이든 내 화면에는 그 사람 다리에 밧줄이 감긴다(stopperFx.bind).
// needleId — 바늘(아래 stabWithNeedle)의 피해. 대전에서는 hit 대신 needle_hit로 보내 서버가 피해량 · 간격을 정한다(3. 서버/match.py).
function damageOpponent(enemy, weaponId, amount, isHead, root = 0, { needleId = 0 } = {}) {
  if (appState === "range") {
    rangeHit(enemy, weaponId, amount, isHead, root);
    return;
  }
  lastHitWeaponId = weaponId;
  lastHitWasHead = isHead;
  // 무기별 통계 — 실제로 맞힌 피해만 센다(빗나간 발사는 DPS에 안 들어간다).
  weaponStatFor(weaponId).damage += amount;
  // 패스 퀘스트(피해량·한 판 딜량·헤드샷) — 사람 상대에서는 "내 화면에서 맞혔다"는 기준이다(위 통계와 같다).
  profile.passOnDamage(amount, weaponId, isHead);
  // 상세 정보의 "입힌 데미지"는 실제로 깎은 만큼만 — 체력 30 남은 상대에게 150짜리를 맞혀도 30이다.
  board.addMine("damage", Math.max(0, Math.min(amount, enemy.hp)));
  if (root > 0 && enemy.alive !== false) {
    const look = weaponId === "stopper" ? equippedSkin("stopper") : null; // 내 스토퍼 스킨의 밧줄로 감긴다
    stopperFx.bind(enemy, root, look);
    playStopperBind(false, spatialFor(enemy.group.position), look);
  }
  if (pvpMode) {
    if (needleId) multiplayer.sendNeedleHit({ target: enemy.username, id: needleId });
    else multiplayer.sendHit({ amount, isHead, target: enemy.username, ...(root > 0 ? { root } : {}) });
  } else {
    if (root > 0) enemy.applyRoot?.(root);
    // wasAlive로 "방금 죽인 순간"만 잡는다 — 이미 죽은 봇을 또 맞혀도 profile.addKill이
    // 중복으로 불리지 않게 한다(damageLocalPlayer의 wasAlive와 같은 이유).
    const wasAlive = enemy.alive;
    enemy.takeDamage(amount);
    if (wasAlive && !enemy.alive) {
      if (!isCustomMatch()) profile.addKill(weaponId);
      board.addMine("kills");
      board.add(BOT_ROW, "deaths");
      noteKill(isHead);
      roundKills += 1;
      profile.passOnKill({
        weaponId, isHead, alive: player.alive, myHp: player.hp,
        distance: camera.position.distanceTo(enemy.group.position),
      });
      // 적이 쓰러지는 소리(사용자 요청). 피격음과 섞이지 않게 아래로 꺾여 내려가는
      // 소리로 만들어 뒀다 — matchSound.js 참고.
      playDeathSound(spatialFor(enemy.group.position));
      killFlourish(enemy.group.position, equippedSkin(weaponId));
    }
  }
}

// 반대로 내가 맞았다는 통보(opponent_hit)를 받았을 때 내 체력은 내가 직접 깎는다 — 그게
// 죽음으로 이어지면 모두에게 death를 보고해 라운드 판정이 어긋나지 않게 한다. 프로필
// 화면의 "사망 횟수"(사용자 요청)는 연습 모드·랭크전 공통으로 여기서 센다 — 이 함수가
// 로컬 플레이어가 맞는 모든 경로(봇 공격·C4 자해·상대 hit 통보)의 유일한 길목이다.
// wasAlive로 "방금 죽은 순간"만 잡는다 — takeDamage는 이미 죽은 뒤엔 조용히 무시하지만,
// 그 뒤에도 이 함수 자체는 또 불릴 수 있어(같은 틱에 여러 hit 등) alive만 보면 죽음을
// 중복으로 셀 수 있다.
// attacker는 날 맞힌 사람의 username — 상대의 hit 통보로 들어온 경우에만 있다(봇 공격,
// C4 자해처럼 상대가 아닌 원인은 null이라 아무에게도 처치가 붙지 않는다).
// hitSt — 사람과 하는 매치에서 이 피해를 서버가 중계한 시각(ms). 이 피해로 죽으면 그게 내 사망 시각이 된다
// (동시 사망 판정, round.js). 내 폭발물에 내가 맞는 것처럼 서버를 거치지 않은 피해에는 이 값이 없다 — 그때는
// 서버가 death를 받은 시각으로 정해 돌려준다(multiplayer.onDeathAt).
function damageLocalPlayer(amount, attacker = null, hitSt = null) {
  // 사격장 — 내 지뢰 등에 맞아도 쓰러지지 않는다(체력 1 아래로는 안 내려간다). 4초 안 맞으면 다시 찬다(updateRangeExtras).
  if (appState === "range") {
    const allowed = Math.min(amount, Math.max(0, player.hp - 1));
    if (allowed > 0) player.takeDamage(allowed);
    if (amount > 0) rangeHurtAt = performance.now();
    return;
  }
  // 내 제한시간이 끝나 체력을 이미 보고했다(위 onTimeUp) — 시계가 조금 늦은 상대가 그 뒤에 맞힌 것은 세지 않는다. 세면 보고한
  // 체력과 실제 체력이 달라져 두 화면의 판정이 다시 어긋난다.
  if (roundManager.state === "timeUp") return;
  // 붕대를 감는 중에 상대에게 맞았다(피해가 0인 스토퍼도) — 끊기고 붕대도 사라진다(사용자 확정 밸런스 패치, config.js의 medkit.cancelOnHit).
  // attacker가 없는 피해(내 지뢰 · 내 로켓 · 낙하)는 상대가 쏜 게 아니라 끊지 않는다.
  if (attacker && bandage && WEAPONS.medkit.cancelOnHit) interruptBandage();
  const wasAlive = player.alive;
  if (wasAlive && amount > 0) {
    roundDamageTaken += amount; // 패스 "한 대도 안 맞고 라운드 이기기"
    if (attacker) roundAttackers.add(attacker);
    if (attacker === BOT_ROW) board.add(BOT_ROW, "damage", Math.min(amount, player.hp));
  }
  player.takeDamage(amount);
  if (wasAlive && !player.alive) {
    if (!isCustomMatch()) profile.addDeath();
    board.addMine("deaths");
    if (attacker === BOT_ROW) board.add(BOT_ROW, "kills");
    // 막타를 넣은 사람과, 이번 라운드에 나를 맞힌 나머지 사람(도움)을 함께 보고한다 — 받는 쪽은 자기 이름이
    // 어느 쪽에 있는지로 처치·도움을 센다.
    if (pvpMode) {
      player.deathAt = typeof hitSt === "number" ? hitSt : null;
      multiplayer.sendDeath({
        killer: attacker,
        assists: [...roundAttackers].filter((name) => name !== attacker),
        ...(typeof hitSt === "number" ? { hitSt } : {}),
      });
    }
    if (attacker && attacker !== BOT_ROW) {
      killFlourish(_killAt.copy(camera.position).setY(camera.position.y - CHARACTER.eyeHeight), findRemoteByUsername(attacker)?.skinId);
    }
  }
}

// 산탄총처럼 def.damageFalloff가 있는 무기 전용 — 거리를 nearDist~farDist 구간에 선형
// 보간해 near/far 데미지 사이 값을 뽑는다(사용자 요청 — "가까이 있을수록 데미지가 더
// 세지고 멀리 떨어져있을수록 더 데미지가 적게"). 구간 밖(더 가깝거나 더 멀면)은 각각
// near/far 값으로 고정된다.
function falloffDamage(falloff, distance, isHead) {
  const { nearDist, farDist, bodyNear, bodyFar, headNear, headFar } = falloff;
  const t = THREE.MathUtils.clamp((distance - nearDist) / (farDist - nearDist), 0, 1);
  const nearVal = isHead ? headNear : bodyNear;
  const farVal = isHead ? headFar : bodyFar;
  return Math.round(nearVal + (farVal - nearVal) * t);
}

// RPG처럼 def.knockback이 있는 무기가 맞혔을 때만 적을 밀어낸다. knockDir을 안 넘기면
// 카메라가 보는 방향으로 민다(히트스캔 기준과 동일). 로켓은 발사 후 시간이 지나 카메라가
// 돌아가 있을 수 있어 명중 시점의 실제 이동 방향을 직접 넘긴다. 적이 RemotePlayer(실시간
// 대전)면 위치를 직접 제어하지 않는 신뢰 모델이라 applyKnockback이 없고, 옵셔널 체이닝으로
// 조용히 무시된다 — 지금은 연습 모드의 봇만 실제로 밀려난다(알려진 범위,
// 0. 설계/2. 게임 시스템.md 참고). hit는 hitscan/meleeScan이 돌려주는 { hitType, enemy,
// distance? }다 — distance는 hitscan만 주고(melee는 없음), damageFalloff가 있는 무기만 쓴다.
function applyDamage(weapon, hit, dmg, knockDir) {
  if (!hit) return;
  const { hitType, enemy, distance } = hit;
  const isHead = hitType === "head";
  const isBackstabHit = hitType === "backstab";
  let amount = isBackstabHit ? weapon.def.backstabDamage : isHead ? dmg.head : dmg.body;
  if (weapon.def.damageFalloff && distance != null && !isBackstabHit) {
    amount = falloffDamage(weapon.def.damageFalloff, distance, isHead);
  }
  damageOpponent(enemy, weapon.def.id, amount, isHead, dmg.root ?? 0);
  if (weapon.def.melee) {
    // 휘두르는 소리와 따로, 맞았을 때만. 달빛 칼은 앞 찌르기·뒤 찌르기의 소리와 빛이 다르다(사용자 요청).
    playMeleeImpact(weapon.def.id, { skin: equippedSkin(weapon.def.id), backstab: isBackstabHit });
    viewmodel.onMeleeHit(isBackstabHit ? "back" : "front");
  }
  // 안티치트 통계 — 명중률·반응 시간의 재료. 화염방사기는 뺀다: 원뿔 판정이라 가까이서 쏘면 정상 플레이로도 명중률이 98%를 넘는다.
  if (!weapon.def.flameRadius && appState !== "range") noteHitLanded(enemy);
  showHitMarker(amount, isBackstabHit ? "backstab" : isHead ? "head" : "body");
  if (isHead && !isCustomMatch() && appState !== "range") profile.addHeadshot();
  if (weapon.def.knockback) {
    const dir = knockDir ?? camera.getWorldDirection(_forward);
    enemy.applyKnockback?.(dir.x * weapon.def.knockback, dir.z * weapon.def.knockback);
  }
}

// weapon.fire()/useSpecial()의 반환값을 실제 효과로 옮긴다 — 사격/근접 타격 배열,
// 자가 치유(heal), 투척(throw), 이동속도 버프(speedBoost), 조준 방향 대쉬(dash) 다섯
// 가지 모양을 여기서 한 곳에 모아 처리한다.
function resolveAction(weapon, result) {
  if (!result) return;

  // 무기 소리(사용자 요청 — "모든 총에 총 소리를 추가해주고") — 결과의 모양마다 따로
  // return하므로 갈래마다 그 자리에서 낸다. 소리는 전부 src/weaponSound.js에 있다.
  // 섬세한 치유 — 바로 들어오지 않고 붕대를 감기 시작한다(5초 뒤 치유, 아래 updateBandage).
  if (result.carefulHeal) {
    startBandage(weapon, result.carefulHeal);
    return;
  }

  if (result.heal) {
    playWeaponFire(fireSoundId("medkit"));
    viewmodel.onFire(); // 손의 메디킷이 뚜껑을 열며 초록빛을 낸다(viewmodel.js의 makeMedkit)
    player.heal(result.heal);
    noteWeaponUse(weapon.def.id);
    return;
  }

  if (result.speedBoost) {
    playWeaponFire(fireSoundId("warhorn"));
    viewmodel.onFire(); // 스피커폰 스킨은 이때 음파 고리가 퍼진다
    player.applySpeedBoost(result.speedBoost.amount, result.speedBoost.duration);
    noteWeaponUse(weapon.def.id);
    return;
  }

  if (result.dash) {
    // "쳐다보는 방향으로 대쉬"(사용자 확정) — 카메라가 지금 보는 3D 방향(피치 포함)을
    // 그대로 player.applyDash에 넘긴다. 위를 보면 위로, 정면을 보면 앞으로 튀어 나간다.
    playScytheDash(equippedSkin("scythe"));
    viewmodel.onDash(); // 크리스탈 낫은 손의 낫이 앞으로 내밀리며 눈앞의 결정 장막이 깨진다
    player.applyDash(result.dash, camera.getWorldDirection(_dashDir));
    noteWeaponUse(weapon.def.id); // 낫의 무기 진행도는 대쉬 횟수로 센다(사용자 요청 — "낫은 대쉬 횟수")
    blastSeq++; // 대쉬 순간 속도는 평소 상한을 넘는다 — 로켓 점프처럼 서버에 미리 알린다(3. 서버/anticheat.py)
    return;
  }

  // 지뢰(예전 C4) — 던지는 게 아니라 발 밑에 놓는다(3번 슬롯 무기, 사용자 확정). 바늘은 조준한 면에 붙인다.
  if (result.place) {
    viewmodel.onFire();
    if (weapon.def.surfacePlace) {
      playWeaponFire(fireSoundId("needle"));
      if (pendingNeedleAt) placeNeedle(pendingNeedleAt); // 무기 진행도는 깔 때가 아니라 상대가 밟았을 때 센다(stabWithNeedle)
      pendingNeedleAt = null;
      return;
    }
    playWeaponFire(fireSoundId("c4"));
    placeC4(); // 무기 진행도는 깔 때가 아니라 상대가 밟았을 때 센다(updateC4)
    return;
  }

  if (result.throw) {
    if (appState === "range") rangeUi.noteShot(weapon.def.id, result.count ?? 1);
    if (weapon.def.id === "grenade") {
      viewmodel.onFire(); // 손의 던지는 동작을 시작한다
      playWeaponFire(fireSoundId("grenade"));
      throwGrenade(); // 무기 진행도는 던질 때가 아니라 터져서 상대를 맞혔을 때 센다(explodeGrenade)
    } else if (weapon.def.id === "stopper") {
      viewmodel.onFire(); // 머리 위에서 돌리던 올가미를 앞으로 내던지는 동작
      playWeaponFire(fireSoundId("stopper"));
      throwStopper(); // 무기 진행도는 던질 때가 아니라 상대를 묶었을 때 센다(updateLassos)
    } else if (weapon.def.id === "rpg") {
      viewmodel.onFire();
      shotSeq++;
      // 로켓 한 발마다가 아니라 트리거 한 번에 한 번.
      playWeaponFire(fireSoundId("rpg"));
      for (let i = 0; i < result.count; i++) fireRocket();
    } else if (weapon.def.id === "bombLauncher") {
      viewmodel.onFire();
      shotSeq++;
      playWeaponFire(fireSoundId("bombLauncher"));
      fireBomb();
    }
    return;
  }

  viewmodel.onFire();
  // 안티치트 통계 — 실제로 한 발 나간 순간이다(치유·대쉬·투척은 위에서 이미 return했고,
  // 탄약이 없어 못 쐈으면 result가 null이라 이 함수 자체가 일찍 돌아간다). 명중률의
  // 분모가 된다.
  if (appState === "range") rangeUi.noteShot(weapon.def.id, result.length || 1); // 사격장 기록판의 명중률 — 산탄은 알마다 센다
  else if (!weapon.def.flameRadius) noteShotFired();
  shotSeq++; // 관전 화면이 이 숫자가 늘 때마다 발사음을 낸다
  // 발사음 — 이제 모든 무기에 있다(사용자 요청). 점사소총은 burstCount 덕에 한 트리거에도
  // weapon.fire()가 발마다 따로 불려 resolveAction도 발마다 도니, 여기서 한 번 재생하면
  // "따따딱" 세 발이 각각 소리난다(src/weapons.js의 burstIndex 참고). 화염방사기는 발 단위가
  // 아니라 지속음이라 여기서 내지 않는다(updateWeaponLoops). 활은 당긴 정도로 세기가 다르다.
  if (weapon.def.id !== "flamethrower") {
    const chargeStage = result[0]?.chargeStage;
    const stages = weapon.def.chargeStages?.length ?? 1;
    playWeaponFire(fireSoundId(weapon.def.id), chargeStage != null ? { charge: (chargeStage + 1) / stages } : {});
  }
  // 페인트볼 — 보이는 페인트 알을 쏜다(판정은 아래 hitscan 그대로).
  if (weapon.def.id === "paintballGun") firePaintball(weapon.def);
  // 강력 총의 흑색화약 스킨 — 판정은 아래 히트스캔 그대로이고 보이는 것만 연기·포탄이다.
  if (weapon.def.id === "strongGun" || weapon.def.id === "handgun") powderShot(equippedSkin(weapon.def.id), weapon.def);
  // 버블건 대포 — 판정은 산탄 그대로이고 보이는 것만 비눗방울이다.
  if (weapon.def.id === "shotgun" && equippedSkin("shotgun") === "bubbleCannon") {
    camera.getWorldDirection(_flameDir);
    bubbleFx.burst(muzzleWorld(_flameOrigin, _flameDir), _flameDir);
  }
  // 길게 뻗는 줄기를 쏘는 스킨(공허·에너지 스나이퍼, 악마 스프레이) — 판정은 히트스캔 그대로다.
  if (WORLD_STREAK.has(equippedSkin(weapon.def.id))) {
    const skin = equippedSkin(weapon.def.id);
    camera.getWorldDirection(_flameDir);
    muzzleWorld(_flameOrigin, _flameDir);
    streakFx.fire(_flameOrigin, _flameDir, SHOT_STREAKS[skin]);
    if (STREAK_EMBERS[skin]) explosionFx.burstSparks(_flameOrigin, _flameDir, STREAK_EMBERS[skin]);
  }
  if (weapon.def.id === "spring") {
    springFx(equippedSkin("spring"), _myFeet.copy(camera.position).setY(camera.position.y - CHARACTER.eyeHeight));
  }
  // 스프링("점프력을 더 올려준다" + 허버링) — 명중 여부와 무관하게 휘두를 때마다 뜬다.
  // RPG 로켓 점프와 같은 순수 수직 물리(applyLaunch)를 쓰되, 낫의 대쉬와 달리 조준 방향을
  // 타지 않는다. hoverDuration을 같이 넘기면 정점에서 그 시간만큼 허버링한다(사용자
  // 확정, 0. 설계/5. 아이템/총기류/3. 3번 슬롯 (유틸리티).md "스프링" 참고).
  if (weapon.def.launchSelf) {
    player.applyLaunch(weapon.def.launchSelf, weapon.def.hoverDuration ?? 0);
    noteWeaponUse(weapon.def.id); // 스프링 — 무기 진행도는 쓴 횟수로 센다
  }
  for (const dmg of result) {
    // 개발자 치트 에임 — 어디를 보고 쏘든(벽 너머 · 사거리 밖이어도) 가장 가까운 적에게 맞는다(cheatHit).
    const hit = player.cheats.aim ? cheatHit(weapon.def)
      : weapon.def.melee ? meleeScan(weapon.def) : weapon.def.flameRadius ? flameScan(weapon.def) : hitscan(weapon.def.range);
    applyDamage(weapon, hit, dmg);
  }
}

// 활(def.chargeStages)은 누르는 동안 당기고 떼는 순간 쏜다 — 다른 무기와 입력 자체가
// 다르다(0. 설계/5. 아이템/총기류/1. 1번 슬롯 (메인무기).md "활"). 누름/뗌을 각각 받아
// weapons.js의 startCharge/releaseCharge로 옮긴다.
// 누르는 동안 겨누고 떼는 순간 나가는 무기(활·수류탄)는 입력이 다르다.
const holdToRelease = (def) => Boolean(def.chargeStages || def.windup);

function handleFirePressed() {
  if (!canPlayerAct()) return;
  const weapon = player.activeWeapon;
  if (holdToRelease(weapon.def)) {
    // 당기기 시작한 순간의 소리 — 활은 시위가 휘는 끼익, 수류탄은 안전핀 빠지는 팅(스토퍼 밧줄은 던질 때 휘익 소리만 난다).
    if (weapon.startCharge()) {
      if (weapon.def.chargeStages) playBowDraw(equippedSkin("bow"));
      else if (weapon.def.id === "grenade") playGrenadePin(equippedSkin("grenade"));
    }
    return;
  }
  handlePrimaryFire();
}

function handleFireReleased() {
  const weapon = player.activeWeapon;
  if (!holdToRelease(weapon.def)) return;
  // 매치가 끝났거나 죽은 뒤에 손을 뗀 경우엔 쏘지 않고 당기던 것만 버린다.
  if (!canPlayerAct()) {
    weapon.cancelCharge();
    return;
  }
  resolveAction(weapon, weapon.releaseCharge());
}

// 메디킷은 체력이 maxUseHP(100) 이하일 때만 쓸 수 있다(사용자 확정, 2026-12, config.js의 medkit.maxUseHP) — 넘으면 안내만 띄우고
// 아무것도 하지 않는다(충전도 그대로). 누르고 있어도 안내가 쏟아지지 않게 1.2초에 한 번만 띄운다.
let medkitNoticeAt = -Infinity;
function medkitBlocked(weapon) {
  const cap = weapon.def.heal ? weapon.def.maxUseHP : null;
  if (cap == null || player.hp <= cap || weapon.ammo <= 0) return false;
  const now = performance.now();
  if (now - medkitNoticeAt > 1200) {
    medkitNoticeAt = now;
    showBanner(t("medkitHpTooHigh", cap), 1400);
  }
  return true;
}

function handlePrimaryFire() {
  if (!canPlayerAct()) return;
  if (bandage) return; // 붕대를 감는 중엔 빠른 치유도 못 쓴다
  const weapon = player.activeWeapon;
  if (medkitBlocked(weapon)) return;
  // 바늘 — 붙일 면(바닥 · 벽 · 물체)을 먼저 찾는다. 없으면 개수를 쓰지 않고 안내만 띄운다(1.2초에 한 번).
  if (weapon.def.surfacePlace) {
    if (weapon.ammo <= 0) return;
    pendingNeedleAt = needleTarget();
    if (!pendingNeedleAt) {
      const now = performance.now();
      if (now - needleNoticeAt > 1200) {
        needleNoticeAt = now;
        showBanner(t("needleNoSurface"), 1400);
      }
      return;
    }
  }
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

// ── 섬세한 치유 — 붕대 감기(사용자 요청 — "메디킷에서 붕대를 꺼내면서 감는 모션 (치유까지는
// 5초)") ─────────────────────────────────────────────────────────────────────────────────
// 감는 동안 메디킷으로는 아무것도 못 한다(빠른 치유도). **무기를 바꾸거나, 죽거나, 라운드가
// 끝나면 취소**되고 그때는 일회용 충전이 그대로 남는다 — 스스로 멈춘 것이라 충전은 돌려준다.
// **상대에게 맞으면 끊기고 충전도 사라진다**(사용자 확정 밸런스 패치, 2026-12 — "메디킷을 쓰는 동안 상대가 쏜 뭔가에 맞으면
// 캔슬된다. (쓰던 붕대가 같이 사라진다)", 아래 interruptBandage). 예전엔 맞아도 계속 감았다.
// 진행 상태 `bandage`는 위 clearThrowables() 바로 앞에 선언해 뒀다(그 자리 주석 참고).

function startBandage(weapon, info) {
  if (bandage) return;
  bandage = { weapon, t: 0, seconds: info.seconds, amount: info.amount, nextWrap: 0.8 };
  viewmodel.startBandage(info.seconds);
  playBandage("start", equippedSkin("medkit"));
}

function cancelBandage() {
  if (!bandage) return;
  bandage = null;
  viewmodel.cancelBandage();
}

// 상대에게 맞아 붕대가 끊겼다 — 감던 붕대가 사라진다: 일회용 충전을 쓴 것으로 치고(치유는 없다), 찢어지는 소리와 안내를 띄운다.
function interruptBandage() {
  if (!bandage) return;
  const weapon = bandage.weapon;
  cancelBandage();
  weapon.consumeHeal(); // 충전을 버린다 — 그 라운드에는 메디킷을 다시 못 쓴다
  playBandage("torn", equippedSkin("medkit"));
  showBanner(t("bandageInterrupted"), 1600);
}

function updateBandage(dt) {
  if (!bandage) return;
  // 사격장은 라운드가 없어 늘 감을 수 있다 — 예전엔 라운드 상태만 봐서 사격장에서 섬세한 치유가 감자마자 취소됐다.
  if (player.activeWeapon !== bandage.weapon || !player.alive || (roundManager.state !== "active" && appState !== "range")) {
    cancelBandage();
    return;
  }
  bandage.t += dt;
  // 감는 소리 — 한 바퀴(0.75초)마다. 끝나기 직전엔 내지 않는다(완료음과 겹친다).
  if (bandage.t >= bandage.nextWrap && bandage.t < bandage.seconds - 0.4) {
    playBandage("wrap", equippedSkin("medkit"));
    bandage.nextWrap += 0.75;
  }
  if (bandage.t >= bandage.seconds) {
    const amount = bandage.weapon.consumeHeal();
    bandage = null;
    if (amount > 0) {
      player.heal(amount);
      playWeaponFire(fireSoundId("medkit"));
      noteWeaponUse("medkit"); // 섬세한 치유도 메디킷을 한 번 쓴 것이다
    }
  }
}

// 무기 살펴보기(살펴보기 키, 기본 G — 사용자 요청 "무기 살펴보기 넣어줘", 0. 설계/2. 게임 시스템.md "무기 살펴보기") — 손에 든 무기를
// 들어 돌려 본다(viewmodel.js · inspectAnim.js). 쏘는 중 · 조준 · 재장전 · 활 당기기 · 붕대 중엔 시작하지 않고, 시작한 뒤 그것들이
// 시작되면 viewmodel이 부드럽게 멈춘다. 로비 · 매치(라운드 전 무기 고르기 포함) · 사격장 · 대기실 · 맵 시험 걷기에서 된다.
// 얼티밋 스킨은 전용 동작(앞으로 띄워 한 바퀴)과 그 스킨의 꺼내기 연출 · 소리가 다시 나온다.
function tryInspect() {
  if (!player.controls.isLocked || !player.alive || bandage || aiming || firing) return;
  if (appState === "spectate" || appState === "ban") return;
  const weapon = player.activeWeapon;
  if (weapon.reloading || weapon.charging) return;
  const skin = equippedSkin(weapon.def.id);
  const ultimate = SKINS.find((s) => s.id === skin)?.rarity === "ultimate";
  viewmodel.inspect({ ultimate });
  if (ultimate) playSkinDraw(skin);
}

function handleSpecial() {
  if (!canPlayerAct()) return;
  if (bandage) return; // 붕대를 감는 중
  const weapon = player.activeWeapon;
  if (medkitBlocked(weapon)) return;
  resolveAction(weapon, weapon.useSpecial?.());
}

// 좌클릭을 누르고 있는 동안 계속 발사한다. 실제 발사 간격은 무기의 fireDelay가 정한다
// (돌격소총 0.5초 / 핸드건 0.4초 — 설계 문서 수치).
let firing = false;
// 직전 프레임에 재장전 중이었나 — 재장전이 "시작된 순간"을 잡는 데만 쓴다(위 animate).
let wasReloading = false;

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
  if (action === "fire") { firing = true; handleFirePressed(); }
  else if (action === "aim" && !sniperScopeLocked) aiming = true;
});
document.addEventListener("mouseup", (e) => {
  const action = getActionForCode(`Mouse${e.button}`);
  if (action === "fire") { firing = false; handleFireReleased(); }
  else if (action === "aim") { aiming = false; sniperScopeLocked = false; }
});
// 상세 정보(V) — 꾹 누르면 누르는 동안만, 짧게 누르면 다시 누를 때까지 열어 둔다. 교전 중에는 잠깐 보고 놓는
// 쪽이 편하고, 라운드 사이에는 손을 떼고 보는 쪽이 편해서 둘 다 받는다.
const SCOREBOARD_TAP_MS = 220;
let scoreboardPressedAt = 0; // 누르고 있는 동안만 0이 아니다
let scoreboardPinned = false;

function closeScoreboard() {
  scoreboardPressedAt = 0;
  scoreboardPinned = false;
  setScoreboardOpen(false);
}

function pressScoreboard() {
  if (appState !== "match" || !player.controls.isLocked) return;
  if (scoreboardPinned) {
    closeScoreboard();
    return;
  }
  scoreboardPressedAt = performance.now();
  refreshScoreboard();
  setScoreboardOpen(true);
}

function releaseScoreboard() {
  if (!scoreboardPressedAt) return;
  const held = performance.now() - scoreboardPressedAt;
  scoreboardPressedAt = 0;
  if (held < SCOREBOARD_TAP_MS) scoreboardPinned = true;
  else closeScoreboard();
}

document.addEventListener("keydown", (e) => {
  const action = getActionForCode(e.code);
  // 키를 누르고 있으면 keydown이 반복해서 들어온다(자동 반복) — 활은 그때마다 당기기를
  // 새로 시작하면 충전이 0으로 되돌아간다. e.repeat으로 첫 누름만 받는다.
  if (action === "fire") { firing = true; if (!e.repeat) handleFirePressed(); }
  else if (action === "aim" && !sniperScopeLocked) aiming = true;
  else if (action === "scoreboard" && !e.repeat) pressScoreboard();
});
document.addEventListener("keyup", (e) => {
  const action = getActionForCode(e.code);
  if (action === "fire") { firing = false; handleFireReleased(); }
  else if (action === "aim") { aiming = false; sniperScopeLocked = false; }
  else if (action === "scoreboard") releaseScoreboard();
});
// 창을 벗어나면(알트탭 등) 뗀 것으로 본다 — 활은 당기던 것을 버린다(쏘지 않는다).
// 손을 뗀 걸 못 받아 영원히 당긴 상태로 남는 것을 막는 안전장치다.
window.addEventListener("blur", () => {
  firing = false;
  aiming = false;
  sniperScopeLocked = false;
  closeScoreboard(); // 뗀 것을 못 받으면 표가 열린 채 남는다
  player.activeWeapon?.cancelCharge?.();
});

// 조준/발사를 마우스 우클릭에 배정한 경우, 그 우클릭에 브라우저 컨텍스트 메뉴가 뜨지
// 않게 막는다 — 포인터가 잠겨 있는 동안(실제 플레이 중)에만 막는다.
document.addEventListener("contextmenu", (e) => {
  if (player.controls.isLocked) e.preventDefault();
});

document.addEventListener("keydown", (e) => {
  // 결과창에서는 Enter가 아무것도 하지 않는다(사용자 요청 — "결과창에서는 엔터를 눌러도 아무일도 안
  // 일어나게"). 예전엔 "다시 하기"였는데, 두 번 누르거나 꾹 누르면 매치 찾기가 겹쳐 대기열 연결이 둘
  // 생겼다 — 다음 판에서 내 움직임·사격이 상대에게 가지 않았다(검수 체크리스트 01). 버튼에 포커스가
  // 남아 있어도 눌리지 않게 기본 동작까지 막는다. 다시 하려면 결과창의 버튼을 누른다.
  if (e.code === "Enter" && isEndScreenOpen()) {
    e.preventDefault();
    return;
  }
  if (!player.controls.isLocked) return;
  // 로비를 걷다가 Enter — 관리자는 봇 연습 매치, 그 외 계정은 **일반 매치 찾기**(사람과 붙는다).
  // 봇 매치는 관리자 전용이다(사용자 요청 — "다른 계정들을 봇 매치 못함. 일반 매치로 대체되서
  // 사람 잡힘").
  if (e.code === "Enter" && appState === "lobby") {
    if (profile?.isAdmin) startPracticeMatch();
    else findMatch("normal");
    return;
  }
  const action = getActionForCode(e.code);
  if (action === "special") handleSpecial();
  if (action === "inspect") tryInspect();

  // 사격장 — 같은 슬롯 숫자를 다시 누르면 그 슬롯의 다음 무기(가진 것 · 안 가진 것 모두), B(다른 기능에 묶여 있으면 Tab)는
  // 무기 고르기 창.
  if (appState === "range") {
    const slot = { Digit1: 1, Digit2: 2, Digit3: 3 }[e.code];
    if (slot) {
      if (lastDigitSlot === slot) cycleLoadoutSlot(slot);
      lastDigitSlot = slot;
    }
    if ((e.code === "KeyB" && !getActionForCode("KeyB")) || e.code === "Tab") {
      e.preventDefault();
      openRangePicker();
    }
  }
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
const _lookEuler = new THREE.Euler(0, 0, 0, "YXZ");

// FPS·핑 표시(사용자 요청 — "핑이랑 fps가 우측 상단에 뜨도록"). FPS는 매 프레임 갱신하면
// 숫자가 너무 빨리 바뀌어 읽기 힘들어서, 0.5초마다 그 구간의 평균만 화면에 반영한다.
// 핑은 1v1 대전 중일 때만 의미가 있어(multiplayer.js가 소켓이 연결된 동안에만 ping을
// 쏜다) pvpMode가 아니면 null — ui.js의 updateNetStats가 그 경우 "—"로 보여준다.
let fpsFrameCount = 0;
let fpsElapsed = 0;

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.1);
  if (mapEditing) return; // 맵 메이커 편집 화면이 화면을 덮고 자기 장면을 그린다 — 뒤의 로비까지 그릴 까닭이 없다

  // 관전 중 — 내 캐릭터·무기·HUD는 멈추고, 관전 카메라로 남의 매치만 그린다(src/spectator.js).
  if (appState === "spectate") {
    spectator.update(dt);
    for (const deco of mapDecorations) {
      if (deco.userData.animate) deco.userData.animate(dt);
      else deco.rotation.y += dt * (deco.userData.spinSpeed ?? 0.3);
    }
    explosionFx.update(dt);
    killFx.update(dt);
    renderer.render(scene, camera);
    return;
  }

  // 랭크전 대기 시간 표시(사용자 요청) — 대기 중이 아니면 이 함수가 그 자리에서 돌아간다.
  // 포인터가 잠겼든 풀렸든 흘러야 하므로 아래 isLocked 분기 밖에 둔다.
  updateMatchWaitTimer();
  // 예전엔 30초를 기다려도 사람이 안 잡히면 AI와 일반 매치로 넘어갔다. 이제는 넘어가지 않는다 —
  // 일반 계정은 사람과만 붙는다(사용자 요청 — "다른 계정들을 봇 매치 못함. 일반 매치로
  // 대체되서 사람 잡힘"). 대신 랭크 범위를 보지 않는 일반 매치 큐가 사람을 더 빨리 잡는다.

  fpsFrameCount++;
  fpsElapsed += dt;
  if (fpsElapsed >= 0.5) {
    updateNetStats(Math.round(fpsFrameCount / fpsElapsed), pvpMode ? multiplayer.getPing() : null);
    fpsFrameCount = 0;
    fpsElapsed = 0;
  }

  // 사람과 하는 매치는 포인터가 풀려 있어도 돌린다 — 잡히는 순간 클릭 없이 시작하거나(대기 중 Esc를 눌러 둔 채
  // 잡혔을 때) 밴을 마치고 판을 시작하면, 클릭할 때까지 잠금이 없다. 예전엔 그동안 이 화면만 라운드 시계가 멈춰
  // 상대보다 늦게 시작했다(검수 체크리스트 02). 사격은 canPlayerAct()가 잠금을 보므로 여전히 막힌다.
  syncCheats(); // 개발자 치트(관리자 계정만) — 프로필 값을 플레이어에 넣고 켜져 있으면 왼쪽 위에 표시한다
  if (player.controls.isLocked || (pvpMode && appState === "match")) {
    if (appState === "lobby" || appState === "pvpWaiting" || appState === "mapTest") {
      // 로비, 그리고 1v1 상대를 기다리는 동안(대전 맵에 순간이동한 채로 대기 —
      // "매칭 상관없이 바로 이동" 요청): 둘 다 전투/라운드 없이 그냥 걸어다니기만 한다.
      // roundManager.update()를 안 부르니 state가 그대로 멈춰 있어 canPlayerAct()가
      // 자연히 false가 되고, 사격도 저절로 막힌다(별도 방어 코드 불필요).
      player.update(dt);
    } else if (roundManager.state === "active" || appState === "range") {
      // 사격장(appState "range")도 이 갈래다 — 라운드 없이 늘 교전 중처럼 쏘고, 적 대신 과녁 인형이 움직인다(아래).
      // 점사(burstCount) 무기는 트리거를 한 번만 눌러도(짧게 클릭해도) 마우스를 뗀 뒤까지
      // "따따딱" 나머지 발이 자동으로 마저 나가야 한다 — midBurst가 그동안 계속 참이라
      // firing이 꺼져도 이 프레임 루프가 이어서 fire()를 불러 준다.
      // 활·수류탄은 누르고 있는 동안 "겨누는" 중이라 연사하지 않는다 — 뗄 때 한 번 나간다.
      // 개발자 치트 — 에임: 쏘거나 조준하는 동안 앞쪽의 보이는 적 머리에 조준을 붙인다(쏘기 전에 돌려야 이번 발이 머리로 간다).
      if (player.cheats.aim && (firing || aiming)) cheatAim();
      // 바늘(def.perClick)은 누를 때마다 하나 — 누르고 있어도 이어서 깔리지 않는다(누른 순간은 handleFirePressed가 깐다).
      if (!holdToRelease(player.activeWeapon.def) && !player.activeWeapon.def.perClick && (firing || player.activeWeapon.midBurst)) {
        handlePrimaryFire();
      }
      player.update(dt);
      // RemotePlayer.update(dt)는 뒤의 봇 전용 인자(플레이어 위치/피격 콜백)를 그냥 무시한다 —
      // 그래서 여기서 모드 분기 없이 같은 호출로 연습 모드/랭크 대전 둘 다 처리된다. 적
      // 팀은 최대 3명, 팀원(2v2/3v3)은 최대 2명이라 둘 다 루프로 돈다.
      // 네 번째 인자는 봇이 방아쇠를 당길 때마다(맞든 빗나가든) 부르는 콜백이다 — 예전엔
      // 봇의 사격이 완전히 무음이라 맞기 전까지 쏘는지도 몰랐다(0. 설계/2. 게임 시스템.md
      // "봇 AI"). RemotePlayer.update는 이 인자들을 그냥 무시한다.
      if (appState === "range") {
        rangeTargets.update(dt);
        updateRangeExtras(dt);
      } else {
        for (const enemy of opponents) {
          // 봇이 든 무기의 소리로 낸다(사용자 요청 — 봇이 스나이퍼를 들면 스나이퍼 소리가
          // 나야 무슨 총에 맞는지 듣고 안다). 실제 사람의 발사음은 위치 보고로 낸다(onRemoteShots).
          enemy.update(dt, camera.position, (dmg) => damageLocalPlayer(dmg, BOT_ROW),
            () => {
              // 쏜 방향에서 들린다 — 거리만이 아니라 좌우도(소리로 위치를 읽을 수 있게).
              const sp = spatialFor(enemy.group.position);
              playEnemyShot(enemy.weaponId ?? "assaultRifle", sp.distance, sp.pan);
            });
        }
        trackEnemyVisibility();
      }
      for (const teammate of teammates) teammate.update(dt);
      if (pvpMode) {
        // 시선은 YXZ 순서로 풀어 보낸다 — camera.rotation(기본 XYZ 순서)의 y는 위·아래를 보거나
        // 뒤를 돌면 실제 좌우 각도와 어긋나(상대 화면에서 엉뚱한 쪽을 봤다) 쓸 수 없다.
        _lookEuler.setFromQuaternion(camera.quaternion, "YXZ");
        multiplayer.sendState({
          pos: [camera.position.x, Math.max(0, player.feetY), camera.position.z],
          rotY: _lookEuler.y,
          rotX: Math.round(_lookEuler.x * 1000) / 1000,
          hp: player.hp,
          alive: player.alive,
          w: player.activeWeapon.def.id,
          f: shotSeq,
          sk: equippedSkin(player.activeWeapon.def.id) ?? undefined,
          cs: outfitCode(), // 입은 꾸미기 [얼굴, 위옷, 바지] — 상대 화면의 내 몸(remotePlayer.js)
          rs: spawnSeq,
          bs: blastSeq,
        });
      }
      updateC4(dt);
      updateGrenades(dt);
      updateLassos(dt);
      updateRockets(dt);
      updateFlameStream(dt);
      updateBandage(dt);
    } else {
      cancelBandage(); // 교전이 끝났으면(라운드 종료·대기) 감던 붕대는 취소
      player.activeWeapon.update(dt);
      // 교전 중이 아니면(대기·재장전 등) 새 불꽃은 안 나오고, 이미 나온 것만 마저 사라진다.
      flameActive = false;
      flameFx.update(dt, false, null, _flameDir, WEAPONS.flamethrower.range);
    }
    paintFx.update(dt);
    updateNeedles(dt); // 바늘은 라운드 사이에도 오르내린다(찌르는 건 교전 중에만)
    updateNeedleGhost();
    stopperFx.update(dt);
    streakFx.update(dt);
    bubbleFx.update(dt);
    cannonballFx.update(dt);
    explosionFx.update(dt); // 폭발 연기는 라운드가 끝난 뒤에도 마저 흩어진다
    killFx.update(dt);
    // 지금 든 무기를 들고 있던 시간 — 교전 중(active)에만 센다(무기별 통계용).
    if (appState === "match" && roundManager.state === "active") {
      weaponStatFor(player.activeWeapon.def.id).heldMs += dt * 1000;
    }
    if (appState === "match") roundManager.update(dt);
    // 관전 화면용 스코어·라운드 단계 — 위치(state)는 교전 중에만 나가므로 따로 초당 4번 보낸다.
    if (pvpMode && appState === "match") {
      statusTimer -= dt;
      if (statusTimer <= 0) {
        statusTimer = 0.25;
        multiplayer.sendStatus(matchStatusPayload());
      }
    }
  }

  // 맵 장식 — 깜빡이는 등·흐르는 화살표처럼 스스로 움직이는 것(userData.animate)은 그걸 부르고,
  // 나머지(떠 있는 보석)는 천천히 돌린다.
  for (const deco of mapDecorations) {
    if (deco.userData.animate) deco.userData.animate(dt);
    else deco.rotation.y += dt * (deco.userData.spinSpeed ?? 0.3);
  }

  updateAim(dt);

  // 지속음 — 화염방사기의 불꽃 소리, 미니건의 모터 소리(사용자 요청). 켜고 끄는 순간에만
  // 소리가 바뀐다(src/weaponSound.js의 updateWeaponLoops).
  const holdingFire = ((appState === "match" && roundManager.state === "active") || appState === "range") && firing && canPlayerAct();
  updateWeaponLoops({
    flame: flameActive,
    flameStyle: flameStyle(equippedSkin("flamethrower")),
    minigun: holdingFire && player.activeWeapon.def.id === "minigun" && player.activeWeapon.ammo > 0,
    minigunStyle: { cyberMinigun: "cyber", crystalMinigun: "crystal", retroMinigun: "retro" }[equippedSkin("minigun")] ?? null,
  });

  // 재장전이 **시작된 프레임**을 잡아 뷰모델에 알린다 — 활이 새 화살을 끼우는 모션에
  // 쓴다(사용자 요청 — "재장전 할때는 다시 끼우는것도"). reloadProgress만으로는 "시작한
  // 순간"을 알 수 없고, 재장전은 R키 말고 다른 경로에서도 시작될 수 있어 상태 변화를 본다.
  const reloadingNow = player.activeWeapon.reloading;
  if (reloadingNow && !wasReloading) {
    viewmodel.onReloadStart();
    if (player.activeWeapon.def.id === "bow") playBowNock(equippedSkin("bow"));
  }
  wasReloading = reloadingNow;

  viewmodel.update(dt, {
    ammo: player.activeWeapon.ammo,
    reloadCount: player.activeWeapon.reloadAmount,
    moving: player.moving,
    reloading: player.activeWeapon.reloading,
    reloadProgress: player.activeWeapon.reloadProgress,
    ready: roundManager.state === "active" || appState === "range",
    // 활 — 당긴 정도를 모델에 넘겨 시위·화살이 실제로 뒤로 끌려가게 한다.
    chargeRatio: player.activeWeapon.chargeRatio ?? 0,
    // 조준 중이면 총을 눈앞으로 끌어올려 **그 총에 달린 조준기**를 들여다보게 한다
    // (사용자 요청 — "그 총에 달려 있는 스코프로 보라고").
    aiming: aiming && !!player.activeWeapon.def.zoomFov,
  });

  updateHUD({
    playerHP: player.hp,
    timeLeft: roundManager.timeLeft,
    playerScore: roundManager.playerScore,
    botScore: roundManager.botScore,
    mySide,
    weapon: player.activeWeapon,
    state: appState === "range" ? "active" : roundManager.state, // 사격장엔 카운트다운 · 라운드 표시가 없다
    countdownLeft: roundManager.countdownLeft,
    // 붕대 감기 진행(없으면 null)과, 지금 장착한 세 무기 — 재사용 대기 시간 표시에 쓴다.
    channel: bandage ? { t: bandage.t, seconds: bandage.seconds, pet: equippedSkin("medkit") === "meowMedkit" } : null,
    // 스토퍼(밧줄)에 묶였으면 남은 시간(화면 가장자리 밧줄빛 테두리 + 가운데 아래 "묶임" 막대).
    rooted: player.alive && player.rooted ? { left: player.rootLeft, total: rootTotal || player.rootLeft } : null,
    equipped: [1, 2, 3].map((slot) => player.loadout[slot][player.loadoutIndex[slot]]).filter(Boolean),
  });

  // 시작 메뉴 · 로그인 화면이 화면을 다 덮고 있으면 3D는 그리지 않는다 — 보이지 않는 그림이다(ui.js의 screenCovered).
  // 게임 진행(위)은 그대로 돈다. 메뉴를 닫으면 다음 프레임부터 다시 그린다.
  if (screenCovered()) return;

  // 폭발 화면 흔들림 — 그리는 동안만 카메라를 옮긴다(src/explosionFx.js와 함께, explodeRocket 참고).
  let shaken = false;
  if (shakeAmp > 0) {
    shakeTime += dt;
    const k = Math.max(0, 1 - shakeTime / 0.6);
    if (k <= 0) {
      shakeAmp = 0;
    } else {
      const a = shakeAmp * k * k;
      _shakeOffset.set((Math.random() - 0.5) * a, (Math.random() - 0.5) * a, (Math.random() - 0.5) * a * 0.5);
      camera.position.add(_shakeOffset);
      shaken = true;
    }
  }
  renderer.render(scene, camera);
  if (shaken) camera.position.sub(_shakeOffset);

  // 뷰모델은 월드를 다 그린 뒤 깊이만 지우고 덧그린다 — 벽에 파고들지 않게.
  renderer.autoClear = false;
  renderer.clearDepth();
  renderer.render(viewmodel.scene, viewmodel.camera);
  renderer.autoClear = true;
}

animate();
