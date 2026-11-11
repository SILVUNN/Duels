// 꾸미기(얼굴 · 위옷 · 바지)의 생김새 — 0. 설계/15. 꾸미기.md. humanoid.js가 사람마다 dressOutfit으로 입힌다.
//
// 위옷 · 바지: 몸에 붙은 옷(SkinnedMesh)의 **재질만** 바꾼다 — 모양은 그대로라 관절에서 휘는 것도, 히트박스도 그대로다. 무늬는
//   humanMaterials.js처럼 셰이더가 바인드 자세 좌표로 그린다(모델에 UV가 없다). 셰이더는 꼭짓점의 뼈 가중치로 "소매인지"도 안다
//   (vHdArm) — 소매 색 · 소매 끝 고무단을 따로 칠한다. 위옷을 입으면 판 조끼를, 바지를 입으면 무릎 보호대를 벗는다(옷이 보이게).
// 얼굴: 가면이 아니라 **다른 사람의 얼굴**로 바꾼다 — 꼭짓점 셰이더로 얼굴 모양(턱 · 코 · 입술 · 눈매 …)을 다듬고, 피부 · 화장 ·
//   수염을 새로 그리고, 머리 모양(humanShapes.js가 깎아 둔 HAIR_STYLES)과 눈동자를 갈아 끼운다. 달의 여신의 후광처럼 얼굴에
//   딸린 것은 머리뼈에 따로 매단다.
//
// 재질 · 장식의 원본은 아이템마다 한 벌만 만들고 사람마다 나눠 쓴다(장식은 clone — 지오메트리 · 재질 공유). 빛나는 것들의 움직임은
// OUTFIT_TIME 하나로 돈다(humanoid.js의 update가 매 프레임 올린다).
//
// 좌표: 위옷 · 바지는 바인드 자세의 몸 좌표(발바닥 y=0, 정면 −z, 캐릭터의 오른쪽 +x). 얼굴은 머리뼈 좌표인데, 셰이더에서는
// of_face()로 **키우기 전 실제 치수의 얼굴 좌표**(humanShapes.js의 headSDF와 같은 틀 — 눈 (±0.115, 6.0, −0.272))로 되돌려 그린다.

import * as THREE from "three";
import { HUMAN_NOISE, humanEnvMap } from "./humanMaterials.js";
import { COSMETICS } from "./config.js";

export const OUTFIT_TIME = { value: 0 };
// 손목(소매 끝) 자리 — 바인드 자세는 모든 사람이 같아 한 번만 넣는다(humanoid.js의 setOutfitArms).
const WRIST_L = { value: new THREE.Vector3(-0.6, 4.3, -0.8) };
const WRIST_R = { value: new THREE.Vector3(0.6, 4.3, -0.8) };
export function setOutfitArms(arms) {
  WRIST_L.value.set(...arms.L.W);
  WRIST_R.value.set(...arms.R.W);
}

// 16진 색 → 셰이더의 선형 vec3(THREE.Color가 sRGB → 선형으로 바꿔 쥔다).
const _c = new THREE.Color();
const v3 = (hex) => {
  _c.set(hex);
  return `vec3(${_c.r.toFixed(4)}, ${_c.g.toFixed(4)}, ${_c.b.toFixed(4)})`;
};

const VARYINGS = /* glsl */ `
varying vec3 vHdPos;
varying vec3 vHdNrm;
varying float vHdArm;
`;
// 꼭짓점의 팔 뼈(위팔 · 아래팔 · 손, 4~9번) 가중치 합 — 1이면 소매, 0이면 몸통.
const ARM_WEIGHTS = /* glsl */ `
vHdPos = position;
vHdNrm = normal;
vHdArm = 0.0;
#ifdef USE_SKINNING
for (int i = 0; i < 4; i++) {
  float bi = skinIndex[i];
  if (bi > 3.5 && bi < 9.5) vHdArm += skinWeight[i];
}
#endif
`;

// 꼭짓점 셰이더에서 얼굴 모양을 바꿀 때(엘프 귀 · 오크 턱) — 머리뼈 좌표 ↔ 실제 치수 얼굴 좌표.
const VERTEX_FACE = /* glsl */ `
vec3 of_face(vec3 p) { vec3 P = p + vec3(0.0, 5.4, 0.05); return vec3(0.0, 5.58, -0.04) + (P - vec3(0.0, 5.58, -0.04)) / 1.26; }
vec3 of_unface(vec3 o) { return vec3(0.0, 5.58, -0.04) + (o - vec3(0.0, 5.58, -0.04)) * 1.26 - vec3(0.0, 5.4, 0.05); }
// 둥근 얼굴의 아래 얼굴 폭 — 기본 얼굴 대비 배율(5.56 ~ 5.92를 4cm마다). 기본 얼굴은 턱이 각지고 넓어(5.66 ~ 5.78에서 반폭
// 0.22 ~ 0.26 — 실제로 깎은 모양을 재서 정했다) 이 배율을 곱하면 턱선이 U자로 둥글어지고 볼 쪽은 살짝 도톰해진다.
const float OF_ROUND[10] = float[10](0.95, 0.93, 0.95, 0.93, 0.92, 0.95, 0.99, 1.03, 1.04, 1.0);
float of_roundRatio(float y) {
  float f = clamp((y - 5.56) / 0.04, 0.0, 9.0);
  int i = min(int(floor(f)), 8);
  return mix(OF_ROUND[i], OF_ROUND[i + 1], f - float(i));
}
// 얼굴 모양 다듬기 — a = (턱 폭, 턱끝, 눈썹뼈, 코), b = (입술, 눈매, 광대, 얼굴 길이), c = (둥근 얼굴, 애교살). 0이면 기본 얼굴 그대로.
vec3 of_shape(vec3 o, vec4 a, vec4 b, vec4 c) {
  float front = smoothstep(0.12, -0.12, o.z);
  float sx = o.x >= 0.0 ? 1.0 : -1.0;
  // 둥근 얼굴(사용자 요청 — "얼굴은 동글동글 하게") — 각진 아래턱을 U자로, 볼은 도톰하게, 아래 얼굴은 조금 짧게.
  float fz = smoothstep(0.16, -0.04, o.z);
  float band = smoothstep(5.5, 5.58, o.y) * smoothstep(5.96, 5.9, o.y);
  o.x *= mix(1.0, of_roundRatio(o.y), c.x * fz * band);
  float puff = exp(-pow((abs(o.x) - 0.15) / 0.07, 2.0) - pow((o.y - 5.85) / 0.06, 2.0)) * fz;
  o.z -= c.x * puff * 0.03;
  o.x += sx * c.x * puff * 0.012;
  // 아래 얼굴을 눈 높이 쪽으로 당겨 짧게 — 입 · 턱끝이 올라가 얼굴이 동그래진다(목은 그대로).
  o.y += c.x * smoothstep(5.42, 5.56, o.y) * smoothstep(6.0, 5.95, o.y) * front * (5.98 - o.y) * 0.2;
  // 애교살 — 아래 눈꺼풀 밑이 도톰하다.
  vec2 ag = vec2(abs(o.x) - 0.112, o.y - 5.966);
  o.z -= c.y * exp(-pow(ag.x / 0.045, 2.0) - pow(ag.y / 0.011, 2.0)) * smoothstep(-0.2, -0.28, o.z) * 0.007;
  float low = smoothstep(5.88, 5.64, o.y) * smoothstep(5.47, 5.57, o.y) * front;
  float vline = smoothstep(5.74, 5.6, o.y) * smoothstep(5.47, 5.57, o.y) * front;
  o.x *= 1.0 + a.x * low + a.x * 0.5 * vline;
  float chin = exp(-pow(o.x / 0.075, 2.0) - pow((o.y - 5.63) / 0.06, 2.0)) * front;
  o.z -= a.y * chin * 0.035;
  o.y -= a.y * chin * 0.01;
  float brow = exp(-pow((o.y - 6.06) / 0.03, 2.0)) * smoothstep(-0.18, -0.28, o.z);
  o.z -= a.z * brow * 0.022;
  float nose = exp(-pow(o.x / 0.05, 2.0) - pow((o.y - 5.9) / 0.06, 2.0)) * smoothstep(-0.3, -0.36, o.z);
  o.xz = mix(o.xz, vec2(0.0, -0.31) + (o.xz - vec2(0.0, -0.31)) * (1.0 + a.w), nose);
  o.y = mix(o.y, 5.94 + (o.y - 5.94) * (1.0 + a.w * 0.6), nose); // 작은 코는 길이도 짧다
  float lip = exp(-pow(o.x / 0.06, 4.0) - pow((o.y - 5.77) / 0.03, 2.0)) * smoothstep(-0.28, -0.32, o.z);
  o.z -= b.x * lip * 0.012;
  o.y += b.x * lip * (o.y - 5.768) * 0.35;
  vec2 e = o.xy - vec2(sx * 0.115, 6.0);
  float em = exp(-dot(e, e) / 0.0025) * smoothstep(-0.2, -0.28, o.z);
  o.xy += e * b.y * em;
  float cheek = exp(-pow((abs(o.x) - 0.15) / 0.06, 2.0) - pow((o.y - 5.92) / 0.05, 2.0)) * front;
  o.z -= b.z * cheek * 0.018;
  o.x += sx * b.z * cheek * 0.008;
  float lower = smoothstep(5.9, 5.6, o.y) * smoothstep(5.45, 5.55, o.y) * front;
  o.y -= b.w * lower * 0.04;
  return o;
}
`;

const COMMON = /* glsl */ `
uniform float uOutfitT;
uniform vec3 uWristL;
uniform vec3 uWristR;
${HUMAN_NOISE}
// 무늬 함수들이 서로 넘겨 쓰는 값(색 → 거칠기 → 빛 순서로 불린다).
float ofMaskA = 0.0;
float ofMaskB = 0.0;
float ofMaskC = 0.0;
float ofAlpha = 1.0;
vec3 ofV = vec3(0.0);
vec3 ofVCol = vec3(1.0); // 꼭짓점 색(얼굴의 입술 · 눈썹 · 속눈썹) — 색 계산 직전에 채운다
float of_weave(vec2 q) {
  vec2 g = abs(fract(q * 55.0) - 0.5);
  float grid = smoothstep(0.4, 0.5, max(g.x, g.y));
  float thread = sin(q.x * 620.0 + sin(q.y * 31.0)) * sin(q.y * 620.0) * 0.22;
  return grid * 0.8 + thread;
}
float of_cloth(vec3 p, vec3 n) {
  vec3 w = hd_tri(n);
  return of_weave(p.yz) * w.x + of_weave(p.xz) * w.y + of_weave(p.xy) * w.z + hd_noise(p * 9.0) * 1.5;
}
float of_fbm(vec3 p) {
  return hd_noise(p) * 0.5 + hd_noise(p * 2.03 + 1.7) * 0.25 + hd_noise(p * 4.01 + 3.1) * 0.125 + hd_noise(p * 8.03 + 5.3) * 0.0625;
}
// 경계를 픽셀 한두 개에 걸쳐 녹이는 계단 — 멀리서 반짝이는 계단 현상이 없다.
float of_step(float e, float v) { float w = max(fwidth(v), 1e-4) * 0.75; return smoothstep(e - w, e + w, v); }
// 안쪽이 음수인 거리 → 덮인 정도(0..1)
float of_fill(float d) { float w = max(fwidth(d), 1e-5) * 0.75; return 1.0 - smoothstep(-w, w, d); }
// 줄무늬 — 한 주기 가운데 duty만큼이 1
float of_band(float x, float duty) { return of_fill(abs(fract(x) - 0.5) - duty * 0.5); }
vec3 of_tri3(vec3 n) { vec3 w = pow(abs(n), vec3(3.0)); return w / (w.x + w.y + w.z + 1e-5); }
float of_seg(vec2 p, vec2 a, vec2 b) { vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0); return length(pa - ba * h); }
// 소매 끝 고무단 — 손목에서 r 안쪽의 소매
float of_cuff(vec3 p, float r) { return of_fill(min(distance(p, uWristL), distance(p, uWristR)) - r) * step(0.5, vHdArm); }
// 다리 둘레 각 — 다리 가운데(x = ±0.34)를 축으로 바깥 0, 앞 −π/2, 뒤 +π/2
float of_legAngle(vec3 p) { float s = p.x >= 0.0 ? 1.0 : -1.0; return atan(p.z, (p.x - s * 0.34) * s); }
// 머리뼈 좌표 → 키우기 전 실제 치수의 얼굴 좌표(humanShapes.js의 HEAD_PIVOT · HEAD_SCALE)
vec3 of_face(vec3 p) { vec3 P = p + vec3(0.0, 5.4, 0.05); return vec3(0.0, 5.58, -0.04) + (P - vec3(0.0, 5.58, -0.04)) / 1.26; }
// 피부 — humanMaterials.js의 skin 결과 같은 색 얼룩 · 모공
vec3 of_skinTone(vec3 p, vec3 base) { float m = hd_noise(p * 24.0) - 0.5; return base * vec3(1.0 + m * 0.05, 1.0 + m * 0.02, 1.0 - m * 0.01); }
float of_skinBump(vec3 p) { return hd_noise(p * 420.0) * 0.6 + hd_noise(p * 90.0) * 0.4; }
// ── 얼굴 그리기(사람마다 다른 얼굴, 좌표는 실제 치수 얼굴 좌표 o) — humanShapes.js의 skinColor와 같은 자리 ──
float of_lips(vec3 o, float full, float width) {
  float m = exp(-(pow(o.x / width, 4.0) + pow((o.y - 5.77) / (0.024 * full), 2.0)));
  return clamp(m * 1.4, 0.0, 1.0) * smoothstep(-0.29, -0.33, o.z);
}
float of_mouthLine(vec3 o, float width) { return smoothstep(0.0035, 0.0, abs(o.y - 5.768)) * smoothstep(width * 0.84, width * 0.65, abs(o.x)) * smoothstep(-0.3, -0.33, o.z); }
// 애교살의 밝은 띠 — 아래 눈꺼풀 바로 밑
float of_aegyo(vec3 o) { return exp(-pow((abs(o.x) - 0.112) / 0.042, 2.0) - pow((o.y - 5.967) / 0.008, 2.0)) * smoothstep(-0.24, -0.29, o.z); }
// 아래 속눈썹 — 눈 틈의 아래쪽 호, 바깥쪽만 옅게
float of_lowerLash(vec3 o, float thick) {
  float s = o.x >= 0.0 ? 1.0 : -1.0;
  float u = (o.x - s * 0.115) * s;
  float v = o.y - 5.997 - u * 0.08;
  float d = length(vec2(u, v - 0.0627)) - 0.0802;
  return smoothstep(thick, thick * 0.3, abs(d)) * step(v, 0.002) * smoothstep(-0.01, 0.03, u) * smoothstep(0.056, 0.048, abs(u)) * smoothstep(-0.27, -0.31, o.z);
}
float of_brows(vec3 o, float thick, float arch, float lift) {
  float ax = abs(o.x);
  float u = clamp((ax - 0.045) / 0.135, 0.0, 1.0);
  float by = 6.062 + lift + arch * u - (arch + 0.004) * u * u;
  float bw = thick * (1.0 - 0.45 * u);
  float m = smoothstep(bw, bw * 0.4, abs(o.y - by)) * smoothstep(0.035, 0.05, ax) * smoothstep(0.19, 0.17, ax);
  return clamp(m * 1.3, 0.0, 1.0) * smoothstep(-0.27, -0.3, o.z);
}
// 아이라인 — 윗눈꺼풀 가장자리(눈 틈의 위쪽 호)와 바깥 눈꼬리의 날개(wing)
float of_lash(vec3 o, float thick, float wing) {
  float s = o.x >= 0.0 ? 1.0 : -1.0;
  float u = (o.x - s * 0.115) * s;
  float v = o.y - 5.997 - u * 0.08;
  float d = length(vec2(u, v + 0.0627)) - 0.0802;
  float line = smoothstep(thick, thick * 0.3, abs(d)) * step(-0.002, v) * smoothstep(0.056, 0.048, abs(u));
  if (wing > 0.0) line = max(line, smoothstep(thick * 0.8, thick * 0.2, of_seg(vec2(u, v), vec2(0.044, 0.004), vec2(0.044 + wing, 0.004 + wing * 0.55))));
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
float of_strand(vec3 o) { return hd_noise(vec3(o.x * 320.0, o.y * 70.0, o.z * 320.0)) * 0.7 + hd_noise(o * 40.0) * 0.3; }
// 턱수염 — 구레나룻에서 턱까지, 콧수염 포함, 입술은 비운다.
float of_beard(vec3 o) {
  float ax = abs(o.x);
  float top = mix(5.83, 5.86, smoothstep(0.03, 0.08, ax)) - smoothstep(0.08, 0.16, ax) * 0.02 + smoothstep(0.16, 0.25, ax) * 0.17;
  top += (hd_noise(o * 60.0) - 0.5) * 0.02;
  float m = smoothstep(top + 0.018, top - 0.018, o.y) * smoothstep(0.08, -0.04, o.z) * smoothstep(5.5, 5.6, o.y);
  float lips = smoothstep(0.1, -0.1, length(vec2(o.x / 0.052, (o.y - 5.768) / 0.017)) - 1.0) * step(o.z, -0.28);
  return clamp(m * (1.0 - lips), 0.0, 1.0);
}
// 다듬은 콧수염 — 윗입술 위의 띠, 양끝이 살짝 내려간다.
float of_mustache(vec3 o) {
  float ax = abs(o.x);
  float yc = 5.8 - ax * ax * 3.0;
  float m = smoothstep(0.014, 0.008, abs(o.y - yc)) * smoothstep(0.085, 0.07, ax) * smoothstep(-0.27, -0.31, o.z);
  return m * (1.0 - of_lips(o, 1.0, 0.062));
}
// 둘레 거리 기준 2D 무늬 좌표: 앞뒤 면은 (x, y), 옆면은 (z, y) — 세로가 늘 y라 무늬가 눕지 않는다.
vec2 of_wrap(vec3 p, vec3 n) { return abs(n.z) >= abs(n.x) ? vec2(p.x, p.y) : vec2(p.z, p.y); }
`;

// 물고기 비늘(용비늘 갑옷 · 각반) — 위 줄의 비늘이 아래 줄 윗부분을 덮어 둥근 아래 테만 보인다.
// 돌려주는 값: (테까지 거리 — 0이 테, 비늘마다 무작위 값, 비늘 가운데보다 얼마나 아래인가)
const SCALES = /* glsl */ `
vec3 of_scaleAt(vec2 q) {
  float row0 = floor(q.y / 0.5);
  float best = -1e9;
  vec2 bc = vec2(0.0);
  float bd = 1.0;
  for (int dr = -1; dr <= 2; dr++) {
    float r = row0 + float(dr);
    float off = mod(r, 2.0) * 0.5;
    float cx = floor(q.x - off + 0.5) + off;
    for (int dc = -1; dc <= 1; dc++) {
      vec2 c = vec2(cx + float(dc), r * 0.5);
      float d = length(q - c);
      if (d < 0.64 && c.y > best) { best = c.y; bc = c; bd = d; }
    }
  }
  return vec3(0.64 - bd, hd_hash(vec3(bc, 5.0)), bc.y - q.y);
}
`;

// 3D 보로노이(용암 바지의 갈라진 틈) — (가장 가까운 점, 두 번째 점)까지 거리.
const VORONOI = /* glsl */ `
vec2 of_voronoi(vec3 x) {
  vec3 i = floor(x);
  vec3 f = fract(x);
  float f1 = 8.0, f2 = 8.0;
  for (int k = -1; k <= 1; k++) for (int j = -1; j <= 1; j++) for (int l = -1; l <= 1; l++) {
    vec3 g = vec3(float(l), float(j), float(k));
    vec3 o = vec3(hd_hash(i + g + 0.37), hd_hash(i + g + 19.1), hd_hash(i + g + 37.7));
    vec3 r = g + o - f;
    float d = dot(r, r);
    if (d < f1) { f2 = f1; f1 = d; } else if (d < f2) f2 = d;
  }
  return sqrt(vec2(f1, f2));
}
`;

// 네온 회로 — 칸마다 가로선 · 세로선 · ㄱ자 선, 가끔 동그란 단자. q는 칸 단위, 돌려주는 값은 칸 단위 거리.
const CIRCUIT = /* glsl */ `
float of_trace(vec2 q) {
  vec2 c = floor(q);
  vec2 f = fract(q) - 0.5;
  float h = hd_hash(vec3(c, 3.0));
  float d;
  if (h < 0.4) d = abs(f.y);
  else if (h < 0.8) d = abs(f.x);
  else d = min(f.x < 0.0 ? length(f) : abs(f.y), f.y < 0.0 ? length(f) : abs(f.x));
  float line = d - 0.06;
  if (hd_hash(vec3(c, 7.0)) > 0.8) line = min(line, abs(length(f) - 0.16) - 0.05);
  return line;
}
float of_circuit(vec3 p, vec3 n, float k) {
  vec3 w = of_tri3(n);
  return of_fill(of_trace(p.zy * k)) * w.x + of_fill(of_trace(p.xz * k + 3.7)) * w.y + of_fill(of_trace(p.xy * k + 7.1)) * w.z;
}
`;

// ── 위옷 · 바지 ──────────────────────────────────────────────────────────────
// glsl은 of_albedo(필수)와 of_emit · of_rough · of_metal · of_height(있으면)를 정의한다.
// 없는 것은 기본값(빛 없음, 재질값 그대로, 천 결)이 붙는다. strength · freq는 결(범프)의 세기 · 꺼지는 거리.
const CLOTH_LOOKS = {
  // ── 희귀 ──
  breton: {
    glsl: `
vec3 of_albedo(vec3 p, vec3 n) {
  float sleeve = smoothstep(0.4, 0.7, vHdArm);
  float stripe = of_band(p.y * 6.2 + 0.25, 0.42) * (1.0 - sleeve) * (1.0 - of_step(5.36, p.y));
  float collar = of_step(5.44, p.y) * (1.0 - sleeve);
  float cuff = of_cuff(p, 0.12);
  vec3 c = mix(${v3(0xf1ece0)}, ${v3(0x1c2850)}, max(max(stripe, collar), cuff));
  return c * (0.95 + hd_noise(p * 60.0) * 0.08);
}`,
  },
  woodlandCamo: {
    glsl: `
vec3 of_albedo(vec3 p, vec3 n) {
  vec3 q = p * vec3(2.3, 1.5, 2.3);
  float a = of_fbm(q + 3.1), b = of_fbm(q * 1.3 + 11.7), c = of_fbm(q * 1.7 + 27.0);
  vec3 col = ${v3(0x8a8a5a)};
  col = mix(col, ${v3(0x4b5d2a)}, of_step(0.47, a));
  col = mix(col, ${v3(0x5c4027)}, of_step(0.53, b));
  col = mix(col, ${v3(0x1c1d17)}, of_step(0.57, c));
  return col * (0.94 + hd_noise(p * 80.0) * 0.1);
}`,
  },
  flannel: {
    glsl: `
float of_check(vec2 q) {
  float a = of_band(q.x * 3.3, 0.5), b = of_band(q.y * 3.3, 0.5);
  float thin = max(of_band(q.x * 3.3 + 0.5, 0.06), of_band(q.y * 3.3 + 0.5, 0.06));
  return (a + b) * 0.5 - thin * 0.15;
}
vec3 of_albedo(vec3 p, vec3 n) {
  vec3 w = of_tri3(n);
  float k = of_check(p.zy) * w.x + of_check(p.xz) * w.y + of_check(p.xy) * w.z;
  vec3 c = mix(${v3(0xb0242a)}, ${v3(0x171214)}, clamp(k, -0.2, 1.0) * 0.92);
  c = mix(c, ${v3(0xe2b04a)}, clamp(-k, 0.0, 1.0) * 1.5);
  return c * (0.88 + hd_noise(p * vec3(90.0, 30.0, 90.0)) * 0.18);
}`,
  },
  desertDigital: {
    glsl: `
vec3 of_albedo(vec3 p, vec3 n) {
  vec3 q = floor(p * 24.0) / 24.0;
  float a = of_fbm(q * 2.6 + 4.0), b = of_fbm(q * 3.4 + 21.0);
  vec3 c = ${v3(0xcbb68c)};
  c = mix(c, ${v3(0xa3865d)}, step(0.5, a));
  c = mix(c, ${v3(0x6c573e)}, step(0.54, b) * step(0.44, a));
  c = mix(c, ${v3(0xe4d9bb)}, step(a, 0.37));
  return c * (0.95 + hd_noise(p * 70.0) * 0.08);
}`,
  },
  jeans: {
    strength: 1.1,
    glsl: `
vec3 of_albedo(vec3 p, vec3 n) {
  float ang = of_legAngle(p);
  float front = smoothstep(-0.5, -1.1, ang) * smoothstep(-2.6, -2.0, ang);
  float fade = front * (smoothstep(2.0, 2.8, p.y) * (1.0 - smoothstep(3.25, 3.6, p.y)) + exp(-pow((p.y - 1.9) / 0.22, 2.0)) * 0.8);
  fade *= 0.55 + 0.45 * hd_noise(p * vec3(6.0, 22.0, 6.0));
  vec3 c = mix(${v3(0x2b4675)}, ${v3(0x7895bd)}, clamp(fade, 0.0, 1.0) * 0.8);
  c *= 0.9 + 0.12 * hd_noise(p * vec3(220.0, 20.0, 220.0));
  float seam = of_fill(abs(ang) - 0.035) * of_band(p.y * 38.0, 0.62) * step(p.y, 3.8);
  c = mix(c, ${v3(0xd08a38)}, seam * 0.9);
  float waist = of_step(3.82, p.y);
  c = mix(c, ${v3(0x23395e)}, waist);
  float rivet = of_fill(length(vec2(abs(p.x) - 0.3, p.y - 3.66)) - 0.016) * step(p.z, -0.1);
  c = mix(c, ${v3(0xc9a25a)}, rivet);
  ofMaskA = rivet;
  return c;
}
float of_height(vec3 p, vec3 n) {
  return sin((p.x + p.y * 1.4 + p.z) * 520.0) * 0.6 + hd_noise(p * 9.0) * 1.4;
}
float of_metal(vec3 p, vec3 n, float m) { return mix(m, 0.9, ofMaskA); }`,
  },
  khakiCargo: {
    glsl: `
vec3 of_albedo(vec3 p, vec3 n) {
  float ang = of_legAngle(p);
  vec3 c = ${v3(0xa59670)} * (0.93 + hd_noise(p * 50.0) * 0.1);
  float px = ang * 0.3;
  float pocket = max(abs(px) - 0.14, abs(p.y - 2.5) - 0.28);
  float flap = max(abs(px) - 0.155, abs(p.y - 2.76) - 0.07);
  float inP = of_fill(pocket), inF = of_fill(flap);
  float stitch = (of_fill(abs(pocket + 0.014) - 0.004) + of_fill(abs(flap + 0.014) - 0.004)) * of_band((p.y + px) * 70.0, 0.6);
  c = mix(c, ${v3(0x95875f)}, inP);
  c = mix(c, ${v3(0x7d704b)}, inF);
  c = mix(c, ${v3(0x5d5337)}, clamp(stitch, 0.0, 1.0) * 0.8);
  float knee = of_fill(max(abs(ang + 1.5708) * 0.25 - 0.13, abs(p.y - 1.9) - 0.2));
  c = mix(c, ${v3(0x8e8160)}, knee * 0.8);
  ofMaskA = inP; ofMaskB = inF; ofMaskC = knee;
  return c;
}
float of_height(vec3 p, vec3 n) { return of_cloth(p, n) + ofMaskA * 2.2 + ofMaskB * 3.2 + ofMaskC * 1.6; }`,
  },
  trackPants: {
    roughness: 0.52,
    envI: 0.25,
    strength: 0.5,
    glsl: `
vec3 of_albedo(vec3 p, vec3 n) {
  float ang = of_legAngle(p);
  float stripes = of_fill(abs(abs(ang) - 0.26) - 0.11) * step(1.0, p.y);
  vec3 c = ${v3(0x16171b)} * (0.9 + hd_noise(p * 30.0) * 0.15);
  c = mix(c, ${v3(0xf2f2f2)}, stripes);
  float cuff = 1.0 - of_step(1.02, p.y);
  float waist = of_step(3.84, p.y);
  c = mix(c, ${v3(0x0d0d10)}, max(cuff, waist));
  return c;
}`,
  },
  // ── 초희귀 ──
  varsity: {
    glsl: `
float of_letterD(vec2 q) {
  float stem = max(abs(q.x + 0.055) - 0.024, abs(q.y) - 0.1);
  vec2 b = q - vec2(-0.055, 0.0);
  float outer = (length(b / vec2(0.125, 0.1)) - 1.0) * 0.1;
  float inner = (length(b / vec2(0.07, 0.052)) - 1.0) * 0.052;
  float bowl = max(max(outer, -inner), -b.x);
  return min(stem, bowl);
}
vec3 of_albedo(vec3 p, vec3 n) {
  float sleeve = smoothstep(0.35, 0.65, vHdArm);
  vec3 c = mix(${v3(0x1a2449)} * (0.92 + hd_noise(p * 40.0) * 0.12), ${v3(0xeee2c4)}, sleeve);
  float hem = 1.0 - of_step(3.92, p.y);
  float collar = of_step(5.42, p.y) * (1.0 - sleeve);
  float wd = min(distance(p, uWristL), distance(p, uWristR));
  float cuff = of_fill(wd - 0.16) * step(0.5, vHdArm);
  float rib = max(max(hem, collar), cuff);
  float lines = hem * max(of_fill(abs(p.y - 3.8) - 0.013), of_fill(abs(p.y - 3.86) - 0.013))
    + collar * of_fill(abs(p.y - 5.5) - 0.012)
    + cuff * max(of_fill(abs(wd - 0.06) - 0.012), of_fill(abs(wd - 0.11) - 0.012));
  c = mix(c, ${v3(0x141b38)}, rib);
  c = mix(c, ${v3(0xd9a53a)}, clamp(lines, 0.0, 1.0));
  float front = smoothstep(0.1, -0.35, n.z) * step(p.z, -0.05) * (1.0 - sleeve);
  float snaps = of_fill(length(vec2(p.x, (fract((p.y - 4.0) / 0.3 + 0.5) - 0.5) * 0.3)) - 0.017) * step(3.95, p.y) * step(p.y, 5.36) * front;
  c = mix(c, ${v3(0xd7dade)}, snaps);
  float dl = of_letterD(vec2(-p.x - 0.27, p.y - 4.95));
  float letter = front * of_fill(dl);
  float edge = front * of_fill(dl - 0.016) * (1.0 - letter);
  // 등판의 큰 글자 — 총을 든 자세에서는 가슴이 팔에 가려 등이 더 잘 보인다.
  float back = smoothstep(-0.1, 0.35, n.z) * step(0.05, p.z) * (1.0 - sleeve);
  float bl = of_letterD(vec2(p.x, p.y - 4.82) / 2.3) * 2.3;
  float bLetter = back * of_fill(bl);
  letter = max(letter, bLetter);
  edge = max(edge, back * of_fill(bl - 0.03) * (1.0 - bLetter));
  c = mix(c, ${v3(0xeee2c4)}, edge);
  c = mix(c, ${v3(0xd9a53a)}, letter);
  ofMaskA = rib; ofMaskB = letter + edge; ofMaskC = snaps;
  return c;
}
float of_height(vec3 p, vec3 n) { return of_cloth(p, n) * (1.0 - ofMaskA) + ofMaskA * sin(atan(p.x, -p.z) * 140.0 + (vHdArm > 0.5 ? p.x * 300.0 : 0.0)) * 1.2 + ofMaskB * 3.0; }
float of_metal(vec3 p, vec3 n, float m) { return mix(m, 0.85, ofMaskC); }
float of_rough(vec3 p, vec3 n, float r) { return mix(mix(r, 0.62, smoothstep(0.35, 0.65, vHdArm)), 0.3, ofMaskC); }`,
  },
  tigerStripe: {
    glsl: `
vec3 of_albedo(vec3 p, vec3 n) {
  float u = atan(p.x, -p.z);
  float warp = hd_noise(vec3(u * 2.2, p.y * 1.5, 2.0)) * 2.4 + hd_noise(p * 5.0) * 0.5;
  float s = sin(p.y * 24.0 + warp * 3.0 + sin(u * 3.0) * 0.8);
  float width = hd_noise(vec3(u * 5.0, p.y * 8.0, 7.0));
  float m = of_step(0.3 + width * 0.55, s) * of_step(0.3, hd_noise(vec3(u * 3.5, p.y * 3.0, 11.0)));
  vec3 c = mix(${v3(0xe8781a)}, ${v3(0xf6c46a)}, smoothstep(0.6, 0.95, hd_noise(p * vec3(2.0, 6.0, 2.0) + 4.0)) * 0.45);
  c = mix(c, ${v3(0x16100c)}, m);
  return c * (0.94 + hd_noise(p * vec3(30.0, 120.0, 30.0)) * 0.12);
}`,
  },
  snowCamo: {
    glsl: `
vec3 of_albedo(vec3 p, vec3 n) {
  vec3 q = p * vec3(2.6, 1.6, 2.6);
  float a = of_fbm(q + 7.0), b = of_fbm(q * 1.4 + 31.0);
  vec3 col = ${v3(0xecf0f3)};
  col = mix(col, ${v3(0xb7c0c9)}, of_step(0.5, a));
  col = mix(col, ${v3(0x7a8796)}, of_step(0.58, b));
  return col * (0.95 + hd_noise(p * 80.0) * 0.07);
}`,
  },
  tartanPants: {
    glsl: `
vec3 of_sett(float x) {
  float f = fract(x);
  vec3 c = ${v3(0xab1d2b)};
  c = mix(c, ${v3(0x1b2142)}, of_fill(abs(f - 0.18) - 0.09));
  c = mix(c, ${v3(0x1d4630)}, of_fill(abs(f - 0.62) - 0.12));
  c = mix(c, ${v3(0xe6c040)}, of_fill(abs(f - 0.4) - 0.012));
  c = mix(c, ${v3(0xe8e4da)}, of_fill(abs(f - 0.88) - 0.01));
  return c;
}
vec3 of_tartan(vec2 q) {
  float tw = step(0.5, fract((q.x + q.y) * 70.0));
  return mix(of_sett(q.x), of_sett(q.y), 0.35 + 0.3 * tw);
}
vec3 of_albedo(vec3 p, vec3 n) {
  vec3 w = of_tri3(n);
  vec3 c = of_tartan(p.zy * 2.4) * w.x + of_tartan(p.xz * 2.4) * w.y + of_tartan(p.xy * 2.4) * w.z;
  return c * (0.92 + hd_noise(p * 60.0) * 0.1);
}`,
  },
  urbanDigital: {
    glsl: `
vec3 of_albedo(vec3 p, vec3 n) {
  vec3 q = floor(p * 18.0) / 18.0;
  float a = of_fbm(q * 2.2 + 9.0), b = of_fbm(q * 3.1 + 40.0);
  vec3 c = ${v3(0x80868d)};
  c = mix(c, ${v3(0x4f555c)}, step(0.5, a));
  c = mix(c, ${v3(0x2a2d32)}, step(0.55, b) * step(0.43, a));
  c = mix(c, ${v3(0xb7bbc0)}, step(a, 0.38));
  return c * (0.95 + hd_noise(p * 70.0) * 0.08);
}`,
  },
  // ── 영웅 ──
  tuxedo: {
    roughness: 0.7,
    envI: 0.3,
    glsl: `
vec3 of_albedo(vec3 p, vec3 n) {
  float body = 1.0 - smoothstep(0.35, 0.65, vHdArm);
  float front = smoothstep(-0.05, -0.2, p.z) * body;
  float ax = abs(p.x);
  float hw = clamp((p.y - 4.5) * 0.21, 0.0, 0.23);
  float shirtM = front * of_fill(ax - hw) * of_step(4.5, p.y);
  float lapel = front * of_fill(ax - hw - 0.075) * (1.0 - shirtM) * of_step(4.44, p.y);
  vec3 c = mix(${v3(0x0e0f12)}, ${v3(0x1d1e25)}, lapel);
  vec3 shirt = ${v3(0xf3f2ee)} * (0.9 + 0.1 * of_band(p.x * 28.0, 0.5));
  float stud = 0.0;
  for (int i = 0; i < 3; i++) stud = max(stud, of_fill(length(vec2(p.x, p.y - (5.08 - float(i) * 0.17))) - 0.014));
  shirt = mix(shirt, ${v3(0x0b0b0e)}, stud);
  c = mix(c, shirt, shirtM);
  float btn = max(of_fill(length(vec2(p.x, p.y - 4.36)) - 0.022), of_fill(length(vec2(p.x, p.y - 4.17)) - 0.022)) * front;
  c = mix(c, ${v3(0x2a2b33)}, btn);
  float cuff = of_cuff(p, 0.075);
  c = mix(c, ${v3(0xf3f2ee)}, cuff);
  vec2 h = vec2(-p.x - 0.3, p.y - 4.97);
  float hank = front * of_fill(max(max(-h.y, h.y - 0.075 + abs(h.x) * 1.4), abs(h.x) - 0.07));
  c = mix(c, ${v3(0xb0142c)}, hank);
  ofMaskA = lapel + btn; ofMaskB = shirtM + cuff;
  return c;
}
float of_rough(vec3 p, vec3 n, float r) { return mix(mix(r, 0.26, clamp(ofMaskA, 0.0, 1.0)), 0.6, clamp(ofMaskB, 0.0, 1.0)); }
float of_height(vec3 p, vec3 n) { return of_cloth(p, n) * (1.0 - clamp(ofMaskA, 0.0, 1.0)) * 0.6; }`,
  },
  neonJacket: {
    roughness: 0.5,
    envI: 0.3,
    glsl: `
${CIRCUIT}
vec3 of_albedo(vec3 p, vec3 n) {
  float m = of_circuit(p, n, 9.0);
  float rim = max(max(1.0 - of_step(3.82, p.y), of_step(5.46, p.y) * (1.0 - smoothstep(0.4, 0.7, vHdArm))), of_cuff(p, 0.06));
  ofMaskA = m; ofMaskB = rim;
  vec3 c = ${v3(0x14161d)} * (0.85 + hd_noise(p * 40.0) * 0.2);
  c = mix(c, ${v3(0x2ff3ff)} * 0.25, m);
  c = mix(c, ${v3(0xff2fb4)} * 0.25, rim);
  return c;
}
vec3 of_emit(vec3 p, vec3 n) {
  float pulse = 0.5 + 0.5 * sin(uOutfitT * 2.6 - p.y * 7.0);
  return ${v3(0x2ff3ff)} * ofMaskA * (0.6 + pulse * 1.4) + ${v3(0xff2fb4)} * ofMaskB * 1.5;
}
float of_height(vec3 p, vec3 n) { return of_cloth(p, n) * 0.5 + ofMaskA * 1.5; }`,
  },
  neonPants: {
    roughness: 0.5,
    envI: 0.3,
    glsl: `
${CIRCUIT}
vec3 of_albedo(vec3 p, vec3 n) {
  float ang = of_legAngle(p);
  float lines = max(of_fill(abs(ang) - 0.04), of_fill(abs(ang + 1.5708) - 0.04)) * step(0.95, p.y);
  float m = of_circuit(p, n, 6.0) * 0.45 * step(0.55, hd_noise(floor(p * 3.0) + 0.5));
  float knee = max(of_fill(abs(p.y - 1.86) - 0.022), of_fill(abs(p.y - 1.99) - 0.01));
  float waist = of_fill(abs(p.y - 3.86) - 0.02);
  ofMaskA = max(lines, m); ofMaskB = max(knee, waist);
  vec3 c = ${v3(0x14161d)} * (0.85 + hd_noise(p * 40.0) * 0.2);
  c = mix(c, ${v3(0x2ff3ff)} * 0.25, ofMaskA);
  c = mix(c, ${v3(0xff2fb4)} * 0.25, ofMaskB);
  return c;
}
vec3 of_emit(vec3 p, vec3 n) {
  float pulse = 0.5 + 0.5 * sin(uOutfitT * 3.0 + p.y * 6.0);
  return ${v3(0x2ff3ff)} * ofMaskA * (0.6 + pulse * 1.4) + ${v3(0xff2fb4)} * ofMaskB * 1.6;
}
float of_height(vec3 p, vec3 n) { return of_cloth(p, n) * 0.5 + ofMaskA * 1.5; }`,
  },
  // ── 신성 ──
  galaxyShirt: {
    roughness: 0.6,
    envI: 0.2,
    glsl: `
vec3 ofNeb = vec3(0.0);
vec3 of_albedo(vec3 p, vec3 n) {
  vec3 q = p * 1.8 + vec3(0.0, -uOutfitT * 0.04, uOutfitT * 0.02);
  float a = of_fbm(q * 1.6);
  float b = of_fbm(q * 2.7 + 9.0);
  vec3 c = mix(${v3(0x05061a)}, ${v3(0x1b2a78)}, smoothstep(0.3, 0.7, a));
  c = mix(c, ${v3(0x5a1f9a)}, smoothstep(0.5, 0.78, b) * 0.85);
  c = mix(c, ${v3(0xd0459a)}, smoothstep(0.6, 0.85, a * b * 1.9) * 0.75);
  float lane = exp(-pow(dot(p - vec3(0.0, 4.6, 0.0), normalize(vec3(0.75, 1.0, 0.25))) / 0.16, 2.0));
  c = mix(c, ${v3(0xbfd6ff)}, lane * smoothstep(0.35, 0.7, of_fbm(q * 5.0 + 3.0)) * 0.55);
  ofMaskA = lane;
  ofNeb = c;
  return c;
}
vec3 of_emit(vec3 p, vec3 n) {
  vec3 f = fract(p * 60.0) - 0.5;
  float h = hd_hash(floor(p * 60.0));
  float tw = 0.55 + 0.45 * sin(uOutfitT * 3.0 + h * 50.0);
  float small = step(0.965, h) * smoothstep(0.32, 0.05, length(f)) * tw;
  vec3 fb = fract(p * 16.0) - 0.5;
  float hb = hd_hash(floor(p * 16.0) + 17.0);
  float big = step(0.93, hb) * (smoothstep(0.17, 0.0, length(fb)) + smoothstep(0.035, 0.0, min(abs(fb.x), abs(fb.y))) * smoothstep(0.45, 0.0, length(fb)) * 0.7);
  big *= 0.6 + 0.4 * sin(uOutfitT * 2.0 + hb * 30.0);
  return ofNeb * 0.6 + vec3(0.95, 0.97, 1.2) * (small * 1.8 + big * 2.6) + ${v3(0xbfd6ff)} * ofMaskA * 0.2;
}
float of_height(vec3 p, vec3 n) { return of_cloth(p, n) * 0.4; }`,
  },
  lavaPants: {
    roughness: 0.9,
    strength: 1.4,
    glsl: `
${VORONOI}
vec3 of_albedo(vec3 p, vec3 n) {
  vec2 v = of_voronoi(p * 4.5);
  float gap = v.y - v.x;
  float crack = 1.0 - smoothstep(0.02, 0.1, gap);
  ofMaskA = crack;
  ofMaskB = 1.0 - smoothstep(0.9, 2.6, p.y);
  ofMaskC = smoothstep(0.0, 0.4, gap);
  vec3 rock = mix(${v3(0x141012)}, ${v3(0x3a2e2a)}, hd_noise(p * 12.0) * 0.7) * (0.7 + 0.3 * ofMaskC);
  return mix(rock, ${v3(0x5a1206)}, crack * 0.85);
}
vec3 of_emit(vec3 p, vec3 n) {
  float flow = hd_noise(p * 3.0 + vec3(0.0, -uOutfitT * 0.8, 0.0));
  float flicker = 0.75 + 0.25 * sin(uOutfitT * 5.0 + flow * 9.0);
  vec3 hot = mix(${v3(0xff3a08)}, ${v3(0xffd040)}, smoothstep(0.35, 0.8, flow));
  return hot * ofMaskA * (1.4 + ofMaskB * 1.6) * flicker + ${v3(0xff3a08)} * ofMaskB * 0.12 * (1.0 - ofMaskA);
}
float of_height(vec3 p, vec3 n) { return ofMaskC * 2.4 + hd_noise(p * 30.0) * 0.6; }`,
  },
  // ── 레전드 — 용비늘 한 벌 ──
  dragonArmor: {
    roughness: 0.34,
    metalness: 0.55,
    envI: 0.9,
    strength: 2.4,
    freq: 30,
    glsl: `
${SCALES}
vec3 ofScale = vec3(0.0);
vec3 of_albedo(vec3 p, vec3 n) {
  vec2 sq = of_wrap(p, n) * 7.5;
  ofScale = of_scaleAt(sq);
  // 멀어져 비늘이 픽셀보다 잘아지면 테 무늬를 평균색으로 녹인다(반짝이는 계단 현상 방지).
  ofMaskC = smoothstep(0.18, 0.5, length(fwidth(sq)));
  float rim = (1.0 - smoothstep(0.035, 0.085, ofScale.x)) * (1.0 - ofMaskC);
  float shade = smoothstep(-0.25, 0.4, ofScale.z);
  vec3 c = mix(mix(${v3(0x5a0b12)}, ${v3(0x9c1e1e)}, ofScale.y * 0.8) * (0.45 + 0.55 * shade), ${v3(0x8a2a1c)}, ofMaskC);
  float band = max(of_step(5.42, p.y) * (1.0 - smoothstep(0.4, 0.7, vHdArm)), 1.0 - of_step(3.86, p.y));
  float cuff = of_cuff(p, 0.1);
  float gold = max(max(rim, band), cuff);
  c = mix(c, ${v3(0xd9a43c)}, gold);
  ofMaskA = gold;
  ofMaskB = band + cuff;
  return c;
}
vec3 of_emit(vec3 p, vec3 n) {
  float seam = (1.0 - smoothstep(0.0, 0.025, ofScale.x)) * (1.0 - ofMaskB) * (1.0 - ofMaskC);
  float pulse = 0.55 + 0.45 * sin(uOutfitT * 2.2 + ofScale.y * 6.2832 + p.y * 3.0);
  return ${v3(0xff5a14)} * seam * pulse * 1.6;
}
float of_metal(vec3 p, vec3 n, float m) { return mix(m, 0.95, ofMaskA); }
float of_rough(vec3 p, vec3 n, float r) { return mix(r, 0.22, ofMaskA); }
float of_height(vec3 p, vec3 n) { return smoothstep(0.0, 0.16, ofScale.x) * (1.0 - ofMaskB) + ofMaskB * 0.5; }`,
  },
  dragonGreaves: {
    roughness: 0.34,
    metalness: 0.55,
    envI: 0.9,
    strength: 2.4,
    freq: 30,
    glsl: `
${SCALES}
vec3 ofScale = vec3(0.0);
vec3 of_albedo(vec3 p, vec3 n) {
  vec2 sq = of_wrap(p, n) * 7.5;
  ofScale = of_scaleAt(sq);
  // 멀어져 비늘이 픽셀보다 잘아지면 테 무늬를 평균색으로 녹인다(반짝이는 계단 현상 방지).
  ofMaskC = smoothstep(0.18, 0.5, length(fwidth(sq)));
  float rim = (1.0 - smoothstep(0.035, 0.085, ofScale.x)) * (1.0 - ofMaskC);
  float shade = smoothstep(-0.25, 0.4, ofScale.z);
  vec3 c = mix(mix(${v3(0x5a0b12)}, ${v3(0x9c1e1e)}, ofScale.y * 0.8) * (0.45 + 0.55 * shade), ${v3(0x8a2a1c)}, ofMaskC);
  float band = max(of_step(3.8, p.y), 1.0 - of_step(1.0, p.y));
  float gold = max(rim, band);
  c = mix(c, ${v3(0xd9a43c)}, gold);
  ofMaskA = gold;
  ofMaskB = band;
  return c;
}
vec3 of_emit(vec3 p, vec3 n) {
  float seam = (1.0 - smoothstep(0.0, 0.025, ofScale.x)) * (1.0 - ofMaskB) * (1.0 - ofMaskC);
  float pulse = 0.55 + 0.45 * sin(uOutfitT * 2.2 + ofScale.y * 6.2832 + p.y * 3.0);
  return ${v3(0xff5a14)} * seam * pulse * 1.6;
}
float of_metal(vec3 p, vec3 n, float m) { return mix(m, 0.95, ofMaskA); }
float of_rough(vec3 p, vec3 n, float r) { return mix(r, 0.22, ofMaskA); }
float of_height(vec3 p, vec3 n) { return smoothstep(0.0, 0.16, ofScale.x) * (1.0 - ofMaskB) + ofMaskB * 0.5; }`,
  },
};

// ── 얼굴 ─────────────────────────────────────────────────────────────────────
// 얼굴 꾸미기는 **다른 사람의 얼굴**이다(사용자 지적 — "얼굴 자체가 다른 인물 얼굴로 바뀐다고, 예쁜 얼굴, 남성 얼굴 등등"). 사람마다:
//   shape  얼굴 모양 — 꼭짓점 셰이더가 머리 모양을 다듬는다(턱 폭 · 턱끝 · 눈썹뼈 · 코 크기 · 입술 · 눈매 · 광대 · 얼굴 길이).
//   skin   피부색과 화장 · 수염 — 입술 · 눈썹 · 아이라인 · 눈두덩 · 볼 · 수염을 그 사람에 맞게 새로 그린다(기본 얼굴의 꼭짓점 색은 안 쓴다).
//   hair   머리 모양(humanShapes.js의 HAIR_STYLES — 깎아 둔 머리를 갈아 끼운다)과 색
//   eyes   눈동자 색(과 빛), eyeScale 눈알 크기
// 좌표는 o = of_face(p)(키우기 전 실제 치수의 얼굴 좌표 — 눈 (±0.115, 6.0, −0.272), 입 y 5.77, 눈썹 y 6.06, 턱끝 y 5.63).
const fl = (x) => Number(x).toFixed(4);
// 얼굴 모양 — [턱 폭, 턱끝, 눈썹뼈, 코] · [입술, 눈매, 광대, 얼굴 길이]. 0이 기본 얼굴, 여성적인 얼굴은 대체로 음수 · 양수가 섞인다.
// 여성 얼굴의 기본 모양(사용자 요청 — "여자는 더 예쁘고 귀엽게") — 동글동글한 U자 턱선과 도톰한 볼, 작은 턱끝 · 단추 같은 작은 코,
// 평평한 눈썹뼈, 작고 도톰한 입술, 큰 눈매와 애교살, 짧은 아래 얼굴. 세 번째 줄은 [둥근 얼굴, 애교살].
const FEMININE = [[0, -0.2, -0.85, -0.42], [0.12, 0.34, 0.5, -0.02], [1, 1]];
const shapeVertex = (a, b, c = [0, 0, 0, 0]) =>
  `transformed = of_unface(of_shape(of_face(position), vec4(${a.map(fl).join(", ")}), vec4(${b.map(fl).join(", ")}), vec4(${[...c, 0, 0, 0, 0].slice(0, 4).map(fl).join(", ")})));`;

function personSkin(o) {
  const glsl = `
vec3 of_albedo(vec3 p, vec3 n) {
  vec3 o = of_face(p);
  vec3 c = of_skinTone(p, ${v3(o.tone)});
  c *= 1.0 - of_shadow(o) * 0.12;
  c = mix(c, ${v3(o.blush?.color ?? 0xe08a78)}, of_blush(o) * ${fl(o.blush?.a ?? 0.14)});
  ${o.shadow ? `c = mix(c, ${v3(o.shadow.color)}, of_shadow(o) * ${fl(o.shadow.a)});` : ""}
  ${o.stubble ? `c = mix(c, c * ${v3(o.stubble.color ?? 0xb8b8c4)}, of_stubble(o) * ${fl(o.stubble.a)});` : ""}
  ${o.beard ? `float bd = ${o.beard.mustache ? "of_mustache(o)" : "of_beard(o)"}; ofMaskA = bd; c = mix(c, mix(${v3(o.beard.dark)}, ${v3(o.beard.light)}, of_strand(o)), bd * 0.92);` : ""}
  float lip = of_lips(o, ${fl(o.lips.full ?? 1)}, ${fl(o.lips.width ?? 0.062)});
  ofMaskB = lip;
  c = mix(c, ${v3(o.lips.color)}, lip * ${fl(o.lips.a ?? 0.6)});
  ${o.lips.inner ? `c = mix(c, ${v3(o.lips.inner)}, of_lips(o, ${fl((o.lips.full ?? 1) * 0.55)}, ${fl((o.lips.width ?? 0.062) * 0.7)}) * 0.7);` : ""}
  ${o.lips.shine ? `c = mix(c, vec3(1.0), exp(-pow(o.x / 0.014, 2.0) - pow((o.y - 5.757) / 0.004, 2.0)) * step(o.z, -0.3) * ${fl(o.lips.shine)});` : ""}
  c = mix(c, c * 0.5, of_mouthLine(o, ${fl(o.lips.width ?? 0.062)}));
  ${o.aegyo ? `c = mix(c, c * 1.1 + ${v3(0x101008)}, of_aegyo(o) * ${fl(o.aegyo)});` : ""}
  c = mix(c, ${v3(o.brows.color)}, of_brows(o, ${fl(o.brows.thick)}, ${fl(o.brows.arch)}, ${fl(o.brows.lift ?? 0)}) * 0.95);
  c = mix(c, ${v3(o.lash?.color ?? 0x120c0a)}, of_lash(o, ${fl(o.lash?.thick ?? 0.005)}, ${fl(o.lash?.wing ?? 0)}));
  ${o.lash?.lower ? `c = mix(c, ${v3(o.lash?.color ?? 0x120c0a)}, of_lowerLash(o, ${fl(o.lash.lower)}) * 0.55);` : ""}
  ${o.extra ?? ""}
  return c;
}
float of_rough(vec3 p, vec3 n, float r) { return mix(${o.beard ? "mix(r, 0.85, ofMaskA)" : "r"}, ${fl(o.lips.gloss ?? 0.45)}, ofMaskB); }
${o.beard ? "float of_height(vec3 p, vec3 n) { vec3 o = of_face(p); return of_skinBump(p) * (1.0 - ofMaskA) + ofMaskA * of_strand(o) * 5.0; }" : ""}
${o.smooth ? `float of_height(vec3 p, vec3 n) { return of_skinBump(p) * ${fl(1 - o.smooth)}; }` : ""}
${o.emit ?? ""}
`;
  return skinLook(glsl, { vertex: shapeVertex(o.shape[0], o.shape[1], o.shape[2]), roughness: o.roughness, envI: o.envI, sheen: o.sheen, params: o.params });
}

const skinLook = (glsl, o = {}) => ({
  physical: true,
  roughness: o.roughness ?? 0.5,
  envI: o.envI ?? 0.22,
  strength: o.strength ?? 0.35,
  freq: 160,
  vertex: o.vertex,
  params: { sheen: 0.35, sheenRoughness: 0.55, sheenColor: new THREE.Color(o.sheen ?? 0xffb8a0), ...(o.params ?? {}) },
  glsl: `${glsl}\n${glsl.includes("of_height(vec3 p, vec3 n") ? "" : "float of_height(vec3 p, vec3 n) { return of_skinBump(p); }"}`,
});
const hairLook = (hex, extra = "", o = {}) => ({
  roughness: o.roughness ?? 0.66,
  envI: o.envI ?? 0.3,
  strength: 2.2,
  freq: 120,
  glsl: `
vec3 of_albedo(vec3 p, vec3 n) {
  float v = hd_noise(vec3(p.x * 200.0, p.y * 50.0, p.z * 200.0));
  return ${v3(hex)} * (0.75 + v * 0.5);
}
float of_height(vec3 p, vec3 n) {
  vec3 q = vec3(p.x * 240.0, p.y * 60.0 + p.z * 40.0, p.z * 240.0);
  return hd_noise(q) + hd_noise(q * 2.3) * 0.5;
}
${extra}`,
});

const FACE_LOOKS = {
  // ── 희귀 ──
  // 단정한 남성 — 옆 가르마, 각진 턱, 옅은 수염 자국.
  cleanMan: {
    skin: personSkin({
      tone: 0xd6a07c, shape: [[0.02, 0.15, 0.3, -0.05], [0, 0.05, 0.1, -0.01], [0.6, 0]],
      stubble: { a: 0.32 }, brows: { color: 0x1e140e, thick: 0.017, arch: 0.012 }, lash: { thick: 0.004 },
      lips: { color: 0xb07468, a: 0.4 },
    }),
    hair: { style: "sidePart", look: hairLook(0x2a1c12) },
    eyes: { iris: ["#1a0f08", "#5b3a1e", "#2e1d10"] },
  },
  // 단발 여성 — 턱선까지 오는 단발과 앞머리, 갸름한 턱, 은은한 분홍 입술과 볼.
  bobGirl: {
    skin: personSkin({
      tone: 0xf0c9ae, shape: FEMININE,
      brows: { color: 0x4a3020, thick: 0.013, arch: 0.014, lift: 0.004 }, lash: { thick: 0.0072, wing: 0.004, lower: 0.004 },
      blush: { color: 0xff9aa8, a: 0.36 }, shadow: { color: 0xd89a8a, a: 0.2 }, aegyo: 0.6, smooth: 0.5,
      lips: { color: 0xf07a84, inner: 0xd0485a, a: 0.85, full: 1.05, width: 0.058, gloss: 0.18, shine: 0.35 },
    }),
    hair: { style: "bob", look: hairLook(0x4a2c1a) },
    eyes: { iris: ["#1c0e06", "#7a4a26", "#3a2412"], big: true },
    eyeScale: 1.15,
  },
  // 턱수염 남성 — 짧은 머리, 굵은 눈썹, 구레나룻부터 턱까지 덮는 수염.
  beardMan: {
    skin: personSkin({
      tone: 0xc8946e, shape: [[0.04, 0.25, 0.5, 0.0], [0, 0, 0.1, 0.0], [0.5, 0]],
      beard: { dark: 0x1e130c, light: 0x4a301c }, brows: { color: 0x1a110b, thick: 0.019, arch: 0.01 }, lash: { thick: 0.004 },
      lips: { color: 0xa06a5c, a: 0.4 },
    }),
    hair: { style: null, look: hairLook(0x22160e) },
  },
  // ── 초희귀 ──
  // 포니테일 여성 — 높이 묶은 꿀빛 금발, 푸른 눈, 맑은 화장.
  ponyGirl: {
    skin: personSkin({
      tone: 0xf6d6c0, shape: FEMININE,
      brows: { color: 0x9a7448, thick: 0.013, arch: 0.016, lift: 0.004 }, lash: { color: 0x2a1a10, thick: 0.0072, wing: 0.003, lower: 0.004 },
      blush: { color: 0xffa0a8, a: 0.38 }, aegyo: 0.6, smooth: 0.5,
      lips: { color: 0xff8a90, inner: 0xe0566a, a: 0.85, full: 1.05, width: 0.058, gloss: 0.15, shine: 0.4 },
    }),
    hair: { style: "pony", look: hairLook(0xdcb86e, "", { roughness: 0.55 }) },
    eyes: { iris: ["#0c2240", "#5aa0e8", "#1f5aa0"], big: true },
    eyeScale: 1.15,
  },
  // 꽃미남 — 눈썹까지 내린 앞머리, 매끈한 피부, 옅은 아이라인.
  prettyBoy: {
    skin: personSkin({
      tone: 0xf3d2bc, shape: [[-0.04, -0.1, -0.4, -0.2], [0.2, 0.18, 0.3, -0.03], [0.85, 0.5]], smooth: 0.4,
      brows: { color: 0x2a2220, thick: 0.013, arch: 0.008 }, lash: { thick: 0.0055, wing: 0.003 },
      blush: { a: 0.12 }, lips: { color: 0xd08880, a: 0.55, gloss: 0.35 },
    }),
    hair: { style: "fringe", look: hairLook(0x8a7a6e, "", { roughness: 0.6 }) },
    eyes: { iris: ["#140e0a", "#5a4636", "#2a2018"], big: true },
    eyeScale: 1.08,
  },
  // ── 영웅 ──
  // 긴 생머리 미녀 — 등까지 오는 검은 생머리(가운데 가르마), 날개 아이라인, 붉은 입술.
  longHairBeauty: {
    skin: personSkin({
      tone: 0xf4d3bf, shape: FEMININE,
      brows: { color: 0x2a1c16, thick: 0.013, arch: 0.02, lift: 0.006 }, lash: { color: 0x0a0606, thick: 0.009, wing: 0.016, lower: 0.004 },
      shadow: { color: 0xb07888, a: 0.3 }, blush: { color: 0xff98a6, a: 0.3 }, aegyo: 0.5, smooth: 0.5,
      lips: { color: 0xd0203a, inner: 0x98101e, a: 0.9, full: 1.05, width: 0.0582, gloss: 0.12, shine: 0.4 },
    }),
    hair: { style: "long", look: hairLook(0x0e0b0a, "", { roughness: 0.45, envI: 0.45 }) },
    eyes: { iris: ["#100804", "#5a3418", "#1c1008"], big: true },
    eyeScale: 1.15,
  },
  // 은발 신사 — 넘겨 빗은 은발, 다듬은 콧수염, 깊은 눈매와 이마 주름.
  silverGentleman: {
    skin: personSkin({
      tone: 0xd9a888, shape: [[0.04, 0.25, 0.45, 0.05], [-0.1, 0, 0.2, 0.02], [0.45, 0]],
      stubble: { color: 0xc8c8cc, a: 0.25 }, beard: { mustache: true, dark: 0x8a8884, light: 0xd8d8d4 },
      brows: { color: 0x9a9894, thick: 0.018, arch: 0.012 }, lash: { thick: 0.004 },
      lips: { color: 0xa87060, a: 0.35 },
      extra: `
  float wr = 0.0;
  for (int i = 0; i < 3; i++) wr = max(wr, smoothstep(0.003, 0.0, abs(o.y - 6.13 - float(i) * 0.03 + o.x * o.x * 0.6)) * step(abs(o.x), 0.13));
  c *= 1.0 - wr * 0.18 * step(o.z, -0.2);`,
    }),
    hair: { style: "slick", look: hairLook(0xc9c9c6, "", { roughness: 0.5, envI: 0.45 }) },
    eyes: { iris: ["#141e28", "#7a9ab8", "#3a5470"] },
  },
  // ── 신성 ──
  // 아이돌 스타 — 파스텔 분홍 웨이브, 반짝이 눈두덩과 별 스티커, 촉촉한 분홍 입술, 반짝이는 눈.
  idolStar: {
    skin: personSkin({
      tone: 0xf8dccb, shape: [[0, -0.25, -0.9, -0.45], [0.14, 0.38, 0.55, -0.03], [1, 1]],
      brows: { color: 0x7a5a60, thick: 0.012, arch: 0.016, lift: 0.004 }, lash: { color: 0x1a0c14, thick: 0.0085, wing: 0.008, lower: 0.0045 },
      shadow: { color: 0xf0a0c0, a: 0.45 }, blush: { color: 0xff9ab0, a: 0.4 }, aegyo: 0.75, smooth: 0.6,
      lips: { color: 0xff7aa6, inner: 0xe8407a, a: 0.9, full: 1.05, width: 0.058, gloss: 0.08, shine: 0.5 },
      extra: `
  vec3 gq = o * 260.0;
  float gh = hd_hash(floor(gq));
  ofMaskC = step(0.86, gh) * smoothstep(0.35, 0.1, length(fract(gq) - 0.5)) * of_shadow(o);
  vec2 sp = vec2(o.x + 0.165, o.y - 5.92);
  float star = 1.0 - smoothstep(0.0, 0.002, max(abs(sp.x) + abs(sp.y) * 0.45, abs(sp.y) + abs(sp.x) * 0.45) - 0.011);
  ofV.x = star * step(o.z, -0.15);
  c = mix(c, ${v3(0xffe28a)}, ofV.x);`,
      emit: `vec3 of_emit(vec3 p, vec3 n) { return ${v3(0xffd6f0)} * ofMaskC * (1.5 + sin(uOutfitT * 6.0 + p.x * 300.0)) + ${v3(0xffd060)} * ofV.x * 0.6; }`,
    }),
    hair: {
      style: "wavy",
      look: hairLook(0xf4a6c8, `vec3 of_emit(vec3 p, vec3 n) { float v = hd_hash(floor(p * 220.0)); return ${v3(0xffe0f0)} * step(0.992, v) * (0.8 + 0.6 * sin(uOutfitT * 4.0 + v * 60.0)); }`, { roughness: 0.42, envI: 0.5 }),
    },
    eyes: { iris: ["#2a1030", "#c87ae8", "#6a2a9a"], glow: 0.35, big: true },
    eyeScale: 1.18,
  },
  // ── 얼티밋 ──
  // 달의 여신 — 은은히 빛나는 진주빛 피부, 이마의 은빛 초승달과 볼의 별자리, 흐르듯 빛나는 은빛 긴 머리, 푸른 은빛 눈.
  // 머리 뒤에 초승달 후광이 뜨고 작은 별들이 머리 둘레를 돈다.
  moonGoddess: {
    skin: personSkin({
      tone: 0xf3f0fb, shape: FEMININE,
      brows: { color: 0xc8d0e8, thick: 0.012, arch: 0.018, lift: 0.006 }, lash: { color: 0x7080b8, thick: 0.0085, wing: 0.01, lower: 0.004 },
      shadow: { color: 0x9fb0e8, a: 0.38 }, blush: { color: 0xf0c0e0, a: 0.28 }, aegyo: 0.5, smooth: 0.6,
      lips: { color: 0xe0a8d0, inner: 0xb878b0, a: 0.8, full: 1.05, width: 0.058, gloss: 0.1, shine: 0.45 },
      roughness: 0.34, envI: 0.5, sheen: 0xc8d4ff, params: { iridescence: 0.6, iridescenceIOR: 1.4, clearcoat: 0.4, clearcoatRoughness: 0.2 },
      extra: `
  vec2 m = vec2(o.x, o.y - 6.14);
  float moon = of_fill(max(length(m) - 0.032, -(length(m - vec2(0.014, 0.009)) - 0.027))) * step(o.z, -0.2);
  vec2 q = vec2(abs(o.x), o.y);
  vec2 s0 = vec2(0.1, 5.935), s1 = vec2(0.15, 5.905), s2 = vec2(0.18, 5.945), s3 = vec2(0.135, 5.865);
  float stars = of_fill(min(min(length(q - s0), length(q - s1)), min(length(q - s2), length(q - s3))) - 0.0055);
  float link = of_fill(min(min(of_seg(q, s0, s1), of_seg(q, s1, s2)), of_seg(q, s1, s3)) - 0.001) * 0.6;
  ofMaskC = moon;
  ofV.x = max(stars, link) * step(o.z, -0.12);
  c = mix(c, ${v3(0xdfe6ff)}, max(moon, ofV.x));`,
      emit: `vec3 of_emit(vec3 p, vec3 n) {
  float t = uOutfitT;
  return ${v3(0xc8d8ff)} * (ofMaskC * (1.6 + 0.4 * sin(t * 1.6)) + ofV.x * (1.1 + 0.5 * sin(t * 2.3 + of_face(p).x * 30.0))) + ${v3(0x8fa8ff)} * 0.035;
}`,
    }),
    hair: {
      style: "long",
      look: hairLook(0xe4eaff, `vec3 of_emit(vec3 p, vec3 n) { float v = hd_noise(vec3(p.x * 120.0, p.y * 30.0 - uOutfitT * 0.6, p.z * 120.0)); return ${v3(0x9fb8ff)} * smoothstep(0.55, 0.85, v) * 0.9; }`, { roughness: 0.38, envI: 0.6 }),
    },
    eyes: { sclera: "#eef2ff", iris: ["#ffffff", "#9fc4ff", "#5a7ad8"], pupil: "#dfe9ff", glow: 1.6, big: true },
    eyeScale: 1.14,
  },
};

// 눈알 그림 — humanModel.js의 홍채 그림과 같은 틀(128px, 가운데 반지름 29의 홍채). glow면 홍채만 빛나는 그림도 만든다.
const _eyeMats = new Map();
function eyeMaterial(spec) {
  const key = JSON.stringify(spec);
  if (_eyeMats.has(key)) return _eyeMats.get(key);
  const paint = (ctx, lit) => {
    ctx.fillStyle = lit ? "#000" : spec.sclera ?? "#ece7df";
    ctx.fillRect(0, 0, 128, 128);
    if (!lit) {
      const sh = ctx.createRadialGradient(64, 64, 40, 64, 64, 64);
      sh.addColorStop(0, "rgba(0,0,0,0)");
      sh.addColorStop(1, "rgba(90,60,50,0.35)");
      ctx.fillStyle = sh;
      ctx.fillRect(0, 0, 128, 128);
    }
    const [a, b, c] = spec.iris;
    // big — 귀여운 얼굴의 큰 눈동자(홍채 반지름 29 → 34, 반짝임 둘).
    const R = spec.big ? 34 : 29;
    const grd = ctx.createRadialGradient(64, 64, 6, 64, 64, R);
    grd.addColorStop(0, a);
    grd.addColorStop(0.5, b);
    grd.addColorStop(0.88, c);
    grd.addColorStop(1, lit ? c : "#1a120b");
    ctx.fillStyle = grd;
    ctx.beginPath();
    ctx.arc(64, 64, R, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = lit ? "#000" : spec.pupil ?? "#050403";
    ctx.beginPath();
    if (spec.slit) ctx.ellipse(64, 64, 4, 22, 0, 0, Math.PI * 2);
    else ctx.arc(64, 64, spec.big ? 11 : 10, 0, Math.PI * 2);
    ctx.fill();
    if (!lit) {
      ctx.fillStyle = "rgba(255,255,255,0.9)"; // 눈의 반짝임
      ctx.beginPath();
      ctx.arc(spec.big ? 54 : 56, spec.big ? 53 : 56, spec.big ? 6 : 4, 0, Math.PI * 2);
      ctx.fill();
      if (spec.big) {
        ctx.fillStyle = "rgba(255,255,255,0.7)";
        ctx.beginPath();
        ctx.arc(74, 75, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  };
  const map = canvasTexture(128, 128, (ctx) => paint(ctx, false));
  const m = new THREE.MeshPhysicalMaterial({
    map, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.04, envMap: humanEnvMap(), envMapIntensity: 0.8,
  });
  if (spec.glow) {
    m.emissive = new THREE.Color(0xffffff);
    m.emissiveMap = canvasTexture(128, 128, (ctx) => paint(ctx, true));
    m.emissiveIntensity = spec.glow;
  }
  _eyeMats.set(key, m);
  return m;
}

// ── 재질 만들기 ────────────────────────────────────────────────────────────────
const _materials = new Map();

function outfitMaterial(id, look) {
  if (_materials.has(id)) return _materials.get(id);
  const physical = !!look.physical;
  const Mat = physical ? THREE.MeshPhysicalMaterial : THREE.MeshStandardMaterial;
  const m = new Mat({
    color: 0xffffff,
    roughness: look.roughness ?? 0.86,
    metalness: look.metalness ?? 0,
    envMap: humanEnvMap(),
    envMapIntensity: look.envI ?? 0.14,
    ...(look.params ?? {}),
  });
  const transparent = !!look.transparent;
  if (transparent) Object.assign(m, { transparent: true, depthWrite: false });
  const g = look.glsl;
  const has = (name) => g.includes(`${name}(vec3 p, vec3 n`);
  const strength = (look.strength ?? 0.9) * 0.004;
  const freq = look.freq ?? 60;
  const defaults =
    (has("of_height") ? "" : "float of_height(vec3 p, vec3 n) { return of_cloth(p, n); }\n");
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uOutfitT = OUTFIT_TIME;
    sh.uniforms.uWristL = WRIST_L;
    sh.uniforms.uWristR = WRIST_R;
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", `#include <common>\n${VARYINGS}\n${VERTEX_FACE}`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>\n${ARM_WEIGHTS}\n${look.vertex ?? ""}`);
    let fs = sh.fragmentShader
      .replace("#include <common>", `#include <common>\n${VARYINGS}\n${COMMON}\n${g}\n${defaults}`)
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>\n#ifdef USE_COLOR\nofVCol = vColor.rgb;\n#endif\ndiffuseColor.rgb = of_albedo(vHdPos, normalize(vHdNrm));${transparent ? "\ndiffuseColor.a *= ofAlpha;\nif (diffuseColor.a < 0.01) discard;" : ""}`,
      )
      .replace(
        "#include <normal_fragment_maps>",
        `#include <normal_fragment_maps>
{
  float ofH = of_height(vHdPos, normalize(vHdNrm));
  float ofFade = 1.0 - smoothstep(0.35, 1.0, length(fwidth(vHdPos)) * ${freq.toFixed(1)});
  vec2 ofD = vec2(dFdx(ofH), dFdy(ofH)) * ${strength.toFixed(5)} * ofFade;
  normal = hd_perturb(-vViewPosition, normal, ofD, faceDirection);
}`,
      );
    if (has("of_keep")) fs = fs.replace("#include <clipping_planes_fragment>", "#include <clipping_planes_fragment>\nif (of_keep(vHdPos, normalize(vHdNrm)) < 0.0) discard;");
    if (has("of_rough")) fs = fs.replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = of_rough(vHdPos, normalize(vHdNrm), roughnessFactor);");
    if (has("of_metal")) fs = fs.replace("#include <metalnessmap_fragment>", "#include <metalnessmap_fragment>\nmetalnessFactor = of_metal(vHdPos, normalize(vHdNrm), metalnessFactor);");
    if (has("of_emit")) fs = fs.replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += of_emit(vHdPos, normalize(vHdNrm));");
    sh.fragmentShader = fs;
  };
  m.customProgramCacheKey = () => `outfit-${id}`;
  _materials.set(id, m);
  return m;
}

// ── 장식(머리 · 뼈에 매다는 것) ─────────────────────────────────────────────────
// 모두 그 뼈의 바인드 좌표(뼈 원점 기준, 정면 −z)로 만든다. 머리뼈 원점은 목 뿌리(몸 좌표 (0, 5.4, 0.05))이고,
// 눈은 머리뼈 좌표로 (±0.145, 0.709, −0.382) 근처다.
const std = (o) => new THREE.MeshStandardMaterial({ envMap: humanEnvMap(), envMapIntensity: 0.6, ...o });
const phys = (o) => new THREE.MeshPhysicalMaterial({ envMap: humanEnvMap(), envMapIntensity: 1, ...o });
const mesh = (geo, mat, pos, rot, scale) => {
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = true;
  if (pos) m.position.set(...pos);
  if (rot) m.rotation.set(...rot);
  if (scale) (typeof scale === "number" ? m.scale.setScalar(scale) : m.scale.set(...scale));
  return m;
};

function canvasTexture(w, h, draw, srgb = true) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// 끝으로 갈수록 가늘어지는 굽은 관(뿔) — curve를 따라 반지름 r0 → r1.
function taperedTube(curve, r0, r1, seg = 24, radial = 12) {
  const frames = curve.computeFrenetFrames(seg, false);
  const pos = [];
  const idx = [];
  for (let i = 0; i <= seg; i++) {
    const t = i / seg;
    const p = curve.getPointAt(t);
    const r = r0 + (r1 - r0) * t ** 0.8;
    for (let j = 0; j <= radial; j++) {
      const a = (j / radial) * Math.PI * 2;
      const nx = frames.normals[i].x * Math.cos(a) + frames.binormals[i].x * Math.sin(a);
      const ny = frames.normals[i].y * Math.cos(a) + frames.binormals[i].y * Math.sin(a);
      const nz = frames.normals[i].z * Math.cos(a) + frames.binormals[i].z * Math.sin(a);
      pos.push(p.x + nx * r, p.y + ny * r, p.z + nz * r);
    }
  }
  for (let i = 0; i < seg; i++) {
    for (let j = 0; j < radial; j++) {
      const a = i * (radial + 1) + j;
      const b = a + radial + 1;
      idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

const _props = new Map();
// 아이템 id → [{ bone, object }] 원본(사람마다 clone). 이름이 tick인 것은 시간에 따라 움직인다(TICKS).
function propsFor(id) {
  if (_props.has(id)) return _props.get(id);
  const build = PROP_BUILDERS[id];
  const list = build ? build() : [];
  _props.set(id, list);
  return list;
}

const PROP_BUILDERS = {
  // 달의 여신 — 초승달 후광과 머리 둘레를 도는 별.
  moonGoddess() {
    const g = new THREE.Group();
    // 초승달 후광 — 머리 뒤에 떠서 천천히 흔들린다.
    const halo = new THREE.Group();
    halo.name = "tick:moonHalo";
    halo.position.set(0, 0.78, 0.52);
    const crescent = new THREE.Shape();
    crescent.absarc(0, 0, 0.5, 0, Math.PI * 2, false);
    const hole = new THREE.Path();
    hole.absarc(0.1, 0.06, 0.46, 0, Math.PI * 2, true);
    crescent.holes.push(hole);
    const cm = mesh(new THREE.ShapeGeometry(crescent, 96), new THREE.MeshBasicMaterial({ color: 0xfff1c4, side: THREE.DoubleSide }));
    cm.castShadow = false;
    halo.add(cm);
    const glowTex = canvasTexture(128, 128, (ctx, w, h) => {
      const grd = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
      grd.addColorStop(0, "rgba(255,240,200,0.55)");
      grd.addColorStop(0.45, "rgba(170,200,255,0.18)");
      grd.addColorStop(1, "rgba(170,200,255,0)");
      ctx.fillStyle = grd;
      ctx.fillRect(0, 0, w, h);
    });
    const glow = new THREE.Mesh(
      new THREE.PlaneGeometry(1.4, 1.4),
      new THREE.MeshBasicMaterial({ map: glowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }),
    );
    glow.position.z = 0.02;
    halo.add(glow);
    g.add(halo);
    // 머리 둘레를 도는 작은 별 다섯.
    const stars = new THREE.Group();
    stars.name = "tick:moonStars";
    stars.position.set(0, 0.8, -0.02);
    stars.rotation.x = 0.35;
    const starGeo = new THREE.OctahedronGeometry(0.03, 0);
    const starMat = new THREE.MeshBasicMaterial({ color: 0xe9f1ff });
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const st = mesh(starGeo, starMat, [Math.cos(a) * 0.62, Math.sin(a * 2) * 0.04, Math.sin(a) * 0.62], null, [0.7, 1.4, 0.7]);
      st.castShadow = false;
      stars.add(st);
    }
    g.add(stars);
    return [{ bone: "head", object: g }];
  },

  tuxedo() {
    // 나비넥타이 — 깃 앞에 단다.
    const satin = std({ color: 0x0d0d10, roughness: 0.3, metalness: 0.1 });
    const g = new THREE.Group();
    g.position.set(0, 1.05, -0.255);
    g.rotation.x = -0.18;
    for (const s of [-1, 1]) {
      const wing = mesh(new THREE.ConeGeometry(0.055, 0.12, 4, 1), satin, [s * 0.06, 0, 0], [0, 0, s * Math.PI / 2], [1, 1, 0.45]);
      g.add(wing);
    }
    g.add(mesh(new THREE.BoxGeometry(0.035, 0.045, 0.03), satin));
    return [{ bone: "chest", object: g }];
  },

  dragonArmor() {
    const crimson = std({ color: 0x7a1218, metalness: 0.6, roughness: 0.3, envMapIntensity: 1 });
    const gold = std({ color: 0xd9a43c, metalness: 0.95, roughness: 0.22, envMapIntensity: 1.2 });
    const out = [];
    // 어깨 갑옷 — 위팔뼈(어깨 관절)에 단다. 겹친 판 세 장, 금 테.
    for (const s of ["L", "R"]) {
      const sx = s === "R" ? 1 : -1;
      const g = new THREE.Group();
      g.position.set(sx * 0.05, 0.06, 0);
      for (let i = 0; i < 3; i++) {
        const r = 0.27 - i * 0.03;
        const cap = Math.PI * 0.42;
        const holder = new THREE.Group();
        holder.position.set(sx * i * 0.03, -i * 0.07, 0);
        holder.rotation.z = sx * -0.55;
        holder.add(mesh(new THREE.SphereGeometry(r, 24, 12, 0, Math.PI * 2, 0, cap), crimson, null, null, [1, 0.7, 1.05]));
        holder.add(mesh(new THREE.TorusGeometry(r * Math.sin(cap), 0.012, 6, 40), gold, [0, r * Math.cos(cap) * 0.7, 0], [Math.PI / 2, 0, 0], [1, 1.05, 1]));
        g.add(holder);
      }
      out.push({ bone: `upperArm${s}`, object: g });
    }
    // 금 목가리개와 그 앞의 용 눈 보석 — 총을 든 팔에 가슴이 가려도 목 언저리는 늘 보인다. 보석은 숨 쉬듯 빛난다.
    const gem = new THREE.Group();
    gem.position.set(0, 1.0, -0.02);
    gem.add(mesh(new THREE.TorusGeometry(0.3, 0.035, 10, 48), gold, null, [Math.PI / 2 + 0.12, 0, 0], [1.12, 1, 0.92]));
    const eye = new THREE.Group();
    eye.position.set(0, -0.05, -0.29);
    eye.add(mesh(new THREE.TorusGeometry(0.045, 0.013, 8, 24), gold));
    const core = mesh(new THREE.OctahedronGeometry(0.04, 1), new THREE.MeshStandardMaterial({ color: 0x4a0606, emissive: 0xff3a10, emissiveIntensity: 1.4, metalness: 0.2, roughness: 0.15 }), null, null, [1, 1.25, 0.55]);
    core.name = "tick:dragonGem";
    eye.add(core);
    gem.add(eye);
    out.push({ bone: "chest", object: gem });
    return out;
  },

  dragonGreaves() {
    const gold = std({ color: 0xd9a43c, metalness: 0.95, roughness: 0.22, envMapIntensity: 1.2 });
    const crimson = std({ color: 0x7a1218, metalness: 0.6, roughness: 0.3, envMapIntensity: 1 });
    const out = [];
    for (const s of ["L", "R"]) {
      const g = new THREE.Group();
      g.position.set(0, 0.02, -0.2);
      g.add(mesh(new THREE.SphereGeometry(0.16, 24, 14, Math.PI * 0.15, Math.PI * 0.7, 0.15, Math.PI * 0.7), gold, null, [0, Math.PI, 0], [1, 1.15, 0.75]));
      g.add(mesh(new THREE.SphereGeometry(0.11, 20, 12, Math.PI * 0.2, Math.PI * 0.6, 0.3, Math.PI * 0.5), crimson, [0, 0, -0.012], [0, Math.PI, 0], [1, 1.15, 0.75]));
      const ember = mesh(new THREE.OctahedronGeometry(0.03, 1), new THREE.MeshStandardMaterial({ color: 0x4a0606, emissive: 0xff3a10, emissiveIntensity: 1.4 }), [0, 0.0, -0.13], null, [1, 1.2, 0.6]);
      ember.name = "tick:dragonGem";
      g.add(ember);
      g.add(mesh(new THREE.ConeGeometry(0.03, 0.1, 6), gold, [0, 0.17, -0.06], [-0.5, 0, 0]));
      out.push({ bone: `shin${s}`, object: g });
    }
    return out;
  },
};

// 시간에 따라 움직이는 장식(이름이 "tick:..."인 것).
const TICKS = {
  moonHalo(o, t) {
    o.rotation.z = -0.5 + Math.sin(t * 0.6) * 0.12;
    o.position.y = 0.78 + Math.sin(t * 1.1) * 0.02;
  },
  moonStars(o, t) {
    o.rotation.y = t * 0.7;
    for (const [i, s] of o.children.entries()) s.rotation.y = t * 2 + i;
  },
  dragonGem(o, t) {
    o.material.emissiveIntensity = 1.1 + Math.sin(t * 2.2) * 0.5;
  },
};

// ── 입히기 ─────────────────────────────────────────────────────────────────────
// ctx: { lods: { shirt, pants, head, hair, vest, kneePads }, eyes: [왼눈, 오른눈], parts(깎아 둔 지오메트리), bone, mats }
// 돌려주는 것: 이번에 매단 것들(다음에 갈아입을 때 떼고, 움직이는 것은 tickOutfit이 돌린다).
export function dressOutfit(ctx, outfit, prev = []) {
  for (const o of prev) o.removeFromParent();
  const added = [];
  const { lods, bone, mats } = ctx;
  const valid = (id, slot) => (id && COSMETICS.some((c) => c.id === id && c.slot === slot) ? id : null);
  const top = valid(outfit.top, "top");
  const pants = valid(outfit.pants, "pants");
  const face = valid(outfit.face, "face");

  setLodMaterial(lods.shirt, top ? outfitMaterial(top, CLOTH_LOOKS[top]) : mats.shirt);
  setLodMaterial(lods.pants, pants ? outfitMaterial(pants, CLOTH_LOOKS[pants]) : mats.pants);
  if (lods.vest) lods.vest.visible = !top;
  for (const k of lods.kneePads ?? []) k.visible = !pants;

  // 얼굴 — 머리(피부) · 머리카락 · 눈알의 재질을 바꾼다. 안 입었으면 그 사람 원래의 것으로 돌린다.
  const look = face && FACE_LOOKS[face];
  setLodMaterial(lods.head, look ? outfitMaterial(`${face}:skin`, look.skin) : mats.skin);
  // 머리카락 — 그 사람의 머리 모양으로 갈아 끼운다(깎아 둔 hair_<모양>, 없으면 기본 크루컷).
  const style = look?.hair?.style;
  const hairGeos = (style && ctx.parts?.[`hair_${style}`]) || ctx.parts?.hair;
  if (lods.hair && hairGeos) lods.hair.levels.forEach((level, i) => { level.object.geometry = hairGeos[i]; });
  setLodMaterial(lods.hair, look?.hair ? outfitMaterial(`${face}:hair`, look.hair.look) : mats.hair);
  (ctx.eyes ?? []).forEach((eye, i) => {
    const spec = look?.eyes && (look.eyes[i === 0 ? "L" : "R"] ?? (look.eyes.iris ? look.eyes : null));
    eye.material = spec ? eyeMaterial(spec) : mats.eye;
    eye.scale.setScalar(look?.eyeScale ?? 1);
  });
  for (const id of [face, top, pants]) {
    if (!id) continue;
    for (const { bone: b, object } of propsFor(id)) {
      const o = object.clone(true);
      bone[b].add(o);
      added.push(o);
    }
  }
  return added;
}

function setLodMaterial(lod, mat) {
  if (!lod) return;
  for (const level of lod.levels) level.object.material = mat;
}

// 매 프레임 — 움직이는 장식을 돌린다(빛나는 무늬는 OUTFIT_TIME으로 셰이더가 알아서 움직인다).
export function tickOutfit(added, t) {
  for (const root of added) {
    root.traverse((o) => {
      if (o.name.startsWith("tick:")) TICKS[o.name.slice(5)]?.(o, t);
    });
  }
}
