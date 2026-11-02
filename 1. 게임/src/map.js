// 6. 맵/0. 기본 맵.md · 1. 저격 맵.md · 2. 네온 맵.md 기반.
// 기본 맵: 빨강/파랑 스폰존 + 중앙만 통과 가능한 벽 + 대칭 엄폐물.
// 저격 맵: 중앙 분리벽이 없는 대신 스폰 거리가 더 길고, 낮은 엄폐물 몇 개만 둔다.
//
// 꾸밈(사용자 요청 — "맵이 엄청 디테일 하고 세련되게")은 src/mapArt.js의 도구로 얹는다. **충돌
// 상자(colliders)·사격 차폐(obstacles)·스폰은 꾸밈 전과 한 치도 다르지 않다** — 담·엄폐물·
// 발판의 크기와 자리는 config.js 수치 그대로 이 파일이 짓고, 장식은 그 위에 붙일 뿐 판정에는
// 들어가지 않는다(봇 길찾기·시야, 사격, 엄폐 설계가 그대로 유지된다).
//
// 각 맵은 env(하늘색·안개·조명·그림자 범위)도 함께 돌려준다 — main.js의 applyMapEnv가 장면에
// 적용한다. 맵마다 분위기가 다르다: 기본 = 맑은 낮의 하얀 경기장, 저격 = 해 질 녘 사막 사격장,
// 네온 = 밤의 네온 도시.

import * as THREE from "three";
import { MAP, COVER, RAMP, SNIPER_MAP, NEON_MAP, UNIVERSE_MAP } from "./config.js";
import {
  Batch, blockGeometry, floorPlane, wallPlane, trimBlock, skyDome, standard, glow, decal, worldUV, rng, tone,
  floorTileTexture, wallPanelTexture, seamGlowTexture, concreteTexture, hazardTexture, sandbagTexture,
  neonGridTexture, windowTexture, textTexture, seatTexture, chevronTexture,
  radialGlowTexture, beamTexture, signTexture, planetTexture, ringBandTexture, moonTexture, galaxyTexture,
} from "./mapArt.js";
import { WEAPON_MODEL_BUILDERS } from "./viewmodel.js";
import { buildSakuraMap } from "./mapSakura.js";
import { buildFrostMap } from "./mapFrost.js";
import { buildHarborMap } from "./mapHarbor.js";
import { buildCustomMap, customMapData } from "./customMap.js";

export function buildMap(group, mapId = "basic") {
  if (mapId.startsWith("custom:")) return buildCustomMap(group, customMapData(mapId)); // 맵 메이커로 만든 맵
  if (mapId === "sniper") return buildSniperMap(group);
  if (mapId === "neon") return buildNeonMap(group);
  if (mapId === "universe") return buildUniverseMap(group);
  if (mapId === "sakura") return buildSakuraMap(group);
  if (mapId === "frost") return buildFrostMap(group);
  if (mapId === "harbor") return buildHarborMap(group);
  if (mapId === "lobby") return buildLobby(group);
  return buildBasicMap(group);
}

// 팀전(2v2/3v3, 사용자 요청 — "2대2 및 3대3도 추가해줘") 스폰포인트. 팀당 한 자리뿐이던 걸
// 3자리로 늘렸다 — 같은 스폰 라인(z)에서 좌우로 spacing만큼 벌린 가운데(인덱스 0)·왼쪽
// (인덱스 1)·오른쪽(인덱스 2) 순서라, 1v1/연습 모드는 항상 인덱스 0(가운데)만 써서 예전과
// 완전히 같은 위치에 선다. getSpawnPoint가 이 배열에서 인덱스로 하나를 뽑는다.
export function teamSpawns(z, spacing) {
  return [{ x: 0, z }, { x: -spacing, z }, { x: spacing, z }];
}

// 판정에 들어가는 상자 하나 — 충돌 상자와 사격 차폐에 함께 넣는다. 지오메트리를 월드 좌표로
// 구워 두었으므로(blockGeometry) 메시는 원점에 두고, Box3.setFromObject가 예전과 같은 상자를 낸다.
function solid(group, geometry, material, colliders, obstacles) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);
  colliders.push(new THREE.Box3().setFromObject(mesh));
  obstacles.push(mesh);
  return mesh;
}

// 바닥 — 사격 차폐(obstacles)에는 들어가지만 충돌 상자는 없다(예전과 같다).
export function buildGround(group, obstacles, halfWidth, halfLength, material, uvScale) {
  const geo = new THREE.PlaneGeometry(halfWidth * 2, halfLength * 2);
  geo.rotateX(-Math.PI / 2);
  worldUV(geo, uvScale);
  const ground = new THREE.Mesh(geo, material);
  ground.receiveShadow = true;
  group.add(ground);
  obstacles.push(ground);
  return ground;
}

// 판(PlaneGeometry)의 UV를 ru×rv번 되풀이하게 늘린다 — 길쭉한 판에 무늬를 반복해 깔 때.
function repeatUV(geo, ru, rv = 1) {
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * ru, uv.getY(i) * rv);
  uv.needsUpdate = true;
  return geo;
}

// Y축으로 돌린 상자(맵 가운데를 향하는 조명탑 머리 등) — Batch에 그대로 넣는다.
function turnedBox(w, h, d, x, y, z, angle) {
  const geo = new THREE.BoxGeometry(w, h, d);
  geo.rotateY(angle);
  geo.translate(x, y, z);
  return geo;
}

// ── 스폰존 ─────────────────────────────────────────────────────────────────────────
// 반투명 팀 색 판(예전 그대로 — 팀 구분이 이 판의 실제 역할이다) 위에 테두리, 앞쪽 가장자리의
// 팀 색 사선 띠, 자리마다 발판 원, 뒤쪽에 큰 팀 이름을 도색한다. forward는 스폰에서 맵 가운데로
// 향하는 z 방향(+1/-1) — 팀 이름 글자가 스폰에서 앞을 보고 섰을 때 바로 읽히게 돌린다.
export function buildSpawnZone(group, art, { team, halfWidth, depth, zCenter, forward, points, floorY = 0.02 }) {
  const color = team === "red" ? 0xaa2222 : 0x2255aa;
  const bright = team === "red" ? 0xff5a5a : 0x5aa0ff;
  const zone = makeZoneMesh(color, halfWidth, depth);
  zone.position.set(0, floorY, zCenter);
  group.add(zone);

  const frameMat = decal({ color: bright, emissive: bright, emissiveIntensity: 0.55, opacity: 0.9 });
  const inner = halfWidth - 1.2;
  art.add(frameMat, floorPlane(inner * 2, 0.5, 0, zCenter - depth / 2 + 0.9, 0.035));
  art.add(frameMat, floorPlane(inner * 2, 0.5, 0, zCenter + depth / 2 - 0.9, 0.035));
  art.add(frameMat, floorPlane(0.5, depth - 1.8, -inner, zCenter, 0.035));
  art.add(frameMat, floorPlane(0.5, depth - 1.8, inner, zCenter, 0.035));

  // 앞쪽 가장자리(맵 가운데 쪽)의 사선 띠 — "여기서부터 교전 구역".
  const stripeMat = decal({ map: hazardTexture({ key: team, a: bright, b: tone(color, -0.55) }), opacity: 0.85 });
  const stripe = floorPlane(inner * 2, 1.8, 0, zCenter + forward * (depth / 2 - 2.2), 0.04);
  worldUV(stripe, 4);
  art.add(stripeMat, stripe);

  // 스폰 자리 발판 — 바깥 고리 + 옅은 원판.
  const padMat = decal({ color: bright, emissive: bright, emissiveIntensity: 0.9, opacity: 0.85 });
  const padFill = decal({ color: bright, emissive: bright, emissiveIntensity: 0.25, opacity: 0.22 });
  for (const p of points) {
    const ring = new THREE.RingGeometry(2.3, 2.7, 40);
    ring.rotateX(-Math.PI / 2);
    ring.translate(p.x, 0.045, p.z);
    art.add(padMat, ring);
    const disc = new THREE.CircleGeometry(2.3, 40);
    disc.rotateX(-Math.PI / 2);
    disc.translate(p.x, 0.042, p.z);
    art.add(padFill, disc);
  }

  // 팀 이름 — 스폰 뒤쪽 바닥에 크게.
  const nameMat = decal({
    map: textTexture({ key: `spawn-${team}`, text: team === "red" ? "RED" : "BLUE" }),
    color: bright, emissive: bright, emissiveIntensity: 0.3, opacity: 0.55,
  });
  art.add(nameMat, floorPlane(26, 6.5, 0, zCenter - forward * (depth / 2 - 4.2), 0.05, forward > 0 ? Math.PI : 0));
}

// ── 담 꾸밈 ────────────────────────────────────────────────────────────────────────
// 긴 담(x = ±halfWidth)과 끝 담(z = ±halfLength)의 안쪽 면에 밑동 띠·윗단 덮개·세로 기둥(+LED)을
// 두른다. 담 두께가 2라 안쪽 면은 ±(half − 1)이다. 기둥은 skipZ/skipX 근처(맵에 원래 있는 기둥·
// 간판 자리)는 건너뛴다.
// 가운데(0)를 기준으로 좌우 대칭으로 every 간격 — 끝에서부터 세면 담 길이가 간격으로 안 나눠질 때
// 한쪽으로 쏠린다(저격 맵에서 실제로 그랬다).
function symmetricSteps(half, every) {
  const out = [];
  for (let k = -Math.floor(half / every); k <= Math.floor(half / every); k++) {
    const v = k * every;
    if (Math.abs(v) <= half - every / 2) out.push(v);
  }
  return out;
}

function dressBoundary(art, { halfWidth: W, halfLength: L, height: H, mats, pilasterEvery = 20, ledColor = null,
  skipZ = [], skipX = [], skipR = 4, kickH = 1.6, ledFrom = 2.4, ledTo = 26 }) {
  const inX = W - 1;
  const inZ = L - 1;
  for (const sx of [-1, 1]) {
    art.box(mats.kick, 0.36, kickH, L * 2 - 2, sx * (inX - 0.18), kickH / 2, 0);
    art.box(mats.coping, 2.8, 0.9, L * 2 + 2.8, sx * W, H + 0.45, 0);
  }
  for (const sz of [-1, 1]) {
    art.box(mats.kick, W * 2 - 2, kickH, 0.36, 0, kickH / 2, sz * (inZ - 0.18));
    art.box(mats.coping, W * 2 + 2.8, 0.9, 2.8, 0, H + 0.45, sz * L);
  }
  const near = (v, list) => list.some((s) => Math.abs(v - s) < skipR);
  const ledMat = ledColor != null ? glow(ledColor, 1.4) : null;
  for (const z of symmetricSteps(L, pilasterEvery)) {
    if (near(z, skipZ)) continue;
    for (const sx of [-1, 1]) {
      art.box(mats.pilaster, 0.5, H - 1.4, 2.6, sx * (inX - 0.25), (H - 1.4) / 2, z);
      if (ledMat) art.box(ledMat, 0.12, ledTo - ledFrom, 0.42, sx * (inX - 0.56), (ledFrom + ledTo) / 2, z);
    }
  }
  for (const x of symmetricSteps(W, pilasterEvery)) {
    if (near(x, skipX)) continue;
    for (const sz of [-1, 1]) {
      art.box(mats.pilaster, 2.6, H - 1.4, 0.5, x, (H - 1.4) / 2, sz * (inZ - 0.25));
      if (ledMat) art.box(ledMat, 0.42, ledTo - ledFrom, 0.12, x, (ledFrom + ledTo) / 2, sz * (inZ - 0.56));
    }
  }
}

// 끝 담(스폰 뒤) 안쪽 면의 큰 팀 깃발 — 테두리 판 + 글자. 스폰에서 뒤를 돌아보면 보인다.
function endWallBanner(art, { team, halfLength: L, y = 17, w = 40, h = 11 }) {
  const color = team === "red" ? 0xc0392b : 0x2f6fd6;
  const sz = team === "red" ? -1 : 1;
  const z = sz * (L - 1);
  art.box(standard(tone(color, -0.45), { roughness: 0.6 }), w + 2, h + 2, 0.3, 0, y, z - sz * 0.15);
  art.box(glow(color, 0.55), w, h, 0.2, 0, y, z - sz * 0.32);
  const textMat = new THREE.MeshStandardMaterial({
    map: textTexture({ key: `banner-${team}`, text: "DUELS", sub: team === "red" ? "RED TEAM" : "BLUE TEAM" }),
    transparent: true, emissive: 0xffffff, emissiveIntensity: 0.6, color: 0xffffff, depthWrite: false,
  });
  art.add(textMat, wallPlane(w * 0.86, h * 0.86, 0, y, z - sz * 0.45, sz > 0 ? "-z" : "+z"));
}

// 원형 바닥 문양(경기장 가운데 로고 같은 것) — 고리 두 겹 + 가운데 글자.
function floorEmblem(art, { x = 0, z, radius = 14, color, opacity = 0.3, text = "DUELS", rot = 0, key }) {
  const mat = decal({ color, opacity });
  for (const [r0, r1] of [[radius - 0.9, radius], [radius - 2.6, radius - 2.1]]) {
    const ring = new THREE.RingGeometry(r0, r1, 72);
    ring.rotateX(-Math.PI / 2);
    ring.translate(x, 0.035, z);
    art.add(mat, ring);
  }
  if (text) {
    const textMat = decal({ map: textTexture({ key: `emblem-${key}`, text }), color, opacity: opacity * 1.3 });
    art.add(textMat, floorPlane(radius * 1.35, radius * 0.34, x, z, 0.04, rot));
  }
}

// 바닥 점선 — (x, z0)에서 (x, z1)까지 z 방향.
function dashedLineZ(art, mat, x, z0, z1, { width = 0.35, dash = 4, gap = 3, y = 0.035 } = {}) {
  const dir = Math.sign(z1 - z0);
  for (let z = z0; dir > 0 ? z < z1 : z > z1; z += dir * (dash + gap)) {
    const end = dir > 0 ? Math.min(z + dash, z1) : Math.max(z - dash, z1);
    art.add(mat, floorPlane(width, Math.abs(end - z), x, (z + end) / 2, y));
  }
}

// ── 로비 ───────────────────────────────────────────────────────────────────────────
// 로그인 직후 매치 시작 전에 걸어다니는 대기공간. 전투 맵이 아니라 "팀"이 없으므로
// spawns.red는 플레이어 시작 위치, spawns.blue는 장식으로 세워 둘 연습 봇 자리로만 쓴다
// (main.js가 로비에서는 봇 AI를 안 돌리므로 그냥 가만히 서 있는 사람 모델이 된다).
//
// 세 번째 꾸밈(사용자 요청 — "로비도 훨씬 세련되게"): 상자 방 + 기둥 4개 + 떠 있는 보석이던 것을
// **e스포츠 대기 홀**로 다시 지었다. 시작 위치에서 보면 정면에 가운데 홀로그램, 그 뒤 벽에 큰
// DUELS 간판이 한눈에 들어온다.
//   - 가운데: 낮은 원형 무대(금색 테·눈금) 위에 홀로그램 — 보석 결정 + 철사 껍질 + 서로 다른 축으로
//     도는 고리 셋 + 바닥에서 천장까지 빛기둥 + 위로 떠오르는 빛 알갱이. 바닥에 빛 웅덩이가 번진다.
//   - 네 귀퉁이: 기둥 대신 **무기 진열장** — 받침대 위 유리 상자 안에서 실제 무기 모델(1인칭과 같은
//     빌더, src/viewmodel.js)이 천천히 돈다. 받침대 두 면에 무기 이름.
//   - 벽: 정면 DUELS, 뒤 ENTER(로비 Enter 안내), 왼쪽 NORMAL(청록), 오른쪽 RANKED(금색) — 시작 메뉴의
//     두 매치 버튼과 같은 색이다. 벽 위아래로 가로 조명 띠.
//   - 천장: 원래 투명 충돌판뿐이던 자리에 어두운 천장판 + 무대 위 빛 고리 + 바큇살 조명.
// 무대·빛 웅덩이·바닥 선은 그림일 뿐 충돌이 없다(무대 높이 0.22 — 걸어 올라갈 필요 없이 지나간다).
// 무기 진열장은 받침대+유리 상자 전체를 하나의 충돌 상자로 막는다.
const LOBBY_SHOWCASES = [
  { weapon: "sniper", name: "SNIPER", color: 0x7ee0ff, sx: -1, sz: -1 },
  { weapon: "minigun", name: "MINIGUN", color: 0xb892ff, sx: 1, sz: -1 },
  { weapon: "rpg", name: "RPG", color: 0xffd166, sx: -1, sz: 1 },
  { weapon: "bow", name: "BOW", color: 0x7ee0a1, sx: 1, sz: 1 },
];

function buildLobby(group) {
  const colliders = [];
  const obstacles = [];
  const decorations = [];
  const art = new Batch();
  const glowArt = new Batch(); // 빛만 내는 것(그림자 없음)
  const halfWidth = 40;
  const halfLength = 40;
  const H = MAP.wallHeight;
  const additive = (opts) => new THREE.MeshBasicMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, ...opts,
  });

  // ── 바닥 — 어두운 광택 타일. 금속감을 조금 줘 조명이 바닥에 번져 보이게 한다.
  const floorMat = standard(0xffffff, {
    map: floorTileTexture({ key: "lobby2", base: 0x161c24, grout: 0x0a0d11, tiles: 2, variation: 0.04 }),
    roughness: 0.38, metalness: 0.35,
  });
  buildGround(group, obstacles, halfWidth, halfLength, floorMat, 8);

  // 바닥 빛 웅덩이 — 홀로그램 아래로 청록 빛이 번진다.
  const pool = new THREE.Mesh(floorPlane(40, 40, 0, 0, 0.02), additive({ map: radialGlowTexture(), color: 0x2aa8e0, opacity: 0.5 }));
  pool.renderOrder = 1;
  group.add(pool);

  // ── 가운데 무대 — 낮은 원판 + 금색 테 + 안쪽 청록 고리 + 시계 눈금.
  const dais = new THREE.Mesh(new THREE.CylinderGeometry(9, 9.35, 0.22, 72), standard(0x1b222b, { roughness: 0.3, metalness: 0.6 }));
  dais.position.y = 0.11;
  dais.receiveShadow = true;
  group.add(dais);
  const goldRim = new THREE.RingGeometry(8.55, 9.0, 96);
  goldRim.rotateX(-Math.PI / 2);
  goldRim.translate(0, 0.235, 0);
  glowArt.add(glow(0xffd166, 1.6), goldRim);
  const cyanRing = new THREE.RingGeometry(6.1, 6.28, 96);
  cyanRing.rotateX(-Math.PI / 2);
  cyanRing.translate(0, 0.236, 0);
  glowArt.add(glow(0x7ee0ff, 1.4), cyanRing);
  const tickMat = glow(0xffd166, 1.1);
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    const long = i % 4 === 0;
    const len = long ? 1.0 : 0.45;
    const r = 7.25;
    const tick = new THREE.BoxGeometry(0.09, 0.02, len);
    tick.translate(0, 0, -r);
    tick.rotateY(a);
    tick.translate(0, 0.235, 0);
    glowArt.add(tickMat, tick);
  }

  // 바닥 선 — 무대에서 네 벽으로 뻗는 빛줄기 + 바깥 원.
  const inlay = glow(0x5ec8f0, 0.9);
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const len = 27;
    const mid = 9.5 + len / 2;
    glowArt.add(inlay, floorPlane(dx ? len : 0.16, dz ? len : 0.16, dx * mid, dz * mid, 0.028));
  }
  const outerRing = new THREE.RingGeometry(25.8, 26.0, 128);
  outerRing.rotateX(-Math.PI / 2);
  outerRing.translate(0, 0.029, 0);
  glowArt.add(decal({ color: 0x7ee0ff, emissive: 0x7ee0ff, emissiveIntensity: 0.9, opacity: 0.55 }), outerRing);

  // ── 홀로그램 — 무대 위 y=11. 하나의 그룹이 animate로 모든 조각을 움직인다.
  // 높이 9 — 시작 위치(눈높이 6, 20칸 앞)에서 보면 결정 꼭대기가 뒤 벽 DUELS 글자 바로 아래에 걸린다.
  const HOLO_Y = 9;
  const holo = new THREE.Group();
  holo.position.set(0, HOLO_Y, 0);
  group.add(holo);
  const gem = new THREE.Mesh(
    new THREE.OctahedronGeometry(2.1, 0),
    new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 0.85, metalness: 0.35, roughness: 0.18, flatShading: true }),
  );
  gem.scale.set(1, 1.35, 1);
  holo.add(gem);
  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.9, 1), additive({ color: 0xe8fbff, opacity: 0.85 }));
  holo.add(core);
  const shell = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(3.2, 0)),
    new THREE.LineBasicMaterial({ color: 0x7ee0ff, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }),
  );
  holo.add(shell);
  const orbitDefs = [
    { r: 4.3, tube: 0.06, color: 0xffd166, tilt: [1.2, 0, 0.25], speed: 0.55 },
    { r: 5.0, tube: 0.045, color: 0x7ee0ff, tilt: [0.35, 0, -0.9], speed: -0.38 },
    { r: 5.7, tube: 0.035, color: 0xb892ff, tilt: [-0.6, 0, 0.5], speed: 0.24 },
  ];
  const orbits = orbitDefs.map((o) => {
    const pivot = new THREE.Group();
    pivot.rotation.set(...o.tilt);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(o.r, o.tube, 8, 160), additive({ color: o.color, opacity: 0.95 }));
    pivot.add(ring);
    // 고리마다 그 위를 도는 빛 구슬 하나.
    const bead = new THREE.Mesh(new THREE.SphereGeometry(o.tube * 3.4, 12, 8), additive({ color: 0xffffff, opacity: 0.95 }));
    bead.position.x = o.r;
    ring.add(bead);
    holo.add(pivot);
    return { ring, speed: o.speed };
  });

  // 빛기둥 — 무대에서 천장까지. 바닥 쪽이 밝다.
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(2.4, 3.6, H - 1, 48, 1, true),
    additive({ map: beamTexture(), color: 0x38bdf8, opacity: 0.2, side: THREE.DoubleSide }),
  );
  beam.position.set(0, (H - 1) / 2, 0);
  beam.renderOrder = 2;
  group.add(beam);

  // 떠오르는 빛 알갱이 — 무대 둘레 원통 안에서 천천히 오르다 위에서 다시 바닥으로.
  const DUST = 220;
  const dustPos = new Float32Array(DUST * 3);
  const dustCol = new Float32Array(DUST * 3);
  const dustSpeed = new Float32Array(DUST);
  const r = rng(77);
  const palette = [new THREE.Color(0x7ee0ff), new THREE.Color(0xffd166), new THREE.Color(0xb892ff)];
  for (let i = 0; i < DUST; i++) {
    const a = r() * Math.PI * 2;
    const rad = 1.5 + Math.sqrt(r()) * 10;
    dustPos.set([Math.cos(a) * rad, r() * (H - 2), Math.sin(a) * rad], i * 3);
    const c = palette[r() < 0.7 ? 0 : r() < 0.6 ? 1 : 2];
    dustCol.set([c.r, c.g, c.b], i * 3);
    dustSpeed[i] = 0.5 + r() * 1.3;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute("position", new THREE.BufferAttribute(dustPos, 3));
  dustGeo.setAttribute("color", new THREE.BufferAttribute(dustCol, 3));
  const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({
    size: 0.22, map: radialGlowTexture({ key: "dot", stops: [[0, 1], [0.4, 0.6], [1, 0]] }), vertexColors: true,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true,
  }));
  dust.frustumCulled = false;
  group.add(dust);

  const holoLight = new THREE.PointLight(0x38bdf8, 11, 48, 2);
  holoLight.position.set(0, HOLO_Y, 0);
  group.add(holoLight);

  let t = 0;
  holo.userData.animate = (dt) => {
    t += dt;
    holo.position.y = HOLO_Y + Math.sin(t * 0.9) * 0.3;
    gem.rotation.y += dt * 0.45;
    shell.rotation.y -= dt * 0.18;
    shell.rotation.x = Math.sin(t * 0.3) * 0.25;
    core.scale.setScalar(1 + Math.sin(t * 2.4) * 0.08);
    for (const o of orbits) o.ring.rotation.z += dt * o.speed;
    beam.material.opacity = 0.17 + Math.sin(t * 1.3) * 0.04;
    beam.rotation.y += dt * 0.25;
    pool.material.opacity = 0.45 + Math.sin(t * 1.3) * 0.06;
    holoLight.intensity = 10 + Math.sin(t * 1.3) * 1.5;
    const pos = dustGeo.attributes.position.array;
    for (let i = 0; i < DUST; i++) {
      let y = pos[i * 3 + 1] + dustSpeed[i] * dt;
      if (y > H - 2) y = 0.3;
      pos[i * 3 + 1] = y;
    }
    dustGeo.attributes.position.needsUpdate = true;
  };
  decorations.push(holo);

  // ── 벽 — 패널 담 + 밑동·덮개 + (간판 뒤를 비운) LED 기둥 + 가로 조명 띠 두 줄.
  const wallMat = standard(0xffffff, {
    map: wallPanelTexture({ key: "lobby2", base: 0x161b22, seam: 0x0a0d10, bolt: 0x262d36 }), roughness: 0.55, metalness: 0.2,
  });
  addPart(buildBoundaryWalls(group, wallMat, halfWidth, halfLength, 10), colliders, obstacles);
  colliders.push(...buildCeiling(halfWidth, halfLength).colliders);
  dressBoundary(art, {
    halfWidth, halfLength, height: H, pilasterEvery: 10, ledColor: 0x5ec8f0, ledFrom: 3.4, ledTo: 9.2,
    skipX: [-20, -10, 0, 10, 20], skipZ: [-10, 0, 10],
    mats: { kick: standard(0x0b0e12), coping: standard(0x232a33), pilaster: standard(0x1e252e, { roughness: 0.5, metalness: 0.3 }) },
  });
  const cove = glow(0x7ee0ff, 1.1);
  const coveHigh = glow(0xb892ff, 0.9);
  const inX = halfWidth - 1;
  const inZ = halfLength - 1;
  for (const s of [-1, 1]) {
    glowArt.box(cove, 0.1, 0.12, halfLength * 2 - 2, s * (inX - 0.08), 1.75, 0);
    glowArt.box(cove, halfWidth * 2 - 2, 0.12, 0.1, 0, 1.75, s * (inZ - 0.08));
    glowArt.box(coveHigh, 0.1, 0.16, halfLength * 2 - 2, s * (inX - 0.08), H - 3, 0);
    glowArt.box(coveHigh, halfWidth * 2 - 2, 0.16, 0.1, 0, H - 3, s * (inZ - 0.08));
  }

  // 간판 — 뒷판(어두운 판 + 색 테두리) + 빛나는 글자 판.
  const sign = ({ title, sub, color, glowColor, key, w, h, y, wall }) => {
    const dir = { "-z": [0, -1], "+z": [0, 1], "-x": [-1, 0], "+x": [1, 0] }[wall];
    const facing = { "-z": "+z", "+z": "-z", "-x": "+x", "+x": "-x" }[wall]; // 벽 안쪽을 본다
    const along = dir[0] === 0; // z 벽이면 x 방향으로 넓다
    const depth = (dir[0] ? inX : inZ) - 0.55;
    const px = dir[0] * depth;
    const pz = dir[1] * depth;
    const backW = along ? w + 2 : 0.24;
    const backD = along ? 0.24 : w + 2;
    art.box(standard(0x0c1016, { roughness: 0.5, metalness: 0.4 }), backW, h + 2, backD, px, y, pz);
    const frame = glow(color, 1.3);
    const off = 0.14;
    const fx = px - dir[0] * off;
    const fz = pz - dir[1] * off;
    for (const sy of [-1, 1]) {
      glowArt.box(frame, along ? w + 2 : 0.06, 0.1, along ? 0.06 : w + 2, fx, y + sy * (h / 2 + 1), fz);
    }
    for (const sw of [-1, 1]) {
      glowArt.box(frame, along ? 0.1 : 0.06, h + 2, along ? 0.06 : 0.1, fx + (along ? sw * (w / 2 + 1) : 0), y, fz + (along ? 0 : sw * (w / 2 + 1)));
    }
    const mat = new THREE.MeshBasicMaterial({
      map: signTexture({ key, title, sub, color: 0xffffff, glowColor: glowColor ?? color }),
      color, transparent: true, depthWrite: false, fog: false,
    });
    glowArt.add(mat, wallPlane(w, w / 4, px - dir[0] * 0.2, y, pz - dir[1] * 0.2, facing));
  };
  // DUELS는 벽 위쪽(24)에 크게 — 시작 위치에서 가운데 홀로그램 위로 글자가 온다.
  sign({ key: "lobby-duels", title: "DUELS", sub: "1v1  ·  2v2  ·  3v3", color: 0xffe7a8, glowColor: 0xffb347, w: 40, h: 10, y: 24, wall: "-z" });
  sign({ key: "lobby-enter", title: "ENTER", sub: "FIND A MATCH", color: 0xd8f6ff, glowColor: 0x38bdf8, w: 22, h: 6, y: 15, wall: "+z" });
  sign({ key: "lobby-normal", title: "NORMAL", sub: "NO RANK POINTS", color: 0x9ff3e4, glowColor: 0x2cc7b0, w: 20, h: 5.5, y: 15, wall: "-x" });
  sign({ key: "lobby-ranked", title: "RANKED", sub: "RANK POINTS ON THE LINE", color: 0xffe08a, glowColor: 0xe8a93a, w: 20, h: 5.5, y: 15, wall: "+x" });

  // ── 천장 — 어두운 판 + 무대 위 빛 고리 + 바큇살 조명(충돌은 원래의 투명 천장이 맡는다).
  const ceilingGeo = new THREE.PlaneGeometry(halfWidth * 2, halfLength * 2);
  ceilingGeo.rotateX(Math.PI / 2);
  ceilingGeo.translate(0, H - 0.02, 0);
  worldUV(ceilingGeo, 10);
  art.add(standard(0xffffff, { map: wallPanelTexture({ key: "lobby-ceil", base: 0x10141a, seam: 0x07090c, bolt: 0x1c222a }), roughness: 0.7 }), ceilingGeo);
  const halo = new THREE.TorusGeometry(12, 0.22, 8, 160);
  halo.rotateX(Math.PI / 2);
  halo.translate(0, H - 1.2, 0);
  glowArt.add(glow(0xffe7a8, 1.8), halo);
  const halo2 = new THREE.TorusGeometry(13.2, 0.08, 6, 160);
  halo2.rotateX(Math.PI / 2);
  halo2.translate(0, H - 1.1, 0);
  glowArt.add(glow(0x7ee0ff, 1.5), halo2);
  const spoke = glow(0x5ec8f0, 0.9);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const g = new THREE.BoxGeometry(0.35, 0.12, 20);
    g.translate(0, 0, -25);
    g.rotateY(a);
    g.translate(0, H - 0.2, 0);
    glowArt.add(spoke, g);
  }
  const ceilGlow = new THREE.Mesh(floorPlane(36, 36, 0, 0, H - 0.3), additive({ map: radialGlowTexture(), color: 0xffd9a0, opacity: 0.18, side: THREE.DoubleSide }));
  group.add(ceilGlow);

  // ── 무기 진열장 네 개(옛 기둥 자리) — 받침대 + 유리 상자 + 안에서 도는 무기 + 이름.
  const pedestalMat = standard(0x1d242d, { roughness: 0.35, metalness: 0.55 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xa8dcff, transparent: true, opacity: 0.09, roughness: 0.05, metalness: 0.7, depthWrite: false, side: THREE.DoubleSide,
  });
  const capMat = standard(0x2a323d, { roughness: 0.35, metalness: 0.6 });
  for (const sc of LOBBY_SHOWCASES) {
    const x = sc.sx * 15;
    const z = sc.sz * 15;
    const accent = glow(sc.color, 1.6);
    // 받침대(높이 1.6)와 유리 상자(높이 4.6)를 한 상자로 막는다.
    colliders.push(new THREE.Box3(new THREE.Vector3(x - 2, 0, z - 2), new THREE.Vector3(x + 2, 6.5, z + 2)));
    const base = new THREE.Mesh(blockGeometry(4, 1.6, 4, x, 0.8, z, 4), pedestalMat);
    base.castShadow = true;
    base.receiveShadow = true;
    group.add(base);
    obstacles.push(base);
    trimBlock(art, { edge: capMat, kick: standard(0x0b0e12), band: accent }, { x, y: 0.8, z, w: 4, h: 1.6, d: 4 }, { bandAt: 1.25, band: 0.1, cap: 0.0, edge: 0.3 });
    const glass = new THREE.Mesh(new THREE.BoxGeometry(3.6, 4.6, 3.6), glassMat);
    glass.position.set(x, 1.6 + 2.3, z);
    glass.renderOrder = 3;
    group.add(glass);
    for (const ex of [-1, 1]) {
      for (const ez of [-1, 1]) glowArt.box(accent, 0.07, 4.6, 0.07, x + ex * 1.8, 3.9, z + ez * 1.8);
    }
    art.box(capMat, 3.9, 0.3, 3.9, x, 6.35, z);
    glowArt.box(accent, 3.92, 0.06, 3.92, x, 6.2, z);
    const lamp = new THREE.Mesh(floorPlane(2.2, 2.2, x, z, 6.18), additive({ map: radialGlowTexture(), color: sc.color, opacity: 0.2, side: THREE.DoubleSide }));
    group.add(lamp);
    const spot = new THREE.Mesh(floorPlane(5, 5, x, z, 1.62), additive({ map: radialGlowTexture(), color: sc.color, opacity: 0.35 }));
    group.add(spot);

    const weapon = lobbyWeaponModel(sc.weapon);
    if (weapon) {
      weapon.position.set(x, 3.9, z);
      const phase = (sc.sx + 2) * 1.3 + (sc.sz + 2) * 0.7;
      let wt = phase;
      weapon.userData.animate = (dt) => {
        wt += dt;
        weapon.rotation.y += dt * 0.5;
        weapon.position.y = 3.9 + Math.sin(wt * 1.1) * 0.12;
      };
      group.add(weapon);
      decorations.push(weapon);
    }

    // 이름 — 받침대에서 무대를 보는 두 면에.
    const label = new THREE.MeshBasicMaterial({
      map: signTexture({ key: `lobby-w-${sc.weapon}`, title: sc.name, color: 0xffffff, glowColor: sc.color, w: 1024, h: 256 }),
      color: sc.color, transparent: true, depthWrite: false,
    });
    glowArt.add(label, wallPlane(3.0, 0.75, x, 0.68, z - sc.sz * 2.03, sc.sz > 0 ? "-z" : "+z"));
    glowArt.add(label, wallPlane(3.0, 0.75, x - sc.sx * 2.03, 0.68, z, sc.sx > 0 ? "-x" : "+x"));

    // 무대 쪽 앞에서 비춘다 — 무기는 1인칭과 같은 어두운 금속이라 위에서만 비추면 진열장 안이 검게 보인다.
    const light = new THREE.PointLight(0xfff4e6, 14, 13, 2);
    light.position.set(x - sc.sx * 2.8, 5.2, z - sc.sz * 2.8);
    group.add(light);
    const tint = new THREE.PointLight(sc.color, 3, 9, 2);
    tint.position.set(x, 6.0, z);
    group.add(tint);
  }

  art.flush(group);
  glowArt.flush(group, { castShadow: false, receiveShadow: false });

  // 로비는 팀전이 없는 혼자 걸어다니는 공간이라 자리 하나짜리 배열([ {...} ])로만 둔다 —
  // getSpawnPoint가 항상 배열을 기대하므로 다른 맵들과 모양을 맞춘다.
  const spawns = {
    red: [{ x: 0, z: 20 }],
    blue: [{ x: 0, z: -20 }],
  };
  const bounds = { halfWidth, halfLength, wallGapHalfWidth: halfWidth };
  const env = {
    background: 0x06090e, fog: [0x06090e, 90, 260], ambient: 0.32,
    hemi: [0x7f9fe0, 0x0b0e14, 0.32], sun: { color: 0xdfe8ff, intensity: 0.45, dir: [0.45, 0.85, 0.3] }, shadowRadius: 60,
  };

  return { colliders, obstacles, spawns, bounds, decorations, env };
}

// 진열장 안에서 도는 무기 — 1인칭 뷰모델과 같은 빌더로 만들어(src/viewmodel.js), 손·재장전 소품을
// 떼고 가장 긴 변이 3.35(유리 상자 안쪽 3.6)가 되게 키운다. 무기 하나가 실패해도 로비 전체가 안 뜨면 안 되므로 그때는 null.
function lobbyWeaponModel(weaponId) {
  try {
    const build = WEAPON_MODEL_BUILDERS[weaponId];
    if (!build) return null;
    const model = build().group;
    const strip = [];
    model.traverse((o) => { if (o.userData.isHand || o.userData.reloadProp) strip.push(o); });
    for (const o of strip) o.removeFromParent();
    model.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = false;
        o.receiveShadow = false;
      }
    });
    const box = new THREE.Box3().setFromObject(model);
    if (box.isEmpty()) return null;
    const size = box.getSize(new THREE.Vector3());
    model.position.sub(box.getCenter(new THREE.Vector3()));
    const pivot = new THREE.Group();
    pivot.add(model);
    pivot.scale.setScalar(3.35 / Math.max(size.x, size.y, size.z, 0.01));
    return pivot;
  } catch {
    return null;
  }
}

// ── 기본 맵 ─────────────────────────────────────────────────────────────────────────
// 기본 맵(사용자 요청 — "전체적으로 흰색으로 바꿔주고"): 바닥·담·엄폐물을 전부 밝은
// 흰색·연회색 계열로 바꿨다. 빨강/파랑 스폰존은 팀 구분이라는 실질적인 역할이 있어
// 그대로 둔다 — 그것까지 흰색으로 바꾸면 어느 팀 스폰인지 구별이 안 된다.
// 꾸밈: 맑은 낮의 하얀 경기장 — 타일 바닥, 패널 담에 LED 기둥과 팀 색 띠(빨강 쪽 절반은 빨강,
// 파랑 쪽은 파랑), 엄폐물엔 모서리 보호대·덮개·팀 색 띠, 중앙 통로 위 "MID" 문틀, 계단 끝
// 미끄럼 방지 줄, 바닥 도색, 담 밖의 관중석·지붕·전광판·조명탑과 파란 하늘.
function buildBasicMap(group) {
  const colliders = []; // 이동 충돌용 Box3
  const obstacles = []; // 사격 차폐용 메시 (레이캐스트 대상)
  const art = new Batch();
  const outside = new Batch(); // 담 밖 풍경 — 그림자를 받지만 드리우지는 않는다(경기장을 덮지 않게)
  const W = MAP.halfWidth;
  const L = MAP.halfLength;
  const H = MAP.wallHeight;
  const gap = MAP.wallGapHalfWidth;
  const sd = MAP.spawnZoneDepth;

  const floorMat = standard(0xffffff, {
    map: floorTileTexture({ key: "basic", base: 0xecebe6, grout: 0xc6c5be, tiles: 2, variation: 0.03, stains: 0x6b6252, stainAlpha: 0.035 }),
    roughness: 0.72,
  });
  buildGround(group, obstacles, W, L, floorMat, 12);

  const wallMat = standard(0xffffff, { map: wallPanelTexture({ key: "basic", base: 0xf1f1ed, seam: 0xb7b8b3, bolt: 0xa4a6a2 }), roughness: 0.7 });
  const sideWallWidth = W - gap;
  for (const side of [-1, 1]) {
    const centerX = side * (gap + sideWallWidth / 2);
    solid(group, blockGeometry(sideWallWidth, H, MAP.wallThickness, centerX, H / 2, 0, 10), wallMat, colliders, obstacles);
  }

  addPart(buildBoundaryWalls(group, wallMat, W, L, 10), colliders, obstacles);
  colliders.push(...buildCeiling(W, L).colliders);
  const cover = buildCover(group, COVER, {
    high: standard(0xffffff, { map: concreteTexture({ key: "basic-hi", base: 0xdedfd9 }) }),
    low: standard(0xffffff, { map: concreteTexture({ key: "basic-lo", base: 0xd0d1cb }) }),
  }, 8);
  addPart(cover, colliders, obstacles);
  const ramps = buildRamps(group, standard(0xffffff, { map: concreteTexture({ key: "basic-ramp", base: 0xe0e0dc }) }), 8);
  addPart(ramps, colliders, obstacles);

  // 엄폐물 — 모서리 보호대·덮개·밑동 + 팀 색 띠(어느 쪽 진영인지 한눈에).
  const steel = standard(0xb4b8be, { metalness: 0.45, roughness: 0.42 });
  const trims = { edge: steel, cap: standard(0xf8f8f6, { roughness: 0.6 }), kick: standard(0x4d535b) };
  const redBand = glow(0xd8443a, 0.35, { roughness: 0.5 });
  const blueBand = glow(0x3a78d8, 0.35, { roughness: 0.5 });
  for (const b of cover.boxes) {
    trimBlock(art, { ...trims, band: b.z < 0 ? redBand : blueBand }, b, { bandAt: Math.min(b.h - 1.4, 3.4) });
  }
  // 계단 — 칸마다 앞 모서리에 노랑·검정 미끄럼 방지 줄, 발판 옆면에 밑동 띠.
  const nosing = standard(0xffffff, { map: hazardTexture({ key: "basic-nosing" }), roughness: 0.6 });
  for (const s of ramps.steps) {
    const g = blockGeometry(0.6, 0.06, s.d - 0.4, s.edgeX, s.top + 0.01, s.z, 2);
    art.add(nosing, g);
  }
  for (const b of ramps.landings) trimBlock(art, { edge: steel, kick: trims.kick }, b, {});

  // 담 — 밑동 띠·윗단 덮개·LED 기둥, 진영 색 띠(긴 담의 빨강 절반 / 파랑 절반).
  const wallTrim = { kick: standard(0x4d535b), coping: standard(0xd9dad6, { roughness: 0.6 }), pilaster: standard(0xffffff, { map: wallPanelTexture({ key: "basic-pil", base: 0xe4e5e1, seam: 0xb0b1ac }) }) };
  dressBoundary(art, { halfWidth: W, halfLength: L, height: H, mats: wallTrim, ledColor: 0xdff4ff, skipZ: [0], skipX: [0, -20, 20] });
  for (const sx of [-1, 1]) {
    art.box(redBand, 0.22, 0.7, L - 3, sx * (W - 1.11), 11, -(L + 1) / 2);
    art.box(blueBand, 0.22, 0.7, L - 3, sx * (W - 1.11), 11, (L + 1) / 2);
  }
  endWallBanner(art, { team: "red", halfLength: L });
  endWallBanner(art, { team: "blue", halfLength: L });

  // 가운데 벽 — 양면에 밑동·띠, 통로 가장자리엔 경고 줄무늬 모서리 보호대, 통로 위엔 "MID" 문틀.
  const hazard = standard(0xffffff, { map: hazardTexture({ key: "basic-guard" }), roughness: 0.55 });
  const wt = MAP.wallThickness;
  for (const side of [-1, 1]) {
    const cx = side * (gap + sideWallWidth / 2);
    art.box(wallTrim.kick, sideWallWidth - 0.2, 1.6, wt + 0.36, cx, 0.8, 0);
    art.box(steel, sideWallWidth - 0.2, 0.5, wt + 0.24, cx, 11, 0);
    art.box(wallTrim.coping, sideWallWidth, 0.9, wt + 1.2, cx, H + 0.45, 0);
    art.add(hazard, blockGeometry(0.9, H - 0.2, wt + 0.24, side * (gap + 0.33), H / 2, 0, 3));
    for (let k = 1; k * 12 < sideWallWidth - 4; k++) {
      for (const sz of [-1, 1]) art.box(wallTrim.pilaster, 2.2, H - 1.4, 0.4, side * (gap + k * 12), (H - 1.4) / 2, sz * (wt / 2 + 0.2));
    }
  }
  art.box(wallMat, gap * 2 + 1.4, 3.6, wt + 0.8, 0, 28, 0, 10);
  art.box(glow(0xdff4ff, 1.5), gap * 2, 0.2, 0.6, 0, 26.1, 0);
  const midMat = new THREE.MeshStandardMaterial({
    map: textTexture({ key: "mid", text: "MID" }), transparent: true, depthWrite: false,
    color: 0x30343a, emissive: 0x000000,
  });
  for (const sz of [-1, 1]) art.add(midMat, wallPlane(9, 2.6, 0, 28, sz * (wt / 2 + 0.42), sz > 0 ? "+z" : "-z"));

  // 바닥 도색 — 통로 바닥의 경고 띠, 통로 가장자리를 잇는 점선, 진영마다 가운데 문양, 담 쪽 차선.
  const gapStripe = floorPlane(gap * 2, wt + 2.4, 0, 0, 0.03);
  worldUV(gapStripe, 4);
  art.add(decal({ map: hazardTexture({ key: "basic-floor" }), opacity: 0.75 }), gapStripe);
  const lineMat = decal({ color: 0x8e949b, opacity: 0.55 });
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) dashedLineZ(art, lineMat, sx * gap, sz * (wt / 2 + 1.6), sz * (L - sd - 1));
    art.add(lineMat, floorPlane(0.3, L * 2 - sd * 2, sx * (W - 7), 0, 0.034));
  }
  floorEmblem(art, { z: -L / 2, color: 0xc0392b, opacity: 0.18, key: "basic-red", rot: Math.PI });
  floorEmblem(art, { z: L / 2, color: 0x2f6fd6, opacity: 0.18, key: "basic-blue" });

  const spawns = {
    red: teamSpawns(-L + sd / 2, 10),
    blue: teamSpawns(L - sd / 2, 10),
  };
  buildSpawnZone(group, art, { team: "red", halfWidth: W, depth: sd, zCenter: -L + sd / 2, forward: 1, points: spawns.red });
  buildSpawnZone(group, art, { team: "blue", halfWidth: W, depth: sd, zCenter: L - sd / 2, forward: -1, points: spawns.blue });

  // 담 밖 — 양옆 관중석(계단식, 담 위로 머리를 내민다) + 지붕 + 조명 띠, 양끝 전광판, 네 모서리 조명탑.
  const standMat = standard(0xffffff, { map: concreteTexture({ key: "basic-stand", base: 0x9a9da3 }) });
  const seatMat = new THREE.MeshStandardMaterial({
    map: seatTexture({ key: "basic", seats: [0xd94a3d, 0x3a78d8, 0xe8e8e8, 0xd94a3d, 0x3a78d8], base: 0x8a8d93 }), roughness: 0.7,
  });
  const standLen = L * 1.6;
  for (const sx of [-1, 1]) {
    for (let k = 0; k < 10; k++) {
      const top = 22 + k * 4;
      const x = sx * (W + 3 + k * 4);
      outside.box(standMat, 4, top - 16, standLen, x, 16 + (top - 16) / 2, 0, 8);
      outside.add(seatMat, repeatUV(wallPlane(standLen, 3.6, x - sx * 2.02, top - 1.9, 0, sx > 0 ? "-x" : "+x"), standLen / 9));
    }
    const roofX = sx * (W + 24);
    outside.box(standard(0xe9eaec, { roughness: 0.5 }), 46, 1.8, standLen + 8, roofX, 76, 0);
    outside.box(glow(0xfff6e0, 2.2), 0.8, 0.6, standLen + 6, sx * (W + 1.6), 75, 0);
    for (let z = -standLen / 2; z <= standLen / 2 + 0.1; z += standLen / 6) {
      outside.cylinder(standard(0xc9ccd1, { metalness: 0.5, roughness: 0.4 }), 0.9, 0.9, 60, sx * (W + 45), 46, z, 10);
    }
  }
  for (const sz of [-1, 1]) {
    const z = sz * (L + 8);
    outside.box(standard(0x2a2e34, { metalness: 0.3, roughness: 0.5 }), 66, 30, 2.4, 0, 49, z);
    outside.add(new THREE.MeshStandardMaterial({
      map: textTexture({ key: "basic-screen", text: "DUELS", sub: "RANKED ARENA", bg: 0x101824, color: 0xffd166, glow: 0xffb300 }),
      emissive: 0xffffff, emissiveMap: textTexture({ key: "basic-screen", text: "DUELS", sub: "RANKED ARENA", bg: 0x101824, color: 0xffd166, glow: 0xffb300 }),
      emissiveIntensity: 0.9,
    }), wallPlane(62, 26, 0, 49, z - sz * 1.25, sz > 0 ? "-z" : "+z"));
    for (const sx of [-1, 1]) outside.box(standard(0x3a3f46), 2, 36, 2, sx * 26, 18, z + sz * 2);
  }
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const x = sx * (W + 16);
      const z = sz * (L + 16);
      outside.box(standard(0x9aa0a8, { metalness: 0.5, roughness: 0.45 }), 2.4, 92, 2.4, x, 46, z);
      const angle = Math.atan2(-x, -z);
      outside.add(standard(0x30353c, { metalness: 0.4 }), turnedBox(14, 8, 1.6, x, 94, z, angle));
      const lamp = glow(0xffffff, 2.4);
      for (const ox of [-4.5, 0, 4.5]) {
        for (const oy of [-2, 2]) {
          const g = new THREE.BoxGeometry(3.6, 3, 0.4);
          g.translate(ox, oy, 0.9);
          g.rotateY(angle);
          g.translate(x, 94, z);
          outside.add(lamp, g);
        }
      }
    }
  }

  skyDome(group, { top: 0x4f87c4, horizon: 0xe6edf3, bottom: 0xd5dade, sunDir: [0.45, 0.75, 0.35], sunColor: 0xfff1d6, sunSize: 0.003 });
  art.flush(group);
  outside.flush(group, { castShadow: false });

  const bounds = { halfWidth: W, halfLength: L, wallGapHalfWidth: gap };
  const env = {
    background: 0xe6edf3, fog: [0xe2e8ee, 280, 980], ambient: 0.3,
    hemi: [0xe6f0ff, 0xb3a996, 0.55], sun: { color: 0xfff2dc, intensity: 1.0, dir: [0.45, 0.75, 0.35] },
    shadowRadius: 165,
  };

  return { colliders, obstacles, spawns, bounds, env };
}

// 올라갈 수 있는 경사(계단형, 사용자 요청 — "올라갈 수 있는 경사를 추가해줘", 위치는
// "경사가 중앙에 있어야지" 피드백으로 중앙 통로(담 틈) 바로 옆으로 옮겼다. 수치는
// config.js의 RAMP). 이 충돌 모델(collision.js의 groundHeightAt)은 평평한 박스 더미만
// 지원해서 매끈한 경사면 자체를 표현할 순 없지만, 한 칸 높이를 CHARACTER.stepHeight(1.5)
// 아래로 잡으면 걸리지 않고 그냥 이어서 걸어 올라가진다 — COVER의 "올라설 수 있는
// 상자"(점프로 올라감)와 달리 뛸 필요가 없다는 게 차이점이다. 담이 시작되는 지점(담 틈
// 바로 옆) 네 귀퉁이에 대칭으로 둬서 어느 쪽도 유리하지 않으면서, 올라서면 중앙 통로를
// 내려다보는 높은 자리가 된다. landing이 담 틈(x±12) 안쪽으로는 들어가지 않아 통로
// 자체를 막지는 않는다.
// 꾸밈용으로 계단 칸(steps: 앞 모서리 x·윗면 높이)과 발판(landings) 자리도 함께 돌려준다.
function buildRamps(group, rampMat, uvScale) {
  const colliders = [];
  const meshes = [];
  const steps = [];
  const landings = [];
  const { baseX, anchorZ, steps: stepCount, stepRise, stepRun, width, landingDepth } = RAMP;

  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      for (let i = 0; i < stepCount; i++) {
        const topY = stepRise * (i + 1);
        const centerX = baseX - stepRun * (i + 0.5);
        const mesh = new THREE.Mesh(blockGeometry(stepRun, topY, width, sx * centerX, topY / 2, sz * anchorZ, uvScale), rampMat);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        group.add(mesh);
        colliders.push(new THREE.Box3().setFromObject(mesh));
        meshes.push(mesh);
        // 칸의 바깥쪽(낮은 쪽) 모서리 — 올라오는 사람이 처음 밟는 자리.
        steps.push({ edgeX: sx * (centerX + stepRun / 2 - 0.3), top: topY, z: sz * anchorZ, d: width });
      }

      // 경사를 다 오르면 설 수 있는 평평한 발판 — 마지막 계단과 같은 높이로, 중앙 쪽으로
      // 더 이어진다.
      const topY = stepRise * stepCount;
      const landingCenterX = baseX - stepRun * stepCount - landingDepth / 2;
      const mesh = new THREE.Mesh(blockGeometry(landingDepth, topY, width, sx * landingCenterX, topY / 2, sz * anchorZ, uvScale), rampMat);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      group.add(mesh);
      colliders.push(new THREE.Box3().setFromObject(mesh));
      meshes.push(mesh);
      landings.push({ x: sx * landingCenterX, y: topY / 2, z: sz * anchorZ, w: landingDepth, h: topY, d: width });
    }
  }

  return { colliders, meshes, steps, landings };
}

// ── 저격 맵 ─────────────────────────────────────────────────────────────────────────
// 저격 맵: 중앙을 막는 벽이 없어 스폰부터 반대편까지 시야가 뚫려 있다.
// wallGapHalfWidth를 맵 폭 전체로 잡아 두면 봇의 "통로로 모이는" 로직이 자연히
// 꺼진다 — 벽이 없으니 어디로든 곧장 다가가면 된다.
// 꾸밈: 해 질 녘 사막 사격장 — 풍화된 콘크리트 판 바닥과 기름 얼룩, 방폭벽 같은 담과 담 위
// 조명등, 모래주머니 엄폐물, 노란 차선·구역 번호(A1~A5 / B1~B5), 담 밖의 붉은 메사(탁자 모양
// 바위산)·감시탑·깜빡이는 무선 철탑, 해가 옆(+x)에서 낮게 비쳐 그림자가 길게 눕는다 — 해를
// 옆에 둔 건 어느 팀도 해를 정면으로 보지 않게 하려는 것이다.
function buildSniperMap(group) {
  const colliders = [];
  const obstacles = [];
  const decorations = [];
  const art = new Batch();
  const outside = new Batch();
  const { halfWidth: W, halfLength: L, spawnZoneDepth: sd, cover } = SNIPER_MAP;
  const H = MAP.wallHeight;

  const floorMat = standard(0xffffff, {
    map: floorTileTexture({ key: "sniper", base: 0x8e897e, grout: 0x5c5851, tiles: 1, variation: 0.07, stains: 0x2c241c, stainAlpha: 0.16 }),
    roughness: 0.9,
  });
  buildGround(group, obstacles, W, L, floorMat, 10);

  const wallMat = standard(0xffffff, {
    map: wallPanelTexture({ key: "sniper", base: 0x80848a, seam: 0x484b4f, inset: false, streaks: 0.14 }), roughness: 0.92,
  });
  addPart(buildBoundaryWalls(group, wallMat, W, L, [6, 30]), colliders, obstacles);
  colliders.push(...buildCeiling(W, L).colliders);
  const sandbag = standard(0xffffff, { map: sandbagTexture({ key: "sniper", base: 0xb59c74 }), roughness: 0.95 });
  const coverPart = buildCover(group, cover, { high: sandbag, low: sandbag }, 6);
  addPart(coverPart, colliders, obstacles);
  const wood = standard(0x5a4632, { roughness: 0.85 });
  for (const b of coverPart.boxes) trimBlock(art, { edge: wood, kick: standard(0x3b3027) }, b, { edge: 0.6, kick: 0.5 });

  // 구역 번호 판(아래)이 붙는 자리는 기둥을 건너뛴다.
  const sectorStep = (L - sd) / 5;
  const sectorZs = [0, 1, 2, 3, 4].map((i) => L - sd - sectorStep * (i + 0.5));
  dressBoundary(art, {
    halfWidth: W, halfLength: L, height: H, pilasterEvery: 30, skipX: [0], skipZ: [...sectorZs, ...sectorZs.map((z) => -z)], skipR: 8.5,
    mats: { kick: standard(0x3b3e42), coping: standard(0x7d8186), pilaster: standard(0xffffff, { map: concreteTexture({ key: "sniper-pil", base: 0x5c6065 }) }) },
  });

  // 담 위 조명등 — 긴 담을 따라 40 간격. 기둥은 담 위에, 등은 경기장 쪽으로 내민다(사람이 닿지
  // 않는 높이라 튀어나와도 된다).
  const pole = standard(0x2e3135, { metalness: 0.6, roughness: 0.4 });
  const lampMat = glow(0xffd49a, 2.2);
  for (let z = -L + 30; z <= L - 30 + 0.1; z += 40) {
    for (const sx of [-1, 1]) {
      art.cylinder(pole, 0.35, 0.45, 9, sx * W, H + 4.5, z, 8);
      art.box(pole, 3.2, 0.5, 1.6, sx * (W - 1.4), H + 9, z);
      art.box(lampMat, 2.4, 0.25, 1.1, sx * (W - 1.9), H + 8.7, z);
    }
  }

  // 구역 번호 — 긴 담에 크게(A = 빨강 쪽, B = 파랑 쪽, 숫자는 스폰에서 멀어질수록 커진다).
  const signMat = (key, text) => new THREE.MeshStandardMaterial({
    map: textTexture({ key, text, color: 0xf1ede4 }), transparent: true, depthWrite: false, color: 0xffffff, roughness: 0.9,
  });
  sectorZs.forEach((zFromSpawn, i) => {
    for (const [team, sz] of [["A", -1], ["B", 1]]) {
      const mat = signMat(`sector-${team}${i + 1}`, `${team}${i + 1}`);
      const floorMat = decal({ map: textTexture({ key: `sector-${team}${i + 1}`, text: `${team}${i + 1}` }), color: 0xe8c54a, opacity: 0.45 });
      for (const sx of [-1, 1]) {
        art.add(mat, wallPlane(12, 6, sx * (W - 1.02), 16, sz * zFromSpawn, sx > 0 ? "-x" : "+x"));
        // 바닥 글자는 자기 스폰에서 앞으로 걸어가며 바로 읽히게 돌린다.
        art.add(floorMat, floorPlane(10, 2.6, sx * W * 0.72, sz * zFromSpawn, 0.04, sz > 0 ? 0 : Math.PI));
      }
    }
  });

  // 바닥 차선 — 가운데 점선, 양쪽 차선, 가운데 가로선 + "MID".
  const yellow = decal({ color: 0xe3b93f, opacity: 0.6 });
  dashedLineZ(art, yellow, 0, -L + sd + 2, L - sd - 2, { width: 0.5, dash: 6, gap: 5 });
  for (const sx of [-1, 1]) art.add(yellow, floorPlane(0.4, L * 2 - sd * 2, sx * W * 0.5, 0, 0.034));
  art.add(yellow, floorPlane(W * 2 - 4, 0.6, 0, 0, 0.036));
  const midDecal = decal({ map: textTexture({ key: "mid-floor", text: "MID" }), color: 0xe3b93f, opacity: 0.5 });
  art.add(midDecal, floorPlane(12, 3.2, -W * 0.3, -3, 0.04, Math.PI));
  art.add(midDecal, floorPlane(12, 3.2, W * 0.3, 3, 0.04));

  const spawns = {
    red: teamSpawns(-L + sd / 2, 10),
    blue: teamSpawns(L - sd / 2, 10),
  };
  buildSpawnZone(group, art, { team: "red", halfWidth: W, depth: sd, zCenter: -L + sd / 2, forward: 1, points: spawns.red });
  buildSpawnZone(group, art, { team: "blue", halfWidth: W, depth: sd, zCenter: L - sd / 2, forward: -1, points: spawns.blue });
  endWallBanner(art, { team: "red", halfLength: L });
  endWallBanner(art, { team: "blue", halfLength: L });

  // 담 밖 — 지평선을 두르는 메사(평평한 꼭대기의 바위산). 안개가 먼 것부터 노을빛으로 삼킨다.
  const r = rng(220);
  const mesaMats = [0x8a4f37, 0x7a4532, 0x9b5c3e].map((c) => standard(c, { roughness: 1, flatShading: true }));
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2 + r() * 0.15;
    const dist = 430 + r() * 200;
    const rad = 30 + r() * 55;
    const hgt = 40 + r() * 70;
    const geo = new THREE.CylinderGeometry(rad * (0.55 + r() * 0.2), rad, hgt, 7, 1);
    geo.translate(Math.cos(a) * dist, hgt / 2 - 2, Math.sin(a) * dist);
    outside.add(mesaMats[i % mesaMats.length], geo);
  }
  // 감시탑 — 네 모서리 담 밖. 다리 넷 + 불 켜진 초소 + 지붕.
  const towerMat = standard(0x3d3a36, { roughness: 0.8 });
  const cabinMat = standard(0x55504a, { roughness: 0.8 });
  const windowGlow = glow(0xffc47a, 1.6);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const x = sx * (W + 18);
      const z = sz * (L + 18);
      for (const ox of [-3, 3]) for (const oz of [-3, 3]) outside.box(towerMat, 0.8, 46, 0.8, x + ox, 23, z + oz);
      outside.box(cabinMat, 9, 6, 9, x, 49, z);
      outside.box(windowGlow, 9.2, 1.8, 9.2, x, 49.6, z);
      outside.box(towerMat, 11, 0.8, 11, x, 52.4, z);
    }
  }
  // 무선 철탑 — 꼭대기 빨간 등이 천천히 깜빡인다(decorations의 animate).
  outside.cylinder(standard(0x6b6f74, { metalness: 0.5 }), 0.6, 1.6, 110, W + 90, 55, -40, 6);
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(1.4, 12, 8), glow(0xff3030, 3));
  beacon.position.set(W + 90, 111, -40);
  let blink = 0;
  beacon.userData.animate = (dt) => {
    blink += dt;
    beacon.material.emissiveIntensity = blink % 1.6 < 0.5 ? 3.2 : 0.25;
  };
  group.add(beacon);
  decorations.push(beacon);

  // 몇 개의 따뜻한 점광원 — 담 위 등 아래가 실제로 밝아진다(전부 달면 무거워서 가운데 넷만).
  for (const sx of [-1, 1]) {
    for (const z of [-70, 70]) {
      const light = new THREE.PointLight(0xffc98a, 30, 70, 1.6);
      light.position.set(sx * (W - 6), H + 4, z);
      group.add(light);
    }
  }

  skyDome(group, { top: 0x1b2a4d, horizon: 0xf2a36c, bottom: 0x3b2c28, sunDir: [0.9, 0.16, 0.35], sunColor: 0xffb06a, sunSize: 0.006 });
  art.flush(group);
  outside.flush(group, { castShadow: false });

  const bounds = { halfWidth: W, halfLength: L, wallGapHalfWidth: W };
  const env = {
    // 저격 맵은 멀리 있는 상대가 보여야 하는 맵이라 노을이라도 어둡게 누르지 않는다(찍어 보니 처음
    // 값으로는 담과 바닥이 가라앉아 멀리 선 사람이 묻혔다).
    background: 0xe8a27a, fog: [0xd9946f, 320, 1150], ambient: 0.4,
    hemi: [0xaec2ea, 0x7a5642, 0.8], sun: { color: 0xffbb86, intensity: 1.4, dir: [0.85, 0.42, 0.32] },
    shadowRadius: 232,
  };

  return { colliders, obstacles, spawns, bounds, env, decorations };
}

// ── 네온 맵 ─────────────────────────────────────────────────────────────────────────
// 네온 맵(사용자 요청 — "맵도 추가해줘, 엄청 기깔나게") — 규칙은 저격 맵과 똑같은 "중앙을
// 막는 벽이 없는 탁 트인 구조"를 그대로 쓴다(config.js의 NEON_MAP 주석 참고). 대신 로비
// 꾸미기(buildLobby) 때 쓴 기법을 그대로 가져와 훨씬 크게 벌였다: 담을 따라 늘어선 네온
// 기둥 거리, 스폰부터 반대편 스폰까지 깔린 발광 중앙선, 담 위쪽 테두리를 도는 발광 트림,
// 양쪽 스폰 모두에서 보이는 떠다니는 골드색 보석 등대까지 전부 UI와 같은 브랜드 색
// (시안·퍼플·골드·그린)으로 통일했다.
// 꾸밈(사용자 요청 — "맵이 엄청 디테일 하고 세련되게"): 바닥을 빛나는 격자로, 담을 이음매가
// 빛나는 패널로, 엄폐물에 네온 모서리를, 중앙선 위엔 흐르는 화살표, 담엔 홀로그램 전광판, 담 밖엔
// 창문이 켜진 고층 건물 숲과 옥상 네온 간판, 별이 뜬 보랏빛 밤하늘.
function buildNeonMap(group) {
  const colliders = [];
  const obstacles = [];
  const decorations = [];
  const art = new Batch();
  const outside = new Batch();
  const { halfWidth, halfLength, spawnZoneDepth, cover } = NEON_MAP;
  const W = halfWidth;
  const L = halfLength;
  const H = MAP.wallHeight;

  const gridTex = neonGridTexture({ key: "neon", base: 0x0f0b18, line: 0x8a4dff, cells: 2 });
  const floorMat = standard(0xffffff, { map: gridTex, emissiveMap: gridTex, emissive: 0xffffff, emissiveIntensity: 0.75, roughness: 0.32, metalness: 0.35 });
  buildGround(group, obstacles, W, L, floorMat, 8);

  const spawns = {
    red: teamSpawns(-L + spawnZoneDepth / 2, 10),
    blue: teamSpawns(L - spawnZoneDepth / 2, 10),
  };
  buildSpawnZone(group, art, { team: "red", halfWidth: W, depth: spawnZoneDepth, zCenter: -L + spawnZoneDepth / 2, forward: 1, points: spawns.red });
  buildSpawnZone(group, art, { team: "blue", halfWidth: W, depth: spawnZoneDepth, zCenter: L - spawnZoneDepth / 2, forward: -1, points: spawns.blue });

  // 스폰부터 반대편 스폰까지 바닥에 깔린 발광 중앙선 — 그냥 뚫린 공간이 아니라 "레인"을
  // 달리는 느낌을 준다. 다른 바닥 데칼(스폰존 등)과 같은 평면 장식이라 충돌에는 관여하지
  // 않는다.
  const laneLen = L * 2 - spawnZoneDepth * 2;
  const centerLineGeo = new THREE.PlaneGeometry(4, laneLen);
  const centerLineMat = new THREE.MeshStandardMaterial({
    color: 0xb892ff, emissive: 0xb892ff, emissiveIntensity: 1.2,
    transparent: true, opacity: 0.55, side: THREE.DoubleSide,
  });
  const centerLine = new THREE.Mesh(centerLineGeo, centerLineMat);
  centerLine.rotation.x = -Math.PI / 2;
  centerLine.position.y = 0.03;
  group.add(centerLine);
  // 중앙선 위를 흐르는 화살표 — 양쪽 스폰에서 가운데로 흘러든다(텍스처를 매 프레임 민다).
  for (const sz of [-1, 1]) {
    const chevTex = chevronTexture({ key: "neon" }).clone();
    chevTex.repeat.set(1, (laneLen / 2) / 6);
    chevTex.needsUpdate = true;
    const chevMat = decal({ map: chevTex, color: 0xe0c8ff, emissive: 0xb892ff, emissiveIntensity: 0.9, emissiveMap: chevTex, opacity: 0.7 });
    // 꺾쇠의 끝이 맵 가운데를 향하게 — 빨강 쪽(z < 0)은 판을 반 바퀴 돌린다.
    const chev = new THREE.Mesh(floorPlane(3, laneLen / 2 - 2, 0, sz * (laneLen / 4), 0.045, sz < 0 ? Math.PI : 0), chevMat);
    chev.userData.animate = (dt) => { chevTex.offset.y -= dt * 0.6; };
    group.add(chev);
    decorations.push(chev);
  }

  const wallMat = standard(0xffffff, {
    map: wallPanelTexture({ key: "neon", base: 0x17121f, seam: 0x0a0810, bolt: 0x2a2236 }),
    emissiveMap: seamGlowTexture({ key: "neon-cyan", color: 0x5fd8ff }), emissive: 0xffffff, emissiveIntensity: 0.9,
    roughness: 0.4, metalness: 0.3,
  });
  addPart(buildBoundaryWalls(group, wallMat, W, L, 10), colliders, obstacles);
  colliders.push(...buildCeiling(W, L).colliders);
  const coverMat = standard(0xffffff, {
    map: wallPanelTexture({ key: "neon-cover", base: 0x241c33, seam: 0x120d1a, bolt: 0x3a2d4d }),
    emissiveMap: seamGlowTexture({ key: "neon-purple", color: 0xb892ff, inset: false }), emissive: 0xffffff, emissiveIntensity: 0.7,
    roughness: 0.35, metalness: 0.35,
  });
  const coverPart = buildCover(group, cover, { high: coverMat, low: coverMat }, 8);
  addPart(coverPart, colliders, obstacles);
  // 엄폐물 — 종류(설정의 순서)마다 다른 네온 모서리 색.
  const COVER_GLOW = [0x7ee0ff, 0xb892ff, 0xffd166, 0x7ee0a1];
  const coverGlows = COVER_GLOW.map((c) => glow(c, 1.6));
  const darkTrim = standard(0x120e1a, { roughness: 0.4, metalness: 0.5 });
  coverPart.boxes.forEach((b) => {
    trimBlock(art, { edge: coverGlows[b.spec % coverGlows.length], cap: darkTrim, kick: darkTrim, band: coverGlows[b.spec % coverGlows.length] },
      b, { edge: 0.28, bandAt: b.h - 0.6, band: 0.16 });
  });

  // 담 위쪽 테두리를 따라 도는 발광 트림 — 그냥 어두운 담이 아니라 윤곽이 빛나는
  // 느낌을 준다. 길게 뻗은 두 긴 쪽 담에만 둔다(가장 많이 보이는 면).
  const trimMat = glow(0x7ee0ff, 1.3);
  for (const sx of [-1, 1]) {
    const trimGeo = new THREE.BoxGeometry(0.4, 0.4, L * 2 + 4);
    const trimMesh = new THREE.Mesh(trimGeo, trimMat);
    trimMesh.position.set(sx * W, MAP.wallHeight - 0.2, 0);
    group.add(trimMesh);
  }
  // 밑동의 분홍 띠 — 위의 시안 트림과 짝을 이뤄 담 아래위가 함께 빛난다.
  const footGlow = glow(0xff5fd2, 1.2);
  for (const sx of [-1, 1]) art.box(footGlow, 0.24, 0.3, L * 2 - 2, sx * (W - 1.12), 0.6, 0);
  for (const sz of [-1, 1]) art.box(footGlow, W * 2 - 2, 0.3, 0.24, 0, 0.6, sz * (L - 1.12));

  // 담을 따라 늘어선 네온 기둥 거리 — 길게 뻗은 맵을 걸어가는 동안 양옆이 색을 바꿔가며
  // 계속 빛나도록, 길이 방향으로 네 자리마다 기둥 쌍을 세우고 자리마다 다른 브랜드 색을
  // 맡겼다(로비 꾸미기, src/map.js의 buildLobby와 같은 기법). 꾸밈으로 받침·덮개·발광 고리를 더했다.
  const PILLAR_ACCENTS = [0x7ee0ff, 0xb892ff, 0xffd166, 0x7ee0a1]; // 시안·퍼플·골드·그린
  const pillarMat = standard(0xffffff, { map: wallPanelTexture({ key: "neon-pillar", base: 0x1c1826, seam: 0x0c0a12, bolt: 0x2e2840 }), roughness: 0.4, metalness: 0.4 });
  const pillarZs = [-L * 0.6, -L * 0.2, L * 0.2, L * 0.6];
  pillarZs.forEach((z, i) => {
    const accent = PILLAR_ACCENTS[i % PILLAR_ACCENTS.length];
    const accentMat = glow(accent, 1.8);
    for (const sx of [-1, 1]) {
      const px = sx * (W - 3);
      solid(group, blockGeometry(3, 12, 3, px, 6, z, 6), pillarMat, colliders, obstacles);
      trimBlock(art, { cap: darkTrim, kick: darkTrim, band: accentMat }, { x: px, y: 6, z, w: 3, h: 12, d: 3 }, { bandAt: 4, band: 0.22, kick: 0.7 });
      art.box(accentMat, 3.2, 0.22, 3.2, px, 8, z);

      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.3, 11.2, 0.3), accentMat);
      strip.position.set(sx * (W - 3 - sx * 1.7), 6, z); // 기둥의 중앙 쪽(안쪽) 면
      group.add(strip);

      const light = new THREE.PointLight(accent, 7, 28, 2);
      light.position.set(sx * (W - 5), 8, z);
      group.add(light);
    }
  });

  // 담의 홀로그램 전광판 — 기둥 사이, 사람 키보다 높이. 글자는 브랜드 색을 돌아가며.
  const screens = [
    ["DUELS", 0x7ee0ff], ["NEON", 0xff5fd2], ["DISTRICT", 0xb892ff], ["RANKED", 0xffd166],
  ];
  const screenZs = [-L * 0.8, -L * 0.4, 0, L * 0.4, L * 0.8];
  screenZs.forEach((z, i) => {
    const [text, color] = screens[i % screens.length];
    const tex = textTexture({ key: `neon-holo-${text}`, text, bg: 0x0a0614, color, glow: color, sub: "· · ·" });
    const mat = new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 1.1, roughness: 0.3 });
    for (const sx of [-1, 1]) {
      art.box(darkTrim, 0.3, 9.6, 20.6, sx * (W - 1.15), 17, z);
      art.add(mat, wallPlane(20, 9, sx * (W - 1.32), 17, z, sx > 0 ? "-x" : "+x"));
      art.box(glow(color, 1.4), 0.2, 0.25, 20.6, sx * (W - 1.35), 12.2, z);
    }
  });
  endWallBanner(art, { team: "red", halfLength: L });
  endWallBanner(art, { team: "blue", halfLength: L });

  // 맵 한가운데, 교전을 가리지 않을 만큼 높이 띄운 자리에 거대한 골드색 보석을 띄운다 —
  // 양쪽 스폰 모두에서 보이는 "등대"다(로비의 떠다니는 보석과 같은 기법·같은 보석 재화
  // 아이덴티티, decorations에 담아 main.js의 animate()가 돌려준다).
  const beaconGeo = new THREE.OctahedronGeometry(4, 0);
  const beaconMat = new THREE.MeshStandardMaterial({
    color: 0xffd166, emissive: 0xffb300, emissiveIntensity: 0.8, metalness: 0.4, roughness: 0.2, flatShading: true,
  });
  const beacon = new THREE.Mesh(beaconGeo, beaconMat);
  beacon.position.set(0, 16, 0);
  beacon.userData.spinSpeed = 0.4;
  group.add(beacon);
  decorations.push(beacon);
  // 보석 아래 바닥의 빛 고리 두 겹 — 보석이 바닥에 드리우는 "자리".
  for (const [r0, r1, op] of [[7, 7.6, 0.8], [10, 10.3, 0.45]]) {
    const ringGeo = new THREE.RingGeometry(r0, r1, 72);
    ringGeo.rotateX(-Math.PI / 2);
    ringGeo.translate(0, 0.05, 0);
    art.add(decal({ color: 0xffd166, emissive: 0xffd166, emissiveIntensity: 1.1, opacity: op }), ringGeo);
  }

  const beaconLight = new THREE.PointLight(0xffd166, 14, 70, 2);
  beaconLight.position.set(0, 16, 0);
  group.add(beaconLight);

  // 담 밖 — 창문이 켜진 고층 건물 숲. 맵을 둘러 두 겹으로, 안쪽은 낮고 바깥은 높다. 몇 채는
  // 옥상에 네온 간판, 꼭대기에 깜빡이는 항공등.
  const r = rng(130);
  const facades = [
    windowTexture({ key: "neon-a", facade: 0x120e1c, lit: [0x7ee0ff, 0xffe2a8, 0xb892ff], litRatio: 0.42 }),
    windowTexture({ key: "neon-b", facade: 0x16101f, lit: [0xff5fd2, 0xffe2a8, 0x7ee0ff], litRatio: 0.35 }),
    windowTexture({ key: "neon-c", facade: 0x0e1018, lit: [0xffe2a8, 0x7ee0a1], litRatio: 0.5 }),
  ].map((tex) => new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 1.0, roughness: 0.5 }));
  const roofMat = standard(0x0b0910);
  const signs = [["DUELS", 0x7ee0ff], ["電", 0xff5fd2], ["GEM", 0xffd166], ["24H", 0x7ee0a1], ["NEO", 0xb892ff]];
  let signIndex = 0;
  const towers = [];
  for (let ring = 0; ring < 2; ring++) {
    const count = ring === 0 ? 22 : 30;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + r() * 0.12;
      // 맵(가로 55 · 세로 130) 바깥을 타원으로 두른다.
      const ex = W + 40 + ring * 90 + r() * 30;
      const ez = L + 40 + ring * 90 + r() * 30;
      let x = Math.cos(a) * ex;
      let z = Math.sin(a) * ez;
      const w = 18 + r() * 22;
      const d = 18 + r() * 22;
      // 타원의 대각선 쪽은 직사각형 맵의 모서리에 가까워진다 — 담에서 15 넘게 떨어질 때까지 밀어낸다.
      while (Math.abs(x) - w / 2 < W + 15 && Math.abs(z) - d / 2 < L + 15) {
        x *= 1.06;
        z *= 1.06;
      }
      const h = (ring === 0 ? 45 : 90) + r() * (ring === 0 ? 70 : 130);
      const mat = facades[Math.floor(r() * facades.length)];
      const geo = blockGeometry(w, h, d, x, h / 2, z);
      // 창문 무늬가 건물 크기와 상관없이 같은 크기로 보이게 UV를 월드 길이로 맞춘다.
      worldUV(geo, [24, 48]);
      outside.add(mat, geo);
      outside.box(roofMat, w + 1, 1.2, d + 1, x, h + 0.6, z);
      towers.push({ x, z, h, w, d });
      if (r() < 0.3) {
        const [text, color] = signs[signIndex++ % signs.length];
        const tex = textTexture({ key: `neon-sign-${text}`, text, color, glow: color, w: 512, h: 256, font: '900 170px "Arial Black", Arial, sans-serif' });
        const signMat = new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 1.6, transparent: true, depthWrite: false, side: THREE.DoubleSide });
        const sign = new THREE.PlaneGeometry(w * 0.9, w * 0.45);
        sign.rotateY(Math.atan2(-x, -z));
        sign.translate(x, h + w * 0.25 + 1.5, z);
        outside.add(signMat, sign);
      }
    }
  }
  // 가장 높은 건물 몇 채 꼭대기의 항공등 — 천천히 깜빡인다.
  towers.sort((a, b) => b.h - a.h).slice(0, 6).forEach((t, i) => {
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(1.2, 10, 6), glow(0xff3a5a, 3));
    lamp.position.set(t.x, t.h + 3, t.z);
    let clock = i * 0.37;
    lamp.userData.animate = (dt) => {
      clock += dt;
      lamp.material.emissiveIntensity = clock % 1.4 < 0.35 ? 3.4 : 0.2;
    };
    group.add(lamp);
    decorations.push(lamp);
  });

  skyDome(group, { top: 0x06030d, horizon: 0x3c1552, bottom: 0x0b0612, sunDir: [-0.3, 0.55, -0.6], sunColor: 0x8fa8ff, sunSize: 0.0025, stars: 0.9 });
  art.flush(group);
  outside.flush(group, { castShadow: false });

  const bounds = { halfWidth: W, halfLength: L, wallGapHalfWidth: W };
  const env = {
    background: 0x10081c, fog: [0x1a0c2a, 170, 760], ambient: 0.28,
    hemi: [0x7a5ab8, 0x0c0a14, 0.5], sun: { color: 0x9fb4ff, intensity: 0.5, dir: [-0.3, 0.8, -0.45] },
    shadowRadius: 142,
  };

  return { colliders, obstacles, spawns, bounds, decorations, env };
}

// ── 유니버스 맵 ───────────────────────────────────────────────────────────────────────
// 사용자 요청 — "맵도 1개 더 만들어줘. 이름은 유니버스"(0. 설계/6. 맵/3. 유니버스 맵.md). 깊은 우주에
// 떠 있는 정거장 갑판이다. 규칙(가운데를 막는 벽 없음, 대칭 엄폐물)은 네온 맵과 같은 구조라 봇
// 길찾기를 그대로 쓴다. 다른 맵과 가장 다른 점: **담이 없다** — 충돌은 다른 맵과 같은 자리·높이의
// 보이지 않는 벽이 맡고, 눈에는 낮은 난간과 희미한 역장만 보여 사방으로 우주가 트여 있다.
//   - 하늘: 별이 빽빽한 보랏빛 우주 + 성운 둘 + 나선 은하 하나.
//   - 고리 달린 가스 행성(한쪽 하늘을 크게 채운다), 반대쪽 하늘의 달.
//   - 갑판 둘레를 천천히 도는 소행성 무리, 갑판 아래로 내려다보이는 정거장 밑면과 조명.
//   - 가운데 높이: 강착 원반이 도는 블랙홀 코어 — 양쪽 스폰에서 보이는 등대(교전을 가리지 않는 높이).
function buildUniverseMap(group) {
  const colliders = [];
  const obstacles = [];
  const decorations = [];
  const art = new Batch();
  const glowArt = new Batch();
  const outside = new Batch();
  const { halfWidth: W, halfLength: L, spawnZoneDepth, cover } = UNIVERSE_MAP;
  const H = MAP.wallHeight;
  const additive = (opts) => new THREE.MeshBasicMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, ...opts,
  });

  // ── 갑판 — 어두운 금속 타일 + 레인 선. 바닥 아래로 정거장 밑면이 내려다보인다.
  const floorMat = standard(0xffffff, {
    map: floorTileTexture({ key: "universe", base: 0x1b1f2b, grout: 0x0c0e15, tiles: 2, variation: 0.05, stains: 0x6a5aa8, stainAlpha: 0.03 }),
    roughness: 0.42, metalness: 0.45,
  });
  buildGround(group, obstacles, W, L, floorMat, 8);
  const hull = standard(0x141823, { roughness: 0.55, metalness: 0.5 });
  art.box(hull, W * 2 + 6, 5, L * 2 + 6, 0, -2.52, 0);
  art.box(standard(0x0e1119, { roughness: 0.6, metalness: 0.4 }), W * 2 - 30, 10, L * 2 - 40, 0, -9, 0);
  // 갑판 옆면의 조명 띠 — 난간 너머로 내려다보면 정거장 테두리가 빛난다.
  const rimGlow = glow(0x7ee0ff, 1.6);
  for (const s of [-1, 1]) {
    glowArt.box(rimGlow, 0.2, 0.3, L * 2 + 6, s * (W + 3.05), -1.2, 0);
    glowArt.box(rimGlow, W * 2 + 6, 0.3, 0.2, 0, -1.2, s * (L + 3.05));
    glowArt.box(glow(0xb892ff, 1.4), 0.2, 0.2, L * 2 - 40, s * (W - 15.05), -7, 0);
  }

  const spawns = {
    red: teamSpawns(-L + spawnZoneDepth / 2, 10),
    blue: teamSpawns(L - spawnZoneDepth / 2, 10),
  };
  buildSpawnZone(group, art, { team: "red", halfWidth: W, depth: spawnZoneDepth, zCenter: -L + spawnZoneDepth / 2, forward: 1, points: spawns.red });
  buildSpawnZone(group, art, { team: "blue", halfWidth: W, depth: spawnZoneDepth, zCenter: L - spawnZoneDepth / 2, forward: -1, points: spawns.blue });

  // 레인 — 가운데 선(퍼플) + 양옆 점선(시안) + 가운데 큰 원 문양.
  const laneLen = L * 2 - spawnZoneDepth * 2;
  glowArt.add(decal({ color: 0xb892ff, emissive: 0xb892ff, emissiveIntensity: 1.1, opacity: 0.6 }), floorPlane(0.5, laneLen, 0, 0, 0.03));
  const dash = decal({ color: 0x7ee0ff, emissive: 0x7ee0ff, emissiveIntensity: 0.9, opacity: 0.5 });
  for (const sx of [-1, 1]) dashedLineZ(glowArt, dash, sx * (W * 0.55), -laneLen / 2, laneLen / 2);
  for (const [r0, r1, op] of [[14, 14.4, 0.75], [18, 18.15, 0.4], [26, 26.1, 0.25]]) {
    const ring = new THREE.RingGeometry(r0, r1, 96);
    ring.rotateX(-Math.PI / 2);
    ring.translate(0, 0.045, 0);
    glowArt.add(decal({ color: 0xc9a8ff, emissive: 0xb892ff, emissiveIntensity: 1.2, opacity: op }), ring);
  }
  floorEmblem(art, { z: 0, radius: 12, color: 0xb892ff, opacity: 0.22, key: "universe-mid", text: "UNIVERSE" });
  const pool = new THREE.Mesh(floorPlane(56, 56, 0, 0, 0.025), additive({ map: radialGlowTexture(), color: 0x8a5cff, opacity: 0.32 }));
  group.add(pool);

  // ── 경계 — 보이지 않는 벽(다른 맵의 담과 같은 자리·높이) + 낮은 난간 + 희미한 역장.
  const walls = buildBoundaryWalls(group, standard(0x000000), W, L);
  for (const mesh of walls.meshes) mesh.visible = false;
  colliders.push(...walls.colliders);
  colliders.push(...buildCeiling(W, L).colliders);
  const railMat = standard(0x2a3140, { roughness: 0.35, metalness: 0.7 });
  const railGlow = glow(0x7ee0ff, 1.8);
  const inX = W - 1.1;
  const inZ = L - 1.1;
  for (const s of [-1, 1]) {
    art.box(railMat, 0.3, 0.25, L * 2 - 2, s * inX, 1.2, 0);
    glowArt.box(railGlow, 0.12, 0.08, L * 2 - 2, s * inX, 1.36, 0);
    art.box(railMat, W * 2 - 2, 0.25, 0.3, 0, 1.2, s * inZ);
    glowArt.box(railGlow, W * 2 - 2, 0.08, 0.12, 0, 1.36, s * inZ);
    for (let z = -L + 6; z <= L - 6; z += 12) art.box(railMat, 0.25, 1.2, 0.25, s * inX, 0.6, z);
    for (let x = -W + 6; x <= W - 6; x += 12) art.box(railMat, 0.25, 1.2, 0.25, x, 0.6, s * inZ);
  }
  // 역장 — 바닥에서 위로 옅어지는 막. 아주 옅게 빛나 "여기까지"를 알린다.
  const field = additive({ map: beamTexture({ key: "field" }), color: 0x5fb8ff, opacity: 0.16, side: THREE.DoubleSide });
  for (const s of [-1, 1]) {
    glowArt.add(field, wallPlane(L * 2, H, s * (W - 1), H / 2, 0, s > 0 ? "-x" : "+x"));
    glowArt.add(field, wallPlane(W * 2, H, 0, H / 2, s * (L - 1), s > 0 ? "-z" : "+z"));
  }

  // ── 엄폐물 — 어두운 금속 상자에 종류마다 다른 빛 모서리(시안·퍼플·골드·그린·핑크).
  const coverMat = standard(0xffffff, {
    map: wallPanelTexture({ key: "universe-cover", base: 0x232a38, seam: 0x10141c, bolt: 0x3a4456 }),
    emissiveMap: seamGlowTexture({ key: "universe-seam", color: 0x8a6cff, inset: false }), emissive: 0xffffff, emissiveIntensity: 0.55,
    roughness: 0.35, metalness: 0.45,
  });
  const coverPart = buildCover(group, cover, { high: coverMat, low: coverMat }, 8);
  addPart(coverPart, colliders, obstacles);
  const COVER_GLOW = [0x7ee0ff, 0xb892ff, 0xffd166, 0x7ee0a1, 0xff7ad9];
  const coverGlows = COVER_GLOW.map((c) => glow(c, 1.7));
  const darkTrim = standard(0x0f121a, { roughness: 0.4, metalness: 0.55 });
  coverPart.boxes.forEach((b) => {
    trimBlock(art, { edge: coverGlows[b.spec % coverGlows.length], cap: darkTrim, kick: darkTrim, band: coverGlows[b.spec % coverGlows.length] },
      b, { edge: 0.26, bandAt: b.h - 0.6, band: 0.14 });
  });

  // ── 블랙홀 코어 — 가운데 높이 22. 검은 구 + 기울어진 강착 원반 두 겹 + 빛 번짐.
  const core = new THREE.Group();
  core.position.set(0, 22, 0);
  group.add(core);
  core.add(new THREE.Mesh(new THREE.SphereGeometry(2.4, 32, 16), new THREE.MeshBasicMaterial({ color: 0x000000 })));
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(18, 18), additive({ map: radialGlowTexture({ key: "bh", stops: [[0, 0], [0.13, 0], [0.15, 1], [0.3, 0.35], [1, 0]] }), color: 0xffb070, opacity: 0.9 }));
  core.add(halo);
  const diskTex = ringBandTexture({ key: "accretion", color: 0xffc58a });
  const disk = new THREE.Mesh(polarRing(3.0, 10.5, 128), additive({ map: diskTex, color: 0xffffff, opacity: 1, side: THREE.DoubleSide }));
  disk.rotation.x = -Math.PI / 2 + 0.32;
  core.add(disk);
  const disk2 = new THREE.Mesh(polarRing(3.4, 7.5, 128), additive({ map: diskTex, color: 0xb892ff, opacity: 0.7, side: THREE.DoubleSide }));
  disk2.rotation.x = -Math.PI / 2 - 0.5;
  disk2.rotation.y = 0.6;
  core.add(disk2);
  const coreLight = new THREE.PointLight(0xffb070, 12, 90, 2);
  coreLight.position.set(0, 22, 0);
  group.add(coreLight);
  let ct = 0;
  core.userData.animate = (dt) => {
    ct += dt;
    disk.rotation.z += dt * 0.35;
    disk2.rotation.z -= dt * 0.22;
    halo.material.opacity = 0.82 + Math.sin(ct * 1.7) * 0.1;
    core.position.y = 22 + Math.sin(ct * 0.6) * 0.4;
  };
  // 빛 번짐 판은 늘 카메라를 본다(그리기 직전에 카메라 방향으로 돌린다).
  halo.onBeforeRender = (_r, _s, camera) => { halo.quaternion.copy(camera.quaternion); halo.updateMatrixWorld(); };
  decorations.push(core);

  // ── 하늘 — 별 + 성운 + 은하 + 고리 행성 + 달.
  skyDome(group, { top: 0x05030e, horizon: 0x1b0f38, bottom: 0x03020a, sunDir: [0.55, 0.32, -0.7], sunColor: 0xbfd4ff, sunSize: 0.0016, stars: 1.25 });
  const skyItem = (mesh, x, y, z) => {
    mesh.position.set(x, y, z);
    mesh.renderOrder = -90;
    mesh.frustumCulled = false;
    group.add(mesh);
    return mesh;
  };
  const nebula = (color, size, x, y, z, opacity) => {
    const m = skyItem(new THREE.Mesh(new THREE.PlaneGeometry(size, size), additive({ map: radialGlowTexture({ key: "nebula", stops: [[0, 0.9], [0.4, 0.35], [1, 0]] }), color, opacity, side: THREE.DoubleSide })), x, y, z);
    m.lookAt(0, 0, 0);
    return m;
  };
  nebula(0x7a3cff, 520, -380, 160, -420, 0.32);
  nebula(0x1fb8c8, 440, 420, 120, 380, 0.24);
  nebula(0xff4fa8, 300, -120, 300, 460, 0.18);
  const galaxy = skyItem(new THREE.Mesh(new THREE.PlaneGeometry(170, 170), additive({ map: galaxyTexture(), color: 0xd8c8ff, opacity: 0.75, side: THREE.DoubleSide })), -260, 330, 380);
  galaxy.lookAt(0, 0, 0);
  galaxy.rotateZ(0.6);

  const planetMat = new THREE.MeshStandardMaterial({
    map: planetTexture({ key: "giant", colors: [0xc98b5a, 0xe9c79c, 0xa8673f, 0xf1dcbc, 0x8f5636, 0xd9a877] }),
    roughness: 0.9, metalness: 0, fog: false,
  });
  const planet = skyItem(new THREE.Mesh(new THREE.SphereGeometry(150, 64, 32), planetMat), 470, 170, -330);
  planet.rotation.z = 0.35;
  const ringMat = additive({ map: ringBandTexture({ key: "planet", color: 0xe9cfa8 }), color: 0xffffff, opacity: 0.9, side: THREE.DoubleSide });
  ringMat.blending = THREE.NormalBlending;
  const planetRing = skyItem(new THREE.Mesh(polarRing(185, 300, 160), ringMat), 470, 170, -330);
  planetRing.rotation.set(-Math.PI / 2 + 0.38, 0.2, 0.35);
  const moon = skyItem(new THREE.Mesh(new THREE.SphereGeometry(42, 48, 24), new THREE.MeshStandardMaterial({ map: moonTexture(), roughness: 1, fog: false })), -430, 230, 250);
  moon.rotation.y = 1.2;

  // ── 소행성 — 갑판 둘레(담에서 25 이상 밖)를 크게 돌며 천천히 구른다.
  const rockMat = standard(0x5a5662, { roughness: 0.95, flatShading: true });
  const rockMatDark = standard(0x3a3742, { roughness: 1, flatShading: true });
  const belt = new THREE.Group();
  group.add(belt);
  const r = rng(404);
  const rocks = [];
  for (let i = 0; i < 70; i++) {
    const a = r() * Math.PI * 2;
    const dist = 1 + 0.18 + r() * 0.9;
    let x = Math.cos(a) * (W + 40) * dist;
    let z = Math.sin(a) * (L + 40) * dist;
    while (Math.abs(x) < W + 25 && Math.abs(z) < L + 25) {
      x *= 1.1;
      z *= 1.1;
    }
    const size = 1.5 + r() * r() * 9;
    const geo = new THREE.IcosahedronGeometry(size, r() < 0.5 ? 0 : 1);
    const pos = geo.attributes.position;
    for (let k = 0; k < pos.count; k++) {
      const f = 0.78 + r() * 0.42;
      pos.setXYZ(k, pos.getX(k) * f, pos.getY(k) * (0.7 + r() * 0.5), pos.getZ(k) * f);
    }
    geo.computeVertexNormals();
    const rock = new THREE.Mesh(geo, r() < 0.5 ? rockMat : rockMatDark);
    rock.position.set(x, -20 + r() * 70, z);
    rock.rotation.set(r() * 6, r() * 6, r() * 6);
    rock.userData.spin = [(r() - 0.5) * 0.4, (r() - 0.5) * 0.4];
    belt.add(rock);
    rocks.push(rock);
  }
  belt.userData.animate = (dt) => {
    belt.rotation.y += dt * 0.006;
    for (const rock of rocks) {
      rock.rotation.x += dt * rock.userData.spin[0];
      rock.rotation.y += dt * rock.userData.spin[1];
    }
  };
  decorations.push(belt);

  // 스폰 뒤 하늘에 뜬 팀 표지 — 담이 없어 깃발 대신 떠 있는 홀로그램 간판.
  for (const [team, color, sz] of [["RED", 0xff6a6a, -1], ["BLUE", 0x6aa8ff, 1]]) {
    const mat = new THREE.MeshBasicMaterial({
      map: signTexture({ key: `universe-${team}`, title: team, sub: "UNIVERSE", color: 0xffffff, glowColor: color }),
      color, transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide,
    });
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(36, 9), mat);
    sign.position.set(0, 14, sz * (L + 6));
    if (sz < 0) sign.rotation.y = 0; else sign.rotation.y = Math.PI;
    group.add(sign);
  }

  art.flush(group);
  glowArt.flush(group, { castShadow: false, receiveShadow: false });
  outside.flush(group, { castShadow: false });

  const bounds = { halfWidth: W, halfLength: L, wallGapHalfWidth: W };
  const env = {
    background: 0x04030a, fog: [0x0b0820, 260, 900], ambient: 0.34,
    hemi: [0x8a7ad8, 0x0a0812, 0.5], sun: { color: 0xc8d8ff, intensity: 0.75, dir: [0.55, 0.75, -0.6] },
    shadowRadius: 152,
  };
  return { colliders, obstacles, spawns, bounds, decorations, env };
}

// 원판 고리 — RingGeometry는 uv가 사각형으로 깔려 띠 텍스처가 고리를 따라 돌지 않는다. 반지름
// 방향을 u(0 안쪽 → 1 바깥)로 다시 깐다 — 행성 고리·강착 원반의 띠가 동심원으로 보인다.
function polarRing(inner, outer, segments) {
  const geo = new THREE.RingGeometry(inner, outer, segments, 1);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const rr = Math.hypot(pos.getX(i), pos.getY(i));
    uv.setXY(i, (rr - inner) / (outer - inner), 0.5);
  }
  return geo;
}

function addPart(part, colliders, obstacles) {
  colliders.push(...part.colliders);
  obstacles.push(...part.meshes);
}

function makeZoneMesh(color, halfWidth, depth) {
  const geo = new THREE.PlaneGeometry(halfWidth * 2, depth);
  const mat = new THREE.MeshStandardMaterial({ color, transparent: true, opacity: 0.35, depthWrite: false });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.receiveShadow = true;
  return mesh;
}

// cover는 x>0 · z>0 사분면 하나만 적혀 있다. 이걸 x축·z축으로 뒤집어 네 벌을 만들면
// 좌우로도 위아래로도 완전히 대칭인 배치가 된다 — 어느 팀이 유리한 자리가 생기지 않는다.
// mats.high는 높이 7 초과, mats.low는 7 이하인 엄폐물의 재질이다(예전의 coverColor/edgeColor와
// 같은 기준). 꾸밈용으로 상자 자리(boxes — spec은 설정의 몇 번째 엄폐물인지)도 함께 돌려준다.
function buildCover(group, cover, mats, uvScale) {
  const colliders = [];
  const meshes = [];
  const boxes = [];

  cover.forEach((spec, specIndex) => {
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const x = sx * spec.x;
        const z = sz * spec.z;
        const mesh = new THREE.Mesh(blockGeometry(spec.w, spec.h, spec.d, x, spec.h / 2, z, uvScale), spec.h <= 7 ? mats.low : mats.high);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        group.add(mesh);
        colliders.push(new THREE.Box3().setFromObject(mesh));
        meshes.push(mesh);
        boxes.push({ x, y: spec.h / 2, z, w: spec.w, h: spec.h, d: spec.d, spec: specIndex });
      }
    }
  });

  return { colliders, meshes, boxes };
}

export function buildBoundaryWalls(group, mat, halfWidth, halfLength, uvScale = null) {
  const colliders = [];
  const meshes = [];
  const h = MAP.wallHeight;
  const t = 2;

  const specs = [
    { w: halfWidth * 2 + t * 2, d: t, x: 0, z: -halfLength },
    { w: halfWidth * 2 + t * 2, d: t, x: 0, z: halfLength },
    { w: t, d: halfLength * 2, x: -halfWidth, z: 0 },
    { w: t, d: halfLength * 2, x: halfWidth, z: 0 },
  ];

  for (const s of specs) {
    const mesh = new THREE.Mesh(blockGeometry(s.w, h, s.d, s.x, h / 2, s.z, uvScale), mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    colliders.push(new THREE.Box3().setFromObject(mesh));
    meshes.push(mesh);
  }

  return { colliders, meshes };
}

// 스프링(허버링 포함)처럼 강하게 솟구치는 이동기가 담(wallHeight) 위 트인 하늘로 빠져나가지
// 못하게 까는 투명 천장(사용자 확정 — "스프링으로 맵 탈출 못하게 위에 투명 벽 설치").
// 담과 같은 높이(MAP.wallHeight)에 둬서 담·천장 사이에 빈틈이 없게 한다 — 렌더링할 필요가
// 없는 순수 물리 경계라 메시 없이 Box3만 만든다(collision.js의 ceilingHeightAt이 본다).
export function buildCeiling(halfWidth, halfLength) {
  const h = MAP.wallHeight;
  const box = new THREE.Box3(
    new THREE.Vector3(-halfWidth, h, -halfLength),
    new THREE.Vector3(halfWidth, h + 4, halfLength),
  );
  return { colliders: [box] };
}

// index는 팀 안에서 몇 번째 자리인지(사용자 요청 — "2대2 및 3대3도 추가해줘") — 1v1/연습
// 모드는 index를 안 넘기니 항상 0(가운데 자리, 예전과 같은 위치)을 쓴다. 맵에 없는
// 인덱스를 넘기면(배열보다 팀 인원이 많아질 일은 없지만 방어적으로) 0번 자리로 돌아간다.
export function getSpawnPoint(spawns, team, eyeHeight, index = 0) {
  const points = spawns[team];
  const p = points[index] ?? points[0];
  return new THREE.Vector3(p.x, eyeHeight, p.z);
}
