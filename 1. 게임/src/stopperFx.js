// 스토퍼(올가미 밧줄, config.js의 stopper)의 눈에 보이는 것 — 0. 설계/5. 아이템/총기류/3. 3번 슬롯 (유틸리티).md "스토퍼".
// 사용자 요청 — "밧줄 던지는건데?" · "밧줄이 보여야지" · "아니 밧줄을 잡아서 던지는 거야": 한쪽 끝을 손에 쥔 채 올가미를 던진다.
// 손에서도, 뻗어 나갈 때도, 걸린 상대의 다리에서도 **밧줄로 보여야** 한다.
//
//   beginRopes() / line(from, to, opts) / endRopes()
//                         이번 프레임의 밧줄 — main.js가 뻗어 나가는 · 거둬들이는 · 당겨진 올가미마다 line을 부른다. from(쥔 손)에서
//                         to(올가미)까지 처진(sag) 밧줄 한 줄 + loop > 0이면 to에 그 반지름의 올가미 고리. 토막은 미리 만들어 두고
//                         다시 쓴다(매 프레임 지오메트리를 새로 만들지 않는다). endRopes가 이번에 안 쓴 토막을 숨긴다.
//   bind(target, seconds, look)
//                         걸린 상대(봇 · 사람 모델)의 다리에 밧줄이 네 바퀴 감긴다 — 처음 0.18초에 넓게 휘감겼다가 확 조여 들고, 묶인
//                         동안 버둥거리듯 조금씩 떨린다. 풀린 두 끝은 발목 옆에 늘어져 흔들린다. 끝나면 고리가 풀려 바닥으로
//                         흘러내리며 사라진다. target.group(발밑)을 따라다닌다.
//
// look(line의 opts.look · bind의 셋째 인자)은 던진 사람의 스토퍼 스킨 id다 — 없으면 삼베 밧줄. 사용자 요청 "공허 스토퍼랑 (영웅)
// 레전드 스토퍼 스킨 만들어줘"(부품은 src/stopperSkins.js):
//   voidStopper   공허 스토퍼(영웅) — 흑요석 고리를 하나하나 엮은 사슬이고, 고리 속으로 보랏빛 공허 줄기가 지난다. 올가미 안에는 공허
//                 문양이 돌고, 매듭 자리에는 흑요석 발톱 셋이 문 검은 핵(강착원반이 돈다)이 있으며, 날아가며 보랏빛 티끌을 흩뿌린다.
//                 다리에는 사슬이 한 줄로 친친 감기고 그 위를 보랏빛 족쇄 고리가 맥박 치며 두른다. 풀린 끝에는 작은 핵이 달린다.
//   dragonStopper 드래곤 스토퍼(레전드) — 밧줄이 비늘 덮인 용의 몸통이고(등가시가 선다), 올가미는 비늘 판 · 금빛 배판 · 용암 핏줄을 갖춘
//                 몸통을 용 머리가 물어 만든 고리(우로보로스)다. 고리 둘레에서 불꽃이 일렁이고 날아가며 불티를 뿌린다. 다리에는
//                 용이 똬리를 틀어 감기고 — 위 끝에 머리, 아래 끝은 꼬리 — 불꽃이 너울대며 불티가 피어오른다.
//
// 밧줄 결(꼬인 가닥)은 사선 줄무늬를 캔버스에 한 번 그려 무늬(texture)로 감는다 — 원기둥을 가닥마다 따로 꼬아 만들면 토막이 너무
// 많아진다. 모양(지오메트리)은 처음 한 번 만들어 두고 같이 쓴다. 사라지는 효과가 있는 것(감긴 밧줄)만 재질을 따로 둔다.
import * as THREE from "three";
import {
  chainLinkGeometry, chainMaterial, strandMaterial, layChain, circlePoints, voidCore, voidSigil, obsidianClawGeometry,
  glowSprite, dragonBody, dragonHead, dragonMaterials,
} from "./stopperSkins.js";

let ropeTexture = null;
// 삼베 밧줄 결 — 밝은 황토색 바탕에 짙은 사선 홈이 세 가닥 꼬인 것처럼 지나간다.
function ropeMap() {
  if (ropeTexture) return ropeTexture;
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 64;
  const x = c.getContext("2d");
  x.fillStyle = "#e6c27c";
  x.fillRect(0, 0, 64, 64);
  for (let i = -2; i < 4; i++) {
    const o = i * 21.3;
    // 가닥 하나 — 가운데는 밝고(볼록) 가장자리로 갈수록 어둡다.
    const grad = x.createLinearGradient(o, 0, o + 21.3, 0);
    grad.addColorStop(0, "#9a7034");
    grad.addColorStop(0.35, "#f7dda2");
    grad.addColorStop(0.62, "#dcb06a");
    grad.addColorStop(1, "#9a7034");
    x.fillStyle = grad;
    x.beginPath();
    x.moveTo(o, 64);
    x.lineTo(o + 21.3, 64);
    x.lineTo(o + 21.3 + 32, 0);
    x.lineTo(o + 32, 0);
    x.closePath();
    x.fill();
  }
  // 잔털 — 작은 밝은 점을 흩뿌려 매끈한 플라스틱처럼 보이지 않게.
  x.fillStyle = "rgba(255, 236, 190, 0.35)";
  for (let i = 0; i < 70; i++) x.fillRect(Math.random() * 64, Math.random() * 64, 1, 1);
  ropeTexture = new THREE.CanvasTexture(c);
  ropeTexture.colorSpace = THREE.SRGBColorSpace;
  ropeTexture.wrapS = THREE.RepeatWrapping;
  ropeTexture.wrapT = THREE.RepeatWrapping;
  return ropeTexture;
}

// 밧줄 재질 — 굵기 1단위당 결이 몇 번 도는지(repeat)는 지오메트리 길이에 맞춰 부르는 쪽이 정한다. 손에 든 밧줄(viewmodel.js)도 쓴다.
export function ropeMaterial(repeatX, { fade = false } = {}) {
  const map = ropeMap().clone();
  map.needsUpdate = true;
  map.repeat.set(repeatX, 1);
  // fade — 사라지는 효과가 있는 것(감긴 · 떨어진 밧줄)만 처음부터 반투명 재질로 둔다(도중에 바꾸면 그리는 순서가 흔들린다).
  return new THREE.MeshStandardMaterial({ map, roughness: 0.92, metalness: 0, transparent: fade });
}

// 용 몸통 비늘 결 — 날아가는 밧줄(원기둥 토막)에 감는다. 원기둥은 v가 길이라, 뒤(+v)를 향해 겹친 반달 비늘을 세로로 그린다. 비늘
// 가장자리를 따라 가는 용암빛 금이 스스로 빛난다(emissiveMap). 몇 장은 금빛, 배 쪽(가로 가운데) 띠는 금빛 배판이다.
let scaleTex = null;
function scaleMaps() {
  if (scaleTex) return scaleTex;
  const draw = (glow) => {
    const c = document.createElement("canvas");
    c.width = c.height = 64;
    const x = c.getContext("2d");
    x.fillStyle = glow ? "#000000" : "#2a0a06";
    x.fillRect(0, 0, 64, 64);
    if (!glow) { // 배판 띠
      x.fillStyle = "#b58842";
      x.fillRect(26, 0, 12, 64);
      x.fillStyle = "#6a4a20";
      for (let y = 0; y < 64; y += 8) x.fillRect(26, y, 12, 1.5);
    }
    const colors = ["#5e1610", "#7a1d12", "#4a120e", "#681a10"];
    for (let row = 5; row >= -1; row--) {
      for (let col = -1; col < 5; col++) {
        const cx = col * 16 + (row % 2 ? 8 : 0);
        if (cx > 18 && cx < 46) continue; // 배판 자리
        const cy = row * 16 + 8;
        const gold = ((row + 8) * 3 + (col + 8) * 5) % 9 === 0;
        x.beginPath();
        x.ellipse(cx, cy, 10, 11.5, 0, 0, Math.PI); // 둥근 쪽이 아래(+v, 꼬리 쪽)
        x.lineTo(cx - 10, cy - 7);
        x.lineTo(cx + 10, cy - 7);
        x.closePath();
        x.fillStyle = glow ? "#000000" : gold ? "#c08a2e" : colors[(row + col + 8) % 4];
        x.fill();
        x.strokeStyle = glow ? "#ffffff" : gold ? "#ffe29a" : "#b8462a";
        x.lineWidth = glow ? 1.6 : 1.1;
        x.beginPath();
        x.ellipse(cx, cy, glow ? 9.6 : 8, glow ? 11 : 9.5, 0, 0.25, Math.PI - 0.25);
        x.stroke();
      }
    }
    const tex = new THREE.CanvasTexture(c);
    if (!glow) tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    return tex;
  };
  scaleTex = { map: draw(false), glow: draw(true) };
  return scaleTex;
}
// 손에 든 드래곤 스토퍼의 밧줄 토막(viewmodel.js)도 쓴다.
export function dragonRopeMaterial(repeatY) {
  const { map, glow } = scaleMaps();
  const m = map.clone();
  const e = glow.clone();
  for (const t of [m, e]) {
    t.needsUpdate = true;
    t.repeat.set(1, repeatY);
  }
  return new THREE.MeshStandardMaterial({
    map: m, emissiveMap: e, emissive: 0xff6a1a, emissiveIntensity: 1.7, roughness: 0.36, metalness: 0.45,
  });
}

// 점 목록을 지나는 밧줄 한 줄(관). 끝은 열려 있지만 매듭 추나 다른 고리가 덮는다.
function ropeTube(points, radius, closed = false, segs = 40) {
  const curve = new THREE.CatmullRomCurve3(points, closed, "catmullrom", 0.5);
  return { geo: new THREE.TubeGeometry(curve, segs, radius, 7, closed), length: curve.getLength() };
}

export function createStopperFx(scene) {
  const binds = []; // { target, left, total, root, coils[], weights[], mat, t }

  // 다리 둘(가운데에서 ±0.34, humanShapes.js의 LEG_X)을 함께 감는 고리 넷 — 발목 · 정강이 · 무릎 · 허벅지 높이(무릎 1.86, 엉덩이 3.22).
  // 고리마다 앞뒤로 조금씩 기울여 한 줄로 친친 감은 것처럼 보이게 한다.
  const COILS = [
    { y: 0.5, r: 0.7, tilt: 0.16 },
    { y: 1.05, r: 0.66, tilt: -0.14 },
    { y: 1.6, r: 0.64, tilt: 0.12 },
    { y: 2.2, r: 0.7, tilt: -0.1 },
  ];
  // 반지름 1 — 고리마다 통째로 줄인다. 관 굵기 0.17은 반지름 0.67로 줄었을 때 날아가는 밧줄과 비슷한 0.11이 된다.
  const coilGeo = new THREE.TorusGeometry(1, 0.17, 8, 32);
  // 고리와 고리 사이를 비스듬히 잇는 줄 — 세 바퀴가 한 줄로 감긴 것처럼 보이게.
  const linkGeo = ropeTube([
    new THREE.Vector3(0.66, 0.58, 0.2), new THREE.Vector3(0.72, 0.82, 0.32), new THREE.Vector3(0.64, 1.05, 0.2),
  ], 0.11, false, 10).geo;
  const link2Geo = ropeTube([
    new THREE.Vector3(-0.62, 1.1, 0.22), new THREE.Vector3(-0.7, 1.35, 0.34), new THREE.Vector3(-0.62, 1.6, 0.2),
  ], 0.11, false, 10).geo;
  const link3Geo = ropeTube([
    new THREE.Vector3(0.62, 1.66, 0.22), new THREE.Vector3(0.72, 1.92, 0.34), new THREE.Vector3(0.68, 2.2, 0.2),
  ], 0.11, false, 10).geo;
  const tailGeo = ropeTube([
    new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.12, -0.25, 0.05), new THREE.Vector3(0.08, -0.5, 0.1),
  ], 0.1, false, 10).geo;
  const knotGeo = new THREE.SphereGeometry(0.15, 10, 8); // 풀린 끝을 묶은 작은 매듭

  // ── 티끌 · 불티 ───────────────────────────────────────────────────────────────────────────────────────
  // 스킨 올가미가 날아가며, 스킨 밧줄이 다리를 감은 동안 흩뿌린다. 스프라이트를 미리 모아 두고 다시 쓴다.
  const VOID_MOTE = { colors: [0xc98bff, 0x8a4dff, 0xe6ccff], rate: 38, life: 0.55, size: 0.24, speed: 1.1, rise: 0.4 };
  const EMBER = { colors: [0xffd27a, 0xff8a24, 0xff5a14], rate: 60, life: 0.75, size: 0.2, speed: 1.5, rise: 2.6 };
  const emitters = []; // 이번 프레임에 티끌을 낼 자리 — line · update가 채우고 update가 비운다
  const motes = [];
  const MAX_MOTES = 200;
  function emitMotes(dt) {
    for (const e of emitters) {
      const n = Math.floor(e.kind.rate * dt * (e.rateScale ?? 1) + Math.random());
      for (let i = 0; i < n; i++) {
        let m = motes.find((o) => o.life <= 0);
        if (!m) {
          if (motes.length >= MAX_MOTES) break;
          m = { sprite: glowSprite(0xffffff, 0), life: 0 };
          m.sprite.frustumCulled = false;
          scene.add(m.sprite);
          motes.push(m);
        }
        const k = e.kind;
        const a = Math.random() * Math.PI * 2;
        const r = (e.spread ?? 0) * (0.4 + Math.random() * 0.6);
        m.sprite.position.set(e.x + Math.cos(a) * r, e.y + (Math.random() - 0.5) * (e.height ?? r), e.z + Math.sin(a) * r);
        m.vx = (Math.random() - 0.5) * k.speed;
        m.vy = (Math.random() - 0.2) * k.speed;
        m.vz = (Math.random() - 0.5) * k.speed;
        m.rise = k.rise;
        m.max = m.life = k.life * (0.6 + Math.random() * 0.6);
        m.size = k.size * (0.6 + Math.random() * 0.7);
        m.sprite.material.color.setHex(k.colors[Math.floor(Math.random() * k.colors.length)]);
        m.sprite.visible = true;
      }
    }
    emitters.length = 0;
  }
  function updateMotes(dt) {
    for (const m of motes) {
      if (m.life <= 0) continue;
      m.life -= dt;
      if (m.life <= 0) {
        m.sprite.visible = false;
        continue;
      }
      m.vy += m.rise * dt;
      m.sprite.position.x += m.vx * dt;
      m.sprite.position.y += m.vy * dt;
      m.sprite.position.z += m.vz * dt;
      const k = m.life / m.max;
      m.sprite.material.opacity = Math.min(1, k * 1.6) * 0.95;
      m.sprite.scale.setScalar(m.size * (0.4 + 0.6 * k));
    }
  }

  // ── 이번 프레임의 밧줄(쥔 손 → 올가미) ──────────────────────────────────────────────────────────────────
  const segGeo = new THREE.CylinderGeometry(1, 1, 1, 7, 1, true); // 높이 1 · 반지름 1 — 토막마다 크기를 맞춘다
  const loopGeo = new THREE.TorusGeometry(1, 0.13, 7, 28); // 반지름 1 — 올가미 크기에 맞춰 통째로 줄인다
  const hondaGeo = new THREE.SphereGeometry(1, 10, 8); // 올가미와 밧줄이 만나는 매듭(혼다)
  const DM = dragonMaterials();
  // 스킨마다 토막 · 고리를 따로 모아 둔다(재질 · 모양이 달라서). 처음 쓰일 때 만든다.
  //   segMat     밧줄 토막(원기둥) 재질 — 공허는 사슬 고리 속을 지나는 가는 빛 줄기다(사슬 고리는 links가 따로 깐다).
  //   width      밧줄 굵기 배율.  links: 사슬 고리를 깔 InstancedMesh.  spikes: 등가시를 깔 InstancedMesh.
  const ROPE_LOOKS = {
    rope: () => {
      const segMat = ropeMaterial(1);
      segMat.map.repeat.set(1, 1.6); // 원기둥은 u가 둘레, v가 길이다 — 길이 방향으로 결이 사선으로 돈다
      return { segMat, width: 1, makeLoop: () => ropeLoop(ropeMaterial(10)) };
    },
    voidStopper: () => {
      const links = new THREE.InstancedMesh(chainLinkGeometry(), chainMaterial(), 1400);
      links.count = 0;
      links.frustumCulled = false;
      scene.add(links);
      return { segMat: strandMaterial(), width: 0.55, makeLoop: voidLoop, motes: VOID_MOTE, links, linkSize: 0.34 }; // 굵게 — "너무 안보여"(사용자 지적)
    },
    dragonStopper: () => {
      const spikes = new THREE.InstancedMesh(new THREE.ConeGeometry(0.5, 1, 6).translate(0, 0.5, 0), DM.horn, 260);
      spikes.count = 0;
      spikes.frustumCulled = false;
      scene.add(spikes);
      return { segMat: dragonRopeMaterial(1.1), width: 1.45, makeLoop: dragonLoop, motes: EMBER, spikes };
    },
  };
  const ropeLooks = new Map();
  function ropeLook(look) {
    const key = ROPE_LOOKS[look] ? look : "rope";
    if (!ropeLooks.has(key)) {
      ropeLooks.set(key, { ...ROPE_LOOKS[key](), segPool: [], loopPool: [], segUsed: 0, loopUsed: 0, linkUsed: 0, spikeUsed: 0 });
    }
    return ropeLooks.get(key);
  }
  // 삼베 올가미 — 고리 + 매듭.
  function ropeLoop(mat) {
    const ring = new THREE.Group();
    const torus = new THREE.Mesh(loopGeo, mat);
    const honda = new THREE.Mesh(hondaGeo, mat);
    ring.add(torus, honda);
    ring.userData = { torus, honda, hondaScale: 1.9 };
    return ring;
  }
  // 공허 올가미 — 흑요석 고리 마흔여섯을 맞물려 엮은 고리, 그 속을 지나는 빛 줄기, 안쪽에서 거꾸로 도는 공허 문양, 고리를 따라
  // 도는 빛 셋. 매듭 자리에는 흑요석 발톱 셋이 문 검은 핵이 있다(고리는 돌아도 핵은 밧줄이 이어지는 자리에 머문다).
  const voidStrandGeo = new THREE.TorusGeometry(1, 0.05, 6, 48);
  const loopLinkPoints = circlePoints(1, 96);
  function voidLoop() {
    const ring = new THREE.Group();
    const torus = new THREE.Group();
    const links = new THREE.InstancedMesh(chainLinkGeometry(), chainMaterial(), 64);
    links.count = layChain(links, 0, loopLinkPoints, 0.33);
    torus.add(links);
    torus.add(new THREE.Mesh(voidStrandGeo, strandMaterial()));
    const sigil = voidSigil(0.86);
    torus.add(sigil);
    const sparks = [0, 1, 2].map((i) => {
      const sp = glowSprite(0xe2c2ff, 0.95);
      sp.scale.setScalar(0.42);
      sp.position.set(Math.cos((i / 3) * Math.PI * 2), Math.sin((i / 3) * Math.PI * 2), 0);
      torus.add(sp);
      return sp;
    });
    const honda = new THREE.Group();
    const core = voidCore(0.17);
    honda.add(core);
    for (let i = 0; i < 3; i++) {
      const claw = new THREE.Mesh(obsidianClawGeometry(), chainMaterial());
      const a = (i / 3) * Math.PI * 2 + Math.PI / 2;
      claw.position.set(Math.cos(a) * 0.17, Math.sin(a) * 0.17, 0);
      claw.rotation.z = a - Math.PI / 2 + Math.PI;
      claw.scale.setScalar(0.24);
      honda.add(claw);
    }
    ring.add(torus, honda);
    let last = 0;
    ring.userData = { torus, honda, hondaScale: 0, fixedHonda: true, tick: (spin, now) => {
      sigil.rotation.z = -spin * 1.6;
      sigil.material.opacity = 0.45 + Math.sin(now * 5) * 0.15;
      core.userData.animate(Math.min(0.05, Math.max(0, now - last)), now);
      last = now;
      sparks.forEach((sp, i) => sp.scale.setScalar(0.32 + Math.sin(spin * 3 + i * 2) * 0.1));
    } };
    return ring;
  }
  // 드래곤 올가미(우로보로스) — 비늘 판 · 금빛 배판 · 등가시 · 용암 핏줄을 갖춘 몸통이 고리를 이루고, 매듭 자리에서 용 머리가 제
  // 몸통을 문다. 고리 둘레에 불꽃 여덟이 일렁인다. 머리는 돌지 않고(밧줄이 이어지는 자리) 몸통 고리만 돈다.
  let dragonRingTemplate = null;
  function dragonLoop() {
    dragonRingTemplate ??= dragonBody(circlePoints(1, 48).slice(0, 48), () => 0.17, { segments: 96, radial: 12, closed: true, plates: 1.1 });
    const ring = new THREE.Group();
    const torus = new THREE.Group();
    torus.add(dragonRingTemplate.clone());
    const flames = Array.from({ length: 8 }, (_, i) => {
      const sp = glowSprite(i % 2 ? 0xff8a24 : 0xffc24a, 0.8);
      const a = (i / 8) * Math.PI * 2;
      sp.position.set(Math.cos(a) * 1.22, Math.sin(a) * 1.22, 0);
      torus.add(sp);
      return sp;
    });
    const honda = new THREE.Group(); // 매듭 자리 = 몸통을 문 머리
    const head = dragonHead();
    head.rotation.set(0, Math.PI / 2, Math.PI); // 주둥이는 고리를 따라(-x), 정수리는 고리 바깥(-y)으로
    head.position.set(0.36, 0.02, 0); // 몸통이 위아래 턱 사이로 지나간다 — 머리가 몸통보다 굵어 무는 모습이 보인다
    head.scale.setScalar(0.95);
    honda.add(head);
    const breath = glowSprite(0xff7a1a, 0.9);
    breath.position.set(-0.5, -0.02, 0);
    breath.scale.setScalar(0.5);
    honda.add(breath);
    ring.add(torus, honda);
    ring.userData = { torus, honda, hondaScale: 0, fixedHonda: true, tick: (spin, now) => {
      flames.forEach((sp, i) => {
        const f = Math.abs(Math.sin(now * 23 + i * 1.9) * Math.sin(now * 7.1 + i));
        sp.material.opacity = 0.35 + 0.6 * f;
        sp.scale.setScalar(0.35 + 0.35 * f);
      });
      breath.material.opacity = 0.6 + 0.35 * Math.sin(now * 17);
      head.userData.jaw.rotation.x = 0.3 + Math.sin(now * 9) * 0.06;
    } };
    return ring;
  }
  const UP = new THREE.Vector3(0, 1, 0);
  const Z = new THREE.Vector3(0, 0, 1);
  const _d = new THREE.Vector3();
  const _p = new THREE.Vector3();
  const _q = new THREE.Vector3();
  const _side = new THREE.Vector3();
  const _down = new THREE.Vector3();
  const _end = new THREE.Vector3();
  const _prev = new THREE.Vector3();
  const _mx = new THREE.Matrix4();
  const _quat = new THREE.Quaternion();
  const _scl = new THREE.Vector3();
  const _back = new THREE.Vector3();
  const pathPoints = Array.from({ length: 32 }, () => new THREE.Vector3());

  function segment(L, a, b, r) {
    let mesh = L.segPool[L.segUsed];
    if (!mesh) {
      mesh = new THREE.Mesh(segGeo, L.segMat);
      mesh.frustumCulled = false;
      scene.add(mesh);
      L.segPool.push(mesh);
    }
    L.segUsed++;
    _d.subVectors(b, a);
    const len = _d.length();
    if (len < 1e-4) {
      mesh.visible = false;
      return;
    }
    mesh.visible = true;
    mesh.position.copy(a).addScaledVector(_d, 0.5);
    mesh.quaternion.setFromUnitVectors(UP, _d.multiplyScalar(1 / len));
    mesh.scale.set(r, len + r * 1.2, r); // 이음매가 벌어지지 않게 조금 겹친다
  }

  function beginRopes() {
    for (const L of ropeLooks.values()) {
      L.segUsed = 0;
      L.loopUsed = 0;
      L.linkUsed = 0;
      L.spikeUsed = 0;
    }
  }

  // from → to 밧줄. sag: 가운데가 아래로 처지는 정도, wave: 옆으로 출렁이는 정도(뻗어 나가는 중), loop: 끝의 올가미 반지름(0이면
  // 없음), spin: 올가미가 제 축으로 도는 각도, radius: 밧줄 굵기. taper: 던진 사람 자기 화면 — 쥔 손이 카메라 바로 앞이라 그쪽
  // 끝을 가늘게 시작한다(안 그러면 눈앞의 토막이 원근 때문에 화면을 가르는 큰 쐐기로 보인다). look: 던진 사람의 스토퍼 스킨.
  function line(from, to, { sag = 0, wave = 0, loop = 0, spin = 0, radius = 0.07, taper = false, look = null } = {}) {
    const L = ropeLook(look);
    radius *= L.width;
    _d.subVectors(to, from);
    const len = _d.length();
    if (len < 1e-3) return;
    const dir = _q.copy(_d).multiplyScalar(1 / len);
    _side.crossVectors(dir, Math.abs(dir.y) > 0.95 ? Z : UP).normalize();
    // 올가미가 있으면 밧줄은 고리의 아래쪽 가장자리(혼다 매듭)에 닿는다.
    _down.crossVectors(_side, dir).normalize(); // dir에 수직인 "아래" 쪽(대략)
    if (_down.y > 0) _down.negate();
    _end.copy(to).addScaledVector(_down, loop);
    const n = Math.max(6, Math.min(30, Math.round(len / 0.6))); // 30까지 뻗어도 꺾임이 도드라지지 않게
    let prevX = from.x, prevY = from.y, prevZ = from.z;
    const now = performance.now() / 1000;
    pathPoints[0].copy(from);
    for (let i = 1; i <= n; i++) {
      const t = i / n;
      const bell = 4 * t * (1 - t); // 가운데서 1, 양 끝 0
      _p.copy(from).lerp(_end, t);
      _p.y -= sag * bell;
      if (wave) _p.addScaledVector(_side, Math.sin(t * Math.PI * 3 - now * 30) * wave * bell);
      pathPoints[i].copy(_p);
      segment(L, _prev.set(prevX, prevY, prevZ), _p, taper ? radius * (0.25 + 0.75 * Math.min(1, t / 0.35)) : radius);
      prevX = _p.x; prevY = _p.y; prevZ = _p.z;
    }
    const path = pathPoints.slice(0, n + 1);
    // 공허 사슬 — 빛 줄기를 따라 흑요석 고리를 엮는다(손 앞에서는 작게).
    if (L.links) {
      L.linkUsed = layChain(L.links, L.linkUsed, path, L.linkSize, { sizeAt: taper ? (t) => 0.3 + 0.7 * Math.min(1, t / 0.35) : null });
      L.links.count = L.linkUsed;
      L.links.instanceMatrix.needsUpdate = true;
    }
    // 용 몸통 — 등줄기(위쪽)를 따라 0.45마다 금 가시가 꼬리 쪽으로 젖혀 선다.
    if (L.spikes) {
      let walked = 0;
      let next = 0.3;
      for (let i = 1; i < path.length && L.spikeUsed < L.spikes.instanceMatrix.count; i++) {
        _d.subVectors(path[i], path[i - 1]);
        const segLen = _d.length();
        if (segLen < 1e-5) continue;
        _d.multiplyScalar(1 / segLen);
        while (next <= walked + segLen && L.spikeUsed < L.spikes.instanceMatrix.count) {
          const t = next / Math.max(1e-3, len);
          const r = taper ? radius * (0.25 + 0.75 * Math.min(1, t / 0.35)) : radius;
          _back.copy(UP).addScaledVector(_d, -UP.dot(_d)).normalize();
          _p.copy(path[i - 1]).addScaledVector(_d, next - walked).addScaledVector(_back, r * 0.9);
          _quat.setFromUnitVectors(UP, _q.copy(_back).multiplyScalar(0.8).addScaledVector(_d, -0.6).normalize());
          _scl.set(r * 0.55, r * 1.3, r * 0.55);
          _mx.compose(_p, _quat, _scl);
          L.spikes.setMatrixAt(L.spikeUsed++, _mx);
          next += 0.42;
        }
        walked += segLen;
      }
      L.spikes.count = L.spikeUsed;
      L.spikes.instanceMatrix.needsUpdate = true;
    }
    if (!(loop > 0)) return;
    let ring = L.loopPool[L.loopUsed];
    if (!ring) {
      ring = L.makeLoop();
      ring.traverse((o) => { o.frustumCulled = false; });
      scene.add(ring);
      L.loopPool.push(ring);
    }
    L.loopUsed++;
    ring.visible = true;
    ring.position.copy(to);
    // 고리 면이 날아가는 방향을 보게(앞이 뚫린 채로 상대를 덮친다) — 살짝 위로 젖혀 둥글게 보이게 한다.
    ring.quaternion.setFromUnitVectors(Z, _p.copy(dir).addScaledVector(UP, 0.35).normalize());
    const u = ring.userData;
    u.torus.rotation.z = spin;
    u.torus.scale.setScalar(loop);
    // 매듭은 밧줄 굵기를 따라 크기가 정해지지만, 핵 · 용 머리처럼 고리에 딸린 것은 고리 크기를 따른다.
    u.honda.scale.setScalar(u.fixedHonda ? loop : radius * u.hondaScale);
    u.honda.position.set(0, -loop, 0);
    u.tick?.(spin, now);
    // 스킨 올가미는 날아가는 동안 티끌 · 불티를 흩뿌린다(update가 이번 프레임 몫을 낸다).
    if (L.motes) emitters.push({ x: to.x, y: to.y, z: to.z, spread: loop, kind: L.motes });
  }

  function endRopes() {
    for (const L of ropeLooks.values()) {
      for (let i = L.segUsed; i < L.segPool.length; i++) L.segPool[i].visible = false;
      for (let i = L.loopUsed; i < L.loopPool.length; i++) L.loopPool[i].visible = false;
      if (L.links && L.linkUsed === 0) L.links.count = 0;
      if (L.spikes && L.spikeUsed === 0) L.spikes.count = 0;
    }
  }

  // ── 다리에 감긴 밧줄 ───────────────────────────────────────────────────────────────────────────────────
  // 스킨 밧줄은 고리 넷이 아니라 **한 줄이 다리를 친친 감은 나선**이다 — 발목(0.45)에서 허벅지(2.3)까지 네 바퀴. 감기는 동안
  // (wrap) 나선 전체를 옆으로 넓혔다가 조인다(고리 넷이 줄어드는 기본 밧줄과 같은 움직임).
  const HELIX = { y0: 0.45, y1: 2.3, turns: 4, r: 0.68 };
  function helixPoints(count, r = HELIX.r) {
    return Array.from({ length: count + 1 }, (_, i) => {
      const t = i / count;
      const a = t * HELIX.turns * Math.PI * 2;
      const wob = Math.sin(a * 0.5) * 0.04; // 손으로 감은 듯 고르지 않게
      return new THREE.Vector3(Math.cos(a) * (r + wob), HELIX.y0 + (HELIX.y1 - HELIX.y0) * t + Math.sin(a) * 0.08, Math.sin(a) * (r + wob));
    });
  }
  let voidHelix = null; // { points, strandGeo } — 묶일 때마다 다시 만들지 않는다
  let dragonCoilTemplate = null;
  const shackleGeo = new THREE.TorusGeometry(1, 0.035, 6, 40);

  function bind(target, seconds, look = null) {
    if (!target?.group || !(seconds > 0)) return;
    const found = binds.find((b) => b.target === target);
    if (found) {
      found.left = Math.max(found.left, seconds);
      found.total = Math.max(found.total, seconds);
      return;
    }
    const kind = look === "voidStopper" ? "void" : look === "dragonStopper" ? "dragon" : "rope";
    const root = new THREE.Group();
    const b = { target, left: seconds, total: seconds, root, kind, coils: [], links: [], weights: [], mats: [], extras: [], t: 0 };
    if (kind === "rope") buildRopeBind(b);
    else if (kind === "void") buildVoidBind(b);
    else buildDragonBind(b);
    scene.add(root);
    binds.push(b);
  }

  function buildRopeBind(b) {
    const mat = ropeMaterial(18, { fade: true });
    const knotMat = ropeMaterial(3, { fade: true });
    b.mats.push(mat, knotMat);
    b.coils = COILS.map((c) => {
      const m = new THREE.Mesh(coilGeo, mat);
      m.rotation.x = Math.PI / 2 + c.tilt; // 눕힌 고리를 앞뒤로만 살짝 기울인다(다른 축으로 돌리면 고리가 세로로 선다)
      m.position.y = c.y;
      b.root.add(m);
      return { mesh: m, ...c };
    });
    b.links = [linkGeo, link2Geo, link3Geo].map((g) => {
      const m = new THREE.Mesh(g, mat);
      b.root.add(m);
      return m;
    });
    // 풀린 두 끝 — 발목 옆에 늘어져 흔들린다(꼬리 줄 + 끝 매듭).
    b.weights = [-1, 1].map((side) => {
      const w = new THREE.Group();
      w.position.set(side * 0.7, 0.62, side * 0.25);
      w.add(new THREE.Mesh(tailGeo, mat));
      const knot = new THREE.Mesh(knotGeo, knotMat);
      knot.position.set(0.08, -0.55, 0.1);
      w.add(knot);
      b.root.add(w);
      return w;
    });
  }

  // 공허 족쇄 — 사슬 한 줄이 나선으로 감기고, 그 속으로 빛 줄기가 지나며, 감긴 높이마다 보랏빛 족쇄 고리가 맥박 친다. 풀린 두
  // 끝은 짧은 사슬 끝에 작은 검은 핵. 흐려지는 효과는 사슬 재질을 따로 둔다.
  function buildVoidBind(b) {
    voidHelix ??= (() => {
      const points = helixPoints(220);
      return { points, strandGeo: new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 220, 0.035, 5) };
    })();
    const linkMat = chainMaterial().clone();
    linkMat.transparent = true;
    b.mats.push(linkMat);
    const wrap = new THREE.Group();
    const links = new THREE.InstancedMesh(chainLinkGeometry(), linkMat, 140);
    links.count = layChain(links, 0, voidHelix.points, 0.36);
    wrap.add(links);
    const strand = new THREE.Mesh(voidHelix.strandGeo, strandMaterial().clone());
    wrap.add(strand);
    b.extras.push({ obj: strand, phase: 0, kind: "pulse" });
    for (let i = 0; i < 4; i++) {
      const shackle = new THREE.Mesh(shackleGeo, new THREE.MeshBasicMaterial({
        color: 0xc98bff, transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending,
      }));
      shackle.rotation.x = Math.PI / 2 + (i % 2 ? -0.12 : 0.12);
      shackle.position.y = HELIX.y0 + 0.2 + i * 0.5;
      shackle.scale.setScalar(HELIX.r + 0.16);
      wrap.add(shackle);
      b.extras.push({ obj: shackle, phase: i * 1.3, kind: "pulse" });
    }
    b.root.add(wrap);
    b.wrap = wrap;
    b.weights = [-1, 1].map((side) => {
      const w = new THREE.Group();
      w.position.set(side * 0.7, 0.55, side * 0.25);
      const tail = new THREE.InstancedMesh(chainLinkGeometry(), linkMat, 8);
      tail.count = layChain(tail, 0, [new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.1, -0.25, 0.05), new THREE.Vector3(0.08, -0.5, 0.1)], 0.28);
      w.add(tail);
      const core = voidCore(0.1);
      core.position.set(0.08, -0.6, 0.1);
      w.add(core);
      b.extras.push({ obj: core.userData.halo, phase: side, kind: "pulse" });
      b.cores = [...(b.cores ?? []), core];
      b.root.add(w);
      return w;
    });
  }

  // 용의 똬리 — 굵은 위쪽(허벅지)에 머리가 바깥을 노려보고, 아래로 갈수록 가늘어져 발목에서 꼬리 가시로 끝난다. 비늘 판 · 금빛 배판 ·
  // 등가시 · 용암 핏줄은 날아가는 올가미와 같다. 몸통 둘레에서 불꽃이 너울댄다. 이 모양은 묶일 때마다 새로 만들지 않고 복사한다.
  function buildDragonBind(b) {
    dragonCoilTemplate ??= (() => {
      const pts = helixPoints(160, HELIX.r).reverse(); // 머리(위) → 꼬리(아래)
      const body = dragonBody(pts, (t) => 0.2 * (1 - t * 0.7) + 0.02, {
        segments: 260, radial: 10, plates: 1.1,
        bellyAt: (t, out) => { // 배는 다리 쪽(나선 안쪽)을 본다
          const a = (1 - t) * HELIX.turns * Math.PI * 2;
          return out.set(-Math.cos(a), 0, -Math.sin(a));
        },
      });
      const head = dragonHead();
      const top = pts[0];
      head.position.copy(top);
      head.lookAt(pts[3]); // 뒤통수(+z)가 몸통 쪽을 보게 — 주둥이는 몸통이 감겨 오던 방향 그대로 앞으로 뻗는다
      head.position.addScaledVector(new THREE.Vector3(top.x, 0, top.z).normalize(), 0.12);
      head.scale.setScalar(0.62);
      body.add(head);
      return body;
    })();
    const wrap = dragonCoilTemplate.clone();
    b.root.add(wrap);
    b.wrap = wrap;
    b.solid = true; // 흐려지지 않는 재질 — 풀릴 때는 바닥으로 가라앉으며 작아진다
    for (let i = 0; i < 10; i++) {
      const flame = glowSprite(i % 2 ? 0xff8a24 : 0xffc24a, 0.8);
      const a = i * 2.39;
      flame.position.set(Math.cos(a) * (HELIX.r + 0.22), HELIX.y0 + (i / 10) * (HELIX.y1 - HELIX.y0), Math.sin(a) * (HELIX.r + 0.22));
      wrap.add(flame);
      b.extras.push({ obj: flame, phase: i * 1.7, kind: "flame" });
    }
  }

  function dropBind(b) {
    scene.remove(b.root);
    for (const m of b.mats) {
      m.map?.dispose();
      m.dispose();
    }
    for (const e of b.extras) e.obj.material.dispose();
  }

  function update(dt) {
    for (let i = binds.length - 1; i >= 0; i--) {
      const b = binds[i];
      b.left -= dt;
      b.t += dt;
      const alive = b.target.alive !== false && b.target.group.visible !== false;
      if (b.left <= 0 || !alive) {
        dropBind(b);
        binds.splice(i, 1);
        continue;
      }
      b.root.position.copy(b.target.group.position);
      b.root.rotation.y = b.target.group.rotation.y;
      // 휘감기 — 처음 0.18초에 넓은 고리가 위에서 내려오며 조여 든다(1.9배 → 1배).
      const wrapIn = Math.min(1, b.t / 0.18);
      const ease = 1 - (1 - wrapIn) ** 3;
      // 풀리기 — 마지막 0.3초에 고리가 헐거워지며 바닥으로 흘러내린다.
      const out = Math.max(0, 1 - b.left / 0.3);
      const squirm = Math.sin(b.t * 17) * 0.025; // 버둥거림
      for (const c of b.coils) {
        const r = c.r * (1.9 - 0.9 * ease) * (1 + out * 0.6) * (1 + squirm);
        c.mesh.scale.setScalar(r);
        c.mesh.position.y = c.y * (1 - out * 0.85) + (1 - ease) * 0.9;
      }
      if (b.wrap) { // 스킨의 나선 — 통째로 넓혔다 조이고, 풀릴 때 바닥으로 흘러내린다
        const k = (1.9 - 0.9 * ease) * (1 + out * 0.6) * (1 + squirm);
        b.wrap.scale.set(k, 1 - out * 0.8, k);
        b.wrap.position.y = (1 - ease) * 0.9;
        b.wrap.rotation.y = (1 - ease) * 1.2; // 감겨 들어오는 방향으로 돌며 조인다
      }
      for (const l of b.links) l.visible = wrapIn >= 1 && out < 0.5;
      b.weights.forEach((w, j) => {
        w.rotation.z = Math.sin(b.t * 6 + j * 2) * 0.25;
        w.rotation.x = Math.cos(b.t * 5 + j) * 0.2;
        w.position.y = (b.kind === "void" ? 0.55 : 0.62) * (1 - out * 0.8);
      });
      for (const m of b.mats) m.opacity = 1 - out;
      if (b.solid && out > 0) b.wrap.visible = out < 0.95;
      for (const core of b.cores ?? []) core.userData.animate(dt, b.t);
      for (const e of b.extras) {
        const f = e.kind === "flame"
          ? 0.4 + 0.6 * Math.abs(Math.sin(b.t * 21 + e.phase) * Math.sin(b.t * 6.3 + e.phase * 0.7))
          : 0.55 + 0.4 * Math.sin(b.t * 7 + e.phase);
        e.obj.material.opacity = f * (1 - out) * Math.min(1, b.t / 0.18);
        if (e.kind === "flame") e.obj.scale.setScalar(0.34 + 0.4 * f);
      }
      // 묶여 있는 동안 공허 티끌 · 불티가 다리에서 피어오른다.
      if (b.kind !== "rope" && out < 0.6) {
        emitters.push({ x: b.root.position.x, y: b.root.position.y + 1.3, z: b.root.position.z, spread: 0.8, height: 2,
          kind: b.kind === "void" ? VOID_MOTE : EMBER, rateScale: 0.45 });
      }
    }
    emitMotes(dt);
    updateMotes(dt);
  }

  function clear() {
    beginRopes();
    endRopes();
    for (const b of binds) dropBind(b);
    binds.length = 0;
    emitters.length = 0;
    for (const m of motes) {
      m.life = 0;
      m.sprite.visible = false;
    }
  }

  return { bind, update, clear, beginRopes, line, endRopes };
}
