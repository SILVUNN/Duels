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
import { MAP, COVER, RAMP, SNIPER_MAP, NEON_MAP } from "./config.js";
import {
  Batch, blockGeometry, floorPlane, wallPlane, trimBlock, skyDome, standard, glow, decal, worldUV, rng, tone,
  floorTileTexture, wallPanelTexture, seamGlowTexture, concreteTexture, hazardTexture, sandbagTexture,
  neonGridTexture, windowTexture, textTexture, seatTexture, chevronTexture,
} from "./mapArt.js";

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
function buildGround(group, obstacles, halfWidth, halfLength, material, uvScale) {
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
function buildSpawnZone(group, art, { team, halfWidth, depth, zCenter, forward, points, floorY = 0.02 }) {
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
// "로비를 더 기깔나게 꾸며달라"(사용자 요청)는 피드백으로 밋밋한 상자+회색 기둥 4개였던
// 공간에 UI와 같은 브랜드 색(시안·퍼플·골드·그린 — style.css의 --cyan/--purple/--accent/
// --green) 네온 조명과, 새로 생긴 보석 재화 아이덴티티(src/currencyIcons.js의 사파이어색
// 보석 아이콘과 같은 색감)를 가져온 거대한 떠다니는 보석 장식을 더했다. decorations로
// 돌려주는 메시는 main.js의 animate()가 매 프레임 조금씩 돌려 떠다니는 느낌을 낸다.
// 이번 꾸밈(사용자 요청 — "맵이 엄청 디테일 하고 세련되게")에서 격자선 바닥을 어두운 타일로,
// 단색 담을 패널로 바꾸고 기둥에 받침·덮개를, 보석 아래에 받침대 고리를 더했다.
function buildLobby(group) {
  const colliders = [];
  const obstacles = [];
  const decorations = [];
  const art = new Batch();
  const halfWidth = 40;
  const halfLength = 40;

  const floorMat = standard(0xffffff, {
    map: floorTileTexture({ key: "lobby", base: 0x1e252c, grout: 0x12161a, tiles: 2, variation: 0.05 }),
    roughness: 0.55, metalness: 0.15,
  });
  buildGround(group, obstacles, halfWidth, halfLength, floorMat, 8);

  // 중앙 스폰 자리를 밝히는 골드색 발광 링 — 그냥 빈 바닥보다 "여기가 중심"이라는 느낌을
  // 준다. 바닥보다 살짝 띄워 Z-fighting을 피한다.
  const ringGeo = new THREE.RingGeometry(9, 10, 64);
  const ringMat = new THREE.MeshStandardMaterial({
    color: 0xffd166, emissive: 0xffd166, emissiveIntensity: 1.4,
    side: THREE.DoubleSide, transparent: true, opacity: 0.85,
  });
  const ring = new THREE.Mesh(ringGeo, ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.02;
  group.add(ring);
  const innerRing = new THREE.RingGeometry(6.2, 6.5, 64);
  innerRing.rotateX(-Math.PI / 2);
  innerRing.translate(0, 0.03, 0);
  art.add(decal({ color: 0xffd166, emissive: 0xffd166, emissiveIntensity: 0.6, opacity: 0.5 }), innerRing);

  const wallMat = standard(0xffffff, {
    map: wallPanelTexture({ key: "lobby", base: 0x1a1f25, seam: 0x0c0f12, bolt: 0x2c333b }), roughness: 0.6,
  });
  addPart(buildBoundaryWalls(group, wallMat, halfWidth, halfLength, 10), colliders, obstacles);
  colliders.push(...buildCeiling(halfWidth, halfLength).colliders);
  dressBoundary(art, {
    halfWidth, halfLength, height: MAP.wallHeight, pilasterEvery: 10, ledColor: 0x7ee0ff,
    mats: { kick: standard(0x0d1014), coping: standard(0x2a3038), pilaster: standard(0x232930) },
  });

  // 장식용 기둥 4개 — 텅 빈 사각형보다 걸어다니는 재미가 있고, 몸을 숨겨볼 수도 있다.
  // 기둥마다 브랜드 색을 하나씩 돌아가며 맡겨, 중앙 쪽을 보는 면에 발광 스트립 + 그
  // 색의 점광원을 달았다 — 평범한 회색 상자가 네온사인이 박힌 전술 FPS 로비 기둥처럼
  // 보이는 핵심이다.
  const pillarMat = standard(0xffffff, { map: wallPanelTexture({ key: "lobby-pillar", base: 0x2a2f36, seam: 0x15181c, bolt: 0x3a4048 }) });
  const PILLAR_ACCENTS = [0x7ee0ff, 0xb892ff, 0xffd166, 0x7ee0a1]; // 시안·퍼플·골드·그린
  const trim = { edge: standard(0x3a4048, { metalness: 0.5, roughness: 0.4 }), cap: standard(0x353b44), kick: standard(0x111418) };
  let accentIndex = 0;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const accent = PILLAR_ACCENTS[accentIndex++];
      solid(group, blockGeometry(4, 10, 4, sx * 15, 5, sz * 15, 5), pillarMat, colliders, obstacles);
      trimBlock(art, { ...trim, band: glow(accent, 1.2) }, { x: sx * 15, y: 5, z: sz * 15, w: 4, h: 10, d: 4 }, { bandAt: 8.6, band: 0.25 });

      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.3, 9.4, 0.3), glow(accent, 1.8));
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
    color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 0.7, metalness: 0.3, roughness: 0.25, flatShading: true,
  });
  const gem = new THREE.Mesh(gemGeo, gemMat);
  gem.position.set(0, 11, 0);
  gem.userData.spinSpeed = 0.35;
  group.add(gem);
  decorations.push(gem);

  const gemLight = new THREE.PointLight(0x38bdf8, 10, 45, 2);
  gemLight.position.set(0, 11, 0);
  group.add(gemLight);

  art.flush(group);

  // 로비는 팀전이 없는 혼자 걸어다니는 공간이라 자리 하나짜리 배열([ {...} ])로만 둔다 —
  // getSpawnPoint가 항상 배열을 기대하므로 다른 맵들과 모양을 맞춘다.
  const spawns = {
    red: [{ x: 0, z: 20 }],
    blue: [{ x: 0, z: -20 }],
  };
  const bounds = { halfWidth, halfLength, wallGapHalfWidth: halfWidth };
  const env = {
    background: 0x0a0d12, fog: [0x0a0d12, 120, 320], ambient: 0.5,
    hemi: [0x8fb4ff, 0x14181d, 0.25], sun: { color: 0xffffff, intensity: 0.7, dir: [0.45, 0.85, 0.3] }, shadowRadius: 60,
  };

  return { colliders, obstacles, spawns, bounds, decorations, env };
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

function buildBoundaryWalls(group, mat, halfWidth, halfLength, uvScale = null) {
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
