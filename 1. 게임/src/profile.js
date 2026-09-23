// 성장·경제 시스템: 레벨/경험치, 보석, 무기 잠금 해제, 일일 퀘스트 진행도.
// 로그인 계정에 연결해 서버(3. 서버/server.py)에 저장한다 — 예전엔 브라우저 localStorage에
// 저장해 기기·브라우저마다 따로 놀았지만, 이제 같은 계정으로 로그인하면 어디서든 이어진다
// (0. 설계/7. 경제 시스템.md "저장" 참고). 레벨/경험치/보석 계산 자체는 지금도 이 파일이
// (즉 클라이언트가) 하고, 서버는 로그인한 계정에 최종 상태를 그대로 저장만 한다.

import { LEVEL, WEAPONS, DAILY_QUESTS } from "./config.js";
import { saveProfile } from "./api.js";
import { getRankInfo, computeRankDelta, getRankProgress } from "./ranks.js";

// 레벨업 필요 경험치 = 현재 레벨 × 10 (3. 레벨 시스템.md)
function expToNext(level) {
  return level * LEVEL.expPerLevelStep;
}

// 일일 퀘스트는 한국 표준시(KST) 자정을 기준으로 초기화한다 — 기기의 시간대 설정과
// 무관하게 항상 같은 시각에 바뀌도록, 기기 로캘 대신 Asia/Seoul 타임존으로 직접 날짜를 뽑는다.
// 서버도 프로필을 불러오거나 저장할 때마다 같은 기준으로 한 번 더 검사한다(최종 판단은 서버
// 쪽 — 여러 기기·세션 사이 정합성 때문). 여기서는 로그인한 세션이 오래 열려 있는 동안에도
// 자정을 넘기면 바로 반영되도록 클라이언트에서도 확인한다.
function todayKeyKST() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul" }).format(new Date());
}

// 관리자 계정(사용자 지정) — 출시 예정 무기(강력 총·화염방사기 등 releaseAt이 있는 무기)를
// 다른 계정보다 먼저 상점에서 살 수 있다. 이 프로젝트의 다른 값들과 같은 클라이언트 신뢰
// 모델이라 서버가 따로 권한을 검증하지는 않는다.
const ADMIN_USERNAME = "wkjwjn";

// 관리자 계정은 랭크도 항상 최상위 듀얼이다(문서 미기재 — 사용자 확정). 4800이 듀얼의
// 시작 기준점(0. 설계/4. 랭크 시스템.md)이라 실제 rankPoints를 이 아래로 못 내려가게
// 바닥을 깐다 — 로그인할 때, 그리고 랭크전 결과를 반영할 때(패배로 깎이더라도) 둘 다.
const ADMIN_RANK_POINTS_FLOOR = 4800;

// 랭크전(1v1) 도중 이탈하면 다음 랭크전 큐 참가를 일정 시간 막는다(문서 미기재 — 사용자
// 확정): 1회차 5분, 2회차 30분, 3회차 1시간, 4회차부터는 계속 2시간. 연습 모드(봇) 이탈은
// 이 페널티와 무관하다.
const LEAVE_PENALTY_MS = [5, 30, 60].map((min) => min * 60 * 1000);
const LEAVE_PENALTY_MAX_MS = 120 * 60 * 1000;

function leavePenaltyDuration(leaveCount) {
  return LEAVE_PENALTY_MS[leaveCount - 1] ?? LEAVE_PENALTY_MAX_MS;
}

// serverProfile: 로그인/회원가입/서버 조회로 받은 {level, exp, gems, unlockedWeapons, quests}.
export function createProfile(token, username, serverProfile) {
  const state = {
    username,
    level: serverProfile.level,
    exp: serverProfile.exp,
    gems: serverProfile.gems,
    rankPoints: username === ADMIN_USERNAME
      ? Math.max(serverProfile.rankPoints ?? 0, ADMIN_RANK_POINTS_FLOOR)
      : serverProfile.rankPoints ?? 0, // 이 필드가 생기기 전 계정은 0으로 시작
    pvpLeaveCount: serverProfile.pvpLeaveCount ?? 0,
    pvpPenaltyUntil: serverProfile.pvpPenaltyUntil ?? 0,
    unlockedWeapons: [...serverProfile.unlockedWeapons],
    quests: {
      date: serverProfile.quests.date,
      progress: { ...serverProfile.quests.progress },
      claimed: [...serverProfile.quests.claimed],
    },
  };

  ensureDailyReset();

  // 서버 저장은 실패해도(네트워크 끊김 등) 게임 진행 자체를 막지 않는다 — 다음 변화가
  // 생길 때 상태를 통째로 다시 올려 보내므로, 그 사이에 새로고침만 하지 않으면 이어진다.
  function save() {
    saveProfile(token, state).catch(() => {});
  }

  function ensureDailyReset() {
    const today = todayKeyKST();
    if (state.quests.date !== today) {
      state.quests = { date: today, progress: {}, claimed: [] };
      save();
    }
  }

  function addExp(amount) {
    state.exp += amount;
    let levelsGained = 0;
    while (state.exp >= expToNext(state.level)) {
      state.exp -= expToNext(state.level);
      state.level++;
      levelsGained++;
    }
    const gemsGained = levelsGained * LEVEL.gemsPerLevelUp;
    if (gemsGained > 0) addGems(gemsGained);
    return { leveledUp: levelsGained > 0, gemsGained };
  }

  function addGems(amount) {
    state.gems += amount;
  }

  function trySpendGems(amount) {
    if (state.gems < amount) return false;
    state.gems -= amount;
    return true;
  }

  function isUnlocked(weaponId) {
    const def = WEAPONS[weaponId];
    if (!def?.price) return true; // 가격이 없으면 기본 무기
    return state.unlockedWeapons.includes(weaponId);
  }

  // 강력 총처럼 def.releaseAt(출시 시각)이 있는 무기가 아직 출시 전인지 — 클라이언트
  // 기기 시각 기준이다(이 프로젝트의 다른 값들과 같은 신뢰 모델, 치트 방지는 범위 밖).
  // releaseAt이 없는 무기는 항상 출시된 것으로 취급하고, 관리자 계정은 출시일과 무관하게
  // 항상 구매할 수 있다(사용자 확정).
  function isReleased(weaponId) {
    if (state.username === ADMIN_USERNAME) return true;
    const releaseAt = WEAPONS[weaponId]?.releaseAt;
    if (!releaseAt) return true;
    return Date.now() >= new Date(releaseAt).getTime();
  }

  // 상점(=시작 메뉴 무기 버튼)에서 무기를 산다. 보석이 모자라거나 아직 출시 전이면
  // 아무 것도 바꾸지 않고 false.
  function purchaseWeapon(weaponId) {
    if (isUnlocked(weaponId)) return true;
    if (!isReleased(weaponId)) return false;
    const def = WEAPONS[weaponId];
    if (!trySpendGems(def.price)) return false;
    state.unlockedWeapons.push(weaponId);
    save();
    return true;
  }

  function bumpQuestProgress(track, amount = 1) {
    ensureDailyReset();
    state.quests.progress[track] = (state.quests.progress[track] ?? 0) + amount;
  }

  // 매치가 끝날 때마다 부른다 — 승패와 무관하게 경험치를 주고, "매치 플레이"/"매치 승리"
  // 퀘스트 진행도를 함께 올린다.
  function addMatchResult(won) {
    const expGained = won ? LEVEL.winExp : LEVEL.lossExp;
    const { leveledUp, gemsGained } = addExp(expGained);
    bumpQuestProgress("matches");
    if (won) bumpQuestProgress("wins");
    save();
    return { leveledUp, level: state.level, expGained, gemsGained, exp: state.exp, expToNext: expToNext(state.level) };
  }

  // 매치 도중 Esc로 이탈(교전 중일 때만 — main.js의 forfeitMatch 참고)하면 패배로 기록하되
  // 경험치는 0이다 — 끝까지 싸우고 진 것보다 더 가혹한 페널티를 둬서 이탈을 억제한다.
  // "매치 플레이" 퀘스트 진행도는 그대로 올라간다(실제로 매치가 진행되긴 했으므로).
  // isPvp(랭크전 도중 이탈)면 추가로 다음 대전 큐 참가를 일정 시간 막는다 — 연습 모드
  // 이탈은 이 페널티와 무관하다(사용자 확정).
  function addForfeitResult(isPvp) {
    bumpQuestProgress("matches");
    if (isPvp) {
      state.pvpLeaveCount += 1;
      state.pvpPenaltyUntil = Date.now() + leavePenaltyDuration(state.pvpLeaveCount);
    }
    save();
    return { leveledUp: false, level: state.level, expGained: 0, gemsGained: 0, exp: state.exp, expToNext: expToNext(state.level) };
  }

  function addHeadshot() {
    bumpQuestProgress("headshots");
    save();
  }

  // 1v1 대전(랭크전)이 끝날 때만 부른다 — 봇 연습 매치는 랭크 대상이 아니다. 상대 랭크
  // 포인트는 서버가 매칭 시점에 DB에서 직접 읽어 보내준 값이라 상대가 속일 수 없다
  // (2. 개발/3. 서버 기술 선택.md "실시간 대전" 절 참고). 0 아래로는 안 내려간다.
  function applyRankResult(won, opponentRankPoints) {
    const myTierIndex = getRankInfo(state.rankPoints).tierIndex;
    const opponentTierIndex = getRankInfo(opponentRankPoints).tierIndex;
    const delta = computeRankDelta(myTierIndex, opponentTierIndex, won);
    const floor = state.username === ADMIN_USERNAME ? ADMIN_RANK_POINTS_FLOOR : 0;
    state.rankPoints = Math.max(floor, state.rankPoints + delta);
    save();
    return { delta, rankPoints: state.rankPoints, label: getRankInfo(state.rankPoints).label };
  }

  // 퀘스트 목록 + 진행도 + 수령 가능 여부를 화면에 그대로 그릴 수 있는 형태로 돌려준다.
  function questStatus() {
    ensureDailyReset();
    return DAILY_QUESTS.map((q) => {
      const progress = Math.min(q.goal, state.quests.progress[q.track] ?? 0);
      return { ...q, progress, complete: progress >= q.goal, claimed: state.quests.claimed.includes(q.id) };
    });
  }

  function claimQuest(questId) {
    ensureDailyReset();
    const quest = DAILY_QUESTS.find((q) => q.id === questId);
    if (!quest || state.quests.claimed.includes(questId)) return false;
    if ((state.quests.progress[quest.track] ?? 0) < quest.goal) return false;
    state.quests.claimed.push(questId);
    addGems(quest.reward);
    save();
    return true;
  }

  return {
    get level() { return state.level; },
    get exp() { return state.exp; },
    get expToNext() { return expToNext(state.level); },
    get gems() { return state.gems; },
    get rankPoints() { return state.rankPoints; },
    get rankLabel() { return getRankInfo(state.rankPoints).label; },
    get rankProgress() { return getRankProgress(state.rankPoints); },
    get pvpPenaltyRemainingMs() { return Math.max(0, state.pvpPenaltyUntil - Date.now()); },
    isUnlocked,
    isReleased,
    purchaseWeapon,
    addMatchResult,
    addForfeitResult,
    applyRankResult,
    addHeadshot,
    questStatus,
    claimQuest,
  };
}
