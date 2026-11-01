// 맵 메이커로 만든 맵 — 맵 데이터(JSON)를 게임이 쓰는 맵으로 짓는다(0. 설계/6. 맵/6. 맵 메이커.md).
// 편집 화면도 이 코드로 그린다 — 만드는 중의 모습과 실제 게임의 모습이 달라지면 안 된다.
// 돌려주는 값은 다른 맵과 같다: { colliders, obstacles, spawns, bounds, env }. 충돌과 사격 판정은 블록 상자 그대로다.

import * as THREE from "three";
import { MAP, MAP_MAKER } from "./config.js";
import {
  Batch, blockGeometry, floorPlane, trimBlock, skyDome, standard, glow, decal,
  floorTileTexture, wallPanelTexture, concreteTexture, sandbagTexture, hazardTexture, textTexture,
} from "./mapArt.js";
import { buildBoundaryWalls, buildCeiling, buildGround } from "./map.js";

// 테마 — 기존 맵의 질감과 하늘·조명을 그대로 빌린다.
const THEMES = {
  arena: {
    floor: { key: "basic", base: 0xecebe6, grout: 0xc6c5be, tiles: 2, variation: 0.03, stains: 0x6b6252, stainAlpha: 0.035 },
    wall: { key: "basic", base: 0xf1f1ed, seam: 0xb7b8b3, bolt: 0xa4a6a2 },
    high: 0xdedfd9, low: 0xd0d1cb, crate: 0xb89a6a, kick: 0x4d535b, edge: 0xb4b8be, cap: 0xf8f8f6, bag: 0xc2b48c,
    sky: { top: 0x4f87c4, horizon: 0xe6edf3, bottom: 0xd5dade, sunDir: [0.45, 0.75, 0.35], sunColor: 0xfff1d6, sunSize: 0.003 },
    env: { background: 0xe6edf3, fog: [0xe2e8ee, 280, 980], ambient: 0.3, hemi: [0xe6f0ff, 0xb3a996, 0.55], sun: { color: 0xfff2dc, intensity: 1.0, dir: [0.45, 0.75, 0.35] } },
  },
  desert: {
    floor: { key: "sniper", base: 0x8e897e, grout: 0x5c5851, tiles: 1, variation: 0.07, stains: 0x2c241c, stainAlpha: 0.16 },
    wall: { key: "sniper", base: 0x80848a, seam: 0x484b4f, inset: false, streaks: 0.14 },
    high: 0xa0876a, low: 0x8f7a60, crate: 0x8a6a42, kick: 0x3b3e42, edge: 0x6a6e73, cap: 0x7d8186, bag: 0xb79a6c,
    sky: { top: 0x1b2a4d, horizon: 0xf2a36c, bottom: 0x3b2c28, sunDir: [0.9, 0.16, 0.35], sunColor: 0xffb06a, sunSize: 0.006 },
    env: { background: 0xe8a27a, fog: [0xd9946f, 320, 1150], ambient: 0.4, hemi: [0xaec2ea, 0x7a5642, 0.8], sun: { color: 0xffbb86, intensity: 1.4, dir: [0.85, 0.42, 0.32] } },
  },
  neon: {
    floor: { key: "custom-neon", base: 0x1a1426, grout: 0x07050c, tiles: 2, variation: 0.05 },
    wall: { key: "neon", base: 0x17121f, seam: 0x0a0810, bolt: 0x2a2236 },
    high: 0x2a2140, low: 0x241c33, crate: 0x33264d, kick: 0x0c0a12, edge: 0xff2fb4, cap: 0x3a2d4d, bag: 0x3a2d4d, glowEdge: true,
    sky: { top: 0x06030d, horizon: 0x3c1552, bottom: 0x0b0612, sunDir: [-0.3, 0.55, -0.6], sunColor: 0x8fa8ff, sunSize: 0.0025, stars: 0.9 },
    env: { background: 0x10081c, fog: [0x1a0c2a, 170, 760], ambient: 0.28, hemi: [0x7a5ab8, 0x0c0a14, 0.5], sun: { color: 0x9fb4ff, intensity: 0.5, dir: [-0.3, 0.8, -0.45] } },
  },
  space: {
    floor: { key: "custom-space", base: 0x232736, grout: 0x10131c, tiles: 2, variation: 0.04 },
    wall: { key: "custom-space", base: 0x2a2f3f, seam: 0x12151e, bolt: 0x4a5266 },
    high: 0x3a4052, low: 0x303646, crate: 0x444c60, kick: 0x12151e, edge: 0x6fb6ff, cap: 0x4a5266, bag: 0x4a5266, glowEdge: true,
    sky: { top: 0x05030e, horizon: 0x1b0f38, bottom: 0x03020a, sunDir: [0.55, 0.32, -0.7], sunColor: 0xbfd4ff, sunSize: 0.0016, stars: 1.25 },
    env: { background: 0x04030a, fog: [0x0b0820, 260, 900], ambient: 0.34, hemi: [0x8a7ad8, 0x0a0812, 0.5], sun: { color: 0xc8d8ff, intensity: 0.75, dir: [0.55, 0.75, -0.6] } },
  },
  sakura: {
    floor: { key: "custom-sakura", base: 0xbfa98f, grout: 0x8b7560, tiles: 2, variation: 0.05, stains: 0x6b4d3a, stainAlpha: 0.1 },
    wall: { key: "custom-sakura", base: 0xe8dccb, seam: 0x8a5a44, bolt: 0x6e4634 },
    high: 0xa85442, low: 0x8e4638, crate: 0x7a4a34, kick: 0x3a2c26, edge: 0x5a3626, cap: 0xd9b48f, bag: 0xc9a98a,
    sky: { top: 0x3b4d86, horizon: 0xf5a77c, bottom: 0x6a4646, sunDir: [0.5, 0.3, 0.6], sunColor: 0xffc28a, sunSize: 0.0012, stars: 0 },
    env: { background: 0xe9a88c, fog: [0xe4ae98, 150, 640], ambient: 0.32, hemi: [0xffc9d6, 0x3a2c26, 0.62], sun: { color: 0xffc089, intensity: 1.25, dir: [0.5, 0.45, 0.6] } },
  },
  frost: {
    floor: { key: "custom-frost", base: 0xcfe0ec, grout: 0x9db8cb, tiles: 2, variation: 0.04 },
    wall: { key: "custom-frost", base: 0xb7cde0, seam: 0x7f9bb2, bolt: 0x6d87a0 },
    high: 0x9fbdd6, low: 0x8fb0cb, crate: 0x7897b2, kick: 0x3a5068, edge: 0x7fe0ff, cap: 0xe6f2fa, bag: 0xa8c2d6, glowEdge: true,
    sky: { top: 0x0b1a2e, horizon: 0x2c5a7a, bottom: 0x13304a, sunDir: [-0.4, 0.5, 0.5], sunColor: 0xc9dcff, sunSize: 0.002, stars: 0.8 },
    env: { background: 0x0b1a2e, fog: [0x13304a, 170, 720], ambient: 0.42, hemi: [0x9fc8ff, 0x24384f, 0.82], sun: { color: 0xc9dcff, intensity: 1.2, dir: [-0.4, 0.7, 0.5] } },
  },
};

const clampInt = (v, lo, hi, fallback) => (Number.isFinite(v) ? Math.max(lo, Math.min(hi, Math.round(v))) : fallback);

// 새 맵의 처음 모습.
export function newMapData(name) {
  const { halfLength } = MAP_MAKER.sizes.medium;
  return {
    name, theme: MAP_MAKER.themes[0], size: "medium", mirror: true,
    spawns: { red: { x: 0, z: -(halfLength - 20) }, blue: { x: 0, z: halfLength - 20 } },
    blocks: [],
  };
}

// 어디서 온 데이터든 범위 안으로 맞춘다 — 서버(3. 서버/maps.py의 clean_map)와 같은 규칙이다.
export function normalizeMapData(raw) {
  const theme = MAP_MAKER.themes.includes(raw?.theme) ? raw.theme : MAP_MAKER.themes[0];
  const size = MAP_MAKER.sizes[raw?.size] ? raw.size : "medium";
  const { halfWidth, halfLength } = MAP_MAKER.sizes[size];
  const margin = 10;
  const spawn = (s, sign) => ({
    x: clampInt(s?.x, -(halfWidth - margin), halfWidth - margin, 0),
    z: sign > 0
      ? clampInt(s?.z, 4, halfLength - margin, halfLength - 20)
      : clampInt(s?.z, -(halfLength - margin), -4, -(halfLength - 20)),
  });
  const blocks = (Array.isArray(raw?.blocks) ? raw.blocks : []).slice(0, MAP_MAKER.maxBlocks).filter((b) => MAP_MAKER.blocks[b?.t]).map((b) => {
    const h = clampInt(b.h, 2, MAP_MAKER.maxTop, 4);
    return {
      t: b.t,
      x: clampInt(b.x, -halfWidth, halfWidth, 0),
      y: clampInt(b.y, 0, MAP_MAKER.maxTop - h, 0),
      z: clampInt(b.z, -halfLength, halfLength, 0),
      w: clampInt(b.w, 2, MAP_MAKER.maxSize, 4),
      h,
      d: clampInt(b.d, 2, MAP_MAKER.maxSize, 4),
      r: clampInt(b.r, 0, 3, 0),
    };
  });
  return {
    name: String(raw?.name ?? ""), theme, size, mirror: raw?.mirror !== false,
    spawns: { red: spawn(raw?.spawns?.red, -1), blue: spawn(raw?.spawns?.blue, 1) }, blocks,
  };
}

// 계단의 칸 수와 차지하는 자리 — 칸 높이가 턱 높이 아래라 걸어 오른다.
export function stairSteps(h) {
  return Math.max(1, Math.ceil(h / MAP_MAKER.stairRise));
}
export function blockFootprint(b) {
  if (b.t !== "stairs") return { w: b.w, d: b.d };
  const run = stairSteps(b.h) * MAP_MAKER.stairRun;
  return b.r % 2 === 0 ? { w: b.w, d: run } : { w: run, d: b.w };
}

// 대칭이 켜져 있으면 블록마다 뒤쪽 거울 짝을 만든다. source는 원본 블록의 번호다(편집 화면이 고를 때 쓴다).
export function expandBlocks(data) {
  const out = [];
  data.blocks.forEach((b, source) => {
    out.push({ ...b, source });
    if (!data.mirror) return;
    // 거울(z → -z): 계단이 오르는 방향도 뒤집힌다(0 ↔ 2).
    out.push({ ...b, z: -b.z, r: b.t === "stairs" && b.r % 2 === 0 ? (b.r + 2) % 4 : b.r, source });
  });
  return out;
}

// 스폰 한 곳의 자리 셋 — 가운데·왼쪽·오른쪽(map.js의 teamSpawns와 같은 차례).
export function spawnSeats(s) {
  const sp = MAP_MAKER.spawnSpacing;
  return [{ x: s.x, z: s.z }, { x: s.x - sp, z: s.z }, { x: s.x + sp, z: s.z }];
}

const themeCache = {};
function themeMats(id) {
  if (themeCache[id]) return themeCache[id];
  const T = THEMES[id];
  const concrete = (name, base) => standard(0xffffff, { map: concreteTexture({ key: `custom-${id}-${name}`, base }) });
  themeCache[id] = {
    floor: standard(0xffffff, { map: floorTileTexture(T.floor), roughness: 0.72 }),
    wall: standard(0xffffff, { map: wallPanelTexture(T.wall), roughness: 0.7 }),
    high: concrete("hi", T.high),
    low: concrete("lo", T.low),
    crate: concrete("crate", T.crate),
    bag: standard(0xffffff, { map: sandbagTexture({ key: `custom-${id}`, base: T.bag }), roughness: 0.92 }),
    nosing: standard(0xffffff, { map: hazardTexture({ key: "basic-nosing" }), roughness: 0.6 }),
    trims: {
      edge: T.glowEdge ? glow(T.edge, 1.1) : standard(T.edge, { metalness: 0.45, roughness: 0.42 }),
      cap: standard(T.cap, { roughness: 0.6 }),
      kick: standard(T.kick),
    },
    red: glow(0xd8443a, 0.35, { roughness: 0.5 }),
    blue: glow(0x3a78d8, 0.35, { roughness: 0.5 }),
  };
  const mats = themeCache[id];
  for (const m of [mats.floor, mats.wall, mats.high, mats.low, mats.crate, mats.bag, mats.nosing, ...Object.values(mats.trims), mats.red, mats.blue]) {
    m.userData.keep = true; // 편집 화면이 블록을 놓을 때마다 맵을 다시 지어도 이 재질은 버리지 않는다
  }
  return mats;
}

const BLOCK_MAT = { wall: "wall", cover: "low", tall: "high", crate: "crate", pillar: "wall", platform: "low", stairs: "low", sandbag: "bag" };
const TRIMMED = new Set(["cover", "tall", "platform", "pillar"]);

function solidBlock(group, geo, mat, colliders, obstacles) {
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);
  colliders.push(new THREE.Box3().setFromObject(mesh));
  obstacles.push(mesh);
}

function addBlock(group, art, mats, b, colliders, obstacles) {
  const mat = mats[BLOCK_MAT[b.t]];
  const uv = 8;
  if (b.t === "stairs") {
    const n = stairSteps(b.h);
    const rise = MAP_MAKER.stairRise;
    const run = MAP_MAKER.stairRun;
    const total = n * run;
    const dx = [0, 1, 0, -1][b.r];
    const dz = [1, 0, -1, 0][b.r];
    for (let i = 0; i < n; i++) {
      const along = (i + 0.5) * run - total / 2;
      const stepH = (i + 1) * rise;
      const w = dx ? run : b.w;
      const d = dz ? run : b.w;
      const x = b.x + dx * along;
      const z = b.z + dz * along;
      solidBlock(group, blockGeometry(w, stepH, d, x, b.y + stepH / 2, z, uv), mat, colliders, obstacles);
      art.box(mats.nosing, dz ? b.w : 0.3, 0.06, dx ? b.w : 0.3, x - dx * (run / 2 - 0.15), b.y + stepH + 0.03, z - dz * (run / 2 - 0.15), 4);
    }
    return;
  }
  const y = b.y + b.h / 2;
  solidBlock(group, blockGeometry(b.w, b.h, b.d, b.x, y, b.z, uv), mat, colliders, obstacles);
  if (TRIMMED.has(b.t)) {
    trimBlock(art, { ...mats.trims, band: b.z < 0 ? mats.red : mats.blue }, { x: b.x, y, z: b.z, w: b.w, h: b.h, d: b.d }, { bandAt: Math.min(b.h - 1.4, 3.4) });
  }
}

function spawnPads(art, team, s) {
  const bright = team === "red" ? 0xff5a5a : 0x5aa0ff;
  const padMat = decal({ color: bright, emissive: bright, emissiveIntensity: 0.9, opacity: 0.85 });
  const fillMat = decal({ color: bright, emissive: bright, emissiveIntensity: 0.25, opacity: 0.22 });
  for (const p of spawnSeats(s)) {
    const ring = new THREE.RingGeometry(2.3, 2.7, 40);
    ring.rotateX(-Math.PI / 2);
    ring.translate(p.x, 0.045, p.z);
    art.add(padMat, ring);
    const disc = new THREE.CircleGeometry(2.3, 40);
    disc.rotateX(-Math.PI / 2);
    disc.translate(p.x, 0.042, p.z);
    art.add(fillMat, disc);
  }
  const forward = team === "red" ? 1 : -1;
  const nameMat = decal({
    map: textTexture({ key: `spawn-${team}`, text: team === "red" ? "RED" : "BLUE" }),
    color: bright, emissive: bright, emissiveIntensity: 0.3, opacity: 0.55,
  });
  art.add(nameMat, floorPlane(18, 4.5, s.x, s.z - forward * 6, 0.05, forward > 0 ? Math.PI : 0));
}

export function buildCustomMap(group, raw) {
  const data = normalizeMapData(raw);
  const T = THEMES[data.theme];
  const mats = themeMats(data.theme);
  const { halfWidth: W, halfLength: L } = MAP_MAKER.sizes[data.size];
  const colliders = [];
  const obstacles = [];
  const art = new Batch();

  buildGround(group, obstacles, W, L, mats.floor, 12);
  const walls = buildBoundaryWalls(group, mats.wall, W, L, 10);
  colliders.push(...walls.colliders);
  obstacles.push(...walls.meshes);
  colliders.push(...buildCeiling(W, L).colliders);

  // 가운데 선 — 어디가 절반인지 보인다(스폰을 놓는 기준이기도 하다).
  const lineMat = decal({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.2, opacity: 0.35 });
  art.add(lineMat, floorPlane(W * 2 - 2, 0.4, 0, 0, 0.03));

  for (const b of expandBlocks(data)) addBlock(group, art, mats, b, colliders, obstacles);
  spawnPads(art, "red", data.spawns.red);
  spawnPads(art, "blue", data.spawns.blue);

  skyDome(group, T.sky);
  art.flush(group);

  const spawns = { red: spawnSeats(data.spawns.red), blue: spawnSeats(data.spawns.blue) };
  const bounds = { halfWidth: W, halfLength: L, wallGapHalfWidth: W };
  const env = { ...T.env, shadowRadius: Math.ceil(Math.hypot(W, L)) + 12 };
  return { colliders, obstacles, spawns, bounds, env };
}

// 대전 방과 테스트 — buildMap("custom:코드")가 여기서 데이터를 꺼낸다.
const registered = new Map();
export function registerCustomMap(id, data) {
  registered.set(id, data);
}
export function customMapData(id) {
  return registered.get(id) ?? null;
}

// 공개 전 검사 — 스폰이 묻혔는지, 두 스폰이 이어져 있는지. 돌려주는 것은 문제의 언어 키 목록이다.
export function checkMap(raw) {
  const data = normalizeMapData(raw);
  const { halfWidth: W, halfLength: L } = MAP_MAKER.sizes[data.size];
  const blocks = expandBlocks(data).map((b) => ({ ...b, ...blockFootprint(b) }));
  const R = 1.6; // 캐릭터 반지름(config.js의 CHARACTER)
  const covers = (b, x, z, pad) => Math.abs(x - b.x) < b.w / 2 + pad && Math.abs(z - b.z) < b.d / 2 + pad;
  // 사람이 지날 수 없는 칸 — 바닥에 붙어 있고 뛰어넘을 수 없이 높은 블록. 계단은 오른다.
  const walls = blocks.filter((b) => b.t !== "stairs" && b.y < 2 && b.y + b.h > MAP_MAKER.jumpReach);
  const blocked = (x, z) => walls.some((b) => covers(b, x, z, R));
  const issues = [];
  const seats = [...spawnSeats(data.spawns.red), ...spawnSeats(data.spawns.blue)];
  if (seats.some((s) => blocks.some((b) => b.y < 4 && covers(b, s.x, s.z, R)))) issues.push("mmIssueSpawn");

  const STEP = 2;
  const key = (i, j) => `${i},${j}`;
  const toCell = (v) => Math.round(v / STEP);
  const start = [toCell(data.spawns.red.x), toCell(data.spawns.red.z)];
  const goal = [toCell(data.spawns.blue.x), toCell(data.spawns.blue.z)];
  const seen = new Set([key(...start)]);
  const queue = [start];
  let found = false;
  for (let at = 0; at < queue.length && !found; at++) {
    const [i, j] = queue[at];
    if (i === goal[0] && j === goal[1]) found = true;
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const ni = i + di;
      const nj = j + dj;
      const x = ni * STEP;
      const z = nj * STEP;
      if (Math.abs(x) > W - R || Math.abs(z) > L - R || seen.has(key(ni, nj)) || blocked(x, z)) continue;
      seen.add(key(ni, nj));
      queue.push([ni, nj]);
    }
  }
  if (!found) issues.push("mmIssuePath");
  return issues;
}

// 카드에 쓰는 평면도 — WebGL 없이 캔버스에 그린다(목록에 수십 장이 뜬다).
const THUMB_COLORS = {
  arena: ["#dfe3e6", "#7f8a96", "#a8b0ba"], desert: ["#a59274", "#5e5145", "#7d6c58"], neon: ["#1a1426", "#ff2fb4", "#6a3dd8"],
  space: ["#141827", "#6fb6ff", "#3a4562"], sakura: ["#c9b299", "#a85442", "#8a5a44"], frost: ["#cfe0ec", "#5c88a8", "#86aac4"],
};
export function drawMapThumb(canvas, raw) {
  const data = normalizeMapData(raw);
  const { halfWidth: W, halfLength: L } = MAP_MAKER.sizes[data.size];
  const c = canvas.getContext("2d");
  const cw = canvas.width;
  const ch = canvas.height;
  const [ground, tall, low] = THUMB_COLORS[data.theme];
  c.fillStyle = ground;
  c.fillRect(0, 0, cw, ch);
  const scale = Math.min(cw / (L * 2.08), ch / (W * 2.2));
  const sx = (z) => cw / 2 + z * scale; // 카드는 가로로 길어서 맵의 세로를 가로로 눕힌다
  const sy = (x) => ch / 2 + x * scale;
  c.strokeStyle = tall;
  c.lineWidth = Math.max(1, scale * 1.4);
  c.strokeRect(sx(-L), sy(-W), L * 2 * scale, W * 2 * scale);
  c.globalAlpha = 0.25;
  c.beginPath();
  c.moveTo(sx(0), sy(-W));
  c.lineTo(sx(0), sy(W));
  c.stroke();
  c.globalAlpha = 1;
  for (const b of expandBlocks(data)) {
    const f = blockFootprint(b);
    c.fillStyle = b.h + b.y > 7 ? tall : low;
    c.fillRect(sx(b.z - f.d / 2), sy(b.x - f.w / 2), Math.max(1.5, f.d * scale), Math.max(1.5, f.w * scale));
  }
  for (const [team, color] of [["red", "#ff5a5a"], ["blue", "#5aa0ff"]]) {
    const s = data.spawns[team];
    c.fillStyle = color;
    c.beginPath();
    c.arc(sx(s.z), sy(s.x), Math.max(3, scale * 4), 0, Math.PI * 2);
    c.fill();
  }
}
