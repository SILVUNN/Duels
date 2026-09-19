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
  const mag = box(0.06, 0.2, 0.09, DARK, 0, -0.14, 0.02);
  mag.rotation.x = -0.12;
  g.add(mag);
  const grip = box(0.06, 0.16, 0.08, DARK, 0, -0.12, 0.19);
  grip.rotation.x = 0.3;
  g.add(grip);
  g.add(box(0.07, 0.1, 0.2, DARK, 0, -0.01, 0.3)); // 개머리판
  g.add(makeHand(0, -0.11, 0.19, 0.3)); // 방아쇠 손
  g.add(makeHand(0, -0.09, -0.24, 0.1)); // 총열 잡은 손
  return { group: g, muzzleZ: -0.66 };
}

function makeHandgun() {
  const g = new THREE.Group();
  g.add(box(0.065, 0.095, 0.28, METAL, 0, 0, -0.06)); // 슬라이드
  g.add(box(0.03, 0.03, 0.1, DARK, 0, -0.02, -0.24)); // 총구
  g.add(box(0.03, 0.035, 0.03, DARK, 0, 0.06, -0.16)); // 가늠쇠
  const grip = box(0.06, 0.19, 0.09, DARK, 0, -0.13, 0.05);
  grip.rotation.x = 0.28;
  g.add(grip);
  g.add(makeHand(0, -0.11, 0.06, 0.28));
  return { group: g, muzzleZ: -0.32 };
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
    handgun: makeHandgun(),
    fist: makeFist(),
    medkit: makeMedkit(),
  };
  // 점사소총·스나이퍼는 라이플과 형태가 비슷해 같은 모델을 재사용하고, 스프레이도 아직
  // 전용 3D 모델이 없어 핸드건 모델을 대체로 쓴다. 수류탄은 주먹 모델로 대체한다 —
  // 전용 모델은 추후 교체 대상이다.
  models.burstRifle = models.assaultRifle;
  models.sniper = models.assaultRifle;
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

  function setWeapon(def) {
    for (const m of Object.values(models)) m.group.visible = false;
    current = models[def.id] ?? models.fist;
    current.group.visible = true;
    recoil = 1; // 무기를 바꾸면 한 번 들어올리는 느낌
  }

  function onFire() {
    recoil = 1;
    if (current?.muzzleZ !== null) {
      flashTimer = 0.05;
      flash.position.set(0, 0.01, current.muzzleZ);
    }
  }

  function update(dt, { moving = false, reloading = false, ready = true } = {}) {
    recoil = Math.max(0, recoil - dt * 6);

    const loweredTarget = reloading || !ready ? 1 : 0;
    lowered += (loweredTarget - lowered) * Math.min(1, dt * 8);

    bobT += moving ? dt * 9 : -bobT * Math.min(1, dt * 6);
    const bobX = moving ? Math.sin(bobT) * 0.012 : 0;
    const bobY = moving ? -Math.abs(Math.cos(bobT)) * 0.01 : 0;

    holder.position.set(
      BASE.x + bobX,
      BASE.y + bobY - lowered * 0.22,
      BASE.z + recoil * 0.05,
    );
    holder.rotation.set(
      -recoil * 0.18 + lowered * 0.7,
      lowered * 0.3,
      0,
    );

    if (flashTimer > 0) {
      flashTimer -= dt;
      flash.visible = true;
      flash.scale.setScalar(0.8 + Math.random() * 0.7);
    } else {
      flash.visible = false;
    }
  }

  function resize(nextAspect) {
    camera.aspect = nextAspect;
    camera.updateProjectionMatrix();
  }

  return { scene, camera, setWeapon, onFire, update, resize };
}
