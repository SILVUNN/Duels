// 랭크전 패널에 뜨는 티어 엠블럼(3D 배지). 무기 뷰모델(viewmodel.js)과 같은 이유로 전용
// 씬·카메라·렌더러를 따로 둔다 — 메인 게임 렌더러와 무관하고, 패널이 열려 있을 때만 그린다
// (start/stop으로 렌더 루프 자체를 껐다 켠다 — 안 보일 때 매 프레임 그리는 낭비를 막는다).
//
// ── 형태 전면 재설계 (사용자 요청 — "랭크도 좀 더 세련되게 티어 색깔은 그대로 모양만
//    리모델링 좀. 지금보다 훨씬 세련되보이게") ─────────────────────────────────────
// 전까지는 랭크마다 **플라톤 다면체 하나**(사면체·팔면체·12면체·20면체·토러스 노트…)를
// 랭크색으로 칠해 받침 위에 띄우고 빙빙 돌렸다. 색은 랭크마다 달랐지만 모양이 "기하 도형"
// 이어서, 게임 랭크 엠블럼이라기보다 지오메트리 견본처럼 보였다. 그래서 **색은 하나도
// 건드리지 않고(RANK_COLORS 그대로) 형태 언어 자체를 엠블럼(크레스트)으로 바꿨다**:
//
//   1. 10개 랭크가 같은 골격을 공유한다 — **모따기한 방패판(크레스트) + 가운데 물린 보석 +
//      양옆 장식**. 랭크가 오를수록 방패 윤곽이 날카로워지고 장식(날개·광선·왕관·고리)이
//      한 겹씩 늘어난다. 한 집안처럼 보이면서 등급 차이가 실루엣만으로 읽힌다.
//   2. 판은 전부 `ExtrudeGeometry`의 **베벨(모따기)**로 만든다 — 테두리가 빛을 받아
//      금속처럼 번쩍인다. 다면체 원형(primitive)에는 없던 "깎아 만든 물건" 느낌의 핵심.
//   3. 보석은 **실제 세공 컷 단면**을 돌려 만든다(`LatheGeometry` + flatShading) —
//      테이블·크라운·거들·퍼빌리언이 있는 라운드 브릴리언트, 계단 컷(에메랄드), 마퀴즈,
//      페어, 트릴리언… 랭크 이름에 맞는 컷을 쓰고 금속 베젤과 발톱(prong)으로 물려 둔다.
//   4. **환경맵을 만들어 쓴다**(작은 스튜디오 씬 → PMREM). 반사할 환경이 생겼으니
//      금속성(metalness)을 0.9 넘게 올릴 수 있고, 그래서 테두리가 진짜 금속으로 보인다.
//      환경맵을 못 만든 경우엔 금속성을 0.55로 낮춘다 — 반사할 게 없으면 검게 나오니까
//      (예전 이 파일의 "0.6 상한"이 그 이유였고, 이제 환경맵이 그 제약을 풀어 준다).
//   5. 받침(플린스)을 없애고 **정면을 보는 엠블럼**으로 세웠다. 한 바퀴씩 돌지 않고 좌우로
//      천천히 흔들리기만 한다 — 그래야 윤곽과 단계 표시가 늘 읽힌다. 단계(division)는
//      받침 위 구슬 대신 크레스트 아래 **리본에 박힌 보석** 개수로 보여준다.
//
// 색은 여전히 src/ranks.js의 RANK_COLORS 하나에서만 나온다 — 랭크전 패널의 점수 바·라벨·
// 테두리 색(src/ui.js의 --rank-color)과 항상 같다. 한 색에서 네 단계 톤(깊은 그늘 / 본판 /
// 밝은 테 / 보석)을 뽑아 쓰기 때문에 단색 덩어리로 보이지 않으면서 랭크색은 그대로다.
import * as THREE from "three";
import { RANK_COLORS } from "./ranks.js";

const WHITE = new THREE.Color(0xffffff);
const SHADE = new THREE.Color(0x0d1017); // 그늘 톤을 섞을 기준 어둠

const CORE_Y = 0.0;
const SPARKLE_COUNT = 16;
const PIP_GAP = 0.26; // 단계 보석 사이 간격 — 리본 폭도 여기서 따라 나온다

// ── 크레스트(방패) 윤곽 ────────────────────────────────────────────────────
// 오른쪽 절반의 점만 위→아래 순서로 적고, mirroredShape()가 좌우로 펼친다. 양 끝은 x=0
// (가운데)이고 y는 단조 비증가다 — 이 규칙만 지키면 펼친 다각형이 절대 자기교차하지 않아
// ExtrudeGeometry의 삼각분할이 깨질 일이 없다(좌표는 작업 때 수치로 검산했다).
// 위로 솟는 뿔·왕관처럼 이 규칙을 벗어나는 요소는 윤곽에 넣지 않고 따로 붙인다.
const CRESTS = {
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
const RANK_SPEC = {
  브론즈:   { crest: "rough",   gem: "raw",        wings: 0, crown: 0, rays: 0,  laurel: false, blades: false, orbit: 0, sparkle: false, metalness: 0.78, roughness: 0.52, gemRoughness: 0.34, glow: 0.22, trimMix: 0.26 },
  실버:     { crest: "plain",   gem: "cabochon",   wings: 2, crown: 0, rays: 0,  laurel: false, blades: false, orbit: 0, sparkle: false, metalness: 0.92, roughness: 0.26, gemRoughness: 0.14, glow: 0.26, trimMix: 0.40 },
  골드:     { crest: "cornice", gem: "cushion",    wings: 3, crown: 0, rays: 0,  laurel: true,  blades: false, orbit: 0, sparkle: false, metalness: 0.95, roughness: 0.20, gemRoughness: 0.12, glow: 0.30, trimMix: 0.42 },
  루비:     { crest: "angular", gem: "oval",       wings: 3, crown: 0, rays: 0,  laurel: true,  blades: false, orbit: 0, sparkle: false, metalness: 0.88, roughness: 0.24, gemRoughness: 0.06, glow: 0.38, trimMix: 0.42 },
  에메랄드: { crest: "stepped", gem: "step",       wings: 4, crown: 0, rays: 6,  laurel: true,  blades: false, orbit: 0, sparkle: false, metalness: 0.88, roughness: 0.24, gemRoughness: 0.06, glow: 0.38, trimMix: 0.42 },
  다이아:   { crest: "spear",   gem: "brilliant",  wings: 4, crown: 0, rays: 10, laurel: false, blades: false, orbit: 0, sparkle: false, metalness: 0.90, roughness: 0.18, gemRoughness: 0.04, glow: 0.44, trimMix: 0.48 },
  신화:     { crest: "spire",   gem: "marquise",   wings: 5, crown: 3, rays: 14, laurel: false, blades: false, orbit: 1, sparkle: false, metalness: 0.86, roughness: 0.22, gemRoughness: 0.05, glow: 0.52, trimMix: 0.46 },
  마스터:   { crest: "broad",   gem: "pear",       wings: 5, crown: 5, rays: 12, laurel: false, blades: false, orbit: 2, sparkle: true,  metalness: 0.90, roughness: 0.22, gemRoughness: 0.05, glow: 0.56, trimMix: 0.46 },
  듀얼:     { crest: "twin",    gem: "trillion",   wings: 5, crown: 5, rays: 0,  laurel: false, blades: true,  orbit: 2, sparkle: true,  metalness: 0.94, roughness: 0.18, gemRoughness: 0.05, glow: 0.52, trimMix: 0.46 },
  프로:     { crest: "regal",   gem: "halo",       wings: 6, crown: 7, rays: 18, laurel: true,  blades: true,  orbit: 3, sparkle: true,  metalness: 0.96, roughness: 0.14, gemRoughness: 0.03, glow: 0.62, trimMix: 0.55 },
};

// ── 2D 윤곽 만들기 ────────────────────────────────────────────────────────

// 오른쪽 절반 점들을 좌우 대칭으로 펼쳐 닫힌 Shape을 만든다. 양 끝(x=0)은 한 번만 쓴다 —
// 두 번 넣으면 길이 0인 변이 생겨 삼각분할에서 퇴화 삼각형이 나온다.
function mirroredShape(right, scale = 1) {
  const s = new THREE.Shape();
  s.moveTo(right[0][0] * scale, right[0][1] * scale);
  for (let i = 1; i < right.length; i++) s.lineTo(right[i][0] * scale, right[i][1] * scale);
  for (let i = right.length - 2; i >= 1; i--) s.lineTo(-right[i][0] * scale, right[i][1] * scale);
  s.closePath();
  return s;
}

// 윤곽의 "윗변"이 가장 넓어지는 x — 위에서 내려오며 폭이 줄기 시작하는(어깨를 지난)
// 지점이 그 끝이다. 왕관 가시를 얹을 수 있는 폭을 여기서 얻는다.
function topEdgeMaxX(outline) {
  let maxX = 0;
  for (let i = 1; i < outline.length; i++) {
    if (outline[i][0] < outline[i - 1][0]) break;
    maxX = outline[i][0];
  }
  return maxX;
}

// 윤곽의 윗변에서 주어진 x에 해당하는 y. 윗변은 x가 늘어나는 구간이라 그 안에서만
// 선형보간하면 된다(topEdgeMaxX 이하의 x로만 부른다).
function topEdgeY(outline, x) {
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

// 2차/3차 곡선을 점으로 펼친다. 좌우 대칭 윤곽을 mirroredShape로 만들 때 쓴다 —
// Shape의 curveTo로 시작점까지 되돌아오면 그 점이 중복돼 길이 0인 변이 생기고, 거기서
// 베벨 법선이 깨진다. 샘플링해서 넘기면 mirroredShape가 양 끝점을 한 번씩만 쓴다.
// steps가 적을수록 면이 크고 각져서, 보석 컷에는 오히려 그게 맞다.
function sampleQuad(p0, c, p1, steps) {
  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps, u = 1 - t;
    pts.push([
      u * u * p0[0] + 2 * u * t * c[0] + t * t * p1[0],
      u * u * p0[1] + 2 * u * t * c[1] + t * t * p1[1],
    ]);
  }
  return pts;
}

function sampleCubic(p0, a, b, p1, steps) {
  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps, u = 1 - t;
    pts.push([
      u * u * u * p0[0] + 3 * u * u * t * a[0] + 3 * u * t * t * b[0] + t * t * t * p1[0],
      u * u * u * p0[1] + 3 * u * u * t * a[1] + 3 * u * t * t * b[1] + t * t * t * p1[1],
    ]);
  }
  return pts;
}

// 가로로 긴 직사각형(모서리를 조금 자른 형태). 리본·이음선처럼 얇고 긴 판에 쓴다.
function barShape(halfW, halfH, chamfer = 0) {
  const s = new THREE.Shape();
  s.moveTo(-halfW + chamfer, halfH);
  s.lineTo(halfW - chamfer, halfH);
  s.lineTo(halfW, halfH - chamfer);
  s.lineTo(halfW, -halfH + chamfer);
  s.lineTo(halfW - chamfer, -halfH);
  s.lineTo(-halfW + chamfer, -halfH);
  s.lineTo(-halfW, -halfH + chamfer);
  s.lineTo(-halfW, halfH - chamfer);
  s.closePath();
  return s;
}

// 리본(배너) — 양 끝이 제비꼬리처럼 뾰족한 가로 띠. 단계 보석을 여기 박는다.
function ribbonShape(halfW, halfH) {
  const s = new THREE.Shape();
  s.moveTo(-halfW, halfH);
  s.lineTo(halfW, halfH);
  s.lineTo(halfW + halfH * 1.1, halfH * 0.45);
  s.lineTo(halfW + halfH * 0.5, 0);
  s.lineTo(halfW + halfH * 1.1, -halfH * 0.45);
  s.lineTo(halfW, -halfH);
  s.lineTo(-halfW, -halfH);
  s.lineTo(-halfW - halfH * 1.1, -halfH * 0.45);
  s.lineTo(-halfW - halfH * 0.5, 0);
  s.lineTo(-halfW - halfH * 1.1, halfH * 0.45);
  s.closePath();
  return s;
}

// 깃털 한 장 — 뿌리(0,0)에서 +x로 뻗고 끝이 뾰족한 얇은 판. 여러 장을 부채처럼 펼쳐 날개로
// 쓴다. 베벨이 끝을 살짝 둥글려 주기 때문에 촉은 완전한 점이 아니라 아주 짧은 변으로 둔다.
function featherShape(len, width) {
  const s = new THREE.Shape();
  s.moveTo(0, -width * 0.44);
  s.quadraticCurveTo(len * 0.58, -width * 0.52, len, -width * 0.1);
  s.lineTo(len, width * 0.1);
  s.quadraticCurveTo(len * 0.5, width * 0.48, 0, width * 0.5);
  s.closePath();
  return s;
}

// 뾰족한 가시(왕관·광선용) — 밑변 2*halfW, 높이 h인 삼각형.
function spikeShape(halfW, h) {
  const s = new THREE.Shape();
  s.moveTo(-halfW, 0);
  s.lineTo(halfW, 0);
  s.lineTo(0, h);
  s.closePath();
  return s;
}

// 월계수 잎 — 뿌리(0,0)에서 +y로 뻗는 볼록렌즈 모양.
function leafShape(len, width) {
  return mirroredShape(sampleQuad([0, len], [width, len * 0.42], [0, 0], 10));
}

// 검 — 자루에서 +y로 뻗는 날 + 가로 날밑. 듀얼/프로의 뒤에 두 자루를 교차시킨다.
function bladeShape(len, width) {
  const s = new THREE.Shape();
  s.moveTo(-width * 0.5, -len * 0.3);
  s.lineTo(width * 0.5, -len * 0.3);
  s.lineTo(width * 0.5, len * 0.78);
  s.lineTo(0, len);
  s.lineTo(-width * 0.5, len * 0.78);
  s.closePath();
  return s;
}

// 쿠션 컷(골드) — 모서리를 크게 둥글린 사각형. curveSegments를 적게 줘서 둥근 부분도
// 각진 면으로 남는다(실제 쿠션 컷의 큰 면들처럼).
function cushionShape(r) {
  const k = r * 0.55;
  const s = new THREE.Shape();
  // 아랫변 가운데에서 시작해 한 바퀴 돈다 — closePath가 남은 아랫변 절반을 이으므로
  // 시작점을 다시 찍지 않는다(중복 점 = 길이 0인 변 = 깨진 베벨).
  s.moveTo(0, -r);
  s.lineTo(r - k, -r);
  s.quadraticCurveTo(r, -r, r, -r + k);
  s.lineTo(r, r - k);
  s.quadraticCurveTo(r, r, r - k, r);
  s.lineTo(-r + k, r);
  s.quadraticCurveTo(-r, r, -r, r - k);
  s.lineTo(-r, -r + k);
  s.quadraticCurveTo(-r, -r, -r + k, -r);
  s.closePath();
  return s;
}

// 팔각형(에메랄드 계단 컷의 한 단) — 직사각형의 네 귀를 자른 형태 그대로다.
function octagonShape(w, h, cut) {
  const s = new THREE.Shape();
  s.moveTo(-w + cut, h);
  s.lineTo(w - cut, h);
  s.lineTo(w, h - cut);
  s.lineTo(w, -h + cut);
  s.lineTo(w - cut, -h);
  s.lineTo(-w + cut, -h);
  s.lineTo(-w, -h + cut);
  s.lineTo(-w, h - cut);
  s.closePath();
  return s;
}

// 마퀴즈 컷(신화) — 위아래가 뾰족한 배 모양(vesica). 양쪽을 2차 곡선 하나로 그으면
// 끝이 자연히 날카롭게 모인다.
function marquiseShape(len, wide) {
  return mirroredShape(sampleQuad([0, len], [wide, 0], [0, -len], 7));
}

// 페어 컷(마스터) — 위는 뾰족하고 아래는 둥근 물방울.
function pearShape(len, wide) {
  return mirroredShape(sampleCubic([0, len], [wide * 0.55, len * 0.5], [wide, -len * 0.25], [0, -len], 8));
}

// 트릴리언 컷(듀얼) — 삼각형. up이 false면 뒤집어서 두 개를 맞세운다.
function trillionShape(r, up) {
  const s = new THREE.Shape();
  const sign = up ? 1 : -1;
  for (let i = 0; i < 3; i++) {
    const a = Math.PI / 2 + (i / 3) * Math.PI * 2;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r * sign;
    if (i === 0) s.moveTo(x, y);
    else s.lineTo(x, y);
  }
  s.closePath();
  return s;
}

// ── 3D 만들기 ─────────────────────────────────────────────────────────────

// 2D 윤곽 → 테두리를 모따기한 판. 이 배지의 "깎아 만든 물건" 느낌은 거의 전부 여기서 나온다.
// 베벨 크기는 윤곽의 가장 얇은 부분보다 작아야 한다 — 크면 모따기면이 서로 뚫고 지나간다.
// z 범위는 [-bevel, depth+bevel]로 나오므로 depth/2만큼 당겨 z=0에 가운데를 맞춘다
// (x·y는 건드리지 않는다 — geometry.center()를 쓰면 좌우 비대칭 부품의 위치가 틀어진다).
function plate(shape, mat, { depth = 0.12, bevel = 0.028, curveSegments = 16 } = {}) {
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth, curveSegments, steps: 1,
    bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelOffset: 0, bevelSegments: 2,
  });
  geo.translate(0, 0, -depth / 2);
  return new THREE.Mesh(geo, mat);
}

// 보석 세공 단면을 Y축으로 돌려 깎은 면을 만든다. segments가 적을수록 면이 크고 또렷하다
// (라운드 브릴리언트는 16, 거친 컷은 8). 재질의 flatShading과 짝이어야 면이 살아난다.
function lathe(points, segments) {
  return new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), segments);
}

// 라운드 브릴리언트 단면 — 평평한 테이블 → 비스듬한 크라운 → 거들(허리) → 깊은 퍼빌리언.
// 실제 보석 세공의 비율 그대로라, 돌려 깎으면 다이아몬드 실루엣이 그냥 나온다.
function brilliantProfile(r) {
  return [
    [0, r * 0.30], [r * 0.52, r * 0.30], [r, r * 0.07], [r, 0],
    [r * 0.40, -r * 0.62], [0, -r * 1.02],
  ];
}

// 카보숑(실버) — 위는 둥근 돔, 아래는 평평하게 받친 가장 단순한 가공.
function cabochonProfile(r) {
  const pts = [];
  for (let i = 0; i <= 5; i++) {
    const a = (i / 5) * (Math.PI / 2);
    pts.push([Math.sin(a) * r, Math.cos(a) * r * 0.66]);
  }
  pts.push([r * 0.9, -r * 0.14], [0, -r * 0.14]);
  return pts;
}

export function createRankBadge(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

  const scene = new THREE.Scene();
  // 엠블럼이 정면을 보고 서 있으니 화각을 좁게(40°) 두고 멀리서 본다 — 원근이 덜 과장돼
  // 윤곽이 도장처럼 또렷하게 읽힌다. 세로 ±2.26까지 들어오므로 가장 큰 프로(왕관·광선
  // 포함 ±1.5, 날개 폭 ±1.9)도 여유 있게 담긴다.
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 30);
  camera.position.set(0, 0.12, 6.2);
  camera.lookAt(0, 0, 0);

  // 작은 스튜디오 씬을 PMREM으로 구워 환경맵으로 쓴다 — 반사할 환경이 생기면 금속성을
  // 높게 줄 수 있고(아래 metalness 0.78~0.96), 모따기한 테두리에 길게 흐르는 하이라이트가
  // 생긴다. 실패하면(구형 GPU·컨텍스트 문제) 환경맵 없이 가고 금속성만 낮춘다.
  const envMap = makeEnvironment(renderer);
  if (envMap) scene.environment = envMap;
  const hasEnv = Boolean(envMap);

  // 환경맵이 간접광을 거의 다 맡으므로 주변광은 낮게 — 높으면 면 대비가 사라져 납작해진다.
  scene.add(new THREE.AmbientLight(0xffffff, hasEnv ? 0.32 : 0.62));
  const key = new THREE.DirectionalLight(0xffffff, 1.25);
  key.position.set(2.2, 3, 4.2);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x8fb0ff, 0.55);
  rim.position.set(-2.6, -0.6, -3);
  scene.add(rim);
  // 아래에서 올려주는 약한 보조광 — 리본과 아래 꼭지가 통째로 검게 뭉쳐 보이지 않게 한다.
  const fill = new THREE.DirectionalLight(0xffffff, 0.32);
  fill.position.set(0, -2.4, 1.8);
  scene.add(fill);
  // 랭크색 점광원 — 배지 주변 공기가 그 랭크 색으로 물든다. 색은 buildBadge가 바꾼다.
  const tint = new THREE.PointLight(0xffffff, 1.7, 8);
  tint.position.set(0, 0.3, 1.9);
  scene.add(tint);

  // 엠블럼 본체 — 좌우로 천천히 흔들리기만 한다(한 바퀴 돌지 않는다).
  const core = new THREE.Group();
  core.position.y = CORE_Y;
  scene.add(core);
  // 궤도 고리·반짝임 — 본체와 다른 방향·속도로 돈다.
  const orbit = new THREE.Group();
  orbit.position.y = CORE_Y;
  scene.add(orbit);

  let sparkles = [];
  let rafId = null;
  let shownKey = null; // 같은 티어를 다시 요청하면 다시 만들지 않는다(사다리 호버 대비)

  // ── 환경맵 ──────────────────────────────────────────────────────────────
  // 어두운 방 + 소프트박스 세 개. 위는 흰 큰 광원(테두리에 흐르는 하이라이트), 좌우는
  // 차갑고 따뜻한 작은 광원 — 금속 반사에 두 색이 섞여야 단색 덩어리로 안 보인다.
  // MeshBasicMaterial의 색은 1을 넘겨도 되고(HDR), PMREM이 그 밝기를 그대로 굽는다.
  function makeEnvironment(r) {
    let pmrem = null;
    const scrap = [];
    try {
      const envScene = new THREE.Scene();
      const addBox = (w, h, d, pos, rgb) => {
        const geo = new THREE.BoxGeometry(w, h, d);
        const mat = new THREE.MeshBasicMaterial();
        mat.color.setRGB(rgb[0], rgb[1], rgb[2]);
        const mesh = new THREE.Mesh(geo, mat);
        mesh.position.set(pos[0], pos[1], pos[2]);
        envScene.add(mesh);
        scrap.push(geo, mat);
        return mesh;
      };
      // 방 — 안쪽 면만 보이게 뒤집은 큰 상자.
      const roomGeo = new THREE.BoxGeometry(14, 14, 14);
      const roomMat = new THREE.MeshBasicMaterial({ side: THREE.BackSide });
      roomMat.color.setRGB(0.03, 0.035, 0.05);
      envScene.add(new THREE.Mesh(roomGeo, roomMat));
      scrap.push(roomGeo, roomMat);
      addBox(7, 0.3, 7, [0, 5.4, 0], [5.2, 5.2, 5.2]);      // 위 큰 소프트박스
      addBox(0.3, 5, 5, [-5, 0.4, 1.6], [0.9, 1.3, 3.0]);   // 왼쪽 — 차가운 쪽
      addBox(0.3, 5, 5, [5, -0.2, 1.2], [3.0, 2.0, 1.0]);   // 오른쪽 — 따뜻한 쪽
      addBox(5, 0.3, 5, [0, -5.2, 0], [0.5, 0.55, 0.7]);    // 바닥 반사
      pmrem = new THREE.PMREMGenerator(r);
      const texture = pmrem.fromScene(envScene, 0.035).texture;
      return texture;
    } catch (err) {
      console.warn("[rankBadge] 환경맵을 만들지 못해 금속성을 낮춰 그립니다", err);
      return null;
    } finally {
      for (const item of scrap) item.dispose?.();
      pmrem?.dispose();
    }
  }

  // 그룹 하나를 비우고 그 안의 모든 지오메트리/재질을 해제한다. 랭크 사다리에서 커서를
  // 옮길 때마다 setTier가 불려 다시 만들기 때문에, 중첩된 자식까지 빠뜨리지 않고 지운다.
  // (scene.environment는 재질이 아니라 씬에 걸려 있어 여기서 해제되지 않는다 — 한 번
  // 구워서 배지가 살아 있는 동안 계속 쓴다.)
  function clearGroup(g) {
    for (const child of [...g.children]) {
      child.traverse((obj) => {
        obj.geometry?.dispose?.();
        const mat = obj.material;
        if (Array.isArray(mat)) mat.forEach((m) => m.dispose?.());
        else mat?.dispose?.();
      });
      g.remove(child);
    }
  }

  // ── 재질 ────────────────────────────────────────────────────────────────
  // 랭크색 하나에서 네 단계 톤을 뽑는다 — 그늘(뒤판) / 본판 / 밝은 테 / 보석. 색을 새로
  // 정하는 게 아니라 같은 색의 명암만 쓰기 때문에 랭크색은 그대로 유지된다.
  function makeMaterials(spec, baseColor) {
    const metalness = hasEnv ? spec.metalness : 0.55;
    const frame = new THREE.MeshStandardMaterial({
      color: SHADE.clone().lerp(baseColor, 0.14),
      roughness: Math.min(0.6, spec.roughness + 0.22), metalness,
      envMapIntensity: 0.85,
    });
    const body = new THREE.MeshStandardMaterial({
      color: baseColor.clone().lerp(SHADE, 0.45),
      emissive: baseColor.clone().multiplyScalar(0.12), emissiveIntensity: 0.6,
      roughness: spec.roughness + 0.1, metalness,
      envMapIntensity: 0.95,
    });
    const trim = new THREE.MeshStandardMaterial({
      color: baseColor.clone().lerp(WHITE, spec.trimMix),
      emissive: baseColor.clone().multiplyScalar(0.16), emissiveIntensity: 0.8,
      roughness: spec.roughness, metalness,
      envMapIntensity: 1.1,
    });
    // 보석만 MeshPhysicalMaterial — clearcoat(래커 한 겹)가 깎인 면 위에 또렷한 흰
    // 하이라이트를 얹어 준다. flatShading은 컷 면이 뭉개지지 않게 하는 핵심이다.
    const gem = new THREE.MeshPhysicalMaterial({
      color: baseColor.clone(),
      emissive: baseColor.clone().multiplyScalar(0.3), emissiveIntensity: spec.glow,
      roughness: spec.gemRoughness, metalness: 0.05,
      clearcoat: 1, clearcoatRoughness: 0.06,
      envMapIntensity: hasEnv ? 1.5 : 0.6,
      flatShading: true,
    });
    return { frame, body, trim, gem };
  }

  // ── 부품 ────────────────────────────────────────────────────────────────

  // 크레스트 — 어두운 뒤판 / 랭크색 밝은 테 / 그 안에 살짝 들어간 본판, 세 겹을 겹쳐
  // "밝은 테에 면이 박힌" 배지처럼 보이게 한다. 본판 앞면을 테 앞면보다 조금 뒤에 둬서
  // 깎아 파낸 것처럼 읽힌다(CSG 없이 깊이만으로 내는 효과다).
  function addCrest(spec, m) {
    const outline = CRESTS[spec.crest];
    const back = plate(mirroredShape(outline, 1.085), m.frame, { depth: 0.1, bevel: 0.03 });
    back.position.z = -0.08;
    const frame = plate(mirroredShape(outline, 1), m.trim, { depth: 0.16, bevel: 0.03 });
    const field = plate(mirroredShape(outline, 0.82), m.body, { depth: 0.14, bevel: 0.026 });
    field.position.z = -0.025;
    core.add(back, frame, field);

    // 듀얼 — 가운데를 세로로 가르는 밝은 이음선. "맞선 둘"이 실루엣에서 읽히게 한다.
    if (spec.crest === "twin") {
      const seam = plate(barShape(0.035, 0.92, 0.03), m.trim, { depth: 0.2, bevel: 0.014 });
      seam.position.set(0, -0.04, 0.05);
      core.add(seam);
    }
  }

  // 날개 — 깃털 판 여러 장을 부채처럼 펼친다. 위 깃털이 가장 길고 아래로 갈수록 짧아지며,
  // 한 장씩 뒤로 물려 겹쳐 쌓인 깊이가 생긴다.
  function addWings(count, m) {
    for (const side of [1, -1]) {
      for (let i = 0; i < count; i++) {
        const t = count === 1 ? 0 : i / (count - 1);
        const len = 0.98 * (1 - t * 0.3);
        const feather = plate(featherShape(len, 0.22 - t * 0.03), i % 2 === 0 ? m.trim : m.body,
          { depth: 0.07, bevel: 0.018, curveSegments: 10 });
        const angle = 0.52 - t * 0.95; // 위로 30°에서 아래로 24°까지 펼친다
        feather.position.set(side * 0.56, 0.5 - t * 0.26, -0.2 - i * 0.015);
        feather.rotation.z = side === 1 ? angle : Math.PI - angle;
        core.add(feather);
      }
    }
  }

  // 왕관 — 방패의 윗변을 따라 가시를 얹는다. 가운데가 가장 높고 바깥으로 갈수록 낮아진다.
  // 가시 밑동을 윤곽선에 맞춰 앉히는 게 중요하다 — 고정 반경으로 늘어놓으면 어깨보다
  // 넓은 가시가 방패 밖 허공에 떠 버린다.
  function addCrown(count, m, outline, height) {
    const span = topEdgeMaxX(outline) * 0.74;
    for (let i = 0; i < count; i++) {
      const t = count === 1 ? 0.5 : i / (count - 1);
      const x = (t - 0.5) * 2 * span;
      const h = height * (1 - Math.abs(t - 0.5) * 1.05);
      const spike = plate(spikeShape(0.075, h), i === (count - 1) / 2 ? m.trim : m.body,
        { depth: 0.1, bevel: 0.022 });
      spike.position.set(x, topEdgeY(outline, x) - 0.07, 0.01);
      core.add(spike);
    }
  }

  // 광선 — 크레스트 뒤에서 사방으로 뻗는 얇은 가시. 테두리 밖으로 삐져나온 끝만 보여
  // "빛이 뒤에서 뻗어 나온다"로 읽힌다.
  function addRays(count, m, { inner, outer }) {
    for (let i = 0; i < count; i++) {
      const s = new THREE.Shape();
      s.moveTo(-0.042, inner);
      s.lineTo(0.042, inner);
      s.lineTo(0, outer);
      s.closePath();
      const ray = plate(s, m.trim, { depth: 0.04, bevel: 0.014 });
      ray.rotation.z = (i / count) * Math.PI * 2;
      ray.position.z = -0.22;
      core.add(ray);
    }
  }

  // 월계수 — 아래 양옆으로 내려가며 작아지는 잎. 잎은 지나는 호의 접선 방향을 본다.
  function addLaurel(m) {
    const count = 5;
    for (const side of [1, -1]) {
      for (let i = 0; i < count; i++) {
        const t = i / (count - 1);
        const angle = -0.28 - t * 0.95;
        const radius = 0.92 - t * 0.06;
        const leaf = plate(leafShape(0.34 - t * 0.08, 0.1), i % 2 === 0 ? m.trim : m.body,
          { depth: 0.06, bevel: 0.018, curveSegments: 10 });
        leaf.position.set(side * Math.cos(angle) * radius, Math.sin(angle) * radius, -0.14);
        leaf.rotation.z = side === 1 ? angle - Math.PI / 2 : Math.PI / 2 - angle;
        core.add(leaf);
      }
    }
  }

  // 검 두 자루 — 크레스트 뒤에서 X로 교차한다. 날은 밝은 테 색, 날밑은 어두운 금속.
  function addBlades(m) {
    const tilt = 0.62;      // 날이 기운 각(라디안) — 두 자루가 X로 교차한다
    const guardAt = 0.44;   // 자루 쪽으로 이 거리에 날밑을 끼운다
    for (const side of [1, -1]) {
      const angle = side * tilt;
      const blade = plate(bladeShape(1.5, 0.12), m.trim, { depth: 0.07, bevel: 0.016 });
      blade.rotation.z = angle;
      blade.position.set(side * 0.1, 0.02, -0.3);
      // 날의 로컬 (0, -guardAt)을 같은 각으로 돌린 자리 — 날밑이 날에 수직으로 꽂힌다.
      const guard = plate(barShape(0.3, 0.05, 0.03), m.frame, { depth: 0.09, bevel: 0.018 });
      guard.rotation.z = angle;
      guard.position.set(
        side * 0.1 + Math.sin(angle) * guardAt,
        0.02 - Math.cos(angle) * guardAt,
        -0.28,
      );
      core.add(blade, guard);
    }
  }

  // ── 보석 ────────────────────────────────────────────────────────────────
  // 컷은 랭크 이름에 맞춘다. 돌려 깎은 컷(lathe)은 축이 Y라서 테이블이 카메라를 보도록
  // x축으로 -90° 돌려 세우고, 판으로 만든 컷(extrude)은 애초에 정면을 본다.
  function makeGem(spec, m) {
    const g = new THREE.Group();
    switch (spec.gem) {
      case "raw": {
        // 아직 깎지 않은 원석 — 12면체를 비대칭으로 눌러 굴린 덩어리에 작은 조각 둘.
        const chunk = new THREE.Mesh(new THREE.DodecahedronGeometry(0.34, 0), m.gem);
        chunk.scale.set(1.12, 0.92, 0.8);
        chunk.rotation.set(0.5, 0.8, 0.25);
        g.add(chunk);
        for (const [x, y, r, rot] of [[0.26, -0.2, 0.1, 0.7], [-0.24, 0.18, 0.085, 1.4]]) {
          const chip = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), m.gem);
          chip.position.set(x, y, 0.04);
          chip.rotation.set(rot, rot * 1.6, rot * 0.4);
          g.add(chip);
        }
        break;
      }
      case "cabochon": {
        const dome = new THREE.Mesh(lathe(cabochonProfile(0.36), 12), m.gem);
        dome.rotation.x = Math.PI / 2;
        g.add(dome);
        break;
      }
      case "cushion": {
        const stone = plate(cushionShape(0.33), m.gem, { depth: 0.18, bevel: 0.09, curveSegments: 3 });
        g.add(stone);
        break;
      }
      case "oval": {
        // 오벌 브릴리언트 — 라운드 브릴리언트를 가로로 늘인 컷.
        const stone = new THREE.Mesh(lathe(brilliantProfile(0.36), 12), m.gem);
        stone.rotation.x = Math.PI / 2;
        stone.scale.set(1.18, 1, 0.84);
        g.add(stone);
        break;
      }
      case "step": {
        // 계단 컷 — 팔각형 단을 세 겹 쌓아 올린다. 실제 에메랄드 컷의 단이 그대로 보인다.
        const steps = [[0.38, 0.28, 0.09], [0.3, 0.21, 0.075], [0.21, 0.14, 0.055]];
        steps.forEach(([w, h, cut], i) => {
          const tier = plate(octagonShape(w, h, cut), m.gem, { depth: 0.07, bevel: 0.028 });
          tier.position.z = i * 0.055;
          g.add(tier);
        });
        break;
      }
      case "brilliant": {
        const stone = new THREE.Mesh(lathe(brilliantProfile(0.4), 16), m.gem);
        stone.rotation.x = Math.PI / 2;
        g.add(stone);
        break;
      }
      case "marquise": {
        const stone = plate(marquiseShape(0.52, 0.42), m.gem, { depth: 0.16, bevel: 0.075, curveSegments: 5 });
        g.add(stone);
        break;
      }
      case "pear": {
        const stone = plate(pearShape(0.46, 0.36), m.gem, { depth: 0.16, bevel: 0.07, curveSegments: 5 });
        g.add(stone);
        break;
      }
      case "trillion": {
        // 삼각 컷 둘을 위아래로 맞세운다 — 크레스트의 이음선과 같은 "맞선 둘" 주제.
        for (const up of [true, false]) {
          const stone = plate(trillionShape(0.33, up), m.gem, { depth: 0.15, bevel: 0.05 });
          stone.position.y = up ? 0.13 : -0.13;
          g.add(stone);
        }
        break;
      }
      case "halo":
      default: {
        // 헤일로 — 큰 브릴리언트 하나를 작은 보석 열 개가 둘러싼다(최상위만).
        const center = new THREE.Mesh(lathe(brilliantProfile(0.37), 16), m.gem);
        center.rotation.x = Math.PI / 2;
        g.add(center);
        for (let i = 0; i < 10; i++) {
          const a = (i / 10) * Math.PI * 2;
          const small = new THREE.Mesh(lathe(brilliantProfile(0.1), 8), m.gem);
          small.rotation.x = Math.PI / 2;
          small.position.set(Math.cos(a) * 0.5, Math.sin(a) * 0.5, -0.02);
          g.add(small);
        }
        break;
      }
    }
    return g;
  }

  // 보석을 금속 베젤(테)과 발톱(prong) 넷으로 물려 크레스트 가운데에 앉힌다 — 보석이
  // 그냥 박혀 있는 것과 세팅된 것의 차이가 "세공품" 느낌을 가른다.
  function addGem(spec, m) {
    const setting = spec.gem === "halo" ? 0.66 : 0.5;
    // 깊이 순서가 중요하다 — 방패 본판 앞면이 z≈0.07이라, 받침과 베젤을 그보다 앞에
    // 둬야 판 속에 묻히지 않고 "판 위에 물린 보석"으로 보인다.
    const seat = new THREE.Mesh(new THREE.CylinderGeometry(setting * 0.94, setting * 1.02, 0.07, 32), m.frame);
    seat.rotation.x = Math.PI / 2;
    seat.position.set(0, 0.1, 0.085);
    const bezel = new THREE.Mesh(new THREE.TorusGeometry(setting, 0.045, 6, 32), m.trim);
    bezel.position.set(0, 0.1, 0.095);
    core.add(bezel, seat);
    for (let i = 0; i < 4; i++) {
      const a = Math.PI / 4 + (i / 4) * Math.PI * 2;
      const prong = plate(spikeShape(0.045, 0.16), m.trim, { depth: 0.07, bevel: 0.016 });
      prong.position.set(Math.cos(a) * setting, 0.1 + Math.sin(a) * setting, 0.12);
      prong.rotation.z = a + Math.PI / 2; // 바깥이 아니라 보석 쪽(안)을 향해 물린다
      core.add(prong);
    }
    const gem = makeGem(spec, m);
    gem.position.set(0, 0.1, 0.17);
    core.add(gem);
  }

  // 단계(division) — 크레스트 아래 리본에 보석을 단계 수만큼 박는다. 랭크마다 단계 수가
  // 3/4/5로 다르고(ranks.js의 RANK_TIERS) 프로는 없다. 예전엔 돌지 않는 받침 위 구슬로
  // 뒀는데, 이제 엠블럼 자체가 돌지 않으니 엠블럼에 붙여도 늘 정면에서 보인다.
  function addRibbon(count, m) {
    const halfW = (count - 1) * PIP_GAP / 2 + 0.17; // 보석이 놓이는 폭 + 양쪽 여백
    const band = plate(ribbonShape(halfW, 0.13), m.frame, { depth: 0.1, bevel: 0.022 });
    band.position.set(0, -0.62, 0.12);
    const lip = plate(ribbonShape(halfW, 0.145), m.trim, { depth: 0.07, bevel: 0.018 });
    lip.position.set(0, -0.62, 0.08);
    core.add(lip, band);
    for (let i = 0; i < count; i++) {
      const pip = new THREE.Mesh(lathe(brilliantProfile(0.072), 8), m.gem);
      pip.rotation.x = Math.PI / 2;
      pip.position.set((i - (count - 1) / 2) * PIP_GAP, -0.62, 0.19);
      core.add(pip);
    }
  }

  // 궤도 고리 — 기울기를 달리한 금속 띠. 본체와 반대로 돌아 입체감을 만든다.
  function addOrbit(count, m) {
    const tilts = [[Math.PI / 2.4, 0], [Math.PI / 1.75, 0.55], [Math.PI / 3, -0.7]];
    for (let i = 0; i < count; i++) {
      const [rotX, rotY] = tilts[i];
      const ring = new THREE.Mesh(new THREE.TorusGeometry(1.42 + i * 0.1, 0.02 - i * 0.004, 8, 64), m.trim);
      ring.rotation.set(rotX, rotY, 0);
      orbit.add(ring);
    }
  }

  // 반짝임 입자 — 궤도를 따라 돌며 위아래로 흔들린다(마스터 이상).
  function addSparkles(m) {
    const geo = new THREE.OctahedronGeometry(0.045, 0);
    for (let i = 0; i < SPARKLE_COUNT; i++) {
      const mesh = new THREE.Mesh(geo, m.trim);
      const angle = (i / SPARKLE_COUNT) * Math.PI * 2;
      const radius = 1.2 + (i % 4) * 0.12;
      mesh.position.set(Math.cos(angle) * radius, ((i % 7) / 7 - 0.5) * 1.5, Math.sin(angle) * radius);
      mesh.userData.phase = (i / SPARKLE_COUNT) * Math.PI * 2;
      mesh.userData.baseY = mesh.position.y;
      orbit.add(mesh);
      sparkles.push(mesh);
    }
  }

  function buildBadge(rank, division) {
    clearGroup(core);
    clearGroup(orbit);
    sparkles = [];

    const spec = RANK_SPEC[rank] ?? RANK_SPEC.브론즈;
    const baseColor = new THREE.Color(RANK_COLORS[rank] ?? RANK_COLORS.브론즈);
    const m = makeMaterials(spec, baseColor);
    tint.color.copy(baseColor);

    // 뒤 → 앞 순서로 쌓는다.
    if (spec.rays) addRays(spec.rays, m, { inner: 0.7, outer: rank === "프로" ? 1.5 : 1.34 });
    if (spec.blades) addBlades(m);
    if (spec.wings) addWings(spec.wings, m);
    addCrest(spec, m);
    if (spec.laurel) addLaurel(m);
    if (spec.crown) addCrown(spec.crown, m, CRESTS[spec.crest], 0.34 + spec.crown * 0.02);
    addGem(spec, m);
    if (division) addRibbon(division, m);
    if (spec.orbit) addOrbit(spec.orbit, m);
    if (spec.sparkle) addSparkles(m);

    core.rotation.set(0, 0, 0);
    orbit.rotation.set(0, 0, 0);
  }

  // rankProgress: ranks.js의 getRankInfo/getRankProgress가 돌려주는 { rank, division, ... }.
  // 랭크 사다리의 미리보기(src/ui.js)도 같은 모양의 객체를 직접 만들어 넘긴다.
  // 같은 티어를 다시 요청하면 아무것도 하지 않는다 — 사다리 호버/프로필 갱신으로 같은
  // 값이 여러 번 들어와도 판 수십 장을 다시 깎지 않게.
  function setTier(rankProgress) {
    const key = `${rankProgress.rank}/${rankProgress.division ?? 0}`;
    if (key === shownKey) return;
    shownKey = key;
    buildBadge(rankProgress.rank, rankProgress.division);
  }

  function resize() {
    const w = canvas.clientWidth || 1;
    const h = canvas.clientHeight || 1;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }

  function frame() {
    const t = performance.now() / 1000;
    // 엠블럼은 한 바퀴 돌지 않는다 — 좌우로 ±17°만 흔들려 윤곽과 단계 리본이 늘 읽히면서도
    // 모따기한 테두리가 각도에 따라 빛을 바꿔 받아 입체로 보인다.
    core.rotation.y = Math.sin(t * 0.55) * 0.3;
    core.rotation.x = Math.sin(t * 0.41) * 0.055;
    core.position.y = CORE_Y + Math.sin(t * 1.1) * 0.045;
    // 궤도는 본체와 반대로, 더 느리게 — 두 축이 엇갈려 돌면 입체감이 살아난다.
    orbit.rotation.y -= 0.006;
    orbit.rotation.z = Math.sin(t * 0.5) * 0.12;
    orbit.position.y = core.position.y;
    for (const spark of sparkles) {
      spark.position.y = spark.userData.baseY + Math.sin(t * 2 + spark.userData.phase) * 0.12;
      spark.rotation.y += 0.05;
      spark.rotation.x += 0.03;
    }
    // 주광을 작은 호로 움직여 하이라이트가 모따기한 테두리 위를 천천히 지나가게 한다 —
    // 가만히 있는 조명으로는 금속이 사진처럼 멈춰 보인다.
    key.position.set(Math.cos(t * 0.33) * 2.4 + 0.4, 3, 4.2);
    rim.intensity = 0.55 + Math.sin(t * 2.2) * 0.14;
    tint.intensity = 1.6 + Math.sin(t * 1.7) * 0.35;
    resize();
    renderer.render(scene, camera);
    rafId = requestAnimationFrame(frame);
  }

  function start() {
    if (rafId !== null) return;
    resize();
    frame();
  }

  function stop() {
    if (rafId !== null) cancelAnimationFrame(rafId);
    rafId = null;
  }

  return { setTier, start, stop };
}
