// 6. 맵/0. 기본 맵.md 기반: 빨강/파랑 스폰존 + 중앙만 통과 가능한 벽.

import * as THREE from "three";
import { MAP } from "./config.js";

export function buildMap(scene) {
  const colliders = [];

  const groundGeo = new THREE.PlaneGeometry(MAP.halfWidth * 2, MAP.halfLength * 2);
  const groundMat = new THREE.MeshStandardMaterial({ color: 0x2c3036 });
  const ground = new THREE.Mesh(groundGeo, groundMat);
  ground.rotation.x = -Math.PI / 2;
  scene.add(ground);

  const grid = new THREE.GridHelper(Math.max(MAP.halfWidth, MAP.halfLength) * 2, 40, 0x444a52, 0x3a3f46);
  grid.position.y = 0.01;
  scene.add(grid);

  const redSpawn = makeZoneMesh(0xaa2222);
  redSpawn.position.set(0, 0.02, -MAP.halfLength + MAP.spawnZoneDepth / 2);
  scene.add(redSpawn);

  const blueSpawn = makeZoneMesh(0x2255aa);
  blueSpawn.position.set(0, 0.02, MAP.halfLength - MAP.spawnZoneDepth / 2);
  scene.add(blueSpawn);

  const wallMat = new THREE.MeshStandardMaterial({ color: 0x111318 });
  const sideWallWidth = MAP.halfWidth - MAP.wallGapHalfWidth;

  for (const side of [-1, 1]) {
    const geo = new THREE.BoxGeometry(sideWallWidth, MAP.wallHeight, MAP.wallThickness);
    const mesh = new THREE.Mesh(geo, wallMat);
    const centerX = side * (MAP.wallGapHalfWidth + sideWallWidth / 2);
    mesh.position.set(centerX, MAP.wallHeight / 2, 0);
    scene.add(mesh);
    colliders.push(new THREE.Box3().setFromObject(mesh));
  }

  colliders.push(...buildBoundaryWalls(scene, wallMat));

  scene.add(new THREE.AmbientLight(0xffffff, 0.55));
  const sun = new THREE.DirectionalLight(0xffffff, 0.8);
  sun.position.set(60, 120, 40);
  scene.add(sun);

  return { colliders };
}

function makeZoneMesh(color) {
  const geo = new THREE.PlaneGeometry(MAP.halfWidth * 2, MAP.spawnZoneDepth);
  const mat = new THREE.MeshStandardMaterial({ color, transparent: true, opacity: 0.35 });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.rotation.x = -Math.PI / 2;
  return mesh;
}

function buildBoundaryWalls(scene, mat) {
  const colliders = [];
  const h = MAP.wallHeight;
  const t = 2;

  const specs = [
    { w: MAP.halfWidth * 2 + t * 2, d: t, x: 0, z: -MAP.halfLength },
    { w: MAP.halfWidth * 2 + t * 2, d: t, x: 0, z: MAP.halfLength },
    { w: t, d: MAP.halfLength * 2, x: -MAP.halfWidth, z: 0 },
    { w: t, d: MAP.halfLength * 2, x: MAP.halfWidth, z: 0 },
  ];

  for (const s of specs) {
    const geo = new THREE.BoxGeometry(s.w, h, s.d);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(s.x, h / 2, s.z);
    scene.add(mesh);
    colliders.push(new THREE.Box3().setFromObject(mesh));
  }

  return colliders;
}

export function getSpawnPoint(team, eyeHeight) {
  const z = team === "red"
    ? -MAP.halfLength + MAP.spawnZoneDepth / 2
    : MAP.halfLength - MAP.spawnZoneDepth / 2;
  return new THREE.Vector3(0, eyeHeight, z);
}
