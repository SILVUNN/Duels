// 3D 룰렛(사용자 요청 — "룰렛도 훨씬 더 고퀄하게") — 예전 휠은 CSS 원뿔 그라디언트를 겹친 평면 그림이었다.
// 이제 three.js로 실제 카지노 휠을 비스듬히 내려다본다: 금장 테두리를 두른 원목 캐비닛, 구슬이 도는 검은
// 홈, 래커 칠한 칸(칸 색·경계선·눈금은 캔버스에 그려 입힌다), 칸마다 솟은 금 칸막이, 크롬 터렛과 그 위의
// 보석, 테두리 전구, 금 바늘, 상아 구슬. 0. 설계/7. 경제 시스템.md "룰렛 화면" 참고.
//
// 이 모듈은 **그리기만** 한다 — 어느 칸에 멈출지, 몇 바퀴 돌지, 얼마나 걸릴지는 전부 ui.js의
// spinRouletteWheel이 정해 넘긴다(칸 각도는 config.js의 ROULETTE에서 rouletteSegments()가 계산한
// 그대로다). 각도 규칙도 예전 CSS 휠과 같다: 칸 각도는 맨 위(바늘)에서 시계 방향으로 0~360도이고,
// 휠을 R도 돌리면 a도 칸이 a+R 자리에 온다. 그래서 회전음의 틱 시각표(uiSound.js)도 그대로 맞는다.
import * as THREE from "three";

const DEG = Math.PI / 180;
// 칸 그림(캔버스)이 덮는 반지름 — 휠 바깥 끝(포켓 띠 3.0)보다 조금 넓다.
const TEX_R = 3.06;
// 휠의 단면(반지름, 높이) — 가운데가 높은 원뿔 → 칸막이가 선 포켓 띠 → 바깥 턱.
const ROTOR_PROFILE = [
  [3.07, 0.0], [3.06, 0.11], [3.02, 0.12], [3.0, 0.03], [2.62, 0.03], [2.6, 0.1],
  [2.56, 0.13], [1.2, 0.34], [1.12, 0.36],
];
const POCKET_IN = 2.62;
const POCKET_OUT = 3.0;
const LABEL_R = 1.92; // 넓은 칸의 라벨 자리(원뿔 가운데)
const NARROW_LABEL_R = 2.8; // 좁은 칸은 포켓 띠 위에 아이콘만
const TRACK_R = 3.36; // 구슬이 도는 홈
const BALL_R = 0.11;
const BULBS = 28;
// 바늘은 휠 **앞쪽**(보는 사람 쪽, 칸 각도 180°)에 선다 — 당첨 칸이 가장 가깝고 크게 보이고, 구슬이 떨어지는
// 포켓도 라벨에 가리지 않는다. ui.js가 넘기는 회전 각도(맨 위 기준)에 이만큼 더해 돌린다.
const FRONT = 180;

// 단면의 반지름 r에서 휠 윗면 높이 — 라벨·당첨 강조를 면에 붙여 띄우는 데 쓴다.
function rotorHeightAt(r) {
  for (let i = 0; i < ROTOR_PROFILE.length - 1; i++) {
    const [r0, y0] = ROTOR_PROFILE[i];
    const [r1, y1] = ROTOR_PROFILE[i + 1];
    if ((r <= r0 && r >= r1) || (r >= r0 && r <= r1)) {
      const k = r0 === r1 ? 0 : (r - r0) / (r1 - r0);
      return y0 + (y1 - y0) * k;
    }
  }
  return 0.1;
}

// 칸 각도 θ(맨 위에서 시계 방향, 위에서 내려다본 기준)의 자리. 화면 위쪽이 -z다.
function polar(theta, r, y = 0) {
  return new THREE.Vector3(Math.sin(theta) * r, y, -Math.cos(theta) * r);
}

// CSS cubic-bezier를 그대로 평가한다 — 스핀 감속이 회전음 틱(uiSound.js의 SPIN_EASE)과 같은 곡선이어야 한다.
function bezier(p1, p2, s) {
  const u = 1 - s;
  return 3 * u * u * s * p1 + 3 * u * s * s * p2 + s * s * s;
}
function easeAt([x1, y1, x2, y2], x) {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 32; i++) {
    const mid = (lo + hi) / 2;
    if (bezier(x1, x2, mid) < x) lo = mid;
    else hi = mid;
  }
  return bezier(y1, y2, (lo + hi) / 2);
}

function mixHex(a, b, k) {
  return `#${new THREE.Color(a).lerp(new THREE.Color(b), k).getHexString()}`;
}

// ── 캔버스 그림들 ─────────────────────────────────────────────────────────────

// 칸 그림 — 칸마다 밝은 면에서 어두운 면으로 쓸려 내려가는 색(예전 CSS 휠과 같은 세 단 색), 바깥으로 갈수록
// 깊어지는 그늘, 가는 햇살 결, 금 경계선, 원뿔 끝 눈금, 그리고 칸 색을 어둡게 누른 포켓 띠.
function drawFace(segs) {
  const S = 1024;
  const canvas = document.createElement("canvas");
  canvas.width = S;
  canvas.height = S;
  const c = canvas.getContext("2d");
  const cx = S / 2;
  const px = (r) => (r / TEX_R) * (S / 2);
  const ang = (deg) => (deg - 90) * DEG; // 캔버스 각도(0 = 오른쪽) ← 칸 각도(0 = 위)

  c.fillStyle = "#06080c";
  c.fillRect(0, 0, S, S);
  for (const seg of segs) {
    // 밝은 면을 기본색 쪽으로 조금 당겨 둔다 — 조명을 받은 래커 위에서는 밝은 면이 하얗게 바래 보인다.
    const [rawLight, base, dark] = seg.facet;
    const light = mixHex(rawLight, base, 0.55);
    const a0 = ang(seg.from);
    const a1 = ang(seg.to);
    // 원뿔 면(칸 색)
    const g = c.createConicGradient(a0, cx, cx);
    const span = Math.max(0.001, (seg.to - seg.from) / 360);
    g.addColorStop(0, light);
    g.addColorStop(span * 0.5, base);
    g.addColorStop(Math.min(1, span), dark);
    if (span < 1) g.addColorStop(Math.min(1, span + 0.0001), dark);
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(cx, cx);
    c.arc(cx, cx, px(POCKET_IN), a0, a1);
    c.closePath();
    c.fill();
    // 포켓 띠 — 칸 색을 어둡게 누른 홈
    c.fillStyle = mixHex(base, "#04060a", 0.3);
    c.beginPath();
    c.arc(cx, cx, px(POCKET_OUT + 0.06), a0, a1);
    c.arc(cx, cx, px(POCKET_IN), a1, a0, true);
    c.closePath();
    c.fill();
    const pg = c.createRadialGradient(cx, cx, px(POCKET_IN), cx, cx, px(POCKET_OUT));
    pg.addColorStop(0, "rgba(0,0,0,0.55)");
    pg.addColorStop(0.35, "rgba(0,0,0,0.05)");
    pg.addColorStop(1, "rgba(0,0,0,0.5)");
    c.fillStyle = pg;
    c.fill();
  }
  // 바깥으로 갈수록 깊어지는 그늘 + 가운데 쪽 밝은 결
  const shade = c.createRadialGradient(cx, cx, px(1.1), cx, cx, px(POCKET_IN));
  shade.addColorStop(0, "rgba(255,255,255,0.07)");
  shade.addColorStop(0.45, "rgba(255,255,255,0)");
  shade.addColorStop(1, "rgba(0,0,0,0.38)");
  c.fillStyle = shade;
  c.beginPath();
  c.arc(cx, cx, px(POCKET_IN), 0, Math.PI * 2);
  c.fill();
  // 햇살 결 — 아주 가는 선을 촘촘히(래커 아래 금속 결처럼 보인다)
  c.save();
  c.beginPath();
  c.arc(cx, cx, px(POCKET_IN), 0, Math.PI * 2);
  c.arc(cx, cx, px(1.15), 0, Math.PI * 2, true);
  c.clip();
  c.translate(cx, cx);
  for (let i = 0; i < 240; i++) {
    c.rotate((Math.PI * 2) / 240);
    c.strokeStyle = i % 2 ? "rgba(255,255,255,0.045)" : "rgba(0,0,0,0.06)";
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(px(1.15), 0);
    c.lineTo(px(POCKET_IN), 0);
    c.stroke();
  }
  c.restore();
  // 원뿔 바깥 끝의 눈금 띠
  c.save();
  c.translate(cx, cx);
  for (let i = 0; i < 120; i++) {
    const a = (i / 120) * Math.PI * 2;
    const long = i % 5 === 0;
    c.strokeStyle = long ? "rgba(255,236,180,0.75)" : "rgba(255,236,180,0.35)";
    c.lineWidth = long ? 2.4 : 1.4;
    c.beginPath();
    c.moveTo(Math.cos(a) * px(POCKET_IN - (long ? 0.16 : 0.1)), Math.sin(a) * px(POCKET_IN - (long ? 0.16 : 0.1)));
    c.lineTo(Math.cos(a) * px(POCKET_IN - 0.03), Math.sin(a) * px(POCKET_IN - 0.03));
    c.stroke();
  }
  c.restore();
  // 금 경계선(칸막이 자리) + 원뿔 바깥 금 테
  c.save();
  c.translate(cx, cx);
  c.lineCap = "round";
  for (const seg of segs) {
    const a = ang(seg.from);
    c.strokeStyle = "rgba(255,226,150,0.95)";
    c.lineWidth = 3.2;
    c.shadowColor = "rgba(0,0,0,0.6)";
    c.shadowBlur = 6;
    c.beginPath();
    c.moveTo(Math.cos(a) * px(1.18), Math.sin(a) * px(1.18));
    c.lineTo(Math.cos(a) * px(POCKET_IN), Math.sin(a) * px(POCKET_IN));
    c.stroke();
  }
  c.shadowBlur = 0;
  for (const [r, w, col] of [[POCKET_IN, 4, "#f3d27a"], [POCKET_IN - 0.19, 1.5, "rgba(243,210,122,0.55)"], [1.18, 5, "#e7c25c"]]) {
    c.strokeStyle = col;
    c.lineWidth = w;
    c.beginPath();
    c.arc(0, 0, px(r), 0, Math.PI * 2);
    c.stroke();
  }
  c.restore();
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.flipY = false;
  tex.anisotropy = 8;
  return tex;
}

// 라벨 아이콘 — 보석(면을 깎은 다이아몬드) · 선물 상자(스킨) · 권총(랜덤 무기) · 별 보석(등급).
function drawIcon(c, kind, x, y, s, color) {
  c.save();
  c.translate(x, y);
  c.lineJoin = "round";
  if (kind === "gem" || kind === "rarity") {
    const top = kind === "gem" ? ["#e0f7ff", "#7dd3fc", "#2563eb"] : [mixHex(color, "#ffffff", 0.6), color, mixHex(color, "#000000", 0.45)];
    const w = s * 0.5;
    const crownY = -s * 0.2;
    const girdle = -s * 0.02;
    c.beginPath();
    c.moveTo(-w * 0.55, crownY);
    c.lineTo(w * 0.55, crownY);
    c.lineTo(w, girdle);
    c.lineTo(0, s * 0.46);
    c.lineTo(-w, girdle);
    c.closePath();
    const g = c.createLinearGradient(0, crownY, 0, s * 0.46);
    g.addColorStop(0, top[0]);
    g.addColorStop(0.35, top[1]);
    g.addColorStop(1, top[2]);
    c.fillStyle = g;
    c.shadowColor = "rgba(0,0,0,0.55)";
    c.shadowBlur = s * 0.12;
    c.shadowOffsetY = s * 0.04;
    c.fill();
    c.shadowColor = "transparent";
    c.strokeStyle = "rgba(255,255,255,0.85)";
    c.lineWidth = s * 0.035;
    c.stroke();
    // 면 선
    c.strokeStyle = "rgba(255,255,255,0.55)";
    c.lineWidth = s * 0.022;
    c.beginPath();
    c.moveTo(-w, girdle);
    c.lineTo(w, girdle);
    c.moveTo(-w * 0.55, crownY);
    c.lineTo(-w * 0.2, girdle);
    c.lineTo(0, s * 0.46);
    c.lineTo(w * 0.2, girdle);
    c.lineTo(w * 0.55, crownY);
    c.moveTo(-w * 0.2, girdle);
    c.lineTo(0, crownY);
    c.lineTo(w * 0.2, girdle);
    c.stroke();
    if (kind === "rarity") {
      // 등급 칸은 위에 작은 별을 얹는다 — 보석 칸과 한눈에 갈린다.
      c.fillStyle = "#fff6d6";
      c.beginPath();
      for (let i = 0; i < 10; i++) {
        const r = i % 2 ? s * 0.07 : s * 0.17;
        const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
        c.lineTo(Math.cos(a) * r, -s * 0.36 + Math.sin(a) * r);
      }
      c.closePath();
      c.fill();
    }
  } else if (kind === "gift") {
    const w = s * 0.42;
    c.shadowColor = "rgba(0,0,0,0.55)";
    c.shadowBlur = s * 0.12;
    const body = c.createLinearGradient(0, -s * 0.1, 0, s * 0.42);
    body.addColorStop(0, "#ff86c1");
    body.addColorStop(1, "#b0216a");
    c.fillStyle = body;
    c.fillRect(-w * 0.9, -s * 0.06, w * 1.8, s * 0.48);
    c.fillStyle = "#ff9fcd";
    c.fillRect(-w, -s * 0.2, w * 2, s * 0.16);
    c.shadowColor = "transparent";
    c.fillStyle = "#ffd166";
    c.fillRect(-s * 0.06, -s * 0.2, s * 0.12, s * 0.62);
    c.beginPath();
    c.ellipse(-s * 0.13, -s * 0.28, s * 0.13, s * 0.08, -0.5, 0, Math.PI * 2);
    c.ellipse(s * 0.13, -s * 0.28, s * 0.13, s * 0.08, 0.5, 0, Math.PI * 2);
    c.fill();
  } else if (kind === "weapon") {
    c.shadowColor = "rgba(0,0,0,0.55)";
    c.shadowBlur = s * 0.12;
    const g = c.createLinearGradient(0, -s * 0.2, 0, s * 0.4);
    g.addColorStop(0, "#ffd9a6");
    g.addColorStop(1, "#d9620c");
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(-s * 0.46, -s * 0.2);
    c.lineTo(s * 0.46, -s * 0.2);
    c.lineTo(s * 0.46, -s * 0.02);
    c.lineTo(-s * 0.02, -s * 0.02);
    c.lineTo(-s * 0.06, s * 0.08);
    c.lineTo(-s * 0.16, s * 0.42);
    c.lineTo(-s * 0.36, s * 0.42);
    c.lineTo(-s * 0.26, s * 0.0);
    c.lineTo(-s * 0.46, -s * 0.02);
    c.closePath();
    c.fill();
    c.shadowColor = "transparent";
    c.strokeStyle = "rgba(255,255,255,0.8)";
    c.lineWidth = s * 0.03;
    c.stroke();
  }
  c.restore();
}

// 라벨 한 장 — 아이콘 위, 글자 아래. 휠이 어느 각도에 있든 늘 똑바로 서 있게 스프라이트로 띄운다.
function drawLabel(label, color, narrow) {
  const S = 256;
  const canvas = document.createElement("canvas");
  canvas.width = S;
  canvas.height = S;
  const c = canvas.getContext("2d");
  if (narrow || !label.text) {
    drawIcon(c, label.kind, S / 2, S / 2, S * 0.72, color);
  } else {
    drawIcon(c, label.kind, S / 2, S * 0.3, S * 0.46, color);
    const text = String(label.text);
    let size = text.length > 4 ? 64 : 92;
    c.font = `800 ${size}px "Rajdhani", "Pretendard", sans-serif`;
    while (c.measureText(text).width > S * 0.94 && size > 30) {
      size -= 4;
      c.font = `800 ${size}px "Rajdhani", "Pretendard", sans-serif`;
    }
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.lineJoin = "round";
    c.lineWidth = size * 0.11;
    c.strokeStyle = "rgba(6,8,12,0.85)";
    c.strokeText(text, S / 2, S * 0.72);
    const g = c.createLinearGradient(0, S * 0.6, 0, S * 0.84);
    g.addColorStop(0, "#ffffff");
    g.addColorStop(1, mixHex(color, "#ffffff", 0.55));
    c.fillStyle = g;
    c.shadowColor = color;
    c.shadowBlur = 14;
    c.fillText(text, S / 2, S * 0.72);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// 원목 결 — 캐비닛 겉면.
function drawWood() {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 64;
  const c = canvas.getContext("2d");
  c.fillStyle = "#4a2414";
  c.fillRect(0, 0, 512, 64);
  for (let i = 0; i < 70; i++) {
    const y = Math.random() * 64;
    c.strokeStyle = `rgba(${Math.random() < 0.5 ? "20,8,4" : "120,62,30"},${(0.15 + Math.random() * 0.3).toFixed(2)})`;
    c.lineWidth = 0.5 + Math.random() * 1.6;
    c.beginPath();
    c.moveTo(0, y);
    for (let x = 0; x <= 512; x += 32) c.lineTo(x, y + Math.sin(x * 0.02 + i) * 2.2);
    c.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 1);
  return tex;
}

// 둥근 빛 번짐 — 전구·바늘 보석·당첨 고리에 덧그린다(실제 광원 대신).
function drawGlow() {
  const S = 128;
  const canvas = document.createElement("canvas");
  canvas.width = S;
  canvas.height = S;
  const c = canvas.getContext("2d");
  const g = c.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.18, "rgba(255,255,255,0.75)");
  g.addColorStop(0.45, "rgba(255,255,255,0.18)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  c.fillStyle = g;
  c.fillRect(0, 0, S, S);
  return new THREE.CanvasTexture(canvas);
}

// 바닥에 고인 그림자 — 캐비닛이 공중에 떠 보이지 않게.
function drawShadow() {
  const S = 256;
  const canvas = document.createElement("canvas");
  canvas.width = S;
  canvas.height = S;
  const c = canvas.getContext("2d");
  const g = c.createRadialGradient(S / 2, S / 2, S * 0.2, S / 2, S / 2, S / 2);
  g.addColorStop(0, "rgba(0,0,0,0.85)");
  g.addColorStop(0.6, "rgba(0,0,0,0.4)");
  g.addColorStop(1, "rgba(0,0,0,0)");
  c.fillStyle = g;
  c.fillRect(0, 0, S, S);
  return new THREE.CanvasTexture(canvas);
}

// 단면을 돌려 깎은 몸체. 단면 점은 바깥 → 안쪽 아무 순서여도 되게 양면으로 그린다.
function lathe(points, segments = 128, phiStart = 0, phiLength = Math.PI * 2) {
  return new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), segments, phiStart, phiLength);
}

// 휠 윗면 그림이 위에서 내려다본 원판으로 정확히 맞게 UV를 다시 깐다(칸 각도 = 캔버스 각도).
function planarUv(geo) {
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    uv.setXY(i, 0.5 + pos.getX(i) / (2 * TEX_R), 0.5 + pos.getZ(i) / (2 * TEX_R));
  }
  uv.needsUpdate = true;
}

export function createRoulette3D(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;

  const scene = new THREE.Scene();
  // 비스듬히(약 64°) 내려다본다 — 휠이 보는 사람 쪽으로 서 있어 칸이 둥글게 읽히면서도, 캐비닛의 두께와
  // 터렛의 높이는 남는다. 처음엔 53°였는데 휠이 누워 보여 조금 세웠다(사용자 요청 — "좀만 세워줘").
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 80);
  camera.position.set(0, 15.3, 7.45);
  camera.lookAt(0, -0.25, 0.2);

  // 카지노 조명을 구운 반사 지도 — 위 큰 조명판, 좌우 따뜻한·차가운 판, 바닥 금빛 반사.
  const scrap = [];
  let envMap = null;
  try {
    const envScene = new THREE.Scene();
    const roomGeo = new THREE.BoxGeometry(16, 16, 16);
    const roomMat = new THREE.MeshBasicMaterial({ side: THREE.BackSide });
    roomMat.color.setRGB(0.035, 0.03, 0.03);
    envScene.add(new THREE.Mesh(roomGeo, roomMat));
    scrap.push(roomGeo, roomMat);
    const box = (w, h, d, p, rgb) => {
      const g = new THREE.BoxGeometry(w, h, d);
      const m = new THREE.MeshBasicMaterial();
      m.color.setRGB(...rgb);
      const mesh = new THREE.Mesh(g, m);
      mesh.position.set(...p);
      envScene.add(mesh);
      scrap.push(g, m);
    };
    box(6, 0.3, 4, [0, 6.5, 0], [6, 5.6, 5]);
    box(0.3, 4, 6, [-6.5, 1.5, 0], [3.2, 2.1, 1.0]);
    box(0.3, 4, 6, [6.5, 1.2, 1], [1.0, 1.5, 3.2]);
    box(8, 0.3, 8, [0, -6.5, 0], [0.9, 0.6, 0.25]);
    box(2, 2, 0.3, [0, 2, -6.5], [4, 4, 4]);
    const pmrem = new THREE.PMREMGenerator(renderer);
    envMap = pmrem.fromScene(envScene, 0.04).texture;
    pmrem.dispose();
  } catch (err) {
    console.warn("[roulette3d] 반사 지도를 만들지 못해 조명만으로 그립니다", err);
  } finally {
    for (const item of scrap) item.dispose?.();
  }
  if (envMap) scene.environment = envMap;

  scene.add(new THREE.AmbientLight(0xffffff, envMap ? 0.22 : 0.6));
  const key = new THREE.SpotLight(0xfff1d6, 40, 30, 0.55, 0.6, 1.6);
  key.position.set(0.6, 11, 3.2);
  key.target.position.set(0, 0, 0);
  scene.add(key, key.target);
  const warm = new THREE.PointLight(0xffb45e, 6, 14, 1.6);
  warm.position.set(-5, 2.5, 2);
  scene.add(warm);
  const cool = new THREE.PointLight(0x7fb6ff, 4, 14, 1.6);
  cool.position.set(5.2, 2, -1);
  scene.add(cool);

  const glowTex = drawGlow();
  const gold = new THREE.MeshStandardMaterial({ color: 0xe9c25e, metalness: 1, roughness: 0.22 });
  const goldDark = new THREE.MeshStandardMaterial({ color: 0xa7802e, metalness: 1, roughness: 0.32 });
  const chrome = new THREE.MeshStandardMaterial({ color: 0xdfe4ec, metalness: 1, roughness: 0.1 });

  // ── 고정된 몸체(캐비닛) ──
  const cabinet = new THREE.Group();
  scene.add(cabinet);
  const trackMat = new THREE.MeshStandardMaterial({ color: 0x10141b, metalness: 0.55, roughness: 0.2, side: THREE.DoubleSide });
  cabinet.add(new THREE.Mesh(lathe([[3.08, 0.0], [3.1, 0.07], [3.66, 0.36], [3.7, 0.38]]), trackMat));
  const woodMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff, map: drawWood(), roughness: 0.42, metalness: 0.05, clearcoat: 1, clearcoatRoughness: 0.12, side: THREE.DoubleSide,
  });
  cabinet.add(new THREE.Mesh(lathe([[3.7, 0.38], [3.78, 0.46], [4.02, 0.5], [4.16, 0.44], [4.24, 0.3], [4.26, -0.2], [4.36, -0.36], [4.4, -0.62]]), woodMat));
  const trimIn = new THREE.Mesh(new THREE.TorusGeometry(3.72, 0.045, 12, 160), gold);
  trimIn.rotation.x = Math.PI / 2;
  trimIn.position.y = 0.41;
  const trimOut = new THREE.Mesh(new THREE.TorusGeometry(4.2, 0.05, 12, 160), gold);
  trimOut.rotation.x = Math.PI / 2;
  trimOut.position.y = 0.4;
  const trimBase = new THREE.Mesh(new THREE.TorusGeometry(4.37, 0.04, 10, 160), goldDark);
  trimBase.rotation.x = Math.PI / 2;
  trimBase.position.y = -0.38;
  cabinet.add(trimIn, trimOut, trimBase);
  // 홈 안쪽 벽에 박힌 금 마름모 장식 8개(실제 휠의 "디플렉터") — 구슬이 지나가며 부딪히는 자리.
  for (let i = 0; i < 8; i++) {
    const theta = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const d = new THREE.Mesh(new THREE.OctahedronGeometry(0.09, 0), gold);
    d.scale.set(1, 0.6, 2.2);
    d.position.copy(polar(theta, 3.52, 0.33));
    d.rotation.y = -theta;
    cabinet.add(d);
  }
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(11, 11), new THREE.MeshBasicMaterial({ map: drawShadow(), transparent: true, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = -0.63;
  scene.add(shadow);

  // 테두리 전구 — 평소엔 번갈아 숨 쉬고, 도는 동안엔 불빛이 테두리를 따라 달리고, 멈추면 당첨 색으로 번쩍인다.
  const bulbs = [];
  const bulbGeo = new THREE.SphereGeometry(0.075, 16, 12);
  for (let i = 0; i < BULBS; i++) {
    const theta = ((i + 0.5) / BULBS) * Math.PI * 2; // 반 칸 밀어 바늘 자리(180도)를 비운다
    const mat = new THREE.MeshStandardMaterial({ color: 0xfff1c9, emissive: 0xffd27a, emissiveIntensity: 1, roughness: 0.3 });
    const bulb = new THREE.Mesh(bulbGeo, mat);
    bulb.position.copy(polar(theta, 3.96, 0.55));
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffcf73, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    glow.scale.setScalar(0.55);
    glow.position.copy(bulb.position);
    cabinet.add(bulb, glow);
    bulbs.push({ mat, glow, i });
  }

  // 바늘 — 맨 위(바늘 자리 = 칸 각도 0) 테두리에 금 받침과 화살촉, 꼭대기에 루비. 칸막이를 지날 때 옆으로 튄다.
  const pointer = new THREE.Group();
  pointer.position.copy(polar(FRONT * DEG, 3.86, 0.58));
  pointer.rotation.y = Math.PI; // 앞쪽 테두리에서 휠 가운데(-z)를 향한다
  const pBase = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.16, 0.34), goldDark);
  const pArrowShape = new THREE.Shape();
  pArrowShape.moveTo(-0.2, 0);
  pArrowShape.lineTo(0.2, 0);
  pArrowShape.lineTo(0.05, 0.62);
  pArrowShape.lineTo(0, 0.7);
  pArrowShape.lineTo(-0.05, 0.62);
  pArrowShape.closePath();
  const pArrow = new THREE.Mesh(new THREE.ExtrudeGeometry(pArrowShape, { depth: 0.07, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.025, bevelSegments: 2 }), gold);
  pArrow.rotation.x = Math.PI / 2 + 0.42; // 휠 쪽(+z)으로 누워, 살짝 아래로 칸을 가리킨다
  pArrow.position.set(0, 0.06, 0.02);
  const ruby = new THREE.Mesh(new THREE.SphereGeometry(0.1, 20, 14), new THREE.MeshPhysicalMaterial({ color: 0xff2b4a, roughness: 0.08, clearcoat: 1, emissive: 0x5a0010, emissiveIntensity: 0.6 }));
  ruby.position.set(0, 0.17, -0.02);
  const rubyGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xff3355, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.6 }));
  rubyGlow.scale.setScalar(0.6);
  rubyGlow.position.copy(ruby.position);
  pointer.add(pBase, pArrow, ruby, rubyGlow);
  scene.add(pointer);

  // ── 도는 몸체(로터) ──
  const rotor = new THREE.Group();
  scene.add(rotor);
  const faceGeo = lathe(ROTOR_PROFILE, 192);
  planarUv(faceGeo);
  // 래커 칠 — 반사를 낮게 잡아야 칸 색이 산다(높으면 위 조명판이 칸 위에 하얗게 번져 은색 칸이 흰 판이 된다).
  const faceMat = new THREE.MeshPhysicalMaterial({
    color: 0xdedede, roughness: 0.55, metalness: 0.0, clearcoat: 0.4, clearcoatRoughness: 0.25, envMapIntensity: 0.12, side: THREE.DoubleSide,
  });
  rotor.add(new THREE.Mesh(faceGeo, faceMat));
  // 가운데 터렛 — 크롬 돔 + 네 갈래 팔(끝에 구슬) + 꼭대기 받침. 그 위의 보석은 따로 천천히 돈다.
  const turret = new THREE.Mesh(lathe([[1.14, 0.3], [1.14, 0.37], [1.02, 0.44], [0.8, 0.53], [0.55, 0.62], [0.34, 0.72], [0.22, 0.8], [0.15, 0.88], [0.14, 1.0], [0.09, 1.06], [0.001, 1.08]], 96), gold);
  rotor.add(turret);
  const turretRing = new THREE.Mesh(new THREE.TorusGeometry(1.14, 0.05, 12, 120), gold);
  turretRing.rotation.x = Math.PI / 2;
  turretRing.position.y = 0.37;
  rotor.add(turretRing);
  for (let i = 0; i < 4; i++) {
    const theta = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.045, 0.78, 12), chrome);
    arm.rotation.z = Math.PI / 2;
    const holder = new THREE.Group();
    holder.rotation.y = -theta + Math.PI / 2;
    arm.position.set(0.42, 0.9, 0);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.075, 16, 12), gold);
    knob.position.set(0.82, 0.9, 0);
    holder.add(arm, knob);
    rotor.add(holder);
  }
  const gemGroup = new THREE.Group();
  gemGroup.position.y = 1.45;
  gemGroup.scale.setScalar(1.45);
  const gemMat = new THREE.MeshPhysicalMaterial({ color: 0x55c8ff, roughness: 0.04, metalness: 0.1, clearcoat: 1, emissive: 0x0b3f8a, emissiveIntensity: 0.5, flatShading: true });
  const gemTop = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.26, 0.12, 8), gemMat);
  gemTop.position.y = 0.06;
  const gemBottom = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.34, 8), gemMat);
  gemBottom.rotation.x = Math.PI;
  gemBottom.position.y = -0.17;
  const gemGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0x6cc8ff, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.55 }));
  gemGlow.scale.setScalar(1.1);
  gemGroup.add(gemTop, gemBottom, gemGlow);
  scene.add(gemGroup); // 로터와 따로 — 휠이 빨리 돌아도 보석은 제 속도로 천천히 돈다

  // 칸마다 바뀌는 것들(칸막이 · 라벨 · 칸 그림)은 setSegments가 다시 만든다.
  const segGroup = new THREE.Group();
  rotor.add(segGroup);
  let segs = [];

  // 당첨 강조 — 멈춘 칸 위에 덧칠하는 빛 판(칸 모양 그대로)과 터렛에서 퍼지는 금 고리.
  const winMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  let winMesh = null;
  const burstMat = new THREE.MeshBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  const burst = new THREE.Mesh(new THREE.TorusGeometry(1, 0.035, 8, 160), burstMat);
  burst.rotation.x = Math.PI / 2;
  burst.position.y = 0.5;
  scene.add(burst);
  // 당첨 포켓 위에 서는 빛 — 구슬이 떨어진 자리를 한 번 더 짚는다.
  const pocketGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffffff, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0, toneMapped: false }));
  pocketGlow.position.copy(polar(FRONT * DEG, (POCKET_IN + POCKET_OUT) / 2, 0.3));
  scene.add(pocketGlow);
  let winAt = -Infinity;
  let winColor = new THREE.Color(0xffd166);
  let winOn = false;

  // 구슬 — 상아빛 공. 도는 동안 홈을 반대로 돌다가, 멈추면 포켓으로 톡 떨어진다.
  const ball = new THREE.Mesh(new THREE.SphereGeometry(BALL_R, 32, 24), new THREE.MeshPhysicalMaterial({ color: 0xf6f2e8, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05 }));
  scene.add(ball);
  const ballShadow = new THREE.Mesh(new THREE.CircleGeometry(BALL_R * 1.3, 24), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.4, depthWrite: false }));
  ballShadow.rotation.x = -Math.PI / 2;
  scene.add(ballShadow);

  function disposeGroup(g) {
    for (const child of [...g.children]) {
      child.traverse((o) => {
        o.geometry?.dispose?.();
        if (o.material) {
          o.material.map?.dispose?.();
          o.material.dispose?.();
        }
      });
      g.remove(child);
    }
  }

  let labelSpecs = [];
  function buildLabels() {
    for (const child of [...segGroup.children]) {
      if (child.isSprite) {
        child.material.map?.dispose();
        child.material.dispose();
        segGroup.remove(child);
      }
    }
    segs.forEach((seg, i) => {
      const spec = labelSpecs[i];
      if (!spec || spec.hidden) return; // 얼티밋 0.1%처럼 머리카락만 한 칸 — 아이콘이 옆 칸 아이콘과 겹친다
      const narrow = spec.narrow;
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: drawLabel(spec, seg.facet[1], narrow), transparent: true, depthWrite: false, toneMapped: false }));
      const r = narrow ? NARROW_LABEL_R : LABEL_R;
      // 넓은 칸은 칸 폭(호 길이)에 맞춰 키우되 1.35에서 멈춘다 — 25(18°)처럼 좁은 칸의 라벨이 옆 칸을 덮지 않게.
      const size = narrow ? (seg.arc < 5 ? 0.42 : 0.52) : Math.min(1.35, Math.max(0.8, seg.arc * DEG * LABEL_R * 1.4));
      sprite.scale.setScalar(size);
      sprite.position.copy(polar(seg.mid * DEG, r, rotorHeightAt(r) + size * 0.42));
      segGroup.add(sprite);
    });
  }

  // segs: ui.js의 rouletteSegments() 그대로({from,to,mid,arc,facet}), labels: 칸마다 {kind, text, narrow}.
  function setSegments(nextSegs, labels) {
    segs = nextSegs;
    labelSpecs = labels;
    faceMat.map?.dispose();
    faceMat.map = drawFace(segs);
    faceMat.needsUpdate = true;
    disposeGroup(segGroup);
    // 칸막이 — 포켓 띠를 가르는 금 막대. 칸이 좁아도(1%) 늘 같은 굵기로 선다.
    for (const seg of segs) {
      const theta = seg.from * DEG;
      const fret = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.13, POCKET_OUT - POCKET_IN + 0.02), gold);
      fret.position.copy(polar(theta, (POCKET_IN + POCKET_OUT) / 2, 0.09));
      fret.rotation.y = -theta;
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 8), gold);
      cap.position.copy(polar(theta, POCKET_IN + 0.02, 0.14));
      segGroup.add(fret, cap);
    }
    buildLabels();
    clearWin();
  }

  // 웹 글꼴(Rajdhani)이 늦게 들어오면 라벨 숫자를 한 번 다시 그린다.
  document.fonts?.ready?.then(() => { if (segs.length) buildLabels(); });

  // ── 회전 상태 ──
  let rotationDeg = 0;
  let spinState = null; // { from, to, start, dur, ease, resolve }
  let ballState = { mode: "rest", angle: FRONT, r: (POCKET_IN + POCKET_OUT) / 2, y: 0.03 + BALL_R };
  let spinning = false;
  let flickAt = -Infinity;
  let flickDir = 1;

  function setRotation(deg) {
    rotationDeg = deg;
    spinState = null;
  }

  // 휠을 from → to(도)로 돌린다. 감속 곡선은 CSS 휠과 같은 cubic-bezier다. 끝나면 resolve.
  function spin({ from, to, durationMs, ease, ballTurns = 7 }) {
    clearWin();
    rotationDeg = from;
    const now = performance.now();
    return new Promise((resolve) => {
      spinState = { from, to, start: now, dur: Math.max(1, durationMs), ease, resolve };
      // 구슬은 홈으로 다시 올라가 반대 방향으로 돈다 — 마지막엔 바늘 아래(칸 각도 0)에 선다.
      ballState = {
        mode: "track", start: now, dur: Math.max(1, durationMs), ease,
        from: ballState.angle, to: FRONT - ballTurns * 360, liftFrom: { r: ballState.r, y: ballState.y },
      };
    });
  }

  function flick() {
    flickAt = performance.now();
    flickDir = -flickDir;
  }

  function setSpinning(on) {
    spinning = on;
  }

  // 멈춘 칸을 밝히고, 금 고리를 터렛에서 바깥으로 퍼뜨리고, 전구를 당첨 색으로 번쩍인다.
  function win(seg, color) {
    clearWin();
    winColor = new THREE.Color(color);
    const r0 = 1.2;
    const pts = ROTOR_PROFILE.filter(([r]) => r >= r0 - 0.01).map(([r, y]) => [r, y + 0.012]);
    // LatheGeometry의 각도(phi)는 x = r·sin φ, z = r·cos φ다 — 칸 각도 θ(z = -r·cos θ)와는 φ = π - θ로 이어진다.
    const geo = lathe(pts, Math.max(4, Math.ceil(seg.arc / 2)), Math.PI - seg.to * DEG, seg.arc * DEG);
    winMat.color.copy(winColor);
    winMesh = new THREE.Mesh(geo, winMat);
    rotor.add(winMesh);
    burstMat.color.copy(winColor).lerp(new THREE.Color(0xffffff), 0.3);
    pocketGlow.material.color.copy(winColor).lerp(new THREE.Color(0xffffff), 0.35);
    winAt = performance.now();
    winOn = true;
    // 구슬이 포켓으로 떨어진다.
    ballState = { mode: "drop", start: performance.now(), dur: 420, from: { r: ballState.r ?? TRACK_R, y: ballState.y ?? trackY(TRACK_R) }, angle: FRONT };
  }

  function clearWin() {
    winOn = false;
    winMat.opacity = 0;
    burstMat.opacity = 0;
    pocketGlow.material.opacity = 0;
    if (winMesh) {
      rotor.remove(winMesh);
      winMesh.geometry.dispose();
      winMesh = null;
    }
  }

  // 홈 높이 — 홈 단면([3.1,0.07]→[3.66,0.36])을 따라 구슬이 앉는 높이.
  function trackY(r) {
    return 0.07 + ((r - 3.1) / 0.56) * 0.29 + BALL_R * 0.9;
  }

  let rafId = null;
  function resize() {
    const w = canvas.clientWidth || 1;
    const h = canvas.clientHeight || 1;
    if (canvas.width !== Math.round(w * renderer.getPixelRatio()) || canvas.height !== Math.round(h * renderer.getPixelRatio())) {
      renderer.setSize(w, h, false);
    }
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }

  function frame() {
    const now = performance.now();
    const t = now / 1000;

    if (spinState) {
      const k = Math.min(1, (now - spinState.start) / spinState.dur);
      rotationDeg = spinState.from + (spinState.to - spinState.from) * easeAt(spinState.ease, k);
      if (k >= 1) {
        const done = spinState.resolve;
        rotationDeg = spinState.to;
        spinState = null;
        done();
      }
    }
    rotor.rotation.y = -(rotationDeg + FRONT) * DEG;

    // 구슬
    let ballAngle = 0;
    let ballR = TRACK_R;
    let ballY = trackY(TRACK_R);
    if (ballState.mode === "track") {
      const k = Math.min(1, (now - ballState.start) / ballState.dur);
      const e = easeAt(ballState.ease, k);
      ballAngle = ballState.from + (ballState.to - ballState.from) * e;
      // 처음 0.25초 동안 포켓에서 홈으로 올라온다. 끝 무렵엔 속도가 죽으며 안쪽으로 조금 흘러내린다.
      const lift = Math.min(1, (now - ballState.start) / 250);
      const settle = Math.max(0, (k - 0.8) / 0.2);
      const targetR = TRACK_R - settle * 0.08;
      ballR = ballState.liftFrom.r + (targetR - ballState.liftFrom.r) * lift;
      ballY = ballState.liftFrom.y + (trackY(targetR) - ballState.liftFrom.y) * lift;
      ballState.angle = ballAngle;
      ballState.r = ballR;
      ballState.y = ballY;
    } else if (ballState.mode === "drop") {
      const k = Math.min(1, (now - ballState.start) / ballState.dur);
      const pocketR = (POCKET_IN + POCKET_OUT) / 2;
      const pocketY = 0.03 + BALL_R;
      ballR = ballState.from.r + (pocketR - ballState.from.r) * k;
      // 한 번 튀었다가 앉는다.
      const hop = Math.sin(Math.min(1, k * 1.35) * Math.PI) * 0.16 * (1 - k * 0.6);
      ballY = ballState.from.y + (pocketY - ballState.from.y) * k + hop;
      ballAngle = FRONT;
      ballState.angle = FRONT;
      ballState.r = ballR;
      ballState.y = ballY;
      if (k >= 1) ballState = { mode: "rest", angle: FRONT, r: pocketR, y: pocketY };
    } else {
      // 쉬는 중 — 포켓에 앉아 있으면 휠과 함께 움직인다(휠이 멈춰 있으니 제자리다).
      ballAngle = ballState.angle;
      ballR = ballState.r;
      ballY = ballState.y;
    }
    ball.position.copy(polar(ballAngle * DEG, ballR, ballY));
    ball.rotation.x += spinning ? 0.4 : 0;
    ballShadow.position.set(ball.position.x * 0.97, ballY - BALL_R + 0.012, ball.position.z * 0.97);

    // 바늘 튕김 — 칸막이를 지날 때마다 옆으로 젖혔다가 돌아온다.
    const fk = (now - flickAt) / 1000;
    pointer.rotation.y = Math.PI + (fk < 0.12 ? Math.sin((fk / 0.12) * Math.PI) * 0.32 * flickDir : 0);

    // 전구
    for (const b of bulbs) {
      let level;
      let color = null;
      const sinceWin = (now - winAt) / 1000;
      if (winOn && sinceWin < 2.2) {
        level = Math.floor(sinceWin * 7) % 2 === (b.i % 2) ? 1.6 : 0.35;
        color = winColor;
      } else if (spinning) {
        const head = (t * 26) % BULBS;
        const d = (b.i - head + BULBS) % BULBS;
        level = d < 4 ? 1.7 - d * 0.35 : 0.25;
      } else {
        level = 0.55 + 0.45 * Math.sin(t * 2.4 + (b.i % 2) * Math.PI);
      }
      b.mat.emissiveIntensity = level;
      b.glow.material.opacity = Math.min(1, level * 0.6);
      if (color) {
        b.mat.emissive.copy(color);
        b.glow.material.color.copy(color);
      } else {
        b.mat.emissive.setHex(0xffd27a);
        b.glow.material.color.setHex(0xffcf73);
      }
    }

    // 당첨 강조
    if (winOn) {
      const s = (now - winAt) / 1000;
      const fade = Math.min(1, s * 5) * (s > 2 ? Math.max(0, (2.4 - s) / 0.4) : 1);
      winMat.opacity = (0.3 + 0.16 * Math.sin(s * 9)) * fade;
      pocketGlow.material.opacity = (0.75 + 0.25 * Math.sin(s * 7)) * fade;
      pocketGlow.scale.setScalar(1.3 + Math.sin(s * 7) * 0.15);
      const b = Math.min(1, s / 0.9);
      burst.scale.setScalar(1.1 + b * 3.1);
      burstMat.opacity = s < 0.9 ? (1 - b) * 0.9 : 0;
      if (s > 2.4) clearWin();
    }

    gemGroup.rotation.y = t * 0.8;
    gemGroup.position.y = 1.45 + Math.sin(t * 1.6) * 0.05;
    key.position.x = 0.6 + Math.sin(t * 0.35) * 1.4;
    rubyGlow.material.opacity = 0.45 + Math.sin(t * 3) * 0.15;

    resize();
    renderer.render(scene, camera);
    rafId = requestAnimationFrame(frame);
  }

  function start() {
    if (rafId !== null) return;
    frame();
  }

  function stop() {
    if (rafId !== null) cancelAnimationFrame(rafId);
    rafId = null;
    // 화면이 닫힌 채로 끝난 스핀도 결과를 기다리는 쪽이 멈추지 않게 마저 끝낸다.
    if (spinState) {
      const done = spinState.resolve;
      rotationDeg = spinState.to;
      spinState = null;
      done();
    }
  }

  return { setSegments, setRotation, spin, flick, setSpinning, win, clearWin, start, stop };
}
