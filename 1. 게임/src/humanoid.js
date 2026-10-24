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

// 이미 만들어 둔 캡슐을 두 점 사이에 **다시 맞춘다**. 지오메트리를 새로 만들지 않고
// 위치·방향·길이(scale.y)만 고쳐 쓰므로 매 프레임 불러도 괜찮다 — 총이 흔들릴 때 팔이
// 손을 따라가게 하는 데 쓴다(사용자 지적 — "손도 움직여야지").
function reaimLimb(mesh, a, b, builtLen) {
  _dir.subVectors(b, a);
  const len = _dir.length();
  mesh.position.copy(_mid.addVectors(a, b).multiplyScalar(0.5));
  if (len > 1e-6) {
    mesh.quaternion.setFromUnitVectors(_up, _dir.normalize());
    mesh.scale.y = len / builtLen;
  }
}

// 두 관절 역운동학 — 골반 기준 (dy, dz)에 **발목이 정확히 오도록** 허벅지·무릎 각을 구한다.
//
// 이게 필요한 이유: 처음엔 허벅지·무릎을 사인파로 흔들었는데, 그러면 발이 바닥에서
// 미끄러진다(스케이팅). 걷는 것처럼 보이지 않는 가장 큰 원인이 그거였다(사용자 지적 —
// "너무 사람처럼 안 걷잖아"). 지금은 **접지한 발을 바닥의 한 점에 고정**하고, 몸이 그 위를
// 지나가도록 관절을 거꾸로 푼다.
//
// 팔다리가 -Y로 뻗어 있고 rotation.x 양수가 앞(-Z)으로 흔드는 구조라 YZ 평면 문제가 된다.
// 무릎은 사람처럼 **뒤로만** 접히므로 두 해 중 음수 쪽(knee < 0)을 고른다 — 그래야 무릎이
// 앞을 향한다. 닿을 수 없는 거리는 다리를 쭉 편 상태로 잘라낸다(그 구간만 발이 조금
// 미끄러진다 — 슬라이딩처럼 평속을 크게 넘을 때만 생긴다).
function solveLegIK(l1, l2, dy, dz) {
  const a = -dy;
  const b = -dz;
  const reach = Math.hypot(a, b);
  const max = (l1 + l2) * 0.999;
  const s = reach > max ? max / reach : 1;
  const a2 = a * s;
  const b2 = b * s;
  const d2 = a2 * a2 + b2 * b2;
  const cosJ = THREE.MathUtils.clamp((d2 - l1 * l1 - l2 * l2) / (2 * l1 * l2), -1, 1);
  const j = Math.acos(cosJ); // 무릎이 접힌 정도 (0 = 쭉 편 상태)
  const hip = Math.atan2(b2, a2) + Math.atan2(l2 * Math.sin(j), l1 + l2 * Math.cos(j));
  return { hip, knee: -j };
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
  // 처음엔 조끼를 팀 색의 0.34배까지 어둡게 깔고 장갑·헬멧·얼굴 바이저까지 전부 검게
  // 뒀는데, 얼굴을 가린 검은 실루엣이 되어 **닌자처럼 보였다**(사용자 지적 — "왜
  // 닌자같아?"). 그래서 어두운 쪽을 전부 밝혔고, 얼굴을 가리는 것은 다 걷어냈다.
  const base = new THREE.Color(bodyColor);
  const SUIT = new THREE.MeshStandardMaterial({ color: base, roughness: 0.78, metalness: 0.06 });
  const PANTS = new THREE.MeshStandardMaterial({
    color: base.clone().multiplyScalar(0.74), roughness: 0.85, metalness: 0.05,
  });
  const VEST = new THREE.MeshStandardMaterial({
    color: base.clone().multiplyScalar(0.58), roughness: 0.68, metalness: 0.14,
  });
  const GEAR = new THREE.MeshStandardMaterial({ color: 0x4a4f57, roughness: 0.72, metalness: 0.2 });
  const STEEL_GEAR = new THREE.MeshStandardMaterial({ color: 0x9aa3ad, roughness: 0.35, metalness: 0.6 });
  const BOOT = new THREE.MeshStandardMaterial({ color: 0x3b3027, roughness: 0.85, metalness: 0.08 });
  const SKIN = new THREE.MeshStandardMaterial({ color: headColor, roughness: 0.62, metalness: 0.03 });
  const HAIR = new THREE.MeshStandardMaterial({ color: 0x3a2a1e, roughness: 0.9, metalness: 0.02 });
  const EYE = new THREE.MeshStandardMaterial({ color: 0x241c16, roughness: 0.4, metalness: 0.05 });

  // 손 — 공 하나였는데 그러면 주먹이 아니라 구슬을 쥔 것처럼 보인다. 손등(납작한 상자)
  // 에 엄지를 붙여 "총을 감아 쥔 손"으로 읽히게 한다. side는 엄지가 붙는 방향이다.
  function addHandMesh(parent, side) {
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.3, 0.34), SKIN);
    parent.add(back);
    const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.16, 3, 8), SKIN);
    thumb.position.set(side * -0.13, 0.06, -0.08);
    thumb.rotation.z = side * 0.9;
    parent.add(thumb);
  }

  // ── 애니메이션 리그 ───────────────────────────────────────────────────
  // 걸을 때의 상하 바운스는 이 그룹에만 준다 — 히트박스(bodyMesh/headMesh)는 group에
  // 직접 붙어 있어 전혀 흔들리지 않는다. 판정이 보이는 모습에 따라 움직이면 안 된다.
  const rig = new THREE.Group();
  group.add(rig);

  // 상체 — 골반 높이에 피벗을 둬서 뛸 때 앞으로 숙일 수 있다.
  const chest = new THREE.Group();
  chest.position.y = HIP_Y;
  rig.add(chest);

  // ── 몸통 — 앞뒤로 눌러서 "통"이 아니라 "가슴"으로 보이게 한다 ──────────
  // 사람 비율과 대조해 보니 몸통 **깊이가 1.61배**였다(너비는 거의 맞았다). 원통 단면이라
  // 앞뒤가 좌우만큼 두꺼워서 통짜 드럼처럼 보였다 — 사람 몸통은 깊이가 너비의 60%쯤이다.
  // 그래서 좌우 너비는 두고 z만 눌러(DEPTH) 납작하게 만든다. 어깨도 1.41배로 넓었어서
  // 함께 줄이고, 둥근 패드 대신 **기울어진 삼각 어깨**로 바꿔 각을 만든다.
  const DEPTH = 0.62; // 앞뒤 눌림 비율

  // 골반.
  const pelvis = new THREE.Mesh(new THREE.CapsuleGeometry(0.62, 0.3, 4, 12), PANTS);
  pelvis.scale.z = DEPTH;
  chest.add(pelvis);

  // 몸통 — 허리(좁다) → 가슴(넓다)으로 벌어지는 사다리꼴. 아래가 좁아야 허리가 생긴다.
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.58, 1.55, 16), SUIT);
  torso.position.y = 0.9;
  torso.scale.z = DEPTH;
  chest.add(torso);
  // 가슴 윗면 — 위로 갈수록 다시 좁아져 목으로 이어진다.
  const upperChest = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.8, 0.42, 16), SUIT);
  upperChest.position.y = 1.86;
  upperChest.scale.z = DEPTH;
  chest.add(upperChest);

  // 방탄 조끼 — 몸통을 덮는 판. 같은 비율로 눌러 함께 납작하다.
  const vest = new THREE.Mesh(new THREE.CylinderGeometry(0.86, 0.68, 1.2, 16), VEST);
  vest.position.y = 1.08;
  vest.scale.z = DEPTH + 0.06;
  chest.add(vest);
  // 조끼 앞판 — 가슴 앞에 한 겹 더 붙여 평평한 면을 만든다(원통만 있으면 계속 둥글다).
  const plate = new THREE.Mesh(new THREE.BoxGeometry(1.16, 1.0, 0.18), VEST);
  plate.position.set(0, 1.12, -0.5);
  chest.add(plate);

  // 어깨 — 몸통에서 바깥·아래로 기울어진 쐐기. 공 모양 패드보다 사람 어깨선에 가깝다.
  for (const side of [-1, 1]) {
    const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.26, 0.5, 12), VEST);
    sh.position.set(side * 0.62, SHOULDER_Y - HIP_Y - 0.05, 0);
    sh.rotation.z = side * 1.05; // 눕혀서 어깨에서 팔로 흐르게
    sh.scale.z = 0.86;
    chest.add(sh);
  }

  // 가슴 탄창 주머니 두 개 — 납작해진 앞판 위에 얹는다.
  for (const side of [-0.33, 0.33]) {
    const pouch = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.42, 0.2), GEAR);
    pouch.position.set(side, 1.1, -0.64);
    chest.add(pouch);
  }
  // 허리 벨트 + 버클.
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.64, 0.64, 0.2, 16), GEAR);
  belt.position.y = 0.22;
  belt.scale.z = DEPTH;
  chest.add(belt);
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.2, 0.1), STEEL_GEAR);
  buckle.position.set(0, 0.22, -0.42);
  chest.add(buckle);

  // 목 — 몸통처럼 앞뒤로 살짝 눌러 둔다.
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.32, 0.4, 12), SKIN);
  neck.position.y = SHOULDER_Y - HIP_Y + 0.14;
  neck.scale.z = 0.86;
  chest.add(neck);

  // ── 머리 ──────────────────────────────────────────────────────────────
  // 머리가 사람 비율의 **2.12배**다. 줄이고 싶지만 줄일 수 없다 — 머리 히트박스(반지름
  // 1.12, 키의 33%)가 그 크기이고, 보이는 머리를 비율대로 줄이면 머리 위 허공을 쏴야
  // 헤드샷이 나는 상태가 된다. 히트박스는 데미지 판정이라 함부로 못 건드린다
  // (0. 설계/1. 캐릭터.md).
  //
  // 그래서 **크기는 그대로 두고 모양으로 승부한다**: 완전한 구 대신 위로 길고 턱으로
  // 좁아지는 달걀형으로 눌러, 같은 자리를 채우면서도 "머리"로 읽히게 한다. 귀·턱·눈썹을
  // 더해 큰 머리가 실수가 아니라 의도된 양식으로 보이게 했다.
  const head = new THREE.Group();
  head.position.y = CHARACTER.eyeHeight - 0.4 - HIP_Y;
  chest.add(head);

  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.92, 16, 14), SKIN);
  skull.scale.set(0.9, 1.08, 1.0); // 좌우로 좁고 위로 길게 — 구보다 사람 두상에 가깝다
  head.add(skull);
  // 턱 — 아래쪽을 좁혀 얼굴선을 만든다. 구만 있으면 영원히 공처럼 보인다.
  const jaw = new THREE.Mesh(new THREE.SphereGeometry(0.62, 14, 12), SKIN);
  jaw.scale.set(0.92, 0.72, 0.96);
  jaw.position.set(0, -0.44, -0.12);
  head.add(jaw);
  // 귀 두 개 — 옆에서 봤을 때 머리가 그냥 덩어리가 아니게 한다.
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.17, 8, 8), SKIN);
    ear.scale.set(0.45, 1, 0.75);
    ear.position.set(side * 0.8, 0.0, 0.02);
    head.add(ear);
  }

  // 머리카락 — 위를 덮고 뒤통수로 흐른다. 앞머리를 살짝 내려 이마를 만든다.
  const hair = new THREE.Mesh(
    new THREE.SphereGeometry(0.97, 16, 14, 0, Math.PI * 2, 0, Math.PI * 0.5), HAIR,
  );
  hair.scale.set(0.93, 1.1, 1.03);
  hair.position.y = 0.02;
  head.add(hair);
  const backHair = new THREE.Mesh(new THREE.SphereGeometry(0.82, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.62), HAIR);
  backHair.scale.set(0.95, 1, 0.9);
  backHair.position.set(0, -0.08, 0.3);
  backHair.rotation.x = -0.55;
  head.add(backHair);

  // 눈 + 눈썹 — 눈만 있으면 인형 같고, 눈썹이 붙으면 표정이 생긴다.
  for (const side of [-0.32, 0.32]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 8), EYE);
    eye.scale.set(1.15, 0.85, 0.7);
    eye.position.set(side, 0.08, -0.84);
    head.add(eye);
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.07, 0.1), HAIR);
    brow.position.set(side, 0.3, -0.8);
    brow.rotation.z = side > 0 ? -0.12 : 0.12;
    head.add(brow);
  }
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.26, 8), SKIN);
  nose.position.set(0, -0.08, -0.92);
  nose.rotation.x = -Math.PI / 2;
  head.add(nose);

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
    gunParts.push(mesh); // setGunModel이 교체할 때 지울 대상
    return mesh;
  }

  // 들고 있는 무기의 겉모습 — **무기마다 실루엣이 다르다**(사용자 요청 — "실제 총 들고
  // 플레이어 처럼 쏘게"). 예전에는 무엇을 들었든 돌격소총 하나로 고정이라, 봇이 스나이퍼로
  // 150 데미지를 넣어도 화면에는 소총이 보였다.
  //
  // 1인칭 뷰모델(viewmodel.js)만큼 정교하게 만들지 않는다 — 3인칭에서 몇 유닛 떨어져
  // 보이는 실루엣이라, "길이·굵기·조준경 유무"로 구분되면 충분하다. 길이를 바꿀 때는
  // 왼손이 닿는 지점(아래 LEFT_HAND_Z)도 함께 맞춘다.
  //
  // 돌려주는 muzzleZ는 총구의 z좌표 — 총구 화염·예광탄을 거기서 띄우기 위한 값이다.
  const gunParts = [];
  function buildRifle() {
    gunPart(new THREE.BoxGeometry(0.44, 0.5, 1.1), gunMat, 0, 0, 0.1); // 리시버
    gunPart(new THREE.CylinderGeometry(0.11, 0.11, 1.0, 10), gunDark, 0, 0.04, -1.0, -Math.PI / 2); // 총열
    gunPart(new THREE.CylinderGeometry(0.17, 0.17, 0.32, 10), gunDark, 0, 0.04, -1.5, -Math.PI / 2); // 소염기
    gunPart(new THREE.BoxGeometry(0.36, 0.34, 0.8), gunMat, 0, 0.04, -0.9); // 핸드가드
    gunPart(new THREE.BoxGeometry(0.3, 0.7, 0.42), gunDark, 0, -0.45, 0.15, -0.12); // 탄창
    gunPart(new THREE.BoxGeometry(0.3, 0.6, 0.36), gunMat, 0, -0.4, 0.62, 0.3); // 그립
    gunPart(new THREE.BoxGeometry(0.36, 0.46, 0.8), gunMat, 0, -0.02, 1.1); // 개머리판
    gunPart(new THREE.BoxGeometry(0.18, 0.16, 0.6), gunDark, 0, 0.34, 0.0); // 조준경
    return -1.66;
  }
  function buildSniper() {
    // 가장 길고, 큰 조준경이 얹힌다 — 멀리서도 "저격수"로 읽혀야 한다.
    gunPart(new THREE.BoxGeometry(0.4, 0.46, 1.3), gunMat, 0, 0, 0.2);
    gunPart(new THREE.CylinderGeometry(0.1, 0.1, 1.9, 10), gunDark, 0, 0.04, -1.45, -Math.PI / 2); // 긴 총열
    gunPart(new THREE.BoxGeometry(0.3, 0.26, 0.7), gunMat, 0, 0.02, -0.85); // 핸드가드
    gunPart(new THREE.BoxGeometry(0.28, 0.5, 0.34), gunDark, 0, -0.34, 0.2, -0.1); // 탄창
    gunPart(new THREE.BoxGeometry(0.3, 0.6, 0.36), gunMat, 0, -0.4, 0.66, 0.3); // 그립
    gunPart(new THREE.BoxGeometry(0.34, 0.44, 1.0), gunMat, 0, -0.02, 1.3); // 긴 개머리판
    gunPart(new THREE.CylinderGeometry(0.17, 0.17, 1.1, 10), gunDark, 0, 0.42, -0.1, -Math.PI / 2); // 큰 조준경
    gunPart(new THREE.CylinderGeometry(0.2, 0.2, 0.16, 10), gunDark, 0, 0.42, -0.68, -Math.PI / 2); // 대물 렌즈
    return -2.4;
  }
  function buildShotgun() {
    // 굵은 두 겹 총열 + 펌프 — 짧고 뭉툭하다.
    gunPart(new THREE.BoxGeometry(0.42, 0.44, 1.0), gunMat, 0, 0, 0.15);
    gunPart(new THREE.CylinderGeometry(0.15, 0.15, 1.5, 10), gunDark, 0, 0.08, -1.1, -Math.PI / 2);
    gunPart(new THREE.CylinderGeometry(0.13, 0.13, 1.4, 10), gunDark, 0, -0.12, -1.05, -Math.PI / 2); // 탄창 튜브
    gunPart(new THREE.BoxGeometry(0.34, 0.3, 0.5), gunMat, 0, -0.1, -0.75); // 펌프
    gunPart(new THREE.BoxGeometry(0.3, 0.58, 0.36), gunMat, 0, -0.38, 0.6, 0.3); // 그립
    gunPart(new THREE.BoxGeometry(0.34, 0.5, 0.9), gunMat, 0, -0.04, 1.05); // 개머리판
    return -1.86;
  }
  function buildMinigun() {
    // 회전 포신 다발 — 가장 굵다.
    gunPart(new THREE.BoxGeometry(0.56, 0.6, 1.2), gunMat, 0, 0, 0.25);
    gunPart(new THREE.CylinderGeometry(0.3, 0.3, 1.6, 12), gunDark, 0, 0.02, -1.0, -Math.PI / 2); // 포신 다발
    gunPart(new THREE.CylinderGeometry(0.34, 0.34, 0.2, 12), gunDark, 0, 0.02, -1.8, -Math.PI / 2);
    gunPart(new THREE.BoxGeometry(0.5, 0.56, 0.6), gunDark, 0, -0.42, 0.5); // 탄통
    gunPart(new THREE.BoxGeometry(0.3, 0.6, 0.36), gunMat, 0, -0.42, 0.9, 0.3); // 그립
    return -1.95;
  }
  function buildRpg() {
    // 굵은 발사관 + 앞쪽 탄두 — 총이 아니라 "통"으로 보여야 한다.
    gunPart(new THREE.CylinderGeometry(0.26, 0.26, 2.4, 12), gunMat, 0, 0.05, -0.3, -Math.PI / 2); // 발사관
    gunPart(new THREE.CylinderGeometry(0.34, 0.16, 0.6, 12), gunDark, 0, 0.05, -1.75, -Math.PI / 2); // 탄두
    gunPart(new THREE.CylinderGeometry(0.3, 0.34, 0.4, 12), gunDark, 0, 0.05, 0.95, -Math.PI / 2); // 후미 노즐
    gunPart(new THREE.BoxGeometry(0.28, 0.5, 0.34), gunMat, 0, -0.34, 0.1, 0.1); // 그립
    gunPart(new THREE.BoxGeometry(0.14, 0.3, 0.4), gunDark, 0, 0.36, -0.1); // 조준기
    return -2.1;
  }
  function buildPistol() {
    gunPart(new THREE.BoxGeometry(0.3, 0.38, 0.7), gunMat, 0, 0, 0);
    gunPart(new THREE.CylinderGeometry(0.08, 0.08, 0.4, 8), gunDark, 0, 0.04, -0.5, -Math.PI / 2);
    gunPart(new THREE.BoxGeometry(0.26, 0.5, 0.3), gunDark, 0, -0.38, 0.2, 0.25); // 그립
    return -0.72;
  }

  // 무기 id → 만드는 함수. **config.js의 실제 id와 같아야 한다** — 처음에 pistol/paintball
  // 처럼 없는 이름을 적어 두는 바람에 그 무기들이 소총 모습으로 떨어졌다(테스트가 잡았다).
  // 1번 슬롯(주무기) 위주로 넣고, 여기 없는 id는 소총 모습으로 둔다(기존 모습 그대로).
  const GUN_BUILDERS = {
    assaultRifle: buildRifle,
    burstRifle: buildRifle,
    spray: buildRifle,
    paintballGun: buildRifle,
    sniper: buildSniper,
    shotgun: buildShotgun,
    minigun: buildMinigun,
    flamethrower: buildMinigun,
    rpg: buildRpg,
    handgun: buildPistol,
    doubleHandgun: buildPistol,
    strongGun: buildPistol,
  };

  let muzzleZ = buildRifle();

  // 들고 있는 무기를 바꾼다 — 기존 부품을 모두 버리고 새로 만든다. 라운드가 시작될 때
  // 한 번 부르는 정도라 매 프레임 비용은 없다.
  function setGunModel(weaponId) {
    for (const part of gunParts) {
      gun.remove(part);
      part.geometry.dispose();
    }
    gunParts.length = 0;
    muzzleZ = (GUN_BUILDERS[weaponId] ?? buildRifle)();
    castShadows(gun);
  }

  // 총을 쥔 자세 — 눈으로 맞추지 않고 **기하로 풀어서** 정했다(사용자 지적 — "총도 들고
  // 있게 (똑바로)"). 처음 자세는 두 가지가 틀려 있었다.
  //
  //   1. 오른손 그립이 **몸통 안에 박혀** 있었다. 총이 몸 속에서 나오는 셈이라 "들고 있다"로
  //      보일 수가 없었다.
  //   2. 왼손이 핸드가드에 **닿지 않았다**(어깨까지 2.01인데 팔은 2.10). 소총 길이 3.16이
  //      팔 길이 2.10보다 길어서, 총을 앞으로 빼 개머리판을 몸에서 꺼내면 왼손이 더 멀어지는
  //      딜레마였다.
  //
  // 그래서 왼손이 잡는 지점을 핸드가드(z -0.92)에서 **탄창 앞(z -0.35)** 으로 당겼다 —
  // 실제로도 탄창 바로 앞을 잡는 쥐는 법이 있다. 그 조건에서 "그립·개머리판·왼손이 몸통
  // 밖 + 양손이 팔 길이의 92% 안 + 총구가 정면"을 모두 만족하는 자세를 탐색해 아래 값을
  // 얻었다: 총구 방향이 정확히 (0, 0, -1)이고 오른손 0.98 / 왼손 1.75로 둘 다 닿는다.
  gun.position.set(0.68, 1.0, -0.3);
  gun.rotation.set(0, 0, 0.04);
  chest.add(gun);
  // 흔들림의 기준이 되는 자세 — update가 여기에 걸음에 따른 흔들림을 얹는다.
  const gunBase = { y: gun.position.y, rx: gun.rotation.x, rz: gun.rotation.z };

  // 손 — 총의 자식이라 손잡이·핸드가드에 **정확히** 올라간다. 총을 옮겨도 떨어지지 않는다.
  const rightHand = new THREE.Group();
  rightHand.position.set(0, -0.3, 0.6); // 그립
  gun.add(rightHand);
  addHandMesh(rightHand, 1);

  const leftHand = new THREE.Group();
  leftHand.position.set(0, -0.14, -0.35); // 탄창 앞 — 핸드가드는 팔이 닿지 않는다(위 주석)
  gun.add(leftHand);
  addHandMesh(leftHand, -1);

  // ── 팔 — 어깨에서 손까지 이어 붙인다 ─────────────────────────────────
  // 손 위치는 총이 정하므로, 각도를 손으로 맞추는 대신 어깨·팔꿈치·손을 잇는다.
  // 팔꿈치는 어깨와 손 사이에서 몸 바깥·뒤쪽으로 조금 밀어 "굽은 팔"로 보이게 한다.
  const armRadius = 0.3;
  const arms = [];
  // 손이 chest 기준으로 어디 있는지 — 총의 자식이므로 총의 로컬 행렬만 통과시키면 된다
  // (월드 행렬은 필요 없다, 매 프레임 부르기에 가볍다).
  const _handPos = new THREE.Vector3();
  function handPosInChest(hand) {
    gun.updateMatrix();
    return _handPos.copy(hand.position).applyMatrix4(gun.matrix);
  }
  // 팔꿈치는 어깨와 손 사이에서 몸 바깥·아래·뒤로 밀어 "굽은 팔"로 보이게 한다.
  // x 오프셋을 0.42 → 0.3으로 줄였다: 총을 오른쪽에 들면서 오른 팔꿈치가 몸 밖으로 많이
  // 벌어져 전신 너비가 키의 41%까지 늘었다(사람은 25%쯤). 팔꿈치를 몸에 조금 붙인다.
  function elbowFor(shoulder, handPos, side, out) {
    out.copy(shoulder).lerp(handPos, 0.55);
    out.x += side * 0.3;
    out.y -= 0.46;
    out.z += 0.3;
    return out;
  }

  for (const [hand, side] of [[rightHand, 1], [leftHand, -1]]) {
    const shoulder = new THREE.Vector3(side * 0.74, SHOULDER_Y - HIP_Y - 0.1, 0);
    const handPos = handPosInChest(hand).clone();
    const elbow = elbowFor(shoulder, handPos, side, new THREE.Vector3());

    const upper = limbBetween(shoulder, elbow, armRadius, SUIT);
    const fore = limbBetween(elbow, handPos, armRadius * 0.86, SUIT);
    chest.add(upper, fore);
    // 팔꿈치 패드 — 두 캡슐이 만나는 자리가 비어 보이지 않게 덮는다.
    const pad = new THREE.Mesh(new THREE.SphereGeometry(armRadius * 1.05, 10, 8), VEST);
    pad.position.copy(elbow);
    chest.add(pad);

    arms.push({
      hand, side, shoulder, pad, upper, fore,
      // 만들 때의 길이 — 매 프레임 scale.y로 늘였다 줄일 기준이다.
      upperLen: upper.geometry.parameters.length,
      foreLen: fore.geometry.parameters.length,
      elbow: new THREE.Vector3(),
    });
  }

  // 총이 흔들리면 손도 함께 움직이고(총의 자식이다), 팔은 그 손을 따라 다시 이어 붙인다.
  // 예전에는 팔을 만들 때 한 번 이어 붙이고 끝이라, 상체가 비틀릴 때 통째로 따라가기만
  // 하고 손 자체는 제자리였다(사용자 지적 — "손도 움직여야지").
  function reaimArms() {
    for (const arm of arms) {
      const handPos = handPosInChest(arm.hand);
      elbowFor(arm.shoulder, handPos, arm.side, arm.elbow);
      reaimLimb(arm.upper, arm.shoulder, arm.elbow, arm.upperLen);
      reaimLimb(arm.fore, arm.elbow, handPos, arm.foreLen);
      arm.pad.position.copy(arm.elbow);
    }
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

    // 발 — 앞쪽(-Z)으로 길다. 발목(목이 긴 군화) + 발등 + 앞코 + 바닥창으로 나눠
    // 상자 하나였을 때의 "벽돌" 느낌을 없앤다.
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.27, 0.34, 10), BOOT);
    cuff.position.set(0, -0.04, 0);
    ankle.add(cuff);
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.3, 0.92), BOOT);
    boot.position.set(0, -0.26, -0.2);
    ankle.add(boot);
    const toe = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.22, 0.3), BOOT);
    toe.position.set(0, -0.3, -0.78);
    ankle.add(toe);
    // 바닥창 — 조금 더 넓고 어둡게 깔아 발이 바닥에 "붙어" 보이게 한다.
    // 바닥창이 바닥(y=0)을 뚫지 않도록 발목 높이(ANKLE_Y)에서 정확히 멈춘다.
    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.1, 1.18), GEAR);
    sole.position.set(0, -(ANKLE_Y - 0.05), -0.3);
    ankle.add(sole);

    legs.push({ hip, knee, ankle, side });
  }

  // ── 걸음 상태 ─────────────────────────────────────────────────────────
  // 여러 명이 한 화면에 있을 때(2v2/3v3, 로비) 전부 같은 발을 내밀지 않도록 시작 위상만
  // 무작위로 둔다. phase는 0~1 한 바퀴(한 주기 = 양발 각각 한 걸음)다.
  let phase = Math.random();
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

    const gait = Math.min(2.2, speed / WALK_SPEED); // 1 = 평속, 2 이상 = 슬라이딩·대쉬
    const moving = gait > 0.06;

    if (!moving) {
      // 서 있을 때 — 다리를 곧게 펴고 숨만 쉰다. 예전엔 가만히 선 채로도 팔다리가
      // 흔들려 허수아비처럼 보였다.
      breathT += dt * 1.6;
      const k = Math.min(1, dt * 7);
      for (const leg of legs) {
        leg.hip.rotation.x += (0 - leg.hip.rotation.x) * k;
        leg.knee.rotation.x += (-0.05 - leg.knee.rotation.x) * k;
        leg.ankle.rotation.x += (0 - leg.ankle.rotation.x) * k;
      }
      rig.position.y += (Math.sin(breathT) * 0.03 - rig.position.y) * k;
      rig.rotation.z += (0 - rig.rotation.z) * k;
      chest.rotation.x += (Math.sin(breathT) * 0.012 - chest.rotation.x) * k;
      chest.rotation.y += (0 - chest.rotation.y) * k;
      // 서 있을 때도 총구가 숨결만큼 오르내리고, 팔이 그 손을 따라온다 — 완전히 멈춰
      // 있으면 마네킹처럼 보인다.
      gun.position.y = gunBase.y + Math.sin(breathT) * 0.025;
      gun.rotation.x = gunBase.rx + Math.sin(breathT * 0.9) * 0.018;
      gun.rotation.z = gunBase.rz;
      reaimArms();
      return;
    }

    breathT += dt * 1.6;

    // ── 접지/비접지 주기 ─────────────────────────────────────────────────
    // 이 캐릭터는 키 6.8에 평속 28/초, 즉 **1초에 자기 키의 4배**를 간다 — 사람 기준으로
    // 전력질주다. 그 속도에서 발을 바닥에 붙인 채 보내려면 다리(길이 2.63)가 닿을 수
    // 있는 거리를 금방 넘기므로, 실제 질주처럼 **공중에 뜨는 구간**을 둬야 한다.
    //
    //   contact : 한 발이 바닥에 붙어 있는 주기 비율. 느릴 때 0.58(두 발이 겹쳐 닿는
    //             걷기), 빠를 때 0.22(양발이 다 뜨는 구간이 생기는 질주).
    //   stride  : 그 발이 붙어 있는 동안 몸이 나아가는 거리 = 속도 × 접지시간.
    //             이 거리가 다리 길이를 넘으면 그만큼은 미끄러진다(solveLegIK가 자른다).
    const cycleHz = 1.3 + Math.min(1.6, gait) * 1.3;
    phase = (phase + dt * cycleHz) % 1;
    const contact = THREE.MathUtils.lerp(0.58, 0.22, Math.min(1, gait));
    const stride = (speed * contact) / cycleHz;

    // 골반 높이 — 디딤 중간에 가장 낮고(무릎으로 충격을 받는다), 떠 있을 때 가장 높다.
    // 주기당 두 번 오르내리며, 최저점이 디딤 중간(phase = contact/2)에 오도록 위상을 맞춘다.
    // 진폭은 0.08 + 0.15 × 속도비 — 평속에서 상하 0.46(키의 6.8%)이다. 처음엔 0.36까지
    // 뒀는데 키의 10.6%나 흔들려 통통 튀어 보였고, 낮춘 쪽이 접지 중 발 미끄러짐도
    // 더 적었다(13% → 10%). 실제 달리기의 상하 진동이 키의 3~6%쯤이다.
    const dip = (0.08 + 0.15 * Math.min(1, gait));
    const hipH = HIP_Y - dip * Math.cos(4 * Math.PI * (phase - contact / 2));
    rig.position.y = hipH - HIP_Y;

    const lift = 0.3 + 0.55 * Math.min(1, gait); // 유각 중 발이 바닥에서 뜨는 높이

    for (const leg of legs) {
      // 두 다리는 반 주기 차이로 번갈아 나간다.
      const q = (phase + (leg.side > 0 ? 0 : 0.5)) % 1;

      let footForward; // 골반 기준 발의 앞뒤 위치(+가 앞)
      let footHeight; // 바닥에서 발목까지 높이
      let roll; // 발목 추가 회전(+가 발끝 들림)

      if (q < contact) {
        // ── 디딤 ── 발은 **바닥의 한 점에 고정**되고, 몸이 그 위를 지나간다.
        // 그래서 골반 기준으로는 발이 앞에서 뒤로 일정하게 밀려난다 — 이게 "미끄러지지
        // 않는 걸음"의 전부다.
        const u = q / contact;
        footForward = (0.5 - u) * stride;
        footHeight = ANKLE_Y;
        // 뒤꿈치로 닿아 발끝으로 밀어내는 흐름(힐 스트라이크 → 토 오프).
        roll = THREE.MathUtils.lerp(0.24, -0.42, u);
      } else {
        // ── 유각 ── 뒤에 남은 발을 앞으로 가져온다. 발을 들어 올리므로 무릎이 많이
        // 접히고(IK가 알아서 접는다) 바닥에 긁히지 않는다.
        const v = (q - contact) / (1 - contact);
        const ease = v * v * (3 - 2 * v); // smoothstep — 끝에서 부드럽게 멈춘다
        footForward = -stride / 2 + stride * ease;
        footHeight = ANKLE_Y + Math.sin(Math.PI * v) * lift;
        roll = 0.18; // 발끝을 살짝 들어 바닥을 긁지 않게
      }

      const { hip, knee } = solveLegIK(THIGH_LEN, SHIN_LEN, footHeight - hipH, -footForward);
      leg.hip.rotation.x = hip;
      leg.knee.rotation.x = knee;
      // 발바닥을 바닥과 평행하게 유지하고(정강이 각도 상쇄) 위의 힐-토 회전을 더한다.
      leg.ankle.rotation.x = -(hip + knee) + roll;
    }

    // 좌우 흔들림 — 몸이 디딤발 쪽으로 조금 기운다. 주기당 한 번이다.
    rig.rotation.z = Math.sin(2 * Math.PI * phase) * 0.04 * Math.min(1, gait);

    // 뛸 때 상체를 앞으로 숙인다. 느릴 때는 거의 서 있고, 질주할 때만 분명해진다.
    chest.rotation.x = Math.max(0, gait - 0.45) * 0.17;
    // 상체가 다리와 반대로 비틀린다 — 두 손으로 총을 쥐어 팔을 크게 휘두를 수는 없으니,
    // 사람다운 반동은 이 비틀림이 대신한다. 다리 위상과 반대 부호로 맞춘다.
    chest.rotation.y = -Math.sin(2 * Math.PI * phase) * 0.075 * Math.min(1, gait);

    // 총이 걸음에 따라 흔들린다 — 위아래로 뜨고(한 걸음에 두 번), 총구가 끄덕이고, 좌우로
    // 조금 기운다. 손은 총의 자식이라 함께 움직이고, 팔은 아래 reaimArms가 그 손까지 다시
    // 이어 붙인다. 진폭을 작게 둔 이유: 크게 흔들면 팔이 늘었다 줄었다 하는 게 눈에 띈다.
    const sway = Math.min(1, gait);
    gun.position.y = gunBase.y + Math.sin(4 * Math.PI * phase) * 0.07 * sway;
    gun.rotation.x = gunBase.rx + Math.sin(2 * Math.PI * phase + 0.8) * 0.055 * sway;
    gun.rotation.z = gunBase.rz + Math.cos(2 * Math.PI * phase) * 0.045 * sway;
    reaimArms();
  }

  // muzzleWorldPosition: 총구의 월드 좌표 — 총구 화염·예광탄을 띄우는 쪽이 쓴다.
  function muzzleWorldPosition(out) {
    gun.updateWorldMatrix(true, false);
    return out.set(0, 0.04, muzzleZ).applyMatrix4(gun.matrixWorld);
  }

  // 맵의 해가 그림자를 드리우므로(사용자 요청 — "맵이 엄청 디테일 하고 세련되게") 몸과 총도
  // 바닥·벽에 그림자를 떨어뜨린다. 판정용으로 숨겨 둔 메시(visible = false)는 그림자에도 안 나온다.
  castShadows(group);

  return { group, bodyMesh, headMesh, update, setGunModel, muzzleWorldPosition };
}

function castShadows(root) {
  root.traverse((obj) => {
    if (obj.isMesh) obj.castShadow = true;
  });
}
