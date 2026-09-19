// 설계 문서(0. 설계/)의 수치를 그대로 옮긴 값입니다.
//
// 단위에 대하여: 설계 문서의 "이동속도 100"은 단위가 없는 추상 수치라서,
// Three.js 월드 단위로 옮길 때 환산 계수(moveSpeedScale)를 한 번 곱합니다.
// 눈높이 6 units를 사람 키(약 1.7m)로 보면 1 unit ≈ 0.28m이고,
// 초당 28 units ≈ 8m/s 정도라 FPS 이동속도로 자연스럽습니다.
// (프로토타입 초기에는 100을 그대로 units/sec로 써서 체감상 너무 빨랐습니다.)

export const CHARACTER = {
  maxHP: 200, // 1. 캐릭터.md
  moveSpeed: 100, // 1. 캐릭터.md — 설계상의 추상 수치
  moveSpeedScale: 0.28, // 설계 100 → 월드 28 units/sec
  eyeHeight: 6,
  height: 6.8, // 충돌용 전신 높이 (눈높이보다 조금 위까지)
  radius: 1.6,
  stepHeight: 1.5, // 이 높이 이하의 턱은 걸리지 않고 올라선다
  jumpSpeed: 55,
  gravity: 220,
};

export const MATCH = {
  roundTimeLimit: 60, // 2. 게임 시스템.md — 라운드 제한시간 1분
  roundsToWinMatch: 3, // 2. 게임 시스템.md — 라운드 3승 선취
  countdownTime: 3, // 라운드 시작 전 대기 시간 (설계 문서 미기재, 임의값)
  roundTransitionTime: 2.5,
  drawTransitionTime: 1, // 6. 맵/0. 기본 맵.md — 동률이면 "즉시 재시작"
};

export const MAP = {
  halfWidth: 60,
  halfLength: 150,
  wallGapHalfWidth: 12, // 6. 맵/0. 기본 맵.md — "오로지 중앙으로만 지나갈 수 있다"
  wallThickness: 4,
  wallHeight: 30,
  spawnZoneDepth: 20,
};

// 엄폐물. x > 0 · z > 0 사분면 기준으로만 적고, map.js가 x축·z축 양쪽으로
// 거울 복제해 네 사분면에 배치합니다 — 그래서 두 진영이 항상 정확히 대칭입니다.
// h가 stepHeight보다 낮으면 그냥 넘어가고, 점프 도달 높이(약 7)보다 낮으면 올라설 수 있습니다.
export const COVER = [
  { x: 30, z: 104, w: 18, h: 9, d: 8 }, // 스폰 앞 엄폐벽
  { x: 44, z: 62, w: 10, h: 14, d: 10 }, // 측면 높은 기둥
  { x: 20, z: 46, w: 8, h: 6, d: 8 }, // 올라설 수 있는 상자
  { x: 21, z: 18, w: 22, h: 11, d: 7 }, // 중앙 통로 출구를 가리는 벽
  { x: 7, z: 34, w: 6, h: 9, d: 6 }, // 통로 진입 전 작은 기둥
];

// 저격 맵: 중앙 분리벽이 없는 대신 스폰 간 거리를 늘리고, 낮은 엄폐물 몇 개만
// 대각선 경로에 둔다 — "반드시 지나야 하는 통로"가 아니라 "노출을 줄이는 선택지" 하나.
export const SNIPER_MAP = {
  halfWidth: 70,
  halfLength: 220,
  spawnZoneDepth: 20,
  cover: [
    { x: 14, z: 70, w: 10, h: 5, d: 10 },
    { x: 22, z: 140, w: 12, h: 5, d: 10 },
  ],
};

export const BOT_DIFFICULTY = {
  easy: { fireInterval: 0.9, hitChance: 0.3, headshotChance: 0.08, moveSpeedMult: 0.55 },
  normal: { fireInterval: 0.6, hitChance: 0.5, headshotChance: 0.15, moveSpeedMult: 0.75 },
  hard: { fireInterval: 0.4, hitChance: 0.7, headshotChance: 0.25, moveSpeedMult: 0.95 },
};

// 무기 스탯: 0. 설계/5. 아이템/총기류/*.md 그대로.
// 특수공격 쿨다운은 문서에 없어 각 무기 문서에 "설계 결정"으로 확정해 둔 값을 그대로 옮겼다.
//
// 특수공격 두 가지 방식:
// - instantShots: 그 자리에서 즉시 N발을 쏜다 (핸드건 5발, 점사소총 9발)
// - shotsBoosted + multiplier: 다음 N발에 데미지 배수 버프를 건다 (돌격소총, 스나이퍼)
//   excludeHeadshot이 true면 헤드샷에는 배수가 붙지 않는다 (스나이퍼)
export const WEAPONS = {
  assaultRifle: {
    id: "assaultRifle",
    name: "돌격소총",
    slot: 1,
    maxAmmo: 60,
    reloadChunk: 20,
    reloadTime: 2.5,
    fireDelay: 0.5,
    bodyDamage: 13,
    headDamage: 26,
    special: { shotsBoosted: 8, multiplier: 2, cooldown: 8 },
  },
  burstRifle: {
    id: "burstRifle",
    name: "점사소총",
    slot: 1,
    maxAmmo: 27,
    reloadChunk: 9,
    reloadTime: 2.8,
    fireDelay: 0.4,
    bodyDamage: 15,
    headDamage: 25,
    special: { instantShots: 9, cooldown: 7 },
  },
  sniper: {
    id: "sniper",
    name: "스나이퍼",
    slot: 1,
    maxAmmo: 16,
    reloadChunk: 4,
    reloadTime: 4.2,
    fireDelay: 0.9,
    bodyDamage: 60,
    headDamage: 150,
    special: { shotsBoosted: 1, multiplier: 2, excludeHeadshot: true, cooldown: 10 },
  },
  handgun: {
    id: "handgun",
    name: "핸드건(권총)",
    slot: 2,
    maxAmmo: 40,
    reloadChunk: 20,
    reloadTime: 1.0,
    fireDelay: 0.4,
    bodyDamage: 9,
    headDamage: 15,
    special: { instantShots: 5, cooldown: 6 },
  },
  fist: {
    id: "fist",
    name: "주먹",
    slot: 3,
    melee: true,
    range: 7,
    meleeAngle: 45,
    fireDelay: 0.6,
    bodyDamage: 25,
    headDamage: 25,
  },
  medkit: {
    id: "medkit",
    name: "메디킷",
    slot: 3,
    heal: true,
    maxAmmo: 1, // 1라운드당 일회용 — 빠른 치유/섬세한 치유 중 하나만 쓸 수 있다
    quickHeal: 20,
    carefulHeal: 50,
    fireDelay: 0.4,
  },
  grenade: {
    id: "grenade",
    name: "수류탄",
    slot: 3,
    throwable: true,
    maxAmmo: 3, // 문서에 개수 명시 없음 — 라운드당 3개로 확정 (설계 결정)
    throwSpeed: 70, // 문서 미기재, 임의값
    damage: 75,
    fireDelay: 0.6,
  },
  c4: {
    id: "c4",
    name: "C4",
    slot: "utility",
    fuseTime: 3,
    explosionDamage: 100,
    explosionRadius: 10,
    cooldown: 15,
  },
};
