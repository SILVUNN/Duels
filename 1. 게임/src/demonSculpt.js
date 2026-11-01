// 악마 페인트볼 건의 지오메트리와 재질. 조각 원본은 demonSculptBake.js이고, 뜨는 데 십수 초가 걸려서 구운 결과(demonGunData.js)를 풀어 쓴다.
// 1인칭·상점 미리보기·3인칭이 같은 지오메트리를 나눠 쓴다. 3인칭은 삼각형을 줄인 벌을 쓴다.
import * as THREE from "three";
import { DEMON_GUN_DATA } from "./demonGunData.js";

export const DEMON_SKULL_HOME = 0.085; // 호퍼 그룹 안에서 해골 중심의 높이
export const DEMON_JAW_HINGE = [0, -0.024, 0.002];
export const DEMON_PARTS = ["skull", "cap", "jaw", "receiver", "spine", "maw", "sprayBody", "sprayHead", "sprayJaw"];

const POS_RANGE = 0.7;
let unpacked = null;

// 구운 바이트 → 부품마다 { near, far } — 양자화한 위치(Int16)·법선(Int8)·그늘(Uint8, near만)·번호(Uint16).
function unpack() {
  const raw = Uint8Array.from(atob(DEMON_GUN_DATA), (c) => c.charCodeAt(0));
  const view = new DataView(raw.buffer);
  let at = 0;
  const read = (shaded) => {
    const nv = view.getUint32(at, true);
    const ni = view.getUint32(at + 4, true);
    at += 8;
    const pos = new Float32Array(nv * 3);
    const nor = new Float32Array(nv * 3);
    for (let i = 0; i < nv * 3; i++) pos[i] = (view.getInt16(at + i * 2, true) / 32767) * POS_RANGE;
    at += nv * 6;
    for (let i = 0; i < nv * 3; i++) nor[i] = view.getInt8(at + i) / 127;
    at += nv * 3;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geo.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
    geo.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(nv * 2), 2)); // 3인칭은 다른 부품과 합치므로 속성이 같아야 한다
    if (shaded) {
      const col = new Float32Array(nv * 3);
      for (let i = 0; i < nv; i++) {
        const s = raw[at + i] / 255;
        col[i * 3] = s;
        col[i * 3 + 1] = s * (0.9 + s * 0.1); // 때는 살짝 붉게 — 그을음이 뼈에 배어 든 색
        col[i * 3 + 2] = s * (0.8 + s * 0.2);
      }
      at += nv;
      geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
    }
    const idx = new Uint16Array(ni);
    for (let i = 0; i < ni; i++) idx[i] = view.getUint16(at + i * 2, true);
    at += ni * 2;
    geo.setIndex(new THREE.BufferAttribute(idx, 1));
    geo.computeBoundingSphere();
    return geo;
  };
  const out = {};
  for (const name of DEMON_PARTS) out[name] = { near: read(true), far: read(false) };
  return out;
}

function pick(lod) {
  unpacked ??= unpack();
  return Object.fromEntries(DEMON_PARTS.map((name) => [name, unpacked[name][lod]]));
}
export const demonGunSculpt = () => pick("near");
export const demonGunSculptLow = () => pick("far");

// 용암 금 재질 — 겉면에 보로노이 금을 그리고 그 안을 흐르는 빛으로 채운다. 조각에는 UV가 없어서 모델 좌표로 조각의 안쪽까지 잇는 무늬를
// 셰이더에서 계산한다(화면에서 아무리 가까워도 금이 뭉개지지 않는다). heat는 { uLavaTime, uLavaHeat } — 모델이 프레임마다 값을 바꾼다.
export function lavaMaterial(params, heat, { scale = 50, width = 0.05, lo = 0.46, hi = 0.62, grain = false } = {}) {
  const mat = new THREE.MeshStandardMaterial(params);
  const f = (v) => v.toFixed(4);
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uLavaTime = heat.uLavaTime;
    shader.uniforms.uLavaHeat = heat.uLavaHeat;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>
        varying vec3 vLavaPos;`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>
        vLavaPos = position;`);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>
        varying vec3 vLavaPos;
        uniform float uLavaTime;
        uniform float uLavaHeat;
        vec3 lavaHash(vec3 p) {
          p = vec3(dot(p, vec3(127.1, 311.7, 74.7)), dot(p, vec3(269.5, 183.3, 246.1)), dot(p, vec3(113.5, 271.9, 124.6)));
          return fract(sin(p) * 43758.5453);
        }
        float lavaNoise(vec3 p) {
          vec3 i = floor(p), u = fract(p);
          u = u * u * (3.0 - 2.0 * u);
          float a = mix(mix(lavaHash(i).x, lavaHash(i + vec3(1, 0, 0)).x, u.x), mix(lavaHash(i + vec3(0, 1, 0)).x, lavaHash(i + vec3(1, 1, 0)).x, u.x), u.y);
          float b = mix(mix(lavaHash(i + vec3(0, 0, 1)).x, lavaHash(i + vec3(1, 0, 1)).x, u.x), mix(lavaHash(i + vec3(0, 1, 1)).x, lavaHash(i + vec3(1, 1, 1)).x, u.x), u.y);
          return mix(a, b, u.z);
        }
        float lavaCrack(vec3 p) {
          vec3 g = floor(p), f = fract(p);
          float F1 = 8.0, F2 = 8.0;
          for (int k = -1; k <= 1; k++) for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
            vec3 o = vec3(float(i), float(j), float(k));
            vec3 r = o + lavaHash(g + o) - f;
            float d = dot(r, r);
            if (d < F1) { F2 = F1; F1 = d; } else if (d < F2) { F2 = d; }
          }
          return sqrt(F2) - sqrt(F1);
        }`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        vec3 lavaP = vLavaPos * ${f(scale)};
        float lavaC = lavaCrack(lavaP + lavaNoise(lavaP * 2.3) * 0.35);
        float lavaM = smoothstep(${f(lo)}, ${f(hi)}, lavaNoise(lavaP * 0.55 + 7.0));
        float lavaAA = fwidth(lavaC); // 멀어져 금이 한 화소보다 가늘어지면 번쩍이는 대신 흐려지게 한다
        float lavaFade = 1.0 - smoothstep(0.35, 1.1, lavaAA);
        float lavaVein = (1.0 - smoothstep(0.0, ${f(width)} + lavaAA, lavaC)) * lavaM * lavaFade;
        float lavaEdge = (1.0 - smoothstep(0.0, ${f(width * 3.5)} + lavaAA, lavaC)) * lavaM * lavaFade;
        float lavaFlow = 0.65 + 0.35 * sin(uLavaTime * 2.4 + lavaP.z * 1.7 + lavaP.x * 1.3);
        diffuseColor.rgb *= 1.0 - lavaEdge * 0.72;
        ${grain ? "diffuseColor.rgb *= 0.8 + 0.3 * lavaNoise(vLavaPos * 90.0);" : ""}
        totalEmissiveRadiance += mix(vec3(1.0, 0.12, 0.02), vec3(1.0, 0.62, 0.16), lavaVein * lavaFlow) * lavaVein * uLavaHeat * 2.2;`);
  };
  mat.customProgramCacheKey = () => `lava${scale}|${width}|${lo}|${hi}|${grain}`;
  return mat;
}

// 흐르는 용암 그 자체 — 척추 총열의 안쪽 관, 유리관, 입속, 재장전의 도가니.
export function lavaFlowMaterial(heat, scale = 90) {
  const mat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uLavaTime = heat.uLavaTime;
    shader.uniforms.uLavaHeat = heat.uLavaHeat;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>
        varying vec3 vLavaPos;`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>
        vLavaPos = position;`);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>
        varying vec3 vLavaPos;
        uniform float uLavaTime;
        uniform float uLavaHeat;
        float lavaWave(vec3 p) {
          return sin(p.x * 1.3 + sin(p.y * 1.7 + uLavaTime * 0.8) * 1.4) * sin(p.y * 1.1 - uLavaTime * 1.1 + sin(p.z * 1.9) * 1.2) * sin(p.z * 1.4 + uLavaTime * 0.6);
        }`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        float lavaT = 0.5 + 0.5 * lavaWave(vLavaPos * ${scale.toFixed(1)});
        vec3 lavaC = mix(vec3(0.62, 0.05, 0.01), vec3(1.0, 0.36, 0.05), smoothstep(0.1, 0.6, lavaT));
        lavaC = mix(lavaC, vec3(1.0, 0.86, 0.45), smoothstep(0.66, 0.96, lavaT));
        diffuseColor.rgb = lavaC * (0.55 + 0.6 * uLavaHeat);`);
  };
  mat.customProgramCacheKey = () => `lavaFlow${scale}`;
  return mat;
}
