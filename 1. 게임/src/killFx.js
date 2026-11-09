// 레전드 스킨의 처치 이펙트(사용자 요청 — "죽일떄 레전드 스킨들은 처치 이펙트 넣어줘 (다)").
// 막타를 친 무기에 레전드 스킨이 끼워져 있으면, 쓰러진 자리에 그 스킨의 상징이 떠올라 커졌다가 위로 사라지고, 빛기둥·바닥 고리·불티가 번진다.
// 무기 자체의 탄착·폭발과 섞이지 않게 "누가 무엇으로 잡았는지"를 알리는 표식으로 만들었다. 상징은 캔버스로 그린다.
// 판정과는 상관없는 보이는 것뿐이다 — 대전에서는 죽은 사람이 보고한 막타 주인의 스킨(위치 보고의 sk)으로 보는 사람마다 그린다.
//
// 얼티밋 스킨(사용자 요청 — "상대 죽였을떄 맵 전체에 화려하게 터지는 킬 이펙트")은 위의 표식에 더해 맵 전체가 무대가 된다:
// 하늘까지 솟는 빛기둥, 맵 끝까지 바닥을 쓸고 가는 무지갯빛 충격파, 하늘 전체에 번지는 오로라, 맵 곳곳에 날아가 터지는 불꽃.
// 맵 어디에 있든 보이도록 안개를 받지 않고(fog: false), 크기는 그 맵의 넓이(getBounds)에 맞춘다.

import * as THREE from "three";

// 스킨 → 테마. 같은 계열(천사·악마·크리스탈)은 상징을 함께 쓴다.
export const KILL_THEME_BY_SKIN = {
  angelBow: "angel", angelRpg: "angel", angelPistol: "angel",
  demonBow: "demon", demonSpray: "demon", demonPaintball: "demon",
  voidLauncher: "void",
  crystalMinigun: "crystal", crystalBombLauncher: "crystal", crystalScythe: "crystal",
  reaperScythe: "reaper",
  dragonSniper: "dragon",
  pixelBombLauncher: "arcade",
  ultimateKnife: "ultimate",
};

const THEMES = {
  angel: { ring: 0xffd86b, pillar: 0xfff4cc, sparks: [0xfff2c0, 0xffffff, 0xffd86b], grav: -6 },
  demon: { ring: 0xff3a1a, pillar: 0xff5a24, sparks: [0xffc04a, 0xff6a24, 0xe0301e], grav: -10 },
  void: { ring: 0x9b4dff, pillar: 0xb06bff, sparks: [0xc98bff, 0xe6ccff, 0x6a2bd8], grav: 4 },
  crystal: { ring: 0x62e6ff, pillar: 0xd8f6ff, sparks: [0xbff4ff, 0xffffff, 0xc98bff], grav: 14 },
  reaper: { ring: 0xb0101e, pillar: 0xff4050, sparks: [0xff2a3a, 0xffc9a0, 0x5a0a12], grav: -4 },
  dragon: { ring: 0xff7a1a, pillar: 0xffb35a, sparks: [0xffd36a, 0xff8a2a, 0xd8401a], grav: -8 },
  arcade: { ring: 0xff4fa3, pillar: 0xfff0a8, sparks: [0xffd23c, 0xff4fa3, 0x8fe6ff, 0x6a3df0], grav: 18 },
  ultimate: { ring: 0xe6d8ff, pillar: 0xffffff, sparks: [0x7af0ff, 0xb79bff, 0xff8fd1, 0xffe59a, 0xffffff], grav: 6 },
};

// ── 상징 그림 ──────────────────────────────────────────────────────
const S = 256;
function canvas2d() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = S;
  return { canvas, c: canvas.getContext("2d") };
}
function glowBehind(c, color, r = 110) {
  const g = c.createRadialGradient(128, 128, 4, 128, 128, r);
  g.addColorStop(0, color);
  g.addColorStop(1, "rgba(0,0,0,0)");
  c.fillStyle = g;
  c.fillRect(0, 0, S, S);
}
const DRAW = {
  // 금빛 후광과 펼친 두 날개.
  angel(c) {
    glowBehind(c, "rgba(255,240,190,0.75)");
    c.lineCap = "round";
    for (const side of [-1, 1]) {
      for (let k = 0; k < 7; k++) {
        const a = 0.15 + k * 0.2;
        const len = 92 - k * 7;
        c.save();
        c.translate(128 + side * 14, 142);
        c.rotate(side * (Math.PI / 2 - a));
        c.fillStyle = k % 2 ? "rgba(255,250,236,0.98)" : "rgba(255,236,190,0.98)";
        c.beginPath();
        c.ellipse(0, -len / 2, 11, len / 2, 0, 0, Math.PI * 2);
        c.fill();
        c.strokeStyle = "rgba(214,168,70,0.9)";
        c.lineWidth = 2;
        c.beginPath();
        c.moveTo(0, -4);
        c.lineTo(0, -len + 6);
        c.stroke();
        c.restore();
      }
    }
    c.strokeStyle = "#ffd86b";
    c.shadowColor = "#fff3c0";
    c.shadowBlur = 18;
    c.lineWidth = 9;
    c.beginPath();
    c.ellipse(128, 58, 44, 14, 0, 0, Math.PI * 2);
    c.stroke();
    c.fillStyle = "#fff8e6";
    c.beginPath();
    c.arc(128, 132, 16, 0, Math.PI * 2);
    c.fill();
  },
  // 뿔 달린 해골과 그 뒤의 불.
  demon(c) {
    glowBehind(c, "rgba(255,80,20,0.85)");
    c.fillStyle = "#1c1214";
    c.shadowColor = "#ff5a24";
    c.shadowBlur = 16;
    for (const side of [-1, 1]) { // 뿔
      c.beginPath();
      c.moveTo(128 + side * 34, 92);
      c.quadraticCurveTo(128 + side * 96, 70, 128 + side * 78, 18);
      c.quadraticCurveTo(128 + side * 70, 64, 128 + side * 22, 78);
      c.closePath();
      c.fill();
    }
    c.fillStyle = "#e9dcc0";
    c.beginPath();
    c.ellipse(128, 118, 50, 52, 0, 0, Math.PI * 2);
    c.fill();
    c.fillRect(100, 150, 56, 40);
    c.shadowBlur = 0;
    c.fillStyle = "#1c1214";
    for (const side of [-1, 1]) {
      c.beginPath();
      c.ellipse(128 + side * 21, 118, 15, 12, side * 0.4, 0, Math.PI * 2);
      c.fill();
    }
    c.beginPath();
    c.moveTo(128, 136);
    c.lineTo(120, 152);
    c.lineTo(136, 152);
    c.closePath();
    c.fill();
    for (let i = 0; i < 5; i++) c.fillRect(104 + i * 11, 168, 6, 20);
    c.fillStyle = "#ff3a1a";
    c.shadowColor = "#ff8a3a";
    c.shadowBlur = 14;
    for (const side of [-1, 1]) {
      c.beginPath();
      c.arc(128 + side * 21, 119, 5, 0, Math.PI * 2);
      c.fill();
    }
  },
  // 검은 구멍과 그 둘레를 감아 도는 보랏빛 소용돌이.
  void(c) {
    glowBehind(c, "rgba(176,107,255,0.8)");
    c.lineCap = "round";
    for (let k = 0; k < 4; k++) {
      c.strokeStyle = k % 2 ? "rgba(230,204,255,0.9)" : "rgba(155,77,255,0.95)";
      c.lineWidth = 7 - k;
      c.beginPath();
      for (let s = 0; s <= 60; s++) {
        const tt = s / 60;
        const a = k * (Math.PI / 2) + tt * Math.PI * 1.6;
        const r = 96 - tt * 54;
        const x = 128 + Math.cos(a) * r;
        const y = 128 + Math.sin(a) * r * 0.86;
        if (s === 0) c.moveTo(x, y);
        else c.lineTo(x, y);
      }
      c.stroke();
    }
    const hole = c.createRadialGradient(128, 128, 4, 128, 128, 46);
    hole.addColorStop(0, "rgba(3,1,6,1)");
    hole.addColorStop(0.7, "rgba(10,2,20,1)");
    hole.addColorStop(1, "rgba(155,77,255,0.9)");
    c.fillStyle = hole;
    c.beginPath();
    c.arc(128, 128, 46, 0, Math.PI * 2);
    c.fill();
  },
  // 깎인 결정 셋.
  crystal(c) {
    glowBehind(c, "rgba(150,230,255,0.75)");
    const shard = (x, y, w, h, rot, fill) => {
      c.save();
      c.translate(x, y);
      c.rotate(rot);
      c.fillStyle = fill;
      c.strokeStyle = "rgba(255,255,255,0.95)";
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(0, -h);
      c.lineTo(w, -h * 0.55);
      c.lineTo(w, h * 0.5);
      c.lineTo(0, h * 0.62);
      c.lineTo(-w, h * 0.5);
      c.lineTo(-w, -h * 0.55);
      c.closePath();
      c.fill();
      c.stroke();
      c.beginPath();
      c.moveTo(0, -h);
      c.lineTo(0, h * 0.62);
      c.moveTo(-w, -h * 0.55);
      c.lineTo(0, -h * 0.1);
      c.lineTo(w, -h * 0.55);
      c.stroke();
      c.restore();
    };
    shard(82, 150, 22, 62, -0.42, "rgba(201,139,255,0.9)");
    shard(174, 150, 22, 62, 0.42, "rgba(98,230,255,0.9)");
    shard(128, 132, 30, 92, 0, "rgba(191,244,255,0.95)");
  },
  // 두건 쓴 해골과 비스듬한 낫.
  reaper(c) {
    glowBehind(c, "rgba(255,40,60,0.7)");
    c.strokeStyle = "#d9dde4";
    c.lineWidth = 7;
    c.beginPath();
    c.moveTo(46, 226);
    c.lineTo(206, 34);
    c.stroke();
    c.fillStyle = "#e4e7ee";
    c.beginPath();
    c.moveTo(206, 34);
    c.quadraticCurveTo(150, 4, 70, 40);
    c.quadraticCurveTo(140, 30, 190, 60);
    c.closePath();
    c.fill();
    c.fillStyle = "#16080c";
    c.beginPath();
    c.moveTo(128, 46);
    c.quadraticCurveTo(70, 56, 66, 170);
    c.lineTo(190, 170);
    c.quadraticCurveTo(186, 56, 128, 46);
    c.fill();
    c.fillStyle = "#e9dcc0";
    c.beginPath();
    c.ellipse(128, 120, 32, 36, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = "#16080c";
    for (const side of [-1, 1]) {
      c.beginPath();
      c.ellipse(128 + side * 13, 116, 9, 8, 0, 0, Math.PI * 2);
      c.fill();
    }
    c.fillStyle = "#ff2a3a";
    c.shadowColor = "#ff2a3a";
    c.shadowBlur = 12;
    for (const side of [-1, 1]) {
      c.beginPath();
      c.arc(128 + side * 13, 117, 3.5, 0, Math.PI * 2);
      c.fill();
    }
  },
  // 불타는 홍채에 세로로 찢어진 눈동자 — 드래곤의 눈.
  dragon(c) {
    glowBehind(c, "rgba(255,140,40,0.8)");
    c.fillStyle = "#2a120a";
    c.beginPath();
    c.moveTo(20, 128);
    c.quadraticCurveTo(128, 30, 236, 128);
    c.quadraticCurveTo(128, 226, 20, 128);
    c.fill();
    const iris = c.createRadialGradient(128, 128, 6, 128, 128, 66);
    iris.addColorStop(0, "#fff2a0");
    iris.addColorStop(0.45, "#ffb02a");
    iris.addColorStop(1, "#c8360e");
    c.fillStyle = iris;
    c.beginPath();
    c.arc(128, 128, 64, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = "rgba(120,30,8,0.6)";
    c.lineWidth = 2;
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      c.beginPath();
      c.moveTo(128 + Math.cos(a) * 22, 128 + Math.sin(a) * 22);
      c.lineTo(128 + Math.cos(a) * 60, 128 + Math.sin(a) * 60);
      c.stroke();
    }
    c.fillStyle = "#0a0402";
    c.beginPath();
    c.ellipse(128, 128, 10, 54, 0, 0, Math.PI * 2);
    c.fill();
  },
  // 금화와 도트 "K.O." 글자.
  arcade(c) {
    glowBehind(c, "rgba(255,210,60,0.7)");
    c.fillStyle = "#b8861e";
    c.beginPath();
    c.arc(128, 116, 74, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = "#ffd23c";
    c.beginPath();
    c.arc(128, 116, 64, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = "#fff0a8";
    c.fillRect(92, 70, 14, 26);
    // 도트 글자 "KO" — 5×7 칸.
    const K = ["10001", "10010", "10100", "11000", "10100", "10010", "10001"];
    const O = ["01110", "10001", "10001", "10001", "10001", "10001", "01110"];
    const cell = 8;
    c.fillStyle = "#2a1a5e";
    [[K, 74], [O, 138]].forEach(([rows, x0]) => {
      rows.forEach((row, r) => [...row].forEach((on, col) => {
        if (on === "1") c.fillRect(x0 + col * cell, 88 + r * cell, cell - 1, cell - 1);
      }));
    });
    c.fillStyle = "#ffffff";
    for (const [x, y] of [[40, 40], [214, 60], [200, 196], [48, 190]]) {
      c.fillRect(x - 3, y - 12, 6, 24);
      c.fillRect(x - 12, y - 3, 24, 6);
    }
  },
};
// 얼티밋 — 여덟 갈래 별과 둘레의 가는 원, 아래를 받치는 초승달. 얼티밋 칼의 날밑(초승달)과 천구의 고리에서 왔다.
DRAW.ultimate = (c) => {
  glowBehind(c, "rgba(226,212,255,0.85)", 122);
  const prism = c.createLinearGradient(40, 40, 216, 216);
  ["#7af0ff", "#b79bff", "#ff8fd1", "#ffe59a", "#8affc8"].forEach((col, i, all) => prism.addColorStop(i / (all.length - 1), col));
  c.save();
  c.shadowColor = "#efe6ff";
  c.shadowBlur = 16;
  c.strokeStyle = prism;
  c.lineWidth = 4;
  c.beginPath();
  c.arc(128, 124, 96, 0, Math.PI * 2);
  c.stroke();
  c.lineWidth = 1.5;
  c.beginPath();
  c.arc(128, 124, 104, 0, Math.PI * 2);
  c.stroke();
  c.restore();
  // 초승달 — 큰 원에서 위로 비낀 원을 덜어 낸다.
  const moon = document.createElement("canvas");
  moon.width = moon.height = S;
  const m = moon.getContext("2d");
  m.fillStyle = "#f6f1ff";
  m.beginPath();
  m.arc(128, 146, 72, 0, Math.PI * 2);
  m.fill();
  m.globalCompositeOperation = "destination-out";
  m.beginPath();
  m.arc(128, 128, 68, 0, Math.PI * 2);
  m.fill();
  c.drawImage(moon, 0, 0);
  // 여덟 갈래 별 — 위아래·좌우는 길게, 대각선은 짧게.
  c.save();
  c.shadowColor = "#ffffff";
  c.shadowBlur = 22;
  const core = c.createRadialGradient(128, 118, 4, 128, 118, 90);
  core.addColorStop(0, "#ffffff");
  core.addColorStop(0.35, "#f1e8ff");
  core.addColorStop(1, "#b79bff");
  c.fillStyle = core;
  c.beginPath();
  for (let k = 0; k < 16; k++) {
    const a = (k * Math.PI) / 8 - Math.PI / 2;
    const r = k % 4 === 0 ? 88 : k % 2 === 0 ? 46 : 14;
    const x = 128 + Math.cos(a) * r;
    const y = 118 + Math.sin(a) * r;
    if (k === 0) c.moveTo(x, y);
    else c.lineTo(x, y);
  }
  c.closePath();
  c.fill();
  c.restore();
};
const ICONS = new Map();
function iconTexture(name) {
  if (!ICONS.has(name)) {
    const { canvas, c } = canvas2d();
    DRAW[name](c);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    ICONS.set(name, tex);
  }
  return ICONS.get(name);
}
let SOFT = null;
function softTexture() {
  if (SOFT) return SOFT;
  const { canvas, c } = canvas2d();
  const g = c.createRadialGradient(128, 128, 2, 128, 128, 126);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.35, "rgba(255,255,255,0.5)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  c.fillStyle = g;
  c.fillRect(0, 0, S, S);
  SOFT = new THREE.CanvasTexture(canvas);
  return SOFT;
}

const easeOutBack = (x) => 1 + 2.4 * (x - 1) ** 3 + 1.4 * (x - 1) ** 2;
const LIFE = 1.7;

// height는 캐릭터 키 — 크기를 모두 이 비율로 잡는다. getBounds는 지금 맵의 { halfWidth, halfLength }(얼티밋이 맵 전체로 퍼진다).
export function createKillFx(scene, explosionFx, height = 6.8, getBounds = () => null) {
  const active = [];
  const ringGeo = new THREE.RingGeometry(0.82, 1, 64);
  const UP = new THREE.Vector3(0, 1, 0);
  const additive = (map, color) => new THREE.SpriteMaterial({
    map, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });

  // 처치한 자리(발밑)에 이펙트를 띄운다. 레전드가 아니면 아무것도 하지 않고 null을 돌려준다.
  function play(skinId, feet) {
    const name = KILL_THEME_BY_SKIN[skinId];
    if (!name) return null;
    const theme = THEMES[name];
    const root = new THREE.Group();
    root.position.copy(feet);
    scene.add(root);

    const emblem = new THREE.Sprite(new THREE.SpriteMaterial({ map: iconTexture(name), transparent: true, depthWrite: false }));
    emblem.renderOrder = 5;
    root.add(emblem);
    const halo = new THREE.Sprite(additive(softTexture(), theme.pillar));
    root.add(halo);
    const pillar = new THREE.Sprite(additive(softTexture(), theme.pillar));
    root.add(pillar);
    const rings = [0, 1].map((i) => {
      const mesh = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({
        color: theme.ring, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      }));
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.y = 0.06 + i * 0.02;
      root.add(mesh);
      return mesh;
    });
    const chest = feet.clone().addScaledVector(UP, height * 0.55);
    explosionFx?.burstSparks(chest, UP, { count: 30, speed: height * 2.2, spread: 0.9, colors: theme.sparks, life: 0.95, size: height * 0.075, grav: theme.grav });
    active.push({ root, emblem, halo, pillar, rings, t: 0 });
    if (name === "ultimate") grand.push(createGrand(scene, feet, height, getBounds() ?? { halfWidth: 40, halfLength: 40 }));
    return name;
  }
  const grand = [];

  function update(dt) {
    for (let i = grand.length - 1; i >= 0; i--) {
      if (!grand[i].update(dt)) {
        grand[i].dispose();
        grand.splice(i, 1);
      }
    }
    for (let i = active.length - 1; i >= 0; i--) {
      const fx = active[i];
      fx.t += dt;
      const k = fx.t / LIFE;
      if (k >= 1) {
        dispose(fx);
        active.splice(i, 1);
        continue;
      }
      // 상징 — 가슴 높이에서 튀어나오듯 커졌다가 머리 위로 떠오르며 사라진다.
      const pop = easeOutBack(Math.min(1, fx.t / 0.32));
      const rise = Math.max(0, k - 0.25) / 0.75;
      const s = height * 0.6 * pop * (1 + rise * 0.15); // 교전 거리(20~60)에서도 알아보게 키보다 조금 작은 정도
      fx.emblem.scale.set(s, s, 1);
      fx.emblem.position.y = height * (1.05 + rise * rise * 0.55 + Math.sin(fx.t * 3) * 0.02);
      fx.emblem.material.opacity = k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3;
      fx.emblem.material.rotation = Math.sin(fx.t * 2.4) * 0.06;
      fx.halo.position.y = fx.emblem.position.y;
      fx.halo.scale.setScalar(s * 1.7);
      fx.halo.material.opacity = 0.5 * (1 - k);
      // 빛기둥 — 처음에 굵게 섰다가 가늘어지며 꺼진다.
      const beam = Math.max(0, 1 - fx.t / 0.9);
      fx.pillar.visible = beam > 0;
      fx.pillar.scale.set(height * 0.5 * (0.3 + beam * 0.7), height * 2.6, 1);
      fx.pillar.position.y = height * 1.1;
      fx.pillar.material.opacity = beam * 0.7;
      // 바닥 고리 둘 — 엇갈려 번진다.
      fx.rings.forEach((ring, j) => {
        const r = Math.max(0, Math.min(1, (fx.t - j * 0.14) / 0.75));
        ring.visible = r > 0 && r < 1;
        ring.scale.setScalar(height * (0.15 + (1 - (1 - r) ** 2) * (0.75 + j * 0.25)));
        ring.material.opacity = (1 - r) * 0.85;
      });
    }
  }

  function dispose(fx) {
    scene.remove(fx.root);
    fx.emblem.material.dispose();
    fx.halo.material.dispose();
    fx.pillar.material.dispose();
    for (const ring of fx.rings) ring.material.dispose();
  }
  function clear() {
    for (const fx of active) dispose(fx);
    active.length = 0;
    for (const g of grand) g.dispose();
    grand.length = 0;
  }
  return { play, update, clear };
}

// ── 얼티밋 — 맵 전체가 무대가 되는 처치 이펙트(약 3.8초) ─────────────────────────────────
// 시각표(weaponSound.js의 ultimateKillFlourish와 같다): 0~0.25초 빛이 한 점으로 빨려 들고 → 0.25초 빛기둥이 하늘까지 솟으며
// 충격파가 바닥을 따라 맵 끝까지 번지고(0.25~2초), 하늘에 오로라가 번진다 → 0.45초부터 처치한 자리에서 불꽃이 맵 곳곳으로
// 날아가 차례로 터지고, 별 가루가 천천히 떨어진다 → 2.8초부터 모두 사그라든다.
const GRAND_LIFE = 3.8;
const BOOM = 0.25;
const SHELLS = 12;
const MAX_PARTICLES = 2400;
const prismRgb = (h, out) => out.setRGB(
  0.56 + 0.44 * Math.cos(Math.PI * 2 * h),
  0.56 + 0.44 * Math.cos(Math.PI * 2 * (h + 0.33)),
  0.56 + 0.44 * Math.cos(Math.PI * 2 * (h + 0.67)),
);
// 불꽃용 — 같은 무지개를 더 진하게(밝은 하늘 위에서도 색이 바래지 않게).
const vividRgb = (h, out) => out.setRGB(
  0.5 + 0.5 * Math.cos(Math.PI * 2 * h),
  0.5 + 0.5 * Math.cos(Math.PI * 2 * (h + 0.33)),
  0.5 + 0.5 * Math.cos(Math.PI * 2 * (h + 0.67)),
);
const PRISM_GLSL = "vec3 prism(float h) { return 0.56 + 0.44 * cos(6.28318 * (h + vec3(0.0, 0.33, 0.67))); }";
const ramp = (x, a, b) => Math.min(1, Math.max(0, (x - a) / (b - a)));
const easeOut = (x) => 1 - (1 - x) ** 3;

// 빛기둥 — 가로는 가운데만 밝고, 세로는 바닥에서 하늘로 갈수록 옅어진다.
let BEAM = null;
function beamTexture() {
  if (BEAM) return BEAM;
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 256;
  const c = canvas.getContext("2d");
  const img = c.createImageData(64, 256);
  for (let y = 0; y < 256; y++) {
    const v = (y / 255) ** 1.4; // 위(0) → 아래(1)
    for (let x = 0; x < 64; x++) {
      const u = (x - 31.5) / 32;
      const a = Math.exp(-u * u * 9) * (0.15 + 0.85 * v) + Math.exp(-u * u * 90) * 0.5 * v;
      const i = (y * 64 + x) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = 255;
      img.data[i + 3] = Math.min(255, a * 255);
    }
  }
  c.putImageData(img, 0, 0);
  BEAM = new THREE.CanvasTexture(canvas);
  return BEAM;
}

function createGrand(scene, feet, height, bounds) {
  const root = new THREE.Group();
  root.position.copy(feet);
  root.renderOrder = 6;
  scene.add(root);
  const reach = Math.hypot(bounds.halfWidth, bounds.halfLength) + Math.hypot(feet.x, feet.z) + 10; // 맵 끝까지
  const disposables = [];
  const keep = (...xs) => { disposables.push(...xs); return xs[0]; };
  const sprite = (map, color) => {
    const mat = keep(new THREE.SpriteMaterial({ map, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    const sp = new THREE.Sprite(mat);
    root.add(sp);
    return sp;
  };

  // 하늘의 오로라 — 처치한 자리를 가운데 둔 큰 반구 안쪽에 그린다. 맵 어디서든 카메라 시야(1000) 안에 들어오는 크기다.
  const domeR = Math.min(560, Math.max(220, reach + 60));
  const domeU = { uAlpha: { value: 0 }, uTime: { value: 0 } };
  const dome = new THREE.Mesh(keep(new THREE.SphereGeometry(domeR, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2)), keep(new THREE.ShaderMaterial({
    uniforms: domeU, transparent: true, depthWrite: false, side: THREE.BackSide, blending: THREE.AdditiveBlending, fog: false,
    vertexShader: "varying vec3 vDir; void main() { vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform float uAlpha; uniform float uTime; varying vec3 vDir; ${PRISM_GLSL}
      void main() {
        float az = atan(vDir.z, vDir.x);
        float up = vDir.y;
        float curtain = smoothstep(0.04, 0.3, up) * smoothstep(0.98, 0.42, up);
        float folds = 0.5 + 0.5 * sin(az * 5.0 + uTime * 0.9 + sin(az * 2.0 - uTime * 0.6) * 1.6 + up * 7.0);
        float rays = 0.6 + 0.4 * sin(az * 23.0 + up * 3.0 - uTime * 0.4);
        float zenith = smoothstep(0.75, 1.0, up) * 0.5;
        vec3 col = prism(az / 6.28318 + up * 0.35 + uTime * 0.06);
        float a = (curtain * folds * rays + zenith) * uAlpha * 0.42; // 밝은 하늘에서 화면을 덮지 않게 — 다음 교전의 시야를 가리면 안 된다
        gl_FragColor = vec4(col, a);
      }`,
  })));
  root.add(dome);

  // 빛기둥과 그 밑의 섬광.
  const pillar = sprite(beamTexture(), 0xffffff);
  const core = sprite(softTexture(), 0xffffff);
  core.position.y = height * 0.55;

  // 바닥을 쓸고 가는 충격파 — 납작한 고리 둘과 낮은 빛의 벽.
  const ringMats = [0, 1].map(() => keep(new THREE.MeshBasicMaterial({
    color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false,
  })));
  const ringGeo = keep(new THREE.RingGeometry(0.93, 1, 160));
  const rings = ringMats.map((mat, i) => {
    const mesh = new THREE.Mesh(ringGeo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.y = 0.12 + i * 0.03;
    root.add(mesh);
    return mesh;
  });
  const wallU = { uAlpha: { value: 0 }, uTime: { value: 0 } };
  const wall = new THREE.Mesh(keep(new THREE.CylinderGeometry(1, 1, 1, 160, 1, true)), keep(new THREE.ShaderMaterial({
    uniforms: wallU, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false,
    vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform float uAlpha; uniform float uTime; varying vec2 vUv; ${PRISM_GLSL}
      void main() {
        float a = pow(1.0 - vUv.y, 2.2) * uAlpha;
        gl_FragColor = vec4(prism(vUv.x * 3.0 + uTime * 0.3), a);
      }`,
  })));
  wall.position.y = 0;
  root.add(wall);

  // 하늘에 크게 뜨는 상징 — 맵 반대편에서도 보이는 크기.
  const halo = sprite(softTexture(), 0xd9c8ff);
  const emblem = new THREE.Sprite(keep(new THREE.SpriteMaterial({ map: iconTexture("ultimate"), transparent: true, depthWrite: false, fog: false })));
  root.add(emblem);

  // 불꽃 — 점 하나에 크기 · 색 · 투명도를 따로 둔다.
  const pos = new Float32Array(MAX_PARTICLES * 3);
  const col = new Float32Array(MAX_PARTICLES * 3);
  const alpha = new Float32Array(MAX_PARTICLES);
  const size = new Float32Array(MAX_PARTICLES);
  const pGeo = keep(new THREE.BufferGeometry());
  pGeo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  pGeo.setAttribute("aColor", new THREE.BufferAttribute(col, 3));
  pGeo.setAttribute("aAlpha", new THREE.BufferAttribute(alpha, 1));
  pGeo.setAttribute("aSize", new THREE.BufferAttribute(size, 1));
  const pU = { uHalfH: { value: window.innerHeight * 0.5 * Math.min(window.devicePixelRatio || 1, 2) } };
  const points = new THREE.Points(pGeo, keep(new THREE.ShaderMaterial({
    uniforms: pU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    vertexShader: `attribute vec3 aColor; attribute float aAlpha; attribute float aSize; uniform float uHalfH;
      varying vec3 vColor; varying float vAlpha;
      void main() {
        vColor = aColor; vAlpha = aAlpha;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = aAlpha <= 0.0 ? 0.0 : clamp(aSize * projectionMatrix[1][1] * uHalfH / max(0.5, -mv.z), 1.0, 96.0);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `varying vec3 vColor; varying float vAlpha;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float a = smoothstep(0.5, 0.0, d);
        float hot = smoothstep(0.16, 0.0, d);
        gl_FragColor = vec4(vColor + hot * 0.7, a * a * vAlpha);
      }`,
  })));
  points.frustumCulled = false;
  root.add(points);
  const P = []; // { i, vel, life, t, drag, grav, size, seed, twinkle }
  const free = Array.from({ length: MAX_PARTICLES }, (_, i) => MAX_PARTICLES - 1 - i);
  const _c = new THREE.Color();
  const _white = new THREE.Color(0xffffff);
  function emit(x, y, z, vx, vy, vz, { life, drag = 0, grav = 0, sz, hue, white = 0, twinkle = false }) {
    const i = free.pop();
    if (i === undefined) return;
    pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
    vividRgb(hue, _c).lerp(_white, white);
    col[i * 3] = _c.r; col[i * 3 + 1] = _c.g; col[i * 3 + 2] = _c.b;
    size[i] = sz;
    alpha[i] = 1;
    P.push({ i, vx, vy, vz, life, t: 0, drag, grav, sz, seed: Math.random() * 40, twinkle });
  }

  // 불꽃이 날아갈 자리 — 맵을 4×3 칸으로 나눠 칸마다 하나씩(맵 전체에 고르게 흩어진다). 좌표는 처치한 자리 기준이다.
  const shells = [];
  const order = Array.from({ length: SHELLS }, (_, i) => i).sort(() => Math.random() - 0.5);
  order.forEach((cell, k) => {
    const cx = cell % 4;
    const cz = Math.floor(cell / 4);
    const wx = -bounds.halfWidth * 0.85 + (cx + 0.2 + Math.random() * 0.6) * (bounds.halfWidth * 1.7 / 4);
    const wz = -bounds.halfLength * 0.85 + (cz + 0.2 + Math.random() * 0.6) * (bounds.halfLength * 1.7 / 3);
    const to = new THREE.Vector3(wx - feet.x, height * (4.5 + Math.random() * 3.5), wz - feet.z);
    const flight = 0.55 + Math.min(0.6, to.length() / 400);
    shells.push({ at: 0.45 + k * 0.13 + Math.random() * 0.06, flight, to, hue: k / SHELLS + Math.random() * 0.05, state: 0, pos: new THREE.Vector3(), flash: null });
  });
  const flashes = shells.map((sh) => {
    const sp = sprite(softTexture(), 0xffffff);
    sp.visible = false;
    sh.flash = sp;
    return sp;
  });
  const start = new THREE.Vector3(0, height * 0.6, 0);

  let t = 0;
  function update(dt) {
    t += dt;
    if (t >= GRAND_LIFE + 1.2) return false;
    const fadeAll = 1 - ramp(t, GRAND_LIFE - 1.0, GRAND_LIFE);

    // 0~0.25초 빛이 한 점으로 빨려 들었다가 터진다.
    const pull = ramp(t, 0, BOOM);
    const burst = ramp(t, BOOM, BOOM + 0.5);
    core.visible = t < BOOM + 0.8;
    core.scale.setScalar(t < BOOM ? height * (1.6 - pull * 1.3) : height * (0.3 + easeOut(burst) * 3.2));
    core.material.opacity = t < BOOM ? 0.4 + pull * 0.6 : 1 - burst;

    // 빛기둥 — 솟아올라 굵게 섰다가 가늘어지며 꺼진다.
    const rise = easeOut(ramp(t, BOOM, BOOM + 0.35));
    const beamFade = 1 - ramp(t, BOOM + 1.2, GRAND_LIFE - 0.4);
    const pillarH = 180 * rise;
    pillar.visible = rise > 0 && beamFade > 0;
    pillar.scale.set(height * (1.4 - ramp(t, BOOM, BOOM + 1.6) * 0.9) * (0.3 + rise * 0.7), Math.max(0.01, pillarH), 1);
    pillar.position.y = pillarH / 2;
    pillar.material.opacity = beamFade * 0.95;
    prismRgb(t * 0.25, pillar.material.color).lerp(_white, 0.6);

    // 충격파 — 맵 끝까지 번진다. 둘째 고리는 조금 늦게 따라간다.
    rings.forEach((ring, i) => {
      const k = ramp(t, BOOM + i * 0.2, BOOM + 1.7 + i * 0.2);
      ring.visible = k > 0 && k < 1;
      ring.scale.setScalar(Math.max(0.01, 2 + easeOut(k) * reach));
      ring.material.opacity = (1 - k) * 0.85;
      prismRgb(t * 0.4 + i * 0.3, ring.material.color);
    });
    const wk = ramp(t, BOOM, BOOM + 1.7);
    wall.visible = wk > 0 && wk < 1;
    wall.scale.set(Math.max(0.01, 2 + easeOut(wk) * reach), height * (0.9 - wk * 0.5), Math.max(0.01, 2 + easeOut(wk) * reach));
    wall.position.y = (height * (0.9 - wk * 0.5)) / 2;
    wallU.uAlpha.value = (1 - wk) * 0.6;
    wallU.uTime.value = t;

    // 오로라.
    domeU.uTime.value = t;
    domeU.uAlpha.value = ramp(t, BOOM, BOOM + 0.7) * fadeAll;

    // 하늘의 상징 — 튀어나오듯 커졌다가 천천히 떠오르며 사라진다.
    const pop = t < BOOM ? 0 : Math.min(1, (t - BOOM) / 0.45);
    const popS = 1 + 2.4 * (pop - 1) ** 3 + 1.4 * (pop - 1) ** 2;
    const es = height * 5.2 * popS;
    emblem.visible = pop > 0;
    emblem.scale.set(es, es, 1);
    emblem.position.y = height * 7 + t * height * 0.35;
    emblem.material.opacity = fadeAll;
    emblem.material.rotation = Math.sin(t * 1.3) * 0.05;
    halo.visible = emblem.visible;
    halo.position.y = emblem.position.y;
    halo.scale.setScalar(es * 2.1);
    halo.material.opacity = 0.55 * fadeAll;

    // 불꽃 — 처치한 자리에서 맵 곳곳으로 날아가 터진다.
    for (const sh of shells) {
      if (sh.state === 0 && t >= sh.at) sh.state = 1;
      if (sh.state === 1) {
        const k = Math.min(1, (t - sh.at) / sh.flight);
        const e = 1 - (1 - k) ** 2;
        sh.pos.copy(start).lerp(sh.to, e);
        sh.pos.y += Math.sin(k * Math.PI) * height * 2.2;
        for (let n = 0; n < 2; n++) {
          emit(sh.pos.x, sh.pos.y, sh.pos.z, (Math.random() - 0.5) * 2, (Math.random() - 0.5) * 2 - 1, (Math.random() - 0.5) * 2,
            { life: 0.45, drag: 2, grav: -2, sz: height * 0.11, hue: sh.hue, white: 0.6 });
        }
        if (k >= 1) {
          sh.state = 2;
          sh.burstAt = t;
          const speed = height * (2.4 + Math.random() * 0.6);
          for (let n = 0; n < 92; n++) {
            const a = Math.random() * Math.PI * 2;
            const b = Math.acos(Math.random() * 2 - 1);
            const v = speed * (0.75 + Math.random() * 0.3);
            const glitter = n % 4 === 0;
            emit(sh.pos.x, sh.pos.y, sh.pos.z, Math.sin(b) * Math.cos(a) * v, Math.cos(b) * v, Math.sin(b) * Math.sin(a) * v, {
              life: glitter ? 2.4 + Math.random() * 0.6 : 1.3 + Math.random() * 0.5,
              drag: glitter ? 2.6 : 1.7, grav: glitter ? -1.2 : -height * 0.9,
              sz: glitter ? height * 0.06 : height * 0.12, hue: sh.hue + (Math.random() - 0.5) * 0.12, white: glitter ? 0.6 : 0, twinkle: glitter,
            });
          }
        }
      }
      if (sh.state === 2) {
        const k = (t - sh.burstAt) / 0.4;
        sh.flash.visible = k < 1;
        if (k < 1) {
          sh.flash.position.copy(sh.pos);
          sh.flash.scale.setScalar(height * (1.5 + easeOut(k) * 3.5));
          sh.flash.material.opacity = 1 - k;
          prismRgb(sh.hue, sh.flash.material.color).lerp(_white, 0.5);
        }
      }
    }
    for (let n = P.length - 1; n >= 0; n--) {
      const p = P[n];
      p.t += dt / p.life;
      const i = p.i;
      if (p.t >= 1) {
        alpha[i] = 0;
        free.push(i);
        P.splice(n, 1);
        continue;
      }
      const damp = Math.max(0, 1 - p.drag * dt);
      p.vx *= damp;
      p.vy = p.vy * damp + p.grav * dt;
      p.vz *= damp;
      pos[i * 3] += p.vx * dt;
      pos[i * 3 + 1] += p.vy * dt;
      pos[i * 3 + 2] += p.vz * dt;
      let a = p.t < 0.7 ? 1 : 1 - (p.t - 0.7) / 0.3;
      if (p.twinkle) a *= 0.55 + 0.45 * Math.sin(t * 22 + p.seed);
      alpha[i] = a;
      size[i] = p.sz * (1 - p.t * 0.4);
    }
    pGeo.attributes.position.needsUpdate = true;
    pGeo.attributes.aColor.needsUpdate = true;
    pGeo.attributes.aAlpha.needsUpdate = true;
    pGeo.attributes.aSize.needsUpdate = true;
    return true;
  }
  function dispose() {
    scene.remove(root);
    for (const sp of [pillar, core, halo, ...flashes]) sp.material.dispose();
    for (const x of disposables) x.dispose?.();
  }
  return { update, dispose };
}
