import { RANKED_RULES, RANK_POINTS_MAX_DIGITS } from "./config.js";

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

// 시즌 주기(사용자 확정, 0. 설계/4. 랭크 시스템.md "시즌 주기") — 시즌 0은 한국 표준시(KST, UTC+9 고정,
// 서머타임 없음) 2026-10-05 08:00에 시작해 2026-11-05 12:00에 끝나고, 그 뒤로는 **2달마다** 새 시즌이다
// (사용자 확정 — "랭크는 2달마다 리셋되고"). 시즌 n은 시즌 0 끝에서 2n달 뒤 같은 날·같은 시각에 끝난다.
// `3. 서버/season.py`의 SEASON_ZERO_END_AT · SEASON_LENGTH_MONTHS와 반드시 같은 값으로 유지한다 — 시즌이
// 끝나면 그 서버 모듈이 순위별 보석/코인을 주고 전원을 브론즈 1로 되돌린다(로그인·프로필·리더보드 요청 때
// 지연 평가 — `season.py`의 `advance_seasons`).
export const SEASON_ZERO = {
  startAt: "2026-10-05T08:00:00+09:00",
  endAt: "2026-11-05T12:00:00+09:00",
};
export const SEASON_LENGTH_MONTHS = 2;

function seasonEndAt(number) {
  const d = new Date(SEASON_ZERO.endAt);
  // KST 정오 = UTC 03:00이라 UTC 기준으로 달만 더해도 KST 날짜·시각이 그대로다.
  d.setUTCMonth(d.getUTCMonth() + SEASON_LENGTH_MONTHS * number);
  return d.getTime();
}

// 지금(now, epoch ms)이 속한 시즌 — { number, startAt, endAt }(ms). 시즌 0이 시작하기 전이면 시즌 0이고,
// 화면은 startAt과 비교해 "시작까지"를 보여 준다.
export function seasonAt(now = Date.now()) {
  let number = 0;
  while (number < 10000 && now >= seasonEndAt(number)) number++;
  const startAt = number === 0 ? new Date(SEASON_ZERO.startAt).getTime() : seasonEndAt(number - 1);
  return { number, startAt, endAt: seasonEndAt(number) };
}

// "상위 N위까지만 프로"(처음엔 설계 문서 "프로: 3600 + 상위 100위", 사용자 확정 — "그중에서
// 상위 100위까지만 프로 잊지 말고" — 지금은 500위, 아래 2026-11 참고). `3. 서버/season.py`의
// PRO_RANK_CUTOFF와 같은 값으로 유지한다.
//
// 적용 범위가 넓어졌다: 처음엔 리더보드 목록과 시즌 최종 결과에만 적용했고 **본인 화면은
// 등수와 무관하게 늘 "프로"** 였는데(사용자 확정), 사용자 지적 — "랭크전 눌렀을떄 랭크도
// 듀얼 5로 표시가 되야지" — 로 **랭크전 패널(본인 등급)까지** 넓혔다. 아래
// getDisplayRankInfo가 그 판단을 한 곳에 모은다.
//
// 2026-11 — 프로 위에 **엘리트**가 생기며(아래 ELITE) 프로의 등수 기준이 **상위 500위**로 넓어졌다(사용자 확정 — "점수는
// 5000점 이상이여도 500등 미만이라면 프로도 아닌 듀얼 5", 질문에 "프로는 상위 500위까지"로 답했다).
export const PRO_RANK_CUTOFF = 500;

// 엘리트 — 프로 위의 최상위 랭크(사용자 요청 — "프로위에 랭크를 1개 더 추가해주고, 이름과 만드는건 너가, 단, 매우매우 고퀄하게",
// 0. 설계/4. 랭크 시스템.md "엘리트"). 처음 이름은 "제니스(천정 — 하늘의 가장 높은 점)"였는데 사용자 요청으로 **엘리트**가
// 됐다("제니스는 이름을 엘리트로 바꿔주고"). 규칙 · 엠블럼은 그대로다. **5000점 이상이면서 상위 100위**만 엘리트다:
//   - 5000점 미만이면 100위 안이어도 프로(3600점 이상 · 500위 안일 때)
//   - 5000점 이상이어도 101 ~ 500위면 프로, 500위 밖이면 듀얼 5
// 뒤의 숫자는 프로와 같다(사용자 확정 — "프로랑 숫자는 공유한다") — 5000점이면 프로 15 = 엘리트 15. 프로처럼 **표에 칸이 따로 없는
// 표시 랭크**라 승패 점수 · 레귤레이션 · 매칭 구역은 프로 그대로다. rankIndex 10은 화면(사다리 · 칩)에서만 쓴다.
export const ELITE = { rank: "엘리트", minRp: 5000, cutoff: 100, rankIndex: 10 };

// 프로 바로 아래 단계(듀얼 5) — 상위 PRO_RANK_CUTOFF위 밖인 프로를 눌러 보여줄 대상이다. 티어 표에서
// 찾아 두므로, 나중에 프로 아래에 랭크가 끼어도 여기를 고칠 필요가 없다.
const PRO_TIER_INDEX = RANK_TIERS.findIndex((tier) => tier.rank === "프로");
const BELOW_PRO_TIER = RANK_TIERS[PRO_TIER_INDEX - 1];

// 등수까지 반영한 "보여줄 등급". RP가 프로 기준(3600) 이상이어도 상위 PRO_RANK_CUTOFF위
// 밖이면 듀얼 5로 눌러 보여준다. position이 null/undefined면(등수를 아직 모르면) 누르지
// 않는다 — 리더보드를 못 불러왔을 때 멋대로 강등해 보여주면 안 된다.
//
// rp는 **실제 점수를 그대로** 들고 간다(설계 결정). 3601점인 사람을 듀얼 5로 보여주더라도
// 점수를 3599로 깎지는 않는다 — 남이 나를 추월했다고 내 점수가 줄면 안 된다. 그래서
// proCapped가 true일 때는 화면이 "다음 단계까지 몇 점"이 아니라 "상위 500위 안에 들어야
// 한다"고 안내한다(ui.js).
export function getDisplayRankInfo(value, position) {
  const info = getRankInfo(value);
  const rp = info.rp;
  if (info.rank !== "프로" || position == null) return { ...info, proCapped: false, elite: false };
  // 엘리트 — 5000점 이상 · 상위 100위. 숫자(division)는 프로와 같다.
  if (position <= ELITE.cutoff && rp >= ELITE.minRp) {
    return { ...info, rank: ELITE.rank, rankIndex: ELITE.rankIndex, label: `${ELITE.rank} ${info.division}`, proCapped: false, elite: true };
  }
  if (position <= PRO_RANK_CUTOFF) return { ...info, proCapped: false, elite: false };
  const label = `${BELOW_PRO_TIER.rank} ${BELOW_PRO_TIER.division}`;
  return {
    rp,
    tierIndex: PRO_TIER_INDEX - 1,
    rankIndex: BELOW_PRO_TIER.rankIndex,
    rank: BELOW_PRO_TIER.rank,
    division: BELOW_PRO_TIER.division,
    label,
    proCapped: true,
    elite: false,
  };
}

// 랭크전 패널의 점수 바·단계 점·사다리가 쓰는 진행도 — 등수에 눌려 듀얼 5로 보이는
// 경우에는 "점수가 모자라서" 막힌 게 아니므로 바를 꽉 채우고 needed를 null로 둔다.
// 점수를 더 벌어도 프로가 되지 않는 상태라, 남은 점수를 보여주면 거짓말이 된다.
export function getDisplayRankProgress(rp, position) {
  const display = getDisplayRankInfo(rp, position);
  // 엘리트 — 진행 바 · 다음 목표는 프로 단계 그대로(숫자를 공유한다), 이름 · 엠블럼만 엘리트다.
  if (display.elite) {
    return { ...getRankProgress(rp), rank: display.rank, rankIndex: display.rankIndex, label: display.label, proCapped: false, elite: true };
  }
  if (!display.proCapped) return { ...getRankProgress(rp), proCapped: false, elite: false };
  return { ...display, current: display.rp, needed: null, percent: 100 };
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
  // 엘리트 — 열 랭크 어디에도 없는 난초빛(분홍 · 보라 사이). 엠블럼은 이 색 위에 진주빛 오로라(무지개 금속)를 입힌다(rankEmblem.js ·
  // rankBadge.js의 prism).
  엘리트: "#ff74e0",
};

// ── 랭크 포인트라는 수 ─────────────────────────────────────────────────────
// 랭크 포인트는 0 ~ 10^100 - 1(RANK_POINTS_MAX_DIGITS자리)이다(사용자 요청 — "e+ ~~ 로 바뀌지 않게 해줘", "9,007,199,254,740,991 왜
// 이게 최대??" → "더", 0. 설계/4. 랭크 시스템.md "랭크 포인트 상한"). 브라우저의 보통 숫자는 9천조(2^53 - 1)를 넘으면 끝자리를 잃고
// 10^21부터는 "3e+33"처럼 찍힌다. 그래서:
//   - 9천조 이하는 **보통 숫자**(Number)로 든다 — 평소 범위의 계산 · 화면은 예전과 똑같다.
//   - 그 위는 **BigInt**로 든다 — 끝자리까지 정확하고, 화면에도 자릿수 그대로 찍힌다(`${n}`, toLocaleString 모두 된다).
// 둘을 섞어 크기 비교(<, >=)는 되지만 더하기 · 빼기는 안 되므로, 더하고 빼는 곳은 아래 addRankPoints · rankPointsGap을 쓴다.
export const MAX_RANK_POINTS = 10n ** BigInt(RANK_POINTS_MAX_DIGITS) - 1n;
const SAFE_RP = BigInt(Number.MAX_SAFE_INTEGER);
const packRp = (big) => (big <= SAFE_RP ? Number(big) : big);
function toRpBig(value) {
  if (typeof value === "bigint") return value;
  if (typeof value === "number") return Number.isFinite(value) ? BigInt(Math.floor(value)) : null;
  if (typeof value === "string") {
    const v = value.trim();
    if (/^[0-9]+$/.test(v)) return v.length > RANK_POINTS_MAX_DIGITS ? MAX_RANK_POINTS + 1n : BigInt(v);
    // 옛 값이 "3e+33"처럼 지수로 남아 있을 수 있다 — 숫자로 읽어 정수로(끝자리는 이미 잃은 값이다).
    const n = Number(v);
    return v !== "" && Number.isFinite(n) ? BigInt(Math.floor(n)) : null;
  }
  return null;
}

// 랭크 포인트를 0 ~ 상한의 정수로 맞춘다(9천조 이하는 Number, 위는 BigInt). 숫자가 아니면(NaN · 무한 · 빈 값) fallback — 이 값이 NaN이
// 되면 모든 비교가 거짓이라 브론즈 1로 보이고, 저장할 때 JSON에서 null이 돼 서버가 저장을 통째로 거부했다(사용자 지적 — "지면 갑자기
// 브론즈 1로 떨어지게 NAN으로 바뀌는 문제"). 문자열 숫자("3600")도 숫자로 바꾼다 — 그대로 두면 "3600" + 6 = "36006"처럼 글자가 이어 붙는다.
export function normalizeRankPoints(value, fallback = 0) {
  const big = toRpBig(value);
  if (big === null) return fallback;
  return packRp(big < 0n ? 0n : big > MAX_RANK_POINTS ? MAX_RANK_POINTS : big);
}
// rp + delta(delta는 보통 숫자 — 한 판의 증감) — 0 ~ 상한으로 자른다.
export function addRankPoints(rp, delta) {
  return normalizeRankPoints((toRpBig(normalizeRankPoints(rp)) ?? 0n) + BigInt(Math.trunc(Number(delta) || 0)));
}
// a - b(보통 숫자로 — 증감 · 남은 점수처럼 작은 차이를 화면에 쓸 때). 차이가 9천조를 넘으면 BigInt 그대로다.
export function rankPointsGap(a, b) {
  return packRpSigned((toRpBig(normalizeRankPoints(a)) ?? 0n) - (toRpBig(normalizeRankPoints(b)) ?? 0n));
}
const packRpSigned = (big) => (big <= SAFE_RP && big >= -SAFE_RP ? Number(big) : big);
// 둘 중 큰 쪽
export function maxRankPoints(a, b) {
  const x = normalizeRankPoints(a);
  const y = normalizeRankPoints(b);
  return x >= y ? x : y;
}

// rp가 속한 단계를 찾는다 — RANK_TIERS가 min 오름차순이라, min <= rp인 마지막 항목이 정답.
export function getRankInfo(value) {
  const rp = normalizeRankPoints(value);
  let tierIndex = 0;
  for (let i = 0; i < RANK_TIERS.length; i++) {
    if (RANK_TIERS[i].min <= rp) tierIndex = i;
    else break;
  }
  const tier = RANK_TIERS[tierIndex];
  const division = tier.rank === "프로" ? proDivisionFor(rp) : tier.division;
  const label = division ? `${tier.rank} ${division}` : tier.rank;
  return { rp, tierIndex, rankIndex: tier.rankIndex, rank: tier.rank, division, label };
}

// 프로 단계(사용자 확정 — "프로 몇인지 뜨게, 3600점은 프로 1, 3700점은 프로 2, 3800점은 프로 3.... 4000점은 프로 5
// 이런식으로 백점 단위로", 0. 설계/4. 랭크 시스템.md "프로"). 100점마다 하나씩 끝없이 오른다(4100점은 프로 6).
// **표시만** 나눈다 — 위 RANK_TIERS의 프로는 여전히 한 칸(tierIndex 36)이라, 티어 차이로 매기는 승패 점수와 랭크
// 보너스는 예전 그대로다(프로끼리는 단계가 달라도 같은 티어). 점수에 걸리는 건 프로 점수 레귤레이션(아래)이다.
export const PRO_DIVISION_RP = 100;
// 큰 점수(BigInt)면 단계도 BigInt로 센다(9천조 이하의 단계는 보통 숫자).
export function proDivisionFor(rp) {
  const proMin = RANK_TIERS[RANK_TIERS.length - 1].min;
  if (typeof rp === "bigint") return packRp((rp - BigInt(proMin)) / BigInt(PRO_DIVISION_RP) + 1n);
  return Math.max(1, Math.floor((rp - proMin) / PRO_DIVISION_RP) + 1);
}

// 승패 포인트(범위 점수) — 0. 설계/4. 랭크 시스템.md의 "N티어 미만/이상" 차이별 증감표를
// **범위 그대로** 옮겼다. 키는 "상대 티어 - 내 티어"(±6에서 자른다), 값은
// [[이길 때 최소, 최대], [질 때 최소, 최대]]이고 질 때 값은 음수다(-30 ~ -28이면 28~30점 깎임).
//
// 한 판의 범위 점수는 **이 범위 안에서 무작위 정수**다(사용자 요청 — "왜 근데 점수가 항상
// 똑같이 떨어지냐고. 범위 내에서 예/2랭크 이상 -> 40점부터 50점까지 랜덤하게"). 예전엔 각
// 범위의 가운데 값 하나로 고정해 두어서(2랭크 이상 승리 = 늘 45), 판마다 달라지는 건 성과
// 점수(라운드·처치/사망)뿐이었고 비슷한 스코어로 지면 매번 거의 같은 점수가 깎였다.
const DELTA_RANGES = {
  [-6]: [[3, 5], [-30, -28]],    // 2랭크(6티어) 미만
  [-5]: [[3, 10], [-30, -25]],   // 1랭크2티어(5티어) 미만
  [-4]: [[3, 15], [-30, -23]],   // 1랭크1티어(4티어) 미만
  [-3]: [[5, 17], [-27, -21]],   // 1랭크(3티어) 미만
  [-2]: [[10, 20], [-25, -20]],  // 2티어 미만
  [-1]: [[15, 20], [-25, -18]],  // 1티어 미만
  [0]: [[20, 25], [-23, -15]],   // 0티어
  [1]: [[23, 28], [-20, -15]],   // 1티어 이상
  [2]: [[25, 30], [-20, -13]],   // 2티어 이상
  [3]: [[28, 35], [-18, -13]],   // 1랭크(3티어) 이상
  [4]: [[30, 40], [-18, -10]],   // 1랭크1티어(4티어) 이상
  [5]: [[35, 45], [-15, -10]],   // 1랭크2티어(5티어) 이상
  [6]: [[40, 50], [-10, -5]],    // 2랭크(6티어) 이상
};

// 티어 차이의 범위 점수 범위 [최소, 최대] — 화면·검사용으로도 쓴다.
export function rangeRpBounds(myTierIndex, opponentTierIndex, won) {
  const diff = Math.max(-6, Math.min(6, Math.round(opponentTierIndex) - Math.round(myTierIndex)));
  return DELTA_RANGES[diff][won ? 0 : 1];
}

// 범위 안에서 무작위 정수 하나(양 끝 포함). random은 검사에서 값을 고정하려고 받는다.
export function rollRangeRp(myTierIndex, opponentTierIndex, won, random = Math.random) {
  const [min, max] = rangeRpBounds(myTierIndex, opponentTierIndex, won);
  return min + Math.min(max - min, Math.floor(random() * (max - min + 1)));
}

// ── 랭크별 기본 가감점 = "랭크 보너스" (사용자 확정 — "이거는 랭크마다 추가적으로 오르거나
// 떨어지는 기본적인 점수이다") ──
// **최종 점수 = 범위 점수(위 DELTA_RANGES에서 뽑은 값) + 랭크 보너스 + 성과 점수.** 앞의 둘이 큰 틀을
// 정하고(사용자 확정 — "랭크 보너스 점수 + 범위 점수가 최종 점수야"), 마지막 항이 판마다
// 조금씩 흔든다(사용자 확정 — "그 얻는 점수가 매판 조금씩은 달라져야지").
// 셋 다 배수가 아니라 **덧셈**이다. 원본은 0. 설계/4. 랭크 시스템.md.
//
// 키는 rankIndex(브론즈=0 … 프로=9)이고 값은 [이겼을 때, 졌을 때]다.
//
// **졌을 때 값의 부호를 읽는 법**: 패배 RP는 음수다(예: -19). 브론즈의 +20을 더하면
// -19 + 20 = +1 → 하한(-1)에 걸려 거의 깎이지 않는다. 즉 **양수는 "덜 깎인다"**는 뜻이고,
// 프로의 -20은 -19 - 20 = -39로 **더 깎인다**는 뜻이다. 사용자 지시("지면은 +20 더 주고")를
// 그대로 옮긴 값이라, 승리 쪽과 부호의 의미가 반대로 보이는 게 정상이다.
//
// 의도는 **올라갈수록 유지가 어려워지는 것**이다 — 낮은 랭크는 빨리 쌓이고 져도 거의 안
// 깎이지만, 높은 랭크는 승리로 얻는 게 적고 패배로 잃는 게 커서 계속 이겨야 머문다.
const RANK_BONUS = {
  0: [10, 20],   // 브론즈 — 많이 받고 거의 안 깎인다
  1: [8, 15],    // 실버
  2: [5, 10],    // 골드
  3: [3, 5],     // 루비
  4: [0, 5],     // 에메랄드 — 승리는 기준값 그대로
  5: [-3, 3],    // 다이아 — 여기서부터 승리가 깎인다
  6: [-5, 0],    // 신화 — 패배가 기준값 그대로
  7: [-8, -5],   // 마스터 — 여기서부터 패배도 더 깎인다
  8: [-10, -10], // 듀얼
  9: [-15, -20], // 프로 — 적게 받고 많이 깎인다
};

// 내 랭크의 가감점. 적용 기준은 **내 랭크**(상대가 아니다)이고, 판정은 **매치 전** 랭크다.
export function rankBonusFor(myTierIndex, won) {
  const tier = RANK_TIERS[Math.max(0, Math.min(RANK_TIERS.length - 1, Math.round(myTierIndex)))];
  const pair = RANK_BONUS[tier.rankIndex];
  if (!pair) return 0;
  return won ? pair[0] : pair[1];
}

// ── 성과 점수 (사용자 확정 — "그 얻는 점수가 매판 조금씩은 달라져야지") ──
// 같은 상대를 3:0으로 두 번 이겼더니 둘 다 똑같이 +55가 나왔다는 지적에서 나왔다. 그때는
// 범위 점수가 범위의 가운데 값으로 고정돼 있어서(지금은 범위 안 무작위 — 위 DELTA_RANGES)
// 티어차와 내 랭크가 같으면 결과가 늘 같은 숫자였다.
//
// **배수가 아니라 덧셈이다**(앞 버전에서 배수로 했다가 같은 승리의 점수를 예상할 수 없어
// 없앴다). 덧셈이면 "범위 +45, 보너스 +10, 성과 +11 = +66"처럼 읽히고, 티어차와 랭크가
// 여전히 큰 틀을 정한다.
//
// 두 갈래로 나눠 더한다 — 라운드 수는 거칠게(판당 세 값 중 하나), 처치/사망은 촘촘하게
// (1킬 단위로 1점씩) 움직여서, 같은 3:0 승리도 **얼마나 잘 싸웠는지에 따라 매판 달라진다.**
// 폭을 일부러 좁게 잡았다. 사용자 요청은 "매판 **조금씩**은 달라져야지"이고, 크게 흔들면
// 티어차·랭크 보너스로 정한 큰 틀이 무너진다. 또 안티치트가 한 판 RP 변동을 ±80으로
// 보고 있어(3. 서버/anticheat.py) 정상 승리가 거기에 닿으면 안 된다 — 가장 큰 경우가
// 브론즈가 6티어 위 상대를 완승했을 때(범위 최대 +50, 보너스 +10, 성과 +10)로 +70이다.
const SCORE_RP_PER_ROUND = 2; // 내가 딴 라운드 - 상대가 딴 라운드, 1차당 2점 (3:0이면 +6, 3:2면 +2)
const KD_RP_PER_NET_KILL = 1; // 처치 - 사망, 1킬당 1점 — 가장 촘촘하게 움직이는 항이다
const KD_RP_CAP = 4; // 처치/사망으로는 ±4까지만 — 킬만 쌓고 라운드를 내주는 플레이가 이득이면 안 된다

// 라운드 스코어로 받는 점수. 3:0이면 +6, 3:1이면 +4, 3:2면 +2 — **이긴 쪽은 늘 양수**다
// (적어도 1라운드는 더 땄으니까). 진 쪽은 같은 식이라 음수가 되어 더 깎인다.
function scoreRp({ myScore = 0, oppScore = 0 }) {
  return ((Number(myScore) || 0) - (Number(oppScore) || 0)) * SCORE_RP_PER_ROUND;
}

// 처치/사망으로 받는 점수. 라운드와 달리 **승패와 무관하게 유리하게** 작용한다 — 잘
// 싸웠으면 이기면 더 받고 **져도 덜 깎인다**. "개인이 얼마나 잘했나"라서 결과와 따로 본다.
function kdRp({ kills = 0, deaths = 0 }) {
  const raw = ((Number(kills) || 0) - (Number(deaths) || 0)) * KD_RP_PER_NET_KILL;
  return Math.max(-KD_RP_CAP, Math.min(KD_RP_CAP, raw));
}

// 성과로 더해지는 점수 합. performance가 없으면(예전 호출, 도중 이탈) 0 — 고정값만 쓴다.
export function performanceRp(performance) {
  if (!performance) return 0;
  return scoreRp(performance) + kdRp(performance);
}

// 화면에 "왜 그 점수인지" 적기 위한 내역 — 결과창의 랭크 카드가 쓴다. 전부 퍼센트가 아니라
// **RP 절대값**이라(덧셈이니까) `rp` 필드로 담고, 화면이 "브론즈 +10 RP · 라운드 +12 RP"
// 처럼 적는다(src/ui.js). 0인 항목은 빼서 줄이 길어지지 않게 한다.
export function rankBonusBreakdown(myTierIndex, won = true, performance = null) {
  const out = [];
  if (myTierIndex != null) {
    const bonus = rankBonusFor(myTierIndex, won);
    if (bonus !== 0) {
      const tier = RANK_TIERS[Math.max(0, Math.min(RANK_TIERS.length - 1, Math.round(myTierIndex)))];
      out.push({ kind: "rank", rp: bonus, rank: tier.rank });
    }
  }
  if (performance) {
    const score = scoreRp(performance);
    const kd = kdRp(performance);
    if (score !== 0) out.push({ kind: "score", rp: score });
    if (kd !== 0) out.push({ kind: "kd", rp: kd });
  }
  return out;
}

// opponentTierIndex는 2v2/3v3(사용자 요청)에서 "상대 팀 평균 티어"로 들어올 수 있어 정수가
// 아닐 수 있다(예: 상대 둘이 3·4티어면 평균 3.5) — DELTA_RANGES는 정수 키만 있으니 가장
// 가까운 정수로 반올림한다.
//
// **최종 점수 = 범위 점수 + 랭크 보너스 + 성과 점수.** 앞의 둘이 큰 틀을 정하고(사용자
// 확정 — "랭크 보너스 점수 + 범위 점수가 최종 점수야"), 성과 점수가 판마다 조금씩 흔든다
// (사용자 확정 — "그 얻는 점수가 매판 조금씩은 달라져야지"). 범위 점수는 그 판마다 범위
// 안에서 무작위로 뽑는다(rollRangeRp). performance를 안 주면 성과 점수가 0이다.
//
// **이기면 최소 +1, 지면 최소 -1**을 보장한다 — 어떤 항도 결과 자체를 지울 수는 없다.
// 브론즈에서 지면 -19 + 20 = +1이라 대개 이 하한에 걸려 -1이 된다(설계 의도대로 — 브론즈는
// 떨어지지 않는 구간이다).
export function computeRankDelta(myTierIndex, opponentTierIndex, won, performance = null, random = Math.random) {
  const base = rollRangeRp(myTierIndex, opponentTierIndex, won, random);
  const total = base + rankBonusFor(myTierIndex, won) + performanceRp(performance);
  if (won) return Math.max(1, total);
  return Math.min(-1, total);
}

// 한 판에 걸린 점수 — 성과 점수를 뺀 범위 점수 + 랭크 보너스의 양 끝이다(랭크전 허브와 매치 시작
// 인트로가 "승리 +24 ~ +29 · 패배 -15 ~ -23"처럼 보여 준다, 0. 설계/4. 랭크 시스템.md "랭크전
// 허브"). 계산은 computeRankDelta를 그대로 부른다 — 무작위 값을 범위의 양 끝에 고정할 뿐이라
// 최소 ±1 보장까지 실제 정산과 같은 규칙을 탄다. 돌려주는 쌍은 [작은 값, 큰 값]이다.
// 프로 점수 레귤레이션(사용자 확정 — "랭크에서 오르고 떨어질 점수를 프로의 점수 레귤레이션이라고 정하자. 이거는
// 100점 단위로 적용이 되며 프로 3600점에서 3700점이면은 이길때 기존 점수에 -1, 질때는 질때의 기존 점수에 -2점을
// 깎고, 이길때 얻는 최소 점수를 2점, 질때 잃는 최대 점수는 100점" — 최소 · 최대는 2026-11에 바꿨다(아래), 0. 설계/4. 랭크 시스템.md "프로 점수
// 레귤레이션"). 프로(3600점) 위로 100점마다 한 단계씩 — 3600~3699가 1단계, 3700~3799가 2단계 — 이기면 단계 수만큼
// 덜 받고, 지면 단계 수의 두 배만큼 더 잃는다. 위로 갈수록 오르기는 어렵고 떨어지기는 쉬워진다.
// 위의 범위 점수 + 랭크 보너스 + 성과 점수를 다 더한 **최종 점수**에 건다. 단계는 매치에 들어갈 때의 점수로 잰다.
export const PRO_REGULATION = {
  startRp: 3600, // 프로 시작 점수 — 여기부터 1단계
  stepRp: 100, // 이 폭마다 한 단계
  winPerStep: 1, // 이기면 단계마다 이만큼 덜 받는다
  lossPerStep: 2, // 지면 단계마다 이만큼 더 잃는다
  // 이겨도 최소 이만큼은 받는다 — 프로 단계에 따라(사용자 확정, 2026-11 — "이길때 주는 최소점수: 프로 1부터: 15점, 프로 25부터: 10점,
  // 프로 50부터: 5점 프로 100이상: 3점"). [그 단계부터, 최소 점수] — 높은 단계부터 적는다. 예전엔 모두 2점 → 5 · 3 · 2 · 1점이었다.
  minWinFrom: [[100, 3], [50, 5], [25, 10], [1, 15]],
  maxLoss: 1000, // 져도 최대 이만큼만 잃는다(사용자 확정, 2026-11 — "프로 1번에 깍일수 있는 최대 점수: 100점 -> 200점" → "한번에 떨어질수 있는 최대 점수: 1000점")
  // 최대 손실에 걸리면 딱 그 값이 아니라 이 범위에서 무작위로 잃는다(사용자 확정 — "최대 달성하면 질때 -990 ~ -1000점").
  maxLossMin: 990,
};

// 그 단계에서 이기면 받는 최소 점수(위 minWinFrom).
export function proMinWin(step) {
  for (const [from, value] of PRO_REGULATION.minWinFrom) if (step >= from) return value;
  return PRO_REGULATION.minWinFrom[PRO_REGULATION.minWinFrom.length - 1][1];
}

// 그 점수의 레귤레이션 단계 — 프로 밑이면 0(레귤레이션 없음), 3600~3699가 1.
export function proRegulationStep(rankPoints) {
  const r = PRO_REGULATION;
  const rp = normalizeRankPoints(rankPoints);
  if (rp < r.startRp) return 0;
  if (typeof rp === "bigint") return packRp((rp - BigInt(r.startRp)) / BigInt(r.stepRp) + 1n);
  return Math.floor((rp - r.startRp) / r.stepRp) + 1;
}

// 최종 점수(computeRankDelta)에 레귤레이션을 건다 — 프로 밑이면 그대로 돌려준다.
// rand — 최대 손실에 걸렸을 때 -990 ~ -1000 중 어디인지 고르는 무작위 값(0 이상 1 미만). 랭크전 창의 "한 판에 걸린 점수"는
// 양 끝(0 · 0.999999)을 넣어 범위를 보여 준다(rankStakes).
export function applyProRegulation(delta, rankPoints, won, rand = Math.random) {
  const step = proRegulationStep(rankPoints);
  if (step === 0) return delta;
  const r = PRO_REGULATION;
  const cappedLoss = () => -(r.maxLossMin + Math.floor(rand() * (r.maxLoss - r.maxLossMin + 1)));
  // 단계가 아주 크면(BigInt일 수도 있다) 깎는 몫이 한 판의 점수를 늘 넘는다 — 이기면 최소 점수, 지면 최대 손실(-990 ~ -1000)이다.
  if (step > 1_000_000) return won ? proMinWin(step) : cappedLoss();
  if (won) return Math.max(proMinWin(step), delta - step * r.winPerStep);
  const loss = delta - step * r.lossPerStep;
  return loss < -r.maxLoss ? cappedLoss() : loss;
}

// 같은 상대 기준으로 이기면/지면 몇 점이 움직이는지(랭크전 창). myRankPoints를 주면 프로 레귤레이션까지 건다.
export function rankStakes(myTierIndex, opponentTierIndex, myRankPoints = null) {
  const ends = (won) => {
    const regulate = (d, rand) => (myRankPoints == null ? d : applyProRegulation(d, myRankPoints, won, rand));
    const a = regulate(computeRankDelta(myTierIndex, opponentTierIndex, won, null, () => 0), () => 0);
    const b = regulate(computeRankDelta(myTierIndex, opponentTierIndex, won, null, () => 0.999999), () => 0.999999);
    return [Math.min(a, b), Math.max(a, b)];
  };
  return { win: ends(true), loss: ends(false) };
}

// 매칭 범위 — 내 랭크 ±2랭크(0. 설계/4. 랭크 시스템.md "랭크 매치 시스템", 서버의
// `3. 서버/ranks.py`와 같은 공식)이되 **같은 구역 안에서만**이다(사용자 확정 — "원래 범위는 그대로 적용이 되지만,
// 각 구역별로만 만날수 있다", config.js의 RANKED_RULES). 랭크 이름 배열을 낮은 쪽부터 돌려준다.
const MATCH_RANK_SPAN = 2;
export function matchRankRange(rankIndexIn) {
  const names = [...new Set(RANK_TIERS.map((tier) => tier.rank))];
  // 엘리트(표시 랭크, rankIndex 10)는 매칭에서는 프로다.
  const rankIndex = Math.min(rankIndexIn, names.length - 1);
  // 매칭 구역(matchZone)이 같은 줄들이 차지하는 rankIndex 범위 — 지금은 0~4(브론즈~에메랄드) / 5~9(다이아 이상).
  const zones = RANKED_RULES.zones;
  const row = Math.max(0, zones.findIndex((z) => rankIndex <= z.maxRankIndex));
  const rowLo = (i) => (i === 0 ? 0 : zones[i - 1].maxRankIndex + 1);
  const same = zones.map((z, i) => i).filter((i) => zones[i].matchZone === zones[row].matchZone);
  const zoneLo = rowLo(same[0]);
  const zoneHi = zones[same[same.length - 1]].maxRankIndex;
  const lo = Math.max(0, zoneLo, rankIndex - MATCH_RANK_SPAN);
  const hi = Math.min(names.length - 1, zoneHi, rankIndex + MATCH_RANK_SPAN);
  return names.slice(lo, hi + 1);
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
  // 프로처럼 단계가 없는 랭크에서 내려올 때는 "마지막 단계"에 해당하는 자리로 본다. 프로 단계(proDivisionFor)는 표시용이라
  // 여기서는 세지 않는다 — 프로 3에서 한 랭크 내려가도 듀얼 3이 아니라 예전처럼 듀얼 5다.
  const wanted = (info.rank === "프로" ? null : info.division) ?? tiers.length;
  return tiers[Math.min(tiers.length, Math.max(1, wanted)) - 1].min;
}

export function getRankProgress(value) {
  const info = getRankInfo(value);
  const rp = info.rp;
  const tier = RANK_TIERS[info.tierIndex];
  const nextTier = RANK_TIERS[info.tierIndex + 1];
  // 프로는 다음 랭크가 없지만 100점마다 단계가 오른다(proDivisionFor) — 바는 지금 프로 단계 안에서 찬다.
  // 큰 점수(BigInt)도 끝자리까지 맞게 BigInt로 센다.
  if (!nextTier && info.rank === "프로") {
    const base = BigInt(tier.min) + (BigInt(info.division) - 1n) * BigInt(PRO_DIVISION_RP);
    const within = Number(BigInt(rp) - base);
    const percent = Math.max(0, Math.min(100, (within / PRO_DIVISION_RP) * 100));
    return { ...info, current: rp, needed: normalizeRankPoints(base + BigInt(PRO_DIVISION_RP)), percent };
  }
  if (!nextTier) return { ...info, current: rp, needed: null, percent: 100 };
  const percent = Math.max(0, Math.min(100, ((rp - tier.min) / (nextTier.min - tier.min)) * 100));
  return { ...info, current: rp, needed: nextTier.min, percent };
}
