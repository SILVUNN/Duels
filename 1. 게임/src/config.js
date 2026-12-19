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

import { applyOverrides, setBalanceState } from "./balance.js";

// 문서 미기재 — 조준(스코프) 확정: 0. 설계/5. 아이템/총기류/0. 무기 개요.md 참고.
const DEFAULT_CAMERA = {
  fov: 75, // 조준하지 않을 때 기본 시야각
};

const DEFAULT_CHARACTER = {
  maxHP: 200, // 1. 캐릭터.md
  hpWarnAt: 100, // 사용자 확정 — "체력 100부터는 노란색, 50부터는 빨간색" (HUD의 체력 숫자·막대)
  hpDangerAt: 50,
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
  // 낫 특수공격("쳐다보는 방향으로 대쉬", 사용자 확정)의 수평 성분이 지속되는 시간 —
  // 슬라이딩(0.55초)보다 짧고 굵게 한 번에 훅 튀어나가는 느낌을 노렸다(설계 결정).
  // 밸런스 패치 v0.170.4(사용자 요청 — "낫을 쓸때 더 위로, 더 멀리") — 0.3초에서 늘렸다.
  dashDuration: 0.36,
};

const DEFAULT_MATCH = {
  roundTimeLimit: 60, // 2. 게임 시스템.md — 라운드 제한시간 1분
  roundsToWinMatch: 3, // 2. 게임 시스템.md — 라운드 3승 선취
  countdownTime: 10, // 라운드 시작 전 대기·무기 선택 시간 (2. 게임 시스템.md "라운드 시작 전 무기 선택")
  roundTransitionTime: 2.5,
  drawTransitionTime: 1, // 6. 맵/0. 기본 맵.md — 동률이면 "즉시 재시작"
  // 매치 전체 제한시간 10분 (사용자 확정 — "10분동안 승패가 안 갈라지면 자동으로 게임이
  // 끝나게 되고"). 무승부 라운드가 반복되면 3승이 안 나올 수 있어서 둔 상한이다 —
  // 이 시간이 지나면 라운드 점수가 앞선 쪽을 "우세"로 보고 매치를 끝낸다
  // (0. 설계/2. 게임 시스템.md "매치 제한시간과 무승부" 참고).
  matchTimeLimit: 600,
  // 랭크전(관리자의 봇 랭크 매치 포함)만은 20분이다(사용자 확정 — "랭크전은 더 긴 20분이 지나면 매치가 자동적으로
  // 끝난다"). 일반 매치와 맵 메이커 대전은 위의 10분이다.
  rankedMatchTimeLimit: 1200,
  // 두 팀이 이 시간(초) 안에 함께 전멸하면 그 라운드는 무승부다(사용자 확정 — "둘다 동시에 죽으면 무승부로
  // 뜨게, 단 오차범위는 0.001초"). 사람과 하는 매치는 서버 시각으로 잰다(2. 게임 시스템.md "동시 사망").
  simultaneousDeathWindow: 0.001,
  // 사람과 하는 매치에서 한 팀이 전멸한 뒤 라운드를 닫기 전에 기다리는 시간(초) — 거의 같은 순간에 죽은
  // 상대의 사망 소식이 네트워크를 건너올 틈이다. 이게 없으면 두 화면이 서로 "내가 먼저 죽었다"고 본다.
  deathSettleTime: 0.5,
  // 사람과 하는 매치에서 라운드 제한시간이 끝난 뒤 다른 사람들의 "그 순간의 체력" 보고를 기다리는 최대 시간(초) — 2. 게임 시스템.md
  // "시간 초과 판정". 화면마다 시계가 조금씩(대개 0.1초 안) 어긋나 있어 넉넉히 잡았다. 끝내 안 오면 무승부다.
  timeUpSettleTime: 3,
};

const DEFAULT_MAP = {
  halfWidth: 60,
  halfLength: 150,
  wallGapHalfWidth: 12, // 6. 맵/0. 기본 맵.md — "오로지 중앙으로만 지나갈 수 있다"
  wallThickness: 4,
  wallHeight: 30,
  // 투명 천장 높이(사용자 요청 — "천장을 좀만 더 높게"). 예전엔 담과 같은 30이라 로켓 점프(뜨는 힘 110 — 땅에서 머리가 약 34까지
  // 오른다)가 천장에 부딪혀 끊겼다. 40으로 올려 엄폐물 위에서 뛰어도 여유가 있게 했다(설계 결정 — 값은 사용자가 정하지 않았다).
  // 담(30)과 천장(40) 사이는 보이지 않는 벽이 막는다(map.js의 buildCeiling) — 담 위로 빠져나갈 틈이 없다.
  ceilingHeight: 40,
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

// 올라갈 수 있는 경사(계단형, 사용자 요청 — "올라갈 수 있는 경사를 추가해줘", 위치는
// "아니, 경사가 중앙에 있어야지"라는 피드백으로 중앙 통로(담 틈) 바로 옆으로 옮겼다).
// 한 칸 높이(stepRise)를 CHARACTER.stepHeight(1.5) 아래로 잡아 걸리지 않고 그냥 걸어서
// 오를 수 있다 — 위 COVER의 "올라설 수 있는 상자"(점프로 올라감)와 달리 뛸 필요가 없다는
// 게 차이점이다. x>0·z>0 한쪽만 적어 두고 COVER처럼 네 방향으로 뒤집어 중앙 통로 네
// 귀퉁이(담이 시작되는 지점 바로 옆)에 공평하게 둔다(map.js의 buildBasicMap). baseX는
// 계단 맨 아래(담 쪽) 바깥쪽 끝, 계단을 다 오르면 landingDepth만큼의 평평한 발판(높이
// steps×stepRise)이 통로 쪽(중앙)으로 이어진다 — 담 틈(x±12) 자체는 막지 않도록 landing이
// x=12보다 안쪽으로 들어가지 않게 잡았다.
const DEFAULT_RAMP = {
  baseX: 36,
  anchorZ: 8,
  steps: 5,
  stepRise: 1.4,
  stepRun: 2.4,
  width: 7,
  landingDepth: 6,
};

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

// 네온 맵(사용자 요청 — "맵도 추가해줘, 엄청 기깔나게"). 규칙은 저격 맵과 같은 "중앙을
// 막는 벽이 없는 탁 트인 구조"를 그대로 쓴다 — Bot의 길찾기(통로로 모이는 로직, bot.js의
// wallGapHalfWidth 판정)가 벽이 있는 맵(기본 맵)에만 필요해서, 벽 없는 구조를 재사용하면
// 새 길찾기 코드가 전혀 필요 없다. "기깔나게" 꾸미는 부분(네온 기둥 거리·발광 중앙선·
// 담 트림·떠다니는 보석 등대)은 숫자가 아니라 재질·조명이라 map.js의 buildNeonMap에 있다
// (0. 설계/6. 맵/2. 네온 맵.md 참고).
const DEFAULT_NEON_MAP = {
  halfWidth: 55,
  halfLength: 130,
  spawnZoneDepth: 20,
  cover: [
    { x: 20, z: 95, w: 14, h: 8, d: 8 },
    { x: 32, z: 55, w: 10, h: 12, d: 10 },
    { x: 14, z: 25, w: 18, h: 6, d: 8 },
    { x: 10, z: 8, w: 8, h: 10, d: 8 },
  ],
};

// 유니버스 맵(사용자 요청 — "맵도 1개 더 만들어줘. 이름은 유니버스", 0. 설계/6. 맵/3. 유니버스 맵.md).
// 우주에 떠 있는 정거장 갑판. 네온 맵처럼 가운데를 막는 벽이 없는 구조라 봇 길찾기를 그대로 쓴다.
// 담 대신 낮은 난간 + 투명한 역장(충돌은 다른 맵의 담과 같은 높이)이라 사방으로 우주가 보인다.
// 엄폐물은 스폰에서 가운데로 갈수록 낮은 것·높은 것이 번갈아 서는 다섯 종(대칭으로 20개).
const DEFAULT_UNIVERSE_MAP = {
  halfWidth: 60,
  halfLength: 140,
  spawnZoneDepth: 20,
  cover: [
    { x: 18, z: 104, w: 12, h: 6, d: 6 },
    { x: 36, z: 72, w: 8, h: 12, d: 8 },
    { x: 12, z: 50, w: 16, h: 5, d: 6 },
    { x: 42, z: 24, w: 10, h: 8, d: 10 },
    { x: 9, z: 14, w: 6, h: 10, d: 6 },
  ],
};

// 벚꽃 신사 맵(사용자 요청 — "맵도 1개 만들어줘", "둘다 엄청 고퀄하게", 0. 설계/6. 맵/4. 벚꽃 신사 맵.md).
// 해 질 녘 벚꽃이 흩날리는 신사 경내. 가운데 5층 목탑이 양쪽 스폰 사이의 시야를 가르고, 그 둘레를
// 본전·석등·울타리·벚나무·바위·돌담이 둘러싼다. 판정에 들어가는 상자는 전부 아래 표가 정한다 —
// quad는 x > 0 · z > 0 사분면 하나만 적고 네 방향으로 뒤집어 쓰며, axis는 z축 위(x = 0)에 있어
// 앞뒤로만 뒤집고, center는 한가운데 하나다. 높이 1.5(stepHeight) 이하는 걸어서 올라서는 단이다.
// 오로라 설원(사용자 요청 — "노래랑 맵 1개씩 더 추가해줘", 0. 설계/6. 맵/5. 오로라 설원 맵.md) — 일반 매치 전용 맵이다.
// 벚꽃 신사처럼 사분면 하나만 적고 네 방향으로 뒤집는다. 높이 1.5 이하는 걸어서 올라서는 단이다.
const DEFAULT_FROST_MAP = {
  halfWidth: 64,
  halfLength: 150,
  spawnZoneDepth: 20,
  center: [
    { kind: "towerBase", w: 18, h: 1.2, d: 18 }, // 통신탑 기단(올라선다)
    // 통신탑 — 담 높이(30)까지 막아 양쪽 스폰 사이의 시야를 가른다. 원통이라 상자 셋을 겹쳐 둥글게 맞춘다.
    { kind: "tower", w: 9.4, h: 28.8, d: 9.4, y: 1.2 },
    { kind: "tower", w: 12.6, h: 28.8, d: 5.2, y: 1.2 },
    { kind: "tower", w: 5.2, h: 28.8, d: 12.6, y: 1.2 },
  ],
  quad: [
    { kind: "crate", x: 11, z: 118, w: 6, h: 5, d: 6 }, // 스폰 앞 보급 상자
    { kind: "crate", x: 18, z: 112, w: 4.6, h: 3.2, d: 4.6 },
    { kind: "deck", x: 42, z: 96, w: 25, h: 1.1, d: 31 }, // 연구동 데크(올라선다)
    { kind: "module", x: 43, z: 96, w: 18, h: 8, d: 25, y: 1.1 }, // 연구동
    { kind: "barrier", x: 22, z: 84, w: 12, h: 3.6, d: 1.6 }, // 콘크리트 방벽
    { kind: "iceWall", x: 18, z: 66, w: 15, h: 4.2, d: 2.4 }, // 얼음 벽(낮은 엄폐)
    // 얼음 결정 무더기 — 아래는 넓고 위는 가운데 기둥만 남는다(tall이 보이는 높이).
    { kind: "spire", x: 50, z: 58, w: 7, h: 6, d: 7, tall: 13 },
    { kind: "spireCore", x: 50, z: 58, w: 3, h: 13, d: 3 },
    { kind: "spire", x: 9, z: 48, w: 5, h: 4.4, d: 5, tall: 9 },
    { kind: "spireCore", x: 9, z: 48, w: 2.2, h: 9, d: 2.2 },
    { kind: "snowBank", x: 34, z: 42, w: 11, h: 3, d: 4.4 }, // 눈 둔덕 — 보이는 눈이 판정보다 조금 크다(살짝 파묻힌다)
    { kind: "generator", x: 53, z: 26, w: 10, h: 6, d: 8 }, // 발전기
    { kind: "iceWall", x: 24, z: 22, w: 2.4, h: 4.2, d: 13 },
    { kind: "crate", x: 42, z: 12, w: 5, h: 4, d: 5 },
  ],
};

// 항구 야적장(사용자 요청 — "맵의 크기가 크고, 장애물이 많은 맵 만들어줘", 0. 설계/6. 맵/7. 항구 야적장 맵.md) — 일반 매치 전용 맵이다.
// 비 오는 컨테이너 항구. 오로라 설원의 약 2배 넓이(200 × 400)에 판정 상자 93개를 둔다. 사분면 하나만 적고 네 방향으로
// 뒤집으며(quad), axis는 z축 위(x = 0)에 있어 앞뒤로만 뒤집고, center는 한가운데 하나다. 컨테이너 한 단은 9.2 × 9.8 × 23
// (키 6.8인 사람 기준으로 20피트 컨테이너), tiers는 쌓은 단 수다. 사람이 올라설 수 있는 높이(1.5) 넘는 것만 둔다.
const HARBOR_CONTAINER = { width: 9.2, height: 9.8, length: 23 };
const DEFAULT_HARBOR_MAP = {
  halfWidth: 100,
  halfLength: 200,
  spawnZoneDepth: 22,
  center: [
    { kind: "stack", w: 23, h: 29.4, d: 9.2, tiers: 3 }, // 한가운데 3단 — 가로로 누워 양쪽 스폰 사이의 시야를 가른다
  ],
  axis: [
    { kind: "stack", z: 104, w: 23, h: 9.8, d: 9.2, tiers: 1 }, // 가운데 길을 막아 돌아가게 한다
    { kind: "jersey", z: 42, w: 12, h: 3.6, d: 2 },
  ],
  quad: [
    { kind: "jersey", x: 16, z: 162, w: 12, h: 3.6, d: 2 }, // 스폰 앞 방호벽
    { kind: "crates", x: 42, z: 166, w: 6, h: 4.2, d: 6 },
    { kind: "stack", x: 74, z: 160, w: 23, h: 9.8, d: 9.2, tiers: 1 },
    { kind: "stack", x: 14, z: 146, w: 9.2, h: 19.6, d: 23, tiers: 2 }, // 스폰 옆자리(x ±12)에서 상대 스폰까지 곧게 뚫린 줄을 막는다(점검해 보니 열려 있었다)
    { kind: "stack", x: 24, z: 134, w: 9.2, h: 19.6, d: 23, tiers: 2 },
    { kind: "stack", x: 52, z: 140, w: 9.2, h: 9.8, d: 23, tiers: 1 },
    { kind: "drums", x: 68, z: 124, w: 5.2, h: 3.4, d: 5.2 },
    { kind: "stack", x: 86, z: 132, w: 23, h: 9.8, d: 9.2, tiers: 1 },
    { kind: "forklift", x: 36, z: 104, w: 5, h: 5.6, d: 9 },
    { kind: "stack", x: 62, z: 100, w: 9.2, h: 29.4, d: 23, tiers: 3 }, // 3단 탑
    { kind: "jersey", x: 86, z: 102, w: 2, h: 3.6, d: 14 },
    { kind: "stack", x: 28, z: 74, w: 23, h: 9.8, d: 9.2, tiers: 1 },
    { kind: "reel", x: 52, z: 80, w: 7, h: 6.4, d: 7 }, // 케이블 릴
    { kind: "stack", x: 82, z: 70, w: 9.2, h: 19.6, d: 23, tiers: 2 },
    { kind: "crates", x: 10, z: 56, w: 5, h: 4.2, d: 5 },
    { kind: "crates", x: 15.5, z: 60, w: 3.6, h: 2.8, d: 3.6 },
    { kind: "stack", x: 40, z: 40, w: 9.2, h: 9.8, d: 23, tiers: 1 },
    { kind: "jersey", x: 62, z: 46, w: 12, h: 3.6, d: 2 },
    { kind: "drums", x: 90, z: 36, w: 5.2, h: 3.4, d: 5.2 },
    { kind: "craneLeg", x: 48, z: 12, w: 4.4, h: 30, d: 4.4 }, // 한가운데를 넘어가는 크레인의 다리
    { kind: "crates", x: 22, z: 18, w: 6, h: 4.2, d: 6 },
    { kind: "stack", x: 80, z: 14, w: 9.2, h: 9.8, d: 23, tiers: 1 },
  ],
};

// 바람의 평원(사용자 요청 — "엄청 넓은 맵도 만들어줘", 0. 설계/6. 맵/8. 바람의 평원 맵.md) — 일반 매치 전용 맵이다.
// 해 질 녘 고원 초원. 가장 넓은 맵이다 — 340 × 480(항구 야적장 200 × 400의 2배 넓이). 넓게 트인 들판이라 멀리서 서로 보이는 만큼
// 엄폐를 고르게 흩뿌렸다: 한가운데 선돌 원(헨지) · 양쪽을 가로지르는 무너진 돌 수로(아래 아치로 지나가고, 위에 올라설 수 있다) ·
// 풍차 · 무너진 망루 · 허물어진 담 · 낮은 돌담 · 나무 울타리 · 건초 · 수레 · 바위 · 참나무. 사분면 하나만 적고 네 방향으로
// 뒤집는다(quad), axis는 z축 위(x = 0)에서 앞뒤로만, center는 한가운데 하나. y가 있으면 그 높이부터 쌓는다(수로 윗길).
const DEFAULT_PLAINS_MAP = {
  halfWidth: 170,
  halfLength: 240,
  spawnZoneDepth: 24,
  center: [
    { kind: "altar", w: 7, h: 1.8, d: 4.4 }, // 선돌 원 한가운데 제단(낮다 — 뛰어넘는다)
  ],
  axis: [
    { kind: "rubble", z: 96, w: 16, h: 7, d: 7 }, // 수로가 무너진 자리 — 가운데 길의 양 끝 스폰이 서로 곧게 보이지 않게 막는다
    { kind: "hayStack", z: 146, w: 8, h: 4.6, d: 4 },
    { kind: "wall", z: 56, w: 16, h: 2.6, d: 1.6 },
  ],
  quad: [
    { kind: "ruinWall", x: 18, z: 188, w: 14, h: 8, d: 2.2 }, // 스폰 앞 허물어진 담
    { kind: "hayStack", x: 50, z: 204, w: 8, h: 4.6, d: 4 },
    { kind: "tower", x: 100, z: 198, w: 12, h: 16, d: 12 }, // 무너진 망루
    { kind: "boulder", x: 146, z: 212, w: 8, h: 5, d: 7 },
    { kind: "fence", x: 132, z: 176, w: 20, h: 2.2, d: 0.6 },
    { kind: "cart", x: 34, z: 168, w: 4, h: 3.4, d: 7 },
    { kind: "windmill", x: 66, z: 160, w: 8, h: 22, d: 8 },
    { kind: "hay", x: 88, z: 172, w: 4.6, h: 3.4, d: 3.4 },
    { kind: "wall", x: 112, z: 150, w: 1.6, h: 2.6, d: 24 },
    { kind: "boulder", x: 154, z: 140, w: 9, h: 6, d: 8 },
    { kind: "tree", x: 88, z: 128, w: 2.4, h: 14, d: 2.4 },
    { kind: "tree", x: 26, z: 128, w: 2.4, h: 14, d: 2.4 },
    { kind: "hay", x: 46, z: 136, w: 4.6, h: 3.4, d: 3.4 },
    { kind: "menhir", x: 130, z: 118, w: 3.2, h: 10, d: 2.6 }, // 들판에 홀로 선 선돌
    // 돌 수로 — 기둥 다섯 위에 윗길(16 ~ 19). 기둥 사이 아치 밑으로 지나가고, 로켓 점프 · 스프링으로 윗길에 올라선다.
    { kind: "aqPier", x: 36, z: 92, w: 5, h: 16, d: 5 },
    { kind: "aqPier", x: 66, z: 92, w: 5, h: 16, d: 5 },
    { kind: "aqPier", x: 96, z: 92, w: 5, h: 16, d: 5 },
    { kind: "aqPier", x: 126, z: 92, w: 5, h: 16, d: 5 },
    { kind: "aqPier", x: 156, z: 92, w: 5, h: 16, d: 5 },
    { kind: "aqDeck", x: 96, y: 16, z: 92, w: 128, h: 3, d: 6 },
    { kind: "rubble", x: 20, z: 98, w: 8, h: 3.2, d: 6 }, // 무너져 떨어진 수로 조각
    { kind: "hayStack", x: 58, z: 66, w: 8, h: 4.6, d: 4 },
    { kind: "boulder", x: 104, z: 60, w: 8, h: 5, d: 7 },
    { kind: "fence", x: 146, z: 70, w: 0.6, h: 2.2, d: 20 },
    { kind: "cart", x: 40, z: 56, w: 4, h: 3.4, d: 7 },
    { kind: "wall", x: 64, z: 38, w: 20, h: 2.6, d: 1.6 },
    { kind: "tower", x: 124, z: 28, w: 12, h: 16, d: 12 },
    { kind: "windmill", x: 158, z: 24, w: 8, h: 22, d: 8 },
    { kind: "hay", x: 92, z: 14, w: 4.6, h: 3.4, d: 3.4 },
    // 한가운데 선돌 원(반지름 22, 여덟 개) — 사분면마다 둘(22.5° · 67.5°)씩.
    { kind: "menhir", x: 20.3, z: 8.4, w: 3.2, h: 10, d: 2.6 },
    { kind: "menhir", x: 8.4, z: 20.3, w: 2.6, h: 10, d: 3.2 },
  ],
};

const DEFAULT_SAKURA_MAP = {
  halfWidth: 62,
  halfLength: 150,
  spawnZoneDepth: 20,
  center: [
    { kind: "pagodaBase", w: 26, h: 1.2, d: 26 }, // 탑 기단(올라선다)
    { kind: "pagoda", w: 14, h: 20, d: 14 }, // 5층 목탑 아래 세 층
    { kind: "pagodaTop", y: 20, w: 10, h: 10, d: 10 }, // 위 두 층 — 담 높이(30)까지 막는다
  ],
  quad: [
    { kind: "toriiPillar", x: 9, z: 122, w: 2.2, h: 18, d: 2.2 }, // 스폰 앞 도리이 기둥
    { kind: "lantern", x: 7.5, z: 104, w: 2.6, h: 5.6, d: 2.6 }, // 석등
    { kind: "lantern", x: 7.5, z: 82, w: 2.6, h: 5.6, d: 2.6 },
    { kind: "hallDeck", x: 40, z: 92, w: 24, h: 1.1, d: 28 }, // 본전 툇마루(올라선다)
    { kind: "hall", x: 40, z: 92, w: 18, h: 9, d: 22 }, // 본전 — 앞면(긴 쪽)이 참배길(x = 0)을 본다
    { kind: "fence", x: 22, z: 66, w: 14, h: 3.6, d: 1.6 }, // 나무 울타리(낮은 엄폐)
    { kind: "tree", x: 18, z: 48, w: 2.2, h: 10, d: 2.2 }, // 벚나무 줄기
    { kind: "tree", x: 52, z: 38, w: 2.2, h: 10, d: 2.2 },
    { kind: "rock", x: 30, z: 26, w: 9, h: 5, d: 7 }, // 정원 바위
    { kind: "wall", x: 49, z: 62, w: 4, h: 8, d: 16 }, // 돌담
    { kind: "burner", x: 13, z: 17, w: 3.4, h: 4.2, d: 3.4 }, // 청동 향로
  ],
  axis: [
    { kind: "offering", x: 0, z: 108, w: 5, h: 2.4, d: 2.6 }, // 참배길 가운데 새전함(낮은 엄폐)
  ],
  // 얕은 연못(걸어 들어갈 수 있다 — 발목 깊이). 판정 없음, 보이는 것만.
  ponds: [{ x: 44, z: 0, w: 16, d: 38 }],
};

// 봇 난이도 — 0. 설계/2. 게임 시스템.md "봇 AI"가 원본이다.
// 앞의 네 값(fireInterval/hitChance/headshotChance/moveSpeedMult)은 예전부터 있던 것이고,
// 뒤의 값들은 "봇을 더 똑똑하게"(사용자 요청)로 더한 행동 조절값이다:
//   reaction        시야가 트인 뒤 첫 발까지 기다리는 시간(초) — 즉사 반응을 막는다
//   aimSettle       조준이 자리 잡는 시간(초) — 그동안 명중률이 40%에서 100%까지 오른다
//   strafe          교전 중 좌우로 움직이는 비율(이동 속도 대비 0~1)
//   preferredRange  유지하려는 거리(m) — 이보다 멀면 붙고 가까우면 물러난다
//   magazine        한 탄창에 쏘는 발수 — 비우면 reload초 동안 못 쏜다
//   reload          재장전 시간(초) — 이 동안 엄폐물 뒤로 피한다
//   coverHp         이 체력 아래로 떨어지면 잠깐 엄폐해 숨을 돌린다
const DEFAULT_BOT_DIFFICULTY = {
  easy: {
    fireInterval: 0.9, hitChance: 0.3, headshotChance: 0.08, moveSpeedMult: 0.55,
    reaction: 0.45, aimSettle: 1.2, strafe: 0.25, preferredRange: 22,
    magazine: 8, reload: 2.4, coverHp: 25,
  },
  normal: {
    fireInterval: 0.6, hitChance: 0.5, headshotChance: 0.15, moveSpeedMult: 0.75,
    reaction: 0.3, aimSettle: 0.8, strafe: 0.55, preferredRange: 18,
    magazine: 12, reload: 2.0, coverHp: 35,
  },
  hard: {
    fireInterval: 0.4, hitChance: 0.7, headshotChance: 0.25, moveSpeedMult: 0.95,
    reaction: 0.18, aimSettle: 0.5, strafe: 0.85, preferredRange: 14,
    magazine: 16, reload: 1.6, coverHp: 45,
  },
};

// 레벨업 필요 경험치 = 현재 레벨 × 10 — 3. 레벨 시스템.md 그대로.
// gemsPerLevelUp: 레벨업마다 지급하는 보석 — 문서 미기재, 이번에 확정한 값 (설계 결정).
//
// 경험치는 "이겼나/졌나"가 아니라 **성과**로 받는다(사용자 확정 — "이제부터 받는 EXP는
// 게임의 성과에 따라 받는다"). 예전엔 승리 50 / 패배 25 둘뿐이었다.
// matchExp 키는 `내 라운드 점수:상대 라운드 점수`다 — 매치는 3승 선취라 이 여섯 가지로
// 끝난다. 0. 설계/3. 레벨 시스템.md "경험치 획득"의 표와 같은 값이어야 한다.
// 이 표는 일반 매치·관리자 연습에만 쓴다 — 랭크전은 경험치가 없다(사용자 확정 — "랭크를 할때엔
// 경험치를 주지 않는다", profile.js의 addMatchResult).
const DEFAULT_LEVEL = {
  expPerLevelStep: 10,
  matchExp: {
    "3:0": 100, // 완승
    "3:1": 75,
    "3:2": 50,
    "2:3": 35,
    "1:3": 20,
    "0:3": 10, // 완패
  },
  // 10분 제한시간으로 끝난 매치(또는 누군가 퇴장해 중단된 매치) — 라운드 점수가 앞선 쪽이
  // aheadExp, 뒤진 쪽이 behindExp다. 완전 동점이면 양쪽 다 aheadExp를 받는다(사용자 확정).
  drawAheadExp: 25,
  drawBehindExp: 10,
  // 2v2/3v3 전용 가산 (사용자 확정) — 처치 1회당 +5, 사망 1회당 -5. 1v1·연습 모드에는
  // 적용하지 않는다. 다 더하고 뺀 뒤에도 minMatchExp 아래로는 내려가지 않는다.
  killExp: 5,
  deathExp: 5,
  minMatchExp: 10,
  // 연승(사용자 요청 — "2연승부터 표시되고, 추가로 +1연승당 +5 경험치를 줘. 그니까 2연승: +5 경험치, 3연승: +10 경험치 ...",
  // 0. 설계/3. 레벨 시스템.md "연승") — N연승을 한 판의 보너스는 (N - 1) × winStreakExp. 랭크전 · 일반 매치 승리가 모두
  // 연승을 잇지만, 보너스 경험치는 일반 매치에서만 준다(사용자 확정 — 랭크전은 경험치가 없다는 규칙을 지킨다).
  // winStreakShowFrom: 프로필 · 결과창에 연승을 보이기 시작하는 수.
  winStreakExp: 5,
  winStreakShowFrom: 2,
  gemsPerLevelUp: 1,
};

// 문서 미기재 — 0. 설계/7. 경제 시스템.md에 확정해 옮긴 값. 매일 초기화되는 퀘스트
// 목록(목표/보상)이다. 신규 유저 시작 보석(0개, 사용자 확정 — 원래 50개였다)은 계정 생성
// 시 서버가 지급하는 값이라 클라이언트가 아니라 `3. 서버/server.py`의 STARTING_GEMS에 있다.
const DEFAULT_DAILY_QUESTS = [
  { id: "play3", label: "매치 3회 플레이", goal: 3, track: "matches", reward: 1 },
  { id: "win1", label: "매치 1회 승리", goal: 1, track: "wins", reward: 1 },
  { id: "headshot5", label: "헤드샷 5회", goal: 5, track: "headshots", reward: 1 },
];

// 문서 미기재 — 0. 설계/7. 경제 시스템.md "무기 퀘스트"에 확정해 옮긴 값(사용자 확정).
// 일일 퀘스트와 별개로 2일마다 무기 2종을 무작위로 뽑아 그 무기로 킬을 쌓으면 4단계로
// 보상을 받는다. 한 번에 한 단계씩만 보여준다 — 실제 선택/진행도 로직은 profile.js.
// 보상은 1 / 2 / 3 / 5다(사용자 확정 — 2026-10, 예전 1 / 5 / 10 / 25에서 낮춤).
const DEFAULT_WEAPON_QUEST_CYCLE_DAYS = 2;
const DEFAULT_WEAPON_QUEST_TIERS = [
  { goal: 5, reward: 1 },
  { goal: 10, reward: 2 },
  { goal: 25, reward: 3 },
  { goal: 50, reward: 5 },
];

// 문서에 없던 스킨 시스템 — 사용자 요청으로 이번에 새로 만들며 확정한 값(설계 결정).
// 무기 자체와 완전히 분리된 코스메틱 아이템이라 사더라도 스탯(데미지·사거리 등)은 전혀
// 안 바뀌고 1인칭 모델 생김새만 바뀐다. 별도의 "스킨 상점" 화면에서 구매하며(무기 상점과
// 분리 — 사용자 확정), weaponId로 어느 무기의 스킨인지 표시해 다른 무기에도 나중에 스킨을
// 추가할 수 있게 해 둔다. price는 무기 상점 가격대(5~500)와 비슷한 선에서 코스메틱이라는
// 성격에 맞춰 다소 높게 잡았다.
// 스킨 희귀도(사용자 확정, 0. 설계/7. 경제 시스템.md "스킨 희귀도"). 판정·스탯과는 무관하다. 화면에 보이는 등급 이름은
// language.js의 skinRarities, 색은 style.css의 data-rarity가 맡는다. price는 예전엔 상점 가격이었는데, 상점에서 스킨을
// 팔지 않게 되며(사용자 요청 — "스킨을 상점에서 보석으로 살수 있는걸 삭제해줘") 지금은 룰렛 · 패스에서 그 등급을 다 가졌을 때
// 대신 주는 보석 값으로만 쓴다.
const DEFAULT_SKIN_RARITIES = {
  rare: { name: "희귀", price: 40 },
  superRare: { name: "초희귀", price: 60 },
  heroic: { name: "영웅", price: 100 },
  divine: { name: "신성", price: 150 },
  legendary: { name: "레전드", price: 200 },
  // 얼티밋(사용자 요청 — "레전드 위에는 얼티밋이라는 스킨 등급을 만들고, 이 스킨 등급은 일반적으로는 얻을수 없고, 그 룰렛에 스킨
  // 그게 나오면 0.1%의 확률로 나올수 있어"). 상점에서 팔지 않으므로 price가 없다 — 룰렛의 등급 룰렛으로만 나온다.
  // rouletteGems: 얼티밋 스킨을 이미 다 가진 계정이 또 얼티밋에 걸렸을 때 대신 받는 보석(설계 결정 — 레전드 값의 2.5배).
  ultimate: { name: "얼티밋", price: null, rouletteGems: 500 },
};

const DEFAULT_SKINS = [
  { id: "karambit", weaponId: "knife", name: "카람빗", rarity: "rare" },
  { id: "ak47", weaponId: "assaultRifle", name: "AK47", rarity: "rare" },
  { id: "voidRifle", weaponId: "assaultRifle", name: "공허 돌격소총", rarity: "heroic" },
  { id: "akat", weaponId: "assaultRifle", name: "에이캇 돌격소총", rarity: "divine" },
  { id: "dualWaterGun", weaponId: "doubleHandgun", name: "더블 물총", rarity: "heroic" },
  { id: "dualEnergyPistol", weaponId: "doubleHandgun", name: "에너지 피스톨", rarity: "divine" },
  { id: "smokeLauncher", weaponId: "flamethrower", name: "연기 발사기", rarity: "heroic" },
  { id: "waterBalloon", weaponId: "grenade", name: "물폭탄", rarity: "rare" },
  { id: "calculator", weaponId: "medkit", name: "계산기", rarity: "heroic" },
  { id: "voidMedkit", weaponId: "medkit", name: "공허 메디킷", rarity: "divine" }, // 사용자 요청 — 레전드에서 내렸다. 전용 동작은 그대로다
  { id: "computerMedkit", weaponId: "medkit", name: "컴퓨터", rarity: "divine" },
  { id: "meowMedkit", weaponId: "medkit", name: "미야옹", rarity: "divine" },
  { id: "angelBow", weaponId: "bow", name: "천사의 보우", rarity: "legendary" },
  { id: "speakerphone", weaponId: "warhorn", name: "스피커폰", rarity: "superRare" },
  { id: "beastHorn", weaponId: "warhorn", name: "뿔", rarity: "superRare" },
  { id: "energyDrink", weaponId: "warhorn", name: "에너지 드링크", rarity: "heroic" },
  { id: "pixelSniper", weaponId: "sniper", name: "픽셀 스나이퍼", rarity: "heroic" },
  { id: "candyLauncher", weaponId: "paintballGun", name: "캔디 발사기", rarity: "heroic" },
  { id: "pixelPaintball", weaponId: "paintballGun", name: "픽셀 페인트볼 건", rarity: "divine" },
  { id: "neonKnife", weaponId: "knife", name: "네온 칼", rarity: "heroic" },
  { id: "slimeMachine", weaponId: "minigun", name: "슬라임 머신", rarity: "superRare" },
  { id: "cyberMinigun", weaponId: "minigun", name: "사이버 미니건", rarity: "heroic" },
  { id: "bubbleCannon", weaponId: "shotgun", name: "버블건 대포", rarity: "superRare" },
  { id: "voidShotgun", weaponId: "shotgun", name: "공허 산탄총", rarity: "heroic" },
  { id: "retroStrongGun", weaponId: "strongGun", name: "레트로 강력총", rarity: "rare" }, // 사용자 요청 — 신성에서 내렸다
  { id: "cannonLauncher", weaponId: "strongGun", name: "대포 발사기", rarity: "superRare" },
  { id: "crystalStrongGun", weaponId: "strongGun", name: "크리스탈 강력 총", rarity: "divine" },
  // 핸드건의 공허 스킨 — 더블 핸드건에도 같은 이름(voidHandgun, 신성)이 있어서 id만 달리했다. 상점은 무기별로 묶어 보여 주므로 이름이 겹쳐도 헷갈리지 않는다.
  { id: "voidPistol", weaponId: "handgun", name: "공허 핸드건", rarity: "heroic" },
  { id: "pixelGrenade", weaponId: "grenade", name: "픽셀 수류탄", rarity: "superRare" },
  { id: "retroRpg", weaponId: "rpg", name: "레트로 RPG", rarity: "rare" },
  { id: "pixelSpray", weaponId: "spray", name: "픽셀 스프레이", rarity: "heroic" },
  { id: "voidLauncher", weaponId: "rpg", name: "공허 런처", rarity: "legendary" },
  { id: "pixelRpg", weaponId: "rpg", name: "픽셀 RPG", rarity: "superRare" },
  { id: "angelRpg", weaponId: "rpg", name: "천사 RPG", rarity: "legendary" },
  { id: "voidScythe", weaponId: "scythe", name: "공허의 낫", rarity: "superRare" },
  { id: "reaperScythe", weaponId: "scythe", name: "사신의 낫", rarity: "legendary" },
  { id: "pixelScythe", weaponId: "scythe", name: "픽셀 낫", rarity: "superRare" },
  { id: "cyberScythe", weaponId: "scythe", name: "사이버 낫", rarity: "divine" },
  { id: "voidKnife", weaponId: "knife", name: "공허 칼", rarity: "heroic" },
  { id: "balisong", weaponId: "knife", name: "발리송", rarity: "divine" },
  { id: "crystalKnife", weaponId: "knife", name: "크리스탈 칼", rarity: "divine" },
  { id: "retroBurstRifle", weaponId: "burstRifle", name: "레트로 점사소총", rarity: "rare" },
  { id: "auroraBurstRifle", weaponId: "burstRifle", name: "오로라 점사소총", rarity: "heroic" },
  { id: "voidSniper", weaponId: "sniper", name: "공허 스나이퍼", rarity: "divine" },
  { id: "retroSniper", weaponId: "sniper", name: "레트로 스나이퍼", rarity: "rare" },
  { id: "energySniper", weaponId: "sniper", name: "에너지 스나이퍼", rarity: "divine" },
  { id: "demonBow", weaponId: "bow", name: "악마 보우", rarity: "legendary" },
  { id: "pixelBow", weaponId: "bow", name: "픽셀 활", rarity: "heroic" },
  { id: "pixelFlamethrower", weaponId: "flamethrower", name: "픽셀 화염방사기", rarity: "heroic" },
  { id: "demonSpray", weaponId: "spray", name: "악마 스프레이", rarity: "legendary" },
  { id: "voidSpray", weaponId: "spray", name: "공허 스프레이", rarity: "divine" },
  { id: "cyberSpray", weaponId: "spray", name: "사이버 스프레이", rarity: "divine" },
  { id: "energyGrenade", weaponId: "grenade", name: "에너지 수류탄", rarity: "heroic" },
  { id: "retroHandgun", weaponId: "handgun", name: "레트로 핸드건", rarity: "rare" },
  { id: "voidFlamethrower", weaponId: "flamethrower", name: "공허 방사기", rarity: "divine" },
  { id: "demonPaintball", weaponId: "paintballGun", name: "악마 페인트볼 건", rarity: "legendary" },
  { id: "voidBurstRifle", weaponId: "burstRifle", name: "공허 점사소총", rarity: "heroic" },
  { id: "cyberShotgun", weaponId: "shotgun", name: "사이버 산탄총", rarity: "heroic" },
  { id: "auroraBow", weaponId: "bow", name: "오로라 보우", rarity: "divine" },
  { id: "voidSpring", weaponId: "spring", name: "공허 스프링", rarity: "heroic" },
  { id: "retroBomb", weaponId: "c4", name: "레트로 C4", rarity: "rare" },
  { id: "crystalMinigun", weaponId: "minigun", name: "크리스탈 미니건", rarity: "legendary" },
  { id: "crystalBurstRifle", weaponId: "burstRifle", name: "크리스탈 점사소총", rarity: "divine" },
  { id: "crystalBow", weaponId: "bow", name: "크리스탈 활", rarity: "divine" },
  { id: "crystalBombLauncher", weaponId: "bombLauncher", name: "크리스탈 폭탄 런처", rarity: "legendary" },
  { id: "energyLauncher", weaponId: "bombLauncher", name: "에너지 런처", rarity: "divine" },
  { id: "crystalGrenade", weaponId: "grenade", name: "크리스탈 수류탄", rarity: "divine" },
  { id: "candySpring", weaponId: "spring", name: "캔디 스프링", rarity: "superRare" },
  { id: "jumpBooster", weaponId: "spring", name: "점프 부스터", rarity: "superRare" },
  { id: "pixelSpring", weaponId: "spring", name: "픽셀 스프링", rarity: "superRare" },
  { id: "voidHandgun", weaponId: "doubleHandgun", name: "공허 핸드건", rarity: "divine" },
  { id: "angelPistol", weaponId: "doubleHandgun", name: "천사 피스톨", rarity: "legendary" },
  { id: "dragonSniper", weaponId: "sniper", name: "드래곤 스나이퍼", rarity: "legendary" },
  // 공허 런처는 이미 RPG 스킨 이름이라 "공허 폭탄 런처"로 지었다. 등급은 정해 주지 않아 다른 공허 무기 스킨(영웅)과 픽셀 RPG(초희귀)에 맞췄다.
  { id: "voidBombLauncher", weaponId: "bombLauncher", name: "공허 폭탄 런처", rarity: "heroic" },
  { id: "retroBombLauncher", weaponId: "bombLauncher", name: "레트로 폭탄 런처", rarity: "rare" },
  { id: "pixelLauncher", weaponId: "bombLauncher", name: "픽셀 런처", rarity: "superRare" },
  { id: "pixelBombLauncher", weaponId: "bombLauncher", name: "코인 런처", rarity: "legendary" },
  { id: "voidBomb", weaponId: "c4", name: "공허 폭발", rarity: "heroic" },
  { id: "pixelBomb", weaponId: "c4", name: "픽셀 C4", rarity: "heroic" },
  { id: "cyberBomb", weaponId: "c4", name: "사이버 C4", rarity: "divine" },
  { id: "pixelHandgun", weaponId: "handgun", name: "픽셀 핸드건", rarity: "heroic" },
  { id: "cyberHandgun", weaponId: "handgun", name: "사이버 핸드건", rarity: "superRare" },
  { id: "voidGrenade", weaponId: "grenade", name: "공허 수류탄", rarity: "divine" },
  // 사용자 요청 — "크리스탈 스프링 신성, 크리스탈 낫 레전드, 사이버 강력총 영웅, 레트로 미니건은 희긔, 픽셀 더블 핸드건은 영웅".
  { id: "crystalSpring", weaponId: "spring", name: "크리스탈 스프링", rarity: "divine" },
  { id: "crystalScythe", weaponId: "scythe", name: "크리스탈 낫", rarity: "legendary" },
  { id: "cyberStrongGun", weaponId: "strongGun", name: "사이버 강력총", rarity: "heroic" },
  { id: "retroMinigun", weaponId: "minigun", name: "레트로 미니건", rarity: "rare" },
  { id: "pixelDoubleHandgun", weaponId: "doubleHandgun", name: "픽셀 더블 핸드건", rarity: "heroic" },
  // 스토퍼 스킨(사용자 요청 — "공허 스토퍼랑 (영웅) 레전드 스토퍼 스킨 만들어줘"). 레전드는 이름을 정해 주지 않아 "드래곤 스토퍼"로
  // 지었다(설계 결정 — 올가미 고리가 제 꼬리를 문 용). 스킨 뽑기(기본 스킨 구역)에서 나온다(사용자 요청 — "뽑기에 추가하고"). 스토퍼가
  // 정식 출시 전(adminOnly)인 동안 룰렛 · 패스에서는 나오지 않고(skinObtainable), 관리자는 뽑지 않아도 장착해 볼 수 있다.
  { id: "voidStopper", weaponId: "stopper", name: "공허 스토퍼", rarity: "heroic" },
  { id: "dragonStopper", weaponId: "stopper", name: "드래곤 스토퍼", rarity: "legendary" },
  // 사용자 요청 — "얼티밋 스킨으로는 얼티밋 칼 스킨을 레전드 스킨보다 훨씬 고퀄하고, 세련되게". 뒤에 "이름을 달빛 칼로 바꿔줘" —
  // id는 이미 받은 사람의 저장 때문에 처음 이름(ultimateKnife) 그대로다.
  { id: "ultimateKnife", weaponId: "knife", name: "달빛 칼", rarity: "ultimate", drawZone: "moon" }, // drawZone — 그 뽑기 구역의 얼티밋에 든다
  // 두 번째 얼티밋(사용자 요청 — "2번째 얼티밋 스킨을 만들건데, 이번에는 스나이퍼, 이름은 얼티밋 스나이퍼") — 빛을 가르는 프리즘. 룰렛의
  // 얼티밋(0.1%)과 달빛 뽑기의 얼티밋(0.1%, 달빛 칼과 반씩)에서 나온다(사용자 요청 — "달빛 뽑기에도 얼티밋 스나이퍼 넣어줘").
  { id: "ultimateSniper", weaponId: "sniper", name: "얼티밋 스나이퍼", rarity: "ultimate", drawZone: "moon" },
  // 달빛 뽑기 스킨(뽑기 전용 — 사용자 요청 "스킨을 따로 만들어줘 희긔는 10개, 초희긔는 7개, 영웅은 5개, 신성은 3개, 레전드는 2개",
  // "이번 뽑기 테마는 달빛임", 0. 설계/14. 스킨 뽑기.md). 스킨 뽑기에서만 나온다(drawOnly). 이름은 등급마다 달빛 → 초승달 →
  // 월광 · 그믐달 · 달무리 · 달토끼 · 은하수 → 월광 · 보름달 · 월화 → 월궁 · 월식으로 올라간다(설계 결정).
  { id: "moonRifle", weaponId: "assaultRifle", name: "달빛 돌격소총", rarity: "rare", drawOnly: true },
  { id: "moonBurstRifle", weaponId: "burstRifle", name: "달빛 점사소총", rarity: "rare", drawOnly: true },
  { id: "moonHandgun", weaponId: "handgun", name: "달빛 핸드건", rarity: "rare", drawOnly: true },
  { id: "moonGrenade", weaponId: "grenade", name: "달빛 수류탄", rarity: "rare", drawOnly: true },
  { id: "moonMedkit", weaponId: "medkit", name: "달빛 메디킷", rarity: "rare", drawOnly: true },
  { id: "moonSpray", weaponId: "spray", name: "달빛 스프레이", rarity: "rare", drawOnly: true },
  { id: "moonPaintball", weaponId: "paintballGun", name: "달빛 페인트볼 건", rarity: "rare", drawOnly: true },
  { id: "moonSpring", weaponId: "spring", name: "달빛 스프링", rarity: "rare", drawOnly: true },
  { id: "moonMine", weaponId: "c4", name: "달빛 지뢰", rarity: "rare", drawOnly: true },
  { id: "moonFlamethrower", weaponId: "flamethrower", name: "달빛 화염방사기", rarity: "rare", drawOnly: true },
  { id: "crescentShotgun", weaponId: "shotgun", name: "초승달 산탄총", rarity: "superRare", drawOnly: true },
  { id: "crescentStrongGun", weaponId: "strongGun", name: "초승달 강력 총", rarity: "superRare", drawOnly: true },
  { id: "crescentDoubleHandgun", weaponId: "doubleHandgun", name: "초승달 더블 핸드건", rarity: "superRare", drawOnly: true },
  { id: "crescentWarhorn", weaponId: "warhorn", name: "초승달 워혼", rarity: "superRare", drawOnly: true },
  { id: "crescentBombLauncher", weaponId: "bombLauncher", name: "초승달 폭탄 런처", rarity: "superRare", drawOnly: true },
  { id: "crescentMinigun", weaponId: "minigun", name: "초승달 미니건", rarity: "superRare", drawOnly: true },
  { id: "crescentRpg", weaponId: "rpg", name: "초승달 RPG", rarity: "superRare", drawOnly: true },
  { id: "moonbeamSniper", weaponId: "sniper", name: "월광 스나이퍼", rarity: "heroic", drawOnly: true },
  { id: "waningScythe", weaponId: "scythe", name: "그믐달 낫", rarity: "heroic", drawOnly: true },
  { id: "haloHandgun", weaponId: "handgun", name: "달무리 핸드건", rarity: "heroic", drawOnly: true },
  { id: "moonRabbitGrenade", weaponId: "grenade", name: "달토끼 수류탄", rarity: "heroic", drawOnly: true },
  { id: "milkyWaySpray", weaponId: "spray", name: "은하수 스프레이", rarity: "heroic", drawOnly: true },
  { id: "moonbeamMedkit", weaponId: "medkit", name: "월광 메디킷", rarity: "divine", drawOnly: true },
  { id: "fullMoonMinigun", weaponId: "minigun", name: "보름달 미니건", rarity: "divine", drawOnly: true },
  { id: "moonfireThrower", weaponId: "flamethrower", name: "월화 방사기", rarity: "divine", drawOnly: true },
  { id: "moonPalaceBow", weaponId: "bow", name: "월궁 활", rarity: "legendary", drawOnly: true },
  { id: "eclipseLauncher", weaponId: "rpg", name: "월식 런처", rarity: "legendary", drawOnly: true },
];

// 꾸미기 — 얼굴 · 위옷 · 바지(사용자 요청 — "이제는 얼굴이랑, 위옷, 바지도 뽑기에서 뽑을수 있어 이것도 등급대로 10개, 7개, 5개,
// 3개, 2개, 1개 만들어줘", 0. 설계/15. 꾸미기.md). 스킨 뽑기의 "꾸미기 뽑기" 구역에서만 나오고 옷장에서 입는다. 판정 · 스탯과는
// 무관하다 — 히트박스는 그대로이고 상대 화면의 3인칭 몸 생김새만 바뀐다. 얼굴은 가면이 아니라 **다른 사람의 얼굴**로
// 바꾼다(사용자 지적 — "얼굴 자체가 다른 인물 얼굴로 바뀐다고, 예쁜 얼굴, 남성 얼굴 등등") — 얼굴 모양 · 화장 · 머리 모양 · 눈동자가 바뀐다. 개수는 달빛 뽑기와 같은 꼴(희귀 10 · 초희귀 7 · 영웅 5 ·
// 신성 3 · 레전드 2 · 얼티밋 1)을 세 부위에 나눴다(설계 결정). 생김새는 src/outfitLooks.js가 그린다.
const DEFAULT_COSMETICS = [
  { id: "cleanMan", slot: "face", name: "단정한 남성 얼굴", rarity: "rare" },
  { id: "bobGirl", slot: "face", name: "단발머리 여성 얼굴", rarity: "rare" },
  { id: "beardMan", slot: "face", name: "턱수염 남성 얼굴", rarity: "rare" },
  { id: "breton", slot: "top", name: "마린 줄무늬 티", rarity: "rare" },
  { id: "woodlandCamo", slot: "top", name: "숲 위장 셔츠", rarity: "rare" },
  { id: "flannel", slot: "top", name: "체크 플란넬", rarity: "rare" },
  { id: "desertDigital", slot: "top", name: "사막 디지털 위장", rarity: "rare" },
  { id: "jeans", slot: "pants", name: "청바지", rarity: "rare" },
  { id: "khakiCargo", slot: "pants", name: "카키 카고 바지", rarity: "rare" },
  { id: "trackPants", slot: "pants", name: "트레이닝 바지", rarity: "rare" },
  { id: "ponyGirl", slot: "face", name: "포니테일 여성 얼굴", rarity: "superRare" },
  { id: "prettyBoy", slot: "face", name: "꽃미남 얼굴", rarity: "superRare" },
  { id: "varsity", slot: "top", name: "대학 점퍼", rarity: "superRare" },
  { id: "tigerStripe", slot: "top", name: "호랑이 줄무늬 셔츠", rarity: "superRare" },
  { id: "snowCamo", slot: "top", name: "설원 위장 셔츠", rarity: "superRare" },
  { id: "tartanPants", slot: "pants", name: "타탄 체크 바지", rarity: "superRare" },
  { id: "urbanDigital", slot: "pants", name: "도심 디지털 위장 바지", rarity: "superRare" },
  { id: "longHairBeauty", slot: "face", name: "긴 생머리 미녀 얼굴", rarity: "heroic" },
  { id: "silverGentleman", slot: "face", name: "은발 신사 얼굴", rarity: "heroic" },
  { id: "tuxedo", slot: "top", name: "턱시도", rarity: "heroic" },
  { id: "neonJacket", slot: "top", name: "네온 회로 재킷", rarity: "heroic" },
  { id: "neonPants", slot: "pants", name: "네온 회로 바지", rarity: "heroic" },
  { id: "idolStar", slot: "face", name: "아이돌 스타 얼굴", rarity: "divine" },
  { id: "galaxyShirt", slot: "top", name: "은하 셔츠", rarity: "divine" },
  { id: "lavaPants", slot: "pants", name: "용암 바지", rarity: "divine" },
  { id: "dragonArmor", slot: "top", name: "용비늘 갑옷", rarity: "legendary" },
  { id: "dragonGreaves", slot: "pants", name: "용비늘 각반", rarity: "legendary" },
  { id: "moonGoddess", slot: "face", name: "달의 여신 얼굴", rarity: "ultimate" },
];
// 부위 순서 — 옷장 탭과 뽑기 등급표가 이 순서로 보인다.
const DEFAULT_COSMETIC_SLOTS = ["face", "top", "pants"];

// 코인(사용자 요청으로 새로 만든 재화, 0. 설계/7. 경제 시스템.md "코인과 룰렛"). 일일
// 퀘스트 3개를 하루 안에 전부 받으면(수령 완료 기준, 0/3 채우는 게 아니라 보상까지 받아야
// 함) 코인 1개를 주고, 코인은 룰렛을 돌려 보석을 얻는 데만 쓴다 — 스킨은 여전히 보석으로
// 산다(사용자 확정, 처음엔 "코인으로 스킨을 산다"였다가 논의 끝에 "코인 → 룰렛 → 보석"으로
// 정리됐다). 확률(사용자 확정 값)의 합은 반드시 100이어야 한다 — profile.js의 spinRoulette가
// 가중치 그대로 누적합으로 뽑는다. 항목에 gems 대신 skin:true가 있으면 "랜덤 스킨" 칸이다
// (사용자 요청 — "룰렛에서는 2%의 확률로 랜덤 스킨을 얻을수 있게") — 2%를 새로 끼워 넣은
// 만큼 가장 흔한 "보석 3개" 칸에서 2%를 그대로 떼어 왔다(50% → 48%, 나머지 칸은 그대로).
// 10개/25개 칸은 이후 사용자 확정으로 한 번 더 조정됐다(12%→10%, 3%→5% — "보석 25개"를
// 더 자주 나오게) — 둘이 정확히 2%씩 맞바꿔 합이 그대로 100으로 유지된다. 가중치를
// 가중치를 바꾸면 휠 모양도 그대로 따라온다 — 칸 폭·칸 경계·라벨 위치·멈출 각도를 전부
// src/ui.js의 rouletteSegments()가 이 배열에서 계산한다(1% = 3.6deg). 예전에는 같은 각도를
// index.html·style.css·ui.js 세 곳에 하드코딩해 두고 함께 고치라는 주석으로 버텼다.
// 가중치 합은 반드시 100이어야 한다 — spinRoulette가 0~100 난수를 누적합 위에 떨어뜨리기
// 때문에, 합이 100을 넘으면 넘친 만큼의 마지막 칸은 절대 안 걸린다. 칸을 더할 때는 다른
// 칸에서 그만큼 떼어 와야 한다.
const DEFAULT_ROULETTE = [
  { gems: 3, weight: 48 },
  // 랜덤 무기 1%는 여기(보석 5개)에서 떼어 왔다(사용자 확정 — "그 1%는 보석 5개에서 뺴").
  { gems: 5, weight: 34 },
  { gems: 10, weight: 10 },
  { gems: 25, weight: 5 },
  { skin: true, weight: 2 },
  // 사용자 요청 — "룰렛에서 1%의 확률로 랜덤 무기 1개 얻을 수 있게 (모든 무기가 다 있다면
  // 걸릴시 대체 보상으로 50보석)". 가장 드문 칸이다.
  { weapon: true, weight: 1 },
];

// 스킨 칸에 걸리면 한 번 더 도는 등급 룰렛(사용자 확정 — "룰렛에서 랜덤 스킨 2% 뜨면 또 룰렛이 돌아가면서
// 희긔 스킨은 50%, 초희긔 스킨은 35%, 영웅 스킨은 10%, 신성 스킨은 4%, 레전드 스킨은 1%"). ROULETTE와 같이
// 합은 100이고, 휠 모양도 src/ui.js의 rouletteSegments()가 이 표에서 계산한다.
// 얼티밋 0.1%는 희귀에서 떼어 왔다(사용자 확정 — "희긔에서 확률 뺴서") — 희귀 50 → 49.9.
const DEFAULT_ROULETTE_SKIN_RARITIES = [
  { rarity: "rare", weight: 49.9 },
  { rarity: "superRare", weight: 35 },
  { rarity: "heroic", weight: 10 },
  { rarity: "divine", weight: 4 },
  { rarity: "legendary", weight: 1 },
  { rarity: "ultimate", weight: 0.1 },
];

// 패스(사용자 요청 — "패스라는 거를 만들어줘", 0. 설계/13. 패스.md가 원본). 무료 트랙(공짜), 그 위의 로얄
// 트랙(20,000원 또는 루비 5개), 맨 위의 얼티밋 트랙(40,000원 또는 루비 15개 — 사면 로얄도 함께 열린다)이
// 있고, 매달 1일 0시(KST)에 리셋된다. 토큰 10개마다 패스
// 레벨이 하나 오르고 100레벨까지 있다(사용자 확정). 토큰은 매치(승리 3 / 패배 1)와 일일 패스
// 퀘스트(등급마다 1개씩 하루 5개)로 얻는다.
//
// 로얄·얼티밋 가격의 **실제 값은 서버**(3. 서버/battle_pass.py의 ROYAL_PRICE_* / ULTIMATE_PRICE_*)다 —
// 여기 숫자는 화면 표시용이라 둘을 같이 고친다(무기의 cashPriceWon ↔ weapon_prices.py와 같은 관계).
//
// rewards: 트랙마다 규칙을 위에서부터 보고, 레벨이 every로 나누어떨어지는 **첫 규칙**의 보석·코인을 준다.
// 보상은 사용자 확정으로 늘렸다(2026-10 — "패스 보상을 늘려주고"): 이제 무료 트랙도 모든 레벨에 보상이 있고,
// 100레벨까지 보석 합은 사용자 확정 — "얼티밋에서 얻을수 있는 총 보석은 1500개 이고, 로얄은 750개, 무료는 350개"
// (칸별 숫자는 그 합이 정확히 나오게 나눈 설계 결정이다, 13. 패스.md "보상표").
// bonus: 위 규칙과 **따로 더해지는** 보상 — 50레벨에 스킨 뽑기, 얼티밋 5개 · 로얄 3개 · 무료 1개(사용자 확정 —
// "얼티밋에서 5개, 로얄에서는 3개, 무료는 1개", "50레벨에 한번"). 예전 자리엔 25레벨마다 얼리액세스 티켓이 있었는데,
// 얼리액세스가 없어지며(사용자 요청) 뽑기로 바뀌었다.
const DEFAULT_PASS = {
  levels: 100,
  tokensPerLevel: 10,
  winTokens: 3, // 사용자 확정 — "이기면 3토큰 주고"
  lossTokens: 1, // 사용자 확정 — "지면 1토큰을 주고" (제한시간 무승부도 1)
  // 일일 패스 퀘스트 등급별 토큰(사용자 확정 — "이지는 3토큰, 노멀은 5토큰, 하드는 10토큰,
  // 익스트림은 15토큰, 임파시블은 20토큰"). 하루 5개를 다 깨면 53토큰이다.
  questTokens: { easy: 3, normal: 5, hard: 10, extreme: 15, impossible: 20 },
  royalCashPriceWon: 20000,
  royalRubyPrice: 5,
  ultimateCashPriceWon: 40000, // 사용자 확정 — "로얄 패스 위에 얼티밋 패스가 생긴다. 이거는 루비 15개 또는 4만원"
  ultimateRubyPrice: 15,
  // 루비 뽑기(사용자 확정 — "10보석으로 얻을 수 있는 기회가 있는데, 1개가 나올 확률은 25%, 안 나올
  // 확률은 70%, 나머지 5%는 10보석 돌려주기"). 가중치 합은 100이어야 한다.
  rubyDraw: { costGems: 10, rubyWeight: 25, nothingWeight: 70, refundWeight: 5 },
  // 50레벨 스킨 선택(사용자 확정 — "무료 패스는 50레벨에 랜덤 희긔 스킨, 로얄 패스는 랜덤 초희긔 스킨,
  // 얼티밋 패스는 랜덤 영웅 스킨을 골라서 1개 얻을 수 있음"). 후보 3개는 설계 결정이다.
  skinReward: { level: 50, choices: 3, rarities: { free: "rare", royal: "superRare", ultimate: "heroic" } },
  // 50레벨은 스킨(과 뽑기, 아래 bonus)만 주는 칸이다. 거기 있던 보석·코인은 패스마다 25·75레벨로 반씩 나눴고, 홀수면
  // 75레벨에 하나 더 준다(사용자 확정 — "50레벨에 있던 보상들은 각 패스별로 분배되게"). 합계는 그대로다.
  rewards: {
    free: [
      { every: 100, gems: 50, coins: 3 },
      { level: 75, gems: 10, coins: 1 },
      { every: 25, gems: 10 },
      { every: 10, gems: 10, coins: 1 },
      { every: 5, gems: 5 },
      { every: 2, gems: 3 },
      { every: 1, gems: 1 },
    ],
    royal: [
      { every: 100, gems: 100, coins: 5 },
      { every: 25, gems: 25, coins: 1 },
      { every: 10, gems: 20, coins: 2 },
      { every: 5, gems: 15 },
      { every: 1, gems: 4 },
    ],
    // 얼티밋은 가격이 로얄의 2배라 칸마다 로얄의 2배를 준다(설계 결정 — 사용자는 가격까지만 정했다).
    ultimate: [
      { every: 100, gems: 200, coins: 10 },
      { every: 25, gems: 50, coins: 2 },
      { every: 10, gems: 40, coins: 4 },
      { every: 5, gems: 30 },
      { every: 1, gems: 8 },
    ],
  },
  bonus: {
    free: [{ level: 50, draws: 1 }],
    royal: [{ level: 50, draws: 3 }],
    ultimate: [{ level: 50, draws: 5 }],
  },
};

// 일일 패스 퀘스트 풀 — 등급마다 5개씩 25개(사용자 확정 — "한 등급당 5개씩, 나오는건 각 등급별로
// 1개씩, 리셋은 매일"). 이 중 넷은 사용자가 직접 정했다(n_matchDamage500 · h_noDeathMatch ·
// x_clutchKill · i_sniperHeadshots10), 나머지 21개는 설계 결정이다. 문구는 language.js의
// passQuest_<id>, 판정은 profile.js의 passQuestEvent가 metric으로 한다.
//   - scope "best": 한 판 안의 값이다 — 오늘 판 중 가장 높았던 값이 진행도다(한 판 딜량 500 등).
//   - weapon: 그 무기를 가진 계정에게만 뽑힌다 — 안 가진 무기의 퀘스트는 깰 수 없다.
//   - 라운드 퀘스트(fastRoundWin · healthyRoundWin · untouchedRoundWin)는 **그 라운드에 직접 1명
//     이상 처치**해야 센다 — 2v2/3v3에서 숨어 있다가 팀원이 이긴 라운드로 깨지 않게(설계 결정).
const DEFAULT_PASS_QUESTS = [
  // 이지 (3토큰)
  { id: "e_play1", grade: "easy", metric: "matchesCompleted", goal: 1 },
  { id: "e_damage300", grade: "easy", metric: "damage", goal: 300 },
  { id: "e_kills2", grade: "easy", metric: "kills", goal: 2 },
  { id: "e_headshots3", grade: "easy", metric: "headshots", goal: 3 },
  { id: "e_rounds2", grade: "easy", metric: "roundsWon", goal: 2 },
  // 노멀 (5토큰)
  { id: "n_matchDamage500", grade: "normal", metric: "matchDamage", goal: 500, scope: "best" },
  { id: "n_win1", grade: "normal", metric: "wins", goal: 1 },
  { id: "n_headshotKills2", grade: "normal", metric: "headshotKills", goal: 2 },
  { id: "n_meleeKill", grade: "normal", metric: "meleeKills", goal: 1 },
  { id: "n_kills6", grade: "normal", metric: "kills", goal: 6 },
  // 하드 (10토큰)
  { id: "h_noDeathMatch", grade: "hard", metric: "noDeathMatch", goal: 1 },
  { id: "h_wins3", grade: "hard", metric: "wins", goal: 3 },
  { id: "h_fastRound", grade: "hard", metric: "fastRoundWin", goal: 1 },
  { id: "h_damage3000", grade: "hard", metric: "damage", goal: 3000 },
  { id: "h_healthyRound", grade: "hard", metric: "healthyRoundWin", goal: 1 },
  // 익스트림 (15토큰)
  { id: "x_clutchKill", grade: "extreme", metric: "clutchKill", goal: 1 },
  { id: "x_winStreak3", grade: "extreme", metric: "winStreak", goal: 3, scope: "best" },
  { id: "x_matchDamage1500", grade: "extreme", metric: "matchDamage", goal: 1500, scope: "best" },
  { id: "x_longKill", grade: "extreme", metric: "longKill", goal: 1 },
  { id: "x_kills20", grade: "extreme", metric: "kills", goal: 20 },
  // 임파시블 (20토큰)
  { id: "i_sniperHeadshots10", grade: "impossible", metric: "sniperHeadshots", goal: 10, weapon: "sniper" },
  { id: "i_untouchedRound", grade: "impossible", metric: "untouchedRoundWin", goal: 1 },
  { id: "i_fistKill", grade: "impossible", metric: "fistKills", goal: 1 },
  { id: "i_winStreak5", grade: "impossible", metric: "winStreak", goal: 5, scope: "best" },
  { id: "i_matchHeadshotKills3", grade: "impossible", metric: "matchHeadshotKills", goal: 3, scope: "best" },
];

// 퀘스트 판정에 쓰는 기준값 — 문구(language.js)에 같은 숫자가 적혀 있으니 같이 고친다.
const DEFAULT_PASS_QUEST_RULES = {
  fastRoundSeconds: 20, // h_fastRound — 라운드 시작(교전 시작)부터 20초 안에 이기기
  healthyRoundHp: 150, // h_healthyRound — 체력 150 이상(최대 200) 남기고 라운드 이기기
  clutchHp: 10, // x_clutchKill — 체력 10 이하로 살아남은 채 처치(사용자 확정 — "피 10 이하 남기고")
  longKillDistance: 60, // x_longKill — 60m 넘게 떨어진 적 처치
};

// 스킨 뽑기(사용자 요청 — 얼리액세스를 완전히 없애고 "그걸 대체할 건 뽑기야", 0. 설계/14. 스킨 뽑기.md가 원본).
// 이번 뽑기의 테마는 달빛이다(사용자 확정) — 뽑기에서만 나오는 달빛 스킨(SKINS의 drawOnly)이 등급마다 있고, 얼티밋은 달빛 칼이다.
//   rarities: 등급 확률(%) — 사용자 확정 "희긔 45%, 초희긔 29.5%, 영웅 15%, 신성 7.2%, 레전드 3%, 얼티밋 0.3%"였다가
//     "초희긔 확률: 29.5% -> 29.7%, 얼티밋 확률: 0.3% -> 0.1%"로 바꿨다(2026-11). 합은 100.
//   shards: 이미 가진 스킨이 나오면(그 등급을 다 가졌을 때도 마찬가지) 대신 주는 조각 — 사용자 확정 "0.1, 0.5, 1, 2, 3, 5".
//   shardsPerDraw: 조각 몇 개로 뽑기 1개를 바꾸나 — 사용자 확정 "뽑기권 1개로 바꾸는데 필요하던 조각: 1개 -> 10개"(원래 1개), 그다음 "10개에서 20개",
//     그다음 "20개 -> 50개"(무기 진행도가 조각을 주게 되며, 아래 WEAPON_PROGRESS).
//   priceWon: 뽑기 1개의 현금 가격 — 사용자 확정 5,000원. **실제 값은 서버**(3. 서버/payments.py의 DRAW_PRICE_KRW)다.
//   bulkPriceWon · bulkMin: 많이 살 때의 1개 값 — 사용자 요청 "많이 샀을때 가격 인하: 5개: 20000원, 10개: 40000원, 20개: 80000원"
//     → 셋 다 1개 4,000원이라 "5개 이상이면 1개 4,000원". 실제 값은 서버(DRAW_BULK_PRICE_KRW · DRAW_BULK_MIN)다.
const DEFAULT_SKIN_DRAW = {
  rarities: [
    { rarity: "rare", weight: 45 },
    { rarity: "superRare", weight: 29.7 },
    { rarity: "heroic", weight: 15 },
    { rarity: "divine", weight: 7.2 },
    { rarity: "legendary", weight: 3 },
    { rarity: "ultimate", weight: 0.1 },
  ],
  // 기본 스킨 뽑기 구역의 확률(사용자 요청 — "기본 스킨 뽑기에서 달빛 칼 없애주고, 대신에 신성을 7.2%에서 7.5%") —
  // 얼티밋이 없고 그때의 0.3%가 신성으로 갔다. 달빛 뽑기는 위 rarities 그대로다(초희귀 29.7 · 얼티밋 0.1은 달빛 뽑기만 바뀌었다 —
  // 기본 구역은 얼티밋이 없어 합이 100이 되려면 초희귀가 29.5 그대로다).
  classicRarities: [
    { rarity: "rare", weight: 45 },
    { rarity: "superRare", weight: 29.5 },
    { rarity: "heroic", weight: 15 },
    { rarity: "divine", weight: 7.5 },
    { rarity: "legendary", weight: 3 },
  ],
  // 꾸미기 뽑기 구역(얼굴 · 위옷 · 바지)의 확률(사용자 확정 — "확률은 희긔 45%, 초희긔 29%, 영웅 16%, 신성 6.9%, 레전드 3%,
  // 얼티밋 0.1%"). 뽑기 · 조각은 다른 구역과 함께 쓴다.
  outfitRarities: [
    { rarity: "rare", weight: 45 },
    { rarity: "superRare", weight: 29 },
    { rarity: "heroic", weight: 16 },
    { rarity: "divine", weight: 6.9 },
    { rarity: "legendary", weight: 3 },
    { rarity: "ultimate", weight: 0.1 },
  ],
  shards: { rare: 0.1, superRare: 0.5, heroic: 1, divine: 2, legendary: 3, ultimate: 5 },
  shardsPerDraw: 50, // 사용자 확정 — 조각 50개로 뽑기 1개(1개 → 10개 → 20개 → 50개. 얼리액세스, 그다음 무기 진행도가 조각을 주게 되며 올렸다)
  priceWon: 5000,
  bulkPriceWon: 4000,
  bulkMin: 5,
  maxBuy: 100, // 한 번에 살 수 있는 개수(서버의 create_draw_order와 같다)
};

// 무기 진행도(사용자 요청 — "각 무기마다 무기 진행도라고 쏘는 총은 킬수로, 던지는거, 투척용, 쓰는 용이 쓴 횟수로", 0. 설계/18. 무기 진행도.md).
// 무기마다 처치 수(총 · 근접 무기) 또는 쓴 횟수(던지는 것 · 까는 것 · 쓰는 것 — src/weaponProgress.js의 progressKind)를 평생 센다.
// 그 수가 단계에 닿으면 무기 진행도 창에서 보상을 받는다. 숫자는 전부 사용자 확정이다 — "5킬은 0.1조각, 20킬은 0.5조각, 50킬은 1조각,
// 100킬은 2.5조각, 250킬은 5조각, 500킬은 그 무기 랜덤 희긔 스킨 1개(다 보유시 대체보상으로 0.1조각), 1000킬은 10조각, 2500킬은
// 25조각, 5000킬은 50조각, 10000킬 이상은 그 무기 랜덤 초희긔 스킨 1개 + 50조각. 그 이상부터는 매 500킬마다 5조각 (누적)".
//   milestones: 단계 — at(처치 · 사용 수), shards(받는 조각), skin(그 무기의 그 등급 스킨 하나, 안 가진 것 중에서 고르게)
//   skinFallbackShards: 그 무기의 그 등급 스킨을 다 가졌거나 하나도 없을 때 스킨 대신 받는 조각 — 희귀 0.1은 사용자 확정, 초희귀는
//     사용자가 정하지 않아 스킨 뽑기의 중복 조각(SKIN_DRAW.shards.superRare = 0.5)과 같게 했다(설계 결정)
//   repeatEvery · repeatShards: 마지막 단계(10000) 뒤로는 500마다 5조각이 끝없이 이어진다
const DEFAULT_WEAPON_PROGRESS = {
  milestones: [
    { at: 5, shards: 0.1 },
    { at: 20, shards: 0.5 },
    { at: 50, shards: 1 },
    { at: 100, shards: 2.5 },
    { at: 250, shards: 5 },
    { at: 500, shards: 0, skin: "rare" },
    { at: 1000, shards: 10 },
    { at: 2500, shards: 25 },
    { at: 5000, shards: 50 },
    { at: 10000, shards: 50, skin: "superRare" },
  ],
  skinFallbackShards: { rare: 0.1, superRare: 0.5 },
  repeatEvery: 500,
  repeatShards: 5,
};

// 일일 스킨 상점(사용자 요청 — "일일 스킨 상점을 만들어 주는데, 상점 안에다가 만들어주고", 0. 설계/20. 일일 스킨 상점.md).
// 매일 KST 자정에 상점 맨 위 "오늘의 상점"에 스킨 몇 개가 새로 올라오고, 보석으로 산다. 숫자는 slots만 빼고 전부 사용자 확정이다 —
// "가격은 희긔:50보석, 초희긔:75보석, 영웅:100보석, 신성:150보석, 레전드:200보석 (단 얼티밋이랑 달빛 스킨들은 나오지 않는다).
// 확률은 희긔: 50%, 초희긔: 36%, 영웅:10%, 신성:3%, 레전드:1% 또한 리롤은 하루에 3번 할수 있고, 1개의 가격은 25보석이다".
//   slots: 하루에 올라오는 칸 수 — 멤버십이 없으면 3칸, 프리미엄 4칸 · 프로 5칸(사용자 확정, MEMBERSHIP.tiers의 dailyShopSlots)
//   rarities: 칸마다 등급을 이 확률(%)로 따로 뽑는다. 합은 100
//   prices: 등급별 보석 가격
//   rerollsPerDay · rerollCost: 하루에 다시 뽑을 수 있는 횟수와 한 번의 보석 값(칸 전부를 새로 뽑는다)
// 나오는 스킨은 src/dailyShop.js의 dailyShopPool — 얼티밋 · 달빛(뽑기 전용 drawOnly) · 출시 전 무기 스킨 · 이미 가진 스킨은 빠진다.
const DEFAULT_DAILY_SHOP = {
  slots: 3,
  rarities: [
    { rarity: "rare", weight: 50 },
    { rarity: "superRare", weight: 36 },
    { rarity: "heroic", weight: 10 },
    { rarity: "divine", weight: 3 },
    { rarity: "legendary", weight: 1 },
  ],
  prices: { rare: 50, superRare: 75, heroic: 100, divine: 150, legendary: 200 },
  rerollsPerDay: 3,
  rerollCost: 25,
};

// 얼리액세스(사용자 요청 — "이제 얼리엑세스 살릴건데 다른 방식으로, 확률은 똑같고, 한번당 10보석도 동일. 단 1단계는 0.1조각, …
// 10단계는 100조각. 단 기존 3일이 아닌, 2일후에 깨진다", 0. 설계/16. 조각 RPG.md). 예전 얼리액세스 티켓의 강화 슬롯을 그대로 살리되
// 받는 것이 **스킨 뽑기 조각**이다(티켓 · 티켓으로 무기 사기는 없다). 슬롯에서 0단계부터 강화하고(1번에 보석 10개, 실패하면 깨져
// 0단계로), 원하는 단계에서 "최종 결정"하면 그때부터 24시간마다 그 단계의 조각을 2번 받고 깨진다.
//   successChance[n]: n단계 → n+1단계 성공 확률(%) — 예전과 같다
//   shardsPerDay[n]: n단계로 결정했을 때 하루 조각(0단계는 없음) — 조각은 0.1개 단위다(profile.js가 10배 정수로 쥔다)
//   dripFromStage · dripIntervalMinutes: 이 단계부터는 하루 조각을 한 번에 주지 않고 10분마다 나눠 준다(사용자 확정 — "10단계부터는
//     10분 단위로 준다 … 10분에 200개 준다는거 아님!!" — 표의 수는 여전히 하루 몫이다. 10분마다 하루 몫의 1/144씩, 24시간이면 딱 하루 몫)
const DEFAULT_EARLY_ACCESS = {
  upgradeCostGems: 10,
  // 사용자 확정(2026-11) — 처음엔 "7단계: 3% -> 5%, … 13단계: 0.05%"로 13단계까지였다가, 다시 "15단계까지 넣어, 확률을 1단계부터
  // 차례대로 100%, 90%, 75%, 60%, 50%, 40%, 30%, 25%, 15%,10%,5%,2.5%,1%,0.5%,0.25%"(successChance[n]은 n단계 → n+1단계), 하루 조각
  // "1단계부터 차례대로 … 1,2,5,7.5,10,15,25,40,60,85,120,150,175,200" + 15단계 "주는 조각은 250"(예전 0.1 · 0.2 · 0.5 · 1 · 2 · 5 · 7.5 ·
  // 10 · 20 · 30 · 50 · 75 · 100).
  successChance: [100, 90, 75, 60, 50, 40, 30, 25, 15, 10, 5, 2.5, 1, 0.5, 0.25],
  shardsPerDay: [0, 1, 2, 5, 7.5, 10, 15, 25, 40, 60, 85, 120, 150, 175, 200, 250],
  dripFromStage: 10,
  dripIntervalMinutes: 10,
  payoutCount: 2, // "2일후에 깨진다" — 24 · 48시간에 한 번씩
  payoutIntervalHours: 24,
  discardCostGems: 100, // 결정한 슬롯 버리기(예전과 같다)
  extraSlotCostGems: 500, // 슬롯 추가(예전과 같다)
  startSlots: 1,
  maxSlots: 5,
  // 보호권(예전과 같다) — 하루 1장 무료, 보석 50개로 하루 3번, 최대 3장. 강화에 실패해도 깨지지 않고 그 단계를 지킨다.
  protect: { freePerDay: 1, priceGems: 50, buyPerDay: 3, max: 3 },
};

// 보석·코인 보유 한도 — 각각 이 자릿수까지(10^30 - 1) 가진다(사용자 요청 — "최대 표시 가능한
// 보석 및 코인의 수는 몇자리까지야?" → "더 늘려봐"). 0. 설계/7. 경제 시스템.md "보유 한도".
// 예전엔 브라우저 숫자(배정밀도 실수)로 다뤄 16자리를 넘으면 끝자리가 틀어졌다 — 지금은
// BigInt로 다룬다(src/currency.js). 서버(3. 서버/currency.py의 MAX_DIGITS)도 같은 값으로
// 자르므로 config.json으로 덮어쓰지 않는다.
export const CURRENCY_MAX_DIGITS = 30;

// 조작 키 기본값(사용자 요청으로 새로 만든 설정 화면에서 바꿀 수 있다 — src/keybinds.js
// 참고). 코드 형식은 KeyboardEvent.code 문자열이거나, 마우스 버튼은 "Mouse0"(좌클릭)/
// "Mouse1"(휠클릭)/"Mouse2"(우클릭)이다. 슬롯 전환(1/2/3)·맵/난이도 순환(M/N)·Enter는
// 다른 화면(무기 선택 등)의 표시와 얽혀 있어 이번 범위에서는 고정 키로 남겨 둔다.
export const DEFAULT_KEYBINDS = {
  moveForward: "KeyW",
  moveLeft: "KeyA",
  moveBack: "KeyS",
  moveRight: "KeyD",
  jump: "Space",
  slide: "ShiftLeft",
  fire: "Mouse0",
  aim: "KeyX",
  reload: "KeyR",
  // 원래 Q였는데, 총들의 특수공격이 전부 제거되면서 남은 용도(낫의 이동기, 메디킷의
  // "섬세한 치유")에 맞춰 F로 옮겼다(사용자 확정) — "공격" 느낌의 Q보다 어울린다.
  special: "KeyF",
  // 상세 정보(사용자 요청 — "v를 누르면 상세 정보를 볼수 있다").
  scoreboard: "KeyV",
  // 무기 살펴보기(사용자 요청 — "무기 살펴보기 넣어줘") — G는 지뢰가 3번 슬롯 무기가 되며 비었다.
  inspect: "KeyG",
};

// 설정 화면이 그대로 렌더링하는 표시 순서·이름·설명. fire/aim만 마우스 버튼으로도 바꿀 수
// 있다(mouse: true) — 나머지는 실제로 마우스에 배정할 일이 없는 키보드 전용 조작이다.
export const KEYBIND_ACTIONS = [
  { id: "moveForward", label: "앞으로 이동", desc: "캐릭터를 앞으로 움직입니다." },
  { id: "moveLeft", label: "왼쪽 이동", desc: "캐릭터를 왼쪽으로 움직입니다." },
  { id: "moveBack", label: "뒤로 이동", desc: "캐릭터를 뒤로 움직입니다." },
  { id: "moveRight", label: "오른쪽 이동", desc: "캐릭터를 오른쪽으로 움직입니다." },
  { id: "jump", label: "점프", desc: "제자리에서 위로 뜁니다." },
  { id: "slide", label: "슬라이딩", desc: "이동 중 누르면 낮은 자세로 미끄러집니다. 점프하면 풀립니다." },
  { id: "fire", label: "발사", desc: "누르고 있는 동안 무기가 계속 발사됩니다.", mouse: true },
  { id: "aim", label: "조준(스코프)", desc: "누르고 있는 동안 조준합니다. 조준 가능한 무기만 시야가 좁아집니다.", mouse: true },
  { id: "reload", label: "재장전", desc: "현재 무기를 재장전합니다." },
  // 무기 공격형 특수공격은 전부 제거돼서(사용자 확정) 지금은 낫의 대쉬·메디킷의 정밀
  // 치유처럼 "공격이 아닌 보조 동작"만 남았다 — 이름표도 그에 맞게 바꿨다.
  { id: "special", label: "보조 동작", desc: "무기별 보조 동작을 사용합니다(낫의 대쉬, 메디킷의 정밀 치유 등)." },
  { id: "scoreboard", label: "상세 정보", desc: "매치 중 양 팀의 킬·도움·데스·데미지를 봅니다. 꾹 누르면 누르는 동안, 짧게 누르면 다시 누를 때까지 열립니다." },
  { id: "inspect", label: "무기 살펴보기", desc: "손에 든 무기를 들어 이리저리 돌려 봅니다. 쏘거나 조준·재장전하면 멈춥니다. 얼티밋 스킨은 전용 동작이 있습니다." },
];

// 설정 화면의 슬라이더 — 범위와 기본값. 기본값은 이 기능이 생기기 전의 감도·소리 크기 그대로다.
// 0. 설계/2. 게임 시스템.md "설정 화면 구성".
export const PREFERENCES = {
  mouseSensitivity: { min: 0.2, max: 3, step: 0.05, value: 1 },
  musicVolume: { min: 0, max: 100, step: 1, value: 100 },
  sfxVolume: { min: 0, max: 100, step: 1, value: 100 },
  // 그래픽(성능 최적화 — "이제 성능 최적화 좀 해줘") — 사양이 낮은 컴퓨터를 위한 선택. 기본값은 예전 그대로(100% · 그림자 켜기)라
  // 아무것도 안 바꾼 사람의 화면은 달라지지 않는다(설계 결정). renderScale은 화면 배율(최대 2)에 곱하는 렌더링 해상도, shadows는 1 · 0.
  renderScale: { min: 0.5, max: 1, step: 0.25, value: 1 },
  shadows: { min: 0, max: 1, step: 1, value: 1 },
};

// 조준점 꾸미기(사용자 요청 — "조준경 꾸미기", 0. 설계/2. 게임 시스템.md "조준점 꾸미기"). 설정의 "조준점" 탭에서 바꾸고, 감도 ·
// 조작 키처럼 계정이 아니라 이 브라우저에 남는다(src/crosshair.js). 범위와 기본값은 전부 설계 결정이다 — 기본값은 예전 조준점
// (흰 "+" 글자, 길이 약 6px · 두께 2px · 그림자)과 거의 같게 잡아, 아무것도 안 바꾼 사람에게는 달라진 게 없어 보인다.
//   shapes: 모양 — cross(십자) · tee(T자, 위 팔 없음) · dot(점) · circle(원) · chevron(꺾쇠)
//   colors: 고를 수 있는 색(맨 앞이 기본). 이 밖의 색은 색상 고르기로 아무 색이나 쓴다
//   length · thickness · gap · opacity · outline: 팔 길이 · 선 두께 · 가운데 틈(px) · 불투명도(%) · 검은 테두리 두께(px)
//   centerDot: 가운데 점(점 모양이 아닐 때만 의미가 있다), hideOnAim: 조준(X)하는 동안 숨기기 — 총에 달린 조준기와 겹치지 않게
export const CROSSHAIR = {
  shapes: ["cross", "tee", "dot", "circle", "chevron"],
  colors: ["#ffffff", "#3dff7a", "#fff23d", "#3de8ff", "#ff4d6d", "#ff6bf0"],
  length: { min: 2, max: 20, step: 1 },
  thickness: { min: 1, max: 6, step: 1 },
  gap: { min: 0, max: 14, step: 1 },
  opacity: { min: 20, max: 100, step: 5 },
  outline: { min: 0, max: 2, step: 1 },
  defaults: {
    shape: "cross", color: "#ffffff", length: 6, thickness: 2, gap: 0, opacity: 100, outline: 1, centerDot: false, hideOnAim: true,
  },
};

// 업적과 칭호(사용자 요청 — "업적과 칭호 만들어줘", 0. 설계/21. 업적과 칭호.md). 업적은 숫자 하나(stat)가 단계(tiers)에 닿으면 깨지고,
// 몇몇 단계는 칭호(titles — 단계 번호 → 칭호 색 등급)를 준다. 칭호 id는 "업적 id + 단계 번호"(예: kills3), 이름은 language.js의
// titleNames, 색은 스킨 등급 색(style.css의 data-rarity)을 빌린다. 단계 · 칭호 · 점수는 전부 설계 결정이다(사용자가 정하지 않았다).
// 단계마다 업적 점수(ACHIEVEMENT_POINTS — 1단계부터 차례로)가 쌓이고, 보석도 준다(ACHIEVEMENT_GEMS — 사용자 확정, 2026-12 — "업적 보상:
// 순서대로 2,3,5,10,20 보석"). 처음엔 보석을 주지 않았다(설계 결정 — 오래 한 계정에 한꺼번에 쏟아진다). 그래서 **이 보상이 생긴 뒤에
// 새로 깨는 단계만** 준다(사용자 확정 — 이미 깬 단계는 주지 않는다). 깨는 그 자리에서 들어온다(src/profile.js의 updateAchievements).
//   cat: 묶음 — combat(전투) · rank(랭크) · growth(성장) · collection(수집)
//   stat: 무엇을 세나 — profile.js의 achievementValue. maxRank의 단계는 랭크 번호(ranks.js의 rankIndex — 2 골드 · 4 에메랄드 ·
//     5 다이아 · 7 마스터 · 9 프로)다
export const ACHIEVEMENT_POINTS = [10, 25, 50, 100, 200];
export const ACHIEVEMENT_GEMS = [2, 3, 5, 10, 20]; // 1단계부터 차례로 — 단계가 더 있으면 마지막 값
export const ACHIEVEMENTS = [
  { id: "kills", cat: "combat", stat: "kills", tiers: [10, 100, 1000, 5000, 10000], titles: { 1: "rare", 3: "superRare", 5: "legendary" } },
  { id: "headshots", cat: "combat", stat: "headshots", tiers: [50, 250, 1000, 5000], titles: { 3: "heroic", 4: "divine" } },
  { id: "bestMatch", cat: "combat", stat: "bestMatch", tiers: [5, 10, 15, 25], titles: { 4: "divine" } },
  { id: "wins", cat: "combat", stat: "wins", tiers: [10, 50, 100, 500, 1000], titles: { 3: "superRare", 5: "legendary" } },
  { id: "streak", cat: "combat", stat: "streak", tiers: [3, 5, 10, 20], titles: { 3: "heroic", 4: "legendary" } },
  { id: "flawless", cat: "combat", stat: "flawless", tiers: [1, 10, 50], titles: { 2: "heroic", 3: "divine" } },
  { id: "weaponMaster", cat: "combat", stat: "weaponMaster", tiers: [100, 500, 1000, 5000], titles: { 3: "heroic", 4: "divine" } },
  { id: "maxRank", cat: "rank", stat: "maxRank", tiers: [2, 4, 5, 7, 9], titles: { 3: "heroic", 4: "divine", 5: "legendary" } },
  { id: "rankedWins", cat: "rank", stat: "rankedWins", tiers: [10, 50, 200], titles: { 3: "divine" } },
  { id: "level", cat: "growth", stat: "level", tiers: [10, 30, 50, 100, 200], titles: { 4: "heroic", 5: "legendary" } },
  { id: "matches", cat: "growth", stat: "matches", tiers: [10, 100, 500, 1000], titles: { 1: "rare", 4: "heroic" } },
  { id: "quests", cat: "growth", stat: "quests", tiers: [10, 50, 200, 500], titles: { 3: "superRare" } },
  { id: "passLevel", cat: "growth", stat: "passLevel", tiers: [30, 60, 100], titles: { 3: "divine" } },
  { id: "skins", cat: "collection", stat: "skins", tiers: [5, 20, 40, 70, 100], titles: { 4: "heroic", 5: "divine" } },
  { id: "legendarySkins", cat: "collection", stat: "legendarySkins", tiers: [1, 3, 10], titles: { 3: "legendary" } },
  { id: "ultimateSkins", cat: "collection", stat: "ultimateSkins", tiers: [1], titles: { 1: "ultimate" } },
  { id: "weapons", cat: "collection", stat: "weapons", tiers: [5, 10, 15, 20], titles: { 4: "superRare" } },
  { id: "cosmetics", cat: "collection", stat: "cosmetics", tiers: [3, 10, 20], titles: { 3: "heroic" } },
  { id: "draws", cat: "collection", stat: "draws", tiers: [10, 50, 200], titles: { 3: "divine" } },
  { id: "dailyBuys", cat: "collection", stat: "dailyBuys", tiers: [1, 10, 50], titles: { 3: "heroic" } },
  // ── 2026-12 추가(사용자 요청 — "업적도 훨씬더 많이 만들어주고"). 단계 · 칭호는 설계 결정. ──
  { id: "duelWins", cat: "combat", stat: "duelWins", tiers: [10, 50, 200, 500], titles: { 4: "heroic" } },
  { id: "teamWins", cat: "combat", stat: "teamWins", tiers: [10, 50, 200, 500], titles: { 4: "heroic" } },
  { id: "shutouts", cat: "combat", stat: "shutouts", tiers: [1, 10, 50, 150], titles: { 4: "divine" } },
  { id: "clutchWins", cat: "combat", stat: "clutchWins", tiers: [5, 25, 100], titles: { 3: "heroic" } },
  { id: "totalDamage", cat: "combat", stat: "totalDamage", tiers: [10000, 100000, 500000, 1000000, 5000000], titles: { 3: "superRare", 5: "legendary" } },
  { id: "bestDamage", cat: "combat", stat: "bestDamage", tiers: [500, 1000, 2000, 3000], titles: { 4: "divine" } },
  { id: "bestHeadshots", cat: "combat", stat: "bestHeadshots", tiers: [3, 5, 10, 15], titles: { 4: "divine" } },
  { id: "deaths", cat: "combat", stat: "deaths", tiers: [100, 500, 2000, 5000], titles: { 3: "rare" } },
  { id: "rankedMatches", cat: "rank", stat: "rankedMatches", tiers: [10, 50, 200, 500, 1000], titles: { 5: "heroic" } },
  // 시즌 프로 · 엘리트를 몇 시즌 했나(시즌 칭호 — 3. 서버/season_honors.py). 엘리트를 한 시즌은 프로도 한 시즌으로 센다.
  { id: "seasonPro", cat: "rank", stat: "seasonPro", tiers: [1, 3, 5, 10], titles: { 2: "divine", 4: "legendary" } },
  { id: "seasonElite", cat: "rank", stat: "seasonElite", tiers: [1, 3, 5], titles: { 3: "legendary" } },
  { id: "days", cat: "growth", stat: "days", tiers: [7, 30, 100, 365], titles: { 3: "heroic", 4: "legendary" } },
  { id: "weaponSteps", cat: "growth", stat: "weaponSteps", tiers: [10, 50, 150, 300], titles: { 4: "divine" } },
  { id: "versatile", cat: "growth", stat: "versatile", tiers: [3, 5, 10, 15], titles: { 4: "divine" } },
  { id: "achTiers", cat: "growth", stat: "achTiers", tiers: [25, 50, 100, 150, 200], titles: { 4: "divine", 5: "legendary" } },
  { id: "heroicSkins", cat: "collection", stat: "heroicSkins", tiers: [3, 10, 25], titles: { 3: "heroic" } },
  { id: "divineSkins", cat: "collection", stat: "divineSkins", tiers: [1, 5, 15], titles: { 3: "divine" } },
  { id: "titlesOwned", cat: "collection", stat: "titlesOwned", tiers: [5, 15, 30, 50], titles: { 4: "legendary" } },
  // ── 2026-12 두 번째 추가(사용자 요청 — "랭크, 성장, 수집 좀 더 만들어줘 … 조각 RPG에 대한 업적도 만들어줘. 이건 성장에"). ──
  // 랭크
  { id: "proDivision", cat: "rank", stat: "proDivision", tiers: [1, 5, 10, 15, 25], titles: { 5: "legendary" } },
  { id: "rankedFlawless", cat: "rank", stat: "rankedFlawless", tiers: [1, 10, 30, 100], titles: { 4: "divine" } },
  { id: "rankedStreak", cat: "rank", stat: "rankedBestStreak", tiers: [3, 5, 10, 15], titles: { 3: "heroic", 4: "legendary" } },
  { id: "promotions", cat: "rank", stat: "promotions", tiers: [5, 25, 100, 250], titles: { 4: "heroic" } },
  { id: "bestRankGain", cat: "rank", stat: "bestRankGain", tiers: [20, 30, 45, 60], titles: { 4: "divine" } },
  { id: "rankSeasons", cat: "rank", stat: "rankSeasons", tiers: [1, 3, 6, 12], titles: { 4: "legendary" } },
  // 성장
  { id: "dayStreak", cat: "growth", stat: "bestDayStreak", tiers: [3, 7, 14, 30, 60], titles: { 4: "divine", 5: "legendary" } },
  { id: "passQuests", cat: "growth", stat: "passQuests", tiers: [10, 50, 200, 500], titles: { 3: "heroic" } },
  { id: "weaponQuests", cat: "growth", stat: "weaponQuests", tiers: [5, 25, 100, 300], titles: { 3: "superRare" } },
  // 성장 — 조각 RPG(0. 설계/16. 조각 RPG.md, 예전 이름 얼리액세스)
  { id: "eaUpgrades", cat: "growth", stat: "eaUpgrades", tiers: [10, 50, 200, 1000, 3000], titles: { 4: "heroic" } },
  { id: "eaBest", cat: "growth", stat: "eaBest", tiers: [3, 6, 9, 12, 15], titles: { 3: "divine", 5: "legendary" } },
  { id: "eaShards", cat: "growth", stat: "eaShards", tiers: [10, 100, 1000, 5000, 20000], titles: { 4: "divine" } },
  { id: "eaFinalizes", cat: "growth", stat: "eaFinalizes", tiers: [1, 10, 50, 200], titles: { 3: "superRare" } },
  { id: "eaBreaks", cat: "growth", stat: "eaBreaks", tiers: [10, 50, 200, 1000], titles: { 3: "rare" } },
  { id: "eaHighBreaks", cat: "growth", stat: "eaHighBreaks", tiers: [1, 5, 20], titles: { 3: "heroic" } },
  { id: "eaProtects", cat: "growth", stat: "eaProtects", tiers: [5, 25, 100], titles: { 3: "superRare" } },
  { id: "eaSlots", cat: "growth", stat: "eaSlots", tiers: [2, 3, 5], titles: { 3: "heroic" } },
  // 수집
  { id: "rareSkins", cat: "collection", stat: "rareSkins", tiers: [5, 10, 20], titles: { 3: "rare" } },
  { id: "superRareSkins", cat: "collection", stat: "superRareSkins", tiers: [5, 10, 20], titles: { 3: "superRare" } },
  { id: "oneWeaponSkins", cat: "collection", stat: "oneWeaponSkins", tiers: [2, 4, 6], titles: { 3: "heroic" } },
  { id: "skinWeapons", cat: "collection", stat: "skinWeapons", tiers: [5, 10, 20], titles: { 3: "divine" } },
  { id: "gemsSpent", cat: "collection", stat: "gemsSpent", tiers: [1000, 10000, 50000, 200000], titles: { 4: "legendary" } },
  { id: "shardTrades", cat: "collection", stat: "shardTrades", tiers: [1, 10, 50], titles: { 3: "heroic" } },
  { id: "rouletteSpins", cat: "collection", stat: "rouletteSpins", tiers: [10, 50, 200, 500], titles: { 4: "heroic" } },
];

// 무기 업적(2026-12, 사용자 요청 — "업적도 훨씬더 많이 만들어주고") — 무기마다 하나씩, 그 무기의 무기 진행도 수(0. 설계/18. 무기 진행도.md —
// 처치 · 쓴 횟수 · 묶은 횟수 …)로 깬다. 단계는 그 무기를 세는 기준(src/weaponProgress.js의 progressKind)마다 다르고, titleTier 단계가
// 그 무기만의 칭호(titleRarity 색)를 준다. 업적 id는 "w" + 무기 id 첫 글자 대문자(wKnife), 칭호 id는 그 뒤에 단계 번호(wKnife4).
// 정식 출시 전 무기(adminOnly)는 출시될 때까지 보이지 않는다(src/achievements.js).
export const WEAPON_ACHIEVEMENTS = {
  ids: [
    "assaultRifle", "burstRifle", "bow", "sniper", "rpg", "bombLauncher", "paintballGun", "flamethrower", "minigun", "shotgun",
    "handgun", "spray", "strongGun", "doubleHandgun", "warhorn",
    "fist", "scythe", "knife", "medkit", "grenade", "spring", "c4", "stopper", "needle",
  ],
  tiers: {
    kills: [25, 100, 500, 1000, 2500],
    uses: [50, 250, 1000, 2500, 5000],
    hits: [25, 100, 500, 1000, 2500],
    dashes: [50, 250, 1000, 2500, 5000],
    triggers: [10, 50, 200, 500, 1000],
    binds: [10, 50, 200, 500, 1000],
  },
  titleTier: 4,
  titleRarity: "divine",
};

// 무기 스탯: 0. 설계/5. 아이템/총기류/*.md 그대로.
// 특수공격 쿨다운은 문서에 없어 각 무기 문서에 "설계 결정"으로 확정해 둔 값을 그대로 옮겼다.
// 1번 슬롯(메인무기) 총들과 핸드건(2번 슬롯)의 특수공격은 전부 사용자 확정으로 제거했다 —
// 지금 남은 특수공격은 낫의 dashStrength(이동기)뿐이다(weapons.js 참고). 낫의 대쉬는
// 전투 버프가 아니라 이동 수단이라 이번 제거 대상이 아니다(사용자 확정).
//
// pelletsPerShot: 특수공격이 아니라 기본 사격 자체가 트리거 한 번(fireDelay 한 번)에
// 탄약을 그만큼씩 소모하며 여러 발을 동시에 쏜다. 지금은 쓰는 무기가 없다 — 스프레이가 쓰다가
// v0.195.1에서 점사(burstCount)로 바뀌었다(아래 spray). 코드는 그대로 둔다(관리자 밸런스 패치 칸).
// burstCount: 트리거 한 번에 그만큼을 burstFireDelay 간격으로 한 발씩 이어 쏜다(점사소총 · 스프레이).
const DEFAULT_WEAPONS = {
  assaultRifle: {
    id: "assaultRifle",
    name: "돌격소총",
    slot: 1,
    maxAmmo: 66,
    reloadChunk: 22,
    reloadTime: 2.1, // 밸런스 패치 v0.164.10(사용자 확정) — 2초에서 너프
    fireDelay: 0.12, // 밸런스 패치 v0.173.2(사용자 확정) — 0.095초에서 너프(그 전 v0.164.10에 0.15초에서 크게 버프)
    bodyDamage: 11,
    headDamage: 22,
    // 특수공격("다음 8발 데미지 2배")은 사용자 확정으로 제거했다 — 1번 슬롯 무기들은
    // 이제 기본 사격만 한다(보조 동작 키를 눌러도 아무 효과가 없다).
    zoomFov: 55, // 문서 미기재 — 조준 확정값 (CAMERA.fov 75˚ 기준)
    scope: "reddot", // 적색 도트 사이트 — 시야를 가리지 않는다
  },
  burstRifle: {
    id: "burstRifle",
    name: "점사소총",
    slot: 1,
    maxAmmo: 27,
    reloadChunk: 9,
    reloadTime: 2, // 밸런스 패치 v0.164.10(사용자 확정) — 2.15초에서 버프
    // 문서 "한번에 나오는 발의 수: 3발"을 진짜 점사(따따딱 3발 후 대기)로 구현한다 —
    // burstFireDelay가 점사 "안"의 발과 발 사이 간격, fireDelay는 점사를 다 쏜 뒤 다음
    // 점사까지의 대기시간(문서 미기재 — 설계 결정, 0.6초로 확정).
    burstCount: 3,
    burstFireDelay: 0.17, // 밸런스 결정 — 0.255초에서 버프 (v0.3.0에서는 0.4초→0.255초로 버프했었다)
    fireDelay: 0.6, // 문서 미기재 — 점사 사이 대기시간 확정값 (설계 결정)
    bodyDamage: 15,
    headDamage: 25,
    // 특수공격("즉시 9발 연사")은 사용자 확정으로 제거했다 — 1번 슬롯 무기들은 이제
    // 기본 사격만 한다(보조 동작 키를 눌러도 아무 효과가 없다).
    zoomFov: 50, // 문서 미기재 — 조준 확정값
    scope: "holo", // 홀로그래픽 사이트(원 + 셰브론)
    price: 50, // 가격 인상(사용자 확정, 2026-12 — 보석 1개가 100원이 되면서) — 35개에서 인상. 이전 — 밸런스 결정(사용자 확정) — 원래 30개였다가 상승
  },
  // 활(사용자 요청 — "활도 넣어줘"). 1번 슬롯 중 **유일하게 발사 방식이 다른 무기**다:
  // 트리거를 누르는 동안 시위를 당기고(충전), 떼는 순간 쏜다. 당긴 시간이 길수록 높은
  // 단계의 데미지가 나간다 — 그래서 bodyDamage/headDamage 대신 chargeStages 표를 쓴다.
  // 수치는 0. 설계/5. 아이템/총기류/1. 1번 슬롯 (메인무기).md "활" 그대로다.
  //
  // bodyDamage/headDamage도 함께 둔다 — 이 값을 모르는 코드(무기 상점 비교표·관리자
  // 통계 등)가 참조할 때를 위한 안전한 기본값으로, **최고 단계(3단계)** 값을 적어 둔다.
  // 실제 판정은 항상 chargeStages가 우선한다(weapons.js의 releaseCharge).
  bow: {
    id: "bow",
    name: "활",
    slot: 1,
    maxAmmo: 20,
    reloadChunk: 1, // 한 발씩 재어 쏜다 — 한 발 쏘면 바로 재장전이 필요하다
    reloadTime: 0.28, // 밸런스 패치 v0.173.2(사용자 확정) — 0.45초에서 버프
    fireDelay: 0.35, // 밸런스 패치 v0.164.10(사용자 확정) — 0.34초에서 너프
    bodyDamage: 75, // = 3단계(최고) 몸통
    headDamage: 100, // = 3단계(최고) 얼굴
    // 단계별 충전 시간과 데미지(설계 확정) — time은 "이 시간 이상 당기면 이 단계"다.
    // 충전 시간은 사용자 확정으로 늘렸다(0.3 · 0.5 · 1초 → 0.5 · 0.8 · 1.3초).
    chargeStages: [
      { time: 0, body: 10, head: 20 },    // 0단계 — 충전 없이 즉시 발사
      { time: 0.5, body: 25, head: 40 },  // 1단계
      { time: 0.8, body: 50, head: 75 },  // 2단계
      { time: 1.3, body: 75, head: 100 }, // 3단계(최고) — 밸런스 패치 v0.173.2(사용자 확정), 몸통 60 · 얼굴 90에서 버프
    ],
    zoomFov: 45, // 문서 미기재 — 조준 확정값. 스나이퍼(20)보다 약하고 돌격소총(55)보다 강하다
    scope: "bowsight", // 핀 사이트 — 수직으로 늘어선 핀 세 개
    price: 20, // 가격 인상(사용자 확정, 2026-12 — 보석 1개가 100원이 되면서) — 15개에서 인상. 이전 — 밸런스 패치 v0.143.2(사용자 확정) — 보석 10개에서 인상
    // "활 정식 출시는 10월 25일 오후 9시"(사용자 확정) — 칼·워혼·낫·미니건과 같은 출시
    // 예정 타이머 방식이다. 그때까지 상점에서 잠겨 있고 남은 시간이 표시된다(관리자
    // 계정은 출시일과 무관하게 먼저 살 수 있다 — profile.js의 isReleased).
    releaseAt: "2026-10-25T21:00:00+09:00",
  },

  sniper: {
    id: "sniper",
    name: "스나이퍼",
    slot: 1,
    maxAmmo: 16,
    reloadChunk: 4,
    reloadTime: 4, // 밸런스 패치 v0.164.10(사용자 확정) — 3.1초에서 너프
    fireDelay: 2, // 밸런스 패치 v0.173.2(사용자 확정) — 2.16초에서 버프(그 전 v0.164.10에 1.55초에서 너프)
    bodyDamage: 55, // 밸런스 패치 v0.160.5(사용자 확정) — 60에서 너프
    headDamage: 200, // 밸런스 패치(사용자 확정, 2026-11 — "스나이퍼 ... 헤드샷 200데미지") — 175에서 버프, 체력 200이라 헤드샷 한 방이면 쓰러진다
    // 특수공격("다음 1발 데미지 2배, 헤드샷 제외")은 사용자 확정으로 제거했다 — 1번
    // 슬롯 무기들은 이제 기본 사격만 한다(보조 동작 키를 눌러도 아무 효과가 없다).
    zoomFov: 20, // 문서 미기재 — 조준 확정값. 스코프 배율이 가장 강하다
    scope: "sniper", // 망원 조준경 — 통 바깥이 캄캄해지고 밀도트가 있다
    price: 85, // 가격 인상(사용자 확정, 2026-12 — 보석 1개가 100원이 되면서) — 70개에서 인상. 이전 — 밸런스 결정(사용자 확정) — 원래 65개였다가 상승
  },
  rpg: {
    id: "rpg",
    name: "RPG",
    slot: 1,
    maxAmmo: 14, // 밸런스 패치 v0.164.10(사용자 확정) — 12발에서 버프
    reloadChunk: 2,
    reloadTime: 1.3, // 밸런스 패치 v0.164.10(사용자 확정) — 1.55초에서 버프
    fireDelay: 0.52, // 밸런스 패치 v0.173.2(사용자 확정) — 0.48초에서 너프(그 전 v0.157.0에 0.43초에서 늘렸다)
    bodyDamage: 35, // 밸런스 패치 v0.164.10(사용자 확정) — 40에서 너프
    headDamage: 70, // 밸런스 패치 v0.164.10(사용자 확정) — 80에서 너프
    // 히트스캔이 아니라 실제로 날아가다 상대나 바닥에 닿으면 터지는 발사체다 — main.js의
    // fireRocket()/updateRockets()가 처리한다(수류탄과 같은 { throw: true } 경로를 쓰되,
    // 재장전은 일반 무기처럼 그대로 된다 — 수류탄의 throwable과 달리 projectile은 재장전
    // 로직에 영향을 주지 않는다). 직격(직격 판정 반경 안)이면 body/headDamage, 그 밖에도
    // explosionRadius 안이면 스플래시로 bodyDamage를 받는다(문서 미기재 — 설계 결정).
    projectile: true,
    // 폭발 반경(사용자 요청 — "RPG 범위를 넓혀주고") — 6에서 11로. 대신 **거리에 따라 줄어든다**:
    // 예전 반경(6) 안은 예전과 똑같이 몸통 데미지 그대로, 그 밖은 바깥 끝(11)에서 절반이 될 때까지
    // 고르게 준다(splashFullRadius·splashEdgeRatio). 그래서 예전에 맞던 거리에서 약해지는 곳은 없고,
    // 맞는 범위만 넓어진다. 벽·엄폐물 뒤에 있으면 폭발이 가려져 안 맞는다(더 리얼하게 — 같은 요청).
    explosionRadius: 11,
    splashFullRadius: 6,
    splashEdgeRatio: 0.5,
    // 로켓 비행(더 리얼하게 — 같은 요청) — 발사관을 떠날 땐 느리다가(launch) 추진기가 붙으며
    // boostTime 동안 순항 속도(rocketSpeed)까지 붙는다. 예전 등속 120과 100유닛을 가는 시간이 거의
    // 같다(약 0.81초 ↔ 0.83초). 수명은 저격 맵(길이 440)도 가로지르게 3초에서 4.5초로.
    rocketLaunchSpeed: 80,
    rocketSpeed: 135,
    rocketBoostTime: 0.35,
    rocketLife: 4.5,
    // 특수공격("한발 대신 두발이 나간다")은 사용자 확정으로 제거했다 — 1번 슬롯 무기들은
    // 이제 기본 사격만 한다(보조 동작 키를 눌러도 아무 효과가 없다). 폭발 자체의 넉백·띄우기(아래
    // knockback/launchStrength)는 특수공격이 아니라 로켓 폭발 자체의 상시 효과라 그대로 둔다.
    // 상대가 맞으면 뒤로 밀려난다(문서) — 정도는 문서 미기재라 설계 결정. main.js가 이
    // 값을 opponent.applyKnockback()에 그대로 넘긴다. 자기가 쏜 발에 안 맞는 건 전역
    // "프렌들리 파이어 없음" 규칙으로 이미 보장된다(2. 게임 시스템.md).
    knockback: 18,
    // 폭발 반경 안에 있으면(상대든 자기 자신이든) 공중으로 띄워졌다가 중력으로 떨어진다
    // (사용자 확인 완료 — 문서 미기재, 설계 결정). 자기 자신은 데미지는 안 받고 이 효과만
    // 받는다 — 무료 로켓 점프. CHARACTER.jumpSpeed(55)보다 약간 세게 잡았다.
    launchStrength: 70,
    // 로켓 점프(사용자 요청 — "자신을 향해 땅에 쏘면 좀 더 많이 뜨고, 더 멀리 날라간다", "RPG 날라가는 범위를
    // 좀 더"). 몸 가운데에서 selfFullRadius 안에서 터지면 100%, 폭발 반경 끝까지 고르게 준다 — 뜨는 높이는 이륙 속도²/(2×중력)라 92면 약 19(예전 70은 11, 천장 30보다
    // 낮다). selfPush는 폭발 반대쪽(바로 발밑이면 누르는 쪽, 그것도 없으면 보는 쪽)으로 밀어내는 수평
    // 속도, selfPushMax는 연달아 터뜨려도 넘지 못하는 상한이다 — **3. 서버/anticheat.py의
    // BLAST_SPEED_BONUS와 같은 값으로 맞춘다.** 공중에선 selfAirDrag로 서서히, 착지하면
    // selfGroundFriction으로 금방 잦아든다.
    selfLaunchStrength: 92,
    selfPush: 75,
    selfPushMax: 95,
    selfFullRadius: 5,
    // 로켓 점프가 닿는 거리(설계 결정, 사용자 지적 — "2번째로 쏘는 발이 자기쪽으로 땅으로 쏴도 씹히는 문제"). 예전엔 폭발 반경
    // (explosionRadius)을 그대로 썼는데, 관리자 밸런스 패치로 폭발 반경을 2로 줄이자 공중에서 발밑 바닥에 쏘는 두 번째 로켓 점프가
    // 늘 닿지 않았다 — 피해 반경과 떼어 예전 폭발 반경(11)을 기본으로 둔다. 관리자 페이지에서 따로 바꿀 수 있다.
    selfBlastRadius: 11,
    selfAirDrag: 0.8,
    selfGroundFriction: 9,
    zoomFov: 58, // 문서 미기재 — 조준 확정값. 정밀 조준용 무기가 아니라 약하게만 좁힌다
    scope: "ladder", // 거리 가늠 사다리 조준기
    price: 65, // 가격 인상(사용자 확정, 2026-12 — 보석 1개가 100원이 되면서) — 45개에서 인상. 이전 — 밸런스 결정(사용자 확정) — 원래 25개였다가 상승
  },
  // 폭탄 런처(사용자 요청 — "폭탄 런처 추가해주고", 0. 설계/5. 아이템/총기류/1. 1번 슬롯 (메인무기).md). 둥근 폭탄을
  // 포물선으로 쏜다 — 벽에는 튕기고, 적이나 땅에 닿으면(사용자 확정 — "땅에 닿으면 즉시 터짐") 또는 fuseTime이 지나면
  // 터진다. 곧게 날아가는 RPG와 쓰임이 다르다.
  // 탄창·재장전·데미지·딜레이는 설계 문서 그대로이고, 비행과 폭발 범위는 설계 결정이다. 폭발은 RPG와 같은 코드(거리
  // 감쇠·엄폐물)를 쓴다. 자기를 띄우지는 않는다 — 문서의 "공중부양"은 없어진 특수공격이다.
  bombLauncher: {
    id: "bombLauncher",
    name: "폭탄 런처",
    slot: 1,
    maxAmmo: 15,
    reloadChunk: 5,
    reloadTime: 2, // 밸런스 패치 v0.164.10(사용자 확정) — 2.5초에서 버프
    fireDelay: 0.78, // 밸런스 패치 v0.173.2(사용자 확정) — 1초에서 버프
    bodyDamage: 40,
    headDamage: 70, // 밸런스 패치 v0.173.2(사용자 확정) — 75에서 너프
    projectile: true,
    launchSpeed: 100,
    launchLift: 9, // 위로 더 주는 속도 — 조준점보다 살짝 높게 떠서 포물선을 그린다
    fuseTime: 1.4,
    explosionRadius: 9,
    splashFullRadius: 4,
    splashEdgeRatio: 0.5,
    knockback: 20,
    launchStrength: 40,
    zoomFov: 60,
    scope: "iron",
    // 사용자 확정 — "정식 출시는 11월 15일이고 ... 보석으로는 350개, 나올때". 시각을 주지 않아 KST 자정으로 잡았다
    // (강력 총과 같은 관례).
    price: 425, // 가격 인상(사용자 확정, 2026-12 — 보석 1개가 100원이 되면서) — 350개에서 인상.
    releaseAt: "2026-11-15T00:00:00+09:00",
  },
  paintballGun: {
    id: "paintballGun",
    name: "페인트볼 건",
    slot: 1,
    maxAmmo: 36,
    reloadChunk: 12,
    reloadTime: 1.65,
    fireDelay: 0.26, // 밸런스 패치 v0.164.9(사용자 확정) — 0.75에서 크게 버프, 대신 한 발이 약해졌다
    bodyDamage: 18, // 밸런스 패치 v0.164.9(사용자 확정) — 25에서 너프
    headDamage: 35, // 밸런스 패치 v0.164.9(사용자 확정) — 40에서 너프
    // 특수공격("다음 1발 데미지 3배")은 사용자 확정으로 제거했다 — 1번 슬롯 무기들은
    // 이제 기본 사격만 한다(보조 동작 키를 눌러도 아무 효과가 없다).
    zoomFov: 52, // 문서 미기재 — 조준 확정값
    scope: "bracket", // 장난감 총이라 정밀 조준기가 아니라 꺾쇠만
    price: 450, // 가격 인상(사용자 확정, 2026-12 — 보석 1개가 100원이 되면서) — 350개에서 인상. 이전 — 0. 무기 개요.md — 보석 350개
  },
  flamethrower: {
    id: "flamethrower",
    name: "화염방사기",
    slot: 1,
    // "총 화염:100"이 곧 maxAmmo다 — 탄창/예비탄약 구분이 없는 단일 자원이라 reloadChunk를
    // 안 둔다(그래서 resetAmmo가 시작부터 100 꽉 채운 채로 시작하고, 재장전 UI에도
    // "장전/예비"가 아니라 화염 수치 하나만 뜬다).
    maxAmmo: 100,
    fireDelay: 0.09, // 1화염의 딜레이 — 밸런스 패치 v0.173.2(사용자 확정), 0.15에서 버프(그 전엔 0.13에서 너프하며 범위를 넓혔다 — 아래 flameRadius)
    bodyDamage: 11, // 밸런스 패치 v0.142.1(사용자 확정) — 9에서 버프
    headDamage: 11, // 문서에 헤드샷 구분이 없다 — 부위 무관 고정 데미지(다른 총들과의 의도된 예외)
    // "화염을 발사하는 근접 무기"(사용자 확정, 문서 미기재) — 사거리 제한 없는 히트스캔이
    // 아니라 이 거리 안에서만 맞는다. def.melee는 아니다(탄약 소모·자동 회복은 그대로
    // 필요하다) — main.js의 hitscan(weapon.def.range)이 이 값을 그대로 사거리 상한으로 쓴다.
    // 최초 14 → "불이 너무 과하다"는 피드백에 8로 줄였는데, 이번엔 "너무 짧다"는 피드백을
    // 받았다. 실제 원인은 사거리가 아니라 화염 이펙트 원기둥의 방향이 거꾸로 돼 있어 넓은
    // 쪽이 카메라 바로 앞에 있었던 것(아래 flameStreamMesh 주석 참고) — 그건 따로 바로잡고,
    // 사거리는 주먹(7)보다 확실히 길게 느껴지되 다른 총들의 무제한 사거리보다는 짧은 12로
    // 다시 늘렸다.
    range: 18, // 밸런스 패치 v0.173.2(사용자 확정) — 14에서 버프
    // 불길의 범위 — 사거리 끝에서 불길 반지름(사용자 요청 — "범위가 좀 더 넓어진다"). 예전엔 조준선 한 줄만 맞아서 불길 안에 서 있어도 안 맞았다.
    // 이제 총구에서 이 반지름까지 벌어지는 원뿔이 판정이고(main.js의 flameScan), 보이는 불길도 같은 크기다(weaponFx.js, 예전엔 1.6).
    flameRadius: 2,
    // R키 수동 재장전이 없다(weapons.js의 def.autoRegen) — 안 쏘고 있으면 2.5초마다 10씩
    // 저절로 찬다("재장전 대기 시간(10화염):3초"를 그대로 회복 주기로 옮겼다).
    autoRegen: true,
    regenAmount: 10,
    regenInterval: 2.5, // 밸런스 패치 v0.164.10(사용자 확정) — 3초에서 버프
    // 특수공격("3초동안 죽지 않는다")은 사용자 확정으로 제거했다 — 1번 슬롯 무기들은
    // 이제 기본 사격만 한다(보조 동작 키를 눌러도 아무 효과가 없다).
    // zoomFov 없음 — 근접 무기로 확정되면서 조준경 컨셉과 안 맞는다(0. 무기 개요.md
    // "조준(스코프) 확정"도 원거리 무기 기준이다).
    price: 375, // 가격 인상(사용자 확정, 2026-12 — 보석 1개가 100원이 되면서) — 275개에서 인상. 이전 — 밸런스 결정(사용자 확정) — 원래 300개였다가 하락
    // "22시간 뒤 출시"(사용자 확정, 문서 미기재) — 구현 시각(2026-09-22 00:51 KST) 기준
    // 22시간 뒤인 2026-09-22 23:00 KST로 확정했다. 강력 총(releaseAt)과 같은 방식.
    releaseAt: "2026-09-22T23:00:00+09:00",
  },
  // 문서의 "총 탄창:150발, 한번에 장전되는 발의 수:150발"을 그대로 쓰면 예비 탄약이
  // 0이 되어 탄창을 한 번 다 쓰면 다시는 재장전할 수 없다 — 이건 "0. 무기 개요.md"의
  // "재장전 방식 확정"에 이미 "실제로 만들 때는 수치를 다시 정해야 한다"고 미리 지적해 둔
  // 알려진 한계다. 한 번 더 재장전할 수 있게 예비 탄약 150을 추가로 얹어 총 탄창을 300으로
  // 확정한다(설계 결정) — 클립 크기(150)·재장전 시간(5초)·데미지·딜레이는 문서 그대로다.
  // zoomFov 없음 — 정밀 조준용이 아니라 퍼붓는 무기라 스프레이·강력 총과 같은 이유로
  // 조준 대상에서 뺐다(0. 무기 개요.md "조준(스코프) 확정" 목록에도 없었다).
  minigun: {
    id: "minigun",
    name: "미니건",
    slot: 1,
    maxAmmo: 300,
    reloadChunk: 150,
    reloadTime: 4.15, // 밸런스 패치 v0.142.1(사용자 확정) — 3.98초에서 너프
    fireDelay: 0.075, // 밸런스 패치 v0.173.2(사용자 확정) — 0.1초에서 버프
    bodyDamage: 4,
    headDamage: 9, // 밸런스 패치 v0.164.10(사용자 확정) — 8에서 버프
    price: 500, // 가격 인상(사용자 확정, 2026-12 — 보석 1개가 100원이 되면서) — 400개에서 인상. 이전 — 0. 무기 개요.md — 보석 400개
    // "9월 30일 오후 9시 출시"(사용자 확정) — 칼·워혼·낫과 같은 출시 예정 타이머 방식.
    releaseAt: "2026-09-30T21:00:00+09:00",
  },
  // 현질 무기(사용자 요청 — "현질 무기 만들어줘 ... 가격은 1500 보석 또는 20만원", 이후
  // "너무 비싸다"는 피드백으로 7,500원까지 내리고 "보석으로 못 삼"이라고 확정 — 보석
  // 가격은 없고 오직 현금으로만 산다). 현금 결제는 패스 · 판매 상품과 같은 흐름이다
  // (3. 서버/weapon_prices.py의 WEAPON_CASH_PRICES_WON,
  // payments.py 참고). 보석 가격(price)이 없다 — profile.js의 isUnlocked가
  // cashPriceWon도 "공짜가 아닌 무기"로 보도록 함께 고쳤다(안 그러면 price 없는 무기를
  // 기본 무기로 취급해 누구나 공짜로 쓰게 된다).
  // "산탄총인데 상대랑 가까이 있을수록 데미지가 더 세지고 멀리 떨어져있을수록 더
  // 데미지가 적게"(사용자 요청) — 다른 총들과 달리 bodyDamage/headDamage가 고정값이
  // 아니라 damageFalloff로 거리에 따라 선형 보간된다(main.js의 applyDamage). 아래
  // bodyDamage/headDamage는 falloff를 모르는 코드가 참조할 때를 위한 안전한 기본값
  // (= 근거리 값)일 뿐, 실제 판정은 항상 damageFalloff를 우선한다.
  shotgun: {
    id: "shotgun",
    name: "산탄총",
    slot: 1,
    maxAmmo: 21, // 밸런스 패치 v0.164.9(사용자 확정) — 18에서 버프
    reloadChunk: 7, // 밸런스 패치 v0.164.9(사용자 확정) — 6에서 버프
    reloadTime: 1.85, // 밸런스 패치 v0.164.9(사용자 확정) — 2.5에서 버프
    fireDelay: 0.9, // 밸런스 패치 v0.164.9(사용자 확정) — 0.78에서 너프. 1번 슬롯 중 가장 느린 연사(미니건 0.1초의 반대편)
    bodyDamage: 70,
    headDamage: 140,
    // 거리 기준(유닛)과 그 기준에서의 몸통/헤드 데미지 — 4유닛(근접) 이내면 near 값
    // 그대로, 18유닛(멀리) 이상이면 far 값까지 떨어지고, 그 사이는 선형 보간한다(문서
    // 미기재 — 설계 결정, 가장 비싼 무기답게 근접에서는 스나이퍼 헤드샷(150)에 버금가되
    // 멀어지면 핸드건 수준으로 약해진다).
    damageFalloff: { nearDist: 4, farDist: 18, bodyNear: 70, bodyFar: 15, headNear: 140, headFar: 30 },
    cashPriceWon: 7500, // 사용자 확정 — 처음엔 20만원이었으나 "너무 비싸다"는 피드백으로 인하
    // zoomFov 없음 — 근접에서 강력한 무기라는 컨셉상 정밀 조준용이 아니다(스프레이·
    // 화염방사기·강력 총·미니건과 같은 이유).
  },
  handgun: {
    id: "handgun",
    name: "핸드건(권총)",
    slot: 2,
    maxAmmo: 40,
    reloadChunk: 20,
    reloadTime: 1.0,
    fireDelay: 0.5, // 밸런스 패치 v0.173.2(사용자 확정) — 0.3초에서 너프
    bodyDamage: 10, // 밸런스 패치 v0.173.2(사용자 확정) — 9에서 버프
    headDamage: 15,
    // 특수공격("한번에 5발이 나간다")은 사용자 확정으로 제거했다 — 보조 동작 키를 눌러도
    // 아무 효과가 없다(1번 슬롯 특수공격 제거에 이어 핸드건도 추가로 없앴다).
    zoomFov: 60, // 문서 미기재 — 조준 확정값
    scope: "iron", // 조준경이 아니라 가늠쇠(앞 기둥 + 뒤 홈)
  },
  spray: {
    id: "spray",
    name: "스프레이",
    slot: 2,
    maxAmmo: 60,
    reloadChunk: 20,
    reloadTime: 0.7,
    // 사용자 요청(v0.195.1) — "스프레이도 4발 동시 X, 따다다닥". 예전엔 pelletsPerShot: 4로 트리거 한 번에 4발이 한꺼번에
    // 나갔다. 이제 점사소총처럼 한 발씩 0.065초 간격으로 이어 나간다. fireDelay는 마지막 발 뒤 다음 점사까지의 대기라,
    // 한 번 쏘는 주기(3 × 0.065 + 0.655 = 0.85초)와 4발 총 피해는 예전과 같다. 대기 시간은 프레임 단위로 올림되므로
    // (60fps에서 0.07초는 5프레임 = 0.083초) 간격을 4프레임(0.067초) 안에 들게 잡았다 — 60fps 실제 주기 약 0.87초.
    burstCount: 4,
    burstFireDelay: 0.065,
    fireDelay: 0.655,
    bodyDamage: 8,
    headDamage: 16,
    price: 10, // 가격 인상(사용자 확정, 2026-12 — 보석 1개가 100원이 되면서) — 5개에서 인상. 이전 — 0. 무기 개요.md — 보석 5개
    // zoomFov 없음 — 0. 무기 개요.md "조준(스코프) 확정"에 2번 슬롯 중 핸드건만 조준 대상으로 명시.
  },
  strongGun: {
    id: "strongGun",
    name: "강력 총",
    slot: 2,
    maxAmmo: 6, // 밸런스 패치 v0.164.9(사용자 확정) — 4에서 버프
    reloadChunk: 1,
    reloadTime: 0.7, // 밸런스 패치 v0.173.2(사용자 확정) — 0.63초에서 너프
    fireDelay: 0.655, // 밸런스 패치 v0.164.9(사용자 확정) — 0.6에서 너프
    bodyDamage: 50,
    headDamage: 100,
    price: 75, // 가격 인상(사용자 확정, 2026-12 — 보석 1개가 100원이 되면서) — 60개에서 인상. 이전 — 밸런스 결정(사용자 확정) — 원래 75개였다가 하락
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
    maxAmmo: 200, // 밸런스 패치 v0.164.16(사용자 확정) — 180발에서 버프(그 전 120발, 100발)
    reloadChunk: 100, // 밸런스 패치 v0.164.16(사용자 확정) — 60발에서 버프
    reloadTime: 1.85,
    fireDelay: 0.075,
    bodyDamage: 3, // 밸런스 패치 v0.143.1(사용자 확정) — 연사를 두 배 가까이 올리고 한 발 데미지를 절반으로
    headDamage: 5,
    price: 150, // 가격 인상(사용자 확정, 2026-12 — 보석 1개가 100원이 되면서) — 120개에서 인상. 이전 — 밸런스 패치 v0.164.16(사용자 확정) — 보석 80개에서 인상(그 전 40개). 3. 서버/weapon_prices.py와 같은 값으로 맞춘다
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
    range: 9, // 밸런스 패치 v0.164.9(사용자 확정) — 7에서 버프
    meleeAngle: 45,
    fireDelay: 0.5, // 밸런스 패치 v0.164.9(사용자 확정) — 0.6에서 버프
    bodyDamage: 25,
    headDamage: 25,
  },
  // 문서의 "위로 올라가는데 쓰는 이동기 무기"(근접 무기이기도 하다) — 사거리·각도·딜레이는
  // 문서 미기재라 주먹과 동일하게 맞췄다(설계 결정, 칼과 같은 이유). 이동기 부분은
  // special.dashStrength로 구현했다(weapons.js) — "쳐다보는 방향으로 대쉬"(사용자 확정)가
  // 되도록, 조준 방향의 수직 성분은 player.js의 velocityY(점프와 같은 물리)에, 수평
  // 성분은 슬라이딩과 같은 "일정 시간 강제 이동" 패턴에 얹는다(player.js의 applyDash).
  // 세기(처음 90, 그다음 110, 지금 135)는 문서 미기재라, "이동기"라는 무기의 핵심 용도에 맞춰 RPG의 로켓 점프
  // 부수 효과(70)보다 확실히 세게 잡았다(설계 결정).
  scythe: {
    id: "scythe",
    name: "낫",
    slot: 3,
    melee: true,
    range: 7,
    meleeAngle: 45,
    fireDelay: 0.6,
    bodyDamage: 34, // 밸런스 패치 v0.160.2(사용자 확정) — 30에서 버프
    headDamage: 34,
    // 밸런스 패치 v0.160.2(사용자 확정 — "좀 더 위로, 더 멀리 대쉬") — 세기 90에서 올렸다. 높이는 세기의 제곱이라 약 1.5배가
    // 된다(18에서 27). 대기 시간은 3초에서 2.5초로 버프.
    // 밸런스 패치 v0.170.4(사용자 요청 — "낫을 쓸때 더 위로, 더 멀리") — 세기 110에서 135로, 지속 시간(CHARACTER.dashDuration)
    // 0.3초에서 0.36초로 올렸다. 높이는 약 1.5배(45˚로 쓰면 14에서 21), 수평 거리도 약 1.5배(16에서 24)가 된다. 첫 순간 속도
    // 135는 서버가 대쉬 직후 봐주는 속도 상한(95.2 + 95)보다 낮다(3. 서버/anticheat.py).
    special: { dashStrength: 135, cooldown: 2.5 },
    // 무기 진행도 · 무기 리더보드는 **대쉬 횟수**로 센다(사용자 요청 — "낫은 대쉬 횟수", src/weaponProgress.js의 progressKind)
    progressBy: "dashes",
    price: 55, // 가격 인상(사용자 확정, 2026-12 — 보석 1개가 100원이 되면서) — 40개에서 인상. 이전 — 0. 무기 개요.md — 보석 40개
    releaseAt: "2026-09-26T15:30:00+09:00",
  },
  // 문서(0. 설계/5. 아이템/총기류/3. 3번 슬롯 (유틸리티).md)에 있는 "이동속도가 조금 더
  // 빨라지는" 근접 무기. moveSpeedBonus는 이 무기를 들고 있는 동안 CHARACTER.moveSpeed에
  // 더해지는 값(player.js의 update)이고, backstabDamage는 상대가 나에게 등을 보이고 있을
  // 때만 적용되는 별도 데미지다(main.js의 applyDamage/isBackstab) — bodyDamage(앞)와는
  // 다른 값이라 headDamage 자리에 넣지 않고 새 필드로 분리했다. 사거리·각도·1회 공격
  // 딜레이는 문서 미기재라 주먹과 동일하게 맞췄다(설계 결정, 근거 없이 임의로 다르게 만들
  // 이유가 없다고 판단). "3일 뒤 오후 11시 출시"(사용자 확정)는 강력 총·화염방사기와 같은
  // 방식으로 지시 시각(2026-09-23 KST) 기준 확정한 값이다.
  knife: {
    id: "knife",
    name: "칼",
    slot: 3,
    melee: true,
    range: 7,
    meleeAngle: 45,
    fireDelay: 0.6,
    bodyDamage: 40, // 밸런스 패치 v0.164.9(사용자 확정) — 50에서 너프
    headDamage: 40, // 근접무기는 부위 구분 판정이 없어 실질적으로 안 쓰인다(주먹과 같은 이유)
    backstabDamage: 200, // 밸런스 패치(사용자 확정, 2026-11 — "칼 ... 뒤찌르기 200데미지") — 160에서 버프, 체력 200이라 뒤찌르기 한 방이면 쓰러진다
    moveSpeedBonus: 15, // 밸런스 패치 v0.164.9(사용자 확정) — 10에서 버프
    price: 45, // 가격 인상(사용자 확정, 2026-12 — 보석 1개가 100원이 되면서) — 30개에서 인상. 이전 — 0. 무기 개요.md — 보석 30개
    releaseAt: "2026-09-26T23:00:00+09:00",
  },
  medkit: {
    id: "medkit",
    name: "메디킷",
    slot: 3,
    heal: true,
    maxAmmo: 1, // 1라운드당 일회용 — 빠른 치유/섬세한 치유 중 하나만 쓸 수 있다
    quickHeal: 25,
    carefulHeal: 50,
    // 섬세한 치유는 붕대를 감는 데 5초가 걸리고, 다 감아야 들어온다(사용자 확정 — "치유까지는
    // 5초"). 그동안 무기를 바꾸거나 죽으면 취소되고 충전은 남는다.
    carefulHealTime: 5,
    // 밸런스 패치(사용자 확정, 2026-12 — "메디킷을 쓰는 동안 상대가 쏜 뭔가에 맞으면 캔슬된다. (쓰던 붕대가 같이 사라진다)") —
    // 붕대를 감는 동안 **상대에게 맞으면**(총 · 폭발 · 근접 · 스토퍼, 피해가 0이어도) 끊기고 **충전도 사라진다**(그 라운드에 메디킷을
    // 다시 못 쓴다). 내 폭발물 · 낙하처럼 상대가 아닌 원인은 끊지 않는다(src/main.js의 damageLocalPlayer → interruptBandage).
    cancelOnHit: true,
    // 체력이 이 값 이하일 때만 쓸 수 있다(사용자 확정, 2026-12 — "메디킷은 체력(HP) 100 이하에서만 쓸수 있다. (그 이상에서는 사용이
    // 안된다)"). 최대 체력이 200이라 반 넘게 남았으면 빠른 · 섬세한 치유 모두 막힌다(src/main.js의 medkitBlocked). 붕대를 감기 시작한
    // 뒤에는 따지지 않는다.
    maxUseHP: 100,
    fireDelay: 0.4,
    price: 300, // 가격 인상(사용자 확정, 2026-12 — 보석 1개가 100원이 되면서) — 200개에서 인상. 이전 — 0. 무기 개요.md — 보석 200개
  },
  grenade: {
    id: "grenade",
    name: "수류탄",
    slot: 3,
    throwable: true,
    // 누르는 동안 겨누고 떼는 순간 던진다(사용자 요청 — "때면은 던져지게"). 활의
    // chargeStages와 같은 입력 구조를 쓰지만, 수류탄은 오래 들고 있어도 세지지 않는다 —
    // 그래서 단계 표가 아니라 이 표식만 둔다(weapons.js의 releaseCharge).
    windup: true,
    maxAmmo: 3, // 문서에 개수 명시 없음 — 라운드당 3개로 확정 (설계 결정)
    throwSpeed: 70, // 문서 미기재, 임의값
    // 날아가는 동안 받는 중력 — 몸의 중력(CHARACTER.gravity)에 곱한다. 0.5 → 0.2(사용자 요청 — "수류탄을 훨씬 더 멀리 던질 수
    // 있고") — 같은 던지는 속도로 2.5배 멀리 날아간다. 던지는 속도(throwSpeed)는 서버의 밸런스 패치가 덮어쓰고 있을 수 있어,
    // 멀리 나가게 하는 일은 이 값이 맡는다(0. 설계/5. 아이템/총기류/3. 3번 슬롯 (유틸리티).md "수류탄").
    gravityScale: 0.2,
    damage: 65, // 밸런스 패치 v0.160.7(사용자 확정) — 75에서 너프
    // 폭발 반경 — 설계 문서 미기재, 이번에 확정(설계 결정). C4(13)보다 좁다: C4는
    // 설치형이고 수류탄은 던지는 것이라 C4가 더 넓은 게 맞다.
    explosionRadius: 9,
    // 무기 진행도 · 무기 리더보드는 **맞힌 횟수**로 센다(사용자 요청 — "수류탄은 맞춘 횟수") — 터져서 상대 한 명에게 피해가 들어갈
    // 때마다 1(한 번에 둘을 맞히면 2). 던지기만 해서는 세지 않는다(src/weaponProgress.js의 progressKind)
    progressBy: "hits",
    fuseTime: 3, // 던진 뒤 터지기까지(초) — 바닥에 닿아도 사라지지 않고 이 시간에 터진다. 다만 땅(바닥 · 엄폐물 윗면)에 닿기 전에는 절대 터지지 않는다 — 공중에서 시간이 다 되면 닿는 순간 터진다
    bounce: 0.45, // 바닥·벽에 튕길 때 남는 속도 비율(사용자 요청 — "바닥으로 사라지지 말고")
    throwWindup: 0.18, // 와인드업(겨누기)에서 손이 뒤로 가는 시간 — 뷰모델 모션용

    fireDelay: 0.6,
    price: 20, // 가격 인상(사용자 확정, 2026-12 — 보석 1개가 100원이 되면서) — 10개에서 인상. 이전 — 0. 무기 개요.md — 보석 10개
  },
  // 데미지 없이 자기 자신에게 이동속도 버프만 주는 순수 유틸리티 — 탄약/재장전 개념이
  // 없고 fireDelay를 "한 번 쓰고 나면 다시 못 쓰는 대기시간"으로 재사용한다(weapons.js의
  // def.speedBoost 분기, 문서: "한번 쓰고 대기 시간:30초"). 버프 적용/해제는
  // player.js의 applySpeedBoost/update가 맡는다. "3일 뒤 오후 10시 출시"(사용자 확정)는
  // 칼과 같은 방식으로 지시 시각(2026-09-25 KST) 기준 확정한 값이다.
  warhorn: {
    id: "warhorn",
    name: "워혼",
    slot: 2, // 사용자 확정(v0.165.1) — "워혼을 2번 슬롯 무기로 바꿔줘". 원래 3번 슬롯(유틸리티)이었다
    speedBoost: { amount: 55, duration: 15 }, // 밸런스 패치 v0.173.2(사용자 확정) — +65 · 12초에서 이동속도는 너프, 지속시간은 버프(그 전 +50 · +35·8초 · +25 · +15·10초)
    fireDelay: 38, // 밸런스 패치 v0.164.9(사용자 확정) — 40에서 버프
    price: 80, // 가격 인상(사용자 확정, 2026-12 — 보석 1개가 100원이 되면서) — 50개에서 인상. 이전 — 밸런스 패치 v0.160.5(사용자 확정) — 45개에서 인상
    releaseAt: "2026-09-28T22:00:00+09:00",
  },
  // 문서: "점프력을 더 올려준다" — 근접 공격(스치면 데미지) 겸 이동기다. 사거리/각도는
  // 문서 미기재라 주먹과 동일하게 맞췄다(설계 결정, 칼·낫과 같은 이유). "1번 쓰고 대기
  // 시간"은 그대로 fireDelay로 쓴다. launchSelf(점프 세기)는 문서 미기재 — "점프력을
  // 더 올려준다"가 이 무기의 핵심 용도라, RPG 로켓 점프(부수 효과, 70)보다는 세게,
  // 순수 이동기인 낫의 대쉬(당시 90, 조준 방향까지 탄다)보다는 살짝 약하게 잡았다(설계 결정).
  // 낫과 달리 방향을 타지 않고 수직으로만 뜬다(main.js의 resolveAction이 fire()가 반환하는
  // melee 배열과 별개로 weapon.def.launchSelf를 보고 player.applyLaunch()를 부른다).
  // hoverDuration(사용자 확정 — 처음 1.5초에서 너프해 0.6초로) — 위로 뜬 뒤 정점에서 바로
  // 떨어지지 않고 그 시간만큼 그 자리에 떠 있다가(중력 없이 고정) 그 뒤에야 정상적으로
  // 떨어진다(player.js의 hoverPending/hoverTimer, `_updateVertical` 참고).
  spring: {
    id: "spring",
    name: "스프링",
    slot: 3,
    melee: true,
    range: 7,
    meleeAngle: 45,
    fireDelay: 1.7, // 밸런스 패치 v0.164.9(사용자 확정) — 2.4에서 버프
    bodyDamage: 25, // 밸런스 패치 v0.164.9(사용자 확정) — 20에서 버프
    headDamage: 25,
    launchSelf: 72, // 밸런스 패치 v0.164.9(사용자 확정) — "덜 높게". 85에서 낮췄다(도달 높이 16.4 → 11.8). RPG 로켓 점프 70보다는 살짝 세다
    hoverDuration: 0.6,
    price: 125, // 가격 인상(사용자 확정, 2026-12 — 보석 1개가 100원이 되면서) — 100개에서 인상. 이전 — 0. 무기 개요.md — 보석 100개
    releaseAt: "2026-10-01T22:00:00+09:00", // 사용자 확정 — 10월 1일 오후 10시
  },
  // C4는 3번 슬롯 무기다(사용자 확정 — "C4는 3번 슬롯 무기야"). 예전엔 슬롯에 속하지
  // 않고 모든 캐릭터가 G키로 상시 쓰는 가젯이었는데, 다른 3번 슬롯 무기들과 똑같이
  // **장착해야만 쓸 수 있는** 무기로 바꿨다(사용자 확정) — G키는 없어지고 좌클릭으로
  // 발 밑에 설치한다.
  //
  // placeable: 쏘는 것도 던지는 것도 아니라 자기 발 밑에 놓는다는 표식이다(weapons.js의
  // fire()와 main.js의 resolveAction이 이 표식을 보고 갈라진다). 탄약이 없고 재사용
  // 대기시간(fireDelay)만으로 쓰는 점은 워혼과 같다 — 그래서 cooldown과 fireDelay가
  // 같은 15초다. cooldown은 관리자 페이지의 "1초당 최대 피해" 계산이 주기로 읽는 값이라
  // 함께 남겨 둔다(3. 서버/admin/admin.js의 maxDpsOf).
  //
  // price 45(사용자 확정 — "가격은 45보석"). 처음에 내가 50으로 제안했던 것을 사용자가
  // 45로 정했다. 수류탄 10 / 칼 30 / 낫·워혼 40 / 스프링 100 / 메디킷 200 사이다.
  // 지뢰(사용자 확정 — "C4는 지뢰로 개편 ... 설치하면 상대가 밟으면 터져. 제한시간은 없어. 단, 개수를 3개. 데미지 60데미지 ->
  // 75데미지", 0. 설계/5. 아이템/총기류/3. 3번 슬롯 (유틸리티).md "지뢰"). id는 저장된 보유 무기·스킨과 맞추려고 "c4" 그대로다.
  c4: {
    id: "c4",
    name: "지뢰",
    slot: 3,
    placeable: true,
    maxAmmo: 3, // 라운드당 3개 — 탄창·재장전 없이 개수만(수류탄과 같다). 라운드가 바뀌면 다시 3개
    explosionDamage: 75,
    explosionRadius: 13,
    triggerRadius: 2.6, // 적의 발이 지뢰 가운데서 이 거리 안에 들어오면 터진다(설계 결정)
    // 무기 진행도 · 무기 리더보드는 **상대가 밟은 횟수**로 센다(사용자 요청 — "기준 변경: 지뢰: 상대가 밟은 횟수", src/weaponProgress.js의 progressKind)
    progressBy: "triggers",
    armTime: 0.8, // 깔고 이만큼 지나야 밟혀서 터진다 — 붙어 선 적 앞에 깔자마자 터지지 않게(설계 결정)
    fireDelay: 1, // 다음 지뢰까지 — 한자리에 셋을 한꺼번에 겹쳐 깔지 못하게(설계 결정)
    price: 75, // 가격 인상(사용자 확정, 2026-12 — 보석 1개가 100원이 되면서) — 55개에서 인상. 이전 — 밸런스 패치 v0.173.2(사용자 확정) — 보석 45개에서 인상
  },
  // 스토퍼(사용자 요청 — "3번 슬롯에 들어가고, 이거는 맞추면 상대를 1.75초 동안 제자리에 묶어놓을 수 있는 무기야. 출시는 정식
  // 출시 하고 나서니까. 아직은 관리자 계정인 wkjwjn 계정에서만 쓸수 있게. 가격은 150보석" → "스턴 건이 아니라, 던지는거야. 그리고
  // 스턴하지는 않고 그냥 못 움직이는것만" → "이름을 '스토퍼'로 바꿔줘" → "밧줄 던지는건데?" · "밧줄이 보여야지" → "아니 밧줄을
  // 잡아서 던지는 거야" · "범위는 한 8" → "묶이는 범위를 12, 던져지는 최대 범위는 15. (중간에 걸리면 거기서 즉시 묶인다)"
  // → "묶이는 범위: 12 -> 20, 던져지는 최대 범위: 15 -> 30",
  // 0. 설계/5. 아이템/총기류/3. 3번 슬롯 (유틸리티).md "스토퍼").
  //
  // 올가미 밧줄이다 — 한쪽 끝을 손에 쥔 채 올가미를 던진다(밧줄이 손을 떠나 날아가지 않는다). 누르는 동안 머리 위에서 올가미를
  // 돌리고(throwable + windup — weapons.js의 releaseCharge), 떼면 올가미가 조준 방향으로 쭉 뻗어 나간다. 밧줄은 range까지 뻗고,
  // 그중 bindRange 안에서 **상대에게 걸리면** 그 자리에서 즉시 그 상대의 다리를 감아 rootSeconds 동안 **움직이지만 못하게** 한다
  // (bindRange 너머 끝자락은 뻗어 나가 보이기만 하고 걸리지 않는다) — 걷기 · 점프 · 슬라이딩 ·
  // 대쉬가 막힐 뿐 시점 돌리기 · 사격 · 무기 바꾸기는 그대로 된다("스턴하지는 않고 그냥 못 움직이는것만"). 피해는 없다. 빗나가면
  // (끝까지 뻗었거나 벽 · 바닥에 걸리면) 밧줄을 다시 손으로 거둬들인다. 탄약 없이 대기 시간(fireDelay)만으로 다시 던진다(워혼과 같다).
  // 뻗는 속도 · 올가미 크기 · 대기 시간은 사용자가 정하지 않아 설계 결정이다.
  // adminOnly: 정식 출시 전이라 관리자 계정에서만 보이고 쓸 수 있다(src/profile.js의 isReleased · isUnlocked). 출시하면 이 줄만 지운다.
  stopper: {
    id: "stopper",
    name: "스토퍼",
    slot: 3,
    throwable: true,
    windup: true, // 누르는 동안 올가미를 돌리고 떼는 순간 던진다(수류탄과 같은 입력)
    rootSeconds: 1.75, // 사용자 확정 — "1.75초 동안 제자리에 묶어놓을". 서버도 이 값보다 길게는 중계하지 않는다(3. 서버/match.py)
    // 무기 진행도 · 무기 리더보드는 **상대를 묶은 횟수**로 센다(사용자 요청 — "기준 변경: 스토퍼: 상대를 묶은 횟수", src/weaponProgress.js의 progressKind)
    progressBy: "binds",
    range: 30, // 사용자 확정 — "던져지는 최대 범위: 15 -> 30"(처음 8 → 15 → 30). 눈에서 올가미 끝까지 밧줄이 뻗는 거리
    bindRange: 20, // 사용자 확정 — "묶이는 범위: 12 -> 20". 올가미 끝이 눈에서 이 거리 안일 때만 걸린다. 걸리면 그 자리에서 즉시 묶인다
    // 설계 결정 — 올가미 끝이 상대 몸(히트박스 몸통 굵기 0.96)에서 이만큼 더 가까우면 걸린 것이다. 처음 0.45였는데 "너무 안 묶이는데"
    // (사용자 지적) — 총처럼 정확히 겨눠야 해서 1.2로 넓혔다(보이는 올가미도 반지름 1로 키웠다). 몸 가운데에서 2.16 안이면 걸린다
    loopReach: 1.2,
    // 설계 결정 — 올가미가 뻗어 나가는 속도(보이는 것). 걸리는지는 던지는 순간 총처럼 정한다(main.js의 lassoTrace) — 날아가는 동안
    // 정하면 상대가 옆으로 피해 거의 안 걸렸다("너무 안 묶이는데", 사용자 지적). 20을 0.125초, 30을 0.19초 만에 간다
    ropeSpeed: 160,
    throwWindup: 0.18, // 와인드업(겨누기)에서 손이 뒤로 가는 시간 — 뷰모델 모션용(수류탄과 같다)
    fireDelay: 8, // 설계 결정 — 다시 던지기까지. 묶기가 강해서 한 라운드에 자주 쓰지 못하게
    price: 175, // 가격 인상(사용자 확정, 2026-12 — 보석 1개가 100원이 되면서) — 150개에서 인상. 이전 — 사용자 확정 — "가격은 150보석". 3. 서버/weapon_prices.py와 같은 값
    adminOnly: true, // 사용자 확정 — 정식 출시 전까지 관리자 계정(wkjwjn)만
  },
  // 바늘(사용자 요청, 2026-12 — "바늘은 바닥, 벽, 오브젝트 위에 설치할수 있고, 설치한 시점으로 부터 2초뒤에 튀어나옴. 2초뒤에
  // 사라졌다가 다시 나타남. 라운드가 끝나도 사라지지 않고, 개수는 100개 (개수도 라운드가 새로 시작될때마다 초기화 되지 않는다.)
  // 한번 설치한건 다시 돌려놓을수 없고, 설치한 사람 외의 다른 사람이 밟으면 3데미지가 들어간다. (아군도 들어감) 1번 설치하고,
  // 기다리는 시간은 없다. 관리자 페이지에 밸런스에 넣어주고, 출시는 미정. (wkjwjn 계정은 쓸수 있음)",
  // 0. 설계/5. 아이템/총기류/3. 3번 슬롯 (유틸리티).md "바늘").
  //
  // 조준한 면(바닥 · 벽 · 엄폐물 같은 물체)에 바늘판을 붙인다(surfacePlace — main.js의 needleTarget). 깐 뒤 armTime에 처음 튀어나오고,
  // upTime 동안 나와 있다가 downTime 동안 사라지기를 되풀이한다. 나와 있는 동안 깐 사람이 아닌 누군가(적 · 아군 모두)가 닿으면
  // damage가 들어간다 — 한 번 솟을 때 한 사람에게 한 번(설계 결정, 3. 서버/match.py도 같은 간격으로 자른다). 깐 바늘은 라운드가
  // 바뀌어도 남고(매치가 끝나거나 다음 판으로 넘어갈 때 사라진다), 개수도 라운드마다 다시 차지 않는다(ammoPerMatch — weapons.js).
  // 한 번 누를 때 하나(perClick — 누르고 있어도 이어 깔리지 않는다), 깔고 기다리는 시간은 없다(fireDelay 0). 회수는 없다.
  // 사용자가 정하지 않은 것(설계 결정): 3번 슬롯 · 설치 거리 · 찔리는 넓이 · 가격 · 사라진 동안 판은 보인다는 것.
  needle: {
    id: "needle",
    name: "바늘",
    slot: 3, // 설계 결정 — 깔아 두는 유틸리티라 지뢰와 같은 3번 슬롯
    placeable: true,
    surfacePlace: true, // 발 밑이 아니라 조준한 면에 붙인다
    perClick: true, // 사용자 확정 — "1번 설치하고, 기다리는 시간은 없다". 누를 때마다 하나
    ammoPerMatch: true, // 사용자 확정 — "개수도 라운드가 새로 시작될때마다 초기화 되지 않는다"
    maxAmmo: 100, // 사용자 확정 — "개수는 100개"
    damage: 3, // 사용자 확정 — "밟으면 3데미지". 서버(3. 서버/match.py)가 이 값(밸런스 패치 포함)으로 피해를 정한다
    armTime: 2, // 사용자 확정 — "설치한 시점으로 부터 2초뒤에 튀어나옴"
    upTime: 2, // 사용자 확정 — "2초뒤에 사라졌다가"(튀어나와 있는 시간)
    downTime: 2, // 사용자 확정 — "다시 나타남"(사라져 있는 시간, 설계 결정 — 나와 있는 시간과 같게)
    hitRadius: 1.8, // 설계 결정 — 바늘 가운데에서 몸 가운데(수평)까지 이 안이면 찔린다(판 한 변 2.2)
    placeRange: 14, // 설계 결정 — 눈에서 이 거리 안의 면에만 붙인다
    // 무기 진행도 · 무기 리더보드는 **상대가 밟은 횟수**로 센다(지뢰와 같다 — 아군이 밟은 것은 세지 않는다)
    progressBy: "triggers",
    fireDelay: 0, // 사용자 확정 — "기다리는 시간은 없다"
    price: 85, // 가격 인상(사용자 확정, 2026-12 — 보석 1개가 100원이 되면서) — 80개에서 인상. 이전 — 설계 결정(임시) — 출시가 미정이라 가격도 정해지지 않았다. 3. 서버/weapon_prices.py와 같은 값
    adminOnly: true, // 사용자 확정 — "출시는 미정. (wkjwjn 계정은 쓸수 있음)"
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

// 관리자 밸런스 패치(0. 설계/5. 아이템/총기류/0. 무기 개요.md "관리자 밸런스 패치") — config.json과 **함께** 받기 시작해 기다리는
// 시간을 늘리지 않는다. 서버 없이 정적 파일로만 띄웠으면 실패하고 기본값 그대로다. 실제로 덮어쓰는 건 아래 WEAPONS 자리.
const balancePromise = fetch(new URL("/api/balance", import.meta.url), { cache: "no-store" })
  .then((res) => (res.ok ? res.json() : null))
  .catch(() => null);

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

// 랭크 포인트 상한(사용자 지적 — "랭크 숫자가 너무 높으면 감당하지 못하는 문제", "e+ ~~ 로 바뀌지 않게 해줘", 0. 설계/4. 랭크
// 시스템.md "랭크 포인트 상한"). 관리자 페이지로 3×10^33 같은 값을 넣자 브라우저 숫자가 정확히 셀 수 있는 범위(약 9×10^15)를 넘어
// "프로 3e+31"처럼 보이고 져도 깎이지 않았다. 10억 → 9천조(브라우저 보통 숫자의 한계)로 올렸다가, "9,007,199,254,740,991 왜 이게
// 최대??" → "더"(사용자 요청) — 이제는 보석 · 코인처럼 큰 수는 BigInt로 셀어 **100자리**(10^100 - 1)까지 간다(src/ranks.js의
// normalizeRankPoints). 평소 범위(9천조 이하)는 예전처럼 보통 숫자로 돈다. `3. 서버/ranks.py`의 MAX_DIGITS와 같은 값이다.
export const RANK_POINTS_MAX_DIGITS = 100;

// 랭크 구역별 규칙(사용자 확정, 2026-11 — "이제부터는 브론즈, 실버, 골드, 루비, 에메랄드는 밴픽만, 다이아, 신화, 마스터,
// 듀얼, 프로는 밴픽 + 3판 2선", 0. 설계/4. 랭크 시스템.md "구역별 규칙"). 줄은 rankIndex로 가른다 — 0~4 브론즈~에메랄드,
// 5 다이아, 6~9 신화·마스터·듀얼·프로. matchZone은 같은 구역끼리만 만나는 매칭 구역이다(사용자 확정 — 규칙이 같은 둘:
// 브론즈~에메랄드 / 다이아 이상). minWeapons — 랭크전을 하려면 슬롯마다 있어야 하는 무기 수(가진 무기 + 기본 무기 +
// 이번 시즌 무료 무기, 사용자 확정 — "각 슬롯당 랭크전 무료 무기 포함해서 3개 이상", 신화 이상은 예전처럼 5·4·5 — 2번
// 슬롯은 무기가 5개뿐이라 4개). minLevel · minAccountDays — 랭크전 참가 조건(사용자 확정 — "20레벨 이상 ... 계정이 생성된지
// 3일"). `3. 서버/rank_rules.py`가 같은 표를 들고 있다 — 함께 고친다.
export const RANKED_RULES = {
  zones: [
    { maxRankIndex: 4, matchZone: 0, bans: true, bestOf: 1, minWeapons: { 1: 3, 2: 3, 3: 3 } },
    { maxRankIndex: 5, matchZone: 1, bans: true, bestOf: 3, minWeapons: { 1: 3, 2: 3, 3: 3 } },
    { maxRankIndex: 9, matchZone: 1, bans: true, bestOf: 3, minWeapons: { 1: 5, 2: 4, 3: 5 } },
  ],
  minLevel: 20,
  minAccountDays: 3,
  banSeconds: 30, // 밴 시간 — 양 팀이 동시에 고른다. 못 고른 몫은 서버(봇 랭크전은 게임)가 무작위로 채운다
};
export const MAP = mergeOverride(DEFAULT_MAP, overrides.MAP);
// 맵 메이커 — 0. 설계/6. 맵/6. 맵 메이커.md. 상한은 3. 서버/maps.py에도 같은 값이 있다(서버가 다시 검사한다).
export const MAP_MAKER = {
  maxMaps: 20, // 계정당 저장 개수
  maxBlocks: 150, // 맵당 블록(대칭으로 생기는 짝은 세지 않는다)
  maxNameLength: 24,
  maxSize: 60, // 블록의 가로·세로
  maxTop: 24, // 블록 꼭대기 높이 — 담 높이 30과 투명 천장 아래에서 움직일 틈을 남긴다
  grid: 2, // 놓는 칸과 크기를 고치는 단위
  history: 60, // 되돌리기 단계
  stairRise: 1.4, // 계단 한 칸 높이 — 턱 높이(CHARACTER.stepHeight 1.5) 아래라 걸어 오른다
  stairRun: 2.4, // 계단 한 칸 길이
  jumpReach: 6.5, // 이 높이까지는 뛰어넘을 수 있다고 본다(공개 전 길 검사)
  spawnSpacing: 6, // 스폰 자리 셋 사이 간격
  sizes: {
    small: { halfWidth: 40, halfLength: 80 },
    medium: { halfWidth: 60, halfLength: 120 },
    large: { halfWidth: 60, halfLength: 150 },
  },
  themes: ["arena", "desert", "neon", "space", "sakura", "frost"],
  // 블록의 기본 크기 — 차례가 곧 편집 화면의 숫자 단축키다.
  blocks: {
    wall: { w: 20, h: 10, d: 2 },
    cover: { w: 8, h: 4, d: 4 },
    tall: { w: 8, h: 8, d: 4 },
    crate: { w: 4, h: 4, d: 4 },
    pillar: { w: 4, h: 16, d: 4 },
    platform: { w: 16, h: 6, d: 16 },
    stairs: { w: 8, h: 6, d: 2 },
    sandbag: { w: 8, h: 3, d: 2 },
  },
};
// 노래 만들기(관리자 페이지에서 메뉴 배경음악을 직접 만든다) — 0. 설계/23. 노래 만들기.md. 상한은 3. 서버/songs.py에도 같은 값이
// 있다(서버가 다시 검사한다 — 모든 접속자의 게임이 이 데이터로 곡을 굽는다). 음색 · 음계 이름은 src/songMaker.js.
export const SONG_MAKER = {
  maxSongs: 30, // 저장해 둘 수 있는 곡 수
  maxNameLength: 24,
  bpm: { min: 60, max: 200, value: 120 },
  barChoices: [1, 2, 4, 8, 16], // 한 바퀴의 마디 수 — 메뉴에서는 이 길이를 이음매 없이 되풀이한다
  stepsPerBar: 16, // 16분음표 칸
  maxNotes: 512, // 멜로디 · 베이스 각각의 음표 수
  maxSwing: 60, // 스윙(%) — 뒤 16분음표를 늦추는 정도
  leadRange: [60, 84], // 멜로디 건반 — MIDI 번호(C4 ~ C6, 두 옥타브)
  bassRange: [24, 48], // 베이스 건반 — MIDI 번호(C1 ~ C3, 두 옥타브)
  history: 60, // 되돌리기 단계
};
export const COVER =overrides.COVER ?? DEFAULT_COVER;
export const RAMP = mergeOverride(DEFAULT_RAMP, overrides.RAMP);
export const SNIPER_MAP = mergeOverride(DEFAULT_SNIPER_MAP, overrides.SNIPER_MAP);
export const NEON_MAP = mergeOverride(DEFAULT_NEON_MAP, overrides.NEON_MAP);
export const UNIVERSE_MAP = mergeOverride(DEFAULT_UNIVERSE_MAP, overrides.UNIVERSE_MAP);
export const SAKURA_MAP = mergeOverride(DEFAULT_SAKURA_MAP, overrides.SAKURA_MAP);
export const FROST_MAP = mergeOverride(DEFAULT_FROST_MAP, overrides.FROST_MAP);
export const HARBOR_MAP = mergeOverride(DEFAULT_HARBOR_MAP, overrides.HARBOR_MAP);
export const PLAINS_MAP = mergeOverride(DEFAULT_PLAINS_MAP, overrides.PLAINS_MAP);
export { HARBOR_CONTAINER };
export const BOT_DIFFICULTY = mergeOverride(DEFAULT_BOT_DIFFICULTY, overrides.BOT_DIFFICULTY);
export const LEVEL = mergeOverride(DEFAULT_LEVEL, overrides.LEVEL);
export const DAILY_QUESTS = overrides.DAILY_QUESTS ?? DEFAULT_DAILY_QUESTS;
export const WEAPON_QUEST_CYCLE_DAYS = overrides.WEAPON_QUEST_CYCLE_DAYS ?? DEFAULT_WEAPON_QUEST_CYCLE_DAYS;
export const WEAPON_QUEST_TIERS = overrides.WEAPON_QUEST_TIERS ?? DEFAULT_WEAPON_QUEST_TIERS;
export const SKIN_RARITIES = mergeOverride(DEFAULT_SKIN_RARITIES, overrides.SKIN_RARITIES);
// 스킨은 상점에서 팔지 않는다(사용자 요청) — 룰렛 · 패스 50레벨 · 스킨 뽑기로 얻는다. 상점은 가진 스킨을 보고 장착하는 곳이다.
// 예외는 상점 맨 위의 오늘의 상점(아래 DAILY_SHOP — 매일 3칸(멤버십 4 · 5칸)만 보석으로 판다).
export const SKINS = overrides.SKINS ?? DEFAULT_SKINS;
export const COSMETICS = overrides.COSMETICS ?? DEFAULT_COSMETICS;
export const COSMETIC_SLOTS = DEFAULT_COSMETIC_SLOTS;
export const ROULETTE = overrides.ROULETTE ?? DEFAULT_ROULETTE;
export const ROULETTE_SKIN_RARITIES = overrides.ROULETTE_SKIN_RARITIES ?? DEFAULT_ROULETTE_SKIN_RARITIES;
export const PASS = mergeOverride(DEFAULT_PASS, overrides.PASS);
export const PASS_QUESTS = overrides.PASS_QUESTS ?? DEFAULT_PASS_QUESTS;
export const PASS_QUEST_RULES = mergeOverride(DEFAULT_PASS_QUEST_RULES, overrides.PASS_QUEST_RULES);
export const SKIN_DRAW = mergeOverride(DEFAULT_SKIN_DRAW, overrides.SKIN_DRAW);
export const EARLY_ACCESS = mergeOverride(DEFAULT_EARLY_ACCESS, overrides.EARLY_ACCESS);
export const WEAPON_PROGRESS = mergeOverride(DEFAULT_WEAPON_PROGRESS, overrides.WEAPON_PROGRESS);

// 무기 리더보드 매일 보상(사용자 요청, 2026-12 — "한국 시간대로 오후 12시까지 유지시에 1등은 100보석, 2등은 50보석, 3등은 25보석,
// 4등부터 10등은 15보석, 11등부터 100등은 10보석, 101등 부터 500등은 5보석 … 각 무기별로 받는 보석수는 1000등까지 받는다 (501등
// 부터 1000등까지는 3보석)", 0. 설계/18. 무기 진행도.md "리더보드 보상"). 매일 한국 시간 낮 12시, 그 순간의 무기별 등수대로 무기마다 따로.
// **판정 · 지급은 서버가 한다**(3. 서버/weapon_rewards.py의 REWARD_TABLE — 반드시 같은 값으로 유지). 여기 값은 화면에 적는 용도다.
// rankLooks — 무기 진행도 창의 센 수 글자 색(사용자 요청 — "500위 이상 들면 … 무지개색", "500등 부터 1000등 색깔 표시 다이아 101등 부터
// 500등까지 색깔 은하수"): 그 무기 리더보드 1 ~ 100위 무지개 · 101 ~ 500위 은하수 · 501 ~ 1000위 다이아(src/weaponProgressScreen.js).
export const WEAPON_BOARD_REWARDS = {
  hourKst: 12,
  table: [
    { upto: 1, gems: 100 },
    { upto: 2, gems: 50 },
    { upto: 3, gems: 25 },
    { upto: 10, gems: 15 },
    { upto: 100, gems: 10 },
    { upto: 500, gems: 5 },
    { upto: 1000, gems: 3 },
  ],
  rankLooks: [
    { upto: 100, look: "rainbow" },
    { upto: 500, look: "galaxy" },
    { upto: 1000, look: "diamond" },
  ],
};
export const DAILY_SHOP = mergeOverride(DEFAULT_DAILY_SHOP, overrides.DAILY_SHOP);
// 클럽(0. 설계/17. 클럽.md) — 사용자 확정: "클럽을 개설하는데 필요한 보석의 수: 50개", "최대 인원수: 50명". 보석이 쓰이는 곳을
// 늘리려고 넣었다(사용자 — "보석이 제일 중요한 재화인데 쓰이는 곳에 거의 없음"). **판정과 차감은 서버가 한다**
// (3. 서버/clubs.py의 CREATE_COST_GEMS · MAX_MEMBERS — 반드시 같은 값으로 유지한다). 여기 값은 화면에 적는 용도이고, 화면은
// 서버가 내려준 config(GET /api/club)를 받으면 그쪽을 쓴다. 이름 · 소개 글자 수는 설계 결정.
// 멤버십(사용자 확정, 2026-12 — "가지고 있을수 있는 커스텀 배경의 수는 최대 5개지만, 프리미엄에 가입하면 최대 10개, 프로는 최대 15개, 또한
// 얼리엑세스 보호권이 하루에 살수 있는게 최대 3개에서 5개, 프로는 10개, 또한 전용 마크도 생긴다. 프리미엄은 하루에 보석 5개, 프로는 하루에
// 10개이다. 가격은 프리미엄은 10000원, 프로는 25000원", 0. 설계/26. 멤버십.md). 기간 30일은 설계 결정. **켜고 매일 보석을 주는 것은 서버가
// 한다**(3. 서버/membership.py의 TIERS — 반드시 같은 값으로 유지한다). 보호권 하루 구매 수는 게임이 센다(profile.js의 buyProtect).
// 자기소개 글자 수 · 오늘의 상점 칸 수 · 진열장 칸 수도 등급마다 다르다(사용자 확정 — "프리미엄: 자기소개 글: 80자, 프로:100자, 오늘의 상점에서
// 뜨는 스킨 수: 프리미엄: 4개, 프로: 5개 (일반은 3개), 진열: 둘다 5개"). 멤버십이 없을 때의 값은 PROFILE_DECO.bioMax · showcaseMax와
// DAILY_SHOP.slots다.
export const MEMBERSHIP = {
  tiers: {
    premium: { priceWon: 10000, days: 30, dailyGems: 5, customMax: 10, protectBuyPerDay: 5, bioMax: 80, showcaseMax: 5, dailyShopSlots: 4 },
    pro: { priceWon: 25000, days: 30, dailyGems: 10, customMax: 15, protectBuyPerDay: 10, bioMax: 100, showcaseMax: 5, dailyShopSlots: 5 },
  },
};
export const CLUB = { createCostGems: 50, maxMembers: 50, nameMin: 2, nameMax: 12, descriptionMax: 60, tagMin: 2, tagMax: 5 };
// 프로필 꾸미기(사용자 요청 — "이제 프로필 안을 꾸밀수 있게", "그니까 플레이어 프로필", 0. 설계/25. 프로필 꾸미기.md) — 배경 테마 10 ·
// 자기소개 · 진열장. 테마를 여는 조건(레벨 · 역대 최고 랭크 점수)과 글자 수 · 칸 수는 설계 결정이다. 3. 서버/server.py의 PROFILE_THEMES ·
// PROFILE_SHOWCASE_MAX · PROFILE_BIO_MAX와 같게 유지한다. 판정 · 스탯과는 무관하다(보이는 것만).
export const PROFILE_DECO = {
  themes: [
    { id: "aurora" },                       // 기본 — 지금 랭크 색의 오로라(꾸미기 전의 모습)
    { id: "abyss" },                        // 심해
    { id: "sunset" },                       // 노을
    { id: "sakura", level: 5 },             // 벚꽃
    { id: "snow", level: 10 },              // 눈 내리는 밤
    { id: "neon", level: 20 },              // 네온 시티
    { id: "ember", level: 35 },             // 불꽃
    { id: "storm", level: 50 },             // 번개 폭풍
    { id: "galaxy", rankPoints: 1700 },     // 은하 — 역대 최고 다이아 이상
    { id: "royal", rankPoints: 2600 },      // 황금 궁전 — 역대 최고 마스터 이상
  ],
  bioMax: 60,       // 멤버십이 없을 때 — 프리미엄 80 · 프로 100(MEMBERSHIP)
  showcaseMax: 4,   // 멤버십이 없을 때 — 프리미엄 · 프로 5(MEMBERSHIP)
  // 저장 상한(가장 높은 등급의 값) — 멤버십이 끝나도 이미 쓴 자기소개 · 진열한 스킨은 자르지 않는다(새로 쓰거나 넣을 때만 지금 한도).
  // 서버의 PROFILE_BIO_MAX · PROFILE_SHOWCASE_MAX와 같다.
  bioStoreMax: 100,
  showcaseStoreMax: 5,
  // 보석 상점 배경(사용자 요청 — "보석으로 판매하는 배경도") — 한 번 사면 계속 쓴다. 값 50은 설계 결정(커스텀 배경과 같게).
  shop: [
    { id: "fireworks", price: 50 },         // 불꽃놀이
    { id: "fireflies", price: 50 },         // 반딧불 숲
    { id: "coderain", price: 50 },          // 디지털 비
    { id: "crystal", price: 50 },           // 크리스탈 동굴
    { id: "jellyfish", price: 50 },         // 해파리 바다
  ],
  // 커스텀 배경(사용자 확정 — "커스텀 배경 만들수 있게, (개당 50보석, 하루 3개 제한)"). 하루는 KST 자정 기준, 갖고 있을 수 있는 수(30)는
  // 설계 결정. 고를 수 있는 것은 서버(3. 서버/server.py의 CUSTOM_*)와 같게 유지한다. **깎고 주는 것은 서버가 한다.**
  customPrice: 50,
  customDaily: 3,
  customMax: 5, // 가질 수 있는 수 — 멤버십이면 MEMBERSHIP의 customMax(프리미엄 10 · 프로 15, 사용자 확정)
  custom: {
    glowAt: ["none", "top", "center", "bottom"],
    shape: ["none", "sun", "moon", "planet", "halo"],
    particles: ["none", "snow", "petals", "bubbles", "embers", "stars", "rain", "hearts", "sparkles"],
    pattern: ["none", "grid", "stripes", "dots", "waves"],
    density: ["low", "mid", "high"],
    // 처음 열 때의 설정과 빠른 색 조합(위 · 아래 · 빛 · 알갱이)
    start: { top: "#1b1f4a", bottom: "#07080f", glow: "#8c9bff", part: "#ffffff", glowAt: "top", shape: "moon", particles: "stars", pattern: "none", density: "mid" },
    palettes: [
      ["#1b1f4a", "#07080f", "#8c9bff", "#ffffff"],
      ["#3a0f2e", "#0d0410", "#ff5fa2", "#ffd1e6"],
      ["#0b3b3a", "#02100f", "#3ff0c8", "#c8fff1"],
      ["#4a2a00", "#120800", "#ffb347", "#ffe2a8"],
      ["#1d0b3a", "#05020d", "#b56bff", "#e8d6ff"],
      ["#0a2a4a", "#020812", "#4fc3ff", "#d8f2ff"],
      ["#3a0a0a", "#0d0202", "#ff4a3a", "#ffc2a0"],
      ["#e8eef8", "#9fb3cf", "#ffffff", "#ffffff"],
    ],
  },
};
export const WEAPONS = mergeOverride(DEFAULT_WEAPONS, overrides.WEAPONS);
// 이 스킨이 룰렛 · 패스에서 나올 수 있나 — 정식 출시 전 무기(adminOnly — 스토퍼)의 스킨은 아니다(받아도 그 무기를 아직 못 쓴다).
// 무기가 출시되어 adminOnly가 빠지면 저절로 들어간다. 스킨 뽑기는 예외로 넣는다(사용자 요청 — "뽑기에 추가하고", src/skinDraw.js).
// 관리자는 따로 장착해 볼 수 있다(profile.js의 isSkinOwned).
export const skinObtainable = (skin) => !WEAPONS[skin.weaponId]?.adminOnly;
// 밸런스 패치 전의 값(설계 문서 · 이 파일의 기본값) — 관리자 페이지가 "기본값" 칸에 보여 준다. 패치를 덮기 **전에** 떠 둔다.
export const BASE_WEAPONS = JSON.parse(JSON.stringify(WEAPONS));
// 서버에 쌓인 밸런스 패치를 덮어쓴다(src/balance.js의 applyOverrides). 켜진 뒤에 새 패치가 나오면 main.js가 받아 같은 자리에 다시
// 덮는다(로비에 있을 때만 — 매치 도중에 값이 바뀌지 않게).
{
  const balance = await balancePromise;
  if (balance) {
    applyOverrides(WEAPONS, balance.overrides);
    setBalanceState(balance);
  }
}
