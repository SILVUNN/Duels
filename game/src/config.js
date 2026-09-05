// 설계 문서(0. 설계/)의 수치를 그대로 옮긴 값입니다. 이동속도·맵 크기 등은
// 문서에 별도 단위 환산이 없어 Three.js 월드 단위(1 unit)로 그대로 사용하고,
// 맵 크기를 그 스케일에 맞춰 잡았습니다.

export const CHARACTER = {
  maxHP: 200, // 1. 캐릭터.md
  moveSpeed: 100, // 1. 캐릭터.md (units/sec로 해석)
  eyeHeight: 6,
  radius: 1.6,
  jumpSpeed: 55,
  gravity: 220,
};

export const MATCH = {
  roundTimeLimit: 60, // 2. 게임 시스템.md — 라운드 제한시간 1분
  roundsToWinMatch: 3, // 2. 게임 시스템.md — 라운드 3승 선취
  roundTransitionTime: 3,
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

// 무기 스탯: 0. 설계/5. 아이템/총기류/*.md 그대로.
// fist(주먹)와 c4는 최상위 README의 "기본 무기(무료)" 목록에는 있으나
// 상세 스탯 문서가 없어 placeholder로 표시된 값입니다 — 설계 확정 후 교체 필요.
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
    special: { shotsBoosted: 8, multiplier: 2, cooldown: 8 }, // 쿨다운은 문서 미기재, 임의값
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
    special: { burstShots: 5, cooldown: 6 }, // 쿨다운은 문서 미기재, 임의값
  },
  fist: {
    id: "fist",
    name: "주먹",
    slot: 3,
    melee: true,
    range: 3.5,
    fireDelay: 0.6,
    bodyDamage: 25,
    headDamage: 25,
    placeholder: true, // 상세 스탯 문서 없음
  },
  c4: {
    id: "c4",
    name: "C4",
    slot: "utility",
    fuseTime: 3,
    explosionDamage: 100,
    explosionRadius: 10,
    cooldown: 15,
    placeholder: true, // 상세 스탯 문서 없음
  },
};
