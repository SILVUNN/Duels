// 0. 설계/4. 랭크 시스템.md 표를 그대로 옮긴 값이다 — 단계 폭이 100/200/300으로 불균등해서
// 공식이 아니라 표를 그대로 쓴다. 서버(3. 서버/ranks.py)가 매치메이킹 범위 계산에 쓰는
// rankIndex도 같은 표를 따로 들고 있다 — 문서가 바뀌면 두 파일을 함께 고친다
// (STARTING_GEMS/ECONOMY.startingGems와 같은 패턴).
//
// tierIndex: 0~27 촘촘한 단계(브론즈1=0 … 프로=27) — 승패 포인트 계산에 쓴다.
// rankIndex: 0~9 랭크 단위(브론즈=0 … 프로=9) — 매치메이킹 범위 계산에 쓴다.
export const RANK_TIERS = [
  { rank: "브론즈", division: 1, rankIndex: 0, min: 0 },
  { rank: "브론즈", division: 2, rankIndex: 0, min: 100 },
  { rank: "브론즈", division: 3, rankIndex: 0, min: 200 },
  { rank: "실버", division: 1, rankIndex: 1, min: 300 },
  { rank: "실버", division: 2, rankIndex: 1, min: 400 },
  { rank: "실버", division: 3, rankIndex: 1, min: 500 },
  { rank: "골드", division: 1, rankIndex: 2, min: 600 },
  { rank: "골드", division: 2, rankIndex: 2, min: 700 },
  { rank: "골드", division: 3, rankIndex: 2, min: 800 },
  { rank: "루비", division: 1, rankIndex: 3, min: 900 },
  { rank: "루비", division: 2, rankIndex: 3, min: 1100 },
  { rank: "루비", division: 3, rankIndex: 3, min: 1300 },
  { rank: "에메랄드", division: 1, rankIndex: 4, min: 1500 },
  { rank: "에메랄드", division: 2, rankIndex: 4, min: 1700 },
  { rank: "에메랄드", division: 3, rankIndex: 4, min: 1900 },
  { rank: "다이아", division: 1, rankIndex: 5, min: 2100 },
  { rank: "다이아", division: 2, rankIndex: 5, min: 2400 },
  { rank: "다이아", division: 3, rankIndex: 5, min: 2700 },
  { rank: "신화", division: 1, rankIndex: 6, min: 3000 },
  { rank: "신화", division: 2, rankIndex: 6, min: 3300 },
  { rank: "신화", division: 3, rankIndex: 6, min: 3600 },
  { rank: "마스터", division: 1, rankIndex: 7, min: 3900 },
  { rank: "마스터", division: 2, rankIndex: 7, min: 4200 },
  { rank: "마스터", division: 3, rankIndex: 7, min: 4500 },
  // 듀얼은 원래 단계 없는 단일 티어였는데(구 최상위), 프로가 새로 그 위에 생기면서
  // 다른 랭크와 같은 1/2/3단계 구조로 바뀌었다(사용자가 문서에 직접 반영).
  { rank: "듀얼", division: 1, rankIndex: 8, min: 4800 },
  { rank: "듀얼", division: 2, rankIndex: 8, min: 5200 },
  { rank: "듀얼", division: 3, rankIndex: 8, min: 5600 },
  // 프로 — 새 최상위 랭크. 듀얼처럼 단계가 없고 "상위 100위" 개념을 이어받는다
  // (사용자 확정, 0. 설계/4. 랭크 시스템.md).
  { rank: "프로", division: null, rankIndex: 9, min: 6000 },
];

// rp가 속한 단계를 찾는다 — RANK_TIERS가 min 오름차순이라, min <= rp인 마지막 항목이 정답.
export function getRankInfo(rp) {
  let tierIndex = 0;
  for (let i = 0; i < RANK_TIERS.length; i++) {
    if (RANK_TIERS[i].min <= rp) tierIndex = i;
    else break;
  }
  const tier = RANK_TIERS[tierIndex];
  const label = tier.division ? `${tier.rank} ${tier.division}` : tier.rank;
  return { rp, tierIndex, rankIndex: tier.rankIndex, rank: tier.rank, division: tier.division, label };
}

// 승패 포인트: 문서엔 "상대 티어 - 내 티어" 차이 구간별 범위만 있고 정확한 값은 서버
// 구현 단계에서 결정하도록 열려 있다(0. 설계/4. 랭크 시스템.md "승패 포인트 산정 원칙").
// 각 구간의 중간값 근처 정수로 확정했다(설계 결정) — 상대가 강할수록(양수) 이기면 많이
// 받고 지면 적게 잃는 방향으로 단조 증가/감소한다.
const DELTA_TABLE = {
  [-6]: [4, -29], [-5]: [7, -28], [-4]: [9, -27], [-3]: [11, -24],
  [-2]: [15, -22], [-1]: [18, -21], [0]: [22, -19],
  [1]: [25, -17], [2]: [27, -16], [3]: [31, -15],
  [4]: [35, -14], [5]: [40, -12], [6]: [45, -8],
};

export function computeRankDelta(myTierIndex, opponentTierIndex, won) {
  const diff = Math.max(-6, Math.min(6, opponentTierIndex - myTierIndex));
  const [winDelta, loseDelta] = DELTA_TABLE[diff];
  return won ? winDelta : loseDelta;
}

// 프로필 UI의 랭크 진행 바용 — 현재 단계 안에서 얼마나 채웠는지. 프로(마지막 단계)는
// 다음 단계가 없으므로 next를 null로 돌려주고, 바는 항상 꽉 찬 상태로 그린다.
export function getRankProgress(rp) {
  const info = getRankInfo(rp);
  const tier = RANK_TIERS[info.tierIndex];
  const nextTier = RANK_TIERS[info.tierIndex + 1];
  const current = rp - tier.min;
  if (!nextTier) return { ...info, current, needed: null, percent: 100 };
  const needed = nextTier.min - tier.min;
  const percent = Math.max(0, Math.min(100, (current / needed) * 100));
  return { ...info, current, needed, percent };
}
