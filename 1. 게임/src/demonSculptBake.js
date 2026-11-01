// 악마 페인트볼 건의 조각 원본 — 게임은 이 파일을 불러오지 않는다. 뜨고 간소화하는 데 십수 초가 걸려서(시작이 멈춘다) 미리 구운 결과를 demonGunData.js에 넣어 둔다.
// 모양을 고쳤으면 게임을 띄운 브라우저 콘솔에서 다시 구워 그 파일의 문자열을 바꾼다:
//   (await import("./src/demonSculptBake.js")).bakeDemonGun()
//
// 왜 상자와 원뿔이 아니라 SDF인가: 레전드 스킨인데 상자에 눈을 붙인 모양이라 장난감처럼 보였다(사용자 요청 — "더 세련되고 고퀄이게"). 뼈가 녹아 붙은 곡면은
// 기본 도형을 겹쳐서는 안 나온다. 사람 몸을 깎는 도구(sdfMesh.js)를 그대로 쓴다.
//
// 좌표: 해골·뚜껑·턱은 해골 중심을 원점으로 하고 +z가 얼굴이다. 몸통·총열·아가리는 총 모델 좌표(-z가 앞)다. 얼굴과 몸통은 좌우 대칭이라 x를 절댓값으로 접어 절반만 잰다.
import { meshSDF, refineMesh, decimate, ellipsoid, roundCone, capsule, roundBox, blend, smin, smax, noise3 } from "./sdfMesh.js";
import { DEMON_PARTS } from "./demonSculpt.js";

// 머리뼈를 자르는 높이 — 위쪽이 호퍼 뚜껑이고 안은 비어 있다.
const CUT = 0.036;
const POS_RANGE = 0.7;

function rough(d, x, y, z, freq, amount) {
  return Math.abs(d) < 0.008 ? d + noise3(x * freq, y * freq, z * freq) * amount : d;
}

function skullField() {
  const solid = blend([
    ellipsoid([0, 0.014, -0.01], [0.05, 0.047, 0.058]), // 머리뼈
    roundCone([0, -0.008, 0.026], [0, -0.036, 0.037], 0.03, 0.021), // 얼굴뼈
    capsule([0.027, 0.012, 0.05], [0.005, 0.005, 0.056], 0.0072), // 눈썹뼈
    capsule([0.034, -0.018, 0.033], [0.049, -0.02, 0.002], 0.0068), // 광대뼈
    capsule([0.034, -0.018, 0.033], [0.016, -0.024, 0.044], 0.0078),
    roundCone([0, -0.03, -0.022], [0, -0.086, -0.006], 0.028, 0.015), // 목 — 몸통으로 이어지는 급탄구
  ], 0.012, 0.03);
  const carve = blend([
    ellipsoid([0.0225, -0.006, 0.055], [0.0155, 0.0135, 0.02]), // 눈구멍
    roundCone([0, -0.016, 0.062], [0.0045, -0.03, 0.062], 0.0028, 0.0058), // 콧구멍
    ellipsoid([0.058, -0.004, 0.012], [0.012, 0.02, 0.022]), // 관자놀이의 우묵한 곳
  ], 0.003, 0.02);
  const teeth = [];
  for (let i = 0; i < 4; i++) {
    const x = 0.0036 + i * 0.0072;
    teeth.push(ellipsoid([x, -0.0545 + i * 0.0006, 0.053 - x * x * 10], [0.0033, 0.0062, 0.0034]));
  }
  const upper = blend(teeth, 0.0008, 0.01);
  return (x, y, z) => {
    const ax = Math.abs(x);
    const d = smin(smax(solid(ax, y, z), -carve(ax, y, z), 0.0035), upper(ax, y, z), 0.0012);
    return rough(d, x, y, z, 110, 0.0006);
  };
}

function jawField() {
  const bone = blend([
    capsule([0.041, -0.024, 0.002], [0.042, -0.054, 0.012], 0.0062),
    capsule([0.042, -0.054, 0.012], [0.032, -0.066, 0.034], 0.007),
    capsule([0.032, -0.066, 0.034], [0.012, -0.071, 0.05], 0.007),
    capsule([0.012, -0.071, 0.05], [0, -0.073, 0.054], 0.0078),
  ], 0.008, 0.02);
  const teeth = [];
  for (let i = 0; i < 4; i++) {
    const x = 0.0032 + i * 0.0066;
    teeth.push(ellipsoid([x, -0.0615, 0.047 - x * x * 10], [0.003, 0.0055, 0.003]));
  }
  const lower = blend(teeth, 0.0008, 0.01);
  return (x, y, z) => {
    const ax = Math.abs(x);
    return rough(smin(bone(ax, y, z), lower(ax, y, z), 0.0012), x, y, z, 110, 0.0005);
  };
}

// 몸통 — 뒤쪽이 뿔 달린 악마의 얼굴로 녹아 들어간다. 1인칭에서 가장 크게 보이는 면이다.
function receiverField() {
  const hull = blend([
    roundBox([0, 0.002, -0.095], [0.039, 0.049, 0.14], 0.024),
    ellipsoid([0, 0.004, 0.034], [0.049, 0.056, 0.046]),
    roundCone([0, 0.012, 0.068], [0, -0.014, 0.083], 0.017, 0.0115), // 콧등
    capsule([0.04, 0.036, 0.062], [0.007, 0.021, 0.08], 0.009), // 눈썹뼈
    capsule([0.047, -0.012, 0.048], [0.026, -0.038, 0.072], 0.009), // 광대
  ], 0.012, 0.03);
  const plates = [];
  for (let i = 0; i < 5; i++) {
    const z = -0.205 + i * 0.045;
    plates.push(roundBox([0.0405, 0.004, z], [0.0075, 0.036, 0.024], 0.006, [0, -0.12, 0])); // 옆구리 판 — 비늘처럼 겹친다
    plates.push(ellipsoid([0, 0.0455, z], [0.017, 0.0115, 0.021])); // 등 비늘 — 조준할 때 고리 아래로 숨을 만큼만 솟는다
  }
  const armor = blend(plates, 0.0025, 0.015);
  const carve = blend([
    ellipsoid([0.024, 0.012, 0.082], [0.0155, 0.0085, 0.014], [0, 0, 0.35]), // 눈구멍
    roundBox([0, -0.031, 0.082], [0.027, 0.0085, 0.016], 0.006), // 입
  ], 0.002, 0.02);
  return (x, y, z) => {
    const ax = Math.abs(x);
    const d = smax(smin(hull(ax, y, z), armor(ax, y, z), 0.0022), -carve(ax, y, z), 0.0026);
    return rough(d, x, y, z, 70, 0.0005);
  };
}

// 척추 총열 — 등뼈 마디가 앞으로 갈수록 작아지고 그 사이로 용암이 비친다(안쪽 관은 viewmodel.js가 넣는다).
function spineField() {
  const parts = [];
  for (let i = 0; i < 6; i++) {
    const z = -0.252 - i * 0.047;
    const k = 1 - i * 0.055;
    parts.push(ellipsoid([0, -0.005, z], [0.03 * k, 0.03 * k, 0.0125]));
    parts.push(roundCone([0, 0.018 * k, z], [0, 0.046 * k, z + 0.016], 0.0078 * k, 0.0024));
    parts.push(roundCone([0.024 * k, -0.006, z], [0.05 * k, -0.012, z + 0.012], 0.0062 * k, 0.0022));
  }
  const bone = blend(parts, 0.0035, 0.02);
  return (x, y, z) => rough(bone(Math.abs(x), y, z), x, y, z, 110, 0.0005);
}

// 총구 — 위턱과 아래턱이 벌어진 짐승의 머리.
function mawField() {
  const head = blend([
    ellipsoid([0, -0.005, -0.505], [0.036, 0.036, 0.034]),
    ellipsoid([0, 0.012, -0.548], [0.034, 0.02, 0.046]), // 위턱
    ellipsoid([0, -0.03, -0.54], [0.027, 0.012, 0.036]), // 아래턱
    capsule([0.024, 0.032, -0.5], [0.012, 0.027, -0.555], 0.0062), // 눈두덩
    capsule([0.03, -0.008, -0.52], [0.03, 0.002, -0.57], 0.005), // 입가
  ], 0.01, 0.03);
  const mouth = ellipsoid([0, -0.0085, -0.585], [0.024, 0.0165, 0.064]);
  return (x, y, z) => {
    const ax = Math.abs(x);
    return rough(smax(head(ax, y, z), -mouth(ax, y, z), 0.003), x, y, z, 80, 0.0005);
  };
}

// ── 악마 스프레이 (사용자 요청 — "악마 스프레이는 훨씬 고퀄하게") ──────────────────────────────
// 몸통 — 근육처럼 부푼 어깨 뒤로 뿔 달린 악마의 얼굴이 이어지고, 옆구리를 갈비뼈가 감는다. 1인칭에서 가장 크게 보이는 면이다.
function sprayBodyField() {
  const hull = blend([
    ellipsoid([0, 0.004, -0.045], [0.06, 0.054, 0.098]),
    ellipsoid([0.046, 0.012, -0.085], [0.024, 0.04, 0.05]), // 어깨
    ellipsoid([0, 0.012, 0.03], [0.054, 0.05, 0.046]), // 얼굴
    roundCone([0, 0.018, 0.06], [0, -0.006, 0.077], 0.016, 0.0105), // 콧등
    capsule([0.043, 0.042, 0.056], [0.008, 0.026, 0.073], 0.0098), // 눈썹뼈
    capsule([0.05, -0.006, 0.04], [0.028, -0.03, 0.065], 0.0098), // 광대
    capsule([0.024, -0.04, 0.05], [0, -0.044, 0.06], 0.008), // 아래턱
  ], 0.012, 0.03);
  const ridge = [];
  for (let i = 0; i < 5; i++) {
    const z = -0.125 + i * 0.033;
    ridge.push(ellipsoid([0, 0.056 - i * 0.0008, z], [0.0105, 0.0125 - i * 0.0006, 0.015])); // 등뼈
    ridge.push(capsule([0.058, 0.03, z], [0.0625, -0.022, z + 0.008], 0.0048)); // 갈비뼈
  }
  const bones = blend(ridge, 0.0022, 0.012);
  const carve = blend([
    ellipsoid([0.024, 0.016, 0.076], [0.0158, 0.0084, 0.014], [0, 0, 0.35]), // 눈구멍
    roundBox([0, -0.024, 0.072], [0.027, 0.0082, 0.016], 0.006), // 입
  ], 0.002, 0.02);
  return (x, y, z) => {
    const ax = Math.abs(x);
    const d = smax(smin(hull(ax, y, z), bones(ax, y, z), 0.002), -carve(ax, y, z), 0.0026);
    return rough(d, x, y, z, 70, 0.0005);
  };
}
// 총열 — 경첩(0, -0.03, -0.12)을 원점으로 하는 짐승의 머리. 아래턱은 따로 움직이므로 이쪽은 위턱까지다. 꺾어 열면 뒤쪽 약실이 드러난다.
function sprayHeadField() {
  const head = blend([
    ellipsoid([0, 0.042, -0.05], [0.044, 0.044, 0.105]), // 목
    ellipsoid([0, 0.054, -0.165], [0.052, 0.028, 0.08]), // 위턱
    capsule([0.034, 0.084, -0.075], [0.021, 0.078, -0.165], 0.0086), // 눈두덩
    capsule([0.05, 0.044, -0.11], [0.054, 0.036, -0.205], 0.0072), // 입가
    capsule([0.012, 0.074, -0.215], [0.0, 0.07, -0.232], 0.0086), // 콧등
  ], 0.01, 0.03);
  const neck = [];
  for (let i = 0; i < 4; i++) neck.push(ellipsoid([0, 0.042, 0.03 - i * 0.03], [0.0475, 0.0475, 0.008])); // 목의 마디
  const rings = blend(neck, 0.002, 0.012);
  const carve = blend([
    ellipsoid([0, 0.028, -0.235], [0.04, 0.024, 0.095]), // 입속
    ellipsoid([0.012, 0.074, -0.232], [0.0058, 0.0048, 0.01]), // 콧구멍
    ellipsoid([0.033, 0.074, -0.135], [0.0098, 0.0072, 0.012]), // 눈구멍
  ], 0.002, 0.02);
  return (x, y, z) => {
    const ax = Math.abs(x);
    const d = smax(smin(head(ax, y, z), rings(ax, y, z), 0.002), -carve(ax, y, z), 0.003);
    return rough(d, x, y, z, 80, 0.0005);
  };
}
// 아래턱 — 원점은 경첩과 같다. 쏠 때마다 벌어졌다 닫힌다.
function sprayJawField() {
  const jaw = blend([
    capsule([0.04, 0.01, -0.1], [0.036, 0.002, -0.19], 0.0092),
    capsule([0.036, 0.002, -0.19], [0.012, -0.004, -0.232], 0.0098),
    capsule([0.012, -0.004, -0.232], [0, -0.005, -0.236], 0.0105),
    ellipsoid([0, -0.002, -0.16], [0.034, 0.0075, 0.07]), // 혀 자리의 판
  ], 0.008, 0.02);
  return (x, y, z) => rough(jaw(Math.abs(x), y, z), x, y, z, 80, 0.0005);
}

// 파인 곳을 어둡게 — 겉면에서 법선 쪽으로 나가 본 거리가 짧으면 주변이 막혀 있는 자리다. 조각이 또렷해지는 건 거의 이것 덕분이다.
function shades(sdf, m) {
  const n = m.positions.length / 3;
  const out = new Uint8Array(n);
  const { positions: p, normals: nn } = m;
  for (let i = 0; i < n; i++) {
    const x = p[i * 3], y = p[i * 3 + 1], z = p[i * 3 + 2];
    const nx = nn[i * 3], ny = nn[i * 3 + 1], nz = nn[i * 3 + 2];
    const near = Math.min(1, Math.max(0, sdf(x + nx * 0.004, y + ny * 0.004, z + nz * 0.004) / 0.004));
    const far = Math.min(1, Math.max(0, sdf(x + nx * 0.013, y + ny * 0.013, z + nz * 0.013) / 0.013));
    out[i] = Math.round((0.16 + 0.84 * (near * 0.5 + far * 0.5) ** 1.3) * 255);
  }
  return out;
}

export function bakeDemonGun() {
  const skull = skullField();
  const inner = ellipsoid([0, 0.014, -0.01], [0.042, 0.039, 0.05]);
  const head = [-0.07, -0.092, -0.08, 0.07, 0.07, 0.078];
  const spec = {
    skull: [(x, y, z) => smax(smax(skull(x, y, z), y - CUT, 0.001), -inner(x, y, z), 0.001), head, 0.0017, 8000, 1200],
    cap: [(x, y, z) => smax(smax(skull(x, y, z), CUT + 0.0008 - y, 0.001), -inner(x, y, z), 0.001), [-0.07, 0.02, -0.08, 0.07, 0.07, 0.07], 0.0017, 2400, 400],
    jaw: [jawField(), [-0.056, -0.086, -0.012, 0.056, -0.012, 0.068], 0.0015, 2200, 400],
    receiver: [receiverField(), [-0.066, -0.076, -0.25, 0.066, 0.078, 0.102], 0.0024, 6000, 1000],
    spine: [spineField(), [-0.062, -0.052, -0.5, 0.062, 0.056, -0.226], 0.0019, 3200, 700],
    maw: [mawField(), [-0.05, -0.052, -0.61, 0.05, 0.05, -0.462], 0.0019, 3200, 500],
    sprayBody: [sprayBodyField(), [-0.078, -0.066, -0.158, 0.078, 0.078, 0.092], 0.0024, 6500, 1000],
    sprayHead: [sprayHeadField(), [-0.07, -0.012, -0.262, 0.07, 0.104, 0.05], 0.002, 5000, 800],
    sprayJaw: [sprayJawField(), [-0.056, -0.022, -0.256, 0.056, 0.026, -0.08], 0.0017, 1800, 300],
  };
  const chunks = [];
  const write = (m, shade) => {
    const nv = m.positions.length / 3;
    const ni = m.indices.length;
    const head32 = new Uint32Array([nv, ni]);
    const pos = new Int16Array(nv * 3);
    const nor = new Int8Array(nv * 3);
    for (let i = 0; i < nv * 3; i++) {
      pos[i] = Math.round((m.positions[i] / POS_RANGE) * 32767);
      nor[i] = Math.round(m.normals[i] * 127);
    }
    chunks.push(new Uint8Array(head32.buffer), new Uint8Array(pos.buffer), new Uint8Array(nor.buffer));
    if (shade) chunks.push(shade);
    chunks.push(new Uint8Array(Uint16Array.from(m.indices).buffer));
  };
  for (const name of DEMON_PARTS) {
    const [sdf, bounds, cell, fine, coarse] = spec[name];
    const raw = meshSDF(sdf, bounds, cell);
    const near = refineMesh(sdf, decimate(raw, fine), cell);
    write(near, shades(sdf, near));
    write(refineMesh(sdf, decimate(raw, coarse), cell), null);
  }
  let text = "";
  for (const c of chunks) for (let i = 0; i < c.length; i += 0x6000) text += String.fromCharCode.apply(null, c.subarray(i, i + 0x6000));
  return btoa(text);
}
