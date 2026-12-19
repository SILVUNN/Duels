import { VERSION_LABEL } from "./version.js";
import { nameHtml, setNameText, displayName, formatClubName, rememberClubTag, frameOf, frameHtml, trackFrame } from "./clubTag.js";
import { CHARACTER, WEAPONS, SKINS, SKIN_RARITIES, KEYBIND_ACTIONS, PREFERENCES, CROSSHAIR, ROULETTE, ROULETTE_SKIN_RARITIES, MATCH, PASS, SKIN_DRAW, COSMETICS, COSMETIC_SLOTS, EARLY_ACCESS, CLUB, LEVEL, WEAPON_BOARD_REWARDS, PROFILE_DECO, DAILY_SHOP, MEMBERSHIP } from "./config.js";
import { tryAutoplayOpeningSting, playOpeningStingNow, playOpeningImpact } from "./openingSound.js";
import { createOpeningFx } from "./openingFx.js";
import { startMenuMusic, stopMenuMusic, isMenuMusicPlaying, applyMusicVolume } from "./menuSound.js";
import { applySfxVolume } from "./audioBus.js";
import { getPreference, setPreference } from "./preferences.js";
import { getBinding, setBinding, resetKeybinds, codeLabel, captureNextInput } from "./keybinds.js";
import { playButtonClick, playShopPurchase, playShopReroll, playAchievement } from "./uiSound.js";
import { getCrosshair, setCrosshair, resetCrosshair, crosshairSvg, applyCrosshair } from "./crosshair.js";
import { ACHIEVEMENT_CATS, achievementById, titleById, tierPoints, tierGems, TITLES, parseSeasonId } from "./achievements.js";
import { getLanguage, setLanguage, t, translateRankLabel, translateWeaponName, translateSkinName, translateRarity, translateCosmeticName, translateCosmeticSlot } from "./language.js";
import { rankEmblemSvg, rankEmblemSymbol } from "./rankEmblem.js";
import { addRankPoints, rankPointsGap, getRankInfo, getDisplayRankInfo, getDisplayRankProgress, getRankProgress, rankStepRp, rankStakes, matchRankRange, RANK_TIERS, RANK_COLORS, seasonAt, PRO_RANK_CUTOFF, ELITE } from "./ranks.js";
import { gemPriceHtml, coinAmountHtml, gemShapeHtml, giftShapeHtml, weaponShapeHtml, rubyAmountHtml, symbolShapeHtml } from "./currencyIcons.js";
import { passRewardFor, passBonusDraws, passTrackTotals, PASS_SKIN_GEMS } from "./pass.js";
import { drawPoolFor, drawRaritiesFor, drawShardsFor, drawPriceWon, DRAW_ZONES } from "./skinDraw.js";
import { createDrawFx } from "./drawFx.js";
import { playDrawCharge, playDrawSuspense, playDrawFlick, playDrawJackpot, playRouletteSpin, playRouletteWin, rouletteTickTimes, playRankMotionSound, playRankFallSound, playRoundWinFanfare, playEaUpgrade, playEaBreak, playEaProtected, playEaFinalize, playEaCharge, eaBoltTimes } from "./uiSound.js";
import { EA_MAX_STAGE, eaPayout } from "./earlyAccess.js";
// 신뢰도 기준치·안내 문구는 전부 src/trust.js 하나에서 읽는다 — 버튼을 막는 조건과
// 화면 문구가 어긋나지 않게(0. 설계/8. 신뢰도.md).
import { TRUST_MAX, TRUST_RANKED_MIN, TRUST_TEAM_MIN, pointsToUnlockRanked, pointsToUnlockTeam, matchesToExceed } from "./trust.js";
// 리더보드 레벨 탭의 경험치 막대용 — 레벨업 필요 경험치 공식 하나를 profile.js와 공유한다.
import { expToNext } from "./profile.js";
import { progressKind, progressLabels } from "./weaponProgress.js";
import { levelBadgeHtml, setLevelTier, formatLevelFull, formatLevelCompact, levelTier as levelTierOf, LEVEL_TIERS, nextLevelTier } from "./levelBadge.js";
import { balanceState, recentVerdicts, verdictOf, changeDirection, statInfo, formatStatValue, VERDICT_DAYS } from "./balance.js";

const el = (id) => document.getElementById(id);

const openingScreenEl = el("openingScreen");
const openingSoundButtonEl = el("openingSoundButton");
const openingVersionEl = el("openingVersion");
const endLobbyButtonEl = el("endLobbyButton");
const endRankCardEl = el("endRankCard");
const endRankEmblemEl = el("endRankEmblem");
const endRankLabelEl = el("endRankLabel");
const endRankDeltaEl = el("endRankDelta");
const endRankFillEl = el("endRankFill");
const endRankPerfEl = el("endRankPerf");
const endRankPointsEl = el("endRankPoints");
const chargeGaugeEl = el("chargeGauge");
// 충전 게이지의 단계 눈금 — 1단계·2단계에 도달하는 자리를 "최고 단계까지 당긴 시간" 대비
// 비율로 놓는다. 예전엔 index.html에 30%·50%로 박혀 있어서 충전 시간을 바꾸면 눈금만 옛
// 자리에 남았다(사용자 확정으로 0.5 · 0.8 · 1.3초가 되며 고쳤다).
{
  const stages = WEAPONS.bow.chargeStages;
  const full = stages[stages.length - 1].time;
  chargeGaugeEl.querySelectorAll(".chargeTick").forEach((tick, i) => {
    const stage = stages[i + 1];
    if (stage && i + 1 < stages.length - 1) tick.style.setProperty("--at", `${((stage.time / full) * 100).toFixed(1)}%`);
    else tick.hidden = true;
  });
}
const chargeFillEl = el("chargeFill");
const chargeStageTextEl = el("chargeStageText");
const openingCanvasEl = el("openingCanvas");
const openingShakeEl = el("openingShake");
const hudEl = el("hud");
const lobbyHintEl = el("lobbyHint");
const waitTimerEl = el("waitTimer");
const waitTimerValueEl = el("waitTimerValue");
const waitTimerLabelEl = el("waitTimerLabel");
const waitTimerModeEl = el("waitTimerMode");
const hpPlayerEl = el("hpPlayer");
const hpNumberEl = el("hpNumber");
const hpValueEl = el("hpValue");
el("hpMax").textContent = `/ ${CHARACTER.maxHP}`;
const timerEl = el("timer");
const scoreBlueEl = el("scoreBlue");
const scoreRedEl = el("scoreRed");
const teamBlueEl = el("teamBlue");
const teamRedEl = el("teamRed");
const scoreboardEl = el("scoreboard");
const sbRoundsEl = el("sbRounds");
const sbBlueRowsEl = el("sbBlueRows");
const sbRedRowsEl = el("sbRedRows");
const sbBlueScoreEl = el("sbBlueScore");
const sbRedScoreEl = el("sbRedScore");
const roundWinEl = el("roundWin");
const rwBlueEl = el("rwBlue");
const rwRedEl = el("rwRed");
const rwRaysEl = roundWinEl.querySelector(".rwRays");
const rwSparksEl = roundWinEl.querySelector(".rwSparks");
const fpsValueEl = el("fpsValue");
const pingValueEl = el("pingValue");
const weaponNameEl = el("weaponName");
const ammoTextEl = el("ammoText");
const cooldownTrayEl = el("cooldownTray");
const channelBarEl = el("channelBar");
const rootedHudEl = el("rootedHud");
const rootedVignetteEl = el("rootedVignette");
const rootedLabelEl = el("rootedLabel");
const rootedFillEl = el("rootedFill");
const channelLabelEl = el("channelLabel");
const channelFillEl = el("channelFill");
const reloadIndicatorEl = el("reloadIndicator");
const reloadTextEl = el("reloadText");
const reloadSecondsEl = el("reloadSeconds");
const reloadFillEl = el("reloadFill");
const bannerEl = el("banner");
const hitMarkerEl = el("hitMarker");
const scopeOverlayEl = el("scopeOverlay");
const blockerEl = el("blocker");
const countdownEl = el("countdown");
const endScreenEl = el("endScreen");
const endHeroWordEl = el("endHeroWord");
const endSideMineEl = el("endSideMine");
const endSideTheirsEl = el("endSideTheirs");
const endPipsMineEl = el("endPipsMine");
const endPipsTheirsEl = el("endPipsTheirs");
const endFxParticlesEl = el("endFxParticles");
const endTitleEl = el("endTitle");
const endOutcomeTagEl = el("endOutcomeTag");
const endScoreMineEl = el("endScoreMine");
const endScoreTheirsEl = el("endScoreTheirs");
const endExpTotalEl = el("endExpTotal");
const endExpRowsEl = el("endExpRows");
const endExpLevelEl = el("endExpLevel");
const endExpBadgeEl = el("endExpBadge");
const endExpFillEl = el("endExpFill");
const endExpTextEl = el("endExpText");
const endLevelUpNoteEl = el("endLevelUpNote");
const endRankLineEl = el("endRankLine");
const endSaveWarningEl = el("endSaveWarning");
const mapLabelEl = el("mapLabel");
const difficultyLabelEl = el("difficultyLabel");
const teamSizeLabelEl = el("teamSizeLabel");
const weaponSelectPanelEl = el("weaponSelectPanel");
const weaponSelectOptions = [...document.querySelectorAll(".weaponSelectOption")];
const shopButtonEl = el("shopButton");
const shopScreenEl = el("shopScreen");
const shopStatusEl = el("shopStatus");
const shopBuyButtons = [...document.querySelectorAll(".shopBuyBtn")];
const shopCloseButtonEl = el("shopCloseButton");
const shopPreviewEl = el("shopPreview");
const shopPreviewNameEl = el("shopPreviewName");
const shopPreviewStateEl = el("shopPreviewState");
const shopPreviewHintEl = el("shopPreviewHint");
const shopPreviewZoomButtonEl = el("shopPreviewZoomButton");
const shopUnlockBurstEl = el("shopUnlockBurst");
const skinShopButtonEl = el("skinShopButton");
const skinShopScreenEl = el("skinShopScreen");
const skinShopStatusEl = el("skinShopStatus");
const bundleSectionEl = el("bundleSection");
const bundleListEl = el("bundleList");
const bundleStatusEl = el("bundleStatus");

// 내 랭크 리더보드 등수 — "상위 500위까지만 프로 · 5000점 이상 상위 100위는 엘리트"를 본인 화면에도 적용하려면(사용자 지적
// "랭크전 눌렀을떄 랭크도 듀얼 5로 표시가 되야지") 점수만으로는 알 수 없어서 서버가 알려준
// 등수가 필요하다. main.js가 로그인·랭크전 패널 열기·랭크전 종료 때 채워 준다.
// null이면 "아직 모름" — 그때는 누르지 않고 점수 기준 그대로 보여준다.
let myRankPosition = null;

// 지금 알고 있는 내 리더보드 등수 — main.js가 매치 전후로 엘리트였는지 견줄 때 읽는다(엘리트 승급 · 강등 모션).
export function getMyRankPosition() {
  return myRankPosition;
}

export function setMyRankPosition(position) {
  myRankPosition = typeof position === "number" ? position : null;
}
const skinBuyButtons = [...document.querySelectorAll(".skinBuyBtn")];
const skinShopCloseButtonEl = el("skinShopCloseButton");
const skinShopPreviewNameEl = el("skinShopPreviewName");
const skinShopPreviewRarityEl = el("skinShopPreviewRarity");
const skinShopPreviewExistEl = el("skinShopPreviewExist"); // 얼티밋만 — 세상에 몇 개 있는지
const skinShopPreviewStateEl = el("skinShopPreviewState");
const patchNotesButtonEl = el("patchNotesButton");
const patchNotesScreenEl = el("patchNotesScreen");
const patchNotesBodyEl = el("patchNotesBody");
const patchNotesCloseButtonEl = el("patchNotesCloseButton");
const rulesButtonEl = el("rulesButton");
const authRulesLinkEl = el("authRulesLink");
const rulesScreenEl = el("rulesScreen");
const rulesBodyEl = el("rulesBody");
const rulesCloseButtonEl = el("rulesCloseButton");
const profileButtonEl = el("profileButton");
const profileScreenEl = el("profileScreen");
const profileStreakEl = el("profileStreak");
const profileStreakBestEl = el("profileStreakBest");
// 연승 불꽃 — 프로필 연승 칩과 결과창의 연승 줄이 같은 그림을 쓴다.
const STREAK_FLAME_SVG = `<svg class="streakFlame" viewBox="0 0 24 24" aria-hidden="true">` +
  `<path class="outer" d="M12 2.5c1.1 3.4 5.3 5.4 5.3 10.6a5.3 5.3 0 0 1-10.6 0c0-2 .9-3.4 2-4.6.2 1.9 1.1 2.9 2.1 2.9 1.1-2.5-.1-5.5 1.2-8.9z"/>` +
  `<path class="inner" d="M12 11.2c.6 1.8 2.7 2.7 2.7 5.1a2.7 2.7 0 0 1-5.400 0c0-1.100.5-1.800 1-2.400.1.900.6 1.400 1.100 1.400.5-1.300 0-2.500.6-4.100z"/></svg>`;
const profilePanelEl = el("profilePanel");
const profileAvatarEl = el("profileAvatar");
const profileIdentityNameEl = el("profileIdentityName");
const profileStatExpFillEl = el("profileStatExpFill");
const profileStatExpTextEl = el("profileStatExpText");
const profileCloseButtonEl = el("profileCloseButton");
const profileStatMaxRankValueEl = el("profileStatMaxRankValue");
const profileStatCurrentRankValueEl = el("profileStatCurrentRankValue");
const profileStatMaxRankRpEl = el("profileStatMaxRankRp");
const profileStatCurrentRankRpEl = el("profileStatCurrentRankRp");
const profileStatCurrentRankFillEl = el("profileStatCurrentRankFill");
const profileStatCurrentRankNextEl = el("profileStatCurrentRankNext");
const profileMaxRankEmblemEl = el("profileMaxRankEmblem");
const matchBotRankRowEl = el("matchBotRankRow");
const matchBotRankOptionsEl = el("matchBotRankOptions");
const matchBotRankedButtonEl = el("matchBotRankedButton");
const matchBotRankedSubEl = el("matchBotRankedSub");
const rankMotionScreenEl = el("rankMotionScreen");
const rankMotionStageEl = el("rankMotionStage");
const rankMotionTitleEl = el("rankMotionTitle");
const rankMotionLabelEl = el("rankMotionLabel");
const rankMotionHintEl = el("rankMotionHint");
const rankMotionSparksEl = el("rankMotionSparks");
const rankMotionFromEl = el("rankMotionFrom");
const rankMotionToEl = el("rankMotionTo");
const rankMotionConvergeEl = el("rankMotionConverge");
const rankMotionEmbersEl = el("rankMotionEmbers");
const rankMotionCracksEl = el("rankMotionCracks");
const rankMotionFragmentsEl = el("rankMotionFragments");
const rankMotionRouteEl = el("rankMotionRoute");
const rankMotionPipsEl = el("rankMotionPips");
const rankMotionRpEl = el("rankMotionRp");
const rankMotionRpFillEl = el("rankMotionRpFill");
const rankMotionRpTextEl = el("rankMotionRpText");
const profileCurrentRankEmblemEl = el("profileCurrentRankEmblem");
const profileStatLevelValueEl = el("profileStatLevelValue");
const profileExpBlockEl = el("profileExpBlock");
const profileExpFromEl = el("profileExpFrom");
const profileExpToEl = el("profileExpTo");
const profileStatTotalKillsValueEl = el("profileStatTotalKillsValue");
const profileStatMaxKillsValueEl = el("profileStatMaxKillsValue");
const profileStatDeathsValueEl = el("profileStatDeathsValue");
const settingsButtonEl = el("settingsButton");
const settingsScreenEl = el("settingsScreen");
const keybindListEl = el("keybindList");
const keybindResetButtonEl = el("keybindResetButton");
const settingsCloseButtonEl = el("settingsCloseButton");
const langOptionButtons = [...document.querySelectorAll(".langOption")];
const dormancyBlockEl = el("dormancyBlock");
const dormancyCountEl = el("dormancyCount");
const dormancyBarFillEl = el("dormancyBarFill");
const dormancyDeadlineEl = el("dormancyDeadline");
const dormancyPenaltyEl = el("dormancyPenalty");
const trustButtonEl = el("trustButton");
const trustButtonValueEl = el("trustButtonValue");
const trustScreenEl = el("trustScreen");
const weaponProgressBadgeEl = el("weaponProgressBadge");
const trustPanelEl = el("trustPanel");
const trustCloseButtonEl = el("trustCloseButton");
const trustValueEl = el("trustValue");
const trustStateEl = el("trustState");
const trustArcEl = el("trustArc");
const trustArcGlowEl = el("trustArcGlow");
const trustTicksEl = el("trustTicks");
const trustZonesEl = el("trustZones");
const trustKnobEl = el("trustKnob");
const trustStatusEl = el("trustStatus");
const trustGateEls = {
  normal: el("trustGateNormal"),
  team: el("trustGateTeam"),
  ranked: el("trustGateRanked"),
};
const trustNextPenaltyEl = el("trustNextPenalty");
const trustPenaltyNoteEl = el("trustPenaltyNote");
const trustNextRecoveryEl = el("trustNextRecovery");
const trustStreakPipsEl = el("trustStreakPips");
const trustStreakNoteEl = el("trustStreakNote");
const trustLeaveCountEl = el("trustLeaveCount");
const trustLockTextEl = el("trustLockText");
const endTrustLineEl = el("endTrustLine");
const rankButtonEl = el("rankButton");
const rankScreenEl = el("rankScreen");
const rankCloseButtonEl = el("rankCloseButton");
const rankPanelEl = el("rankPanel");
const seasonLabelTextEl = el("seasonLabelText");
const seasonCountdownTimerEl = el("seasonCountdownTimer");
const pollButtonEl = el("pollButton");
const pollScreenEl = el("pollScreen");
const pollStatusEl = el("pollStatus");
const pollCreateFormEl = el("pollCreateForm");
const pollQuestionInputEl = el("pollQuestionInput");
const pollOptionInputEls = [...document.querySelectorAll(".pollOptionInput")];
const pollCreateSubmitButtonEl = el("pollCreateSubmitButton");
const pollListEl = el("pollList");
const pollCloseButtonEl = el("pollCloseButton");
const leaderboardButtonEl = el("leaderboardButton");
const leaderboardScreenEl = el("leaderboardScreen");
const leaderboardTabEls = [...document.querySelectorAll(".leaderboardTab")];
const leaderboardStatusEl = el("leaderboardStatus");
const leaderboardPodiumEl = el("leaderboardPodium");
const leaderboardListWrapEl = el("leaderboardListWrap");
const leaderboardListEl = el("leaderboardList");
const leaderboardMyRankEl = el("leaderboardMyRank");
const leaderboardCloseButtonEl = el("leaderboardCloseButton");
const leaderboardPanelEl = el("leaderboardPanel");
const leaderboardTotalEl = el("leaderboardTotal");
const leaderboardSeasonLabelEl = el("leaderboardSeasonLabel");
const leaderboardSeasonTimeEl = el("leaderboardSeasonTime");
const leaderboardColTierEl = el("leaderboardColTier");
const leaderboardColValueEl = el("leaderboardColValue");
const profileLevelEl = el("profileLevel");
const profileExpFillEl = el("profileExpFill");
const profileExpTextEl = el("profileExpText");
const profileLevelBoxEl = el("profileLevelBox");
const profileLevelBadgeEl = el("profileLevelBadge");
const profileGemsEl = el("profileGems");
const profileCoinsEl = el("profileCoins");
const profileRubiesEl = el("profileRubies");
const profileDrawsEl = el("profileDraws");
const rankLabelEl = el("rankLabel");
const rankBarFillEl = el("rankBarFill");
const rankPointsTextEl = el("rankPointsText");
const rankDivisionPipsEl = el("rankDivisionPips");
const rankProgressNextEl = el("rankNextHint");
const rankLadderEl = el("rankLadder");
const rankPeakEl = el("rankPeak");
// 랭크전 허브(사용자 요청 — "랭크전을 훨씬 더 세련되게 해줘") — 시즌 기록 · 한 판에 걸린 점수 · 매칭 범위 ·
// 바로 시작 버튼.
const rankStatMatchesEl = el("rankStatMatches");
const rankStatPositionEl = el("rankStatPosition");
const rankStakeWinEl = el("rankStakeWin");
const rankStakeLoseEl = el("rankStakeLose");
const rankRangeChipsEl = el("rankRangeChips");
const rankGoalsEl = el("rankGoals");
const rankKickerEl = el("rankKicker");
const rankWatermarkEl = el("rankWatermark");
const rankSparksEl = el("rankSparks");
const seasonProgressFillEl = el("seasonProgressFill");
const rankCloseXEl = el("rankCloseX");
const rankPlayButtonEl = el("rankPlayButton");
const rankPlaySizeEl = el("rankPlaySize");
const questRows = [...document.querySelectorAll(".questRow")];
const questResetTimerEl = el("questResetTimer");
const weaponQuestListEl = el("weaponQuestList");
const weaponQuestResetTimerEl = el("weaponQuestResetTimer");
const onlineCountEl = el("onlineCount");
const pauseOverlayEl = el("pauseOverlay");
const pauseMessageEl = el("pauseMessage");
const announcementModalEl = el("announcementModal");
const announcementMessageEl = el("announcementMessage");
const announcementCloseButtonEl = el("announcementCloseButton");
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
const normalFindButtonEl = el("normalFindButton");
const teamSizeSegEl = el("teamSizeSeg");
const pvpFindSizeEl = el("pvpFindSize");
const menuRankCardEl = el("rankButton");
const menuRankEmblemEl = el("menuRankEmblem");
const menuRankLabelEl = el("menuRankLabel");
const menuRankFillEl = el("menuRankFill");
const menuRankPointsEl = el("menuRankPoints");
const authUserAvatarEl = el("authUserAvatar");
const normalPickerEl = el("normalPicker");
const normalPickerCloseEl = el("normalPickerClose");
const pvpPenaltyTextEl = el("pvpPenaltyText");
const matchmakingScreenEl = el("matchmakingScreen");
const matchmakingTitleEl = el("matchmakingTitle");
const matchmakingSubEl = el("matchmakingSub");
const chargeButtonEl = el("chargeButton");
const chargeScreenEl = el("chargeScreen");
const chargeBodyEl = el("chargeBody");
const chargeStatusEl = el("chargeStatus");
const chargePackagesEl = el("chargePackages");
const chargePackageButtons = [...document.querySelectorAll(".chargePackageBtn")];
const coinPackagesEl = el("coinPackages");
const coinPackageButtons = [...document.querySelectorAll(".coinPackageBtn")];
const drawPackagesEl = el("drawPackages");
const drawPackageButtons = [...document.querySelectorAll(".drawPackageBtn")];
const chargeWidgetAreaEl = el("chargeWidgetArea");
const chargePayButtonEl = el("chargePayButton");
const chargeCloseButtonEl = el("chargeCloseButton");
const rouletteButtonEl = el("rouletteButton");
const rouletteScreenEl = el("rouletteScreen");
const rouletteStatusEl = el("rouletteStatus");
const rouletteWheelWrapEl = el("rouletteWheelWrap");
const rouletteWheelEl = el("rouletteWheel");
const rouletteLabelsEl = el("rouletteLabels");
const rouletteDividersEl = document.querySelector(".rouletteDividers");
const roulettePocketsEl = document.querySelector(".roulettePockets");
const rouletteBallEl = el("rouletteBall");
const rouletteWinWedgeEl = el("rouletteWinWedge");
const rouletteWinBurstEl = el("rouletteWinBurst");
const rouletteWinFxEl = el("rouletteWinFx");
const rouletteWinFxRingsEl = rouletteWinFxEl.querySelector(".rwRings");
const rouletteWinFxConfettiEl = rouletteWinFxEl.querySelector(".rwConfetti");
const rouletteWinFxBannerEl = rouletteWinFxEl.querySelector(".rwBanner");
const roulettePanelEl = el("roulettePanel");
const rouletteOddsListEl = el("rouletteOddsList");
const rouletteCoinBalanceEl = el("rouletteCoinBalance");
const rouletteSpinButtonEl = el("rouletteSpinButton");
const rouletteQuickSpinToggleEl = el("rouletteQuickSpinToggle");
const rouletteCloseButtonEl = el("rouletteCloseButton");
const cashPayScreenEl = el("cashPayScreen");
const cashPayTitleEl = el("cashPayTitle");
const cashPayStatusEl = el("cashPayStatus");
const cashPayWidgetAreaEl = el("cashPayWidgetArea");
const cashPayButtonEl = el("cashPayButton");
const cashPayCloseButtonEl = el("cashPayCloseButton");

let bannerTimeout = null;

// 게임을 처음 열면 3초간 "DUELS" 오프닝이 화면을 덮고 있다가 걷힌다(사용자 확정) — 그
// 아래 로그인 화면 등은 이미 정상적으로 그려져 있어, 걷히는 순간 바로 보인다. 효과음은
// openingSound.js가 합성해서 재생하는데, 브라우저 자동재생 정책 때문에 이 시점엔 막힐 수
// 있다 — 그 경우에만(또는 400ms 안에 결과를 알 수 없으면) 작은 사운드 버튼을 보여준다.
// 버튼 클릭은 진짜 사용자 동작이라 그 안에서는 항상 재생된다.
// 오프닝 연출의 **박자**(사용자 요청 — "겁나 고퀄하게"). CSS 애니메이션의 지연 시간과
// 반드시 같은 값을 쓴다 — 한쪽만 고치면 번쩍임과 글자가 따로 논다(0. 설계/2. 게임
// 시스템.md "오프닝 타이틀"의 표가 원본이다).
const OPENING_IMPACT_MS = 950; // 마지막 글자가 꽂히는 순간 — 플래시·충격파·흔들림·타격음
const OPENING_HIDE_MS = 3200; // 화면이 걷히기 시작하는 시각
const OPENING_SHAKE_MS = 440; // .shake 클래스를 붙여 두는 시간(CSS 애니메이션 길이와 같게)

export function startOpeningScreen() {
  // 타이틀 아래 작은 버전 표기 — 번역이 필요 없는 값이라 renderVersion을 기다리지 않고
  // (그쪽은 로그인 흐름에서 불린다) 오프닝이 뜨는 지금 바로 채운다.
  openingVersionEl.textContent = VERSION_LABEL;

  // 먼지·광선·충격파·그레인을 그리는 캔버스 층(src/openingFx.js). 화면이 걷힐 때 반드시
  // stop()을 불러 프레임 루프를 끊는다 — 안 그러면 보이지도 않는 화면을 계속 그린다.
  // 효과 층이 무슨 이유로든 실패해도 **오프닝과 게임 시작은 막히면 안 된다** — 여기는
  // main.js가 가장 먼저 부르는 경로라, 여기서 던지면 화면이 영영 안 넘어간다.
  let fx = { start() {}, impact() {}, stop() {}, resize() {} };
  try {
    fx = createOpeningFx(openingCanvasEl);
    fx.start();
  } catch {
    // 캔버스를 못 쓰는 환경 — CSS 층(빛무리·글자·플래시)만으로도 오프닝은 성립한다.
  }
  const onResize = () => { try { fx.resize?.(); } catch { /* 무시 */ } };
  globalThis.addEventListener("resize", onResize);

  let resolved = false;
  tryAutoplayOpeningSting().then((played) => {
    resolved = true;
    if (!played) openingSoundButtonEl.hidden = false;
  });
  setTimeout(() => { if (!resolved) openingSoundButtonEl.hidden = false; }, 400);

  // 임팩트 — 글자가 꽂히는 그 순간에 캔버스 충격파·불꽃, 화면 흔들림, 타격음이 한꺼번에
  // 터진다. 세 가지가 **같은 시각**이어야 한 방으로 느껴진다.
  setTimeout(() => {
    try { fx.impact(); } catch { /* 효과 층 실패가 연출 전체를 막지 않게 */ }
    playOpeningImpact();
    openingShakeEl.classList.add("shake");
    setTimeout(() => openingShakeEl.classList.remove("shake"), OPENING_SHAKE_MS);
  }, OPENING_IMPACT_MS);

  setTimeout(() => {
    openingScreenEl.classList.add("hide");
    // 걷히는 전환(0.7초)이 끝난 뒤에 멈춘다 — 사라지는 동안에도 먼지는 떠 있어야 한다.
    setTimeout(() => {
      try { fx.stop(); } catch { /* 무시 */ }
      globalThis.removeEventListener("resize", onResize);
    }, 800);
  }, OPENING_HIDE_MS);
}

openingSoundButtonEl.addEventListener("click", (e) => {
  e.stopPropagation();
  playOpeningStingNow();
  openingSoundButtonEl.hidden = true;
});

// 로비(걸어다니는 대기공간)와 1v1 상대를 기다리는 동안(pvpWaiting — "매칭 상관없이 바로
// 이동" 요청으로 대전 맵에 미리 순간이동해 대기)에는 둘 다 전투 HUD(타이머·점수·체력바·
// 무기·카운트다운)를 숨기고 크로스헤어와 안내 힌트만 보여준다. 힌트 문구만 상황에 맞게
// 바뀐다("Enter를 눌러 매치 시작" vs "상대를 기다리는 중…").
export function setHudMode(mode) {
  // 관전 중엔 내 전투 HUD(체력·무기·조준점)가 뜰 이유가 없다 — 관전 화면(#spectateHud)이 대신한다.
  hudEl.hidden = mode === "spectate";
  hudEl.classList.toggle("lobby-mode", mode === "lobby" || mode === "pvpWaiting");
  // 사격장 — 점수판 · 카운트다운 · 무기 선택 창 대신 왼쪽 위 기록판(src/rangeUi.js)이 뜬다. 조작 안내도 기록판에 있다.
  hudEl.classList.toggle("range-mode", mode === "range");
  lobbyHintEl.hidden = mode === "match" || mode === "range";
  hudMode = mode;
  renderLobbyHint();
}

// 로비의 Enter는 관리자면 봇 연습 매치, 그 외 계정이면 일반 매치 찾기다(syncPlayModes). 언어를 바꾸면 다시 쓴다 — 예전엔 모드가
// 바뀔 때만 써서, 설정에서 언어를 바꿔도 로비 안내가 앞 언어로 남았다.
let hudMode = "lobby";
function renderLobbyHint() {
  lobbyHintEl.textContent = hudMode === "pvpWaiting" ? t("lobbyHintWaiting")
    : practiceAllowed ? t("lobbyHintEnter") : t("lobbyHintEnterNormal");
}

// 봇과 붙는 매치(연습 모드·봇 랭크 매치)는 관리자 전용이다(사용자 요청 — "다른 계정들을 봇 매치
// 못함. 일반 매치로 대체되서 사람 잡힘", 0. 설계/2. 게임 시스템.md "일반 매치"). 로그인할 때
// main.js가 부른다 — 연습 모드에만 쓰이는 설정(맵·봇 난이도)을 숨기고, 로비 Enter 안내를 바꾼다.
let practiceAllowed = false;

export function syncPlayModes(profile) {
  practiceAllowed = Boolean(profile?.isAdmin);
  for (const row of document.querySelectorAll(".practiceOnly")) row.hidden = !practiceAllowed;
  renderLobbyHint(); // 관리자면 "매치 시작", 아니면 "일반 매치 찾기" — 로그인한 계정에 맞춘다
  syncKeybindHints();
}

// ── 랭크전 대기 시간 (사용자 요청) ────────────────────────────────────
// "들어가면 위에 얼마나 기다렸는지 나오게". 대기 중에는 포인터가 잠긴 채 맵을 돌아다니므로
// (main.js의 enterPvpWaitingRoom) Esc 오버레이가 아니라 HUD 맨 위에 둬야 계속 보인다.
//
// 시작 시각을 여기서 들고 있는 이유: main.js가 매 프레임 지난 시간을 계산해 넘기게 하면
// 같은 값을 두 곳에서 세게 된다. 켜는 쪽(startMatchWaitTimer)과 끄는 쪽(stopMatchWaitTimer)만
// main.js가 부르고, 숫자를 세는 건 이 모듈이 맡는다.
let waitStartedAt = null;

// modeText: 무엇을 찾는 중인지 — "일반 매치 · 1v1"처럼(main.js의 enterPvpWaitingRoom).
export function startMatchWaitTimer(modeText = "") {
  waitStartedAt = performance.now();
  waitTimerModeEl.textContent = modeText;
  waitTimerModeEl.hidden = !modeText;
  waitTimerEl.hidden = false;
  waitTimerEl.classList.remove("long");
  updateMatchWaitTimer();
}

export function stopMatchWaitTimer() {
  waitStartedAt = null;
  waitTimerEl.hidden = true;
}

// 게임 루프(main.js의 animate)가 매 프레임 부른다 — 대기 중이 아니면 아무 일도 안 한다.
export function updateMatchWaitTimer() {
  if (waitStartedAt === null) return;
  const seconds = Math.floor((performance.now() - waitStartedAt) / 1000);
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  waitTimerValueEl.textContent = `${m}:${String(s).padStart(2, "0")}`;
  // 1분을 넘기면 금색으로 바뀌며 맥박친다 — "오래 기다리고 있다"는 신호다(style.css).
  waitTimerEl.classList.toggle("long", seconds >= 60);
  // 라벨도 1분 뒤에 바뀐다 — 같은 글씨가 계속 떠 있으면 멈춘 것처럼 보인다.
  waitTimerLabelEl.textContent = seconds >= 60 ? t("waitTimerLabelLong") : t("waitTimerLabel");
}

// 지금까지 기다린 시간(초) — Esc 오버레이에서 같은 값을 보여주는 데 쓴다.
export function matchWaitSeconds() {
  return waitStartedAt === null ? 0 : Math.floor((performance.now() - waitStartedAt) / 1000);
}

function formatWaited(seconds) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

// 상대 체력은 일부러 표시하지 않는다 — 남은 체력을 정확히 읽고 사격 여부를
// 계산하는 것보다, 감으로 싸우는 편을 택한 설계 결정이다.
// 재사용 무기인지 — 탄창을 갈아 쓰는 총(reloadChunk)은 대기가 길어도 아니다. 예전엔 "딜레이 2초 이상"으로만 나눠서, 스나이퍼가 2.16초가 되자
// 쏠 때마다 탄약 칸이 남은 초로 바뀌었고, 스프링이 1.7초가 되자 표시가 사라졌다. 지금 대상은 스프링 1.7 · 워혼 38초다(지뢰는 개수가 탄약 칸에 뜬다).
const isReusableItem = (d) => !d.reloadChunk && (d.fireDelay ?? 0) >= 1.5;
// 재사용 대기 중인지 — { left, total } 또는 null. 재사용 무기와 특수기 대기(낫 대쉬 3초)만 친다 — 총의 연사 간격까지 띄우면 화면이 시끄럽다.
function cooldownOf(weapon) {
  const d = weapon.def;
  if (d.special?.cooldown && weapon.specialCooldownLeft > 0.05) {
    return { left: weapon.specialCooldownLeft, total: d.special.cooldown };
  }
  if (isReusableItem(d) && weapon.cooldownLeft > 0.05) {
    return { left: weapon.cooldownLeft, total: d.fireDelay };
  }
  return null;
}
const isReusable = (d) => Boolean(d.special?.cooldown) || isReusableItem(d);
const fmtCooldown = (sec) => (sec >= 10 ? String(Math.ceil(sec)) : sec.toFixed(1));

// 재장전 표시 — 탄약 숫자 아래에 문구·남은 초·진행 막대가 뜨고, 끝까지 차면 "장전 완료"가 잠깐 떴다 사라진다(사용자 요청 — "재장전 중이라고 뜨는 텍스트를 더 고퀄하고 세련되게").
// 무기를 바꿔 도중에 끊긴 재장전은 완료가 아니므로 조용히 사라진다. 매 프레임 불리므로 값이 바뀔 때만 건드린다.
const RELOAD_DONE_MS = 620;
let reloadSeen = 0; // 직전 프레임의 진행률
let reloadWeapon = null;
let reloadDoneUntil = 0;
function setReloadLook(cls, text, seconds, fill) {
  if (reloadIndicatorEl.className !== cls) reloadIndicatorEl.className = cls;
  if (reloadTextEl.textContent !== text) reloadTextEl.textContent = text;
  if (reloadSecondsEl.textContent !== seconds) reloadSecondsEl.textContent = seconds;
  reloadFillEl.style.width = `${(fill * 100).toFixed(1)}%`;
}
function renderReload(weapon) {
  if (weapon.reloading) {
    const p = weapon.reloadProgress;
    reloadSeen = p;
    reloadWeapon = weapon;
    reloadDoneUntil = 0;
    setReloadLook("show", t("reloading"), ((1 - p) * weapon.def.reloadTime).toFixed(1), p);
    return;
  }
  const now = performance.now();
  if (reloadSeen > 0) {
    if (reloadWeapon === weapon && reloadSeen > 0.85) {
      reloadDoneUntil = now + RELOAD_DONE_MS;
      setReloadLook("show done", t("reloadDone"), "", 1);
    } else {
      setReloadLook("", "", "", 0);
    }
    reloadSeen = 0;
    reloadWeapon = null;
  }
  if (reloadDoneUntil && now >= reloadDoneUntil) {
    reloadDoneUntil = 0;
    reloadIndicatorEl.className = ""; // 문구는 사라지는 동안 남겨 둔다
  }
}

// 매 프레임 불리는 HUD의 쓰기 — 값이 바뀔 때만 DOM을 건드린다(성능 최적화 — 오래된 기기). 같은 글자 · 같은 너비를 다시
// 넣기만 해도 브라우저는 매 프레임 스타일을 다시 계산하고 배치를 다시 잡았다(교전 중 프레임마다 한 번씩).
function setText(el, text) {
  if (el.textContent !== text) el.textContent = text;
}
function setWidth(el, value) {
  if (el.style.width !== value) el.style.width = value;
}
function setHidden(el, hidden) {
  if (el.hidden !== hidden) el.hidden = hidden;
}

// 점수가 바뀌는 순간만 튀어 오른다 — updateHUD는 매 프레임 불리므로 값이 같으면 건드리지 않는다.
function setTeamScore(scoreEl, value) {
  const text = String(value);
  if (scoreEl.textContent === text) return;
  scoreEl.textContent = text;
  if (value === 0) return; // 새 판이 시작되며 0으로 돌아갈 때는 튀지 않는다
  scoreEl.classList.remove("pop");
  void scoreEl.offsetWidth;
  scoreEl.classList.add("pop");
}

// ── 상세 정보(V) ─────────────────────────────────────────────────────────────────────
// 사용자 요청 — "v를 누르면 상세 정보를 볼수 있다. 거기엔 현재 그 판에 몇킬, 몇 도움, 몇 데스를 했는지와, 상대한테
// 입힌 총 데미지를 볼수 있다. 매 라운드 업데이트 된다". 값은 matchBoard.js가 쥐고 main.js가 라운드마다 넘긴다.
function scoreboardRowsHtml(rows) {
  const head =
    `<div class="sbRow head"><span>${escapeHtml(t("scoreboardPlayer"))}</span><span>${escapeHtml(t("scoreboardKills"))}</span>` +
    `<span>${escapeHtml(t("scoreboardAssists"))}</span><span>${escapeHtml(t("scoreboardDeaths"))}</span><span>${escapeHtml(t("scoreboardDamage"))}</span></div>`;
  return head + rows.map((r) =>
    `<div class="sbRow${r.me ? " me" : ""}"><span class="sbName">${r.local ? escapeHtml(r.name) : nameHtml(r.name)}${r.me ? `<i>${escapeHtml(t("scoreboardMe"))}</i>` : ""}${r.title ? titleChipHtml(r.title, "small") : ""}</span>` +
    `<b>${r.kills}</b><span>${r.assists}</span><span>${r.deaths}</span><b class="sbDamage">${Math.round(r.damage).toLocaleString()}</b></div>`).join("");
}

export function renderScoreboard({ blue, red, rounds }, blueScore, redScore) {
  sbRoundsEl.textContent = rounds > 0 ? t("scoreboardRounds", rounds) : t("scoreboardNoRounds");
  sbBlueScoreEl.textContent = String(blueScore);
  sbRedScoreEl.textContent = String(redScore);
  sbBlueRowsEl.innerHTML = scoreboardRowsHtml(blue);
  sbRedRowsEl.innerHTML = scoreboardRowsHtml(red);
}

export function setScoreboardOpen(open) {
  scoreboardEl.hidden = !open;
}

// ── 라운드 승리 연출 ──────────────────────────────────────────────────────────────────
// 사용자 요청 — "라운드를 이기면 더 화려하게 이겼다고 뜨게". 라운드 사이 정산 시간(2.5초) 안에 끝난다. 큰 층에
// 흐림·마스크 필터를 쓰지 않는다 — 교전 화면 위에 뜨는 것이라 프레임을 깎으면 안 된다(빛살은 얇은 그라디언트 줄이다).
const RW_RAYS = 18;
const RW_SPARKS = 34;
const RW_SHOW_MS = 2300;
let roundWinTimer = null;

export function showRoundWin({ side, blue, red }) {
  clearTimeout(roundWinTimer);
  rwBlueEl.textContent = String(blue);
  rwRedEl.textContent = String(red);
  roundWinEl.dataset.side = side;
  // 빛살은 고르게 돌리고 길이만 조금씩 다르게, 불꽃은 띠 양쪽에서 사방으로 튄다.
  rwRaysEl.innerHTML = Array.from({ length: RW_RAYS }, (_, i) => {
    const angle = (360 / RW_RAYS) * i + Math.random() * 6;
    return `<i style="--a:${angle.toFixed(1)}deg;--l:${(46 + Math.random() * 34).toFixed(0)}vmin;--d:${(Math.random() * 0.12).toFixed(2)}s"></i>`;
  }).join("");
  rwSparksEl.innerHTML = Array.from({ length: RW_SPARKS }, () => {
    const angle = Math.random() * Math.PI * 2;
    const dist = 16 + Math.random() * 34;
    return `<i style="--x:${(Math.cos(angle) * dist * 1.5).toFixed(1)}vmin;--y:${(Math.sin(angle) * dist).toFixed(1)}vmin;` +
      `--d:${(0.1 + Math.random() * 0.35).toFixed(2)}s;--t:${(0.8 + Math.random() * 0.7).toFixed(2)}s;--s:${(3 + Math.random() * 5).toFixed(1)}px"></i>`;
  }).join("");
  roundWinEl.hidden = false;
  roundWinEl.classList.remove("play");
  void roundWinEl.offsetWidth; // 연달아 이겨도 처음부터 다시 재생되게
  roundWinEl.classList.add("play");
  playRoundWinFanfare();
  roundWinTimer = setTimeout(() => { roundWinEl.hidden = true; }, RW_SHOW_MS);
}

let lastTrayKey = "";
let lastHpShown = -1;
export function updateHUD({ playerHP, timeLeft, playerScore, botScore, mySide = "red", weapon, state, countdownLeft, channel = null, equipped = [], rooted = null }) {
  // 스토퍼(밧줄)에 다리가 묶였다 — 남은 시간과 막대. 풀리면 숨는다.
  setHidden(rootedHudEl, !rooted);
  setHidden(rootedVignetteEl, !rooted);
  if (rooted) {
    setText(rootedLabelEl, t("rootedLabel", rooted.left.toFixed(1)));
    setWidth(rootedFillEl, `${Math.max(0, Math.min(100, (rooted.left / Math.max(0.01, rooted.total)) * 100)).toFixed(1)}%`);
  }
  const playerPct = Math.max(0, (playerHP / CHARACTER.maxHP) * 100);
  setWidth(hpPlayerEl, `${playerPct.toFixed(2)}%`);
  // 살아 있는데 0으로 보이지 않게 올림한다. 매 프레임 불리므로 값이 바뀔 때만 건드린다.
  const hpShown = Math.max(0, Math.ceil(playerHP));
  if (hpShown !== lastHpShown) {
    if (hpShown < lastHpShown) { // 맞은 순간 숫자가 튄다 — 같은 간격으로 맞아도 매번 다시 재생되게 클래스를 뗐다 붙인다
      hpNumberEl.classList.remove("hit");
      void hpNumberEl.offsetWidth;
      hpNumberEl.classList.add("hit");
    }
    lastHpShown = hpShown;
    hpValueEl.textContent = String(hpShown);
    const danger = hpShown <= CHARACTER.hpDangerAt;
    const warn = !danger && hpShown <= CHARACTER.hpWarnAt;
    for (const target of [hpNumberEl, hpPlayerEl]) {
      target.classList.toggle("low", danger);
      target.classList.toggle("warn", warn);
    }
  }

  const m = Math.floor(Math.max(0, timeLeft) / 60);
  const s = Math.floor(Math.max(0, timeLeft) % 60);
  setText(timerEl, `${m}:${String(s).padStart(2, "0")}`);

  // 왼쪽은 늘 파란 팀, 오른쪽은 늘 빨간 팀 — 내 점수(playerScore)가 어느 쪽인지는 내 팀에 달렸다.
  setTeamScore(scoreBlueEl, mySide === "blue" ? playerScore : botScore);
  setTeamScore(scoreRedEl, mySide === "blue" ? botScore : playerScore);
  if (teamBlueEl.classList.contains("mine") !== (mySide === "blue")) {
    teamBlueEl.classList.toggle("mine", mySide === "blue");
    teamRedEl.classList.toggle("mine", mySide !== "blue");
  }

  setText(weaponNameEl, translateWeaponName(weapon.def.id));
  // 워혼은 탄약이 아니라 대기시간(fireDelay 30초)만으로 무제한 사용하는 유틸리티라
  // 근접무기와 같은 자리에 "—"를 보여준다 — 탄약 수(항상 0)를 그대로 보여주면 "못 쓴다"는
  // 오해를 준다.
  // 재사용 무기는 탄약 칸에 **남은 시간**을 띄운다(사용자 요청 — "재사용 가능 무기들은 얼마나
  // 남았는지도 뜨게"). 준비됐으면 "준비됨". 예전엔 근접·워혼이 늘 "—"라 언제 다시 쓸 수 있는지
  // 알 수 없었다.
  const activeCd = cooldownOf(weapon);
  if (ammoTextEl.classList.contains("cooling") !== Boolean(activeCd)) ammoTextEl.classList.toggle("cooling", Boolean(activeCd));
  setText(ammoTextEl, activeCd
    ? t("cooldownLeft", fmtCooldown(activeCd.left))
    : isReusable(weapon.def) && !weapon.def.maxAmmo // 탄약 없이 대기 시간만 있는 무기(워혼·C4·스프링·낫)
      ? t("cooldownReady")
      : weapon.def.melee || weapon.def.speedBoost
        ? "—"
        : weapon.def.reloadChunk != null
          ? `${weapon.ammo} / ${weapon.reserveAmmo}`
          : String(weapon.ammo));

  // 손에 들지 않은 장착 무기 중 대기 중인 것 — 칩(이름 · 남은 초 · 줄어드는 막대).
  const tray = equipped.filter((w) => w !== weapon).map((w) => ({ w, cd: cooldownOf(w) })).filter((x) => x.cd);
  const trayKey = tray.map((x) => `${x.w.def.id}:${fmtCooldown(x.cd.left)}`).join("|");
  if (trayKey !== lastTrayKey) { // 글자가 바뀔 때만 다시 그린다(매 프레임 DOM을 갈지 않게)
    lastTrayKey = trayKey;
    cooldownTrayEl.innerHTML = tray.map(({ w, cd }) =>
      `<span class="cooldownChip"><span class="cooldownName">${translateWeaponName(w.def.id)}</span>` +
      `<span class="cooldownTime">${t("cooldownLeft", fmtCooldown(cd.left))}</span>` +
      `<span class="cooldownBar"><span style="width:${((cd.left / cd.total) * 100).toFixed(1)}%"></span></span></span>`).join("");
  }

  // 붕대 감기 진행 막대.
  setHidden(channelBarEl, !channel);
  if (channel) {
    const left = Math.max(0, channel.seconds - channel.t);
    setText(channelLabelEl, t(channel.pet ? "channelPet" : "channelBandage", left.toFixed(1)));
    setWidth(channelFillEl, `${Math.min(100, (channel.t / channel.seconds) * 100).toFixed(1)}%`);
  }
  renderReload(weapon);

  // 활 충전 게이지 — 활을 들었을 때만 보인다. 당긴 비율로 막대를 채우고 지금 단계를
  // 숫자로 적는다(단계가 올라가는 순간 색이 바뀌어 "올랐다"가 눈에 들어온다).
  const stages = weapon.def.chargeStages;
  setHidden(chargeGaugeEl, !stages);
  if (stages) {
    const ratio = weapon.chargeRatio ?? 0;
    const stage = weapon.chargeStage ?? 0;
    setWidth(chargeFillEl, `${(ratio * 100).toFixed(1)}%`);
    if (chargeGaugeEl.classList.contains("charging") !== Boolean(weapon.charging)) chargeGaugeEl.classList.toggle("charging", Boolean(weapon.charging));
    if (chargeGaugeEl.dataset.stage !== String(stage)) chargeGaugeEl.dataset.stage = String(stage);
    setText(chargeStageTextEl, t("chargeStage", stage, stages.length - 1));
  }

  updateCountdown(state, countdownLeft);
}

// 우측 상단 FPS·핑(사용자 요청 — "핑이랑 fps가 우측 상단에 뜨도록"). main.js의 animate()가
// 0.5초마다 부른다. ping은 1v1 대전 중이 아니면 null이라(연습 모드는 소켓 연결이 없다)
// 그 경우 "—"로 보여준다 — 0ms로 보이면 "핑이 엄청 좋다"는 오해를 준다.
export function updateNetStats(fps, ping) {
  fpsValueEl.textContent = String(fps);
  pingValueEl.textContent = ping == null ? "—" : `${ping}ms`;
}

// 라운드 시작 전 카운트다운(10초) — 남은 시간을 올림해서 10 → 9 → … → 1 로 보여 준다.
// 이 창은 무기 선택 시간도 겸하므로 #weaponSelectPanel도 같은 조건으로 같이 띄운다.
function updateCountdown(state, countdownLeft) {
  if (state !== "countdown") {
    if (countdownEl.classList.contains("show")) countdownEl.classList.remove("show");
    if (weaponSelectPanelEl.classList.contains("show")) weaponSelectPanelEl.classList.remove("show");
    return;
  }
  const n = Math.ceil(countdownLeft);
  setText(countdownEl, n > 0 ? String(n) : t("matchStart"));
  countdownEl.classList.add("show");
  weaponSelectPanelEl.classList.add("show");
}

export function showBanner(text, duration = 1400) {
  // 새 안내는 아래에서 다시 떠오른다(같은 자리에 글자만 바뀌면 바뀐 줄 모른다) — 클래스를 뗐다 붙여 전환을 다시 튼다.
  const fresh = bannerEl.textContent !== text || !bannerEl.classList.contains("show");
  bannerEl.textContent = text;
  if (fresh) {
    bannerEl.classList.remove("show");
    void bannerEl.offsetWidth;
  }
  bannerEl.classList.add("show");
  if (bannerTimeout) clearTimeout(bannerTimeout);
  bannerTimeout = setTimeout(() => bannerEl.classList.remove("show"), duration);
}

// 할 일을 마친 안내를 시간 전에 걷는다 — 예: "클릭하면 조작" 안내를 클릭한 뒤.
export function hideBanner() {
  if (bannerTimeout) clearTimeout(bannerTimeout);
  bannerTimeout = null;
  bannerEl.classList.remove("show");
}

// 상대를 맞췄을 때 부위(헤드/몸통)나 백스탭 여부와 데미지를 잠깐 보여준다 — 체력바는
// 숨겨도 한 발이 얼마나 들어갔는지는 알려준다. kind는 "body"(기본) | "head" | "backstab"
// (칼로 상대 등을 찔렀을 때, 0. 설계/5. 아이템/총기류/3. 3번 슬롯 (유틸리티).md) — 헤드샷과
// 같은 강조 스타일(주황색·큰 글씨)을 공유하되 문구로 구분한다.
export function showHitMarker(amount, kind) {
  // 숫자가 주인공이다 — 헤드샷·백스탭은 그 위에 작은 꼬리표를 단다(사용자 요청 — "폰트를 더 세련되게 ... 고퀄하게").
  const label = kind === "head" ? t("hitMarkerHead") : kind === "backstab" ? t("hitMarkerBackstab") : "";
  hitMarkerEl.innerHTML = `${label ? `<span class="hmLabel">${escapeHtml(label)}</span>` : ""}<span class="hmNumber">${amount}</span>`;
  hitMarkerEl.classList.toggle("headshot", kind === "head" || kind === "backstab");
  // 연사 중 짧은 간격으로 다시 맞히면 애니메이션이 재생 중이라 그냥 두면 안 움직인다 —
  // 클래스를 뗐다 강제로 리플로우시킨 뒤 다시 붙여야 매번 처음부터 재생된다.
  hitMarkerEl.classList.remove("show");
  void hitMarkerEl.offsetWidth;
  hitMarkerEl.classList.add("show");
}

// X로 조준할 때(zoomFov가 있는 총만) 화면을 원형 스코프 구멍으로 덮는다(0. 설계/5. 아이템/
// 총기류/0. 무기 개요.md "조준(스코프) 확정"). 구멍 크기는 zoomFov에 반비례한다 — 스나이퍼처럼
// 배율이 강한(zoomFov가 작은) 총일수록 구멍이 좁아 더 깊이 들여다보는 느낌을 준다.
const SCOPE_ZOOM_FOV_RANGE = [20, 60]; // [배율이 가장 강한 총, 가장 약한 총]의 zoomFov
const SCOPE_HOLE_VH_RANGE = [28, 58]; // 그에 대응하는 구멍 지름(vh)

// 조준 화면 — 사용자 지적("이게 아니라 그 총에 달려 있는 스코프로 보라고")으로 **화면에
// 조준선을 그리는 방식을 버렸다**. 지금은 총을 눈앞으로 끌어올려 그 총에 달린 조준기를
// 들여다본다(src/viewmodel.js의 ADS 자세 + 각 모델에 달린 3D 조준기).
//
// 여기 남은 일은 하나뿐이다: **접안 비네트**. 망원 조준경(스나이퍼)처럼 통을 눈에 붙여
// 들여다보는 조준기는 주변 시야가 실제로 어두워진다 — 그 느낌만 화면 가장자리에 얹는다.
// 도트 사이트·가늠쇠는 시야를 가리지 않으므로 아무것도 하지 않는다.
export function setScopeOverlay(visible, def) {
  const zoomFov = typeof def === "number" ? def : def?.zoomFov;
  // 조준 중에는 기본 크로스헤어를 숨긴다 — 총에 달린 조준기의 조준선과 겹치면 둘 다
  // 읽기 어렵다.
  hudEl.classList.toggle("aiming", Boolean(visible) && Boolean(zoomFov));
  // 배율이 강한 조준기(FOV 30˚ 이하 = 스나이퍼)만 접안 비네트를 쓴다.
  const scoped = Boolean(visible) && Boolean(zoomFov) && zoomFov <= 30;
  scopeOverlayEl.classList.toggle("show", scoped);
  if (scoped) scopeOverlayEl.style.setProperty("--scope-dim", "0.82");
}

// 메뉴가 떠 있는 동안만 배경음악(src/menuSound.js)을 틀고, 매치에 들어가면(hideMenu) 멈춘다
// — 결과창(matchEnd)은 showMenu를 거치지 않으니 여기 해당 안 된다(main.js의 unlock 핸들러
// 참고). 설정에서 배경음악을 껐으면 틀지 않는다(아래 MENU_MUSIC_KEY). 자동재생이 막혀 있으면
// startMenuMusic이 조용히 포기하고, 첫 클릭·키 입력 때 다시 시도한다(retryMenuMusic).
export function showMenu() {
  blockerEl.hidden = false;
  if (menuMusicEnabled()) startMenuMusic();
}

export function hideMenu() {
  blockerEl.hidden = true;
  stopMenuMusic();
}

// 화면 전체를 불투명한 창이 덮고 있나 — 시작 메뉴(#blocker)와 로그인 화면은 배경이 불투명해 뒤의 3D가 하나도 안 보인다. 그동안은
// main.js가 3D를 그리지 않는다(성능 최적화 — 메뉴에 가만히 있어도 매 프레임 로비 전체와 손에 든 총을 다시 그리고 있었다).
export function screenCovered() {
  return !blockerEl.hidden || !authGateEl.hidden;
}

export function onMenuClick(callback) {
  blockerEl.addEventListener("click", callback);
}

// ── 배경음악 켜기/끄기(사용자 요청 — "노래 끄고 키는건 설정 탭에 넣어줘") ─────────────────────
// 예전엔 메뉴 재화 줄의 🔊 버튼이 이번 접속에서만 껐다 켰다. 이제 설정 화면에서 고르고, 고른 값을
// 이 브라우저에 남긴다 — 계정이 아니라 취향이라 언어·메뉴 화면 설정과 같은 자리(localStorage)다.
// 기본은 켜짐이다.
const MENU_MUSIC_KEY = "duels.menuMusic";
const musicOptionButtons = [...document.querySelectorAll(".musicOption")];

function menuMusicEnabled() {
  try {
    return localStorage.getItem(MENU_MUSIC_KEY) !== "off";
  } catch {
    return true;
  }
}

function renderMusicToggle() {
  const on = menuMusicEnabled();
  for (const btn of musicOptionButtons) btn.classList.toggle("active", (btn.dataset.music === "on") === on);
}

for (const btn of musicOptionButtons) {
  btn.addEventListener("click", (e) => {
    e.stopPropagation();
    const on = btn.dataset.music === "on";
    try { localStorage.setItem(MENU_MUSIC_KEY, on ? "on" : "off"); } catch { /* 프라이빗 모드 — 이번 접속에만 */ }
    // localStorage가 막힌 환경에서도 이번 접속에는 고른 대로 따르게 바로 켜고 끈다.
    if (on) {
      if (!blockerEl.hidden) startMenuMusic(); // 이 클릭이 사용자 동작이라 자동재생 제한에도 걸리지 않는다
    } else {
      stopMenuMusic();
    }
    renderMusicToggle();
  });
}
renderMusicToggle();

// 자동재생이 막혀 메뉴 음악이 못 켜졌다면(예: 저장된 로그인으로 클릭 없이 메뉴가 뜬 경우), 첫 클릭·키 입력에
// 다시 튼다 — 예전엔 🔊 버튼이 그 역할이었다. 이미 재생 중이거나 설정에서 껐으면 아무것도 안 한다.
function retryMenuMusic() {
  if (menuMusicEnabled() && !blockerEl.hidden && !isMenuMusicPlaying()) startMenuMusic();
}
document.addEventListener("pointerdown", retryMenuMusic, { capture: true });
// 다른 탭으로 가면 끄고 돌아오면 다시 튼다 — 주소가 달라(localhost·LAN·배포 서버) 서로 끄라고 알릴 수 없는 탭끼리도 겹치지 않게.
document.addEventListener("visibilitychange", () => {
  if (document.hidden) stopMenuMusic();
  else retryMenuMusic();
});
document.addEventListener("keydown", retryMenuMusic, { capture: true });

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
      // 이미 가진 무기는 눌러도 아무 일도 없다 — 예전엔 button[disabled]로 막았는데,
      // disabled 요소는 브라우저에 따라 마우스 이벤트를 아예 안 쏴서 "가진 무기는 상점에서
      // 생김새도 못 본다"가 됐다. 그래서 막는 일은 여기서 하고 hover는 살려 둔다.
      if (btn.classList.contains("owned")) return;
      callback(btn.dataset.weapon);
    });
  }
}

// 헤더의 보석 잔액 — 사기 전에 얼마가 있는지 창을 닫지 않고 본다.
function renderStoreBalance(profile) {
  const html = gemPriceHtml(profile.gems);
  el("shopBalance").innerHTML = html;
  el("skinShopBalance").innerHTML = html;
}

export function showShop() {
  shopStatusEl.textContent = "";
  shopScreenEl.hidden = false;
  applyCardThumbnails(shopBuyButtons, (b) => b.dataset.weapon, "weapons");
  markPreviewing(shopBuyButtons, (b) => b.dataset.weapon === shopPreviewWeapon);
  // 캔버스 크기는 화면이 보이고 나서야 잴 수 있다 — 그래서 hidden을 푼 다음에 돌린다.
  shopPreview?.setWeapon(shopPreviewWeapon);
  renderShopPreviewLabels();
  shopPreview?.start();
}

export function hideShop() {
  shopScreenEl.hidden = true;
  setShopPreviewZoom(false); // 다음에 열 때는 다시 작은 미리보기부터
  shopPreview?.stop(); // 안 보이는 동안 매 프레임 그리는 낭비를 막는다
}

export function setShopStatus(text) {
  shopStatusEl.textContent = text ?? "";
}

// 이미 산 무기는 버튼을 "보유중"으로 바꾸고 비활성화한다. 아직 출시 전인 무기(예: 강력
// 총 — 3일 뒤 출시, 사용자 확정)는 남은 시간을 보여주되 버튼은 그대로 눌러지게 둔다 —
// 눌렀을 때 출시일을 기다리지 않고 돈을 내는 "얼리액세스" 결제 창으로 가기 때문이다
// (사용자 확정, main.js의 onShopBuyClick 참고).
// 정식 출시 전 무기(config.js의 adminOnly — 스토퍼)를 보여 줄 사람인가 — 관리자 계정만. 상점과 라운드 전 무기 선택 칸이 함께 쓴다.
let viewerIsAdmin = false;

export function syncShopUI(profile) {
  renderStoreBalance(profile);
  viewerIsAdmin = Boolean(profile?.isAdmin);
  for (const btn of shopBuyButtons) {
    const weaponId = btn.dataset.weapon;
    const def = WEAPONS[weaponId];
    // 정식 출시 전 무기는 관리자가 아니면 상점에서 아예 안 보인다(사용자 확정 — "아직은 관리자 계정인 wkjwjn 계정에서만").
    btn.hidden = Boolean(def.adminOnly) && !viewerIsAdmin;
    if (btn.hidden) continue;
    const owned = profile.isUnlocked(weaponId);
    const released = profile.isReleased(weaponId);
    btn.classList.toggle("owned", owned);
    btn.classList.toggle("comingSoon", !owned && !released);
    // 현금으로만 사는 무기(산탄총) — 카드에 금빛 알약을 쓴다(style.css의 .shopBuyBtn.cash).
    btn.classList.toggle("cash", !owned && released && Boolean(def.cashPriceWon));
    btn.setAttribute("aria-disabled", String(owned));
    const priceEl = btn.querySelector(".price");
    if (owned) {
      priceEl.textContent = t("shopOwned");
    } else if (!released) {
      priceEl.textContent = def.releaseAt ? formatReleaseCountdown(new Date(def.releaseAt).getTime() - Date.now()) : t("shopNotReleased");
    } else if (def.cashPriceWon) {
      // 산탄총처럼 보석 가격이 전혀 없고 정액 현금으로만 사는 "현질 전용 무기"(사용자
      // 확정 — "보석으로 못 삼").
      priceEl.textContent = t("cashPriceWon", def.cashPriceWon.toLocaleString("ko-KR"));
    } else {
      priceEl.innerHTML = gemPriceHtml(def.price);
    }
  }
  syncBalanceMarks();
  renderShopPreviewLabels();
}

// ── 관리자 밸런스 패치 표시(src/balance.js, 사용자 확정 — "버프면 총 미리보기에 초록색 위 화살표, 너프면 빨간색 아래 화살표가 뜨게,
// 둘다 받았다면 조정이라고 회색에 - 사인") ─────────────────────────────────────────────────────────────────────────────
// 최근 VERDICT_DAYS일 안에 값이 바뀐 무기만 표시한다 — 상점 카드 오른쪽 위에는 동그라미 화살표, 미리보기 왼쪽 위에는 화살표 +
// "버프/너프/조정". 같은 판정을 패치 노트의 "밸런스" 탭(renderBalancePatches)도 쓴다.
const VERDICT_CLASS = { buff: "balBuff", nerf: "balNerf", adjust: "balAdjust" };
const VERDICT_LABEL = { buff: "balanceBuff", nerf: "balanceNerf", adjust: "balanceAdjust" };
function balanceIconSvg(verdict) {
  const d = verdict === "buff" ? "M12 3.5l7.5 8.5h-4.6v8.5H9.1V12H4.5z"
    : verdict === "nerf" ? "M12 20.5l-7.5-8.5h4.6V3.5h5.8V12h4.6z"
      : "M4.5 10h15v4h-15z";
  return `<svg class="balIcon" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="${d}"/></svg>`;
}
let shopVerdicts = new Map();
function syncBalanceMarks() {
  shopVerdicts = recentVerdicts(balanceState.patches);
  for (const btn of shopBuyButtons) {
    const verdict = shopVerdicts.get(btn.dataset.weapon);
    let mark = btn.querySelector(".balMark");
    if (!verdict) {
      mark?.remove();
      continue;
    }
    if (!mark) {
      mark = document.createElement("span");
      btn.appendChild(mark);
    }
    mark.className = `balMark ${VERDICT_CLASS[verdict]}`;
    mark.innerHTML = balanceIconSvg(verdict);
    mark.title = `${t(VERDICT_LABEL[verdict])} — ${t("balanceRecentHint", VERDICT_DAYS)}`;
  }
}
function renderShopPreviewBalance() {
  const chip = el("shopPreviewBalance");
  if (!chip) return;
  const verdict = shopVerdicts.get(shopPreviewWeapon);
  chip.hidden = !verdict;
  if (!verdict) return;
  chip.className = `balChip ${VERDICT_CLASS[verdict]}`;
  chip.innerHTML = `${balanceIconSvg(verdict)}<span>${escapeHtml(t(VERDICT_LABEL[verdict]))}</span>`;
  chip.title = t("balanceRecentHint", VERDICT_DAYS);
}

// 새 밸런스 패치를 받았다(main.js의 refreshBalance) — 상점 화살표 · 수치 막대 · 패치 노트 "밸런스" 탭을 다시 그린다.
export function onBalanceUpdated() {
  for (const stat of SHOP_STATS) stat.max = Math.max(...Object.values(WEAPONS).map(stat.of));
  syncBalanceMarks();
  if (!shopScreenEl.hidden) renderShopPreviewLabels();
  renderBalancePatches();
}

// "N일 HH:MM:SS" 형태로 남은 시간을 보여준다 — 일일 퀘스트 타이머(하루 이내)와 달리
// 여러 날이 남을 수 있어 일 단위를 앞에 붙인다.
function formatReleaseCountdown(remainingMs) {
  const totalSec = Math.max(0, Math.floor(remainingMs / 1000));
  const days = Math.floor(totalSec / 86400);
  const h = String(Math.floor((totalSec % 86400) / 3600)).padStart(2, "0");
  const m = String(Math.floor((totalSec % 3600) / 60)).padStart(2, "0");
  const s = String(totalSec % 60).padStart(2, "0");
  return days > 0 ? t("daysPrefix", days, `${h}:${m}:${s}`) : `${h}:${m}:${s}`;
}

// 상점의 "출시 예정" 표시를 1초마다 갱신한다 — 상점 화면이 닫혀 있어도 가볍게 돈다.
// comingSoon 클래스는 syncShopUI가 아직 안 산 무기에만 붙이므로, 여기서는 시간이 다
// 됐을 때 구매 가능 상태로 바꿔주기만 하면 되고 별도로 profile을 참조할 필요가 없다.
function tickShopCountdowns() {
  for (const btn of shopBuyButtons) {
    if (!btn.classList.contains("comingSoon")) continue;
    const def = WEAPONS[btn.dataset.weapon];
    if (!def.releaseAt) continue; // 출시 시각이 정해지지 않은 무기(adminOnly)는 셀 시간이 없다
    const remaining = new Date(def.releaseAt).getTime() - Date.now();
    const priceEl = btn.querySelector(".price");
    if (remaining <= 0) {
      btn.classList.remove("comingSoon");
      priceEl.innerHTML = gemPriceHtml(def.price);
    } else {
      priceEl.textContent = formatReleaseCountdown(remaining);
    }
  }
  if (!shopScreenEl.hidden) renderShopPreviewLabels();
}
setInterval(tickShopCountdowns, 1000);

// ── 무기 상점 3D 미리보기 (사용자 요청 — "인게임에서 나오는 총들 ... 미리보기처럼 무슨
// 무기인지 겉모습을 보여주고, 보석으로 잠금해제하면 얻는 모션도 넣어줘") ──────────────
// 실제로 그리는 쪽은 src/weaponPreview.js다 — 랭크 배지와 같은 이유로 WebGL은 main.js가
// 만들어 attachWeaponPreview()로 넘겨주고, ui.js는 "어느 무기를 보여줄지"와 그 아래 글자만
// 맡는다. 미리보기가 없어도(넘어오지 않아도) 이름/가격 줄은 그대로 뜬다.

let shopPreview = null;
let shopPreviewWeapon = shopBuyButtons[0]?.dataset.weapon ?? null;
let shopUnlockTimer = null;

export function attachWeaponPreview(preview) {
  shopPreview = preview;
}

// 상점 카드 썸네일(세련되게 — 사용자 요청). 그리는 함수는 main.js가 weaponPreview.js의
// renderWeaponThumbnails를 넘겨준다(WebGL은 ui.js가 직접 만들지 않는다는 규칙 그대로).
// 상점을 **처음 열 때 한 번만** 찍어 카드 배경(--thumb)으로 넣는다.
let thumbnailRenderer = null;
const thumbnailsDone = new Set();
export function attachThumbnailRenderer(fn) {
  thumbnailRenderer = fn;
}
function applyCardThumbnails(buttons, idOf, key) {
  if (!thumbnailRenderer || thumbnailsDone.has(key)) return;
  thumbnailsDone.add(key);
  // 창을 **먼저** 띄우고 다음 틈에 찍는다 — 찍는 동안(처음 한 번, 모델 수십 개) 창이 늦게
  // 뜨면 버튼이 안 눌린 것처럼 느껴진다. 다 찍으면 카드 그림이 부드럽게 나타난다(.hasThumb).
  setTimeout(() => {
    try {
      const shots = thumbnailRenderer(buttons.map(idOf));
      for (const btn of buttons) {
        const url = shots.get(idOf(btn));
        if (url) btn.style.setProperty("--thumb", `url("${url}")`);
        btn.classList.toggle("hasThumb", Boolean(url));
      }
    } catch {
      // 썸네일이 실패해도 카드는 이름·가격만으로 동작한다.
    }
  }, 40);
}

// 지금 미리보기에 올라가 있는 카드를 표시한다 — 오른쪽 그림이 어느 카드인지 이어지게.
function markPreviewing(buttons, isCurrent) {
  for (const btn of buttons) btn.classList.toggle("previewing", isCurrent(btn));
}

// 미리보기 아래 이름/가격 줄은 목록 버튼을 그대로 거울처럼 비춘다 — 가격·"보유중"·출시
// 남은 시간을 계산하는 곳이 syncShopUI/tickShopCountdowns 한 곳으로 유지된다.
function renderShopPreviewLabels() {
  const btn = shopBuyButtons.find((b) => b.dataset.weapon === shopPreviewWeapon);
  if (!btn) return;
  shopPreviewNameEl.textContent = translateWeaponName(shopPreviewWeapon);
  shopPreviewStateEl.innerHTML = btn.querySelector(".price").innerHTML;
  shopPreviewStateEl.classList.toggle("owned", btn.classList.contains("owned"));
  shopPreviewStateEl.classList.toggle("comingSoon", btn.classList.contains("comingSoon"));
  el("shopPreviewBuy").hidden = btn.classList.contains("owned");
  renderShopStats(shopPreviewWeapon);
  renderShopPreviewBalance();
  syncShopPreviewZoomUI();
}

// 미리보기 아래의 수치 막대 — config.js의 값을 그대로 읽고, 없는 항목은 줄째 뺀다(칼에는 탄창이 없다). 재장전은 짧을수록 막대가 길다.
// 막대는 전 무기 중 최댓값 기준이고 제곱근으로 펴서, RPG 한 정 때문에 나머지가 다 짧아지지 않게 한다.
const SHOP_STATS = [
  { key: "shopStatDamage", of: (w) => (w.bodyDamage ?? 0) * (w.pelletsPerShot ?? 1), text: (v) => String(v) },
  { key: "shopStatRate", of: (w) => (w.fireDelay ? 1 / w.fireDelay : 0), text: (v) => `${v.toFixed(1)}/s` },
  { key: "shopStatMag", of: (w) => w.maxAmmo ?? 0, text: (v) => String(v) },
  { key: "shopStatReload", of: (w) => w.reloadTime ?? 0, text: (v) => `${v}s`, lowIsGood: true },
];
for (const stat of SHOP_STATS) stat.max = Math.max(...Object.values(WEAPONS).map(stat.of));

function renderShopStats(weaponId) {
  const def = WEAPONS[weaponId];
  el("shopPreviewStats").innerHTML = SHOP_STATS.filter((stat) => stat.of(def) > 0).map((stat) => {
    const value = stat.of(def);
    const fill = stat.lowIsGood ? 1 - (value / stat.max) * 0.86 : Math.sqrt(value / stat.max);
    return `<div class="shopStat"><span>${escapeHtml(t(stat.key))}</span><span class="shopStatBar"><i style="--v:${(fill * 100).toFixed(1)}%"></i></span><b>${stat.text(value)}</b></div>`;
  }).join("");
}

// 미리보기의 구매 버튼 — 카드를 누른 것과 똑같다. 구매·출시 대기·결제 분기는 카드 한 곳에만 둔다.
el("shopPreviewBuy").addEventListener("click", (e) => {
  e.stopPropagation();
  shopBuyButtons.find((b) => b.dataset.weapon === shopPreviewWeapon)?.click();
});

function setShopPreviewWeapon(weaponId) {
  if (!weaponId || weaponId === shopPreviewWeapon) return;
  shopPreviewWeapon = weaponId;
  markPreviewing(shopBuyButtons, (b) => b.dataset.weapon === weaponId);
  shopPreview?.setWeapon(weaponId);
  renderShopPreviewLabels();
}

// 확대(사용자 요청 — "미리보기를 확대버튼을 누르면 더 크게 볼수 있게") — 미리보기 칸 전체가
// 화면 가운데로 떠오르고 같은 캔버스를 크게 그린다(크기는 CSS가, 캔버스 해상도는
// weaponPreview.js의 매 프레임 resize가 알아서 맞춘다). 확대 중에는 목록이 가려져 무기를
// 바꿀 수 없으니, 안내문도 "닫는 방법"으로 바꿔 둔다.
let shopPreviewZoomed = false;

function setShopPreviewZoom(on) {
  shopPreviewZoomed = on;
  shopPreviewEl.classList.toggle("zoomed", on);
  syncShopPreviewZoomUI();
}

function syncShopPreviewZoomUI() {
  shopPreviewZoomButtonEl.textContent = shopPreviewZoomed ? "⤡" : "⤢";
  const label = t(shopPreviewZoomed ? "shopPreviewZoomOut" : "shopPreviewZoom");
  shopPreviewZoomButtonEl.title = label;
  shopPreviewZoomButtonEl.setAttribute("aria-label", label);
  shopPreviewHintEl.textContent = t(shopPreviewZoomed ? "shopPreviewZoomHint" : "shopPreviewHint");
}

shopPreviewZoomButtonEl.addEventListener("click", (e) => {
  e.stopPropagation();
  setShopPreviewZoom(!shopPreviewZoomed);
});

// 확대 중에는 어두운 배경(= 이 칸 자체)을 눌러도 닫힌다 — 버튼을 다시 찾아갈 필요 없이.
shopPreviewEl.addEventListener("click", (e) => {
  e.stopPropagation();
  if (shopPreviewZoomed && e.target === shopPreviewEl) setShopPreviewZoom(false);
});

window.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && shopPreviewZoomed) {
    e.stopImmediatePropagation(); // 아래 Esc(창 닫기)까지 가면 미리보기와 창이 한꺼번에 닫힌다
    setShopPreviewZoom(false);
  }
});

// Esc로 상점 창을 닫는다 — 닫는 동작은 닫기 버튼 한 곳에만 둔다.
window.addEventListener("keydown", (e) => {
  if (e.key !== "Escape") return;
  if (!shopScreenEl.hidden) el("shopCloseButton").click();
  else if (!skinShopScreenEl.hidden) el("skinShopCloseButton").click();
  else if (!chargeScreenEl.hidden) chargeCloseButtonEl.click();
});

syncShopPreviewZoomUI();

// 커서를 올리는 것만으로 바뀐다(누를 필요 없음 — 누르는 건 구매다). 키보드로 탭 이동할
// 때도 같이 바뀌게 focus도 함께 듣는다.
for (const btn of shopBuyButtons) {
  const preview = () => setShopPreviewWeapon(btn.dataset.weapon);
  btn.addEventListener("mouseenter", preview);
  btn.addEventListener("focus", preview);
}

// 보석으로 무기를 해제한 직후 main.js가 부른다 — 해제한 무기를 미리보기에 올리고, 3D 모션
// (움츠렸다 튀어오르며 빠르게 회전)과 화면 연출(섬광·고리·"잠금 해제!" 글자), 그리고 목록
// 버튼 반짝임을 동시에 시작한다.
export function playShopUnlockMotion(weaponId) {
  setShopPreviewWeapon(weaponId);
  shopPreview?.playUnlockMotion();

  // display:none → 보이기로 바뀔 때 CSS 애니메이션이 처음부터 다시 돈다. 두 변경이 한
  // 프레임에 합쳐지면 재시작이 안 되므로 중간에 레이아웃을 한 번 강제로 계산시킨다.
  const btn = shopBuyButtons.find((b) => b.dataset.weapon === weaponId);
  shopUnlockBurstEl.hidden = true;
  btn?.classList.remove("justUnlocked");
  void shopUnlockBurstEl.offsetWidth;
  shopUnlockBurstEl.hidden = false;
  btn?.classList.add("justUnlocked");

  clearTimeout(shopUnlockTimer);
  shopUnlockTimer = setTimeout(() => {
    shopUnlockBurstEl.hidden = true;
    btn?.classList.remove("justUnlocked");
  }, 1300);
}

// ── 스킨 상점 (무기 상점과 분리된 별도 화면 — 사용자 확정, 0. 설계/7. 경제 시스템.md
// "스킨") — 스킨은 스탯에 영향 없는 코스메틱이라 출시 타이머 개념이 없다. ──

export function onSkinShopButtonClick(callback) {
  skinShopButtonEl.addEventListener("click", (e) => {
    e.stopPropagation(); // 메뉴 클릭(=게임 시작)으로 새지 않게
    callback();
  });
}

export function onSkinShopClose(callback) {
  skinShopCloseButtonEl.addEventListener("click", (e) => {
    e.stopPropagation();
    callback();
  });
}

// 버튼 하나가 상황에 따라 "구매"와 "장착/해제 토글" 두 가지 뜻을 겸한다 — 어느 쪽인지는
// 누른 쪽(main.js)이 profile.isSkinOwned()로 판단한다.
export function onSkinBuyClick(callback) {
  for (const btn of skinBuyButtons) {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      callback(btn.dataset.skin);
    });
  }
}

export function showSkinShop() {
  skinShopStatusEl.textContent = "";
  renderSkinRarityLabels();
  skinShopScreenEl.hidden = false;
  applyCardThumbnails(skinBuyButtons, (b) => b.dataset.skin, "skins");
  markPreviewing(skinBuyButtons, (b) => b.dataset.skin === skinPreviewSkin);
  // 무기 상점과 같은 이유로 hidden을 푼 다음에 돌린다 — 캔버스 크기는 보이고 나서야 잰다.
  skinPreview?.setWeapon(skinPreviewSkin);
  renderSkinPreviewLabels();
  skinPreview?.start();
  startDailyShopTimer();
}

export function hideSkinShop() {
  skinShopScreenEl.hidden = true;
  leaveBundleShowcase();
  skinPreview?.stop();
  stopDailyShopTimer();
}

export function setSkinShopStatus(text) {
  skinShopStatusEl.textContent = text ?? "";
}

// 안 산 스킨은 가격을, 산 스킨은 지금 장착 중인지에 따라 "장착중"/"장착하기"를 보여준다.
// 카드마다 희귀도 표식을 단다. 색은 style.css가 data-rarity로 정하고, 글자는 언어를 바꿔도 맞도록 그릴 때마다 넣는다.
for (const btn of skinBuyButtons) {
  btn.dataset.rarity = SKINS.find((s) => s.id === btn.dataset.skin).rarity;
  const chip = document.createElement("span");
  chip.className = "skinRarity";
  const weaponTag = document.createElement("span"); // 희귀도별로 볼 때만 보인다 — 어느 무기의 스킨인지 묶음이 말해 주지 않는다
  weaponTag.className = "skinWeaponTag";
  btn.prepend(chip, weaponTag);
  if (btn.dataset.rarity === "ultimate") { // 얼티밋은 세상에 몇 개 있는지(받기 전에는 숨긴다)
    const exist = document.createElement("span");
    exist.className = "skinExist";
    exist.hidden = true;
    btn.prepend(exist);
  }
}

// 찜하기(0. 설계/20. 일일 스킨 상점.md "찜하기") — 카드 오른쪽 아래의 ♥. 오늘의 상점에 오를 수 있는 안 가진 스킨에만 보인다(.wishable).
// 카드 자체가 단추라 단추를 겹칠 수 없어 span으로 두고, 누르면 카드의 장착 동작으로 번지지 않게 막는다.
const HEART_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.5s-7.5-4.6-9.2-9.4C1.7 7.8 3.9 4.5 7.3 4.5c2 0 3.6 1.1 4.7 2.7 1.1-1.6 2.7-2.7 4.7-2.7 3.4 0 5.6 3.3 4.5 6.6-1.7 4.8-9.2 9.4-9.2 9.4z"/></svg>';
let onWishPick = null;
export function onWishToggle(callback) {
  onWishPick = callback;
}
for (const btn of skinBuyButtons) {
  const heart = document.createElement("span");
  heart.className = "wishBtn";
  heart.setAttribute("role", "button");
  heart.innerHTML = HEART_SVG;
  heart.addEventListener("click", (e) => {
    e.stopPropagation();
    e.preventDefault();
    onWishPick?.(btn.dataset.skin);
  });
  btn.append(heart);
}

// ── 얼티밋이 세상에 몇 개 있는지(사용자 요청 — "얼티밋 등급은 몇개가 존재하는지 볼수 있다. (단, 중복은 카운트되지 않는다). 한
// 계정당 보유중인 1개만 인정된다") ── 서버(3. 서버/skin_owners.py)가 아이템마다 그것을 지금 가진 계정 수를 센다 — 한 계정은 1개.
// 스킨 상점 카드 · 미리보기, 옷장 칸, 뽑기 등급표의 얼티밋 칸에 "N개 존재"로 보인다. 받기 전(또는 못 받으면)에는 띄우지 않는다.
const ULTIMATE_ITEM_IDS = [...SKINS, ...COSMETICS].filter((s) => s.rarity === "ultimate").map((s) => s.id);
let itemOwnerCounts = {};
export function ultimateItemIds() {
  return ULTIMATE_ITEM_IDS;
}
export function setItemOwnerCounts(owners) {
  if (!owners || typeof owners !== "object") return;
  itemOwnerCounts = { ...itemOwnerCounts, ...owners };
  renderSkinExist();
  if (!skinShopScreenEl.hidden && !bundleShowcase) renderSkinPreviewLabels();
  if (lastDrawProfile && !drawScreenEl.hidden) renderDrawOdds(lastDrawProfile);
  if (lastWardrobeProfile && !wardrobeScreenEl.hidden) renderWardrobeGrid(lastWardrobeProfile);
}
const itemExistCount = (id) => (Number.isFinite(itemOwnerCounts[id]) ? itemOwnerCounts[id] : null);
// 카드 · 칸에 붙이는 작은 표 — 얼티밋이 아니거나 아직 수를 못 받았으면 빈 문자열.
function itemExistHtml(id, rarity, cls) {
  const n = rarity === "ultimate" ? itemExistCount(id) : null;
  return n == null ? "" : `<em class="${cls}" title="${escapeHtml(t("itemExistHint"))}">${escapeHtml(t("itemExistCount", n.toLocaleString()))}</em>`;
}
function renderSkinExist() {
  for (const btn of skinBuyButtons) {
    const tag = btn.querySelector(".skinExist");
    if (!tag) continue;
    const n = itemExistCount(btn.dataset.skin);
    tag.hidden = n == null;
    tag.textContent = n == null ? "" : t("itemExistCount", n.toLocaleString());
    tag.title = t("itemExistHint");
  }
}

// 스킨을 묶는 방식(사용자 요청 — "상점에서 희귀도, 총별로 둘중 바꿀수 있게"). 카드는 그대로 두고 어느 묶음에 넣을지만
// 바꾸므로 구매·미리보기·썸네일이 그대로 이어진다. 고른 방식은 언어처럼 이 브라우저에 남는다.
const SKIN_SORT_KEY = "duels.skinShopSort";
const skinShopListEl = el("skinShopList");
const skinSortButtons = [...document.querySelectorAll(".skinSortBtn")];
// 총별 묶음은 index.html에 적혀 있다.
const skinWeaponGroups = [...skinShopListEl.querySelectorAll(".shopGroup")].map((box) => ({
  box, buttons: [...box.querySelectorAll(".skinBuyBtn")],
}));
const skinRarityGroups = Object.keys(SKIN_RARITIES).map((rarity) => {
  const box = document.createElement("div");
  box.className = "shopGroup";
  const label = document.createElement("span");
  label.className = "shopGroupLabel rarityLabel";
  label.dataset.rarity = rarity;
  box.append(label);
  return { box, buttons: skinBuyButtons.filter((btn) => btn.dataset.rarity === rarity) };
});
let skinSort = "rarity";
try {
  if (localStorage.getItem(SKIN_SORT_KEY) === "weapon") skinSort = "weapon";
} catch { /* 프라이빗 모드 — 기본값으로 시작한다 */ }

function renderSkinRarityLabels() {
  renderSkinExist();
  for (const btn of skinBuyButtons) {
    btn.querySelector(".skinRarity").textContent = translateRarity(btn.dataset.rarity);
    const def = SKINS.find((s) => s.id === btn.dataset.skin);
    btn.querySelector(".skinWeaponTag").textContent = translateWeaponName(def.weaponId);
  }
  // 화면에서 빠져 있는 묶음의 글자도 맞춘다 — 언어를 바꾸는 순간 문서에 없으면 번역이 닿지 않는다.
  for (const { box } of skinRarityGroups) {
    const label = box.querySelector(".shopGroupLabel");
    label.textContent = translateRarity(label.dataset.rarity);
  }
  for (const { box } of skinWeaponGroups) {
    const label = box.querySelector(".shopGroupLabel");
    label.textContent = translateWeaponName(label.dataset.weapon);
  }
}

function renderSkinGroups() {
  const groups = skinSort === "rarity" ? skinRarityGroups : skinWeaponGroups;
  for (const { box, buttons } of groups) box.append(...buttons);
  skinShopListEl.replaceChildren(...groups.map(({ box }) => box));
  skinShopListEl.classList.toggle("byRarity", skinSort === "rarity");
  for (const btn of skinSortButtons) {
    const on = btn.dataset.sort === skinSort;
    btn.classList.toggle("active", on);
    btn.setAttribute("aria-pressed", String(on));
  }
  renderSkinRarityLabels();
}

for (const btn of skinSortButtons) {
  btn.addEventListener("click", (e) => {
    e.stopPropagation();
    if (btn.dataset.sort === skinSort) return;
    skinSort = btn.dataset.sort;
    try { localStorage.setItem(SKIN_SORT_KEY, skinSort); } catch { /* 프라이빗 모드 — 이번 접속에만 */ }
    renderSkinGroups();
    el("skinShopMain").scrollTop = 0;
  });
}
renderSkinGroups();

let skinShopProfile = null;
let wishFilterOn = false;
const skinWishFilterEl = el("skinWishFilter");

export function syncSkinShopUI(profile) {
  skinShopProfile = profile;
  renderStoreBalance(profile);
  renderDailyShop(profile.dailyShopStatus());
  renderSkinRarityLabels();
  for (const btn of skinBuyButtons) {
    const skinId = btn.dataset.skin;
    const def = SKINS.find((s) => s.id === skinId);
    // 정식 출시 전 무기(config.js의 adminOnly — 스토퍼)의 스킨은 관리자 · 뽑기로 가진 사람에게만 보인다.
    const wished = profile.isWished(skinId);
    btn.hidden = (Boolean(WEAPONS[def.weaponId]?.adminOnly) && !profile?.isAdmin && !profile.isSkinOwned(skinId)) || (wishFilterOn && !wished);
    btn.classList.toggle("wishable", wished || profile.canWish(skinId));
    btn.classList.toggle("wished", wished);
    const heart = btn.querySelector(".wishBtn");
    heart.title = wished ? t("wishRemove") : t("wishHeartTitle");
    heart.setAttribute("aria-label", heart.title);
    heart.setAttribute("aria-pressed", String(wished));
    const owned = profile.isSkinOwned(skinId);
    const equipped = owned && profile.equippedSkinFor(def.weaponId) === skinId;
    btn.classList.toggle("owned", owned && !equipped);
    btn.classList.toggle("equipped", equipped);
    btn.classList.toggle("locked", !owned);
    const priceEl = btn.querySelector(".price");
    // 상점에서 스킨을 팔지 않는다(사용자 요청 — "그냥 무슨 스킨 가지고 있는지, 장착만 하고 볼수 있게"). 안 가진 스킨은
    // 미리보기만 되고 "미보유"로 흐리게 보인다.
    priceEl.textContent = !owned ? t("skinNotOwned") : equipped ? t("skinEquipped") : t("skinEquip");
  }
  // 카드가 다 숨은 무기 묶음(스토퍼 스킨을 하나도 안 가진 사람)은 이름표까지 숨긴다.
  for (const { box, buttons } of skinWeaponGroups) box.hidden = buttons.every((b) => b.hidden);
  for (const { box, buttons } of skinRarityGroups) box.hidden = buttons.every((b) => b.hidden);
  // 찜한 스킨만 보기 — 단추에 찜한 수, 하나도 없으면 안내 한 줄.
  const wishCount = profile.wishCount;
  el("skinWishCount").textContent = String(wishCount);
  skinWishFilterEl.classList.toggle("active", wishFilterOn);
  skinWishFilterEl.setAttribute("aria-pressed", String(wishFilterOn));
  el("skinWishEmpty").hidden = !(wishFilterOn && wishCount === 0);
  renderSkinPreviewLabels();
}

skinWishFilterEl.addEventListener("click", (e) => {
  e.stopPropagation();
  wishFilterOn = !wishFilterOn;
  if (skinShopProfile) syncSkinShopUI(skinShopProfile);
  el("skinShopMain").scrollTop = 0;
});

// ── 스킨 상점 3D 미리보기 (사용자 요청 — "스킨 상점도 미리보기 나오고") ───────────────
// 무기 상점 미리보기(위 attachWeaponPreview)와 똑같은 구조다. 스킨은 viewmodel.js의
// WEAPON_MODEL_BUILDERS에 스킨 id로 등록돼 있어서, 미리보기 쪽은 "무기냐 스킨이냐"를
// 구분할 필요 없이 id만 넘기면 된다 — weaponPreview.js를 하나 더 만들어 붙이기만 했다.

let skinPreview = null;
let skinPreviewSkin = skinBuyButtons[0]?.dataset.skin ?? null;

export function attachSkinPreview(preview) {
  skinPreview = preview;
}

// 미리보기 아래 이름/상태 줄은 목록 버튼을 그대로 비춘다(무기 상점과 같은 방식) — 가격·
// "장착중"·"장착하기"를 정하는 곳이 syncSkinShopUI 한 곳으로 유지된다.
function renderSkinPreviewLabels() {
  const btn = skinBuyButtons.find((b) => b.dataset.skin === skinPreviewSkin);
  if (!btn) return;
  skinShopPreviewNameEl.textContent = translateSkinName(skinPreviewSkin);
  skinShopPreviewRarityEl.textContent = translateRarity(btn.dataset.rarity);
  skinShopPreviewRarityEl.dataset.rarity = btn.dataset.rarity;
  const existN = btn.dataset.rarity === "ultimate" ? itemExistCount(skinPreviewSkin) : null;
  skinShopPreviewExistEl.hidden = existN == null;
  skinShopPreviewExistEl.textContent = existN == null ? "" : t("itemExistDetail", existN.toLocaleString());
  skinShopPreviewExistEl.title = t("itemExistHint");
  skinShopPreviewStateEl.innerHTML = btn.querySelector(".price").innerHTML;
  skinShopPreviewStateEl.classList.toggle("owned", btn.classList.contains("owned"));
  skinShopPreviewStateEl.classList.toggle("equipped", btn.classList.contains("equipped"));
  const buy = el("skinShopPreviewBuy");
  buy.hidden = !btn.classList.contains("owned"); // 가졌고 장착하지 않은 스킨만 "장착하기"
  buy.textContent = t("skinEquip");
  buy.classList.remove("armed");
  // 찜 단추 — 찜할 수 있는 스킨(또는 이미 찜한 스킨)일 때만.
  const wishBtn = el("skinShopPreviewWish");
  const wished = btn.classList.contains("wished");
  wishBtn.hidden = !btn.classList.contains("wishable");
  wishBtn.classList.toggle("on", wished);
  wishBtn.innerHTML = `${HEART_SVG}<span>${escapeHtml(wished ? t("wishRemove") : t("wishAdd"))}</span>`;
  // 오늘의 상점에서 살 수 있는 스킨이면(목록 카드로 봐도) 가격과 사기 버튼을 보인다 — 사기는 오늘의 상점 카드와 같은 두 번 누르기다.
  const offer = dailyOfferFor(skinPreviewSkin);
  if (offer) {
    skinShopPreviewStateEl.innerHTML = `${gemPriceHtml(offer.price)} <span class="dailyPreviewTag">${escapeHtml(t("dailyShopTitle"))}</span>`;
    const armed = dailyArmed?.key === dailyBuyKey(offer);
    buy.hidden = false;
    buy.textContent = armed ? t("dailyShopConfirm") : t("shopBuyNow");
    buy.classList.toggle("armed", armed);
  }
  skinPreview?.setAccent(getComputedStyle(btn).getPropertyValue("--rarity").trim() || "#ffd166");
}

el("skinShopPreviewWish").addEventListener("click", (e) => {
  e.stopPropagation();
  if (skinPreviewSkin) onWishPick?.(skinPreviewSkin);
});

el("skinShopPreviewBuy").addEventListener("click", (e) => {
  e.stopPropagation();
  if (bundleShowcase) {
    bundleListEl.querySelector(`.bundleBuyBtn[data-bundle="${CSS.escape(bundleShowcase.bundle.bundleId)}"]`)?.click();
    return;
  }
  const offer = dailyOfferFor(skinPreviewSkin);
  if (offer) {
    requestDailyBuy(offer.index, offer.skinId);
    return;
  }
  skinBuyButtons.find((b) => b.dataset.skin === skinPreviewSkin)?.click();
});

function setSkinPreviewSkin(skinId) {
  if (!skinId) return;
  if (bundleShowcase) leaveBundleShowcase();
  else if (skinId === skinPreviewSkin) return;
  skinPreviewSkin = skinId;
  markPreviewing(skinBuyButtons, (b) => b.dataset.skin === skinId);
  markPreviewing([...dailyShopListEl.querySelectorAll(".dailyCard")], (c) => c.dataset.skin === skinId);
  skinPreview?.setWeapon(skinId);
  renderSkinPreviewLabels();
}

for (const btn of skinBuyButtons) {
  const preview = () => setSkinPreviewSkin(btn.dataset.skin);
  btn.addEventListener("mouseenter", preview);
  btn.addEventListener("focus", preview);
}

// ── 판매 상품(관리자가 만드는 묶음 상품, 사용자 요청) ────────────────────────────────
// "관리자 페이지에서 돈으로 살수 있는 상품 (여기엔 아무 무기 또는 보석 및 코인을 묶어서
// 판매할수 있다) ... 이건 스킨 상점이랑 묶여져서 이름이 상점으로 바뀌었고, 스킨들 아래에서
// 확인할 수 있다."
//
// 스킨·무기 상점과 달리 목록을 index.html에 고정해 둘 수 없다 — 관리자가 수시로 만들고
// 내리는 것이라 서버(/api/bundles)가 보낸 것만 보고 매번 새로 그린다. 판매 기간·구매
// 횟수·가격은 전부 서버가 판단한 값을 그대로 표시한다(3. 서버/bundles.py).

let onBundleBuy = null;

export function onBundleBuyClick(callback) {
  onBundleBuy = callback;
}

// 구매 버튼은 목록을 다시 그릴 때마다 사라지므로 개별 요소가 아니라 컨테이너에 한 번만
// 위임해 받는다(무기 퀘스트 목록과 같은 방식).
bundleListEl.addEventListener("click", (e) => {
  const btn = e.target.closest(".bundleBuyBtn");
  if (!btn || btn.disabled) return;
  e.stopPropagation();
  onBundleBuy?.(btn.dataset.bundle);
});

export function setBundleStatus(text) {
  bundleStatusEl.textContent = text ?? "";
}

// 이미 가진 무기가 있으면 "이미 보유한 n종 → 보석 m" 한 줄을 덧붙인다. 대체 보상이 0인
// 경우(기본 무기만 겹칠 때)는 줄을 만들지 않는다 — 받는 게 없는데 알릴 이유가 없다.
function bundleSubstituteHtml(bundle) {
  const count = (bundle.ownedWeapons ?? []).length;
  if (count === 0 || !bundle.substituteGems) return "";
  return `<span class="bundleSubstitute">${escapeHtml(t("bundleSubstituteNote", count))} ${gemPriceHtml(bundle.substituteGems)}</span>`;
}

// 남은 구매 횟수 안내 — 무제한이면 "횟수 제한 없음", 1회 한정이면 그렇게, 그 밖에는
// "n회 중 m회 남음". 다 쓴 상품은 아래에서 "구매 완료"로 바뀌므로 여기선 다루지 않는다.
function bundleLimitText(bundle) {
  if (bundle.remaining === null) return t("bundleUnlimited");
  if (bundle.purchaseLimit === 1) return t("bundleOnceOnly");
  return t("bundleRemaining", bundle.remaining, bundle.purchaseLimit);
}

// 판매 종료 시각이 있으면 "~까지"를 덧붙인다 — 기기 로캘로 짧게 적는다(서버가 보낸 건
// epoch ms라 어느 시간대에서 봐도 같은 순간을 가리킨다).
function bundleDeadlineText(bundle) {
  if (bundle.endsAtMs == null) return "";
  const when = new Date(bundle.endsAtMs).toLocaleString(undefined, {
    month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit",
  });
  return t("bundleEndsAt", when);
}

// 서버가 보낸 상품 목록을 그린다. 하나도 없으면 영역 전체를 숨긴다 — 팔 게 없는데
// "상품" 머리줄만 덩그러니 남으면 고장처럼 보인다.
// 상품에 담긴 것들 — 카드 그림과 미리보기가 같은 목록을 읽는다.
function bundleItems(bundle) {
  const items = bundle.weapons.map((id) => ({ kind: "weapon", id }));
  if (bundle.gems > 0) items.push({ kind: "gem", amount: bundle.gems });
  if (bundle.coins > 0) items.push({ kind: "coin", amount: bundle.coins });
  return items;
}

function bundleItemLabel(item) {
  if (item.kind === "weapon") return translateWeaponName(item.id);
  return item.kind === "gem" ? gemPriceHtml(item.amount) : coinAmountHtml(item.amount);
}

// 그림 하나를 가리키는 이름 — 같은 그림을 여러 상품이 나눠 쓴다.
function bundleArtKey(item) {
  if (item.kind === "weapon") return `weapon:${item.id}`;
  return item.kind === "gem" ? `gem:${bundleArtTools?.gemPile(item.amount)}` : `coin:${bundleArtTools?.coinPile(item.amount)}`;
}

function bundleArtHtml(bundle) {
  const items = bundleItems(bundle);
  const weapons = items.filter((item) => item.kind === "weapon");
  const shown = weapons.slice(0, 3);
  const extra = weapons.length - shown.length;
  const img = (item, className) => `<img class="${className}" data-art="${escapeHtml(bundleArtKey(item))}" alt="" draggable="false">`;
  return `
    <div class="bundleArt" data-weapons="${shown.length}">
      ${shown.map((item, i) => img(item, `bundleArtWeapon w${i}`)).join("")}
      ${items.filter((item) => item.kind === "coin").map((item) => img(item, "bundleArtCoin")).join("")}
      ${items.filter((item) => item.kind === "gem").map((item) => img(item, "bundleArtGem")).join("")}
      ${extra > 0 ? `<span class="bundleArtMore">+${extra}</span>` : ""}
    </div>`;
}

function bundleItemsHtml(bundle) {
  const owned = new Set(bundle.ownedWeapons ?? []);
  return bundleItems(bundle).map((item) => {
    const struck = item.kind === "weapon" && owned.has(item.id);
    return `<span class="bundleItem${struck ? " bundleOwnedWeapon" : ""}"><img data-art="${escapeHtml(bundleArtKey(item))}" alt="" draggable="false">${
      item.kind === "weapon" ? escapeHtml(bundleItemLabel(item)) : bundleItemLabel(item)
    }</span>`;
  }).join("");
}

// 카드 그림은 무기 카드와 같은 모형으로 찍고, 한 번 찍은 것은 다시 쓴다. 창을 먼저 띄운 뒤 찍는다(applyCardThumbnails와 같은 이유).
let bundleArtTools = null;
const bundleArtCache = new Map();
export function attachBundleArt(tools) {
  bundleArtTools = tools;
  tools.preview.setPackage(100);
}

function applyBundleArt(root = bundleListEl) {
  for (const image of root.querySelectorAll("img[data-art]")) {
    const url = bundleArtCache.get(image.dataset.art);
    if (url && image.getAttribute("src") !== url) image.src = url;
  }
}

function paintBundleArt() {
  applyBundleArt();
  if (!bundleArtTools) return;
  const missing = { weapon: new Set(), gem: new Set(), coin: new Set() };
  for (const image of bundleListEl.querySelectorAll("img[data-art]")) {
    if (bundleArtCache.has(image.dataset.art)) continue;
    const [kind, value] = image.dataset.art.split(":");
    missing[kind].add(kind === "weapon" ? value : Number(value));
  }
  if (!missing.weapon.size && !missing.gem.size && !missing.coin.size) return;
  setTimeout(() => {
    try {
      const store = (kind, shots) => { for (const [key, url] of shots) bundleArtCache.set(`${kind}:${key}`, url); };
      if (missing.weapon.size) store("weapon", bundleArtTools.weapons([...missing.weapon], { width: 360, height: 200 }));
      if (missing.gem.size) store("gem", bundleArtTools.gems([...missing.gem]));
      if (missing.coin.size) store("coin", bundleArtTools.coins([...missing.coin]));
      applyBundleArt();
      applyBundleArt(skinShopPreviewItemsEl);
    } catch {
      // 그림이 실패해도 상품은 이름과 구성 글자만으로 살 수 있다.
    }
  }, 40);
}

// 상품 미리보기 — 카드에 커서를 올리면 오른쪽 칸이 그 상품으로 바뀌고, 담긴 것을 하나씩 돌려 보여 준다.
const skinShopPreviewItemsEl = el("skinShopPreviewItems");
const skinShopPreviewItemEl = el("skinShopPreviewItem");
const skinShopCanvasEl = el("skinShopPreviewCanvas");
const skinShopTreasureEl = el("skinShopTreasureCanvas");
let bundleShowcase = null; // { bundle, items, index, timer }
let bundlesNow = [];
const BUNDLE_ITEM_SECONDS = 2.6;

function showBundleItem(index) {
  const show = bundleShowcase;
  show.index = index;
  const item = show.items[index];
  const treasure = item.kind !== "weapon";
  skinShopCanvasEl.hidden = treasure;
  skinShopTreasureEl.hidden = !treasure;
  if (treasure) {
    if (item.kind === "gem") bundleArtTools?.preview.setPackage(bundleArtTools.gemPile(item.amount));
    else bundleArtTools?.preview.setCoins(bundleArtTools.coinPile(item.amount));
    bundleArtTools?.preview.start();
  } else {
    bundleArtTools?.preview.stop();
    skinPreview?.setWeapon(item.id);
  }
  skinShopPreviewItemEl.innerHTML = item.kind === "weapon" ? escapeHtml(bundleItemLabel(item)) : bundleItemLabel(item);
  [...skinShopPreviewItemsEl.children].forEach((chip, i) => chip.classList.toggle("active", i === index));
}

function enterBundleShowcase(bundleId) {
  const bundle = bundlesNow.find((b) => b.bundleId === bundleId);
  if (!bundle || bundleShowcase?.bundle.bundleId === bundleId) return;
  leaveBundleShowcase(false);
  const items = bundleItems(bundle);
  if (items.length === 0) return;
  bundleShowcase = { bundle, items, index: 0, timer: 0 };
  for (const card of bundleListEl.querySelectorAll(".bundleCard")) card.classList.toggle("previewing", card.dataset.card === bundleId);
  markPreviewing(skinBuyButtons, () => false);
  markPreviewing([...dailyShopListEl.querySelectorAll(".dailyCard")], () => false);
  skinShopPreviewRarityEl.textContent = t("bundleTitle");
  skinShopPreviewRarityEl.dataset.rarity = "divine";
  skinShopPreviewExistEl.hidden = true;
  skinShopPreviewNameEl.textContent = bundle.name;
  skinShopPreviewStateEl.classList.remove("owned", "equipped");
  skinShopPreviewStateEl.innerHTML = bundle.currency === "cash" ? escapeHtml(t("bundlePriceCash", bundle.price.toLocaleString())) : gemPriceHtml(bundle.price);
  const soldOut = bundle.remaining === 0;
  el("skinShopPreviewWish").hidden = true;
  const buy = el("skinShopPreviewBuy");
  buy.hidden = Boolean(soldOut);
  buy.textContent = t("shopBuyNow");
  skinPreview?.setAccent("#ffd166");
  skinShopPreviewItemEl.hidden = false;
  skinShopPreviewItemsEl.hidden = false;
  skinShopPreviewItemsEl.innerHTML = items.map((item, i) => `<button type="button" class="shopPreviewChip" data-index="${i}"><img data-art="${escapeHtml(bundleArtKey(item))}" alt="" draggable="false"></button>`).join("");
  applyBundleArt(skinShopPreviewItemsEl);
  showBundleItem(0);
  if (items.length > 1) {
    bundleShowcase.timer = setInterval(() => showBundleItem((bundleShowcase.index + 1) % items.length), BUNDLE_ITEM_SECONDS * 1000);
  }
}

// 상품 보기를 끝내고 스킨 보기로 돌아간다. 다른 상품으로 바로 넘어갈 때는 스킨 글자를 다시 그리지 않는다.
function leaveBundleShowcase(restore = true) {
  if (!bundleShowcase) return;
  clearInterval(bundleShowcase.timer);
  bundleShowcase = null;
  for (const card of bundleListEl.querySelectorAll(".bundleCard.previewing")) card.classList.remove("previewing");
  skinShopCanvasEl.hidden = false;
  skinShopTreasureEl.hidden = true;
  skinShopPreviewItemEl.hidden = true;
  skinShopPreviewItemsEl.hidden = true;
  bundleArtTools?.preview.stop();
  if (!restore) return;
  skinPreview?.setWeapon(skinPreviewSkin);
  markPreviewing(skinBuyButtons, (b) => b.dataset.skin === skinPreviewSkin);
  markPreviewing([...dailyShopListEl.querySelectorAll(".dailyCard")], (c) => c.dataset.skin === skinPreviewSkin);
  renderSkinPreviewLabels();
}

skinShopPreviewItemsEl.addEventListener("click", (e) => {
  const chip = e.target.closest(".shopPreviewChip");
  if (!chip || !bundleShowcase) return;
  e.stopPropagation();
  clearInterval(bundleShowcase.timer); // 직접 고르면 넘기기를 멈춘다
  showBundleItem(Number(chip.dataset.index));
});
for (const type of ["mouseover", "focusin"]) {
  bundleListEl.addEventListener(type, (e) => {
    const card = e.target.closest(".bundleCard");
    if (card) enterBundleShowcase(card.dataset.card);
  });
}

export function renderBundles(bundles) {
  leaveBundleShowcase();
  bundlesNow = bundles;
  bundleSectionEl.hidden = bundles.length === 0;
  if (bundles.length === 0) {
    bundleListEl.innerHTML = "";
    return;
  }
  bundleListEl.innerHTML = bundles
    .map((b) => {
      const soldOut = b.remaining === 0;
      const price = b.currency === "cash"
        ? t("bundlePriceCash", b.price.toLocaleString())
        : gemPriceHtml(b.price);
      const deadline = bundleDeadlineText(b);
      return `
        <article class="bundleCard${soldOut ? " soldOut" : ""}" data-card="${escapeHtml(b.bundleId)}">
          ${bundleArtHtml(b)}
          <div class="bundleInfo">
            <span class="bundleName">${escapeHtml(b.name)}</span>
            <div class="bundleItems">${bundleItemsHtml(b)}</div>
            ${bundleSubstituteHtml(b)}
            <div class="bundleFoot">
              <span class="bundleMeta">${escapeHtml(bundleLimitText(b))}${deadline ? `<br>${escapeHtml(deadline)}` : ""}</span>
              <button type="button" class="bundleBuyBtn${b.currency === "cash" ? " cash" : ""}"
                      data-bundle="${escapeHtml(b.bundleId)}" ${soldOut ? "disabled" : ""}>
                ${soldOut ? escapeHtml(t("bundleSoldOut")) : price}
              </button>
            </div>
          </div>
        </article>`;
    })
    .join("");
  paintBundleArt();
}

// ── 일일 스킨 상점(사용자 요청 — "일일 스킨 상점을 만들어 주는데, 상점 안에다가 만들어주고", 0. 설계/20. 일일 스킨 상점.md) ──
// 상점 맨 위 "오늘의 상점". profile.dailyShopStatus()를 그대로 그린다(syncSkinShopUI가 부른다). 사고 다시 뽑는 판단은 main.js →
// profile.js가 한다. 실수로 보석을 쓰지 않게 사기 · 다시 뽑기는 두 번 눌러야 한다 — 처음 누르면 버튼이 "한 번 더 눌러 …"로 바뀌고
// 4초 안에 다시 누르면 된다(설계 결정). 카드에 커서를 올리면 오른쪽 3D 미리보기가 그 스킨으로 바뀐다(목록 카드와 같다).
const dailyShopListEl = el("dailyShopList");
const dailyShopTimerEl = el("dailyShopTimer");
const dailyShopRerollEl = el("dailyShopReroll");
const DAILY_CONFIRM_MS = 4000;
let dailyNow = null; // 마지막으로 그린 상태
let dailyListKey = ""; // 칸 구성(날짜 · 스킨 · 언어) — 바뀔 때만 카드를 새로 만든다
let dailyArmed = null; // 두 번 누르기 — { key: "buy:<칸>:<스킨>" | "reroll", timer }
let dailyTimer = 0;
let dailyExpireAsked = 0;
let onDailyBuy = null;
let onDailyReroll = null;
let onDailyExpire = null;

export function onDailyShopBuy(callback) {
  onDailyBuy = callback;
}
export function onDailyShopReroll(callback) {
  onDailyReroll = callback;
}
// 상점을 연 채로 KST 자정을 넘기면 부른다 — main.js가 새 칸으로 다시 그린다.
export function onDailyShopExpire(callback) {
  onDailyExpire = callback;
}

const dailyBuyKey = (item) => `buy:${item.index}:${item.skinId}`;

// 미리보기에 올린 스킨이 오늘의 상점에서 지금 살 수 있는 칸이면 그 칸.
function dailyOfferFor(skinId) {
  return dailyNow?.items.find((item) => item.skinId === skinId && !item.sold && !item.owned) ?? null;
}

function disarmDaily() {
  if (!dailyArmed) return;
  clearTimeout(dailyArmed.timer);
  dailyArmed = null;
}

// 두 번 누르기 — 같은 버튼이 이미 눌려 있으면 풀고 true(실행), 아니면 눌린 상태로 두고 false.
function confirmDaily(key) {
  if (dailyArmed?.key === key) {
    disarmDaily();
    return true;
  }
  disarmDaily();
  dailyArmed = {
    key,
    timer: setTimeout(() => {
      dailyArmed = null;
      paintDailyState();
    }, DAILY_CONFIRM_MS),
  };
  paintDailyState();
  return false;
}

function requestDailyBuy(index, skinId) {
  if (confirmDaily(`buy:${index}:${skinId}`)) onDailyBuy?.(index, skinId);
}

const REROLL_ICON = '<svg class="dailyRerollIcon" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 11a8 8 0 1 0-2.34 5.66" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/><path d="M20 4v7h-7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';

export function renderDailyShop(status) {
  dailyNow = status;
  const key = `${status.day}|${status.items.map((item) => item.skinId).join(",")}|${getLanguage()}`;
  if (key !== dailyListKey) {
    // 처음 그릴 때가 아니라 칸이 바뀌었을 때(다시 뽑기 · 자정)만 카드가 차례로 뒤집히며 나타난다.
    const sameDayChange = dailyListKey !== "" && dailyListKey.split("|")[2] === getLanguage();
    dailyListKey = key;
    disarmDaily();
    dailyShopListEl.innerHTML = status.items.length
      ? status.items.map((item) => `
        <article class="dailyCard${sameDayChange ? " fresh" : ""}" data-rarity="${item.rarity}" data-index="${item.index}"
                 data-skin="${escapeHtml(item.skinId)}" style="--i:${item.index}">
          <div class="dailyArt"><img data-art="weapon:${escapeHtml(item.skinId)}" alt="" draggable="false"></div>
          <span class="dailyWish">${HEART_SVG}<span>${escapeHtml(t("dailyWished"))}</span></span>
          <span class="dailyRarity">${escapeHtml(translateRarity(item.rarity))}</span>
          <div class="dailyInfo">
            <span class="dailyName">${escapeHtml(translateSkinName(item.skinId))}</span>
            <span class="dailyWeapon">${escapeHtml(translateWeaponName(item.weaponId))}</span>
          </div>
          <button type="button" class="dailyBuyBtn" data-index="${item.index}" data-skin="${escapeHtml(item.skinId)}"></button>
        </article>`).join("")
      : `<p class="dailyEmpty">${escapeHtml(t("dailyShopEmpty"))}</p>`;
    paintDailyArt();
  }
  paintDailyState();
}

// 칸을 다시 만들지 않고 상태만 칠한다 — 산 칸 · 가진 칸, 두 번 누르기, 다시 뽑기 버튼, 남은 시간.
function paintDailyState() {
  const status = dailyNow;
  if (!status) return;
  for (const card of dailyShopListEl.querySelectorAll(".dailyCard")) {
    const item = status.items[Number(card.dataset.index)];
    if (!item) continue;
    const done = item.sold || item.owned;
    const armed = !done && dailyArmed?.key === dailyBuyKey(item);
    card.classList.toggle("done", done);
    card.classList.toggle("wished", Boolean(item.wished) && !done);
    card.classList.toggle("previewing", item.skinId === skinPreviewSkin && !bundleShowcase);
    const btn = card.querySelector(".dailyBuyBtn");
    btn.disabled = done;
    btn.classList.toggle("armed", armed);
    btn.classList.toggle("done", done);
    btn.innerHTML = done
      ? `<span>${escapeHtml(item.sold ? t("dailyShopSold") : t("dailyShopOwned"))}</span>`
      : armed ? `<span>${escapeHtml(t("dailyShopConfirm"))}</span>` : gemPriceHtml(item.price);
  }
  const left = status.rerollsLeft;
  const armed = dailyArmed?.key === "reroll";
  dailyShopRerollEl.disabled = left <= 0;
  dailyShopRerollEl.classList.toggle("armed", armed);
  dailyShopRerollEl.innerHTML = left <= 0
    ? `${REROLL_ICON}<span>${escapeHtml(t("dailyShopRerollNone"))}</span>`
    : armed
      ? `${REROLL_ICON}<span>${escapeHtml(t("dailyShopRerollConfirm"))}</span>`
      : `${REROLL_ICON}<span>${escapeHtml(t("dailyShopReroll"))}</span>${gemPriceHtml(status.rerollCost)}<small>${left}/${status.rerollsPerDay}</small>`;
  dailyShopRerollEl.title = t("dailyShopRerollHint", status.rerollsPerDay);
  tickDailyShopTimer();
  if (!skinShopScreenEl.hidden && !bundleShowcase) renderSkinPreviewLabels();
}

// 카드 그림 — 상품 카드와 같은 모형 사진(같은 캐시)을 쓴다. 창을 먼저 띄운 뒤 찍는다(applyCardThumbnails와 같은 이유).
function paintDailyArt() {
  applyBundleArt(dailyShopListEl);
  if (!bundleArtTools) return;
  const missing = new Set();
  for (const image of dailyShopListEl.querySelectorAll("img[data-art]")) {
    if (!bundleArtCache.has(image.dataset.art)) missing.add(image.dataset.art.split(":")[1]);
  }
  if (!missing.size) return;
  setTimeout(() => {
    try {
      for (const [id, url] of bundleArtTools.weapons([...missing], { width: 360, height: 200 })) bundleArtCache.set(`weapon:${id}`, url);
      applyBundleArt(dailyShopListEl);
    } catch {
      // 그림이 실패해도 이름 · 등급 · 가격만으로 살 수 있다.
    }
  }, 40);
}

function tickDailyShopTimer() {
  if (!dailyNow) return;
  const left = dailyNow.resetAt - Date.now();
  dailyShopTimerEl.textContent = t("dailyShopResetIn", formatCountdown(left));
  // 자정을 넘겼다 — 새 칸을 받아 온다(같은 순간에 여러 번 묻지 않게 5초 간격).
  if (left <= 0 && !skinShopScreenEl.hidden && Date.now() - dailyExpireAsked > 5000) {
    dailyExpireAsked = Date.now();
    onDailyExpire?.();
  }
}

function startDailyShopTimer() {
  clearInterval(dailyTimer);
  tickDailyShopTimer();
  dailyTimer = setInterval(tickDailyShopTimer, 1000);
}

function stopDailyShopTimer() {
  clearInterval(dailyTimer);
  disarmDaily();
  paintDailyState();
}

// 산 순간 — 그 스킨을 미리보기에 올려 해제 연출(무기 상점과 같은 모션)을 틀고, 카드가 등급 색으로 번쩍인다.
export function celebrateDailyPurchase(skinId, rarity) {
  setSkinPreviewSkin(skinId);
  skinPreview?.playUnlockMotion();
  playShopPurchase(rarity);
  const card = dailyShopListEl.querySelector(`.dailyCard[data-skin="${CSS.escape(skinId)}"]`);
  if (card) {
    card.classList.remove("justBought");
    void card.offsetWidth; // 같은 카드를 연달아 살 일은 없지만, 애니메이션을 처음부터 다시 튼다
    card.classList.add("justBought");
  }
}

export function celebrateDailyReroll() {
  playShopReroll();
}

dailyShopListEl.addEventListener("click", (e) => {
  const btn = e.target.closest(".dailyBuyBtn");
  if (!btn) return;
  e.stopPropagation();
  if (btn.disabled) return;
  requestDailyBuy(Number(btn.dataset.index), btn.dataset.skin);
});
dailyShopRerollEl.addEventListener("click", (e) => {
  e.stopPropagation();
  if (dailyShopRerollEl.disabled) return;
  if (confirmDaily("reroll")) onDailyReroll?.();
});
for (const type of ["mouseover", "focusin"]) {
  dailyShopListEl.addEventListener(type, (e) => {
    const card = e.target.closest(".dailyCard");
    if (card) setSkinPreviewSkin(card.dataset.skin);
  });
}

// ── 룰렛(사용자 확정, 0. 설계/7. 경제 시스템.md "코인과 룰렛") ──────────────────────
// 일일 퀘스트 3개를 하루 안에 전부 받으면 생기는 코인을 여기서 소모해 보석을 뽑는다.
// 무기/스킨 상점과 달리 실제 구매가 아니라 확률 뽑기라 화면 가운데 원판(휠)을 실제로
// 돌려 결과를 보여준다.

export function onRouletteButtonClick(callback) {
  rouletteButtonEl.addEventListener("click", (e) => {
    e.stopPropagation();
    callback();
  });
}

export function onRouletteClose(callback) {
  rouletteCloseButtonEl.addEventListener("click", (e) => {
    e.stopPropagation();
    callback();
  });
}

export function showRoulette() {
  rouletteScreenEl.hidden = false;
  setRouletteStatus("");
  roulette3d?.start();
}

export function hideRoulette() {
  rouletteScreenEl.hidden = true;
  clearRouletteWin(); // 지난 당첨 강조가 다음에 열었을 때까지 남지 않게
  roulette3d?.stop();
}

// 3D 휠(사용자 요청 — "룰렛도 훨씬 더 고퀄하게", src/roulette3d.js). WebGL은 main.js가 만들어 넘기고(랭크 배지·
// 상점 미리보기와 같은 구조), 이 파일은 "어느 칸을 몇 도로"만 정한다. 넘어오면 예전 CSS 휠 층은 보이지 않게
// 숨는다(style.css의 #rouletteWheelWrap.is3d) — 숨기만 하고 계속 돌리므로, 예전 경로(칸 각도 · 틱 시각표 ·
// transitionend)는 그대로 살아 있다.
let roulette3d = null;
// style.css의 #rouletteWheel transition · uiSound.js의 SPIN_EASE와 같은 곡선 — 3D 휠도 같은 감속으로 돈다.
const ROULETTE_SPIN_EASE = [0.13, 0.71, 0.13, 1];

export function attachRoulette3D(wheel) {
  roulette3d = wheel;
  rouletteWheelWrapEl.classList.add("is3d");
  const segs = rouletteSegments();
  roulette3d.setSegments(segs, rouletteLabelSpecs(segs));
  roulette3d.setRotation(rouletteRotation);
}

// 3D 휠의 칸 라벨 — 아이콘 종류와 글자. 좁은 칸은 아이콘만(예전 CSS 휠과 같은 기준).
function rouletteLabelSpecs(segs) {
  return segs.map((seg) => {
    const e = seg.entry;
    return {
      kind: e.rarity ? "rarity" : e.weapon ? "weapon" : e.skin ? "gift" : "gem",
      text: e.rarity ? translateRarity(e.rarity) : e.weapon || e.skin ? "" : String(e.gems),
      narrow: seg.arc < (e.rarity ? ROULETTE_RARITY_NARROW_DEG : ROULETTE_NARROW_DEG),
      hidden: seg.arc < ROULETTE_HAIRLINE_DEG,
    };
  });
}

export function setRouletteStatus(text) {
  rouletteStatusEl.textContent = text ?? "";
}

// 칸 색 — 휠의 색 칸, 칸 라벨, 확률 목록 앞의 점이 전부 이 배열 하나를 쓴다.
// 칸 수만큼 있어야 한다 — 모자라면 ROULETTE_COLORS[i % length]가 돌아서 마지막 칸이
// 첫 칸과 같은 색이 된다(랜덤 무기 칸이 보석 3개 칸과 같은 회색이 되던 문제).
const ROULETTE_COLORS = ["#6f7f9e", "#1fb36a", "#3874f0", "#9550f0", "#ec4899", "#f97316"];
// 칸 하나를 칠하는 세 단(밝은 면 · 기본 · 어두운 면) — 칸 안에서 밝은 면에서 어두운 면으로
// 쓸려 내려가 부채꼴 날개가 비스듬히 빛을 받는 것처럼 보인다(사용자 요청 — "룰렛 내부를 훨씬
// 더 세련되게"). 이웃 칸의 밝은 면과 맞닿는 경계가 또렷해져 칸이 깎아 낸 보석 면처럼 선다.
// 가운데 값이 위 ROULETTE_COLORS와 같다. 보석 3개 칸은 예전의 칙칙한 회색 대신 은빛 사파이어.
const ROULETTE_FACETS = [
  ["#a3b2cc", "#6f7f9e", "#46536f"],
  ["#5ae6a2", "#1fb36a", "#0d7444"],
  ["#78afff", "#3874f0", "#1d42a8"],
  ["#c995ff", "#9550f0", "#6327b8"],
  ["#ff86c1", "#ec4899", "#b0216a"],
  ["#ffb866", "#f97316", "#b84c0a"],
];

// 등급 룰렛의 칸 색 — 가운데 값이 style.css의 [data-rarity] 색과 같다.
const ROULETTE_RARITY_FACETS = {
  rare: ["#9cf0b8", "#63d98b", "#2f9e58"],
  superRare: ["#98c8ff", "#5aa9ff", "#2a6fcc"],
  heroic: ["#d3b2ff", "#b583ff", "#7c46d6"],
  divine: ["#ffe6a3", "#ffd166", "#c9962a"],
  legendary: ["#ff9c96", "#ff5f57", "#c22a24"],
  ultimate: ["#ffffff", "#f1e6ff", "#c9b2ff"], // 얼티밋 0.1%(0.36도) — 머리카락 한 올이라 가장 밝은 흰빛으로 띄운다
};

// 지금 휠이 보여 주는 표 — 스킨 칸에 걸리면 잠깐 등급표로 바뀐다(spinRouletteSkinRound).
let rouletteTable = ROULETTE;

// 휠 라벨 반지름(px). #rouletteWheelWrap이 340px(반지름 170px)이고, 라벨이 들어가는 색 칸 띠는
// 포켓 띠(50~88px) 바깥에서 구슬 홈(#rouletteTrack, 141px~) 안쪽까지다 — 그 가운데 값이다.
// 띠 경계(style.css의 .roulettePockets·#rouletteTrack)를 바꾸면 이 값도 같이 봐야 한다.
const ROULETTE_LABEL_RADIUS = 116;
// 호 폭이 이보다 좁은 칸은 글자를 줄이고 반지름 방향으로 세운다. 반지름 116px에서 1deg는
// 약 2px이라, 24px 글자(가장 넓은 "25"가 약 27px)가 들어가려면 14deg는 있어야 한다 —
// 스킨 칸(2% = 7.2deg = 약 15px)과 랜덤 무기 칸(1% = 3.6deg = 약 7px)이 여기 걸린다.
const ROULETTE_NARROW_DEG = 12;
// 그중에서도 이보다 좁은 칸은 한 단 더 줄인다. 세운 글자는 **글자 크기가 곧 옆 칸을
// 침범하는 폭**이고 **글자 길이가 반지름 방향 길이**가 된다 — 랜덤 무기 칸은 호가 7px뿐인
// 데다 라벨이 "RANDOM WEAPON"(사용자 지정)으로 길어서, 12px로는 허브와 눈금 띠를 둘 다
// 뚫고 나간다. 8px로 줄이면 반지름 77~155px 안에 들어와 둘 다 피한다.
const ROULETTE_XNARROW_DEG = 5;
// 등급 이름은 숫자보다 길어서 칸이 이보다 좁으면 아이콘만 넣는다(신성 4% · 레전드 1%).
const ROULETTE_RARITY_NARROW_DEG = 30;
// 이보다 좁은 칸은 아이콘도 넣지 않는다 — 얼티밋 0.1%(0.36도)는 아이콘을 넣으면 옆의 레전드 아이콘과 겹친다.
// 휠에는 밝은 한 줄로만 보이고, 무엇인지는 오른쪽 확률표가 알려 준다.
const ROULETTE_HAIRLINE_DEG = 1;

// config.js의 ROULETTE(확률 가중치 합 100)에서 칸의 각도를 계산한다 — 1% = 3.6deg라
// 확률이 큰 칸이 실제로 그만큼 넓게 보인다. 예전에는 이 각도를 index.html(라벨 transform)·
// style.css(conic-gradient 경계)·ui.js(멈출 각도) 세 곳에 하드코딩해 두고 "바꿀 때 셋을
// 같이 고쳐라"는 주석으로 버텼는데, 이제 세 곳 모두 이 함수 하나에서 나온다.
function rouletteSegments() {
  let from = 0;
  return rouletteTable.map((entry, i) => {
    const arc = entry.weight * 3.6;
    const facet = ROULETTE_RARITY_FACETS[entry.rarity] ?? ROULETTE_FACETS[i % ROULETTE_FACETS.length];
    const seg = {
      entry, arc, from, to: from + arc, mid: from + arc / 2,
      color: entry.rarity ? facet[1] : ROULETTE_COLORS[i % ROULETTE_COLORS.length],
      facet,
    };
    from = seg.to;
    return seg;
  });
}

// 룰렛 칸별 확률을 그대로 보여준다(사용자 요청 — "확률도 아래에 뜨고") — config.js의
// ROULETTE 배열 하나가 원본이라 숫자를 따로 손댈 필요 없이 항상 실제 확률과 같다.
// 언어가 바뀌면 다시 그려야 해서(스킨 칸 라벨이 번역 대상) duels:languagechange에서도
// 부른다.
function renderRouletteOdds() {
  // 가장 큰 칸을 100%로 보고 막대 길이를 정한다 — 2%짜리 스킨 칸이 실제 비율대로면 거의
  // 안 보이는데, 가장 큰 칸 기준으로 맞추면 "이만큼 드물다"가 한눈에 읽힌다.
  const max = Math.max(...rouletteTable.map((e) => e.weight));
  rouletteOddsListEl.innerHTML = rouletteSegments().map(({ entry, color }) => {
    // 보상은 휠 칸과 똑같은 모양으로 보여준다(보석 아이콘 + 숫자 / 선물 상자 + "스킨") —
    // 글자로만 적어 두면 표와 휠을 눈으로 이어 보기 어렵다.
    const reward = entry.rarity
      ? `${symbolShapeHtml("passSkinSym", "rouletteOddsIcon")}<b>${escapeHtml(translateRarity(entry.rarity))}</b>`
      : entry.weapon
        ? `${weaponShapeHtml("rouletteOddsIcon")}<b>${t("rouletteWeaponLabel")}</b>`
        : entry.skin
          ? `${giftShapeHtml("rouletteOddsIcon")}<b>${t("rouletteSkinLabel")}</b>`
          : `${gemShapeHtml("rouletteOddsIcon")}<b>${entry.gems}</b>`;
    const jackpot = entry.skin || entry.weapon || entry.rarity === "divine" || entry.rarity === "legendary" || entry.rarity === "ultimate";
    return `<li style="--rouletteDot: ${color}; --rouletteBar: ${(entry.weight / max * 100).toFixed(1)}%"` +
      `${jackpot ? ' class="rouletteOddsJackpot"' : ""}>` +
      `<span class="rouletteOddsLabel">${reward}</span>` +
      `<span class="rouletteOddsPercent">${entry.weight}%</span></li>`;
  }).join("");
}

// 휠 안쪽(색 칸·칸 경계 프렛·칸 라벨)을 그린다. 색 칸은 배경 그라디언트, 경계 프렛은 각
// 경계에 1deg 폭 금색 선, 라벨은 칸 중심 각도로 돌려 반지름만큼 밀어낸 작은 상자다.
function renderRouletteWheel() {
  const segs = rouletteSegments();

  // 칸마다 밝은 면 → 기본 → 어두운 면으로 쓸려 내려간다(위 ROULETTE_FACETS). 다음 칸은 다시
  // 밝은 면에서 시작하므로 경계에서 색이 딱 끊겨 칸막이(프렛)가 또렷해진다.
  rouletteWheelEl.style.background = `conic-gradient(from 0deg, ${
    segs.map((s) => {
      const [light, base, dark] = s.facet;
      return `${light} ${s.from.toFixed(2)}deg, ${base} ${s.mid.toFixed(2)}deg, ${dark} ${s.to.toFixed(2)}deg`;
    }).join(", ")
  })`;

  // 경계마다 선 하나. 0deg 경계는 그라디언트의 처음과 끝으로 갈라서 그린다.
  const LINE = "rgba(255, 233, 168, 0.95)";
  const stops = [`${LINE} 0deg 0.5deg`];
  let cursor = 0.5;
  for (const seg of segs.slice(1)) {
    const a = Math.max(cursor, seg.from - 0.5);
    const b = Math.max(a, seg.from + 0.5);
    stops.push(`transparent ${cursor.toFixed(2)}deg ${a.toFixed(2)}deg`, `${LINE} ${a.toFixed(2)}deg ${b.toFixed(2)}deg`);
    cursor = b;
  }
  stops.push(`transparent ${cursor.toFixed(2)}deg 359.5deg`, `${LINE} 359.5deg 360deg`);
  if (rouletteDividersEl) rouletteDividersEl.style.background = `conic-gradient(from 0deg, ${stops.join(", ")})`;

  // 포켓 띠 — 칸마다 한 칸씩 파인 자리. 칸 **고유색을 어둡게 누른 색**으로 칠한다. 밝히는
  // 쪽도 해 봤는데(실제로 그려서 나란히 비교했다) 안쪽이 화사해지는 게 아니라 **색이 바랜
  // 것처럼** 보였다 — 어둡게 누르면 칸 색이 선명하게 살아 있으면서 진짜 파인 홈처럼 읽힌다.
  // 경계 각도는 위 segs와 같은 값이라 확률표를 고치면 포켓도 저절로 따라온다.
  // 예전엔 칸 가운데에 금색 징(짧은 막대)을 박았는데, 찍어 보니 휠 위에 흩어진 노란 부스러기처럼
  // 보여 뺐다(세련되게 — 사용자 요청). 홈의 깊이는 style.css의 안쪽 그림자·바깥 턱이 맡는다.
  if (roulettePocketsEl) {
    const pockets = segs.map((seg) =>
      `color-mix(in srgb, ${seg.facet[1]} 78%, #04060a) ${seg.from.toFixed(2)}deg, ` +
      `color-mix(in srgb, ${seg.facet[2]} 74%, #04060a) ${seg.to.toFixed(2)}deg`);
    roulettePocketsEl.style.setProperty("--pockets", `conic-gradient(from 0deg, ${pockets.join(", ")})`);
  }

  // 가운데 축 캡의 보석 — 휠과 함께 돌지 않는 자리(#rouletteCenter)에 박아 늘 똑바로 서 있다.
  // 예전엔 돌아가는 휠 위에 글자 "★"를 얹어서, 멈출 때마다 별이 아무 각도로나 기울어 있었다.
  const centerEl = el("rouletteCenter");
  if (centerEl && !centerEl.firstChild) centerEl.innerHTML = gemShapeHtml("rouletteCenterGem");

  rouletteLabelsEl.innerHTML = segs.map((seg) => {
    if (seg.arc < ROULETTE_HAIRLINE_DEG) return ""; // 얼티밋 — 휠에는 빛나는 한 줄만
    const isNarrow = seg.arc < (seg.entry.rarity ? ROULETTE_RARITY_NARROW_DEG : ROULETTE_NARROW_DEG);
    const narrow = isNarrow
      ? ` rouletteLabelIcon${seg.arc < ROULETTE_XNARROW_DEG ? " rouletteLabelXNarrow" : ""}`
      : "";
    const icon = seg.entry.rarity
      ? symbolShapeHtml("passSkinSym", "rouletteLabelGem")
      : seg.entry.weapon
        ? weaponShapeHtml("rouletteLabelGem")
        : seg.entry.skin
          ? giftShapeHtml("rouletteLabelGem")
          : gemShapeHtml("rouletteLabelGem");
    // 좁은 칸은 **아이콘만** — 예전엔 글자를 90도 세워 넣었는데 호 폭이 7~15px라 글자가 옆
    // 칸과 겹쳐 읽히지 않았다(세련되게 — 사용자 요청). 무엇인지는 오른쪽 확률표가 알려 준다.
    // 아이콘은 테두리 쪽(반지름 +12px — 바로 바깥이 구슬 홈이다)에 붙인다 — 칸이 바깥으로
    // 갈수록 넓어지기 때문이다.
    const label = seg.entry.rarity
      ? `<b>${escapeHtml(translateRarity(seg.entry.rarity))}</b>`
      : seg.entry.weapon || seg.entry.skin ? "" : `<b>${seg.entry.gems}</b>`;
    const inner = isNarrow ? icon : `${icon}${label}`;
    const radius = isNarrow ? ROULETTE_LABEL_RADIUS + 12 : ROULETTE_LABEL_RADIUS;
    return `<span class="rouletteLabel${narrow}${seg.entry.rarity ? " rouletteLabelRarity" : ""}" data-mid="${seg.mid.toFixed(2)}" data-radius="${radius}"` +
      ` style="transform: ${rouletteLabelTransform(seg.mid, radius, 0)}">${inner}</span>`;
  }).join("");
  roulette3d?.setSegments(segs, rouletteLabelSpecs(segs));
}

// 칸 라벨이 **늘 똑바로 서 있게**(세련되게 — 사용자 요청). 예전엔 칸 방향대로 돌아가 있어서
// 휠 아래쪽의 "5"·"10"이 거꾸로 뒤집혀 보였다. 관람차 칸처럼, 휠이 돈 각도(wheelRot)와 칸의
// 각도(mid)만큼 라벨을 **반대로** 다시 돌린다. 휠과 라벨이 같은 길이·같은 곡선으로 함께
// 움직이므로(style.css의 .rouletteLabel transition) 도는 동안에도 계속 똑바로 서 있다.
function rouletteLabelTransform(mid, radius, wheelRot) {
  return `translate(-50%, -50%) rotate(${mid}deg) translateY(-${radius}px) rotate(${(-mid - wheelRot).toFixed(2)}deg)`;
}

function updateRouletteLabels(wheelRot, durationCss) {
  for (const label of rouletteLabelsEl.children) {
    label.style.transitionDuration = durationCss;
    label.style.transform = rouletteLabelTransform(Number(label.dataset.mid), Number(label.dataset.radius), wheelRot);
  }
}

// 테두리 전구(세련되게 — 사용자 요청). 칸과 무관하게 일정 간격으로 박는다 — 칸 경계에
// 맞추면 좁은 칸 근처에만 몰려 보인다. --odd는 평소 번갈아 깜빡이는 짝, --i는 돌 때 불빛이
// 달리는 순서다(style.css의 #rouletteBulbs).
const ROULETTE_BULB_COUNT = 28;
function renderRouletteBulbs() {
  const host = el("rouletteBulbs");
  if (!host) return;
  host.innerHTML = Array.from({ length: ROULETTE_BULB_COUNT }, (_, i) =>
    `<i style="--a: ${((i / ROULETTE_BULB_COUNT) * 360).toFixed(2)}deg; --i: ${i}; --odd: ${i % 2}"></i>`).join("");
}
renderRouletteBulbs();

// 반짝임(사용자 확정 — "반짝이는 효과는 룰렛 전체에 넣어줘") — 휠 안팎 전체(테두리·전구 고리
// 포함)에 흩어 둔 **십자 빛** 18개가 하나씩 따로 반짝 켜졌다 꺼진다. 예전엔 흰 점 30개가 두 겹으로
// 한꺼번에 밝아졌다 어두워져서, 반짝임이라기보다 휠 위에 앉은 먼지·눈송이처럼 보였다(세련되게 —
// 사용자 요청). 자리·크기·박자는 고정값이다(열 때마다 달라질 이유가 없다).
// [x%, y%, 크기px, 시작 지연s, 주기s] — 래퍼(#rouletteWheelWrap)보다 30px 넓은 .rouletteSparkle 기준.
const ROULETTE_GLINTS = [
  [18, 30, 15, 0.0, 3.6], [80, 22, 12, 0.7, 4.2], [88, 62, 16, 1.6, 3.9], [70, 86, 11, 2.4, 4.6],
  [26, 80, 14, 1.1, 4.1], [9, 52, 10, 3.0, 4.8], [52, 6, 13, 2.0, 4.4], [37, 18, 9, 3.4, 3.7],
  [64, 38, 10, 0.4, 5.0], [33, 62, 9, 2.8, 4.3], [58, 70, 12, 1.9, 4.7], [76, 46, 8, 3.7, 3.8],
  [44, 92, 10, 0.9, 4.9], [93, 36, 9, 2.6, 4.0], [14, 70, 8, 1.4, 5.2], [61, 15, 8, 3.1, 4.5],
  [24, 44, 8, 4.0, 4.4], [84, 78, 10, 0.2, 5.1],
];
function renderRouletteSparkles() {
  const host = document.querySelector(".rouletteSparkle");
  if (!host) return;
  host.innerHTML = ROULETTE_GLINTS.map(([x, y, size, delay, period]) =>
    `<i style="left: ${x}%; top: ${y}%; --s: ${size}px; --d: ${delay}s; --t: ${period}s"></i>`).join("");
}
renderRouletteSparkles();

renderRouletteOdds();
renderRouletteWheel();

// 코인 잔액을 보여주고, 코인이 없으면 스핀 버튼을 잠근다. 스핀 애니메이션 도중의 잠금은
// main.js의 onRouletteSpinClick 핸들러가 spinRouletteWheel()의 Promise가 끝날 때까지
// 따로 맡는다 — 여기서는 "코인이 있는지"만 본다.
export function syncRouletteUI(profile) {
  rouletteCoinBalanceEl.innerHTML = coinAmountHtml(profile.coins);
  rouletteSpinButtonEl.disabled = profile.coins < 1;
}

export function onRouletteSpinClick(callback) {
  rouletteSpinButtonEl.addEventListener("click", (e) => {
    e.stopPropagation();
    callback();
  });
}

// 빠른 스핀(사용자 요청 — "룰렛 빠른 스핀 기능 추가좀") — 켜면 회전 애니메이션을 짧게
// 줄여 결과를 거의 바로 보여준다. keybinds.js/language.js와 같은 이유로 계정 진행
// 상황과는 분리해 이 컴퓨터/브라우저에만 저장한다.
const QUICK_SPIN_STORAGE_KEY = "duels.rouletteQuickSpin";

function loadQuickSpinPref() {
  try {
    return localStorage.getItem(QUICK_SPIN_STORAGE_KEY) === "1";
  } catch {
    return false; // 프라이빗 모드 등 — 이번 세션만 기본값(느린 스핀)으로 동작
  }
}

rouletteQuickSpinToggleEl.checked = loadQuickSpinPref();
rouletteQuickSpinToggleEl.addEventListener("change", () => {
  try {
    localStorage.setItem(QUICK_SPIN_STORAGE_KEY, rouletteQuickSpinToggleEl.checked ? "1" : "0");
  } catch {
    /* 프라이빗 모드 등 — 저장은 안 되고 이번 세션에서만 적용된다 */
  }
});

// ── 당첨 연출 (사용자 요청 — "룰렛 졸은거 나오면 이펙트 넣어줘 5,10,25,스킨까지 다
// 다르게") ───────────────────────────────────────────────────────────────────────
// 등급이 올라갈수록 조각이 많아지고, 고리가 겹치고, 빛살·글자·패널 흔들림이 차례로 붙는다.
// 가장 흔한 칸(보석 3개)은 아무것도 붙지 않는다 — 좋은 칸이 나왔을 때의 체감을 만들려면
// 평소에는 조용해야 한다. 실제로 보이는 모양은 style.css의 #rouletteWinFx[data-tier=...]다.
const ROULETTE_FX = {
  gem5: {
    pieces: 9, rings: 1, ms: 1300, durMs: 1300, banner: false, shake: false,
    colors: ["#7dd3fc", "#38bdf8"],
  },
  gem10: {
    pieces: 18, rings: 2, ms: 1700, durMs: 1500, banner: true, shake: false,
    colors: ["#7dd3fc", "#38bdf8", "#0ea5e9"],
  },
  gem25: {
    pieces: 32, rings: 3, ms: 2300, durMs: 1900, banner: true, shake: true,
    colors: ["#ffd166", "#ffe9a8", "#38bdf8", "#ffffff"],
  },
  skin: {
    pieces: 44, rings: 4, ms: 2900, durMs: 2300, banner: true, shake: true,
    colors: ["#ff5f6d", "#ffc371", "#7ee0a1", "#7dd3fc", "#b892ff"],
  },
  // 랜덤 무기 — 1%로 가장 드문 칸이라 스킨보다 한 단계 더 세게 터뜨린다.
  weapon: {
    pieces: 56, rings: 5, ms: 3300, durMs: 2600, banner: true, shake: true,
    colors: ["#f97316", "#ffd166", "#ffffff", "#7dd3fc", "#ff5f6d", "#b892ff"],
  },
  // 등급 룰렛 — 드문 등급일수록 크게 터진다. 색은 등급 색, 모양은 style.css의 #rouletteWinFx[data-rarity].
  rare: {
    pieces: 22, rings: 2, ms: 2000, durMs: 1700, banner: true, shake: false,
    colors: ["#63d98b", "#bff3d2", "#ffffff"],
  },
  superRare: {
    pieces: 34, rings: 3, ms: 2500, durMs: 2000, banner: true, shake: true,
    colors: ["#5aa9ff", "#bcdcff", "#ffffff"],
  },
  heroic: {
    pieces: 48, rings: 4, ms: 3000, durMs: 2300, banner: true, shake: true,
    colors: ["#b583ff", "#e0ccff", "#ffffff"],
  },
  divine: {
    pieces: 64, rings: 5, ms: 3400, durMs: 2600, banner: true, shake: true,
    colors: ["#ffd166", "#fff0c2", "#ffffff"],
  },
  legendary: {
    pieces: 84, rings: 6, ms: 3700, durMs: 2900, banner: true, shake: true,
    colors: ["#ff5f57", "#ffb4ae", "#ffd166", "#ffffff"],
  },
  // 얼티밋 — 0.1%. 가장 오래, 가장 크게, 무지갯빛으로 터진다(style.css의 #rouletteWinFx[data-rarity="ultimate"]).
  ultimate: {
    pieces: 130, rings: 8, ms: 5200, durMs: 3900, banner: true, shake: true,
    colors: ["#7af0ff", "#b79bff", "#ff8fd1", "#ffe59a", "#8affc8", "#ffffff"],
  },
};

// 어느 등급 연출을 쓸지 — 보석 개수를 "이상"으로 비교하는 이유는, config.js의 ROULETTE
// 보상이 조정돼도(예전에 12%/3% → 10%/5%처럼 이미 한 번 바뀌었다) 연출이 따라오게
// 하려는 것이다. 가장 흔한 칸(보석 3개)은 null — 연출 없음.
function rouletteWinTier(entry) {
  if (!entry) return null;
  if (entry.rarity) return entry.rarity;
  if (entry.weapon) return "weapon";
  if (entry.skin) return "skin";
  if (entry.gems >= 25) return "gem25";
  if (entry.gems >= 10) return "gem10";
  if (entry.gems >= 5) return "gem5";
  return null;
}

let rouletteFxTimer = null;

function clearRouletteWinFx() {
  clearTimeout(rouletteFxTimer);
  rouletteWinFxEl.hidden = true;
  rouletteWinFxEl.removeAttribute("data-tier");
  rouletteWinFxEl.removeAttribute("data-rarity");
  rouletteWinFxRingsEl.innerHTML = "";
  rouletteWinFxConfettiEl.innerHTML = "";
  rouletteWinFxBannerEl.textContent = "";
  roulettePanelEl.classList.remove("rwShake");
}

function playRouletteWinFx(entry) {
  const tier = rouletteWinTier(entry);
  clearRouletteWinFx();
  if (!tier) return; // 보석 3개 — 휠 안의 기본 강조만 남는다
  const fx = ROULETTE_FX[tier];

  rouletteWinFxRingsEl.innerHTML = Array.from({ length: fx.rings }, (_, i) =>
    `<i style="--c: ${fx.colors[i % fx.colors.length]}; --d: ${(i * 0.16).toFixed(2)}s;` +
    ` --dur: ${(fx.durMs / 1000).toFixed(2)}s"></i>`).join("");

  // 조각마다 방향·거리·회전·크기·시작 시각을 따로 뽑는다 — 전부 같으면 터지는 게 아니라
  // 한 덩어리가 커지는 것처럼 보인다. 위로 조금 치우치게(-70) 던져 아래로 떨어지게 한다.
  rouletteWinFxConfettiEl.innerHTML = Array.from({ length: fx.pieces }, (_, i) => {
    const angle = (i / fx.pieces) * Math.PI * 2 + Math.random() * 0.5;
    const dist = 110 + Math.random() * 260;
    const x = Math.round(Math.cos(angle) * dist);
    const y = Math.round(Math.sin(angle) * dist - 70);
    const rot = Math.round(Math.random() * 900 - 450);
    const w = Math.round(7 + Math.random() * 8);
    return `<i style="--x: ${x}px; --y: ${y}px; --rot: ${rot}deg; --w: ${w}px;` +
      ` --c: ${fx.colors[i % fx.colors.length]}; --d: ${(Math.random() * 0.22).toFixed(2)}s;` +
      ` --dur: ${(fx.durMs / 1000).toFixed(2)}s"></i>`;
  }).join("");

  if (fx.banner) {
    rouletteWinFxBannerEl.textContent = entry.rarity
      ? translateRarity(entry.rarity)
      : entry.weapon
        ? t("rouletteWeaponLabel")
        : entry.skin
          ? t("rouletteSkinLabel")
          : t("rouletteOddsGemsLabel", entry.gems);
  }

  rouletteWinFxEl.dataset.tier = tier;
  if (entry.rarity) rouletteWinFxEl.dataset.rarity = entry.rarity;
  rouletteWinFxEl.hidden = false;
  if (fx.shake) {
    roulettePanelEl.classList.add("rwShake");
    setTimeout(() => roulettePanelEl.classList.remove("rwShake"), 520);
  }
  rouletteFxTimer = setTimeout(clearRouletteWinFx, fx.ms);
}

// index가 가리키는 칸(config.js의 ROULETTE 순서 — 칸 각도는 rouletteSegments()가 그
// 배열에서 직접 계산한다)이 맨 위 포인터 아래에 오도록 휠을 돌린다. 매번 지금까지 돈
// 양보다 최소 5바퀴 더 돌게 시작점을 올려 잡아, 연속으로 스핀해도 항상 앞으로(뒤로
// 튕기지 않고) 돌아간다. 기본 애니메이션(style.css의 transition)은 3.2초인데, 빠른 스핀이
// 켜져 있으면 그 자리에서 0.3초로 덮어쓴다(빈 문자열로 되돌리면 다시 CSS 기본값을 쓴다).
// 애니메이션이 끝나면 resolve하는 Promise를 돌려주므로, main.js는 이 Promise가 끝난 뒤에만
// 결과 문구를 보여준다.
//
// 휠만 도는 게 아니라(사용자 요청 — "룰렛 내부를 더 고퀄하게") 구슬이 실제 룰렛처럼 반대
// 방향으로 돌다가 멈추며 안쪽 포켓으로 떨어지고, 멈춘 칸이 밝아지고, 금색 고리가 퍼진다.
const QUICK_SPIN_DURATION_MS = 300;
const NORMAL_SPIN_DURATION_MS = 3200;
const BALL_TRACK_RADIUS = 152; // 구슬이 도는 홈(#rouletteTrack, 141~163px)의 가운데
// 멈춘 뒤 떨어져 앉는 안쪽 포켓 띠(.roulettePockets, 50~88px). 예전엔 120px이라 구슬이 당첨 칸의
// 라벨(116px) 바로 위에 내려앉아 숫자를 가렸다(찍어 보고 고쳤다).
const BALL_POCKET_RADIUS = 70;
const BALL_DROP_MS = 420;
const WIN_HIGHLIGHT_MS = 2400;
let rouletteRotation = 0;
let rouletteBallRotation = 0;

// 처음 열었을 때의 자세 — 가장 넓은 칸(보석 3개)의 가운데가 맨 아래로 가게 돌려 둔다. 0도
// 그대로면 가장 좁은 두 칸(스킨 2% · 랜덤 무기 1%)이 하필 포인터 바로 밑이라 포인터에 가려
// 보이지 않았다. 스핀은 지금 각도에서 이어서 돌므로(spinRouletteWheel) 이 값과 무관하게 맞는다.
{
  const widest = rouletteSegments().reduce((a, b) => (b.arc > a.arc ? b : a));
  rouletteRotation = 180 - widest.mid;
  rouletteWheelEl.style.transform = `rotate(${rouletteRotation}deg)`;
  updateRouletteLabels(rouletteRotation, "0s");
}
let rouletteWinTimer = null;

// 휠 안의 당첨 강조(멈춘 칸 + 고리)만 걷는다 — 아래 2.4초 타이머가 이걸 부른다.
// 등급 연출(#rouletteWinFx)은 등급마다 길이가 1.3~2.9초로 달라 자기 타이머로 따로 걷는다.
function clearRouletteWinHighlight() {
  clearTimeout(rouletteWinTimer);
  roulette3d?.clearWin();
  rouletteWinWedgeEl.hidden = true;
  rouletteWinBurstEl.hidden = true;
}

// 둘 다 즉시 걷는다 — 새 스핀을 시작할 때와 화면을 닫을 때.
function clearRouletteWin() {
  clearRouletteWinHighlight();
  clearRouletteWinFx();
}

// 당첨 등급별 전구 색 — 확률표·휠 칸의 색 계열과 맞춘다.
const ROULETTE_WIN_COLORS = {
  gem3: "#e2e8f0", gem5: "#4ade80", gem10: "#60a5fa", gem25: "#c084fc", skin: "#f472b6", weapon: "#fb923c",
  rare: "#63d98b", superRare: "#5aa9ff", heroic: "#b583ff", divine: "#ffd166", legendary: "#ff5f57", ultimate: "#f1e6ff",
};
// 등급 룰렛은 기존 당첨음을 드문 순서대로 쓴다. 얼티밋만 전용 당첨음이 있다(uiSound.js의 playUltimateReveal).
const ROULETTE_RARITY_SOUNDS = { rare: "gem10", superRare: "gem25", heroic: "skin", divine: "weapon", legendary: "weapon", ultimate: "ultimate" };

let roulettePointerTimers = [];
function scheduleRoulettePointerFlicks(times) {
  for (const id of roulettePointerTimers) clearTimeout(id);
  roulettePointerTimers = [];
  const pointer = el("roulettePointer");
  if (!pointer) return;
  for (const tSec of times) {
    roulettePointerTimers.push(setTimeout(() => {
      roulette3d?.flick();
      pointer.classList.add("flick");
      setTimeout(() => pointer.classList.remove("flick"), 45);
    }, tSec * 1000));
  }
}

export function spinRouletteWheel(index) {
  const quick = rouletteQuickSpinToggleEl.checked;
  const durationMs = quick ? QUICK_SPIN_DURATION_MS : NORMAL_SPIN_DURATION_MS;
  const segs = rouletteSegments();
  const target = segs[index] ?? segs[0];

  clearRouletteWin();
  // 스핀 중에만 미세한 모션 블러와 광택 쓸기 — 빠른 스핀은 0.3초라 넣어도 보이지 않는다.
  rouletteWheelWrapEl.classList.toggle("spinning", !quick);

  const spinDuration = quick ? `${QUICK_SPIN_DURATION_MS}ms` : "";
  rouletteWheelEl.style.transitionDuration = spinDuration;
  rouletteBallEl.style.transitionDuration = spinDuration;

  const baseSpins = Math.ceil(rouletteRotation / 360) + 5;
  const prevRotation = rouletteRotation;
  rouletteRotation = baseSpins * 360 + (360 - target.mid);
  rouletteWheelEl.style.transform = `rotate(${rouletteRotation}deg)`;
  updateRouletteLabels(rouletteRotation, spinDuration);
  // 3D 휠도 같은 각도 · 같은 길이 · 같은 감속으로 돈다(구슬은 반대로, 빠른 스핀이면 두 바퀴만).
  roulette3d?.setSpinning(!quick);
  const spin3d = roulette3d?.spin({
    from: prevRotation, to: rouletteRotation, durationMs, ease: ROULETTE_SPIN_EASE, ballTurns: quick ? 2 : 7,
  });

  // 전용 회전음(사용자 요청) — 실제로 돌 각도와 transition 길이를 그대로 넘겨, 눈에 보이는
  // 감속과 귀에 들리는 틱 간격이 어긋나지 않게 한다(src/uiSound.js 주석 참고).
  const spinArgs = { durationMs, totalDegrees: rouletteRotation - prevRotation };
  playRouletteSpin(spinArgs);
  // 바늘 튕김 — 소리의 틱과 **같은 시각표**로 바늘을 튕긴다(눈과 귀가 같은 순간을 본다).
  scheduleRoulettePointerFlicks(rouletteTickTimes(spinArgs));
  rouletteWheelWrapEl.classList.remove("won");

  // 구슬은 360의 배수만큼 반대로 돈다 — 그래서 늘 맨 위(포인터 아래 = 당첨 칸)에 멈춘다.
  rouletteBallRotation -= (quick ? 2 : 7) * 360;
  rouletteBallEl.style.transform = `rotate(${rouletteBallRotation}deg) translateY(-${BALL_TRACK_RADIUS}px)`;

  return new Promise((resolve) => {
    let done = false;
    const finish = () => {
      if (done) return; // transitionend와 아래 안전장치 타이머 둘 다에서 불린다
      done = true;
      rouletteWheelEl.removeEventListener("transitionend", finish);
      rouletteWheelWrapEl.classList.remove("spinning");

      // 구슬이 홈에서 안쪽 포켓으로 톡 떨어진다.
      rouletteBallEl.style.transitionDuration = `${BALL_DROP_MS}ms`;
      rouletteBallEl.style.transform = `rotate(${rouletteBallRotation}deg) translateY(-${BALL_POCKET_RADIUS}px)`;

      // 3D 휠 — 멈춘 칸을 등급 색으로 밝히고, 구슬을 포켓에 떨어뜨리고, 전구를 번쩍인다.
      roulette3d?.setSpinning(false);
      roulette3d?.win(target, ROULETTE_WIN_COLORS[rouletteWinTier(target.entry) ?? "gem3"]);

      // 멈춘 칸을 밝히고 금색 고리를 터뜨린다 — 어느 칸에 멈춘 건지 눈으로 바로 잡히게.
      rouletteWinWedgeEl.style.setProperty("--wedgeFrom", `${(-target.arc / 2).toFixed(2)}deg`);
      rouletteWinWedgeEl.style.setProperty("--wedgeArc", `${target.arc.toFixed(2)}deg`);
      rouletteWinWedgeEl.hidden = false;
      rouletteWinBurstEl.hidden = false;
      rouletteWinTimer = setTimeout(clearRouletteWinHighlight, WIN_HIGHLIGHT_MS);
      // 좋은 칸이면 그 등급에 맞는 연출을 함께 터뜨린다(보석 3개는 아무것도 안 한다).
      playRouletteWinFx(target.entry);
      // 테두리 전구가 등급 색으로 번쩍이고, 등급에 맞는 당첨음이 난다(세련되게 — 사용자
      // 요청). 소리는 구슬이 포켓에 내려앉는 소리(약 0.25초) 뒤에 이어지도록 조금 늦춘다.
      const tier = rouletteWinTier(target.entry) ?? "gem3";
      rouletteWheelWrapEl.style.setProperty("--win", ROULETTE_WIN_COLORS[tier]);
      rouletteWheelWrapEl.classList.add("won");
      setTimeout(() => rouletteWheelWrapEl.classList.remove("won"), 2200);
      setTimeout(() => playRouletteWin(ROULETTE_RARITY_SOUNDS[tier] ?? tier), quick ? 60 : 280);

      resolve();
    };
    rouletteWheelEl.addEventListener("transitionend", finish);
    spin3d?.then(finish); // 3D 휠이 다 돌았을 때 — 숨은 CSS 휠의 transitionend와 같은 순간이다
    setTimeout(finish, durationMs + 200); // transitionend가 안 뜨는 드문 경우를 위한 안전장치
  });
}

// 등급 룰렛 — 스킨 칸에서 멈춘 휠이 그 자리에서 등급표로 바뀌어 한 번 더 돈다(0. 설계/7. 경제 시스템.md).
// 스킨 칸에 멈춘 걸 볼 틈 → 바뀐 칸을 읽을 틈 → 스핀 순서고, 결과를 본 뒤에는 원래 휠로 돌아간다.
const rouletteWait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
let rouletteRoundTimer = null;

function setRouletteTable(table) {
  rouletteTable = table;
  rouletteWheelWrapEl.classList.toggle("skinRound", table !== ROULETTE);
  renderRouletteOdds();
  renderRouletteWheel();
  updateRouletteLabels(rouletteRotation, "0s");
}

export async function spinRouletteSkinRound(rarity) {
  const quick = rouletteQuickSpinToggleEl.checked;
  clearTimeout(rouletteRoundTimer);
  await rouletteWait(quick ? 450 : 1500);
  clearRouletteWin();
  setRouletteTable(ROULETTE_SKIN_RARITIES);
  await rouletteWait(quick ? 250 : 900);
  await spinRouletteWheel(ROULETTE_SKIN_RARITIES.findIndex((r) => r.rarity === rarity));
  rouletteRoundTimer = setTimeout(leaveRouletteSkinRound, quick ? 1800 : 3800);
}

// 다음 스핀을 눌러도 바로 돌아간다 — 원래 휠의 칸 각도로 멈춰야 하기 때문이다.
export function leaveRouletteSkinRound() {
  clearTimeout(rouletteRoundTimer);
  if (rouletteTable === ROULETTE) return;
  clearRouletteWinHighlight();
  setRouletteTable(ROULETTE);
}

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

// 어느 언어로 마지막에 불러왔는지 기억해 둔다 — 언어를 바꾸면 CHANGELOG.md/CHANGELOG.en.md
// 중 다른 파일을 다시 불러와야 하므로, 단순 bool 대신 "이미 이 언어로는 불러왔다"를
// 기억한다(사용자 확정 — 패치 노트도 전부 번역 대상. CHANGELOG.en.md는 릴리스마다
// CHANGELOG.md와 함께 쓴다, 2. 개발/2. 릴리스 절차.md 참고).
let patchNotesLoadedLang = null;
const patchNotesNavListEl = el("patchNotesNavList");
const patchNotesSearchEl = el("patchNotesSearch");

// 목록에서 버전을 누르면 그 버전을 펼치고 그 자리로 간다.
patchNotesNavListEl.addEventListener("click", (e) => {
  const btn = e.target.closest(".patchNavItem");
  if (!btn) return;
  e.stopPropagation();
  const entry = patchNotesBodyEl.querySelector(`.patchEntry[data-v="${CSS.escape(btn.dataset.v)}"]`);
  if (!entry) return;
  entry.open = true;
  patchNotesBodyEl.scrollTo({ top: entry.offsetTop - patchNotesBodyEl.offsetTop, behavior: "smooth" });
  markPatchNav(btn.dataset.v);
});

function markPatchNav(version) {
  for (const b of patchNotesNavListEl.children) b.classList.toggle("active", b.dataset.v === version);
}

// 읽는 자리를 따라 목록의 현재 버전을 밝힌다(스크롤마다 한 프레임에 한 번만).
let patchNavRaf = 0;
patchNotesBodyEl.addEventListener("scroll", () => {
  if (patchNavRaf) return;
  patchNavRaf = requestAnimationFrame(() => {
    patchNavRaf = 0;
    const top = patchNotesBodyEl.scrollTop + patchNotesBodyEl.offsetTop + 24;
    let current = null;
    for (const entry of patchNotesBodyEl.querySelectorAll(".patchEntry:not([hidden])")) {
      if (entry.offsetTop <= top) current = entry.dataset.v;
      else break;
    }
    if (current) markPatchNav(current);
  });
});

// 검색 — 낱말이 들어간 버전만 남기고 펼친다. 목록도 같이 거른다. 비우면 처음 모습으로.
patchNotesSearchEl.addEventListener("keydown", (e) => e.stopPropagation()); // 게임 조작으로 새지 않게
patchNotesSearchEl.addEventListener("input", () => {
  const q = patchNotesSearchEl.value.trim().toLowerCase();
  let shown = 0;
  const entries = [...patchNotesBodyEl.querySelectorAll(".patchEntry")];
  entries.forEach((entry, i) => {
    const hit = !q || entry.textContent.toLowerCase().includes(q);
    entry.hidden = !hit;
    if (hit) shown++;
    entry.open = q ? hit : i < PATCH_OPEN_RECENT;
  });
  for (const b of patchNotesNavListEl.children) {
    const entry = patchNotesBodyEl.querySelector(`.patchEntry[data-v="${CSS.escape(b.dataset.v)}"]`);
    b.hidden = Boolean(entry?.hidden);
  }
  const none = patchNotesBodyEl.querySelector(".patchNoMatch");
  if (none) none.hidden = shown > 0;
  patchNotesBodyEl.scrollTop = 0;
});

export function showPatchNotes() {
  patchNotesScreenEl.hidden = false;
  if (patchNotesLoadedLang !== getLanguage()) loadPatchNotes();
  renderBalancePatches();
}

// 패치 노트 / 밸런스 탭(사용자 요청 — "총 밸런스 패치내용은 패치노트 탭에서 밸런스라고 따로 안에 있음", 사용자 확정 — "밸런스 패치는
// 패치노트의 밸런스 항목에서만 볼 수 있게. 그리고 보라색으로"). 버전 목록에는 섞지 않는다. 밸런스는 CHANGELOG가 아니라
// 관리자 페이지에서 적용한 무기 값 변경(전 → 후)이다 — 서버에서 받아 둔 기록(src/balance.js의 balanceState)을 그린다.
const patchNotesNavEl = el("patchNotesNav");
const patchBalanceBodyEl = el("patchBalanceBody");
const patchTabEls = [...document.querySelectorAll(".patchTab")];
for (const tab of patchTabEls) {
  tab.addEventListener("click", (e) => {
    e.stopPropagation();
    setPatchTab(tab.dataset.tab);
  });
}
function setPatchTab(tab) {
  for (const b of patchTabEls) {
    b.classList.toggle("active", b.dataset.tab === tab);
    b.setAttribute("aria-selected", String(b.dataset.tab === tab));
  }
  patchNotesNavEl.classList.toggle("balanceMode", tab === "balance");
  patchNotesBodyEl.hidden = tab === "balance";
  patchBalanceBodyEl.hidden = tab !== "balance";
  renderBalancePatches();
}

// 밸런스 탭 본문 — 패치마다(최신이 위) 무기별로 묶어 "칸 이름 · 전 → 후 · 화살표", 무기 이름 옆에 그 패치의 버프/너프/조정.
// 정식 출시 전 무기(config.js의 adminOnly)의 변경은 관리자에게만 보인다 — 다른 사람에게는 그 무기가 아직 없다.
function renderBalancePatches() {
  if (!patchBalanceBodyEl || patchBalanceBodyEl.hidden) return;
  const lang = getLanguage();
  const patches = visibleBalancePatches();
  if (!patches.length) {
    patchBalanceBodyEl.innerHTML = `<p class="balEmpty">${escapeHtml(t("balanceEmpty"))}</p>`;
    return;
  }
  patchBalanceBodyEl.innerHTML = patches.map((patch) => {
    // 머리 — 보라 꼬리표(밸런스 패치 #N) · 날짜 · 무기 수를 버프/너프/조정별로.
    const counts = { buff: 0, nerf: 0, adjust: 0 };
    const byWeapon = new Map();
    for (const c of patch.changes) {
      if (!byWeapon.has(c.weapon)) byWeapon.set(c.weapon, []);
      byWeapon.get(c.weapon).push(c);
    }
    for (const changes of byWeapon.values()) counts[verdictOf(changes)]++;
    const countHtml = ["buff", "nerf", "adjust"].filter((k) => counts[k]).map((k) =>
      `<span class="balCount ${VERDICT_CLASS[k]}">${escapeHtml(t(VERDICT_LABEL[k]))} ${counts[k]}</span>`).join("");
    return `<section class="balPatch"><div class="balPatchHead">` +
      `<span class="balPatchTitle">${escapeHtml(t("balancePatchLabel", patch.id))}</span><span class="balPatchDate">${balanceWhen(patch.at)}</span>` +
      `<span class="balCounts">${countHtml}</span></div>` +
      `<div class="balPatchBody">${patch.note ? `<p class="balPatchNote">${escapeHtml(patch.note)}</p>` : ""}${balanceWeaponsHtml(patch, lang)}</div></section>`;
  }).join("");
}

// 이 사람에게 보여 줄 밸런스 패치 — 정식 출시 전 무기(adminOnly)의 변경은 관리자에게만. 칸이 하나도 안 남은 패치는 뺀다.
function visibleBalancePatches() {
  return balanceState.patches
    .map((p) => ({ ...p, changes: p.changes.filter((c) => WEAPONS[c.weapon] && (viewerIsAdmin || !WEAPONS[c.weapon].adminOnly)) }))
    .filter((p) => p.changes.length);
}

function balanceWhen(at) {
  const pad = (n) => String(n).padStart(2, "0");
  const d = new Date(at);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

// 패치 하나의 본문 — 무기별로 묶어 무기 이름 옆에 버프/너프/조정, 그 아래 "칸 이름 · 전 → 후 · 화살표". 차례는 **버프 → 너프 →
// 조정**이다(사용자 확정 — "이제부터 패치노트 밸런스는 버프, 너프, 조정 순서대로 배열되게") — 무기도, 한 무기 안의 칸(▲ → ▼ → −)도.
// 같은 판정끼리는 바뀐 차례 그대로다.
const VERDICT_RANK = { buff: 0, nerf: 1, adjust: 2 };
const dirRank = (c) => { const d = changeDirection(c); return d > 0 ? 0 : d < 0 ? 1 : 2; };
function balanceWeaponsHtml(patch, lang) {
  const byWeapon = new Map();
  for (const c of patch.changes) {
    if (!byWeapon.has(c.weapon)) byWeapon.set(c.weapon, []);
    byWeapon.get(c.weapon).push(c);
  }
  const groups = [...byWeapon]
    .map(([weaponId, changes]) => [weaponId, [...changes].sort((a, b) => dirRank(a) - dirRank(b))])
    .sort((a, b) => VERDICT_RANK[verdictOf(a[1])] - VERDICT_RANK[verdictOf(b[1])]);
  return groups.map(([weaponId, changes]) => {
      const verdict = verdictOf(changes);
      const rows = changes.map((c) => {
        const info = statInfo(c.path, lang);
        const d = changeDirection(c);
        const kind = d > 0 ? "buff" : d < 0 ? "nerf" : "adjust";
        return `<li class="balRow ${VERDICT_CLASS[kind]}"><span class="balStat">${escapeHtml(info.name)}</span>` +
          `<span class="balFrom">${escapeHtml(formatStatValue(c.before, info.unit, lang))}</span><span class="balArrowTo">→</span>` +
          `<span class="balTo">${escapeHtml(formatStatValue(c.after, info.unit, lang))}</span>${balanceIconSvg(kind)}</li>`;
      }).join("");
      return `<div class="balWeapon"><div class="balWeaponHead"><span class="balWeaponName">${escapeHtml(translateWeaponName(weaponId))}</span>` +
        `<span class="balVerdict ${VERDICT_CLASS[verdict]}">${balanceIconSvg(verdict)}${escapeHtml(t(VERDICT_LABEL[verdict]))}</span></div>` +
        `<ul class="balRows">${rows}</ul></div>`;
  }).join("");
}


async function loadPatchNotes() {
  const lang = getLanguage();
  patchNotesBodyEl.textContent = t("loading");
  try {
    // 러시아어/일본어/힌디어는 전용 CHANGELOG 번역본이 없어(전체 역사를 새로 번역해야 해서
    // 범위 밖) 영문판으로 대체한다 — 한국어만 한글 원본을 쓴다.
    const file = lang === "ko" ? "./CHANGELOG.md" : "./CHANGELOG.en.md";
    const res = await fetch(file, { cache: "no-store" });
    if (!res.ok) throw new Error(`status ${res.status}`);
    const markdown = await res.text();
    const { body, nav } = renderChangelog(markdown);
    patchNotesBodyEl.innerHTML = body;
    patchNotesNavListEl.innerHTML = nav;
    patchNotesSearchEl.value = "";
    patchNotesBodyEl.scrollTop = 0;
    patchNotesLoadedLang = lang;
  } catch {
    patchNotesBodyEl.textContent = t("patchNotesLoadFailed");
  }
}

// ── 규칙(사용자 확정 — "게임 내에서", "로그인/시작 화면에서부터 볼 수 있게") ──────────
// 패치 노트와 달리 파일을 불러오지 않는다 — 내용이 계속 쌓이는 역사 기록이 아니라 고정된
// 약관이라, language.js가 들고 있는 번역된 HTML 문자열(rulesBody)을 열 때마다 그대로
// 집어넣는다. 시작 메뉴(#rulesButton)와 로그인 화면(#authRulesLink) 둘 다 같은
// 화면을 연다 — 규칙은 프로필/로그인과 무관한 정적 텍스트라 로그인 전에도 그대로
// 보여줄 수 있다.
export function onRulesButtonClick(callback) {
  const handler = (e) => {
    e.stopPropagation();
    e.preventDefault(); // authRulesLink는 href="#"가 붙은 <a>라 기본 동작(스크롤 점프)을 막는다
    callback();
  };
  rulesButtonEl.addEventListener("click", handler);
  authRulesLinkEl.addEventListener("click", handler);
}

export function onRulesClose(callback) {
  rulesCloseButtonEl.addEventListener("click", (e) => {
    e.stopPropagation();
    callback();
  });
}

export function showRules() {
  rulesBodyEl.innerHTML = t("rulesBody");
  rulesScreenEl.hidden = false;
}

export function hideRules() {
  rulesScreenEl.hidden = true;
}

// ── 프로필(사용자 요청 — "프로필이라는 걸 만들어서 거기에는 최대랭크 및 현재 랭크,
// 레벨, 총 킬 수, 1판에 최대 킬수, 죽은 횟수가 뜨게") ────────────────────────────────
// 규칙 화면과 달리 매번 최신 프로필 값을 반영해야 해서, 열 때마다(showProfileScreen)
// profile을 받아 그 자리에서 다시 그린다 — 캐시하지 않는다.
export function onProfileButtonClick(callback) {
  profileButtonEl.addEventListener("click", (e) => {
    e.stopPropagation();
    callback();
  });
}

export function onProfileClose(callback) {
  profileCloseButtonEl.addEventListener("click", (e) => {
    e.stopPropagation();
    callback();
  });
}

// 랭크 색 다이아몬드가 붙은 등급 칩 — 프로필 화면과 리더보드의 랭크전 탭이 함께 쓴다.
// 색은 3D 배지·랭크전 패널과 같은 RANK_COLORS에서 나오므로 화면끼리 어긋나지 않는다.
// 칩 앞에는 그 랭크의 작은 엠블럼(방패·왕관·보석만 그린 mini 판)을 붙인다(사용자 요청 —
// "랭크 티어들도 디자인을 훨씬 더 세련되게") — 예전엔 랭크색 마름모 하나라 색으로만 등급을
// 구분했다. 리더보드 목록은 500줄까지 가므로 줄마다 SVG 전체(10KB 남짓)를 넣지 않는다 —
// 랭크마다 한 번만 그려 문서에 <symbol>로 심어 두고, 칩은 <use>로 가리키기만 한다(한 줄에
// 100바이트 남짓). 사다리 칩도 같은 그림을 쓴다.
let rankSpriteReady = false;
function ensureRankSprite() {
  if (rankSpriteReady || !document.body?.appendChild) return;
  rankSpriteReady = true;
  // display:none이면 안 된다 — 숨긴 SVG 안의 그라디언트·필터를 <use>가 가져다 쓰지 못한다.
  // 크기 0인 상자에 넣어 자리만 차지하지 않게 한다.
  const holder = document.createElement("div");
  holder.setAttribute("aria-hidden", "true");
  holder.style.cssText = "position:absolute;width:0;height:0;overflow:hidden;pointer-events:none";
  holder.innerHTML = `<svg width="0" height="0" focusable="false">` +
    RANK_ORDER.map((rank, i) => rankEmblemSymbol(rank, `rankMini${i}`)).join("") + `</svg>`;
  document.body.appendChild(holder);
}

function rankMiniEmblemHtml(rank, size) {
  ensureRankSprite();
  const i = Math.max(0, RANK_ORDER.indexOf(rank));
  // 바깥 SVG엔 viewBox를 두지 않는다 — 두면 <use>가 그 좌표계의 (0,0)부터 그려 그림이
  // 오른쪽 아래로 밀린다. <use>가 SVG 전체를 채우면 <symbol>이 제 viewBox를 거기 맞춘다.
  return `<svg class="rankEmblem" width="${size}" height="${size}" aria-hidden="true" focusable="false">` +
    `<use href="#rankMini${i}" width="100%" height="100%"/></svg>`;
}

// 역대 최고 랭크 — 점수로만 기록되므로(최고 점수의 등수는 남지 않는다) 엘리트가 되지 못한다. 하지만 **지금** 엘리트라면
// 역대 최고도 최소 엘리트다(최고 점수 ≥ 지금 점수 ≥ 5000) — 최고 점수가 프로 구간이면 같은 숫자의 엘리트로 보여준다.
function peakRankFor(peak, current) {
  return current?.elite && peak.rank === "프로" ? { ...peak, rank: ELITE.rank, label: `${ELITE.rank} ${peak.division}` } : peak;
}

// 엘리트 칩은 글자가 진주빛 오로라로 흐른다(.rankChip.elite — 랭크전 창의 엘리트와 같은 색). 리더보드 · 클럽 · 프로필이 함께 쓴다.
function rankChipHtml(rank, label) {
  const color = RANK_COLORS[rank] ?? RANK_COLORS.브론즈;
  return `<span class="rankChip${rank === ELITE.rank ? " elite" : ""}" style="--chip: ${color}">${rankMiniEmblemHtml(rank, 20)}<span class="rankChipName">${label}</span></span>`;
}

// 보여주는 값은 예전과 같다(최대/현재 랭크·레벨·총 킬·1판 최대 킬·사망) — 배치만 다시
// 짰다(사용자 요청 — "프로필도 세련되게 꾸며줘"). 랭크 값은 칩으로, 숫자는 큰 글자 카드로,
// 레벨은 머리글자 원판 옆과 경험치 막대로 옮겼다.
export function showProfileScreen(profile) {
  // 엘리트는 등수가 있어야 알 수 있다 — 지금 엘리트면 현재 · 최대 랭크 칸도 엘리트로 보여준다(랭크전 패널과 같게).
  const display = getDisplayRankProgress(profile.rankPoints, myRankPosition);
  const current = display.elite ? display : profile.rankProgress;
  const maxRankInfo = peakRankFor(profile.maxRankInfo, current);

  // 패널 톤(머리글자 원판 테·경험치 막대)을 지금 랭크 색으로 맞춘다 — 랭크전 패널과 같은 방식.
  const rankColor = RANK_COLORS[current.rank] ?? RANK_COLORS.브론즈;
  profilePanelEl.style.setProperty("--rank-color", rankColor);
  profilePanelEl.style.setProperty("--rank-color-light", lightenHex(rankColor, 0.45));

  const name = authUsername ?? "";
  setNameText(profileIdentityNameEl, name); // 클럽 태그가 있으면 "태그/ 이름"(src/clubTag.js)
  // 머리글자 — 한글·영문 모두 첫 글자 하나를 쓴다. 닉네임을 아직 모르면 비워 둔다.
  profileAvatarEl.textContent = name ? [...name][0].toUpperCase() : "";
  // 단 테두리 — 아바타 둘레의 랭크 색 고리 자리에 두른다(.pfAvatarWrap.framed).
  trackFrame(profileAvatarEl.parentElement, name);

  // 랭크는 글자 칩 대신 엠블럼 그림 + 등급 이름으로 보여준다(사용자 요청). 그림은
  // 랭크전 패널의 3D 배지와 같은 방패 윤곽을 쓰는 SVG다(src/rankEmblem.js). id 접두사를
  // 서로 다르게 주는 게 중요하다 — SVG 그라디언트 id는 문서 안에서 유일해야 해서, 같으면
  // 두 엠블럼 중 하나가 다른 쪽 색을 그대로 가져다 쓴다.
  profileMaxRankEmblemEl.innerHTML = rankEmblemSvg(maxRankInfo.rank, maxRankInfo.division, { size: 64, id: "pmax" });
  profileCurrentRankEmblemEl.innerHTML = rankEmblemSvg(current.rank, current.division, { size: 64, id: "pcur" });
  profileStatMaxRankValueEl.textContent = translateRankLabel(maxRankInfo.rank, maxRankInfo.division);
  profileStatMaxRankValueEl.style.setProperty("--chip", RANK_COLORS[maxRankInfo.rank] ?? RANK_COLORS.브론즈);
  profileStatCurrentRankValueEl.textContent = translateRankLabel(current.rank, current.division);
  profileStatCurrentRankValueEl.style.setProperty("--chip", rankColor);
  // 점수(사용자 요청 — "최대 랭크에 최대 점수까지 넣고, 현재 점수까지"). 최대 랭크 칸은 역대
  // 최고 점수, 현재 랭크 칸은 지금 점수 + 다음 단계까지의 막대와 남은 점수. 프로(마지막
  // 단계)는 다음 단계가 없어 막대를 꽉 채우고 "최고 단계"라고 적는다.
  profileStatMaxRankRpEl.textContent = `${maxRankInfo.rp.toLocaleString()} RP`;
  profileStatCurrentRankRpEl.textContent = `${current.current.toLocaleString()} RP`;
  profileStatMaxRankRpEl.style.setProperty("--chip", RANK_COLORS[maxRankInfo.rank] ?? RANK_COLORS.브론즈);
  profileStatCurrentRankRpEl.style.setProperty("--chip", rankColor);
  profileStatCurrentRankFillEl.style.width = `${Math.max(0, Math.min(100, current.percent)).toFixed(1)}%`;
  profileStatCurrentRankNextEl.textContent = current.needed == null
    ? t("profileRankMaxTier")
    : t("profileRankToNext", (current.needed - current.current).toLocaleString());
  // 레벨 칩 + 다음 레벨까지(0. 설계/3. 레벨 시스템.md "레벨 표시") — 칩은 작은 배지 + "Lv.숫자", 막대 양 끝은 지금 · 다음 레벨 배지.
  setLevelTier(profileStatLevelValueEl, profile.level);
  profileStatLevelValueEl.innerHTML = `${levelBadgeHtml(profile.level, 20)}Lv.${formatLevelFull(profile.level)}`;
  setLevelTier(profileExpBlockEl, profile.level);
  profileExpFromEl.innerHTML = levelBadgeHtml(profile.level, 40);
  profileExpToEl.innerHTML = levelBadgeHtml(profile.level + 1, 32);

  const need = profile.expToNext;
  profileStatExpFillEl.style.width = `${expPercent(profile.exp, need)}%`;
  profileStatExpTextEl.innerHTML = expTextHtml(profile.exp, need);

  profileStatTotalKillsValueEl.dataset.count = profile.totalKills;
  profileStatMaxKillsValueEl.dataset.count = profile.maxKillsInMatch;
  profileStatDeathsValueEl.dataset.count = profile.deaths;
  el("profileStatKdValue").dataset.count = profileKd(profile);
  el("profileStatKdValue").dataset.dec = "2";
  // 연승 — 지금 연승이 2 이상일 때만(사용자 요청 — "2연승부터 표시"). 역대 최고가 지금보다 크면 옆에 작게 적는다.
  const streak = profile.winStreak ?? 0;
  const best = profile.bestWinStreak ?? 0;
  const showFrom = LEVEL.winStreakShowFrom;
  profileStreakEl.hidden = streak < showFrom;
  profileStreakEl.innerHTML = streak >= showFrom ? `${STREAK_FLAME_SVG}<span>${escapeHtml(t("profileStreak", bigNum(streak, 1e5)))}</span>` : "";
  profileStreakEl.title = streak >= showFrom ? t("profileStreak", streak.toLocaleString()) : "";
  profileStreakEl.classList.toggle("hot", streak >= 5);
  // 최고 연승은 아래 카드가 늘 보여 준다(사용자 요청 — "최대 연승도 표시되고") — 이름 아래 작은 글자는 겹치므로 숨긴다.
  profileStreakBestEl.hidden = true;
  el("profileStatBestStreakValue").innerHTML = `${STREAK_FLAME_SVG}<b title="${escapeHtml(best.toLocaleString())}">${escapeHtml(t("profileStreak", bigNum(best, 1e6)))}</b>`;
  el("profileStatBestStreakValue").classList.toggle("hot", best >= 5);
  el("profileStatStreakNow").textContent = t("profileStreakNow", bigNum(streak, 1e6));
  renderProfileClub(); // 내 클럽 · 등급(0. 설계/17. 클럽.md "프로필과 전적")
  renderProfileAchievements(profile); // 칭호 단추 · 업적 칸(0. 설계/21. 업적과 칭호.md)

  // ── 프로필 v2(사용자 요청 — "프로필에 훨씬 더 정보가 더 많고, 더 키워주고, 더 화려하게") ──
  // 히어로의 큰 현재 랭크 엠블럼 · 아바타의 레벨 배지 · 하이라이트 · 컬렉션 · 계정. 전적과 순위는 서버에서 받아(main.js) 따로 채운다.
  profileLast = profile;
  profileExtras = { history: null, leaderboard: null }; // null = 받는 중
  el("profileHeroRankEmblem").innerHTML = rankEmblemSvg(current.rank, current.division, { size: 168, id: "phero" });
  el("profileHeroRankName").textContent = translateRankLabel(current.rank, current.division);
  el("profileHeroRankRp").textContent = `${current.current.toLocaleString()} RP`;
  el("profileHeroLevelBadge").innerHTML = levelBadgeHtml(profile.level, 44);
  setLevelTier(profilePanelEl, profile.level);
  el("profileSeasonRanked").textContent = t("profileSeasonRanked", (profile.rankMatchesPlayed ?? 0).toLocaleString());
  renderProfileHighlights(profile);
  renderProfileCollection(profile);
  renderProfileAccount(profile);
  renderProfileExtras(profile);
  renderProfileDeco(profile);
  profileScreenEl.hidden = false;
  profilePanelEl.scrollTop = 0;
  restartClass(profilePanelEl, "pfIn");
  profileCountUp(profilePanelEl);
}

// ── 프로필 v2 — 전적 · 순위(서버) · 하이라이트 · 컬렉션 · 계정 ─────────────────────────────────────────────
// 전적은 GET /api/matches의 요약(3. 서버/matches.py의 _summary), 순위는 GET /api/leaderboard의 내 등수다. 프로필을 열 때 main.js가
// 받아 setProfileExtras로 넘기고, 받기 전에는 "불러오는 중", 못 받으면 "—"로 둔다(false).
let profileLast = null;
let profileExtras = { history: null, leaderboard: null };

export function setProfileExtras(extras) {
  profileExtras = { ...profileExtras, ...extras };
  if (profileScreenEl.hidden || !profileLast) return;
  // 받은 쪽만 다시 그린다 — 전적이 먼저 와서 세고 있는 숫자가 순위가 올 때 처음부터 다시 세지 않게.
  renderProfileExtras(profileLast, "history" in extras, "leaderboard" in extras);
  profileCountUp(profilePanelEl, true);
}

const PF_RARITIES = ["rare", "superRare", "heroic", "divine", "legendary", "ultimate"];
const PF_RARITY_COLORS = { rare: "#63d98b", superRare: "#5aa9ff", heroic: "#b583ff", divine: "#ffd166", legendary: "#ff5f57", ultimate: "#eadcff" };
// 하이라이트 · 순위 칸의 작은 그림(24칸 한 줄 path).
const PF_ICONS = {
  kills: "M12 2v4M12 18v4M2 12h4M18 12h4M12 7a5 5 0 1 0 0 10a5 5 0 1 0 0-10zM12 11a1 1 0 1 0 0 2a1 1 0 1 0 0-2z",
  kd: "M4 20L20 4M6 4h4v4H6zM14 16h4v4h-4z",
  win: "M7 4h10v5a5 5 0 0 1-10 0zM7 6H4v2a3 3 0 0 0 3 3M17 6h3v2a3 3 0 0 1-3 3M12 14v4M8 20h8",
  matches: "M5 3l7 7M19 3l-7 7M3 19l6-6M21 19l-6-6M9 13l-3 3M15 13l3 3",
  best: "M12 2l2.6 6.4L21 9l-5 4.5L17.5 21L12 17.3L6.5 21L8 13.5L3 9l6.4-.6z",
  level: "M12 3l8 5v8l-8 5l-8-5V8z",
  rank: "M12 2l8 4v6c0 5-3.5 8.5-8 10c-4.5-1.5-8-5-8-10V6z",
  streak: "M12 2c1 4 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3.5 2-4.5c0 2 1 3 2 3c0-3-1-5 1-8.5z",
};
const pfIcon = (name) => `<svg class="pfIcon" viewBox="0 0 24 24" aria-hidden="true"><path d="${PF_ICONS[name]}"/></svg>`;
const profileKd = (profile) => Math.round((profile.totalKills / Math.max(1, profile.deaths)) * 100) / 100;
const pfSummary = () => (profileExtras.history ? profileExtras.history.summary : null);

// 숫자가 0에서 올라가며 센다(data-count · data-dec · data-suffix). onlyNew면 아직 안 센 칸만.
function profileCountUp(root, onlyNew = false) {
  const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  for (const node of root.querySelectorAll("[data-count]")) {
    if (onlyNew && node.dataset.counted) continue;
    node.dataset.counted = "1";
    const to = Number(node.dataset.count);
    const dec = Number(node.dataset.dec || 0);
    const suffix = node.dataset.suffix || "";
    const fmt = (v) => (dec ? v.toFixed(dec) : Math.round(v).toLocaleString()) + suffix;
    if (reduced || !Number.isFinite(to) || to === 0) {
      node.textContent = fmt(Number.isFinite(to) ? to : 0);
      continue;
    }
    const t0 = performance.now();
    const dur = 900 + Math.min(700, Math.log10(Math.abs(to) + 1) * 160);
    const step = (now) => {
      const k = Math.min(1, (now - t0) / dur);
      node.textContent = fmt(to * (1 - Math.pow(1 - k, 3)));
      if (k < 1 && node.isConnected) requestAnimationFrame(step);
    };
    node.textContent = fmt(0);
    requestAnimationFrame(step);
  }
}

// 숫자 칸 하나 — 받는 중이면 "…", 못 받았으면 "—".
function pfNum(value, { dec = 0, suffix = "" } = {}) {
  if (value === null) return `<span class="pfWait">…</span>`;
  if (value === false || value === undefined || !Number.isFinite(value)) return "—";
  return `<span data-count="${value}" data-dec="${dec}" data-suffix="${escapeHtml(suffix)}">0</span>`;
}

// 하이라이트 — 큰 숫자 여섯. 승률 · 매치 칸은 전적이 오면 그 칸만 채운다(이미 세고 있는 다른 칸이 처음부터 다시 세지 않게).
function renderProfileHighlights(profile) {
  const tiles = [
    ["kills", t("profileStatTotalKills"), pfNum(profile.totalKills), ""],
    ["kd", "K/D", pfNum(profileKd(profile), { dec: 2 }), ""],
    ["win", t("profileWinRate"), pfNum(null), "pfHiWin"],
    ["matches", t("profileMatchesLabel"), pfNum(null), "pfHiMatches"],
    ["streak", t("profileStatBestStreak"), pfNum(profile.bestWinStreak ?? 0), ""],
    ["best", t("profileStatMaxKills"), pfNum(profile.maxKillsInMatch), ""],
  ];
  el("profileHighlights").innerHTML = tiles.map(([icon, label, value, id], i) =>
    `<div class="pfHi i-${icon}" style="--d:${i * 70}ms">${pfIcon(icon)}<b class="pfHiValue"${id ? ` id="${id}"` : ""}>${value}</b><span class="pfHiLabel">${escapeHtml(label)}</span></div>`).join("");
}

function renderProfileExtras(profile, history = true, leaderboard = true) {
  if (leaderboard) renderProfileStanding(profileExtras.leaderboard);
  if (!history) return;
  const sum = pfSummary();
  const loading = profileExtras.history === null;
  const failed = profileExtras.history === false;
  const want = (v) => (loading ? null : failed || !sum ? false : v);
  el("pfHiWin").innerHTML = pfNum(want(sum?.winRate ?? false), { suffix: "%" });
  el("pfHiMatches").innerHTML = pfNum(want(sum?.total));
  // 판당 평균 킬 — 전적에 남은 판의 처치 합 ÷ 판 수.
  const avg = el("profileStatAvgKillsValue");
  const avgVal = want(sum && sum.total ? Math.round((sum.kills / sum.total) * 10) / 10 : false);
  avg.innerHTML = pfNum(avgVal, { dec: 1 });
  renderProfileRecord(sum, loading, failed);
  renderProfileBadges(profile, sum);
}

// 전적 — 승률 도넛(승 초록 · 패 빨강 · 무 회색) + 승 · 패 · 무 + 랭크전 승패 + 최근 10판 + 지금 연승/연패.
function renderProfileRecord(sum, loading, failed) {
  const box = el("profileRecord");
  if (loading) {
    box.innerHTML = `<p class="pfEmpty">${escapeHtml(t("profileLoading"))}</p>`;
    return;
  }
  if (failed || !sum || !sum.total) {
    box.innerHTML = `<p class="pfEmpty">${escapeHtml(t("profileNoMatches"))}</p>`;
    return;
  }
  const { wins, losses, draws, total } = sum;
  const R = 54;
  const C = 2 * Math.PI * R;
  let off = 0;
  const arc = (n, cls) => {
    if (!n) return "";
    const len = (n / total) * C;
    const html = `<circle class="pfArc ${cls}" cx="64" cy="64" r="${R}" stroke-dasharray="${len.toFixed(2)} ${C.toFixed(2)}" stroke-dashoffset="${(-off).toFixed(2)}"/>`;
    off += len;
    return html;
  };
  const donut =
    `<svg class="pfDonut" viewBox="0 0 128 128" aria-hidden="true"><circle class="pfArcBg" cx="64" cy="64" r="${R}"/>` +
    arc(wins, "w") + arc(losses, "l") + arc(draws, "d") + `</svg>`;
  const rate = sum.winRate ?? 0;
  const mark = { win: t("profileFormW"), loss: t("profileFormL"), draw: t("profileFormD") };
  const form = [...(sum.form ?? [])].reverse(); // 왼쪽이 오래된 판, 오른쪽 끝이 가장 최근
  const formHtml = form.map((o, i) =>
    `<i class="pfForm ${o}${i === form.length - 1 ? " last" : ""}" style="--d:${i * 50}ms">${escapeHtml(mark[o] ?? "?")}</i>`).join("");
  const streak = sum.streak;
  const streakHtml = streak && streak.count >= 2
    ? `<span class="pfRecStreak ${streak.kind}">${escapeHtml(t(streak.kind === "win" ? "profileRecWinStreak" : "profileRecLossStreak", streak.count))}</span>`
    : "";
  box.innerHTML =
    `<div class="pfDonutWrap">${donut}<div class="pfDonutCenter"><b>${pfNum(rate, { suffix: "%" })}</b><span>${escapeHtml(t("profileWinRate"))}</span></div></div>` +
    `<div class="pfRecText">` +
      `<p class="pfWld"><b class="w">${pfNum(wins)}</b><small>${escapeHtml(t("profileFormW"))}</small> <b class="l">${pfNum(losses)}</b><small>${escapeHtml(t("profileFormL"))}</small> <b class="d">${pfNum(draws)}</b><small>${escapeHtml(t("profileFormD"))}</small></p>` +
      `<p class="pfRecLine">${escapeHtml(t("profileMatchesCount", total.toLocaleString()))} · ${escapeHtml(t("profileRankedWL", sum.pvp?.wins ?? 0, sum.pvp?.losses ?? 0))}</p>` +
      `${streakHtml}` +
      `<span class="pfRecLabel">${escapeHtml(t("profileRecentForm"))}</span>` +
      `<div class="pfFormRow">${formHtml}</div>` +
    `</div>`;
}

// 리더보드 순위 — 레벨 · 랭크 · 킬(전체) · 최고 연승. 1 ~ 3위는 금 · 은 · 동으로 빛난다.
function renderProfileStanding(lb) {
  const box = el("profileStanding");
  if (lb === null) {
    box.innerHTML = `<p class="pfEmpty">${escapeHtml(t("profileLoading"))}</p>`;
    return;
  }
  const rows = [
    ["level", t("profileLbLevel"), lb ? lb.myLevelRank : null],
    ["rank", t("profileLbRank"), lb ? lb.myRankRank : null],
    ["kills", t("profileLbKills"), lb ? lb.myKillsRank?.all : null],
    ["streak", t("profileLbStreak"), lb ? lb.myStreakBestRank : null],
  ];
  const total = lb?.totalPlayers ?? 0;
  box.innerHTML = rows.map(([icon, label, pos], i) => {
    const has = typeof pos === "number" && pos > 0;
    const medal = has && pos <= 3 ? ` m${pos}` : "";
    return `<div class="pfLb${medal}" style="--d:${i * 70}ms">${pfIcon(icon)}<span class="pfLbLabel">${escapeHtml(label)}</span>` +
      (has
        ? `<b class="pfLbPos">#${pfNum(pos)}</b><span class="pfLbOf">${escapeHtml(t("profileLbOf", total.toLocaleString()))}</span>`
        : `<b class="pfLbPos none">${escapeHtml(lb === false ? "—" : t("profileLbOut"))}</b>`) +
      `</div>`;
  }).join("");
}

// 칭호 배지 — 개발자 · 패스 · 이번 시즌 랭크전 · 전적의 지금 연승.
function renderProfileBadges(profile, sum) {
  const badges = [];
  if (profile.isAdmin) badges.push(`<span class="pfBadge dev">${escapeHtml(t("profileBadgeDev"))}</span>`);
  if (profile.membershipTier) badges.push(`<span class="pfBadge member" data-member-tier="${profile.membershipTier}"><i class="memberIcon" data-tier="${profile.membershipTier}"></i>${profile.membershipTier === "pro" ? "PRO" : "PREMIUM"}</span>`);
  if (profile.passUltimate) badges.push(`<span class="pfBadge ultimate">ULTIMATE PASS</span>`);
  else if (profile.passRoyal) badges.push(`<span class="pfBadge royal">ROYAL PASS</span>`);
  if ((profile.rankMatchesPlayed ?? 0) > 0) badges.push(`<span class="pfBadge season">${escapeHtml(t("profileSeasonRanked", profile.rankMatchesPlayed.toLocaleString()))}</span>`);
  if ((profile.level ?? 0) >= 100) badges.push(`<span class="pfBadge veteran">${escapeHtml(t("profileBadgeVeteran"))}</span>`);
  if (sum?.winRate != null && sum.total >= 10 && sum.winRate >= 60) badges.push(`<span class="pfBadge ace">${escapeHtml(t("profileBadgeAce"))}</span>`);
  el("profileBadges").innerHTML = badges.join("");
}

// 컬렉션 — 무기 · 스킨(등급마다 색 칸) · 꾸미기. 스킨 막대는 등급마다 전체 수만큼 칸을 나누고, 칸 안을 가진 만큼 채운다.
function renderProfileCollection(profile) {
  const weaponIds = Object.keys(WEAPONS).filter((id) => !WEAPONS[id].adminOnly || profile.isAdmin);
  const ownedWeapons = weaponIds.filter((id) => profile.isUnlocked(id)).length;
  const byRarity = PF_RARITIES.map((r) => {
    const list = SKINS.filter((sk) => sk.rarity === r);
    return { r, total: list.length, owned: list.filter((sk) => profile.isSkinOwned(sk.id)).length };
  }).filter((x) => x.total > 0);
  const skinTotal = byRarity.reduce((a, x) => a + x.total, 0);
  const skinOwned = byRarity.reduce((a, x) => a + x.owned, 0);
  const cosOwned = COSMETICS.filter((c) => profile.isCosmeticOwned(c.id)).length;
  const bar = (owned, total, color) =>
    `<span class="pfBar"><i style="width:${total ? ((owned / total) * 100).toFixed(1) : 0}%;--c:${color}"></i></span>`;
  const row = (label, owned, total, color, extra = "") =>
    `<div class="pfCol"><div class="pfColHead"><span>${escapeHtml(label)}</span><b>${pfNum(owned)}<small> / ${total.toLocaleString()}</small></b></div>${extra || bar(owned, total, color)}</div>`;
  const skinBar = `<span class="pfSkinBar">${byRarity.map((x) =>
    `<span class="pfSkinSeg" style="flex:${x.total};--c:${PF_RARITY_COLORS[x.r]}"><i style="width:${((x.owned / x.total) * 100).toFixed(1)}%"></i></span>`).join("")}</span>` +
    `<div class="pfRarityRow">${byRarity.map((x) =>
      `<span class="pfRarity" style="--c:${PF_RARITY_COLORS[x.r]}"><i></i>${escapeHtml(translateRarity(x.r))} <b>${x.owned}/${x.total}</b></span>`).join("")}</div>`;
  el("profileCollection").innerHTML =
    row(t("profileWeapons"), ownedWeapons, weaponIds.length, "#7cc8ff") +
    row(t("profileSkins"), skinOwned, skinTotal, "#ffd166", skinBar) +
    row(t("profileCosmetics"), cosOwned, COSMETICS.length, "#ff8fd1");
}

// 계정 — 신뢰도 막대 · 패스 레벨 · 재화.
function renderProfileAccount(profile) {
  const trust = Math.max(0, profile.trust ?? 0);
  const max = profile.trustMax ?? 100;
  const tone = trust >= 80 ? "good" : trust > 50 ? "mid" : "bad";
  const passTag = profile.passUltimate ? `<em class="ultimate">ULTIMATE</em>` : profile.passRoyal ? `<em class="royal">ROYAL</em>` : "";
  el("profileAccount").innerHTML =
    `<div class="pfAcc"><span>${escapeHtml(t("profileTrust"))}</span><b class="${tone}">${pfNum(trust)}<small> / ${max}</small></b>` +
      `<span class="pfBar"><i class="${tone}" style="width:${Math.min(100, (trust / max) * 100).toFixed(1)}%"></i></span></div>` +
    `<div class="pfAcc"><span>${escapeHtml(t("profilePass"))}</span><b>Lv.${pfNum(profile.passLevel ?? 0)} ${passTag}</b></div>` +
    `<div class="pfWallet">` +
      `<span title="${escapeHtml(t("profileWalletGems"))}">${gemPriceHtml(profile.gems)}</span>` +
      `<span title="${escapeHtml(t("profileWalletCoins"))}">${coinAmountHtml(profile.coins)}</span>` +
      `<span title="${escapeHtml(t("profileWalletRubies"))}">${rubyAmountHtml(profile.rubies)}</span>` +
      `<span title="${escapeHtml(t("profileWalletDraws"))}">${symbolShapeHtml("drawSym", "currencyIcon drawIcon")}${profile.draws}</span>` +
      `<span title="${escapeHtml(t("profileWalletShards"))}">${symbolShapeHtml("eaShardSym", "currencyIcon pfShardIcon")}${fmtEaShards(profile.skinShards)}</span>` +
    `</div>`;
}

// ── 멤버십(0. 설계/26. 멤버십.md) ─────────────────────────────────────────────────────────────
// 위 막대의 단추(켜져 있으면 등급 마크 · 남은 날)와 두 장의 카드. [가입하기]는 main.js가 넘긴 onMembershipBuy가 현금 결제 화면을 연다.
const membershipScreenEl = el("membershipScreen");
let membershipBuyHandler = null;
let membershipProfile = null;
export function onMembershipBuy(handler) { membershipBuyHandler = handler; }
export function onMembershipButtonClick(handler) {
  el("membershipButton").addEventListener("click", (e) => {
    e.stopPropagation();
    handler();
  });
}

const msDaysLeft = (until) => Math.max(0, Math.ceil((until - Date.now()) / 86_400_000));
const msDate = (ms) => new Date(ms).toLocaleDateString(getLanguage() === "ko" ? "ko-KR" : getLanguage(), { month: "long", day: "numeric" });

function renderMembershipButton(profile) {
  const btn = el("membershipButton");
  const tier = profile?.membershipTier ?? null;
  btn.dataset.tier = tier ?? "";
  el("membershipButtonText").textContent = tier
    ? `${tier === "pro" ? "PRO" : "PREMIUM"} · D-${msDaysLeft(profile.membershipUntil)}`
    : t("msButton");
}

export function showMembership(profile) {
  membershipProfile = profile;
  renderMembership();
  membershipScreenEl.hidden = false;
  restartClass(el("membershipPanel"), "msIn");
}

export function hideMembership() {
  membershipScreenEl.hidden = true;
}

function renderMembership() {
  const profile = membershipProfile;
  if (!profile) return;
  const tier = profile.membershipTier;
  const m = profile.membership;
  const now = el("membershipNow");
  now.hidden = !tier;
  if (tier) {
    now.innerHTML = `<i class="memberIcon" data-tier="${tier}"></i>` +
      escapeHtml(t("msNow", t(`msTier_${tier}`), msDate(profile.membershipUntil), msDaysLeft(profile.membershipUntil)));
  }
  const check = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 12.5 4 4 8-9"/></svg>`;
  el("membershipCards").innerHTML = ["premium", "pro"].map((id) => {
    const def = MEMBERSHIP.tiers[id];
    const until = id === "pro" ? m.proUntil : m.premiumUntil;
    const active = until > Date.now();
    const perks = [
      t("msPerkGems", def.dailyGems),
      t("msPerkCustom", def.customMax, PROFILE_DECO.customMax),
      t("msPerkProtect", def.protectBuyPerDay, EARLY_ACCESS.protect.buyPerDay),
      t("msPerkDailyShop", def.dailyShopSlots, DAILY_SHOP.slots),
      t("msPerkShowcase", def.showcaseMax, PROFILE_DECO.showcaseMax),
      t("msPerkBio", def.bioMax, PROFILE_DECO.bioMax),
      t("msPerkMark"),
    ];
    return `<article class="msCard${active ? " active" : ""}" data-tier="${id}">` +
      (id === "pro" ? `<span class="msBest">BEST</span>` : "") +
      `<i class="msCardShine" aria-hidden="true"></i>` +
      `<div class="msCardHead"><i class="memberIcon big" data-tier="${id}"></i><div><b class="msName">${escapeHtml(t(`msTier_${id}`))}</b>` +
      `<span class="msPrice">${escapeHtml(t("msPrice", def.priceWon.toLocaleString("ko-KR"), def.days))}</span></div></div>` +
      `<ul class="msPerks">${perks.map((p) => `<li>${check}<span>${escapeHtml(p)}</span></li>`).join("")}</ul>` +
      (active ? `<p class="msActive">${escapeHtml(t("msActiveUntil", msDate(until), msDaysLeft(until)))}</p>` : "") +
      `<button type="button" class="msBuy" data-buy-tier="${id}">${escapeHtml(t(active ? "msExtend" : "msJoin", def.priceWon.toLocaleString("ko-KR"), def.days))}</button>` +
      `</article>`;
  }).join("");
}

el("membershipCards").addEventListener("click", (e) => {
  const btn = e.target.closest("[data-buy-tier]");
  if (!btn) return;
  e.stopPropagation();
  membershipBuyHandler?.(btn.dataset.buyTier);
});
el("membershipClose").addEventListener("click", (e) => {
  e.stopPropagation();
  hideMembership();
});
membershipScreenEl.addEventListener("click", (e) => {
  e.stopPropagation();
  if (e.target === membershipScreenEl) hideMembership();
});
window.addEventListener("duels:languagechange", () => {
  if (!membershipScreenEl.hidden) renderMembership();
});

export function hideProfileScreen() {
  closeProfileDeco();
  profileScreenEl.hidden = true;
  profileLast = null;
}

// ── 프로필 꾸미기(사용자 요청 — "이제 프로필 안을 꾸밀수 있게", "그니까 플레이어 프로필", 0. 설계/25. 프로필 꾸미기.md) ──────────────
// 배경 테마 · 자기소개 · 진열장. 테마 장면은 알갱이(<i>) 여럿과 큰 그림 두 장(<b>)을 CSS가 테마마다 다르게 움직인다 — 알갱이의 자리 · 속도 ·
// 크기는 정해 둔 씨앗으로 흩어 다시 그려도 같은 자리다. 편집 창의 동작(고르면 바로 저장)은 main.js가 넘긴 onProfileDeco의 함수들이 한다.
const DECO_THEME_IDS = [...PROFILE_DECO.themes, ...PROFILE_DECO.shop].map((th) => th.id);
// 그릴 수 있는 테마인가 — 기본 · 상점 배경 id, 또는 설정(spec)이 함께 있는 커스텀("c:" + id). 아니면 기본(오로라).
const decoThemeOf = (id, spec = null) => (DECO_THEME_IDS.includes(id) || (spec && typeof id === "string" && id.startsWith("c:")) ? id : "aurora");
const DECO_DENSITY = { low: 0.55, mid: 1, high: 1.6 };

// spec — 커스텀 배경의 설정(색 넷 · 빛 위치 · 큰 그림 · 알갱이 · 무늬 · 양). 색은 CSS 변수로, 고른 것은 data-* 로 싣는다.
function themeSceneHtml(theme, count = 26, seed = 11, spec = null) {
  let a = seed;
  const rnd = () => ((a = (a * 9301 + 49297) % 233280) / 233280);
  const custom = Boolean(spec) && typeof theme === "string" && theme.startsWith("c:");
  const n = custom ? (spec.particles === "none" ? 0 : Math.round(count * (DECO_DENSITY[spec.density] ?? 1))) : count;
  let parts = "";
  for (let i = 0; i < n; i++) {
    parts += `<i style="--x:${(rnd() * 100).toFixed(1)}%;--y:${(rnd() * 100).toFixed(1)}%;--t:${(7 + rnd() * 9).toFixed(2)}s;` +
      `--d:${(-rnd() * 16).toFixed(2)}s;--s:${(0.45 + rnd() * 0.95).toFixed(2)};--w:${(rnd() * 2 - 1).toFixed(2)}"></i>`;
  }
  if (!custom) return `<div class="pfScene" data-scene="${theme}" aria-hidden="true"><b class="pfSceneA"></b><b class="pfSceneB"></b>${parts}</div>`;
  const safe = (v) => (/^#[0-9a-f]{6}$/i.test(v) ? v : "#000000");
  return `<div class="pfScene" data-scene="custom" data-glow="${escapeHtml(spec.glowAt)}" data-shape="${escapeHtml(spec.shape)}" ` +
    `data-part="${escapeHtml(spec.particles)}" data-pattern="${escapeHtml(spec.pattern)}" aria-hidden="true" ` +
    `style="--c-top:${safe(spec.top)};--c-bot:${safe(spec.bottom)};--c-glow:${safe(spec.glow)};--c-part:${safe(spec.part)}">` +
    `<b class="pfSceneA"></b><b class="pfSceneB"></b>${parts}</div>`;
}

// 진열장 카드 그림 — 상점 카드와 같은 옆모습(weaponPreview.js의 renderWeaponThumbnails). 한 번 찍은 것은 남겨 두고, 없는 것만 다음 틈에 찍은 뒤
// 다시 그린다.
const decoThumbs = new Map();
function withDecoThumbs(ids, redraw) {
  const need = [...new Set(ids)].filter((id) => !decoThumbs.has(id));
  if (!need.length || !thumbnailRenderer) return;
  for (const id of need) decoThumbs.set(id, ""); // 찍는 중 — 같은 것을 두 번 찍지 않게
  setTimeout(() => {
    try {
      const shots = thumbnailRenderer(need);
      for (const id of need) decoThumbs.set(id, shots.get(id) ?? "");
    } catch {
      // 그림이 없어도 이름 · 등급만으로 보인다.
    }
    redraw();
  }, 40);
}
const decoThumbStyle = (id) => (decoThumbs.get(id) ? `--thumb:url('${decoThumbs.get(id)}');` : "");

function showcaseCardHtml(id, cls, extra = "") {
  const skin = SKINS.find((sk) => sk.id === id);
  if (!skin) return "";
  const c = PF_RARITY_COLORS[skin.rarity] ?? "#9aa4b2";
  return `<div class="${cls}" data-rarity="${escapeHtml(skin.rarity)}" style="--c:${c};${decoThumbStyle(id)}"${extra}>` +
    `<span class="pfShowArt${decoThumbs.get(id) ? " has" : ""}"></span>` +
    `<span class="pfShowText"><b class="pfShowName">${escapeHtml(translateSkinName(id))}</b>` +
    `<small class="pfShowMeta">${escapeHtml(translateRarity(skin.rarity))} · ${escapeHtml(translateWeaponName(skin.weaponId))}</small></span></div>`;
}

let profileSceneTheme = "";
function renderProfileDeco(profile) {
  const spec = profile.customSpecOf(profile.profileTheme);
  const theme = decoThemeOf(profile.profileTheme, spec);
  profilePanelEl.dataset.theme = theme;
  const host = el("profileScene");
  const key = theme + (spec ? JSON.stringify(spec) : "");
  if (profileSceneTheme !== key) {
    host.innerHTML = theme === "aurora" ? "" : themeSceneHtml(theme, 34, 11, spec);
    profileSceneTheme = key;
  }
  const bio = profile.bio ?? "";
  el("profileBio").hidden = !bio;
  el("profileBio").textContent = bio;
  renderProfileShowcase(profile);
}

function renderProfileShowcase(profile) {
  const ids = profile.profileShowcase;
  const slots = profile.showcaseMax ?? PROFILE_DECO.showcaseMax; // 멤버십 등급에 따라 4 · 5칸
  el("profileShowcase").style.setProperty("--n", slots);
  const draw = () => {
    el("profileShowcase").innerHTML = Array.from({ length: slots }, (_, i) =>
      ids[i]
        ? showcaseCardHtml(ids[i], "pfShowCard")
        : `<button type="button" class="pfShowEmpty" data-deco-open="showcase"><span class="pfShowPlus" aria-hidden="true">+</span><span>${escapeHtml(t("decoShowcaseAdd"))}</span></button>`,
    ).join("");
  };
  draw();
  withDecoThumbs(ids, draw);
}

el("profileShowcase").addEventListener("click", (e) => {
  if (e.target.closest("[data-deco-open]") || e.target.closest(".pfShowCard")) {
    e.stopPropagation();
    openProfileDeco("showcase");
  }
});

// ── 편집 창 ──
const profileDecoScreenEl = el("profileDecoScreen");
const decoBioInputEl = el("decoBioInput");
let decoHandlers = null; // { setTheme(id) → bool, setShowcase(ids) → bool, saveBio(text) → Promise<bio> }
let decoWeapon = "all";
const DECO_RARITY_ORDER = ["ultimate", "legendary", "divine", "heroic", "superRare", "rare"];

export function onProfileDeco(handlers) { decoHandlers = handlers; }

function setDecoMessage(id, kind, text) {
  const node = el(id);
  node.textContent = text ?? "";
  node.dataset.kind = kind ?? "";
}

function openProfileDeco(tab = "theme") {
  if (!profileLast) return;
  el("decoBuilder").hidden = true;
  el("decoThemeList").hidden = false;
  profileDecoScreenEl.hidden = false;
  restartClass(el("profileDecoPanel"), "decoIn");
  decoBioInputEl.value = profileLast.bio ?? "";
  decoBioInputEl.maxLength = Math.max(decoBioMax(), [...decoBioInputEl.value].length); // 멤버십이 끝나 한도보다 긴 글도 그대로 보인다
  updateDecoBioCount();
  setDecoMessage("decoBioMessage", "", "");
  setDecoMessage("decoThemeMessage", "", "");
  showDecoTab(tab);
}

function closeProfileDeco() {
  profileDecoScreenEl.hidden = true;
}

function showDecoTab(tab) {
  for (const btn of profileDecoScreenEl.querySelectorAll(".decoTab")) {
    const on = btn.dataset.decoTab === tab;
    btn.classList.toggle("active", on);
    btn.setAttribute("aria-selected", on ? "true" : "false");
  }
  for (const page of profileDecoScreenEl.querySelectorAll(".decoPage")) page.hidden = page.dataset.decoPage !== tab;
  if (tab === "theme") renderDecoThemes();
  if (tab === "showcase") renderDecoShowcase();
  if (tab === "bio") setTimeout(() => decoBioInputEl.focus(), 30);
}

el("profileDecoButton").addEventListener("click", (e) => {
  e.stopPropagation();
  openProfileDeco("theme");
});
el("profileDecoDone").addEventListener("click", (e) => {
  e.stopPropagation();
  closeProfileDeco();
});
profileDecoScreenEl.addEventListener("click", (e) => {
  e.stopPropagation();
  if (e.target === profileDecoScreenEl) closeProfileDeco();
  const tab = e.target.closest(".decoTab");
  if (tab) showDecoTab(tab.dataset.decoTab);
});
window.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !profileDecoScreenEl.hidden) {
    e.stopPropagation();
    closeProfileDeco();
  }
}, true);

// 배경 — 카드마다 그 테마의 작은 장면. 잠긴 테마는 자물쇠와 여는 조건(레벨 · 역대 최고 랭크).
const DECO_LOCK_SVG = `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10.5" width="14" height="10" rx="2.2"/><path d="M8.5 10.5V7.8a3.5 3.5 0 0 1 7 0v2.7"/></svg>`;
function decoLockText(th) {
  if (th.level) return t("decoNeedLevel", th.level);
  if (th.rankPoints) return t("decoNeedRank", translateRankLabel(getRankInfo(th.rankPoints).rank));
  return "";
}

function renderDecoThemes() {
  const profile = profileLast;
  if (!profile) return;
  if (!el("decoBuilder").hidden) return renderDecoBuilder();
  const now = profile.profileTheme;
  const shop = profile.decoShop;
  const card = (id, i, { name, chip = "", spec = null, extra = "", cls = "" }) => {
    const on = id === now;
    return `<button type="button" class="decoTheme${on ? " on" : ""}${cls}" data-theme="${escapeHtml(id)}"${extra}>` +
      `<span class="decoSwatch">${themeSceneHtml(id, 12, 3 + i * 7, spec)}</span>` +
      `<span class="decoThemeName">${escapeHtml(name)}</span>${on ? `<em class="decoThemeNow">${escapeHtml(t("decoInUse"))}</em>` : chip}</button>`;
  };
  // 기본 배경 — 레벨 · 역대 최고 랭크로 열린다.
  const base = PROFILE_DECO.themes.map((th, i) => {
    const open = profile.profileThemeUnlocked(th.id);
    return card(th.id, i, {
      name: t(`decoTheme_${th.id}`),
      chip: open ? "" : `<em class="decoThemeLock">${DECO_LOCK_SVG}${escapeHtml(decoLockText(th))}</em>`,
      cls: open ? "" : " locked",
      extra: open ? "" : ' aria-disabled="true"',
    });
  }).join("");
  // 보석 상점 — 안 가진 것은 값, 누르면 한 번 더 눌러 산다.
  const store = PROFILE_DECO.shop.map((th, i) => {
    const owned = shop.owned.includes(th.id);
    const armed = decoBuyArmed.id === th.id && performance.now() - decoBuyArmed.at < 4000;
    return card(th.id, i + 20, {
      name: t(`decoTheme_${th.id}`),
      chip: owned ? `<em class="decoThemeOwned">${escapeHtml(t("decoOwned"))}</em>`
        : `<em class="decoThemePrice${armed ? " armed" : ""}">${armed ? escapeHtml(t("decoBuyConfirm")) : gemPriceHtml(th.price)}</em>`,
      cls: owned ? "" : " forSale",
      extra: owned ? "" : ` data-buy="${th.id}"`,
    });
  }).join("");
  // 커스텀 — 맨 앞 "새로 만들기", 그 뒤 만든 것(✕로 지운다).
  const left = Math.max(0, PROFILE_DECO.customDaily - shop.madeToday);
  const full = shop.customs.length >= shop.customMax;
  const make = `<button type="button" class="decoTheme decoMake${left && !full ? "" : " locked"}" data-make="1"${full ? ' data-full="1"' : ""}>` +
    `<span class="decoSwatch decoMakeSwatch"><span class="decoMakePlus">+</span></span>` +
    `<span class="decoThemeName">${escapeHtml(t("decoCustomNew"))}</span>` +
    `<em class="decoThemePrice">${gemPriceHtml(PROFILE_DECO.customPrice)}</em></button>`;
  const customs = shop.customs.map((c, i) => {
    const id = `c:${c.id}`;
    const armed = decoDeleteArmed.id === c.id && performance.now() - decoDeleteArmed.at < 4000;
    return card(id, i + 40, {
      name: t("decoCustomName", i + 1),
      spec: c,
      chip: `<span class="decoDel${armed ? " armed" : ""}" data-del="${c.id}" role="button" title="${escapeHtml(t("decoCustomDelete"))}">${armed ? escapeHtml(t("decoCustomDeleteConfirm")) : "✕"}</span>`,
    });
  }).join("");
  el("decoThemeGrid").innerHTML =
    `<h4 class="decoGroup">${escapeHtml(t("decoGroupBase"))}</h4><div class="decoThemeGrid">${base}</div>` +
    `<h4 class="decoGroup">${escapeHtml(t("decoGroupShop"))}<small>${gemPriceHtml(profile.gems)}</small></h4><div class="decoThemeGrid">${store}</div>` +
    `<h4 class="decoGroup">${escapeHtml(t("decoGroupCustom"))}<small>${escapeHtml(t("decoCustomToday", left, PROFILE_DECO.customDaily))} · ${shop.customs.length}/${shop.customMax}</small></h4>` +
    `<div class="decoThemeGrid">${make}${customs}</div>`;
}

let decoBuyArmed = { id: "", at: 0 };
let decoDeleteArmed = { id: "", at: 0 };

function decoErrorText(err) {
  switch (err?.code) {
    case "gems": return t("decoErrGems");
    case "daily": return t("decoErrDaily", PROFILE_DECO.customDaily);
    case "full": return t("decoErrFull", profileLast?.decoShop.customMax ?? PROFILE_DECO.customMax);
    default: return err?.message ?? "";
  }
}

el("decoThemeGrid").addEventListener("click", async (e) => {
  if (!profileLast || !decoHandlers) return;
  e.stopPropagation();
  // 커스텀 지우기 — 두 번 눌러야 지운다.
  const del = e.target.closest("[data-del]");
  if (del) {
    const id = del.dataset.del;
    if (decoDeleteArmed.id !== id || performance.now() - decoDeleteArmed.at > 4000) {
      decoDeleteArmed = { id, at: performance.now() };
      renderDecoThemes();
      return;
    }
    decoDeleteArmed = { id: "", at: 0 };
    try {
      await decoHandlers.deleteCustom(id);
      setDecoMessage("decoThemeMessage", "ok", t("decoCustomDeleted"));
    } catch (err) {
      setDecoMessage("decoThemeMessage", "error", decoErrorText(err));
    }
    if (profileLast) renderProfileDeco(profileLast);
    renderDecoThemes();
    return;
  }
  const card = e.target.closest(".decoTheme");
  if (!card) return;
  // 새 커스텀 만들기
  if (card.dataset.make) {
    if (card.classList.contains("locked")) {
      restartClass(card, "deny");
      setDecoMessage("decoThemeMessage", "error", card.dataset.full
        ? t("decoErrFull", profileLast.decoShop.customMax) : t("decoErrDaily", PROFILE_DECO.customDaily));
      return;
    }
    openDecoBuilder();
    return;
  }
  const id = card.dataset.theme;
  // 상점 배경 — 안 가졌으면 두 번 눌러 산다(산 배경은 바로 입는다).
  if (card.dataset.buy) {
    if (decoBuyArmed.id !== id || performance.now() - decoBuyArmed.at > 4000) {
      decoBuyArmed = { id, at: performance.now() };
      setDecoMessage("decoThemeMessage", "info", t("decoBuyHint", t(`decoTheme_${id}`), PROFILE_DECO.shop.find((x) => x.id === id).price));
      renderDecoThemes();
      return;
    }
    decoBuyArmed = { id: "", at: 0 };
    setDecoMessage("decoThemeMessage", "info", "…");
    try {
      await decoHandlers.buyTheme(id);
      playShopPurchase?.();
      setDecoMessage("decoThemeMessage", "ok", t("decoBought", t(`decoTheme_${id}`)));
    } catch (err) {
      setDecoMessage("decoThemeMessage", "error", decoErrorText(err));
    }
    if (profileLast) renderProfileDeco(profileLast);
    renderDecoThemes();
    return;
  }
  if (!profileLast.profileThemeUnlocked(id)) {
    const th = PROFILE_DECO.themes.find((x) => x.id === id);
    restartClass(card, "deny");
    setDecoMessage("decoThemeMessage", "error", t("decoThemeLocked", th ? decoLockText(th) : ""));
    return;
  }
  if (decoHandlers.setTheme(id)) {
    playButtonClick?.();
    const name = id.startsWith("c:") ? card.querySelector(".decoThemeName")?.textContent ?? "" : t(`decoTheme_${id}`);
    setDecoMessage("decoThemeMessage", "ok", t("decoThemeApplied", name));
  }
  renderProfileDeco(profileLast);
  renderDecoThemes();
});

// ── 커스텀 배경 만들기 ──
let decoDraft = null;
const DECO_COLOR_KEYS = ["top", "bottom", "glow", "part"];
const DECO_CHOICE_KEYS = ["glowAt", "shape", "particles", "pattern", "density"];

function openDecoBuilder() {
  decoDraft = { ...PROFILE_DECO.custom.start };
  el("decoThemeList").hidden = true;
  el("decoBuilder").hidden = false;
  setDecoMessage("decoThemeMessage", "", "");
  renderDecoBuilder();
}

function closeDecoBuilder() {
  el("decoBuilder").hidden = true;
  el("decoThemeList").hidden = false;
  renderDecoThemes();
}

function renderDecoBuilder() {
  const profile = profileLast;
  if (!profile || !decoDraft) return;
  const left = Math.max(0, PROFILE_DECO.customDaily - profile.decoShop.madeToday);
  const palettes = PROFILE_DECO.custom.palettes.map((p, i) =>
    `<button type="button" class="decoPalette" data-palette="${i}" style="--a:${p[0]};--b:${p[1]};--c:${p[2]};--d:${p[3]}" aria-label="${i + 1}"></button>`).join("");
  const colors = DECO_COLOR_KEYS.map((k) =>
    `<label class="decoColor"><input type="color" data-color="${k}" value="${decoDraft[k]}"><span>${escapeHtml(t(`decoC_${k}`))}</span></label>`).join("");
  const choices = DECO_CHOICE_KEYS.map((k) =>
    `<div class="decoChoice"><span class="decoChoiceLabel">${escapeHtml(t(`decoC_${k}`))}</span><div class="decoChips">` +
    PROFILE_DECO.custom[k].map((v) => `<button type="button" class="decoChip${decoDraft[k] === v ? " on" : ""}" data-key="${k}" data-value="${v}">${escapeHtml(t(`decoC_${k}_${v}`))}</button>`).join("") +
    `</div></div>`).join("");
  el("decoBuilder").innerHTML =
    `<div class="decoBuilderHead"><button type="button" class="decoBack" data-back="1">← ${escapeHtml(t("decoBack"))}</button><b>${escapeHtml(t("decoCustomNew"))}</b></div>` +
    `<div class="decoPreview">${themeSceneHtml("c:preview", 26, 9, decoDraft)}</div>` +
    `<div class="decoChoice"><span class="decoChoiceLabel">${escapeHtml(t("decoC_palette"))}</span><div class="decoPalettes">${palettes}</div></div>` +
    `<div class="decoColors">${colors}</div>${choices}` +
    `<div class="decoMakeBar"><span>${escapeHtml(t("decoCustomToday", left, PROFILE_DECO.customDaily))} · ${gemPriceHtml(profile.gems)}</span>` +
    `<button type="button" class="decoSaveBtn decoMakeBtn" data-create="1"${left ? "" : " disabled"}>${escapeHtml(t("decoCustomCreate"))} ${gemPriceHtml(PROFILE_DECO.customPrice)}</button></div>`;
}

// 미리보기만 다시 그린다(색을 끄는 동안 입력 칸이 다시 만들어져 손에서 빠지지 않게).
function refreshDecoPreview() {
  const box = el("decoBuilder").querySelector(".decoPreview");
  if (box) box.innerHTML = themeSceneHtml("c:preview", 26, 9, decoDraft);
}

el("decoBuilder").addEventListener("input", (e) => {
  const key = e.target.dataset.color;
  if (!key || !decoDraft) return;
  decoDraft[key] = e.target.value;
  refreshDecoPreview();
});
el("decoBuilder").addEventListener("click", async (e) => {
  e.stopPropagation();
  if (!decoDraft) return;
  if (e.target.closest("[data-back]")) return closeDecoBuilder();
  const pal = e.target.closest("[data-palette]");
  if (pal) {
    const p = PROFILE_DECO.custom.palettes[Number(pal.dataset.palette)];
    [decoDraft.top, decoDraft.bottom, decoDraft.glow, decoDraft.part] = p;
    return renderDecoBuilder();
  }
  const chip = e.target.closest("[data-key]");
  if (chip) {
    decoDraft[chip.dataset.key] = chip.dataset.value;
    return renderDecoBuilder();
  }
  const create = e.target.closest("[data-create]");
  if (create && decoHandlers) {
    create.disabled = true;
    setDecoMessage("decoThemeMessage", "info", "…");
    try {
      await decoHandlers.createCustom({ ...decoDraft });
      playShopPurchase?.();
      setDecoMessage("decoThemeMessage", "ok", t("decoCustomMade"));
      if (profileLast) renderProfileDeco(profileLast);
      closeDecoBuilder();
    } catch (err) {
      setDecoMessage("decoThemeMessage", "error", decoErrorText(err));
      create.disabled = false;
    }
  }
});

// 자기소개 — 한 줄(줄바꿈은 빈칸), 60자(멤버십 프리미엄 80 · 프로 100자). [저장]을 눌러야 서버가 검사해 남긴다.
function decoBioMax() {
  return profileLast?.bioMax ?? PROFILE_DECO.bioMax;
}
function updateDecoBioCount() {
  const n = [...decoBioInputEl.value].length;
  el("decoBioCount").textContent = `${n} / ${decoBioMax()}`;
  el("decoBioCount").classList.toggle("full", n >= decoBioMax());
}
decoBioInputEl.addEventListener("input", () => {
  const flat = decoBioInputEl.value.replace(/[\r\n]+/g, " ");
  const cut = [...flat].slice(0, decoBioMax()).join("");
  decoBioInputEl.maxLength = decoBioMax();
  if (cut !== decoBioInputEl.value) decoBioInputEl.value = cut;
  updateDecoBioCount();
  setDecoMessage("decoBioMessage", "", "");
});
decoBioInputEl.addEventListener("keydown", (e) => {
  e.stopPropagation(); // 게임 단축키(인벤토리 · 채팅 등)가 글자를 가로채지 않게
  if (e.key === "Enter") {
    e.preventDefault();
    saveDecoBio(decoBioInputEl.value);
  }
});

async function saveDecoBio(text) {
  if (!decoHandlers || !profileLast) return;
  const saveBtn = el("decoBioSave");
  saveBtn.disabled = true;
  setDecoMessage("decoBioMessage", "info", "…");
  try {
    const bio = await decoHandlers.saveBio(text);
    decoBioInputEl.value = bio ?? "";
    updateDecoBioCount();
    setDecoMessage("decoBioMessage", "ok", t(bio ? "decoBioSaved" : "decoBioCleared"));
    if (profileLast) renderProfileDeco(profileLast);
  } catch (err) {
    setDecoMessage("decoBioMessage", "error", err?.code === "profanity" ? t("decoBioProfanity") : err?.message ?? "");
  } finally {
    saveBtn.disabled = false;
  }
}
el("decoBioSave").addEventListener("click", (e) => {
  e.stopPropagation();
  saveDecoBio(decoBioInputEl.value);
});
el("decoBioClear").addEventListener("click", (e) => {
  e.stopPropagation();
  decoBioInputEl.value = "";
  updateDecoBioCount();
  saveDecoBio("");
});

// 진열장 — 위 칸 4개(멤버십이면 5개, 누르면 뺀다), 아래 가진 스킨(누르면 넣거나 뺀다). 무기로 거를 수 있다. 높은 등급이 먼저.
function renderDecoShowcase() {
  const profile = profileLast;
  if (!profile) return;
  const chosen = profile.profileShowcase;
  const owned = SKINS.filter((sk) => profile.isSkinOwned(sk.id));
  const weapons = [...new Set(owned.map((sk) => sk.weaponId))];
  if (decoWeapon !== "all" && !weapons.includes(decoWeapon)) decoWeapon = "all";
  el("decoSkinWeapon").innerHTML = `<option value="all">${escapeHtml(t("decoAllWeapons"))}</option>` +
    weapons.map((w) => `<option value="${escapeHtml(w)}"${w === decoWeapon ? " selected" : ""}>${escapeHtml(translateWeaponName(w))}</option>`).join("");
  const list = owned
    .filter((sk) => decoWeapon === "all" || sk.weaponId === decoWeapon)
    .sort((a, b) => (DECO_RARITY_ORDER.indexOf(a.rarity) + 99) % 99 - (DECO_RARITY_ORDER.indexOf(b.rarity) + 99) % 99);
  const slots = profile.showcaseMax ?? PROFILE_DECO.showcaseMax;
  el("decoSkinCount").textContent = t("decoSkinCount", list.length, chosen.length, slots);
  const draw = () => {
    el("decoSlots").innerHTML = Array.from({ length: slots }, (_, i) =>
      chosen[i]
        ? showcaseCardHtml(chosen[i], "decoSlot filled", ` data-skin="${escapeHtml(chosen[i])}" role="button" tabindex="0" title="${escapeHtml(t("decoRemove"))}"`)
        : `<div class="decoSlot empty"><span>${i + 1}</span></div>`,
    ).join("");
    el("decoSkinGrid").innerHTML = list.length
      ? list.map((sk) => showcaseCardHtml(sk.id, `decoSkin${chosen.includes(sk.id) ? " picked" : ""}`, ` data-skin="${escapeHtml(sk.id)}" role="button" tabindex="0"`)).join("")
      : `<p class="decoEmpty">${escapeHtml(t("decoNoSkins"))}</p>`;
  };
  draw();
  withDecoThumbs([...chosen, ...list.map((sk) => sk.id)], draw);
}

function toggleShowcase(skinId) {
  if (!profileLast || !decoHandlers) return;
  const now = profileLast.profileShowcase;
  if (!now.includes(skinId) && now.length >= (profileLast.showcaseMax ?? PROFILE_DECO.showcaseMax)) {
    restartClass(el("decoSlots"), "deny");
    return;
  }
  const next = now.includes(skinId) ? now.filter((id) => id !== skinId) : [...now, skinId];
  if (decoHandlers.setShowcase(next)) playButtonClick?.();
  renderProfileDeco(profileLast);
  renderDecoShowcase();
}
for (const id of ["decoSlots", "decoSkinGrid"]) {
  el(id).addEventListener("click", (e) => {
    const card = e.target.closest("[data-skin]");
    if (!card) return;
    e.stopPropagation();
    toggleShowcase(card.dataset.skin);
  });
}
el("decoSkinWeapon").addEventListener("change", (e) => {
  decoWeapon = e.target.value;
  renderDecoShowcase();
});
el("decoSkinWeapon").addEventListener("click", (e) => e.stopPropagation());

window.addEventListener("duels:languagechange", () => {
  if (profileDecoScreenEl.hidden) return;
  const tab = profileDecoScreenEl.querySelector(".decoTab.active")?.dataset.decoTab ?? "theme";
  showDecoTab(tab);
});

// 남이 볼 때(전적 머리) — 그 사람의 테마 장면 · 자기소개 · 진열장. 서버가 GET /api/matches에 deco로 싣는다.
function historyDecoApply(deco) {
  const hero = historyHeadEl.querySelector(".hHero");
  if (!hero) return;
  const spec = deco?.custom && typeof deco.custom === "object" ? deco.custom : null;
  const theme = decoThemeOf(deco?.theme, spec);
  hero.dataset.theme = theme;
  if (theme !== "aurora") hero.insertAdjacentHTML("afterbegin", themeSceneHtml(theme, 22, 5, spec));
  const bio = typeof deco?.bio === "string" ? deco.bio : "";
  if (bio) hero.querySelector(".hRank")?.insertAdjacentHTML("afterend", `<p class="hBio">${escapeHtml(bio)}</p>`);
  const ids = (Array.isArray(deco?.showcase) ? deco.showcase : []).filter((id) => SKINS.some((sk) => sk.id === id)).slice(0, PROFILE_DECO.showcaseStoreMax);
  if (!ids.length) return;
  historyHeadEl.insertAdjacentHTML("beforeend", `<div class="hShowcase" style="--n: ${Math.max(PROFILE_DECO.showcaseMax, ids.length)}"></div>`);
  const box = historyHeadEl.querySelector(".hShowcase");
  const draw = () => {
    if (!box.isConnected) return;
    box.innerHTML = `<span class="hShowLabel">${escapeHtml(t("decoShowcase"))}</span>` + ids.map((id) => showcaseCardHtml(id, "hShowCard")).join("");
  };
  draw();
  withDecoThumbs(ids, draw);
}

// 바깥(어두운 바탕)을 눌러도 닫힌다.
profileScreenEl.addEventListener("click", (e) => {
  if (e.target === profileScreenEl) profileCloseButtonEl.click();
});

// ── 레벨 상세(사용자 요청 — "상세보기 누르면 자세히 볼 수 있게", 0. 설계/3. 레벨 시스템.md "레벨 상세") ──────────
// 시작 메뉴의 레벨 상자(#profileLevelBox)를 누르면 뜬다. 열 때마다 지금 프로필로 다시 그린다.
// 경험치 표의 숫자는 config.js의 LEVEL에서 바로 읽는다 — 값이 바뀌면 이 창도 같이 바뀐다.
const levelDetailScreenEl = el("levelDetailScreen");
const levelDetailPanelEl = el("levelDetailPanel");

export function onLevelDetailOpen(callback) {
  profileLevelBoxEl.addEventListener("click", (e) => {
    e.stopPropagation(); // 메뉴 클릭(로비 입장 · 포인터 락)으로 번지지 않게
    callback();
  });
}

export function hideLevelDetail() {
  levelDetailScreenEl.hidden = true;
}

el("levelDetailCloseButton").addEventListener("click", (e) => {
  e.stopPropagation();
  hideLevelDetail();
});
levelDetailScreenEl.addEventListener("click", (e) => {
  if (e.target === levelDetailScreenEl) hideLevelDetail(); // 바깥 어두운 곳을 누르면 닫힌다
});
document.addEventListener("keydown", (e) => {
  if (e.code === "Escape" && !levelDetailScreenEl.hidden) hideLevelDetail();
});

export function showLevelDetail(profile) {
  const level = profile.level;
  const need = profile.expToNext;
  const tierName = (id) => t("levelTierName", id);
  const tier = levelTierOf(level);

  setLevelTier(levelDetailPanelEl, level);
  el("levelDetailBadge").innerHTML = levelBadgeHtml(level, 116);
  const full = formatLevelFull(level);
  const levelEl = el("levelDetailLevel");
  levelEl.textContent = full;
  // 숫자가 길면(관리자 계정의 천조 단위 등) 글자를 줄여 한 줄에 둔다.
  levelEl.style.fontSize = full.length > 15 ? "24px" : full.length > 9 ? "32px" : "";
  el("levelDetailTier").innerHTML = `${levelBadgeHtml(level, 18)}${escapeHtml(t("levelTierLabel", tierName(tier)))}`;
  setLevelTier(el("levelDetailTier"), level);

  el("levelDetailFill").style.width = `${expPercent(profile.exp, need)}%`;
  el("levelDetailExp").innerHTML = expTextHtml(profile.exp, need);
  el("levelDetailToNext").textContent = t("levelDetailToNext", fmtExp(Math.max(0, need - profile.exp)));
  el("levelDetailGem").textContent = t("levelDetailGemReward", LEVEL.gemsPerLevelUp);

  const next = nextLevelTier(level);
  el("levelDetailNextTier").innerHTML = next
    ? `${levelBadgeHtml(next.from, 20)}<span>${escapeHtml(t("levelDetailNextTier", tierName(next.id), formatLevelFull(next.from), formatLevelFull(next.from - level)))}</span>`
    : `${levelBadgeHtml(level, 20)}<span>${escapeHtml(t("levelDetailMaxTier"))}</span>`;

  // 열여섯 단계 — 지나온 단계는 그대로, 지금 단계는 테두리 + "지금", 아직 못 간 단계는 흐리게.
  const nowIndex = LEVEL_TIERS.findIndex((x) => x.id === tier);
  el("levelDetailTiers").innerHTML = LEVEL_TIERS.map((x, i) => {
    const state = i < nowIndex ? "done" : i === nowIndex ? "now" : "locked";
    const range = x.to == null ? `Lv.${formatLevelFull(x.from)} ~` : `Lv.${formatLevelFull(x.from)} ~ ${formatLevelFull(x.to)}`;
    return `<li class="ldTier ${state}" data-lv="${x.id}">` +
      (state === "now" ? `<span class="ldNowTag">${escapeHtml(t("levelDetailTierNow"))}</span>` : "") +
      `${levelBadgeHtml(x.from, 46)}<b>${escapeHtml(tierName(x.id))}</b><small>${range}</small></li>`;
  }).join("");

  // 경험치 얻는 법 — 일반 매치 점수별 경험치 칩 여섯 개 + 나머지 규칙 줄.
  const scoreChips = Object.entries(LEVEL.matchExp).map(([score, exp]) => {
    const [a, b] = score.split(":").map(Number);
    return `<span class="ldScore ${a > b ? "win" : "lose"}"><small>${a} : ${b}</small><b>+${exp}</b></span>`;
  }).join("");
  const rule = (label, value, cls = "") => `<div class="ldRule ${cls}"><span>${escapeHtml(label)}</span><b>${value}</b></div>`;
  const s = LEVEL.winStreakExp;
  el("levelDetailExpRules").innerHTML =
    `<div class="ldScores"><span class="ldScoresLabel">${escapeHtml(t("normalFindButton"))}</span><div class="ldScoreGrid">${scoreChips}</div></div>` +
    rule(t("levelDetailExpDraw"), `+${LEVEL.drawAheadExp} / +${LEVEL.drawBehindExp}`) +
    rule(t("levelDetailExpTeam"), `+${LEVEL.killExp} / −${LEVEL.deathExp}`) +
    rule(t("levelDetailExpStreak", LEVEL.winStreakShowFrom), `+${s} · +${s * 2} · +${s * 3} …`) +
    rule(t("modeRanked"), escapeHtml(t("levelDetailExpRanked")), "muted");
  el("levelDetailExpMin").textContent = t("levelDetailExpMin", LEVEL.minMatchExp);

  levelDetailScreenEl.hidden = false;
}

// ── 설정 (조작 키 변경) ──────────────────────────────────────────────
// 사용자 요청으로 새로 만든 설정 화면 — 키 저장/충돌 검사는 keybinds.js가 맡고, 여기서는
// KEYBIND_ACTIONS 목록을 그려 보여주고, 버튼을 누르면 다음 입력 하나를 잡아 반영한다.
const settingsStatusEl = el("settingsStatus");

export function onSettingsButtonClick(callback) {
  settingsButtonEl.addEventListener("click", (e) => {
    e.stopPropagation();
    callback();
  });
}

export function onSettingsClose(callback) {
  settingsCloseButtonEl.addEventListener("click", (e) => {
    e.stopPropagation();
    callback();
  });
}

export function hideSettings() {
  settingsScreenEl.hidden = true;
}

export function showSettings() {
  showSettingsStatus("");
  resetAccountForms();
  renderKeybinds();
  renderLanguageToggle();
  renderSettingsSliders();
  renderCrosshairSettings();
  renderGraphicsSettings();
  showSettingsTab(settingsTabNow);
  settingsScreenEl.hidden = false;
}

// 키 충돌·초기화 안내 — 오른쪽 아래에 잠깐 떴다가 사라진다.
let settingsStatusTimer = 0;
function showSettingsStatus(text) {
  settingsStatusEl.textContent = text;
  clearTimeout(settingsStatusTimer);
  if (text) settingsStatusTimer = setTimeout(() => { settingsStatusEl.textContent = ""; }, 4000);
}

// 왼쪽 분류 탭(사용자 요청 — "설정도 훨씬 고퀄하게"). 닫았다 열어도 보던 탭으로 돌아온다.
const settingsTabButtons = [...document.querySelectorAll(".settingsTab")];
const settingsPages = [...document.querySelectorAll(".settingsPage")];
let settingsTabNow = "general";

function showSettingsTab(id) {
  settingsTabNow = id;
  for (const tab of settingsTabButtons) {
    const on = tab.dataset.settingsTab === id;
    tab.classList.toggle("active", on);
    tab.setAttribute("aria-selected", on ? "true" : "false");
  }
  for (const page of settingsPages) page.hidden = page.dataset.settingsPage !== id;
  el("settingsBody").scrollTop = 0;
}

for (const tab of settingsTabButtons) {
  tab.addEventListener("click", (e) => {
    e.stopPropagation();
    showSettingsTab(tab.dataset.settingsTab);
  });
}

// ── 설정 → 계정(0. 설계/24. 계정 관리.md) ─────────────────────────────────────────
// 이름 · 비밀번호 바꾸기. 입력 검사(형식 · 확인 칸)는 여기서, 서버 요청과 그 뒤 처리는 main.js가 한다(onAccountRename ·
// onAccountPassword에 넘긴 함수가 Promise를 돌려주고, 실패하면 Error의 message가 그대로 보인다 — 서버 문구는 한글).
const ACCOUNT_NAME_RE = /^[A-Za-z0-9_]{3,20}$/;
const accountNameNowEl = el("accountNameNow");
const accountRenameFormEl = el("accountRenameForm");
const accountNewNameEl = el("accountNewName");
const accountRenamePasswordEl = el("accountRenamePassword");
const accountRenameButtonEl = el("accountRenameButton");
const accountRenameMessageEl = el("accountRenameMessage");
const accountPasswordFormEl = el("accountPasswordForm");
const accountCurrentPasswordEl = el("accountCurrentPassword");
const accountNewPasswordEl = el("accountNewPassword");
const accountNewPasswordConfirmEl = el("accountNewPasswordConfirm");
const accountPasswordButtonEl = el("accountPasswordButton");
const accountPasswordMessageEl = el("accountPasswordMessage");
let accountUsername = "";
let accountIsAdmin = false;
let accountRenameArmed = 0; // 이름 바꾸기는 두 번 눌러야 된다 — 첫 번째 누름의 시각(4초 안에 다시 눌러야 확정)
let accountRenameHandler = null;
let accountPasswordHandler = null;

export function setAccountInfo({ username, isAdmin }) {
  // 다른 계정으로 바뀌었으면 그 전 계정이 받던 2단계 인증 번호의 기다림을 버린다.
  if ((username ?? "") !== accountUsername) Object.assign(tfSettings, { loaded: false, enabled: false, emailHint: "", sentEmail: "", codeDeadline: 0, resendAt: 0 });
  accountUsername = username ?? "";
  accountIsAdmin = Boolean(isAdmin);
  accountNameNowEl.textContent = accountUsername;
}

function setAccountMessage(target, kind, text) {
  target.textContent = text ?? "";
  target.dataset.kind = kind;
}

function disarmRename() {
  accountRenameArmed = 0;
  accountRenameButtonEl.classList.remove("armed");
  accountRenameButtonEl.textContent = t("accountRenameButton");
}

function resetAccountForms() {
  for (const input of [accountNewNameEl, accountRenamePasswordEl, accountCurrentPasswordEl, accountNewPasswordEl, accountNewPasswordConfirmEl]) {
    input.value = "";
  }
  setAccountMessage(accountRenameMessageEl, "", "");
  setAccountMessage(accountPasswordMessageEl, "", "");
  disarmRename();
  accountNameNowEl.textContent = accountUsername;
  // 관리자 계정은 이름을 바꿀 수 없다(서버도 막는다) — 칸을 잠가 처음부터 보이게.
  for (const input of [accountNewNameEl, accountRenamePasswordEl]) input.disabled = accountIsAdmin;
  accountRenameButtonEl.disabled = accountIsAdmin;
  if (accountIsAdmin) setAccountMessage(accountRenameMessageEl, "info", t("accountAdminNoRename"));
  resetTwoFactorSettings();
}

export function onAccountRename(handler) { accountRenameHandler = handler; }
export function onAccountPassword(handler) { accountPasswordHandler = handler; }

// 전적 공개 범위(설정 → 계정) — 고르면 main.js가 profile.setHistoryPrivacy로 남긴다(계정에 저장, 서버가 막는다).
const historyPrivacyToggleEl = el("historyPrivacyToggle");
const historyPrivacyNoteEl = el("historyPrivacyNote");
let historyPrivacyHandler = null;
export function onHistoryPrivacyChange(handler) { historyPrivacyHandler = handler; }
export function renderHistoryPrivacy(value, { changed = false } = {}) {
  for (const btn of historyPrivacyToggleEl.querySelectorAll(".chToggleBtn")) btn.classList.toggle("active", btn.dataset.value === value);
  setAccountMessage(historyPrivacyNoteEl, changed ? "good" : "", t(`historyPrivacyNote_${value}`) ?? "");
}
historyPrivacyToggleEl.addEventListener("click", (e) => {
  const btn = e.target.closest(".chToggleBtn");
  if (!btn) return;
  e.stopPropagation();
  historyPrivacyHandler?.(btn.dataset.value);
});

// 2단계 인증(설정 → 계정, 0. 설계/24. 계정 관리.md "2단계 인증") — 꺼져 있으면 이메일 → [인증 번호 받기] → 번호 → [켜기], 켜져 있으면
// 등록한 주소(가린 것)를 보이고 비밀번호로 [끄기]. 서버 요청은 main.js가 넘긴 load · send · enable · disable이 한다.
const tfStateEl = el("tfState");
const tfEmailNowEl = el("tfEmailNow");
const tfEmailHintEl = el("tfEmailHint");
const tfSetupFormEl = el("tfSetupForm");
const tfSetupEmailEl = el("tfSetupEmail");
const tfSetupCodeEl = el("tfSetupCode");
const tfSetupTimerEl = el("tfSetupTimer");
const tfSetupMessageEl = el("tfSetupMessage");
const tfSetupSendBtnEl = el("tfSetupSendBtn");
const tfSetupEnableBtnEl = el("tfSetupEnableBtn");
const tfOffFormEl = el("tfOffForm");
const tfOffPasswordEl = el("tfOffPassword");
const tfOffMessageEl = el("tfOffMessage");
const tfOffBtnEl = el("tfOffBtn");
let tfHandlers = null;
// 보낸 번호의 남은 시간과 다시 받기 기다림은 설정을 닫았다 열어도 이어진다(메일을 보러 갔다 와도 그 번호를 그대로 쓴다).
const tfSettings = { loaded: false, enabled: false, emailHint: "", sentEmail: "", codeDeadline: 0, resendAt: 0, busy: false };
let tfSettingsTimer = 0;

export function onTwoFactorSettings(handlers) { tfHandlers = handlers; }

function renderTwoFactorSettings() {
  const { loaded, enabled } = tfSettings;
  tfStateEl.hidden = !loaded;
  tfStateEl.textContent = t(enabled ? "tfStateOn" : "tfStateOff");
  tfStateEl.dataset.on = enabled ? "1" : "0";
  tfEmailNowEl.hidden = !enabled;
  tfEmailHintEl.textContent = tfSettings.emailHint;
  tfSetupFormEl.hidden = !loaded || enabled;
  tfOffFormEl.hidden = !enabled;
  tfSettingsTick();
}

function tfSettingsTick() {
  const now = Date.now();
  const wait = Math.ceil((tfSettings.resendAt - now) / 1000);
  tfSetupSendBtnEl.disabled = tfSettings.busy || wait > 0;
  tfSetupSendBtnEl.textContent = wait > 0 ? t("tfResendIn", wait) : t(tfSettings.sentEmail ? "tfResendBtn" : "tfSendBtn");
  tfSetupEnableBtnEl.disabled = tfSettings.busy;
  tfOffBtnEl.disabled = tfSettings.busy;
  const left = tfSettings.codeDeadline ? Math.max(0, tfSettings.codeDeadline - now) : 0;
  tfSetupTimerEl.textContent = left > 0 ? t("tfTimeLeft", tfClock(Math.ceil(left / 1000))) : "";
  tfSetupTimerEl.classList.toggle("low", left > 0 && left <= 10_000);
  if (tfSettings.codeDeadline && left <= 0) {
    tfSettings.codeDeadline = 0;
    if (!tfSettings.enabled) setAccountMessage(tfSetupMessageEl, "error", t("tfErr_expired"));
  }
  if (wait <= 0 && !tfSettings.codeDeadline) {
    clearInterval(tfSettingsTimer);
    tfSettingsTimer = 0;
  }
}

function startTfSettingsTimer() {
  if (!tfSettingsTimer) tfSettingsTimer = setInterval(tfSettingsTick, 250);
  tfSettingsTick();
}

async function resetTwoFactorSettings() {
  tfOffPasswordEl.value = "";
  setAccountMessage(tfOffMessageEl, "", "");
  // 번호를 기다리는 중이 아니면 칸과 안내를 비운다.
  if (!tfSettings.codeDeadline) {
    tfSetupCodeEl.value = "";
    setAccountMessage(tfSetupMessageEl, "", "");
  }
  if (!tfHandlers) return;
  try {
    const st = await tfHandlers.load();
    tfSettings.enabled = Boolean(st?.enabled);
    tfSettings.emailHint = st?.emailHint ?? "";
    tfSettings.loaded = true;
    if (!tfSettings.enabled && !tfSettings.codeDeadline && !tfSetupMessageEl.textContent) {
      setAccountMessage(tfSetupMessageEl, "", t("tfSetupHint"));
    }
  } catch {
    // 불러오지 못했으면 켜기 · 끄기를 모두 숨기고 안내만 — 서버가 이 기능을 모르는 옛 버전일 때도 여기로 온다.
    tfSettings.loaded = false;
    tfStateEl.hidden = true;
    tfSetupFormEl.hidden = true;
    tfOffFormEl.hidden = true;
    tfEmailNowEl.hidden = true;
    const note = tfSetupFormEl.parentElement.querySelector(".tfLoadNote") ?? Object.assign(document.createElement("p"), { className: "accountMessage tfLoadNote" });
    note.dataset.kind = "error";
    note.textContent = t("tfLoadFailed");
    tfSetupFormEl.before(note);
    return;
  }
  tfSetupFormEl.parentElement.querySelector(".tfLoadNote")?.remove();
  renderTwoFactorSettings();
}

tfSetupCodeEl.addEventListener("input", () => {
  const clean = tfCleanCode(tfSetupCodeEl.value);
  if (tfSetupCodeEl.value !== clean) tfSetupCodeEl.value = clean;
});

async function tfSettingsSend() {
  if (!tfHandlers || tfSettings.busy || Date.now() < tfSettings.resendAt) return;
  const email = tfSetupEmailEl.value.trim();
  if (!email) {
    setAccountMessage(tfSetupMessageEl, "error", t("tfEmailNeeded"));
    tfSetupEmailEl.focus();
    return;
  }
  tfSettings.busy = true;
  setAccountMessage(tfSetupMessageEl, "info", "…");
  tfSettingsTick();
  try {
    const res = await tfHandlers.send(email);
    const now = Date.now();
    tfSettings.sentEmail = email;
    tfSettings.codeDeadline = now + (res?.expiresIn ?? 60) * 1000;
    tfSettings.resendAt = now + (res?.resendIn ?? 15) * 1000;
    tfSetupCodeEl.value = "";
    setAccountMessage(tfSetupMessageEl, "info", t("tfSetupSent"));
    tfSetupCodeEl.focus();
  } catch (err) {
    if (err.code === "wait") tfSettings.resendAt = Date.now() + (err.retryAfter ?? 15) * 1000;
    setAccountMessage(tfSetupMessageEl, "error", twoFactorErrorText(err));
  } finally {
    tfSettings.busy = false;
    startTfSettingsTimer();
  }
}

tfSetupSendBtnEl.addEventListener("click", (e) => {
  e.preventDefault();
  e.stopPropagation();
  tfSettingsSend();
});
tfSetupEmailEl.addEventListener("keydown", (e) => {
  if (e.key !== "Enter") return;
  e.preventDefault();
  tfSettingsSend();
});

tfSetupFormEl.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!tfHandlers || tfSettings.busy) return;
  const email = tfSetupEmailEl.value.trim();
  const code = tfCleanCode(tfSetupCodeEl.value);
  let error = null;
  if (!email) error = t("tfEmailNeeded");
  else if (!tfSettings.sentEmail) error = t("tfErr_missing");
  else if (!tfSettings.codeDeadline) error = t("tfErr_expired");
  else if (code.length < TF_CODE_LEN) error = t("tfCodeShort");
  if (error) {
    setAccountMessage(tfSetupMessageEl, "error", error);
    return;
  }
  tfSettings.busy = true;
  setAccountMessage(tfSetupMessageEl, "info", "…");
  tfSettingsTick();
  try {
    const st = await tfHandlers.enable(email, code);
    tfSettings.enabled = Boolean(st?.enabled);
    tfSettings.emailHint = st?.emailHint ?? "";
    tfSettings.sentEmail = "";
    tfSettings.codeDeadline = 0;
    tfSetupEmailEl.value = "";
    tfSetupCodeEl.value = "";
    setAccountMessage(tfSetupMessageEl, "", "");
    setAccountMessage(tfOffMessageEl, "ok", t("tfEnabledDone"));
  } catch (err) {
    if (err.code === "expired" || err.code === "locked") tfSettings.codeDeadline = 0;
    setAccountMessage(tfSetupMessageEl, "error", twoFactorErrorText(err));
  } finally {
    tfSettings.busy = false;
    renderTwoFactorSettings();
  }
});

tfOffFormEl.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!tfHandlers || tfSettings.busy) return;
  const password = tfOffPasswordEl.value;
  if (!password) {
    setAccountMessage(tfOffMessageEl, "error", t("accountPasswordNeeded"));
    tfOffPasswordEl.focus();
    return;
  }
  tfSettings.busy = true;
  setAccountMessage(tfOffMessageEl, "info", "…");
  tfSettingsTick();
  try {
    const st = await tfHandlers.disable(password);
    tfSettings.enabled = Boolean(st?.enabled);
    tfSettings.emailHint = st?.emailHint ?? "";
    tfOffPasswordEl.value = "";
    setAccountMessage(tfOffMessageEl, "", "");
    setAccountMessage(tfSetupMessageEl, "ok", t("tfDisabledDone"));
  } catch (err) {
    setAccountMessage(tfOffMessageEl, "error", twoFactorErrorText(err));
  } finally {
    tfSettings.busy = false;
    renderTwoFactorSettings();
  }
});

window.addEventListener("duels:languagechange", () => {
  renderTwoFactorSettings();
  const note = tfSetupFormEl.parentElement.querySelector(".tfLoadNote");
  if (note) note.textContent = t("tfLoadFailed");
});

accountNewNameEl.addEventListener("input", disarmRename);
// 언어를 바꾸면 확정 대기와 남은 안내를 지운다 — 단추 글씨는 [data-i18n]이 새 언어로 바꾸지만 붉은 확정 모양과 이전 언어의
// 안내가 남아 어긋난다.
window.addEventListener("duels:languagechange", () => {
  disarmRename();
  if (accountRenameMessageEl.dataset.kind !== "ok") setAccountMessage(accountRenameMessageEl, "", "");
  if (accountPasswordMessageEl.dataset.kind !== "ok") setAccountMessage(accountPasswordMessageEl, "", "");
  if (accountIsAdmin) setAccountMessage(accountRenameMessageEl, "info", t("accountAdminNoRename"));
});

accountRenameFormEl.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (accountIsAdmin || !accountRenameHandler || accountRenameButtonEl.disabled) return;
  const name = accountNewNameEl.value.trim();
  const password = accountRenamePasswordEl.value;
  let error = null;
  if (!ACCOUNT_NAME_RE.test(name)) error = t("accountNameInvalid");
  else if (name === accountUsername) error = t("accountNameSame");
  else if (!password) error = t("accountPasswordNeeded");
  if (error) {
    disarmRename();
    setAccountMessage(accountRenameMessageEl, "error", error);
    return;
  }
  // 첫 누름 — 확정 안내만. 4초 안에 한 번 더 누르면 보낸다.
  if (!accountRenameArmed || performance.now() - accountRenameArmed > 4000) {
    accountRenameArmed = performance.now();
    accountRenameButtonEl.classList.add("armed");
    accountRenameButtonEl.textContent = t("accountRenameConfirm");
    setAccountMessage(accountRenameMessageEl, "info", t("accountRenameConfirmHint"));
    return;
  }
  disarmRename();
  accountRenameButtonEl.disabled = true;
  setAccountMessage(accountRenameMessageEl, "info", "…");
  try {
    await accountRenameHandler(name, password);
    accountRenamePasswordEl.value = "";
    setAccountMessage(accountRenameMessageEl, "ok", t("accountRenameDone"));
  } catch (err) {
    accountRenameButtonEl.disabled = false;
    setAccountMessage(accountRenameMessageEl, "error", err.message);
  }
});

accountPasswordFormEl.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!accountPasswordHandler || accountPasswordButtonEl.disabled) return;
  const current = accountCurrentPasswordEl.value;
  const next = accountNewPasswordEl.value;
  let error = null;
  if (!current) error = t("accountPasswordNeeded");
  else if (next.length < 6 || next.length > 100) error = t("accountPasswordShort");
  else if (next !== accountNewPasswordConfirmEl.value) error = t("accountPasswordMismatch");
  else if (next === current) error = t("accountPasswordUnchanged");
  if (error) {
    setAccountMessage(accountPasswordMessageEl, "error", error);
    return;
  }
  accountPasswordButtonEl.disabled = true;
  setAccountMessage(accountPasswordMessageEl, "info", "…");
  try {
    const res = await accountPasswordHandler(current, next);
    for (const input of [accountCurrentPasswordEl, accountNewPasswordEl, accountNewPasswordConfirmEl]) input.value = "";
    setAccountMessage(accountPasswordMessageEl, "ok", t("accountPasswordDone", res?.signedOut ?? 0));
  } catch (err) {
    setAccountMessage(accountPasswordMessageEl, "error", err.message);
  } finally {
    accountPasswordButtonEl.disabled = false;
  }
});

// ── 알림(신고 결과 등, 3. 서버/notices.py) ───────────────────────────────────────
// 하트비트가 가져온 읽지 않은 알림을 오른쪽 위에 쌓는다 — 막지 않는 카드라 로비를 걷는 중에도 그대로 둔다. 하나씩
// NOTICE_SECONDS 뒤에 사라지고, 닫기로 먼저 지울 수 있다. 문구는 종류(kind)와 숫자로 여기서 지금 언어에 맞춰 만든다.
const NOTICE_SECONDS = 14;
const noticeStackEl = el("noticeStack");

function noticeText(notice) {
  const d = notice.data ?? {};
  switch (notice.kind) {
    case "reportTrust":
      return { tone: "bad", badge: `−${d.amount}`, title: t("noticeReportTrustTitle", d.amount),
               sub: t("noticeReportTrustSub", t("reportReasons")?.[d.reason] ?? d.reason) };
    case "reportRefund":
      return { tone: "good", badge: `+${d.amount}`, title: t("noticeReportRefundTitle", d.amount), sub: t("noticeReportRefundSub") };
    case "weaponReward": {
      // 무기 리더보드 보상(3. 서버/weapon_rewards.py) — 보석이 많은 것부터 세 개를 적고 나머지는 "외 N개".
      const items = Array.isArray(d.items) ? d.items : [];
      const shown = items.slice(0, 3).map((it) => t("noticeWeaponRewardItem", translateWeaponName(it.weapon), it.rank, it.gems));
      const more = items.length > 3 ? ` ${t("noticeWeaponRewardMore", items.length - 3)}` : "";
      return { tone: "gem", badge: `+${d.total}`, title: t("noticeWeaponRewardTitle", d.total), sub: shown.join(" · ") + more };
    }
    case "seasonHonor": {
      // 시즌 프로 · 엘리트 달성(3. 서버/season_honors.py) — 칭호 · 테두리를 받았다.
      const honor = d.honor === "elite" ? "elite" : "pro";
      return { tone: honor, badge: `S${d.season}`, title: t("noticeSeasonHonorTitle", d.season, honor), sub: t("noticeSeasonHonorSub", d.season, honor) };
    }
    case "reportResolved":
      return d.status === "done"
        ? { tone: "info", badge: "✓", title: t("noticeReportDoneTitle"), sub: t("noticeReportDoneSub", d.target) }
        : { tone: "muted", badge: "✓", title: t("noticeReportDismissedTitle"), sub: t("noticeReportDismissedSub", d.target) };
    default:
      return null;
  }
}

export function showNotices(list) {
  list.forEach((notice, i) => {
    const text = noticeText(notice);
    if (!text) return;
    const card = document.createElement("div");
    card.className = `noticeCard ${text.tone}`;
    card.style.animationDelay = `${i * 0.12}s`;
    const badge = document.createElement("span");
    badge.className = "noticeBadge";
    badge.textContent = text.badge;
    const body = document.createElement("div");
    body.className = "noticeBody";
    const title = document.createElement("p");
    title.className = "noticeTitle";
    title.textContent = text.title;
    const sub = document.createElement("p");
    sub.className = "noticeSub";
    sub.textContent = text.sub;
    body.append(title, sub);
    const close = document.createElement("button");
    close.type = "button";
    close.className = "noticeClose";
    close.setAttribute("aria-label", t("noticeClose"));
    close.textContent = "×";
    const remove = () => {
      if (!card.isConnected || card.classList.contains("leaving")) return;
      card.classList.add("leaving");
      setTimeout(() => card.remove(), 260);
    };
    close.addEventListener("click", (e) => {
      e.stopPropagation();
      remove();
    });
    card.append(badge, body, close);
    noticeStackEl.append(card);
    setTimeout(remove, (NOTICE_SECONDS + i * 2) * 1000);
  });
}

// 키를 기다리는 동안의 Esc는 captureNextInput이 먼저 가로채므로 여기까지 오지 않는다 — 취소만 되고 창은 그대로다.
document.addEventListener("keydown", (e) => {
  if (e.code === "Escape" && !settingsScreenEl.hidden) hideSettings();
});

// 슬라이더 — 범위와 기본값은 config.js의 PREFERENCES, 저장은 preferences.js가 맡는다.
const SETTINGS_SLIDERS = [
  { id: "mouseSensitivity", input: "mouseSensitivitySlider", value: "mouseSensitivityValue", format: (v) => v.toFixed(2) },
  { id: "musicVolume", input: "musicVolumeSlider", value: "musicVolumeValue", format: (v) => `${Math.round(v)}%`, apply: applyMusicVolume },
  // 효과음은 흐르는 소리가 없어 손을 뗄 때 짧은 소리로 크기를 들려준다.
  { id: "sfxVolume", input: "sfxVolumeSlider", value: "sfxVolumeValue", format: (v) => `${Math.round(v)}%`, apply: applySfxVolume, onRelease: playButtonClick },
];

function paintSettingsSlider({ id, input, value, format }) {
  const spec = PREFERENCES[id];
  const now = getPreference(id);
  const slider = el(input);
  slider.value = now;
  slider.style.setProperty("--fill", `${((now - spec.min) / (spec.max - spec.min)) * 100}%`);
  el(value).textContent = format(now);
}

function renderSettingsSliders() {
  for (const item of SETTINGS_SLIDERS) paintSettingsSlider(item);
}

for (const item of SETTINGS_SLIDERS) {
  const spec = PREFERENCES[item.id];
  const slider = el(item.input);
  slider.min = spec.min;
  slider.max = spec.max;
  slider.step = spec.step;
  slider.addEventListener("input", () => {
    setPreference(item.id, Number(slider.value));
    paintSettingsSlider(item);
    item.apply?.();
  });
  if (item.onRelease) slider.addEventListener("change", item.onRelease);
}

// 그래픽(성능 최적화) — 렌더링 해상도 100 · 75 · 50%, 그림자 켜기/끄기. 값은 preferences.js가 이 브라우저에 남기고, 적용은 main.js가
// 한다(onGraphicsChange). 설정 창을 열 때와 누를 때마다 지금 값에 불을 켠다.
let graphicsChanged = null;
export function onGraphicsChange(callback) {
  graphicsChanged = callback;
}
const gfxGroups = [...document.querySelectorAll("[data-gfx]")];
function renderGraphicsSettings() {
  for (const box of gfxGroups) {
    const now = getPreference(box.dataset.gfx);
    for (const btn of box.querySelectorAll(".chToggleBtn")) btn.classList.toggle("active", Number(btn.dataset.value) === now);
  }
}
for (const box of gfxGroups) {
  box.addEventListener("click", (e) => {
    const btn = e.target.closest(".chToggleBtn");
    if (!btn) return;
    e.stopPropagation();
    setPreference(box.dataset.gfx, Number(btn.dataset.value));
    renderGraphicsSettings();
    graphicsChanged?.();
  });
}

// 시작 메뉴 버튼 몇 개를 영문으로 보여주는 번역 기능(사용자 확정, src/language.js) — 지금
// 선택된 언어에 "active" 클래스만 표시하면 되는 단순한 라디오 버튼 형태라 keybindList처럼
// 매번 새로 그릴 필요 없이 클래스만 갱신한다.
function renderLanguageToggle() {
  const current = getLanguage();
  for (const btn of langOptionButtons) {
    btn.classList.toggle("active", btn.dataset.lang === current);
  }
}

for (const btn of langOptionButtons) {
  btn.addEventListener("click", (e) => {
    e.stopPropagation();
    setLanguage(btn.dataset.lang);
    renderLanguageToggle();
  });
}

// setLanguage()가 쏘는 이벤트 — [data-i18n]만으로 못 바꾸는, 키 라벨/무기 이름을 문장에
// 직접 엮어 넣는 부분들을 다시 그린다. ui.js가 소유한 것만 여기서 처리하고, main.js가
// 소유한(퀘스트 진행도·랭크 표시처럼 profile이 있어야 하는) 부분은 main.js가 같은
// 이벤트를 따로 듣는다.
window.addEventListener("duels:languagechange", () => {
  // 계정 줄의 "님"(한국어일 때만 붙는다)과 로비 안내 — 로그인 · 모드가 바뀔 때만 쓰던 것이라 언어를 바꿔도 앞 언어로 남았다.
  setAuthUser(authUsername);
  renderLobbyHint();
  syncKeybindHints();
  if (!settingsScreenEl.hidden) renderKeybinds(); // 언어를 고르는 곳이 설정 안이라, 창이 열린 채로 탭만 옮겨도 새 언어로 보여야 한다
  renderSlotLabels();
  renderShopPreviewLabels();
  if (dailyNow) renderDailyShop(dailyNow); // 오늘의 상점 카드의 스킨 · 무기 이름(칸 구성 열쇠에 언어가 들어 있어 새로 만든다)
  renderSkinPreviewLabels();
  renderRouletteOdds();
  renderRouletteWheel();
  if (patchNotesLoadedLang && !patchNotesScreenEl.hidden) loadPatchNotes();
});

// config.js의 KEYBIND_ACTIONS는 한글 label/desc를 원본(canonical)으로 그대로 들고
// 있다(서버·설계 문서와 맞추는 다른 값들과 같은 원칙) — 화면에 보여줄 때만 action.id로
// language.js의 keybindActions 사전을 찾아 지금 언어에 맞는 문구로 바꾼다.
// 조작 11개를 그냥 한 줄씩 늘어놓으면 찾기 어려워서 묶음 제목을 끼운다(사용자 요청 —
// "설정을 고퀄하게"). 묶음 안의 순서는 config.js의 KEYBIND_ACTIONS 순서를 그대로 쓰고
// (그쪽이 원본이다) 여기서는 "어느 묶음인지"만 정한다 — 새 조작이 생겼는데 여기 안 적혀
// 있으면 마지막 묶음("기타")으로 들어가므로 화면에서 빠지는 일은 없다.
const KEYBIND_GROUPS = [
  { id: "move", key: "keybindGroupMove", actions: ["moveForward", "moveLeft", "moveBack", "moveRight", "jump", "slide"] },
  { id: "combat", key: "keybindGroupCombat", actions: ["fire", "aim", "reload"] },
  { id: "other", key: "keybindGroupOther", actions: ["special", "scoreboard", "inspect"] },
];

function keybindGroupOf(actionId) {
  return KEYBIND_GROUPS.find((g) => g.actions.includes(actionId)) ?? KEYBIND_GROUPS[KEYBIND_GROUPS.length - 1];
}

function renderKeybinds() {
  keybindListEl.innerHTML = "";
  const translated = t("keybindActions");

  const grouped = new Map(KEYBIND_GROUPS.map((g) => [g.id, []]));
  for (const action of KEYBIND_ACTIONS) grouped.get(keybindGroupOf(action.id).id).push(action);

  for (const group of KEYBIND_GROUPS) {
    const actions = grouped.get(group.id);
    if (actions.length === 0) continue;
    const groupLabel = document.createElement("p");
    groupLabel.className = "keybindGroupLabel";
    groupLabel.textContent = t(group.key);
    const grid = document.createElement("div");
    grid.className = "keybindGrid";
    keybindListEl.append(groupLabel, grid);
    renderKeybindRows(actions, translated, grid);
  }
}

function renderKeybindRows(actions, translated, parent) {
  for (const action of actions) {
    const row = document.createElement("div");
    row.className = "keybindRow";

    const info = document.createElement("div");
    info.className = "keybindInfo";
    const label = document.createElement("span");
    label.className = "keybindLabel";
    label.textContent = translated[action.id]?.label ?? action.label;
    const desc = document.createElement("span");
    desc.className = "keybindDesc";
    desc.textContent = translated[action.id]?.desc ?? action.desc;
    row.title = desc.textContent; // 칸이 좁아 두 줄에서 잘리는 설명도 전부 읽을 수 있게
    info.append(label, desc);

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "keybindBtn";
    btn.textContent = codeLabel(getBinding(action.id));
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      startKeybindCapture(action.id, btn);
    });

    row.append(info, btn);
    parent.appendChild(row);
  }
}

function startKeybindCapture(actionId, btn) {
  showSettingsStatus("");
  btn.textContent = t("keybindListening");
  btn.classList.add("listening");
  captureNextInput((code) => {
    btn.classList.remove("listening");
    if (!code) { // Escape로 취소 — 원래 표시로 되돌린다
      btn.textContent = codeLabel(getBinding(actionId));
      return;
    }
    const result = setBinding(actionId, code);
    if (result === true) {
      renderKeybinds(); // 다른 기능이 이 키를 잃었을 일은 없지만(충돌 시 거부), 화면 전체를 최신화한다
      syncKeybindHints();
    } else {
      btn.textContent = codeLabel(getBinding(actionId));
      showSettingsStatus(result);
    }
  });
}

keybindResetButtonEl.addEventListener("click", (e) => {
  e.stopPropagation();
  resetKeybinds();
  renderKeybinds();
  syncKeybindHints();
  showSettingsStatus(t("keybindResetDone"));
});

// 설정 → 조작의 조작법(WASD/좌클릭/X 등 — 예전엔 시작 메뉴 하단에 있었다)도 실제 배정된 키로, 그리고 지금 언어로 늘
// 맞춰 둔다 — 안 그러면 키를 바꾸거나 언어를 바꾼 뒤 안내문이 거짓말을 하게 된다. 라인
// 1~3은 키 라벨이 문장 중간중간에 섞여 있어(예: "X로 조준") 개별 span을 따로 갱신하는
// 대신 t()로 라인 전체 HTML을 매번 다시 만든다 — hintLine4~6은 키가 안 섞여 있어 보통의
// data-i18n으로 충분하다(단, 4번엔 <b> 태그가 있어 innerHTML로 넣는다). "조작 키는 설정에서 바꾼다"던
// 7번 줄은 조작법이 설정 안으로 들어오면서 뺐다(바로 아래가 키 바꾸는 칸이다).
const HINT_KEY_ACTIONS = [
  "moveForward", "moveLeft", "moveBack", "moveRight", "jump", "slide",
  "fire", "aim", "reload", "special", "scoreboard",
];

function syncKeybindHints() {
  const k = {};
  for (const action of HINT_KEY_ACTIONS) k[action] = codeLabel(getBinding(action));
  el("hintLine1").innerHTML = t("hintLine1", k);
  el("hintLine2").innerHTML = t("hintLine2", k);
  el("hintLine3").innerHTML = t("hintLine3", k);
  el("hintLine4").innerHTML = practiceAllowed ? t("hintLine4") : t("hintLine4Normal");
  el("hintLine5").textContent = t("hintLine5");
  el("hintLine6").textContent = t("hintLine6");
}

syncKeybindHints();

// 무기 선택 패널(HUD)과 무기 상점 양쪽에 있는 "N번 슬롯" 라벨 — 무기 이름이 아니라 슬롯
// 번호라 번역 대상이다(사용자 확정 — "총들 빼고"). 숫자가 들어가는 함수형 문구라
// [data-i18n] 하나로는 못 채우고 id로 직접 채운다.
function renderSlotLabels() {
  for (let n = 1; n <= 3; n++) {
    const label = t("slotLabel", n);
    const hudLabel = el(`weaponSelectSlotLabel${n}`);
    if (hudLabel) hudLabel.textContent = label;
    const shopLabel = el(`shopSlotLabel${n}`);
    if (shopLabel) shopLabel.textContent = label;
  }
}
renderSlotLabels();

// ── 랭크 전환 모션 ───────────────────────────────────────────────────
// 티어업/랭크업/강등/시즌 종료를 결과창 위에 덮어 보여준다(사용자 요청 — "랭크 티어업
// 모션도 넣어주고, 랭크업 모션도 넣어주고, 강등될떄의 모션도 넣어줘", "랭크 시즌이 끝날떄
// 랭크가 떨어지는 모션").
//
// 양옆 엠블럼은 프로필과 같은 rankEmblemSvg로 그린다 — 3D 배지를 또 띄우지 않고도 "무엇이
// 무엇으로 바뀌었는지"를 그림으로 보여줄 수 있다. 실제 움직임은 style.css의
// #rankMotionScreen[data-kind=...] 키프레임이고, 여기서는 어느 종류인지만 정해 준다.
//
// 종류마다 길이를 다르게 둔다 — 랭크업/강등처럼 드문 일일수록 길게 남는다. 승급 둘은 막이 늘어나
// 길어졌다(사용자 요청 — "승급 모션을 더 디테일하게").
// 내려가는 셋은 옛 엠블럼이 떨어지고 새 엠블럼이 떨어져 박히는 막이 붙어 길어졌다(사용자 요청 — "강등도 떨어지는 모션").
const RANK_MOTION_MS = {
  tierUp: 5000,
  rankUp: 7400,
  tierDown: 4400,
  rankDown: 5800,
  seasonReset: 6000,
};

// 막의 박자(초) — 언제 깨지고(break) · 제목(title) · 새 랭크 이름(label) · 경로·단계 눈금·점수 바(info)가
// 들어오는지. CSS가 같은 값을 --rm-break / --rm-title / --rm-label / --rm-info로 받아 animation-delay에
// 쓰고, 소리(uiSound.js의 playRankMotionSound)도 같은 박자에 맞춘다 — 한 군데서 바꾸면 셋이 같이 움직인다.
// 내려가는 셋의 drop은 옛 엠블럼이 손을 놓고 떨어지기 시작하는 때, land는 새 엠블럼이 바닥에 박히는 때다(--rm-drop · --rm-land).
const RANK_MOTION_BEATS = {
  rankUp: { break: 1.55, title: 2.15, label: 2.6, info: 3.1 },
  tierUp: { break: 0.95, title: 1.15, label: 1.45, info: 1.85 },
  tierDown: { break: 0.5, drop: 0.55, land: 1.35, title: 0, label: 1.55, info: 1.95 },
  rankDown: { break: 0.5, drop: 0.75, land: 1.75, title: 0, label: 1.95, info: 2.4 },
  seasonReset: { break: 0.5, drop: 0.75, land: 1.75, title: 0, label: 1.95, info: 2.5 },
};


const isRankUpKind = (kind) => kind === "tierUp" || kind === "rankUp";
let rankMotionStopSound = null;
// 다 쓴 효과 층(빨려 드는 알갱이 · 균열 · 파편)을 걷어 내는 타이머 — 역할이 끝난 요소를 화면에 남겨 두면 그래픽이 약한
// 기기에서 그 뒤 막(빛기둥 · 빛살 · 글자)을 그리다 프레임이 멈춘다(헤드리스 검사에서 실제로 화면이 통째로 안 그려졌다).
let rankMotionCleanupTimer = null;

let rankMotionTimer = null;
let rankMotionResolve = null;

// kind: "tierUp" | "rankUp" | "tierDown" | "rankDown" | "seasonReset"
// from/to: ranks.js의 getRankInfo가 돌려주는 { rank, division, label, ... }
// 돌려주는 Promise는 모션이 끝나면(또는 눌러서 닫으면) 풀린다 — 호출한 쪽이 그 뒤에
// 다음 화면을 띄울 수 있게.
// 봇 랭크를 내 랭크에서 몇 **랭크**(단계가 아니라 브론즈→실버 같은 랭크 단위) 떨어뜨릴지
// — 사용자 확정으로 ±2랭크까지다("두 랭크까찌"). 설계 문서의 매칭 범위("최소 0티어 차이
// ~ 최대 2랭크 차이")와 같은 폭이다. 고른 차이만큼 승패 점수가 달라진다
// (0. 설계/4. 랭크 시스템.md의 차이별 증감표).
const BOT_RANK_OFFSETS = [-2, -1, 0, 1, 2];
let botRankOffset = 0;

// 매치메이킹 화면의 관리자 전용 부분(봇 랭크 선택 + "봇과 랭크 매치" 버튼)을 보이거나
// 숨긴다 — 관리자가 아니면 애초에 존재하지 않는 것처럼 둔다(사용자 요청: 관리자 계정만).
export function syncMatchmakingAdmin(profile) {
  const show = Boolean(profile?.isAdmin);
  matchBotRankedButtonEl.hidden = !show;
  matchBotRankedSubEl.hidden = !show;
  matchBotRankRowEl.hidden = !show;
  if (show) renderBotRankOptions(profile);
}

// 내 랭크를 기준으로 -2 ~ +2랭크의 실제 등급 이름을 칩으로 늘어놓는다. 사다리 끝
// (브론즈 / 프로)에서는 더 내려가거나 올라갈 데가 없어 칸이 겹치는데, 그런 칩은
// 눌러도 의미가 없으므로 잠가 둔다 — 같은 랭크가 여러 번 뜨면 뭘 고른 건지 알 수 없다.
function renderBotRankOptions(profile) {
  const myRp = profile.rankPoints;
  const rpFor = new Map(BOT_RANK_OFFSETS.map((offset) => [offset, rankStepRp(myRp, offset)]));

  // 겹치는 칸을 고를 때는 **0에 가까운 쪽**이 자리를 차지한다. 사다리 끝에서는 여러
  // 선택이 같은 랭크로 눌려 버리는데(브론즈 1에서는 -2도 -1도 브론즈 1이다), 순서대로
  // 지우면 "="(동일 랭크)가 잠겨 버린다 — 정작 제일 기본이 되는 선택인데도.
  const owner = new Map();
  for (const offset of [...BOT_RANK_OFFSETS].sort((a, b) => Math.abs(a) - Math.abs(b) || a - b)) {
    const rp = rpFor.get(offset);
    if (!owner.has(rp)) owner.set(rp, offset);
  }
  // 고른 선택이 잠긴 칸이면(랭크가 바뀌어 그렇게 될 수 있다) 동일 랭크로 되돌린다.
  if (owner.get(rpFor.get(botRankOffset)) !== botRankOffset) botRankOffset = 0;

  matchBotRankOptionsEl.innerHTML = BOT_RANK_OFFSETS.map((offset) => {
    const rp = rpFor.get(offset);
    const info = getRankInfo(rp);
    const dup = owner.get(rp) !== offset;
    const label = translateRankLabel(info.rank, info.division);
    const cls = `botRankOption${offset === botRankOffset ? " selected" : ""}`;
    return `<button type="button" class="${cls}" data-offset="${offset}"${dup ? " disabled" : ""}` +
      ` style="--chip: ${RANK_COLORS[info.rank] ?? RANK_COLORS.브론즈}">` +
      `<span class="botRankDiff">${offset > 0 ? `+${offset}` : offset || "="}</span>` +
      `<span class="botRankName">${escapeHtml(label)}</span></button>`;
  }).join("");
}

// 지금 고른 봇 랭크의 랭크 포인트. main.js가 매치를 시작할 때 묻는다.
export function botRankPointsFor(profile) {
  return rankStepRp(profile.rankPoints, botRankOffset);
}

matchBotRankOptionsEl.addEventListener("click", (e) => {
  e.stopPropagation(); // 매치메이킹 화면 전체에 걸린 "클릭하면 계속 대기"가 같이 걸리지 않게
  const btn = e.target.closest?.(".botRankOption");
  if (!btn || btn.disabled) return;
  botRankOffset = Number(btn.dataset.offset);
  for (const other of matchBotRankOptionsEl.children) {
    other.classList.toggle("selected", other === btn);
  }
});

export function onBotRankedClick(callback) {
  matchBotRankedButtonEl.addEventListener("click", (e) => {
    e.stopPropagation();
    callback();
  });
}

export function playRankMotion(kind, from, to) {
  closeRankMotion();
  const up = isRankUpKind(kind);
  const beats = RANK_MOTION_BEATS[kind] ?? RANK_MOTION_BEATS.tierUp;
  rankMotionScreenEl.dataset.kind = kind;
  for (const [key, sec] of Object.entries(beats)) rankMotionScreenEl.style.setProperty(`--rm-${key}`, `${sec}s`);
  const toLabel = translateRankLabel(to.rank, to.division);
  // 승급은 글자가 한 자씩 떨어져 들어온다 — 칸마다 --i(순서)를 심어 CSS가 박자를 나눈다.
  if (up) {
    rankMotionTitleEl.innerHTML = rankMotionLetters(t(`rankMotionTitle_${kind}`));
    rankMotionLabelEl.innerHTML = rankMotionLetters(toLabel);
  } else {
    rankMotionTitleEl.textContent = t(`rankMotionTitle_${kind}`);
    rankMotionLabelEl.textContent = toLabel;
  }
  rankMotionLabelEl.setAttribute("aria-label", toLabel);
  rankMotionRouteEl.textContent = `${translateRankLabel(from.rank, from.division)}   →   ${toLabel}`;
  rankMotionHintEl.textContent = t("rankMotionHint");
  // id 접두사를 둘로 나눈다 — SVG 그라디언트 id가 겹치면 한쪽이 다른 쪽 색을 가져다 쓴다.
  // SVG의 width/height는 자리만 잡고, 실제 크기는 CSS가 화면 크기에 맞춰 늘린다
  // (.rmEmblem의 clamp(vmin) — 전체 화면에서 더 크게 보여 달라는 요청).
  rankMotionFromEl.innerHTML = rankEmblemSvg(from.rank, from.division, { size: 132, id: "rmFrom" });
  rankMotionToEl.innerHTML = rankEmblemSvg(to.rank, to.division, { size: 132, id: "rmTo" });
  // 새 랭크 색으로 무대 전체를 물들인다(랭크전 패널과 같은 --rank-color 방식). 옛 랭크 색은 기를 모으는
  // 동안의 빛(충전 고리 · 빨려 드는 알갱이)에 쓴다 — 옛 색이 새 색으로 넘어가는 게 보인다.
  rankMotionStageEl.style.setProperty("--rank-color", RANK_COLORS[to.rank] ?? RANK_COLORS.브론즈);
  rankMotionStageEl.style.setProperty("--rank-from", RANK_COLORS[from.rank] ?? RANK_COLORS.브론즈);
  renderRankMotionSparks(kind, beats);
  renderRankMotionRays();
  renderRankMotionPips(kind, to);
  renderRankMotionRp(to);
  if (up) {
    renderRankMotionConverge(kind, beats);
    renderRankMotionEmbers(kind, beats);
    if (kind === "rankUp") {
      renderRankMotionCracks(beats);
      renderRankMotionFragments(from, beats);
    }
    rankMotionStopSound = playRankMotionSound(kind, beats, { pips: rankMotionPipsEl.children.length, reached: to.division ?? 0 });
    rankMotionCleanupTimer = setTimeout(() => {
      rankMotionConvergeEl.innerHTML = "";
      rankMotionCracksEl.innerHTML = "";
      rankMotionFragmentsEl.innerHTML = "";
    }, (beats.break + 1.4) * 1000);
  } else {
    // 강등 — 떨어지는 바람 소리와 바닥에 박히는 "쿵"(uiSound.js의 playRankFallSound).
    rankMotionStopSound = playRankFallSound(kind, beats);
  }
  rankMotionScreenEl.hidden = false;

  return new Promise((resolve) => {
    rankMotionResolve = resolve;
    rankMotionTimer = setTimeout(closeRankMotion, RANK_MOTION_MS[kind] ?? 3000);
  });
}

// 글자 하나하나를 칸으로 — 띄어쓰기는 폭만 남긴다.
function rankMotionLetters(text) {
  return [...text].map((ch, i) =>
    ch === " " ? `<span class="rmCh sp" style="--i:${i}">&nbsp;</span>` : `<span class="rmCh" style="--i:${i}">${escapeHtml(ch)}</span>`,
  ).join("");
}

// 사방으로 뻗는 불똥 — 전환 순간에 터진다(사용자 요청 — "좀 더 화려하고"). 랭크가
// 바뀔 때(rankUp/rankDown)가 더 드문 일이라 수를 늘린다. 각도·길이·시작 시각을 하나씩
// 다르게 뽑아야 "터지는" 것처럼 보인다 — 전부 같으면 한 덩어리가 커지는 것처럼 보인다.
// 승급은 깨지는 박자(beats.break)에 맞춰 터진다.
function renderRankMotionSparks(kind, beats) {
  const count = kind === "rankUp" ? 40 : kind === "rankDown" ? 26 : kind === "tierUp" ? 22 : 14;
  const base = isRankUpKind(kind) ? beats.break : 0.42;
  rankMotionSparksEl.innerHTML = Array.from({ length: count }, (_, i) => {
    const angle = (i / count) * 360 + (i % 3) * 4 + Math.random() * 6;
    const reach = 34 + (i % 5) * 7 + Math.random() * 6; // 퍼지는 거리(vmin) — 화면이 커지면 같이 커진다
    const delay = base + (i % 4) * 0.04 + Math.random() * 0.05;
    const len = 7 + (i % 3) * 4;
    return `<i style="--a: ${angle.toFixed(1)}deg; --reach: ${reach.toFixed(1)}vmin; --len: ${len}vmin;` +
      ` --d: ${delay.toFixed(2)}s"></i>`;
  }).join("");
}

// 빛살 — 가운데에서 뻗는 가는 빛줄기 열네 개. 굵기·밝기를 번갈아 달리해 한 장의 무늬가 아니라 빛처럼 보이게 한다.
function renderRankMotionRays() {
  const shards = rankMotionStageEl.querySelector(".rmShards");
  if (!shards || shards.childElementCount) return;
  const count = 14;
  shards.innerHTML = Array.from({ length: count }, (_, i) => {
    const angle = (i / count) * 360 + (i % 2 ? 6 : 0);
    const w = i % 3 === 0 ? 2.2 : i % 3 === 1 ? 1.1 : 0.6;
    const k = i % 3 === 0 ? 36 : i % 3 === 1 ? 28 : 22;
    return `<i style="--a:${angle.toFixed(1)}deg; --w:${w}vmin; --k:${k}%"></i>`;
  }).join("");
}

// 기 모으기 — 화면 가장자리에서 빛 알갱이가 엠블럼으로 빨려 든다. 깨지기 직전까지 점점 촘촘해진다.
function renderRankMotionConverge(kind, beats) {
  const count = kind === "rankUp" ? 48 : 24;
  const span = Math.max(0.3, beats.break - 0.35);
  rankMotionConvergeEl.innerHTML = Array.from({ length: count }, (_, i) => {
    const angle = Math.random() * 360;
    const dist = 30 + Math.random() * 34;
    // 뒤로 갈수록 몰리게 — 처음엔 듬성듬성, 깨지기 직전엔 빽빽하게.
    const delay = 0.1 + span * Math.pow(i / count, 0.7) + Math.random() * 0.08;
    const size = 3 + Math.random() * 5;
    const dur = 0.55 + Math.random() * 0.35;
    return `<i style="--a:${angle.toFixed(1)}deg; --dist:${dist.toFixed(1)}vmin; --d:${delay.toFixed(2)}s; --s:${size.toFixed(1)}px; --dur:${dur.toFixed(2)}s"></i>`;
  }).join("");
}

// 불씨 — 새 엠블럼이 솟은 뒤 아래에서 위로 천천히 떠오른다(계속 되풀이된다).
function renderRankMotionEmbers(kind, beats) {
  const count = kind === "rankUp" ? 34 : 18;
  rankMotionEmbersEl.innerHTML = Array.from({ length: count }, () => {
    const x = (Math.random() * 2 - 1) * 34;
    const delay = beats.break + 0.15 + Math.random() * 2.4;
    const dur = 2.2 + Math.random() * 2.2;
    const size = 2 + Math.random() * 4;
    const drift = (Math.random() * 2 - 1) * 8;
    return `<i style="--x:${x.toFixed(1)}vmin; --d:${delay.toFixed(2)}s; --dur:${dur.toFixed(2)}s; --s:${size.toFixed(1)}px; --drift:${drift.toFixed(1)}vmin"></i>`;
  }).join("");
}

// 균열 — 가운데 근처에서 바깥으로 갈라지는 들쭉날쭉한 선 일곱 줄. 한 줄씩 그어진다(stroke-dashoffset).
function renderRankMotionCracks(beats) {
  const lines = 7;
  const start = beats.break - 0.62;
  let paths = "";
  for (let i = 0; i < lines; i++) {
    const base = (i / lines) * Math.PI * 2 + Math.random() * 0.5;
    let x = 50 + Math.cos(base) * 4;
    let y = 50 + Math.sin(base) * 4;
    let d = `M${x.toFixed(1)} ${y.toFixed(1)}`;
    const steps = 4;
    for (let k = 1; k <= steps; k++) {
      const r = 4 + (k / steps) * (30 + Math.random() * 10);
      const ang = base + (Math.random() - 0.5) * 0.7;
      x = 50 + Math.cos(ang) * r;
      y = 50 + Math.sin(ang) * r;
      d += ` L${x.toFixed(1)} ${y.toFixed(1)}`;
    }
    const delay = start + i * 0.07;
    paths += `<path d="${d}" pathLength="1" style="--d:${delay.toFixed(2)}s"/>`;
  }
  rankMotionCracksEl.innerHTML = paths;
}

// 산산조각 — 옛 엠블럼을 부채꼴 10조각으로 잘라(clip-path) 사방으로 날린다. 조각마다 옛 엠블럼을 통째로
// 한 장씩 그리고 자르는 방식이라, 깨진 조각에 옛 엠블럼의 그림이 그대로 남아 있다.
function renderRankMotionFragments(from, beats) {
  const pieces = 10;
  const R = 76; // 부채꼴 반지름(%) — 모서리(70.7%)까지 덮는다
  let html = "";
  for (let i = 0; i < pieces; i++) {
    const a0 = (i / pieces) * Math.PI * 2;
    const a1 = ((i + 1) / pieces) * Math.PI * 2;
    const mid = (a0 + a1) / 2;
    const pt = (a) => `${(50 + Math.cos(a) * R).toFixed(1)}% ${(50 + Math.sin(a) * R).toFixed(1)}%`;
    const clip = `polygon(50% 50%, ${pt(a0)}, ${pt(mid)}, ${pt(a1)})`;
    const dist = 26 + Math.random() * 18;
    const fx = Math.cos(mid) * dist;
    const fy = Math.sin(mid) * dist + 10; // 조금씩 아래로 떨어진다
    const rot = (Math.random() * 2 - 1) * 160;
    html += `<span class="rmFrag" style="clip-path:${clip}; --fx:${fx.toFixed(1)}vmin; --fy:${fy.toFixed(1)}vmin; --rot:${rot.toFixed(0)}deg; --d:${(beats.break + Math.random() * 0.05).toFixed(2)}s">` +
      `${rankEmblemSvg(from.rank, from.division, { size: 132, id: `rmFrag${i}` })}</span>`;
  }
  rankMotionFragmentsEl.innerHTML = html;
}

// 단계 눈금 — 새 랭크의 단계 수만큼(3 · 4 · 5칸). 닿은 단계까지 하나씩 켜지고, 방금 닿은 칸은 터지듯 빛난다.
// 프로는 단계가 끝없이 오르므로(100점마다) 눈금이 없다 — 표에서 한 칸뿐인 랭크는 눈금을 그리지 않는다.
function renderRankMotionPips(kind, to) {
  const count = RANK_TIERS.filter((tier) => tier.rankIndex === to.rankIndex).length;
  if (!to.division || count < 2) {
    rankMotionPipsEl.innerHTML = "";
    rankMotionPipsEl.hidden = true;
    return;
  }
  const up = isRankUpKind(kind);
  rankMotionPipsEl.hidden = false;
  rankMotionPipsEl.innerHTML = Array.from({ length: count }, (_, i) => {
    const n = i + 1;
    const cls = n < to.division ? "on" : n === to.division ? `on ${up ? "new" : "here"}` : "";
    return `<i class="${cls}" style="--i:${i}"></i>`;
  }).join("");
}

// 점수 바 — 새 단계 안에서 지금 어디쯤인지. 0에서 그 자리까지 차오른다.
function renderRankMotionRp(to) {
  const prog = getRankProgress(to.rp ?? 0);
  rankMotionRpEl.style.setProperty("--p", `${prog.percent}%`);
  rankMotionRpTextEl.textContent = prog.needed === null
    ? t("rankMotionRpMax", to.rp ?? 0)
    : t("rankMotionRpNext", rankPointsGap(prog.needed, to.rp ?? 0));
}

function closeRankMotion() {
  clearTimeout(rankMotionTimer);
  rankMotionTimer = null;
  clearTimeout(rankMotionCleanupTimer);
  rankMotionCleanupTimer = null;
  rankMotionScreenEl.hidden = true;
  rankMotionScreenEl.removeAttribute("data-kind");
  // 닫으면 소리도 같이 거둔다 — 눌러서 일찍 닫았는데 팡파르만 계속 울리면 어색하다.
  rankMotionStopSound?.();
  rankMotionStopSound = null;
  // 다음 재생 때 키프레임이 처음부터 돌도록 내용을 비운다(같은 노드에 같은 애니메이션을
  // 다시 걸면 브라우저가 "이미 끝난 것"으로 보고 다시 재생하지 않는다).
  rankMotionFromEl.innerHTML = "";
  rankMotionToEl.innerHTML = "";
  rankMotionSparksEl.innerHTML = "";
  rankMotionConvergeEl.innerHTML = "";
  rankMotionEmbersEl.innerHTML = "";
  rankMotionCracksEl.innerHTML = "";
  rankMotionFragmentsEl.innerHTML = "";
  rankMotionPipsEl.innerHTML = "";
  if (rankMotionResolve) {
    const resolve = rankMotionResolve;
    rankMotionResolve = null;
    resolve();
  }
}

// 다 볼 필요 없는 사람을 위해 아무 데나 누르면 바로 닫힌다.
rankMotionScreenEl.addEventListener("click", (e) => {
  e.stopPropagation();
  closeRankMotion();
});

// ── 랭크전 패널 ──────────────────────────────────────────────────────
// 랭크 점수 바는 예전엔 메뉴에 항상 떠 있었는데, 이제 "랭크전" 버튼을 눌러야 보인다 —
// 그 위에 현재 티어의 3D 모델(rankBadge.js)이 함께 뜬다. #rankLabel/#rankBarFill/
// #rankPointsText는 이 패널 안으로 옮겨졌을 뿐 id는 그대로라 syncProfileUI()의 갱신
// 로직은 손댈 필요가 없다.

// 랭크 목록과 랭크별 단계 수는 ranks.js의 RANK_TIERS 하나에서 센다(사용자 요청 — "랭크도
// 좀 더 고퀄로 디자인") — 랭크가 늘거나 단계 수가 바뀌어도(브론즈/실버/골드 3단계,
// 루비~다이아 4단계, 신화~듀얼 5단계, 프로 단계 없음) 화면이 그대로 따라온다.
// 엘리트(프로 위, ranks.js의 ELITE)는 표에 칸이 없는 표시 랭크라 끝에 따로 붙인다 — 점수만으로는 될 수 없고
// 5000점 이상 · 상위 100위여야 한다.
const RANK_ORDER = [...new Set(RANK_TIERS.map((tier) => tier.rank)), ELITE.rank];
const RANK_INDEX_OF = new Map([...RANK_TIERS.map((tier) => [tier.rank, tier.rankIndex]), [ELITE.rank, ELITE.rankIndex]]);
const DIVISIONS_OF = new Map(
  RANK_ORDER.map((rank) => [rank, RANK_TIERS.filter((tier) => tier.rank === rank && tier.division).length]),
);

let rankBadge = null; // main.js가 만들어 넘겨주는 3D 배지(rankBadge.js)
let currentRankProgress = null; // 사다리에서 커서를 뗄 때 돌아올 "내 랭크"

// 무기 상점 미리보기와 같은 구조 — WebGL은 main.js가 만들고, ui.js는 "어느 티어를 보여줄지"만
// 정한다. 배지가 없어도(넘어오지 않아도) 사다리·점·글자는 그대로 동작한다.
export function attachRankBadge(badge) {
  rankBadge = badge;
}

// 현재 랭크의 단계 수만큼 방패 점을 찍고, 지금 단계까지 채운다(3D 엠블럼 아래 리본에
// 박힌 보석과 같은 개수다). 프로는 단계가 없어 아무것도 안 그린다(min-height만 남아
// 레이아웃이 튀지 않는다).
function renderRankDivisionPips(progress) {
  const total = DIVISIONS_OF.get(progress.rank) ?? 0;
  rankDivisionPipsEl.innerHTML = Array.from({ length: total }, (_, i) =>
    `<span class="rankPip${i < (progress.division ?? 0) ? " filled" : ""}"></span>`).join("");
}

// 랭크 10개를 그 랭크의 작은 엠블럼으로 늘어놓는다 — 지나온 랭크는 제 색, 아직 못 간 랭크는
// 어둡게, 지금 랭크는 크게 + 빛을 둘러. 엠블럼은 3D 엠블럼과 같은 랭크별 방패 윤곽·왕관·보석 컷을
// 그린 mini 판이라(사용자 요청 — "랭크 티어들도 디자인을 훨씬 더 세련되게") 위로 갈수록 화려해지는
// 게 보인다. 색은 3D 엠블럼·점수 바와 같은 RANK_COLORS다.
// 랭크전 허브(사용자 요청 — "랭크전을 훨씬 더 세련되게 해줘")부터는 칩 아래에 이름과 시작 점수를 적고,
// 칩들을 한 줄의 길로 잇는다 — 길은 지금 점수만큼 랭크색으로 차 있다(--road-fill, 지금 랭크
// 안에서 얼마나 왔는지까지 반영). "어디까지 왔고 어디가 남았는지"가 한 줄로 읽힌다.
const RANK_START_RP = new Map(RANK_ORDER.map((rank) => [rank, RANK_TIERS.find((tier) => tier.rank === rank)?.min ?? ELITE.minRp]));
// 프로 · 엘리트는 점수만으로 되지 않는다 — 칩 아래 시작 점수 옆에 등수 조건을 함께 적는다.
const RANK_TOP_CUTOFF = { 프로: PRO_RANK_CUTOFF, [ELITE.rank]: ELITE.cutoff };

function rankRoadFill(progress) {
  const last = RANK_ORDER.length - 1;
  const index = progress.rankIndex;
  if (index >= last) return 100;
  const from = RANK_START_RP.get(RANK_ORDER[index]);
  const to = RANK_START_RP.get(RANK_ORDER[index + 1]);
  const within = Math.max(0, Math.min(0.98, (Number(progress.rp) - from) / (to - from)));
  return ((index + within) / last) * 100;
}

const RANK_ROAD_GRADIENT = `linear-gradient(90deg, ${RANK_ORDER.map((rank) => RANK_COLORS[rank]).join(", ")})`;

function renderRankLadder(progress) {
  rankLadderEl.style.setProperty("--road-fill", `${rankRoadFill(progress).toFixed(2)}%`);
  rankLadderEl.style.setProperty("--road-gradient", RANK_ROAD_GRADIENT);
  rankLadderEl.innerHTML = RANK_ORDER.map((rank) => {
    const rankIndex = RANK_INDEX_OF.get(rank);
    // current(내 랭크)만 눌러서 고정할 수 있다 — 나머지는 누르는 시늉도 하지 않게
    // 커서를 바꾼다(.rankLadderItem:not(.current)의 cursor, style.css).
    const state = rankIndex === progress.rankIndex ? " current" : rankIndex > progress.rankIndex ? " locked" : "";
    const name = translateRankLabel(rank, null);
    const startRp = RANK_START_RP.get(rank);
    const top = RANK_TOP_CUTOFF[rank];
    const rpText = top ? `${startRp}+` : String(startRp);
    const tip = top ? `${name} — ${startRp} RP · TOP ${top}` : name;
    return `<button type="button" class="rankLadderItem${state}${rank === ELITE.rank ? " elite" : ""}" style="--chip: ${RANK_COLORS[rank]}; --i: ${rankIndex}"` +
      ` data-rank="${rank}" title="${tip}" aria-label="${tip}">` +
      `<span class="rlEmblem">${rankMiniEmblemHtml(rank, 40)}</span>` +
      `<span class="rlName">${name}</span><span class="rlRp">${rpText}</span>` +
      `${top ? `<span class="rlTop">TOP ${top}</span>` : ""}</button>`;
  }).join("");
  markPinnedLadder(); // innerHTML을 갈아끼웠으니 고정 표시를 다시 입힌다
}

// 매칭 범위 — 내 랭크 ±2랭크(src/ranks.js의 matchRankRange). 내 랭크 칩만 테를 두른다.
// 엘리트는 매칭에서는 프로다(matchRankRange가 프로로 다룬다) — 그래서 프로가 범위에 들면 엘리트도 만날 수 있다. 프로 바로 뒤에
// 엘리트 칩을 붙인다(사용자 요청 — "매칭 범위 나와있는거 엘리트도 추가좀"). 내가 엘리트면 엘리트 칩에 테를 두른다.
function renderRankRange(progress) {
  const myMatchRank = progress.elite ? ELITE.rank : progress.rank;
  const ranks = matchRankRange(progress.rankIndex);
  if (ranks.includes("프로")) ranks.push(ELITE.rank);
  rankRangeChipsEl.innerHTML = ranks.map((rank) => {
    const cls = `${rank === myMatchRank ? " mine" : ""}${rank === ELITE.rank ? " elite" : ""}`;
    return `<span class="rkRangeChip${cls}" style="--chip: ${RANK_COLORS[rank]}">` +
      `${rankMiniEmblemHtml(rank, 22)}<span class="rkRangeName">${translateRankLabel(rank, null)}</span></span>`;
  }).join("");
}

// 랭크 이름 위의 작은 영문 줄("EMERALD · II") — 로고 글씨처럼 쓰는 장식이라 번역하지 않는다(위의
// "RANKED"와 같다). 표기는 영어 화면의 랭크 이름(language.js)을 대문자로 쓴 것이라, 영어로 바꿔도
// 큰 이름과 어긋나지 않는다.
const RANK_LATIN = {
  브론즈: "BRONZE", 실버: "SILVER", 골드: "GOLD", 루비: "RUBY", 에메랄드: "EMERALD",
  다이아: "DIAMOND", 신화: "MYTHIC", 마스터: "MASTER", 듀얼: "DUEL", 프로: "PRO", 엘리트: "ELITE",
};
const ROMAN = ["", "I", "II", "III", "IV", "V"];

function rankKickerText(progress) {
  const name = RANK_LATIN[progress.rank] ?? "";
  // 프로 단계는 끝없이 오르므로 로마 숫자 대신 그냥 숫자다(프로 6부터 로마 숫자가 없다). 엘리트는 프로와 숫자를
  // 같이 쓴다.
  const top = RANK_TOP_CUTOFF[progress.rank];
  if (top && progress.division) return `${name} · ${progress.division}`;
  return progress.division ? `${name} · ${ROMAN[progress.division] ?? progress.division}` : `${name} · TOP ${top ?? PRO_RANK_CUTOFF}`;
}

// 엠블럼 둘레에서 떠오르는 불티 — 자리·크기·속도를 한 번만 흩뿌려 둔다(색은 CSS가 랭크색으로 칠한다).
rankSparksEl.innerHTML = Array.from({ length: 18 }, () =>
  `<i style="--x:${(8 + Math.random() * 84).toFixed(1)}%;--s:${(2 + Math.random() * 3).toFixed(1)}px;` +
  `--d:${(-Math.random() * 7).toFixed(2)}s;--t:${(4.5 + Math.random() * 4).toFixed(2)}s;--w:${(Math.random() * 30 - 15).toFixed(0)}px"></i>`,
).join("");

// 다음 목표 — 다음 단계, 그리고 그게 다음 랭크의 첫 단계가 아니면 다음 랭크까지. 남은 RP와 "같은 단계
// 상대를 이기면 대략 몇 승"(승리 점수 범위의 가운데 값으로 나눈 올림)을 적는다. 등수에 눌려 듀얼 5로
// 보이는 경우는 점수가 아니라 등수가 막고 있으니 그 이유만 적는다.
function renderRankGoals(progress, rp, winStake) {
  if (progress.proCapped || progress.needed === null) {
    const text = progress.proCapped ? t("rankProCutoffHint", PRO_RANK_CUTOFF, myRankPosition) : t("rankTopTierHint");
    rankGoalsEl.innerHTML = `<p class="rkGoalNote">${escapeHtml(text)}</p>`;
    return;
  }
  // 프로는 표에 다음 칸이 없다 — 100점마다 오르는 다음 프로 단계 하나가 목표다(ranks.js의 proDivisionFor).
  const next = RANK_TIERS[progress.tierIndex + 1] ?? { rank: progress.rank, division: addRankPoints(progress.division, 1), min: progress.needed };
  const nextRank = RANK_TIERS.find((tier) => tier.rankIndex > progress.rankIndex);
  const goals = nextRank && nextRank !== next ? [next, nextRank] : [next];
  // 프로의 다음 목표에는 엘리트(5000점 · 상위 100위)도 건다. 점수를 이미 넘겼으면 남은 건 등수뿐이라 RP 대신
  // "상위 100위 안"을 적는다.
  let eliteNote = "";
  if (progress.rank === "프로") {
    if (rankPointsGap(ELITE.minRp, rp) > 0) goals.push({ rank: ELITE.rank, division: null, min: ELITE.minRp, top: ELITE.cutoff });
    else eliteNote = t("rankEliteCutoffHint", ELITE.minRp, ELITE.cutoff, myRankPosition ?? null);
  }
  const perWin = Math.max(1, (winStake[0] + winStake[1]) / 2);
  rankGoalsEl.innerHTML = goals.map((tier) => {
    const left = Math.max(0, Number(rankPointsGap(tier.min, rp)));
    const label = translateRankLabel(tier.rank, tier.division);
    const extra = tier.top ? ` · ${escapeHtml(t("rankEliteGoal", tier.top))}` : "";
    return `<div class="rkGoal${tier.rank === ELITE.rank ? " elite" : ""}" style="--chip: ${RANK_COLORS[tier.rank]}">${rankMiniEmblemHtml(tier.rank, 30)}` +
      `<b>${label}</b><span>${t("rankGoalLeft", left, Math.ceil(left / perWin))}${extra}</span></div>`;
  }).join("") + (eliteNote ? `<p class="rkGoalNote elite">${escapeHtml(eliteNote)}</p>` : "");
}

// 한 판에 걸린 점수 — 같은 단계 상대 기준(src/ranks.js의 rankStakes). 양 끝이 같으면 숫자 하나만.
function stakeText([lo, hi]) {
  const fmt = (n) => (n > 0 ? `+${n}` : String(n));
  return lo === hi ? `${fmt(lo)} RP` : `${fmt(lo)} ~ ${fmt(hi)} RP`;
}

// 사다리에서 고정해 둔 랭크(눌러서 고른 것). null이면 커서를 따라 미리 보여주고, 사다리를
// 벗어나면 내 랭크로 돌아온다.
//
// 누르면 고정되는 길을 둔 이유(사용자 지적 — "미리보기 버튼을 누르고 이동해야지만, 각
// 랭크별로 어떻게 생겼는지 알 수 있다"): 커서를 올렸다 떼면 곧바로 내 랭크로 돌아가
// 버려서 차분히 들여다볼 수가 없었다.
//
// 다만 **고정은 내가 속한 랭크에만 걸린다**(사용자 확정 — "자신이 속하지 않는 랭크는 고정
// 불가능 하다 (에메랄드가 루비 고정 X)"). 남의 랭크가 화면에 박혀 있으면 그게 내 랭크처럼
// 보이기 때문이다 — 다른 랭크는 커서를 올려 훑어보는 것까지만 된다.
let pinnedLadderRank = null;

// 사다리는 syncProfileUI마다 innerHTML째 다시 그려지므로, 개별 버튼이 아니라 컨테이너에
// 한 번만 건다(다시 그려도 리스너가 살아 있다).
function previewLadderRank(rank) {
  if (!rankBadge) return;
  if (!rank) {
    if (currentRankProgress) rankBadge.setTier(currentRankProgress);
    return;
  }
  // 그 랭크의 **마지막 단계**를 보여준다 — 장식이 가장 많이 붙은 모습이라 "이 랭크는
  // 이렇게 생겼다"가 가장 잘 드러난다. 프로는 단계가 없어 null이다.
  rankBadge.setTier({ rank, division: DIVISIONS_OF.get(rank) || null });
}

// 고정된 칩에 표시를 남긴다 — 어느 걸 눌러 둔 건지 보이지 않으면 "왜 안 돌아오지?"가 된다.
function markPinnedLadder() {
  for (const btn of rankLadderEl.children) {
    btn.classList.toggle("pinned", btn.dataset.rank === pinnedLadderRank);
  }
}

rankLadderEl.addEventListener("pointerover", (e) => {
  if (pinnedLadderRank) return; // 고정 중에는 커서가 지나가도 바뀌지 않는다
  const btn = e.target.closest?.(".rankLadderItem");
  if (!btn) return;
  previewLadderRank(btn.dataset.rank);
});

rankLadderEl.addEventListener("pointerleave", () => {
  if (pinnedLadderRank) return;
  previewLadderRank(null);
});

rankLadderEl.addEventListener("click", (e) => {
  e.stopPropagation();
  const btn = e.target.closest?.(".rankLadderItem");
  if (!btn) return;
  // 내가 속한 랭크가 아니면 고정하지 않는다(위 pinnedLadderRank 주석).
  if (btn.dataset.rank !== currentRankProgress?.rank) return;
  // 같은 걸 다시 누르면 고정을 푼다.
  pinnedLadderRank = pinnedLadderRank === btn.dataset.rank ? null : btn.dataset.rank;
  previewLadderRank(pinnedLadderRank);
  markPinnedLadder();
});

// 랭크 패널을 닫거나 다시 그릴 때 고정을 푼다 — 다음에 열었을 때 남의 랭크가 떠 있으면
// "내 랭크가 왜 이래?"가 된다.
export function clearLadderPin() {
  pinnedLadderRank = null;
  markPinnedLadder();
}

export function onRankButtonClick(callback) {
  rankButtonEl.addEventListener("click", (e) => {
    e.stopPropagation();
    callback();
  });
}

export function onRankClose(callback) {
  for (const button of [rankCloseButtonEl, rankCloseXEl]) {
    button.addEventListener("click", (e) => {
      e.stopPropagation();
      callback();
    });
  }
}

// 허브의 [랭크전 시작] — main.js가 패널을 닫고 메뉴의 [랭크전 매치]와 같은 길로 큐에 넣는다.
export function onRankPlay(callback) {
  rankPlayButtonEl.addEventListener("click", (e) => {
    e.stopPropagation();
    callback();
  });
}

// 열 때마다 등장 연출(패널이 떠오르고 → 칸들이 차례로 들어오고 → 길과 점수 바가 차오른다)을 처음부터
// 다시 튼다(style.css의 #rankPanel.intro).
export function showRank() {
  rankScreenEl.hidden = false;
  rankPanelEl.classList.remove("intro");
  void rankPanelEl.offsetWidth;
  rankPanelEl.classList.add("intro");
}

export function hideRank() {
  rankScreenEl.hidden = true;
}

// 사용자가 쓴 글(투표 문항)·관리자가 쓴 글(상품 이름)을 innerHTML에 넣기 전에 막는다.
// 따옴표까지 이스케이프하는 이유: 상품 목록이 값을 HTML **속성**에 넣기 때문이다
// (data-bundle="..." — 따옴표가 그대로 들어가면 마크업이 깨진다). 문자열이 아닌 값이
// 들어와도 터지지 않게 String()으로 감싼다.
function escapeHtml(text) {
  return String(text).replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

// ── 투표(설문) 패널(사용자 확정) ─────────────────────────────────────
// wkjwjn 계정만 새 투표를 만들고 닫을 수 있다 — 실제 권한 검사는 서버(3. 서버/polls.py)가
// 다시 하므로, 여기서 관리자가 아니면 만들기 폼·마감 버튼을 숨기는 건 순전히 화면
// 편의고 강제력은 없다. 한 계정 한 표·부계정 악용 방지(기기 쿠키+IP 상한)도 전부 서버가
// 판단해 에러 메시지로 알려준다(예: "이미 투표했습니다").

export function onPollButtonClick(callback) {
  pollButtonEl.addEventListener("click", (e) => {
    e.stopPropagation();
    callback();
  });
}

export function onPollClose(callback) {
  pollCloseButtonEl.addEventListener("click", (e) => {
    e.stopPropagation();
    callback();
  });
}

export function showPoll(isAdmin) {
  pollStatusEl.textContent = "";
  pollCreateFormEl.hidden = !isAdmin;
  pollScreenEl.hidden = false;
}

export function hidePoll() {
  pollScreenEl.hidden = true;
}

export function setPollStatus(text) {
  pollStatusEl.textContent = text ?? "";
}

export function onPollCreateSubmit(callback) {
  pollCreateSubmitButtonEl.addEventListener("click", (e) => {
    e.stopPropagation();
    const question = pollQuestionInputEl.value.trim();
    const options = pollOptionInputEls.map((input) => input.value.trim()).filter(Boolean);
    callback(question, options);
  });
}

export function clearPollCreateForm() {
  pollQuestionInputEl.value = "";
  for (const input of pollOptionInputEls) input.value = "";
}

// 선택지 색(사용자 요청 — "투표도 고퀄하게") — 누를 수 있는 선택지와 비율 바가 같은 색을
// 써서 어느 줄이 어느 선택지인지 눈으로 바로 이어진다. 만들기 폼은 선택지 4칸이지만 여유를
// 둬 6개까지 준비해 둔다(서버가 더 많은 선택지를 가진 투표를 돌려줘도 색이 돌아간다).
const POLL_COLORS = ["#7dd3fc", "#7ee0a1", "#ffd166", "#b892ff", "#ff9f7a", "#f472b6"];

// 만든 날짜 — 지금 고른 언어의 표기법으로 보여준다(브라우저 로캘이 아니라 게임 언어 설정).
function pollDateText(createdAt) {
  if (!createdAt) return "";
  const date = new Date(createdAt);
  if (Number.isNaN(date.getTime())) return "";
  try {
    return date.toLocaleDateString(getLanguage(), { year: "numeric", month: "short", day: "numeric" });
  } catch {
    return date.toISOString().slice(0, 10); // 아주 드물게 로캘을 못 쓰는 환경
  }
}

// pollsData: 서버 GET /api/polls 응답 그대로
// ({pollId, question, options, counts, total, closed, createdBy, createdAt, myVote}[]).
// 이미 투표했거나 마감된 투표는 버튼 대신 비율 바로 보여준다 — 그때는 비율만이 아니라 표
// 수까지 함께 보여주고, 가장 많이 받은 선택지와 내가 고른 선택지를 칩으로 표시한다.
export function renderPollList(pollsData, isAdmin) {
  if (pollsData.length === 0) {
    pollListEl.innerHTML = `<p class="pollEmpty">${t("pollEmpty")}</p>`;
    return;
  }
  pollListEl.innerHTML = pollsData.map((p) => {
    const canVote = !p.closed && p.myVote === null;
    const leadCount = Math.max(0, ...p.options.map((_, i) => p.counts[i] ?? 0));

    const optionsHtml = p.options.map((opt, i) => {
      const color = POLL_COLORS[i % POLL_COLORS.length];
      if (canVote) {
        return `<button type="button" class="pollOptionButton" style="--opt: ${color}"` +
          ` data-poll="${p.pollId}" data-option="${i}">${escapeHtml(opt)}</button>`;
      }
      const count = p.counts[i] ?? 0;
      const pct = p.total > 0 ? Math.round((count / p.total) * 100) : 0;
      const mine = p.myVote === i;
      // 동점이면 여럿이 "최다"가 된다 — 표가 하나도 없으면 아무에게도 안 붙인다.
      const lead = leadCount > 0 && count === leadCount;
      return `
        <div class="pollOptionResult${mine ? " myVote" : ""}" style="--opt: ${color}">
          <div class="pollOptionResultFill" style="--pct: ${pct}%"></div>
          <span class="pollOptionResultLabel">${escapeHtml(opt)}</span>
          ${mine ? `<span class="pollChip mine">${t("pollMyVoteBadge")}</span>` : ""}
          ${lead ? `<span class="pollChip lead">${t("pollLeadingBadge")}</span>` : ""}
          <span class="pollOptionResultPct">${pct}%<small>${t("pollOptionVotes", count)}</small></span>
        </div>`;
    }).join("");

    const closeBtn = isAdmin && !p.closed
      ? `<button type="button" class="pollAdminCloseButton" data-poll="${p.pollId}">${t("pollClosePoll")}</button>`
      : "";
    const badge = p.closed
      ? `<span class="pollBadge closedBadge">${t("pollClosedBadge")}</span>`
      : `<span class="pollBadge open">${t("pollOpenBadge")}</span>`;
    const date = pollDateText(p.createdAt);
    const meta = [
      p.createdBy ? t("pollCreatedBy", escapeHtml(p.createdBy)) : "",
      date,
      `<span class="pollMetaTotal">${t("pollTotalVotes", p.total)}</span>`,
    ].filter(Boolean).join(`<span class="dot">·</span>`);

    return `
      <div class="pollCard${p.closed ? " closed" : ""}">
        <div class="pollCardHead">
          <p class="pollQuestion">${escapeHtml(p.question)}</p>
          ${badge}
        </div>
        <p class="pollMeta">${meta}</p>
        <div class="pollOptions">${optionsHtml}</div>
        ${closeBtn}
      </div>`;
  }).join("");
}

export function onPollVoteClick(callback) {
  pollListEl.addEventListener("click", (e) => {
    const btn = e.target.closest(".pollOptionButton");
    if (!btn) return;
    e.stopPropagation();
    callback(btn.dataset.poll, Number(btn.dataset.option));
  });
}

export function onPollAdminClose(callback) {
  pollListEl.addEventListener("click", (e) => {
    const btn = e.target.closest(".pollAdminCloseButton");
    if (!btn) return;
    e.stopPropagation();
    callback(btn.dataset.poll);
  });
}

// ── 리더보드(레벨/랭크전, 사용자 확정) ──────────────────────────────────
// 레벨/랭크 포인트는 프로필에 저장된 값을 서버가 그대로 정렬해 돌려준다 — 다른 값들과
// 같은 클라이언트 신뢰 모델이다(2. 개발/3. 서버 기술 선택.md "신뢰 모델" 참고). 탭
// 전환은 화면 안에서만 일어나는 순수 UI 상태라 main.js에 다시 물어보지 않고, 마지막으로
// 받아 둔 데이터를 여기서 다시 그린다.

let leaderboardTab = "level";
let leaderboardData = null; // 마지막 renderLeaderboard() 호출 값 — 탭 전환 시 다시 쓴다

export function onLeaderboardButtonClick(callback) {
  leaderboardButtonEl.addEventListener("click", (e) => {
    e.stopPropagation();
    callback();
  });
}

export function onLeaderboardClose(callback) {
  leaderboardCloseButtonEl.addEventListener("click", (e) => {
    e.stopPropagation();
    callback();
  });
  // 패널 밖 어두운 곳을 눌러도 닫힌다(다른 창들과 같다).
  leaderboardScreenEl.addEventListener("click", (e) => {
    if (e.target === leaderboardScreenEl) callback();
  });
}

export function showLeaderboard() {
  leaderboardStatusEl.textContent = "";
  leaderboardScreenEl.hidden = false;
}

export function hideLeaderboard() {
  leaderboardScreenEl.hidden = true;
}

export function setLeaderboardStatus(text) {
  leaderboardStatusEl.textContent = text ?? "";
}

for (const tabBtn of leaderboardTabEls) {
  tabBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    leaderboardTab = tabBtn.dataset.tab;
    for (const btn of leaderboardTabEls) btn.classList.toggle("active", btn === tabBtn);
    renderLeaderboardTab();
  });
}

// 현재 / 최대(사용자 요청 — "연승 랭킹, 현재 최대. 랭크전도 현재 최대") — 랭크전 · 연승 탭의 두 번째 줄. 탭을 바꿔도 고른 쪽이
// 남는다(랭크전에서 "최대"를 보다가 연승으로 가면 연승도 "최대"다).
let leaderboardSub = "current";
const leaderboardSubEl = el("leaderboardSub");
leaderboardSubEl.addEventListener("click", (e) => {
  e.stopPropagation();
  const btn = e.target.closest("[data-sub]");
  if (!btn) return;
  leaderboardSub = btn.dataset.sub;
  for (const b of leaderboardSubEl.children) b.classList.toggle("active", b === btn);
  renderLeaderboardTab();
});

// 킬 탭의 기간(사용자 요청 — "킬수 리더보드도 만들어줘: 24시간, 3일, 7일, 1달, 1년, 전체"). 탭을 바꿨다 돌아와도 고른 기간이 남는다.
let leaderboardPeriod = "24h";
const leaderboardPeriodEl = el("leaderboardPeriod");
leaderboardPeriodEl.addEventListener("click", (e) => {
  e.stopPropagation();
  const btn = e.target.closest("[data-period]");
  if (!btn) return;
  leaderboardPeriod = btn.dataset.period;
  for (const b of leaderboardPeriodEl.children) b.classList.toggle("active", b === btn);
  renderLeaderboardTab();
});
// 무기 탭(사용자 요청 — "무기별로 리더보드에 킬수, 사용수 써주고") — 무기 하나씩 서버에 묻는다(무기가 수십 개라 공통 리더보드에
// 싣지 않는다, 3. 서버/leaderboard.py의 weapon_board). 받은 표는 이번에 연 리더보드 동안 담아 둔다(leaderboardData.byWeapon).
// 고른 무기는 이 브라우저에 남는다.
const LB_WEAPON_KEY = "duels.leaderboardWeapon";
const leaderboardWeaponSelectEl = el("leaderboardWeaponSelect");
const lbWeaponIds = () => Object.keys(WEAPONS).filter((id) => !WEAPONS[id].adminOnly);
let leaderboardWeapon = (() => {
  try {
    const saved = localStorage.getItem(LB_WEAPON_KEY);
    if (saved && WEAPONS[saved] && !WEAPONS[saved].adminOnly) return saved;
  } catch { /* 무시 */ }
  return lbWeaponIds()[0] ?? null;
})();
let leaderboardWeaponFetcher = null;
const lbWeaponLoading = new Set();

export function setLeaderboardWeaponFetcher(fn) {
  leaderboardWeaponFetcher = fn;
}

// 무기 고르기 목록 — 슬롯별로 묶고, 언어가 바뀌면 다시 채운다.
function fillLeaderboardWeaponSelect() {
  const ids = lbWeaponIds();
  leaderboardWeaponSelectEl.innerHTML = [1, 2, 3].map((slot) => {
    const opts = ids.filter((id) => WEAPONS[id].slot === slot)
      .map((id) => `<option value="${escapeHtml(id)}"${id === leaderboardWeapon ? " selected" : ""}>${escapeHtml(translateWeaponName(id))}</option>`).join("");
    return opts ? `<optgroup label="${escapeHtml(t("wpSlot", slot))}">${opts}</optgroup>` : "";
  }).join("");
}
fillLeaderboardWeaponSelect();
window.addEventListener("duels:languagechange", fillLeaderboardWeaponSelect);
leaderboardWeaponSelectEl.addEventListener("click", (e) => e.stopPropagation());
leaderboardWeaponSelectEl.addEventListener("keydown", (e) => e.stopPropagation());
leaderboardWeaponSelectEl.addEventListener("change", () => {
  leaderboardWeapon = leaderboardWeaponSelectEl.value;
  try { localStorage.setItem(LB_WEAPON_KEY, leaderboardWeapon); } catch { /* 무시 */ }
  renderLeaderboardTab();
});

// 고른 무기의 표가 아직 없으면 서버에 묻고, 받으면 (그 무기를 아직 보고 있을 때) 다시 그린다.
function ensureLeaderboardWeapon(weaponId) {
  if (!leaderboardData || !weaponId || leaderboardData.byWeapon?.[weaponId] || lbWeaponLoading.has(weaponId) || !leaderboardWeaponFetcher) return;
  lbWeaponLoading.add(weaponId);
  const asked = leaderboardData;
  Promise.resolve(leaderboardWeaponFetcher(weaponId))
    .then((res) => {
      if (leaderboardData !== asked) return; // 그사이 리더보드를 다시 열었다
      leaderboardData.byWeapon = { ...(leaderboardData.byWeapon ?? {}), [weaponId]: res ?? { rows: [], myRank: null, total: 0 } };
      if (leaderboardTab === "weapon" && leaderboardWeapon === weaponId) renderLeaderboardTab();
    })
    .catch((err) => setLeaderboardStatus(err?.message ?? ""))
    .finally(() => {
      lbWeaponLoading.delete(weaponId);
      // 묻는 사이 리더보드를 닫았다 다시 열었으면 그 새 표로 다시 묻는다.
      if (leaderboardData && leaderboardData !== asked && leaderboardTab === "weapon") ensureLeaderboardWeapon(leaderboardWeapon);
    });
}
// 종류(처치 · 사용 · 묶음 · 밟힘 — src/weaponProgress.js의 progressKind)에 맞는 글자.
const lbWeaponLabels = (weaponId) => progressLabels(progressKind(weaponId));
const lbWeaponCount = (weaponId, n) => t(lbWeaponLabels(weaponId).count, lbNum(n, 1e6));

// 무기 리더보드 매일 보상(config.js의 WEAPON_BOARD_REWARDS — 판정 · 지급은 3. 서버/weapon_rewards.py) — 등수별 보석과 다음 지급 시각.
function weaponRewardFor(rank) {
  if (!Number.isInteger(rank) || rank < 1) return 0;
  return WEAPON_BOARD_REWARDS.table.find((row) => rank <= row.upto)?.gems ?? 0;
}
// 다음 낮 12시(한국 시간 — 서머타임이 없어 늘 UTC+9, 곧 UTC 03:00).
function nextWeaponRewardAt(now = Date.now()) {
  const d = new Date(now);
  const at = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), WEAPON_BOARD_REWARDS.hourKst - 9, 0, 0);
  return at > now ? at : at + 86400000;
}
const lbRewardGemHtml = (gems) => (gems > 0 ? `<span class="lbRewardGem" title="${escapeHtml(t("leaderboardRewardChipTip", WEAPON_BOARD_REWARDS.hourKst))}">${gemPriceHtml(gems)}</span>` : "");
// 보상 표(마우스를 올리면) — "1위 100 · 2위 50 · …".
function weaponRewardTableText() {
  let from = 1;
  return WEAPON_BOARD_REWARDS.table.map((row) => {
    const label = row.upto === from ? t("leaderboardRewardRank", row.upto) : t("leaderboardRewardRange", from, row.upto);
    from = row.upto + 1;
    return `${label} ${row.gems}`;
  }).join(" · ");
}
const leaderboardRewardStatEl = el("leaderboardRewardStat");
const leaderboardRewardTimeEl = el("leaderboardRewardTime");
setInterval(() => {
  if (leaderboardScreenEl.hidden || leaderboardTab !== "weapon") return;
  leaderboardRewardTimeEl.textContent = formatCountdown(nextWeaponRewardAt() - Date.now());
}, 1000);

const LB_PERIOD_LABEL = { "24h": "leaderboardPeriod24h", "3d": "leaderboardPeriod3d", "7d": "leaderboardPeriod7d", "30d": "leaderboardPeriod30d", "365d": "leaderboardPeriod365d", all: "leaderboardPeriodAll" };

// 지금 보는 목록 — 탭 × 현재/최대(킬은 × 기간). rows · my는 서버 응답(leaderboard.py의 get_leaderboard)의 칸 이름이거나, 응답에서
// 꺼내는 함수다.
const LB_VIEWS = {
  kills: {
    rows: (d) => d.byKills?.[leaderboardPeriod], my: (d) => d.myKillsRank?.[leaderboardPeriod],
    tier: "leaderboardColLevel", value: "leaderboardColKills",
  },
  weapon: {
    rows: (d) => d.byWeapon?.[leaderboardWeapon]?.rows, my: (d) => d.byWeapon?.[leaderboardWeapon]?.myRank,
    tier: "leaderboardColLevel", value: () => lbWeaponLabels(leaderboardWeapon).col,
  },
  level: { rows: "byLevel", my: "myLevelRank", tier: "leaderboardColLevel", value: "leaderboardColExp" },
  rank: { rows: "byRank", my: "myRankRank", tier: "leaderboardColTier", value: "leaderboardColPoints" },
  rankBest: { rows: "byRankMax", my: "myRankMaxRank", tier: "leaderboardColBestTier", value: "leaderboardColBestPoints" },
  streak: { rows: "byStreak", my: "myStreakRank", tier: "leaderboardColLevel", value: "leaderboardColStreak" },
  streakBest: { rows: "byStreakBest", my: "myStreakBestRank", tier: "leaderboardColLevel", value: "leaderboardColBestStreak" },
};
function leaderboardView() {
  if (leaderboardTab === "level" || leaderboardTab === "kills" || leaderboardTab === "weapon") return leaderboardTab;
  return leaderboardSub === "best" ? `${leaderboardTab}Best` : leaderboardTab;
}
const STREAK_COLOR = "#ff7a2a";
const KILL_COLOR = "#ff5f6d";
const WEAPON_COLOR = "#7ee0ff";
const KILL_ICON_SVG = `<svg class="lbKillIcon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="7.2" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="M12 1.8v5M12 17.2v5M1.8 12h5M17.2 12h5" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/><circle cx="12" cy="12" r="2.2" fill="currentColor"/></svg>`;

// 시상대 메달 색(1·2·3위) — 금·은·동.
const LEADERBOARD_MEDALS = ["#ffd166", "#cfd8e3", "#d08a4a"];

// 리더보드 랭크 탭의 한 행에 보여줄 등급 — PRO_RANK_CUTOFF(지금 500) 밖인데 RP만 3600
// 이상이면(사용자 확정 — 처음 "상위 100위까지만 프로", 지금 "프로는 상위 500위까지") 프로 대신 그 바로 아래 단계인 "듀얼
// 5"(듀얼의 마지막 단계, 사용자 확정 — "신화, 마스터, 듀얼은 5티어까지 있어")로 눌러
// 보여준다. 본인 뱃지(getRankInfo 그대로 쓰는 랭크전 패널)는 이 캡을 타지 않는다 —
// 리더보드/시즌 최종 결과에만 적용하기로 확정했다(ranks.js의 PRO_RANK_CUTOFF 주석 참고).
// 라벨과 함께 등급 이름도 돌려주는 이유는, 칩 색(RANK_COLORS)이 눌러 보여주는 등급과
// 어긋나면 안 되기 때문이다 — "듀얼 5"로 눌렸으면 색도 듀얼 색이어야 한다. 5000점 이상 · 상위 100위는 엘리트로
// 올려 보여준다(같은 getDisplayRankInfo).
function leaderboardRankDisplay(rankPoints, position) {
  // 판단은 ranks.js의 getDisplayRankInfo 한 곳에 모아 둔다 — 예전엔 이 함수가 "프로인데
  // 100위 밖이면 듀얼 5" 규칙을 따로 들고 있어서, 랭크전 패널에 같은 규칙을 넣을 때
  // 두 곳이 어긋날 수 있었다.
  const info = getDisplayRankInfo(rankPoints, position);
  return { rank: info.rank, label: translateRankLabel(info.rank, info.division) };
}

// 점수를 읽기 좋게 — 숫자는 천 단위 쉼표, 아주 큰 랭크 포인트(문자열 · BigInt)는 그대로.
const fmtScore = (v) => (typeof v === "number" ? v.toLocaleString() : String(v));

// 리더보드의 레벨 칩 — 작은 레벨 배지 + "Lv.숫자"(0. 설계/3. 레벨 시스템.md "레벨 표시").
// 천만이 넘는 레벨은 칸에 다 안 들어가 1.2B · 1Q처럼 줄이고(사용자 지적 — "레벨이 너무 높으면 잘리는 문제"), 전체 숫자는
// 마우스를 올리면 뜬다.
function levelChipHtml(level) {
  const n = Number(level) || 1;
  const full = formatLevelFull(n);
  return `<span class="lbLevelChip lvPill" data-lv="${levelTierOf(n)}" title="Lv.${full}">${levelBadgeHtml(n, 18)}${escapeHtml(t("leaderboardLevelCol", lbNum(n)))}</span>`;
}

// 큰 숫자(레벨 · 경험치 · 연승 · 차이) — from부터 1.2M · 3.4B · 1Q처럼 줄인다(그 아래는 쉼표). 관리자 계정처럼 천조 단위가
// 되면 끊을 데 없는 긴 숫자가 칸을 밀어내 리더보드 시상대 윗부분이 잘리고, "내 순위" 카드 · 프로필의 숫자가 칸 밖으로
// 나가거나 한 글자씩 세로로 쌓였다(사용자 지적 — "레벨이 너무 높으면 잘리는 문제", "연승도 마찬가지로"). 좁은 자리일수록
// from을 낮춘다. 전체 숫자는 그 자리의 title(마우스를 올리면 뜬다)에 둔다.
function bigNum(n, from = 1e7) {
  const v = Math.max(0, Number(n) || 0);
  return v >= from ? formatLevelCompact(v) : Math.floor(v).toLocaleString();
}
const lbNum = bigNum;

// 한 사람의 "값" 두 칸(등급 칸 · 점수 칸) — 순위표 한 줄, 내 순위 카드가 같은 함수를 쓴다.
//   랭크 탭: 랭크 엠블럼 칩 / RP + 다음 단계까지의 가는 진행 막대(칩 색)
//   레벨 탭: 레벨 칩 / 경험치 "지금 / 필요" + 다음 레벨까지의 막대
// 막대를 "1위 대비"가 아니라 "다음 단계까지"로 그리는 이유: 1위의 점수가 터무니없이 크면(관리자 계정) 나머지가 전부
// 빈 막대가 된다.
function leaderboardCells(row) {
  const view = leaderboardView();
  // 킬 — 등급 칸은 레벨, 점수 칸은 조준선 + 처치 수(아래에 기간). 막대는 1위 대비를 로그로 — 1위가 터무니없이 많아도 다른
  // 사람 막대가 다 비지 않는다.
  if (view === "kills") {
    const top = Math.max(1, (LB_VIEWS.kills.rows(leaderboardData) ?? [])[0]?.kills ?? 1);
    const pct = Math.min(100, (Math.log1p(row.kills) / Math.log1p(top)) * 100);
    return {
      chip: KILL_COLOR,
      tier: levelChipHtml(row.level),
      score: `<span class="lbScoreNum lbKillNum">${KILL_ICON_SVG}<b class="lbRp" title="${escapeHtml(Number(row.kills).toLocaleString())}">${escapeHtml(t("leaderboardKillsCount", lbNum(row.kills, 1e6)))}</b><small>${escapeHtml(t(LB_PERIOD_LABEL[leaderboardPeriod]))}</small></span>` +
        `<span class="lbScoreBar"><i style="width: ${pct.toFixed(1)}%"></i></span>`,
    };
  }
  // 무기 — 등급 칸은 레벨, 점수 칸은 처치 수 또는 쓴 횟수(아래에 무기 이름). 막대는 킬과 같이 1위 대비를 로그로.
  if (view === "weapon") {
    const top = Math.max(1, (LB_VIEWS.weapon.rows(leaderboardData) ?? [])[0]?.count ?? 1);
    const pct = Math.min(100, (Math.log1p(row.count) / Math.log1p(top)) * 100);
    return {
      chip: WEAPON_COLOR,
      tier: levelChipHtml(row.level),
      score: `<span class="lbScoreNum lbWeaponNum"><b class="lbRp" title="${escapeHtml(Number(row.count).toLocaleString())}">${escapeHtml(lbWeaponCount(leaderboardWeapon, row.count))}</b>${lbRewardGemHtml(weaponRewardFor(row.rank)) || `<small>${escapeHtml(translateWeaponName(leaderboardWeapon))}</small>`}</span>` +
        `<span class="lbScoreBar"><i style="width: ${pct.toFixed(1)}%"></i></span>`,
    };
  }
  // 연승 — 등급 칸은 레벨, 점수 칸은 불꽃 + 연승 수. 아래 막대는 "지금 연승이 그 사람의 최고 기록에 얼마나 다가갔나"다.
  if (view === "streak" || view === "streakBest") {
    const best = view === "streakBest";
    const value = best ? row.bestWinStreak : row.winStreak;
    const sub = best ? t("leaderboardStreakNowSub", lbNum(row.winStreak, 1e6)) : t("leaderboardStreakBestSub", lbNum(row.bestWinStreak, 1e6));
    const pct = row.bestWinStreak > 0 ? Math.min(100, (row.winStreak / row.bestWinStreak) * 100) : 0;
    return {
      chip: STREAK_COLOR,
      tier: levelChipHtml(row.level),
      score: `<span class="lbScoreNum lbStreakNum">${STREAK_FLAME_SVG}<b class="lbRp" title="${escapeHtml(Number(value).toLocaleString())}">${escapeHtml(t("leaderboardStreakCount", lbNum(value, 1e6)))}</b><small>${escapeHtml(sub)}</small></span>` +
        `<span class="lbScoreBar"><i style="width: ${pct.toFixed(1)}%"></i></span>`,
    };
  }
  // 랭크전 "최대" — 역대 최고 점수와 그 점수의 등급. 그때의 등수는 남지 않아 점수만으로 정한다(엘리트 · 등수 눌림 없음).
  if (view === "rankBest") {
    const info = getRankInfo(row.maxRankPoints);
    const progress = getRankProgress(row.maxRankPoints);
    const pct = Math.max(0, Math.min(100, Number(progress.percent) || 0));
    return {
      chip: RANK_COLORS[info.rank] ?? RANK_COLORS.브론즈,
      tier: rankChipHtml(info.rank, translateRankLabel(info.rank, info.division)),
      score: `<span class="lbScoreNum"><b class="lbRp">${fmtScore(row.maxRankPoints)}</b><small>RP</small></span>` +
        `<span class="lbScoreBar"><i style="width: ${pct.toFixed(1)}%"></i></span>`,
    };
  }
  if (leaderboardTab === "level") {
    const need = expToNext(row.level);
    const pct = need > 0 ? Math.max(0, Math.min(100, (row.exp / need) * 100)) : 0;
    return {
      chip: "var(--accent)",
      tier: levelChipHtml(row.level),
      score: `<span class="lbScoreNum"><b class="lbRp">${lbNum(row.exp)}</b><small>/ ${lbNum(need)}</small></span>` +
        `<span class="lbScoreBar"><i style="width: ${pct.toFixed(1)}%"></i></span>`,
    };
  }
  const display = leaderboardRankDisplay(row.rankPoints, row.rank);
  const progress = getDisplayRankProgress(row.rankPoints, row.rank);
  const pct = Math.max(0, Math.min(100, Number(progress.percent) || 0));
  return {
    chip: RANK_COLORS[display.rank] ?? RANK_COLORS.브론즈,
    elite: display.rank === ELITE.rank,
    tier: rankChipHtml(display.rank, display.label),
    score: `<span class="lbScoreNum"><b class="lbRp">${fmtScore(row.rankPoints)}</b><small>RP</small></span>` +
      `<span class="lbScoreBar"><i style="width: ${pct.toFixed(1)}%"></i></span>`,
  };
}

const meChipHtml = () => `<span class="lbMeChip">${t("leaderboardMe")}</span>`;

// ── 세련되게 (사용자 요청 — "리더보드랑 패치 노트도 훨씬 더 세련되게") ─────────────
// 아바타 — 이름 첫 글자를 이름에서 뽑은 색의 원 안에. 사진이 없는 게임이라, 이름만 늘어선
// 목록보다 사람이 보인다. 색은 이름의 해시라 같은 사람은 언제 봐도 같은 색이다.
function avatarHtml(username, size = "") {
  let h = 0;
  for (const ch of username) h = (h * 31 + ch.codePointAt(0)) >>> 0;
  const hue = h % 360;
  const initial = [...username][0]?.toUpperCase() ?? "?";
  // 그 사람의 테두리(시즌 프로 · 엘리트) — 모르면 서버에 묻고 답이 오면 그 자리에서 고친다(src/clubTag.js).
  const frame = frameOf(username);
  return `<span class="lbAvatar${size ? ` ${size}` : ""}${frame ? " framed" : ""}" style="--hue: ${hue}" data-frame-user="${escapeHtml(username)}" aria-hidden="true">${escapeHtml(initial)}${frameHtml(frame)}</span>`;
}

// 1위 머리 위의 왕관.
const LB_CROWN_SVG = `<svg class="lbCrown" viewBox="0 0 40 24" aria-hidden="true">
  <defs><linearGradient id="lbCrownGrad" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0%" stop-color="#fff3c4"/><stop offset="55%" stop-color="#ffd166"/><stop offset="100%" stop-color="#b8862f"/>
  </linearGradient></defs>
  <path d="M3 20 L5 6 L13 13 L20 2 L27 13 L35 6 L37 20 Z" fill="url(#lbCrownGrad)" stroke="#7a5512" stroke-width="1.2" stroke-linejoin="round"/>
  <rect x="3" y="19" width="34" height="4" rx="1.5" fill="#e8b84d" stroke="#7a5512" stroke-width="1"/>
  <circle cx="20" cy="2.6" r="2.2" fill="#ff5f7a"/><circle cx="5" cy="6" r="1.8" fill="#7dd3fc"/><circle cx="35" cy="6" r="1.8" fill="#7dd3fc"/>
</svg>`;

// 1위 아바타를 두르는 월계관 — 원(반지름 46) 둘레에 잎을 아래에서 위로 일곱 장씩, 좌우 거울상으로.
const LB_LAUREL_SVG = (() => {
  const leaves = [];
  for (let i = 0; i < 7; i++) {
    const a = ((238 - i * 19) * Math.PI) / 180; // 왼쪽 아래(238°)에서 왼쪽 위(124°)로 — 수학 각(y가 위)
    const x = 60 + Math.cos(a) * 46, y = 60 - Math.sin(a) * 46;
    // 위로 올라가는 진행 방향의 화면 각(SVG는 y가 아래, 시계 방향이 +). 바깥 잎은 거기서 바깥으로, 안쪽 잎은 안으로 기운다.
    const tangent = (Math.atan2(Math.cos(a), Math.sin(a)) * 180) / Math.PI;
    const size = 1 - i * 0.07;
    const leaf = (tilt, k) => `<ellipse cx="0" cy="0" rx="${(11 * size * k).toFixed(1)}" ry="${(4.4 * size * k).toFixed(1)}" ` +
      `transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${(tangent + tilt).toFixed(1)}) translate(${(9 * size * k).toFixed(1)} 0)"/>`;
    leaves.push(leaf(-32, 1), leaf(30, 0.72));
  }
  const branch = `<path d="M35.6 99 A46 46 0 0 1 34.3 21.9" fill="none" stroke="url(#lbLaurelGrad)" stroke-width="2" stroke-linecap="round"/>${leaves.join("")}`;
  return `<svg class="lbLaurel" viewBox="0 0 120 120" aria-hidden="true">` +
    `<defs><linearGradient id="lbLaurelGrad" x1="0" y1="0" x2="0" y2="1">` +
    `<stop offset="0%" stop-color="#fff3c4"/><stop offset="55%" stop-color="#ffd166"/><stop offset="100%" stop-color="#a8752a"/></linearGradient></defs>` +
    `<g fill="url(#lbLaurelGrad)">${branch}<g transform="translate(120 0) scale(-1 1)">${branch}</g></g></svg>`;
})();

// 시상대 한 자리(1 ~ 3위) — 위에 사람(아바타 · 이름 · 엠블럼/레벨 · 점수), 아래에 등수가 새겨진 단상. 단상 높이는
// 등수마다 다르다(style.css의 --ph). 랭크 탭에서는 **랭크 엠블럼**(프로필과 같은 그림)을 크게 세운다.
function leaderboardPodiumHtml(row, place, mine) {
  let badge;
  let score;
  const view = leaderboardView();
  if (view === "kills") {
    // 킬 — 엠블럼 자리에 큰 조준선과 처치 수, 아래 줄은 레벨 · 기간.
    badge = `<span class="lbPodiumKills" title="${escapeHtml(Number(row.kills).toLocaleString())}">${KILL_ICON_SVG}<b>${lbNum(row.kills, 1e5)}</b><small>${escapeHtml(t("leaderboardKillsUnit"))}</small></span>`;
    score = `<small>Lv.${escapeHtml(lbNum(row.level))} · ${escapeHtml(t(LB_PERIOD_LABEL[leaderboardPeriod]))}</small>`;
  } else if (view === "weapon") {
    // 무기 — 엠블럼 자리에 큰 수(처치 · 사용), 아래 줄은 레벨 · 무기 이름.
    badge = `<span class="lbPodiumKills lbPodiumWeapon" title="${escapeHtml(Number(row.count).toLocaleString())}"><b>${lbNum(row.count, 1e5)}</b><small>${escapeHtml(t(progressKind(leaderboardWeapon) === "kills" ? "leaderboardKillsUnit" : "leaderboardWeaponUsesUnit"))}</small></span>`;
    score = `<small>Lv.${escapeHtml(lbNum(row.level))} · ${escapeHtml(translateWeaponName(leaderboardWeapon))}</small>${lbRewardGemHtml(weaponRewardFor(row.rank))}`;
  } else if (view === "streak" || view === "streakBest") {
    // 연승 — 엠블럼 자리에 큰 불꽃과 연승 수.
    const best = view === "streakBest";
    const value = best ? row.bestWinStreak : row.winStreak;
    badge = `<span class="lbPodiumStreak${value >= 5 ? " hot" : ""}" title="${escapeHtml(Number(value).toLocaleString())}">${STREAK_FLAME_SVG}<b>${lbNum(value, 1e5)}</b><small>${escapeHtml(t("leaderboardStreakUnit"))}</small></span>`;
    score = `<small>${escapeHtml(best ? t("leaderboardStreakNowSub", lbNum(row.winStreak, 1e6)) : t("leaderboardStreakBestSub", lbNum(row.bestWinStreak, 1e6)))}</small>`;
  } else if (view === "rankBest") {
    const info = getRankInfo(row.maxRankPoints);
    badge = `<span class="lbPodiumEmblem">${rankEmblemSvg(info.rank, info.division, { size: place === 1 ? 96 : 72, id: `lbp${place}` })}</span>` +
      `<span class="lbPodiumTier" style="--chip: ${RANK_COLORS[info.rank] ?? RANK_COLORS.브론즈}">${escapeHtml(translateRankLabel(info.rank, info.division))}</span>`;
    score = `<b class="lbRp">${fmtScore(row.maxRankPoints)}</b><small>RP</small>`;
  } else if (leaderboardTab === "rank") {
    const info = getDisplayRankInfo(row.rankPoints, row.rank);
    badge = `<span class="lbPodiumEmblem">${rankEmblemSvg(info.rank, info.division, { size: place === 1 ? 96 : 72, id: `lbp${place}` })}</span>` +
      `<span class="lbPodiumTier" style="--chip: ${RANK_COLORS[info.rank] ?? RANK_COLORS.브론즈}">${escapeHtml(translateRankLabel(info.rank, info.division))}</span>`;
    score = `<b class="lbRp">${fmtScore(row.rankPoints)}</b><small>RP</small>`;
  } else {
    const need = expToNext(row.level);
    const pct = need > 0 ? Math.max(0, Math.min(100, (row.exp / need) * 100)) : 0;
    // 레벨 엠블럼(src/levelBadge.js) — 엠블럼 안 숫자는 짧게(1Q), 아래 줄에 전체 숫자를 쉼표마다 끊을 수 있게 적는다.
    // 예전 육각 메달은 칸 크기가 정해져 있어 긴 레벨이 잘렸다(사용자 지적).
    const full = formatLevelFull(row.level);
    badge = `<span class="lbPodiumLevelBadge">${levelBadgeHtml(row.level, place === 1 ? 92 : 72)}</span>` +
      (row.level >= 10000 ? `<span class="lbPodiumLevelFull" data-lv="${levelTierOf(row.level)}">Lv.${full.replace(/,/g, ",<wbr>")}</span>` : "") +
      `<span class="lbExpTrack" title="${row.exp} / ${need}"><span class="lbExpFill" style="width: ${pct.toFixed(1)}%"></span></span>`;
    score = `<b class="lbRp">${lbNum(row.exp)}</b><small>/ ${lbNum(need)} EXP</small>`;
  }
  return `
    <div class="lbPodium place${place}${mine ? " mine" : ""}" data-user="${escapeHtml(row.username)}" style="--medal: ${LEADERBOARD_MEDALS[place - 1]}">
      <div class="lbPodiumWho">
        <span class="lbPodiumAvatar">${place === 1 ? LB_LAUREL_SVG + LB_CROWN_SVG : ""}${avatarHtml(row.username, "big")}</span>
        <span class="lbPodiumName">${nameHtml(row.username)}${mine ? meChipHtml() : ""}</span>
        ${badge}
        <span class="lbPodiumScore">${score}</span>
      </div>
      <div class="lbPillar" aria-hidden="true"><b>${place}</b></div>
    </div>`;
}

// data: 서버 GET /api/leaderboard 응답 그대로
// ({byLevel, myLevelRank, byRank, myRankRank, totalPlayers}). myUsername은 내 행을
// 강조 표시하는 데만 쓴다.
export function renderLeaderboard(data, myUsername) {
  leaderboardData = { ...data, myUsername };
  renderLeaderboardTab();
}

function renderLeaderboardTab() {
  if (!leaderboardData) return;
  const { totalPlayers, myUsername } = leaderboardData;
  const view = leaderboardView();
  const spec = LB_VIEWS[view];
  const isRank = view === "rank"; // 엘리트 기준선 · 등수로 정하는 등급은 "현재 랭크"에만 있다
  const isStreak = view === "streak" || view === "streakBest";
  const isKills = view === "kills";
  const isWeapon = view === "weapon";
  const pick = (key) => (typeof key === "function" ? key(leaderboardData) : leaderboardData[key]);
  const rows = pick(spec.rows) ?? []; // 옛 서버 응답엔 새 목록이 없다 — 빈 목록으로
  const myRank = pick(spec.my) ?? null;
  // 무기 탭 — 고른 무기의 표가 아직 없으면 묻는다(받으면 다시 그린다). 그동안은 "불러오는 중".
  const weaponLoading = isWeapon && !leaderboardData.byWeapon?.[leaderboardWeapon];
  if (isWeapon) ensureLeaderboardWeapon(leaderboardWeapon);

  leaderboardPanelEl.dataset.tab = leaderboardTab; // 탭마다 표 머리 · 시즌 칸 · 현재/최대 줄이 달라진다(style.css)
  leaderboardPanelEl.dataset.view = view;
  leaderboardTotalEl.textContent = fmtScore(totalPlayers ?? 0);
  leaderboardColTierEl.textContent = t(spec.tier);
  leaderboardColValueEl.textContent = t(typeof spec.value === "function" ? spec.value() : spec.value);
  if (isWeapon) {
    leaderboardRewardTimeEl.textContent = formatCountdown(nextWeaponRewardAt() - Date.now());
    leaderboardRewardStatEl.title = t("leaderboardRewardTip", WEAPON_BOARD_REWARDS.hourKst, weaponRewardTableText());
  }

  // 상위 3명은 시상대 무대에, 4위 이하는 순위표에(사용자 요청 — "훨씬 고퀄하게"). 3명이 안 되면 있는 사람만 세운다.
  leaderboardPodiumEl.innerHTML = rows.slice(0, 3)
    .map((row, i) => leaderboardPodiumHtml(row, i + 1, row.username === myUsername))
    .join("");

  if (rows.length === 0) {
    leaderboardListEl.innerHTML = `<p class="leaderboardEmpty">${t(weaponLoading ? "leaderboardLoading" : isWeapon ? "leaderboardWeaponEmpty" : isKills ? "leaderboardKillsEmpty" : isStreak ? "leaderboardStreakEmpty" : "leaderboardEmpty")}</p>`;
  } else if (rows.length <= 3) {
    leaderboardListEl.innerHTML = ""; // 셋 이하면 전부 시상대에 섰다
  } else {
    let eliteLine = false;
    leaderboardListEl.innerHTML = rows.slice(3).map((row, i) => {
      const mine = row.username === myUsername;
      const cells = leaderboardCells(row);
      // 랭크 탭 — 100위와 101위 사이에 엘리트 기준선을 한 번 긋는다(0. 설계/4. 랭크 시스템.md "엘리트").
      let divider = "";
      if (isRank && !eliteLine && row.rank > ELITE.cutoff) {
        eliteLine = true;
        divider = `<div class="lbDivider"><span>${escapeHtml(t("leaderboardEliteLine", ELITE.cutoff))}</span></div>`;
      }
      // --i는 줄이 차례로 나타나는 지연용 — 500등까지 있는 랭크 탭에서 끝까지 기다리지 않도록 상한을 둔다.
      return `${divider}
        <div class="leaderboardRow${mine ? " mine" : ""}${row.rank <= 10 ? " top10" : ""}${cells.elite ? " elite" : ""}" data-user="${escapeHtml(row.username)}" style="--i: ${Math.min(i, 14)}; --chip: ${cells.chip}">
          <span class="leaderboardRank"><b>${row.rank}</b></span>
          <span class="leaderboardName">${avatarHtml(row.username)}${nameHtml(row.username)}${mine ? meChipHtml() : ""}</span>
          <span class="lbTier">${cells.tier}</span>
          <span class="lbScore">${cells.score}</span>
        </div>`;
    }).join("");
  }
  leaderboardListWrapEl.scrollTop = 0; // 탭을 바꿨으면 맨 위에서 다시 본다

  // 내 순위 카드 — 큰 등수 · 상위 몇 % · 내 등급과 점수 · 바로 앞 사람과의 차이. 내가 목록 안에 없으면(순위 밖)
  // 순위 문구만 둔다.
  const myRow = rows.find((r) => r.username === myUsername);
  if (myRank && myRow) {
    const top = Math.max(1, Math.ceil((myRank / Math.max(1, totalPlayers)) * 100));
    const cells = leaderboardCells(myRow);
    // 바로 앞 사람(1위면 바로 뒤 사람)과의 차이 — 얼마나 더 벌면 한 칸 오르는지가 보인다.
    const rival = rows.find((r) => r.rank === (myRank === 1 ? 2 : myRank - 1));
    let gap = "";
    if (rival) {
      const [hi, lo] = myRank === 1 ? [myRow, rival] : [rival, myRow];
      if (isRank) {
        gap = t("leaderboardGapRp", rival.rank, fmtScore(rankPointsGap(hi.rankPoints, lo.rankPoints)));
      } else if (view === "rankBest") {
        gap = t("leaderboardGapRp", rival.rank, fmtScore(rankPointsGap(hi.maxRankPoints, lo.maxRankPoints)));
      } else if (isStreak) {
        const key = view === "streakBest" ? "bestWinStreak" : "winStreak";
        gap = t("leaderboardGapStreak", rival.rank, lbNum(hi[key] - lo[key]));
      } else if (isKills) {
        gap = t("leaderboardGapKills", rival.rank, lbNum(hi.kills - lo.kills));
      } else if (isWeapon) {
        gap = t("leaderboardGapWeapon", rival.rank, lbWeaponCount(leaderboardWeapon, hi.count - lo.count));
      } else if (hi.level !== lo.level) {
        gap = t("leaderboardGapLevel", rival.rank, lbNum(hi.level - lo.level));
      } else {
        gap = t("leaderboardGapExp", rival.rank, lbNum(hi.exp - lo.exp));
      }
    }
    leaderboardMyRankEl.innerHTML =
      `<div class="lbMyPos"><small>${escapeHtml(t("leaderboardMyPos"))}</small>` +
        `<span><b>#${myRank}</b><i>/ ${fmtScore(totalPlayers)}</i></span></div>` +
      `<div class="lbMyInfo" style="--chip: ${cells.chip}">` +
        `<div class="lbMyLine">${avatarHtml(myRow.username)}<span class="lbMyName">${nameHtml(myRow.username)}</span>` +
          `<span class="lbMyTop">${escapeHtml(t("leaderboardTopPercent", top))}</span></div>` +
        `<div class="lbMyLine">${cells.tier}<span class="lbScore">${cells.score}</span></div>` +
        // 아랫줄 — 앞 사람과의 차이 + "내 위치로"(내 줄이 순위표, 곧 4위 아래에 있을 때만).
        (isWeapon && weaponRewardFor(myRank) > 0
          ? `<p class="lbMyReward">${escapeHtml(t("leaderboardRewardMine", WEAPON_BOARD_REWARDS.hourKst))} ${gemPriceHtml(weaponRewardFor(myRank))}</p>` : "") +
        `<div class="lbMyFoot">` +
          (gap ? `<p class="lbMyGap${myRank === 1 ? " lead" : ""}">${escapeHtml(gap)}</p>` : "<span></span>") +
          (myRank > 3 ? `<button type="button" class="lbJump">` +
            `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 2v9M4 7.5l4 4 4-4M3 14h10" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>` +
            `<span>${escapeHtml(t("leaderboardJump"))}</span></button>` : "") +
        `</div>` +
      `</div>`;
    leaderboardMyRankEl.classList.add("hasCard");
  } else {
    leaderboardMyRankEl.textContent = myRank
      ? t("leaderboardMyRank", myRank, totalPlayers)
      : t(weaponLoading ? "leaderboardLoading" : isWeapon ? "leaderboardWeaponUnranked" : isKills ? "leaderboardKillsUnranked" : isStreak ? "leaderboardStreakUnranked" : "leaderboardMyRankUnranked");
    leaderboardMyRankEl.classList.remove("hasCard");
  }
}

// "내 위치로" — 순위표를 내 줄이 가운데 오도록 굴리고 그 줄을 한 번 번쩍인다. 카드는 그릴 때마다 통째로 바뀌므로
// 버튼이 아니라 카드에 한 번만 건다.
leaderboardMyRankEl.addEventListener("click", (e) => {
  if (!e.target.closest?.(".lbJump")) return;
  e.stopPropagation();
  const row = leaderboardListEl.querySelector(".leaderboardRow.mine");
  if (!row) return;
  const top = row.offsetTop - leaderboardListWrapEl.clientHeight / 2 + row.offsetHeight / 2;
  leaderboardListWrapEl.scrollTo({ top: Math.max(0, top), behavior: "smooth" });
  row.classList.remove("ping");
  void row.offsetWidth;
  row.classList.add("ping");
});

// **굵게**와 `코드` 정도만 지원한다 — CHANGELOG.md가 실제로 쓰는 마크다운 문법이 이 둘뿐이다.
function inlineMarkdown(text) {
  return escapeHtml(text)
    .replace(/\*\*(.+?)\*\*/g, "<b>$1</b>")
    .replace(/`([^`]+)`/g, "<code>$1</code>");
}

// CHANGELOG.md를 화면에 그릴 HTML로 옮긴다. "## [미출시]"와 그 위 안내문은 아직 정식
// 릴리스가 아니라서 플레이어에게 보여줄 게 아니므로, 첫 "## [x.y.z]" 버전 섹션부터만 쓴다.
// 분류 이름 → 색 클래스(사용자 요청 — "패치노트도 세련되게"). 한글판·영문판 CHANGELOG를
// 모두 받으므로 양쪽 낱말을 함께 적어 둔다 — 못 찾으면 색 없는 기본 칩으로 뜬다.
const PATCH_CATEGORY_CLASS = {
  "추가": "add", "Added": "add",
  "변경": "change", "Changed": "change",
  "밸런스": "balance", "Balance": "balance",
  "수정": "fix", "Fixed": "fix",
  "제거": "remove", "Removed": "remove",
};

// ── CHANGELOG 읽기 (세련되게 — 사용자 요청 "패치 노트도 훨씬 더 세련되게") ─────────────
// 예전 렌더러는 **한 줄씩** 그렸다. 그래서
//   - 굵은 글씨가 줄을 건너면(`**박힌 둥근\n전구 28개**`) 별표가 그대로 보였고,
//   - 들여쓴 하위 항목("  - 보석: …")을 몰라 "- " 글자째 문단에 이어 붙였고,
//   - 표("| 칸 | 소리 |")를 몰라 세로줄을 글자로 늘어놨다.
// 이제 먼저 **구조**(버전 → 분류 → 항목 나무 → 글·표)로 읽은 뒤 그린다. 굵게 처리는 항목의
// 글을 다 모은 다음 한 번에 하므로 줄바꿈과 무관하다.
function parseChangelog(markdown) {
  const firstVersionIdx = markdown.search(/^## \[\d+\.\d+\.\d+\]/m);
  const body = firstVersionIdx >= 0 ? markdown.slice(firstVersionIdx) : markdown;
  const versions = [];
  let version = null;
  let category = null;
  let stack = []; // [{ indent, item }] — 들여쓰기로 부모를 찾는다
  let lastItem = null;
  let lastWasTable = false;

  const newItem = (text) => ({ parts: [{ type: "text", text }], children: [] });

  for (const rawLine of body.split("\n")) {
    const line = rawLine.replace(/\s+$/, "");
    if (line.startsWith("## ")) {
      const heading = line.slice(3);
      const m = /^\[([^\]]+)\]\s*[—-]\s*(.+)$/.exec(heading);
      version = { version: m ? m[1] : heading.replace(/^\[|\]$/g, ""), date: m ? m[2] : "", categories: [] };
      versions.push(version);
      category = null; stack = []; lastItem = null; lastWasTable = false;
      continue;
    }
    if (!version) continue;
    if (line.startsWith("### ")) {
      const name = line.slice(4).trim();
      category = { name, cls: PATCH_CATEGORY_CLASS[name] ?? "", items: [] };
      version.categories.push(category);
      stack = []; lastItem = null; lastWasTable = false;
      continue;
    }
    const li = /^(\s*)[-*] (.*)$/.exec(line);
    if (li) {
      if (!category) { category = { name: "", cls: "", items: [] }; version.categories.push(category); }
      const indent = li[1].length;
      const item = newItem(li[2]);
      while (stack.length && stack[stack.length - 1].indent >= indent) stack.pop();
      if (stack.length) stack[stack.length - 1].item.children.push(item);
      else category.items.push(item);
      stack.push({ indent, item });
      lastItem = item;
      lastWasTable = false;
      continue;
    }
    const tr = /^\s*\|(.*)\|\s*$/.exec(line);
    if (tr && lastItem) {
      const cells = tr[1].split("|").map((c) => c.trim());
      if (cells.every((c) => /^:?-{2,}:?$/.test(c))) continue; // 머리줄 밑 구분선
      const parts = lastItem.parts;
      if (lastWasTable && parts[parts.length - 1].type === "table") parts[parts.length - 1].rows.push(cells);
      else parts.push({ type: "table", rows: [cells] });
      lastWasTable = true;
      continue;
    }
    if (!line.trim()) { lastWasTable = false; continue; }
    if (lastItem) {
      // 이어지는 줄 — 표 다음이면 새 글 덩어리, 아니면 앞 글에 붙인다. 인용(>) 표시는 걷는다.
      const text = line.trim().replace(/^>\s?/, "");
      const parts = lastItem.parts;
      if (parts[parts.length - 1].type === "text" && !lastWasTable) parts[parts.length - 1].text += ` ${text}`;
      else parts.push({ type: "text", text });
      lastWasTable = false;
    }
  }
  return versions;
}

function renderPatchTable(rows) {
  const [head, ...rest] = rows;
  const cell = (tag, c) => `<${tag}>${inlineMarkdown(c)}</${tag}>`;
  return `<div class="patchTableWrap"><table class="patchTable">` +
    `<thead><tr>${head.map((c) => cell("th", c)).join("")}</tr></thead>` +
    `<tbody>${rest.map((r) => `<tr>${r.map((c) => cell("td", c)).join("")}</tr>`).join("")}</tbody>` +
    `</table></div>`;
}

function renderPatchItem(item) {
  const parts = item.parts.map((p) => (p.type === "table"
    ? renderPatchTable(p.rows)
    : `<span class="patchText">${inlineMarkdown(p.text)}</span>`)).join("");
  const kids = item.children.length
    ? `<ul class="patchSubList">${item.children.map(renderPatchItem).join("")}</ul>` : "";
  return `<li>${parts}${kids}</li>`;
}

// 최근 몇 버전만 펼쳐 두고 나머지는 접는다 — 100개가 넘는 버전을 다 펼치면 무엇이 새로운지
// 묻힌다. 목록에서 고르거나 검색하면 그 버전이 펼쳐진다.
const PATCH_OPEN_RECENT = 3;

function renderChangelog(markdown) {
  const versions = parseChangelog(markdown);
  const body = versions.map((v, i) => {
    const counts = v.categories.filter((c) => c.name && c.items.length).map((c) =>
      `<span class="patchCount ${c.cls}">${escapeHtml(c.name)} ${c.items.length}</span>`).join("");
    const cats = v.categories.map((c) =>
      (c.name ? `<h4 class="patchCategory ${c.cls}">${escapeHtml(c.name)}</h4>` : "") +
      `<ul class="patchList ${c.cls}">${c.items.map(renderPatchItem).join("")}</ul>`).join("");
    return `<details class="patchEntry" data-v="${escapeHtml(v.version)}"${i < PATCH_OPEN_RECENT ? " open" : ""}>` +
      `<summary class="patchVersion">` +
      `<span class="patchVersionChip">v${escapeHtml(v.version)}</span>` +
      (v.date ? `<span class="patchDate">${escapeHtml(v.date)}</span>` : "") +
      `<span class="patchCounts">${counts}</span>` +
      (i === 0 ? `<span class="patchLatest">${escapeHtml(t("patchNotesLatest"))}</span>` : "") +
      `<span class="patchChevron" aria-hidden="true"></span>` +
      `</summary><div class="patchEntryBody">${cats}</div></details>`;
  }).join("") + `<p class="patchNoMatch" hidden>${escapeHtml(t("patchNotesNoMatch"))}</p>`;

  // 버전 목록 — 버전마다 가장 큰 분류의 색 점(추가가 있으면 초록 …)으로 성격을 보여준다.
  const nav = versions.map((v, i) => {
    const main = v.categories.find((c) => c.cls === "add") ?? v.categories.find((c) => c.cls) ?? null;
    return `<button type="button" class="patchNavItem${i === 0 ? " active" : ""}" data-v="${escapeHtml(v.version)}">` +
      `<span class="patchNavDot ${main?.cls ?? ""}"></span>` +
      `<span class="patchNavVer">v${escapeHtml(v.version)}</span>` +
      `<span class="patchNavDate">${escapeHtml((v.date || "").slice(5))}</span></button>`;
  }).join("");
  return { body, nav };
}

// 레벨 막대 채움 비율(0~100)과 "지금 / 필요 EXP" 글자 — 메뉴 레벨 상자 · 프로필 화면이 같이 쓴다.
// 천만이 넘는 경험치는 글자가 막대를 밀어내지 않게 1.2M처럼 줄인다.
function expPercent(exp, need) {
  return need > 0 ? Math.max(0, Math.min(100, (exp / need) * 100)) : 0;
}
function fmtExp(n) {
  return n >= 1e7 ? formatLevelCompact(n) : Number(n).toLocaleString();
}
function expTextHtml(exp, need) {
  return `<b>${fmtExp(exp)}</b> / ${fmtExp(need)}<small>EXP</small>`;
}

// RANK_COLORS의 "#rrggbb" 하나로 점수 바 그라디언트의 밝은 쪽 끝을 만든다 — 흰색 쪽으로
// amount(0~1)만큼 섞는다. three.js 없이 순수 계산이라 ui.js에 THREE를 끌어올 필요가 없다.
function lightenHex(hex, amount) {
  const n = parseInt(hex.slice(1), 16);
  const mix = (c) => Math.round(c + (255 - c) * amount);
  const r = mix((n >> 16) & 255), g = mix((n >> 8) & 255), b = mix(n & 255);
  return `rgb(${r}, ${g}, ${b})`;
}

// 레벨/경험치 바/보석과, 잠긴 무기 버튼의 자물쇠·가격 표시를 profile 상태에 맞춰 갱신한다.
// 구매 직후·퀘스트 수령 직후·메뉴가 다시 뜰 때마다 부른다.
export function syncProfileUI(profile) {
  renderMembershipButton(profile);
  // 레벨 상자(0. 설계/3. 레벨 시스템.md "레벨 표시") — 배지는 레벨이 바뀔 때만 다시 그린다(이 함수는 자주 불리고,
  // 다시 그리면 프리즘 배지의 흐르는 빛이 처음으로 튄다).
  if (profileLevelBadgeEl.dataset.level !== String(profile.level)) {
    profileLevelBadgeEl.dataset.level = String(profile.level);
    profileLevelBadgeEl.innerHTML = levelBadgeHtml(profile.level, 44);
    setLevelTier(profileLevelBoxEl, profile.level);
  }
  // 10억 이상은 상자에 다 안 들어가 1.2B처럼 줄이고, 전체 숫자는 마우스를 올리면 뜬다.
  profileLevelEl.textContent = profile.level >= 1e9 ? formatLevelCompact(profile.level) : formatLevelFull(profile.level);
  profileLevelBoxEl.title = `Lv.${formatLevelFull(profile.level)}`;
  profileExpFillEl.style.width = `${expPercent(profile.exp, profile.expToNext)}%`;
  profileExpTextEl.innerHTML = expTextHtml(profile.exp, profile.expToNext);
  profileGemsEl.innerHTML = gemPriceHtml(profile.gems);
  profileCoinsEl.innerHTML = coinAmountHtml(profile.coins);
  profileRubiesEl.innerHTML = rubyAmountHtml(profile.rubies);
  profileDrawsEl.innerHTML = `${symbolShapeHtml("drawSym", "currencyIcon drawIcon")}${profile.draws}`;
  syncEarlyAccessBadge(profile); // 얼리액세스 버튼의 조각 칩
  drawButtonBadgeEl.textContent = String(profile.draws);
  syncAchievementBar(profile); // 이름 옆 칭호 · 업적 단추의 NEW 배지(0. 설계/21. 업적과 칭호.md)
  syncWishBadge(profile); // 상점 단추의 ♥ 배지(0. 설계/20. 일일 스킨 상점.md "찜하기")
  // 무기 진행도 버튼 — 받을 보상이 있을 때만 숫자 배지가 붙는다(0. 설계/18. 무기 진행도.md).
  const wpClaimable = profile.weaponProgressClaimable ?? 0;
  weaponProgressBadgeEl.hidden = wpClaimable === 0;
  weaponProgressBadgeEl.textContent = String(wpClaimable);
  // 패스 — 메뉴 카드(레벨·토큰·받을 보상 수)와, 열려 있으면 패스 창까지 같은 값으로 다시 그린다.
  syncPassUI(profile);

  // 점수만 보는 profile.rankProgress 대신 **등수까지 반영한** 진행도를 쓴다 — RP가 3600
  // 이상이어도 상위 500위 밖이면 듀얼 5로, 5000점 이상 · 상위 100위면 엘리트로 보여야 한다(사용자 지적 · 요청).
  const rankProgress = getDisplayRankProgress(profile.rankPoints, myRankPosition);
  // rankProgress.label은 ranks.js가 한글로 합성해 둔 canonical 값이라(서버·설계 문서와
  // 맞추려고) 화면엔 그대로 안 쓰고 translateRankLabel로 이름만 바꿔서 보여준다.
  rankLabelEl.textContent = translateRankLabel(rankProgress.rank, rankProgress.division);
  rankBarFillEl.style.width = `${rankProgress.percent}%`;
  rankPointsTextEl.textContent =
    rankProgress.needed === null
      ? t("rankMaxTier", rankProgress.rp)
      : `${rankProgress.current} / ${rankProgress.needed} RP`;
  // 랭크 라벨·점수 바 색도 지금 랭크에 맞춰 바꾼다(사용자 요청 — "각 랭크마다 구체적이고
  // 더 세련되게") — 3D 배지(rankBadge.js)와 같은 RANK_COLORS를 쓰므로 둘이 항상 같은
  // 색으로 보인다. CSS 변수로 넘기고 실제 칠은 style.css가 한다.
  const rankColor = RANK_COLORS[rankProgress.rank] ?? RANK_COLORS.브론즈;
  // 엘리트는 색 하나가 아니라 진주빛 오로라로 흐른다 — 라벨 · 점수 바 · 카드 테를 CSS가 따로 칠한다(style.css "엘리트").
  rankPanelEl.classList.toggle("elite", !!rankProgress.elite);
  menuRankCardEl.classList.toggle("elite", !!rankProgress.elite);
  rankPanelEl.style.setProperty("--rank-color", rankColor);
  rankPanelEl.style.setProperty("--rank-color-light", lightenHex(rankColor, 0.45));
  // 시작 메뉴의 "내 랭크" 카드 — 엠블럼 + 등급 + 점수 바(누르면 랭크전 패널).
  menuRankCardEl.style.setProperty("--rank-c", rankColor);
  menuRankCardEl.style.setProperty("--rank-c-light", lightenHex(rankColor, 0.45));
  menuRankLabelEl.textContent = translateRankLabel(rankProgress.rank, rankProgress.division);
  menuRankFillEl.style.width = `${rankProgress.percent}%`;
  menuRankPointsEl.textContent = rankPointsTextEl.textContent;
  const emblemKey = `${rankProgress.rank}|${rankProgress.division}`;
  if (menuRankEmblemEl.dataset.key !== emblemKey) {
    menuRankEmblemEl.dataset.key = emblemKey;
    menuRankEmblemEl.innerHTML = rankEmblemSvg(rankProgress.rank, rankProgress.division, { size: 60, id: "menuRank" });
  }

  // 랭크전 패널의 나머지(단계 점·사다리·다음 단계까지 남은 점수·역대 최고 랭크).
  currentRankProgress = rankProgress;
  // 등수에 눌려 듀얼 5로 보이는 경우에는 "다음 단계까지 몇 점"이 거짓말이 된다 — 점수를
  // 더 벌어도 상위 500위에 못 들면 프로가 아니기 때문이다. 그래서 무엇이 막고 있는지를
  // 그대로 적는다.
  rankProgressNextEl.textContent = rankProgress.proCapped
    ? t("rankProCutoffHint", PRO_RANK_CUTOFF, myRankPosition)
    : rankProgress.needed === null
      ? t("rankTopTierHint")
      : t("rankNextHint", rankPointsGap(rankProgress.needed, rankProgress.current));
  renderRankDivisionPips(rankProgress);
  renderRankLadder(rankProgress);
  renderRankRange(rankProgress);
  rankKickerEl.textContent = rankKickerText(rankProgress);
  if (rankWatermarkEl.dataset.key !== emblemKey) {
    rankWatermarkEl.dataset.key = emblemKey;
    rankWatermarkEl.innerHTML = rankEmblemSvg(rankProgress.rank, rankProgress.division, { size: 560, id: "rankWm" });
  }
  const peak = peakRankFor(profile.maxRankInfo, rankProgress);
  rankPeakEl.textContent = translateRankLabel(peak.rank, peak.division);
  rankPeakEl.style.setProperty("--chip", RANK_COLORS[peak.rank] ?? RANK_COLORS.브론즈);
  rankStatMatchesEl.textContent = String(profile.rankMatchesPlayed ?? 0);
  rankStatPositionEl.textContent = myRankPosition ? `#${myRankPosition}` : "-";
  // 걸린 점수는 실제 정산과 같은 기준 — 등수로 눌러 보인 랭크가 아니라 점수로 정해진 단계다
  // (profile.js의 applyRankResult가 getRankInfo(rankPoints)로 계산한다).
  const myTierIndex = getRankInfo(profile.rankPoints).tierIndex;
  const stakes = rankStakes(myTierIndex, myTierIndex, profile.rankPoints); // 프로면 레귤레이션까지 건 값
  rankStakeWinEl.textContent = stakeText(stakes.win);
  rankStakeLoseEl.textContent = stakeText(stakes.loss);
  renderRankGoals(rankProgress, profile.rankPoints, stakes.win);

  const statuses = profile.questStatus();
  for (const row of questRows) {
    const q = statuses.find((s) => s.id === row.dataset.quest);
    if (!q) continue;
    row.querySelector(".questBarFill").style.width = `${(q.progress / q.goal) * 100}%`;
    row.querySelector(".questProgress").textContent = q.claimed ? t("questComplete") : `${q.progress}/${q.goal}`;
    row.classList.toggle("claimed", q.claimed);
    row.querySelector(".questClaim").hidden = q.claimed || !q.complete;
  }

  renderWeaponQuests(profile.weaponQuestStatus());

  // 랭크 3D 배지(main.js의 rankBadge)가 같은 값을 쓰도록 돌려준다 — 패널은 듀얼 5인데
  // 배지만 프로로 남으면 한 화면에서 두 등급이 보인다.
  return rankProgress;
}

// 무기 퀘스트는 2일마다 뽑히는 무기 자체가 바뀌어(0. 설계/7. 경제 시스템.md "무기 퀘스트")
// 일일 퀘스트처럼 고정 HTML 행을 재활용할 수 없다 — 매번 다시 그린다. 클릭은 위임(delegation)으로
// 받으므로 행을 새로 그려도 따로 리스너를 다시 달 필요가 없다(아래 onWeaponQuestClaim).
function renderWeaponQuests(statuses) {
  const rowsHtml = statuses
    .map((s) => {
      const weaponName = translateWeaponName(s.weaponId);
      const label = s.done ? t("weaponQuestLabelDone", weaponName) : t("weaponQuestLabel", weaponName, s.goal);
      const progressText = s.done ? t("questComplete") : `${s.progress}/${s.goal}`;
      const fillPercent = s.done ? 100 : (s.progress / s.goal) * 100;
      return `
        <div class="questRow${s.done ? " claimed" : ""}" data-weapon-quest="${s.weaponId}">
          <span class="questLabel">${label}</span>
          <div class="questBar"><div class="questBarFill" style="width:${fillPercent}%"></div></div>
          <span class="questProgress">${progressText}</span>
          <button type="button" class="questClaim" ${s.done || !s.complete ? "hidden" : ""}>${t("questClaim")}</button>
        </div>`;
    })
    .join("");
  weaponQuestListEl.querySelectorAll(".questRow").forEach((row) => row.remove());
  weaponQuestListEl.insertAdjacentHTML("beforeend", rowsHtml);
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

// 무기 퀘스트 행은 renderWeaponQuests()가 매번 다시 그리므로, 행 하나하나가 아니라 목록
// 컨테이너에 한 번만 리스너를 달아 위임(event delegation)으로 클릭을 받는다.
export function onWeaponQuestClaim(callback) {
  weaponQuestListEl.addEventListener("click", (e) => {
    const btn = e.target.closest(".questClaim");
    if (!btn) return;
    e.stopPropagation();
    callback(btn.closest(".questRow").dataset.weaponQuest);
  });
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

// 무기 퀘스트는 계정마다 주기 시작일이 달라(2일 주기) 다음 자정 하나로 계산할 수 없다 —
// profile.weaponQuestResetAt(다음 초기화 시각)을 매초 다시 읽는다. getProfile은 로그인 전엔
// null을 돌려줄 수 있어(main.js) 그동안은 표시를 건너뛴다.
export function startWeaponQuestResetTimer(getProfile) {
  const tick = () => {
    const profile = getProfile();
    if (!profile) return;
    weaponQuestResetTimerEl.textContent = formatCountdown(profile.weaponQuestResetAt - Date.now());
  };
  tick();
  setInterval(tick, 1000);
}

// 랭크전 시즌 카운트다운 — ranks.js의 seasonAt(사용자 확정, 0. 설계/4. 랭크 시스템.md "시즌 주기" — 2달마다
// 새 시즌)으로 지금 시즌을 매초 다시 구한다. 아직 시즌 0 시작 전이면 "시즌 N 시작까지", 진행 중이면 "시즌 N
// 종료까지"를 보여 준다. 두 달짜리라 일 단위까지 표시한다(formatReleaseCountdown). 시즌이 끝나는 순간 다음
// 시즌으로 저절로 넘어간다 — 랭크전 패널이 닫혀 있어도 다른 카운트다운과 같은 이유로 가볍게 계속 돈다.
export function startSeasonCountdownTimer() {
  const tick = () => {
    const now = Date.now();
    const season = seasonAt(now);
    const upcoming = now < season.startAt;
    seasonLabelTextEl.textContent = t(upcoming ? "seasonUpcomingLabel" : "seasonEndingLabel", season.number);
    seasonCountdownTimerEl.textContent = formatReleaseCountdown(upcoming ? season.startAt - now : season.endAt - now);
    // 리더보드 머리의 시즌 칸(랭크전 탭에서만 보인다)도 같은 값을 쓴다.
    leaderboardSeasonLabelEl.textContent = seasonLabelTextEl.textContent;
    leaderboardSeasonTimeEl.textContent = seasonCountdownTimerEl.textContent;
    // 랭크전 허브의 시즌 줄 아래 가는 선 — 이번 시즌이 얼마나 지났는지.
    const passed = upcoming ? 0 : (now - season.startAt) / (season.endAt - season.startAt);
    seasonProgressFillEl.style.width = `${(Math.max(0, Math.min(1, passed)) * 100).toFixed(2)}%`;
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
// access — { isUnlocked(id): 이번 판에 쓸 수 있나, banned: 이번 판에 밴된 무기(Set), free: 이번 시즌 랭크전 무료 무기 }.
// 프로필을 그대로 넘겨도 된다(밴·무료 무기가 없는 매치).
export function syncWeaponSelectPanel(loadoutIndex, access) {
  for (const opt of weaponSelectOptions) {
    const slot = Number(opt.dataset.slot);
    const index = Number(opt.dataset.index);
    const weaponId = opt.dataset.weapon;
    const banned = Boolean(access.banned?.has(weaponId));
    opt.classList.toggle("active", loadoutIndex[slot] === index);
    opt.classList.toggle("locked", !banned && !access.isUnlocked(weaponId));
    opt.classList.toggle("banned", banned);
    opt.classList.toggle("seasonFree", Boolean(access.free?.includes(weaponId)));
    // 정식 출시 전 무기(스토퍼)는 관리자가 아니면 칸 자체가 안 보인다.
    opt.hidden = Boolean(WEAPONS[weaponId]?.adminOnly) && !viewerIsAdmin;
  }
}

// 랭크전 창의 "이 구간 규칙" 칸(0. 설계/4. 랭크 시스템.md "구역별 규칙") — main.js가 계산해 넘긴다.
// info: { zone, need: {1,2,3}|null, have: {1,2,3}, free: {1,2,3} }
// "매치 성사" 카드(사용자 요청 — "잡혔을때 맵 미리보기가 뜨면서 볼수 있게. 그리고 더 세련되게") — 화면 위쪽에 맵 미리보기
// 그림 · 맵 이름 · 모드 · 양 팀이 잠깐 떠올랐다 사라진다. 클릭을 막지 않는다(pointer-events: none) — 곧장 시작하는 매치를
// 가로막지 않게.
let matchIntroTimer = null;
export function showMatchIntro({ mapName, image, mode, myTeam, enemyTeam }) {
  const root = el("matchIntro");
  el("matchIntroArt").style.setProperty("--map", image ? `url('${image}')` : "none");
  el("matchIntroMap").textContent = mapName;
  el("matchIntroMode").textContent = mode;
  const rosterHtml = (list) => list.map((p) => {
    const name = typeof p === "string" ? p : p.name;
    const chip = typeof p === "string" ? "" : titleChipHtml(p.title, "small");
    return `<span class="miPlayer">${avatarHtml(name, "mi")}${nameHtml(name)}${chip}</span>`;
  }).join(`<span class="miDot"> · </span>`);
  el("matchIntroUs").innerHTML = rosterHtml(myTeam);
  el("matchIntroThem").innerHTML = rosterHtml(enemyTeam);
  clearTimeout(matchIntroTimer);
  root.hidden = false;
  root.classList.remove("show", "leaving");
  void root.offsetWidth;
  root.classList.add("show");
  matchIntroTimer = setTimeout(() => {
    root.classList.add("leaving");
    matchIntroTimer = setTimeout(() => { root.hidden = true; }, 500);
  }, 3600);
}
export function hideMatchIntro() {
  clearTimeout(matchIntroTimer);
  el("matchIntro").hidden = true;
}

// 랭크전 참가 조건 창 — rows: [{ ok, label, detail }]. 하나라도 못 채웠을 때 main.js의 findMatch가 띄운다.
export function showRankGate(rows, hint = "") {
  el("rankGateList").innerHTML = rows.map((row, i) =>
    `<li class="${row.ok ? "ok" : "no"}" style="--i:${i}"><span class="rgMark">${row.ok ? "✓" : "✕"}</span><span class="rgText"><b>${escapeHtml(row.label)}</b><em>${escapeHtml(row.detail)}</em></span></li>`,
  ).join("");
  const hintEl = el("rankGateHint");
  hintEl.textContent = hint;
  hintEl.hidden = !hint;
  const screen = el("rankGateScreen");
  screen.hidden = false;
  screen.classList.remove("show");
  void screen.offsetWidth;
  screen.classList.add("show");
}
export function hideRankGate() {
  el("rankGateScreen").hidden = true;
}
el("rankGateClose").addEventListener("click", (e) => {
  e.stopPropagation();
  hideRankGate();
});
el("rankGateScreen").addEventListener("click", (e) => {
  e.stopPropagation();
  if (e.target === el("rankGateScreen")) hideRankGate();
});

export function syncRankRules({ zone, need, have, free, entry = null, level = 1, minLevel = 20, minDays = 3 }) {
  el("rankRulesText").textContent = t(`rankRulesZone${zone}`);
  // 참가 조건 — 레벨 · 계정 나이(사용자 확정 — "20레벨 이상 ... 계정이 생성된지 3일"). 못 채운 쪽이 있으면 붉게.
  const entryEl = el("rankEntryNeed");
  entryEl.textContent = t("rankEntryLine", level, minLevel, minDays, entry?.hoursLeft ?? 0);
  entryEl.classList.toggle("short", Boolean(entry));
  const needEl = el("rankWeaponNeed");
  if (!need) {
    needEl.textContent = t("rankWeaponNeedNone");
    needEl.classList.remove("short");
  } else {
    const ok = [1, 2, 3].every((slot) => have[slot] >= need[slot]);
    const detail = [1, 2, 3].map((slot) => t("rankedWeaponsSlot", slot, have[slot], need[slot])).join(" · ");
    needEl.textContent = t("rankWeaponNeedLine", detail, ok);
    needEl.classList.toggle("short", !ok);
  }
  el("rankFreeWeapons").textContent = t("rankFreeWeaponsLine", ...[1, 2, 3].map((slot) => translateWeaponName(free[slot])));
}

// 매치가 끝나면 배너가 아니라 화면을 덮는 결과창을 띄운다. 예전에는 4초짜리
// 배너만 지나가고 조작이 잠긴 채로 남아 "게임이 안 끝난" 것처럼 보였다.
//
// 경험치가 성과별로 바뀌면서(사용자 확정 — "이제부터 받는 EXP는 게임의 성과에 따라
// 받는다") 결과창도 "+50 EXP" 한 줄에서 **내역이 보이는 보상 화면**으로 다시 만들었다
// (사용자 요청 — "게임 끝나고 얻는 EXP 받는 화면 나오는것도 더 세련되게"). 순서가 있다:
//   1. 큰 숫자가 0에서 실제 받은 값까지 올라간다
//   2. 내역(기준 스코어 / 처치 +N / 사망 -N)이 한 줄씩 차례로 들어온다
//   3. 그 다음 경험치 바가 차오른다(레벨업이면 기존 2단계 연출 그대로)
//   4. 마지막으로 랭크 포인트 변동 줄이 들어온다
// 각 줄의 값은 profile.addMatchResult가 돌려준 breakdown 그대로다 — 규칙(config.js의
// LEVEL)이 바뀌면 화면이 따라오고, 화면에 적힌 숫자와 실제 지급액이 어긋날 수 없다.
//
// winner는 "player" | "bot" | "draw"(10분 제한시간 종료에서 라운드 점수까지 같을 때).
// rankResult는 랭크전이 승패로 끝났을 때만 넘어온다 — 연습 매치와 제한시간 무승부는 undefined.
// expBefore는 profile.addMatchResult/addForfeitResult를 부르기 "전" 시점의
// {level, exp, expToNext} 스냅샷 — 경험치 바가 그 자리부터 실제로 차오르는 모션을 보여준다.
// matchKind: 방금 끝난 매치의 종류 — "ranked" | "normal" | "practice" | "botRanked"(main.js의
// currentMatchKind). 일반 매치는 랭크 포인트가 안 움직이므로 랭크 변동 줄 자리에 그 이유를 한 줄
// 적는다. "다시 하기"는 사람과 한 매치면 같은 종류로 "한 판 더 찾기"가 된다.
export function showEndScreen(winner, playerScore, botScore, progress, rankResult, expBefore, { matchKind = null, summary = null } = {}) {
  clearEndAnimations();
  const restartEl = el("restartButton");
  restartEl.dataset.i18n = matchKind === "ranked" || matchKind === "normal" ? "restartButtonFind" : "restartButton";
  restartEl.textContent = t(restartEl.dataset.i18n);

  const isDraw = winner === "draw";
  const outcome = isDraw ? "draw" : winner === "player" ? "win" : "lose";
  // 결과에 따라 화면 전체의 색·빛·입자가 바뀐다(style.css의 #endScreen[data-outcome]).
  endScreenEl.dataset.outcome = outcome;
  endTitleEl.textContent = isDraw ? t("matchDraw") : winner === "player" ? t("matchWin") : t("matchLose");
  endTitleEl.classList.toggle("win", winner === "player");
  endTitleEl.classList.toggle("lose", winner === "bot");
  endTitleEl.classList.toggle("draw", isDraw);
  // 큰 결과 글자 — 글자마다 따로 들어오게 한 글자씩 감싼다(--i가 들어오는 순서). 영어 한 단어로
  // 통일한다: 어느 언어에서든 한눈에 읽히는 상징이고, 그 아래 제목(endTitle)이 그 언어로 풀어 준다.
  const word = END_HERO_WORDS[outcome];
  endHeroWordEl.innerHTML = [...word].map((ch, i) => `<span style="--i:${i}">${ch}</span>`).join("");
  spawnEndParticles(outcome);

  const tag = outcomeTag(winner, playerScore, botScore, progress.breakdown);
  endOutcomeTagEl.textContent = tag;
  endOutcomeTagEl.hidden = !tag;

  endScoreMineEl.textContent = String(playerScore);
  endScoreTheirsEl.textContent = String(botScore);
  endScoreMineEl.classList.toggle("winner", playerScore > botScore);
  endScoreTheirsEl.classList.toggle("winner", botScore > playerScore);
  endSideMineEl.textContent = progress.breakdown?.teamMode ? t("endSideTeam") : t("endSideMe");
  endSideTheirsEl.textContent = t("endSideEnemy");
  endSideMineEl.parentElement?.classList.toggle("lead", playerScore > botScore);
  endSideTheirsEl.parentElement?.classList.toggle("lead", botScore > playerScore);
  // 3선승 칸 — 이긴 라운드만큼 켜진다(제한시간으로 끝난 판은 3을 못 채운 채로 남는다).
  const pips = (n) => Array.from({ length: MATCH.roundsToWinMatch }, (_, i) => `<i class="${i < n ? "on" : ""}" style="--i:${i}"></i>`).join("");
  endPipsMineEl.innerHTML = pips(playerScore);
  endPipsTheirsEl.innerHTML = pips(botScore);

  // 큰 숫자는 0에서 올라가고, 내역은 그 뒤로 한 줄씩 들어온다 — 결과 글자가 다 들어온 뒤(END_INTRO_MS)에.
  endExpTotalEl.textContent = t("endExpTotal", 0);
  endTimers.push(setTimeout(() => countUpExp(progress.expGained), END_INTRO_MS));
  renderEndExpRows(playerScore, botScore, progress.breakdown);

  endLevelUpNoteEl.hidden = !progress.leveledUp;
  if (progress.leveledUp) endLevelUpNoteEl.textContent = t("endLevelUpNote", progress.level, progress.gemsGained);

  if (rankResult) {
    // 랭크 카드(사용자 요청 — "랭크전 이기면 현재 랭크가 뜨면서 그 바 아래에 랭크 바가
    // 채워지게"). 예전에는 "+22 RP · 듀얼 5" 한 줄이 전부였다 — 카드가 같은 내용을 더
    // 분명히 보여주므로 그 줄은 띄우지 않는다(같은 말을 두 번 하지 않게).
    endRankLineEl.hidden = true;
    animateEndRankBar(rankResult);
  } else if (matchKind === "normal") {
    endRankCardEl.hidden = true;
    endRankLineEl.textContent = t("endNormalLine");
    endRankLineEl.classList.remove("minus");
    endRankLineEl.hidden = false;
  } else {
    endRankLineEl.hidden = true;
    endRankCardEl.hidden = true;
  }

  // 신뢰도 변화 — 끝까지 해서 돌아왔으면 +, 도중 이탈로 깎였으면 -. 둘 다 없으면
  // (예: 이미 100이라 더 오를 데가 없는 완주) 줄 자체를 띄우지 않는다.
  const trustLost = progress.trustLost ?? 0;
  const trustGained = progress.trustGained ?? 0;
  endTrustLineEl.hidden = trustLost <= 0 && trustGained <= 0;
  endTrustLineEl.classList.toggle("minus", trustLost > 0);
  if (trustLost > 0) {
    endTrustLineEl.textContent = t("trustLostText", trustLost, progress.trust);
  } else if (trustGained > 0) {
    endTrustLineEl.textContent = t("trustGained", trustGained);
  } else if (progress.trustExempt) {
    // 관리자 계정은 나가도 안 깎인다 — 시험하다가 "왜 안 깎이지?" 하지 않게 이유를 한 줄 적는다.
    endTrustLineEl.hidden = false;
    endTrustLineEl.classList.remove("minus");
    endTrustLineEl.textContent = t("trustAdminExempt");
  }

  renderEndPass(progress.pass, !progress.breakdown);

  // 저장 결과는 아직 모른다 — main.js가 서버 응답을 받고 실패했을 때만
  // setEndSaveWarning(false)으로 띄운다.
  endSaveWarningEl.hidden = true;

  animateEndExpBar(expBefore, progress);
  renderEndStats(summary);
  endScreenEl.hidden = false;
  scheduleEndBursts(outcome, progress);
}

// ── 엔딩 화면 v2(사용자 요청 — "마지막에 뜨는 엔딩 화면도 옆으로 더 크고, 더 화려하게") ─────────────────────────────
// 이번 판 기록 — 처치 · 사망 · K/D · 명중률 · 헤드샷 · 피해. main.js가 매치가 끝나는 순간 잡아 둔 값(summary)이다.
const endStatsEl = el("endStats");
const endStatsGridEl = el("endStatsGrid");
function renderEndStats(summary) {
  endStatsEl.hidden = !summary;
  if (!summary) return;
  const kd = Math.round((summary.kills / Math.max(1, summary.deaths)) * 100) / 100;
  const acc = summary.shots > 0 ? Math.min(100, Math.round((summary.hits / summary.shots) * 100)) : null;
  const tiles = [
    ["kills", t("endStatKills"), summary.kills, 0, ""],
    ["deaths", t("endStatDeaths"), summary.deaths, 0, ""],
    ["kd", "K/D", kd, 2, ""],
    ["acc", t("endStatAccuracy"), acc, 0, "%"],
    ["head", t("endStatHeadshots"), summary.headshotKills, 0, ""],
    ["dmg", t("endStatDamage"), Math.round(summary.damage), 0, ""],
  ];
  endStatsGridEl.innerHTML = tiles.map(([key, label, value, dec, suffix], i) =>
    `<div class="endStat s-${key}" style="--d:${0.78 + i * 0.07}s"><b>${value == null ? "—" : `<span data-count="${value}" data-dec="${dec}" data-suffix="${suffix}">0</span>`}</b>` +
    `<span>${escapeHtml(label)}</span></div>`).join("");
  endTimers.push(setTimeout(() => profileCountUp(endStatsGridEl), END_INTRO_MS + 200));
}

// 결과 터짐 — 큰 글자가 다 들어오는 순간(승리 금빛 빛줄기 · 충격파 · 색종이 · 별 / 패배 붉은 금 · 불씨 · 흔들림 / 무승부 은빛 고리),
// 레벨이 오르면 경험치 바에서 한 번 더. 스킨 뽑기와 같은 빛 캔버스를 쓴다.
let endFx = null;
function endFxPoint(node) {
  const c = el("endFxCanvas").getBoundingClientRect();
  const r = node.getBoundingClientRect();
  return { x: r.left + r.width / 2 - c.left, y: r.top + r.height / 2 - c.top };
}
function scheduleEndBursts(outcome, progress) {
  endFx ??= createDrawFx(el("endFxCanvas"));
  endFx.clear();
  const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  const n = (v) => Math.round(v * (reduced ? 0.35 : 1));
  const panel = el("endPanel");
  endTimers.push(setTimeout(() => {
    const { x, y } = endFxPoint(endHeroWordEl);
    if (outcome === "win") {
      endFx.rays(x, y, "#ffd166", { count: 16, length: 620, seconds: 2.8, spin: 0.35 });
      endFx.rays(x, y, "#fff3d0", { count: 8, length: 420, seconds: 2.4, spin: -0.3, width: 0.08 });
      ["#ffd166", "#fff3d0", "#7ee0ff"].forEach((c, i) => setTimeout(() => endFx.ring(x, y, c, 340 + i * 140, 1.1 + i * 0.25, 8 - i * 2), i * 150));
      endFx.confetti(x, y, ["#ffd166", "#fff3d0", "#e8b14a", "#7ee0ff", "#7ee0a1", "#ffffff"], n(170));
      endFx.sparks(x, y, "#ffe9a8", n(90), 520);
      endFx.stars(x, y, "#fff6d8", n(30), 380);
    } else if (outcome === "lose") {
      endFx.bolts(x, y, "#ff5f5f", { count: 9, length: 260, seconds: 0.7, width: 2.6 });
      endFx.bolts(x, y, "#ffd6d6", { count: 4, length: 180, seconds: 0.5, width: 1.4 });
      endFx.ring(x, y, "#ff5f5f", 320, 0.9, 7);
      endFx.embers(x, y + 60, "#ff6a3a", n(90));
      endFx.shards(x, y, n(40), { color: "#6a5a58", speed: 420, gravity: 900 });
      if (!reduced) restartClass(panel, "endShake");
    } else {
      endFx.ring(x, y, "#c3cfdd", 300, 1.1, 6);
      setTimeout(() => endFx.ring(x, y, "#f1f5fa", 420, 1.4, 3), 160);
      endFx.stars(x, y, "#f1f5fa", n(20), 300);
      endFx.sparks(x, y, "#c3cfdd", n(40), 320);
    }
  }, outcome === "lose" ? 620 : 520)); // 패배는 글자가 떨어져 앉는 순간(판이 다 들어온 뒤 — 흔들림이 등장 애니메이션을 끊지 않게)
  // 레벨 업 — 경험치 바가 한 번 꽉 차는 순간(animateEndExpBar의 START_DELAY + FILL_MS).
  if (progress.leveledUp) {
    endTimers.push(setTimeout(() => {
      const { x, y } = endFxPoint(endExpLevelEl);
      endFx.ring(x, y, "#7ee0ff", 180, 0.8, 6);
      endFx.rays(x, y, "#7ee0ff", { count: 10, length: 260, seconds: 1.6, spin: 0.5 });
      endFx.sparks(x, y, "#bff4ff", n(50), 320);
      endFx.stars(x, y, "#ffffff", n(14), 160);
    }, END_INTRO_MS + 620 + 950));
  }
}

// 결과 글자 — 언어와 무관한 상징(아래 제목이 그 언어로 풀어 준다).
const END_HERO_WORDS = { win: "VICTORY", lose: "DEFEAT", draw: "DRAW" };
// 결과 글자·스코어가 다 들어오기까지 — 정산(경험치 숫자·내역·바·랭크 바)은 이만큼 늦게 시작한다.
// 한꺼번에 움직이면 눈이 어디를 봐야 할지 모른다: 결과 → 스코어 → 보상 순서로 읽히게 한다.
const END_INTRO_MS = 650;

// 결과 입자 — 승리는 위에서 떨어지는 색종이, 패배는 아래에서 천천히 떠오르는 재·불씨, 무승부는
// 조용히 떠다니는 먼지. 자리·크기·박자를 무작위로 흩어 매번 다르게 보인다(CSS 변수로 넘긴다).
function spawnEndParticles(outcome) {
  const kinds = {
    win: { n: 80, colors: ["#ffd166", "#fff3d0", "#e8b14a", "#7ee0ff", "#7ee0a1", "#ffffff"] },
    lose: { n: 30, colors: ["#5a5250", "#3a3434", "#ff6a3a", "#8a3030", "#2c2828"] },
    draw: { n: 18, colors: ["#cfd8e4", "#9aa6b6", "#ffffff"] },
  };
  const k = kinds[outcome];
  endFxParticlesEl.dataset.kind = outcome;
  const r = (a, b) => a + Math.random() * (b - a);
  endFxParticlesEl.innerHTML = Array.from({ length: k.n }, () => {
    const c = k.colors[Math.floor(Math.random() * k.colors.length)];
    const big = outcome === "win" ? r(9, 16) : r(2, 6);
    const style = [
      `--x:${r(0, 100).toFixed(1)}%`, `--c:${c}`, `--w:${big.toFixed(1)}px`,
      `--h:${(outcome === "win" ? big * r(0.35, 0.6) : big).toFixed(1)}px`,
      `--d:${r(outcome === "win" ? 3.2 : 7, outcome === "win" ? 6 : 13).toFixed(2)}s`,
      `--delay:${r(outcome === "win" ? 0.2 : 0, outcome === "win" ? 2.2 : 6).toFixed(2)}s`,
      `--drift:${r(-120, 120).toFixed(0)}px`, `--rot:${r(-900, 900).toFixed(0)}deg`,
    ].join(";");
    return `<i style="${style}"></i>`;
  }).join("");
}

// 매치 결과를 서버에 저장하지 못했을 때 결과창에 한 줄 띄운다(main.js의
// commitMatchResult). saved가 true면 아무것도 보여주지 않는다 — 성공이 기본이라
// 잘 됐다고 따로 알릴 필요는 없다.
export function setEndSaveWarning(saved) {
  endSaveWarningEl.hidden = saved;
  if (!saved) endSaveWarningEl.textContent = t("endSaveFailed");
}

// 제목 위의 작은 성과 태그. 3:0/0:3은 완승·완패, 한 점 차는 접전, 제한시간으로 끝난
// 매치는 그 사실을 알려준다(byScore가 false면 스코어 표를 못 쓴 매치다).
function outcomeTag(winner, myScore, oppScore, breakdown) {
  if (breakdown && !breakdown.byScore) return t("endTagTimeout");
  if (winner === "player" && oppScore === 0) return t("endTagPerfect");
  if (winner === "bot" && myScore === 0) return t("endTagShutout");
  if (Math.abs(myScore - oppScore) === 1) return t("endTagClose");
  return "";
}

// 경험치 내역 줄들. breakdown이 null이면 도중 이탈(경험치 0)이라 그 사실만 한 줄 띄운다.
// breakdown.ranked면 랭크전이라 경험치가 없다(사용자 확정) — 내역 대신 그 이유를 한 줄 적는다.
// 안 적으면 끝까지 이긴 판인데 "+0 EXP"만 떠서 버그처럼 보인다.
function renderEndExpRows(myScore, oppScore, breakdown) {
  const rows = [];
  if (!breakdown) {
    rows.push({ label: t("endExpForfeit"), value: null, tone: "muted" });
  } else if (breakdown.ranked) {
    rows.push({ label: t("endExpRanked"), value: null, tone: "muted" });
  } else {
    rows.push({ label: baseLabel(myScore, oppScore, breakdown), value: breakdown.base, tone: "base" });
    // 처치·사망 가산은 2v2/3v3만 붙는다(사용자 확정) — 1v1에서는 줄 자체를 안 그린다.
    if (breakdown.teamMode) {
      rows.push({ label: t("endExpKills", breakdown.kills), value: breakdown.killBonus, tone: "plus" });
      rows.push({ label: t("endExpDeaths", breakdown.deaths), value: -breakdown.deathPenalty, tone: "minus" });
    }
    // 깎임이 하한에 걸려 다 반영되지 않았으면 그 이유를 밝힌다 — 안 적으면 내역의 합과
    // 큰 숫자가 달라 보여서 버그처럼 읽힌다. 하한은 연승 보너스를 더하기 **전** 경기 몫에 걸린다.
    if (breakdown.floored) rows.push({ label: t("endExpFloored", breakdown.matchTotal ?? breakdown.total), value: null, tone: "muted" });
    // 연승 보너스(사용자 요청 — "+1연승당 +5 경험치") — 2연승부터 (N - 1) × 5.
    if (breakdown.streakBonus > 0) {
      rows.push({ label: t("endExpStreak", bigNum(breakdown.streak.count, 1e6)), value: breakdown.streakBonus, tone: "plus streak" });
    }
  }
  // 랭크전 승리는 연승만 잇는다 — 보너스 경험치는 일반 매치에서 받는다는 걸 알려 준다(사용자 확정).
  if (breakdown?.ranked && breakdown.streak?.count >= LEVEL.winStreakShowFrom) {
    rows.push({ label: t("endExpStreakRanked", bigNum(breakdown.streak.count, 1e6)), value: null, tone: "muted streak" });
  }
  if (breakdown?.streak?.broken) rows.push({ label: t("endStreakBroken", bigNum(breakdown.streak.broken, 1e6)), value: null, tone: "muted" });

  endExpRowsEl.innerHTML = rows.map((row) => {
    const value = row.value === null ? "" :
      `<span class="endExpRowValue">${row.value > 0 ? "+" : row.value < 0 ? "-" : ""}${bigNum(Math.abs(row.value))}</span>`;
    return `<div class="endExpRow ${row.tone}"><span class="endExpRowLabel">${escapeHtml(row.label)}</span>${value}</div>`;
  }).join("");

  // 한 줄씩 들어오는 연출 — 클래스를 시간차로 붙인다(CSS가 transition으로 받는다).
  const items = [...endExpRowsEl.children];
  items.forEach((item, i) => {
    endTimers.push(setTimeout(() => item.classList.add("in"), END_INTRO_MS + 260 + i * 110));
  });
}

function baseLabel(myScore, oppScore, breakdown) {
  if (breakdown.byScore) return t("endExpBaseScore", `${myScore} : ${oppScore}`);
  if (myScore === oppScore) return t("endExpBaseDraw");
  return myScore > oppScore ? t("endExpBaseAhead") : t("endExpBaseBehind");
}

let endExpAnimTimer = null;
let endTimers = [];
let endCountRaf = null;

// 결과창을 다시 띄우거나 닫을 때 진행 중인 연출을 전부 멈춘다 — 안 멈추면 이전 매치의
// 타이머가 새 결과창의 숫자를 덮어쓴다.
function clearEndAnimations() {
  endFx?.clear();
  if (endExpAnimTimer !== null) clearTimeout(endExpAnimTimer);
  endExpAnimTimer = null;
  endTimers.forEach(clearTimeout);
  endTimers = [];
  if (endCountRaf !== null) cancelAnimationFrame(endCountRaf);
  endCountRaf = null;
}

// 큰 숫자를 0에서 target까지 올린다. 끝으로 갈수록 느려져(ease-out) 숫자가 "멈추는" 느낌이
// 난다. 0 EXP(도중 이탈)면 올릴 게 없으니 바로 찍는다.
function countUpExp(target) {
  if (target <= 0) {
    endExpTotalEl.textContent = t("endExpTotal", bigNum(target));
    return;
  }
  const DURATION = 700;
  const start = performance.now();
  const step = (now) => {
    const p = Math.min(1, (now - start) / DURATION);
    const eased = 1 - (1 - p) * (1 - p) * (1 - p);
    endExpTotalEl.textContent = t("endExpTotal", bigNum(Math.round(target * eased)));
    if (p < 1) endCountRaf = requestAnimationFrame(step);
    else endCountRaf = null;
  };
  endCountRaf = requestAnimationFrame(step);
}

// 랭크 카드의 이유 줄에 쓰는 부호 표기 — 양수에만 +를 붙인다(음수는 자기 부호를 쓴다).
function signed(n) {
  return n > 0 ? `+${n}` : String(n);
}

// before 위치에서 즉시(트랜지션 없이) 시작해, 실제로 얻은 만큼 채워 올라가는 걸 보여준다.
// 내역 줄이 다 들어온 뒤에 시작하도록 조금 늦춘다. 레벨업이 있었으면 100%까지 채우고 →
// "LEVEL UP!"과 함께 0%로 되돌아간 뒤 → 새 레벨에서 남은 만큼 다시 채우는 2단계로 나눈다.
// 랭크 바(사용자 요청) — 경험치 바와 같은 방식이다: 먼저 **매치 전** 비율을 그려 두고,
// 내역이 들어온 뒤 얻은(또는 잃은) 만큼 움직인다. 티어가 바뀌었으면 경험치 레벨업처럼
// 두 단계로 간다 — 승급은 100%까지 찼다가 0%에서 새 티어를 채우고, 강등은 0%까지 비웠다가
// 100%에서 내려온다. 그래야 "경계를 넘었다"는 게 바 하나로 읽힌다.
function animateEndRankBar(rankResult) {
  endRankCardEl.hidden = false;
  const after = rankResult.rankPoints;
  const beforeRp = addRankPoints(after, -rankResult.delta);
  const beforeProgress = getDisplayRankProgress(beforeRp, myRankPosition);
  const afterProgress = getDisplayRankProgress(after, myRankPosition);
  const display = getDisplayRankInfo(after, myRankPosition);

  // 엠블럼·이름은 **매치 뒤** 랭크다(지금 내 랭크가 무엇인지가 중요하다).
  endRankEmblemEl.innerHTML = rankEmblemSvg(display.rank, display.division, { size: 46, id: "endrank" });
  endRankLabelEl.textContent = translateRankLabel(display.rank, display.division);
  const sign = rankResult.delta >= 0 ? "+" : "";
  endRankDeltaEl.textContent = `${sign}${rankResult.delta} RP`;

  // 왜 그 점수인지 — 범위 점수에 얹힌 항들을 한 줄로 적는다
  // ("브론즈 +10 RP · 라운드 +12 RP · 처치/사망 +3 RP"). 전부 퍼센트가 아니라 RP
  // 절대값이다(배수가 아니라 덧셈이라서). 0인 항목은 내역에서 빠져 줄이 짧아진다.
  const perf = rankResult.performance ?? [];
  endRankPerfEl.hidden = perf.length === 0;
  if (perf.length > 0) {
    endRankPerfEl.textContent = perf
      .map((p) => (p.kind === "rank"
        ? t("rankPerf_rank", translateRankLabel(p.rank, null), signed(p.rp))
        : t(`rankPerf_${p.kind}`, signed(p.rp))))
      .join(" · ");
  }
  endRankDeltaEl.classList.toggle("minus", rankResult.delta < 0);
  endRankCardEl.style.setProperty("--rank-color", RANK_COLORS[display.rank] ?? "var(--accent)");

  const setBar = (percent, progress, animated) => {
    endRankFillEl.style.transition = animated ? "width 0.9s cubic-bezier(0.2, 0.8, 0.2, 1)" : "none";
    endRankFillEl.style.width = `${Math.max(0, Math.min(100, percent))}%`;
    endRankPointsEl.textContent = progress.needed == null
      ? t("endRankPointsMax", progress.current)
      : t("endRankPoints", progress.current, progress.needed);
  };

  setBar(beforeProgress.percent, beforeProgress, false);
  const tierChanged = beforeProgress.tierIndex !== afterProgress.tierIndex;
  const promoted = after > beforeRp;

  endTimers.push(setTimeout(() => {
    if (!tierChanged) {
      setBar(afterProgress.percent, afterProgress, true);
      return;
    }
    // 1단계 — 경계까지 채우거나 비운다.
    setBar(promoted ? 100 : 0, beforeProgress, true);
    // 2단계 — 반대쪽 끝으로 순간이동한 뒤 새 티어의 비율로 움직인다.
    endTimers.push(setTimeout(() => {
      setBar(promoted ? 0 : 100, afterProgress, false);
      endTimers.push(setTimeout(() => setBar(afterProgress.percent, afterProgress, true), 60));
    }, 950));
  }, END_INTRO_MS + 700)); // 경험치 내역이 들어오는 동안 기다린다(경험치 바와 같은 호흡)
}

// 결과창 레벨 배지 + 막대 색을 레벨에 맞춘다. pop이면 새 레벨 배지가 튀어 오른다(레벨업 순간).
function setEndExpLevel(level, pop) {
  setLevelTier(endExpBadgeEl.parentElement, level);
  endExpBadgeEl.innerHTML = levelBadgeHtml(level, 40);
  endExpBadgeEl.classList.remove("lvPop");
  if (pop) {
    void endExpBadgeEl.offsetWidth; // 같은 클래스를 다시 붙여도 애니메이션이 처음부터 돌게
    endExpBadgeEl.classList.add("lvPop");
  }
}

function animateEndExpBar(before, progress) {
  endExpLevelEl.classList.remove("levelUp");
  endExpLevelEl.textContent = `Lv.${formatLevelFull(before.level)}`;
  setEndExpLevel(before.level, false);
  setExpFillInstant(Math.min(100, (before.exp / before.expToNext) * 100), before.exp, before.expToNext);

  const FILL_MS = 950;
  const START_DELAY = END_INTRO_MS + 620; // 결과 글자와 내역 줄이 들어오는 동안 기다린다
  endTimers.push(setTimeout(() => {
    if (!progress.leveledUp) {
      setExpFillAnimated(Math.min(100, (progress.exp / progress.expToNext) * 100), progress.exp, progress.expToNext);
      return;
    }
    setExpFillAnimated(100, before.expToNext, before.expToNext);
    endExpAnimTimer = setTimeout(() => {
      endExpLevelEl.textContent = "LEVEL UP!";
      endExpLevelEl.classList.add("levelUp");
      setEndExpLevel(progress.level, true);
      setExpFillInstant(0, 0, progress.expToNext);
      requestAnimationFrame(() => {
        setExpFillAnimated(Math.min(100, (progress.exp / progress.expToNext) * 100), progress.exp, progress.expToNext);
        endExpAnimTimer = setTimeout(() => {
          endExpLevelEl.textContent = `Lv.${formatLevelFull(progress.level)}`;
          endExpLevelEl.classList.remove("levelUp");
        }, FILL_MS);
      });
    }, FILL_MS);
  }, START_DELAY));
}

// transition을 잠깐 꺼서 순간이동시키고, 다음 프레임에 다시 켜야 그 뒤의 애니메이션이
// 정상적으로 재생된다(트랜지션이 켜진 채로 값을 두 번 빠르게 바꾸면 중간 값에서 시작해버림).
function setExpFillInstant(percent, expText, expToNextText) {
  endExpFillEl.style.transition = "none";
  endExpFillEl.style.width = `${percent}%`;
  endExpTextEl.textContent = `${fmtExp(expText)} / ${fmtExp(expToNextText)}`;
  void endExpFillEl.offsetWidth; // 강제 리플로우 — 위 스타일을 즉시 반영시킨다
  endExpFillEl.style.transition = "";
}

function setExpFillAnimated(percent, expText, expToNextText) {
  endExpFillEl.style.width = `${percent}%`;
  endExpTextEl.textContent = `${fmtExp(expText)} / ${fmtExp(expToNextText)}`;
}

export function hideEndScreen() {
  clearEndAnimations();
  closeRankMotion(); // 모션이 떠 있는 채로 다시 시작하면 새 매치 위에 그대로 남는다
  endScreenEl.hidden = true;
}

export function isEndScreenOpen() {
  return !endScreenEl.hidden;
}

// 메뉴 화면에서 M/N 키로 맵·봇 난이도를 고를 때 지금 선택된 값을 보여 준다.
export function setMapLabel(text) {
  mapLabelEl.textContent = text;
}

export function setDifficultyLabel(text) {
  difficultyLabelEl.textContent = text;
}

// T키로 랭크전 인원(1v1/2v2/3v3, 사용자 요청 — "2대2 및 3대3도 추가해줘")을 고를 때 지금
// 선택된 값을 보여 준다. "1v1"/"2v2"/"3v3"은 숫자+v라 언어와 무관해서 번역 사전을
// 거치지 않고 main.js가 그대로 문자열을 만들어 넘긴다(map/difficulty 라벨과 다른 점).
export function setTeamSizeLabel(text) {
  teamSizeLabelEl.textContent = text;
  // 메뉴의 랭크전 인원 칸과 랭크전 카드의 칩도 같은 값으로(사용자 요청 — "로비도 훨씬 세련되게").
  pvpFindSizeEl.textContent = text;
  rankPlaySizeEl.textContent = text;
  for (const b of teamSizeSegEl.querySelectorAll("button")) b.classList.toggle("on", `${b.dataset.size}v${b.dataset.size}` === text);
}

// 메뉴의 랭크전 인원 칸(1v1/2v2/3v3)을 눌렀을 때 — main.js가 T키와 같은 규칙(신뢰도 50 이하면 단체전
// 금지)으로 받아들인다. 클릭이 메뉴 클릭(=로비 입장)으로 번지지 않게 막는다.
export function onTeamSizePick(callback) {
  teamSizeSegEl.addEventListener("click", (e) => {
    e.stopPropagation();
    const b = e.target.closest?.("button[data-size]");
    if (b) callback(Number(b.dataset.size));
  });
}

// ── 일반 매치 인원 고르기(사용자 요청 — "1대1, 2대2, 3대3은 일반매치 누르면은 고를수 있게. 비율 맞게
// 세로 형식으로 좀 많이 고퀄하게") ──────────────────────────────────────────────────────────
// index.html의 #normalPicker — 세로 카드 셋. 잠긴 칸: 신뢰도 50 이하면 2v2·3v3, 방(파티)에 있으면
// 방 인원보다 작은 판. 1/2/3 키로도 고르고 Esc나 바깥 클릭으로 닫는다.
let normalPickHandler = null;

export function onNormalPick(callback) {
  normalPickHandler = callback;
}

function pickNormal(size) {
  const card = normalPickerEl.querySelector(`.npCard[data-size="${size}"]`);
  if (!card || card.disabled) return;
  hideNormalPicker();
  normalPickHandler?.(size);
}

// teamBlocked: 신뢰도로 단체전이 막혔나, minSize: 방 인원(혼자면 1).
export function showNormalPicker({ teamBlocked = false, minSize = 1 } = {}) {
  for (const card of normalPickerEl.querySelectorAll(".npCard")) {
    const size = Number(card.dataset.size);
    const lockReason = size < minSize ? t("npLockParty", minSize)
      : teamBlocked && size > 1 ? t("npLockTrust") : "";
    card.disabled = Boolean(lockReason);
    const lock = card.querySelector(".npLock");
    lock.hidden = !lockReason;
    lock.textContent = lockReason;
  }
  normalPickerEl.hidden = false;
  // 열자마자 키보드로 고를 수 있게 첫 번째로 열린 칸에 초점을 둔다.
  normalPickerEl.querySelector(".npCard:not(:disabled)")?.focus({ preventScroll: true });
}

export function hideNormalPicker() {
  normalPickerEl.hidden = true;
}

export function isNormalPickerOpen() {
  return !normalPickerEl.hidden;
}

normalPickerEl.addEventListener("click", (e) => {
  e.stopPropagation();
  const card = e.target.closest?.(".npCard");
  if (card) {
    pickNormal(Number(card.dataset.size));
    return;
  }
  if (e.target === normalPickerEl) hideNormalPicker(); // 바깥(어두운 배경)을 누르면 닫는다
});
// 접히는 조작법 — 펼치는 클릭이 메뉴 클릭(=로비 입장)으로 번지지 않게.
document.querySelector("#menu .mHelp")?.addEventListener("click", (e) => e.stopPropagation());

// ── 메뉴 화면 고르기(사용자 요청 — "전꺼로 바꾸고 싶은 사람들을 위해 설정에서 메뉴 화면을 이번꺼랑
// 전꺼로 자유자재로 바꿀수 있게") ───────────────────────────────────────────────────────────
// "dashboard"(새 디자인, 기본) | "classic"(이전 디자인). 같은 요소를 CSS로 다르게 놓을 뿐이라
// (#blocker[data-layout], style.css) 버튼·기능은 둘 다 똑같다. 고른 값은 이 브라우저에 남긴다 —
// 계정이 아니라 화면 취향이라 언어 설정과 같은 자리(localStorage)에 둔다.
const MENU_LAYOUT_KEY = "duels.menuLayout";
const layoutOptionButtons = [...document.querySelectorAll(".layoutOption")];

function storedMenuLayout() {
  try {
    return localStorage.getItem(MENU_LAYOUT_KEY) === "classic" ? "classic" : "dashboard";
  } catch {
    return "dashboard";
  }
}

function applyMenuLayout(layout) {
  blockerEl.dataset.layout = layout;
  for (const btn of layoutOptionButtons) btn.classList.toggle("active", btn.dataset.layout === layout);
}

for (const btn of layoutOptionButtons) {
  btn.addEventListener("click", (e) => {
    e.stopPropagation();
    const layout = btn.dataset.layout === "classic" ? "classic" : "dashboard";
    try { localStorage.setItem(MENU_LAYOUT_KEY, layout); } catch { /* 프라이빗 모드 — 이번 접속에만 */ }
    applyMenuLayout(layout);
  });
}
applyMenuLayout(storedMenuLayout());
normalPickerCloseEl.addEventListener("click", (e) => {
  e.stopPropagation();
  hideNormalPicker();
});
document.addEventListener("keydown", (e) => {
  if (normalPickerEl.hidden) return;
  if (e.code === "Escape") {
    hideNormalPicker();
  } else if (e.code === "Digit1" || e.code === "Digit2" || e.code === "Digit3") {
    e.preventDefault();
    pickNormal(Number(e.code.slice(-1)));
  }
});

// 결과창의 "로비로 나가기"(사용자 요청) — 매치를 끝내고 시작 화면으로 돌아간다.
export function onEndLobbyClick(callback) {
  endLobbyButtonEl.addEventListener("click", (e) => {
    e.stopPropagation();
    callback();
  });
}

export function onRestartClick(callback) {
  el("restartButton").addEventListener("click", (e) => {
    e.stopPropagation();
    callback();
  });
}

export function showAuthGate() {
  exitLoginTwoFactor();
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

// 비밀번호 보기 — 누를 때마다 글자를 보였다 감춘다(로그인 화면 다시 꾸밈 때 더함).
el("authPeekBtn").addEventListener("click", (e) => {
  e.preventDefault();
  const show = authPasswordEl.type === "password";
  authPasswordEl.type = show ? "text" : "password";
  e.currentTarget.setAttribute("aria-pressed", String(show));
  authPasswordEl.focus();
});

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

// ── 로그인 2단계 인증(0. 설계/24. 계정 관리.md "2단계 인증", 3. 서버/two_factor.py) ─────────────────────────────
// 비밀번호가 맞았는데 2단계 인증을 켜 둔 계정이면 main.js가 startLoginTwoFactor를 부른다. 이 단계가 화면(칸 6개 · 남은 시간 막대 ·
// 다시 받기 기다림)을 맡고, 서버 요청은 main.js가 넘긴 send(email) · verify(code)가 한다 — 실패하면 Error의 code(서버가 준 까닭)로
// 지금 언어의 안내를 고른다. err.abort가 붙어 오거나 code가 "ticket"이면 이 로그인은 끝난 것이라 로그인 단계로 돌아간다.
const authLoginStepEl = el("authLoginStep");
const authTwoFactorEl = el("authTwoFactor");
const authTfIntroEl = el("authTfIntro");
const authTfFormEl = el("authTfForm");
const authTfEmailEl = el("authTfEmail");
const authTfSendBtnEl = el("authTfSendBtn");
const authTfCodeEl = el("authTfCode");
const authTfCodeInputEl = el("authTfCodeInput");
const authTfCellEls = [...authTfCodeEl.querySelectorAll(".agCodeCell")];
const authTfTimerEl = el("authTfTimer");
const authTfBarEl = el("authTfBar");
const authTfInfoEl = el("authTfInfo");
const authTfErrorEl = el("authTfError");
const authTfVerifyBtnEl = el("authTfVerifyBtn");
const authTfBackBtnEl = el("authTfBackBtn");

const TF_CODE_LEN = 6;
// 서버(two_factor.py의 CODE_ALPHABET)는 영문 대문자와 숫자만 쓴다(헷갈리는 I · O · 0 · 1은 아예 없다). 소문자는 대문자로 바꾸고,
// 붙여 넣은 글의 빈칸 · 기호는 버린다.
const tfCleanCode = (raw) => String(raw ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, TF_CODE_LEN);
const tfClock = (sec) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}`;

// 실패 까닭(서버의 code) → 지금 언어의 안내. 이메일이 틀린 것은 로그인(등록한 주소와 다름)과 설정(주소 모양이 틀림)이 뜻이 달라
// 부르는 쪽이 고른다. 모르는 까닭은 서버가 준 문구 그대로.
function twoFactorErrorText(err, emailKey = "tfErr_emailInvalid") {
  switch (err?.code) {
    case "email": return t(emailKey);
    case "wait": return t("tfErr_wait", err.retryAfter ?? 15);
    case "missing": case "expired": case "invalid": case "locked": case "ticket": case "password":
      return t(`tfErr_${err.code}`);
    default: return err?.message ?? "";
  }
}

let loginTf = null; // { send, verify, emailHint, codeSeconds, resendSeconds, codeDeadline, resendAt, sentOnce, expired, busy }
let loginTfTimer = 0;

function tfSetError(message) {
  authTfErrorEl.textContent = message ?? "";
  authTfErrorEl.hidden = !message;
}

function tfSetInfo(text, kind = "") {
  authTfInfoEl.textContent = text ?? "";
  authTfInfoEl.dataset.kind = kind;
}

// 칸 6개를 숨은 입력 칸의 글자로 채운다 — 새로 들어온 글자는 톡 튀어나오고, 다음에 적을 칸에 깜빡이는 커서가 선다.
function tfRenderCells() {
  const value = authTfCodeInputEl.value;
  const focused = document.activeElement === authTfCodeInputEl;
  authTfCellEls.forEach((cell, i) => {
    const ch = value[i] ?? "";
    if (cell.textContent !== ch) {
      cell.textContent = ch;
      cell.classList.remove("pop");
      if (ch) {
        void cell.offsetWidth;
        cell.classList.add("pop");
      }
    }
    cell.classList.toggle("filled", Boolean(ch));
    cell.classList.toggle("cur", focused && i === value.length);
  });
  authTfCodeEl.classList.toggle("full", value.length === TF_CODE_LEN);
}

// 0.2초마다 — 다시 받기 단추의 기다림, 남은 시간 글씨와 막대, 1분이 지나면 번호를 못 쓰게 바꾼다.
function tfTick() {
  const tf = loginTf;
  if (!tf) return;
  const now = Date.now();
  const wait = Math.ceil((tf.resendAt - now) / 1000);
  authTfSendBtnEl.disabled = tf.busy || wait > 0;
  authTfSendBtnEl.textContent = wait > 0 ? t("tfResendIn", wait) : t(tf.sentOnce ? "tfResendBtn" : "tfSendBtn");
  const field = authTfCodeEl.parentElement;
  if (tf.codeDeadline) {
    const left = Math.max(0, tf.codeDeadline - now);
    const sec = Math.ceil(left / 1000);
    authTfTimerEl.textContent = left > 0 ? t("tfTimeLeft", tfClock(sec)) : "";
    authTfBarEl.style.transform = `scaleX(${(left / (tf.codeSeconds * 1000)).toFixed(4)})`;
    field.classList.toggle("low", left > 0 && sec <= 10);
    if (left <= 0 && !tf.expired) tfExpire();
  } else {
    authTfTimerEl.textContent = "";
    authTfBarEl.style.transform = "scaleX(0)";
    field.classList.remove("low");
  }
  authTfVerifyBtnEl.disabled = tf.busy || tf.expired;
}

// 번호의 효력이 사라졌다(1분이 지났거나, 서버가 만료 · 잠김이라고 했다) — 다시 받아야 한다.
function tfExpire() {
  const tf = loginTf;
  if (!tf) return;
  tf.expired = true;
  tf.codeDeadline = 0;
  authTfCodeEl.classList.add("expired");
  authTfCodeEl.classList.remove("ready");
  tfSetInfo(t("tfErr_expired"), "warn");
}

async function tfSend() {
  const tf = loginTf;
  if (!tf || tf.busy || Date.now() < tf.resendAt) return;
  const email = authTfEmailEl.value.trim();
  if (!email) {
    tfSetError(t("tfEmailNeeded"));
    authTfEmailEl.focus();
    return;
  }
  tf.busy = true;
  tfSetError(null);
  tfTick();
  try {
    const res = await tf.send(email);
    if (loginTf !== tf) return;
    const now = Date.now();
    tf.sentOnce = true;
    tf.expired = false;
    tf.codeSeconds = res?.expiresIn ?? tf.codeSeconds;
    tf.codeDeadline = now + tf.codeSeconds * 1000;
    tf.resendAt = now + (res?.resendIn ?? tf.resendSeconds) * 1000;
    authTfCodeEl.classList.remove("expired", "bad", "good");
    authTfCodeEl.classList.add("ready");
    authTfCodeInputEl.value = "";
    tfSetInfo(t("tfSent"), "ok");
    authTfCodeInputEl.focus();
    tfRenderCells();
  } catch (err) {
    if (loginTf !== tf) return;
    if (err.abort || err.code === "ticket") {
      abortLoginTwoFactor(err.abort ? err.message : twoFactorErrorText(err));
      return;
    }
    if (err.code === "wait") tf.resendAt = Date.now() + (err.retryAfter ?? tf.resendSeconds) * 1000;
    tfSetError(twoFactorErrorText(err, "tfErr_emailMismatch"));
  } finally {
    tf.busy = false;
    tfTick();
  }
}

async function tfVerify() {
  const tf = loginTf;
  if (!tf || tf.busy) return;
  const code = tfCleanCode(authTfCodeInputEl.value);
  let error = null;
  if (!tf.sentOnce) error = t("tfErr_missing");
  else if (tf.expired) error = t("tfErr_expired");
  else if (code.length < TF_CODE_LEN) error = t("tfCodeShort");
  if (error) {
    tfSetError(error);
    (tf.sentOnce ? authTfCodeInputEl : authTfEmailEl).focus();
    return;
  }
  tf.busy = true;
  tfSetError(null);
  tfTick();
  try {
    await tf.verify(code);
    // 맞았다 — main.js가 게임으로 들어가며 로그인 화면을 닫는다. 다음에 로그인 화면이 뜨면(showAuthGate) 로그인 단계부터다.
    authTfCodeEl.classList.add("good");
  } catch (err) {
    if (loginTf !== tf) return;
    if (err.abort || err.code === "ticket") {
      abortLoginTwoFactor(err.abort ? err.message : twoFactorErrorText(err));
      return;
    }
    tfSetError(twoFactorErrorText(err));
    if (err.code === "expired" || err.code === "locked") tfExpire();
    if (err.code === "invalid") {
      // 칸을 흔들고 비운다 — 바로 다시 적을 수 있게.
      authTfCodeEl.classList.remove("bad");
      void authTfCodeEl.offsetWidth;
      authTfCodeEl.classList.add("bad");
      setTimeout(() => {
        if (loginTf !== tf) return;
        authTfCodeInputEl.value = "";
        tfRenderCells();
      }, 420);
      authTfCodeInputEl.focus();
    }
  } finally {
    tf.busy = false;
    tfTick();
  }
}

// 로그인 단계로 돌아간다(다른 계정으로 · 로그인 시간 지남 · 다른 곳에서 플레이 중).
function exitLoginTwoFactor() {
  loginTf = null;
  clearInterval(loginTfTimer);
  loginTfTimer = 0;
  authTwoFactorEl.hidden = true;
  authLoginStepEl.hidden = false;
}

function abortLoginTwoFactor(message) {
  exitLoginTwoFactor();
  setAuthError(message || null);
  authPasswordEl.value = "";
  authPasswordEl.focus();
}

export function startLoginTwoFactor({ emailHint = "", codeSeconds = 60, resendSeconds = 15 } = {}, { send, verify }) {
  loginTf = {
    send, verify, emailHint, codeSeconds, resendSeconds,
    codeDeadline: 0, resendAt: 0, sentOnce: false, expired: false, busy: false,
  };
  setAuthError(null);
  authTfIntroEl.textContent = t("tfLoginIntro", emailHint);
  authTfEmailEl.value = "";
  authTfCodeInputEl.value = "";
  authTfCodeEl.className = "agCode";
  tfSetError(null);
  tfSetInfo(t("tfCodeHint"));
  tfRenderCells();
  authLoginStepEl.hidden = true;
  authTwoFactorEl.hidden = false;
  clearInterval(loginTfTimer);
  loginTfTimer = setInterval(tfTick, 200);
  tfTick();
  authTfEmailEl.focus();
}

authTfSendBtnEl.addEventListener("click", (e) => {
  e.preventDefault();
  tfSend();
});
// 이메일 칸에서 Enter는 "인증 번호 받기"(폼 제출 = 확인이 아니라).
authTfEmailEl.addEventListener("keydown", (e) => {
  if (e.key !== "Enter") return;
  e.preventDefault();
  tfSend();
});
authTfCodeInputEl.addEventListener("input", () => {
  const clean = tfCleanCode(authTfCodeInputEl.value);
  if (authTfCodeInputEl.value !== clean) authTfCodeInputEl.value = clean;
  authTfCodeEl.classList.remove("bad");
  tfSetError(null);
  tfRenderCells();
  // 6자리가 다 차면 바로 확인한다.
  if (clean.length === TF_CODE_LEN && loginTf?.sentOnce && !loginTf.expired) tfVerify();
});
for (const type of ["focus", "blur", "keyup", "click"]) authTfCodeInputEl.addEventListener(type, tfRenderCells);
authTfFormEl.addEventListener("submit", (e) => {
  e.preventDefault();
  tfVerify();
});
authTfBackBtnEl.addEventListener("click", (e) => {
  e.preventDefault();
  abortLoginTwoFactor(null);
});
window.addEventListener("duels:languagechange", () => {
  if (!loginTf) return;
  authTfIntroEl.textContent = t("tfLoginIntro", loginTf.emailHint);
  if (!authTfInfoEl.dataset.kind) tfSetInfo(t("tfCodeHint"));
  else if (authTfInfoEl.dataset.kind === "ok") tfSetInfo(t("tfSent"), "ok");
  else if (authTfInfoEl.dataset.kind === "warn") tfSetInfo(t("tfErr_expired"), "warn");
  tfTick();
});

// 프로필 화면이 닉네임과 머리글자에 쓴다 — profile 객체에는 username 게터가 없고(계산에
// 안 쓰이는 값이라) 로그인할 때 이 함수로만 들어오기 때문에, 여기서 한 번 기억해 둔다.
let authUsername = null;

export function setAuthUser(username) {
  authUsername = username ?? null;
  authUserLabelEl.innerHTML = username ? nameHtml(username) + (getLanguage() === "ko" ? "님" : "") : "";
  // 머리글자 아바타(친구 탭과 같은 방식)
  authUserAvatarEl.textContent = username ? [...username][0].toUpperCase() : "";
  authUserAvatarEl.hidden = !username;
  trackFrame(authUserAvatarEl, username ?? ""); // 단 테두리(시즌 프로 · 엘리트) — main.js가 내 값을 고정해 둔다(pinFrame)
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
    e.stopPropagation(); // 메뉴 클릭(=로비 입장)으로 번지지 않게
    callback();
  });
}

// 일반 매치 — 사람과 붙지만 랭크 포인트가 움직이지 않는다. 신뢰도·이탈 페널티로 잠기지 않는다
// (1v1은 언제나 할 수 있다 — 0. 설계/8. 신뢰도.md).
export function onNormalFindClick(callback) {
  normalFindButtonEl.addEventListener("click", (e) => {
    e.stopPropagation();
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
  // 랭크전을 막는 이유는 두 가지고(시간이 지나면 풀리는 큐 페널티, 직접 되돌려야 풀리는
  // 신뢰도) 버튼 하나를 공유한다 — 둘 중 하나라도 걸려 있으면 잠근다. 예전에는 여기서
  // 큐 페널티가 없으면 무조건 disabled = false로 풀어 버렸으니, 신뢰도 쪽을 따로 적으면
  // 서로 덮어쓰게 된다.
  const trustBlocked = !profile.canPlayRanked;
  trustLockTextEl.hidden = !trustBlocked;
  if (trustBlocked) {
    trustLockTextEl.textContent = t("trustLockRanked", profile.trust, pointsToUnlockRanked(profile.trust));
  }
  pvpFindButtonEl.disabled = remaining > 0 || trustBlocked;
  rankPlayButtonEl.disabled = pvpFindButtonEl.disabled; // 랭크전 허브의 시작 버튼도 같은 이유로 잠긴다
  if (remaining <= 0) {
    pvpPenaltyTextEl.hidden = true;
    if (pvpPenaltyTimerId !== null) {
      clearInterval(pvpPenaltyTimerId);
      pvpPenaltyTimerId = null;
    }
    return;
  }
  pvpPenaltyTextEl.hidden = false;
  pvpPenaltyTextEl.textContent = t("pvpPenaltyText", formatCountdown(remaining));
  if (pvpPenaltyTimerId === null) {
    pvpPenaltyTimerId = setInterval(() => syncPvpPenaltyUI(profile), 1000);
  }
}

// ── 신뢰도 화면(사용자 요청 — "신뢰도 버튼도 넣어줘", "신뢰도도 더 세련되게 바꿔줘") ──────────
// 숫자 하나만 보여주면 "왜 깎였고 어떻게 되돌리나"를 알 수 없다. 그래서
//   - 270° 고리에 기준치(50·70) 눈금을 박아 지금 위치를 보여주고,
//   - 지금 할 수 있는 매치 세 칸(일반 1v1 · 단체전 · 랭크전)에 잠겼으면 "몇 점 더 · 완주 몇 판"을,
//   - 다음 이탈·다음 완주에 움직일 양과 연속 완주 칸(1 → 2 → 3)을 적는다.
// 상태(완벽·양호 / 랭크전 잠김 / 단체전까지 잠김)는 패널의 data-lock이 색을 갈아 끼운다(src/style.css).
const TRUST_ARC = 75; // 고리가 원의 몇 %인가 — 270°(아래가 비어 있다)
const TRUST_ARC_START = 135; // 고리가 시작하는 각도(SVG 기준, 오른쪽 0° · 시계 방향) — 왼쪽 아래

function trustArcPoint(fraction, radius) {
  const angle = ((TRUST_ARC_START + 270 * fraction) * Math.PI) / 180;
  return [120 + radius * Math.cos(angle), 120 + radius * Math.sin(angle)];
}

// 계기판 둘레 — 값이 안 바뀌므로 한 번만 그린다(사용자 요청 — "신뢰도 훨씬 고퀄하게").
//   - 구간 띠: 고리 바깥의 가는 띠가 0~50(단체전까지 잠김) 빨강 · 50~70(랭크전 잠김) 주황 · 70~100(모두 열림) 초록.
//   - 눈금: 5마다 짧은 눈금, 0 · 50 · 70 · 100은 긴 눈금과 숫자. 기준치(50 · 70) 눈금은 넘어서면 밝아진다(style.css).
(function drawTrustDial() {
  const zones = [
    { from: 0, to: TRUST_TEAM_MIN, cls: "team" },
    { from: TRUST_TEAM_MIN, to: TRUST_RANKED_MIN, cls: "ranked" },
    { from: TRUST_RANKED_MIN, to: TRUST_MAX, cls: "open" },
  ];
  trustZonesEl.innerHTML = zones.map(({ from, to, cls }) => {
    const len = (TRUST_ARC * (to - from)) / TRUST_MAX;
    const offset = -(TRUST_ARC * from) / TRUST_MAX;
    // 구간 사이에 틈을 조금 둔다(0.6) — 띠가 이어진 한 줄이 아니라 세 조각으로 읽히게.
    return `<circle class="tZone ${cls}" cx="120" cy="120" r="106" pathLength="100" style="stroke-dasharray:${Math.max(0, len - 0.6).toFixed(2)} 100;stroke-dashoffset:${(offset - 0.3).toFixed(2)}"/>`;
  }).join("");
  const major = new Map([[0, ""], [TRUST_TEAM_MIN, "team"], [TRUST_RANKED_MIN, "ranked"], [TRUST_MAX, ""]]);
  let out = "";
  for (let v = 0; v <= TRUST_MAX; v += 5) {
    const f = v / TRUST_MAX;
    const big = major.has(v);
    const [x1, y1] = trustArcPoint(f, big ? 98.5 : 100);
    const [x2, y2] = trustArcPoint(f, big ? 112 : 103.5);
    out += `<line class="tTick${big ? ` major ${major.get(v)}` : ""}" x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}"/>`;
    if (big) {
      const [tx, ty] = trustArcPoint(f, 124);
      out += `<text class="tTickLabel ${major.get(v)}" x="${tx.toFixed(1)}" y="${ty.toFixed(1)}">${v}</text>`;
    }
  }
  trustTicksEl.innerHTML = out;
})();

// 고리 끝의 손잡이 — 지금 값(0~100)의 자리에 둔다. 열 때 고리가 차오르는 동안 같이 따라간다(showTrust).
function placeTrustKnob(value) {
  const [x, y] = trustArcPoint(Math.max(0, Math.min(TRUST_MAX, value)) / TRUST_MAX, 92);
  trustKnobEl.setAttribute("transform", `translate(${x.toFixed(1)} ${y.toFixed(1)})`);
}

const GATE_ICON_OPEN = '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.2 4.2L19 7"/></svg>';
const GATE_ICON_LOCK = '<svg viewBox="0 0 24 24"><rect x="5" y="10.5" width="14" height="10" rx="2.2"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/></svg>';

function setTrustGate(gateEl, { open, req, need, progress = 100 }) {
  gateEl.classList.toggle("open", open);
  gateEl.classList.toggle("locked", !open);
  // 잠긴 칸 아래의 가는 막대 — 열리기까지 얼마나 왔나(지금 값 ÷ 열리는 값). 열린 칸은 꽉 찬다.
  gateEl.style.setProperty("--p", `${open ? 100 : Math.max(0, Math.min(100, progress)).toFixed(1)}%`);
  gateEl.querySelector(".tGateIcon").innerHTML = open ? GATE_ICON_OPEN : GATE_ICON_LOCK;
  if (req != null) gateEl.querySelector(".tGateReq").textContent = req;
  gateEl.querySelector(".tGateState").textContent = open ? t("trustGateOpen") : need;
}

export function syncTrustUI(profile) {
  const trust = profile.trust;
  const streak = profile.trustCleanStreak;
  const lock = profile.trustLock;
  trustPanelEl.dataset.lock = lock;
  trustPanelEl.classList.toggle("perfect", trust >= TRUST_MAX);
  trustValueEl.textContent = String(trust);
  // 메뉴의 신뢰도 버튼에도 지금 값을 작은 칩으로 — 잠겼으면 색이 바뀐다.
  trustButtonValueEl.textContent = String(trust);
  trustButtonValueEl.dataset.lock = lock;

  const fill = (TRUST_ARC * trust) / TRUST_MAX;
  for (const arc of [trustArcEl, trustArcGlowEl]) arc.style.strokeDasharray = `${fill} 100`;
  placeTrustKnob(trust);
  trustStateEl.textContent = lock === "team" ? t("trustStateTeam")
    : lock === "ranked" ? t("trustStateRanked")
    : trust >= TRUST_MAX ? t("trustStatePerfect") : t("trustStateGood");

  if (lock === "team") {
    trustStatusEl.textContent = t("trustStatusTeamLocked", pointsToUnlockTeam(trust), pointsToUnlockRanked(trust));
  } else if (lock === "ranked") {
    trustStatusEl.textContent = t("trustStatusRankedLocked", pointsToUnlockRanked(trust));
  } else {
    trustStatusEl.textContent = t("trustStatusOk", trust - TRUST_RANKED_MIN);
  }

  // 할 수 있는 매치 — 1v1 일반 매치는 언제나 열려 있다(완주해서 신뢰도를 되돌릴 길이 늘 남아야 한다).
  setTrustGate(trustGateEls.normal, { open: true, req: `1v1 · ${t("trustGateAlways")}` });
  setTrustGate(trustGateEls.team, {
    open: lock !== "team",
    req: `2v2·3v3 · ${t("trustGateReq", TRUST_TEAM_MIN)}`,
    need: t("trustGateNeed", pointsToUnlockTeam(trust), matchesToExceed(trust, streak, TRUST_TEAM_MIN)),
    progress: (trust / (trust + pointsToUnlockTeam(trust))) * 100,
  });
  setTrustGate(trustGateEls.ranked, {
    open: lock === "none",
    req: t("trustGateReq", TRUST_RANKED_MIN),
    need: t("trustGateNeed", pointsToUnlockRanked(trust), matchesToExceed(trust, streak, TRUST_RANKED_MIN)),
    progress: (trust / (trust + pointsToUnlockRanked(trust))) * 100,
  });

  trustNextPenaltyEl.textContent = `-${profile.nextTrustPenalty}`;
  trustPenaltyNoteEl.textContent = t("trustPenaltyNote", profile.trustLeaveCount + 1);
  trustNextRecoveryEl.textContent = `+${profile.nextTrustRecovery}`;
  // 연속 완주 칸 — 다음 완주가 몇 번째 칸(+1/+2/+3)인지 켠다. 이미 100이면 더 오를 데가 없다.
  [...trustStreakPipsEl.children].forEach((pip, i) => {
    pip.classList.toggle("on", i < Math.min(streak, 3));
    pip.classList.toggle("next", i === Math.min(streak, 2) && trust < TRUST_MAX);
  });
  trustStreakNoteEl.textContent = t("trustStreakNote", streak);
  trustLeaveCountEl.textContent = String(profile.trustLeaveCount);
  // 신뢰도가 바뀌면 랭크전 버튼의 잠김 여부도 같이 바뀐다.
  syncPvpPenaltyUI(profile);
}

export function onTrustButtonClick(callback) {
  trustButtonEl.addEventListener("click", (e) => {
    e.stopPropagation();
    callback();
  });
}

export function onTrustClose(callback) {
  trustCloseButtonEl.addEventListener("click", (e) => {
    e.stopPropagation();
    callback();
  });
}

// 열 때마다 고리가 0에서 지금 값까지 차오르고, 가운데 숫자도 같이 올라간다 — 숫자만 툭 떠 있는
// 것보다 "얼마나 찼는지"가 먼저 눈에 들어온다. 움직임을 줄이도록 설정한 사용자에게는 바로 보여준다.
let trustCountRaf = 0;

export function showTrust() {
  trustScreenEl.hidden = false;
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
  const target = Number(trustValueEl.textContent) || 0;
  const dash = trustArcEl.style.strokeDasharray;
  const arcs = [trustArcEl, trustArcGlowEl];
  for (const arc of arcs) {
    arc.style.transition = "none";
    arc.style.strokeDasharray = "0 100";
  }
  void trustArcEl.getBoundingClientRect(); // 0에서 시작한 상태를 한 번 그려 둬야 전환이 걸린다
  requestAnimationFrame(() => {
    for (const arc of arcs) {
      arc.style.transition = "";
      arc.style.strokeDasharray = dash;
    }
  });
  cancelAnimationFrame(trustCountRaf);
  const startedAt = performance.now();
  placeTrustKnob(0);
  const step = (now) => {
    const k = Math.min(1, (now - startedAt) / 1000);
    const eased = 1 - (1 - k) ** 3;
    trustValueEl.textContent = String(Math.round(target * eased));
    placeTrustKnob(target * eased); // 손잡이가 고리 끝을 따라 올라간다
    if (k < 1) trustCountRaf = requestAnimationFrame(step);
  };
  trustCountRaf = requestAnimationFrame(step);
}

export function hideTrust() {
  trustScreenEl.hidden = true;
}

// ── 패스(사용자 요청 — "이제는 패스라는 거를 만들어줘", 0. 설계/13. 패스.md) ──────────────────────
// 시작 메뉴의 패스 카드와 패스 창. 값은 전부 profile.passStatus() 한 덩어리에서 온다 — 트랙 100칸은
// 처음 한 번만 만들고(보상표는 config.js의 PASS.rewards에서 바로 계산), 그 뒤엔 칸의 상태만 바꾼다.
const passCardEl = el("passCard");
const menuPassLevelEl = el("menuPassLevel");
const menuPassFillEl = el("menuPassFill");
const menuPassTokensEl = el("menuPassTokens");
const menuPassQuestsEl = el("menuPassQuests");
const menuPassRoyalEl = el("menuPassRoyal");
const menuPassBadgeEl = el("menuPassBadge");
const passScreenEl = el("passScreen");
const passPanelEl = el("passPanel");
const passCloseButtonEl = el("passCloseButton");
const passMonthLabelEl = el("passMonthLabel");
const passEndsInEl = el("passEndsIn");
const passLevelEl = el("passLevel");
const passTokenTextEl = el("passTokenText");
const passTokenFillEl = el("passTokenFill");
const passTrackEl = el("passTrack");
const passRoyalRailEl = el("passRoyalRail");
const passJumpButtonEl = el("passJumpButton");
const passStatusEl = el("passStatus");
const passClaimAllButtonEl = el("passClaimAllButton");
const passClaimCountEl = el("passClaimCount");
const passQuestListEl = el("passQuestList");
const passQuestResetEl = el("passQuestReset");
const passRoyalDescEl = el("passRoyalDesc");
const passRoyalOwnedEl = el("passRoyalOwned");
const passRoyalBuyEl = el("passRoyalBuy");
const passBuyRubiesButtonEl = el("passBuyRubiesButton");
const passBuyCashButtonEl = el("passBuyCashButton");
const passBuyRubiesPriceEl = el("passBuyRubiesPrice");
const passBuyCashPriceEl = el("passBuyCashPrice");
const passTierChipEl = el("passTierChip");
const passUltimateStatsEl = el("passUltimateStats");
const passRoyalStatsEl = el("passRoyalStats");
const passUltimateRailEl = el("passUltimateRail");
const passUltimateDescEl = el("passUltimateDesc");
const passUltimateOwnedEl = el("passUltimateOwned");
const passUltimateBuyEl = el("passUltimateBuy");
const passUltimateRubiesButtonEl = el("passUltimateRubiesButton");
const passUltimateCashButtonEl = el("passUltimateCashButton");
const passUltimateRubiesPriceEl = el("passUltimateRubiesPrice");
const passUltimateCashPriceEl = el("passUltimateCashPrice");
const passRubyCountEl = el("passRubyCount");
const passRubyNeedEl = el("passRubyNeed");
const passRubyDrawButtonEl = el("passRubyDrawButton");
const passRubyResultEl = el("passRubyResult");
const passRingEl = el("passRing");
const passHeroChipsEl = el("passHeroChips");
const passTitleBoxEl = passHeroChipsEl.closest(".psTitleBox");
const passNextLevelLabelEl = el("passNextLevelLabel");
const passNextRowsEl = el("passNextRows");
const endPassEl = el("endPass");

const PASS_GRADE_KEYS = {
  easy: "passGradeEasy", normal: "passGradeNormal", hard: "passGradeHard",
  extreme: "passGradeExtreme", impossible: "passGradeImpossible",
};

let lastPassStatus = null; // 마지막으로 그린 상태 — 남은 시간 타이머와 "지금 레벨로"가 다시 읽는다
let passTimer = null;
let passTrackInnerEl = null;
let passBusy = false;
let passRubyResultTimer = null;

function passRewardHtml(reward) {
  if (!reward) return "";
  const parts = [];
  if (reward.gems > 0) parts.push(`<span class="psRw gem">${symbolShapeHtml("gemIconSym", "psRwIcon")}<b>${reward.gems}</b></span>`);
  if (reward.coins > 0) parts.push(`<span class="psRw coin">${symbolShapeHtml("coinIconSym", "psRwIcon")}<b>${reward.coins}</b></span>`);
  if (reward.draws > 0) parts.push(`<span class="psRw draw">${symbolShapeHtml("drawSym", "psRwIcon")}<b>${reward.draws}</b></span>`);
  return parts.join("");
}

// 50레벨 스킨 칩 — 등급 색으로 칠한다. 고른 뒤에는 updatePassTrack이 글자를 고른 스킨 이름으로 바꾼다.
function passSkinChipHtml(track) {
  const rarity = PASS.skinReward.rarities[track];
  return `<span class="psRw skin" data-rarity="${rarity}">${symbolShapeHtml("passSkinSym", "psRwIcon")}<b>${escapeHtml(t("passSkinChip", translateRarity(rarity)))}</b></span>`;
}

// 트랙 100칸 — 한 칸(열)은 맨 위 얼티밋 · 로얄 · 레벨 숫자 · 맨 아래 무료다. 10레벨마다 큰 칸(milestone).
function buildPassTrack() {
  const cols = [];
  for (let lv = 1; lv <= PASS.levels; lv++) {
    const skin = lv === PASS.skinReward.level;
    const cell = (track) => {
      const reward = passRewardFor(track, lv);
      const empty = !skin && !reward ? " empty" : "";
      const rarity = skin ? ` data-rarity="${PASS.skinReward.rarities[track]}"` : "";
      // 50레벨은 스킨 칸 — 그 칸의 스킨 뽑기(얼티밋 5 · 로얄 3 · 무료 1)를 스킨 칩 옆에 함께 보인다.
      const body = skin ? passSkinChipHtml(track) + passRewardHtml({ draws: passBonusDraws(track, lv) }) : passRewardHtml(reward);
      return `<button type="button" class="psCell ${track}${empty}" data-track="${track}" data-level="${lv}"${rarity}>${body}<span class="psCellState"></span></button>`;
    };
    cols.push(
      `<div class="psCol${lv % 10 === 0 ? " milestone" : ""}${lv === PASS.levels ? " grand" : ""}${skin ? " skinPick" : ""}" data-level="${lv}">` +
        cell("ultimate") +
        cell("royal") +
        `<div class="psLv"><span>${lv}</span></div>` +
        cell("free") +
      `</div>`,
    );
  }
  passTrackEl.innerHTML = `<div class="psTrackInner"><div class="psLine"><div class="psLineFill"></div></div>${cols.join("")}</div>`;
  passTrackInnerEl = passTrackEl.firstElementChild;
}

function updatePassTrack(status) {
  if (!passTrackInnerEl) buildPassTrack();
  for (const cell of passTrackInnerEl.querySelectorAll(".psCell")) {
    const lv = Number(cell.dataset.level);
    const track = cell.dataset.track;
    const skinCell = lv === PASS.skinReward.level;
    const pick = skinCell ? status.skinPicks[track] : "";
    let state;
    if (cell.classList.contains("empty")) state = lv <= status.level ? "reached" : "locked";
    else if (pick || (!skinCell && { free: status.claimedFree, royal: status.claimedRoyal, ultimate: status.claimedUltimate }[track].has(lv))) state = "claimed";
    else if (lv > status.level) state = "locked";
    else if ((track === "royal" && !status.royal) || (track === "ultimate" && !status.ultimate)) state = "royalLocked";
    else state = "claimable";
    if (cell.dataset.state === "claimable" && state === "claimed") { // 방금 받았다 — 칸이 튀고 빛이 번진다
      cell.classList.remove("pop");
      void cell.offsetWidth;
      cell.classList.add("pop");
    }
    cell.dataset.state = state;
    cell.disabled = state !== "claimable";
    // 그 등급을 다 가져 후보가 없으면 고를 게 없다 — 눌러서 대체 보상을 받는 평범한 칸으로 적는다.
    const skinChoices = skinCell && status.skinPending.some((p) => p.track === track && p.choices.length > 0);
    cell.querySelector(".psCellState").textContent = state === "claimable" ? t(skinChoices ? "passSkinPick" : "passClaim") : "";
    if (skinCell) {
      cell.querySelector(".psRw.skin b").textContent = pick && pick !== PASS_SKIN_GEMS
        ? translateSkinName(pick)
        : t("passSkinChip", translateRarity(PASS.skinReward.rarities[track]));
    }
  }
  // 다음에 닿을 레벨에 표시를 단다 — 100레벨을 다 채웠으면 100에.
  const next = Math.min(status.maxLevel, status.level + 1);
  for (const col of passTrackInnerEl.querySelectorAll(".psCol")) {
    const lv = Number(col.dataset.level);
    col.classList.toggle("reached", lv <= status.level);
    col.classList.toggle("next", !status.maxed && lv === next);
    col.classList.toggle("current", lv === status.level);
  }
  // 레벨 숫자를 잇는 줄 — 지금 레벨 칸의 가운데까지, 다음 레벨 쪽으로는 모은 토큰만큼 더 찬다.
  const partial = status.maxed ? 0 : status.intoLevel / status.tokensPerLevel;
  const reach = status.maxed ? status.maxLevel : Math.max(0, status.level - 0.5 + partial);
  passTrackInnerEl.querySelector(".psLineFill").style.width = `${(reach / status.maxLevel) * 100}%`;
}

function passQuestProgressText(q) {
  if (q.done) return t("passQuestDone");
  const fmt = (n) => Math.floor(n).toLocaleString("ko-KR");
  // "한 판" 퀘스트와 연승은 오늘 가장 높았던 값이라 그 사실을 적는다 — 판이 끝나면 0으로 돌아가는데
  // 진행도가 그대로 남아 있으면 쌓이는 줄로 읽힌다.
  return q.scope === "best" ? t("passQuestBest", fmt(q.progress), fmt(q.goal)) : `${fmt(q.progress)} / ${fmt(q.goal)}`;
}

function renderPassQuests(status) {
  passQuestListEl.innerHTML = status.quests.map((q) => {
    const pct = Math.min(100, Math.round((q.progress / q.goal) * 100));
    return (
      `<div class="psQuest g-${q.grade}${q.done ? " done" : ""}">` +
        `<span class="psGrade">${escapeHtml(t(PASS_GRADE_KEYS[q.grade]))}</span>` +
        `<div class="psQuestBody">` +
          `<span class="psQuestLabel">${escapeHtml(t(`passQuest_${q.id}`))}</span>` +
          `<div class="psQuestBar"><i style="width:${pct}%"></i></div>` +
        `</div>` +
        `<span class="psQuestProg">${escapeHtml(passQuestProgressText(q))}</span>` +
        `<span class="psQuestReward">${symbolShapeHtml("passTokenSym", "psQuestTok")}+${q.tokens}</span>` +
      `</div>`
    );
  }).join("");
}

// 머리말의 칩 — 오늘 패스 퀘스트 몇 개 했나, 100레벨까지 토큰이 몇 개 남았나.
function renderPassHeroChips(status) {
  const done = status.quests.filter((q) => q.done).length;
  const left = Math.max(0, status.maxLevel * status.tokensPerLevel - status.tokens);
  passHeroChipsEl.innerHTML =
    `<span class="psHeroChip">${symbolShapeHtml("passTokenSym", "psHeroChipIcon")}${escapeHtml(t("passCardQuests", done, status.quests.length))}</span>` +
    `<span class="psHeroChip">${escapeHtml(status.maxed ? t("passHeroMaxed") : t("passHeroToMax", left.toLocaleString("ko-KR")))}</span>`;
}

// 다음에 닿을 레벨의 보상 — 트랙마다 한 줄(위에서부터 얼티밋 · 로얄 · 무료, 트랙과 같은 순서). 아직 사지 않은 패스의
// 줄은 흐리게 하고 잠김을 적는다 — 무엇을 놓치고 있는지가 보여야 한다.
function renderPassNext(status) {
  const next = status.maxed ? status.maxLevel : Math.min(status.maxLevel, status.level + 1);
  passNextLevelLabelEl.textContent = status.maxed ? t("passMaxed") : `LV ${next}`;
  passNextRowsEl.innerHTML = ["ultimate", "royal", "free"].map((track) => {
    const owned = track === "free" || (track === "royal" ? status.royal : status.ultimate);
    const body = next === PASS.skinReward.level ? passSkinChipHtml(track) : passRewardHtml(passRewardFor(track, next));
    const name = track === "free" ? escapeHtml(t("passFreeTrack")) : track.toUpperCase();
    return (
      `<div class="psNextRow ${track}${owned ? "" : " locked"}">` +
        `<span class="psNextTrack">${name}</span>` +
        `<span class="psNextRw">${body || "—"}</span>` +
        (owned ? "" : `<span class="psNextLock">${escapeHtml(t("passRoyalLocked"))}</span>`) +
      `</div>`
    );
  }).join("");
}

function passMonthText(month) {
  const [y, m] = month.split("-");
  return y && m ? `${y}.${m}` : "";
}

function formatPassTimeLeft(ms) {
  const totalMin = Math.max(0, Math.floor(ms / 60000));
  const d = Math.floor(totalMin / 1440);
  const h = Math.floor((totalMin % 1440) / 60);
  const m = totalMin % 60;
  return t("passTimeLeft", d, h, m);
}

function updatePassTimes() {
  if (!lastPassStatus) return;
  const now = Date.now();
  passEndsInEl.textContent = formatPassTimeLeft(lastPassStatus.resetAt - now);
  passQuestResetEl.textContent = formatCountdown(lastPassStatus.dailyResetAt - now);
}

function syncMenuPassCard(status) {
  menuPassLevelEl.textContent = String(status.level);
  menuPassFillEl.style.width = `${status.maxed ? 100 : (status.intoLevel / status.tokensPerLevel) * 100}%`;
  menuPassTokensEl.textContent = status.maxed ? t("passMaxed") : t("passCardTokens", status.intoLevel, status.tokensPerLevel);
  const done = status.quests.filter((q) => q.done).length;
  menuPassQuestsEl.textContent = t("passCardQuests", done, status.quests.length);
  menuPassRoyalEl.hidden = !status.royal;
  menuPassRoyalEl.textContent = status.ultimate ? "ULTIMATE" : "ROYAL";
  passCardEl.classList.toggle("royal", status.royal);
  passCardEl.classList.toggle("ultimate", status.ultimate);
  menuPassBadgeEl.hidden = status.claimable === 0;
  menuPassBadgeEl.textContent = status.claimable > 99 ? "99+" : String(status.claimable);
}

export function syncPassUI(profile) {
  if (!profile) return;
  const status = profile.passStatus();
  lastPassStatus = status;
  syncMenuPassCard(status);

  passPanelEl.dataset.royal = status.royal ? "true" : "false";
  passPanelEl.dataset.ultimate = status.ultimate ? "true" : "false";
  passMonthLabelEl.textContent = passMonthText(status.month);
  passLevelEl.textContent = String(status.level);
  passTokenTextEl.textContent = status.maxed ? t("passMaxed") : `${status.intoLevel} / ${status.tokensPerLevel}`;
  passTokenFillEl.style.width = `${status.maxed ? 100 : (status.intoLevel / status.tokensPerLevel) * 100}%`;
  // 레벨 보석 둘레의 고리(pathLength 100) — 비운 만큼을 dashoffset으로 민다.
  passRingEl.style.strokeDashoffset = String(100 - (status.maxed ? 100 : (status.intoLevel / status.tokensPerLevel) * 100));
  // 머리말 뒤에 크게 깔리는 이번 달 숫자(style.css의 #passPanel::after).
  passPanelEl.dataset.monthNum = String(Number(status.month.split("-")[1]) || "");
  // 제목 상자 오른쪽에 크게 비치는 이번 달 숫자(style.css "패스 고퀄 3차"의 .psTitleBox::after).
  passTitleBoxEl.dataset.month = String(Number(status.month.split("-")[1]) || "").padStart(2, "0");
  renderPassHeroChips(status);
  renderPassNext(status);
  passRoyalRailEl.textContent = status.royal ? t("passRoyalActive") : t("passRoyalLocked");
  passUltimateRailEl.textContent = status.ultimate ? t("passRoyalActive") : t("passRoyalLocked");
  passClaimCountEl.textContent = String(status.claimable);
  passClaimAllButtonEl.disabled = status.claimable === 0;
  passClaimAllButtonEl.classList.toggle("ready", status.claimable > 0);
  updatePassTrack(status);
  renderPassQuests(status);

  passTierChipEl.textContent = status.ultimate ? "ULTIMATE" : status.royal ? "ROYAL" : t("passFreeTrack");
  passRoyalDescEl.textContent = t("passRoyalDesc");
  passRoyalStatsEl.innerHTML = passRewardHtml(passTrackTotals("royal")) + passSkinChipHtml("royal");
  passRoyalOwnedEl.hidden = !status.royal;
  passRoyalOwnedEl.textContent = t("passRoyalOwnedText", passMonthText(status.month));
  passRoyalBuyEl.hidden = status.royal;
  passBuyRubiesPriceEl.textContent = t("passRubyPrice", PASS.royalRubyPrice);
  passBuyCashPriceEl.textContent = t("passCashPrice", PASS.royalCashPriceWon.toLocaleString("ko-KR"));
  const enoughRubies = status.rubies >= PASS.royalRubyPrice;
  passBuyRubiesButtonEl.disabled = passBusy || !enoughRubies;
  passBuyRubiesButtonEl.classList.toggle("ready", enoughRubies);
  passBuyCashButtonEl.disabled = passBusy;
  passUltimateDescEl.textContent = t("passUltimateDesc");
  passUltimateStatsEl.innerHTML = passRewardHtml(passTrackTotals("ultimate")) + passSkinChipHtml("ultimate");
  passUltimateOwnedEl.hidden = !status.ultimate;
  passUltimateOwnedEl.textContent = t("passUltimateOwnedText", passMonthText(status.month));
  passUltimateBuyEl.hidden = status.ultimate;
  passUltimateRubiesPriceEl.textContent = t("passRubyPrice", PASS.ultimateRubyPrice);
  passUltimateCashPriceEl.textContent = t("passCashPrice", PASS.ultimateCashPriceWon.toLocaleString("ko-KR"));
  const enoughForUltimate = status.rubies >= PASS.ultimateRubyPrice;
  passUltimateRubiesButtonEl.disabled = passBusy || !enoughForUltimate;
  passUltimateRubiesButtonEl.classList.toggle("ready", enoughForUltimate);
  passUltimateCashButtonEl.disabled = passBusy;
  passRubyCountEl.textContent = String(status.rubies);
  // 다음에 살 패스의 값을 옆에 적는다 — 로얄을 가졌으면 얼티밋, 둘 다 가졌으면 적지 않는다.
  passRubyNeedEl.textContent = status.ultimate ? "" : `/ ${status.royal ? PASS.ultimateRubyPrice : PASS.royalRubyPrice}`;
  updatePassTimes();
}

// 지금 레벨(다음에 닿을 칸)이 트랙 가운데에 오게 굴린다.
function scrollPassToCurrent(smooth) {
  if (!lastPassStatus || !passTrackInnerEl) return;
  const target = Math.min(lastPassStatus.maxLevel, Math.max(1, lastPassStatus.level + (lastPassStatus.maxed ? 0 : 1)));
  const col = passTrackInnerEl.querySelector(`.psCol[data-level="${target}"]`);
  if (!col) return;
  const left = col.offsetLeft - passTrackEl.clientWidth / 2 + col.offsetWidth / 2;
  passTrackEl.scrollTo({ left: Math.max(0, left), behavior: smooth ? "smooth" : "auto" });
}

export function showPass() {
  passScreenEl.hidden = false;
  updatePassTimes();
  clearInterval(passTimer);
  passTimer = setInterval(updatePassTimes, 1000);
  requestAnimationFrame(() => scrollPassToCurrent(false));
}

export function hidePass() {
  hidePassSkinPicker();
  passScreenEl.hidden = true;
  clearInterval(passTimer);
  passTimer = null;
}

export function isPassOpen() {
  return !passScreenEl.hidden;
}

// ── 50레벨 스킨 선택(0. 설계/13. 패스.md) ──────────────────────────────────────
// 후보를 눌러 고르고 "이 스킨 받기"로 확정한다 — 되돌릴 수 없어서 카드를 누르는 것만으로는 받지 않는다.
const passSkinPickerEl = el("passSkinPicker");
const passSkinPickLevelEl = el("passSkinPickLevel");
const passSkinPickTitleEl = el("passSkinPickTitle");
const passSkinPickCardsEl = el("passSkinPickCards");
const passSkinPickConfirmEl = el("passSkinPickConfirm");
const passSkinThumbs = new Map(); // 스킨 id → 찍은 그림 — 다시 열어도 또 찍지 않는다
let passSkinPickTrack = null;
let passSkinPickedId = null;
let passSkinWonTimer = null;

function selectPassSkinCard(skinId) {
  passSkinPickedId = skinId;
  for (const card of passSkinPickCardsEl.children) {
    const on = card.dataset.skin === skinId;
    card.classList.toggle("selected", on);
    card.setAttribute("aria-pressed", String(on));
  }
  passSkinPickConfirmEl.disabled = false;
}

function paintPassSkinThumbs() {
  for (const card of passSkinPickCardsEl.children) {
    const url = passSkinThumbs.get(card.dataset.skin);
    if (url) card.querySelector(".psPickThumb").style.backgroundImage = `url("${url}")`;
  }
}

export function showPassSkinPicker({ track, rarity, choices }) {
  clearTimeout(passSkinWonTimer);
  passSkinPickTrack = track;
  passSkinPickedId = null;
  passSkinPickerEl.dataset.rarity = rarity;
  passSkinPickerEl.dataset.track = track;
  passSkinPickLevelEl.textContent = String(PASS.skinReward.level);
  passSkinPickTitleEl.textContent = t("passSkinPickTitle", translateRarity(rarity));
  passSkinPickConfirmEl.disabled = true;
  passSkinPickCardsEl.innerHTML = choices.map((skin) => (
    `<button type="button" class="psPickCard" data-skin="${skin.id}" data-rarity="${rarity}" aria-pressed="false">` +
      `<span class="psPickThumb"></span>` +
      `<span class="psPickName">${escapeHtml(translateSkinName(skin.id))}</span>` +
      `<span class="psPickWeapon">${escapeHtml(translateWeaponName(skin.weaponId))}</span>` +
    `</button>`
  )).join("");
  passSkinPickerEl.hidden = false;
  paintPassSkinThumbs();
  // 창을 먼저 띄우고 다음 틈에 찍는다(applyCardThumbnails와 같은 이유).
  const missing = choices.map((skin) => skin.id).filter((id) => !passSkinThumbs.has(id));
  if (missing.length > 0 && thumbnailRenderer) {
    setTimeout(() => {
      try {
        for (const [id, url] of thumbnailRenderer(missing)) passSkinThumbs.set(id, url);
        paintPassSkinThumbs();
      } catch {
        // 그림이 실패해도 이름으로 고를 수 있다.
      }
    }, 40);
  }
}

export function hidePassSkinPicker() {
  clearTimeout(passSkinWonTimer);
  passSkinPickerEl.hidden = true;
  passSkinPickerEl.classList.remove("won");
}

// 고른 카드가 빛나며 커진 뒤 다음으로 넘어간다 — 다음 후보가 있으면 main.js가 이어서 연다.
export function playPassSkinWon(done) {
  passSkinPickerEl.classList.add("won");
  playRouletteWin("gem10");
  clearTimeout(passSkinWonTimer);
  passSkinWonTimer = setTimeout(() => {
    passSkinPickerEl.classList.remove("won");
    done();
  }, 760);
}

export function onPassSkinConfirm(callback) {
  // 패널과 같이 어두운 바깥을 눌러도 패스 창 전체가 닫히지 않게 여기서 끊는다.
  passSkinPickerEl.addEventListener("click", (e) => e.stopPropagation());
  passSkinPickCardsEl.addEventListener("click", (e) => {
    const card = e.target.closest(".psPickCard");
    if (card && !passSkinPickerEl.classList.contains("won")) selectPassSkinCard(card.dataset.skin);
  });
  passSkinPickConfirmEl.addEventListener("click", () => {
    if (!passSkinPickedId || passSkinPickerEl.classList.contains("won")) return;
    callback(passSkinPickTrack, passSkinPickedId);
  });
  el("passSkinPickLater").addEventListener("click", hidePassSkinPicker);
}

export function setPassStatus(text, isError = false) {
  passStatusEl.textContent = text;
  passStatusEl.classList.toggle("error", Boolean(isError) && Boolean(text));
}

export function setPassBusy(busy) {
  passBusy = busy;
  passBuyCashButtonEl.disabled = busy;
  passBuyRubiesButtonEl.disabled = busy || !lastPassStatus || lastPassStatus.rubies < PASS.royalRubyPrice;
  passUltimateCashButtonEl.disabled = busy;
  passUltimateRubiesButtonEl.disabled = busy || !lastPassStatus || lastPassStatus.rubies < PASS.ultimateRubyPrice;
}

// 루비 뽑기 결과 — 루비는 붉게 터지고, 돌려받기는 하늘색, 꽝은 조용히 흐려진다.
export function playRubyDrawResult(outcome) {
  clearTimeout(passRubyResultTimer);
  passRubyResultEl.className = "psRubyResult";
  void passRubyResultEl.offsetWidth; // 같은 결과가 연달아 나와도 연출이 다시 걸리게
  passRubyResultEl.classList.add("show", outcome);
  const keys = { ruby: "passRubyResultRuby", refund: "passRubyResultRefund", nothing: "passRubyResultNothing" };
  const icon = outcome === "ruby" ? symbolShapeHtml("rubyIconSym", "psRubyResultIcon")
    : outcome === "refund" ? symbolShapeHtml("gemIconSym", "psRubyResultIcon") : "";
  passRubyResultEl.innerHTML = `${icon}<span>${escapeHtml(t(keys[outcome] ?? keys.nothing, PASS.rubyDraw.costGems))}</span>`;
  if (outcome === "ruby") playRouletteWin("gem10");
  else if (outcome === "refund") playRouletteWin("gem3");
  passRubyResultTimer = setTimeout(() => passRubyResultEl.classList.remove("show"), 2600);
}

function clickHandler(target, callback) {
  target.addEventListener("click", (e) => {
    e.stopPropagation();
    callback();
  });
}

export function onPassCardClick(callback) { clickHandler(passCardEl, callback); }
export function onPassClaimAll(callback) { clickHandler(passClaimAllButtonEl, callback); }
export function onRubyDraw(callback) { clickHandler(passRubyDrawButtonEl, callback); }
export function onRoyalBuyRubies(callback) { clickHandler(passBuyRubiesButtonEl, callback); }
export function onRoyalBuyCash(callback) { clickHandler(passBuyCashButtonEl, callback); }
export function onUltimateBuyRubies(callback) { clickHandler(passUltimateRubiesButtonEl, callback); }
export function onUltimateBuyCash(callback) { clickHandler(passUltimateCashButtonEl, callback); }

export function onPassClose(callback) {
  clickHandler(passCloseButtonEl, callback);
  // 바깥 어두운 곳을 누르면 닫는다(인원 고르기 창과 같다).
  passScreenEl.addEventListener("click", (e) => {
    if (e.target === passScreenEl) callback();
  });
}

// 트랙 — 마우스 휠은 가로로 굴리고, 끌어서도 넘긴다. 끌다가 놓은 건 "받기" 클릭으로 치지 않는다.
let passDrag = null;
let passDragMoved = false;
passTrackEl.addEventListener("wheel", (e) => {
  if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
  passTrackEl.scrollLeft += e.deltaY;
  e.preventDefault();
}, { passive: false });
passTrackEl.addEventListener("pointerdown", (e) => {
  if (e.button !== 0) return;
  passDrag = { x: e.clientX, left: passTrackEl.scrollLeft };
  passDragMoved = false;
});
window.addEventListener("pointermove", (e) => {
  if (!passDrag) return;
  const dx = e.clientX - passDrag.x;
  if (Math.abs(dx) > 6) passDragMoved = true;
  if (passDragMoved) passTrackEl.scrollLeft = passDrag.left - dx;
});
window.addEventListener("pointerup", () => { passDrag = null; });
passJumpButtonEl.addEventListener("click", (e) => {
  e.stopPropagation();
  scrollPassToCurrent(true);
});

export function onPassClaim(callback) {
  passTrackEl.addEventListener("click", (e) => {
    e.stopPropagation();
    if (passDragMoved) return;
    const cell = e.target.closest(".psCell");
    if (!cell || cell.dataset.state !== "claimable") return;
    cell.classList.remove("pop");
    void cell.offsetWidth;
    cell.classList.add("pop");
    callback(cell.dataset.track, Number(cell.dataset.level));
  });
}

// ── 스킨 뽑기(사용자 요청 — 얼리액세스를 완전히 없애고 "그걸 대체할 건 뽑기야", 0. 설계/14. 스킨 뽑기.md) ─────────────
// 이번 뽑기는 달빛 테마다(사용자 확정) — 창도 밤하늘과 보름달로 꾸몄다. 위: 구역 탭(달빛 뽑기 · 기본 스킨 뽑기)과 가진 뽑기 · 조각.
// 가운데: 카드가 뒤집히는 무대. 아래: 뽑기 · 조각 교환 · 현금 구매 버튼과, 등급마다 확률 · 중복 조각 · 나오는 스킨 그림 카드.
const drawButtonEl = el("drawButton");
const drawButtonBadgeEl = el("drawButtonBadge");
const drawScreenEl = el("drawScreen");
const drawCountEl = el("drawCount");
const drawShardEl = el("drawShardCount");
const drawStageEl = el("drawStage");
const drawStatusEl = el("drawStatus");
const drawOddsEl = el("drawOdds");
const drawOneEl = el("drawOne");
const drawTenEl = el("drawTen");
const drawExchangeEl = el("drawExchange");
const drawBuyOneEl = el("drawBuyOne");
const drawBuyTenEl = el("drawBuyTen");
const drawPanelEl = el("drawPanel");
const drawZoneButtons = [...document.querySelectorAll(".dwZone")];
let drawHandlers = null;
let drawRevealing = false;
// 지금 고른 구역 — 고른 것은 언어처럼 이 브라우저에 남는다.
const DRAW_ZONE_KEY = "duels.drawZone";
let drawZone = "moon";
try {
  const saved = localStorage.getItem(DRAW_ZONE_KEY);
  if (DRAW_ZONES.includes(saved)) drawZone = saved;
} catch { /* 프라이빗 모드 — 달빛으로 시작한다 */ }

// 등급 순서 — 달빛 뽑기 확률표(SKIN_DRAW.rarities) 순서 그대로(흔한 것 → 드문 것). 기본 스킨 뽑기는 여기서 얼티밋만 빠진다.
const DRAW_RARITIES = SKIN_DRAW.rarities.map((r) => r.rarity);
const DRAW_SOUND = { rare: "gem5", superRare: "gem10", heroic: "gem25", divine: "skin", legendary: "weapon", ultimate: "ultimate" };
const fmtShards = (n) => (Math.round(n * 10) / 10).toLocaleString("ko-KR", { maximumFractionDigits: 1 });

// 꾸미기 그림(얼굴 · 위옷 · 바지) — 사람 모델을 찍어야 해서 몸이 깎일 때까지 기다린다(main.js가 outfitPreview.js의
// renderOutfitThumbnails를 넘겨준다). 찍기는 한 줄로 세워 겹치지 않게 하고, 한 번 찍은 것은 다시 찍지 않는다.
const outfitThumbs = new Map();
let outfitThumbRenderer = null;
let outfitThumbQueue = Promise.resolve();
export function attachOutfitThumbnailRenderer(fn) {
  outfitThumbRenderer = fn;
}
function ensureOutfitThumbs(ids, onDone) {
  if (!outfitThumbRenderer || ids.every((id) => outfitThumbs.has(id))) return;
  outfitThumbQueue = outfitThumbQueue.then(async () => {
    const missing = ids.filter((id) => !outfitThumbs.has(id));
    if (missing.length === 0) return;
    for (const [id, url] of await outfitThumbRenderer(missing)) outfitThumbs.set(id, url);
    onDone?.();
  }).catch(() => { /* 그림이 실패해도 이름으로 보인다 */ });
}

// 뽑기 스킨의 그림 — 패스 50레벨 스킨 그림(passSkinThumbs)과 같은 캐시를 쓴다. 창을 연 다음 틈에 지금 구역의 것만 찍는다.
// 꾸미기 구역은 꾸미기 그림(outfitThumbs)을 쓴다.
function ensureDrawThumbs(onDone, ids = DRAW_RARITIES.flatMap((r) => drawPoolFor(r, drawZone).map((s) => s.id))) {
  if (drawZone === "outfit" || ids.some((id) => COSMETICS.some((c) => c.id === id))) {
    ensureOutfitThumbs(ids.filter((id) => COSMETICS.some((c) => c.id === id)), onDone);
    ids = ids.filter((id) => !COSMETICS.some((c) => c.id === id));
  }
  const missing = ids.filter((id) => !passSkinThumbs.has(id));
  if (missing.length === 0 || !thumbnailRenderer) return;
  setTimeout(() => {
    try {
      for (const [id, url] of thumbnailRenderer(missing)) passSkinThumbs.set(id, url);
      onDone?.();
    } catch {
      // 그림이 실패해도 이름으로 보인다.
    }
  }, 40);
}
function drawThumbStyle(skinId) {
  const url = passSkinThumbs.get(skinId) ?? outfitThumbs.get(skinId);
  return url ? ` style="--thumb: url('${url}')"` : "";
}

// 등급표 — 등급마다 확률 · 중복 조각 · 가진 수, 그 밑에 나오는 스킨을 그림 카드로(사용자 요청 — "단지 글씨만 나오는게 아니라
// 그림도 같이"). 가진 카드는 등급 색 테두리에 ✓, 안 가진 카드는 그림이 흐리다.
function renderDrawOdds(profile) {
  // 꾸미기 구역은 무기 이름 자리에 부위(얼굴 · 위옷 · 바지)가 온다.
  const outfit = drawZone === "outfit";
  const owns = (id) => (outfit ? profile.isCosmeticOwned(id) : profile.isSkinOwned(id));
  drawOddsEl.innerHTML = drawRaritiesFor(drawZone).map(({ rarity, weight }) => {
    const pool = drawPoolFor(rarity, drawZone);
    const owned = pool.filter((s) => owns(s.id)).length;
    const skins = pool.map((s) =>
      `<span class="dwSkin${owns(s.id) ? " owned" : ""}${outfit ? " outfit" : ""}">` +
        `<i class="dwSkinThumb"${drawThumbStyle(s.id)}></i>` +
        `<b class="dwSkinName">${escapeHtml(outfit ? translateCosmeticName(s.id) : translateSkinName(s.id))}</b>` +
        `<em class="dwSkinWeapon">${escapeHtml(outfit ? translateCosmeticSlot(s.slot) : translateWeaponName(s.weaponId))}</em>` +
        `${itemExistHtml(s.id, rarity, "dwSkinExist")}</span>`,
    ).join("");
    return `<div class="dwRow" data-rarity="${rarity}">` +
      `<div class="dwRowHead"><b class="dwRarity">${escapeHtml(translateRarity(rarity))}</b>` +
      `<span class="dwPct">${weight}%</span>` +
      `<span class="dwDup">${escapeHtml(t("drawDupShards", fmtShards(drawShardsFor(rarity))))}</span>` +
      `<span class="dwOwned">${owned} / ${pool.length}</span></div>` +
      `<div class="dwSkins">${skins}</div></div>`;
  }).join("");
}

export function syncDrawUI(profile) {
  if (!profile) return;
  drawCountEl.textContent = String(profile.draws);
  drawShardEl.textContent = fmtShards(profile.skinShards);
  drawButtonBadgeEl.textContent = String(profile.draws);
  drawOneEl.disabled = drawRevealing || profile.draws < 1;
  drawTenEl.disabled = drawRevealing || profile.draws < 10;
  drawExchangeEl.disabled = drawRevealing || profile.skinShards < SKIN_DRAW.shardsPerDraw;
  drawExchangeEl.querySelector("span").textContent = t("drawExchange", SKIN_DRAW.shardsPerDraw); // 개수는 config.js에서
  drawBuyOneEl.querySelector("b").textContent = t("cashPriceWon", drawPriceWon(1).toLocaleString("ko-KR"));
  drawBuyTenEl.querySelector("b").textContent = t("cashPriceWon", drawPriceWon(10).toLocaleString("ko-KR"));
  drawPanelEl.dataset.zone = drawZone;
  for (const btn of drawZoneButtons) {
    const on = btn.dataset.zone === drawZone;
    btn.classList.toggle("active", on);
    btn.setAttribute("aria-selected", String(on));
  }
  renderDrawOdds(profile);
  if (!drawRevealing && !drawStageEl.querySelector(".dwCard")) drawStageEl.dataset.state = "idle";
  lastDrawProfile = profile;
}
let lastDrawProfile = null;

export function showDrawScreen() {
  drawScreenEl.hidden = false;
  ensureDrawThumbs(() => { if (lastDrawProfile) renderDrawOdds(lastDrawProfile); });
}

// 구역 탭 — 바꾸면 무대를 비우고 그 구역의 등급표를 그린다. 카드가 뒤집히는 중에는 바꾸지 않는다.
for (const btn of drawZoneButtons) {
  btn.addEventListener("click", (e) => {
    e.stopPropagation();
    if (drawRevealing || btn.dataset.zone === drawZone) return;
    drawZone = btn.dataset.zone;
    try { localStorage.setItem(DRAW_ZONE_KEY, drawZone); } catch { /* 이번 접속에만 */ }
    drawStageEl.querySelectorAll(".dwCard").forEach((c) => c.remove());
    drawStageEl.dataset.state = "idle";
    setDrawStatus("");
    if (lastDrawProfile) syncDrawUI(lastDrawProfile);
    ensureDrawThumbs(() => { if (lastDrawProfile) renderDrawOdds(lastDrawProfile); });
  });
}
// 구역을 바깥에서 고른다 — 옷장의 "꾸미기 뽑기 열기"가 쓴다.
export function setDrawZone(zone) {
  if (drawRevealing || !DRAW_ZONES.includes(zone) || zone === drawZone) return;
  drawZone = zone;
  try { localStorage.setItem(DRAW_ZONE_KEY, drawZone); } catch { /* 이번 접속에만 */ }
  drawStageEl.querySelectorAll(".dwCard").forEach((c) => c.remove());
  drawStageEl.dataset.state = "idle";
}
export function hideDrawScreen() {
  if (drawRevealing) return; // 카드가 뒤집히는 중에는 닫지 않는다 — 결과를 못 보고 지나치지 않게
  drawScreenEl.hidden = true;
}
export function setDrawStatus(text, tone = "") {
  drawStatusEl.textContent = text ?? "";
  drawStatusEl.dataset.tone = tone;
}

// ── 뽑기 연출(사용자 요청 — "스킨 뽑기 연출 최대한 화려하게, 특히 좋은 스킨 등급 떴을때", 0. 설계/14. 스킨 뽑기.md "연출") ─────────
//   1. 소환 — 무대가 어두워지고 빛 알갱이가 가운데 마법진으로 빨려 든다. 좋은 등급이 숨어 있으면 도중에 그 등급 색으로 바뀌고
//      (영웅 보라 · 신성 금 · 레전드 빨강 · 얼티밋 무지개), 레전드부터는 화면이 흔들리며 번개가 친다. 좋을수록 오래 모은다.
//   2. 카드 — 마법진이 터지며 카드가 깔리고 한 장씩 뒤집힌다. 열 번 뽑기는 흔한 카드는 빠르게 넘기다가, 영웅 이상 카드 앞에서
//      멈춰 그 카드가 떨리며 빛을 모은 뒤(멈춤 북소리) 한 바퀴 반 돌며 뒤집힌다.
//   3. 터짐 — 등급마다 다르다: 희귀 · 초희귀는 반짝임, 영웅은 충격파 둘, 신성은 화면 섬광 · 금빛 빛줄기 · 색종이, 레전드는 화면
//      흔들림 · 붉은 빛줄기 · 불티 · 이중 충격파, 얼티밋은 화면이 하얗게 날아가며 무지개 빛줄기 · 프리즘 조각. 영웅부터 큰 글씨.
//   4. 쇼케이스 — 신성 이상이 나오면 그 카드가 무대 한가운데로 크게 나와 빛줄기를 등지고 잠시 머문다.
// 무대를 누르면 남은 연출을 건너뛴다(결과는 그대로 다 보인다).
const DRAW_FX_COLORS = {
  rare: "#63d98b", superRare: "#5aa9ff", heroic: "#b583ff", divine: "#ffd166", legendary: "#ff5f57", ultimate: "#eadcff",
};
const DRAW_BANNER_SUB = { heroic: "HEROIC", divine: "DIVINE", legendary: "LEGENDARY", ultimate: "ULTIMATE" };
// 무대 장치 — 처음 한 번 붙인다. 마법진 · 큰 글씨는 무대에, 빛(캔버스) · 섬광은 패널 전체에 깔아 무대 밖까지 번진다.
const drawPortalEl = document.createElement("div");
drawPortalEl.className = "dwPortal";
drawPortalEl.innerHTML = '<i class="dwPortalGlow"></i><i class="dwPortalRing"></i><i class="dwPortalRing two"></i><i class="dwPortalCore"></i>';
const drawFxCanvas = document.createElement("canvas");
drawFxCanvas.className = "dwFxCanvas";
const drawBannerEl = document.createElement("div");
drawBannerEl.className = "dwBanner";
drawBannerEl.innerHTML = '<b class="dwBannerMain"></b><span class="dwBannerSub"></span>';
const drawFlashEl = document.createElement("div");
drawFlashEl.className = "dwFlash";
const drawSkipEl = document.createElement("p");
drawSkipEl.className = "dwSkipHint";
drawStageEl.append(drawPortalEl, drawBannerEl, drawSkipEl);
drawPanelEl.append(drawFxCanvas, drawFlashEl);
const drawFx = createDrawFx(drawFxCanvas);
const drawReduced = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
let drawSkip = false;
drawStageEl.addEventListener("click", (e) => {
  if (!drawRevealing) return;
  e.stopPropagation();
  drawSkip = true;
});
// 기다리기 — 건너뛰면 바로 끝난다.
const drawWait = (ms) => new Promise((resolve) => {
  const until = performance.now() + ms;
  const tick = () => (drawSkip || performance.now() >= until ? resolve() : setTimeout(tick, 25));
  tick();
});
const restartClass = (node, cls) => {
  node.classList.remove(cls);
  void node.offsetWidth;
  node.classList.add(cls);
};
// 캔버스 위의 자리 — 그 요소의 가운데.
function drawFxPoint(node) {
  const c = drawFxCanvas.getBoundingClientRect();
  const r = node.getBoundingClientRect();
  return { x: r.left + r.width / 2 - c.left, y: r.top + r.height / 2 - c.top };
}
function drawFlash(color, strength = 1) {
  drawFlashEl.style.setProperty("--fl", color);
  drawFlashEl.style.setProperty("--fa", String(strength));
  restartClass(drawFlashEl, "on");
}
drawPanelEl.addEventListener("animationend", (e) => {
  if (e.target === drawPanelEl) drawPanelEl.classList.remove("dwShake", "dwShakeBig");
});
function drawShake(big = false) {
  if (drawReduced()) return;
  drawPanelEl.classList.remove("dwShake", "dwShakeBig");
  void drawPanelEl.offsetWidth;
  drawPanelEl.classList.add(big ? "dwShakeBig" : "dwShake");
}
function drawBanner(rarity) {
  const rank = DRAW_RARITIES.indexOf(rarity);
  drawBannerEl.dataset.rarity = rarity;
  drawBannerEl.querySelector(".dwBannerMain").textContent = translateRarity(rarity) + (rank >= 4 ? "!!" : "!");
  drawBannerEl.querySelector(".dwBannerSub").textContent = DRAW_BANNER_SUB[rarity] ?? "";
  restartClass(drawBannerEl, "show");
}
// 카드 하나가 뒤집힐 때의 터짐 — main이면(한 번 뽑기 · 열 번 중 가장 좋은 카드) 크게.
function drawBurst(card, rarity, main) {
  const rank = DRAW_RARITIES.indexOf(rarity);
  const c = DRAW_FX_COLORS[rarity] ?? "#c9d4ff";
  const { x, y } = drawFxPoint(card);
  const k = (main ? 1 : 0.6) * (drawReduced() ? 0.4 : 1);
  const n = (count) => Math.round(count * k);
  if (rank <= 1) {
    drawFx.sparks(x, y, c, n(rank ? 26 : 14), rank ? 220 : 160);
    if (rank) drawFx.ring(x, y, c, 120, 0.6, 4);
    return;
  }
  if (rank === 2) { // 영웅
    drawFx.ring(x, y, c, 190, 0.7, 7);
    setTimeout(() => drawFx.ring(x, y, "#eadcff", 260, 0.9, 4), 120);
    drawFx.sparks(x, y, c, n(46), 300);
    drawFx.stars(x, y, "#f1e6ff", n(12), 140);
    drawFlash(c, 0.35);
    return;
  }
  if (rank === 3) { // 신성
    drawFlash("#fff3c4", 0.75);
    drawFx.rays(x, y, "#ffd166", { count: 10, length: 480, seconds: 2.4, spin: 0.4 });
    drawFx.ring(x, y, "#ffd166", 230, 0.8, 8);
    setTimeout(() => drawFx.ring(x, y, "#fff3c4", 320, 1, 4), 140);
    drawFx.confetti(x, y, ["#ffd166", "#fff3c4", "#ffffff", "#e8b04a"], n(110));
    drawFx.sparks(x, y, "#ffe9a8", n(60), 360);
    drawFx.stars(x, y, "#fff6d8", n(18), 200);
    drawShake(false);
    return;
  }
  if (rank === 4) { // 레전드
    drawFlash("#ffb08a", 0.95);
    drawShake(true);
    drawFx.rays(x, y, "#ff6a3d", { count: 14, length: 580, seconds: 2.8, spin: 0.6 });
    drawFx.rays(x, y, "#ffd166", { count: 7, length: 420, seconds: 2.4, spin: -0.35, width: 0.1 });
    drawFx.ring(x, y, "#ff5f57", 260, 0.85, 10);
    setTimeout(() => drawFx.ring(x, y, "#ffd166", 360, 1.1, 5), 150);
    setTimeout(() => drawFx.ring(x, y, "#ff8a5a", 440, 1.3, 3), 320);
    drawFx.embers(x, y, "#ff8a3d", n(110));
    drawFx.confetti(x, y, ["#ff5f57", "#ffd166", "#ff9a5a", "#ffffff"], n(120));
    drawFx.sparks(x, y, "#ffc08a", n(80), 420);
    return;
  }
  // 얼티밋
  drawFlash("#ffffff", 1.2);
  drawShake(true);
  drawFx.rays(x, y, "#ffffff", { count: 18, length: 700, seconds: 3.6, spin: 0.5, rainbow: true });
  drawFx.rays(x, y, "#ffffff", { count: 9, length: 480, seconds: 3.2, spin: -0.4, rainbow: true, width: 0.09 });
  for (const [i, col] of ["#7af0ff", "#ff8fd1", "#ffe59a"].entries()) setTimeout(() => drawFx.ring(x, y, col, 260 + i * 110, 1 + i * 0.25, 9 - i * 2), i * 160);
  drawFx.shards(x, y, n(90));
  drawFx.confetti(x, y, ["#7af0ff", "#b79bff", "#ff8fd1", "#ffe59a", "#8affc8", "#ffffff"], n(170));
  drawFx.stars(x, y, "#ffffff", n(34), 280);
  drawFx.sparks(x, y, "#ffffff", n(90), 460);
}

// 1. 소환 — 좋은 등급이 숨어 있을수록 오래 모으고, 도중에 그 색으로 바뀐다.
async function drawSummon(bestRarity, single) {
  const rank = DRAW_RARITIES.indexOf(bestRarity);
  const ms = (single ? 1000 : 800) + [0, 0, 300, 650, 1000, 1500][rank];
  const { x, y } = drawFxPoint(drawStageEl);
  drawPortalEl.style.setProperty("--pc", "#c9d4ff");
  drawPortalEl.dataset.rarity = "";
  restartClass(drawPortalEl, "on");
  drawStageEl.classList.add("summoning");
  playDrawCharge(rank, ms / 1000);
  drawFx.converge(x, y, "#c9d4ff", ms / 1000 - 0.15, 300);
  const timers = [];
  if (rank >= 2) {
    timers.push(setTimeout(() => {
      const c = DRAW_FX_COLORS[bestRarity];
      drawPortalEl.style.setProperty("--pc", c);
      drawPortalEl.dataset.rarity = bestRarity;
      drawFx.setConvergeColor(c);
      drawFlash(c, 0.3);
      drawFx.ring(x, y, c, 150, 0.6, 5);
    }, ms * 0.55));
  }
  if (rank >= 4) {
    for (const k of [0.68, 0.84]) timers.push(setTimeout(() => { drawFlash("#ffffff", 0.45); drawShake(false); }, ms * k));
  }
  await drawWait(ms);
  for (const id of timers) clearTimeout(id);
  drawPortalEl.classList.add("burst");
  drawStageEl.classList.remove("summoning");
  drawFx.ring(x, y, rank >= 2 ? DRAW_FX_COLORS[bestRarity] : "#c9d4ff", 220, 0.6, 6);
  setTimeout(() => drawPortalEl.classList.remove("on", "burst"), 450);
}

// 결과 카드를 깔고 한 장씩 뒤집는다(위 연출). 다 끝나면 resolve.
export async function playDrawReveal(results) {
  drawRevealing = true;
  drawSkip = false;
  drawOneEl.disabled = drawTenEl.disabled = drawExchangeEl.disabled = true;
  const single = results.length === 1;
  const ranks = results.map((r) => DRAW_RARITIES.indexOf(r.rarity));
  const bestRank = Math.max(...ranks);
  const bestIdx = ranks.indexOf(bestRank);
  const bestRarity = results[bestIdx].rarity;
  drawSkipEl.textContent = t("drawSkipHint");
  drawStageEl.dataset.state = single ? "single" : "multi";
  drawStageEl.classList.add("revealing");
  // 기다릴 때의 초승달(.dwIdle)은 남겨 둔다 — 구역을 바꾸면 다시 보여야 한다. 지난 카드만 걷는다.
  drawStageEl.querySelectorAll(".dwCard").forEach((c) => c.remove());
  drawFx.clear();
  // 아직 안 찍은 그림은 나온 스킨 것만 먼저 찍는다 — 구역 전체(기본 구역은 80개가 넘는다)를 찍느라 카드가 늦게 뒤집히지 않게.
  const itemOf = (r) => r.skinId ?? r.cosmeticId;
  ensureDrawThumbs(() => {
    for (const [i, card] of [...drawStageEl.querySelectorAll(".dwCard")].entries()) {
      const id = itemOf(results[i]);
      const url = id && (passSkinThumbs.get(id) ?? outfitThumbs.get(id));
      if (url) card.querySelector(".dwFrontThumb").style.setProperty("--thumb", `url('${url}')`);
    }
  }, [...new Set(results.map(itemOf).filter(Boolean))]);

  await drawSummon(bestRarity, single);

  drawStageEl.insertAdjacentHTML("beforeend", results.map((r, i) => {
    const skin = SKINS.find((s) => s.id === r.skinId);
    const cos = COSMETICS.find((c) => c.id === r.cosmeticId);
    const item = skin ?? cos;
    const name = skin ? translateSkinName(skin.id) : cos ? translateCosmeticName(cos.id) : translateRarity(r.rarity);
    const sub = skin ? translateWeaponName(skin.weaponId) : cos ? translateCosmeticSlot(cos.slot) : "";
    const tag = r.duplicate
      ? `<span class="dwTag dup">${escapeHtml(t("drawDupTag", fmtShards(r.shards)))}</span>`
      : `<span class="dwTag new">NEW</span>`;
    return `<div class="dwCard" data-rarity="${r.rarity}"${i === bestIdx ? ' data-best=""' : ""} style="--deal: ${i * 45}ms">` +
      `<div class="dwCardInner">` +
        `<div class="dwBack"><span class="dwMoon"></span></div>` +
        `<div class="dwFront"><span class="dwFrontRarity">${escapeHtml(translateRarity(r.rarity))}</span>` +
          `<i class="dwFrontThumb${cos ? " outfit" : ""}"${item ? drawThumbStyle(item.id) : ""}></i>` +
          `<b class="dwFrontName">${escapeHtml(name)}</b><span class="dwFrontWeapon">${escapeHtml(sub)}</span>${tag}</div>` +
      `</div></div>`;
  }).join(""));
  const cards = [...drawStageEl.querySelectorAll(".dwCard")];
  await drawWait(single ? 380 : 420 + cards.length * 45);

  for (const [i, card] of cards.entries()) {
    const rarity = results[i].rarity;
    const rank = ranks[i];
    const good = rank >= 2;
    const main = single || i === bestIdx;
    // 영웅 이상 — 뒤집기 전에 멈춰 그 카드가 떨리며 빛을 모은다(열 번 뽑기에서도, 한 번 뽑기에서도).
    if (good && !drawSkip) {
      const ms = 520 + (rank - 2) * 220;
      card.classList.add("tense");
      playDrawSuspense(rank, ms / 1000);
      const { x, y } = drawFxPoint(card);
      drawFx.converge(x, y, DRAW_FX_COLORS[rarity], ms / 1000, 120);
      await drawWait(ms);
      card.classList.remove("tense");
    }
    card.classList.add("flipped");
    if (good) card.classList.add("big");
    // 건너뛰면 남은 카드가 한꺼번에 뒤집힌다 — 소리 · 터짐은 가장 좋은 카드 하나만(열 개가 동시에 울리지 않게).
    if (drawSkip && !main) continue;
    if (good) {
      playRouletteWin(DRAW_SOUND[rarity] ?? "gem5");
      if (rank >= 3) playDrawJackpot(rank);
    } else if (single) playRouletteWin(DRAW_SOUND[rarity] ?? "gem5");
    else playDrawFlick();
    // 뒤집히는 회전이 반쯤 지났을 때 터진다(앞면이 보이기 시작하는 순간).
    setTimeout(() => {
      drawBurst(card, rarity, main);
      if (good && main) drawBanner(rarity);
    }, good ? 360 : 180);
    await drawWait(single ? 200 : good ? 700 + rank * 140 : 150);
  }

  // 4. 쇼케이스 — 신성 이상이 나오면 그 카드를 무대 한가운데로 크게 데려와 빛줄기를 등지고 잠시 머문다.
  if (bestRank >= 3 && !drawSkip) {
    const card = cards[bestIdx];
    await drawWait(single ? 500 : 350);
    const s = drawFxPoint(drawStageEl);
    const c = drawFxPoint(card);
    card.style.setProperty("--dx", `${s.x - c.x}px`);
    card.style.setProperty("--dy", `${s.y - c.y}px`);
    drawStageEl.classList.add("showcasing");
    card.classList.add("showcase");
    drawFx.rays(s.x, s.y, DRAW_FX_COLORS[bestRarity], { count: bestRank >= 5 ? 16 : 12, length: 560, seconds: 2.6, spin: 0.3, rainbow: bestRank >= 5 });
    drawFx.stars(s.x, s.y, bestRank >= 5 ? "#ffffff" : DRAW_FX_COLORS[bestRarity], 22, 230);
    await drawWait(single ? 1900 : 2300);
    card.classList.remove("showcase");
    drawStageEl.classList.remove("showcasing");
  }
  await drawWait(single ? 500 : 400);
  drawStageEl.classList.remove("revealing");
  drawRevealing = false;
  drawSkip = false;
}

export function onDrawButtonClick(callback) { clickHandler(drawButtonEl, callback); }
export function onDrawClose(callback) {
  el("drawCloseButton").addEventListener("click", (e) => { e.stopPropagation(); callback(); });
  drawScreenEl.addEventListener("click", (e) => {
    if (e.target === drawScreenEl) callback();
  });
}
// { draw(count), exchange(), buy(count) }
export function setDrawHandlers(handlers) {
  drawHandlers = handlers;
}
for (const [btn, act] of [
  [drawOneEl, () => drawHandlers?.draw(1, drawZone)],
  [drawTenEl, () => drawHandlers?.draw(10, drawZone)],
  [drawExchangeEl, () => drawHandlers?.exchange()],
  [drawBuyOneEl, () => drawHandlers?.buy(1)],
  [drawBuyTenEl, () => drawHandlers?.buy(10)],
]) {
  btn.addEventListener("click", (e) => {
    e.stopPropagation();
    if (!btn.disabled) act();
  });
}

// ── 얼리액세스(사용자 요청 — "이제 얼리엑세스 살릴건데 다른 방식으로", 0. 설계/16. 조각 RPG.md) ─────────────────────────
// 예전 얼리액세스 티켓 창을 그대로 살렸다 — 강화 슬롯 카드 · 보호권 · 단계표. 받는 것이 티켓이 아니라 스킨 뽑기 조각이라 티켓으로
// 무기를 사는 목록은 없다. 값은 profile.forgeStatus() 한 덩어리에서 온다.
const eaTicketButtonEl = el("eaTicketButton");
const eaButtonBadgeEl = el("eaButtonBadge");
const eaTicketScreenEl = el("eaTicketScreen");
const eaCloseButtonEl = el("eaCloseButton");
const eaTicketCountEl = el("eaTicketCount");
const eaSlotsEl = el("eaSlots");
const eaStatusEl = el("eaStatus");
const eaProtectPipsEl = el("eaProtectPips");
const eaProtectRuleEl = el("eaProtectRule");
const eaProtectUseEl = el("eaProtectUse");
const eaProtectBuyEl = el("eaProtectBuy");
const eaProtectEl = el("eaProtect");
const eaOddsTableEl = el("eaOddsTable");
const eaRoadTrackEl = el("eaRoadTrack");
const eaPanelEl = el("eaPanel");
const eaDrawTextEl = el("eaDrawText");
const eaDrawFillEl = el("eaDrawFill");

let eaLastStatus = null;
let eaTimer = null;
// 최종 결정 · 버리기는 되돌릴 수 없어 두 번 눌러야 한다 — 첫 번째 누름을 4초 동안 기억한다.
let eaConfirm = null; // { act, index, until }
const EA_CONFIRM_MS = 4000;
let eaHandlers = {};
// 조각은 0.1개 단위 — 소수점 한 자리까지(필요할 때만) 보인다.
const fmtEaShards = (n) => (Math.round(n * 10) / 10).toLocaleString("ko-KR", { maximumFractionDigits: 1 });

function eaGemCost(amount) {
  return `<span class="eaCost">${symbolShapeHtml("gemIconSym", "eaCostIcon")}${amount}</span>`;
}

function eaConfirming(act, index) {
  return Boolean(eaConfirm && eaConfirm.act === act && eaConfirm.index === index && eaConfirm.until > Date.now());
}

// 단계 색(style.css의 .s-0 ~ .s-15와 같은 값) — 창의 빛(가장 높은 슬롯의 색)을 물들일 때 쓴다.
// 14 심연의 사파이어(짙은 청보석) · 15 천상의 다이아몬드(무지갯빛 불을 머금은 흰빛)는 사용자 확정으로 15단계까지 늘며 더했다.
const EA_STAGE_COLORS = ["#6b7280", "#7ee0a1", "#5eead4", "#38bdf8", "#a78bfa", "#ffa94d", "#ff5c7a", "#ffd166",
  "#ff8ef0", "#e8b4a0", "#dfe8fb", "#3fe0a8", "#b18cff", "#ffcf5a", "#4d7dff", "#fff4fd"];

// 15칸 원형 게이지 — 12시에서 시계 방향으로 한 칸이 한 단계. 칸마다 그 단계의 색(.s-N의 --s)으로 켜져서, 오른 길이
// 초록 → 파랑 → 보라 → 금 → 무지개로 이어져 보인다. 경로는 한 번만 만들어 둔다.
const EA_GAUGE_SEGS = Array.from({ length: EA_MAX_STAGE }, (_, i) => {
  const step = (Math.PI * 2) / EA_MAX_STAGE, pad = 0.075;
  const a0 = -Math.PI / 2 + i * step + pad, a1 = -Math.PI / 2 + (i + 1) * step - pad;
  const at = (a) => `${(60 + 54 * Math.cos(a)).toFixed(2)} ${(60 + 54 * Math.sin(a)).toFixed(2)}`;
  return `M${at(a0)}A54 54 0 0 1 ${at(a1)}`;
});

function eaGaugeSvg(stage) {
  const segs = EA_GAUGE_SEGS.map((d, i) =>
    `<path class="s-${i + 1}${i < stage ? " on" : ""}${i + 1 === stage ? " now" : ""}${i === stage ? " next" : ""}" d="${d}"/>`).join("");
  return `<svg class="eaGauge" viewBox="0 0 120 120" aria-hidden="true">${segs}</svg>`;
}

// 조각 수정 — 단계가 오를수록 **자란다**: 0 흐린 돌 하나 → 1 ~ 3 수정 하나 → 4 ~ 7 양옆에 작은 수정 둘 →
// 8 ~ 10 뒤에 둘 더 + 반짝임 → 11 ~ 13 바닥에 둘 더 + 떠다니는 조각 → 14 ~ 15 둘레를 도는 빛의 고리 + 위에 뜬 작은 수정 둘.
// 수정 한 개는 가운데 능선을 사이에 두고 여섯 면
// (위 두 면 · 몸통 두 면 · 아래 두 면)이고, 면의 밝기는 CSS가 단계 색 하나에서 뽑는다(.f1 가장 밝음 ~ .f6 가장 어두움).
function eaCrystalSvg(stage) {
  const tier = stage >= 14 ? 5 : stage >= 11 ? 4 : stage >= 8 ? 3 : stage >= 4 ? 2 : stage >= 1 ? 1 : 0;
  const P = (...pts) => pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  // 바닥 가운데 (cx, base) · 폭 w · 높이 h · 기울기 rot(도).
  const crystal = (cx, base, w, h, rot = 0, cls = "") => {
    const top = [cx, base - h], ul = [cx - w / 2, base - h * 0.7], ur = [cx + w / 2, base - h * 0.7];
    const ll = [cx - w * 0.4, base - h * 0.13], lr = [cx + w * 0.4, base - h * 0.13], bot = [cx, base];
    const mt = [cx - w * 0.06, base - h * 0.62], mb = [cx - w * 0.04, base - h * 0.2];
    return `<g class="eaCr${cls ? ` ${cls}` : ""}"${rot ? ` transform="rotate(${rot} ${cx} ${base})"` : ""}>` +
      `<polygon class="f1" points="${P(top, ul, mt)}"/><polygon class="f2" points="${P(top, mt, ur)}"/>` +
      `<polygon class="f3" points="${P(ul, ll, mb, mt)}"/><polygon class="f4" points="${P(ur, mt, mb, lr)}"/>` +
      `<polygon class="f5" points="${P(ll, bot, mb)}"/><polygon class="f6" points="${P(lr, mb, bot)}"/>` +
      `<polygon class="edge" points="${P(top, ul, ll, bot, lr, ur)}"/>` +
      `<line class="glint" x1="${(cx - w * 0.3).toFixed(1)}" y1="${(base - h * 0.62).toFixed(1)}" x2="${(cx - w * 0.26).toFixed(1)}" y2="${(base - h * 0.3).toFixed(1)}"/></g>`;
  };
  const star = (x, y, r, delay) => {
    const k = r * 0.2;
    return `<path class="eaTw" style="animation-delay:${delay}s" d="M${x},${y - r}Q${x + k},${y - k} ${x + r},${y}Q${x + k},${y + k} ${x},${y + r}` +
      `Q${x - k},${y + k} ${x - r},${y}Q${x - k},${y - k} ${x},${y - r}Z"/>`;
  };
  const parts = [];
  if (tier >= 5) {
    parts.push(`<ellipse class="eaOrbit" cx="50" cy="60" rx="47" ry="15"/><ellipse class="eaOrbit o2" cx="50" cy="60" rx="40" ry="12"/>`);
    parts.push(crystal(13, 44, 8, 16, -18, "float"), crystal(87, 40, 8, 16, 18, "float f2"));
  }
  if (tier >= 4) parts.push(crystal(17, 90, 12, 26, -40, "back"), crystal(83, 90, 12, 26, 40, "back"));
  if (tier >= 3) parts.push(crystal(37, 88, 15, 58, -11, "back"), crystal(63, 88, 15, 58, 11, "back"));
  if (tier >= 2) parts.push(crystal(28, 91, 17, 40, -24, "side"), crystal(72, 91, 17, 40, 24, "side"));
  const main = [[26, 56], [30, 66], [32, 72], [33, 76], [34, 80], [35, 84]][tier];
  parts.push(crystal(50, 93, main[0], main[1], 0, "main"));
  if (tier >= 3) parts.push(star(74, 22, 7, 0), star(22, 34, 5, -1.1), star(86, 56, 4, -2));
  if (tier >= 4) {
    parts.push(star(50, 6, 5, -0.6), star(12, 62, 4, -1.7));
    parts.push(`<polygon class="eaMote" points="24,10 27,15 24,20 21,15"/><polygon class="eaMote m2" points="80,36 82.5,40 80,44 77.5,40"/>`);
  }
  if (tier >= 5) parts.push(star(30, 4, 4, -0.3), star(70, 8, 5, -1.4), star(94, 76, 4, -2.2), star(6, 82, 4, -0.9));
  return `<svg class="eaCrystal t-${tier}" viewBox="0 0 100 100" aria-hidden="true">${parts.join("")}</svg>`;
}

const eaShardIcon = (cls = "eaMiniShard") => symbolShapeHtml("eaShardSym", cls);

function renderEaSlot(slot) {
  const { shards, days, drip, perDay } = slot.payout;
  const isMax = slot.stage >= EA_MAX_STAGE;
  // 보호권이 이 강화를 지켜 주는가 — 스위치가 켜져 있고 장수가 있고, 잃을 단계가 있을 때(0단계는 잃을 게 없다).
  const armed = !slot.finalized && !isMax && slot.stage > 0 && eaProtectOn && (eaLastStatus?.protect?.count ?? 0) > 0;
  const yieldText = slot.stage === 0 ? t("eaYieldNone") : t("eaYield", fmtEaShards(shards), days, fmtEaShards(shards * days));
  let body;
  if (!slot.finalized) {
    const finalizeLabel = eaConfirming("finalize", slot.index) ? t("eaConfirmFinalize") : t("eaFinalize");
    // 다음 단계에서 받는 것 — 지금 눌러서 무엇을 노리는지가 보인다.
    const next = isMax ? "" :
      `<p class="eaNext s-${slot.stage + 1}"><span>${escapeHtml(t("eaNextStage", slot.stage + 1))}</span>` +
      `<b>${eaShardIcon()}${fmtEaShards(eaPayout(slot.stage + 1).shards)}<small>${escapeHtml(t("eaPerDay"))}</small></b></p>`;
    body =
      next +
      `<div class="eaActions">` +
        `<button type="button" class="eaUpgrade${armed ? " armed" : ""}" data-act="upgrade" data-index="${slot.index}"${isMax ? " disabled" : ""}>` +
          (armed ? `<span class="eaArmed" title="${escapeHtml(t("eaProtectArmed"))}">${shieldIcon(true)}</span>` : "") +
          `<span class="eaBtnMain">${escapeHtml(isMax ? t("eaMaxStage") : t("eaUpgrade"))}</span>` +
          (isMax ? "" : `<span class="eaBtnSub">${eaGemCost(EARLY_ACCESS.upgradeCostGems)}<em>${escapeHtml(t("eaUpgradeChance", slot.nextChance))}</em></span>`) +
        `</button>` +
        `<button type="button" class="eaFinalize${eaConfirming("finalize", slot.index) ? " confirm" : ""}" data-act="finalize" data-index="${slot.index}"${slot.stage < 1 ? " disabled" : ""}>${escapeHtml(finalizeLabel)}</button>` +
      `</div>` +
      `<p class="eaWarn${armed || eaLastStatus?.alwaysSucceed ? " safe" : ""}">${escapeHtml(eaLastStatus?.alwaysSucceed ? t("eaAdminAlways") : armed ? t("eaWarnProtected") : t("eaWarn"))}</p>`;
  } else {
    // 지급 칸 — 하루에 한 칸. 받은 날은 켜지고 받은 조각이 적힌다. 10분마다 받는 단계(10단계 이상)는 지금 받고 있는 날의 칸이
    // 그날 받은 만큼 차오르고 "받은 조각 / 하루 몫"이 적힌다.
    const today = Math.floor(slot.paid / perDay);
    const dayCells = Array.from({ length: days }, (_, i) => {
      const on = slot.paid >= (i + 1) * perDay;
      const cur = !on && i === today;
      const part = drip && cur ? Math.max(0, slot.received - i * shards) : 0;
      const fill = drip && cur ? ` style="--fill:${((slot.paid - i * perDay) / perDay * 100).toFixed(1)}%"` : "";
      return `<span class="eaDay${on ? " on" : cur ? " next" : ""}${drip ? " drip" : ""}"${fill}><small>${escapeHtml(t("eaDayN", i + 1))}</small>` +
        `<b>${eaShardIcon()}+${drip && cur ? `${fmtEaShards(part)}<em>/${fmtEaShards(shards)}</em>` : fmtEaShards(shards)}</b></span>`;
    }).join("");
    const discardConfirm = eaConfirming("discard", slot.index);
    body =
      `<div class="eaPayout">` +
        `<div class="eaDays">${dayCells}</div>` +
        `<p><span>${escapeHtml(t("eaNextPayout"))}</span> <b class="eaCountdown" data-at="${slot.nextPayoutAt}">--:--:--</b><span class="eaPaid">${escapeHtml(drip ? t("eaPaidShards", fmtEaShards(slot.received), fmtEaShards(slot.total)) : t("eaPaidCount", slot.paid, slot.payout.count))}</span></p>` +
      `</div>` +
      `<button type="button" class="eaDiscard${discardConfirm ? " confirm" : ""}" data-act="discard" data-index="${slot.index}">` +
        `<span>${escapeHtml(discardConfirm ? t("eaConfirmDiscard") : t("eaDiscard"))}</span>${eaGemCost(EARLY_ACCESS.discardCostGems)}` +
      `</button>`;
  }
  return (
    `<div class="eaSlot s-${slot.stage}${slot.finalized ? " active" : ""}" data-index="${slot.index}">` +
      (slot.stage >= 14 ? `<span class="eaAmbient" aria-hidden="true"></span>` : "") + // 14 떠오르는 물방울 · 15 도는 빛살과 별
      `<div class="eaSlotTop"><span class="eaSlotName">${escapeHtml(t("eaSlotLabel", slot.index + 1))}</span>` +
        `<span class="eaSlotState">${escapeHtml(slot.finalized ? t("eaStateActive") : t("eaStateUpgrading"))}</span></div>` +
      `<div class="eaCore">${eaGaugeSvg(slot.stage)}<span class="eaRing" aria-hidden="true"></span><span class="eaHalo" aria-hidden="true"></span>` +
        `${eaCrystalSvg(slot.stage)}<b class="eaStageNum">${slot.stage}</b></div>` +
      `<div class="eaStageName">${escapeHtml(t("eaStage", slot.stage))}</div>` +
      `<p class="eaYield">${slot.stage > 0 ? eaShardIcon() : ""}${escapeHtml(yieldText)}</p>` +
      (drip ? `<p class="eaDripTag">${escapeHtml(t("eaDripNote"))}</p>` : "") +
      body +
    `</div>`
  );
}

// 단계 로드맵 — 15단계를 한 줄로 잇는다. 마디 위에는 그 단계로 오를 확률, 아래에는 하루 조각, 내 슬롯이 있는 단계에는
// 슬롯 번호 표가 달린다. 내 가장 높은 단계까지는 길이 밝게 차 있다. 자세한 수(2일 합계 · 0단계부터 연속 성공)는 아래
// 접어 둔 단계표에 그대로 있다.
function renderEaOdds(status) {
  const days = EARLY_ACCESS.payoutCount;
  const slots = status?.slots ?? [];
  const top = slots.reduce((m, sl) => Math.max(m, sl.stage), 0);
  let streak = 1;
  const rows = [];
  const nodes = [];
  for (let stage = 1; stage <= EA_MAX_STAGE; stage++) {
    const chance = EARLY_ACCESS.successChance[stage - 1];
    streak *= chance / 100;
    const { shards, drip } = eaPayout(stage);
    const dripMark = drip ? `<small class="eaDripMark">${escapeHtml(t("eaDripShort"))}</small>` : "";
    const streakPct = streak * 100;
    // 아주 작은 확률도 지수(4.7e-7)가 아니라 0.00000047%처럼 풀어 쓴다 — 유효숫자 두 자리까지.
    const streakText = streakPct >= 1
      ? `${+streakPct.toFixed(1)}%`
      : `${streakPct.toFixed(Math.max(2, 1 - Math.floor(Math.log10(streakPct))))}%`;
    rows.push(
      `<div class="eaOddsRow s-${stage}"><span class="eaOddsStage">${escapeHtml(t("eaStage", stage))}</span>` +
      `<span class="eaOddsChance">${chance}%</span><span class="eaOddsDay">${fmtEaShards(shards)}${dripMark}</span>` +
      `<span class="eaOddsTotal">${fmtEaShards(shards * days)}</span><span class="eaOddsStreak">${streakText}</span></div>`,
    );
    const mine = slots.filter((sl) => sl.stage === stage);
    nodes.push(
      `<div class="eaNode s-${stage}${stage <= top ? " reached" : ""}${mine.length ? " mine" : ""}${drip ? " drip" : ""}" title="${escapeHtml(`${t("eaStage", stage)} · ${t("eaOddsStreak")} ${streakText}`)}">` +
        `<span class="eaNodeChance">${chance}%</span>` +
        `<span class="eaNodeGem"><b>${stage}</b></span>` +
        `<span class="eaNodeDay">${eaShardIcon()}${fmtEaShards(shards)}</span>` +
        `<span class="eaNodeMine">${mine.map((sl) => `<i class="${sl.finalized ? "final" : ""}">${sl.index + 1}</i>`).join("")}</span>` +
      `</div>`,
    );
  }
  eaRoadTrackEl.style.setProperty("--road", `${(Math.max(0, top - 1) / (EA_MAX_STAGE - 1) * 100).toFixed(2)}%`);
  eaRoadTrackEl.innerHTML = nodes.join("");
  eaOddsTableEl.innerHTML =
    `<div class="eaOddsRow head"><span>${escapeHtml(t("eaOddsStage"))}</span><span>${escapeHtml(t("eaOddsChance"))}</span>` +
    `<span>${escapeHtml(t("eaOddsPerDay"))}</span><span>${escapeHtml(t("eaOddsTotal", days))}</span><span>${escapeHtml(t("eaOddsStreak"))}</span></div>` +
    rows.join("");
}

function tickEaTimers() {
  const now = Date.now();
  for (const node of eaSlotsEl.querySelectorAll(".eaCountdown")) {
    node.textContent = formatReleaseCountdown(Number(node.dataset.at) - now);
  }
  // 두 번 누르기 대기가 끝났으면 버튼 글자를 되돌린다.
  if (eaConfirm && eaConfirm.until <= now && !eaHold) {
    eaConfirm = null;
    if (eaLastStatus) renderEaSlots(eaLastStatus);
  }
  eaHandlers.tick?.();
}

function renderEaSlots(status) {
  const cards = status.slots.map(renderEaSlot);
  if (status.slotCount < status.maxSlots) {
    cards.push(
      `<button type="button" class="eaAddSlot" data-act="addSlot">` +
        `<span class="eaPlus" aria-hidden="true">+</span><b>${escapeHtml(t("eaAddSlot"))}</b>${eaGemCost(EARLY_ACCESS.extraSlotCostGems)}` +
        `<small>${status.slotCount} / ${status.maxSlots}</small>` +
      `</button>`,
    );
  }
  eaSlotsEl.innerHTML = cards.join("");
  tickEaTimers();
}

// 보호권 — "강화에 사용" 스위치는 이 브라우저에 남긴다(기본 켜짐). 켜 두면 실패해서 실제로 깨질 때만 1장 쓴다(profile.js의 upgradeForge).
const EA_PROTECT_USE_KEY = "duels.eaProtectUse";
function storedProtectUse() {
  try {
    return localStorage.getItem(EA_PROTECT_USE_KEY) !== "off";
  } catch {
    return true;
  }
}
let eaProtectOn = storedProtectUse();
eaProtectUseEl.checked = eaProtectOn;
export function isEaProtectOn() {
  return eaProtectOn;
}
eaProtectUseEl.addEventListener("click", (e) => e.stopPropagation());
eaProtectUseEl.addEventListener("change", () => {
  eaProtectOn = eaProtectUseEl.checked;
  try { localStorage.setItem(EA_PROTECT_USE_KEY, eaProtectOn ? "on" : "off"); } catch { /* 이번 접속에만 */ }
  if (eaLastStatus) renderEaSlots(eaLastStatus);
  renderEaProtectState();
});
eaProtectBuyEl.addEventListener("click", (e) => {
  e.stopPropagation();
  if (eaProtectBuyEl.disabled) return;
  eaHandlers.buyProtect?.();
});

const shieldIcon = (on) => `<svg class="eaShieldPip${on ? " on" : ""}" viewBox="0 0 48 56" aria-hidden="true"><use href="#eaShieldSym"/></svg>`;

function renderEaProtectState() {
  const p = eaLastStatus?.protect;
  eaProtectEl.classList.toggle("armed", Boolean(p && p.count > 0 && eaProtectOn));
}

function renderEaProtect(status) {
  const p = status.protect;
  eaProtectPipsEl.innerHTML = Array.from({ length: p.max }, (_, i) => shieldIcon(i < p.count)).join("") +
    `<span class="eaProtectCount">${p.unlimited ? "∞" : `${p.count} / ${p.max}`}</span>`;
  eaProtectRuleEl.textContent = t("eaProtectRule", p.price, p.buyLimit, p.max);
  const full = p.count >= p.max;
  const limit = p.buys >= p.buyLimit;
  eaProtectBuyEl.disabled = !p.canBuy;
  eaProtectBuyEl.innerHTML = full
    ? `<span class="eaBtnMain">${escapeHtml(t("eaProtectFull"))}</span>`
    : limit
      ? `<span class="eaBtnMain">${escapeHtml(t("eaProtectLimitBtn"))}</span>`
      : `<span class="eaBtnMain">${escapeHtml(t("eaProtectBuy"))}</span><span class="eaBtnSub">${eaGemCost(p.price)}<em>${escapeHtml(t("eaProtectBuys", p.buys, p.buyLimit))}</em></span>`;
  renderEaProtectState();
}

// 메뉴 버튼의 칩 — 가진 조각 수(창이 닫혀 있어도 지급이 들어오면 오른다).
export function syncEarlyAccessBadge(profile) {
  if (profile) eaButtonBadgeEl.textContent = fmtEaShards(profile.skinShards);
}

export function syncEarlyTicketUI(profile) {
  if (!profile || eaHold) return; // 강화 연출 중에는 결과를 보일 때(playEarlyTicketUpgrade의 reveal) 한 번에 다시 그린다

  const status = profile.forgeStatus();
  eaLastStatus = status;
  eaTicketCountEl.textContent = fmtEaShards(status.shards);
  eaButtonBadgeEl.textContent = fmtEaShards(status.shards);
  // 다음 뽑기까지 — 조각 20개(SKIN_DRAW.shardsPerDraw)가 뽑기 1개다. 이미 바꿀 수 있는 만큼 모였으면 그 개수를 알린다.
  const per = SKIN_DRAW.shardsPerDraw;
  const ready = Math.floor(status.shards / per);
  const into = status.shards - ready * per;
  eaDrawTextEl.textContent = ready > 0 ? t("eaDrawReady", ready) : t("eaDrawLeft", fmtEaShards(per - into));
  eaDrawTextEl.classList.toggle("ready", ready > 0);
  eaDrawFillEl.style.width = `${ready > 0 ? 100 : Math.max(0, Math.min(100, (into / per) * 100)).toFixed(1)}%`;
  // 창의 빛은 내 가장 높은 슬롯의 색으로 물든다.
  const topStage = status.slots.reduce((m, sl) => Math.max(m, sl.stage), 0);
  eaPanelEl.style.setProperty("--ea-top", topStage > 0 ? EA_STAGE_COLORS[topStage] : "#3fd8f2");
  renderEaProtect(status);
  renderEaSlots(status);
  renderEaOdds(status);
}

export function showEarlyTickets() {
  eaTicketScreenEl.hidden = false;
  clearInterval(eaTimer);
  eaTimer = setInterval(tickEaTimers, 1000);
}

export function hideEarlyTickets() {
  eaStopFx();
  eaTicketScreenEl.hidden = true;
  clearInterval(eaTimer);
  eaTimer = null;
  eaConfirm = null;
}

export function isEarlyTicketsOpen() {
  return !eaTicketScreenEl.hidden;
}

export function setEarlyTicketStatus(text, tone = "") {
  eaStatusEl.textContent = text ?? "";
  eaStatusEl.dataset.tone = tone;
}

// ── 강화 연출(사용자 요청 — "얼리엑세스도 단계마다 더 연출 최대한 화려하게", 0. 설계/16. 조각 RPG.md "강화 연출") ──────────
//   1. 기 모으기 — 강화를 누르면 결과를 바로 보이지 않고, 수정이 떨리며 노리는 단계의 색으로 빛을 빨아들인다. 노리는 단계가
//      높을수록 오래(1단계 0.28초 ~ 13단계 1.4초) · 크게 모은다: 6단계부터 나머지가 어두워지고, 8단계부터 번개가 수정을 때리고,
//      11단계부터 화면 가장자리가 그 색으로 끓는다. **성공 · 실패와 상관없이 똑같이** 모은다(미리 들키지 않게).
//   2. 성공 — 그 단계의 성공음이 울리고, 성공음이 쌓아 올리는 동안(9단계 오르간 페달 세 번, 13단계 큰북 — 단계마다 다르다)
//      수정이 새 단계의 색으로 달아오르며 소리의 박자에 맞춰 빛이 고동친다. 소리가 터지는 순간 카드가 새 단계로 바뀌며 터진다.
//      터짐은 단계마다 다르고 오를수록 크다. 8단계부터는 단계마다 테마가 있다(8 무지개 · 9 흑요석과 로즈골드 · 10 진주 오로라 ·
//      11 에메랄드와 금 · 12 자수정 은하 · 13 태양의 왕관 — 카드 재질 · 소리와 같다).
//   3. 깨짐 — 금이 가며 그 단계 색의 수정 파편과 잿빛 가루가 쏟아진다. 높은 단계에서 깨질수록 크다(6단계부터 흔들림, 8단계부터
//      화면이 잠깐 잿빛). 보호권은 금이 가다 파란 방패가 튀어나와 막는다.
//   4. 쇼케이스 — 8단계 이상에 오르면 화면 가운데에 그 단계의 큰 수정이 나와 잠시 머문다.
// 연출 중에 다시 누르면(강화 버튼이든 화면이든) 기 모으기 · 쇼케이스를 건너뛴다.
const EA_CHARGE_SEC = [0, 0.28, 0.32, 0.38, 0.45, 0.52, 0.62, 0.72, 0.85, 0.95, 1.05, 1.15, 1.25, 1.4, 1.55, 1.75];
// 성공음이 터지는 시각(초) — uiSound.js의 playEaUpgrade가 단계마다 이만큼 쌓아 올린 뒤 터진다. 카드는 이때 바뀐다.
const EA_HIT_SEC = [0, 0, 0, 0.18, 0.38, 0.06, 0.42, 0.67, 0.97, 1.65, 1.35, 1.0, 1.4, 1.6, 1.6, 2.1];
// 성공음이 쌓아 올리는 동안의 박자(초) — 장전 소리 · 오르간 페달 · 풍경 · 행진 북 · 레이저 · 큰북에 맞춰 빛이 고동친다(uiSound.js).
const EA_CUE_SEC = {
  7: [0, 0.12], 8: [0, 0.11, 0.22], 9: [0, 0.5, 1.0], 10: [0.2, 0.5, 0.8, 1.1],
  11: [0, 0.125, 0.25, 0.375, 0.5, 0.625, 0.75, 0.875], 12: [0, 0.6, 1.0], 13: [0, 0.13, 0.26, 0.8, 1.2],
  14: [0, 0.55, 1.1], // 심연의 수중 음파(핑) 세 번
  15: [0, 0.3, 0.6, 0.9, 1.2, 1.4, 1.6, 1.8], // 하프 · 종이 한 음씩 오르다 몰아친다
};
const EA_SHOW_SUB = { 8: "PRISM", 9: "OBSIDIAN · ROSE GOLD", 10: "PLATINUM · PEARL", 11: "EMERALD · GOLD", 12: "AMETHYST GALAXY", 13: "SOLAR CROWN", 14: "ABYSSAL SAPPHIRE", 15: "CELESTIAL DIAMOND" };
const EA_SHOW_MS = { 8: 1700, 9: 1900, 10: 2000, 11: 2200, 12: 2300, 13: 3000, 14: 3100, 15: 3800 };
const EA_RAINBOW = ["#7af0ff", "#b79bff", "#ff8fd1", "#ffe59a", "#8affc8", "#ffffff"];

// 연출 장치 — 창(화면 전체) 위에 깐다. 빛 캔버스 · 섬광은 누름을 그대로 아래로 흘리고, 쇼케이스만 누름을 받는다(건너뛰기).
const eaFxCanvas = document.createElement("canvas");
eaFxCanvas.className = "eaFxCanvas";
const eaFlashEl = document.createElement("div");
eaFlashEl.className = "eaFxFlash";
const eaAuroraEl = document.createElement("div");
eaAuroraEl.className = "eaFxAurora";
const eaShowEl = document.createElement("div");
eaShowEl.className = "eaShow";
eaShowEl.hidden = true;
eaTicketScreenEl.append(eaAuroraEl, eaShowEl, eaFxCanvas, eaFlashEl);
const eaFx = createDrawFx(eaFxCanvas);
let eaBusy = false; // 강화 연출이 도는 중 — 그동안 카드 버튼은 "건너뛰기"로만 먹는다
let eaHold = false; // 결과를 보이기 전 — 그동안은 카드를 다시 그리지 않는다
let eaFxSkip = false;
eaShowEl.addEventListener("click", (e) => {
  e.stopPropagation();
  eaFxSkip = true;
});
// 흔들림 · 잿빛은 끝나면 뗀다 — 남아 있으면 창을 다시 열 때 떠오르는 애니메이션 대신 흔들림이 다시 돈다.
eaPanelEl.addEventListener("animationend", (e) => {
  if (e.target === eaPanelEl) eaPanelEl.classList.remove("eaShake", "eaShakeBig", "eaGrief");
});

const eaReduced = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
// 기다리기 — 건너뛰면(skippable) 바로 끝난다.
const eaWait = (ms, skippable = true) => new Promise((resolve) => {
  const until = performance.now() + ms;
  const tick = () => ((skippable && eaFxSkip) || performance.now() >= until ? resolve() : setTimeout(tick, 25));
  tick();
});
const eaCardAt = (index) => eaSlotsEl.querySelector(`.eaSlot[data-index="${index}"]`);
// 캔버스 위의 자리 — 그 카드의 수정 가운데.
function eaPoint(node) {
  const c = eaFxCanvas.getBoundingClientRect();
  const r = (node.querySelector(".eaCore") ?? node).getBoundingClientRect();
  return { x: r.left + r.width / 2 - c.left, y: r.top + r.height / 2 - c.top };
}
function eaFlash(color, strength = 1) {
  eaFlashEl.style.setProperty("--fl", color);
  eaFlashEl.style.setProperty("--fa", String(strength));
  restartClass(eaFlashEl, "on");
}
function eaShake(big = false) {
  if (eaReduced()) return;
  eaPanelEl.classList.remove("eaShake", "eaShakeBig");
  void eaPanelEl.offsetWidth;
  eaPanelEl.classList.add(big ? "eaShakeBig" : "eaShake");
}
// 수정 위로 떠오르는 글씨("5단계").
function eaPopText({ x, y }, text, color, big) {
  const node = document.createElement("b");
  node.className = `eaPopText${big ? " big" : ""}`;
  node.textContent = text;
  node.style.cssText = `left:${x}px;top:${y - 64}px;--c:${color}`;
  node.addEventListener("animationend", () => node.remove());
  eaTicketScreenEl.append(node);
}
function eaStopFx() {
  eaFxSkip = true;
  eaFx.clear();
  eaShowEl.hidden = true;
  eaShowEl.classList.remove("on", "off");
  eaPanelEl.classList.remove("eaFocus", "eaShake", "eaShakeBig", "eaGrief");
  eaTicketScreenEl.classList.remove("eaEdge");
  eaTicketScreenEl.querySelectorAll(".eaPopText").forEach((n) => n.remove());
}

// 1. 기 모으기 — 결과와 상관없이 target(노리는 단계)만 보고 모은다.
async function eaCharge(card, target) {
  const sec = EA_CHARGE_SEC[Math.max(1, Math.min(EA_MAX_STAGE, target))];
  const c = EA_STAGE_COLORS[target] ?? "#ffffff";
  const { x, y } = eaPoint(card);
  card.style.setProperty("--charge", `${sec}s`);
  card.style.setProperty("--nc", c);
  card.style.setProperty("--amp", String(0.6 + target * 0.22));
  card.classList.add("forging");
  if (target >= 6) eaPanelEl.classList.add("eaFocus");
  if (target >= 11) {
    eaTicketScreenEl.style.setProperty("--edge", c);
    eaTicketScreenEl.classList.add("eaEdge");
  }
  const stopSound = playEaCharge(target, sec);
  eaFx.converge(x, y, c, sec, 70 + target * 10);
  const timers = eaBoltTimes(target).map((k) => setTimeout(() => {
    eaFx.bolts(x, y, "#ffffff", { count: target >= 11 ? 3 : 2, length: 150 + target * 9, inward: true, seconds: 0.3 });
    eaFx.bolts(x, y, c, { count: 1, length: 120 + target * 8, inward: true, seconds: 0.3, width: 3 });
    eaFx.ring(x, y, c, 70, 0.35, 3);
    eaFlash(c, 0.16);
    if (k > 0.6) eaShake(false);
  }, sec * 1000 * k));
  await eaWait(sec * 1000);
  timers.forEach(clearTimeout);
  if (eaFxSkip) stopSound();
  card.classList.remove("forging");
}

// 2. 성공음이 쌓아 올리는 동안 — 수정이 새 단계의 색으로 달아오르고 소리의 박자에 맞춰 빛이 고동친다. 건너뛸 수 없다(소리와 어긋난다).
async function eaAscend(card, S) {
  const lead = EA_HIT_SEC[S];
  if (lead < 0.1) return;
  const c = EA_STAGE_COLORS[S];
  const { x, y } = eaPoint(card);
  card.style.setProperty("--nc", c);
  card.style.setProperty("--lead", `${lead}s`);
  card.classList.add("ascend");
  if (S >= 8) eaPanelEl.classList.add("eaFocus");
  if (S === 10) restartClass(eaAuroraEl, "on");
  eaFx.converge(x, y, S === 13 ? "#fff3c4" : S === 14 ? "#9fd0ff" : c, lead, 90 + S * 8);
  const cues = (EA_CUE_SEC[S] ?? []).map((at, i) => setTimeout(() => {
    eaFx.ring(x, y, i % 2 && S === 11 ? "#ffcf5a" : c, 60 + S * 5 + i * 6, 0.45, S === 9 ? 6 : 3);
    if (S === 9) { eaFlash("#e8b4a0", 0.22); eaFx.sparks(x, y, "#ffd9a0", 14, 160); }
    else if (S === 10) eaFx.stars(x, y, i % 2 ? "#ffd6f5" : "#ffffff", 5, 90);
    else if (S === 12) eaFx.swirl(x, y, ["#b18cff", "#e0d0ff"], 24, 70 + i * 30, 0.9);
    else if (S === 13 && at >= 0.8) { eaShake(false); eaFlash("#ffcf5a", 0.2); }
    else if (S === 14) { eaFx.ring(x, y, "#9fd0ff", 140 + i * 40, 1.1, 2); eaFlash("#2a4cff", 0.14); }
    else if (S === 15) { eaFx.ring(x, y, EA_RAINBOW[i % EA_RAINBOW.length], 70 + i * 14, 0.5, 3); eaFx.stars(x, y, "#ffffff", 4, 80 + i * 10); }
    else eaFx.sparks(x, y, c, 10, 150);
  }, at * 1000));
  await eaWait(lead * 1000, false);
  cues.forEach(clearTimeout);
}

// 3. 성공 터짐 — 단계마다 다르고 오를수록 크다.
function eaSuccessBurst({ x, y }, S) {
  const c = EA_STAGE_COLORS[S];
  const k = eaReduced() ? 0.4 : 1;
  const n = (v) => Math.round(v * k);
  const later = (ms, fn) => setTimeout(fn, ms);
  if (S <= 3) {
    eaFx.sparks(x, y, c, n(14 + S * 6), 150 + S * 30);
    eaFx.ring(x, y, c, 60 + S * 15, 0.5, 2 + S);
    if (S >= 2) eaFx.stars(x, y, c, n(S * 3), 55 + S * 10);
    if (S === 3) later(90, () => eaFx.ring(x, y, "#ffffff", 120, 0.7, 2));
    return;
  }
  if (S <= 5) {
    eaFlash(c, 0.18 + (S - 4) * 0.07);
    eaFx.ring(x, y, c, 130, 0.6, 6);
    later(110, () => eaFx.ring(x, y, "#ffffff", 170, 0.8, 3));
    eaFx.sparks(x, y, c, n(40 + (S - 4) * 12), 270);
    eaFx.stars(x, y, c, n(10 + (S - 4) * 4), 110);
    if (S === 5) eaFx.embers(x, y, c, n(36));
    return;
  }
  if (S <= 7) {
    eaFlash(c, 0.35 + (S - 6) * 0.1);
    eaShake(false);
    eaFx.rays(x, y, c, { count: 8 + (S - 6) * 2, length: 260 + (S - 6) * 70, seconds: 1.6 + (S - 6) * 0.3, spin: 0.45 });
    eaFx.ring(x, y, c, 170, 0.7, 7);
    later(120, () => eaFx.ring(x, y, "#ffffff", 230, 0.9, 3));
    eaFx.sparks(x, y, c, n(60), 320);
    eaFx.stars(x, y, c, n(16), 150);
    if (S === 6) eaFx.embers(x, y, c, n(60));
    else {
      eaFx.confetti(x, y, ["#ffd166", "#fff3c4", "#ffffff", "#e8b04a"], n(70));
      later(260, () => eaFx.ring(x, y, "#ffd166", 290, 1.1, 3));
    }
    return;
  }
  eaShake(S !== 10);
  if (S === 8) { // 무지갯빛
    eaFlash("#ffffff", 0.75);
    eaFx.rays(x, y, "#ffffff", { count: 16, length: 460, seconds: 2.4, spin: 0.6, rainbow: true });
    eaFx.rays(x, y, "#ffffff", { count: 8, length: 320, seconds: 2.1, spin: -0.45, rainbow: true, width: 0.09 });
    ["#7af0ff", "#ff8ef0", "#ffe59a"].forEach((col, i) => later(i * 130, () => eaFx.ring(x, y, col, 200 + i * 80, 0.9 + i * 0.2, 7 - i * 2)));
    eaFx.shards(x, y, n(60));
    eaFx.confetti(x, y, EA_RAINBOW, n(100));
    eaFx.stars(x, y, "#ffffff", n(20), 200);
  } else if (S === 9) { // 흑요석과 로즈골드 — 대성당
    eaFlash("#e8b4a0", 0.65);
    eaFx.rays(x, y, "#e8b4a0", { count: 12, length: 500, seconds: 2.8, spin: 0.25, width: 0.22 });
    eaFx.rays(x, y, "#ffd9a0", { count: 12, length: 360, seconds: 2.4, spin: -0.3, width: 0.06 });
    [0, 260, 520].forEach((ms, i) => later(ms, () => eaFx.ring(x, y, i === 2 ? "#ffd9a0" : "#e8b4a0", 190 + i * 70, 1.1, 7 - i)));
    eaFx.embers(x, y, "#f2c3a8", n(100));
    eaFx.confetti(x, y, ["#e8b4a0", "#ffd9a0", "#b76e79", "#fff1e0"], n(90));
    eaFx.sparks(x, y, "#ffd9a0", n(50), 340);
  } else if (S === 10) { // 플래티넘과 진주 — 오로라(충격 없이 공기처럼)
    eaFlash("#eef3ff", 0.5);
    eaFx.rays(x, y, "#ffffff", { count: 12, length: 540, seconds: 3.0, spin: 0.15, rainbow: true, width: 0.2, light: 86 });
    eaFx.stars(x, y, "#ffffff", n(30), 260);
    eaFx.stars(x, y, "#ffd6f5", n(14), 220);
    eaFx.embers(x, y, "#eef3ff", n(90));
    eaFx.ring(x, y, "#dfe8fb", 240, 1.4, 3);
    later(200, () => eaFx.ring(x, y, "#c8f5ff", 320, 1.6, 2));
  } else if (S === 11) { // 에메랄드와 금 — 왕실 팡파르
    eaFlash("#ffe08a", 0.8);
    eaFx.rays(x, y, "#ffcf5a", { count: 14, length: 520, seconds: 2.8, spin: 0.5 });
    eaFx.rays(x, y, "#3fe0a8", { count: 7, length: 400, seconds: 2.4, spin: -0.4, width: 0.11 });
    [0, 140, 280, 420].forEach((ms, i) => later(ms, () => eaFx.ring(x, y, i % 2 ? "#3fe0a8" : "#ffcf5a", 170 + i * 60, 0.9, 7 - i)));
    eaFx.confetti(x, y, ["#ffcf5a", "#3fe0a8", "#fff3c4", "#1fa67a", "#ffffff"], n(150));
    eaFx.sparks(x, y, "#ffe08a", n(80), 420);
    eaFx.stars(x, y, "#fff3c4", n(22), 220);
  } else if (S === 12) { // 자수정 은하
    eaFlash("#b18cff", 0.7);
    eaFx.swirl(x, y, ["#b18cff", "#e0d0ff", "#7aa8ff", "#ff9ef0", "#ffffff"], n(150), 320, 2.6);
    eaFx.sparks(x, y, "#e0d0ff", n(70), 1100);
    eaFx.rays(x, y, "#b18cff", { count: 16, length: 500, seconds: 2.6, spin: 1.1, width: 0.1 });
    eaFx.stars(x, y, "#ffffff", n(40), 300);
    ["#b18cff", "#ffffff", "#7aa8ff"].forEach((col, i) => later(i * 160, () => eaFx.ring(x, y, col, 220 + i * 80, 1 + i * 0.2, 6 - i)));
  } else if (S === 14) { // 심연의 사파이어 — 깊은 물속: 느리게 번지는 물결 고리와 소용돌이, 위로 오르는 빛 방울
    eaFlash("#2a4cff", 0.8);
    later(380, () => eaShake(true));
    eaFx.rays(x, y, "#4d7dff", { count: 18, length: 680, seconds: 3.4, spin: -0.25, width: 0.16 });
    eaFx.rays(x, y, "#c8e6ff", { count: 9, length: 480, seconds: 3.0, spin: 0.35, width: 0.06 });
    [0, 220, 440, 660, 880].forEach((ms, i) => later(ms, () => eaFx.ring(x, y, i % 2 ? "#9fd0ff" : "#4d7dff", 200 + i * 70, 1.4 + i * 0.15, 6 - i)));
    eaFx.swirl(x, y, ["#4d7dff", "#2a4cff", "#9fd0ff", "#e6f3ff", "#6ee7ff"], n(170), 340, 2.8);
    eaFx.embers(x, y, "#b8dcff", n(120));
    eaFx.shards(x, y, n(46), { color: "#4d7dff", speed: 420, gravity: 260 });
    eaFx.stars(x, y, "#e6f3ff", n(36), 300);
  } else if (S === 15) { // 천상의 다이아몬드 — 맨 위: 흰빛이 터지고 무지갯빛 불이 사방으로, 고리가 일곱 겹
    eaFlash("#ffffff", 1.3);
    later(300, () => eaShake(true));
    later(900, () => eaShake(true));
    eaFx.rays(x, y, "#ffffff", { count: 28, length: 820, seconds: 4.2, spin: 0.3, rainbow: true, width: 0.14 });
    eaFx.rays(x, y, "#ffffff", { count: 14, length: 600, seconds: 3.8, spin: -0.4, width: 0.05, light: 92 });
    EA_RAINBOW.concat(["#ffffff"]).forEach((col, i) => later(i * 120, () => eaFx.ring(x, y, col, 220 + i * 70, 1 + i * 0.18, 10 - i)));
    eaFx.swirl(x, y, EA_RAINBOW, n(160), 360, 3);
    eaFx.confetti(x, y, EA_RAINBOW.concat(["#ffcf5a"]), n(200));
    eaFx.shards(x, y, n(70));
    eaFx.sparks(x, y, "#ffffff", n(120), 560);
    eaFx.stars(x, y, "#ffffff", n(50), 340);
    later(1200, () => {
      eaFlash("#fff4fd", 0.6);
      eaFx.ring(x, y, "#ffffff", 520, 1.6, 4);
      eaFx.stars(x, y, "#ffd6f5", n(30), 420);
    });
  } else { // 13 태양의 왕관
    eaFlash("#fff3c4", 1.15);
    later(450, () => eaShake(true));
    eaFx.rays(x, y, "#ffcf5a", { count: 24, length: 760, seconds: 3.6, spin: 0.35 });
    eaFx.rays(x, y, "#ffffff", { count: 12, length: 520, seconds: 3.2, spin: -0.3, width: 0.07 });
    ["#ffcf5a", "#ffffff", "#ff9a3d", "#ffe59a"].forEach((col, i) => later(i * 150, () => eaFx.ring(x, y, col, 240 + i * 90, 1 + i * 0.2, 10 - i * 2)));
    eaFx.embers(x, y, "#ffb347", n(130));
    eaFx.confetti(x, y, ["#ffcf5a", "#fff3c4", "#ffffff", "#ff9a3d"], n(160));
    eaFx.shards(x, y, n(50));
    eaFx.sparks(x, y, "#fff0c0", n(100), 520);
    eaFx.stars(x, y, "#ffffff", n(34), 300);
  }
}

// 깨짐 — 금이 가고 그 단계 색의 파편 · 잿빛 가루가 쏟아진다. F는 깨지기 전 단계.
function eaBreakBurst({ x, y }, F) {
  const c = EA_STAGE_COLORS[Math.max(1, F)];
  const k = eaReduced() ? 0.4 : 1;
  const n = (v) => Math.round(v * k);
  eaFx.bolts(x, y, "#ff5c7a", { count: 3 + Math.ceil(F / 2), length: 45 + F * 7, seconds: 0.55, width: 2 });
  eaFx.bolts(x, y, "#ffffff", { count: 2, length: 35 + F * 5, seconds: 0.4, width: 1.2 });
  if (F > 0) eaFx.shards(x, y, n(8 + F * 5), { color: c, speed: 160 + F * 22, gravity: 700 });
  eaFx.shards(x, y, n(5 + F * 2), { color: "#9aa3b2", speed: 120 + F * 15, gravity: 700 });
  eaFx.sparks(x, y, "#ff8a9a", n(10 + F * 3), 180);
  if (F >= 4) eaFlash("#ff3b5c", 0.15 + Math.min(F, 13) * 0.035);
  if (F >= 6) eaShake(F >= 8);
  if (F >= 8) {
    eaFx.ring(x, y, "#ff3b5c", 220, 0.8, 6);
    if (!eaReduced()) eaPanelEl.classList.add("eaGrief");
  }
}

// 보호권 — 금이 가다 파란 방패가 튀어나와 막는다.
function eaProtectBurst(card, { x, y }) {
  eaFx.bolts(x, y, "#ff5c7a", { count: 3, length: 60, seconds: 0.35 });
  eaFx.ring(x, y, "#6ec8ff", 110, 0.6, 7);
  setTimeout(() => eaFx.ring(x, y, "#bfe8ff", 160, 0.8, 3), 120);
  eaFx.sparks(x, y, "#8fd4ff", eaReduced() ? 16 : 40, 300);
  eaFlash("#6ec8ff", 0.25);
  card.querySelector(".eaCore")?.insertAdjacentHTML("beforeend", '<svg class="eaShieldPop" viewBox="0 0 48 56" aria-hidden="true"><use href="#eaShieldSym"/></svg>');
}

// 최종 결정 — 빛이 수정으로 모였다가 고리로 잠긴다. 높은 단계일수록 크다.
function eaFinalBurst({ x, y }, S) {
  const c = EA_STAGE_COLORS[S] ?? "#3fd8f2";
  eaFx.converge(x, y, "#9ff0ff", 0.32, 110);
  setTimeout(() => {
    eaFx.ring(x, y, "#3fd8f2", 140, 0.7, 6);
    eaFx.ring(x, y, c, 190, 0.9, 3);
    eaFx.stars(x, y, "#c8f7ff", 10 + S, 120);
    eaFx.sparks(x, y, c, 24 + S * 3, 240);
    if (S >= 8) eaFx.rays(x, y, c, { count: 10, length: 300, seconds: 1.6, spin: 0.4, rainbow: S === 8 || S === 10 });
    eaFlash("#3fd8f2", 0.2);
  }, 320);
}

// 4. 쇼케이스 — 8단계 이상. 화면 가운데에 그 단계의 큰 수정 · 단계 이름 · 하루 조각이 나와 머문다.
async function eaShowcase(S) {
  await eaWait(420, false);
  if (!isEarlyTicketsOpen()) return;
  const { shards } = eaPayout(S);
  const days = EARLY_ACCESS.payoutCount;
  eaShowEl.className = `eaShow s-${S}`;
  eaShowEl.innerHTML =
    `<div class="eaShowCore"><i class="eaShowRays"></i><i class="eaShowGlow"></i>${eaCrystalSvg(S)}</div>` +
    `<b class="eaShowTitle">${escapeHtml(t("eaStage", S))}!</b><span class="eaShowSub">${EA_SHOW_SUB[S] ?? ""}</span>` +
    `<p class="eaShowYield">${eaShardIcon()}${escapeHtml(t("eaYield", fmtEaShards(shards), days, fmtEaShards(shards * days)))}</p>` +
    `<span class="eaShowSkip">${escapeHtml(t("drawSkipHint"))}</span>`;
  eaShowEl.hidden = false;
  restartClass(eaShowEl, "on");
  const c = EA_STAGE_COLORS[S];
  const { x, y } = eaPoint(eaShowEl.querySelector(".eaShowCore"));
  eaFx.rays(x, y, c, { count: S >= 13 ? 20 : 14, length: 620, seconds: EA_SHOW_MS[S] / 1000 + 0.5, spin: 0.25, rainbow: S === 8 || S === 10 || S === 15, light: S === 10 || S === 15 ? 86 : 72 });
  eaFx.stars(x, y, S === 8 || S === 10 || S >= 13 ? "#ffffff" : c, S >= 14 ? 36 : 24, 240);
  eaFx.ring(x, y, c, 280, 1, 5);
  eaFxSkip = false;
  await eaWait(EA_SHOW_MS[S]);
  eaShowEl.classList.remove("on");
  eaShowEl.classList.add("off");
  await eaWait(280, false);
  eaShowEl.hidden = true;
  eaShowEl.classList.remove("off");
}

// 강화 한 번의 연출 전체. result는 profile.upgradeForge의 결과(이미 정해져 저장됐다), reveal은 카드를 새 상태로 다시 그리는 함수 —
// 결과를 보일 순간에 한 번 부른다. 창이 닫혀 있으면 소리 · 빛 없이 바로 보인다.
export async function playEarlyTicketUpgrade(index, result, reveal) {
  const card = eaCardAt(index);
  if (!card || !isEarlyTicketsOpen()) {
    reveal();
    return;
  }
  eaBusy = true;
  eaHold = true;
  eaFxSkip = false;
  try {
    const success = result.outcome === "success";
    await eaCharge(card, result.from + 1);
    eaFxSkip = false;
    if (success) {
      playEaUpgrade(result.stage);
      await eaAscend(card, result.stage);
    } else if (result.outcome === "broken") playEaBreak(result.from);
    else playEaProtected(result.from);
    eaPanelEl.classList.remove("eaFocus");
    eaTicketScreenEl.classList.remove("eaEdge");
    eaHold = false;
    reveal();
    const fresh = eaCardAt(index);
    if (!fresh || !isEarlyTicketsOpen()) return;
    const at = eaPoint(fresh);
    restartClass(fresh, { success: "fx-success", broken: "fx-broken", protected: "fx-protect" }[result.outcome] ?? "fx-final");
    if (success) {
      eaSuccessBurst(at, result.stage);
      if (result.stage < 8) eaPopText(at, t("eaStage", result.stage), EA_STAGE_COLORS[result.stage], result.stage >= 4);
      else await eaShowcase(result.stage);
    } else if (result.outcome === "broken") eaBreakBurst(at, result.from);
    else eaProtectBurst(fresh, at);
  } finally {
    eaBusy = false;
    eaHold = false;
    eaFxSkip = false;
  }
}

// 최종 결정 같은 한 번짜리 결과 연출 — 카드가 빛나고 소리가 난다(강화는 위 playEarlyTicketUpgrade가 한다).
export function playEarlyTicketFx(index, outcome, stage = 0, from = 0) {
  const card = eaCardAt(index);
  if (!card) return;
  restartClass(card, { success: "fx-success", broken: "fx-broken", protected: "fx-protect" }[outcome] ?? "fx-final");
  if (outcome === "success") playEaUpgrade(stage);
  else if (outcome === "broken") playEaBreak(from);
  else if (outcome === "protected") playEaProtected(from);
  else if (outcome === "final") playEaFinalize();
  if (outcome === "final" && isEarlyTicketsOpen()) {
    const slotStage = eaLastStatus?.slots?.find((sl) => sl.index === index)?.stage ?? 1;
    eaFinalBurst(eaPoint(card), slotStage);
  }
}

// 슬롯 카드의 버튼들 — 결정 · 버리기는 4초 안에 한 번 더 눌러야 실행된다.
eaSlotsEl.addEventListener("click", (e) => {
  e.stopPropagation();
  if (eaBusy) {
    eaFxSkip = true;
    return;
  }
  const btn = e.target.closest("[data-act]");
  if (!btn || btn.disabled) return;
  const act = btn.dataset.act;
  const index = Number(btn.dataset.index);
  if (act === "finalize" || act === "discard") {
    if (!eaConfirming(act, index)) {
      eaConfirm = { act, index, until: Date.now() + EA_CONFIRM_MS };
      if (eaLastStatus) renderEaSlots(eaLastStatus);
      return;
    }
    eaConfirm = null;
  }
  eaHandlers[act]?.(index);
});

export function onEarlyTicketButtonClick(callback) { clickHandler(eaTicketButtonEl, callback); }
export function onEarlyTicketClose(callback) {
  clickHandler(eaCloseButtonEl, callback);
  eaTicketScreenEl.addEventListener("click", (e) => {
    if (e.target === eaTicketScreenEl) callback();
  });
}
// { upgrade(index), finalize(index), discard(index), addSlot(), buyProtect(), tick() }
export function setEarlyTicketHandlers(handlers) {
  eaHandlers = handlers;
}

// ── 클럽 (사용자 요청 — "클럽을 개설하는데 필요한 보석의 수: 50개", "최대 인원수: 50명", 0. 설계/17. 클럽.md) ──────────
// 판정은 전부 서버(3. 서버/clubs.py)가 한다 — 여기는 서버가 돌려준 overview(내 클럽 또는 보낸 신청)와 클럽 목록을 그리기만
// 하고, 버튼을 누르면 main.js가 넘긴 처리 함수(clubHandlers)를 부른다. 바뀐 뒤의 overview가 오면 다시 그린다.
// 화면은 둘 중 하나다: 클럽이 없으면 "만들기 + 찾아보기"(clubLobby), 있으면 "내 클럽"(clubHome).
const clubButtonEl = el("clubButton");
const clubBadgeEl = el("clubBadge");
const clubScreenEl = el("clubScreen");
const clubCloseButtonEl = el("clubCloseButton");
const clubSubEl = el("clubSub");
const clubGemsEl = el("clubGems");
const clubMessageEl = el("clubMessage");
const clubLobbyEl = el("clubLobby");
const clubHomeEl = el("clubHome");
const clubNameInputEl = el("clubNameInput");
const clubDescInputEl = el("clubDescInput");
const clubTagInputEl = el("clubTagInput");
const clubTagPreviewEl = el("clubTagPreview");
const clubCreateButtonEl = el("clubCreateButton");
const clubCreateCostEl = el("clubCreateCost");
const clubCreateNoteEl = el("clubCreateNote");
const clubSearchFormEl = el("clubSearchForm");
const clubSearchInputEl = el("clubSearchInput");
const clubMyRequestsEl = el("clubMyRequests");
const clubMyRequestsListEl = el("clubMyRequestsList");
const clubListTitleEl = el("clubListTitle");
const clubListCountEl = el("clubListCount");
const clubListEl = el("clubList");
const clubHeroBadgeEl = el("clubHeroBadge");
const clubHeroNameEl = el("clubHeroName");
const clubHeroDescEl = el("clubHeroDesc");
const clubHeroLeaderEl = el("clubHeroLeader");
const clubHeroModeEl = el("clubHeroMode");
const clubHeroCountEl = el("clubHeroCount");
const clubHeroMaxEl = el("clubHeroMax");
const clubHeroFillEl = el("clubHeroFill");
const clubHeroOnlineEl = el("clubHeroOnline");
const clubHeroRoleEl = el("clubHeroRole");
const clubHeroRolesEl = el("clubHeroRoles");
const clubEditButtonEl = el("clubEditButton");
const clubLeaveButtonEl = el("clubLeaveButton");
const clubSettingsEl = el("clubSettings");
const clubEditDescInputEl = el("clubEditDescInput");
const clubEditTagInputEl = el("clubEditTagInput");
const clubEditTagPreviewEl = el("clubEditTagPreview");
const clubHeroTagEl = el("clubHeroTag");
const clubEditCancelEl = el("clubEditCancel");
const clubEditSaveEl = el("clubEditSave");
const clubRequestsSectionEl = el("clubRequestsSection");
const clubRequestsCountEl = el("clubRequestsCount");
const clubRequestsListEl = el("clubRequestsList");
const clubMembersCountEl = el("clubMembersCount");
const clubMembersListEl = el("clubMembersList");
const profileClubEl = el("profileClub");

// 엠블럼 — 방패 바탕(색 여덟) 위의 흰 그림(여덟). 개수는 서버(3. 서버/clubs.py의 BADGE_COLORS · BADGE_ICONS)와 맞춘다 —
// 서버는 범위를 벗어난 번호를 0으로 되돌린다. 그림은 24×24 칸에 그린 한 줄짜리 path다(evenodd로 속을 판다).
const CLUB_COLORS = ["#f0466a", "#f58a2e", "#e0a92e", "#2fb673", "#18b4d6", "#4a7bf0", "#9a6bf0", "#8b98ad"];
const CLUB_ICONS = [
  // 별
  "M12 2.8l2.7 5.7 6.2.8-4.6 4.3 1.2 6.1L12 16.8 6.5 19.7l1.2-6.1L3.1 9.3l6.2-.8z",
  // 검
  "M17.5 3H21v3.5l-9.6 9.6 1.6 1.6-1.4 1.4-2-2-2.9 2.9-1.7-1.7 2.9-2.9-2-2 1.4-1.4 1.6 1.6z",
  // 왕관
  "M4 17.5l-1-9.5 5 4 4-7 4 7 5-4-1 9.5zM4.5 19h15v2h-15z",
  // 불꽃
  "M12 2.5c1 3.2 4.8 5 4.8 9.7a4.8 4.8 0 0 1-9.6 0c0-1.8.8-3.1 1.8-4.2.2 1.7 1 2.6 1.9 2.6 1-2.3-.1-5 1.1-8.1z",
  // 번개
  "M13.5 2.5L5 13.5h5.5L9.5 21.5 19 10h-5.8z",
  // 과녁
  "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zm0 3.2a5.8 5.8 0 1 1 0 11.6 5.8 5.8 0 0 1 0-11.6zM12 9.4a2.6 2.6 0 1 0 0 5.2 2.6 2.6 0 0 0 0-5.2z",
  // 초승달
  "M15.5 3.2a9 9 0 1 0 5.3 12.3 7.2 7.2 0 0 1-5.3-12.3z",
  // 보석
  "M7 4h10l4 5.5-9 11.5-9-11.5zM8.2 6L6 9h12l-2.2-3z",
];

function clubBadgeSvg(badge, color, size = 44) {
  const c = CLUB_COLORS[color] ?? CLUB_COLORS[0];
  const icon = CLUB_ICONS[badge] ?? CLUB_ICONS[0];
  return `<svg class="clBadge" width="${size}" height="${size}" viewBox="0 0 48 52" aria-hidden="true" focusable="false" style="--c: ${c}">` +
    `<path class="clBadgeBack" d="M24 1.5 44.5 8.2V26c0 12-8.3 20.3-20.5 24.8C11.8 46.3 3.5 38 3.5 26V8.2z"/>` +
    `<path class="clBadgeFace" d="M24 5 41 10.6V26c0 10-6.9 17.2-17 21.1C13.9 43.2 7 36 7 26V10.6z"/>` +
    `<path class="clBadgeShine" d="M24 5 41 10.6V19C30 17.5 18 20.5 7 27V10.6z"/>` +
    `<path class="clBadgeIcon" fill-rule="evenodd" transform="translate(12 13)" d="${icon}"/></svg>`;
}

// 공식 클럽의 파란 체크(사용자 요청 — "관리자 계정인 wkjwjn 계정 클럽에는 파란 체크 표시가 있게"). 판정은 서버가 한다
// (3. 서버/clubs.py의 _verified — 관리자 계정이 구성원으로 들어 있는 클럽). 물결 테두리 원(인증 배지) 안에 흰 체크.
const CLUB_VERIFIED_PATH = (() => {
  const bumps = 10, out = 11.2, inn = 9.6, pts = [];
  for (let i = 0; i < bumps * 2; i++) {
    const a = (i / (bumps * 2)) * Math.PI * 2 - Math.PI / 2;
    const r = i % 2 === 0 ? out : inn;
    pts.push([12 + Math.cos(a) * r, 12 + Math.sin(a) * r]);
  }
  // 바깥 점은 둥근 혹, 안쪽 점은 골 — 바깥 점을 제어점으로 삼아 골과 골을 2차 곡선으로 잇는다.
  let d = "";
  for (let i = 1; i < pts.length; i += 2) {
    const [cx, cy] = pts[i - 1];
    const [x, y] = pts[i];
    const [px, py] = pts[(i - 2 + pts.length) % pts.length];
    if (i === 1) d += `M${px.toFixed(2)} ${py.toFixed(2)}`;
    d += `Q${cx.toFixed(2)} ${cy.toFixed(2)} ${x.toFixed(2)} ${y.toFixed(2)}`;
  }
  return `${d}Z`;
})();

function clubVerifiedHtml(club, size = "") {
  if (!club?.verified) return "";
  const label = escapeHtml(t("clubVerified"));
  return `<svg class="clVerified${size ? ` ${size}` : ""}" viewBox="0 0 24 24" role="img" aria-label="${label}"><title>${label}</title>` +
    `<path class="clVerifiedBg" d="${CLUB_VERIFIED_PATH}"/>` +
    `<path class="clVerifiedTick" d="M7.4 12.3l3 3 6.2-6.6"/></svg>`;
}

let clubData = null;      // 마지막 overview
let clubListData = null;  // 마지막 목록 { clubs, query }
let clubHandlers = {};
let clubCanAfford = true; // 가진 보석으로 개설할 수 있나(syncClubGems)
let clubGemsShort = 0;    // 모자란 보석 수
let clubBusy = false;
// 탈퇴 · 내보내기 · 넘기기는 되돌릴 수 없어 두 번 눌러야 한다 — 첫 번째 누름을 4초 동안 기억한다(얼리액세스와 같다).
let clubConfirm = null;   // { act, user, until }
let clubConfirmTimer = null;
const CLUB_CONFIRM_MS = 4000;

const clubConfig = () => ({
  createCost: clubData?.config?.createCost ?? CLUB.createCostGems,
  maxMembers: clubData?.config?.maxMembers ?? CLUB.maxMembers,
  nameMin: clubData?.config?.nameMin ?? CLUB.nameMin,
  tagMin: clubData?.config?.tagMin ?? CLUB.tagMin,
  tagMax: clubData?.config?.tagMax ?? CLUB.tagMax,
});

// 태그 칸 — 쓸 수 있는 글자(한글 · 영문 · 숫자)만 남기고, 아래에 "태그/ 내 이름" 미리 보기를 띄운다. 규칙 판정은 서버가 한다
// (3. 서버/clubs.py의 _clean_tag — 비속어 · 운영진 사칭 · 다른 클럽과 겹침).
const CLUB_TAG_CHARS = /[^0-9A-Za-z가-힣ㄱ-ㅎㅏ-ㅣ]/g;
function syncClubTagPreview(input, preview) {
  const cleaned = input.value.replace(CLUB_TAG_CHARS, "");
  if (cleaned !== input.value) input.value = cleaned;
  const tag = cleaned.trim();
  const cfg = clubConfig();
  preview.classList.toggle("bad", tag.length > 0 && tag.length < cfg.tagMin);
  preview.textContent = !tag
    ? t("clubTagNone")
    : tag.length < cfg.tagMin
      ? t("clubTagTooShort", cfg.tagMin, cfg.tagMax)
      : t("clubTagPreview", formatClubName(authUsername ?? "", tag));
}
const clubTagOk = (input) => {
  const len = input.value.trim().length;
  return len === 0 || len >= clubConfig().tagMin;
};

function clubConfirming(act, user = "") {
  return Boolean(clubConfirm && clubConfirm.act === act && clubConfirm.user === user && clubConfirm.until > Date.now());
}

// 첫 번째 누름이면 기억만 하고 false, 4초 안의 두 번째 누름이면 true.
function clubArm(act, user = "") {
  if (clubConfirming(act, user)) {
    clubConfirm = null;
    clearTimeout(clubConfirmTimer);
    return true;
  }
  clubConfirm = { act, user, until: Date.now() + CLUB_CONFIRM_MS };
  clearTimeout(clubConfirmTimer);
  clubConfirmTimer = setTimeout(() => {
    clubConfirm = null;
    if (clubData) renderClub(clubData);
  }, CLUB_CONFIRM_MS + 50);
  if (clubData) renderClub(clubData);
  return false;
}

// 엠블럼 · 색 · 가입 방식 고르기 — 만들기 칸과 설정 칸이 같은 함수를 쓴다. state를 직접 바꾸고 다시 그린다.
function buildClubPickers({ iconEl, colorEl, joinEl, previewEl }, state) {
  const draw = () => {
    iconEl.innerHTML = CLUB_ICONS.map((_, i) =>
      `<button type="button" class="clIconOpt${i === state.badge ? " on" : ""}" data-badge="${i}" aria-pressed="${i === state.badge}">${clubBadgeSvg(i, state.color, 34)}</button>`).join("");
    colorEl.innerHTML = CLUB_COLORS.map((c, i) =>
      `<button type="button" class="clColorOpt${i === state.color ? " on" : ""}" data-color="${i}" style="--c: ${c}" aria-pressed="${i === state.color}"></button>`).join("");
    joinEl.innerHTML = ["open", "approval"].map((mode) =>
      `<button type="button" class="${mode === state.joinMode ? "on" : ""}" data-mode="${mode}">${escapeHtml(t(mode === "open" ? "clubJoinOpen" : "clubJoinApproval"))}</button>`).join("");
    previewEl.innerHTML = clubBadgeSvg(state.badge, state.color, 88);
  };
  for (const box of [iconEl, colorEl, joinEl]) {
    box.addEventListener("click", (e) => {
      e.stopPropagation();
      const btn = e.target.closest("button");
      if (!btn) return;
      if (btn.dataset.badge != null) state.badge = Number(btn.dataset.badge);
      if (btn.dataset.color != null) state.color = Number(btn.dataset.color);
      if (btn.dataset.mode) state.joinMode = btn.dataset.mode;
      draw();
    });
  }
  draw();
  return draw;
}

const clubDraft = { badge: 0, color: 4, joinMode: "open" };
const clubEdit = { badge: 0, color: 0, joinMode: "open" };
const drawClubDraft = buildClubPickers(
  { iconEl: el("clubIconPicker"), colorEl: el("clubColorPicker"), joinEl: el("clubJoinPicker"), previewEl: el("clubCreatePreview") },
  clubDraft,
);
const drawClubEdit = buildClubPickers(
  { iconEl: el("clubEditIconPicker"), colorEl: el("clubEditColorPicker"), joinEl: el("clubEditJoinPicker"), previewEl: el("clubEditPreview") },
  clubEdit,
);

// 입력창에서 누른 키가 게임 조작(WASD 등)으로 새지 않게 한다.
for (const input of [clubNameInputEl, clubDescInputEl, clubSearchInputEl, clubEditDescInputEl, clubTagInputEl, clubEditTagInputEl]) {
  input.addEventListener("keydown", (e) => e.stopPropagation());
}
clubNameInputEl.addEventListener("input", () => syncClubCreateButton());
clubTagInputEl.addEventListener("input", () => {
  syncClubTagPreview(clubTagInputEl, clubTagPreviewEl);
  syncClubCreateButton();
});
clubEditTagInputEl.addEventListener("input", () => {
  syncClubTagPreview(clubEditTagInputEl, clubEditTagPreviewEl);
  clubEditSaveEl.disabled = !clubTagOk(clubEditTagInputEl);
});

function syncClubCreateButton() {
  const cfg = clubConfig();
  const nameOk = clubNameInputEl.value.trim().length >= cfg.nameMin;
  clubCreateCostEl.innerHTML = gemPriceHtml(cfg.createCost);
  clubCreateButtonEl.disabled = clubBusy || !clubCanAfford || !nameOk || !clubTagOk(clubTagInputEl);
  clubCreateButtonEl.classList.toggle("poor", !clubCanAfford);
  clubCreateNoteEl.textContent = !clubCanAfford
    ? t("clubNeedGems", clubGemsShort)
    : t("clubCreateNote", cfg.maxMembers);
  clubCreateNoteEl.classList.toggle("bad", !clubCanAfford);
}

// 가진 보석 — 머리의 지갑과 "만들기" 버튼(모자라면 잠기고 몇 개 모자란지 적는다). 보석은 아주 클 수 있어(BigInt) 뺄셈을
// BigInt로 한다.
export function syncClubGems(profile) {
  if (!profile) return;
  clubGemsEl.textContent = String(profile.gems);
  const have = BigInt(profile.gems);
  const need = BigInt(clubConfig().createCost);
  clubCanAfford = have >= need;
  clubGemsShort = clubCanAfford ? 0 : Number(need - have);
  syncClubCreateButton();
}

export function setClubBadge(count) {
  clubBadgeEl.hidden = !(count > 0);
  clubBadgeEl.textContent = count > 9 ? "9+" : String(count);
}

export function setClubMessage(text, tone = "") {
  clubMessageEl.textContent = text ?? "";
  clubMessageEl.hidden = !text;
  clubMessageEl.dataset.tone = tone;
}

export function setClubBusy(busy) {
  clubBusy = busy;
  syncClubCreateButton();
}

const clubModeText = (mode) => t(mode === "open" ? "clubJoinOpen" : "clubJoinApproval");

function clubCountBar(count, max) {
  return `<span class="clCountBar"><i style="width: ${Math.min(100, (count / Math.max(1, max)) * 100).toFixed(1)}%"></i></span>`;
}

// 클럽 목록의 한 장 — 엠블럼 · 이름 · 소개 · 클럽장 · 가입 방식 · 인원 · 가입 버튼.
function clubCardHtml(club) {
  const full = club.memberCount >= club.maxMembers;
  let btn;
  if (club.requested) {
    btn = `<button type="button" class="clJoinBtn requested" data-act="cancel" data-id="${club.id}">${escapeHtml(t("clubCancelBtn"))}</button>`;
  } else if (full) {
    btn = `<button type="button" class="clJoinBtn" disabled>${escapeHtml(t("clubFullBtn"))}</button>`;
  } else {
    btn = `<button type="button" class="clJoinBtn" data-act="join" data-id="${club.id}">${escapeHtml(t(club.joinMode === "open" ? "clubJoinBtn" : "clubRequestBtn"))}</button>`;
  }
  return `<div class="clCard${full ? " full" : ""}" style="--c: ${CLUB_COLORS[club.color] ?? CLUB_COLORS[0]}">` +
    `<span class="clBadgeBox">${clubBadgeSvg(club.badge, club.color, 50)}</span>` +
    `<div class="clCardMain"><b>${club.tag ? `<em class="clTagChip">${escapeHtml(club.tag)}/</em>` : ""}<span>${escapeHtml(club.name)}</span>${clubVerifiedHtml(club)}</b>` +
      `<p>${escapeHtml(club.description || t("clubNoDesc"))}</p>` +
      `<span class="clCardMeta"><span>${escapeHtml(t("clubLeaderIs", displayName(club.leader)))}</span><i class="clMode ${club.joinMode}">${escapeHtml(clubModeText(club.joinMode))}</i></span></div>` +
    `<div class="clCardSide"><span class="clCardCount"><b>${club.memberCount}</b> / ${club.maxMembers}</span>` +
      `${clubCountBar(club.memberCount, club.maxMembers)}${btn}</div>` +
  `</div>`;
}

// 클럽 목록(또는 검색 결과). data: { clubs, query }.
export function renderClubList(data) {
  clubListData = data;
  const clubs = data?.clubs ?? [];
  const searching = Boolean(data?.query);
  clubListTitleEl.textContent = t(searching ? "clubSearchTitle" : "clubListTitle");
  clubListCountEl.textContent = clubs.length ? t("clubCount", clubs.length) : "";
  clubListEl.innerHTML = clubs.length
    ? clubs.map(clubCardHtml).join("")
    : `<p class="clEmpty">${escapeHtml(t(searching ? "clubSearchEmpty" : "clubListEmpty"))}</p>`;
}

function clubDate(seconds) {
  const d = new Date(seconds * 1000);
  return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, "0")}.${String(d.getDate()).padStart(2, "0")}`;
}

// 구성원의 랭크 칩 — 랭크전 창 · 리더보드와 같은 판정이다(사용자 요청 — "엘리트 … 클럽에도 표시되게"). 점수만으로는 엘리트를
// 알 수 없어(5000점 이상 + 상위 100위) 서버가 구성원마다 리더보드 등수(rankPosition)를 함께 준다. 등수가 없으면 점수 기준이다.
function clubRankChip(rankPoints, position) {
  const info = getDisplayRankInfo(rankPoints, position ?? null);
  return rankChipHtml(info.rank, translateRankLabel(info.rank, info.division));
}

const CLUB_CROWN_SVG = `<svg class="clCrown" viewBox="0 0 24 24" aria-hidden="true"><path d="${CLUB_ICONS[2]}"/></svg>`;

// 구성원 한 줄 — 아바타 · 이름(클럽장은 왕관) · 접속 여부와 가입일 · 랭크. 클럽장에게는 다른 구성원 줄에 넘기기 · 내보내기.
// 클럽 등급 4단계(사용자 확정 — 클럽장 · 부클럽장 · 운영진 · 멤버, 판정은 3. 서버/clubs.py의 ROLE_RANK). 숫자가 클수록 윗등급.
// 권한은 "윗등급이 아랫등급을" 하나다 — 화면도 같은 표로 어떤 버튼을 보일지 정한다(서버가 다시 판정한다).
// 개발자(관리자 계정만, 사용자 요청 — "클럽장의 한단계 위인 등급인 개발자")는 클럽장보다 위라 클럽장까지 내보낸다.
const CLUB_ROLE_RANK = { member: 0, officer: 1, vice: 2, leader: 3, developer: 4 };
const CLUB_DEV_SVG = `<svg class="clDevIcon" viewBox="0 0 24 24" aria-hidden="true"><path d="M8.5 7 3.5 12l5 5M15.5 7l5 5-5 5M13.5 4.5l-3 15"/></svg>`;
const CLUB_ROLES_DOWN = ["vice", "officer", "member"]; // 등급 바꾸기로 줄 수 있는 등급(위 → 아래)
const clubRoleRank = (role) => CLUB_ROLE_RANK[role] ?? 0;
const clubRoleChip = (role) =>
  `<span class="clRole ${role}">${role === "leader" ? CLUB_CROWN_SVG : role === "developer" ? CLUB_DEV_SVG : ""}${escapeHtml(t(`clubRole_${role}`))}</span>`;
let clubManageOpen = null; // "관리"를 펼친 구성원 — 한 번에 한 줄만

// 내가 이 구성원을 관리할 수 있나 — 부클럽장 이상이고, 상대가 나보다 아랫등급일 때.
function clubCanManage(myRole, theirRole) {
  return clubRoleRank(myRole) >= CLUB_ROLE_RANK.vice && clubRoleRank(theirRole) < clubRoleRank(myRole);
}

// 구성원 한 줄 — 아바타 · 이름 · 등급 칩 · 접속 여부와 가입일 · 랭크. 내가 관리할 수 있는 사람이면 "관리"를 눌러 아래로 펼친다:
// 등급(내 등급보다 낮은 것만) · 클럽장 넘기기(클럽장만) · 내보내기. 넘기기 · 내보내기는 두 번 눌러야 실행된다.
function clubMemberHtml(member, club) {
  const mine = member.username === authUsername;
  const user = escapeHtml(member.username);
  const manageable = !mine && clubCanManage(club.myRole, member.role);
  const open = manageable && clubManageOpen === member.username;
  let acts = "";
  if (manageable) {
    acts = `<div class="clMemberActs"><button type="button" class="clRowBtn manage${open ? " on" : ""}" data-act="manage" data-user="${user}" aria-expanded="${open}">` +
      `${escapeHtml(t("clubManage"))}<i aria-hidden="true">▾</i></button></div>`;
  }
  let panel = "";
  if (open) {
    // 클럽장 자리는 넘기기로만 옮긴다 — 개발자가 클럽장을 관리할 때는 내보내기만 보인다.
    const roles = member.role === "leader" ? [] : CLUB_ROLES_DOWN.filter((role) => clubRoleRank(role) < clubRoleRank(club.myRole));
    const transferring = clubConfirming("transfer", member.username);
    const kicking = clubConfirming("kick", member.username);
    panel = `<div class="clManage">` +
      (roles.length ? `<span class="clManageLabel">${escapeHtml(t("clubRoleLabel"))}</span>` +
      `<div class="clSeg roles">${roles.map((role) =>
        `<button type="button" class="${role}${role === member.role ? " on" : ""}" data-act="role" data-role="${role}" data-user="${user}"${role === member.role ? " disabled" : ""}>${escapeHtml(t(`clubRole_${role}`))}</button>`).join("")}</div>` : "") +
      `<span class="clManageGap"></span>` +
      (club.isLeader
        ? `<button type="button" class="clRowBtn${transferring ? " confirm" : ""}" data-act="transfer" data-user="${user}" title="${escapeHtml(t("clubTransferHint"))}">${escapeHtml(t(transferring ? "clubTransferConfirm" : "clubTransfer"))}</button>` : "") +
      `<button type="button" class="clRowBtn danger${kicking ? " confirm" : ""}" data-act="kick" data-user="${user}">${escapeHtml(t(kicking ? "clubKickConfirm" : "clubKick"))}</button>` +
    `</div>`;
  }
  return `<li class="clMember${mine ? " mine" : ""} r-${member.role}${member.online ? " online" : ""}${open ? " open" : ""}">` +
    `<button type="button" class="clMemberWho" data-act="history" data-user="${user}">${avatarHtml(member.username)}` +
      `<span class="clMemberMain"><span class="clMemberName">${nameHtml(member.username)}${clubRoleChip(member.role)}${mine ? meChipHtml() : ""}</span>` +
      `<span class="clMemberSub"><i class="clDot"></i>${escapeHtml(t(member.online ? "clubOnline" : "clubOffline"))} · ${escapeHtml(t("clubJoinedOn", clubDate(member.joinedAt)))}</span></span></button>` +
    `${clubRankChip(member.rankPoints, member.rankPosition)}${acts}${panel}</li>`;
}

function clubRequestHtml(request) {
  return `<li class="clMember request${request.online ? " online" : ""}">` +
    `<button type="button" class="clMemberWho" data-act="history" data-user="${escapeHtml(request.username)}">${avatarHtml(request.username)}` +
      `<span class="clMemberMain"><span class="clMemberName">${nameHtml(request.username)}</span>` +
      `<span class="clMemberSub"><i class="clDot"></i>${escapeHtml(t(request.online ? "clubOnline" : "clubOffline"))}</span></span></button>` +
    `${clubRankChip(request.rankPoints, request.rankPosition)}` +
    `<div class="clMemberActs"><button type="button" class="clRowBtn good" data-act="accept" data-user="${escapeHtml(request.username)}">${escapeHtml(t("clubAccept"))}</button>` +
    `<button type="button" class="clRowBtn danger" data-act="decline" data-user="${escapeHtml(request.username)}">${escapeHtml(t("clubDecline"))}</button></div></li>`;
}

function renderClubHome(club) {
  clubHomeEl.style.setProperty("--c", CLUB_COLORS[club.color] ?? CLUB_COLORS[0]);
  clubHeroBadgeEl.innerHTML = clubBadgeSvg(club.badge, club.color, 104);
  clubHeroNameEl.innerHTML = `<span>${escapeHtml(club.name)}</span>${clubVerifiedHtml(club, "big")}`;
  clubHeroDescEl.textContent = club.description || t("clubNoDesc");
  clubHeroDescEl.classList.toggle("empty", !club.description);
  clubHeroLeaderEl.innerHTML = `${CLUB_CROWN_SVG}${nameHtml(club.leader)}`;
  clubHeroTagEl.hidden = !club.tag;
  clubHeroTagEl.textContent = club.tag ? `${club.tag}/` : "";
  clubHeroTagEl.title = club.tag ? t("clubTagChipHint", club.tag) : "";
  clubHeroModeEl.textContent = clubModeText(club.joinMode);
  clubHeroModeEl.className = `clChip clMode ${club.joinMode}`;
  clubHeroCountEl.textContent = String(club.memberCount);
  clubHeroMaxEl.textContent = `/ ${club.maxMembers}`;
  clubHeroFillEl.style.width = `${Math.min(100, (club.memberCount / Math.max(1, club.maxMembers)) * 100).toFixed(1)}%`;
  clubHeroOnlineEl.textContent = t("clubOnlineCount", club.members.filter((m) => m.online).length);
  clubEditButtonEl.hidden = !(club.canEdit ?? club.isLeader);
  clubHeroRoleEl.innerHTML = `${escapeHtml(t("clubMyRole"))} ${clubRoleChip(club.myRole ?? "member")}`;
  // 개발자는 그 클럽에 있을 때만 센다(관리자 계정 하나뿐이라 없으면 칸을 비운다).
  clubHeroRolesEl.innerHTML = [...((club.roleCounts?.developer ?? 0) > 0 ? ["developer"] : []), "leader", "vice", "officer", "member"]
    .map((role) => `<span class="clRoleCount ${role}"><i></i>${escapeHtml(t(`clubRole_${role}`))} <b>${club.roleCounts?.[role] ?? 0}</b></span>`).join("");
  const leaving = clubConfirming("leave");
  clubLeaveButtonEl.textContent = t(leaving ? "clubLeaveConfirm" : "clubLeaveButton");
  clubLeaveButtonEl.classList.toggle("confirm", leaving);
  // 클럽장이 나가면 어떻게 되는지 — 버튼에 커서를 올리면 보인다.
  clubLeaveButtonEl.title = club.isLeader ? t(club.memberCount > 1 ? "clubLeaveHintLeader" : "clubLeaveHintLast") : "";
  if (!(club.canEdit ?? club.isLeader)) clubSettingsEl.hidden = true;

  // 가입 신청은 운영진 이상에게만 온다(서버가 그 사람들에게만 싣는다).
  const requests = club.requests ?? [];
  // 펼쳐 둔 "관리"의 사람이 그 사이 나갔거나 관리할 수 없게 됐으면 접는다.
  const target = club.members.find((m) => m.username === clubManageOpen);
  if (!target || !clubCanManage(club.myRole, target.role)) clubManageOpen = null;
  clubRequestsSectionEl.hidden = requests.length === 0;
  clubRequestsCountEl.textContent = String(requests.length);
  clubRequestsListEl.innerHTML = requests.map(clubRequestHtml).join("");

  clubMembersCountEl.textContent = t("clubMembersCount", club.memberCount, club.maxMembers);
  clubMembersListEl.innerHTML = club.members.map((m) => clubMemberHtml(m, club)).join("");
}

function renderClubLobby(overview) {
  const requests = overview?.requests ?? [];
  clubMyRequestsEl.hidden = requests.length === 0;
  clubMyRequestsListEl.innerHTML = requests.map((club) =>
    `<li style="--c: ${CLUB_COLORS[club.color] ?? CLUB_COLORS[0]}">${clubBadgeSvg(club.badge, club.color, 26)}<b><span>${escapeHtml(club.name)}</span>${clubVerifiedHtml(club)}</b>` +
    `<span>${club.memberCount} / ${club.maxMembers}</span>` +
    `<button type="button" data-act="cancel" data-id="${club.id}" title="${escapeHtml(t("clubCancelBtn"))}" aria-label="${escapeHtml(t("clubCancelBtn"))}">✕</button></li>`).join("");
  syncClubCreateButton();
}

// overview: 서버 GET /api/club 응답({ config, club, requests, pending }).
export function renderClub(overview) {
  clubData = overview;
  // 클럽 태그(src/clubTag.js) — 내 클럽의 태그는 여기서 바로 안다. 들고 나거나 클럽장이 태그를 바꾸면 내 이름 · 구성원 이름이
  // 그 자리에서 바뀐다(묻지 않고).
  if (authUsername) rememberClubTag(authUsername, overview?.club?.tag ?? "");
  for (const m of overview?.club?.members ?? []) rememberClubTag(m.username, overview.club.tag ?? "");
  if (!profileScreenEl.hidden) renderProfileClub();
  const club = overview?.club ?? null;
  const cfg = clubConfig();
  setClubBadge(overview?.pending ?? 0);
  clubLobbyEl.hidden = Boolean(club);
  clubHomeEl.hidden = !club;
  clubSubEl.textContent = club ? t("clubSubMember") : t("clubSubNone", cfg.createCost, cfg.maxMembers);
  if (club) renderClubHome(club);
  else renderClubLobby(overview);
}

// 만들기 칸을 처음 상태로(만든 뒤 · 로그아웃 때).
export function resetClubForm() {
  clubNameInputEl.value = "";
  clubDescInputEl.value = "";
  clubTagInputEl.value = "";
  syncClubTagPreview(clubTagInputEl, clubTagPreviewEl);
  clubSearchInputEl.value = "";
  clubSettingsEl.hidden = true;
  syncClubCreateButton();
}

clubCreateButtonEl.addEventListener("click", (e) => {
  e.stopPropagation();
  if (clubCreateButtonEl.disabled) return;
  clubHandlers.create?.({
    name: clubNameInputEl.value.trim(),
    description: clubDescInputEl.value.trim(),
    tag: clubTagInputEl.value.trim(),
    badge: clubDraft.badge,
    color: clubDraft.color,
    joinMode: clubDraft.joinMode,
  });
});

// 목록 · 보낸 신청의 버튼(가입 · 신청 · 신청 취소).
for (const box of [clubListEl, clubMyRequestsListEl]) {
  box.addEventListener("click", (e) => {
    e.stopPropagation();
    const btn = e.target.closest("[data-act]");
    if (!btn || btn.disabled) return;
    clubHandlers[btn.dataset.act]?.(Number(btn.dataset.id));
  });
}

// 구성원 · 가입 신청 줄의 버튼 — 넘기기 · 내보내기는 두 번 눌러야 실행된다. 이름을 누르면 그 사람의 전적.
for (const box of [clubMembersListEl, clubRequestsListEl]) {
  box.addEventListener("click", (e) => {
    e.stopPropagation();
    const btn = e.target.closest("[data-act]");
    if (!btn || btn.disabled) return;
    const { act, user } = btn.dataset;
    if (act === "manage") {
      clubManageOpen = clubManageOpen === user ? null : user;
      if (clubData) renderClub(clubData);
      return;
    }
    if (act === "role") {
      clubHandlers.role?.(user, btn.dataset.role);
      return;
    }
    if ((act === "kick" || act === "transfer") && !clubArm(act, user)) return;
    clubHandlers[act]?.(user);
  });
}

clubLeaveButtonEl.addEventListener("click", (e) => {
  e.stopPropagation();
  if (!clubArm("leave")) return;
  clubHandlers.leave?.();
});

// 클럽 설정(클럽장) — 열 때 지금 값을 채운다.
clubEditButtonEl.addEventListener("click", (e) => {
  e.stopPropagation();
  const club = clubData?.club;
  if (!club) return;
  if (!clubSettingsEl.hidden) {
    clubSettingsEl.hidden = true;
    return;
  }
  clubEdit.badge = club.badge;
  clubEdit.color = club.color;
  clubEdit.joinMode = club.joinMode;
  clubEditDescInputEl.value = club.description;
  clubEditTagInputEl.value = club.tag ?? "";
  syncClubTagPreview(clubEditTagInputEl, clubEditTagPreviewEl);
  clubEditSaveEl.disabled = false;
  drawClubEdit();
  clubSettingsEl.hidden = false;
});
clubEditCancelEl.addEventListener("click", (e) => {
  e.stopPropagation();
  clubSettingsEl.hidden = true;
});
clubEditSaveEl.addEventListener("click", (e) => {
  e.stopPropagation();
  clubHandlers.saveSettings?.({
    description: clubEditDescInputEl.value.trim(),
    tag: clubEditTagInputEl.value.trim(),
    badge: clubEdit.badge,
    color: clubEdit.color,
    joinMode: clubEdit.joinMode,
  });
});

// 프로필 · 전적에 띄우는 클럽 한 줄(사용자 요청 — "프로필에서 무슨 클럽 안에 있는지 볼 수 있고") — 엠블럼 · 클럽 이름 · 그 사람의
// 등급 · 인원. club: 서버의 clubs.club_of 모양({name, badge, color, role, memberCount, maxMembers}) 또는 null.
export function clubSummaryHtml(club, { size = 40, empty = "" } = {}) {
  if (!club) return empty;
  return `<span class="clSummary" style="--c: ${CLUB_COLORS[club.color] ?? CLUB_COLORS[0]}">` +
    `<span class="clBadgeBox">${clubBadgeSvg(club.badge, club.color, size)}</span>` +
    `<span class="clSummaryText"><b><span>${escapeHtml(club.name)}</span>${clubVerifiedHtml(club)}</b>` +
    `<span class="clSummaryMeta">${clubRoleChip(club.role)}<i>${club.memberCount} / ${club.maxMembers}</i></span></span></span>`;
}

// 프로필 화면의 클럽 칸 — 마지막으로 받은 내 클럽(clubData)으로 그린다. 클럽이 없으면 "클럽 찾기"로 클럽 창을 연다.
let profileClubHandler = null;
export function onProfileClubClick(callback) {
  profileClubHandler = callback;
}
function renderProfileClub() {
  const club = clubData?.club;
  const summary = club ? {
    name: club.name, badge: club.badge, color: club.color, role: club.myRole ?? "member", verified: club.verified,
    memberCount: club.memberCount, maxMembers: club.maxMembers,
  } : null;
  profileClubEl.innerHTML =
    `<span class="profileStatLabel">${escapeHtml(t("profileClubLabel"))}</span>` +
    (summary
      ? clubSummaryHtml(summary, { size: 46 })
      : `<span class="clSummaryNone">${escapeHtml(t("profileClubNone"))}</span>`) +
    `<span class="profileClubGo">${escapeHtml(t(summary ? "profileClubOpen" : "profileClubFind"))} ›</span>`;
  profileClubEl.classList.toggle("none", !summary);
  profileClubEl.style.setProperty("--c", summary ? CLUB_COLORS[summary.color] ?? CLUB_COLORS[0] : "#8c9bff");
}
profileClubEl.addEventListener("click", (e) => {
  e.stopPropagation();
  profileClubHandler?.();
});

export function closeClubSettings() {
  clubSettingsEl.hidden = true;
}

export function onClubButtonClick(callback) {
  clubButtonEl.addEventListener("click", (e) => {
    e.stopPropagation();
    callback();
  });
}

export function onClubClose(callback) {
  clubCloseButtonEl.addEventListener("click", (e) => {
    e.stopPropagation();
    callback();
  });
  // 창 바깥(어두운 배경)을 눌러도 닫힌다.
  clubScreenEl.addEventListener("click", (e) => {
    if (e.target === clubScreenEl) callback();
  });
}

// 검색 — 버튼을 누르거나 Enter. 빈 칸으로 검색하면 전체 목록으로 돌아간다.
export function onClubSearch(callback) {
  clubSearchFormEl.addEventListener("submit", (e) => {
    e.preventDefault();
    e.stopPropagation();
    callback(clubSearchInputEl.value.trim());
  });
}

// { create(form), join(id), cancel(id), leave(), kick(user), role(user, role), transfer(user), accept(user), decline(user),
//   saveSettings(form), history(user) }
export function setClubHandlers(handlers) {
  clubHandlers = handlers;
}

export function showClub() {
  clubScreenEl.hidden = false;
  // 언어를 바꾼 뒤 처음 열면 고르기 칸의 글자("누구나 가입" 등)가 옛 언어로 남아 있다 — 열 때 다시 그린다.
  drawClubDraft();
}

export function hideClub() {
  clubScreenEl.hidden = true;
  clubConfirm = null;
  clubManageOpen = null;
  clearTimeout(clubConfirmTimer);
  setClubMessage("");
}

export function isClubOpen() {
  return !clubScreenEl.hidden;
}

// ── 옷장(사용자 요청 — 얼굴 · 위옷 · 바지 꾸미기, 0. 설계/15. 꾸미기.md) ─────────────────────────────────────
// 왼쪽은 받침대 위에서 도는 내 모습(outfitPreview.js — 매치에서 상대가 보는 바로 그 모델), 오른쪽은 부위 탭과 아이템 칸.
// 칸에 커서를 올리면 안 가진 것도 미리 입어 볼 수 있고, 가진 것을 누르면 입는다(입은 것을 또 누르면 벗는다).
const wardrobeButtonEl = el("wardrobeButton");
const wardrobeScreenEl = el("wardrobeScreen");
const wardrobeGridEl = el("wardrobeGrid");
const wardrobeStatusEl = el("wardrobeStatus");
const wardrobeWearingEl = el("wardrobeWearing");
const wardrobeTabs = [...document.querySelectorAll(".wrTab")];
let wardrobeSlot = COSMETIC_SLOTS[0];
let wardrobePreview = null;
let wardrobePreviewFactory = null;
let wardrobeHandlers = null;
let lastWardrobeProfile = null;
const RARITY_ORDER = ["rare", "superRare", "heroic", "divine", "legendary", "ultimate"];

// WebGL 미리보기는 옷장을 처음 열 때 만든다 — 열지 않는 사람에게 WebGL 문맥을 하나 더 쓰지 않게.
export function attachWardrobePreview(factory) {
  wardrobePreviewFactory = factory;
}
// { toggle(id), openDraw() }
export function setWardrobeHandlers(handlers) {
  wardrobeHandlers = handlers;
}
export function onWardrobeButtonClick(callback) { clickHandler(wardrobeButtonEl, callback); }

export function showWardrobe(profile, gun) {
  wardrobeScreenEl.hidden = false;
  if (!wardrobePreview && wardrobePreviewFactory) {
    try {
      wardrobePreview = wardrobePreviewFactory(el("wardrobeCanvas"));
    } catch {
      wardrobePreview = null; // WebGL 문맥을 더 못 만들면 그림 없이 목록만
    }
  }
  wardrobePreview?.setGun(gun?.weaponId, gun?.skinId);
  wardrobePreview?.setFocus(null);
  wardrobePreview?.start();
  setWardrobeStatus("");
  syncWardrobeUI(profile);
  ensureOutfitThumbs(COSMETICS.map((c) => c.id), () => { if (lastWardrobeProfile) renderWardrobeGrid(lastWardrobeProfile); });
}
export function hideWardrobe() {
  wardrobeScreenEl.hidden = true;
  wardrobePreview?.stop();
}
export function isWardrobeOpen() {
  return !wardrobeScreenEl.hidden;
}
export function setWardrobeStatus(text, tone = "") {
  wardrobeStatusEl.textContent = text ?? "";
  wardrobeStatusEl.dataset.tone = tone;
}

export function syncWardrobeUI(profile) {
  if (!profile) return;
  lastWardrobeProfile = profile;
  for (const tab of wardrobeTabs) {
    const slot = tab.dataset.slot;
    const items = COSMETICS.filter((c) => c.slot === slot);
    tab.classList.toggle("active", slot === wardrobeSlot);
    tab.setAttribute("aria-selected", String(slot === wardrobeSlot));
    tab.querySelector(".wrTabCount").textContent = `${items.filter((c) => profile.isCosmeticOwned(c.id)).length} / ${items.length}`;
  }
  const outfit = profile.outfit;
  wardrobeWearingEl.innerHTML = COSMETIC_SLOTS.map((slot) => {
    const id = outfit[slot];
    const def = id && COSMETICS.find((c) => c.id === id);
    return `<span class="wrWear"${def ? ` data-rarity="${def.rarity}"` : ""}><em>${escapeHtml(translateCosmeticSlot(slot))}</em>` +
      `<b>${escapeHtml(def ? translateCosmeticName(def.id) : t("wardrobeNone"))}</b></span>`;
  }).join("");
  wardrobePreview?.setOutfit(outfit);
  renderWardrobeGrid(profile);
}

function renderWardrobeGrid(profile) {
  const outfit = profile.outfit;
  const items = COSMETICS.filter((c) => c.slot === wardrobeSlot)
    .sort((a, b) => RARITY_ORDER.indexOf(b.rarity) - RARITY_ORDER.indexOf(a.rarity));
  wardrobeGridEl.innerHTML = items.map((c) => {
    const owned = profile.isCosmeticOwned(c.id);
    const on = outfit[c.slot] === c.id;
    const state = on ? t("wardrobeWearingNow") : owned ? t("wardrobeWear") : t("wardrobeLocked");
    return `<button type="button" class="wrItem${owned ? " owned" : " locked"}${on ? " on" : ""}" data-id="${c.id}" data-rarity="${c.rarity}">` +
      `<i class="wrThumb"${drawThumbStyle(c.id)}></i>` +
      `<span class="wrRarity">${escapeHtml(translateRarity(c.rarity))}</span>` +
      `<b class="wrName">${escapeHtml(translateCosmeticName(c.id))}</b>` +
      itemExistHtml(c.id, c.rarity, "wrExist") +
      `<span class="wrState">${escapeHtml(state)}</span></button>`;
  }).join("");
}

for (const tab of wardrobeTabs) {
  tab.addEventListener("click", (e) => {
    e.stopPropagation();
    wardrobeSlot = tab.dataset.slot;
    wardrobePreview?.setFocus(wardrobeSlot);
    if (lastWardrobeProfile) syncWardrobeUI(lastWardrobeProfile);
  });
}
// 미리 입어 보기 — 커서를 올린 칸을 그 부위에 입혀 보고, 칸 밖으로 나가면 입고 있던 것으로 돌아간다.
wardrobeGridEl.addEventListener("pointerover", (e) => {
  const item = e.target.closest(".wrItem");
  if (!item || !lastWardrobeProfile) return;
  const def = COSMETICS.find((c) => c.id === item.dataset.id);
  if (!def) return;
  wardrobePreview?.setFocus(def.slot);
  wardrobePreview?.setOutfit({ ...lastWardrobeProfile.outfit, [def.slot]: def.id });
});
wardrobeGridEl.addEventListener("pointerleave", () => {
  if (lastWardrobeProfile) wardrobePreview?.setOutfit(lastWardrobeProfile.outfit);
});
wardrobeGridEl.addEventListener("click", (e) => {
  e.stopPropagation();
  const item = e.target.closest(".wrItem");
  if (!item) return;
  if (item.classList.contains("locked")) {
    setWardrobeStatus(t("wardrobeGetHint"), "");
    return;
  }
  wardrobeHandlers?.toggle(item.dataset.id);
});
el("wardrobeDrawLink").addEventListener("click", (e) => {
  e.stopPropagation();
  wardrobeHandlers?.openDraw();
});
export function onWardrobeClose(callback) {
  el("wardrobeCloseButton").addEventListener("click", (e) => { e.stopPropagation(); callback(); });
  wardrobeScreenEl.addEventListener("click", (e) => {
    if (e.target === wardrobeScreenEl) callback();
  });
  document.addEventListener("keydown", (e) => {
    if (e.code === "Escape" && !wardrobeScreenEl.hidden) callback();
  });
}

// 결과창의 패스 줄 — 이번 판 토큰(승리 3 · 패배 1, 도중 이탈은 0) + 이 판에 끝낸 패스 퀘스트 + 레벨 바.
function renderEndPass(pass, forfeited) {
  if (!pass) {
    endPassEl.hidden = true;
    return;
  }
  const questTokens = pass.quests.reduce((sum, q) => sum + q.tokens, 0);
  const total = pass.matchTokens + questTokens;
  const pct = pass.maxed ? 100 : (pass.intoLevel / pass.tokensPerLevel) * 100;
  const matchText = forfeited ? t("endPassForfeit") : pass.matchTokens > 0 ? t("endPassMatch", pass.matchTokens) : "";
  const quests = pass.quests.map((q) =>
    `<span class="epQuest g-${q.grade}"><b>${escapeHtml(t(PASS_GRADE_KEYS[q.grade]))}</b><span>${escapeHtml(t(`passQuest_${q.id}`))}</span><em>+${q.tokens}</em></span>`,
  ).join("");
  endPassEl.innerHTML =
    `<div class="epHead">` +
      `<span class="epEyebrow">PASS</span>` +
      `<span class="epGain${total > 0 ? "" : " zero"}">${symbolShapeHtml("passTokenSym", "epTok")}+${total}</span>` +
      (matchText ? `<span class="epMatch">${escapeHtml(matchText)}</span>` : "") +
    `</div>` +
    `<div class="epBar"><span class="epLv">Lv.${pass.level}</span><div class="epTrack"><i style="--w:${pct}%"></i></div>` +
      `<span class="epTokText">${pass.maxed ? escapeHtml(t("passMaxed")) : `${pass.intoLevel} / ${pass.tokensPerLevel}`}</span></div>` +
    (pass.level > pass.levelBefore ? `<p class="epLevelUp">${escapeHtml(t("endPassLevelUp", pass.levelBefore, pass.level))}</p>` : "") +
    (quests ? `<div class="epQuests">${quests}</div>` : "");
  endPassEl.hidden = false;
}

// ── 휴면 방지 랭크 매치 바(사용자 요청 — "다이아 이상부터 아래에 휴먼 방지 랭크 매치라는
// 바가 생기고") ────────────────────────────────────────────────────────────────────
// 랭크전 화면을 열 때(main.js의 onRankButtonClick)와 매치가 끝날 때 부른다. 다이아 미만
// 이면 블록을 통째로 숨긴다. 규칙은 0. 설계/9. 휴면 방지.md.
//
// 남은 시간은 1초마다 다시 그린다 — 랭크전 화면이 떠 있는 동안만 타이머를 돌리고
// (showRank/hideRank), 닫으면 멈춘다.
let dormancyTimerId = null;

// 기한까지 남은 시간은 최대 7일이라 HH:MM:SS(formatCountdown)로는 "167:59:59"처럼
// 읽히지 않는다 — 하루 이상이면 "6일 19시간", 하루 안쪽이면 "5시간 12분"으로 적는다.
function formatDeadlineLeft(ms) {
  const totalMin = Math.max(0, Math.floor(ms / 60000));
  const days = Math.floor(totalMin / (60 * 24));
  const hours = Math.floor((totalMin % (60 * 24)) / 60);
  const minutes = totalMin % 60;
  return days > 0 ? t("dormancyTimeDays", days, hours) : t("dormancyTimeHours", hours, minutes);
}

export function syncDormancyUI(profile) {
  const d = profile.dormancy;
  dormancyBlockEl.hidden = !d.applies;
  if (!d.applies) return;
  dormancyCountEl.textContent = `${d.matches} / ${d.required}`;
  dormancyBarFillEl.style.width = `${d.ratio * 100}%`;
  dormancyBlockEl.classList.toggle("done", d.done && !d.penalized);
  dormancyBlockEl.classList.toggle("penalized", d.penalized);
  dormancyDeadlineEl.textContent = d.done
    ? t("dormancyDoneText", formatDeadlineLeft(d.msLeft))
    : t("dormancyRemainText", d.remaining, formatDeadlineLeft(d.msLeft));
  dormancyPenaltyEl.hidden = !d.penalized;
  if (d.penalized) {
    dormancyPenaltyEl.textContent = t("dormancyPenaltyText", d.penaltyLost, d.recoveryMatches, d.recoveryNeeded);
  }
}

// 랭크전 화면이 떠 있는 동안 남은 시간을 1초마다 갱신한다.
export function startDormancyTimer(profile) {
  stopDormancyTimer();
  dormancyTimerId = setInterval(() => syncDormancyUI(profile), 1000);
}

export function stopDormancyTimer() {
  if (dormancyTimerId !== null) {
    clearInterval(dormancyTimerId);
    dormancyTimerId = null;
  }
}

// "1v1 대전 찾기"를 누르면 곧바로 대전 맵으로 순간이동해 포인터가 잠긴 채로 기다린다
// (main.js의 enterPvpWaitingRoom) — 이 화면은 그 대기 중 Esc를 눌러 잠금이 풀렸을 때만
// 잠깐 뜬다. 대기열에서 나갈 방법은 주지 않는다(사용자 확정) — 매칭은 백그라운드에서
// 계속되고, 클릭하면(새 사용자 제스처) 다시 잠그고 대기를 이어간다.
export function showMatchmakingWaiting(onResume) {
  matchmakingTitleEl.textContent = t("matchmakingSearching");
  // 기다린 시간을 여기에도 적는다 — HUD 표시는 이 오버레이에 덮여 안 보이기 때문이다.
  matchmakingSubEl.textContent = `${t("matchmakingWaited", formatWaited(matchWaitSeconds()))} · ${t("matchmakingClickToWait")}`;
  matchmakingScreenEl.hidden = false;
  matchmakingScreenEl.classList.add("clickToEnter");
  matchmakingScreenEl.onclick = () => {
    matchmakingScreenEl.onclick = null;
    matchmakingScreenEl.classList.remove("clickToEnter");
    onResume();
  };
}

export function hideMatchmaking() {
  matchmakingScreenEl.hidden = true;
  matchmakingScreenEl.onclick = null; // 남아 있으면 다음에 뜰 때 잘못된 시점에 입장될 수 있다
  matchmakingScreenEl.classList.remove("clickToEnter");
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
// 카드 — 위에 보석 그림(--thumb), 아래에 이름과 가격. 가격은 서버 설정을 받은 뒤에야 안다.
let chargeGemPrice = null;
function renderChargeCards() {
  for (const btn of chargePackageButtons) {
    const gems = Number(btn.dataset.gems);
    const price = chargeGemPrice == null ? "" : t("chargePrice", (gems * chargeGemPrice).toLocaleString("ko-KR"));
    btn.innerHTML = `<span class="chargeName">${t("chargePackageName", gems)}</span><span class="chargePrice">${price}</span>`;
  }
  renderChargePreviewLabels();
}

export function setChargePackagePrices(gemPriceKrw) {
  chargeGemPrice = gemPriceKrw;
  renderChargeCards();
}

// ── 보석 3D 미리보기 ─────────────────────────────────────────────────────────
// 카드에 커서를 올리면 오른쪽 그림이 그 패키지로 바뀐다(src/gemPreview.js). 카드를 누르는 동작은 예전 그대로
// 결제로 넘어간다. 처음엔 가장 인기 있는 100개를 보여 준다.
let chargePreview = null;
let chargeThumbnails = null;
let chargeCoinThumbnails = null;
let chargeCoinPile = (coins) => coins;
let chargeThumbsDone = false;
let chargePreviewGems = 100;
const chargePreviewNameEl = el("chargePreviewName");
const chargePreviewPriceEl = el("chargePreviewPrice");

export function attachChargePreview(preview, renderThumbnails, renderCoinThumbnails, coinPile) {
  chargePreview = preview;
  chargeThumbnails = renderThumbnails;
  chargeCoinThumbnails = renderCoinThumbnails;
  chargeCoinPile = coinPile;
}

function renderChargePreviewLabels() {
  chargePreviewNameEl.textContent = t("chargePackageName", chargePreviewGems);
  chargePreviewPriceEl.textContent = chargeGemPrice == null ? "" : t("chargePrice", (chargePreviewGems * chargeGemPrice).toLocaleString("ko-KR"));
}

function setChargePreviewGems(gems) {
  chargePreviewGems = gems;
  markPreviewing(chargePackageButtons, (b) => Number(b.dataset.gems) === gems);
  markPreviewing(coinPackageButtons, () => false);
  markPreviewing(drawPackageButtons, () => false);
  showChargeDrawArt(null);
  chargePreview?.setPackage(gems);
  renderChargePreviewLabels();
}

for (const btn of chargePackageButtons) {
  btn.addEventListener("mouseenter", () => setChargePreviewGems(Number(btn.dataset.gems)));
  btn.addEventListener("focus", () => setChargePreviewGems(Number(btn.dataset.gems)));
}

export function onChargePackageSelect(callback) {
  for (const btn of chargePackageButtons) {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      callback(Number(btn.dataset.gems));
    });
  }
}

// 코인 패키지(사용자 확정 — 1코인 = 1000원, 원래 500원이었다). 같은 충전 화면 안, 보석 패키지 바로 아래
// 두 번째 묶음이라 화면 요소(위젯 자리·결제 버튼·닫기)는 그대로 공유하고 패키지 목록과
// 가격 표시만 따로 둔다 — main.js가 kind로 어느 주문인지 구분해 서버에 보낸다.
let chargeCoinPrice = null;
function renderChargeCoinCards() {
  for (const btn of coinPackageButtons) {
    const coins = Number(btn.dataset.coins);
    const price = chargeCoinPrice == null ? "" : t("chargePrice", (coins * chargeCoinPrice).toLocaleString("ko-KR"));
    btn.innerHTML = `<span class="chargeName">${t("chargeCoinName", coins)}</span><span class="chargePrice coin">${price}</span>`;
  }
}

export function setChargeCoinPackagePrices(coinPriceKrw) {
  chargeCoinPrice = coinPriceKrw;
  renderChargeCoinCards();
}

// 코인 카드에 커서를 올리면 같은 미리보기 칸이 코인 더미로 바뀐다.
function setChargePreviewCoins(coins) {
  markPreviewing(chargePackageButtons, () => false);
  markPreviewing(coinPackageButtons, (b) => Number(b.dataset.coins) === coins);
  markPreviewing(drawPackageButtons, () => false);
  showChargeDrawArt(null);
  chargePreview?.setCoins(chargeCoinPile(coins));
  chargePreviewNameEl.textContent = t("chargeCoinName", coins);
  chargePreviewPriceEl.textContent = chargeCoinPrice == null ? "" : t("chargePrice", (coins * chargeCoinPrice).toLocaleString("ko-KR"));
}

for (const btn of coinPackageButtons) {
  btn.addEventListener("mouseenter", () => setChargePreviewCoins(Number(btn.dataset.coins)));
  btn.addEventListener("focus", () => setChargePreviewCoins(Number(btn.dataset.coins)));
}

export function onChargeCoinPackageSelect(callback) {
  for (const btn of coinPackageButtons) {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      callback(Number(btn.dataset.coins));
    });
  }
}

// 스킨 뽑기 묶음(사용자 요청 — "충전에서 살 수 있게, 1개당 5000원으로", 0. 설계/14. 스킨 뽑기.md). 코인 묶음과 같이 화면
// 요소(위젯 자리 · 결제 버튼 · 닫기)를 함께 쓰고 카드와 가격만 따로 둔다. 미리보기 칸에는 3D 대신 달빛 뽑기 카드 그림이 뜬다.
// 5개 이상은 1개 값이 내려간다(사용자 요청 — "많이 샀을때 가격 인하"). 깎인 값은 덤으로 보여 준다(사용자 요청 — "그냥 +1, +2,
// +4 이렇게 뜨게") — 5개 20,000원은 "4개 +1", 10개 40,000원은 "8개 +2", 20개 80,000원은 "16개 +4"(1개 5,000원으로 치면 그만큼).
let chargeDrawPrices = null; // { priceWon, bulkPriceWon, bulkMin } — 서버의 충전 설정
const chargeDrawArtEl = el("chargeDrawArt");
// n개 묶음을 "값을 내는 개수 + 덤"으로 나눈다. 값이 1개 값으로 딱 나눠떨어지지 않으면 덤 없이 n개로 보인다.
function drawBonusSplit(n, prices) {
  const paid = prices ? drawPriceWon(n, prices) / prices.priceWon : n;
  return Number.isInteger(paid) && paid < n ? { base: paid, bonus: n - paid } : { base: n, bonus: 0 };
}
function drawPackNameHtml(n) {
  const { base, bonus } = drawBonusSplit(n, chargeDrawPrices);
  return escapeHtml(t("chargeDrawName", base)) + (bonus > 0 ? ` <b class="chargeDrawBonus">+${bonus}</b>` : "");
}
function drawPackPrice(n) {
  return chargeDrawPrices ? t("chargePrice", drawPriceWon(n, chargeDrawPrices).toLocaleString("ko-KR")) : "";
}
function renderChargeDrawCards() {
  for (const btn of drawPackageButtons) {
    const n = Number(btn.dataset.draws);
    btn.innerHTML = symbolShapeHtml("drawSym", "chargeDrawIcon") +
      `<span class="chargeName">${drawPackNameHtml(n)}</span><span class="chargePrice draw">${drawPackPrice(n)}</span>`;
  }
}
export function setChargeDrawPackagePrices(prices) {
  chargeDrawPrices = prices;
  renderChargeDrawCards();
}
function showChargeDrawArt(n) {
  chargeDrawArtEl.hidden = n == null;
  if (n == null) return;
  const { base, bonus } = drawBonusSplit(n, chargeDrawPrices);
  el("chargeDrawArtCount").innerHTML = `×${base}` + (bonus > 0 ? ` <b class="chargeDrawBonus">+${bonus}</b>` : "");
}
function setChargePreviewDraws(n) {
  markPreviewing(chargePackageButtons, () => false);
  markPreviewing(coinPackageButtons, () => false);
  markPreviewing(drawPackageButtons, (b) => Number(b.dataset.draws) === n);
  showChargeDrawArt(n);
  chargePreviewNameEl.innerHTML = drawPackNameHtml(n);
  chargePreviewPriceEl.textContent = drawPackPrice(n);
}
for (const btn of drawPackageButtons) {
  btn.addEventListener("mouseenter", () => setChargePreviewDraws(Number(btn.dataset.draws)));
  btn.addEventListener("focus", () => setChargePreviewDraws(Number(btn.dataset.draws)));
}
export function onChargeDrawPackageSelect(callback) {
  for (const btn of drawPackageButtons) {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      callback(Number(btn.dataset.draws));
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

// 결제 준비 중엔 패키지 버튼(보석·코인 둘 다)과 "결제하기"를 잠가서 중복 요청을 막는다.
export function setChargeBusy(busy) {
  for (const btn of chargePackageButtons) btn.disabled = busy;
  for (const btn of coinPackageButtons) btn.disabled = busy;
  for (const btn of drawPackageButtons) btn.disabled = busy;
  chargePayButtonEl.disabled = busy;
}

export function showChargeScreen() {
  chargeScreenEl.hidden = false;
  chargeBodyEl.hidden = false;
  chargePackagesEl.hidden = false;
  coinPackagesEl.hidden = false;
  drawPackagesEl.hidden = false;
  chargeWidgetAreaEl.hidden = true;
  setChargeStatus("");
  renderChargeCards();
  renderChargeCoinCards();
  renderChargeDrawCards();
  setChargePreviewGems(chargePreviewGems);
  chargePreview?.start(); // 캔버스 크기는 보이고 나서야 잰다 — hidden을 푼 다음에 돌린다
  if (chargeThumbnails && !chargeThumbsDone) {
    chargeThumbsDone = true;
    setTimeout(() => { // 창을 먼저 띄우고 찍는다(무기 상점 카드와 같은 이유)
      try {
        const shots = chargeThumbnails(chargePackageButtons.map((b) => Number(b.dataset.gems)));
        for (const btn of chargePackageButtons) {
          const url = shots.get(Number(btn.dataset.gems));
          if (url) btn.style.setProperty("--thumb", `url("${url}")`);
          btn.classList.toggle("hasThumb", Boolean(url));
        }
        const coins = chargeCoinThumbnails(coinPackageButtons.map((b) => chargeCoinPile(Number(b.dataset.coins))));
        for (const btn of coinPackageButtons) {
          const url = coins.get(chargeCoinPile(Number(btn.dataset.coins)));
          if (url) btn.style.setProperty("--thumb", `url("${url}")`);
          btn.classList.toggle("hasThumb", Boolean(url));
        }
      } catch {
        // 그림이 실패해도 카드는 이름·가격만으로 동작한다.
      }
    }, 40);
  }
}

export function hideChargeScreen() {
  chargeScreenEl.hidden = true;
  chargePreview?.stop();
}

// 패키지를 고르고 나면 목록을 숨기고 결제 위젯 자리(+ "결제하기" 버튼)를 보여준다.
export function showChargeWidgetArea() {
  chargeBodyEl.hidden = true;
  chargePackagesEl.hidden = true;
  coinPackagesEl.hidden = true;
  drawPackagesEl.hidden = true;
  chargeWidgetAreaEl.hidden = false;
  chargePreview?.stop();
}

// ── 현금 결제 창 — 현금 전용 무기 · 스킨 뽑기 · 판매 상품 · 패스가 함께 쓴다 ──────────
// 보석 충전과 달리 고를 패키지가 없다 — 살 것 하나, 가격 하나뿐이라 누른 그 자리에서 바로 결제 위젯으로 넘어간다.
// 예전엔 출시 전 무기를 돈 내고 먼저 받는 얼리액세스 창이었는데, 사용자 요청으로 얼리액세스가 없어지며 이름을 바꿨다.
export function showCashPayScreen(name, titleKey = "cashPurchaseTitle") {
  cashPayScreenEl.hidden = false;
  cashPayTitleEl.textContent = t(titleKey, name);
  cashPayWidgetAreaEl.hidden = true;
  setCashPayStatus("");
}

export function hideCashPayScreen() {
  cashPayScreenEl.hidden = true;
}

export function showCashPayWidgetArea() {
  cashPayWidgetAreaEl.hidden = false;
}

export function setCashPayStatus(text) {
  cashPayStatusEl.textContent = text ?? "";
}

export function setCashPayBusy(busy) {
  cashPayButtonEl.disabled = busy;
}

export function onCashPayClick(callback) {
  cashPayButtonEl.addEventListener("click", (e) => {
    e.stopPropagation();
    callback();
  });
}

export function onCashPayClose(callback) {
  cashPayCloseButtonEl.addEventListener("click", (e) => {
    e.stopPropagation();
    callback();
  });
}

// 메뉴 화면과 HUD 우측 하단, 그리고 탭 제목에 현재 버전을 찍습니다.
// 버그 제보를 받을 때 "어느 버전에서 났는지"를 바로 알 수 있게 하기 위한 표시입니다.
export function renderVersion() {
  el("menuVersion").textContent = VERSION_LABEL;
  el("versionBadgeText").textContent = VERSION_LABEL;
  el("settingsVersion").textContent = VERSION_LABEL;
  document.title = t("documentTitle", VERSION_LABEL);
}
window.addEventListener("duels:languagechange", renderVersion);

// ── 관리자 페이지 연동(서버 일시정지·전체 공지, 사용자 요청) ────────────────────────
// 일반 계정이 해제를 감지하면 location.reload()로 페이지를 통째로 새로고침해 깨끗한
// 상태로 되돌린다(versionCheck.js의 새 버전 감지와 같은 방식) — 그 경로는 hidePauseOverlay를
// 안 쓴다. 관리자 계정(wkjwjn)은 일시정지 중에도 예외로 계속 쓸 수 있어서(사용자 요청 —
// "관리자 계정인 wkjwjn만 서버 일시정지를 해도 할수 있게") 새로고침 없이 이 화면만
// 바로 걷어내야 해서 hidePauseOverlay가 따로 있다(src/main.js의 pollServerStatus).
export function showPauseOverlay(message) {
  pauseMessageEl.textContent = message || t("pauseDefaultMessage");
  pauseOverlayEl.hidden = false;
}

export function hidePauseOverlay() {
  pauseOverlayEl.hidden = true;
}

// ── 점검 예고(4. 배포/README.md "코드 갱신") ───────────────────────────────────────────────────────
// 관리자가 배포 전에 걸면 /api/server-status에 실려 온다(src/main.js의 pollServerStatus). 화면 맨 위에 띠를 띄우고 1초마다 남은
// 시간을 줄인다. 서버는 끝나는 시각이 아니라 남은 시간(leftMs)을 준다 — 내 컴퓨터 시계가 어긋나 있어도 맞게 셀 수 있다.
const maintenanceBarEl = el("maintenanceBar");
const maintenanceTextEl = el("maintenanceText");
const maintenanceTimeEl = el("maintenanceTime");
let maintenanceInfo = null; // { endsAt: 이 컴퓨터 시계로 끝나는 시각, message }
let maintenanceSchedule = null; // 점검 예약 — { startsAt, minutes, message } (시작 10분 전부터는 위 maintenanceInfo가 대신 뜬다)
let maintenanceTimer = null;

export function setMaintenance(info, schedule = null) {
  maintenanceInfo = info && typeof info.leftMs === "number"
    ? { endsAt: Date.now() + info.leftMs, message: typeof info.message === "string" ? info.message : "" }
    : null;
  maintenanceSchedule = schedule && typeof schedule.startsInMs === "number"
    ? {
      startsAt: Date.now() + schedule.startsInMs,
      minutes: Math.round((schedule.durationMs ?? 0) / 60000),
      message: typeof schedule.message === "string" ? schedule.message : "",
    }
    : null;
  if (!maintenanceInfo && !maintenanceSchedule) {
    maintenanceBarEl.hidden = true;
    clearInterval(maintenanceTimer);
    maintenanceTimer = null;
    return;
  }
  renderMaintenance();
  if (!maintenanceTimer) maintenanceTimer = setInterval(renderMaintenance, 1000);
}

const LOCALES = { ko: "ko-KR", en: "en-US", ru: "ru-RU", ja: "ja-JP", hi: "hi-IN" };

function renderMaintenance() {
  // 게임 중에는 위쪽 점수판(#topbar)을 가리지 않게 그 아래로 내린다.
  const inGame = blockerEl.hidden && authGateEl.hidden;
  maintenanceBarEl.classList.toggle("inGame", inGame);
  if (maintenanceInfo) {
    const left = Math.max(0, Math.ceil((maintenanceInfo.endsAt - Date.now()) / 1000));
    maintenanceBarEl.classList.remove("scheduled");
    maintenanceBarEl.hidden = false;
    maintenanceTextEl.textContent = maintenanceInfo.message ? `${t("maintenanceBar")} · ${maintenanceInfo.message}` : t("maintenanceBar");
    maintenanceTimeEl.textContent = left > 0 ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}` : t("maintenanceSoon");
    return;
  }
  if (!maintenanceSchedule) return;
  // 아직 먼 예약은 메뉴에서만 알린다 — 매치 중에 몇 시간 뒤 일을 띄울 까닭이 없다.
  maintenanceBarEl.hidden = inGame;
  maintenanceBarEl.classList.add("scheduled");
  const when = new Date(maintenanceSchedule.startsAt).toLocaleString(LOCALES[getLanguage()] ?? "ko-KR", {
    month: "numeric", day: "numeric", weekday: "short", hour: "numeric", minute: "2-digit",
  });
  const text = t("maintenanceScheduled", when, maintenanceSchedule.minutes);
  maintenanceTextEl.textContent = maintenanceSchedule.message ? `${text} · ${maintenanceSchedule.message}` : text;
  maintenanceTimeEl.textContent = "";
}
window.addEventListener("duels:languagechange", renderMaintenance);

// ── 플레이어 신고(0. 설계/22. 신고.md) ──────────────────────────────────────────────────────────────
// 결과창의 "신고"는 사람과 한 랭크전 · 일반 매치에서만 보인다 — main.js가 매치가 잡힐 때 그 매치의 사람들을 넘기고(setReportContext),
// 봇 매치 · 맵 메이커 대전에서는 비운다. 한 매치에서 같은 사람은 한 번만 신고할 수 있다(서버도 막는다).
const endReportButtonEl = el("endReportButton");
const reportScreenEl = el("reportScreen");
const reportPlayersEl = el("reportPlayers");
const reportReasonsEl = el("reportReasons");
const reportNoteEl = el("reportNote");
const reportStatusEl = el("reportStatus");
const reportSubmitEl = el("reportSubmit");
const REPORT_REASONS = ["cheat", "abuse", "name", "troll", "other"];
let reportCtx = null; // { matchId, players: [{ username, ally }] }
let reportPick = { target: null, reason: null };
let reportSending = false;
let reportSend = null;
const reportedInMatch = new Set(); // `${matchId}:${username}` — 이번 접속에서 이미 보낸 신고

export function onReportSubmit(callback) {
  reportSend = callback;
}

export function setReportContext(ctx) {
  reportCtx = ctx && ctx.matchId && ctx.players?.length ? ctx : null;
  endReportButtonEl.hidden = !reportCtx;
  if (!reportCtx) reportScreenEl.hidden = true;
}

function renderReport() {
  reportPlayersEl.replaceChildren(...reportCtx.players.map((p) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "rpChoice";
    btn.classList.toggle("on", reportPick.target === p.username);
    btn.disabled = reportedInMatch.has(`${reportCtx.matchId}:${p.username}`);
    setNameText(btn, p.username);
    const tag = document.createElement("small");
    tag.textContent = btn.disabled ? t("reportDone") : p.ally ? t("reportAlly") : t("reportEnemy");
    btn.append(tag);
    btn.addEventListener("click", () => {
      reportPick.target = p.username;
      renderReport();
    });
    return btn;
  }));
  reportReasonsEl.replaceChildren(...REPORT_REASONS.map((id) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "rpChoice";
    btn.classList.toggle("on", reportPick.reason === id);
    btn.textContent = t("reportReasons")[id];
    btn.addEventListener("click", () => {
      reportPick.reason = id;
      renderReport();
    });
    return btn;
  }));
  reportSubmitEl.disabled = reportSending || !reportPick.target || !reportPick.reason;
}

function setReportStatus(text, ok = false) {
  reportStatusEl.hidden = !text;
  reportStatusEl.textContent = text ?? "";
  reportStatusEl.classList.toggle("ok", ok);
}

function closeReport() {
  reportScreenEl.hidden = true;
}

endReportButtonEl.addEventListener("click", (e) => {
  e.stopPropagation();
  if (!reportCtx) return;
  const open = reportCtx.players.find((p) => !reportedInMatch.has(`${reportCtx.matchId}:${p.username}`));
  reportPick = { target: open?.username ?? null, reason: null };
  reportNoteEl.value = "";
  setReportStatus("");
  renderReport();
  reportScreenEl.hidden = false;
});
reportScreenEl.addEventListener("click", (e) => {
  e.stopPropagation(); // 결과창 뒤의 화면 클릭(포인터 잠금 등)으로 번지지 않게
  if (e.target === reportScreenEl) closeReport(); // 바깥(어두운 배경)을 누르면 닫는다
});
el("reportCancel").addEventListener("click", closeReport);
reportNoteEl.addEventListener("keydown", (e) => e.stopPropagation()); // 적는 글자가 게임 조작으로 새지 않게
document.addEventListener("keydown", (e) => {
  if (e.code === "Escape" && !reportScreenEl.hidden) closeReport();
});
reportSubmitEl.addEventListener("click", async () => {
  if (!reportCtx || !reportSend || reportSending || !reportPick.target || !reportPick.reason) return;
  const { matchId } = reportCtx;
  const target = reportPick.target;
  reportSending = true;
  renderReport();
  try {
    await reportSend({ matchId, target, reason: reportPick.reason, note: reportNoteEl.value.trim() });
    reportedInMatch.add(`${matchId}:${target}`);
    reportPick = { target: null, reason: null };
    reportNoteEl.value = "";
    setReportStatus(t("reportSent", target), true);
  } catch (err) {
    setReportStatus(err.message);
  } finally {
    reportSending = false;
    if (reportCtx) renderReport();
  }
});
window.addEventListener("duels:languagechange", () => {
  if (reportCtx && !reportScreenEl.hidden) renderReport();
});

export function showAnnouncementModal(message) {
  announcementMessageEl.textContent = message;
  announcementModalEl.hidden = false;
}

export function hideAnnouncementModal() {
  announcementModalEl.hidden = true;
}

// 한 계정 한 곳 접속(3. 서버/presence.py) — 다른 기기·브라우저가 이 계정으로 플레이 중이라 들어가지 못하고
// 기다리는 화면. 재시도는 main.js가 몇 초마다 하고, 여기는 보여 주기와 "다른 계정으로 로그인" 버튼만 맡는다.
const alreadyPlayingEl = el("alreadyPlayingOverlay");
let alreadyPlayingSwitch = null;
el("alreadyPlayingSwitchButton").addEventListener("click", (e) => {
  e.stopPropagation();
  alreadyPlayingSwitch?.();
});

export function showAlreadyPlaying() {
  alreadyPlayingEl.hidden = false;
}

export function hideAlreadyPlaying() {
  alreadyPlayingEl.hidden = true;
}

// 콜백은 하나만 쥔다 — 재시도마다 다시 불러도 쌓이지 않는다.
export function onAlreadyPlayingSwitch(callback) {
  alreadyPlayingSwitch = callback;
}

export function onAnnouncementClose(callback) {
  announcementCloseButtonEl.addEventListener("click", (e) => {
    e.stopPropagation();
    callback();
  });
}

// ── 친구 (사용자 요청 — "친구 버튼도 만들어줘 프로필 옆에다가", 0. 설계/11. 친구.md) ─────────
// 서버(3. 서버/friends.py)가 돌려준 목록을 그대로 그린다. 버튼을 누르면 main.js가 넘긴
// 처리 함수를 부르고, main.js가 서버 응답(바뀐 뒤의 목록)으로 다시 renderFriends를 부른다.
const friendsButtonEl = el("friendsButton");
const friendsBadgeEl = el("friendsBadge");
const friendsScreenEl = el("friendsScreen");
const friendsCloseButtonEl = el("friendsCloseButton");
const friendsSearchFormEl = el("friendsSearchForm");
const friendsSearchInputEl = el("friendsSearchInput");
const friendsMessageEl = el("friendsMessage");
const friendsSearchSectionEl = el("friendsSearchSection");
const friendsSearchListEl = el("friendsSearchList");
const friendsIncomingSectionEl = el("friendsIncomingSection");
const friendsIncomingListEl = el("friendsIncomingList");
const friendsIncomingCountEl = el("friendsIncomingCount");
const friendsListListEl = el("friendsListList");
const friendsListCountEl = el("friendsListCount");
const friendsListEmptyEl = el("friendsListEmpty");
const friendsSuggestedSectionEl = el("friendsSuggestedSection");
const friendsSuggestedListEl = el("friendsSuggestedList");
const friendsOutgoingSectionEl = el("friendsOutgoingSection");
const friendsOutgoingListEl = el("friendsOutgoingList");
const friendsSummaryEl = el("friendsSummary");

export function onFriendsButtonClick(callback) {
  friendsButtonEl.addEventListener("click", (e) => {
    e.stopPropagation();
    callback();
  });
}

export function onFriendsClose(callback) {
  friendsCloseButtonEl.addEventListener("click", (e) => {
    e.stopPropagation();
    callback();
  });
  // 창 바깥(어두운 배경)을 눌러도 닫힌다.
  friendsScreenEl.addEventListener("click", (e) => {
    if (e.target === friendsScreenEl) callback();
  });
}

// 검색 — 버튼을 누르거나 Enter. 폼 제출이 페이지를 새로 고치지 않게 막는다.
export function onFriendsSearch(callback) {
  friendsSearchFormEl.addEventListener("submit", (e) => {
    e.preventDefault();
    e.stopPropagation();
    callback(friendsSearchInputEl.value.trim());
  });
  // 입력창에서 누른 키가 게임 조작(WASD 등)으로 새지 않게 한다.
  friendsSearchInputEl.addEventListener("keydown", (e) => e.stopPropagation());
}

export function showFriends() {
  friendsScreenEl.hidden = false;
  friendsSearchInputEl.focus();
}

export function hideFriends() {
  friendsScreenEl.hidden = true;
  setFriendsMessage("");
}

export function isFriendsOpen() {
  return !friendsScreenEl.hidden;
}

// 창 위쪽 한 줄 알림 — kind는 "ok" | "error" | ""(빈 글이면 숨긴다).
export function setFriendsMessage(text, kind = "") {
  friendsMessageEl.hidden = !text;
  friendsMessageEl.textContent = text ?? "";
  friendsMessageEl.classList.toggle("error", kind === "error");
  friendsMessageEl.classList.toggle("ok", kind === "ok");
}

// 친구 버튼의 숫자 배지 — 받은 신청 수. 0이면 숨긴다(눌러 보지 않아도 신청이 왔는지 알게).
export function setFriendsBadge(count) {
  friendsBadgeEl.hidden = !(count > 0);
  friendsBadgeEl.textContent = count > 9 ? "9+" : String(count);
}

// 한 사람의 줄 — 접속 점 · 이름 · 랭크 · 부가 정보 · 버튼들.
// ── 세련되게 다시 짬 (사용자 요청 — "친구 탭도 훨씬 세련되게") ─────────────────────────────
// 한 줄 = 아바타(이름 첫 글자, 이름에서 뽑은 색 — 리더보드와 같다) + 이름·랭크(작은 엠블럼) +
// 상태 줄 + 버튼. 상태 줄은 접속 중 / 매치 찾는 중 / **대전 중(스코어, LIVE)** / 오프라인이고,
// 대전 중인 친구는 줄 전체가 빨갛게 맥박치며 "관전" 버튼이 붙는다(0. 설계/12. 전적과 관전.md).
// 버튼 중 아이콘만 있는 것(전적·삭제)은 title로 뜻을 알려 준다.
const FRIEND_ICONS = {
  spectate: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3.2"/></svg>',
  invite: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="8" r="3.6"/><path d="M2.5 20c.6-3.6 3.3-5.8 6.5-5.8s5.9 2.2 6.5 5.8M19 8v6M16 11h6"/></svg>',
  history: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 19V9M10 19V5M16 19v-7M22 19H2"/></svg>',
  remove: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 13h9l1-13"/></svg>',
};

function hueOf(username) {
  let h = 0;
  for (const ch of String(username)) h = (h * 31 + ch.codePointAt(0)) >>> 0;
  return h % 360;
}

function friendAvatar(username) {
  const av = document.createElement("span");
  av.className = "fAvatar";
  av.style.setProperty("--hue", String(hueOf(username)));
  av.setAttribute("aria-hidden", "true");
  const letter = document.createElement("span");
  letter.className = "fAvatarText";
  letter.textContent = [...String(username)][0]?.toUpperCase() ?? "?";
  av.appendChild(letter);
  const dot = document.createElement("span");
  dot.className = "friendDot";
  av.appendChild(dot);
  trackFrame(av, String(username)); // 단 테두리(시즌 프로 · 엘리트)
  return av;
}

// 상태 줄의 글과 종류 — entry.status는 서버의 "match"|"queue"|"online"|"offline"(친구 목록만 있다).
function friendStatusOf(entry) {
  const status = entry.status ?? (entry.online ? "online" : "offline");
  if (status === "match" && entry.live) {
    const live = entry.live;
    const mine = live.myTeam === "B" ? live.score?.b : live.score?.a;
    const theirs = live.myTeam === "B" ? live.score?.a : live.score?.b;
    return { status, text: t("friendsStatusMatch", live.teamSize, mine ?? 0, theirs ?? 0) };
  }
  if (status === "match") return { status, text: t("friendsStatusMatchPlain") };
  if (status === "queue") return { status, text: t("friendsStatusQueue") };
  return { status, text: status === "online" ? t("friendsOnline") : t("friendsOffline") };
}

function friendRow(entry, { meta = "", buttons = [] } = {}) {
  const li = document.createElement("li");
  li.className = "friendRow";
  const st = friendStatusOf(entry);
  li.classList.toggle("online", st.status !== "offline");
  li.dataset.status = st.status;
  li.title = st.status === "offline" ? t("friendsOffline") : t("friendsOnline");

  li.appendChild(friendAvatar(entry.username));

  const main = document.createElement("span");
  main.className = "fMain";
  const top = document.createElement("span");
  top.className = "fTop";
  const name = document.createElement("span");
  name.className = "friendName";
  setNameText(name, entry.username);
  top.appendChild(name);
  if (entry.rank != null) {
    const info = getRankInfo(entry.rank);
    const rank = document.createElement("span");
    rank.className = "friendRank";
    rank.style.setProperty("--rank-color", RANK_COLORS[info.rank] ?? "var(--accent)");
    rank.innerHTML = rankMiniEmblemHtml(info.rank, 16);
    rank.appendChild(document.createTextNode(translateRankLabel(info.rank, info.division)));
    top.appendChild(rank);
  }
  main.appendChild(top);
  const metaEl = document.createElement("span");
  metaEl.className = "friendMeta";
  if (st.status === "match") {
    const badge = document.createElement("span");
    badge.className = "fLiveBadge";
    badge.textContent = t("friendsLive");
    metaEl.appendChild(badge);
  }
  metaEl.appendChild(document.createTextNode(meta || st.text));
  main.appendChild(metaEl);
  li.appendChild(main);

  const actions = document.createElement("span");
  actions.className = "friendActions";
  for (const b of buttons) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `friendBtn ${b.kind ?? ""}${b.icon && !b.showLabel ? " iconOnly" : ""}`;
    const setFace = (label) => {
      btn.innerHTML = b.icon ? FRIEND_ICONS[b.icon] : "";
      if (!b.icon || b.showLabel) btn.appendChild(document.createTextNode(label));
    };
    setFace(b.label);
    if (b.icon) btn.title = b.label;
    btn.disabled = Boolean(b.disabled);
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      // 되돌리기 어려운 동작(친구 삭제)은 두 번 눌러야 한다 — 첫 번째는 "정말?"으로 바뀐다.
      if (b.confirm && !btn.classList.contains("confirming")) {
        btn.classList.add("confirming");
        btn.innerHTML = "";
        btn.textContent = b.confirm;
        setTimeout(() => {
          if (!btn.isConnected) return;
          btn.classList.remove("confirming");
          setFace(b.label);
        }, 3000);
        return;
      }
      btn.disabled = true; // 응답이 올 때까지 두 번 보내지 않게
      b.onClick();
    });
    actions.appendChild(btn);
  }
  li.appendChild(actions);
  return li;
}

function fillList(listEl, rows) {
  listEl.replaceChildren(...rows);
}

// 남은 시간 — 추천 친구가 사라지기까지("5시간 남음" / "40분 남음").
function remainingLabel(expiresAtSec) {
  const ms = expiresAtSec * 1000 - Date.now();
  if (ms <= 0) return t("friendsExpiresMinutes", 0);
  const hours = Math.floor(ms / 3600000);
  return hours >= 1 ? t("friendsExpiresHours", hours) : t("friendsExpiresMinutes", Math.max(1, Math.round(ms / 60000)));
}

// 친구 목록을 다시 그릴 때 쓰려고 마지막 목록·처리 함수·방 상태를 들고 있는다 — 방 상태는
// 3초마다 바뀔 수 있는데(setFriendsPartyContext) 그때마다 서버에 친구 목록을 다시 물을 이유가 없다.
let lastFriendsOverview = null;
let lastFriendsActions = null;
let friendsPartyCtx = { me: null, party: null };
let friendsPartyKey = "";

// 친구 한 명 줄의 "초대" 버튼(사용자 확정 — "친추하면 친구를 초대할 수도 있어 (온라인인 얘만)").
// 접속 중인 친구에게만 붙는다. 이미 같은 방이면 "같은 방", 초대해 뒀으면 "초대함"으로 표시만 한다.
// 방이 없을 때 누르면 그 자리에서 방이 만들어진다(3. 서버/party.py의 invite).
function partyInviteButton(f, actions) {
  if (!f.online || !actions.invite) return null;
  // 대전 중·매치를 찾는 중인 친구는 지금 방에 들어올 수 없다 — 메뉴에 있는 친구에게만 붙인다.
  if (f.status === "match" || f.status === "queue") return null;
  const { me, party } = friendsPartyCtx;
  if (party?.members.some((m) => m.username === f.username)) {
    return { label: t("partyInSameRoom"), disabled: true, onClick: () => {} };
  }
  if (party?.invites.some((i) => i.username === f.username)) {
    return { label: t("partyInvited"), disabled: true, onClick: () => {} };
  }
  const full = party && party.members.length + party.invites.length >= PARTY_MAX;
  const blocked = party && (party.host !== me || party.status === "searching");
  return {
    label: t("partyInvite"),
    icon: "invite",
    showLabel: true,
    kind: "primary invite",
    disabled: Boolean(full || blocked),
    onClick: () => actions.invite(f.username),
  };
}

// overview: 서버의 { friends, incoming, outgoing, suggested }.
// actions: { accept, decline, remove, request, hide, cancel, invite } — 전부 (username) => void.
export function renderFriends(overview, actions) {
  lastFriendsOverview = overview;
  lastFriendsActions = actions;
  const { friends = [], incoming = [], outgoing = [], suggested = [] } = overview ?? {};

  friendsIncomingSectionEl.hidden = incoming.length === 0;
  friendsIncomingCountEl.textContent = incoming.length ? `(${incoming.length})` : "";
  fillList(friendsIncomingListEl, incoming.map((f) => friendRow(f, {
    buttons: [
      { label: t("friendsAccept"), kind: "primary", onClick: () => actions.accept(f.username) },
      { label: t("friendsDecline"), onClick: () => actions.decline(f.username) },
    ],
  })));

  friendsListCountEl.textContent = friends.length ? `(${friends.length})` : "";
  friendsListEmptyEl.hidden = friends.length > 0;
  const onlineCount = friends.filter((f) => (f.status ?? (f.online ? "online" : "offline")) !== "offline").length;
  friendsSummaryEl.textContent = friends.length ? t("friendsSummary", onlineCount, friends.length) : "";
  fillList(friendsListListEl, friends.map((f) => friendRow(f, {
    buttons: [
      // 대전 중인 친구 — 관전(5초 지연). 관전 인원이 꽉 찼으면 누를 수 없다.
      f.status === "match" && f.live && actions.spectate
        ? { label: t("friendsSpectate"), icon: "spectate", showLabel: true, kind: "live",
            disabled: f.live.spectatable === false, onClick: () => actions.spectate(f.username) }
        : null,
      partyInviteButton(f, actions),
      actions.history ? { label: t("friendsHistory"), icon: "history", onClick: () => actions.history(f.username) } : null,
      { label: t("friendsRemove"), icon: "remove", kind: "danger", confirm: t("friendsRemoveConfirm"), onClick: () => actions.remove(f.username) },
    ].filter(Boolean),
  })));

  friendsSuggestedSectionEl.hidden = suggested.length === 0;
  fillList(friendsSuggestedListEl, suggested.map((f) => friendRow(f, {
    meta: remainingLabel(f.expiresAt),
    buttons: [
      { label: t("friendsAdd"), kind: "primary", onClick: () => actions.request(f.username) },
      { label: t("friendsHide"), onClick: () => actions.hide(f.username) },
    ],
  })));

  friendsOutgoingSectionEl.hidden = outgoing.length === 0;
  fillList(friendsOutgoingListEl, outgoing.map((f) => friendRow(f, {
    meta: t("friendsPending"),
    buttons: [{ label: t("friendsCancel"), onClick: () => actions.cancel(f.username) }],
  })));

  setFriendsBadge(incoming.length + partyInviteCount);
}

// ── 방(파티) — 0. 설계/11. 친구.md "초대와 방", 서버는 3. 서버/party.py ─────────────────────
const PARTY_MAX = 3; // 방장 포함(사용자 확정 — "1명에서 최대 2명까지 초대")
const partySlotsEl = el("partySlots");
const partyCountEl = el("partyCount");
const partyHintEl = el("partyHint");
const partyLeaveButtonEl = el("partyLeaveButton");
const partyInvitesSectionEl = el("partyInvitesSection");
const partyInvitesListEl = el("partyInvitesList");
let partyInviteCount = 0;
let partyLeaveHandler = null;

partyLeaveButtonEl.addEventListener("click", (e) => {
  e.stopPropagation();
  partyLeaveButtonEl.disabled = true;
  partyLeaveHandler?.();
});

// 방 상태가 바뀌면 친구 목록의 "초대" 버튼도 바뀌어야 한다 — 바뀐 경우에만 다시 그린다(3초마다
// 목록을 새로 지으면 "정말 삭제?"로 바뀐 버튼이 그 사이에 되돌아간다).
export function setFriendsPartyContext(me, party) {
  friendsPartyCtx = { me, party };
  const key = JSON.stringify([me, party?.host, party?.status, party?.members.map((m) => m.username),
    party?.invites.map((i) => i.username)]);
  if (key === friendsPartyKey) return;
  friendsPartyKey = key;
  if (lastFriendsOverview && lastFriendsActions) renderFriends(lastFriendsOverview, lastFriendsActions);
}

// state: 서버의 { party, invites }. actions: { leave, kick, cancelInvite, acceptInvite, declineInvite }.
export function renderParty(state, me, actions) {
  const party = state?.party ?? null;
  const invites = state?.invites ?? [];
  partyLeaveHandler = actions.leave;
  const isHost = party?.host === me;

  const slots = [];
  const members = party?.members ?? [{ username: me }];
  for (const m of members) {
    const li = document.createElement("li");
    li.className = "partySlot filled";
    li.classList.toggle("host", (party?.host ?? me) === m.username);
    li.classList.toggle("me", m.username === me);
    li.appendChild(friendAvatar(m.username));
    const name = document.createElement("span");
    name.className = "partySlotName";
    setNameText(name, m.username);
    li.appendChild(name);
    const tag = document.createElement("span");
    tag.className = "partySlotTag";
    tag.textContent = (party?.host ?? me) === m.username ? t("partyHost") : m.username === me ? t("partyMe") : "";
    li.appendChild(tag);
    if (isHost && m.username !== me && party.status !== "searching") {
      li.appendChild(partySlotButton(t("partyKick"), "danger", () => actions.kick(m.username)));
    }
    slots.push(li);
  }
  for (const inv of party?.invites ?? []) {
    const li = document.createElement("li");
    li.className = "partySlot pending";
    li.appendChild(friendAvatar(inv.username));
    const name = document.createElement("span");
    name.className = "partySlotName";
    setNameText(name, inv.username);
    li.appendChild(name);
    const tag = document.createElement("span");
    tag.className = "partySlotTag";
    tag.textContent = t("partyInvitePending", Math.max(0, Math.round(inv.expiresAt - Date.now() / 1000)));
    li.appendChild(tag);
    if (isHost) li.appendChild(partySlotButton(t("friendsCancel"), "", () => actions.cancelInvite(inv.username)));
    slots.push(li);
  }
  while (slots.length < PARTY_MAX) {
    const li = document.createElement("li");
    li.className = "partySlot empty";
    const plus = document.createElement("span");
    plus.className = "partySlotPlus";
    plus.setAttribute("aria-hidden", "true");
    plus.textContent = "+";
    li.appendChild(plus);
    const label = document.createElement("span");
    label.className = "partySlotName";
    label.textContent = t("partyEmptySlot");
    li.appendChild(label);
    slots.push(li);
  }
  partySlotsEl.replaceChildren(...slots);
  partyCountEl.textContent = `(${members.length}/${PARTY_MAX})`;

  partyHintEl.textContent = !party || members.length < 2
    ? t("partyHintEmpty")
    : party.status === "searching"
      ? t("partyHintSearching", party.teamSize)
      : isHost ? t("partyHintHost") : t("partyHintMember", party.host);
  partyLeaveButtonEl.hidden = !party;
  partyLeaveButtonEl.disabled = false;

  // 받은 초대 — 화면 위 알림(partyToast)과 별개로, 친구 창 안에서도 수락·거절할 수 있다.
  partyInviteCount = invites.length;
  partyInvitesSectionEl.hidden = invites.length === 0;
  fillList(partyInvitesListEl, invites.map((inv) => friendRow({ username: inv.from, online: true }, {
    meta: t("partyInviteMeta", inv.size, PARTY_MAX),
    buttons: [
      { label: t("partyAccept"), kind: "primary", onClick: () => actions.acceptInvite(inv.from) },
      { label: t("partyDecline"), onClick: () => actions.declineInvite(inv.from) },
    ],
  })));
  if (lastFriendsOverview) setFriendsBadge((lastFriendsOverview.incoming?.length ?? 0) + partyInviteCount);
}

function partySlotButton(label, kind, onClick) {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = `friendBtn ${kind}`;
  btn.textContent = label;
  btn.addEventListener("click", (e) => {
    e.stopPropagation();
    btn.disabled = true;
    onClick();
  });
  return btn;
}

// ── 화면 위 알림 — 방 초대 / 방장이 매치를 찾기 시작함("함께 입장") ──────────────────────────
// 친구 창을 열지 않아도, 로비를 걷는 중에도 보여야 한다. 남은 시간이 다 되면 onTimeout을 부른다.
const partyToastEl = el("partyToast");
const partyToastTitleEl = el("partyToastTitle");
const partyToastSubEl = el("partyToastSub");
const partyToastTimerFillEl = el("partyToastTimerFill");
const partyToastAcceptEl = el("partyToastAccept");
const partyToastDeclineEl = el("partyToastDecline");
let partyToastCurrent = null; // { key, onAccept, onDecline, timer }

export function showPartyToast({ key, kind, title, sub, acceptLabel, seconds, onAccept, onDecline }) {
  if (partyToastCurrent?.key === key) return; // 같은 알림이 3초마다 다시 오는 것 — 그대로 둔다
  hidePartyToast();
  partyToastEl.dataset.kind = kind;
  partyToastTitleEl.textContent = title;
  partyToastSubEl.textContent = sub;
  partyToastAcceptEl.textContent = acceptLabel;
  partyToastAcceptEl.disabled = false;
  partyToastDeclineEl.disabled = false;
  // 남은 시간 막대 — 길이를 CSS 전환으로 줄인다(매 프레임 손으로 줄이지 않는다).
  partyToastTimerFillEl.style.transition = "none";
  partyToastTimerFillEl.style.width = "100%";
  partyToastEl.hidden = false;
  void partyToastTimerFillEl.offsetWidth;
  partyToastTimerFillEl.style.transition = `width ${seconds}s linear`;
  partyToastTimerFillEl.style.width = "0%";
  const timer = setTimeout(() => {
    if (partyToastCurrent?.key !== key) return;
    hidePartyToast();
    onDecline({ timedOut: true });
  }, seconds * 1000);
  partyToastCurrent = { key, onAccept, onDecline, timer };
}

export function hidePartyToast() {
  if (partyToastCurrent) clearTimeout(partyToastCurrent.timer);
  partyToastCurrent = null;
  partyToastEl.hidden = true;
}

export function partyToastKey() {
  return partyToastCurrent?.key ?? null;
}

// 수락(버튼 또는 Y 키) — 수락 처리 함수가 포인터 잠금을 다시 걸 수 있게 사용자 입력 안에서 부른다.
export function acceptPartyToast() {
  const cur = partyToastCurrent;
  if (!cur) return false;
  hidePartyToast();
  cur.onAccept();
  return true;
}

partyToastAcceptEl.addEventListener("click", (e) => {
  e.stopPropagation();
  acceptPartyToast();
});
partyToastDeclineEl.addEventListener("click", (e) => {
  e.stopPropagation();
  const cur = partyToastCurrent;
  if (!cur) return;
  hidePartyToast();
  cur.onDecline({ timedOut: false });
});

// 검색 결과 — 상태에 따라 버튼이 다르다(없음 → 친구 추가, 받은 신청 → 수락, 이미 친구·신청함 → 표시만).
export function renderFriendSearch(results, actions) {
  if (results == null) {
    friendsSearchSectionEl.hidden = true;
    return;
  }
  friendsSearchSectionEl.hidden = false;
  if (results.length === 0) {
    const li = document.createElement("li");
    li.className = "friendsEmpty";
    li.textContent = t("friendsSearchNone");
    fillList(friendsSearchListEl, [li]);
    return;
  }
  fillList(friendsSearchListEl, results.map((r) => {
    const buttons = [];
    if (r.state === "none") buttons.push({ label: t("friendsAdd"), kind: "primary", onClick: () => actions.request(r.username) });
    else if (r.state === "incoming") buttons.push({ label: t("friendsAccept"), kind: "primary", onClick: () => actions.accept(r.username) });
    else buttons.push({ label: r.state === "friend" ? t("friendsStateFriend") : t("friendsPending"), disabled: true, onClick: () => {} });
    return friendRow(r, { buttons });
  }));
}


// 리더보드에서 사람(시상대·목록 줄)을 누르면 그 사람의 전적을 연다(0. 설계/12. 전적과 관전.md).
export function onLeaderboardPlayerClick(callback) {
  for (const container of [leaderboardPodiumEl, leaderboardListEl]) {
    container.addEventListener("click", (e) => {
      const row = e.target.closest?.("[data-user]");
      if (!row) return;
      e.stopPropagation();
      callback(row.dataset.user);
    });
  }
}

// ═══════════════════════════════════════════════════════════════════════════
// 전적 (사용자 요청 — "전적이라는걸 만들어서 누구랑 몇대몇으로 이기거나 졌는지 볼 수 있고")
// ═══════════════════════════════════════════════════════════════════════════
// 위: 그 사람의 엠블럼·이름·랭크 + 승률 고리, 승·패·무·K/D·연승, 최근 10판 흐름.
// 가운데: 지금 대전 중이면 LIVE 카드(스코어 + 관전하기 — 5초 지연 중계).
// 아래: 끝난 매치 카드 — 승패 색 띠, 모드, 우리 팀 vs 상대(이름을 누르면 그 사람 전적), 큰 스코어,
// 내 처치/사망, RP 변동, 언제·얼마나, 끝난 이유(제한시간·이탈).
// 데이터는 서버의 GET /api/matches(3. 서버/matches.py) 그대로다.
const historyScreenEl = el("historyScreen");
const historyHeadEl = el("historyHead");
const historyLiveEl = el("historyLive");
const historyFilterEl = el("historyFilter");
const historyListEl = el("historyList");
const historyEmptyEl = el("historyEmpty");
const historyBackButtonEl = el("historyBackButton");
let historyHandlers = { openUser: null, spectate: null, filter: null };

export function onHistoryButtonClick(callback) {
  el("historyButton").addEventListener("click", (e) => {
    e.stopPropagation();
    callback();
  });
}

export function onHistoryClose(callback) {
  el("historyCloseButton").addEventListener("click", (e) => {
    e.stopPropagation();
    callback();
  });
}

export function onHistoryBack(callback) {
  historyBackButtonEl.addEventListener("click", (e) => {
    e.stopPropagation();
    callback();
  });
}

export function setHistoryHandlers(handlers) {
  historyHandlers = { ...historyHandlers, ...handlers };
}

export function showHistory() {
  historyScreenEl.hidden = false;
}

export function hideHistory() {
  historyScreenEl.hidden = true;
}

export function isHistoryOpen() {
  return !historyScreenEl.hidden;
}

historyFilterEl.addEventListener("click", (e) => {
  const tab = e.target.closest?.(".historyTab");
  if (!tab) return;
  e.stopPropagation();
  for (const b of historyFilterEl.children) b.classList.toggle("on", b === tab);
  historyHandlers.filter?.(tab.dataset.kind);
});

export function setHistoryFilter(kind) {
  for (const b of historyFilterEl.children) b.classList.toggle("on", b.dataset.kind === kind);
}

// 매치 카드·LIVE 카드의 사람 이름 — 누르면 그 사람 전적.
historyScreenEl.addEventListener("click", (e) => {
  const who = e.target.closest?.("[data-history-user]");
  if (who) {
    e.stopPropagation();
    historyHandlers.openUser?.(who.dataset.historyUser);
    return;
  }
  const spectate = e.target.closest?.("[data-spectate]");
  if (spectate && !spectate.disabled) {
    e.stopPropagation();
    historyHandlers.spectate?.(spectate.dataset.spectate);
  }
});

// 불러오는 동안 — 이름은 먼저 보여 주고 카드 자리는 반짝이는 빈 칸으로.
export function setHistoryLoading(username, isMe) {
  historyHeadEl.innerHTML = `<div class="hHero loading"><span class="hEmblem skeleton"></span>
    <div class="hWho"><p class="hKicker">${escapeHtml(isMe ? t("historyMine") : t("historyTitle"))}</p>
    <h2 class="hName">${nameHtml(username)}</h2><p class="hRank skeletonLine"></p></div></div>`;
  historyLiveEl.hidden = true;
  historyListEl.innerHTML = Array.from({ length: 4 }, () => '<li class="hMatch skeleton"></li>').join("");
  historyEmptyEl.hidden = true;
  historyBackButtonEl.hidden = isMe;
}

export function setHistoryError(message) {
  historyListEl.innerHTML = "";
  historyEmptyEl.hidden = false;
  historyEmptyEl.textContent = message || t("historyLoadFailed");
}

function agoLabel(sec) {
  const d = Math.max(0, Date.now() / 1000 - sec);
  if (d < 60) return t("historyAgoNow");
  if (d < 3600) return t("historyAgoMin", Math.floor(d / 60));
  if (d < 86400) return t("historyAgoHour", Math.floor(d / 3600));
  return t("historyAgoDay", Math.floor(d / 86400));
}

function durationLabel(sec) {
  if (!(sec >= 0)) return "";
  const m = Math.floor(sec / 60);
  return `${m}:${String(Math.floor(sec % 60)).padStart(2, "0")}`;
}

function historyPlayerChip(m, { me, clickable = true } = {}) {
  if (m.ai) {
    const diff = m.difficulty ? t("difficultyLabels")?.[m.difficulty] ?? "" : "";
    return `<span class="hPlayer ai"><span class="hPlayerAi" aria-hidden="true">AI</span>${escapeHtml(diff ? t("historyAiNamed", diff) : t("historyAi"))}</span>`;
  }
  const info = getRankInfo(m.rankPoints ?? 0);
  const isMe = m.username === me;
  const tag = clickable && !isMe ? "button" : "span";
  return `<${tag} ${tag === "button" ? 'type="button" ' : ""}class="hPlayer${isMe ? " me" : ""}"` +
    `${tag === "button" ? ` data-history-user="${escapeHtml(m.username)}"` : ""} title="${escapeHtml(translateRankLabel(info.rank, info.division))}">` +
    `${rankMiniEmblemHtml(info.rank, 18)}<span class="hPlayerName">${nameHtml(m.username)}</span></${tag}>`;
}

function historyModeLabel(match) {
  if (match.kind === "ai") return t("historyModeAi");
  if (match.kind === "botRanked") return t("historyModeBotRanked");
  if (match.kind === "normal") return t("historyModeNormal", match.teamSize);
  return t("historyModeRanked", match.teamSize);
}

function historyReasonTag(match, me) {
  if (match.reason === "timeout") return `<span class="hTag">${escapeHtml(t("historyReasonTimeout"))}</span>`;
  if (match.reason === "forfeit" || match.reason === "left") {
    const who = match.leaver;
    if (!who) return `<span class="hTag warn">${escapeHtml(t("historyReasonLeftPlain"))}</span>`;
    return `<span class="hTag warn">${escapeHtml(who === me ? t("historyReasonMeLeft") : t("historyReasonLeft", who))}</span>`;
  }
  if (match.outcome === "abandoned") return `<span class="hTag">${escapeHtml(t("historyReasonAbandoned"))}</span>`;
  return "";
}

function historyMatchHtml(match, i, viewing) {
  const outcome = match.outcome;
  const label = { win: t("historyWin"), loss: t("historyLoss"), draw: t("historyDraw"), abandoned: t("historyAbandoned") }[outcome] ?? t("historyUnknown");
  const me = match.me ?? {};
  const rp = me.rpDelta;
  const rpHtml = typeof rp === "number" && rp !== 0
    ? `<span class="hRp ${rp > 0 ? "up" : "down"}">${rp > 0 ? "+" : ""}${rp} RP</span>` : "";
  const kd = me.kills != null && me.deaths != null
    ? `<span class="hKd"><b>${me.kills}</b><i>/</i><b>${me.deaths}</b><small>${escapeHtml(t("historyKdShort"))}</small></span>` : "";
  const score = (v) => (v == null ? "–" : String(v));
  // 경기 시간 — 10초도 안 되면(바로 끊긴 판) 숫자가 오히려 이상해 보여 적지 않는다.
  const seconds = match.endedAt && match.startedAt ? match.endedAt - match.startedAt : 0;
  const duration = seconds >= 10 ? durationLabel(seconds) : "";
  return `
    <li class="hMatch ${outcome}" style="--i: ${Math.min(i, 12)}">
      <div class="hResult"><span class="hResultLabel">${escapeHtml(label)}</span><span class="hMode">${escapeHtml(historyModeLabel(match))}</span></div>
      <div class="hVersus">
        <div class="hSide mine">${match.myTeam.map((m) => historyPlayerChip(m, { me: viewing })).join("")}</div>
        <div class="hScore"><b>${score(match.myScore)}</b><span>:</span><b>${score(match.theirScore)}</b></div>
        <div class="hSide theirs">${match.enemyTeam.map((m) => historyPlayerChip(m, { me: viewing })).join("")}</div>
      </div>
      <div class="hMeta">${kd}${rpHtml}${historyReasonTag(match, viewing)}
        <span class="hTime">${escapeHtml(agoLabel(match.startedAt))}${duration ? ` · ${duration}` : ""}</span></div>
    </li>`;
}

function historyLiveHtml(data, me) {
  const live = data.live;
  const side = live.myTeam === "B" ? "B" : "A";
  const other = side === "A" ? "B" : "A";
  const mine = side === "A" ? live.score.a : live.score.b;
  const theirs = side === "A" ? live.score.b : live.score.a;
  const minutes = Math.max(0, Math.floor((Date.now() / 1000 - live.startedAt) / 60));
  const inIt = [...live.teams.A, ...live.teams.B].some((m) => m.username === me);
  const disabled = !data.canSpectate;
  const reason = inIt ? t("historyLiveYou") : !live.spectatable ? t("historyLiveFull") : "";
  return `
    <div class="hLiveCard">
      <div class="hLiveTop"><span class="hLiveBadge"><i></i>LIVE</span>
        <span class="hLiveMode">${escapeHtml(t(live.mode === "normal" ? "historyModeNormal" : "historyModeRanked", live.teamSize))} · ${escapeHtml(t("historyLiveMinutes", minutes))}</span>
        <span class="hLiveWatch">${live.spectators ? escapeHtml(t("historyLiveSpectators", live.spectators)) : ""}</span></div>
      <div class="hVersus live">
        <div class="hSide mine">${live.teams[side].map((m) => historyPlayerChip(m, { me })).join("")}</div>
        <div class="hScore"><b>${mine}</b><span>:</span><b>${theirs}</b></div>
        <div class="hSide theirs">${live.teams[other].map((m) => historyPlayerChip(m, { me })).join("")}</div>
      </div>
      <div class="hLiveFoot">
        <span class="hLiveNote">${escapeHtml(reason || t("historyLiveDelay"))}</span>
        <button type="button" class="matchmakingBtn hSpectateBtn" data-spectate="${escapeHtml(data.username)}"${disabled ? " disabled" : ""}>${FRIEND_ICONS.spectate}<span>${escapeHtml(t("historyLiveSpectate"))}</span></button>
      </div>
    </div>`;
}

// data: GET /api/matches 응답. me: 로그인한 내 이름. kind: 지금 고른 분류(all|pvp|ai).
export function renderHistory(data, me, kind = "all") {
  const isMe = data.username === me;
  // 랭크전 창과 같은 판정 — 서버가 준 리더보드 등수(rankPosition)로 엘리트 · 프로 · 듀얼 5를 가린다.
  const info = getDisplayRankInfo(data.rankPoints ?? 0, data.rankPosition ?? null);
  const color = RANK_COLORS[info.rank] ?? "#888";
  const sum = data.summary ?? {};
  const rate = sum.winRate;
  const kd = sum.deaths ? (sum.kills / sum.deaths).toFixed(2) : sum.kills ? String(sum.kills) : "–";
  const streak = sum.streak
    ? `<span class="hStreak ${sum.streak.kind}">${escapeHtml(sum.streak.kind === "win" ? t("historyStreakWin", sum.streak.count) : t("historyStreakLoss", sum.streak.count))}</span>` : "";
  const form = (sum.form ?? []).map((o) => `<i class="${o}" title="${escapeHtml({ win: t("historyWin"), loss: t("historyLoss"), draw: t("historyDraw") }[o] ?? "")}"></i>`).join("");
  historyScreenEl.style.setProperty("--rank-color", color);
  historyHeadEl.innerHTML = `
    <div class="hHero">
      <span class="hEmblem">${rankEmblemSvg(info.rank, info.division, { size: 86, id: "hist" })}</span>
      <div class="hWho">
        <p class="hKicker">${escapeHtml(isMe ? t("historyMine") : t("historyTitle"))}</p>
        <h2 class="hName">${nameHtml(data.username)}${data.live ? '<span class="hNameLive">LIVE</span>' : data.online ? '<span class="hNameOnline" aria-hidden="true"></span>' : ""}</h2>
        <p class="hRank">${escapeHtml(translateRankLabel(info.rank, info.division))} · ${data.rankPoints ?? 0} RP</p>
        ${data.club ? `<div class="hClub">${clubSummaryHtml(data.club, { size: 30 })}</div>` : ""}
      </div>
      <div class="hRing${rate == null ? " empty" : ""}" style="--p: ${rate ?? 0}">
        <span class="hRingValue">${rate == null ? "–" : `${rate}%`}</span>
        <span class="hRingLabel">${escapeHtml(t("historyWinRate"))}</span>
      </div>
    </div>
    <div class="hStats">
      <div class="hStat win"><b>${sum.wins ?? 0}</b><span>${escapeHtml(t("historyStatWins"))}</span></div>
      <div class="hStat loss"><b>${sum.losses ?? 0}</b><span>${escapeHtml(t("historyStatLosses"))}</span></div>
      <div class="hStat"><b>${sum.draws ?? 0}</b><span>${escapeHtml(t("historyStatDraws"))}</span></div>
      <div class="hStat"><b>${kd}</b><span>K/D</span></div>
      <div class="hStat form"><span class="hFormDots">${form || `<em>${escapeHtml(t("historyNoForm"))}</em>`}</span><span>${escapeHtml(t("historyRecent"))}${streak ? " · " : ""}${streak}</span></div>
    </div>`;
  historyDecoApply(data.deco); // 프로필 꾸미기(0. 설계/25. 프로필 꾸미기.md) — 테마 장면 · 자기소개 · 진열장
  historyLiveEl.hidden = !data.live;
  historyLiveEl.innerHTML = data.live ? historyLiveHtml(data, me) : "";
  // 전적 공개 범위 — 남의 전적이 막혀 있으면 기록 대신 잠김 카드. 내 전적이면 이름 옆에 지금 공개 범위를 단다.
  const locked = !isMe && (data.private === "none" || data.private === "friends");
  historyScreenEl.classList.toggle("privateHistory", locked);
  if (isMe && data.privacy && data.privacy !== "all") {
    historyHeadEl.querySelector(".hKicker")?.insertAdjacentHTML("beforeend",
      ` <span class="hPrivacyChip" data-privacy="${data.privacy}">${escapeHtml(t(`historyPrivacyChip_${data.privacy}`))}</span>`);
  }
  const matches = data.matches ?? [];
  historyListEl.innerHTML = locked
    ? `<li class="hPrivate"><span class="hPrivateIcon" aria-hidden="true"><svg viewBox="0 0 24 24"><rect x="5" y="10.5" width="14" height="10" rx="2.2"/><path d="M8.5 10.5V7.8a3.5 3.5 0 0 1 7 0v2.7"/><circle cx="12" cy="15.4" r="1.4"/></svg></span>` +
      `<b>${escapeHtml(t(data.private === "friends" ? "historyPrivateFriendsTitle" : "historyPrivateTitle"))}</b>` +
      `<small>${escapeHtml(t(data.private === "friends" ? "historyPrivateFriendsDesc" : "historyPrivateDesc"))}</small></li>`
    : matches.map((m, i) => historyMatchHtml(m, i, data.username)).join("");
  historyEmptyEl.hidden = locked || matches.length > 0;
  historyEmptyEl.textContent = kind === "all" ? t("historyEmpty") : t("historyEmptyFilter");
  historyBackButtonEl.hidden = isMe;
  setHistoryFilter(kind);
}

// ═══════════════════════════════════════════════════════════════════════════
// 관전 화면 (src/spectator.js가 매 프레임 model을 넘긴다)
// ═══════════════════════════════════════════════════════════════════════════
const spectateHudEl = el("spectateHud");
const spectateTagsEl = el("spectateTags");
const spectateScoreAEl = el("spectateScoreA");
const spectateScoreBEl = el("spectateScoreB");
const spectatePhaseEl = el("spectatePhase");
const spectateClockEl = el("spectateClock");
const spectateDelayEl = el("spectateDelay");
const spectateRosterAEl = el("spectateRosterA");
const spectateRosterBEl = el("spectateRosterB");
const spectateFeedEl = el("spectateFeed");
const spectateViewLabelEl = el("spectateViewLabel");
const spectateFocusNameEl = el("spectateFocusName");
const spectateFocusWeaponEl = el("spectateFocusWeapon");
const spectateEndEl = el("spectateEnd");
let spectateRosterKey = "";
let spectateLastScore = "";
const spectateTagPool = [];

function bindSpectateButton(id, callback) {
  el(id).addEventListener("click", (e) => {
    e.stopPropagation();
    callback();
  });
}
export function onSpectateExit(callback) {
  bindSpectateButton("spectateExitButton", callback);
  bindSpectateButton("spectateEndButton", callback);
}
export function onSpectatePrev(callback) { bindSpectateButton("spectatePrevButton", callback); }
export function onSpectateNext(callback) { bindSpectateButton("spectateNextButton", callback); }
export function onSpectateView(callback) { bindSpectateButton("spectateViewButton", callback); }

export function showSpectateHud(meta) {
  spectateHudEl.hidden = false;
  spectateEndEl.hidden = true;
  spectateFeedEl.innerHTML = "";
  spectateRosterKey = "";
  spectateLastScore = "";
  const n = meta?.teamSize ?? 1;
  const modeLabel = t(meta?.mode === "normal" ? "historyModeNormal" : "historyModeRanked", n);
  spectateDelayEl.textContent = `${modeLabel} · ${t("spectateDelay", Math.round(meta?.delay ?? 5))}`;
  spectateScoreAEl.textContent = "0";
  spectateScoreBEl.textContent = "0";
}

export function hideSpectateHud() {
  spectateHudEl.hidden = true;
  spectateTagsEl.innerHTML = "";
  spectateTagPool.length = 0;
}

function spectateRosterCard(p, followed) {
  return `<div class="specCard${p.alive ? "" : " dead"}${followed ? " followed" : ""}" data-name="${escapeHtml(p.username)}">
    <span class="specCardName">${nameHtml(p.username)}</span>
    <span class="specCardWeapon">${p.alive ? escapeHtml(p.weapon ? translateWeaponName(p.weapon) : "") : escapeHtml(t("spectateDead"))}</span>
    <span class="specHp"><i style="width: ${Math.max(0, Math.min(100, p.hp / CHARACTER.maxHP * 100)).toFixed(0)}%"></i></span>
  </div>`;
}

export function updateSpectateHud(model) {
  const scoreKey = `${model.a}:${model.b}`;
  if (scoreKey !== spectateLastScore) {
    // 점수가 오른 쪽 숫자가 한 번 튀어 오른다(style.css의 .specScore.bump).
    const [pa, pb] = spectateLastScore ? spectateLastScore.split(":").map(Number) : [model.a, model.b];
    spectateScoreAEl.textContent = String(model.a);
    spectateScoreBEl.textContent = String(model.b);
    for (const [elx, up] of [[spectateScoreAEl, model.a > pa], [spectateScoreBEl, model.b > pb]]) {
      if (!up) continue;
      elx.classList.remove("bump");
      void elx.offsetWidth;
      elx.classList.add("bump");
    }
    spectateLastScore = scoreKey;
  }
  const phases = t("spectatePhases") ?? {};
  spectatePhaseEl.textContent = model.phase === "countdown" && model.cd != null
    ? t("spectateCountdown", Math.ceil(model.cd))
    : phases[model.phase] ?? t("spectateConnecting");
  spectateClockEl.textContent = model.mt != null ? durationLabel(model.mt) || "0:00" : "";

  // 선수 카드 — 명단·생사·지금 보는 사람이 바뀔 때만 다시 그리고, 체력은 매번 너비만 고친다.
  const key = JSON.stringify(model.players.map((p) => [p.username, p.alive, p.weapon])) + model.followed;
  if (key !== spectateRosterKey) {
    spectateRosterKey = key;
    spectateRosterAEl.innerHTML = model.players.filter((p) => p.team === "A").map((p) => spectateRosterCard(p, p.username === model.followed)).join("");
    spectateRosterBEl.innerHTML = model.players.filter((p) => p.team === "B").map((p) => spectateRosterCard(p, p.username === model.followed)).join("");
  } else {
    for (const p of model.players) {
      const card = (p.team === "A" ? spectateRosterAEl : spectateRosterBEl).querySelector?.(`[data-name="${CSS.escape(p.username)}"] .specHp i`);
      if (card) card.style.width = `${Math.max(0, Math.min(100, p.hp / CHARACTER.maxHP * 100)).toFixed(0)}%`;
    }
  }
  const focus = model.players.find((p) => p.username === model.followed);
  spectateViewLabelEl.textContent = (t("spectateViews") ?? {})[model.view] ?? "";
  spectateFocusNameEl.textContent = model.view === "overview" ? "" : focus?.username ?? "";
  spectateFocusNameEl.dataset.team = focus?.team ?? "";
  spectateFocusWeaponEl.textContent = model.view !== "overview" && focus?.weapon ? translateWeaponName(focus.weapon) : "";
}

// 머리 위 이름표 — 같은 div를 다시 쓴다(매 프레임 만들고 지우지 않게).
export function updateSpectateTags(tags) {
  while (spectateTagPool.length < tags.length) {
    const d = document.createElement("div");
    d.className = "specTag";
    d.innerHTML = '<span class="specTagName"></span><span class="specTagHp"><i></i></span>';
    spectateTagsEl.appendChild(d);
    spectateTagPool.push(d);
  }
  spectateTagPool.forEach((d, i) => {
    const tag = tags[i];
    if (!tag) {
      d.hidden = true;
      return;
    }
    d.hidden = false;
    d.dataset.team = tag.team;
    d.classList.toggle("followed", tag.followed);
    // 멀수록 작게 — 너무 작아지면 안 읽히니 하한을 둔다.
    const scale = Math.max(0.62, Math.min(1, 18 / Math.max(1, tag.dist)));
    d.style.transform = `translate(${tag.x.toFixed(0)}px, ${tag.y.toFixed(0)}px) translate(-50%, -100%) scale(${scale.toFixed(2)})`;
    const name = d.firstChild;
    const shown = displayName(tag.username); // 클럽 태그(src/clubTag.js) — 매 프레임 부르지만 아는 이름은 바로 돌려준다
    if (name.textContent !== shown) name.textContent = shown;
    d.lastChild.firstChild.style.width = `${Math.max(0, Math.min(100, tag.hp / CHARACTER.maxHP * 100)).toFixed(0)}%`;
  });
}

// 처치 기록 — 위에서부터 쌓이고 6초 뒤 사라진다(최대 5줄).
export function addSpectateFeed({ killer, killerTeam, victim, victimTeam, weapon }) {
  const li = document.createElement("li");
  li.className = "specFeedRow";
  li.innerHTML = (killer
    ? `<span class="specFeedName" data-team="${killerTeam ?? ""}">${nameHtml(killer)}</span>` +
      `<span class="specFeedWeapon">${escapeHtml(weapon ? translateWeaponName(weapon) : "")}</span>`
    : "") +
    '<span class="specFeedArrow" aria-hidden="true">✕</span>' +
    `<span class="specFeedName" data-team="${victimTeam ?? ""}">${nameHtml(victim)}</span>`;
  spectateFeedEl.prepend(li);
  while (spectateFeedEl.children.length > 5) spectateFeedEl.lastElementChild.remove();
  setTimeout(() => li.classList.add("out"), 5400);
  setTimeout(() => li.remove(), 6000);
}

// 매치 종료 카드 — 이긴 팀·스코어·끝난 이유. result: 서버의 spectate_end + teams.
export function showSpectateEnd(result) {
  spectateEndEl.hidden = false;
  const a = result.a ?? 0, b = result.b ?? 0;
  const winner = result.winner ?? (a === b ? "draw" : a > b ? "A" : "B");
  spectateEndEl.dataset.winner = winner;
  el("spectateEndTitle").textContent = winner === "draw" ? t("spectateEndDraw") : t("spectateEndWin", winner === "A" ? "RED" : "BLUE");
  el("spectateEndScore").innerHTML = `<b class="a">${a}</b><span>:</span><b class="b">${b}</b>`;
  const sub = result.reason === "timeout" ? t("spectateEndTimeout")
    : (result.reason === "left" || result.reason === "forfeit") && result.leaver ? t("spectateEndLeft", result.leaver) : "";
  el("spectateEndSub").textContent = sub;
}

export function showSpectateLost() {
  spectateEndEl.hidden = false;
  spectateEndEl.dataset.winner = "lost";
  el("spectateEndTitle").textContent = t("spectateLost");
  el("spectateEndScore").innerHTML = "";
  el("spectateEndSub").textContent = "";
}

// ── 조준점 꾸미기(사용자 요청 — "조준경 꾸미기", 0. 설계/2. 게임 시스템.md "조준점 꾸미기") ─────────────────────────
// 설정의 "조준점" 탭. 고르면 그 자리에서 화면 가운데 조준점(#crosshair)과 미리보기 세 칸(밝은 곳 · 어두운 곳 · 4배)이 함께 바뀐다.
// 값은 이 브라우저에 남는다(src/crosshair.js).
const crosshairEl = el("crosshair");
applyCrosshair(crosshairEl);
const chShapesEl = el("chShapes");
const chSwatchesEl = el("chSwatches");
const chColorInputEl = el("chColorInput");
const CH_SLIDERS = ["length", "thickness", "gap", "outline", "opacity"];
// 모양마다 쓰지 않는 칸 — 흐리게 둔다(점은 길이 · 틈 · 가운데 점이 없다).
const CH_UNUSED = { dot: ["length", "gap", "centerDot"], circle: [], cross: [], tee: [], chevron: [] };

function chValueText(key, v) {
  if (key === "opacity") return `${v}%`;
  if (key === "outline" && v === 0) return t("crosshairOff");
  return `${v}px`;
}

function paintCrosshair() {
  const cfg = getCrosshair();
  applyCrosshair(crosshairEl, cfg);
  for (const slot of document.querySelectorAll("[data-ch-preview]")) {
    slot.innerHTML = crosshairSvg(cfg, Number(slot.dataset.chPreview));
    slot.style.opacity = String(cfg.opacity / 100);
  }
}

function renderCrosshairSettings() {
  const cfg = getCrosshair();
  const names = t("crosshairShapes");
  chShapesEl.innerHTML = CROSSHAIR.shapes.map((shape) => {
    // 모양 단추의 그림은 지금 색 · 두께로, 크기만 단추에 맞춘다.
    const sample = { ...cfg, shape, length: 6, gap: shape === "circle" ? 2 : 2, outline: Math.min(cfg.outline, 1), centerDot: false, thickness: Math.min(cfg.thickness, 3) };
    return `<button type="button" class="chShape${cfg.shape === shape ? " active" : ""}" data-shape="${shape}">` +
      `<span class="chShapeArt">${crosshairSvg(sample, 2)}</span><span>${escapeHtml(names?.[shape] ?? shape)}</span></button>`;
  }).join("");
  chSwatchesEl.innerHTML = CROSSHAIR.colors.map((color) =>
    `<button type="button" class="chSwatch${cfg.color === color ? " active" : ""}" data-color="${color}" style="--sw:${color}" aria-label="${color}"></button>`).join("");
  chColorInputEl.value = cfg.color;
  chColorInputEl.closest(".chCustom").classList.toggle("active", !CROSSHAIR.colors.includes(cfg.color));
  for (const key of CH_SLIDERS) {
    const spec = CROSSHAIR[key];
    const input = document.querySelector(`input[data-ch="${key}"]`);
    input.min = spec.min;
    input.max = spec.max;
    input.step = spec.step;
    input.value = cfg[key];
    input.style.setProperty("--fill", `${((cfg[key] - spec.min) / (spec.max - spec.min)) * 100}%`);
    el(`${input.id}Value`).textContent = chValueText(key, cfg[key]);
  }
  for (const box of document.querySelectorAll("[data-ch-toggle]")) {
    const on = Boolean(cfg[box.dataset.chToggle]);
    for (const btn of box.querySelectorAll(".chToggleBtn")) btn.classList.toggle("active", (btn.dataset.value === "on") === on);
  }
  const unused = CH_UNUSED[cfg.shape] ?? [];
  for (const row of document.querySelectorAll("[data-ch-row]")) row.classList.toggle("chUnused", unused.includes(row.dataset.chRow));
  paintCrosshair();
}

function changeCrosshair(patch) {
  setCrosshair(patch);
  renderCrosshairSettings();
}

chShapesEl.addEventListener("click", (e) => {
  const btn = e.target.closest(".chShape");
  if (!btn) return;
  e.stopPropagation();
  changeCrosshair({ shape: btn.dataset.shape });
});
chSwatchesEl.addEventListener("click", (e) => {
  const btn = e.target.closest(".chSwatch");
  if (!btn) return;
  e.stopPropagation();
  changeCrosshair({ color: btn.dataset.color });
});
chColorInputEl.addEventListener("input", () => changeCrosshair({ color: chColorInputEl.value }));
chColorInputEl.addEventListener("click", (e) => e.stopPropagation());
for (const key of CH_SLIDERS) {
  const input = document.querySelector(`input[data-ch="${key}"]`);
  input.addEventListener("input", () => changeCrosshair({ [key]: Number(input.value) }));
  input.addEventListener("click", (e) => e.stopPropagation());
}
for (const box of document.querySelectorAll("[data-ch-toggle]")) {
  box.addEventListener("click", (e) => {
    const btn = e.target.closest(".chToggleBtn");
    if (!btn) return;
    e.stopPropagation();
    changeCrosshair({ [box.dataset.chToggle]: btn.dataset.value === "on" });
  });
}
el("chResetButton").addEventListener("click", (e) => {
  e.stopPropagation();
  resetCrosshair();
  renderCrosshairSettings();
});

// ── 업적과 칭호(사용자 요청 — "업적과 칭호 만들어줘", 0. 설계/21. 업적과 칭호.md) ──────────────────────────────────
// 업적 창(업적 칸 · 칭호 칸), 프로필의 업적 칸과 칭호 단추, 계정 줄의 칭호 · 업적 배지, 달성 알림, 그리고 매치 명단 · 상세
// 정보(V)의 칭호. 모든 그림은 profile.achievementStatus()만 보고 그린다 — 세기와 판단은 profile.js가 한다.
const ACH_ROMAN = ["Ⅰ", "Ⅱ", "Ⅲ", "Ⅳ", "Ⅴ", "Ⅵ", "Ⅶ", "Ⅷ"];
// 단계 메달 색 — 동 · 은 · 금 · 백금 · 다이아(설계 결정).
const ACH_MEDAL = ["#d08a4e", "#cfd8e4", "#ffd166", "#7fe3ff", "#d79bff"];
const ACH_CAT_ICONS = {
  combat: '<path d="M5 19 19 5M14.5 5H19v4.5M9 15l-2.5 2.5M6.6 13.4l4 4"/>',
  rank: '<path d="M12 3.2 19 7v5.2c0 4.1-3 7.2-7 8.6-4-1.4-7-4.5-7-8.6V7z"/><path d="m9 12 2.2 2.2L15.5 10"/>',
  growth: '<path d="M4 18.5 9.5 13l3.5 3.5L20 9.5"/><path d="M15 9.5h5v5"/>',
  collection: '<rect x="4" y="4" width="7" height="7" rx="1.6"/><rect x="13" y="4" width="7" height="7" rx="1.6"/><rect x="4" y="13" width="7" height="7" rx="1.6"/><rect x="13" y="13" width="7" height="7" rx="1.6"/>',
  weapon: '<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2.2"/><path d="M12 2.5v4M12 17.5v4M2.5 12h4M17.5 12h4"/>',
};
const achIcon = (cat) => `<svg viewBox="0 0 24 24" aria-hidden="true">${ACH_CAT_ICONS[cat] ?? ""}</svg>`;

const achievementScreenEl = el("achievementScreen");
const achListEl = el("achList");
const achTitlesEl = el("achTitles");
const achFramesEl = el("achFrames");
const achCatsEl = el("achCats");
let achNow = null; // 마지막으로 그린 상태
let achTab = "list";
let achCat = "all";
let onTitlePick = null;
let onFramePick = null;
let onAchievementOpen = null;

export function onTitleEquip(callback) {
  onTitlePick = callback;
}
// 테두리 칸에서 테두리를 골랐다(""이면 떼기) — main.js가 profile.equipFrame을 부른다.
export function onFrameEquip(callback) {
  onFramePick = callback;
}
// 계정 줄의 업적 단추 · 프로필의 칭호 단추 · "모든 업적" — main.js가 상태를 넘겨 창을 연다(tab: "list" | "titles").
export function onAchievementScreenOpen(callback) {
  onAchievementOpen = callback;
}

function titleName(id) {
  // 시즌 칭호("s1elite")는 이름을 만들어 쓴다 — "시즌 1 엘리트".
  const season = parseSeasonId(id);
  if (season) return t("seasonTitleName", season.season, season.honor);
  return t("titleNames")?.[id] ?? id;
}

// 칭호 칩 — 모르는 칭호(다른 버전이 보낸 것 등)면 빈 문자열.
export function titleChipHtml(id, extra = "") {
  const title = titleById(id);
  if (!title) return "";
  return `<span class="titleChip${extra ? ` ${extra}` : ""}" data-rarity="${title.rarity}">${escapeHtml(titleName(id))}</span>`;
}

// 랭크 번호 → 이름(업적 "랭크 등반"의 단계가 랭크 번호다).
function rankNameByIndex(index) {
  const tier = RANK_TIERS.find((x) => x.rankIndex === index);
  return tier ? translateRankLabel(tier.rank) : String(index);
}

function achName(id) {
  // 무기 업적은 무기 이름으로 만든다 — "칼 숙련".
  const weapon = achievementById(id)?.weapon;
  if (weapon) return t("achWeaponName", translateWeaponName(weapon));
  return t("achNames")?.[id] ?? id;
}

// 단계 하나의 설명 — "적 1,000명 처치"처럼. 랭크 등반은 랭크 이름이 들어간다.
function achDesc(id, need) {
  const weapon = achievementById(id)?.weapon;
  if (weapon) {
    // 무기 업적 — 그 무기를 세는 기준(처치 · 쓴 횟수 · 묶은 횟수 …)에 맞는 문장.
    const fn = t("achWeaponDesc")?.[progressKind(weapon)] ?? t("achWeaponDesc")?.kills;
    return typeof fn === "function" ? fn(translateWeaponName(weapon), need.toLocaleString()) : need.toLocaleString();
  }
  const fn = t("achDesc")?.[id];
  const value = id === "maxRank" ? rankNameByIndex(need) : need.toLocaleString();
  return typeof fn === "function" ? fn(value) : String(value);
}

function achValueText(a, v) {
  return a.id === "maxRank" ? rankNameByIndex(v) : v.toLocaleString();
}

function medalSvg(tier) {
  const color = tier > 0 ? ACH_MEDAL[Math.min(tier, ACH_MEDAL.length) - 1] : "#4a5262";
  return `<svg viewBox="0 0 48 52" aria-hidden="true"><defs><linearGradient id="achm${tier}" x1="0" y1="0" x2="1" y2="1">` +
    `<stop offset="0" stop-color="#fff" stop-opacity="0.55"/><stop offset="0.45" stop-color="${color}" stop-opacity="1"/><stop offset="1" stop-color="#000" stop-opacity="0.35"/></linearGradient></defs>` +
    `<path d="M24 2 44 13v24L24 50 4 37V13z" fill="${color}"/><path d="M24 2 44 13v24L24 50 4 37V13z" fill="url(#achm${tier})" opacity="0.9"/>` +
    `<path d="M24 7.5 39.5 16v19L24 44.5 8.5 35V16z" fill="none" stroke="#000" stroke-opacity="0.28" stroke-width="1.6"/></svg>`;
}

// 칭호가 걸린 다음 단계(지금 깬 단계 뒤로 가장 가까운).
function nextTitleOf(a, status) {
  return status.titles.find((title) => title.achId === a.id && title.tier > a.earned) ?? null;
}

function achCardHtml(a, status, i) {
  const total = a.tiers.length;
  const complete = a.earned >= total;
  const nextIdx = complete ? total - 1 : a.earned;
  const need = a.tiers[nextIdx];
  const pct = complete ? 100 : Math.max(0, Math.min(100, (a.value / need) * 100));
  const isNew = a.earned > a.seen;
  const nextTitle = nextTitleOf(a, status);
  const pips = a.tiers.map((n, k) => {
    const hasTitle = status.titles.some((title) => title.achId === a.id && title.tier === k + 1);
    return `<i class="${k < a.earned ? "on" : ""}${hasTitle ? " hasTitle" : ""}" style="--pc:${ACH_MEDAL[Math.min(k, ACH_MEDAL.length - 1)]}" title="${ACH_ROMAN[k]} · ${escapeHtml(achDesc(a.id, n))}"></i>`;
  }).join("");
  const earnedTitles = status.titles.filter((title) => title.achId === a.id && title.earned);
  return `
    <article class="achCard${complete ? " complete" : ""}${isNew ? " new" : ""}${a.earned ? "" : " none"}" style="--i:${i};--medal:${a.earned ? ACH_MEDAL[Math.min(a.earned, ACH_MEDAL.length) - 1] : "#59627a"}">
      <div class="achMedal">${medalSvg(a.earned)}<b>${a.earned ? ACH_ROMAN[a.earned - 1] : ""}</b><span class="achCatIcon">${achIcon(a.cat)}</span></div>
      <div class="achInfo">
        <div class="achNameRow"><b class="achName">${escapeHtml(achName(a.id))}</b>${isNew ? `<em class="achNew">NEW</em>` : ""}<span class="achPips">${pips}</span></div>
        <p class="achDesc">${escapeHtml(achDesc(a.id, need))}</p>
        <div class="achBar"><i style="width:${pct.toFixed(1)}%"></i></div>
        <div class="achMeta">
          <span class="achCount">${complete ? escapeHtml(t("achComplete")) : `${escapeHtml(achValueText(a, a.value))} <small>/ ${escapeHtml(achValueText(a, need))}</small>`}</span>
          ${complete ? "" : `<span class="achReward"><span class="achPts">+${tierPoints(nextIdx + 1)}</span><span class="achGems">${gemPriceHtml(`+${tierGems(nextIdx + 1)}`)}</span></span>`}
        </div>
        ${nextTitle || earnedTitles.length ? `<div class="achRewards">${earnedTitles.map((title) => titleChipHtml(title.id, "small")).join("")}${nextTitle ? `<span class="achNextTitle">${escapeHtml(t("achTitleAt", ACH_ROMAN[nextTitle.tier - 1]))} ${titleChipHtml(nextTitle.id, "small locked")}</span>` : ""}</div>` : ""}
      </div>
    </article>`;
}

function renderAchievementScreen() {
  const status = achNow;
  if (!status) return;
  const pct = status.maxPoints ? (status.points / status.maxPoints) * 100 : 0;
  el("achSummary").innerHTML =
    `<div class="achSumPts"><b>${status.points.toLocaleString()}</b><small>/ ${status.maxPoints.toLocaleString()} ${escapeHtml(t("achPoints"))}</small></div>` +
    `<div class="achSumBar"><i style="width:${pct.toFixed(1)}%"></i></div>` +
    `<div class="achSumTiers">${escapeHtml(t("achTiersDone", status.tiers, status.totalTiers))}</div>`;
  for (const tab of document.querySelectorAll(".achTab")) tab.classList.toggle("active", tab.dataset.achTab === achTab);
  achListEl.hidden = achTab !== "list";
  achTitlesEl.hidden = achTab !== "titles";
  achFramesEl.hidden = achTab !== "frames";
  achCatsEl.hidden = achTab !== "list";
  const cats = ["all", ...ACHIEVEMENT_CATS];
  const catNames = t("achCats") ?? {};
  achCatsEl.innerHTML = cats.map((cat) => {
    const list = cat === "all" ? status.list : status.list.filter((a) => a.cat === cat);
    const fresh = list.some((a) => a.earned > a.seen);
    return `<button type="button" class="achCat${achCat === cat ? " active" : ""}${fresh ? " fresh" : ""}" data-cat="${cat}">${cat === "all" ? "" : achIcon(cat)}<span>${escapeHtml(catNames[cat] ?? cat)}</span></button>`;
  }).join("");
  if (achTab === "list") {
    const list = achCat === "all" ? status.list : status.list.filter((a) => a.cat === achCat);
    achListEl.innerHTML = list.map((a, i) => achCardHtml(a, status, i)).join("");
  } else if (achTab === "frames") {
    renderFrameTab(status);
  } else {
    const seasonal = status.seasonTitles ?? [];
    const owned = status.titles.filter((title) => title.earned).length + seasonal.filter((x) => x.earned).length;
    // 시즌 칭호(프로 · 엘리트)가 맨 앞 — 가진 시즌 것 + 이번 시즌 것(못 가졌으면 잠김).
    const seasonCards = seasonal.map((title, i) => {
      const equipped = status.title === title.id;
      return `<button type="button" class="achTitleCard seasonal${equipped ? " equipped" : ""}${title.earned ? "" : " locked"}" data-title="${title.id}" data-rarity="${title.rarity}" style="--i:${i}"${title.earned ? "" : " disabled"}>` +
        `${titleChipHtml(title.id, "big")}<span class="achTitleFrom">${escapeHtml(t("seasonItemFrom", title.season, title.honor))}</span>` +
        `<span class="achTitleState">${escapeHtml(equipped ? t("achTitleEquipped") : title.earned ? t("achTitleEquip") : t("achTitleLocked"))}</span></button>`;
    }).join("");
    const cards = seasonCards + status.titles.map((title, i) => {
      const equipped = status.title === title.id;
      const from = `${achName(title.achId)} ${ACH_ROMAN[title.tier - 1]} — ${achDesc(title.achId, achievementById(title.achId).tiers[title.tier - 1])}`;
      return `<button type="button" class="achTitleCard${equipped ? " equipped" : ""}${title.earned ? "" : " locked"}" data-title="${title.id}" data-rarity="${title.rarity}" style="--i:${i}"${title.earned ? "" : " disabled"}>` +
        `${titleChipHtml(title.id, "big")}<span class="achTitleFrom">${escapeHtml(from)}</span>` +
        `<span class="achTitleState">${escapeHtml(equipped ? t("achTitleEquipped") : title.earned ? t("achTitleEquip") : t("achTitleLocked"))}</span></button>`;
    }).join("");
    achTitlesEl.innerHTML =
      `<p class="achTitlesHead">${escapeHtml(t("achTitlesOwned", owned, status.titles.length + seasonal.length))}</p>` +
      `<div class="achTitleGrid">` +
      `<button type="button" class="achTitleCard none${status.title ? "" : " equipped"}" data-title="">` +
      `<span class="titleChip big none">${escapeHtml(t("achNoTitle"))}</span><span class="achTitleFrom">${escapeHtml(t("achNoTitleDesc"))}</span>` +
      `<span class="achTitleState">${escapeHtml(status.title ? t("achTitleEquip") : t("achTitleEquipped"))}</span></button>` +
      cards + `</div>`;
  }
}

// 테두리 칸 — "테두리 없음" + 시즌 프로 · 엘리트 테두리(가진 시즌 것 + 이번 시즌 것). 카드마다 내 아바타에 그 테두리를 둘러 보여 준다.
function renderFrameTab(status) {
  const name = authUsername ?? "";
  const initial = [...name][0]?.toUpperCase() ?? "?";
  const hue = hueOf(name);
  const preview = (frameId) =>
    `<span class="lbAvatar big achFramePreview${frameId ? " framed" : ""}" style="--hue: ${hue}" aria-hidden="true">${escapeHtml(initial)}${frameHtml(frameId)}</span>`;
  const items = status.seasonTitles ?? [];
  const owned = items.filter((x) => x.earned).length;
  const cards = items.map((item, i) => {
    const equipped = status.frame === item.id;
    return `<button type="button" class="achTitleCard achFrameCard${equipped ? " equipped" : ""}${item.earned ? "" : " locked"}" data-frame="${item.id}" data-rarity="${item.rarity}" style="--i:${i + 1}"${item.earned ? "" : " disabled"}>` +
      `${preview(item.id)}<b class="achFrameName">${escapeHtml(t("seasonFrameName", item.season, item.honor))}</b>` +
      `<span class="achTitleFrom">${escapeHtml(t("seasonItemFrom", item.season, item.honor))}</span>` +
      `<span class="achTitleState">${escapeHtml(equipped ? t("achTitleEquipped") : item.earned ? t("achTitleEquip") : t("achTitleLocked"))}</span></button>`;
  }).join("");
  achFramesEl.innerHTML =
    `<p class="achTitlesHead">${escapeHtml(t("achFramesOwned", owned, items.length))}</p>` +
    `<div class="achTitleGrid achFrameGrid">` +
    `<button type="button" class="achTitleCard achFrameCard none${status.frame ? "" : " equipped"}" data-frame="">` +
    `${preview("")}<b class="achFrameName">${escapeHtml(t("achNoFrame"))}</b><span class="achTitleFrom">${escapeHtml(t("achNoFrameDesc"))}</span>` +
    `<span class="achTitleState">${escapeHtml(status.frame ? t("achTitleEquip") : t("achTitleEquipped"))}</span></button>` +
    cards + `</div>` +
    (items.length ? "" : `<p class="achFrameEmpty">${escapeHtml(t("achFramesEmpty"))}</p>`);
}

export function showAchievementScreen(status, { tab } = {}) {
  achNow = status;
  if (tab) achTab = tab;
  renderAchievementScreen();
  achievementScreenEl.hidden = false;
  el("achBody").scrollTop = 0;
}

// 칭호를 바꾼 뒤 등 — 열려 있으면 새 상태로 다시 그린다(NEW 표시는 연 순간의 것을 그대로 둔다).
export function refreshAchievementScreen(status) {
  if (achievementScreenEl.hidden) return;
  const seenBefore = achNow ? Object.fromEntries(achNow.list.map((a) => [a.id, a.seen])) : null;
  achNow = seenBefore ? { ...status, list: status.list.map((a) => ({ ...a, seen: seenBefore[a.id] ?? a.seen })) } : status;
  renderAchievementScreen();
}

export function hideAchievementScreen() {
  achievementScreenEl.hidden = true;
}

el("achievementCloseButton").addEventListener("click", (e) => {
  e.stopPropagation();
  hideAchievementScreen();
});
achievementScreenEl.addEventListener("click", (e) => {
  e.stopPropagation();
  if (e.target === achievementScreenEl) hideAchievementScreen();
});
document.addEventListener("keydown", (e) => {
  if (e.code === "Escape" && !achievementScreenEl.hidden) {
    e.stopPropagation();
    hideAchievementScreen();
  }
}, true);
for (const tab of document.querySelectorAll(".achTab")) {
  tab.addEventListener("click", (e) => {
    e.stopPropagation();
    achTab = tab.dataset.achTab;
    renderAchievementScreen();
    el("achBody").scrollTop = 0;
  });
}
achCatsEl.addEventListener("click", (e) => {
  const btn = e.target.closest(".achCat");
  if (!btn) return;
  e.stopPropagation();
  achCat = btn.dataset.cat;
  renderAchievementScreen();
});
achTitlesEl.addEventListener("click", (e) => {
  const btn = e.target.closest(".achTitleCard");
  if (!btn || btn.disabled) return;
  e.stopPropagation();
  onTitlePick?.(btn.dataset.title);
});
achFramesEl.addEventListener("click", (e) => {
  const btn = e.target.closest(".achFrameCard");
  if (!btn || btn.disabled) return;
  e.stopPropagation();
  onFramePick?.(btn.dataset.frame);
});
// 프로필의 아바타를 누르면 테두리 칸이 열린다.
profileAvatarEl.parentElement.addEventListener("click", (e) => {
  e.stopPropagation();
  onAchievementOpen?.("frames");
});
el("achievementButton").addEventListener("click", (e) => {
  e.stopPropagation();
  onAchievementOpen?.("list");
});
el("profileTitleButton").addEventListener("click", (e) => {
  e.stopPropagation();
  onAchievementOpen?.("titles");
});
el("profileAchievements").addEventListener("click", (e) => {
  if (!e.target.closest(".pfAchAll, .pfAchRow")) return;
  e.stopPropagation();
  onAchievementOpen?.("list");
});

// 계정 줄 — 이름 옆 칭호, 업적 단추의 NEW 배지. syncProfileUI가 부른다.
function syncAchievementBar(profile) {
  const chip = el("authUserTitle");
  const id = profile.title;
  chip.hidden = !id;
  chip.dataset.rarity = titleById(id)?.rarity ?? "";
  chip.textContent = id ? titleName(id) : "";
  const badge = el("achievementBadge");
  const n = profile.achievementUnseen;
  badge.hidden = n <= 0;
  badge.textContent = n > 99 ? "99+" : String(n);
}

// 프로필 — 이름 아래 칭호 단추, 업적 칸(점수 · 깬 단계 · 곧 깰 업적 셋).
function renderProfileAchievements(profile) {
  const status = profile.achievementStatus();
  const btn = el("profileTitleButton");
  btn.innerHTML = status.title
    ? `${titleChipHtml(status.title)}<span class="pfTitleEdit">${escapeHtml(t("achChangeTitle"))}</span>`
    : `<span class="pfTitleAdd">+ ${escapeHtml(t("achAddTitle"))}</span>`;
  const near = status.list
    .filter((a) => a.earned < a.tiers.length)
    .map((a) => ({ a, ratio: a.value / a.tiers[a.earned] }))
    .sort((x, y) => y.ratio - x.ratio)
    .slice(0, 3);
  const pct = status.maxPoints ? (status.points / status.maxPoints) * 100 : 0;
  el("profileAchievements").innerHTML =
    `<div class="pfAchHead"><div class="pfAchPts"><b>${status.points.toLocaleString()}</b><small>${escapeHtml(t("achPoints"))}</small></div>` +
    `<div class="pfAchSum"><span>${escapeHtml(t("achTiersDone", status.tiers, status.totalTiers))}</span><span class="pfBar"><i style="width:${pct.toFixed(1)}%;--c:#ffd166"></i></span>` +
    `<span>${escapeHtml(t("achTitlesOwned", status.titles.filter((x) => x.earned).length + (status.seasonTitles ?? []).filter((x) => x.earned).length, status.titles.length + (status.seasonTitles ?? []).length))}</span></div>` +
    `<button type="button" class="pfAchAll">${escapeHtml(t("achSeeAll"))}${status.unseen ? `<em class="achNew">NEW ${status.unseen}</em>` : ""}</button></div>` +
    `<div class="pfAchNear">${near.map(({ a, ratio }) => {
      const need = a.tiers[a.earned];
      return `<button type="button" class="pfAchRow" style="--medal:${ACH_MEDAL[Math.min(a.earned, ACH_MEDAL.length - 1)]}">` +
        `<span class="pfAchIcon">${achIcon(a.cat)}</span><span class="pfAchText"><b>${escapeHtml(achName(a.id))} ${ACH_ROMAN[a.earned]}</b><small>${escapeHtml(achDesc(a.id, need))}</small></span>` +
        `<span class="pfAchBar"><i style="width:${Math.min(100, ratio * 100).toFixed(1)}%"></i></span>` +
        `<span class="pfAchVal">${escapeHtml(achValueText(a, a.value))} / ${escapeHtml(achValueText(a, need))}</span></button>`;
    }).join("")}</div>`;
}

// ── 업적 달성 알림 — 위쪽 가운데에 하나씩(3.4초). 칭호가 함께 열린 단계면 칭호도 보인다. ──
const achToastEl = el("achToast");
const achToastQueue = [];
let achToastTimer = 0;

export function queueAchievementToasts(notices) {
  achToastQueue.push(...notices);
  if (!achToastTimer) nextAchievementToast();
}

function nextAchievementToast() {
  const n = achToastQueue.shift();
  if (!n) {
    achToastTimer = 0;
    achToastEl.hidden = true;
    return;
  }
  const def = achievementById(n.id);
  if (!def) {
    nextAchievementToast();
    return;
  }
  const title = TITLES.find((x) => x.achId === n.id && x.tier === n.tier);
  const color = ACH_MEDAL[Math.min(n.tier, ACH_MEDAL.length) - 1];
  achToastEl.style.setProperty("--medal", color);
  achToastEl.innerHTML =
    `<div class="achToastMedal">${medalSvg(n.tier)}<b>${ACH_ROMAN[n.tier - 1]}</b></div>` +
    `<div class="achToastText"><span class="achToastEyebrow">${escapeHtml(t("achUnlocked"))} <em>+${tierPoints(n.tier)}</em><span class="achToastGems">${gemPriceHtml(`+${tierGems(n.tier)}`)}</span></span>` +
    `<b>${escapeHtml(achName(n.id))} ${ACH_ROMAN[n.tier - 1]}</b><small>${escapeHtml(achDesc(n.id, def.tiers[n.tier - 1]))}</small>` +
    `${title ? `<span class="achToastTitle">${escapeHtml(t("achTitleUnlocked"))} ${titleChipHtml(title.id, "small")}</span>` : ""}</div>`;
  achToastEl.hidden = false;
  achToastEl.classList.remove("show");
  void achToastEl.offsetWidth;
  achToastEl.classList.add("show");
  playAchievement(n.tier, Boolean(title));
  achToastTimer = setTimeout(nextAchievementToast, 3400);
}

window.addEventListener("duels:languagechange", () => {
  if (!settingsScreenEl.hidden) renderCrosshairSettings();
  if (!achievementScreenEl.hidden) renderAchievementScreen();
});

// 프로필 창이 열려 있으면 칭호 단추 · 업적 칸만 다시 그린다(칭호를 바꾸거나 업적 창을 연 뒤).
export function refreshProfileAchievements(profile) {
  if (!profileScreenEl.hidden) renderProfileAchievements(profile);
}

// 시작 메뉴 상점 단추의 ♥ 배지 — 오늘의 상점에 찜한 스킨이 올랐고 아직 상점을 열어 보지 않았을 때(0. 설계/20. 일일 스킨 상점.md "찜하기").
function syncWishBadge(profile) {
  const badge = el("skinShopWishBadge");
  const st = profile.dailyShopStatus();
  const show = st.wishedToday > 0 && !st.wishSeen;
  badge.hidden = !show;
  badge.innerHTML = show ? `${HEART_SVG}${st.wishedToday}` : "";
  badge.title = show ? t("wishBadgeTitle") : "";
}
