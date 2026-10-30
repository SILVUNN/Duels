// 무기 효과(눈에 보이는 것) — 화염방사기의 불꽃과 페인트볼 건의 페인트.
// 사용자 요청 — "화염방사기는 불을 내뿜고 ... 페인트볼 건은 말 그대로 페인트를 발사해서".
// 규칙은 0. 설계/2. 게임 시스템.md "무기 효과"가 원본이다.
//
// **데미지 판정은 여기서 하지 않는다.** 두 무기 모두 판정은 지금처럼 main.js의 hitscan이
// 그 자리에서 한다 — 여기는 그 판정과 **같은 방향·같은 사거리**로 보이는 것만 그린다.
// 효과가 판정을 바꾸면 밸런스(config.js)가 효과 코드에 숨어 버린다.

import * as THREE from "three";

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
const FLAME_LIFE = 0.48; // 사거리 12를 이 시간에 날아간다(아래 속도 계산)
// 불꽃 색 — 갓 나온 심지(흰노랑) → 주황 → 식은 빨강 → 꺼져 가는 잉걸불.
const FLAME_HOT = new THREE.Color(0xfff1b0);
const FLAME_MID = new THREE.Color(0xffa030);
const FLAME_COOL = new THREE.Color(0xe0461a);
const FLAME_EMBER = new THREE.Color(0x401008);
// 연기 발사기 스킨의 입자 색 — 갓 나온 흰 연기 → 옅은 회색 → 흩어지는 회색.
const SMOKE_HOT = new THREE.Color(0xf4f5f6);
const SMOKE_MID = new THREE.Color(0xd0d3d6);
const SMOKE_COOL = new THREE.Color(0xa4a8ac);

// colliders는 배열이나 "지금 배열을 돌려주는 함수" — 맵을 바꾸면 충돌 상자 배열이 통째로
// 새로 만들어지므로(main.js의 rebuildMap) 함수로 받아야 늘 현재 맵 기준으로 막힌다.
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

  let spawnDebt = 0;
  let flameCursor = 0;
  let smokeCursor = 0;
  let style = "fire";

  // "fire"(기본) 또는 "smoke"(연기 발사기 스킨) — 판정·사거리는 같고 보이는 것만 바뀐다. 불은 겹칠수록
  // 밝아지는 가산 혼합이지만 연기는 겹쳐도 하얗게 타면 안 되므로 일반 혼합으로 바꾼다.
  function setStyle(next) {
    if (next === style) return;
    style = next;
    for (const f of flames) {
      f.sprite.material.blending = next === "smoke" ? THREE.NormalBlending : THREE.AdditiveBlending;
      f.sprite.material.needsUpdate = true;
    }
    for (const s of smokes) s.sprite.material.color.set(next === "smoke" ? 0xb8bcc0 : 0x3a3330);
  }

  function spawnSmoke(at) {
    const s = smokes[smokeCursor];
    smokeCursor = (smokeCursor + 1) % SMOKE_POOL;
    s.alive = true;
    s.age = 0;
    s.life = 0.9 + Math.random() * 0.6;
    s.size = 1 + Math.random();
    s.sprite.position.copy(at);
    s.vel.set((Math.random() - 0.5) * 1.5, 2 + Math.random() * 1.5, (Math.random() - 0.5) * 1.5);
    s.sprite.visible = true;
  }

  // origin: 총구(월드), dir: 조준 방향(단위 벡터), range: 사거리, firing: 지금 쏘는 중인가.
  function update(dt, firing, origin, dir, range) {
    const speed = range / FLAME_LIFE;
    if (firing && origin && dir) {
      spawnDebt += dt * FLAME_RATE;
      while (spawnDebt >= 1) {
        spawnDebt -= 1;
        const f = flames[flameCursor];
        flameCursor = (flameCursor + 1) % FLAME_POOL;
        f.alive = true;
        f.stuck = false;
        f.age = Math.random() * 0.03; // 같은 프레임 안에서도 살짝씩 어긋나게
        f.life = FLAME_LIFE * (0.8 + Math.random() * 0.35);
        f.size = 0.9 + Math.random() * 0.6;
        // 퍼짐 — 원뿔 안에서 무작위 방향(사거리 끝에서 반지름 약 1.6).
        f.vel.copy(dir).multiplyScalar(speed * (0.85 + Math.random() * 0.3));
        f.vel.x += (Math.random() - 0.5) * 6;
        f.vel.y += (Math.random() - 0.5) * 4 + 1.2; // 불은 살짝 위로 뜬다
        f.vel.z += (Math.random() - 0.5) * 6;
        f.sprite.position.copy(origin).addScaledVector(dir, 0.2);
        f.sprite.visible = true;
      }
      light.position.copy(origin).addScaledVector(dir, 2.2);
      light.intensity = style === "smoke" ? 0 : 26 + Math.random() * 18; // 깜빡임(연기는 빛나지 않는다)
    } else {
      spawnDebt = 0;
      light.intensity *= Math.max(0, 1 - dt * 14);
    }

    for (const f of flames) {
      if (!f.alive) continue;
      f.age += dt;
      const t = f.age / f.life;
      if (t >= 1) {
        f.alive = false;
        f.sprite.visible = false;
        if (Math.random() < 0.35) spawnSmoke(f.sprite.position);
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
      const scale = f.size * (0.35 + 2.4 * Math.pow(t, 0.7)) * (style === "smoke" ? 1.5 : 1);
      f.sprite.scale.set(scale, scale, 1);
      if (style === "smoke") {
        if (t < 0.4) _color.copy(SMOKE_HOT).lerp(SMOKE_MID, t / 0.4);
        else _color.copy(SMOKE_MID).lerp(SMOKE_COOL, (t - 0.4) / 0.6);
      } else if (t < 0.25) _color.copy(FLAME_HOT).lerp(FLAME_MID, t / 0.25);
      else if (t < 0.65) _color.copy(FLAME_MID).lerp(FLAME_COOL, (t - 0.25) / 0.4);
      else _color.copy(FLAME_COOL).lerp(FLAME_EMBER, (t - 0.65) / 0.35);
      f.sprite.material.color.copy(_color);
      f.sprite.material.opacity = (t < 0.1 ? t / 0.1 : 1 - Math.pow((t - 0.1) / 0.9, 1.4)) * (style === "smoke" ? 0.3 : 0.85);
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
    spawnDebt = 0;
  }

  return { update, clear, setStyle };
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
const MAX_SPLATS = 90;
const BALL_SPEED = 95;
const DROPLETS = 9;

export function createPaintFx(scene) {
  const balls = [];
  const splats = [];
  const droplets = [];
  const ballGeo = new THREE.SphereGeometry(0.11, 12, 10);
  const dropGeo = new THREE.SphereGeometry(0.06, 6, 5);
  const blobGeo = new THREE.CircleGeometry(1, 18);
  let colorCursor = Math.floor(Math.random() * PAINT_COLORS.length);

  function nextColor() {
    colorCursor = (colorCursor + 1) % PAINT_COLORS.length;
    return PAINT_COLORS[colorCursor];
  }

  // 자국 — 큰 원 하나 + 둘레 작은 원 여러 개를 한 그룹으로. 면(normal)에 맞춰 눕힌다.
  function makeSplat(point, normal, color) {
    const mat = new THREE.MeshStandardMaterial({
      color, roughness: 0.35, metalness: 0.05,
      transparent: true, opacity: 0.95, depthWrite: false,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, // 면과 겹쳐 깜빡이지 않게
    });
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
    while (splats.length > MAX_SPLATS) {
      const old = splats.shift();
      scene.remove(old.group);
      old.mat.dispose();
    }
  }

  function burst(point, normal, color) {
    const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.4 });
    for (let i = 0; i < DROPLETS; i++) {
      const m = new THREE.Mesh(dropGeo, mat);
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
  function fire(origin, target, normal, onImpact) {
    const color = nextColor();
    const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.25, metalness: 0.1, emissive: color, emissiveIntensity: 0.25 });
    const mesh = new THREE.Mesh(ballGeo, mat);
    mesh.position.copy(origin);
    scene.add(mesh);
    const dist = origin.distanceTo(target);
    balls.push({
      mesh, mat, color,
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
      if (k >= 1) {
        scene.remove(b.mesh);
        b.mat.dispose();
        balls.splice(i, 1);
        if (b.normal) makeSplat(b.to, b.normal, b.color);
        if (b.onImpact) {
          burst(b.to, b.normal, b.color);
          b.onImpact(b.to);
        }
      }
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
    for (const b of balls) { scene.remove(b.mesh); b.mat.dispose(); }
    balls.length = 0;
    for (const s of splats) { scene.remove(s.group); s.mat.dispose(); }
    splats.length = 0;
    for (const d of droplets) scene.remove(d.mesh);
    droplets.length = 0;
  }

  return { fire, update, clear, get splatCount() { return splats.length; } };
}
