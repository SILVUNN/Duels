// 무기 효과(눈에 보이는 것) — 화염방사기의 불꽃과 페인트볼 건의 페인트.
// 사용자 요청 — "화염방사기는 불을 내뿜고 ... 페인트볼 건은 말 그대로 페인트를 발사해서".
// 규칙은 0. 설계/2. 게임 시스템.md "무기 효과"가 원본이다.
//
// **데미지 판정은 여기서 하지 않는다.** 판정은 main.js가 그 자리에서 한다(페인트볼은 hitscan, 화염방사기는 flameScan) —
// 여기는 그 판정과 **같은 방향·같은 사거리**로 보이는 것만 그린다.
// 효과가 판정을 바꾸면 밸런스(config.js)가 효과 코드에 숨어 버린다.

import * as THREE from "three";
import { WEAPONS } from "./config.js";
import { ARCADE_HUES } from "./skinArt.js";

// ── 공용: 부드러운 원 텍스처 ─────────────────────────────────────────────────────
// 불꽃·연기·페인트 방울이 전부 "가장자리가 흐린 원"이다. 캔버스로 한 번만 그려 둔다.
// 캔버스가 없는 환경(테스트 등)에서는 null — 그때는 텍스처 없는 사각 스프라이트가 된다.
function softCircleTexture() {
  try {
    const size = 64;
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    const g = canvas.getContext("2d");
    const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    grad.addColorStop(0, "rgba(255,255,255,1)");
    grad.addColorStop(0.35, "rgba(255,255,255,0.75)");
    grad.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, size, size);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  } catch {
    return null;
  }
}

const _tmp = new THREE.Vector3();
const _color = new THREE.Color();

function insideAny(colliders, p) {
  for (const box of colliders) if (box.containsPoint(p)) return true;
  return false;
}

// ── 화염방사기 ───────────────────────────────────────────────────────────────
// 예전 불꽃은 **반투명 원뿔 하나**였다 — 모양이 고정이라 "주황색 깔때기"로 보였고 벽도
// 뚫고 나갔다. 이제 **입자**로 뿜는다:
//   - 총구에서 나온 불덩이가 앞으로 날아가며 **커지고**, 색이 흰노랑 → 주황 → 짙은 빨강으로
//     식다가 사라진다(가산 혼합이라 겹칠수록 밝아진다 — 불의 심지).
//   - 끝부분에서 **연기**가 피어올라 위로 흩어진다(일반 혼합, 어둡다).
//   - **벽에 닿으면 그 자리에서 멈추고 옆으로 번진다** — 벽 너머로 불이 나가지 않는다.
//   - 총구 앞에 깜빡이는 주황 조명 — 주변 바닥·벽이 불빛에 물든다.
const FLAME_POOL = 160;
const SMOKE_POOL = 40;
const FLAME_RATE = 90; // 초당 불덩이 수
const FLAME_LIFE = 0.48; // 사거리 끝까지 이 시간에 날아간다(아래 속도 계산)
const FLAME_SPREAD = (WEAPONS.flamethrower.flameRadius * 2) / FLAME_LIFE; // 옆으로 퍼지는 속도의 폭
// 불꽃 색 — 갓 나온 심지(흰노랑) → 주황 → 식은 빨강 → 꺼져 가는 잉걸불.
const FLAME_HOT = new THREE.Color(0xfff1b0);
const FLAME_MID = new THREE.Color(0xffa030);
const FLAME_COOL = new THREE.Color(0xe0461a);
const FLAME_EMBER = new THREE.Color(0x401008);
// 연기 발사기 스킨의 입자 색 — 갓 나온 흰 연기 → 옅은 회색 → 흩어지는 회색.
const SMOKE_HOT = new THREE.Color(0xf4f5f6);
const SMOKE_MID = new THREE.Color(0xd0d3d6);
const SMOKE_COOL = new THREE.Color(0xa4a8ac);
// 픽셀 화염방사기의 불꽃 — 색이 섞이지 않고 네 칸으로 끊겨 바뀐다.
const PIXEL_FLAME = [0xffe26a, 0xff9a24, 0xe0401e, 0x6b1a10].map((c) => new THREE.Color(c));
const PIXEL_STEP = 0.5; // 도트 크기의 단위 — 부드럽게 커지지 않고 계단으로 커진다

// colliders는 배열이나 "지금 배열을 돌려주는 함수" — 맵을 바꾸면 충돌 상자 배열이 통째로
// 새로 만들어지므로(main.js의 rebuildMap) 함수로 받아야 늘 현재 맵 기준으로 막힌다.
const VOID_FLAME_HOT = new THREE.Color(0xe3c4ff);
const VOID_FLAME_MID = new THREE.Color(0x9a3dff);
const VOID_FLAME_COOL = new THREE.Color(0x2a0f66);

export function createFlameFx(scene, colliders) {
  const getColliders = typeof colliders === "function" ? colliders : () => colliders;
  const tex = softCircleTexture();
  const flames = [];
  const smokes = [];
  for (let i = 0; i < FLAME_POOL; i++) {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: tex, color: 0xffcc66, transparent: true, depthWrite: false,
      blending: THREE.AdditiveBlending, opacity: 0,
    }));
    sprite.visible = false;
    scene.add(sprite);
    flames.push({ sprite, vel: new THREE.Vector3(), age: 0, life: 0, alive: false, size: 1, stuck: false });
  }
  for (let i = 0; i < SMOKE_POOL; i++) {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: tex, color: 0x3a3330, transparent: true, depthWrite: false, opacity: 0,
    }));
    sprite.visible = false;
    scene.add(sprite);
    smokes.push({ sprite, vel: new THREE.Vector3(), age: 0, life: 0, alive: false, size: 1 });
  }
  const light = new THREE.PointLight(0xff7a2a, 0, 14, 2);
  scene.add(light);

  const local = { debt: 0, style: "fire" }; // 내 총구 — 상대의 총구는 main.js가 emit으로 따로 넘긴다
  let lit = false; // 이번 프레임에 불(연기 말고)이 나갔나
  let flameCursor = 0;
  let smokeCursor = 0;

  // "fire"(기본), "smoke"(연기 발사기 스킨), "pixel"(픽셀 화염방사기 스킨), "void"(공허 방사기 스킨) — 판정·사거리는 같고 보이는 것만 바뀐다.
  function setStyle(next) {
    local.style = next;
  }

  function spawnSmoke(at, whiteSmoke) {
    const s = smokes[smokeCursor];
    smokeCursor = (smokeCursor + 1) % SMOKE_POOL;
    s.sprite.material.color.set(whiteSmoke ? 0xb8bcc0 : 0x3a3330);
    s.alive = true;
    s.age = 0;
    s.life = 0.9 + Math.random() * 0.6;
    s.size = 1 + Math.random();
    s.sprite.position.copy(at);
    s.vel.set((Math.random() - 0.5) * 1.5, 2 + Math.random() * 1.5, (Math.random() - 0.5) * 1.5);
    s.sprite.visible = true;
  }

  // 총구 하나에서 이번 프레임 몫의 입자를 뿜는다. emitter는 { debt, style } — 총구마다 하나씩 들고 있다.
  // 불은 겹칠수록 밝아지는 가산 혼합이지만 연기는 겹쳐도 하얗게 타면 안 되므로 입자마다 혼합을 고른다.
  function emit(emitter, dt, origin, dir, range) {
    const style = emitter.style;
    const smoke = style === "smoke";
    const speed = range / FLAME_LIFE;
    emitter.debt += dt * FLAME_RATE;
    while (emitter.debt >= 1) {
      emitter.debt -= 1;
      const f = flames[flameCursor];
      flameCursor = (flameCursor + 1) % FLAME_POOL;
      f.alive = true;
      f.stuck = false;
      f.age = Math.random() * 0.03; // 같은 프레임 안에서도 살짝씩 어긋나게
      f.life = FLAME_LIFE * (0.8 + Math.random() * 0.35);
      f.size = 0.9 + Math.random() * 0.6;
      if ((f.style ?? "fire") !== style) {
        f.style = style;
        f.smoke = smoke;
        const m = f.sprite.material;
        m.blending = style === "fire" ? THREE.AdditiveBlending : THREE.NormalBlending; // 공허도 일반 혼합 — 가산이면 밝은 벽 앞에서 희끗한 분홍이 된다
        m.map = style === "pixel" ? null : tex; // 그림 없는 스프라이트는 꽉 찬 네모다
        m.needsUpdate = true;
      }
      // 퍼짐 — 원뿔 안에서 무작위 방향. 사거리 끝의 반지름이 판정(main.js의 flameScan)과 같은 flameRadius다.
      f.vel.copy(dir).multiplyScalar(speed * (0.85 + Math.random() * 0.3));
      f.vel.x += (Math.random() - 0.5) * FLAME_SPREAD;
      f.vel.y += (Math.random() - 0.5) * FLAME_SPREAD * 0.67 + 1.2; // 불은 살짝 위로 뜬다
      f.vel.z += (Math.random() - 0.5) * FLAME_SPREAD;
      f.sprite.position.copy(origin).addScaledVector(dir, 0.2);
      f.sprite.visible = true;
    }
    if (!smoke) { // 연기는 빛나지 않는다
      lit = true;
      light.color.set(style === "void" ? 0xa64dff : 0xff7a2a);
      light.position.copy(origin).addScaledVector(dir, 2.2);
      light.intensity = 26 + Math.random() * 18; // 깜빡임
    }
  }

  // origin: 총구(월드), dir: 조준 방향(단위 벡터), range: 사거리, firing: 지금 쏘는 중인가.
  function update(dt, firing, origin, dir, range) {
    if (firing && origin && dir) emit(local, dt, origin, dir, range);
    else local.debt = 0;
    if (!lit) light.intensity *= Math.max(0, 1 - dt * 14);
    lit = false;

    for (const f of flames) {
      if (!f.alive) continue;
      f.age += dt;
      const t = f.age / f.life;
      if (t >= 1) {
        f.alive = false;
        f.sprite.visible = false;
        if (Math.random() < 0.35) spawnSmoke(f.sprite.position, f.smoke);
        continue;
      }
      if (!f.stuck) {
        _tmp.copy(f.sprite.position).addScaledVector(f.vel, dt);
        if (insideAny(getColliders(), _tmp) || _tmp.y < 0.05) {
          // 벽·바닥에 닿았다 — 멈추고 옆으로 번진다(속도를 크게 줄이고 방향을 흩는다).
          f.stuck = true;
          f.vel.set((Math.random() - 0.5) * 4, 1.5 + Math.random() * 1.5, (Math.random() - 0.5) * 4);
          f.life = Math.min(f.life, f.age + 0.25);
        } else {
          f.sprite.position.copy(_tmp);
        }
      } else {
        f.sprite.position.addScaledVector(f.vel, dt);
      }
      f.vel.multiplyScalar(1 - Math.min(1, dt * 1.6)); // 공기 저항 — 끝으로 갈수록 느려진다
      // 크기: 작게 나와 크게 번진다. 색: 흰노랑 → 주황 → 짙은 빨강.
      const scale = f.size * (0.35 + 2.4 * Math.pow(t, 0.7)) * (f.smoke ? 1.5 : 1);
      if (f.style === "pixel") {
        const size = Math.max(1, Math.round(scale * 0.62 / PIXEL_STEP)) * PIXEL_STEP;
        f.sprite.scale.set(size, size, 1);
        f.sprite.material.color.copy(PIXEL_FLAME[Math.min(3, Math.floor(t * 4))]);
        f.sprite.material.opacity = t > 0.82 ? 0.55 : 0.92;
        continue;
      }
      f.sprite.scale.set(scale, scale, 1);
      if (f.smoke) {
        if (t < 0.4) _color.copy(SMOKE_HOT).lerp(SMOKE_MID, t / 0.4);
        else _color.copy(SMOKE_MID).lerp(SMOKE_COOL, (t - 0.4) / 0.6);
      } else if (f.style === "void") { // 흰 보라 → 보라 → 짙은 남보라로 식는다
        if (t < 0.3) _color.copy(VOID_FLAME_HOT).lerp(VOID_FLAME_MID, t / 0.3);
        else _color.copy(VOID_FLAME_MID).lerp(VOID_FLAME_COOL, (t - 0.3) / 0.7);
      } else if (t < 0.25) _color.copy(FLAME_HOT).lerp(FLAME_MID, t / 0.25);
      else if (t < 0.65) _color.copy(FLAME_MID).lerp(FLAME_COOL, (t - 0.25) / 0.4);
      else _color.copy(FLAME_COOL).lerp(FLAME_EMBER, (t - 0.65) / 0.35);
      f.sprite.material.color.copy(_color);
      f.sprite.material.opacity = (t < 0.1 ? t / 0.1 : 1 - Math.pow((t - 0.1) / 0.9, 1.4)) * (f.smoke ? 0.3 : 0.85);
    }

    for (const s of smokes) {
      if (!s.alive) continue;
      s.age += dt;
      const t = s.age / s.life;
      if (t >= 1) {
        s.alive = false;
        s.sprite.visible = false;
        continue;
      }
      s.sprite.position.addScaledVector(s.vel, dt);
      const scale = s.size * (1 + 2.5 * t);
      s.sprite.scale.set(scale, scale, 1);
      s.sprite.material.opacity = 0.32 * (1 - t) * Math.min(1, t * 6);
    }
  }

  function clear() {
    for (const f of flames) { f.alive = false; f.sprite.visible = false; }
    for (const s of smokes) { s.alive = false; s.sprite.visible = false; }
    light.intensity = 0;
    local.debt = 0;
  }

  return { update, emit, clear, setStyle };
}

// 얼티밋 스나이퍼의 빛줄기 재질 — 보는 쪽을 향한 가운데는 흰빛, 비스듬한 가장자리는 무지개가 줄기를 따라 흐른다.
function prismStreakMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { uAlpha: { value: 1 }, uTime: { value: 0 } },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: `varying vec2 vUv; varying float vFace;
      void main() {
        vUv = uv;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vFace = abs(dot(normalize(normalMatrix * normal), normalize(-mv.xyz)));
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `uniform float uAlpha; uniform float uTime; varying vec2 vUv; varying float vFace;
      vec3 prism(float h) { return 0.56 + 0.44 * cos(6.28318 * (h + vec3(0.0, 0.33, 0.67))); }
      void main() {
        vec3 rim = prism(vUv.y * 3.0 - uTime * 3.0 + vUv.x);
        vec3 col = mix(rim * 1.15, vec3(1.0), smoothstep(0.4, 0.95, vFace));
        gl_FragColor = vec4(col, (0.3 + 0.7 * vFace) * uAlpha);
      }`,
  });
}

// ── 총알 줄기 ────────────────────────────────────────────────────────────────
// 상대가 쏘는 물총·에너지 피스톨의 물줄기·빛줄기. 총구에서 앞으로 뻗어 나가며 사라진다 — 판정과
// 무관한 보이는 것뿐이다. 내 총의 줄기는 1인칭 모형이 따로 그린다(viewmodel.js의 addShotStreaks).
const STREAK_POOL = 12;
export function createStreakFx(scene) {
  const geo = new THREE.CylinderGeometry(0.45, 1, 1, 8);
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, 0, -0.5); // 밑동이 원점이고 −Z로 뻗는다
  const pool = [];
  for (let i = 0; i < STREAK_POOL; i++) {
    const basic = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false });
    const mesh = new THREE.Mesh(geo, basic);
    mesh.visible = false;
    scene.add(mesh);
    pool.push({ mesh, basic, prism: null, t: -1, life: 0.1, length: 1, radius: 0.05, from: new THREE.Vector3(), dir: new THREE.Vector3() });
  }
  let cursor = 0;
  let time = 0;

  function fire(origin, dir, { color, radius, length, life, additive = false, prism = false }) {
    const s = pool[cursor];
    cursor = (cursor + 1) % STREAK_POOL;
    s.t = 0;
    s.life = life;
    s.length = length;
    s.radius = radius;
    s.from.copy(origin);
    s.dir.copy(dir);
    if (prism) { // 얼티밋 스나이퍼 — 가운데는 흰빛, 가장자리는 무지개가 앞으로 흐르는 빛줄기(1인칭 모형과 같은 모양)
      s.prism ??= prismStreakMaterial();
      s.mesh.material = s.prism;
    } else {
      s.mesh.material = s.basic;
      const m = s.basic;
      m.color.set(color);
      m.blending = additive ? THREE.AdditiveBlending : THREE.NormalBlending;
      m.needsUpdate = true;
    }
    s.mesh.position.copy(origin);
    _tmp.copy(origin).sub(dir); // Object3D.lookAt은 +Z를 목표로 돌린다 — 반대쪽을 보게 해 −Z가 앞이 된다
    s.mesh.lookAt(_tmp);
    s.mesh.visible = true;
  }

  function update(dt) {
    time += dt;
    for (const s of pool) {
      if (s.t < 0) continue;
      s.t += dt / s.life;
      if (s.t >= 1) {
        s.t = -1;
        s.mesh.visible = false;
        continue;
      }
      s.mesh.scale.set(s.radius, s.radius, s.length * Math.min(1, s.t * 3));
      s.mesh.position.copy(s.from).addScaledVector(s.dir, s.t * s.t * s.length * 1.4);
      if (s.mesh.material === s.prism) {
        s.prism.uniforms.uAlpha.value = 0.95 * (1 - s.t * s.t);
        s.prism.uniforms.uTime.value = time;
      } else {
        s.mesh.material.opacity = 0.9 * (1 - s.t * s.t);
      }
    }
  }

  function clear() {
    for (const s of pool) {
      s.t = -1;
      s.mesh.visible = false;
    }
  }

  return { fire, update, clear };
}

// ── 페인트볼 ─────────────────────────────────────────────────────────────────
// "말 그대로 페인트를 발사"(사용자 요청). 예전에는 다른 총처럼 아무것도 안 날아가고 맞으면
// 숫자만 떴다. 이제:
//   - **색이 있는 페인트 알**이 실제로 날아간다(발마다 색이 바뀐다).
//   - 닿은 자리에 **페인트 자국**이 남는다 — 가운데 덩어리 + 둘레로 튄 작은 방울들로 된
//     불규칙한 얼룩. 벽이면 벽 면을 따라, 바닥이면 바닥에 눕는다.
//   - 터지는 순간 **방울이 튀어** 중력으로 떨어진다.
//   - 사람에게 맞으면 자국은 남기지 않는다(움직이는 몸에 붙일 수 없다) — 방울만 튄다.
// 자국은 최대 MAX_SPLATS개까지 — 넘으면 가장 오래된 것부터 지운다.
export const PAINT_COLORS = [0xff3b6b, 0x2ee6a6, 0x3aa0ff, 0xffd23a, 0xb45cff, 0xff8a2a];
export const CANDY_COLORS = [0xff7eb6, 0x5fe3c0, 0xffdf5a, 0xb678ff, 0xff5a7a, 0xfff0f6]; // 캔디 발사기 스킨
export const PIXEL_PAINT_COLORS = ARCADE_HUES; // 픽셀 페인트볼 건 스킨
export const DEMON_PAINT_COLORS = [0xff3a1e, 0xc4101e, 0xff7a1a, 0xffb03a]; // 악마 페인트볼 건 스킨 — 끓는 용암
const MAX_SPLATS = 90;
const LAVA_COOL = 2.6; // 용암 자국이 식어 굳는 시간(초)
const LAVA_CRUST = new THREE.Color(0x24120e);
const BALL_SPEED = 95;
const DROPLETS = 9;

export function createPaintFx(scene) {
  const balls = [];
  const splats = [];
  const droplets = [];
  const cooling = []; // 식어 가는 용암 자국
  const ballGeo = new THREE.SphereGeometry(0.11, 12, 10);
  const dropGeo = new THREE.SphereGeometry(0.06, 6, 5);
  const blobGeo = new THREE.CircleGeometry(1, 18);
  const cubeGeo = new THREE.BoxGeometry(0.2, 0.2, 0.2); // 픽셀 페인트볼 건 — 알과 방울도 칸이다
  const dropCube = new THREE.BoxGeometry(0.11, 0.11, 0.11);
  const PIXEL_CELL = 0.17;
  const pixelGeo = new THREE.PlaneGeometry(PIXEL_CELL, PIXEL_CELL);
  let colorCursor = Math.floor(Math.random() * PAINT_COLORS.length);

  function nextColor(palette) {
    colorCursor = (colorCursor + 1) % palette.length;
    return palette[colorCursor];
  }

  // 자국 — 큰 원 하나 + 둘레 작은 원 여러 개를 한 그룹으로. 면(normal)에 맞춰 눕힌다.
  function makeSplat(point, normal, color, lava = false) {
    const mat = new THREE.MeshStandardMaterial({
      color, roughness: 0.35, metalness: 0.05,
      transparent: true, opacity: 0.95, depthWrite: false,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, // 면과 겹쳐 깜빡이지 않게
    });
    if (lava) {
      mat.emissive.set(color);
      cooling.push({ mat, t: 0, from: new THREE.Color(color) });
    }
    const g = new THREE.Group();
    const main = new THREE.Mesh(blobGeo, mat);
    const r = 0.55 + Math.random() * 0.3;
    main.scale.set(r, r * (0.8 + Math.random() * 0.4), 1);
    main.rotation.z = Math.random() * Math.PI;
    g.add(main);
    const spots = 6 + Math.floor(Math.random() * 6);
    for (let i = 0; i < spots; i++) {
      const spot = new THREE.Mesh(blobGeo, mat);
      const a = Math.random() * Math.PI * 2;
      const dist = r * (0.8 + Math.random() * 1.1);
      const sr = 0.05 + Math.random() * 0.16;
      spot.scale.set(sr, sr, 1);
      spot.position.set(Math.cos(a) * dist, Math.sin(a) * dist, 0);
      g.add(spot);
    }
    // 면을 향하게: 원(+Z가 앞)을 normal 방향으로 돌리고, 면에서 살짝 띄운다.
    g.position.copy(point).addScaledVector(normal, 0.02);
    g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal);
    scene.add(g);
    splats.push({ group: g, mat });
    trimSplats();
  }

  // 픽셀 자국 — 격자에 맞춰 찍은 칸들. 둘레가 들쭉날쭉한 도트 얼룩이 되고, 몇 칸은 떨어져 튄다.
  function makePixelSplat(point, normal, color) {
    const mat = new THREE.MeshStandardMaterial({
      color, roughness: 0.35, metalness: 0.05,
      transparent: true, opacity: 0.97, depthWrite: false,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    });
    const R = 3.4 + Math.random() * 1.6;
    const cells = [];
    for (let y = -8; y <= 8; y++) {
      for (let x = -8; x <= 8; x++) {
        const d = Math.hypot(x, y);
        if (d < R - 0.6 + Math.random() * 1.4 || (d < R * 1.7 && Math.random() < 0.05)) cells.push([x, y]);
      }
    }
    const mesh = new THREE.InstancedMesh(pixelGeo, mat, cells.length);
    const m = new THREE.Matrix4();
    cells.forEach(([x, y], i) => mesh.setMatrixAt(i, m.makeTranslation(x * PIXEL_CELL, y * PIXEL_CELL, 0)));
    const g = new THREE.Group();
    g.add(mesh);
    g.position.copy(point).addScaledVector(normal, 0.02);
    g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal);
    scene.add(g);
    splats.push({ group: g, mat, instanced: mesh });
    trimSplats();
  }
  function trimSplats() {
    while (splats.length > MAX_SPLATS) {
      const old = splats.shift();
      scene.remove(old.group);
      old.mat.dispose();
      old.instanced?.dispose();
    }
  }

  function burst(point, normal, color, pixel = false) {
    const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.4 });
    for (let i = 0; i < DROPLETS; i++) {
      const m = new THREE.Mesh(pixel ? dropCube : dropGeo, mat);
      m.position.copy(point);
      const vel = new THREE.Vector3((Math.random() - 0.5) * 7, Math.random() * 5 + 1, (Math.random() - 0.5) * 7);
      if (normal) vel.addScaledVector(normal, 4);
      const s = 0.6 + Math.random() * 0.9;
      m.scale.setScalar(s);
      scene.add(m);
      droplets.push({ mesh: m, vel, life: 0.45 + Math.random() * 0.25, mat });
    }
  }

  // origin: 총구(월드), target: 닿을 자리(없으면 사거리 끝), normal: 닿은 면의 방향(벽·바닥이면
  // 있고, 사람·허공이면 null), onImpact: 닿는 순간 부르는 함수(소리 등).
  // lava: 악마 페인트볼 건의 끓는 용암 알 — { trail(position) }를 넘기면 날면서 불티를 흘리고 자국이 식어 굳는다.
  function fire(origin, target, normal, onImpact, palette = PAINT_COLORS, pixel = false, lava = null) {
    const color = nextColor(palette);
    const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.25, metalness: 0.1, emissive: color, emissiveIntensity: 0.25 });
    if (lava) mat.emissiveIntensity = 2.6;
    const mesh = new THREE.Mesh(pixel ? cubeGeo : ballGeo, mat);
    mesh.position.copy(origin);
    scene.add(mesh);
    const dist = origin.distanceTo(target);
    balls.push({
      mesh, mat, color, pixel, lava, trail: 0,
      from: origin.clone(), to: target.clone(), normal: normal ? normal.clone() : null,
      t: 0, duration: Math.max(0.02, dist / BALL_SPEED), onImpact,
    });
  }

  function update(dt) {
    for (let i = balls.length - 1; i >= 0; i--) {
      const b = balls[i];
      b.t += dt;
      const k = Math.min(1, b.t / b.duration);
      b.mesh.position.lerpVectors(b.from, b.to, k);
      if (b.lava && (b.trail -= dt) <= 0) {
        b.trail = 0.03;
        b.lava.trail(b.mesh.position);
      }
      if (k >= 1) {
        scene.remove(b.mesh);
        b.mat.dispose();
        balls.splice(i, 1);
        if (b.normal) (b.pixel ? makePixelSplat : makeSplat)(b.to, b.normal, b.color, !!b.lava);
        if (b.onImpact) {
          burst(b.to, b.normal, b.color, b.pixel);
          b.onImpact(b.to);
        }
      }
    }
    for (let i = cooling.length - 1; i >= 0; i--) {
      const c = cooling[i];
      c.t = Math.min(1, c.t + dt / LAVA_COOL);
      c.mat.color.copy(c.from).lerp(LAVA_CRUST, c.t);
      c.mat.emissiveIntensity = 2.4 * (1 - c.t) ** 2;
      if (c.t >= 1) cooling.splice(i, 1);
    }
    for (let i = droplets.length - 1; i >= 0; i--) {
      const d = droplets[i];
      d.life -= dt;
      d.vel.y -= 18 * dt;
      d.mesh.position.addScaledVector(d.vel, dt);
      if (d.life <= 0 || d.mesh.position.y < 0) {
        scene.remove(d.mesh);
        droplets.splice(i, 1);
      }
    }
  }

  function clear() {
    cooling.length = 0;
    for (const b of balls) { scene.remove(b.mesh); b.mat.dispose(); }
    balls.length = 0;
    for (const s of splats) {
      scene.remove(s.group);
      s.mat.dispose();
      s.instanced?.dispose();
    }
    splats.length = 0;
    for (const d of droplets) scene.remove(d.mesh);
    droplets.length = 0;
  }

  return { fire, update, clear, get splatCount() { return splats.length; } };
}

// ── 비눗방울 ─────────────────────────────────────────────────────────────────
// 버블건 대포 스킨 — 쏘면 총구에서 비눗방울이 한 움큼 퍼져 나가 둥실 뜨다가 터진다. 판정(산탄)과 무관한 보이는
// 것뿐이고, 사거리 끝까지 날아가지 않는다.
function bubbleTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext("2d");
  const rim = ctx.createRadialGradient(64, 64, 34, 64, 64, 60);
  rim.addColorStop(0, "rgba(255,255,255,0)");
  rim.addColorStop(0.72, "rgba(170,235,255,0.1)");
  rim.addColorStop(0.9, "rgba(255,170,240,0.55)");
  rim.addColorStop(0.97, "rgba(150,255,235,0.8)");
  rim.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = rim;
  ctx.beginPath();
  ctx.arc(64, 64, 62, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.85)";
  ctx.beginPath();
  ctx.ellipse(44, 42, 11, 7, -0.7, 0, Math.PI * 2);
  ctx.fill();
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const BUBBLE_POOL = 48;
export function createBubbleFx(scene) {
  const tex = bubbleTexture();
  const pool = [];
  for (let i = 0; i < BUBBLE_POOL; i++) {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
    sprite.visible = false;
    scene.add(sprite);
    pool.push({ sprite, vel: new THREE.Vector3(), age: 0, life: 1, size: 1, alive: false, wobble: 0 });
  }
  let cursor = 0;

  function burst(origin, dir, count = 12) {
    for (let i = 0; i < count; i++) {
      const b = pool[cursor];
      cursor = (cursor + 1) % BUBBLE_POOL;
      b.alive = true;
      b.age = 0;
      b.life = 0.7 + Math.random() * 0.8;
      b.size = 0.3 + Math.random() * 0.7;
      b.wobble = Math.random() * 6.28;
      b.sprite.position.copy(origin).addScaledVector(dir, 0.3);
      b.vel.copy(dir).multiplyScalar(14 + Math.random() * 22);
      b.vel.x += (Math.random() - 0.5) * 9;
      b.vel.y += (Math.random() - 0.5) * 7 + 1.5;
      b.vel.z += (Math.random() - 0.5) * 9;
      b.sprite.visible = true;
    }
  }

  function update(dt) {
    for (const b of pool) {
      if (!b.alive) continue;
      b.age += dt;
      const t = b.age / b.life;
      if (t >= 1) {
        b.alive = false;
        b.sprite.visible = false;
        continue;
      }
      b.vel.multiplyScalar(Math.max(0, 1 - dt * 3.2));
      b.vel.y += dt * 2.4; // 공기보다 가벼워 살짝 떠오른다
      b.sprite.position.addScaledVector(b.vel, dt);
      b.sprite.position.x += Math.sin(b.wobble + b.age * 7) * dt * 0.5;
      // 터지는 순간 살짝 부풀며 사라진다.
      const scale = b.size * (0.6 + Math.min(1, t * 4) * 0.4) * (t > 0.92 ? 1 + (t - 0.92) * 6 : 1);
      b.sprite.scale.set(scale, scale, 1);
      b.sprite.material.opacity = t > 0.92 ? (1 - t) / 0.08 : 0.92;
    }
  }

  function clear() {
    for (const b of pool) {
      b.alive = false;
      b.sprite.visible = false;
    }
  }

  return { burst, update, clear };
}

// 대포 발사기의 포탄 — 판정은 강력 총의 히트스캔이 이미 했고, 눈에 보이는 쇠공만 맞은 자리까지 날아간다.
// 사람이 눈으로 따라갈 수 있는 속도라 먼 곳에는 포탄이 조금 늦게 닿는다(피해는 쏜 순간 들어가 있다).
const CANNONBALL_POOL = 8;
const CANNONBALL_SPEED = 240;
export function createCannonballFx(scene, onTrail) {
  const geo = new THREE.SphereGeometry(0.34, 16, 12);
  const mat = new THREE.MeshStandardMaterial({ color: 0x1d1f23, roughness: 0.42, metalness: 0.55 });
  const pool = [];
  for (let i = 0; i < CANNONBALL_POOL; i++) {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.visible = false;
    mesh.castShadow = true;
    scene.add(mesh);
    pool.push({ mesh, dir: new THREE.Vector3(), left: 0, onArrive: null, prev: new THREE.Vector3() });
  }
  let cursor = 0;

  function fire(origin, target, onArrive = null) {
    const b = pool[cursor];
    cursor = (cursor + 1) % CANNONBALL_POOL;
    b.mesh.position.copy(origin);
    b.dir.copy(target).sub(origin);
    b.left = b.dir.length();
    b.dir.divideScalar(Math.max(0.001, b.left));
    b.onArrive = onArrive;
    b.mesh.visible = true;
  }

  function update(dt) {
    for (const b of pool) {
      if (!b.mesh.visible) continue;
      const step = Math.min(b.left, CANNONBALL_SPEED * dt);
      b.prev.copy(b.mesh.position);
      b.mesh.position.addScaledVector(b.dir, step);
      b.left -= step;
      onTrail?.(b.prev, b.mesh.position);
      if (b.left <= 0) {
        b.mesh.visible = false;
        b.onArrive?.();
        b.onArrive = null;
      }
    }
  }

  function clear() {
    for (const b of pool) {
      b.mesh.visible = false;
      b.onArrive = null;
    }
  }

  return { fire, update, clear };
}
