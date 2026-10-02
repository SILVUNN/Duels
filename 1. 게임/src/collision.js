// 플레이어와 봇이 함께 쓰는 충돌 처리.
//
// 캐릭터를 "발 위치 + 반지름 + 키"의 축정렬 박스(AABB)로 보고 맵의 Box3들과 겹치는지
// 검사합니다. 예전에는 눈높이에 놓인 구(sphere)로 검사해서, 눈높이보다 낮은 엄폐물은
// 몸통을 그냥 통과해 버렸습니다. 엄폐물을 넣으려면 전신 판정이 필요합니다.

import * as THREE from "three";

const _box = new THREE.Box3();

// 발이 feetY에 있을 때 (x, z)에 서면 무언가와 겹치는가?
// stepHeight 아래쪽은 박스에서 잘라내서, 낮은 턱은 걸리지 않고 올라서게 합니다.
export function collidesAt(colliders, x, z, feetY, dims) {
  _box.min.set(x - dims.radius, feetY + dims.stepHeight, z - dims.radius);
  _box.max.set(x + dims.radius, feetY + dims.height, z + dims.radius);
  for (const box of colliders) {
    if (box.intersectsBox(_box)) return true;
  }
  return false;
}

// (x, z) 아래에서 발을 받쳐 줄 바닥 높이. 지면(0)이 기본이고, 상자 윗면이
// "지금 발 높이 + stepHeight" 이하일 때만 그 위에 올라선 것으로 칩니다.
// 이 조건이 없으면 옆에 붙어 선 것만으로 상자 위로 순간이동합니다.
export function groundHeightAt(colliders, x, z, feetY, dims) {
  let ground = 0;
  const reach = feetY + dims.stepHeight;
  for (const box of colliders) {
    if (box.max.y > reach) continue;
    if (box.max.y <= ground) continue;
    if (x + dims.radius < box.min.x || x - dims.radius > box.max.x) continue;
    if (z + dims.radius < box.min.z || z - dims.radius > box.max.z) continue;
    ground = box.max.y;
  }
  return ground;
}

// (x, z) 위에서 머리를 막아줄 천장 높이. groundHeightAt과 반대로 "박스 밑면이 지금 머리
// 높이 이상일 때만" 막는다 — 스프링처럼 강하게 솟구치는 이동기가 맵 담(wallHeight) 위
// 트인 하늘로 빠져나가지 못하게 맵마다 까는 천장 콜라이더(map.js의 buildCeiling)를 잡는
// 용도다. 막는 게 없으면 Infinity(위가 뚫려 있다)를 돌려준다.
export function ceilingHeightAt(colliders, x, z, headY, dims) {
  let ceiling = Infinity;
  for (const box of colliders) {
    if (box.min.y < headY) continue;
    if (box.min.y >= ceiling) continue;
    if (x + dims.radius < box.min.x || x - dims.radius > box.max.x) continue;
    if (z + dims.radius < box.min.z || z - dims.radius > box.max.z) continue;
    ceiling = box.min.y;
  }
  return ceiling;
}

// x축과 z축을 따로 시도해서, 벽에 비스듬히 부딪혀도 벽을 타고 미끄러지게 합니다.
// 한 축이 막혀도 다른 축은 살리는 방식입니다.
export function slideMove(colliders, position, feetY, deltaX, deltaZ, dims) {
  if (deltaX !== 0 && !collidesAt(colliders, position.x + deltaX, position.z, feetY, dims)) {
    position.x += deltaX;
  }
  if (deltaZ !== 0 && !collidesAt(colliders, position.x, position.z + deltaZ, feetY, dims)) {
    position.z += deltaZ;
  }
}
