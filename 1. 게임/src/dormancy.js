// 휴면 방지 랭크 매치(사용자 요청 — "고티어 랭크에서 랭크를 올리고 일부로 랭크가 안
// 떨어지게 거기서 랭크를 방치시키는 행위"를 막는다).
//
// 규칙의 원본은 `0. 설계/9. 휴면 방지.md`다. 이 파일에는 **계산만** 둔다 — 판수를 세는
// profile.js, 바를 그리는 ui.js가 같은 함수를 쓴다. 경계 판정과 실제 점수 차감은 접속하지
// 않는 계정에도 적용돼야 해서 **서버**(`3. 서버/dormancy.py`)가 하고, 이 파일과 그 파일은
// 같은 표(요구 판수·차감량·경계)를 들고 있다 — 한쪽을 고치면 반드시 다른 쪽도 고친다.

// ── 시간 경계 ────────────────────────────────────────────────────────────────
// 기한은 "매주 월요일 한국시간 오전 9시"다. 그런데 **09:00 KST는 UTC 자정과 같은 순간**
// 이다(KST = UTC+9, 서머타임 없음) — 그래서 시간대 변환이 필요 없고, "UTC 날짜가 바뀌는
// 순간"만 세면 된다. 클라이언트와 서버가 똑같은 정수를 얻는 게 중요해서 이 방식을 골랐다.
const DAY_MS = 24 * 60 * 60 * 1000;

// 그 시각이 속한 경계 번호 = UTC 날짜 번호(1970-01-01 = 0).
export function boundaryIndexAt(nowMs) {
  return Math.floor(nowMs / DAY_MS);
}

export function boundaryStartMs(boundaryIndex) {
  return boundaryIndex * DAY_MS;
}

// 그 경계가 월요일인가 — 1970-01-01(0번)은 목요일이므로 (index + 4) % 7 === 1이 월요일이다.
export function isWeeklyDeadline(boundaryIndex) {
  return (boundaryIndex + 4) % 7 === 1;
}

// 다음 기한(월요일 09:00 KST)까지 남은 밀리초.
export function msUntilNextDeadline(nowMs) {
  let index = boundaryIndexAt(nowMs) + 1;
  for (let i = 0; i < 8; i++, index++) {
    if (isWeeklyDeadline(index)) return boundaryStartMs(index) - nowMs;
  }
  return 0; // 7일 안에 월요일이 없을 수는 없다
}

// ── 요구 판수 ────────────────────────────────────────────────────────────────
// rankIndex(브론즈 0 … 프로 9) → 주당 요구 판수. 에메랄드(4) 이하는 요구가 없다.
// 프로 구간은 "3600점 이상"으로 본다(상위 100위 여부는 보지 않는다 — 0. 설계/9. 휴면
// 방지.md "요구 판수" 참고).
export const DORMANCY_REQUIREMENTS = {
  5: 3, // 다이아
  6: 5, // 신화
  7: 10, // 마스터
  8: 20, // 듀얼
  9: 30, // 프로
};

// 기한을 넘긴 날부터 매일 깎이는 점수.
export const DORMANCY_DAILY_PENALTY = 30;

// 차감을 멈추는 데 필요한 랭크전 완주 판수(이 판들은 주간 바에 포함되지 않는다).
export const DORMANCY_RECOVERY_MATCHES = 3;

// 요구가 생기는 가장 낮은 랭크 — 바를 띄울지 판단하는 데 쓴다.
export const DORMANCY_MIN_RANK_INDEX = 5; // 다이아

export function requiredMatchesFor(rankIndex) {
  return DORMANCY_REQUIREMENTS[rankIndex] ?? 0;
}

export function hasDormancyRequirement(rankIndex) {
  return requiredMatchesFor(rankIndex) > 0;
}

// ── 상태 ─────────────────────────────────────────────────────────────────────
// 바가 쓰는 한 덩어리. penalty가 켜져 있으면 "매일 -30점" 중이고, recovery로 멈춘다.
export function dormancyStatus({ rankIndex, matches, required, penaltyDays, penaltyLost, recoveryMatches }, nowMs) {
  const need = required ?? requiredMatchesFor(rankIndex);
  return {
    applies: need > 0,
    required: need,
    matches: Math.min(matches, need),
    rawMatches: matches,
    remaining: Math.max(0, need - matches),
    done: matches >= need,
    ratio: need > 0 ? Math.min(1, matches / need) : 0,
    penalized: penaltyDays > 0,
    penaltyDays,
    penaltyLost,
    recoveryMatches,
    recoveryNeeded: DORMANCY_RECOVERY_MATCHES,
    recoveryLeft: Math.max(0, DORMANCY_RECOVERY_MATCHES - recoveryMatches),
    msLeft: msUntilNextDeadline(nowMs),
  };
}

export function normalizeCount(value) {
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.floor(n);
}
