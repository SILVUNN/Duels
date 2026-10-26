// 맵 꾸밈 도구(사용자 요청 — "맵이 엄청 디테일 하고 세련되게") — 0. 설계/6. 맵/ "꾸밈" 참고.
//
// 충돌·엄폐 위치(= 게임 규칙, config.js의 MAP·COVER·RAMP·SNIPER_MAP·NEON_MAP)는 map.js가 예전
// 그대로 정하고, 여기는 **보이는 것만** 만든다:
//   - 절차적 텍스처(캔버스로 그린다 — 이미지 파일을 따로 두지 않는다): 바닥 타일, 벽 패널,
//     콘크리트, 모래주머니, 경고 줄무늬, 네온 격자, 건물 창문, 글자
//   - 장식 상자(모서리 보호대·덮개·밑동 띠·기둥…)를 **재질별로 한 메시로 합친다**(Batch) —
//     장식이 수백 개라 하나씩 그리면 그리기 호출이 수백 번으로 늘어난다
//   - 하늘(그라디언트 + 해 + 별), 맵 바깥 풍경
//
// 장식은 충돌·사격 판정에 들어가지 않는다. 그래서 플레이 공간 쪽으로는 많이 튀어나오지 않게
// 둔다(0.4 이하 — 캐릭터 반지름 1.6 안쪽이라 카메라가 파고들지 않는다). 그보다 큰 것은 담
// 바깥이나 사람이 닿지 않는 높이에만 둔다.

import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

// ── 결정적 난수 — 같은 맵은 언제 지어도 같은 무늬가 나온다 ───────────────────────────────
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashStr(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

// ── 색 — 캔버스에 칠할 CSS 문자열. THREE.Color를 거치지 않는다(색 관리가 선형으로 바꿔 버린다) ──
function rgbOf(hex) {
  return [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];
}
// k > 0이면 흰색 쪽으로, k < 0이면 검은색 쪽으로 그만큼 섞는다.
export function tone(hex, k) {
  const [r, g, b] = rgbOf(hex);
  const f = (v) => Math.round(k >= 0 ? v + (255 - v) * k : v * (1 + k));
  return (f(r) << 16) | (f(g) << 8) | f(b);
}
export function css(hex, alpha = 1) {
  const [r, g, b] = rgbOf(hex);
  return alpha >= 1 ? `rgb(${r},${g},${b})` : `rgba(${r},${g},${b},${alpha})`;
}

// ── 텍스처 ────────────────────────────────────────────────────────────────────────
const textureCache = new Map();

export function canvasTexture(key, w, h, draw) {
  const cached = textureCache.get(key);
  if (cached) return cached;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const g = canvas.getContext("2d");
  draw(g, w, h, rng(hashStr(key)));
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  textureCache.set(key, tex);
  return tex;
}

// 잔 점(먼지·기공) — 표면이 컴퓨터 단색이 아니라 실제 재료처럼 보이게 하는 가장 싼 방법.
export function speckle(g, w, h, r, count, dark, light, alpha) {
  for (let i = 0; i < count; i++) {
    g.fillStyle = r() < 0.5 ? css(dark, alpha * r()) : css(light, alpha * r());
    const s = 1 + r() * 2;
    g.fillRect(r() * w, r() * h, s, s);
  }
}

// 얼룩 — 크고 옅은 원들. 같은 색 판이 넓게 이어질 때 생기는 "그림 같은" 느낌을 지운다.
export function blotches(g, w, h, r, count, color, alphaMax, rMin, rMax) {
  for (let i = 0; i < count; i++) {
    const x = r() * w;
    const y = r() * h;
    const rad = rMin + r() * (rMax - rMin);
    // 이음매 없이 이어지게 가장자리를 넘는 얼룩은 반대편에도 한 번 더 그린다.
    for (const ox of [-w, 0, w]) {
      for (const oy of [-h, 0, h]) {
        const gx = x + ox;
        const gy = y + oy;
        if (gx + rad < 0 || gx - rad > w || gy + rad < 0 || gy - rad > h) continue;
        const grad = g.createRadialGradient(gx, gy, 0, gx, gy, rad);
        grad.addColorStop(0, css(color, alphaMax * (0.4 + r() * 0.6)));
        grad.addColorStop(1, css(color, 0));
        g.fillStyle = grad;
        g.fillRect(gx - rad, gy - rad, rad * 2, rad * 2);
      }
    }
  }
}

// 바닥 타일 — 한 장에 tiles×tiles 칸. 칸마다 살짝 다른 톤 + 줄눈 + 줄눈 아래 반사광 한 줄.
export function floorTileTexture({ key, base, grout, tiles = 2, variation = 0.04, stains = 0x000000, stainAlpha = 0.05 }) {
  return canvasTexture(`floor:${key}`, 512, 512, (g, w, h, r) => {
    const cell = w / tiles;
    for (let i = 0; i < tiles; i++) {
      for (let j = 0; j < tiles; j++) {
        g.fillStyle = css(tone(base, (r() - 0.5) * 2 * variation));
        g.fillRect(i * cell, j * cell, cell, cell);
      }
    }
    blotches(g, w, h, r, 10, stains, stainAlpha, 30, 110);
    speckle(g, w, h, r, 2600, tone(base, -0.35), tone(base, 0.5), 0.35);
    // 줄눈 — 칸 경계에 4px. 텍스처 가장자리는 절반씩 그려 이어 붙였을 때 4px가 되게 한다.
    g.fillStyle = css(grout);
    for (let k = 0; k <= tiles; k++) {
      const p = k * cell;
      g.fillRect(p - 2, 0, 4, h);
      g.fillRect(0, p - 2, w, 4);
    }
    g.fillStyle = css(tone(base, 0.35), 0.5);
    for (let k = 0; k < tiles; k++) {
      const p = k * cell;
      g.fillRect(p + 2, 0, 1, h);
      g.fillRect(0, p + 2, w, 1);
    }
  });
}

// 벽 패널 — 한 장이 패널 하나. 테두리 이음매(어두운 홈 + 밝은 턱), 안쪽 얕은 사각 선, 모서리
// 볼트 넷, 위가 살짝 밝은 세로 그라디언트, 빗물 자국 같은 세로 결.
export function wallPanelTexture({ key, base, seam, bolt = null, inset = true, streaks = 0.05 }) {
  return canvasTexture(`panel:${key}`, 512, 512, (g, w, h, r) => {
    const grad = g.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, css(tone(base, 0.06)));
    grad.addColorStop(1, css(tone(base, -0.05)));
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 40; i++) {
      g.fillStyle = css(tone(base, -0.3), streaks * r());
      g.fillRect(r() * w, r() * h * 0.4, 1 + r() * 2, h * (0.2 + r() * 0.6));
    }
    speckle(g, w, h, r, 1800, tone(base, -0.4), tone(base, 0.4), 0.25);
    // 테두리 이음매
    g.fillStyle = css(seam);
    g.fillRect(0, 0, w, 3);
    g.fillRect(0, h - 3, w, 3);
    g.fillRect(0, 0, 3, h);
    g.fillRect(w - 3, 0, 3, h);
    g.fillStyle = css(tone(base, 0.4), 0.7);
    g.fillRect(3, 3, w - 6, 1);
    g.fillRect(3, 3, 1, h - 6);
    if (inset) {
      g.strokeStyle = css(tone(base, -0.12), 0.8);
      g.lineWidth = 2;
      g.strokeRect(44, 44, w - 88, h - 88);
      g.strokeStyle = css(tone(base, 0.3), 0.6);
      g.lineWidth = 1;
      g.strokeRect(46, 46, w - 92, h - 92);
    }
    if (bolt != null) {
      for (const [bx, by] of [[22, 22], [w - 22, 22], [22, h - 22], [w - 22, h - 22]]) {
        g.fillStyle = css(bolt);
        g.beginPath();
        g.arc(bx, by, 6, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = css(tone(bolt, 0.6), 0.8);
        g.beginPath();
        g.arc(bx - 1.5, by - 1.5, 2.2, 0, Math.PI * 2);
        g.fill();
      }
    }
  });
}

// 이음매만 빛나는 벽 패널(네온 맵) — 위 패널 텍스처와 같은 자리에 같은 굵기로 선만 그려,
// emissiveMap으로 겹치면 이음매가 발광한다.
export function seamGlowTexture({ key, color, inset = true }) {
  return canvasTexture(`seamglow:${key}`, 512, 512, (g, w, h) => {
    g.fillStyle = "#000";
    g.fillRect(0, 0, w, h);
    g.shadowColor = css(color);
    g.shadowBlur = 10;
    g.fillStyle = css(color);
    g.fillRect(0, 0, w, 3);
    g.fillRect(0, h - 3, w, 3);
    g.fillRect(0, 0, 3, h);
    g.fillRect(w - 3, 0, 3, h);
    if (inset) {
      g.strokeStyle = css(color, 0.55);
      g.lineWidth = 2;
      g.strokeRect(44, 44, w - 88, h - 88);
    }
  });
}

// 콘크리트 — 얼룩 + 기공 + 거푸집 이음선 + 폼타이 구멍 넷.
export function concreteTexture({ key, base }) {
  return canvasTexture(`concrete:${key}`, 512, 512, (g, w, h, r) => {
    g.fillStyle = css(base);
    g.fillRect(0, 0, w, h);
    blotches(g, w, h, r, 26, tone(base, -0.25), 0.12, 20, 90);
    blotches(g, w, h, r, 14, tone(base, 0.25), 0.1, 20, 70);
    speckle(g, w, h, r, 4200, tone(base, -0.45), tone(base, 0.45), 0.4);
    g.fillStyle = css(tone(base, -0.18), 0.7);
    g.fillRect(0, h / 2 - 1, w, 2);
    for (const [x, y] of [[w * 0.25, h * 0.25], [w * 0.75, h * 0.25], [w * 0.25, h * 0.75], [w * 0.75, h * 0.75]]) {
      g.fillStyle = css(tone(base, -0.4), 0.85);
      g.beginPath();
      g.arc(x, y, 5, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = css(tone(base, 0.3), 0.6);
      g.beginPath();
      g.arc(x + 1, y + 1.5, 5, 0.2, Math.PI - 0.2);
      g.fill();
    }
  });
}

// 경고 줄무늬(노랑·검정 사선) — 128px에 주기 32px라 이어 붙여도 이음매가 없다.
export function hazardTexture({ key = "hazard", a = 0xf2c230, b = 0x1a1a1a } = {}) {
  return canvasTexture(`hazard:${key}`, 128, 128, (g, w, h, r) => {
    g.fillStyle = css(a);
    g.fillRect(0, 0, w, h);
    g.fillStyle = css(b);
    for (let k = -w; k < w * 2; k += 32) {
      g.beginPath();
      g.moveTo(k, 0);
      g.lineTo(k + 16, 0);
      g.lineTo(k + 16 - h, h);
      g.lineTo(k - h, h);
      g.closePath();
      g.fill();
    }
    speckle(g, w, h, r, 300, 0x000000, 0xffffff, 0.15);
  });
}

// 모래주머니 — 엇갈려 쌓은 자루들. 자루마다 가운데가 볼록하게 밝고, 끝에 묶은 자국.
export function sandbagTexture({ key, base }) {
  return canvasTexture(`sandbag:${key}`, 512, 512, (g, w, h, r) => {
    g.fillStyle = css(tone(base, -0.55));
    g.fillRect(0, 0, w, h);
    const rowH = 64;
    const bagW = 128;
    for (let row = 0; row < h / rowH; row++) {
      const off = row % 2 ? bagW / 2 : 0;
      for (let col = -1; col <= w / bagW; col++) {
        const x = col * bagW + off;
        const y = row * rowH;
        const c = tone(base, (r() - 0.5) * 0.12);
        const grad = g.createLinearGradient(0, y + 4, 0, y + rowH - 4);
        grad.addColorStop(0, css(tone(c, 0.18)));
        grad.addColorStop(0.45, css(c));
        grad.addColorStop(1, css(tone(c, -0.35)));
        g.fillStyle = grad;
        g.beginPath();
        g.roundRect(x + 4, y + 4, bagW - 8, rowH - 8, 22);
        g.fill();
        g.strokeStyle = css(tone(c, -0.3), 0.7);
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(x + bagW - 22, y + 10);
        g.lineTo(x + bagW - 22, y + rowH - 10);
        g.stroke();
      }
    }
    speckle(g, w, h, r, 3000, tone(base, -0.5), tone(base, 0.4), 0.3);
  });
}

// 네온 격자 바닥 — 어두운 바탕에 발광 선. 같은 텍스처를 map과 emissiveMap에 함께 써서 선만 빛난다.
export function neonGridTexture({ key, base, line, cells = 4 }) {
  return canvasTexture(`neongrid:${key}`, 512, 512, (g, w, h, r) => {
    g.fillStyle = css(base);
    g.fillRect(0, 0, w, h);
    speckle(g, w, h, r, 1500, 0x000000, tone(base, 0.25), 0.4);
    const cell = w / cells;
    g.shadowColor = css(line);
    g.shadowBlur = 12;
    g.fillStyle = css(line, 0.85);
    for (let k = 0; k <= cells; k++) {
      g.fillRect(k * cell - 1.5, 0, 3, h);
      g.fillRect(0, k * cell - 1.5, w, 3);
    }
    g.shadowBlur = 16;
    g.fillStyle = css(tone(line, 0.6));
    for (let i = 0; i <= cells; i++) {
      for (let j = 0; j <= cells; j++) g.fillRect(i * cell - 4, j * cell - 4, 8, 8);
    }
  });
}

// 건물 정면 — 층마다 창문. 일부만 켜져 있다(켜진 색은 lit 중 하나). emissiveMap으로도 쓴다.
export function windowTexture({ key, facade, lit, litRatio = 0.45, cols = 6, rows = 16 }) {
  return canvasTexture(`windows:${key}`, 256, 512, (g, w, h, r) => {
    g.fillStyle = css(facade);
    g.fillRect(0, 0, w, h);
    const cw = w / cols;
    const ch = h / rows;
    for (let i = 0; i < cols; i++) {
      for (let j = 0; j < rows; j++) {
        const on = r() < litRatio;
        g.fillStyle = on ? css(tone(lit[Math.floor(r() * lit.length)], (r() - 0.5) * 0.3)) : css(tone(facade, 0.08));
        g.fillRect(i * cw + cw * 0.18, j * ch + ch * 0.22, cw * 0.64, ch * 0.56);
      }
    }
    g.fillStyle = css(tone(facade, -0.4));
    for (let j = 0; j < rows; j += 4) g.fillRect(0, j * ch, w, 2);
  });
}

// 바닥 화살표(︿ 모양) — 투명 바탕에 위를 가리키는 꺾쇠 하나. 길게 되풀이해 흐르는 화살표 줄을 만든다.
export function chevronTexture({ key = "chevron", color = 0xffffff } = {}) {
  return canvasTexture(`chevron:${key}`, 256, 256, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.fillStyle = css(color);
    g.shadowColor = css(color);
    g.shadowBlur = 14;
    g.beginPath();
    g.moveTo(w * 0.5, h * 0.18);
    g.lineTo(w * 0.86, h * 0.56);
    g.lineTo(w * 0.7, h * 0.56);
    g.lineTo(w * 0.5, h * 0.36);
    g.lineTo(w * 0.3, h * 0.56);
    g.lineTo(w * 0.14, h * 0.56);
    g.closePath();
    g.fill();
  });
}

// 글자 판 — 투명 바탕(또는 bg)에 글자. 바닥 도색·간판·전광판에 쓴다.
export function textTexture({ key, text, w = 1024, h = 256, color = 0xffffff, alpha = 1, bg = null,
  font = '900 180px "Arial Black", "Helvetica Neue", Arial, sans-serif', glow = null, stroke = null, sub = null }) {
  return canvasTexture(`text:${key}`, w, h, (g) => {
    if (bg != null) {
      g.fillStyle = css(bg);
      g.fillRect(0, 0, w, h);
    }
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.font = font;
    if (glow != null) {
      g.shadowColor = css(glow);
      g.shadowBlur = 28;
    }
    if (stroke != null) {
      g.lineWidth = 10;
      g.strokeStyle = css(stroke);
      g.strokeText(text, w / 2, sub ? h * 0.42 : h / 2);
    }
    g.fillStyle = css(color, alpha);
    g.fillText(text, w / 2, sub ? h * 0.42 : h / 2);
    if (sub) {
      g.shadowBlur = 0;
      g.font = '700 54px "Arial", sans-serif';
      g.fillStyle = css(color, alpha * 0.8);
      g.fillText(sub, w / 2, h * 0.8);
    }
  });
}

// ── 로비 전용(사용자 요청 — "로비도 훨씬 세련되게") ─────────────────────────────────────
// 흰색으로 그리고 재질 color로 물들인다 — 같은 텍스처 하나로 여러 색을 쓴다.

// 가운데가 밝고 바깥으로 사라지는 원 — 바닥의 빛 웅덩이, 천장 등의 번짐.
export function radialGlowTexture({ key = "radial", stops = [[0, 1], [0.35, 0.45], [1, 0]] } = {}) {
  return canvasTexture(`radial:${key}`, 256, 256, (g, w, h) => {
    const grad = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    for (const [at, a] of stops) grad.addColorStop(at, `rgba(255,255,255,${a})`);
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
  });
}

// 아래가 밝고 위로 갈수록 사라지는 빛기둥 — 원통 옆면에 감는다(v가 높이). 가는 가로 주사선을
// 겹쳐 홀로그램처럼 보이게 한다.
export function beamTexture({ key = "beam" } = {}) {
  return canvasTexture(`beam:${key}`, 64, 256, (g, w, h) => {
    const grad = g.createLinearGradient(0, h, 0, 0);
    grad.addColorStop(0, "rgba(255,255,255,0.95)");
    grad.addColorStop(0.25, "rgba(255,255,255,0.45)");
    grad.addColorStop(0.7, "rgba(255,255,255,0.12)");
    grad.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = "destination-out";
    for (let y = 0; y < h; y += 4) {
      g.fillStyle = "rgba(0,0,0,0.35)";
      g.fillRect(0, y, w, 1);
    }
  });
}

// 벽에 거는 큰 간판 — 제목(굵은 로고체) + 아래 작은 부제 + 가는 밑줄. 로고 글꼴(Rajdhani, 웹폰트)이
// 아직 안 받아졌으면 일단 대체 글꼴로 그리고, 받아지는 대로 한 번 다시 그린다.
export function signTexture({ key, title, sub = "", color = 0xffffff, glowColor = color, w = 2048, h = 512 }) {
  const cacheKey = `sign:${key}`;
  const cached = textureCache.get(cacheKey);
  if (cached) return cached;
  const draw = (g) => {
    g.clearRect(0, 0, w, h);
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.font = `700 ${Math.round(h * 0.56)}px "Rajdhani", "Arial Black", sans-serif`;
    g.shadowColor = css(glowColor, 0.95);
    g.shadowBlur = h * 0.08;
    g.fillStyle = css(color);
    const titleY = sub ? h * 0.42 : h * 0.5;
    if ("letterSpacing" in g) g.letterSpacing = `${Math.round(h * 0.03)}px`;
    g.fillText(title, w / 2, titleY);
    g.fillText(title, w / 2, titleY); // 두 번 — 번짐을 더 짙게
    if (sub) {
      if ("letterSpacing" in g) g.letterSpacing = `${Math.round(h * 0.022)}px`;
      g.shadowBlur = h * 0.03;
      g.font = `700 ${Math.round(h * 0.13)}px "Rajdhani", "Arial", sans-serif`;
      g.fillStyle = css(color, 0.82);
      g.fillText(sub, w / 2, h * 0.84);
      g.shadowBlur = h * 0.05;
      g.fillStyle = css(glowColor, 0.9);
      g.fillRect(w * 0.3, h * 0.72, w * 0.4, Math.max(2, h * 0.008));
    }
  };
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const g = canvas.getContext("2d");
  draw(g);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  textureCache.set(cacheKey, tex);
  if (typeof document !== "undefined" && document.fonts?.load) {
    document.fonts.load('700 120px "Rajdhani"').then(() => {
      draw(g);
      tex.needsUpdate = true;
    }).catch(() => {});
  }
  return tex;
}

// ── 유니버스 맵 전용(사용자 요청 — "맵도 1개 더 만들어줘. 이름은 유니버스") ───────────────────

// 가스 행성 — 가로 띠 여러 겹 + 띠 사이 소용돌이 얼룩. colors는 위에서 아래로 번갈아 쓴다.
export function planetTexture({ key, colors }) {
  return canvasTexture(`planet:${key}`, 1024, 512, (g, w, h, r) => {
    let y = 0;
    let i = 0;
    while (y < h) {
      const band = 10 + r() * 46;
      const grad = g.createLinearGradient(0, y, 0, y + band);
      const c0 = colors[i % colors.length];
      const c1 = colors[(i + 1) % colors.length];
      grad.addColorStop(0, css(c0));
      grad.addColorStop(1, css(c1));
      g.fillStyle = grad;
      g.fillRect(0, y, w, band + 1);
      y += band;
      i++;
    }
    // 띠를 따라 흐르는 결 — 얇은 가로 줄을 흔들며 겹친다.
    for (let k = 0; k < 220; k++) {
      const yy = r() * h;
      g.strokeStyle = r() < 0.5 ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.07)";
      g.lineWidth = 1 + r() * 3;
      g.beginPath();
      for (let x = 0; x <= w; x += 32) g.lineTo(x, yy + Math.sin(x * 0.01 + k) * (2 + r() * 4));
      g.stroke();
    }
    // 큰 소용돌이 하나(대적점 같은)
    const sx = w * 0.62;
    const sy = h * 0.6;
    const spot = g.createRadialGradient(sx, sy, 0, sx, sy, 46);
    spot.addColorStop(0, "rgba(255,190,150,0.55)");
    spot.addColorStop(1, "rgba(255,190,150,0)");
    g.fillStyle = spot;
    g.beginPath();
    g.ellipse(sx, sy, 70, 30, 0, 0, Math.PI * 2);
    g.fill();
  });
}

// 행성 고리 — 가운데가 비고 바깥으로 갈수록 여러 겹의 띠(밝고 어두운 틈). RingGeometry의 uv는
// 가로가 반지름 방향이라(아래 universe 맵에서 uv를 다시 깐다) 1D 띠로 그린다.
export function ringBandTexture({ key, color }) {
  return canvasTexture(`ringband:${key}`, 512, 8, (g, w, h, r) => {
    const [cr, cg, cb] = rgbOf(color);
    for (let x = 0; x < w; x++) {
      const t = x / w;
      let a = 0.15 + 0.55 * Math.abs(Math.sin(t * 34 + r() * 0.4)) * (0.6 + 0.4 * r());
      if (t > 0.42 && t < 0.47) a *= 0.12; // 큰 틈
      a *= Math.min(1, t * 6) * Math.min(1, (1 - t) * 5);
      g.fillStyle = `rgba(${cr},${cg},${cb},${a.toFixed(3)})`;
      g.fillRect(x, 0, 1, h);
    }
  });
}

// 달 — 회색 표면에 크고 작은 구덩이.
export function moonTexture({ key = "moon" } = {}) {
  return canvasTexture(`moon:${key}`, 512, 256, (g, w, h, r) => {
    g.fillStyle = "#8d8f98";
    g.fillRect(0, 0, w, h);
    speckle(g, w, h, r, 9000, 0x55575f, 0xb8bac2, 0.5);
    for (let i = 0; i < 70; i++) {
      const x = r() * w;
      const y = r() * h;
      const rad = 3 + r() * r() * 26;
      const grad = g.createRadialGradient(x - rad * 0.2, y - rad * 0.2, rad * 0.2, x, y, rad);
      grad.addColorStop(0, "rgba(60,62,70,0.55)");
      grad.addColorStop(0.8, "rgba(70,72,80,0.35)");
      grad.addColorStop(1, "rgba(220,222,230,0.25)");
      g.fillStyle = grad;
      g.beginPath();
      g.arc(x, y, rad, 0, Math.PI * 2);
      g.fill();
    }
  });
}

// 나선 은하 — 밝은 중심 + 팔 두 개를 따라 뿌린 별빛. 흰색으로 그리고 재질 색으로 물들인다.
export function galaxyTexture({ key = "galaxy" } = {}) {
  return canvasTexture(`galaxy:${key}`, 512, 512, (g, w, h, r) => {
    const cx = w / 2;
    const cy = h / 2;
    const core = g.createRadialGradient(cx, cy, 0, cx, cy, w * 0.22);
    core.addColorStop(0, "rgba(255,255,255,0.95)");
    core.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = core;
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 5200; i++) {
      const arm = i % 2;
      const t = Math.pow(r(), 0.7);
      const angle = t * 7.2 + arm * Math.PI + (r() - 0.5) * 0.55;
      const rad = t * w * 0.46;
      const x = cx + Math.cos(angle) * rad + (r() - 0.5) * 10;
      const y = cy + Math.sin(angle) * rad * 0.92 + (r() - 0.5) * 10;
      g.fillStyle = `rgba(255,255,255,${(0.15 + r() * 0.5) * (1 - t * 0.7)})`;
      const s = r() < 0.04 ? 2.2 : 1.1;
      g.fillRect(x, y, s, s);
    }
  });
}

// 관중석 — 좌석 줄. 줄마다 의자 등받이가 늘어서고, 색은 seats 중에서 섞인다.
export function seatTexture({ key, seats, base }) {
  return canvasTexture(`seats:${key}`, 512, 128, (g, w, h, r) => {
    g.fillStyle = css(base);
    g.fillRect(0, 0, w, h);
    const n = 16;
    const sw = w / n;
    for (let i = 0; i < n; i++) {
      const c = seats[Math.floor(r() * seats.length)];
      g.fillStyle = css(tone(c, -0.25));
      g.fillRect(i * sw + 3, h * 0.25, sw - 6, h * 0.55);
      g.fillStyle = css(c);
      g.fillRect(i * sw + 3, h * 0.25, sw - 6, h * 0.22);
    }
    g.fillStyle = css(tone(base, -0.3));
    g.fillRect(0, h - 10, w, 10);
  });
}

// ── 지오메트리 ──────────────────────────────────────────────────────────────────────
// 축 정렬 상자 하나를 월드 좌표로 구운 지오메트리. UV도 월드 좌표에서 뽑아(worldUV) 붙어 있는
// 상자들의 무늬가 이음매 없이 이어지고, 길쭉한 상자라도 무늬가 늘어나지 않는다.
export function blockGeometry(w, h, d, x, y, z, uvScale = null) {
  const geo = new THREE.BoxGeometry(w, h, d);
  geo.translate(x, y, z);
  if (uvScale) worldUV(geo, uvScale);
  return geo;
}

// 면의 방향에 따라 월드 좌표 두 축을 UV로 쓴다 — 윗면은 (x, z), 옆면은 (z 또는 x, y).
// scale은 텍스처 한 장이 덮는 월드 길이다.
export function worldUV(geo, scale) {
  const pos = geo.attributes.position;
  const nor = geo.attributes.normal;
  const uv = geo.attributes.uv;
  const [su, sv] = Array.isArray(scale) ? scale : [scale, scale];
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const nx = Math.abs(nor.getX(i));
    const ny = Math.abs(nor.getY(i));
    const nz = Math.abs(nor.getZ(i));
    let u;
    let v;
    if (ny >= nx && ny >= nz) { u = x; v = z; }
    else if (nx >= nz) { u = z; v = y; }
    else { u = x; v = y; }
    uv.setXY(i, u / su, v / sv);
  }
  uv.needsUpdate = true;
  return geo;
}

// 바닥에 눕힌 판(데칼). y는 바닥에서 띄우는 높이 — 겹치는 데칼끼리 깜빡이지 않게 조금씩 다르게.
export function floorPlane(w, d, x, z, y = 0.03, rotY = 0) {
  const geo = new THREE.PlaneGeometry(w, d);
  geo.rotateX(-Math.PI / 2);
  if (rotY) geo.rotateY(rotY);
  geo.translate(x, y, z);
  return geo;
}

// 벽에 붙인 판 — facing은 판이 바라보는 방향("+x"/"-x"/"+z"/"-z").
export function wallPlane(w, h, x, y, z, facing) {
  const geo = new THREE.PlaneGeometry(w, h);
  const rot = { "+z": 0, "-z": Math.PI, "+x": Math.PI / 2, "-x": -Math.PI / 2 }[facing] ?? 0;
  geo.rotateY(rot);
  geo.translate(x, y, z);
  return geo;
}

// 재질별로 지오메트리를 모았다가 한 메시로 합친다. 전부 인덱스가 있는 기본 도형(상자·판·원기둥)만
// 넣는다 — mergeGeometries는 인덱스 유무와 속성 구성이 같아야 합칠 수 있다.
export class Batch {
  constructor() {
    this.byMaterial = new Map();
  }

  add(material, geometry) {
    let list = this.byMaterial.get(material);
    if (!list) {
      list = [];
      this.byMaterial.set(material, list);
    }
    list.push(geometry);
    return this;
  }

  box(material, w, h, d, x, y, z, uvScale = null) {
    return this.add(material, blockGeometry(w, h, d, x, y, z, uvScale));
  }

  cylinder(material, rTop, rBottom, height, x, y, z, seg = 12) {
    const geo = new THREE.CylinderGeometry(rTop, rBottom, height, seg);
    geo.translate(x, y, z);
    return this.add(material, geo);
  }

  flush(group, { castShadow = true, receiveShadow = true } = {}) {
    const meshes = [];
    for (const [material, geos] of this.byMaterial) {
      const merged = mergeGeometries(geos, false);
      for (const g of geos) g.dispose();
      if (!merged) continue;
      const mesh = new THREE.Mesh(merged, material);
      mesh.castShadow = castShadow;
      mesh.receiveShadow = receiveShadow;
      mesh.matrixAutoUpdate = false;
      mesh.updateMatrix();
      group.add(mesh);
      meshes.push(mesh);
    }
    this.byMaterial.clear();
    return meshes;
  }
}

// 상자(엄폐물·발판) 하나를 두르는 장식 — 세로 모서리 보호대 넷, 윗면 덮개(살짝 넘치게), 밑동 띠,
// 원하면 가운데 띠 하나. 전부 표면 바깥으로 o만큼만 나온다. 덮개는 윗면보다 0.02 높을 뿐이라
// 올라선 사람의 발이 파묻혀 보이지 않는다.
export function trimBlock(batch, mats, { x, y, z, w, h, d }, opts = {}) {
  const { edge = 0.5, o = 0.07, cap = 0.32, kick = 0.85, bandAt = null, band = 0.4 } = opts;
  const bottom = y - h / 2;
  const top = y + h / 2;
  if (mats.edge) {
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        batch.box(mats.edge, edge, h - 0.02, edge,
          x + sx * (w / 2 + o - edge / 2), y, z + sz * (d / 2 + o - edge / 2));
      }
    }
  }
  if (mats.cap) batch.box(mats.cap, w + o * 2 + 0.06, cap, d + o * 2 + 0.06, x, top - cap / 2 + 0.02, z);
  if (mats.kick) batch.box(mats.kick, w + o * 2, kick, d + o * 2, x, bottom + kick / 2, z);
  if (mats.band && bandAt != null) batch.box(mats.band, w + o * 2, band, d + o * 2, x, bottom + bandAt, z);
}

// ── 하늘 ───────────────────────────────────────────────────────────────────────────
// 카메라를 따라다니는 큰 구 안쪽에 그라디언트(천정 · 지평선 · 바닥)와 해(원판 + 번짐), 별을
// 그린다. 안개를 받지 않는다(fog: false) — 하늘이 안개 색 한 가지로 덮이면 의미가 없다.
const SKY_VERTEX = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = position;
    vec4 p = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * p;
  }
`;
const SKY_FRAGMENT = /* glsl */ `
  uniform vec3 uTop;
  uniform vec3 uHorizon;
  uniform vec3 uBottom;
  uniform vec3 uSunDir;
  uniform vec3 uSunColor;
  uniform float uSunSize;
  uniform float uStars;
  varying vec3 vDir;
  float hash(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
  void main() {
    vec3 d = normalize(vDir);
    float h = d.y;
    vec3 c = h > 0.0
      ? mix(uHorizon, uTop, pow(smoothstep(0.0, 1.0, h), 0.55))
      : mix(uHorizon, uBottom, smoothstep(0.0, 0.2, -h));
    float s = max(dot(d, normalize(uSunDir)), 0.0);
    c += uSunColor * (smoothstep(1.0 - uSunSize, 1.0 - uSunSize * 0.6, s) * 1.6 + pow(s, 14.0) * 0.45 + pow(s, 3.0) * 0.12);
    if (uStars > 0.0 && h > 0.04) {
      vec3 cell = floor(d * 420.0);
      float r = hash(cell);
      float twinkle = 0.6 + 0.4 * hash(cell + 7.0);
      c += vec3(step(0.9982, r)) * uStars * twinkle * smoothstep(0.04, 0.3, h);
    }
    gl_FragColor = vec4(c, 1.0);
    #include <colorspace_fragment>
  }
`;

export function skyDome(group, { top, horizon, bottom, sunDir = [0.4, 0.6, 0.3], sunColor = 0xffffff, sunSize = 0.004, stars = 0 }) {
  const geo = new THREE.SphereGeometry(700, 48, 24);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uTop: { value: new THREE.Color(top) },
      uHorizon: { value: new THREE.Color(horizon) },
      uBottom: { value: new THREE.Color(bottom) },
      uSunDir: { value: new THREE.Vector3(...sunDir) },
      uSunColor: { value: new THREE.Color(sunColor) },
      uSunSize: { value: sunSize },
      uStars: { value: stars },
    },
    vertexShader: SKY_VERTEX,
    fragmentShader: SKY_FRAGMENT,
  });
  const sky = new THREE.Mesh(geo, mat);
  sky.renderOrder = -100;
  sky.frustumCulled = false;
  // 카메라를 따라다닌다 — 맵 끝에 서도 지평선이 기울지 않는다. 그리기 직전에 위치를 옮기므로
  // 행렬도 그 자리에서 다시 계산한다.
  sky.onBeforeRender = (_r, _s, camera) => {
    sky.position.copy(camera.position);
    sky.updateMatrixWorld();
  };
  group.add(sky);
  return sky;
}

// ── 공통 재질 ───────────────────────────────────────────────────────────────────────
export function standard(color, opts = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0.05, ...opts });
}

export function glow(color, intensity = 1.6, opts = {}) {
  return new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: intensity, roughness: 0.6, ...opts });
}

// 바닥 데칼 재질 — 바닥과 같은 높이 근처에 겹쳐 그리므로 깊이 오프셋을 준다.
export function decal(opts = {}) {
  return new THREE.MeshStandardMaterial({
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    roughness: 0.9, ...opts,
  });
}
