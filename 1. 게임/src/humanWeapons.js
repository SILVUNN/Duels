// 3인칭 사람이 드는 총 — 무기별 모양과 "쥐는 자세"(humanoid.js가 이 자세대로 팔을 뻗는다).
//
// 예전 3인칭 총은 상자 몇 개였다. 이제 실제 총 비율(소총 전장 84cm ≈ 3.1단위)에 맞춰 리시버·레일·
// 조준경·핸드가드·소염기·휘어진 탄창까지 모서리를 둥글린 부품으로 짓고, 재질(쇠·고분자·유리)별로
// 하나로 합쳐 그리기 호출을 줄인다. 무기별로 한 번만 만들어 캐시한다.
//
// 좌표: 총 원점은 방아쇠 위(리시버 가운데), 총열은 −Z, 총열 중심선이 y = 0.
//
// 쥐는 자세(hold):
//   pos/rot   — 리그 좌표에서 총의 자리(상체가 정면을 볼 때 기준). 총구는 항상 정면(−Z)이다.
//   blade     — 상체를 오른쪽 어깨가 뒤로 가게 비트는 각. 개머리판을 오른 어깨에 대고 왼손을
//               핸드가드까지 뻗으려면 실제 사수처럼 몸을 비스듬히 세워야 팔이 닿는다.
//   right/left — 손잡이 좌표틀(총 좌표). humanModel.js의 장갑 모양이 이 틀에 맞춰 손잡이를 감는다.
//               left는 거울상 장갑이다.
//   head      — 고개를 숙이는 각(pitch)·조준경 쪽으로 기울이는 각(roll).

import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { demonGunSculptLow } from "./demonSculpt.js";
import { crystalKnifeShards } from "./crystalFx.js";
import { PIXEL_SPRAY_BODY, PIXEL_SPRAY_SHELLS, PIXEL_SPRAY_GRIP, pixelBowArt, PIXEL_BOW_ARROW, ARCADE_TUBE, PIXEL_PAINT_BARREL, PIXEL_LAUNCHER_TUBE, PIXEL_RPG_TUBE, PIXEL_RPG_ROCKET, PIXEL_SPRING_BASE, PIXEL_SPRING_STAR, PIXEL_SCYTHE_SHAFT, pixelScytheBlade, pixelHelix, pixelLathe, scytheUv, PIXEL_SNIPER_ART, PIXEL_SNIPER_MAG, PIXEL_FLAME_ART, PIXEL_HANDGUN_SLIDE, PIXEL_HANDGUN_BODY, PIXEL_C4_ART, PIXEL_C4_TOP, pixelDualArt } from "./skinArt.js";

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3(1, 1, 1);

class GunBuilder {
  constructor() {
    this.lists = {}; // 재질 이름 → 지오메트리 목록(humanoid.js의 GUN_MAT에 있는 이름)
  }
  _push(mat, geo, pos, rot = [0, 0, 0]) {
    // 둥근 상자는 인덱스가 없고 원기둥은 있다 — 합치려면 한쪽으로 맞춰야 한다.
    if (geo.index) {
      const flat = geo.toNonIndexed();
      geo.dispose();
      geo = flat;
    }
    _e.set(rot[0], rot[1], rot[2]);
    _m.compose(_p.set(pos[0], pos[1], pos[2]), _q.setFromEuler(_e), _s);
    geo.applyMatrix4(_m);
    (this.lists[mat] ??= []).push(geo);
  }
  // 모서리 둥근 상자. size = [w, h, d].
  box(mat, size, pos, rot, r = 0.018) {
    const rr = Math.min(r, size[0] / 2 - 0.002, size[1] / 2 - 0.002, size[2] / 2 - 0.002);
    this._push(mat, new RoundedBoxGeometry(size[0], size[1], size[2], 2, Math.max(0.001, rr)), pos, rot);
  }
  // Z축 원기둥(총열 방향). rBack은 뒤(+Z) 끝, rFront는 앞(−Z) 끝 반지름, length는 Z 길이.
  tube(mat, rBack, rFront, length, pos, seg = 16, rot = [0, 0, 0]) {
    const g = new THREE.CylinderGeometry(rBack, rFront, length, seg);
    g.rotateX(Math.PI / 2); // 원기둥의 위(+Y)가 뒤(+Z)로 간다
    this._push(mat, g, pos, rot);
  }
  // Z축 회전체 — profile은 [반지름, z] 목록(z가 커지는 쪽이 뒤). 굵기가 변하는 탄두·나팔에 쓴다.
  lathe(mat, profile, seg = 20, pos = [0, 0, 0], rot = [0, 0, 0]) {
    const g = new THREE.LatheGeometry(profile.map(([r, z]) => new THREE.Vector2(r, z)), seg);
    g.rotateX(Math.PI / 2); // 회전축 Y → Z
    this._push(mat, g, pos, rot);
  }
  // 다듬지 않은 지오메트리를 그대로 넣는다(모서리를 둥글리지 않는 도트 상자, 깃털, 날).
  add(mat, geo, pos = [0, 0, 0], rot = [0, 0, 0]) {
    this._push(mat, geo, pos, rot);
  }
  // 점들을 잇는 굵기가 일정한 관.
  curve(mat, points, radius, seg = 20, sides = 10) {
    const path = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
    this._push(mat, new THREE.TubeGeometry(path, seg, radius, sides, false), [0, 0, 0]);
  }
  build() {
    const out = {};
    for (const [k, list] of Object.entries(this.lists)) {
      if (list.length) out[k] = mergeGeometries(list, false);
      for (const g of list) g.dispose();
    }
    return out;
  }
}

// 피카티니 레일 — 위에 톱니처럼 홈이 팬 띠. 부품이 많아도 하나로 합쳐지므로 그리기 비용은 같다.
function rail(b, z0, z1, y, w = 0.14) {
  b.box("metal", [w, 0.04, z1 - z0], [0, y, (z0 + z1) / 2], undefined, 0.008);
  for (let z = z0 + 0.03; z < z1 - 0.02; z += 0.062) b.box("metal", [w + 0.02, 0.035, 0.03], [0, y + 0.03, z], undefined, 0.006);
}

function buildRifle(b) {
  b.box("body", [0.2, 0.2, 0.96], [0, 0.08, -0.14]); // 윗 리시버
  b.box("body", [0.18, 0.17, 0.62], [0, -0.08, -0.04]); // 아래 리시버
  b.box("body", [0.17, 0.2, 0.26], [0, -0.2, -0.3]); // 탄창 삽입구
  // 휘어진 30발 탄창 — 세 마디가 앞으로 휘어 내려간다.
  b.box("poly", [0.13, 0.22, 0.25], [0, -0.38, -0.32], [-0.08, 0, 0]);
  b.box("poly", [0.13, 0.22, 0.25], [0, -0.58, -0.37], [-0.2, 0, 0]);
  b.box("poly", [0.135, 0.16, 0.26], [0, -0.75, -0.44], [-0.32, 0, 0]);
  b.box("poly", [0.15, 0.44, 0.2], [0, -0.31, 0.2], [-0.36, 0, 0], 0.04); // 권총형 손잡이
  b.box("metal", [0.04, 0.03, 0.32], [0, -0.2, 0.02]); // 방아쇠울
  b.box("metal", [0.025, 0.09, 0.03], [0, -0.16, -0.02], [0.3, 0, 0]); // 방아쇠
  b.tube("metal", 0.07, 0.07, 0.62, [0, 0.07, 0.62]); // 완충 튜브
  b.box("poly", [0.16, 0.32, 0.5], [0, 0.0, 1.0], undefined, 0.04); // 개머리판
  b.box("poly", [0.17, 0.38, 0.06], [0, -0.03, 1.25], undefined, 0.025); // 개머리 패드
  b.box("body", [0.22, 0.23, 0.96], [0, 0.05, -1.08], undefined, 0.06); // 핸드가드
  for (let z = -1.45; z < -0.7; z += 0.16) b.box("metal", [0.235, 0.06, 0.08], [0, 0.05, z], undefined, 0.02); // 엠록 홈 덮개
  b.tube("metal", 0.042, 0.042, 0.44, [0, 0.04, -1.76]); // 총열
  b.tube("metal", 0.062, 0.062, 0.18, [0, 0.04, -2.02], 12); // 소염기
  b.box("metal", [0.05, 0.2, 0.06], [0, 0.26, -1.44]); // 가늠쇠
  rail(b, -0.62, 0.32, 0.2);
  // 도트 조준경 — 둥근 몸통 + 마운트 + 앞 렌즈.
  b.box("metal", [0.1, 0.08, 0.2], [0, 0.27, -0.18], undefined, 0.012);
  b.tube("metal", 0.09, 0.09, 0.3, [0, 0.37, -0.18], 18);
  b.tube("glass", 0.075, 0.075, 0.01, [0, 0.37, -0.335], 18);
  b.box("metal", [0.16, 0.04, 0.08], [0, 0.17, 0.34]); // 장전 손잡이
  b.box("metal", [0.012, 0.08, 0.22], [0.105, 0.08, -0.12]); // 탄피 배출구 덮개
  return { muzzle: [0, 0.04, -2.12] };
}

function buildSniper(b) {
  b.box("body", [0.2, 0.22, 1.1], [0, 0.06, -0.1]); // 리시버
  b.box("body", [0.24, 0.24, 0.9], [0, -0.02, -1.0], undefined, 0.06); // 앞총몸
  b.tube("metal", 0.052, 0.045, 1.3, [0, 0.05, -2.08]); // 긴 총열(앞이 가늘다)
  b.tube("metal", 0.07, 0.07, 0.24, [0, 0.05, -2.84], 12); // 소음 제퇴기
  b.box("poly", [0.12, 0.3, 0.24], [0, -0.26, -0.2]); // 탄창
  b.box("poly", [0.15, 0.44, 0.2], [0, -0.32, 0.32], [-0.36, 0, 0], 0.04); // 손잡이
  b.box("metal", [0.04, 0.03, 0.3], [0, -0.17, 0.12]);
  b.box("body", [0.17, 0.34, 0.66], [0, -0.02, 0.86], undefined, 0.05); // 개머리
  b.box("body", [0.14, 0.12, 0.4], [0, 0.18, 0.88], undefined, 0.04); // 뺨 받침
  b.box("poly", [0.18, 0.4, 0.06], [0, -0.04, 1.2], undefined, 0.025);
  rail(b, -0.6, 0.38, 0.19);
  // 큰 조준경 — 접안경·대물렌즈가 부푼 원통 + 조절 손잡이.
  b.tube("metal", 0.085, 0.085, 0.8, [0, 0.4, -0.12], 20);
  b.tube("metal", 0.11, 0.085, 0.24, [0, 0.4, -0.62], 20);
  b.tube("metal", 0.085, 0.1, 0.16, [0, 0.4, 0.34], 20);
  b.tube("glass", 0.1, 0.1, 0.01, [0, 0.4, -0.745], 20);
  b.box("metal", [0.08, 0.1, 0.08], [0, 0.52, -0.12], undefined, 0.03);
  b.box("metal", [0.1, 0.08, 0.08], [0.1, 0.4, -0.12], undefined, 0.03);
  b.box("metal", [0.1, 0.1, 0.1], [0, 0.27, -0.42], undefined, 0.015); // 링 마운트
  b.box("metal", [0.1, 0.1, 0.1], [0, 0.27, 0.14], undefined, 0.015);
  // 양각대(접은 상태).
  b.box("metal", [0.04, 0.04, 0.5], [0.06, -0.16, -1.2], undefined, 0.015);
  b.box("metal", [0.04, 0.04, 0.5], [-0.06, -0.16, -1.2], undefined, 0.015);
  return { muzzle: [0, 0.05, -2.98] };
}

function buildShotgun(b) {
  b.box("body", [0.21, 0.26, 0.9], [0, 0.04, 0.0]); // 리시버
  b.tube("metal", 0.06, 0.06, 1.5, [0, 0.07, -1.15]); // 총열
  b.tube("metal", 0.055, 0.055, 1.25, [0, -0.08, -1.05]); // 탄창 튜브
  b.box("poly", [0.2, 0.18, 0.56], [0, -0.06, -0.9], undefined, 0.06); // 펌프(앞손잡이)
  for (let z = -1.12; z < -0.7; z += 0.07) b.box("poly", [0.215, 0.03, 0.03], [0, -0.06, z], undefined, 0.01);
  b.box("poly", [0.15, 0.44, 0.2], [0, -0.3, 0.45], [-0.36, 0, 0], 0.04);
  b.box("metal", [0.04, 0.03, 0.3], [0, -0.13, 0.25]);
  b.box("poly", [0.17, 0.34, 0.62], [0, -0.04, 1.0], undefined, 0.05);
  b.box("poly", [0.18, 0.4, 0.06], [0, -0.06, 1.33], undefined, 0.025);
  b.box("metal", [0.05, 0.06, 0.05], [0, 0.15, -1.86]); // 가늠쇠 구슬
  b.box("metal", [0.14, 0.05, 0.3], [0, 0.2, 0.0]); // 고스트 링 조준기 받침
  b.box("metal", [0.012, 0.07, 0.24], [0.106, 0.06, -0.05]); // 배출구
  return { muzzle: [0, 0.07, -1.92] };
}

function buildMinigun(b) {
  // 회전 포신 여섯 개 + 앞뒤 고정 고리 + 몸통 + 탄통 + 손잡이 둘.
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    b.tube("metal", 0.04, 0.04, 1.5, [Math.cos(a) * 0.12, Math.sin(a) * 0.12, -1.05]);
  }
  b.tube("metal", 0.2, 0.2, 0.08, [0, 0, -1.7]);
  b.tube("metal", 0.2, 0.2, 0.08, [0, 0, -1.0]);
  b.tube("metal", 0.06, 0.06, 1.5, [0, 0, -1.05]); // 가운데 축
  b.tube("body", 0.23, 0.23, 0.5, [0, 0, -0.08], 18); // 몸통
  b.box("body", [0.36, 0.4, 0.46], [0, -0.02, 0.36], undefined, 0.06); // 모터 덮개
  b.box("poly", [0.34, 0.42, 0.5], [-0.32, -0.2, 0.16], undefined, 0.05); // 탄통(왼쪽)
  b.box("metal", [0.1, 0.06, 0.4], [-0.16, -0.05, 0.0], undefined, 0.02); // 탄띠 홈
  b.box("poly", [0.13, 0.4, 0.17], [0, -0.32, 0.6], [-0.2, 0, 0], 0.04); // 뒤 손잡이
  b.box("metal", [0.06, 0.06, 0.62], [0, 0.3, -0.18], undefined, 0.02); // 위 운반 손잡이
  b.box("metal", [0.06, 0.12, 0.06], [0, 0.24, -0.46], undefined, 0.02);
  b.box("metal", [0.06, 0.12, 0.06], [0, 0.24, 0.1], undefined, 0.02);
  return { muzzle: [0, 0, -1.84] };
}

function buildFlamethrower(b) {
  // 노즐 관 + 점화구 + 몸통 + 아래에 매단 연료통.
  b.tube("metal", 0.07, 0.09, 1.1, [0, 0.04, -1.2]);
  b.tube("metal", 0.11, 0.11, 0.14, [0, 0.04, -1.78], 14);
  b.tube("metal", 0.03, 0.03, 0.4, [0.0, 0.17, -1.55], 8); // 점화관
  b.box("body", [0.24, 0.3, 0.9], [0, 0.0, -0.3], undefined, 0.06);
  b.tube("poly", 0.17, 0.17, 0.85, [0, -0.32, -0.25], 18); // 연료통
  b.tube("metal", 0.175, 0.175, 0.05, [0, -0.32, -0.55], 18);
  b.tube("metal", 0.175, 0.175, 0.05, [0, -0.32, 0.05], 18);
  b.box("poly", [0.14, 0.4, 0.18], [0, -0.25, 0.32], [-0.3, 0, 0], 0.04); // 뒤 손잡이
  b.box("poly", [0.13, 0.36, 0.16], [0, -0.25, -0.78], [-0.15, 0, 0], 0.04); // 앞 손잡이
  b.box("body", [0.16, 0.26, 0.4], [0, 0.0, 0.42], undefined, 0.04);
  return { muzzle: [0, 0.04, -1.86] };
}

// 1인칭 모형(viewmodel.js의 makeRPG)을 그대로 키운 모양 — 호두나무 방열판, 벌어진 배기 나팔, 뾰족한
// 올리브색 탄두. 쥐는 자세(hold)는 예전과 같다.
function buildRpg(b) {
  b.lathe("metal", [[0.13, -0.92], [0.18, -0.92], [0.19, -0.905], [0.19, -0.84], [0.161, -0.81], [0.161, 0.74]]); // 발사관
  const flare = [];
  for (let i = 0; i <= 8; i++) {
    const t = i / 8;
    flare.push([0.161 + 0.122 * Math.pow(t, 2.4), 0.69 + 0.36 * t]);
  }
  b.lathe("metal", [...flare, [0.29, 1.06], [0.285, 1.07]], 24); // 뒤로 벌어지는 나팔
  b.lathe("poly", [[0.285, 1.07], [0.27, 1.065], [0.2, 0.9], [0.1, 0.72], [0, 0.68]], 24); // 그을린 나팔 속
  b.lathe("wood", [[0.161, -0.41], [0.19, -0.405], [0.2, -0.36], [0.205, -0.13], [0.2, 0.46], [0.19, 0.54], [0.161, 0.545]], 24); // 호두나무 방열판
  for (const z of [-0.32, 0.46]) b.tube("metal", 0.213, 0.213, 0.06, [0, 0, z], 24);
  b.tube("metal", 0.175, 0.175, 0.09, [0, 0, -0.545], 20); // 앞 손잡이 고정 띠

  // 탄두 — 탄젠트 오자이브 앞머리 + 목으로 조여드는 뒷부분.
  const R = 0.26;
  const L = 0.7;
  const bend = (R * R + L * L) / (2 * R);
  const nose = [];
  for (let i = 8; i >= 0; i--) {
    const s = (0.64 * i) / 8;
    nose.push([Math.sqrt(bend * bend - s * s) + R - bend, -1.3 - s]);
  }
  b.lathe("olive", [...nose, [0.25, -1.2], [0.19, -1.08], [0.15, -1.0]], 22);
  b.tube("metal", 0.135, 0.135, 0.16, [0, 0, -0.97], 18); // 탄두와 발사관을 잇는 목
  b.tube("poly", 0.262, 0.262, 0.035, [0, 0, -1.34], 22); // 식별 띠
  b.lathe("metal", [[0, -2.02], [0.03, -1.99], [0.06, -1.94]], 12); // 신관

  b.box("wood", [0.13, 0.36, 0.17], [0, -0.3, 0.05], [-0.25, 0, 0], 0.04); // 뒤 손잡이
  b.box("wood", [0.13, 0.32, 0.16], [0, -0.28, -0.55], [-0.12, 0, 0], 0.04); // 앞 손잡이
  b.box("metal", [0.05, 0.16, 0.3], [-0.215, 0.03, -0.3], undefined, 0.012); // 조준기 받침
  b.box("metal", [0.13, 0.12, 0.26], [-0.27, 0.18, -0.3], undefined, 0.02); // 광학 조준기(왼쪽)
  b.tube("glass", 0.04, 0.04, 0.01, [-0.27, 0.18, -0.435], 10);
  b.box("metal", [0.05, 0.1, 0.05], [0, 0.23, -0.85]); // 가늠쇠
  b.box("metal", [0.04, 0.03, 0.22], [0, -0.18, -0.12]);
  return { muzzle: [0, 0, -2.02] };
}

// ── 스킨의 3인칭 모형 ─────────────────────────────────────────────────────────
// 1인칭 모형(viewmodel.js)을 사람 크기로 옮긴 것이다. 상대가 멀리서도 무슨 스킨인지 알아보게 윤곽과 색을 살린다.

function buildAk47(b) {
  b.box("metal", [0.19, 0.2, 0.96], [0, 0.08, -0.14]); // 윗 리시버
  b.box("metal", [0.17, 0.17, 0.62], [0, -0.08, -0.04]); // 아래 리시버
  b.box("metal", [0.13, 0.24, 0.27], [0, -0.3, -0.33], [-0.1, 0, 0]); // 바나나 탄창 — 앞으로 크게 휜다
  b.box("metal", [0.13, 0.24, 0.27], [0, -0.52, -0.42], [-0.3, 0, 0]);
  b.box("metal", [0.13, 0.22, 0.27], [0, -0.72, -0.56], [-0.52, 0, 0]);
  b.box("wood", [0.15, 0.44, 0.2], [0, -0.31, 0.2], [-0.36, 0, 0], 0.04); // 나무 손잡이
  b.box("metal", [0.04, 0.03, 0.32], [0, -0.2, 0.02]); // 방아쇠울
  b.box("wood", [0.15, 0.24, 0.5], [0, 0.0, 0.66], [0.06, 0, 0], 0.04); // 나무 개머리판
  b.box("wood", [0.15, 0.36, 0.4], [0, -0.05, 1.04], [0.14, 0, 0], 0.04);
  b.box("wood", [0.22, 0.2, 0.86], [0, 0.03, -1.04], undefined, 0.05); // 나무 핸드가드
  b.box("metal", [0.14, 0.09, 0.6], [0, 0.17, -0.98], undefined, 0.03); // 가스관 덮개
  b.tube("metal", 0.042, 0.042, 0.6, [0, 0.04, -1.76]); // 총열
  b.tube("metal", 0.066, 0.058, 0.2, [0, 0.04, -2.12], 12); // 소염기
  b.box("metal", [0.05, 0.2, 0.06], [0, 0.22, -1.84]); // 가늠쇠
  return { muzzle: [0, 0.04, -2.24] };
}

// 공허 돌격소총 — 돌격소총과 같은 윤곽의 흑요석 몸체. 빛줄기와 총구의 발톱·구슬은 멀리서도 보인다.
function buildVoidRifle(b) {
  b.box("voidShell", [0.2, 0.2, 0.96], [0, 0.08, -0.14]);
  b.box("voidShell", [0.18, 0.17, 0.62], [0, -0.08, -0.04]);
  b.box("voidGlow", [0.21, 0.016, 0.9], [0, 0.1, -0.14]); // 몸통을 가르는 빛줄기
  b.box("voidTrim", [0.17, 0.2, 0.26], [0, -0.2, -0.3]);
  b.box("voidTrim", [0.13, 0.22, 0.25], [0, -0.38, -0.32], [-0.08, 0, 0]);
  b.box("voidTrim", [0.13, 0.22, 0.25], [0, -0.58, -0.37], [-0.2, 0, 0]);
  b.box("voidTrim", [0.135, 0.16, 0.26], [0, -0.75, -0.44], [-0.32, 0, 0]);
  b.box("voidGlow", [0.14, 0.34, 0.03], [0, -0.5, -0.5], [-0.14, 0, 0]); // 탄창 앞면의 빛나는 창
  b.box("voidShell", [0.15, 0.44, 0.2], [0, -0.31, 0.2], [-0.36, 0, 0], 0.04);
  b.box("voidTrim", [0.04, 0.03, 0.32], [0, -0.2, 0.02]);
  b.tube("voidTrim", 0.06, 0.06, 0.62, [0, 0.1, 0.62], 8);
  b.tube("voidTrim", 0.06, 0.06, 0.62, [0, -0.08, 0.62], 8);
  b.box("voidShell", [0.17, 0.38, 0.06], [0, 0, 1.1]);
  b.box("voidShell", [0.22, 0.23, 0.96], [0, 0.05, -1.08], undefined, 0.03);
  for (let z = -1.45; z < -0.75; z += 0.16) b.box("voidGlow", [0.235, 0.05, 0.05], [0, 0.05, z]);
  b.tube("voidShell", 0.045, 0.052, 0.44, [0, 0.04, -1.76], 8);
  for (const deg of [90, 210, 330]) {
    const a = (deg * Math.PI) / 180;
    const at = (r, z) => [Math.cos(a) * r, 0.04 + Math.sin(a) * r, z];
    b.curve("voidTrim", [at(0.05, -1.92), at(0.13, -2.04), at(0.15, -2.2), at(0.1, -2.36), at(0.03, -2.42)], 0.016, 14, 6);
  }
  b.add("voidCore", new THREE.SphereGeometry(0.07, 16, 12), [0, 0.04, -2.2]);
  b.add("voidHalo", new THREE.SphereGeometry(0.105, 14, 10), [0, 0.04, -2.2]);
  b.add("voidGlow", new THREE.TorusGeometry(0.11, 0.008, 6, 28), [0, 0.04, -2.2], [1.18, 0, 0]);
  rail(b, -0.62, 0.32, 0.2);
  b.box("voidTrim", [0.1, 0.08, 0.2], [0, 0.27, -0.18], undefined, 0.012);
  b.tube("voidTrim", 0.09, 0.09, 0.3, [0, 0.37, -0.18], 8);
  b.tube("voidGlow", 0.075, 0.075, 0.01, [0, 0.37, -0.335], 8);
  return { muzzle: [0, 0.04, -2.42] };
}

// 공허 산탄총 — 산탄총과 같은 윤곽. 총구의 다섯 발톱과 리시버 옆의 구슬이 공허임을 말해 준다.
function buildVoidShotgun(b) {
  b.box("voidShell", [0.21, 0.26, 0.9], [0, 0.04, 0]);
  b.box("voidGlow", [0.215, 0.016, 0.8], [0, 0.07, 0]);
  b.tube("voidShell", 0.07, 0.075, 1.5, [0, 0.07, -1.15], 8);
  for (const z of [-0.74, -1.2, -1.66]) b.tube("voidGlow", 0.084, 0.084, 0.03, [0, 0.07, z], 8);
  b.tube("voidTrim", 0.055, 0.055, 1.25, [0, -0.08, -1.05], 8);
  b.box("voidTrim", [0.2, 0.18, 0.56], [0, -0.06, -0.9], undefined, 0.03);
  for (let z = -1.12; z < -0.7; z += 0.1) b.box("voidGlow", [0.215, 0.03, 0.03], [0, -0.06, z]);
  b.box("voidShell", [0.15, 0.44, 0.2], [0, -0.3, 0.45], [-0.36, 0, 0], 0.04);
  b.box("voidTrim", [0.04, 0.03, 0.3], [0, -0.13, 0.25]);
  b.box("voidShell", [0.17, 0.34, 0.62], [0, -0.04, 1], undefined, 0.03);
  b.box("voidGlow", [0.175, 0.016, 0.5], [0, 0, 1]);
  b.box("voidTrim", [0.18, 0.4, 0.06], [0, -0.06, 1.33]);
  b.tube("voidTrim", 0.13, 0.13, 0.1, [0, 0.07, -1.92], 8); // 총구
  b.tube("voidCore", 0.1, 0.1, 0.11, [0, 0.07, -1.92], 16);
  b.add("voidGlow", new THREE.TorusGeometry(0.11, 0.012, 6, 8), [0, 0.07, -1.975]);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + Math.PI / 2;
    const at = (r, z) => [Math.cos(a) * r, 0.07 + Math.sin(a) * r, z];
    b.curve("voidTrim", [at(0.13, -1.95), at(0.17, -2.08), at(0.15, -2.2), at(0.09, -2.3)], 0.018, 12, 6);
  }
  b.add("voidCore", new THREE.SphereGeometry(0.07, 14, 10), [-0.11, 0.04, -0.14]); // 리시버 옆 구슬
  b.add("voidGlow", new THREE.TorusGeometry(0.09, 0.012, 6, 8), [-0.108, 0.04, -0.14], [0, Math.PI / 2, 0]);
  return { muzzle: [0, 0.07, -2.3] };
}

// 에이캇 돌격소총 — AK 윤곽에 치즈 고양이 무늬. 리시버 위의 머리와 귀, 빨간 목걸이와 금방울, 개머리판의 꼬리가 멀리서도
// 고양이로 읽히게 1인칭보다 조금 크다. 머리는 총구 쪽(상대가 보는 쪽)도 보고 있다.
function buildAkatRifle(b) {
  b.box("orange", [0.19, 0.2, 0.96], [0, 0.08, -0.14]);
  b.box("ivory", [0.17, 0.17, 0.62], [0, -0.08, -0.04]);
  for (const z of [0.1, 0.22]) b.box("wood", [0.195, 0.205, 0.05], [0, 0.08, z]); // 등의 줄무늬
  b.box("ivory", [0.13, 0.24, 0.27], [0, -0.3, -0.33], [-0.1, 0, 0]);
  b.box("orange", [0.13, 0.24, 0.27], [0, -0.52, -0.42], [-0.3, 0, 0]);
  b.box("ivory", [0.13, 0.22, 0.27], [0, -0.72, -0.56], [-0.52, 0, 0]);
  for (const x of [-0.07, 0.07]) b.add("pink", new THREE.CylinderGeometry(0.06, 0.06, 0.01, 14), [x, -0.3, -0.33], [0, 0, Math.PI / 2]); // 탄창의 발바닥
  b.box("ivory", [0.15, 0.44, 0.2], [0, -0.31, 0.2], [-0.36, 0, 0], 0.04);
  b.box("gold", [0.04, 0.03, 0.32], [0, -0.2, 0.02]);
  b.box("orange", [0.15, 0.24, 0.5], [0, 0, 0.66], [0.06, 0, 0], 0.04);
  b.box("orange", [0.15, 0.36, 0.4], [0, -0.05, 1.04], [0.14, 0, 0], 0.04);
  for (const z of [0.56, 0.74, 0.96, 1.12]) b.box("wood", [0.155, z < 0.8 ? 0.245 : 0.36, 0.05], [0, z < 0.8 ? 0 : -0.05, z]);
  b.box("pink", [0.155, 0.37, 0.03], [0, -0.05, 1.25]);
  b.box("ivory", [0.22, 0.2, 0.86], [0, 0.03, -1.04], undefined, 0.05);
  b.box("orange", [0.14, 0.09, 0.6], [0, 0.17, -0.98], undefined, 0.03);
  b.tube("metal", 0.042, 0.042, 0.6, [0, 0.04, -1.76]);
  b.tube("gold", 0.066, 0.058, 0.2, [0, 0.04, -2.12], 12);
  b.box("metal", [0.05, 0.2, 0.06], [0, 0.22, -1.84]);
  // 머리 + 귀 + 얼굴(앞뒤 양쪽).
  b.box("orange", [0.3, 0.2, 0.2], [0, 0.27, -0.42], undefined, 0.08);
  for (const x of [-0.11, 0.11]) {
    const ear = new THREE.ConeGeometry(0.075, 0.15, 4).rotateY(Math.PI / 4).scale(1, 1, 0.45);
    b.add("orange", ear, [x, 0.43, -0.42]);
    for (const z of [-0.53, -0.31]) b.add("glow", new THREE.SphereGeometry(0.026, 10, 8).scale(1, 1.2, 0.3), [x * 0.75, 0.29, z]); // 눈
  }
  for (const z of [-0.53, -0.31]) b.box("pink", [0.04, 0.02, 0.01], [0, 0.24, z]); // 코
  b.box("red", [0.22, 0.24, 0.05], [0, 0.08, -0.58], undefined, 0.02); // 목걸이
  b.add("gold", new THREE.SphereGeometry(0.05, 12, 10), [-0.13, 0.02, -0.58]);
  // 꼬리.
  b.curve("orange", [[0, 0.1, 0.62], [-0.03, 0.26, 0.66], [-0.14, 0.4, 0.68], [-0.26, 0.56, 0.62], [-0.18, 0.72, 0.54], [-0.06, 0.7, 0.52]], 0.04, 24, 8);
  return { muzzle: [0, 0.04, -2.24] };
}

// 갈고리처럼 안으로 굽은 날 + 손잡이 끝 고리. 날의 앞면이 X축이 되도록 그린 뒤 돌려 앞(−Z)으로 눕힌다.
function buildKarambit(b) {
  // 날 — 앞으로 부풀었다가 아래로 말린다. 1인칭 모형과 같은 윤곽을 사람 크기로 키웠다.
  const blade = new THREE.Shape();
  blade.moveTo(0, 0.15);
  blade.quadraticCurveTo(0.33, 0.3, 0.56, 0.17);
  blade.quadraticCurveTo(0.77, 0.02, 0.66, -0.24);
  blade.quadraticCurveTo(0.59, -0.4, 0.4, -0.43);
  blade.quadraticCurveTo(0.52, -0.23, 0.43, -0.07);
  blade.quadraticCurveTo(0.33, 0.08, 0, 0.04);
  blade.closePath();
  const geo = new THREE.ExtrudeGeometry(blade, { depth: 0.022, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 2, curveSegments: 14 });
  geo.translate(0, 0, -0.011);
  b.add("gold", geo, [0, 0, -0.06], [0, Math.PI / 2, 0]);
  b.box("poly", [0.1, 0.17, 0.32], [0, 0.03, 0.16], [0.16, 0, 0], 0.03); // 검은 자루
  b.box("gold", [0.04, 0.18, 0.33], [0, 0.03, 0.16], [0.16, 0, 0], 0.006); // 패널 사이 금 라이너
  b.box("gold", [0.11, 0.16, 0.05], [0, 0.08, -0.03], undefined, 0.012); // 금 이음쇠
  const hoop = new THREE.TorusGeometry(0.1, 0.022, 10, 28);
  hoop.rotateY(Math.PI / 2);
  b.add("gold", hoop, [0, -0.07, 0.4]);
  return { muzzle: [0, 0, -0.7] };
}

function buildWaterPistol(b) {
  b.box("orange", [0.16, 0.15, 0.66], [0, 0.08, -0.12], undefined, 0.06); // 몸통
  for (let i = 0; i < 3; i++) b.box("yellow", [0.165, 0.09, 0.022], [0, 0.08, 0.03 + i * 0.05], undefined, 0.006);
  b.box("blue", [0.11, 0.09, 0.02], [0, 0.08, 0.215], undefined, 0.006);
  b.lathe("yellow", [[0, -0.84], [0.018, -0.83], [0.026, -0.78], [0.044, -0.76], [0.044, -0.71], [0.03, -0.7], [0.03, -0.58], [0.07, -0.5], [0.08, -0.44]], 12, [0, 0.09, 0]);
  b.lathe("water", [[0.01, -0.38], [0.075, -0.35], [0.105, -0.24], [0.108, -0.1], [0.09, 0.02], [0.03, 0.08], [0.01, 0.08]], 16, [0, 0.26, 0]); // 물탱크
  b.tube("blue", 0.024, 0.03, 0.06, [0, 0.26, 0.11], 10);
  b.box("blue", [0.09, 0.05, 0.2], [0, 0.17, -0.1], undefined, 0.012);
  b.box("blue", [0.12, 0.38, 0.17], [0, -0.22, 0.06], [-0.3, 0, 0], 0.035); // 손잡이
  b.box("orange", [0.13, 0.03, 0.19], [0, -0.42, 0.0], [-0.3, 0, 0], 0.01);
  b.box("yellow", [0.035, 0.03, 0.2], [0, -0.1, -0.06]); // 방아쇠울
  return { muzzle: [0, 0.09, -0.86] };
}

function buildEnergyPistol(b) {
  b.box("white", [0.14, 0.15, 0.72], [0, 0.08, -0.13], undefined, 0.035); // 외장
  b.box("dark", [0.145, 0.04, 0.56], [0, 0.055, -0.13], undefined, 0.006);
  b.box("glow", [0.15, 0.014, 0.48], [0, 0.055, -0.13], undefined, 0.002);
  b.box("dark", [0.07, 0.012, 0.5], [0, 0.158, -0.16], undefined, 0.003);
  b.box("glow", [0.026, 0.014, 0.44], [0, 0.163, -0.16], undefined, 0.002);
  b.box("dark", [0.1, 0.09, 0.012], [0, 0.08, 0.235], undefined, 0.003);
  b.box("glow", [0.07, 0.014, 0.014], [0, 0.11, 0.24], undefined, 0.002);
  b.box("glow", [0.07, 0.014, 0.014], [0, 0.08, 0.24], undefined, 0.002);
  b.box("glow", [0.07, 0.014, 0.014], [0, 0.05, 0.24], undefined, 0.002);
  for (const side of [-1, 1]) b.box("white", [0.06, 0.026, 0.32], [0, 0.08 + side * 0.075, -0.62], undefined, 0.01);
  b.tube("dark", 0.034, 0.04, 0.34, [0, 0.08, -0.62], 12);
  for (let i = 0; i < 3; i++) b.tube("glow", 0.062 - i * 0.008, 0.062 - i * 0.008, 0.016, [0, 0.08, -0.54 - i * 0.1], 16);
  b.box("dark", [0.12, 0.38, 0.17], [0, -0.22, 0.06], [-0.3, 0, 0], 0.035); // 손잡이
  b.box("glow", [0.125, 0.02, 0.18], [0, -0.38, 0.01], [-0.3, 0, 0], 0.004);
  b.box("white", [0.13, 0.03, 0.19], [0, -0.42, 0.0], [-0.3, 0, 0], 0.01);
  b.box("dark", [0.035, 0.03, 0.2], [0, -0.1, -0.06]);
  return { muzzle: [0, 0.08, -0.82] };
}

function buildSmokeLauncher(b) {
  b.box("grey", [0.22, 0.26, 0.76], [0, 0.0, -0.05], undefined, 0.06); // 몸통
  b.box("dark", [0.23, 0.04, 0.66], [0, -0.13, -0.05], undefined, 0.01);
  b.box("dark", [0.14, 0.4, 0.18], [0, -0.25, 0.32], [-0.3, 0, 0], 0.04); // 뒤 손잡이
  b.box("dark", [0.13, 0.36, 0.16], [0, -0.25, -0.78], [-0.15, 0, 0], 0.04); // 앞 손잡이
  // 분사관 + 넓은 나팔.
  b.lathe("grey", [[0.05, -1.95], [0.19, -1.95], [0.2, -1.93], [0.19, -1.9], [0.15, -1.8], [0.115, -1.68], [0.095, -1.55], [0.085, -1.42], [0.085, -0.42]], 18, [0, 0.01, 0]);
  b.lathe("dark", [[0.19, -1.945], [0.14, -1.85], [0.085, -1.73], [0, -1.68]], 18, [0, 0.01, 0]);
  for (const z of [-0.9, -1.15]) b.tube("dark", 0.098, 0.098, 0.03, [0, 0.01, z], 16);
  // 연기통 둘.
  for (const side of [-1, 1]) {
    const x = side * 0.105;
    b.lathe("white", [[0, -1.3], [0.04, -1.29], [0.078, -1.24], [0.082, -1.17], [0.082, -0.6], [0.07, -0.54], [0.03, -0.51], [0, -0.51]], 14, [x, 0.17, 0]);
    b.tube("yellow", 0.084, 0.084, 0.09, [x, 0.17, -0.97], 14);
    b.tube("red", 0.034, 0.034, 0.04, [x, 0.17, -1.37], 10);
    b.tube("metal", 0.02, 0.02, 0.08, [x, 0.17, -1.33], 8);
  }
  for (const z of [-0.68, -1.14]) b.box("dark", [0.38, 0.034, 0.05], [0, 0.265, z], undefined, 0.01);
  return { muzzle: [0, 0.01, -1.98] };
}

// 두 손으로 받쳐 든 풍선 — 큰 물방울 + 묶은 매듭.
function buildWaterBalloon(b) {
  const up = [-Math.PI / 2, 0, 0]; // 회전체의 z축을 위로 세운다
  const body = new THREE.SplineCurve([
    [0, -0.46], [0.24, -0.41], [0.39, -0.25], [0.44, -0.03], [0.4, 0.18], [0.29, 0.34], [0.16, 0.46], [0.07, 0.56], [0.05, 0.62],
  ].map(([r, z]) => new THREE.Vector2(r, z))).getPoints(24).map((p) => [Math.max(0, p.x), p.y]);
  b.lathe("water", body, 22, [0, 0, 0], up);
  b.lathe("blue", [[0.05, 0.62], [0.035, 0.65], [0.06, 0.69], [0.09, 0.74], [0.08, 0.76], [0.04, 0.74], [0, 0.72]], 12, [0, 0, 0], up);
  return { muzzle: [0, 0, -0.5] };
}

// 앞을 향해 번쩍 들어 보이는 계산기 — 상대에게 버튼과 화면이 보인다.
// 공허 메디킷 — 검은 결정 상자. 앞뒤 둥근 창에 공허 구슬이 보이고, 양옆에 빛나는 십자, 위에 결정 조각이 떠 있다.
function buildVoidMedkit(b) {
  b.box("voidShell", [1, 0.66, 0.46], [0, 0, 0], undefined, 0.05);
  b.add("voidCore", new THREE.SphereGeometry(0.17, 20, 14), [0, 0, 0]);
  for (const side of [-1, 1]) {
    const z = side * 0.235;
    b.add("voidCore", new THREE.CylinderGeometry(0.19, 0.19, 0.01, 28), [0, 0, z], [Math.PI / 2, 0, 0]);
    b.add("voidGlow", new THREE.TorusGeometry(0.2, 0.018, 8, 36), [0, 0, z]);
    b.add("voidHalo", new THREE.RingGeometry(0.06, 0.19, 36), [0, 0, z + side * 0.008], side > 0 ? undefined : [0, Math.PI, 0]);
    for (const x of [-0.35, 0.35]) {
      b.box("voidGlow", [0.17, 0.04, 0.012], [x, 0, z]);
      b.box("voidGlow", [0.04, 0.17, 0.012], [x, 0, z]);
    }
    for (const y of [-0.28, 0.28]) b.box("voidTrim", [0.82, 0.04, 0.012], [0, y, z]);
  }
  const shard = new THREE.OctahedronGeometry(0.05).scale(0.7, 1.7, 0.7);
  for (const [x, y] of [[-0.28, 0.46], [0, 0.5], [0.28, 0.46]]) b.add("voidGlow", shard.clone(), [x, y, 0]);
  return { muzzle: [0, 0, -0.3] };
}
// 월광 메디킷(신성, 달빛 뽑기) — 1인칭 viewmodel.js의 moonbeamShell과 같은 짜임: 밤하늘 에나멜 원반에 은 테 · 잔 홈, 앞뒤 면에 달의
// 모양 여덟과 월장석 진주, 은 초승달 덮개와 빛나는 네 갈래 별, 위에 회중시계 용두와 고리. 달빛 뽑기 스킨이지만 새로 깎은 모양이라
// 달빛으로 다시 칠하지 않는다(ownLook).
function buildMoonbeamMedkit(b) {
  b.lathe("moonSky", [[0, -0.1], [0.3, -0.095], [0.4, -0.07], [0.44, -0.035], [0.44, 0.035], [0.4, 0.07], [0.3, 0.095], [0, 0.1]], 40);
  for (const z of [-0.075, 0.075]) b.add("moonSilver", new THREE.TorusGeometry(0.43, 0.022, 8, 56), [0, 0, z]);
  b.tube("moonSilver", 0.445, 0.445, 0.06, [0, 0, 0], 48);
  const star = (r, inner) => {
    const s = new THREE.Shape();
    for (let i = 0; i < 8; i++) {
      const a = Math.PI / 2 + (i / 8) * Math.PI * 2;
      const rr = i % 2 ? r * inner : r;
      if (i === 0) s.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
      else s.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    s.closePath();
    return s;
  };
  const crescent = new THREE.Shape();
  crescent.absarc(0, 0, 0.24, 0, Math.PI * 2, false);
  const hole = new THREE.Path();
  hole.absarc(0.09, 0.03, 0.19, 0, Math.PI * 2, true);
  crescent.holes.push(hole);
  for (const side of [-1, 1]) {
    const z = side * 0.1;
    const face = side > 0 ? [0, 0, 0] : [0, Math.PI, 0];
    b.add("moonNavy", new THREE.CircleGeometry(0.36, 40), [0, 0, z], face);
    b.add("moonGlow", new THREE.SphereGeometry(0.13, 20, 14).scale(1, 1, 0.55), [0, 0.03, z]);
    b.add("moonSilver", new THREE.ExtrudeGeometry(crescent, { depth: 0.02, bevelEnabled: false, curveSegments: 20 }).rotateZ(0.5), [-0.03 * side, 0.01, z + side * 0.01], face);
    b.add("moonGlow", new THREE.ExtrudeGeometry(star(0.13, 0.3), { depth: 0.02, bevelEnabled: false }), [0.06 * side, -0.02, z + side * 0.025], face);
    for (let i = 0; i < 8; i++) {
      const a = Math.PI / 2 + (i / 8) * Math.PI * 2;
      b.add("moonGlow", new THREE.SphereGeometry(0.026, 10, 8).scale(1, 1, 0.5), [Math.cos(a) * 0.4, Math.sin(a) * 0.4, z * 0.98]);
    }
  }
  b.tube("moonSilver", 0.03, 0.03, 0.08, [0, 0.47, 0], 12, [Math.PI / 2, 0, 0]);
  b.tube("moonSilver", 0.055, 0.055, 0.05, [0, 0.53, 0], 16, [Math.PI / 2, 0, 0]);
  b.add("moonSilver", new THREE.TorusGeometry(0.08, 0.016, 8, 24).scale(1, 0.85, 1), [0, 0.64, 0]);
  b.add("moonGlow", new THREE.ExtrudeGeometry(star(0.06, 0.38), { depth: 0.012, bevelEnabled: false }), [0.12, 0.45, 0.02]);
  return { muzzle: [0, 0, -0.3] };
}
function buildCalculator(b) {
  b.box("dark", [0.96, 1.36, 0.1], [0, 0, 0], undefined, 0.04);
  b.box("poly", [0.86, 1.26, 0.012], [0, 0, -0.052], undefined, 0.004);
  b.box("lcd", [0.72, 0.28, 0.014], [0, 0.42, -0.056], undefined, 0.004);
  b.box("metal", [0.32, 0.05, 0.014], [0.18, 0.61, -0.056], undefined, 0.004); // 태양 전지
  for (let row = 0; row < 5; row++) {
    for (let col = 0; col < 4; col++) {
      const mat = col === 3 ? "orange" : row === 0 ? (col === 0 ? "red" : "grey") : "dark";
      b.box(mat, [0.15, 0.1, 0.024], [(col - 1.5) * 0.19, 0.14 - row * 0.15, -0.066], undefined, 0.012);
    }
  }
  return { muzzle: [0, 0, -0.2] };
}

// 컴퓨터 — 두 손으로 앞에 펴 든 노트북. 사수 쪽이 화면이고, 상대에게는 빨간 십자가 찍힌 뒷면이 보인다.
function buildComputerMedkit(b) {
  b.box("ivory", [1.3, 0.9, 0.08], [0, 0.34, -0.1], [-0.1, 0, 0], 0.03);
  b.box("lcd", [1.08, 0.7, 0.012], [0, 0.34, -0.055], [-0.1, 0, 0]);
  b.box("red", [0.38, 0.11, 0.012], [0, 0.34, -0.15], [-0.1, 0, 0]);
  b.box("red", [0.11, 0.38, 0.012], [0, 0.34, -0.15], [-0.1, 0, 0]);
  b.box("ivory", [1.3, 0.08, 0.78], [0, -0.16, 0.3], undefined, 0.03);
  b.box("grey", [1.12, 0.012, 0.42], [0, -0.115, 0.22]);
  return { muzzle: [0, 0, -0.2] };
}
// 미야옹 — 품에 안은 치즈 태비 고양이. 얼굴이 앞을 보고, 상대에게도 귀와 줄무늬, 수염, 말려 올라간 꼬리가 보인다.
function buildMeowMedkit(b) {
  const blob = (mat, [rx, ry, rz], pos) => b.add(mat, new THREE.SphereGeometry(1, 18, 14).scale(rx, ry, rz), pos);
  blob("orange", [0.34, 0.33, 0.58], [0, -0.16, 0.34]); // 몸
  blob("ivory", [0.26, 0.28, 0.24], [0, -0.2, -0.14]); // 가슴 털
  blob("orange", [0.34, 0.29, 0.3], [0, 0.26, -0.3]); // 머리
  blob("orange", [0.14, 0.13, 0.15], [-0.25, 0.17, -0.32]); // 볼
  blob("orange", [0.14, 0.13, 0.15], [0.25, 0.17, -0.32]);
  blob("ivory", [0.15, 0.1, 0.1], [0, 0.15, -0.54]); // 주둥이
  for (const s of [-1, 1]) {
    b.add("orange", new THREE.ConeGeometry(0.135, 0.28, 4), [s * 0.2, 0.61, -0.28], [0, 0, -s * 0.22]);
    b.add("pink", new THREE.ConeGeometry(0.08, 0.19, 4), [s * 0.2, 0.58, -0.36], [0, 0, -s * 0.22]);
    blob("mint", [0.072, 0.072, 0.03], [s * 0.145, 0.3, -0.565]); // 눈
    blob("dark", [0.03, 0.062, 0.018], [s * 0.145, 0.3, -0.595]);
    blob("orange", [0.09, 0.16, 0.09], [s * 0.15, -0.46, -0.16]); // 앞다리
    blob("ivory", [0.092, 0.07, 0.11], [s * 0.15, -0.58, -0.2]);
    for (let i = 0; i < 3; i++) b.box("white", [0.3, 0.008, 0.008], [s * 0.31, 0.17 - i * 0.03, -0.53], [0, 0, s * (i - 1) * 0.16], 0.002); // 수염
    for (let i = 0; i < 3; i++) blob("tan", [0.045, 0.15, 0.05], [s * 0.3, -0.12, 0.14 + i * 0.2]); // 옆구리 줄무늬 — 몸에 반쯤 묻힌다
  }
  blob("pink", [0.035, 0.024, 0.016], [0, 0.2, -0.635]);
  for (const x of [-0.09, 0, 0.09]) blob("tan", [0.028, 0.02, 0.14], [x, 0.53, -0.3]); // 이마 줄무늬
  for (let i = 0; i < 4; i++) blob("tan", [0.2, 0.03, 0.05], [0, 0.155, 0.08 + i * 0.19]); // 등 줄무늬
  b.tube("red", 0.235, 0.235, 0.07, [0, 0.0, -0.17], 18, [0.9, 0, 0]); // 목걸이
  blob("gold", [0.06, 0.06, 0.06], [0, -0.09, -0.38]);
  const tail = new THREE.CatmullRomCurve3([[0, -0.08, 0.86], [0.16, -0.04, 1.02], [0.32, 0.16, 1.02], [0.34, 0.42, 0.92], [0.24, 0.56, 0.84]].map((p) => new THREE.Vector3(...p)));
  b.add("orange", new THREE.TubeGeometry(tail, 18, 0.055, 8, false));
  blob("orange", [0.055, 0.055, 0.055], [0.24, 0.56, 0.84]);
  return { muzzle: [0, 0, -0.5] };
}
// 천사의 보우 — 금 활대 위아래로 앞을 향해 펼친 날개 + 빛 고리. 왼손이 활 가운데를, 오른손이 시위를 잡는다.
function buildAngelBow(b) {
  const limb = (s) => [[0, 0.1 * s, 0], [0.02, 0.6 * s, -0.08], [0.03, 1.1 * s, -0.26], [0.01, 1.5 * s, -0.5]];
  for (const s of [1, -1]) b.curve("gold", limb(s), 0.03, 20);
  b.box("white", [0.1, 0.36, 0.11], [0, 0, 0], undefined, 0.03); // 쥠쇠
  for (const y of [-0.13, 0.13]) b.box("gold", [0.11, 0.04, 0.12], [0, y, 0], undefined, 0.008);
  b.curve("gold", [[0.01, 1.5, -0.5], [0, 0, 0.5]], 0.006, 2, 5); // 당겨진 시위
  b.curve("gold", [[0.01, -1.5, -0.5], [0, 0, 0.5]], 0.006, 2, 5);
  b.tube("white", 0.012, 0.012, 1.6, [0, 0, -0.3], 6); // 화살
  b.tube("gold", 0.002, 0.03, 0.12, [0, 0, -1.16], 8);
  // 깃털 — 활대에서 앞으로 뻗는다.
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.bezierCurveTo(0.2, 0.16, 0.22, 0.7, 0.04, 1);
  shape.bezierCurveTo(-0.14, 0.8, -0.18, 0.2, 0, 0);
  const basis = new THREE.Matrix4();
  for (const s of [1, -1]) {
    const path = new THREE.CatmullRomCurve3(limb(s).map((p) => new THREE.Vector3(...p)));
    for (const [count, from, to, base, grow] of [[10, 0.14, 1, 0.34, 0.56], [8, 0.12, 0.86, 0.2, 0.24]]) {
      for (let i = 0; i < count; i++) {
        const k = i / (count - 1);
        const at = path.getPoint(from + (to - from) * k);
        const y = new THREE.Vector3(-0.1, s * (0.28 + k * 1.1), -1 + k * 0.45).normalize();
        const z = new THREE.Vector3(1, 0.1, 0).normalize();
        const x = new THREE.Vector3().crossVectors(y, z).normalize();
        z.crossVectors(x, y);
        const length = base + grow * Math.sin(Math.pow(k, 0.8) * Math.PI * 0.82);
        const geo = new THREE.ShapeGeometry(shape, 6);
        geo.scale(length * 1.15, length, 1);
        geo.applyMatrix4(basis.makeBasis(x, y, z));
        b.add("feather", geo, [at.x, at.y, at.z]);
      }
    }
  }
  const halo = new THREE.TorusGeometry(0.2, 0.012, 8, 32);
  halo.rotateX(Math.PI / 2);
  b.add("gold", halo, [0.01, 1.74, -0.5]);
  return { muzzle: [0, 0, -1.24] };
}

// 입에 대고 외치는 확성기.
function buildSpeakerphone(b) {
  b.lathe("white", [[0.42, -1.0], [0.4, -0.94], [0.33, -0.72], [0.25, -0.44], [0.17, -0.17], [0.135, 0.03], [0.13, 0.26], [0.08, 0.3], [0.08, 0.42], [0, 0.46]], 22);
  b.lathe("red", [[0.43, -1.02], [0.44, -1.0], [0.42, -0.9], [0.4, -0.9]], 22);
  b.lathe("red", [[0.29, -0.5], [0.3, -0.5], [0.25, -0.38], [0.24, -0.38]], 22);
  b.lathe("dark", [[0, -0.52], [0.17, -0.6], [0.34, -0.87], [0.41, -1.01]], 22);
  b.box("white", [0.2, 0.18, 0.38], [0, -0.15, 0.1], undefined, 0.04); // 전지 칸
  b.box("dark", [0.13, 0.36, 0.17], [0, -0.35, 0.16], [-0.25, 0, 0], 0.04); // 손잡이
  return { muzzle: [0, 0, -1.04] };
}

// 입에 대고 부는 뿔피리 — 끝으로 갈수록 굵어지고 넓은 쪽 끝엔 금테를 둘렀다.
function buildBeastHorn(b) {
  const path = new THREE.CatmullRomCurve3([[0, -0.1, 0.4], [0.04, -0.1, 0], [0.1, 0.03, -0.44], [0.1, 0.32, -0.84], [0, 0.68, -1.04]].map((p) => new THREE.Vector3(...p)));
  for (let i = 0; i < 16; i++) { // 마디 — 굵기가 다른 짧은 관을 곡선 따라 잇는다
    const t0 = i / 16;
    const t1 = (i + 1) / 16;
    const a = path.getPointAt(t0);
    const c = path.getPointAt(t1);
    const r0 = 0.055 + 0.25 * Math.pow(t0, 1.5);
    const r1 = 0.055 + 0.25 * Math.pow(t1, 1.5);
    const len = a.distanceTo(c);
    const geo = new THREE.CylinderGeometry(r1, r0, len * 1.08, 16, 1, true);
    geo.translate(0, len / 2, 0);
    geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), c.clone().sub(a).normalize()));
    b.add(i < 4 ? "wood" : i % 3 === 2 ? "tan" : "ivory", geo, [a.x, a.y, a.z]);
  }
  const end = path.getPointAt(1);
  const dir = path.getTangentAt(1);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir);
  const rim = new THREE.TorusGeometry(0.305, 0.022, 8, 28);
  rim.applyQuaternion(q);
  b.add("gold", rim, [end.x, end.y, end.z]);
  const hole = new THREE.CircleGeometry(0.3, 24);
  hole.applyQuaternion(q);
  b.add("dark", hole, [end.x, end.y, end.z]);
  const m = path.getPointAt(0.45);
  const midRing = new THREE.TorusGeometry(0.135, 0.016, 8, 22);
  midRing.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), path.getTangentAt(0.45)));
  b.add("gold", midRing, [m.x, m.y, m.z]);
  return { muzzle: [end.x, end.y, end.z] };
}

// 도트 그림(src/skinArt.js)의 사각형을 그대로 상자로 찍는다 — 모서리를 둥글리지 않아야 도트로 보인다.
const PIXEL_MAT = {
  D: "dark", M: "blue", L: "white", A: "red", C: "glow", S: "metal", R: "red", O: "orange", Y: "yellow", G: "grey", E: "red",
  K: "dark", P: "voidShell", V: "voidGlow", T: "gold", H: "yellow", W: "white",
  N: "olive", B: "slimeSolid",
};
function buildPixelSniper(b) {
  const p = 0.06; // 도트 한 칸
  const rear = 1.24;
  const top = 0.14;
  const put = (rects, shiftCol = 0, shiftRow = 0) => {
    for (const [col, row, w, h, key] of rects) {
      b.add(PIXEL_MAT[key], new THREE.BoxGeometry(0.17, h * p, w * p), [
        0, top - (row + shiftRow + (h - 1) / 2) * p, rear - (col + shiftCol + (w - 1) / 2) * p,
      ]);
    }
  };
  put(PIXEL_SNIPER_ART);
  put(PIXEL_SNIPER_MAG, 17, 6);
  // 네모난 조준경.
  b.add("blue", new THREE.BoxGeometry(0.2, 0.2, 0.84), [0, 0.38, -0.2]);
  b.add("white", new THREE.BoxGeometry(0.22, 0.22, 0.08), [0, 0.38, -0.66]);
  b.add("white", new THREE.BoxGeometry(0.22, 0.22, 0.08), [0, 0.38, 0.26]);
  b.add("glow", new THREE.BoxGeometry(0.14, 0.14, 0.01), [0, 0.38, -0.705]);
  b.add("dark", new THREE.BoxGeometry(0.1, 0.1, 0.5), [0, 0.22, -0.2]);
  return { muzzle: [0, 0.02, -2.5] };
}

function buildNeonKnife(b) {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0.09);
  shape.lineTo(0.56, 0.08);
  shape.quadraticCurveTo(0.8, 0.05, 0.98, 0);
  shape.quadraticCurveTo(0.78, -0.06, 0.54, -0.08);
  shape.lineTo(0, -0.1);
  shape.closePath();
  const blade = new THREE.ExtrudeGeometry(shape, { depth: 0.03, bevelEnabled: false, curveSegments: 8 });
  blade.translate(0, 0, -0.015);
  b.add("neon", blade, [0, 0.14, 0], [0, Math.PI / 2, 0]);
  b.box("dark", [0.16, 0.2, 0.05], [0, 0.14, 0.03], undefined, 0.012); // 날밑
  b.box("glow", [0.17, 0.02, 0.06], [0, 0.23, 0.03], undefined, 0.004);
  b.box("poly", [0.1, 0.1, 0.34], [0, 0.14, 0.22], undefined, 0.03); // 손잡이
  for (let i = 0; i < 3; i++) b.box("glow", [0.105, 0.105, 0.016], [0, 0.14, 0.12 + i * 0.09], undefined, 0.004);
  return { muzzle: [0, 0.14, -1.0] };
}

function buildSlimeMachine(b) {
  for (let i = 0; i < 6; i++) { // 슬라임이 찬 투명관 여섯 개
    const a = (i / 6) * Math.PI * 2;
    const x = Math.cos(a) * 0.12;
    const y = Math.sin(a) * 0.12;
    b.tube("slimeSolid", 0.022, 0.022, 1.48, [x, y, -1.05], 8);
    b.tube("slime", 0.044, 0.044, 1.5, [x, y, -1.05]);
  }
  b.tube("purple", 0.2, 0.2, 0.08, [0, 0, -1.7]);
  b.tube("purple", 0.2, 0.2, 0.08, [0, 0, -1.0]);
  b.tube("purple", 0.23, 0.23, 0.5, [0, 0, -0.08], 18); // 몸통
  b.box("purple", [0.36, 0.4, 0.46], [0, -0.02, 0.36], undefined, 0.06);
  b.box("slime", [0.36, 0.44, 0.52], [-0.32, -0.2, 0.16], undefined, 0.05); // 슬라임 통
  b.box("slimeSolid", [0.3, 0.3, 0.44], [-0.32, -0.25, 0.16], undefined, 0.04);
  b.box("poly", [0.38, 0.05, 0.54], [-0.32, 0.03, 0.16], undefined, 0.01);
  b.box("poly", [0.13, 0.4, 0.17], [0, -0.32, 0.6], [-0.2, 0, 0], 0.04); // 뒤 손잡이
  b.box("poly", [0.06, 0.06, 0.62], [0, 0.3, -0.18], undefined, 0.02); // 위 운반 손잡이
  b.box("poly", [0.06, 0.12, 0.06], [0, 0.24, -0.46], undefined, 0.02);
  b.box("poly", [0.06, 0.12, 0.06], [0, 0.24, 0.1], undefined, 0.02);
  for (let i = 0; i < 3; i++) b.add("slimeSolid", new THREE.SphereGeometry(0.04 - i * 0.006, 8, 6), [-0.1 + i * 0.1, -0.16 - i * 0.05, -1.78]);
  return { muzzle: [0, 0, -1.84] };
}

function buildBubbleCannon(b) {
  b.lathe("purple", [[0.08, -1.92], [0.26, -1.92], [0.28, -1.9], [0.27, -1.86], [0.2, -1.72], [0.15, -1.52], [0.13, -1.2], [0.13, -0.3]], 20, [0, 0.07, 0]);
  b.lathe("dark", [[0.26, -1.915], [0.17, -1.75], [0.1, -1.6], [0, -1.55]], 20, [0, 0.07, 0]);
  b.tube("aqua", 0.28, 0.28, 0.03, [0, 0.07, -1.9], 22);
  for (const z of [-1.46, -1.2]) b.tube("pink", 0.14, 0.14, 0.05, [0, 0.07, z], 16);
  b.box("purple", [0.23, 0.28, 0.9], [0, 0.04, 0.0], undefined, 0.08); // 리시버
  b.tube("water", 0.11, 0.11, 0.62, [0, 0.31, -0.74], 14); // 비눗물 통
  b.tube("pink", 0.118, 0.118, 0.05, [0, 0.31, -1.05], 14);
  b.tube("pink", 0.118, 0.118, 0.05, [0, 0.31, -0.42], 14);
  b.box("aqua", [0.2, 0.18, 0.56], [0, -0.1, -0.9], undefined, 0.06); // 펌프
  for (let z = -1.12; z < -0.7; z += 0.1) b.box("pink", [0.215, 0.03, 0.03], [0, -0.1, z], undefined, 0.01);
  b.box("aqua", [0.15, 0.44, 0.2], [0, -0.3, 0.45], [-0.36, 0, 0], 0.04); // 손잡이
  b.box("purple", [0.18, 0.34, 0.62], [0, -0.04, 1.0], undefined, 0.07); // 개머리판
  b.box("pink", [0.19, 0.4, 0.06], [0, -0.06, 1.33], undefined, 0.025);
  return { muzzle: [0, 0.07, -1.95] };
}

function buildCandyLauncher(b) {
  b.box("pink", [0.22, 0.28, 0.86], [0, 0.0, -0.22], undefined, 0.07); // 통통한 몸통
  b.box("white", [0.23, 0.05, 0.56], [0, 0.145, -0.22], undefined, 0.01);
  b.tube("white", 0.07, 0.062, 0.86, [0, -0.01, -1.06], 14); // 지팡이 사탕 총열
  for (let i = 0; i < 8; i++) b.tube("red", 0.073, 0.073, 0.04, [0, -0.01, -0.72 - i * 0.1], 14, [0.35, 0, 0]);
  b.tube("pink", 0.1, 0.075, 0.08, [0, -0.01, -1.52], 14);
  // 사탕이 비치는 유리병 + 뚜껑 + 막대 사탕 — 몸통 왼쪽 위에 얹혀 있다.
  const jar = [-0.2, 0.16, -0.3];
  b.lathe("water", [[0.03, 0], [0.12, 0.03], [0.15, 0.16], [0.15, 0.34], [0.12, 0.44], [0.03, 0.46]], 14, jar, [-Math.PI / 2, 0, 0]);
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4;
    const candy = new THREE.SphereGeometry(0.052, 8, 6);
    b.add(["red", "yellow", "mint", "pink"][i % 4], candy, [jar[0] + Math.cos(a) * 0.075, 0.23 + (i / 9) * 0.28, jar[2] + Math.sin(a) * 0.075]);
  }
  b.tube("mint", 0.16, 0.16, 0.05, [jar[0], 0.64, jar[2]], 14, [Math.PI / 2, 0, 0]);
  b.tube("white", 0.012, 0.012, 0.24, [jar[0], 0.78, jar[2]], 6, [Math.PI / 2, 0, 0]);
  b.tube("pink", 0.13, 0.13, 0.04, [jar[0], 0.96, jar[2]], 18);
  b.tube("white", 0.085, 0.085, 0.045, [jar[0], 0.96, jar[2]], 18);
  b.tube("yellow", 0.04, 0.04, 0.05, [jar[0], 0.96, jar[2]], 12);
  b.box("mint", [0.15, 0.44, 0.2], [0, -0.31, 0.2], [-0.36, 0, 0], 0.04); // 손잡이
  b.tube("yellow", 0.08, 0.08, 0.5, [0, -0.46, 0.6], 14, [0.2, 0, 0]); // 레몬색 가스통
  b.box("mint", [0.04, 0.03, 0.32], [0, -0.2, 0.02]);
  b.box("pink", [0.16, 0.3, 0.46], [0, -0.02, 0.5], undefined, 0.05); // 뒷몸
  return { muzzle: [0, -0.01, -1.58] };
}

// 레트로 강력총 — 긴 팔각 총열, 금띠, 민짜 실린더, 뒤로 젖힌 공이치기, 밑이 벌어진 상아 손잡이.
function buildRetroStrongGun(b) {
  b.tube("nickel", 0.058, 0.05, 0.64, [0, 0.08, -0.64], 8); // 팔각 총열
  b.tube("gold", 0.062, 0.062, 0.03, [0, 0.08, -0.95], 8);
  b.tube("gold", 0.066, 0.066, 0.025, [0, 0.08, -0.33], 8);
  b.tube("nickel", 0.026, 0.026, 0.42, [0.06, 0.0, -0.54], 10); // 탄피 배출대
  b.box("gold", [0.014, 0.05, 0.07], [0, 0.15, -0.92]); // 가늠쇠
  b.box("caseHard", [0.14, 0.24, 0.07], [0, 0.04, -0.33]); // 프레임 앞
  b.box("caseHard", [0.12, 0.06, 0.44], [0, -0.1, -0.12]); // 프레임 아래
  b.box("nickel", [0.1, 0.03, 0.44], [0, 0.185, -0.1]); // 윗띠
  b.box("caseHard", [0.15, 0.3, 0.08], [0, 0.03, 0.1], undefined, 0.03); // 뒤 방패판
  b.tube("nickel", 0.125, 0.125, 0.2, [0, 0.03, -0.12], 16); // 실린더
  for (const z of [-0.21, -0.03]) b.tube("gold", 0.128, 0.128, 0.016, [0, 0.03, z], 16);
  b.box("nickel", [0.05, 0.15, 0.04], [0, 0.2, 0.17], [0.75, 0, 0], 0.012); // 젖혀진 공이치기
  b.box("nickel", [0.06, 0.02, 0.09], [0, 0.26, 0.24], [0.2, 0, 0], 0.008);
  b.box("gold", [0.03, 0.025, 0.24], [0, -0.17, -0.03]); // 방아쇠울
  b.box("ivory", [0.12, 0.3, 0.16], [0, -0.19, 0.08], [-0.25, 0, 0], 0.04); // 쟁기 손잡이
  b.box("ivory", [0.125, 0.16, 0.22], [0, -0.33, 0.14], [-0.42, 0, 0], 0.05);
  b.box("gold", [0.06, 0.02, 0.24], [0, -0.415, 0.175], [-0.42, 0, 0], 0.008);
  return { muzzle: [0, 0.08, -0.98] };
}

// 공허 핸드건(핸드건) — 위로 갈라진 흑요석 슬라이드 사이로 공허가 빛나고, 총구가 세로로 찢어진 눈이다.
function buildVoidSlitHandgun(b) {
  for (const x of [-1, 1]) b.box("voidShell", [0.064, 0.15, 0.74], [x * 0.042, 0.08, -0.13], undefined, 0.016);
  b.box("voidGlow", [0.02, 0.03, 0.72], [0, 0.13, -0.13], undefined, 0.004);
  b.box("voidTrim", [0.13, 0.08, 0.5], [0, -0.03, -0.05], undefined, 0.014);
  b.tube("voidTrim", 0.04, 0.036, 0.22, [0, 0.07, -0.6], 6);
  b.add("voidShell", new THREE.TorusGeometry(0.045, 0.01, 5, 14).scale(0.62, 1.3, 1), [0, 0.07, -0.71]);
  b.box("voidGlow", [0.012, 0.08, 0.01], [0, 0.07, -0.715], undefined, 0.002);
  b.box("voidShell", [0.12, 0.38, 0.17], [0, -0.22, 0.06], [-0.3, 0, 0], 0.03);
  for (const x of [-1, 1]) b.box("voidGlow", [0.008, 0.012, 0.14], [x * 0.062, -0.2, 0.06], [0.6, 0, 0], 0.002);
  return { muzzle: [0, 0.07, -0.74] };
}

// 픽셀 수류탄 — 칸으로 쌓은 국방색 공에 레버와 노란 핀.
function buildPixelGrenade(b) {
  const p = 0.07;
  for (let y = -2; y <= 2; y++) {
    for (let x = -2; x <= 2; x++) {
      for (let z = -2; z <= 2; z++) {
        if (x * x + y * y * 0.8 + z * z > 5.4) continue;
        b.add(y % 2 ? "slimeSolid" : "olive", new THREE.BoxGeometry(p, p, p), [x * p, y * p, z * p]);
      }
    }
  }
  b.add("metal", new THREE.BoxGeometry(0.1, 0.08, 0.1), [0, 0.2, 0]);
  b.add("metal", new THREE.BoxGeometry(0.05, 0.24, 0.04), [0, 0.08, 0.2]);
  b.add("yellow", new THREE.TorusGeometry(0.05, 0.012, 4, 4), [0.1, 0.24, 0]);
  return { muzzle: [0, 0, -0.4] };
}

// 레트로 RPG — 곧고 긴 올리브색 발사관, 뒤의 철사 고리, 나무 어깨받침, 노란 띠의 옛 로켓.
function buildRetroRpg(b) {
  b.lathe("olive", [[0.14, -0.95], [0.175, -0.95], [0.175, -0.87], [0.155, -0.86], [0.155, 0.85], [0.18, 0.96], [0.195, 1.03]], 22);
  b.add("metal", new THREE.TorusGeometry(0.25, 0.01, 6, 30), [0, 0, 1.0]);
  for (let i = 0; i < 3; i++) {
    const a = Math.PI / 2 + (i / 3) * Math.PI * 2;
    b.box("metal", [0.012, 0.1, 0.012], [Math.cos(a) * 0.2, Math.sin(a) * 0.2, 1.0], [0, 0, a - Math.PI / 2], 0.003);
  }
  for (const z of [-0.78, -0.18, 0.18, 0.7]) b.tube("dark", 0.17, 0.17, 0.05, [0, 0, z], 22);
  b.tube("yellow", 0.16, 0.16, 0.04, [0, 0, -0.95], 22);
  b.lathe("wood", [[0.155, 0.3], [0.2, 0.32], [0.205, 0.6], [0.155, 0.62]], 22);
  b.box("olive", [0.07, 0.12, 0.2], [-0.2, -0.04, -0.06], undefined, 0.012);
  const R = 0.25;
  const L = 0.62;
  const bend = (R * R + L * L) / (2 * R);
  const nose = [];
  for (let i = 8; i >= 0; i--) {
    const s = (0.6 * i) / 8;
    nose.push([Math.sqrt(bend * bend - s * s) + R - bend, -1.25 - s]);
  }
  b.lathe("olive", [...nose, [0.24, -1.15], [0.18, -1.03], [0.14, -0.98]], 22);
  b.tube("yellow", 0.252, 0.252, 0.035, [0, 0, -1.22], 22);
  b.box("wood", [0.13, 0.36, 0.17], [0, -0.3, 0.05], [-0.25, 0, 0], 0.04);
  b.box("wood", [0.13, 0.32, 0.16], [0, -0.28, -0.55], [-0.12, 0, 0], 0.04);
  return { muzzle: [0, 0, -1.84] };
}

// 픽셀 스프레이 — 도트 몸통, 옆구리의 네 발, 굵은 도트 총열.
function buildPixelSpray(b) {
  const p = 0.03;
  const place = (rects, top, rear, width) => {
    for (const [col, row, w, h, key] of rects) {
      b.add(PIXEL_MAT[key], new THREE.BoxGeometry(width, h * p, w * p), [0, top - (row + (h - 1) / 2) * p, rear - (col + (w - 1) / 2) * p]);
    }
  };
  place(PIXEL_SPRAY_BODY, 0.12, 0.2, 0.28);
  place(PIXEL_SPRAY_SHELLS, 0.12, 0.2, 0.3);
  place(PIXEL_SPRAY_GRIP, -0.12, 0.4, 0.16);
  b.box("blue", [0.2, 0.2, 0.66], [0, 0.0, -0.52], undefined, 0.004);
  b.box("white", [0.2, 0.03, 0.66], [0, 0.09, -0.52], undefined, 0.002);
  for (const z of [-0.3, -0.62]) b.box("metal", [0.21, 0.21, 0.06], [0, 0.0, z], undefined, 0.002);
  b.box("dark", [0.22, 0.22, 0.1], [0, 0.0, -0.86], undefined, 0.004);
  for (const [x, y] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) b.box("yellow", [0.05, 0.05, 0.02], [x * 0.045, y * 0.045, -0.915], undefined, 0.002);
  return { muzzle: [0, 0, -0.95] };
}

// 크리스탈 강력 총 — 뼈대 사이에 끼운 굵은 결정 기둥과 보석 실린더, 총구의 결정 왕관으로 멀리서도 알아본다.
function buildCrystalStrongGun(b) {
  const Y = 0.12;
  shardZ(b, "crystal", 0.088, 0.78, [0, Y, -0.68]);
  b.tube("crystalGlow", 0.02, 0.02, 0.72, [0, Y, -0.68], 6);
  b.box("dark", [0.085, 0.045, 0.82], [0, 0.235, -0.68], undefined, 0.012); // 위 리브
  b.box("crystalGlow", [0.022, 0.008, 0.76], [0, 0.26, -0.68], undefined, 0.002);
  b.box("dark", [0.075, 0.06, 0.8], [0, -0.03, -0.67], undefined, 0.012); // 아래 받침
  b.tube("nickel", 0.016, 0.016, 0.66, [0, -0.075, -0.6], 10); // 추출봉
  for (const z of [-0.54, -0.82]) {
    b.add("nickel", new THREE.TorusGeometry(0.098, 0.01, 6, 6), [0, Y, z]);
    b.box("dark", [0.03, 0.05, 0.04], [0, 0.215, z], undefined, 0.008);
    b.box("dark", [0.03, 0.05, 0.04], [0, 0.02, z], undefined, 0.008);
  }
  b.add("nickel", new THREE.TorusGeometry(0.112, 0.018, 6, 6), [0, Y, -1.1]);
  for (let i = 0; i < 6; i++) { // 총구의 결정 왕관
    const a = ((i + 0.5) / 6) * Math.PI * 2;
    const r = 0.112;
    shardZ(b, i % 2 ? "crystalViolet" : "crystal", i % 2 ? 0.018 : 0.024, i % 2 ? 0.09 : 0.14, [Math.cos(a) * r, Y + Math.sin(a) * r, -1.17], [Math.sin(a) * 0.36, -Math.cos(a) * 0.36, 0]);
  }
  b.box("dark", [0.13, 0.34, 0.05], [0, 0.07, -0.31], undefined, 0.012); // 뼈대 앞
  b.box("dark", [0.13, 0.38, 0.24], [0, 0.04, 0.12], undefined, 0.02); // 뼈대 뒤
  b.box("dark", [0.12, 0.05, 0.5], [0, 0.235, -0.08], undefined, 0.012); // 윗띠
  b.box("dark", [0.12, 0.05, 0.5], [0, -0.13, -0.08], undefined, 0.012); // 아랫띠
  b.lathe("crystal", [[0.09, -0.25], [0.14, -0.25], [0.158, -0.22], [0.158, -0.04], [0.14, -0.01], [0.09, -0.01]], 12, [0, 0.04, 0]);
  b.tube("dark", 0.095, 0.095, 0.25, [0, 0.04, -0.13], 12);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    b.tube("crystalViolet", 0.03, 0.03, 0.23, [Math.cos(a) * 0.1, 0.04 + Math.sin(a) * 0.1, -0.13], 6);
  }
  b.box("nickel", [0.04, 0.04, 0.03], [0, 0.18, 0.25], [0.8, 0, 0], 0.01); // 공이치기
  shardZ(b, "crystal", 0.02, 0.09, [0, 0.24, 0.31], [-0.8, 0, 0]);
  b.box("nickel", [0.03, 0.025, 0.24], [0, -0.2, -0.03]); // 방아쇠울
  b.box("dark", [0.12, 0.38, 0.18], [0, -0.28, 0.14], [-0.28, 0, 0], 0.04); // 손잡이
  for (const x of [-1, 1]) b.box("crystalGlow", [0.008, 0.2, 0.012], [x * 0.062, -0.28, 0.14], [-0.28, 0, 0], 0.002);
  shardZ(b, "crystalViolet", 0.026, 0.05, [0, -0.5, 0.2], [Math.PI / 2, 0, 0]);
  return { muzzle: [0, Y, -1.24] };
}

// 대포 발사기 — 주철 포신을 나무 포가에 얹었다. 멀리서도 바퀴와 포구 입술로 알아본다.
function buildCannonLauncher(b) {
  b.lathe("metal", [
    [0.12, -1.3], [0.195, -1.3], [0.215, -1.28], [0.215, -1.24], [0.185, -1.18], [0.16, -1.05], [0.16, -0.7], [0.175, -0.68],
    [0.175, -0.62], [0.17, -0.6], [0.19, -0.26], [0.21, -0.24], [0.235, -0.2], [0.235, -0.13], [0.215, -0.1], [0.2, -0.02],
    [0.14, 0.08], [0.06, 0.13], [0.05, 0.16], [0.085, 0.2], [0.085, 0.24], [0, 0.28],
  ], 22);
  b.lathe("poly", [[0, -0.95], [0.115, -0.95], [0.115, -1.27], [0.12, -1.3]], 18); // 포강
  for (const [r, z] of [[0.18, -0.65], [0.238, -0.165]]) b.tube("gold", r, r, 0.035, [0, 0, z], 22);
  b.tube("gold", 0.218, 0.218, 0.03, [0, 0, -1.26], 22);
  b.tube("metal", 0.05, 0.05, 0.58, [0, -0.04, -0.42], 10, [0, Math.PI / 2, 0]); // 포이
  for (const side of [-1, 1]) {
    b.box("wood", [0.06, 0.26, 1.0], [side * 0.21, -0.2, -0.36], undefined, 0.012); // 볼판
    for (const z of [-0.8, 0.02]) {
      const pos = [side * 0.31, -0.38, z];
      b.tube("wood", 0.13, 0.13, 0.07, pos, 16, [0, Math.PI / 2, 0]); // 바퀴
      b.tube("metal", 0.14, 0.14, 0.04, pos, 16, [0, Math.PI / 2, 0]);
      b.tube("gold", 0.04, 0.04, 0.09, pos, 10, [0, Math.PI / 2, 0]);
    }
  }
  b.box("wood", [0.46, 0.06, 1.14], [0, -0.33, -0.36], undefined, 0.012); // 바닥판
  b.box("metal", [0.72, 0.03, 0.03], [0, -0.38, -0.8], undefined, 0.01); // 굴대
  b.box("metal", [0.72, 0.03, 0.03], [0, -0.38, 0.02], undefined, 0.01);
  b.box("wood", [0.13, 0.36, 0.17], [0, -0.52, 0.12], [-0.3, 0, 0], 0.04); // 뒤 손잡이
  b.box("wood", [0.12, 0.3, 0.15], [0, -0.48, -0.56], [-0.1, 0, 0], 0.04); // 앞 손잡이
  return { muzzle: [0, 0, -1.34] };
}

// 공허 런처 — 각진 발사관 앞에 세 발톱이 뻗어 검은 핵과 빛나는 고리를 붙들고 있다. 쥐는 자리는 RPG와 같다.
// 천사 RPG — 상아 발사관에 금띠와 금 나팔, 금빛 창머리와 후광, 양옆에 접힌 날개.
function buildAngelRpg(b) {
  b.lathe("white", [[0.13, -0.92], [0.18, -0.92], [0.19, -0.905], [0.19, -0.84], [0.161, -0.81], [0.161, 0.74]]);
  const flare = [];
  for (let i = 0; i <= 8; i++) {
    const t = i / 8;
    flare.push([0.161 + 0.122 * Math.pow(t, 2.4), 0.69 + 0.36 * t]);
  }
  b.lathe("gold", [...flare, [0.29, 1.06], [0.285, 1.07]], 24);
  b.lathe("yellow", [[0.285, 1.07], [0.27, 1.065], [0.2, 0.9], [0.1, 0.72], [0, 0.68]], 24);
  b.lathe("ivory", [[0.161, -0.41], [0.19, -0.405], [0.2, -0.36], [0.205, -0.13], [0.2, 0.46], [0.19, 0.54], [0.161, 0.56]]);
  for (const z of [-0.32, 0.46, 0.1]) b.tube("gold", 0.213, 0.213, 0.05, [0, 0, z], 24);
  b.tube("gold", 0.175, 0.175, 0.09, [0, 0, -0.545], 20);
  const R = 0.26;
  const L = 0.7;
  const bend = (R * R + L * L) / (2 * R);
  const nose = [];
  for (let i = 8; i >= 0; i--) {
    const s = (0.64 * i) / 8;
    nose.push([Math.sqrt(bend * bend - s * s) + R - bend, -1.3 - s]);
  }
  b.lathe("gold", [...nose, [0.25, -1.2], [0.19, -1.08], [0.15, -1.0]], 22);
  b.tube("white", 0.135, 0.135, 0.16, [0, 0, -0.97], 18);
  b.tube("white", 0.262, 0.262, 0.035, [0, 0, -1.34], 22);
  b.add("gold", new THREE.TorusGeometry(0.36, 0.014, 8, 40), [0, 0, -1.72]); // 후광
  b.add("feather", new THREE.TorusGeometry(0.36, 0.024, 8, 40), [0, 0, -1.72]);
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.bezierCurveTo(0.2, 0.16, 0.22, 0.7, 0.04, 1);
  shape.bezierCurveTo(-0.14, 0.8, -0.18, 0.2, 0, 0);
  const feather = new THREE.ExtrudeGeometry(shape, { depth: 0.012, bevelEnabled: false, curveSegments: 8 });
  for (const s of [-1, 1]) {
    for (let i = 0; i < 7; i++) {
      const a = 2.1 + i * 0.13;
      const g = feather.clone();
      const len = 0.74 - i * 0.05;
      g.scale(len, len, 1);
      b.add("feather", g, [s * 0.21, 0.12 + i * 0.016, 0.2 - i * 0.05], [a, s * 1.42, 0]);
    }
  }
  // 진주 띠·날개 문장·나팔의 물결 테·창머리 날개·별 장식(사용자 요청 — "천사 RPG도 더 디테일 하게").
  for (const z of [-0.36, -0.28, 0.42, 0.5]) b.add("ivory", new THREE.TorusGeometry(0.214, 0.011, 5, 36), [0, 0, z]);
  for (const s of [-1, 1]) {
    b.tube("gold", 0.075, 0.075, 0.016, [s * 0.207, 0, 0.08], 24, [0, Math.PI / 2, 0]);
    b.tube("ivory", 0.056, 0.056, 0.02, [s * 0.209, 0, 0.08], 24, [0, Math.PI / 2, 0]);
    b.add("gold", new THREE.OctahedronGeometry(0.035).scale(0.3, 1, 1), [s * 0.222, 0, 0.08]);
  }
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    b.add("gold", new THREE.SphereGeometry(0.024, 6, 4).scale(1, 1, 0.4), [Math.cos(a) * 0.29, Math.sin(a) * 0.29, 1.07]);
  }
  for (const s of [-1, 1]) {
    for (let k = 0; k < 3; k++) {
      const g2 = feather.clone();
      const len = 0.3 - k * 0.05;
      g2.scale(len, len, 1);
      b.add("feather", g2, [s * 0.15, 0.03 + k * 0.03, -1.15], [-0.9 - k * 0.25, s * 0.7, s * 0.4]);
    }
  }
  b.curve("gold", [[-0.12, -0.19, -0.6], [-0.12, -0.27, -0.6], [-0.12, -0.33, -0.6]], 0.008, 8, 5);
  b.add("gold", new THREE.OctahedronGeometry(0.05).scale(0.35, 1, 1), [-0.12, -0.38, -0.6]);
  b.box("white", [0.13, 0.36, 0.17], [0, -0.3, 0.05], [-0.25, 0, 0], 0.04);
  b.box("gold", [0.14, 0.03, 0.18], [0, -0.47, 0.1], [-0.25, 0, 0], 0.01);
  b.box("white", [0.13, 0.32, 0.16], [0, -0.28, -0.55], [-0.12, 0, 0], 0.04);
  b.box("gold", [0.05, 0.16, 0.3], [-0.215, 0.03, -0.3], undefined, 0.012);
  b.box("gold", [0.13, 0.12, 0.26], [-0.27, 0.18, -0.3], undefined, 0.02);
  b.tube("glass", 0.04, 0.04, 0.01, [-0.27, 0.18, -0.435], 10);
  b.box("gold", [0.04, 0.03, 0.22], [0, -0.18, -0.12]);
  return { muzzle: [0, 0, -2.02] };
}

function buildVoidLauncher(b) {
  b.lathe("voidShell", [[0.09, -1.02], [0.13, -1.02], [0.145, -0.98], [0.15, -0.92], [0.165, -0.8], [0.165, 0.72]], 8); // 앞이 좁아지는 발사관
  b.lathe("voidShell", [[0.165, 0.68], [0.2, 0.8], [0.3, 1.04], [0.29, 1.08]], 8); // 각진 나팔
  b.lathe("voidGlow", [[0.28, 1.07], [0.2, 0.95], [0.1, 0.8], [0, 0.76]], 8); // 달아오른 나팔 속
  for (const [a, c] of [[-0.72, -0.26], [-0.12, 0.34]]) {
    b.lathe("voidTrim", [[0.165, a], [0.205, a + 0.04], [0.205, c - 0.04], [0.165, c]], 8); // 외장판
    for (const z of [a + 0.05, c - 0.05]) b.tube("voidGlow", 0.208, 0.208, 0.018, [0, 0, z], 8);
  }
  for (let i = 0; i < 4; i++) {
    const t = (i / 4) * Math.PI * 2 + Math.PI / 8;
    for (const [z, len] of [[-0.49, 0.32], [0.11, 0.32]]) b.box("voidGlow", [0.016, 0.016, len], [Math.cos(t) * 0.21, Math.sin(t) * 0.21, z], undefined, 0.002);
  }
  for (const deg of [90, 210, 330]) {
    const a = (deg * Math.PI) / 180;
    const at = (r, z) => [Math.cos(a) * r, Math.sin(a) * r, z];
    b.curve("voidTrim", [at(0.16, -0.86), at(0.31, -1.06), at(0.39, -1.42), at(0.34, -1.76), at(0.18, -1.92)], 0.028, 18, 6);
  }
  b.add("voidCore", new THREE.SphereGeometry(0.2, 20, 14), [0, 0, -1.5]); // 핵
  b.add("voidHalo", new THREE.SphereGeometry(0.32, 18, 12), [0, 0, -1.5]);
  b.add("voidGlow", new THREE.TorusGeometry(0.3, 0.02, 8, 36), [0, 0, -1.5], [1.18, 0, 0]); // 강착원반
  b.add("voidHalo", new THREE.RingGeometry(0.24, 0.4, 36), [0, 0, -1.5], [1.18, 0, 0]);
  b.box("voidShell", [0.13, 0.36, 0.17], [0, -0.3, 0.05], [-0.25, 0, 0], 0.04); // 뒤 손잡이
  b.box("voidShell", [0.13, 0.32, 0.16], [0, -0.28, -0.55], [-0.12, 0, 0], 0.04); // 앞 손잡이
  b.box("voidTrim", [0.05, 0.16, 0.3], [-0.215, 0.03, -0.3], undefined, 0.012); // 조준기 받침
  b.box("voidTrim", [0.13, 0.12, 0.26], [-0.27, 0.18, -0.3], undefined, 0.02); // 조준기
  b.tube("voidGlow", 0.04, 0.04, 0.01, [-0.27, 0.18, -0.435], 10);
  b.box("voidTrim", [0.04, 0.03, 0.22], [0, -0.18, -0.12]);
  return { muzzle: [0, 0, -1.84] };
}

// 자루가 앞뒤로 긴 칼의 날 — 등은 곧고 날은 끝에서 올라와 촉에서 만난다. 칼 스킨들이 윤곽을 함께 쓴다.
function knifeBlade(length, width) {
  const shape = new THREE.Shape();
  shape.moveTo(0, width);
  shape.lineTo(length * 0.6, width * 0.9);
  shape.quadraticCurveTo(length * 0.84, width * 0.6, length, 0);
  shape.quadraticCurveTo(length * 0.8, -width * 0.7, length * 0.56, -width);
  shape.lineTo(0, -width * 1.05);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.024, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 1, curveSegments: 8 });
  geo.translate(0, 0, -0.012);
  return geo;
}

function buildVoidKnife(b) {
  b.add("voidShell", knifeBlade(0.98, 0.09), [0, 0.14, 0], [0, Math.PI / 2, 0]);
  const edge = knifeBlade(1.0, 0.1);
  edge.scale(1, 1, 0.3);
  b.add("voidGlow", edge, [0, 0.14, 0], [0, Math.PI / 2, 0]);
  b.box("voidTrim", [0.13, 0.26, 0.05], [0, 0.14, 0.03], undefined, 0.012); // 날밑
  b.add("voidCore", new THREE.SphereGeometry(0.05, 14, 10), [-0.07, 0.14, 0.03]);
  b.add("voidHalo", new THREE.SphereGeometry(0.08, 12, 8), [-0.07, 0.14, 0.03]);
  b.tube("voidShell", 0.05, 0.055, 0.34, [0, 0.14, 0.22], 6); // 각진 손잡이
  for (let i = 0; i < 3; i++) b.tube("voidGlow", 0.058, 0.058, 0.014, [0, 0.14, 0.12 + i * 0.09], 6);
  return { muzzle: [0, 0.14, -1.0] };
}

// 크리스탈 칼 — 1인칭과 같은 쪼개진 조각이 틈을 두고 이어진다. 멀리서도 틈이 보이게 벌렸고, 날밑에서 결정이 위아래로 벌어지며 손잡이 끝에도 돋는다.
function buildCrystalKnife(b) {
  const S = 2.7;
  const Y = 0.14;
  const ROOT = -0.06;
  for (const s of crystalKnifeShards({ gap: 0.011 })) {
    const at = [s.center.x * S, Y + s.center.y * S, ROOT + s.center.z * S];
    s.body.scale(S, S, S);
    s.core.scale(S, S, S);
    b.add("crystal", s.body, at);
    b.add("crystalGlow", s.core, at);
  }
  b.box("dark", [0.075, 0.14, 0.05], [0, Y, -0.02], undefined, 0.016); // 날밑
  b.box("nickel", [0.082, 0.15, 0.012], [0, Y, 0.012], undefined, 0.004);
  b.box("nickel", [0.082, 0.15, 0.012], [0, Y, -0.052], undefined, 0.004);
  for (const side of [-1, 1]) {
    shardZ(b, "crystal", 0.024, 0.13, [0, Y + side * 0.12, -0.09], [side * 0.98, 0, 0]);
    shardZ(b, "crystalViolet", 0.019, 0.08, [0, Y + side * 0.075, -0.14], [side * 0.52, 0, 0]);
  }
  b.tube("dark", 0.04, 0.048, 0.36, [0, Y, 0.2], 8);
  for (let i = 0; i < 4; i++) b.tube("nickel", 0.05, 0.05, 0.012, [0, Y, 0.05 + i * 0.09], 8);
  b.tube("nickel", 0.05, 0.05, 0.04, [0, Y, 0.39], 8);
  shardZ(b, "crystalViolet", 0.036, 0.1, [0, Y, 0.46], [Math.PI, 0, 0]); // 손잡이 끝 결정
  return { muzzle: [0, Y, -1.08] };
}

// 달빛 칼(얼티밋) — 1인칭 모양(viewmodel.js의 makeMoonlightKnife v3)을 3인칭 크기로 옮겼다. 등 쪽으로 휘어 오르는 흑요석 외날(뿌리가
// 좁아져 구슬 속으로 들어가고, 끝 쪽 등이 깎여 내려가는 클립 포인트) 아래로 무지갯빛 날선이 비치고(날 쪽만 조금 넓힌 얇은 판을 안에
// 깔았다 — 꼭짓점 색이 날 길이를 따라 무지개로 바뀐다), 모서리를 둥글린 두꺼운 백금 초승달 날밑이 보름달 구슬을 감싸며, 그 앞에 달무리
// 고리 두 겹이 서로 다르게 기운다. 손잡이는 검은 칠 위를 백금 줄 두 가닥이 서로 반대로 감아 마름모가 지고, 끝에 작은 초승달이 있다.
function moonBladeShape(len, h, curve, spine, grow = 0) {
  const N = 40;
  const ss = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
  const c = (t) => curve * t * t;
  const root = (t) => 0.45 + 0.55 * ss(0, 0.13, t);
  const edge = (t) => h * root(t) * (1 + 0.14 * Math.sin(Math.PI * t)) * (1 - t ** 2.6);
  const back = (t) => h * spine * root(t) * (1 - t ** 2.6) * (1 - 0.6 * ss(0.6, 1, t));
  const shape = new THREE.Shape();
  shape.moveTo(0, c(0) + back(0));
  for (let i = 1; i <= N; i++) shape.lineTo((i / N) * len, c(i / N) + back(i / N));
  for (let i = N - 1; i >= 0; i--) shape.lineTo((i / N) * len * (1 + grow * 2), c(i / N) - edge(i / N) - grow);
  return shape;
}
function crescent3p(R, d, r) {
  const ix = (R * R - r * r + d * d) / (2 * d);
  const iy = Math.sqrt(R * R - ix * ix);
  const outerA = Math.atan2(iy, ix);
  const innerA = Math.atan2(iy, ix - d);
  const moon = new THREE.Shape();
  moon.absarc(0, 0, R, outerA, Math.PI * 2 - outerA, false);
  moon.absarc(d, 0, r, Math.PI * 2 - innerA, innerA, true);
  return moon;
}
function buildUltimateKnife(b) {
  const S = 2.7;
  const Y = 0.14;
  const ROOT = -0.06;
  const LEN = 0.39 * S;
  const H = 0.024 * S;
  const CURVE = 0.03 * S;
  const extrude = (shape, depth, bevel = 0) => {
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth, curveSegments: 20, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel * 0.7, bevelSegments: 2,
    });
    geo.translate(0, 0, -depth / 2);
    return geo;
  };
  const edge = extrude(moonBladeShape(LEN, H, CURVE, 0.7, 0.012), 0.008).toNonIndexed();
  const p = edge.attributes.position;
  const colors = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const h = (p.getX(i) / LEN) * 0.85;
    colors[i * 3] = 0.56 + 0.44 * Math.cos(Math.PI * 2 * h);
    colors[i * 3 + 1] = 0.56 + 0.44 * Math.cos(Math.PI * 2 * (h + 0.33));
    colors[i * 3 + 2] = 0.56 + 0.44 * Math.cos(Math.PI * 2 * (h + 0.67));
  }
  edge.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  b.add("ultEdge", edge, [0, Y, ROOT], [0, Math.PI / 2, 0]);
  b.add("ultBlade", extrude(moonBladeShape(LEN, H, CURVE, 0.7), 0.02), [0, Y, ROOT], [0, Math.PI / 2, 0]);
  b.add("ultPlat", extrude(crescent3p(0.037 * S, 0.012 * S, 0.031 * S), 0.012, 0.007), [0, Y, ROOT + 0.016], [0, Math.PI / 2, 0]);
  b.add("ultOrb", new THREE.SphereGeometry(0.031, 20, 14), [0, Y, ROOT + 0.016]);
  b.add("ultPlat", new THREE.TorusGeometry(0.046 * S, 0.0042, 6, 56), [0, Y, ROOT - 0.06], [0.3, 0.12, 0]);
  b.add("ultPlat", new THREE.TorusGeometry(0.04 * S, 0.0026, 6, 48), [0, Y, ROOT - 0.06], [-0.42, 0.26, 0]);
  b.tube("ultCord", 0.042, 0.034, 0.34, [0, Y, 0.18], 14);
  for (const dir of [1, -1]) { // 백금 줄 두 가닥이 서로 반대로 감긴다 — 멀리서는 마름모 무늬로 읽힌다
    const pts = [];
    for (let i = 0; i <= 36; i++) {
      const k = i / 36;
      const z = 0.02 + k * 0.32;
      const r = 0.035 + 0.008 * k + 0.002;
      const a = dir * k * 3.4 * Math.PI * 2;
      pts.push([Math.cos(a) * r, Y + Math.sin(a) * r, z]);
    }
    b.curve("ultPlat", pts, 0.0045, 72, 6);
  }
  b.tube("ultPlat", 0.04, 0.037, 0.03, [0, Y, 0.005], 14); // 후치
  b.tube("ultPlat", 0.046, 0.046, 0.03, [0, Y, 0.355], 14); // 가시라
  b.add("ultPlat", extrude(crescent3p(0.034, 0.011, 0.03), 0.01, 0.003), [0, Y, 0.4]);
  b.add("ultOrb", new THREE.SphereGeometry(0.008, 10, 8), [0.01, Y, 0.4]);
  return { muzzle: [0, Y, -1.12] };
}

// 얼티밋 스나이퍼(얼티밋) — 1인칭 모양(viewmodel.js의 makeUltimateSniper)을 3인칭 크기로 옮겼다. 진주빛 몸에 금 등줄 · 상감, 유리관
// 속의 무지개 빛줄기(꼭짓점 색이 총열을 따라 무지개로 바뀐다)와 금 고리, 나팔처럼 벌어진 금 총구와 양옆 받침대가 붙든 가로 누운 큰
// 프리즘, 진주빛 · 금 조준경, 유리 분광 셀, 금 삼각 창이 박힌 진주빛 개머리판. 멀리서도 흰 몸 · 금 · 무지개 · 총구의 프리즘으로 읽힌다.
function rainbowAlong(geo, axis, from, to) {
  const p = geo.attributes.position;
  const colors = new Float32Array(p.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const k = THREE.MathUtils.clamp((p.getComponent(i, axis) - from) / (to - from), 0, 1);
    c.setHSL(0.78 * k, 0.9, 0.62);
    colors.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  return geo;
}
function buildUltimateSniper(b) {
  const Y = 0.05;
  // 몸통 · 앞총몸 · 손잡이.
  b.box("prismPearl", [0.2, 0.24, 1.1], [0, 0.06, -0.1], undefined, 0.07);
  b.box("prismPearl", [0.19, 0.17, 0.5], [0, 0.04, -0.86], undefined, 0.06);
  b.box("prismPearl", [0.18, 0.15, 0.56], [0, -0.03, -1.3], undefined, 0.05);
  b.box("prismGold", [0.035, 0.022, 0.9], [0, 0.19, -0.2], undefined, 0.008);
  b.box("prismGold", [0.205, 0.016, 1.2], [0, 0.04, -0.45], undefined, 0.006);
  for (const s of [-1, 1]) b.add("prismGold", new THREE.TorusGeometry(0.055, 0.012, 4, 3), [s * 0.103, -0.02, -0.4], [0, Math.PI / 2, -Math.PI / 2]);
  b.add("prismGem", new THREE.OctahedronGeometry(0.03), [0.104, -0.02, -0.4]);
  b.add("prismGem", new THREE.OctahedronGeometry(0.03), [-0.104, -0.02, -0.4]);
  b.box("prismPearl", [0.15, 0.44, 0.2], [0, -0.32, 0.32], [-0.36, 0, 0], 0.04);
  b.add("prismGold", new THREE.TorusGeometry(0.075, 0.014, 6, 16), [0, -0.18, 0.12], [0, Math.PI / 2, 0]);
  // 총열 — 유리관 속 무지개 빛줄기, 금 레일 · 고리.
  const coreGeo = new THREE.CylinderGeometry(0.034, 0.034, 1.5, 10);
  coreGeo.rotateX(Math.PI / 2);
  b.add("prismCore", rainbowAlong(coreGeo.toNonIndexed(), 2, 0.75, -0.75), [0, Y, -2.12]);
  b.tube("prismGlass", 0.08, 0.08, 1.4, [0, Y, -2.16], 16);
  for (let i = 0; i < 3; i++) {
    const a = Math.PI / 2 + (i * Math.PI * 2) / 3;
    b.box("prismGold", [0.016, 0.016, 1.38], [Math.cos(a) * 0.088, Y + Math.sin(a) * 0.088, -2.16], undefined, 0.004);
  }
  for (const z of [-1.55, -1.95, -2.35, -2.75]) b.add("prismGold", new THREE.TorusGeometry(0.088, 0.014, 6, 20), [0, Y, z]);
  // 총구 — 나팔 금 고리, 양옆 받침대, 가로 누운 큰 프리즘.
  b.lathe("prismGold", [[0.05, -2.84], [0.1, -2.86], [0.11, -2.94], [0.09, -2.99], [0.05, -3.0]], 20);
  for (const s of [-1, 1]) {
    b.box("prismGold", [0.028, 0.03, 0.3], [s * 0.13, Y, -3.08], undefined, 0.01);
    b.tube("prismGold", 0.055, 0.055, 0.02, [s * 0.12, Y, -3.2], 16, [0, 0, Math.PI / 2]);
  }
  const prismGeo = new THREE.CylinderGeometry(0.085, 0.085, 0.2, 3);
  prismGeo.rotateZ(Math.PI / 2);
  b.add("prismGem", prismGeo, [0, Y, -3.2]);
  // 조준경 — 진주빛 통 · 금 고리 · 결정 렌즈. 금 받침 둘로 몸통에 얹는다.
  for (const z of [-0.42, 0.14]) b.box("prismGold", [0.09, 0.14, 0.09], [0, 0.27, z], undefined, 0.02);
  b.tube("prismPearl", 0.085, 0.085, 0.8, [0, 0.4, -0.12], 20);
  b.tube("prismPearl", 0.11, 0.085, 0.24, [0, 0.4, -0.62], 20);
  b.tube("prismPearl", 0.085, 0.1, 0.16, [0, 0.4, 0.34], 20);
  b.tube("prismGem", 0.1, 0.1, 0.01, [0, 0.4, -0.745], 20);
  for (const z of [-0.42, 0.14]) b.add("prismGold", new THREE.TorusGeometry(0.095, 0.016, 8, 24), [0, 0.4, z]);
  b.box("prismGold", [0.08, 0.1, 0.08], [0, 0.52, -0.12], undefined, 0.03);
  b.add("prismGem", new THREE.OctahedronGeometry(0.04), [0, 0.6, -0.12]);
  // 탄창 — 유리 분광 셀.
  b.box("prismGlass", [0.13, 0.32, 0.25], [0, -0.26, -0.2], undefined, 0.03);
  const cellGeo = new THREE.BoxGeometry(0.08, 0.28, 0.17);
  b.add("prismCore", rainbowAlong(cellGeo.toNonIndexed(), 1, -0.14, 0.14), [0, -0.26, -0.2]);
  b.box("prismGold", [0.14, 0.03, 0.26], [0, -0.42, -0.2], undefined, 0.01);
  // 개머리판 — 진주빛 몸에 금 삼각 창과 결정, 금 어깨판.
  b.box("prismPearl", [0.15, 0.34, 0.7], [0, -0.03, 0.88], undefined, 0.06);
  for (const s of [-1, 1]) b.add("prismGold", new THREE.TorusGeometry(0.09, 0.016, 4, 3), [s * 0.078, -0.03, 0.9], [0, Math.PI / 2, -Math.PI / 2]);
  const stockGem = new THREE.CylinderGeometry(0.045, 0.045, 0.16, 3);
  stockGem.rotateZ(Math.PI / 2);
  b.add("prismGem", stockGem, [0, -0.03, 0.9]);
  b.box("prismGold", [0.17, 0.4, 0.05], [0, -0.04, 1.24], undefined, 0.02);
  return { muzzle: [0, Y, -3.22] };
}

// 발리송 — 거울 날 뒤에 흑금 손잡이 두 짝이 위아래로 나란하다. 금 테와 자개가 멀리서도 1인칭 모양과 이어지게 한다.
function buildBalisong(b) {
  b.add("blade", knifeBlade(0.78, 0.07), [0, 0.14, 0], [0, Math.PI / 2, 0]);
  b.box("gold", [0.03, 0.012, 0.62], [0, 0.205, -0.4], undefined, 0.004); // 등의 금 상감
  for (const side of [-1, 1]) {
    const y = 0.14 + side * 0.044;
    b.box("dark", [0.07, 0.042, 0.56], [0, y, 0.26], undefined, 0.008);
    b.box("gold", [0.074, 0.006, 0.54], [0, y + side * 0.021, 0.26], undefined, 0.002);
    for (const x of [-1, 1]) b.box("ivory", [0.004, 0.022, 0.32], [x * 0.036, y, 0.26], undefined, 0.002); // 자개
    b.tube("gold", 0.02, 0.02, 0.078, [0, y, 0], 12, [0, Math.PI / 2, 0]); // 축
  }
  b.box("gold", [0.05, 0.12, 0.02], [0, 0.14, 0.55], undefined, 0.006); // 걸쇠
  return { muzzle: [0, 0.14, -0.8] };
}

// 공허의 낫 — 자루가 앞뒤로 길고 끝에 크게 휜 날이 옆으로 뻗는다.
// 낫날 — 공허의 낫과 사신의 낫이 같은 윤곽을 쓴다. 바깥 곡선을 따라 빛나는 띠가 날선이다.
function scytheBlade(b, bodyMat, edgeMat, painted = false) {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0.06);
  shape.quadraticCurveTo(0.56, 0.36, 1.2, -0.16);
  shape.quadraticCurveTo(1.44, -0.62, 0.98, -1.2);
  shape.quadraticCurveTo(0.6, -0.84, 0.28, -0.4);
  shape.quadraticCurveTo(0.12, -0.14, 0, -0.08);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.03, bevelEnabled: false, curveSegments: 16 });
  geo.translate(0, 0, -0.015);
  if (painted) { // 1인칭과 같은 날 그림을 입힌다 — 윤곽이 1인칭의 약 2.86배다
    const pos = geo.getAttribute("position");
    const uv = geo.getAttribute("uv");
    for (let i = 0; i < pos.count; i++) uv.setXY(i, ...scytheUv(pos.getX(i) / 2.86, pos.getY(i) / 2.86));
  }
  b.add(bodyMat, geo, [-0.12, 0.14, -1.58], [0, 0, -0.3]);
  // 날선 — 바깥 곡선을 따라 빛나는 띠.
  const path = new THREE.CurvePath();
  path.add(new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, 0.06, 0), new THREE.Vector3(0.56, 0.36, 0), new THREE.Vector3(1.2, -0.16, 0)));
  path.add(new THREE.QuadraticBezierCurve3(new THREE.Vector3(1.2, -0.16, 0), new THREE.Vector3(1.44, -0.62, 0), new THREE.Vector3(0.98, -1.2, 0)));
  const rim = new THREE.TubeGeometry(path, 40, 0.022, 6, false);
  b.add(edgeMat, rim, [-0.12, 0.14, -1.58], [0, 0, -0.3]);
}
function buildVoidScythe(b) {
  b.tube("voidShell", 0.05, 0.042, 2.2, [0, 0, -0.45], 6);
  b.tube("voidTrim", 0.058, 0.058, 0.22, [0, 0, 0.3], 6);
  for (let z = -1.3; z < 0.4; z += 0.3) b.tube("voidGlow", 0.054, 0.054, 0.016, [0, 0, z], 6);
  b.add("voidCore", new THREE.SphereGeometry(0.09, 16, 12), [0, 0.02, -1.58]);
  b.add("voidHalo", new THREE.SphereGeometry(0.14, 12, 8), [0, 0.02, -1.58]);
  scytheBlade(b, "voidShell", "voidGlow");
  return { muzzle: [0.9, -0.5, -1.6] };
}

// 레트로 점사소총 — 호두나무 개머리판과 앞 손잡이, 방열 핀 총열, 커다란 드럼 탄창.
function buildRetroBurstRifle(b) {
  b.box("metal", [0.19, 0.25, 0.98], [0, 0.04, -0.1], undefined, 0.02); // 리시버
  b.tube("metal", 0.04, 0.042, 0.72, [0, 0.05, -0.9], 12);
  for (let i = 0; i < 10; i++) b.tube("grey", 0.072, 0.072, 0.014, [0, 0.05, -0.62 - i * 0.03], 14);
  b.tube("metal", 0.06, 0.066, 0.18, [0, 0.05, -1.3], 12); // 보정기
  b.tube("grey", 0.23, 0.23, 0.15, [0, -0.3, -0.12], 28, [0, Math.PI / 2, 0]); // 드럼 탄창
  b.tube("metal", 0.18, 0.18, 0.165, [0, -0.3, -0.12], 24, [0, Math.PI / 2, 0]);
  b.tube("gold", 0.04, 0.04, 0.18, [0, -0.3, -0.12], 12, [0, Math.PI / 2, 0]);
  b.box("wood", [0.12, 0.32, 0.13], [0, -0.22, -0.74], [0.12, 0, 0], 0.04); // 앞 손잡이
  b.box("wood", [0.13, 0.42, 0.17], [0, -0.3, 0.42], [-0.34, 0, 0], 0.04); // 손잡이
  b.box("metal", [0.04, 0.03, 0.3], [0, -0.17, 0.2]);
  b.box("wood", [0.15, 0.2, 0.5], [0, -0.02, 0.62], [-0.06, 0, 0], 0.04); // 개머리판
  b.box("wood", [0.15, 0.36, 0.42], [0, -0.1, 1.04], [-0.1, 0, 0], 0.04);
  b.box("poly", [0.16, 0.4, 0.04], [0, -0.13, 1.27], [-0.1, 0, 0], 0.012);
  b.box("metal", [0.03, 0.09, 0.05], [0, 0.2, -1.3]); // 가늠쇠
  return { muzzle: [0, 0.05, -1.4] };
}

// 오로라 점사소총 — 흰 세라믹에 빛 띠, 얼음빛 총열 덮개와 총구의 결정.
function buildAuroraBurstRifle(b) {
  b.box("white", [0.2, 0.25, 1], [0, 0.04, -0.1], undefined, 0.03); // 리시버
  b.box("dark", [0.19, 0.12, 0.56], [0, -0.09, 0.1], undefined, 0.03);
  for (const s of [-1, 1]) {
    b.box("mint", [0.012, 0.03, 0.8], [s * 0.104, 0.09, -0.12], undefined, 0.002);
    b.box("purple", [0.012, 0.012, 0.56], [s * 0.104, 0.02, 0.02], undefined, 0.002);
  }
  b.tube("dark", 0.03, 0.03, 0.74, [0, 0.03, -0.92], 10);
  b.tube("mint", 0.04, 0.04, 0.7, [0, 0.03, -0.92], 8);
  b.tube("water", 0.066, 0.07, 0.74, [0, 0.03, -0.92], 14);
  for (const z of [-0.6, -0.92, -1.26]) b.tube("white", 0.076, 0.076, 0.03, [0, 0.03, z], 14);
  b.box("dark", [0.2, 0.1, 0.1], [0, 0.03, -1.3], undefined, 0.02);
  for (const [x, y] of [[-0.1, 0.08], [0.1, 0.08], [-0.1, -0.02], [0.1, -0.02]]) {
    b.add("aqua", new THREE.ConeGeometry(0.026, 0.16, 5), [x, y, -1.42], [-Math.PI / 2, 0, 0]);
  }
  b.box("white", [0.13, 0.48, 0.22], [0, -0.32, 0.06], [-0.12, 0, 0], 0.03); // 탄창
  b.box("mint", [0.14, 0.36, 0.05], [0, -0.32, 0.1], [-0.12, 0, 0], 0.004);
  b.box("white", [0.11, 0.3, 0.11], [0, -0.24, -0.88], [0.05, 0, 0], 0.03); // 앞 손잡이
  b.box("dark", [0.13, 0.42, 0.17], [0, -0.3, 0.46], [-0.34, 0, 0], 0.04); // 손잡이
  b.tube("dark", 0.04, 0.04, 0.3, [0, 0, 0.68], 8);
  b.box("white", [0.16, 0.24, 0.36], [0, -0.02, 0.86], undefined, 0.04); // 개머리판
  b.box("dark", [0.17, 0.25, 0.04], [0, -0.02, 1.05], undefined, 0.012);
  return { muzzle: [0, 0.03, -1.5] };
}

// 사이버 C4 — 탄소 판 둘 사이의 네온 회로, 위에 뜬 빛 고리와 숫자판.
function buildCyberBomb(b) {
  for (const y of [-0.2, 0.2]) {
    b.box("cyber", [0.9, 0.16, 0.56], [0, y, 0], undefined, 0.03);
    b.box("cyberPlate", [0.8, 0.012, 0.46], [0, y + 0.085, 0], undefined, 0.003);
  }
  b.box("cyberPlate", [0.86, 0.24, 0.52], [0, 0, 0], undefined, 0.01);
  b.box("cyberCyan", [0.885, 0.03, 0.545], [0, 0, 0], undefined, 0.002);
  b.box("cyberPink", [0.5, 0.012, 0.02], [-0.1, 0.29, 0.1]);
  b.box("cyberPink", [0.02, 0.012, 0.3], [0.2, 0.29, -0.02]);
  b.add("cyberCyan", new THREE.TorusGeometry(0.34, 0.012, 8, 40), [0, 0.56, 0], [Math.PI / 2, 0, 0]);
  b.add("cyberPink", new THREE.TorusGeometry(0.25, 0.01, 8, 36), [0, 0.56, 0], [Math.PI / 2 + 0.2, 0, 0]);
  b.box("cyberCyan", [0.34, 0.14, 0.012], [0, 0.82, 0]);
  return { muzzle: [0, 0, -0.3] };
}

// 공허 핸드건 — 흑요석 슬라이드, 보랏빛 금, 총구의 두 발톱과 검은 구슬.
function buildVoidPistol(b) {
  b.box("voidShell", [0.14, 0.15, 0.72], [0, 0.08, -0.13], undefined, 0.03);
  b.box("voidGlow", [0.15, 0.014, 0.56], [0, 0.055, -0.13], undefined, 0.002);
  b.box("voidGlow", [0.02, 0.014, 0.46], [0, 0.163, -0.16], undefined, 0.002);
  b.tube("voidShell", 0.034, 0.04, 0.22, [0, 0.08, -0.58], 8);
  for (const side of [-1, 1]) {
    const y = (r) => 0.08 + side * r;
    b.curve("voidTrim", [[0, y(0.03), -0.55], [0, y(0.1), -0.64], [0, y(0.1), -0.74], [0, y(0.03), -0.84]], 0.014, 12, 6);
  }
  b.add("voidCore", new THREE.SphereGeometry(0.044, 12, 10), [0, 0.08, -0.72]);
  b.add("voidHalo", new THREE.SphereGeometry(0.07, 10, 8), [0, 0.08, -0.72]);
  b.box("voidShell", [0.12, 0.38, 0.17], [0, -0.22, 0.06], [-0.3, 0, 0], 0.035); // 손잡이
  b.box("voidGlow", [0.125, 0.02, 0.18], [0, -0.38, 0.01], [-0.3, 0, 0], 0.004);
  b.box("voidTrim", [0.035, 0.03, 0.2], [0, -0.1, -0.06]);
  return { muzzle: [0, 0.08, -0.86] };
}

// 공허 폭발 — 두 손으로 든 흑요석 장치. 판 두 장 사이에 검은 구슬이 갇혀 있다.
function buildVoidBomb(b) {
  for (const y of [-0.24, 0.24]) {
    b.box("voidShell", [0.9, 0.12, 0.56], [0, y, 0], undefined, 0.03);
    b.box("voidGlow", [0.915, 0.014, 0.575], [0, y, 0], undefined, 0.002);
  }
  for (const x of [-0.37, 0.37]) {
    for (const z of [-0.2, 0.2]) b.tube("voidTrim", 0.04, 0.04, 0.36, [x, 0, z], 6, [Math.PI / 2, 0, 0]);
  }
  b.add("voidCore", new THREE.SphereGeometry(0.16, 16, 12), [0, 0, 0]);
  b.add("voidHalo", new THREE.SphereGeometry(0.24, 14, 10), [0, 0, 0]);
  b.add("voidGlow", new THREE.TorusGeometry(0.23, 0.012, 8, 32), [0, 0, 0], [1.18, 0, 0]);
  for (const x of [-0.34, 0, 0.34]) b.curve("voidTrim", [[x, 0.3, -0.15], [x * 1.1, 0.48, -0.18], [x * 0.7, 0.66, -0.06]], 0.018, 10, 6);
  b.add("voidGlow", new THREE.SphereGeometry(0.05, 10, 8), [-0.22, 0.32, 0.1]); // 경고등
  return { muzzle: [0, 0, -0.3] };
}

// 공허 스나이퍼 — 각진 몸통, 빛나는 금, 총구의 세 발톱과 검은 구슬.
// 레트로 스나이퍼 — 나무 통 개머리판과 푸른 쇠, 황동 띠, 늘어진 가죽 멜빵.
function buildRetroSniper(b) {
  b.box("wood", [0.17, 0.18, 2], [0, -0.06, -0.92], undefined, 0.05); // 앞까지 이어진 나무
  b.box("wood", [0.17, 0.36, 0.9], [0, -0.1, 0.72], [0.06, 0, 0], 0.05);
  b.box("gold", [0.175, 0.42, 0.04], [0, -0.14, 1.19]); // 어깨판
  b.box("metal", [0.19, 0.18, 1], [0, 0.08, -0.1]);
  b.tube("metal", 0.048, 0.056, 1.8, [0, 0.07, -1.9], 8);
  for (const z of [-1, -1.5]) b.box("gold", [0.19, 0.24, 0.05], [0, -0.03, z], undefined, 0.015);
  b.tube("gold", 0.066, 0.066, 0.1, [0, 0.07, -2.84], 8);
  b.box("gold", [0.04, 0.08, 0.06], [0, 0.15, -2.74], undefined, 0.01);
  b.box("metal", [0.12, 0.28, 0.22], [0, -0.28, -0.2]);
  b.box("wood", [0.15, 0.44, 0.2], [0, -0.34, 0.32], [-0.36, 0, 0], 0.04);
  b.box("gold", [0.04, 0.03, 0.3], [0, -0.19, 0.12]);
  b.tube("metal", 0.085, 0.085, 0.8, [0, 0.4, -0.12], 20);
  b.tube("gold", 0.11, 0.085, 0.24, [0, 0.4, -0.62], 20);
  b.tube("metal", 0.085, 0.1, 0.16, [0, 0.4, 0.34], 20);
  b.tube("glass", 0.1, 0.1, 0.01, [0, 0.4, -0.745], 20);
  for (const z of [-0.42, 0.14]) {
    b.tube("gold", 0.096, 0.096, 0.06, [0, 0.4, z], 20);
    b.box("gold", [0.1, 0.14, 0.08], [0, 0.26, z], undefined, 0.015);
  }
  b.curve("wood", [[-0.1, -0.16, -1.2], [-0.12, -0.42, -0.5], [-0.12, -0.5, 0.2], [-0.11, -0.42, 0.8], [-0.1, -0.28, 1.1]], 0.016, 24, 6); // 멜빵
  return { muzzle: [0, 0.07, -2.9] };
}
// 에너지 스나이퍼 — 흰 껍데기, 위아래 레일과 빛나는 코일.
function buildEnergySniper(b) {
  b.box("white", [0.2, 0.22, 1.1], [0, 0.06, -0.1], undefined, 0.04);
  b.box("dark", [0.205, 0.04, 0.9], [0, 0.04, -0.1], undefined, 0.01);
  b.box("aqua", [0.21, 0.014, 0.8], [0, 0.04, -0.1], undefined, 0.003);
  for (const s of [-1, 1]) {
    b.box("white", [0.12, 0.05, 1.7], [0, 0.05 + s * 0.09, -1.45], undefined, 0.02);
    b.box("aqua", [0.05, 0.016, 1.5], [0, 0.05 + s * 0.065, -1.45], undefined, 0.004);
  }
  b.tube("dark", 0.024, 0.03, 1.6, [0, 0.05, -1.45], 10);
  for (let i = 0; i < 7; i++) b.add("aqua", new THREE.TorusGeometry(0.05, 0.012, 6, 18), [0, 0.05, -0.8 - i * 0.22]);
  b.add("aqua", new THREE.TorusGeometry(0.12, 0.012, 6, 24), [0, 0.05, -2.32]);
  b.box("dark", [0.12, 0.3, 0.24], [0, -0.26, -0.2]);
  b.box("aqua", [0.125, 0.2, 0.1], [0, -0.26, -0.26], undefined, 0.01);
  b.box("dark", [0.15, 0.44, 0.2], [0, -0.32, 0.32], [-0.36, 0, 0], 0.04);
  b.box("white", [0.16, 0.08, 0.72], [0, 0.1, 0.86], undefined, 0.025);
  b.box("white", [0.16, 0.07, 0.68], [0, -0.13, 0.88], undefined, 0.025);
  b.box("dark", [0.18, 0.4, 0.06], [0, -0.04, 1.2], undefined, 0.02);
  rail(b, -0.6, 0.38, 0.19);
  b.tube("white", 0.085, 0.085, 0.8, [0, 0.4, -0.12], 20);
  b.tube("white", 0.11, 0.085, 0.24, [0, 0.4, -0.62], 20);
  b.tube("dark", 0.085, 0.1, 0.16, [0, 0.4, 0.34], 20);
  b.tube("aqua", 0.1, 0.1, 0.01, [0, 0.4, -0.745], 20);
  return { muzzle: [0, 0.05, -2.34] };
}
// 폭탄 런처 — 1인칭과 같은 윤곽: 폭탄이 드러난 회전 약실, 벌어진 포구, 앞 손잡이, 뼈대형 개머리판. 공허 스킨은 재질만 다르다.
function bombLauncherFrame(b, { body, dark, metal, trim, round, nose, band }) {
  b.box(body, [0.2, 0.23, 0.56], [0, -0.02, 0.1], undefined, 0.03);
  b.box(dark, [0.205, 0.04, 0.46], [0, 0.05, 0.1], undefined, 0.008);
  b.box(trim, [0.21, 0.012, 0.42], [0, 0.05, 0.1], undefined, 0.003);
  b.box(dark, [0.15, 0.42, 0.2], [0, -0.32, 0.38], [-0.36, 0, 0], 0.04);
  for (const y of [0.02, -0.16]) b.tube(metal, 0.022, 0.022, 0.66, [0, y, 0.72], 8);
  b.box(body, [0.14, 0.06, 0.36], [0, 0.06, 0.78], undefined, 0.02);
  b.box(body, [0.15, 0.3, 0.09], [0, -0.07, 1.02], undefined, 0.025);
  b.box(band, [0.155, 0.034, 0.095], [0, -0.07, 1.02], undefined, 0.006);
  b.box("poly", [0.17, 0.34, 0.05], [0, -0.07, 1.08], undefined, 0.02);
  // 회전 약실 — 앞뒤 판 사이로 폭탄 다섯 발이 보인다.
  const axis = -0.01;
  for (const z of [-0.2, -0.54]) {
    b.tube(body, 0.17, 0.17, 0.035, [0, axis, z], 22);
    b.tube(trim, 0.174, 0.174, 0.01, [0, axis, z - 0.02], 22);
  }
  b.tube(metal, 0.05, 0.05, 0.32, [0, axis, -0.37], 10);
  for (let i = 0; i < 5; i++) {
    const a = Math.PI / 2 + (i / 5) * Math.PI * 2;
    const [x, y] = [Math.cos(a) * 0.104, axis + Math.sin(a) * 0.104];
    b.tube(round, 0.049, 0.049, 0.3, [x, y, -0.37], 10);
    b.tube(nose, 0.051, 0.051, 0.05, [x, y, -0.49], 10);
    b.tube(band, 0.051, 0.051, 0.04, [x, y, -0.42], 10);
    b.tube(trim, 0.051, 0.051, 0.035, [x, y, -0.25], 10);
  }
  // 포신 — 벌어진 포구와 윗면 레일.
  const yB = 0.094;
  b.tube(metal, 0.11, 0.11, 0.06, [0, yB, -0.58], 16);
  b.tube(body, 0.096, 0.086, 0.8, [0, yB, -0.98], 16);
  b.tube(band, 0.1, 0.1, 0.09, [0, yB, -0.68], 16);
  b.lathe(metal, [[0.086, -1.36], [0.11, -1.42], [0.16, -1.47], [0.165, -1.5], [0.14, -1.5], [0.08, -1.44]], 20, [0, yB, 0]);
  b.tube(trim, 0.168, 0.168, 0.012, [0, yB, -1.5], 20);
  rail(b, -1.2, -0.72, yB + 0.1);
  // 앞 손잡이.
  b.box(dark, [0.09, 0.05, 0.3], [0, yB - 0.11, -0.98], undefined, 0.015);
  b.box(dark, [0.11, 0.3, 0.14], [0, yB - 0.27, -0.98], [-0.1, 0, 0], 0.035);
  return { muzzle: [0, yB, -1.52] };
}
function buildBombLauncher(b) {
  return bombLauncherFrame(b, { body: "olive", dark: "dark", metal: "metal", trim: "gold", round: "dark", nose: "red", band: "yellow" });
}
// 레트로 폭탄 런처 — 호두나무 몸통과 황동, 포구의 나팔.
function buildRetroBombLauncher(b) {
  const out = bombLauncherFrame(b, { body: "wood", dark: "dark", metal: "gold", trim: "gold", round: "dark", nose: "gold", band: "tan" });
  b.tube("gold", 0.2, 0.13, 0.16, [0, 0.094, -1.34], 18);
  return out;
}
// 에너지 수류탄 — 흰 공에 빛 띠와 빛 고리.
function buildEnergyGrenade(b) {
  b.add("white", new THREE.SphereGeometry(0.3, 20, 16), [0, 0, 0]);
  b.add("aqua", new THREE.TorusGeometry(0.3, 0.03, 8, 32), [0, 0, 0], [Math.PI / 2, 0, 0]);
  b.add("aqua", new THREE.TorusGeometry(0.46, 0.012, 8, 40), [0, 0, 0], [1.1, 0.3, 0]);
  b.add("aqua", new THREE.TorusGeometry(0.54, 0.01, 8, 40), [0, 0, 0], [-0.8, -0.4, 0]);
  b.tube("dark", 0.07, 0.09, 0.12, [0, 0.34, 0], 12, [Math.PI / 2, 0, 0]);
  return { muzzle: [0, 0, -0.4] };
}

// 레트로 핸드건 — 푸른 쇠 슬라이드, 호두나무 손잡이, 황동 띠.
function buildRetroHandgun(b) {
  b.box("dark", [0.15, 0.16, 0.8], [0, 0.08, -0.15], undefined, 0.012);
  b.box("gold", [0.155, 0.014, 0.6], [0, 0.03, -0.16], undefined, 0.002);
  b.box("metal", [0.06, 0.012, 0.74], [0, 0.164, -0.15], undefined, 0.002);
  b.tube("gold", 0.046, 0.046, 0.05, [0, 0.08, -0.56], 14);
  b.tube("dark", 0.036, 0.036, 0.12, [0, 0.08, -0.6], 12);
  b.box("wood", [0.13, 0.38, 0.17], [0, -0.22, 0.06], [-0.3, 0, 0], 0.03);
  for (const x of [-0.068, 0.068]) b.tube("gold", 0.03, 0.03, 0.006, [x, -0.2, 0.05], 12, [0, Math.PI / 2, 0]);
  return { muzzle: [0, 0.08, -0.68] };
}

// 공허 방사기 — 흑요석 분사관이 벌어지고, 위 유리관에 구슬이 갇혀 있다.
function buildVoidFlamethrower(b) {
  b.box("voidShell", [0.22, 0.26, 0.66], [0, 0, 0.2], undefined, 0.02);
  b.box("voidGlow", [0.226, 0.014, 0.56], [0, 0.05, 0.2]);
  b.lathe("voidShell", [[0.06, -0.2], [0.07, -0.7], [0.09, -1.1], [0.14, -1.38], [0.2, -1.48], [0.21, -1.5]], 8);
  b.lathe("voidTrim", [[0.2, -1.5], [0.13, -1.38], [0.06, -1.28], [0, -1.26]], 8);
  for (const z of [-0.4, -0.75, -1.1]) b.tube("voidGlow", 0.09, 0.09, 0.02, [0, 0, z], 8);
  b.add("voidGlow", new THREE.TorusGeometry(0.205, 0.012, 6, 8), [0, 0, -1.5]);
  b.add("voidCore", new THREE.SphereGeometry(0.07, 14, 10), [0, 0, -1.34]);
  b.tube("voidTrim", 0.1, 0.1, 0.5, [0, 0.24, 0.1], 8);
  b.add("voidCore", new THREE.SphereGeometry(0.075, 14, 10), [0, 0.24, 0.1]);
  b.add("voidGlow", new THREE.TorusGeometry(0.1, 0.012, 6, 8), [0, 0.24, 0.1], [Math.PI / 2, 0, 0]);
  b.box("voidShell", [0.14, 0.42, 0.2], [0, -0.28, 0.34], [-0.3, 0, 0], 0.03);
  b.box("voidShell", [0.12, 0.34, 0.14], [0, -0.26, -0.46], [-0.1, 0, 0], 0.03);
  return { muzzle: [0, 0, -1.5] };
}

// 악마 페인트볼 건 — 그을린 몸통, 해골 호퍼, 뿔, 이빨 달린 총구.
function buildDemonPaintball(b) {
  const low = demonGunSculptLow(); // 1인칭과 같은 조각을 성긴 격자로 뜬 것
  const K = 3;
  const big = (geo) => geo.clone().scale(K, K, K);
  b.add("demonIron", big(low.receiver));
  b.add("demonBone", big(low.spine));
  b.add("demonIron", big(low.maw));
  b.tube("demonGlow", 0.05, 0.05, 0.86, [0, -0.015, -1.11], 10);
  for (const z of [-0.7, -1.43]) b.tube("gold", 0.1, 0.1, 0.03, [0, -0.015, z], 16);
  for (const s of [-1, 1]) {
    b.add("demonGlow", new THREE.SphereGeometry(0.028, 10, 8).scale(1.4, 0.7, 0.6), [s * 0.072, 0.04, 0.228]);
    b.curve("demonBone", [[s * 0.11, 0.13, 0.09], [s * 0.19, 0.2, 0.09], [s * 0.22, 0.28, 0.15], [s * 0.19, 0.34, 0.23]], 0.024, 10, 7);
  }
  b.curve("demonIron", [[-0.13, 0.09, -0.15], [-0.2, 0.11, -0.15], [-0.27, 0.13, -0.15], [-0.31, 0.2, -0.15]], 0.04, 10, 8); // 해골을 받치는 목
  const skull = [-0.38, 0.42, -0.15];
  const tilt = [0, Math.PI * 0.78, 0.2]; // 1인칭과 달리 얼굴이 앞쪽을 본다 — 3인칭은 상대에게 보이는 모습이다
  b.add("demonBone", big(low.skull), skull, tilt);
  b.add("demonBone", big(low.cap), skull, tilt);
  b.add("demonBone", big(low.jaw), skull, tilt);
  for (const s of [-1, 1]) {
    const fy = Math.sin(Math.PI * 0.78); // 눈과 뿔을 얼굴 방향(앞왼쪽)으로 돌려 놓는다
    const fz = Math.cos(Math.PI * 0.78);
    const eye = [-0.38 + fy * 0.14 + fz * s * 0.066, 0.41, -0.15 + fz * 0.14 - fy * s * 0.066];
    b.add("demonGlow", new THREE.SphereGeometry(0.024, 10, 8), eye);
    b.curve("demonBone", [[-0.4 + s * 0.08, 0.57, -0.15 + s * 0.05], [-0.42 + s * 0.15, 0.62, -0.15 + s * 0.09], [-0.43 + s * 0.2, 0.68, -0.15 + s * 0.11]], 0.032, 8, 7);
    b.curve("demonBone", [[-0.43 + s * 0.2, 0.68, -0.15 + s * 0.11], [-0.44 + s * 0.22, 0.76, -0.15 + s * 0.11], [-0.45 + s * 0.17, 0.84, -0.15 + s * 0.09]], 0.018, 8, 6);
    b.box("demonGlow", [0.012, 0.03, 0.62], [s * 0.128, 0.02, -0.25], undefined, 0.004); // 옆구리의 용암 줄 — 멀리서도 빛이 보인다
  }
  b.box("demonIron", [0.13, 0.42, 0.17], [0, -0.3, 0.2], [-0.32, 0, 0], 0.03);
  b.tube("demonIron", 0.09, 0.09, 0.5, [0, -0.5, 0.4], 12, [Math.PI / 2 - 0.15, 0, 0]);
  b.tube("gold", 0.096, 0.096, 0.03, [0, -0.42, 0.39], 12, [Math.PI / 2 - 0.15, 0, 0]);
  return { muzzle: [0, -0.025, -1.77] };
}

// 공허 점사소총 — 흑요석 몸통, 빛줄기, 세 구멍 총구.
function buildVoidBurstRifle(b) {
  b.box("voidShell", [0.2, 0.25, 1], [0, 0.04, -0.1], undefined, 0.02);
  b.box("voidTrim", [0.19, 0.12, 0.56], [0, -0.09, 0.1], undefined, 0.02);
  for (const s of [-1, 1]) b.box("voidGlow", [0.012, 0.03, 0.8], [s * 0.104, 0.09, -0.12], undefined, 0.002);
  b.tube("voidShell", 0.066, 0.07, 0.74, [0, 0.03, -0.92], 8);
  for (const z of [-0.7, -0.92, -1.14]) b.tube("voidGlow", 0.076, 0.076, 0.02, [0, 0.03, z], 8);
  b.box("voidTrim", [0.2, 0.1, 0.1], [0, 0.03, -1.3], undefined, 0.02);
  for (const x of [-0.066, 0, 0.066]) b.tube("voidCore", 0.022, 0.022, 0.03, [x, 0.03, -1.36], 8);
  b.box("voidTrim", [0.13, 0.48, 0.22], [0, -0.32, 0.06], [-0.12, 0, 0], 0.03);
  b.box("voidShell", [0.11, 0.3, 0.11], [0, -0.24, -0.88], [0.05, 0, 0], 0.03);
  b.box("voidShell", [0.13, 0.42, 0.17], [0, -0.3, 0.46], [-0.34, 0, 0], 0.04);
  b.tube("voidTrim", 0.04, 0.04, 0.3, [0, 0, 0.68], 8);
  b.box("voidShell", [0.16, 0.24, 0.36], [0, -0.02, 0.86], undefined, 0.03);
  b.box("voidGlow", [0.165, 0.014, 0.3], [0, 0.03, 0.86]);
  return { muzzle: [0, 0.03, -1.45] };
}

// 사이버 산탄총 — 네모난 총열과 총구, 네온 줄.
function buildCyberShotgun(b) {
  b.box("cyber", [0.21, 0.26, 0.9], [0, 0.04, 0], undefined, 0.02);
  b.box("cyberCyan", [0.216, 0.016, 0.8], [0, 0.07, 0]);
  b.box("cyber", [0.17, 0.17, 1.5], [0, 0.07, -1.15], undefined, 0.02);
  for (const s of [-1, 1]) {
    b.box("cyberCyan", [0.176, 0.012, 1.3], [0, 0.07 + s * 0.04, -1.15]);
    b.box("cyberPlate", [0.24, 0.03, 0.12], [0, 0.07 + s * 0.1, -1.9], undefined, 0.006);
    b.box("cyberPlate", [0.03, 0.2, 0.12], [s * 0.1, 0.07, -1.9], undefined, 0.006);
  }
  b.box("cyberPlate", [0.12, 0.1, 1.25], [0, -0.09, -1.05], undefined, 0.01);
  b.box("cyberPlate", [0.2, 0.18, 0.56], [0, -0.06, -0.9], undefined, 0.02);
  for (let z = -1.12; z < -0.7; z += 0.1) b.box("cyberPink", [0.206, 0.03, 0.03], [0, -0.06, z]);
  b.box("cyber", [0.15, 0.44, 0.2], [0, -0.3, 0.45], [-0.36, 0, 0], 0.04);
  b.box("cyber", [0.17, 0.34, 0.62], [0, -0.04, 1], undefined, 0.03);
  b.box("cyberPink", [0.176, 0.014, 0.5], [0, 0, 1]);
  b.box("cyberPlate", [0.18, 0.4, 0.06], [0, -0.06, 1.33]);
  return { muzzle: [0, 0.07, -1.97] };
}

// 오로라 보우 — 흰 활대에 빛 띠, 끝의 얼음 결정, 빛나는 시위.
function buildAuroraBow(b) {
  for (const s of [-1, 1]) {
    b.curve("white", [[0, s * 0.05, 0], [0.03, s * 0.6, -0.06], [0.05, s * 1.1, -0.2], [0.03, s * 1.5, -0.42]], 0.038, 16, 8);
    b.curve("aqua", [[0.0, s * 0.05, -0.04], [0.03, s * 0.6, -0.1], [0.05, s * 1.1, -0.24], [0.03, s * 1.48, -0.46]], 0.012, 16, 6);
    b.curve("mint", [[0, s * 1.5, -0.42], [0, 0, 0.5]], 0.008, 2, 5);
    for (const [y, z, size] of [[1.2, -0.3, 0.07], [0.9, -0.2, 0.06], [1.56, -0.5, 0.11]]) {
      b.add("aqua", new THREE.ConeGeometry(size * 0.4, size * 2.4, 5), [0.03, s * y, z - 0.05], [s > 0 ? -0.6 : Math.PI + 0.6, 0, 0]);
    }
  }
  b.box("dark", [0.1, 0.36, 0.11], [0, 0, 0], undefined, 0.03);
  b.add("mint", new THREE.OctahedronGeometry(0.06), [0, 0, -0.09]);
  b.tube("white", 0.012, 0.012, 1.7, [0, 0, -0.34], 6);
  b.add("aqua", new THREE.ConeGeometry(0.03, 0.14, 6), [0, 0, -1.22], [-Math.PI / 2, 0, 0]);
  return { muzzle: [0, 0, -1.3] };
}

// 공허 스프링 — 흑요석 코일에 빛줄기, 끝의 구슬과 발톱.
function buildVoidSpring(b) {
  const turns = 4;
  for (let i = 0; i < turns * 8; i++) {
    const a0 = (i / 8) * Math.PI * 2;
    const a1 = ((i + 1) / 8) * Math.PI * 2;
    const point = (a, k, r) => [Math.cos(a) * r, 0.14 + Math.sin(a) * r, -0.16 - k * 0.72];
    b.curve("voidShell", [point(a0, i / (turns * 8), 0.13), point(a1, (i + 1) / (turns * 8), 0.13)], 0.036, 2, 6);
    b.curve("voidGlow", [point(a0, i / (turns * 8), 0.162), point(a1, (i + 1) / (turns * 8), 0.162)], 0.009, 2, 5);
  }
  b.tube("voidTrim", 0.17, 0.17, 0.05, [0, 0.14, -0.13], 8);
  b.tube("voidTrim", 0.09, 0.1, 0.26, [0, 0.14, 0.08], 8);
  b.tube("voidTrim", 0.1, 0.07, 0.05, [0, 0.14, -0.92], 8);
  b.add("voidCore", new THREE.SphereGeometry(0.07, 14, 10), [0, 0.14, -1.02]);
  b.add("voidGlow", new THREE.TorusGeometry(0.09, 0.012, 6, 8), [0, 0.14, -1.02]);
  return { muzzle: [0, 0.14, -1.1] };
}

// 레트로 C4 — 다이너마이트 묶음에 자명종.
function buildRetroBomb(b) {
  for (let row = 0; row < 2; row++) {
    for (let i = 0; i < (row ? 2 : 3); i++) {
      const y = -0.12 + row * 0.22;
      const z = (i - (row ? 0.5 : 1)) * 0.22;
      b.tube("red", 0.11, 0.11, 0.9, [0, y, z], 12, [0, Math.PI / 2, 0]);
    }
  }
  for (const x of [-0.24, 0.24]) b.box("wood", [0.09, 0.46, 0.66], [x, -0.02, 0], undefined, 0.02);
  b.tube("gold", 0.17, 0.17, 0.09, [0.06, 0.36, 0], 20);
  b.tube("ivory", 0.15, 0.15, 0.104, [0.06, 0.36, 0], 20); // 앞뒤로 조금씩 튀어나와 양쪽에서 시계판이 보인다
  for (const z of [-1, 1]) {
    b.box("dark", [0.016, 0.11, 0.004], [0.06, 0.4, z * 0.054]);
    b.box("dark", [0.09, 0.016, 0.004], [0.1, 0.36, z * 0.054]);
  }
  for (const s of [-1, 1]) b.add("gold", new THREE.SphereGeometry(0.075, 12, 8), [0.06 + s * 0.09, 0.54, 0]);
  return { muzzle: [0, 0, -0.3] };
}

// 크리스탈 — 육각 기둥을 z축으로 눕혀 놓는다. 끝이 뾰족해야 결정으로 읽힌다.
function shardZ(b, mat, r, len, pos, rot = [0, 0, 0]) {
  const body = new THREE.CylinderGeometry(r * 0.9, r, len, 6).rotateX(-Math.PI / 2);
  const tip = new THREE.ConeGeometry(r * 0.9, r * 2.2, 6).rotateX(-Math.PI / 2).translate(0, 0, -(len / 2 + r * 1.1));
  b.add(mat, mergeGeometries([body, tip], false), pos, rot); // 끝까지 한 덩어리로 돌려야 기울여도 끝이 어긋나지 않는다
  body.dispose();
  tip.dispose();
}
function buildCrystalMinigun(b) {
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    shardZ(b, "crystal", 0.046, 1.46, [Math.cos(a) * 0.125, Math.sin(a) * 0.125, -1.05]);
  }
  b.tube("crystalGlow", 0.07, 0.07, 1.5, [0, 0, -1.05], 6);
  for (const z of [-1.76, -1.4, -1]) b.tube("dark", 0.21, 0.21, 0.05, [0, 0, z], 18);
  for (const z of [-1.76, -1]) b.add("nickel", new THREE.TorusGeometry(0.212, 0.012, 6, 24), [0, 0, z]);
  for (let i = 0; i < 6; i++) { // 총구 고리와 뿌리 슬리브, 총열 사이로 벌어진 결정 가시
    const a = (i / 6) * Math.PI * 2;
    const c = Math.cos(a);
    const s = Math.sin(a);
    b.tube("nickel", 0.058, 0.058, 0.11, [c * 0.125, s * 0.125, -0.42], 6);
    b.tube("nickel", 0.056, 0.05, 0.05, [c * 0.125, s * 0.125, -1.68], 6);
    const m = a + Math.PI / 6;
    shardZ(b, i % 2 ? "crystalViolet" : "crystal", 0.02, 0.1, [Math.cos(m) * 0.19, Math.sin(m) * 0.19, -1.84], [Math.sin(m) * 0.34, -Math.cos(m) * 0.34, 0]);
  }
  shardZ(b, "crystalViolet", 0.05, 0.14, [0, 0, -1.92]);
  b.tube("dark", 0.23, 0.23, 0.5, [0, 0, -0.08], 18);
  for (let i = 0; i < 14; i++) { // 방열판
    const a = (i / 14) * Math.PI * 2;
    b.box(i % 3 ? "dark" : "nickel", [0.012, 0.05, 0.3], [Math.cos(a) * 0.24, Math.sin(a) * 0.24, 0.02], [0, 0, a - Math.PI / 2], 0.004);
  }
  b.add("crystalGlow", new THREE.TorusGeometry(0.235, 0.012, 6, 24), [0, 0, -0.34]);
  b.box("dark", [0.36, 0.4, 0.46], [0, -0.02, 0.36], undefined, 0.05);
  b.box("crystalGlow", [0.365, 0.016, 0.4], [0, 0.06, 0.36], undefined, 0.004);
  b.box("crystalGlow", [0.365, 0.012, 0.4], [0, -0.1, 0.36], undefined, 0.004);
  for (const x of [-1, 1]) { // 옆판 띠와 볼트
    for (const y of [0.13, -0.17]) b.box("nickel", [0.37, 0.012, 0.42], [0, y, 0.36], undefined, 0.003);
    for (let i = 0; i < 4; i++) b.tube("nickel", 0.012, 0.012, 0.012, [x * 0.184, 0.11, 0.2 + i * 0.1], 6, [0, Math.PI / 2, 0]);
  }
  b.add("nickel", new THREE.TorusGeometry(0.13, 0.012, 6, 28), [0.26, 0.05, 0.36], [0, Math.PI / 2, 0]); // 혼천의 고리
  b.add("nickel", new THREE.TorusGeometry(0.11, 0.009, 6, 28), [0.26, 0.05, 0.36], [0.8, Math.PI / 2, 0]);
  b.add("crystal", new THREE.OctahedronGeometry(0.075), [0.26, 0.05, 0.36]);
  for (const [x, y, z, r, len, rx, ry] of [[-0.14, 0.34, 0.1, 0.07, 0.42, -1.2, 0.5], [-0.2, 0.26, 0.34, 0.056, 0.32, -1.5, 0.8], [-0.1, 0.34, 0.46, 0.05, 0.28, -1.9, 0.4], [0.14, 0.3, 0.24, 0.046, 0.26, -1.4, -0.6]]) {
    shardZ(b, x < -0.12 ? "crystalViolet" : "crystal", r, len, [x, y, z], [rx, ry, 0]);
  }
  b.add("dark", new THREE.IcosahedronGeometry(0.23, 1).scale(1.05, 0.86, 0.9), [-0.32, -0.2, 0.16]);
  b.add("dark", new THREE.TorusGeometry(0.235, 0.014, 6, 26).rotateX(Math.PI / 2), [-0.32, -0.2, 0.16]);
  for (const [x, y, z, r, rx, ry] of [[-0.42, -0.1, 0.0, 0.05, 0.5, 0.9], [-0.5, -0.2, 0.14, 0.046, 0.1, 1.5], [-0.42, -0.26, 0.04, 0.04, -0.5, 1.1]]) {
    shardZ(b, "crystal", r, 0.2, [x, y, z], [rx, ry, 0]);
  }
  b.box("crystalGlow", [0.1, 0.06, 0.4], [-0.16, -0.05, 0], undefined, 0.02); // 탄띠 홈
  b.box("dark", [0.13, 0.4, 0.17], [0, -0.32, 0.6], [-0.2, 0, 0], 0.04);
  b.curve("dark", [[0, 0.2, 0.1], [0, 0.31, 0.15], [0, 0.34, 0.36], [0, 0.31, 0.56], [0, 0.2, 0.6]], 0.024); // 아치 손잡이
  for (let i = 0; i < 6; i++) b.box("nickel", [0.058, 0.058, 0.01], [0, 0.337, 0.24 + i * 0.05], undefined, 0.004);
  for (let i = 0; i < 7; i++) b.box("nickel", [0.32, 0.01, 0.03], [0, 0.208, 0.18 + i * 0.058], [0.5, 0, 0], 0.003); // 비늘 환기구
  b.add("crystal", new THREE.OctahedronGeometry(0.03), [0, 0.42, 0.24]);
  for (const z of [0.02, 0.1]) b.curve("nickel", [[-0.36, -0.14, z], [-0.3, -0.06, z], [-0.2, 0.0, z]], 0.008, 10, 5); // 탄띠 가이드
  return { muzzle: [0, 0, -1.84] };
}
function buildCrystalBombLauncher(b) {
  // trim은 약실 앞뒤의 넓은 판에도 쓰여서, 빛나는 재질을 주면 흰 원판이 된다 — 어둡게 두고 고리만 따로 두른다.
  const out = bombLauncherFrame(b, { body: "dark", dark: "dark", metal: "dark", trim: "dark", round: "crystal", nose: "crystalViolet", band: "crystalViolet" });
  for (const z of [-0.2, -0.54]) b.add("crystalGlow", new THREE.TorusGeometry(0.176, 0.008, 6, 26), [0, -0.01, z]);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const c = Math.cos(a);
    const s = Math.sin(a);
    shardZ(b, i % 4 === 2 ? "crystalViolet" : "crystal", i % 2 ? 0.026 : 0.034, i % 2 ? 0.16 : 0.22, [c * 0.17, 0.094 + s * 0.17, -1.42], [s * 0.34, -c * 0.34, 0]);
  }
  b.add("crystalGlow", new THREE.OctahedronGeometry(0.07), [0, 0.094, -1.34]);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.5;
    shardZ(b, i % 2 ? "crystalViolet" : "crystal", 0.024, 0.1, [Math.cos(a) * 0.27, 0.094 + Math.sin(a) * 0.27, -1.2]); // 포구를 도는 결정
  }
  // 포신 양옆의 빛 도관과 결정 가시, 약실 앞뒤의 고리, 몸통의 큰 결정, 늘어진 펜던트.
  for (const side of [-1, 1]) {
    b.tube("crystalGlow", 0.01, 0.01, 0.74, [side * 0.112, 0.06, -0.86], 6);
    for (let i = 0; i < 5; i++) {
      const dir = side * 0.9;
      shardZ(b, i % 2 ? "crystalViolet" : "crystal", 0.016 + i * 0.002, 0.08 + i * 0.012, [side * 0.12, 0.14, -0.62 - i * 0.12], [-0.7, dir, 0]);
    }
    b.add("crystal", new THREE.OctahedronGeometry(0.06).scale(0.5, 1, 1), [side * 0.112, -0.03, 0.22]);
    b.add("nickel", new THREE.TorusGeometry(0.062, 0.008, 6, 6).rotateY(Math.PI / 2), [side * 0.114, -0.03, 0.22]);
  }
  b.add("crystal", new THREE.OctahedronGeometry(0.06).scale(1, 1, 0.5), [0, -0.01, -0.145]); // 약실 뒤판의 큰 결정
  b.curve("nickel", [[-0.13, 0.08, -1.14], [-0.14, -0.02, -0.92], [-0.13, 0.08, -0.68]], 0.009, 12, 5);
  shardZ(b, "crystal", 0.028, 0.08, [-0.14, -0.08, -0.92], [Math.PI / 2, 0, 0]);
  for (const side of [-1, 1]) shardZ(b, "crystal", 0.03, 0.42, [side * 0.112, 0.1, -0.86]);
  for (const [x, y, z, r, len, rx, ry] of [[-0.14, 0.12, 0.02, 0.04, 0.2, -1.2, 0.5], [-0.15, 0.1, 0.18, 0.032, 0.16, -1.5, 0.8]]) shardZ(b, "crystal", r, len, [x, y, z], [rx, ry, 0]);
  return out;
}
// 에너지 런처(신성) — 1인칭 viewmodel.js의 makeEnergyLauncher와 같은 짜임: 흰 몸통 · 검은 아랫배 · 빛 선 · 옆의 반응로 창,
// 유리 셀 약실(플라스마 캡슐 다섯), 흰 레일 셋과 빛 코일 다섯의 열린 가속기, 그 속의 빛 구슬, 포구의 발광 고리와 방전 날 셋.
function buildEnergyLauncher(b) {
  b.box("white", [0.2, 0.23, 0.56], [0, -0.02, 0.1], undefined, 0.03);
  b.box("dark", [0.206, 0.09, 0.32], [0, -0.1, 0.16], undefined, 0.01);
  b.box("glow", [0.21, 0.012, 0.46], [0, 0.03, 0.1], undefined, 0.003);
  b.box("dark", [0.14, 0.035, 0.44], [0, 0.1, 0.06], undefined, 0.01);
  for (let i = 0; i < 5; i++) b.box("glow", [0.08, 0.01, 0.03], [0, 0.12, -0.12 + i * 0.048], undefined, 0.002);
  b.add("dark", new THREE.CylinderGeometry(0.062, 0.062, 0.212, 20).rotateZ(Math.PI / 2), [0, -0.03, 0.2]);
  b.add("glow", new THREE.CylinderGeometry(0.046, 0.046, 0.216, 20).rotateZ(Math.PI / 2), [0, -0.03, 0.2]);
  b.box("dark", [0.15, 0.42, 0.2], [0, -0.32, 0.38], [-0.36, 0, 0], 0.04);
  // 흰 뼈대 개머리판.
  b.box("white", [0.13, 0.06, 0.66], [0, 0.04, 0.72], undefined, 0.02);
  b.box("glow", [0.136, 0.01, 0.6], [0, 0.04, 0.72], undefined, 0.002);
  b.box("white", [0.12, 0.055, 0.72], [0, -0.17, 0.66], undefined, 0.02);
  b.box("white", [0.11, 0.25, 0.07], [0, -0.07, 0.96], undefined, 0.02);
  b.box("dark", [0.17, 0.34, 0.06], [0, -0.07, 1.02], undefined, 0.02);
  b.box("glow", [0.176, 0.012, 0.066], [0, -0.07, 1.02], undefined, 0.003);
  // 유리 셀 약실 — 흰 앞뒤판 사이 유리 통 안의 플라스마 캡슐 다섯.
  const axis = -0.01;
  for (const z of [-0.2, -0.54]) {
    const out = z > -0.3 ? 1 : -1;
    b.tube("white", 0.17, 0.17, 0.03, [0, axis, z], 24);
    b.tube("dark", 0.174, 0.174, 0.01, [0, axis, z + out * 0.02], 24);
    b.add("glow", new THREE.TorusGeometry(0.13, 0.006, 6, 30), [0, axis, z + out * 0.026]);
  }
  b.tube("dark", 0.04, 0.04, 0.34, [0, axis, -0.37], 10);
  for (let i = 0; i < 5; i++) {
    const a = Math.PI / 2 + (i / 5) * Math.PI * 2;
    const [x, y] = [Math.cos(a) * 0.104, axis + Math.sin(a) * 0.104];
    b.tube("glow", 0.026, 0.026, 0.26, [x, y, -0.37], 8);
    b.tube("dark", 0.047, 0.047, 0.03, [x, y, -0.235], 12);
    b.lathe("white", [[0.047, -0.47], [0.047, -0.49], [0.03, -0.51], [0, -0.515]], 12, [x, y, 0]);
  }
  b.tube("energyGlass", 0.165, 0.165, 0.31, [0, axis, -0.37], 24);
  // 가속기 — 약실 깃, 흰 레일 셋, 유리관 속 플라스마 심, 빛 코일 다섯, 빛 구슬.
  const yB = 0.094;
  b.tube("dark", 0.118, 0.118, 0.06, [0, yB, -0.58], 20);
  b.add("glow", new THREE.TorusGeometry(0.118, 0.006, 6, 30), [0, yB, -0.615]);
  const RAIL_A = [Math.PI / 2, Math.PI / 2 + (Math.PI * 2) / 3, Math.PI / 2 - (Math.PI * 2) / 3];
  for (const a of RAIL_A) b.box("white", [0.04, 0.034, 0.78], [Math.cos(a) * 0.088, yB + Math.sin(a) * 0.088, -0.98], [0, 0, a - Math.PI / 2], 0.01);
  b.tube("glow", 0.013, 0.013, 0.74, [0, yB, -0.98], 8);
  b.tube("energyGlass", 0.028, 0.028, 0.74, [0, yB, -0.98], 10);
  for (let i = 0; i < 5; i++) {
    const z = -0.696 - i * 0.155;
    b.tube("white", 0.118, 0.118, 0.044, [0, yB, z], 24);
    b.add("glow", new THREE.TorusGeometry(0.121, 0.007, 6, 30), [0, yB, z]);
  }
  b.add("glow", new THREE.IcosahedronGeometry(0.036, 1), [0, yB, -0.774]);
  b.add("glow", new THREE.TorusGeometry(0.055, 0.004, 5, 24), [0, yB, -0.774], [0.7, 0.4, 0]);
  // 포구 — 검은 나팔, 발광 고리, 흰 방전 날 셋과 끝의 빛.
  b.lathe("dark", [[0.095, -1.33], [0.125, -1.36], [0.145, -1.41], [0.145, -1.44], [0.125, -1.46], [0.09, -1.44]], 24, [0, yB, 0]);
  b.add("glow", new THREE.TorusGeometry(0.14, 0.008, 6, 32), [0, yB, -1.455]);
  for (const a of RAIL_A) {
    const c = Math.cos(a);
    const s = Math.sin(a);
    b.box("white", [0.034, 0.02, 0.15], [c * 0.124, yB + s * 0.124, -1.52], [s * 0.22, -c * 0.22, a - Math.PI / 2], 0.008);
    b.add("glow", new THREE.SphereGeometry(0.013, 10, 8), [c * 0.11, yB + s * 0.11, -1.6]);
  }
  b.box("dark", [0.02, 0.07, 0.02], [0, yB + 0.15, -1.3], undefined, 0.004);
  // 앞 손잡이.
  b.box("dark", [0.09, 0.05, 0.3], [0, yB - 0.145, -0.98], undefined, 0.015);
  b.box("glow", [0.094, 0.008, 0.27], [0, yB - 0.13, -0.98], undefined, 0.002);
  b.box("dark", [0.11, 0.3, 0.14], [0, yB - 0.3, -0.98], [-0.1, 0, 0], 0.035);
  return { muzzle: [0, yB, -1.62] };
}
// 크리스탈 수류탄(신성) — 거친 원석 알이 가운데를 따라 갈라져 결정이 돋고, 은 띠가 위아래에서 붙들며, 꼭대기에서 결정 침이 솟는다.
function buildCrystalGrenade(b) {
  b.add("geode", new THREE.IcosahedronGeometry(0.27, 1).scale(1, 1.14, 1), [0, 0, 0]);
  b.add("amethyst", new THREE.IcosahedronGeometry(0.23, 0).scale(1, 1.1, 1), [0, 0, 0]);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    const tilt = i % 2 ? 0.3 : -0.25;
    const dir = new THREE.Vector3(Math.cos(a), tilt, Math.sin(a)).normalize();
    const rot = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, -1), dir));
    const len = i % 3 ? 0.14 : 0.2;
    shardZ(b, i % 4 === 1 ? "crystalViolet" : "crystal", i % 3 ? 0.03 : 0.04, len, dir.clone().multiplyScalar(0.24 + len / 2).toArray(), [rot.x, rot.y, rot.z]);
  }
  for (let k = 0; k < 4; k++) {
    const yaw = (k / 4) * Math.PI * 2 + Math.PI / 4;
    for (const [start, arc] of [[0.16 * Math.PI, 0.34 * Math.PI], [-0.5 * Math.PI, 0.34 * Math.PI]]) {
      const g = new THREE.TorusGeometry(0.29, 0.012, 6, 16, arc).rotateZ(start).scale(1, 1.14, 1).rotateY(yaw);
      b.add("nickel", g, [0, 0, 0]);
    }
  }
  b.add("nickel", new THREE.CylinderGeometry(0.07, 0.09, 0.05, 16), [0, 0.32, 0]);
  shardZ(b, "crystal", 0.04, 0.24, [0, 0.46, 0], [Math.PI / 2, 0, 0]);
  b.add("nickel", new THREE.TorusGeometry(0.06, 0.012, 6, 20), [0.11, 0.28, 0], [0, Math.PI / 2 - 0.4, 0]);
  return { muzzle: [0, 0, -0.4] };
}
// 크리스탈 활 — 강철 뼈대의 컴파운드 보우. 멀리서는 벌어진 자수정 날이 윤곽을 만든다(오로라 보우의 매끈한 흰 활과 달라야 한다).
function buildCrystalBow(b) {
  const toward = (x, y, z) => {
    const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, -1), new THREE.Vector3(x, y, z).normalize()));
    return [e.x, e.y, e.z];
  };
  for (const s of [-1, 1]) {
    const points = [[0, s * 0.05, 0], [0.03, s * 0.6, -0.06], [0.05, s * 1.1, -0.2], [0.03, s * 1.5, -0.42]];
    b.curve("dark", points, 0.028, 12, 6);
    b.curve("amethystGlow", [points[3], [0, 0, 0.5]], 0.008, 2, 5);
    const limb = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
    [[0.14, 0.06, 0.26], [0.36, 0.072, 0.36], [0.58, 0.066, 0.32], [0.8, 0.052, 0.24]].forEach(([t, r, len], i) => {
      const at = limb.getPoint(t);
      const dir = [0.7, s * (0.5 - i * 0.14), -0.62];
      const k = len / 2;
      shardZ(b, i % 2 ? "crystalViolet" : "amethyst", r, len, [at.x + dir[0] * k, at.y + dir[1] * k, at.z + dir[2] * k], toward(...dir));
    });
    b.add("nickel", new THREE.CylinderGeometry(0.085, 0.085, 0.028, 20).rotateZ(Math.PI / 2), [0.03, s * 1.5, -0.42]);
    b.add("amethyst", new THREE.CylinderGeometry(0.04, 0.04, 0.034, 6).rotateZ(Math.PI / 2), [0.03, s * 1.5, -0.42]);
    b.add("amethyst", new THREE.OctahedronGeometry(0.06), [0, s * 0.24, 0.07]);
  }
  b.box("dark", [0.1, 0.66, 0.14], [0, 0, 0], undefined, 0.03);
  b.tube("dark", 0.016, 0.016, 0.5, [0, -0.18, -0.3], 8);
  shardZ(b, "amethyst", 0.034, 0.12, [0, -0.18, -0.6]);
  b.tube("amethystGlow", 0.012, 0.012, 1.7, [0, 0, -0.34], 6);
  b.add("amethyst", new THREE.ConeGeometry(0.036, 0.16, 6), [0, 0, -1.22], [-Math.PI / 2, 0, 0]);
  return { muzzle: [0, 0, -1.3] };
}
function buildCrystalBurstRifle(b) {
  b.box("dark", [0.2, 0.25, 1], [0, 0.04, -0.1], undefined, 0.03);
  b.box("dark", [0.19, 0.12, 0.56], [0, -0.09, 0.1], undefined, 0.02);
  for (const s of [-1, 1]) b.box("crystalGlow", [0.012, 0.03, 0.8], [s * 0.104, 0.09, -0.12], undefined, 0.002);
  shardZ(b, "crystal", 0.075, 0.74, [0, 0.03, -0.92]);
  b.tube("crystalGlow", 0.022, 0.022, 0.76, [0, 0.03, -0.92], 6);
  for (const z of [-0.7, -0.92, -1.14]) b.tube("dark", 0.08, 0.08, 0.016, [0, 0.03, z], 14);
  b.box("dark", [0.2, 0.1, 0.1], [0, 0.03, -1.3], undefined, 0.02);
  for (const x of [-0.066, 0, 0.066]) b.tube("crystalGlow", 0.022, 0.022, 0.03, [x, 0.03, -1.36], 8);
  for (const z of [0.1, 0.2, 0.3]) shardZ(b, "crystal", 0.03, 0.09, [-0.09, 0.17, z], [-1.2, 0, 0]);
  b.box("dark", [0.13, 0.48, 0.22], [0, -0.32, 0.06], [-0.12, 0, 0], 0.03);
  shardZ(b, "crystal", 0.04, 0.2, [-0.08, -0.32, 0.06], [1.4, 0.8, 0]);
  b.box("dark", [0.11, 0.3, 0.11], [0, -0.24, -0.88], [0.05, 0, 0], 0.03);
  b.box("dark", [0.13, 0.42, 0.17], [0, -0.3, 0.46], [-0.34, 0, 0], 0.04);
  b.tube("dark", 0.04, 0.04, 0.3, [0, 0, 0.68], 10);
  b.box("dark", [0.16, 0.24, 0.36], [0, -0.02, 0.86], undefined, 0.03);
  b.box("crystalGlow", [0.165, 0.014, 0.3], [0, 0.03, 0.86]);
  shardZ(b, "crystalViolet", 0.036, 0.16, [-0.09, 0.1, 0.9], [-1.3, 0.6, 0]);
  return { muzzle: [0, 0.03, -1.45] };
}

function buildVoidBombLauncher(b) {
  const out = bombLauncherFrame(b, {
    body: "voidShell", dark: "voidTrim", metal: "voidTrim", trim: "voidGlow", round: "voidShell", nose: "voidGlow", band: "voidGlow",
  });
  b.add("voidCore", new THREE.SphereGeometry(0.075, 14, 10), [0, 0.094, -1.5]);
  return out;
}
function buildPixelLauncher(b) {
  const p = 0.036;
  pixelLatheBoxes(b, PIXEL_LAUNCHER_TUBE, p, 0.06 + 4 * p, -0.16);
  b.box("blue", [0.2, 0.2, 0.52], [0, -0.02, 0.06]);
  b.box("dark", [0.15, 0.42, 0.2], [0, -0.3, 0.34], [-0.36, 0, 0]);
  b.box("blue", [0.15, 0.2, 0.84], [0, -0.08, 0.78], [0.06, 0, 0]);
  b.box("dark", [0.17, 0.31, 0.06], [0, -0.12, 1.22]);
  return { muzzle: [0, 0.06, -1.4] };
}
// 픽셀 페인트볼 건 — 1인칭과 같은 윤곽. 네모난 호퍼에 무지개 칸을 쌓아 멀리서도 읽힌다.
function buildPixelPaintball(b) {
  const p = 0.036;
  b.box("blue", [0.22, 0.28, 0.86], [0, 0, -0.22]);
  b.box("white", [0.225, 0.05, 0.86], [0, 0.125, -0.22]);
  b.box("pink", [0.226, 0.05, 0.56], [0, -0.09, -0.22]);
  b.box("dark", [0.226, 0.06, 0.6], [0, 0.02, -0.22]);
  ["red", "yellow", "mint", "aqua", "purple", "pink"].forEach((mat, i) => b.box(mat, [0.232, 0.04, 0.08], [0, 0.02, 0.02 - i * 0.1]));
  pixelLatheBoxes(b, PIXEL_PAINT_BARREL, p, -0.01 + 2 * p, -0.65);
  b.box("yellow", [0.15, 0.15, 0.06], [0, -0.01, -1.56]);
  const hopper = [-0.26, 0.44, -0.2];
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) b.box("dark", [0.035, 0.42, 0.035], [hopper[0] + x * 0.14, hopper[1], hopper[2] + z * 0.14]);
  b.box("dark", [0.32, 0.035, 0.32], [hopper[0], 0.24, hopper[2]]);
  b.box("pink", [0.32, 0.04, 0.32], [hopper[0], 0.66, hopper[2]]);
  ["red", "yellow", "mint", "aqua", "purple", "orange", "pink", "yellow", "aqua", "red", "mint", "purple"].forEach((mat, i) => {
    const layer = Math.floor(i / 4);
    b.box(mat, [0.11, 0.11, 0.11], [hopper[0] + ((i & 1) * 2 - 1) * 0.062, 0.32 + layer * 0.12, hopper[2] + (((i >> 1) & 1) * 2 - 1) * 0.062]);
  });
  b.box("dark", [0.14, 0.16, 0.14], [-0.2, 0.18, -0.2]);
  b.box("dark", [0.15, 0.44, 0.2], [0, -0.31, 0.2], [-0.36, 0, 0]);
  b.box("yellow", [0.16, 0.16, 0.56], [0, -0.13, 0.52]);
  b.box("orange", [0.165, 0.05, 0.56], [0, -0.19, 0.52]);
  return { muzzle: [0, -0.01, -1.62] };
}
// 에너지 드링크 — 손에 쥔 캔. 번개가 어느 쪽에서든 읽히게 앞뒤로 얹었다.
function buildEnergyDrink(b) {
  const up = [Math.PI / 2, 0, 0];
  b.tube("dark", 0.17, 0.17, 0.72, [0, 0, 0], 20, up);
  b.tube("nickel", 0.135, 0.17, 0.06, [0, 0.39, 0], 20, up);
  b.tube("nickel", 0.17, 0.135, 0.05, [0, -0.385, 0], 20, up);
  b.tube("nickel", 0.14, 0.14, 0.02, [0, 0.43, 0], 20, up);
  for (const s of [-1, 1]) {
    b.box("yellow", [0.06, 0.25, 0.03], [0.02, 0.12, s * 0.165], [0, 0, -0.36]);
    b.box("yellow", [0.17, 0.055, 0.03], [0, 0, s * 0.165]);
    b.box("yellow", [0.06, 0.25, 0.03], [-0.02, -0.12, s * 0.165], [0, 0, -0.36]);
    b.box("yellow", [0.03, 0.25, 0.06], [s * 0.165, 0.12, 0.02], [0.36, 0, 0]);
    b.box("yellow", [0.03, 0.055, 0.17], [s * 0.165, 0, 0]);
    b.box("yellow", [0.03, 0.25, 0.06], [s * 0.165, -0.12, -0.02], [0.36, 0, 0]);
  }
  return { muzzle: [0, 0.44, 0] };
}
// 코인 런처 — 1인칭과 같은 윤곽. 왼쪽 옆의 휴대용 게임기와 포구의 도트 폭탄이 멀리서도 읽히게 크게 얹었다.
function buildPixelBombLauncher(b) {
  const p = 0.036;
  pixelLatheBoxes(b, ARCADE_TUBE, p, 0.06 + 4 * p, -0.16);
  b.box("voidShell", [0.2, 0.2, 0.52], [0, -0.02, 0.06]);
  b.box("gold", [0.205, 0.028, 0.54], [0, 0.075, 0.06]);
  b.box("dark", [0.15, 0.42, 0.2], [0, -0.3, 0.34], [-0.36, 0, 0]);
  b.box("voidShell", [0.15, 0.2, 0.84], [0, -0.08, 0.78], [0.06, 0, 0]);
  b.box("gold", [0.17, 0.31, 0.06], [0, -0.12, 1.22]);
  b.box("dark", [0.05, 0.36, 0.3], [-0.26, 0, 0.12], [0, 0, -0.3]); // 옆면의 게임기
  b.box("gold", [0.056, 0.38, 0.03], [-0.26, 0, -0.03], [0, 0, -0.3]);
  b.box("gold", [0.056, 0.38, 0.03], [-0.26, 0, 0.27], [0, 0, -0.3]);
  b.box("glow", [0.06, 0.15, 0.22], [-0.285, 0.06, 0.12], [0, 0, -0.3]);
  b.box("red", [0.08, 0.05, 0.05], [-0.26, -0.11, 0.05], [0, 0, -0.3]);
  b.box("dark", [0.16, 0.024, 0.05], [-0.12, 0, 0.12]); // 몸통과 잇는 팔
  b.box("dark", [0.2, 0.2, 0.2], [0, 0.06, -1.68], undefined, 0.05); // 포구의 도트 폭탄
  b.box("gold", [0.215, 0.034, 0.215], [0, 0.06, -1.68]);
  b.box("gold", [0.04, 0.09, 0.04], [0, 0.2, -1.68]);
  return { muzzle: [0, 0.06, -1.8] };
}
// 드래곤 스나이퍼 — 1인칭과 같은 윤곽. 비늘 대신 고리·등지느러미로 읽히게 하고, 머리·뿔·접힌 날개·꼬리를 얹었다.
function buildDragonSniper(b) {
  b.box("demonIron", [0.2, 0.22, 1.1], [0, 0.06, -0.1], undefined, 0.04);
  b.box("gold", [0.205, 0.034, 0.84], [0, 0.09, -0.1], undefined, 0.008);
  b.box("demonGlow", [0.21, 0.012, 0.76], [0, 0.09, -0.1], undefined, 0.003);
  b.tube("demonIron", 0.075, 0.052, 1.4, [0, 0.045, -1.42], 12);
  for (let i = 0; i < 7; i++) b.add("demonGlow", new THREE.TorusGeometry(0.083 - i * 0.003, 0.009, 6, 16), [0, 0.045, -0.98 - i * 0.19]);
  const fin = new THREE.Shape();
  fin.moveTo(-0.5, 0);
  fin.quadraticCurveTo(-0.1, 0.5, 0.8, 1);
  fin.quadraticCurveTo(0.26, 0.36, 0.5, 0);
  fin.closePath();
  const finGeo = (size) => new THREE.ExtrudeGeometry(fin, { depth: 0.1, bevelEnabled: false, curveSegments: 6 })
    .translate(0, 0, -0.05).rotateY(-Math.PI / 2).scale(size, size, size);
  for (let i = 0; i < 7; i++) b.add("demonBone", finGeo(0.13 - i * 0.008), [0, 0.11 - i * 0.003, -0.98 - i * 0.19]);
  // 머리 — 위턱, 벌어진 아래턱, 뿔, 눈.
  b.add("demonIron", new THREE.SphereGeometry(0.105, 12, 10).scale(0.95, 0.82, 1.2), [0, 0.058, -2.3]);
  b.tube("demonIron", 0.085, 0.042, 0.3, [0, 0.07, -2.54], 8);
  b.box("gold", [0.016, 0.012, 0.26], [0, 0.118, -2.52], undefined, 0.004);
  b.tube("demonIron", 0.066, 0.034, 0.27, [0, -0.005, -2.5], 8, [-0.2, 0, 0]);
  b.add("demonGlow", new THREE.SphereGeometry(0.04, 8, 6), [0, 0.03, -2.56]);
  for (const s of [-1, 1]) {
    b.add("demonGlow", new THREE.SphereGeometry(0.018, 8, 6), [s * 0.08, 0.1, -2.34]);
    b.curve("demonBone", [[s * 0.06, 0.13, -2.25], [s * 0.1, 0.18, -2.11], [s * 0.085, 0.27, -1.96]], 0.013, 12, 6);
    // 접힌 날개 — 몸통 옆에 붙어 뒤로 눕는다.
    const wing = new THREE.Shape();
    wing.moveTo(0, 0);
    wing.quadraticCurveTo(0.26, 0.14, 0.56, 0.1);
    wing.quadraticCurveTo(0.36, -0.02, 0.42, -0.1);
    wing.quadraticCurveTo(0.2, -0.06, 0.18, -0.16);
    wing.quadraticCurveTo(0.08, -0.1, 0, -0.06);
    wing.closePath();
    b.add("demonWing", new THREE.ShapeGeometry(wing, 10).rotateY(-Math.PI / 2), [s * 0.12, 0.08, -0.14]);
    b.curve("demonBone", [[s * 0.122, 0.08, -0.14], [s * 0.122, 0.2, 0.12], [s * 0.122, 0.18, 0.42]], 0.01, 10, 5);
  }
  b.box("demonIron", [0.12, 0.3, 0.24], [0, -0.26, -0.2]);
  b.box("demonGlow", [0.125, 0.2, 0.1], [0, -0.26, -0.26], undefined, 0.01);
  b.box("demonIron", [0.15, 0.44, 0.2], [0, -0.32, 0.32], [-0.36, 0, 0], 0.04);
  // 꼬리 — 개머리판. 금 고리와 지느러미.
  b.tube("demonIron", 0.05, 0.08, 0.86, [0, -0.03, 0.86], 12);
  for (const z of [0.52, 1.24]) b.add("gold", new THREE.TorusGeometry(z < 1 ? 0.088 : 0.056, 0.01, 6, 16), [0, -0.03, z]);
  b.add("demonBone", finGeo(0.3), [0, 0.04, 1.2]);
  b.add("demonBone", finGeo(0.24), [0, -0.1, 1.22], [0, 0, Math.PI]);
  rail(b, -0.6, 0.38, 0.19);
  b.tube("demonIron", 0.085, 0.085, 0.8, [0, 0.4, -0.12], 20);
  b.tube("demonIron", 0.11, 0.085, 0.24, [0, 0.4, -0.62], 20);
  b.tube("demonIron", 0.085, 0.1, 0.16, [0, 0.4, 0.34], 20);
  b.tube("gold", 0.1, 0.1, 0.012, [0, 0.4, -0.745], 20);
  for (const z of [-0.36, 0.12]) b.box("gold", [0.06, 0.12, 0.08], [0, 0.27, z], undefined, 0.01); // 조준경 받침
  return { muzzle: [0, 0.03, -2.72] };
}
// 사이버 미니건 — 미니건과 같은 윤곽. 총열마다 네온 줄, 육각 고리, 위에 뜬 홀로그램 판.
function buildCyberMinigun(b) {
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    b.tube("cyber", 0.04, 0.04, 1.5, [Math.cos(a) * 0.12, Math.sin(a) * 0.12, -1.05], 8);
    b.box("cyberCyan", [0.014, 0.014, 1.3], [Math.cos(a) * 0.164, Math.sin(a) * 0.164, -1.05], undefined, 0.003);
  }
  for (const z of [-1.7, -1]) {
    b.tube("cyberPlate", 0.2, 0.2, 0.08, [0, 0, z], 6);
    b.add("cyberPink", new THREE.TorusGeometry(0.205, 0.012, 6, 6), [0, 0, z - 0.045]);
  }
  b.tube("cyberPlate", 0.06, 0.06, 1.5, [0, 0, -1.05], 6);
  b.tube("cyber", 0.23, 0.23, 0.5, [0, 0, -0.08], 6);
  b.add("cyberCyan", new THREE.TorusGeometry(0.235, 0.012, 6, 6), [0, 0, -0.34]);
  b.box("cyber", [0.36, 0.4, 0.46], [0, -0.02, 0.36], undefined, 0.03);
  b.box("cyberCyan", [0.365, 0.016, 0.4], [0, 0.06, 0.36], undefined, 0.004);
  b.box("cyberPink", [0.365, 0.05, 0.1], [0, -0.1, 0.36], undefined, 0.01);
  b.box("cyber", [0.34, 0.42, 0.5], [-0.32, -0.2, 0.16], undefined, 0.03);
  for (let i = 0; i < 3; i++) b.box(i % 2 ? "cyberPink" : "cyberCyan", [0.345, 0.02, 0.44], [-0.32, -0.28 + i * 0.07, 0.16], undefined, 0.005);
  b.box("cyberCyan", [0.1, 0.06, 0.4], [-0.16, -0.05, 0], undefined, 0.02); // 탄띠 홈
  b.box("cyber", [0.13, 0.4, 0.17], [0, -0.32, 0.6], [-0.2, 0, 0], 0.04);
  b.box("cyberPlate", [0.06, 0.06, 0.62], [0, 0.3, -0.18], undefined, 0.02);
  b.box("cyberPlate", [0.06, 0.12, 0.06], [0, 0.24, -0.46], undefined, 0.02);
  b.box("cyberPlate", [0.06, 0.12, 0.06], [0, 0.24, 0.1], undefined, 0.02);
  b.add("cyberBlade", new THREE.PlaneGeometry(0.46, 0.22), [0, 0.56, -0.1], [-0.4, 0, 0]); // 홀로그램 판
  return { muzzle: [0, 0, -1.84] };
}
// 공허 스프레이 — 뭉툭한 몸통에 벌어진 나팔, 입 속의 구슬과 발톱.
// 사이버 스프레이 — 탄소 몸통과 네모난 총구, 네온 줄과 네 모서리의 방출구.
function buildCyberSpray(b) {
  b.box("cyber", [0.3, 0.26, 0.42], [0, 0, 0], undefined, 0.02);
  b.box("cyberPlate", [0.31, 0.05, 0.28], [0, 0.11, 0], undefined, 0.006);
  b.box("cyberCyan", [0.312, 0.016, 0.34], [0, 0.03, 0]);
  b.box("cyberPink", [0.312, 0.07, 0.24], [0, -0.06, 0]);
  b.box("cyber", [0.24, 0.22, 0.66], [0, 0.0, -0.5], undefined, 0.02);
  for (const s of [-1, 1]) {
    b.box("cyberCyan", [0.248, 0.012, 0.56], [0, s * 0.05, -0.5]);
    b.box("cyberPlate", [0.3, 0.05, 0.1], [0, s * 0.125, -0.84], undefined, 0.006);
    b.box("cyberPlate", [0.05, 0.3, 0.1], [s * 0.125, 0, -0.84], undefined, 0.006);
    for (const t of [-1, 1]) b.tube("cyberCyan", 0.03, 0.034, 0.08, [s * 0.062, t * 0.062, -0.88], 8);
  }
  b.box("cyberPink", [0.06, 0.012, 0.3], [0, 0.135, -0.04]);
  b.box("cyber", [0.13, 0.42, 0.18], [0, -0.3, 0.18], [-0.32, 0, 0], 0.03);
  return { muzzle: [0, 0, -0.95] };
}

function buildVoidSpray(b) {
  b.box("voidShell", [0.3, 0.26, 0.42], [0, 0, 0], undefined, 0.03);
  b.box("voidGlow", [0.305, 0.016, 0.34], [0, 0.03, 0]);
  b.lathe("voidShell", [[0.09, -0.2], [0.09, -0.5], [0.12, -0.74], [0.18, -0.9], [0.26, -1.02], [0.27, -1.06]], 8);
  b.lathe("voidTrim", [[0.26, -1.06], [0.16, -0.92], [0.06, -0.8], [0, -0.78]], 8);
  for (const [z, r] of [[-0.36, 0.1], [-0.74, 0.13]]) b.tube("voidGlow", r, r, 0.024, [0, 0, z], 8);
  b.add("voidGlow", new THREE.TorusGeometry(0.27, 0.012, 6, 8), [0, 0, -1.06]);
  b.add("voidCore", new THREE.SphereGeometry(0.11, 14, 10), [0, 0, -1.0]);
  b.add("voidHalo", new THREE.SphereGeometry(0.17, 12, 8), [0, 0, -1.0]);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const at = (r, z) => [Math.cos(a) * r, Math.sin(a) * r, z];
    b.curve("voidTrim", [at(0.26, -1.04), at(0.32, -1.16), at(0.28, -1.28), at(0.18, -1.34)], 0.02, 12, 6);
  }
  b.box("voidShell", [0.17, 0.4, 0.2], [0, -0.28, 0.14], [-0.3, 0, 0], 0.03);
  return { muzzle: [0, 0, -1.34] };
}
// 천사 피스톨 — 상아색과 금, 나팔 총구, 바깥으로 펼친 깃털, 머리 위의 후광.
function buildAngelPistol(b) {
  b.box("white", [0.14, 0.15, 0.72], [0, 0.08, -0.13], undefined, 0.03);
  for (const y of [0.13, 0.03]) b.box("gold", [0.145, 0.016, 0.62], [0, y, -0.13], undefined, 0.004);
  b.box("gold", [0.06, 0.012, 0.56], [0, 0.16, -0.16], undefined, 0.003);
  b.tube("gold", 0.034, 0.04, 0.34, [0, 0.08, -0.62], 14);
  b.lathe("gold", [[0.04, -0.72], [0.06, -0.84], [0.1, -0.92], [0.115, -0.95]], 18, [0, 0.08, 0]);
  b.add("gold", new THREE.TorusGeometry(0.11, 0.008, 6, 22), [0, 0.08, -0.95]);
  b.box("white", [0.12, 0.38, 0.17], [0, -0.22, 0.06], [-0.3, 0, 0], 0.03);
  b.box("gold", [0.125, 0.03, 0.18], [0, -0.36, 0.02], [-0.3, 0, 0], 0.006);
  b.add("gold", new THREE.TorusGeometry(0.08, 0.008, 6, 26), [0, 0.28, 0.05], [Math.PI / 2, 0, 0]); // 후광
  b.add("glow", new THREE.TorusGeometry(0.08, 0.014, 6, 26), [0, 0.28, 0.05], [Math.PI / 2, 0, 0]);
  // 옆구리의 깃털 — 왼쪽 총도 같은 모형을 쓰므로 양옆에 달았다.
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.bezierCurveTo(0.2, 0.16, 0.22, 0.7, 0.04, 1);
  shape.bezierCurveTo(-0.14, 0.8, -0.18, 0.2, 0, 0);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      const a = s * (0.35 + i * 0.26);
      const len = 0.34 - i * 0.03;
      for (const dz of [0.11, 0.112]) { // 앞뒤 두 장 — 어느 쪽에서 봐도 보이게
        const feather = new THREE.ShapeGeometry(shape, 6);
        feather.scale(len * 0.62, len, 1);
        b.add("white", feather, [s * 0.07, 0.1, dz], dz > 0.111 ? [0, 0, -a] : [0, Math.PI, a]);
      }
    }
  }
  return { muzzle: [0, 0.08, -0.96] };
}
// 픽셀 활 — 1인칭과 같은 도트 그림을 사람 크기로. 같은 줄의 같은 색은 이어서 찍는다.
function buildPixelBow(b) {
  const p = 0.047; // 1인칭 칸(0.0125)의 약 3.75배 — 활 높이가 3인칭 활과 맞는다
  const cells = pixelBowArt(0.0125).flatMap(([c, r, w, h, key]) => Array.from({ length: h }, (_, i) => [c, r + i, w, key]));
  for (const [c, r, w, key] of cells) b.add(PIXEL_MAT[key], new THREE.BoxGeometry(0.08, p, w * p), [0, -r * p, -(c + (w - 1) / 2) * p]);
  b.curve("white", [[0, 1.5, -0.45], [0, 0, 0.5]], 0.008, 2, 5); // 당겨진 시위
  b.curve("white", [[0, -1.5, -0.45], [0, 0, 0.5]], 0.008, 2, 5);
  const a = 0.032;
  for (const [col, row, w, h, key] of PIXEL_BOW_ARROW) {
    b.add(PIXEL_MAT[key], new THREE.BoxGeometry(0.03, h * a, w * a), [0, (2 - row - (h - 1) / 2) * a, 0.5 - (col + (w - 1) / 2) * a]);
  }
  return { muzzle: [0, 0, -1.14] };
}
// 사이버 핸드건 — 탄소 슬라이드에 네온, 네모난 보정기.
function buildCyberHandgun(b) {
  b.box("cyber", [0.14, 0.15, 0.74], [0, 0.08, -0.13], undefined, 0.02);
  b.box("cyberPlate", [0.145, 0.04, 0.6], [0, 0.05, -0.13], undefined, 0.006);
  b.box("cyberCyan", [0.15, 0.014, 0.54], [0, 0.05, -0.13], undefined, 0.002);
  b.box("cyberCyan", [0.03, 0.014, 0.46], [0, 0.163, -0.16], undefined, 0.002);
  for (let i = 0; i < 3; i++) b.box("cyberPink", [0.145, 0.07, 0.016], [0, 0.09, 0.1 + i * 0.05], undefined, 0.002);
  b.box("cyber", [0.14, 0.14, 0.18], [0, 0.08, -0.6], undefined, 0.012);
  for (const x of [-0.072, 0.072]) b.box("cyberCyan", [0.008, 0.08, 0.12], [x, 0.08, -0.6], undefined, 0.002);
  b.tube("cyberPlate", 0.034, 0.04, 0.2, [0, 0.08, -0.42], 8);
  b.box("cyber", [0.12, 0.38, 0.17], [0, -0.22, 0.06], [-0.3, 0, 0], 0.03);
  b.box("cyberCyan", [0.125, 0.3, 0.02], [0, -0.2, 0.12], [-0.3, 0, 0], 0.004);
  return { muzzle: [0, 0.08, -0.7] };
}
function buildVoidSniper(b) {
  b.box("voidShell", [0.2, 0.22, 1.1], [0, 0.06, -0.1], undefined, 0.02);
  b.box("voidGlow", [0.21, 0.016, 0.9], [0, 0.1, -0.1], undefined, 0.002);
  b.box("voidTrim", [0.24, 0.24, 0.9], [0, -0.02, -1.0], undefined, 0.03);
  b.tube("voidShell", 0.056, 0.05, 1.1, [0, 0.05, -1.98], 8);
  for (const z of [-1.7, -2.1, -2.4]) b.tube("voidGlow", 0.062, 0.062, 0.02, [0, 0.05, z], 8);
  for (const deg of [90, 210, 330]) {
    const a = (deg * Math.PI) / 180;
    const at = (r, z) => [Math.cos(a) * r, 0.05 + Math.sin(a) * r, z];
    b.curve("voidTrim", [at(0.06, -2.5), at(0.16, -2.66), at(0.17, -2.86), at(0.1, -3.04), at(0.05, -3.12)], 0.014, 14, 6);
  }
  b.add("voidCore", new THREE.SphereGeometry(0.08, 14, 10), [0, 0.05, -2.84]);
  b.add("voidHalo", new THREE.SphereGeometry(0.13, 12, 8), [0, 0.05, -2.84]);
  b.add("voidGlow", new THREE.TorusGeometry(0.12, 0.008, 6, 28), [0, 0.05, -2.84], [1.18, 0, 0]);
  b.box("voidTrim", [0.12, 0.3, 0.24], [0, -0.26, -0.2]);
  b.box("voidShell", [0.15, 0.44, 0.2], [0, -0.32, 0.32], [-0.36, 0, 0], 0.04);
  b.box("voidShell", [0.17, 0.1, 0.7], [0, 0.1, 0.86], undefined, 0.03); // 뼈대 개머리판
  b.box("voidShell", [0.17, 0.09, 0.66], [0, -0.14, 0.9], undefined, 0.03);
  b.box("voidTrim", [0.18, 0.4, 0.06], [0, -0.04, 1.2], undefined, 0.02);
  b.tube("voidShell", 0.085, 0.085, 0.8, [0, 0.4, -0.12], 16);
  b.tube("voidShell", 0.11, 0.085, 0.24, [0, 0.4, -0.62], 16);
  b.tube("voidGlow", 0.09, 0.09, 0.018, [0, 0.4, -0.3], 16);
  b.box("voidTrim", [0.12, 0.14, 0.4], [0, 0.26, -0.14], undefined, 0.02);
  return { muzzle: [0, 0.05, -3.14] };
}

// 악마 보우 — 천사의 보우와 같은 활에 박쥐 날개와 뿔을 달았다.
function buildDemonBow(b) {
  const limb = (s) => [[0, 0.1 * s, 0], [0.02, 0.6 * s, -0.08], [0.03, 1.1 * s, -0.26], [0.01, 1.5 * s, -0.5]];
  for (const s of [1, -1]) b.curve("demonIron", limb(s), 0.03, 20);
  b.box("demonRed", [0.1, 0.36, 0.11], [0, 0, 0], undefined, 0.03);
  b.add("demonBone", new THREE.SphereGeometry(0.075, 12, 10), [0, 0, -0.06]); // 쥠쇠의 해골
  for (const s of [-1, 1]) b.add("demonGlow", new THREE.SphereGeometry(0.018, 8, 6), [s * 0.03, 0.012, -0.12]);
  b.curve("demonGlow", [[0.01, 1.5, -0.5], [0, 0, 0.5]], 0.007, 2, 5); // 당겨진 시위
  b.curve("demonGlow", [[0.01, -1.5, -0.5], [0, 0, 0.5]], 0.007, 2, 5);
  b.tube("demonIron", 0.012, 0.012, 1.6, [0, 0, -0.3], 6);
  b.tube("demonGlow", 0.002, 0.035, 0.14, [0, 0, -1.16], 8);
  for (const s of [1, -1]) {
    const path = new THREE.CatmullRomCurve3(limb(s).map((p) => new THREE.Vector3(...p)));
    const fingers = [[0.16, 0.56], [0.42, 0.76], [0.68, 0.88], [0.92, 0.74]].map(([t, reach], i) => {
      const k = i / 3;
      const base = path.getPoint(t);
      const dir = new THREE.Vector3(-0.1, s * (0.3 + k * 1.1), -1 + k * 0.45).normalize();
      return { base, tip: base.clone().addScaledVector(dir, reach) };
    });
    const position = [];
    for (let i = 0; i + 1 < fingers.length; i++) {
      const [p, q] = [fingers[i], fingers[i + 1]];
      const dip = p.tip.clone().lerp(q.tip, 0.5).lerp(p.base.clone().lerp(q.base, 0.5), 0.36);
      for (const v of [p.base, p.tip, dip, p.base, dip, q.base, q.base, dip, q.tip]) position.push(v.x, v.y, v.z);
    }
    const wing = new THREE.BufferGeometry();
    wing.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
    wing.computeVertexNormals();
    b.add("demonWing", wing);
    for (const { base, tip } of fingers) b.curve("demonBone", [base.toArray(), tip.toArray()], 0.01, 2, 5);
    const end = path.getPoint(1);
    b.curve("demonBone", [[end.x, end.y, end.z], [end.x, end.y + s * 0.2, end.z - 0.1], [end.x, end.y + s * 0.36, end.z + 0.02]], 0.022, 8, 6);
  }
  return { muzzle: [0, 0, -1.24] };
}

// 픽셀 화염방사기 — 도트 그림을 그대로 상자로 찍는다.
// 둥글게 깎는 도트 그림(pixelLathe) — 같은 줄에서 색과 폭이 같은 칸을 이어 상자 수를 줄인다.
function pixelLatheBoxes(b, rects, p, top, rear) {
  const cells = pixelLathe(rects).sort((a, z) => a.r - z.r || a.c - z.c);
  for (let i = 0; i < cells.length;) {
    const { c, r, key, span } = cells[i];
    let w = 1;
    while (cells[i + w]?.r === r && cells[i + w].c === c + w && cells[i + w].key === key && cells[i + w].span === span) w++;
    b.add(PIXEL_MAT[key], new THREE.BoxGeometry(span * p, p, w * p), [0, top - r * p, rear - (c + (w - 1) / 2) * p]);
    i += w;
  }
}
function buildPixelRpg(b) {
  const p = 0.06;
  pixelLatheBoxes(b, PIXEL_RPG_TUBE, p, 5 * p, 1.02);
  pixelLatheBoxes(b, PIXEL_RPG_ROCKET, p, 4 * p, -0.46);
  b.box("dark", [0.13, 0.36, 0.17], [0, -0.32, 0.05], [-0.25, 0, 0]); // 뒤 손잡이
  b.box("dark", [0.13, 0.32, 0.16], [0, -0.3, -0.55], [-0.12, 0, 0]); // 앞 손잡이
  b.box("blue", [0.16, 0.05, 0.16], [-0.27, 0.13, -0.3]); // 조준기 받침
  b.box("white", [0.2, 0.04, 0.05], [-0.33, 0.33, -0.3]); // 네모난 조준기
  b.box("dark", [0.2, 0.04, 0.05], [-0.33, 0.17, -0.3]);
  for (const x of [-0.41, -0.25]) b.box("blue", [0.04, 0.14, 0.05], [x, 0.25, -0.3]);
  return { muzzle: [0, 0, -1.84] };
}
function buildPixelFlamethrower(b) {
  const p = 0.052;
  const rear = 0.56;
  const top = 0.25;
  for (const [col, row, w, h, key] of PIXEL_FLAME_ART) {
    b.add(PIXEL_MAT[key], new THREE.BoxGeometry(0.17, h * p, w * p), [
      0, top - (row + (h - 1) / 2) * p, rear - (col + (w - 1) / 2) * p,
    ]);
  }
  return { muzzle: [0, 0.02, -1.5] };
}

// 악마 스프레이 — 짧고 굵은 총에 뿔이 돋고 총구는 이빨 달린 아가리다.
function buildDemonSpray(b) {
  const low = demonGunSculptLow(); // 1인칭과 같은 조각을 성긴 격자로 뜬 것
  const K = 3;
  const big = (geo) => geo.clone().scale(K, K, K);
  const body = [0, 0.04, -0.1];
  const head = [0, -0.05, -0.46];
  b.add("demonIron", big(low.sprayBody), body);
  b.add("demonIron", big(low.sprayHead), head);
  b.add("demonIron", big(low.sprayJaw), head, [0.18, 0, 0]); // 살짝 벌린 턱 — 멀리서도 입이 보인다
  b.add("demonGlow", new THREE.CircleGeometry(0.1, 16).rotateY(Math.PI), [0, 0.04, -0.9]);
  for (let i = -4; i <= 4; i++) {
    const x = i * 0.03;
    const curve = (x / 0.15) ** 2 * 0.22;
    const tooth = new THREE.ConeGeometry(Math.abs(i) === 3 ? 0.02 : 0.015, Math.abs(i) === 3 ? 0.1 : 0.06, 6).rotateX(Math.PI);
    b.add("demonBone", tooth, [x, 0.05, -1.17 + curve]);
  }
  for (const s of [-1, 1]) {
    b.curve("demonBone", [[s * 0.13, 0.17, -0.05], [s * 0.19, 0.21, -0.05], [s * 0.225, 0.27, -0.01]], 0.042, 8, 7); // 뿔 — 끝으로 갈수록 가늘어진다
    b.curve("demonBone", [[s * 0.225, 0.27, -0.01], [s * 0.25, 0.33, 0.04], [s * 0.262, 0.39, 0.1]], 0.03, 8, 6);
    b.curve("demonBone", [[s * 0.262, 0.39, 0.1], [s * 0.255, 0.44, 0.16], [s * 0.225, 0.47, 0.21]], 0.017, 8, 6);
    b.add("demonGlow", new THREE.SphereGeometry(0.018, 8, 6), [s * 0.1, 0.13, -0.84]); // 머리의 눈
    b.add("demonGlow", new THREE.SphereGeometry(0.03, 8, 6).scale(1.4, 0.5, 0.6), [s * 0.072, 0.09, 0.13]); // 뒷면의 눈
    b.tube("gold", 0.152, 0.152, 0.02, [0, 0.076, s > 0 ? -0.33 : -0.6], 16);
  }
  b.add("demonBone", low.skull.clone().scale(1.9, 1.9, 1.9), [-0.27, 0.0, -0.25], [0, -1.8, 0]); // 옆구리의 해골
  b.add("demonBone", low.cap.clone().scale(1.9, 1.9, 1.9), [-0.27, 0.0, -0.25], [0, -1.8, 0]);
  b.add("demonGlow", new THREE.SphereGeometry(0.018, 8, 6), [-0.36, 0.0, -0.2]);
  b.add("demonGlow", new THREE.SphereGeometry(0.018, 8, 6), [-0.36, 0.0, -0.29]);
  b.box("demonIron", [0.12, 0.38, 0.17], [0, -0.22, 0.06], [-0.3, 0, 0], 0.035);
  for (let i = 0; i < 3; i++) b.box("demonBone", [0.13, 0.024, 0.18], [0, -0.14 - i * 0.09, 0.03 + i * 0.03], [-0.3, 0, 0], 0.008);
  b.box("demonIron", [0.035, 0.03, 0.2], [0, -0.1, -0.06]);
  return { muzzle: [0, 0.04, -1.16] };
}

// 캔디 스프링 — 분홍·흰색 코일 끝에 막대사탕.
// 사신의 낫 — 금줄을 감은 척추뼈 자루, 뿔 달린 왕관을 쓴 해골, 룬 고리, 달아오른 날, 찢어진 천과 등불.
function buildReaperScythe(b) {
  b.tube("soul", 0.044, 0.04, 2, [0, 0, -0.4], 8);
  for (let z = -1.36, i = 0; z < 0.1; z += 0.16, i++) {
    b.tube("demonBone", 0.07, 0.06, 0.1, [0, 0, z], 8);
    b.box("demonBone", [0.2, 0.024, 0.04], [0, 0, z], undefined, 0.006);
    if (i % 3 === 1) b.tube("gold", 0.074, 0.074, 0.02, [0, 0, z + 0.07], 10);
  }
  b.tube("dark", 0.058, 0.058, 0.22, [0, 0, 0.3], 10);
  for (const z of [0.18, 0.42]) b.tube("gold", 0.066, 0.066, 0.024, [0, 0, z], 10);
  b.add("demonBone", new THREE.SphereGeometry(0.15, 18, 14).scale(0.92, 1, 1.06), [0, 0.05, -1.58]);
  b.box("demonBone", [0.17, 0.07, 0.17], [0, -0.12, -1.6], undefined, 0.02);
  for (const z of [-1.73, -1.43]) { // 앞뒤 얼굴
    for (const x of [-0.058, 0.058]) {
      b.add("voidCore", new THREE.SphereGeometry(0.044, 10, 8).scale(1, 1, 0.5), [x, 0.04, z]);
      b.add("soul", new THREE.SphereGeometry(0.02, 8, 6), [x, 0.04, z + (z < -1.5 ? -0.02 : 0.02)]);
    }
    b.add("soul", new THREE.OctahedronGeometry(0.024), [0, 0.13, z]);
  }
  b.tube("gold", 0.142, 0.142, 0.014, [0, 0.12, -1.58], 20, [Math.PI / 2, 0, 0]); // 금관
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    b.add("gold", new THREE.ConeGeometry(0.02, 0.09, 4), [Math.cos(a) * 0.135, 0.17, -1.58 + Math.sin(a) * 0.14]);
  }
  for (const s of [-1, 1]) { // 뿔
    b.curve("demonIron", [[s * 0.09, 0.12, -1.58], [s * 0.2, 0.22, -1.6], [s * 0.26, 0.38, -1.58]], 0.03, 12, 7);
    b.curve("demonIron", [[s * 0.26, 0.38, -1.58], [s * 0.26, 0.5, -1.54], [s * 0.2, 0.6, -1.5]], 0.018, 10, 6);
    b.curve("soul", [[s * 0.2, 0.6, -1.5], [s * 0.14, 0.66, -1.46]], 0.009, 4, 5);
  }
  scytheBlade(b, "reaperBlade", "soul", true);
  // 룬 고리 — 해골 뒤.
  for (const r of [0.44, 0.3]) b.add("soul", new THREE.TorusGeometry(r, 0.008, 6, 48), [0, 0.05, -1.72]);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    b.box("gold", [0.03, 0.08, 0.01], [Math.cos(a) * 0.37, 0.05 + Math.sin(a) * 0.37, -1.72], [0, 0, a + Math.PI / 2], 0.003);
  }
  // 찢어진 천 — 끝이 들쭉날쭉한 띠 셋.
  for (const [x, w, len] of [[-0.12, 0.17, 0.56], [-0.02, 0.19, 0.72], [0.08, 0.14, 0.5]]) {
    const cloth = new THREE.BoxGeometry(w, len, 0.012, 2, 8, 1);
    const pos = cloth.getAttribute("position");
    for (let i = 0; i < pos.count; i++) {
      const q = (len / 2 - pos.getY(i)) / len;
      pos.setZ(i, pos.getZ(i) + Math.sin(q * 6 + x * 20) * 0.04 * q);
      if (q > 0.99) pos.setY(i, pos.getY(i) + (Math.abs(pos.getX(i)) < 0.01 ? -0.05 : 0.04));
    }
    cloth.computeVertexNormals();
    b.add("demonRed", cloth, [x, -0.24 - len / 2, -1.42]);
  }
  b.curve("gold", [[0.12, -0.02, -1.42], [0.15, -0.14, -1.42], [0.15, -0.24, -1.42]], 0.012, 8, 6); // 등불
  b.tube("gold", 0.06, 0.06, 0.03, [0.15, -0.25, -1.42], 8, [Math.PI / 2, 0, 0]);
  b.tube("gold", 0.06, 0.06, 0.03, [0.15, -0.39, -1.42], 8, [Math.PI / 2, 0, 0]);
  b.add("soul", new THREE.SphereGeometry(0.044, 10, 8), [0.15, -0.32, -1.42]);
  return { muzzle: [0.9, -0.5, -1.6] };
}
// 사이버 낫 — 탄소 자루와 투사기, 빛으로 된 날.
function buildCyberScythe(b) {
  b.tube("cyber", 0.05, 0.042, 2.2, [0, 0, -0.45], 8);
  b.box("cyberCyan", [0.014, 0.014, 1.9], [-0.05, 0, -0.5], undefined, 0.003);
  b.box("cyberPink", [0.014, 0.014, 1.9], [0.05, 0, -0.5], undefined, 0.003);
  for (const z of [-1.3, -1, -0.7, -0.4]) {
    b.tube("cyberPlate", 0.066, 0.066, 0.08, [0, 0, z], 8);
    b.tube("cyberCyan", 0.069, 0.069, 0.016, [0, 0, z + 0.05], 8);
  }
  b.tube("cyberPlate", 0.066, 0.066, 0.26, [0, 0, 0.3], 8);
  b.box("cyber", [0.22, 0.22, 0.26], [0, 0.04, -1.58], undefined, 0.03);
  for (const z of [-1.71, -1.45]) b.add("cyberPink", new THREE.TorusGeometry(0.05, 0.012, 6, 16), [0, 0.03, z]);
  scytheBlade(b, "cyberBlade", "cyberCyan");
  return { muzzle: [0.9, -0.5, -1.6] };
}
// 픽셀 낫 — 1인칭과 같은 도트 날을 줄마다 이어 상자로 찍는다.
function buildPixelScythe(b) {
  const shaft = 0.046;
  pixelLatheBoxes(b, PIXEL_SCYTHE_SHAFT, shaft, 1.5 * shaft, 0.5);
  const p = 0.0386;
  const cells = pixelScytheBlade(0.0135).sort((a, z) => a[1] - z[1] || a[0] - z[0]);
  for (let i = 0; i < cells.length;) {
    const [col, row, , , key] = cells[i];
    let w = 1;
    while (cells[i + w]?.[1] === row && cells[i + w][0] === col + w && cells[i + w][4] === key) w++;
    b.add(PIXEL_MAT[key], new THREE.BoxGeometry(w * p, p, 0.05), [-0.12 + (col + (w - 1) / 2) * p, 0.14 - row * p, -1.58]);
    i += w;
  }
  return { muzzle: [0.9, -0.5, -1.6] };
}
// 픽셀 스프링 — 1인칭과 같은 나선과 별을 상자로 찍는다.
function buildPixelSpring(b) {
  const p = 0.036;
  const box = new THREE.BoxGeometry(p, p, p);
  for (const { x, y, z, key } of pixelHelix({ turns: 4, radius: 4, length: 18 })) {
    b.add(PIXEL_MAT[key], box.clone(), [x * p, 0.14 + y * p, -0.14 - z * p]);
  }
  box.dispose();
  const cell = 0.036;
  for (const [col, row, w, h, key] of PIXEL_SPRING_STAR) {
    b.add(PIXEL_MAT[key], new THREE.BoxGeometry(w * cell, h * cell, 0.06), [
      (col + (w - 1) / 2 - 5) * cell, 0.14 + (5 - row - (h - 1) / 2) * cell, -0.96,
    ]);
  }
  pixelLatheBoxes(b, PIXEL_SPRING_BASE.slice(0, 2), 0.036, 0.14 + 4 * 0.036, 0.24);
  b.tube("red", 0.17, 0.17, 0.06, [0, 0.14, -0.13], 12);
  b.box("metal", [0.04, 0.04, 0.7], [0, 0.14, -0.5]);
  return { muzzle: [0, 0.14, -1] };
}
function buildCandySpring(b) {
  const turns = 4;
  for (let i = 0; i < turns * 8; i++) {
    const a0 = (i / 8) * Math.PI * 2;
    const a1 = ((i + 1) / 8) * Math.PI * 2;
    const point = (a, k) => [Math.cos(a) * 0.13, 0.14 + Math.sin(a) * 0.13, -0.16 - k * 0.72];
    b.curve(i % 2 ? "white" : "pink", [point(a0, i / (turns * 8)), point(a1, (i + 1) / (turns * 8))], 0.038, 2, 8);
  }
  const face = new THREE.CylinderGeometry(0.2, 0.2, 0.06, 28);
  face.rotateX(Math.PI / 2);
  b.add("pink", face, [0, 0.14, -0.96]);
  const swirl = new THREE.TorusGeometry(0.12, 0.024, 8, 28);
  for (const z of [-0.925, -0.995]) b.add("white", swirl.clone(), [0, 0.14, z]);
  b.tube("mint", 0.17, 0.17, 0.05, [0, 0.14, -0.13], 20);
  b.tube("purple", 0.09, 0.1, 0.26, [0, 0.14, 0.08], 14);
  return { muzzle: [0, 0.14, -1.0] };
}

// 점프 부스터 — 흰 추진기 몸통 + 양옆 노즐 + 앞의 흡입구.
function buildJumpBooster(b) {
  b.lathe("white", [[0.1, -0.84], [0.16, -0.84], [0.17, -0.8], [0.16, -0.5], [0.15, -0.25], [0.1, -0.16], [0, -0.14]], 22, [0, 0.14, 0]);
  b.tube("dark", 0.135, 0.135, 0.02, [0, 0.14, -0.84], 20);
  b.tube("orange", 0.17, 0.17, 0.09, [0, 0.14, -0.6], 20);
  b.tube("glow", 0.06, 0.06, 0.02, [0, 0.14, -0.855], 12);
  for (const s of [-1, 1]) {
    b.box("dark", [0.1, 0.06, 0.12], [s * 0.18, 0.12, -0.48], undefined, 0.016);
    b.lathe("white", [[0.04, -0.58], [0.065, -0.58], [0.07, -0.4], [0.095, -0.24]], 14, [s * 0.24, 0.12, 0]);
    b.lathe("glow", [[0, -0.34], [0.05, -0.32], [0.09, -0.24]], 12, [s * 0.24, 0.12, 0]);
  }
  b.tube("poly", 0.09, 0.1, 0.26, [0, 0.14, 0.02], 14);
  return { muzzle: [0, 0.14, -0.86] };
}

// 공허 수류탄 — 두 손 사이에 검은 구슬이 떠 있다.
function buildVoidGrenade(b) {
  b.add("voidCore", new THREE.SphereGeometry(0.3, 20, 16), [0, 0, 0]);
  b.add("voidHalo", new THREE.SphereGeometry(0.46, 18, 12), [0, 0, 0]);
  b.add("voidHalo", new THREE.RingGeometry(0.36, 0.72, 40), [0, 0, 0], [1.25, 0, 0]);
  b.add("voidGlow", new THREE.TorusGeometry(0.335, 0.012, 8, 48), [0, 0, 0], [1.25, 0, 0]);
  // 삼중 고리 — 흑요석 띠에 빛줄기.
  for (const [radius, rot] of [[0.56, [1.25, 0.3, 0]], [0.64, [0.3, 1, 0]], [0.72, [-0.7, -0.5, 0.4]]]) {
    b.add("voidTrim", new THREE.TorusGeometry(radius, 0.026, 6, 48), [0, 0, 0], rot);
    b.add("voidGlow", new THREE.TorusGeometry(radius + 0.024, 0.008, 6, 48), [0, 0, 0], rot);
  }
  for (let i = 0; i < 8; i++) { // 도는 결정 조각
    const a = (i / 8) * Math.PI * 2;
    const r = 0.84 + (i % 3) * 0.05;
    b.add("voidGlow", new THREE.OctahedronGeometry(0.036).scale(0.7, 1.5, 0.7), [Math.cos(a) * r, Math.sin(a) * r * 0.32, Math.sin(a) * r * 0.95]);
  }
  return { muzzle: [0, 0, -0.5] };
}

// 픽셀 핸드건 — 슬라이드·몸통·탄창의 도트 그림을 한데 찍는다.
function buildPixelHandgun(b) {
  const p = 0.034;
  const place = (rects, shiftCol = 0, shiftRow = 0, width = 0.13) => {
    for (const [col, row, w, h, key] of rects) {
      b.add(PIXEL_MAT[key], new THREE.BoxGeometry(width, h * p, w * p), [
        0, 0.14 - (row + shiftRow + (h - 1) / 2) * p, 0.26 - (col + shiftCol + (w - 1) / 2) * p,
      ]);
    }
  };
  place(PIXEL_HANDGUN_BODY);
  place(PIXEL_HANDGUN_SLIDE, 0, 0, 0.145);
  place([[1, 19, 5, 3, "A"]]); // 손잡이 밑으로 나온 분홍 탄창
  return { muzzle: [0, 0.1, -0.72] };
}

// ── 스킨 다섯(사용자 요청) ─────────────────────────────────────────────────────────
// 크리스탈 스프링 — 결정 조각을 이은 나선, 새긴 육각 캡, 끝의 결정 꽃.
function buildCrystalSpring(b) {
  const turns = 4;
  for (let i = 0; i < turns * 8; i++) {
    const a0 = (i / 8) * Math.PI * 2;
    const a1 = ((i + 1) / 8) * Math.PI * 2;
    const point = (a, k, r) => [Math.cos(a) * r, 0.14 + Math.sin(a) * r, -0.16 - k * 0.72];
    b.curve(i % 5 === 4 ? "crystalViolet" : "crystal", [point(a0, i / (turns * 8), 0.13), point(a1, (i + 1) / (turns * 8), 0.13)], 0.034, 2, 6);
  }
  b.tube("crystalGlow", 0.012, 0.012, 0.72, [0, 0.14, -0.52], 6);
  b.tube("dark", 0.17, 0.17, 0.05, [0, 0.14, -0.13], 6);
  b.add("nickel", new THREE.TorusGeometry(0.17, 0.012, 5, 6), [0, 0.14, -0.1]);
  b.tube("dark", 0.09, 0.1, 0.26, [0, 0.14, 0.08], 6);
  b.tube("nickel", 0.08, 0.06, 0.05, [0, 0.14, -0.92], 6);
  shardZ(b, "crystal", 0.05, 0.16, [0, 0.14, -1.02]);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.3;
    shardZ(b, i % 2 ? "crystalViolet" : "crystal", 0.03, 0.1, [Math.cos(a) * 0.08, 0.14 + Math.sin(a) * 0.08, -1.0], [Math.sin(a) * 0.6, -Math.cos(a) * 0.6, 0]);
  }
  return { muzzle: [0, 0.14, -1.14] };
}

// 크리스탈 낫 — 새긴 강철 육각 자루, 결정 날과 등의 가시, 소켓의 보랏빛 결정.
// 크리스탈 낫 — 1인칭처럼 보석 세공품이다: 자루를 감아 오르는 금 덩굴 두 가닥, 띠마다 박힌 보석, 소켓 둘레의 금 궤도 고리와
// 결정 셋, 날 반대쪽으로 뻗은 꼬리 결정, 금 테가 문 날 등과 그 위로 금 받침에 앉은 결정 가시 넷.
function buildCrystalScythe(b) {
  b.tube("dark", 0.05, 0.042, 2.2, [0, 0, -0.45], 6);
  b.box("crystalGlow", [0.012, 0.012, 1.9], [0, 0.046, -0.5], undefined, 0.003);
  for (const turn of [1, -1]) {
    const pts = [];
    for (let i = 0; i <= 72; i++) {
      const t = i / 72;
      const a = turn * t * Math.PI * 12;
      const r = 0.05 - t * 0.006;
      pts.push([Math.cos(a) * r, Math.sin(a) * r, -1.46 + t * 1.5]);
    }
    b.curve("gold", pts, 0.0065, 216, 4);
  }
  for (const z of [-1.3, -0.95, -0.6]) {
    b.tube("nickel", 0.058, 0.058, 0.07, [0, 0, z], 6);
    for (const dz of [-0.04, 0.04]) b.add("gold", new THREE.TorusGeometry(0.058, 0.007, 4, 6), [0, 0, z + dz], [0, 0, Math.PI / 6]);
    for (const a of [Math.PI / 3, (Math.PI * 2) / 3]) b.add("crystalViolet", new THREE.OctahedronGeometry(0.02), [Math.cos(a) * 0.058, Math.sin(a) * 0.058, z]);
  }
  b.tube("nickel", 0.06, 0.06, 0.28, [0, 0, 0.3], 6);
  for (const z of [0.16, 0.44]) b.add("gold", new THREE.TorusGeometry(0.062, 0.008, 4, 6), [0, 0, z], [0, 0, Math.PI / 6]);
  shardZ(b, "crystalViolet", 0.045, 0.12, [0, 0, 0.5], [Math.PI, 0, 0]);
  b.tube("nickel", 0.08, 0.07, 0.2, [0, 0.03, -1.58], 6);
  b.add("gold", new THREE.TorusGeometry(0.082, 0.009, 4, 6), [0, 0.03, -1.58], [0, 0, Math.PI / 6]);
  shardZ(b, "crystalViolet", 0.04, 0.14, [0, 0.12, -1.58], [-Math.PI / 2, 0, 0]);
  // 금 궤도 고리와 그 위의 결정 셋(1인칭에서는 돈다).
  const orbitRot = new THREE.Euler(0.4, 0, 0);
  b.add("gold", new THREE.TorusGeometry(0.19, 0.006, 4, 40), [0, 0.03, -1.58], [0.4, 0, 0]);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.5;
    const at = new THREE.Vector3(Math.cos(a) * 0.19, Math.sin(a) * 0.19, 0).applyEuler(orbitRot);
    b.add(i ? "crystal" : "crystalViolet", new THREE.OctahedronGeometry(0.028).scale(1, 1.8, 1), [at.x, 0.03 + at.y, -1.58 + at.z], [0.4, 0, a - Math.PI / 2]);
  }
  // 꼬리 결정 — 소켓에서 날 반대쪽(왼쪽 조금 아래)으로. 방향 d로 눕히는 회전은 [π/2, atan2(−dx, dy), 0]이다(shardZ는 −Z를 향한다).
  const tailDir = new THREE.Vector3(-0.96, -0.28, 0).normalize();
  const tailRot = [Math.PI / 2, Math.atan2(-tailDir.x, tailDir.y), 0];
  const tailBase = new THREE.Vector3(-0.07, 0.01, -1.58);
  b.tube("gold", 0.038, 0.05, 0.035, tailBase.clone().addScaledVector(tailDir, 0.012).toArray(), 6, tailRot);
  shardZ(b, "crystalViolet", 0.034, 0.22, tailBase.clone().addScaledVector(tailDir, 0.12).toArray(), tailRot);
  scytheBlade(b, "crystal", "crystalGlow");
  // 날 등(안쪽 곡선) — scytheBlade와 같은 윤곽 · 자리. 끝에서 뿌리 쪽으로 따라가며 금 테를 두르고 가시를 세운다.
  const bladeAt = new THREE.Matrix4().compose(new THREE.Vector3(-0.12, 0.14, -1.58), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, -0.3)), new THREE.Vector3(1, 1, 1));
  const inner = new THREE.CurvePath();
  inner.add(new THREE.QuadraticBezierCurve(new THREE.Vector2(0.98, -1.2), new THREE.Vector2(0.6, -0.84), new THREE.Vector2(0.28, -0.4)));
  inner.add(new THREE.QuadraticBezierCurve(new THREE.Vector2(0.28, -0.4), new THREE.Vector2(0.12, -0.14), new THREE.Vector2(0, -0.08)));
  const onBlade = (t, z = 0) => {
    const p = inner.getPoint(t);
    return new THREE.Vector3(p.x, p.y, z).applyMatrix4(bladeAt);
  };
  for (const z of [-0.016, 0.016]) {
    b.curve("gold", Array.from({ length: 17 }, (_, i) => onBlade(0.06 + (i / 16) * 0.9, z).toArray()), 0.009, 48, 5);
  }
  [0.8, 0.64, 0.48, 0.32].forEach((t, i) => {
    const tan = inner.getTangent(t);
    const out = new THREE.Vector3(-tan.y, tan.x, 0).applyAxisAngle(new THREE.Vector3(0, 0, 1), -0.3); // 날 몸통의 반대쪽
    const rot = [Math.PI / 2, Math.atan2(-out.x, out.y), 0];
    const base = onBlade(t);
    const len = 0.2 - i * 0.03;
    const r = 0.03 - i * 0.004;
    b.tube("gold", r * 1.35, r * 1.2, 0.026, base.clone().addScaledVector(out, 0.008).toArray(), 6, rot);
    shardZ(b, i % 2 ? "crystalViolet" : "crystal", r, len, base.clone().addScaledVector(out, len / 2).toArray(), rot);
  });
  return { muzzle: [0.9, -0.5, -1.6] };
}

// 사이버 강력총 — 각진 탄소 총열과 네모난 총구, 육각 드럼의 빛나는 전지, 분홍 방열 틈.
function buildCyberStrongGun(b) {
  b.box("cyber", [0.15, 0.15, 0.78], [0, 0.08, -0.62], undefined, 0.012);
  b.box("cyberPlate", [0.12, 0.04, 0.72], [0, 0.17, -0.62], undefined, 0.006);
  for (let i = 0; i < 5; i++) b.box("cyberPink", [0.09, 0.012, 0.035], [0, 0.192, -0.86 + i * 0.1]);
  for (const s of [-1, 1]) b.box("cyberCyan", [0.004, 0.012, 0.74], [s * 0.077, 0.1, -0.62]);
  b.box("cyberPlate", [0.19, 0.19, 0.12], [0, 0.08, -1.06], undefined, 0.01);
  for (const s of [-1, 1]) {
    b.box("cyberCyan", [0.19, 0.012, 0.012], [0, 0.08 + s * 0.09, -1.125]);
    b.box("cyberCyan", [0.012, 0.19, 0.012], [s * 0.09, 0.08, -1.125]);
  }
  b.tube("cyberCyan", 0.018, 0.018, 0.5, [0, -0.02, -0.6], 8);
  b.tube("cyber", 0.15, 0.15, 0.22, [0, 0.04, -0.12], 6);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    b.tube("cyberCyan", 0.028, 0.028, 0.226, [Math.cos(a) * 0.09, 0.04 + Math.sin(a) * 0.09, -0.12], 6);
  }
  b.box("cyber", [0.14, 0.36, 0.2], [0, 0.06, 0.12], undefined, 0.02);
  b.box("cyberPink", [0.05, 0.03, 0.04], [0, 0.25, 0.22], [0.6, 0, 0], 0.006);
  b.box("cyberPlate", [0.03, 0.025, 0.24], [0, -0.17, -0.03]);
  b.box("cyber", [0.13, 0.38, 0.18], [0, -0.28, 0.14], [-0.28, 0, 0], 0.04);
  for (const x of [-1, 1]) b.box("cyberCyan", [0.008, 0.22, 0.012], [x * 0.067, -0.28, 0.14], [-0.28, 0, 0], 0.002);
  b.add("cyberBlade", new THREE.PlaneGeometry(0.2, 0.1), [0.12, 0.3, -0.1], [0, -0.5, 0]); // 홀로그램 조준판
  return { muzzle: [0, 0.08, -1.14] };
}

// 레트로 미니건 — 쇠 총열 여섯을 묶은 놋쇠 판, 놋쇠 약실통, 나무 몸통과 세로 탄창, 오른쪽 크랭크, 나무 탄약 상자.
function buildRetroMinigun(b) {
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    b.tube("metal", 0.036, 0.036, 1.5, [Math.cos(a) * 0.12, Math.sin(a) * 0.12, -1.05], 10);
    b.tube("gold", 0.042, 0.042, 0.06, [Math.cos(a) * 0.12, Math.sin(a) * 0.12, -1.8], 10);
  }
  for (const z of [-1.62, -1.0]) b.tube("gold", 0.19, 0.19, 0.05, [0, 0, z], 20);
  b.tube("gold", 0.2, 0.2, 0.36, [0, 0, -0.5], 20); // 약실통
  b.tube("metal", 0.05, 0.05, 1.5, [0, 0, -1.05], 10);
  b.box("wood", [0.36, 0.36, 0.56], [0, -0.03, 0.02], undefined, 0.04); // 나무 몸통
  for (const z of [-0.2, 0.24]) b.box("gold", [0.37, 0.37, 0.04], [0, -0.03, z]);
  b.box("gold", [0.12, 0.42, 0.18], [0, 0.34, -0.1], undefined, 0.02); // 세로 탄창
  b.tube("gold", 0.045, 0.045, 0.08, [0.22, -0.03, 0.02], 10, [0, Math.PI / 2, 0]); // 크랭크 축
  b.box("metal", [0.03, 0.26, 0.04], [0.26, -0.15, 0.02]);
  b.tube("wood", 0.035, 0.035, 0.14, [0.31, -0.27, 0.02], 8, [0, Math.PI / 2, 0]);
  b.box("wood", [0.34, 0.42, 0.5], [-0.32, -0.2, 0.16], undefined, 0.03); // 탄약 상자
  for (const y of [-0.4, 0.0]) b.box("tan", [0.35, 0.04, 0.51], [-0.32, y, 0.16]);
  b.box("gold", [0.1, 0.06, 0.4], [-0.16, -0.05, 0.0], undefined, 0.02); // 탄띠
  b.box("wood", [0.13, 0.4, 0.17], [0, -0.32, 0.6], [-0.2, 0, 0], 0.04);
  return { muzzle: [0, 0, -1.86] };
}

// 픽셀 더블 핸드건 — 두 손이 같은 모양을 든다(DUAL_HOLD) — 2P 파랑 슬라이드에 1P 빨강 몸통을 섞어 둘 다 읽히게 했다.
function buildPixelDoubleHandgun(b) {
  const p = 0.034;
  const place = (rects, width = 0.13) => {
    for (const [col, row, w, h, key] of rects) {
      b.add(PIXEL_MAT[key], new THREE.BoxGeometry(width, h * p, w * p), [
        0, 0.14 - (row + (h - 1) / 2) * p, 0.26 - (col + (w - 1) / 2) * p,
      ]);
    }
  };
  place(pixelDualArt("red").body);
  place(pixelDualArt("blue").slide, 0.145);
  place([[1, 19, 5, 3, "M"]]);
  return { muzzle: [0, 0.1, -0.72] };
}

// 픽셀 C4 — 두 손으로 든 도트 폭약 다발.
function buildPixelBomb(b) {
  const p = 0.062;
  for (const [art, depth] of [[PIXEL_C4_ART, 0.5], [PIXEL_C4_TOP, 0.2]]) {
    for (const [col, row, w, h, key] of art) {
      b.add(PIXEL_MAT[key], new THREE.BoxGeometry(w * p, h * p, depth), [
        ((col + (w - 1) / 2) - 7) * p, 0.3 - (row + (h - 1) / 2) * p, 0,
      ]);
    }
  }
  b.add("yellow", new THREE.BoxGeometry(0.09, 0.09, 0.09), [-0.19, 0.17, 0]); // 경고등
  return { muzzle: [0, 0, -0.3] };
}

function buildPistol(b) {
  b.box("metal", [0.13, 0.15, 0.7], [0, 0.08, -0.16], undefined, 0.025); // 슬라이드
  for (let z = 0.05; z < 0.17; z += 0.035) b.box("metal", [0.135, 0.1, 0.015], [0, 0.08, z], undefined, 0.004); // 톱니
  b.box("poly", [0.12, 0.1, 0.58], [0, -0.03, -0.18], undefined, 0.02); // 프레임
  b.box("poly", [0.12, 0.38, 0.17], [0, -0.22, 0.06], [-0.3, 0, 0], 0.035); // 손잡이
  b.box("poly", [0.035, 0.03, 0.2], [0, -0.1, -0.06]); // 방아쇠울
  b.box("metal", [0.03, 0.04, 0.04], [0, 0.17, -0.48]); // 가늠쇠
  b.box("metal", [0.09, 0.04, 0.04], [0, 0.17, 0.12]); // 가늠자
  b.tube("metal", 0.03, 0.03, 0.04, [0, 0.07, -0.52], 10);
  return { muzzle: [0, 0.07, -0.54] };
}

// 손잡이 좌표틀 도우미. order 'ZYX' = 먼저 X축, 다음 Z축으로 돌린다.
const grip = (pos, rot, order = "XYZ") => ({ pos, rot, order });
const LEFT_HANDGUARD = (z, y = 0.04, roll = 0.0) => grip([0, y, z], [-Math.PI / 2, roll, Math.PI / 2 + 0.25], "ZYX");

// 소총류 자세 — 개머리판을 오른 어깨 앞(리그 x 0.45, y 5.12, z −0.04)에 대고 총구를 정면으로.
function shouldered(buttZ, extra = {}) {
  return { pos: [0.45, 5.12, -0.04 - buttZ], rot: [0, 0, 0], blade: -0.5, head: [0.03, 0.06], ...extra };
}

// 쌍권총 자세 — 왼손은 같은 총을 하나 더 든다. 자리는 좌우 대칭.
const DUAL_HOLD = {
  pos: [0.38, 5.05, -1.7], rot: [0, -0.06, 0], blade: 0, head: [0.05, 0.0],
  right: grip([0, -0.22, 0.06], [-0.3, 0, 0]),
  dual: { pos: [-0.3, 5.05, -1.72], rot: [0, 0.06, 0] },
  left: grip([0, -0.22, 0.06], [-0.3, 0, 0]),
};

// 한 손으로 드는 근접 자세 — 날을 앞위로 세워 쥔다(권총 손잡이처럼 손이 자루를 감는다. 날을 정면으로 눕히면 주먹이
// 자루 위로 솟아 어색했다). 왼손은 가슴 앞에서 막는다. y·z는 모형에서 자루를 쥐는 자리다.
const bladeHold = (y, z) => ({
  pos: [0.5, 4.72, -1.2], rot: [1.0, 0, 0], blade: -0.25, head: [0.05, 0.0],
  right: grip([0, y, z], [-1.2, 0, 0]),
  left: grip([-0.86, -0.4, 0.6], [-1.2, 0.35, 0]),
});

const DEMON_SPRAY_HOLD = {
  pos: [0.12, 5.2, -1.72], rot: [0, 0, 0], blade: -0.05, head: [0.05, 0.0],
  right: grip([0, -0.22, 0.06], [-0.3, 0, 0]),
  left: grip([0, -0.08, -0.5], [0.1, 0, 0]),
};

const BOMB_LAUNCHER_HOLD = { ...shouldered(1.1), right: grip([0, -0.3, 0.38], [-0.36, 0, 0]), left: grip([0, -0.2, -0.98], [-0.12, 0, 0]) };
const MODELS = {
  rifle: {
    build: buildRifle,
    hold: { ...shouldered(1.28), right: grip([0, -0.31, 0.2], [-0.36, 0, 0]), left: LEFT_HANDGUARD(-0.74) },
  },
  sniper: {
    build: buildSniper,
    hold: { ...shouldered(1.23), right: grip([0, -0.32, 0.32], [-0.36, 0, 0]), left: LEFT_HANDGUARD(-0.66, -0.03), head: [0.1, 0.1] },
  },
  shotgun: {
    build: buildShotgun,
    hold: { ...shouldered(1.36), right: grip([0, -0.3, 0.45], [-0.36, 0, 0]), left: LEFT_HANDGUARD(-0.62, -0.06) },
  },
  minigun: {
    build: buildMinigun,
    hold: {
      pos: [0.36, 4.22, -1.05], rot: [0, 0, 0], blade: -0.3, head: [0.05, 0.03],
      right: grip([0, -0.32, 0.6], [-0.2, 0, 0]),
      left: grip([0, 0.33, -0.18], [0, 0, -Math.PI / 2]),
    },
  },
  flamethrower: {
    build: buildFlamethrower,
    hold: {
      pos: [0.34, 4.3, -1.0], rot: [0, 0, 0], blade: -0.3, head: [0.06, 0.03],
      right: grip([0, -0.25, 0.32], [-0.3, 0, 0]),
      left: grip([0, -0.25, -0.78], [-0.15, 0, 0]),
    },
  },
  rpg: {
    build: buildRpg,
    hold: {
      pos: [0.42, 5.56, -0.5], rot: [0, 0, 0], blade: -0.3, head: [0.05, 0.2],
      right: grip([0, -0.3, 0.05], [-0.25, 0, 0]),
      left: grip([0, -0.28, -0.55], [-0.12, 0, 0]),
    },
  },
  voidShotgun: {
    build: buildVoidShotgun,
    hold: { ...shouldered(1.36), right: grip([0, -0.3, 0.45], [-0.36, 0, 0]), left: LEFT_HANDGUARD(-0.62, -0.06) },
  },
  voidRifle: {
    build: buildVoidRifle,
    hold: { ...shouldered(1.28), right: grip([0, -0.31, 0.2], [-0.36, 0, 0]), left: LEFT_HANDGUARD(-0.74) },
  },
  akat: {
    build: buildAkatRifle,
    hold: { ...shouldered(1.28), right: grip([0, -0.31, 0.2], [-0.36, 0, 0]), left: LEFT_HANDGUARD(-0.74) },
  },
  ak47: {
    build: buildAk47,
    hold: { ...shouldered(1.28), right: grip([0, -0.31, 0.2], [-0.36, 0, 0]), left: LEFT_HANDGUARD(-0.74) },
  },
  karambit: { build: buildKarambit, hold: bladeHold(0.03, 0.2) },
  dualWaterGun: { build: buildWaterPistol, hold: DUAL_HOLD },
  dualEnergyPistol: { build: buildEnergyPistol, hold: DUAL_HOLD },
  smokeLauncher: {
    build: buildSmokeLauncher,
    hold: {
      pos: [0.34, 4.3, -1.0], rot: [0, 0, 0], blade: -0.3, head: [0.06, 0.03],
      right: grip([0, -0.25, 0.32], [-0.3, 0, 0]),
      left: grip([0, -0.25, -0.78], [-0.15, 0, 0]),
    },
  },
  voidGrenade: {
    build: buildVoidGrenade,
    hold: {
      pos: [0.02, 4.72, -1.5], rot: [0, 0, 0], blade: 0, head: [0.1, 0.0],
      right: grip([0.52, -0.08, 0.02], [0, 0, 0.5]),
      left: grip([-0.52, -0.08, 0.02], [0, 0, -0.5]),
    },
  },
  waterBalloon: {
    build: buildWaterBalloon,
    hold: {
      pos: [0.02, 4.72, -1.42], rot: [0, 0, 0], blade: 0, head: [0.1, 0.0],
      right: grip([0.4, -0.08, 0.02], [0, 0, 0.5]),
      left: grip([-0.4, -0.08, 0.02], [0, 0, -0.5]),
    },
  },
  pixelRpg: {
    build: buildPixelRpg,
    hold: {
      pos: [0.42, 5.56, -0.5], rot: [0, 0, 0], blade: -0.3, head: [0.05, 0.2],
      right: grip([0, -0.3, 0.05], [-0.25, 0, 0]),
      left: grip([0, -0.28, -0.55], [-0.12, 0, 0]),
    },
  },
  voidMedkit: {
    build: buildVoidMedkit,
    hold: {
      pos: [0.02, 4.86, -1.5], rot: [-0.1, 0, 0], blade: 0, head: [0.1, 0.0],
      right: grip([0.47, -0.3, 0.02], [0, 0, 0.12]),
      left: grip([-0.47, -0.3, 0.02], [0, 0, -0.12]),
    },
  },
  moonbeamMedkit: {
    build: buildMoonbeamMedkit,
    ownLook: true,
    hold: {
      pos: [0.02, 4.86, -1.5], rot: [-0.1, 0, 0], blade: 0, head: [0.1, 0.0],
      right: grip([0.44, -0.12, 0.02], [0, 0, 0.12]),
      left: grip([-0.44, -0.12, 0.02], [0, 0, -0.12]),
    },
  },
  computerMedkit: {
    build: buildComputerMedkit,
    hold: {
      pos: [0.02, 4.72, -1.46], rot: [0, 0, 0], blade: 0, head: [0.1, 0.0],
      right: grip([0.34, -0.1, 0.36], [0, 0, 0.12]),
      left: grip([-0.34, -0.1, 0.36], [0, 0, -0.12]),
    },
  },
  meowMedkit: {
    build: buildMeowMedkit,
    hold: {
      pos: [0.02, 4.86, -1.34], rot: [0, 0, 0], blade: 0, head: [0.1, 0.0],
      right: grip([0.34, -0.42, 0.26], [0, 0, 0.12]),
      left: grip([-0.34, -0.42, 0.26], [0, 0, -0.12]),
    },
  },
  calculator: {
    build: buildCalculator,
    hold: {
      pos: [0.02, 4.86, -1.5], rot: [-0.1, 0, 0], blade: 0, head: [0.1, 0.0],
      right: grip([0.47, -0.3, 0.02], [0, 0, 0.12]),
      left: grip([-0.47, -0.3, 0.02], [0, 0, -0.12]),
    },
  },
  pixelBow: {
    build: buildPixelBow,
    hold: {
      pos: [-0.42, 5.42, -2.1], rot: [0, 0, 0], blade: -0.55, head: [0.02, 0.0],
      right: grip([0.1, 0, 1.5], [0.3, 0, Math.PI / 2]),
      left: grip([0, -0.02, 0], [0, 0, 0]),
    },
  },
  cyberHandgun: {
    build: buildCyberHandgun,
    hold: {
      pos: [0.12, 5.2, -1.86], rot: [0, 0, 0], blade: -0.05, head: [0.05, 0.0],
      right: grip([0, -0.22, 0.09], [-0.3, 0, 0]),
      left: grip([-0.05, -0.27, 0.03], [-0.3, 0.35, 0]),
    },
  },
  angelBow: {
    build: buildAngelBow,
    hold: {
      pos: [-0.42, 5.42, -2.1], rot: [0, 0, 0], blade: -0.55, head: [0.02, 0.0],
      right: grip([0.1, 0, 1.5], [0.3, 0, Math.PI / 2]), // 시위를 턱까지 당긴 손
      left: grip([0, -0.02, 0], [0, 0, 0]),
    },
  },
  energyDrink: {
    build: buildEnergyDrink,
    hold: {
      pos: [0.32, 4.96, -1.3], rot: [0.1, 0, 0], blade: 0, head: [0.05, 0.0],
      right: grip([0.17, -0.02, 0.04], [0, 0, 0.1]),
      left: grip([-0.17, -0.18, 0.02], [0, 0, -0.1]),
    },
  },
  speakerphone: {
    build: buildSpeakerphone,
    hold: {
      pos: [0.1, 5.72, -0.72], rot: [0, 0, 0], blade: -0.1, head: [0.0, 0.0],
      right: grip([0, -0.35, 0.16], [-0.25, 0, 0]),
      left: grip([-0.05, -0.2, -0.5], [-0.2, 0.3, 0]),
    },
  },
  beastHorn: {
    build: buildBeastHorn,
    hold: {
      pos: [0.06, 5.52, -0.72], rot: [0, 0, 0], blade: -0.1, head: [0.0, 0.0],
      right: grip([0.02, -0.16, 0.16], [-0.3, 0, 0]),
      left: grip([0.04, -0.1, -0.42], [-0.3, 0.3, 0]),
    },
  },
  pixelSniper: {
    build: buildPixelSniper,
    hold: { ...shouldered(1.23), right: grip([0, -0.32, 0.32], [-0.36, 0, 0]), left: LEFT_HANDGUARD(-0.66, -0.12), head: [0.1, 0.1] },
  },
  pixelPaintball: {
    build: buildPixelPaintball,
    hold: { ...shouldered(1.0), right: grip([0, -0.31, 0.2], [-0.36, 0, 0]), left: LEFT_HANDGUARD(-1.0, -0.12) },
  },
  candyLauncher: {
    build: buildCandyLauncher,
    hold: { ...shouldered(1.0), right: grip([0, -0.31, 0.2], [-0.36, 0, 0]), left: LEFT_HANDGUARD(-1.0, -0.12) },
  },
  neonKnife: { build: buildNeonKnife, hold: bladeHold(0.14, 0.22) },
  slimeMachine: {
    build: buildSlimeMachine,
    hold: {
      pos: [0.36, 4.22, -1.05], rot: [0, 0, 0], blade: -0.3, head: [0.05, 0.03],
      right: grip([0, -0.32, 0.6], [-0.2, 0, 0]),
      left: grip([0, 0.33, -0.18], [0, 0, -Math.PI / 2]),
    },
  },
  bubbleCannon: {
    build: buildBubbleCannon,
    hold: { ...shouldered(1.36), right: grip([0, -0.3, 0.45], [-0.36, 0, 0]), left: LEFT_HANDGUARD(-0.8, -0.1) },
  },
  pistol: {
    build: buildPistol,
    hold: {
      // 두 손 이등변 자세 — 두 팔을 앞으로 뻗어 눈높이 조금 아래에서 겨눈다.
      pos: [0.12, 5.2, -1.86], rot: [0, 0, 0], blade: -0.05, head: [0.05, 0.0],
      right: grip([0, -0.22, 0.06], [-0.3, 0, 0]),
      left: grip([-0.05, -0.27, 0.0], [-0.3, 0.35, 0]),
    },
  },
  dualPistol: { build: buildPistol, hold: DUAL_HOLD },
  voidHandgun: { build: buildVoidPistol, hold: DUAL_HOLD },
  angelPistol: { build: buildAngelPistol, hold: DUAL_HOLD },
  pixelHandgun: {
    build: buildPixelHandgun,
    hold: {
      pos: [0.12, 5.2, -1.86], rot: [0, 0, 0], blade: -0.05, head: [0.05, 0.0],
      right: grip([0, -0.22, 0.09], [-0.3, 0, 0]),
      left: grip([-0.05, -0.27, 0.03], [-0.3, 0.35, 0]),
    },
  },
  cyberBomb: {
    build: buildCyberBomb,
    hold: {
      pos: [0.02, 4.86, -1.5], rot: [-0.1, 0, 0], blade: 0, head: [0.1, 0.0],
      right: grip([0.47, -0.2, 0.02], [0, 0, 0.12]),
      left: grip([-0.47, -0.2, 0.02], [0, 0, -0.12]),
    },
  },
  pixelBomb: {
    build: buildPixelBomb,
    hold: {
      pos: [0.02, 4.86, -1.5], rot: [-0.1, 0, 0], blade: 0, head: [0.1, 0.0],
      right: grip([0.47, -0.2, 0.02], [0, 0, 0.12]),
      left: grip([-0.47, -0.2, 0.02], [0, 0, -0.12]),
    },
  },
  voidBomb: {
    build: buildVoidBomb,
    hold: {
      pos: [0.02, 4.86, -1.5], rot: [-0.1, 0, 0], blade: 0, head: [0.1, 0.0],
      right: grip([0.47, -0.2, 0.02], [0, 0, 0.12]),
      left: grip([-0.47, -0.2, 0.02], [0, 0, -0.12]),
    },
  },
  voidKnife: { build: buildVoidKnife, hold: bladeHold(0.14, 0.22) },
  balisong: { build: buildBalisong, hold: bladeHold(0.14, 0.25) },
  crystalKnife: { build: buildCrystalKnife, hold: bladeHold(0.14, 0.22) },
  ultimateKnife: { build: buildUltimateKnife, hold: bladeHold(0.14, 0.22) },
  candySpring: { build: buildCandySpring, hold: bladeHold(0.14, 0.08) },
  pixelSpring: { build: buildPixelSpring, hold: bladeHold(0.14, 0.08) },
  jumpBooster: { build: buildJumpBooster, hold: bladeHold(0.14, 0.02) },
  cyberScythe: {
    build: buildCyberScythe,
    hold: {
      pos: [0.4, 5.0, -1.0], rot: [0.8, 0, 0], blade: -0.3, head: [0.05, 0.0],
      right: grip([0, 0, 0.3], [-1.0, 0, 0]),
      left: grip([0, 0, -0.5], [-1.0, 0, 0]),
    },
  },
  pixelScythe: {
    build: buildPixelScythe,
    hold: {
      pos: [0.4, 5.0, -1.0], rot: [0.8, 0, 0], blade: -0.3, head: [0.05, 0.0],
      right: grip([0, 0, 0.3], [-1.0, 0, 0]),
      left: grip([0, 0, -0.5], [-1.0, 0, 0]),
    },
  },
  reaperScythe: {
    build: buildReaperScythe,
    hold: {
      pos: [0.4, 5.0, -1.0], rot: [0.8, 0, 0], blade: -0.3, head: [0.05, 0.0],
      right: grip([0, 0, 0.3], [-1.0, 0, 0]),
      left: grip([0, 0, -0.5], [-1.0, 0, 0]),
    },
  },
  voidScythe: {
    build: buildVoidScythe,
    hold: {
      pos: [0.4, 5.0, -1.0], rot: [0.8, 0, 0], blade: -0.3, head: [0.05, 0.0],
      right: grip([0, 0, 0.3], [-1.0, 0, 0]),
      left: grip([0, 0, -0.5], [-1.0, 0, 0]),
    },
  },
  auroraBurstRifle: {
    build: buildAuroraBurstRifle,
    hold: { ...shouldered(1.05), right: grip([0, -0.3, 0.46], [-0.36, 0, 0]), left: grip([0, -0.24, -0.88], [0.1, 0, 0]) },
  },
  retroBurstRifle: {
    build: buildRetroBurstRifle,
    hold: { ...shouldered(1.27), right: grip([0, -0.3, 0.42], [-0.36, 0, 0]), left: grip([0, -0.22, -0.74], [0.1, 0, 0]) },
  },
  retroSniper: {
    build: buildRetroSniper,
    hold: { ...shouldered(1.23), right: grip([0, -0.32, 0.32], [-0.36, 0, 0]), left: LEFT_HANDGUARD(-0.8, -0.1), head: [0.1, 0.1] },
  },
  energySniper: {
    build: buildEnergySniper,
    hold: { ...shouldered(1.23), right: grip([0, -0.32, 0.32], [-0.36, 0, 0]), left: LEFT_HANDGUARD(-0.66, -0.03), head: [0.1, 0.1] },
  },
  cyberMinigun: {
    build: buildCyberMinigun,
    hold: {
      pos: [0.36, 4.22, -1.05], rot: [0, 0, 0], blade: -0.3, head: [0.05, 0.03],
      right: grip([0, -0.32, 0.6], [-0.2, 0, 0]),
      left: grip([0, 0.33, -0.18], [0, 0, -Math.PI / 2]),
    },
  },
  voidSpray: { build: buildVoidSpray, hold: DEMON_SPRAY_HOLD },
  cyberSpray: { build: buildCyberSpray, hold: DEMON_SPRAY_HOLD },
  crystalMinigun: {
    build: buildCrystalMinigun,
    hold: {
      pos: [0.36, 4.22, -1.05], rot: [0, 0, 0], blade: -0.3, head: [0.05, 0.03],
      right: grip([0, -0.32, 0.6], [-0.2, 0, 0]),
      left: grip([0, 0.33, -0.18], [0, 0, -Math.PI / 2]),
    },
  },
  crystalBombLauncher: { build: buildCrystalBombLauncher, hold: BOMB_LAUNCHER_HOLD },
  crystalBow: {
    build: buildCrystalBow,
    hold: {
      pos: [-0.42, 5.42, -2.1], rot: [0, 0, 0], blade: -0.55, head: [0.02, 0.0],
      right: grip([0.1, 0, 1.5], [0.3, 0, Math.PI / 2]),
      left: grip([0, -0.02, 0], [0, 0, 0]),
    },
  },
  crystalBurstRifle: {
    build: buildCrystalBurstRifle,
    hold: { ...shouldered(1.05), right: grip([0, -0.3, 0.46], [-0.36, 0, 0]), left: grip([0, -0.24, -0.88], [0.1, 0, 0]) },
  },
  energyGrenade: {
    build: buildEnergyGrenade,
    hold: {
      pos: [0.02, 4.72, -1.42], rot: [0, 0, 0], blade: 0, head: [0.1, 0.0],
      right: grip([0.4, -0.08, 0.02], [0, 0, 0.5]),
      left: grip([-0.4, -0.08, 0.02], [0, 0, -0.5]),
    },
  },
  retroHandgun: {
    build: buildRetroHandgun,
    hold: {
      pos: [0.12, 5.2, -1.86], rot: [0, 0, 0], blade: -0.05, head: [0.05, 0.0],
      right: grip([0, -0.22, 0.09], [-0.3, 0, 0]),
      left: grip([-0.05, -0.27, 0.03], [-0.3, 0.35, 0]),
    },
  },
  voidFlamethrower: {
    build: buildVoidFlamethrower,
    hold: {
      pos: [0.34, 4.3, -1.0], rot: [0, 0, 0], blade: -0.3, head: [0.06, 0.03],
      right: grip([0, -0.25, 0.32], [-0.3, 0, 0]),
      left: grip([0, -0.25, -0.46], [-0.1, 0, 0]),
    },
  },
  demonPaintball: {
    build: buildDemonPaintball,
    hold: { ...shouldered(1.0), right: grip([0, -0.31, 0.2], [-0.36, 0, 0]), left: LEFT_HANDGUARD(-1.0, -0.12) },
  },
  voidBurstRifle: {
    build: buildVoidBurstRifle,
    hold: { ...shouldered(1.05), right: grip([0, -0.3, 0.46], [-0.36, 0, 0]), left: grip([0, -0.24, -0.88], [0.1, 0, 0]) },
  },
  cyberShotgun: {
    build: buildCyberShotgun,
    hold: { ...shouldered(1.36), right: grip([0, -0.3, 0.45], [-0.36, 0, 0]), left: LEFT_HANDGUARD(-0.62, -0.06) },
  },
  auroraBow: {
    build: buildAuroraBow,
    hold: {
      pos: [-0.42, 5.42, -2.1], rot: [0, 0, 0], blade: -0.55, head: [0.02, 0.0],
      right: grip([0.1, 0, 1.5], [0.3, 0, Math.PI / 2]),
      left: grip([0, -0.02, 0], [0, 0, 0]),
    },
  },
  voidSpring: { build: buildVoidSpring, hold: bladeHold(0.14, 0.08) },
  retroBomb: {
    build: buildRetroBomb,
    hold: {
      pos: [0.02, 4.86, -1.5], rot: [-0.1, 0, 0], blade: 0, head: [0.1, 0.0],
      right: grip([0.47, -0.2, 0.02], [0, 0, 0.12]),
      left: grip([-0.47, -0.2, 0.02], [0, 0, -0.12]),
    },
  },
  angelRpg: {
    build: buildAngelRpg,
    hold: {
      pos: [0.42, 5.56, -0.5], rot: [0, 0, 0], blade: -0.3, head: [0.05, 0.2],
      right: grip([0, -0.3, 0.05], [-0.25, 0, 0]),
      left: grip([0, -0.28, -0.55], [-0.12, 0, 0]),
    },
  },
  bombLauncher: { build: buildBombLauncher, hold: BOMB_LAUNCHER_HOLD },
  voidBombLauncher: { build: buildVoidBombLauncher, hold: BOMB_LAUNCHER_HOLD },
  energyLauncher: { build: buildEnergyLauncher, hold: BOMB_LAUNCHER_HOLD },
  crystalGrenade: {
    build: buildCrystalGrenade,
    hold: {
      pos: [0.02, 4.72, -1.42], rot: [0, 0, 0], blade: 0, head: [0.1, 0.0],
      right: grip([0.4, -0.08, 0.02], [0, 0, 0.5]),
      left: grip([-0.4, -0.08, 0.02], [0, 0, -0.5]),
    },
  },
  retroBombLauncher: { build: buildRetroBombLauncher, hold: BOMB_LAUNCHER_HOLD },
  pixelLauncher: { build: buildPixelLauncher, hold: BOMB_LAUNCHER_HOLD },
  pixelBombLauncher: { build: buildPixelBombLauncher, hold: BOMB_LAUNCHER_HOLD },
  ultimateSniper: {
    build: buildUltimateSniper,
    hold: { ...shouldered(1.23), right: grip([0, -0.32, 0.32], [-0.36, 0, 0]), left: LEFT_HANDGUARD(-0.8, -0.1), head: [0.1, 0.1] },
  },
  dragonSniper: {
    build: buildDragonSniper,
    hold: { ...shouldered(1.23), right: grip([0, -0.32, 0.32], [-0.36, 0, 0]), left: LEFT_HANDGUARD(-0.8, -0.1), head: [0.1, 0.1] },
  },
  voidSniper: {
    build: buildVoidSniper,
    hold: { ...shouldered(1.23), right: grip([0, -0.32, 0.32], [-0.36, 0, 0]), left: LEFT_HANDGUARD(-0.8, -0.1), head: [0.1, 0.1] },
  },
  demonBow: {
    build: buildDemonBow,
    hold: {
      pos: [-0.42, 5.42, -2.1], rot: [0, 0, 0], blade: -0.55, head: [0.02, 0.0],
      right: grip([0.1, 0, 1.5], [0.3, 0, Math.PI / 2]),
      left: grip([0, -0.02, 0], [0, 0, 0]),
    },
  },
  pixelFlamethrower: {
    build: buildPixelFlamethrower,
    hold: {
      pos: [0.34, 4.3, -1.0], rot: [0, 0, 0], blade: -0.3, head: [0.06, 0.03],
      right: grip([0, -0.25, 0.32], [-0.3, 0, 0]),
      left: grip([0, -0.25, -0.46], [-0.1, 0, 0]),
    },
  },
  demonSpray: { build: buildDemonSpray, hold: DEMON_SPRAY_HOLD },
  retroStrongGun: {
    build: buildRetroStrongGun,
    hold: {
      pos: [0.12, 5.2, -1.86], rot: [0, 0, 0], blade: -0.05, head: [0.05, 0.0],
      right: grip([0, -0.22, 0.08], [-0.3, 0, 0]),
      left: grip([-0.05, -0.28, 0.02], [-0.3, 0.35, 0]),
    },
  },
  voidPistol: {
    build: buildVoidSlitHandgun,
    hold: {
      pos: [0.12, 5.2, -1.86], rot: [0, 0, 0], blade: -0.05, head: [0.05, 0.0],
      right: grip([0, -0.22, 0.09], [-0.3, 0, 0]),
      left: grip([-0.05, -0.27, 0.03], [-0.3, 0.35, 0]),
    },
  },
  pixelGrenade: {
    build: buildPixelGrenade,
    hold: {
      pos: [0.02, 4.72, -1.42], rot: [0, 0, 0], blade: 0, head: [0.1, 0.0],
      right: grip([0.4, -0.08, 0.02], [0, 0, 0.5]),
      left: grip([-0.4, -0.08, 0.02], [0, 0, -0.5]),
    },
  },
  retroRpg: {
    build: buildRetroRpg,
    hold: {
      pos: [0.42, 5.56, -0.5], rot: [0, 0, 0], blade: -0.3, head: [0.05, 0.2],
      right: grip([0, -0.3, 0.05], [-0.25, 0, 0]),
      left: grip([0, -0.28, -0.55], [-0.12, 0, 0]),
    },
  },
  pixelSpray: { build: buildPixelSpray, hold: DEMON_SPRAY_HOLD },
  crystalSpring: { build: buildCrystalSpring, hold: bladeHold(0.14, 0.08) },
  crystalScythe: {
    build: buildCrystalScythe,
    hold: {
      pos: [0.4, 5.0, -1.0], rot: [0.8, 0, 0], blade: -0.3, head: [0.05, 0.0],
      right: grip([0, 0, 0.3], [-1.0, 0, 0]),
      left: grip([0, 0, -0.5], [-1.0, 0, 0]),
    },
  },
  cyberStrongGun: {
    build: buildCyberStrongGun,
    hold: {
      pos: [0.12, 5.2, -1.86], rot: [0, 0, 0], blade: -0.05, head: [0.05, 0.0],
      right: grip([0, -0.22, 0.08], [-0.3, 0, 0]),
      left: grip([-0.05, -0.28, 0.02], [-0.3, 0.35, 0]),
    },
  },
  retroMinigun: {
    build: buildRetroMinigun,
    hold: {
      pos: [0.36, 4.22, -1.05], rot: [0, 0, 0], blade: -0.3, head: [0.05, 0.03],
      right: grip([0, -0.32, 0.6], [-0.2, 0, 0]),
      left: grip([0, 0.33, -0.18], [0, 0, -Math.PI / 2]),
    },
  },
  pixelDoubleHandgun: { build: buildPixelDoubleHandgun, hold: DUAL_HOLD },
  crystalStrongGun: {
    build: buildCrystalStrongGun,
    hold: {
      pos: [0.12, 5.2, -1.86], rot: [0, 0, 0], blade: -0.05, head: [0.05, 0.0],
      right: grip([0, -0.22, 0.08], [-0.3, 0, 0]),
      left: grip([-0.05, -0.28, 0.02], [-0.3, 0.35, 0]),
    },
  },
  cannonLauncher: {
    build: buildCannonLauncher,
    hold: {
      pos: [0.34, 4.58, -1.0], rot: [0, 0, 0], blade: -0.3, head: [0.06, 0.03],
      right: grip([0, -0.52, 0.12], [-0.3, 0, 0]),
      left: grip([0, -0.48, -0.56], [-0.1, 0, 0]),
    },
  },
  voidLauncher: {
    build: buildVoidLauncher,
    hold: {
      pos: [0.42, 5.56, -0.5], rot: [0, 0, 0], blade: -0.3, head: [0.05, 0.2],
      right: grip([0, -0.3, 0.05], [-0.25, 0, 0]),
      left: grip([0, -0.28, -0.55], [-0.12, 0, 0]),
    },
  },
};

// 무기 id → 모델. **config.js의 실제 id와 같아야 한다**(예전에 없는 이름을 적었다가 소총 모습으로
// 떨어진 적이 있다). 여기 없는 id는 소총 모습이다.
const SKIN_MODEL = new Set([
  "ak47", "karambit", "dualWaterGun", "dualEnergyPistol", "smokeLauncher", "waterBalloon", "calculator", "angelBow",
  "speakerphone", "beastHorn", "pixelSniper", "candyLauncher", "neonKnife", "slimeMachine", "bubbleCannon",
  "retroStrongGun", "cannonLauncher", "voidLauncher", "voidKnife", "balisong", "voidScythe", "retroBurstRifle", "voidSniper",
  "demonBow", "pixelFlamethrower", "demonSpray", "candySpring", "jumpBooster", "voidHandgun", "voidBomb", "pixelBomb", "pixelHandgun", "voidGrenade",
  "pixelRpg", "voidMedkit", "voidRifle", "akat", "voidShotgun", "reaperScythe", "pixelSpring",
  "retroSniper", "energySniper", "pixelScythe", "cyberMinigun", "cyberScythe", "voidSpray", "angelPistol", "pixelBow", "cyberHandgun", "dragonSniper",
  "voidBombLauncher", "pixelLauncher", "pixelBombLauncher", "energyDrink", "pixelPaintball", "computerMedkit", "meowMedkit",
  "auroraBurstRifle", "retroBombLauncher", "cyberBomb", "angelRpg", "cyberSpray", "crystalMinigun", "crystalBurstRifle", "crystalBow", "crystalKnife", "crystalStrongGun", "voidPistol", "pixelGrenade", "retroRpg", "pixelSpray", "crystalSpring", "crystalScythe", "cyberStrongGun", "retroMinigun", "pixelDoubleHandgun", "crystalBombLauncher",
  "ultimateKnife", "ultimateSniper", "energyGrenade", "retroHandgun", "voidFlamethrower", "demonPaintball", "voidBurstRifle", "cyberShotgun", "auroraBow", "voidSpring", "retroBomb",
  "crystalGrenade", "energyLauncher", "moonbeamMedkit",
]);
const WEAPON_MODEL = {
  assaultRifle: "rifle",
  burstRifle: "rifle",
  spray: "rifle",
  paintballGun: "rifle",
  sniper: "sniper",
  shotgun: "shotgun",
  minigun: "minigun",
  flamethrower: "flamethrower",
  rpg: "rpg",
  bombLauncher: "bombLauncher",
  handgun: "pistol",
  strongGun: "pistol",
  doubleHandgun: "dualPistol",
};

const _built = new Map();
// 모델 이름 → { geos: {재질: 지오메트리}, muzzle, hold }. 처음 부를 때 만든다.
export function gunModel(name) {
  if (_built.has(name)) return _built.get(name);
  const def = MODELS[name] ?? MODELS.rifle;
  const b = new GunBuilder();
  const { muzzle } = def.build(b);
  const out = { name, geos: b.build(), muzzle, hold: def.hold, ownLook: !!def.ownLook };
  _built.set(name, out);
  return out;
}
export function modelNameFor(weaponId, skinId = null) {
  if (SKIN_MODEL.has(skinId)) return skinId;
  return WEAPON_MODEL[weaponId] ?? "rifle";
}
export function rifleHold() {
  return MODELS.rifle.hold;
}
