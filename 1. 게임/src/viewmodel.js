// 1인칭 손·무기 모델(뷰모델).
//
// 월드 씬에 넣으면 총이 벽을 뚫고 나가 보이므로, 전용 씬과 전용 카메라를 따로 두고
// 월드를 그린 뒤 깊이 버퍼만 지우고 그 위에 덧그린다. FPS에서 흔히 쓰는 방식이고,
// 덕분에 뷰모델 크기를 월드 스케일과 무관하게 잡을 수 있다.

import * as THREE from "three";

const METAL = new THREE.MeshStandardMaterial({ color: 0x33383f, roughness: 0.6, metalness: 0.4 });
const DARK = new THREE.MeshStandardMaterial({ color: 0x22262b, roughness: 0.8 });
const SKIN = new THREE.MeshStandardMaterial({ color: 0xd8a077, roughness: 0.9 });
const SLEEVE = new THREE.MeshStandardMaterial({ color: 0x2f4d7a, roughness: 0.9 });
const CASE_WHITE = new THREE.MeshStandardMaterial({ color: 0xe8e6df, roughness: 0.7 });
const CROSS_RED = new THREE.MeshStandardMaterial({ color: 0xcc2a2a, roughness: 0.6 });
const ROCKET_RED = new THREE.MeshStandardMaterial({ color: 0xaa2222, roughness: 0.5 });
// 탈부착식 탄창 전용 색 — 총열·몸통(METAL/DARK)과 비슷한 어두운 톤이면 재장전 때 빠졌다
// 꽂히는 게 잘 안 보여서, 올리브빛 도는 밝은 회색으로 눈에 띄게 구분했다.
const MAG_COL = new THREE.MeshStandardMaterial({ color: 0x5c6350, roughness: 0.7 });

function box(w, h, d, mat, x = 0, y = 0, z = 0) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  mesh.position.set(x, y, z);
  return mesh;
}

// 총을 쥔 손 + 소매. 총만 떠 있으면 "들고 있는 게 없다"는 느낌이 그대로라서 손을 붙인다.
function makeHand(x, y, z, rotX = 0) {
  const hand = new THREE.Group();
  hand.add(box(0.085, 0.1, 0.11, SKIN, 0, 0, 0));
  hand.add(box(0.09, 0.05, 0.08, SKIN, 0, 0.055, -0.02));
  hand.add(box(0.1, 0.12, 0.13, SLEEVE, 0, -0.06, 0.11));
  hand.position.set(x, y, z);
  hand.rotation.x = rotX;
  return hand;
}

function makeRifle() {
  const g = new THREE.Group();
  g.add(box(0.085, 0.11, 0.5, METAL, 0, 0, -0.04)); // 몸통
  g.add(box(0.04, 0.04, 0.4, DARK, 0, 0.01, -0.45)); // 총열
  g.add(box(0.055, 0.03, 0.14, DARK, 0, 0.075, -0.22)); // 가늠쇠 레일
  g.add(box(0.03, 0.05, 0.04, DARK, 0, 0.1, -0.28)); // 가늠쇠
  const mag = box(0.06, 0.2, 0.09, MAG_COL, 0, -0.14, 0.02);
  mag.rotation.x = -0.12;
  g.add(mag);
  const grip = box(0.06, 0.16, 0.08, DARK, 0, -0.12, 0.19);
  grip.rotation.x = 0.3;
  g.add(grip);
  g.add(box(0.07, 0.1, 0.2, DARK, 0, -0.01, 0.3)); // 개머리판
  g.add(makeHand(0, -0.11, 0.19, 0.3)); // 방아쇠 손
  g.add(makeHand(0, -0.09, -0.24, 0.1)); // 총열 잡은 손
  return { group: g, muzzleZ: -0.66, mag };
}

// 돌격소총보다 몸통·개머리판이 짧은 카빈형 몸체에, 총구 끝에 작은 구멍 3개(3점사라는 걸
// 생김새로 암시)와 레일의 아이언사이트 대신 도트 사이트, 총열 아래 수직 전방 손잡이를
// 달아 형태로 구분되게 한다(문서상 "3발이 한번에 나온다"는 점사소총의 핵심 특징).
function makeBurstRifle() {
  const g = new THREE.Group();
  g.add(box(0.08, 0.1, 0.4, METAL, 0, 0, -0.02)); // 몸통 (돌격소총보다 짧다)
  g.add(box(0.05, 0.05, 0.24, DARK, 0, 0.005, -0.36)); // 짧고 굵은 총열 슈라우드

  for (let i = -1; i <= 1; i++) {
    const hole = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.04, 6), DARK);
    hole.rotation.x = Math.PI / 2;
    hole.position.set(i * 0.022, 0.005, -0.49);
    g.add(hole); // 점사(3발) 컨셉의 3구멍 총구
  }

  g.add(box(0.05, 0.03, 0.1, DARK, 0, 0.07, -0.14)); // 도트 사이트 받침
  const sightRing = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.006, 6, 10), DARK);
  sightRing.position.set(0, 0.1, -0.14);
  g.add(sightRing); // 도트 사이트 링

  const foregrip = box(0.04, 0.11, 0.04, DARK, 0, -0.09, -0.32);
  foregrip.rotation.x = 0.05;
  g.add(foregrip); // 총열 아래 수직 전방 손잡이

  const mag = box(0.055, 0.17, 0.08, MAG_COL, 0, -0.12, 0.02);
  mag.rotation.x = -0.12;
  g.add(mag);
  const grip = box(0.06, 0.15, 0.08, DARK, 0, -0.11, 0.18);
  grip.rotation.x = 0.3;
  g.add(grip);
  g.add(box(0.065, 0.09, 0.14, DARK, 0, -0.005, 0.27)); // 개머리판 (돌격소총보다 짧다)
  g.add(makeHand(0, -0.1, 0.18, 0.3)); // 방아쇠 손
  g.add(makeHand(0, -0.09, -0.32, 0.15)); // 전방 손잡이 잡은 손
  return { group: g, muzzleZ: -0.49, mag };
}

function makeHandgun() {
  const g = new THREE.Group();
  g.add(box(0.065, 0.095, 0.28, METAL, 0, 0, -0.06)); // 슬라이드
  g.add(box(0.03, 0.03, 0.1, DARK, 0, -0.02, -0.24)); // 총구
  g.add(box(0.03, 0.035, 0.03, DARK, 0, 0.06, -0.16)); // 가늠쇠
  const grip = box(0.06, 0.19, 0.09, DARK, 0, -0.13, 0.05);
  grip.rotation.x = 0.28;
  g.add(grip);
  const mag = box(0.045, 0.07, 0.075, MAG_COL, 0, -0.225, 0.08);
  mag.rotation.x = 0.28;
  g.add(mag); // 그립 아래로 살짝 튀어나온 탄창 바닥 — 재장전 때 이게 빠졌다 새로 꽂힌다
  g.add(makeHand(0, -0.11, 0.06, 0.28));
  return { group: g, muzzleZ: -0.32, mag };
}

// 핸드건 한 자루(손 없이)를 x축으로 offset만큼 밀어 만든다 — 더블 핸드건이 똑같은 걸
// 좌우로 하나씩 든 모양이라, 이 조각을 두 번 찍어 쓴다. group과 별개로 mag을 함께 돌려줘야
// 더블 핸드건 쪽에서 양쪽 탄창을 각각 재장전 애니메이션에 물릴 수 있다.
function makePistolBody(offsetX) {
  const g = new THREE.Group();
  g.add(box(0.055, 0.08, 0.24, METAL, offsetX, 0, -0.05));
  g.add(box(0.024, 0.024, 0.08, DARK, offsetX, -0.02, -0.2));
  g.add(box(0.024, 0.03, 0.024, DARK, offsetX, 0.05, -0.13));
  const grip = box(0.05, 0.16, 0.08, DARK, offsetX, -0.12, 0.04);
  grip.rotation.x = 0.28;
  g.add(grip);
  const mag = box(0.035, 0.06, 0.065, MAG_COL, offsetX, -0.2, 0.06);
  mag.rotation.x = 0.28;
  g.add(mag);
  return { group: g, mag };
}

// "쌍권총" — 작은 핸드건 두 자루를 양손에 하나씩 쥔 모양으로, 한 손으로 드는 핸드건과
// 생김새로 구분되게 한다. barrels에 각 총의 그룹(독립적으로 살짝 젖혀지는 반동용)과 총구
// 위치를 따로 담아, 왼쪽/오른쪽이 번갈아 발사되는 걸 표현할 수 있게 한다.
function makeDoubleHandgun() {
  const g = new THREE.Group();
  const left = makePistolBody(-0.1);
  const right = makePistolBody(0.1);
  g.add(left.group);
  g.add(right.group);
  g.add(makeHand(-0.1, -0.1, 0.05, 0.28));
  g.add(makeHand(0.1, -0.1, 0.05, 0.28));
  return {
    group: g,
    muzzleZ: -0.29,
    barrels: [
      { group: left.group, muzzle: { x: -0.1, y: 0.01, z: -0.29 } },
      { group: right.group, muzzle: { x: 0.1, y: 0.01, z: -0.29 } },
    ],
    mags: [left.mag, right.mag],
  };
}

// 어깨에 매는 발사관 + 그 안에 장전된 로켓(코 부분이 빨갛게 앞으로 살짝 나와 보인다) —
// "총 안에 로켓이 들어있는" 느낌을 주는 게 핵심이다. 실제 로켓 비행체(main.js의
// fireRocket)도 같은 생김새(원통+원뿔)를 쓴다.
function makeRPG() {
  const g = new THREE.Group();
  const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.55, 10), DARK);
  tube.rotation.x = Math.PI / 2;
  tube.position.set(0, 0.02, -0.12);
  g.add(tube);

  // 로켓(몸체+코)을 한 그룹으로 묶는다 — 재장전 때 이 그룹째로 발사관 뒤로 빠졌다가
  // 새 로켓이 다시 앞으로 밀려 들어오는 걸 표현한다.
  const rocket = new THREE.Group();
  const rocketBody = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.22, 8), METAL);
  rocketBody.rotation.x = Math.PI / 2;
  rocketBody.position.set(0, 0.02, -0.46);
  rocket.add(rocketBody);

  const rocketNose = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.14, 8), ROCKET_RED);
  rocketNose.rotation.x = -Math.PI / 2;
  rocketNose.position.set(0, 0.02, -0.63);
  rocket.add(rocketNose);
  g.add(rocket);

  g.add(box(0.03, 0.05, 0.08, DARK, 0, 0.13, -0.1)); // 조준경
  const grip = box(0.06, 0.16, 0.08, DARK, 0, -0.1, 0.08);
  grip.rotation.x = 0.3;
  g.add(grip);
  g.add(makeHand(0, -0.09, 0.08, 0.3)); // 방아쇠 손
  g.add(makeHand(0.11, -0.02, -0.28, 0.05)); // 발사관 받친 손
  return { group: g, muzzleZ: -0.63, mag: rocket };
}

// 굵고 짧은 연료 탱크 + 호스 + 훨씬 굵은 분사구 + 끝에 빨갛게 달아오른 점화 고리 —
// "총알이 아니라 화염을 내뿜는다"는 걸 생김새만으로 알 수 있게 한다.
function makeFlamethrower() {
  const g = new THREE.Group();
  const tankMat = new THREE.MeshStandardMaterial({ color: 0x4a5a2a, roughness: 0.7 });
  const igniterMat = new THREE.MeshStandardMaterial({
    color: 0xff5522, emissive: 0x992200, emissiveIntensity: 0.8, roughness: 0.4,
  });

  const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.3, 10), tankMat);
  tank.position.set(0, -0.2, 0.08);
  g.add(tank);

  const hose = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.36, 6), DARK);
  hose.rotation.x = Math.PI / 2;
  hose.position.set(0.045, -0.04, -0.14);
  g.add(hose);

  g.add(box(0.09, 0.1, 0.18, DARK, 0, 0, -0.08)); // 밸브 몸통

  const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.07, 0.34, 10), METAL);
  nozzle.rotation.x = Math.PI / 2;
  nozzle.position.set(0, 0.01, -0.35);
  g.add(nozzle);

  const igniter = new THREE.Mesh(new THREE.TorusGeometry(0.058, 0.015, 6, 12), igniterMat);
  igniter.position.set(0, 0.01, -0.52);
  g.add(igniter);

  const grip = box(0.06, 0.16, 0.08, DARK, 0, -0.12, 0.1);
  grip.rotation.x = 0.3;
  g.add(grip);
  g.add(makeHand(0, -0.11, 0.1, 0.3)); // 방아쇠 손
  g.add(makeHand(0.09, -0.02, -0.3, 0.05)); // 노즐 받친 손
  return { group: g, muzzleZ: -0.52 };
}

// 리볼버 실린더가 드러난 두껍고 긴 총열 + 양손으로 받쳐 든 자세 — "한손 핸드건"보다
// 훨씬 묵직하고 강력해 보이게 한다(문서상 강력 총은 몸통 50/헤드 100으로 2번 슬롯 중 가장
// 세다).
function makeStrongGun() {
  const g = new THREE.Group();
  g.add(box(0.075, 0.09, 0.34, METAL, 0, 0.01, -0.16)); // 두꺼운 총열
  g.add(box(0.045, 0.045, 0.12, DARK, 0, 0.005, -0.36)); // 총구

  const cylinder = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.09, 8), DARK);
  cylinder.rotation.x = Math.PI / 2;
  cylinder.position.set(0, 0.005, -0.06);
  g.add(cylinder); // 리볼버 실린더 — 다른 총의 탈부착식 탄창과 달리 재장전 때 옆으로 젖혀졌다 돌아온다

  g.add(box(0.035, 0.04, 0.03, DARK, 0, 0.075, -0.28)); // 가늠쇠
  const grip = box(0.075, 0.21, 0.1, DARK, 0, -0.15, 0.07);
  grip.rotation.x = 0.28;
  g.add(grip);
  g.add(makeHand(0, -0.12, 0.08, 0.28)); // 방아쇠 손
  g.add(makeHand(0.1, -0.08, -0.1, 0.15)); // 받침 손 — 묵직해서 양손으로 든다
  return { group: g, muzzleZ: -0.42, cylinder };
}

function makeFist() {
  const g = new THREE.Group();
  const fist = new THREE.Group();
  fist.add(box(0.17, 0.15, 0.16, SKIN, 0, 0, -0.06));
  for (let i = 0; i < 4; i++) {
    fist.add(box(0.036, 0.05, 0.06, SKIN, -0.06 + i * 0.04, 0.045, -0.16));
  }
  fist.add(box(0.05, 0.07, 0.09, SKIN, 0.09, -0.01, -0.05)); // 엄지
  fist.add(box(0.16, 0.14, 0.26, SLEEVE, 0, -0.01, 0.16)); // 팔뚝
  g.add(fist);
  return { group: g, muzzleZ: null };
}

// 하얀 상자 + 빨간 십자 — 누가 봐도 구급상자로 보이게. 양손으로 들고 있는 모양이라
// 총처럼 발사할 게 없으니 muzzleZ는 null (총구 화염이 안 뜬다).
function makeMedkit() {
  const g = new THREE.Group();
  g.add(box(0.32, 0.22, 0.16, CASE_WHITE, 0, 0, -0.06)); // 몸체
  g.add(box(0.34, 0.045, 0.18, DARK, 0, 0.1, -0.06)); // 뚜껑 테두리
  g.add(box(0.12, 0.03, 0.03, DARK, 0, 0.145, -0.06)); // 손잡이
  g.add(box(0.17, 0.045, 0.012, CROSS_RED, 0, 0, 0.026)); // 십자 가로줄 (카메라 쪽 면에)
  g.add(box(0.045, 0.17, 0.012, CROSS_RED, 0, 0, 0.026)); // 십자 세로줄
  g.add(makeHand(0.14, -0.1, 0.06, 0.22));
  g.add(makeHand(-0.14, -0.1, 0.06, 0.22));
  return { group: g, muzzleZ: null };
}

// 재장전 중인 부품(탈부착식 탄창·RPG 로켓·리볼버 실린더) 하나에 공통 동작을 입힌다.
// reloadProgress(0→1)를 3구간으로 나눈다: 처음 35%는 부품이 빠지며 이동, 가운데 30%는
// (hide=true인 탈부착식 탄창류만) 완전히 안 보였다가, 마지막 35%는 다시 제자리로 돌아온다.
// hide=false(리볼버 실린더처럼 총에서 떨어져 나가지 않는 부품)는 계속 보이면서 왕복만 한다.
// base 위치는 처음 호출될 때 그 시점의 위치를 그대로 기준점으로 기억해 둔다.
function applyReloadPartAnim(part, reloading, reloadProgress, { axis = "y", distance = 0.3, hide = true } = {}) {
  if (!part) return;
  if (part.userData.reloadBase === undefined) part.userData.reloadBase = part.position[axis];
  const base = part.userData.reloadBase;
  if (!reloading) {
    part.visible = true;
    part.position[axis] = base;
    return;
  }
  const p = Math.min(1, reloadProgress);
  if (p < 0.35) {
    part.visible = true;
    part.position[axis] = base - (p / 0.35) * distance;
  } else if (p < 0.65) {
    part.visible = !hide;
    part.position[axis] = base - distance;
  } else {
    part.visible = true;
    part.position[axis] = base - (1 - (p - 0.65) / 0.35) * distance;
  }
}

export function createViewmodel(aspect) {
  const scene = new THREE.Scene();
  scene.add(new THREE.AmbientLight(0xffffff, 0.85));
  const key = new THREE.DirectionalLight(0xffffff, 0.9);
  key.position.set(-0.5, 1, 1);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x88aaff, 0.35);
  rim.position.set(1, 0.2, -0.6);
  scene.add(rim);

  const camera = new THREE.PerspectiveCamera(55, aspect, 0.01, 10);

  // 총구 화염. 발사할 때만 아주 짧게 보인다.
  const flash = new THREE.Mesh(
    new THREE.SphereGeometry(0.05, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xffcc55, transparent: true, opacity: 0.9 }),
  );
  flash.visible = false;

  const holder = new THREE.Group();
  holder.add(flash);
  scene.add(holder);

  const models = {
    assaultRifle: makeRifle(),
    burstRifle: makeBurstRifle(),
    handgun: makeHandgun(),
    rpg: makeRPG(),
    flamethrower: makeFlamethrower(),
    strongGun: makeStrongGun(),
    doubleHandgun: makeDoubleHandgun(),
    fist: makeFist(),
    medkit: makeMedkit(),
  };
  // 스나이퍼·페인트볼 건은 라이플과 형태가 비슷해 같은 모델을 재사용하고, 스프레이는 아직
  // 전용 3D 모델이 없어 핸드건 모델을 대체로 쓴다. 수류탄은 주먹 모델로 대체한다 — 전용
  // 모델은 추후 교체 대상이다. RPG·화염방사기·강력 총·점사소총은 각자 생김새로 뭘 하는
  // 무기인지 알 수 있는 전용 모델을 새로 만들었다.
  models.sniper = models.assaultRifle;
  models.paintballGun = models.assaultRifle;
  models.spray = models.handgun;
  models.grenade = models.fist;

  for (const m of new Set(Object.values(models))) {
    m.group.visible = false;
    holder.add(m.group);
  }

  const BASE = new THREE.Vector3(0.26, -0.22, -0.62);
  let current = null;
  let recoil = 0;
  let flashTimer = 0;
  let bobT = 0;
  let lowered = 0; // 0=정상, 1=완전히 내림 (재장전·라운드 대기)

  // 더블 핸드건처럼 def.barrels가 있는 무기 전용 — 다음 발사가 barrels[0]/[1] 중 어느 쪽인지
  // 번갈아 추적하고, 방금 쏜 쪽만 살짝 젖혀지는 반동을 따로 감쇠시킨다.
  let nextBarrel = 0;
  let barrelKick = [];

  function setWeapon(def) {
    for (const m of Object.values(models)) m.group.visible = false;
    current = models[def.id] ?? models.fist;
    current.group.visible = true;
    recoil = 1; // 무기를 바꾸면 한 번 들어올리는 느낌
    nextBarrel = 0;
    barrelKick = current.barrels ? current.barrels.map(() => 0) : [];
  }

  function onFire() {
    recoil = 1;
    if (!current) return;
    if (current.barrels) {
      // 왼쪽·오른쪽 총구가 번갈아 발사된다 — 이펙트(화염)도 그때그때 쏜 쪽에서 나온다.
      const i = nextBarrel % current.barrels.length;
      const muzzle = current.barrels[i].muzzle;
      flashTimer = 0.05;
      flash.position.set(muzzle.x, muzzle.y, muzzle.z);
      barrelKick[i] = 1;
      nextBarrel = (nextBarrel + 1) % current.barrels.length;
    } else if (current.muzzleZ !== null) {
      flashTimer = 0.05;
      flash.position.set(0, 0.01, current.muzzleZ);
    }
  }

  function update(dt, { moving = false, reloading = false, reloadProgress = 0, ready = true } = {}) {
    recoil = Math.max(0, recoil - dt * 6);

    // 라운드 대기·사망 등 "지금 쏠 수 없음" 상태는 기존처럼 은은하게 내려가 있는 포즈다.
    const loweredTarget = !ready ? 1 : 0;
    lowered += (loweredTarget - lowered) * Math.min(1, dt * 8);

    // 재장전은 그 위에 얹는 별개의 모션이다 — reloadProgress(0→1)를 sin으로 매핑해
    // 실제 재장전 시간이 짧든 길든 "내려갔다(중간) 다시 올라오는" 동작이 항상 시작·끝에는
    // 0으로 돌아온다. 한때 탄창을 화면에 다 보여주겠다고 총 전체를 화면 중앙·카메라 쪽으로
    // 크게 들어 올려 봤는데, 실제 총 재장전은 총을 들지 않는다 — 사용자가 "왜 총을
    // 들어올리는 거야"라고 지적해 되돌렸다. 이제는 총을 살짝 내려다보듯 숙이는 정도의
    // 작은 동작만 남기고, 탄창/로켓/실린더가 실제로 화면 안에 다 들어오는지는 더 이상
    // 강제하지 않는다(아래 mag/cylinder 애니메이션은 원래 위치에서 그대로 빠졌다 들어온다).
    const reloadDip = reloading ? Math.sin(Math.min(1, reloadProgress) * Math.PI) : 0;

    bobT += moving ? dt * 9 : -bobT * Math.min(1, dt * 6);
    const bobX = moving ? Math.sin(bobT) * 0.012 : 0;
    const bobY = moving ? -Math.abs(Math.cos(bobT)) * 0.01 : 0;

    holder.position.set(
      BASE.x + bobX,
      BASE.y + bobY - lowered * 0.22 - reloadDip * 0.08,
      BASE.z + recoil * 0.05,
    );
    holder.rotation.set(
      -recoil * 0.18 + lowered * 0.7 + reloadDip * 0.18,
      lowered * 0.3,
      reloadDip * 0.1,
    );

    if (flashTimer > 0) {
      flashTimer -= dt;
      flash.visible = true;
      flash.scale.setScalar(0.8 + Math.random() * 0.7);
    } else {
      flash.visible = false;
    }

    if (current?.barrels) {
      current.barrels.forEach((b, i) => {
        barrelKick[i] = Math.max(0, barrelKick[i] - dt * 8);
        b.group.position.z = barrelKick[i] * 0.035; // 방금 쏜 쪽만 살짝 뒤로 젖혀졌다 돌아온다
      });
    }

    // 실제 총 재장전처럼 보이게: 탈부착식 탄창은 아래로 빠졌다 안 보였다가 새로 꽂히고,
    // RPG는 로켓이 발사관 뒤로 빠졌다 새 로켓이 밀려들어오고, 강력 총은 실린더가 옆으로
    // 젖혀졌다 돌아온다. 이 부품이 없는 무기(화염방사기 등)는 기존 전신 숙임 동작만 남는다.
    applyReloadPartAnim(current?.mag, reloading, reloadProgress, { axis: "y", distance: 0.32, hide: true });
    current?.mags?.forEach((m) => applyReloadPartAnim(m, reloading, reloadProgress, { axis: "y", distance: 0.28, hide: true }));
    applyReloadPartAnim(current?.cylinder, reloading, reloadProgress, { axis: "x", distance: 0.1, hide: false });
  }

  function resize(nextAspect) {
    camera.aspect = nextAspect;
    camera.updateProjectionMatrix();
  }

  return { scene, camera, setWeapon, onFire, update, resize };
}
