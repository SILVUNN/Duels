// 오로라 설원 맵 — 사용자 요청 "노래랑 맵 1개씩 더 추가해줘. 단 랭크는 현재 있는 맵 5개만 할 수 있다"(0. 설계/6. 맵/5. 오로라 설원 맵.md).
//
// 극야의 눈벌판에 세운 연구 기지다. 앞의 다섯 맵(낮의 흰 경기장 · 해 질 녘 사막 · 밤의 네온 도시 · 우주 정거장 · 노을의
// 벚꽃 신사)과 겹치지 않게 푸른 밤 + 머리 위로 일렁이는 오로라로 골랐다. **일반 매치 전용**이다 — 랭크전은 서버가
// 기존 다섯 맵에서만 고른다(3. 서버/match.py의 RANKED_MAPS).
//
// 판정(충돌 상자·사격 차폐·스폰)은 config.js의 FROST_MAP 표가 정한다. 벚꽃 신사처럼 보이지 않는 판정 상자를 놓고 그 위에
// 보이는 것을 짓는다. 사분면 하나만 적고 네 방향으로 뒤집으므로 두 진영이 정확히 대칭이다.
//
// 보이는 것:
//   - 눈벌판(바람 결·발자국·궤도 자국), 한가운데 얼어붙은 호수, 스폰을 잇는 다져진 길과 반사 말뚝
//   - 한가운데 통신탑(콘크리트 원통 · 빛 띠 · 레이돔 · 도는 레이더) · 연구동 넷(단열 패널 · 불 켜진 창 · 철제 데크 ·
//     지붕의 눈) · 얼음 결정 무더기 · 얼음 벽 · 눈 둔덕 · 보급 상자 · 발전기 · 콘크리트 방벽
//   - 담: 콘크리트 턱 + 철망 + 조명탑. 바깥은 눈 덮인 침엽수 · 풍력 발전기 · 겹겹의 산맥 · 달과 별
//   - 움직임: 오로라(셰이더) · 내리는 눈(셰이더) · 도는 레이더 · 풍력 날개 · 깜빡이는 경고등
//
// 벚꽃 신사와 같이 실제 광원은 쓰지 않는다 — 불빛은 발광 재질과 번짐 점으로 낸다.

import * as THREE from "three";
import { MAP, FROST_MAP } from "./config.js";
import {
  skyDome, standard, glow, decal, worldUV, rng, css, canvasTexture, speckle, blotches,
  radialGlowTexture, textTexture, floorPlane, hazardTexture, moonTexture,
} from "./mapArt.js";
import { teamSpawns, buildSpawnZone, buildBoundaryWalls, buildCeiling } from "./map.js";
import { SBatch, place, cyl, boxG, lumpyBlob } from "./mapSakura.js";

// ── 텍스처 ───────────────────────────────────────────────────────────────────────
// 눈 — 푸른 그늘이 번지고, 바람이 빗어 낸 결이 가로로 지나간다.
function snowTexture() {
  return canvasTexture("frost:snow", 1024, 1024, (g, w, h, r) => {
    g.fillStyle = css(0xdbe6f4);
    g.fillRect(0, 0, w, h);
    blotches(g, w, h, r, 60, 0x93aed6, 0.34, 40, 190);
    blotches(g, w, h, r, 40, 0xffffff, 0.42, 30, 150);
    g.lineCap = "round";
    for (let i = 0; i < 220; i++) {
      const x = r() * w, y = r() * h, len = 40 + r() * 160;
      g.strokeStyle = css(r() > 0.5 ? 0xffffff : 0x86a2cc, 0.16 + r() * 0.2);
      g.lineWidth = 1 + r() * 2.4;
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo(x + len / 2, y + (r() - 0.5) * 18, x + len, y + (r() - 0.5) * 10);
      g.stroke();
    }
    speckle(g, w, h, r, 7000, 0x9fb7da, 0xffffff, 0.5);
  });
}
// 눈 위의 궤도 자국 — 세로로 반복되는 빗금. 설상차가 지나간 자리다.
function trackTexture() {
  const tex = canvasTexture("frost:track", 64, 64, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.fillStyle = css(0x6f89b0, 0.26);
    g.fillRect(0, 0, w, h);
    g.strokeStyle = css(0x5a7399, 0.85);
    g.lineWidth = 11;
    g.lineCap = "butt";
    g.beginPath();
    g.moveTo(0, h * 0.3);
    g.lineTo(w / 2, h * 0.7);
    g.lineTo(w, h * 0.3);
    g.stroke();
  });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}
// 호숫가 — 얼음 위로 눈이 불어 와 쌓인 가장자리. 가운데는 비어 있다.
function lakeEdgeTexture() {
  return canvasTexture("frost:lakeEdge", 1024, 1024, (g, w, h, r) => {
    g.clearRect(0, 0, w, h);
    const R = w * 0.47;
    for (let i = 0; i < 620; i++) {
      const a = r() * 6.28;
      const d = R + (r() - 0.62) * w * 0.05;
      const rad = 6 + r() * 30;
      g.fillStyle = css(0xdbe6f4, 0.28 + r() * 0.5);
      g.beginPath();
      g.arc(w / 2 + Math.cos(a) * d, h / 2 + Math.sin(a) * d, rad, 0, 6.28);
      g.fill();
    }
  });
}
// 얼음에 비친 오로라 — 빛이 없는 바닥에 그대로 얹는 가짜 반사다. 세로로 번진 초록 띠.
function lakeGlowTexture() {
  return canvasTexture("frost:lakeGlow", 512, 512, (g, w, h, r) => {
    g.fillStyle = "#000";
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 90; i++) {
      const x = r() * w, width = 4 + r() * 22;
      const grad = g.createLinearGradient(0, 0, 0, h);
      const c = r() > 0.72 ? "128,92,240" : "64,235,180";
      const peak = 0.1 + r() * 0.26;
      grad.addColorStop(0, `rgba(${c},0)`);
      grad.addColorStop(0.5, `rgba(${c},${peak})`);
      grad.addColorStop(1, `rgba(${c},0)`);
      g.fillStyle = grad;
      g.fillRect(x, 0, width, h);
    }
    const vignette = g.createRadialGradient(w / 2, h / 2, w * 0.28, w / 2, h / 2, w * 0.5);
    vignette.addColorStop(0, "rgba(0,0,0,0)");
    vignette.addColorStop(1, "rgba(0,0,0,1)");
    g.fillStyle = vignette;
    g.fillRect(0, 0, w, h);
  });
}
// 호수 얼음 — 어두운 푸른 바탕에 흰 금이 갈라져 뻗고 공기 방울이 갇혀 있다.
function iceTexture() {
  return canvasTexture("frost:ice", 1024, 1024, (g, w, h, r) => {
    const base = g.createRadialGradient(w / 2, h / 2, 40, w / 2, h / 2, w * 0.7);
    base.addColorStop(0, css(0x3f8cb8));
    base.addColorStop(1, css(0x2a6a96));
    g.fillStyle = base;
    g.fillRect(0, 0, w, h);
    blotches(g, w, h, r, 30, 0x74bbe0, 0.26, 40, 170);
    const crack = (x, y, a, len, width) => {
      g.strokeStyle = css(0xe6f6ff, 0.74);
      g.lineWidth = width;
      g.beginPath();
      g.moveTo(x, y);
      for (let i = 0; i < len; i++) {
        a += (r() - 0.5) * 0.8;
        x += Math.cos(a) * 16;
        y += Math.sin(a) * 16;
        g.lineTo(x, y);
        if (width > 0.8 && r() < 0.14) crack(x, y, a + (r() - 0.5) * 1.8, Math.floor(len * 0.5), width * 0.6);
      }
      g.stroke();
    };
    for (let i = 0; i < 9; i++) crack(r() * w, r() * h, r() * 6.28, 14 + Math.floor(r() * 14), 1.8);
    speckle(g, w, h, r, 1600, 0x6fb1d6, 0xcfeeff, 0.32);
  });
}
// 연구동 벽 — 흰 단열 패널에 줄눈·리벳, 허리에 주황 띠.
function panelTexture() {
  return canvasTexture("frost:panel", 512, 512, (g, w, h, r) => {
    g.fillStyle = css(0xe8ecef);
    g.fillRect(0, 0, w, h);
    blotches(g, w, h, r, 16, 0xb7c0c8, 0.16, 20, 90);
    g.fillStyle = css(0xe9782a);
    g.fillRect(0, h * 0.54, w, h * 0.12);
    g.fillStyle = css(0xf6f8fa, 0.8);
    g.fillRect(0, h * 0.54, w, 3);
    g.strokeStyle = css(0x79858f, 0.75);
    g.lineWidth = 3;
    for (let x = 0; x <= w; x += w / 4) {
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x, h);
      g.stroke();
    }
    g.fillStyle = css(0x6d7882);
    for (let x = 12; x < w; x += w / 4) {
      for (const y of [14, h - 14]) {
        g.beginPath();
        g.arc(x, y, 3, 0, 6.28);
        g.arc(x + w / 4 - 24, y, 3, 0, 6.28);
        g.fill();
      }
    }
  });
}
// 얼음 벽돌 — 밝은 바탕에 금과 갇힌 공기 방울.
function iceBlockTexture() {
  return canvasTexture("frost:iceBlock", 256, 256, (g, w, h, r) => {
    g.fillStyle = css(0xbfe9fb);
    g.fillRect(0, 0, w, h);
    blotches(g, w, h, r, 14, 0x7fc3e6, 0.3, 20, 80);
    blotches(g, w, h, r, 10, 0xffffff, 0.32, 14, 60);
    g.strokeStyle = css(0xffffff, 0.7);
    for (let i = 0; i < 7; i++) {
      let x = r() * w, y = r() * h, a = r() * 6.28;
      g.lineWidth = 0.8 + r() * 1.3;
      g.beginPath();
      g.moveTo(x, y);
      for (let k = 0; k < 8; k++) {
        a += (r() - 0.5) * 1.1;
        x += Math.cos(a) * 15;
        y += Math.sin(a) * 15;
        g.lineTo(x, y);
      }
      g.stroke();
    }
    speckle(g, w, h, r, 260, 0x8fd0ee, 0xffffff, 0.5);
  });
}
// 보급 상자 — 군용 녹색 판, 안쪽 틀, 대각 보강재, 찍어 넣은 글자.
function crateTexture() {
  return canvasTexture("frost:crate", 512, 512, (g, w, h, r) => {
    g.fillStyle = css(0x46624c);
    g.fillRect(0, 0, w, h);
    blotches(g, w, h, r, 18, 0x2d4434, 0.34, 20, 90);
    g.strokeStyle = css(0x2a3c30);
    g.lineWidth = 26;
    g.strokeRect(13, 13, w - 26, h - 26);
    g.lineWidth = 18;
    g.beginPath();
    g.moveTo(20, 20);
    g.lineTo(w - 20, h - 20);
    g.stroke();
    g.fillStyle = css(0xd9d4bd, 0.82);
    g.font = '900 54px "Arial Black", Arial, sans-serif';
    g.textAlign = "center";
    g.fillText("AURORA-07", w / 2, h * 0.3);
    g.font = '700 30px Arial, sans-serif';
    g.fillText("FRAGILE · KEEP DRY", w / 2, h * 0.84);
  });
}
// 철망 — 비스듬한 마름모. 투명한 칸은 버린다(alphaTest).
function fenceTexture() {
  const tex = canvasTexture("frost:fence", 128, 128, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.strokeStyle = css(0xaeb9c4);
    g.lineWidth = 3;
    for (let i = -h; i < w; i += 32) {
      g.beginPath();
      g.moveTo(i, 0);
      g.lineTo(i + h, h);
      g.moveTo(i + h, 0);
      g.lineTo(i, h);
      g.stroke();
    }
  });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

// ── 오로라 ──────────────────────────────────────────────────────────────────────
// 활처럼 휜 띠에 세로 빛줄기가 흐른다. 아래 끝이 또렷하고 위로 갈수록 초록 → 청록 → 보라로 옅어진다. 잡음 텍스처 없이
// 사인파를 겹쳐 그리므로 GPU가 시간만 받아 계산한다.
const AURORA_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;
const AURORA_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uSeed;
  varying vec2 vUv;
  void main() {
    float x = vUv.x * 7.0 + uSeed;
    float t = uTime * 0.16;
    float fold = sin(x * 1.3 + t) * 0.5 + sin(x * 2.9 - t * 1.4) * 0.3 + sin(x * 6.1 + t * 0.7) * 0.2;
    float v = vUv.y - (0.12 + fold * 0.09);
    float rays = sin(x * 21.0 + fold * 6.0 + t * 2.0) * 0.5 + 0.5;
    rays = 0.42 + 0.58 * rays * (0.5 + 0.5 * sin(x * 53.0 - t * 3.0));
    float lower = smoothstep(0.0, 0.06, v);
    float upper = pow(clamp(1.0 - v / 0.86, 0.0, 1.0), 1.7);
    float ends = smoothstep(0.0, 0.14, vUv.x) * smoothstep(1.0, 0.86, vUv.x);
    float wave = 0.6 + 0.4 * sin(x * 0.8 - t * 1.6);
    vec3 low = vec3(0.30, 1.0, 0.62);
    vec3 mid = vec3(0.16, 0.86, 0.82);
    vec3 high = vec3(0.56, 0.34, 0.98);
    vec3 col = mix(low, mid, smoothstep(0.08, 0.34, v));
    col = mix(col, high, smoothstep(0.3, 0.72, v));
    gl_FragColor = vec4(col * lower * upper * ends * rays * wave * 0.56, 1.0);
    #include <colorspace_fragment>
  }`;
function auroraCurtain(radius, from, to, y, height, seed) {
  const seg = 96;
  const geo = new THREE.PlaneGeometry(1, 1, seg, 1);
  const p = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const u = uv.getX(i);
    const a = from + (to - from) * u;
    const r = radius + Math.sin(u * 9 + seed) * 34 + Math.sin(u * 23 + seed * 2) * 12;
    p.setXYZ(i, Math.cos(a) * r, y + uv.getY(i) * height, Math.sin(a) * r);
  }
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uSeed: { value: seed } },
    vertexShader: AURORA_VERTEX,
    fragmentShader: AURORA_FRAGMENT,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    fog: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = -50;
  return mesh;
}

// 내리는 눈 — 시간만 넘기면 GPU가 자리를 계산한다. 바람에 비스듬히 밀리며 맵 위를 돈다.
function snowMaterial(area) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    fog: true,
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uTime: { value: 0 }, uArea: { value: new THREE.Vector3(...area) } },
    vertexShader: /* glsl */ `
      attribute vec3 seed;
      uniform float uTime;
      uniform vec3 uArea;
      varying float vAlpha;
      #include <fog_pars_vertex>
      void main() {
        vec3 p = position;
        float t = uTime;
        p.y = mod(position.y - t * (3.4 + seed.z * 3.0), uArea.y);
        p.x += sin(t * 0.7 + seed.x * 6.28) * 1.8 + t * 2.4;
        p.z += cos(t * 0.5 + seed.y * 6.28) * 1.6 + t * 0.9;
        p.x = mod(p.x + uArea.x, 2.0 * uArea.x) - uArea.x;
        p.z = mod(p.z + uArea.z, 2.0 * uArea.z) - uArea.z;
        vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = (0.16 + seed.z * 0.2) * 620.0 / max(1.0, -mvPosition.z);
        gl_Position = projectionMatrix * mvPosition;
        vAlpha = 0.5 + seed.x * 0.5;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */ `
      varying float vAlpha;
      #include <fog_pars_fragment>
      void main() {
        float d = length(gl_PointCoord - 0.5);
        if (d > 0.5) discard;
        gl_FragColor = vec4(vec3(0.92, 0.96, 1.0), (1.0 - d * 2.0) * vAlpha);
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
}

// ── 재질 ────────────────────────────────────────────────────────────────────────
function frostMaterials() {
  return {
    concrete: standard(0x8d97a3, { roughness: 0.92 }),
    concreteDark: standard(0x4f5965, { roughness: 0.9 }),
    steel: standard(0x59626d, { roughness: 0.42, metalness: 0.62 }),
    steelDark: standard(0x2c323a, { roughness: 0.5, metalness: 0.55 }),
    panel: standard(0xffffff, { map: panelTexture(), roughness: 0.62 }),
    orange: standard(0xe9782a, { roughness: 0.5, metalness: 0.15 }),
    crate: standard(0xffffff, { map: crateTexture(), roughness: 0.72, metalness: 0.12 }),
    hazard: standard(0xffffff, { map: hazardTexture({ key: "frost:hazard" }), roughness: 0.6 }),
    snowCap: standard(0xf2f7fd, { roughness: 0.95 }),
    white: standard(0xf3f6f9, { roughness: 0.35, metalness: 0.1 }),
    ice: standard(0xa9e6ff, {
      emissive: 0x2a86c8, emissiveIntensity: 0.42, roughness: 0.1, metalness: 0.08, transparent: true, opacity: 0.86, flatShading: true,
    }),
    iceBlock: standard(0xffffff, {
      map: iceBlockTexture(), emissive: 0x2a7fb8, emissiveIntensity: 0.3, roughness: 0.14, metalness: 0.06, transparent: true, opacity: 0.94,
    }),
    window: glow(0xffc27a, 1.05),
    strip: glow(0x7fe6ff, 1.9),
    beacon: glow(0xff3a2a, 2.2),
    rock: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96, flatShading: true }),
    painted: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }),
  };
}

// ── 구조물 ──────────────────────────────────────────────────────────────────────
// 지붕·턱에 쌓인 눈 — 납작하게 눌린 덩어리.
function snowCap(b, M, x, y, z, w, d, seed) {
  b.add(M.snowCap, place(lumpyBlob(1, 2, seed, 0.14), { x, y, z, sx: w / 2, sy: 0.36, sz: d / 2 }));
}

// 한가운데 통신탑 — 네모난 기단 위의 콘크리트 원통, 빛 띠, 레이돔. 도는 레이더는 따로 돌려준다.
const TOWER_R = 6.3;
function buildTower(b, M, glowPts, H) {
  b.add(M.concreteDark, place(boxG(18, 1.2, 18), { y: 0.6 }));
  b.add(M.hazard, place(boxG(18.08, 0.3, 18.08), { y: 1.0 }));
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { // 기단 네 귀의 표시등
    b.add(M.strip, place(boxG(0.5, 0.2, 0.5), { x: sx * 8.5, y: 1.3, z: sz * 8.5 }));
  }
  const rAt = (y) => TOWER_R - (y / H) * 0.5;
  b.add(M.concrete, place(cyl(rAt(H - 4), TOWER_R, H - 5.2, 36), { y: 1.2 + (H - 5.2) / 2 }));
  for (const y of [7, 14.5, 22]) {
    b.add(M.steelDark, place(cyl(rAt(y) + 0.14, rAt(y) + 0.14, 0.5, 36), { y }));
    b.add(M.strip, place(cyl(rAt(y) + 0.06, rAt(y) + 0.06, 0.16, 36), { y: y + 0.45 }));
  }
  for (let i = 0; i < 4; i++) { // 네 방향 출입문
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const x = Math.cos(a) * (TOWER_R - 0.1), z = Math.sin(a) * (TOWER_R - 0.1);
    b.add(M.steelDark, place(boxG(3, 3.9, 0.5), { x, y: 3.05, z, ry: -a + Math.PI / 2 }));
    b.add(M.hazard, place(boxG(3.4, 0.5, 0.56), { x, y: 5.2, z, ry: -a + Math.PI / 2 }));
    glowPts.push([Math.cos(a) * 7.2, 5.9, Math.sin(a) * 7.2, 0x9fe6ff]);
  }
  b.add(M.steelDark, place(cyl(rAt(H) + 0.3, rAt(H - 4) + 0.3, 1.4, 36), { y: H - 3.4 }));
  b.add(M.white, place(new THREE.SphereGeometry(5.4, 26, 14, 0, Math.PI * 2, 0, Math.PI * 0.62), { y: H - 2.8 }));
  b.add(M.steel, place(cyl(0.16, 0.26, 6, 8), { y: H + 4.6 }));
  b.add(M.beacon, place(new THREE.SphereGeometry(0.34, 10, 8), { y: H + 7.7 }));
  glowPts.push([0, H + 7.7, 0, 0xff5a44]);
}
function radarDish(M) {
  const dish = new THREE.Group();
  const face = new THREE.Mesh(
    new THREE.SphereGeometry(4.2, 22, 10, 0, Math.PI * 2, 0, Math.PI * 0.36),
    standard(0xdfe6ec, { roughness: 0.4, metalness: 0.3, side: THREE.DoubleSide }),
  );
  face.rotation.x = Math.PI / 2 + 0.3;
  face.position.z = 1.6;
  dish.add(face);
  const arm = new THREE.Mesh(boxG(0.3, 0.3, 3.4), M.steel);
  arm.position.z = 0.4;
  dish.add(arm);
  return dish;
}

// 연구동 — 단열 패널 상자, 불 켜진 창, 철제 데크와 계단, 지붕의 눈·배관·안테나.
function buildModule(b, M, glowPts, { x, z, w, h, d, sx }) {
  const wallX = x - (sx * w) / 2 - sx * 0.02;
  b.add(M.panel, place(boxG(w, h, d), { x, y: 1.1 + h / 2, z }));
  b.add(M.steelDark, place(boxG(w + 0.5, 0.4, d + 0.5), { x, y: 1.1 + h + 0.2, z }));
  for (let i = 0; i < 4; i++) { // 길 쪽 벽의 창
    const wz = z - d * 0.36 + i * (d * 0.24);
    b.add(M.steelDark, place(boxG(0.2, 2.1, 2.9), { x: wallX, y: 5.3, z: wz }));
    b.add(M.window, place(boxG(0.24, 1.7, 2.5), { x: wallX - sx * 0.02, y: 5.3, z: wz }));
    b.add(M.steelDark, place(boxG(0.28, 1.7, 0.1), { x: wallX - sx * 0.02, y: 5.3, z: wz }));
    glowPts.push([wallX - sx * 1.1, 5.3, wz, 0xffb970]);
  }
  b.add(M.orange, place(boxG(0.3, 4.6, 3), { x: wallX, y: 3.4, z: z + d * 0.44 - 1.6 })); // 문
  // 지붕을 덮은 눈 — 평평한 켜 위에 바람이 쌓은 낮은 더미.
  b.add(M.snowCap, place(boxG(w - 0.2, 0.34, d - 0.2), { x, y: 1.1 + h + 0.52, z }));
  for (let i = 0; i < 3; i++) snowCap(b, M, x + (i - 1) * 2.4, 1.1 + h + 0.72, z - d * 0.3 + i * d * 0.3, w * 0.7, d * 0.3, 40 + i * 7 + Math.abs(z | 0));
  b.add(M.steel, place(cyl(0.32, 0.32, d * 0.9, 10), { x: x + (sx * w) / 2 + sx * 0.5, y: 3.2, z, rx: Math.PI / 2 })); // 벽 배관
  b.add(M.steel, place(cyl(0.1, 0.16, 7, 6), { x: x + sx * 3, y: 1.1 + h + 3.6, z: z - d * 0.3 })); // 안테나
  b.add(M.beacon, place(new THREE.SphereGeometry(0.2, 8, 6), { x: x + sx * 3, y: 1.1 + h + 7.2, z: z - d * 0.3 }));
}
function buildDeck(b, M, { x, z, w, h, d }) {
  b.add(M.steel, place(boxG(w, 0.28, d), { x, y: h - 0.14, z }));
  b.add(M.steelDark, place(boxG(w - 0.6, h - 0.28, d - 0.6), { x, y: (h - 0.28) / 2, z }));
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    b.add(M.steel, place(boxG(0.3, 2.2, 0.3), { x: x + sx * (w / 2 - 0.2), y: h + 1.1, z: z + sz * (d / 2 - 0.2) }));
  }
}
// 얼음 결정 무더기 — 기울어진 육각 기둥들. 빛을 머금고 안에서 푸르게 번진다.
function buildSpire(b, M, glowPts, r, { x, z, w, h, d, tall }) {
  const size = Math.min(w, d);
  for (let i = 0; i < 7; i++) {
    const main = i === 0;
    const hh = main ? tall : h * (0.5 + r() * 0.6);
    const rad = main ? size * 0.24 : size * (0.09 + r() * 0.08);
    const a = r() * 6.28, off = main ? 0 : size * (0.16 + r() * 0.13);
    b.add(M.ice, place(cyl(rad * 0.08, rad, hh, 6), {
      x: x + Math.cos(a) * off, y: hh / 2 - 0.2, z: z + Math.sin(a) * off,
      rx: Math.sin(a) * 0.2 * (main ? 0.15 : 1), rz: -Math.cos(a) * 0.2 * (main ? 0.15 : 1), ry: r() * 3,
    }));
  }
  glowPts.push([x, tall * 0.42, z, 0x7fd4ff]);
}
function buildIceWall(b, M, r, { x, z, w, h, d }) {
  const along = w > d;
  const len = along ? w : d;
  const thick = along ? d : w;
  const rows = 3;
  const n = Math.round(len / 3.2);
  const bl = len / n;
  const bh = h / rows;
  for (let row = 0; row < rows; row++) {
    const edges = [-len / 2]; // 홀수 줄은 반 장으로 시작해 줄눈을 엇갈린다 — 끝이 판정 밖으로 나가지 않는다
    for (let e = -len / 2 + (row % 2 ? bl / 2 : bl); e < len / 2 - 0.1; e += bl) edges.push(e);
    edges.push(len / 2);
    for (let i = 0; i + 1 < edges.length; i++) {
      const l = edges[i + 1] - edges[i];
      const t = (edges[i] + edges[i + 1]) / 2;
      b.add(M.iceBlock, place(boxG(along ? l - 0.06 : thick, bh - 0.05, along ? thick : l - 0.06), {
        x: along ? x + t : x, y: bh * (row + 0.5), z: along ? z : z + t, ry: (r() - 0.5) * 0.016,
      }));
    }
  }
  snowCap(b, M, x, h + 0.04, z, along ? len * 0.92 : thick * 1.2, along ? thick * 1.2 : len * 0.92, 11 + Math.abs(x | 0));
}
function buildCrate(b, M, { x, z, w, h, d }) {
  b.add(M.crate, place(boxG(w, h, d), { x, y: h / 2, z }));
  for (const y of [0.2, h - 0.2]) b.add(M.steel, place(boxG(w + 0.12, 0.3, d + 0.12), { x, y, z }));
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    b.add(M.steel, place(boxG(0.32, h, 0.32), { x: x + sx * (w / 2 - 0.1), y: h / 2, z: z + sz * (d / 2 - 0.1) }));
  }
  b.add(M.hazard, place(boxG(w + 0.08, 0.5, d + 0.08), { x, y: h * 0.56, z }));
  snowCap(b, M, x, h + 0.06, z, w * 0.84, d * 0.84, 23 + Math.abs(z | 0));
}
function buildSnowBank(b, M, { x, z, w, h, d }) {
  b.add(M.snowCap, place(lumpyBlob(1, 3, 91 + Math.abs(x | 0), 0.16), { x, y: h * 0.3, z, sx: w * 0.68, sy: h * 0.86, sz: d * 0.84 }));
}
function buildGenerator(b, M, glowPts, { x, z, w, h, d }) {
  b.add(M.steelDark, place(boxG(w, 0.5, d), { x, y: 0.25, z }));
  b.add(M.orange, place(boxG(w - 0.6, h - 0.5, d - 0.6), { x, y: 0.5 + (h - 0.5) / 2, z }));
  b.add(M.hazard, place(boxG(w - 0.5, 0.6, d - 0.5), { x, y: h * 0.42, z }));
  b.add(M.steel, place(cyl(0.5, 0.56, 3.4, 12), { x: x + w * 0.26, y: h + 1.4, z }));
  b.add(M.steelDark, place(cyl(0.7, 0.54, 0.5, 12), { x: x + w * 0.26, y: h + 3.2, z }));
  b.add(M.beacon, place(new THREE.SphereGeometry(0.24, 8, 6), { x: x - w * 0.3, y: h + 0.2, z }));
  glowPts.push([x - w * 0.3, h + 0.2, z, 0xff6a50]);
  snowCap(b, M, x - w * 0.14, h + 0.06, z, w * 0.5, d * 0.7, 61);
}
function buildBarrier(b, M, { x, z, w, h, d }) {
  const along = w > d;
  b.add(M.concrete, place(boxG(along ? w : d * 1.5, h * 0.3, along ? d * 1.5 : d), { x, y: h * 0.15, z }));
  b.add(M.concrete, place(boxG(w, h * 0.7, d), { x, y: h * 0.3 + h * 0.35, z }));
  b.add(M.hazard, place(boxG(along ? w + 0.04 : d + 0.04, 0.42, along ? d + 0.04 : w + 0.04), { x, y: h * 0.72, z, ry: along ? 0 : Math.PI / 2 }));
  snowCap(b, M, x, h + 0.04, z, w * 0.9, d * 1.1, 77);
}

// 담 — 콘크리트 턱, 철망, 조명탑. 판정은 다른 맵과 같은 자리·높이(30)의 보이지 않는 벽이 맡는다.
function buildPerimeter(b, flat, M, glowPts, W, L) {
  const fence = standard(0xffffff, { map: fenceTexture(), alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.5, metalness: 0.4 });
  const sides = [
    { x: 0, z: -L, len: W * 2, ax: true },
    { x: 0, z: L, len: W * 2, ax: true },
    { x: -W, z: 0, len: L * 2, ax: false },
    { x: W, z: 0, len: L * 2, ax: false },
  ];
  const fenceH = 8;
  for (const s of sides) {
    const bw = s.ax ? s.len : 2;
    const bd = s.ax ? 2 : s.len;
    b.add(M.concrete, place(boxG(bw + 0.2, 2.4, bd + 0.2), { x: s.x, y: 1.2, z: s.z }));
    b.add(M.hazard, place(boxG(s.ax ? bw + 0.26 : 2.26, 0.34, s.ax ? 2.26 : bd + 0.26), { x: s.x, y: 2.1, z: s.z }));
    const net = new THREE.PlaneGeometry(s.len, fenceH);
    const uv = net.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * s.len) / 3.2, (uv.getY(i) * fenceH) / 3.2);
    flat.add(fence, place(net, { x: s.x, y: 2.4 + fenceH / 2, z: s.z, ry: s.ax ? 0 : Math.PI / 2 }));
    const posts = Math.round(s.len / 18);
    for (let i = 0; i <= posts; i++) {
      const t = -s.len / 2 + (i / posts) * s.len;
      const x = s.ax ? s.x + t : s.x;
      const z = s.ax ? s.z : s.z + t;
      b.add(M.steel, place(cyl(0.14, 0.18, fenceH + 0.4, 8), { x, y: 2.4 + fenceH / 2, z }));
      if (i % 4 === 2) { // 조명탑 — 맵 안쪽으로 빛이 떨어진다
        const inX = s.ax ? 0 : -Math.sign(s.x), inZ = s.ax ? -Math.sign(s.z) : 0;
        b.add(M.steelDark, place(cyl(0.2, 0.3, 16, 8), { x, y: 10, z }));
        b.add(M.steel, place(boxG(s.ax ? 3 : 0.5, 0.5, s.ax ? 0.5 : 3), { x: x + inX * 0.4, y: 17.8, z: z + inZ * 0.4 }));
        b.add(M.window, place(boxG(s.ax ? 2.6 : 0.2, 0.3, s.ax ? 0.2 : 2.6), { x: x + inX * 0.7, y: 17.6, z: z + inZ * 0.7 }));
        glowPts.push([x + inX * 1.1, 17.4, z + inZ * 1.1, 0xfff0d0]);
      }
    }
    // 담 밑에 쌓인 눈.
    const drifts = Math.round(s.len / 26);
    for (let i = 0; i < drifts; i++) {
      const t = -s.len / 2 + ((i + 0.5) / drifts) * s.len;
      const inset = 2.2;
      const x = s.ax ? s.x + t : s.x - Math.sign(s.x) * inset;
      const z = s.ax ? s.z - Math.sign(s.z) * inset : s.z + t;
      b.add(M.snowCap, place(lumpyBlob(1, 2, 130 + i, 0.14), { x, y: 0.1, z, sx: s.ax ? 15 : 2.8, sy: 1.15, sz: s.ax ? 2.8 : 15 }));
    }
  }
}

// 바깥 산맥 — 맵을 두른 고리 모양 높이장이다. 덩어리를 늘어놓으면 커다란 돌덩이처럼 보여서(첫 렌더) 능선 잡음으로 직접
// 만든다. 삼각형마다 높이와 경사로 눈 / 바위를 골라, 가파른 면만 어둡게 드러난다.
function buildRidge(far, M, { inner, outer, peak, seed, seg = 260, rows = 14 }) {
  const r = rng(seed);
  const FREQ = [2, 5, 11, 23, 47, 97]; // 정수라야 한 바퀴 돌아 이음매 없이 닫힌다
  const off = FREQ.map(() => r() * 6.28);
  const ridge = (a, t) => {
    let h = 0, amp = 1, sum = 0;
    FREQ.forEach((f, i) => {
      const v = 1 - Math.abs(Math.sin(a * f * 0.5 + off[i] + t * (1 + i) * 1.1));
      h += v * v * amp;
      sum += amp;
      amp *= 0.52;
    });
    return h / sum;
  };
  const point = (i, j) => {
    const a = ((i % seg) / seg) * Math.PI * 2;
    const t = j / rows;
    const rad = inner + (outer - inner) * t;
    const edge = Math.pow(Math.sin(Math.PI * t), 0.75);
    return [Math.cos(a) * rad, peak * edge * (0.16 + 1.45 * ridge(a, t)), Math.sin(a) * rad];
  };
  const pos = [];
  const col = [];
  const n = new THREE.Vector3(), u = new THREE.Vector3(), v = new THREE.Vector3();
  const tri = (p, q, s) => {
    u.set(q[0] - p[0], q[1] - p[1], q[2] - p[2]);
    v.set(s[0] - p[0], s[1] - p[1], s[2] - p[2]);
    n.crossVectors(u, v).normalize();
    const y = (p[1] + q[1] + s[1]) / 3;
    const snowy = (y > peak * 0.22 && Math.abs(n.y) > 0.76) || y > peak * 0.86;
    const c = snowy ? [0.5, 0.62, 0.84] : [0.07, 0.1, 0.16];
    for (const w of [p, q, s]) {
      pos.push(...w);
      col.push(...c);
    }
  };
  for (let i = 0; i < seg; i++) {
    for (let j = 0; j < rows; j++) {
      const p00 = point(i, j), p10 = point(i + 1, j), p01 = point(i, j + 1), p11 = point(i + 1, j + 1);
      tri(p00, p11, p10); // 위를 보도록 감는다
      tri(p00, p01, p11);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(pos), 3));
  geo.setAttribute("color", new THREE.BufferAttribute(new Float32Array(col), 3));
  far.add(M.rock, geo);
}

// 눈을 인 침엽수 — 원뿔 셋. 위에서 내려온 눈이 끝에 쌓이고 아래로 갈수록 초록이 드러난다.
function painted(geo, colorAt) {
  const p = geo.attributes.position;
  const col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) col.set(colorAt(p.getY(i), p.getX(i), p.getZ(i)), i * 3);
  geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
  return geo;
}
function buildPine(b, M, x, z, h, r) {
  const snow = [0.86, 0.92, 1], leaf = [0.035, 0.1, 0.09], trunk = [0.08, 0.055, 0.04];
  const yaw = r() * 6.28;
  b.add(M.painted, place(painted(cyl(0.07 * h, 0.09 * h, h * 0.22, 6), () => trunk), { x, y: h * 0.11, z }));
  for (const [low, tall, wide] of [[0.14, 0.46, 0.27], [0.36, 0.42, 0.21], [0.58, 0.42, 0.14]]) {
    const hh = tall * h;
    const geo = painted(cyl(0, wide * h, hh, 7), (y, gx, gz) => {
      const k = y / hh + 0.5 + Math.sin(gx * 9 + gz * 7) * 0.09; // 눈 경계가 들쭉날쭉하다
      return k > 0.4 ? snow : leaf;
    });
    b.add(M.painted, place(geo, { x, y: (low + tall / 2) * h, z, ry: yaw }));
  }
}
function buildForest(b, M, r, W, L) {
  let placed = 0;
  for (let tries = 0; tries < 900 && placed < 170; tries++) {
    const x = (r() * 2 - 1) * (W + 150), z = (r() * 2 - 1) * (L + 150);
    if (Math.abs(x) < W + 7 && Math.abs(z) < L + 7) continue; // 담에 닿지 않게
    buildPine(b, M, x, z, 11 + r() * 13, r);
    placed++;
  }
}

// 풍력 발전기 — 기둥은 묶어 그리고, 날개만 따로 돌린다.
function buildTurbine(group, b, M, glowPts, x, z, ry) {
  const H = 58;
  b.add(M.white, place(cyl(0.7, 1.5, H, 12), { x, y: H / 2, z }));
  b.add(M.white, place(boxG(2, 2.2, 5), { x, y: H + 0.8, z, ry }));
  b.add(M.beacon, place(new THREE.SphereGeometry(0.34, 8, 6), { x, y: H + 2.3, z }));
  glowPts.push([x, H + 2.3, z, 0xff5a44]);
  const rotor = new THREE.Group();
  const blade = (a) => {
    const g = new THREE.BoxGeometry(1.5, 19, 0.26);
    g.translate(0, 10.5, 0);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) if (p.getY(i) > 12) p.setX(i, p.getX(i) * 0.3); // 끝이 좁다
    g.computeVertexNormals();
    g.rotateZ(a);
    return g;
  };
  for (let i = 0; i < 3; i++) rotor.add(new THREE.Mesh(blade((i / 3) * Math.PI * 2), M.white));
  rotor.add(new THREE.Mesh(new THREE.SphereGeometry(1.1, 12, 8), M.white));
  const hub = new THREE.Group();
  hub.position.set(x, H + 0.8, z);
  hub.rotation.y = ry;
  rotor.position.z = 3;
  hub.add(rotor);
  group.add(hub);
  return rotor;
}

export function buildFrostMap(group) {
  const colliders = [];
  const obstacles = [];
  const decorations = [];
  const { halfWidth: W, halfLength: L, spawnZoneDepth } = FROST_MAP;
  const H = MAP.wallHeight;
  const M = frostMaterials();
  const b = new SBatch();
  const flat = new SBatch();
  const far = new SBatch();
  const glowPts = []; // [x, y, z, 색]
  const r = rng(9173);

  const invisible = new THREE.MeshBasicMaterial({ visible: false });
  const solidBox = (w, h, d, x, y, z) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), invisible);
    mesh.position.set(x, y, z);
    mesh.visible = false;
    group.add(mesh);
    mesh.updateMatrixWorld(true);
    colliders.push(new THREE.Box3().setFromObject(mesh));
    obstacles.push(mesh);
  };

  // ── 하늘 — 별이 뜬 극야. 달빛이 푸른 그림자를 만든다.
  const MOON_DIR = [0.42, 0.62, -0.66];
  skyDome(group, {
    top: 0x040a1c, horizon: 0x17405c, bottom: 0x0a1626, sunDir: MOON_DIR, sunColor: 0x24324e, sunSize: 0.00002, stars: 1,
  });
  // 달 — 흰 원판으로 그리면 타 버려서(첫 렌더) 표면 무늬가 있는 공으로 띄운다. 빛을 받지 않고 제 밝기로 보인다.
  const moon = new THREE.Mesh(
    new THREE.SphereGeometry(26, 32, 18),
    new THREE.MeshBasicMaterial({ map: moonTexture({ key: "frost" }), color: new THREE.Color(1.7, 1.75, 1.85), fog: false }),
  );
  const moonAt = new THREE.Vector3(...MOON_DIR).normalize().multiplyScalar(640);
  moon.position.copy(moonAt);
  moon.rotation.y = 2.4;
  group.add(moon);
  const moonHalo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: radialGlowTexture({ key: "frostMoon", stops: [[0, 0.34], [0.26, 0.15], [0.55, 0.035], [1, 0]] }),
    color: 0xa9c6ff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
  }));
  moonHalo.position.copy(moonAt);
  moonHalo.scale.setScalar(165);
  group.add(moonHalo);
  const auroras = [
    auroraCurtain(470, -2.5, -0.5, 124, 270, 1.3),
    auroraCurtain(520, 0.5, 2.4, 138, 290, 4.1),
    auroraCurtain(430, 2.5, 4.0, 118, 230, 7.7),
    auroraCurtain(380, -1.0, 0.9, 170, 200, 2.6),
  ];
  for (const a of auroras) group.add(a);

  // ── 바닥 — 눈벌판. 담 밖 눈은 안쪽 바닥과 겹치지 않게 네 장으로 둘러 깐다(벚꽃 신사와 같은 이유).
  const groundGeo = new THREE.PlaneGeometry(W * 2, L * 2);
  groundGeo.rotateX(-Math.PI / 2);
  worldUV(groundGeo, 34);
  const snowMat = standard(0xffffff, { map: snowTexture(), roughness: 0.92 });
  const ground = new THREE.Mesh(groundGeo, snowMat);
  ground.receiveShadow = true;
  group.add(ground);
  obstacles.push(ground);
  const BIG = 900;
  for (const [w, d, x, z] of [
    [BIG * 2, BIG - L, 0, -(L + (BIG - L) / 2)],
    [BIG * 2, BIG - L, 0, L + (BIG - L) / 2],
    [BIG - W, L * 2, -(W + (BIG - W) / 2), 0],
    [BIG - W, L * 2, W + (BIG - W) / 2, 0],
  ]) {
    const g = new THREE.PlaneGeometry(w, d);
    g.rotateX(-Math.PI / 2);
    g.translate(x, -0.02, z);
    worldUV(g, 34);
    far.add(snowMat, g);
  }

  // 얼어붙은 호수 — 통신탑을 둘러싼다. 달빛을 받아 번들거린다.
  const lake = new THREE.CircleGeometry(36, 64);
  lake.rotateX(-Math.PI / 2);
  lake.translate(0, 0.022, 0);
  worldUV(lake, 40);
  flat.add(standard(0xffffff, { map: iceTexture(), roughness: 0.2, metalness: 0.1, polygonOffset: true, polygonOffsetFactor: -1 }), lake);
  const lakeGlow = new THREE.CircleGeometry(35, 48);
  lakeGlow.rotateX(-Math.PI / 2);
  lakeGlow.translate(0, 0.026, 0);
  const lakeGlowMat = new THREE.MeshBasicMaterial({
    map: lakeGlowTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, opacity: 0.8,
  });
  flat.add(lakeGlowMat, lakeGlow);
  const lakeEdge = new THREE.CircleGeometry(38.4, 64);
  lakeEdge.rotateX(-Math.PI / 2);
  lakeEdge.translate(0, 0.03, 0);
  flat.add(decal({ map: lakeEdgeTexture(), color: 0xffffff }), lakeEdge);

  // 다져진 길과 궤도 자국 — 스폰에서 호수까지.
  const pathLenForTrack = L - spawnZoneDepth - 34;
  const trackTex = trackTexture();
  trackTex.repeat.set(1, pathLenForTrack / 1.1);
  const track = decal({ map: trackTex, color: 0xffffff });
  const pathLen = L - spawnZoneDepth - 34;
  for (const sz of [-1, 1]) {
    const mid = sz * (34 + pathLen / 2);
    flat.add(decal({ color: 0xb6c6da, opacity: 0.4 }), floorPlane(9, pathLen, 0, mid, 0.024));
    for (const x of [-2.6, 2.6]) flat.add(track, floorPlane(1.1, pathLen, x, mid, 0.03));
    for (let i = 0; i < 6; i++) { // 반사 말뚝
      const pz = sz * (44 + i * 15);
      for (const x of [-6, 6]) {
        b.add(M.orange, place(cyl(0.07, 0.09, 1.7, 6), { x, y: 0.85, z: pz }));
        b.add(M.strip, place(boxG(0.17, 0.3, 0.17), { x, y: 1.5, z: pz }));
      }
    }
  }

  // 바람이 쌓은 낮은 눈결 — 발목 아래 높이라 판정이 없다. 넓은 바닥에 굴곡을 준다.
  for (let i = 0; i < 90; i++) {
    const x = (r() * 2 - 1) * (W - 5), z = (r() * 2 - 1) * (L - spawnZoneDepth - 5);
    if (Math.abs(x) < 8.5 || Math.hypot(x, z) < 40) continue; // 길과 호수는 비워 둔다
    b.add(M.snowCap, place(lumpyBlob(1, 2, 300 + i, 0.2), {
      x, y: -0.02, z, sx: 2.2 + r() * 4.6, sy: 0.1 + r() * 0.12, sz: 1 + r() * 2, ry: 0.5 + (r() - 0.5) * 0.5,
    }));
  }

  // ── 스폰.
  const spawns = {
    red: teamSpawns(-L + spawnZoneDepth / 2, 10),
    blue: teamSpawns(L - spawnZoneDepth / 2, 10),
  };
  buildSpawnZone(group, flat, { team: "red", halfWidth: W, depth: spawnZoneDepth, zCenter: -L + spawnZoneDepth / 2, forward: 1, points: spawns.red });
  buildSpawnZone(group, flat, { team: "blue", halfWidth: W, depth: spawnZoneDepth, zCenter: L - spawnZoneDepth / 2, forward: -1, points: spawns.blue });

  // ── 판정 상자 + 그 위의 구조물.
  const pieces = [];
  for (const c of FROST_MAP.center) pieces.push({ ...c, x: 0, z: 0, sx: 1, sz: 1 });
  for (const q of FROST_MAP.quad) {
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) pieces.push({ ...q, x: sx * q.x, z: sz * q.z, sx, sz });
  }
  buildTower(b, M, glowPts, H);
  for (const p of pieces) {
    solidBox(p.w, p.h, p.d, p.x, (p.y ?? 0) + p.h / 2, p.z); // tower · spireCore는 판정만 — 보이는 것은 다른 조각이 그린다
    if (p.kind === "module") buildModule(b, M, glowPts, p);
    else if (p.kind === "deck") buildDeck(b, M, p);
    else if (p.kind === "spire") buildSpire(b, M, glowPts, r, p);
    else if (p.kind === "iceWall") buildIceWall(b, M, r, p);
    else if (p.kind === "crate") buildCrate(b, M, p);
    else if (p.kind === "snowBank") buildSnowBank(b, M, p);
    else if (p.kind === "generator") buildGenerator(b, M, glowPts, p);
    else if (p.kind === "barrier") buildBarrier(b, M, p);
  }

  // 통신탑의 표지 — 양쪽 스폰에서 읽힌다.
  const sign = decal({
    map: textTexture({ key: "frost:sign", text: "AURORA 07", w: 1024, h: 200, color: 0xdff6ff, font: '900 130px "Arial Black", Arial, sans-serif' }),
    emissive: 0x9fe6ff, emissiveIntensity: 0.5, opacity: 0.92,
  });
  for (const ry of [0, Math.PI]) {
    // 원기둥 옆면 조각은 바깥에서 볼 때 글자가 뒤집히지 않는다 — 판자로 붙이면 곡면에서 떠 보인다.
    const plate = new THREE.CylinderGeometry(6.04, 6.04, 1.9, 24, 1, true, -0.78, 1.56);
    flat.add(sign, place(plate, { y: 18.4, ry }));
  }

  // ── 담 · 판정 벽 · 천장.
  const walls = buildBoundaryWalls(group, invisible, W, L);
  for (const mesh of walls.meshes) mesh.visible = false;
  colliders.push(...walls.colliders);
  colliders.push(...buildCeiling(W, L).colliders);
  buildPerimeter(b, flat, M, glowPts, W, L);
  buildForest(far, M, r, W, L);
  buildRidge(far, M, { inner: 300, outer: 520, peak: 72, seed: 4021 });
  buildRidge(far, M, { inner: 470, outer: 860, peak: 170, seed: 7733 });
  const rotors = [[-W - 46, -L + 40, 0.5], [W + 52, -60, -0.7], [-W - 58, 70, 0.9], [W + 44, L - 30, -0.4]]
    .map(([x, z, ry]) => buildTurbine(group, far, M, glowPts, x, z, ry));

  // ── 도는 레이더.
  const radar = radarDish(M);
  radar.position.y = H + 2.9;
  group.add(radar);

  // ── 불빛 번짐 — 점 하나로 그린다.
  {
    const pos = new Float32Array(glowPts.length * 3);
    const col = new Float32Array(glowPts.length * 3);
    const c = new THREE.Color();
    glowPts.forEach(([x, y, z, hex], i) => {
      pos.set([x, y, z], i * 3);
      c.set(hex);
      col.set([c.r, c.g, c.b], i * 3);
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({
      map: radialGlowTexture({ key: "frostGlow", stops: [[0, 0.9], [0.25, 0.35], [1, 0]] }),
      vertexColors: true, size: 5.5, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true,
    }));
    pts.renderOrder = 5;
    group.add(pts);
  }

  // ── 내리는 눈.
  const area = [W + 30, 46, L + 30];
  const count = 2600;
  const pos = new Float32Array(count * 3);
  const seed = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    pos.set([(r() * 2 - 1) * area[0], r() * area[1], (r() * 2 - 1) * area[2]], i * 3);
    seed.set([r(), r(), r()], i * 3);
  }
  const snowGeo = new THREE.BufferGeometry();
  snowGeo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  snowGeo.setAttribute("seed", new THREE.BufferAttribute(seed, 3));
  const flakes = snowMaterial(area);
  const snow = new THREE.Points(snowGeo, flakes);
  snow.frustumCulled = false;
  snow.renderOrder = 6;
  group.add(snow);

  b.flush(group);
  flat.flush(group, { castShadow: false, receiveShadow: true });
  far.flush(group, { castShadow: false, receiveShadow: false });

  // ── 움직이는 것 한데 — 오로라 · 눈 · 레이더 · 경고등.
  const anim = new THREE.Object3D();
  let t = 0;
  anim.userData.animate = (dt) => {
    t += dt;
    for (const a of auroras) a.material.uniforms.uTime.value = t;
    flakes.uniforms.uTime.value = t;
    radar.rotation.y = t * 0.7;
    rotors.forEach((rotor, i) => { rotor.rotation.z = t * (0.8 + i * 0.13) + i * 1.3; });
    M.beacon.emissiveIntensity = 0.8 + 2.2 * Math.max(0, Math.sin(t * 2.6));
    M.strip.emissiveIntensity = 1.7 + Math.sin(t * 1.3) * 0.25;
  };
  decorations.push(anim);

  const bounds = { halfWidth: W, halfLength: L, wallGapHalfWidth: W };
  const env = {
    background: 0x0b1a2e, fog: [0x13304a, 170, 720], ambient: 0.42,
    hemi: [0x9fc8ff, 0x24384f, 0.82], sun: { color: 0xc9dcff, intensity: 1.2, dir: MOON_DIR },
    shadowRadius: 168,
  };
  return { colliders, obstacles, spawns, bounds, decorations, env };
}
