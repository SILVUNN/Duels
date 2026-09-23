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
  // 문서 미기재 — 슬라이딩 설계 결정: 시작 순간 평속의 1.8배로 미끄러지다 0.55초에
  // 걸쳐 평속으로 잦아든다(선형 감쇠). 평속 28 units/sec 기준 평균 약 1.4배 속도로
  // 0.55초 동안 이동해 대략 21 units(≈5.9m) 정도를 미끄러진다 — "적당한 속도에 적당한
  // 길이"(사용자 확정)를 실제 FPS 슬라이딩과 비슷한 체감으로 잡은 값.
  slideSpeedMult: 1.8,
  slideDuration: 0.55,
};

const DEFAULT_MATCH = {
  roundTimeLimit: 60, // 2. 게임 시스템.md — 라운드 제한시간 1분
  roundsToWinMatch: 3, // 2. 게임 시스템.md — 라운드 3승 선취
  countdownTime: 10, // 라운드 시작 전 대기·무기 선택 시간 (2. 게임 시스템.md "라운드 시작 전 무기 선택")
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
    // 문서 "한번에 나오는 발의 수: 3발"을 진짜 점사(따따딱 3발 후 대기)로 구현한다 —
    // burstFireDelay가 점사 "안"의 발과 발 사이 간격(문서 그대로 0.255초), fireDelay는
    // 점사를 다 쏜 뒤 다음 점사까지의 대기시간(문서 미기재 — 설계 결정, 0.6초로 확정).
    burstCount: 3,
    burstFireDelay: 0.255, // v0.3.0 이후 개선사항 — 0.4초에서 버프 (밸런스 결정)
    fireDelay: 0.6, // 문서 미기재 — 점사 사이 대기시간 확정값 (설계 결정)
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
  rpg: {
    id: "rpg",
    name: "RPG",
    slot: 1,
    maxAmmo: 10,
    reloadChunk: 2,
    reloadTime: 2,
    fireDelay: 0.42,
    bodyDamage: 40,
    headDamage: 80,
    // 히트스캔이 아니라 실제로 날아가다 상대나 바닥에 닿으면 터지는 발사체다 — main.js의
    // fireRocket()/updateRockets()가 처리한다(수류탄과 같은 { throw: true } 경로를 쓰되,
    // 재장전은 일반 무기처럼 그대로 된다 — 수류탄의 throwable과 달리 projectile은 재장전
    // 로직에 영향을 주지 않는다). 직격(직격 판정 반경 안)이면 body/headDamage, 그 밖에도
    // explosionRadius 안이면 스플래시로 bodyDamage를 받는다(문서 미기재 — 설계 결정).
    projectile: true,
    explosionRadius: 6, // 문서 미기재 — 설계 결정
    rocketSpeed: 120, // 문서 미기재 — 설계 결정. 수류탄(70)보다 빠르고 거의 일직선으로 날아간다
    // 특수공격: "한발 대신 두발이 나간다(단, 데미지는 한발당 20데미지 적게)" — weapons.js의
    // doubleShotLeft가 다음 트리거 한 번에 한해 2발을 내보내고 damageFor() 결과에서
    // bodyDamageReduction/headDamageReduction만큼 뺀다.
    special: { doubleShotCount: 1, bodyDamageReduction: 20, headDamageReduction: 20, cooldown: 8 }, // 쿨다운 문서 미기재 — 설계 결정
    // 상대가 맞으면 뒤로 밀려난다(문서) — 정도는 문서 미기재라 설계 결정. main.js가 이
    // 값을 opponent.applyKnockback()에 그대로 넘긴다. 자기가 쏜 발에 안 맞는 건 전역
    // "프렌들리 파이어 없음" 규칙으로 이미 보장된다(2. 게임 시스템.md).
    knockback: 18,
    // 폭발 반경 안에 있으면(상대든 자기 자신이든) 공중으로 띄워졌다가 중력으로 떨어진다
    // (사용자 확인 완료 — 문서 미기재, 설계 결정). 자기 자신은 데미지는 안 받고 이 효과만
    // 받는다 — 무료 로켓 점프. CHARACTER.jumpSpeed(55)보다 약간 세게 잡았다.
    launchStrength: 70,
    zoomFov: 58, // 문서 미기재 — 조준 확정값. 정밀 조준용 무기가 아니라 약하게만 좁힌다
    price: 25, // 0. 무기 개요.md — 보석 25개
  },
  paintballGun: {
    id: "paintballGun",
    name: "페인트볼 건",
    slot: 1,
    maxAmmo: 48,
    reloadChunk: 12,
    reloadTime: 1.3,
    fireDelay: 0.75,
    bodyDamage: 30,
    headDamage: 40,
    special: { shotsBoosted: 1, multiplier: 3, cooldown: 12 }, // 쿨다운 문서 미기재 — 설계 결정
    zoomFov: 52, // 문서 미기재 — 조준 확정값
    price: 350, // 0. 무기 개요.md — 보석 350개
  },
  flamethrower: {
    id: "flamethrower",
    name: "화염방사기",
    slot: 1,
    // "총 화염:100"이 곧 maxAmmo다 — 탄창/예비탄약 구분이 없는 단일 자원이라 reloadChunk를
    // 안 둔다(그래서 resetAmmo가 시작부터 100 꽉 채운 채로 시작하고, 재장전 UI에도
    // "장전/예비"가 아니라 화염 수치 하나만 뜬다).
    maxAmmo: 100,
    fireDelay: 0.15, // 1화염의 딜레이
    bodyDamage: 10,
    headDamage: 10, // 문서에 헤드샷 구분이 없다 — 부위 무관 고정 10데미지(다른 총들과의 의도된 예외)
    // "화염을 발사하는 근접 무기"(사용자 확정, 문서 미기재) — 사거리 제한 없는 히트스캔이
    // 아니라 이 거리 안에서만 맞는다. def.melee는 아니다(탄약 소모·자동 회복은 그대로
    // 필요하다) — main.js의 hitscan(weapon.def.range)이 이 값을 그대로 사거리 상한으로 쓴다.
    // 최초 14 → "불이 너무 과하다"는 피드백에 8로 줄였는데, 이번엔 "너무 짧다"는 피드백을
    // 받았다. 실제 원인은 사거리가 아니라 화염 이펙트 원기둥의 방향이 거꾸로 돼 있어 넓은
    // 쪽이 카메라 바로 앞에 있었던 것(아래 flameStreamMesh 주석 참고) — 그건 따로 바로잡고,
    // 사거리는 주먹(7)보다 확실히 길게 느껴지되 다른 총들의 무제한 사거리보다는 짧은 12로
    // 다시 늘렸다.
    range: 12,
    // R키 수동 재장전이 없다(weapons.js의 def.autoRegen) — 안 쏘고 있으면 3초마다 10씩
    // 저절로 찬다("재장전 대기 시간(10화염):3초"를 그대로 회복 주기로 옮겼다).
    autoRegen: true,
    regenAmount: 10,
    regenInterval: 3,
    // 특수공격: "3초동안 죽지 않는다(HP 1 밑으로 안 깎임)". 쿨다운은 문서 미기재 — 설계 결정,
    // 3초 무적이 강력해 다른 특수공격보다 길게 잡았다.
    special: { invincibleDuration: 3, cooldown: 20 },
    // zoomFov 없음 — 근접 무기로 확정되면서 조준경 컨셉과 안 맞는다(0. 무기 개요.md
    // "조준(스코프) 확정"도 원거리 무기 기준이다).
    price: 300, // 0. 무기 개요.md — 보석 300개
    // "22시간 뒤 출시"(사용자 확정, 문서 미기재) — 구현 시각(2026-09-22 00:51 KST) 기준
    // 22시간 뒤인 2026-09-22 23:00 KST로 확정했다. 강력 총(releaseAt)과 같은 방식.
    releaseAt: "2026-09-22T23:00:00+09:00",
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
  strongGun: {
    id: "strongGun",
    name: "강력 총",
    slot: 2,
    maxAmmo: 4,
    reloadChunk: 1,
    reloadTime: 0.55,
    fireDelay: 0.6,
    bodyDamage: 50,
    headDamage: 100,
    price: 75, // 0. 무기 개요.md — 보석 75개
    // "3일 뒤 출시"(사용자 확정, 문서 미기재) — 구현일(2026-09-22) 기준 3일 뒤인 KST
    // 2026-09-25 자정으로 확정했다(일일 퀘스트 초기화와 같은 KST 자정 기준 관례를 따름).
    // 이 시각 전에는 상점에서 구매할 수 없고 남은 시간만 보여준다(src/profile.js의 isReleased).
    releaseAt: "2026-09-25T00:00:00+09:00",
    // zoomFov 없음 — 0. 무기 개요.md "조준(스코프) 확정"에 2번 슬롯 중 핸드건만 조준 대상으로 명시.
  },
  doubleHandgun: {
    id: "doubleHandgun",
    name: "더블 핸드건",
    slot: 2,
    maxAmmo: 100,
    reloadChunk: 50,
    reloadTime: 2,
    fireDelay: 0.14,
    bodyDamage: 6,
    headDamage: 10, // 문서 — "기존 3/5데미지는 핸드건 대비 가성비가 낮아 상향" 이라고 이미 확정돼 있다
    price: 40, // 0. 무기 개요.md — 보석 40개
    // "내일 10시 출시"(사용자 확정, 문서 미기재) — 지시 시각(2026-09-22 21:55 KST) 기준
    // 다음날 오전 10시인 2026-09-23 10:00 KST로 확정했다. 강력 총·화염방사기와 같은 방식.
    releaseAt: "2026-09-23T10:00:00+09:00",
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
