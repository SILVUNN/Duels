// 설계 문서(0. 설계/)의 수치를 그대로 옮긴 값입니다. 아래 DEFAULT_* 값이 기본값이고,
// 같은 폴더의 config.json에 값을 적어두면 그 값만 실행 시점에 기본값을 덮어씁니다 —
// 총기 발사 속도(fireDelay) 같은 수치를 코드를 건드리지 않고 직접 튜닝하고 싶을 때 씁니다.
// config.json이 없거나 일부 키만 있어도 안전하게 동작합니다 (나머지는 기본값을 그대로 씁니다).
// 단, config.json은 "덮어쓰기"일 뿐 설계 문서의 원본 자리를 대신하지 않습니다 — 설계가
// 바뀌어 기본값 자체를 고칠 때는 여전히 0. 설계/ 문서와 이 파일의 DEFAULT_*를 함께 고치세요.
//
// 단위에 대하여: 설계 문서의 "이동속도 100"은 단위가 없는 추상 수치라서,
// Three.js 월드 단위로 옮길 때 환산 계수(moveSpeedScale)를 한 번 곱합니다.
// 눈높이 6 units를 사람 키(약 1.7m)로 보면 1 unit ≈ 0.28m이고,
// 초당 28 units ≈ 8m/s 정도라 FPS 이동속도로 자연스럽습니다.
// (프로토타입 초기에는 100을 그대로 units/sec로 써서 체감상 너무 빨랐습니다.)

// 문서 미기재 — 조준(스코프) 확정: 0. 설계/5. 아이템/총기류/0. 무기 개요.md 참고.
const DEFAULT_CAMERA = {
  fov: 75, // 조준하지 않을 때 기본 시야각
};

const DEFAULT_CHARACTER = {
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

const DEFAULT_MATCH = {
  roundTimeLimit: 60, // 2. 게임 시스템.md — 라운드 제한시간 1분
  roundsToWinMatch: 3, // 2. 게임 시스템.md — 라운드 3승 선취
  countdownTime: 3, // 라운드 시작 전 대기 시간 (설계 문서 미기재, 임의값)
  roundTransitionTime: 2.5,
  drawTransitionTime: 1, // 6. 맵/0. 기본 맵.md — 동률이면 "즉시 재시작"
};

const DEFAULT_MAP = {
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
const DEFAULT_COVER = [
  { x: 30, z: 104, w: 18, h: 9, d: 8 }, // 스폰 앞 엄폐벽
  { x: 44, z: 62, w: 10, h: 14, d: 10 }, // 측면 높은 기둥
  { x: 20, z: 46, w: 8, h: 6, d: 8 }, // 올라설 수 있는 상자
  { x: 21, z: 18, w: 22, h: 11, d: 7 }, // 중앙 통로 출구를 가리는 벽
  { x: 7, z: 34, w: 6, h: 9, d: 6 }, // 통로 진입 전 작은 기둥
];

// 저격 맵: 중앙 분리벽이 없는 대신 스폰 간 거리를 늘리고, 낮은 엄폐물 몇 개만
// 대각선 경로에 둔다 — "반드시 지나야 하는 통로"가 아니라 "노출을 줄이는 선택지" 하나.
const DEFAULT_SNIPER_MAP = {
  halfWidth: 70,
  halfLength: 220,
  spawnZoneDepth: 20,
  cover: [
    { x: 14, z: 70, w: 10, h: 5, d: 10 },
    { x: 22, z: 140, w: 12, h: 5, d: 10 },
  ],
};

const DEFAULT_BOT_DIFFICULTY = {
  easy: { fireInterval: 0.9, hitChance: 0.3, headshotChance: 0.08, moveSpeedMult: 0.55 },
  normal: { fireInterval: 0.6, hitChance: 0.5, headshotChance: 0.15, moveSpeedMult: 0.75 },
  hard: { fireInterval: 0.4, hitChance: 0.7, headshotChance: 0.25, moveSpeedMult: 0.95 },
};

// 레벨업 필요 경험치 = 현재 레벨 × 10, 승리 50 / 패배 25 경험치 — 3. 레벨 시스템.md 그대로.
// gemsPerLevelUp: 레벨업마다 지급하는 보석 — 문서 미기재, 이번에 확정한 값 (설계 결정).
const DEFAULT_LEVEL = {
  expPerLevelStep: 10,
  winExp: 50,
  lossExp: 25,
  gemsPerLevelUp: 1,
};

// 문서 미기재 — 0. 설계/7. 경제 시스템.md에 확정해 옮긴 값. 매일 초기화되는 퀘스트
// 목록(목표/보상)이다. 신규 유저 시작 보석(50개)은 계정 생성 시 서버가 지급하는 값이라
// 이제 클라이언트가 아니라 `3. 서버/server.py`의 STARTING_GEMS에 있다 — 둘 다 항상 같이 맞춘다.
const DEFAULT_DAILY_QUESTS = [
  { id: "play3", label: "매치 3회 플레이", goal: 3, track: "matches", reward: 20 },
  { id: "win1", label: "매치 1회 승리", goal: 1, track: "wins", reward: 30 },
  { id: "headshot5", label: "헤드샷 5회", goal: 5, track: "headshots", reward: 20 },
];

// 무기 스탯: 0. 설계/5. 아이템/총기류/*.md 그대로.
// 특수공격 쿨다운은 문서에 없어 각 무기 문서에 "설계 결정"으로 확정해 둔 값을 그대로 옮겼다.
//
// 특수공격 두 가지 방식:
// - instantShots: 그 자리에서 즉시 N발을 쏜다 (핸드건 5발, 점사소총 9발)
// - shotsBoosted + multiplier: 다음 N발에 데미지 배수 버프를 건다 (돌격소총, 스나이퍼)
//   excludeHeadshot이 true면 헤드샷에는 배수가 붙지 않는다 (스나이퍼)
//
// pelletsPerShot: 특수공격이 아니라 기본 사격 자체가 트리거 한 번(fireDelay 한 번)에
// 탄약을 그만큼씩 소모하며 여러 발을 동시에 쏜다 (스프레이 4발).
const DEFAULT_WEAPONS = {
  assaultRifle: {
    id: "assaultRifle",
    name: "돌격소총",
    slot: 1,
    maxAmmo: 60,
    reloadChunk: 20,
    reloadTime: 2.5,
    fireDelay: 0.25, // v0.3.0 이후 개선사항 — 0.5초에서 버프 (밸런스 결정)
    bodyDamage: 13,
    headDamage: 26,
    special: { shotsBoosted: 8, multiplier: 2, cooldown: 8 },
    zoomFov: 55, // 문서 미기재 — 조준 확정값 (CAMERA.fov 75˚ 기준)
  },
  burstRifle: {
    id: "burstRifle",
    name: "점사소총",
    slot: 1,
    maxAmmo: 27,
    reloadChunk: 9,
    reloadTime: 2.8,
    fireDelay: 0.255, // v0.3.0 이후 개선사항 — 0.4초에서 버프 (밸런스 결정)
    bodyDamage: 15,
    headDamage: 25,
    special: { instantShots: 9, cooldown: 7 },
    zoomFov: 50, // 문서 미기재 — 조준 확정값
    price: 30, // 0. 무기 개요.md — 보석 30개
  },
  sniper: {
    id: "sniper",
    name: "스나이퍼",
    slot: 1,
    maxAmmo: 16,
    reloadChunk: 4,
    reloadTime: 4.2,
    fireDelay: 1.5, // v0.3.0 이후 개선사항 — 0.9초에서 너프 (밸런스 결정)
    bodyDamage: 60,
    headDamage: 150,
    special: { shotsBoosted: 1, multiplier: 2, excludeHeadshot: true, cooldown: 10 },
    zoomFov: 20, // 문서 미기재 — 조준 확정값. 스코프 배율이 가장 강하다
    price: 65, // 0. 무기 개요.md — 보석 65개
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
    zoomFov: 60, // 문서 미기재 — 조준 확정값
  },
  spray: {
    id: "spray",
    name: "스프레이",
    slot: 2,
    maxAmmo: 60,
    reloadChunk: 20,
    reloadTime: 0.6,
    fireDelay: 0.78,
    pelletsPerShot: 4,
    bodyDamage: 8,
    headDamage: 15,
    price: 5, // 0. 무기 개요.md — 보석 5개
    // zoomFov 없음 — 0. 무기 개요.md "조준(스코프) 확정"에 2번 슬롯 중 핸드건만 조준 대상으로 명시.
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
    price: 200, // 0. 무기 개요.md — 보석 200개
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
    price: 10, // 0. 무기 개요.md — 보석 10개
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

// config.json 오버라이드 적용. 값이 있는 키만 기본값 위에 재귀적으로 덮어쓰고,
// 배열(COVER, SNIPER_MAP.cover, DAILY_QUESTS)은 오버라이드에 있으면 통째로 교체합니다.
function isPlainObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function mergeOverride(base, override) {
  if (override === undefined) return base;
  if (!isPlainObject(base) || !isPlainObject(override)) return override;
  const result = { ...base };
  for (const key of Object.keys(override)) {
    result[key] = mergeOverride(base[key], override[key]);
  }
  return result;
}

let overrides = {};
try {
  const res = await fetch(new URL("./config.json", import.meta.url));
  if (res.ok) overrides = await res.json();
} catch (err) {
  console.warn("config.json을 불러오지 못해 기본값을 그대로 씁니다.", err);
}

export const CAMERA = mergeOverride(DEFAULT_CAMERA, overrides.CAMERA);
export const CHARACTER = mergeOverride(DEFAULT_CHARACTER, overrides.CHARACTER);
export const MATCH = mergeOverride(DEFAULT_MATCH, overrides.MATCH);
export const MAP = mergeOverride(DEFAULT_MAP, overrides.MAP);
export const COVER = overrides.COVER ?? DEFAULT_COVER;
export const SNIPER_MAP = mergeOverride(DEFAULT_SNIPER_MAP, overrides.SNIPER_MAP);
export const BOT_DIFFICULTY = mergeOverride(DEFAULT_BOT_DIFFICULTY, overrides.BOT_DIFFICULTY);
export const LEVEL = mergeOverride(DEFAULT_LEVEL, overrides.LEVEL);
export const DAILY_QUESTS = overrides.DAILY_QUESTS ?? DEFAULT_DAILY_QUESTS;
export const WEAPONS = mergeOverride(DEFAULT_WEAPONS, overrides.WEAPONS);
