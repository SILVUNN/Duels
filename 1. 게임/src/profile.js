// 성장·경제 시스템: 레벨/경험치, 보석, 무기 잠금 해제, 일일 퀘스트 진행도.
// 로그인 계정에 연결해 서버(3. 서버/server.py)에 저장한다 — 예전엔 브라우저 localStorage에
// 저장해 기기·브라우저마다 따로 놀았지만, 이제 같은 계정으로 로그인하면 어디서든 이어진다
// (0. 설계/7. 경제 시스템.md "저장" 참고). 레벨/경험치/보석 계산 자체는 지금도 이 파일이
// (즉 클라이언트가) 하고, 서버는 로그인한 계정에 최종 상태를 그대로 저장만 한다.

import { LEVEL, WEAPONS, DAILY_QUESTS } from "./config.js";
import { saveProfile } from "./api.js";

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

// serverProfile: 로그인/회원가입/서버 조회로 받은 {level, exp, gems, unlockedWeapons, quests}.
export function createProfile(token, serverProfile) {
  const state = {
    level: serverProfile.level,
    exp: serverProfile.exp,
    gems: serverProfile.gems,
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

  // 상점(=시작 메뉴 무기 버튼)에서 무기를 산다. 보석이 모자라면 아무 것도 바꾸지 않고 false.
  function purchaseWeapon(weaponId) {
    if (isUnlocked(weaponId)) return true;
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
    return { leveledUp, level: state.level, expGained, gemsGained };
  }

  function addHeadshot() {
    bumpQuestProgress("headshots");
    save();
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
    isUnlocked,
    purchaseWeapon,
    addMatchResult,
    addHeadshot,
    questStatus,
    claimQuest,
  };
}
