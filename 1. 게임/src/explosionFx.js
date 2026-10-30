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
// 입자는 전부 미리 만들어 둔 풀(pool)에서 꺼내 쓴다 — 터질 때마다 메시를 새로 만들면 연사(RPG 0.45초)
// 중에 메모리가 계속 할당된다. 조명도 미리 두 개(폭발용·로켓 꼬리용)만 장면에 넣어 두고 세기만
// 바꾼다 — three.js는 조명 **개수**가 바뀌면 모든 재질의 셰이더를 다시 만들어 화면이 끊긴다.

import * as THREE from "three";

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

const _v = new THREE.Vector3();
const _c = new THREE.Color();
const _q = new THREE.Quaternion();
const _up = new THREE.Vector3(0, 1, 0);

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
    items.push({ sprite, vel: new THREE.Vector3(), age: 0, life: 1, size0: 1, size1: 1, alive: false, kind: 0, drag: 0, grav: 0, spin: 0, delay: 0, bounced: false });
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
      p.sprite.material.rotation = Math.random() * Math.PI * 2;
      return p;
    },
    clear() {
      for (const p of items) { p.alive = false; p.sprite.visible = false; }
    },
  };
}

export function createExplosionFx(scene) {
  const soft = softTex();
  const puff = puffTex();
  const fire = pool(scene, 120, puff, true);
  const smoke = pool(scene, 110, puff, false);
  const sparks = pool(scene, 140, soft, true);
  const trail = pool(scene, 240, puff, false);
  const flashes = pool(scene, 6, soft, true);

  // 충격파 고리 — 맞은 면을 따라 눕는다.
  const ringGeo = new THREE.RingGeometry(0.86, 1, 64);
  const rings = [];
  for (let i = 0; i < 4; i++) {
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
  const blastLight = new THREE.PointLight(0xffa860, 0, 90, 2);
  scene.add(blastLight);
  const tailLight = new THREE.PointLight(0xff8a3a, 0, 26, 2);
  scene.add(tailLight);
  let blastLightPeak = 0;
  let blastLightAge = 1;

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
      s.mesh.material.opacity = 0.85;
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
  function buildRocket() {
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
    part([[0, -1.03], [0.018, -1.02], [0.03, -0.99], [0.044, -0.89]], rocketMats.fuze); // 신관
    part(warheadArc(0.06, 0.47, 9), rocketMats.body);
    part(warheadArc(0.03, 0.06, 2), rocketMats.band); // 식별 띠
    part([...warheadArc(0, 0.03, 2), [0.195, -0.36], [0.17, -0.29], [0.13, -0.22], [0.1, -0.17]], rocketMats.body);
    part([[0.1, -0.17], [0.092, -0.16], [0.092, 0.36], [0.1, 0.38]], rocketMats.dark); // 추진 몸통
    part([[0.075, 0.37], [0.1, 0.38], [0.135, 0.5], [0.1, 0.49], [0, 0.42]], rocketMats.nozzle); // 노즐(뒤로 벌어진다)
    for (let i = 0; i < 4; i++) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.2, 0.24), rocketMats.dark);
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
    return g;
  }

  // 로켓 한 개를 한 프레임 그린다 — 돌리고, 꼬리 불꽃을 일렁이고, 지나온 자리에 연기를 깐다.
  // tailFrom/tailTo: 이번 프레임 꼬리가 지나간 구간(연기를 그 사이에 고르게 깐다 — 빠르게 날아도
  // 연기 줄이 끊기지 않게).
  function updateRocket(rocket, dt, tailFrom, tailTo, boost = 1) {
    const u = rocket.userData;
    u.spinner.rotation.z += dt * 14;
    const flick = 0.85 + Math.random() * 0.3;
    u.flameCore.scale.setScalar(0.9 * flick * (0.8 + boost * 0.4));
    u.flameGlow.scale.setScalar(2.2 * flick * (0.8 + boost * 0.5));
    tailLight.position.copy(tailTo);
    tailLight.intensity = 55 * flick;
    u.smokeDebt += dt * 70;
    const n = Math.floor(u.smokeDebt);
    u.smokeDebt -= n;
    for (let i = 0; i < n; i++) {
      const p = trail.take();
      p.kind = 5;
      p.life = 1.3 + Math.random() * 0.9;
      p.size0 = 0.55 + Math.random() * 0.3;
      p.size1 = 3.2 + Math.random() * 1.8;
      p.sprite.position.lerpVectors(tailFrom, tailTo, (i + Math.random()) / Math.max(1, n));
      p.vel.set((Math.random() - 0.5) * 1.6, 0.6 + Math.random() * 0.8, (Math.random() - 0.5) * 1.6);
      p.drag = 1.2;
      p.grav = -0.4;
      p.spin = (Math.random() - 0.5) * 0.8;
      p.sprite.visible = true;
    }
  }

  // 발사관 앞의 연기 한 줌 — 쏘는 순간 총구에서 확 퍼졌다 흩어진다.
  function muzzleSmoke(position, dir) {
    for (let i = 0; i < 7; i++) {
      const p = trail.take();
      p.kind = 6;
      p.life = 0.7 + Math.random() * 0.6;
      p.size0 = 0.8;
      p.size1 = 3.5 + Math.random() * 2;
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
      if (p.kind === 2 && p.sprite.position.y < 0.05 && !p.bounced) {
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
          m.opacity = (1 - t) * (1 - t) * 0.24;
          break;
        case 7: // 물방울
          m.color.copy(SPLASH_DROP);
          m.opacity = (1 - t * t) * 0.9;
          break;
        case 8: // 물안개
          m.color.copy(SPLASH_MIST);
          m.opacity = Math.min(1, t * 6) * (1 - t) * 0.42;
          break;
        default:
          break;
      }
    }
  }

  function update(dt) {
    stepPool(flashes, dt);
    stepPool(fire, dt);
    stepPool(sparks, dt);
    stepPool(smoke, dt);
    stepPool(trail, dt);
    for (const r of rings) {
      if (!r.alive) continue;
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
      blastLight.intensity = blastLightPeak * (t < 0.04 ? t / 0.04 : Math.max(0, 1 - (t - 0.04) / 0.5) ** 2);
      if (blastLightAge >= 1) blastLight.intensity = 0;
    }
  }

  function clear() {
    for (const pl of [flashes, fire, sparks, smoke, trail]) pl.clear();
    for (const r of rings) { r.alive = false; r.mesh.visible = false; }
    for (const s of scorches) { s.alive = false; s.mesh.visible = false; }
    blastLight.intensity = 0;
    blastLightAge = 1;
    tailLight.intensity = 0;
  }

  return { explode, splash, buildWaterBalloon, buildRocket, updateRocket, muzzleSmoke, rocketGone, update, clear };
}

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
