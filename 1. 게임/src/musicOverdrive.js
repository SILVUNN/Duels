// 메뉴 배경음악 5번째 곡 — "DUELS (OVERDRIVE)"
//
// 사용자 요청 — "노래랑 맵 1개씩 더 추가해줘". 앞의 곡들처럼 외부 음원 없이 Web Audio로 직접 작곡·합성하고,
// menuSound.js가 OfflineAudioContext로 한 번 구워 반복 재생한다. 믹스 도구(잔향 응답 · 포화 곡선 · 보내기 · 마디마다
// 만들기 · 사이드체인)는 3번 곡(musicAfterglow.js)의 것을 그대로 가져다 쓴다.
//
// ── 장르를 앞의 네 곡과 겹치지 않게 ─────────────────────────────────────────
//              1번 DOOM     2번 STANDING    3번 AFTERGLOW     4번 HORIZON      5번 OVERDRIVE
//   장르        신스웨이브     시네마틱         리퀴드 드럼앤베이스   퓨처 베이스        드리프트 폰크
//   템포        132 BPM      96 BPM         174 BPM           150 BPM 하프타임   140 BPM 하프타임
//   조성        E단조         A단조           F단조             D장조            C#단조 프리지안
//   리듬        매 박 킥       1·3박 타이코     투스텝             3-3-2-2-4 스탭    3-3-2 카우벨
//   음색        톱니 리드      합창·금관        FM 피아노          슈퍼소 화음        808 카우벨 · 왜곡 808
//
// ── 드리프트 폰크의 "그 소리"가 실제로 어디서 나오나 ───────────────────────────
//   - 808 카우벨: 실제 TR-808처럼 사각파 둘을 약 1.48배 간격으로 겹쳐 대역 통과 필터에 넣고 포화시킨다. 두 음이
//     배음 관계가 아니라서 쇳소리가 나고, 아래에 삼각파를 조금 깔아 음높이가 들리게 한다. 이 곡의 주인공이다.
//   - 왜곡 808: 사인파 하나를 곡 내내 켜 두고(음 사이가 미끄러지도록) 강한 포화로 짓눌러 배음을 만든다. 음 머리에
//     살짝 높은 음에서 떨어지는 타격감을 주고, 일부 음은 다음 음으로 미끄러진다.
//   - 프리지안: C#에서 반음 위 D(♭2)가 이 장르 특유의 어둡고 위협적인 색이다. 리프의 끝마다 D로 긴장을 만든다.
//   - 멤피스 찬트: 톱니파를 모음 공명대에 통과시켜 낮은 남자 목소리처럼 만들고, 거칠게 포화시켜 90년대 테이프처럼 깎는다.
//   - 바이닐: 깔린 잡음과 튀는 소리가 곡 내내 흐른다. 카우벨만 남는 구간의 빈자리를 메우고 곡을 낡게 만든다.
//
// ── 화성: C#단조 프리지안 ──────────────────────────────────────────────────
//   C#m │ C#m │ A │ E/G#   — 네 마디 고리. 멜로디는 C# · D(♭2) · E · G# · A · B만 쓴다.
//
// ── 곡 구성(64마디, 약 110초) ──────────────────────────────────────────────
//   인트로 8 │ 빌드 4 │ 드롭 A 16 │ 브레이크 8 │ 빌드 4 │ 드롭 B 16 │ 아웃트로 8
//   막힌 리프  │ 스네어  │ 킥 · 808 ·  │ 패드와      │ 다시   │ + 스크리치 리드 │ 필터가 닫히며
//   + 바이닐  │ 롤     │ 열린 리프    │ 긴 808     │ 올라감 │ + 옥타브 카우벨 │ 인트로로 이어진다
//
// 잡음은 시드 고정 난수다 — 몇 번 구워도 샘플 하나까지 같아 menuSound.js가 앞부분과 전체를 이음매 없이 잇는다.

import {
  hz, seededRandom, makeReverbImpulse, saturationCurve, route, sharedPanner, later, createScheduler,
  makeNoise, noiseHit, applyDucking,
} from "./musicAfterglow.js";

const BPM = 140;
const BARS = 64;
const TAIL_SECONDS = 3;
// RMS(150Hz 위)를 앞의 곡들과 맞춘 값 — 구워서 잰다. 마음대로 올리면 곡을 바꿀 때 음량이 튄다.
const MASTER_GAIN = 0.3;

// 네 마디 카우벨 리프 — [16분음표 칸, 음]. 앞머리의 3-3-2가 이 장르의 걸음걸이다.
const RIFF = [
  [0, "C#5"], [3, "C#5"], [6, "D5"], [8, "C#5"], [11, "B4"], [14, "A4"],
  [16, "G#4"], [19, "G#4"], [22, "A4"], [24, "B4"], [27, "C#5"], [30, "D5"],
  [32, "C#5"], [35, "C#5"], [38, "D5"], [40, "E5"], [43, "D5"], [46, "C#5"],
  [48, "B4"], [51, "A4"], [54, "G#4"], [56, "A4"], [58, "G#4"], [60, "E4"], [62, "G#4"],
];
// 네 마디 808 — [칸, 길이(칸), 음, 미끄러져 갈 음].
const BASS = [
  [0, 10, "C#2"], [10, 6, "C#2", "E2"],
  [16, 6, "G#1"], [22, 4, "G#1"], [26, 6, "A1", "C#2"],
  [32, 10, "C#2"], [42, 4, "D2"], [46, 2, "C#2"],
  [48, 8, "A1"], [56, 8, "G#1", "C#2"],
];
// 스크리치 리드 — 드롭 B에서 네 마디씩 되풀이한다.
const LEAD = [
  [0, 14, "C#6"], [14, 2, "D6"], [16, 12, "C#6"], [28, 4, "B5"],
  [32, 8, "E6"], [40, 6, "D6"], [46, 2, "E6"], [48, 10, "C#6"], [58, 6, "G#5"],
];
// 패드 — 네 마디 고리의 화음.
const PAD = [
  [0, 8, ["C#3", "G#3", "E4"]],
  [8, 4, ["A2", "E3", "C#4"]],
  [12, 4, ["G#2", "E3", "B3"]],
];
// 한 마디 찬트 — [칸, 모음, 길이(칸), 음].
const CHANT = [
  [0, "ah", 2, "C#3"], [3, "ah", 2, "C#3"], [6, "oh", 2, "D3"], [8, "ah", 3, "C#3"], [12, "uh", 3, "G#2"],
];
const VOWELS = {
  ah: [[640, 7], [1120, 8], [2450, 9]],
  oh: [[430, 7], [820, 8], [2600, 9]],
  uh: [[520, 7], [1190, 8], [2390, 9]],
};
// 마디별 킥 자리 — 하프타임의 3박(8칸) 클랩을 비켜 간다.
const KICKS = [[0, 10], [0, 6, 10], [0, 10, 13], [0, 6, 10, 14]];

function createMix(ctx, g, random) {
  const master = ctx.createGain();
  const glue = ctx.createDynamicsCompressor();
  glue.threshold.value = -14;
  glue.knee.value = 6;
  glue.ratio.value = 3;
  glue.attack.value = 0.008;
  glue.release.value = 0.18;
  const warmth = ctx.createWaveShaper();
  warmth.curve = saturationCurve(1.5); // 이 장르는 전체가 살짝 찌그러져야 맞다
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
  drums.connect(master);
  const kickBus = ctx.createGain();
  const kickDrive = ctx.createWaveShaper();
  kickDrive.curve = saturationCurve(3.2);
  const kickTrim = ctx.createGain();
  kickTrim.gain.value = 0.72;
  kickBus.connect(kickDrive).connect(kickTrim).connect(drums);

  const bass = ctx.createGain();
  const duckBass = ctx.createGain();
  bass.connect(duckBass).connect(master);

  // 카우벨 — 포화 → 저역 통과(인트로·브레이크에서 막혔다가 드롭에서 활짝 열린다) → 사이드체인.
  const bell = ctx.createGain();
  const bellDrive = ctx.createWaveShaper();
  bellDrive.curve = saturationCurve(2.2);
  const bellHighpass = ctx.createBiquadFilter();
  bellHighpass.type = "highpass";
  bellHighpass.frequency.value = 260;
  const bellFilter = ctx.createBiquadFilter();
  bellFilter.type = "lowpass";
  bellFilter.Q.value = 0.9;
  const duckBell = ctx.createGain();
  bell.connect(bellDrive).connect(bellHighpass).connect(bellFilter).connect(duckBell).connect(master);

  const pad = ctx.createGain();
  const padFilter = ctx.createBiquadFilter();
  padFilter.type = "lowpass";
  padFilter.Q.value = 0.6;
  padFilter.frequency.value = 900;
  const duckPad = ctx.createGain();
  pad.connect(padFilter).connect(duckPad).connect(master);

  // 찬트 — 거칠게 찌그러뜨리고 위아래를 깎아 낡은 테이프처럼 만든다.
  const vox = ctx.createGain();
  const voxDrive = ctx.createWaveShaper();
  voxDrive.curve = saturationCurve(2.8);
  const voxLow = ctx.createBiquadFilter();
  voxLow.type = "highpass";
  voxLow.frequency.value = 220;
  const voxHigh = ctx.createBiquadFilter();
  voxHigh.type = "lowpass";
  voxHigh.frequency.value = 3000;
  vox.connect(voxDrive).connect(voxLow).connect(voxHigh).connect(master);

  const lead = ctx.createGain();
  lead.connect(master);
  const vinyl = ctx.createGain();
  vinyl.connect(master);

  // 잔향 — 2.4초, 300Hz 아래는 보내지 않는다(저역이 뭉개지지 않게).
  const rev = ctx.createGain();
  const revHighpass = ctx.createBiquadFilter();
  revHighpass.type = "highpass";
  revHighpass.frequency.value = 300;
  const convolver = ctx.createConvolver();
  convolver.buffer = makeReverbImpulse(ctx, 2.4, random);
  const revReturn = ctx.createGain();
  revReturn.gain.value = 0.42;
  rev.connect(revHighpass).connect(convolver).connect(revReturn).connect(master);

  // 지연 — 점 8분. 카우벨과 찬트의 꼬리가 리듬 틈을 메운다.
  const del = ctx.createGain();
  const delay = ctx.createDelay(1.5);
  delay.delayTime.value = g.sixteenth * 3;
  const delayTone = ctx.createBiquadFilter();
  delayTone.type = "bandpass";
  delayTone.frequency.value = 1500;
  delayTone.Q.value = 0.5;
  const feedback = ctx.createGain();
  feedback.gain.value = 0.36;
  const delReturn = ctx.createGain();
  delReturn.gain.value = 0.34;
  del.connect(delay).connect(delayTone).connect(delReturn).connect(master);
  delayTone.connect(feedback).connect(delay);

  return {
    master, drums, kickBus, bass, duckBass, bell, bellFilter, duckBell, pad, padFilter, duckPad, vox, lead, vinyl, rev, del,
  };
}

// 808 카우벨 — 머리 설명 참고. 첫 3밀리초가 "캉", 뒤가 짧은 쇳소리 꼬리다.
function cowbell(ctx, kit, when, freq, vel, { pan = 0, rev = 0.12, del = 0.1 } = {}) {
  later(ctx, when, () => {
    const a = ctx.createOscillator();
    const b = ctx.createOscillator();
    const body = ctx.createOscillator();
    a.type = "square";
    b.type = "square";
    body.type = "triangle";
    a.frequency.value = freq;
    b.frequency.value = freq * 1.4845;
    body.frequency.value = freq;
    const tone = ctx.createBiquadFilter();
    tone.type = "bandpass";
    tone.frequency.value = Math.min(3200, freq * 2.1);
    tone.Q.value = 1.1;
    const bodyGain = ctx.createGain();
    bodyGain.gain.value = 0.55;
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(0.0001, when);
    amp.gain.linearRampToValueAtTime(vel, when + 0.0015);
    amp.gain.setTargetAtTime(vel * 0.34, when + 0.002, 0.012);
    amp.gain.setTargetAtTime(0, when + 0.04, 0.085);
    a.connect(tone);
    b.connect(tone);
    body.connect(bodyGain).connect(amp);
    tone.connect(amp);
    route(amp, pan ? sharedPanner(kit.mix.bell, pan) : kit.mix.bell, [[kit.mix.rev, rev], [kit.mix.del, del]]);
    const end = when + 0.42;
    for (const osc of [a, b, body]) {
      osc.start(when);
      osc.stop(end);
    }
  });
}

// 왜곡 808 — 사인파 하나를 곡 내내 켜 두고 음량과 음높이만 움직인다.
function create808(ctx, mix, total) {
  const osc = ctx.createOscillator();
  const env = ctx.createGain();
  env.gain.setValueAtTime(0, 0);
  const drive = ctx.createWaveShaper();
  drive.curve = saturationCurve(4.6);
  const tone = ctx.createBiquadFilter();
  tone.type = "lowpass";
  tone.frequency.value = 1500;
  tone.Q.value = 0.8;
  const trim = ctx.createGain();
  trim.gain.value = 0.36;
  osc.connect(env).connect(drive).connect(tone).connect(trim).connect(mix.bass);
  osc.start(0);
  osc.stop(total);
  return function note(when, dur, freq, level, slideTo) {
    osc.frequency.setValueAtTime(freq * 1.28, when);
    osc.frequency.exponentialRampToValueAtTime(freq, when + 0.035);
    if (slideTo) {
      osc.frequency.setValueAtTime(freq, when + dur * 0.55);
      osc.frequency.exponentialRampToValueAtTime(slideTo, when + dur * 0.96);
    }
    env.gain.setTargetAtTime(level, when, 0.004);
    env.gain.setTargetAtTime(level * 0.6, when + 0.05, dur * 0.7);
    env.gain.setTargetAtTime(0, when + dur - 0.035, 0.012);
  };
}

// 스크리치 리드 — 타이어가 끌리는 소리처럼 높고 거친 톱니 둘. 음 사이를 미끄러지고 긴 음에 떨림이 든다.
function createLead(ctx, mix, from, to) {
  const a = ctx.createOscillator();
  const b = ctx.createOscillator();
  a.type = "sawtooth";
  b.type = "sawtooth";
  a.detune.value = -11;
  b.detune.value = 11;
  const env = ctx.createGain();
  env.gain.setValueAtTime(0, 0);
  const drive = ctx.createWaveShaper();
  drive.curve = saturationCurve(2.6);
  const body = ctx.createBiquadFilter();
  body.type = "bandpass";
  body.frequency.value = 2300;
  body.Q.value = 0.8;
  const trim = ctx.createGain();
  trim.gain.value = 0.32;
  const vibrato = ctx.createOscillator();
  vibrato.frequency.value = 6.1;
  const depth = ctx.createGain();
  depth.gain.value = 22;
  vibrato.connect(depth);
  depth.connect(a.detune);
  depth.connect(b.detune);
  a.connect(env);
  b.connect(env);
  env.connect(drive).connect(body).connect(trim);
  route(trim, mix.lead, [[mix.rev, 0.22], [mix.del, 0.18]]);
  for (const osc of [a, b, vibrato]) {
    osc.start(from);
    osc.stop(to);
  }
  let last = null;
  return function note(when, dur, freq, level) {
    for (const osc of [a, b]) {
      if (last === null) osc.frequency.setValueAtTime(freq, when);
      else {
        osc.frequency.setValueAtTime(last, when);
        osc.frequency.exponentialRampToValueAtTime(freq, when + 0.06);
      }
    }
    last = freq;
    env.gain.setTargetAtTime(level, when, 0.012);
    env.gain.setTargetAtTime(0, when + dur - 0.05, 0.025);
  };
}

function padChord(ctx, kit, when, dur, notes, level) {
  later(ctx, when, () => {
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(0, when);
    amp.gain.linearRampToValueAtTime(level, when + 0.3);
    amp.gain.setValueAtTime(level, when + dur - 0.3);
    amp.gain.linearRampToValueAtTime(0, when + dur + 0.1);
    route(amp, kit.mix.pad, [[kit.mix.rev, 0.3]]);
    const end = when + dur + 0.2;
    for (const note of notes) {
      for (const [cents, pan] of [[-8, -0.45], [8, 0.45]]) {
        const osc = ctx.createOscillator();
        osc.type = "sawtooth";
        osc.frequency.value = hz(note);
        osc.detune.value = cents;
        osc.connect(sharedPanner(amp, pan));
        osc.start(when);
        osc.stop(end);
      }
    }
  });
}

// 멤피스 찬트 — 톱니파(성대)를 모음 공명대 셋에 통과시키고 끝을 조금 떨어뜨린다.
function vox(ctx, kit, when, dur, freq, vowel, level, sends = 0.2) {
  later(ctx, when, () => {
    const osc = ctx.createOscillator();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(freq, when);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.92, when + dur);
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(0, when);
    amp.gain.linearRampToValueAtTime(level, when + 0.012);
    amp.gain.setValueAtTime(level, when + dur * 0.7);
    amp.gain.linearRampToValueAtTime(0, when + dur);
    VOWELS[vowel].forEach(([f, q], i) => {
      const band = ctx.createBiquadFilter();
      band.type = "bandpass";
      band.frequency.value = f;
      band.Q.value = q;
      const gain = ctx.createGain();
      gain.gain.value = [1, 0.62, 0.3][i];
      osc.connect(band).connect(gain).connect(amp);
    });
    route(amp, kit.mix.vox, [[kit.mix.rev, sends], [kit.mix.del, sends * 1.4]]);
    osc.start(when);
    osc.stop(when + dur + 0.02);
  });
}

function kick(ctx, kit, when, vel) {
  later(ctx, when, () => {
    const osc = ctx.createOscillator();
    osc.frequency.setValueAtTime(215, when);
    osc.frequency.exponentialRampToValueAtTime(64, when + 0.05);
    osc.frequency.exponentialRampToValueAtTime(44, when + 0.26);
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(1.0 * vel, when);
    amp.gain.setTargetAtTime(0, when + 0.06, 0.085);
    osc.connect(amp).connect(kit.mix.kickBus);
    osc.start(when);
    osc.stop(when + 0.5);
  });
  noiseHit(ctx, kit, when, 0.012, [["highpass", 3200]], 0.34 * vel, 0.004, kit.mix.drums);
  kit.kicks.push(when);
}

// 클랩 + 스네어 몸통 — 잡음 세 번을 어긋나게 친 뒤 꼬리를 남긴다.
function snare(ctx, kit, when, vel, tail = true) {
  for (const [dt, amount] of [[0, 0.5], [0.009, 0.46], [0.019, 0.58]]) {
    noiseHit(ctx, kit, when + dt, 0.03, [["bandpass", 1700, 1.0], ["highpass", 800]], amount * vel, 0.008, kit.mix.drums);
  }
  if (tail) {
    noiseHit(ctx, kit, when + 0.028, 0.34, [["bandpass", 2300, 0.7]], 0.56 * vel, 0.07, kit.mix.drums, 0, [[kit.mix.rev, 0.18]]);
  }
  later(ctx, when, () => {
    const osc = ctx.createOscillator();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(235, when);
    osc.frequency.exponentialRampToValueAtTime(165, when + 0.09);
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(0.42 * vel, when);
    amp.gain.setTargetAtTime(0, when + 0.01, 0.05);
    osc.connect(amp).connect(kit.mix.drums);
    osc.start(when);
    osc.stop(when + 0.3);
  });
}

function hat(ctx, kit, when, vel, pan = 0) {
  noiseHit(ctx, kit, when, 0.03, [["highpass", 8600]], 0.32 * vel, 0.011, kit.mix.drums, pan);
}
function openHat(ctx, kit, when, vel) {
  noiseHit(ctx, kit, when, 0.24, [["highpass", 7600]], 0.26 * vel, 0.062, kit.mix.drums, 0.14);
}
function crash(ctx, kit, when, vel) {
  noiseHit(ctx, kit, when, 1.8, [["highpass", 3400]], 0.3 * vel, 0.62, kit.mix.drums, 0, [[kit.mix.rev, 0.3]]);
}
// 드롭의 첫 박 — 바닥이 꺼지듯 낮게 떨어지는 울림.
function impact(ctx, kit, when, vel) {
  later(ctx, when, () => {
    const osc = ctx.createOscillator();
    osc.frequency.setValueAtTime(92, when);
    osc.frequency.exponentialRampToValueAtTime(30, when + 0.85);
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(0.62 * vel, when);
    amp.gain.setTargetAtTime(0, when + 0.12, 0.3);
    osc.connect(amp).connect(kit.mix.bass);
    osc.start(when);
    osc.stop(when + 1.6);
  });
}
// 빌드의 잡음 라이저 — 점점 밝아지며 커지다가 드롭 직전에 뚝 끊긴다.
function riser(ctx, kit, from, to, peak) {
  later(ctx, from, () => {
    const src = ctx.createBufferSource();
    src.buffer = kit.noise;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = "highpass";
    f.frequency.setValueAtTime(320, from);
    f.frequency.exponentialRampToValueAtTime(7200, to);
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

// 바이닐 — 곡 내내 깔린 잡음과, 마디마다 몇 번 튀는 소리.
function vinylBed(ctx, kit, total, g) {
  const src = ctx.createBufferSource();
  src.buffer = kit.noise;
  src.loop = true;
  const band = ctx.createBiquadFilter();
  band.type = "bandpass";
  band.frequency.value = 3600;
  band.Q.value = 0.45;
  const amp = ctx.createGain();
  amp.gain.value = 0.0085;
  src.connect(band).connect(amp).connect(kit.mix.vinyl);
  src.start(0);
  src.stop(total);
  for (let bar = 0; bar < BARS; bar++) {
    for (let i = 0; i < 6; i++) {
      const when = (bar + kit.random()) * g.bar;
      const pan = (kit.random() * 2 - 1) * 0.6;
      noiseHit(ctx, kit, when, 0.005, [["highpass", 1900]], 0.035 + kit.random() * 0.07, 0.0016, kit.mix.vinyl, pan);
    }
  }
}

function composeOverdrive(ctx, g) {
  const sched = createScheduler(ctx, g.bar);
  const random = seededRandom(0x0d21f7ed);
  const total = g.bar * BARS + TAIL_SECONDS;
  const mix = createMix(ctx, g, random);
  const kit = { mix, random, noise: makeNoise(ctx, random), kicks: [] };
  const bass = create808(ctx, mix, total);
  const T = (bar) => bar * g.bar;
  const s16 = g.sixteenth;
  const lead = createLead(ctx, mix, T(40), T(56) + 0.4);
  vinylBed(ctx, kit, total, g);

  // 카우벨 필터 — 이 곡의 기승전결은 대부분 이 값 하나가 만든다. 끝은 처음과 같은 값이라 되감겨도 티가 없다.
  const bf = mix.bellFilter.frequency;
  bf.setValueAtTime(1000, 0);
  bf.setValueAtTime(1000, T(4));
  bf.exponentialRampToValueAtTime(1700, T(8));
  bf.exponentialRampToValueAtTime(12000, T(11.75));
  bf.setValueAtTime(15000, T(12));
  bf.setValueAtTime(15000, T(28));
  bf.exponentialRampToValueAtTime(1300, T(28.5));
  bf.setValueAtTime(1300, T(32));
  bf.exponentialRampToValueAtTime(2000, T(36));
  bf.exponentialRampToValueAtTime(15000, T(39.75));
  bf.setValueAtTime(15000, T(56));
  bf.exponentialRampToValueAtTime(1000, T(60));
  // 패드 — 드롭에서는 뒤로 빠져 빈틈만 메우고, 브레이크에서 앞으로 나온다.
  const pf = mix.padFilter.frequency;
  pf.setValueAtTime(600, 0);
  pf.setValueAtTime(600, T(28));
  pf.exponentialRampToValueAtTime(1500, T(32));
  pf.exponentialRampToValueAtTime(2400, T(36));
  pf.setValueAtTime(700, T(40));
  pf.setValueAtTime(700, T(56));
  pf.exponentialRampToValueAtTime(600, T(60));

  // 리프 — until 직전에 끊을 수 있다(드롭 앞의 빈 박자). 음마다 세기와 시작이 조금씩 달라야 기계 같지 않다.
  const riff = (from, to, level, { octave = false, until = T(to), rev = 0.12, del = 0.1 } = {}) => {
    for (let b = from; b < to; b += 4) {
      for (const [step, note] of RIFF) {
        const when = Math.max(0, T(b) + step * s16 + (kit.random() - 0.5) * 0.004);
        if (when >= until || when >= T(to)) continue;
        const accent = step % 8 === 0 ? 1.06 : step % 3 === 0 ? 1 : 0.9;
        const vel = level * accent * (0.94 + kit.random() * 0.12);
        cowbell(ctx, kit, when, hz(note), vel, { rev, del });
        if (octave) {
          cowbell(ctx, kit, when + 0.006, hz(note) * 2, vel * 0.34, { pan: -0.4, rev: 0.2, del: 0.12 });
          cowbell(ctx, kit, when + 0.011, hz(note) * 2.003, vel * 0.3, { pan: 0.4, rev: 0.2, del: 0.12 });
        }
      }
    }
  };
  const bassBars = (from, to, level) => {
    for (let b = from; b < to; b += 4) {
      for (const [step, len, note, slide] of BASS) {
        const when = T(b) + step * s16;
        if (when >= T(to)) continue;
        bass(when, len * s16, hz(note), level, slide ? hz(slide) : null);
      }
    }
  };
  const padBars = (from, to, level) => {
    for (let b = from; b < to; b += 4) {
      for (const [step, len, notes] of PAD) {
        const when = T(b) + step * g.beat;
        if (when >= T(to)) continue;
        padChord(ctx, kit, when, Math.min(len * g.beat, T(to) - when), notes, level);
      }
    }
  };
  const chant = (bar, level, sends) => {
    for (const [step, vowel, len, note] of CHANT) vox(ctx, kit, T(bar) + step * s16, len * s16, hz(note), vowel, level, sends);
  };
  // 드롭 한 마디의 북. i는 드롭 안에서의 마디 번호.
  const dropDrums = (bar, i, { busy = false, light = false } = {}) => {
    const t = T(bar);
    for (const step of KICKS[i % 4]) kick(ctx, kit, t + step * s16, 1);
    snare(ctx, kit, t + 8 * s16, 1);
    if (light) return;
    for (let step = 0; step < 16; step += 2) {
      hat(ctx, kit, t + step * s16, step % 4 === 2 ? 1 : 0.62, 0.1);
      if (busy && step % 4 === 2) hat(ctx, kit, t + (step + 1) * s16, 0.5, -0.1);
    }
    if (i % 2 === 1) openHat(ctx, kit, t + 14 * s16, 1);
    if (i % 4 === 3) { // 마디 끝 트랩 롤
      for (let k = 0; k < 8; k++) hat(ctx, kit, t + (12 + k / 2) * s16, 0.42 + k * 0.08, k % 2 ? -0.16 : 0.16);
    }
    if (i % 8 === 7) { // 여덟 마디마다 스네어 셋으로 넘어간다
      for (const step of [13, 14, 15]) snare(ctx, kit, t + step * s16, 0.5 + (step - 13) * 0.14, false);
    }
  };
  // 빌드 — 스네어가 4분 → 8분 → 16분 → 32분으로 빨라지고, 마지막 반 박은 비운다.
  const buildUp = (bar) => {
    const gap = T(bar + 4) - g.beat / 2;
    riser(ctx, kit, T(bar), gap, 0.085);
    [g.beat, g.beat / 2, s16, s16 / 2].forEach((step, i) => {
      for (let t = T(bar + i); t < T(bar + i + 1) - 1e-6 && t < gap - 1e-6; t += step) {
        const k = (t - T(bar)) / (T(4) - g.beat / 2);
        snare(ctx, kit, t, 0.18 + k * 0.34, false);
      }
    });
    for (const when of [T(bar + 2), T(bar + 3)]) kick(ctx, kit, when, 0.8);
  };
  const dropOpen = (bar) => {
    crash(ctx, kit, T(bar), 1);
    impact(ctx, kit, T(bar), 1);
  };

  // ── 인트로 8 — 막힌 리프와 바이닐, 뒤 네 마디에 낮은 808과 멀리서 들리는 찬트.
  riff(0, 12, 0.4, { until: T(12) - g.beat / 2, rev: 0.16, del: 0.16 });
  padBars(0, 12, 0.03);
  bassBars(4, 8, 0.28);
  for (let bar = 4; bar < 8; bar++) {
    hat(ctx, kit, T(bar) + 2 * g.beat, 0.34);
    if (bar % 2 === 1) chant(bar, 0.1, 0.5);
  }

  // ── 빌드 4.
  buildUp(8);

  // ── 드롭 A 16.
  dropOpen(12);
  riff(12, 28, 0.56);
  bassBars(12, 28, 0.86);
  padBars(12, 28, 0.024);
  for (let bar = 12; bar < 28; bar++) dropDrums(bar, bar - 12);
  for (let bar = 15; bar < 28; bar += 4) chant(bar, 0.2, 0.2);

  // ── 브레이크 8 — 북이 빠지고 패드가 앞으로, 리프는 막히고, 808은 낮게 늘어진다.
  crash(ctx, kit, T(28), 0.6);
  riff(28, 40, 0.34, { until: T(40) - g.beat / 2, rev: 0.34, del: 0.26 });
  padBars(28, 40, 0.07);
  bassBars(28, 36, 0.3);
  for (const bar of [29, 31, 33, 35]) chant(bar, 0.14, 0.55);
  for (let bar = 32; bar < 36; bar++) {
    for (let step = 2; step < 16; step += 4) hat(ctx, kit, T(bar) + step * s16, 0.4);
  }

  // ── 빌드 4.
  buildUp(36);

  // ── 드롭 B 16 — 옥타브 카우벨, 스크리치 리드, 더 빽빽한 하이햇.
  dropOpen(40);
  riff(40, 56, 0.56, { octave: true });
  bassBars(40, 56, 0.9);
  padBars(40, 56, 0.024);
  for (let bar = 40; bar < 56; bar++) dropDrums(bar, bar - 40, { busy: true });
  for (let bar = 43; bar < 56; bar += 4) chant(bar, 0.18, 0.2);
  for (let b = 40; b < 56; b += 4) {
    for (const [step, len, note] of LEAD) lead(T(b) + step * s16, len * s16, hz(note), 0.5);
  }

  // ── 아웃트로 8 — 북이 앞 네 마디에서 사그라들고, 뒤 네 마디는 인트로 첫머리와 같은 차림이 되어 그대로 이어진다.
  crash(ctx, kit, T(56), 0.5);
  riff(56, 64, 0.42, { rev: 0.16, del: 0.16 });
  padBars(56, 64, 0.03);
  bassBars(56, 60, 0.5);
  for (let bar = 56; bar < 60; bar++) dropDrums(bar, bar - 56, { light: true });

  // 사이드체인 — 킥마다 808은 짧게, 패드는 깊게, 카우벨은 조금만 눌린다(리프가 묻히면 곡이 사라진다).
  kit.kicks.sort((x, y) => x - y);
  applyDucking(mix.duckBass.gain, kit.kicks, 0.32, 0.05);
  applyDucking(mix.duckPad.gain, kit.kicks, 0.4, 0.12);
  applyDucking(mix.duckBell.gain, kit.kicks, 0.74, 0.06);
  sched.start();
}

// menuSound.js의 MENU_TRACKS에 그대로 들어가는 곡 정보(3번 곡과 같은 모양).
export const OVERDRIVE_TRACK = {
  id: "overdrive",
  name: "DUELS (OVERDRIVE)",
  bpm: BPM,
  bars: BARS,
  cycles: 1,
  tail: TAIL_SECONDS,
  compose: composeOverdrive,
};
