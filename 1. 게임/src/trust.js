// 신뢰도(사용자 요청 — "랭크전에 신뢰도라는 거를 만들어서 이 신뢰도가 70 이하로 떨어지면
// 더 이상 랭크전을 못 돌리게 된다").
//
// 규칙의 원본은 `0. 설계/8. 신뢰도.md`다. 이 파일에는 **계산만** 둔다 — 프로필 상태를
// 들고 있는 쪽(profile.js)과 화면(ui.js), 그리고 참가를 막는 쪽(main.js)이 모두 여기서
// 같은 함수를 불러 쓰도록 떼어 뒀다. 기준치를 두 곳에 적어 두면 "버튼은 막혔는데 안내
// 문구는 괜찮다고 하는" 식으로 어긋난다.

export const TRUST_START = 100; // 새 계정·이 기능 이전 계정의 시작값
export const TRUST_MAX = 100; // 아무리 되돌려도 넘지 못한다(사용자 확정)
export const TRUST_MIN = 0;

// 기준치는 **"이하"가 금지**다(사용자 요청 — "70 이하로 떨어지면", "50 이하로 떨어지게
// 된다면"). 즉 정확히 70이면 랭크전을 못 돌리고 71이면 돌린다.
export const TRUST_RANKED_MIN = 70; // 이 값 이하면 랭크전 금지
export const TRUST_TEAM_MIN = 50; // 이 값 이하면 단체전(2v2·3v3) 금지

// 이탈할수록 한 번에 깎이는 양이 이 값씩 커진다 — 5, 10, 15, 20…
// (사용자 요청문에 "5씩"이 두 번 적혀 있었다. 예시로 적힌 3 -> 6 -> 9와 다른 점은
// `0. 설계/8. 신뢰도.md`에 적어 뒀다 — 바꾸려면 이 상수 하나만 고치면 된다.)
export const TRUST_LEAVE_STEP = 5;

// 연달아 완주할수록 한 판에 돌아오는 양이 1 → 2 → 3으로 커지고 3에서 멈춘다.
export const TRUST_RECOVER_MAX = 3;

const clampTrust = (v) => Math.max(TRUST_MIN, Math.min(TRUST_MAX, v));

// leaveCountBefore: 이번 이탈 **전까지** 쌓인 랭크전 도중 이탈 횟수.
export function leavePenaltyFor(leaveCountBefore) {
  return TRUST_LEAVE_STEP * (Math.max(0, leaveCountBefore) + 1);
}

// cleanStreakBefore: 이번 완주 **전까지** 연달아 끝까지 한 매치 수.
export function recoverAmountFor(cleanStreakBefore) {
  return Math.min(Math.max(0, cleanStreakBefore) + 1, TRUST_RECOVER_MAX);
}

export function applyLeave(trust, leaveCountBefore) {
  return {
    trust: clampTrust(trust - leavePenaltyFor(leaveCountBefore)),
    lost: Math.min(trust - TRUST_MIN, leavePenaltyFor(leaveCountBefore)),
    leaveCount: Math.max(0, leaveCountBefore) + 1,
    cleanStreak: 0, // 이탈하면 연속 완주 기록이 끊긴다 — 다음 완주는 다시 +1부터
  };
}

// 매치를 끝까지 했을 때. 신뢰도가 100까지 완전히 돌아오면 이탈 횟수도 0으로 되돌린다
// (설계 결정 — 그러지 않으면 많이 깎인 계정은 평생 -40, -45씩 깎여 복구가 불가능해진다).
export function applyCleanMatch(trust, leaveCountBefore, cleanStreakBefore) {
  const gain = recoverAmountFor(cleanStreakBefore);
  const next = clampTrust(trust + gain);
  return {
    trust: next,
    gained: next - trust, // 상한에 걸리면 실제로 오른 만큼만
    leaveCount: next >= TRUST_MAX ? 0 : Math.max(0, leaveCountBefore),
    cleanStreak: Math.min(Math.max(0, cleanStreakBefore) + 1, TRUST_RECOVER_MAX),
  };
}

export function canPlayRanked(trust) {
  return trust > TRUST_RANKED_MIN;
}

export function canPlayTeamMode(trust) {
  return trust > TRUST_TEAM_MIN;
}

// 지금 무엇이 막혀 있나 — 화면 문구를 고르는 데 쓴다.
//   "none"   아무것도 안 막혔다
//   "ranked" 랭크전이 막혔다(단체전도 따라서 막힌다)
//   "team"   랭크전과 함께 일반전 단체전까지 막혔다
export function trustLockLevel(trust) {
  if (!canPlayTeamMode(trust)) return "team";
  if (!canPlayRanked(trust)) return "ranked";
  return "none";
}

// 기준치까지 몇 점 더 올려야 하나(이미 넘었으면 0) — 안내 문구에 쓴다.
// 기준치가 "이하 금지"라 **1점 더** 올려야 풀린다.
export function pointsToUnlockRanked(trust) {
  return canPlayRanked(trust) ? 0 : TRUST_RANKED_MIN + 1 - trust;
}

export function pointsToUnlockTeam(trust) {
  return canPlayTeamMode(trust) ? 0 : TRUST_TEAM_MIN + 1 - trust;
}

// 기준치를 넘기려면(= threshold **초과**) 지금부터 완주를 몇 판 더 해야 하나 — 신뢰도 화면의
// "랭크전까지 완주 N판" 안내에 쓴다. 연속 완주가 이어진다고 보고 1 → 2 → 3(최대) 순으로 더한다.
// 이미 넘었으면 0.
export function matchesToExceed(trust, cleanStreakBefore, threshold) {
  let value = trust;
  let streak = Math.max(0, cleanStreakBefore);
  let matches = 0;
  while (value <= threshold && value < TRUST_MAX) {
    value = clampTrust(value + recoverAmountFor(streak));
    streak = Math.min(streak + 1, TRUST_RECOVER_MAX);
    matches += 1;
  }
  return matches;
}

// 서버에서 읽은 값을 상태로 들일 때 — 모양이 깨진 값(문자열·NaN·범위 밖)은 시작값으로
// 되돌린다. 이 필드가 없는 기존 계정도 같은 길로 100이 된다.
export function normalizeTrust(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return TRUST_START;
  return clampTrust(Math.round(n));
}

export function normalizeCount(value) {
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.floor(n);
}
