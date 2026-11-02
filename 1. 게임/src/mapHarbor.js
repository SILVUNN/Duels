// 항구 야적장 맵 — 사용자 요청 "맵의 크기가 크고, 장애물이 많은 맵 만들어줘"(0. 설계/6. 맵/7. 항구 야적장 맵.md).
//
// 비 오는 컨테이너 항구다. 앞의 여섯 맵(낮의 흰 경기장 · 해 질 녘 사막 · 밤의 네온 도시 · 우주 정거장 · 노을의 벚꽃 신사 ·
// 극야의 설원)과 겹치지 않게 흐린 낮과 비로 골랐다. 오로라 설원의 약 2배 넓이(200 × 400)에 판정 상자 93개를 둔다 —
// 1·2·3단으로 쌓은 컨테이너가 골목을 만들고, 그 사이를 방호벽 · 화물 팔레트 · 드럼통 · 지게차 · 케이블 릴이 채운다.
// **일반 매치 전용**이다(3. 서버/match.py의 NORMAL_MAPS).
//
// 판정(충돌 상자·사격 차폐·스폰)은 config.js의 HARBOR_MAP 표가 정한다. 오로라 설원처럼 보이지 않는 판정 상자를 놓고 그 위에
// 보이는 것을 짓는다. 사분면 하나만 적고 네 방향으로 뒤집으므로 두 진영이 정확히 대칭이다.
//
// 보이는 것:
//   - 젖은 아스팔트(웅덩이 · 기름 얼룩 · 야적장 칠 · 블록 번호 · 크레인 레일)
//   - 컨테이너(골판 · 모서리 기둥과 쇠붙이 · 잠금 막대 달린 문 · 선사 이름), 방호벽, 화물, 드럼통, 지게차, 케이블 릴
//   - 한가운데를 넘어가는 안벽 크레인 — 붐이 바다 위 컨테이너선까지 뻗고, 트롤리가 컨테이너를 매단 채 오간다
//   - 담: 콘크리트 턱 + 철망 + 조명탑. 바깥은 한쪽이 안벽과 바다와 컨테이너선, 반대쪽이 창고, 앞뒤가 더 쌓인 컨테이너
//   - 움직임: 비(셰이더, 플레이어 둘레만) · 웅덩이에 번지는 빗방울 파문 · 크레인 트롤리 · 출렁이는 바다 · 깜빡이는 경고등
//
// 실제 광원은 쓰지 않는다 — 불빛은 발광 재질과 번짐 점으로 낸다.

import * as THREE from "three";
import { MAP, HARBOR_MAP, HARBOR_CONTAINER as C } from "./config.js";
import {
  skyDome, standard, glow, decal, worldUV, rng, css, canvasTexture, speckle, blotches, tone,
  radialGlowTexture, textTexture, floorPlane, wallPlane, hazardTexture, windowTexture,
} from "./mapArt.js";
import { teamSpawns, buildSpawnZone, buildBoundaryWalls, buildCeiling } from "./map.js";
import { SBatch, place, cyl, boxG } from "./mapSakura.js";

const SUN_DIR = [0.38, 0.78, 0.3];
const PALETTE = [0xa13a2b, 0x2e5f8f, 0x3e7a4b, 0xd47a2e, 0x8b939b, 0x2c8783, 0xcfa93a, 0x6c2a35, 0xd5d9dc, 0x1f3f63];
// 선사 이름 — 실제 회사가 아니라 다른 맵들의 이름을 빌렸다.
const BRANDS = ["DUELS LINE", "AURORA", "SAKURA", "NEON CARGO", "UNIVERSE", "KESTREL"];
const QUAY_X = 124; // 바다 쪽 안벽 끝(담 바깥)
const SEA_Y = -4;

// ── 텍스처 ───────────────────────────────────────────────────────────────────────
// 젖은 아스팔트 — 굵은 골재, 덧씌운 자리의 경계, 기름 얼룩, 잔금.
function asphaltTexture() {
  return canvasTexture("harbor:asphalt", 1024, 1024, (g, w, h, r) => {
    g.fillStyle = css(0x45494f);
    g.fillRect(0, 0, w, h);
    blotches(g, w, h, r, 50, 0x2f3236, 0.4, 40, 200);
    blotches(g, w, h, r, 30, 0x5a5f66, 0.3, 30, 160);
    blotches(g, w, h, r, 12, 0x1c1d20, 0.45, 20, 90); // 기름 얼룩
    speckle(g, w, h, r, 26000, 0x26282c, 0x7c8189, 0.55);
    g.lineCap = "round";
    for (let i = 0; i < 26; i++) { // 잔금
      g.strokeStyle = css(0x1f2124, 0.5);
      g.lineWidth = 1 + r() * 1.6;
      let x = r() * w, y = r() * h;
      g.beginPath();
      g.moveTo(x, y);
      for (let k = 0; k < 7; k++) {
        x += (r() - 0.5) * 60;
        y += (r() - 0.5) * 60;
        g.lineTo(x, y);
      }
      g.stroke();
    }
    g.strokeStyle = css(0x2a2c30, 0.6); // 덧씌운 자리의 경계
    g.lineWidth = 3;
    g.strokeRect(w * 0.12, h * 0.55, w * 0.36, h * 0.3);
  });
}
// 컨테이너 골판 — 흰색으로 그리고 정점 색으로 물들인다. 세로 골, 아래쪽 때, 빗물 자국, 녹, 긁힌 자국.
function corrugatedTexture() {
  return canvasTexture("harbor:corrugated", 512, 512, (g, w, h, r) => {
    const RIBS = 8;
    const cw = w / RIBS;
    for (let i = 0; i < RIBS; i++) {
      const x0 = i * cw;
      const grad = g.createLinearGradient(x0, 0, x0 + cw, 0);
      grad.addColorStop(0, css(0xb8b8b8));
      grad.addColorStop(0.18, css(0xffffff));
      grad.addColorStop(0.5, css(0xf2f2f2));
      grad.addColorStop(0.62, css(0x9a9a9a));
      grad.addColorStop(0.82, css(0xd9d9d9));
      grad.addColorStop(1, css(0xb8b8b8));
      g.fillStyle = grad;
      g.fillRect(x0, 0, cw, h);
    }
    const grime = g.createLinearGradient(0, h, 0, h * 0.7);
    grime.addColorStop(0, "rgba(40,32,26,0.55)");
    grime.addColorStop(1, "rgba(40,32,26,0)");
    g.fillStyle = grime;
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 40; i++) { // 빗물 자국
      const x = r() * w;
      const len = 60 + r() * 260;
      const y0 = r() * h * 0.4;
      const s = g.createLinearGradient(0, y0, 0, y0 + len);
      s.addColorStop(0, "rgba(30,24,20,0.3)");
      s.addColorStop(1, "rgba(30,24,20,0)");
      g.fillStyle = s;
      g.fillRect(x, y0, 2 + r() * 4, len);
    }
    blotches(g, w, h, r, 14, 0x5a2e14, 0.38, 6, 30); // 녹
    for (let i = 0; i < 30; i++) { // 긁힌 자국
      g.strokeStyle = `rgba(255,255,255,${0.15 + r() * 0.25})`;
      g.lineWidth = 1;
      const x = r() * w, y = r() * h;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + (r() - 0.5) * 50, y + (r() - 0.5) * 12);
      g.stroke();
    }
  });
}
// 컨테이너 문 — 두 짝 문, 잠금 막대 넷, 손잡이, 경첩, 검사 판, 번호.
function doorTexture() {
  return canvasTexture("harbor:door", 512, 512, (g, w, h, r) => {
    g.fillStyle = css(0xe6e6e6);
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 2; i++) { // 문짝의 납작한 골
      for (let k = 0; k < 6; k++) {
        const x = i * w / 2 + 14 + k * 38;
        g.fillStyle = css(0xc4c4c4);
        g.fillRect(x, 30, 18, h - 60);
      }
    }
    g.fillStyle = css(0x8a8a8a);
    g.fillRect(w / 2 - 3, 0, 6, h); // 가운데 이음매
    g.fillRect(0, 0, w, 22);
    g.fillRect(0, h - 22, w, 22);
    for (const x of [w * 0.12, w * 0.36, w * 0.64, w * 0.88]) { // 잠금 막대
      g.fillStyle = css(0x55585c);
      g.fillRect(x - 6, 18, 12, h - 36);
      g.fillStyle = css(0x3b3d40);
      g.fillRect(x - 14, h * 0.52, 28, 34); // 손잡이 받침
      g.fillRect(x - 4, h * 0.52 + 8, 46, 10); // 손잡이
      for (const y of [44, h - 60]) g.fillRect(x - 12, y, 24, 16);
    }
    for (const x of [6, w - 18]) for (const y of [60, h / 2, h - 90]) { g.fillStyle = css(0x4a4c50); g.fillRect(x, y, 12, 34); } // 경첩
    g.fillStyle = css(0xf6f6f6);
    g.fillRect(w * 0.55, 60, 120, 56); // 검사 판
    g.fillStyle = css(0x2a2a2a);
    g.font = '700 22px "Arial", sans-serif';
    g.fillText("CSC SAFETY", w * 0.55 + 8, 84);
    g.font = '900 34px "Arial Black", Arial, sans-serif';
    g.fillText("DLSU 204718 4", 30, 130);
    g.font = '700 26px "Arial", sans-serif';
    g.fillText("22G1  MAX 30480 KG", 30, 168);
    const grime = g.createLinearGradient(0, h, 0, h * 0.75);
    grime.addColorStop(0, "rgba(40,32,26,0.5)");
    grime.addColorStop(1, "rgba(40,32,26,0)");
    g.fillStyle = grime;
    g.fillRect(0, 0, w, h);
    blotches(g, w, h, r, 10, 0x5a2e14, 0.3, 6, 22);
  });
}
// 나무 — 판자 결과 못.
function woodTexture() {
  return canvasTexture("harbor:wood", 256, 256, (g, w, h, r) => {
    g.fillStyle = css(0xa57a4c);
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 4; i++) {
      g.fillStyle = css(tone(0xa57a4c, (r() - 0.5) * 0.25));
      g.fillRect(0, i * 64 + 2, w, 60);
      for (let k = 0; k < 14; k++) {
        g.strokeStyle = css(0x6e4e2c, 0.18 + r() * 0.2);
        g.lineWidth = 1;
        const y = i * 64 + 6 + r() * 52;
        g.beginPath();
        g.moveTo(0, y);
        g.bezierCurveTo(w * 0.3, y + (r() - 0.5) * 8, w * 0.7, y + (r() - 0.5) * 8, w, y);
        g.stroke();
      }
      g.fillStyle = css(0x3a2a1a);
      for (const x of [10, w - 14]) g.fillRect(x, i * 64 + 28, 4, 4);
    }
    speckle(g, w, h, r, 900, 0x5a3d20, 0xc89a68, 0.4);
  });
}
// 상자 — 갈색 골판지, 테이프, 붙은 표.
function cardboardTexture() {
  return canvasTexture("harbor:cardboard", 256, 256, (g, w, h, r) => {
    g.fillStyle = css(0xb88d58);
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
      g.strokeStyle = css(0x7c5a32, 0.7);
      g.lineWidth = 3;
      g.strokeRect(i * 128 + 3, j * 128 + 3, 122, 122);
      g.fillStyle = css(0xd9b98a, 0.85);
      g.fillRect(i * 128 + 54, j * 128, 20, 128); // 테이프
      g.fillStyle = css(0xf2f2ee);
      g.fillRect(i * 128 + 14, j * 128 + 80, 34, 24); // 표
      g.fillStyle = css(0x333333);
      for (let k = 0; k < 3; k++) g.fillRect(i * 128 + 18, j * 128 + 84 + k * 6, 22 + r() * 6, 2);
    }
    speckle(g, w, h, r, 600, 0x7c5a32, 0xd9b98a, 0.3);
  });
}
// 철망 — 마름모 그물. 알파 테스트로 뚫린다.
function fenceTexture() {
  const tex = canvasTexture("harbor:fence", 128, 128, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.strokeStyle = "rgba(170,178,186,1)";
    g.lineWidth = 3;
    for (let k = -2; k <= 2; k++) {
      g.beginPath();
      g.moveTo(k * w, 0);
      g.lineTo(k * w + w * 2, h * 2);
      g.stroke();
      g.beginPath();
      g.moveTo(k * w + w, 0);
      g.lineTo(k * w - w, h * 2);
      g.stroke();
    }
  });
  return tex;
}
// 창고 벽 — 가로 골이 진 금속판에 빗물 자국.
function sidingTexture() {
  return canvasTexture("harbor:siding", 512, 512, (g, w, h, r) => {
    for (let y = 0; y < h; y += 16) {
      const grad = g.createLinearGradient(0, y, 0, y + 16);
      grad.addColorStop(0, css(0x9aa6b0));
      grad.addColorStop(0.5, css(0xc4ccd3));
      grad.addColorStop(1, css(0x7f8a94));
      g.fillStyle = grad;
      g.fillRect(0, y, w, 16);
    }
    for (let i = 0; i < 50; i++) {
      const x = r() * w, len = 80 + r() * 300;
      const s = g.createLinearGradient(0, 0, 0, len);
      s.addColorStop(0, "rgba(40,44,48,0.35)");
      s.addColorStop(1, "rgba(40,44,48,0)");
      g.fillStyle = s;
      g.fillRect(x, 0, 3 + r() * 5, len);
    }
  });
}
// 셔터 — 가는 가로 줄.
function shutterTexture() {
  return canvasTexture("harbor:shutter", 256, 256, (g, w, h) => {
    g.fillStyle = css(0x6f7a84);
    g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 8) {
      g.fillStyle = css(0x56606a);
      g.fillRect(0, y, w, 2);
      g.fillStyle = css(0x8a95a0);
      g.fillRect(0, y + 3, w, 1);
    }
  });
}
// 바다 — 잔물결. 시간에 따라 무늬를 흘린다.
function seaTexture() {
  return canvasTexture("harbor:sea", 512, 512, (g, w, h, r) => {
    g.fillStyle = css(0x3a5560);
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) {
      const x = r() * w, y = r() * h, len = 10 + r() * 40;
      g.strokeStyle = r() < 0.5 ? css(0x7d9aa3, 0.35) : css(0x22363e, 0.4);
      g.lineWidth = 1 + r() * 2;
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo(x + len / 2, y - 3, x + len, y);
      g.stroke();
    }
  });
}
// 웅덩이 — 가장자리가 흐린 불규칙한 얼룩(흰색). 재질 색으로 어둡게 칠한다.
function puddleTexture() {
  return canvasTexture("harbor:puddle", 256, 256, (g, w, h, r) => {
    g.clearRect(0, 0, w, h);
    for (let i = 0; i < 18; i++) {
      const x = w / 2 + (r() - 0.5) * w * 0.4, y = h / 2 + (r() - 0.5) * h * 0.3, rad = 30 + r() * 60;
      const grad = g.createRadialGradient(x, y, 0, x, y, rad);
      grad.addColorStop(0, "rgba(255,255,255,0.9)");
      grad.addColorStop(0.7, "rgba(255,255,255,0.6)");
      grad.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = grad;
      g.beginPath();
      g.arc(x, y, rad, 0, 6.28);
      g.fill();
    }
  });
}
// 블록 번호표 — 한 장에 32개(4열 × 8줄). 바닥에 칠한 "A-01" 같은 글자.
function labelAtlas() {
  return canvasTexture("harbor:labels", 1024, 1024, (g) => {
    g.clearRect(0, 0, 1024, 1024);
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.font = '900 86px "Arial Black", Arial, sans-serif';
    g.fillStyle = "rgba(240,236,220,0.92)";
    for (let i = 0; i < 32; i++) {
      const col = i % 4, row = Math.floor(i / 4);
      g.fillText(`${"ABCD"[Math.floor(i / 8)]}-${String((i % 8) + 1).padStart(2, "0")}`, col * 256 + 128, row * 128 + 64);
    }
  });
}
function labelPlane(index, w, d, x, z, rotY) {
  const geo = floorPlane(w, d, x, z, 0.06, rotY);
  const uv = geo.attributes.uv;
  const col = index % 4, row = Math.floor(index / 4);
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (col + uv.getX(i)) / 4, 1 - (row + 1 - uv.getY(i)) / 8);
  return geo;
}

// ── 재질 ────────────────────────────────────────────────────────────────────────
function harborMaterials() {
  const corr = corrugatedTexture();
  return {
    asphalt: standard(0xffffff, { map: asphaltTexture(), roughness: 0.62, metalness: 0.05 }),
    concrete: standard(0x9da3a8, { roughness: 0.9 }),
    concreteDark: standard(0x5d6368, { roughness: 0.9 }),
    jersey: standard(0xc3c6c4, { roughness: 0.88 }),
    steel: standard(0x6b737b, { roughness: 0.42, metalness: 0.6 }),
    steelDark: standard(0x2b3036, { roughness: 0.5, metalness: 0.55 }),
    rail: standard(0x8d949a, { roughness: 0.3, metalness: 0.8 }),
    corrugated: new THREE.MeshStandardMaterial({ map: corr, vertexColors: true, roughness: 0.55, metalness: 0.25 }),
    frame: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.3 }),
    door: new THREE.MeshStandardMaterial({ map: doorTexture(), vertexColors: true, roughness: 0.55, metalness: 0.25, polygonOffset: true, polygonOffsetFactor: -1 }),
    brands: BRANDS.map((name, i) => new THREE.MeshStandardMaterial({
      map: textTexture({ key: `harbor:brand${i}`, text: name, w: 1024, h: 192, color: 0xffffff, font: '900 120px "Arial Black", Arial, sans-serif' }),
      transparent: true, depthWrite: false, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2,
    })),
    wood: standard(0xffffff, { map: woodTexture(), roughness: 0.8 }),
    cardboard: standard(0xffffff, { map: cardboardTexture(), roughness: 0.85 }),
    wrap: standard(0xdfe8ee, { transparent: true, opacity: 0.32, roughness: 0.15, metalness: 0.1, depthWrite: false }),
    drumBlue: standard(0x2a5ea8, { roughness: 0.35, metalness: 0.45 }),
    drumRed: standard(0xb2302a, { roughness: 0.35, metalness: 0.45 }),
    drumYellow: standard(0xd8a72a, { roughness: 0.35, metalness: 0.45 }),
    forkYellow: standard(0xe8b021, { roughness: 0.4, metalness: 0.25 }),
    rubber: standard(0x18191b, { roughness: 0.95 }),
    crane: standard(0xd2452c, { roughness: 0.45, metalness: 0.3 }),
    craneWhite: standard(0xeceff1, { roughness: 0.45, metalness: 0.2 }),
    hazard: standard(0xffffff, { map: hazardTexture({ key: "harbor:hazard" }), roughness: 0.6 }),
    fence: standard(0xffffff, { map: fenceTexture(), alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.5, metalness: 0.4 }),
    siding: standard(0xffffff, { map: sidingTexture(), roughness: 0.6, metalness: 0.3 }),
    shutter: standard(0xffffff, { map: shutterTexture(), roughness: 0.6, metalness: 0.4 }),
    roof: standard(0x4b535b, { roughness: 0.7, metalness: 0.3 }),
    hullNavy: standard(0x1d2b46, { roughness: 0.55, metalness: 0.2 }),
    hullRed: standard(0x8e2a24, { roughness: 0.6, metalness: 0.15 }),
    white: standard(0xe9ecee, { roughness: 0.5, metalness: 0.1 }),
    shipWindows: standard(0xffffff, {
      map: windowTexture({ key: "harbor:ship", facade: 0xe1e5e8, lit: [0xffd9a0, 0xfff2d4], litRatio: 0.5, cols: 12, rows: 8 }),
      emissive: 0xffffff, emissiveMap: windowTexture({ key: "harbor:ship", facade: 0xe1e5e8, lit: [0xffd9a0, 0xfff2d4], litRatio: 0.5, cols: 12, rows: 8 }),
      emissiveIntensity: 0.18, roughness: 0.5,
    }),
    city: standard(0xffffff, {
      map: windowTexture({ key: "harbor:city", facade: 0x55606b, lit: [0xffe0a8, 0xcfe4ff], litRatio: 0.3, cols: 8, rows: 24 }), roughness: 0.8,
    }),
    sea: standard(0xffffff, { map: seaTexture(), roughness: 0.18, metalness: 0.35 }),
    puddle: decal({ map: puddleTexture(), color: 0x1e2328, roughness: 0.05, metalness: 0.6, opacity: 0.85 }),
    paintYellow: decal({ color: 0xd9b030, roughness: 0.7, opacity: 0.85 }),
    paintWhite: decal({ color: 0xe6e8e8, roughness: 0.7, opacity: 0.75 }),
    labels: decal({ map: labelAtlas(), color: 0xffffff, opacity: 0.85 }),
    sodium: glow(0xffb764, 1.9),
    lampWhite: glow(0xf4f7ff, 1.6),
    beacon: glow(0xff3a2a, 2.2),
    beaconAmber: glow(0xffa21f, 2.0),
  };
}

// 정점 색 — 같은 재질 하나로 여러 색을 칠한다(컨테이너).
const _c = new THREE.Color();
function tint(geo, hex, k = 1) {
  _c.set(hex).multiplyScalar(k);
  const n = geo.attributes.position.count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) arr.set([_c.r, _c.g, _c.b], i * 3);
  geo.setAttribute("color", new THREE.BufferAttribute(arr, 3));
  return geo;
}

// ── 구조물 ──────────────────────────────────────────────────────────────────────
// 컨테이너 한 단 — 바닥이 y, 판정 상자(가로 × 세로)를 꽉 채운다. detail이 꺼지면 몸통만(멀리 쌓인 것).
function container(b, M, { x, y, z, alongZ, color, brand, doorSide = 1, detail = true }) {
  const w = alongZ ? C.width : C.length;
  const d = alongZ ? C.length : C.width;
  const h = C.height;
  const cy = y + h / 2;
  const body = boxG(w - 0.34, h - 0.6, d - 0.34);
  body.translate(x, cy, z);
  worldUV(body, [7.2, h]);
  b.add(M.corrugated, tint(body, color));
  if (!detail) return;
  const dark = 0.62;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { // 모서리 기둥과 쇠붙이
    b.add(M.frame, tint(place(boxG(0.55, h, 0.55), { x: x + sx * (w / 2 - 0.275), y: cy, z: z + sz * (d / 2 - 0.275) }), color, dark));
    for (const yy of [y + 0.3, y + h - 0.3]) b.add(M.steelDark, place(boxG(0.72, 0.6, 0.72), { x: x + sx * (w / 2 - 0.36), y: yy, z: z + sz * (d / 2 - 0.36) }));
  }
  for (const yy of [y + 0.3, y + h - 0.3]) { // 위아래 테두리
    for (const s of [-1, 1]) {
      if (alongZ) b.add(M.frame, tint(place(boxG(0.4, 0.5, d - 1.1), { x: x + s * (w / 2 - 0.2), y: yy, z }), color, dark));
      else b.add(M.frame, tint(place(boxG(w - 1.1, 0.5, 0.4), { x, y: yy, z: z + s * (d / 2 - 0.2) }), color, dark));
      if (alongZ) b.add(M.frame, tint(place(boxG(w - 1.1, 0.5, 0.4), { x, y: yy, z: z + s * (d / 2 - 0.2) }), color, dark));
      else b.add(M.frame, tint(place(boxG(0.4, 0.5, d - 1.1), { x: x + s * (w / 2 - 0.2), y: yy, z }), color, dark));
    }
  }
  // 문 — 한쪽 짧은 면.
  const doorW = (alongZ ? w : d) - 1.1;
  const door = alongZ
    ? wallPlane(doorW, h - 1.2, x, cy, z + doorSide * (d / 2 - 0.15), doorSide > 0 ? "+z" : "-z")
    : wallPlane(doorW, h - 1.2, x + doorSide * (w / 2 - 0.15), cy, z, doorSide > 0 ? "+x" : "-x");
  b.add(M.door, tint(door, color));
  // 선사 이름 — 긴 두 면.
  const len = (alongZ ? d : w) - 5;
  for (const s of [-1, 1]) {
    const plate = alongZ
      ? wallPlane(len, len * 0.1875, x + s * (w / 2 - 0.15), cy + 1.2, z, s > 0 ? "+x" : "-x")
      : wallPlane(len, len * 0.1875, x, cy + 1.2, z + s * (d / 2 - 0.15), s > 0 ? "+z" : "-z");
    b.add(M.brands[brand], plate);
  }
}
function buildStack(b, M, r, p) {
  const alongZ = p.d > p.w;
  for (let t = 0; t < p.tiers; t++) {
    container(b, M, {
      x: p.x, y: t * C.height, z: p.z, alongZ,
      color: PALETTE[Math.floor(r() * PALETTE.length)], brand: Math.floor(r() * BRANDS.length), doorSide: r() < 0.5 ? 1 : -1,
    });
  }
}
// 방호벽 — 아래가 넓은 콘크리트 토막을 이어 놓는다. 토막마다 반사판과 들어 올리는 구멍.
function buildJersey(b, M, p) {
  const alongZ = p.d > p.w;
  const len = alongZ ? p.d : p.w;
  const thick = alongZ ? p.w : p.d;
  const k = thick / 2;
  const shape = new THREE.Shape();
  shape.moveTo(-k, 0);
  shape.lineTo(k, 0);
  shape.lineTo(k, 0.25);
  shape.lineTo(k * 0.42, 0.95);
  shape.lineTo(k * 0.3, p.h);
  shape.lineTo(-k * 0.3, p.h);
  shape.lineTo(-k * 0.42, 0.95);
  shape.lineTo(-k, 0.25);
  shape.closePath();
  const segs = Math.max(1, Math.round(len / 4));
  const segLen = len / segs;
  for (let i = 0; i < segs; i++) {
    const geo = new THREE.ExtrudeGeometry(shape, { depth: segLen - 0.12, bevelEnabled: false });
    geo.translate(0, 0, -(segLen - 0.12) / 2);
    const along = -len / 2 + segLen * (i + 0.5);
    if (alongZ) place(geo, { x: p.x, z: p.z + along });
    else place(geo, { x: p.x + along, z: p.z, ry: Math.PI / 2 });
    b.add(M.jersey, geo);
    for (const s of [-1, 1]) { // 반사판
      const rx = alongZ ? p.x + s * (k * 0.36 + 0.02) : p.x + along;
      const rz = alongZ ? p.z + along : p.z + s * (k * 0.36 + 0.02);
      b.add(M.beaconAmber, place(boxG(alongZ ? 0.04 : 0.5, 0.22, alongZ ? 0.5 : 0.04), { x: rx, y: p.h * 0.72, z: rz }));
      b.add(M.hazard, place(boxG(alongZ ? 0.05 : segLen - 0.6, 0.3, alongZ ? segLen - 0.6 : 0.05), { x: alongZ ? p.x + s * (k * 0.42 + 0.03) : rx, y: 0.75, z: alongZ ? rz : p.z + s * (k * 0.42 + 0.03) }));
    }
  }
}
function pallet(b, M, x, z, w, d) {
  for (const s of [-1, 0, 1]) b.add(M.wood, place(boxG(w, 0.16, 0.6), { x, y: 0.08, z: z + s * (d / 2 - 0.3) }));
  for (let i = 0; i < 5; i++) b.add(M.wood, place(boxG(w / 5 - 0.12, 0.12, d), { x: x - w / 2 + (i + 0.5) * (w / 5), y: 0.4, z }));
  for (const s of [-1, 0, 1]) b.add(M.wood, place(boxG(w, 0.16, 0.5), { x, y: 0.26, z: z + s * (d / 2 - 0.25) }));
}
// 화물 팔레트 — 아래는 랩을 두른 골판지 상자, 위는 나무 상자. 작은 것은 나무 상자 하나.
function buildCrates(b, M, p) {
  pallet(b, M, p.x, p.z, p.w, p.d);
  const top = 0.46;
  if (p.h < 3.4) {
    b.add(M.wood, place(boxG(p.w - 0.3, p.h - top, p.d - 0.3), { x: p.x, y: top + (p.h - top) / 2, z: p.z }));
    for (const s of [-1, 1]) b.add(M.steelDark, place(boxG(p.w - 0.2, 0.12, 0.1), { x: p.x, y: top + (p.h - top) * 0.5, z: p.z + s * (p.d / 2 - 0.14) }));
    return;
  }
  const low = 1.9;
  const boxes = boxG(p.w - 0.5, low, p.d - 0.5);
  worldUV(boxes, 2.2);
  b.add(M.cardboard, place(boxes, { x: p.x, y: top + low / 2, z: p.z }));
  b.add(M.wrap, place(boxG(p.w - 0.36, low + 0.1, p.d - 0.36), { x: p.x, y: top + low / 2, z: p.z }));
  const ch = p.h - top - low - 0.04;
  b.add(M.wood, place(boxG(p.w * 0.68, ch, p.d * 0.68), { x: p.x - 0.2, y: top + low + ch / 2, z: p.z + 0.15 }));
  b.add(M.hazard, place(boxG(p.w * 0.69, 0.18, p.d * 0.69), { x: p.x - 0.2, y: top + low + ch * 0.25, z: p.z + 0.15 }));
}
// 드럼통 넷 — 팔레트 위에 2 × 2.
function buildDrums(b, M, p) {
  pallet(b, M, p.x, p.z, p.w, p.d);
  const mats = [M.drumBlue, M.drumRed, M.drumBlue, M.drumYellow];
  let i = 0;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const x = p.x + sx * 1.3, z = p.z + sz * 1.3;
    const mat = mats[i++];
    b.add(mat, place(cyl(1.15, 1.15, 2.9, 20), { x, y: 0.46 + 1.45, z }));
    for (const f of [0.33, 0.66]) b.add(mat, place(cyl(1.2, 1.2, 0.12, 20), { x, y: 0.46 + 2.9 * f, z }));
    b.add(M.steelDark, place(cyl(1.08, 1.08, 0.06, 20), { x, y: 0.46 + 2.92, z }));
    b.add(M.steel, place(cyl(0.18, 0.18, 0.1, 8), { x: x + 0.5, y: 0.46 + 2.97, z: z + 0.3 }));
  }
}
// 지게차 — 포크가 맵 가운데를 본다.
function buildForklift(b, M, glowPts, p) {
  const ry = p.z > 0 ? 0 : Math.PI; // 앞(−z)이 가운데 쪽
  const put = (geo, lx, ly, lz) => {
    geo.translate(lx, ly, lz);
    geo.rotateY(ry);
    geo.translate(p.x, 0, p.z);
    return geo;
  };
  b.add(M.forkYellow, put(boxG(4.2, 1.4, 5.4), 0, 1.4, 0.7));
  b.add(M.forkYellow, put(boxG(4.4, 1.9, 1.4), 0, 1.7, 3.7));
  b.add(M.rubber, put(boxG(4.42, 0.3, 1.42), 0, 2.5, 3.7));
  b.add(M.hazard, put(boxG(4.0, 0.5, 0.05), 0, 1.5, 4.43));
  for (const [lx, lz] of [[-1.9, -1.1], [1.9, -1.1], [-1.9, 2.5], [1.9, 2.5]]) b.add(M.steelDark, put(boxG(0.18, 3.0, 0.18), lx, 3.6, lz));
  b.add(M.steelDark, put(boxG(4.2, 0.2, 3.9), 0, 5.15, 0.7));
  for (let i = 0; i < 5; i++) b.add(M.steelDark, put(boxG(0.1, 0.12, 3.8), -1.6 + i * 0.8, 5.0, 0.7));
  b.add(M.rubber, put(boxG(1.4, 0.9, 1.2), 0, 2.55, 1.3));
  b.add(M.rubber, put(boxG(1.4, 1.2, 0.3), 0, 3.3, 1.85));
  const wheel = new THREE.TorusGeometry(0.42, 0.08, 6, 14);
  b.add(M.rubber, put(wheel, 0, 3.1, -0.4));
  for (const s of [-1, 1]) b.add(M.steelDark, put(boxG(0.32, 5.2, 0.42), s * 1.1, 2.8, -2.55));
  for (const y of [1.6, 3.4, 5.1]) b.add(M.steelDark, put(boxG(2.5, 0.2, 0.3), 0, y, -2.55));
  b.add(M.steel, put(boxG(2.6, 1.2, 0.25), 0, 1.0, -2.9));
  for (const s of [-1, 1]) b.add(M.steel, put(boxG(0.35, 0.16, 1.5), s * 0.75, 0.24, -3.7));
  for (const [lx, lz, rad] of [[-1.85, -1.6, 0.85], [1.85, -1.6, 0.85], [-1.85, 2.6, 0.7], [1.85, 2.6, 0.7]]) {
    const tire = cyl(rad, rad, 0.7, 16);
    tire.rotateZ(Math.PI / 2);
    b.add(M.rubber, put(tire, lx, rad, lz));
    const hub = cyl(rad * 0.45, rad * 0.45, 0.72, 10);
    hub.rotateZ(Math.PI / 2);
    b.add(M.forkYellow, put(hub, lx, rad, lz));
  }
  b.add(M.beaconAmber, put(boxG(0.4, 0.3, 0.4), 0, 5.4, 2.2));
  const at = new THREE.Vector3(0, 5.5, 2.2).applyAxisAngle(new THREE.Vector3(0, 1, 0), ry);
  glowPts.push([p.x + at.x, 5.5, p.z + at.z, 0xffa21f]);
}
// 케이블 릴 — 옆으로 세운 나무 원판 둘 사이에 검은 케이블이 감겨 있다.
function buildReel(b, M, p) {
  const ry = Math.PI / 2;
  for (const s of [-1, 1]) {
    const disc = cyl(3.1, 3.1, 0.45, 28);
    disc.rotateZ(ry);
    worldUV(disc, 2.4);
    b.add(M.wood, place(disc, { x: p.x + s * 2.7, y: 3.15, z: p.z }));
    const hubPlate = cyl(0.9, 0.9, 0.5, 12);
    hubPlate.rotateZ(ry);
    b.add(M.steelDark, place(hubPlate, { x: p.x + s * 2.8, y: 3.15, z: p.z }));
  }
  const coil = cyl(2.5, 2.5, 4.9, 28);
  coil.rotateZ(ry);
  b.add(M.rubber, place(coil, { x: p.x, y: 3.15, z: p.z }));
  for (let i = 0; i < 9; i++) { // 감긴 줄
    const ring = new THREE.TorusGeometry(2.52, 0.08, 6, 30);
    ring.rotateY(ry);
    b.add(M.rubber, place(ring, { x: p.x - 2.2 + i * 0.55, y: 3.15, z: p.z }));
  }
  for (const s of [-1, 1]) b.add(M.wood, place(boxG(6.8, 0.5, 0.8), { x: p.x, y: 0.25, z: p.z + s * 2.1 })); // 받침목
}

// 안벽 크레인 — 다리 넷(판정은 config의 craneLeg)이 야적장 한가운데를 넘어 서고, 붐이 바다 위 배까지 뻗는다.
// 담 높이(30) 위로만 가로지르므로 판정과 겹치지 않는다. 움직이는 트롤리와 매단 컨테이너는 따로 돌려준다.
const CRANE_X = 48;
const CRANE_Z = 12;
function buildCrane(b, M, glowPts) {
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const x = sx * CRANE_X, z = sz * CRANE_Z;
    b.add(M.crane, place(boxG(3.2, 29, 3.2), { x, y: 16.6, z }));
    for (const y of [9, 19]) b.add(M.craneWhite, place(boxG(3.3, 1.2, 3.3), { x, y, z }));
    b.add(M.steelDark, place(boxG(4.4, 2.2, 4.4), { x, y: 1.1, z })); // 바퀴 틀
    for (const s of [-1, 1]) {
      const w = cyl(0.8, 0.8, 0.6, 14);
      w.rotateZ(Math.PI / 2);
      b.add(M.rubber, place(w, { x: x + 2.25, y: 0.8, z: z + s * 1.2 }));
    }
    for (let k = 0; k < 13; k++) b.add(M.steel, place(boxG(0.1, 0.08, 0.9), { x: x - sx * 1.75, y: 3 + k * 2, z: z + 0.9 })); // 사다리 가로대
    for (const dz of [0.45, 1.35]) b.add(M.steel, place(boxG(0.1, 26, 0.1), { x: x - sx * 1.75, y: 15, z: z + dz }));
  }
  // 위 들보 — 다리를 잇는 가로대(앞뒤)와 붐(바다 쪽으로 길게).
  const GY = 32.6;
  for (const sx of [-1, 1]) b.add(M.crane, place(boxG(3.2, 3.2, CRANE_Z * 2 + 3.2), { x: sx * CRANE_X, y: GY - 0.4, z: 0 }));
  const from = -CRANE_X - 18;
  const to = QUAY_X + 70;
  for (const sz of [-1, 1]) {
    b.add(M.crane, place(boxG(to - from, 3.0, 2.2), { x: (from + to) / 2, y: GY, z: sz * CRANE_Z }));
    b.add(M.craneWhite, place(boxG(to - from, 0.5, 2.25), { x: (from + to) / 2, y: GY + 1.0, z: sz * CRANE_Z }));
    for (let x = from + 6; x < to - 4; x += 12) { // 트러스 사선
      const brace = boxG(0.35, 6.6, 0.35);
      brace.rotateZ(sz * 0.6);
      b.add(M.crane, place(brace, { x, y: GY + 3.6, z: sz * CRANE_Z }));
    }
    b.add(M.crane, place(boxG(to - from, 0.6, 0.6), { x: (from + to) / 2, y: GY + 6.4, z: sz * CRANE_Z }));
    glowPts.push([to - 1, GY + 1.6, sz * CRANE_Z, 0xff3a2a], [from + 1, GY + 1.6, sz * CRANE_Z, 0xff3a2a]);
  }
  for (let x = from + 8; x < to; x += 16) b.add(M.crane, place(boxG(0.8, 0.8, CRANE_Z * 2), { x, y: GY + 6.4, z: 0 }));
  // A자 탑과 버팀줄.
  for (const sz of [-1, 1]) {
    const leg = boxG(1.6, 22, 1.6);
    leg.rotateZ(0.12);
    b.add(M.crane, place(leg, { x: CRANE_X - 1.5, y: GY + 12, z: sz * CRANE_Z }));
    for (const tx of [to - 6, from + 4]) {
      const ax = CRANE_X, ay = GY + 22.5;
      const dx = tx - ax, dy = GY + 6.5 - ay;
      const len = Math.hypot(dx, dy);
      const stay = cyl(0.14, 0.14, len, 6);
      stay.rotateZ(Math.atan2(dx, dy) * -1);
      b.add(M.steelDark, place(stay, { x: ax + dx / 2, y: ay + dy / 2, z: sz * CRANE_Z }));
    }
  }
  b.add(M.crane, place(boxG(3, 2, CRANE_Z * 2 + 2), { x: CRANE_X, y: GY + 23, z: 0 }));
  glowPts.push([CRANE_X, GY + 24.5, 0, 0xff3a2a]);
  // 기계실 — 들보 위.
  b.add(M.craneWhite, place(boxG(14, 6, 9), { x: -CRANE_X + 4, y: GY + 4.6, z: 0 }));
  b.add(M.steelDark, place(boxG(14.2, 0.6, 9.2), { x: -CRANE_X + 4, y: GY + 7.9, z: 0 }));
}
// 트롤리와 매단 컨테이너 — 들보를 따라 오간다. 컨테이너 아래가 담 높이(30)보다 위라 판정과 겹치지 않는다.
function buildTrolley(group, M) {
  const trolley = new THREE.Group();
  const tb = new SBatch();
  const GY = 32.6;
  tb.add(M.craneWhite, place(boxG(9, 3, CRANE_Z * 2 + 2), { y: GY + 3.2 }));
  tb.add(M.steelDark, place(boxG(9.2, 0.5, CRANE_Z * 2 + 2.2), { y: GY + 4.9 }));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) tb.add(M.steelDark, place(cyl(0.1, 0.1, 3.4, 6), { x: sx * 3, y: GY + 0.7, z: sz * 3 }));
  tb.add(M.steelDark, place(boxG(23.4, 0.8, 9.4), { y: GY - 1.2 })); // 집게(스프레더)
  const load = new SBatch();
  container(load, M, { x: 0, y: GY - 1.6 - C.height, z: 0, alongZ: false, color: 0x2c8783, brand: 0, doorSide: 1 });
  tb.flush(trolley);
  load.flush(trolley);
  group.add(trolley);
  return trolley;
}

// 담 — 콘크리트 턱 + 철망 + 조명탑. 판정은 map.js의 보이지 않는 벽이 맡는다.
function buildPerimeter(b, flat, M, glowPts, W, L) {
  const sides = [
    { x: 0, z: -L, len: W * 2, ax: true },
    { x: 0, z: L, len: W * 2, ax: true },
    { x: -W, z: 0, len: L * 2, ax: false },
    { x: W, z: 0, len: L * 2, ax: false },
  ];
  const fenceH = 9;
  for (const s of sides) {
    const bw = s.ax ? s.len + 4 : 2;
    const bd = s.ax ? 2 : s.len;
    b.add(M.concrete, place(boxG(bw, 3, bd), { x: s.x, y: 1.5, z: s.z }));
    b.add(M.hazard, place(boxG(s.ax ? bw + 0.04 : 2.06, 0.4, s.ax ? 2.06 : bd + 0.04), { x: s.x, y: 2.7, z: s.z }));
    const net = new THREE.PlaneGeometry(s.len, fenceH);
    const uv = net.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * s.len) / 3, (uv.getY(i) * fenceH) / 3);
    flat.add(M.fence, place(net, { x: s.x, y: 3 + fenceH / 2, z: s.z, ry: s.ax ? 0 : Math.PI / 2 }));
    const posts = Math.round(s.len / 16);
    for (let i = 0; i <= posts; i++) {
      const t = -s.len / 2 + (i / posts) * s.len;
      const x = s.ax ? s.x + t : s.x;
      const z = s.ax ? s.z : s.z + t;
      b.add(M.steel, place(cyl(0.15, 0.18, fenceH + 0.6, 8), { x, y: 3 + fenceH / 2, z }));
      if (i % 5 === 2) { // 높은 조명탑 — 담 바로 바깥
        const ox = s.ax ? 0 : Math.sign(s.x) * 4, oz = s.ax ? Math.sign(s.z) * 4 : 0;
        const px = x + ox, pz = z + oz;
        b.add(M.steelDark, place(cyl(0.45, 0.7, 44, 10), { x: px, y: 22, z: pz }));
        b.add(M.steel, place(boxG(6, 0.6, 6), { x: px, y: 44, z: pz }));
        for (const [lx, lz] of [[-2, -2], [2, -2], [-2, 2], [2, 2]]) {
          b.add(M.sodium, place(boxG(1.4, 0.5, 1.4), { x: px + lx, y: 43.5, z: pz + lz }));
          glowPts.push([px + lx, 43, pz + lz, 0xffc27a]);
        }
      }
    }
  }
}
// 바다 쪽(+x) 바깥 — 안벽 앞마당, 계선주, 방현재, 바다, 컨테이너선.
function buildQuay(b, far, M, glowPts, r, W, L) {
  const apron = boxG(QUAY_X - W, 0.1, 900);
  worldUV(apron, 34);
  far.add(M.asphalt, place(apron, { x: (W + QUAY_X) / 2, y: -0.05, z: 0 }));
  far.add(M.concrete, place(boxG(4, 4.2, 900), { x: QUAY_X - 2, y: -2.1, z: 0 }));
  far.add(M.paintYellow, place(boxG(0.8, 0.02, 900), { x: QUAY_X - 1.2, y: 0.02, z: 0 }));
  for (let z = -440; z <= 440; z += 20) {
    b.add(M.steelDark, place(cyl(0.7, 0.9, 1.6, 10), { x: QUAY_X - 3, y: 0.8, z }));
    b.add(M.steelDark, place(cyl(1.0, 0.7, 0.3, 10), { x: QUAY_X - 3, y: 1.7, z }));
    const fender = cyl(1.2, 1.2, 3.2, 12);
    fender.rotateX(Math.PI / 2);
    far.add(M.rubber, place(fender, { x: QUAY_X + 0.6, y: -1.8, z: z + 10 }));
  }
  const sea = new THREE.PlaneGeometry(1600, 1800);
  sea.rotateX(-Math.PI / 2);
  worldUV(sea, 46);
  const seaMesh = new THREE.Mesh(sea, M.sea);
  seaMesh.position.set(QUAY_X + 800, SEA_Y, 0);
  // 컨테이너선 — 선체(남색 + 붉은 흘수선), 뱃머리 쐐기, 선교, 굴뚝, 갑판의 컨테이너 더미.
  const SX = QUAY_X + 36;
  const BEAM = 46;
  const HALF = 175;
  far.add(M.hullNavy, place(boxG(BEAM, 18, HALF * 2), { x: SX, y: SEA_Y + 9, z: 0 }));
  far.add(M.hullRed, place(boxG(BEAM + 0.2, 2.2, HALF * 2 + 0.2), { x: SX, y: SEA_Y + 0.6, z: 0 }));
  const bow = new THREE.CylinderGeometry(BEAM / 2, BEAM / 2, 18, 3, 1, false, 0, Math.PI);
  bow.rotateY(-Math.PI / 2);
  bow.scale(1, 1, 1.5);
  far.add(M.hullNavy, place(bow, { x: SX, y: SEA_Y + 9, z: HALF }));
  far.add(M.white, place(boxG(BEAM + 0.3, 0.6, HALF * 2 + 0.3), { x: SX, y: SEA_Y + 18.1, z: 0 }));
  const name = new THREE.MeshStandardMaterial({
    map: textTexture({ key: "harbor:shipName", text: "DUELS STAR", w: 1024, h: 192, color: 0xffffff, font: '900 130px "Arial Black", Arial, sans-serif' }),
    transparent: true, depthWrite: false, roughness: 0.6,
  });
  far.add(name, wallPlane(60, 11, SX - BEAM / 2 - 0.15, SEA_Y + 12, HALF - 40, "-x"));
  // 선교 — 배 뒤쪽.
  const bz = -HALF + 26;
  far.add(M.shipWindows, place(boxG(BEAM - 6, 34, 16), { x: SX, y: SEA_Y + 18 + 17, z: bz }));
  far.add(M.white, place(boxG(BEAM + 6, 1.2, 18), { x: SX, y: SEA_Y + 52.6, z: bz }));
  far.add(M.hullRed, place(boxG(7, 14, 7), { x: SX + 6, y: SEA_Y + 59, z: bz - 12 }));
  far.add(M.rubber, place(boxG(7.2, 3, 7.2), { x: SX + 6, y: SEA_Y + 66.5, z: bz - 12 }));
  glowPts.push([SX, SEA_Y + 54, bz, 0xffffff], [SX, SEA_Y + 19, HALF + 18, 0xff3a2a]);
  // 갑판의 컨테이너 — 칸마다 높이가 다르다.
  for (let zz = bz + 20; zz < HALF - 12; zz += C.length + 2) {
    for (let row = -2; row <= 2; row++) {
      const tiers = 2 + Math.floor(r() * 4);
      for (let t = 0; t < tiers; t++) {
        container(far, M, {
          x: SX + row * (C.width + 0.4), y: SEA_Y + 18.4 + t * C.height, z: zz, alongZ: true,
          color: PALETTE[Math.floor(r() * PALETTE.length)], brand: 0, detail: false,
        });
      }
    }
  }
  return seaMesh;
}
// 창고 쪽(−x) 바깥 — 길, 창고 셋, 간판, 셔터.
function buildWarehouses(b, far, M, glowPts, W) {
  const road = boxG(30, 0.1, 900);
  worldUV(road, 34);
  far.add(M.asphalt, place(road, { x: -W - 15, y: -0.05, z: 0 }));
  for (let z = -430; z < 440; z += 14) far.add(M.paintWhite, place(boxG(0.5, 0.02, 7), { x: -W - 15, y: 0.03, z }));
  const X0 = -W - 32;
  const DEPTH = 48;
  const H = 26;
  [[-120, 140, "WAREHOUSE 1"], [30, 130, "WAREHOUSE 2"], [175, 120, "WAREHOUSE 3"]].forEach(([zc, len, label], i) => {
    const wall = boxG(DEPTH, H, len);
    worldUV(wall, 12);
    far.add(M.siding, place(wall, { x: X0 - DEPTH / 2, y: H / 2, z: zc }));
    const roof = new THREE.CylinderGeometry(DEPTH / 2 + 1, DEPTH / 2 + 1, len + 2, 3, 1, false, 0, Math.PI);
    roof.rotateX(Math.PI / 2);
    roof.rotateY(0);
    roof.scale(1, 0.28, 1);
    far.add(M.roof, place(roof, { x: X0 - DEPTH / 2, y: H, z: zc }));
    const doors = Math.floor(len / 22);
    for (let k = 0; k < doors; k++) {
      const z = zc - len / 2 + (k + 0.5) * (len / doors);
      far.add(M.shutter, wallPlane(9, 11, X0 + 0.05, 5.5, z, "+x"));
      far.add(M.steelDark, place(boxG(0.4, 0.6, 10), { x: X0 + 0.2, y: 11.3, z }));
      b.add(M.lampWhite, place(boxG(0.4, 0.3, 1.2), { x: X0 + 0.4, y: 13, z }));
      glowPts.push([X0 + 1, 12.6, z, 0xfff0d0]);
    }
    const sign = new THREE.MeshStandardMaterial({
      map: textTexture({ key: `harbor:wh${i}`, text: label, w: 1024, h: 160, color: 0x1f3f63, bg: 0xf2f2ee, font: '900 104px "Arial Black", Arial, sans-serif' }),
      roughness: 0.6,
    });
    far.add(sign, wallPlane(40, 6.2, X0 + 0.08, H - 5, zc, "+x"));
  });
}
// 앞뒤(±z) 바깥과 먼 곳 — 더 쌓인 컨테이너, 도시.
function buildYardBeyond(far, M, r, W, L) {
  for (const sz of [-1, 1]) {
    for (let row = 0; row < 3; row++) {
      const z = sz * (L + 12 + C.width / 2 + row * (C.width + 3));
      for (let x = -W - 20; x < W + 20; x += C.length + 1.5) {
        const tiers = 1 + Math.floor(r() * (row + 2));
        for (let t = 0; t < tiers; t++) {
          container(far, M, {
            x: x + C.length / 2, y: t * C.height, z, alongZ: false,
            color: PALETTE[Math.floor(r() * PALETTE.length)], brand: 0, detail: false,
          });
        }
      }
    }
  }
  for (let i = 0; i < 26; i++) { // 먼 도시 — 안개에 반쯤 묻힌다
    const z = (r() * 2 - 1) * 520, x = -420 - r() * 160;
    const w = 26 + r() * 40, h = 50 + r() * 140, d = 26 + r() * 40;
    const tower = boxG(w, h, d);
    worldUV(tower, [w, h / 4]);
    far.add(M.city, place(tower, { x, y: h / 2, z }));
  }
}

// ── 바닥 칠 — 야적장 선 · 블록 번호 · 크레인 레일 · 출입 금지 빗금 · 웅덩이.
function buildGroundArt(flat, b, M, r, pieces, W, L, spawnZoneDepth) {
  const line = 0.35;
  let label = 0;
  for (const p of pieces) {
    if (p.kind === "stack") { // 컨테이너 자리 테두리와 번호
      const w = p.w + 1.2, d = p.d + 1.2;
      flat.add(M.paintWhite, floorPlane(w, line, p.x, p.z - d / 2, 0.035));
      flat.add(M.paintWhite, floorPlane(w, line, p.x, p.z + d / 2, 0.035));
      flat.add(M.paintWhite, floorPlane(line, d, p.x - w / 2, p.z, 0.035));
      flat.add(M.paintWhite, floorPlane(line, d, p.x + w / 2, p.z, 0.035));
      const alongZ = p.d > p.w;
      const lx = alongZ ? p.x : p.x + Math.sign(p.x || 1) * (p.w / 2 + 3.2);
      const lz = alongZ ? p.z + Math.sign(p.z || 1) * (p.d / 2 + 3.2) : p.z;
      flat.add(M.labels, labelPlane(label++ % 32, 7, 3.5, lx, lz, p.z > 0 ? Math.PI : 0));
    }
    if (p.kind === "craneLeg") { // 다리 둘레 출입 금지 빗금
      const hatch = floorPlane(10, 10, p.x, p.z, 0.04);
      worldUV(hatch, 4);
      flat.add(decal({ map: hazardTexture({ key: "harbor:hatch", a: 0xd9b030, b: 0x2b2d30 }), opacity: 0.8 }), hatch);
    }
  }
  // 차로 — 노란 점선이 앞뒤로 달린다.
  for (const x of [-70, -16, 16, 70]) {
    for (let z = -L + spawnZoneDepth + 6; z < L - spawnZoneDepth - 6; z += 12) flat.add(M.paintYellow, floorPlane(0.5, 6, x, z, 0.03));
  }
  // 크레인 레일 — 판정이 없는 낮은 쇠줄(0.25)이라 그냥 넘어 다닌다.
  for (const sx of [-1, 1]) {
    flat.add(decal({ color: 0x2b2e32, opacity: 0.7 }), floorPlane(3, L * 2, sx * CRANE_X, 0, 0.028));
    for (const dx of [-0.8, 0.8]) b.add(M.rail, place(boxG(0.32, 0.22, L * 2 - 4), { x: sx * CRANE_X + dx, y: 0.11, z: 0 }));
  }
  // 웅덩이 — 비가 고인 자리. 파문 자리를 돌려준다.
  const puddles = [];
  for (let i = 0; i < 70; i++) {
    const x = (r() * 2 - 1) * (W - 6), z = (r() * 2 - 1) * (L - spawnZoneDepth - 4);
    const w = 4 + r() * 9, d = 3 + r() * 7;
    flat.add(M.puddle, floorPlane(w, d, x, z, 0.045, r() * 3));
    puddles.push([x, z, Math.min(w, d) * 0.35]);
  }
  // 하수구 뚜껑.
  for (let i = 0; i < 30; i++) {
    const x = (r() * 2 - 1) * (W - 4), z = (r() * 2 - 1) * (L - 4);
    b.add(M.steelDark, place(boxG(1.6, 0.06, 1.6), { x, y: 0.03, z }));
  }
  return puddles;
}

// ── 비 — 플레이어 둘레의 상자 안에서만 내린다(맵 전체에 뿌리면 너무 성기다). 점마다 세로 줄을 그린다.
function rainMaterial(size) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    fog: true,
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uTime: { value: 0 }, uCam: { value: new THREE.Vector3() }, uSize: { value: new THREE.Vector3(...size) } },
    vertexShader: /* glsl */ `
      attribute vec3 seed;
      uniform float uTime;
      uniform vec3 uCam;
      uniform vec3 uSize;
      varying float vAlpha;
      #include <fog_pars_vertex>
      void main() {
        vec3 p = position;
        float t = uTime;
        p.y = mod(position.y - t * (38.0 + seed.z * 14.0), uSize.y);
        p.x += t * 3.2;
        p.x = uCam.x + mod(p.x - uCam.x + uSize.x, 2.0 * uSize.x) - uSize.x;
        p.z = uCam.z + mod(p.z - uCam.z + uSize.z, 2.0 * uSize.z) - uSize.z;
        vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = (0.9 + seed.x * 0.6) * 380.0 / max(1.0, -mvPosition.z);
        gl_Position = projectionMatrix * mvPosition;
        vAlpha = 0.18 + seed.y * 0.22;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */ `
      varying float vAlpha;
      #include <fog_pars_fragment>
      void main() {
        float x = abs(gl_PointCoord.x - 0.5);
        if (x > 0.045) discard;
        float y = gl_PointCoord.y;
        float a = vAlpha * (1.0 - x / 0.045) * smoothstep(0.0, 0.25, y) * smoothstep(1.0, 0.7, y);
        gl_FragColor = vec4(vec3(0.82, 0.86, 0.9), a);
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
}

export function buildHarborMap(group) {
  const colliders = [];
  const obstacles = [];
  const decorations = [];
  const { halfWidth: W, halfLength: L, spawnZoneDepth } = HARBOR_MAP;
  const M = harborMaterials();
  const b = new SBatch();
  const flat = new SBatch();
  const far = new SBatch();
  const glowPts = [];
  const r = rng(51377);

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

  // ── 하늘 — 낮게 깔린 비구름.
  skyDome(group, { top: 0x5f6c79, horizon: 0xaab3bb, bottom: 0x7a838c, sunDir: SUN_DIR, sunColor: 0xd6dde4, sunSize: 0.0004, stars: 0 });

  // ── 바닥 — 젖은 아스팔트. 담 밖은 네 장으로 둘러 깐다(바다 쪽은 안벽 앞마당까지만).
  const groundGeo = new THREE.PlaneGeometry(W * 2, L * 2);
  groundGeo.rotateX(-Math.PI / 2);
  worldUV(groundGeo, 30);
  const ground = new THREE.Mesh(groundGeo, M.asphalt);
  ground.receiveShadow = true;
  group.add(ground);
  obstacles.push(ground);
  const BIG = 900;
  for (const [w, d, x, z] of [
    [W + BIG, BIG - L, -(BIG - W) / 2, -(L + (BIG - L) / 2)],
    [W + BIG, BIG - L, -(BIG - W) / 2, L + (BIG - L) / 2],
    [BIG - W, L * 2, -(W + (BIG - W) / 2), 0],
  ]) {
    const g = new THREE.PlaneGeometry(w, d);
    g.rotateX(-Math.PI / 2);
    g.translate(x, -0.02, z);
    worldUV(g, 30);
    far.add(M.asphalt, g);
  }

  // ── 스폰.
  const spawns = {
    red: teamSpawns(-L + spawnZoneDepth / 2, 12),
    blue: teamSpawns(L - spawnZoneDepth / 2, 12),
  };
  buildSpawnZone(group, flat, { team: "red", halfWidth: W, depth: spawnZoneDepth, zCenter: -L + spawnZoneDepth / 2, forward: 1, points: spawns.red });
  buildSpawnZone(group, flat, { team: "blue", halfWidth: W, depth: spawnZoneDepth, zCenter: L - spawnZoneDepth / 2, forward: -1, points: spawns.blue });

  // ── 판정 상자 + 그 위의 구조물.
  const pieces = [];
  for (const c of HARBOR_MAP.center) pieces.push({ ...c, x: 0, z: 0 });
  for (const a of HARBOR_MAP.axis) for (const sz of [-1, 1]) pieces.push({ ...a, x: 0, z: sz * a.z });
  for (const q of HARBOR_MAP.quad) for (const sx of [-1, 1]) for (const sz of [-1, 1]) pieces.push({ ...q, x: sx * q.x, z: sz * q.z });
  for (const p of pieces) {
    solidBox(p.w, p.h, p.d, p.x, (p.y ?? 0) + p.h / 2, p.z);
    if (p.kind === "stack") buildStack(b, M, r, p);
    else if (p.kind === "jersey") buildJersey(b, M, p);
    else if (p.kind === "crates") buildCrates(b, M, p);
    else if (p.kind === "drums") buildDrums(b, M, p);
    else if (p.kind === "forklift") buildForklift(b, M, glowPts, p);
    else if (p.kind === "reel") buildReel(b, M, p);
    // craneLeg는 buildCrane이 다리 넷을 한꺼번에 그린다
  }
  buildCrane(b, M, glowPts);
  const trolley = buildTrolley(group, M);
  const puddles = buildGroundArt(flat, b, M, r, pieces, W, L, spawnZoneDepth);

  // ── 담 · 판정 벽 · 천장 · 바깥.
  const walls = buildBoundaryWalls(group, invisible, W, L);
  for (const mesh of walls.meshes) mesh.visible = false;
  colliders.push(...walls.colliders);
  colliders.push(...buildCeiling(W, L).colliders);
  buildPerimeter(b, flat, M, glowPts, W, L);
  const sea = buildQuay(b, far, M, glowPts, r, W, L);
  group.add(sea);
  buildWarehouses(b, far, M, glowPts, W);
  buildYardBeyond(far, M, r, W, L);

  // ── 불빛 번짐 — 점 하나로 그린다.
  const beacons = [];
  {
    const pos = new Float32Array(glowPts.length * 3);
    const col = new Float32Array(glowPts.length * 3);
    const c = new THREE.Color();
    glowPts.forEach(([x, y, z, hex], i) => {
      pos.set([x, y, z], i * 3);
      c.set(hex);
      col.set([c.r, c.g, c.b], i * 3);
      if (hex === 0xff3a2a) beacons.push(i);
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({
      map: radialGlowTexture({ key: "harborGlow", stops: [[0, 0.9], [0.25, 0.35], [1, 0]] }),
      vertexColors: true, size: 7, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true,
    }));
    pts.renderOrder = 5;
    group.add(pts);
  }

  // ── 비 — 플레이어 둘레 80 × 46 × 80 상자.
  const size = [62, 46, 62];
  const count = 5200;
  const pos = new Float32Array(count * 3);
  const seed = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    pos.set([(r() * 2 - 1) * size[0], r() * size[1], (r() * 2 - 1) * size[2]], i * 3);
    seed.set([r(), r(), r()], i * 3);
  }
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  rainGeo.setAttribute("seed", new THREE.BufferAttribute(seed, 3));
  const rainMat = rainMaterial(size);
  const rain = new THREE.Points(rainGeo, rainMat);
  rain.frustumCulled = false;
  rain.renderOrder = 6;
  rain.onBeforeRender = (_r, _s, camera) => { rainMat.uniforms.uCam.value.copy(camera.position); };
  group.add(rain);

  // ── 웅덩이 파문 — 고리 60개를 돌려 쓴다.
  const RIPPLES = 60;
  const ripple = new THREE.InstancedMesh(
    new THREE.RingGeometry(0.82, 1, 24).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.5 }),
    RIPPLES,
  );
  ripple.frustumCulled = false;
  ripple.renderOrder = 4;
  const rip = Array.from({ length: RIPPLES }, () => ({ t: r(), x: 0, z: 0, size: 1 }));
  const respawn = (q) => {
    const [px, pz, rad] = puddles[Math.floor(r() * puddles.length)];
    q.x = px + (r() - 0.5) * rad * 1.6;
    q.z = pz + (r() - 0.5) * rad * 1.6;
    q.size = 0.5 + r() * 0.7;
  };
  rip.forEach(respawn);
  group.add(ripple);

  b.flush(group);
  flat.flush(group, { castShadow: false, receiveShadow: true });
  far.flush(group, { castShadow: false, receiveShadow: false });

  // ── 움직이는 것 한데 — 비 · 파문 · 트롤리 · 바다 · 경고등.
  const anim = new THREE.Object3D();
  const _m = new THREE.Matrix4();
  const _s = new THREE.Vector3();
  const _p = new THREE.Vector3();
  const _q = new THREE.Quaternion();
  const _col = new THREE.Color();
  const seaTex = M.sea.map;
  let t = 0;
  anim.userData.animate = (dt) => {
    t += dt;
    rainMat.uniforms.uTime.value = t;
    seaTex.offset.set(t * 0.004, t * 0.0025);
    // 트롤리 — 야적장 위에서 배 위까지 천천히 오간다(왕복 50초).
    const k = 0.5 - 0.5 * Math.cos((t / 50) * Math.PI * 2);
    trolley.position.x = -36 + k * (QUAY_X + 40);
    trolley.rotation.x = Math.sin(t * 0.9) * 0.008;
    for (let i = 0; i < RIPPLES; i++) {
      const q = rip[i];
      q.t += dt / 0.9;
      if (q.t >= 1) {
        q.t -= 1;
        respawn(q);
      }
      const s = (0.15 + q.t) * q.size;
      _m.compose(_p.set(q.x, 0.07, q.z), _q, _s.set(s, 1, s));
      ripple.setMatrixAt(i, _m);
      ripple.setColorAt(i, _col.setScalar((1 - q.t) * 0.55));
    }
    ripple.instanceMatrix.needsUpdate = true;
    if (ripple.instanceColor) ripple.instanceColor.needsUpdate = true;
    M.beacon.emissiveIntensity = 0.6 + 2.4 * Math.max(0, Math.sin(t * 2.4));
  };
  decorations.push(anim);

  const bounds = { halfWidth: W, halfLength: L, wallGapHalfWidth: W };
  const env = {
    background: 0x8c97a2, fog: [0x8f9aa5, 150, 640], ambient: 0.55,
    hemi: [0xc9d3dc, 0x4b5056, 0.9], sun: { color: 0xdfe5ec, intensity: 0.95, dir: SUN_DIR },
    shadowRadius: 230,
  };
  return { colliders, obstacles, spawns, bounds, decorations, env };
}
