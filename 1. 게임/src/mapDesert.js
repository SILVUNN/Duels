// 저격 맵 — 해 질 녘 사막 요새 사격장(사용자 요청 — "맵을 훨씬 더 고퀄하게", 0. 설계/6. 맵/1. 저격 맵.md).
//
// **판정은 예전과 하나도 다르지 않다** — 담 넷(높이 30) · 투명 천장 · 엄폐물 여덟(SNIPER_MAP.cover를 네 방향으로
// 뒤집은 것) · 스폰 자리 · 맵 크기가 전부 같은 함수(buildBoundaryWalls · buildCeiling · buildCover와 같은 상자)에서
// 나온다. 바뀐 것은 보이는 것뿐이다:
//   - 바닥: 회색 콘크리트 → 해에 구운 사암 판석 + 줄눈에 낀 모래 + 바람에 쌓인 모래 더미
//   - 담: 세로 방폭판 → 흙벽돌 요새 담(회칠이 떨어져 돌이 드러난 자리 · 위에서 흘러내린 얼룩 · 밑동 돌 기단) +
//     부벽 · 담 위 성가퀴 · 벽에서 튀어나온 통나무 들보 · 팀 색 천 깃발 · 쇠 등롱
//   - 엄폐물: 모래주머니 한 장 그림 → 실제 주머니 수백 개를 쌓은 진지(인스턴스) + 나무 기둥
//   - 담 밖: 흙벽 망루 넷 · 지층 무늬 메사 · 사구 고리 · 무너진 아치 · 노을 구름 · 큰 해 · 맴도는 독수리 · 먼 회오리 먼지
//   - 경기장 안: 바람에 날리는 흙먼지 알갱이
// 장식은 판정에 들어가지 않고, 플레이 공간 쪽으로는 0.5 넘게 튀어나오지 않는다. 그보다 큰 것(들보 · 등롱)은
// 점프로 닿지 않는 높이(15 이상)에만 둔다 — 공통 규칙은 이 폴더의 다른 맵 문서 "꾸밈"과 같다.
import * as THREE from "three";
import { MAP, SNIPER_MAP } from "./config.js";
import {
  rng, tone, css, canvasTexture, speckle, blotches, textTexture, worldUV, floorPlane, wallPlane, Batch,
  standard, glow, decal, skyDome, radialGlowTexture,
} from "./mapArt.js";
import { teamSpawns, buildSpawnZone, buildBoundaryWalls, buildCeiling, buildGround } from "./map.js";

// ── 텍스처 ────────────────────────────────────────────────────────────────────────

// 사암 판석 — 줄마다 길이가 다른 판을 엇갈려 깔고, 가장자리는 닳아 밝고, 줄눈엔 모래가 차 있다. 한 장 = 16 × 16.
function flagstoneTexture() {
  return canvasTexture("desert:flag", 1024, 1024, (g, w, h, r) => {
    g.fillStyle = css(0xd2b07c);
    g.fillRect(0, 0, w, h);
    const rows = 6;
    const rh = h / rows;
    for (let j = 0; j < rows; j++) {
      let x = -r() * 120;
      while (x < w) {
        const sw = 120 + r() * 170;
        const base = [0xc49a66, 0xcfa673, 0xb98d5c, 0xd8b383, 0xc9a06c][Math.floor(r() * 5)];
        const c = tone(base, (r() - 0.5) * 0.12);
        const y = j * rh;
        const gr = g.createLinearGradient(0, y, 0, y + rh);
        gr.addColorStop(0, css(tone(c, 0.1)));
        gr.addColorStop(1, css(tone(c, -0.08)));
        g.fillStyle = gr;
        g.beginPath();
        g.roundRect(x + 5, y + 5, sw - 10, rh - 10, 10);
        g.fill();
        // 닳은 모서리 — 위·왼쪽은 밝게, 아래·오른쪽은 그늘
        g.strokeStyle = css(tone(c, 0.22), 0.55);
        g.lineWidth = 3;
        g.beginPath();
        g.moveTo(x + 8, y + rh - 9);
        g.lineTo(x + 8, y + 8);
        g.lineTo(x + sw - 9, y + 8);
        g.stroke();
        g.strokeStyle = css(tone(c, -0.35), 0.45);
        g.beginPath();
        g.moveTo(x + sw - 7, y + 9);
        g.lineTo(x + sw - 7, y + rh - 7);
        g.lineTo(x + 9, y + rh - 7);
        g.stroke();
        // 금
        if (r() < 0.45) {
          g.strokeStyle = css(tone(c, -0.45), 0.55);
          g.lineWidth = 1.4;
          g.beginPath();
          let cx = x + 20 + r() * (sw - 40);
          let cy = y + 10;
          g.moveTo(cx, cy);
          while (cy < y + rh - 12) {
            cx += (r() - 0.5) * 26;
            cy += 10 + r() * 16;
            g.lineTo(cx, Math.min(cy, y + rh - 12));
          }
          g.stroke();
        }
        x += sw;
      }
    }
    // 줄눈에 낀 모래 — 줄을 따라 밝은 모래색을 흩뿌린다
    g.globalAlpha = 0.85;
    for (let j = 0; j <= rows; j++) {
      for (let i = 0; i < 160; i++) {
        g.fillStyle = css(r() < 0.5 ? 0xe2c896 : 0xd8b985, 0.6);
        g.beginPath();
        g.ellipse(r() * w, j * rh + (r() - 0.5) * 10, 4 + r() * 14, 2 + r() * 4, 0, 0, Math.PI * 2);
        g.fill();
      }
    }
    g.globalAlpha = 1;
    blotches(g, w, h, r, 26, 0xe7cf9e, 0.35, 60, 200);
    blotches(g, w, h, r, 16, 0x6b4a2c, 0.12, 40, 150);
    speckle(g, w, h, r, 16000, 0x6e5233, 0xf3e2bd, 0.4);
  });
}

// 흙벽 — 황토 회칠, 회칠이 떨어져 돌 쌓은 자리가 드러난 곳, 위에서 흘러내린 얼룩, 아래로 갈수록 짙은 때.
// 세로 한 장이 담 높이 전체(30)를 덮는다(uvScale [18, 30]) — 그래서 때 · 얼룩을 높이에 맞춰 그릴 수 있다.
function adobeTexture() {
  return canvasTexture("desert:adobe", 1024, 1024, (g, w, h, r) => {
    g.fillStyle = css(0xc58d5a);
    g.fillRect(0, 0, w, h);
    blotches(g, w, h, r, 60, 0xd9a670, 0.4, 40, 160);
    blotches(g, w, h, r, 40, 0x9c6a40, 0.25, 30, 140);
    // 회칠이 떨어진 자리 — 그 안에 돌을 쌓은 줄이 보인다
    for (let i = 0; i < 5; i++) {
      const px = r() * w;
      const py = h * 0.15 + r() * h * 0.75;
      const pw = 70 + r() * 160;
      const ph = 50 + r() * 110;
      g.save();
      g.beginPath();
      for (let k = 0; k < 14; k++) {
        const a = (k / 14) * Math.PI * 2;
        const rr = 0.75 + r() * 0.35;
        g.lineTo(px + Math.cos(a) * pw * 0.5 * rr, py + Math.sin(a) * ph * 0.5 * rr);
      }
      g.closePath();
      g.fillStyle = css(0x8a5c38);
      g.fill();
      g.clip();
      const courseH = 26;
      for (let y = py - ph; y < py + ph; y += courseH) {
        let x = px - pw + (Math.floor(y / courseH) % 2) * 22;
        while (x < px + pw) {
          const bw = 34 + r() * 30;
          g.fillStyle = css(tone(0xb07a4c, (r() - 0.5) * 0.25));
          g.beginPath();
          g.roundRect(x + 2, y + 2, bw - 4, courseH - 4, 5);
          g.fill();
          x += bw;
        }
      }
      g.restore();
      g.strokeStyle = css(0xe6b884, 0.7);
      g.lineWidth = 2.5;
      g.stroke();
    }
    // 위에서 흘러내린 빗물 · 흙 얼룩
    for (let i = 0; i < 70; i++) {
      const x = r() * w;
      const len = 80 + r() * 420;
      const gr = g.createLinearGradient(0, 0, 0, len);
      gr.addColorStop(0, css(0x6e4626, 0.22 + r() * 0.2));
      gr.addColorStop(1, css(0x6e4626, 0));
      g.fillStyle = gr;
      g.fillRect(x, 0, 2 + r() * 7, len);
    }
    // 밑동 때 — 바닥에서 튄 흙
    const base = g.createLinearGradient(0, h, 0, h * 0.72);
    base.addColorStop(0, css(0x5a3a22, 0.6));
    base.addColorStop(1, css(0x5a3a22, 0));
    g.fillStyle = base;
    g.fillRect(0, h * 0.72, w, h * 0.28);
    // 위쪽은 해에 바랬다
    const top = g.createLinearGradient(0, 0, 0, h * 0.3);
    top.addColorStop(0, css(0xf1d2a3, 0.35));
    top.addColorStop(1, css(0xf1d2a3, 0));
    g.fillStyle = top;
    g.fillRect(0, 0, w, h * 0.3);
    speckle(g, w, h, r, 22000, 0x6a4527, 0xf5d7ab, 0.35);
  });
}

// 기단 돌 — 담 밑동 · 망루 아래를 두르는 거친 돌 줄.
function rubbleTexture() {
  return canvasTexture("desert:rubble", 512, 256, (g, w, h, r) => {
    g.fillStyle = css(0x5b4433);
    g.fillRect(0, 0, w, h);
    const courseH = 64;
    for (let y = 0; y < h; y += courseH) {
      let x = -r() * 40;
      while (x < w + 40) {
        const bw = 60 + r() * 70;
        const c = tone(0x9a7656, (r() - 0.5) * 0.3);
        const gr = g.createLinearGradient(0, y, 0, y + courseH);
        gr.addColorStop(0, css(tone(c, 0.15)));
        gr.addColorStop(1, css(tone(c, -0.25)));
        g.fillStyle = gr;
        g.beginPath();
        g.roundRect(x + 4, y + 4 + r() * 4, bw - 8, courseH - 10 - r() * 6, 12);
        g.fill();
        x += bw;
      }
    }
    speckle(g, w, h, r, 5000, 0x2c1f16, 0xd5b896, 0.35);
  });
}

// 바람에 쌓인 모래 더미 — 가장자리가 흐린 덩어리 + 바람 물결.
function driftTexture() {
  return canvasTexture("desert:drift", 512, 256, (g, w, h, r) => {
    g.clearRect(0, 0, w, h);
    for (let i = 0; i < 22; i++) {
      const x = w * (0.15 + r() * 0.7);
      const y = h * (0.3 + r() * 0.4);
      const rad = 40 + r() * 90;
      const gr = g.createRadialGradient(x, y, 0, x, y, rad);
      gr.addColorStop(0, "rgba(232,205,152,0.85)");
      gr.addColorStop(0.6, "rgba(226,196,140,0.45)");
      gr.addColorStop(1, "rgba(226,196,140,0)");
      g.fillStyle = gr;
      g.beginPath();
      g.ellipse(x, y, rad * 1.6, rad, 0, 0, Math.PI * 2);
      g.fill();
    }
    // 바람 물결 — 더미 안쪽에만(이미 칠한 곳 위에만 그린다)
    g.globalCompositeOperation = "source-atop";
    for (let i = 0; i < 40; i++) {
      const y = r() * h;
      g.strokeStyle = i % 2 ? "rgba(255,240,205,0.16)" : "rgba(150,110,60,0.1)";
      g.lineWidth = 1.5 + r() * 2;
      g.beginPath();
      for (let x = 0; x <= w; x += 16) g.lineTo(x, y + Math.sin(x * 0.03 + i) * 6);
      g.stroke();
    }
    g.globalCompositeOperation = "source-over";
  });
}

// 지층 — 메사 옆면의 붉은 · 주황 · 크림 띠. 위는 단단한 덮개 바위(짙게).
function strataTexture() {
  return canvasTexture("desert:strata", 256, 512, (g, w, h, r) => {
    let y = 0;
    const cols = [0x9c4f30, 0xb8653c, 0xd08a55, 0xe1b07c, 0xa95a36, 0x8a442a, 0xc77a49, 0xe8c69a];
    while (y < h) {
      const bh = 10 + r() * 46;
      g.fillStyle = css(tone(cols[Math.floor(r() * cols.length)], (r() - 0.5) * 0.12));
      g.fillRect(0, y, w, bh);
      y += bh;
    }
    g.fillStyle = css(0x6d3a24);
    g.fillRect(0, 0, w, 40);
    // 세로로 깎인 골
    for (let i = 0; i < 60; i++) {
      const x = r() * w;
      const gr = g.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0, "rgba(60,25,12,0)");
      gr.addColorStop(0.3, `rgba(60,25,12,${(0.15 + r() * 0.25).toFixed(2)})`);
      gr.addColorStop(1, "rgba(60,25,12,0.05)");
      g.fillStyle = gr;
      g.fillRect(x, 0, 1 + r() * 4, h);
    }
    speckle(g, w, h, r, 3000, 0x3e1d10, 0xf1c999, 0.3);
  });
}

// 삼베 주머니 — 굵은 올 + 꿰맨 자리.
function burlapTexture() {
  return canvasTexture("desert:burlap", 256, 128, (g, w, h, r) => {
    g.fillStyle = css(0xb79a6c);
    g.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 4) {
      g.fillStyle = css(x % 8 ? 0xa48759 : 0xc8ac7c, 0.5);
      g.fillRect(x, 0, 2, h);
    }
    for (let y = 0; y < h; y += 4) {
      g.fillStyle = css(y % 8 ? 0x9a7e52 : 0xcbb083, 0.4);
      g.fillRect(0, y, w, 2);
    }
    blotches(g, w, h, r, 10, 0x5e4426, 0.25, 10, 40);
    // 접어 꿰맨 끝
    g.strokeStyle = css(0x5a4224, 0.8);
    g.lineWidth = 3;
    g.setLineDash([6, 5]);
    g.beginPath();
    g.moveTo(w - 22, 8);
    g.lineTo(w - 22, h - 8);
    g.stroke();
    g.setLineDash([]);
    speckle(g, w, h, r, 1500, 0x4a3518, 0xe5cfa2, 0.35);
  });
}

// 천 깃발 — 팀 색 바탕 + 가장자리 술 + 가운데 문양(교차한 소총과 원).
function bannerTexture(team) {
  const base = team === "red" ? 0xa3241c : 0x1f4f9c;
  return canvasTexture(`desert:banner-${team}`, 256, 640, (g, w, h, r) => {
    const gr = g.createLinearGradient(0, 0, w, 0);
    gr.addColorStop(0, css(tone(base, -0.3)));
    gr.addColorStop(0.5, css(base));
    gr.addColorStop(1, css(tone(base, -0.3)));
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h - 60);
    // 아래 끝은 제비꼬리
    g.beginPath();
    g.moveTo(0, h - 60);
    g.lineTo(w / 2, h - 10);
    g.lineTo(w, h - 60);
    g.closePath();
    g.fill();
    g.fillStyle = css(0xe2b766);
    g.fillRect(14, 0, 10, h - 70);
    g.fillRect(w - 24, 0, 10, h - 70);
    g.fillRect(0, 30, w, 10);
    // 문양
    g.strokeStyle = css(0xf2d08a);
    g.lineWidth = 9;
    g.beginPath();
    g.arc(w / 2, 260, 70, 0, Math.PI * 2);
    g.stroke();
    g.lineWidth = 12;
    g.beginPath();
    g.moveTo(w / 2 - 80, 180);
    g.lineTo(w / 2 + 80, 340);
    g.moveTo(w / 2 + 80, 180);
    g.lineTo(w / 2 - 80, 340);
    g.stroke();
    g.fillStyle = css(0xf2d08a);
    g.font = "bold 64px Rajdhani, sans-serif";
    g.textAlign = "center";
    g.fillText(team === "red" ? "A" : "B", w / 2, 460);
    // 천 주름
    for (let i = 0; i < 9; i++) {
      const x = (i / 9) * w + r() * 10;
      const fold = g.createLinearGradient(x - 14, 0, x + 14, 0);
      fold.addColorStop(0, "rgba(0,0,0,0)");
      fold.addColorStop(0.5, "rgba(0,0,0,0.18)");
      fold.addColorStop(1, "rgba(255,255,255,0.06)");
      g.fillStyle = fold;
      g.fillRect(x - 14, 0, 28, h);
    }
    speckle(g, w, h, r, 2500, 0x1b0e08, 0xffffff, 0.12);
  });
}

// 노을 구름 — 가로로 길게 풀린 새털구름. 흰 바탕을 재질 색으로 물들인다.
function cloudTexture() {
  return canvasTexture("desert:cloud", 512, 128, (g, w, h, r) => {
    g.clearRect(0, 0, w, h);
    for (let i = 0; i < 70; i++) {
      const x = w * (0.08 + r() * 0.84);
      const y = h * (0.35 + r() * 0.3);
      const rx = 30 + r() * 90;
      const ry = 6 + r() * 14;
      const gr = g.createRadialGradient(x, y, 0, x, y, rx);
      gr.addColorStop(0, `rgba(255,255,255,${(0.18 + r() * 0.2).toFixed(2)})`);
      gr.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = gr;
      g.beginPath();
      g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
      g.fill();
    }
  });
}

// ── 장식 묶음 ────────────────────────────────────────────────────────────────────

// 모래주머니 진지 — 엄폐물 상자의 네 옆면에 주머니를 엇갈려 쌓는다(바깥으로 0.22까지만 나온다). 윗면 가장자리에도
// 한 줄 눕힌다. 주머니는 납작한 구를 인스턴스로 찍는다 — 수백 개여도 그리기 한 번이다.
function sandbagInstances(boxes, mat) {
  const BAG_L = 1.7;
  const BAG_H = 0.62;
  const BAG_D = 0.95;
  const OUT = 0.22;
  const r = rng(731);
  const items = [];
  for (const b of boxes) {
    const rows = Math.round(b.h / BAG_H);
    const rowH = b.h / rows;
    const faces = [
      { len: b.w, cx: b.x, cz: b.z + b.d / 2, ax: "x", nx: 0, nz: 1 },
      { len: b.w, cx: b.x, cz: b.z - b.d / 2, ax: "x", nx: 0, nz: -1 },
      { len: b.d, cx: b.x + b.w / 2, cz: b.z, ax: "z", nx: 1, nz: 0 },
      { len: b.d, cx: b.x - b.w / 2, cz: b.z, ax: "z", nx: -1, nz: 0 },
    ];
    for (let row = 0; row < rows; row++) {
      const y = rowH * (row + 0.5);
      for (const f of faces) {
        const n = Math.max(1, Math.round(f.len / BAG_L));
        const step = f.len / n;
        const off = row % 2 ? step / 2 : 0;
        for (let i = 0; i < n; i++) {
          const t = -f.len / 2 + step * (i + 0.5) + off;
          if (t > f.len / 2 - 0.2) continue;
          const along = Math.max(-f.len / 2 + 0.4, Math.min(f.len / 2 - 0.4, t));
          const x = f.cx + (f.ax === "x" ? along : 0) + f.nx * (OUT - BAG_D / 2);
          const z = f.cz + (f.ax === "z" ? along : 0) + f.nz * (OUT - BAG_D / 2);
          items.push({ x, y, z, ry: f.ax === "x" ? 0 : Math.PI / 2, sl: step / BAG_L, jit: r() });
        }
      }
    }
    // 윗면 가장자리 한 줄 — 윗면보다 0.12만 솟는다(올라선 사람의 발이 묻히지 않게).
    for (const f of faces) {
      const n = Math.max(1, Math.round(f.len / BAG_L));
      const step = f.len / n;
      for (let i = 0; i < n; i++) {
        const along = -f.len / 2 + step * (i + 0.5);
        const x = f.cx + (f.ax === "x" ? along : 0) - f.nx * 0.55;
        const z = f.cz + (f.ax === "z" ? along : 0) - f.nz * 0.55;
        items.push({ x, y: b.h - 0.19, z, ry: f.ax === "x" ? 0 : Math.PI / 2, sl: step / BAG_L, jit: r(), top: true });
      }
    }
  }
  const geo = new THREE.SphereGeometry(0.5, 14, 8);
  const mesh = new THREE.InstancedMesh(geo, mat, items.length);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const color = new THREE.Color();
  items.forEach((it, i) => {
    e.set((it.jit - 0.5) * 0.08, it.ry + (it.jit - 0.5) * 0.12, (it.jit - 0.5) * 0.06);
    q.setFromEuler(e);
    const sy = it.top ? 0.62 : BAG_H * 1.08;
    m.compose(new THREE.Vector3(it.x, it.y, it.z), q, new THREE.Vector3(BAG_L * Math.min(1.12, it.sl) * 1.06, sy, BAG_D));
    mesh.setMatrixAt(i, m);
    color.setHSL(0.09 + (it.jit - 0.5) * 0.02, 0.3 + it.jit * 0.12, 0.62 + (it.jit - 0.5) * 0.12);
    mesh.setColorAt(i, color);
  });
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

// 망루 — 돌 기단 위 둥근 흙벽 탑, 위는 성가퀴와 나무 차양, 꼭대기에 깃대.
function watchtower(b, M, x, z, team) {
  const rad = 7;
  b.add(M.rubble, place(new THREE.CylinderGeometry(rad + 1.2, rad + 1.6, 6, 18), x, 3, z));
  b.add(M.adobe, place(new THREE.CylinderGeometry(rad * 0.86, rad, 44, 18), x, 28, z));
  b.add(M.adobeDark, place(new THREE.CylinderGeometry(rad + 0.6, rad * 0.86, 2, 18), x, 51, z));
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    b.add(M.adobe, place(new THREE.BoxGeometry(2.4, 3, 1.6), x + Math.cos(a) * (rad + 0.1), 53.5, z + Math.sin(a) * (rad + 0.1), -a + Math.PI / 2));
  }
  // 창 — 등불이 켜진 좁은 틈
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    b.add(M.lampGlow, place(new THREE.BoxGeometry(1.2, 3.2, 0.4), x + Math.cos(a) * (rad * 0.9), 40, z + Math.sin(a) * (rad * 0.9), -a + Math.PI / 2));
  }
  // 나무 들보 끝
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const g = new THREE.CylinderGeometry(0.4, 0.4, 2.6, 8);
    g.rotateZ(Math.PI / 2);
    b.add(M.wood, place(g, x + Math.cos(a) * rad, 46, z + Math.sin(a) * rad, -a));
  }
  b.add(M.woodDark, place(new THREE.CylinderGeometry(0.25, 0.3, 16, 6), x, 60, z));
  return { flagX: x, flagY: 66, flagZ: z, team };
}

function place(geo, x, y, z, ry = 0) {
  if (ry) geo.rotateY(ry);
  geo.translate(x, y, z);
  return geo;
}

// 사구 고리 — 맵 둘레를 크게 두르는 모래 언덕. 바람이 한쪽으로 불어 볕 받는 쪽이 완만하고 그늘 쪽이 가파르다.
function duneRing(b, mat, { inner, outer, peak, seed, seg = 220, rows = 12 }) {
  const r = rng(seed);
  const FREQ = [3, 7, 13, 29];
  const off = FREQ.map(() => r() * 6.28);
  const height = (a, t) => {
    let h = 0;
    let amp = 1;
    let sum = 0;
    FREQ.forEach((f, i) => {
      // 비대칭 물결 — 한쪽 사면이 완만하고 반대쪽이 가파른 사구 단면
      const s = (a * f * 0.5 + off[i] + t * 2.1) % (Math.PI * 2);
      const saw = s < 4.4 ? s / 4.4 : (Math.PI * 2 - s) / (Math.PI * 2 - 4.4);
      h += saw * saw * amp;
      sum += amp;
      amp *= 0.5;
    });
    return h / sum;
  };
  const pos = [];
  const col = [];
  const n = new THREE.Vector3();
  const u = new THREE.Vector3();
  const v = new THREE.Vector3();
  const sun = new THREE.Vector3(0.85, 0.42, 0.32).normalize();
  const point = (i, j) => {
    const a = ((i % seg) / seg) * Math.PI * 2;
    const t = j / rows;
    const rad = inner + (outer - inner) * t;
    const edge = Math.pow(Math.sin(Math.PI * Math.min(1, t * 1.15)), 0.8);
    return [Math.cos(a) * rad, -3 + peak * edge * (0.15 + 1.2 * height(a, t)), Math.sin(a) * rad];
  };
  const tri = (p, q, s) => {
    u.set(q[0] - p[0], q[1] - p[1], q[2] - p[2]);
    v.set(s[0] - p[0], s[1] - p[1], s[2] - p[2]);
    n.crossVectors(u, v).normalize();
    // 볕 · 그늘을 꼭짓점 색에 미리 구워 둔다 — 모래 언덕의 결이 빛 하나로도 또렷하다.
    const lit = Math.max(0, n.dot(sun));
    const c = [0.62 + lit * 0.38, 0.42 + lit * 0.27, 0.25 + lit * 0.15];
    for (const w of [p, q, s]) {
      pos.push(...w);
      col.push(...c);
    }
  };
  for (let i = 0; i < seg; i++) {
    for (let j = 0; j < rows; j++) {
      const p00 = point(i, j), p10 = point(i + 1, j), p01 = point(i, j + 1), p11 = point(i + 1, j + 1);
      tri(p00, p11, p10);
      tri(p00, p01, p11);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(pos), 3));
  geo.setAttribute("color", new THREE.BufferAttribute(new Float32Array(col), 3));
  geo.computeVertexNormals();
  b.add(mat, geo);
}

// 메사 — 아래가 넓게 흘러내린 비탈(애추) + 깎아지른 지층 벽 + 평평한 덮개 바위. 돌려 깎은 단면에 각을 줘 바위처럼.
function mesa(b, M, x, z, rad, hgt, r) {
  const sides = 7 + Math.floor(r() * 3);
  const pts = [
    [rad * 1.55, 0], [rad * 1.25, hgt * 0.18], [rad * 1.02, hgt * 0.3], [rad * 0.98, hgt * 0.9], [rad * 0.94, hgt], [0.01, hgt],
  ].map(([px, py]) => new THREE.Vector2(px, py));
  const geo = new THREE.LatheGeometry(pts, sides);
  geo.rotateY(r() * Math.PI);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const k = 1 + (Math.sin(pos.getX(i) * 0.08 + y * 0.05) + Math.cos(pos.getZ(i) * 0.07)) * 0.06;
    pos.setX(i, pos.getX(i) * k);
    pos.setZ(i, pos.getZ(i) * k);
  }
  geo.computeVertexNormals();
  // 지층 무늬가 높이를 따라 감기게 UV를 원통으로 다시 깐다.
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const a = Math.atan2(pos.getZ(i), pos.getX(i));
    uv.setXY(i, (a / (Math.PI * 2)) * 4, 1 - pos.getY(i) / hgt);
  }
  geo.translate(x, -2, z);
  b.add(M.strata, geo);
}

export function buildSniperMap(group) {
  const colliders = [];
  const obstacles = [];
  const decorations = [];
  const art = new Batch();
  const outside = new Batch();
  const { halfWidth: W, halfLength: L, spawnZoneDepth: sd, cover } = SNIPER_MAP;
  const H = MAP.wallHeight;
  const r = rng(220);

  const M = {
    adobe: standard(0xffffff, { map: adobeTexture(), roughness: 0.95 }),
    adobeDark: standard(0xb98a62, { map: adobeTexture(), roughness: 0.95 }),
    rubble: standard(0xffffff, { map: rubbleTexture(), roughness: 0.95 }),
    wood: standard(0x6b4a2e, { roughness: 0.85 }),
    woodDark: standard(0x3e2a1a, { roughness: 0.85 }),
    iron: standard(0x2a2622, { metalness: 0.6, roughness: 0.45 }),
    lampGlow: glow(0xffb45a, 2.6),
    strata: standard(0xffffff, { map: strataTexture(), roughness: 1, flatShading: true }),
  };

  // ── 판정(예전과 같은 상자) ──
  const floorMat = standard(0xffffff, { map: flagstoneTexture(), roughness: 0.92 });
  buildGround(group, obstacles, W, L, floorMat, 16);
  const walls = buildBoundaryWalls(group, M.adobe, W, L, [41, 30]);
  colliders.push(...walls.colliders);
  obstacles.push(...walls.meshes);
  colliders.push(...buildCeiling(W, L).colliders);
  // 엄폐물 — 상자는 보이지 않고(판정만), 그 자리에 모래주머니 진지를 짓는다. 상자와 같은 크기 · 자리를
  // buildCover와 똑같이 네 방향으로 뒤집어 만든다.
  const invisible = new THREE.MeshBasicMaterial({ visible: false });
  const boxes = [];
  for (const spec of cover) {
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const b = { x: sx * spec.x, y: spec.h / 2, z: sz * spec.z, w: spec.w, h: spec.h, d: spec.d };
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(b.w, b.h, b.d), invisible);
        mesh.position.set(b.x, b.y, b.z);
        mesh.visible = false;
        mesh.updateMatrixWorld();
        group.add(mesh);
        colliders.push(new THREE.Box3().setFromObject(mesh));
        obstacles.push(mesh);
        boxes.push(b);
      }
    }
  }

  // ── 엄폐물: 모래주머니 진지 ──
  const bagCore = standard(0x8d714d, { roughness: 1 });
  const burlap = standard(0xffffff, { map: burlapTexture(), roughness: 0.95 });
  for (const b of boxes) {
    art.box(bagCore, b.w - 0.1, b.h - 0.06, b.d - 0.1, b.x, b.y - 0.03, b.z);
    // 모서리 나무 기둥(바깥으로 0.2)과 위를 가로지르는 판자 둘
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) art.box(M.wood, 0.5, b.h + 0.6, 0.5, b.x + sx * (b.w / 2 - 0.05), (b.h + 0.6) / 2, b.z + sz * (b.d / 2 - 0.05));
    }
  }
  const bags = sandbagInstances(boxes, burlap);
  group.add(bags);

  // ── 담 꾸밈 ──
  const inX = W - 1; // 긴 담 안쪽 면
  const inZ = L - 1; // 끝 담 안쪽 면
  // 밑동 돌 기단(바깥으로 0.35)
  for (const sx of [-1, 1]) art.add(M.rubble, worldUV(new THREE.BoxGeometry(0.7, 2.4, L * 2).translate(sx * inX, 1.2, 0), [8, 2.4]));
  for (const sz of [-1, 1]) art.add(M.rubble, worldUV(new THREE.BoxGeometry(W * 2, 2.4, 0.7).translate(0, 1.2, sz * inZ), [8, 2.4]));
  // 부벽 — 아래가 넓은 사다리꼴 기둥, 30 간격(안쪽으로 0.45). 위는 담보다 조금 높이 둥글게 마감.
  const buttressZs = [];
  for (let z = -L + 25; z <= L - 25 + 0.1; z += 30) buttressZs.push(z);
  for (const sx of [-1, 1]) {
    for (const z of buttressZs) {
      const g = new THREE.CylinderGeometry(1.6, 2.4, H + 3, 4, 1);
      g.rotateY(Math.PI / 4);
      g.scale(1, 1, 1.25);
      g.translate(sx * (W + 0.75), (H + 3) / 2, z);
      art.add(M.adobeDark, g);
    }
  }
  // 성가퀴 — 담 꼭대기를 따라 5 간격(담 위라 아무도 닿지 않는다).
  for (let z = -L; z <= L + 0.1; z += 5) {
    for (const sx of [-1, 1]) art.box(M.adobe, 2, 3, 2.6, sx * W, H + 1.5, z, [6, 6]);
  }
  for (let x = -W; x <= W + 0.1; x += 5) {
    for (const sz of [-1, 1]) art.box(M.adobe, 2.6, 3, 2, x, H + 1.5, sz * L, [6, 6]);
  }
  // 통나무 들보 끝 — 높이 24에서 6 간격으로 튀어나온다(점프로 닿지 않는다).
  const vigaGeo = (x, z, axis) => {
    const g = new THREE.CylinderGeometry(0.42, 0.46, 2.6, 8);
    if (axis === "x") g.rotateZ(Math.PI / 2);
    else g.rotateX(Math.PI / 2);
    g.translate(x, 24, z);
    return g;
  };
  for (let z = -L + 6; z <= L - 6; z += 6) {
    if (buttressZs.some((bz) => Math.abs(bz - z) < 3)) continue;
    for (const sx of [-1, 1]) art.add(M.wood, vigaGeo(sx * (inX - 0.9), z, "x"));
  }
  // 깃발 — 부벽 사이, 높이 15~27. 빨강 진영(z < 0)은 붉은 천, 파랑 진영은 푸른 천. 벽에 붙어 있다(0.15).
  const bannerMat = { red: standard(0xffffff, { map: bannerTexture("red"), roughness: 0.9, side: THREE.DoubleSide, transparent: true, alphaTest: 0.5 }),
    blue: standard(0xffffff, { map: bannerTexture("blue"), roughness: 0.9, side: THREE.DoubleSide, transparent: true, alphaTest: 0.5 }) };
  for (let i = 0; i < buttressZs.length - 1; i += 2) {
    const z = (buttressZs[i] + buttressZs[i + 1]) / 2;
    const team = z < 0 ? "red" : "blue";
    for (const sx of [-1, 1]) {
      art.add(bannerMat[team], wallPlane(4.6, 11.5, sx * (inX - 0.16), 20.5, z, sx > 0 ? "-x" : "+x"));
      // 깃대(가로 막대)
      const rod = new THREE.CylinderGeometry(0.12, 0.12, 5.4, 6);
      rod.rotateX(Math.PI / 2);
      rod.translate(sx * (inX - 0.3), 26.4, z);
      art.add(M.iron, rod);
    }
  }
  // 쇠 등롱 — 부벽 옆, 높이 16. 팔(벽에서 1.1) 끝에 매달린 등.
  const lampZs = buttressZs.filter((_, i) => i % 2 === 1);
  for (const sx of [-1, 1]) {
    for (const z of lampZs) {
      for (const dz of [-3.2, 3.2]) {
        const x = sx * (inX - 1.0);
        art.box(M.iron, 1.2, 0.18, 0.18, sx * (inX - 0.55), 17.2, z + dz);
        art.box(M.iron, 0.9, 0.12, 0.9, x, 16.9, z + dz);
        art.box(M.lampGlow, 0.62, 1.1, 0.62, x, 16.2, z + dz);
        art.box(M.iron, 0.86, 0.14, 0.86, x, 15.6, z + dz);
      }
    }
  }
  // 등불이 실제로 바닥을 밝히는 점광원 넷(전부 달면 무거워서 가운데 쪽만).
  for (const sx of [-1, 1]) {
    for (const z of [-75, 75]) {
      const light = new THREE.PointLight(0xffb76a, 34, 75, 1.6);
      light.position.set(sx * (inX - 4), 17, z);
      group.add(light);
    }
  }

  // 구역 번호 — 흙벽에 칠한 글자(A = 빨강 쪽, B = 파랑 쪽, 숫자는 스폰에서 멀어질수록 커진다). 바닥에도 칠한다.
  const sectorStep = (L - sd) / 5;
  const sectorZs = [0, 1, 2, 3, 4].map((i) => L - sd - sectorStep * (i + 0.5));
  sectorZs.forEach((zFromSpawn, i) => {
    for (const [team, sz] of [["A", -1], ["B", 1]]) {
      const wallMat = new THREE.MeshStandardMaterial({
        map: textTexture({ key: `sector-${team}${i + 1}`, text: `${team}${i + 1}` }), transparent: true, depthWrite: false,
        color: 0x3a2412, roughness: 0.95, opacity: 0.8,
      });
      const floorMat2 = decal({ map: textTexture({ key: `sector-${team}${i + 1}`, text: `${team}${i + 1}` }), color: 0xf3e3c0, opacity: 0.42 });
      for (const sx of [-1, 1]) {
        const zz = sz * zFromSpawn;
        // 부벽과 겹치지 않게 비켜 칠한다.
        const clear = buttressZs.some((bz) => Math.abs(bz - zz) < 7) ? zz + 9 * Math.sign(zz || 1) : zz;
        art.add(wallMat, wallPlane(10, 5, sx * (inX - 0.02), 9.5, clear, sx > 0 ? "-x" : "+x"));
        art.add(floorMat2, floorPlane(10, 2.6, sx * W * 0.72, zz, 0.04, sz > 0 ? 0 : Math.PI));
      }
    }
  });

  // 바닥 — 사격장 줄(분필처럼 바랜 흰 줄): 가운데 점선, 양쪽 줄, 가운데 가로선 + MID.
  const chalk = decal({ color: 0xf6ead0, opacity: 0.38 });
  for (let z = -L + sd + 2; z < L - sd - 2; z += 11) art.add(chalk, floorPlane(0.5, 6, 0, z + 3, 0.034));
  for (const sx of [-1, 1]) art.add(chalk, floorPlane(0.4, L * 2 - sd * 2, sx * W * 0.5, 0, 0.034));
  art.add(chalk, floorPlane(W * 2 - 6, 0.6, 0, 0, 0.036));
  const midDecal = decal({ map: textTexture({ key: "mid-floor", text: "MID" }), color: 0xf6ead0, opacity: 0.4 });
  art.add(midDecal, floorPlane(12, 3.2, -W * 0.3, -3, 0.04, Math.PI));
  art.add(midDecal, floorPlane(12, 3.2, W * 0.3, 3, 0.04));

  // 모래 더미 — 담 밑에 바람이 쌓은 길쭉한 더미, 엄폐물 바람 그늘, 군데군데 흩어진 더미.
  const drift = decal({ map: driftTexture(), color: 0xffffff, opacity: 0.95 });
  let dy = 0.041;
  const driftAt = (w, d, x, z, rot) => {
    dy = dy >= 0.052 ? 0.041 : dy + 0.0013; // 겹치는 더미끼리 깜빡이지 않게 높이를 조금씩
    art.add(drift, floorPlane(w, d, x, z, dy, rot));
  };
  for (const sx of [-1, 1]) {
    for (let z = -L + sd + 8; z < L - sd - 8; z += 16 + r() * 14) driftAt(18 + r() * 14, 5 + r() * 3, sx * (inX - 2.4), z, Math.PI / 2);
  }
  for (const b of boxes) driftAt(b.w + 9, 6, b.x - 2, b.z + (b.z > 0 ? -b.d / 2 - 2 : b.d / 2 + 2), 0.15);
  for (let i = 0; i < 26; i++) driftAt(10 + r() * 16, 4 + r() * 5, (r() - 0.5) * W * 1.6, (r() - 0.5) * (L - sd) * 1.8, r() * Math.PI);
  // 담 밑 자갈 — 흩어진 작은 돌(0.35 이하라 발에 걸릴 높이가 아니다).
  const pebble = standard(0x9b7a58, { roughness: 1, flatShading: true });
  for (let i = 0; i < 240; i++) {
    const sx = r() < 0.5 ? -1 : 1;
    const s = 0.12 + r() * 0.22;
    const g = new THREE.DodecahedronGeometry(s, 0);
    g.scale(1, 0.6, 1);
    g.translate(sx * (inX - 0.7 - r() * 3), s * 0.35, (r() - 0.5) * L * 1.9);
    art.add(pebble, g);
  }

  // ── 스폰 ──
  const spawns = {
    red: teamSpawns(-L + sd / 2, 10),
    blue: teamSpawns(L - sd / 2, 10),
  };
  buildSpawnZone(group, art, { team: "red", halfWidth: W, depth: sd, zCenter: -L + sd / 2, forward: 1, points: spawns.red });
  buildSpawnZone(group, art, { team: "blue", halfWidth: W, depth: sd, zCenter: L - sd / 2, forward: -1, points: spawns.blue });
  // 스폰 뒤 끝 담 — 나무 성문(쇠 징 · 경첩 띠)과 그 위 팀 깃발 둘.
  for (const [team, sz] of [["red", -1], ["blue", 1]]) {
    const z = sz * (inZ - 0.2);
    const facing = sz > 0 ? "-z" : "+z";
    art.box(M.rubble, 26, 22, 0.6, 0, 11, z, [8, 8]);
    art.box(M.wood, 22, 18, 0.5, 0, 9, z - sz * 0.25);
    for (const y of [3, 9, 15]) art.box(M.iron, 22.4, 0.7, 0.3, 0, y, z - sz * 0.5);
    art.box(M.woodDark, 0.3, 18, 0.3, 0, 9, z - sz * 0.5);
    for (let i = 0; i < 18; i++) {
      for (const y of [3, 9, 15]) {
        const stud = new THREE.SphereGeometry(0.16, 6, 4);
        stud.translate(-10.5 + i * (21 / 17), y, z - sz * 0.62);
        art.add(M.iron, stud);
      }
    }
    for (const x of [-18, 18]) art.add(bannerMat[team], wallPlane(5, 12.5, x, 18, z - sz * 0.1, facing));
  }

  // ── 담 밖 ──
  // 망루 넷 — 네 모서리. 깃발은 바람에 펄럭인다(decorations).
  const towers = [];
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) towers.push(watchtower(outside, M, sx * (W + 14), sz * (L + 14), sz < 0 ? "red" : "blue"));
  }
  const flagMat = { red: standard(0xb3261d, { roughness: 0.9, side: THREE.DoubleSide }), blue: standard(0x2556a6, { roughness: 0.9, side: THREE.DoubleSide }) };
  for (const tw of towers) {
    const geo = new THREE.PlaneGeometry(8, 4.5, 12, 1);
    geo.translate(4, 0, 0);
    const flag = new THREE.Mesh(geo, flagMat[tw.team]);
    flag.position.set(tw.flagX, tw.flagY, tw.flagZ);
    const base = geo.attributes.position.array.slice();
    let t = r() * 10;
    flag.userData.animate = (dt) => {
      t += dt;
      const p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = base[i * 3];
        p.setZ(i, Math.sin(x * 0.7 - t * 6) * 0.45 * (x / 8));
      }
      p.needsUpdate = true;
    };
    flag.rotation.y = 0.6;
    group.add(flag);
    decorations.push(flag);
  }
  // 메사 — 지평선을 두르는 평평한 꼭대기 바위산(지층 무늬).
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * Math.PI * 2 + r() * 0.18;
    const dist = 470 + r() * 160;
    mesa(outside, M, Math.cos(a) * dist, Math.sin(a) * dist, 26 + r() * 40, 45 + r() * 75, r);
  }
  // 사구 고리 — 담 바로 밖에서 메사 앞까지.
  // 볕 · 그늘을 꼭짓점 색에 구워 두었으니 조명을 다시 받지 않는다(안개만 받는다).
  duneRing(outside, new THREE.MeshBasicMaterial({ vertexColors: true }), { inner: 250, outer: 470, peak: 26, seed: 91 });
  // 바닥 바깥(담과 사구 사이) — 모래 평원. 경기장 바닥 아래까지 통째로 깐다(링으로 깔았더니 담과 평원 사이가
  // 비어 하늘 아래쪽 색이 검은 띠로 보였다).
  const plain = new THREE.Mesh(new THREE.CircleGeometry(480, 64), standard(0xc99a66, { roughness: 1 }));
  plain.rotation.x = -Math.PI / 2;
  plain.position.y = -0.05;
  plain.receiveShadow = true;
  group.add(plain);
  // 무너진 아치 — 먼 바위 사이로 보이는 옛 요새의 잔해(옆 담 너머로 윗부분이 보인다).
  for (const [x, z, ry] of [[-330, -150, 0.4], [360, 120, -0.5]]) {
    for (const ox of [-14, 14]) outside.add(M.adobeDark, place(new THREE.BoxGeometry(8, 58, 8), x + Math.cos(ry) * ox, 27, z - Math.sin(ry) * ox, ry));
    const arch = new THREE.TorusGeometry(14, 4, 6, 14, Math.PI * 0.72);
    arch.rotateZ(Math.PI * 0.14);
    outside.add(M.adobeDark, place(arch, x, 56, z, ry));
  }
  // 무선 철탑 — 꼭대기 빨간 등이 천천히 깜빡인다(예전부터 있던 것).
  outside.cylinder(standard(0x6b6f74, { metalness: 0.5 }), 0.6, 1.6, 110, W + 90, 55, -40, 6);
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(1.4, 12, 8), glow(0xff3030, 3));
  beacon.position.set(W + 90, 111, -40);
  let blink = 0;
  beacon.userData.animate = (dt) => {
    blink += dt;
    beacon.material.emissiveIntensity = blink % 1.6 < 0.5 ? 3.2 : 0.25;
  };
  group.add(beacon);
  decorations.push(beacon);

  // ── 하늘 ──
  const sunDir = new THREE.Vector3(0.9, 0.16, 0.35).normalize();
  skyDome(group, { top: 0x1d2c52, horizon: 0xf3a265, bottom: 0x3b2c28, sunDir: sunDir.toArray(), sunColor: 0xffb06a, sunSize: 0.012 });
  // 해 번짐 — 지평선 위 큰 해 둘레의 빛무리(하늘 셰이더의 해보다 넓게).
  const sunGlow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: radialGlowTexture({ key: "desert-sun", stops: [[0, 1], [0.12, 0.7], [0.4, 0.18], [1, 0]] }),
    color: 0xffa95c, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending,
  }));
  sunGlow.scale.setScalar(380);
  sunGlow.position.copy(sunDir.clone().multiplyScalar(640));
  sunGlow.renderOrder = -90;
  sunGlow.onBeforeRender = (_r, _s, cam) => { sunGlow.position.copy(cam.position).addScaledVector(sunDir, 640); sunGlow.updateMatrixWorld(); };
  group.add(sunGlow);
  // 노을 구름 — 해 쪽은 금빛, 반대쪽은 분홍 · 보라. 아주 천천히 흐른다.
  const clouds = new THREE.Group();
  clouds.renderOrder = -80;
  const cr = rng(44);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + cr() * 0.3;
    const toSun = Math.max(0, Math.cos(a - Math.atan2(sunDir.z, sunDir.x)));
    const color = new THREE.Color(0xc77aa0).lerp(new THREE.Color(0xffc27a), toSun);
    const mat = new THREE.MeshBasicMaterial({ map: cloudTexture(), color, transparent: true, depthWrite: false, fog: false, opacity: 0.75 });
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(260 + cr() * 220, 46 + cr() * 30), mat);
    const dist = 560;
    plane.position.set(Math.cos(a) * dist, 70 + cr() * 110, Math.sin(a) * dist);
    plane.lookAt(0, plane.position.y * 0.6, 0);
    clouds.add(plane);
  }
  clouds.userData.animate = (dt) => { clouds.rotation.y += dt * 0.004; };
  group.add(clouds);
  decorations.push(clouds);

  // 독수리 셋 — 경기장 위 높이(90~120)에서 큰 원을 그리며 맴돈다. 날개를 가끔 퍼덕인다.
  const birdMat = new THREE.MeshBasicMaterial({ color: 0x1c130e, side: THREE.DoubleSide, fog: false });
  for (let i = 0; i < 3; i++) {
    const shape = new THREE.Shape();
    shape.moveTo(0, 0.6);
    shape.quadraticCurveTo(2.2, 1.4, 4.6, 0.2);
    shape.lineTo(2.2, 0.2);
    shape.lineTo(0, -0.8);
    shape.lineTo(-2.2, 0.2);
    shape.lineTo(-4.6, 0.2);
    shape.quadraticCurveTo(-2.2, 1.4, 0, 0.6);
    const g = new THREE.ShapeGeometry(shape);
    g.rotateX(-Math.PI / 2);
    const bird = new THREE.Mesh(g, birdMat);
    const radius = 70 + i * 28;
    const height = 92 + i * 14;
    let t = i * 2.1;
    bird.userData.animate = (dt) => {
      t += dt * (0.09 - i * 0.012);
      bird.position.set(Math.cos(t) * radius, height + Math.sin(t * 3) * 3, Math.sin(t) * radius * 1.6);
      bird.rotation.set(0, -t, Math.sin(t * 2) * 0.25);
      const flap = Math.sin(t * 40) > 0.85 ? 0.75 : 1;
      bird.scale.set(flap, 1, 1);
    };
    bird.userData.animate(0);
    group.add(bird);
    decorations.push(bird);
  }

  // 먼 회오리 먼지 둘 — 사구 위를 천천히 가로지르며 돈다.
  const devilMat = new THREE.MeshBasicMaterial({
    map: driftTexture(), color: 0xe4be8a, transparent: true, opacity: 0.35, depthWrite: false, side: THREE.DoubleSide,
  });
  for (const [x0, z0, ph] of [[-260, 300, 0], [300, -280, 2]]) {
    const geo = new THREE.CylinderGeometry(9, 2.5, 70, 16, 1, true);
    geo.translate(0, 35, 0);
    const devil = new THREE.Mesh(geo, devilMat);
    let t = ph;
    devil.userData.animate = (dt) => {
      t += dt;
      devil.rotation.y += dt * 2.6;
      devil.position.set(x0 + Math.sin(t * 0.05) * 60, 0, z0 + Math.cos(t * 0.04) * 40);
    };
    devil.userData.animate(0);
    group.add(devil);
    decorations.push(devil);
  }

  // 경기장을 가로지르는 흙먼지 — 바람(+x 쪽)에 날리는 작은 알갱이. 담 높이 아래에서만 돈다.
  const DUST = 420;
  const dustPos = new Float32Array(DUST * 3);
  const dr = rng(5);
  for (let i = 0; i < DUST; i++) {
    dustPos[i * 3] = (dr() - 0.5) * W * 2;
    dustPos[i * 3 + 1] = 0.5 + dr() * 14;
    dustPos[i * 3 + 2] = (dr() - 0.5) * L * 2;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute("position", new THREE.BufferAttribute(dustPos, 3));
  const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({
    map: radialGlowTexture({ key: "desert-dust" }), color: 0xf0d2a0, size: 0.35, transparent: true, opacity: 0.55, depthWrite: false,
  }));
  dust.frustumCulled = false;
  let dustT = 0;
  dust.userData.animate = (dt) => {
    dustT += dt;
    const p = dustGeo.attributes.position;
    for (let i = 0; i < DUST; i++) {
      let x = p.getX(i) + dt * (6 + (i % 7));
      if (x > W) x -= W * 2;
      p.setX(i, x);
      p.setY(i, Math.max(0.3, p.getY(i) + Math.sin(dustT * 1.3 + i) * dt * 0.6));
    }
    p.needsUpdate = true;
  };
  group.add(dust);
  decorations.push(dust);

  art.flush(group);
  outside.flush(group, { castShadow: false });

  const bounds = { halfWidth: W, halfLength: L, wallGapHalfWidth: W };
  const env = {
    // 멀리 선 상대가 보여야 하는 맵이라 노을이라도 어둡게 누르지 않는다(처음 값은 찍어 보니 담과 바닥이 가라앉아
    // 멀리 선 사람이 묻혀서 밝혔다).
    background: 0xe8a27a, fog: [0xe0a174, 300, 1150], ambient: 0.38,
    hemi: [0xaec2ea, 0x8a5a3c, 0.85], sun: { color: 0xffbe88, intensity: 1.55, dir: [0.85, 0.42, 0.32] },
    shadowRadius: 232,
  };

  return { colliders, obstacles, spawns, bounds, env, decorations };
}
