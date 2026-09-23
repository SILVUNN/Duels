// 6. 맵/0. 기본 맵.md · 1. 저격 맵.md 기반.
// 기본 맵: 빨강/파랑 스폰존 + 중앙만 통과 가능한 벽 + 대칭 엄폐물.
// 저격 맵: 중앙 분리벽이 없는 대신 스폰 거리가 더 길고, 낮은 엄폐물 몇 개만 둔다.

import * as THREE from "three";
import { MAP, COVER, SNIPER_MAP } from "./config.js";

export function buildMap(group, mapId = "basic") {
  if (mapId === "sniper") return buildSniperMap(group);
  if (mapId === "lobby") return buildLobby(group);
  return buildBasicMap(group);
}

// 로그인 직후 매치 시작 전에 걸어다니는 대기공간. 전투 맵이 아니라 "팀"이 없으므로
// spawns.red는 플레이어 시작 위치, spawns.blue는 장식으로 세워 둘 연습 봇 자리로만 쓴다
// (main.js가 로비에서는 봇 AI를 안 돌리므로 그냥 가만히 서 있는 사람 모델이 된다).
function buildLobby(group) {
  const colliders = [];
  const obstacles = [];
  const halfWidth = 40;
  const halfLength = 40;

  const groundGeo = new THREE.PlaneGeometry(halfWidth * 2, halfLength * 2);
  const groundMat = new THREE.MeshStandardMaterial({ color: 0x1c2228 });
  const ground = new THREE.Mesh(groundGeo, groundMat);
  ground.rotation.x = -Math.PI / 2;
  group.add(ground);
  obstacles.push(ground);

  const grid = new THREE.GridHelper(halfWidth * 2, 20, 0x3a4450, 0x2a3038);
  grid.position.y = 0.01;
  group.add(grid);

  const wallMat = new THREE.MeshStandardMaterial({ color: 0x14181d });
  addPart(buildBoundaryWalls(group, wallMat, halfWidth, halfLength), colliders, obstacles);

  // 장식용 기둥 4개 — 텅 빈 사각형보다 걸어다니는 재미가 있고, 몸을 숨겨볼 수도 있다.
  const pillarMat = new THREE.MeshStandardMaterial({ color: 0x3f4650 });
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const geo = new THREE.BoxGeometry(4, 10, 4);
      const mesh = new THREE.Mesh(geo, pillarMat);
      mesh.position.set(sx * 15, 5, sz * 15);
      group.add(mesh);
      colliders.push(new THREE.Box3().setFromObject(mesh));
      obstacles.push(mesh);
    }
  }

  const spawns = {
    red: { x: 0, z: 20 },
    blue: { x: 0, z: -20 },
  };
  const bounds = { halfWidth, halfLength, wallGapHalfWidth: halfWidth };

  return { colliders, obstacles, spawns, bounds };
}

function buildBasicMap(group) {
  const colliders = []; // 이동 충돌용 Box3
  const obstacles = []; // 사격 차폐용 메시 (레이캐스트 대상)

  const groundGeo = new THREE.PlaneGeometry(MAP.halfWidth * 2, MAP.halfLength * 2);
  const groundMat = new THREE.MeshStandardMaterial({ color: 0x2c3036 });
  const ground = new THREE.Mesh(groundGeo, groundMat);
  ground.rotation.x = -Math.PI / 2;
  group.add(ground);
  obstacles.push(ground);

  const grid = new THREE.GridHelper(Math.max(MAP.halfWidth, MAP.halfLength) * 2, 40, 0x444a52, 0x3a3f46);
  grid.position.y = 0.01;
  group.add(grid);

  const redSpawn = makeZoneMesh(0xaa2222, MAP.halfWidth, MAP.spawnZoneDepth);
  redSpawn.position.set(0, 0.02, -MAP.halfLength + MAP.spawnZoneDepth / 2);
  group.add(redSpawn);

  const blueSpawn = makeZoneMesh(0x2255aa, MAP.halfWidth, MAP.spawnZoneDepth);
  blueSpawn.position.set(0, 0.02, MAP.halfLength - MAP.spawnZoneDepth / 2);
  group.add(blueSpawn);

  const wallMat = new THREE.MeshStandardMaterial({ color: 0x111318 });
  const sideWallWidth = MAP.halfWidth - MAP.wallGapHalfWidth;

  for (const side of [-1, 1]) {
    const geo = new THREE.BoxGeometry(sideWallWidth, MAP.wallHeight, MAP.wallThickness);
    const mesh = new THREE.Mesh(geo, wallMat);
    const centerX = side * (MAP.wallGapHalfWidth + sideWallWidth / 2);
    mesh.position.set(centerX, MAP.wallHeight / 2, 0);
    group.add(mesh);
    colliders.push(new THREE.Box3().setFromObject(mesh));
    obstacles.push(mesh);
  }

  addPart(buildBoundaryWalls(group, wallMat, MAP.halfWidth, MAP.halfLength), colliders, obstacles);
  addPart(buildCover(group, COVER), colliders, obstacles);

  const spawns = {
    red: { x: 0, z: -MAP.halfLength + MAP.spawnZoneDepth / 2 },
    blue: { x: 0, z: MAP.halfLength - MAP.spawnZoneDepth / 2 },
  };
  const bounds = { halfWidth: MAP.halfWidth, halfLength: MAP.halfLength, wallGapHalfWidth: MAP.wallGapHalfWidth };

  return { colliders, obstacles, spawns, bounds };
}

// 저격 맵: 중앙을 막는 벽이 없어 스폰부터 반대편까지 시야가 뚫려 있다.
// wallGapHalfWidth를 맵 폭 전체로 잡아 두면 봇의 "통로로 모이는" 로직이 자연히
// 꺼진다 — 벽이 없으니 어디로든 곧장 다가가면 된다.
function buildSniperMap(group) {
  const colliders = [];
  const obstacles = [];
  const { halfWidth, halfLength, spawnZoneDepth, cover } = SNIPER_MAP;

  const groundGeo = new THREE.PlaneGeometry(halfWidth * 2, halfLength * 2);
  const groundMat = new THREE.MeshStandardMaterial({ color: 0x24303a });
  const ground = new THREE.Mesh(groundGeo, groundMat);
  ground.rotation.x = -Math.PI / 2;
  group.add(ground);
  obstacles.push(ground);

  const grid = new THREE.GridHelper(Math.max(halfWidth, halfLength) * 2, 50, 0x445560, 0x35424c);
  grid.position.y = 0.01;
  group.add(grid);

  const redSpawn = makeZoneMesh(0xaa2222, halfWidth, spawnZoneDepth);
  redSpawn.position.set(0, 0.02, -halfLength + spawnZoneDepth / 2);
  group.add(redSpawn);

  const blueSpawn = makeZoneMesh(0x2255aa, halfWidth, spawnZoneDepth);
  blueSpawn.position.set(0, 0.02, halfLength - spawnZoneDepth / 2);
  group.add(blueSpawn);

  const wallMat = new THREE.MeshStandardMaterial({ color: 0x14181d });
  addPart(buildBoundaryWalls(group, wallMat, halfWidth, halfLength), colliders, obstacles);
  addPart(buildCover(group, cover), colliders, obstacles);

  const spawns = {
    red: { x: 0, z: -halfLength + spawnZoneDepth / 2 },
    blue: { x: 0, z: halfLength - spawnZoneDepth / 2 },
  };
  const bounds = { halfWidth, halfLength, wallGapHalfWidth: halfWidth };

  return { colliders, obstacles, spawns, bounds };
}

function addPart(part, colliders, obstacles) {
  colliders.push(...part.colliders);
  obstacles.push(...part.meshes);
}

function makeZoneMesh(color, halfWidth, depth) {
  const geo = new THREE.PlaneGeometry(halfWidth * 2, depth);
  const mat = new THREE.MeshStandardMaterial({ color, transparent: true, opacity: 0.35 });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.rotation.x = -Math.PI / 2;
  return mesh;
}

// cover는 x>0 · z>0 사분면 하나만 적혀 있다. 이걸 x축·z축으로 뒤집어 네 벌을 만들면
// 좌우로도 위아래로도 완전히 대칭인 배치가 된다 — 어느 팀이 유리한 자리가 생기지 않는다.
function buildCover(group, cover) {
  const colliders = [];
  const meshes = [];
  const coverMat = new THREE.MeshStandardMaterial({ color: 0x3f4650 });
  const edgeMat = new THREE.MeshStandardMaterial({ color: 0x59616d });

  for (const spec of cover) {
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const geo = new THREE.BoxGeometry(spec.w, spec.h, spec.d);
        const mesh = new THREE.Mesh(geo, spec.h <= 7 ? edgeMat : coverMat);
        mesh.position.set(sx * spec.x, spec.h / 2, sz * spec.z);
        group.add(mesh);
        colliders.push(new THREE.Box3().setFromObject(mesh));
        meshes.push(mesh);
      }
    }
  }

  return { colliders, meshes };
}

function buildBoundaryWalls(group, mat, halfWidth, halfLength) {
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
    const geo = new THREE.BoxGeometry(s.w, h, s.d);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(s.x, h / 2, s.z);
    group.add(mesh);
    colliders.push(new THREE.Box3().setFromObject(mesh));
    meshes.push(mesh);
  }

  return { colliders, meshes };
}

export function getSpawnPoint(spawns, team, eyeHeight) {
  const p = spawns[team];
  return new THREE.Vector3(p.x, eyeHeight, p.z);
}
