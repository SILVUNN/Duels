// RPG 로켓 판정에 쓰는 순수 계산(사용자 요청 — "RPG 범위를 넓혀주고 더 리얼하게") — main.js의
// updateRockets·explodeRocket이 쓴다. 장면·DOM에 기대지 않아 따로 검사할 수 있게 떼어 냈다.

import * as THREE from "three";

// 선분 P0P1과 Q0Q1 사이 가장 가까운 두 점 — 로켓이 이번 프레임에 지나간 구간과 사람의 몸통 축(발~
// 머리 꼭대기) 사이 거리를 잰다. 반환: { distSq, s(로켓 구간의 어디쯤 0~1), t(몸 축의 어디쯤 0~1) }.
export function segmentClosest(p0, p1, q0, q1) {
  const d1x = p1.x - p0.x, d1y = p1.y - p0.y, d1z = p1.z - p0.z;
  const d2x = q1.x - q0.x, d2y = q1.y - q0.y, d2z = q1.z - q0.z;
  const rx = p0.x - q0.x, ry = p0.y - q0.y, rz = p0.z - q0.z;
  const a = d1x * d1x + d1y * d1y + d1z * d1z;
  const e = d2x * d2x + d2y * d2y + d2z * d2z;
  const f = d2x * rx + d2y * ry + d2z * rz;
  let s;
  let t;
  if (a < 1e-9) {
    s = 0;
    t = Math.min(1, Math.max(0, f / e));
  } else {
    const c = d1x * rx + d1y * ry + d1z * rz;
    const b = d1x * d2x + d1y * d2y + d1z * d2z;
    const denom = a * e - b * b;
    s = denom > 1e-9 ? Math.min(1, Math.max(0, (b * f - c * e) / denom)) : 0;
    t = (b * s + f) / e;
    if (t < 0) { t = 0; s = Math.min(1, Math.max(0, -c / a)); }
    else if (t > 1) { t = 1; s = Math.min(1, Math.max(0, (b - c) / a)); }
  }
  const dx = rx + d1x * s - d2x * t;
  const dy = ry + d1y * s - d2y * t;
  const dz = rz + d1z * s - d2z * t;
  return { distSq: dx * dx + dy * dy + dz * dz, s, t };
}

// 상자의 어느 면에 맞았나 — 맞은 점에서 가장 가까운 면의 바깥 방향(그을음·충격파를 그 면에 눕힌다).
export function boxFaceNormal(box, point) {
  const faces = [
    [point.x - box.min.x, -1, 0, 0], [box.max.x - point.x, 1, 0, 0],
    [point.y - box.min.y, 0, -1, 0], [box.max.y - point.y, 0, 1, 0],
    [point.z - box.min.z, 0, 0, -1], [box.max.z - point.z, 0, 0, 1],
  ];
  faces.sort((p, q) => p[0] - q[0]);
  return new THREE.Vector3(faces[0][1], faces[0][2], faces[0][3]);
}

// 폭발 세기 — 예전 반경(splashFullRadius) 안은 그대로, 그 밖은 바깥 끝에서 splashEdgeRatio까지 줄어든다.
export function blastFalloff(def, d) {
  const full = def.splashFullRadius ?? def.explosionRadius;
  if (d <= full) return 1;
  const k = Math.min(1, (d - full) / Math.max(0.001, def.explosionRadius - full));
  return 1 - k * (1 - (def.splashEdgeRatio ?? 1));
}

// 로켓 점프로 튕겨 나가는 수평 방향(단위벡터 [x, z]). 폭발 반대쪽이 기본이지만, 발밑에서 터지면
// "반대쪽"이 거의 정해지지 않는다(똑바로 아래로 쏘면 폭발점이 몸 바로 밑이다) — 그래서 발밑에
// 가까울수록 **누르고 있는 쪽**을 따른다. 아무것도 안 누른 채 바로 발밑이면 보는 쪽으로 튄다.
// awayX/awayZ: 폭발점 → 몸(길이는 수평 거리), input: 누르는 방향 [x, z](없으면 null), look: 보는 쪽 [x, z].
export function blastPushDir(awayX, awayZ, input, look) {
  const h = Math.hypot(awayX, awayZ);
  if (!input && h < 1) return look;
  const ax = h > 1e-4 ? awayX / h : 0;
  const az = h > 1e-4 ? awayZ / h : 0;
  if (!input) return [ax, az];
  const t = Math.min(1, Math.max(0, (h - 1.5) / 3.5));
  const near = 1 - t * t * (3 - 2 * t); // 1이면 발밑, 0이면 충분히 떨어진 폭발
  const x = ax * (1 - near) + input[0] * near;
  const z = az * (1 - near) + input[1] * near;
  const len = Math.hypot(x, z);
  return len > 1e-3 ? [x / len, z / len] : input; // 정반대로 상쇄되면 누르는 쪽을 따른다
}
