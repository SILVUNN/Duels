// 3인칭 사람의 "모양" — 뼈대 치수와, 몸(옷)·얼굴·머리카락·장갑·군화·조끼를 SDF로 깎는 함수들.
// 사용자 요청 — "사람을 더 리얼하게 (엄청 고퀄하게)".
//
// 이 파일은 three.js를 쓰지 않는다 — 웹 워커(humanWorker.js)에서 돌기 때문이다. 깎는 데 몇 초가
// 걸려서, 메인 스레드에서 하면 그동안 화면이 멈춘다. 결과는 꼭짓점 배열(Float32Array 등)로만 돌려주고
// three.js 지오메트리로 바꾸는 일은 humanModel.js가 한다.
//
// ── 어떻게 깎나 ───────────────────────────────────────────────────────────
// 근육·뼈 덩어리를 타원체·캡슐로 놓고 smin으로 녹여 붙인 "몸" 위에 옷을 입힌다 — 같은 몸을 조금
// 부풀리고 밑단·소매 끝에서 잘라 낸다. 그래서 어깨가 팔로, 엉덩이가 허벅지로 끊김 없이 흐른다.
// 메시는 곱게 뜬 다음(서피스 넷) 모양이 덜 변하는 모서리부터 접어(QEM 간소화) 가까이·중간·멀리
// 세 벌로 만든다 — 평평한 등판은 성기게, 눈꺼풀·손가락은 촘촘하게 남는다.
//
// ── 좌표 ──────────────────────────────────────────────────────────────────
// 발바닥 y = 0, 정면 −Z, 단위는 게임 월드 단위(눈높이 6). 사람 비율은 눈높이 6을 키의 93%로 보고
// 맞췄다 — 키(머리카락 끝) ≈ 6.45, 1단위 ≈ 27cm. 예전 모델은 머리가 사람 비율의 2.12배였다
// (0. 설계/1. 캐릭터.md "비율").

import {
  smin, smax, smoothstep, clamp01, ellipsoid, sphere, roundCone, capsule, roundBox, blend, noise3,
  meshSDF, refineMesh, decimate,
} from "./sdfMesh.js";

// 모양을 바꾸면 이 값을 올린다 — 브라우저에 저장해 둔 예전 메시(humanModel.js의 캐시)를 버리게 한다.
export const SHAPE_VERSION = 10;

// ── 뼈대 치수 (바인드 자세, 리그 좌표) ──────────────────────────────────────
export const ANKLE_Y = 0.33;
export const KNEE_Y = 1.86;
export const HIP_JOINT_Y = 3.22;
export const LEG_X = 0.34;
export const THIGH_LEN = HIP_JOINT_Y - KNEE_Y; // 1.36 — 사람: 키의 21%
export const SHIN_LEN = KNEE_Y - ANKLE_Y; // 1.53 — 사람: 키의 24%(군화 굽 포함)
export const UPPER_ARM_LEN = 1.12; // 30cm
export const FOREARM_LEN = 0.93; // 25cm (팔꿈치 → 손목)
// 머리 크기 — 실제 비율 그대로 두니 "머리가 왜케 작아"(사용자 지적). 예전 모델(사람 비율의 2.12배)과
// 사람 비율 사이에서 1.26배로 정했다: 머리카락 꼭대기까지 머리 히트박스 꼭대기(6.72) 안에 들어 보이는
// 머리를 쏘면 반드시 헤드샷이 되고, 멀리서도 머리가 또렷이 읽힌다(1.3배는 앞머리가 4.7cm 삐져나왔다).
// 얼굴은 실제 치수로 깎은 뒤 턱 밑(HEAD_PIVOT)을 중심으로 키운다 — 목은 키우지 않는다(목까지 키우면
// 깃 밖으로 삐져나온다).
export const HEAD_SCALE = 1.26;
export const HEAD_PIVOT = [0, 5.58, -0.04];
const scaleHead = (p) => p.map((v, i) => HEAD_PIVOT[i] + (v - HEAD_PIVOT[i]) * HEAD_SCALE);
// 눈알 — 깎을 때의(실제 치수) 자리와 크기. 키운 뒤의 자리는 EYE_CENTER/EYE_RADIUS.
const EYE_Y = 6.0;
const EYE_X = 0.115;
const EYE_Z = -0.272;
const EYE_R = 0.044;
export const EYE_CENTER = scaleHead([EYE_X, EYE_Y, EYE_Z]); // 오른눈(x+). 왼눈은 x를 뒤집는다
export const EYE_RADIUS = EYE_R * HEAD_SCALE;

export const BONE_POS = {
  hips: [0, 3.32, 0],
  spine: [0, 3.82, 0],
  chest: [0, 4.4, 0.02],
  head: [0, 5.4, 0.05], // 목 뿌리 — 머리는 여기서 돈다
  shoulderL: [-0.66, 5.17, 0.02],
  shoulderR: [0.66, 5.17, 0.02],
};

// 뼈 번호 — 스키닝 가중치가 이 순서를 쓴다(humanoid.js가 같은 순서로 Bone을 만든다).
export const BONES = [
  "hips", "spine", "chest", "head",
  "upperArmL", "foreArmL", "handL",
  "upperArmR", "foreArmR", "handR",
  "thighL", "shinL", "footL",
  "thighR", "shinR", "footR",
];
const B = Object.fromEntries(BONES.map((n, i) => [n, i]));

// 장갑의 손목 — 손잡이 좌표틀(아래 handSDF 설명)에서 아래팔이 끝나는 자리.
export const HAND_WRIST = [0.165, -0.01, 0.31];

// ── 작은 벡터 도우미 (배열 [x,y,z]) ────────────────────────────────────────
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const len = (a) => Math.sqrt(dot(a, a));
const norm = (a) => mul(a, 1 / (len(a) || 1));
const lerp3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

// sRGB 16진 → 선형 색(꼭짓점 색은 선형으로 곱해진다).
function lin(hex) {
  const f = (v) => {
    v /= 255;
    return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  };
  return [f((hex >> 16) & 255), f((hex >> 8) & 255), f(hex & 255)];
}
const mixc = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const WHITE = [1, 1, 1];

// ── 몸 해부 ────────────────────────────────────────────────────────────────
// arms: { L: {S, E, W}, R: {S, E, W} } — 바인드 자세의 어깨·팔꿈치·손목(humanoid.js가 소총 자세에서 구해 준다).
function buildAnatomy(arms) {
  const pelvis = blend([
    ellipsoid([0, 3.46, 0.02], [0.56, 0.36, 0.36]),
    ellipsoid([-0.22, 3.29, 0.14], [0.25, 0.3, 0.24]),
    ellipsoid([0.22, 3.29, 0.14], [0.25, 0.3, 0.24]),
    ellipsoid([-0.43, 3.36, 0.0], [0.18, 0.3, 0.27]),
    ellipsoid([0.43, 3.36, 0.0], [0.18, 0.3, 0.27]),
  ], 0.14);
  const waist = blend([
    ellipsoid([0, 3.96, -0.02], [0.46, 0.42, 0.31]),
    ellipsoid([0, 3.96, 0.1], [0.41, 0.4, 0.25]),
    ellipsoid([-0.32, 3.93, 0.0], [0.17, 0.36, 0.25]),
    ellipsoid([0.32, 3.93, 0.0], [0.17, 0.36, 0.25]),
  ], 0.14);
  const chestParts = [ellipsoid([0, 4.62, 0.02], [0.53, 0.6, 0.38])];
  for (const s of [-1, 1]) {
    chestParts.push(
      ellipsoid([s * 0.22, 4.87, -0.19], [0.25, 0.17, 0.17], [0, 0, -s * 0.22]), // 가슴근
      ellipsoid([s * 0.24, 4.84, 0.2], [0.24, 0.3, 0.15]), // 어깨뼈
      ellipsoid([s * 0.41, 4.55, 0.06], [0.16, 0.42, 0.24]), // 광배근
      roundCone([s * 0.06, 5.43, 0.08], [s * 0.56, 5.25, 0.04], 0.13, 0.09), // 승모근
      capsule([s * 0.1, 5.2, -0.14], [s * 0.57, 5.25, -0.05], 0.07), // 쇄골
    );
  }
  const chest = blend(chestParts, 0.13);
  const neck = roundCone([0, 5.15, 0.05], [0, 5.7, 0.06], 0.21, 0.19);
  const trunk = (x, y, z) => smin(smin(smin(pelvis(x, y, z), waist(x, y, z), 0.2), chest(x, y, z), 0.22), neck(x, y, z), 0.12);

  function arm(a) {
    const { S, E, W } = a;
    const dU = norm(sub(E, S));
    const dF = norm(sub(W, E));
    const upper = blend([
      roundCone(add(S, [0, 0.04, 0]), add(S, mul(dU, 0.42)), 0.205, 0.15), // 어깨세모근
      roundCone(add(S, mul(dU, 0.15)), sub(E, mul(dU, 0.02)), 0.16, 0.12), // 위팔
    ], 0.08);
    const fore = blend([
      sphere(E, 0.122), // 팔꿈치
      roundCone(add(E, mul(dF, 0.02)), W, 0.125, 0.083),
      capsule(add(E, mul(dF, 0.12)), add(E, mul(dF, 0.44)), 0.13), // 아래팔 근육
    ], 0.07);
    const f = (x, y, z) => smin(upper(x, y, z), fore(x, y, z), 0.06);
    Object.assign(f, { upper, fore, S, E, W, dU, dF, elbowN: norm(add(dU, dF)) });
    return f;
  }
  const armL = arm(arms.L);
  const armR = arm(arms.R);

  function leg(s) {
    const x = s * LEG_X;
    const H = [x, HIP_JOINT_Y, 0];
    const K = [x, KNEE_Y, 0];
    const A = [x, ANKLE_Y, 0];
    const thigh = blend([
      roundCone(add(H, [s * 0.02, 0.05, 0]), add(K, [0, 0.08, 0]), 0.31, 0.2),
      ellipsoid([x + s * 0.02, 2.68, -0.09], [0.23, 0.5, 0.2]), // 넙다리 앞
      ellipsoid([x, 2.64, 0.1], [0.22, 0.5, 0.2]), // 넙다리 뒤
      ellipsoid([x + s * 0.12, 3.06, 0.0], [0.17, 0.34, 0.24]), // 엉덩이 옆
    ], 0.12);
    const shin = blend([
      ellipsoid([x, 1.88, -0.04], [0.19, 0.2, 0.19]), // 무릎
      roundCone(K, add(A, [0, 0.05, 0]), 0.18, 0.105),
      ellipsoid([x, 1.42, 0.08], [0.165, 0.36, 0.165]), // 종아리
    ], 0.1);
    const f = (px, py, pz) => smin(thigh(px, py, pz), shin(px, py, pz), 0.08);
    Object.assign(f, { thigh, shin, x });
    return f;
  }
  const legL = leg(-1);
  const legR = leg(1);

  // 무리별 뼈 가중치 — 몸통은 높이로, 팔은 팔꿈치 면으로, 다리는 무릎 높이로 나눈다.
  // 허리띠(골반뼈에 매단다) 높이는 골반 쪽 가중치가 크도록 경계를 위로 올렸다.
  function trunkWeights(x, y, z, w) {
    const head = smoothstep(5.28, 5.44, y);
    const hips = 1 - smoothstep(3.75, 4.05, y);
    const chestW = smoothstep(4.15, 4.5, y) * (1 - head);
    const spine = Math.max(0, 1 - hips - chestW - head);
    w[B.hips] += hips; w[B.spine] += spine; w[B.chest] += chestW; w[B.head] += head;
  }
  function armWeights(a, upperB, foreB) {
    return (x, y, z, w) => {
      const p = [x, y, z];
      const fore = smoothstep(-0.07, 0.07, dot(sub(p, a.E), a.elbowN));
      // 어깨 쪽은 가슴과 섞는다 — 팔을 들어도 어깨가 몸통에서 찢어지지 않게.
      const tS = dot(sub(p, a.S), a.dU);
      const toChest = (1 - smoothstep(-0.12, 0.22, tS)) * 0.75;
      w[B.chest] += toChest * (1 - fore);
      w[upperB] += (1 - fore) * (1 - toChest);
      w[foreB] += fore;
    };
  }
  function legWeights(thighB, shinB) {
    return (x, y, z, w) => {
      const shin = 1 - smoothstep(KNEE_Y - 0.07, KNEE_Y + 0.07, y);
      const hips = smoothstep(3.0, 3.42, y) * (1 - shin);
      w[B.hips] += hips;
      w[thighB] += 1 - shin - hips;
      w[shinB] += shin;
    };
  }
  const groups = [
    { f: trunk, weights: trunkWeights },
    { f: armL, weights: armWeights(armL, B.upperArmL, B.foreArmL), kind: "arm", side: "L" },
    { f: armR, weights: armWeights(armR, B.upperArmR, B.foreArmR), kind: "arm", side: "R" },
    { f: legL, weights: legWeights(B.thighL, B.shinL), kind: "leg", side: "L" },
    { f: legR, weights: legWeights(B.thighR, B.shinR), kind: "leg", side: "R" },
  ];
  return { trunk, armL, armR, legL, legR, pelvis, waist, chest, neck, groups };
}

// 꼭짓점 하나의 스키닝 가중치 — 가까운 무리들의 가중치를 거리로 섞어(경계에서 끊기지 않게) 상위 4개만
// 남긴다. 무리 사이를 τ로 부드럽게 섞는 이유: 허벅지 안쪽과 골반처럼 무리가 맞닿는 곳에서 가중치가
// 뚝 끊기면, 다리를 들 때 그 선을 따라 옷이 찢어진 것처럼 보인다.
function skinAttributes(anat, positions) {
  const n = positions.length / 3;
  const si = new Uint16Array(n * 4);
  const sw = new Float32Array(n * 4);
  const w = new Float32Array(BONES.length);
  const tmp = new Float32Array(BONES.length);
  const gs = anat.groups;
  const ds = new Float64Array(gs.length);
  const tau = 0.04;
  for (let v = 0; v < n; v++) {
    const x = positions[v * 3], y = positions[v * 3 + 1], z = positions[v * 3 + 2];
    let dmin = Infinity, gmin = 0;
    for (let g = 0; g < gs.length; g++) { ds[g] = gs[g].f(x, y, z); if (ds[g] < dmin) { dmin = ds[g]; gmin = g; } }
    let total = 0;
    for (let g = 0; g < gs.length; g++) {
      // 왼쪽 다리와 오른쪽 다리(팔도 마찬가지)는 절대 섞지 않는다 — 가랑이 안쪽 천이 반대쪽 다리를
      // 따라가면 다리를 벌릴 때 그 꼭짓점들이 가시처럼 찢어져 튀어나온다.
      if (gs[g].side && gs[gmin].side && gs[g].side !== gs[gmin].side && gs[g].kind === gs[gmin].kind) { ds[g] = 0; continue; }
      ds[g] = Math.exp(-(ds[g] - dmin) / tau);
      total += ds[g];
    }
    w.fill(0);
    for (let g = 0; g < gs.length; g++) {
      const a = ds[g] / total;
      if (a < 0.01) continue;
      tmp.fill(0);
      gs[g].weights(x, y, z, tmp);
      for (let b = 0; b < BONES.length; b++) w[b] += tmp[b] * a;
    }
    // 상위 4개.
    let sum = 0;
    for (let k = 0; k < 4; k++) {
      let best = 0, bw = -1;
      for (let b = 0; b < BONES.length; b++) if (w[b] > bw) { bw = w[b]; best = b; }
      si[v * 4 + k] = best;
      sw[v * 4 + k] = Math.max(0, bw);
      sum += Math.max(0, bw);
      w[best] = -1;
    }
    for (let k = 0; k < 4; k++) sw[v * 4 + k] = sum > 0 ? sw[v * 4 + k] / sum : k === 0 ? 1 : 0;
  }
  return { skinIndex: si, skinWeight: sw };
}

// ── 옷 ────────────────────────────────────────────────────────────────────
// 상의(팀 색) — 몸통 위쪽 + 두 팔을 조금 부풀리고, 밑단(바지 속으로 넣어 입는다)과 소매 끝에서 자른다.
const HEM_Y = 3.76;
const WAIST_Y = 3.96; // 바지 허리
const PANTS_BOTTOM_Y = 0.8; // 군화 목 위로 살짝 덮는다

function shirtSDF(anat) {
  const { trunk, armL, armR } = anat;
  const sleeve = (a) => {
    const cuff = sub(a.W, mul(a.dF, 0.1));
    return (x, y, z) => {
      let d = a(x, y, z) - 0.05;
      // 팔꿈치 안쪽 주름 — 굽힌 팔에 입은 옷이라 접히는 쪽에 결이 잡힌다.
      const t = (x - a.E[0]) * a.elbowN[0] + (y - a.E[1]) * a.elbowN[1] + (z - a.E[2]) * a.elbowN[2];
      if (Math.abs(t) < 0.3) d += 0.009 * Math.sin(t * 36) * (1 - Math.abs(t) / 0.3);
      // 소매 끝 — 아래팔 방향에 수직인 면으로 자른다.
      return smax(d, (x - cuff[0]) * a.dF[0] + (y - cuff[1]) * a.dF[1] + (z - cuff[2]) * a.dF[2], 0.02);
    };
  };
  const sL = sleeve(armL);
  const sR = sleeve(armR);
  const SL = armL.S, SR = armR.S;
  return (x, y, z) => {
    let body = trunk(x, y, z) - 0.035;
    body = smax(body, HEM_Y - y, 0.03); // 밑단
    body = smax(body, y - 5.47, 0.03); // 목깃 위
    if (y > 5.2) body -= 0.012 * smoothstep(5.25, 5.42, y); // 목깃 — 목둘레에서 살짝 도톰하게
    const arms = Math.min(sL(x, y, z), sR(x, y, z));
    // 어깨 근처에서만 몸통과 녹여 붙인다 — 다른 데서 녹이면 겨드랑이·옆구리에 물갈퀴가 생긴다.
    const dS = Math.min(
      Math.hypot(x - SL[0], y - SL[1], z - SL[2]),
      Math.hypot(x - SR[0], y - SR[1], z - SR[2]),
    );
    const k = 0.13 * clamp01(1 - (dS - 0.25) / 0.3);
    return smin(body, arms, k) + 0.006 * noise3(x * 7, y * 7, z * 7);
  };
}

function pantsSDF(anat) {
  const { pelvis, waist, legL, legR } = anat;
  const pocket = (s) =>
    blend([
      roundBox([s * 0.665, 2.55, -0.02], [0.05, 0.22, 0.17], 0.04),
      roundBox([s * 0.7, 2.74, -0.02], [0.035, 0.06, 0.18], 0.03),
    ], 0.02);
  const pkL = pocket(-1);
  const pkR = pocket(1);
  // 바짓가랑이 — 다리 근육의 굴곡을 그대로 따르면 쫄바지처럼 보인다. 엉덩이에서 발목까지 곧게 떨어지는
  // 원뿔로 오목한 곳을 메워 "천이 걸쳐진" 일자 바지로 만든다.
  const drape = (s) => roundCone([s * (LEG_X + 0.02), 3.0, 0.02], [s * LEG_X, 0.95, 0.03], 0.3, 0.175);
  const dL = drape(-1);
  const dR = drape(1);
  return (x, y, z) => {
    // 허리 쪽은 상의보다 넉넉해야(0.055 > 0.035) 상의 밑단이 바지 속으로 들어간다.
    const top = smin(pelvis(x, y, z), waist(x, y, z), 0.2) - 0.055;
    let lL = smin(legL(x, y, z) - 0.055, dL(x, y, z), 0.18);
    let lR = smin(legR(x, y, z) - 0.055, dR(x, y, z), 0.18);
    // 군화 위로 바짓단이 살짝 부푼다(블라우징).
    const blouse = 0.016 * smoothstep(1.1, 0.85, y);
    // 무릎 뒤·발목 주름.
    const kn = Math.exp(-((y - KNEE_Y) ** 2) / 0.03) * 0.011 * Math.sin(y * 42);
    const an = Math.exp(-((y - 1.0) ** 2) / 0.02) * 0.009 * Math.sin(y * 50 + x * 9);
    lL += kn + an - blouse;
    lR += kn + an - blouse;
    let d = smin(top, Math.min(lL, lR), 0.16 * smoothstep(2.9, 3.3, y) + 0.02);
    d = smin(d, Math.min(pkL(x, y, z), pkR(x, y, z)), 0.03);
    d = smax(d, y - WAIST_Y, 0.02);
    d = smax(d, PANTS_BOTTOM_Y - y, 0.02);
    return d + 0.007 * noise3(x * 6 + 11, y * 6, z * 6);
  };
}

// ── 얼굴 · 머리 ────────────────────────────────────────────────────────────
// 실제 얼굴 치수(1cm ≈ 0.037단위)로 놓았다: 광대 너비 14cm, 턱 너비 10.5cm, 눈~턱끝 12cm, 눈~입 7cm,
// 귀구멍~코끝 12cm. 덩어리를 "평면"으로 나눠 잡는다 — 이마·광대·턱의 각이 살아야 얼굴이 부어 보이지
// 않는다(처음엔 볼을 둥근 타원체로 잡아 얼굴이 통통하게 부어 보였다).
// 눈알(EYE_*)은 따로 만든 구라, 여기서는 그 둘레의 눈구멍·눈꺼풀만 깎는다. 눈 틈은 약 7~9mm다 —
// 처음엔 크게 열어 둬서 놀란 듯 부릅뜬 눈이 됐다. 눈썹은 피부에 살짝 도드라지게 깎고 색으로 칠한다
// (따로 만든 가는 털 메시는 간소화 때 사라졌다).
function headSDF() {
  const cranium = blend([
    ellipsoid([0, 6.1, 0.06], [0.285, 0.345, 0.35]), // 두개골
    ellipsoid([0, 6.02, 0.17], [0.25, 0.27, 0.21]), // 뒤통수
    ellipsoid([0, 6.19, -0.12], [0.245, 0.19, 0.2]), // 이마
  ], 0.12);
  const mid = blend([
    ellipsoid([0, 5.9, -0.16], [0.205, 0.2, 0.175]), // 얼굴 가운데(위턱)
    ellipsoid([0, 5.735, -0.13], [0.16, 0.115, 0.155]), // 아래 얼굴
    ellipsoid([0, 5.78, -0.242], [0.08, 0.055, 0.064]), // 입 둘레
    roundBox([0, 5.625, -0.23], [0.074, 0.048, 0.05], 0.04), // 턱끝 — 둥근 알 대신 각진 턱
  ], 0.09);
  const sides = [];
  for (const s of [-1, 1]) {
    sides.push(
      ellipsoid([s * 0.165, 5.95, -0.205], [0.068, 0.046, 0.066]), // 광대뼈 — 조금 높고 또렷하게
      capsule([s * 0.17, 5.955, -0.19], [s * 0.25, 5.97, -0.03], 0.03), // 광대활
      capsule([s * 0.198, 5.74, -0.02], [s * 0.066, 5.605, -0.222], 0.041), // 아래턱뼈 — 넓고 각지게
      ellipsoid([s * 0.197, 5.775, 0.0], [0.055, 0.1, 0.08]), // 턱 모서리 ~ 귀 밑
    );
  }
  const side = blend(sides, 0.09);
  const brow = blend([
    capsule([-0.155, 6.072, -0.292], [0.155, 6.072, -0.292], 0.038),
    ellipsoid([0, 6.06, -0.31], [0.05, 0.04, 0.035]), // 미간
  ], 0.05);
  const browHair = [-1, 1].map((s) =>
    blend([
      roundCone([s * 0.042, 6.062, -0.328], [s * 0.115, 6.074, -0.327], 0.012, 0.011),
      roundCone([s * 0.115, 6.074, -0.327], [s * 0.18, 6.066, -0.294], 0.011, 0.006),
    ], 0.01),
  );
  const nose = blend([
    roundCone([0, 6.045, -0.321], [0, 5.9, -0.389], 0.019, 0.026), // 콧등 — 곧고 높게
    sphere([0, 5.877, -0.382], 0.031), // 코끝
    sphere([-0.028, 5.862, -0.358], 0.02), // 콧방울
    sphere([0.028, 5.862, -0.358], 0.02),
  ], 0.02);
  const lips = blend([
    ellipsoid([0, 5.786, -0.305], [0.058, 0.015, 0.023]),
    ellipsoid([0, 5.751, -0.303], [0.052, 0.019, 0.025]),
  ], 0.012);
  const ears = [-1, 1].map((s) => ellipsoid([s * 0.28, 5.97, 0.04], [0.036, 0.11, 0.066], [0, s * 0.3, 0]));
  const conchas = [-1, 1].map((s) => ellipsoid([s * 0.305, 5.96, 0.03], [0.02, 0.05, 0.035], [0, s * 0.3, 0]));
  const neck = blend([
    roundCone([0, 5.25, 0.06], [0, 5.82, 0.04], 0.205, 0.19),
    ellipsoid([0, 5.53, -0.14], [0.034, 0.048, 0.03]), // 울대
    capsule([-0.17, 5.86, 0.04], [-0.05, 5.33, -0.125], 0.052), // 목빗근
    capsule([0.17, 5.86, 0.04], [0.05, 5.33, -0.125], 0.052),
  ], 0.06);
  // 눈 — 눈알보다 조금 큰 살 덩어리로 눈알을 덮은 뒤, 아몬드 모양 틈을 뚫어 눈알을 드러낸다. 틈의
  // 가장자리가 그대로 눈꺼풀이 된다(따로 깎은 눈꺼풀 껍데기는 모서리에 구멍이 나 흰자가 새어 보였다).
  const eyeFill = [-1, 1].map((s) => ellipsoid([s * EYE_X, EYE_Y + 0.001, EYE_Z], [EYE_R + 0.009, EYE_R + 0.005, EYE_R + 0.006]));
  const crease = [-1, 1].map((s) => ellipsoid([s * EYE_X, EYE_Y + 0.041, -0.325], [0.044, 0.009, 0.014]));
  const nostrils = [-1, 1].map((s) => ellipsoid([s * 0.016, 5.851, -0.37], [0.01, 0.007, 0.013]));
  const mouth = capsule([-0.05, 5.768, -0.329], [0.05, 5.768, -0.329], 0.004);

  const [px, py, pz] = HEAD_PIVOT;
  const K = HEAD_SCALE;
  return (wx, wy, wz) => {
    // 얼굴은 실제 치수 좌표로 재고(거리는 다시 K배), 목은 키우지 않은 좌표로 잰다.
    const x = px + (wx - px) / K, y = py + (wy - py) / K, z = pz + (wz - pz) / K;
    return smin(face(x, y, z) * K, neck(wx, wy, wz), 0.1);
  };
  function face(x, y, z) {
    let d = smin(cranium(x, y, z), mid(x, y, z), 0.12);
    d = smin(d, side(x, y, z), 0.08);
    d = smin(d, brow(x, y, z), 0.06);
    d = smin(d, Math.min(ears[0](x, y, z), ears[1](x, y, z)), 0.03);
    d = smax(d, -Math.min(conchas[0](x, y, z), conchas[1](x, y, z)), 0.012);
    d = smin(d, Math.min(eyeFill[0](x, y, z), eyeFill[1](x, y, z)), 0.03);
    d = smax(d, -Math.min(crease[0](x, y, z), crease[1](x, y, z)), 0.014);
    d = smax(d, -Math.min(eyeSlit(x, y, z, -1), eyeSlit(x, y, z, 1)), 0.004);
    d = smin(d, nose(x, y, z), 0.028);
    d = smax(d, -Math.min(nostrils[0](x, y, z), nostrils[1](x, y, z)), 0.008);
    d = smin(d, lips(x, y, z), 0.026);
    d = smax(d, -mouth(x, y, z), 0.005);
    return smin(d, Math.min(browHair[0](x, y, z), browHair[1](x, y, z)), 0.008);
  }
}

// 눈 틈 — 두 원의 겹친 부분(아몬드). 반폭 0.05(눈 너비 2.7cm), 반높이 0.0165(눈 틈 9mm), 바깥 눈꼬리가
// 살짝 올라간다. 눈알 가운데 깊이까지만 뚫는다.
const SLIT_W = 0.05, SLIT_H = 0.0175;
const SLIT_R = (SLIT_W * SLIT_W + SLIT_H * SLIT_H) / (2 * SLIT_H);
const SLIT_C = SLIT_R - SLIT_H;
function eyeSlit(x, y, z, s) {
  const u = (x - s * EYE_X) * s; // 바깥쪽이 +
  const v = y - (EYE_Y - 0.003) - u * 0.08;
  const d1 = Math.hypot(u, v - SLIT_C) - SLIT_R;
  const d2 = Math.hypot(u, v + SLIT_C) - SLIT_R;
  const dz = Math.max(z - EYE_Z, -0.42 - z);
  return Math.max(d1, d2, dz);
}

// 피부색(흰색 기준 배율 — 재질의 피부색에 곱해진다). 입술은 붉게, 볼·코끝은 살짝 발그레하게,
// 턱·인중은 면도 자국(푸르스름한 회색)으로, 눈두덩은 살짝 그늘지게, 눈썹은 짙은 갈색으로.
function skinColor() {
  const lip = mixc(WHITE, lin(0xa8534a), 0.5);
  const blush = mixc(WHITE, lin(0xe08a78), 0.28);
  const stubble = [0.7, 0.7, 0.75];
  const shade = [0.8, 0.72, 0.7];
  const brow = [0.09, 0.07, 0.06];
  const [px, py, pz] = HEAD_PIVOT;
  const K = HEAD_SCALE;
  return (wx, wy, wz) => {
    const x = px + (wx - px) / K, y = py + (wy - py) / K, z = pz + (wz - pz) / K;
    let c = WHITE;
    const beard =
      smoothstep(5.85, 5.78, y) * smoothstep(-0.05, -0.19, z) * smoothstep(5.5, 5.6, y) * smoothstep(0.24, 0.17, Math.abs(x)) +
      Math.exp(-(((y - 5.812) / 0.018) ** 2)) * smoothstep(0.07, 0.0, Math.abs(x)) * smoothstep(-0.25, -0.31, z);
    c = mixc(c, stubble, clamp01(beard) * 0.45);
    for (const s of [-1, 1]) {
      const r2 = ((x - s * 0.135) / 0.06) ** 2 + ((y - 5.895) / 0.05) ** 2;
      c = mixc(c, blush, Math.exp(-r2) * 0.55 * smoothstep(-0.1, -0.25, z));
    }
    c = mixc(c, blush, Math.exp(-(((x / 0.035) ** 2) + ((y - 5.878) / 0.035) ** 2)) * smoothstep(-0.36, -0.41, z) * 0.7);
    const lipM = Math.exp(-(((x / 0.054) ** 4) + ((y - 5.77) / 0.028) ** 2)) * smoothstep(-0.29, -0.33, z);
    c = mixc(c, lip, clamp01(lipM * 1.3));
    for (const s of [-1, 1]) {
      const ex = s * EYE_X;
      const r2 = ((x - ex) / 0.06) ** 2 + ((y - EYE_Y - 0.02) / 0.03) ** 2;
      c = mixc(c, shade, Math.exp(-r2) * 0.5 * smoothstep(-0.25, -0.3, z));
      // 속눈썹 선 — 눈 틈 위쪽 가장자리.
      const sl = eyeSlit(x, y, z - 0.03, s);
      const upper = y > EYE_Y - 0.003 + (x - ex) * s * 0.08;
      if (upper) c = mixc(c, [0.12, 0.09, 0.08], clamp01(1 - Math.abs(sl) / 0.006) * 0.85 * smoothstep(-0.3, -0.325, z));
      // 눈썹 — 눈썹 도드라짐과 같은 자리.
      const u = clamp01((s * x - 0.045) / 0.135);
      const by = 6.062 + 0.018 * u - 0.022 * u * u; // 일자에 가까운 눈썹
      const bw = 0.015 * (1 - 0.4 * u);
      const inBrow = smoothstep(bw, bw * 0.4, Math.abs(y - by)) * smoothstep(0.035, 0.05, s * x) * smoothstep(0.19, 0.17, s * x);
      c = mixc(c, brow, clamp01(inBrow * 1.3 * smoothstep(-0.27, -0.3, z)) * 0.95);
    }
    return c;
  };
}

// 머리카락 — 짧게 친 크루컷. 정수리는 도톰하게(0.042), 옆·뒤는 짧게(0.014) 쳐 올렸다. 이마·관자놀이·
// 구레나룻·귀 뒤·뒷목으로 이어지는 머리선을 따라 자르고, 머리선 쪽으로 갈수록 얇아져 피부로
// 스며든다(처음엔 두께가 머리선에서 뚝 끊겨 바가지 머리처럼 보였다).
function hairSDF() {
  const skull = blend([
    ellipsoid([0, 6.1, 0.06], [0.285, 0.345, 0.35]),
    ellipsoid([0, 6.02, 0.17], [0.25, 0.27, 0.21]),
    ellipsoid([0, 6.19, -0.12], [0.245, 0.19, 0.2]),
  ], 0.12);
  // 머리선 높이 — 정면(0)에서 뒤(π)까지 각도별로.
  const KEYS = [
    [0, 6.225], [0.5, 6.215], [0.9, 6.14], [1.15, 5.95], [1.3, 5.97], [1.48, 6.1], [1.75, 6.03], [2.1, 5.86], [Math.PI, 5.79],
  ];
  function hairline(theta) {
    const t = Math.abs(theta);
    for (let i = 1; i < KEYS.length; i++) {
      if (t <= KEYS[i][0]) {
        const [a0, h0] = KEYS[i - 1];
        const [a1, h1] = KEYS[i];
        const u = (t - a0) / (a1 - a0);
        return h0 + (h1 - h0) * (u * u * (3 - 2 * u));
      }
    }
    return KEYS[KEYS.length - 1][1];
  }
  const [px, py, pz] = HEAD_PIVOT;
  const K = HEAD_SCALE;
  return (wx, wy, wz) => {
    const x = px + (wx - px) / K, y = py + (wy - py) / K, z = pz + (wz - pz) / K;
    return hair(x, y, z) * K;
  };
  function hair(x, y, z) {
    const theta = Math.atan2(x, -(z - 0.03));
    const top = smoothstep(6.15, 6.38, y);
    // 옆·뒤는 짧게 밀고(페이드) 정수리 앞쪽을 세운 짧은 머리 — 앞머리가 이마 위로 솟는다.
    const front = smoothstep(0.0, -0.26, z);
    const thick = 0.005 + 0.024 * top + 0.026 * front * top + 0.01 * front * smoothstep(6.12, 6.24, y);
    const hl = hairline(theta) + 0.012 * noise3(theta * 9, 0.5, 2.5);
    const edge = smoothstep(hl - 0.01, hl + 0.09, y);
    let d = skull(x, y, z) - (0.004 + thick * edge);
    // 머리카락 뭉치 — 위쪽일수록 굵게 뭉친다.
    d += (0.004 + 0.004 * top) * noise3(x * 26, y * 20, z * 26) * edge;
    return smax(d, hl - y, 0.012);
  }
}

// ── 꾸미기 얼굴의 머리 모양(0. 설계/15. 꾸미기.md) ─────────────────────────────────────────────
// 얼굴 꾸미기는 "다른 사람의 얼굴"이라(사용자 지적 — "얼굴 자체가 다른 인물 얼굴로 바뀐다고, 예쁜 얼굴, 남성 얼굴 등등") 머리
// 모양도 바뀐다. 기본 크루컷(hairSDF)과 같은 틀(실제 치수로 재고 HEAD_SCALE배)로 깎는다.
//   sidePart 옆 가르마 · slick 올백 · fringe 앞머리를 내린 짧은 머리 · bob 단발 · pony 포니테일 · long 긴 생머리 · wavy 긴 웨이브
export const HAIR_STYLES = ["sidePart", "slick", "fringe", "bob", "pony", "long", "wavy"];
const CREW_KEYS = [
  [0, 6.225], [0.5, 6.215], [0.9, 6.14], [1.15, 5.95], [1.3, 5.97], [1.48, 6.1], [1.75, 6.03], [2.1, 5.86], [Math.PI, 5.79],
];
function hairlineAt(theta, keys = CREW_KEYS) {
  const t = Math.abs(theta);
  for (let i = 1; i < keys.length; i++) {
    if (t <= keys[i][0]) {
      const [a0, h0] = keys[i - 1];
      const [a1, h1] = keys[i];
      const u = (t - a0) / (a1 - a0);
      return h0 + (h1 - h0) * (u * u * (3 - 2 * u));
    }
  }
  return keys[keys.length - 1][1];
}
// 두 점을 잇는 둥근 원뿔까지 거리(그 자리에서 한 번 쓰는 용도 — roundCone을 매번 만들지 않게).
function roundConeD(x, y, z, a, b, ra, rb) {
  const ba = sub(b, a);
  const pa = [x - a[0], y - a[1], z - a[2]];
  const h = clamp01(dot(pa, ba) / dot(ba, ba));
  return len(sub(pa, mul(ba, h))) - (ra + (rb - ra) * h);
}
function styledHairSDF(style) {
  const skull = blend([
    ellipsoid([0, 6.1, 0.06], [0.285, 0.345, 0.35]),
    ellipsoid([0, 6.02, 0.17], [0.25, 0.27, 0.21]),
    ellipsoid([0, 6.19, -0.12], [0.245, 0.19, 0.2]),
  ], 0.12);
  const pony = blend([
    roundCone([0, 6.26, 0.34], [0, 6.16, 0.5], 0.06, 0.075),
    roundCone([0, 6.16, 0.5], [0, 5.92, 0.56], 0.075, 0.06),
    roundCone([0, 5.92, 0.56], [0, 5.66, 0.5], 0.06, 0.022),
  ], 0.04);
  const [px, py, pz] = HEAD_PIVOT;
  const K = HEAD_SCALE;
  return (wx, wy, wz) => {
    const x = px + (wx - px) / K, y = py + (wy - py) / K, z = pz + (wz - pz) / K;
    return hair(x, y, z) * K;
  };
  // 짧은 머리 — 크루컷처럼 머리선을 따라 자르되 두께 · 결 · 머리선이 다르다.
  function short(x, y, z, o) {
    const theta = Math.atan2(x, -(z - 0.03));
    const top = smoothstep(6.12, 6.36, y);
    const front = smoothstep(0.0, -0.26, z);
    const thick = 0.006 + o.top * top + o.front * front * top + (o.fringe ? 0.024 * front : 0);
    let hl = hairlineAt(theta) + o.raise * smoothstep(0.9, 0.0, Math.abs(theta)) + 0.012 * noise3(theta * 9, 0.5, 2.5);
    if (o.fringe) hl = Math.min(hl, 6.09 + 0.012 * noise3(x * 30, 1.5, 3.5) + smoothstep(0.55, 0.95, Math.abs(theta)) * 0.2);
    const edge = smoothstep(hl - 0.01, hl + 0.08, y);
    let d = skull(x, y, z) - (0.004 + thick * edge);
    d += o.grain(x, y, z, top) * edge;
    return smax(d, hl - y, 0.012);
  }
  // 늘어지는 머리(단발 · 긴 머리) — 머리를 덮는 모자 + 옆 · 뒤로 떨어지는 커튼, 얼굴 앞은 창처럼 비운다.
  function curtain(x, y, z, o) {
    const top = smoothstep(6.12, 6.36, y);
    let cap = skull(x, y, z) - (o.cap + 0.01 * top);
    if (o.part) cap += 0.012 * Math.exp(-((x / 0.008) ** 2)) * top * smoothstep(0.15, -0.2, z);
    const t = clamp01((5.98 - y) / (5.98 - o.bottom));
    const rx = o.rx + o.flare * t;
    const rz = 0.37 - o.thin * t;
    const cz = 0.06 + o.back * t;
    const theta = Math.atan2(x, z - cz);
    let r = 0;
    if (o.wave) r = o.wave * Math.sin(y * 38 + theta * 4) * smoothstep(6.0, 5.85, y);
    const ell = (Math.hypot(x / (rx + r), (z - cz) / (rz + r)) - 1) * Math.min(rx, rz);
    const bottom = o.bottom + (z - 0.06) * o.slant + 0.012 * noise3(x * 20, 0.3, z * 20);
    const fall = Math.max(ell, bottom - y, y - 6.12);
    let d = smin(cap, fall, 0.06);
    // 얼굴 창 — 앞머리 끝(o.bangs)부터 아래로 얼굴 · 목 앞을 비운다.
    const win = Math.max(Math.abs(x) - o.window, z + 0.02, y - o.bangs - 0.01 * noise3(x * 30, 2.5, 0.5));
    d = smax(d, -win, 0.015);
    // 아래쪽은 등 뒤로만 — 어깨 앞으로 넘어오지 않는다.
    const cutZ = -0.3 + 0.52 * smoothstep(5.85, 5.5, y);
    d = smax(d, cutZ - z, 0.02);
    d += 0.005 * noise3(x * 50, y * 5, z * 50) * smoothstep(6.2, 5.95, y);
    return d;
  }
  function hair(x, y, z) {
    switch (style) {
      case "sidePart":
        return short(x, y, z, {
          top: 0.034, front: 0.02, raise: -0.01, fringe: false,
          grain: (x2, y2, z2, top) => (0.003 + 0.003 * top) * noise3(x2 * 10, y2 * 30, z2 * 30)
            + 0.014 * Math.exp(-(((x2 + 0.1) / 0.009) ** 2)) * top * smoothstep(0.1, -0.2, z2),
        });
      case "slick":
        return short(x, y, z, {
          top: 0.04, front: 0.016, raise: 0.035, fringe: false,
          grain: (x2, y2, z2, top) => 0.0028 * Math.sin(x2 * 150 + 2 * noise3(x2 * 6, y2 * 6, z2 * 6)) * top + 0.002 * noise3(x2 * 20, y2 * 20, z2 * 20),
        });
      case "fringe":
        return short(x, y, z, {
          top: 0.036, front: 0.012, raise: 0, fringe: true,
          grain: (x2, y2, z2) => 0.006 * noise3(x2 * 45, y2 * 7, z2 * 45),
        });
      case "pony": {
        const d = short(x, y, z, {
          top: 0.016, front: 0.006, raise: 0.01, fringe: false,
          grain: (x2, y2, z2) => 0.0025 * Math.sin(x2 * 160 + y2 * 20),
        });
        // 얼굴 옆으로 흘러내린 잔머리 두 가닥 — 앞에서 봐도 묶은 긴 머리로 읽히게.
        const wisp = Math.min(
          ...[-1, 1].map((sx) => roundConeD(x, y, z, [sx * 0.235, 6.14, -0.13], [sx * 0.25, 5.82, -0.16], 0.022, 0.008)),
        ) + 0.003 * noise3(x * 60, y * 10, z * 60);
        return smin(smin(d, pony(x, y, z) + 0.004 * noise3(x * 40, y * 12, z * 40), 0.03), wisp, 0.02);
      }
      case "bob":
        return curtain(x, y, z, { cap: 0.036, part: false, bottom: 5.66, rx: 0.335, flare: 0.015, thin: 0.02, back: 0.0, slant: 0.18, wave: 0, window: 0.235, bangs: 6.095 });
      case "long":
        return curtain(x, y, z, { cap: 0.03, part: true, bottom: 5.1, rx: 0.33, flare: 0.03, thin: 0.24, back: 0.3, slant: 0, wave: 0, window: 0.235, bangs: 6.2 });
      case "wavy":
        return curtain(x, y, z, { cap: 0.04, part: false, bottom: 5.12, rx: 0.35, flare: 0.05, thin: 0.22, back: 0.3, slant: 0, wave: 0.016, window: 0.24, bangs: 6.17 });
      default:
        return 1;
    }
  }
}

// ── 장갑 (오른손 모델, 손잡이 좌표) ─────────────────────────────────────────
// 손잡이는 +Y 방향으로 선 원기둥(반지름 0.085)이고 원점이 그 중심이다. 손등은 +X를 보고, 손목은 +Z(뒤),
// 손가락은 손잡이 앞(−Z)을 감아 −X 쪽에서 끝난다. 엄지는 위로 넘어 −X로 감는다. 왼손은 거울상이다.
function handSDF() {
  const parts = [];
  parts.push(roundBox([0.14, -0.005, 0.11], [0.055, 0.15, 0.2], 0.045, [0, 0.1, 0])); // 손바닥
  parts.push(ellipsoid([0.1, 0.1, 0.17], [0.06, 0.07, 0.1])); // 엄지두덩
  const rf = 0.128;
  const P = (phi, y, r = rf) => [r * Math.cos(phi), y, -r * Math.sin(phi)];
  const deg = Math.PI / 180;
  const FINGERS = [
    { y: 0.105, s: 0.95, r: 0.039 },
    { y: 0.035, s: 1.0, r: 0.041 },
    { y: -0.036, s: 0.95, r: 0.039 },
    { y: -0.103, s: 0.78, r: 0.034 },
  ];
  for (const f of FINGERS) {
    const a0 = 32 * deg, a1 = a0 + 70 * deg * f.s, a2 = a1 + 46 * deg * f.s, a3 = a2 + 34 * deg * f.s;
    parts.push(roundCone([0.13, f.y, -0.06], P(a0, f.y, 0.14), f.r * 1.08, f.r * 1.05)); // 주먹 관절
    parts.push(roundCone(P(a0, f.y, 0.14), P(a1, f.y), f.r, f.r * 0.93));
    parts.push(roundCone(P(a1, f.y), P(a2, f.y), f.r * 0.92, f.r * 0.86));
    parts.push(roundCone(P(a2, f.y), P(a3, f.y), f.r * 0.85, f.r * 0.74));
  }
  parts.push(roundCone([0.12, 0.11, 0.2], [0.06, 0.168, 0.1], 0.055, 0.046)); // 엄지
  parts.push(roundCone([0.06, 0.168, 0.1], [-0.04, 0.165, 0.045], 0.044, 0.04));
  parts.push(roundCone([-0.04, 0.165, 0.045], [-0.105, 0.13, 0.0], 0.038, 0.033));
  const hand = blend(parts, 0.025);
  const armor = roundBox([0.183, 0.0, -0.045], [0.022, 0.14, 0.062], 0.018); // 손등 보호대
  const cuff = blend([
    roundCone([0.165, -0.01, 0.27], [0.17, -0.01, 0.5], 0.112, 0.122),
    roundCone([0.168, -0.01, 0.34], [0.168, -0.01, 0.4], 0.128, 0.128), // 손목 띠
  ], 0.02);
  return (x, y, z) => smin(smin(hand(x, y, z), armor(x, y, z), 0.012), cuff(x, y, z), 0.03);
}
function gloveColor(x, y, z) {
  if (x > 0.175 && z < 0.03 && z > -0.12) return lin(0x1d1e1f); // 손등 보호대(고무)
  if (z > 0.335 && z < 0.405) return lin(0x1d1e1f); // 손목 띠
  if (x < 0.1 && z > 0.0 && z < 0.3) return lin(0x55514a); // 손바닥(합성 가죽)
  return lin(0x3a3a38);
}

// ── 군화 ─────────────────────────────────────────────────────────────────
// 발 부분(발뼈, 원점 = 발목)과 목 부분(정강이뼈)을 따로 만든다 — 발목을 굽혀도 목은 정강이를 따라가고,
// 둘이 겹쳐서 이음매가 보이지 않는다. 밑창은 발 모양을 조금 부풀려 바닥 쪽만 잘라 낸 것이라 군화
// 윤곽을 그대로 따른다(처음엔 둥근 상자 밑창이 발보다 커서 판자를 신은 것처럼 보였다).
function bootFootSDF() {
  // 군화 길이 30cm(1.1단위), 너비 11cm(0.4), 굽 높이 3cm. 발목(원점)이 뒤꿈치 쪽 1/4 지점에 온다.
  // 발등은 발목 앞에서 앞코로 낮아지는 원뿔, 앞코는 납작한 타원체 — 둥근 공을 붙였더니 슬리퍼 같았다.
  const body = blend([
    ellipsoid([0, -0.19, 0.1], [0.145, 0.15, 0.16]), // 뒤꿈치
    roundCone([0, -0.12, -0.05], [0, -0.2, -0.42], 0.155, 0.11), // 발등
    ellipsoid([0, -0.225, -0.5], [0.15, 0.095, 0.17]), // 앞코
    ellipsoid([0, -0.235, -0.25], [0.155, 0.08, 0.32]), // 발바닥 폭
    roundCone([0, -0.14, 0.02], [0, 0.12, 0.02], 0.162, 0.152), // 발목
  ], 0.07);
  return (x, y, z) => {
    let upper = smax(body(x, y, z), -0.27 - y, 0.01);
    // 밑창 — 발 윤곽을 0.02 부풀려 바닥 0.06만 남긴다. 굽(뒤꿈치 쪽)은 조금 더 두껍다.
    let sole = body(x, y, z) - 0.02;
    sole = smax(sole, y - (-0.27 + 0.02 * smoothstep(-0.05, 0.1, z)), 0.008);
    const d = smin(upper, sole, 0.006);
    return smax(d, -0.33 - y + 0.02 * smoothstep(-0.55, -0.7, z), 0.004); // 앞코가 살짝 들린다
  };
}
function bootFootColor(x, y, z) {
  if (y < -0.265) return lin(0x1b1a19); // 고무 밑창
  if (z < -0.04 && z > -0.36 && y > -0.17 && Math.abs(x) < 0.055) return (((z * 14) % 1) + 1) % 1 < 0.3 ? lin(0x1a1917) : lin(0x3e3125); // 끈
  return lin(0x5a4430); // 가죽
}
function bootShaftSDF() {
  return blend([
    roundCone([0, 0.32, 0.03], [0, 0.88, 0.0], 0.163, 0.157),
    roundCone([0, 0.86, 0.0], [0, 0.94, 0.0], 0.172, 0.172), // 위쪽 패드
  ], 0.03);
}
function bootShaftColor(x, y, z) {
  if (y > 0.86) return lin(0x2b2420);
  if (z < -0.12 && Math.abs(x) < 0.055) return ((y * 14) % 1) < 0.3 ? lin(0x1a1917) : lin(0x3e3125); // 끈
  return lin(0x5a4430);
}

// ── 판 조끼 (가슴뼈에 붙는다) ────────────────────────────────────────────────
function vestSDF() {
  const curved = (f, k) => (x, y, z) => f(x, y, z - k * x * x);
  const front = curved(roundBox([0, 4.7, -0.48], [0.4, 0.41, 0.055], 0.04), 0.3);
  const back = curved(roundBox([0, 4.74, 0.44], [0.4, 0.43, 0.05], 0.04), -0.28);
  const cumShell = ellipsoid([0, 4.43, 0.02], [0.66, 0.3, 0.47]);
  // 허리띠처럼 몸을 두르는 띠 — 타원체를 세로로 눌러 기둥 껍데기로 쓴다.
  const cummer = (x, y, z) => smax(Math.abs(cumShell(x, y * 0.1 + 4.43 * 0.9, z)) - 0.04, Math.abs(y - 4.43) - 0.16, 0.02);
  const parts = [];
  for (const s of [-1, 1]) {
    // 어깨끈 — 앞판 위에서 승모근을 넘어 등판으로.
    const pts = [[s * 0.3, 5.06, -0.47], [s * 0.3, 5.4, -0.2], [s * 0.3, 5.52, 0.04], [s * 0.3, 5.42, 0.26], [s * 0.3, 5.12, 0.42]];
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1];
      const dv = sub(b, a);
      parts.push(roundBox(lerp3(a, b, 0.5), [0.085, 0.028, len(dv) / 2 + 0.02], 0.02, [Math.atan2(-dv[1], dv[2]), 0, 0]));
    }
  }
  const straps = blend(parts, 0.02);
  const pouches = [];
  for (const px of [-0.25, 0, 0.25]) {
    pouches.push(curved(roundBox([px, 4.46, -0.585], [0.1, 0.14, 0.06], 0.03), 0.3)); // 탄창 주머니
    pouches.push(curved(roundBox([px, 4.63, -0.58], [0.078, 0.05, 0.042], 0.02), 0.3)); // 탄창 머리
  }
  pouches.push(curved(roundBox([-0.2, 4.92, -0.555], [0.13, 0.1, 0.04], 0.03), 0.3)); // 가슴 주머니
  pouches.push(roundBox([-0.2, 4.78, 0.52], [0.11, 0.17, 0.07], 0.035)); // 무전기 주머니(등)
  pouches.push(roundBox([0, 5.14, 0.49], [0.08, 0.03, 0.03], 0.02)); // 끌기 손잡이
  return (x, y, z) => {
    let d = Math.min(front(x, y, z), back(x, y, z));
    d = smin(d, cummer(x, y, z), 0.04);
    d = smin(d, straps(x, y, z), 0.03);
    for (const p of pouches) d = smin(d, p(x, y, z), 0.012);
    if (y < 4.62 && y > 4.24) d -= 0.006 * smoothstep(0.25, 0.45, Math.abs(Math.sin((y - 4.24) * 34))); // 몰리 띠
    return d;
  };
}
function vestColor(x, y, z) {
  if (y > 4.585 && y < 4.69 && z < -0.5) return [0.08, 0.085, 0.09]; // 탄창 머리
  if (Math.abs(y - 4.43) < 0.16 && Math.abs(x) > 0.42) return Math.abs(Math.sin((y - 4.24) * 34)) > 0.6 ? [0.5, 0.5, 0.5] : WHITE;
  return WHITE;
}

// 허리띠(골반뼈) — 바지 허리 위를 두르는 띠 + 버클 + 오른쪽 엉덩이 주머니.
function beltSDF() {
  const ring = ellipsoid([0, 3.87, 0.005], [0.59, 1.6, 0.43]);
  const buckle = roundBox([0, 3.87, -0.44], [0.085, 0.06, 0.022], 0.012);
  const pouch = roundBox([0.5, 3.72, 0.17], [0.07, 0.13, 0.1], 0.03);
  return (x, y, z) => {
    let d = smax(Math.abs(ring(x, y * 0.1 + 3.87 * 0.9, z)) - 0.022, Math.abs(y - 3.875) - 0.07, 0.01);
    d = smin(d, buckle(x, y, z), 0.008);
    return smin(d, pouch(x, y, z), 0.02);
  };
}
function beltColor(x, y, z) {
  if (z < -0.42 && Math.abs(x) < 0.09) return lin(0x77797a); // 버클(쇠)
  return lin(0x2a2925);
}

// 무릎 보호대(정강이뼈) — 무릎 앞을 감싸는 납작한 판(가장자리가 다리를 따라 뒤로 휜다) + 가로 홈.
// 처음엔 타원 껍데기를 잘라 썼더니 무릎에 검은 얼룩이 묻은 것처럼 보였다.
function kneePadSDF() {
  const x0 = LEG_X;
  const pad = roundBox([x0, 1.9, -0.312], [0.135, 0.16, 0.034], 0.03);
  return (x, y, z) => {
    const dx = x - x0;
    // 판을 다리 둘레로 휜다 — 옆으로 갈수록 뒤로, 위아래로 갈수록 조금 뒤로.
    let d = pad(x, y, z - 2.3 * dx * dx - 0.9 * (y - 1.9) * (y - 1.9));
    if (Math.abs(y - 1.9) < 0.012) d += 0.006; // 가로 홈
    return d;
  };
}

// ── 만들기 ─────────────────────────────────────────────────────────────────
// 부품마다: 곱게 뜨기 → 세 벌로 차례로 간소화(가까이 → 중간 → 멀리) → 겉면에 다시 붙이고 법선 → 색·가중치.
// targets는 벌마다 남길 삼각형 수. offset은 뼈 기준으로 옮길 양(리그 좌표 → 뼈 좌표).
function makePart(sdf, bounds, cell, targets, opt = {}) {
  const raw = meshSDF(sdf, bounds, cell);
  const lods = [];
  let src = raw;
  for (const target of targets) {
    const dec = decimate(src, target);
    const m = refineMesh(sdf, dec, cell);
    const out = { positions: m.positions, normals: m.normals, indices: m.indices };
    if (opt.color) {
      const n = m.positions.length / 3;
      const col = new Float32Array(n * 3);
      for (let v = 0; v < n; v++) {
        const c = opt.color(m.positions[v * 3], m.positions[v * 3 + 1], m.positions[v * 3 + 2]);
        col[v * 3] = c[0]; col[v * 3 + 1] = c[1]; col[v * 3 + 2] = c[2];
      }
      out.colors = col;
    }
    if (opt.anat) Object.assign(out, skinAttributes(opt.anat, m.positions));
    src = { positions: m.positions.slice(), indices: m.indices.slice() };
    if (opt.offset) {
      const [ox, oy, oz] = opt.offset;
      for (let i = 0; i < out.positions.length; i += 3) { out.positions[i] += ox; out.positions[i + 1] += oy; out.positions[i + 2] += oz; }
    }
    lods.push(out);
  }
  return lods;
}

// 세 벌의 삼각형 예산 — 한 명에 가까이 ≈ 4.9만 / 중간 ≈ 1.5만 / 멀리 ≈ 0.5만.
const BUDGET = {
  shirt: [9000, 3000, 900],
  pants: [7000, 2400, 700],
  head: [9000, 2500, 700],
  hair: [3500, 1000, 300],
  hairLong: [4800, 1400, 400],
  hand: [3000, 800, 220],
  bootFoot: [1800, 600, 180],
  bootShaft: [800, 300, 100],
  vest: [6500, 2000, 600],
  belt: [1400, 450, 140],
  kneePad: [600, 200, 70],
};

// 모든 부품을 만든다. 돌려주는 것: { 부품이름: [가까이, 중간, 멀리] }, 각 벌은 typed array 묶음.
// onPart(name)가 있으면 부품 하나를 끝낼 때마다 부른다(진행 표시·시간 재기용).
export function buildHumanParts(arms, onPart) {
  const anat = buildAnatomy(arms);
  const out = {};
  const done = (name) => onPart && onPart(name);
  let minx = -1.0, maxx = 1.0, minz = -0.7, maxz = 0.7;
  for (const a of [arms.L, arms.R]) {
    for (const p of [a.S, a.E, a.W]) {
      minx = Math.min(minx, p[0] - 0.3); maxx = Math.max(maxx, p[0] + 0.3);
      minz = Math.min(minz, p[2] - 0.3); maxz = Math.max(maxz, p[2] + 0.3);
    }
  }
  const hp = BONE_POS.head, cp = BONE_POS.chest, hb = BONE_POS.hips;
  out.shirt = makePart(shirtSDF(anat), [minx, HEM_Y - 0.1, minz, maxx, 5.6, maxz], 0.034, BUDGET.shirt, { anat });
  done("shirt");
  out.pants = makePart(pantsSDF(anat), [-0.95, PANTS_BOTTOM_Y - 0.08, -0.62, 0.95, WAIST_Y + 0.08, 0.62], 0.036, BUDGET.pants, { anat });
  done("pants");
  const hb0 = scaleHead([-0.36, 5.2, -0.48]), hb1 = scaleHead([0.36, 6.5, 0.45]);
  out.head = makePart(headSDF(), [hb0[0], 5.2, hb0[2], hb1[0], hb1[1], hb1[2]], 0.0125 * HEAD_SCALE, BUDGET.head, {
    color: skinColor(), offset: [-hp[0], -hp[1], -hp[2]],
  });
  done("head");
  const hr0 = scaleHead([-0.36, 5.72, -0.42]), hr1 = scaleHead([0.36, 6.5, 0.46]);
  out.hair = makePart(hairSDF(), [...hr0, ...hr1], 0.013 * HEAD_SCALE, BUDGET.hair, { offset: [-hp[0], -hp[1], -hp[2]] });
  done("hair");
  // 꾸미기 얼굴의 머리 모양 — 짧은 머리는 크루컷과 같은 범위, 늘어지는 머리는 등 위까지.
  const HAIR_BOUNDS = {
    sidePart: [[-0.36, 5.72, -0.42], [0.36, 6.5, 0.46]],
    slick: [[-0.36, 5.72, -0.42], [0.36, 6.52, 0.46]],
    fringe: [[-0.37, 5.72, -0.44], [0.37, 6.52, 0.46]],
    pony: [[-0.36, 5.6, -0.42], [0.36, 6.5, 0.68]],
    bob: [[-0.42, 5.58, -0.42], [0.42, 6.52, 0.5]],
    long: [[-0.42, 5.02, -0.42], [0.42, 6.52, 0.74]],
    wavy: [[-0.46, 5.04, -0.44], [0.46, 6.54, 0.78]],
  };
  for (const style of HAIR_STYLES) {
    const [b0, b1] = HAIR_BOUNDS[style].map(scaleHead);
    const long = style === "long" || style === "wavy" || style === "bob";
    out[`hair_${style}`] = makePart(styledHairSDF(style), [...b0, ...b1], (long ? 0.016 : 0.013) * HEAD_SCALE, long ? BUDGET.hairLong : BUDGET.hair, {
      offset: [-hp[0], -hp[1], -hp[2]],
    });
    done(`hair_${style}`);
  }
  // 손은 손뼈(손목) 기준으로 옮긴다. 왼손은 humanModel.js가 거울상으로 만든다.
  out.hand = makePart(handSDF(), [-0.2, -0.24, -0.22, 0.34, 0.27, 0.56], 0.0105, BUDGET.hand, {
    color: gloveColor, offset: [-HAND_WRIST[0], -HAND_WRIST[1], -HAND_WRIST[2]],
  });
  done("hand");
  out.bootFoot = makePart(bootFootSDF(), [-0.25, -0.35, -0.85, 0.25, 0.32, 0.36], 0.016, BUDGET.bootFoot, { color: bootFootColor });
  done("bootFoot");
  // 군화 목은 정강이뼈(무릎) 기준. 리그 y로 만들었으니 무릎 높이만큼 내린다.
  out.bootShaft = makePart(bootShaftSDF(), [-0.24, 0.12, -0.26, 0.24, 1.0, 0.24], 0.018, BUDGET.bootShaft, {
    color: bootShaftColor, offset: [0, -KNEE_Y, 0],
  });
  done("bootShaft");
  out.vest = makePart(vestSDF(), [-0.82, 4.08, -0.72, 0.82, 5.62, 0.68], 0.02, BUDGET.vest, { color: vestColor, offset: [-cp[0], -cp[1], -cp[2]] });
  done("vest");
  out.belt = makePart(beltSDF(), [-0.68, 3.55, -0.52, 0.68, 4.0, 0.55], 0.017, BUDGET.belt, { color: beltColor, offset: [-hb[0], -hb[1], -hb[2]] });
  done("belt");
  out.kneePad = makePart(kneePadSDF(), [LEG_X - 0.3, 1.6, -0.42, LEG_X + 0.3, 2.2, 0.3], 0.014, BUDGET.kneePad, { offset: [-LEG_X, -KNEE_Y, 0] });
  done("kneePad");
  return out;
}
