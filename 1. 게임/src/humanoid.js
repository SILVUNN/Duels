// 3인칭 사람형 모델 — bot.js(연습 봇)와 remotePlayer.js(1v1/2v2/3v3 상대·팀원)가 공유한다.
//
// 히트박스(hittables)는 **몸통 캡슐 + 머리 구 2개뿐**이고, 그 둘의 크기·위치는 예전과 **한 치도
// 같다** — 데미지 판정 코드를 전혀 건드리지 않기 위한 설계 결정이다(0. 설계/1. 캐릭터.md 참고).
// 둘은 `visible = false`로 숨기고, 사람처럼 생긴 몸을 그 위에 따로 그린다. three.js의 Raycaster는
// 숨긴 메시도 맞히고(0.169.0으로 확인), main.js의 hitscan은 살아 있는 적의 hittables만 넘긴다.
//
// ## 사실적인 사람 (사용자 요청 — "사람을 더 리얼하게 (엄청 고퀄하게)")
//
// 예전 몸은 캡슐·상자를 이어 붙였고, 머리는 히트박스 크기에 맞춰 사람 비율의 2.12배였다. 이제는:
//
//   - **모양**: humanShapes.js가 근육·뼈 덩어리를 SDF로 깎아 녹여 붙인 몸 위에 옷(상의·바지)을 입히고,
//     얼굴(눈꺼풀·코·입술·귀·눈썹)·머리카락·장갑·군화·판 조끼·허리띠·무릎 보호대를 따로 깎는다.
//     몸은 실제 사람 비율(키 ≈ 6.45, 1단위 ≈ 27cm), 머리는 1.26배("머리가 왜케 작아" — 사용자 지적).
//     깎는 일은 웹 워커가 하고 브라우저에 저장해 둔다(humanModel.js) — 처음 몇 초는 몸 없이 서 있다.
//   - **뼈와 스키닝**: 상의·바지는 뼈 16개에 피부처럼 붙어(SkinnedMesh) 관절에서 끊기지 않고
//     휜다. 단단한 장비(머리·조끼·장갑·군화)는 해당 뼈에 그냥 매단다.
//   - **재질**: humanMaterials.js가 천 결·위장 얼룩·가죽 결·모공·머리 결을 셰이더로 만든다.
//   - **총**: humanWeapons.js가 무기마다 실제 비율의 총과 "쥐는 자세"를 준다. 소총은 개머리판을
//     오른 어깨에 대고 몸을 비스듬히 세우며(blade), 권총은 두 팔을 뻗는다.
//   - **팔**: 손은 총 손잡이에 고정하고, 어깨→팔꿈치를 **두 관절 역운동학(IK)** 으로 매 프레임 푼다.
//   - **멀리 있을 때**: 같은 모양을 더 성기게 간소화한 벌로 바꿔 그린다(LOD 세 벌).
//
// ## 걷기/뛰기
//
// 실제로 움직인 거리에서 속도를 뽑아 걸음을 만든다(네트워크를 건드리지 않고 상대 화면에서도 걷는다).
// 디딤 중인 발은 바닥의 한 점에 고정하고 다리를 IK로 푼다(발이 미끄러지지 않는다). 빠를수록 접지
// 비율이 줄어 질주처럼 공중에 뜨는 구간이 생긴다. 이동은 바라보는 방향 기준 앞·옆으로 나눠, 뒤로 가면
// 뒷걸음을 치고 옆으로 가면 하체만 그쪽으로 돈다 — 상체와 총은 계속 정면을 겨눈다("보는 방향에 거꾸로
// 걸으면 어떻하고" — 사용자 지적). 질주할 때는 총구를 조금 내리고, 공중에서는 무릎을 당긴다.

import * as THREE from "three";
import { CHARACTER, SKINS } from "./config.js";
import {
  BONES, BONE_POS, ANKLE_Y, HIP_JOINT_Y, LEG_X, THIGH_LEN, SHIN_LEN, UPPER_ARM_LEN, FOREARM_LEN, HAND_WRIST,
  EYE_CENTER,
} from "./humanShapes.js";
import { whenHumanParts, humanPartsNow, eyeGeometry } from "./humanModel.js";
import { gunModel, modelNameFor, rifleHold } from "./humanWeapons.js";
import { humanMaterials } from "./humanMaterials.js";
import { dressOutfit, tickOutfit, setOutfitArms, OUTFIT_TIME } from "./outfitLooks.js";

// 평속(월드 단위/초) — 보폭·박자를 이 속도 기준으로 정규화한다.
const WALK_SPEED = CHARACTER.moveSpeed * CHARACTER.moveSpeedScale;
// 가까이 → 중간 → 멀리 모양으로 바꾸는 거리(월드 단위). 매치에서 상대는 보통 중간 벌로 보인다.
const LOD_DISTANCES = [0, 14, 40];

// 상체 비틀기(blade)를 골반·허리·가슴이 나눠 진다 — 한 뼈가 다 지면 허리가 꺾여 보인다.
const BLADE_SHARE = { hips: 0.2, spine: 0.35, chest: 0.45 };
// 하체가 이동 방향으로 돈 만큼 허리·가슴이 되돌리는 몫(합 1).
const LEG_YAW_BACK = { spine: 0.4, chest: 0.6 };
// 하체가 이동 방향으로 돌 수 있는 최대 각 — 이보다 옆으로 가는 몫은 발을 옆으로 디뎌 메운다.
const LEG_YAW_MAX = 1.0;
// 팔꿈치가 향하는 쪽(가슴 기준) — 오른팔은 바깥·아래·뒤, 왼팔은 아래·바깥.
const POLE = { R: new THREE.Vector3(1, -0.85, 0.4).normalize(), L: new THREE.Vector3(-0.75, -1, 0.15).normalize() };

const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _v4 = new THREE.Vector3();
const _q1 = new THREE.Quaternion();
const _q2 = new THREE.Quaternion();
const _q3 = new THREE.Quaternion();
const _m1 = new THREE.Matrix4();
const _m2 = new THREE.Matrix4();
const _e1 = new THREE.Euler();
const _yAxis = new THREE.Vector3(0, 1, 0);

// 두 관절 IK — 어깨 S에서 손목 T까지, 길이 l1·l2, 팔꿈치가 pole 쪽으로 굽은 해를 out에 넣는다.
// 닿지 않는 거리는 팔을 거의 편 상태로 자른다.
function solveTwoBone(S, T, l1, l2, pole, out) {
  const dir = _v1.subVectors(T, S);
  const d0 = dir.length();
  const d = THREE.MathUtils.clamp(d0, Math.abs(l1 - l2) + 1e-3, (l1 + l2) * 0.9995);
  dir.multiplyScalar(1 / (d0 || 1));
  const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  const side = _v2.copy(pole).addScaledVector(dir, -pole.dot(dir));
  if (side.lengthSq() < 1e-8) side.set(0, -1, 0);
  side.normalize();
  return out.copy(S).addScaledVector(dir, a).addScaledVector(side, h);
}

// 두 관절 역운동학 — 골반 기준 (dy, dz)에 발목이 정확히 오도록 허벅지·무릎 각을 구한다(예전과 같다).
// 무릎은 뒤로만 접히므로 두 해 중 음수 쪽을 고른다.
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
  const j = Math.acos(cosJ);
  const hip = Math.atan2(b2, a2) + Math.atan2(l2 * Math.sin(j), l1 + l2 * Math.cos(j));
  return { hip, knee: -j };
}

function frameMatrix(pos, rot, order = "XYZ", out = new THREE.Matrix4()) {
  _e1.set(rot[0], rot[1], rot[2], order);
  return out.compose(_v4.set(pos[0], pos[1], pos[2]), _q3.setFromEuler(_e1), _v3.set(1, 1, 1));
}

// 상체가 blade만큼 비틀린 기본 자세에서 가슴뼈의 리그 좌표 행렬 — 총·머리의 "정면"을 계산하는 기준.
// legYaw는 하체가 이동 방향으로 돈 각 — 허리·가슴이 그만큼 되돌려 상체는 그대로 정면을 본다.
function baseChestMatrix(blade, hipsY, out, legYaw = 0) {
  const hp = BONE_POS.hips, sp = BONE_POS.spine, cp = BONE_POS.chest;
  out.makeRotationY(blade * BLADE_SHARE.hips + legYaw).setPosition(hp[0], hipsY, hp[2]);
  _m1.makeRotationY(blade * BLADE_SHARE.spine - legYaw * LEG_YAW_BACK.spine).setPosition(sp[0] - hp[0], sp[1] - hp[1], sp[2] - hp[2]);
  out.multiply(_m1);
  _m1.makeRotationY(blade * BLADE_SHARE.chest - legYaw * LEG_YAW_BACK.chest).setPosition(cp[0] - sp[0], cp[1] - sp[1], cp[2] - sp[2]);
  return out.multiply(_m1);
}

function wristInGrip(side, out) {
  return out.set(side === "R" ? HAND_WRIST[0] : -HAND_WRIST[0], HAND_WRIST[1], HAND_WRIST[2]);
}

// 바인드 자세의 팔 — 소총을 쥔 자세를 IK로 풀어, 그 팔을 가슴 기준으로 되돌려 놓은 것. 몸 지오메트리를
// 이 자세로 깎으므로, 가장 흔한 소총 자세에서는 스키닝 변형이 거의 0이다(어깨·팔꿈치가 찌그러지지 않는다).
let _bindArms = null;
function bindArms() {
  if (_bindArms) return _bindArms;
  const hold = rifleHold();
  const chestM = baseChestMatrix(hold.blade, BONE_POS.hips[1], new THREE.Matrix4());
  const chestInv = chestM.clone().invert();
  const chestQ = new THREE.Quaternion().setFromRotationMatrix(chestM);
  const gunM = frameMatrix(hold.pos, hold.rot, "XYZ", new THREE.Matrix4());
  const cp = BONE_POS.chest;
  const out = {};
  for (const side of ["L", "R"]) {
    const g = side === "R" ? hold.right : hold.left;
    const gripM = gunM.clone().multiply(frameMatrix(g.pos, g.rot, g.order));
    const W = wristInGrip(side, new THREE.Vector3()).applyMatrix4(gripM);
    const sb = side === "R" ? BONE_POS.shoulderR : BONE_POS.shoulderL;
    const S = new THREE.Vector3(sb[0] - cp[0], sb[1] - cp[1], sb[2] - cp[2]).applyMatrix4(chestM);
    const pole = POLE[side].clone().applyQuaternion(chestQ);
    const E = solveTwoBone(S, W, UPPER_ARM_LEN, FOREARM_LEN, pole, new THREE.Vector3());
    const Wr = E.clone().add(W.clone().sub(E).normalize().multiplyScalar(FOREARM_LEN));
    const toBind = (p) => {
      const q = p.clone().applyMatrix4(chestInv);
      return [q.x + cp[0], q.y + cp[1], q.z + cp[2]];
    };
    out[side] = { S: [...sb], E: toBind(E), W: toBind(Wr) };
  }
  _bindArms = out;
  return out;
}

// 뼈대 — BONES 순서로 만들고 바인드 자세 위치(부모 기준)를 넣는다. 모든 뼈의 바인드 회전은 0이다.
function buildSkeleton(arms) {
  const by = {};
  for (const name of BONES) {
    const b = new THREE.Bone();
    b.name = name;
    by[name] = b;
  }
  const rel = (bone, p, parentP) => bone.position.set(p[0] - parentP[0], p[1] - parentP[1], p[2] - parentP[2]);
  const hp = BONE_POS.hips, sp = BONE_POS.spine, cp = BONE_POS.chest;
  by.hips.position.set(...hp);
  rel(by.spine, sp, hp);
  rel(by.chest, cp, sp);
  rel(by.head, BONE_POS.head, cp);
  by.hips.add(by.spine);
  by.spine.add(by.chest);
  by.chest.add(by.head);
  for (const s of ["L", "R"]) {
    const a = arms[s];
    rel(by[`upperArm${s}`], a.S, cp);
    rel(by[`foreArm${s}`], a.E, a.S);
    rel(by[`hand${s}`], a.W, a.E);
    by.chest.add(by[`upperArm${s}`]);
    by[`upperArm${s}`].add(by[`foreArm${s}`]);
    by[`foreArm${s}`].add(by[`hand${s}`]);
    const x = s === "L" ? -LEG_X : LEG_X;
    by[`thigh${s}`].position.set(x - hp[0], HIP_JOINT_Y - hp[1], -hp[2]);
    by[`shin${s}`].position.set(0, -THIGH_LEN, 0);
    by[`foot${s}`].position.set(0, -SHIN_LEN, 0);
    by.hips.add(by[`thigh${s}`]);
    by[`thigh${s}`].add(by[`shin${s}`]);
    by[`shin${s}`].add(by[`foot${s}`]);
  }
  return by;
}

// 세 벌을 LOD 하나로 묶는다 — 카메라와의 거리에 따라 렌더러가 알아서 하나만 그린다.
function lod3(meshes) {
  const lod = new THREE.LOD();
  meshes.forEach((m, i) => lod.addLevel(m, LOD_DISTANCES[i], 0.08));
  return lod;
}
const BIND_IDENTITY = new THREE.Matrix4();

// 사람마다 피부색·머리색이 다르다 — 모두 똑같은 얼굴이면 복제 인간처럼 보인다. 고를 때 정해지고
// 그 캐릭터가 살아 있는 동안 바뀌지 않는다.
const SKIN_TONES = [0xe9c2a4, 0xdcaa88, 0xc98e69, 0xa86f4f, 0x7c4f37, 0x5e3a28];
const HAIR_TONES = [0x1c1612, 0x2b1f17, 0x3d2b1d, 0x5a3f27, 0x151414, 0x6e5034];
const pick = (list) => list[Math.floor(Math.random() * list.length)];

export function createHumanoidBody({ bodyColor, headColor = pick(SKIN_TONES), hairColor = pick(HAIR_TONES), gunColor = 0x2a2e34 }) {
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

  // ── 보이는 몸 ─────────────────────────────────────────────────────────
  // 걸을 때의 상하 움직임은 뼈에만 준다 — 히트박스는 group에 직접 붙어 흔들리지 않는다.
  const rig = new THREE.Group();
  group.add(rig);

  const arms = bindArms();
  const mats = humanMaterials(bodyColor, headColor, gunColor, hairColor);
  const bone = buildSkeleton(arms);
  rig.add(bone.hips);
  // 역바인드 행렬은 Skeleton을 만들 때 뼈의 월드 행렬로 계산된다 — 그 전에 행렬을 갱신해야 한다.
  rig.updateMatrixWorld(true);
  const skeleton = new THREE.Skeleton(BONES.map((n) => bone[n]));

  // 몸 — 지오메트리가 준비되면 붙인다(humanModel.js — 처음 접속 때는 워커가 몇 초 깎는다).
  // 옷은 뼈에 피부처럼 붙고(SkinnedMesh), 단단한 장비는 해당 뼈에 그냥 매단다. 모두 세 벌 LOD.
  // 바인드 행렬은 단위 행렬로 준다 — 뼈의 역바인드는 위에서 바인드 자세일 때 이미 계산했으므로,
  // 몸을 늦게 붙여도(그 사이 걷고 있어도) 어긋나지 않는다.
  // 꾸미기(얼굴 · 위옷 · 바지, outfitLooks.js)가 갈아입힐 부품 — 몸이 붙은 뒤에 채워진다.
  const lods = { shirt: null, pants: null, head: null, hair: null, vest: null, kneePads: [] };
  const eyes = []; // 왼눈 · 오른눈 — 얼굴 꾸미기가 눈알 그림을 바꾼다
  let partsReady = null;
  function populate(parts) {
    for (const key of ["shirt", "pants"]) {
      const ms = parts[key].map((geo) => {
        const m = new THREE.SkinnedMesh(geo, mats[key]);
        m.frustumCulled = false; // 바인드 자세 기준 경계구는 움직인 몸을 다 못 덮는다
        m.castShadow = true;
        m.bind(skeleton, BIND_IDENTITY);
        return m;
      });
      lods[key] = lod3(ms);
      rig.add(lods[key]);
    }
    // 그림자는 윤곽을 만드는 큰 부품만 드리운다(성능 최적화 — 오래된 기기). 그림자 판은 맵 전체를 2048칸으로 덮어 한 칸이
    // 10 ~ 15cm라, 손 · 허리띠 · 무릎 보호대 · 발 · 머리카락 같은 작은 부품은 그림자에 거의 보이지 않는데 사람마다 그림자 그리기를
    // 10번 넘게 더했다.
    const attach = (boneObj, key, mat, shadow = false) => {
      const ms = parts[key].map((geo) => {
        const m = new THREE.Mesh(geo, mat);
        m.castShadow = shadow;
        return m;
      });
      const lod = lod3(ms);
      boneObj.add(lod);
      return lod;
    };
    lods.head = attach(bone.head, "head", mats.skin, true);
    lods.hair = attach(bone.head, "hair", mats.hair);
    lods.vest = attach(bone.chest, "vest", mats.vest, true);
    attach(bone.hips, "belt", mats.belt);
    attach(bone.handR, "handR", mats.glove);
    attach(bone.handL, "handL", mats.glove);
    for (const s of ["L", "R"]) {
      attach(bone[`foot${s}`], "bootFoot", mats.boot);
      attach(bone[`shin${s}`], "bootShaft", mats.boot, true);
      lods.kneePads.push(attach(bone[`shin${s}`], "kneePad", mats.pad));
    }
    partsReady = parts;
    applyOutfit();
  }
  // 꾸미기 — 몸이 아직 안 붙었으면 붙는 순간 입힌다.
  setOutfitArms(arms);
  let outfit = { face: null, top: null, pants: null };
  let outfitAdded = [];
  function applyOutfit() {
    if (!partsReady) return;
    outfitAdded = dressOutfit({ lods, eyes, parts: partsReady, bone, mats }, outfit, outfitAdded);
  }
  function setOutfit(next = {}) {
    const o = { face: next.face ?? null, top: next.top ?? null, pants: next.pants ?? null };
    if (o.face === outfit.face && o.top === outfit.top && o.pants === outfit.pants) return;
    outfit = o;
    applyOutfit();
  }
  const ready = humanPartsNow();
  const whenReady = ready ? (populate(ready), Promise.resolve()) : whenHumanParts(arms).then(populate);
  // 눈알 — 눈꺼풀 틈 뒤에 앉힌다.
  for (const s of [-1, 1]) {
    const e = new THREE.Mesh(eyeGeometry(), mats.eye);
    const hp = BONE_POS.head;
    e.position.set(s * EYE_CENTER[0] - hp[0], EYE_CENTER[1] - hp[1], EYE_CENTER[2] - hp[2]);
    bone.head.add(e);
    eyes.push(e);
  }

  // ── 총 ────────────────────────────────────────────────────────────────
  // 총은 가슴뼈에 매단다(상체가 숙여지면 함께 숙여진다). 다만 상체의 **기본 비틀기(blade)는 상쇄**해
  // 총구가 늘 정면을 보게 한다 — update가 매 프레임 그 상쇄를 계산한다.
  const gunRoot = new THREE.Group();
  const gunLRoot = new THREE.Group(); // 쌍권총의 왼쪽 총
  bone.chest.add(gunRoot, gunLRoot);
  const gunMeshes = [];
  let gun = null; // 지금 모델(gunModel 결과)
  let muzzle = new THREE.Vector3(0, 0.04, -2.1);

  const GUN_MAT = {
    body: "gunBody", metal: "gunMetal", poly: "gunPoly", glass: "gunGlass", wood: "gunWood", olive: "gunOlive",
    orange: "gunOrange", yellow: "gunYellow", blue: "gunBlue", red: "gunRed", white: "gunWhite", grey: "gunGrey",
    crystal: "gunCrystal", crystalGlow: "gunCrystalGlow", crystalViolet: "gunCrystalViolet", amethyst: "gunAmethyst", amethystGlow: "gunAmethystGlow",
    geode: "gunGeode", energyGlass: "gunEnergyGlass",
    moonSky: "gunMoonSky", moonNavy: "gunMoonNavy", moonSilver: "gunMoonSilver", moonGlow: "gunMoonGlow",
    dark: "gunDark", glow: "gunGlow", gold: "gunGold", feather: "gunFeather", water: "gunWater", lcd: "gunLcd",
    pink: "gunPink", mint: "gunMint", purple: "gunPurple", aqua: "gunAqua", ivory: "gunIvory", tan: "gunTan",
    neon: "gunNeon", slime: "gunSlime", slimeSolid: "gunSlimeSolid", nickel: "gunNickel", caseHard: "gunCaseHard",
    demonIron: "gunDemonIron", demonBone: "gunDemonBone", demonRed: "gunDemonRed", demonWing: "gunDemonWing", demonGlow: "gunDemonGlow",
    cyber: "gunCyber", cyberPlate: "gunCyberPlate", cyberCyan: "gunCyberCyan", cyberPink: "gunCyberPink", cyberBlade: "gunCyberBlade",
    ultBlade: "gunUltBlade", ultEdge: "gunUltEdge", ultPlat: "gunUltPlat", ultOrb: "gunUltOrb", ultCord: "gunUltCord",
    prismPearl: "gunPrismPearl", prismGold: "gunPrismGold", prismGlass: "gunPrismGlass", prismCore: "gunPrismCore", prismGem: "gunPrismGem",
    blade: "gunBlade", soul: "gunSoul", reaperBlade: "gunReaperBlade", voidShell: "gunVoidShell", voidTrim: "gunVoidTrim", voidGlow: "gunVoidGlow", voidCore: "gunVoidCore", voidHalo: "gunVoidHalo",
  };
  // 달빛 뽑기 스킨(뽑기 전용) — 3인칭은 따로 깎지 않고 기본 무기 모양을 달빛으로 다시 칠한다(1인칭 viewmodel.js의 moonRecolor와
  // 같은 규칙: 어두운 몸통 → 밤하늘색(영웅 이상은 은은히 빛난다), 중간 → 푸른 강철, 밝은 쇠 → 은, 빛나는 것 → 달빛).
  const _moonLum = new THREE.Color();
  function moonGunMaterial(mat, rarity) {
    if (mat.isMeshBasicMaterial || (mat.emissive && mat.emissiveIntensity > 0.4)) return mats.gunMoonGlow;
    _moonLum.copy(mat.color).convertLinearToSRGB();
    const l = 0.2126 * _moonLum.r + 0.7152 * _moonLum.g + 0.0722 * _moonLum.b;
    if (l < 0.24) return ["heroic", "divine", "legendary"].includes(rarity) ? mats.gunMoonSky : mats.gunMoonNavy;
    return l < 0.55 ? mats.gunMoonSteel : mats.gunMoonSilver;
  }
  function setGunModel(weaponId, skinId = null) {
    for (const m of gunMeshes) m.parent.remove(m);
    gunMeshes.length = 0;
    gun = gunModel(modelNameFor(weaponId, skinId));
    muzzle.set(...gun.muzzle);
    const moon = !gun.ownLook && SKINS.find((s) => s.id === skinId && s.drawOnly); // 새로 깎은 달빛 스킨(월광 메디킷)은 다시 칠하지 않는다
    for (const [root, on] of [[gunRoot, true], [gunLRoot, !!gun.hold.dual]]) {
      if (!on) continue;
      for (const [k, geo] of Object.entries(gun.geos)) {
        const base = mats[GUN_MAT[k]];
        const m = new THREE.Mesh(geo, moon && base ? moonGunMaterial(base, moon.rarity) : base);
        m.castShadow = false; // 가슴 앞에 든 총은 몸 그림자와 겹친다 — 부품마다 그림자 그리기를 더하지 않는다(성능 최적화)
        root.add(m);
        gunMeshes.push(m);
      }
    }
    gunLRoot.visible = !!gun.hold.dual;
    // 손잡이 좌표틀은 무기마다 한 번만 계산해 둔다.
    gripR.copy(frameMatrix(gun.hold.right.pos, gun.hold.right.rot, gun.hold.right.order));
    gripL.copy(frameMatrix(gun.hold.left.pos, gun.hold.left.rot, gun.hold.left.order));
  }
  const gripR = new THREE.Matrix4();
  const gripL = new THREE.Matrix4();
  setGunModel("assaultRifle");

  // ── 상태 ──────────────────────────────────────────────────────────────
  let phase = Math.random();
  let speed = 0;
  let velF = 0; // 바라보는 방향 기준 앞(+)/뒤(−) 속도
  let velR = 0; // 오른쪽(+)/왼쪽(−) 속도
  let legYaw = 0; // 하체가 이동 방향으로 돈 각
  let backward = false; // 뒤로 디디는 중인가
  let vSpeed = 0;
  let air = 0; // 0 = 땅, 1 = 공중 자세
  let breathT = Math.random() * Math.PI * 2;
  let idleT = Math.random() * 10;
  let recoil = 0;
  let blade = rifleHold().blade;
  const headTilt = [0.12, 0.12];
  const prevPos = new THREE.Vector3();
  let hasPrev = false;
  const baseM = new THREE.Matrix4();
  const desiredM = new THREE.Matrix4();
  const tmpM = new THREE.Matrix4();
  const S = new THREE.Vector3();
  const E = new THREE.Vector3();
  const W = new THREE.Vector3();
  const chestQ = new THREE.Quaternion();
  const bindDir = {};
  for (const s of ["L", "R"]) {
    const a = arms[s];
    const bU = new THREE.Vector3(...a.E).sub(new THREE.Vector3(...a.S)).normalize();
    const bF = new THREE.Vector3(...a.W).sub(new THREE.Vector3(...a.E)).normalize();
    const nB = new THREE.Vector3().crossVectors(bU, bF).normalize();
    bindDir[s] = { bU, bF, nB, bX: new THREE.Vector3().crossVectors(bU, nB) };
  }

  // 위팔 회전 — 바인드의 (위팔 방향, 굽힘면 법선)을 지금의 (방향, 법선)으로 옮기는 회전. 방향만 맞추면
  // 팔이 제 축으로 비틀려 팔꿈치 주름이 엉뚱한 쪽에 생긴다.
  const _ba = new THREE.Matrix4();
  const _bb = new THREE.Matrix4();
  function frameRotation(bU, nB, bX, dU, nD, out) {
    const dX = _v3.crossVectors(dU, nD);
    _ba.makeBasis(bU, nB, bX);
    _bb.makeBasis(dU, nD, dX);
    _ba.transpose();
    return out.setFromRotationMatrix(_bb.multiply(_ba));
  }

  function solveArm(s, gripWorld) {
    const up = bone[`upperArm${s}`];
    const fore = bone[`foreArm${s}`];
    const hand = bone[`hand${s}`];
    wristInGrip(s, W).applyMatrix4(gripWorld);
    up.getWorldPosition(S);
    const pole = _v4.copy(POLE[s]).applyQuaternion(chestQ);
    solveTwoBone(S, W, UPPER_ARM_LEN, FOREARM_LEN, pole, E);
    // 가슴 기준으로 옮겨 위팔 회전을 구한다.
    const inv = _q1.copy(chestQ).invert();
    const dU = _v1.subVectors(E, S).normalize().applyQuaternion(inv);
    const dF = _v2.subVectors(W, E).normalize().applyQuaternion(inv);
    const nD = new THREE.Vector3().crossVectors(dU, dF);
    if (nD.lengthSq() < 1e-8) nD.copy(bindDir[s].nB);
    nD.normalize();
    const b = bindDir[s];
    frameRotation(b.bU, b.nB, b.bX, dU, nD, up.quaternion);
    // 아래팔 — 위팔 기준에서 바인드 방향 → 지금 방향(팔꿈치 경첩을 도는 회전이 된다).
    const upInv = _q2.copy(up.quaternion).invert();
    dF.applyQuaternion(upInv);
    fore.quaternion.setFromUnitVectors(b.bF, dF.normalize());
    // 손 — 손잡이 좌표틀의 방향을 그대로(손 모양이 그 틀로 깎여 있다).
    _q3.setFromRotationMatrix(_m2.extractRotation(gripWorld));
    const parentQ = _q1.copy(chestQ).multiply(up.quaternion).multiply(fore.quaternion).invert();
    hand.quaternion.copy(parentQ.multiply(_q3));
  }

  function update(dt) {
    if (dt <= 0) return;
    dt = Math.min(dt, 0.1);
    OUTFIT_TIME.value = performance.now() / 1000;
    if (outfitAdded.length) tickOutfit(outfitAdded, OUTFIT_TIME.value);

    // ── 속도 재기(예전과 같다) ──
    // 바라보는 방향 기준으로 나눈다(앞 +, 오른쪽 +) — 뒤로·옆으로 걸을 때 발도 그쪽으로 디디게
    // 하려면 "얼마나"뿐 아니라 "어느 쪽으로" 움직였는지가 필요하다(사용자 지적 — "보는 방향에 거꾸로
    // 걸으면 어떻하고").
    const pos = group.position;
    let mF = 0, mR = 0;
    let measuredV = 0;
    if (hasPrev) {
      const dx = pos.x - prevPos.x, dz = pos.z - prevPos.z;
      const fwd = _v1.set(0, 0, -1).applyQuaternion(group.quaternion);
      fwd.y = 0;
      fwd.normalize();
      mF = (dx * fwd.x + dz * fwd.z) / dt;
      mR = (dx * -fwd.z + dz * fwd.x) / dt;
      measuredV = (pos.y - prevPos.y) / dt;
      if (Math.hypot(mF, mR) > WALK_SPEED * 6) { mF = 0; mR = 0; measuredV = 0; } // 순간이동(스폰)
    }
    prevPos.copy(pos);
    hasPrev = true;
    const kv = Math.min(1, dt * 9);
    velF += (mF - velF) * kv;
    velR += (mR - velR) * kv;
    speed = Math.hypot(velF, velR);
    vSpeed += (measuredV - vSpeed) * Math.min(1, dt * 10);
    // 공중 — 비탈을 오르내리는 정도(|vy| < 14)로는 켜지지 않는다.
    const airTarget = Math.abs(vSpeed) > 16 ? 1 : 0;
    air += (airTarget - air) * Math.min(1, dt * 8);

    const gait = Math.min(2.2, speed / WALK_SPEED);
    const moving = gait > 0.06;
    breathT += dt * 1.6;
    idleT += dt;
    recoil = Math.max(0, recoil - dt * 9);

    // 무기 자세의 비틀기·고개 각은 무기를 바꿨을 때 부드럽게 따라간다.
    const hold = gun.hold;
    const kHold = Math.min(1, dt * 6);
    blade += (hold.blade * (1 - 0.35 * Math.min(1, gait)) - blade) * kHold;
    headTilt[0] += (hold.head[0] - headTilt[0]) * kHold;
    headTilt[1] += (hold.head[1] - headTilt[1]) * kHold;

    // ── 다리 ──
    let lean = Math.max(0, gait - 0.35) * 0.12 + recoil * -0.03;
    let hipH;
    let hipsYaw = 0;
    let twist = 0;
    let sway = 0;
    if (!moving) {
      legYaw += (0 - legYaw) * Math.min(1, dt * 5);
      // 서 있을 때 — 왼발을 조금 앞에 둔 사격 자세로 무릎을 살짝 굽히고, 숨과 체중 이동만 남긴다.
      const shift = Math.sin(idleT * 0.45) * 0.03;
      hipH = HIP_JOINT_Y - 0.07 + Math.sin(breathT) * 0.008;
      const k = Math.min(1, dt * 7);
      for (const s of ["L", "R"]) {
        const fwd = s === "L" ? 0.32 : -0.26;
        const r = solveLegIK(THIGH_LEN, SHIN_LEN, ANKLE_Y - hipH, -fwd + (s === "L" ? shift : -shift));
        const th = bone[`thigh${s}`], sh = bone[`shin${s}`], ft = bone[`foot${s}`];
        th.rotation.x += (r.hip - th.rotation.x) * k;
        sh.rotation.x += (r.knee - sh.rotation.x) * k;
        ft.rotation.x += (-(r.hip + r.knee) - ft.rotation.x) * k;
        th.rotation.z += ((s === "L" ? -0.035 : 0.045) - th.rotation.z) * k;
        ft.rotation.z = -th.rotation.z;
      }
      sway = shift * 0.6;
    } else {
      // ── 이동 방향 ── 0 = 앞, +π/2 = 오른쪽, ±π = 뒤. 뒤쪽으로 110°를 넘으면 뒷걸음(발을 뒤로 디딤)
      // 으로 바꾸고, 하체는 디디는 방향으로 최대 57°까지 돈다(상체는 되돌려 계속 정면을 겨눈다).
      // 경계에서 앞걸음·뒷걸음이 깜빡이지 않게 들어갈 때(110°)와 나올 때(95°)를 다르게 뒀다.
      const moveAng = Math.atan2(velR, velF);
      const am = Math.abs(moveAng);
      if (!backward && am > 1.92) backward = true;
      else if (backward && am < 1.66) backward = false;
      const stepAng = backward ? moveAng - Math.PI * Math.sign(moveAng || 1) : moveAng;
      const yawTarget = THREE.MathUtils.clamp(stepAng, -LEG_YAW_MAX, LEG_YAW_MAX);
      legYaw += (yawTarget - legYaw) * Math.min(1, dt * 7);
      const residual = stepAng - legYaw; // 하체 정면과 디디는 방향의 차이 — 발을 옆으로 디뎌 메운다
      const dirZ = (backward ? 1 : -1) * Math.cos(residual); // 하체 좌표에서 이동 방향(z)
      const dirX = (backward ? -1 : 1) * Math.sin(residual); // (x)
      // ── 접지/비접지 주기(예전 설계 그대로, 다리 길이만 새 비율). 뒷걸음은 조금 느리고 짧다. ──
      const cycleHz = (1.3 + Math.min(1.6, gait) * 1.3) * (backward ? 0.88 : 1);
      phase = (phase + dt * cycleHz) % 1;
      const contact = THREE.MathUtils.lerp(0.58, 0.22, Math.min(1, gait));
      const stride = (speed * contact) / cycleHz;
      const dip = 0.08 + 0.14 * Math.min(1, gait);
      // 골반은 디딤 중간에 가장 낮고(무릎으로 충격을 받는다) 떠 있을 때 가장 높다. 가장 높을 때도
      // 다리를 다 편 길이보다 낮게 둬야 디딤발이 바닥에서 뜨지 않는다.
      hipH = HIP_JOINT_Y - 0.06 - dip * 0.5 * (1 + Math.cos(4 * Math.PI * (phase - contact / 2)));
      const lift = 0.3 + 0.55 * Math.min(1, gait);
      for (const s of ["L", "R"]) {
        const q = (phase + (s === "R" ? 0 : 0.5)) % 1;
        let footForward, footHeight, roll;
        if (q < contact) {
          const u = q / contact;
          footForward = (0.5 - u) * stride;
          footHeight = ANKLE_Y;
          roll = THREE.MathUtils.lerp(0.24, -0.42, u);
        } else {
          const v = (q - contact) / (1 - contact);
          const ease = v * v * (3 - 2 * v);
          footForward = -stride / 2 + stride * ease;
          footHeight = ANKLE_Y + Math.sin(Math.PI * v) * lift;
          roll = 0.18;
        }
        // 발의 앞뒤 자리(footForward)를 이동 방향으로 놓는다 — 앞뒤 몫은 IK로, 옆 몫은 허벅지를 옆으로
        // 벌려(roll) 맞춘다. 뒷걸음이면 발뒤꿈치·발끝 순서도 거꾸로다.
        const drop = hipH - footHeight;
        const sideOff = footForward * dirX + (s === "L" ? -0.04 : 0.04);
        const rollZ = Math.atan2(sideOff, drop);
        const r = solveLegIK(THIGH_LEN, SHIN_LEN, -Math.hypot(drop, sideOff), footForward * dirZ);
        bone[`thigh${s}`].rotation.x = r.hip;
        bone[`shin${s}`].rotation.x = r.knee;
        bone[`foot${s}`].rotation.x = -(r.hip + r.knee) + roll * (backward ? -0.6 : 1);
        bone[`thigh${s}`].rotation.z = rollZ;
        bone[`foot${s}`].rotation.z = -rollZ;
      }
      const g1 = Math.min(1, gait);
      sway = Math.sin(2 * Math.PI * phase) * 0.035 * g1;
      // 골반은 앞으로 나가는 다리 쪽으로 돌고, 상체는 반대로 비틀린다.
      hipsYaw = Math.sin(2 * Math.PI * phase) * 0.09 * g1;
      twist = -hipsYaw * 1.3;
    }
    // 공중 — 무릎을 당기고 발끝을 내린다.
    if (air > 0.01) {
      for (const s of ["L", "R"]) {
        const th = bone[`thigh${s}`], sh = bone[`shin${s}`], ft = bone[`foot${s}`];
        const tuck = s === "L" ? 0.75 : 0.35;
        th.rotation.x += (tuck - th.rotation.x) * air;
        sh.rotation.x += (-(tuck + 0.55) - sh.rotation.x) * air;
        ft.rotation.x += (0.25 - ft.rotation.x) * air;
      }
      hipH = THREE.MathUtils.lerp(hipH, HIP_JOINT_Y, air);
    }

    // ── 몸통 ──
    const hipsY = BONE_POS.hips[1] + (hipH - HIP_JOINT_Y);
    bone.hips.position.y = hipsY;
    if (backward && moving) lean = Math.min(lean, 0.02); // 뒷걸음은 상체를 숙이지 않는다
    bone.hips.rotation.set(0, blade * BLADE_SHARE.hips + hipsYaw + legYaw, sway);
    const breath = Math.sin(breathT) * 0.012;
    bone.spine.rotation.set(lean * 0.5 + breath * 0.5, blade * BLADE_SHARE.spine + twist * 0.45 - legYaw * LEG_YAW_BACK.spine, -sway * 0.6);
    bone.chest.rotation.set(lean * 0.5 + breath, blade * BLADE_SHARE.chest + twist * 0.55 - legYaw * LEG_YAW_BACK.chest, -sway * 0.3);

    // ── 총 ── 기본 자세(리그 좌표) + 걸음 흔들림 + 반동 + 질주 때 총구 내림.
    const g1 = Math.min(1, gait);
    const sprint = THREE.MathUtils.smoothstep(gait, 1.05, 1.6);
    const bob = moving ? Math.sin(4 * Math.PI * phase) : 0;
    const p = hold.pos;
    _e1.set(
      hold.rot[0] + (moving ? Math.sin(2 * Math.PI * phase + 0.8) * 0.035 * g1 : Math.sin(breathT * 0.9) * 0.012) - sprint * 0.32 + recoil * 0.09,
      hold.rot[1] + sprint * 0.18,
      hold.rot[2] + (moving ? Math.cos(2 * Math.PI * phase) * 0.03 * g1 : 0),
    );
    desiredM.compose(
      _v4.set(p[0] - sprint * 0.1, p[1] + bob * 0.05 * g1 + Math.sin(breathT) * 0.015 - sprint * 0.3, p[2] + recoil * 0.11),
      _q3.setFromEuler(_e1),
      _v3.set(1, 1, 1),
    );
    baseChestMatrix(blade, hipsY, baseM, legYaw);
    tmpM.copy(baseM).invert().multiply(desiredM);
    tmpM.decompose(gunRoot.position, gunRoot.quaternion, gunRoot.scale);
    if (hold.dual) {
      const d = hold.dual;
      desiredM.compose(
        _v4.set(d.pos[0], d.pos[1] + bob * 0.05 * g1 + Math.sin(breathT) * 0.015, d.pos[2]),
        _q3.setFromEuler(_e1.set(d.rot[0] + recoil * 0.05, d.rot[1], d.rot[2])),
        _v3.set(1, 1, 1),
      );
      tmpM.copy(baseM).invert().multiply(desiredM);
      tmpM.decompose(gunLRoot.position, gunLRoot.quaternion, gunLRoot.scale);
    }

    // ── 고개 — 상체가 비틀려도 얼굴은 정면, 조준하는 쪽으로 조금 숙이고 기운다. ──
    rig.updateMatrixWorld(true);
    bone.chest.getWorldQuaternion(chestQ);
    group.getWorldQuaternion(_q2);
    _e1.set(-headTilt[0] + bob * 0.015 * g1, 0, -headTilt[1] * (1 - sprint * 0.6));
    _q1.setFromEuler(_e1);
    bone.head.quaternion.copy(chestQ).invert().multiply(_q2).multiply(_q1);

    // ── 팔 — 손을 손잡이에 두고 IK ──
    gunRoot.updateMatrixWorld(true);
    gunLRoot.updateMatrixWorld(true);
    solveArm("R", _m1.multiplyMatrices(gunRoot.matrixWorld, gripR));
    solveArm("L", tmpM.multiplyMatrices((hold.dual ? gunLRoot : gunRoot).matrixWorld, gripL));
  }

  // 총구의 월드 좌표 — 총구 화염·예광탄을 띄우는 쪽이 쓴다.
  function muzzleWorldPosition(out) {
    gunRoot.updateWorldMatrix(true, false);
    return out.copy(muzzle).applyMatrix4(gunRoot.matrixWorld);
  }

  // 쏠 때 한 번 부른다 — 총이 어깨로 밀려 들어왔다가 돌아온다.
  function kick() {
    recoil = 1;
  }

  // 총 보이기 — 옷장 미리보기 · 꾸미기 그림이 몸을 가리지 않게 숨길 때 쓴다.
  function setGunVisible(on) {
    gunRoot.visible = on;
    gunLRoot.visible = on && !!gun?.hold.dual;
  }

  return { group, bodyMesh, headMesh, update, setGunModel, muzzleWorldPosition, kick, setOutfit, setGunVisible, whenReady };
}
