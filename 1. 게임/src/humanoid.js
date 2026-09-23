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

  const gunMat = new THREE.MeshStandardMaterial({ color: gunColor });
  const gun = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 3.2), gunMat);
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
