// 레전드 스킨의 처치 이펙트(사용자 요청 — "죽일떄 레전드 스킨들은 처치 이펙트 넣어줘 (다)").
// 막타를 친 무기에 레전드 스킨이 끼워져 있으면, 쓰러진 자리에 그 스킨의 상징이 떠올라 커졌다가 위로 사라지고, 빛기둥·바닥 고리·불티가 번진다.
// 무기 자체의 탄착·폭발과 섞이지 않게 "누가 무엇으로 잡았는지"를 알리는 표식으로 만들었다. 상징은 캔버스로 그린다.
// 판정과는 상관없는 보이는 것뿐이다 — 대전에서는 죽은 사람이 보고한 막타 주인의 스킨(위치 보고의 sk)으로 보는 사람마다 그린다.
//
// 얼티밋 스킨인 달빛 칼(사용자 요청 — "상대 죽였을떄 맵 전체에 화려하게 터지는 킬 이펙트", "더 화려하게")은 위의 표식에 더해
// 맵 전체가 무대가 된다: 하늘이 밤으로 저물며 무지갯빛 오로라가 일렁이고 처치한 쪽 하늘에 보름달이 떠오르며, 무지갯빛 빛기둥 ·
// 충격파 · 별똥별, 맵 곳곳에서 두 물결로 터지는 다섯 가지 불꽃과 처치한 자리 위의 마지막 큰 불꽃이 이어진다(아래 createGrand). 맵 어디에 있든 보이도록 안개를 받지 않고(fog: false), 크기는 그 맵의 넓이(getBounds)에,
// 하늘과 달은 보는 사람의 카메라(getCamera)에 맞춘다.
// 두 번째 얼티밋인 얼티밋 스나이퍼는 하늘에서 내리꽂는 분광이다 — 락온한 하늘의 조준선, 내리꽂는 빛기둥, 맵을 쓸고 도는 일곱 빛깔 빛의
// 날, 맵 곳곳의 빛기둥 일곱, 무지개와 유리 조각 비, 모여드는 빛과 부서지는 거대한 프리즘(아래 createPrismGrand).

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
  ultimateSniper: "prism", // 두 번째 얼티밋 — 하늘에서 내리꽂는 분광(아래 createPrismGrand)
  moonPalaceBow: "lunar", // 달빛 뽑기 레전드 — 월궁 활은 달토끼
  eclipseLauncher: "eclipse", // 월식 런처는 전용 상징(사용자 요청 — "처치할때 뜨는거")
};

const THEMES = {
  angel: { ring: 0xffd86b, pillar: 0xfff4cc, sparks: [0xfff2c0, 0xffffff, 0xffd86b], grav: -6 },
  demon: { ring: 0xff3a1a, pillar: 0xff5a24, sparks: [0xffc04a, 0xff6a24, 0xe0301e], grav: -10 },
  void: { ring: 0x9b4dff, pillar: 0xb06bff, sparks: [0xc98bff, 0xe6ccff, 0x6a2bd8], grav: 4 },
  crystal: { ring: 0x62e6ff, pillar: 0xd8f6ff, sparks: [0xbff4ff, 0xffffff, 0xc98bff], grav: 14 },
  reaper: { ring: 0xb0101e, pillar: 0xff4050, sparks: [0xff2a3a, 0xffc9a0, 0x5a0a12], grav: -4 },
  dragon: { ring: 0xff7a1a, pillar: 0xffb35a, sparks: [0xffd36a, 0xff8a2a, 0xd8401a], grav: -8 },
  arcade: { ring: 0xff4fa3, pillar: 0xfff0a8, sparks: [0xffd23c, 0xff4fa3, 0x8fe6ff, 0x6a3df0], grav: 18 },
  lunar: { ring: 0xcfdcff, pillar: 0xeaf1ff, sparks: [0xffffff, 0xdfe9ff, 0x9cc0ff, 0xffe9bf], grav: 3 },
  eclipse: { ring: 0xfff0d2, pillar: 0xfff7e8, sparks: [0xffffff, 0xffe9bf, 0xdfe8ff, 0xffd98a], grav: 2 },
  ultimate: { ring: 0xe6d8ff, pillar: 0xffffff, sparks: [0x7af0ff, 0xb79bff, 0xff8fd1, 0xffe59a, 0xffffff], grav: 4 },
  prism: { ring: 0xffe2a0, pillar: 0xffffff, sparks: [0xff3d4a, 0xff8f2e, 0xffe14a, 0x4dff8a, 0x3ad7ff, 0x4f6bff, 0xb562ff, 0xffffff], grav: 6 },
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
// 달빛 칼(얼티밋) — 초승달과 그 품에 안긴 네 갈래 별, 둘레의 무지갯빛 달무리. 날밑의 초승달과 달무리 고리에서 왔다.
DRAW.ultimate = (c) => {
  glowBehind(c, "rgba(220,210,255,0.85)", 122);
  const prism = c.createLinearGradient(30, 30, 226, 226);
  ["#7af0ff", "#b79bff", "#ff8fd1", "#ffe59a", "#8affc8"].forEach((col, i, all) => prism.addColorStop(i / (all.length - 1), col));
  c.save();
  c.shadowColor = "#efe6ff";
  c.shadowBlur = 16;
  c.strokeStyle = prism;
  c.lineWidth = 4;
  c.beginPath();
  c.arc(128, 128, 100, 0, Math.PI * 2);
  c.stroke();
  c.lineWidth = 1.5;
  c.beginPath();
  c.arc(128, 128, 108, 0, Math.PI * 2);
  c.stroke();
  c.restore();
  // 초승달 — 큰 원에서 오른쪽 위로 비낀 원을 덜어 낸다.
  const moon = document.createElement("canvas");
  moon.width = moon.height = S;
  const m = moon.getContext("2d");
  const silver = m.createLinearGradient(50, 40, 170, 220);
  silver.addColorStop(0, "#ffffff");
  silver.addColorStop(0.55, "#e4ebf8");
  silver.addColorStop(1, "#9fb2d6");
  m.fillStyle = silver;
  m.beginPath();
  m.arc(118, 132, 78, 0, Math.PI * 2);
  m.fill();
  m.globalCompositeOperation = "destination-out";
  m.beginPath();
  m.arc(150, 112, 70, 0, Math.PI * 2);
  m.fill();
  c.save();
  c.shadowColor = "#cfe0ff";
  c.shadowBlur = 20;
  c.drawImage(moon, 0, 0);
  c.restore();
  // 품에 안긴 네 갈래 별.
  c.save();
  c.shadowColor = "#ffffff";
  c.shadowBlur = 18;
  c.fillStyle = "#ffffff";
  c.beginPath();
  for (let k = 0; k < 8; k++) {
    const a = (k * Math.PI) / 4 - Math.PI / 2;
    const r = k % 2 === 0 ? 34 : 7;
    const x = 160 + Math.cos(a) * r;
    const y = 112 + Math.sin(a) * r;
    if (k === 0) c.moveTo(x, y);
    else c.lineTo(x, y);
  }
  c.closePath();
  c.fill();
  c.restore();
};
// 달빛 뽑기 레전드 — 보름달 속에서 방아를 찧는 달토끼의 실루엣(한국의 달 이야기). 둘레에 가는 달무리.
DRAW.lunar = (c) => {
  glowBehind(c, "rgba(200,216,255,0.8)", 122);
  const face = c.createRadialGradient(112, 112, 8, 128, 128, 86);
  face.addColorStop(0, "#ffffff");
  face.addColorStop(0.7, "#e6ecfa");
  face.addColorStop(1, "#aebde0");
  c.save();
  c.shadowColor = "#dfe9ff";
  c.shadowBlur = 24;
  c.fillStyle = face;
  c.beginPath();
  c.arc(128, 128, 84, 0, Math.PI * 2);
  c.fill();
  c.restore();
  c.strokeStyle = "rgba(220,232,255,0.8)";
  c.lineWidth = 2;
  c.beginPath();
  c.arc(128, 128, 100, 0, Math.PI * 2);
  c.stroke();
  // 토끼 — 몸 · 머리 · 긴 귀 둘, 앞에 절구와 공이.
  c.fillStyle = "rgba(96,110,150,0.85)";
  const blob = (x, y, rx, ry, rot = 0) => { c.beginPath(); c.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2); c.fill(); };
  blob(110, 150, 26, 22);
  blob(104, 118, 15, 14);
  blob(96, 90, 5, 20, -0.25);
  blob(110, 88, 5, 20, 0.15);
  blob(130, 160, 9, 6);
  c.fillRect(146, 150, 26, 22); // 절구
  c.beginPath();
  c.moveTo(126, 128);
  c.lineTo(160, 140);
  c.lineWidth = 5;
  c.strokeStyle = "rgba(96,110,150,0.85)";
  c.stroke(); // 공이
};
// 월식 런처 — 해를 가린 검은 달. 둘레에 코로나가 빛살로 타오르고, 오른쪽 위 가장자리에 다이아몬드 반지가 번쩍인다.
DRAW.eclipse = (c) => {
  glowBehind(c, "rgba(255,240,210,0.85)", 124);
  c.save();
  c.translate(128, 128);
  c.globalCompositeOperation = "lighter";
  for (let i = 0; i < 40; i++) { // 코로나 빛살
    const a = (i / 40) * Math.PI * 2;
    const len = 96 + ((i * 37) % 11) * 2.6 + (i % 3 === 0 ? 14 : 0);
    const g = c.createLinearGradient(0, 0, Math.cos(a) * len, Math.sin(a) * len);
    g.addColorStop(0.7, "rgba(255,246,226,0.75)");
    g.addColorStop(1, "rgba(255,240,210,0)");
    c.strokeStyle = g;
    c.lineWidth = i % 3 === 0 ? 4 : 2;
    c.beginPath();
    c.moveTo(Math.cos(a) * 70, Math.sin(a) * 70);
    c.lineTo(Math.cos(a) * len, Math.sin(a) * len);
    c.stroke();
  }
  c.restore();
  c.save();
  c.shadowColor = "#fff4dc";
  c.shadowBlur = 30;
  c.fillStyle = "#fffaf0";
  c.beginPath();
  c.arc(128, 128, 76, 0, Math.PI * 2);
  c.fill(); // 해의 가장자리 — 검은 달보다 조금 크다
  c.restore();
  const moon = c.createRadialGradient(118, 118, 4, 128, 128, 72);
  moon.addColorStop(0, "#1a1f3a");
  moon.addColorStop(1, "#05060f");
  c.fillStyle = moon;
  c.beginPath();
  c.arc(128, 128, 71, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = "rgba(200,214,255,0.7)";
  c.lineWidth = 1.5;
  c.beginPath();
  c.arc(128, 128, 71, 0, Math.PI * 2);
  c.stroke();
  // 다이아몬드 반지 — 네 갈래 별빛.
  const bx = 128 + Math.cos(-Math.PI / 4) * 72;
  const by = 128 + Math.sin(-Math.PI / 4) * 72;
  c.save();
  c.shadowColor = "#ffffff";
  c.shadowBlur = 22;
  c.fillStyle = "#ffffff";
  c.beginPath();
  for (let k = 0; k < 8; k++) {
    const a = (k * Math.PI) / 4;
    const r = k % 2 === 0 ? 30 : 5;
    const x = bx + Math.cos(a) * r;
    const y = by + Math.sin(a) * r;
    if (k === 0) c.moveTo(x, y);
    else c.lineTo(x, y);
  }
  c.closePath();
  c.fill();
  c.restore();
};
// 얼티밋 스나이퍼 — 금빛 조준 고리 안에서 흰 빛 한 줄기가 유리 프리즘을 지나 일곱 빛깔로 갈라진다.
DRAW.prism = (c) => {
  glowBehind(c, "rgba(255,248,230,0.7)", 118);
  c.save();
  c.translate(128, 128);
  // 갈라져 나가는 무지개(프리즘 뒤에 깐다).
  const colors = ["#ff3d4a", "#ff8f2e", "#ffe14a", "#4dff8a", "#3ad7ff", "#4f6bff", "#b562ff"];
  colors.forEach((col, i) => {
    c.fillStyle = col;
    c.globalAlpha = 0.9;
    c.beginPath();
    c.moveTo(10, 4);
    c.lineTo(122, -46 + i * 15);
    c.lineTo(122, -46 + (i + 1) * 15);
    c.closePath();
    c.fill();
  });
  c.globalAlpha = 1;
  // 들어오는 흰 빛.
  c.strokeStyle = "#ffffff";
  c.shadowColor = "#ffffff";
  c.shadowBlur = 14;
  c.lineWidth = 7;
  c.beginPath();
  c.moveTo(-122, 34);
  c.lineTo(-16, 8);
  c.stroke();
  // 유리 프리즘.
  c.shadowBlur = 20;
  c.fillStyle = "rgba(235,245,255,0.55)";
  c.strokeStyle = "#ffffff";
  c.lineWidth = 5;
  c.beginPath();
  c.moveTo(0, -58);
  c.lineTo(52, 32);
  c.lineTo(-52, 32);
  c.closePath();
  c.fill();
  c.stroke();
  // 금빛 조준 고리와 눈금.
  c.shadowColor = "#ffd890";
  c.shadowBlur = 16;
  c.strokeStyle = "#ffe2a0";
  c.lineWidth = 6;
  c.beginPath();
  c.arc(0, 0, 104, 0, Math.PI * 2);
  c.stroke();
  c.lineWidth = 5;
  for (let k = 0; k < 4; k++) {
    const a = (k * Math.PI) / 2;
    c.beginPath();
    c.moveTo(Math.cos(a) * 88, Math.sin(a) * 88);
    c.lineTo(Math.cos(a) * 120, Math.sin(a) * 120);
    c.stroke();
  }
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

// height는 캐릭터 키 — 크기를 모두 이 비율로 잡는다. getBounds는 지금 맵의 { halfWidth, halfLength }(달빛 칼이 맵 전체로 퍼진다),
// getCamera는 보는 사람의 카메라(저무는 하늘과 달을 그 사람 기준으로 띄운다).
export function createKillFx(scene, explosionFx, height = 6.8, getBounds = () => null, getCamera = () => null) {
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
    if (name === "ultimate") grand.push(createGrand(scene, feet, height, getBounds() ?? { halfWidth: 40, halfLength: 40 }, getCamera));
    if (name === "prism") grand.push(createPrismGrand(scene, feet, height, getBounds() ?? { halfWidth: 40, halfLength: 40 }, getCamera));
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

// ── 달빛 칼 — 맵 전체가 무대가 되는 처치 이펙트(약 5초) ─────────────────────────────────
// 사용자 요청 — "상대 죽였을떄 맵 전체에 화려하게 터지는 킬 이펙트", 뒤에 "처치 이펙트는 더 화려하게". 시각표(weaponSound.js의
// ultimateKillFlourish와 같다):
//   0~0.3초   무지갯빛 불티가 처치한 자리로 빨려 든다.
//   0.3초     터진다 — 무지갯빛 달빛 기둥이 하늘까지 솟고 그 둘레를 불티 세 줄기가 나선으로 감아 오르며, 충격파 셋이 맵 끝까지 번진다.
//             하늘이 밤으로 저물고, 무지갯빛 오로라가 일렁이며, 처치한 쪽 하늘에 무지개 달무리를 두른 보름달이 떠오른다.
//   0.5초~    첫 불꽃 12발이 맵 곳곳으로 날아가 터진다. 0.8초부터 별똥별이 하늘을 가로지른다.
//   1.7초~    둘째 불꽃 10발이 더 높이 터진다. 불꽃은 다섯 가지 — 국화(구) · 고리 · 갈라지는 별(크로세트) · 버들(금빛으로 늘어진다) · 겹국화.
//   3.0초     마지막 — 처치한 자리 위로 7발과 큰 금빛 버들이 한꺼번에 터지며 하늘이 번쩍이고 넷째 충격파가 번진다.
//   4~5초     모두 사그라든다.
// 맵 어디서든 보이도록 안개를 받지 않고, 불꽃은 맵 넓이에 맞춰 퍼지며, 하늘 · 달 · 별똥별은 보는 사람의 카메라를 따라다닌다.
const GRAND_LIFE = 5.0;
const BOOM = 0.3;
const FINALE = 3.0;
const MAX_PARTICLES = 6000;
const SKY_PARTICLES = 1800;
const MOON_SKY_R = 300; // 저무는 하늘(보는 사람 둘레의 반구) — 카메라 시야 1000 안
const ramp = (x, a, b) => Math.min(1, Math.max(0, (x - a) / (b - a)));
const easeOut = (x) => 1 - (1 - x) ** 3;
// 무지갯빛 — 진한 쪽(불꽃)과 옅은 쪽(빛기둥 · 고리).
const vividRgb = (h, out) => out.setRGB(
  0.5 + 0.5 * Math.cos(Math.PI * 2 * h),
  0.5 + 0.5 * Math.cos(Math.PI * 2 * (h + 0.33)),
  0.5 + 0.5 * Math.cos(Math.PI * 2 * (h + 0.67)),
);
const prismRgb = (h, out) => out.setRGB(
  0.56 + 0.44 * Math.cos(Math.PI * 2 * h),
  0.56 + 0.44 * Math.cos(Math.PI * 2 * (h + 0.33)),
  0.56 + 0.44 * Math.cos(Math.PI * 2 * (h + 0.67)),
);
const PRISM_GLSL = "vec3 prism(float h) { return 0.56 + 0.44 * cos(6.28318 * (h + vec3(0.0, 0.33, 0.67))); }";
const GOLD = new THREE.Color(0xffd68a);
const WHITE = new THREE.Color(0xffffff);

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

// 하늘에 뜨는 보름달 — 옅은 바다와 크레이터, 가장자리로 갈수록 어두워지는(주연 감광) 은빛 원반.
let FULL_MOON = null;
function fullMoonTexture() {
  if (FULL_MOON) return FULL_MOON;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = S;
  const c = canvas.getContext("2d");
  c.save();
  c.beginPath();
  c.arc(128, 128, 120, 0, Math.PI * 2);
  c.clip();
  const body = c.createRadialGradient(110, 108, 10, 128, 128, 122);
  body.addColorStop(0, "#fbfcff");
  body.addColorStop(0.75, "#e2e8f4");
  body.addColorStop(1, "#b8c3da");
  c.fillStyle = body;
  c.fillRect(0, 0, S, S);
  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 8; i++) {
    const x = 50 + rnd() * 156;
    const y = 50 + rnd() * 156;
    const r = 16 + rnd() * 34;
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, "rgba(140,152,182,0.5)");
    g.addColorStop(1, "rgba(140,152,182,0)");
    c.fillStyle = g;
    c.fillRect(x - r, y - r, r * 2, r * 2);
  }
  for (let i = 0; i < 34; i++) {
    const x = 20 + rnd() * 216;
    const y = 20 + rnd() * 216;
    const r = 2 + rnd() * 7;
    c.fillStyle = "rgba(150,160,190,0.35)";
    c.beginPath();
    c.arc(x + 1, y + 1, r * 0.8, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = "rgba(255,255,255,0.5)";
    c.lineWidth = 1.2;
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.stroke();
  }
  c.restore();
  FULL_MOON = new THREE.CanvasTexture(canvas);
  FULL_MOON.colorSpace = THREE.SRGBColorSpace;
  return FULL_MOON;
}

// 불티 묶음 — 점 하나에 크기 · 색 · 투명도를 따로 둔다. split이 있는 점은 수명의 그 자리에서 여러 개로 갈라진다(크로세트).
// 화면 높이의 절반(그리는 픽셀 단위) — 점 입자의 크기를 화면 픽셀로 맞추는 데 쓴다. 모든 입자 판이 이 값 하나를 나눠 쓰고,
// 창 크기 · 그래픽 해상도가 바뀌면 main.js가 setKillFxViewHeight로 고친다(예전엔 처음 값으로 굳어 있었다).
const viewHalfH = { value: window.innerHeight * 0.5 * Math.min(window.devicePixelRatio || 1, 2) };
export function setKillFxViewHeight(drawingBufferHeight) {
  if (drawingBufferHeight > 0) viewHalfH.value = drawingBufferHeight * 0.5;
}

function particleField(parent, max, keep) {
  const pos = new Float32Array(max * 3);
  const col = new Float32Array(max * 3);
  const alpha = new Float32Array(max);
  const size = new Float32Array(max);
  const geo = keep(new THREE.BufferGeometry());
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("aColor", new THREE.BufferAttribute(col, 3));
  geo.setAttribute("aAlpha", new THREE.BufferAttribute(alpha, 1));
  geo.setAttribute("aSize", new THREE.BufferAttribute(size, 1));
  const uniforms = { uHalfH: viewHalfH };
  const points = new THREE.Points(geo, keep(new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    vertexShader: `attribute vec3 aColor; attribute float aAlpha; attribute float aSize; uniform float uHalfH;
      varying vec3 vColor; varying float vAlpha;
      void main() {
        vColor = aColor; vAlpha = aAlpha;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = aAlpha <= 0.0 ? 0.0 : clamp(aSize * projectionMatrix[1][1] * uHalfH / max(0.5, -mv.z), 1.0, 110.0);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `varying vec3 vColor; varying float vAlpha;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float a = smoothstep(0.5, 0.0, d);
        float hot = smoothstep(0.16, 0.0, d);
        gl_FragColor = vec4(vColor + hot * 0.65, a * a * vAlpha);
      }`,
  })));
  points.frustumCulled = false;
  points.renderOrder = 2;
  parent.add(points);
  const live = [];
  const free = Array.from({ length: max }, (_, i) => max - 1 - i);
  const _c = new THREE.Color();
  function emit(x, y, z, vx, vy, vz, { life, drag = 0, grav = 0, sz, color, white = 0, twinkle = false, split = null }) {
    const i = free.pop();
    if (i === undefined) return;
    pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
    _c.copy(color).lerp(WHITE, white);
    col[i * 3] = _c.r; col[i * 3 + 1] = _c.g; col[i * 3 + 2] = _c.b;
    size[i] = sz;
    alpha[i] = 1;
    live.push({ i, vx, vy, vz, life, t: 0, drag, grav, sz, seed: Math.random() * 40, twinkle, split });
  }
  const splits = [];
  function step(dt, time) {
    for (let n = live.length - 1; n >= 0; n--) {
      const p = live[n];
      p.t += dt / p.life;
      const i = p.i;
      if (p.split && p.t >= p.split.at) splits.push([pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2], p.split]);
      if (p.t >= 1 || (p.split && p.t >= p.split.at)) {
        alpha[i] = 0;
        free.push(i);
        live.splice(n, 1);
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
      if (p.twinkle) a *= 0.55 + 0.45 * Math.sin(time * 22 + p.seed);
      alpha[i] = a;
      size[i] = p.sz * (1 - p.t * 0.4);
    }
    // 크로세트 — 갈라진 자리에서 작은 별 몇 개가 사방으로 다시 퍼진다.
    for (const [x, y, z, sp] of splits.splice(0)) {
      for (let k = 0; k < sp.count; k++) {
        const a = (k / sp.count) * Math.PI * 2 + Math.random() * 0.4;
        const b = (Math.random() - 0.5) * 1.2;
        emit(x, y, z, Math.cos(a) * Math.cos(b) * sp.speed, Math.sin(b) * sp.speed, Math.sin(a) * Math.cos(b) * sp.speed,
          { life: 0.9 + Math.random() * 0.3, drag: 1.8, grav: sp.grav, sz: sp.sz, color: sp.color, white: 0.2 });
      }
    }
    geo.attributes.position.needsUpdate = true;
    geo.attributes.aColor.needsUpdate = true;
    geo.attributes.aAlpha.needsUpdate = true;
    geo.attributes.aSize.needsUpdate = true;
  }
  return { emit, step };
}

function createGrand(scene, feet, height, bounds, getCamera) {
  const root = new THREE.Group();
  root.position.copy(feet);
  scene.add(root);
  const sky = new THREE.Group(); // 보는 사람을 따라다니는 하늘 — 저무는 하늘 · 오로라 · 달 · 별똥별
  scene.add(sky);
  const reach = Math.hypot(bounds.halfWidth, bounds.halfLength) + Math.hypot(feet.x, feet.z) + 10; // 맵 끝까지
  const disposables = [];
  const keep = (x) => { disposables.push(x); return x; };
  const additive = (map, color, parent = root) => {
    const sp = new THREE.Sprite(keep(new THREE.SpriteMaterial({ map, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })));
    parent.add(sp);
    return sp;
  };
  const _c = new THREE.Color();

  // 저무는 하늘 — 보는 사람 둘레의 반구 안쪽을 밤하늘로 덮는다(보통 섞기라 하늘이 실제로 어두워진다). 지형은 그 앞에 있어
  // 어두워지지 않는다 — 다음 교전의 시야를 가리지 않는다. 별이 돋고, 무지갯빛 오로라가 일렁이고, 달이 뜬 쪽은 무지개 달무리가 둘린다.
  const skyU = {
    uAlpha: { value: 0 }, uAurora: { value: 0 }, uFlash: { value: 0 }, uTime: { value: 0 },
    uMoonDir: { value: new THREE.Vector3(0, 0.4, -1).normalize() },
  };
  const dome = new THREE.Mesh(keep(new THREE.SphereGeometry(MOON_SKY_R, 64, 28, 0, Math.PI * 2, 0, Math.PI * 0.56)), keep(new THREE.ShaderMaterial({
    uniforms: skyU, transparent: true, depthWrite: false, side: THREE.BackSide, fog: false,
    vertexShader: "varying vec3 vDir; void main() { vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: /* glsl */ `uniform float uAlpha; uniform float uAurora; uniform float uFlash; uniform float uTime; uniform vec3 uMoonDir; varying vec3 vDir;
      ${PRISM_GLSL}
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      void main() {
        float up = vDir.y;
        float az = atan(vDir.z, vDir.x);
        float toMoon = max(dot(vDir, uMoonDir), 0.0);
        vec3 col = mix(vec3(0.05, 0.06, 0.15), vec3(0.015, 0.02, 0.06), smoothstep(0.0, 0.8, up));
        // 달빛 번짐과 22도 달무리 — 진짜 달무리처럼 안쪽은 붉고 바깥은 푸른 무지개다.
        col += vec3(0.55, 0.62, 0.95) * (pow(toMoon, 18.0) * 0.55 + pow(toMoon, 4.0) * 0.16);
        float ring = (toMoon - 0.927) * 70.0;
        col += prism(0.02 - clamp(ring, -1.5, 1.5) * 0.12) * exp(-ring * ring) * 0.42;
        // 무지갯빛 오로라 — 하늘 가운데 높이에 커튼처럼 드리워 접히며 흐른다.
        float curtain = smoothstep(0.08, 0.32, up) * smoothstep(0.92, 0.45, up);
        float folds = 0.5 + 0.5 * sin(az * 5.0 + uTime * 0.9 + sin(az * 2.0 - uTime * 0.6) * 1.6 + up * 7.0);
        float rays = 0.55 + 0.45 * sin(az * 23.0 + up * 3.0 - uTime * 0.5);
        float aur = curtain * folds * rays * uAurora;
        col += prism(az / 6.28318 + up * 0.35 + uTime * 0.07) * aur * 0.75;
        // 별 — 방위각 · 고도로 나눈 칸마다 드물게 하나, 저마다 다른 박자로 반짝인다.
        vec2 g = vec2(az * 70.0, up * 140.0);
        vec2 cell = floor(g);
        float h = hash(cell);
        float star = step(0.962, h) * smoothstep(0.32, 0.0, length(fract(g) - 0.5)) * smoothstep(0.02, 0.15, up);
        col += vec3(0.85, 0.9, 1.0) * star * (0.4 + 0.6 * (0.5 + 0.5 * sin(uTime * (2.0 + h * 5.0) + h * 30.0)));
        // 마지막 불꽃이 터질 때 하늘 전체가 한 번 번쩍인다.
        col += vec3(0.85, 0.8, 1.0) * uFlash * 0.3; // 세면 화면이 하얗게 날아가 다음 교전을 가린다(찍어 보고 줄였다)
        float a = uAlpha * mix(0.62, 0.86, smoothstep(0.0, 0.5, up));
        gl_FragColor = vec4(col, clamp(a + aur * 0.25 * uAlpha, 0.0, 1.0));
        #include <colorspace_fragment>
      }`,
  })));
  dome.renderOrder = -1; // 반투명 중 가장 먼저 — 달 · 불꽃이 그 위에 그려진다
  sky.add(dome);
  // 보름달 — 처치한 쪽 하늘에서 떠오른다. 달 원반은 보통 섞기(밤하늘 위에 단단히 보인다), 둘레의 빛은 더하기.
  const moonHalo = additive(softTexture(), 0xd9d0ff, sky);
  const moon = new THREE.Sprite(keep(new THREE.SpriteMaterial({ map: fullMoonTexture(), transparent: true, depthWrite: false, fog: false })));
  moon.renderOrder = 1;
  sky.add(moon);
  const skyField = particleField(sky, SKY_PARTICLES, keep); // 별똥별

  // 빛기둥 — 무지갯빛 겉기둥과 흰 속기둥. 그 밑의 섬광.
  const pillar = additive(beamTexture(), 0xffffff);
  const pillarCore = additive(beamTexture(), 0xffffff);
  const core = additive(softTexture(), 0xffffff);
  core.position.y = height * 0.55;

  // 바닥을 쓸고 가는 충격파 — 무지갯빛 가는 고리 넷(넷째는 마지막 불꽃 때)과 낮은 빛의 벽.
  const ringGeo = keep(new THREE.RingGeometry(0.97, 1, 160)); // 가는 띠 — 굵으면 바닥에 흰 원판이 깔린 것처럼 보인다
  const RING_AT = [BOOM, BOOM + 0.18, BOOM + 0.36, FINALE + 0.45];
  const rings = RING_AT.map((at, i) => {
    const mesh = new THREE.Mesh(ringGeo, keep(new THREE.MeshBasicMaterial({
      color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false,
    })));
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.y = 0.12 + i * 0.02;
    mesh.userData.at = at;
    root.add(mesh);
    return mesh;
  });
  const wallU = { uAlpha: { value: 0 }, uTime: { value: 0 } };
  const wall = new THREE.Mesh(keep(new THREE.CylinderGeometry(1, 1, 1, 160, 1, true)), keep(new THREE.ShaderMaterial({
    uniforms: wallU, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false,
    vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform float uAlpha; uniform float uTime; varying vec2 vUv; ${PRISM_GLSL}
      void main() { gl_FragColor = vec4(prism(vUv.x * 3.0 + uTime * 0.3), pow(1.0 - vUv.y, 2.2) * uAlpha); }`,
  })));
  root.add(wall);

  const field = particleField(root, MAX_PARTICLES, keep);
  const chest = new THREE.Vector3(0, height * 0.6, 0);

  // 빨려 드는 불티 — 터지기 전 0.3초 동안 사방에서 처치한 자리로 모인다.
  for (let n = 0; n < 80; n++) {
    const a = Math.random() * Math.PI * 2;
    const b = (Math.random() - 0.3) * 1.4;
    const r = height * (1.6 + Math.random() * 0.8);
    const x = Math.cos(a) * Math.cos(b) * r;
    const y = chest.y + Math.sin(b) * r;
    const z = Math.sin(a) * Math.cos(b) * r;
    vividRgb(Math.random(), _c);
    field.emit(x, y, z, -x / BOOM, (chest.y - y) / BOOM, -z / BOOM, { life: BOOM, sz: height * 0.09, color: _c, white: 0.3 });
  }

  // 불꽃 — 첫 물결 12발 · 둘째 물결 10발은 맵을 칸으로 나눠 고르게, 마지막 7발과 금빛 버들은 처치한 자리 위에서 한꺼번에 터진다.
  const TYPES = ["peony", "ring", "crossette", "willow", "double"];
  const shells = [];
  function wave(count, cols, rows, at0, gap, lift) {
    const order = Array.from({ length: count }, (_, i) => i).sort(() => Math.random() - 0.5);
    order.forEach((cell, k) => {
      const cx = cell % cols;
      const cz = Math.floor(cell / cols) % rows;
      const wx = -bounds.halfWidth * 0.85 + (cx + 0.2 + Math.random() * 0.6) * (bounds.halfWidth * 1.7 / cols);
      const wz = -bounds.halfLength * 0.85 + (cz + 0.2 + Math.random() * 0.6) * (bounds.halfLength * 1.7 / rows);
      const to = new THREE.Vector3(wx - feet.x, height * (lift + Math.random() * 3.5), wz - feet.z);
      shells.push({
        at: at0 + k * gap + Math.random() * 0.06, flight: 0.55 + Math.min(0.6, to.length() / 400), to,
        hue: Math.random(), type: TYPES[(k + shells.length) % TYPES.length], scale: 1, state: 0, pos: new THREE.Vector3(),
      });
    });
  }
  wave(12, 4, 3, 0.5, 0.12, 4.5);
  wave(10, 5, 2, 1.7, 0.12, 6.5);
  for (let k = 0; k < 7; k++) { // 마지막 — 처치한 자리 위로 왕관처럼
    const a = (k / 7) * Math.PI * 2;
    shells.push({
      at: FINALE, flight: 0.5, to: new THREE.Vector3(Math.cos(a) * height * 4, height * 10, Math.sin(a) * height * 4),
      hue: k / 7, type: k % 2 ? "ring" : "peony", scale: 1.25, state: 0, pos: new THREE.Vector3(), finale: true,
    });
  }
  shells.push({ at: FINALE + 0.05, flight: 0.55, to: new THREE.Vector3(0, height * 12.5, 0), hue: 0.12, type: "willow", scale: 1.8, state: 0, pos: new THREE.Vector3(), finale: true });
  for (const sh of shells) {
    sh.flash = additive(softTexture(), 0xffffff);
    sh.flash.visible = false;
  }

  const _u = new THREE.Vector3();
  const _v = new THREE.Vector3();
  function burst(sh) {
    const { x, y, z } = sh.pos;
    const speed = height * (2.4 + Math.random() * 0.6) * sh.scale;
    const sphere = (n, v, opts) => {
      for (let k = 0; k < n; k++) {
        const a = Math.random() * Math.PI * 2;
        const b = Math.acos(Math.random() * 2 - 1);
        const s = v * (0.8 + Math.random() * 0.25);
        field.emit(x, y, z, Math.sin(b) * Math.cos(a) * s, Math.cos(b) * s, Math.sin(b) * Math.sin(a) * s, opts(k));
      }
    };
    const hueColor = (h) => vividRgb(h, new THREE.Color());
    if (sh.type === "peony") {
      sphere(Math.round(96 * sh.scale), speed, (k) => ({
        life: 1.3 + Math.random() * 0.5, drag: 1.7, grav: -height * 0.9, sz: height * 0.12,
        color: hueColor(sh.hue + (Math.random() - 0.5) * 0.14), white: k % 6 === 0 ? 0.6 : 0, twinkle: k % 6 === 0,
      }));
    } else if (sh.type === "double") { // 겹국화 — 바깥은 한 색, 안쪽은 반대색
      const outer = hueColor(sh.hue);
      const inner = hueColor(sh.hue + 0.5);
      sphere(80, speed, () => ({ life: 1.4 + Math.random() * 0.4, drag: 1.7, grav: -height * 0.9, sz: height * 0.12, color: outer, white: 0.1 }));
      sphere(44, speed * 0.5, () => ({ life: 1.2 + Math.random() * 0.3, drag: 1.7, grav: -height * 0.7, sz: height * 0.1, color: inner, white: 0.2 }));
    } else if (sh.type === "ring") { // 고리 — 기울어진 한 평면 위의 원, 두 색이 번갈아
      _u.set(Math.random() - 0.5, Math.random() * 0.6, Math.random() - 0.5).normalize();
      _v.set(0, 1, 0).cross(_u).normalize();
      const n = Math.round(72 * sh.scale);
      const a1 = hueColor(sh.hue);
      const a2 = hueColor(sh.hue + 0.5);
      for (let k = 0; k < n; k++) {
        const a = (k / n) * Math.PI * 2;
        const dx = Math.cos(a) * _u.x + Math.sin(a) * _v.x;
        const dy = Math.cos(a) * _u.y + Math.sin(a) * _v.y;
        const dz = Math.cos(a) * _u.z + Math.sin(a) * _v.z;
        field.emit(x, y, z, dx * speed, dy * speed, dz * speed, { life: 1.4 + Math.random() * 0.3, drag: 1.6, grav: -height * 0.6, sz: height * 0.13, color: k % 2 ? a1 : a2, white: 0.1 });
      }
      sphere(24, speed * 0.3, () => ({ life: 1.0, drag: 2, grav: -height * 0.5, sz: height * 0.09, color: WHITE, twinkle: true }));
    } else if (sh.type === "crossette") { // 갈라지는 별 — 굵은 별 열둘이 날아가다 각각 다섯으로 갈라진다
      sphere(12, speed * 0.9, (k) => ({
        life: 1.6, drag: 1.4, grav: -height * 0.5, sz: height * 0.17, color: hueColor(sh.hue + k * 0.03), white: 0.3,
        split: { at: 0.28, count: 5, speed: height * 1.6, grav: -height * 0.9, sz: height * 0.1, color: hueColor(sh.hue + 0.33 + k * 0.03) },
      }));
    } else { // 버들 — 금빛 불티가 천천히 늘어지며 반짝인다
      sphere(Math.round(110 * sh.scale), speed * 0.85, () => ({
        life: 2.6 + Math.random() * 0.7, drag: 2.6, grav: -height * 0.35, sz: height * 0.08, color: GOLD, white: Math.random() * 0.4, twinkle: true,
      }));
    }
  }

  // 별똥별 — 처치한 쪽 하늘을 중심으로 열여덟 줄기가 비스듬히 떨어진다(하늘 좌표 — 보는 사람 기준).
  const meteors = Array.from({ length: 18 }, () => ({
    at: 0.8 + Math.random() * 3.0, life: 0.45 + Math.random() * 0.3, t: -1,
    az: (Math.random() - 0.5) * 2.6, el: 0.4 + Math.random() * 0.45, side: Math.random() < 0.5 ? -1 : 1, hue: Math.random(),
    pos: new THREE.Vector3(), vel: new THREE.Vector3(),
  }));

  const _toKill = new THREE.Vector3();
  let killAz = 0;
  let t = 0;
  function update(dt) {
    t += dt;
    if (t >= GRAND_LIFE + 1.4) return false;
    const fadeAll = 1 - ramp(t, GRAND_LIFE - 1.0, GRAND_LIFE);

    // 0~0.3초 빛이 한 점으로 빨려 들었다가 터진다. 마지막 불꽃 때 한 번 더 번쩍인다.
    const pull = ramp(t, 0, BOOM);
    const blast = ramp(t, BOOM, BOOM + 0.5);
    core.visible = t < BOOM + 0.8;
    core.scale.setScalar(t < BOOM ? height * (1.6 - pull * 1.3) : height * (0.3 + easeOut(blast) * 3.6));
    core.material.opacity = t < BOOM ? 0.4 + pull * 0.6 : 1 - blast;

    // 빛기둥 — 솟아올라 굵게 섰다가 가늘어진다. 겉은 무지개가 흐르고, 마지막 불꽃 때 다시 굵어진다.
    const rise = easeOut(ramp(t, BOOM, BOOM + 0.35));
    const finaleK = Math.max(0, 1 - Math.abs(t - FINALE - 0.5) / 0.6);
    const beamFade = 1 - ramp(t, GRAND_LIFE - 1.2, GRAND_LIFE - 0.2);
    const pillarH = 200 * rise;
    const thick = height * ((1.4 - ramp(t, BOOM, BOOM + 1.6) * 0.9) + finaleK * 0.8) * (0.3 + rise * 0.7);
    for (const [beam, w, op] of [[pillar, 1, 0.85], [pillarCore, 0.35, 1]]) {
      beam.visible = rise > 0 && beamFade > 0;
      beam.scale.set(thick * w, Math.max(0.01, pillarH), 1);
      beam.position.y = pillarH / 2;
      beam.material.opacity = beamFade * op;
    }
    prismRgb(t * 0.35, pillar.material.color);

    // 기둥을 감아 오르는 나선 불티 세 줄기.
    if (t > BOOM && t < 2.8) {
      for (let k = 0; k < 3; k++) {
        const a = t * 9 + (k * Math.PI * 2) / 3;
        const r = height * 0.55;
        vividRgb(k / 3 + t * 0.2, _c);
        field.emit(Math.cos(a) * r, chest.y, Math.sin(a) * r, -Math.sin(a) * height * 1.2, height * 7.5, Math.cos(a) * height * 1.2,
          { life: 1.1, drag: 0.4, sz: height * 0.1, color: _c, white: 0.25 });
      }
    }

    // 충격파 — 맵 끝까지 번진다.
    rings.forEach((ring, i) => {
      const k = ramp(t, ring.userData.at, ring.userData.at + 1.7);
      ring.visible = k > 0 && k < 1;
      ring.scale.setScalar(Math.max(0.01, 2 + easeOut(k) * reach));
      ring.material.opacity = (1 - k) * 0.6;
      prismRgb(t * 0.4 + i * 0.25, ring.material.color);
    });
    const wk = ramp(t, BOOM, BOOM + 1.7);
    wall.visible = wk > 0 && wk < 1;
    const wallH = height * (0.9 - wk * 0.5);
    wall.scale.set(Math.max(0.01, 2 + easeOut(wk) * reach), wallH, Math.max(0.01, 2 + easeOut(wk) * reach));
    wall.position.y = wallH / 2;
    wallU.uAlpha.value = (1 - wk) * 0.4;
    wallU.uTime.value = t;

    // 저무는 하늘 · 오로라 · 달 — 보는 사람의 카메라를 따라다니고, 달은 처치한 자리 쪽 하늘에 뜬다.
    const camera = getCamera?.();
    const night = ramp(t, BOOM, BOOM + 0.8) * fadeAll;
    sky.visible = !!camera && (night > 0 || t < GRAND_LIFE);
    if (camera) {
      sky.position.copy(camera.position);
      _toKill.copy(feet).sub(camera.position).setY(0);
      if (_toKill.lengthSq() < 1) _toKill.set(0, 0, -1);
      _toKill.normalize();
      killAz = Math.atan2(_toKill.z, _toKill.x);
      const moonRise = easeOut(ramp(t, BOOM, BOOM + 1.3));
      const elev = 0.08 + moonRise * 0.32; // 지평선 가까이에서 떠올라 약 23도까지
      skyU.uMoonDir.value.set(_toKill.x * Math.cos(elev), Math.sin(elev), _toKill.z * Math.cos(elev));
      const dist = MOON_SKY_R * 0.8;
      moon.position.copy(skyU.uMoonDir.value).multiplyScalar(dist);
      moonHalo.position.copy(moon.position);
      const ms = dist * 0.2 * (0.85 + moonRise * 0.15);
      moon.scale.set(ms, ms, 1);
      moon.material.opacity = night;
      moonHalo.scale.setScalar(ms * 3.4);
      moonHalo.material.opacity = 0.6 * night;
      prismRgb(t * 0.12, moonHalo.material.color).lerp(WHITE, 0.55);
    }
    skyU.uAlpha.value = night;
    skyU.uAurora.value = ramp(t, BOOM + 0.2, BOOM + 1.2) * fadeAll;
    skyU.uFlash.value = Math.max(0, 1 - Math.abs(t - FINALE - 0.52) / 0.35) * night;
    skyU.uTime.value = t;

    // 별똥별.
    for (const m of meteors) {
      if (m.t < 0 && t >= m.at) {
        m.t = 0;
        const a = killAz + m.az;
        const R = MOON_SKY_R * 0.75;
        m.pos.set(Math.cos(a) * Math.cos(m.el) * R, Math.sin(m.el) * R, Math.sin(a) * Math.cos(m.el) * R);
        // 하늘을 비스듬히 가로질러 아래로 — 접선 방향(옆)과 아래를 섞는다.
        m.vel.set(-Math.sin(a) * m.side, -0.55, Math.cos(a) * m.side).normalize().multiplyScalar(R * 1.1);
      }
      if (m.t >= 0 && m.t < 1) {
        m.t += dt / m.life;
        m.pos.addScaledVector(m.vel, dt);
        const k = Math.sin(Math.min(1, m.t) * Math.PI);
        prismRgb(m.hue, _c);
        for (let n = 0; n < 3; n++) {
          skyField.emit(m.pos.x - m.vel.x * dt * n / 3, m.pos.y - m.vel.y * dt * n / 3, m.pos.z - m.vel.z * dt * n / 3, 0, 0, 0,
            { life: 0.35, sz: (n === 0 ? 2.6 : 1.6) * k + 0.3, color: _c, white: 0.6 });
        }
      }
    }

    // 불꽃 — 처치한 자리에서 날아가 터진다.
    for (const sh of shells) {
      if (sh.state === 0 && t >= sh.at) sh.state = 1;
      if (sh.state === 1) {
        const k = Math.min(1, (t - sh.at) / sh.flight);
        const e = 1 - (1 - k) ** 2;
        sh.pos.copy(chest).lerp(sh.to, e);
        if (!sh.finale) sh.pos.y += Math.sin(k * Math.PI) * height * 2.2;
        vividRgb(sh.hue, _c);
        for (let n = 0; n < 2; n++) {
          field.emit(sh.pos.x, sh.pos.y, sh.pos.z, (Math.random() - 0.5) * 2, (Math.random() - 0.5) * 2 - 1, (Math.random() - 0.5) * 2,
            { life: 0.45, drag: 2, grav: -2, sz: height * 0.1, color: _c, white: 0.6 });
        }
        if (k >= 1) {
          sh.state = 2;
          sh.burstAt = t;
          burst(sh);
        }
      }
      if (sh.state === 2) {
        const k = (t - sh.burstAt) / 0.45;
        sh.flash.visible = k < 1;
        if (k < 1) {
          sh.flash.position.copy(sh.pos);
          sh.flash.scale.setScalar(height * (1.6 + easeOut(k) * 3.8) * Math.min(sh.scale, 1.15));
          sh.flash.material.opacity = (1 - k) * (sh.finale ? 0.55 : 1); // 마지막 8발은 한자리에 겹쳐 터져 섬광을 줄인다
          vividRgb(sh.hue, sh.flash.material.color).lerp(WHITE, 0.5);
        }
      }
    }
    field.step(dt, t);
    skyField.step(dt, t);
    return true;
  }
  function dispose() {
    scene.remove(root);
    scene.remove(sky);
    for (const x of disposables) x.dispose?.();
  }
  return { update, dispose };
}

// ── 얼티밋 스나이퍼 — 맵 전체가 무대가 되는 처치 이펙트(약 5초) ─────────────────────────────────
// 사용자 요청 — "2번째 얼티밋 스킨 … 상대를 죽였을때 킬 이펙트, 맵 전체 그거 까지". 달빛 칼(밤하늘 · 오로라 · 보름달 · 불꽃놀이)과
// 겹치지 않게 **하늘에서 내리꽂는 분광**으로 만들었다. 시각표(weaponSound.js의 prismKillFlourish와 같다):
//   0~0.45초   처치한 자리 위 하늘에 거대한 금빛 조준선이 나타나 돌며 좁혀 들고(락온), 바닥에도 조준 고리가 조여 든다. 하늘이 옅은 남빛으로 가라앉는다.
//   0.45초     하늘에서 흰 빛기둥이 내리꽂힌다 — 섬광, 무지갯빛 충격파 셋, 육각 격자 물결이 맵 끝까지 번진다.
//   0.55~2.8초 빛이 프리즘처럼 일곱 빛깔로 갈라져 칼날 같은 빛 일곱 장이 부채처럼 펼쳐지며 맵 전체를 쓸고 돈다.
//   0.9~2.2초  맵 곳곳에서 빨강부터 보라까지 빛기둥 일곱이 차례로 솟는다. 1.2초부터 하늘에 큰 무지개가 걸리고, 1~4초 동안
//              하늘에서 무지갯빛 유리 조각이 맵 전체로 쏟아진다.
//   3.0초      일곱 기둥에서 빛줄기가 처치한 자리 위 한 점으로 모이고, 3.35초 거기서 거대한 프리즘이 번쩍 떠올라 3.6초에 부서지며
//              조각이 쏟아지고 마지막 충격파가 번진다.
//   4.2~5.2초  모두 사그라든다.
// 맵 어디서든 보이도록 안개를 받지 않고, 크기는 맵 넓이(bounds)에 맞추며, 하늘(무지개 · 가라앉는 하늘)은 보는 사람의 카메라를 따라다닌다.
const PRISM_LIFE = 5.2;
const STRIKE = 0.45;
const SPLIT = 0.55;
const CONVERGE = 3.0;
const APEX = 3.35;
const SHATTER = 3.6;
const PRISM_SPECTRUM = [0xff3d4a, 0xff8f2e, 0xffe14a, 0x4dff8a, 0x3ad7ff, 0x4f6bff, 0xb562ff].map((c) => new THREE.Color(c));
const PRISM_GOLD = new THREE.Color(0xffe2a0);

function createPrismGrand(scene, feet, height, bounds, getCamera) {
  const root = new THREE.Group();
  root.position.copy(feet);
  scene.add(root);
  const sky = new THREE.Group();
  scene.add(sky);
  const reach = Math.hypot(bounds.halfWidth, bounds.halfLength) + Math.hypot(feet.x, feet.z) + 10;
  const disposables = [];
  const keep = (x) => { disposables.push(x); return x; };
  const basic = (color, extra = {}) => keep(new THREE.MeshBasicMaterial({
    color, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false, ...extra,
  }));
  const additive = (map, color, parent = root) => {
    const sp = new THREE.Sprite(keep(new THREE.SpriteMaterial({ map, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })));
    parent.add(sp);
    return sp;
  };
  const _c = new THREE.Color();

  // 가라앉는 하늘과 무지개 — 보는 사람 둘레의 반구. 하늘은 옅은 남빛으로 가라앉고(밤이 아니다 — 달빛 칼과 다르다), 지평선에 분광의
  // 띠가 깔리며, 처치한 쪽 하늘에 큰 무지개(진짜처럼 바깥이 빨강, 안이 보라)가 왼쪽에서 오른쪽으로 그려진다.
  const skyU = {
    uAlpha: { value: 0 }, uArc: { value: 0 }, uFlash: { value: 0 }, uTime: { value: 0 },
    uCenter: { value: new THREE.Vector3(0, -0.3, -1).normalize() }, uSide: { value: new THREE.Vector3(1, 0, 0) },
  };
  const dome = new THREE.Mesh(keep(new THREE.SphereGeometry(MOON_SKY_R, 64, 28, 0, Math.PI * 2, 0, Math.PI * 0.56)), keep(new THREE.ShaderMaterial({
    uniforms: skyU, transparent: true, depthWrite: false, side: THREE.BackSide, fog: false,
    vertexShader: "varying vec3 vDir; void main() { vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: /* glsl */ `uniform float uAlpha; uniform float uArc; uniform float uFlash; uniform float uTime; uniform vec3 uCenter; uniform vec3 uSide; varying vec3 vDir;
      ${PRISM_GLSL}
      vec3 spectral(float k) { // 0 보라 → 1 빨강
        vec3 p = abs(fract(vec3(0.78 * (1.0 - k)) + vec3(1.0, 2.0 / 3.0, 1.0 / 3.0)) * 6.0 - 3.0);
        return clamp(p - 1.0, 0.0, 1.0);
      }
      void main() {
        float up = vDir.y;
        vec3 col = mix(vec3(0.07, 0.08, 0.2), vec3(0.03, 0.035, 0.1), smoothstep(0.0, 0.8, up));
        // 지평선의 분광 띠.
        float az = atan(vDir.z, vDir.x);
        col += prism(az / 6.28318 * 2.0 + uTime * 0.05) * smoothstep(0.22, 0.0, up) * smoothstep(-0.05, 0.03, up) * 0.35;
        // 무지개 — 중심(uCenter, 처치한 쪽 지평선 아래)에서 42도 둘레. 바깥 빨강 · 안 보라, 바깥에 옅은 둘째 무지개(색이 거꾸로).
        float ang = acos(clamp(dot(vDir, uCenter), -1.0, 1.0));
        float k1 = (ang - 0.69) / 0.05;
        float k2 = (ang - 0.88) / 0.06;
        float sweep = dot(normalize(vDir - uCenter * dot(vDir, uCenter)), uSide) * 0.5 + 0.5; // 왼쪽 0 → 오른쪽 1
        float drawn = smoothstep(sweep - 0.06, sweep, uArc * 1.1);
        float above = smoothstep(-0.02, 0.06, up);
        col += spectral(clamp(k1 * 0.5 + 0.5, 0.0, 1.0)) * exp(-k1 * k1 * 0.9) * 0.9 * drawn * above;
        col += spectral(clamp(0.5 - k2 * 0.5, 0.0, 1.0)) * exp(-k2 * k2 * 0.9) * 0.35 * drawn * above;
        col += vec3(0.95, 0.92, 1.0) * uFlash * 0.28;
        float a = uAlpha * mix(0.45, 0.7, smoothstep(0.0, 0.5, up));
        gl_FragColor = vec4(col, clamp(a + exp(-k1 * k1) * drawn * above * 0.3 * uAlpha, 0.0, 1.0));
        #include <colorspace_fragment>
      }`,
  })));
  dome.renderOrder = -1;
  sky.add(dome);

  // 하늘의 조준선 — 처치한 자리 위에 수평으로 누운 금빛 고리 · 눈금 · 안으로 향한 삼각 표식. 돌며 좁혀 들다가 빛이 내리꽂히면 사라진다.
  const RET_H = height * 13;
  const reticle = new THREE.Group();
  reticle.position.y = RET_H;
  reticle.rotation.x = -Math.PI / 2;
  root.add(reticle);
  const retMat = basic(0xffe2a0);
  reticle.add(new THREE.Mesh(keep(new THREE.RingGeometry(0.96, 1, 128)), retMat));
  reticle.add(new THREE.Mesh(keep(new THREE.RingGeometry(0.6, 0.625, 96)), retMat));
  for (let i = 0; i < 4; i++) {
    const bar = new THREE.Mesh(keep(new THREE.PlaneGeometry(0.34, 0.028)), retMat);
    const a = (i * Math.PI) / 2;
    bar.position.set(Math.cos(a) * 0.8, Math.sin(a) * 0.8, 0);
    bar.rotation.z = a;
    reticle.add(bar);
  }
  for (let i = 0; i < 3; i++) {
    const tri = new THREE.Mesh(keep(new THREE.CircleGeometry(0.09, 3)), retMat);
    const a = Math.PI / 2 + (i * Math.PI * 2) / 3;
    tri.position.set(Math.cos(a) * 1.13, Math.sin(a) * 1.13, 0);
    tri.rotation.z = a + Math.PI;
    reticle.add(tri);
  }
  const groundLock = new THREE.Mesh(keep(new THREE.RingGeometry(0.9, 1, 96)), basic(0xffe2a0));
  groundLock.rotation.x = -Math.PI / 2;
  groundLock.position.y = 0.14;
  root.add(groundLock);

  // 내리꽂는 빛기둥 — 흰 속기둥과 무지개 겉기둥, 그 밑의 섬광.
  const beam = additive(beamTexture(), 0xffffff);
  const beamCore = additive(beamTexture(), 0xffffff);
  const flashCore = additive(softTexture(), 0xffffff);
  flashCore.position.y = height * 0.5;

  // 충격파 — 무지갯빛 가는 고리 셋(넷째는 마지막에) + 바닥을 쓸고 가는 육각 격자 물결.
  const ringGeo = keep(new THREE.RingGeometry(0.97, 1, 160));
  const RING_AT = [STRIKE, STRIKE + 0.16, STRIKE + 0.32, SHATTER];
  const rings = RING_AT.map((at, i) => {
    const mesh = new THREE.Mesh(ringGeo, basic(0xffffff));
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.y = 0.12 + i * 0.02;
    mesh.userData.at = at;
    root.add(mesh);
    return mesh;
  });
  const hexU = { uR: { value: 1 }, uAlpha: { value: 0 }, uTime: { value: 0 }, uCell: { value: height * 1.4 } };
  const hex = new THREE.Mesh(keep(new THREE.CircleGeometry(1, 128)), keep(new THREE.ShaderMaterial({
    uniforms: hexU, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false,
    vertexShader: "varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: /* glsl */ `uniform float uR; uniform float uAlpha; uniform float uTime; uniform float uCell; varying vec2 vP;
      ${PRISM_GLSL}
      float hexEdge(vec2 p) { // 육각 격자의 선(0 = 선 위)
        vec2 r = vec2(1.0, 1.7320508);
        vec2 h = r * 0.5;
        vec2 a = mod(p, r) - h;
        vec2 b = mod(p - h, r) - h;
        vec2 g = dot(a, a) < dot(b, b) ? a : b;
        vec2 q = abs(g);
        return 0.5 - max(dot(q, normalize(vec2(1.0, 1.7320508))), q.x);
      }
      void main() {
        float d = length(vP);
        float front = smoothstep(0.55, 0.98, d) * smoothstep(1.0, 0.97, d);
        vec2 w = vP * uR / uCell;
        float line = smoothstep(0.06, 0.0, hexEdge(w));
        vec3 col = prism(atan(vP.y, vP.x) / 6.28318 + d * 0.6 - uTime * 0.4);
        gl_FragColor = vec4(col * (line * 0.9 + 0.12), front * (line * 0.85 + 0.1) * uAlpha);
      }`,
  })));
  hex.rotation.x = -Math.PI / 2;
  hex.position.y = 0.1;
  root.add(hex);

  // 일곱 빛깔 빛의 날 — 처치한 자리에서 맵 끝까지 뻗는 세로 띠. 처음엔 한 장으로 겹쳐 있다가 부채처럼 펼쳐지며 돈다.
  const bladeU = PRISM_SPECTRUM.map((c) => ({ uColor: { value: c.clone() }, uAlpha: { value: 0 }, uTime: { value: 0 } }));
  const bladeGeo = keep(new THREE.PlaneGeometry(1, 1, 1, 1));
  bladeGeo.translate(0.5, 0.5, 0); // 밑동 · 안쪽 끝이 원점
  const blades = bladeU.map((u) => {
    const mesh = new THREE.Mesh(bladeGeo, keep(new THREE.ShaderMaterial({
      uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false,
      vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `uniform vec3 uColor; uniform float uAlpha; uniform float uTime; varying vec2 vUv;
        void main() {
          float along = pow(1.0 - vUv.x, 1.1) * smoothstep(0.0, 0.04, vUv.x);
          float vert = pow(1.0 - vUv.y, 2.2);
          float shimmer = 0.75 + 0.25 * sin(vUv.x * 60.0 - uTime * 14.0);
          gl_FragColor = vec4(uColor * (1.0 + 0.4 * (1.0 - vUv.y)), along * vert * shimmer * uAlpha);
        }`,
    })));
    mesh.frustumCulled = false;
    root.add(mesh);
    return mesh;
  });

  // 빛기둥 일곱 — 처치한 자리를 둘러 맵 곳곳에(맵 밖으로 나가지 않게) 빨강부터 보라까지.
  const ringR = THREE.MathUtils.clamp(reach * 0.42, height * 6, 140);
  const startA = Math.random() * Math.PI * 2;
  const pillars = PRISM_SPECTRUM.map((color, i) => {
    const a = startA + (i / 7) * Math.PI * 2;
    const wx = THREE.MathUtils.clamp(feet.x + Math.cos(a) * ringR, -bounds.halfWidth * 0.9, bounds.halfWidth * 0.9);
    const wz = THREE.MathUtils.clamp(feet.z + Math.sin(a) * ringR, -bounds.halfLength * 0.9, bounds.halfLength * 0.9);
    const pos = new THREE.Vector3(wx - feet.x, 0, wz - feet.z);
    const shaft = additive(beamTexture(), color);
    const shaftCore = additive(beamTexture(), 0xffffff);
    const base = new THREE.Mesh(ringGeo, basic(color));
    base.rotation.x = -Math.PI / 2;
    base.position.set(pos.x, 0.16, pos.z);
    root.add(base);
    // 마지막에 기둥 꼭대기에서 처치한 자리 위 한 점으로 모이는 빛줄기.
    const ray = new THREE.Mesh(keep(new THREE.CylinderGeometry(1, 1, 1, 10, 1, true).translate(0, 0.5, 0)), basic(color));
    ray.visible = false;
    root.add(ray);
    return { pos, color, at: 0.9 + i * 0.22, shaft, shaftCore, base, ray };
  });

  // 마지막의 거대한 프리즘 — 처치한 자리 위 하늘에 떠올라 번쩍이고 부서진다.
  const APEX_Y = height * 11;
  const apex = new THREE.Sprite(keep(new THREE.SpriteMaterial({ map: iconTexture("prism"), transparent: true, depthWrite: false, fog: false, opacity: 0 })));
  apex.position.y = APEX_Y;
  apex.renderOrder = 3;
  root.add(apex);
  const apexHalo = additive(softTexture(), 0xffffff);
  apexHalo.position.y = APEX_Y;

  const field = particleField(root, MAX_PARTICLES, keep);
  const chest = new THREE.Vector3(0, height * 0.6, 0);
  const _up = new THREE.Vector3(0, 1, 0);
  const _from = new THREE.Vector3();
  const _span = new THREE.Vector3();

  let t = 0;
  let struck = false;
  let shattered = false;
  let rainAcc = 0;
  const _toKill = new THREE.Vector3();
  function update(dt) {
    t += dt;
    if (t >= PRISM_LIFE + 1.2) return false;
    const fadeAll = 1 - ramp(t, PRISM_LIFE - 1.0, PRISM_LIFE);

    // 0~0.45초 락온 — 하늘의 조준선이 돌며 좁혀 들고, 바닥 고리도 조여 든다.
    const lock = ramp(t, 0, STRIKE);
    const retGone = ramp(t, STRIKE, STRIKE + 0.35);
    reticle.visible = retGone < 1;
    const retS = height * 4.2 * (2.6 - easeOut(lock) * 1.6) * (1 - retGone * 0.7);
    reticle.scale.setScalar(Math.max(0.01, retS));
    reticle.rotation.z = (1 - easeOut(lock)) * 2.4 + t * 0.4;
    retMat.opacity = Math.min(1, lock * 3) * (1 - retGone) * 0.9;
    groundLock.visible = retGone < 1;
    groundLock.scale.setScalar(Math.max(0.01, height * (3.2 - easeOut(lock) * 2.4)));
    groundLock.material.opacity = Math.min(1, lock * 3) * (1 - retGone) * 0.8;

    // 0.45초 빛이 하늘에서 내리꽂힌다 — 위에서 아래로 길어지며 떨어지고, 굵게 섰다가 가늘어진다. 마지막에 다시 굵어진다.
    const drop = easeOut(ramp(t, STRIKE - 0.08, STRIKE));
    if (t >= STRIKE && !struck) {
      struck = true;
      for (let n = 0; n < 160; n++) { // 터지는 순간 사방으로 튀는 무지갯빛 불티
        const a = Math.random() * Math.PI * 2;
        const b = Math.random() * 1.2;
        const v = height * (3 + Math.random() * 4);
        field.emit(0, chest.y, 0, Math.cos(a) * Math.cos(b) * v, Math.sin(b) * v, Math.sin(a) * Math.cos(b) * v,
          { life: 0.9 + Math.random() * 0.6, drag: 1.6, grav: -height * 0.8, sz: height * 0.11, color: PRISM_SPECTRUM[n % 7], white: n % 5 === 0 ? 0.6 : 0.15 });
      }
    }
    const beamH = 260;
    const finaleK = Math.max(0, 1 - Math.abs(t - APEX) / 0.5);
    const beamFade = 1 - ramp(t, PRISM_LIFE - 1.4, PRISM_LIFE - 0.4);
    const thick = height * ((1.6 - ramp(t, STRIKE, STRIKE + 1.8) * 1.1) + finaleK * 0.6);
    const len = beamH * drop;
    for (const [sp, w, op] of [[beam, 1, 0.8], [beamCore, 0.32, 1]]) {
      sp.visible = drop > 0 && beamFade > 0;
      sp.scale.set(thick * w, Math.max(0.01, len), 1);
      sp.position.y = beamH - len / 2;
      sp.material.opacity = beamFade * op;
    }
    prismRgb(t * 0.5, beam.material.color);
    const blast = ramp(t, STRIKE, STRIKE + 0.55);
    flashCore.visible = t >= STRIKE && blast < 1;
    flashCore.scale.setScalar(height * (0.4 + easeOut(blast) * 4.2));
    flashCore.material.opacity = 1 - blast;

    // 충격파 · 육각 격자 물결.
    rings.forEach((ring, i) => {
      const k = ramp(t, ring.userData.at, ring.userData.at + 1.6);
      ring.visible = k > 0 && k < 1;
      ring.scale.setScalar(Math.max(0.01, 2 + easeOut(k) * reach));
      ring.material.opacity = (1 - k) * 0.65;
      prismRgb(t * 0.4 + i * 0.25, ring.material.color);
    });
    const hk = ramp(t, STRIKE, STRIKE + 2.0);
    hex.visible = hk > 0 && hk < 1;
    hexU.uR.value = Math.max(0.01, 2 + easeOut(hk) * reach);
    hex.scale.setScalar(hexU.uR.value);
    hexU.uAlpha.value = (1 - hk) * 0.75;
    hexU.uTime.value = t;

    // 일곱 빛깔 빛의 날 — 한 장으로 겹쳐 있다가 부채처럼 펼쳐지며(0.55~0.95초) 맵을 쓸고 돈다.
    const bladeIn = ramp(t, SPLIT, SPLIT + 0.25);
    const bladeOut = 1 - ramp(t, 2.5, 2.9);
    const spread = easeOut(ramp(t, SPLIT, SPLIT + 0.4));
    const base = startA + t * 0.9;
    blades.forEach((mesh, i) => {
      const a = base + spread * (i / 7) * Math.PI * 2;
      mesh.visible = bladeIn > 0 && bladeOut > 0;
      mesh.rotation.set(0, -a, 0);
      mesh.scale.set(reach * (0.3 + 0.7 * easeOut(bladeIn)), height * (1.5 + Math.sin(t * 3 + i) * 0.2), 1);
      bladeU[i].uAlpha.value = bladeIn * bladeOut * 0.45; // 세면 지나갈 때 내 화면을 통째로 물들여 다음 교전을 가린다(찍어 보고 줄였다)
      bladeU[i].uTime.value = t;
    });

    // 빛기둥 일곱 — 차례로 솟아 숨 쉬다가, 마지막에 빛줄기를 쏘아 올리고 사그라든다.
    for (const p of pillars) {
      const rise = easeOut(ramp(t, p.at, p.at + 0.35));
      const pFade = 1 - ramp(t, SHATTER, SHATTER + 0.8);
      const H = height * 16 * rise;
      const w = height * (0.9 + Math.sin(t * 4 + p.at * 5) * 0.08) * (1 + Math.max(0, 1 - Math.abs(t - CONVERGE) / 0.4) * 0.5);
      for (const [sp, ww, op] of [[p.shaft, 1, 0.75], [p.shaftCore, 0.35, 0.9]]) {
        sp.visible = rise > 0 && pFade > 0;
        sp.scale.set(w * ww, Math.max(0.01, H), 1);
        sp.position.set(p.pos.x, H / 2, p.pos.z);
        sp.material.opacity = pFade * op;
      }
      const bk = ramp(t, p.at, p.at + 1.0);
      p.base.visible = bk > 0 && bk < 1;
      p.base.scale.setScalar(Math.max(0.01, height * (0.4 + easeOut(bk) * 4)));
      p.base.material.opacity = (1 - bk) * 0.8;
      if (t > p.at && t < p.at + 0.5) { // 솟을 때 위로 피어오르는 불티
        for (let n = 0; n < 3; n++) {
          field.emit(p.pos.x + (Math.random() - 0.5) * height * 0.6, height * 0.3, p.pos.z + (Math.random() - 0.5) * height * 0.6,
            (Math.random() - 0.5) * height, height * (5 + Math.random() * 4), (Math.random() - 0.5) * height,
            { life: 1.0, drag: 0.6, grav: -height * 0.5, sz: height * 0.1, color: p.color, white: 0.3 });
        }
      }
      // 마지막 — 기둥 꼭대기에서 처치한 자리 위 한 점으로 빛줄기가 뻗는다.
      const cv = ramp(t, CONVERGE, APEX);
      const cvFade = 1 - ramp(t, APEX, APEX + 0.35);
      p.ray.visible = cv > 0 && cvFade > 0;
      if (p.ray.visible) {
        _from.set(p.pos.x, height * 16, p.pos.z);
        _span.set(0, APEX_Y, 0).sub(_from);
        const L = _span.length();
        p.ray.position.copy(_from);
        p.ray.quaternion.setFromUnitVectors(_up, _span.normalize());
        p.ray.scale.set(height * 0.08, Math.max(0.01, L * easeOut(cv)), height * 0.08);
        p.ray.material.opacity = cvFade * 0.85;
      }
    }

    // 무지갯빛 유리 조각 비 — 맵 전체 하늘에서 반짝이며 떨어진다.
    if (t > 1.0 && t < 4.0) {
      rainAcc += dt * 140;
      while (rainAcc >= 1) {
        rainAcc -= 1;
        const wx = (Math.random() * 2 - 1) * bounds.halfWidth;
        const wz = (Math.random() * 2 - 1) * bounds.halfLength;
        field.emit(wx - feet.x, height * (10 + Math.random() * 8), wz - feet.z, (Math.random() - 0.5) * 2, -height * (2.2 + Math.random() * 1.6), (Math.random() - 0.5) * 2,
          { life: 2.2 + Math.random() * 1.2, drag: 0.2, sz: height * (0.08 + Math.random() * 0.06), color: PRISM_SPECTRUM[Math.floor(Math.random() * 7)], white: 0.35, twinkle: true });
      }
    }

    // 마지막의 거대한 프리즘 — 떠올라 번쩍이고(3.35초), 부서지며 조각이 쏟아진다(3.6초).
    const show = ramp(t, APEX - 0.05, APEX + 0.2);
    const gone = ramp(t, SHATTER, SHATTER + 0.25);
    apex.visible = show > 0 && gone < 1;
    const as = height * 7 * (0.3 + 0.7 * easeOut(show)) * (1 + gone * 0.4);
    apex.scale.set(as, as, 1);
    apex.material.opacity = show * (1 - gone);
    apex.material.rotation = (t - APEX) * 0.6;
    apexHalo.visible = apex.visible;
    apexHalo.scale.setScalar(as * 1.8);
    apexHalo.material.opacity = 0.6 * show * (1 - gone);
    if (t >= SHATTER && !shattered) {
      shattered = true;
      for (let n = 0; n < 260; n++) {
        const a = Math.random() * Math.PI * 2;
        const b = Math.acos(Math.random() * 2 - 1);
        const v = height * (2.5 + Math.random() * 3.5);
        field.emit(0, APEX_Y, 0, Math.sin(b) * Math.cos(a) * v, Math.cos(b) * v, Math.sin(b) * Math.sin(a) * v,
          { life: 1.6 + Math.random() * 0.8, drag: 1.3, grav: -height * 1.1, sz: height * 0.13, color: PRISM_SPECTRUM[n % 7], white: n % 4 === 0 ? 0.6 : 0.1, twinkle: n % 3 === 0 });
      }
    }

    // 하늘 — 보는 사람의 카메라를 따라다니고, 무지개는 처치한 쪽 하늘에 걸린다.
    const camera = getCamera?.();
    const dim = ramp(t, 0.05, 0.5) * fadeAll;
    sky.visible = !!camera && dim > 0;
    if (camera) {
      sky.position.copy(camera.position);
      _toKill.copy(feet).sub(camera.position).setY(0);
      if (_toKill.lengthSq() < 1) _toKill.set(0, 0, -1);
      _toKill.normalize();
      skyU.uCenter.value.set(_toKill.x * 0.94, -0.34, _toKill.z * 0.94).normalize();
      skyU.uSide.value.set(-_toKill.z, 0, _toKill.x);
    }
    skyU.uAlpha.value = dim;
    skyU.uArc.value = ramp(t, 1.2, 2.4) * fadeAll;
    skyU.uFlash.value = (Math.max(0, 1 - Math.abs(t - STRIKE) / 0.25) + Math.max(0, 1 - Math.abs(t - APEX) / 0.3)) * dim;
    skyU.uTime.value = t;

    field.step(dt, t);
    return true;
  }
  function dispose() {
    scene.remove(root);
    scene.remove(sky);
    for (const x of disposables) x.dispose?.();
  }
  return { update, dispose };
}
