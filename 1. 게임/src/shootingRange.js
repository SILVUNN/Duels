// 사격장(사용자 요청 — "사격장 만들어줘 (모든 무기를 체험해볼수 있게)", 0. 설계/19. 사격장.md).
// 매치가 아닌 혼자 쓰는 공간이다 — 맵(buildRangeMap)과 과녁 인형(createRangeTargets)을 여기 둔다. 무기 고르기 창 · 기록판은
// rangeUi.js, 들어가고 나오기 · 판정 연결은 main.js(appState "range")가 맡는다.
//
// 모양: 남쪽 끝 사격대(빨강 · 검정 사선 띠가 사격선)에서 북쪽으로 290m 가까이 뻗은 밤의 야외 사격장(폭 128m — 사용자 요청
// "사격장을 훨씬 더 크게, 천장도 더 높이"로 예전 72 × 148m에서 넓혔다). 바닥에 거리선 · 숫자(100m까지 10m마다, 그 뒤 25m마다),
// 레인 구분선, 끝에 두 단 흙 둔덕(백스톱)과 "DUELS RANGE" 간판, 머리 위로 25m마다 조명 문(門). 담은 60m, 보이지 않는 천장은
// 120m다. 과녁은 10 · 25 · 50 · 75 · 100 · 150 · 200m에 서 있는 인형 일곱(사격대에서 다 보이게 부채꼴로)과, 18 · 40 · 70m에서
// 좌우로 걷는 인형 셋이다.
// 판정에 들어가는 것은 바닥 · 담 · 백스톱뿐이다(사격 차폐 · 충돌). 간판 · 조명 문 · 바닥 그림은 보이기만 한다.

import * as THREE from "three";
import { CHARACTER, MAP } from "./config.js";
import {
  Batch, floorPlane, wallPlane, standard, glow, decal, worldUV, blockGeometry,
  concreteTexture, floorTileTexture, hazardTexture, wallPanelTexture, signTexture, textTexture, radialGlowTexture,
} from "./mapArt.js";
import { createHumanoidBody } from "./humanoid.js";

const HALF_W = 64;
const HALF_L = 160;
const LINE_Z = 130; // 사격선 — 과녁 거리는 여기서 잰다
const WALL_H = 60; // 담 — 다른 맵(30)의 두 배
const CEIL_H = 120; // 보이지 않는 천장 — 스프링 · 로켓 점프를 마음껏 해 보게 높게 둔다

export const RANGE_SPAWN = { x: 0, z: 142 };

// 과녁 — 서 있는 인형은 레인 하나에 하나씩(x), 걷는 인형은 from ~ to를 오간다(speed m/s). dist는 사격선에서의 거리(m).
// 서 있는 인형은 가까운 것부터 가운데에서 좌우로 번갈아 벌어지는 부채꼴이다 — 사격대에서 고개를 크게 돌리지 않아도 다 보이고, 가장
// 먼 200m가 정면 가운데에 선다.
export const RANGE_TARGETS = [
  { id: "d10", x: -12, dist: 10 },
  { id: "d25", x: 12, dist: 25 },
  { id: "d50", x: -28, dist: 50 },
  { id: "d75", x: 28, dist: 75 },
  { id: "d100", x: -44, dist: 100 },
  { id: "d150", x: 44, dist: 150 },
  { id: "d200", x: 0, dist: 200 },
  { id: "m18", dist: 18, moving: { from: -36, to: 36, speed: 11 } },
  { id: "m40", dist: 40, moving: { from: -50, to: 50, speed: 19 } },
  { id: "m70", dist: 70, moving: { from: -56, to: 56, speed: 26 } },
];

const TARGET_HP = CHARACTER.maxHP;
const RESPAWN_SEC = 1.4; // 쓰러진 인형이 다시 서기까지
const REGEN_AFTER = 2.5; // 이만큼 안 맞으면 체력이 가득 찬다 — 한 발 피해 · 처치 시간을 늘 꽉 찬 체력에서 재게
const GRAVITY = CHARACTER.gravity ?? 220;

// ── 맵 ──────────────────────────────────────────────────────────────────────────────
export function buildRangeMap(group) {
  const colliders = [];
  const obstacles = [];
  const decorations = [];
  const art = new Batch();
  const glowArt = new Batch(); // 빛만 내는 것(그림자 없음)
  const additive = (opts) => new THREE.MeshBasicMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, ...opts,
  });
  const solid = (geo, mat) => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    colliders.push(new THREE.Box3().setFromObject(mesh));
    obstacles.push(mesh);
    return mesh;
  };

  // 바닥 — 사격 구역은 거친 콘크리트, 사격대(사격선 뒤)는 고무 매트 타일.
  const floorGeo = new THREE.PlaneGeometry(HALF_W * 2, HALF_L * 2);
  floorGeo.rotateX(-Math.PI / 2);
  worldUV(floorGeo, 10);
  const ground = new THREE.Mesh(floorGeo, standard(0xffffff, { map: concreteTexture({ key: "range", base: 0x474b52 }), roughness: 0.92 }));
  ground.receiveShadow = true;
  group.add(ground);
  obstacles.push(ground);
  const matMat = standard(0xffffff, {
    map: floorTileTexture({ key: "rangeMat", base: 0x1d2128, grout: 0x0f1115, tiles: 4, variation: 0.03 }), roughness: 0.75,
  });
  const matGeo = floorPlane(HALF_W * 2, HALF_L - LINE_Z, 0, (HALF_L + LINE_Z) / 2, 0.012);
  worldUV(matGeo, 6);
  art.add(matMat, matGeo);

  // 사격선 — 빨강 · 검정 사선 띠와 그 앞의 흰 선.
  const lineMat = decal({ map: hazardTexture({ key: "rangeLine", a: 0xe8453c, b: 0x16171b }), opacity: 0.95 });
  const lineGeo = floorPlane(HALF_W * 2 - 2, 1.4, 0, LINE_Z, 0.04);
  worldUV(lineGeo, 2);
  art.add(lineMat, lineGeo);
  glowArt.add(glow(0xffffff, 0.9), floorPlane(HALF_W * 2 - 2, 0.14, 0, LINE_Z - 0.9, 0.042));

  // 레인 구분선 — 사격선에서 백스톱까지.
  const laneMat = decal({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.25, opacity: 0.32 });
  const laneLen = LINE_Z + HALF_L - 8;
  for (const x of [-56, -40, -24, -8, 8, 24, 40, 56]) art.add(laneMat, floorPlane(0.16, laneLen, x, LINE_Z - laneLen / 2 - 1, 0.03));

  // 거리선 · 숫자 — 10m마다. 25 · 50 · 75 · 100m는 더 밝고 굵다.
  const tickMat = decal({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.2, opacity: 0.2 });
  const majorMat = decal({ color: 0xffd166, emissive: 0xffd166, emissiveIntensity: 0.5, opacity: 0.5 });
  for (let d = 10; LINE_Z - d > -HALF_L + 16; d += 5) {
    if (d <= 100 ? d % 10 !== 0 && d % 25 !== 0 : d % 25 !== 0) continue;
    const z = LINE_Z - d;
    const major = d % 25 === 0;
    art.add(major ? majorMat : tickMat, floorPlane(HALF_W * 2 - 4, major ? 0.22 : 0.1, 0, z, 0.033));
    const numMat = decal({
      map: textTexture({ key: `range-d${d}`, text: `${d}m`, w: 512, h: 256, color: major ? 0xffd166 : 0xffffff,
        font: '800 150px "Rajdhani", "Arial Black", sans-serif' }),
      opacity: major ? 0.85 : 0.5,
    });
    for (const side of [-1, 1]) art.add(numMat, floorPlane(6.4, 3.2, side * (HALF_W - 4.4), z + 2.2, 0.036));
  }

  // 담 — 콘크리트 판넬. 사격 차폐 · 충돌.
  const wallMat = standard(0xffffff, {
    map: wallPanelTexture({ key: "rangeWall", base: 0x2b3038, seam: 0x15181d, bolt: 0x5a616c }), roughness: 0.8, metalness: 0.1,
  });
  const t = 2;
  for (const s of [
    { w: HALF_W * 2 + t * 2, d: t, x: 0, z: -HALF_L },
    { w: HALF_W * 2 + t * 2, d: t, x: 0, z: HALF_L },
    { w: t, d: HALF_L * 2, x: -HALF_W, z: 0 },
    { w: t, d: HALF_L * 2, x: HALF_W, z: 0 },
  ]) {
    solid(blockGeometry(s.w, WALL_H, s.d, s.x, WALL_H / 2, s.z, 0.12), wallMat);
    // 담 위에서 천장까지 보이지 않는 벽 — 담을 넘어 빠져나가지 못하게(다른 맵의 buildCeiling과 같다). 로켓은 담 높이 위의 상자를
    // 무시하므로(main.js의 rocketBlockers) 하늘로 쏜 로켓이 허공에서 터지지 않는다.
    colliders.push(new THREE.Box3(
      new THREE.Vector3(s.x - s.w / 2, WALL_H, s.z - s.d / 2), new THREE.Vector3(s.x + s.w / 2, CEIL_H + 4, s.z + s.d / 2),
    ));
  }
  // 보이지 않는 천장 — 스프링 · 로켓 점프로 하늘로 빠져나가지 못하게.
  colliders.push(new THREE.Box3(new THREE.Vector3(-HALF_W, CEIL_H, -HALF_L), new THREE.Vector3(HALF_W, CEIL_H + 4, HALF_L)));
  // 담 윗단의 빛줄 — 양옆 담 안쪽 면을 따라.
  const railGlow = glow(0x7ee0ff, 1.1);
  for (const side of [-1, 1]) {
    for (const y of [12, 31, 58]) glowArt.add(railGlow, blockGeometry(0.12, 0.2, HALF_L * 2 - 4, side * (HALF_W - 1.05), y, 0));
    glowArt.add(glow(0xffb84a, 0.9), blockGeometry(0.1, 0.12, HALF_L * 2 - 4, side * (HALF_W - 1.05), 2.4, 0));
  }

  // 백스톱 — 끝의 흙 둔덕 두 단과 그 위 간판. 사격 차폐 · 충돌.
  const berm = standard(0xffffff, { map: concreteTexture({ key: "rangeBerm", base: 0x5a4a39 }), roughness: 1 });
  solid(blockGeometry(HALF_W * 2, 12, 12, 0, 6, -HALF_L + 7, 0.15), berm);
  solid(blockGeometry(HALF_W * 2, 8, 8, 0, 16, -HALF_L + 5, 0.15), berm);
  const bigSign = new THREE.MeshBasicMaterial({
    map: signTexture({ key: "range-title", title: "DUELS RANGE", sub: "SHOOTING RANGE · ALL WEAPONS", color: 0xffffff, glowColor: 0xffb84a }),
    transparent: true, depthWrite: false, fog: false, // 300m 끝에서도 안개에 묻히지 않게
  });
  glowArt.add(bigSign, wallPlane(84, 21, 0, 34, -HALF_L + 1.2, "+z"));

  // 조명 문 — 25m마다 레인을 가로지르는 높은 빔과 아래로 빛나는 등, 바닥의 빛 웅덩이.
  const beamMat = standard(0x1a1d23, { roughness: 0.5, metalness: 0.7 });
  const lampMat = glow(0xfff1d6, 2.2);
  const poolMat = additive({ map: radialGlowTexture(), color: 0xffe8c0, opacity: 0.16 });
  for (let d = 0; LINE_Z - d > -HALF_L + 20; d += 25) {
    const z = LINE_Z - d - 2;
    art.box(beamMat, HALF_W * 2 - 2.4, 1.4, 1.4, 0, 30, z);
    for (const side of [-1, 1]) art.box(beamMat, 1.2, 30, 1.2, side * (HALF_W - 1.8), 15, z);
    for (const x of [-48, -32, -16, 0, 16, 32, 48]) {
      glowArt.add(lampMat, blockGeometry(3.2, 0.16, 0.6, x, 29.2, z));
      const pool = new THREE.Mesh(floorPlane(18, 18, x, z, 0.02), poolMat);
      pool.renderOrder = 1;
      group.add(pool);
    }
  }

  // 과녁 자리 — 서 있는 인형은 발밑 빛 고리와 머리 위 거리 간판, 걷는 인형은 길(레일)과 양 끝 기둥.
  const padMat = decal({ color: 0xffb84a, emissive: 0xffb84a, emissiveIntensity: 0.9, opacity: 0.85 });
  const railMat = glow(0xff8f3a, 1.2);
  const postMat = standard(0x2a2e35, { roughness: 0.5, metalness: 0.6 });
  for (const spec of RANGE_TARGETS) {
    const z = LINE_Z - spec.dist;
    if (spec.moving) {
      const { from, to } = spec.moving;
      glowArt.add(railMat, floorPlane(to - from + 3, 0.22, (from + to) / 2, z - 1.6, 0.04));
      glowArt.add(railMat, floorPlane(to - from + 3, 0.22, (from + to) / 2, z + 1.6, 0.04));
      for (const x of [from - 2.2, to + 2.2]) {
        art.box(postMat, 0.6, 2.2, 0.6, x, 1.1, z);
        glowArt.add(glow(0xff8f3a, 1.8), blockGeometry(0.66, 0.2, 0.66, x, 2.3, z));
      }
    } else {
      const ring = new THREE.RingGeometry(2.0, 2.35, 48);
      ring.rotateX(-Math.PI / 2);
      ring.translate(spec.x, 0.045, z);
      art.add(padMat, ring);
    }
    const signMat = new THREE.MeshBasicMaterial({
      map: signTexture({ key: `range-sign-${spec.id}`, title: `${spec.dist} M`, sub: spec.moving ? "MOVING" : "", color: 0xffffff,
        glowColor: spec.moving ? 0xff8f3a : 0xffb84a, w: 1024, h: 256 }),
      transparent: true, depthWrite: false, fog: false, // 먼 과녁의 거리 간판도 또렷하게
    });
    const sx = spec.moving ? spec.moving.to + 2.2 : spec.x;
    const sy = spec.moving ? 4.4 : 11.5;
    glowArt.add(signMat, wallPlane(spec.moving ? 5 : 6.4, spec.moving ? 1.25 : 1.6, sx, sy, z + 0.4, "+z"));
  }

  art.flush(group);
  glowArt.flush(group, { castShadow: false, receiveShadow: false });

  const spawns = { red: [RANGE_SPAWN], blue: [{ x: 0, z: -100 }] };
  const bounds = { halfWidth: HALF_W, halfLength: HALF_L, wallGapHalfWidth: HALF_W };
  // 안개는 멀리(200m 인형이 흐려지지 않게), 그림자는 사격장 전체를 덮게.
  const env = {
    background: 0x0b111c, fog: [0x0b111c, 300, 760], ambient: 0.44,
    hemi: [0xa6bce6, 0x1a1c22, 0.62], sun: { color: 0xfff0db, intensity: 1.05, dir: [0.3, 0.9, 0.45] }, shadowRadius: 175,
  };
  return { colliders, obstacles, spawns, bounds, decorations, env };
}

// ── 과녁 인형 ─────────────────────────────────────────────────────────────────────────
// 매치의 적과 같은 모양(hp · alive · group · hittables · takeDamage · applyKnockback · applyLaunch · applyRoot)이라 main.js의 판정
// (히트스캔 · 근접 · 화염 · 폭발 · 수류탄 직격 · 지뢰 · 올가미)이 그대로 맞힌다. 총을 들고 있지만 쏘지는 않는다. 머리 위에 체력 막대가 뜬다.
class RangeTarget {
  constructor(scene, spec) {
    this.spec = spec;
    this.z = LINE_Z - spec.dist;
    this.homeX = spec.moving ? spec.moving.from : spec.x;
    const body = createHumanoidBody({ bodyColor: spec.moving ? 0xe0762c : 0xd29a3c });
    // 사람 모델의 팔은 늘 총을 쥐는 자세라 총을 든 채로 둔다(빈손이면 허공을 겨눈다) — 쏘지는 않는다.
    body.setGunModel(spec.moving ? "burstRifle" : "assaultRifle");
    this._humanoid = body;
    this.group = body.group;
    this.bodyMesh = body.bodyMesh;
    this.headMesh = body.headMesh;
    this.group.rotation.y = Math.PI; // 사격선(+z)을 본다 — 뒤로 돌아가면 칼 뒤치기가 된다
    this.group.visible = false;
    scene.add(this.group);

    this.barCanvas = document.createElement("canvas");
    this.barCanvas.width = 256;
    this.barCanvas.height = 56;
    this.barTex = new THREE.CanvasTexture(this.barCanvas);
    this.barTex.colorSpace = THREE.SRGBColorSpace;
    this.bar = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.barTex, transparent: true, depthWrite: false }));
    this.bar.scale.set(3.4, 0.74, 1);
    this.bar.position.y = CHARACTER.height + 1.15;
    this.group.add(this.bar);

    this.knock = new THREE.Vector2(); // 밀려나는 속도(x, z)
    this.offset = new THREE.Vector2(); // 밀려난 거리 — 천천히 제자리로 돌아온다
    this.spawn();
    this.group.visible = false;
  }

  get hittables() {
    return [this.bodyMesh, this.headMesh];
  }

  spawn() {
    this.hp = TARGET_HP;
    this.alive = true;
    this.respawnTimer = 0;
    this.sinceHit = 99;
    this.x = this.homeX;
    this.dir = 1;
    this.y = 0;
    this.vy = 0;
    this.rootTimer = 0;
    this.knock.set(0, 0);
    this.offset.set(0, 0);
    this.damageStartAt = null;
    this.lastTtk = null;
    this.group.visible = true;
    this._place();
    this._drawBar();
  }

  takeDamage(amount) {
    if (!this.alive || !(amount > 0)) return;
    const now = performance.now();
    if (this.hp >= TARGET_HP) this.damageStartAt = now; // 가득 찬 체력에서 맞기 시작한 시각 — 처치 시간의 출발점
    this.hp = Math.max(0, this.hp - amount);
    this.sinceHit = 0;
    if (this.hp <= 0) {
      this.alive = false;
      this.group.visible = false;
      this.respawnTimer = RESPAWN_SEC;
      this.lastTtk = this.damageStartAt != null ? (now - this.damageStartAt) / 1000 : null;
    }
    this._drawBar();
  }

  applyKnockback(x, z) {
    if (this.rootTimer > 0) return;
    this.knock.x += x;
    this.knock.y += z;
  }

  applyLaunch(strength) {
    if (this.rootTimer > 0) return;
    this.vy = Math.max(this.vy, strength);
  }

  applyRoot(seconds) {
    if (!this.alive || !(seconds > 0)) return;
    this.rootTimer = Math.max(this.rootTimer, seconds);
    this.knock.set(0, 0);
    if (this.vy > 0) this.vy = 0;
  }

  update(dt) {
    if (!this.alive) {
      this.respawnTimer -= dt;
      if (this.respawnTimer <= 0) this.spawn();
      return;
    }
    this.rootTimer = Math.max(0, this.rootTimer - dt);
    this.sinceHit += dt;
    if (this.sinceHit > REGEN_AFTER && this.hp < TARGET_HP) {
      this.hp = TARGET_HP;
      this.damageStartAt = null;
      this._drawBar();
    }
    const m = this.spec.moving;
    if (m && this.rootTimer <= 0) {
      this.x += this.dir * m.speed * dt;
      if (this.x > m.to) { this.x = m.to; this.dir = -1; }
      if (this.x < m.from) { this.x = m.from; this.dir = 1; }
    }
    // 밀려남 — 속도가 빠르게 잦아들고, 밀려난 거리는 천천히 제자리로 돌아온다(서 있는 인형이 레인을 벗어나지 않게).
    this.offset.x += this.knock.x * dt;
    this.offset.y += this.knock.y * dt;
    const damp = Math.exp(-6 * dt);
    this.knock.multiplyScalar(damp);
    if (this.knock.lengthSq() < 4) this.offset.multiplyScalar(Math.exp(-1.6 * dt));
    // 띄우기 — 중력으로 떨어져 바닥에 선다.
    if (this.y > 0 || this.vy > 0) {
      this.vy -= GRAVITY * dt;
      this.y += this.vy * dt;
      if (this.y <= 0) { this.y = 0; this.vy = 0; }
    }
    this._place();
    this._humanoid.update(dt);
  }

  _place() {
    const limit = HALF_W - 3;
    const x = THREE.MathUtils.clamp(this.x + this.offset.x, -limit, limit);
    this.group.position.set(x, this.y, this.z + this.offset.y);
  }

  // 체력 막대 — 체력이 바뀔 때만 다시 그린다. 초록 → 노랑 → 빨강.
  _drawBar() {
    const g = this.barCanvas.getContext("2d");
    const w = this.barCanvas.width, h = this.barCanvas.height;
    const k = this.hp / TARGET_HP;
    g.clearRect(0, 0, w, h);
    g.fillStyle = "rgba(8, 10, 14, 0.78)";
    roundRect(g, 4, 10, w - 8, h - 20, 10);
    g.fill();
    const color = k > 0.6 ? "#5fe08f" : k > 0.3 ? "#ffd166" : "#ff5c5c";
    g.fillStyle = color;
    roundRect(g, 9, 15, Math.max(0, (w - 18) * k), h - 30, 7);
    g.fill();
    g.font = '800 26px "Rajdhani", "Arial", sans-serif';
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillStyle = "#ffffff";
    g.shadowColor = "rgba(0,0,0,0.8)";
    g.shadowBlur = 4;
    g.fillText(`${Math.ceil(this.hp)} / ${TARGET_HP}`, w / 2, h / 2 + 1);
    g.shadowBlur = 0;
    this.barTex.needsUpdate = true;
  }
}

function roundRect(g, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  g.beginPath();
  g.moveTo(x + rr, y);
  g.arcTo(x + w, y, x + w, y + h, rr);
  g.arcTo(x + w, y + h, x, y + h, rr);
  g.arcTo(x, y + h, x, y, rr);
  g.arcTo(x, y, x + w, y, rr);
  g.closePath();
}

// 과녁 묶음 — 사격장에 들어갈 때 setActive(true)로 세우고, 나갈 때 숨긴다. list는 main.js가 opponents로 쓴다.
export function createRangeTargets(scene) {
  const list = RANGE_TARGETS.map((spec) => new RangeTarget(scene, spec));
  let active = false;
  return {
    list,
    setActive(on) {
      active = on;
      for (const target of list) {
        if (on) target.spawn();
        else target.group.visible = false;
      }
    },
    update(dt) {
      if (!active) return;
      for (const target of list) target.update(dt);
    },
  };
}
