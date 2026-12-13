// 스토퍼 스킨의 부품 — 공허 스토퍼(영웅)의 흑요석 사슬 · 공허 핵 · 문양, 드래곤 스토퍼(레전드)의 용 몸통 · 비늘 · 등가시 · 용 머리.
// 사용자 요청 "공허 스토퍼랑 (영웅) 레전드 스토퍼 스킨 만들어줘", 처음 만든 것에 "너무 대충 만들었는데"(사용자 지적) — 결 무늬를 입힌
// 고리 수준이었다. 그래서 무늬가 아니라 모양을 깎는다: 사슬은 고리 하나하나를 엮고(맞물리게 번갈아 눕힌다), 용은 끝으로 갈수록
// 가늘어지는 몸통 위에 비늘 판을 한 장씩 박고 등가시를 세운다. 손에 든 모델(viewmodel.js)과 세상 쪽 효과(stopperFx.js)가 같이 쓴다.
//
//   chainLinkGeometry()          사슬 고리 하나(둥근 직사각 고리, 길이 1). 맞물리는 간격은 CHAIN_PITCH.
//   chainMaterial() · strandMaterial()
//                                흑요석 고리(반사가 흐른다) · 고리 속을 지나는 보랏빛 공허 줄기(가산 혼합).
//   layChain(mesh, i, points, size, opts)
//                                점 목록을 따라 고리를 번갈아 눕히며 늘어놓는다(InstancedMesh의 i번째부터). 다음 빈 자리를 돌려준다.
//   voidCore(radius) · voidSigilTexture()
//                                빛을 먹는 검은 핵(뒤의 보라 빛 + 도는 강착원반) · 올가미 안에서 도는 공허 문양.
//   dragonBody(points, radiusAt, opts)
//                                점 목록(곡선)을 따라가는 용 몸통 — 굵기가 변하고(radiusAt), 등은 검붉은 비늘 판, 배는 금빛 배판,
//                                옆구리를 따라 용암빛 핏줄이 흐르며, 등줄기에 금 가시가 선다. Group을 돌려준다.
//   dragonHead()                 용 머리 — 굽은 큰 뿔 둘 · 작은 뿔 둘, 콧등 뿔, 위아래 이빨 줄, 벌어진 턱 속의 불빛, 세로 동공의 눈,
//                                볏, 늘어진 수염. 길이 약 1.2(주둥이 끝 -0.8). userData.jaw · eyes.
import * as THREE from "three";
import { studioEnv } from "./studioEnv.js";

const UP = new THREE.Vector3(0, 1, 0);
const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _t = new THREE.Vector3();
const _x = new THREE.Vector3();
const _y = new THREE.Vector3();
const _z = new THREE.Vector3();
const _m = new THREE.Matrix4();

// ── 공허 사슬 ─────────────────────────────────────────────────────────────────────────────────────────

// 둥근 직사각 고리의 중심선 — 곧은 변(길이 2a) 둘과 반원(반지름 r) 둘. xy 평면, 긴 쪽이 x.
class StadiumCurve extends THREE.Curve {
  constructor(a, r) {
    super();
    this.a = a;
    this.r = r;
    this.len = 4 * a + 2 * Math.PI * r;
  }
  getPoint(u, out = new THREE.Vector3()) {
    const { a, r } = this;
    let s = u * this.len;
    if (s < 2 * a) return out.set(-a + s, -r, 0);
    s -= 2 * a;
    if (s < Math.PI * r) {
      const th = -Math.PI / 2 + s / r;
      return out.set(a + Math.cos(th) * r, Math.sin(th) * r, 0);
    }
    s -= Math.PI * r;
    if (s < 2 * a) return out.set(a - s, r, 0);
    s -= 2 * a;
    const th = Math.PI / 2 + s / r;
    return out.set(-a + Math.cos(th) * r, Math.sin(th) * r, 0);
  }
}
// 고리 하나 — 바깥 길이 1, 폭 0.6, 굵기 0.23. 안쪽 길이가 0.52라 이웃 고리는 0.52 간격으로 서로의 구멍을 지난다.
export const CHAIN_PITCH = 0.52;
let linkGeo = null;
export function chainLinkGeometry() {
  linkGeo ??= new THREE.TubeGeometry(new StadiumCurve(0.19, 0.19), 30, 0.115, 8, true);
  return linkGeo;
}

let chainMat = null;
let strandMat = null;
// 흑요석 — 짙은 보라에 금속 반사가 강하다(무대 조명 반사 지도로 빛줄기가 면을 따라 흐른다). 속에서 공허빛이 배어 나온다 — 사용자 지적
// (2026-12, "공허 스토퍼가 너무 안보여")으로 거의 검던 바탕을 밝히고 보랏빛을 세게 해, 어두운 곳 · 먼 곳에서도 사슬이 보인다.
export function chainMaterial() {
  chainMat ??= new THREE.MeshStandardMaterial({
    color: 0x5a4690, metalness: 0.75, roughness: 0.2, envMap: studioEnv(), envMapIntensity: 2.1,
    emissive: 0x7a34ff, emissiveIntensity: 0.85,
  });
  return chainMat;
}
// 고리 속을 지나는 공허 줄기 — 고리 틈으로 보랏빛이 비친다.
export function strandMaterial() {
  strandMat ??= new THREE.MeshBasicMaterial({
    color: 0xd6a4ff, transparent: true, opacity: 1, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  return strandMat;
}

// 점 목록(points)을 따라 고리를 늘어놓는다 — size는 고리 길이, 간격은 CHAIN_PITCH × size. 고리마다 긴 쪽을 진행 방향으로 두고
// 하나 건너 하나는 진행 방향을 축으로 90˚ 눕혀 맞물리게 한다. 이웃 고리의 "위"를 이어받아(평행 이동) 줄이 꼬이지 않는다.
// sizeAt(t)를 주면 줄의 처음(0)~끝(1)에서 고리 크기를 바꾼다(손 앞에서 가늘게). 다음 빈 인스턴스 번호를 돌려준다.
export function layChain(mesh, index, points, size, { sizeAt = null, phase = 0 } = {}) {
  const cap = mesh.instanceMatrix.count;
  let total = 0;
  for (let i = 1; i < points.length; i++) total += points[i].distanceTo(points[i - 1]);
  if (!(total > 0)) return index;
  let up = _y.copy(UP);
  let walked = 0;
  let next = 0;
  let parity = phase;
  for (let i = 1; i < points.length && index < cap; i++) {
    const a = points[i - 1];
    const b = points[i];
    const len = a.distanceTo(b);
    if (len < 1e-6) continue;
    _t.subVectors(b, a).multiplyScalar(1 / len);
    while (next <= walked + len && index < cap) {
      const s = next - walked;
      const k = sizeAt ? sizeAt(next / total) : 1;
      const sz = size * k;
      _a.copy(a).addScaledVector(_t, s);
      _x.copy(_t);
      // 위 방향을 진행 방향에 수직으로 다시 맞춘다 — 진행 방향과 거의 나란하면 옆 방향으로 바꾼다.
      up.addScaledVector(_x, -up.dot(_x));
      if (up.lengthSq() < 1e-6) up.set(0, 0, 1).addScaledVector(_x, -_x.z);
      up.normalize();
      _z.crossVectors(_x, up);
      if (parity % 2) _m.makeBasis(_b.copy(_x).multiplyScalar(sz), _z.clone().multiplyScalar(sz), up.clone().multiplyScalar(-sz));
      else _m.makeBasis(_b.copy(_x).multiplyScalar(sz), up.clone().multiplyScalar(sz), _z.clone().multiplyScalar(sz));
      _m.setPosition(_a);
      mesh.setMatrixAt(index++, _m);
      parity++;
      next += CHAIN_PITCH * sz;
    }
    walked += len;
  }
  return index;
}

// 원(반지름 radius, xy 평면)을 따라 고리를 늘어놓을 점 목록.
export function circlePoints(radius, count = 64, z = 0) {
  return Array.from({ length: count + 1 }, (_, i) => {
    const a = (i / count) * Math.PI * 2 - Math.PI / 2;
    return new THREE.Vector3(Math.cos(a) * radius, Math.sin(a) * radius, z);
  });
}

// 공허 핵 — 빛을 먹는 검은 구슬 + 뒤의 보라 빛 + 비스듬히 도는 강착원반. 반지름 radius. animate(dt)로 원반이 돈다.
const CORE_MAT = new THREE.MeshBasicMaterial({ color: 0x050109 });
let coreGeo = null;
let puffTex = null;
let diskTex = null;
function puffMap() {
  if (puffTex) return puffTex;
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const x = c.getContext("2d");
  const g = x.createRadialGradient(32, 32, 2, 32, 32, 31);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.35, "rgba(255,255,255,0.55)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  x.fillStyle = g;
  x.fillRect(0, 0, 64, 64);
  puffTex = new THREE.CanvasTexture(c);
  return puffTex;
}
// 강착원반 — 가운데가 뚫린 고리 모양 빛, 결이 소용돌이친다.
function diskMap() {
  if (diskTex) return diskTex;
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const x = c.getContext("2d");
  const g = x.createRadialGradient(64, 64, 14, 64, 64, 63);
  g.addColorStop(0, "rgba(0,0,0,0)");
  g.addColorStop(0.18, "rgba(255,236,255,1)");
  g.addColorStop(0.36, "rgba(196,128,255,0.85)");
  g.addColorStop(0.7, "rgba(110,40,220,0.35)");
  g.addColorStop(1, "rgba(60,0,140,0)");
  x.fillStyle = g;
  x.fillRect(0, 0, 128, 128);
  x.globalCompositeOperation = "destination-out"; // 소용돌이 결 — 원반을 비스듬한 호로 군데군데 지운다
  x.strokeStyle = "rgba(0,0,0,0.55)";
  x.lineWidth = 3;
  for (let i = 0; i < 9; i++) {
    x.beginPath();
    x.arc(64, 64, 24 + i * 4.4, i * 0.8, i * 0.8 + 1.6);
    x.stroke();
  }
  diskTex = new THREE.CanvasTexture(c);
  return diskTex;
}
export function glowSprite(color, opacity = 1) {
  return new THREE.Sprite(new THREE.SpriteMaterial({
    map: puffMap(), color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
}
export function voidCore(radius = 1) {
  const g = new THREE.Group();
  coreGeo ??= new THREE.SphereGeometry(1, 20, 14);
  const ball = new THREE.Mesh(coreGeo, CORE_MAT);
  ball.scale.setScalar(radius);
  g.add(ball);
  const halo = glowSprite(0x9b4dff, 0.85);
  halo.scale.setScalar(radius * 3.6);
  halo.renderOrder = -1; // 검은 핵이 그 앞에 그려져 테두리만 빛난다
  g.add(halo);
  const disk = new THREE.Mesh(new THREE.PlaneGeometry(radius * 4.4, radius * 4.4), new THREE.MeshBasicMaterial({
    map: diskMap(), transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
  }));
  disk.rotation.x = 1.15;
  g.add(disk);
  g.userData = { halo, disk };
  g.userData.animate = (dt, t = 0) => {
    disk.rotation.z -= dt * 2.4;
    halo.material.opacity = 0.7 + Math.sin(t * 2.2) * 0.22;
  };
  return g;
}

// 공허 문양 — 겹원 둘 사이로 룬 눈금이 돌고, 안에 맞물린 세모 둘과 가운데 작은 원. 가산 혼합으로 올가미 안에 뜬다.
let sigilTex = null;
export function voidSigilTexture() {
  if (sigilTex) return sigilTex;
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const x = c.getContext("2d");
  x.translate(128, 128);
  x.strokeStyle = "#e0c0ff";
  x.shadowColor = "#a35cff";
  x.shadowBlur = 8;
  x.lineWidth = 3;
  for (const r of [118, 100]) {
    x.beginPath();
    x.arc(0, 0, r, 0, Math.PI * 2);
    x.stroke();
  }
  x.lineWidth = 2;
  for (let i = 0; i < 24; i++) { // 룬 눈금 — 길고 짧은 획이 번갈아
    const a = (i / 24) * Math.PI * 2;
    const r0 = 103;
    const r1 = i % 3 === 0 ? 116 : 110;
    x.beginPath();
    x.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
    x.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
    if (i % 3 === 0) x.lineTo(Math.cos(a + 0.06) * r1, Math.sin(a + 0.06) * r1);
    x.stroke();
  }
  for (const rot of [0, Math.PI]) { // 맞물린 세모 둘
    x.beginPath();
    for (let k = 0; k <= 3; k++) {
      const a = rot - Math.PI / 2 + (k / 3) * Math.PI * 2;
      if (k === 0) x.moveTo(Math.cos(a) * 92, Math.sin(a) * 92);
      else x.lineTo(Math.cos(a) * 92, Math.sin(a) * 92);
    }
    x.stroke();
  }
  x.beginPath();
  x.arc(0, 0, 34, 0, Math.PI * 2);
  x.stroke();
  sigilTex = new THREE.CanvasTexture(c);
  sigilTex.colorSpace = THREE.SRGBColorSpace;
  return sigilTex;
}
export function voidSigil(radius) {
  return new THREE.Mesh(new THREE.PlaneGeometry(radius * 2, radius * 2), new THREE.MeshBasicMaterial({
    map: voidSigilTexture(), color: 0xc890ff, transparent: true, opacity: 0.6, depthWrite: false,
    side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
  }));
}

// 흑요석 발톱 — 검은 핵을 무는 갈고리. 길이 1, 뿌리가 원점이고 +y로 뻗었다가 끝이 안쪽(-x)으로 굽는다.
let clawGeo = null;
export function obsidianClawGeometry() {
  if (clawGeo) return clawGeo;
  const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.15, 0.6, 0), new THREE.Vector3(-0.25, 1, 0));
  clawGeo = taperTube(curve, 16, 6, (t) => 0.13 * (1 - t) + 0.01);
  return clawGeo;
}

// ── 드래곤 ────────────────────────────────────────────────────────────────────────────────────────────

// 굵기가 변하는 관 — TubeGeometry를 만든 뒤 마디마다 중심에서 반지름만큼 벌린다(TubeGeometry는 굵기가 하나뿐이다).
export function taperTube(curve, segments, radial, radiusAt, closed = false) {
  const geo = new THREE.TubeGeometry(curve, segments, 1, radial, closed);
  const pos = geo.attributes.position;
  const c = new THREE.Vector3();
  const p = new THREE.Vector3();
  for (let i = 0; i <= segments; i++) {
    curve.getPointAt(Math.min(1, i / segments), c);
    const r = radiusAt(i / segments);
    for (let j = 0; j <= radial; j++) {
      const k = i * (radial + 1) + j;
      p.fromBufferAttribute(pos, k).sub(c).multiplyScalar(r).add(c);
      pos.setXYZ(k, p.x, p.y, p.z);
    }
  }
  geo.computeVertexNormals();
  return geo;
}

const BACK = new THREE.Color(0x3c0d0a);
const FLANK = new THREE.Color(0x7a1c12);
const BELLY = new THREE.Color(0xc99a4e);
const BELLY_GROOVE = new THREE.Color(0x6a4a20);
let dragonMats = null;
function mats() {
  dragonMats ??= {
    body: new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.5, roughness: 0.34, envMap: studioEnv(), envMapIntensity: 1.1 }),
    plate: new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.55, roughness: 0.26, envMap: studioEnv(), envMapIntensity: 1.3 }),
    horn: new THREE.MeshStandardMaterial({ color: 0xe0b060, metalness: 0.7, roughness: 0.22, envMap: studioEnv(), envMapIntensity: 1.4 }),
    ivory: new THREE.MeshStandardMaterial({ color: 0xf2e6c8, metalness: 0.1, roughness: 0.4 }),
    vein: new THREE.MeshBasicMaterial({ color: 0xff7a1a }),
    ridge: new THREE.MeshStandardMaterial({ color: 0x5a140e, metalness: 0.55, roughness: 0.26, envMap: studioEnv(), envMapIntensity: 1.3 }),
    head: new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.45, roughness: 0.32, envMap: studioEnv(), envMapIntensity: 1.1 }),
    headDark: new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.4, roughness: 0.38, envMap: studioEnv(), envMapIntensity: 0.9 }),
    membrane: new THREE.MeshStandardMaterial({ color: 0x8a1a12, emissive: 0x3a0800, roughness: 0.6, metalness: 0.1, side: THREE.DoubleSide }),
    eye: new THREE.MeshBasicMaterial({ color: 0xffc24a }),
    pupil: new THREE.MeshBasicMaterial({ color: 0x120200 }),
    mouth: new THREE.MeshBasicMaterial({ color: 0xff5a14 }),
  };
  return dragonMats;
}
export function dragonMaterials() {
  return mats();
}

let plateGeo = null;
let spikeGeo = null;
// 용 몸통. points: 머리 쪽 → 꼬리 쪽 점 목록. radiusAt(t): 0(머리 쪽) ~ 1(꼬리 쪽)의 굵기. "등"은 belly 방향의 반대다 —
// bellyAt(t, out)이 배가 향하는 쪽(단위 벡터)을 준다(주지 않으면 곡선이 휘는 안쪽, 고리 · 똬리에서는 그게 맞다).
// opts: segments(마디 수), plates(등 비늘 줄 간격 — 굵기 대비), spikes(등가시를 몇 줄마다), closed(고리), veins(용암 핏줄).
export function dragonBody(points, radiusAt, { segments = 120, radial = 12, plates = 0.9, spikesEvery = 2, closed = false, veins = true, bellyAt = null } = {}) {
  const M = mats();
  const curve = new THREE.CatmullRomCurve3(points, closed, "catmullrom", 0.5);
  const g = new THREE.Group();
  // 몸통 — 굵기가 변하는 관. 꼭짓점 색으로 등(검붉은) · 옆구리(붉은) · 배(금빛, 배판 홈)를 칠한다.
  const geo = taperTube(curve, segments, radial, radiusAt, closed);
  const frames = curve.computeFrenetFrames(segments, closed);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const c = new THREE.Vector3();
  const n = new THREE.Vector3();
  const belly = new THREE.Vector3();
  const col = new THREE.Color();
  for (let i = 0; i <= segments; i++) {
    const u = i / segments;
    curve.getPointAt(Math.min(1, u), c);
    if (bellyAt) bellyAt(u, belly);
    else belly.copy(frames.normals[Math.min(i, segments - (closed ? 1 : 0))]);
    const groove = (u * segments) % 4 < 0.9; // 배판 사이 홈
    for (let j = 0; j <= radial; j++) {
      const k = i * (radial + 1) + j;
      n.fromBufferAttribute(pos, k).sub(c).normalize();
      const d = n.dot(belly); // 1 = 배 한가운데, -1 = 등줄기
      if (d > 0.35) col.copy(groove ? BELLY_GROOVE : BELLY);
      else if (d > -0.2) col.copy(FLANK).lerp(BELLY, Math.max(0, (d + 0.2) / 0.55) * 0.3);
      else col.copy(FLANK).lerp(BACK, Math.min(1, (-0.2 - d) / 0.6));
      colors.set([col.r, col.g, col.b], k * 3);
    }
  }
  geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  g.add(new THREE.Mesh(geo, M.body));

  // 등 비늘 판 — 등줄기를 따라 세 줄, 줄마다 반 칸씩 어긋나 겹친다. 뒤쪽(꼬리 쪽)이 살짝 들려 비늘결이 선다.
  plateGeo ??= new THREE.SphereGeometry(1, 8, 6, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2); // 반구 — 둥근 쪽이 +z
  spikeGeo ??= new THREE.ConeGeometry(0.5, 1, 6).translate(0, 0.5, 0); // 뿌리가 원점, +y로 선다
  const length = curve.getLength();
  const plateList = [];
  const spikeList = [];
  const back = new THREE.Vector3();
  const side = new THREE.Vector3();
  const tan = new THREE.Vector3();
  let row = 0;
  for (let s = 0; s < length; row++) {
    const u = s / length;
    const r = radiusAt(u);
    curve.getPointAt(u, c);
    curve.getTangentAt(u, tan);
    if (bellyAt) bellyAt(u, belly);
    else belly.copy(frames.normals[Math.min(segments - 1, Math.round(u * segments))]);
    back.copy(belly).addScaledVector(tan, -belly.dot(tan)).normalize().negate();
    side.crossVectors(tan, back).normalize();
    for (const k of [-1, 0, 1]) {
      const ang = k * 0.62 + (row % 2 ? 0.31 : 0);
      if (Math.abs(ang) > 0.95) continue;
      const out = new THREE.Vector3().copy(back).multiplyScalar(Math.cos(ang)).addScaledVector(side, Math.sin(ang));
      plateList.push({ pos: c.clone().addScaledVector(out, r * 0.9), out, tan: tan.clone(), r, gold: (row * 7 + k * 3 + 30) % 11 === 0 });
    }
    if (row % spikesEvery === 0 && r > 0.003) spikeList.push({ pos: c.clone().addScaledVector(back, r * 0.95), back: back.clone(), tan: tan.clone(), r });
    s += Math.max(r * plates, length / 400);
  }
  const plateMesh = new THREE.InstancedMesh(plateGeo, M.plate, plateList.length);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const sc = new THREE.Vector3();
  const zAxis = new THREE.Vector3();
  const xAxis = new THREE.Vector3();
  const pc = new THREE.Color();
  plateList.forEach((p, i) => {
    // 판의 둥근 면(+z)이 몸 바깥(out)을 보고, 길이(y)가 진행 방향을 따른다. 꼬리 쪽 끝을 들어 겹친 비늘처럼.
    zAxis.copy(p.out);
    const yAxis = p.tan.clone().addScaledVector(zAxis, -p.tan.dot(zAxis)).normalize();
    xAxis.crossVectors(yAxis, zAxis);
    m.makeBasis(xAxis, yAxis, zAxis);
    q.setFromRotationMatrix(m);
    q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -0.26));
    sc.set(p.r * 0.6, p.r * 0.78, p.r * 0.15);
    m.compose(p.pos, q, sc);
    plateMesh.setMatrixAt(i, m);
    pc.setHex(p.gold ? 0xd8a038 : (i * 37) % 5 === 0 ? 0x8e2614 : 0x5a140e);
    plateMesh.setColorAt(i, pc);
  });
  g.add(plateMesh);
  // 등가시 — 등줄기에서 꼬리 쪽으로 젖혀 선다. 몸통 굵기를 따라 작아진다.
  const spikeMesh = new THREE.InstancedMesh(spikeGeo, M.horn, spikeList.length);
  spikeList.forEach((p, i) => {
    const dir = p.back.clone().multiplyScalar(0.8).addScaledVector(p.tan, 0.6).normalize();
    q.setFromUnitVectors(UP, dir);
    sc.set(p.r * 0.5, p.r * 1.25, p.r * 0.5);
    m.compose(p.pos, q, sc);
    spikeMesh.setMatrixAt(i, m);
  });
  g.add(spikeMesh);
  // 용암 핏줄 — 등과 배가 만나는 양 옆구리를 따라 가는 빛줄기.
  if (veins) {
    for (const sideSign of [-1, 1]) {
      const vpts = [];
      const count = Math.max(8, Math.round(segments / 2));
      for (let i = 0; i <= count; i++) {
        const u = closed ? i / count : Math.min(0.97, i / count);
        curve.getPointAt(u % 1, c);
        curve.getTangentAt(u % 1, tan);
        if (bellyAt) bellyAt(u, belly);
        else belly.copy(frames.normals[Math.min(segments - 1, Math.round(u * segments))]);
        back.copy(belly).addScaledVector(tan, -belly.dot(tan)).normalize().negate();
        side.crossVectors(tan, back).normalize().multiplyScalar(sideSign);
        const r = radiusAt(u);
        vpts.push(c.clone().addScaledVector(side, r * 0.93).addScaledVector(back, -r * 0.25));
      }
      const vc = new THREE.CatmullRomCurve3(vpts, closed);
      g.add(new THREE.Mesh(taperTube(vc, count * 2, 4, (u) => radiusAt(u) * 0.11, closed), M.vein));
    }
  }
  g.userData.curve = curve;
  return g;
}

// 용 머리 — 앞(-z)으로 주둥이가 뻗는다. 부품은 처음 한 번 깎아 두고 같이 쓴다.
let headGeos = null;
// 머리 · 아래턱은 "단면을 이어 붙인 덩어리"(loft)로 깎는다 — 뒤에서 코끝까지 앞으로 나아가며(fwd), 그 자리의 윗선 · 아랫선 · 폭으로
// 둥근 단면(조금 각진 초타원 — 깎은 뼈의 느낌)을 놓고 이어 붙인다. 상자나 공을 이어 붙이면 눈두덩 혹 · 콧등 · 코끝 혹 · 뺨 같은 용의
// 얼굴선이 나오지 않고, 옆모습을 밀어내면 옆면이 평평한 판이 된다.
function smooth1D(points) {
  // [앞, 값] 점들을 지나는 부드러운 선(1차원 Catmull-Rom).
  return (f) => {
    if (f <= points[0][0]) return points[0][1];
    for (let i = 1; i < points.length; i++) {
      if (f <= points[i][0]) {
        const [x0, y0] = points[Math.max(0, i - 2)];
        const [x1, y1] = points[i - 1];
        const [x2, y2] = points[i];
        const [x3, y3] = points[Math.min(points.length - 1, i + 1)];
        const t = (f - x1) / (x2 - x1 || 1);
        const m1 = (y2 - y0) / ((x2 - x0) || 1) * (x2 - x1);
        const m2 = (y3 - y1) / ((x3 - x1) || 1) * (x2 - x1);
        const t2 = t * t;
        const t3 = t2 * t;
        return (2 * t3 - 3 * t2 + 1) * y1 + (t3 - 2 * t2 + t) * m1 + (-2 * t3 + 3 * t2) * y2 + (t3 - t2) * m2;
      }
    }
    return points[points.length - 1][1];
  };
}
// 색은 꼭짓점마다 — 정수리 · 콧등은 검붉고, 옆은 붉고, 아래(턱 · 목)는 금빛 뼈색이다.
const LOFT_TOP = new THREE.Color(0x3a0c09);
const LOFT_SIDE = new THREE.Color(0x8a2416);
const LOFT_UNDER = new THREE.Color(0xc89a56);
function loft(f0, f1, top, bottom, half, { rings = 40, sides = 22, square = 2.6 } = {}) {
  const pos = [];
  const col = [];
  const idx = [];
  const c = new THREE.Color();
  for (let i = 0; i <= rings; i++) {
    const f = f0 + (f1 - f0) * (i / rings);
    const t = top(f);
    const b = bottom(f);
    const cy = (t + b) / 2;
    const hh = Math.max(0.002, (t - b) / 2);
    const hw = Math.max(0.002, half(f));
    for (let j = 0; j < sides; j++) {
      const a = (j / sides) * Math.PI * 2;
      const c = Math.cos(a);
      const sn = Math.sin(a);
      pos.push(Math.sign(c) * Math.abs(c) ** (2 / square) * hw, cy + Math.sign(sn) * Math.abs(sn) ** (2 / square) * hh, -f);
      if (sn > 0) col.push(...LOFT_SIDE.clone().lerp(LOFT_TOP, sn ** 0.7).toArray());
      else col.push(...LOFT_SIDE.clone().lerp(LOFT_UNDER, Math.min(1, (-sn) ** 1.4 * 1.2)).toArray());
    }
  }
  for (let i = 0; i < rings; i++) {
    for (let j = 0; j < sides; j++) {
      const a = i * sides + j;
      const b = i * sides + ((j + 1) % sides);
      const c = a + sides;
      const d = b + sides;
      idx.push(a, c, b, b, c, d);
    }
  }
  // 두 끝을 막는다(가운데 점 하나로 모은다).
  for (const [ring, flip] of [[0, true], [rings, false]]) {
    const f = f0 + (f1 - f0) * (ring / rings);
    const center = pos.length / 3;
    pos.push(0, (top(f) + bottom(f)) / 2, -f);
    col.push(...LOFT_SIDE.toArray());
    for (let j = 0; j < sides; j++) {
      const a = ring * sides + j;
      const b = ring * sides + ((j + 1) % sides);
      if (flip) idx.push(center, a, b);
      else idx.push(center, b, a);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}
// 머리 얼굴선 — fwd: 뒤통수(-0.32)에서 코끝(0.86)까지.
const HEAD_TOP = smooth1D([[-0.32, 0.06], [-0.22, 0.19], [-0.04, 0.27], [0.1, 0.24], [0.3, 0.16], [0.56, 0.12], [0.72, 0.14], [0.86, 0.05]]);
const HEAD_BOTTOM = smooth1D([[-0.32, -0.0], [-0.2, -0.13], [0.0, -0.16], [0.25, -0.12], [0.55, -0.095], [0.86, -0.04]]);
const HEAD_HALF = smooth1D([[-0.32, 0.08], [-0.2, 0.21], [-0.02, 0.27], [0.14, 0.23], [0.34, 0.16], [0.6, 0.125], [0.86, 0.07]]);
const JAW_TOP = smooth1D([[-0.05, 0.0], [0.4, 0.01], [0.8, 0.02]]);
const JAW_BOTTOM = smooth1D([[-0.05, -0.07], [0.2, -0.11], [0.55, -0.1], [0.8, -0.05]]);
const JAW_HALF = smooth1D([[-0.05, 0.18], [0.3, 0.145], [0.6, 0.105], [0.8, 0.065]]);
const headHalfWidth = (fwd) => HEAD_HALF(fwd);
function hornGeo(from, mid, to, r0) {
  return taperTube(new THREE.QuadraticBezierCurve3(from, mid, to), 18, 7, (t) => r0 * (1 - t * 0.92));
}
export function dragonHead() {
  const M = mats();
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  headGeos ??= {
    // 머리(위턱까지) — 뒤통수 · 눈두덩 혹 · 넓은 뺨 · 콧등 · 코끝 혹.
    skull: loft(-0.32, 0.86, HEAD_TOP, HEAD_BOTTOM, HEAD_HALF, { rings: 48, sides: 24 }),
    // 아래턱 — 경첩(원점)에서 앞(-z)으로 뻗고 턱끝이 둥글다.
    jaw: loft(-0.05, 0.8, JAW_TOP, JAW_BOTTOM, JAW_HALF, { rings: 30, sides: 18 }),
    socket: new THREE.SphereGeometry(0.075, 12, 10).scale(1.4, 0.7, 1),
    mouth: new THREE.BoxGeometry(0.11, 0.035, 0.42),
    ridgePlate: new THREE.SphereGeometry(1, 8, 6, 0, Math.PI * 2, 0, Math.PI / 2),
    nostril: new THREE.SphereGeometry(0.03, 8, 6),
    tooth: new THREE.ConeGeometry(0.018, 0.075, 5),
    fang: new THREE.ConeGeometry(0.026, 0.12, 5),
    eye: new THREE.SphereGeometry(0.06, 12, 8).scale(1.35, 0.62, 1),
    pupil: new THREE.BoxGeometry(0.012, 0.07, 0.02),
    brow: new THREE.ConeGeometry(0.05, 0.22, 6),
    noseHorn: new THREE.ConeGeometry(0.035, 0.14, 6),
    neckSpike: new THREE.ConeGeometry(0.04, 0.2, 6),
    hornL: hornGeo(V(0.13, 0.22, 0.1), V(0.3, 0.46, 0.3), V(0.3, 0.44, 0.88), 0.07),
    hornR: hornGeo(V(-0.13, 0.22, 0.1), V(-0.3, 0.46, 0.3), V(-0.3, 0.44, 0.88), 0.07),
    hornSmallL: hornGeo(V(0.22, 0.06, 0.15), V(0.42, 0.08, 0.3), V(0.5, -0.04, 0.62), 0.04),
    hornSmallR: hornGeo(V(-0.22, 0.06, 0.15), V(-0.42, 0.08, 0.3), V(-0.5, -0.04, 0.62), 0.04),
    whiskerL: hornGeo(V(0.15, 0.0, -0.66), V(0.48, -0.04, -0.55), V(0.66, -0.45, 0.12), 0.017),
    whiskerR: hornGeo(V(-0.15, 0.0, -0.66), V(-0.48, -0.04, -0.55), V(-0.66, -0.45, 0.12), 0.017),
    frill: (() => { // 볏 — 뼈 셋 사이에 막이 처진 부채
      const s = new THREE.Shape();
      s.moveTo(0, 0);
      s.quadraticCurveTo(0.05, 0.22, 0.02, 0.36);
      s.quadraticCurveTo(0.12, 0.2, 0.26, 0.3);
      s.quadraticCurveTo(0.2, 0.14, 0.34, 0.1);
      s.quadraticCurveTo(0.16, 0.02, 0, 0);
      return new THREE.ShapeGeometry(s, 8);
    })(),
  };
  const G = headGeos;
  const head = new THREE.Group();
  const add = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0, parent = head) => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    mesh.rotation.set(rx, ry, rz);
    parent.add(mesh);
    return mesh;
  };
  add(G.skull, M.head, 0, 0, 0);
  add(G.noseHorn, M.horn, 0, 0.17, -0.6, -0.55);
  for (const sx of [-1, 1]) add(G.nostril, M.pupil, sx * 0.075, 0.07, -0.79);
  // 위 이빨 줄 — 윗입술을 따라 아래로. 앞에서 두 번째가 송곳니. 주둥이가 앞으로 좁아지는 만큼 안쪽으로 모인다.
  for (const sx of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      const fwd = 0.76 - i * 0.11;
      add(i === 1 ? G.fang : G.tooth, M.ivory, sx * (headHalfWidth(fwd) - 0.035), HEAD_BOTTOM(fwd) + 0.005, -fwd, Math.PI);
    }
  }
  // 아래턱 — 경첩(원점)에서 앞으로. 이빨이 위로 선다.
  const jaw = new THREE.Group();
  jaw.position.set(0, -0.1, 0.04);
  head.add(jaw);
  add(G.jaw, M.headDark, 0, 0, 0, 0, 0, 0, jaw);
  for (const sx of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      const fwd = 0.68 - i * 0.12;
      add(i === 0 ? G.fang : G.tooth, M.ivory, sx * (JAW_HALF(fwd) - 0.035), JAW_TOP(fwd) + 0.03, -fwd, 0, 0, 0, jaw);
    }
    add(G.brow, M.horn, sx * 0.07, -0.1, -0.3, Math.PI * 0.85, 0, sx * 0.3, jaw); // 턱 아래 가시
  }
  jaw.rotation.x = 0.25;
  // 입속 불빛 — 위아래 턱 사이.
  const mouth = add(G.mouth, M.mouth, 0, -0.125, -0.36);
  // 콧등 비늘 줄 — 코끝 혹에서 눈두덩까지 겹친 금빛 · 검붉은 판.
  for (let i = 0; i < 7; i++) {
    const fwd = 0.7 - i * 0.11;
    const plate = add(G.ridgePlate, i % 3 === 1 ? M.horn : M.ridge, 0, HEAD_TOP(fwd) - 0.008, -fwd, -Math.PI / 2 + 0.25);
    plate.scale.set(0.05 + i * 0.004, 0.07, 0.025);
  }
  // 눈 — 눈두덩 아래 옆면에 박힌 금빛 아몬드, 세로 동공. 위로 금 눈썹 가시가 뒤로 젖혀 선다.
  const eyes = [];
  for (const sx of [-1, 1]) {
    // 눈구멍(어두운 홈) 속의 금빛 아몬드 — 바깥으로 살짝 비스듬히, 세로 동공.
    add(G.socket, M.pupil, sx * (headHalfWidth(0.13) - 0.03), 0.135, -0.13, 0, sx * 0.55, sx * -0.3);
    const eye = add(G.eye, M.eye, sx * (headHalfWidth(0.13) - 0.005), 0.135, -0.13, 0, sx * 0.55, sx * -0.3);
    add(G.pupil, M.pupil, sx * 0.04, 0, -0.03, 0, 0, 0, eye);
    eyes.push(eye);
    add(G.brow, M.horn, sx * 0.23, 0.22, -0.04, -1.25, 0, sx * -0.6);
  }
  add(G.hornL, M.horn, 0, 0, 0);
  add(G.hornR, M.horn, 0, 0, 0);
  add(G.hornSmallL, M.horn, 0, 0, 0);
  add(G.hornSmallR, M.horn, 0, 0, 0);
  add(G.whiskerL, M.horn, 0, 0, 0);
  add(G.whiskerR, M.horn, 0, 0, 0);
  // 볏 — 뺨 뒤로 펼친 막.
  for (const sx of [-1, 1]) add(G.frill, M.membrane, sx * 0.26, -0.02, 0.1, 0, sx * -1.25, sx * 0.25);
  // 콧등에서 목덜미까지 이어지는 가시 줄.
  for (let i = 0; i < 4; i++) add(G.neckSpike, M.horn, 0, 0.22 - i * 0.025, 0.0 + i * 0.13, -1.15, 0, 0);
  head.userData = { jaw, eyes, mouth };
  return head;
}
