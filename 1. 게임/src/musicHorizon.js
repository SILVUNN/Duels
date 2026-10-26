// 메뉴 배경음악 4번째 곡 — "DUELS (HORIZON)"
//
// 사용자 요청 — "노래 1개 더 만들어줘", "노래는 엄청 고퀄하게". 앞의 세 곡처럼 외부 음원 없이 Web Audio로
// 직접 작곡·합성하고, menuSound.js가 OfflineAudioContext로 한 번 구워 반복 재생한다. 믹스 도구(잔향 응답 ·
// 포화 곡선 · 보내기 · 마디마다 만들기 · 사이드체인)는 3번 곡(musicAfterglow.js)의 것을 그대로 가져다 쓴다.
//
// ── 장르를 앞의 세 곡과 겹치지 않게 ─────────────────────────────────────────
//              1번 DOOM          2번 LAST ONE STANDING   3번 AFTERGLOW            4번 HORIZON
//   장르        신스웨이브         시네마틱 하프타임          리퀴드 드럼앤베이스        퓨처 베이스
//   템포        132 BPM           96 BPM                 174 BPM                 150 BPM 하프타임(체감 75)
//   조성        E단조 3화음        A단조 + 조성 밖 음        F단조 재즈 화성            D장조 "왕도 진행" + 7·9·sus
//   리듬        매 박 킥           1·3박 타이코             투스텝 브레이크비트          1박 킥 · 3박 클랩 · 트랩 하이햇 롤
//   음색        톱니 리드          합창·금관·플럭           FM 피아노·목소리 리드        슈퍼소 화음 스탭 · 보컬 찹 · 펠트 피아노
//
// ── 퓨처 베이스의 "그 소리"가 실제로 어디서 나오나 ─────────────────────────────
//   - 슈퍼소 화음: 한 음에 톱니파 일곱 겹(±24센트까지)을 좌·중·우로 벌려 쌓는다. 드롭에서는 3-3-2-2-4
//     당김음 리듬으로 끊어 치고, 킥마다 깊게 눌렸다 풀리는(사이드체인) 펌핑이 화음 전체를 숨 쉬게 한다.
//     드롭 첫 화음은 음높이가 아래에서 미끄러져 올라오며(스쿱) 터진다.
//   - 보컬 찹: 톱니파(성대)를 모음 공명대(포먼트) 세 개에 통과시켜 "아·오·이"를 만들고, 16분음표로 잘게
//     끊어 음 머리마다 살짝 밀어 올린다 — 사람 목소리를 잘라 붙인 듯한 퓨처 베이스의 훅이다.
//   - 리드: 톱니 둘 + 사각 하나에 포르타멘토(음 사이 미끄러짐)와 늦게 드는 비브라토. 드롭 B에서는 한
//     옥타브 위를 겹친다.
//   - 북: 150 BPM 하프타임 — 킥은 1박(과 3박 뒤), 클랩은 3박. 하이햇은 8분음표를 깔다가 마디 끝마다
//     16분 · 32분 · 셋잇단으로 몰아치는(트랩 롤) 결이 이 장르의 리듬이다.
//   - 빌드: 스네어가 4분 → 8분 → 16분 → 32분으로 빨라지며 잡음 라이저가 올라가고, 드롭 직전 반 박을
//     완전히 비운다(드롭 갭) — 그 침묵이 드롭을 크게 만든다.
//
// ── 화성: D장조 "왕도 진행"(IV → V → iii → vi) ───────────────────────────────
//   1 Gmaj9   2 A7sus4 → A9   3 F#m7   4 Bm9   5 G6/9   6 A(add9)/C#   7 Bm9   8 Em9 → A7sus4
// 버금딸림(IV)에서 시작해 딸림(V)을 거쳐 3도(iii) · 6도(vi)로 내려앉는 진행이라 밝은데 아련하다 — 애니메이션·
// 게임 음악에서 가장 사랑받는 진행이다. 8마디 끝의 A7sus4는 으뜸(D)으로 가지 않고 다시 IV(Gmaj9)로 돌아간다
// — 마침을 미루는 그 비켜 감이 반복을 끝없이 이어 준다(곡 이름 "지평선"). 피아노·화음은 네 목소리가 거의
// 반음·온음씩만 움직이게 짰다(보이스 리딩).
//
// ── 곡 구성(72마디, 약 115초) ──────────────────────────────────────────────
//   인트로 8 │ 빌드 A 8 │ 드롭 A 16 │ 브레이크다운 16 │ 빌드 B 8 │ 드롭 B 12 │ 아웃트로 4
//   피아노·패드 │ 스네어 롤 │ 슈퍼소 스탭  │ 피아노 독주 →     │ 더 짧고   │ + 반짝이 아르  │ 북이 닫히며
//   → 필터가   │ + 라이저  │ + 리드 훅    │ 보컬 찹이 훅을     │ 더 세게   │ + 리드 옥타브  │ 인트로로
//   열린다     │ → 드롭 갭 │ + 보컬 찹    │ 부른다            │          │ 겹침          │ 이어진다
//
// 잡음은 시드 고정 난수다 — 몇 번 구워도 샘플 하나까지 같아 menuSound.js가 앞부분과 전체를 이음매 없이 잇는다.

import {
  hz, seededRandom, makeReverbImpulse, saturationCurve, route, sharedPanner, later, createScheduler,
  makeNoise, noiseHit, applyDucking,
} from "./musicAfterglow.js";

const BPM = 150;
const BARS = 72;
const TAIL_SECONDS = 3.5;

// ── 화성 ───────────────────────────────────────────────────────────────────
// [박 수, 베이스, 화음(루트리스 보이싱 네 음)]. 한 마디에 화음이 둘이면 박으로 나눈다.
const PROG = [
  [[4, "G1", ["B3", "D4", "F#4", "A4"]]],                                      // 1 Gmaj9
  [[2, "A1", ["B3", "D4", "E4", "G4"]], [2, "A1", ["B3", "C#4", "E4", "G4"]]],   // 2 A7sus4 → A9
  [[4, "F#1", ["A3", "C#4", "E4", "F#4"]]],                                    // 3 F#m7
  [[4, "B1", ["A3", "C#4", "D4", "F#4"]]],                                     // 4 Bm9
  [[4, "G1", ["B3", "D4", "E4", "A4"]]],                                       // 5 G6/9
  [[4, "C#2", ["B3", "C#4", "E4", "A4"]]],                                     // 6 A(add9)/C#
  [[4, "B1", ["A3", "C#4", "D4", "F#4"]]],                                     // 7 Bm9
  [[2, "E1", ["G3", "B3", "D4", "F#4"]], [2, "A1", ["G3", "B3", "D4", "E4"]]],   // 8 Em9 → A7sus4
].map((bar) => bar.map(([beats, bass, voicing]) => ({ beats, bass: hz(bass), voicing: voicing.map(hz) })));

// ── 멜로디(훅) ─────────────────────────────────────────────────────────────
// [마디, 16분음표 자리, 길이(16분음표), 음]. 첫 두 마디가 같은 리듬으로 묻고 답하고(F#-A-B / E-F#-E),
// 5~7마디에서 D6 · C#6까지 치솟은 뒤 8마디가 E5로 내려와 다음 바퀴 첫 음 F#5로 온음 올라가며 이어진다.
// 음은 전부 그 마디 화음의 구성음(7·9·13음 포함) 위주이고, 사이사이 지나가는 음만 화음 밖이다.
const HOOK_A = [
  [0, 0, 2, "F#5"], [0, 2, 2, "A5"], [0, 4, 3, "B5"], [0, 7, 1, "A5"], [0, 8, 2, "F#5"], [0, 10, 2, "E5"], [0, 12, 4, "D5"],
  [1, 0, 2, "E5"], [1, 2, 2, "F#5"], [1, 4, 4, "E5"], [1, 8, 4, "C#5"], [1, 12, 2, "E5"], [1, 14, 2, "A5"],
  [2, 0, 3, "A5"], [2, 3, 1, "F#5"], [2, 4, 2, "E5"], [2, 6, 2, "C#5"], [2, 8, 6, "E5"], [2, 14, 2, "F#5"],
  [3, 0, 4, "D5"], [3, 4, 2, "C#5"], [3, 6, 2, "B4"], [3, 8, 8, "D5"],
  [4, 0, 2, "F#5"], [4, 2, 2, "A5"], [4, 4, 3, "B5"], [4, 7, 1, "D6"], [4, 8, 2, "B5"], [4, 10, 2, "A5"], [4, 12, 4, "F#5"],
  [5, 0, 2, "E5"], [5, 2, 2, "F#5"], [5, 4, 4, "A5"], [5, 8, 2, "B5"], [5, 10, 6, "C#6"],
  [6, 0, 6, "D6"], [6, 6, 2, "C#6"], [6, 8, 4, "B5"], [6, 12, 4, "A5"],
  [7, 0, 4, "G5"], [7, 4, 2, "F#5"], [7, 6, 2, "E5"], [7, 8, 4, "A5"], [7, 12, 4, "E5"],
];
// 두 번째 구절 — 앞 4마디는 같고, 뒤 4마디가 더 높이 붙잡는다(7마디 D6을 길게 · 8마디 F#6까지).
const HOOK_B = [
  ...HOOK_A.filter(([bar]) => bar < 4),
  [4, 0, 2, "A5"], [4, 2, 2, "B5"], [4, 4, 3, "D6"], [4, 7, 1, "E6"], [4, 8, 2, "D6"], [4, 10, 2, "B5"], [4, 12, 4, "A5"],
  [5, 0, 2, "A5"], [5, 2, 2, "B5"], [5, 4, 4, "C#6"], [5, 8, 2, "E6"], [5, 10, 6, "C#6"],
  [6, 0, 10, "D6"], [6, 10, 2, "C#6"], [6, 12, 4, "B5"],
  [7, 0, 4, "B5"], [7, 4, 2, "A5"], [7, 6, 2, "G5"], [7, 8, 8, "F#5"],
];

// 보컬 찹 — 한 마디 16칸 리듬([자리, 길이, 화음의 몇 번째 음, 옥타브, 모음]). 드롭에서 리드와 엇갈리게
// 짧게 끊어 "야-오-이" 한다. 두 마디짜리 모양을 번갈아 쓴다.
const CHOP_A = [[0, 1, 3, 2, "a"], [3, 1, 2, 2, "o"], [6, 2, 3, 2, "a"], [10, 1, 1, 2, "i"], [12, 2, 2, 2, "a"], [15, 1, 3, 2, "o"]];
const CHOP_B = [[0, 2, 2, 2, "a"], [3, 1, 3, 2, "i"], [5, 1, 2, 2, "o"], [8, 1, 1, 2, "a"], [11, 1, 3, 2, "a"], [14, 2, 3, 3, "o"]];

// 드롭 화음 스탭 — 3-3-2-2-4의 당김음([자리, 길이]). 마지막 4칸을 길게 끌어 다음 마디로 넘긴다.
const STABS = [[0, 3], [3, 3], [6, 2], [8, 2], [10, 2], [12, 4]];

// 모음 공명대 [F1, F2, F3] Hz — "아"·"오"·"이".
const VOWELS = { a: [760, 1220, 2600], o: [480, 860, 2450], i: [320, 2250, 2950] };

// ── 믹스 버스 ───────────────────────────────────────────────────────────────
// 3번 곡과 같은 구조에 퓨처 베이스용 버스를 더했다 — 슈퍼소 화음(chords)은 가장 깊게 눌리는 자기 버스를
// 지나고, 보컬 찹(chops)은 핑퐁 딜레이를 많이 먹는다.
// 전체 음량 — 3번 곡과 같은 크기로 들리게 맞췄다. 두 곡을 끝까지 구워 **150Hz 위 RMS**를 쟀다(3번 -21.5dB ·
// 이 곡 -21.5dB, 0.5일 때 -20.6dB라 0.9dB 낮췄다). 전체 RMS로 맞추면 서브 베이스가 음량계를 가져가 귀에
// 들리는 중·고역이 어긋난다(musicAfterglow.js의 MASTER_GAIN 주석과 같은 이유).
const MASTER_GAIN = 0.45;

function createMix(ctx, g, random) {
  const master = ctx.createGain();
  const glue = ctx.createDynamicsCompressor();
  glue.threshold.value = -15;
  glue.knee.value = 8;
  glue.ratio.value = 2.4;
  glue.attack.value = 0.012;
  glue.release.value = 0.22;
  const warmth = ctx.createWaveShaper();
  warmth.curve = saturationCurve(1.15);
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -2;
  limiter.knee.value = 0;
  limiter.ratio.value = 20;
  limiter.attack.value = 0.002;
  limiter.release.value = 0.08;
  const out = ctx.createGain();
  out.gain.value = MASTER_GAIN;
  master.connect(glue).connect(warmth).connect(limiter).connect(out).connect(ctx.destination);

  const drums = ctx.createGain();
  const drumFilter = ctx.createBiquadFilter();
  drumFilter.type = "lowpass";
  drumFilter.Q.value = 0.7;
  drumFilter.frequency.setValueAtTime(20000, 0);
  drums.connect(drumFilter).connect(master);

  // 슈퍼소 화음 — 킥마다 가장 깊게 눌린다(퓨처 베이스의 펌핑). 필터는 빌드에서 열린다.
  const chords = ctx.createGain();
  const chordFilter = ctx.createBiquadFilter();
  chordFilter.type = "lowpass";
  chordFilter.Q.value = 0.5;
  chordFilter.frequency.setValueAtTime(20000, 0);
  const duckChords = ctx.createGain();
  chords.connect(chordFilter).connect(duckChords).connect(master);

  // 피아노 · 패드 · 아르페지오 — 덜 눌린다.
  const music = ctx.createGain();
  const duckMusic = ctx.createGain();
  music.connect(duckMusic).connect(master);

  const bass = ctx.createGain();
  const duckBass = ctx.createGain();
  bass.connect(duckBass).connect(master);

  const lead = ctx.createGain();
  lead.connect(master);
  const chops = ctx.createGain();
  const chopFilter = ctx.createBiquadFilter(); // 인트로·빌드에서 멀리서 부르다가 열린다
  chopFilter.type = "lowpass";
  chopFilter.Q.value = 0.6;
  chopFilter.frequency.setValueAtTime(20000, 0);
  chops.connect(chopFilter).connect(master);

  // 잔향 — 3.2초, 250Hz 아래는 보내지 않는다.
  const rev = ctx.createGain();
  const revHighpass = ctx.createBiquadFilter();
  revHighpass.type = "highpass";
  revHighpass.frequency.value = 250;
  const preDelay = ctx.createDelay(0.1);
  preDelay.delayTime.value = 0.028;
  const convolver = ctx.createConvolver();
  convolver.buffer = makeReverbImpulse(ctx, 3.2, random);
  const revReturn = ctx.createGain();
  revReturn.gain.value = 0.7;
  rev.connect(revHighpass).connect(preDelay).connect(convolver).connect(revReturn).connect(master);

  // 핑퐁 딜레이 — 점8분음표, 왼 → 오 → 왼. 되돌아올수록 어두워진다.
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
  feedback.gain.value = 0.42;
  const stereo = ctx.createChannelMerger(2);
  const delReturn = ctx.createGain();
  delReturn.gain.value = 0.3;
  del.connect(delHighpass).connect(delTone).connect(left);
  left.connect(stereo, 0, 0);
  left.connect(right);
  right.connect(stereo, 0, 1);
  right.connect(feedback).connect(left);
  stereo.connect(delReturn).connect(master);

  return { drums, drumFilter, chords, chordFilter, duckChords, music, duckMusic, bass, duckBass, lead, chops, chopFilter, rev, del };
}

// ── 악기 ───────────────────────────────────────────────────────────────────

// 슈퍼소 화음 — 음마다 톱니 일곱 겹. 패너를 겹마다 두면 노드가 수천 개가 되므로, 일곱 겹을 왼·가운데·
// 오른쪽 세 무리로 나눠 무리마다 필터·음량 하나만 두고 공유 패너로 보낸다(같은 넓이, 노드는 1/5).
// scoop(반음 수)이 있으면 음 머리에서 그만큼 아래에서 미끄러져 올라온다(드롭 첫 화음의 "부웅").
const SAW_LAYERS = [[-24, 0], [-15, 1], [-7, 1], [0, 1], [7, 1], [15, 1], [24, 2]]; // [센트, 무리(0 왼 · 1 가운데 · 2 오른)]
const SAW_GROUP_PAN = [-0.85, 0, 0.85];

function supersawChord(ctx, mix, when, dur, voicing, level, { cutoff = 4200, attack = 0.008, release = 0.12, scoop = 0, octave = 2, bus = null } = {}) {
  later(ctx, when, () => {
    const groups = SAW_GROUP_PAN.map((pan, gi) => {
      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.Q.value = 0.8;
      filter.frequency.setValueAtTime(cutoff * 0.55, when);
      filter.frequency.exponentialRampToValueAtTime(cutoff, when + Math.min(0.09, dur * 0.4));
      filter.frequency.exponentialRampToValueAtTime(cutoff * 0.62, when + dur);
      const env = ctx.createGain();
      const peak = level * (gi === 1 ? 0.8 : 1); // 가장자리를 살짝 세게 — 넓게 들린다
      env.gain.setValueAtTime(0, when);
      env.gain.linearRampToValueAtTime(peak, when + attack);
      env.gain.setValueAtTime(peak, when + Math.max(attack, dur - release * 0.4));
      env.gain.linearRampToValueAtTime(0, when + dur + release);
      filter.connect(env);
      route(env, sharedPanner(bus ?? mix.chords, pan), [[mix.rev, 0.22]]);
      return filter;
    });
    const end = when + dur + release + 0.02;
    for (const freq of voicing) {
      const f = freq * octave;
      for (const [cents, group] of SAW_LAYERS) {
        const osc = ctx.createOscillator();
        osc.type = "sawtooth";
        osc.detune.value = cents;
        if (scoop) {
          osc.frequency.setValueAtTime(f * Math.pow(2, -scoop / 12), when);
          osc.frequency.exponentialRampToValueAtTime(f, when + 0.22);
        } else {
          osc.frequency.value = f;
        }
        osc.connect(groups[group]);
        osc.start(when);
        osc.stop(end);
      }
    }
  });
}

// 서브 베이스 — 곡 전체에 사인 하나, 음높이·음량만 그린다(3번 곡과 같은 방식). 포화로 배음을 얻는다.
function createSub(ctx, mix, total) {
  const osc = ctx.createOscillator();
  const env = ctx.createGain();
  env.gain.setValueAtTime(0, 0);
  const drive = ctx.createWaveShaper();
  drive.curve = saturationCurve(2.0);
  const trim = ctx.createGain();
  trim.gain.value = 0.6;
  osc.connect(env).connect(drive).connect(trim).connect(mix.bass);
  osc.start(0);
  osc.stop(total);
  let last = null;
  return function subNote(when, dur, freq, level) {
    if (last === null) osc.frequency.setValueAtTime(freq, when);
    else {
      osc.frequency.setValueAtTime(last, when);
      osc.frequency.exponentialRampToValueAtTime(freq, when + 0.03);
    }
    last = freq;
    env.gain.setTargetAtTime(level, when, 0.008);
    env.gain.setTargetAtTime(0, when + dur - 0.03, 0.02);
  };
}

// 드롭 베이스 위층 — 서브 한 옥타브 위 톱니 둘이 스탭과 같은 리듬으로 "웁" 하고 필터가 열렸다 닫힌다.
function growl(ctx, mix, when, dur, freq, level) {
  later(ctx, when, () => {
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.Q.value = 5;
    filter.frequency.setValueAtTime(180, when);
    filter.frequency.exponentialRampToValueAtTime(1400, when + Math.min(0.07, dur * 0.4));
    filter.frequency.exponentialRampToValueAtTime(260, when + dur);
    const env = ctx.createGain();
    env.gain.setValueAtTime(0, when);
    env.gain.linearRampToValueAtTime(level, when + 0.01);
    env.gain.setValueAtTime(level, when + dur - 0.03);
    env.gain.linearRampToValueAtTime(0, when + dur);
    filter.connect(env).connect(mix.bass);
    for (const cents of [-12, 12]) {
      const osc = ctx.createOscillator();
      osc.type = "sawtooth";
      osc.frequency.value = freq * 2;
      osc.detune.value = cents;
      osc.connect(filter);
      osc.start(when);
      osc.stop(when + dur + 0.02);
    }
  });
}

// 리드 — 톱니 둘(±7센트) + 사각 하나(한 옥타브 아래 반만). 앞 음에서 이어지면 70ms 미끄러지고(포르타멘토),
// 늦은 비브라토가 긴 음에만 깊게 걸린다. 음 머리에 필터가 확 열렸다 반쯤 닫혀 "왕" 하고 말한다.
function leadNote(ctx, mix, when, dur, freq, prevFreq, vel, octave = 1) {
  later(ctx, when, () => {
    const f = freq * octave;
    const oscs = [];
    const voice = ctx.createGain();
    for (const [type, cents, mult, amount] of [["sawtooth", -7, 1, 0.55], ["sawtooth", 7, 1, 0.55], ["square", 0, 0.5, 0.28]]) {
      const osc = ctx.createOscillator();
      osc.type = type;
      osc.detune.value = cents;
      if (prevFreq) {
        osc.frequency.setValueAtTime(prevFreq * octave * mult, when);
        osc.frequency.exponentialRampToValueAtTime(f * mult, when + 0.07);
      } else {
        osc.frequency.setValueAtTime(f * mult, when);
      }
      const gn = ctx.createGain();
      gn.gain.value = amount;
      osc.connect(gn).connect(voice);
      oscs.push(osc);
    }
    const vibrato = ctx.createOscillator();
    vibrato.frequency.value = 5.6;
    const vibDepth = ctx.createGain();
    vibDepth.gain.setValueAtTime(0, when);
    vibDepth.gain.setValueAtTime(0, when + 0.2);
    vibDepth.gain.linearRampToValueAtTime(f * 0.008, when + 0.55);
    vibrato.connect(vibDepth);
    for (const osc of oscs) vibDepth.connect(osc.frequency);
    oscs.push(vibrato);
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.Q.value = 1.4;
    filter.frequency.setValueAtTime(1800, when);
    filter.frequency.exponentialRampToValueAtTime(6200, when + 0.03);
    filter.frequency.exponentialRampToValueAtTime(3600, when + 0.25);
    const env = ctx.createGain();
    env.gain.setValueAtTime(0, when);
    env.gain.linearRampToValueAtTime(vel, when + 0.012);
    env.gain.setValueAtTime(vel, when + dur);
    env.gain.linearRampToValueAtTime(0, when + dur + 0.1);
    voice.connect(filter).connect(env);
    route(env, mix.lead, [[mix.rev, 0.32], [mix.del, 0.24]]);
    const end = when + dur + 0.15;
    for (const osc of oscs) {
      osc.start(when);
      osc.stop(end);
    }
  });
}

// 보컬 찹 — 톱니(성대)를 모음 공명대 셋에 통과시키고, 음 머리에서 반음 아래에서 밀어 올린다. 짧게 끊어
// 잘라 붙인 목소리처럼 들리게 한다. 핑퐁 딜레이를 많이 먹어 좌우로 메아리친다.
function vocalChop(ctx, mix, when, dur, freq, vowel, vel, pan = 0) {
  later(ctx, when, () => {
    const [f1, f2, f3] = VOWELS[vowel] ?? VOWELS.a;
    const voice = ctx.createGain();
    const oscs = [];
    for (const [type, cents, amount] of [["sawtooth", -4, 0.7], ["sawtooth", 4, 0.7], ["triangle", 0, 0.4]]) {
      const osc = ctx.createOscillator();
      osc.type = type;
      osc.detune.value = cents;
      osc.frequency.setValueAtTime(freq * Math.pow(2, -1 / 12), when);
      osc.frequency.exponentialRampToValueAtTime(freq, when + 0.035);
      const gn = ctx.createGain();
      gn.gain.value = amount;
      osc.connect(gn).connect(voice);
      oscs.push(osc);
    }
    const env = ctx.createGain();
    env.gain.setValueAtTime(0, when);
    env.gain.linearRampToValueAtTime(vel, when + 0.006);
    env.gain.setValueAtTime(vel * 0.85, when + Math.max(0.01, dur - 0.025));
    env.gain.linearRampToValueAtTime(0, when + dur);
    for (const [ff, q, amount] of [[f1, 7, 1], [f2, 9, 0.7], [f3, 11, 0.32]]) {
      const band = ctx.createBiquadFilter();
      band.type = "bandpass";
      band.Q.value = q;
      // 음이 높으면 공명대도 조금 따라 올라간다 — 높은 목소리가 덜 먹먹하게.
      band.frequency.value = ff * (1 + Math.max(0, (freq - 600) / 4000));
      const gn = ctx.createGain();
      gn.gain.value = amount * 2.6;
      voice.connect(band).connect(gn).connect(env);
    }
    const air = ctx.createBiquadFilter();
    air.type = "highshelf";
    air.frequency.value = 4500;
    air.gain.value = 4; // 숨소리 같은 윗공기
    env.connect(air);
    route(air, pan ? sharedPanner(mix.chops, pan) : mix.chops, [[mix.del, 0.36], [mix.rev, 0.3]]);
    const end = when + dur + 0.02;
    for (const osc of oscs) {
      osc.start(when);
      osc.stop(end);
    }
  });
}

const PIANO_PARTIALS = [[1, 1, 1.6], [2, 0.42, 0.9], [3.01, 0.16, 0.5], [4.18, 0.07, 0.3]]; // [배수, 세기, 감쇠]

// 펠트 피아노 — 사인 배음 넷(1 · 2 · 3.01 · 4.18배, 위로 갈수록 빨리 사그라진다)에 아주 짧은 해머 잡음.
// 펠트를 댄 업라이트처럼 부드럽고 따뜻하다. 화음은 아래에서 위로 살짝 흩어 친다.
function pianoNote(ctx, mix, kit, when, freq, dur, vel, pan = 0) {
  later(ctx, when, () => {
    const amp = ctx.createGain();
    amp.gain.value = 1;
    route(amp, pan ? sharedPanner(mix.music, pan) : mix.music, [[mix.rev, 0.38]]);
    const end = when + Math.min(dur + 1.2, 4);
    // 짧게 찍는 음(빌드의 8분음표 화음)은 윗배음 둘을 뺀다 — 금방 떼서 들리지 않는데, 굽는 비용은 음 수만큼 든다.
    const partials = dur < 0.3 ? PIANO_PARTIALS.slice(0, 2) : PIANO_PARTIALS;
    for (const [ratio, level, decay] of partials) {
      const osc = ctx.createOscillator();
      osc.frequency.value = freq * ratio;
      osc.detune.value = ratio === 1 ? 0 : 1.5;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, when);
      g.gain.linearRampToValueAtTime(0.11 * vel * level, when + 0.006);
      g.gain.setTargetAtTime(0, when + 0.006, decay);
      g.gain.setTargetAtTime(0, when + dur, 0.12); // 건반을 뗀다
      osc.connect(g).connect(amp);
      osc.start(when);
      osc.stop(end);
    }
  });
  noiseHit(ctx, kit, when, 0.02, [["bandpass", 2400, 1.4]], 0.035 * vel, 0.006, mix.music, pan);
}

function pianoChord(ctx, mix, kit, when, voicing, dur, vel, spread = 0.018) {
  voicing.forEach((freq, i) => pianoNote(ctx, mix, kit, when + i * spread, freq, dur - i * spread, vel * (0.9 + i * 0.05), (i - 1.5) * 0.18));
}

// 플럭 — 톱니를 필터가 순식간에 닫는 "톡". 16분음표 아르페지오로 화음을 오르내린다.
function pluck(ctx, mix, when, freq, vel, pan) {
  later(ctx, when, () => {
    const osc = ctx.createOscillator();
    osc.type = "sawtooth";
    osc.frequency.value = freq;
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.Q.value = 3;
    filter.frequency.setValueAtTime(5200, when);
    filter.frequency.exponentialRampToValueAtTime(380, when + 0.16);
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(0, when);
    amp.gain.linearRampToValueAtTime(vel, when + 0.003);
    amp.gain.setTargetAtTime(0, when + 0.003, 0.09);
    osc.connect(filter).connect(amp);
    route(amp, sharedPanner(mix.music, pan), [[mix.del, 0.32], [mix.rev, 0.2]]);
    osc.start(when);
    osc.stop(when + 0.6);
  });
}

// 반짝이 — 아주 높은 사인 블립. 드롭 B에서 화음 위를 흩뿌린다.
function sparkle(ctx, mix, when, freq, vel, pan) {
  later(ctx, when, () => {
    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.value = freq;
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(0, when);
    amp.gain.linearRampToValueAtTime(vel, when + 0.002);
    amp.gain.setTargetAtTime(0, when + 0.002, 0.05);
    osc.connect(amp);
    route(amp, sharedPanner(mix.music, pan), [[mix.del, 0.5], [mix.rev, 0.3]]);
    osc.start(when);
    osc.stop(when + 0.4);
  });
}

// ── 북 ─────────────────────────────────────────────────────────────────────
function kick(ctx, kit, when, vel) {
  later(ctx, when, () => {
    const osc = ctx.createOscillator();
    osc.frequency.setValueAtTime(190, when);
    osc.frequency.exponentialRampToValueAtTime(56, when + 0.06);
    osc.frequency.exponentialRampToValueAtTime(40, when + 0.35);
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(1.0 * vel, when);
    amp.gain.setTargetAtTime(0, when + 0.07, 0.11);
    osc.connect(amp).connect(kit.mix.drums);
    osc.start(when);
    osc.stop(when + 0.6);
  });
  noiseHit(ctx, kit, when, 0.012, [["highpass", 2800]], 0.3 * vel, 0.004, kit.mix.drums);
  kit.kicks.push(when);
}

// 클랩 — 잡음 세 번을 10ms씩 어긋나게 친 뒤 꼬리를 남긴다(손바닥 여러 개가 거의 동시에 맞는 소리).
// 스네어 몸통(삼각파)을 아래에 깔아 두께를 준다.
function clap(ctx, kit, when, vel) {
  for (const [dt, amount] of [[0, 0.55], [0.011, 0.5], [0.022, 0.62]]) {
    noiseHit(ctx, kit, when + dt, 0.03, [["bandpass", 1500, 1.1], ["highpass", 700]], amount * vel, 0.008, kit.mix.drums);
  }
  noiseHit(ctx, kit, when + 0.03, 0.4, [["bandpass", 1700, 0.8]], 0.42 * vel, 0.085, kit.mix.drums, 0, [[kit.mix.rev, 0.32 * vel]]);
  later(ctx, when, () => {
    const body = ctx.createOscillator();
    body.type = "triangle";
    body.frequency.setValueAtTime(220, when);
    body.frequency.exponentialRampToValueAtTime(180, when + 0.05);
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(0.34 * vel, when);
    amp.gain.setTargetAtTime(0, when + 0.004, 0.04);
    body.connect(amp).connect(kit.mix.drums);
    body.start(when);
    body.stop(when + 0.25);
  });
}

function snareRoll(ctx, kit, when, vel) {
  noiseHit(ctx, kit, when, 0.12, [["bandpass", 2000, 0.8], ["highpass", 600]], 0.5 * vel, 0.035, kit.mix.drums, 0, [[kit.mix.rev, 0.2]]);
}

function hat(ctx, kit, when, vel, open = false) {
  const pan = (kit.random() - 0.5) * 0.4;
  noiseHit(ctx, kit, when, open ? 0.5 : 0.05, [["highpass", 8000], ["bandpass", 11000, 0.7]],
    (open ? 0.2 : 0.16) * vel * (0.88 + kit.random() * 0.24), open ? 0.12 : 0.011, kit.mix.drums, pan, [[kit.mix.rev, open ? 0.12 : 0.03]]);
}

function rim(ctx, kit, when, vel) {
  noiseHit(ctx, kit, when, 0.03, [["bandpass", 3800, 4]], 0.22 * vel, 0.01, kit.mix.drums, 0.3, [[kit.mix.del, 0.25]]);
}

function crash(ctx, kit, when, level) {
  noiseHit(ctx, kit, when, 2.8, [["highpass", 3400], ["peaking", 8200, 0.8]], level, 0.8, kit.mix.drums, 0, [[kit.mix.rev, 0.32]]);
}

// 드롭 첫 박 — 서브가 길게 떨어지며 울고, 심벌이 함께 터진다.
function impact(ctx, kit, when) {
  later(ctx, when, () => {
    const osc = ctx.createOscillator();
    osc.frequency.setValueAtTime(82, when);
    osc.frequency.exponentialRampToValueAtTime(30, when + 1.4);
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(0.5, when);
    amp.gain.setTargetAtTime(0, when + 0.05, 0.42);
    osc.connect(amp).connect(kit.mix.drums);
    osc.start(when);
    osc.stop(when + 2.2);
  });
  crash(ctx, kit, when, 0.17);
}

// 라이저 — 잡음 띠가 올라가며 커지고, 톱니 한 줄이 두 옥타브 반을 올라간다. 드롭 갭 직전에 끊는다.
function riser(ctx, kit, from, to, level) {
  later(ctx, from, () => {
    const src = ctx.createBufferSource();
    src.buffer = kit.noise;
    src.loop = true;
    const band = ctx.createBiquadFilter();
    band.type = "bandpass";
    band.Q.value = 1.5;
    band.frequency.setValueAtTime(300, from);
    band.frequency.exponentialRampToValueAtTime(10000, to);
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(0.0001, from);
    amp.gain.exponentialRampToValueAtTime(level, to - 0.02);
    amp.gain.linearRampToValueAtTime(0, to);
    src.connect(band).connect(amp);
    route(amp, kit.mix.music, [[kit.mix.rev, 0.5]]);
    src.start(from);
    src.stop(to);
    const saw = ctx.createOscillator();
    saw.type = "sawtooth";
    saw.frequency.setValueAtTime(hz("D3"), from);
    saw.frequency.exponentialRampToValueAtTime(hz("A5"), to);
    const tone = ctx.createBiquadFilter();
    tone.type = "lowpass";
    tone.frequency.value = 2800;
    const sawAmp = ctx.createGain();
    sawAmp.gain.setValueAtTime(0.0001, from);
    sawAmp.gain.exponentialRampToValueAtTime(level * 0.16, to - 0.02);
    sawAmp.gain.linearRampToValueAtTime(0, to);
    saw.connect(tone).connect(sawAmp);
    route(sawAmp, kit.mix.music, [[kit.mix.rev, 0.4]]);
    saw.start(from);
    saw.stop(to);
  });
}

// 거꾸로 심벌 — 잡음이 점점 커지다가 드롭 첫 박에서 뚝. 드롭 갭을 빨아들이는 소리다.
function reverseCymbal(ctx, kit, to, length, level) {
  const from = to - length;
  later(ctx, from, () => {
    const src = ctx.createBufferSource();
    src.buffer = kit.noise;
    src.loop = true;
    const hp = ctx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.setValueAtTime(2500, from);
    hp.frequency.exponentialRampToValueAtTime(6000, to);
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
    band.frequency.setValueAtTime(9000, when);
    band.frequency.exponentialRampToValueAtTime(260, when + length);
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(level, when);
    amp.gain.exponentialRampToValueAtTime(0.0001, when + length);
    src.connect(band).connect(amp);
    route(amp, kit.mix.music, [[kit.mix.rev, 0.5]]);
    src.start(when);
    src.stop(when + length);
  });
}

// 드롭 한 마디의 북 — 하프타임: 킥 1박(+ 3박 뒤 16분 하나), 클랩 3박. 하이햇은 8분음표를 깔고, 마디
// 번호에 따라 끝을 16분 · 32분 · 셋잇단으로 몰아친다(트랩 롤). 4마디째 끝은 클랩 두 번으로 넘긴다.
function dropDrums(ctx, kit, barStart, barInPhrase, g, { light = false } = {}) {
  const s16 = g.sixteenth;
  kick(ctx, kit, barStart, 1);
  if (!light) kick(ctx, kit, barStart + 10 * s16, 0.8);
  if (barInPhrase % 2 === 1 && !light) kick(ctx, kit, barStart + 7 * s16, 0.6);
  clap(ctx, kit, barStart + 8 * s16, light ? 0.75 : 1);
  if (barInPhrase % 4 === 3 && !light) {
    clap(ctx, kit, barStart + 14 * s16, 0.55);
    clap(ctx, kit, barStart + 15 * s16, 0.7);
  }
  rim(ctx, kit, barStart + 6 * s16, 0.6);
  if (!light) rim(ctx, kit, barStart + 15 * s16, 0.45);
  // 하이햇
  const roll = barInPhrase % 4; // 0: 8분만, 1: 끝 16분, 2: 끝 32분, 3: 끝 셋잇단 몰아치기
  for (let step = 0; step < 16; step += 2) {
    if (step >= 12 && roll >= 1) break;
    hat(ctx, kit, barStart + step * s16, step % 4 === 2 ? 1 : 0.62);
  }
  if (roll === 0) {
    hat(ctx, kit, barStart + 12 * s16, 0.7);
    hat(ctx, kit, barStart + 14 * s16, 0.9, !light);
  } else if (roll === 1) {
    for (let step = 12; step < 16; step++) hat(ctx, kit, barStart + step * s16, step % 2 === 0 ? 0.8 : 0.55);
  } else if (roll === 2) {
    for (let i = 0; i < 8; i++) hat(ctx, kit, barStart + 12 * s16 + i * (s16 / 2), 0.45 + i * 0.06);
  } else {
    const trip = g.beat / 6; // 16분 셋잇단
    for (let i = 0; i < 6; i++) hat(ctx, kit, barStart + 12 * s16 + i * trip, 0.5 + i * 0.07);
    for (let i = 0; i < 4; i++) hat(ctx, kit, barStart + 14 * s16 + i * (s16 / 2), 0.7);
  }
}

// ── 곡 짜기 ─────────────────────────────────────────────────────────────────

// 진행 8마디를 stretch배로 늘린 코드 자리 — { t, dur, bass, voicing, bar(0~7), seg }.
function chordsOf(startBar, stretch, g) {
  const out = [];
  let t = startBar * g.bar;
  PROG.forEach((bar, barIndex) => {
    bar.forEach((seg, segIndex) => {
      const dur = seg.beats * g.beat * stretch;
      out.push({ t, dur, bass: seg.bass, voicing: seg.voicing, bar: barIndex, seg: segIndex });
      t += dur;
    });
  });
  return out;
}

// 그 마디(진행 안 0~7)의 박 위치에서 울리고 있는 코드.
function chordAt(bar, beat) {
  const segs = PROG[bar];
  let acc = 0;
  for (const seg of segs) {
    acc += seg.beats;
    if (beat < acc) return seg;
  }
  return segs[segs.length - 1];
}

const inProgSeg = (barInProg) => (step) => chordAt(barInProg, step / 4);
// 진행을 stretch(2)배로 늘린 구간의 b번째 마디 — 화음이 둘인 마디는 앞 화음이 한 마디, 뒤 화음이 다음 마디다.
const stretchedSeg = (barFromStart) => () => {
  const segs = PROG[Math.floor(barFromStart / 2) % 8];
  return segs.length > 1 ? segs[barFromStart % 2] : segs[0];
};

function singPhrase(ctx, mix, startBar, hook, g, vel, octave = 1) {
  let prevEnd = -1;
  let prevFreq = null;
  for (const [bar, step, len, note] of hook) {
    const when = (startBar + bar) * g.bar + step * g.sixteenth;
    const freq = hz(note);
    const legato = prevFreq && when - prevEnd < g.sixteenth * 1.01;
    leadNote(ctx, mix, when, len * g.sixteenth * 0.92, freq, legato ? prevFreq : null, vel, octave);
    prevEnd = when + len * g.sixteenth;
    prevFreq = freq;
  }
}

// 보컬 찹으로 훅을 부른다(브레이크다운·빌드) — 긴 음은 16분음표 둘씩 끊어 잘라 붙인 느낌을 낸다.
function chopPhrase(ctx, mix, startBar, hook, g, vel) {
  const vowels = ["a", "o", "a", "i"];
  hook.forEach(([bar, step, len, note], i) => {
    const freq = hz(note);
    const pieces = len >= 4 ? Math.min(3, Math.floor(len / 2)) : 1;
    const pieceLen = len / pieces;
    for (let p = 0; p < pieces; p++) {
      const when = (startBar + bar) * g.bar + (step + p * pieceLen) * g.sixteenth;
      vocalChop(ctx, mix, when, pieceLen * g.sixteenth * 0.86, freq, vowels[(i + p) % vowels.length], vel * (p === 0 ? 1 : 0.8), p % 2 ? 0.35 : -0.2);
    }
  });
}

// 드롭의 리듬 찹 — 그 마디 화음 음으로 CHOP_A/B 모양을 친다.
function rhythmChops(ctx, mix, barStart, barInProg, pattern, g, vel) {
  for (const [step, len, degree, octave, vowel] of pattern) {
    const seg = chordAt(barInProg, step / 4);
    vocalChop(ctx, mix, barStart + step * g.sixteenth, len * g.sixteenth * 0.8, seg.voicing[degree] * octave, vowel, vel, step % 2 ? 0.4 : -0.4);
  }
}

// 16분음표 플럭 아르페지오 — 화음 네 음을 위아래로 엮는다.
// segFor(16분 자리)가 그 자리의 화음을 준다 — 보통은 진행 그대로(chordAt), 브레이크다운처럼 진행을 두 배로
// 늘린 곳에서는 한 화음이 한 마디를 다 차지한다(stretchedSeg).
const ARP_ORDER = [0, 2, 1, 3, 2, 0, 3, 1];
function arpBar(ctx, mix, barStart, segFor, g, vel, octave = 2) {
  for (let step = 0; step < 16; step++) {
    const seg = segFor(step);
    const freq = seg.voicing[ARP_ORDER[step % 8]] * octave;
    pluck(ctx, mix, barStart + step * g.sixteenth, freq, vel * (step % 4 === 0 ? 1 : 0.7), step % 2 ? 0.5 : -0.5);
  }
}

function composeHorizon(ctx, g) {
  const sched = createScheduler(ctx, g.bar);
  const random = seededRandom(0x40b1c0de);
  const total = g.bar * BARS + TAIL_SECONDS;
  const mix = createMix(ctx, g, random);
  const kit = { mix, random, noise: makeNoise(ctx, random), kicks: [] };
  const subNote = createSub(ctx, mix, total);
  const T = (bar) => bar * g.bar;
  const s16 = g.sixteenth;

  // 드롭 화음 스탭 한 마디 — 첫 마디는 아래에서 미끄러져 올라오며(scoop) 터진다.
  const stabBar = (barStart, barInProg, level, scoopFirst) => {
    STABS.forEach(([step, len], i) => {
      const seg = chordAt(barInProg, step / 4);
      supersawChord(ctx, mix, barStart + step * s16, len * s16 * 0.92, seg.voicing, level, {
        cutoff: 5200, attack: 0.006, release: 0.09, scoop: scoopFirst && i === 0 ? 5 : 0,
      });
      growl(ctx, mix, barStart + step * s16, len * s16 * 0.9, seg.bass * 2, 0.09);
    });
  };

  // 길게 까는 패드 화음(인트로 · 빌드 · 브레이크다운 · 아웃트로).
  const padBar = (chord, level, cutoff) => {
    supersawChord(ctx, mix, chord.t, chord.dur, chord.voicing, level, { cutoff, attack: 0.45, release: 0.9, octave: 1 });
  };

  // ── 1. 인트로(0~7마디) — 피아노 · 패드, 필터가 천천히 열린다 ────────────────
  mix.chordFilter.frequency.setValueAtTime(700, 0);
  mix.chordFilter.frequency.exponentialRampToValueAtTime(3200, T(8));
  mix.chopFilter.frequency.setValueAtTime(1400, T(4));
  mix.chopFilter.frequency.exponentialRampToValueAtTime(3800, T(8));
  for (const chord of chordsOf(0, 1, g)) {
    pianoChord(ctx, mix, kit, chord.t, chord.voicing, chord.dur * 0.98, 0.75);
    padBar(chord, 0.022, 2600);
    if (chord.t >= T(4)) subNote(chord.t, chord.dur * 0.96, chord.bass, 0.12);
  }
  for (let b = 2; b < 8; b++) arpBar(ctx, mix, T(b), inProgSeg(b), g, b < 4 ? 0.028 : 0.04);
  chopPhrase(ctx, mix, 4, HOOK_A.filter(([bar]) => bar >= 4), g, 0.05);
  for (let b = 4; b < 8; b++) {
    for (let step = 2; step < 16; step += 4) hat(ctx, kit, T(b) + step * s16, 0.45);
    if (b >= 6) kick(ctx, kit, T(b), 0.55);
  }

  // ── 2. 빌드(마디 a ~ a+7) — 스네어 롤이 빨라지고 라이저 · 거꾸로 심벌, 마지막 반 박은 비운다 ──
  const build = (a, intensity) => {
    mix.chordFilter.frequency.setValueAtTime(1200, T(a));
    mix.chordFilter.frequency.exponentialRampToValueAtTime(9000, T(a + 8) - 0.05);
    for (const chord of chordsOf(a, 1, g)) {
      padBar(chord, 0.026 * intensity, 3600);
      // 피아노는 8분음표로 화음을 찍으며 밀어 올린다.
      for (let t = chord.t; t < chord.t + chord.dur - 0.01; t += g.beat / 2) {
        if (t >= T(a + 8) - g.beat / 2) break; // 드롭 갭
        pianoChord(ctx, mix, kit, t, chord.voicing, g.beat / 2 * 0.9, 0.5, 0.006);
      }
      subNote(chord.t, Math.min(chord.dur, T(a + 8) - g.beat / 2 - chord.t) * 0.96, chord.bass, 0.11);
    }
    chopPhrase(ctx, mix, a, intensity > 1 ? HOOK_B : HOOK_A, g, 0.06 * intensity);
    for (let b = a; b < a + 8; b++) arpBar(ctx, mix, T(b), inProgSeg(b - a), g, 0.032);
    // 스네어 롤 — 4분 → 8분 → 16분 → 32분.
    const rollEnd = T(a + 8) - g.beat / 2;
    for (let b = a; b < a + 8; b++) {
      const rate = b - a < 2 ? 4 : b - a < 4 ? 2 : b - a < 6 ? 1 : 0.5; // 16분음표 몇 칸마다
      for (let step = 0; step < 16; step += rate) {
        const t = T(b) + step * s16;
        if (t >= rollEnd) break;
        const k = (t - T(a)) / (rollEnd - T(a));
        snareRoll(ctx, kit, t, 0.25 + 0.75 * k * k);
      }
      if (b - a >= 4) kick(ctx, kit, T(b), 0.7);
      if (b - a >= 6) kick(ctx, kit, T(b) + g.beat * 2, 0.7);
    }
    riser(ctx, kit, T(a + 4), rollEnd, 0.12 * intensity);
    reverseCymbal(ctx, kit, T(a + 8), g.beat * 1.5, 0.09);
    // 드롭 직전 "하!" — 보컬 찹 하나가 높이 올라간다.
    vocalChop(ctx, mix, rollEnd - g.beat / 2, g.beat * 0.45, hz("A5"), "a", 0.09);
  };
  build(8, 1);

  // ── 3. 드롭(마디 a ~ a+n-1) ───────────────────────────────────────────
  const drop = (a, n, variant) => {
    impact(ctx, kit, T(a));
    mix.chordFilter.frequency.setValueAtTime(20000, T(a));
    mix.chopFilter.frequency.setValueAtTime(20000, T(a));
    for (let b = a; b < a + n; b++) {
      const inPhrase = b - a;
      const inProg = inPhrase % 8;
      stabBar(T(b), inProg, variant === "B" ? 0.03 : 0.028, inPhrase % 8 === 0);
      // 서브는 화음 근음을 붙잡는다 — 마디 안 두 번째 화음이면 그 박에서 바뀐다.
      let beatAcc = 0;
      for (const seg of PROG[inProg]) {
        subNote(T(b) + beatAcc * g.beat, seg.beats * g.beat * 0.97, seg.bass, 0.16);
        beatAcc += seg.beats;
      }
      dropDrums(ctx, kit, T(b), inPhrase, g);
      rhythmChops(ctx, mix, T(b), inProg, inPhrase % 2 ? CHOP_B : CHOP_A, g, 0.045);
      if (variant === "B") {
        arpBar(ctx, mix, T(b), inProgSeg(inProg), g, 0.022, 4);
        for (let i = 0; i < 4; i++) {
          sparkle(ctx, mix, T(b) + (i * 4 + 2) * s16, chordAt(inProg, i).voicing[(i + inPhrase) % 4] * 8, 0.02, i % 2 ? 0.6 : -0.6);
        }
      }
      if (inPhrase % 8 === 0 && inPhrase > 0) crash(ctx, kit, T(b), 0.12);
    }
    // 리드 훅 — 8마디씩 A · B를 번갈아. 드롭 B는 한 옥타브 위를 작게 겹친다.
    for (let p = 0; p < n; p += 8) {
      const hook = (p / 8) % 2 === 0 ? HOOK_A : HOOK_B;
      const phrase = hook.filter(([bar]) => p + bar < n);
      singPhrase(ctx, mix, a + p, phrase, g, 0.085);
      if (variant === "B") singPhrase(ctx, mix, a + p, phrase, g, 0.03, 2);
    }
  };
  drop(16, 16, "A");
  downlifter(ctx, kit, T(31) + g.beat * 2, g.beat * 2.5, 0.07);

  // ── 4. 브레이크다운(32~47마디) ─────────────────────────────────────────
  // 앞 8마디(32~39)는 진행 앞 네 마디를 두 배로 늘려(화음 하나가 두 마디) 피아노가 혼자 숨을 고르고, 뒤
  // 8마디(40~47)는 원래 빠르기의 진행 위에서 보컬 찹이 훅을 부르며 북이 가볍게 들어온다 — 멜로디가 원래
  // 빠르기라 화음도 원래 빠르기여야 둘이 맞는다.
  mix.chordFilter.frequency.setValueAtTime(1600, T(32));
  const breakChords = [
    ...chordsOf(32, 2, g).filter((chord) => chord.t < T(40) - 0.01),
    ...chordsOf(40, 1, g),
  ];
  for (const chord of breakChords) {
    const long = chord.t < T(40) - 0.01;
    pianoChord(ctx, mix, kit, chord.t, chord.voicing, chord.dur * (long ? 0.6 : 0.9), 0.8, 0.03);
    if (long) pianoChord(ctx, mix, kit, chord.t + chord.dur * 0.625, chord.voicing, chord.dur * 0.35, 0.45, 0.02);
    padBar(chord, 0.02, 2200);
    subNote(chord.t, chord.dur * 0.96, chord.bass, 0.1);
  }
  for (let b = 32; b < 40; b++) arpBar(ctx, mix, T(b), stretchedSeg(b - 32), g, 0.022);
  chopPhrase(ctx, mix, 40, HOOK_A, g, 0.07);
  for (let b = 40; b < 48; b++) {
    const inProg = b - 40;
    dropDrums(ctx, kit, T(b), inProg, g, { light: true });
    arpBar(ctx, mix, T(b), inProgSeg(inProg), g, 0.026);
  }
  mix.drumFilter.frequency.setValueAtTime(1800, T(40));
  mix.drumFilter.frequency.exponentialRampToValueAtTime(20000, T(48) - 0.05);

  // ── 5. 빌드 B(48~55) → 드롭 B(56~67) ─────────────────────────────────
  build(48, 1.25);
  drop(56, 12, "B");

  // ── 6. 아웃트로(68~71) — 북이 닫히며 멀어지고, 패드 · 피아노가 인트로 첫 화음으로 이어진다 ──
  crash(ctx, kit, T(68), 0.1);
  mix.chordFilter.frequency.setValueAtTime(5000, T(68));
  mix.chordFilter.frequency.exponentialRampToValueAtTime(800, T(72) - 0.05);
  mix.drumFilter.frequency.setValueAtTime(20000, T(68));
  mix.drumFilter.frequency.exponentialRampToValueAtTime(300, T(71));
  for (const chord of chordsOf(68, 0.5, g)) {
    // 진행 8마디를 반으로 접어 4마디에 — 화음이 빨리 지나가며 인트로로 미끄러진다.
    pianoChord(ctx, mix, kit, chord.t, chord.voicing, chord.dur * 0.95, 0.6);
    padBar(chord, 0.02, 2000);
    subNote(chord.t, chord.dur * 0.95, chord.bass, 0.1);
  }
  for (let b = 68; b < 71; b++) dropDrums(ctx, kit, T(b), b - 68, g, { light: true });
  chopPhrase(ctx, mix, 68, HOOK_A.filter(([bar]) => bar < 2), g, 0.04); // 첫 두 마디만 메아리처럼 작게

  // 사이드체인 — 화음은 깊고 느리게(퓨처 베이스의 펌핑), 피아노·패드는 중간, 베이스는 짧고 빠르게.
  kit.kicks.sort((x, y) => x - y);
  applyDucking(mix.duckChords.gain, kit.kicks, 0.18, 0.11);
  applyDucking(mix.duckMusic.gain, kit.kicks, 0.6, 0.08);
  applyDucking(mix.duckBass.gain, kit.kicks, 0.28, 0.04);
  sched.start();
}

// menuSound.js의 MENU_TRACKS에 그대로 들어가는 곡 정보(3번 곡과 같은 모양).
export const HORIZON_TRACK = {
  id: "horizon",
  name: "DUELS (HORIZON)",
  bpm: BPM,
  bars: BARS,
  cycles: 1,
  tail: TAIL_SECONDS,
  compose: composeHorizon,
};
