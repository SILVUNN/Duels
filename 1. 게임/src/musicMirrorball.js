// 메뉴 배경음악 7번째 곡 — "DUELS (MIRRORBALL)"
//
// 사용자 요청 — "노래 1개 새로 만들어줘". 앞의 곡들처럼 외부 음원 없이 Web Audio로 직접 작곡·합성하고, menuSound.js가
// OfflineAudioContext로 한 번 구워 반복 재생한다. 믹스 도구(잔향 응답 · 포화 곡선 · 보내기 · 마디마다 만들기 · 사이드체인)는
// 3번 곡(musicAfterglow.js)의 것을 그대로 쓴다.
//
// ── 장르를 앞의 여섯 곡과 겹치지 않게 ───────────────────────────────────────
//              1번 DOOM   2번 STANDING  3번 AFTERGLOW  4번 HORIZON   5번 OVERDRIVE   6번 PIXEL RUSH   7번 MIRRORBALL
//   장르        신스웨이브   시네마틱       리퀴드 DnB      퓨처 베이스     드리프트 폰크     칩튠             누디스코(필터 하우스)
//   템포        132 BPM    96 BPM       174 BPM        150 BPM       140 BPM         160 BPM          118 BPM, 16분음표 스윙
//   조성        E단조       A단조         F단조           D장조          C#단조 프리지안   B♭장조           F#단조(도리안) ↔ A장조
//   리듬        매 박 킥     1·3박 타이코   투스텝          3-3-2-2-4     3-3-2 카우벨     2·4박 스네어      매 박 킥 + 뒷박 열린 하이햇
//   음색        톱니 리드    합창·금관      FM 피아노        슈퍼소 화음     808 카우벨        펄스파            토크박스 · 옥타브 베이스 · 펑크 기타
//
// ── 디스코의 "그 소리"가 실제로 어디서 나오나 ─────────────────────────────────
//   - 옥타브 베이스: 8분음표마다 낮은 근음과 한 옥타브 위를 오간다("둥-둥"). 디스코를 디스코로 들리게 하는 첫째다.
//     톱니 + 사각을 공명 있는 저역 통과 필터에 넣고, 음마다 필터를 확 열었다 닫아 손가락으로 뜯는 탄력을 낸다.
//   - 뒷박 열린 하이햇: 박과 박 사이(앤)마다 "츠" — 808처럼 사각파 여섯 개(205~800Hz, 배음 관계가 아니다)를 겹쳐
//     높은 대역만 남긴 쇳소리다. 하나의 문(게이트)을 같이 써서 닫힌 하이햇이 열린 소리를 끊는다(실제 기계와 같다).
//   - 펑크 기타: 16분음표로 줄을 긁고(뮤트) 뒷박에만 화음을 울린다. 화음을 칠 때는 대역 필터가 확 올라가는 와우가 걸린다.
//   - 로즈 피아노: FM — 같은 높이 사인으로 흔들어 "탕", 14배 높이로 아주 짧게 한 번 더 흔들어 쇠막대 소리. 좌우로
//     천천히 흔들리는(트레몰로) 앰프 소리까지.
//   - 디스코 현: 살짝 어긋난 톱니 셋을 한 음에 겹친 합주. 후렴 직전엔 음계를 빠르게 훑어 올라가는 "현 긋기".
//   - 토크박스: 톱니파를 입 모양(모음 공명 세 개)에 통과시켜 로봇 목소리를 낸다. 음마다 닫힌 "우"에서 열린 "아"로
//     벌어졌다 닫혀 "와-와" 하는 음절이 생긴다.
//   - 필터 하우스: 베이스 · 건반 · 현 · 기타를 한 버스에 모아 저역 통과 필터 하나를 건다. 인트로에서 먹먹하게 시작해
//     열리고, 브레이크에서 물속처럼 한 번 닫혔다가, 아웃트로에서 다시 닫혀 인트로로 이어진다. 킥과 하이햇은 이 필터를
//     거치지 않아 먹먹한 동안에도 박이 또렷하다. 킥마다 그 버스가 출렁인다(사이드체인 펌핑).
//   - 신드럼: 섹션이 넘어갈 때 "퓨우-" 하고 떨어지는 사인 북 — 70년대 디스코의 상징.
//
// ── 화성 ─────────────────────────────────────────────────────────────────
//   그루브(F# 도리안 고리): F#m9 │ F#m9 │ B9 │ B9   — B9의 D#이 도리안 특유의 밝은 6음이다.
//   후렴(A장조 쪽으로):     Dmaj9 │ C#m9 │ Bm9 │ E9 ‖ Dmaj9 │ C#m9 │ Bm9 │ C#7(♭9)
//     IV–iii–ii–V로 한 칸씩 내려오는 시티팝·디스코 진행. 끝의 C#7은 F#단조의 딸림화음이라 그루브(F#m)로 떨어진다.
//   브레이크:              F#m9 │ Bm9 │ E13 │ Amaj9 ‖ F#m9 │ Bm9 │ E13 │ C#7sus → C#7
//     vi–ii–V–I(A장조). 끝의 C#7은 F#m이 아니라 Dmaj9(두 번째 후렴)로 비켜 앉는다(거짓마침) — 후렴이 한 단 떠오른다.
//   건반은 근음을 빼고(베이스가 친다) 3·5·7·9·13음만 쥐어, 코드가 바뀔 때 목소리가 반음 · 온음씩만 움직이게 했다.
//
// ── 곡 구성(56마디, 118 BPM, 약 114초) ─────────────────────────────────────
//   인트로 8 │ 그루브 8 │ 후렴 8 │ 브레이크 8 │ 후렴 8 │ 그루브 8 │ 아웃트로 8
//   필터가    │ 기타 · 건반 │ 현 + 토크 │ 킥이 빠지고 │ 셰이커 · 옥타브 │ 토크박스  │ 필터가 닫히며
//   열린다    │ + 토크박스 │ 박스 후렴  │ 물속처럼    │ 아래 겹침 · 탬버린 │ 높은 응답  │ 인트로로 이어진다
//
// 잡음은 시드 고정 난수다 — 몇 번 구워도 샘플 하나까지 같아 menuSound.js가 앞부분과 전체를 이음매 없이 잇는다.

import {
  hz, seededRandom, makeReverbImpulse, saturationCurve, route, sharedPanner, later, createScheduler,
  makeNoise, noiseHit, applyDucking,
} from "./musicAfterglow.js";

const BPM = 118;
const BARS = 56;
const TAIL_SECONDS = 3;
// RMS(150Hz 위)를 앞의 곡들과 맞춘 값 — 구워서 잰다. 마음대로 올리면 곡을 바꿀 때 음량이 튄다.
const MASTER_GAIN = 0.42;
// 16분음표 스윙 — 뒤쪽 16분음표(홀수 칸)를 16분음표 길이의 이만큼 늦춘다. 디스코 · 펑크의 "튀는" 걸음이다.
const SWING = 0.14;

// 화음 — root는 베이스 근음, keys는 로즈(근음 뺀 보이싱), strings는 현(위 성부), gtr은 기타 세 음.
const CHORDS = {
  "F#m9": { root: "F#1", keys: ["A3", "C#4", "E4", "G#4"], strings: ["C#5", "E5", "A5"], gtr: ["A4", "C#5", "E5"] },
  B9: { root: "B1", keys: ["A3", "C#4", "D#4", "F#4"], strings: ["D#5", "F#5", "A5"], gtr: ["A4", "D#5", "F#5"] },
  Dmaj9: { root: "D2", keys: ["F#3", "A3", "C#4", "E4"], strings: ["C#5", "F#5", "A5"], gtr: ["A4", "C#5", "F#5"] },
  "C#m9": { root: "C#2", keys: ["E3", "G#3", "B3", "D#4"], strings: ["B4", "E5", "G#5"], gtr: ["G#4", "B4", "E5"] },
  Bm9: { root: "B1", keys: ["D3", "F#3", "A3", "C#4"], strings: ["A4", "D5", "F#5"], gtr: ["F#4", "A4", "D5"] },
  E9: { root: "E2", keys: ["D3", "F#3", "G#3", "B3"], strings: ["B4", "D5", "G#5"], gtr: ["G#4", "B4", "D5"] },
  "C#7b9": { root: "C#2", keys: ["E#3", "G#3", "B3", "D4"], strings: ["B4", "E#5", "G#5"], gtr: ["G#4", "B4", "E#5"] },
  E13: { root: "E2", keys: ["D3", "G#3", "C#4", "F#4"], strings: ["B4", "D5", "G#5"], gtr: ["G#4", "C#5", "D5"] },
  Amaj9: { root: "A1", keys: ["G#3", "B3", "C#4", "E4"], strings: ["C#5", "E5", "G#5"], gtr: ["G#4", "C#5", "E5"] },
  "C#7sus": { root: "C#2", keys: ["F#3", "G#3", "B3", "D#4"], strings: ["B4", "F#5", "G#5"], gtr: ["G#4", "B4", "F#5"] },
};
const VAMP = ["F#m9", "F#m9", "B9", "B9"];
const CHORUS = ["Dmaj9", "C#m9", "Bm9", "E9", "Dmaj9", "C#m9", "Bm9", "C#7b9"];
const BREAK = ["F#m9", "Bm9", "E13", "Amaj9", "F#m9", "Bm9", "E13", ["C#7sus", "C#7b9"]]; // 배열은 반 마디씩
// 마디마다의 화음 — 위 구성표를 그대로 이어 붙인다.
const SONG = [
  ...VAMP, ...VAMP, ...VAMP, ...VAMP, ...CHORUS, ...BREAK, ...CHORUS, ...VAMP, ...VAMP, ...VAMP, ...VAMP,
];

// 그루브 베이스(4마디) — [16분음표 칸, 길이, 음, 세기]. 옥타브를 오가다 마디 끝에서 7음 · 5음으로 비틀고, 넷째 마디
// 끝은 B–C#–D#–E로 걸어 올라가 F#(첫 마디)에 닿는다.
const VAMP_BASS = [
  [0, 2, "F#1"], [2, 2, "F#2", 0.8], [4, 2, "F#1"], [6, 1, "F#2", 0.8], [7, 1, "E2", 0.55],
  [8, 2, "F#1"], [10, 2, "F#2", 0.8], [12, 2, "C#2"], [14, 2, "E2", 0.8],
  [16, 2, "F#1"], [18, 2, "F#2", 0.8], [20, 2, "F#1"], [22, 1, "F#2", 0.8], [23, 1, "E2", 0.55],
  [24, 2, "F#1"], [26, 2, "A2", 0.85], [28, 1, "G#2", 0.7], [29, 1, "F#2", 0.55], [30, 1, "E2", 0.75], [31, 1, "C#2", 0.7],
  [32, 2, "B1"], [34, 2, "B2", 0.8], [36, 2, "B1"], [38, 1, "B2", 0.8], [39, 1, "A2", 0.55],
  [40, 2, "B1"], [42, 2, "B2", 0.8], [44, 2, "F#2"], [46, 2, "A2", 0.8],
  [48, 2, "B1"], [50, 2, "B2", 0.8], [52, 2, "B1"], [54, 1, "B2", 0.8], [55, 1, "A2", 0.55],
  [56, 2, "B1"], [58, 2, "C#2", 0.85], [60, 2, "D#2", 0.85], [62, 2, "E2", 0.9],
];
// 후렴 베이스(한 마디, 근음 기준 반음 수) — 옥타브를 오가다 마지막 8분음표는 5도로 다음 화음을 부른다.
const CHORUS_BASS = [[0, 2, 0, 1], [2, 2, 12, 0.8], [4, 2, 0, 1], [6, 1, 12, 0.8], [7, 1, 7, 0.55], [8, 2, 0, 1], [10, 2, 12, 0.8], [12, 2, 0, 1], [14, 2, 7, 0.85]];

// 토크박스 후렴(8마디) — [16분음표 칸, 길이(칸), 음]. 3-3-2로 당겨 치는 머리 동기를 화음마다 옮겨 부르고, 일곱째
// 마디에서 C#6까지 올라갔다가 C#7 위에서 G#–E#(이끔음)로 F#m을 부른다. 센박에는 화음 음을 둔다.
const HOOK = [
  [0, 3, "F#5"], [3, 3, "E5"], [6, 2, "F#5"], [8, 4, "A5"], [12, 2, "F#5"], [14, 2, "E5"], // Dmaj9
  [16, 3, "E5"], [19, 3, "C#5"], [22, 2, "E5"], [24, 6, "G#5"], [30, 2, "F#5"], // C#m9
  [32, 3, "F#5"], [35, 3, "E5"], [38, 2, "D5"], [40, 4, "C#5"], [44, 2, "B4"], [46, 2, "C#5"], // Bm9
  [48, 3, "B4"], [51, 3, "D5"], [54, 2, "E5"], [56, 8, "F#5"], // E9 — 9음 F#을 길게 붙잡는다
  [64, 3, "F#5"], [67, 3, "E5"], [70, 2, "F#5"], [72, 4, "A5"], [76, 2, "F#5"], [78, 2, "E5"], // Dmaj9
  [80, 3, "E5"], [83, 3, "C#5"], [86, 2, "E5"], [88, 4, "G#5"], [92, 2, "A5"], [94, 2, "B5"], // C#m9 — 이번엔 올라간다
  [96, 3, "C#6"], [99, 3, "B5"], [102, 2, "A5"], [104, 4, "F#5"], [108, 2, "D5"], [110, 2, "E5"], // Bm9
  [112, 3, "G#5"], [115, 3, "E#5"], [118, 2, "G#5"], [120, 6, "B5"], [126, 2, "A5"], // C#7(♭9)
];
// 그루브의 토크박스 부름(4마디) — 마디 앞을 비우고 들어와, 둘째 · 넷째 마디는 길게 끌어 기타가 대답할 자리를 남긴다.
const CALL_A = [
  [4, 2, "C#5"], [6, 2, "E5"], [8, 3, "F#5"], [11, 3, "E5"], [14, 2, "C#5"], // F#m9
  [16, 6, "E5"], [22, 2, "F#5"], [24, 8, "A5"],
  [36, 2, "D#5"], [38, 2, "F#5"], [40, 3, "A5"], [43, 3, "G#5"], [46, 2, "F#5"], // B9 — 도리안의 D#
  [48, 4, "D#5"], [52, 2, "F#5"], [54, 2, "E5"], [56, 8, "C#5"],
];
// 두 번째 그루브의 부름 — 같은 리듬을 6도 위에서, 끝은 F#에 내려앉는다.
const CALL_B = [
  [4, 2, "F#5"], [6, 2, "A5"], [8, 3, "C#6"], [11, 3, "B5"], [14, 2, "A5"],
  [16, 6, "B5"], [22, 2, "A5"], [24, 8, "G#5"],
  [36, 2, "F#5"], [38, 2, "A5"], [40, 3, "C#6"], [43, 3, "B5"], [46, 2, "A5"],
  [48, 4, "F#5"], [52, 2, "D#5"], [54, 2, "E5"], [56, 8, "F#5"],
];
// 브레이크 선율(8마디) — 느리게, 입을 덜 벌린 "오"로. 끝의 F#(sus4) → E#(3음)이 C#7을 만들고 G#이 후렴으로 넘긴다.
const BREAK_TUNE = [
  [0, 6, "C#5"], [6, 2, "E5"], [8, 8, "G#5"],
  [16, 6, "F#5"], [22, 2, "E5"], [24, 8, "D5"],
  [32, 6, "C#5"], [38, 2, "D5"], [40, 8, "E5"],
  [48, 8, "C#5"], [56, 4, "B4"], [60, 4, "G#4"],
  [64, 6, "C#5"], [70, 2, "E5"], [72, 8, "A5"],
  [80, 6, "F#5"], [86, 2, "A5"], [88, 8, "B5"],
  [96, 4, "B5"], [100, 4, "G#5"], [104, 6, "F#5"], [110, 2, "E5"],
  [112, 8, "F#5"], [120, 6, "E#5"], [126, 2, "G#5"],
];
const VOWEL_CYCLE = ["a", "e", "a", "o"]; // 짧은 음은 모음을 돌려 가사처럼, 긴 음은 "아"로 크게 연다

// 로즈 반주 리듬 — [칸, 길이, 세기]. 그루브는 기타가 뒷박을 채우니 앞당겨 치는 음 위주로 비우고, 후렴은 길게 깐다.
const COMP_GROOVE = [[0, 3, 0.8], [7, 2, 0.6], [11, 4, 0.72]];
const COMP_CHORUS = [[0, 6, 0.8], [6, 2, 0.55], [8, 6, 0.75], [14, 2, 0.5]];
// 펑크 기타 — [칸, 세기, 뮤트]. 뒷박(2·6·10·14칸)에만 화음이 울리고 나머지는 줄을 긁는 "칙".
const GTR_PATTERN = [
  [0, 0.5, true], [1, 0.3, true], [2, 1, false], [3, 0.35, true], [4, 0.5, true], [6, 0.95, false], [7, 0.35, true],
  [8, 0.5, true], [9, 0.3, true], [10, 1, false], [11, 0.35, true], [12, 0.5, true], [13, 0.4, true], [14, 0.95, false], [15, 0.4, true],
];
const CLOSED_HAT = [0.42, 0.22, 0, 0.3]; // 한 박 네 칸 — 셋째 칸(뒷박)은 열린 하이햇 자리
const SHAKER = [0.5, 0.25, 0.8, 0.3];

// 토크박스 모음 — 첫째 · 둘째 · 셋째 공명(Hz). 입을 닫으면 셋 다 내려가고, "아"에서 가장 넓게 벌어진다.
const VOWELS = { a: [760, 1150, 2500], e: [520, 1820, 2560], o: [560, 860, 2450], u: [330, 820, 2300] };
const FORMANT_Q = [6, 9, 12];
const FORMANT_GAIN = [1, 0.7, 0.32];
const HAT_TONES = [205.3, 304.4, 369.6, 522.7, 540, 800]; // TR-808 하이햇의 사각파 여섯 음

const semis = (freq, n) => freq * Math.pow(2, n / 12);

function createMix(ctx, g, random, total) {
  const master = ctx.createGain();
  const glue = ctx.createDynamicsCompressor();
  glue.threshold.value = -15;
  glue.knee.value = 8;
  glue.ratio.value = 2.4;
  glue.attack.value = 0.012;
  glue.release.value = 0.2;
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -2;
  limiter.knee.value = 0;
  limiter.ratio.value = 20;
  limiter.attack.value = 0.002;
  limiter.release.value = 0.08;
  const out = ctx.createGain();
  out.gain.value = MASTER_GAIN;
  master.connect(glue).connect(limiter).connect(out).connect(ctx.destination);

  // 킥 — 필터 하우스 필터를 거치지 않는다. 살짝 포화시켜 단단하게.
  const kickBus = ctx.createGain();
  const kickDrive = ctx.createWaveShaper();
  kickDrive.curve = saturationCurve(1.6);
  kickBus.connect(kickDrive).connect(master);
  // 하이햇 · 클랩 · 셰이커 · 심벌 — 역시 필터 밖.
  const drums = ctx.createGain();
  drums.connect(master);

  // "밴드" — 베이스 · 건반 · 현 · 기타. 필터 하우스의 저역 통과 필터와 사이드체인 펌핑이 여기 하나에 걸린다.
  // 잔향도 필터를 지난 뒤에서 보낸다 — 인트로처럼 필터가 닫혀 있을 때 밝은 잔향만 새어 나오지 않게.
  const band = ctx.createGain();
  const bandFilter = ctx.createBiquadFilter();
  bandFilter.type = "lowpass";
  bandFilter.Q.value = 1.4;
  bandFilter.frequency.automationRate = "k-rate"; // 128샘플마다 한 번 — 매 샘플 계수를 다시 구하면 굽는 시간이 몇 배다
  const duckBand = ctx.createGain();
  band.connect(bandFilter).connect(duckBand).connect(master);
  const bandRev = ctx.createGain();
  bandRev.gain.value = 0.14;
  bandFilter.connect(bandRev);

  const bass = ctx.createGain();
  bass.connect(band);
  // 로즈 — 좌우로 천천히 흔들리는 앰프 트레몰로.
  const keys = ctx.createGain();
  const tremolo = ctx.createStereoPanner();
  const tremLfo = ctx.createOscillator();
  tremLfo.frequency.value = 4.6;
  const tremDepth = ctx.createGain();
  tremDepth.gain.value = 0.34;
  tremLfo.connect(tremDepth).connect(tremolo.pan);
  tremLfo.start(0);
  tremLfo.stop(total);
  keys.connect(tremolo).connect(band);
  const strings = ctx.createGain();
  strings.connect(band);
  const gtr = ctx.createGain();
  gtr.connect(sharedPanner(band, 0.36));

  const lead = ctx.createGain();
  lead.connect(master);
  const sfx = ctx.createGain();
  sfx.connect(master);

  // 잔향 — 2.2초, 260Hz 아래는 보내지 않는다.
  const rev = ctx.createGain();
  const revHighpass = ctx.createBiquadFilter();
  revHighpass.type = "highpass";
  revHighpass.frequency.value = 260;
  const convolver = ctx.createConvolver();
  convolver.buffer = makeReverbImpulse(ctx, 2.2, random);
  const revReturn = ctx.createGain();
  revReturn.gain.value = 0.32;
  rev.connect(revHighpass).connect(convolver).connect(revReturn).connect(master);
  bandRev.connect(rev);

  // 좌우로 튀는 8분음표 딜레이 — 토크박스와 신드럼에 꼬리를 준다.
  const del = ctx.createGain();
  const left = ctx.createDelay(1.5);
  const right = ctx.createDelay(1.5);
  left.delayTime.value = g.eighth;
  right.delayTime.value = g.eighth;
  const tone = ctx.createBiquadFilter();
  tone.type = "bandpass";
  tone.frequency.value = 1900;
  tone.Q.value = 0.5;
  const cross = ctx.createGain();
  cross.gain.value = 0.55;
  const back = ctx.createGain();
  back.gain.value = 0.38;
  const panL = ctx.createStereoPanner();
  panL.pan.value = -0.65;
  const panR = ctx.createStereoPanner();
  panR.pan.value = 0.65;
  const delReturn = ctx.createGain();
  delReturn.gain.value = 0.26;
  del.connect(tone).connect(left);
  left.connect(panL).connect(delReturn);
  left.connect(cross).connect(right);
  right.connect(panR).connect(delReturn);
  right.connect(back).connect(left);
  delReturn.connect(master);

  return { master, kickBus, drums, band, bandFilter, duckBand, bass, keys, strings, gtr, lead, sfx, rev, del };
}

// ── 지속 악기(곡 내내 켜 두고 자동화만 한다) ─────────────────────────────────

// 옥타브 베이스 — 톱니 + 사각을 공명 있는 저역 통과에 넣고, 음마다 필터를 확 열었다 닫아 뜯는 탄력을 낸다.
// 사인을 원음 높이로 깔아 필터가 닫혀도 무게가 남는다. 한 목소리라 음이 겹치지 않는다(실제 베이스처럼).
function createBass(ctx, mix, total) {
  const saw = ctx.createOscillator();
  saw.type = "sawtooth";
  const sq = ctx.createOscillator();
  sq.type = "square";
  sq.detune.value = 6;
  const sqGain = ctx.createGain();
  sqGain.gain.value = 0.45;
  const sine = ctx.createOscillator();
  const sineGain = ctx.createGain();
  sineGain.gain.value = 0.6;
  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.Q.value = 5;
  filter.frequency.automationRate = "k-rate";
  filter.frequency.setValueAtTime(320, 0);
  const amp = ctx.createGain();
  amp.gain.setValueAtTime(0, 0);
  const drive = ctx.createWaveShaper();
  drive.curve = saturationCurve(1.8);
  const trim = ctx.createGain();
  trim.gain.value = 0.27;
  saw.connect(filter);
  sq.connect(sqGain).connect(filter);
  filter.connect(amp);
  sine.connect(sineGain).connect(amp);
  amp.connect(drive).connect(trim).connect(mix.bass);
  for (const osc of [saw, sq, sine]) {
    osc.start(0);
    osc.stop(total);
  }
  return function note(when, dur, freq, vel = 1) {
    for (const osc of [saw, sq, sine]) osc.frequency.setValueAtTime(freq, when);
    amp.gain.setTargetAtTime(vel, when, 0.003);
    amp.gain.setTargetAtTime(0, when + dur - Math.min(dur * 0.18, 0.05), 0.014); // 짧은 음은 끊어 치고, 긴 음은 끝까지 끈다
    const f = filter.frequency;
    f.setTargetAtTime(700 + 2300 * vel, when, 0.002);
    f.setTargetAtTime(300, when + 0.012, 0.07);
  };
}

// 하이햇 — 808처럼 사각파 여섯 개를 겹쳐 높은 대역만 남긴다. 문(게이트)이 하나라 닫힌 하이햇이 열린 소리를 끊는다.
function createHats(ctx, mix, total) {
  const sum = ctx.createGain();
  sum.gain.value = 0.95;
  for (const f of HAT_TONES) {
    const osc = ctx.createOscillator();
    osc.type = "square";
    osc.frequency.value = f;
    osc.connect(sum);
    osc.start(0);
    osc.stop(total);
  }
  const band = ctx.createBiquadFilter();
  band.type = "bandpass";
  band.frequency.value = 10000;
  band.Q.value = 0.7;
  const high = ctx.createBiquadFilter();
  high.type = "highpass";
  high.frequency.value = 7000;
  const gate = ctx.createGain();
  gate.gain.setValueAtTime(0, 0);
  sum.connect(band).connect(high).connect(gate).connect(sharedPanner(mix.drums, 0.12));
  return function hat(when, vel, open = false) {
    gate.gain.setValueAtTime(vel, when);
    gate.gain.setTargetAtTime(0, when + 0.002, open ? 0.1 : 0.022);
  };
}

// 토크박스 — 톱니 + 사각을 모음 공명 셋(대역 통과)에 통과시킨다. 음마다 닫힌 "우"에서 그 음의 모음으로 벌렸다가,
// 끝에서 다시 닫는다. 이어지는 음은 아주 짧게 미끄러지고, 긴 음에는 늦게 떨림이 든다.
function createTalkbox(ctx, mix, total, { level = 1, pan = 0, sends = [0.18, 0.2] } = {}) {
  const saw = ctx.createOscillator();
  saw.type = "sawtooth";
  const sq = ctx.createOscillator();
  sq.type = "square";
  sq.detune.value = 7;
  const sqGain = ctx.createGain();
  sqGain.gain.value = 0.35;
  const source = ctx.createGain();
  saw.connect(source);
  sq.connect(sqGain).connect(source);
  const pre = ctx.createBiquadFilter();
  pre.type = "lowpass";
  pre.frequency.value = 5200;
  source.connect(pre);
  const env = ctx.createGain();
  env.gain.setValueAtTime(0, 0);
  const formants = FORMANT_Q.map((q, i) => {
    const f = ctx.createBiquadFilter();
    f.type = "bandpass";
    f.Q.value = q;
    f.frequency.automationRate = "k-rate";
    f.frequency.setValueAtTime(VOWELS.u[i], 0);
    const gain = ctx.createGain();
    gain.gain.value = FORMANT_GAIN[i];
    pre.connect(f).connect(gain).connect(env);
    return f;
  });
  // 몸통 — 원음을 조금 섞어 모음이 바뀌어도 음높이가 또렷하게.
  const body = ctx.createBiquadFilter();
  body.type = "lowpass";
  body.frequency.value = 1400;
  const bodyGain = ctx.createGain();
  bodyGain.gain.value = 0.1;
  pre.connect(body).connect(bodyGain).connect(env);
  const vibrato = ctx.createOscillator();
  vibrato.frequency.value = 5.2;
  const depth = ctx.createGain();
  depth.gain.setValueAtTime(0, 0);
  vibrato.connect(depth);
  depth.connect(saw.detune);
  depth.connect(sq.detune);
  const trim = ctx.createGain();
  trim.gain.value = 0.56 * level;
  env.connect(trim);
  route(trim, pan ? sharedPanner(mix.lead, pan) : mix.lead, [[mix.rev, sends[0]], [mix.del, sends[1]]]);
  for (const osc of [saw, sq, vibrato]) {
    osc.start(0);
    osc.stop(total);
  }
  let lastEnd = -1;
  let lastFreq = 0;
  return function note(when, dur, freq, vel = 1, vowel = "a") {
    const legato = Math.abs(when - lastEnd) < 0.02 && lastFreq > 0;
    for (const osc of [saw, sq]) {
      if (legato) {
        osc.frequency.setValueAtTime(lastFreq, when);
        osc.frequency.exponentialRampToValueAtTime(freq, when + 0.03);
      } else osc.frequency.setValueAtTime(freq, when);
    }
    env.gain.setTargetAtTime(vel, when, 0.006);
    env.gain.setTargetAtTime(0, when + dur - 0.03, 0.018);
    const open = Math.min(0.09, dur * 0.35);
    const shape = VOWELS[vowel];
    formants.forEach((f, i) => {
      const p = f.frequency;
      p.setValueAtTime(VOWELS.u[i], when);
      p.linearRampToValueAtTime(shape[i], when + open);
      p.setValueAtTime(shape[i], when + Math.max(open, dur * 0.7));
      p.linearRampToValueAtTime((shape[i] + VOWELS.u[i]) / 2, when + dur);
    });
    depth.gain.setValueAtTime(0, when);
    if (dur > 0.35) depth.gain.linearRampToValueAtTime(20, when + Math.min(0.35, dur * 0.6));
    lastEnd = when + dur;
    lastFreq = freq;
  };
}

// ── 한 번씩 만드는 악기 ─────────────────────────────────────────────────────

// 로즈 한 음 — FM. 같은 높이 사인으로 흔들어 "탕"(세게 칠수록 많이 흔들어 밝다), 14배 높이로 아주 짧게 한 번 더
// 흔들어 쇠막대를 때리는 소리를 얹는다.
function rhodesNote(ctx, mix, when, dur, freq, vel) {
  const carrier = ctx.createOscillator();
  carrier.frequency.value = freq;
  const mod = ctx.createOscillator();
  mod.frequency.value = freq;
  const modDepth = ctx.createGain();
  const index = freq * (0.7 + 1.3 * vel);
  modDepth.gain.setValueAtTime(index, when);
  modDepth.gain.setTargetAtTime(index * 0.22, when + 0.004, 0.2);
  const tine = ctx.createOscillator();
  tine.frequency.value = freq * 14;
  const tineDepth = ctx.createGain();
  tineDepth.gain.setValueAtTime(freq * 0.8 * vel, when);
  tineDepth.gain.setTargetAtTime(0, when + 0.002, 0.012);
  mod.connect(modDepth).connect(carrier.frequency);
  tine.connect(tineDepth).connect(carrier.frequency);
  const amp = ctx.createGain();
  const peak = 0.14 * vel;
  amp.gain.setValueAtTime(0, when);
  amp.gain.linearRampToValueAtTime(peak, when + 0.004);
  amp.gain.setTargetAtTime(peak * 0.5, when + 0.01, 0.4);
  amp.gain.setTargetAtTime(0, when + dur, 0.07);
  carrier.connect(amp).connect(mix.keys);
  const end = when + dur + 0.5;
  for (const osc of [carrier, mod, tine]) {
    osc.start(when);
    osc.stop(end);
  }
}
function rhodes(ctx, kit, when, dur, notes, vel) {
  later(ctx, when, () => {
    notes.forEach((n, i) => rhodesNote(ctx, kit.mix, when + i * 0.004, dur, hz(n), vel)); // 손가락이 아주 조금씩 어긋난다
  });
}

// 디스코 현 — 한 음에 살짝 어긋난 톱니 셋(왼쪽 · 가운데 · 오른쪽). attack을 길게 주면 깔리는 현, 짧게 주면 찌르는 현.
function strings(ctx, kit, when, dur, freqs, level, { attack = 0.2, release = 0.3, rev = 0.3 } = {}) {
  later(ctx, when, () => {
    const sum = ctx.createGain();
    const tone = ctx.createBiquadFilter();
    tone.type = "lowpass";
    tone.frequency.value = 3800;
    tone.Q.value = 0.6;
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(0, when);
    amp.gain.linearRampToValueAtTime(level, when + attack);
    amp.gain.setValueAtTime(level, when + Math.max(attack, dur));
    amp.gain.linearRampToValueAtTime(0, when + Math.max(attack, dur) + release);
    sum.connect(tone).connect(amp);
    route(amp, kit.mix.strings, [[kit.mix.rev, rev]]);
    const end = when + Math.max(attack, dur) + release + 0.05;
    for (const freq of freqs) {
      [[-11, -0.5], [0, 0], [11, 0.5]].forEach(([cents, pan]) => {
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
// 현 긋기 — 후렴 직전 음계를 32분음표로 훑어 올라간다.
function stringRip(ctx, kit, arrive, notes, step, level) {
  notes.forEach((n, i) => {
    const when = arrive - (notes.length - i) * step;
    strings(ctx, kit, when, step * 1.1, [hz(n), hz(n) / 2], level * (0.55 + 0.45 * (i / (notes.length - 1))), { attack: 0.008, release: 0.06, rev: 0.2 });
  });
}

// 펑크 기타 한 번 — 울리는 화음은 세 음을 대역 통과에 넣고 필터가 확 올라가는 와우를 건다. 뮤트(손바닥으로 줄을 덮고
// 긁는 "칙")는 음높이가 거의 없어 잡음만 쓴다 — 한 마디에 열한 번이라 오실레이터를 만들면 굽는 시간이 크게 는다.
function guitar(ctx, kit, when, notes, vel, mute) {
  if (mute) {
    noiseHit(ctx, kit, when, 0.03, [["bandpass", 1700, 1.6]], 0.9 * vel, 0.009, kit.mix.gtr);
    return;
  }
  later(ctx, when, () => {
    const band = ctx.createBiquadFilter();
    band.type = "bandpass";
    band.Q.value = 1.3;
    band.frequency.automationRate = "k-rate";
    band.frequency.setValueAtTime(760, when);
    band.frequency.exponentialRampToValueAtTime(2700, when + 0.05);
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(1.1 * vel, when);
    amp.gain.setTargetAtTime(0, when + 0.004, 0.04);
    band.connect(amp);
    route(amp, kit.mix.gtr, [[kit.mix.rev, 0.08]]);
    const end = when + 0.25;
    notes.forEach((n, i) => {
      const osc = ctx.createOscillator();
      osc.type = "sawtooth";
      osc.frequency.value = hz(n);
      osc.connect(band);
      osc.start(when + i * 0.003); // 피크가 줄을 위에서 아래로 긁는 시간차
      osc.stop(end);
    });
  });
  noiseHit(ctx, kit, when, 0.015, [["bandpass", 3000, 0.9]], 0.4 * vel, 0.004, kit.mix.gtr);
}

// ── 북 ───────────────────────────────────────────────────────────────────
function kick(ctx, kit, when, vel = 1) {
  later(ctx, when, () => {
    const osc = ctx.createOscillator();
    osc.frequency.setValueAtTime(150, when);
    osc.frequency.exponentialRampToValueAtTime(58, when + 0.04);
    osc.frequency.exponentialRampToValueAtTime(46, when + 0.3);
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(0.9 * vel, when);
    amp.gain.setTargetAtTime(0, when + 0.06, 0.09);
    osc.connect(amp).connect(kit.mix.kickBus);
    osc.start(when);
    osc.stop(when + 0.6);
  });
  noiseHit(ctx, kit, when, 0.01, [["highpass", 2500]], 0.16 * vel, 0.003, kit.mix.kickBus); // 머리의 딸깍
  kit.kicks.push(when);
}
// 손뼉 — 짧은 잡음 세 번이 10ms 간격으로 겹치고(여러 사람이 동시에 친 것처럼) 그 뒤로 방 울림이 따라온다.
function clap(ctx, kit, when, vel = 1) {
  for (const [dt, peak] of [[0, 1.1], [0.011, 1], [0.021, 0.95]]) {
    noiseHit(ctx, kit, when + dt, 0.03, [["bandpass", 1250, 1.1], ["highpass", 600]], peak * vel, 0.004, kit.mix.drums);
  }
  noiseHit(ctx, kit, when + 0.03, 0.4, [["bandpass", 1150, 0.9]], 0.78 * vel, 0.06, kit.mix.drums, 0, [[kit.mix.rev, 0.22]]);
}
function shaker(ctx, kit, when, vel) {
  noiseHit(ctx, kit, when, 0.06, [["bandpass", 9000, 1.4], ["highpass", 5500]], 0.32 * vel, 0.018, kit.mix.drums, -0.32);
}
function snare(ctx, kit, when, vel = 1) {
  noiseHit(ctx, kit, when, 0.12, [["bandpass", 1900, 0.8]], 0.42 * vel, 0.03, kit.mix.drums, 0, [[kit.mix.rev, 0.12]]);
  later(ctx, when, () => {
    const osc = ctx.createOscillator();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(200, when);
    osc.frequency.exponentialRampToValueAtTime(150, when + 0.05);
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(0.2 * vel, when);
    amp.gain.setTargetAtTime(0, when + 0.01, 0.03);
    osc.connect(amp).connect(kit.mix.drums);
    osc.start(when);
    osc.stop(when + 0.2);
  });
}
function crash(ctx, kit, when, vel = 1) {
  noiseHit(ctx, kit, when, 2, [["highpass", 4500]], 0.22 * vel, 0.6, kit.mix.drums, 0, [[kit.mix.rev, 0.25]]);
}
// 신드럼 — 높은 데서 "퓨우-" 하고 떨어지는 사인 북(70년대 디스코).
function syndrum(ctx, kit, when, from, to, vel = 1) {
  later(ctx, when, () => {
    const osc = ctx.createOscillator();
    osc.frequency.setValueAtTime(from, when);
    osc.frequency.exponentialRampToValueAtTime(to, when + 0.28);
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(0.32 * vel, when);
    amp.gain.setTargetAtTime(0, when + 0.02, 0.09);
    osc.connect(amp);
    route(amp, kit.mix.sfx, [[kit.mix.rev, 0.2], [kit.mix.del, 0.25]]);
    osc.start(when);
    osc.stop(when + 0.6);
  });
}
function riser(ctx, kit, from, to, peak) {
  later(ctx, from, () => {
    const src = ctx.createBufferSource();
    src.buffer = kit.noise;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = "bandpass";
    f.Q.value = 1.2;
    f.frequency.setValueAtTime(400, from);
    f.frequency.exponentialRampToValueAtTime(8000, to);
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(0.0001, from);
    amp.gain.exponentialRampToValueAtTime(peak, to - 0.02);
    amp.gain.linearRampToValueAtTime(0, to);
    src.connect(f).connect(amp);
    route(amp, kit.mix.sfx, [[kit.mix.rev, 0.2]]);
    src.start(from);
    src.stop(to + 0.02);
  });
}

function composeMirrorball(ctx, g) {
  const sched = createScheduler(ctx, g.bar);
  const random = seededRandom(0xd15c0b11);
  const total = g.bar * BARS + TAIL_SECONDS;
  const mix = createMix(ctx, g, random, total);
  const kit = { mix, random, noise: makeNoise(ctx, random), kicks: [] };
  const T = (bar) => bar * g.bar;
  const s16 = g.sixteenth;
  const swing = SWING * s16;
  const at = (bar, step) => T(bar) + step * s16 + (step % 2 === 1 ? swing : 0);
  const chordAt = (bar, step = 0) => {
    const entry = SONG[((bar % BARS) + BARS) % BARS];
    return CHORDS[Array.isArray(entry) ? entry[step < 8 ? 0 : 1] : entry];
  };
  const bass = createBass(ctx, mix, total);
  const hat = createHats(ctx, mix, total);
  const talk = createTalkbox(ctx, mix, total);
  const low = createTalkbox(ctx, mix, total, { level: 0.55, pan: -0.2, sends: [0.12, 0.06] }); // 두 번째 후렴의 옥타브 아래

  // 필터 하우스 필터 — 인트로에서 열리고, 브레이크에서 한 번 닫혔다 열리고, 아웃트로에서 닫힌다. 끝이 처음과 같은
  // 값이라 되감겨도 티가 없다.
  const bf = mix.bandFilter.frequency;
  bf.setValueAtTime(320, 0);
  bf.exponentialRampToValueAtTime(900, T(4));
  bf.exponentialRampToValueAtTime(6000, T(8) - g.beat / 2);
  bf.setValueAtTime(20000, T(8));
  bf.setValueAtTime(20000, T(24));
  bf.exponentialRampToValueAtTime(1400, T(24) + g.beat);
  bf.setValueAtTime(1400, T(28));
  bf.exponentialRampToValueAtTime(16000, T(32) - g.beat / 2);
  bf.setValueAtTime(20000, T(32));
  bf.setValueAtTime(20000, T(48));
  bf.exponentialRampToValueAtTime(900, T(51));
  bf.exponentialRampToValueAtTime(320, T(52));

  // ── 마디 단위 도우미 ──
  const drumBar = (bar, { kicks = true, claps = true, closed = true, open = true, shake = false, kickVel = 1 } = {}) => {
    if (kicks) for (let b = 0; b < 4; b++) kick(ctx, kit, at(bar, b * 4), kickVel);
    if (claps) for (const step of [4, 12]) clap(ctx, kit, at(bar, step));
    for (let step = 0; step < 16; step++) {
      if (step % 4 === 2) {
        if (open) hat(at(bar, step), 0.75, true);
      } else if (closed) hat(at(bar, step), CLOSED_HAT[step % 4]);
      if (shake) shaker(ctx, kit, at(bar, step), SHAKER[step % 4]);
    }
  };
  const vampBass = (from, to, vel = 1) => {
    for (let bar = from; bar < to; bar += 4) {
      for (const [step, len, note, v = 1] of VAMP_BASS) {
        const when = at(bar, step);
        bass(when, at(bar, step + len) - when, hz(note), v * vel);
      }
    }
  };
  const chorusBass = (from, to) => {
    for (let bar = from; bar < to; bar++) {
      const root = hz(chordAt(bar).root);
      for (const [step, len, shift, v] of CHORUS_BASS) {
        const when = at(bar, step);
        bass(when, at(bar, step + len) - when, semis(root, shift), v);
      }
    }
  };
  const comp = (from, to, pattern, vel) => {
    for (let bar = from; bar < to; bar++) {
      for (const [step, len, v] of pattern) {
        const when = at(bar, step);
        rhodes(ctx, kit, when, at(bar, step + len) - when, chordAt(bar, step).keys, v * vel);
      }
    }
  };
  const guitarBars = (from, to, vel) => {
    for (let bar = from; bar < to; bar++) {
      for (const [step, v, mute] of GTR_PATTERN) guitar(ctx, kit, at(bar, step), chordAt(bar, step).gtr, v * vel, mute);
    }
  };
  const stringPad = (from, to, level, { octave = false, attack = 0.2 } = {}) => {
    for (let bar = from; bar < to; bar++) {
      for (const half of [0, 8]) {
        const ch = chordAt(bar, half);
        if (half === 8 && ch === chordAt(bar, 0)) continue; // 반 마디 화음이 아니면 한 번에 길게
        const len = half === 0 && ch === chordAt(bar, 8) ? 16 : 8;
        const freqs = ch.strings.map(hz);
        strings(ctx, kit, at(bar, half), len * s16, octave ? [...freqs, ...freqs.map((f) => f / 2)] : freqs, level, { attack });
      }
    }
  };
  const sing = (bar, notes, voice, { vel = 1, octave = 0, vowel } = {}) => {
    notes.forEach(([step, len, note], i) => {
      const when = at(bar, step);
      const dur = at(bar, step + len) - when - 0.012;
      voice(when, dur, semis(hz(note), octave * 12), vel, vowel ?? (len >= 4 ? "a" : VOWEL_CYCLE[i % 4]));
    });
  };
  const ripInto = (bar, notes, level) => stringRip(ctx, kit, T(bar), notes, s16 / 2, level);

  // ── 인트로 8 — 킥과 열린 하이햇 위로 먹먹한 베이스 · 로즈가 흐르다가, 뒤 네 마디에 손뼉 · 16분 하이햇 · 기타가 붙는다.
  for (let bar = 0; bar < 8; bar++) drumBar(bar, { claps: bar >= 4, closed: bar >= 4 });
  vampBass(0, 8, 0.85);
  comp(0, 8, COMP_GROOVE, 0.6);
  guitarBars(4, 8, 0.7);
  riser(ctx, kit, T(6), T(8) - g.beat / 2, 0.035);

  // ── 그루브 8 — 필터가 활짝 열리고 토크박스가 부른다.
  crash(ctx, kit, T(8), 0.55);
  for (let bar = 8; bar < 16; bar++) drumBar(bar);
  vampBass(8, 16);
  comp(8, 16, COMP_GROOVE, 0.8);
  guitarBars(8, 16, 1);
  sing(8, CALL_A, talk, { vel: 0.9 });
  sing(12, CALL_A, talk, { vel: 0.95 });
  syndrum(ctx, kit, at(15, 12), 880, 160);
  syndrum(ctx, kit, at(15, 14), 660, 130, 0.9);
  riser(ctx, kit, T(14), T(16) - 0.02, 0.04);
  ripInto(16, ["C#5", "D5", "E5", "F#5", "G#5", "A5"], 0.06);

  // ── 후렴 8 — 현이 깔리고 토크박스가 후렴을 부른다.
  crash(ctx, kit, T(16), 0.85);
  for (let bar = 16; bar < 24; bar++) drumBar(bar);
  chorusBass(16, 24);
  comp(16, 24, COMP_CHORUS, 0.75);
  guitarBars(16, 24, 0.75);
  stringPad(16, 24, 0.055);
  sing(16, HOOK, talk);

  // ── 브레이크 8 — 킥이 빠지고 필터가 물속처럼 닫힌다. 로즈 · 현 · 긴 베이스 위로 느린 선율, 뒤 네 마디에 하이햇이
  //    돌아오고 마지막 두 마디는 킥 · 스네어 롤로 다시 쌓는다. 마지막 반 박은 비워 두 번째 후렴을 터뜨린다.
  crash(ctx, kit, T(24), 0.45);
  for (let bar = 24; bar < 32; bar++) {
    for (const half of [0, 8]) {
      const ch = chordAt(bar, half);
      if (half === 8 && ch === chordAt(bar, 0)) continue;
      const len = half === 0 && ch === chordAt(bar, 8) ? 16 : 8;
      const when = at(bar, half);
      rhodes(ctx, kit, when, len * s16 - 0.05, ch.keys, 0.7);
      const root = hz(ch.root);
      const end = bar === 31 && half === 8 ? T(32) - g.beat / 2 : when + len * s16;
      bass(when, end - when, root, 0.35);
    }
  }
  stringPad(24, 32, 0.042, { attack: 0.5 });
  sing(24, BREAK_TUNE, talk, { vel: 0.65, vowel: "o" });
  for (let bar = 28; bar < 30; bar++) drumBar(bar, { kicks: false, claps: false, open: bar === 29, shake: true });
  for (let bar = 30; bar < 32; bar++) {
    for (let b = 0; b < 4; b++) {
      if (bar === 31 && b === 3) break; // 마지막 박은 비운다
      kick(ctx, kit, at(bar, b * 4), 0.85);
    }
    for (let step = 0; step < 16; step += bar === 30 ? 2 : 1) {
      if (bar === 31 && step >= 14) break;
      const k = (bar - 30 + step / 16) / 2;
      snare(ctx, kit, at(bar, step), 0.2 + 0.5 * k);
    }
  }
  riser(ctx, kit, T(28), T(32) - g.beat / 2, 0.07);
  ripInto(32, ["C#5", "D5", "E#5", "F#5", "G#5", "A5"], 0.065);

  // ── 두 번째 후렴 8 — 셰이커 · 옥타브 아래 겹침 · 현도 옥타브로 두껍게.
  crash(ctx, kit, T(32), 1);
  for (let bar = 32; bar < 40; bar++) drumBar(bar, { shake: true });
  chorusBass(32, 40);
  comp(32, 40, COMP_CHORUS, 0.8);
  guitarBars(32, 40, 0.8);
  stringPad(32, 40, 0.048, { octave: true });
  sing(32, HOOK, talk);
  sing(32, HOOK, low, { octave: -1, vowel: "o" });

  // ── 두 번째 그루브 8 — 토크박스가 6도 위에서 대답하고, 현이 길게 부풀었다 가라앉는다.
  crash(ctx, kit, T(40), 0.6);
  for (let bar = 40; bar < 48; bar++) drumBar(bar, { shake: true });
  vampBass(40, 48);
  comp(40, 48, COMP_GROOVE, 0.8);
  guitarBars(40, 48, 1);
  stringPad(40, 48, 0.03, { attack: 0.9 });
  sing(40, CALL_B, talk, { vel: 0.9 });
  sing(44, CALL_B, talk, { vel: 0.95 });
  syndrum(ctx, kit, at(47, 12), 880, 160);
  syndrum(ctx, kit, at(47, 14), 660, 130, 0.9);

  // ── 아웃트로 8 — 필터가 닫히고 하나씩 빠져, 뒤 네 마디는 인트로 첫머리와 같은 차림이 되어 그대로 이어진다.
  crash(ctx, kit, T(48), 0.4);
  for (let bar = 48; bar < 56; bar++) drumBar(bar, { claps: bar < 52, closed: bar < 52 });
  vampBass(48, 56, 0.85);
  comp(48, 56, COMP_GROOVE, 0.6);
  guitarBars(48, 52, 0.7);

  // 사이드체인 — 킥마다 밴드 전체가 출렁인다(필터 하우스의 펌핑). 브레이크처럼 킥이 없는 곳은 그대로다.
  kit.kicks.sort((x, y) => x - y);
  applyDucking(mix.duckBand.gain, kit.kicks, 0.55, 0.08);
  sched.start();
}

// menuSound.js의 MENU_TRACKS에 그대로 들어가는 곡 정보(3번 곡과 같은 모양).
export const MIRRORBALL_TRACK = {
  id: "mirrorball",
  name: "DUELS (MIRRORBALL)",
  bpm: BPM,
  bars: BARS,
  cycles: 1,
  tail: TAIL_SECONDS,
  compose: composeMirrorball,
};
