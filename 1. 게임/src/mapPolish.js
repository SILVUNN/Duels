// 기본 · 네온 · 유니버스 맵 다듬기(사용자 요청 — "다른 맵(기본·네온·유니버스 등)의 고퀄화"). 0. 설계/6. 맵/ 각 문서 참고.
//
// **판정은 하나도 건드리지 않는다** — 담 · 엄폐물 · 발판 · 기둥의 충돌 상자와 사격 차폐, 스폰, 맵 범위는 map.js가 예전
// 그대로 짓고, 여기서는 그 위에 **보이는 것만** 얹는다. 경기장 안쪽 장식은 플레이 공간 쪽으로 0.4를 넘지 않고, 그보다
// 큰 것은 담 밖이나 담 높이(30) 위에만 둔다(관중 · 비행선 · 케이블캠 · 줄 조명 · 날아다니는 차 · 우주 정거장 …).
// 움직이는 것은 전부 decorations에 담아 main.js의 animate()가 dt로 돌린다.
import * as THREE from "three";
import {
  rng, tone, css, canvasTexture, speckle, blotches, textTexture, radialGlowTexture, beamTexture, chevronTexture,
  standard, glow, decal, floorPlane, wallPlane,
} from "./mapArt.js";
import { studioEnv } from "./studioEnv.js";

const additive = (opts) => new THREE.MeshBasicMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, ...opts,
});

// 인스턴스마다 시간에 따라 위로 들썩이게 한다 — 관중의 파도 응원 · 환호. 위치 기준(instanceMatrix의 z)으로 물결이
// 흐르고, 몇 명은 제자리에서 따로 뛴다. CPU에서 행렬 수천 개를 매 프레임 고치지 않고 정점 셰이더가 한다.
function cheerShader(material, time) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = time;
    shader.vertexShader = `uniform float uTime;\n${shader.vertexShader}`.replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
      #ifdef USE_INSTANCING
        float cid = float(gl_InstanceID);
        float wz = instanceMatrix[3].z;
        float wave = smoothstep(0.82, 1.0, sin(wz * 0.045 - uTime * 1.25));
        float jumper = step(0.86, fract(cid * 0.6180339));
        float hop = jumper * max(0.0, sin(uTime * 5.0 + cid * 1.7));
        transformed.y += wave * 1.3 + hop * 0.7;
      #endif`,
    );
  };
  material.customProgramCacheKey = () => "duels-cheer";
}

// ══════════════════════════════════════════════════════════════════════════════════════
// 기본 맵 — DUELS 챔피언십 아레나(맑은 낮)
// ══════════════════════════════════════════════════════════════════════════════════════

// 경기장 바닥 — 큰 판 넷(한 장 = 24)의 광택 수지 바닥. 이음매 · 얇은 금속 띠 · 아주 옅은 결.
export function arenaFloorTexture() {
  return canvasTexture("polish:arena-floor", 1024, 1024, (g, w, h, r) => {
    g.fillStyle = css(0xe6e5df);
    g.fillRect(0, 0, w, h);
    const half = w / 2;
    for (let i = 0; i < 2; i++) {
      for (let j = 0; j < 2; j++) {
        const c = tone(0xe8e7e1, (r() - 0.5) * 0.04);
        const gr = g.createLinearGradient(i * half, j * half, i * half + half, j * half + half);
        gr.addColorStop(0, css(tone(c, 0.05)));
        gr.addColorStop(1, css(tone(c, -0.03)));
        g.fillStyle = gr;
        g.fillRect(i * half + 3, j * half + 3, half - 6, half - 6);
      }
    }
    blotches(g, w, h, r, 30, 0xffffff, 0.12, 60, 200);
    blotches(g, w, h, r, 18, 0x8d8a80, 0.05, 40, 160);
    // 이음매 — 어두운 줄 + 아래 밝은 줄(판이 살짝 단차진 느낌)
    for (const p of [0, half]) {
      g.fillStyle = css(0x9c9b95);
      g.fillRect(p, 0, 3, h);
      g.fillRect(0, p, w, 3);
      g.fillStyle = "rgba(255,255,255,0.7)";
      g.fillRect(p + 3, 0, 1.5, h);
      g.fillRect(0, p + 3, w, 1.5);
    }
    // 판 가운데를 가르는 얇은 스테인리스 띠
    for (const p of [half / 2, half * 1.5]) {
      g.fillStyle = "rgba(150,156,164,0.55)";
      g.fillRect(p - 1, 0, 2, h);
    }
    speckle(g, w, h, r, 9000, 0x7d7a72, 0xffffff, 0.18);
  });
}

// 관중석 사람 — 앉은 몸통(둥근 상자) + 머리. 몸통 색은 인스턴스(팀 유니폼 · 사복), 머리는 피부색 몇 가지.
function crowd(group, decorations, seats) {
  const time = { value: 0 };
  const bodyGeo = new THREE.CapsuleGeometry(0.9, 1.3, 3, 8);
  bodyGeo.translate(0, 1.55, 0);
  const headGeo = new THREE.SphereGeometry(0.62, 10, 8);
  headGeo.translate(0, 3.55, 0.05);
  const bodyMat = standard(0xffffff, { roughness: 0.8 });
  const headMat = standard(0xffffff, { roughness: 0.7 });
  cheerShader(bodyMat, time);
  cheerShader(headMat, time);
  const bodies = new THREE.InstancedMesh(bodyGeo, bodyMat, seats.length);
  const heads = new THREE.InstancedMesh(headGeo, headMat, seats.length);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const color = new THREE.Color();
  const r = rng(808);
  const SHIRTS = [0xd94a3d, 0xd94a3d, 0x3a78d8, 0x3a78d8, 0xf2f2f2, 0x2a2e36, 0xffd166, 0x7ee0a1];
  const SKIN = [0xf1c9a5, 0xd9a47c, 0xa8724f, 0x7a4e33, 0xffe0c2];
  seats.forEach((s, i) => {
    q.setFromAxisAngle(up, s.ry + (r() - 0.5) * 0.4);
    const sc = 0.92 + r() * 0.16;
    m.compose(new THREE.Vector3(s.x, s.y, s.z), q, new THREE.Vector3(sc, sc, sc));
    bodies.setMatrixAt(i, m);
    heads.setMatrixAt(i, m);
    // 빨강 진영 쪽(z < 0)엔 빨간 옷이, 파랑 쪽엔 파란 옷이 더 많다 — 응원석이 갈린다.
    let shirt = SHIRTS[Math.floor(r() * SHIRTS.length)];
    if (r() < 0.35) shirt = s.z < 0 ? 0xd94a3d : 0x3a78d8;
    bodies.setColorAt(i, color.setHex(shirt).offsetHSL(0, 0, (r() - 0.5) * 0.08));
    heads.setColorAt(i, color.setHex(SKIN[Math.floor(r() * SKIN.length)]));
  });
  for (const mesh of [bodies, heads]) {
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    group.add(mesh);
  }
  bodies.userData.animate = (dt) => { time.value += dt; };
  decorations.push(bodies);
}

// 비행선 — 경기장 위 높이 130에서 큰 원을 그리며 돈다. 옆구리에 DUELS.
function blimp(group, decorations) {
  const g = new THREE.Group();
  const skin = standard(0xf3f3f0, { roughness: 0.45, metalness: 0.1 });
  const trim = standard(0xd94a3d, { roughness: 0.5 });
  const dark = standard(0x2a2e36, { roughness: 0.5, metalness: 0.4 });
  const hull = new THREE.Mesh(new THREE.SphereGeometry(8, 32, 16), skin);
  hull.scale.set(1, 1, 3.3);
  g.add(hull);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(8.05, 8.05, 2.2, 32, 1, true), trim);
  band.rotation.x = Math.PI / 2;
  band.scale.set(1, 1, 1);
  band.position.z = -6;
  g.add(band);
  for (let i = 0; i < 4; i++) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.5, 7, 6), trim);
    fin.position.set(0, 0, -23);
    fin.rotation.z = (i * Math.PI) / 2;
    fin.translateY(5.5);
    g.add(fin);
  }
  const gondola = new THREE.Mesh(new THREE.BoxGeometry(3, 2.2, 8), dark);
  gondola.position.set(0, -8.4, 2);
  g.add(gondola);
  const winMat = glow(0xfff1c9, 1.2);
  for (const sx of [-1, 1]) {
    const win = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.8, 6), winMat);
    win.position.set(sx * 1.52, -8.2, 2);
    g.add(win);
  }
  const text = textTexture({ key: "polish-blimp", text: "DUELS", sub: "CHAMPIONSHIP", color: 0xd94a3d });
  for (const sx of [-1, 1]) {
    const side = new THREE.Mesh(new THREE.PlaneGeometry(22, 5.5), new THREE.MeshStandardMaterial({ map: text, transparent: true, depthWrite: false, roughness: 0.5 }));
    side.position.set(sx * 8.15, 0.6, 0);
    side.rotation.y = sx > 0 ? Math.PI / 2 : -Math.PI / 2;
    g.add(side);
  }
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.5, 8, 6), glow(0xff3030, 3));
  beacon.position.set(0, 8.1, 4);
  g.add(beacon);
  let t = 0.8;
  g.userData.animate = (dt) => {
    t += dt * 0.025;
    g.position.set(Math.cos(t) * 190, 128 + Math.sin(t * 3) * 3, Math.sin(t) * 260);
    g.rotation.y = Math.atan2(-Math.sin(t) * 190, Math.cos(t) * 260); // 앞(+z)이 진행 방향(타원의 접선)을 본다
    beacon.material.emissiveIntensity = (t * 40) % 2 < 0.4 ? 3.4 : 0.3;
  };
  g.userData.animate(0);
  group.add(g);
  decorations.push(g);
}

// 케이블캠 — 네 모서리 조명탑 꼭대기에서 내려온 줄 넷이 카메라 한 대를 매달고, 경기장 위(높이 46)를 앞뒤로 천천히 오간다.
function cableCam(group, decorations, anchors) {
  const rig = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.6, 2.4), standard(0x2a2e36, { metalness: 0.5, roughness: 0.4 }));
  const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.6, 1.4, 16), standard(0x111316, { metalness: 0.6, roughness: 0.25 }));
  lens.rotation.x = Math.PI / 2;
  lens.position.set(0, -1.1, 0.9);
  const tally = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 6), glow(0xff3030, 3));
  tally.position.set(0.9, 0.5, 1.21);
  rig.add(body, lens, tally);
  group.add(rig);
  const lineMat = new THREE.LineBasicMaterial({ color: 0x2a2e36, transparent: true, opacity: 0.85 });
  const lines = anchors.map(() => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(6), 3));
    const line = new THREE.Line(geo, lineMat);
    line.frustumCulled = false;
    group.add(line);
    return line;
  });
  let t = 0;
  rig.userData.animate = (dt) => {
    t += dt * 0.08;
    const z = Math.sin(t) * 95;
    const x = Math.sin(t * 0.7) * 14;
    rig.position.set(x, 46, z);
    rig.rotation.y = Math.cos(t) > 0 ? Math.PI : 0; // 가는 쪽을 본다
    lines.forEach((line, i) => {
      const p = line.geometry.attributes.position;
      p.setXYZ(0, anchors[i].x, anchors[i].y, anchors[i].z);
      p.setXYZ(1, x, 46.8, z);
      p.needsUpdate = true;
    });
  };
  rig.userData.animate(0);
  decorations.push(rig);
}

// 가운데 매다는 전광판 — 두 지붕을 잇는 트러스(높이 80)에 줄 넷으로 매단 정육면체 화면(높이 56~70). 아래위 LED 띠에서
// 불빛이 돈다.
function centerBoard(group, art, decorations, W) {
  const steel = standard(0x9aa0a8, { metalness: 0.6, roughness: 0.35 });
  const span = (W + 24) * 2;
  // 트러스는 지붕(높이 75~77) 위에 얹힌다.
  for (const dz of [-3, 3]) {
    art.box(steel, span, 0.8, 0.8, 0, 77.4, dz);
    art.box(steel, span, 0.8, 0.8, 0, 80.9, dz);
    for (let x = -span / 2 + 4; x < span / 2; x += 8) {
      const brace = new THREE.BoxGeometry(0.35, 4.9, 0.35);
      brace.rotateZ(Math.round(x / 8) % 2 ? 0.78 : -0.78);
      brace.translate(x, 79.15, dz);
      art.add(steel, brace);
    }
  }
  const dark = standard(0x14171c, { metalness: 0.4, roughness: 0.4 });
  art.box(dark, 24, 14, 24, 0, 63, 0);
  for (const [dx, dz] of [[-9, -3], [9, -3], [-9, 3], [9, 3]]) art.box(steel, 0.25, 7, 0.25, dx, 73.5, dz);
  const screens = [
    ["DUELS", "RANKED ARENA", 0xffd166],
    ["RED", "VS  BLUE", 0xff6a6a],
    ["DUELS", "CHAMPIONSHIP", 0x7ee0ff],
    ["BLUE", "VS  RED", 0x6aa8ff],
  ];
  screens.forEach(([title, sub, color], i) => {
    const tex = textTexture({ key: `polish-board-${i}`, text: title, sub, bg: 0x0b111b, color, glow: color });
    const mat = new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 0.95 });
    const a = (i * Math.PI) / 2;
    const plane = new THREE.PlaneGeometry(22, 11);
    plane.translate(0, 0, 12.05);
    plane.rotateY(a);
    plane.translate(0, 63, 0);
    art.add(mat, plane);
  });
  // LED 띠 — 텍스처를 밀어 불빛이 둘레를 돈다.
  const ledTex = chevronTexture({ key: "polish-led", color: 0xffffff }).clone();
  ledTex.repeat.set(8, 1);
  ledTex.needsUpdate = true;
  const ledMat = new THREE.MeshStandardMaterial({ color: 0xffd166, emissive: 0xffd166, emissiveMap: ledTex, emissiveIntensity: 1.6, map: ledTex });
  for (const y of [55.6, 70.4]) {
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(17.2, 17.2, 0.9, 4, 1, true), ledMat);
    ring.rotation.y = Math.PI / 4;
    ring.position.y = y;
    group.add(ring);
  }
  const ledHolder = new THREE.Object3D();
  ledHolder.userData.animate = (dt) => { ledTex.offset.x -= dt * 0.5; };
  decorations.push(ledHolder);
}

// 지붕 앞에서 늘어진 팀 깃발 — 담 밖(관중석 위). 빨강 진영 쪽은 붉게, 파랑 쪽은 푸르게.
function roofBanners(art, W, L) {
  const mats = {
    red: new THREE.MeshStandardMaterial({ map: textTexture({ key: "polish-ban-red", text: "RED", sub: "DUELS", bg: 0xb8352b, color: 0xffffff, w: 512, h: 1024, font: '900 120px "Arial Black", Arial, sans-serif' }), side: THREE.DoubleSide, roughness: 0.8 }),
    blue: new THREE.MeshStandardMaterial({ map: textTexture({ key: "polish-ban-blue", text: "BLUE", sub: "DUELS", bg: 0x2c62c2, color: 0xffffff, w: 512, h: 1024, font: '900 120px "Arial Black", Arial, sans-serif' }), side: THREE.DoubleSide, roughness: 0.8 }),
  };
  for (const sx of [-1, 1]) {
    for (let z = -L * 0.7; z <= L * 0.7 + 0.1; z += 30) {
      const team = z < 0 ? "red" : "blue";
      art.add(mats[team], wallPlane(6, 13, sx * (W + 2.4), 67.5, z, sx > 0 ? "-x" : "+x"));
    }
  }
}

// 하늘의 뭉게구름 — 낮은 해에 아랫면이 살짝 어두운 구름 덩어리 몇 개(아주 천천히 흐른다).
function cumulusTexture() {
  return canvasTexture("polish:cumulus", 512, 256, (g, w, h, r) => {
    g.clearRect(0, 0, w, h);
    for (let i = 0; i < 46; i++) {
      const x = w * (0.18 + r() * 0.64);
      const y = h * (0.35 + r() * 0.35);
      const rad = 26 + r() * 60;
      const gr = g.createRadialGradient(x, y - rad * 0.3, 0, x, y, rad);
      gr.addColorStop(0, "rgba(255,255,255,0.95)");
      gr.addColorStop(0.6, "rgba(236,241,248,0.7)");
      gr.addColorStop(1, "rgba(220,228,240,0)");
      g.fillStyle = gr;
      g.beginPath();
      g.arc(x, y, rad, 0, Math.PI * 2);
      g.fill();
    }
  });
}

function skyClouds(group, decorations, { count, dist, yMin, yMax, tint = 0xffffff, opacity = 0.9, seed = 3 }) {
  const holder = new THREE.Group();
  const r = rng(seed);
  for (let i = 0; i < count; i++) {
    const a = r() * Math.PI * 2;
    const d = dist * (0.8 + r() * 0.4);
    const mat = new THREE.MeshBasicMaterial({ map: cumulusTexture(), color: tint, transparent: true, depthWrite: false, fog: false, opacity });
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(150 + r() * 160, 60 + r() * 50), mat);
    plane.position.set(Math.cos(a) * d, yMin + r() * (yMax - yMin), Math.sin(a) * d);
    plane.lookAt(0, plane.position.y * 0.7, 0);
    plane.renderOrder = -85;
    holder.add(plane);
  }
  holder.userData.animate = (dt) => { holder.rotation.y += dt * 0.003; };
  group.add(holder);
  decorations.push(holder);
}

// 리본 보드 — 긴 담 꼭대기(높이 30 위)에 얹은 LED 띠. 글자가 한쪽으로 계속 흐른다(텍스처를 민다). 담 위라 판정과 무관하다.
function ribbonBoards(group, art, decorations, W, L) {
  const tex = canvasTexture("polish:ribbon", 2048, 128, (g, w, h) => {
    g.fillStyle = "#07090d";
    g.fillRect(0, 0, w, h);
    g.font = '900 78px "Arial Black", Arial, sans-serif';
    g.textBaseline = "middle";
    const parts = [["DUELS", "#ffd166"], ["RANKED ARENA", "#ffffff"], ["RED", "#ff6a6a"], ["VS", "#ffffff"], ["BLUE", "#6aa8ff"], ["1v1 · 2v2 · 3v3", "#7ee0ff"]];
    let x = 30;
    for (const [text, color] of parts) {
      g.fillStyle = color;
      g.shadowColor = color;
      g.shadowBlur = 14;
      g.fillText(text, x, h / 2 + 4);
      x += g.measureText(text).width + 44;
      g.fillStyle = "#ffd166";
      g.fillRect(x - 28, h / 2 - 5, 10, 10);
    }
    g.shadowBlur = 0;
    // LED 점 격자 — 글자가 점으로 찍힌 전광판처럼 보이게 사이를 어둡게 판다.
    g.fillStyle = "rgba(0,0,0,0.45)";
    for (let y = 0; y < h; y += 6) g.fillRect(0, y, w, 2);
    for (let xx = 0; xx < w; xx += 6) g.fillRect(xx, 0, 2, h);
  }).clone();
  tex.repeat.set((L * 2) / 60, 1);
  tex.needsUpdate = true;
  const mat = new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 1.1, roughness: 0.4 });
  const frame = standard(0x1a1d22, { metalness: 0.5, roughness: 0.4 });
  for (const sx of [-1, 1]) {
    art.box(frame, 1.4, 3.4, L * 2 - 4, sx * (W - 0.3), 31.7, 0);
    group.add(new THREE.Mesh(wallPlane(L * 2 - 6, 2.8, sx * (W - 1.02), 31.7, 0, sx > 0 ? "-x" : "+x"), mat));
  }
  const holder = new THREE.Object3D();
  holder.userData.animate = (dt) => { tex.offset.x += dt * 0.05; };
  decorations.push(holder);
}

export function polishBasic({ group, art, outside, decorations, W, L, standLen, coverBoxes }) {
  ribbonBoards(group, art, decorations, W, L);
  // 관중 — 관중석 열마다(위 단의 디딤판 위) 앉힌다. 몇 자리는 비운다.
  const seats = [];
  const r = rng(77);
  for (const sx of [-1, 1]) {
    for (let k = 0; k < 10; k++) {
      const top = 22 + k * 4;
      for (let z = -standLen / 2 + 2; z <= standLen / 2 - 2; z += 2.7) {
        if (r() < 0.16) continue;
        seats.push({ x: sx * (W + 2.7 + k * 4), y: top, z: z + (r() - 0.5) * 0.5, ry: sx > 0 ? -Math.PI / 2 : Math.PI / 2 });
      }
    }
  }
  crowd(group, decorations, seats);
  blimp(group, decorations);
  const anchors = [];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) anchors.push(new THREE.Vector3(sx * (W + 16), 90, sz * (L + 16)));
  cableCam(group, decorations, anchors);
  centerBoard(group, art, decorations, W);
  roofBanners(outside, W, L);
  skyClouds(group, decorations, { count: 12, dist: 560, yMin: 90, yMax: 220, seed: 21 });

  // 엄폐물 양 옆면의 DUELS 판 — 표면에서 0.06 띄운 얇은 판(판정 없음).
  const plateTex = textTexture({ key: "polish-cover-plate", text: "DUELS", bg: 0x2a2f36, color: 0xf3f3f0 });
  const plateMat = new THREE.MeshStandardMaterial({ map: plateTex, roughness: 0.5, metalness: 0.2 });
  for (const b of coverBoxes) {
    const pw = Math.min(b.w - 1.6, 6);
    if (pw < 2) continue;
    // 엄폐물 가운데 띠(map.js — 높이 min(h - 1.4, 3.4))와 밑동 · 덮개를 피해, 띠 위아래 중 넓은 쪽에 붙인다.
    const bandAt = Math.min(b.h - 1.4, 3.4);
    const above = [bandAt + 0.5, b.h - 0.45];
    const below = [0.95, bandAt - 0.1];
    const [lo, hi] = above[1] - above[0] >= below[1] - below[0] ? above : below;
    const ph = Math.min(pw / 4, hi - lo - 0.2);
    if (ph < 0.6) continue;
    const y = (lo + hi) / 2;
    art.add(plateMat, wallPlane(pw, ph, b.x, y, b.z + b.d / 2 + 0.08, "+z"));
    art.add(plateMat, wallPlane(pw, ph, b.x, y, b.z - b.d / 2 - 0.08, "-z"));
  }
}

// ══════════════════════════════════════════════════════════════════════════════════════
// 네온 맵 — 비 갠 밤의 네온 도시
// ══════════════════════════════════════════════════════════════════════════════════════

// 젖은 바닥에 비칠 도시 — 등거리 원통 지도(위 · 아래 반쪽). 지평선 둘레에 창문 불빛과 네온 간판 띠를 그린다.
// three.js가 이 그림을 반사 지도로 구워 바닥 · 담 · 엄폐물의 광택에 쓴다(실제 반사 렌더 없이 "젖은" 느낌).
function neonReflectionTexture() {
  const tex = canvasTexture("polish:neon-env", 1024, 512, (g, w, h, r) => {
    const sky = g.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, "#05020c");
    sky.addColorStop(0.42, "#2a0f45");
    sky.addColorStop(0.5, "#14081f");
    sky.addColorStop(1, "#040208");
    g.fillStyle = sky;
    g.fillRect(0, 0, w, h);
    const NEON = ["#7ee0ff", "#ff5fd2", "#b892ff", "#ffd166", "#7ee0a1"];
    // 건물 실루엣 + 창문
    for (let i = 0; i < 90; i++) {
      const bw = 14 + r() * 40;
      const bh = 40 + r() * 150;
      const x = r() * w;
      g.fillStyle = "#0a0712";
      g.fillRect(x, h * 0.5 - bh, bw, bh);
      for (let k = 0; k < bh / 6; k++) {
        if (r() < 0.45) {
          g.fillStyle = r() < 0.6 ? "rgba(255,226,168,0.85)" : NEON[Math.floor(r() * NEON.length)];
          g.fillRect(x + 2 + r() * (bw - 6), h * 0.5 - bh + k * 6, 3, 2);
        }
      }
    }
    // 네온 간판 띠 — 밝고 굵게(반사에서 길게 번지는 줄이 된다)
    for (let i = 0; i < 40; i++) {
      g.fillStyle = NEON[Math.floor(r() * NEON.length)];
      g.shadowColor = g.fillStyle;
      g.shadowBlur = 12;
      g.fillRect(r() * w, h * (0.3 + r() * 0.19), 18 + r() * 60, 4 + r() * 8);
    }
    g.shadowBlur = 0;
  });
  tex.mapping = THREE.EquirectangularReflectionMapping;
  return tex;
}

// 물웅덩이 — 가운데가 짙고 가장자리가 번지는 둥근 얼룩(알파). 반사 지도를 받아 거의 거울처럼 빛난다.
function puddleTexture() {
  return canvasTexture("polish:puddle", 256, 256, (g, w, h, r) => {
    g.clearRect(0, 0, w, h);
    for (let i = 0; i < 9; i++) {
      const x = w * (0.3 + r() * 0.4);
      const y = h * (0.3 + r() * 0.4);
      const rad = 40 + r() * 60;
      const gr = g.createRadialGradient(x, y, 0, x, y, rad);
      gr.addColorStop(0, "rgba(255,255,255,1)");
      gr.addColorStop(0.7, "rgba(255,255,255,0.8)");
      gr.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = gr;
      g.beginPath();
      g.ellipse(x, y, rad * 1.4, rad, r() * 3, 0, Math.PI * 2);
      g.fill();
    }
  });
}

// 하수구 쇠창살 — 증기가 올라오는 자리.
function grateTexture() {
  return canvasTexture("polish:grate", 256, 256, (g, w, h) => {
    g.fillStyle = "#1a1a22";
    g.fillRect(0, 0, w, h);
    g.fillStyle = "#050508";
    for (let x = 18; x < w - 10; x += 20) g.fillRect(x, 16, 9, h - 32);
    g.strokeStyle = "#3a3846";
    g.lineWidth = 6;
    g.strokeRect(5, 5, w - 10, h - 10);
  });
}

// 김(증기) 한 덩이 — 둥글게 번지는 흰 연기.
function steamTexture() {
  return radialGlowTexture({ key: "polish-steam", stops: [[0, 0.55], [0.5, 0.25], [1, 0]] });
}

// 날아다니는 차 — 어두운 몸체 + 앞 흰 등 · 뒤 붉은 등 · 옆 네온 띠. 차마다 고리(타원) 위를 돌거나, 경기장 위를 가로지른다.
function flyingCars(group, decorations, { W, L }) {
  const holder = new THREE.Group();
  const bodyMat = standard(0x1b1a24, { metalness: 0.7, roughness: 0.3 });
  const headMat = glow(0xfff4dc, 3);
  const tailMat = glow(0xff2a4a, 3);
  const NEON = [0x7ee0ff, 0xff5fd2, 0xb892ff, 0xffd166];
  const stripMats = NEON.map((c) => glow(c, 2.4));
  const trailMat = NEON.map((c) => additive({ map: beamTexture({ key: "polish-trail" }), color: c, opacity: 0.35, side: THREE.DoubleSide }));
  const r = rng(57);
  const cars = [];
  const makeCar = (ci) => {
    const car = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.9, 5.6), bodyMat);
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.8, 2.6), bodyMat);
    cabin.position.set(0, 0.8, -0.3);
    const head = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.25, 0.1), headMat);
    head.position.set(0, 0.05, 2.82);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.25, 0.1), tailMat);
    tail.position.set(0, 0.1, -2.82);
    const strip = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.12, 5.0), stripMats[ci % stripMats.length]);
    strip.position.y = -0.48;
    const trail = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 14), trailMat[ci % trailMat.length]);
    trail.rotation.x = -Math.PI / 2;
    trail.position.set(0, -0.2, -9.5);
    car.add(body, cabin, head, tail, strip, trail);
    holder.add(car);
    return car;
  };
  // 둘레 고리 — 건물 숲 사이(높이 50~110), 방향 · 속도가 서로 다르다.
  for (let i = 0; i < 14; i++) {
    const car = makeCar(i);
    cars.push({
      car, kind: "ring", rx: W + 60 + (i % 3) * 45, rz: L + 60 + (i % 3) * 45, y: 50 + (i % 4) * 18 + r() * 6,
      phase: r() * Math.PI * 2, speed: (0.035 + r() * 0.03) * (i % 2 ? 1 : -1),
    });
  }
  // 경기장 위를 가로지르는 길 둘(높이 64 · 78) — 담 밖에서 들어와 반대편 밖으로 나간다.
  for (let i = 0; i < 6; i++) {
    const car = makeCar(i + 1);
    cars.push({ car, kind: "cross", y: i % 2 ? 64 : 78, z: (i - 2.5) * 34, phase: r() * 400, speed: (26 + r() * 10) * (i % 2 ? 1 : -1) });
  }
  const span = W + 220;
  holder.userData.animate = (dt) => {
    for (const c of cars) {
      if (c.kind === "ring") {
        c.phase += dt * c.speed;
        const x = Math.cos(c.phase) * c.rx;
        const z = Math.sin(c.phase) * c.rz;
        const vx = -Math.sin(c.phase) * c.rx * c.speed;
        const vz = Math.cos(c.phase) * c.rz * c.speed;
        c.car.position.set(x, c.y + Math.sin(c.phase * 5) * 0.6, z);
        c.car.rotation.y = Math.atan2(vx, vz);
      } else {
        c.phase += dt * c.speed;
        const x = ((((c.phase % (span * 2)) + span * 2) % (span * 2)) - span);
        c.car.position.set(x, c.y, c.z);
        c.car.rotation.y = c.speed > 0 ? Math.PI / 2 : -Math.PI / 2;
      }
    }
  };
  holder.userData.animate(0);
  group.add(holder);
  decorations.push(holder);
}

// 줄 조명 — 긴 담 꼭대기를 가로로 잇는 전선(늘어진 곡선)에 색 전구를 단다. 담 높이(30) 근처라 아무도 닿지 않는다.
// 전구는 색마다 인스턴스 한 덩이이고, 세 덩이의 밝기가 번갈아 흘러 불빛이 줄을 따라 달린다.
function stringLights(group, decorations, { W, L }) {
  const COLORS = [0xff5fd2, 0x7ee0ff, 0xffd166];
  const per = COLORS.map(() => []);
  const cableMat = standard(0x0b0a10, { roughness: 0.6 });
  const zs = [];
  for (let z = -L + 34; z <= L - 34; z += 24) zs.push(z);
  for (const z of zs) {
    const pts = [];
    for (let i = 0; i <= 24; i++) {
      const t = i / 24;
      const x = -W + t * W * 2;
      pts.push(new THREE.Vector3(x, 31.2 - Math.sin(t * Math.PI) * 2.4, z));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const cable = new THREE.Mesh(new THREE.TubeGeometry(curve, 48, 0.07, 4, false), cableMat);
    group.add(cable);
    const n = Math.floor((W * 2) / 2.6);
    for (let i = 1; i < n; i++) {
      const p = curve.getPoint(i / n);
      per[i % COLORS.length].push(p.add(new THREE.Vector3(0, -0.35, 0)));
    }
  }
  const bulbGeo = new THREE.SphereGeometry(0.26, 8, 6);
  const mats = [];
  const m = new THREE.Matrix4();
  per.forEach((list, ci) => {
    const mat = glow(COLORS[ci], 2.2);
    mats.push(mat);
    const mesh = new THREE.InstancedMesh(bulbGeo, mat, list.length);
    list.forEach((p, i) => mesh.setMatrixAt(i, m.makeTranslation(p.x, p.y, p.z)));
    mesh.frustumCulled = false;
    group.add(mesh);
  });
  let t = 0;
  const holder = new THREE.Object3D();
  holder.userData.animate = (dt) => {
    t += dt;
    mats.forEach((mat, i) => { mat.emissiveIntensity = 1.1 + 1.8 * Math.max(0, Math.sin(t * 3 - i * 2.1)); });
  };
  decorations.push(holder);
}

// 탐조등 — 담 밖 먼 바닥에서 하늘로 솟는 빛기둥 넷이 천천히 흔들린다.
function searchlights(group, decorations, spots) {
  const mat = additive({ map: beamTexture({ key: "polish-search" }), color: 0x9fc8ff, opacity: 0.22, side: THREE.DoubleSide });
  const beams = spots.map(([x, z, ph]) => {
    const geo = new THREE.CylinderGeometry(9, 1.4, 420, 16, 1, true);
    geo.translate(0, 210, 0);
    const beam = new THREE.Mesh(geo, mat);
    beam.position.set(x, 0, z);
    beam.userData.ph = ph;
    group.add(beam);
    return beam;
  });
  let t = 0;
  const holder = new THREE.Object3D();
  holder.userData.animate = (dt) => {
    t += dt;
    for (const b of beams) {
      b.rotation.z = Math.sin(t * 0.22 + b.userData.ph) * 0.42;
      b.rotation.x = Math.cos(t * 0.17 + b.userData.ph) * 0.3;
    }
  };
  decorations.push(holder);
}

// 김 — 담 밑 쇠창살마다 연기 덩이 넷이 차례로 올라가며 커지고 옅어진다.
function steamVents(group, art, decorations, vents) {
  const grate = decal({ map: grateTexture(), opacity: 0.95, roughness: 0.4, metalness: 0.6 });
  const puffs = [];
  const tex = steamTexture();
  for (const [x, z] of vents) {
    art.add(grate, floorPlane(3, 3, x, z, 0.05));
    for (let k = 0; k < 4; k++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: 0xd8c8ff, transparent: true, depthWrite: false, opacity: 0 }));
      s.position.set(x, 1, z);
      group.add(s);
      puffs.push({ s, x, z, t: k / 4 });
    }
  }
  const holder = new THREE.Object3D();
  holder.userData.animate = (dt) => {
    for (const p of puffs) {
      p.t = (p.t + dt * 0.28) % 1;
      p.s.position.set(p.x + Math.sin(p.t * 6 + p.x) * 0.6, 0.8 + p.t * 9, p.z);
      p.s.scale.setScalar(2 + p.t * 7);
      p.s.material.opacity = Math.sin(p.t * Math.PI) * 0.32;
    }
  };
  decorations.push(holder);
}

// 건물 다듬기 — 높은 건물엔 위로 한 단 물러난 층과 안테나, 몇 채는 모서리를 따라 세로 네온 띠.
function towerDetails(outside, group, decorations, towers, facadeMats) {
  const roof = standard(0x0b0910);
  const antenna = standard(0x3a3846, { metalness: 0.6, roughness: 0.4 });
  const NEON = [0x7ee0ff, 0xff5fd2, 0xb892ff, 0xffd166];
  const edgeMats = NEON.map((c) => glow(c, 2));
  const blinkers = [];
  towers.forEach((t, i) => {
    if (t.h > 95) {
      const w2 = t.w * 0.66;
      const d2 = t.d * 0.66;
      const h2 = t.h * 0.22;
      const geo = new THREE.BoxGeometry(w2, h2, d2);
      geo.translate(t.x, t.h + h2 / 2 + 1.2, t.z);
      const uv = geo.attributes.uv;
      for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * (w2 / 24), uv.getY(k) * (h2 / 48));
      outside.add(facadeMats[i % facadeMats.length], geo);
      outside.box(roof, w2 + 0.8, 1, d2 + 0.8, t.x, t.h + h2 + 1.7, t.z);
      outside.cylinder(antenna, 0.25, 0.5, 18, t.x, t.h + h2 + 11, t.z, 6);
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.8, 8, 6), glow(0xff3a5a, 3));
      lamp.position.set(t.x, t.h + h2 + 20.5, t.z);
      group.add(lamp);
      blinkers.push({ lamp, ph: i * 0.41 });
    }
    if (i % 3 === 0) {
      const mat = edgeMats[i % edgeMats.length];
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) outside.box(mat, 0.5, t.h, 0.5, t.x + sx * (t.w / 2 + 0.2), t.h / 2, t.z + sz * (t.d / 2 + 0.2));
    }
  });
  let clock = 0;
  const holder = new THREE.Object3D();
  holder.userData.animate = (dt) => {
    clock += dt;
    for (const b of blinkers) b.lamp.material.emissiveIntensity = (clock + b.ph) % 1.8 < 0.4 ? 3.4 : 0.2;
  };
  decorations.push(holder);
}

// 대형 홀로그램 광고판 — 맵 양옆 가장 가까운 큰 건물 앞에 떠 있는 화면. 위로 훑고 지나가는 주사선이 흐른다.
function holoBillboards(group, decorations, boards) {
  const scan = canvasTexture("polish:scan", 64, 256, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    for (let y = 0; y < h; y += 4) {
      g.fillStyle = "rgba(255,255,255,0.08)";
      g.fillRect(0, y, w, 1);
    }
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, "rgba(255,255,255,0)");
    gr.addColorStop(0.5, "rgba(255,255,255,0.35)");
    gr.addColorStop(0.56, "rgba(255,255,255,0)");
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
  }).clone();
  scan.needsUpdate = true;
  const scanMat = additive({ map: scan, color: 0xb8e8ff, opacity: 0.6, side: THREE.DoubleSide });
  for (const { x, y, z, ry, text, sub, color } of boards) {
    const tex = textTexture({ key: `polish-holo-${text}`, text, sub, bg: 0x0a0614, color, glow: color });
    const mat = new THREE.MeshBasicMaterial({ map: tex, color: 0xffffff, transparent: true, opacity: 0.92, side: THREE.DoubleSide, fog: false });
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(56, 28), mat);
    screen.position.set(x, y, z);
    screen.rotation.y = ry;
    const over = new THREE.Mesh(new THREE.PlaneGeometry(56, 28), scanMat);
    over.position.copy(screen.position);
    over.rotation.y = ry;
    over.translateZ(0.3);
    const frame = new THREE.Mesh(new THREE.PlaneGeometry(58, 30), additive({ map: radialGlowTexture(), color, opacity: 0.25, side: THREE.DoubleSide }));
    frame.position.copy(screen.position);
    frame.rotation.y = ry;
    frame.translateZ(-0.4);
    group.add(frame, screen, over);
  }
  const holder = new THREE.Object3D();
  holder.userData.animate = (dt) => { scan.offset.y -= dt * 0.25; };
  decorations.push(holder);
}

export function polishNeon({ group, art, outside, decorations, W, L, floorMat, shinyMats, towers, facadeMats }) {
  // 젖은 바닥 · 담 · 엄폐물 — 도시 불빛이 비친다.
  const env = neonReflectionTexture();
  floorMat.envMap = env;
  floorMat.envMapIntensity = 1.4;
  floorMat.roughness = 0.2;
  floorMat.metalness = 0.55;
  floorMat.needsUpdate = true;
  for (const m of shinyMats) {
    m.envMap = env;
    m.envMapIntensity = 0.9;
    m.roughness = Math.min(m.roughness, 0.3);
    m.needsUpdate = true;
  }
  // 물웅덩이 — 거의 거울. 자리는 엄폐물 · 스폰을 피해 흩어 둔다(높이를 조금씩 달리해 겹쳐도 깜빡이지 않게).
  const puddle = new THREE.MeshStandardMaterial({
    map: puddleTexture(), alphaMap: puddleTexture(), color: 0x0a0812, transparent: true, depthWrite: false,
    roughness: 0.04, metalness: 1, envMap: env, envMapIntensity: 2.2, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
  });
  const r = rng(61);
  for (let i = 0; i < 26; i++) {
    const x = (r() - 0.5) * (W * 2 - 10);
    const z = (r() - 0.5) * (L * 2 - 60);
    art.add(puddle, floorPlane(6 + r() * 10, 4 + r() * 6, x, z, 0.055 + (i % 5) * 0.002, r() * Math.PI));
  }
  stringLights(group, decorations, { W, L });
  flyingCars(group, decorations, { W, L });
  searchlights(group, decorations, [[-W - 150, -L - 120, 0], [W + 160, -40, 2], [-W - 140, 90, 4], [W + 150, L + 130, 1]]);
  const vents = [];
  for (const sx of [-1, 1]) for (const z of [-L * 0.5, -L * 0.05, L * 0.3, L * 0.72]) vents.push([sx * (W - 6), sx > 0 ? z : -z]);
  steamVents(group, art, decorations, vents);
  towerDetails(outside, group, decorations, towers, facadeMats);
  const near = (sx) => towers.filter((t) => Math.sign(t.x) === sx).sort((a, b) => Math.abs(a.x) - Math.abs(b.x))[0];
  const boards = [];
  for (const [sx, text, sub, color] of [[-1, "DUELS", "NEON DISTRICT", 0x7ee0ff], [1, "RANKED", "SEASON LIVE", 0xff5fd2]]) {
    const t = near(sx);
    if (!t) continue;
    boards.push({ x: t.x - sx * (t.w / 2 + 6), y: Math.min(t.h, 90) * 0.6 + 20, z: t.z, ry: sx > 0 ? -Math.PI / 2 : Math.PI / 2, text, sub, color });
  }
  holoBillboards(group, decorations, boards);
}

// ══════════════════════════════════════════════════════════════════════════════════════
// 유니버스 맵 — 깊은 우주의 정거장 갑판
// ══════════════════════════════════════════════════════════════════════════════════════

// 갑판 판 — 한 장 = 16. 판 넷(모따기 밝은 선 · 그림자), 판마다 리벳, 가운데 점검 뚜껑, 모서리 경고 빗금.
export function deckTexture() {
  return canvasTexture("polish:deck", 1024, 1024, (g, w, h, r) => {
    g.fillStyle = css(0x161a24);
    g.fillRect(0, 0, w, h);
    const n = 2;
    const s = w / n;
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        const x = i * s;
        const y = j * s;
        const c = tone(0x1f2431, (r() - 0.5) * 0.12);
        const gr = g.createLinearGradient(x, y, x + s, y + s);
        gr.addColorStop(0, css(tone(c, 0.12)));
        gr.addColorStop(1, css(tone(c, -0.1)));
        g.fillStyle = gr;
        g.fillRect(x + 6, y + 6, s - 12, s - 12);
        // 모따기 — 위 · 왼쪽 밝은 선, 아래 · 오른쪽 어두운 선
        g.fillStyle = "rgba(160,180,220,0.18)";
        g.fillRect(x + 6, y + 6, s - 12, 3);
        g.fillRect(x + 6, y + 6, 3, s - 12);
        g.fillStyle = "rgba(0,0,0,0.5)";
        g.fillRect(x + 6, y + s - 9, s - 12, 3);
        g.fillRect(x + s - 9, y + 6, 3, s - 12);
        // 리벳
        for (const [rx, ry] of [[22, 22], [s - 22, 22], [22, s - 22], [s - 22, s - 22], [s / 2, 22], [s / 2, s - 22], [22, s / 2], [s - 22, s / 2]]) {
          g.fillStyle = "#3a4256";
          g.beginPath();
          g.arc(x + rx, y + ry, 5, 0, Math.PI * 2);
          g.fill();
          g.fillStyle = "rgba(255,255,255,0.25)";
          g.beginPath();
          g.arc(x + rx - 1.5, y + ry - 1.5, 2, 0, Math.PI * 2);
          g.fill();
        }
        // 점검 뚜껑 / 환기 창살 — 판마다 번갈아
        if ((i + j) % 2 === 0) {
          g.strokeStyle = "rgba(10,12,18,0.9)";
          g.lineWidth = 4;
          g.strokeRect(x + s * 0.3, y + s * 0.3, s * 0.4, s * 0.4);
          g.strokeStyle = "rgba(140,160,200,0.15)";
          g.lineWidth = 2;
          g.strokeRect(x + s * 0.3 + 4, y + s * 0.3 + 4, s * 0.4 - 8, s * 0.4 - 8);
        } else {
          g.fillStyle = "#0b0d13";
          for (let k = 0; k < 7; k++) g.fillRect(x + s * 0.28, y + s * 0.34 + k * 14, s * 0.44, 7);
        }
      }
    }
    blotches(g, w, h, r, 20, 0x8a7ad8, 0.04, 60, 220);
    speckle(g, w, h, r, 9000, 0x05060a, 0x9aa6c8, 0.22);
  });
}

// 갑판 이음매만 빛나는 지도 — 판 경계에 가는 시안 선(발광 지도로 쓴다, 나머지는 검정).
export function deckGlowTexture() {
  return canvasTexture("polish:deck-glow", 1024, 1024, (g, w, h) => {
    g.fillStyle = "#000000";
    g.fillRect(0, 0, w, h);
    g.fillStyle = "#3fb8ff";
    g.shadowColor = "#3fb8ff";
    g.shadowBlur = 8;
    for (const p of [0, w / 2]) {
      g.fillRect(p, 0, 3, h);
      g.fillRect(0, p, w, 3);
    }
    g.shadowBlur = 0;
  });
}

// 육각 역장 무늬 — 경계 막에 겹쳐 흘린다.
function hexTexture() {
  return canvasTexture("polish:hex", 256, 256, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.strokeStyle = "rgba(255,255,255,0.9)";
    g.lineWidth = 2;
    const rad = 18;
    const dx = rad * Math.sqrt(3);
    for (let row = -1; row < h / (rad * 1.5) + 1; row++) {
      for (let col = -1; col < w / dx + 1; col++) {
        const cx = col * dx + (row % 2 ? dx / 2 : 0);
        const cy = row * rad * 1.5;
        g.beginPath();
        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * Math.PI * 2 + Math.PI / 6;
          g.lineTo(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad);
        }
        g.closePath();
        g.stroke();
      }
    }
  });
}

// 에너지 흐름 — 밝은 맥이 하나씩 지나가는 띠(텍스처를 밀어 흐르게 한다).
function pulseTexture() {
  return canvasTexture("polish:pulse", 32, 256, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, "rgba(255,255,255,0)");
    gr.addColorStop(0.7, "rgba(255,255,255,0.15)");
    gr.addColorStop(0.95, "rgba(255,255,255,1)");
    gr.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
  });
}

// 콘솔 화면 — 막대 그래프 · 파형 · 글자 줄. 엄폐물 옆면의 작은 화면.
function consoleTexture() {
  return canvasTexture("polish:console", 256, 128, (g, w, h, r) => {
    g.fillStyle = "#06101c";
    g.fillRect(0, 0, w, h);
    g.strokeStyle = "rgba(126,224,255,0.9)";
    g.lineWidth = 2;
    g.strokeRect(3, 3, w - 6, h - 6);
    for (let i = 0; i < 9; i++) {
      const bh = 10 + r() * 60;
      g.fillStyle = i % 3 ? "#7ee0ff" : "#b892ff";
      g.fillRect(14 + i * 13, h - 14 - bh, 8, bh);
    }
    g.strokeStyle = "#7ee0a1";
    g.beginPath();
    for (let x = 0; x < 100; x++) g.lineTo(140 + x, 40 + Math.sin(x * 0.25) * 14 * Math.sin(x * 0.05));
    g.stroke();
    g.fillStyle = "rgba(126,224,255,0.7)";
    for (let k = 0; k < 4; k++) g.fillRect(140, 70 + k * 10, 40 + r() * 60, 4);
  });
}

// 정거장 고리 — 먼 하늘에서 천천히 도는 바퀴형 우주 정거장(창문 불빛 · 바퀴살 · 가운데 허브 · 경고등).
function stationRing(group, decorations, pos) {
  const g = new THREE.Group();
  g.position.copy(pos);
  const winTex = canvasTexture("polish:station-win", 512, 64, (c, w, h, r) => {
    c.fillStyle = "#3a4152";
    c.fillRect(0, 0, w, h);
    for (let x = 4; x < w; x += 8) {
      for (const y of [18, 40]) {
        c.fillStyle = r() < 0.6 ? "#ffe6b0" : "#20242e";
        c.fillRect(x, y, 4, 6);
      }
    }
    c.fillStyle = "#262b38";
    c.fillRect(0, 0, w, 6);
    c.fillRect(0, h - 6, w, 6);
  });
  winTex.repeat.set(10, 1);
  const hullMat = new THREE.MeshStandardMaterial({ map: winTex, emissiveMap: winTex, emissive: 0xffffff, emissiveIntensity: 0.55, roughness: 0.5, metalness: 0.5, fog: false });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(110, 9, 16, 128), hullMat);
  const plain = new THREE.MeshStandardMaterial({ color: 0x5a6274, roughness: 0.5, metalness: 0.6, fog: false });
  const wheel = new THREE.Group();
  wheel.add(ring);
  for (let i = 0; i < 6; i++) {
    const spoke = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 104, 10), plain);
    spoke.rotation.z = (i / 6) * Math.PI * 2;
    spoke.translateY(55);
    wheel.add(spoke);
  }
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(16, 16, 30, 24), plain);
  hub.rotation.x = Math.PI / 2;
  wheel.add(hub);
  const dish = new THREE.Mesh(new THREE.SphereGeometry(12, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), plain);
  dish.rotation.x = Math.PI / 2;
  dish.position.z = 15;
  wheel.add(dish);
  const lights = [];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(1.6, 8, 6), new THREE.MeshBasicMaterial({ color: i % 2 ? 0xff4060 : 0x60ff9a, fog: false }));
    lamp.position.set(Math.cos(a) * 110, Math.sin(a) * 110, 9.5);
    wheel.add(lamp);
    lights.push(lamp);
  }
  g.add(wheel);
  g.rotation.set(0.5, -0.9, 0.15);
  g.renderOrder = -88;
  g.traverse((o) => { o.frustumCulled = false; });
  let t = 0;
  g.userData.animate = (dt) => {
    t += dt;
    wheel.rotation.z += dt * 0.03;
    lights.forEach((l, i) => { l.visible = (t * 1.5 + i * 0.5) % 2 < 1.3; });
  };
  group.add(g);
  decorations.push(g);
}

// 순양함 — 먼 하늘을 아주 천천히 가로지르는 큰 배(쐐기 선체 + 함교 + 엔진 불꽃 셋).
function cruiser(group, decorations) {
  const g = new THREE.Group();
  const hull = new THREE.MeshStandardMaterial({ color: 0x4a5264, roughness: 0.6, metalness: 0.5, fog: false, flatShading: true });
  const shape = new THREE.Shape();
  shape.moveTo(0, 60);
  shape.lineTo(16, -40);
  shape.lineTo(10, -52);
  shape.lineTo(-10, -52);
  shape.lineTo(-16, -40);
  shape.closePath();
  const body = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 8, bevelEnabled: true, bevelSize: 2, bevelThickness: 2, bevelSegments: 1 }), hull);
  body.rotation.x = -Math.PI / 2;
  g.add(body);
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(10, 8, 14), hull);
  bridge.position.set(0, 12, -30);
  g.add(bridge);
  const winMat = new THREE.MeshBasicMaterial({ color: 0xffe2a8, fog: false });
  const win = new THREE.Mesh(new THREE.BoxGeometry(10.2, 1, 0.4), winMat);
  win.position.set(0, 13.5, -22.9);
  g.add(win);
  const flame = additive({ map: radialGlowTexture({ key: "polish-engine" }), color: 0x7fc8ff, opacity: 0.95 });
  for (const x of [-7, 0, 7]) {
    const s = new THREE.Sprite(flame);
    s.scale.set(12, 12, 1);
    s.position.set(x, 4, -55);
    g.add(s);
  }
  g.traverse((o) => { o.frustumCulled = false; });
  let t = 0;
  g.userData.animate = (dt) => {
    t += dt;
    g.position.set(-600 + ((t * 4) % 1200), 260, 520);
    g.rotation.y = Math.PI / 2;
  };
  g.userData.animate(0);
  group.add(g);
  decorations.push(g);
}

// 별똥별 — 몇 초에 한 번 하늘 한쪽을 긋고 사라진다.
function shootingStars(group, decorations) {
  const mat = additive({ map: beamTexture({ key: "polish-meteor" }), color: 0xcfe2ff, opacity: 0, side: THREE.DoubleSide });
  const streak = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 90), mat);
  streak.frustumCulled = false;
  group.add(streak);
  const r = rng(9);
  let t = 0;
  let next = 2;
  let from = new THREE.Vector3();
  let dir = new THREE.Vector3();
  streak.userData.animate = (dt) => {
    t += dt;
    if (t > next) {
      t = 0;
      next = 3 + r() * 5;
      const a = r() * Math.PI * 2;
      from = new THREE.Vector3(Math.cos(a) * 520, 260 + r() * 160, Math.sin(a) * 520);
      dir = new THREE.Vector3(r() - 0.5, -0.35, r() - 0.5).normalize();
    }
    const k = t / 0.9;
    if (k > 1) {
      mat.opacity = 0;
      return;
    }
    streak.position.copy(from).addScaledVector(dir, k * 260);
    streak.lookAt(streak.position.clone().add(dir));
    streak.rotateX(Math.PI / 2);
    mat.opacity = Math.sin(k * Math.PI) * 0.9;
  };
  decorations.push(streak);
}

export function polishUniverse({ group, glowArt, art, decorations, W, L, H, sd, coverBoxes, planetPos }) {
  // 레인 에너지 흐름 — 가운데 선 위로 밝은 맥이 양쪽 스폰에서 가운데로 흘러든다.
  const laneLen = L * 2 - sd * 2;
  const pulse = pulseTexture().clone();
  pulse.repeat.set(1, laneLen / 2 / 18);
  pulse.needsUpdate = true;
  const pulseMat = additive({ map: pulse, color: 0xc9a8ff, opacity: 0.9, fog: true });
  for (const sz of [-1, 1]) {
    const m = new THREE.Mesh(floorPlane(1.4, laneLen / 2 - 2, 0, sz * (laneLen / 4), 0.05, sz < 0 ? Math.PI : 0), pulseMat);
    group.add(m);
  }
  const pulse2 = pulseTexture().clone();
  pulse2.repeat.set(1, laneLen / 30);
  pulse2.needsUpdate = true;
  const sideMat = additive({ map: pulse2, color: 0x7ee0ff, opacity: 0.6, fog: true });
  for (const sx of [-1, 1]) group.add(new THREE.Mesh(floorPlane(0.6, laneLen, sx * W * 0.32, 0, 0.05, sx > 0 ? 0 : Math.PI), sideMat));
  // 역장 육각 무늬 — 경계 막 위로 천천히 흐르고 숨쉬듯 밝아진다.
  const hex = hexTexture().clone();
  hex.repeat.set(L / 6, H / 6);
  hex.needsUpdate = true;
  const hexMat = additive({ map: hex, color: 0x5fb8ff, opacity: 0.1, side: THREE.DoubleSide });
  const hexW = hex.clone();
  hexW.repeat.set(W / 6, H / 6);
  hexW.needsUpdate = true;
  const hexMatW = additive({ map: hexW, color: 0x5fb8ff, opacity: 0.1, side: THREE.DoubleSide });
  for (const s of [-1, 1]) {
    group.add(new THREE.Mesh(wallPlane(L * 2, H, s * (W - 1.05), H / 2, 0, s > 0 ? "-x" : "+x"), hexMat));
    group.add(new THREE.Mesh(wallPlane(W * 2, H, 0, H / 2, s * (L - 1.05), s > 0 ? "-z" : "+z"), hexMatW));
  }
  let ft = 0;
  const fieldHolder = new THREE.Object3D();
  fieldHolder.userData.animate = (dt) => {
    ft += dt;
    hex.offset.y += dt * 0.02;
    hexW.offset.y += dt * 0.02;
    pulse.offset.y -= dt * 0.9;
    pulse2.offset.y -= dt * 0.5;
    const o = 0.07 + Math.max(0, Math.sin(ft * 0.9)) * 0.07;
    hexMat.opacity = o;
    hexMatW.opacity = o;
  };
  decorations.push(fieldHolder);

  // 엄폐물 옆면의 콘솔 화면 — 긴 두 면에 하나씩(0.06 띄운 판).
  const consoleMat = new THREE.MeshStandardMaterial({ map: consoleTexture(), emissiveMap: consoleTexture(), emissive: 0xffffff, emissiveIntensity: 0.9, roughness: 0.3 });
  for (const b of coverBoxes) {
    const cw = Math.min(b.w * 0.5, 5);
    const ch = cw / 2;
    if (b.h < ch + 1.6) continue;
    const y = Math.min(b.h - ch / 2 - 1, 3.4);
    art.add(consoleMat, wallPlane(cw, ch, b.x, y, b.z + b.d / 2 + 0.07, "+z"));
    art.add(consoleMat, wallPlane(cw, ch, b.x, y, b.z - b.d / 2 - 0.07, "-z"));
  }

  // 가스 행성의 대기 빛무리 — 행성 뒤로 번지는 주황빛.
  const atmo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: radialGlowTexture({ key: "polish-atmo", stops: [[0, 0], [0.42, 0], [0.48, 0.85], [0.62, 0.22], [1, 0]] }),
    color: 0xffb27a, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending,
  }));
  atmo.scale.setScalar(360);
  atmo.position.copy(planetPos);
  atmo.renderOrder = -91;
  group.add(atmo);

  stationRing(group, decorations, new THREE.Vector3(-520, 230, -260));
  cruiser(group, decorations);
  shootingStars(group, decorations);

  // 셔틀 넷 — 갑판 둘레 바깥을 돌며 엔진 꼬리를 끈다.
  const shuttleMat = standard(0x8a93a8, { metalness: 0.6, roughness: 0.35 });
  const flame = additive({ map: radialGlowTexture({ key: "polish-engine" }), color: 0x7ee0ff, opacity: 0.9 });
  const shuttles = [];
  for (let i = 0; i < 4; i++) {
    const s = new THREE.Group();
    const body = new THREE.Mesh(new THREE.ConeGeometry(1.4, 6, 6), shuttleMat);
    body.rotation.x = Math.PI / 2;
    const wing = new THREE.Mesh(new THREE.BoxGeometry(6, 0.25, 2), shuttleMat);
    wing.position.z = -1.2;
    const jet = new THREE.Sprite(flame);
    jet.scale.setScalar(4);
    jet.position.z = -3.6;
    s.add(body, wing, jet);
    group.add(s);
    shuttles.push({ s, rx: W + 70 + i * 22, rz: L + 70 + i * 22, y: 30 + i * 16, ph: i * 1.6, sp: (0.05 + i * 0.01) * (i % 2 ? 1 : -1) });
  }
  const sh = new THREE.Object3D();
  sh.userData.animate = (dt) => {
    for (const p of shuttles) {
      p.ph += dt * p.sp;
      p.s.position.set(Math.cos(p.ph) * p.rx, p.y + Math.sin(p.ph * 3) * 3, Math.sin(p.ph) * p.rz);
      p.s.rotation.y = Math.atan2(-Math.sin(p.ph) * p.rx * p.sp, Math.cos(p.ph) * p.rz * p.sp);
    }
  };
  decorations.push(sh);
}
