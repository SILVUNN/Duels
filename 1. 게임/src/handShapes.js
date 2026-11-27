// 1인칭 손의 조각 원본 — 진짜 사람 손처럼 SDF로 깎는다(사용자 요청 — "손은 진짜 사람 손 처럼 재디자인"). 설계는 0. 설계/2. 게임
// 시스템.md "1인칭 손". 게임은 이 파일이 아니라 구운 결과(handData.js)를 hands.js로 풀어 쓴다 — 굽는 법은 아래 bakeHands.
//
// 예전 손은 둥근 상자 손바닥에 막대 손가락 넷 · 상자 엄지 · 원기둥 손목이었다. 이제는 뼈대(손바닥 · 손가락 세 마디 · 엄지)를
// 세우고 그 위에 살을 SDF(sdfMesh.js)로 녹여 붙여 **한 장의 피부**로 뜬다:
//   - 손바닥: 손가락 쪽이 넓고 손목 쪽이 좁은 판, 손등이 살짝 둥글고(가로 아치) 손바닥 쪽엔 엄지두덩 · 새끼두덩이 부푼다.
//   - 손등: 손가락뼈 머리(주먹 관절)가 도드라지고 힘줄 네 줄이 손목 쪽으로 옅게 지나간다.
//   - 손가락: 실제 길이 · 굵기 비율의 세 마디, 마디마다 관절이 조금 굵다. 손가락끼리는 녹여 붙이지 않는다(벙어리장갑이 되지
//     않게) — 손바닥에 붙는 뿌리 근처에서만 부드럽게 녹는다.
//   - 손톱: 끝마디 등에 가로로 둥근 판이 얹히고, 끝(자유연)은 더 하얗다.
//   - 손목: 납작한 타원, 새끼 쪽에 손목뼈가 솟는다. 자세에 따라 새끼 쪽으로 꺾인다(권총 손잡이를 쥘 때처럼).
//   - 색: 꼭짓점마다 칠한다 — 관절 등은 조금 붉고, 손바닥 쪽은 밝고, 손끝은 분홍빛이다.
//
// 좌표(이 파일의 "기본 좌표"): 오른손이 손바닥을 아래로 둔 모습. 원점은 손바닥 가운데, 손등 +Y, 손가락 -Z, 엄지 -X, 손목 +Z.
// 단위는 미터(손바닥 폭 약 8.3cm). 무기마다 이 손을 쥐는 자리로 돌려 놓는 일은 viewmodel.js가 한다.
//

import * as THREE from "three";
import { meshSDF, refineMesh, decimate, smin, ellipsoid, sphere, roundCone, blend, smoothstep } from "./sdfMesh.js";
import { FINGERS, THUMB_R, HAND_POSES, encodeHandMeshes } from "./hands.js";

// ── 작은 벡터 셈 ───────────────────────────────────────────────────────────
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const len3 = (a) => Math.sqrt(dot(a, a));
const norm = (a) => mul(a, 1 / (len3(a) || 1));
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

// 굽힘 c · 벌림 s일 때 손가락이 가리키는 쪽과 손등 쪽.
const fingerDir = (c, s) => [-Math.cos(c) * Math.sin(s), -Math.sin(c), -Math.cos(c) * Math.cos(s)];
const fingerUp = (c, s) => [-Math.sin(c) * Math.sin(s), Math.cos(c), -Math.sin(c) * Math.cos(s)];

// 손가락 하나의 마디 점들 — P0(뿌리) · P1 · P2 · P3(끝), 마디마다 방향과 손등 쪽.
function fingerChain(f, pose) {
  const [m, p, d, s] = pose;
  const P0 = [f.x, 0.0012, f.z];
  const curls = [m, m + p, m + p + d];
  const pts = [P0];
  const dirs = [];
  const ups = [];
  for (let i = 0; i < 3; i++) {
    dirs.push(fingerDir(curls[i], s));
    ups.push(fingerUp(curls[i], s));
    pts.push(add(pts[i], mul(dirs[i], f.len[i])));
  }
  return { pts, dirs, ups };
}

// 엄지 — 자세의 네 점을 그대로 잇는다. 손톱이 보는 쪽은 끝마디 방향에 수직이 되게 다듬는다.
function thumbChain(pose) {
  const pts = pose.thumb;
  const dirs = [0, 1, 2].map((i) => norm(sub(pts[i + 1], pts[i])));
  const want = norm(pose.thumbUp);
  const up = norm(sub(want, mul(dirs[2], dot(want, dirs[2]))));
  return { pts, dirs, up };
}

// 손톱 — 끝마디 등에 얹힌, 가로로 둥근 얇은 판. 칠하기(paint)도 같은 자리를 쓴다.
function makeNail(base, dir, up, segLen, radius) {
  const side = norm(cross(dir, up));
  const halfW = radius * 0.7;
  const halfL = segLen * 0.3;
  const c = add(add(base, mul(dir, segLen * 0.6)), mul(up, radius * 0.92));
  const rr = Math.min(halfW, halfL) * 0.55; // 위에서 본 모서리 둥글기
  const t = 0.00055;
  // 위에서 본 둥근 네모(rect) — 칠하기도 같은 식을 쓴다.
  const rect = (lx, lz) => {
    const qx = Math.abs(lx) - (halfW - rr), qz = Math.abs(lz) - (halfL - rr);
    return Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0) - rr;
  };
  const local = (x, y, z) => {
    const px = x - c[0], py = y - c[1], pz = z - c[2];
    const lx = px * side[0] + py * side[1] + pz * side[2];
    return [lx, px * up[0] + py * up[1] + pz * up[2] + lx * lx * 16, px * dir[0] + py * dir[1] + pz * dir[2]]; // 가로로 둥글다
  };
  const sdf = (x, y, z) => {
    const [lx, ly, lz] = local(x, y, z);
    return Math.max(rect(lx, lz), Math.abs(ly) - t);
  };
  return { c, side, up, dir, halfW, halfL, rect, local, sdf };
}

// 마디 하나(roundCone)에 관절 혹을 더한 손가락 SDF와, 칠하기에 쓸 정보.
function fingerSDF(chain, radii, rootK) {
  const [P0, P1, P2, P3] = chain.pts;
  const parts = [
    roundCone(P0, P1, radii[0], radii[1]),
    roundCone(P1, P2, radii[1] * 0.97, radii[2]),
    roundCone(P2, P3, radii[2], radii[2] * 0.82),
  ];
  const body = blend(parts, 0.005, 0.012);
  const nail = makeNail(P2, chain.dirs[2], chain.ups[2], len3(sub(P3, P2)), radii[2] * 0.93);
  const fn = (x, y, z) => smin(body(x, y, z), nail.sdf(x, y, z), 0.0005);
  fn.aabb = body.aabb;
  return { fn, nail, root: P0, rootK };
}

// 손바닥 · 손등 · 손목(손가락 · 엄지 빼고).
function palmSDF(pose) {
  const palm = blend([
    ellipsoid([0, 0.0, -0.022], [0.0412, 0.0124, 0.026]), // 손가락 쪽 손바닥
    ellipsoid([0.001, -0.0005, 0.016], [0.0348, 0.0127, 0.03]), // 손목 쪽 손바닥
    ellipsoid([-0.024, -0.0078, 0.012], [0.0165, 0.0124, 0.027], [0, 0.45, 0]), // 엄지두덩
    ellipsoid([0.026, -0.005, 0.008], [0.0124, 0.0113, 0.031]), // 새끼두덩
  ], 0.012);
  const knuckles = blend(FINGERS.map((f) => sphere([f.x, 0.0056, f.z + 0.0032], f.r[0] * 1.03)), 0.0);
  const tendons = blend(FINGERS.map((f) => roundCone([f.x, 0.0106, f.z + 0.007], [f.x * 0.5, 0.0098, 0.022], 0.0019, 0.0011)), 0.0);
  // 손목 — 가로로 넓고 위아래로 얇은 타원(y를 늘려 잰다). 새끼 쪽으로 꺾일 수 있다.
  const bend = pose.wrist ?? 0;
  const w0 = [0, -0.0015, 0.028];
  const w1 = add(w0, [Math.sin(bend) * 0.105, 0, Math.cos(bend) * 0.105]);
  const wristCone = roundCone(w0, w1, 0.0262, 0.0305);
  const ys = 1.38;
  const wrist = (x, y, z) => wristCone(x, (y - w0[1]) * ys + w0[1], z) / ys;
  const styloid = sphere(add(w0, [0.0235 + Math.sin(bend) * 0.02, 0.0062, 0.02]), 0.0058); // 새끼 쪽 손목뼈
  const fn = (x, y, z) => {
    let d = palm(x, y, z);
    d = smin(d, knuckles(x, y, z), 0.0055);
    d = smin(d, tendons(x, y, z), 0.0036);
    d = smin(d, wrist(x, y, z), 0.016);
    return smin(d, styloid(x, y, z), 0.006);
  };
  return { fn, wristEnd: w1, wristStart: w0 };
}

// 뿌리 근처에서만 손바닥과 녹인다 — 손가락끼리는 녹지 않는다.
function attach(base, fingers) {
  return (x, y, z) => {
    const b = base(x, y, z);
    let d = b;
    for (const f of fingers) {
      const fd = f.fn(x, y, z);
      if (fd > b + 0.02) continue;
      const dx = x - f.root[0], dy = y - f.root[1], dz = z - f.root[2];
      const near = smoothstep(0.024, 0.006, Math.sqrt(dx * dx + dy * dy + dz * dz));
      const v = smin(b, fd, 0.0012 + f.rootK * near);
      if (v < d) d = v;
    }
    return d;
  };
}

// ── 칠하기 ───────────────────────────────────────────────────────────────
const C = {
  skin: new THREE.Color(0xd99f7c),
  knuckle: new THREE.Color(0xc4836a),
  palm: new THREE.Color(0xe6b496),
  tip: new THREE.Color(0xe39d88),
  nail: new THREE.Color(0xe5b8a9),
  nailEdge: new THREE.Color(0xf1dbd0),
  lunula: new THREE.Color(0xecc9bd),
};

function makePainter(info) {
  const tmp = new THREE.Color();
  return (x, y, z, out) => {
    out.copy(C.skin);
    const p = [x, y, z];
    // 손톱 — 그 판 위면 손톱색, 끝(자유연)은 더 희고 뿌리(반달)는 조금 밝다.
    for (const n of info.nails) {
      const [lx, ly, lz] = n.local(x, y, z);
      if (n.rect(lx, lz) < 0.0002 && ly > -0.0012) {
        const k = lz / n.halfL;
        out.copy(C.nail);
        if (k > 0.55) out.lerp(C.nailEdge, smoothstep(0.55, 0.85, k));
        else if (k < -0.6) out.lerp(C.lunula, smoothstep(-0.6, -0.95, k) * 0.8);
        return;
      }
    }
    // 손바닥 쪽은 밝게 — 손바닥은 y로, 손가락은 그 마디의 손등 쪽 반대인지로 본다.
    let palmar = y < -0.004 && z > -0.05 ? smoothstep(-0.004, -0.011, y) : 0;
    let tipW = 0;
    let knuckleW = 0;
    for (const s of info.segments) {
      const ap = sub(p, s.a);
      const t = Math.max(0, Math.min(1, dot(ap, s.dir) / s.len));
      const closest = add(s.a, mul(s.dir, t * s.len));
      const off = sub(p, closest);
      const dist = len3(off);
      if (dist > s.r * 1.6) continue;
      const side = dot(off, s.up) / (dist || 1);
      palmar = Math.max(palmar, smoothstep(-0.2, -0.75, side));
      if (s.tip) tipW = Math.max(tipW, smoothstep(0.55, 1, t) * 0.55);
    }
    for (const k of info.knuckles) {
      const d = len3(sub(p, k.at));
      knuckleW = Math.max(knuckleW, Math.exp(-(d * d) / (k.s * k.s)) * k.w);
    }
    if (palmar > 0) out.lerp(C.palm, palmar * 0.85);
    if (knuckleW > 0) out.lerp(C.knuckle, knuckleW);
    if (tipW > 0) out.lerp(C.tip, tipW * (0.5 + palmar * 0.5));
    // 아주 옅은 얼룩 — 고른 단색이 플라스틱처럼 보이지 않게.
    const n = Math.sin(x * 820 + y * 470) * Math.sin(z * 690 - x * 310);
    tmp.setRGB(1 + n * 0.018, 1 + n * 0.012, 1 + n * 0.012);
    out.multiply(tmp);
  };
}

// 뜨고 → 삼각형 tris개로 간소화하고 → 겉면에 다시 붙이고 → 칠한다. 칠한 색은 sRGB 0 ~ 255로 돌려준다(굽기가 그대로 담는다).
function sculpt(sdf, bounds, cell, paint, tris) {
  const raw = meshSDF(sdf, bounds, cell);
  const mesh = refineMesh(sdf, tris ? decimate(raw, tris) : raw, cell);
  const n = mesh.positions.length / 3;
  const colors = new Uint8Array(n * 3);
  const c = new THREE.Color();
  for (let i = 0; i < n; i++) {
    paint(mesh.positions[i * 3], mesh.positions[i * 3 + 1], mesh.positions[i * 3 + 2], c);
    c.convertLinearToSRGB();
    colors[i * 3] = Math.round(Math.min(1, c.r) * 255);
    colors[i * 3 + 1] = Math.round(Math.min(1, c.g) * 255);
    colors[i * 3 + 2] = Math.round(Math.min(1, c.b) * 255);
  }
  return { positions: mesh.positions, normals: mesh.normals, colors, indices: mesh.indices };
}

// 칠하기 정보 — 마디(가장 가까운 마디의 손등 쪽) · 손톱 · 관절 등.
function paintInfo(fingers, thumb) {
  const info = { nails: [], segments: [], knuckles: [] };
  fingers.forEach(({ chain, radii, sdf }) => {
    for (let i = 0; i < 3; i++) {
      const a = chain.pts[i], b = chain.pts[i + 1];
      info.segments.push({ a, dir: chain.dirs[i], len: len3(sub(b, a)), r: radii[i], up: chain.ups[i], tip: i === 2 });
    }
    info.nails.push(sdf.nail);
    info.knuckles.push({ at: add(chain.pts[0], mul(chain.ups[0], radii[0] * 1.05)), s: 0.0068, w: 0.42 });
    info.knuckles.push({ at: add(chain.pts[1], mul(chain.ups[1], radii[1] * 1.05)), s: 0.0052, w: 0.34 });
    info.knuckles.push({ at: add(chain.pts[2], mul(chain.ups[2], radii[2] * 1.0)), s: 0.004, w: 0.2 });
  });
  if (thumb) {
    for (let i = 1; i < 3; i++) {
      const a = thumb.chain.pts[i], b = thumb.chain.pts[i + 1];
      info.segments.push({ a, dir: thumb.chain.dirs[i], len: len3(sub(b, a)), r: THUMB_R[i], up: thumb.chain.up, tip: i === 2 });
    }
    info.nails.push(thumb.sdf.nail);
    info.knuckles.push({ at: add(thumb.chain.pts[2], mul(thumb.chain.up, THUMB_R[2])), s: 0.0045, w: 0.22 });
  }
  return info;
}

function thumbSDF(pose) {
  const chain = thumbChain(pose);
  const [T0, T1, T2, T3] = chain.pts;
  const body = blend([
    roundCone(T0, T1, THUMB_R[0], THUMB_R[1]),
    roundCone(T1, T2, THUMB_R[1], THUMB_R[2]),
    roundCone(T2, T3, THUMB_R[2], THUMB_R[3] * 0.86),
  ], 0.005, 0.012);
  const nail = makeNail(T2, chain.dirs[2], chain.up, len3(sub(T3, T2)), THUMB_R[3] * 0.98);
  const fn = (x, y, z) => smin(body(x, y, z), nail.sdf(x, y, z), 0.0005);
  fn.aabb = body.aabb;
  return { chain, sdf: { fn, nail, root: T0, rootK: 0.012 } };
}

function boundsOf(points, pad) {
  const b = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
  for (const p of points) {
    for (let i = 0; i < 3; i++) {
      b[i] = Math.min(b[i], p[i] - pad);
      b[i + 3] = Math.max(b[i + 3], p[i] + pad);
    }
  }
  return b;
}

// 자세 하나의 손 전체(한 장의 피부).
export function sculptHand(poseName, tris, cell = 0.00125) {
  const pose = HAND_POSES[poseName];
  const palm = palmSDF(pose);
  const fingers = FINGERS.map((f, i) => {
    const chain = fingerChain(f, pose.fingers[i]);
    return { chain, radii: f.r, sdf: fingerSDF(chain, f.r, 0.0062) };
  });
  const thumb = thumbSDF(pose);
  const sdf = attach(palm.fn, [...fingers.map((f) => f.sdf), thumb.sdf]);
  const pts = [
    [-0.046, -0.022, -0.05], [0.046, 0.022, 0.04], palm.wristEnd, palm.wristStart,
    ...fingers.flatMap((f) => f.chain.pts), ...thumb.chain.pts,
  ];
  return sculpt(sdf, boundsOf(pts, 0.036), cell, makePainter(paintInfo(fingers, thumb)), tris);
}

// 손가락이 움직이는 손(키보드 치기 · 나비칼 받기)의 조각들 — 손바닥(엄지 포함, 네 손가락 뺌)과 마디 하나하나.
// 마디는 원점에서 -Z로 길이 len만큼 뻗고, 끝마디에는 손톱이 붙는다.
export function sculptPalm(poseName, tris, cell = 0.00125) {
  const pose = HAND_POSES[poseName];
  const palm = palmSDF(pose);
  const thumb = thumbSDF(pose);
  const sdf = attach(palm.fn, [thumb.sdf]);
  const pts = [[-0.046, -0.022, -0.05], [0.046, 0.022, 0.04], palm.wristEnd, palm.wristStart, ...thumb.chain.pts];
  const info = paintInfo([], thumb);
  for (const f of FINGERS) info.knuckles.push({ at: [f.x, 0.0056 + f.r[0], f.z + 0.003], s: 0.0068, w: 0.42 });
  return sculpt(sdf, boundsOf(pts, 0.03), cell, makePainter(info), tris);
}

export function sculptPhalanx(len, r0, r1, withNail, tris, cell = 0.0009) {
  const a = [0, 0, 0], b = [0, 0, -len];
  const dir = [0, 0, -1], up = [0, 1, 0];
  const body = roundCone(a, b, r0, withNail ? r1 * 0.82 : r1);
  const nail = withNail ? makeNail(a, dir, up, len, r0 * 0.93) : null;
  const sdf = nail ? (x, y, z) => smin(body(x, y, z), nail.sdf(x, y, z), 0.0005) : body;
  const info = { nails: nail ? [nail] : [], segments: [{ a, dir, len, r: r0, up, tip: withNail }], knuckles: [] };
  return sculpt(sdf, boundsOf([a, b], Math.max(r0, r1) + 0.004), cell, makePainter(info), tris);
}

// ── 굽기 ─────────────────────────────────────────────────────────────────
// 게임은 이 파일을 불러오지 않는다 — 자세 하나를 깎는 데 수 초가 걸린다. 모양을 고쳤으면 게임을 띄운 브라우저 콘솔에서
//   copy((await import("./src/handShapes.js")).bakeHands())
// 를 실행하고, 복사된 글을 src/handData.js에 통째로 붙여 넣는다. 무엇을 굽는지는 hands.js의 HAND_MESHES가 정한다.
export function bakeHands() {
  const meshes = {};
  for (const pose of ["grip", "trigger", "fist", "cup", "open", "offer"]) meshes[`hand:${pose}`] = sculptHand(pose, 6800);
  for (const pose of ["open", "trigger"]) meshes[`palm:${pose}`] = sculptPalm(pose, 4600);
  FINGERS.forEach((f, i) => {
    for (let j = 0; j < 3; j++) {
      meshes[`phalanx:${i}:${j}`] = sculptPhalanx(f.len[j], f.r[j], j < 2 ? f.r[j + 1] : f.r[2], j === 2, j === 2 ? 640 : 380);
    }
  });
  return encodeHandMeshes(meshes);
}

