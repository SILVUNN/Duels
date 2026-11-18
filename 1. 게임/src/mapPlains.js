// 바람의 평원 맵 — 사용자 요청 "엄청 넓은 맵도 만들어줘"(0. 설계/6. 맵/8. 바람의 평원 맵.md).
//
// 해 질 녘의 고원 초원이다. 앞의 일곱 맵(낮의 흰 경기장 · 해 질 녘 사막 요새 · 밤의 네온 도시 · 우주 정거장 · 노을의 벚꽃 신사 ·
// 극야의 설원 · 비 오는 항구)과 겹치지 않게 금빛 들판으로 골랐다. **가장 넓은 맵**이다 — 340 × 480, 항구 야적장의 2배 넓이.
// **일반 매치 전용**이다(3. 서버/match.py의 NORMAL_MAPS).
//
// 판정(충돌 상자 · 사격 차폐 · 스폰)은 config.js의 PLAINS_MAP 표가 정한다. 항구처럼 보이지 않는 판정 상자를 놓고 그 위에 보이는
// 것을 짓는다. 사분면 하나만 적고 네 방향으로 뒤집으므로 두 진영이 정확히 대칭이다. 바닥은 평평하다(판정은 평평한 바닥 + 상자만
// 안다) — 언덕 · 산은 담 밖에만 있다.
//
// 보이는 것:
//   - 들판: 풀 무늬 바닥 + 바람에 눕는 풀포기(셰이더) · 들꽃, 가운데와 수로 밑을 지나는 흙길, 선돌 원 둘레의 자갈 마당
//   - 한가운데 선돌 원(선돌 여덟 + 위에 얹힌 돌보 넷 + 제단), 들판의 외딴 선돌
//   - 무너진 돌 수로(기둥 · 아치 · 윗길 · 부서진 끝), 풍차(돌아가는 날개), 무너진 망루, 허물어진 담, 돌담, 나무 울타리,
//     건초(둥근 단 · 쌓은 단), 수레, 바위, 참나무
//   - 담: 보이지 않는 벽 + 낮은 나무 울타리. 밖은 굽이치는 언덕(먼 나무들)과 안개 속 산줄기 — 끝없이 트인 느낌
//   - 움직임: 풀 · 풍차 날개 · 흘러가는 구름 · 높이 도는 새 떼 · 바람에 날리는 홀씨
//
// 실제 광원은 쓰지 않는다 — 낮은 해(그림자)와 하늘빛만 쓴다.

import * as THREE from "three";
import { PLAINS_MAP } from "./config.js";
import {
  skyDome, standard, decal, worldUV, rng, css, canvasTexture, speckle, blotches, tone, radialGlowTexture,
} from "./mapArt.js";
import { teamSpawns, buildSpawnZone, buildBoundaryWalls, buildCeiling } from "./map.js";
import { SBatch, place, cyl, boxG } from "./mapSakura.js";

// 낮게 깔린 해 — 긴 그림자가 들판에 눕는다.
const SUN_DIR = [-0.55, 0.42, -0.5];

// ── 텍스처 ───────────────────────────────────────────────────────────────────────
// 풀밭 — 초록 바탕에 마른 풀빛 얼룩, 짧은 풀잎 획 수천 개.
function grassTexture() {
  return canvasTexture("plains:grass", 1024, 1024, (g, w, h, r) => {
    g.fillStyle = css(0x6a8a3a);
    g.fillRect(0, 0, w, h);
    blotches(g, w, h, r, 40, 0x93aa4c, 0.45, 40, 180);
    blotches(g, w, h, r, 34, 0x4b6a29, 0.45, 30, 150);
    blotches(g, w, h, r, 16, 0xb79c58, 0.28, 30, 130); // 마른 풀
    g.lineWidth = 1;
    for (let i = 0; i < 12000; i++) {
      const x = r() * w;
      const y = r() * h;
      g.strokeStyle = r() < 0.5 ? css(0x3c5a20, 0.45) : css(0xb0c86a, 0.4);
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + (r() - 0.5) * 3, y - 3 - r() * 7);
      g.stroke();
    }
    speckle(g, w, h, r, 4000, 0x2f4818, 0xd8dc8c, 0.4);
  });
}
// 흙길 — 가운데는 다져진 흙과 바퀴 자국, 양 가장자리는 풀 속으로 흐려진다(알파).
function dirtPathTexture() {
  return canvasTexture("plains:path", 256, 512, (g, w, h, r) => {
    const base = g.createLinearGradient(0, 0, w, 0);
    base.addColorStop(0, "rgba(138,112,74,0)");
    base.addColorStop(0.18, "rgba(138,112,74,0.85)");
    base.addColorStop(0.5, "rgba(150,122,82,0.95)");
    base.addColorStop(0.82, "rgba(138,112,74,0.85)");
    base.addColorStop(1, "rgba(138,112,74,0)");
    g.fillStyle = base;
    g.fillRect(0, 0, w, h);
    for (const cx of [0.34, 0.66]) { // 바퀴 자국
      g.fillStyle = "rgba(96,76,50,0.35)";
      g.fillRect(w * cx - 6, 0, 12, h);
    }
    for (let i = 0; i < 1600; i++) { // 자갈
      const x = w * (0.15 + r() * 0.7);
      const y = r() * h;
      g.fillStyle = r() < 0.5 ? "rgba(70,56,38,0.5)" : "rgba(196,176,136,0.5)";
      g.fillRect(x, y, 1 + r() * 3, 1 + r() * 2);
    }
    for (let i = 0; i < 60; i++) { // 길 가운데 풀 줄기
      const x = w * (0.47 + (r() - 0.5) * 0.08);
      const y = r() * h;
      g.strokeStyle = "rgba(92,120,52,0.6)";
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + (r() - 0.5) * 4, y - 6);
      g.stroke();
    }
  });
}
// 선돌 원 둘레 자갈 마당 — 가운데는 짙고 가장자리는 풀 속으로 흐려지는 원.
function gravelYardTexture() {
  return canvasTexture("plains:yard", 512, 512, (g, w, h, r) => {
    const grad = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    grad.addColorStop(0, "rgba(150,132,100,0.95)");
    grad.addColorStop(0.7, "rgba(140,122,92,0.85)");
    grad.addColorStop(1, "rgba(140,122,92,0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 9000; i++) {
      const a = r() * Math.PI * 2;
      const d = Math.sqrt(r()) * w * 0.46;
      g.fillStyle = r() < 0.5 ? "rgba(90,78,58,0.5)" : "rgba(214,200,170,0.5)";
      g.fillRect(w / 2 + Math.cos(a) * d, h / 2 + Math.sin(a) * d, 1 + r() * 2.5, 1 + r() * 2);
    }
  });
}
// 오래된 돌 — 회갈색 바탕, 짙은 얼룩, 노란 · 연두 이끼(지의류), 잔금.
function stoneTexture() {
  return canvasTexture("plains:stone", 512, 512, (g, w, h, r) => {
    g.fillStyle = css(0x908a7c);
    g.fillRect(0, 0, w, h);
    blotches(g, w, h, r, 30, 0x6c675c, 0.4, 20, 90);
    blotches(g, w, h, r, 20, 0xb4ae9e, 0.3, 20, 80);
    blotches(g, w, h, r, 26, 0xc9b55a, 0.35, 4, 22); // 노란 지의류
    blotches(g, w, h, r, 18, 0x7d8c4c, 0.35, 6, 26); // 이끼
    speckle(g, w, h, r, 9000, 0x4a463e, 0xd8d2c2, 0.5);
    g.lineCap = "round";
    for (let i = 0; i < 18; i++) {
      g.strokeStyle = css(0x3e3a33, 0.45);
      g.lineWidth = 1 + r() * 1.5;
      let x = r() * w;
      let y = r() * h;
      g.beginPath();
      g.moveTo(x, y);
      for (let k = 0; k < 5; k++) {
        x += (r() - 0.5) * 50;
        y += (r() - 0.5) * 50;
        g.lineTo(x, y);
      }
      g.stroke();
    }
  });
}
// 나무판 — 세로 결, 옹이, 판 사이 줄눈.
function woodTexture() {
  return canvasTexture("plains:wood", 512, 512, (g, w, h, r) => {
    g.fillStyle = css(0x7c5c3c);
    g.fillRect(0, 0, w, h);
    const boards = 4;
    for (let b = 0; b < boards; b++) {
      const x0 = (b * w) / boards;
      g.fillStyle = css(tone(0x7c5c3c, (r() - 0.5) * 0.25));
      g.fillRect(x0 + 2, 0, w / boards - 4, h);
      for (let i = 0; i < 40; i++) { // 결
        g.strokeStyle = css(0x4f3a24, 0.25 + r() * 0.25);
        g.lineWidth = 1;
        const x = x0 + 4 + r() * (w / boards - 8);
        g.beginPath();
        g.moveTo(x, 0);
        g.bezierCurveTo(x + (r() - 0.5) * 8, h * 0.3, x + (r() - 0.5) * 8, h * 0.7, x, h);
        g.stroke();
      }
      g.fillStyle = css(0x3a2a18, 0.8); // 줄눈
      g.fillRect(x0, 0, 2, h);
    }
    for (let i = 0; i < 6; i++) { // 옹이
      const x = r() * w;
      const y = r() * h;
      const grad = g.createRadialGradient(x, y, 0, x, y, 7);
      grad.addColorStop(0, "rgba(50,34,20,0.85)");
      grad.addColorStop(1, "rgba(50,34,20,0)");
      g.fillStyle = grad;
      g.fillRect(x - 8, y - 8, 16, 16);
    }
    speckle(g, w, h, r, 2000, 0x3a2a18, 0xa88a64, 0.35);
  });
}
// 짚 — 금빛 바탕에 가는 짚 가닥이 이리저리.
function strawTexture() {
  return canvasTexture("plains:straw", 512, 512, (g, w, h, r) => {
    g.fillStyle = css(0xcfa652);
    g.fillRect(0, 0, w, h);
    blotches(g, w, h, r, 20, 0xa8823a, 0.35, 20, 80);
    g.lineWidth = 1.2;
    for (let i = 0; i < 6000; i++) {
      const x = r() * w;
      const y = r() * h;
      const a = (r() - 0.5) * 0.9;
      const len = 6 + r() * 16;
      g.strokeStyle = r() < 0.55 ? css(0xf0d48a, 0.55) : css(0x8a6a2c, 0.5);
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
      g.stroke();
    }
  });
}
// 둥근 건초 단의 옆면 — 말린 짚의 소용돌이.
function baleEndTexture() {
  return canvasTexture("plains:baleEnd", 256, 256, (g, w, h, r) => {
    g.fillStyle = css(0xc49a48);
    g.fillRect(0, 0, w, h);
    g.lineWidth = 2;
    for (let k = 0; k < 3; k++) {
      g.strokeStyle = css(k === 1 ? 0x8a6a2c : 0xe8cc80, 0.55);
      g.beginPath();
      for (let a = 0; a < Math.PI * 14; a += 0.1) {
        const rr = (a / (Math.PI * 14)) * w * 0.48 + k * 1.5;
        const x = w / 2 + Math.cos(a) * rr;
        const y = h / 2 + Math.sin(a) * rr;
        if (a === 0) g.moveTo(x, y);
        else g.lineTo(x, y);
      }
      g.stroke();
    }
    speckle(g, w, h, r, 900, 0x6a4e1e, 0xf2dc9a, 0.5);
  });
}
// 회벽 — 풍차 몸통. 아래쪽 흙때, 빗물 자국.
function plasterTexture() {
  return canvasTexture("plains:plaster", 512, 512, (g, w, h, r) => {
    g.fillStyle = css(0xe6dcc6);
    g.fillRect(0, 0, w, h);
    blotches(g, w, h, r, 26, 0xc9bc9e, 0.35, 20, 90);
    const grime = g.createLinearGradient(0, h, 0, h * 0.65);
    grime.addColorStop(0, "rgba(110,92,60,0.5)");
    grime.addColorStop(1, "rgba(110,92,60,0)");
    g.fillStyle = grime;
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 26; i++) {
      const x = r() * w;
      const len = 40 + r() * 160;
      const s = g.createLinearGradient(0, 0, 0, len);
      s.addColorStop(0, "rgba(120,104,76,0.28)");
      s.addColorStop(1, "rgba(120,104,76,0)");
      g.fillStyle = s;
      g.fillRect(x, 0, 2 + r() * 3, len);
    }
    speckle(g, w, h, r, 3000, 0x9a8c6c, 0xffffff, 0.3);
  });
}
// 너와 지붕 — 겹겹이 엇갈린 나무 비늘.
function roofTexture() {
  return canvasTexture("plains:roof", 512, 512, (g, w, h, r) => {
    g.fillStyle = css(0x4e3424);
    g.fillRect(0, 0, w, h);
    const rows = 10;
    const rh = h / rows;
    for (let j = 0; j < rows; j++) {
      const off = (j % 2) * 16;
      for (let x = -32 + off; x < w; x += 32) {
        g.fillStyle = css(tone(0x5a3c28, (r() - 0.5) * 0.3));
        g.fillRect(x + 1, j * rh, 30, rh - 2);
        g.fillStyle = "rgba(20,12,6,0.5)";
        g.fillRect(x + 1, j * rh + rh - 5, 30, 3);
      }
    }
    blotches(g, w, h, r, 14, 0x6a7a3a, 0.3, 10, 40); // 이끼
  });
}
// 구름 한 덩이 — 둥근 빛을 여럿 겹친다.
function cloudTexture() {
  return canvasTexture("plains:cloud", 512, 256, (g, w, h, r) => {
    for (let i = 0; i < 26; i++) {
      const x = w * (0.18 + r() * 0.64);
      const y = h * (0.42 + (r() - 0.5) * 0.3);
      const rad = 40 + r() * 70;
      const grad = g.createRadialGradient(x, y, 0, x, y, rad);
      grad.addColorStop(0, "rgba(255,246,232,0.55)");
      grad.addColorStop(1, "rgba(255,246,232,0)");
      g.fillStyle = grad;
      g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
  });
}

function plainsMaterials() {
  const stone = stoneTexture();
  const wood = woodTexture();
  return {
    grass: standard(0xffffff, { map: grassTexture(), roughness: 1 }),
    path: decal({ map: dirtPathTexture(), roughness: 1 }),
    yard: decal({ map: gravelYardTexture(), roughness: 1 }),
    stone: standard(0xffffff, { map: stone, roughness: 0.95 }),
    stoneDark: standard(0xbdb6a6, { map: stone, roughness: 0.95 }),
    stoneLight: standard(0xfff8ea, { map: stone, roughness: 0.92 }),
    wood: standard(0xffffff, { map: wood, roughness: 0.9 }),
    woodDark: standard(0x9a7c62, { map: wood, roughness: 0.9 }),
    straw: standard(0xffffff, { map: strawTexture(), roughness: 1 }),
    baleEnd: standard(0xffffff, { map: baleEndTexture(), roughness: 1 }),
    plaster: standard(0xffffff, { map: plasterTexture(), roughness: 0.92 }),
    roof: standard(0xffffff, { map: roofTexture(), roughness: 0.9 }),
    cloth: standard(0xefe4cc, { roughness: 0.95, side: THREE.DoubleSide }),
    bark: standard(0x8a6a4c, { map: wood, roughness: 0.95 }),
    leaves: standard(0xffffff, { vertexColors: true, roughness: 0.9, flatShading: true }),
    iron: standard(0x3c3a38, { roughness: 0.55, metalness: 0.6 }),
    dark: standard(0x1c1814, { roughness: 1 }),
    twine: standard(0x5a4426, { roughness: 1 }),
    hills: standard(0xffffff, { vertexColors: true, roughness: 1 }),
  };
}

// ── 조각 짓기 — 판정 상자(p.w × p.h × p.d, 바닥이 p.y ?? 0) 안에 들어가게 짓는다 ────────────────────────────────
// 선돌 — 위가 살짝 좁은 다각 기둥, 꼭대기는 비스듬히 깨졌다.
function buildMenhir(b, M, r, p) {
  const g = cyl(0.42, 0.5, 1, 6, 1);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    if (pos.getY(i) > 0.4) pos.setY(i, pos.getY(i) - (pos.getX(i) + 0.5) * 0.08); // 비스듬히 깨진 꼭대기
  }
  pos.needsUpdate = true;
  g.computeVertexNormals();
  worldUV(place(g, { x: p.x, y: p.h / 2, z: p.z, sx: p.w, sy: p.h, sz: p.d, ry: r() * 0.3 - 0.15 }), 6);
  b.add(M.stoneDark, g);
}

// 선돌 원 위의 돌보 — 사분면마다 두 선돌을 잇는다(보이는 것만 — 판정은 선돌 기둥뿐이다).
function buildLintels(b, M, stones) {
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const a = stones.find((s) => Math.sign(s.x) === sx && Math.sign(s.z) === sz && Math.abs(s.x) > Math.abs(s.z));
      const c = stones.find((s) => Math.sign(s.x) === sx && Math.sign(s.z) === sz && Math.abs(s.x) < Math.abs(s.z));
      if (!a || !c) continue;
      const mx = (a.x + c.x) / 2;
      const mz = (a.z + c.z) / 2;
      const len = Math.hypot(a.x - c.x, a.z - c.z) + 3.4;
      const ang = Math.atan2(a.z - c.z, a.x - c.x);
      b.add(M.stone, worldUV(place(boxG(len, 1.5, 2.4), { x: mx, y: a.h + 0.7, z: mz, ry: -ang }), 6));
    }
  }
}

function buildAltar(b, M, p) {
  b.add(M.stone, worldUV(place(boxG(p.w, p.h - 0.4, p.d), { x: p.x, y: (p.h - 0.4) / 2, z: p.z }), 4));
  b.add(M.stoneLight, worldUV(place(boxG(p.w - 0.4, 0.4, p.d - 0.4), { x: p.x, y: p.h - 0.2, z: p.z }), 4)); // 윗판
}

// 수로 기둥 — 판정 상자 그대로의 돌기둥 + 위쪽 띠돌.
function buildPier(b, M, p) {
  b.box(M.stone, p.w, p.h, p.d, p.x, p.h / 2, p.z, 5);
  b.box(M.stoneLight, p.w + 0.5, 0.7, p.d + 0.5, p.x, 9.2, p.z, 4); // 아치가 시작되는 띠(머리 위)
}

// 수로 윗길 + 기둥 사이 아치. 아치는 기둥 면에서 높이 9로 시작해 가운데 13까지 오른다 — 사람 키(6.8)보다 높아 밑으로 지나갈 때
// 머리가 돌에 묻히지 않는다. 안쪽 끝(가운데 길 쪽)은 부서져 들쭉날쭉하다.
function buildAqueduct(b, M, r, deck, piers) {
  const y0 = deck.y ?? 16;
  b.box(M.stone, deck.w, deck.h, deck.d, deck.x, y0 + deck.h / 2, deck.z, 5);
  b.box(M.stoneLight, deck.w, 0.35, deck.d + 0.4, deck.x, y0 + deck.h - 0.17, deck.z, 4); // 윗돌
  const xs = piers.filter((q) => q.z === deck.z && Math.abs(q.x - deck.x) <= deck.w / 2).map((q) => q.x).sort((a, c) => a - c);
  const thick = deck.d - 1;
  for (let i = 0; i + 1 < xs.length; i++) {
    const a = xs[i] + 2.5;
    const c = xs[i + 1] - 2.5;
    const half = (c - a) / 2;
    const shape = new THREE.Shape();
    shape.moveTo(-half, y0);
    shape.lineTo(half, y0);
    shape.lineTo(half, 9);
    for (let k = 1; k < 24; k++) {
      const t = k / 24;
      const x = half - t * half * 2;
      shape.lineTo(x, 9 + 4 * (1 - (x / half) ** 2));
    }
    shape.lineTo(-half, 9);
    shape.closePath();
    const g = new THREE.ExtrudeGeometry(shape, { depth: thick, bevelEnabled: false, curveSegments: 4 });
    g.translate((a + c) / 2, 0, deck.z - thick / 2);
    b.add(M.stone, worldUV(g, 5));
  }
  // 부서진 안쪽 끝 — 가운데에 가까운 쪽 끝에 들쭉날쭉한 돌덩이.
  const inner = Math.abs(deck.x - deck.w / 2) < Math.abs(deck.x + deck.w / 2) ? deck.x - deck.w / 2 : deck.x + deck.w / 2;
  const dir = Math.sign(deck.x) || 1;
  for (let k = 0; k < 5; k++) {
    const w = 1.2 + r() * 1.6;
    const h = 1 + r() * 2.2;
    b.add(M.stoneDark, worldUV(place(boxG(w, h, 1.4 + r() * 2), {
      x: inner + dir * (-0.5 + r() * 1.4), y: y0 + deck.h - h / 2 + r() * 0.8, z: deck.z + (r() - 0.5) * 3, rz: (r() - 0.5) * 0.6, ry: (r() - 0.5) * 0.5,
    }), 4));
  }
}

// 돌무더기(무너진 수로 조각) — 크고 작은 돌덩이를 판정 상자 안에 쌓는다.
function buildRubble(b, M, r, p) {
  b.add(M.stone, worldUV(place(boxG(p.w * 0.92, p.h * 0.55, p.d * 0.85), { x: p.x, y: p.h * 0.275, z: p.z, ry: 0.06 }), 5));
  for (let k = 0; k < 7; k++) {
    const w = p.w * (0.18 + r() * 0.25);
    const h = p.h * (0.25 + r() * 0.3);
    const d = p.d * (0.3 + r() * 0.35);
    const x = p.x + (r() - 0.5) * (p.w - w) * 0.9;
    const z = p.z + (r() - 0.5) * (p.d - d) * 0.9;
    const y = Math.min(p.h - h / 2, p.h * 0.55 + h * (r() * 0.6));
    b.add(r() < 0.5 ? M.stone : M.stoneDark, worldUV(place(boxG(w, h, d), { x, y, z, ry: (r() - 0.5) * 0.6, rz: (r() - 0.5) * 0.3 }), 4));
  }
}

// 풍차 — 회벽 몸통 + 돌 밑동 + 너와 지붕. 날개는 따로(돌아간다, sailHub로 돌려준다). 날개는 가운데 길(x = 0) 쪽을 본다.
function buildWindmill(b, M, p) {
  b.add(M.stone, worldUV(place(cyl(3.95, 3.95, 1.6, 24), { x: p.x, y: 0.8, z: p.z }), 4));
  b.add(M.plaster, worldUV(place(cyl(3.0, 3.85, 15, 24), { x: p.x, y: 1.6 + 7.5, z: p.z }), 8));
  b.add(M.woodDark, place(cyl(3.3, 3.3, 0.5, 24), { x: p.x, y: 16.6, z: p.z })); // 지붕 받침
  const cap = new THREE.SphereGeometry(3.4, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2);
  b.add(M.roof, worldUV(place(cap, { x: p.x, y: 16.8, z: p.z, sy: 1.25 }), 4));
  const face = -Math.sign(p.x) || -1; // 날개가 보는 쪽(x)
  // 문 · 창 — 날개 쪽 면.
  b.add(M.woodDark, place(boxG(0.2, 2.8, 1.8), { x: p.x + face * 3.82, y: 3.0, z: p.z }));
  b.add(M.dark, place(boxG(0.2, 1.2, 0.9), { x: p.x + face * 3.45, y: 8.5, z: p.z }));
  b.add(M.dark, place(boxG(0.9, 1.2, 0.2), { x: p.x, y: 12, z: p.z + 3.2 }));
  // 날개 축 — 지붕 아래에서 날개 쪽으로 튀어나온다.
  b.add(M.woodDark, place(cyl(0.45, 0.45, 2.4, 10), { x: p.x + face * 3.4, y: 18.6, z: p.z, rz: Math.PI / 2 }));
  return { x: p.x + face * 4.7, y: 18.6, z: p.z, face };
}

// 풍차 날개 넷 — 살대 틀 + 돛천. 한 덩어리 메시라 통째로 돌린다(돌아가는 축은 x).
function buildSails(M, hub) {
  const geos = [];
  const cloth = [];
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2;
    const spar = place(boxG(0.3, 10.6, 0.3), { y: 5.6 });
    const frame = [spar];
    for (let j = 0; j < 7; j++) frame.push(place(boxG(0.18, 0.16, 2.4), { y: 2.2 + j * 1.35, z: 1.25 }));
    frame.push(place(boxG(0.16, 9.4, 0.16), { y: 6.6, z: 2.4 }));
    for (const f of frame) geos.push(place(f, { rx: a }));
    cloth.push(place(new THREE.PlaneGeometry(2.2, 8.6).rotateY(Math.PI / 2), { y: 6.6, z: 1.25, x: 0.05, rx: a }));
  }
  const group = new THREE.Group();
  const merge = (list, mat) => {
    const b = new SBatch();
    for (const g of list) b.add(mat, g);
    const tmp = new THREE.Group();
    b.flush(tmp, { castShadow: true, receiveShadow: false });
    for (const m of [...tmp.children]) group.add(m);
  };
  merge(geos, M.woodDark);
  merge(cloth, M.cloth);
  group.add(new THREE.Mesh(cyl(0.7, 0.7, 0.8, 12).rotateZ(Math.PI / 2), M.iron)); // 축 머리
  group.position.set(hub.x, hub.y, hub.z);
  if (hub.face > 0) group.rotation.y = Math.PI;
  return group;
}

// 무너진 망루 — 판정 상자 그대로의 돌탑, 꼭대기에 성가퀴(군데군데 빠졌다), 활 쏘는 틈, 밑동 띠돌.
function buildTower(b, M, r, p) {
  b.box(M.stone, p.w, p.h, p.d, p.x, p.h / 2, p.z, 6);
  b.box(M.stoneLight, p.w + 0.3, 0.8, p.d + 0.3, p.x, p.h - 0.4, p.z, 4);
  const hw = p.w / 2;
  const hd = p.d / 2;
  for (let k = -2; k <= 2; k++) {
    for (const [ox, oz, rot] of [[k * 2.4, hd - 0.6, 0], [k * 2.4, -hd + 0.6, 0], [hw - 0.6, k * 2.4, 1], [-hw + 0.6, k * 2.4, 1]]) {
      if (r() < 0.3) continue; // 무너져 빠진 자리
      const h = 1.4 + r() * 0.6;
      b.add(M.stone, worldUV(place(boxG(rot ? 1.2 : 1.6, h, rot ? 1.6 : 1.2), { x: p.x + ox, y: p.h + h / 2, z: p.z + oz }), 4));
    }
  }
  for (const [ox, oz, rot] of [[0, hd, 0], [0, -hd, 0], [hw, 0, 1], [-hw, 0, 1]]) { // 활 쏘는 틈
    for (const y of [7, 12]) b.add(M.dark, place(boxG(rot ? 0.12 : 0.5, 2.2, rot ? 0.5 : 0.12), { x: p.x + ox * 1.002, y, z: p.z + oz * 1.002 }));
  }
}

// 허물어진 담 — 들쭉날쭉한 윗선. 판정 상자(높이 8)를 넘지 않는다.
function buildRuinWall(b, M, r, p) {
  const along = p.w >= p.d;
  const len = along ? p.w : p.d;
  const thick = along ? p.d : p.w;
  const n = 7;
  const seg = len / n;
  for (let k = 0; k < n; k++) {
    const h = p.h * (0.78 + r() * 0.22);
    const off = -len / 2 + seg * (k + 0.5);
    b.box(M.stone, along ? seg : thick, h, along ? thick : seg, p.x + (along ? off : 0), h / 2, p.z + (along ? 0 : off), 5);
  }
  for (let k = 0; k < 6; k++) { // 발밑에 떨어진 돌
    const s = 0.5 + r() * 0.9;
    b.add(M.stoneDark, place(boxG(s, s * 0.7, s), { x: p.x + (r() - 0.5) * len * 0.9, y: s * 0.35, z: p.z + (along ? 1 : 0) * (r() < 0.5 ? -1 : 1) * (thick / 2 + s * 0.4), ry: r() }));
  }
}

// 돌담 — 쌓은 돌 몸통 + 윗줄에 세워 박은 돌.
function buildLowWall(b, M, r, p) {
  const along = p.w >= p.d;
  const len = along ? p.w : p.d;
  b.box(M.stone, p.w, p.h - 0.45, p.d, p.x, (p.h - 0.45) / 2, p.z, 3);
  const n = Math.round(len / 0.9);
  for (let k = 0; k < n; k++) {
    const off = -len / 2 + (k + 0.5) * (len / n);
    const h = 0.35 + r() * 0.1;
    b.add(k % 2 ? M.stoneDark : M.stone, place(boxG(along ? len / n * 0.92 : p.w, h, along ? p.d : len / n * 0.92), {
      x: p.x + (along ? off : 0), y: p.h - 0.45 + h / 2, z: p.z + (along ? 0 : off),
    }));
  }
}

// 나무 울타리 — 기둥 + 가로대 둘.
function buildFence(b, M, p) {
  const along = p.w >= p.d;
  const len = along ? p.w : p.d;
  const n = Math.max(2, Math.round(len / 3.2));
  for (let k = 0; k <= n; k++) {
    const off = -len / 2 + (len * k) / n;
    b.add(M.woodDark, place(boxG(0.32, p.h, 0.32), { x: p.x + (along ? off : 0), y: p.h / 2, z: p.z + (along ? 0 : off), ry: (k % 3) * 0.05 }));
  }
  for (const y of [0.85, 1.75]) {
    b.add(M.wood, place(boxG(along ? len : 0.14, 0.22, along ? 0.14 : len), { x: p.x, y, z: p.z }));
  }
}

// 둥근 건초 단 — 누운 원통(긴 쪽이 판정 상자의 긴 변), 옆면은 소용돌이.
function buildHay(b, M, p) {
  const along = p.w >= p.d;
  const len = along ? p.w : p.d;
  const rad = p.h / 2;
  const rot = along ? { rz: Math.PI / 2 } : { rx: Math.PI / 2 };
  b.add(M.straw, place(new THREE.CylinderGeometry(rad, rad, len, 24, 1, true), { x: p.x, y: rad, z: p.z, ...rot }));
  for (const s of [-1, 1]) {
    const cap = new THREE.CircleGeometry(rad, 24);
    if (along) cap.rotateY(s * Math.PI / 2);
    else if (s < 0) cap.rotateY(Math.PI);
    b.add(M.baleEnd, place(cap, { x: p.x + (along ? s * len / 2 : 0), y: rad, z: p.z + (along ? 0 : s * len / 2) }));
  }
  b.add(M.twine, place(new THREE.CylinderGeometry(rad + 0.02, rad + 0.02, 0.08, 24, 1, true), { x: p.x, y: rad, z: p.z, ...rot }));
}

// 쌓은 건초 — 아래 둘, 위 하나. 끈 두 줄씩.
function buildHayStack(b, M, p) {
  const along = p.w >= p.d;
  const unit = (along ? p.w : p.d) / 2 - 0.05;
  const depth = (along ? p.d : p.w) - 0.1;
  const h = p.h / 2 - 0.02;
  const put = (off, y) => {
    const x = p.x + (along ? off : 0);
    const z = p.z + (along ? 0 : off);
    b.box(M.straw, along ? unit : depth, h, along ? depth : unit, x, y + h / 2, z, 2.5);
    for (const t of [-0.25, 0.25]) {
      b.add(M.twine, place(boxG(along ? 0.08 : depth + 0.04, h + 0.04, along ? depth + 0.04 : 0.08), {
        x: x + (along ? t * unit : 0), y: y + h / 2, z: z + (along ? 0 : t * unit),
      }));
    }
  };
  put(-unit / 2 - 0.02, 0);
  put(unit / 2 + 0.02, 0);
  put(0.3, h + 0.02);
}

// 수레 — 판자 바닥 · 옆판 · 큰 바퀴 둘 · 끌채, 짐칸에 건초. 긴 쪽이 z.
function buildCart(b, M, p) {
  const len = p.d;
  b.add(M.wood, place(boxG(p.w - 0.6, 0.35, len - 2.2), { x: p.x, y: 1.6, z: p.z - 0.6 }));
  for (const s of [-1, 1]) b.add(M.woodDark, place(boxG(0.18, 1.0, len - 2.2), { x: p.x + s * (p.w / 2 - 0.4), y: 2.25, z: p.z - 0.6 }));
  b.add(M.woodDark, place(boxG(p.w - 0.6, 1.0, 0.18), { x: p.x, y: 2.25, z: p.z - len / 2 + 0.5 }));
  for (const s of [-1, 1]) {
    const wheel = new THREE.TorusGeometry(1.35, 0.14, 8, 22);
    wheel.rotateY(Math.PI / 2);
    b.add(M.woodDark, place(wheel, { x: p.x + s * (p.w / 2 - 0.12), y: 1.5, z: p.z - 0.4 }));
    for (let k = 0; k < 6; k++) {
      b.add(M.wood, place(boxG(0.1, 2.6, 0.12), { x: p.x + s * (p.w / 2 - 0.12), y: 1.5, z: p.z - 0.4, rx: (k / 6) * Math.PI }));
    }
    b.add(M.iron, place(cyl(0.22, 0.22, 0.4, 10), { x: p.x + s * (p.w / 2 - 0.12), y: 1.5, z: p.z - 0.4, rz: Math.PI / 2 }));
    b.add(M.woodDark, place(boxG(0.14, 0.14, 2.4), { x: p.x + s * 0.7, y: 1.2, z: p.z + len / 2 - 1.2, rx: 0.25 })); // 끌채
  }
  b.add(M.straw, place(boxG(p.w - 1.0, 1.0, len - 3.0), { x: p.x, y: 2.3, z: p.z - 0.6 }));
}

// 바위 — 울퉁불퉁한 덩어리(같은 꼭짓점은 같은 만큼 밀어 틈이 나지 않게).
function buildBoulder(b, M, r, p) {
  const g = new THREE.IcosahedronGeometry(1, 1);
  const pos = g.attributes.position;
  const seed = r() * 1000;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const k = 0.82 + 0.18 * Math.sin(x * 4.1 + seed) * Math.cos(z * 3.7 + seed * 0.5) + 0.08 * Math.sin(y * 6.3 + seed);
    pos.setXYZ(i, x * k, Math.max(-0.55, y * k), z * k);
  }
  g.computeVertexNormals();
  // 밀린 덩어리의 반지름은 최대 1.08, 밑은 -0.55에서 자른다 — 판정 상자(w × h × d) 안에 딱 들어가게 줄여 놓는다(사람이 바위 겉면에
  // 파묻혀 보이지 않게). 돌리면 대각선이 상자를 넘으므로 돌리지 않는다.
  b.add(M.stone, worldUV(place(g, { x: p.x, y: p.h * 0.337, z: p.z, sx: p.w * 0.46, sy: p.h * 0.613, sz: p.d * 0.46 }), 5));
}

// 참나무 — 굽은 줄기, 굵은 가지, 둥근 잎 덩이 여럿(위가 밝다). 잎은 머리 위(높이 8 이상)에만 있다.
function buildTree(b, M, r, p, leafColors) {
  b.add(M.bark, place(cyl(0.75, 1.15, 9, 10), { x: p.x, y: 4.5, z: p.z, rz: (r() - 0.5) * 0.06 }));
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2 + r();
    b.add(M.bark, place(cyl(0.25, 0.45, 4.2, 6), { x: p.x + Math.cos(a) * 1.3, y: 9.5, z: p.z + Math.sin(a) * 1.3, rz: Math.cos(a) * 0.7, rx: -Math.sin(a) * 0.7 }));
  }
  for (let k = 0; k < 7; k++) {
    const a = r() * Math.PI * 2;
    const d = k === 0 ? 0 : 2.5 + r() * 2.5;
    const rad = k === 0 ? 4.6 : 2.8 + r() * 1.6;
    const g = new THREE.IcosahedronGeometry(rad, 1);
    const pos = g.attributes.position;
    const col = new Float32Array(pos.count * 3);
    const c = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i) / rad;
      c.setHex(leafColors[(i + k) % leafColors.length]).multiplyScalar(0.7 + 0.45 * (y * 0.5 + 0.5));
      col.set([c.r, c.g, c.b], i * 3);
    }
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    b.add(M.leaves, place(g, { x: p.x + Math.cos(a) * d, y: 12 + (r() - 0.3) * 2.4, z: p.z + Math.sin(a) * d, sy: 0.8 }));
  }
}

// ── 바닥 그림 ───────────────────────────────────────────────────────────────────────
// 흙길 한 줄 — 가운데 선(points: [x, z] 목록)을 따라 폭 w의 띠를 깐다. 텍스처 v는 길이를 따라 8마다 한 장.
function pathStrip(points, w, y = 0.04) {
  const pos = [];
  const uv = [];
  let along = 0;
  for (let i = 0; i < points.length; i++) {
    const [x, z] = points[i];
    const [nx, nz] = points[Math.min(points.length - 1, i + 1)];
    const [px, pz] = points[Math.max(0, i - 1)];
    let dx = nx - px;
    let dz = nz - pz;
    const l = Math.hypot(dx, dz) || 1;
    dx /= l;
    dz /= l;
    if (i > 0) along += Math.hypot(x - points[i - 1][0], z - points[i - 1][1]);
    pos.push(x - dz * w / 2, y, z + dx * w / 2, x + dz * w / 2, y, z - dx * w / 2);
    uv.push(0, along / 8, 1, along / 8);
  }
  const idx = [];
  for (let i = 0; i + 1 < points.length; i++) {
    const a = i * 2;
    idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
// 가운데 흙길의 x — 살짝 굽이친다(풀포기 · 들꽃이 길 위에 나지 않게 같은 식을 쓴다).
const axisPathX = (z) => Math.sin(z / 38) * 3.2;

// ── 담 밖 ──────────────────────────────────────────────────────────────────────────
// 언덕 높이 — 경기장 둘레(담에서 30)까지는 평평하고, 밖으로 갈수록 부드럽게 솟으며 굽이친다.
function hillHeight(x, z, W, L) {
  const dx = Math.max(0, Math.abs(x) - W - 30);
  const dz = Math.max(0, Math.abs(z) - L - 30);
  const d = Math.hypot(dx, dz);
  const rise = Math.min(1, d / 160);
  const k = rise * rise * (3 - 2 * rise);
  const wave = 0.55 + 0.25 * Math.sin(x * 0.012 + 1.3) * Math.cos(z * 0.009) + 0.2 * Math.sin((x + z) * 0.02);
  return k * 70 * wave - 0.06;
}
function buildHills(far, M, W, L) {
  const SIZE = 1400;
  const SEG = 140;
  const g = new THREE.PlaneGeometry(SIZE, SIZE, SEG, SEG);
  g.rotateX(-Math.PI / 2);
  const pos = g.attributes.position;
  const col = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  const low = new THREE.Color(0x6e8a3c);
  const high = new THREE.Color(0xb8a25a);
  const dark = new THREE.Color(0x4a6428);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const y = hillHeight(x, z, W, L);
    pos.setY(i, y);
    const t = Math.min(1, Math.max(0, y / 70));
    c.copy(low).lerp(high, t * 0.8).lerp(dark, Math.max(0, Math.sin(x * 0.05) * Math.cos(z * 0.04)) * 0.35);
    col.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  far.add(M.hills, g);
}
// 안개 속 산줄기 — 지평선을 두르는 고리. 꼭대기 선을 들쭉날쭉하게 깎는다.
function buildMountains(group) {
  const R = 760;
  const SEG = 180;
  const pos = [];
  const col = [];
  const base = new THREE.Color(0x8a96b0);
  const top = new THREE.Color(0xc8cbd8);
  for (let i = 0; i <= SEG; i++) {
    const a = (i / SEG) * Math.PI * 2;
    const h = 90 + 70 * Math.sin(a * 5 + 0.7) * Math.sin(a * 3) + 45 * Math.sin(a * 11 + 2) + 25 * Math.sin(a * 23);
    const x = Math.cos(a) * R;
    const z = Math.sin(a) * R;
    pos.push(x, -10, z, x, Math.max(40, h), z);
    col.push(base.r, base.g, base.b, top.r, top.g, top.b);
  }
  const idx = [];
  for (let i = 0; i < SEG; i++) {
    const a = i * 2;
    idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  const mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, fog: true }));
  mesh.renderOrder = -50;
  group.add(mesh);
}
// 언덕 위 먼 나무 — 줄기 + 둥근 잎 한 덩어리를 인스턴스로.
function buildFarTrees(group, M, r, W, L) {
  const trunk = place(cyl(0.6, 0.9, 6, 6), { y: 3 });
  const crown = place(new THREE.IcosahedronGeometry(4.2, 0), { y: 8.5, sy: 1.15 });
  const c = new THREE.Color(0x4a6a2a);
  const colorize = (g, hex) => {
    const n = g.attributes.position.count;
    const arr = new Float32Array(n * 3);
    c.setHex(hex);
    for (let i = 0; i < n; i++) arr.set([c.r, c.g, c.b], i * 3);
    g.setAttribute("color", new THREE.BufferAttribute(arr, 3));
    return g;
  };
  const b = new SBatch();
  b.add(M.leaves, colorize(trunk, 0x5a4430));
  b.add(M.leaves, colorize(crown, 0x557a2e));
  const tmp = new THREE.Group();
  b.flush(tmp);
  const geo = tmp.children[0].geometry;
  const COUNT = 420;
  const inst = new THREE.InstancedMesh(geo, M.leaves, COUNT);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const s = new THREE.Vector3();
  const p = new THREE.Vector3();
  let n = 0;
  for (let tries = 0; n < COUNT && tries < COUNT * 20; tries++) {
    const x = (r() * 2 - 1) * 640;
    const z = (r() * 2 - 1) * 640;
    if (Math.abs(x) < W + 60 && Math.abs(z) < L + 60) continue;
    const y = hillHeight(x, z, W, L);
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), r() * Math.PI * 2);
    const k = 0.8 + r() * 0.9;
    m.compose(p.set(x, y - 0.4, z), q, s.set(k, k * (0.85 + r() * 0.4), k));
    inst.setMatrixAt(n++, m);
  }
  inst.count = n;
  inst.castShadow = false;
  inst.receiveShadow = false;
  group.add(inst);
}

// 담 자리의 낮은 나무 울타리(보이는 것만 — 판정은 보이지 않는 벽). 너머로 들판이 이어져 보인다.
function buildPerimeter(b, M, W, L) {
  const side = (len, fn) => {
    const n = Math.round(len / 4);
    for (let k = 0; k <= n; k++) fn(-len / 2 + (len * k) / n, k);
  };
  side(W * 2, (o, k) => {
    for (const z of [-L - 0.6, L + 0.6]) b.add(M.woodDark, place(boxG(0.4, 2.4, 0.4), { x: o, y: 1.2, z, ry: (k % 4) * 0.04 }));
  });
  side(L * 2, (o, k) => {
    for (const x of [-W - 0.6, W + 0.6]) b.add(M.woodDark, place(boxG(0.4, 2.4, 0.4), { x, y: 1.2, z: o, ry: (k % 4) * 0.04 }));
  });
  for (const y of [1.0, 2.0]) {
    for (const z of [-L - 0.6, L + 0.6]) b.add(M.wood, place(boxG(W * 2 + 1.2, 0.2, 0.16), { x: 0, y, z }));
    for (const x of [-W - 0.6, W + 0.6]) b.add(M.wood, place(boxG(0.16, 0.2, L * 2 + 1.2), { x, y, z: 0 }));
  }
}

// ── 풀포기 · 들꽃 — 바람에 눕는다(인스턴스 + 정점 셰이더) ─────────────────────────────────────────
// 풀포기 하나: 가는 잎 일곱 장(밑은 짙고 끝은 밝다). 높이 0 ~ 1.3.
function tuftGeometry() {
  const pos = [];
  const col = [];
  const base = new THREE.Color(0x3d5a1e);
  const tip = new THREE.Color(0xb8c86a);
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * Math.PI * 2 + 0.3;
    const lean = 0.22 + (k % 2) * 0.12;
    const h = 0.8 + (k % 3) * 0.22;
    const cx = Math.cos(a);
    const cz = Math.sin(a);
    const px = -cz * 0.06;
    const pz = cx * 0.06;
    pos.push(px, 0, pz, -px, 0, -pz, cx * lean, h, cz * lean);
    col.push(base.r, base.g, base.b, base.r, base.g, base.b, tip.r, tip.g, tip.b);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}
// 들꽃 하나: 줄기 + 꽃송이(색은 인스턴스 색).
function flowerGeometry() {
  const head = new THREE.IcosahedronGeometry(0.16, 0);
  head.translate(0, 0.95, 0);
  return head;
}
// 바람 — 높이(position.y)에 비례해 옆으로 눕는다. 자리마다 박자가 달라 들판에 물결이 지나간다.
function windMaterial(base, uniforms) {
  base.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.vertexShader = "uniform float uTime;\n" + shader.vertexShader.replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
      vec3 ip = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
      float hgt = max(position.y, 0.0);
      float gust = sin(uTime * 0.9 + ip.x * 0.018 + ip.z * 0.012) * 0.5 + 0.5;
      transformed.x += (sin(uTime * 1.7 + ip.x * 0.09 + ip.z * 0.05) * 0.18 + 0.22 * gust) * hgt;
      transformed.z += cos(uTime * 1.3 + ip.z * 0.07) * 0.12 * hgt;`,
    );
  };
  return base;
}

// 한 점이 판정 상자 · 길 · 선돌 마당 위인지 — 풀 · 꽃이 그 위에 나지 않게.
function blockedAt(x, z, boxes, W, L, spawnZoneDepth) {
  if (Math.abs(x - axisPathX(z)) < 4.4) return true;
  if (Math.hypot(x, z) < 31) return true;
  if (Math.abs(z) > L - spawnZoneDepth) return true;
  for (const [bx, bz, hw, hd] of boxes) if (Math.abs(x - bx) < hw + 0.6 && Math.abs(z - bz) < hd + 0.6) return true;
  return false;
}

// ── 바람에 날리는 홀씨 — 플레이어 둘레 상자 안에서 흘러간다(비 셰이더와 같은 방식) ─────────────────────────────
function seedMaterial(size) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uCam: { value: new THREE.Vector3() },
      uSize: { value: new THREE.Vector3(...size) },
      uMap: { value: radialGlowTexture({ key: "plainsSeed", stops: [[0, 1], [0.3, 0.6], [1, 0]] }) },
    },
    vertexShader: `
      attribute vec3 seed;
      uniform float uTime;
      uniform vec3 uCam;
      uniform vec3 uSize;
      varying float vAlpha;
      void main() {
        vec3 p = position;
        p.x += uTime * (2.2 + seed.x * 1.8);
        p.z += uTime * (0.6 + seed.z * 0.8);
        p.y += sin(uTime * (0.6 + seed.y) + seed.x * 6.28) * 1.2;
        vec3 box = uSize * 2.0;
        vec3 rel = mod(p - uCam + uSize, box) - uSize;
        vec3 world = uCam + rel;
        vec4 mv = modelViewMatrix * vec4(world, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = (1.1 + seed.y * 1.1) * (40.0 / -mv.z);
        float edge = 1.0 - smoothstep(0.7, 1.0, length(rel.xz) / uSize.x);
        vAlpha = edge * (0.3 + 0.35 * seed.z) * step(0.4, world.y); // 땅 밑으로 돈 것은 숨긴다
      }`,
    fragmentShader: `
      uniform sampler2D uMap;
      varying float vAlpha;
      void main() {
        vec4 t = texture2D(uMap, gl_PointCoord);
        gl_FragColor = vec4(vec3(1.0, 0.97, 0.88), t.a * vAlpha);
      }`,
  });
}

export function buildPlainsMap(group) {
  const colliders = [];
  const obstacles = [];
  const decorations = [];
  const { halfWidth: W, halfLength: L, spawnZoneDepth } = PLAINS_MAP;
  const M = plainsMaterials();
  const b = new SBatch();
  const flat = new SBatch();
  const far = new SBatch();
  const r = rng(80421);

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

  // ── 하늘 — 해 질 녘. 위는 맑은 하늘색, 지평선은 금빛.
  skyDome(group, { top: 0x5a8ec8, horizon: 0xf6d6a0, bottom: 0xd8c08c, sunDir: SUN_DIR, sunColor: 0xfff0c4, sunSize: 0.0018, stars: 0 });

  // ── 바닥 — 경기장 풀밭. 담 밖은 언덕(아래 buildHills)이 이어 받는다.
  const groundGeo = new THREE.PlaneGeometry(W * 2 + 60, L * 2 + 60);
  groundGeo.rotateX(-Math.PI / 2);
  worldUV(groundGeo, 34);
  const ground = new THREE.Mesh(groundGeo, M.grass);
  ground.receiveShadow = true;
  group.add(ground);
  obstacles.push(ground);

  // ── 스폰.
  const spawns = {
    red: teamSpawns(-L + spawnZoneDepth / 2, 14),
    blue: teamSpawns(L - spawnZoneDepth / 2, 14),
  };
  buildSpawnZone(group, flat, { team: "red", halfWidth: W, depth: spawnZoneDepth, zCenter: -L + spawnZoneDepth / 2, forward: 1, points: spawns.red });
  buildSpawnZone(group, flat, { team: "blue", halfWidth: W, depth: spawnZoneDepth, zCenter: L - spawnZoneDepth / 2, forward: -1, points: spawns.blue });

  // ── 판정 상자 + 그 위의 구조물.
  const pieces = [];
  for (const c of PLAINS_MAP.center) pieces.push({ ...c, x: 0, z: 0 });
  for (const a of PLAINS_MAP.axis) for (const sz of [-1, 1]) pieces.push({ ...a, x: 0, z: sz * a.z });
  for (const q of PLAINS_MAP.quad) for (const sx of [-1, 1]) for (const sz of [-1, 1]) pieces.push({ ...q, x: sx * q.x, z: sz * q.z });
  const footprints = [];
  const hubs = [];
  const piers = pieces.filter((p) => p.kind === "aqPier");
  const henge = pieces.filter((p) => p.kind === "menhir" && Math.hypot(p.x, p.z) < 30);
  const leafColors = [0x4f7a2c, 0x5c8a32, 0x46702a, 0x6a9238, 0x3f6626];
  for (const p of pieces) {
    solidBox(p.w, p.h, p.d, p.x, (p.y ?? 0) + p.h / 2, p.z);
    if ((p.y ?? 0) < 2) footprints.push([p.x, p.z, p.w / 2, p.d / 2]);
    if (p.kind === "menhir") buildMenhir(b, M, r, p);
    else if (p.kind === "altar") buildAltar(b, M, p);
    else if (p.kind === "aqPier") buildPier(b, M, p);
    else if (p.kind === "aqDeck") buildAqueduct(b, M, r, p, piers);
    else if (p.kind === "rubble") buildRubble(b, M, r, p);
    else if (p.kind === "windmill") hubs.push(buildWindmill(b, M, p));
    else if (p.kind === "tower") buildTower(b, M, r, p);
    else if (p.kind === "ruinWall") buildRuinWall(b, M, r, p);
    else if (p.kind === "wall") buildLowWall(b, M, r, p);
    else if (p.kind === "fence") buildFence(b, M, p);
    else if (p.kind === "hay") buildHay(b, M, p);
    else if (p.kind === "hayStack") buildHayStack(b, M, p);
    else if (p.kind === "cart") buildCart(b, M, p);
    else if (p.kind === "boulder") buildBoulder(b, M, r, p);
    else if (p.kind === "tree") buildTree(b, M, r, p, leafColors);
  }
  buildLintels(b, M, henge);
  const sails = hubs.map((hub) => {
    const s = buildSails(M, hub);
    group.add(s);
    return s;
  });

  // ── 바닥 그림 — 가운데 흙길, 수로 밑 가로 길, 선돌 마당.
  const axisPts = [];
  for (let z = -L + spawnZoneDepth; z <= L - spawnZoneDepth + 0.1; z += 4) axisPts.push([axisPathX(z), z]);
  flat.add(M.path, pathStrip(axisPts, 8.5));
  for (const sz of [-1, 1]) {
    const pts = [];
    for (let x = -W + 6; x <= W - 6 + 0.1; x += 4) pts.push([x, sz * (92 + Math.sin(x / 30) * 2.2)]);
    flat.add(M.path, pathStrip(pts, 6.5, 0.035));
  }
  const yard = new THREE.CircleGeometry(33, 48);
  yard.rotateX(-Math.PI / 2);
  yard.translate(0, 0.05, 0);
  flat.add(M.yard, yard);

  // ── 담 · 판정 벽 · 천장 · 바깥.
  const walls = buildBoundaryWalls(group, invisible, W, L);
  for (const mesh of walls.meshes) mesh.visible = false;
  colliders.push(...walls.colliders);
  colliders.push(...buildCeiling(W, L).colliders);
  buildPerimeter(b, M, W, L);
  buildHills(far, M, W, L);
  buildMountains(group);
  buildFarTrees(group, M, r, W, L);

  // ── 풀포기 · 들꽃.
  const windUniforms = { uTime: { value: 0 } };
  const tuftMat = windMaterial(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), windUniforms);
  const flowerMat = windMaterial(new THREE.MeshLambertMaterial({ color: 0xffffff }), windUniforms);
  const TUFTS = 26000;
  const FLOWERS = 3200;
  const tufts = new THREE.InstancedMesh(tuftGeometry(), tuftMat, TUFTS);
  const flowers = new THREE.InstancedMesh(flowerGeometry(), flowerMat, FLOWERS);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const sc = new THREE.Vector3();
  const pv = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  const place2 = (inst, count, scaleMin, scaleMax, colorOf) => {
    let n = 0;
    for (let tries = 0; n < count && tries < count * 6; tries++) {
      // 경기장 안 + 담 밖 띠(언덕 시작 전 30까지) — 울타리 너머도 풀밭이다.
      const x = (r() * 2 - 1) * (W + 28);
      const z = (r() * 2 - 1) * (L + 28);
      const inside = Math.abs(x) < W && Math.abs(z) < L;
      if (inside && blockedAt(x, z, footprints, W, L, spawnZoneDepth)) continue;
      if (!inside && Math.abs(x) < W + 1.5 && Math.abs(z) < L + 1.5) continue;
      q.setFromAxisAngle(up, r() * Math.PI * 2);
      const k = scaleMin + r() * (scaleMax - scaleMin);
      m.compose(pv.set(x, 0, z), q, sc.set(k, k * (0.8 + r() * 0.5), k));
      inst.setMatrixAt(n, m);
      if (colorOf) inst.setColorAt(n, colorOf());
      n++;
    }
    inst.count = n;
  };
  place2(tufts, TUFTS, 0.55, 1.05);
  const flowerColors = [0xf2d24a, 0xffffff, 0xb48ae0, 0xf08a6a, 0xe8e070].map((h) => new THREE.Color(h));
  place2(flowers, FLOWERS, 0.8, 1.3, () => flowerColors[Math.floor(r() * flowerColors.length)]);
  for (const inst of [tufts, flowers]) {
    inst.castShadow = false;
    inst.receiveShadow = true;
    inst.frustumCulled = false; // 인스턴스가 경기장 전체에 퍼져 있다 — 원본 지오메트리 상자로 잘리면 통째로 사라진다
    group.add(inst);
  }

  // ── 구름 — 높이 떠서 천천히 흘러간다.
  const cloudMat = new THREE.SpriteMaterial({ map: cloudTexture(), transparent: true, depthWrite: false, fog: false, opacity: 0.9 });
  const clouds = [];
  for (let k = 0; k < 16; k++) {
    const s = new THREE.Sprite(cloudMat);
    s.position.set((r() * 2 - 1) * 650, 190 + r() * 120, (r() * 2 - 1) * 650);
    const w = 160 + r() * 160;
    s.scale.set(w, w * 0.42, 1);
    s.renderOrder = -40;
    group.add(s);
    clouds.push(s);
  }

  // ── 새 떼 — 한가운데 높이 큰 원을 그리며 돈다. 날갯짓은 위아래로 접었다 편다.
  const birdGeo = new THREE.BufferGeometry();
  birdGeo.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, 0.5, -1.4, 0.25, -0.2, 0, 0, -0.4, 0, 0, 0.5, 1.4, 0.25, -0.2, 0, 0, -0.4], 3));
  birdGeo.computeVertexNormals();
  const BIRDS = 14;
  const birds = new THREE.InstancedMesh(birdGeo, new THREE.MeshBasicMaterial({ color: 0x2a2620, side: THREE.DoubleSide }), BIRDS);
  birds.frustumCulled = false;
  const birdState = Array.from({ length: BIRDS }, (_, i) => ({ a: (i / BIRDS) * 0.9, r: 110 + r() * 40, y: 70 + r() * 18, ph: r() * 6 }));
  group.add(birds);

  // ── 홀씨.
  const size = [70, 26, 70];
  const SEEDS = 420;
  const seedPos = new Float32Array(SEEDS * 3);
  const seedSeed = new Float32Array(SEEDS * 3);
  for (let i = 0; i < SEEDS; i++) {
    seedPos.set([(r() * 2 - 1) * size[0], 1 + r() * size[1], (r() * 2 - 1) * size[2]], i * 3);
    seedSeed.set([r(), r(), r()], i * 3);
  }
  const seedGeo = new THREE.BufferGeometry();
  seedGeo.setAttribute("position", new THREE.BufferAttribute(seedPos, 3));
  seedGeo.setAttribute("seed", new THREE.BufferAttribute(seedSeed, 3));
  const seedMat = seedMaterial(size);
  const seeds = new THREE.Points(seedGeo, seedMat);
  seeds.frustumCulled = false;
  seeds.renderOrder = 6;
  seeds.onBeforeRender = (_r, _s, camera) => { seedMat.uniforms.uCam.value.copy(camera.position); };
  group.add(seeds);

  b.flush(group);
  flat.flush(group, { castShadow: false, receiveShadow: true });
  far.flush(group, { castShadow: false, receiveShadow: false });

  // ── 움직이는 것 한데 — 풀 · 풍차 · 구름 · 새 · 홀씨.
  const anim = new THREE.Object3D();
  const _m = new THREE.Matrix4();
  const _q = new THREE.Quaternion();
  const _p = new THREE.Vector3();
  const _s = new THREE.Vector3();
  const _e = new THREE.Euler();
  let t = 0;
  anim.userData.animate = (dt) => {
    t += dt;
    windUniforms.uTime.value = t;
    seedMat.uniforms.uTime.value = t;
    for (const s of sails) s.rotation.x += dt * 0.55;
    for (const c of clouds) {
      c.position.x += dt * 3.2;
      if (c.position.x > 700) c.position.x -= 1400;
    }
    birdState.forEach((bs, i) => {
      const a = bs.a + t * 0.05;
      _p.set(Math.cos(a) * bs.r, bs.y + Math.sin(t * 0.4 + bs.ph) * 3, Math.sin(a) * bs.r);
      _q.setFromEuler(_e.set(0, -a, Math.sin(t * 0.3 + bs.ph) * 0.15));
      const flap = 0.55 + 0.45 * Math.sin(t * 7 + bs.ph * 3);
      _m.compose(_p, _q, _s.set(1.6, 1.6 * flap, 1.6));
      birds.setMatrixAt(i, _m);
    });
    birds.instanceMatrix.needsUpdate = true;
  };
  decorations.push(anim);

  const bounds = { halfWidth: W, halfLength: L, wallGapHalfWidth: W };
  const env = {
    background: 0xf1d7a8, fog: [0xead2a4, 260, 980], ambient: 0.5,
    hemi: [0xcfe0f2, 0x6a5a3a, 0.85], sun: { color: 0xffe0ae, intensity: 1.25, dir: SUN_DIR },
    shadowRadius: 300,
  };
  return { colliders, obstacles, spawns, bounds, decorations, env };
}
