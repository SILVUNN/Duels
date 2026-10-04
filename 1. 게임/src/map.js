// 6. 맵/0. 기본 맵.md · 1. 저격 맵.md 기반.
// 기본 맵: 빨강/파랑 스폰존 + 중앙만 통과 가능한 벽 + 대칭 엄폐물.
// 저격 맵: 중앙 분리벽이 없는 대신 스폰 거리가 더 길고, 낮은 엄폐물 몇 개만 둔다.

import * as THREE from "three";
import { MAP, COVER, RAMP, SNIPER_MAP, NEON_MAP } from "./config.js";

export function buildMap(group, mapId = "basic") {
  if (mapId === "sniper") return buildSniperMap(group);
  if (mapId === "neon") return buildNeonMap(group);
  if (mapId === "lobby") return buildLobby(group);
  return buildBasicMap(group);
}

// 팀전(2v2/3v3, 사용자 요청 — "2대2 및 3대3도 추가해줘") 스폰포인트. 팀당 한 자리뿐이던 걸
// 3자리로 늘렸다 — 같은 스폰 라인(z)에서 좌우로 spacing만큼 벌린 가운데(인덱스 0)·왼쪽
// (인덱스 1)·오른쪽(인덱스 2) 순서라, 1v1/연습 모드는 항상 인덱스 0(가운데)만 써서 예전과
// 완전히 같은 위치에 선다. getSpawnPoint가 이 배열에서 인덱스로 하나를 뽑는다.
function teamSpawns(z, spacing) {
  return [{ x: 0, z }, { x: -spacing, z }, { x: spacing, z }];
}

// 로그인 직후 매치 시작 전에 걸어다니는 대기공간. 전투 맵이 아니라 "팀"이 없으므로
// spawns.red는 플레이어 시작 위치, spawns.blue는 장식으로 세워 둘 연습 봇 자리로만 쓴다
// (main.js가 로비에서는 봇 AI를 안 돌리므로 그냥 가만히 서 있는 사람 모델이 된다).
//
// "로비를 더 기깔나게 꾸며달라"(사용자 요청)는 피드백으로 밋밋한 상자+회색 기둥 4개였던
// 공간에 UI와 같은 브랜드 색(시안·퍼플·골드·그린 — style.css의 --cyan/--purple/--accent/
// --green) 네온 조명과, 새로 생긴 보석 재화 아이덴티티(src/currencyIcons.js의 사파이어색
// 보석 아이콘과 같은 색감)를 가져온 거대한 떠다니는 보석 장식을 더했다. decorations로
// 돌려주는 메시는 main.js의 animate()가 매 프레임 조금씩 돌려 떠다니는 느낌을 낸다.
function buildLobby(group) {
  const colliders = [];
  const obstacles = [];
  const decorations = [];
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

  // 중앙 스폰 자리를 밝히는 골드색 발광 링 — 그냥 빈 바닥보다 "여기가 중심"이라는 느낌을
  // 준다. 그리드보다 살짝 띄워 Z-fighting을 피한다.
  const ringGeo = new THREE.RingGeometry(9, 10, 64);
  const ringMat = new THREE.MeshStandardMaterial({
    color: 0xffd166, emissive: 0xffd166, emissiveIntensity: 1.4,
    side: THREE.DoubleSide, transparent: true, opacity: 0.85,
  });
  const ring = new THREE.Mesh(ringGeo, ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.02;
  group.add(ring);

  const wallMat = new THREE.MeshStandardMaterial({ color: 0x14181d });
  addPart(buildBoundaryWalls(group, wallMat, halfWidth, halfLength), colliders, obstacles);
  colliders.push(...buildCeiling(halfWidth, halfLength).colliders);

  // 장식용 기둥 4개 — 텅 빈 사각형보다 걸어다니는 재미가 있고, 몸을 숨겨볼 수도 있다.
  // 기둥마다 브랜드 색을 하나씩 돌아가며 맡겨, 중앙 쪽을 보는 면에 발광 스트립 + 그
  // 색의 점광원을 달았다 — 평범한 회색 상자가 네온사인이 박힌 전술 FPS 로비 기둥처럼
  // 보이는 핵심이다.
  const pillarMat = new THREE.MeshStandardMaterial({ color: 0x2a2f36 });
  const PILLAR_ACCENTS = [0x7ee0ff, 0xb892ff, 0xffd166, 0x7ee0a1]; // 시안·퍼플·골드·그린
  let accentIndex = 0;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const accent = PILLAR_ACCENTS[accentIndex++];
      const geo = new THREE.BoxGeometry(4, 10, 4);
      const mesh = new THREE.Mesh(geo, pillarMat);
      mesh.position.set(sx * 15, 5, sz * 15);
      group.add(mesh);
      colliders.push(new THREE.Box3().setFromObject(mesh));
      obstacles.push(mesh);

      const stripGeo = new THREE.BoxGeometry(0.3, 9.4, 0.3);
      const stripMat = new THREE.MeshStandardMaterial({ color: accent, emissive: accent, emissiveIntensity: 1.8 });
      const strip = new THREE.Mesh(stripGeo, stripMat);
      strip.position.set(sx * 13, 5, sz * 13); // 기둥의 중앙 쪽(안쪽) 모서리
      group.add(strip);

      const light = new THREE.PointLight(accent, 6, 22, 2);
      light.position.set(sx * 13, 7.5, sz * 13);
      group.add(light);
    }
  }

  // 중앙에 떠 있는 거대한 보석 장식 — 보석 재화 아이콘(src/currencyIcons.js)과 같은
  // 사파이어색 팔면체다. decorations에 담아 main.js의 animate()가 천천히 돌려준다.
  const gemGeo = new THREE.OctahedronGeometry(3.2, 0);
  const gemMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 0.7, metalness: 0.3, roughness: 0.25,
  });
  const gem = new THREE.Mesh(gemGeo, gemMat);
  gem.position.set(0, 11, 0);
  gem.userData.spinSpeed = 0.35;
  group.add(gem);
  decorations.push(gem);

  const gemLight = new THREE.PointLight(0x38bdf8, 10, 45, 2);
  gemLight.position.set(0, 11, 0);
  group.add(gemLight);

  // 로비는 팀전이 없는 혼자 걸어다니는 공간이라 자리 하나짜리 배열([ {...} ])로만 둔다 —
  // getSpawnPoint가 항상 배열을 기대하므로 다른 맵들과 모양을 맞춘다.
  const spawns = {
    red: [{ x: 0, z: 20 }],
    blue: [{ x: 0, z: -20 }],
  };
  const bounds = { halfWidth, halfLength, wallGapHalfWidth: halfWidth };

  return { colliders, obstacles, spawns, bounds, decorations };
}

// 기본 맵(사용자 요청 — "전체적으로 흰색으로 바꿔주고"): 바닥·담·엄폐물을 전부 밝은
// 흰색·연회색 계열로 바꿨다. 빨강/파랑 스폰존은 팀 구분이라는 실질적인 역할이 있어
// 그대로 둔다 — 그것까지 흰색으로 바꾸면 어느 팀 스폰인지 구별이 안 된다.
function buildBasicMap(group) {
  const colliders = []; // 이동 충돌용 Box3
  const obstacles = []; // 사격 차폐용 메시 (레이캐스트 대상)

  const groundGeo = new THREE.PlaneGeometry(MAP.halfWidth * 2, MAP.halfLength * 2);
  const groundMat = new THREE.MeshStandardMaterial({ color: 0xf2f2f0 });
  const ground = new THREE.Mesh(groundGeo, groundMat);
  ground.rotation.x = -Math.PI / 2;
  group.add(ground);
  obstacles.push(ground);

  const grid = new THREE.GridHelper(Math.max(MAP.halfWidth, MAP.halfLength) * 2, 40, 0xcfcfcc, 0xbdbdb9);
  grid.position.y = 0.01;
  group.add(grid);

  const redSpawn = makeZoneMesh(0xaa2222, MAP.halfWidth, MAP.spawnZoneDepth);
  redSpawn.position.set(0, 0.02, -MAP.halfLength + MAP.spawnZoneDepth / 2);
  group.add(redSpawn);

  const blueSpawn = makeZoneMesh(0x2255aa, MAP.halfWidth, MAP.spawnZoneDepth);
  blueSpawn.position.set(0, 0.02, MAP.halfLength - MAP.spawnZoneDepth / 2);
  group.add(blueSpawn);

  const wallMat = new THREE.MeshStandardMaterial({ color: 0xe6e6e3 });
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
  colliders.push(...buildCeiling(MAP.halfWidth, MAP.halfLength).colliders);
  addPart(buildCover(group, COVER, 0xd8d8d4, 0xc6c6c1), colliders, obstacles);
  addPart(buildRamps(group), colliders, obstacles);

  const spawns = {
    red: teamSpawns(-MAP.halfLength + MAP.spawnZoneDepth / 2, 10),
    blue: teamSpawns(MAP.halfLength - MAP.spawnZoneDepth / 2, 10),
  };
  const bounds = { halfWidth: MAP.halfWidth, halfLength: MAP.halfLength, wallGapHalfWidth: MAP.wallGapHalfWidth };

  return { colliders, obstacles, spawns, bounds };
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
function buildRamps(group) {
  const colliders = [];
  const meshes = [];
  const rampMat = new THREE.MeshStandardMaterial({ color: 0xdedede });
  const { baseX, anchorZ, steps, stepRise, stepRun, width, landingDepth } = RAMP;

  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      for (let i = 0; i < steps; i++) {
        const topY = stepRise * (i + 1);
        const centerX = baseX - stepRun * (i + 0.5);
        const geo = new THREE.BoxGeometry(stepRun, topY, width);
        const mesh = new THREE.Mesh(geo, rampMat);
        mesh.position.set(sx * centerX, topY / 2, sz * anchorZ);
        group.add(mesh);
        colliders.push(new THREE.Box3().setFromObject(mesh));
        meshes.push(mesh);
      }

      // 경사를 다 오르면 설 수 있는 평평한 발판 — 마지막 계단과 같은 높이로, 중앙 쪽으로
      // 더 이어진다.
      const topY = stepRise * steps;
      const landingCenterX = baseX - stepRun * steps - landingDepth / 2;
      const geo = new THREE.BoxGeometry(landingDepth, topY, width);
      const mesh = new THREE.Mesh(geo, rampMat);
      mesh.position.set(sx * landingCenterX, topY / 2, sz * anchorZ);
      group.add(mesh);
      colliders.push(new THREE.Box3().setFromObject(mesh));
      meshes.push(mesh);
    }
  }

  return { colliders, meshes };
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
  colliders.push(...buildCeiling(halfWidth, halfLength).colliders);
  addPart(buildCover(group, cover), colliders, obstacles);

  const spawns = {
    red: teamSpawns(-halfLength + spawnZoneDepth / 2, 10),
    blue: teamSpawns(halfLength - spawnZoneDepth / 2, 10),
  };
  const bounds = { halfWidth, halfLength, wallGapHalfWidth: halfWidth };

  return { colliders, obstacles, spawns, bounds };
}

// 네온 맵(사용자 요청 — "맵도 추가해줘, 엄청 기깔나게") — 규칙은 저격 맵과 똑같은 "중앙을
// 막는 벽이 없는 탁 트인 구조"를 그대로 쓴다(config.js의 NEON_MAP 주석 참고). 대신 로비
// 꾸미기(buildLobby) 때 쓴 기법을 그대로 가져와 훨씬 크게 벌였다: 담을 따라 늘어선 네온
// 기둥 거리, 스폰부터 반대편 스폰까지 깔린 발광 중앙선, 담 위쪽 테두리를 도는 발광 트림,
// 양쪽 스폰 모두에서 보이는 떠다니는 골드색 보석 등대까지 전부 UI와 같은 브랜드 색
// (시안·퍼플·골드·그린)으로 통일했다.
function buildNeonMap(group) {
  const colliders = [];
  const obstacles = [];
  const decorations = [];
  const { halfWidth, halfLength, spawnZoneDepth, cover } = NEON_MAP;

  const groundGeo = new THREE.PlaneGeometry(halfWidth * 2, halfLength * 2);
  const groundMat = new THREE.MeshStandardMaterial({ color: 0x120f1a });
  const ground = new THREE.Mesh(groundGeo, groundMat);
  ground.rotation.x = -Math.PI / 2;
  group.add(ground);
  obstacles.push(ground);

  const grid = new THREE.GridHelper(Math.max(halfWidth, halfLength) * 2, 50, 0x5a3a7a, 0x2a2038);
  grid.position.y = 0.01;
  group.add(grid);

  const redSpawn = makeZoneMesh(0xaa2222, halfWidth, spawnZoneDepth);
  redSpawn.position.set(0, 0.02, -halfLength + spawnZoneDepth / 2);
  group.add(redSpawn);

  const blueSpawn = makeZoneMesh(0x2255aa, halfWidth, spawnZoneDepth);
  blueSpawn.position.set(0, 0.02, halfLength - spawnZoneDepth / 2);
  group.add(blueSpawn);

  // 스폰부터 반대편 스폰까지 바닥에 깔린 발광 중앙선 — 그냥 뚫린 공간이 아니라 "레인"을
  // 달리는 느낌을 준다. 다른 바닥 데칼(스폰존 등)과 같은 평면 장식이라 충돌에는 관여하지
  // 않는다.
  const centerLineGeo = new THREE.PlaneGeometry(4, halfLength * 2 - spawnZoneDepth * 2);
  const centerLineMat = new THREE.MeshStandardMaterial({
    color: 0xb892ff, emissive: 0xb892ff, emissiveIntensity: 1.2,
    transparent: true, opacity: 0.55, side: THREE.DoubleSide,
  });
  const centerLine = new THREE.Mesh(centerLineGeo, centerLineMat);
  centerLine.rotation.x = -Math.PI / 2;
  centerLine.position.y = 0.03;
  group.add(centerLine);

  const wallMat = new THREE.MeshStandardMaterial({ color: 0x0e0b14 });
  addPart(buildBoundaryWalls(group, wallMat, halfWidth, halfLength), colliders, obstacles);
  colliders.push(...buildCeiling(halfWidth, halfLength).colliders);
  addPart(buildCover(group, cover, 0x241c33, 0x3a2d4d), colliders, obstacles);

  // 담 위쪽 테두리를 따라 도는 발광 트림 — 그냥 어두운 담이 아니라 윤곽이 빛나는
  // 느낌을 준다. 길게 뻗은 두 긴 쪽 담에만 둔다(가장 많이 보이는 면).
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x7ee0ff, emissive: 0x7ee0ff, emissiveIntensity: 1.3 });
  for (const sx of [-1, 1]) {
    const trimGeo = new THREE.BoxGeometry(0.4, 0.4, halfLength * 2 + 4);
    const trim = new THREE.Mesh(trimGeo, trimMat);
    trim.position.set(sx * halfWidth, MAP.wallHeight - 0.2, 0);
    group.add(trim);
  }

  // 담을 따라 늘어선 네온 기둥 거리 — 길게 뻗은 맵을 걸어가는 동안 양옆이 색을 바꿔가며
  // 계속 빛나도록, 길이 방향으로 네 자리마다 기둥 쌍을 세우고 자리마다 다른 브랜드 색을
  // 맡겼다(로비 꾸미기, src/map.js의 buildLobby와 같은 기법).
  const PILLAR_ACCENTS = [0x7ee0ff, 0xb892ff, 0xffd166, 0x7ee0a1]; // 시안·퍼플·골드·그린
  const pillarMat = new THREE.MeshStandardMaterial({ color: 0x1c1826 });
  const pillarZs = [-halfLength * 0.6, -halfLength * 0.2, halfLength * 0.2, halfLength * 0.6];
  pillarZs.forEach((z, i) => {
    const accent = PILLAR_ACCENTS[i % PILLAR_ACCENTS.length];
    for (const sx of [-1, 1]) {
      const geo = new THREE.BoxGeometry(3, 12, 3);
      const mesh = new THREE.Mesh(geo, pillarMat);
      mesh.position.set(sx * (halfWidth - 3), 6, z);
      group.add(mesh);
      colliders.push(new THREE.Box3().setFromObject(mesh));
      obstacles.push(mesh);

      const stripGeo = new THREE.BoxGeometry(0.3, 11.2, 0.3);
      const stripMat = new THREE.MeshStandardMaterial({ color: accent, emissive: accent, emissiveIntensity: 1.8 });
      const strip = new THREE.Mesh(stripGeo, stripMat);
      strip.position.set(sx * (halfWidth - 3 - sx * 1.7), 6, z); // 기둥의 중앙 쪽(안쪽) 면
      group.add(strip);

      const light = new THREE.PointLight(accent, 7, 28, 2);
      light.position.set(sx * (halfWidth - 5), 8, z);
      group.add(light);
    }
  });

  // 맵 한가운데, 교전을 가리지 않을 만큼 높이 띄운 자리에 거대한 골드색 보석을 띄운다 —
  // 양쪽 스폰 모두에서 보이는 "등대"다(로비의 떠다니는 보석과 같은 기법·같은 보석 재화
  // 아이덴티티, decorations에 담아 main.js의 animate()가 돌려준다).
  const beaconGeo = new THREE.OctahedronGeometry(4, 0);
  const beaconMat = new THREE.MeshStandardMaterial({
    color: 0xffd166, emissive: 0xffb300, emissiveIntensity: 0.8, metalness: 0.4, roughness: 0.2,
  });
  const beacon = new THREE.Mesh(beaconGeo, beaconMat);
  beacon.position.set(0, 16, 0);
  beacon.userData.spinSpeed = 0.4;
  group.add(beacon);
  decorations.push(beacon);

  const beaconLight = new THREE.PointLight(0xffd166, 14, 70, 2);
  beaconLight.position.set(0, 16, 0);
  group.add(beaconLight);

  const spawns = {
    red: teamSpawns(-halfLength + spawnZoneDepth / 2, 10),
    blue: teamSpawns(halfLength - spawnZoneDepth / 2, 10),
  };
  const bounds = { halfWidth, halfLength, wallGapHalfWidth: halfWidth };

  return { colliders, obstacles, spawns, bounds, decorations };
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
// coverColor/edgeColor는 기본 맵·저격 맵이 쓰던 회색 그대로가 기본값이고, 네온 맵처럼
// 테마 색이 다른 맵만 넘겨서 바꾼다.
function buildCover(group, cover, coverColor = 0x3f4650, edgeColor = 0x59616d) {
  const colliders = [];
  const meshes = [];
  const coverMat = new THREE.MeshStandardMaterial({ color: coverColor });
  const edgeMat = new THREE.MeshStandardMaterial({ color: edgeColor });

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

// 스프링(허버링 포함)처럼 강하게 솟구치는 이동기가 담(wallHeight) 위 트인 하늘로 빠져나가지
// 못하게 까는 투명 천장(사용자 확정 — "스프링으로 맵 탈출 못하게 위에 투명 벽 설치").
// 담과 같은 높이(MAP.wallHeight)에 둬서 담·천장 사이에 빈틈이 없게 한다 — 렌더링할 필요가
// 없는 순수 물리 경계라 메시 없이 Box3만 만든다(collision.js의 ceilingHeightAt이 본다).
function buildCeiling(halfWidth, halfLength) {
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
