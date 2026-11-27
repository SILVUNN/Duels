// 1인칭 손 — 구운 손 메시(handData.js)를 풀어 쓰고, 손가락이 움직이는 손을 마디로 조립한다(사용자 요청 — "손은 진짜 사람 손
// 처럼 재디자인", 0. 설계/2. 게임 시스템.md "1인칭 손"). 모양의 원본(SDF 조각)은 handShapes.js이고, 게임은 그 파일을 불러오지 않는다
// — 자세 하나를 깎는 데 수 초가 걸려서 미리 구워 둔다(demonSculptBake.js와 같은 방식).
//
// 좌표("기본 좌표"): 오른손이 손바닥을 아래로 둔 모습. 원점은 손바닥 가운데, 손등 +Y, 손가락 -Z, 엄지 -X, 손목 +Z, 단위 미터.
// 무기마다 이 손을 쥐는 자리로 돌려 놓는 일은 viewmodel.js가 한다.

import * as THREE from "three";
import { HAND_INDEX, HAND_DATA } from "./handData.js";

// ── 뼈대 ─────────────────────────────────────────────────────────────────
// 검지 · 중지 · 약지 · 새끼. x · z는 손가락 뿌리(주먹 관절) 자리, len은 세 마디 길이, r은 세 마디 굵기(반지름).
export const FINGERS = [
  { x: -0.0262, z: -0.0405, len: [0.039, 0.0245, 0.0195], r: [0.0091, 0.0083, 0.0075] },
  { x: -0.0087, z: -0.0428, len: [0.0445, 0.028, 0.0205], r: [0.0094, 0.0086, 0.0077] },
  { x: 0.0088, z: -0.0408, len: [0.0415, 0.0265, 0.0198], r: [0.0089, 0.0081, 0.0074] },
  { x: 0.0256, z: -0.0355, len: [0.0325, 0.0195, 0.0175], r: [0.0079, 0.0072, 0.0066] },
];
export const THUMB_R = [0.0123, 0.0104, 0.0095, 0.0083];

// 자세 — fingers: 손가락마다 [뿌리 · 가운데 · 끝 관절 굽힘(라디안), 벌림(+면 엄지 쪽)], thumb: 엄지 네 점(뿌리 → 끝),
// thumbUp: 엄지 손톱이 보는 쪽, wrist: 손목이 새끼 쪽으로 꺾이는 각.
export const HAND_POSES = {
  // 권총 손잡이 · 앞손잡이를 감아쥔 손 — 기본 좌표에서 손바닥 아래 (y -0.036, z -0.036)에 X 방향 막대(반지름 약 1.7cm)를 쥔다.
  grip: {
    fingers: [[1.02, 1.42, 0.55, 0.05], [1.1, 1.5, 0.6, 0.0], [1.15, 1.5, 0.6, -0.035], [1.22, 1.45, 0.6, -0.08]],
    thumb: [[-0.026, -0.009, 0.024], [-0.043, -0.026, 0.0], [-0.035, -0.05, -0.026], [-0.013, -0.061, -0.044]],
    thumbUp: [-0.45, -0.75, -0.48], wrist: 0.3,
  },
  // 방아쇠 손 — 검지만 덜 굽어 방아쇠 쪽으로 나온다(칼처럼 쥐어도 어색하지 않을 만큼만).
  trigger: {
    fingers: [[0.68, 0.95, 0.42, 0.07], [1.1, 1.5, 0.6, 0.0], [1.15, 1.5, 0.6, -0.035], [1.22, 1.45, 0.6, -0.08]],
    thumb: [[-0.026, -0.009, 0.024], [-0.043, -0.026, 0.0], [-0.035, -0.05, -0.026], [-0.013, -0.061, -0.044]],
    thumbUp: [-0.45, -0.75, -0.48], wrist: 0.3,
  },
  // 꽉 쥔 주먹 — 손가락 끝이 손바닥에 파묻히고 엄지가 검지 · 중지 가운데 마디를 가로질러 덮는다.
  fist: {
    fingers: [[1.5, 1.78, 0.95, 0.045], [1.55, 1.82, 0.95, 0.0], [1.55, 1.82, 0.95, -0.03], [1.5, 1.78, 0.95, -0.065]],
    thumb: [[-0.026, -0.01, 0.024], [-0.046, -0.03, 0.002], [-0.036, -0.054, -0.024], [-0.006, -0.058, -0.034]],
    thumbUp: [0.0, -0.55, -0.83], wrist: 0,
  },
  // 공을 감싼 손 — 손바닥 아래 (y -0.036, z -0.03)의 반지름 약 2.6cm 공을 손가락이 둘러싼다(수류탄 · 밧줄 뭉치).
  cup: {
    fingers: [[0.55, 0.72, 0.36, 0.08], [0.6, 0.74, 0.38, 0.0], [0.63, 0.76, 0.4, -0.055], [0.68, 0.76, 0.4, -0.12]],
    thumb: [[-0.026, -0.008, 0.024], [-0.046, -0.022, 0.002], [-0.053, -0.04, -0.022], [-0.047, -0.055, -0.043]],
    thumbUp: [-0.85, 0.05, -0.5], wrist: 0,
  },
  // 편 손 — 손가락이 아주 조금 굽고 살짝 벌어진 쉬는 손.
  open: {
    fingers: [[0.14, 0.2, 0.1, 0.09], [0.12, 0.18, 0.1, 0.02], [0.14, 0.2, 0.12, -0.05], [0.18, 0.24, 0.12, -0.14]],
    thumb: [[-0.026, -0.006, 0.024], [-0.048, -0.01, 0.002], [-0.063, -0.01, -0.021], [-0.073, -0.009, -0.042]],
    thumbUp: [-0.2, 0.97, 0.12], wrist: 0,
  },
  // 받쳐 든 손 — 편 손보다 손가락이 더 굽어 위의 구슬을 받친다(공허 수류탄).
  offer: {
    fingers: [[0.32, 0.4, 0.22, 0.08], [0.32, 0.42, 0.22, 0.01], [0.36, 0.44, 0.24, -0.05], [0.42, 0.46, 0.24, -0.13]],
    thumb: [[-0.026, -0.007, 0.024], [-0.047, -0.016, 0.002], [-0.058, -0.026, -0.022], [-0.062, -0.032, -0.044]],
    thumbUp: [-0.45, 0.85, 0.2], wrist: 0,
  },
};


// ── 구운 데이터 ─────────────────────────────────────────────────────────────
// 메시마다 위치(int16, ±POS_RANGE m) · 법선(int8) · 색(sRGB 0 ~ 255) · 삼각형(uint16)을 4바이트 단위로 이어 붙여 base64로 담는다.
const POS_RANGE = 0.25;
const pad4 = (n) => (4 - (n % 4)) % 4;

export function encodeHandMeshes(meshes) {
  const index = [];
  const chunks = [];
  const push = (u8) => {
    chunks.push(u8);
    const p = pad4(u8.length);
    if (p) chunks.push(new Uint8Array(p));
  };
  for (const [name, m] of Object.entries(meshes)) {
    const nv = m.positions.length / 3;
    const ni = m.indices.length;
    const pos = new Int16Array(nv * 3);
    const nor = new Int8Array(nv * 3);
    for (let i = 0; i < nv * 3; i++) {
      pos[i] = Math.round(Math.max(-1, Math.min(1, m.positions[i] / POS_RANGE)) * 32767);
      nor[i] = Math.round(Math.max(-1, Math.min(1, m.normals[i])) * 127);
    }
    push(new Uint8Array(pos.buffer));
    push(new Uint8Array(nor.buffer));
    push(m.colors);
    push(new Uint8Array(Uint16Array.from(m.indices).buffer));
    index.push([name, nv, ni]);
  }
  let total = 0;
  for (const c of chunks) total += c.length;
  const all = new Uint8Array(total);
  let o = 0;
  for (const c of chunks) {
    all.set(c, o);
    o += c.length;
  }
  let bin = "";
  for (let i = 0; i < all.length; i += 0x8000) bin += String.fromCharCode(...all.subarray(i, i + 0x8000));
  return "// 구운 데이터 — 손으로 고치지 않는다. 다시 굽는 법은 handShapes.js의 bakeHands.\n" +
    `export const HAND_INDEX = ${JSON.stringify(index)};\n` +
    `export const HAND_DATA = "${btoa(bin)}";\n`;
}

let decoded = null;
function meshes() {
  if (decoded) return decoded;
  decoded = new Map();
  if (!HAND_DATA) return decoded;
  const bin = Uint8Array.from(atob(HAND_DATA), (ch) => ch.charCodeAt(0));
  let off = 0;
  const take = (bytes) => {
    const view = bin.slice(off, off + bytes);
    off += bytes + pad4(bytes);
    return view;
  };
  const lin = new Float32Array(256).map((_, i) => new THREE.Color().setRGB(i / 255, 0, 0, THREE.SRGBColorSpace).r); // sRGB 0 ~ 255 → 선형
  for (const [name, nv, ni] of HAND_INDEX) {
    const pos = new Int16Array(take(nv * 6).buffer);
    const nor = new Int8Array(take(nv * 3).buffer);
    const col = take(nv * 3);
    const idx = new Uint16Array(take(ni * 2).buffer);
    const p = new Float32Array(nv * 3);
    const n = new Float32Array(nv * 3);
    const c = new Float32Array(nv * 3);
    for (let i = 0; i < nv * 3; i++) {
      p[i] = (pos[i] / 32767) * POS_RANGE;
      n[i] = nor[i] / 127;
      c[i] = lin[col[i]];
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(p, 3));
    geo.setAttribute("normal", new THREE.BufferAttribute(n, 3));
    geo.setAttribute("color", new THREE.BufferAttribute(c, 3));
    geo.setIndex(new THREE.BufferAttribute(idx, 1));
    geo.computeBoundingSphere();
    decoded.set(name, geo);
  }
  return decoded;
}

// 자세 하나의 손 전체(손가락 · 엄지 · 손목까지 한 장의 피부) — grip · trigger · fist · cup · open · offer.
export const handGeometry = (pose) => meshes().get(`hand:${pose}`) ?? null;
// 네 손가락을 뺀 손바닥(엄지 · 손목 포함) — open · trigger. 손가락은 buildFingers로 붙인다.
export const handPalmGeometry = (pose) => meshes().get(`palm:${pose}`) ?? null;
// 손가락 i(0 검지 … 3 새끼)의 마디 j(0 뿌리 … 2 끝, 끝에는 손톱). 원점에서 -Z로 뻗는다.
export const phalanxGeometry = (i, j) => meshes().get(`phalanx:${i}:${j}`) ?? null;
export const hasHandMeshes = () => meshes().size > 0;

// 마디로 나뉜 손가락 넷 — 손바닥 조각(handPalmGeometry)에 붙인다. 손가락마다 { root, joints: [뿌리, 가운데, 끝] } 그룹을 돌려주고,
// 관절 그룹의 rotation.x를 음수로 돌리면 손바닥 쪽으로 굽는다(setFingerCurl).
export function buildFingers(material, poseName) {
  const pose = HAND_POSES[poseName];
  return FINGERS.map((f, i) => {
    const [m, p, d, s] = pose.fingers[i];
    const root = new THREE.Group();
    root.position.set(f.x, 0.0012, f.z);
    root.rotation.set(-m, s, 0, "YXZ");
    const segs = [0, 1, 2].map((j) => new THREE.Mesh(phalanxGeometry(i, j), material));
    const pip = new THREE.Group();
    pip.position.z = -f.len[0];
    pip.rotation.x = -p;
    const dip = new THREE.Group();
    dip.position.z = -f.len[1];
    dip.rotation.x = -d;
    root.add(segs[0], pip);
    pip.add(segs[1], dip);
    dip.add(segs[2]);
    return { root, joints: [root, pip, dip], spread: s };
  });
}

// 손가락 하나를 굽힌다 — [뿌리, 가운데, 끝] 각(라디안, +면 손바닥 쪽).
export function setFingerCurl(finger, [m, p, d]) {
  finger.joints[0].rotation.set(-m, finger.spread, 0, "YXZ");
  finger.joints[1].rotation.x = -p;
  finger.joints[2].rotation.x = -d;
}

// 피부 재질 — 꼭짓점 색에 피부색이 들어 있다. 살짝 부드러운 윤기(sheen)로 플라스틱 같은 반사를 줄인다.
export function skinMaterial() {
  return new THREE.MeshPhysicalMaterial({
    color: 0xffffff, vertexColors: true, roughness: 0.6, metalness: 0,
    sheen: 0.45, sheenRoughness: 0.55, sheenColor: new THREE.Color(0xffc9a8),
  });
}

// 소매 — 주름이 진 천 원통. 기본 좌표에서 z0 ~ z1로 뻗고(+Z가 팔꿈치), 손목 쪽 끝에 접힌 소맷부리와 안쪽 그늘이 붙는다.
export function sleeveGroup({ z0, z1, radius, ry = 1, material, cuffMaterial, bend = 0, center = [0, 0] }) {
  const g = new THREE.Group();
  const L = z1 - z0;
  const geo = new THREE.CylinderGeometry(radius * 1.06, radius, L, 30, 12, true);
  geo.rotateX(Math.PI / 2); // 원기둥 축 y → z (위쪽 +y가 -z로 간다)
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const a = Math.atan2(v.y, v.x);
    const t = (v.z + L / 2) / L; // 0 손목 쪽 … 1 팔꿈치 쪽
    const fold = 0.045 * Math.sin(5 * a + t * 7.5) + 0.028 * Math.sin(9 * a - t * 13) + 0.02 * Math.sin(3 * a + t * 21);
    const k = 1 + fold * (0.55 + 0.45 * Math.sin(t * Math.PI));
    pos.setXYZ(i, v.x * k, v.y * k * ry, v.z);
  }
  geo.computeVertexNormals();
  const tube = new THREE.Mesh(geo, material);
  tube.position.set(center[0], center[1], z0 + L / 2);
  g.add(tube);
  const cuff = new THREE.Mesh(new THREE.TorusGeometry(radius * 1.0, radius * 0.1, 10, 30), cuffMaterial);
  cuff.scale.set(1, ry, 1.6);
  cuff.position.set(center[0], center[1], z0 + radius * 0.08);
  g.add(cuff);
  const shade = new THREE.Mesh(new THREE.CircleGeometry(radius * 1.02, 30), cuffMaterial);
  shade.scale.set(1, ry, 1);
  shade.position.set(center[0], center[1], z0 + radius * 0.5);
  shade.rotation.y = Math.PI; // 손목 쪽(-Z)을 본다 — 소맷부리 안으로 들여다볼 때 비치는 그늘
  g.add(shade);
  if (bend) {
    // 손목(기본 좌표 z 0.028)을 축으로 꺾는다 — 손목 원기둥이 꺾이는 자리와 같다.
    const pivot = new THREE.Group();
    pivot.position.z = 0.028;
    pivot.rotation.y = bend;
    g.position.z = -0.028;
    pivot.add(g);
    return pivot;
  }
  return g;
}
