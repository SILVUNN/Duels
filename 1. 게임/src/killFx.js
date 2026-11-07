// 레전드 스킨의 처치 이펙트(사용자 요청 — "죽일떄 레전드 스킨들은 처치 이펙트 넣어줘 (다)").
// 막타를 친 무기에 레전드 스킨이 끼워져 있으면, 쓰러진 자리에 그 스킨의 상징이 떠올라 커졌다가 위로 사라지고, 빛기둥·바닥 고리·불티가 번진다.
// 무기 자체의 탄착·폭발과 섞이지 않게 "누가 무엇으로 잡았는지"를 알리는 표식으로 만들었다. 상징은 캔버스로 그린다.
// 판정과는 상관없는 보이는 것뿐이다 — 대전에서는 죽은 사람이 보고한 막타 주인의 스킨(위치 보고의 sk)으로 보는 사람마다 그린다.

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
};

const THEMES = {
  angel: { ring: 0xffd86b, pillar: 0xfff4cc, sparks: [0xfff2c0, 0xffffff, 0xffd86b], grav: -6 },
  demon: { ring: 0xff3a1a, pillar: 0xff5a24, sparks: [0xffc04a, 0xff6a24, 0xe0301e], grav: -10 },
  void: { ring: 0x9b4dff, pillar: 0xb06bff, sparks: [0xc98bff, 0xe6ccff, 0x6a2bd8], grav: 4 },
  crystal: { ring: 0x62e6ff, pillar: 0xd8f6ff, sparks: [0xbff4ff, 0xffffff, 0xc98bff], grav: 14 },
  reaper: { ring: 0xb0101e, pillar: 0xff4050, sparks: [0xff2a3a, 0xffc9a0, 0x5a0a12], grav: -4 },
  dragon: { ring: 0xff7a1a, pillar: 0xffb35a, sparks: [0xffd36a, 0xff8a2a, 0xd8401a], grav: -8 },
  arcade: { ring: 0xff4fa3, pillar: 0xfff0a8, sparks: [0xffd23c, 0xff4fa3, 0x8fe6ff, 0x6a3df0], grav: 18 },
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

// height는 캐릭터 키 — 크기를 모두 이 비율로 잡는다.
export function createKillFx(scene, explosionFx, height = 6.8) {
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
    return name;
  }

  function update(dt) {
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
  }
  return { play, update, clear };
}
