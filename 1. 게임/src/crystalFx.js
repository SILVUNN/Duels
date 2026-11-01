// 크리스탈 스킨의 재질과 결정 모양. 투과 패스(MeshPhysicalMaterial의 transmission)는 장면을 한 번 더 그려서 1인칭 총 하나에 쓰기엔 비싸다.
// 대신 면마다 각진 결정 위에 보는 각도에 따라 색이 바뀌는 빛(프레넬 + 무지갯빛 띠)을 얹고, 안쪽에 밝은 심을 넣어 속이 비쳐 보이게 한다.

import * as THREE from "three";
import { studioEnv } from "./studioEnv.js";

// heat: { uCrystalTime, uCrystalHeat } — 모델이 프레임마다 값을 바꾼다. 달아오를수록(uCrystalHeat) 면이 밝아진다.
export function crystalMaterial(heat, { color = 0xa8e8ff, a = 0x62e6ff, b = 0xc98bff, opacity = 0.74 } = {}) {
  const mat = new THREE.MeshStandardMaterial({
    color, metalness: 0.15, roughness: 0.07, flatShading: true, transparent: opacity < 1, opacity, envMap: studioEnv(), envMapIntensity: 2.3,
  });
  const colorA = new THREE.Color(a);
  const colorB = new THREE.Color(b);
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uCrystalTime = heat.uCrystalTime;
    shader.uniforms.uCrystalHeat = heat.uCrystalHeat;
    shader.uniforms.uCrystalA = { value: colorA };
    shader.uniforms.uCrystalB = { value: colorB };
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>
        varying vec3 vCrystalPos;`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>
        vCrystalPos = position;`);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>
        varying vec3 vCrystalPos;
        uniform float uCrystalTime;
        uniform float uCrystalHeat;
        uniform vec3 uCrystalA;
        uniform vec3 uCrystalB;`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        float crF = pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 2.2);
        float crBand = 0.5 + 0.5 * sin(dot(vCrystalPos, vec3(61.0, 37.0, 23.0)) + crF * 7.0 + uCrystalTime * 0.7);
        vec3 crTint = mix(uCrystalA, uCrystalB, crBand);
        totalEmissiveRadiance += crTint * (0.16 + crF * 0.9 + uCrystalHeat * (0.35 + crF));`);
  };
  mat.customProgramCacheKey = () => "crystal";
  return mat;
}

// 끝이 뾰족한 육각 결정 기둥 — y축 방향이고 원점이 밑동이다. seed로 면을 조금씩 어긋나게 해 깎아 낸 듯 보이게 한다.
export function crystalPrism(radius, length, tip = radius * 1.6, seed = 1, sides = 6) {
  const shoulder = length - tip;
  const points = [[0, -radius * 0.4], [radius * 0.82, 0], [radius, shoulder * 0.55], [radius * 0.9, shoulder], [0, length]];
  const geo = new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), sides);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const n = Math.sin(p.getX(i) * 91 + p.getY(i) * 57 + p.getZ(i) * 73 + seed) * 43758.5;
    const k = 1 + (n - Math.floor(n) - 0.5) * 0.16;
    if (Math.hypot(p.getX(i), p.getZ(i)) > 1e-6) {
      p.setX(i, p.getX(i) * k);
      p.setZ(i, p.getZ(i) * k);
    }
  }
  geo.computeVertexNormals();
  return geo;
}

// 크리스탈 칼의 날 — 결정 한 덩이가 비스듬히 쪼개진 조각들이다. 앞이 −z, 위아래가 y, 두께가 x이고 뿌리가 z=0이다.
// 단면은 양날을 세운 육각형이라 면마다 빛이 다르게 맺힌다. 조각마다 자기 가운데를 원점으로 한 몸통과 안쪽 심, 그 가운데 자리를 돌려준다.
export function crystalKnifeShards({ length = 0.38, gap = 0.0044 } = {}) {
  const halfWidth = (f) => {
    const u = Math.max(0, f / length);
    const swell = Math.min(1, 0.6 + u * 3.6);
    return 0.041 * swell * (u < 0.3 ? 1 : 1 - ((u - 0.3) / 0.7) ** 1.3);
  };
  // 한 단면의 여섯 꼭짓점 — 위 날, 옆면 둘, 아래 날, 옆면 둘. tilt만큼 위아래가 어긋나 쪼개진 선이 비스듬해진다.
  const section = (f0, tilt, jitter = 0) => {
    const at = (u, sideX) => {
      const f = f0 + tilt * u;
      const w = halfWidth(f) * (u < 0 ? 0.92 : 1);
      const skew = jitter * Math.sin(f0 * 97 + u * 11 + sideX * 5) * w * 0.14;
      return new THREE.Vector3(sideX * Math.max(0.0012, w * 0.3), Math.abs(u) === 1 ? u * w : u * w + skew, -f);
    };
    return [at(1, 0), at(0.36, 1), at(-0.36, 1), at(-1, 0), at(-0.36, -1), at(0.36, -1)];
  };
  const CUTS = [[0, 0], [0.084, 0.02], [0.165, -0.023], [0.24, 0.019], [0.308, -0.015]];
  return CUTS.map(([from, tiltA], i) => {
    const last = i === CUTS.length - 1;
    const [to, tiltB] = last ? [length, 0] : CUTS[i + 1];
    const start = from + (i ? gap / 2 : 0);
    const end = to - (last ? 0 : gap / 2);
    const rings = [section(start, tiltA)];
    for (const k of [0.34, 0.68]) {
      if (!last || k < 0.5) rings.push(section(start + (end - start) * k, tiltA + (tiltB - tiltA) * k, 1));
    }
    if (!last) rings.push(section(end, tiltB));
    const tip = last ? new THREE.Vector3(0, 0.002, -length) : null;

    const v = [];
    const tri = (a, b, c) => v.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
    const middle = (ring) => ring.reduce((sum, p) => sum.add(p), new THREE.Vector3()).multiplyScalar(1 / ring.length);
    const SIDES = rings[0].length;
    for (let r = 0; r + 1 < rings.length; r++) {
      for (let j = 0; j < SIDES; j++) {
        const a0 = rings[r][j];
        const a1 = rings[r][(j + 1) % SIDES];
        const b0 = rings[r + 1][j];
        const b1 = rings[r + 1][(j + 1) % SIDES];
        tri(a0, a1, b1);
        tri(a0, b1, b0);
      }
    }
    const first = middle(rings[0]);
    for (let j = 0; j < SIDES; j++) tri(first, rings[0][(j + 1) % SIDES], rings[0][j]);
    const end2 = rings[rings.length - 1];
    const cap = tip ?? middle(end2);
    for (let j = 0; j < SIDES; j++) tri(cap, end2[j], end2[(j + 1) % SIDES]);

    const body = new THREE.BufferGeometry();
    body.setAttribute("position", new THREE.Float32BufferAttribute(v, 3));
    body.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array((v.length / 3) * 2), 2));
    body.computeVertexNormals();
    body.computeBoundingBox();
    const center = body.boundingBox.getCenter(new THREE.Vector3());
    body.translate(-center.x, -center.y, -center.z);
    body.computeBoundingSphere();
    const core = body.clone();
    core.scale(0.2, 0.34, 0.9);
    return { body, core, center };
  });
}
