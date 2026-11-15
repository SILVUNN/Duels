// 랭크 엠블럼의 **모양 데이터** 한 곳. 3D 배지(rankBadge.js)와 프로필·리더보드에 뜨는
// 2D 엠블럼(rankEmblem.js)이 이 파일 하나를 함께 읽는다 — 둘이 같은 실루엣이어야 "같은
// 엠블럼"으로 읽히는데, 좌표를 양쪽에 따로 적어 두면 한쪽만 고쳐져 어긋나기 때문이다.
//
// 이 파일은 three.js를 import하지 않는다 — 2D(SVG) 쪽이 WebGL 모듈 전체를 끌고 오지
// 않게 하려는 의도다. 재질(금속성·거칠기 같은 3D 전용 값)은 여기 두지 않고 rankBadge.js에
// 남겨 둔다.
//
// 색은 여기 없다 — 랭크색은 ranks.js의 RANK_COLORS 하나가 원본이다.

// ── 크레스트(방패) 윤곽 ────────────────────────────────────────────────────
// 오른쪽 절반의 점만 위→아래 순서로 적고, mirroredShape()가 좌우로 펼친다. 양 끝은 x=0
// (가운데)이고 y는 단조 비증가다 — 이 규칙만 지키면 펼친 다각형이 절대 자기교차하지 않아
// ExtrudeGeometry의 삼각분할이 깨질 일이 없다(좌표는 작업 때 수치로 검산했다).
// 위로 솟는 뿔·왕관처럼 이 규칙을 벗어나는 요소는 윤곽에 넣지 않고 따로 붙인다.
export const CRESTS = {
  // 거친 원석 — 가장 작고, 어깨가 덜 다듬어졌고 아래 꼭지도 뭉툭하다.
  rough: [[0, 0.90], [0.34, 0.86], [0.60, 0.79], [0.73, 0.60], [0.75, 0.22], [0.65, -0.15], [0.47, -0.49], [0.25, -0.72], [0, -0.84]],
  // 기본 방패 — 깔끔한 어깨, 뾰족한 아래 꼭지.
  plain: [[0, 1.00], [0.38, 0.96], [0.66, 0.86], [0.78, 0.68], [0.78, 0.26], [0.70, -0.12], [0.54, -0.52], [0.30, -0.84], [0, -1.04]],
  // 윗변에 턱(코니스)을 한 단 둔 방패 — 장식이 한 겹 늘었다.
  cornice: [[0, 1.04], [0.44, 1.02], [0.50, 0.91], [0.74, 0.86], [0.80, 0.70], [0.80, 0.26], [0.72, -0.12], [0.56, -0.52], [0.31, -0.84], [0, -1.06]],
  // 각이 선 방패 — 어깨를 깎아 면이 생겼다.
  angular: [[0, 1.06], [0.30, 0.97], [0.58, 0.92], [0.80, 0.73], [0.82, 0.33], [0.74, -0.05], [0.52, -0.50], [0.28, -0.84], [0, -1.08]],
  // 계단식 옆선 — 에메랄드의 계단 컷(step cut)과 같은 결을 윤곽에도 준다.
  stepped: [[0, 1.02], [0.40, 0.98], [0.56, 0.92], [0.58, 0.80], [0.78, 0.76], [0.80, 0.34], [0.74, 0.02], [0.60, -0.40], [0.40, -0.69], [0.22, -0.88], [0, -1.04]],
  // 창끝 — 위아래가 길게 뾰족하다.
  spear: [[0, 1.16], [0.26, 0.94], [0.56, 0.86], [0.80, 0.66], [0.80, 0.24], [0.70, -0.14], [0.48, -0.58], [0.26, -0.88], [0, -1.12]],
  // 허리가 안으로 패인 첨탑형.
  spire: [[0, 1.20], [0.24, 0.95], [0.48, 0.91], [0.67, 0.79], [0.80, 0.55], [0.73, 0.21], [0.80, -0.15], [0.60, -0.52], [0.34, -0.86], [0, -1.10]],
  // 넓고 두툼한 방패.
  broad: [[0, 1.02], [0.36, 0.96], [0.68, 0.90], [0.84, 0.70], [0.84, 0.28], [0.76, -0.10], [0.58, -0.54], [0.32, -0.88], [0, -1.10]],
  // 윗변이 평평하고 넓다 — 가운데 이음선을 넣어 "맞선 둘(듀얼)"로 읽히게 한다.
  twin: [[0, 1.00], [0.38, 1.00], [0.70, 0.88], [0.86, 0.68], [0.86, 0.26], [0.78, -0.12], [0.58, -0.56], [0.32, -0.90], [0, -1.12]],
  // 왕관을 얹을 평평한 턱 + 가장 큰 폭.
  regal: [[0, 1.06], [0.42, 1.05], [0.56, 0.95], [0.80, 0.90], [0.88, 0.70], [0.88, 0.26], [0.80, -0.14], [0.60, -0.58], [0.34, -0.92], [0, -1.16]],
  // 엘리트 — 어깨 끝이 뿔처럼 솟고(견갑) 그 아래 허리가 한 번 들어갔다 나온다. 윗변은 가운데가 살짝 솟은
  // 턱이라 왕관 가운데의 "왕관의 별"이 가장 높다. 아래 꼭지는 프로와 같은 깊이(사다리 칩 박스에 맞춘 한계).
  elite: [[0, 1.02], [0.34, 1.0], [0.5, 0.93], [0.78, 0.9], [0.96, 0.77], [0.86, 0.53], [0.9, 0.22], [0.8, -0.14], [0.6, -0.56], [0.33, -0.9], [0, -1.16]],
};

// ── 랭크별 사양 ────────────────────────────────────────────────────────────
// 아래로 갈수록 값이 커지기만 한다 — "등급이 오르면 한 겹 더 붙는다"가 표에서 바로 보이게.
// crest: 위 CRESTS 키 / gem: 보석 컷 / wings: 한쪽 깃털 수(0이면 날개 없음) /
// crown: 윗변 왕관 가시 수 / rays: 뒤에서 뻗는 광선 수 / laurel: 아래 월계수 /
// blades: 뒤에 교차한 검 / orbit: 궤도 고리 / sparkle: 반짝임 입자.
export const RANK_SPEC = {
  브론즈: { crest: "rough", gem: "raw", wings: 0, crown: 0, rays: 0, laurel: false, blades: false, orbit: 0, sparkle: false },
  실버: { crest: "plain", gem: "cabochon", wings: 2, crown: 0, rays: 0, laurel: false, blades: false, orbit: 0, sparkle: false },
  골드: { crest: "cornice", gem: "cushion", wings: 3, crown: 0, rays: 0, laurel: true, blades: false, orbit: 0, sparkle: false },
  루비: { crest: "angular", gem: "oval", wings: 3, crown: 0, rays: 0, laurel: true, blades: false, orbit: 0, sparkle: false },
  에메랄드: { crest: "stepped", gem: "step", wings: 4, crown: 0, rays: 6, laurel: true, blades: false, orbit: 0, sparkle: false },
  다이아: { crest: "spear", gem: "brilliant", wings: 4, crown: 0, rays: 10, laurel: false, blades: false, orbit: 0, sparkle: false },
  신화: { crest: "spire", gem: "marquise", wings: 5, crown: 3, rays: 14, laurel: false, blades: false, orbit: 1, sparkle: false },
  마스터: { crest: "broad", gem: "pear", wings: 5, crown: 5, rays: 12, laurel: false, blades: false, orbit: 2, sparkle: true },
  듀얼: { crest: "twin", gem: "trillion", wings: 5, crown: 5, rays: 0, laurel: false, blades: true, orbit: 2, sparkle: true },
  프로: { crest: "regal", gem: "halo", wings: 6, crown: 7, rays: 18, laurel: true, blades: true, orbit: 3, sparkle: true },
  // 엘리트(프로 위, ranks.js의 ELITE) — 처음 이름이 "제니스(천정, 하늘 꼭대기)"여서 하늘의 것들로 꾸몄다(이름이 엘리트로 바뀐
  // 뒤에도 그림은 그대로 — 사용자는 이름만 바꿔 달라고 했다). 표의 규칙(아래로 갈수록 붙기만
  // 한다)의 **유일한 예외**다: 월계수 · 검 자리를 **아래 날개**(lowerWings — 위아래 두 쌍, 세라핌)가 대신한다 —
  // 셋이 한 자리에 겹치면 지저분해서다. 그 대신 새것이 여럿 붙는다:
  //   prism   — 금속 · 깃 · 고리가 한 색이 아니라 진주빛 오로라(분홍 → 라일락 → 하늘 → 샴페인)로 흐른다
  //   sky     — 방패 안이 법랑이 아니라 밤하늘(성운 + 별자리)
  //   star    — 보석이 여덟 갈래 나침반 별(gem: "star") + 별을 두른 고리
  //   eliteStar — 왕관 가운데 가시 끝에 구슬 대신 빛나는 네 갈래 별(왕관의 별)
  엘리트: {
    crest: "elite", gem: "star", wings: 7, lowerWings: 4, crown: 7, rays: 24, laurel: false, blades: false, orbit: 3, sparkle: true,
    prism: true, sky: true, eliteStar: true,
  },
};

// 진주빛 오로라(엘리트의 prism) — 2D 그라디언트와 3D 정점색이 같은 네 색을 돌려 쓴다.
export const PRISM_HUES = ["#ff8fe0", "#b49cff", "#8fe9ff", "#ffe7a3"];

// 윤곽의 "윗변"이 가장 넓어지는 x — 위에서 내려오며 폭이 줄기 시작하는(어깨를 지난)
// 지점이 그 끝이다. 왕관 가시를 얹을 수 있는 폭을 여기서 얻는다.
export function topEdgeMaxX(outline) {
  let maxX = 0;
  for (let i = 1; i < outline.length; i++) {
    if (outline[i][0] < outline[i - 1][0]) break;
    maxX = outline[i][0];
  }
  return maxX;
}

// 윤곽의 윗변에서 주어진 x에 해당하는 y. 윗변은 x가 늘어나는 구간이라 그 안에서만
// 선형보간하면 된다(topEdgeMaxX 이하의 x로만 부른다).
export function topEdgeY(outline, x) {
  const ax = Math.abs(x);
  for (let i = 1; i < outline.length; i++) {
    const [x0, y0] = outline[i - 1];
    const [x1, y1] = outline[i];
    if (x1 < x0) break;
    if (ax <= x1) {
      const t = x1 === x0 ? 1 : (ax - x0) / (x1 - x0);
      return y0 + (y1 - y0) * t;
    }
  }
  return outline[0][1];
}

// ── 다듬은 윤곽 ────────────────────────────────────────────────────────────
// 위 CRESTS는 꺾은선이라 그대로 쓰면 모서리가 칼로 자른 종이처럼 각진다. 그래서 그리기
// 직전에 **모서리마다 작은 반경으로 둥글린다** — 각 꼭짓점에서 양옆 변을 따라 radius만큼
// 물러난 두 점을 2차 곡선으로 잇는다(꺾은 자리를 줄로 갈아낸 금속 테처럼 보인다).
// 3D와 2D가 둘 다 이 함수의 결과를 쓰므로 실루엣이 계속 같다.
//
// 가운데 축(x=0) 위의 꼭짓점(위·아래 끝)은 반경을 절반 아래로 줄인다 — 방패 아래 꼭지는
// 뾰족해야 방패로 읽히는데, 같은 반경으로 둥글리면 뭉툭한 달걀이 된다.
// 물러나는 거리는 양옆 변 길이의 40%를 넘지 않는다 — 이웃 꼭짓점의 곡선과 겹치지 않으니
// 같은 점이 두 번 나오지 않고(길이 0인 변 = 깨진 베벨), 윤곽이 자기교차하지도 않는다.
export const CREST_ROUND = 0.05;

export function roundCorners(pts, radius, steps = 3) {
  const count = pts.length;
  const out = [];
  for (let i = 0; i < count; i++) {
    const p = pts[i];
    const a = pts[(i + count - 1) % count];
    const b = pts[(i + 1) % count];
    const la = Math.hypot(a[0] - p[0], a[1] - p[1]);
    const lb = Math.hypot(b[0] - p[0], b[1] - p[1]);
    const r = Math.abs(p[0]) < 1e-9 ? radius * 0.45 : radius;
    const d = Math.min(r, la * 0.4, lb * 0.4);
    const p0 = [p[0] + (a[0] - p[0]) * (d / la), p[1] + (a[1] - p[1]) * (d / la)];
    const p1 = [p[0] + (b[0] - p[0]) * (d / lb), p[1] + (b[1] - p[1]) * (d / lb)];
    for (let k = 0; k <= steps; k++) {
      const t = k / steps, u = 1 - t;
      out.push([
        u * u * p0[0] + 2 * u * t * p[0] + t * t * p1[0],
        u * u * p0[1] + 2 * u * t * p[1] + t * t * p1[1],
      ]);
    }
  }
  return out;
}

// 오른쪽 절반 윤곽(CRESTS의 값) → 좌우로 펼치고 모서리를 둥글린 닫힌 다각형(수학 좌표,
// y가 위로 증가). 양 끝(x=0)은 한 번씩만 쓴다.
export function crestPolygon(outline, scale = 1, radius = CREST_ROUND) {
  const pts = outline.map(([x, y]) => [x * scale, y * scale]);
  for (let i = outline.length - 2; i >= 1; i--) pts.push([-outline[i][0] * scale, outline[i][1] * scale]);
  return radius > 0 ? roundCorners(pts, radius * scale) : pts;
}

// ── 보석 ───────────────────────────────────────────────────────────────────
// 보석은 크레스트 가운데에서 살짝 위(y=GEM_Y)에 앉는다.
export const GEM_Y = 0.1;

const ellipsePts = (rx, ry, count) => Array.from({ length: count }, (_, i) => {
  const a = Math.PI / 2 + (i / count) * Math.PI * 2;
  return [Math.cos(a) * rx, Math.sin(a) * ry];
});

// 쿠션 컷 — 초타원(|x|^p + |y|^p = 1). p가 2면 원, 클수록 네모에 가까워진다.
const superellipsePts = (rx, ry, p, count) => Array.from({ length: count }, (_, i) => {
  const a = Math.PI / 2 + (i / count) * Math.PI * 2;
  const c = Math.cos(a), s = Math.sin(a);
  return [Math.sign(c) * Math.abs(c) ** (2 / p) * rx, Math.sign(s) * Math.abs(s) ** (2 / p) * ry];
});

// 위→왼쪽→아래로 2차/3차 곡선을 따라간 왼쪽 절반 + 거울에 비친 오른쪽 절반(양 끝 한 번씩).
function mirrorLeftHalf(left) {
  const out = left.slice();
  for (let i = left.length - 2; i >= 1; i--) out.push([-left[i][0], left[i][1]]);
  return out;
}

function quadPts(p0, c, p1, steps) {
  return Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps, u = 1 - t;
    return [u * u * p0[0] + 2 * u * t * c[0] + t * t * p1[0], u * u * p0[1] + 2 * u * t * c[1] + t * t * p1[1]];
  });
}

function cubicPts(p0, a, b, p1, steps) {
  return Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps, u = 1 - t;
    return [
      u * u * u * p0[0] + 3 * u * u * t * a[0] + 3 * u * t * t * b[0] + t * t * t * p1[0],
      u * u * u * p0[1] + 3 * u * u * t * a[1] + 3 * u * t * t * b[1] + t * t * t * p1[1],
    ];
  });
}

// 보석 컷의 **위에서 본 윤곽**(거들) — 가운데 (0,0) 기준, 위에서 시작해 반시계 방향.
// 2D는 이 윤곽 안에 면을 나눠 칠하고, 3D는 이 윤곽으로 베젤(보석을 무는 금속 테)을 깎는다
// — 그래서 베젤이 원이 아니라 보석 모양을 따라간다(마퀴즈는 배 모양 테, 계단 컷은 팔각 테).
export function gemOutline(kind) {
  switch (kind) {
    case "raw":
      // 일부러 불규칙하게 적는다 — 브론즈는 "아직 다듬지 않은 돌"이다.
      return [[0.04, 0.34], [-0.2, 0.25], [-0.31, -0.02], [-0.17, -0.28], [0.12, -0.31], [0.3, -0.1], [0.27, 0.2]];
    case "cabochon": return ellipsePts(0.35, 0.35, 32);
    case "cushion": return superellipsePts(0.37, 0.37, 3.2, 32);
    case "oval": return ellipsePts(0.44, 0.33, 32);
    case "step": {
      const w = 0.4, h = 0.31, c = 0.11;
      return [[w - c, h], [-w + c, h], [-w, h - c], [-w, -h + c], [-w + c, -h], [w - c, -h], [w, -h + c], [w, h - c]];
    }
    case "brilliant": return ellipsePts(0.41, 0.41, 32);
    case "marquise": return mirrorLeftHalf(quadPts([0, 0.52], [-0.54, 0], [0, -0.52], 14));
    case "pear": return mirrorLeftHalf(cubicPts([0, 0.47], [-0.26, 0.2], [-0.56, -0.3], [0, -0.45], 16));
    case "trillion":
      // 위아래로 맞세운 삼각 컷 둘을 함께 감싸는 마름모.
      return [[0, 0.47], [-0.31, 0], [0, -0.47], [0.31, 0]];
    case "star": return starGemOutline();
    case "halo":
    default:
      return ellipsePts(0.52, 0.52, 40);
  }
}

// 엘리트의 나침반 별 — 위 · 아래 · 좌 · 우 큰 갈래 넷과 그 사이 짧은 갈래 넷. 위에서 시작해 반시계 방향으로
// 갈래 끝 → 골(안쪽 점)을 번갈아 적는다(16점). 2D는 갈래마다 능선을 두고 양쪽 면을 다르게 칠하고, 3D는 같은 점으로
// 가운데가 솟은 별을 깎는다.
export const STAR_GEM = { long: 0.5, short: 0.33, valley: 0.15 };
export function starGemOutline() {
  const out = [];
  for (let i = 0; i < 16; i++) {
    const a = Math.PI / 2 + (i / 16) * Math.PI * 2;
    const r = i % 2 === 1 ? STAR_GEM.valley : (i % 4 === 0 ? STAR_GEM.long : STAR_GEM.short);
    out.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  return out;
}

// 네 갈래 별(왕관의 별 · 반짝임) — 가운데 (0,0), 갈래 길이 s, 옆선이 안으로 휜다(k가 작을수록 가늘다).
export function fourStarOutline(s, k = 0.16, steps = 5) {
  const out = [];
  for (let i = 0; i < 4; i++) {
    const a0 = Math.PI / 2 + (i / 4) * Math.PI * 2;
    const a1 = a0 + Math.PI / 2;
    const tip0 = [Math.cos(a0) * s, Math.sin(a0) * s];
    const tip1 = [Math.cos(a1) * s, Math.sin(a1) * s];
    const mid = (a0 + a1) / 2;
    const c = [Math.cos(mid) * s * k, Math.sin(mid) * s * k];
    out.push(...quadPts(tip0, c, tip1, steps).slice(0, -1));
  }
  return out;
}

// ── 장식 배치 ──────────────────────────────────────────────────────────────
// 날개·월계수·왕관·검의 **자리**도 3D와 2D가 같은 함수에서 받는다. 예전엔 둘이 각자
// 각도와 길이를 적어 두어 같은 랭크인데 날개 펼침이 달랐다.

// 깃털 한 장의 윤곽 — 뿌리(0,0)에서 +x로 뻗는다. 위(+y) 변이 앞깃(빛을 받는 쪽)이라 조금
// 볼록하고, 아래 변은 뒤로 휘어 들어가며, 촉은 짧게 비스듬히 잘린다(가시와 달라야 날개로 읽힌다).
// 촉으로 갈수록 위로 살짝 감겨 올라간다(curl) — 곧은 깃은 칼날처럼 보인다.
export function featherOutline(len, w, curl = 0.14) {
  const top = cubicPts([0, w * 0.5], [len * 0.3, w * 0.66], [len * 0.72, w * 0.52], [len, w * 0.08], 10);
  const bottom = cubicPts([len * 0.93, -w * 0.12], [len * 0.62, -w * 0.46], [len * 0.28, -w * 0.56], [0, -w * 0.5], 10);
  return [...top, ...bottom].map(([x, y]) => [x, y + curl * len * (x / len) ** 2]);
}

// 날개 — 한쪽에 큰 깃(뒷줄) count장 + 그 사이사이 짧은 덮깃(앞줄) count-1장. 오른쪽(side=1)
// 날개 기준 값이고, 왼쪽은 그리는 쪽에서 좌우로 뒤집는다(회전만으로는 앞깃이 아래로 간다).
// angle은 +x에서 위로 잰 각(라디안). 뿌리는 방패 어깨 안쪽에 묻고, 깃이 방패 밖으로
// 충분히 나오게 길이를 잡는다 — 예전엔 뿌리가 너무 안쪽이라 촉 끝만 보여 가시 같았다.
export function wingFeathers(count) {
  if (!count) return [];
  const spread = 0.3 + count * 0.15;
  const top = 0.25 + spread * 0.6;
  const reach = 0.8 + count * 0.04;
  const out = [];
  for (let i = 0; i < count; i++) {
    const t = count === 1 ? 0 : i / (count - 1);
    out.push({ layer: 0, i, x: 0.5, y: 0.62 - t * 0.5, angle: top - t * spread, len: reach * (1 - t * 0.3), w: 0.3 + (count < 4 ? 0.04 : 0) - t * 0.05 });
  }
  for (let i = 0; i < count - 1; i++) {
    const t = (i + 0.5) / (count - 1);
    out.push({ layer: 1, i, x: 0.56, y: 0.6 - t * 0.5, angle: top - t * spread - 0.05, len: reach * 0.66 * (1 - t * 0.25), w: 0.25 - t * 0.04 });
  }
  return out;
}

// 아래 날개(엘리트의 lowerWings) — 위 날개를 위아래로 뒤집은 거울상이다(세라핌의 두 쌍). 깃은 모두 아래로
// 비스듬히 향하고, 뿌리는 방패 아래 옆구리에 묻는다. flip: 그리는 쪽이 조각을 제 축에 대해 위아래로 뒤집어
// 앉혀야 한다는 표시(앞깃이 아래를 본다). angle은 실제 방향(+x에서 잰 각, 음수 = 아래)이다.
export function lowerWingFeathers(count) {
  return wingFeathers(count).map((f) => ({
    ...f,
    x: f.x - 0.06,
    y: -f.y - 0.05,
    angle: -f.angle - 0.25,
    len: f.len * 0.78,
    w: f.w * 0.9,
    flip: true,
  }));
}

// 잎 한 장 — 뿌리(0,0)에서 +x로 뻗는 볼록렌즈.
export function leafOutline(len, w) {
  return [...quadPts([0, 0], [len * 0.42, w], [len, 0], 8), ...quadPts([len, 0], [len * 0.42, -w], [0, 0], 8).slice(1, -1)];
}

// 월계수 — 방패 아래를 감싸며 옆으로 올라오는 줄기(반지름 LAUREL_R 원호) 위에 잎이 바깥으로
// 비스듬히 돋는다. 위로 갈수록 잎이 작아진다. 오른쪽 기준(왼쪽은 x를 뒤집는다).
export const LAUREL_R = 0.98;
export const LAUREL_FROM = -1.58; // 줄기가 시작하는 각(아래)
export const LAUREL_TO = -0.2;    // 줄기가 끝나는 각(옆)
export function laurelLeaves() {
  const out = [];
  const count = 6;
  for (let i = 0; i < count; i++) {
    const t = i / (count - 1);
    const a = LAUREL_FROM + 0.12 + t * (LAUREL_TO - LAUREL_FROM - 0.12);
    out.push({
      x: Math.cos(a) * LAUREL_R, y: Math.sin(a) * LAUREL_R,
      // 줄기의 진행 방향(a+90°)에서 바깥으로 35°쯤 기울인다 — 안쪽으로 돋는 잎은 방패에
      // 가려 어차피 안 보인다.
      angle: a + Math.PI / 2 - 0.62 + (i % 2) * 0.22,
      len: 0.32 - t * 0.09, w: 0.12 - t * 0.025,
    });
  }
  return out;
}

// 왕관 가시 — 방패 윗변을 따라 앉는다. 가운데가 가장 높다. 밑동을 윤곽선에 맞춰 앉히는
// 게 중요하다(고정 반경으로 늘어놓으면 어깨보다 넓은 가시가 허공에 뜬다). 밑동 폭은 이웃
// 가시와 거의 맞닿게 잡는다 — 가늘면 왕관이 아니라 못을 박아 둔 것처럼 보인다.
export function crownSpan(outline) {
  return topEdgeMaxX(outline) * 0.74;
}

export function crownSpikes(outline, count) {
  const span = crownSpan(outline);
  const height = 0.34 + count * 0.02;
  const spacing = count > 1 ? (2 * span) / (count - 1) : 0.3;
  const halfW = Math.min(0.12, spacing * 0.42);
  return Array.from({ length: count }, (_, i) => {
    const t = count === 1 ? 0.5 : i / (count - 1);
    const x = (t - 0.5) * 2 * span;
    return { x, y: topEdgeY(outline, x) - 0.07, h: height * (1 - Math.abs(t - 0.5) * 1.05), halfW, center: Math.abs(t - 0.5) < 1e-6 };
  });
}

// 왕관 가시 한 개의 윤곽 — 옆선이 안으로 휜 뾰족한 잎(밑동 (0,0), +y로 h).
export function spikeOutline(halfW, h) {
  return [...quadPts([-halfW, 0], [-halfW * 0.42, h * 0.5], [0, h], 6), ...quadPts([0, h], [halfW * 0.42, h * 0.5], [halfW, 0], 6).slice(1)];
}

// 교차한 검 두 자루(듀얼·프로) — 크레스트 뒤에서 X자로. 자루가 아래, 칼끝이 위.
// 한 자루는 축 위의 거리로 적는다: 자루 끝(-hilt) ~ 날밑(-guard) ~ 칼끝(+tip). 교차점을
// 조금 내려(cy) 날밑·자루가 단계 리본 아래로 나오게 하고, 칼끝은 날개 위로 솟게 한다
// (그리는 순서도 날개 앞이다) — 둘 다 가려져 있으면 검이 있는지조차 모른다.
export const BLADE = { tilt: 0.6, cy: -0.15, hilt: 1.3, guard: 0.95, tip: 1.5, halfW: 0.07 };

// 단계(division) 리본 — 크레스트 아래를 가로지르는 띠. 그 랭크의 단계 수만큼 홈을 파고 오른
// 단계까지 보석을 박는다. 띠 폭은 단계 수에서 나온다: 반폭 = (단계 수 - 1) * gap / 2 + pad.
export const RIBBON = { y: -0.66, h: 0.13, gap: 0.24, pad: 0.2, sag: 0.05 };
