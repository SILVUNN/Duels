// 메뉴 배경음악 8번째 곡 — "DUELS (ECLIPSE)"
//
// 사용자 요청 — "노래 엄청 고퀄하게 1개 만들어줘". 앞의 곡들처럼 외부 음원 없이 Web Audio로 직접 작곡·합성하고,
// menuSound.js가 OfflineAudioContext로 한 번 구워 반복 재생한다. 믹스 도구(잔향 응답 · 포화 곡선 · 보내기 · 마디마다
// 만들기 · 사이드체인)는 3번 곡(musicAfterglow.js)의 것을 그대로 쓴다.
//
// ── 장르를 앞의 일곱 곡과 겹치지 않게 ───────────────────────────────────────
//              1번 DOOM   2번 STANDING  3번 AFTERGLOW  4번 HORIZON  5번 OVERDRIVE  6번 PIXEL RUSH  7번 MIRRORBALL  8번 ECLIPSE
//   장르        신스웨이브   시네마틱       리퀴드 DnB      퓨처 베이스    드리프트 폰크    칩튠            누디스코         멜로딕 테크노
//   템포        132 BPM    96 BPM       174 BPM        150 BPM      140 BPM        160 BPM         118 BPM 스윙     124 BPM
//   조성        E단조       A단조         F단조           D장조         C#단조 프리지안  B♭장조          F#도리안·A장조    G단조(화성단음계 V)
//   리듬        매 박 킥     1·3박 타이코   투스텝          3-3-2-2-4    3-3-2 카우벨    2·4박 스네어     매 박 킥 + 스윙   매 박 킥 + 킥을 피해 구르는 베이스
//   음색        톱니 리드    합창·금관      FM 피아노        슈퍼소 화음    808 카우벨      펄스파           토크박스 · 기타   페달 아르페지오 · 럼블 · 미끄러지는 리드
//
// ── 멜로딕 테크노의 "그 소리"가 실제로 어디서 나오나 ─────────────────────────
//   - 럼블: 킥을 어두운 잔향에 넣고 140Hz 아래만 남겨 찌그러뜨린 뒤, 킥이 칠 때마다 눌러 둔다. 킥과 킥 사이에서만
//     "우웅" 하고 부푸는 낮은 땅울림이 생긴다 — 인트로·빌드·아웃트로처럼 베이스가 없는 자리를 채운다.
//   - 구르는 베이스: 한 박 네 칸 중 킥이 치는 첫 칸을 비우고 나머지 세 칸만 짚는다("둥-다다다"). 킥과 베이스가
//     같은 순간에 겹치지 않아 저역이 뭉개지지 않고, 박마다 앞으로 굴러가는 추진력이 생긴다.
//   - 페달 아르페지오: 16분음표마다 화음 음과 고정된 D4(페달)를 번갈아 짚는다. 화음이 바뀌어도 D4는 그대로라
//     최면처럼 맴돈다. 세기(필터가 열리는 양)는 세 칸마다 돌아 4/4 위에서 3박자 무늬가 엇갈려 흐른다. 공명 있는
//     저역 통과 필터를 곡 내내 천천히 열고 닫는 것이 이 장르의 "빌드"다.
//   - 리드: 톱니 셋을 살짝 어긋나게 겹치고 한 옥타브 아래 사각파로 무게를 단다. 짧은 음에서 긴 음으로 넘어갈 때만
//     음이 미끄러지고(포르타멘토), 긴 음에는 늦게 떨림이 든다. 좌우에 9ms · 15ms 늦춘 소리를 섞어 넓게 편다.
//   - 공간: 2.8초 홀 잔향과 점8분음표 핑퐁 딜레이. 킥마다 패드 · 아르페지오 · 스탭이 출렁인다(사이드체인).
//
// ── 화성(G단조 → 클라이맥스에서 A단조) ────────────────────────────────────────
//   드롭:     Gm9 │ Gm9 │ E♭maj9 │ E♭maj9 │ Cm9 │ Cm9 │ D7(♭9) │ D7(♭9)
//     i–VI–iv–V. 마지막 D7(♭9)은 화성단음계의 딸림화음이라 F#(이끔음)이 다음 Gm으로 강하게 끌어당긴다. 패드는
//     근음을 빼고(베이스가 친다) 네 목소리가 거의 반음 · 온음씩만 움직인다 — Cm9 → D7(♭9)에서 B♭→A, D→C, G→F#.
//   인트로도 이 진행을 먹먹하게 깔고 피아노가 주제를 처음부터 끝까지 흘린다(곡을 틀자마자 선율이 들린다).
//   그루브:   Gm9 │ Gm9/F │ E♭maj9 │ E♭maj9 │ Cm9 │ B♭(add9) │ E♭maj9 │ D7(♭9)   — 한 마디마다, 베이스가 G–F–E♭–C–B♭로 걸어
//     내려가 D로 선다(드롭과 다른 걸음이라 같은 고리를 두 번 듣는 느낌이 없다).
//   드롭 A 뒤쪽: … │ A♭maj9 │ A♭maj9 │ D7(♭9) │ D7(♭9)   — iv 자리를 ♭II(나폴리)로 바꿔 한 번 어둡게 꺾는다. 아르페지오의
//     페달도 D에서 E♭로 옮겨 앉는다.
//   브레이크다운: Cm9 │ Cm9 │ E♭maj9 │ E♭maj9 │ B♭(add9) │ B♭(add9) │ F(add9) │ F(add9)   — iv–VI–III–VII, 밝게 트인다
//   빌드:     E♭maj9 │ F(add9) │ Dsus4 │ D7(♭9)       — 한 마디씩 올라가 딸림화음에 매달렸다가 드롭의 Gm으로 떨어진다
//   클라이맥스(한 음 위로): Am9 │ Am9 │ Fmaj9 │ Fmaj9 │ Dm9 │ Dm9 │ E7(♭9) │ D7(♭9)   — 드롭 B가 끝나자마자 온음 위 A단조로
//     올라가 같은 주제를 한 번 더 크게 부르고, 마지막 마디에서 E7이 온음 아래 D7로 미끄러져 G단조(아웃트로)로 돌아온다.
//
// ── 곡 구성(72마디, 124 BPM, 약 139초) — 4마디마다 무언가 바뀐다(사용자 지적 — "너무 반복적이야") ─────────
//   인트로 8 │ 그루브 8 │ 드롭 A1 8   │ 드롭 A2 8      │ 브레이크다운 8 │ 빌드 4    │ 드롭 B 8     │ 클라이맥스 8   │ 아웃트로 12
//   킥 · 럼블 │ 걷는     │ 스탭 3-3-2  │ 낮은 리드가     │ 킥이 빠지고    │ 올라가는   │ 높은 리드 +  │ A단조로 올라   │ 주제 꼬리 →
//   · 먹먹한  │ 베이스 · │ → 플럭이    │ 주제 · ♭II로   │ 피아노 분산화음 │ 리드 · 스네│ 낮은 겹침 ·  │ 주제를 크게 ·  │ 그루브 → 인트로
//   아르페지오 │ 손뼉 ·   │ 대답        │ 꺾는 진행      │ · 주제 · 합창  │ 어 롤 · 갭 │ 합창         │ 슈퍼소 · 플럭  │ 첫머리와 같은 차림
//   · 피아노 주제│ 퍼커션   │            │               │               │           │             │               │
// 주제(G–F–D…)는 인트로의 피아노 → 드롭 A2의 낮은 리드 → 브레이크다운의 피아노(다른 화음 위) → 드롭 B의 높은 리드 →
// 클라이맥스의 한 음 위로, 같은 선율이 옷과 높이를 갈아입는다.
//
// ── 반복을 깨는 장치 ──────────────────────────────────────────────────────────
//   - 아르페지오 무늬 다섯(듬성한 8분 · 페달 · 옥타브 도약 · 내려 쏟아지기 · 오르내리기)을 구간과 4마디마다 바꾸고(ARP_PLAN),
//     필터는 큰 흐름(ARP_CUT) 위에 4마디 주기로 숨 쉬듯 열렸다 닫힌다.
//   - 8마디 끝마다 필인 — 탐 돌리기 · 하이햇 32분 롤 · 스네어 몰아치기 · 베이스 달음질(근음 → 단3도 → 4도 → 5도) — 과 다음
//     첫 박의 크래시. 퍼커션 · 라이드 무늬도 구간마다 다르다.
//   - 베이스도 드롭 B · 클라이맥스에서는 한 박 끝을 옥타브로 튕긴다(ROLL_DRIVE).
//
// 잡음은 시드 고정 난수다 — 몇 번 구워도 샘플 하나까지 같아 menuSound.js가 앞부분과 전체를 이음매 없이 잇는다.

import {
  hz, seededRandom, makeReverbImpulse, saturationCurve, route, sharedPanner, later, createScheduler,
  makeNoise, noiseHit, applyDucking,
} from "./musicAfterglow.js";

const BPM = 124;
const BARS = 72;
const TAIL_SECONDS = 4;
// RMS(150Hz 위)를 앞의 곡들과 맞춘 값 — 구워서 잰다. 마음대로 올리면 곡을 바꿀 때 음량이 튄다.
const MASTER_GAIN = 0.51;

// 화음 — root는 베이스 근음, pad는 패드(근음 뺀 네 목소리), arp는 아르페지오가 짚는 다섯 음(아래 → 위), pedal은 아르페지오가
// 사이사이 되돌아오는 음(없으면 D4).
const CHORDS = {
  Gm9: { root: "G1", pad: ["Bb3", "D4", "F4", "A4"], arp: ["G3", "Bb3", "F4", "A4", "Bb4"] },
  Ebmaj9: { root: "Eb2", pad: ["Bb3", "D4", "F4", "G4"], arp: ["G3", "Bb3", "Eb4", "F4", "G4"] },
  Cm9: { root: "C2", pad: ["Bb3", "D4", "Eb4", "G4"], arp: ["G3", "C4", "Eb4", "G4", "Bb4"] },
  D7b9: { root: "D2", pad: ["A3", "C4", "Eb4", "F#4"], arp: ["F#3", "A3", "C4", "Eb4", "F#4"] },
  Bbadd9: { root: "Bb1", pad: ["Bb3", "C4", "D4", "F4"], arp: ["F3", "Bb3", "C4", "F4", "Bb4"] },
  Fadd9: { root: "F2", pad: ["A3", "C4", "F4", "G4"], arp: ["F3", "A3", "C4", "F4", "G4"] },
  Dsus4: { root: "D2", pad: ["A3", "D4", "G4", "A4"], arp: ["G3", "A3", "G4", "A4", "D5"] },
  // ♭II(나폴리) — 드롭 A2에서 한 번 어둡게 꺾는다. 페달은 E♭.
  Abmaj9: { root: "Ab1", pad: ["C4", "Eb4", "G4", "Bb4"], arp: ["Ab3", "C4", "Eb4", "G4", "Bb4"], pedal: "Eb4" },
  // 클라이맥스 — 온음 위 A단조. 페달은 E.
  Am9: { root: "A1", pad: ["C4", "E4", "G4", "B4"], arp: ["A3", "C4", "G4", "B4", "C5"], pedal: "E4" },
  Fmaj9: { root: "F2", pad: ["C4", "E4", "G4", "A4"], arp: ["A3", "C4", "F4", "G4", "A4"], pedal: "E4" },
  Dm9: { root: "D2", pad: ["C4", "E4", "F4", "A4"], arp: ["A3", "D4", "F4", "A4", "C5"], pedal: "E4" },
  E7b9: { root: "E2", pad: ["B3", "D4", "F4", "G#4"], arp: ["G#3", "B3", "D4", "F4", "G#4"], pedal: "E4" },
};
const DROP = ["Gm9", "Gm9", "Ebmaj9", "Ebmaj9", "Cm9", "Cm9", "D7b9", "D7b9"];
const GROOVE = ["Gm9", "Gm9", "Ebmaj9", "Ebmaj9", "Cm9", "Bbadd9", "Ebmaj9", "D7b9"];
const NEAPOLITAN = ["Gm9", "Gm9", "Ebmaj9", "Ebmaj9", "Abmaj9", "Abmaj9", "D7b9", "D7b9"];
const BREAK = ["Cm9", "Cm9", "Ebmaj9", "Ebmaj9", "Bbadd9", "Bbadd9", "Fadd9", "Fadd9"];
const BUILD = ["Ebmaj9", "Fadd9", "Dsus4", "D7b9"];
const LIFT = ["Am9", "Am9", "Fmaj9", "Fmaj9", "Dm9", "Dm9", "E7b9", "D7b9"];
const OUTRO = ["Gm9", "Gm9", "Ebmaj9", "Ebmaj9", "Gm9", "Gm9", "Ebmaj9", "Ebmaj9", "Cm9", "Cm9", "D7b9", "D7b9"];
// 마디마다의 화음 — 위 구성표를 그대로 이어 붙인다.
const SONG = [...DROP, ...GROOVE, ...DROP, ...NEAPOLITAN, ...BREAK, ...BUILD, ...DROP, ...LIFT, ...OUTRO];
const SECTION = { intro: 0, groove: 8, dropA1: 16, dropA2: 24, breakdown: 32, build: 40, dropB: 44, lift: 52, outro: 60 };
// 그루브의 걷는 베이스 — 한 마디마다 G–F–E♭–E♭–C–B♭–E♭–D(한 옥타브 위에서 노래하듯).
const GROOVE_BASS = ["G2", "F2", "Eb2", "Eb2", "C2", "Bb1", "Eb2", "D2"];

// 아르페지오 무늬(한 마디 16칸) — 숫자는 화음 arp[]의 자리(10을 더하면 한 옥타브 위), -1은 페달, null은 쉼.
const ARP = {
  sparse: [0, null, -1, null, 2, null, -1, null, 1, null, -1, null, 3, null, -1, null], // 듬성한 8분 — 인트로 · 아웃트로 끝
  pedal: [0, -1, 2, -1, 1, -1, 3, -1, 0, -1, 2, -1, 1, -1, 4, -1], // 페달을 오가며 맴돈다
  leap: [0, 14, -1, 12, 0, 14, -1, 13, 0, 14, -1, 12, 1, 14, -1, 13], // 바닥음 → 한 옥타브 위로 도약
  cascade: [14, 13, 12, -1, 4, 3, 2, -1, 14, 12, 4, -1, 3, 2, 1, -1], // 위에서 아래로 쏟아진다
  wave: [0, 1, 2, 3, 4, 12, 13, 14, 13, 12, 4, 3, 2, 1, 0, -1], // 두 옥타브를 오르내린다
};
// 어느 마디부터 어느 무늬 — 4마디마다 바뀌어 같은 무늬가 오래 머물지 않는다. 브레이크다운 앞 네 마디는 쉰다.
const ARP_PLAN = [
  [0, "sparse"], [8, "pedal"], [16, "leap"], [20, "pedal"], [24, "cascade"], [28, "leap"], [32, null], [36, "sparse"],
  [40, "wave"], [44, "leap"], [48, "cascade"], [52, "wave"], [56, "cascade"], [60, "pedal"], [64, "pedal"], [68, "sparse"],
];
const PEDAL = "D4";
// 세 칸마다 도는 세기 — 16칸 마디 위에서 3박자 무늬가 엇갈려 흐른다(3마디마다 제자리로 돌아온다).
const ARP_ACCENT = [1, 0.58, 0.76];
// 아르페지오 필터(기준 차단 주파수, Hz)와 음량 — [마디, 값]. 곡 끝이 처음과 같은 값이라 되감겨도 티가 없다. 그 위에 4마디 주기로
// ±22% 숨 쉰다(곡 처음 · 끝에서 0이라 이음매가 맞는다).
const ARP_CUT = [
  [0, 480], [8, 700], [15, 1500], [16, 2100], [31, 3300], [32, 900], [40, 700], [43.9, 4600], [44, 3600], [51.9, 4300],
  [52, 4000], [59.9, 4800], [60, 3200], [64, 2400], [68, 900], [72, 480],
];
const ARP_LEVEL = [
  [0, 0.66], [8, 0.7], [16, 0.82], [31.9, 0.82], [32, 0], [36, 0], [40, 0.45], [43.9, 0.85], [44, 0.8], [60, 0.8],
  [68, 0.68], [72, 0.66],
];
// 구르는 베이스의 기준 차단 주파수 — 그루브에서 천천히 열린다.
const BASS_CUT = [[8, 150], [16, 300], [31, 360], [44, 330], [52, 390], [60, 320], [64, 260], [68, 150]];

// 구르는 베이스(한 박) — [칸, 세기, 반음]. 킥이 치는 0번 칸을 비운다. 화음이 바뀌기 직전 마디의 마지막 박은 근음 · 옥타브 ·
// 5도로 튀어 다음 화음을 부르고(ROLL_TURN), 드롭 B · 클라이맥스는 박 끝을 옥타브로 튕긴다(ROLL_DRIVE). 8마디 끝은 달음질(FILL).
const ROLL = [[1, 0.62, 0], [2, 1, 0], [3, 0.8, 0]];
const ROLL_TURN = [[1, 0.7, 0], [2, 0.95, 12], [3, 0.85, 7]];
const ROLL_DRIVE = [[1, 0.6, 0], [2, 1, 0], [3, 0.85, 12]];
const BASS_FILL = [[0, 0.9, 0], [1, 0.8, 3], [2, 0.85, 5], [3, 0.95, 7]];

// 주제(8마디) — [16분음표 칸, 길이(칸), 음]. 세 화음이 같은 머리(6칸 · 2칸 · 8칸)로 시작해 귀에 박히고,
// D7(♭9) 위에서 A–G–F#–E♭–D로 화성단음계의 증2도(E♭–F#)를 지나 F#(이끔음)으로 Gm을 부른다.
const THEME = [
  [0, 6, "G5"], [6, 2, "F5"], [8, 8, "D5"], [16, 4, "Bb4"], [20, 4, "C5"], [24, 8, "D5"], // Gm9
  [32, 6, "G5"], [38, 2, "F5"], [40, 8, "Eb5"], [48, 4, "Bb4"], [52, 4, "D5"], [56, 8, "F5"], // E♭maj9 — 올라가며 넘긴다
  [64, 6, "G5"], [70, 2, "F5"], [72, 6, "Eb5"], [78, 2, "D5"], [80, 8, "C5"], [88, 4, "Eb5"], [92, 4, "F5"], // Cm9
  [96, 6, "A5"], [102, 2, "G5"], [104, 8, "F#5"], [112, 4, "Eb5"], [116, 4, "D5"], [120, 8, "F#5"], // D7(♭9)
];
// 클라이맥스의 주제 — 온음 위(A단조)로 옮기고, 마지막 마디(D7(♭9)으로 미끄러진 자리)는 F#–A–F#으로 G단조를 부른다.
const THEME_LIFT = [
  ...THEME.filter(([step]) => step < 112).map(([st, len, n]) => [st, len, n, 2]),
  [112, 4, "F#5"], [116, 4, "A5"], [120, 8, "F#5"],
];
// 아웃트로 첫 네 마디 — 주제 머리를 한 번 더 부르고 D(5음)에 길게 내려앉는다.
const THEME_TAG = [
  [0, 6, "G5"], [6, 2, "F5"], [8, 8, "D5"], [16, 4, "Bb4"], [20, 4, "C5"], [24, 8, "D5"],
  [32, 6, "G5"], [38, 2, "F5"], [40, 8, "Eb5"], [48, 16, "D5"],
];
// 브레이크다운 선율(8마디) — 같은 머리를 iv–VI–III–VII 위로 옮겨 부른다. 끝은 F–G–A로 올라가 빌드로 넘긴다.
const BREAK_THEME = [
  [0, 6, "G5"], [6, 2, "F5"], [8, 8, "Eb5"], [16, 6, "D5"], [22, 2, "C5"], [24, 8, "Bb4"], // Cm9
  [32, 6, "G5"], [38, 2, "F5"], [40, 8, "D5"], [48, 8, "Bb4"], [56, 4, "C5"], [60, 4, "D5"], // E♭maj9
  [64, 6, "F5"], [70, 2, "Eb5"], [72, 8, "D5"], [80, 4, "C5"], [84, 4, "D5"], [88, 8, "F5"], // B♭(add9)
  [96, 6, "A5"], [102, 2, "G5"], [104, 8, "F5"], [112, 8, "G5"], [120, 8, "A5"], // F(add9)
];
// 빌드 선율 — 반 마디마다 화음 음을 밟고 올라가(G → B♭ → A → C → D) 드롭 갭(마지막 반 박) 앞에서 D6에 매달린다.
const BUILD_RISE = [[0, 8, "G5"], [8, 8, "Bb5"], [16, 8, "A5"], [24, 8, "C6"], [32, 8, "D6"], [40, 8, "C6"], [48, 14, "D6"]];

// 스탭(한 마디) — [칸, 세기]. 3-3-2 묶음을 두 번 — "따..따..따.따..따..".
const STABS = [[0, 1], [3, 0.72], [6, 0.86], [8, 0.62], [11, 0.8], [14, 0.7]];
// 플럭 대답(한 마디) — [칸, 화음 arp[]의 자리, 세기]. 스탭의 3-3-2 사이를 엇박으로 받는다. 한 옥타브 위에서.
const PLUCK = [[2, 4, 0.9], [5, 3, 0.7], [7, 2, 0.8], [10, 3, 0.75], [12, 4, 0.65], [13, 2, 0.6], [15, 1, 0.7]];
// 퍼커션 — [칸, 세기, 높은 북인가, 좌우]. 킥 사이를 좌우로 메운다. B는 드롭 A2 · 클라이맥스의 더 잘게 쪼갠 무늬.
const PERC = [[3, 0.55, true, -0.45], [6, 0.4, false, 0.4], [11, 0.5, true, -0.45], [14, 0.45, false, 0.4]];
const PERC_B = [[2, 0.45, false, 0.4], [5, 0.5, true, -0.45], [7, 0.35, true, -0.3], [10, 0.45, false, 0.4], [13, 0.5, true, -0.45], [15, 0.4, false, 0.35]];
const CLOSED_HAT = [0.34, 0.2, 0, 0.27]; // 한 박 네 칸 — 셋째 칸(뒷박)은 열린 하이햇 자리
const SHAKER = [0.3, 0.14, 0.42, 0.2];
const RIDE_TONES = [2963, 3721, 4532, 5011, 6297, 7543]; // 배음 관계가 아닌 사각파 여섯 — 금속판 소리

// 합창 모음 "아" — 첫째 · 둘째 · 셋째 공명(Hz).
const CHOIR_FORMANTS = [[720, 5, 1], [1180, 8, 0.55], [2550, 11, 0.28]];
const PIANO_PARTIALS = [[1, 1, 1.8], [2, 0.38, 1], [3.01, 0.15, 0.55], [4.19, 0.06, 0.32]]; // [배수, 세기, 감쇠]
const SUPERSAW = [[-20, -0.9], [-9, -0.45], [0, 0], [9, 0.45], [20, 0.9]]; // 클라이맥스 패드 — 톱니 다섯을 넓게
const PAD_VOICES = [[-12, -0.75], [0, 0], [12, 0.75]];

const semis = (freq, n) => freq * Math.pow(2, n / 12);

// [마디, 값] 꺾은선에서 x마디의 값. exp면 비율로(필터 주파수처럼 귀가 비율로 듣는 값) 잇는다.
function curve(points, x, exp = false) {
  if (x <= points[0][0]) return points[0][1];
  for (let i = 1; i < points.length; i++) {
    const [x1, y1] = points[i];
    if (x <= x1) {
      const [x0, y0] = points[i - 1];
      const k = (x - x0) / (x1 - x0 || 1);
      return exp && y0 > 0 && y1 > 0 ? y0 * Math.pow(y1 / y0, k) : y0 + (y1 - y0) * k;
    }
  }
  return points[points.length - 1][1];
}

function createMix(ctx, g, random, total) {
  const master = ctx.createGain();
  // 마스터 입력을 낮춰 리미터가 킥마다 깎지 않게 한다 — 깎이면 킥의 펀치와 구간 사이의 크기 차이가 함께 사라진다.
  // 줄인 만큼은 맨 끝(MASTER_GAIN)에서 되찾는다.
  master.gain.value = 0.6;
  const glue = ctx.createDynamicsCompressor();
  glue.threshold.value = -16;
  glue.knee.value = 8;
  glue.ratio.value = 2.4;
  glue.attack.value = 0.014;
  glue.release.value = 0.22;
  const warmth = ctx.createWaveShaper();
  warmth.curve = saturationCurve(1.05);
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -2;
  limiter.knee.value = 0;
  limiter.ratio.value = 20;
  limiter.attack.value = 0.002;
  limiter.release.value = 0.08;
  const out = ctx.createGain();
  out.gain.value = MASTER_GAIN;
  master.connect(glue).connect(warmth).connect(limiter).connect(out).connect(ctx.destination);

  // 킥 — 살짝 포화시켜 단단하게.
  const kickBus = ctx.createGain();
  const kickDrive = ctx.createWaveShaper();
  kickDrive.curve = saturationCurve(1.3);
  kickBus.connect(kickDrive).connect(master);

  // 럼블 — 킥 → 어두운 짧은 잔향 → 140Hz 아래만 → 찌그러뜨림 → 킥마다 눌림. 럼블이 필요한 구간(인트로 · 빌드 ·
  // 아웃트로)의 킥만 여기로 보낸다 — 나머지 구간엔 입력이 없어 잔향 계산도 쉰다(굽는 시간).
  const rumble = ctx.createGain();
  const rumbleConv = ctx.createConvolver();
  rumbleConv.buffer = makeReverbImpulse(ctx, 1.1, random);
  const rumbleLow = ctx.createBiquadFilter();
  rumbleLow.type = "lowpass";
  rumbleLow.frequency.value = 140;
  rumbleLow.Q.value = 0.9;
  const rumbleLow2 = ctx.createBiquadFilter();
  rumbleLow2.type = "lowpass";
  rumbleLow2.frequency.value = 160;
  const rumbleDrive = ctx.createWaveShaper();
  rumbleDrive.curve = saturationCurve(2.4);
  const rumbleTrim = ctx.createGain();
  rumbleTrim.gain.value = 0.42;
  const duckRumble = ctx.createGain();
  rumble.connect(rumbleConv).connect(rumbleLow).connect(rumbleLow2).connect(rumbleDrive).connect(rumbleTrim).connect(duckRumble).connect(master);

  const drums = ctx.createGain();
  drums.connect(master);
  const bass = ctx.createGain();
  const duckBass = ctx.createGain();
  bass.connect(duckBass).connect(master);
  // 화성(패드 · 아르페지오 · 스탭 · 피아노 · 합창) — 킥마다 출렁인다.
  const music = ctx.createGain();
  const duckMusic = ctx.createGain();
  music.connect(duckMusic).connect(master);
  const lead = ctx.createGain();
  const duckLead = ctx.createGain();
  lead.connect(duckLead).connect(master);
  const sfx = ctx.createGain();
  sfx.connect(master);

  // 잔향 — 2.8초 홀, 240Hz 아래는 보내지 않고 25ms 늦게 시작한다(원음과 잔향이 갈린다).
  const rev = ctx.createGain();
  const revHighpass = ctx.createBiquadFilter();
  revHighpass.type = "highpass";
  revHighpass.frequency.value = 240;
  const preDelay = ctx.createDelay(0.1);
  preDelay.delayTime.value = 0.025;
  const convolver = ctx.createConvolver();
  convolver.buffer = makeReverbImpulse(ctx, 2.8, random);
  const revReturn = ctx.createGain();
  revReturn.gain.value = 0.62;
  rev.connect(revHighpass).connect(preDelay).connect(convolver).connect(revReturn).connect(master);

  // 핑퐁 딜레이 — 점8분음표 간격으로 왼쪽 → 오른쪽을 번갈아 튀고, 되돌아올 때마다 어두워진다.
  const del = ctx.createGain();
  const delHighpass = ctx.createBiquadFilter();
  delHighpass.type = "highpass";
  delHighpass.frequency.value = 420;
  const delTone = ctx.createBiquadFilter();
  delTone.type = "lowpass";
  delTone.frequency.value = 4200;
  const dotted = g.beat * 0.75;
  const left = ctx.createDelay(2);
  const right = ctx.createDelay(2);
  left.delayTime.value = dotted;
  right.delayTime.value = dotted;
  const feedback = ctx.createGain();
  feedback.gain.value = 0.4;
  const stereo = ctx.createChannelMerger(2);
  const delReturn = ctx.createGain();
  delReturn.gain.value = 0.34;
  del.connect(delHighpass).connect(delTone).connect(left);
  left.connect(stereo, 0, 0);
  left.connect(right);
  right.connect(stereo, 0, 1);
  right.connect(feedback).connect(left);
  stereo.connect(delReturn).connect(master);

  return { kickBus, rumble, duckRumble, drums, bass, duckBass, music, duckMusic, lead, duckLead, sfx, rev, del, total };
}

// ── 지속 악기(곡 내내 켜 두고 자동화만 한다) ─────────────────────────────────

// 지속 악기의 발진기는 그 악기를 쓰는 구간에만 돌린다 — 꺼져 있는 동안은 뒤의 필터 · 지연까지 조용해져 계산을 쉰다.
function startAll(oscs, from, to) {
  for (const osc of oscs) {
    osc.start(from);
    osc.stop(to);
  }
}

// 구르는 베이스 — 톱니 둘을 공명 있는 저역 통과에 넣고 음마다 필터를 톡 열었다 닫는다. 사인을 원음 높이로 깔아
// 무게를 주고, 함께 찌그러뜨려 배음을 얻는다(노트북 스피커는 50Hz를 못 낸다 — 배음이 있어야 베이스가 들린다).
function createBass(ctx, mix, from, to) {
  const saw = ctx.createOscillator();
  saw.type = "sawtooth";
  const saw2 = ctx.createOscillator();
  saw2.type = "sawtooth";
  saw2.detune.value = 9;
  const saw2Gain = ctx.createGain();
  saw2Gain.gain.value = 0.6;
  const sine = ctx.createOscillator();
  const sineGain = ctx.createGain();
  sineGain.gain.value = 0.62;
  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.Q.value = 3;
  filter.frequency.automationRate = "k-rate";
  filter.frequency.setValueAtTime(150, 0);
  const amp = ctx.createGain();
  amp.gain.setValueAtTime(0, 0);
  const drive = ctx.createWaveShaper();
  drive.curve = saturationCurve(1.7);
  const trim = ctx.createGain();
  trim.gain.value = 0.22;
  saw.connect(filter);
  saw2.connect(saw2Gain).connect(filter);
  filter.connect(amp);
  sine.connect(sineGain).connect(amp);
  amp.connect(drive).connect(trim).connect(mix.bass);
  startAll([saw, saw2, sine], from, to);
  // gate는 음 길이 중 소리를 내는 몫 — 구르는 16분음표는 짧게 끊고(0.78), 브레이크다운의 긴 음은 끝까지 끈다.
  return function note(when, dur, freq, vel, base, gate = 0.78) {
    for (const osc of [saw, saw2, sine]) osc.frequency.setValueAtTime(freq, when);
    amp.gain.setTargetAtTime(vel, when, 0.002);
    amp.gain.setTargetAtTime(0, when + dur * gate, gate > 0.9 ? 0.08 : 0.012);
    filter.frequency.setTargetAtTime(base + 650 * vel, when, 0.002);
    filter.frequency.setTargetAtTime(base, when + 0.006, 0.035);
  };
}

// 페달 아르페지오 — 톱니 둘 + 한 옥타브 아래 사각을 공명 큰 저역 통과에 넣는다. 음마다 필터가 "톡" 열렸다 닫혀
// 꿈틀거리는 테크노 시퀀서 소리가 나고, 아주 느린 오토팬이 좌우를 오간다.
function createArp(ctx, mix) {
  const saw = ctx.createOscillator();
  saw.type = "sawtooth";
  const saw2 = ctx.createOscillator();
  saw2.type = "sawtooth";
  saw2.detune.value = 8;
  const saw2Gain = ctx.createGain();
  saw2Gain.gain.value = 0.6;
  const sub = ctx.createOscillator();
  sub.type = "square";
  const subGain = ctx.createGain();
  subGain.gain.value = 0.22;
  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.Q.value = 6.5;
  filter.frequency.automationRate = "k-rate";
  filter.frequency.setValueAtTime(380, 0);
  const amp = ctx.createGain();
  amp.gain.setValueAtTime(0, 0);
  const pan = ctx.createStereoPanner();
  const panLfo = ctx.createOscillator();
  panLfo.frequency.value = 0.11;
  const panDepth = ctx.createGain();
  panDepth.gain.value = 0.42;
  panLfo.connect(panDepth).connect(pan.pan);
  const trim = ctx.createGain();
  trim.gain.value = 0.27;
  saw.connect(filter);
  saw2.connect(saw2Gain).connect(filter);
  sub.connect(subGain).connect(filter);
  filter.connect(amp).connect(pan).connect(trim);
  route(trim, mix.music, [[mix.rev, 0.22], [mix.del, 0.3]]);
  startAll([saw, saw2, sub, panLfo], 0, mix.total);
  return function note(when, freq, vel, accent, base) {
    saw.frequency.setValueAtTime(freq, when);
    saw2.frequency.setValueAtTime(freq, when);
    sub.frequency.setValueAtTime(freq / 2, when);
    amp.gain.setTargetAtTime(vel, when, 0.002);
    amp.gain.setTargetAtTime(0, when + 0.005, 0.06 + 0.05 * accent);
    filter.frequency.setTargetAtTime(base + base * 2.4 * accent, when, 0.002);
    filter.frequency.setTargetAtTime(base, when + 0.006, 0.05);
  };
}

// 리드 — 살짝 어긋난 톱니 셋 + 한 옥타브 아래 사각. 짧은 음에서 이어지는 음만 미끄러지고, 긴 음에는 늦게 떨림이
// 든다. 원음을 가운데에, 9ms · 15ms 늦춘 두 소리를 좌우에 둬 넓게 편다.
//
// 떨림은 detune(센트)이 아니라 frequency(Hz)에 건다 — detune을 소리로 흔들면 발진기가 샘플마다 2의 거듭제곱을 다시
// 구해 리드 하나가 곡 전체 굽는 시간의 몇 분의 일을 먹었다. 대신 음마다 깊이를 그 음 높이의 1%(약 17센트)로 맞춘다.
// 좌우 소리의 지연도 흔들지 않는다(흔드는 지연은 샘플마다 보간한다).
function createLead(ctx, mix, from, to, { level = 1, sub = true, sends = [0.38, 0.22] } = {}) {
  const oscs = [-11, 0, 11].map((cents) => {
    const osc = ctx.createOscillator();
    osc.type = "sawtooth";
    osc.detune.value = cents;
    return osc;
  });
  const square = ctx.createOscillator();
  square.type = "square";
  const squareGain = ctx.createGain();
  squareGain.gain.value = sub ? 0.24 : 0;
  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.Q.value = 1.1;
  filter.frequency.automationRate = "k-rate";
  filter.frequency.setValueAtTime(2000, 0);
  const amp = ctx.createGain();
  amp.gain.setValueAtTime(0, 0);
  for (const osc of oscs) osc.connect(filter);
  square.connect(squareGain).connect(filter);
  filter.connect(amp);
  const vibrato = ctx.createOscillator();
  vibrato.frequency.value = 5.4;
  const depth = ctx.createGain(); // Hz — 음마다 그 음 높이에 맞춘다
  depth.gain.setValueAtTime(0, 0);
  vibrato.connect(depth);
  for (const osc of oscs) depth.connect(osc.frequency);
  const subDepth = ctx.createGain();
  subDepth.gain.value = 0.5; // 한 옥타브 아래라 같은 비율이면 Hz는 절반
  depth.connect(subDepth).connect(square.frequency);
  // 좌우로 넓히기
  const out = ctx.createGain();
  out.gain.value = 0.11 * level;
  const dry = ctx.createGain();
  dry.gain.value = 0.75;
  amp.connect(dry).connect(out);
  for (const [ms, side] of [[9, -0.8], [15, 0.8]]) {
    const d = ctx.createDelay(0.05);
    d.delayTime.value = ms / 1000;
    const p = ctx.createStereoPanner();
    p.pan.value = side;
    const wet = ctx.createGain();
    wet.gain.value = 0.42;
    amp.connect(d).connect(p).connect(wet).connect(out);
  }
  route(out, mix.lead, [[mix.rev, sends[0]], [mix.del, sends[1]]]);
  startAll([...oscs, square, vibrato], from, to);
  let lastFreq = 0;
  // hold면 다음 음이 이어 미끄러질 자리라 소리를 내리지 않는다. cut은 이 음의 필터 차단 주파수.
  return function note(when, dur, freq, vel, { glide = false, hold = false, cut = 3200 } = {}) {
    for (const osc of oscs) {
      if (glide && lastFreq) {
        osc.frequency.setValueAtTime(lastFreq, when);
        osc.frequency.exponentialRampToValueAtTime(freq, when + 0.075);
      } else osc.frequency.setValueAtTime(freq, when);
    }
    if (glide && lastFreq) {
      square.frequency.setValueAtTime(lastFreq / 2, when);
      square.frequency.exponentialRampToValueAtTime(freq / 2, when + 0.075);
    } else square.frequency.setValueAtTime(freq / 2, when);
    amp.gain.setTargetAtTime(vel, when, glide ? 0.02 : 0.006);
    if (!hold) amp.gain.setTargetAtTime(0, when + dur - 0.025, 0.045);
    if (!glide) {
      filter.frequency.setTargetAtTime(cut * 1.9, when, 0.004);
      filter.frequency.setTargetAtTime(cut, when + 0.02, 0.22);
    } else filter.frequency.setTargetAtTime(cut, when, 0.05);
    depth.gain.setValueAtTime(0, when);
    if (dur > 0.45) {
      depth.gain.setValueAtTime(0, when + 0.22);
      depth.gain.linearRampToValueAtTime(freq * 0.01, when + Math.min(0.6, dur * 0.7));
    }
    lastFreq = freq;
  };
}

// 하이햇 — 잡음 고리 하나를 닫힌 소리 · 열린 소리 두 문(게이트)으로 나눠 쓴다. 닫힌 소리가 열린 소리를 끊는다.
function createHats(ctx, kit) {
  const src = ctx.createBufferSource();
  src.buffer = kit.noise;
  src.loop = true;
  const closedHp = ctx.createBiquadFilter();
  closedHp.type = "highpass";
  closedHp.frequency.value = 7800;
  const closedShine = ctx.createBiquadFilter();
  closedShine.type = "peaking";
  closedShine.frequency.value = 11000;
  closedShine.gain.value = 5;
  const closedGate = ctx.createGain();
  closedGate.gain.setValueAtTime(0, 0);
  src.connect(closedHp).connect(closedShine).connect(closedGate).connect(sharedPanner(kit.mix.drums, 0.18));
  const openHp = ctx.createBiquadFilter();
  openHp.type = "highpass";
  openHp.frequency.value = 6400;
  const openGate = ctx.createGain();
  openGate.gain.setValueAtTime(0, 0);
  src.connect(openHp).connect(openGate);
  route(openGate, sharedPanner(kit.mix.drums, -0.12), [[kit.mix.rev, 0.08]]);
  src.start(0);
  src.stop(kit.mix.total);
  return {
    closed(when, vel) {
      closedGate.gain.setValueAtTime(vel, when);
      closedGate.gain.setTargetAtTime(0, when + 0.001, 0.016);
      openGate.gain.setTargetAtTime(0, when, 0.03);
    },
    open(when, vel) {
      openGate.gain.setValueAtTime(vel, when);
      openGate.gain.setTargetAtTime(0, when + 0.002, 0.085);
    },
  };
}

// 라이드 — 배음 관계가 아닌 사각파 여섯을 높은 대역만 남겨 "팅" 하는 금속판을 만든다. 문 하나라 노드가 늘지 않는다.
function createRide(ctx, kit, from, to) {
  const sum = ctx.createGain();
  sum.gain.value = 0.5;
  const oscs = RIDE_TONES.map((f) => {
    const osc = ctx.createOscillator();
    osc.type = "square";
    osc.frequency.value = f;
    osc.connect(sum);
    return osc;
  });
  const band = ctx.createBiquadFilter();
  band.type = "bandpass";
  band.frequency.value = 8200;
  band.Q.value = 0.6;
  const high = ctx.createBiquadFilter();
  high.type = "highpass";
  high.frequency.value = 5200;
  const gate = ctx.createGain();
  gate.gain.setValueAtTime(0, 0);
  sum.connect(band).connect(high).connect(gate);
  route(gate, sharedPanner(kit.mix.drums, -0.28), [[kit.mix.rev, 0.1]]);
  startAll(oscs, from, to);
  return function hit(when, vel) {
    gate.gain.setValueAtTime(vel, when);
    gate.gain.setTargetAtTime(vel * 0.3, when + 0.002, 0.03);
    gate.gain.setTargetAtTime(0, when + 0.05, 0.22);
  };
}

// ── 한 번씩 만드는 악기 ─────────────────────────────────────────────────────

// 패드 — 한 음에 살짝 어긋난 톱니 셋(왼 · 가운데 · 오른). 천천히 부풀며 필터가 조금씩 열린다.
function pad(ctx, kit, when, dur, notes, level, { cutoff = 1500, attack = 0.7, release = 1.1, sends = 0.32, voices = PAD_VOICES } = {}) {
  later(ctx, when, () => {
    const sum = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.Q.value = 0.7;
    filter.frequency.automationRate = "k-rate"; // 천천히 열리는 필터라 128샘플마다 한 번이면 충분하다 — 굽는 시간이 줄어든다
    filter.frequency.setValueAtTime(cutoff * 0.55, when);
    filter.frequency.exponentialRampToValueAtTime(cutoff, when + dur);
    const amp = ctx.createGain();
    const hold = when + Math.max(attack, dur);
    amp.gain.setValueAtTime(0, when);
    amp.gain.linearRampToValueAtTime(level, when + attack);
    amp.gain.setValueAtTime(level, hold);
    amp.gain.linearRampToValueAtTime(0, hold + release);
    sum.connect(filter).connect(amp);
    route(amp, kit.mix.music, [[kit.mix.rev, sends]]);
    const end = hold + release + 0.05;
    for (const freq of notes) {
      voices.forEach(([cents, pan]) => {
        const osc = ctx.createOscillator();
        osc.type = "sawtooth";
        osc.frequency.value = freq;
        osc.detune.value = cents;
        osc.connect(sharedPanner(sum, pan));
        osc.start(when);
        osc.stop(end);
      });
    }
  });
}

// 플럭 — 톱니 + 한 옥타브 위 사각이 필터가 순식간에 닫히며 "톡". 점8분 핑퐁 딜레이로 좌우에 메아리친다(스탭의 대답).
function pluck(ctx, kit, when, freq, vel, pan) {
  later(ctx, when, () => {
    const saw = ctx.createOscillator();
    saw.type = "sawtooth";
    saw.frequency.value = freq;
    const sq = ctx.createOscillator();
    sq.type = "square";
    sq.frequency.value = freq * 2;
    const sqGain = ctx.createGain();
    sqGain.gain.value = 0.25;
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.Q.value = 3;
    filter.frequency.automationRate = "k-rate";
    filter.frequency.setValueAtTime(5200, when);
    filter.frequency.setTargetAtTime(600, when + 0.003, 0.07);
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(0, when);
    amp.gain.linearRampToValueAtTime(0.085 * vel, when + 0.003);
    amp.gain.setTargetAtTime(0, when + 0.003, 0.11);
    saw.connect(filter);
    sq.connect(sqGain).connect(filter);
    filter.connect(amp);
    route(amp, sharedPanner(kit.mix.music, pan), [[kit.mix.del, 0.38], [kit.mix.rev, 0.26]]);
    for (const osc of [saw, sq]) {
      osc.start(when);
      osc.stop(when + 0.6);
    }
  });
}

// 스탭 — 화음 네 음을 톱니 둘씩 겹쳐 필터가 순식간에 닫히는 "탁". 점8분 딜레이로 메아리친다.
function stab(ctx, kit, when, notes, vel, cutoff) {
  later(ctx, when, () => {
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.Q.value = 2.2;
    filter.frequency.automationRate = "k-rate";
    filter.frequency.setValueAtTime(cutoff, when);
    filter.frequency.setTargetAtTime(420, when + 0.004, 0.06);
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(0, when);
    amp.gain.linearRampToValueAtTime(0.1 * vel, when + 0.003);
    amp.gain.setTargetAtTime(0, when + 0.003, 0.1);
    filter.connect(amp);
    route(amp, sharedPanner(kit.mix.music, 0.12), [[kit.mix.del, 0.3], [kit.mix.rev, 0.22]]);
    const end = when + 0.55;
    for (const freq of notes) {
      for (const cents of [-8, 8]) {
        const osc = ctx.createOscillator();
        osc.type = "sawtooth";
        osc.frequency.value = freq;
        osc.detune.value = cents;
        osc.connect(filter);
        osc.start(when);
        osc.stop(end);
      }
    }
  });
}

// 피아노 — 사인 배음 넷(위로 갈수록 빨리 사그라진다)에 짧은 해머 잡음. 화음은 아래에서 위로 살짝 흩어 친다.
function pianoNote(ctx, kit, when, freq, dur, vel, pan = 0) {
  later(ctx, when, () => {
    const amp = ctx.createGain();
    route(amp, pan ? sharedPanner(kit.mix.music, pan) : kit.mix.music, [[kit.mix.rev, 0.42], [kit.mix.del, 0.12]]);
    const end = when + Math.min(dur + 1.4, 5);
    for (const [ratio, level, decay] of PIANO_PARTIALS) {
      const osc = ctx.createOscillator();
      osc.frequency.value = freq * ratio;
      osc.detune.value = ratio === 1 ? 0 : 1.8;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, when);
      g.gain.linearRampToValueAtTime(0.12 * vel * level, when + 0.005);
      g.gain.setTargetAtTime(0, when + 0.005, decay);
      g.gain.setTargetAtTime(0, when + dur, 0.18); // 건반을 뗀다
      osc.connect(g).connect(amp);
      osc.start(when);
      osc.stop(end);
    }
  });
  noiseHit(ctx, kit, when, 0.02, [["bandpass", 2600, 1.4]], 0.03 * vel, 0.006, kit.mix.music, pan);
}

// 합창 "아" — 한 음에 톱니 둘(좌우, ±7센트)을 모음 공명 셋에 통과시킨다. 천천히 부풀었다 가라앉는다. 떨림은 따로
// 걸지 않는다 — 두 톱니가 어긋나며 내는 맥놀이가 여러 사람이 부르는 흔들림이 되고, detune을 소리로 흔들면 굽는
// 시간이 크게 는다(리드 주석 참고).
function choir(ctx, kit, when, dur, notes, level) {
  later(ctx, when, () => {
    const sum = ctx.createGain();
    const amp = ctx.createGain();
    const hold = when + Math.max(1.2, dur);
    amp.gain.setValueAtTime(0, when);
    amp.gain.linearRampToValueAtTime(level, when + 1.2);
    amp.gain.setValueAtTime(level, hold);
    amp.gain.linearRampToValueAtTime(0, hold + 1.4);
    for (const [freq, q, gain] of CHOIR_FORMANTS) {
      const f = ctx.createBiquadFilter();
      f.type = "bandpass";
      f.frequency.value = freq;
      f.Q.value = q;
      const g = ctx.createGain();
      g.gain.value = gain;
      sum.connect(f).connect(g).connect(amp);
    }
    route(amp, kit.mix.music, [[kit.mix.rev, 0.6]]);
    const end = hold + 1.5;
    for (const freq of notes) {
      [[-7, -0.45], [7, 0.45]].forEach(([cents, pan]) => {
        const osc = ctx.createOscillator();
        osc.type = "sawtooth";
        osc.frequency.value = freq;
        osc.detune.value = cents;
        osc.connect(sharedPanner(sum, pan));
        osc.start(when);
        osc.stop(end);
      });
    }
  });
}

// ── 북 ───────────────────────────────────────────────────────────────────
// 킥 — 사인이 190Hz에서 52Hz로 순식간에 떨어진 뒤 45Hz로 길게 운다. 머리에 딸깍 잡음. rumble은 럼블로 보내는 양.
function kick(ctx, kit, when, vel = 1, rumble = 0) {
  later(ctx, when, () => {
    const osc = ctx.createOscillator();
    osc.frequency.setValueAtTime(190, when);
    osc.frequency.exponentialRampToValueAtTime(52, when + 0.035);
    osc.frequency.exponentialRampToValueAtTime(45, when + 0.35);
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(vel, when);
    amp.gain.setTargetAtTime(0, when + 0.07, 0.09);
    osc.connect(amp);
    route(amp, kit.mix.kickBus, [[kit.mix.rumble, rumble]]);
    osc.start(when);
    osc.stop(when + 0.7);
  });
  noiseHit(ctx, kit, when, 0.01, [["highpass", 3000]], 0.14 * vel, 0.002, kit.mix.kickBus);
  kit.kicks.push(when);
}
// 손뼉 — 짧은 잡음 세 번이 10ms 간격으로 겹치고 방 울림이 따라온다. 아래에 짧은 몸통음을 받친다.
function clap(ctx, kit, when, vel = 1) {
  for (const [dt, peak] of [[0, 1], [0.01, 0.9], [0.021, 0.85]]) {
    noiseHit(ctx, kit, when + dt, 0.03, [["bandpass", 1350, 1.1], ["highpass", 650]], 0.95 * peak * vel, 0.004, kit.mix.drums);
  }
  noiseHit(ctx, kit, when + 0.03, 0.5, [["bandpass", 1200, 0.9]], 0.6 * vel, 0.075, kit.mix.drums, 0, [[kit.mix.rev, 0.3]]);
}
function snare(ctx, kit, when, vel, bright = 0) {
  noiseHit(ctx, kit, when, 0.1, [["bandpass", 1500 + 2500 * bright, 0.9], ["highpass", 600]], 0.5 * vel, 0.035, kit.mix.drums, 0, [[kit.mix.rev, 0.18]]);
}
function shaker(ctx, kit, when, vel) {
  noiseHit(ctx, kit, when, 0.06, [["bandpass", 9500, 1.3], ["highpass", 6000]], 0.3 * vel, 0.016, kit.mix.drums, -0.35);
}
// 퍼커션 — 사인 북이 짧게 떨어진다. 높은 북은 왼쪽, 낮은 북은 오른쪽.
function perc(ctx, kit, when, vel, high, pan, pitch = 1) {
  later(ctx, when, () => {
    const osc = ctx.createOscillator();
    osc.frequency.setValueAtTime((high ? 290 : 200) * pitch, when);
    osc.frequency.exponentialRampToValueAtTime((high ? 215 : 150) * pitch, when + 0.07);
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(0.32 * vel, when);
    amp.gain.setTargetAtTime(0, when + 0.004, 0.05);
    osc.connect(amp);
    route(amp, sharedPanner(kit.mix.drums, pan), [[kit.mix.del, 0.14], [kit.mix.rev, 0.1]]);
    osc.start(when);
    osc.stop(when + 0.35);
  });
}
function crash(ctx, kit, when, vel = 1) {
  noiseHit(ctx, kit, when, 2.6, [["highpass", 3800], ["peaking", 8000, 0.8]], 0.2 * vel, 0.75, kit.mix.drums, 0, [[kit.mix.rev, 0.3]]);
}
// 드롭 첫 박 — 서브가 길게 떨어지며 울고 심벌이 함께 터진다.
function impact(ctx, kit, when) {
  later(ctx, when, () => {
    const osc = ctx.createOscillator();
    osc.frequency.setValueAtTime(78, when);
    osc.frequency.exponentialRampToValueAtTime(29, when + 1.5);
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(0.42, when);
    amp.gain.setTargetAtTime(0, when + 0.06, 0.45);
    osc.connect(amp).connect(kit.mix.sfx);
    osc.start(when);
    osc.stop(when + 2.4);
  });
  crash(ctx, kit, when, 1.1);
}
// 라이저 — 잡음 띠가 올라가며 커지고, 톱니 한 줄이 두 옥타브 반을 올라간다.
function riser(ctx, kit, from, to, level) {
  later(ctx, from, () => {
    const src = ctx.createBufferSource();
    src.buffer = kit.noise;
    src.loop = true;
    const band = ctx.createBiquadFilter();
    band.type = "bandpass";
    band.Q.value = 1.4;
    band.frequency.automationRate = "k-rate";
    band.frequency.setValueAtTime(320, from);
    band.frequency.exponentialRampToValueAtTime(9500, to);
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(0.0001, from);
    amp.gain.exponentialRampToValueAtTime(level, to - 0.02);
    amp.gain.linearRampToValueAtTime(0, to);
    src.connect(band).connect(amp);
    route(amp, kit.mix.sfx, [[kit.mix.rev, 0.45]]);
    src.start(from);
    src.stop(to);
    const saw = ctx.createOscillator();
    saw.type = "sawtooth";
    saw.frequency.setValueAtTime(hz("D3"), from);
    saw.frequency.exponentialRampToValueAtTime(hz("A5"), to);
    const tone = ctx.createBiquadFilter();
    tone.type = "lowpass";
    tone.frequency.value = 2600;
    const sawAmp = ctx.createGain();
    sawAmp.gain.setValueAtTime(0.0001, from);
    sawAmp.gain.exponentialRampToValueAtTime(level * 0.15, to - 0.02);
    sawAmp.gain.linearRampToValueAtTime(0, to);
    saw.connect(tone).connect(sawAmp);
    route(sawAmp, kit.mix.sfx, [[kit.mix.rev, 0.4]]);
    saw.start(from);
    saw.stop(to);
  });
}
// 거꾸로 심벌 — 잡음이 점점 커지다가 다음 구간 첫 박에서 뚝.
function reverseCymbal(ctx, kit, to, length, level) {
  const from = to - length;
  later(ctx, from, () => {
    const src = ctx.createBufferSource();
    src.buffer = kit.noise;
    src.loop = true;
    const hp = ctx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.automationRate = "k-rate";
    hp.frequency.setValueAtTime(2400, from);
    hp.frequency.exponentialRampToValueAtTime(6200, to);
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(0.0001, from);
    amp.gain.exponentialRampToValueAtTime(level, to - 0.005);
    amp.gain.linearRampToValueAtTime(0, to);
    src.connect(hp).connect(amp);
    route(amp, kit.mix.drums, [[kit.mix.rev, 0.35]]);
    src.start(from);
    src.stop(to);
  });
}
function downlifter(ctx, kit, when, length, level) {
  later(ctx, when, () => {
    const src = ctx.createBufferSource();
    src.buffer = kit.noise;
    src.loop = true;
    const band = ctx.createBiquadFilter();
    band.type = "bandpass";
    band.Q.value = 1.2;
    band.frequency.automationRate = "k-rate";
    band.frequency.setValueAtTime(9000, when);
    band.frequency.exponentialRampToValueAtTime(240, when + length);
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(level, when);
    amp.gain.exponentialRampToValueAtTime(0.0001, when + length);
    src.connect(band).connect(amp);
    route(amp, kit.mix.sfx, [[kit.mix.rev, 0.5]]);
    src.start(when);
    src.stop(when + length);
  });
}

function composeEclipse(ctx, g) {
  const sched = createScheduler(ctx, g.bar);
  const random = seededRandom(0xec11b5e);
  const total = g.bar * BARS + TAIL_SECONDS;
  const mix = createMix(ctx, g, random, total);
  const kit = { mix, random, noise: makeNoise(ctx, random), kicks: [] };
  const T = (bar) => bar * g.bar;
  const s16 = g.sixteenth;
  const at = (bar, step) => T(bar) + step * s16;
  const S = SECTION;
  const chordName = (bar) => SONG[((bar % BARS) + BARS) % BARS];
  const chordAt = (bar) => CHORDS[chordName(bar)];
  const bass = createBass(ctx, mix, T(S.groove) - 0.05, T(S.outro + 8) + 0.5);
  const arp = createArp(ctx, mix);
  const lead = createLead(ctx, mix, T(36) - 0.05, T(S.outro + 4) + 1, { level: 1.15 });
  // 한 옥타브 아래 리드 — 드롭 A2와 드롭 B · 클라이맥스에 따로 하나씩(사이 구간엔 꺼 둔다).
  const lowA = createLead(ctx, mix, T(S.dropA2) - 0.05, T(S.breakdown) + 1, { level: 1, sub: false, sends: [0.32, 0.16] });
  const lowB = createLead(ctx, mix, T(S.dropB) - 0.05, T(S.outro) + 1, { level: 0.72, sub: false, sends: [0.3, 0.14] });
  const hats = createHats(ctx, kit);
  const ride = createRide(ctx, kit, T(12) - 0.05, T(64) + 1);

  // 럼블 — 베이스가 없는 인트로 · 빌드 · 아웃트로 끝 네 마디에서만 킥이 땅을 울린다.
  const rumbleAt = (bar) => (bar < S.groove || bar >= 68 ? 1 : bar >= S.build && bar < S.dropB ? 0.75 : 0);

  // ── 아르페지오 — 마디마다 ARP_PLAN의 무늬로 16분음표를 돈다. 음량 · 필터는 꺾은선 + 4마디 숨. 빌드 끝 반 박(드롭 갭)은 비운다.
  const planAt = (bar) => {
    let name = null;
    for (const [from, n] of ARP_PLAN) if (bar >= from) name = n;
    return name && ARP[name];
  };
  for (let bar = 0; bar < BARS; bar++) {
    const pattern = planAt(bar);
    if (!pattern) continue;
    const ch = chordAt(bar);
    for (let step = 0; step < 16; step++) {
      const v = pattern[step];
      if (v == null || (bar === S.dropB - 1 && step >= 14)) continue;
      const x = bar + step / 16;
      const level = curve(ARP_LEVEL, x);
      if (level < 0.01) continue;
      const freq = v < 0 ? hz(ch.pedal ?? PEDAL) : hz(ch.arp[v % 10]) * (v >= 10 ? 2 : 1);
      const accent = ARP_ACCENT[(bar * 16 + step) % 3];
      const breath = 1 + 0.22 * Math.sin((x / 4) * Math.PI * 2); // 4마디 주기로 필터가 숨 쉰다
      arp(at(bar, step), freq, level * (0.55 + 0.45 * accent), accent, curve(ARP_CUT, x, true) * breath);
    }
  }

  // ── 북 ──
  // ride: "quarter"(박마다) · "eighths"(8분, 뒷박이 밝다). perc: PERC · PERC_B. kickSteps를 주면 그 칸에만 킥.
  const drumBar = (bar, { claps = true, closed = true, open = true, ride: rideMode = null, perc: percPattern = null, shake = false, kickVel = 1, hatVel = 1, kickSteps = [0, 4, 8, 12] } = {}) => {
    for (const st of kickSteps) kick(ctx, kit, at(bar, st), kickVel, rumbleAt(bar));
    if (claps) for (const step of [4, 12]) clap(ctx, kit, at(bar, step));
    for (let step = 0; step < 16; step++) {
      if (step % 4 === 2) {
        if (open) hats.open(at(bar, step), 0.5 * hatVel);
      } else if (closed) hats.closed(at(bar, step), CLOSED_HAT[step % 4] * hatVel * (0.88 + 0.24 * kit.random())); // 손으로 친 듯 세기가 조금씩 다르다
      if (shake) shaker(ctx, kit, at(bar, step), SHAKER[step % 4]);
      if (rideMode === "quarter" && step % 4 === 0) ride(at(bar, step), step === 0 ? 0.5 : 0.38);
      if (rideMode === "eighths" && step % 2 === 0) ride(at(bar, step), step % 4 === 2 ? 0.46 : 0.3);
    }
    if (percPattern) for (const [step, v, high, pan] of percPattern) perc(ctx, kit, at(bar, step), v, high, pan);
  };
  // 필인 — 마디 마지막 박(12 ~ 15칸)을 채운다.
  const tomFill = (bar, vel = 1) => {
    [[12, 1.45, -0.5], [13, 1.25, -0.2], [14, 1.05, 0.2], [15, 0.85, 0.5]].forEach(([st, pitch, pan], i) => {
      perc(ctx, kit, at(bar, st), (0.7 + i * 0.08) * vel, i < 2, pan, pitch);
    });
  };
  const hatRoll = (bar, vel = 1) => {
    for (let k = 0; k < 8; k++) hats.closed(at(bar, 12 + k * 0.5), (0.16 + k * 0.04) * vel);
  };
  const snareFill = (bar, from = 8) => {
    for (let st = from; st < 16; st++) {
      const k = (st - from) / (16 - from);
      snare(ctx, kit, at(bar, st), 0.25 + 0.5 * k, k);
    }
  };

  // ── 베이스 ──
  const rollBass = (from, to, { vel = 1, drive = false, roots = null, fillEvery = 8 } = {}) => {
    for (let bar = from; bar < to; bar++) {
      const root = hz(roots ? roots[bar - from] : chordAt(bar).root);
      const turn = chordName(bar + 1) !== chordName(bar); // 화음이 바뀌기 직전 마디
      const fill = fillEvery && (bar + 1) % fillEvery === 0;
      for (let beat = 0; beat < 4; beat++) {
        let pattern = drive && bar % 2 ? ROLL_DRIVE : ROLL;
        if (beat === 3 && fill) pattern = BASS_FILL; // 8마디 끝 — 킥 자리부터 네 칸을 달린다
        else if (beat === 3 && turn) pattern = ROLL_TURN;
        for (const [step, v, shift] of pattern) {
          const st = beat * 4 + step;
          const x = bar + st / 16;
          bass(at(bar, st), s16, semis(root, shift), v * vel, curve(BASS_CUT, x, true));
        }
      }
    }
  };
  // 패드 — 같은 화음이 이어지는 마디는(최대 두 마디) 한 번에 길게.
  const padBars = (from, to, level, opts) => {
    for (let bar = from; bar < to;) {
      let len = 1;
      while (bar + len < to && len < 2 && chordName(bar + len) === chordName(bar)) len++;
      pad(ctx, kit, T(bar), len * g.bar, chordAt(bar).pad.map(hz), level, typeof opts === "function" ? opts(bar) : opts);
      bar += len;
    }
  };
  const stabBars = (from, to, vel, cutoff) => {
    for (let bar = from; bar < to; bar++) {
      const notes = chordAt(bar).pad.map((n) => hz(n) * 2);
      const second = chordName(bar - 1) === chordName(bar); // 같은 화음의 둘째 마디는 조금 여리게
      for (const [step, v] of STABS) stab(ctx, kit, at(bar, step), notes, v * vel * (second ? 0.85 : 1), cutoff);
    }
  };
  const pluckBars = (from, to, vel, octave = 2) => {
    for (let bar = from; bar < to; bar++) {
      const ch = chordAt(bar);
      PLUCK.forEach(([step, idx, v], i) => pluck(ctx, kit, at(bar, step), hz(ch.arp[idx]) * octave, v * vel, i % 2 ? 0.45 : -0.45));
    }
  };
  // 선율 — 2칸 이하의 짧은 음에서 바로 이어지는 음은 미끄러진다(포르타멘토). 그 앞 음은 소리를 내리지 않고 넘긴다.
  // 음 목록의 넷째 칸은 반음 옮김(클라이맥스의 온음 위).
  const sing = (bar, notes, voice, { vel = 1, octave = 0, cut = 3200 } = {}) => {
    notes.forEach(([step, len, note, shift = 0], i) => {
      const prev = notes[i - 1];
      const next = notes[i + 1];
      const glide = !!prev && prev[1] <= 2 && prev[0] + prev[1] === step;
      const hold = !!next && len <= 2 && step + len === next[0];
      const when = at(bar, step);
      const dur = at(bar, step + len) - when;
      voice(when, dur, semis(hz(note), octave * 12 + shift), vel, { glide, hold, cut: typeof cut === "function" ? cut(bar + step / 16) : cut });
    });
  };
  const piano = (bar, notes, vel, octave = 0) => {
    for (const [step, len, note] of notes) {
      const when = at(bar, step);
      pianoNote(ctx, kit, when, semis(hz(note), octave * 12), at(bar, step + len) - when, vel, 0.1);
    }
  };

  // ── 인트로 8 — 킥과 럼블 위로 먹먹한 듬성 아르페지오와 어두운 패드, 그 위로 피아노가 주제를 처음부터 끝까지 흘린다(곡을 틀자마자
  //    들리는 15초라 선율이 있어야 한다). 뒤 네 마디에 닫힌 하이햇, 끝 두 마디에 퍼커션.
  for (let bar = 0; bar < 8; bar++) drumBar(bar, { claps: false, open: false, closed: bar >= 4, hatVel: 0.7 });
  padBars(0, 8, 0.026, { cutoff: 800, attack: 1.4 });
  piano(0, THEME, 0.5);
  for (const step of [3, 11]) perc(ctx, kit, at(6, step), 0.35, true, -0.45);
  for (const [step, v, high, pan] of PERC) perc(ctx, kit, at(7, step), v * 0.7, high, pan);
  riser(ctx, kit, T(6), T(8) - 0.02, 0.03);

  // ── 그루브 8 — 베이스가 한 마디마다 걸어 내려가고, 손뼉 · 열린 하이햇. 뒤 네 마디에 라이드 · 퍼커션 · 여린 스탭.
  crash(ctx, kit, T(8), 0.45);
  for (let bar = 8; bar < 16; bar++) drumBar(bar, { ride: bar >= 12 ? "quarter" : null, perc: bar >= 12 ? PERC : null });
  rollBass(8, 16, { vel: 0.9, roots: GROOVE_BASS });
  padBars(8, 16, 0.022, { cutoff: 950 });
  stabBars(12, 16, 0.45, 2600);
  hatRoll(11, 0.8);
  for (let step = 12; step < 16; step++) clap(ctx, kit, at(15, step), 0.35 + 0.1 * (step - 12));
  reverseCymbal(ctx, kit, T(16), g.bar, 0.12);

  // ── 드롭 A1 8 — 스탭이 3-3-2로 찌르고(옥타브 도약 아르페지오), 뒤 네 마디는 플럭이 엇박으로 대답한다.
  impact(ctx, kit, T(16));
  for (let bar = 16; bar < 24; bar++) drumBar(bar, { ride: "quarter", perc: PERC });
  rollBass(16, 24);
  padBars(16, 24, 0.024, { cutoff: 1500 });
  stabBars(16, 20, 1, 4200);
  stabBars(20, 24, 0.7, 3400);
  pluckBars(20, 24, 0.85);
  hatRoll(19);
  tomFill(23);

  // ── 드롭 A2 8 — 한 옥타브 아래 리드가 주제를 먼저 부르고, 다섯째 마디에서 ♭II(A♭)로 한 번 어둡게 꺾는다. 셰이커 · 잘게 쪼갠 퍼커션 ·
  //    8분 라이드로 북이 한 단 촘촘해진다. 마지막 마디는 스네어가 몰아치고 마지막 킥을 비워 브레이크다운으로 떨어진다.
  crash(ctx, kit, T(24), 0.7);
  for (let bar = 24; bar < 32; bar++) {
    drumBar(bar, { ride: "eighths", perc: PERC_B, shake: true, kickSteps: bar === 31 ? [0, 4, 8] : [0, 4, 8, 12] });
  }
  rollBass(24, 32);
  padBars(24, 32, 0.024, { cutoff: 1700 });
  stabBars(24, 32, 0.55, 2600);
  sing(24, THEME, lowA, { octave: -1, vel: 0.9, cut: (x) => curve([[24, 1300], [32, 2300]], x, true) });
  hatRoll(27);
  snareFill(31);

  // ── 브레이크다운 8 — 킥이 빠진다. 패드 · 합창 위로 피아노가 8분음표로 화음을 풀어 굴리고(분산화음) 오른손이 주제를 부른다. 뒤 네
  //    마디에 리드가 여리게 겹치고 아르페지오가 멀리서 돌아온다.
  crash(ctx, kit, T(32), 0.5);
  downlifter(ctx, kit, T(32), g.bar * 2, 0.05);
  padBars(32, 40, 0.017, { cutoff: 2200, attack: 1 });
  for (let bar = 32; bar < 40; bar += 2) {
    const ch = chordAt(bar);
    choir(ctx, kit, T(bar), g.bar * 2, ch.pad.slice(1).map(hz), 0.17);
    pianoNote(ctx, kit, T(bar), hz(ch.root) * 2, g.bar * 2 - 0.1, 0.5);
    bass(T(bar), g.bar * 2, hz(ch.root), 0.24, 110, 0.96);
    // 분산화음 — 근음(한 옥타브 위) → 화음 네 음 → 되짚어 내려온다. 두 마디 16개 8분음표.
    const roll = [hz(ch.root) * 4, ...ch.pad.map(hz), ...ch.pad.slice(1, 3).reverse().map(hz)];
    for (let k = 0; k < 16; k++) {
      pianoNote(ctx, kit, T(bar) + k * g.eighth, roll[k % roll.length], g.eighth * 1.6, 0.3 + (k % 4 === 0 ? 0.08 : 0), (k % 2 ? 0.25 : -0.25));
    }
  }
  piano(32, BREAK_THEME, 0.75);
  sing(36, BREAK_THEME.filter(([step]) => step >= 64).map(([s, l, n]) => [s - 64, l, n]), lead, { vel: 0.5, cut: 1500 });
  for (let bar = 38; bar < 40; bar++) {
    for (let step = 0; step < 16; step++) if (step % 4 !== 2) hats.closed(at(bar, step), CLOSED_HAT[step % 4] * (0.4 + 0.3 * (bar - 38)));
  }
  riser(ctx, kit, T(38), T(S.dropB) - g.beat / 2, 0.1);

  // ── 빌드 4 — 한 마디씩 올라가는 화음 위로 리드가 화음 음을 밟고 D6까지 올라가고, 스네어가 4분 → 8분 → 16분 → 32분으로 몰아치며,
  //    마지막 반 박을 비운다.
  padBars(40, 44, 0.03, (bar) => ({ cutoff: 1400 + 1100 * (bar - 40), attack: 0.3, release: 0.4 }));
  sing(40, BUILD_RISE, lead, { vel: 1, cut: (x) => curve([[40, 900], [44, 4400]], x, true) });
  for (let bar = 40; bar < 44; bar++) {
    const kicks = bar < 43 ? [0, 4, 8, 12] : [0, 2, 4, 6, 8, 10, 12];
    for (const step of kicks) kick(ctx, kit, at(bar, step), 0.7 + 0.08 * (bar - 40), rumbleAt(bar));
    if (bar < 42) for (const step of [4, 12]) clap(ctx, kit, at(bar, step), 0.8);
    for (let step = 0; step < 16; step++) if (step % 4 !== 2 && !(bar === 43 && step >= 14)) hats.closed(at(bar, step), CLOSED_HAT[step % 4] * (0.6 + 0.15 * (bar - 40)));
    const every = [4, 2, 1, 0.5][bar - 40];
    for (let st = 0; st < 16; st += every) {
      if (bar === 43 && st >= 14) break;
      const k = (bar - 40 + st / 16) / 4;
      snare(ctx, kit, at(bar, st), 0.35 + 0.75 * k, k);
    }
  }
  reverseCymbal(ctx, kit, T(S.dropB) - g.beat / 2, g.bar, 0.16);

  // ── 드롭 B 8 — 주제가 높이 터지고 한 옥타브 아래가 받친다. 넓은 패드와 합창, 박 끝을 옥타브로 튕기는 베이스.
  impact(ctx, kit, T(44));
  for (let bar = 44; bar < 52; bar++) drumBar(bar, { ride: "quarter", perc: PERC, shake: true });
  rollBass(44, 52, { drive: true });
  padBars(44, 52, 0.03, { cutoff: 2600, attack: 0.25 });
  for (let bar = 44; bar < 52; bar += 2) choir(ctx, kit, T(bar), g.bar * 2, chordAt(bar).pad.slice(1).map(hz), 0.2);
  sing(44, THEME, lead, { cut: 3600 });
  sing(44, THEME, lowB, { octave: -1, vel: 0.85, cut: 2000 });
  hatRoll(47);
  snareFill(51);
  riser(ctx, kit, T(50), T(52) - 0.02, 0.07);
  reverseCymbal(ctx, kit, T(52), g.bar, 0.14);

  // ── 클라이맥스 8 — 온음 위 A단조로 올라가 같은 주제를 한 번 더 크게 부른다. 슈퍼소 패드(톱니 다섯) · 합창 · 플럭이 한 옥타브 위에서
  //    반짝이고, 8분 라이드 · 잘게 쪼갠 퍼커션. 마지막 마디는 D7(♭9)으로 미끄러져 G단조(아웃트로)를 부른다.
  impact(ctx, kit, T(52));
  crash(ctx, kit, T(56), 0.75);
  for (let bar = 52; bar < 60; bar++) drumBar(bar, { ride: "eighths", perc: PERC_B, shake: true });
  rollBass(52, 60, { drive: true });
  padBars(52, 60, 0.026, { cutoff: 3200, attack: 0.2, voices: SUPERSAW });
  for (let bar = 52; bar < 60; bar += 2) choir(ctx, kit, T(bar), g.bar * 2, chordAt(bar).pad.slice(1).map(hz), 0.24);
  sing(52, THEME_LIFT, lead, { cut: 4200 });
  sing(52, THEME_LIFT, lowB, { octave: -1, vel: 0.85, cut: 2200 });
  pluckBars(56, 60, 0.7, 4);
  tomFill(55);
  tomFill(59, 1.1);
  snareFill(59, 12);

  // ── 아웃트로 12 — G단조로 돌아와 주제 꼬리를 부르고(4), 그루브만 남았다가(4), 인트로 첫머리와 같은 차림(킥 · 럼블 · 먹먹한
  //    아르페지오 · 패드)이 되어 D7(♭9) → Gm9로 처음에 이어진다(4).
  crash(ctx, kit, T(60), 0.8);
  downlifter(ctx, kit, T(60), g.bar * 2, 0.04);
  for (let bar = 60; bar < 72; bar++) {
    if (bar < 64) drumBar(bar, { ride: "quarter", perc: PERC });
    else if (bar < 68) drumBar(bar, { perc: bar < 66 ? PERC : null, hatVel: 1 - 0.12 * (bar - 64) });
    else drumBar(bar, { claps: false, open: false, closed: false });
  }
  hatRoll(63, 0.8);
  tomFill(67, 0.6);
  rollBass(60, 68, { vel: 0.85 });
  sing(60, THEME_TAG, lead, { vel: 0.8, cut: 2800 });
  piano(64, THEME.filter(([step]) => step < 64), 0.42); // 인트로의 주제를 다시 멀리서
  padBars(60, 72, 0.026, (bar) => ({ cutoff: bar < 64 ? 1800 : bar < 68 ? 1100 : 800, attack: 1.2 }));
  downlifter(ctx, kit, T(68), g.bar * 2, 0.03);

  // 사이드체인 — 킥마다 화성 · 베이스 · 리드 · 럼블이 눌렸다 풀린다. 킥이 없는 브레이크다운은 그대로다.
  kit.kicks.sort((x, y) => x - y);
  applyDucking(mix.duckMusic.gain, kit.kicks, 0.5, 0.1);
  applyDucking(mix.duckBass.gain, kit.kicks, 0.55, 0.05);
  applyDucking(mix.duckLead.gain, kit.kicks, 0.82, 0.1);
  applyDucking(mix.duckRumble.gain, kit.kicks, 0.05, 0.09);
  sched.start();
}

// menuSound.js의 MENU_TRACKS에 그대로 들어가는 곡 정보(3번 곡과 같은 모양).
export const ECLIPSE_TRACK = {
  id: "eclipse",
  name: "DUELS (ECLIPSE)",
  bpm: BPM,
  bars: BARS,
  cycles: 1,
  tail: TAIL_SECONDS,
  compose: composeEclipse,
};
