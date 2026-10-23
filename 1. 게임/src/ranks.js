// 0. 설계/4. 랭크 시스템.md 표를 그대로 옮긴 값이다. 단계 폭은 전부 100점 균일이다
// (사용자 확정 — "이제부터는 1티어당 동일하게 100점으로 맟춰줘"). 다만 랭크마다 단계
// "개수"는 균일하지 않다(사용자 확정 — "루비, 에메랄드, 다이아는 4티어가 있고, 신화,
// 마스터, 듀얼은 5티어까지 있어") — 브론즈/실버/골드는 3단계, 루비/에메랄드/다이아는
// 4단계, 신화/마스터/듀얼은 5단계, 프로는 단계가 없다. 단계 수가 들쭉날쭉해 공식이
// 아니라 표 그대로 하드코딩한다. 서버(3. 서버/ranks.py)가 매치메이킹 범위 계산·시즌
// 전환 강등 계산에 쓰는 표도 이 표와 같은 값을 따로 들고 있다 — 문서가 바뀌면 두 파일을
// 함께 고친다(STARTING_GEMS/ECONOMY.startingGems와 같은 패턴).
//
// tierIndex: 0~36 촘촘한 단계(브론즈1=0 … 프로=36) — 승패 포인트 계산에 쓴다.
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
  // 루비/에메랄드/다이아는 4단계까지 있다(사용자 확정).
  { rank: "루비", division: 1, rankIndex: 3, min: 900 },
  { rank: "루비", division: 2, rankIndex: 3, min: 1000 },
  { rank: "루비", division: 3, rankIndex: 3, min: 1100 },
  { rank: "루비", division: 4, rankIndex: 3, min: 1200 },
  { rank: "에메랄드", division: 1, rankIndex: 4, min: 1300 },
  { rank: "에메랄드", division: 2, rankIndex: 4, min: 1400 },
  { rank: "에메랄드", division: 3, rankIndex: 4, min: 1500 },
  { rank: "에메랄드", division: 4, rankIndex: 4, min: 1600 },
  { rank: "다이아", division: 1, rankIndex: 5, min: 1700 },
  { rank: "다이아", division: 2, rankIndex: 5, min: 1800 },
  { rank: "다이아", division: 3, rankIndex: 5, min: 1900 },
  { rank: "다이아", division: 4, rankIndex: 5, min: 2000 },
  // 신화/마스터/듀얼은 5단계까지 있다(사용자 확정).
  { rank: "신화", division: 1, rankIndex: 6, min: 2100 },
  { rank: "신화", division: 2, rankIndex: 6, min: 2200 },
  { rank: "신화", division: 3, rankIndex: 6, min: 2300 },
  { rank: "신화", division: 4, rankIndex: 6, min: 2400 },
  { rank: "신화", division: 5, rankIndex: 6, min: 2500 },
  { rank: "마스터", division: 1, rankIndex: 7, min: 2600 },
  { rank: "마스터", division: 2, rankIndex: 7, min: 2700 },
  { rank: "마스터", division: 3, rankIndex: 7, min: 2800 },
  { rank: "마스터", division: 4, rankIndex: 7, min: 2900 },
  { rank: "마스터", division: 5, rankIndex: 7, min: 3000 },
  // 듀얼은 원래 단계 없는 단일 티어였는데(구 최상위), 프로가 새로 그 위에 생기면서
  // 다른 랭크와 같은 단계 구조로 바뀌었다(사용자가 문서에 직접 반영).
  { rank: "듀얼", division: 1, rankIndex: 8, min: 3100 },
  { rank: "듀얼", division: 2, rankIndex: 8, min: 3200 },
  { rank: "듀얼", division: 3, rankIndex: 8, min: 3300 },
  { rank: "듀얼", division: 4, rankIndex: 8, min: 3400 },
  { rank: "듀얼", division: 5, rankIndex: 8, min: 3500 },
  // 프로 — 새 최상위 랭크. 듀얼처럼 단계가 없고 "상위 100위" 개념을 이어받는다
  // (사용자 확정, 0. 설계/4. 랭크 시스템.md).
  { rank: "프로", division: null, rankIndex: 9, min: 3600 },
];

// 시즌 0 기간(사용자 확정, 0. 설계/4. 랭크 시스템.md "시즌 0 기간") — 한국 표준시(KST,
// UTC+9 고정, 서머타임 없음) 기준 시각을 ISO 8601에 +09:00 오프셋으로 박아 둔다 — 어느
// 브라우저 타임존에서 열어도 Date가 같은 절대 시각으로 해석한다. endAt은 `3. 서버/
// season.py`의 SEASON_END_AT과 반드시 같은 값으로 유지한다 — 종료 시점에 순위별 보석/코인
// 보상을 지급하고(사용자 확정), 이어서 전원의 포인트를 티어 2단계 강등(사용자 확정 —
// "시즌이 바뀌면 끝난 티어에서 2단계 떨어지게 되고")시키는 것도 그 서버 모듈이 로그인/
// 리더보드 조회 때 지연 평가로 한다 — `season.py`의 `maybe_apply_season_transition` 참고.
export const SEASON = {
  number: 0,
  startAt: "2026-10-05T08:00:00+09:00",
  endAt: "2026-11-05T12:00:00+09:00",
};

// "상위 100위까지만 프로"(설계 문서 "프로: 3600 + 상위 100위", 사용자 확정 — "그중에서
// 상위 100위까지만 프로 잊지 말고"). `3. 서버/season.py`의 PRO_RANK_CUTOFF와 같은 값으로
// 유지한다.
//
// 적용 범위가 넓어졌다: 처음엔 리더보드 목록과 시즌 최종 결과에만 적용했고 **본인 화면은
// 등수와 무관하게 늘 "프로"** 였는데(사용자 확정), 사용자 지적 — "랭크전 눌렀을떄 랭크도
// 듀얼 5로 표시가 되야지" — 로 **랭크전 패널(본인 등급)까지** 넓혔다. 아래
// getDisplayRankInfo가 그 판단을 한 곳에 모은다.
export const PRO_RANK_CUTOFF = 100;

// 프로 바로 아래 단계(듀얼 5) — 상위 100위 밖인 프로를 눌러 보여줄 대상이다. 티어 표에서
// 찾아 두므로, 나중에 프로 아래에 랭크가 끼어도 여기를 고칠 필요가 없다.
const PRO_TIER_INDEX = RANK_TIERS.findIndex((tier) => tier.rank === "프로");
const BELOW_PRO_TIER = RANK_TIERS[PRO_TIER_INDEX - 1];

// 등수까지 반영한 "보여줄 등급". RP가 프로 기준(3600) 이상이어도 상위 PRO_RANK_CUTOFF위
// 밖이면 듀얼 5로 눌러 보여준다. position이 null/undefined면(등수를 아직 모르면) 누르지
// 않는다 — 리더보드를 못 불러왔을 때 멋대로 강등해 보여주면 안 된다.
//
// rp는 **실제 점수를 그대로** 들고 간다(설계 결정). 3601점인 사람을 듀얼 5로 보여주더라도
// 점수를 3599로 깎지는 않는다 — 남이 나를 추월했다고 내 점수가 줄면 안 된다. 그래서
// proCapped가 true일 때는 화면이 "다음 단계까지 몇 점"이 아니라 "상위 100위 안에 들어야
// 한다"고 안내한다(ui.js).
export function getDisplayRankInfo(rp, position) {
  const info = getRankInfo(rp);
  if (info.rank !== "프로" || position == null || position <= PRO_RANK_CUTOFF) {
    return { ...info, proCapped: false };
  }
  const label = `${BELOW_PRO_TIER.rank} ${BELOW_PRO_TIER.division}`;
  return {
    rp,
    tierIndex: PRO_TIER_INDEX - 1,
    rankIndex: BELOW_PRO_TIER.rankIndex,
    rank: BELOW_PRO_TIER.rank,
    division: BELOW_PRO_TIER.division,
    label,
    proCapped: true,
  };
}

// 랭크전 패널의 점수 바·단계 점·사다리가 쓰는 진행도 — 등수에 눌려 듀얼 5로 보이는
// 경우에는 "점수가 모자라서" 막힌 게 아니므로 바를 꽉 채우고 needed를 null로 둔다.
// 점수를 더 벌어도 프로가 되지 않는 상태라, 남은 점수를 보여주면 거짓말이 된다.
export function getDisplayRankProgress(rp, position) {
  const display = getDisplayRankInfo(rp, position);
  if (!display.proCapped) return { ...getRankProgress(rp), proCapped: false };
  return { ...display, current: rp, needed: null, percent: 100 };
}

// 랭크마다 다른 보석/소재 느낌의 고유색(사용자 요청 — "각 랭크마다 구체적이고 더
// 세련되게") — 3D 배지(src/rankBadge.js)의 재질 색과 랭크전 패널의 점수 바·라벨
// 색(src/ui.js)이 똑같이 이 값을 쓴다. 한 곳에서만 정의해 둬야 둘이 어긋나지 않는다.
export const RANK_COLORS = {
  브론즈: "#8a5a34",
  실버: "#b9c0c6",
  골드: "#e8c040",
  루비: "#d0203a",
  에메랄드: "#2fae66",
  다이아: "#5fd0e0",
  신화: "#9b5fe0",
  마스터: "#ff7a33",
  // 원래 골드(#e8c040)와 거의 같은 옅은 금색이었는데, 10개 랭크 색이 서로 구분돼야
  // 해서(랭크전 패널의 점수 바·라벨도 이 색을 그대로 쓴다) 다이아(청록)·신화(보라)와도
  // 안 겹치는 짙은 로열 블루로 바꿨다.
  듀얼: "#4d6bff",
  프로: "#f2f4ff",
};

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

// ── 성과 보정 (사용자 확정 — "어떻게 이기고, 어떻게 지냐에 따라 점수에 영향을 미치게") ──
// 예전에는 티어 차이만 봐서 같은 티어끼리는 늘 +22 / -19였다(사용자 지적 — "왜 자꾸 똑같은
// 수치로 점수가 오르고 깍여"). 이제 티어차 기본값에 **그 매치의 성과를 배수로** 얹는다.
// 규칙은 0. 설계/4. 랭크 시스템.md "성과가 RP에 반영된다"가 원본이다.

// 라운드 스코어 보정 — 접전(3:2)을 기준 0%로 두고 완승·완패만 더 움직인다. 접전에서
// 이긴 걸 깎으면 "이겼는데 덜 받는다"가 되고, 접전에서 덜 깎아 주는 것만으로 이미
// "잘 싸웠다"는 보상이 된다.
const SCORE_BONUS = { 3: 0.25, 2: 0.1, 1: 0 }; // 스코어 차(3:0→3, 3:1→2, 3:2→1)
const KD_PER_NET_KILL = 0.03; // 처치-사망 1당 3%
const KD_BONUS_CAP = 0.2; // ±20%까지만 — 킬만 쌓고 라운드를 내주는 플레이가 이득이면 안 된다
const MULTIPLIER_RANGE = [0.6, 1.5];

// 처치/사망 보정의 **원래 값**(잘 싸웠으면 양수). 아래에서 승패에 따라 방향을 정한다.
function rawKdBonus({ kills = 0, deaths = 0 }) {
  return Math.max(-KD_BONUS_CAP, Math.min(KD_BONUS_CAP, (kills - deaths) * KD_PER_NET_KILL));
}

// performance: { myScore, oppScore, kills, deaths } — 없으면 보정 없이 기본값만 쓴다
// (예전 호출 방식과 호환).
//
// **won이 필요한 이유**: RP 변동은 이기면 +, 지면 -다. 그래서 "배수를 키운다"의 뜻이
// 승패에 따라 뒤집힌다 — 승리에서는 더 받는 것(유리)이지만 패배에서는 더 깎이는 것(불리)이다.
//
// 두 보정은 성격이 달라 방향도 다르게 잡는다:
//   - **스코어 보정**은 "결과가 얼마나 명확했나"다. 완승은 더 받고 완패는 더 깎이는 게
//     맞으므로 승패 모두 **배수를 키운다**.
//   - **처치/사망 보정**은 "개인이 얼마나 잘했나"다. 잘했으면 승패와 무관하게 **유리하게**
//     작용해야 한다 — 이기면 더 받고, **져도 덜 깎인다**. 그래서 패배에서는 부호를 뒤집는다.
//     (처음에 이걸 빼먹어서 "잘 싸우고 진 쪽이 더 많이 깎이는" 거꾸로 된 결과가 나왔다 —
//     테스트로 잡았다.)
export function performanceMultiplier(performance, won = true) {
  if (!performance) return 1;
  const gap = Math.abs((performance.myScore ?? 0) - (performance.oppScore ?? 0));
  const scoreBonus = SCORE_BONUS[gap] ?? 0;
  const kd = rawKdBonus(performance);
  const raw = 1 + scoreBonus + (won ? kd : -kd);
  return Math.max(MULTIPLIER_RANGE[0], Math.min(MULTIPLIER_RANGE[1], raw));
}

// 화면에 "왜 그 점수인지" 적기 위한 내역 — 결과창의 랭크 카드가 쓴다. 퍼센트는 **점수에
// 미친 영향** 그대로다(패배에서 잘 싸웠으면 "처치 -18%" = 18% 덜 깎였다는 뜻).
export function performanceBreakdown(performance, won = true) {
  if (!performance) return [];
  const gap = Math.abs((performance.myScore ?? 0) - (performance.oppScore ?? 0));
  const scoreBonus = SCORE_BONUS[gap] ?? 0;
  const kd = rawKdBonus(performance);
  const applied = won ? kd : -kd;
  const out = [];
  if (scoreBonus > 0) out.push({ kind: gap === 3 ? "sweep" : "clear", percent: Math.round(scoreBonus * 100) });
  if (Math.abs(applied) >= 0.01) out.push({ kind: "kd", percent: Math.round(applied * 100) });
  return out;
}

// opponentTierIndex는 2v2/3v3(사용자 요청)에서 "상대 팀 평균 티어"로 들어올 수 있어 정수가
// 아닐 수 있다(예: 상대 둘이 3·4티어면 평균 3.5) — DELTA_TABLE은 정수 키만 있으니 가장
// 가까운 정수로 반올림한다.
//
// performance를 주면 성과 배수를 곱한다. **이기면 최소 +1, 지면 최소 -1**을 보장한다 —
// 성과 보정이 결과 자체를 지울 수는 없다.
export function computeRankDelta(myTierIndex, opponentTierIndex, won, performance = null) {
  const diff = Math.max(-6, Math.min(6, Math.round(opponentTierIndex) - myTierIndex));
  const [winDelta, loseDelta] = DELTA_TABLE[diff];
  const base = won ? winDelta : loseDelta;
  const scaled = Math.round(base * performanceMultiplier(performance, won));
  if (won) return Math.max(1, scaled);
  return Math.min(-1, scaled);
}

// 프로필 UI의 랭크 진행 바용. current/needed는 화면에 "700 / 800 RP"처럼 절대 점수로
// 보여주는 값이라(사용자 요청) current는 현재 RP 그대로, needed는 다음 단계 시작 점수
// 그대로 돌려준다 — 바 채움 비율(percent)만 현재 단계 안에서의 상대적 진행도로 따로
// 계산한다. 프로(마지막 단계)는 다음 단계가 없으므로 needed를 null로 돌려주고, 바는
// 항상 꽉 찬 상태로 그린다.
// 랭크 포인트가 beforeRp에서 afterRp로 바뀌었을 때 "무슨 일이 일어났는지"를 가린다
// (사용자 요청 — "랭크 티어업 모션도 넣어주고, 랭크업 모션도 넣어주고, 강등될떄의 모션도").
// 단계(tierIndex)가 그대로면 null — 점수만 오르내린 평범한 매치라 모션을 띄우지 않는다.
//
//   tierUp   단계만 올랐다        (예: 브론즈 1 → 브론즈 2)
//   rankUp   랭크 자체가 올랐다   (예: 브론즈 3 → 실버 1)
//   tierDown 단계만 내렸다
//   rankDown 랭크 자체가 내렸다 = 강등 (예: 실버 1 → 브론즈 3)
//
// 시즌 종료 강등은 이 함수로 가리지 않는다 — 한 번에 두 단계가 내려가 랭크가 그대로일
// 수도, 바뀔 수도 있어서 kind를 따로 "seasonReset"으로 준다(src/main.js 참고).
export function rankTransition(beforeRp, afterRp) {
  const from = getRankInfo(beforeRp);
  const to = getRankInfo(afterRp);
  if (to.tierIndex === from.tierIndex) return null;
  const up = to.tierIndex > from.tierIndex;
  const rankChanged = to.rankIndex !== from.rankIndex;
  return { kind: rankChanged ? (up ? "rankUp" : "rankDown") : (up ? "tierUp" : "tierDown"), from, to };
}

// 랭크 사다리의 마지막 랭크 번호(프로 = 9). RANK_TIERS에서 세므로 랭크가 늘어도 따라온다.
const MAX_RANK_INDEX = Math.max(...RANK_TIERS.map((t) => t.rankIndex));

// 지금 자리에서 rankStep **랭크**(단계가 아니라 브론즈→실버 같은 랭크 단위) 떨어진 자리의
// 시작 점수. 관리자 전용 봇 랭크 매치가 상대 랭크를 고르는 데 쓴다 — 사용자 확정으로
// 범위는 ±2랭크이고(0. 설계/4. 랭크 시스템.md의 "최대 2랭크 차이"와 같은 폭이다),
// 진짜 랭크전은 이걸 쓰지 않는다.
//
// 단계 번호는 되도록 그대로 유지한다(에메랄드 3 → 한 랭크 위면 다이아 3). 다만 랭크마다
// 단계 수가 3/4/5로 달라서, 그만한 단계가 없으면 그 랭크의 마지막 단계로 맞춘다
// (신화 5 → 한 랭크 아래면 다이아는 4단계까지라 다이아 4). 사다리 양 끝(브론즈 / 프로)은
// 넘어가지 않는다.
export function rankStepRp(rp, rankStep) {
  const info = getRankInfo(rp);
  const target = Math.max(0, Math.min(MAX_RANK_INDEX, info.rankIndex + rankStep));
  const tiers = RANK_TIERS.filter((t) => t.rankIndex === target);
  // 프로처럼 단계가 없는 랭크에서 내려올 때는 "마지막 단계"에 해당하는 자리로 본다.
  const wanted = info.division ?? tiers.length;
  return tiers[Math.min(tiers.length, Math.max(1, wanted)) - 1].min;
}

export function getRankProgress(rp) {
  const info = getRankInfo(rp);
  const tier = RANK_TIERS[info.tierIndex];
  const nextTier = RANK_TIERS[info.tierIndex + 1];
  if (!nextTier) return { ...info, current: rp, needed: null, percent: 100 };
  const percent = Math.max(0, Math.min(100, ((rp - tier.min) / (nextTier.min - tier.min)) * 100));
  return { ...info, current: rp, needed: nextTier.min, percent };
}
