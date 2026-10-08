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
// 페인트볼 건 전용 — 밀리터리 총들과 달리 스포츠 용구답게 짙은 초록 바디 + 페인트볼을
// 채워 넣는 노란 호퍼로 눈에 띄게 구분한다("페인트를 쏘는 총", 사용자 확정).
const PAINT_BODY = new THREE.MeshStandardMaterial({ color: 0x2a6b4a, roughness: 0.5 });
const PAINT_HOPPER = new THREE.MeshStandardMaterial({ color: 0xffcc00, roughness: 0.35, metalness: 0.1 });
const PAINT_TANK = new THREE.MeshStandardMaterial({ color: 0x8a8f94, roughness: 0.3, metalness: 0.6 });
// 돌격소총의 "AK47" 스킨 전용 — 금속·플라스틱뿐인 다른 총들과 달리 목재 개머리판/
// 핸드가드/그립으로 실루엣부터 구분한다.
const WOOD = new THREE.MeshStandardMaterial({ color: 0x7a4a25, roughness: 0.7 });

function box(w, h, d, mat, x = 0, y = 0, z = 0) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  mesh.position.set(x, y, z);
  return mesh;
}

// 총을 쥔 손 + 소매. 총만 떠 있으면 "들고 있는 게 없다"는 느낌이 그대로라서 손을 붙인다.
// userData.isHand는 무기 상점 미리보기(src/weaponPreview.js)가 "손은 빼고 무기만" 보여줄 때
// 떼어낼 대상을 찾는 표식이다 — 1인칭에서는 손이 있어야 자연스럽지만, 상점에서 무기 생김새를
// 볼 때는 손·소매가 총을 가린다.
function makeHand(x, y, z, rotX = 0) {
  const hand = new THREE.Group();
  hand.userData.isHand = true;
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

// 돌격소총의 "AK47" 스킨(0. 설계/7. 경제 시스템.md "스킨") — 금속·플라스틱뿐인 기본
// 돌격소총과 달리 목재 개머리판/핸드가드/그립으로 한눈에 구분되고, 아래로 갈수록 앞으로
// 휘는 바나나 탄창과 짧은 원기둥 앞가늠쇠로 AK 특유의 실루엣을 살렸다.
function makeAK47() {
  const g = new THREE.Group();
  g.add(box(0.085, 0.1, 0.42, METAL, 0, 0, -0.08)); // 리시버(몸통)
  g.add(box(0.04, 0.04, 0.34, DARK, 0, -0.005, -0.42)); // 총열

  g.add(box(0.06, 0.05, 0.18, WOOD, 0, -0.025, -0.3)); // 목재 핸드가드
  g.add(box(0.065, 0.09, 0.24, WOOD, 0, 0, 0.28)); // 목재 개머리판
  const grip = box(0.05, 0.13, 0.06, WOOD, 0, -0.09, 0.08);
  grip.rotation.x = 0.35;
  g.add(grip); // 목재 피스톨 그립

  // 바나나 탄창 — 곡선 지오메트리 대신 아래로 갈수록 앞으로 기운 조각을 이어붙여 특유의
  // 굽은 실루엣을 낸다. reload 애니메이션이 이 그룹째로 빠졌다 꽂힌다(makeRifle과 동일).
  const mag = new THREE.Group();
  mag.add(box(0.045, 0.15, 0.06, DARK, 0, -0.1, 0.0));
  const magCurve = box(0.04, 0.13, 0.055, DARK, 0, -0.21, 0.08);
  magCurve.rotation.x = -0.55;
  mag.add(magCurve);
  g.add(mag);

  const frontSight = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.014, 0.07, 6), DARK);
  frontSight.position.set(0, 0.065, -0.58);
  g.add(frontSight); // AK 특유의 짧은 원기둥 앞가늠쇠

  g.add(makeHand(0, -0.1, 0.08, 0.3)); // 방아쇠 손
  g.add(makeHand(0, -0.05, -0.3, 0.12)); // 핸드가드 잡은 손
  return { group: g, muzzleZ: -0.6, mag };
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

// 돌격소총보다 총열·개머리판이 길고, 위에 큰 스코프(원통+앞뒤 렌즈)가 얹혀 있어
// "저격총"이라는 걸 생김새로 알 수 있게 한다(문서상 스나이퍼는 조준 배율이 가장 강하다 —
// 0. 설계/5. 아이템/총기류/0. 무기 개요.md "조준(스코프) 확정"). 실제 조준 시 화면
// 시야각이 좁아지는 연출은 main.js의 updateAim이 따로 담당하고, 여기 스코프는 손에 든
// 총의 생김새일 뿐이다.
function makeSniper() {
  const g = new THREE.Group();
  g.add(box(0.075, 0.095, 0.42, METAL, 0, 0, -0.1)); // 몸통 (돌격소총보다 길다)
  g.add(box(0.03, 0.03, 0.5, DARK, 0, -0.005, -0.56)); // 길고 얇은 총열
  g.add(box(0.045, 0.045, 0.06, DARK, 0, -0.005, -0.79)); // 소염기(머즐브레이크)

  const lensMat = new THREE.MeshStandardMaterial({ color: 0x224466, roughness: 0.2, metalness: 0.6 });
  const scopeTube = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.26, 10), DARK);
  scopeTube.rotation.x = Math.PI / 2;
  scopeTube.position.set(0, 0.095, -0.16);
  g.add(scopeTube); // 스코프 몸통
  const lensFront = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.02, 10), lensMat);
  lensFront.rotation.x = Math.PI / 2;
  lensFront.position.set(0, 0.095, -0.29);
  g.add(lensFront); // 대물렌즈(앞)
  const lensBack = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.02, 10), lensMat);
  lensBack.rotation.x = Math.PI / 2;
  lensBack.position.set(0, 0.095, -0.03);
  g.add(lensBack); // 대안렌즈(뒤, 눈에 가까운 쪽)
  g.add(box(0.02, 0.035, 0.03, DARK, 0, 0.055, -0.1)); // 스코프 마운트

  const mag = box(0.05, 0.16, 0.075, MAG_COL, 0, -0.13, 0.05);
  mag.rotation.x = -0.1;
  g.add(mag);
  const grip = box(0.06, 0.15, 0.08, DARK, 0, -0.12, 0.2);
  grip.rotation.x = 0.3;
  g.add(grip);
  g.add(box(0.07, 0.09, 0.24, DARK, 0, 0, 0.34)); // 개머리판 (돌격소총보다 길다, 볼받침용)
  g.add(makeHand(0, -0.11, 0.2, 0.3)); // 방아쇠 손
  g.add(makeHand(0, -0.06, -0.36, 0.08)); // 총열 받친 손 (스코프 밑, 더 멀리 뻗는다)
  return { group: g, muzzleZ: -0.79, mag };
}

// "페인트를 쏘는 총"(사용자 확정) — 밀리터리 소총과 헷갈리지 않도록 통통한 초록 바디에,
// 페인트볼을 위에서 채워 넣는 노란 호퍼(깔때기)와 그립 뒤로 늘어진 은색 CO2 탱크로
// 한눈에 페인트볼 마커임을 알 수 있게 한다. 호퍼는 낱개 페인트볼을 중력으로 흘려보내는
// 구조라 탈부착식 탄창이 아니다 — 그래서 다른 총들과 달리 mag(재장전 애니메이션용 부품)을
// 두지 않는다(화염방사기와 같은 이유).
function makePaintballGun() {
  const g = new THREE.Group();
  g.add(box(0.09, 0.11, 0.34, PAINT_BODY, 0, 0, -0.08)); // 몸통 — 군용 총보다 통통한 박스형
  g.add(box(0.05, 0.05, 0.28, DARK, 0, -0.005, -0.4)); // 총열

  const hopper = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.05, 0.14, 10), PAINT_HOPPER);
  hopper.position.set(0, 0.13, -0.05);
  g.add(hopper); // 호퍼 — 페인트볼 마커의 가장 상징적인 부분이라 노란색으로 눈에 띄게 한다
  const hopperLid = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.02, 10), DARK);
  hopperLid.position.set(0, 0.21, -0.05);
  g.add(hopperLid);

  const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.22, 10), PAINT_TANK);
  tank.rotation.x = 0.15;
  tank.position.set(0, -0.19, 0.14);
  g.add(tank); // CO2 탱크 — 실제 페인트볼 마커의 가스통 위치를 흉내낸다

  g.add(box(0.045, 0.04, 0.03, DARK, 0, 0.065, -0.24)); // 가늠쇠
  const grip = box(0.06, 0.15, 0.08, DARK, 0, -0.1, 0.06);
  grip.rotation.x = 0.3;
  g.add(grip);
  g.add(makeHand(0, -0.09, 0.06, 0.3)); // 방아쇠 손
  g.add(makeHand(0, -0.07, -0.26, 0.1)); // 총열 받친 손
  return { group: g, muzzleZ: -0.54 };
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

// "스프레이" — 트리거 한 번에 4발이 한꺼번에 나가는 2번 슬롯 보조무기(0. 설계/5. 아이템/
// 총기류/2. 2번 슬롯 (보조무기).md "한번에 발사되는 발의 수:4발"). 이름처럼 "흩뿌리는"
// 느낌을 주려고 톱아웃(sawed-off) 샷건 모양으로 만들었다 — 가늘고 긴 핸드건류 슬라이드와
// 달리 짧고 뭉툭한 몸통에 굵은 단일 총열 하나를 준다(처음엔 총열 두 개짜리로 만들었는데
// "홀이 두 개는 아니다" 피드백으로 하나로 합쳤다). 탈부착식 탄창이 아니라 mag 부품을
// 안 둔다(호퍼가 있는 페인트볼 건·자동회복인 화염방사기와 같은 이유 — 재장전은
// applyReloadPartAnim의 기본 "살짝 숙였다 드는" 동작만 탄다).
function makeSpray() {
  const g = new THREE.Group();
  g.add(box(0.13, 0.1, 0.16, METAL, 0, 0, -0.05)); // 뭉툭한 몸통
  g.add(box(0.07, 0.07, 0.24, DARK, 0, 0.01, -0.19)); // 굵은 단일 총열
  g.add(box(0.09, 0.02, 0.03, DARK, 0, 0.045, -0.08)); // 총열 밴드
  const grip = box(0.07, 0.16, 0.09, DARK, 0, -0.14, 0.06);
  grip.rotation.x = 0.3;
  g.add(grip);
  g.add(makeHand(0, -0.1, 0.07, 0.3));
  return { group: g, muzzleZ: -0.31 };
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

// "총 탄창 150발·1발당 딜레이 0.1초"라는 문서 그대로 압도적 지속딜을 자랑하는 무기라,
// 개틀링(여러 총열이 원통형으로 둘러싼) 실루엣으로 한눈에 다른 총들과 구분되게 했다.
// 무거운 무기답게 양손으로 받쳐 들고, 옆에 붙은 탄약통을 mag 삼아 재장전 애니메이션에 쓴다.
function makeMinigun() {
  const g = new THREE.Group();
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.12, 8), DARK);
  hub.rotation.x = -Math.PI / 2; // 실린더 축(Y)을 앞쪽(-Z)으로 눕힌다
  hub.position.set(0, 0.02, -0.28);
  g.add(hub);

  // 여섯 총열을 hub 둘레에 원형으로 둘러 개틀링 실루엣을 만든다.
  const barrelCount = 6;
  const barrelRadius = 0.045;
  for (let i = 0; i < barrelCount; i++) {
    const angle = (i / barrelCount) * Math.PI * 2;
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.42, 8), METAL);
    barrel.rotation.x = -Math.PI / 2;
    barrel.position.set(
      Math.cos(angle) * barrelRadius,
      0.02 + Math.sin(angle) * barrelRadius,
      -0.48,
    );
    g.add(barrel);
  }

  g.add(box(0.13, 0.14, 0.22, DARK, 0, -0.01, -0.05)); // 몸통
  const ammoBox = box(0.14, 0.12, 0.1, MAG_COL, -0.11, -0.09, 0.03); // 옆에 붙은 탄약통
  g.add(ammoBox);
  const grip = box(0.06, 0.16, 0.08, DARK, 0, -0.15, 0.09);
  grip.rotation.x = 0.25;
  g.add(grip);
  g.add(makeHand(0, -0.1, 0.1, 0.28)); // 방아쇠 손
  g.add(makeHand(0.12, -0.06, -0.1, 0.1)); // 무거운 총열을 받친 손
  return { group: g, muzzleZ: -0.68, mag: ammoBox };
}

// 산탄총(현질 전용 무기, 사용자 확정 — 현금 7,500원으로만 산다) — 펌프액션 실루엣: 두꺼운
// 총열 아래 원통형 튜브 탄창, 목재 펌프 손잡이(WOOD, AK47 스킨과 같은 재질 재사용)와
// 목재 개머리판으로 다른 1번 슬롯 총들과 뚜렷이 구분한다. 근접할수록 세지는 무기라는
// 컨셉에 맞게 다른 총보다 짧고 뭉툭하게 잡는다.
function makeShotgun() {
  const g = new THREE.Group();
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.46, 8), METAL);
  barrel.rotation.x = -Math.PI / 2;
  barrel.position.set(0, 0.03, -0.32);
  g.add(barrel); // 총열 — 산탄총다운 굵기를 주려고 다른 총열보다 두껍다

  const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.38, 8), DARK);
  tube.rotation.x = -Math.PI / 2;
  tube.position.set(0, -0.025, -0.3);
  g.add(tube); // 총열 밑 튜브형 탄창

  const pump = box(0.075, 0.07, 0.14, WOOD, 0, -0.025, -0.22);
  g.add(pump); // 목재 펌프 손잡이 — 당겨서 재장전하는 부분
  g.add(box(0.09, 0.1, 0.2, DARK, 0, 0, -0.03)); // 리시버(몸통)
  g.add(box(0.07, 0.09, 0.22, WOOD, 0, -0.02, 0.21)); // 목재 개머리판
  const grip = box(0.06, 0.15, 0.08, DARK, 0, -0.12, 0.1);
  grip.rotation.x = 0.3;
  g.add(grip);
  g.add(makeHand(0, -0.1, 0.1, 0.3)); // 방아쇠 손
  g.add(makeHand(0, -0.07, -0.22, 0.05)); // 펌프 쥔 손
  return { group: g, muzzleZ: -0.55, pump };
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

// "이동속도가 빨라지는" 근접 무기(0. 설계/5. 아이템/총기류/3. 3번 슬롯 (유틸리티).md) —
// 가늘고 긴 칼날 + 손잡이를 쥔 손으로, 뭉툭한 주먹과 뚜렷이 구분되는 실루엣을 준다. 앞으로
// 곧게 뻗은 찌르기 자세를 기본 포즈로 잡았다 — 문서상 핵심이 "앞/뒤 찌르기"이기 때문이다.
function makeKnife() {
  const g = new THREE.Group();
  const bladeMat = new THREE.MeshStandardMaterial({ color: 0xc7ccd1, roughness: 0.25, metalness: 0.8 });

  const blade = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.32, 6), bladeMat);
  blade.rotation.x = -Math.PI / 2; // 뾰족한 끝이 카메라 반대쪽(-Z)을 향하게 눕힌다
  blade.position.set(0, -0.01, -0.22);
  g.add(blade);

  g.add(box(0.035, 0.05, 0.02, DARK, 0, -0.01, -0.03)); // 날밑(가드)
  g.add(box(0.026, 0.026, 0.11, DARK, 0, -0.01, 0.06)); // 손잡이
  g.add(makeHand(0, -0.04, 0.12, 0.18)); // 칼자루를 쥔 손

  return { group: g, muzzleZ: null }; // 근접 무기라 총구 화염 없음
}

// "위로 올라가는데 쓰는 이동기 무기"(0. 설계/5. 아이템/총기류/3. 3번 슬롯 (유틸리티).md
// "낫") — 긴 검은 자루 + 크게 휘어 감기는 낫날로 "사신이 쓰는 낫"(사용자 확정) 실루엣을
// 준다. 처음엔 TorusGeometry의 둥근 호를 그대로 썼는데, 토러스는 끝이 둥글게 뭉툭해질
// 수밖에 없어서("둥굴게 말고 끝은 날카롭게" 피드백) 카람빗과 같은 Shape+Extrude 방식으로
// 바꿨다 — 바깥쪽(날) 곡선과 안쪽(등) 곡선이 한 점에서 만나 각을 이루게 그려서 끝이
// 자동으로 뾰족해지게 했다(토러스처럼 원형 단면이 감싸며 뭉툭해지는 일이 없다). 카람빗과
// 달리 안쪽을 채우지 않고 얇은 띠로 남긴다 — 낫날은 실제로 얇기 때문이다.
function makeScythe() {
  const g = new THREE.Group();
  const shaftMat = new THREE.MeshStandardMaterial({ color: 0x1c1c1c, roughness: 0.7 });
  const bladeMat = new THREE.MeshStandardMaterial({ color: 0xc4c9cf, roughness: 0.25, metalness: 0.8 });

  // 긴 자루 — 손 쪽(카메라 가까이)에서 앞으로 곧게 뻗는다.
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.02, 0.6, 8), shaftMat);
  shaft.rotation.x = -Math.PI / 2; // 실린더 기본 축(Y)을 앞쪽(-Z)으로 눕힌다(칼날과 같은 방식)
  shaft.position.set(0, -0.02, -0.22);
  g.add(shaft);

  // 낫날 — 자루 끝에서 크게 부풀며 휘어나가다 뾰족한 끝점(0.34, -0.42)에서 각을 이루고,
  // 얇은 두께로 안쪽 곡선을 따라 밑동까지 되돌아온다.
  const bladeShape = new THREE.Shape();
  bladeShape.moveTo(0, 0.02);
  bladeShape.quadraticCurveTo(0.2, 0.12, 0.42, -0.06); // 바깥쪽(날) 곡선
  bladeShape.quadraticCurveTo(0.5, -0.22, 0.34, -0.42); // 계속 휘어 뾰족한 끝점까지
  bladeShape.quadraticCurveTo(0.2, -0.3, 0.1, -0.14); // 안쪽(등) 곡선 — 얇은 두께로 되돌아온다
  bladeShape.quadraticCurveTo(0.04, -0.05, 0, -0.03);
  bladeShape.lineTo(0, 0.02); // 밑동에서 닫는다
  const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, { depth: 0.012, bevelEnabled: false });
  bladeGeo.translate(0, 0, -0.006); // 두께 방향으로 중앙 정렬
  const blade = new THREE.Mesh(bladeGeo, bladeMat);
  blade.rotation.z = -0.3; // 자루 축에 비스듬히 붙는 각도
  blade.position.set(-0.05, 0.05, -0.5); // 자루 끝
  g.add(blade);

  g.add(makeHand(0, -0.07, 0.1, 0.08)); // 자루를 쥔 손
  return { group: g, muzzleZ: null }; // 근접 무기라 총구 화염 없음
}

// 칼의 "카람빗" 스킨(0. 설계/7. 경제 시스템.md "스킨") — 곧은 칼날 대신 안쪽으로 굽은
// 갈고리 모양 날과 손잡이 끝 손가락 고리로 한눈에 카람빗임을 알아보게 한다. 스킨은 스탯에
// 영향을 주지 않는 순수 겉모습 교체라, 이 모델도 makeKnife처럼 muzzleZ 없이 근접무기로
// 취급된다 — models 맵에는 무기 id(knife)가 아니라 스킨 id(karambit)로 등록해서, 장착
// 중일 때만 setWeapon이 이 모델을 대신 골라 쓴다.
function makeKarambit() {
  const g = new THREE.Group();
  const bladeMat = new THREE.MeshStandardMaterial({ color: 0xb0b6bd, roughness: 0.2, metalness: 0.85 });

  // 굽은 날 — 2D 윤곽을 그려 채운 뒤 압출(extrude)로 두께를 주는 방식이다. 바깥쪽(날)
  // 곡선만 그리고 뾰족한 끝에서 손잡이로 곧장 되돌아와 닫기 때문에, 갈고리가 감싸는
  // 오목한 안쪽 공간까지 전부 채워진 두툼한 쐐기 모양이 된다(아래 주석 참고).
  const bladeShape = new THREE.Shape();
  // 여태까지는 바깥쪽(날) 곡선과 안쪽(등) 곡선을 따로 그려 그 사이 좁은 띠만 채운
  // "가느다란 크레센트"였다 — 폭을 아무리 넓혀도 결국 얇은 갈고리 자체로만 보였다
  // ("너무 갈고리 같잖아" 피드백). 안쪽 곡선을 아예 그리지 않고, 뾰족한 끝에서 손잡이
  // 쪽으로 곧장 되돌아오게 해서 갈고리가 감싸는 오목한 안쪽 공간까지 통째로 채운
  // 두툼한 쐐기 모양으로 바꿨다("원래 있던 부분 말고 없던 부분을 채워달라" 피드백).
  bladeShape.moveTo(0, 0.03); // 손잡이 쪽 — 중심에 가깝게 좁게 시작
  bladeShape.quadraticCurveTo(0.12, 0.09, 0.2, 0.05); // 바깥쪽(날) 곡선 — 밖으로 부풀며 나간다
  bladeShape.quadraticCurveTo(0.27, 0.02, 0.25, -0.09);
  bladeShape.quadraticCurveTo(0.23, -0.17, 0.1, -0.16); // 굽어 들어와 뾰족한 촉
  bladeShape.lineTo(0, -0.03); // 끝에서 손잡이 쪽으로 곧장 되돌아온다 — 오목한 안쪽을 통째로 채운다
  bladeShape.lineTo(0, 0.03); // 손잡이 쪽에서 닫는다
  const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, { depth: 0.012, bevelEnabled: false });
  bladeGeo.translate(0, 0, -0.006); // 두께 방향으로 중앙 정렬
  const blade = new THREE.Mesh(bladeGeo, bladeMat);
  blade.rotation.y = Math.PI / 2; // 로컬 X(날 방향)를 월드 -Z(앞쪽)로, 두께(로컬 Z)를 월드 X로 돌린다
  blade.position.set(0, 0, -0.03);
  g.add(blade);

  g.add(box(0.024, 0.03, 0.1, DARK, 0, -0.01, 0.06)); // 손잡이 — 곧은 칼보다 짧고 두툼하다
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.008, 8, 14), DARK);
  ring.position.set(0, -0.01, 0.13);
  g.add(ring); // 손잡이 끝 손가락 고리 — 카람빗을 한눈에 알아보게 하는 핵심 실루엣

  g.add(makeHand(0, -0.04, 0.1, 0.18));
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

// "이동속도를 +15로 만들어 준다"(0. 설계/5. 아이템/총기류/3. 3번 슬롯 (유틸리티).md
// "워혼") — 입에 대고 부는 굽은 뿔피리 모양으로 총·칼과 뚜렷이 구분되는 실루엣을 준다.
// 카람빗처럼 Shape+Extrude로 정확한 2D 윤곽을 그리는 대신, 지점 몇 개만 찍으면 나머지는
// three.js가 매끈하게 이어주는 CatmullRomCurve3 + TubeGeometry를 썼다 — 좌표를 일일이
// 맞대응시켜야 하는 방식보다 다루기 쉽고 예측한 대로 나온다.
function makeWarhorn() {
  const g = new THREE.Group();
  const hornMat = new THREE.MeshStandardMaterial({ color: 0xb8862f, roughness: 0.35, metalness: 0.75 });
  const bandMat = new THREE.MeshStandardMaterial({ color: 0x4a3520, roughness: 0.8 });

  // 손에 쥔 마우스피스 쪽(p0)에서 시작해 위·앞으로 둥글게 말아 올라가 나팔(p3)로 벌어진다.
  const p0 = new THREE.Vector3(0, -0.03, 0.10);
  const p1 = new THREE.Vector3(0, 0.02, -0.05);
  const p2 = new THREE.Vector3(0, 0.10, -0.20);
  const p3 = new THREE.Vector3(0, 0.14, -0.32);
  const curve = new THREE.CatmullRomCurve3([p0, p1, p2, p3]);

  const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.026, 10, false), hornMat);
  g.add(tube);

  // 가죽으로 감은 손잡이 띠 — 곡선을 감싸도록 접선 방향에 맞춰 돌린다.
  const bandT = 0.22;
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.033, 0.012, 8, 14), bandMat);
  band.position.copy(curve.getPointAt(bandT));
  band.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), curve.getTangentAt(bandT));
  g.add(band);

  // 나팔처럼 벌어지는 끝부분 — 좁은 쪽이 관에 이어지고 넓은 쪽이 곡선 접선 방향으로 더 나간다.
  const bellDir = curve.getTangentAt(1);
  const bellLen = 0.09;
  const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.03, bellLen, 14, 1, true), hornMat);
  bell.position.copy(p3).addScaledVector(bellDir, bellLen / 2);
  bell.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), bellDir);
  g.add(bell);

  g.add(makeHand(0, -0.06, 0.09, 0.1)); // 마우스피스 쪽을 쥔 손
  return { group: g, muzzleZ: null }; // 총이 아니라 총구 화염 없음
}

// "점프력을 더 올려준다"(0. 설계/5. 아이템/총기류/3. 3번 슬롯 (유틸리티).md "스프링") —
// 감긴 코일 자체의 실루엣으로 한눈에 알아볼 수 있게, 워혼과 같은 CatmullRomCurve3 +
// TubeGeometry 기법을 나선형 점 목록으로 확장해 썼다. 총구 방향(-Z)을 코일이 감기는
// 축으로 그대로 써서 별도 회전 없이 앞을 향한다. 파란색(사용자 확정)이고, 끝(먼 쪽)의
// 뚜껑은 뺐다(사용자 확정) — 코일이 그대로 열려 있는 채로 끝난다. 손잡이 쪽 캡만 남아
// 코일이 손에서 시작되는 지점을 잡아 준다.
function makeSpring() {
  const g = new THREE.Group();
  const springMat = new THREE.MeshStandardMaterial({ color: 0x2f6fe0, roughness: 0.3, metalness: 0.85 });

  const turns = 4;
  const r = 0.045;
  const length = 0.22;
  const steps = turns * 10;
  const points = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const angle = t * turns * Math.PI * 2;
    points.push(new THREE.Vector3(Math.cos(angle) * r, Math.sin(angle) * r, -0.08 - t * length));
  }
  const coil = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), steps, 0.012, 8, false), springMat);
  g.add(coil);

  const backCap = new THREE.Mesh(new THREE.CylinderGeometry(r + 0.015, r + 0.015, 0.02, 14), springMat);
  backCap.rotation.x = Math.PI / 2;
  backCap.position.set(0, 0, -0.08);
  g.add(backCap);

  g.add(makeHand(0, -0.03, -0.02, 0.12)); // 뒤쪽 캡 근처를 쥔 손
  return { group: g, muzzleZ: null }; // 근접/이동기 무기라 총구 화염 없음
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

// 무기 id(스킨 id 포함) → 그 무기 모델을 새로 만드는 함수. 1인칭 뷰모델(createViewmodel)과
// 무기 상점의 3D 미리보기(src/weaponPreview.js)가 같은 맵을 읽어 각자 자기 씬에 쓸 인스턴스를
// 따로 만든다 — three.js 객체 하나를 두 씬이 공유할 수 없어서(부모가 하나뿐이다) 인스턴스가
// 아니라 "만드는 법"을 공유한다. 덕분에 상점에서 본 생김새가 실제로 손에 드는 생김새와 늘 같다.
//
// 수류탄은 아직 전용 3D 모델이 없어 주먹 모델을 대체로 쓴다 — 전용 모델은 추후 교체 대상이다.
// 나머지 총은 각자 생김새로 뭘 하는 무기인지 알 수 있는 전용 모델을 만들었다.
export const WEAPON_MODEL_BUILDERS = {
  assaultRifle: makeRifle,
  burstRifle: makeBurstRifle,
  sniper: makeSniper,
  paintballGun: makePaintballGun,
  handgun: makeHandgun,
  spray: makeSpray,
  rpg: makeRPG,
  flamethrower: makeFlamethrower,
  minigun: makeMinigun,
  shotgun: makeShotgun,
  strongGun: makeStrongGun,
  doubleHandgun: makeDoubleHandgun,
  fist: makeFist,
  knife: makeKnife,
  scythe: makeScythe,
  medkit: makeMedkit,
  warhorn: makeWarhorn,
  spring: makeSpring,
  grenade: makeFist,
  karambit: makeKarambit, // 칼의 "카람빗" 스킨 — 스킨 id로 등록해 setWeapon이 골라 쓴다
  ak47: makeAK47, // 돌격소총의 "AK47" 스킨 — 마찬가지로 스킨 id로 등록한다
};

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

  const models = {};
  for (const [id, build] of Object.entries(WEAPON_MODEL_BUILDERS)) models[id] = build();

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

  // skinId가 있고(장착된 스킨) 그 스킨의 모델이 있으면 무기 기본 모델 대신 그걸 쓴다
  // (0. 설계/7. 경제 시스템.md "스킨" — src/profile.js의 equippedSkinFor가 넘겨준다).
  function setWeapon(def, skinId) {
    for (const m of Object.values(models)) m.group.visible = false;
    current = (skinId && models[skinId]) || models[def.id] || models.fist;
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
