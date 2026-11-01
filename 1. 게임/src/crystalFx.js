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
