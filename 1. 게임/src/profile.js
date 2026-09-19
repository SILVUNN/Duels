// 성장·경제 시스템: 레벨/경험치, 보석, 무기 잠금 해제, 일일 퀘스트 진행도.
// 서버가 없는 연습 모드 프로토타입이라 브라우저 localStorage에 저장한다 — 기기·브라우저별로
// 독립적이며 다른 기기와 동기화되지 않는다 (0. 설계/7. 경제 시스템.md "저장" 참고).

import { LEVEL, ECONOMY, DAILY_QUESTS, WEAPONS } from "./config.js";

const STORAGE_KEY = "duels.profile.v1";

function todayKey() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function defaultProfile() {
  return {
    level: 1,
    exp: 0,
    gems: ECONOMY.startingGems,
    unlockedWeapons: [],
    quests: { date: todayKey(), progress: {}, claimed: [] },
  };
}

// 레벨업 필요 경험치 = 현재 레벨 × 10 (3. 레벨 시스템.md)
function expToNext(level) {
  return level * LEVEL.expPerLevelStep;
}

export function createProfile() {
  const state = load();
  ensureDailyReset();

  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaultProfile();
      const parsed = JSON.parse(raw);
      // 예전 버전 저장분에 없던 필드가 있을 수 있으니 기본값과 얕게 병합한다.
      return {
        ...defaultProfile(),
        ...parsed,
        quests: { ...defaultProfile().quests, ...parsed.quests },
      };
    } catch {
      return defaultProfile();
    }
  }

  function save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // 저장 공간이 꽉 찼거나 프라이빗 모드 등으로 막힌 경우 — 진행 상황이 이번 세션
      // 밖으로 안 남을 뿐, 그것 때문에 게임 진행 자체를 막을 이유는 없다.
    }
  }

  // 로컬 날짜가 마지막 저장 시점과 다르면(자정을 넘겼으면) 오늘의 퀘스트를 초기화한다.
  function ensureDailyReset() {
    const today = todayKey();
    if (state.quests.date !== today) {
      state.quests = { date: today, progress: {}, claimed: [] };
      save();
    }
  }

  function addExp(amount) {
    state.exp += amount;
    let leveledUp = false;
    while (state.exp >= expToNext(state.level)) {
      state.exp -= expToNext(state.level);
      state.level++;
      leveledUp = true;
    }
    return leveledUp;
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
    const leveledUp = addExp(expGained);
    bumpQuestProgress("matches");
    if (won) bumpQuestProgress("wins");
    save();
    return { leveledUp, level: state.level, expGained };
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
