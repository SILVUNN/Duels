// 메뉴 배경음악 6번째 곡 — "DUELS (PIXEL RUSH)"
//
// 사용자 요청 — "노래 1개 더 만들어줘". 앞의 곡들처럼 외부 음원 없이 Web Audio로 직접 작곡·합성하고, menuSound.js가
// OfflineAudioContext로 한 번 구워 반복 재생한다. 믹스 도구(잔향 응답 · 보내기 · 마디마다 만들기 · 사이드체인)는
// 3번 곡(musicAfterglow.js)의 것을 그대로 쓴다.
//
// ── 장르를 앞의 다섯 곡과 겹치지 않게 ───────────────────────────────────────
//              1번 DOOM   2번 STANDING  3번 AFTERGLOW   4번 HORIZON    5번 OVERDRIVE    6번 PIXEL RUSH
//   장르        신스웨이브   시네마틱       리퀴드 DnB       퓨처 베이스      드리프트 폰크      칩튠(비트팝)
//   템포        132 BPM    96 BPM       174 BPM         150 BPM        140 BPM          160 BPM
//   조성        E단조       A단조         F단조            D장조           C#단조 프리지안    B♭장조 → C장조(전조)
//   리듬        매 박 킥     1·3박 타이코   투스텝           3-3-2-2-4 스탭  3-3-2 카우벨       2·4박 스네어 + 8분 하이햇
//   음색        톱니 리드    합창·금관      FM 피아노         슈퍼소 화음      808 카우벨         펄스파 · 계단 삼각파 · 주기 잡음
//   게임에 도트 스킨이 많아서 옛 게임기 소리로 골랐다(설계 결정).
//
// ── 옛 게임기 소리가 실제로 어디서 나오나 ─────────────────────────────────────
//   - 좁은 펄스파: 사각파는 위아래가 반반(50%)이지만 옛 게임기는 12.5%·25%로 좁힌 펄스를 썼다 — 가늘고 코맹맹한
//     그 소리다. 펄스의 푸리에 계수(n번째 배음 = 2·sin(nπd)/(nπ))로 파형을 직접 만든다(createPeriodicWave).
//   - 계단 삼각파: 게임기의 삼각파는 16단계 계단이라 매끈하지 않고 살짝 거칠다 — 삼각파를 16계단 곡선에 통과시킨다.
//   - 주기 잡음: 게임기의 "짧은 잡음"은 93칸짜리 무작위 열이 되풀이돼 쇳소리가 난다 — 같은 길이의 잡음 고리를
//     빠르게 돌려 하이햇에 쓴다. 스네어·크래시는 보통 잡음이다.
//   - 빠른 아르페지오: 화음을 한 채널로 내려고 1·3·5·8음을 32분음표로 빠르게 돌린다 — 칩튠의 상징이다.
//   - 현대 쪽: 킥 아래 사인 층, 사이드체인, 잔향, 좌우로 튀는 점8분 딜레이, 라이저, 크래시로 지금 곡처럼 묶는다.
//
// ── 화성 ─────────────────────────────────────────────────────────────────
//   후렴(B♭): B♭ │ F │ Gm │ E♭ ‖ B♭ │ F │ E♭ │ F
//   브레이크: Gm │ E♭ │ B♭ │ F
//   빌드 2: E♭ │ F │ A♭ │ B♭ → C — ♭VI–♭VII–I, 게임 음악에서 가장 익숙한 종지로 한 음 위 C장조로 올라간다.
//   드롭 B(C): C │ G │ Am │ F ‖ C │ G │ A♭ │ B♭ — 끝의 ♭VI–♭VII가 B♭에 내려앉아 아웃트로(= 인트로, B♭장조)로 이어진다.
//
// ── 곡 구성(64마디, 160 BPM, 96초) ──────────────────────────────────────────
//   인트로 8 │ 빌드 4 │ 드롭 A 16 │ 브레이크 8 │ 빌드 4 │ 드롭 B 16(C장조) │ 아웃트로 8
//   아르페지오 │ 스네어 │ 후렴 선율 · │ 폭이 흔들리는  │ ♭VI–  │ 한 음 위 후렴 +   │ 필터가 닫히며
//   + 베이스   │ 롤     │ 옥타브 베이스 │ 패드 + 느린 선율│ ♭VII  │ 옥타브 아래 겹침  │ 인트로로 이어진다
//
// 잡음은 시드 고정 난수다 — 몇 번 구워도 샘플 하나까지 같아 menuSound.js가 앞부분과 전체를 이음매 없이 잇는다.

import { hz, seededRandom, makeReverbImpulse, route, sharedPanner, later, createScheduler, makeNoise, noiseHit, applyDucking } from "./musicAfterglow.js";

const BPM = 160;
const BARS = 64;
const TAIL_SECONDS = 3;
// RMS(150Hz 위)를 앞의 곡들과 맞춘 값 — 구워서 잰다. 마음대로 올리면 곡을 바꿀 때 음량이 튄다.
const MASTER_GAIN = 0.46; // 처음 0.3이었더니 드롭이 5번 곡보다 4dB가량 작았다(0.063 대 0.097) — 드롭끼리 맞췄다

const CHORDS = {
  Bb: { root: "Bb2", fifth: "F3", arp: ["Bb4", "D5", "F5", "Bb5"], stab: ["D4", "F4", "Bb4"], pad: ["Bb3", "D4", "F4"] },
  F: { root: "F2", fifth: "C3", arp: ["F4", "A4", "C5", "F5"], stab: ["C4", "F4", "A4"], pad: ["A3", "C4", "F4"] },
  Gm: { root: "G2", fifth: "D3", arp: ["G4", "Bb4", "D5", "G5"], stab: ["D4", "G4", "Bb4"], pad: ["Bb3", "D4", "G4"] },
  Eb: { root: "Eb2", fifth: "Bb2", arp: ["Eb4", "G4", "Bb4", "Eb5"], stab: ["Eb4", "G4", "Bb4"], pad: ["Bb3", "Eb4", "G4"] },
  Ab: { root: "Ab2", fifth: "Eb3", arp: ["Ab4", "C5", "Eb5", "Ab5"], stab: ["Eb4", "Ab4", "C5"], pad: ["Ab3", "C4", "Eb4"] },
  C: { root: "C3", fifth: "G3", arp: ["C5", "E5", "G5", "C6"], stab: ["E4", "G4", "C5"], pad: ["C4", "E4", "G4"] },
  G: { root: "G2", fifth: "D3", arp: ["G4", "B4", "D5", "G5"], stab: ["D4", "G4", "B4"], pad: ["B3", "D4", "G4"] },
  Am: { root: "A2", fifth: "E3", arp: ["A4", "C5", "E5", "A5"], stab: ["E4", "A4", "C5"], pad: ["C4", "E4", "A4"] },
};
const INTRO = ["Bb", "F", "Gm", "Eb"];
const CHORUS = ["Bb", "F", "Gm", "Eb", "Bb", "F", "Eb", "F"];
const BREAK = ["Gm", "Eb", "Bb", "F"];
const BUILD_1 = ["Gm", "Eb", "F", "F"];
const BUILD_2 = ["Eb", "F", "Ab", "Bb"];
const CHORUS_C = ["C", "G", "Am", "F", "C", "G", "F", "G"];
const CHORUS_C_END = ["C", "G", "Am", "F", "C", "G", "Ab", "Bb"];
// 마디마다의 화음 — 위 구성표를 그대로 이어 붙인다.
const SONG = [
  ...INTRO, ...INTRO, ...BUILD_1, ...CHORUS, ...CHORUS, ...BREAK, ...BREAK, ...BUILD_2, ...CHORUS_C, ...CHORUS_C_END, ...INTRO, ...INTRO,
];

// 후렴 선율(B♭, 8마디) — [16분음표 칸, 길이(칸), 음]. 센박에는 화음 음을 둔다.
const HOOK = [
  [0, 2, "F5"], [2, 2, "Bb5"], [4, 3, "D6"], [7, 1, "C6"], [8, 2, "Bb5"], [10, 2, "A5"], [12, 4, "Bb5"],
  [16, 2, "C6"], [18, 2, "A5"], [20, 2, "F5"], [22, 2, "A5"], [24, 3, "C6"], [27, 1, "D6"], [28, 4, "C6"],
  [32, 2, "D6"], [34, 2, "Bb5"], [36, 2, "G5"], [38, 2, "Bb5"], [40, 3, "D6"], [43, 1, "Eb6"], [44, 2, "D6"], [46, 2, "C6"],
  [48, 3, "Bb5"], [51, 1, "G5"], [52, 2, "Eb5"], [54, 2, "F5"], [56, 4, "G5"], [60, 2, "F5"], [62, 2, "D5"],
  [64, 2, "F5"], [66, 2, "Bb5"], [68, 3, "D6"], [71, 1, "C6"], [72, 2, "Bb5"], [74, 2, "C6"], [76, 4, "D6"],
  [80, 3, "F6"], [83, 1, "Eb6"], [84, 2, "D6"], [86, 2, "C6"], [88, 4, "A5"], [92, 4, "C6"],
  [96, 2, "Bb5"], [98, 2, "G5"], [100, 3, "Eb6"], [103, 1, "D6"], [104, 2, "C6"], [106, 2, "Bb5"], [108, 4, "G5"],
  [112, 2, "A5"], [114, 2, "C6"], [116, 2, "F6"], [118, 2, "Eb6"], [120, 2, "D6"], [122, 2, "C6"], [124, 2, "A5"], [126, 2, "C6"],
];
// 드롭 B의 마지막 두 마디(A♭ → B♭) — 한 음 위 후렴의 7·8마디 자리에 들어가 B♭에 내려앉는다(이미 C장조 음이라 올리지 않는다).
const HOOK_C_END = [
  [96, 2, "Eb6"], [98, 2, "C6"], [100, 2, "Ab5"], [102, 2, "C6"], [104, 4, "Eb6"], [108, 2, "F6"], [110, 2, "Eb6"],
  [112, 3, "D6"], [115, 1, "F6"], [116, 2, "D6"], [118, 2, "Bb5"], [120, 2, "C6"], [122, 2, "D6"], [124, 4, "Bb5"],
];
// 브레이크 선율(4마디) — 느리게, 둥근 50% 펄스로. 두 번째에는 한 옥타브 위로.
const BREAK_TUNE = [
  [0, 6, "D5"], [6, 2, "Bb4"], [8, 4, "G4"], [12, 2, "A4"], [14, 2, "Bb4"],
  [16, 6, "G4"], [22, 2, "Bb4"], [24, 8, "Eb5"],
  [32, 6, "F5"], [38, 2, "D5"], [40, 4, "Bb4"], [44, 2, "C5"], [46, 2, "D5"],
  [48, 12, "C5"], [60, 4, "A4"],
];
const ARP_ORDER = [0, 1, 2, 3, 2, 1, 2, 3]; // 한 박(32분음표 여덟 칸)에 도는 순서

const semis = (freq, n) => freq * Math.pow(2, n / 12);

// ── 게임기 파형 ─────────────────────────────────────────────────────────────
const pulseCache = new WeakMap();
function pulseWave(ctx, duty) {
  if (!pulseCache.has(ctx)) pulseCache.set(ctx, new Map());
  const cache = pulseCache.get(ctx);
  if (!cache.has(duty)) {
    const N = 64;
    const real = new Float32Array(N);
    const imag = new Float32Array(N);
    for (let n = 1; n < N; n++) real[n] = (2 / (n * Math.PI)) * Math.sin(n * Math.PI * duty);
    cache.set(duty, ctx.createPeriodicWave(real, imag));
  }
  return cache.get(duty);
}
// 16계단 곡선 — 삼각파를 게임기처럼 계단지게 깎는다.
function steppedCurve(steps = 16) {
  const curve = new Float32Array(1024);
  for (let i = 0; i < curve.length; i++) {
    const x = (i / (curve.length - 1)) * 2 - 1;
    curve[i] = (Math.round(((x + 1) / 2) * (steps - 1)) / (steps - 1)) * 2 - 1;
  }
  return curve;
}
// 93칸짜리 잡음 고리 — 되풀이되며 쇳소리가 난다.
function makeMetalNoise(ctx, random) {
  const buffer = ctx.createBuffer(1, 93, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = random() < 0.5 ? -1 : 1;
  return buffer;
}

function createMix(ctx, g, random) {
  const master = ctx.createGain();
  const glue = ctx.createDynamicsCompressor();
  glue.threshold.value = -14;
  glue.knee.value = 6;
  glue.ratio.value = 2.6;
  glue.attack.value = 0.01;
  glue.release.value = 0.16;
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -2;
  limiter.knee.value = 0;
  limiter.ratio.value = 20;
  limiter.attack.value = 0.002;
  limiter.release.value = 0.08;
  const out = ctx.createGain();
  out.gain.value = MASTER_GAIN;
  master.connect(glue).connect(limiter).connect(out).connect(ctx.destination);

  const drums = ctx.createGain();
  drums.connect(master);
  const kickBus = ctx.createGain();
  kickBus.connect(drums);

  const bass = ctx.createGain();
  const duckBass = ctx.createGain();
  bass.connect(duckBass).connect(master);
  const sub = ctx.createGain();
  const subLow = ctx.createBiquadFilter();
  subLow.type = "lowpass";
  subLow.frequency.value = 140;
  const duckSub = ctx.createGain();
  sub.connect(subLow).connect(duckSub).connect(master);

  // 아르페지오 — 저역 통과 필터가 인트로에서 열리고 아웃트로에서 닫힌다.
  const arp = ctx.createGain();
  const arpFilter = ctx.createBiquadFilter();
  arpFilter.type = "lowpass";
  arpFilter.Q.value = 2.2;
  const duckArp = ctx.createGain();
  arp.connect(arpFilter).connect(duckArp).connect(sharedPanner(master, -0.3));

  const stab = ctx.createGain();
  const duckStab = ctx.createGain();
  stab.connect(duckStab).connect(sharedPanner(master, 0.28));
  const pad = ctx.createGain();
  const padFilter = ctx.createBiquadFilter();
  padFilter.type = "lowpass";
  padFilter.frequency.value = 2600;
  const duckPad = ctx.createGain();
  pad.connect(padFilter).connect(duckPad).connect(master);
  const lead = ctx.createGain();
  lead.connect(master);
  const sfx = ctx.createGain();
  sfx.connect(master);

  // 잔향 — 1.6초, 300Hz 아래는 보내지 않는다.
  const rev = ctx.createGain();
  const revHighpass = ctx.createBiquadFilter();
  revHighpass.type = "highpass";
  revHighpass.frequency.value = 300;
  const convolver = ctx.createConvolver();
  convolver.buffer = makeReverbImpulse(ctx, 1.6, random);
  const revReturn = ctx.createGain();
  revReturn.gain.value = 0.36;
  rev.connect(revHighpass).connect(convolver).connect(revReturn).connect(master);

  // 좌우로 튀는 점8분 딜레이 — 왼쪽에서 한 번, 오른쪽에서 한 번 메아리친다.
  const del = ctx.createGain();
  const left = ctx.createDelay(1.5);
  const right = ctx.createDelay(1.5);
  left.delayTime.value = g.sixteenth * 3;
  right.delayTime.value = g.sixteenth * 3;
  const tone = ctx.createBiquadFilter();
  tone.type = "bandpass";
  tone.frequency.value = 2200;
  tone.Q.value = 0.45;
  const cross = ctx.createGain();
  cross.gain.value = 0.62;
  const back = ctx.createGain();
  back.gain.value = 0.42;
  const panL = ctx.createStereoPanner();
  panL.pan.value = -0.7;
  const panR = ctx.createStereoPanner();
  panR.pan.value = 0.7;
  const delReturn = ctx.createGain();
  delReturn.gain.value = 0.3;
  del.connect(tone).connect(left);
  left.connect(panL).connect(delReturn);
  left.connect(cross).connect(right);
  right.connect(panR).connect(delReturn);
  right.connect(back).connect(left);
  delReturn.connect(master);

  return { master, drums, kickBus, bass, duckBass, sub, duckSub, arp, arpFilter, duckArp, stab, duckStab, pad, duckPad, lead, sfx, rev, del };
}

// 계단 삼각파 베이스 — 오실레이터 하나를 곡 내내 켜 두고, 게임기처럼 켜고 끄기만 한다(세기 조절이 없다).
function createTriangleBass(ctx, mix, total) {
  const osc = ctx.createOscillator();
  osc.type = "triangle";
  const steps = ctx.createWaveShaper();
  steps.curve = steppedCurve(16);
  const gate = ctx.createGain();
  gate.gain.setValueAtTime(0, 0);
  const trim = ctx.createGain();
  trim.gain.value = 0.5;
  osc.connect(steps).connect(gate).connect(trim).connect(mix.bass);
  osc.start(0);
  osc.stop(total);
  return function note(when, dur, freq, level = 1) {
    osc.frequency.setValueAtTime(freq, when);
    gate.gain.setTargetAtTime(level, when, 0.002);
    gate.gain.setTargetAtTime(0, when + dur * 0.86, 0.006);
  };
}
// 사인 서브 — 킥 아래를 받쳐 지금 곡처럼 무게를 준다.
function createSub(ctx, mix, total) {
  const osc = ctx.createOscillator();
  const env = ctx.createGain();
  env.gain.setValueAtTime(0, 0);
  osc.connect(env).connect(mix.sub);
  osc.start(0);
  osc.stop(total);
  return function note(when, dur, freq, level) {
    osc.frequency.setValueAtTime(freq, when);
    env.gain.setTargetAtTime(level, when, 0.006);
    env.gain.setTargetAtTime(0, when + dur - 0.04, 0.02);
  };
}
// 12.5% 펄스 아르페지오 — 하나를 켜 두고 32분음표마다 음만 바꾼다(끊기지 않고 흐르는 게 게임기 아르페지오다).
function createArp(ctx, mix, total) {
  const osc = ctx.createOscillator();
  osc.setPeriodicWave(pulseWave(ctx, 0.125));
  const gate = ctx.createGain();
  gate.gain.setValueAtTime(0, 0);
  osc.connect(gate);
  route(gate, mix.arp, [[mix.del, 0.12]]);
  osc.start(0);
  osc.stop(total);
  return {
    step(when, freq) { osc.frequency.setValueAtTime(freq, when); },
    level(when, value, tc = 0.01) { gate.gain.setTargetAtTime(value, when, tc); },
  };
}
// 리드 — 25% 펄스 + 살짝 어긋난 12.5% 펄스. 긴 음에는 늦게 떨림이 들고, 이어지는 음은 아주 짧게 미끄러진다.
function createLead(ctx, mix, total, { duty = 0.25, second = 0.125, level = 1, pan = 0, sends = [0.16, 0.26] } = {}) {
  const a = ctx.createOscillator();
  const b = ctx.createOscillator();
  a.setPeriodicWave(pulseWave(ctx, duty));
  b.setPeriodicWave(pulseWave(ctx, second));
  b.detune.value = 9;
  const bGain = ctx.createGain();
  bGain.gain.value = 0.45;
  const env = ctx.createGain();
  env.gain.setValueAtTime(0, 0);
  const vibrato = ctx.createOscillator();
  vibrato.frequency.value = 6.4;
  const depth = ctx.createGain();
  depth.gain.setValueAtTime(0, 0);
  vibrato.connect(depth);
  depth.connect(a.detune);
  depth.connect(b.detune);
  a.connect(env);
  b.connect(bGain).connect(env);
  const trim = ctx.createGain();
  trim.gain.value = 0.24 * level;
  env.connect(trim);
  route(trim, pan ? sharedPanner(mix.lead, pan) : mix.lead, [[mix.rev, sends[0]], [mix.del, sends[1]]]);
  for (const osc of [a, b, vibrato]) {
    osc.start(0);
    osc.stop(total);
  }
  let lastEnd = -1;
  let lastFreq = 0;
  return function note(when, dur, freq, vel = 1) {
    const legato = Math.abs(when - lastEnd) < 0.02 && lastFreq > 0;
    for (const osc of [a, b]) {
      if (legato) {
        osc.frequency.setValueAtTime(lastFreq, when);
        osc.frequency.exponentialRampToValueAtTime(freq, when + 0.018);
      } else osc.frequency.setValueAtTime(freq, when);
    }
    env.gain.setTargetAtTime(vel, when, 0.003);
    env.gain.setTargetAtTime(vel * 0.72, when + 0.03, 0.08);
    env.gain.setTargetAtTime(0, when + dur - 0.025, 0.012);
    depth.gain.setValueAtTime(0, when);
    if (dur > 0.3) depth.gain.linearRampToValueAtTime(16, when + Math.min(0.3, dur * 0.6));
    lastEnd = when + dur;
    lastFreq = freq;
  };
}

// 50% 펄스 화음 찌르기 — 뒷박에 짧게.
function stabChord(ctx, kit, when, notes, level, dur = 0.07) {
  later(ctx, when, () => {
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(level, when);
    amp.gain.setTargetAtTime(0, when + dur * 0.4, dur * 0.5);
    route(amp, kit.mix.stab, [[kit.mix.rev, 0.14]]);
    for (const n of notes) {
      const osc = ctx.createOscillator();
      osc.setPeriodicWave(pulseWave(ctx, 0.5));
      osc.frequency.value = n;
      osc.connect(amp);
      osc.start(when);
      osc.stop(when + dur * 3);
    }
  });
}
// 폭이 흔들리는 패드 — 톱니 둘을 하나는 뒤집어 겹치면 펄스가 되고, 살짝 어긋난 음높이 탓에 폭이 천천히 흔들린다.
function pwmPad(ctx, kit, when, dur, notes, level) {
  later(ctx, when, () => {
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(0, when);
    amp.gain.linearRampToValueAtTime(level, when + 0.25);
    amp.gain.setValueAtTime(level, when + dur - 0.2);
    amp.gain.linearRampToValueAtTime(0, when + dur + 0.1);
    route(amp, kit.mix.pad, [[kit.mix.rev, 0.32]]);
    const end = when + dur + 0.2;
    notes.forEach((n, i) => {
      const pan = (i - 1) * 0.4;
      const a = ctx.createOscillator();
      const b = ctx.createOscillator();
      a.type = "sawtooth";
      b.type = "sawtooth";
      a.frequency.value = n;
      b.frequency.value = n * 1.0035;
      const flip = ctx.createGain();
      flip.gain.value = -1;
      a.connect(sharedPanner(amp, pan));
      b.connect(flip).connect(sharedPanner(amp, pan));
      a.start(when);
      b.start(when);
      a.stop(end);
      b.stop(end);
    });
  });
}

// ── 북 ───────────────────────────────────────────────────────────────────
function kick(ctx, kit, when, vel = 1) {
  later(ctx, when, () => {
    const osc = ctx.createOscillator();
    osc.frequency.setValueAtTime(190, when);
    osc.frequency.exponentialRampToValueAtTime(58, when + 0.045);
    osc.frequency.exponentialRampToValueAtTime(42, when + 0.22);
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(0.95 * vel, when);
    amp.gain.setTargetAtTime(0, when + 0.05, 0.07);
    osc.connect(amp).connect(kit.mix.kickBus);
    osc.start(when);
    osc.stop(when + 0.45);
    // 게임기 삼각파 "퉁" — 머리에 얹어 칩튠 북처럼 들리게 한다.
    const tri = ctx.createOscillator();
    tri.type = "triangle";
    tri.frequency.setValueAtTime(420, when);
    tri.frequency.exponentialRampToValueAtTime(90, when + 0.04);
    const triAmp = ctx.createGain();
    triAmp.gain.setValueAtTime(0.32 * vel, when);
    triAmp.gain.setTargetAtTime(0, when + 0.01, 0.018);
    tri.connect(triAmp).connect(kit.mix.drums);
    tri.start(when);
    tri.stop(when + 0.12);
  });
  kit.kicks.push(when);
}
function snare(ctx, kit, when, vel = 1, tail = true) {
  noiseHit(ctx, kit, when, tail ? 0.2 : 0.06, [["bandpass", 2600, 0.8]], 0.62 * vel, tail ? 0.055 : 0.02, kit.mix.drums, 0, tail ? [[kit.mix.rev, 0.16]] : []);
  later(ctx, when, () => {
    const osc = ctx.createOscillator();
    osc.setPeriodicWave(pulseWave(ctx, 0.5));
    osc.frequency.setValueAtTime(260, when);
    osc.frequency.exponentialRampToValueAtTime(140, when + 0.05);
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(0.22 * vel, when);
    amp.gain.setTargetAtTime(0, when + 0.008, 0.02);
    osc.connect(amp).connect(kit.mix.drums);
    osc.start(when);
    osc.stop(when + 0.15);
  });
}
// 쇳소리 하이햇 — 93칸 잡음 고리를 빠르게 돌린다.
function hat(ctx, kit, when, vel = 1, open = false, pan = 0.12) {
  later(ctx, when, () => {
    const src = ctx.createBufferSource();
    src.buffer = kit.metal;
    src.loop = true;
    src.playbackRate.value = 2.4;
    const hp = ctx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.value = 6200;
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(0.17 * vel, when);
    amp.gain.setTargetAtTime(0, when + 0.004, open ? 0.07 : 0.014);
    src.connect(hp).connect(amp).connect(sharedPanner(kit.mix.drums, pan));
    src.start(when);
    src.stop(when + (open ? 0.4 : 0.09));
  });
}
function crash(ctx, kit, when, vel = 1) {
  noiseHit(ctx, kit, when, 1.6, [["highpass", 4200]], 0.26 * vel, 0.5, kit.mix.drums, 0, [[kit.mix.rev, 0.28]]);
}
// 삼각파 북 채움 — 높은 데서 낮게 떨어지는 "통".
function tom(ctx, kit, when, freq, vel = 1) {
  later(ctx, when, () => {
    const osc = ctx.createOscillator();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(freq, when);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.45, when + 0.12);
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(0.5 * vel, when);
    amp.gain.setTargetAtTime(0, when + 0.02, 0.05);
    osc.connect(amp).connect(kit.mix.drums);
    osc.start(when);
    osc.stop(when + 0.3);
  });
}
// 드롭 첫 박의 바닥 울림.
function impact(ctx, kit, when) {
  later(ctx, when, () => {
    const osc = ctx.createOscillator();
    osc.frequency.setValueAtTime(96, when);
    osc.frequency.exponentialRampToValueAtTime(32, when + 0.8);
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(0.55, when);
    amp.gain.setTargetAtTime(0, when + 0.1, 0.28);
    osc.connect(amp).connect(kit.mix.sub);
    osc.start(when);
    osc.stop(when + 1.5);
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
    route(amp, kit.mix.drums, [[kit.mix.rev, 0.2]]);
    src.start(from);
    src.stop(to + 0.02);
  });
}
// 게임기 효과음 — 오르는 짧은 사각파 몇 음(아이템을 먹은 듯한 "띠리링").
function powerUp(ctx, kit, when, base, level = 0.06) {
  [0, 4, 7, 12, 16, 19, 24].forEach((n, i) => {
    const at = when + i * 0.035;
    later(ctx, at, () => {
      const osc = ctx.createOscillator();
      osc.setPeriodicWave(pulseWave(ctx, 0.25));
      osc.frequency.value = semis(base, n);
      const amp = ctx.createGain();
      amp.gain.setValueAtTime(level, at);
      amp.gain.setTargetAtTime(0, at + 0.02, 0.03);
      route(amp, sharedPanner(kit.mix.sfx, i % 2 ? 0.35 : -0.35), [[kit.mix.del, 0.3]]);
      osc.connect(amp);
      osc.start(at);
      osc.stop(at + 0.2);
    });
  });
}

function composePixelRush(ctx, g) {
  const sched = createScheduler(ctx, g.bar);
  const random = seededRandom(0x81707e55);
  const total = g.bar * BARS + TAIL_SECONDS;
  const mix = createMix(ctx, g, random);
  const kit = { mix, random, noise: makeNoise(ctx, random), metal: makeMetalNoise(ctx, random), kicks: [] };
  const T = (bar) => bar * g.bar;
  const s16 = g.sixteenth;
  const s32 = s16 / 2;
  const tri = createTriangleBass(ctx, mix, total);
  const sub = createSub(ctx, mix, total);
  const arp = createArp(ctx, mix, total);
  const lead = createLead(ctx, mix, total);
  const shadow = createLead(ctx, mix, total, { duty: 0.125, second: 0.5, level: 0.42, pan: -0.25, sends: [0.12, 0.1] }); // 드롭 B의 옥타브 아래 겹침
  const flute = createLead(ctx, mix, total, { duty: 0.5, second: 0.25, level: 0.8, sends: [0.3, 0.34] }); // 브레이크의 둥근 선율
  const chordOf = (bar) => CHORDS[SONG[((bar % BARS) + BARS) % BARS]];

  // 아르페지오 필터 — 인트로에서 열리고 아웃트로에서 닫힌다. 끝이 처음과 같은 값이라 되감겨도 티가 없다.
  const af = mix.arpFilter.frequency;
  af.setValueAtTime(700, 0);
  af.exponentialRampToValueAtTime(5200, T(8));
  af.exponentialRampToValueAtTime(9000, T(12));
  af.setValueAtTime(9000, T(28));
  af.exponentialRampToValueAtTime(2400, T(29));
  af.setValueAtTime(2400, T(32));
  af.exponentialRampToValueAtTime(9000, T(40));
  af.setValueAtTime(9000, T(56));
  af.exponentialRampToValueAtTime(2000, T(60));
  af.exponentialRampToValueAtTime(700, T(64));

  // 아르페지오 — 마디마다 그 화음의 네 음을 32분음표로 돈다. up은 옥타브를 올린다(빌드).
  const arpBars = (from, to, { up = 0 } = {}) => {
    for (let bar = from; bar < to; bar++) {
      const tones = chordOf(bar).arp.map((n) => semis(hz(n), up));
      for (let k = 0; k < 32; k++) arp.step(T(bar) + k * s32, tones[ARP_ORDER[k % 8]]);
    }
  };
  arpBars(0, BARS);
  // 아르페지오 세기 — 구간마다.
  for (const [bar, level] of [[0, 0.09], [12, 0.05], [28, 0.06], [36, 0.075], [40, 0.05], [56, 0.07], [60, 0.09]]) arp.level(T(bar), level, 0.05);
  arp.level(T(12) - g.beat / 2, 0, 0.004); // 드롭 직전 반 박은 비운다
  arp.level(T(40) - g.beat / 2, 0, 0.004);

  // 옥타브 베이스 — 8분음표마다 낮은 근음과 한 옥타브 위를 오가고, 마디 끝에서 5도로 다음 화음을 부른다.
  const bassBars = (from, to, { level = 1, pattern = "octave" } = {}) => {
    for (let bar = from; bar < to; bar++) {
      const ch = chordOf(bar);
      const root = hz(ch.root);
      if (pattern === "long") {
        tri(T(bar), g.bar * 0.95, root, level);
        continue;
      }
      for (let k = 0; k < 8; k++) {
        const when = T(bar) + k * 2 * s16;
        const freq = k === 7 ? hz(ch.fifth) : k % 2 ? root * 2 : root;
        tri(when, 2 * s16, freq, level);
      }
    }
  };
  const subBars = (from, to, level) => {
    for (let bar = from; bar < to; bar++) sub(T(bar), g.bar, hz(chordOf(bar).root) / 2, level);
  };
  const hookAt = (bar, notes, voice, { shift = 0, vel = 1, octave = 0 } = {}) => {
    for (const [step, len, note] of notes) voice(T(bar) + step * s16, len * s16, semis(hz(note), shift + octave * 12), vel);
  };
  const stabs = (from, to, level) => {
    for (let bar = from; bar < to; bar++) {
      const notes = chordOf(bar).stab.map(hz);
      for (const step of [2, 6, 10, 14]) stabChord(ctx, kit, T(bar) + step * s16, notes, level);
    }
  };
  const pads = (from, to, level) => {
    for (let bar = from; bar < to; bar++) pwmPad(ctx, kit, T(bar), g.bar, chordOf(bar).pad.map(hz), level);
  };
  // 드롭 한 마디의 북. i는 드롭 안에서의 마디 번호.
  const dropDrums = (bar, i, { busy = false } = {}) => {
    const t = T(bar);
    for (const step of i % 2 ? [0, 8, 10] : [0, 8]) kick(ctx, kit, t + step * s16);
    snare(ctx, kit, t + 4 * s16);
    snare(ctx, kit, t + 12 * s16);
    for (let step = 0; step < 16; step += busy ? 1 : 2) {
      if (step === 14 && i % 2 === 1) continue;
      const on = step % 4 === 2;
      hat(ctx, kit, t + step * s16, on ? 1 : step % 2 ? 0.45 : 0.7, false, step % 2 ? -0.18 : 0.14);
    }
    if (i % 2 === 1) hat(ctx, kit, t + 14 * s16, 0.9, true);
    if (busy && i % 4 === 1) snare(ctx, kit, t + 15 * s16, 0.3, false);
    if (i % 8 === 7) { // 여덟 마디마다 삼각파 북으로 넘어간다
      [[12, 330], [13, 260], [14, 200], [15, 150]].forEach(([step, f]) => tom(ctx, kit, t + step * s16, f));
    }
  };
  // 빌드 — 스네어가 4분 → 8분 → 16분 → 32분으로 빨라지고, 마지막 반 박은 비운다.
  const buildUp = (bar) => {
    const gap = T(bar + 4) - g.beat / 2;
    riser(ctx, kit, T(bar), gap, 0.08);
    [g.beat, g.beat / 2, s16, s32].forEach((step, i) => {
      for (let t = T(bar + i); t < T(bar + i + 1) - 1e-6 && t < gap - 1e-6; t += step) {
        const k = (t - T(bar)) / (T(4) - g.beat / 2);
        snare(ctx, kit, t, 0.2 + k * 0.45, false);
      }
    });
    for (let b = bar; b < bar + 4; b++) kick(ctx, kit, T(b), 0.8);
  };
  const dropOpen = (bar) => {
    crash(ctx, kit, T(bar), 1);
    impact(ctx, kit, T(bar));
  };

  // ── 인트로 8 — 아르페지오가 막힌 채 시작해 열리고, 뒤 네 마디에 베이스·패드·하이햇이 붙는다.
  bassBars(4, 8, { level: 0.4 }); // 드롭이 터져 보이게 앞은 낮게 — 처음엔 0.75였는데 드롭과 크기가 거의 같았다(구워서 재 봤다)
  pads(4, 8, 0.016);
  for (let bar = 6; bar < 8; bar++) for (let step = 2; step < 16; step += 4) hat(ctx, kit, T(bar) + step * s16, 0.55);
  powerUp(ctx, kit, T(7) + 12 * s16, hz("Bb5"), 0.045);

  // ── 빌드 4 — 후렴 첫 두 마디를 멀리서 미리 들려준다.
  buildUp(8);
  bassBars(8, 12, { level: 0.6 });
  hookAt(8, HOOK.filter(([s]) => s < 32), lead, { vel: 0.4 });

  // ── 드롭 A 16.
  dropOpen(12);
  bassBars(12, 28);
  subBars(12, 28, 0.42);
  stabs(12, 28, 0.026);
  for (let bar = 12; bar < 28; bar++) dropDrums(bar, bar - 12);
  hookAt(12, HOOK, lead);
  hookAt(20, HOOK, lead);

  // ── 브레이크 8 — 북이 빠지고 폭이 흔들리는 패드와 느린 선율, 뒤 네 마디에 하이햇과 한 옥타브 위 선율.
  crash(ctx, kit, T(28), 0.55);
  pads(28, 36, 0.05);
  bassBars(28, 36, { level: 0.38, pattern: "long" });
  subBars(28, 36, 0.14);
  hookAt(28, BREAK_TUNE, flute, { vel: 0.85 });
  hookAt(32, BREAK_TUNE, flute, { vel: 0.9, octave: 1 });
  for (let bar = 32; bar < 36; bar++) for (let step = 2; step < 16; step += 4) hat(ctx, kit, T(bar) + step * s16, 0.5);
  powerUp(ctx, kit, T(31) + 8 * s16, hz("D5"), 0.04);

  // ── 빌드 4 — E♭ │ F │ A♭ │ B♭. 뒤 두 마디는 화음을 점 리듬으로 세게 찍어 전조를 예고한다.
  buildUp(36);
  bassBars(36, 40, { level: 0.62 });
  for (let bar = 36; bar < 40; bar++) {
    const notes = chordOf(bar).stab.map(hz);
    const hits = bar >= 38 ? [0, 6, 12] : [0];
    for (const step of hits) stabChord(ctx, kit, T(bar) + step * s16, notes, 0.05, 0.18);
  }

  // ── 드롭 B 16 — 한 음 위(C장조) 후렴, 옥타브 아래 겹침, 16분 하이햇. 마지막 두 마디는 A♭ → B♭로 내려앉는다.
  dropOpen(40);
  bassBars(40, 56);
  subBars(40, 56, 0.44);
  stabs(40, 56, 0.026);
  for (let bar = 40; bar < 56; bar++) dropDrums(bar, bar - 40, { busy: true });
  hookAt(40, HOOK, lead, { shift: 2 });
  hookAt(40, HOOK, shadow, { shift: 2, octave: -1, vel: 0.9 });
  const lastHook = HOOK.filter(([s]) => s < 96);
  hookAt(48, lastHook, lead, { shift: 2 });
  hookAt(48, lastHook, shadow, { shift: 2, octave: -1, vel: 0.9 });
  hookAt(48, HOOK_C_END, lead);
  hookAt(48, HOOK_C_END, shadow, { octave: -1, vel: 0.9 });
  powerUp(ctx, kit, T(55) + 12 * s16, hz("Bb5"), 0.045);

  // ── 아웃트로 8 — 앞 네 마디는 가볍게, 뒤 네 마디는 인트로 첫머리와 같은 차림(아르페지오만)이 되어 그대로 이어진다.
  crash(ctx, kit, T(56), 0.45);
  bassBars(56, 60, { level: 0.45 });
  pads(56, 60, 0.02);
  for (let bar = 56; bar < 60; bar++) {
    kick(ctx, kit, T(bar), 0.7);
    for (let step = 2; step < 16; step += 4) hat(ctx, kit, T(bar) + step * s16, 0.5);
  }

  // 사이드체인 — 킥마다 베이스·서브는 짧게, 패드·화음은 깊게, 아르페지오는 조금만(흐름이 끊기면 칩튠이 사라진다).
  kit.kicks.sort((x, y) => x - y);
  applyDucking(mix.duckBass.gain, kit.kicks, 0.5, 0.05);
  applyDucking(mix.duckSub.gain, kit.kicks, 0.25, 0.07);
  applyDucking(mix.duckPad.gain, kit.kicks, 0.4, 0.12);
  applyDucking(mix.duckStab.gain, kit.kicks, 0.45, 0.06);
  applyDucking(mix.duckArp.gain, kit.kicks, 0.62, 0.06);
  sched.start();
}

// menuSound.js의 MENU_TRACKS에 그대로 들어가는 곡 정보(3번 곡과 같은 모양).
export const PIXEL_RUSH_TRACK = {
  id: "pixelrush",
  name: "DUELS (PIXEL RUSH)",
  bpm: BPM,
  bars: BARS,
  cycles: 1,
  tail: TAIL_SECONDS,
  compose: composePixelRush,
};
