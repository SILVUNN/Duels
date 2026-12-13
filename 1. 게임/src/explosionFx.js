// 폭발과 로켓의 눈에 보이는 것(사용자 요청 — "RPG 범위를 넓혀주고 더 리얼하게. 터지는것도 더 크고
// 더 소리 좋게"). 규칙의 원본은 0. 설계/5. 아이템/총기류/0. 무기 개요.md "RPG — 더 크고 리얼하게".
//
// 예전 폭발은 **주황 구체 하나**가 0.3초 동안 커지며 옅어지는 것뿐이었다. 이제 실제 폭발의 층을
// 쌓는다:
//   1. 섬광   — 하얗게 번쩍이는 심(0.12초) + 주변을 순간 밝히는 조명
//   2. 불덩이 — 흰노랑 → 주황 → 짙은 빨강으로 식으며 부풀어 오르는 불 뭉치 여럿(가산 혼합)
//   3. 충격파 — 맞은 면을 따라 빠르게 퍼지는 고리
//   4. 파편   — 사방으로 튀어 포물선으로 떨어지는 불티(바닥에서 한 번 튄다)
//   5. 흙먼지 — 바닥에서 터지면 둘레로 낮게 퍼지는 먼지 고리
//   6. 연기   — 불이 꺼진 뒤 천천히 피어오르며 넓어지는 검은 연기(3초 남짓)
//   7. 그을음 — 맞은 바닥·벽에 남는 검게 탄 자국(10초 뒤 서서히 사라진다)
// 로켓은 몸통·탄두·날개를 갖춘 모델이 제 축으로 돌며 날아가고, 꼬리에서 불꽃이 일렁이며 연기 줄을
// 길게 남긴다(꼬리 불빛이 주변을 물들인다).
//
// **판정은 여기서 하지 않는다** — 데미지·넉백은 main.js(explodeRocket 등)가 그대로 한다. weaponFx.js와
// 같은 원칙이다(효과가 판정을 바꾸면 밸런스가 효과 코드에 숨는다).
//
// 입자는 전부 미리 만들어 둔 풀(pool)에서 꺼내 쓴다 — 터질 때마다 메시를 새로 만들면 연사(RPG 0.43초)
// 중에 메모리가 계속 할당된다. 조명도 미리 두 개(폭발용·로켓 꼬리용)만 장면에 넣어 두고 세기만
// 바꾼다 — three.js는 조명 **개수**가 바뀌면 모든 재질의 셰이더를 다시 만들어 화면이 끊긴다.

import * as THREE from "three";
import {
  drawVoidDisk, pixelCells, pixelLathe, pixelText, pixelTextWidth, PIXEL_COLORS, PIXEL_RPG_ROCKET, PIXEL_RPG_FINS, ARCADE_HUES, arcadeBombCells,
} from "./skinArt.js";

// ── 텍스처 ─────────────────────────────────────────────────────────────────────
function canvasTex(size, draw) {
  try {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    draw(canvas.getContext("2d"), size);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  } catch {
    return null; // 캔버스가 없는 환경(테스트) — 텍스처 없는 사각 스프라이트가 된다
  }
}

// 부드러운 원 — 섬광·불티·꼬리 불꽃.
const softTex = () => canvasTex(64, (g, s) => {
  const grad = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(0.3, "rgba(255,255,255,0.8)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, s, s);
});

// 뭉게뭉게한 덩어리 — 불덩이·연기. 원 하나면 "공"으로 보여서, 크기가 다른 흐린 원 여럿을 겹쳐
// 가장자리를 울퉁불퉁하게 만든다.
const puffTex = () => canvasTex(128, (g, s) => {
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < 26; i++) {
    const a = rnd() * Math.PI * 2;
    // 덩어리가 캔버스 가장자리에 닿으면 거기서 잘려 연기가 네모나게 보인다(찍어 보니 그랬다) — 중심
    // 거리 + 반지름이 캔버스 반(0.5)을 넘지 않게 잡는다.
    const d = rnd() * s * 0.15;
    const x = s / 2 + Math.cos(a) * d;
    const y = s / 2 + Math.sin(a) * d;
    const r = s * (0.12 + rnd() * 0.18);
    const grad = g.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, `rgba(255,255,255,${0.32 + rnd() * 0.25})`);
    grad.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, s, s);
  }
});

// 그을음 — 가운데가 가장 검고 바깥으로 튄 얼룩. 일반 혼합으로 바닥·벽 위에 얹는다.
const scorchTex = () => canvasTex(256, (g, s) => {
  let seed = 3;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const base = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  base.addColorStop(0, "rgba(8,6,5,0.95)");
  base.addColorStop(0.45, "rgba(14,11,9,0.75)");
  base.addColorStop(0.8, "rgba(20,16,12,0.25)");
  base.addColorStop(1, "rgba(20,16,12,0)");
  g.fillStyle = base;
  g.fillRect(0, 0, s, s);
  for (let i = 0; i < 40; i++) {
    const a = rnd() * Math.PI * 2;
    const d = s * (0.2 + rnd() * 0.28);
    const r = s * (0.02 + rnd() * 0.05);
    g.fillStyle = `rgba(10,8,6,${0.25 + rnd() * 0.4})`;
    g.beginPath();
    g.arc(s / 2 + Math.cos(a) * d, s / 2 + Math.sin(a) * d, r, 0, Math.PI * 2);
    g.fill();
  }
});

// ── 색 ────────────────────────────────────────────────────────────────────────
const FIRE_HOT = new THREE.Color(0xfff3c4);
const FIRE_MID = new THREE.Color(0xffa63a);
const FIRE_COOL = new THREE.Color(0xd8451c);
const FIRE_DARK = new THREE.Color(0x3a1a0c);
const SMOKE_DARK = new THREE.Color(0x2b2724);
const SMOKE_LIGHT = new THREE.Color(0x6b655e);
const TRAIL_SMOKE = new THREE.Color(0xc9c3ba);
const DUST = new THREE.Color(0x8f8576);
const SPLASH_DROP = new THREE.Color(0xa8dcff);
const SPLASH_MIST = new THREE.Color(0xdff2ff);
const VOID_HOT = new THREE.Color(0xf6e6ff);
const VOID_MID = new THREE.Color(0xa64dff);
const VOID_COOL = new THREE.Color(0x4a1fb8);
const VOID_DARK = new THREE.Color(0x140a2e);
const VOID_SMOKE_DARK = new THREE.Color(0x1a1030);
const VOID_SMOKE_LIGHT = new THREE.Color(0x4a3a78);
const PIXEL_BLAST = [0xffffff, 0xffe26a, 0xff9a24, 0xe0401e, 0x6b1a10].map((c) => new THREE.Color(c)); // 섞이지 않고 칸으로 끊겨 바뀐다
const VOID_LIGHT = 0xa64dff;
const BLAST_LIGHT = 0xffa860;
const TAIL_LIGHT = 0xff8a3a;
const ANGEL_LIGHT = 0xffe3a0;
const ECLIPSE_LIGHT = 0xe8eeff;
const ECLIPSE_MIST_LIGHT = new THREE.Color(0xe2e9ff); // 월식 런처의 달가루 안개 — 은빛에서 푸른 회색으로 식는다
const ECLIPSE_MIST_DARK = new THREE.Color(0x7d88b4);

// 월식 런처 — 해의 코로나. 가운데는 비고(검은 달이 들어앉는다) 가장자리가 하얗게 타며, 바깥으로 길고 짧은 빛살이 뻗는다.
function drawCorona(c, size) {
  const h = size / 2;
  const glow = c.createRadialGradient(h, h, h * 0.3, h, h, h);
  glow.addColorStop(0, "rgba(255,255,255,0)");
  glow.addColorStop(0.4, "rgba(255,255,255,0)");
  glow.addColorStop(0.45, "rgba(255,255,255,1)");
  glow.addColorStop(0.52, "rgba(255,246,226,0.75)");
  glow.addColorStop(0.7, "rgba(230,236,255,0.22)");
  glow.addColorStop(1, "rgba(220,230,255,0)");
  c.fillStyle = glow;
  c.fillRect(0, 0, size, size);
  c.save();
  c.translate(h, h);
  c.globalCompositeOperation = "lighter";
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2 + rnd() * 0.08;
    const len = h * (0.62 + rnd() * 0.36);
    const g = c.createLinearGradient(0, 0, Math.cos(a) * len, Math.sin(a) * len);
    g.addColorStop(0.42, "rgba(255,250,236,0.55)");
    g.addColorStop(1, "rgba(220,230,255,0)");
    c.strokeStyle = g;
    c.lineWidth = 1 + rnd() * 2.5;
    c.beginPath();
    c.moveTo(Math.cos(a) * h * 0.44, Math.sin(a) * h * 0.44);
    c.lineTo(Math.cos(a) * len, Math.sin(a) * len);
    c.stroke();
  }
  c.restore();
}
// 다이아몬드 반지 — 네 갈래로 길게 뻗는 별빛.
function drawGlint(c, size) {
  const h = size / 2;
  const core = c.createRadialGradient(h, h, 0, h, h, h * 0.35);
  core.addColorStop(0, "rgba(255,255,255,1)");
  core.addColorStop(1, "rgba(255,255,255,0)");
  c.fillStyle = core;
  c.fillRect(0, 0, size, size);
  for (const [w, l] of [[0.07, 1], [0.035, 0.62]]) {
    for (const rot of l === 1 ? [0, Math.PI / 2] : [Math.PI / 4, -Math.PI / 4]) {
      c.save();
      c.translate(h, h);
      c.rotate(rot);
      const g = c.createLinearGradient(-h * l, 0, h * l, 0);
      g.addColorStop(0, "rgba(255,255,255,0)");
      g.addColorStop(0.5, "rgba(255,255,255,0.95)");
      g.addColorStop(1, "rgba(255,255,255,0)");
      c.fillStyle = g;
      c.beginPath();
      c.ellipse(0, 0, h * l, h * w, 0, 0, Math.PI * 2);
      c.fill();
      c.restore();
    }
  }
}

const _v = new THREE.Vector3();
const _c = new THREE.Color();
const _q = new THREE.Quaternion();
const _up = new THREE.Vector3(0, 1, 0);
const SPIKE_BREAK = { count: 6, speed: 9, spread: 1, colors: [0xbff4ff, 0xffffff], life: 0.34, size: 0.3, grav: 16 };

// 스프라이트 풀 하나. blending은 가산(불) 또는 일반(연기). 꺼내 쓸 때마다 다음 자리로 돈다 —
// 다 차면 가장 오래된 입자를 덮어쓴다(폭발이 몰려도 메모리는 그대로).
function pool(scene, count, tex, additive) {
  const items = [];
  for (let i = 0; i < count; i++) {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: tex, transparent: true, depthWrite: false, opacity: 0,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, fog: !additive,
    }));
    sprite.visible = false;
    sprite.renderOrder = additive ? 3 : 2;
    scene.add(sprite);
    items.push({ sprite, vel: new THREE.Vector3(), age: 0, life: 1, size0: 1, size1: 1, alive: false, kind: 0, drag: 0, grav: 0, spin: 0, delay: 0, bounced: false, strength: 1 });
  }
  let cursor = 0;
  return {
    items,
    take() {
      const p = items[cursor];
      cursor = (cursor + 1) % count;
      p.alive = true;
      p.age = 0;
      p.delay = 0;
      p.bounced = false;
      p.strength = 1;
      p.sprite.material.rotation = Math.random() * Math.PI * 2;
      return p;
    },
    clear() {
      for (const p of items) { p.alive = false; p.sprite.visible = false; }
    },
  };
}

// 깃털 한 장 — 가운데 깃대에서 양옆으로 결이 뻗는다.
function featherTex() {
  return canvasTex(64, (c, size) => {
    const s = size / 64;
    c.fillStyle = "#fffaf0";
    c.beginPath();
    c.moveTo(32 * s, 2 * s);
    c.bezierCurveTo(44 * s, 14 * s, 42 * s, 42 * s, 31 * s, 56 * s);
    c.bezierCurveTo(21 * s, 44 * s, 22 * s, 16 * s, 32 * s, 2 * s);
    c.fill();
    c.strokeStyle = "rgba(214,176,96,0.75)";
    c.lineWidth = 0.9 * s;
    c.beginPath();
    c.moveTo(32 * s, 6 * s);
    c.lineTo(32 * s, 62 * s);
    c.stroke();
    c.strokeStyle = "rgba(214,190,150,0.5)";
    c.lineWidth = 0.8 * s;
    for (let i = 0; i < 7; i++) {
      for (const side of [-1, 1]) {
        c.beginPath();
        c.moveTo(32 * s, (16 + i * 5.4) * s);
        c.lineTo((32 + side * 8) * s, (9 + i * 5) * s);
        c.stroke();
      }
    }
  });
}

export function createExplosionFx(scene) {
  const soft = softTex();
  const puff = puffTex();
  const fire = pool(scene, 120, puff, true);
  const smoke = pool(scene, 110, puff, false);
  const sparks = pool(scene, 140, soft, true);
  const trail = pool(scene, 240, puff, false);
  const flashes = pool(scene, 6, soft, true);
  const pixels = pool(scene, 300, null, false); // 그림 없는 스프라이트는 꽉 찬 네모다 — 픽셀 폭탄의 파편
  const feathers = pool(scene, 90, featherTex(), false); // 천사 RPG의 깃털

  // 천사 RPG의 빛기둥 — 하늘에서 내려온 듯 바닥이 밝고 위로 갈수록 사라지는 원통. 둘씩 겹쳐 쓴다.
  const pillarTex = canvasTex(64, (c, size) => {
    const grad = c.createLinearGradient(0, 0, 0, size);
    grad.addColorStop(0, "rgba(255,240,190,0)");
    grad.addColorStop(0.35, "rgba(255,236,176,0.5)");
    grad.addColorStop(1, "rgba(255,250,226,1)");
    c.fillStyle = grad;
    c.fillRect(0, 0, size, size);
  });
  const pillarGeo = new THREE.CylinderGeometry(1, 1, 1, 28, 1, true);
  pillarGeo.translate(0, 0.5, 0);
  const pillars = Array.from({ length: 4 }, () => {
    const mesh = new THREE.Mesh(pillarGeo, new THREE.MeshBasicMaterial({
      map: pillarTex, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false,
    }));
    mesh.visible = false;
    mesh.renderOrder = 3;
    scene.add(mesh);
    return { mesh, age: 0, life: 1, radius: 1, alive: false };
  });
  let pillarCursor = 0;

  // 크리스탈 폭탄이 터질 때 땅에서 솟는 결정 가시 — 터질 때마다 만들지 않도록 돌려 쓴다. 재질이 하나라 투명도를 따로 못 주니 사라질 때는 줄어든다.
  const spikeGeo = new THREE.ConeGeometry(0.5, 1, 6).translate(0, 0.5, 0);
  const spikeMat = new THREE.MeshStandardMaterial({ color: 0xa8e8ff, emissive: 0x2a7fd8, emissiveIntensity: 0.9, roughness: 0.08, metalness: 0.2, flatShading: true });
  const spikes = Array.from({ length: 30 }, () => {
    const mesh = new THREE.Mesh(spikeGeo, spikeMat);
    mesh.visible = false;
    scene.add(mesh);
    return { mesh, age: 0, life: 1, width: 1, length: 1, alive: false, broken: false };
  });
  let spikeCursor = 0;

  // 코인 런처의 폭발에 뜨는 "BOOM!" — 칸으로 찍은 글자판을 돌려 쓴다.
  const boomSigns = [];
  function makeBoomSign() {
    const canvas = document.createElement("canvas");
    canvas.width = 128;
    canvas.height = 40;
    const g = canvas.getContext("2d");
    const text = "BOOM!";
    const x = Math.round((128 - pixelTextWidth(text, 4)) / 2);
    for (const [dx, dy] of [[-2, 0], [2, 0], [0, -2], [0, 2], [2, 2]]) pixelText(g, text, x + dx, 8 + dy, 4, "#1b0f3a");
    [...text].forEach((ch, i) => pixelText(g, ch, x + i * 16, 8, 4, `#${ARCADE_HUES[(i * 2 + 2) % 8].toString(16).padStart(6, "0")}`));
    const tex = new THREE.CanvasTexture(canvas);
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
    tex.colorSpace = THREE.SRGBColorSpace;
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, fog: false }));
    sprite.visible = false;
    sprite.renderOrder = 4;
    scene.add(sprite);
    return { sprite, age: -1, base: 1 };
  }

  // 충격파 고리 — 맞은 면을 따라 눕는다.
  const ringGeo = new THREE.RingGeometry(0.86, 1, 64);
  const rings = [];
  for (let i = 0; i < 8; i++) { // 신성 스킨의 폭발은 셋씩 쓴다 — 넷이면 겹칠 때 서로 빼앗았다
    const mesh = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({
      color: 0xffe3b0, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    }));
    mesh.visible = false;
    scene.add(mesh);
    rings.push({ mesh, age: 0, life: 0.4, radius: 1, alive: false });
  }
  let ringCursor = 0;

  // 그을음 자국 — 최대 12개, 넘으면 가장 오래된 것부터 다시 쓴다.
  const scorchGeo = new THREE.PlaneGeometry(1, 1);
  const scorchMat = scorchTex();
  const scorches = [];
  for (let i = 0; i < 12; i++) {
    const mesh = new THREE.Mesh(scorchGeo, new THREE.MeshBasicMaterial({
      map: scorchMat, transparent: true, opacity: 0, depthWrite: false,
      polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
    }));
    mesh.visible = false;
    scene.add(mesh);
    scorches.push({ mesh, age: 0, alive: false });
  }
  let scorchCursor = 0;

  // 조명 둘 — 폭발 섬광, 로켓 꼬리 불빛. 개수를 바꾸지 않으려고 늘 장면에 두고 세기만 바꾼다.
  const blastLight = new THREE.PointLight(BLAST_LIGHT, 0, 90, 2);
  scene.add(blastLight);
  const tailLight = new THREE.PointLight(TAIL_LIGHT, 0, 26, 2);
  scene.add(tailLight);
  let blastLightPeak = 0;
  let blastLightAge = 1;

  // 공허 런처 폭발의 검은 구 — 입자로는 "검정"을 그릴 수 없어(가산 혼합은 밝게만 한다) 메시를 따로 둔다.
  const voidCoreGeo = new THREE.SphereGeometry(1, 28, 20);
  const voidCores = [];
  for (let i = 0; i < 3; i++) {
    const mesh = new THREE.Mesh(voidCoreGeo, new THREE.MeshBasicMaterial({ color: 0x030106 }));
    mesh.visible = false;
    scene.add(mesh);
    voidCores.push({ mesh, age: 0, life: 0.34, radius: 1, alive: false });
  }
  let voidCoreCursor = 0;

  // 월식 런처 — 폭발 때 검은 달 뒤에서 타오르는 코로나와, 터지기 직전 가장자리에 번쩍이는 다이아몬드 반지.
  const coronaTex = canvasTex(256, drawCorona);
  const glintTex = canvasTex(128, drawGlint);
  const eclipseSprite = (map) => {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    sprite.visible = false;
    scene.add(sprite);
    return { sprite, age: 0, life: 1, radius: 1, delay: 0, alive: false };
  };
  const coronas = Array.from({ length: 3 }, () => eclipseSprite(coronaTex));
  const glints = Array.from({ length: 3 }, () => {
    const gl = eclipseSprite(glintTex);
    gl.sprite.material.depthTest = false; // 검은 달 가장자리의 빛 한 점 — 달에 가려지지 않게 늘 위에 그린다
    gl.sprite.renderOrder = 6;
    return gl;
  });
  let coronaCursor = 0;
  let glintCursor = 0;

  // ── 폭발 ──
  // position: 터진 자리, normal: 맞은 면이 바라보는 방향(허공이면 위), size: 크기 배율(RPG 1,
  // 수류탄 0.8, C4 1.3), onGround: 바닥에서 터졌나(흙먼지 고리·그을음).
  function explode(position, { normal = _up, size = 1, scorch = true } = {}) {
    const n = normal.clone().normalize();
    const S = size;

    // 1) 섬광 — 큰 흰 원 하나가 순간 번쩍.
    const f = flashes.take();
    f.kind = 0;
    f.life = 0.16;
    f.size0 = 14 * S;
    f.size1 = 32 * S;
    f.vel.set(0, 0, 0);
    f.drag = 0;
    f.grav = 0;
    f.sprite.position.copy(position).addScaledVector(n, 0.8);
    f.sprite.material.color.set(0xfff6dc);
    f.sprite.visible = true;
    blastLight.color.set(BLAST_LIGHT);
    blastLight.position.copy(position).addScaledVector(n, 2.5);
    blastLightPeak = 1500 * S;
    blastLightAge = 0;

    // 2) 불덩이 — 면 바깥쪽 반구로 부풀어 오른다. 처음 0.05초 안에 차례로 터지게 살짝씩 늦춘다.
    const fireCount = Math.round(28 * S);
    for (let i = 0; i < fireCount; i++) {
      const p = fire.take();
      p.kind = 1;
      p.delay = Math.random() * 0.05;
      p.life = 0.6 + Math.random() * 0.6;
      p.size0 = (3 + Math.random() * 2.5) * S;
      p.size1 = (10 + Math.random() * 7) * S;
      randomHemisphere(_v, n);
      p.sprite.position.copy(position).addScaledVector(_v, Math.random() * 3 * S).addScaledVector(n, 1.2 * S);
      p.vel.copy(_v).multiplyScalar((10 + Math.random() * 18) * S);
      p.vel.y += 3 * S; // 뜨거운 공기는 위로
      p.drag = 3.2;
      p.grav = -2; // 음수 = 위로 뜬다
      p.spin = (Math.random() - 0.5) * 2;
      p.sprite.visible = false;
    }

    // 3) 충격파 고리.
    const r = rings[ringCursor];
    ringCursor = (ringCursor + 1) % rings.length;
    r.alive = true;
    r.age = 0;
    r.delay = 0;
    r.life = 0.42;
    r.radius = 20 * S;
    r.mesh.material.color.set(0xffe3b0);
    r.mesh.position.copy(position).addScaledVector(n, 0.15);
    r.mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), n);
    r.mesh.visible = true;

    // 4) 파편 불티 — 빠르게 튀어 포물선으로 떨어지고, 바닥에서 한 번 튄다.
    const sparkCount = Math.round(42 * S);
    for (let i = 0; i < sparkCount; i++) {
      const p = sparks.take();
      p.kind = 2;
      p.life = 0.6 + Math.random() * 0.9;
      p.size0 = (0.45 + Math.random() * 0.45) * S;
      p.size1 = p.size0 * 0.4;
      randomHemisphere(_v, n, 0.25);
      p.sprite.position.copy(position).addScaledVector(n, 0.4);
      p.vel.copy(_v).multiplyScalar((26 + Math.random() * 38) * S);
      p.drag = 0.6;
      p.grav = 42;
      p.sprite.material.color.set(Math.random() < 0.5 ? 0xffd27a : 0xff9a3c);
      p.sprite.visible = true;
    }

    // 5) 흙먼지 고리 — 바닥(면이 위를 볼 때)에서만. 둘레로 낮게 퍼진다.
    if (n.y > 0.7) {
      const dustCount = Math.round(14 * S);
      for (let i = 0; i < dustCount; i++) {
        const p = smoke.take();
        p.kind = 4;
        const a = (i / dustCount) * Math.PI * 2 + Math.random() * 0.3;
        p.delay = 0.02;
        p.life = 1.1 + Math.random() * 0.6;
        p.size0 = 3 * S;
        p.size1 = (10 + Math.random() * 5) * S;
        p.sprite.position.set(position.x + Math.cos(a) * 1.5 * S, position.y + 0.8 * S, position.z + Math.sin(a) * 1.5 * S);
        p.vel.set(Math.cos(a), 0.12, Math.sin(a)).multiplyScalar((26 + Math.random() * 12) * S);
        p.drag = 3.4;
        p.grav = -0.6;
        p.sprite.visible = false;
      }
    }

    // 6) 연기 — 불이 꺼질 즈음부터 천천히 피어오른다.
    const smokeCount = Math.round(22 * S);
    for (let i = 0; i < smokeCount; i++) {
      const p = smoke.take();
      p.kind = 3;
      p.delay = 0.12 + Math.random() * 0.25;
      p.life = 3 + Math.random() * 1.6;
      p.size0 = (5 + Math.random() * 3) * S;
      p.size1 = (18 + Math.random() * 10) * S;
      randomHemisphere(_v, n);
      p.sprite.position.copy(position).addScaledVector(_v, Math.random() * 4 * S).addScaledVector(n, 2 * S);
      p.vel.copy(_v).multiplyScalar((2 + Math.random() * 5) * S);
      p.vel.y += (2.5 + Math.random() * 2.5) * S;
      p.drag = 0.9;
      p.grav = -0.8;
      p.spin = (Math.random() - 0.5) * 0.6;
      p.sprite.visible = false;
    }

    // 7) 그을음 — 맞은 면에 붙인다(면 방향으로 눕혀 살짝 띄운다).
    if (scorch) {
      const s = scorches[scorchCursor];
      scorchCursor = (scorchCursor + 1) % scorches.length;
      s.alive = true;
      s.age = 0;
      s.mesh.position.copy(position).addScaledVector(n, 0.04);
      s.mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), n);
      s.mesh.rotateZ(Math.random() * Math.PI * 2);
      const sc = (11 + Math.random() * 3) * S;
      s.mesh.scale.set(sc, sc, 1);
      s.mesh.material.color.set(0xffffff);
      s.mesh.material.opacity = 0.85;
      s.mesh.visible = true;
    }
  }

  // 픽셀 폭탄의 폭발 — 불덩이·연기 대신 네모난 도트가 사방으로 튄다. 색과 크기가 부드럽게 변하지 않고 칸으로 끊긴다.
  function pixelBlast(position, { normal = _up, size = 1, scorch = true } = {}) {
    const n = normal.clone().normalize();
    const S = size;
    blastLight.color.set(BLAST_LIGHT);
    blastLight.position.copy(position).addScaledVector(n, 2.5);
    blastLightPeak = 1300 * S;
    blastLightAge = 0;
    for (let i = 0; i < 112; i++) {
      const p = pixels.take();
      p.kind = 14;
      p.life = 0.42 + Math.random() * 0.62;
      p.size0 = (1 + Math.floor(Math.random() * 3)) * 1.05 * S; // 크기도 몇 칸으로 끊는다
      p.size1 = p.size0;
      randomHemisphere(_v, n, 0.08);
      p.sprite.position.copy(position).addScaledVector(n, 1.2 * S).addScaledVector(_v, Math.random() * 3.5 * S);
      p.vel.copy(_v).multiplyScalar((10 + Math.random() * 36) * S);
      p.drag = 1.5;
      p.grav = 30;
      p.spin = 0;
      p.sprite.material.rotation = 0;
      p.sprite.visible = true;
    }
    // 처음의 큰 흰 네모.
    for (const scale of [14, 9]) {
      const p = pixels.take();
      p.kind = 15;
      p.life = 0.14;
      p.size0 = scale * S;
      p.size1 = scale * S;
      p.vel.set(0, 0, 0);
      p.drag = 0;
      p.grav = 0;
      p.spin = 0;
      p.sprite.material.rotation = 0;
      p.sprite.position.copy(position).addScaledVector(n, 2 * S);
      p.sprite.visible = true;
    }
    if (scorch) {
      const s = scorches[scorchCursor];
      scorchCursor = (scorchCursor + 1) % scorches.length;
      s.alive = true;
      s.age = 0;
      s.mesh.position.copy(position).addScaledVector(n, 0.04);
      s.mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), n);
      s.mesh.rotateZ(Math.random() * Math.PI * 2);
      const sc = (11 + Math.random() * 3) * S;
      s.mesh.scale.set(sc, sc, 1);
      s.mesh.material.color.set(0xffffff);
      s.mesh.material.opacity = 0.85;
      s.mesh.visible = true;
    }
  }

  // 공허 런처의 폭발 — 불길 대신 **안으로 빨려 들었다가** 터진다. 사방의 빛 조각이 한 점으로 모이는 동안
  // 그 자리에 검은 구가 부풀고, 0.2초 뒤 구가 꺼지며 보라색 충격파와 불티가 밖으로 퍼진다. 판정은 RPG
  // 폭발 그대로이고 맞은 순간에 이미 끝났다 — 여기는 보이는 것만 늦게 터진다.
  function voidBlast(position, { normal = _up, size = 1, scorch = true } = {}) {
    const n = normal.clone().normalize();
    const S = size;
    const center = position.clone().addScaledVector(n, 1.4 * S);
    const burst = 0.2; // 안으로 모이는 시간

    // 1) 빨려 드는 빛 조각.
    for (let i = 0; i < 36; i++) {
      const p = sparks.take();
      p.kind = 11;
      p.life = burst * (0.75 + Math.random() * 0.25);
      p.size0 = (0.9 + Math.random() * 0.8) * S;
      p.size1 = 0.2 * S;
      randomHemisphere(_v, n, 0.4);
      const far = (8 + Math.random() * 7) * S;
      p.sprite.position.copy(center).addScaledVector(_v, far);
      p.vel.copy(_v).multiplyScalar(-far / p.life);
      p.drag = 0;
      p.grav = 0;
      p.sprite.material.color.set(Math.random() < 0.3 ? 0xffffff : 0xc98bff);
      p.sprite.visible = true;
    }

    // 2) 검은 구.
    const c = voidCores[voidCoreCursor];
    voidCoreCursor = (voidCoreCursor + 1) % voidCores.length;
    c.alive = true;
    c.age = 0;
    c.life = 0.34;
    c.radius = 3.1 * S;
    c.mesh.position.copy(center);
    c.mesh.scale.setScalar(0.01);
    c.mesh.visible = true;

    // 3) 터짐 — 섬광·충격파·보라 불덩이·불티. 모두 burst만큼 늦게 시작한다.
    const f = flashes.take();
    f.kind = 0;
    f.delay = burst;
    f.life = 0.2;
    f.size0 = 12 * S;
    f.size1 = 34 * S;
    f.vel.set(0, 0, 0);
    f.drag = 0;
    f.grav = 0;
    f.sprite.position.copy(center);
    f.sprite.material.color.set(0xd9b0ff);
    f.sprite.visible = false;
    blastLight.color.set(VOID_LIGHT);
    blastLight.position.copy(center);
    blastLightPeak = 1300 * S;
    blastLightAge = 0;

    for (const [delay, reach] of [[burst, 22], [burst + 0.07, 15]]) {
      const r = rings[ringCursor];
      ringCursor = (ringCursor + 1) % rings.length;
      r.alive = true;
      r.age = 0;
      r.delay = delay;
      r.life = 0.5;
      r.radius = reach * S;
      r.mesh.material.color.set(0xb98aff);
      r.mesh.position.copy(position).addScaledVector(n, 0.15);
      r.mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), n);
      r.mesh.material.opacity = 0;
      r.mesh.visible = false;
    }

    const fireCount = Math.round(24 * S);
    for (let i = 0; i < fireCount; i++) {
      const p = fire.take();
      p.kind = 12;
      p.delay = burst + Math.random() * 0.05;
      p.life = 0.5 + Math.random() * 0.5;
      p.size0 = (3 + Math.random() * 2) * S;
      p.size1 = (9 + Math.random() * 6) * S;
      randomHemisphere(_v, n);
      p.sprite.position.copy(center).addScaledVector(_v, Math.random() * 2 * S);
      p.vel.copy(_v).multiplyScalar((14 + Math.random() * 18) * S);
      p.drag = 3.4;
      p.grav = -1.5;
      p.spin = (Math.random() - 0.5) * 2;
      p.sprite.visible = false;
    }

    const sparkCount = Math.round(40 * S);
    for (let i = 0; i < sparkCount; i++) {
      const p = sparks.take();
      p.kind = 2;
      p.delay = burst;
      p.life = 0.6 + Math.random() * 0.8;
      p.size0 = (0.45 + Math.random() * 0.45) * S;
      p.size1 = p.size0 * 0.4;
      randomHemisphere(_v, n, 0.25);
      p.sprite.position.copy(center);
      p.vel.copy(_v).multiplyScalar((26 + Math.random() * 36) * S);
      p.drag = 0.7;
      p.grav = 22; // 무거운 파편이 아니라 흩날리는 빛이라 RPG 불티보다 천천히 떨어진다
      p.sprite.material.color.set(Math.random() < 0.5 ? 0xd9a6ff : 0x8a4dff);
      p.sprite.visible = false;
    }

    const smokeCount = Math.round(14 * S);
    for (let i = 0; i < smokeCount; i++) {
      const p = smoke.take();
      p.kind = 13;
      p.delay = burst + 0.1 + Math.random() * 0.2;
      p.life = 2 + Math.random() * 1.2;
      p.size0 = (5 + Math.random() * 3) * S;
      p.size1 = (15 + Math.random() * 8) * S;
      randomHemisphere(_v, n);
      p.sprite.position.copy(center).addScaledVector(_v, Math.random() * 4 * S);
      p.vel.copy(_v).multiplyScalar((2 + Math.random() * 4) * S);
      p.drag = 0.9;
      p.grav = -0.5;
      p.spin = (Math.random() - 0.5) * 0.6;
      p.sprite.visible = false;
    }

    if (scorch) {
      const s = scorches[scorchCursor];
      scorchCursor = (scorchCursor + 1) % scorches.length;
      s.alive = true;
      s.age = 0;
      s.mesh.position.copy(position).addScaledVector(n, 0.04);
      s.mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), n);
      s.mesh.rotateZ(Math.random() * Math.PI * 2);
      const sc = (11 + Math.random() * 3) * S;
      s.mesh.scale.set(sc, sc, 1);
      s.mesh.material.color.set(0x9a6cff); // 그을음이 보랏빛을 띤다
      s.mesh.material.opacity = 0.85;
      s.mesh.visible = true;
    }
  }


  // 월식 런처의 폭발(사용자 요청 — "전용 이펙트") — 먼저 맞은 자리에 검은 달이 부풀며 해를 가리고(코로나만 둘레에서 타오르는 일식,
  // 0.24초), 터지기 직전 가장자리에서 다이아몬드 반지가 번쩍인다. 그 뒤 은빛 섬광과 충격파, 은 · 금빛 불티가 퍼지고 달빛 안개가
  // 남는다. 빛은 터지는 순간까지 꺼져 있어 한순간 어두워진다.
  function eclipseBlast(position, { normal = _up, size = 1, scorch = true } = {}) {
    const n = normal.clone().normalize();
    const S = size;
    const center = position.clone().addScaledVector(n, 1.4 * S);
    const burst = 0.24;

    const c = voidCores[voidCoreCursor];
    voidCoreCursor = (voidCoreCursor + 1) % voidCores.length;
    c.alive = true;
    c.age = 0;
    c.life = burst / 0.6; // 6할까지 부풀었다가 터지며 꺼진다(update의 voidCores)
    c.radius = 2.6 * S;
    c.mesh.position.copy(center);
    c.mesh.scale.setScalar(0.01);
    c.mesh.visible = true;

    const co = coronas[coronaCursor];
    coronaCursor = (coronaCursor + 1) % coronas.length;
    Object.assign(co, { alive: true, age: 0, delay: 0, life: 1.05, burst, radius: 12 * S });
    co.sprite.position.copy(center);
    co.sprite.material.color.set(0xfff4e2);
    co.sprite.scale.setScalar(0.01);
    co.sprite.visible = true;

    // 다이아몬드 반지 — 다 부푼 검은 달의 가장자리(면 쪽 위 · 옆으로 비낀 자리) 한 점.
    const side = Math.abs(n.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0).cross(n).normalize();
    const gl = glints[glintCursor];
    glintCursor = (glintCursor + 1) % glints.length;
    Object.assign(gl, { alive: true, age: 0, delay: burst - 0.09, life: 0.5, radius: 16 * S });
    gl.sprite.position.copy(center).addScaledVector(n, 2.6 * S * 0.72).addScaledVector(side, 2.6 * S * 0.72);
    gl.sprite.material.color.set(0xffffff);
    gl.sprite.visible = false;

    const f = flashes.take();
    f.kind = 0;
    f.delay = burst;
    f.life = 0.22;
    f.size0 = 14 * S;
    f.size1 = 36 * S;
    f.vel.set(0, 0, 0);
    f.drag = 0;
    f.grav = 0;
    f.sprite.position.copy(center);
    f.sprite.material.color.set(0xeef3ff);
    f.sprite.visible = false;
    blastLight.color.set(ECLIPSE_LIGHT);
    blastLight.position.copy(center);
    blastLightPeak = 1500 * S;
    blastLightAge = -burst;

    [[burst, 22, 0xe6eeff], [burst + 0.07, 15, 0xffe9bf], [burst + 0.15, 9, 0xffffff]].forEach(([delay, reach, color]) => {
      const r = rings[ringCursor];
      ringCursor = (ringCursor + 1) % rings.length;
      r.alive = true;
      r.age = 0;
      r.delay = delay;
      r.life = 0.5;
      r.radius = reach * S;
      r.mesh.material.color.set(color);
      r.mesh.position.copy(position).addScaledVector(n, 0.15);
      r.mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), n);
      r.mesh.material.opacity = 0;
      r.mesh.visible = false;
    });

    const sparkCount = Math.round(48 * S);
    for (let i = 0; i < sparkCount; i++) { // 은 · 흰 · 연한 금빛 불티 — 천천히 떨어진다(달빛 가루)
      const p = sparks.take();
      p.kind = 2;
      p.delay = burst;
      p.life = 0.7 + Math.random() * 0.9;
      p.size0 = (0.45 + Math.random() * 0.5) * S;
      p.size1 = p.size0 * 0.3;
      randomHemisphere(_v, n, 0.2);
      p.sprite.position.copy(center);
      p.vel.copy(_v).multiplyScalar((22 + Math.random() * 34) * S);
      p.drag = 1;
      p.grav = 10;
      p.sprite.material.color.set([0xffffff, 0xdfe8ff, 0xffe9bf, 0xbfd2ff][i % 4]);
      p.sprite.visible = false;
    }
    const mistCount = Math.round(14 * S);
    for (let i = 0; i < mistCount; i++) {
      const p = smoke.take();
      p.kind = 19;
      p.delay = burst + 0.05 + Math.random() * 0.15;
      p.life = 1.8 + Math.random() * 1.2;
      p.size0 = (5 + Math.random() * 3) * S;
      p.size1 = (14 + Math.random() * 7) * S;
      randomHemisphere(_v, n);
      p.sprite.position.copy(center).addScaledVector(_v, Math.random() * 3.5 * S);
      p.vel.copy(_v).multiplyScalar((2 + Math.random() * 4) * S);
      p.drag = 0.9;
      p.grav = -0.4;
      p.spin = (Math.random() - 0.5) * 0.5;
      p.sprite.visible = false;
    }

    if (scorch) {
      const s = scorches[scorchCursor];
      scorchCursor = (scorchCursor + 1) % scorches.length;
      s.alive = true;
      s.age = 0;
      s.mesh.position.copy(position).addScaledVector(n, 0.04);
      s.mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), n);
      s.mesh.rotateZ(Math.random() * Math.PI * 2);
      const sc = (10 + Math.random() * 3) * S;
      s.mesh.scale.set(sc, sc, 1);
      s.mesh.material.color.set(0xb9c6ff); // 그을음이 은빛 푸른색을 띤다
      s.mesh.material.opacity = 0.8;
      s.mesh.visible = true;
    }
  }

  // ── 로켓 ──
  // 물폭탄 스킨 — 수류탄과 같은 자리에서 불·연기·그을음 대신 물이 터진다. 판정은 main.js 그대로다.
  // 물방울은 위로 솟구쳤다 떨어지고, 낮은 물안개가 퍼지고, 바닥을 따라 물결 고리가 번진다.
  function splash(position, { normal = _up, size = 1 } = {}) {
    const n = normal.clone().normalize();
    const S = size;
    const f = flashes.take();
    f.kind = 0;
    f.life = 0.12;
    f.size0 = 6 * S;
    f.size1 = 14 * S;
    f.vel.set(0, 0, 0);
    f.drag = 0;
    f.grav = 0;
    f.sprite.position.copy(position).addScaledVector(n, 0.6);
    f.sprite.material.color.set(0xbfe8ff);
    f.sprite.visible = true;
    const dropCount = Math.round(70 * S);
    for (let i = 0; i < dropCount; i++) {
      const p = trail.take();
      p.kind = 7;
      p.life = 0.7 + Math.random() * 0.7;
      p.size0 = (0.5 + Math.random() * 0.8) * S;
      p.size1 = p.size0 * 0.5;
      randomHemisphere(_v, n, 0.1);
      p.sprite.position.copy(position).addScaledVector(n, 0.5).addScaledVector(_v, Math.random() * 1.2 * S);
      p.vel.copy(_v).multiplyScalar((14 + Math.random() * 30) * S);
      p.vel.addScaledVector(n, 12 * S);
      p.drag = 0.5;
      p.grav = 62;
      p.spin = 0;
      p.sprite.visible = true;
    }
    const mistCount = Math.round(16 * S);
    for (let i = 0; i < mistCount; i++) {
      const p = smoke.take();
      p.kind = 8;
      const a = (i / mistCount) * Math.PI * 2 + Math.random() * 0.3;
      p.delay = Math.random() * 0.06;
      p.life = 0.8 + Math.random() * 0.6;
      p.size0 = 3 * S;
      p.size1 = (11 + Math.random() * 5) * S;
      p.sprite.position.copy(position).addScaledVector(n, 1 * S);
      p.vel.set(Math.cos(a), 0.3, Math.sin(a)).multiplyScalar((14 + Math.random() * 10) * S);
      p.drag = 3;
      p.grav = 1;
      p.spin = (Math.random() - 0.5) * 0.6;
      p.sprite.visible = false;
    }
    const r = rings[ringCursor];
    ringCursor = (ringCursor + 1) % rings.length;
    r.alive = true;
    r.age = 0;
    r.life = 0.55;
    r.radius = 16 * S;
    r.mesh.position.copy(position).addScaledVector(n, 0.15);
    r.mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), n);
    r.mesh.material.color.set(0x9fdcff);
    r.mesh.visible = true;
  }

  // 물폭탄 스킨의 던져진 풍선 — 수류탄 공과 같은 크기. 묶은 매듭이 있어야 구를 때 풍선으로 보인다.
  const balloonMat = new THREE.MeshStandardMaterial({ color: 0x39a9f5, roughness: 0.12, transparent: true, opacity: 0.8 });
  const knotMat = new THREE.MeshStandardMaterial({ color: 0x1d78c4, roughness: 0.3 });
  function buildWaterBalloon(radius) {
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 16, 12), balloonMat);
    const knot = new THREE.Mesh(new THREE.ConeGeometry(radius * 0.26, radius * 0.4, 10), knotMat);
    knot.position.y = radius * 1.08;
    knot.rotation.x = Math.PI;
    mesh.add(knot);
    return mesh;
  }

  // 월드에 날아가는 로켓 모델 — 1인칭 모형(viewmodel.js의 makeRPG)과 같은 뾰족한 올리브색 탄두에
  // 가는 추진 몸통, 펼쳐진 꼬리날개, 달아오른 노즐. main.js가 위치·방향을 옮긴다.
  const rocketMats = {
    body: new THREE.MeshStandardMaterial({ color: 0x4f5737, roughness: 0.5, metalness: 0.16 }),
    band: new THREE.MeshStandardMaterial({ color: 0xaa2222, roughness: 0.5 }),
    fuze: new THREE.MeshStandardMaterial({ color: 0xd8b24a, roughness: 0.3, metalness: 0.62 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x2c3036, roughness: 0.42, metalness: 0.55 }),
    nozzle: new THREE.MeshStandardMaterial({ color: 0x3a3532, roughness: 0.4, metalness: 0.7, emissive: 0xff6a20, emissiveIntensity: 0.6 }),
  };
  const WARHEAD_R = 0.2;
  const WARHEAD_L = 0.52;
  const WARHEAD_BEND = (WARHEAD_R ** 2 + WARHEAD_L ** 2) / (2 * WARHEAD_R);
  // 탄두 곡선(탄젠트 오자이브) — s는 어깨에서 앞으로 간 거리. z가 커지는 쪽(뒤)으로 점을 놓는다.
  const warheadArc = (s0, s1, steps) => {
    const out = [];
    for (let i = steps; i >= 0; i--) {
      const s = s0 + ((s1 - s0) * i) / steps;
      out.push([Math.sqrt(WARHEAD_BEND ** 2 - s * s) + WARHEAD_R - WARHEAD_BEND, -0.42 - s]);
    }
    return out;
  };
  function buildRocket(style = null) {
    if (style === "void") return buildVoidOrb();
    if (style === "pixel") return buildPixelRocket();
    if (style === "eclipse") return buildEclipseOrb();
    const mats = style === "angel" ? (angelRocketMats ??= makeAngelRocketMats()) : rocketMats;
    const g = new THREE.Group();
    const spinner = new THREE.Group(); // 날개가 붙은 몸 전체가 제 축으로 돈다(안정 회전)
    g.add(spinner);
    const part = (profile, mat) => {
      const geo = new THREE.LatheGeometry(profile.map(([r, z]) => new THREE.Vector2(r, z)), 18);
      geo.rotateX(Math.PI / 2); // 회전축 Y → Z
      const m = new THREE.Mesh(geo, mat);
      m.castShadow = true;
      spinner.add(m);
    };
    part([[0, -1.03], [0.018, -1.02], [0.03, -0.99], [0.044, -0.89]], mats.fuze); // 신관
    part(warheadArc(0.06, 0.47, 9), mats.body);
    part(warheadArc(0.03, 0.06, 2), mats.band); // 식별 띠
    part([...warheadArc(0, 0.03, 2), [0.195, -0.36], [0.17, -0.29], [0.13, -0.22], [0.1, -0.17]], mats.body);
    part([[0.1, -0.17], [0.092, -0.16], [0.092, 0.36], [0.1, 0.38]], mats.dark); // 추진 몸통
    part([[0.075, 0.37], [0.1, 0.38], [0.135, 0.5], [0.1, 0.49], [0, 0.42]], mats.nozzle); // 노즐(뒤로 벌어진다)
    for (let i = 0; i < 4; i++) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.2, 0.24), mats.dark);
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      fin.position.set(Math.cos(a) * 0.17, Math.sin(a) * 0.17, 0.3);
      fin.rotation.z = a + Math.PI / 2;
      fin.castShadow = true;
      spinner.add(fin);
    }
    // 꼬리 불꽃 — 노즐 뒤에서 일렁이는 가산 스프라이트 두 겹(심 + 번짐).
    const flameCore = new THREE.Sprite(new THREE.SpriteMaterial({ map: soft, color: 0xfff1c0, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
    flameCore.position.z = 0.68;
    g.add(flameCore);
    const flameGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: soft, color: 0xff7a2a, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0.8 }));
    flameGlow.position.z = 0.85;
    g.add(flameGlow);
    g.userData = { spinner, flameCore, flameGlow, smokeDebt: 0 };
    if (style === "angel") { // 금빛 창 — 창머리 둘레에 후광이 떠 있고, 꼬리는 불이 아니라 빛이다
      g.userData.style = "angel";
      flameCore.material.color.set(0xfffbe6);
      flameGlow.material.color.set(0xffd36a);
      const halo = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.026, 8, 40), new THREE.MeshBasicMaterial({ color: 0xffe9a0 }));
      halo.position.z = -0.32;
      g.add(halo);
      const aura = new THREE.Sprite(new THREE.SpriteMaterial({ map: soft, color: 0xffe3a0, opacity: 0.7, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
      aura.scale.setScalar(2.4);
      aura.position.z = -0.3;
      g.add(aura);
    }
    return g;
  }
  let angelRocketMats = null;
  function makeAngelRocketMats() {
    const gold = new THREE.MeshStandardMaterial({ color: 0xf0c860, roughness: 0.26, metalness: 0.6, emissive: 0xb07e1c, emissiveIntensity: 0.7 });
    const ivory = new THREE.MeshStandardMaterial({ color: 0xfff8ea, roughness: 0.4, metalness: 0.05, emissive: 0xffeed6, emissiveIntensity: 0.4 });
    return { fuze: gold, body: gold, band: ivory, dark: ivory, nozzle: gold };
  }

  // 공허 런처의 탄 — 검은 핵 + 빛나는 테두리 + 진행 방향에 수직으로 도는 강착원반. 그림자는 없다.
  let voidDiskTex = null;
  // 픽셀 RPG의 로켓 — 1인칭 모형과 같은 도트 그림을 크게 찍는다. 칸 자리와 색은 로켓마다 같으므로 한 벌을 나눠 쓴다
  // (로켓은 지울 때 메시만 씬에서 뺀다 — 쏠 때마다 새로 만들면 버퍼가 쌓인다).
  let pixelRocketBody = null;
  function bakePixelRocket() {
    const S = 0.06;
    const cells = pixelLathe(PIXEL_RPG_ROCKET);
    const fins = pixelCells(PIXEL_RPG_FINS);
    const mesh = new THREE.InstancedMesh(
      new THREE.BoxGeometry(S, S * 0.97, S * 0.97),
      new THREE.MeshStandardMaterial({ roughness: 0.62, metalness: 0.04 }),
      cells.length + fins.length * 2,
    );
    const m = new THREE.Matrix4();
    const color = new THREE.Color();
    let i = 0;
    const put = (sx, sy, x, y, c, r, key) => {
      mesh.setMatrixAt(i, m.makeScale(sx, sy, 1).setPosition(x, y, 0.55 - c * S));
      mesh.setColorAt(i, color.set(PIXEL_COLORS[key]).multiplyScalar((c + r) % 2 ? 1 : 0.9));
      i++;
    };
    for (const { c, r, key, span } of cells) put(span, 1, 0, (4 - r) * S, c, r, key);
    for (const { c, r, key } of fins) { // 꼬리날개 — 얇은 판 두 장을 십자로
      put(0.3, 1, 0, (4 - r) * S, c, r, key);
      put(1, 0.3, (4 - r) * S, 0, c, r, key);
    }
    return mesh;
  }
  function buildPixelRocket() {
    pixelRocketBody ??= bakePixelRocket();
    const body = new THREE.InstancedMesh(pixelRocketBody.geometry, pixelRocketBody.material, pixelRocketBody.count);
    body.instanceMatrix = pixelRocketBody.instanceMatrix;
    body.instanceColor = pixelRocketBody.instanceColor;
    body.castShadow = true;
    const g = new THREE.Group();
    const spinner = new THREE.Group();
    spinner.add(body);
    g.add(spinner);
    // 꼬리 불꽃도 그림 없는 네모다.
    const flameCore = new THREE.Sprite(new THREE.SpriteMaterial({ color: 0xffe26a, depthWrite: false }));
    flameCore.position.z = 0.72;
    g.add(flameCore);
    const flameGlow = new THREE.Sprite(new THREE.SpriteMaterial({ color: 0xff9a24, depthWrite: false }));
    flameGlow.position.z = 0.8;
    flameGlow.renderOrder = -1;
    g.add(flameGlow);
    g.userData = { spinner, flameCore, flameGlow, smokeDebt: 0, style: "pixel" };
    return g;
  }

  function buildVoidOrb() {
    voidDiskTex ??= canvasTex(256, drawVoidDisk);
    const g = new THREE.Group();
    g.add(new THREE.Mesh(new THREE.SphereGeometry(0.44, 24, 18), new THREE.MeshBasicMaterial({ color: 0x030106 })));
    const additive = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: soft, color: 0x9b4dff, opacity: 0.85, ...additive }));
    halo.scale.setScalar(2.1);
    halo.renderOrder = -1; // 핵이 그 앞에 그려져 테두리만 빛난다
    g.add(halo);
    const spinner = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 2.1), new THREE.MeshBasicMaterial({
      map: voidDiskTex, side: THREE.DoubleSide, ...additive,
    }));
    const tilt = new THREE.Group();
    tilt.rotation.x = 0.4;
    tilt.add(spinner);
    g.add(tilt);
    const flameCore = new THREE.Sprite(new THREE.SpriteMaterial({ map: soft, color: 0xe6c8ff, ...additive }));
    flameCore.position.z = 0.7;
    g.add(flameCore);
    const flameGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: soft, color: 0x7a2dff, opacity: 0.8, ...additive }));
    flameGlow.position.z = 0.95;
    g.add(flameGlow);
    g.userData = { spinner, flameCore, flameGlow, smokeDebt: 0, style: "void" };
    return g;
  }

  // 월식 런처의 탄 — 은빛 테를 두른 검은 달이 코로나에 싸여 날아간다(뒤에서 보면 일식이다). 가장자리 한 점에 다이아몬드 반지가
  // 반짝이고, 꼬리는 불이 아니라 은빛 달빛이다.
  const eclipseDark = new THREE.MeshBasicMaterial({ color: 0x020208 });
  const eclipseOrbGeo = new THREE.SphereGeometry(0.4, 24, 18);
  function buildEclipseOrb() {
    const additive = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };
    const g = new THREE.Group();
    const corona = new THREE.Sprite(new THREE.SpriteMaterial({ map: coronaTex, color: 0xfff4e2, ...additive }));
    corona.scale.setScalar(1.9);
    g.add(corona);
    g.add(new THREE.Mesh(eclipseOrbGeo, eclipseDark));
    const bead = new THREE.Sprite(new THREE.SpriteMaterial({ map: glintTex, color: 0xffffff, ...additive }));
    bead.scale.setScalar(0.85);
    bead.position.set(0.3, 0.3, 0);
    g.add(bead);
    const spinner = new THREE.Group();
    g.add(spinner);
    const flameCore = new THREE.Sprite(new THREE.SpriteMaterial({ map: soft, color: 0xf4f7ff, ...additive }));
    flameCore.position.z = 0.7;
    g.add(flameCore);
    const flameGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: soft, color: 0xbfd2ff, opacity: 0.7, ...additive }));
    flameGlow.position.z = 0.95;
    g.add(flameGlow);
    g.userData = { spinner, flameCore, flameGlow, smokeDebt: 0, style: "eclipse", corona, bead };
    return g;
  }

  // 공허 수류탄 — 공허 런처의 탄에서 꼬리 불꽃만 뺀다. 수류탄 크기로 줄여 쓴다.
  const gyroGeo = new THREE.TorusGeometry(0.92, 0.022, 6, 48); // 고리는 모양·재질을 나눠 쓴다
  const gyroMat = new THREE.MeshBasicMaterial({ color: 0xd6a4ff });
  function buildVoidGrenade(radius) {
    const orb = buildVoidOrb();
    orb.userData.flameCore.visible = false;
    orb.userData.flameGlow.visible = false;
    orb.userData.gyro = [0.4, 1.3, 2.2].map((turn, i) => { // 손에서 보던 삼중 고리를 그대로 두른다
      const ring = new THREE.Mesh(gyroGeo, gyroMat);
      ring.scale.setScalar(1 + i * 0.13);
      ring.rotation.set(turn, turn * 0.6, 0);
      orb.add(ring);
      return ring;
    });
    orb.scale.setScalar((radius * 1.5) / 0.44);
    return orb;
  }
  // 날아가는 동안 — 원반이 돌고 지나온 자리에 보랏빛이 남는다.
  function updateVoidGrenade(orb, dt) {
    const u = orb.userData;
    u.spinner.rotation.z += dt * 11;
    for (const [i, ring] of u.gyro.entries()) {
      ring.rotation.x += dt * (3 + i * 1.7);
      ring.rotation.y += dt * (2.2 - i * 0.9);
    }
    u.smokeDebt += dt * 34;
    const n = Math.floor(u.smokeDebt);
    u.smokeDebt -= n;
    for (let i = 0; i < n; i++) {
      const p = i % 2 ? sparks.take() : trail.take();
      p.kind = i % 2 ? 10 : 9;
      p.life = 0.5 + Math.random() * 0.5;
      p.size0 = i % 2 ? 0.3 + Math.random() * 0.2 : 0.5;
      p.size1 = i % 2 ? 0.06 : 2 + Math.random();
      p.sprite.position.copy(orb.position);
      p.vel.set(Math.random() - 0.5, Math.random() - 0.3, Math.random() - 0.5).multiplyScalar(3);
      p.drag = 1.6;
      p.grav = 0;
      p.spin = 0;
      p.sprite.material.color.set(0xc98bff);
      p.sprite.visible = true;
    }
  }

  // 로켓 한 개를 한 프레임 그린다 — 돌리고, 꼬리 불꽃을 일렁이고, 지나온 자리에 연기를 깐다.
  // tailFrom/tailTo: 이번 프레임 꼬리가 지나간 구간(연기를 그 사이에 고르게 깐다 — 빠르게 날아도
  // 연기 줄이 끊기지 않게).
  function updateRocket(rocket, dt, tailFrom, tailTo, boost = 1) {
    const u = rocket.userData;
    const isVoid = u.style === "void";
    const isPixel = u.style === "pixel";
    const isAngel = u.style === "angel";
    const isEclipse = u.style === "eclipse";
    const flick = 0.85 + Math.random() * 0.3;
    if (isPixel) { // 돌지 않는다 — 불꽃도 부드럽게 일렁이지 않고 몇 칸씩 끊겨 커졌다 줄었다 한다
      const blocks = 0.34 + Math.floor(Math.random() * 3) * 0.12;
      u.flameCore.scale.setScalar(blocks);
      u.flameGlow.scale.setScalar(blocks * 1.9);
    } else {
      u.spinner.rotation.z += dt * 14;
      u.flameCore.scale.setScalar(0.9 * flick * (0.8 + boost * 0.4));
      u.flameGlow.scale.setScalar(2.2 * flick * (0.8 + boost * 0.5));
    }
    if (isEclipse) { // 코로나가 천천히 돌고 다이아몬드 반지가 깜빡인다
      u.corona.material.rotation += dt * 1.2;
      u.corona.scale.setScalar(1.9 * (0.96 + Math.random() * 0.08));
      u.bead.material.opacity = 0.65 + Math.random() * 0.35;
    }
    tailLight.color.set(isVoid ? VOID_LIGHT : isAngel ? ANGEL_LIGHT : isEclipse ? ECLIPSE_LIGHT : TAIL_LIGHT);
    tailLight.position.copy(tailTo);
    tailLight.intensity = 55 * flick;
    u.smokeDebt += dt * (isPixel ? 40 : 70);
    const n = Math.floor(u.smokeDebt);
    u.smokeDebt -= n;
    for (let i = 0; i < n; i++) {
      if (isPixel) { // 연기 대신 지나온 자리에 칸으로 식어 가는 불티를 흘린다
        const b = pixels.take();
        b.kind = 14;
        b.life = 0.35 + Math.random() * 0.5;
        b.size0 = (1 + Math.floor(Math.random() * 3)) * 0.2;
        b.size1 = b.size0;
        b.sprite.position.lerpVectors(tailFrom, tailTo, (i + Math.random()) / Math.max(1, n));
        b.vel.set(Math.random() - 0.5, Math.random() - 0.2, Math.random() - 0.5).multiplyScalar(2.4);
        b.drag = 1.4;
        b.grav = 2;
        b.spin = 0;
        b.sprite.material.rotation = 0;
        b.sprite.visible = true;
        continue;
      }
      if (isEclipse) { // 연기 대신 은빛 달가루와 옅은 달빛 안개를 흘린다
        const m = sparks.take();
        m.kind = 10;
        m.life = 0.5 + Math.random() * 0.6;
        m.size0 = 0.3 + Math.random() * 0.35;
        m.size1 = 0.05;
        m.sprite.position.lerpVectors(tailFrom, tailTo, (i + Math.random()) / Math.max(1, n));
        m.vel.set(Math.random() - 0.5, Math.random() - 0.4, Math.random() - 0.5).multiplyScalar(2.6);
        m.drag = 1.4;
        m.grav = 0.6;
        m.sprite.material.color.set([0xffffff, 0xdfe8ff, 0xffe9bf][i % 3]);
        m.sprite.visible = true;
        if (i % 2 === 0) {
          const p = trail.take();
          p.kind = 19;
          p.life = 0.9 + Math.random() * 0.7;
          p.size0 = 0.45 + Math.random() * 0.25;
          p.size1 = 2.4 + Math.random() * 1.2;
          p.sprite.position.copy(m.sprite.position);
          p.vel.set((Math.random() - 0.5) * 1.2, 0.3 + Math.random() * 0.5, (Math.random() - 0.5) * 1.2);
          p.drag = 1.3;
          p.grav = -0.3;
          p.spin = (Math.random() - 0.5) * 0.6;
          p.sprite.visible = true;
        }
        continue;
      }
      if (isAngel) { // 연기 대신 금빛 가루와 깃털을 흘린다
        const m = sparks.take();
        m.kind = 10;
        m.life = 0.45 + Math.random() * 0.5;
        m.size0 = 0.3 + Math.random() * 0.3;
        m.size1 = 0.05;
        m.sprite.position.lerpVectors(tailFrom, tailTo, (i + Math.random()) / Math.max(1, n));
        m.vel.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(3.4);
        m.drag = 1.5;
        m.grav = 0;
        m.sprite.material.color.set(Math.random() < 0.35 ? 0xffffff : 0xffd98a);
        m.sprite.visible = true;
        if (i % 9 === 0) dropFeather(m.sprite.position, 0.5 + Math.random() * 0.3, 1.1 + Math.random() * 0.7, 1.4);
        continue;
      }
      const p = trail.take();
      p.kind = isVoid ? 9 : 5;
      p.life = 1.3 + Math.random() * 0.9;
      p.size0 = 0.55 + Math.random() * 0.3;
      p.size1 = 3.2 + Math.random() * 1.8;
      p.sprite.position.lerpVectors(tailFrom, tailTo, (i + Math.random()) / Math.max(1, n));
      p.vel.set((Math.random() - 0.5) * 1.6, 0.6 + Math.random() * 0.8, (Math.random() - 0.5) * 1.6);
      p.drag = 1.2;
      p.grav = -0.4;
      p.spin = (Math.random() - 0.5) * 0.8;
      p.sprite.visible = true;
      if (isVoid && i % 3 === 0) { // 공허의 꼬리에는 빛 조각이 섞여 뒤로 흩날린다
        const m = sparks.take();
        m.kind = 10;
        m.life = 0.5 + Math.random() * 0.5;
        m.size0 = 0.34 + Math.random() * 0.3;
        m.size1 = 0.06;
        m.sprite.position.copy(p.sprite.position);
        m.vel.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(5);
        m.drag = 1.5;
        m.grav = 0;
        m.sprite.material.color.set(Math.random() < 0.3 ? 0xffffff : 0xc98bff);
        m.sprite.visible = true;
      }
    }
  }

  // 범용 불티 — 스킨의 불꽃·사탕 가루·추진기 불똥. dir 쪽으로 spread만큼 흩어져 나가고, 바닥에서 한 번 튄다.
  function burstSparks(position, dir, { count = 20, speed = 24, spread = 0.5, colors = [0xffffff], life = 0.7, size = 0.5, grav = 30 } = {}) {
    for (let i = 0; i < count; i++) {
      const p = sparks.take();
      p.kind = 2;
      p.life = life * (0.6 + Math.random() * 0.7);
      p.size0 = size * (0.7 + Math.random() * 0.6);
      p.size1 = p.size0 * 0.35;
      p.sprite.position.copy(position);
      p.vel.copy(dir);
      p.vel.x += (Math.random() - 0.5) * spread * 2;
      p.vel.y += (Math.random() - 0.5) * spread * 2;
      p.vel.z += (Math.random() - 0.5) * spread * 2;
      p.vel.normalize().multiplyScalar(speed * (0.45 + Math.random() * 0.75));
      p.drag = 1.1;
      p.grav = grav;
      p.sprite.material.color.set(colors[i % colors.length]);
      p.sprite.visible = true;
    }
  }

  // 포탄이 지나간 자리의 옅은 연기 — 구간 사이에 고르게 깐다.
  function smokeLine(from, to, count) {
    for (let i = 0; i < count; i++) {
      const p = trail.take();
      p.kind = 5;
      p.life = 0.6 + Math.random() * 0.5;
      p.size0 = 0.4 + Math.random() * 0.2;
      p.size1 = 1.8 + Math.random() * 1;
      p.sprite.position.lerpVectors(from, to, (i + Math.random()) / count);
      p.vel.set((Math.random() - 0.5) * 1.4, 0.5 + Math.random() * 0.6, (Math.random() - 0.5) * 1.4);
      p.drag = 1.4;
      p.grav = -0.3;
      p.spin = (Math.random() - 0.5) * 0.8;
      p.sprite.visible = true;
    }
  }

  // 발사관 앞의 연기 한 줌 — 쏘는 순간 총구에서 확 퍼졌다 흩어진다. 흑색화약 스킨은 더 많고 짙게
  // (count·size·strength), 공허 런처는 어두운 보라색으로(kind 9) 쓴다.
  function muzzleSmoke(position, dir, { count = 7, size = 1, strength = 1, kind = 6 } = {}) {
    for (let i = 0; i < count; i++) {
      const p = trail.take();
      p.kind = kind;
      p.strength = strength;
      p.life = 0.7 + Math.random() * 0.6;
      p.size0 = 0.8 * size;
      p.size1 = (3.5 + Math.random() * 2) * size;
      p.sprite.position.copy(position).addScaledVector(dir, 0.5 + Math.random() * 1.5);
      p.vel.copy(dir).multiplyScalar(4 + Math.random() * 8);
      p.vel.x += (Math.random() - 0.5) * 5;
      p.vel.y += (Math.random() - 0.2) * 4;
      p.vel.z += (Math.random() - 0.5) * 5;
      p.drag = 3;
      p.grav = -0.5;
      p.spin = (Math.random() - 0.5);
      p.sprite.visible = true;
    }
  }

  // 픽셀 RPG의 발사 연기 자리 — 발사관 앞으로 튀는 네모 불티.
  function pixelPuff(position, dir) {
    for (let i = 0; i < 26; i++) {
      const p = pixels.take();
      p.kind = 14;
      p.life = 0.25 + Math.random() * 0.35;
      p.size0 = (1 + Math.floor(Math.random() * 3)) * 0.22;
      p.size1 = p.size0;
      p.sprite.position.copy(position).addScaledVector(dir, Math.random() * 1.2);
      p.vel.copy(dir).multiplyScalar(6 + Math.random() * 14);
      p.vel.x += (Math.random() - 0.5) * 6;
      p.vel.y += (Math.random() - 0.5) * 6;
      p.vel.z += (Math.random() - 0.5) * 6;
      p.drag = 3;
      p.grav = 0;
      p.spin = 0;
      p.sprite.material.rotation = 0;
      p.sprite.visible = true;
    }
  }

  function rocketGone() {
    tailLight.intensity = 0;
  }

  // ── 매 프레임 ──
  function stepPool(pl, dt) {
    for (const p of pl.items) {
      if (!p.alive) continue;
      if (p.delay > 0) {
        p.delay -= dt;
        if (p.delay > 0) continue;
        p.sprite.visible = true;
      }
      p.age += dt;
      const t = p.age / p.life;
      if (t >= 1) {
        p.alive = false;
        p.sprite.visible = false;
        continue;
      }
      p.vel.multiplyScalar(Math.max(0, 1 - p.drag * dt));
      p.vel.y -= p.grav * dt;
      p.sprite.position.addScaledVector(p.vel, dt);
      if ((p.kind === 2 || p.kind === 14) && p.sprite.position.y < 0.05 && !p.bounced) {
        // 불티가 바닥에 닿으면 한 번 튄다.
        p.sprite.position.y = 0.05;
        p.vel.y = Math.abs(p.vel.y) * 0.3;
        p.vel.x *= 0.5;
        p.vel.z *= 0.5;
        p.bounced = true;
      }
      p.sprite.material.rotation += p.spin * dt;
      const k = Math.pow(t, 0.55);
      const size = p.size0 + (p.size1 - p.size0) * k;
      p.sprite.scale.set(size, size, 1);
      const m = p.sprite.material;
      switch (p.kind) {
        case 0: // 섬광
          m.opacity = 1 - t;
          break;
        case 1: // 불덩이 — 흰노랑 → 주황 → 빨강 → 검붉게
          if (t < 0.18) _c.copy(FIRE_HOT).lerp(FIRE_MID, t / 0.18);
          else if (t < 0.55) _c.copy(FIRE_MID).lerp(FIRE_COOL, (t - 0.18) / 0.37);
          else _c.copy(FIRE_COOL).lerp(FIRE_DARK, (t - 0.55) / 0.45);
          m.color.copy(_c);
          m.opacity = (t < 0.08 ? t / 0.08 : 1 - Math.pow((t - 0.08) / 0.92, 1.3)) * 0.95;
          break;
        case 2: // 불티
          m.opacity = 1 - t * t;
          break;
        case 3: // 연기 — 짙게 나와 옅어지며 밝아진다
          _c.copy(SMOKE_DARK).lerp(SMOKE_LIGHT, t);
          m.color.copy(_c);
          m.opacity = Math.min(1, t * 5) * (1 - t) * 0.62;
          break;
        case 4: // 흙먼지
          m.color.copy(DUST);
          m.opacity = Math.min(1, t * 6) * (1 - t) * 0.5;
          break;
        case 5: // 로켓 연기 줄
          m.color.copy(TRAIL_SMOKE);
          m.opacity = Math.min(1, t * 8) * Math.pow(1 - t, 1.4) * 0.36;
          break;
        case 6: // 발사 연기
          m.color.copy(TRAIL_SMOKE);
          m.opacity = (1 - t) * (1 - t) * 0.24 * p.strength;
          break;
        case 7: // 물방울
          m.color.copy(SPLASH_DROP);
          m.opacity = (1 - t * t) * 0.9;
          break;
        case 8: // 물안개
          m.color.copy(SPLASH_MIST);
          m.opacity = Math.min(1, t * 6) * (1 - t) * 0.42;
          break;
        case 14: { // 픽셀 파편 — 색이 칸으로 끊겨 식고, 크기가 계단으로 줄어든다
          m.color.copy(PIXEL_BLAST[Math.min(4, Math.floor(t * 5))]);
          const shrink = p.size0 * (1 - Math.floor(t * 3) / 3);
          p.sprite.scale.set(shrink, shrink, 1);
          m.opacity = t > 0.86 ? 0.5 : 1;
          break;
        }
        case 16: { // 무지개 칸 — 색이 한 칸씩 돌고, 크기는 계단으로 줄고, 끝에서 깜빡이며 꺼진다
          m.color.copy(ARCADE_COLORS[(p.hue + Math.floor(t * 8)) % 8]);
          const shrink = p.size0 * (1 - Math.floor(t * 3) / 3);
          p.sprite.scale.set(shrink, shrink, 1);
          m.opacity = t > 0.72 && Math.floor(t * 24) % 2 ? 0 : 1;
          break;
        }
        case 18: // 천사의 깃털 — 좌우로 흔들리며 내려앉고 끝에 스러진다
          p.sprite.position.x += Math.sin(p.age * 3.2 + p.seed) * dt * 1.1;
          p.sprite.position.z += Math.cos(p.age * 2.6 + p.seed) * dt * 0.9;
          m.opacity = t > 0.72 ? (1 - t) / 0.28 : 1;
          break;
        case 17: { // 사이버 데이터 조각 — 청록과 자홍, 칸으로 줄고 끝에서 지직거리며 꺼진다
          m.color.copy(CYBER_COLORS[p.hue]);
          const shrink = p.size0 * (1 - Math.floor(t * 3) / 3);
          p.sprite.scale.set(shrink, shrink, 1);
          m.opacity = t > 0.6 && Math.floor(t * 30) % 2 ? 0.15 : 1;
          break;
        }
        case 15: // 픽셀 섬광
          m.color.copy(PIXEL_BLAST[0]);
          m.opacity = t < 0.6 ? 1 : 0.5;
          break;
        case 9: // 공허의 연기 줄 — 어두운 보라
          m.color.copy(VOID_SMOKE_DARK).lerp(VOID_SMOKE_LIGHT, t);
          m.opacity = Math.min(1, t * 8) * Math.pow(1 - t, 1.4) * 0.5 * p.strength;
          break;
        case 10: // 꼬리의 빛 조각
          m.opacity = (1 - t) * 0.9;
          break;
        case 11: // 빨려 드는 빛 조각 — 모일수록 밝아진다
          m.opacity = 0.25 + t * 0.75;
          break;
        case 12: // 보라 불덩이 — 흰빛 → 보라 → 남보라 → 어둡게
          if (t < 0.16) _c.copy(VOID_HOT).lerp(VOID_MID, t / 0.16);
          else if (t < 0.55) _c.copy(VOID_MID).lerp(VOID_COOL, (t - 0.16) / 0.39);
          else _c.copy(VOID_COOL).lerp(VOID_DARK, (t - 0.55) / 0.45);
          m.color.copy(_c);
          m.opacity = (t < 0.08 ? t / 0.08 : 1 - Math.pow((t - 0.08) / 0.92, 1.3)) * 0.95;
          break;
        case 19: // 월식의 달빛 안개 — 은빛으로 나와 푸른 회색으로 식으며 옅어진다
          _c.copy(ECLIPSE_MIST_LIGHT).lerp(ECLIPSE_MIST_DARK, t);
          m.color.copy(_c);
          m.opacity = Math.min(1, t * 8) * Math.pow(1 - t, 1.4) * 0.34;
          break;
        case 13: // 공허의 연기
          _c.copy(VOID_SMOKE_DARK).lerp(VOID_SMOKE_LIGHT, t);
          m.color.copy(_c);
          m.opacity = Math.min(1, t * 5) * (1 - t) * 0.55;
          break;
        default:
          break;
      }
    }
  }

  // 사이버 C4의 폭발 — 불덩이 없는 전자 폭발이다. 흰 섬광 뒤로 청록·자홍 고리가 번지고, 네모난 데이터 조각이 사방으로 흩어지며 깜빡인다.
  function cyberBlast(position, { normal = _up, size = 1, scorch = true } = {}) {
    const n = normal.clone().normalize();
    const S = size;
    blastLight.color.set(0x7ff6ff);
    blastLight.position.copy(position).addScaledVector(n, 2.5);
    blastLightPeak = 1500 * S;
    blastLightAge = 0;
    for (const scale of [15, 9]) {
      const p = pixels.take();
      p.kind = 15;
      p.life = 0.1;
      p.size0 = scale * S;
      p.size1 = scale * S;
      p.vel.set(0, 0, 0);
      p.drag = 0;
      p.grav = 0;
      p.spin = 0;
      p.sprite.material.rotation = 0;
      p.sprite.position.copy(position).addScaledVector(n, 2 * S);
      p.sprite.visible = true;
    }
    for (let i = 0; i < 120; i++) { // 데이터 조각
      const p = pixels.take();
      p.kind = 17;
      p.hue = i % 3 === 0 ? 1 : 0;
      p.life = 0.45 + Math.random() * 0.6;
      p.size0 = (0.5 + Math.floor(Math.random() * 3) * 0.5) * S;
      p.size1 = p.size0;
      randomHemisphere(_v, n, 0.1);
      p.sprite.position.copy(position).addScaledVector(n, 1.2 * S).addScaledVector(_v, Math.random() * 3 * S);
      p.vel.copy(_v).multiplyScalar((12 + Math.random() * 34) * S);
      p.drag = 2.2;
      p.grav = 0;
      p.spin = 0;
      p.sprite.material.rotation = 0;
      p.sprite.visible = true;
    }
    _arcadeA.set(Math.abs(n.y) > 0.9 ? 1 : 0, Math.abs(n.y) > 0.9 ? 0 : 1, 0).cross(n).normalize();
    _arcadeB.crossVectors(n, _arcadeA);
    [[56, 42, 0], [44, 30, 1], [32, 18, 0]].forEach(([count, speed, hue], ring) => { // 땅을 따라 번지는 네온 고리 셋
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2;
        const p = pixels.take();
        p.kind = 17;
        p.hue = hue;
        p.life = 0.42 + ring * 0.12;
        p.size0 = (0.9 + ring * 0.2) * S;
        p.size1 = p.size0;
        _v.copy(_arcadeA).multiplyScalar(Math.cos(a)).addScaledVector(_arcadeB, Math.sin(a));
        p.sprite.position.copy(position).addScaledVector(n, 0.5 * S);
        p.vel.copy(_v).multiplyScalar(speed * S);
        p.drag = 1.2;
        p.grav = 0;
        p.spin = 0;
        p.sprite.material.rotation = 0;
        p.sprite.visible = true;
      }
    });
    if (scorch) {
      const s = scorches[scorchCursor];
      scorchCursor = (scorchCursor + 1) % scorches.length;
      s.alive = true;
      s.age = 0;
      s.mesh.position.copy(position).addScaledVector(n, 0.04);
      s.mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), n);
      s.mesh.rotateZ(Math.random() * Math.PI * 2);
      const sc = (11 + Math.random() * 3) * S;
      s.mesh.scale.set(sc, sc, 1);
      s.mesh.material.color.set(0xffffff);
      s.mesh.material.opacity = 0.85;
      s.mesh.visible = true;
    }
  }
  function dropFeather(at, size, life, speed) {
    const p = feathers.take();
    p.kind = 18;
    p.life = life;
    p.size0 = size;
    p.size1 = size;
    p.sprite.position.copy(at);
    p.vel.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(speed);
    p.drag = 2.2;
    p.grav = 1.5;
    p.spin = (Math.random() - 0.5) * 3;
    p.seed = Math.random() * 9;
    p.sprite.material.color.set(0xffffff);
    p.sprite.visible = true;
    return p;
  }
  // 천사 RPG의 폭발 — 불길 없이 빛기둥이 서고, 금빛 고리 셋이 땅을 따라 번지며, 깃털이 터져 나와 천천히 내려앉는다.
  function angelBlast(position, { normal = _up, size = 1, scorch = true } = {}) {
    const n = normal.clone().normalize();
    const S = size;
    blastLight.color.set(ANGEL_LIGHT);
    blastLight.position.copy(position).addScaledVector(n, 3);
    blastLightPeak = 1700 * S;
    blastLightAge = 0;
    const f = flashes.take();
    f.kind = 0;
    f.life = 0.2;
    f.size0 = 15 * S;
    f.size1 = 34 * S;
    f.vel.set(0, 0, 0);
    f.drag = 0;
    f.grav = 0;
    f.sprite.position.copy(position).addScaledVector(n, 1);
    f.sprite.material.color.set(0xfff4cc);
    f.sprite.visible = true;
    for (const [radius, height, life] of [[3.4, 42, 0.9], [1.4, 60, 1.15]]) { // 빛기둥은 면이 어디를 보든 하늘로 선다
      const pl = pillars[pillarCursor];
      pillarCursor = (pillarCursor + 1) % pillars.length;
      pl.alive = true;
      pl.age = 0;
      pl.life = life;
      pl.radius = radius * S;
      pl.height = height * S;
      pl.mesh.position.copy(position);
      pl.mesh.visible = true;
    }
    [[0, 22, 0xffe3a0], [0.09, 15, 0xfff6d8], [0.2, 9, 0xffd36a]].forEach(([delay, radius, color]) => {
      const r = rings[ringCursor];
      ringCursor = (ringCursor + 1) % rings.length;
      r.alive = true;
      r.age = 0;
      r.delay = delay;
      r.life = 0.5;
      r.radius = radius * S;
      r.mesh.material.color.set(color);
      r.mesh.position.copy(position).addScaledVector(n, 0.15);
      r.mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), n);
      r.mesh.visible = delay === 0;
    });
    for (let i = 0; i < 44; i++) { // 금빛 불티
      const p = sparks.take();
      p.kind = 2;
      p.life = 0.5 + Math.random() * 0.7;
      p.size0 = (0.5 + Math.random() * 0.5) * S;
      p.size1 = 0.1;
      randomHemisphere(_v, n, 0.05);
      p.sprite.position.copy(position).addScaledVector(n, 1 * S);
      p.vel.copy(_v).multiplyScalar((14 + Math.random() * 30) * S);
      p.drag = 1.6;
      p.grav = 9;
      p.sprite.material.color.set(i % 3 ? 0xffd98a : 0xffffff);
      p.sprite.visible = true;
    }
    for (let i = 0; i < 40; i++) { // 깃털 — 터져 나왔다가 천천히 내려앉는다
      randomHemisphere(_v, n, 0.05);
      const p = dropFeather(_v.clone().multiplyScalar(Math.random() * 2.4 * S).add(position).addScaledVector(n, 1.6 * S), (0.8 + Math.random() * 0.8) * S, 1.6 + Math.random() * 1.5, 0);
      p.vel.copy(_v).multiplyScalar((7 + Math.random() * 15) * S);
    }
    if (scorch) {
      const s = scorches[scorchCursor];
      scorchCursor = (scorchCursor + 1) % scorches.length;
      s.alive = true;
      s.age = 0;
      s.mesh.position.copy(position).addScaledVector(n, 0.04);
      s.mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), n);
      s.mesh.rotateZ(Math.random() * Math.PI * 2);
      const sc = (9 + Math.random() * 3) * S;
      s.mesh.scale.set(sc, sc, 1);
      s.mesh.material.color.set(0xffffff);
      s.mesh.material.opacity = 0.7;
      s.mesh.visible = true;
    }
  }
  // 크리스탈 폭탄 — 각진 결정 덩어리가 속에서 빛난다. 던질 때마다 만들지 않도록 모양과 재질은 나눠 쓴다.
  let crystalParts = null;
  function buildCrystalBomb(radius) {
    crystalParts ??= {
      gem: new THREE.IcosahedronGeometry(radius * 1.3, 0),
      core: new THREE.OctahedronGeometry(radius * 0.62),
      tip: new THREE.ConeGeometry(radius * 0.34, radius * 1.3, 6),
      shell: new THREE.MeshStandardMaterial({
        color: 0xa8e8ff, emissive: 0x2a7fd8, emissiveIntensity: 0.8, roughness: 0.08, metalness: 0.2, flatShading: true, transparent: true, opacity: 0.84,
      }),
      glow: new THREE.MeshBasicMaterial({ color: 0xe8fbff }),
      halo: new THREE.SpriteMaterial({ map: soft, color: 0x7fdfff, opacity: 0.55, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }),
    };
    const p = crystalParts;
    const g = new THREE.Group();
    g.add(new THREE.Mesh(p.core, p.glow), new THREE.Mesh(p.gem, p.shell));
    for (const [x, y, z] of [[1, 0.2, 0], [-0.7, 0.7, 0.2], [-0.2, -0.9, 0.5], [0.3, 0.5, -0.9], [-0.4, -0.2, 0.9]]) {
      const tip = new THREE.Mesh(p.tip, p.shell);
      const dir = new THREE.Vector3(x, y, z).normalize();
      tip.position.copy(dir).multiplyScalar(radius * 1.2);
      tip.quaternion.setFromUnitVectors(_up, dir);
      g.add(tip);
    }
    const halo = new THREE.Sprite(p.halo);
    halo.scale.setScalar(radius * 5);
    g.add(halo);
    return g;
  }
  // 크리스탈 폭탄의 폭발 — 맑은 섬광과 충격파가 퍼지고, 둘레의 땅에서 결정 가시가 솟았다가 부서진다.
  function crystalBlast(position, { normal = _up, size = 1, scorch = true } = {}) {
    const n = normal.clone().normalize();
    const S = size;
    blastLight.color.set(0xbfefff);
    blastLight.position.copy(position).addScaledVector(n, 2.5);
    blastLightPeak = 1400 * S;
    blastLightAge = 0;
    const f = flashes.take();
    f.kind = 0;
    f.life = 0.2;
    f.size0 = 13 * S;
    f.size1 = 28 * S;
    f.vel.set(0, 0, 0);
    f.drag = 0;
    f.grav = 0;
    f.sprite.position.copy(position).addScaledVector(n, 0.8);
    f.sprite.material.color.set(0xd8f6ff);
    f.sprite.visible = true;
    [[0, 20, 0xd8f6ff], [0.08, 13, 0xc98bff]].forEach(([delay, radius, color]) => {
      const r = rings[ringCursor];
      ringCursor = (ringCursor + 1) % rings.length;
      r.alive = true;
      r.age = 0;
      r.delay = delay;
      r.life = 0.42;
      r.radius = radius * S;
      r.mesh.material.color.set(color);
      r.mesh.position.copy(position).addScaledVector(n, 0.15);
      r.mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), n);
      r.mesh.visible = delay === 0;
    });
    // 맞은 면의 두 축 — 가시는 면 위에 둥글게 서서 바깥으로 기운다.
    const u = new THREE.Vector3(1, 0, 0);
    if (Math.abs(n.x) > 0.9) u.set(0, 0, 1);
    u.cross(n).normalize();
    const v = n.clone().cross(u);
    const COUNT = 16;
    for (let i = 0; i < COUNT; i++) {
      const s = spikes[spikeCursor];
      spikeCursor = (spikeCursor + 1) % spikes.length;
      const a = (i / COUNT) * Math.PI * 2 + Math.random() * 0.3;
      const dist = (i % 2 ? 2.4 : 5) * S * (0.8 + Math.random() * 0.5);
      const out = u.clone().multiplyScalar(Math.cos(a)).addScaledVector(v, Math.sin(a));
      s.mesh.position.copy(position).addScaledVector(out, dist).addScaledVector(n, 0.05);
      s.mesh.quaternion.setFromUnitVectors(_up, n.clone().addScaledVector(out, 0.5 + Math.random() * 0.3).normalize());
      s.width = (i % 2 ? 2.8 : 1.9) * S;
      s.length = (i % 2 ? 11 : 7) * S * (0.8 + Math.random() * 0.5);
      s.age = 0;
      s.life = 0.7 + Math.random() * 0.25;
      s.alive = true;
      s.broken = false;
      s.mesh.scale.set(s.width, 0.01, s.width);
      s.mesh.visible = true;
    }
    for (let i = 0; i < 46; i++) {
      const p = sparks.take();
      p.kind = 2;
      p.life = 0.3 + Math.random() * 0.5;
      p.size0 = (0.45 + Math.random() * 0.6) * S;
      p.size1 = 0.08;
      randomHemisphere(_v, n, 0.15);
      p.sprite.position.copy(position).addScaledVector(n, 1 * S);
      p.vel.copy(_v).multiplyScalar((14 + Math.random() * 38) * S);
      p.drag = 2.4;
      p.grav = 12;
      p.sprite.material.color.set([0xbff4ff, 0xffffff, 0xc98bff][i % 3]);
      p.sprite.visible = true;
    }
    if (scorch) {
      const s = scorches[scorchCursor];
      scorchCursor = (scorchCursor + 1) % scorches.length;
      s.alive = true;
      s.age = 0;
      s.mesh.position.copy(position).addScaledVector(n, 0.04);
      s.mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), n);
      s.mesh.rotateZ(Math.random() * Math.PI * 2);
      const sc = (9 + Math.random() * 3) * S;
      s.mesh.scale.set(sc, sc, 1);
      s.mesh.material.color.set(0xffffff);
      s.mesh.material.opacity = 0.7;
      s.mesh.visible = true;
    }
  }
  // 에너지 수류탄 — 흰 공 둘레로 빛 띠와 고리. 던질 때마다 만들지 않도록 모양과 재질은 나눠 쓴다.
  let energyParts = null;
  function buildEnergyGrenade(radius) {
    energyParts ??= {
      shell: new THREE.MeshStandardMaterial({ color: 0xf4f7fb, roughness: 0.34 }),
      glow: new THREE.MeshBasicMaterial({ color: 0x55efff }),
      ball: new THREE.SphereGeometry(radius, 16, 12),
      band: new THREE.TorusGeometry(radius * 1.02, radius * 0.12, 8, 28),
      gyro: new THREE.TorusGeometry(radius * 1.55, radius * 0.05, 6, 36),
    };
    const p = energyParts;
    const g = new THREE.Group();
    g.add(new THREE.Mesh(p.ball, p.shell));
    const band = new THREE.Mesh(p.band, p.glow);
    band.rotation.x = Math.PI / 2;
    g.add(band);
    const gyro = new THREE.Mesh(p.gyro, p.glow);
    g.add(gyro);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: soft, color: 0x55efff, opacity: 0.7, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    halo.scale.setScalar(radius * 5);
    g.add(halo);
    g.userData = { gyro };
    return g;
  }
  function updateEnergyGrenade(mesh, dt) {
    mesh.userData.gyro.rotation.x += dt * 9;
    mesh.userData.gyro.rotation.y += dt * 6;
  }
  // 에너지 수류탄의 폭발 — 불 없이 푸른 섬광과 충격파가 터지고 전기 불티가 사방으로 튄다.
  function energyBlast(position, { normal = _up, size = 1, scorch = true } = {}) {
    const n = normal.clone().normalize();
    const S = size;
    blastLight.color.set(0x7ff6ff);
    blastLight.position.copy(position).addScaledVector(n, 2.5);
    blastLightPeak = 1500 * S;
    blastLightAge = 0;
    const f = flashes.take();
    f.kind = 0;
    f.life = 0.18;
    f.size0 = 14 * S;
    f.size1 = 30 * S;
    f.vel.set(0, 0, 0);
    f.drag = 0;
    f.grav = 0;
    f.sprite.position.copy(position).addScaledVector(n, 0.8);
    f.sprite.material.color.set(0xbff8ff);
    f.sprite.visible = true;
    [[0, 22, 0xbff8ff], [0.07, 14, 0x55efff], [0.15, 8, 0xffffff]].forEach(([delay, radius, color]) => {
      const r = rings[ringCursor];
      ringCursor = (ringCursor + 1) % rings.length;
      r.alive = true;
      r.age = 0;
      r.delay = delay;
      r.life = 0.42;
      r.radius = radius * S;
      r.mesh.material.color.set(color);
      r.mesh.position.copy(position).addScaledVector(n, 0.15);
      r.mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), n);
      r.mesh.visible = delay === 0;
    });
    for (let i = 0; i < 64; i++) {
      const p = sparks.take();
      p.kind = 2;
      p.life = 0.3 + Math.random() * 0.55;
      p.size0 = (0.5 + Math.random() * 0.6) * S;
      p.size1 = 0.08;
      randomHemisphere(_v, n, 0.15);
      p.sprite.position.copy(position).addScaledVector(n, 1 * S);
      p.vel.copy(_v).multiplyScalar((16 + Math.random() * 44) * S);
      p.drag = 2.4;
      p.grav = 3;
      p.sprite.material.color.set(i % 3 ? 0x55efff : 0xffffff);
      p.sprite.visible = true;
    }
    if (scorch) {
      const s = scorches[scorchCursor];
      scorchCursor = (scorchCursor + 1) % scorches.length;
      s.alive = true;
      s.age = 0;
      s.mesh.position.copy(position).addScaledVector(n, 0.04);
      s.mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), n);
      s.mesh.rotateZ(Math.random() * Math.PI * 2);
      const sc = (9 + Math.random() * 3) * S;
      s.mesh.scale.set(sc, sc, 1);
      s.mesh.material.color.set(0xffffff);
      s.mesh.material.opacity = 0.75;
      s.mesh.visible = true;
    }
  }
  // 에너지 런처의 탄 — 흰 껍데기 없이 드러난 플라스마 구슬이다. 흰 심, 일렁이는 하늘빛 겉, 서로 엇갈려 도는 자이로 고리 둘, 큰 빛무리.
  let plasmaParts = null;
  function buildPlasmaBomb(radius) {
    plasmaParts ??= {
      hot: new THREE.SphereGeometry(radius * 0.55, 14, 10),
      skin: new THREE.IcosahedronGeometry(radius, 1),
      gyro: new THREE.TorusGeometry(radius * 1.6, radius * 0.06, 6, 40),
      white: new THREE.MeshBasicMaterial({ color: 0xffffff }),
      cyan: new THREE.MeshBasicMaterial({ color: 0x55efff, transparent: true, opacity: 0.8 }),
      ring: new THREE.MeshBasicMaterial({ color: 0x9ff5ff }),
    };
    const p = plasmaParts;
    const g = new THREE.Group();
    const skin = new THREE.Mesh(p.skin, p.cyan);
    g.add(new THREE.Mesh(p.hot, p.white), skin);
    const gyroA = new THREE.Mesh(p.gyro, p.ring);
    const gyroB = new THREE.Mesh(p.gyro, p.ring);
    gyroB.scale.setScalar(1.18);
    g.add(gyroA, gyroB);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: soft, color: 0x55efff, opacity: 0.85, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    halo.scale.setScalar(radius * 7);
    g.add(halo);
    g.userData = { gyroA, gyroB, skin, halo, t: 0, radius };
    return g;
  }
  function updatePlasmaBomb(mesh, dt) {
    const u = mesh.userData;
    u.t += dt;
    u.gyroA.rotation.set(u.t * 9, u.t * 5, 0);
    u.gyroB.rotation.set(-u.t * 6, 0.9, u.t * 8);
    u.skin.rotation.set(u.t * 3, u.t * 4, 0);
    const pulse = 1 + Math.sin(u.t * 30) * 0.08;
    u.skin.scale.setScalar(pulse);
    u.halo.scale.setScalar(u.radius * 7 * pulse);
  }
  // ── 신성 스킨의 고급 폭발(사용자 요청, 2026-12 — "크리스탈 수류탄은 터지는걸 훨씬 더 고퀄하게, 에너지 폭탄 런처는 터지는 거랑 재장전") ──
  // 풀(pool)에 없는 모양(원석 파편 · 결정 꽃 · 결정 격자 돔 · 플라스마 구 · 번개)은 터질 때마다 묶음(Group)으로 만들어 step(dt)으로 움직인 뒤
  // 버린다. 모양(지오메트리)은 처음 한 번만 만들어 같이 쓰고, 사라지며 투명해지는 재질 · 매 순간 다시 그리는 번개 모양만 폭발마다 새로
  // 만들어 끝나면 버린다(disposables).
  const liveFx = [];
  function addLiveFx(group, step, disposables) {
    scene.add(group);
    liveFx.push({ group, step, disposables });
  }
  function stepLiveFx(dt) {
    for (let i = liveFx.length - 1; i >= 0; i--) {
      const fx = liveFx[i];
      if (fx.step(dt) !== false) continue;
      scene.remove(fx.group);
      for (const d of fx.disposables) d.dispose();
      liveFx.splice(i, 1);
    }
  }
  function clearLiveFx() {
    for (const fx of liveFx) {
      scene.remove(fx.group);
      for (const d of fx.disposables) d.dispose();
    }
    liveFx.length = 0;
  }
  // 유리 · 이온 불티 전용 풀 — 결정 꽃과 가시가 한꺼번에 부서질 때 공용 불티 풀을 다 빼앗지 않게 따로 둔다.
  const glassSparks = pool(scene, 260, soft, true);
  function burstGlass(position, dir, { count = 8, speed = 14, spread = 1, colors = [0xffffff], life = 0.55, size = 0.45, grav = 10 } = {}) {
    for (let i = 0; i < count; i++) {
      const p = glassSparks.take();
      p.kind = 2;
      p.life = life * (0.6 + Math.random() * 0.7);
      p.size0 = size * (0.7 + Math.random() * 0.6);
      p.size1 = p.size0 * 0.3;
      p.sprite.position.copy(position);
      p.vel.copy(dir);
      p.vel.x += (Math.random() - 0.5) * spread * 2;
      p.vel.y += (Math.random() - 0.5) * spread * 2;
      p.vel.z += (Math.random() - 0.5) * spread * 2;
      p.vel.normalize().multiplyScalar(speed * (0.45 + Math.random() * 0.75));
      p.drag = 1.4;
      p.grav = grav;
      p.sprite.material.color.set(colors[i % colors.length]);
      p.sprite.visible = true;
    }
  }
  let fxGeo = null;
  function fxGeos() {
    if (fxGeo) return fxGeo;
    // 육각 결정 — 밑동이 원점이고 위(+y)로 길이 1, 끝이 뾰족하다.
    const prism = new THREE.LatheGeometry([new THREE.Vector2(0, 0), new THREE.Vector2(0.5, 0.02), new THREE.Vector2(0.44, 0.76), new THREE.Vector2(0, 1)], 6);
    prism.computeVertexNormals();
    // 원석 덩어리 — 정이십면체 꼭짓점을 흔든 것 넷(같은 꼭짓점은 같이 움직여 틈이 나지 않는다).
    const chunks = [0, 1, 2, 3].map((k) => {
      const g = new THREE.IcosahedronGeometry(1, 0);
      const pos = g.attributes.position;
      const jit = new Map();
      for (let i = 0; i < pos.count; i++) {
        const key = `${pos.getX(i).toFixed(3)},${pos.getY(i).toFixed(3)},${pos.getZ(i).toFixed(3)}`;
        if (!jit.has(key)) jit.set(key, 0.62 + Math.random() * 0.6);
        const m = jit.get(key);
        pos.setXYZ(i, pos.getX(i) * m, pos.getY(i) * m * (k % 2 ? 0.68 : 1), pos.getZ(i) * m);
      }
      g.computeVertexNormals();
      return g;
    });
    fxGeo = {
      prism,
      chunks,
      shard: new THREE.OctahedronGeometry(1, 0).scale(0.35, 1, 0.35),
      lattice: new THREE.IcosahedronGeometry(1, 1),
      ball: new THREE.SphereGeometry(1, 32, 20),
      gyro: new THREE.TorusGeometry(1, 0.022, 8, 120),
      beam: new THREE.CylinderGeometry(1, 1, 1, 18, 1, true).translate(0, 0.5, 0),
    };
    return fxGeo;
  }
  let geodeStone = null;
  const geodeStoneMat = () => (geodeStone ??= new THREE.MeshStandardMaterial({ color: 0x5a4a6c, roughness: 0.88, metalness: 0.05, flatShading: true }));
  const backOut = (x) => 1 + 2.7 * (x - 1) ** 3 + 1.7 * (x - 1) ** 2; // 살짝 넘쳤다가 제자리로
  function lightFlash(position, n, S, life, s0, s1, color, lift = 1) {
    const f = flashes.take();
    f.kind = 0;
    f.life = life;
    f.size0 = s0 * S;
    f.size1 = s1 * S;
    f.vel.set(0, 0, 0);
    f.drag = 0;
    f.grav = 0;
    f.sprite.position.copy(position).addScaledVector(n, lift);
    f.sprite.material.color.set(color);
    f.sprite.visible = true;
  }
  function shockRing(position, n, S, delay, radius, color, life = 0.42, lift = 0.15) {
    const r = rings[ringCursor];
    ringCursor = (ringCursor + 1) % rings.length;
    r.alive = true;
    r.age = 0;
    r.delay = delay;
    r.life = life;
    r.radius = radius * S;
    r.mesh.material.color.set(color);
    r.mesh.position.copy(position).addScaledVector(n, lift);
    r.mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), n);
    r.mesh.visible = delay === 0;
  }
  function tintedScorch(position, n, S, color, opacity) {
    const s = scorches[scorchCursor];
    scorchCursor = (scorchCursor + 1) % scorches.length;
    s.alive = true;
    s.age = 0;
    s.mesh.position.copy(position).addScaledVector(n, 0.04);
    s.mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), n);
    s.mesh.rotateZ(Math.random() * Math.PI * 2);
    const sc = (10 + Math.random() * 3) * S;
    s.mesh.scale.set(sc, sc, 1);
    s.mesh.material.color.set(color);
    s.mesh.material.opacity = opacity;
    s.mesh.visible = true;
  }

  // 크리스탈 수류탄의 폭발 — 원석이 갈라져 터진다. 하얀 · 보랏빛 섬광과 충격파 셋, 테두리만 빛나는 결정 격자 돔이 번지고, 가운데에서
  // 커다란 결정 꽃(얼음빛 · 자수정 열셋)이 피어난다. 안쪽에 결정이 박힌 원석 껍데기 조각이 돌며 튀어 나가 땅에서 튕기고, 유리 조각이
  // 흩어진다. 둘레의 땅에서 결정 가시가 두 겹 물결로 솟아(밑동엔 돌가루), 다 솟은 가시와 꽃이 차례로 산산이 부서지며 반짝이 가루가
  // 천천히 떠오른다. 땅에는 보랏빛 서리 자국.
  const GEODE_SHATTER = { count: 7, speed: 15, spread: 1, colors: [0xffffff, 0xc9a6ff, 0xbff4ff], life: 0.6, size: 0.5, grav: 12 };
  const GEODE_DUST = { count: 4, speed: 7, spread: 1.2, colors: [0x8d7da0, 0xc3b4d6], life: 0.5, size: 0.7, grav: 9 };
  function geodeBlast(position, { normal = _up, size = 1, scorch = true } = {}) {
    const G = fxGeos();
    const n = normal.clone().normalize();
    const S = size;
    const u = new THREE.Vector3(1, 0, 0);
    if (Math.abs(n.x) > 0.9) u.set(0, 0, 1);
    u.cross(n).normalize();
    const w = n.clone().cross(u);
    const local = (x, y, z) => u.clone().multiplyScalar(x).addScaledVector(n, y).addScaledVector(w, z);
    const grounded = n.y > 0.7; // 땅(바닥 · 엄폐물 윗면)에서 터졌으면 조각이 그 높이에서 튕긴다
    blastLight.color.set(0xd2bcff);
    blastLight.position.copy(position).addScaledVector(n, 3);
    blastLightPeak = 2000 * S;
    blastLightAge = 0;
    lightFlash(position, n, S, 0.2, 14, 34, 0xffffff);
    lightFlash(position, n, S, 0.45, 10, 46, 0xb58cff);
    shockRing(position, n, S, 0, 24, 0xd8f6ff);
    shockRing(position, n, S, 0.06, 17, 0xb07cff);
    shockRing(position, n, S, 0.14, 10, 0xffffff);
    if (scorch) tintedScorch(position, n, S, 0xd4c2ff, 0.8);

    const group = new THREE.Group();
    group.position.copy(position);
    const ice = new THREE.MeshStandardMaterial({ color: 0xc4f2ff, emissive: 0x3c8fe0, emissiveIntensity: 1.1, roughness: 0.05, metalness: 0.15, flatShading: true, transparent: true, opacity: 0.93 });
    const violet = new THREE.MeshStandardMaterial({ color: 0xdcbcff, emissive: 0x7a3cff, emissiveIntensity: 1.15, roughness: 0.05, metalness: 0.15, flatShading: true, transparent: true, opacity: 0.93 });
    const lattice = new THREE.MeshBasicMaterial({ color: 0xdccfff, wireframe: true, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending });
    const veil = new THREE.MeshBasicMaterial({ color: 0x9c7bff, transparent: true, opacity: 0.3, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
    const glints = [0xffffff, 0xc9a6ff, 0xbff4ff].map((c) => new THREE.SpriteMaterial({ map: soft, color: c, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    const innerGlow = new THREE.MeshBasicMaterial({ color: 0xeefcff, transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending });
    const haloMat = new THREE.SpriteMaterial({ map: soft, color: 0xb894ff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
    const orient = (obj, dir) => obj.quaternion.setFromUnitVectors(_up, dir);
    // 꽃을 감싼 빛무리 — 피어 있는 동안 숨 쉬듯 일렁인다.
    const halo = new THREE.Sprite(haloMat);
    halo.position.copy(n).multiplyScalar(3.2 * S);
    group.add(halo);

    // 결정 격자 돔 — 테두리선과 옅은 막.
    const dome = new THREE.Mesh(G.lattice, lattice);
    const domeVeil = new THREE.Mesh(G.lattice, veil);
    group.add(dome, domeVeil);

    // 가운데 결정 꽃 — 곧게 선 큰 결정 하나, 비스듬한 결정 여섯, 바깥으로 누운 작은 결정 여섯.
    const flower = [];
    const petal = (dir, len, wid, mat, delay) => {
      const m = new THREE.Mesh(G.prism, mat);
      orient(m, dir);
      m.position.copy(n).multiplyScalar(-0.3 * S);
      m.scale.setScalar(0.001);
      const core = new THREE.Mesh(G.prism, innerGlow); // 속에서 빛나는 심
      core.scale.set(0.42, 0.9, 0.42);
      m.add(core);
      const tip = new THREE.Sprite(glints[0]); // 끝에서 반짝이는 빛
      tip.position.y = 0.97;
      tip.scale.setScalar(0.001);
      m.add(tip);
      group.add(m);
      flower.push({ m, dir, len, wid, delay, tip, phase: Math.random() * 6 });
    };
    petal(n.clone(), 10 * S, 2.3 * S, ice, 0);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.3;
      const tilt = 0.42 + (i % 2) * 0.14;
      petal(local(Math.cos(a) * Math.sin(tilt), Math.cos(tilt), Math.sin(a) * Math.sin(tilt)).normalize(), (5.8 - (i % 2) * 1.3) * S, 1.55 * S, i % 2 ? violet : ice, 0.03 + i * 0.012);
    }
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const tilt = 0.98;
      petal(local(Math.cos(a) * Math.sin(tilt), Math.cos(tilt), Math.sin(a) * Math.sin(tilt)).normalize(), 3 * S, 1.05 * S, i % 2 ? ice : violet, 0.08 + i * 0.01);
    }

    // 원석 껍데기 조각 — 바깥은 거친 돌, 안쪽 면에 결정 둘이 박혀 있다.
    const chunks = [];
    for (let i = 0; i < 16; i++) {
      const c = new THREE.Group();
      c.add(new THREE.Mesh(G.chunks[i % 4], geodeStoneMat()));
      for (let k = 0; k < 2; k++) {
        const cr = new THREE.Mesh(G.prism, k ? violet : ice);
        cr.position.set((Math.random() - 0.5) * 0.5, 0.45, (Math.random() - 0.5) * 0.5);
        cr.rotation.set((Math.random() - 0.5) * 0.9, 0, (Math.random() - 0.5) * 0.9);
        cr.scale.set(0.42, 0.85 + Math.random() * 0.55, 0.42);
        c.add(cr);
      }
      const r = (0.55 + Math.random() * 0.6) * S;
      c.scale.setScalar(r);
      c.position.copy(n).multiplyScalar(0.8 * S);
      c.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
      randomHemisphere(_v, n, 0.1);
      group.add(c);
      chunks.push({
        c, r, bounces: 0,
        vel: _v.clone().multiplyScalar((15 + Math.random() * 20) * S).addScaledVector(n, 9 * S),
        spin: new THREE.Vector3((Math.random() - 0.5) * 14, (Math.random() - 0.5) * 14, (Math.random() - 0.5) * 14),
      });
    }
    // 유리 조각 — 작은 결정 파편이 빠르게 흩어진다.
    const shards = [];
    for (let i = 0; i < 28; i++) {
      const m = new THREE.Mesh(G.shard, i % 3 ? ice : violet);
      const sc = (0.25 + Math.random() * 0.35) * S;
      m.scale.setScalar(sc);
      m.position.copy(n).multiplyScalar(1 * S);
      randomHemisphere(_v, n, 0.2);
      group.add(m);
      shards.push({ m, sc, vel: _v.clone().multiplyScalar((24 + Math.random() * 30) * S), spin: (Math.random() - 0.5) * 30 });
    }
    // 땅의 결정 가시 — 안쪽 열, 바깥 열여섯이 거리만큼 늦게 솟는 물결.
    const gspikes = [];
    const spikeRing = (count, d0, d1, len0, len1, wid, delay0, perDist) => {
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2 + Math.random() * 0.25;
        const dist = (d0 + Math.random() * (d1 - d0)) * S;
        const out = local(Math.cos(a), 0, Math.sin(a));
        const m = new THREE.Mesh(G.prism, i % 3 === 1 ? violet : ice);
        m.position.copy(out).multiplyScalar(dist).addScaledVector(n, -0.4 * S);
        orient(m, n.clone().addScaledVector(out, 0.45 + Math.random() * 0.35).normalize());
        m.scale.setScalar(0.001);
        group.add(m);
        gspikes.push({ m, out, len: (len0 + Math.random() * (len1 - len0)) * S, wid: wid * S * (0.8 + Math.random() * 0.4), delay: delay0 + (dist / S) * perDist, dusted: false, broken: false });
      }
    };
    spikeRing(10, 2.8, 4.2, 4.5, 7, 1.5, 0.04, 0.012);
    spikeRing(16, 5.5, 8.5, 3, 5.5, 1.15, 0.08, 0.018);
    // 반짝이 가루 — 천천히 떠오르며 깜빡인다.
    const motes = [];
    for (let i = 0; i < 54; i++) {
      const sp = new THREE.Sprite(glints[i % 3]);
      const a = Math.random() * Math.PI * 2;
      const d = Math.random() * 7 * S;
      sp.position.copy(local(Math.cos(a) * d, (0.4 + Math.random() * 2.5) * S, Math.sin(a) * d));
      sp.visible = false;
      group.add(sp);
      motes.push({
        sp, age: 0, phase: Math.random() * 6,
        delay: 0.25 + Math.random() * 0.9, life: 1.2 + Math.random() * 1.2, base: (0.25 + Math.random() * 0.45) * S,
        vel: n.clone().multiplyScalar((1.2 + Math.random() * 2.4) * S).addScaledVector(local(Math.random() - 0.5, 0, Math.random() - 0.5), 1.2 * S),
      });
    }

    const FLOWER_BREAK = 1.25;
    let flowerBroken = false;
    let t = 0;
    addLiveFx(group, (dt) => {
      t += dt;
      // 돔 — 0.5초에 걸쳐 크게 번지며 사라진다.
      const dk = Math.min(1, t / 0.5);
      const dr = (1.5 + 9.5 * (1 - (1 - dk) ** 3)) * S;
      dome.scale.setScalar(dr);
      domeVeil.scale.setScalar(dr * 0.985);
      dome.rotation.y = domeVeil.rotation.y = t * 0.8;
      lattice.opacity = 0.85 * (1 - dk) ** 1.4;
      veil.opacity = 0.28 * (1 - dk) ** 1.6;
      dome.visible = domeVeil.visible = dk < 1;
      // 꽃 — 피어나 서 있다가 산산이 부서진다.
      for (const f of flower) {
        const g = Math.max(0, Math.min(1, (t - f.delay) / 0.2));
        let k = g > 0 ? Math.max(0.001, backOut(g)) : 0.001;
        if (t > FLOWER_BREAK) k *= Math.max(0.001, 1 - (t - FLOWER_BREAK) / 0.14);
        f.m.scale.set(f.wid * k, f.len * k, f.wid * k);
        // 끝의 반짝임 — 부모(결정)의 늘인 크기를 되돌려 동그랗게, 깜빡이며.
        const tw = g > 0.6 && t < FLOWER_BREAK ? (0.6 + 0.4 * Math.sin(t * 11 + f.phase)) * 2.2 * S : 0.001;
        f.tip.scale.set(tw / Math.max(0.001, f.wid * k), tw / Math.max(0.001, f.len * k), 1);
      }
      const bloom = Math.min(1, Math.max(0, (t - 0.05) / 0.25)) * (t > FLOWER_BREAK ? Math.max(0, 1 - (t - FLOWER_BREAK) / 0.2) : 1);
      halo.scale.setScalar((11 + Math.sin(t * 6) * 0.8) * S);
      haloMat.opacity = 0.55 * bloom;
      halo.visible = bloom > 0.01;
      if (!flowerBroken && t > FLOWER_BREAK) {
        flowerBroken = true;
        lightFlash(position, n, S, 0.25, 8, 22, 0xc9a6ff, 3 * S);
        for (const f of flower) burstGlass(_v.copy(position).addScaledVector(f.dir, f.len * 0.55), f.dir, GEODE_SHATTER);
      }
      // 원석 조각 — 돌며 날아가 땅에서 튕기고, 1.5초 뒤 작아지며 사라진다.
      const chunkFade = t > 1.5 ? Math.max(0.001, 1 - (t - 1.5) / 0.5) : 1;
      for (const ch of chunks) {
        ch.vel.y -= 46 * S * dt;
        ch.c.position.addScaledVector(ch.vel, dt);
        ch.c.rotation.x += ch.spin.x * dt;
        ch.c.rotation.y += ch.spin.y * dt;
        ch.c.rotation.z += ch.spin.z * dt;
        if (grounded && ch.c.position.y < ch.r * 0.5 && ch.vel.y < 0) {
          ch.c.position.y = ch.r * 0.5;
          if (ch.bounces++ === 0 && -ch.vel.y > 6) burstGlass(_v.copy(position).add(ch.c.position), _up, GEODE_DUST);
          ch.vel.y = -ch.vel.y * 0.32;
          ch.vel.x *= 0.55;
          ch.vel.z *= 0.55;
          ch.spin.multiplyScalar(0.5);
        }
        ch.c.scale.setScalar(ch.r * chunkFade);
      }
      // 유리 조각
      const shardFade = t > 0.7 ? Math.max(0.001, 1 - (t - 0.7) / 0.5) : 1;
      for (const sh of shards) {
        sh.vel.y -= 34 * S * dt;
        sh.vel.multiplyScalar(Math.max(0, 1 - dt * 0.8));
        sh.m.position.addScaledVector(sh.vel, dt);
        sh.m.rotation.x += sh.spin * dt;
        sh.m.rotation.z += sh.spin * 0.6 * dt;
        if (grounded && sh.m.position.y < 0) {
          sh.m.position.y = 0;
          sh.vel.set(sh.vel.x * 0.5, Math.abs(sh.vel.y) * 0.25, sh.vel.z * 0.5);
        }
        sh.m.scale.setScalar(sh.sc * shardFade);
      }
      // 땅의 가시 — 솟을 때 밑동에 돌가루, 서 있다가 차례로 부서진다.
      for (const g of gspikes) {
        const lt = t - g.delay;
        if (lt <= 0) continue;
        if (!g.dusted) {
          g.dusted = true;
          burstGlass(_v.copy(position).add(g.m.position).addScaledVector(n, 0.4 * S), n, GEODE_DUST);
        }
        let k = Math.max(0.001, backOut(Math.min(1, lt / 0.16)));
        const endAt = 1.05 + g.delay * 0.8;
        if (t > endAt) {
          if (!g.broken) {
            g.broken = true;
            _v.set(0, 1, 0).applyQuaternion(g.m.quaternion);
            burstGlass(_v.clone().multiplyScalar(g.len * 0.6).add(g.m.position).add(position), _v, GEODE_SHATTER);
          }
          k *= Math.max(0.001, 1 - (t - endAt) / 0.12);
        }
        g.m.scale.set(g.wid * k, g.len * k, g.wid * k);
      }
      // 반짝이 가루
      for (const m of motes) {
        if (t < m.delay) continue;
        m.age += dt;
        const k = m.age / m.life;
        if (k >= 1) {
          m.sp.visible = false;
          continue;
        }
        m.sp.visible = true;
        m.sp.position.addScaledVector(m.vel, dt);
        m.vel.multiplyScalar(Math.max(0, 1 - dt * 0.6));
        const twinkle = 0.5 + 0.5 * Math.sin(m.age * 14 + m.phase);
        m.sp.scale.setScalar(Math.max(0.001, m.base * twinkle * (k < 0.15 ? k / 0.15 : 1 - ((k - 0.15) / 0.85) * 0.7)));
      }
      const fadeAll = t > 2.0 ? Math.max(0, 1 - (t - 2.0) / 0.6) : 1;
      ice.opacity = violet.opacity = 0.93 * fadeAll;
      innerGlow.opacity = 0.6 * fadeAll;
      for (const g of glints) g.opacity = fadeAll;
      return t < 2.7;
    }, [ice, violet, lattice, veil, innerGlow, haloMat, ...glints]);
  }

  // 플라스마 막 — 테두리만 빛나는 구(가운데는 거의 투명하다).
  function plasmaShell(color) {
    return new THREE.ShaderMaterial({
      uniforms: { uColor: { value: new THREE.Color(color) }, uOpacity: { value: 1 } },
      vertexShader: "varying vec3 vN; varying vec3 vV; void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }",
      fragmentShader: "uniform vec3 uColor; uniform float uOpacity; varying vec3 vN; varying vec3 vV; void main() { float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.4); gl_FragColor = vec4(uColor * (0.1 + f * 1.8) * uOpacity, 1.0); }",
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    });
  }
  // 플라스마 핵 — 가운데가 가장 밝고 테두리로 갈수록 스러지는 빛 덩어리(꽉 찬 공처럼 보이지 않게).
  function plasmaCoreMat() {
    return new THREE.ShaderMaterial({
      uniforms: { uColor: { value: new THREE.Color(0xffffff) }, uOpacity: { value: 1 } },
      vertexShader: "varying vec3 vN; varying vec3 vV; void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }",
      fragmentShader: "uniform vec3 uColor; uniform float uOpacity; varying vec3 vN; varying vec3 vV; void main() { float f = pow(abs(dot(normalize(vN), normalize(vV))), 1.8); gl_FragColor = vec4(uColor * f * 1.5 * uOpacity, 1.0); }",
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    });
  }
  // 빛기둥 — 밑동이 가장 밝고 위로 갈수록 사라진다.
  function plasmaBeamMat() {
    return new THREE.ShaderMaterial({
      uniforms: { uColor: { value: new THREE.Color(0x7ff4ff) }, uOpacity: { value: 1 } },
      vertexShader: "varying vec2 vUv; varying vec3 vN; varying vec3 vV; void main() { vUv = uv; vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }",
      fragmentShader: "uniform vec3 uColor; uniform float uOpacity; varying vec2 vUv; varying vec3 vN; varying vec3 vV; void main() { float edge = pow(abs(dot(normalize(vN), normalize(vV))), 1.5); float fade = pow(1.0 - vUv.y, 1.6); gl_FragColor = vec4(uColor * edge * fade * 1.4 * uOpacity, 1.0); }",
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    });
  }
  // 번개 한 줄기 — 서로 엇갈린 띠 둘이라 어느 쪽에서 봐도 보인다. draw를 부를 때마다 꺾이는 자리를 새로 뽑는다.
  function makeBolt(material, seg = 12) {
    const geo = new THREE.BufferGeometry();
    const pos = new THREE.BufferAttribute(new Float32Array((seg + 1) * 4 * 3), 3);
    geo.setAttribute("position", pos);
    const index = [];
    for (let r = 0; r < 2; r++) {
      for (let i = 0; i < seg; i++) {
        const a = r * (seg + 1) * 2 + i * 2;
        index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
    geo.setIndex(index);
    const mesh = new THREE.Mesh(geo, material);
    mesh.frustumCulled = false;
    mesh.visible = false;
    const d = new THREE.Vector3();
    const p1 = new THREE.Vector3();
    const p2 = new THREE.Vector3();
    const pt = new THREE.Vector3();
    return {
      mesh, geo,
      draw(from, to, jag, width) {
        d.subVectors(to, from);
        p1.set(0, 1, 0).cross(d);
        if (p1.lengthSq() < 1e-6) p1.set(1, 0, 0).cross(d);
        p1.normalize();
        p2.crossVectors(d, p1).normalize();
        for (let i = 0; i <= seg; i++) {
          const k = i / seg;
          const bow = Math.sin(k * Math.PI);
          pt.lerpVectors(from, to, k).addScaledVector(p1, (Math.random() - 0.5) * jag * bow).addScaledVector(p2, (Math.random() - 0.5) * jag * bow);
          const wd = width * (1 - k * 0.6) * 0.5;
          for (let r = 0; r < 2; r++) {
            const side = r ? p2 : p1;
            const base = (r * (seg + 1) * 2 + i * 2) * 3;
            pos.array[base] = pt.x + side.x * wd;
            pos.array[base + 1] = pt.y + side.y * wd;
            pos.array[base + 2] = pt.z + side.z * wd;
            pos.array[base + 3] = pt.x - side.x * wd;
            pos.array[base + 4] = pt.y - side.y * wd;
            pos.array[base + 5] = pt.z - side.z * wd;
          }
        }
        pos.needsUpdate = true;
      },
    };
  }
  // 에너지 런처의 폭발 — 빛이 한 점으로 빨려 들었다가 하얗게 터지며 플라스마 핵이 부풀고, 테두리만 빛나는 플라스마 막 둘이 크게 번진다.
  // 자이로 고리 셋이 서로 엇갈려 돌며 넓어지고, 번개 아홉 줄기가 사방으로 지직거리며 뻗는다. 위로 빛기둥이 솟고, 땅에는 하늘빛 충격파
  // 셋 · 이온 불티. 다 터진 뒤에도 바닥에서 잔 전기가 잠시 튀고 이온이 떠오른다.
  const _plasmaC = new THREE.Color();
  const _boltA = new THREE.Vector3();
  const _boltB = new THREE.Vector3();
  function plasmaBlast(position, { normal = _up, size = 1, scorch = true } = {}) {
    const G = fxGeos();
    const n = normal.clone().normalize();
    const S = size;
    const u = new THREE.Vector3(1, 0, 0);
    if (Math.abs(n.x) > 0.9) u.set(0, 0, 1);
    u.cross(n).normalize();
    const w = n.clone().cross(u);
    blastLight.color.set(0x8ff6ff);
    blastLight.position.copy(position).addScaledVector(n, 3);
    blastLightPeak = 2300 * S;
    blastLightAge = 0;
    lightFlash(position, n, S, 0.16, 16, 36, 0xffffff);
    lightFlash(position, n, S, 0.48, 12, 52, 0x55efff);
    shockRing(position, n, S, 0, 26, 0x9ff5ff);
    shockRing(position, n, S, 0.07, 16, 0xffffff);
    shockRing(position, n, S, 0.16, 34, 0x55efff, 0.55);
    if (scorch) tintedScorch(position, n, S, 0xaef6ff, 0.75);
    for (let i = 0; i < 70; i++) {
      const p = glassSparks.take();
      p.kind = 2;
      p.life = 0.3 + Math.random() * 0.55;
      p.size0 = (0.5 + Math.random() * 0.6) * S;
      p.size1 = 0.08;
      randomHemisphere(_v, n, 0.15);
      p.sprite.position.copy(position).addScaledVector(n, 1 * S);
      p.vel.copy(_v).multiplyScalar((18 + Math.random() * 46) * S);
      p.drag = 2.4;
      p.grav = 4;
      p.sprite.material.color.set(i % 3 ? 0x55efff : 0xffffff);
      p.sprite.visible = true;
    }
    for (let i = 0; i < 34; i++) { // 이온 — 땅에서 천천히 떠오른다
      const p = glassSparks.take();
      p.kind = 2;
      p.life = 0.8 + Math.random() * 0.8;
      p.size0 = (0.35 + Math.random() * 0.45) * S;
      p.size1 = 0.05;
      const a = Math.random() * Math.PI * 2;
      const d = Math.random() * 7 * S;
      p.sprite.position.copy(position).addScaledVector(u, Math.cos(a) * d).addScaledVector(w, Math.sin(a) * d).addScaledVector(n, 0.3 * S);
      p.vel.copy(n).multiplyScalar((3 + Math.random() * 5) * S);
      p.drag = 1.2;
      p.grav = -2;
      p.sprite.material.color.set(i % 2 ? 0x9ff5ff : 0xffffff);
      p.sprite.visible = true;
    }

    const group = new THREE.Group();
    group.position.copy(position).addScaledVector(n, 1.2 * S);
    const coreMat = plasmaCoreMat();
    const shellA = plasmaShell(0x55efff);
    const shellB = plasmaShell(0xc8fbff);
    const gyroMat = new THREE.MeshBasicMaterial({ color: 0x9ff5ff, transparent: true, opacity: 1, depthWrite: false, blending: THREE.AdditiveBlending });
    const boltHot = new THREE.MeshBasicMaterial({ color: 0xe8fdff, transparent: true, opacity: 1, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
    const boltCyan = new THREE.MeshBasicMaterial({ color: 0x55efff, transparent: true, opacity: 1, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
    const boltGround = new THREE.MeshBasicMaterial({ color: 0x9ff5ff, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
    const beamMat = plasmaBeamMat();
    const core = new THREE.Mesh(G.ball, coreMat);
    const shell1 = new THREE.Mesh(G.ball, shellA);
    const shell2 = new THREE.Mesh(G.ball, shellB);
    group.add(core, shell1, shell2);
    const gyros = [0, 1, 2].map((i) => {
      const m = new THREE.Mesh(G.gyro, gyroMat);
      m.rotation.set(i * 1.05 + 0.4, i * 0.7, i * 0.5);
      group.add(m);
      return { m, axis: new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize(), speed: 5 + i * 2 };
    });
    const beam = new THREE.Mesh(G.beam, beamMat);
    beam.quaternion.setFromUnitVectors(_up, n);
    beam.position.copy(n).multiplyScalar(-1.2 * S);
    group.add(beam);
    const bolts = Array.from({ length: 9 }, (_, i) => {
      const b = makeBolt(i % 3 ? boltCyan : boltHot);
      group.add(b.mesh);
      randomHemisphere(_v, n, 0.25);
      return { b, dir: _v.clone(), reach: (7 + Math.random() * 7) * S, next: 0 };
    });
    const groundBolts = Array.from({ length: 3 }, () => {
      const b = makeBolt(boltGround, 8);
      group.add(b.mesh);
      return { b, next: 0 };
    });
    let t = 0;
    addLiveFx(group, (dt) => {
      t += dt;
      // 핵 — 0.05초 동안 빨려 들듯 작아졌다가 부풀어 오르며 하양에서 하늘빛으로 식는다.
      const grow = Math.min(1, Math.max(0, (t - 0.05) / 0.22));
      core.scale.setScalar((t < 0.05 ? 1.2 * (1 - (t / 0.05) * 0.6) : 0.5 + 4.2 * (1 - (1 - grow) ** 3)) * S);
      const coreOp = t < 0.27 ? 1 : Math.max(0, 1 - (t - 0.27) / 0.2);
      coreMat.uniforms.uOpacity.value = coreOp;
      coreMat.uniforms.uColor.value.setRGB(1, 1, 1).lerp(_plasmaC.set(0x55efff), Math.min(1, t / 0.4));
      core.visible = coreOp > 0.01;
      // 막 둘
      const sk = Math.min(1, t / 0.55);
      shell1.scale.setScalar((1 + 9 * (1 - (1 - sk) ** 2.5)) * S);
      shellA.uniforms.uOpacity.value = (1 - sk) ** 1.3;
      shell1.visible = sk < 1;
      const sk2 = Math.min(1, Math.max(0, (t - 0.06) / 0.4));
      shell2.scale.setScalar((0.8 + 6 * (1 - (1 - sk2) ** 2)) * S);
      shellB.uniforms.uOpacity.value = (1 - sk2) ** 1.5 * 1.2;
      shell2.visible = t >= 0.06 && sk2 < 1;
      // 자이로 고리
      const gk = Math.min(1, t / 0.65);
      for (const g of gyros) {
        g.m.rotateOnAxis(g.axis, g.speed * dt * (1 - gk * 0.6));
        g.m.scale.setScalar((1.5 + 9 * (1 - (1 - gk) ** 2)) * S);
      }
      gyroMat.opacity = (1 - gk) ** 1.2;
      // 빛기둥
      const bk = Math.min(1, t / 0.4);
      beam.scale.set(Math.max(0.01, (1.2 - bk) * 0.7) * S, (8 + 26 * bk) * S, Math.max(0.01, (1.2 - bk) * 0.7) * S);
      beamMat.uniforms.uOpacity.value = 1 - bk;
      beam.visible = bk < 1;
      // 번개 — 0.5초 동안 지직거리며 점점 드물어진다.
      for (const bo of bolts) {
        const on = t < 0.65 && Math.random() > t * 1.15;
        bo.b.mesh.visible = on;
        if (!on) continue;
        bo.next -= dt;
        if (bo.next > 0) continue;
        bo.next = 0.045;
        _boltA.set(0, 0, 0);
        _boltB.copy(bo.dir).multiplyScalar(bo.reach * (0.6 + Math.min(1, t * 6) * 0.4));
        bo.b.draw(_boltA, _boltB, 2.2 * S, Math.max(0.08, 0.62 - t * 0.7) * S);
      }
      boltHot.opacity = boltCyan.opacity = Math.max(0, 1 - t / 0.7);
      // 바닥의 잔 전기
      for (const gb of groundBolts) {
        const on = t > 0.3 && t < 1.3 && Math.random() < 0.4 * (1 - (t - 0.3));
        gb.b.mesh.visible = on;
        if (!on) continue;
        gb.next -= dt;
        if (gb.next > 0) continue;
        gb.next = 0.05;
        const a = Math.random() * Math.PI * 2;
        const d = (2 + Math.random() * 5) * S;
        _boltA.copy(u).multiplyScalar(Math.cos(a) * d).addScaledVector(w, Math.sin(a) * d).addScaledVector(n, -1.1 * S);
        _boltB.copy(_boltA).addScaledVector(u, (Math.random() - 0.5) * 3 * S).addScaledVector(w, (Math.random() - 0.5) * 3 * S).addScaledVector(n, Math.random() * 1.2 * S);
        gb.b.draw(_boltA, _boltB, 0.9 * S, 0.26 * S);
      }
      boltGround.opacity = t < 1.1 ? 0.9 : Math.max(0, 0.9 * (1 - (t - 1.1) / 0.2));
      return t < 1.4;
    }, [coreMat, shellA, shellB, gyroMat, boltHot, boltCyan, boltGround, beamMat, ...bolts.map((b) => b.b.geo), ...groundBolts.map((b) => b.b.geo)]);
  }
  // 코인 런처의 폭발 — 픽셀 폭발에 무지개 칸 고리 셋이 계단으로 번지고, 머리 위에 "BOOM!"이 찍힌다.
  function arcadeBlast(position, { normal = _up, size = 1, scorch = true } = {}) {
    pixelBlast(position, { normal, size, scorch });
    const n = normal.clone().normalize();
    const S = size;
    _arcadeA.set(Math.abs(n.y) > 0.9 ? 1 : 0, Math.abs(n.y) > 0.9 ? 0 : 1, 0).cross(n).normalize();
    _arcadeB.crossVectors(n, _arcadeA);
    [[40, 1.2, 34], [30, 1.8, 24], [24, 2.4, 14]].forEach(([count, cell, speed], ring) => {
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2;
        const p = pixels.take();
        p.kind = 16;
        p.hue = Math.floor((i / count) * 8) + ring;
        p.life = 0.5 + ring * 0.13;
        p.size0 = cell * S;
        p.size1 = p.size0;
        _v.copy(_arcadeA).multiplyScalar(Math.cos(a)).addScaledVector(_arcadeB, Math.sin(a));
        p.sprite.position.copy(position).addScaledVector(n, 0.9 * S);
        p.vel.copy(_v).multiplyScalar(speed * S).addScaledVector(n, 2 + ring * 3);
        p.drag = 1.1;
        p.grav = 0;
        p.spin = 0;
        p.sprite.material.rotation = 0;
        p.sprite.visible = true;
      }
    });
    let sign = boomSigns.find((s) => s.age < 0);
    if (!sign) {
      if (boomSigns.length < 3) boomSigns.push((sign = makeBoomSign()));
      else sign = boomSigns.reduce((a, b) => (a.age > b.age ? a : b));
    }
    sign.age = 0;
    sign.base = 14 * S;
    sign.sprite.position.copy(position).addScaledVector(n, 7 * S);
    sign.sprite.material.opacity = 1;
    sign.sprite.visible = true;
  }
  function stepBoomSigns(dt) {
    for (const sign of boomSigns) {
      if (sign.age < 0) continue;
      sign.age += dt;
      const t = sign.age / 0.85;
      if (t >= 1) {
        sign.age = -1;
        sign.sprite.visible = false;
        continue;
      }
      // 부드럽게 커지지 않고 칸으로 튄다 — 옛날 게임의 글자처럼.
      const pop = t < 0.08 ? 0.6 : t < 0.16 ? 1.15 : 1;
      sign.sprite.scale.set(sign.base * pop, (sign.base * pop * 40) / 128, 1);
      sign.sprite.position.y += dt * 1.4;
      sign.sprite.visible = t < 0.7 || Math.floor(t * 24) % 2 === 0;
    }
  }
  // 도트 폭탄 — 1인칭 포구의 폭탄과 같은 그림을 크게 찍는다. 칸 자리와 색은 폭탄마다 같으므로 한 벌을 나눠 쓴다.
  let arcadeBombBody = null;
  function bakeArcadeBomb() {
    const S = 0.17;
    const cells = arcadeBombCells();
    const mesh = new THREE.InstancedMesh(
      new THREE.BoxGeometry(S * 0.98, S * 0.98, S * 0.98),
      new THREE.MeshStandardMaterial({ roughness: 0.42, metalness: 0.25 }),
      cells.length,
    );
    const m = new THREE.Matrix4();
    const color = new THREE.Color();
    cells.forEach(({ x, y, z, key }, i) => {
      mesh.setMatrixAt(i, m.makeTranslation(x * S, y * S, z * S));
      mesh.setColorAt(i, color.set(PIXEL_COLORS[key]));
    });
    return mesh;
  }
  function buildArcadeBomb() {
    arcadeBombBody ??= bakeArcadeBomb();
    const a = arcadeBombBody;
    const body = new THREE.InstancedMesh(a.geometry, a.material, a.count);
    body.instanceMatrix = a.instanceMatrix;
    body.instanceColor = a.instanceColor;
    body.castShadow = true;
    const g = new THREE.Group();
    g.add(body);
    const spark = new THREE.Sprite(new THREE.SpriteMaterial({ color: 0xffe26a, depthWrite: false }));
    spark.position.set(0.17, 1.02, 0);
    spark.scale.setScalar(0.34);
    g.add(spark);
    g.userData = { spark, t: 0 };
    return g;
  }
  function updateArcadeBomb(mesh, dt) {
    const u = mesh.userData;
    u.t += dt;
    const frame = Math.floor(u.t * 16);
    u.spark.visible = frame % 2 === 0;
    u.spark.material.color.copy(ARCADE_COLORS[frame % 8]);
  }
  // 날아간 자리에 무지개 칸이 끊겨 남는다 — 어디로 가는지 눈으로 따라갈 수 있어야 피하고 노릴 수 있다.
  let arcadeHue = 0;
  function arcadeTrail(position) {
    for (let i = 0; i < 2; i++) {
      const p = pixels.take();
      p.kind = 16;
      p.hue = arcadeHue++;
      p.life = 0.34 + Math.random() * 0.16;
      p.size0 = i ? 0.42 : 0.62;
      p.size1 = p.size0;
      p.vel.set((Math.random() - 0.5) * 2.4, (Math.random() - 0.5) * 2.4, (Math.random() - 0.5) * 2.4);
      p.drag = 2;
      p.grav = 0;
      p.spin = 0;
      p.sprite.material.rotation = 0;
      p.sprite.position.copy(position);
      p.sprite.visible = true;
    }
  }

  function update(dt) {
    stepLiveFx(dt);
    stepPool(glassSparks, dt);
    for (const s of spikes) {
      if (!s.alive) continue;
      s.age += dt;
      const k = s.age / s.life;
      if (k >= 1) {
        s.alive = false;
        s.mesh.visible = false;
        continue;
      }
      const rise = 1 - (1 - Math.min(1, k / 0.1)) ** 3;
      const sink = k > 0.62 ? 1 - (k - 0.62) / 0.38 : 1;
      s.mesh.scale.set(s.width * sink, s.length * rise * (0.55 + 0.45 * sink), s.width * sink);
      if (!s.broken && k > 0.62) { // 다 솟은 뒤 부서진다
        s.broken = true;
        _v.set(0, 1, 0).applyQuaternion(s.mesh.quaternion);
        burstSparks(s.mesh.position.clone().addScaledVector(_v, s.length * 0.6), _v, SPIKE_BREAK);
      }
    }
    stepPool(flashes, dt);
    stepBoomSigns(dt);
    stepPool(pixels, dt);
    stepPool(feathers, dt);
    stepPool(fire, dt);
    stepPool(sparks, dt);
    stepPool(smoke, dt);
    stepPool(trail, dt);
    for (const pl of pillars) {
      if (!pl.alive) continue;
      pl.age += dt;
      const t = pl.age / pl.life;
      if (t >= 1) {
        pl.alive = false;
        pl.mesh.visible = false;
        continue;
      }
      const r = pl.radius * (t < 0.14 ? 0.3 + (t / 0.14) * 0.7 : 1 - (t - 0.14) * 0.9);
      pl.mesh.scale.set(r, pl.height, r);
      pl.mesh.material.opacity = (t < 0.1 ? t / 0.1 : (1 - t) / 0.9) * 0.5;
    }
    for (const r of rings) {
      if (!r.alive) continue;
      if (r.delay > 0) {
        r.delay -= dt;
        continue;
      }
      r.mesh.visible = true;
      r.age += dt;
      const t = r.age / r.life;
      if (t >= 1) {
        r.alive = false;
        r.mesh.visible = false;
        continue;
      }
      const sc = 0.6 + r.radius * Math.pow(t, 0.5);
      r.mesh.scale.set(sc, sc, sc);
      r.mesh.material.opacity = 0.75 * (1 - t);
    }
    for (const c of voidCores) {
      if (!c.alive) continue;
      c.age += dt;
      const t = c.age / c.life;
      if (t >= 1) {
        c.alive = false;
        c.mesh.visible = false;
        continue;
      }
      // 부풀어 오르다가(앞의 6할) 터지는 순간 한 점으로 꺼진다.
      const k = t < 0.6 ? 1 - (1 - t / 0.6) ** 3 : 1 - ((t - 0.6) / 0.4) ** 2;
      c.mesh.scale.setScalar(Math.max(0.01, c.radius * k));
    }
    for (const co of coronas) {
      if (!co.alive) continue;
      if (co.delay > 0) {
        co.delay -= dt;
        continue;
      }
      co.sprite.visible = true;
      co.age += dt;
      if (co.age >= co.life) {
        co.alive = false;
        co.sprite.visible = false;
        continue;
      }
      // 터지기 전(0.24초)엔 자라나는 검은 달 둘레에 붙어 타오르고, 터지면 두 배 넘게 번지며 사라진다.
      const hold = co.age < co.burst;
      const k = hold ? 1 - (1 - co.age / co.burst) ** 3 : 1 + 1.3 * (1 - (1 - (co.age - co.burst) / (co.life - co.burst)) ** 2);
      co.sprite.scale.setScalar(Math.max(0.01, co.radius * k));
      co.sprite.material.opacity = hold ? 0.95 : 0.95 * (1 - (co.age - co.burst) / (co.life - co.burst)) ** 1.2;
      co.sprite.material.rotation += dt * 0.7;
    }
    for (const gl of glints) {
      if (!gl.alive) continue;
      if (gl.delay > 0) {
        gl.delay -= dt;
        continue;
      }
      gl.sprite.visible = true;
      gl.age += dt;
      const t = gl.age / gl.life;
      if (t >= 1) {
        gl.alive = false;
        gl.sprite.visible = false;
        continue;
      }
      gl.sprite.scale.setScalar(gl.radius * (0.25 + Math.sin(Math.min(1, t * 2.2) * Math.PI * 0.5) * 0.75));
      gl.sprite.material.opacity = t < 0.4 ? 1 : 1 - (t - 0.4) / 0.6;
      gl.sprite.material.rotation = t * 0.6;
    }
    for (const s of scorches) {
      if (!s.alive) continue;
      s.age += dt;
      if (s.age > 10) {
        s.mesh.material.opacity = Math.max(0, 0.85 * (1 - (s.age - 10) / 4));
        if (s.age > 14) {
          s.alive = false;
          s.mesh.visible = false;
        }
      }
    }
    if (blastLightAge < 1) {
      blastLightAge += dt;
      // 0.04초 만에 최고로 밝았다가 0.5초에 걸쳐 꺼진다(불덩이가 식는 속도와 맞춘다).
      const t = blastLightAge;
      blastLight.intensity = t < 0 ? 0 : blastLightPeak * (t < 0.04 ? t / 0.04 : Math.max(0, 1 - (t - 0.04) / 0.5) ** 2); // 월식은 터질 때까지 어둡다(나이가 음수)
      if (blastLightAge >= 1) blastLight.intensity = 0;
    }
  }

  function clear() {
    for (const pl of [flashes, pixels, feathers, fire, sparks, smoke, trail, glassSparks]) pl.clear();
    clearLiveFx();
    for (const pl of pillars) { pl.alive = false; pl.mesh.visible = false; }
    for (const s of spikes) { s.alive = false; s.mesh.visible = false; }
    for (const r of rings) { r.alive = false; r.mesh.visible = false; }
    for (const c of voidCores) { c.alive = false; c.mesh.visible = false; }
    for (const fx of [...coronas, ...glints]) { fx.alive = false; fx.sprite.visible = false; }
    for (const s of scorches) { s.alive = false; s.mesh.visible = false; }
    blastLight.intensity = 0;
    blastLightAge = 1;
    tailLight.intensity = 0;
  }

  return { explode, voidBlast, eclipseBlast, pixelBlast, cyberBlast, angelBlast, energyBlast, buildEnergyGrenade, updateEnergyGrenade, plasmaBlast, buildPlasmaBomb, updatePlasmaBomb, geodeBlast, crystalBlast, buildCrystalBomb, arcadeBlast, arcadeTrail, buildArcadeBomb, updateArcadeBomb, pixelPuff, splash, buildWaterBalloon, buildVoidGrenade, updateVoidGrenade, buildRocket, updateRocket, muzzleSmoke, smokeLine, burstSparks, rocketGone, update, clear };
}

const ARCADE_COLORS = ARCADE_HUES.map((hex) => new THREE.Color(hex));
const CYBER_COLORS = [new THREE.Color(0x2ff3ff), new THREE.Color(0xff2fb4)];
const _arcadeA = new THREE.Vector3();
const _arcadeB = new THREE.Vector3();

// n 쪽 반구에서 고른 임의 방향(spreadDown만큼은 면 아래로도 조금 샌다).
function randomHemisphere(out, n, spreadDown = 0) {
  for (let i = 0; i < 8; i++) {
    out.set(Math.random() * 2 - 1, Math.random() * 2 - 1, Math.random() * 2 - 1);
    const len = out.length();
    if (len < 0.05 || len > 1) continue;
    out.divideScalar(len);
    if (out.dot(n) < -spreadDown) out.addScaledVector(n, -2 * out.dot(n));
    return out;
  }
  return out.copy(n);
}
