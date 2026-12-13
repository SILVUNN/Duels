// 3인칭 사람의 재질 — 천·가죽·피부·머리카락·쇠의 "결"을 셰이더에서 만든다.
//
// 텍스처 이미지를 쓰지 않는다: 모델이 SDF로 깎은 메시라 UV가 없어서다. 대신 꼭짓점의 **바인드 자세
// 좌표**(뼈가 움직이기 전 위치)를 셰이더로 넘겨, 그 좌표로 무늬를 계산한다 — 그래서 팔을 굽혀도
// 천의 무늬가 옷에 붙어 함께 움직인다. 무늬는 높이값으로 만들어 법선을 살짝 흔드는(범프) 데 쓰고,
// 멀어져서 무늬가 픽셀보다 잘아지면 스스로 꺼진다(반짝이는 계단 현상 방지).
//
//   shirt · pants — 립스톱 격자 + 실 결, 팀 색 안에서 얼룩 세 톤(위장 무늬), 솔기 · 박음질과 큰 주름 결
//   webbing  — 코듀라 결 + 몰리 띠 가로줄
//   skin     — 모공 + 살짝 얼룩진 피부색, 그리고 얼굴(입술 · 눈썹 · 속눈썹 · 볼 · 수염 자국)을 픽셀마다 그린다(FACE_PAINT)
//   hair     — 위로 쓸어 올린 머리 결
//   leather  — 가죽 결(군화·장갑)
//
// 재질은 팀 색마다 한 벌만 만들어 같은 색의 캐릭터끼리 나눠 쓴다(셰이더 프로그램은 종류별로 하나).

import * as THREE from "three";
import { irisTexture } from "./humanModel.js";
import { paintReaperBlade } from "./skinArt.js";

// 사신의 낫의 날 그림 — 사람마다 새로 그리지 않게 한 벌만 둔다.
let reaperMaps = null;
function reaperBladeMaps() {
  if (reaperMaps) return reaperMaps;
  const [base, glow] = [0, 1].map(() => {
    const c = document.createElement("canvas");
    c.width = c.height = 512;
    return c;
  });
  paintReaperBlade(base.getContext("2d"), glow.getContext("2d"), 512);
  const texture = (c) => {
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  reaperMaps = { base: texture(base), glow: texture(glow) };
  return reaperMaps;
}

const NOISE = /* glsl */ `
float hd_hash(vec3 p) {
  p = fract(p * 0.3183099 + 0.1);
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}
float hd_noise(vec3 x) {
  vec3 i = floor(x);
  vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(hd_hash(i), hd_hash(i + vec3(1, 0, 0)), f.x), mix(hd_hash(i + vec3(0, 1, 0)), hd_hash(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(hd_hash(i + vec3(0, 0, 1)), hd_hash(i + vec3(1, 0, 1)), f.x), mix(hd_hash(i + vec3(0, 1, 1)), hd_hash(i + vec3(1, 1, 1)), f.x), f.y),
    f.z);
}
vec3 hd_tri(vec3 n) {
  vec3 w = pow(abs(n), vec3(4.0));
  return w / (w.x + w.y + w.z + 1e-5);
}
vec3 hd_perturb(vec3 surf_pos, vec3 surf_norm, vec2 dHdxy, float faceDir) {
  vec3 vSigmaX = normalize(dFdx(surf_pos));
  vec3 vSigmaY = normalize(dFdy(surf_pos));
  vec3 R1 = cross(vSigmaY, surf_norm);
  vec3 R2 = cross(surf_norm, vSigmaX);
  float fDet = dot(vSigmaX, R1) * faceDir;
  vec3 vGrad = sign(fDet) * (dHdxy.x * R1 + dHdxy.y * R2);
  return normalize(abs(fDet) * surf_norm - vGrad);
}
`;

// ── 얼굴 그리기(기본 얼굴과 꾸미기 얼굴이 같이 쓴다 — outfitLooks.js의 COMMON이 이걸 넣는다) ─────────────────────────
// 좌표 o는 키우기 전 실제 치수의 얼굴 좌표(humanShapes.js의 headSDF와 같은 틀 — 눈 (±0.115, 6.0, −0.272), 입 y 5.768,
// 눈썹 y 6.06, 턱끝 y 5.63). 입술 모양은 headSDF의 입술(큐피드의 활 윗입술 + 도톰한 아랫입술)을 앞에서 본 모양 그대로다.
// 예전 기본 얼굴은 이것들을 꼭짓점 색으로 칠해 입술 · 눈썹이 뭉개져 보였다(사용자 요청 — "얼굴을 훨씬 예쁘고, 잘생기게").
// 눈 틈(눈꺼풀 가장자리)은 headSDF의 eyeSlit과 같은 원 두 개(반지름 0.0802, 가운데에서 0.0602) — SLIT_W 0.053 · SLIT_H 0.02.
const FACE_PAINT = /* glsl */ `
vec3 of_face(vec3 p) { vec3 P = p + vec3(0.0, 5.4, 0.05); return vec3(0.0, 5.58, -0.04) + (P - vec3(0.0, 5.58, -0.04)) / 1.26; }
float of_seg(vec2 p, vec2 a, vec2 b) { vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0); return length(pa - ba * h); }
float of_ell(vec2 p, vec2 c, vec2 r) { return (length((p - c) / r) - 1.0) * min(r.x, r.y); }
// 입술 모양까지의 거리(안쪽 음수) — width는 반폭(기본 0.062 → 입술 반폭 약 0.059), full은 위아래 두께 배율.
float of_lipShape(vec3 o, float full, float width) {
  vec2 p = vec2(o.x * 0.062 / width, 5.768 + (o.y - 5.768) / full);
  float up = min(min(of_ell(p, vec2(-0.019, 5.788), vec2(0.04, 0.0135)), of_ell(p, vec2(0.019, 5.788), vec2(0.04, 0.0135))),
                 of_ell(p, vec2(0.0, 5.782), vec2(0.016, 0.01)));
  return min(up, of_ell(p, vec2(0.0, 5.75), vec2(0.047, 0.0185)));
}
float of_lips(vec3 o, float full, float width) {
  return (1.0 - smoothstep(-0.0025, 0.0025, of_lipShape(o, full, width))) * smoothstep(-0.29, -0.325, o.z);
}
float of_mouthLine(vec3 o, float width) { return smoothstep(0.0032, 0.0, abs(o.y - 5.768 + o.x * o.x * 0.25)) * smoothstep(width * 0.9, width * 0.7, abs(o.x)) * smoothstep(-0.3, -0.33, o.z); }
// 애교살의 밝은 띠 — 아래 눈꺼풀 바로 밑
float of_aegyo(vec3 o) { return exp(-pow((abs(o.x) - 0.112) / 0.042, 2.0) - pow((o.y - 5.965) / 0.008, 2.0)) * smoothstep(-0.24, -0.29, o.z); }
// 아래 속눈썹 — 눈 틈의 아래쪽 호, 바깥쪽만 옅게
float of_lowerLash(vec3 o, float thick) {
  float s = o.x >= 0.0 ? 1.0 : -1.0;
  float u = (o.x - s * 0.115) * s;
  float v = o.y - 5.997 - u * 0.08;
  float d = length(vec2(u, v - 0.0602)) - 0.0802;
  return smoothstep(thick, thick * 0.3, abs(d)) * step(v, 0.002) * smoothstep(-0.01, 0.03, u) * smoothstep(0.059, 0.05, abs(u)) * smoothstep(-0.27, -0.31, o.z);
}
float of_brows(vec3 o, float thick, float arch, float lift) {
  float ax = abs(o.x);
  float u = clamp((ax - 0.045) / 0.135, 0.0, 1.0);
  float by = 6.064 + lift + arch * u - (arch + 0.004) * u * u;
  float bw = thick * (1.0 - 0.45 * u);
  // 눈썹 결 — 털이 바깥 위로 누운 듯한 가는 줄무늬가 가장자리를 들쭉날쭉하게 한다.
  float hair = 0.88 + 0.12 * sin(ax * 900.0 + o.y * 300.0);
  float m = smoothstep(bw, bw * 0.35, abs(o.y - by)) * smoothstep(0.035, 0.052, ax) * smoothstep(0.19, 0.168, ax) * hair;
  return clamp(m * 1.35, 0.0, 1.0) * smoothstep(-0.27, -0.3, o.z);
}
// 아이라인 — 윗눈꺼풀 가장자리(눈 틈의 위쪽 호)와 바깥 눈꼬리의 날개(wing)
float of_lash(vec3 o, float thick, float wing) {
  float s = o.x >= 0.0 ? 1.0 : -1.0;
  float u = (o.x - s * 0.115) * s;
  float v = o.y - 5.997 - u * 0.08;
  float d = length(vec2(u, v + 0.0602)) - 0.0802;
  float line = smoothstep(thick, thick * 0.3, abs(d)) * step(-0.002, v) * smoothstep(0.059, 0.05, abs(u));
  if (wing > 0.0) line = max(line, smoothstep(thick * 0.8, thick * 0.2, of_seg(vec2(u, v), vec2(0.047, 0.004), vec2(0.047 + wing, 0.004 + wing * 0.55))));
  return line * smoothstep(-0.27, -0.31, o.z);
}
float of_shadow(vec3 o) { return exp(-pow((abs(o.x) - 0.115) / 0.06, 2.0) - pow((o.y - 6.025) / 0.024, 2.0)) * smoothstep(-0.25, -0.3, o.z); }
float of_blush(vec3 o) { return exp(-pow((abs(o.x) - 0.135) / 0.06, 2.0) - pow((o.y - 5.895) / 0.05, 2.0)) * smoothstep(-0.1, -0.25, o.z); }
// 수염 자국(면도한 턱의 푸르스름한 그늘)
float of_stubble(vec3 o) {
  float b = smoothstep(5.85, 5.78, o.y) * smoothstep(-0.05, -0.19, o.z) * smoothstep(5.5, 5.6, o.y) * smoothstep(0.24, 0.17, abs(o.x))
    + exp(-pow((o.y - 5.812) / 0.018, 2.0)) * smoothstep(0.07, 0.0, abs(o.x)) * smoothstep(-0.25, -0.31, o.z);
  return clamp(b, 0.0, 1.0) * (1.0 - of_lips(o, 1.0, 0.062));
}
`;

const HAIR_SHADE = /* glsl */ `
// 머리카락 결(사용자 요청 — "얼굴을 훨씬 예쁘고, 잘생기게") — 가는 올(fine) 위에 굵은 다발(clump)이 뭉쳐 보이게 하고, 머리 위쪽
// 둘레에 빛띠(band)를 둘러 윤기를 낸다. 예전엔 가는 잡음 한 겹뿐이라 머리가 펠트 모자처럼 한 덩어리로 보였다.
float hd_hairClump(vec3 p) { return hd_noise(vec3(p.x * 34.0, p.y * 9.0 + p.z * 6.0, p.z * 34.0)); }
float hd_hairHeight(vec3 p) {
  vec3 q = vec3(p.x * 240.0, p.y * 60.0 + p.z * 40.0, p.z * 240.0);
  return hd_noise(q) + hd_noise(q * 2.3) * 0.5 + hd_hairClump(p) * 1.8;
}
vec3 hd_hairTint(vec3 p, vec3 n) {
  float v = hd_noise(vec3(p.x * 200.0, p.y * 50.0, p.z * 200.0));
  float c = hd_hairClump(p);
  float band = smoothstep(0.2, 0.55, n.y) * smoothstep(0.97, 0.72, n.y);
  return vec3(0.62 + v * 0.38 + c * 0.32) * (1.0 + band * 0.4);
}
`;

const CLOTH_SEAMS = /* glsl */ `
// 옷의 솔기와 박음질(사용자 요청 — "옷도 마찬가지로" 예쁘게). 좌표는 바인드 자세의 몸 좌표(발바닥 y=0, 정면 −z).
// 돌려주는 값: x = 솔기(어둡게 · 살짝 패게), y = 박음질 점선(밝게). 멀어지면 셰이더의 결처럼 픽셀보다 잘아져 자연히 흐려진다.
float hd_band(float d, float w) { return 1.0 - smoothstep(w * 0.4, w, abs(d)); }
float hd_dash(vec3 p) { return step(0.5, fract((p.x + p.y + p.z) * 34.0)); }
// 위옷 — 앞판 · 뒷판이 만나는 옆 · 어깨 솔기(법선이 옆을 보는 선), 소매가 붙는 진동 둘레(팔 가중치 0.5), 목둘레 단.
vec2 hd_shirtSeams(vec3 p, vec3 n, float arm) {
  float body = 1.0 - smoothstep(0.35, 0.65, arm);
  float sideness = smoothstep(0.55, 0.8, abs(n.x) + max(n.y, 0.0));
  float side = hd_band(n.z, 0.07) * sideness * body * step(p.y, 5.3);
  float armhole = hd_band(arm - 0.5, 0.16) * step(4.5, p.y);
  float neck = hd_band(p.y - 5.31, 0.012);
  float seam = max(max(side, armhole), neck);
  float stitch = (hd_band(n.z - 0.12, 0.035) * sideness * body * step(p.y, 5.3) + hd_band(p.y - 5.285, 0.006)) * hd_dash(p);
  return vec2(seam, min(stitch, 1.0) * (1.0 - seam));
}
// 바지 — 바깥 솔기 · 안쪽 솔기(다리 둘레 각 0 · π), 허리 단, 밑단.
vec2 hd_pantsSeams(vec3 p, vec3 n) {
  float s = p.x >= 0.0 ? 1.0 : -1.0;
  float a = atan(p.z, (p.x - s * 0.34) * s);
  float leg = smoothstep(3.3, 3.1, p.y);
  float outer = hd_band(a, 0.09) * leg;
  float inner = hd_band(abs(a) - 3.14159, 0.12) * smoothstep(3.0, 2.85, p.y);
  float waist = hd_band(p.y - 3.83, 0.01);
  float hem = hd_band(p.y - 0.9, 0.012);
  float seam = max(max(outer, inner), max(waist, hem));
  float stitch = (hd_band(a - 0.14, 0.04) * leg + hd_band(p.y - 3.94, 0.006) + hd_band(p.y - 3.85, 0.006) + hd_band(p.y - 0.93, 0.006)) * hd_dash(p);
  return vec2(seam, min(stitch, 1.0) * (1.0 - seam));
}
`;

// 꼭짓점의 팔 뼈(위팔 · 아래팔 · 손, 4~9번) 가중치 합 — 1이면 소매, 0이면 몸통(위옷의 진동 솔기 자리). outfitLooks.js와 같은 셈.
const ARM_WEIGHT_GLSL = /* glsl */ `
vHdArm = 0.0;
#ifdef USE_SKINNING
for (int i = 0; i < 4; i++) {
  float bi = skinIndex[i];
  if (bi > 3.5 && bi < 9.5) vHdArm += skinWeight[i];
}
#endif
`;

// 종류별 높이(h)·색 배율(tint)·결의 빈도(FREQ — 꺼지는 거리를 정한다)·범프 세기.
const KINDS = {
  // 위옷 · 바지 — 천 결 위에 솔기 · 박음질(CLOTH_SEAMS)과, 오금 · 허리에 잡히는 큰 주름 결.
  shirt: {
    freq: 60.0,
    strength: 0.9,
    arm: true,
    glsl: /* glsl */ `
${CLOTH_SEAMS}
float hd_weave(vec2 q) {
  vec2 g = abs(fract(q * 55.0) - 0.5);
  float grid = smoothstep(0.4, 0.5, max(g.x, g.y));
  float thread = sin(q.x * 620.0 + sin(q.y * 31.0)) * sin(q.y * 620.0) * 0.22;
  return grid * 0.8 + thread;
}
float hd_height(vec3 p, vec3 n) {
  vec3 w = hd_tri(n);
  vec2 sm = hd_shirtSeams(p, n, vHdArm);
  return hd_weave(p.yz) * w.x + hd_weave(p.xz) * w.y + hd_weave(p.xy) * w.z + hd_noise(p * 9.0) * 1.5 + hd_noise(p * vec3(5.0, 13.0, 5.0)) * 1.2 - sm.x * 3.0;
}
vec3 hd_tint(vec3 p, vec3 n) {
  float a = hd_noise(p * vec3(2.1, 1.3, 2.1) + 3.1);
  float b = hd_noise(p * vec3(3.7, 2.4, 3.7) + 17.0);
  float camo = -0.2 * smoothstep(0.56, 0.6, a) + 0.12 * smoothstep(0.62, 0.66, b);
  float grain = (hd_noise(p * 80.0) - 0.5) * 0.06;
  vec2 sm = hd_shirtSeams(p, n, vHdArm);
  return vec3(1.0 + camo + grain) * (1.0 - sm.x * 0.3) + sm.y * 0.07;
}`,
  },
  pants: {
    freq: 60.0,
    strength: 0.9,
    glsl: /* glsl */ `
${CLOTH_SEAMS}
float hd_weave(vec2 q) {
  vec2 g = abs(fract(q * 55.0) - 0.5);
  float grid = smoothstep(0.4, 0.5, max(g.x, g.y));
  float thread = sin(q.x * 620.0 + sin(q.y * 31.0)) * sin(q.y * 620.0) * 0.22;
  return grid * 0.8 + thread;
}
float hd_height(vec3 p, vec3 n) {
  vec3 w = hd_tri(n);
  vec2 sm = hd_pantsSeams(p, n);
  return hd_weave(p.yz) * w.x + hd_weave(p.xz) * w.y + hd_weave(p.xy) * w.z + hd_noise(p * 9.0) * 1.5 + hd_noise(p * vec3(5.0, 13.0, 5.0)) * 1.2 - sm.x * 3.0;
}
vec3 hd_tint(vec3 p, vec3 n) {
  float a = hd_noise(p * vec3(2.1, 1.3, 2.1) + 3.1);
  float b = hd_noise(p * vec3(3.7, 2.4, 3.7) + 17.0);
  float camo = -0.2 * smoothstep(0.56, 0.6, a) + 0.12 * smoothstep(0.62, 0.66, b);
  float grain = (hd_noise(p * 80.0) - 0.5) * 0.06;
  vec2 sm = hd_pantsSeams(p, n);
  return vec3(1.0 + camo + grain) * (1.0 - sm.x * 0.3) + sm.y * 0.07;
}`,
  },
  webbing: {
    freq: 70.0,
    strength: 0.8,
    glsl: /* glsl */ `
float hd_height(vec3 p, vec3 n) {
  vec3 w = hd_tri(n);
  float cord = hd_noise(p * 260.0) * 0.5 + sin((p.x + p.z) * 700.0) * 0.12;
  float molle = smoothstep(0.3, 0.42, abs(fract(p.y * 11.0) - 0.5)) * (1.0 - w.y);
  return cord + molle * 1.2;
}
vec3 hd_tint(vec3 p, vec3 n) {
  float wear = hd_noise(p * 6.0);
  return vec3(0.93 + wear * 0.14);
}`,
  },
  // 기본 얼굴 — 피부 결 위에 단정한 남성의 얼굴을 그린다(꾸미기 얼굴을 안 쓴 모든 사람). 피부색은 사람마다 다른 재질 색이고,
  // 여기서는 그 위에 곱하는 배율만 정한다(입술은 붉게, 눈썹 · 속눈썹은 짙게, 턱은 옅은 수염 자국).
  skin: {
    freq: 160.0,
    strength: 0.3,
    glsl: /* glsl */ `
${FACE_PAINT}
float hd_height(vec3 p, vec3 n) {
  return hd_noise(p * 420.0) * 0.6 + hd_noise(p * 90.0) * 0.4;
}
vec3 hd_tint(vec3 p, vec3 n) {
  float m = hd_noise(p * 24.0) - 0.5;
  vec3 c = vec3(1.0 + m * 0.05, 1.0 + m * 0.02, 1.0 - m * 0.01);
  vec3 o = of_face(p);
  c *= 1.0 - of_shadow(o) * 0.1;
  c = mix(c, c * vec3(0.84, 0.82, 0.88), of_stubble(o) * 0.22);
  c = mix(c, c * vec3(1.05, 0.9, 0.86), of_blush(o) * 0.3);
  float lip = of_lips(o, 1.0, 0.06);
  c = mix(c, c * vec3(0.88, 0.64, 0.62), lip * 0.7);
  c = mix(c, c * 0.5, of_mouthLine(o, 0.06));
  c = mix(c, vec3(0.085, 0.062, 0.05), of_brows(o, 0.016, 0.012, 0.0) * 0.92);
  c = mix(c, vec3(0.05, 0.035, 0.03), of_lash(o, 0.0048, 0.0));
  return c;
}`,
  },
  hair: {
    freq: 120.0,
    strength: 2.4,
    glsl: /* glsl */ `
${HAIR_SHADE}
// 결은 위·뒤로 쓸린 방향 — 그 방향으로 늘린 잡음이 머리카락 다발처럼 보인다.
float hd_height(vec3 p, vec3 n) { return hd_hairHeight(p); }
vec3 hd_tint(vec3 p, vec3 n) { return hd_hairTint(p, n); }`,
  },
  leather: {
    freq: 110.0,
    strength: 0.5,
    glsl: /* glsl */ `
float hd_height(vec3 p, vec3 n) {
  return hd_noise(p * 180.0) * 0.7 + hd_noise(p * 45.0) * 0.5;
}
vec3 hd_tint(vec3 p, vec3 n) {
  float scuff = hd_noise(p * 14.0);
  return vec3(0.88 + scuff * 0.22);
}`,
  },
};

function withDetail(mat, kind) {
  const k = KINDS[kind];
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vHdPos;\nvarying vec3 vHdNrm;\nvarying float vHdArm;")
      .replace("#include <begin_vertex>", `#include <begin_vertex>\nvHdPos = position;\nvHdNrm = normal;\n${k.arm ? ARM_WEIGHT_GLSL : "vHdArm = 0.0;"}`);
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", `#include <common>\nvarying vec3 vHdPos;\nvarying vec3 vHdNrm;\nvarying float vHdArm;\n${NOISE}\n${k.glsl}`)
      .replace("#include <color_fragment>", "#include <color_fragment>\ndiffuseColor.rgb *= hd_tint(vHdPos, normalize(vHdNrm));")
      .replace(
        "#include <normal_fragment_maps>",
        `#include <normal_fragment_maps>
{
  float hdH = hd_height(vHdPos, normalize(vHdNrm));
  float hdFade = 1.0 - smoothstep(0.35, 1.0, length(fwidth(vHdPos)) * ${k.freq.toFixed(1)});
  vec2 hdD = vec2(dFdx(hdH), dFdy(hdH)) * ${(k.strength * 0.004).toFixed(5)} * hdFade;
  normal = hd_perturb(-vViewPosition, normal, hdD, faceDirection);
}`,
      );
  };
  mat.customProgramCacheKey = () => `human-${kind}`;
  return mat;
}

// 캐릭터 주변 반사광 — 위는 밝은 하늘, 아래는 어두운 흙. 쇠·눈·피부의 윤기를 살린다. 장면 조명과
// 따로 노는 빛이라 세기는 낮게 둔다(그대로 두면 캐릭터만 떠 보인다).
let _env = null;
function envMap() {
  if (_env) return _env;
  const faces = [];
  for (let f = 0; f < 6; f++) {
    const c = document.createElement("canvas");
    c.width = c.height = 32;
    const g = c.getContext("2d");
    let grd;
    if (f === 2) { g.fillStyle = "#cfd8e4"; g.fillRect(0, 0, 32, 32); } // +Y 하늘
    else if (f === 3) { g.fillStyle = "#2a2622"; g.fillRect(0, 0, 32, 32); } // −Y 바닥
    else {
      grd = g.createLinearGradient(0, 0, 0, 32);
      grd.addColorStop(0, "#aab6c4");
      grd.addColorStop(0.5, "#6f747a");
      grd.addColorStop(0.52, "#3c3833");
      grd.addColorStop(1, "#2a2622");
      g.fillStyle = grd;
      g.fillRect(0, 0, 32, 32);
    }
    faces.push(c);
  }
  _env = new THREE.CubeTexture(faces);
  _env.colorSpace = THREE.SRGBColorSpace;
  _env.needsUpdate = true;
  return _env;
}

// 꾸미기(outfitLooks.js)가 같은 잡음 · 반사광을 쓴다 — 옷 무늬가 기본 옷과 같은 결로 보이게.
export { NOISE as HUMAN_NOISE, FACE_PAINT as HUMAN_FACE_PAINT, HAIR_SHADE as HUMAN_HAIR_SHADE, CLOTH_SEAMS as HUMAN_CLOTH_SEAMS, envMap as humanEnvMap };

const _sets = new Map();
// 팀 색(bodyColor)·피부색·총 색·머리색마다 재질 한 벌. 천·장비 재질은 팀 색만 같으면 같은 셰이더라
// 프로그램은 늘지 않는다.
export function humanMaterials(bodyColor, skinColor, gunColor, hairColor = 0x2c2018) {
  const key = `${bodyColor}-${skinColor}-${gunColor}-${hairColor}`;
  if (_sets.has(key)) return _sets.get(key);
  const env = envMap();
  const team = new THREE.Color(bodyColor);
  // 바지는 팀 색을 어둡게 + 올리브로 살짝 기울여, 상의와 한 덩어리로 보이지 않게 한다.
  const pantsC = team.clone().multiplyScalar(0.62).lerp(new THREE.Color(0x3f4034), 0.3);
  // 조끼는 장비 색(카키 회색)에 팀 색을 조금 섞는다 — 멀리서도 팀이 읽히되 조끼는 조끼로 보이게.
  const vestC = new THREE.Color(0x5b5a4c).lerp(team, 0.3);
  const std = (o, kind, envI = 0.15) => {
    const m = new THREE.MeshStandardMaterial({ envMap: env, envMapIntensity: envI, ...o });
    return kind ? withDetail(m, kind) : m;
  };
  const fabric = (color, roughness, kind) => withDetail(
    new THREE.MeshPhysicalMaterial({
      color, roughness, metalness: 0, envMap: env, envMapIntensity: 0.12,
      sheen: 0.55, sheenRoughness: 0.7, sheenColor: color.clone().lerp(new THREE.Color(0xffffff), 0.4),
    }),
    kind,
  );
  const set = {
    // 위옷 · 바지 — 면처럼 가장자리에 부드러운 윤기(sheen)가 돌고, 솔기 · 박음질이 있다(사용자 요청 — "옷도 마찬가지로").
    shirt: fabric(team, 0.86, "shirt"),
    pants: fabric(pantsC, 0.88, "pants"),
    vest: std({ color: vestC, roughness: 0.92, metalness: 0, vertexColors: true }, "webbing", 0.12),
    skin: withDetail(
      new THREE.MeshPhysicalMaterial({
        color: new THREE.Color(skinColor), roughness: 0.5, metalness: 0,
        sheen: 0.35, sheenRoughness: 0.55, sheenColor: new THREE.Color(0xffb8a0),
        envMap: env, envMapIntensity: 0.22,
      }),
      "skin",
    ),
    // 머리카락 — 가장자리에 은은한 윤기(sheen)가 돌아 머리 모양이 배경에서 또렷이 떨어진다.
    hair: withDetail(
      new THREE.MeshPhysicalMaterial({
        color: new THREE.Color(hairColor), roughness: 0.62, metalness: 0,
        sheen: 0.6, sheenRoughness: 0.4, sheenColor: new THREE.Color(hairColor).lerp(new THREE.Color(0xffffff), 0.45),
        envMap: env, envMapIntensity: 0.3,
      }),
      "hair",
    ),
    eye: new THREE.MeshPhysicalMaterial({
      map: irisTexture(), roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.04, envMap: env, envMapIntensity: 0.8,
    }),
    glove: std({ color: 0xffffff, roughness: 0.74, metalness: 0, vertexColors: true }, "leather", 0.15),
    boot: std({ color: 0xffffff, roughness: 0.64, metalness: 0, vertexColors: true }, "leather", 0.2),
    belt: std({ color: 0xffffff, roughness: 0.6, metalness: 0.15, vertexColors: true }, "webbing", 0.2),
    pad: std({ color: 0x2f302c, roughness: 0.5, metalness: 0.05 }, "leather", 0.25),
    gunBody: std({ color: new THREE.Color(gunColor), roughness: 0.5, metalness: 0.35 }, null, 0.5),
    gunMetal: std({ color: 0x24262a, roughness: 0.36, metalness: 0.8 }, null, 0.9),
    gunPoly: std({ color: 0x17181a, roughness: 0.72, metalness: 0.05 }, null, 0.3),
    gunGlass: std({ color: 0x0b1820, roughness: 0.04, metalness: 0.9, emissive: 0x0c2a33, emissiveIntensity: 0.4 }, null, 1.2),
    gunWood: std({ color: 0x5e351b, roughness: 0.48, metalness: 0.02 }, null, 0.4),
    gunOlive: std({ color: 0x4f5737, roughness: 0.5, metalness: 0.16 }, null, 0.4),
    // 스킨 전용 — 1인칭 모형(viewmodel.js)과 같은 색을 쓴다.
    gunOrange: std({ color: 0xff7d22, roughness: 0.36, metalness: 0.02 }, null, 0.4),
    gunYellow: std({ color: 0xffd23c, roughness: 0.4, metalness: 0.02 }, null, 0.4),
    gunBlue: std({ color: 0x1f8fe0, roughness: 0.34, metalness: 0.02 }, null, 0.4),
    gunRed: std({ color: 0xc8352e, roughness: 0.38, metalness: 0.02 }, null, 0.4),
    gunWhite: std({ color: 0xf4f7fb, roughness: 0.34, metalness: 0.04 }, null, 0.5),
    gunGrey: std({ color: 0x59636c, roughness: 0.55, metalness: 0.3 }, null, 0.5),
    gunDark: std({ color: 0x1b2230, roughness: 0.42, metalness: 0.5 }, null, 0.5),
    gunGlow: new THREE.MeshBasicMaterial({ color: 0x55efff }),
    gunGold: std({ color: 0xe6bd55, roughness: 0.28, metalness: 0.6 }, null, 1),
    gunFeather: std({ color: 0xfbf8f0, roughness: 0.62, metalness: 0, emissive: 0xffffff, emissiveIntensity: 0.3, side: THREE.DoubleSide }, null, 0.2),
    gunWater: std({ color: 0x39a9f5, roughness: 0.12, metalness: 0, transparent: true, opacity: 0.72, depthWrite: false }, null, 1),
    gunLcd: std({ color: 0xa9c1a4, roughness: 0.3, metalness: 0, emissive: 0x8fb08a, emissiveIntensity: 0.5 }, null, 0.3),
    gunPink: std({ color: 0xff7eb6, roughness: 0.28, metalness: 0.02 }, null, 0.4),
    gunMint: std({ color: 0x5fe3c0, roughness: 0.3, metalness: 0.02 }, null, 0.4),
    gunPurple: std({ color: 0x7a5cf0, roughness: 0.32, metalness: 0.05 }, null, 0.4),
    gunAqua: std({ color: 0x4fe0e8, roughness: 0.3, metalness: 0.03 }, null, 0.4),
    gunIvory: std({ color: 0xeadbb8, roughness: 0.46, metalness: 0.02 }, null, 0.3),
    gunTan: std({ color: 0xb49a76, roughness: 0.5, metalness: 0.02 }, null, 0.3),
    gunNeon: new THREE.MeshBasicMaterial({ color: 0xff3fb4 }),
    gunSlime: std({ color: 0xd4ffc0, roughness: 0.08, metalness: 0, transparent: true, opacity: 0.4, depthWrite: false }, null, 1),
    gunSlimeSolid: std({ color: 0x7bf02a, roughness: 0.16, metalness: 0, emissive: 0x2f8a00, emissiveIntensity: 0.5 }, null, 0.5),
    gunDemonIron: std({ color: 0x2c1a1c, roughness: 0.42, metalness: 0.5 }, null, 0.6),
    gunDemonBone: std({ color: 0xc9b89a, roughness: 0.58, metalness: 0.02 }, null, 0.3),
    gunDemonRed: std({ color: 0x7c1420, roughness: 0.36, metalness: 0.35 }, null, 0.6),
    gunDemonWing: std({ color: 0x5c0f1b, roughness: 0.6, metalness: 0, emissive: 0x3a0610, emissiveIntensity: 0.8, side: THREE.DoubleSide }, null, 0.2),
    gunDemonGlow: new THREE.MeshBasicMaterial({ color: 0xff4a24 }),
    gunBlade: std({ color: 0xc9ced4, roughness: 0.2, metalness: 0.6 }, null, 1),
    gunNickel: std({ color: 0xd3d7dc, roughness: 0.26, metalness: 0.55 }, null, 1),
    gunCaseHard: std({ color: 0x4a5266, roughness: 0.3, metalness: 0.55 }, null, 0.8),
    gunVoidShell: std({ color: 0x2e2547, roughness: 0.3, metalness: 0.5, flatShading: true }, null, 0.6),
    gunVoidTrim: std({ color: 0x4d3b75, roughness: 0.34, metalness: 0.5, flatShading: true }, null, 0.6),
    gunVoidGlow: new THREE.MeshBasicMaterial({ color: 0xc98bff }),
    gunCrystal: std({ color: 0x9fe6ff, roughness: 0.08, metalness: 0.2, flatShading: true, emissive: 0x2a7fd8, emissiveIntensity: 0.55 }, null, 1.4),
    gunCrystalGlow: new THREE.MeshBasicMaterial({ color: 0xbff4ff }),
    gunAmethyst: std({ color: 0x8f4dff, roughness: 0.1, metalness: 0.2, flatShading: true, emissive: 0x7a1fd8, emissiveIntensity: 0.7 }, null, 1.4),
    gunAmethystGlow: new THREE.MeshBasicMaterial({ color: 0xe6c4ff }),
    gunCrystalViolet: std({ color: 0xcfa8ff, roughness: 0.1, metalness: 0.2, flatShading: true, emissive: 0x6a3dd8, emissiveIntensity: 0.55 }, null, 1.4),
    // 원석(정동) — 크리스탈 수류탄의 돌 껍데기 · 크리스탈 폭탄 런처의 약실 · 손잡이. 거칠고 어두운 남보랏빛.
    gunGeode: std({ color: 0x3a3048, roughness: 0.9, metalness: 0.06, flatShading: true }, null, 0.4),
    // 에너지 런처의 유리 셀 · 가속기 유리관 — 속의 빛이 비치는 맑은 하늘빛 유리.
    gunEnergyGlass: new THREE.MeshStandardMaterial({ color: 0xc8fbff, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.3, depthWrite: false }),
    gunSoul: new THREE.MeshBasicMaterial({ color: 0xff2a3a }), // 사신의 낫 — 핏빛 불
    gunCyber: std({ color: 0x14161f, roughness: 0.3, metalness: 0.55 }, null, 0.6),
    gunCyberPlate: std({ color: 0x2a3042, roughness: 0.34, metalness: 0.5 }, null, 0.5),
    gunCyberCyan: new THREE.MeshBasicMaterial({ color: 0x2ff3ff }),
    gunCyberPink: new THREE.MeshBasicMaterial({ color: 0xff2fb4 }),
    gunCyberBlade: new THREE.MeshBasicMaterial({ color: 0x16a8f0, transparent: true, opacity: 0.72, depthWrite: false, side: THREE.DoubleSide }),
    gunReaperBlade: std({ map: reaperBladeMaps().base, emissiveMap: reaperBladeMaps().glow, emissive: 0xffffff, roughness: 0.3, metalness: 0.5 }, null, 0.5),
    gunVoidCore: new THREE.MeshBasicMaterial({ color: 0x030106 }),
    gunVoidHalo: new THREE.MeshBasicMaterial({ color: 0x8a3dff, transparent: true, opacity: 0.26, depthWrite: false, blending: THREE.AdditiveBlending }),
    // 달빛 칼(얼티밋) — 흑요석 날, 무지갯빛 날선(꼭짓점 색), 백금, 오팔 구슬, 검은 칠 손잡이(사용자 요청 — "색깔은 원래대로").
    gunUltBlade: std({ color: 0x0b0d1c, roughness: 0.12, metalness: 0.3, emissive: 0x161c50, emissiveIntensity: 0.55 }, null, 1.2),
    gunUltEdge: new THREE.MeshBasicMaterial({ color: 0xffffff, vertexColors: true }),
    gunUltPlat: std({ color: 0xe9e1d2, roughness: 0.2, metalness: 0.85 }, null, 1),
    gunUltOrb: std({ color: 0xf6f2ff, roughness: 0.08, metalness: 0.1, emissive: 0xb79bff, emissiveIntensity: 0.65 }, null, 1),
    gunUltCord: std({ color: 0x0a0b12, roughness: 0.34, metalness: 0.3 }, null, 0.6),
    // 얼티밋 스나이퍼 — 진주빛 몸, 샴페인 금, 유리, 무지개 빛줄기(꼭짓점 색), 결정(프리즘 · 보석).
    gunPrismPearl: std({ color: 0xf3ece0, roughness: 0.2, metalness: 0.25 }, null, 1.3),
    gunPrismGold: std({ color: 0xf0cf8e, roughness: 0.2, metalness: 0.9 }, null, 1.3),
    gunPrismGlass: new THREE.MeshBasicMaterial({ color: 0xe8f4ff, transparent: true, opacity: 0.32, depthWrite: false }),
    gunPrismCore: new THREE.MeshBasicMaterial({ color: 0xffffff, vertexColors: true }),
    gunPrismGem: std({ color: 0xffffff, roughness: 0.05, metalness: 0.1, emissive: 0xd8c8ff, emissiveIntensity: 0.7, flatShading: true }, null, 1.5),
    // 달빛 뽑기 스킨(뽑기 전용 27개) — 3인칭은 기본 무기 모양 그대로 이 재질로 다시 칠한다(humanoid.js의 moonGunMaterial).
    gunMoonNavy: std({ color: 0x161d44, roughness: 0.32, metalness: 0.45 }, null, 0.8),
    gunMoonSky: std({ color: 0x141b46, roughness: 0.25, metalness: 0.4, emissive: 0x1d2a70, emissiveIntensity: 0.55 }, null, 1),
    gunMoonSteel: std({ color: 0x3b4780, roughness: 0.28, metalness: 0.75 }, null, 1),
    gunMoonSilver: std({ color: 0xdfe4ee, roughness: 0.16, metalness: 0.9 }, null, 1.4),
    gunMoonGlow: new THREE.MeshBasicMaterial({ color: 0xbfd2ff }),
  };
  _sets.set(key, set);
  return set;
}
