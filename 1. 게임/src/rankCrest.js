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
};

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
