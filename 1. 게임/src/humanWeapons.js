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

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3(1, 1, 1);

class GunBuilder {
  constructor() {
    this.lists = { body: [], metal: [], poly: [], glass: [], wood: [], olive: [] };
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
    this.lists[mat].push(geo);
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
  lathe(mat, profile, seg = 20) {
    const g = new THREE.LatheGeometry(profile.map(([r, z]) => new THREE.Vector2(r, z)), seg);
    g.rotateX(Math.PI / 2); // 회전축 Y → Z
    this._push(mat, g, [0, 0, 0]);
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
  pistol: {
    build: buildPistol,
    hold: {
      // 두 손 이등변 자세 — 두 팔을 앞으로 뻗어 눈높이 조금 아래에서 겨눈다.
      pos: [0.12, 5.2, -1.86], rot: [0, 0, 0], blade: -0.05, head: [0.05, 0.0],
      right: grip([0, -0.22, 0.06], [-0.3, 0, 0]),
      left: grip([-0.05, -0.27, 0.0], [-0.3, 0.35, 0]),
    },
  },
  dualPistol: {
    build: buildPistol,
    hold: {
      pos: [0.38, 5.05, -1.7], rot: [0, -0.06, 0], blade: 0, head: [0.05, 0.0],
      right: grip([0, -0.22, 0.06], [-0.3, 0, 0]),
      // 왼손은 같은 총을 하나 더 든다 — 자리는 좌우 대칭.
      dual: { pos: [-0.3, 5.05, -1.72], rot: [0, 0.06, 0] },
      left: grip([0, -0.22, 0.06], [-0.3, 0, 0]),
    },
  },
};

// 무기 id → 모델. **config.js의 실제 id와 같아야 한다**(예전에 없는 이름을 적었다가 소총 모습으로
// 떨어진 적이 있다). 여기 없는 id는 소총 모습이다.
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
  const out = { name, geos: b.build(), muzzle, hold: def.hold };
  _built.set(name, out);
  return out;
}
export function modelNameFor(weaponId) {
  return WEAPON_MODEL[weaponId] ?? "rifle";
}
export function rifleHold() {
  return MODELS.rifle.hold;
}
