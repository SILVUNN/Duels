// 3인칭 사람형 모델 — bot.js(연습 봇)와 remotePlayer.js(1v1/2v2/3v3 상대·팀원)가 공유한다.
//
// 히트박스(hittables)는 **몸통 캡슐 + 머리 구 2개뿐**이고, 그 둘의 크기·위치는 이 파일을
// 다시 쓰기 전과 **한 치도 같다** — 데미지 판정 코드를 전혀 건드리지 않기 위한 설계
// 결정이다(0. 설계/1. 캐릭터.md 참고). 달라진 건 그 둘을 `visible = false`로 숨기고,
// 사람처럼 생긴 몸을 그 위에 따로 그린다는 것뿐이다.
//
// 숨겨도 판정이 그대로인 근거: three.js의 Raycaster는 `intersectObjects`에 넘긴 메시의
// visible을 보지 않는다(three 0.169.0으로 직접 확인했다 — 숨긴 캡슐도 적중 1). main.js의
// hitscan도 `alive`인 적의 hittables 배열을 직접 넘기므로, 보이지 않는 히트박스가 그대로
// 맞는다. 죽은 적은 애초에 배열에서 빠진다.
//
// ## 걷기/뛰기 애니메이션 (사용자 요청)
//
// "인게임에서 걷는(뛰는) 에니메이션 추가해주고, 적이 볼수 있게", "뭔가 더 사람같게".
//
// 예전에는 팔다리가 **이동과 무관하게 항상 같은 속도로** 흔들렸다(서 있어도 흔들렸다).
// 지금은 **실제로 움직인 거리**에서 속도를 뽑아 그걸로 걸음을 만든다 — 멈추면 걸음도
// 멈추고, 빠를수록 보폭과 박자가 커진다.
//
// 네트워크를 건드리지 않은 이유: 위치는 이미 15Hz로 동기화되고 있다(remotePlayer.js). 그
// 위치의 프레임당 변화량으로 속도를 재면, 상대 화면에서도 내가 걷는 모습이 그대로 보인다
// — "적이 볼수 있게"가 프로토콜 추가 없이 충족된다. 봇(bot.js)도 같은 코드로 움직인다.
//
// ## 총을 쥐는 방식 (사용자 요청 — "총 좀 똑바로 잡게 해줘")
//
// 예전 총은 몸 옆 고정 좌표에 **떠 있었고**, 팔은 그와 무관하게 아래로 늘어뜨린 채
// 흔들렸다. 지금은 총을 가슴(chest)에 "들고 있는 자세"로 붙이고, **손을 총의 자식으로**
// 둬서 손잡이·핸드가드에 정확히 올려놓는다. 팔 뼈대는 어깨→팔꿈치→손을 **그때그때 이어
// 붙여**(limbBetween) 만든다 — 각도를 손으로 맞추면 총 위치를 조금만 바꿔도 손이 총에서
// 떨어지는데, 이 방식은 총을 어디에 두든 팔이 알아서 따라간다.
//
// 그래서 걸을 때 팔은 자유롭게 흔들리지 않는다 — 소총을 두 손으로 쥔 사람은 실제로도
// 팔을 흔들지 않는다. 대신 다리가 걷고, 상체가 아주 조금 반대로 비틀린다.

import * as THREE from "three";
import { CHARACTER } from "./config.js";

// 평속(월드 단위/초) — 보폭·박자를 이 속도 기준으로 정규화한다. 이 속도로 걸을 때
// gaitCycle이 1이 되고, 슬라이딩·대쉬처럼 더 빠를 때는 1을 넘는다.
const WALK_SPEED = CHARACTER.moveSpeed * CHARACTER.moveSpeedScale;

// ── 뼈대 치수 (월드 스케일: 눈높이 6, 전신 6.8) ──────────────────────────
// 사람 비율(다리 ≈ 키의 48%, 머리 ≈ 13%)에 맞춰 바닥부터 쌓는다. 예전 모델은 다리
// 캡슐이 바닥을 뚫고 y < 0 까지 내려가 있었다.
const ANKLE_Y = 0.42;
const KNEE_Y = 1.75;
const HIP_Y = 3.05;
const SHOULDER_Y = 4.78;
const THIGH_LEN = HIP_Y - KNEE_Y;
const SHIN_LEN = KNEE_Y - ANKLE_Y;

const _dir = new THREE.Vector3();
const _mid = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);

// 두 점을 잇는 캡슐 하나 — 팔(어깨→팔꿈치→손)처럼 "끝점이 정해진" 부위를 만든다.
// 길이와 방향을 점에서 바로 뽑으므로, 끝점을 옮기면 부위가 알아서 따라 늘어난다.
// 캐릭터를 만들 때 한 번만 부르므로 모듈 공용 임시 벡터를 써도 안전하다.
function limbBetween(a, b, radius, mat) {
  _dir.subVectors(b, a);
  const len = _dir.length();
  const mesh = new THREE.Mesh(new THREE.CapsuleGeometry(radius, Math.max(0.01, len), 4, 10), mat);
  mesh.position.copy(_mid.addVectors(a, b).multiplyScalar(0.5));
  // 캡슐은 +Y로 서 있으므로, +Y를 a→b 방향으로 돌린다. 두 점이 겹쳐 방향을 못 구하는
  // 경우(길이 0)는 회전을 그냥 두고 넘어간다 — normalize()가 NaN을 만들기 때문이다.
  if (len > 1e-6) mesh.quaternion.setFromUnitVectors(_up, _dir.normalize());
  return mesh;
}

export function createHumanoidBody({ bodyColor, headColor = 0xffcc99, gunColor = 0x2a2e34 }) {
  const group = new THREE.Group();

  // ── 히트박스 (예전과 완전히 같은 치수·위치, 보이지만 않는다) ──────────
  const bodyRadius = CHARACTER.radius * 0.6;
  const bodyHeight = CHARACTER.eyeHeight - 2;
  const bodyMesh = new THREE.Mesh(
    new THREE.CapsuleGeometry(bodyRadius, bodyHeight, 4, 8),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  bodyMesh.position.y = bodyHeight / 2 + bodyRadius;
  bodyMesh.userData.hitType = "body";
  bodyMesh.visible = false;
  group.add(bodyMesh);

  const headMesh = new THREE.Mesh(
    new THREE.SphereGeometry(CHARACTER.radius * 0.7, 8, 8),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  headMesh.position.y = CHARACTER.eyeHeight - 0.4;
  headMesh.userData.hitType = "head";
  headMesh.visible = false;
  group.add(headMesh);

  // ── 재질 ──────────────────────────────────────────────────────────────
  // 팀 색(bodyColor)은 상의에만 쓰고, 바지·장비·장갑은 그 색을 어둡게 깐 파생색으로
  // 둔다 — 전신이 한 색이면 멀리서 색덩어리로만 보여 사람으로 안 읽힌다.
  const base = new THREE.Color(bodyColor);
  const SUIT = new THREE.MeshStandardMaterial({ color: base, roughness: 0.78, metalness: 0.06 });
  const PANTS = new THREE.MeshStandardMaterial({
    color: base.clone().multiplyScalar(0.52), roughness: 0.85, metalness: 0.05,
  });
  const VEST = new THREE.MeshStandardMaterial({
    color: base.clone().multiplyScalar(0.34), roughness: 0.68, metalness: 0.18,
  });
  const GEAR = new THREE.MeshStandardMaterial({ color: 0x1d2024, roughness: 0.72, metalness: 0.22 });
  const SKIN = new THREE.MeshStandardMaterial({ color: headColor, roughness: 0.62, metalness: 0.03 });
  const VISOR = new THREE.MeshStandardMaterial({
    color: 0x10141a, roughness: 0.25, metalness: 0.55, emissive: 0x16222e, emissiveIntensity: 0.5,
  });

  // ── 애니메이션 리그 ───────────────────────────────────────────────────
  // 걸을 때의 상하 바운스는 이 그룹에만 준다 — 히트박스(bodyMesh/headMesh)는 group에
  // 직접 붙어 있어 전혀 흔들리지 않는다. 판정이 보이는 모습에 따라 움직이면 안 된다.
  const rig = new THREE.Group();
  group.add(rig);

  // 상체 — 골반 높이에 피벗을 둬서 뛸 때 앞으로 숙일 수 있다.
  const chest = new THREE.Group();
  chest.position.y = HIP_Y;
  rig.add(chest);

  // 골반.
  chest.add(new THREE.Mesh(new THREE.CapsuleGeometry(0.72, 0.34, 4, 12), PANTS));

  // 몸통 — 아래로 갈수록 좁아지게 두 겹으로 쌓아 "허리"를 만든다.
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.82, 0.66, 1.5, 14), SUIT);
  torso.position.y = 0.88;
  chest.add(torso);
  const upperChest = new THREE.Mesh(new THREE.CapsuleGeometry(0.84, 0.5, 4, 14), SUIT);
  upperChest.position.y = 1.6;
  chest.add(upperChest);

  // 방탄 조끼 — 몸통보다 조금 크게 덮어 장비를 갖춘 실루엣을 만든다.
  const vest = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.84, 1.15, 14), VEST);
  vest.position.y = 1.15;
  chest.add(vest);
  // 어깨 패드.
  for (const side of [-1, 1]) {
    const pad = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 8), VEST);
    pad.position.set(side * 0.78, SHOULDER_Y - HIP_Y - 0.08, 0);
    chest.add(pad);
  }
  // 가슴 탄창 주머니 두 개.
  for (const side of [-0.34, 0.34]) {
    const pouch = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.44, 0.26), GEAR);
    pouch.position.set(side, 1.08, -0.78);
    chest.add(pouch);
  }
  // 허리 벨트.
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.72, 0.22, 14), GEAR);
  belt.position.y = 0.2;
  chest.add(belt);

  // 목 + 머리 — 히트박스 머리는 숨겼으니 여기서 실제로 보이는 머리를 그린다.
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.34, 0.36, 10), SKIN);
  neck.position.y = SHOULDER_Y - HIP_Y + 0.12;
  chest.add(neck);

  const head = new THREE.Group();
  head.position.y = CHARACTER.eyeHeight - 0.4 - HIP_Y;
  chest.add(head);
  head.add(new THREE.Mesh(new THREE.SphereGeometry(0.96, 14, 12), SKIN));
  // 헬멧 — 위쪽 반구만 덮는다.
  const helmet = new THREE.Mesh(new THREE.SphereGeometry(1.04, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.58), VEST);
  helmet.position.y = 0.06;
  head.add(helmet);
  // 바이저 — 얼굴 앞을 가로지르는 띠. 어느 쪽이 앞인지 한눈에 보이게 한다.
  const visor = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.34, 0.3), VISOR);
  visor.position.set(0, 0.1, -0.78);
  head.add(visor);

  // ── 총 — 가슴에 "들고 있는 자세"로 붙인다 ────────────────────────────
  // 예전엔 group에 직접 붙은 고정 좌표(몸 옆 공중)였다. 지금은 chest의 자식이라 상체가
  // 숙여지면 총도 함께 숙여지고, 무엇보다 손이 이 총에 올라간다(아래 팔 조립).
  const gunMat = new THREE.MeshStandardMaterial({ color: gunColor, roughness: 0.75, metalness: 0.3 });
  const gunDark = new THREE.MeshStandardMaterial({ color: 0x15181c, roughness: 0.5, metalness: 0.5 });
  const gun = new THREE.Group();

  function gunPart(geo, mat, x, y, z, rotX = 0) {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    mesh.rotation.x = rotX;
    gun.add(mesh);
    return mesh;
  }

  gunPart(new THREE.BoxGeometry(0.44, 0.5, 1.1), gunMat, 0, 0, 0.1); // 리시버
  gunPart(new THREE.CylinderGeometry(0.11, 0.11, 1.0, 10), gunDark, 0, 0.04, -1.0, -Math.PI / 2); // 총열
  gunPart(new THREE.CylinderGeometry(0.17, 0.17, 0.32, 10), gunDark, 0, 0.04, -1.5, -Math.PI / 2); // 소염기
  gunPart(new THREE.BoxGeometry(0.36, 0.34, 0.8), gunMat, 0, 0.04, -0.9); // 핸드가드
  gunPart(new THREE.BoxGeometry(0.3, 0.7, 0.42), gunDark, 0, -0.45, 0.15, -0.12); // 탄창
  gunPart(new THREE.BoxGeometry(0.3, 0.6, 0.36), gunMat, 0, -0.4, 0.62, 0.3); // 그립
  gunPart(new THREE.BoxGeometry(0.36, 0.46, 0.8), gunMat, 0, -0.02, 1.1); // 개머리판
  gunPart(new THREE.BoxGeometry(0.18, 0.16, 0.6), gunDark, 0, 0.34, 0.0); // 조준경

  // 총을 쥔 자세: 오른쪽 가슴 앞, 수평, 총구가 캐릭터 정면(-Z). 살짝 안쪽으로 틀고
  // 총구를 아주 조금 내려 "경계 중" 자세로 둔다.
  gun.position.set(0.52, SHOULDER_Y - HIP_Y - 0.5, -0.62);
  gun.rotation.set(-0.06, 0.1, 0.04);
  chest.add(gun);

  // 손 — 총의 자식이라 손잡이·핸드가드에 **정확히** 올라간다. 총을 옮겨도 떨어지지 않는다.
  const rightHand = new THREE.Group();
  rightHand.position.set(0, -0.3, 0.6); // 그립
  gun.add(rightHand);
  rightHand.add(new THREE.Mesh(new THREE.SphereGeometry(0.26, 10, 8), GEAR));

  const leftHand = new THREE.Group();
  leftHand.position.set(0, -0.12, -0.92); // 핸드가드
  gun.add(leftHand);
  leftHand.add(new THREE.Mesh(new THREE.SphereGeometry(0.26, 10, 8), GEAR));

  // ── 팔 — 어깨에서 손까지 이어 붙인다 ─────────────────────────────────
  // 손 위치는 총이 정하므로, 각도를 손으로 맞추는 대신 어깨·팔꿈치·손을 잇는다.
  // 팔꿈치는 어깨와 손 사이에서 몸 바깥·뒤쪽으로 조금 밀어 "굽은 팔"로 보이게 한다.
  chest.updateMatrixWorld(true);
  const armRadius = 0.3;
  for (const [hand, side] of [[rightHand, 1], [leftHand, -1]]) {
    const shoulder = new THREE.Vector3(side * 0.74, SHOULDER_Y - HIP_Y - 0.1, 0);
    // 손의 위치를 chest 기준으로 가져온다(총의 회전까지 반영된 값이다).
    const handPos = hand.getWorldPosition(new THREE.Vector3());
    chest.worldToLocal(handPos);

    const elbow = shoulder.clone().lerp(handPos, 0.55);
    elbow.x += side * 0.42; // 몸 바깥으로
    elbow.y -= 0.46; // 아래로 — 팔꿈치가 처져야 사람처럼 보인다
    elbow.z += 0.3; // 뒤로

    chest.add(limbBetween(shoulder, elbow, armRadius, SUIT));
    chest.add(limbBetween(elbow, handPos, armRadius * 0.86, SUIT));
    // 팔꿈치 패드 — 두 캡슐이 만나는 자리가 비어 보이지 않게 덮는다.
    const padMesh = new THREE.Mesh(new THREE.SphereGeometry(armRadius * 1.05, 10, 8), VEST);
    padMesh.position.copy(elbow);
    chest.add(padMesh);
  }

  // ── 다리 — 움직이는 부위라 피벗 구조로 둔다 ───────────────────────────
  // 골반 → 허벅지 → 무릎 → 정강이 → 발목 → 발. rotation.x 양수가 앞(-Z)으로 흔드는
  // 방향이고, 무릎은 사람처럼 **뒤로만** 접힌다(음수).
  const legs = [];
  for (const side of [-1, 1]) {
    const hip = new THREE.Group();
    hip.position.set(side * 0.42, HIP_Y, 0);
    rig.add(hip);

    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.38, THIGH_LEN - 0.1, 4, 10), PANTS);
    thigh.position.y = -THIGH_LEN / 2;
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.y = -THIGH_LEN;
    hip.add(knee);
    knee.add(new THREE.Mesh(new THREE.SphereGeometry(0.34, 10, 8), PANTS));

    const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.31, SHIN_LEN - 0.1, 4, 10), PANTS);
    shin.position.y = -SHIN_LEN / 2;
    knee.add(shin);

    const ankle = new THREE.Group();
    ankle.position.y = -SHIN_LEN;
    knee.add(ankle);

    // 발 — 앞쪽(-Z)으로 길다. 이것만 있어도 "서 있다"가 분명해진다.
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.36, 1.1), GEAR);
    boot.position.set(0, -0.2, -0.22);
    ankle.add(boot);
    const toe = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.26, 0.26), GEAR);
    toe.position.set(0, -0.24, -0.82);
    ankle.add(toe);

    legs.push({ hip, knee, ankle, side });
  }

  // ── 걸음 상태 ─────────────────────────────────────────────────────────
  // 여러 명이 한 화면에 있을 때(2v2/3v3, 로비) 전부 같은 발을 내밀지 않도록 시작 위상만
  // 무작위로 둔다.
  let phase = Math.random() * Math.PI * 2;
  let speed = 0; // 부드럽게 따라가는 수평 속도(월드 단위/초)
  let breathT = Math.random() * Math.PI * 2;
  // 지난 프레임 위치 — **캐릭터마다 따로** 들고 있어야 한다. 모듈 공용으로 두면 2v2/3v3
  // 에서 여러 명이 서로의 이동량을 덮어써 전부 엉뚱한 속도로 걷는다.
  const prevPos = new THREE.Vector3();
  let hasPrev = false;

  function update(dt) {
    if (dt <= 0) return;

    // 실제로 움직인 수평 거리에서 속도를 뽑는다 — 이동 로직(봇 AI든 네트워크 보간이든)을
    // 전혀 모르고도 걸음을 만들 수 있고, 그래서 상대 화면에서도 똑같이 걷는다.
    const pos = group.position;
    let measured = 0;
    if (hasPrev) {
      measured = Math.hypot(pos.x - prevPos.x, pos.z - prevPos.z) / dt;
      // 스폰·리스폰처럼 한 프레임에 순간이동한 경우는 걸음으로 세지 않는다.
      if (measured > WALK_SPEED * 6) measured = 0;
    }
    prevPos.set(pos.x, pos.y, pos.z);
    hasPrev = true;

    // 지수 평활 — 네트워크 보간이 프레임마다 들쭉날쭉해도 걸음이 떨리지 않게 한다.
    speed += (measured - speed) * Math.min(1, dt * 9);

    const gait = Math.min(2.2, speed / WALK_SPEED); // 1 = 평속 걷기, 2 이상 = 전력질주
    const moving = gait > 0.06;

    // 보폭과 박자 모두 속도를 따라간다 — 빠를수록 크게, 자주. 제자리에서 발만 빨리
    // 움직이거나(박자만) 느리게 성큼성큼 걷는(보폭만) 어색함을 피한다.
    const strideHz = 1.35 + gait * 1.15;
    if (moving) phase += dt * strideHz * Math.PI * 2;
    breathT += dt * 1.6;

    const swing = Math.min(0.95, 0.42 * gait); // 허벅지 진폭(rad)
    const kneeMax = Math.min(1.5, 0.55 + 0.75 * gait);

    for (const leg of legs) {
      // 두 다리는 반 주기 차이로 번갈아 나간다.
      const p = phase + (leg.side > 0 ? 0 : Math.PI);
      const s = Math.sin(p);

      if (!moving) {
        // 서 있을 때 — 다리를 곧게 펴고 숨만 쉰다. 예전처럼 가만히 선 채로 팔다리가
        // 흔들리면 "허수아비"로 보인다.
        const idle = Math.sin(breathT) * 0.02;
        leg.hip.rotation.x += (idle - leg.hip.rotation.x) * Math.min(1, dt * 6);
        leg.knee.rotation.x += (-0.06 - leg.knee.rotation.x) * Math.min(1, dt * 6);
        leg.ankle.rotation.x += (0 - leg.ankle.rotation.x) * Math.min(1, dt * 6);
        continue;
      }

      leg.hip.rotation.x = s * swing;
      // 무릎은 다리가 앞으로 넘어오는 구간(스윙)에서만 접힌다 — 디딤발이 접히면
      // 주저앉는 것처럼 보인다. 뒤로만 접히므로 늘 음수다.
      leg.knee.rotation.x = -kneeMax * Math.max(0, Math.sin(p - 0.7));
      // 발은 정강이 각도를 상쇄해 바닥과 대충 평행하게 둔다 — 안 하면 발끝이 하늘을 본다.
      leg.ankle.rotation.x = -leg.hip.rotation.x * 0.45 - leg.knee.rotation.x * 0.5;
    }

    // 상하 바운스 — 한 걸음에 두 번 뜬다(양발 각각). 히트박스가 아니라 rig만 움직인다.
    const bounce = moving ? Math.abs(Math.sin(phase)) * 0.16 * gait : Math.sin(breathT) * 0.025;
    rig.position.y = bounce;
    // 좌우 흔들림 — 몸이 디딤발 쪽으로 조금 기운다.
    rig.rotation.z = moving ? Math.sin(phase) * 0.035 * gait : 0;

    // 뛸 때 상체를 앞으로 숙인다. 평속 이하에서는 거의 서 있고, 질주할 때만 분명해진다.
    const lean = Math.max(0, gait - 0.55) * 0.14;
    chest.rotation.x = lean + (moving ? Math.abs(Math.sin(phase * 2)) * 0.012 : Math.sin(breathT) * 0.008);
    // 상체가 다리와 반대로 아주 조금 비틀린다 — 두 손으로 총을 쥐어 팔은 흔들 수 없으니,
    // 사람다운 "반동"은 이 비틀림이 대신한다.
    chest.rotation.y = moving ? -Math.sin(phase) * 0.055 * gait : 0;
  }

  return { group, bodyMesh, headMesh, update };
}
