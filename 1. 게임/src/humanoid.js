// 3인칭 사람형 모델 — bot.js(연습 봇)와 remotePlayer.js(1v1 상대)가 공유한다.
// 예전엔 두 파일이 몸통 캡슐+머리 구+총 박스를 치수까지 그대로 중복 생성했다 — 색만
// 달랐다. 여기서 하나로 합치고, 팔다리를 더해 사람처럼 보이게 만든다.
//
// 히트박스(hittables)는 그대로 몸통 캡슐 + 머리 구 2개뿐이다 — 팔다리는 순수 장식용
// 메시라 레이캐스트 대상에 안 들어간다. 데미지 판정 코드를 전혀 안 건드리기 위한 설계
// 결정이다(0. 설계/1. 캐릭터.md 참고).

import * as THREE from "three";
import { CHARACTER } from "./config.js";

export function createHumanoidBody({ bodyColor, headColor = 0xffcc99, gunColor = 0x2a2e34 }) {
  const group = new THREE.Group();

  // 몸통 캡슐 — 기존 bot.js와 완전히 같은 치수/위치. 지금 발+다리 공간까지 이미 이
  // 캡슐 하나가 채우고 있어서(바닥~어깨 높이), 실루엣의 "몸통" 역할을 그대로 맡는다.
  const bodyRadius = CHARACTER.radius * 0.6;
  const bodyHeight = CHARACTER.eyeHeight - 2;
  const bodyGeo = new THREE.CapsuleGeometry(bodyRadius, bodyHeight, 4, 8);
  const bodyMat = new THREE.MeshStandardMaterial({ color: bodyColor });
  const bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
  bodyMesh.position.y = bodyHeight / 2 + bodyRadius;
  bodyMesh.userData.hitType = "body";
  group.add(bodyMesh);

  const headGeo = new THREE.SphereGeometry(CHARACTER.radius * 0.7, 12, 12);
  const headMat = new THREE.MeshStandardMaterial({ color: headColor });
  const headMesh = new THREE.Mesh(headGeo, headMat);
  headMesh.position.y = CHARACTER.eyeHeight - 0.4;
  headMesh.userData.hitType = "head";
  group.add(headMesh);

  // 3인칭에서 들고 있는 총 — 예전엔 0.5×0.5×3.2 상자 하나여서 멀리서 보면 각목을 든
  // 것처럼 보였다(사용자 요청 — "모든 무기들을 전체적으로 고퀄로"). 리시버·총열·소염기·
  // 핸드가드·탄창·그립·개머리판·조준경으로 나눠 소총 실루엣을 만든다. 1인칭 뷰모델
  // (viewmodel.js)과 달리 여기는 월드 스케일이고 멀리서 보이는 장식이라, 부품 수는
  // 실루엣이 읽힐 만큼만 둔다. 히트박스는 그대로 몸통·머리뿐이라 판정에는 영향이 없다.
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

  gun.position.set(CHARACTER.radius * 0.7, CHARACTER.eyeHeight - 1.6, -1.4);
  group.add(gun);

  // ── 팔다리 (장식용 — hittables에 안 들어간다) ──────────────────────
  const limbMat = new THREE.MeshStandardMaterial({ color: bodyColor });

  function makeLimb(length, radius) {
    return new THREE.Mesh(new THREE.CapsuleGeometry(radius, length, 4, 8), limbMat);
  }

  const armLength = 2.2;
  const armRadius = 0.32;
  const shoulderY = bodyHeight + bodyRadius * 0.9;
  const armPivots = [];
  for (const side of [-1, 1]) {
    const pivot = new THREE.Group();
    pivot.position.set(side * (bodyRadius + armRadius + 0.08), shoulderY, 0);
    const arm = makeLimb(armLength, armRadius);
    arm.position.y = -armLength / 2;
    pivot.add(arm);
    group.add(pivot);
    armPivots.push(pivot);
  }

  const legLength = 2.0;
  const legRadius = 0.4;
  const hipY = bodyRadius * 1.1;
  const legPivots = [];
  for (const side of [-1, 1]) {
    const pivot = new THREE.Group();
    pivot.position.set(side * bodyRadius * 0.55, hipY, 0);
    const leg = makeLimb(legLength, legRadius);
    leg.position.y = -legLength / 2;
    pivot.add(leg);
    group.add(pivot);
    legPivots.push(pivot);
  }

  // 이동 여부와 무관하게 항상 천천히 흔드는 단순 걷기 느낌 — 서로 시작 위상을 달리해
  // 여러 명이 한 화면에 있어도(로비) 전부 같은 박자로 안 움직이게 한다.
  let swingT = Math.random() * Math.PI * 2;

  function update(dt) {
    swingT += dt * 2.2;
    const swing = Math.sin(swingT) * 0.35;
    armPivots[0].rotation.x = swing;
    armPivots[1].rotation.x = -swing;
    legPivots[0].rotation.x = -swing;
    legPivots[1].rotation.x = swing;
  }

  return { group, bodyMesh, headMesh, update };
}
