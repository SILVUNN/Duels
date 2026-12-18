// 무기 소리 — 21개 무기 전부(사용자 요청 — "모든 총에 총 소리를 추가해주고, 이미 있는건 더
// 세련되게 바꿔주고 ... 화염방사기는 불 내뿜는것 처럼, 페인트볼 건은 페인트 발사하는 소리,
// 미니건의 소리, 스프링의 소리 등 다 추가해줘"). 규칙의 원본은 0. 설계/2. 게임 시스템.md
// "무기 소리"다.
//
// 외부 음원을 전혀 쓰지 않고 Web Audio로 직접 합성한다(저작권 방침 그대로).
//
// ── 예전 소리가 "싸게" 들린 이유와 바꾼 것 ───────────────────────────────────────
//   1. **스피커 직결** — 모든 소리를 ctx.destination에 바로 꽂았다. 공간(잔향)도 좌우도 없고,
//      여러 발이 겹치면 깨졌다. 이제 audioBus.js의 공용 경로(잔향·패닝·압축기)를 탄다.
//   2. **세 겹뿐** — 크랙/몸통/꼬리. 실제 총성은 그 밖에 **초고역 순간음**(첫 2ms의 딱),
//      **초저역 압력**(가슴을 치는 쿵), **기계음**(노리쇠·펌프·볼트)이 있다. 기계음이 빠지면
//      "총"이 아니라 "폭죽"으로 들린다. 무기마다 필요한 겹을 골라 쌓는다.
//   3. **발마다 잡음 버퍼를 새로 만들었다** — 연사 무기(미니건 초당 10발)에서 그만큼 메모리를
//      할당했다. 이제 3초짜리 잡음 네 종류(백색·분홍·갈색·타닥)를 한 번만 만들고 **시작 위치만
//      무작위로** 잘라 쓴다. 매번 다른 잡음 구간이라 반복감도 줄어든다.
//   4. **거리** — 멀어지면 음량만 줄였다. 실제로는 고역이 먼저 죽고 잔향 비율이 커진다.
//      opts.distance가 있으면 저역 통과 + 잔향 비율을 함께 바꾼다.
//
//   5. **포화(saturation)** — 실제 총성 녹음은 마이크가 감당 못 할 만큼 커서 늘 살짝
//      찌그러져 있다. 그 찌그러짐이 "힘"으로 들린다. 몸통·크랙을 tanh 곡선(WaveShaper)에
//      통과시켜 큰 순간만 둥글게 눌러 배음을 더한다(사용자 요청 — "소리는 훨씬 더 세련되게").
//   6. **좌우 폭** — 한 줄짜리 잡음은 머리 한가운데서만 난다. 꼬리·크랙 같은 긴 잡음은
//      좌우에 **서로 다른 잡음 구간**을 따로 깔아 넓게 퍼지게 한다.
//   7. **반사음(slapback)** — 밖에서 쏜 총소리는 70~150ms 뒤 주변 벽·지형에서 되돌아온다.
//      잔향(울림)과는 다른, 또렷한 "메아리" 몇 개다. 좌우로 흩어진 짧은 지연 세 개로 만든다.
//
// 지속음(화염방사기의 불꽃, 미니건의 모터)은 발 단위가 아니라 **켜고 끄는** 소리라
// updateWeaponLoops가 따로 맡는다 — main.js가 매 프레임 "지금 쏘고 있나"를 넘긴다.

import { getSharedAudioContext } from "./audioContext.js";
import { createVoice, destinationFor } from "./audioBus.js";

// ── 공용 재료 ─────────────────────────────────────────────────────────────────

// 3초 — 가장 긴 소리(C4 폭발의 웅웅거림 약 1.9초)가 버퍼 끝에서 잘리지 않을 길이.
const NOISE_SECONDS = 3;
let noiseCache = null; // { ctx, white, pink, brown, crackle }

// 잡음 버퍼 네 종류를 한 번만 만든다.
//   white  — 모든 대역이 고르다. 크랙·공기 소리.
//   pink   — 고역이 조금 덜하다. 꼬리·바람.
//   brown  — 저역이 두껍다. 폭발·불꽃의 웅웅거림.
//   crackle — 거의 조용한 바탕에 **드문드문 터지는 딱딱 소리**. 불이 타닥거리는 소리다.
function noiseBuffers(ctx) {
  if (noiseCache && noiseCache.ctx === ctx) return noiseCache;
  const len = Math.ceil(ctx.sampleRate * NOISE_SECONDS);
  const make = (fill) => {
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    fill(buf.getChannelData(0));
    return buf;
  };
  const white = make((d) => { for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; });
  // 분홍 잡음 — Paul Kellet의 근사 필터(널리 쓰이는 공개 공식).
  const pink = make((d) => {
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < d.length; i++) {
      const w = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759;
      b2 = 0.969 * b2 + w * 0.153852; b3 = 0.8665 * b3 + w * 0.3104856;
      b4 = 0.55 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.016898;
      d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11;
      b6 = w * 0.115926;
    }
  });
  // 갈색 잡음 — 백색 잡음을 적분(누적)해 저역을 키운다.
  const brown = make((d) => {
    let last = 0;
    for (let i = 0; i < d.length; i++) {
      last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
      d[i] = last * 3.5;
    }
  });
  // 타닥거림 — 1초에 30번쯤 아주 짧은 펄스가 무작위 크기로 터진다.
  const crackle = make((d) => {
    let i = 0;
    while (i < d.length) {
      i += Math.floor(ctx.sampleRate * (0.008 + Math.random() * 0.055));
      const amp = 0.3 + Math.random() * 0.7;
      const n = Math.floor(ctx.sampleRate * (0.0006 + Math.random() * 0.0018));
      for (let k = 0; k < n && i + k < d.length; k++) d[i + k] = (Math.random() * 2 - 1) * amp * (1 - k / n);
    }
  });
  noiseCache = { ctx, white, pink, brown, crackle };
  return noiseCache;
}

// 자동재생이 풀린 컨텍스트만 돌려준다. 아직이면 풀기만 시도하고 이번 소리는 포기한다 —
// 게임 진입이 화면 클릭(포인터 락)을 거치므로 실전에서는 거의 항상 이미 풀려 있다.
function readyContext() {
  const ctx = getSharedAudioContext();
  if (!ctx) return null;
  if (ctx.state !== "running") {
    ctx.resume();
    return null;
  }
  return ctx;
}

// tanh 포화 곡선 — 작은 소리는 그대로, 큰 순간만 둥글게 눌린다. drive가 클수록 세게.
const shaperCurves = new Map();
function shaperCurve(drive) {
  const key = drive.toFixed(2);
  if (shaperCurves.has(key)) return shaperCurves.get(key);
  const n = 2048;
  const curve = new Float32Array(n);
  const norm = Math.tanh(drive);
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1;
    curve[i] = Math.tanh(drive * x) / norm;
  }
  shaperCurves.set(key, curve);
  return curve;
}

// 반사음 버스 — 컨텍스트마다 한 번만 만든다. [지연(초), 좌우, 저역통과, 크기]. 멀리서
// 되돌아오는 소리일수록 늦고, 고역이 깎이고, 작다.
const SLAP_TAPS = [[0.071, -0.55, 2600, 0.5], [0.104, 0.6, 2100, 0.4], [0.153, -0.15, 1500, 0.26]];
let slapCache = null;
function slapBus(ctx) {
  if (slapCache && slapCache.ctx === ctx) return slapCache.input;
  const input = ctx.createGain();
  const dest = destinationFor(ctx);
  for (const [time, pan, cut, gain] of SLAP_TAPS) {
    const delay = ctx.createDelay(0.5);
    delay.delayTime.value = time;
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = cut;
    const g = ctx.createGain();
    g.gain.value = gain;
    let node = input.connect(delay).connect(lp).connect(g);
    if (ctx.createStereoPanner) {
      const p = ctx.createStereoPanner();
      p.pan.value = pan;
      node = node.connect(p);
    }
    node.connect(dest);
  }
  slapCache = { ctx, input };
  return input;
}

// 지금 만드는 소리의 좌우 폭 — playWeaponFire가 무기마다 정해 두면, 그동안 만들어지는 긴
// 잡음(꼬리·크랙)이 자동으로 좌우로 벌어진다. 소리는 전부 동기적으로 예약되므로 한
// 함수 안에서 켰다 끄면 다른 소리에 새지 않는다.
let currentWidth = 0;

// 소리 하나의 출구. 패닝·잔향·거리를 여기서 한 번에 처리한다.
//   volume   — 전체 크기(0~1)
//   pan      — -1(왼쪽) ~ 1(오른쪽)
//   send     — 잔향으로 보내는 비율(무기마다 다르다: 저격총은 크게, 칼은 작게)
//   distance — 유닛. 주면 멀수록 작아지고, **고역이 먼저 죽고**, 잔향 비율이 커진다.
//   drive    — 포화 세기(0이면 없음). 총은 1.6~2.8, 근접·유틸리티는 0.
//   slap     — 반사음으로 보내는 비율. 멀리서 난 소리일수록 반사음 비중이 커진다.
function output(ctx, { volume = 1, pan = 0, send = 0.18, distance = 0, drive = 0, slap = 0 } = {}) {
  let vol = volume;
  let reverb = send;
  let slapAmount = slap;
  let cutoff = null;
  if (distance > 0) {
    // 10유닛까지는 그대로, 그 밖은 거리에 반비례(아주 멀어도 12%는 남는다).
    vol *= Math.max(0.12, Math.min(1, 10 / Math.max(10, distance)));
    reverb = Math.min(0.85, send + distance / 90);
    slapAmount = Math.min(0.9, slap * (1 + distance / 30));
    cutoff = Math.max(1400, 18000 - distance * 260);
  }
  const voice = createVoice(ctx, { pan, send: reverb });
  const gain = ctx.createGain();
  gain.gain.value = vol;
  let node = gain;
  if (drive > 0) {
    const shaper = ctx.createWaveShaper();
    shaper.curve = shaperCurve(drive);
    shaper.oversample = "2x"; // 찌그러뜨릴 때 생기는 거친 고역(에일리어싱)을 줄인다
    // 포화 곡선은 작은 소리를 drive/tanh(drive)배 키운다 — 그만큼 되돌려 크기는 그대로,
    // 큰 순간만 눌린 효과만 남긴다(살짝 더 크게: 1.15배).
    const makeup = ctx.createGain();
    makeup.gain.value = (Math.tanh(drive) / drive) * 1.15;
    node = node.connect(shaper).connect(makeup);
  }
  if (cutoff) {
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = cutoff;
    lp.Q.value = 0.5;
    node = node.connect(lp);
  }
  node.connect(voice);
  if (slapAmount > 0) {
    const send2 = ctx.createGain();
    send2.gain.value = slapAmount;
    node.connect(send2).connect(slapBus(ctx));
  }
  return gain;
}

// 음량 봉투 — 0에서 attack 동안 peak까지 올렸다가 dur까지 지수로 꺼진다.
function envelope(ctx, param, t, peak, attack, dur) {
  param.setValueAtTime(0.0001, t);
  param.linearRampToValueAtTime(Math.max(0.0002, peak), t + attack);
  param.exponentialRampToValueAtTime(0.0001, t + dur);
}

// 걸러낸 잡음 한 덩어리. sweepTo를 주면 필터 주파수를 그쪽으로 훑는다(불꽃·폭발·바람).
function noiseHit(ctx, dest, t, opts) {
  // 좌우 폭 — 긴 잡음(40ms 이상)은 좌우에 서로 다른 잡음 구간을 따로 깔아 넓힌다.
  const width = opts.width ?? (opts.dur >= 0.04 ? currentWidth : 0);
  if (width > 0 && ctx.createStereoPanner) {
    for (const side of [-1, 1]) {
      const pan = ctx.createStereoPanner();
      pan.pan.value = side * width;
      pan.connect(dest);
      monoNoiseHit(ctx, pan, t, { ...opts, peak: opts.peak * 0.72 });
    }
    return;
  }
  monoNoiseHit(ctx, dest, t, opts);
}

function monoNoiseHit(ctx, dest, t, {
  dur, kind = "white", type = "bandpass", freq = 2000, q = 1, peak = 0.5,
  attack = 0.0015, sweepTo = null, sweepTime = null, rate = 1,
}) {
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffers(ctx)[kind];
  src.playbackRate.value = rate;
  const filter = ctx.createBiquadFilter();
  filter.type = type;
  filter.frequency.setValueAtTime(freq, t);
  if (sweepTo) filter.frequency.exponentialRampToValueAtTime(sweepTo, t + (sweepTime ?? dur));
  filter.Q.value = q;
  const g = ctx.createGain();
  envelope(ctx, g.gain, t, peak, attack, dur);
  src.connect(filter).connect(g).connect(dest);
  // 버퍼 안에서 시작 위치를 무작위로 — 같은 잡음 구간이 반복돼 들리지 않게 한다.
  src.start(t, Math.random() * Math.max(0, NOISE_SECONDS - (dur + 0.05) * rate - 0.01), dur + 0.05);
}

// 오실레이터 한 줄. f1을 주면 glide 비율 동안 그 음으로 미끄러진다(총성의 "쿵"이 내려앉는 것).
function tone(ctx, dest, t, {
  type = "sine", f0, f1 = null, dur, peak = 0.4, attack = 0.002, glide = 0.7, detune = 0,
}) {
  const osc = ctx.createOscillator();
  osc.type = type;
  osc.detune.value = detune;
  osc.frequency.setValueAtTime(f0, t);
  if (f1) osc.frequency.exponentialRampToValueAtTime(f1, t + dur * glide);
  const g = ctx.createGain();
  envelope(ctx, g.gain, t, peak, attack, dur);
  osc.connect(g).connect(dest);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

// 초고역 순간음 — 총성 맨 앞의 "딱". 2~4ms짜리 고역 잡음이 없으면 소리가 뭉툭하다.
function transient(ctx, dest, t, peak = 0.6, freq = 7000) {
  noiseHit(ctx, dest, t, { dur: 0.004, type: "highpass", freq, q: 0.7, peak, attack: 0.0004 });
}

// 기계음 하나 — 금속끼리 부딪히는 짧은 "착". 노리쇠·펌프·볼트·장전 손잡이.
function clack(ctx, dest, t, { freq = 2400, peak = 0.22, dur = 0.022, ring = 0 } = {}) {
  noiseHit(ctx, dest, t, { dur, type: "bandpass", freq, q: 3.2, peak, attack: 0.0006 });
  noiseHit(ctx, dest, t, { dur: dur * 0.5, type: "highpass", freq: freq * 2.2, q: 1, peak: peak * 0.6, attack: 0.0004 });
  // 금속이 잠깐 우는 소리(선택) — 펌프·볼트처럼 큰 부품에만.
  if (ring) tone(ctx, dest, t, { type: "triangle", f0: ring, dur: 0.05, peak: peak * 0.25, attack: 0.001 });
}

// 발마다 살짝 다르게 — 피치 ±n%. 같은 소리가 기계적으로 반복되면 그게 곧 "싼 소리"다.
const jitter = (amount = 0.04) => 1 + (Math.random() - 0.5) * amount;

// ── 무기별 발사음 ─────────────────────────────────────────────────────────────
// 각 함수는 (ctx, dest, t)를 받아 그 자리에 소리를 쌓는다. dest는 output()이 만든 출구다.
// 무기끼리 **피치만 다른 같은 소리**가 되지 않게, 겹의 종류와 필터 성격 자체를 다르게 짰다.

// 돌격소총 — 둥글고 묵직한 "탕". 중역 크랙 + 내려앉는 몸통 + 초저역 압력 + 노리쇠 착.
function assaultRifle(ctx, d, t) {
  const j = jitter();
  transient(ctx, d, t, 0.55);
  noiseHit(ctx, d, t, { dur: 0.05, type: "bandpass", freq: 2400 * j, q: 1.2, peak: 0.55 });
  noiseHit(ctx, d, t, { dur: 0.09, kind: "pink", type: "lowpass", freq: 3200, sweepTo: 700, q: 0.7, peak: 0.32 });
  tone(ctx, d, t, { type: "triangle", f0: 200 * j, f1: 58, dur: 0.075, peak: 0.42 });
  tone(ctx, d, t, { type: "sine", f0: 72, f1: 40, dur: 0.12, peak: 0.36, attack: 0.003 }); // 초저역 압력
  clack(ctx, d, t + 0.028, { freq: 2900, peak: 0.08, dur: 0.016 }); // 노리쇠
}

// 점사소총 — 얇고 쨍한 "탁". 저역을 거의 빼고 고역 크랙 + 금속성 핑.
function burstRifle(ctx, d, t) {
  const j = jitter();
  transient(ctx, d, t, 0.6, 8500);
  noiseHit(ctx, d, t, { dur: 0.03, type: "highpass", freq: 4800 * j, q: 0.9, peak: 0.5 });
  noiseHit(ctx, d, t, { dur: 0.05, type: "bandpass", freq: 3300 * j, q: 2.2, peak: 0.28 });
  tone(ctx, d, t, { type: "square", f0: 280 * j, f1: 150, dur: 0.035, peak: 0.16 });
  tone(ctx, d, t, { type: "sine", f0: 3400 * j, dur: 0.06, peak: 0.08, attack: 0.001 }); // 핑
  tone(ctx, d, t, { type: "sine", f0: 95, f1: 55, dur: 0.07, peak: 0.2 });
  clack(ctx, d, t + 0.02, { freq: 3600, peak: 0.06, dur: 0.012 });
}

// 스나이퍼 — 크게 터지고 **길게 울린다**. 1발당 1.55초를 쉬는 무기라 꼬리를 끌어도
// 다음 발과 겹치지 않는다. 쏜 뒤 0.55초에 **볼트를 당기고 미는 소리**(4동작)가 이어진다 —
// 이게 "저격총"을 저격총답게 만든다.
function sniper(ctx, d, t) {
  const j = jitter(0.03);
  transient(ctx, d, t, 0.8, 6000);
  noiseHit(ctx, d, t, { dur: 0.09, type: "bandpass", freq: 1500 * j, q: 2.0, peak: 0.75 });
  noiseHit(ctx, d, t, { dur: 0.6, kind: "pink", type: "lowpass", freq: 2400, sweepTo: 320, q: 0.6, peak: 0.36, attack: 0.004 });
  tone(ctx, d, t, { type: "sawtooth", f0: 130 * j, f1: 38, dur: 0.18, peak: 0.42 });
  tone(ctx, d, t, { type: "sine", f0: 58, f1: 30, dur: 0.35, peak: 0.55, attack: 0.004 }); // 가슴을 치는 저역
  // 볼트 조작 — 들기(착) · 당기기(스르륵) · 밀기(스르륵) · 잠그기(착).
  const b = t + 0.55;
  clack(ctx, d, b, { freq: 2100, peak: 0.16, ring: 1800 });
  noiseHit(ctx, d, b + 0.07, { dur: 0.09, type: "bandpass", freq: 3800, sweepTo: 2600, q: 2.5, peak: 0.07 });
  noiseHit(ctx, d, b + 0.22, { dur: 0.08, type: "bandpass", freq: 2600, sweepTo: 3800, q: 2.5, peak: 0.07 });
  clack(ctx, d, b + 0.32, { freq: 1700, peak: 0.2, ring: 1400 });
}

// 산탄총 — 넓게 퍼지는 "쾅" + 0.32초 뒤 **펌프 두 번**("척-척"). 펌프 소리가 있어야
// 산탄총으로 읽힌다.
function shotgun(ctx, d, t) {
  const j = jitter(0.03);
  transient(ctx, d, t, 0.75, 5000);
  noiseHit(ctx, d, t, { dur: 0.12, type: "lowpass", freq: 4200 * j, sweepTo: 900, q: 0.6, peak: 0.7 });
  noiseHit(ctx, d, t, { dur: 0.35, kind: "brown", type: "lowpass", freq: 900, sweepTo: 200, q: 0.7, peak: 0.5 });
  tone(ctx, d, t, { type: "triangle", f0: 110 * j, f1: 40, dur: 0.16, peak: 0.5 });
  tone(ctx, d, t, { type: "sine", f0: 55, f1: 32, dur: 0.24, peak: 0.45 });
  clack(ctx, d, t + 0.32, { freq: 1500, peak: 0.2, dur: 0.03, ring: 900 }); // 펌프 당김
  clack(ctx, d, t + 0.46, { freq: 1900, peak: 0.24, dur: 0.03, ring: 1100 }); // 펌프 밂
}

// 미니건 — 한 발은 **짧고 단단하게** 끊는다(초당 10발이라 길면 뭉개진다). 회전 모터
// 소리는 지속음이라 updateWeaponLoops가 따로 낸다 — 둘이 합쳐져 "부우우웅-드르르륵"이 된다.
function minigun(ctx, d, t) {
  const j = jitter(0.08);
  transient(ctx, d, t, 0.4, 7500);
  noiseHit(ctx, d, t, { dur: 0.028, type: "bandpass", freq: 2900 * j, q: 1.4, peak: 0.4 });
  tone(ctx, d, t, { type: "square", f0: 150 * j, f1: 70, dur: 0.03, peak: 0.16 });
  tone(ctx, d, t, { type: "sine", f0: 70, f1: 45, dur: 0.05, peak: 0.22 });
}

// 페인트볼 건 — 화약이 아니라 **압축 공기**다. "푸웁" 하는 공기 분출 + 작은 "퐁" + 호퍼에서
// 다음 알이 굴러 떨어지는 "달각". 총성처럼 들리면 안 된다(장난감 총이다).
function paintballGun(ctx, d, t) {
  const j = jitter(0.08);
  noiseHit(ctx, d, t, { dur: 0.06, kind: "pink", type: "bandpass", freq: 1900 * j, sweepTo: 900, q: 1.1, peak: 0.45, attack: 0.002 }); // 공기
  noiseHit(ctx, d, t, { dur: 0.03, type: "highpass", freq: 5200, q: 0.7, peak: 0.12 }); // 공기 끝 쉿
  tone(ctx, d, t, { type: "sine", f0: 340 * j, f1: 150, dur: 0.05, peak: 0.32, attack: 0.002 }); // 퐁
  // 호퍼 — 알 두세 개가 부딪힌다(플라스틱이라 높고 짧다).
  const n = 2 + Math.floor(Math.random() * 2);
  for (let i = 0; i < n; i++) {
    const at = t + 0.07 + i * (0.025 + Math.random() * 0.02);
    tone(ctx, d, at, { type: "triangle", f0: 1300 + Math.random() * 600, dur: 0.018, peak: 0.05, attack: 0.0008 });
  }
}

// 핸드건 — 작고 빠른 "탕". 고역 크랙 위주 + 슬라이드 착.
function handgun(ctx, d, t) {
  const j = jitter();
  transient(ctx, d, t, 0.6, 7500);
  noiseHit(ctx, d, t, { dur: 0.04, type: "bandpass", freq: 3200 * j, q: 1.1, peak: 0.5 });
  noiseHit(ctx, d, t, { dur: 0.07, kind: "pink", type: "lowpass", freq: 2600, sweepTo: 800, q: 0.7, peak: 0.2 });
  tone(ctx, d, t, { type: "triangle", f0: 240 * j, f1: 95, dur: 0.05, peak: 0.32 });
  clack(ctx, d, t + 0.022, { freq: 3300, peak: 0.07, dur: 0.012 }); // 슬라이드
}

// 더블 핸드건 — 핸드건보다 가볍고, 좌우 손을 번갈아 쏘므로 **좌우로 번갈아** 들린다.
let doubleHandgunSide = 1;
function doubleHandgun(ctx, d, t) {
  const j = jitter(0.06);
  transient(ctx, d, t, 0.5, 8000);
  noiseHit(ctx, d, t, { dur: 0.032, type: "bandpass", freq: 3700 * j, q: 1.2, peak: 0.42 });
  tone(ctx, d, t, { type: "triangle", f0: 290 * j, f1: 120, dur: 0.04, peak: 0.24 });
  clack(ctx, d, t + 0.018, { freq: 3800, peak: 0.05, dur: 0.01 });
}

// 강력 총 — 매그넘 리볼버. 무겁게 터지고 길게 울린 뒤 **실린더가 돌아가는 딸깍**.
function strongGun(ctx, d, t) {
  const j = jitter(0.03);
  transient(ctx, d, t, 0.75, 6000);
  noiseHit(ctx, d, t, { dur: 0.07, type: "bandpass", freq: 1900 * j, q: 1.6, peak: 0.65 });
  noiseHit(ctx, d, t, { dur: 0.32, kind: "pink", type: "lowpass", freq: 2200, sweepTo: 350, q: 0.6, peak: 0.3 });
  tone(ctx, d, t, { type: "sawtooth", f0: 160 * j, f1: 45, dur: 0.12, peak: 0.36 });
  tone(ctx, d, t, { type: "sine", f0: 62, f1: 34, dur: 0.22, peak: 0.46 });
  clack(ctx, d, t + 0.3, { freq: 3100, peak: 0.08, dur: 0.012 }); // 실린더 회전
  clack(ctx, d, t + 0.36, { freq: 2600, peak: 0.1, dur: 0.014 }); // 공이치기
}

// 스프레이 — 4발 점사의 한 발. 0.065초 간격으로 네 번 이어 나서 "따다다닥"이 된다 — 그래서 한 발은 다음 발이 오기
// 전에 끝나는 짧고 마른 "딱"이다(예전 한꺼번에 4발일 때는 크랙 셋을 어긋나게 겹쳐 알갱이가 흩어지는 "파삭"이었다).
function spray(ctx, d, t) {
  const j = jitter(0.06); // 네 발이 똑같이 들리지 않게 발마다 높이를 조금씩 흔든다
  transient(ctx, d, t, 0.5, 6500);
  noiseHit(ctx, d, t, { dur: 0.05, type: "lowpass", freq: 5200 * j, sweepTo: 1600, q: 0.6, peak: 0.46 });
  noiseHit(ctx, d, t, { dur: 0.018, type: "bandpass", freq: 3200 * j, q: 1.4, peak: 0.22 });
  tone(ctx, d, t, { type: "triangle", f0: 180 * j, f1: 70, dur: 0.05, peak: 0.28 });
}

// RPG — 총성이 아니라 **발사관에서 로켓이 튀어 나가는** 소리. 날카로운 크랙을 일부러 빼고
// 둔탁한 "펑" + 후폭풍 + 날아가는 "쉬이익"을 겹친다. 쉬이익이 들려야 피할 수 있다.
// 폭탄 런처 — 압축가스로 밀어내는 둔탁한 "퐁". 로켓과 달리 추진음이 없고, 빈 약실이 식으며 딸깍한다.
function bombLauncher(ctx, d, t) {
  const j = jitter(0.03);
  transient(ctx, d, t, 0.34, 1800);
  tone(ctx, d, t, { type: "sine", f0: 210 * j, f1: 62, dur: 0.2, peak: 0.62, attack: 0.002 });
  tone(ctx, d, t, { type: "triangle", f0: 420 * j, f1: 130, dur: 0.12, peak: 0.2, attack: 0.001 });
  noiseHit(ctx, d, t, { dur: 0.16, kind: "brown", type: "lowpass", freq: 900, sweepTo: 260, q: 0.7, peak: 0.4, attack: 0.002 });
  clack(ctx, d, t + 0.16, { freq: 1500, peak: 0.08, dur: 0.016 });
}

function rpg(ctx, d, t) {
  const j = jitter(0.03);
  transient(ctx, d, t, 0.4, 3800); // 점화 — 추진제가 터지는 첫 순간
  noiseHit(ctx, d, t + 0.01, { dur: 0.38, type: "highpass", freq: 3200, sweepTo: 1100, q: 0.6, peak: 0.2, attack: 0.004 }); // 뒤로 뿜는 후폭풍 "쉬익"
  noiseHit(ctx, d, t, { dur: 0.14, type: "lowpass", freq: 1100 * j, sweepTo: 300, q: 0.8, peak: 0.7, attack: 0.002 });
  noiseHit(ctx, d, t, { dur: 0.25, kind: "brown", type: "lowpass", freq: 600, q: 0.7, peak: 0.5 }); // 후폭풍
  tone(ctx, d, t, { type: "sawtooth", f0: 95 * j, f1: 30, dur: 0.24, peak: 0.45 });
  tone(ctx, d, t, { type: "sine", f0: 48, f1: 28, dur: 0.3, peak: 0.5 });
  // 로켓 모터 — 밴드패스를 올렸다 내리며 멀어지는 쉬이익(도플러 느낌).
  noiseHit(ctx, d, t + 0.02, {
    dur: 0.7, kind: "pink", type: "bandpass", freq: 450, sweepTo: 2000, sweepTime: 0.14, q: 1.4, peak: 0.34, attack: 0.04,
  });
  noiseHit(ctx, d, t + 0.16, { dur: 0.6, kind: "pink", type: "bandpass", freq: 2000, sweepTo: 300, q: 1.4, peak: 0.2, attack: 0.01 });
}

// 활 — 시위가 튕기는 "퉁" + 화살이 공기를 가르는 "슉". 당긴 정도(0~1)에 따라 세진다.
function bow(ctx, d, t, charge = 1) {
  const c = 0.45 + 0.55 * Math.max(0, Math.min(1, charge));
  const j = jitter(0.05);
  tone(ctx, d, t, { type: "triangle", f0: 210 * j, f1: 120, dur: 0.14, peak: 0.34 * c, glide: 0.4 }); // 시위
  tone(ctx, d, t, { type: "sine", f0: 420 * j, f1: 260, dur: 0.09, peak: 0.12 * c });
  noiseHit(ctx, d, t, { dur: 0.012, type: "bandpass", freq: 1200, q: 2, peak: 0.3 * c }); // 손가락에서 놓이는 순간
  noiseHit(ctx, d, t + 0.01, { dur: 0.22, type: "bandpass", freq: 3200, sweepTo: 1200, q: 1.8, peak: 0.16 * c, attack: 0.01 }); // 슉
  // 활대가 떨리는 여운.
  tone(ctx, d, t + 0.02, { type: "sine", f0: 95, dur: 0.25, peak: 0.08 * c, attack: 0.005 });
}

// ── 근접 / 유틸리티 ───────────────────────────────────────────────────────────

// 휘두르는 바람 소리 — 무기 크기에 따라 길이·높이가 다르다.
function swing(ctx, d, t, { freq, to, dur, peak }) {
  noiseHit(ctx, d, t, { dur, kind: "pink", type: "bandpass", freq, sweepTo: to, q: 1.6, peak, attack: dur * 0.3 });
}

function fist(ctx, d, t) {
  swing(ctx, d, t, { freq: 500, to: 1100, dur: 0.14, peak: 0.24 });
}

// 스토퍼(올가미 밧줄) — 머리 위에서 돌리던 올가미를 내던지는 "휙휙휙"(돌 때마다 조금씩 낮아지며 멀어진다) + 손에서 밧줄이 풀려 나가는
// "스르륵". 총소리처럼 크지 않다.
function stopper(ctx, d, t) {
  const j = jitter(0.04);
  for (let i = 0; i < 3; i++) {
    swing(ctx, d, t + i * 0.08, { freq: (760 - i * 130) * j, to: (1600 - i * 260) * j, dur: 0.1, peak: 0.27 - i * 0.06 });
  }
  noiseHit(ctx, d, t + 0.02, { dur: 0.24, kind: "pink", type: "bandpass", freq: 2800, sweepTo: 1300, q: 3, peak: 0.07, attack: 0.03 });
}

function knife(ctx, d, t) {
  swing(ctx, d, t, { freq: 2200, to: 5200, dur: 0.11, peak: 0.22 });
  tone(ctx, d, t + 0.02, { type: "sine", f0: 5200, dur: 0.05, peak: 0.03 }); // 칼날의 쉿
}

// 낫 — 크고 길게 휘두르는 "쉬이익" + 날이 우는 금속음.
function scythe(ctx, d, t) {
  swing(ctx, d, t, { freq: 700, to: 2600, dur: 0.3, peak: 0.3 });
  tone(ctx, d, t + 0.06, { type: "sine", f0: 1760, f1: 1600, dur: 0.35, peak: 0.05, attack: 0.04 });
  tone(ctx, d, t + 0.06, { type: "sine", f0: 2637, f1: 2400, dur: 0.3, peak: 0.03, attack: 0.04 });
}

// 낫 특수기(대쉬) — 몸이 튀어 나가는 굵은 바람.
function scytheDash(ctx, d, t) {
  noiseHit(ctx, d, t, { dur: 0.45, kind: "pink", type: "bandpass", freq: 300, sweepTo: 2400, sweepTime: 0.2, q: 1.2, peak: 0.42, attack: 0.03 });
  tone(ctx, d, t, { type: "sine", f0: 90, f1: 180, dur: 0.25, peak: 0.25 });
}

// 크리스탈 낫의 대쉬 — 눈앞의 결정 장막이 "쨍" 깨지며 박차고 나가는 "쿵", 조각이 "차라락" 쏟아지고, 맑은 화음이 위로 쓸려
// 오르며 결정 날이 끄는 바람이 높게 지나간다. 끝에 유리가 떨며 운다(살짝 어긋난 두 음이 맥놀이를 낸다).
function crystalScytheDash(ctx, d, t) {
  const j = jitter(0.03);
  transient(ctx, d, t, 0.55, 7600);
  noiseHit(ctx, d, t, { dur: 0.16, kind: "crackle", type: "highpass", freq: 3600, q: 0.8, peak: 0.22, attack: 0.001 });
  tone(ctx, d, t, { type: "sine", f0: 120 * j, f1: 46, dur: 0.26, peak: 0.3 });
  noiseHit(ctx, d, t + 0.01, { dur: 0.42, kind: "pink", type: "bandpass", freq: 700, sweepTo: 5200, sweepTime: 0.24, q: 1.3, peak: 0.26, attack: 0.03 });
  [1318.5, 1661.2, 1975.5, 2637, 3322.4, 3951].forEach((f, i) => {
    tone(ctx, d, t + 0.02 + i * 0.028, { type: "sine", f0: f * j, dur: 0.5 - i * 0.04, peak: 0.055, attack: 0.002 });
  });
  for (let i = 0; i < 9; i++) {
    clack(ctx, d, t + 0.05 + i * 0.024 + Math.random() * 0.012, { freq: (3200 + Math.random() * 3600) * j, peak: 0.05 - i * 0.003, dur: 0.006 });
  }
  for (const f of [2637, 2643.5]) tone(ctx, d, t + 0.12, { type: "sine", f0: f, dur: 0.9, peak: 0.035, attack: 0.01 });
}

// 스프링 — 만화처럼 "뾰오옹". 사인파 음높이를 위로 미끄러뜨리면서 **빠르게 떨리게**
// (비브라토가 시간이 갈수록 줄어든다) + 코일이 우는 금속음 + 튀어 오르는 바람.
function spring(ctx, d, t) {
  const osc = ctx.createOscillator();
  osc.type = "sine";
  osc.frequency.setValueAtTime(190, t);
  osc.frequency.exponentialRampToValueAtTime(720, t + 0.38);
  const lfo = ctx.createOscillator();
  lfo.frequency.setValueAtTime(19, t);
  lfo.frequency.linearRampToValueAtTime(9, t + 0.5);
  const lfoDepth = ctx.createGain();
  lfoDepth.gain.setValueAtTime(70, t);
  lfoDepth.gain.exponentialRampToValueAtTime(4, t + 0.5);
  lfo.connect(lfoDepth).connect(osc.frequency);
  const g = ctx.createGain();
  envelope(ctx, g.gain, t, 0.36, 0.006, 0.55);
  osc.connect(g).connect(d);
  osc.start(t); lfo.start(t);
  osc.stop(t + 0.6); lfo.stop(t + 0.6);
  // 코일 — 배음이 정수배가 아닌 금속음(1 : 2.76 : 5.4).
  for (const [ratio, pk] of [[1, 0.08], [2.76, 0.05], [5.4, 0.025]]) {
    tone(ctx, d, t, { type: "sine", f0: 620 * ratio, f1: 600 * ratio, dur: 0.4, peak: pk, attack: 0.001 });
  }
  clack(ctx, d, t, { freq: 1300, peak: 0.16, dur: 0.02 }); // 발판을 차는 순간
  noiseHit(ctx, d, t + 0.02, { dur: 0.3, kind: "pink", type: "bandpass", freq: 400, sweepTo: 1800, q: 1.2, peak: 0.14, attack: 0.05 });
}

// 메디킷 — 붕대를 뜯는 "찌익" + 소독 스프레이 "치익" + 회복을 알리는 따뜻한 두 음.
function medkit(ctx, d, t) {
  for (let i = 0; i < 5; i++) {
    noiseHit(ctx, d, t + i * 0.022, { dur: 0.02, type: "bandpass", freq: 1800 + Math.random() * 1400, q: 2.5, peak: 0.12 });
  }
  noiseHit(ctx, d, t + 0.13, { dur: 0.28, type: "highpass", freq: 4500, q: 0.6, peak: 0.1, attack: 0.02 });
  tone(ctx, d, t + 0.32, { type: "sine", f0: 659.25, dur: 0.35, peak: 0.12, attack: 0.01 }); // E5
  tone(ctx, d, t + 0.42, { type: "sine", f0: 987.77, dur: 0.45, peak: 0.1, attack: 0.01 }); // B5
  tone(ctx, d, t + 0.42, { type: "triangle", f0: 493.88, dur: 0.45, peak: 0.05, attack: 0.02 });
}

// 워혼 — 전투 나팔. 디튠한 톱니파 여러 줄을 **포먼트 필터**(사람 목소리처럼 특정 대역만
// 울리는 필터 두 개)에 통과시키면 금관 소리가 된다. 반음 아래에서 끌어올리며(스쿱) 천천히
// 부풀고, 길게 울린다. 잔향을 많이 보내 "멀리 퍼지는" 느낌을 준다.
function warhorn(ctx, d, t) {
  const formants = [[720, 6, 1], [1180, 7, 0.55], [2600, 8, 0.2]].map(([f, q, g]) => {
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = f;
    bp.Q.value = q;
    const gain = ctx.createGain();
    gain.gain.value = g;
    bp.connect(gain).connect(d);
    return bp;
  });
  const body = ctx.createGain();
  envelope(ctx, body.gain, t, 0.55, 0.28, 1.7);
  for (const bp of formants) body.connect(bp);
  // 밑에 깔리는 몸통(필터 없이) — 포먼트만 남기면 얇다.
  const low = ctx.createBiquadFilter();
  low.type = "lowpass";
  low.frequency.value = 500;
  const lowGain = ctx.createGain();
  lowGain.gain.value = 0.35;
  body.connect(low).connect(lowGain).connect(d);
  for (const [base, det] of [[110, -8], [110, 7], [165, 4], [55, 0]]) {
    const osc = ctx.createOscillator();
    osc.type = "sawtooth";
    osc.detune.value = det;
    osc.frequency.setValueAtTime(base * 0.94, t); // 반음 아래에서
    osc.frequency.exponentialRampToValueAtTime(base, t + 0.22); // 끌어올린다
    // 끝에서 살짝 처진다 — 숨이 다하는 느낌.
    osc.frequency.setValueAtTime(base, t + 1.25);
    osc.frequency.exponentialRampToValueAtTime(base * 0.97, t + 1.7);
    const vib = ctx.createOscillator();
    vib.frequency.value = 5.2;
    const vibDepth = ctx.createGain();
    vibDepth.gain.setValueAtTime(0, t);
    vibDepth.gain.linearRampToValueAtTime(base * 0.012, t + 0.6); // 비브라토는 늦게 들어온다
    vib.connect(vibDepth).connect(osc.frequency);
    osc.connect(body);
    osc.start(t); vib.start(t);
    osc.stop(t + 1.8); vib.stop(t + 1.8);
  }
  noiseHit(ctx, d, t, { dur: 0.3, kind: "pink", type: "bandpass", freq: 1400, q: 2, peak: 0.05, attack: 0.08 }); // 숨소리
}

// 수류탄 안전핀 — 누르는 순간(던지기 준비). 핀이 빠지는 "팅" + 손잡이가 튕기는 "달칵".
function grenadePin(ctx, d, t) {
  tone(ctx, d, t, { type: "sine", f0: 3100, dur: 0.12, peak: 0.07, attack: 0.001 });
  tone(ctx, d, t, { type: "sine", f0: 4650, dur: 0.08, peak: 0.04, attack: 0.001 });
  clack(ctx, d, t + 0.06, { freq: 2600, peak: 0.12, dur: 0.016 });
}

// 던지기 — 팔을 휘두르는 바람.
function throwSwing(ctx, d, t) {
  swing(ctx, d, t, { freq: 600, to: 1600, dur: 0.2, peak: 0.22 });
}

// C4 설치 — 바닥에 "툭" 내려놓고 "삑삑" 무장음.
function c4Place(ctx, d, t) {
  noiseHit(ctx, d, t, { dur: 0.06, type: "lowpass", freq: 900, q: 0.8, peak: 0.3 });
  tone(ctx, d, t, { type: "sine", f0: 120, f1: 70, dur: 0.08, peak: 0.25 });
  tone(ctx, d, t + 0.14, { type: "square", f0: 2093, dur: 0.06, peak: 0.05, attack: 0.002 });
  tone(ctx, d, t + 0.24, { type: "square", f0: 2637, dur: 0.09, peak: 0.05, attack: 0.002 });
}

// 바늘 설치 — 강철판이 면에 "철컥" 붙고, 안쪽 걸쇠가 "딸깍딸깍" 두 번 물린다(바늘이 장전되는 소리).
function needlePlace(ctx, d, t) {
  const j = jitter(0.05);
  noiseHit(ctx, d, t, { dur: 0.05, type: "lowpass", freq: 1400, q: 0.9, peak: 0.26 });
  tone(ctx, d, t, { type: "sine", f0: 210 * j, f1: 120, dur: 0.07, peak: 0.16 });
  clack(ctx, d, t + 0.01, { freq: 3100 * j, peak: 0.14, dur: 0.018, ring: 1900 * j });
  clack(ctx, d, t + 0.11, { freq: 4200 * j, peak: 0.08, dur: 0.012 });
  clack(ctx, d, t + 0.17, { freq: 4600 * j, peak: 0.07, dur: 0.012 });
}

const FIRE_RECIPES = {
  assaultRifle, burstRifle, sniper, shotgun, minigun, paintballGun, handgun, doubleHandgun,
  strongGun, spray, rpg, bombLauncher, bow, fist, knife, scythe, spring, medkit, warhorn, stopper,
  grenade: throwSwing, c4: c4Place, needle: needlePlace,
};

// 스킨의 발사음 — 스탯과 무관한 겉모습이라 FIRE_RECIPES(무기 표, 검사 스크립트가 config.js와 대조한다)와
// 나눠 둔다. 상대에게도 같은 소리로 들린다(위치 보고의 스킨 id로 playEnemyShot이 고른다).
const SKIN_FIRE_RECIPES = {
  // 공허 스토퍼 — 올가미를 내던지는 "휙휙휙"이 한 톤 낮고, 사슬이 손에서 풀려 나가는 "촤르륵" 쇳소리, 공허가 빨려 나가는 낮은 맥놀이.
  voidStopper(ctx, d, t) {
    const j = jitter(0.04);
    for (let i = 0; i < 3; i++) {
      swing(ctx, d, t + i * 0.08, { freq: (540 - i * 90) * j, to: (1200 - i * 190) * j, dur: 0.11, peak: 0.24 - i * 0.05 });
    }
    for (let i = 0; i < 7; i++) clack(ctx, d, t + 0.03 + i * 0.028, { freq: 2300 + (i % 3) * 520, peak: 0.05 - i * 0.004, dur: 0.01 });
    tone(ctx, d, t, { type: "sine", f0: 96 * j, f1: 60, dur: 0.45, peak: 0.15, attack: 0.02 });
    tone(ctx, d, t, { type: "sine", f0: 99.5 * j, f1: 62, dur: 0.45, peak: 0.15, attack: 0.02 });
    noiseHit(ctx, d, t + 0.02, { dur: 0.35, kind: "pink", type: "bandpass", freq: 600, sweepTo: 2600, q: 2, peak: 0.06, attack: 0.05 });
  },
  // 드래곤 스토퍼 — "휙휙휙" 뒤로 불길이 확 번지는 "화르륵"과 타닥거림, 어긋난 두 톱니의 낮은 으르렁.
  dragonStopper(ctx, d, t) {
    const j = jitter(0.04);
    for (let i = 0; i < 3; i++) {
      swing(ctx, d, t + i * 0.08, { freq: (660 - i * 110) * j, to: (1450 - i * 240) * j, dur: 0.1, peak: 0.25 - i * 0.06 });
    }
    noiseHit(ctx, d, t, { dur: 0.42, kind: "brown", type: "lowpass", freq: 1300, sweepTo: 380, q: 0.7, peak: 0.28, attack: 0.02 });
    noiseHit(ctx, d, t + 0.02, { dur: 0.45, kind: "crackle", type: "bandpass", freq: 2000, q: 0.8, peak: 0.15, attack: 0.03 });
    tone(ctx, d, t + 0.05, { type: "sawtooth", f0: 92 * j, f1: 70, dur: 0.38, peak: 0.09, attack: 0.04 });
    tone(ctx, d, t + 0.05, { type: "sawtooth", f0: 97 * j, f1: 66, dur: 0.38, peak: 0.09, attack: 0.04 });
  },
  // 레트로 강력총 — 흑색화약의 둥글고 큰 "탕" 뒤로 탄이 튕겨 나가는 서부극의 "피유웅", 공이치기를 젖히는 소리.
  retroStrongGun(ctx, d, t) {
    const j = jitter(0.03);
    transient(ctx, d, t, 0.6, 4200);
    noiseHit(ctx, d, t, { dur: 0.1, type: "bandpass", freq: 1300 * j, q: 1.2, peak: 0.6 });
    noiseHit(ctx, d, t, { dur: 0.5, kind: "pink", type: "lowpass", freq: 1500, sweepTo: 240, q: 0.6, peak: 0.34 });
    tone(ctx, d, t, { type: "sine", f0: 78 * j, f1: 36, dur: 0.3, peak: 0.5 });
    tone(ctx, d, t + 0.09, { type: "sine", f0: 3400 * j, f1: 1250, dur: 0.46, peak: 0.06, attack: 0.02, glide: 0.7 });
    clack(ctx, d, t + 0.3, { freq: 2300, peak: 0.1, dur: 0.016 });
    clack(ctx, d, t + 0.37, { freq: 3300, peak: 0.08, dur: 0.012 });
  },
  // 대포 발사기 — 도화선이 치익 타는 소리에 이어 땅이 울리는 "쾅", 쇠 포신의 울림, 포가 바퀴가 물러나는 덜컹.
  cannonLauncher(ctx, d, t) {
    const j = jitter(0.03);
    noiseHit(ctx, d, t, { dur: 0.05, type: "highpass", freq: 4200, q: 0.7, peak: 0.16 });
    transient(ctx, d, t + 0.015, 0.7, 2600);
    noiseHit(ctx, d, t + 0.015, { dur: 0.62, kind: "brown", type: "lowpass", freq: 900 * j, sweepTo: 120, q: 0.7, peak: 0.92 });
    noiseHit(ctx, d, t + 0.015, { dur: 0.8, kind: "pink", type: "lowpass", freq: 2000, sweepTo: 280, q: 0.6, peak: 0.3 });
    tone(ctx, d, t + 0.015, { type: "sine", f0: 70 * j, f1: 24, dur: 0.62, peak: 0.78 });
    tone(ctx, d, t + 0.015, { type: "triangle", f0: 180, f1: 50, dur: 0.2, peak: 0.36 });
    tone(ctx, d, t + 0.03, { type: "triangle", f0: 640 * j, f1: 610, dur: 0.5, peak: 0.04, attack: 0.002 });
    [0.2, 0.27, 0.36].forEach((at, i) => clack(ctx, d, t + at, { freq: 620 - i * 60, peak: 0.1 - i * 0.02, dur: 0.03 }));
  },
  // 공허 런처 — 맥놀이하는 낮은 두 음 위로 공기가 빨려 나가는 "부우웅".
  // 월식 런처(달빛 뽑기 레전드) — 깊게 울리는 발사음 아래로, 해를 가린 달처럼 소리가 한순간 먹먹해졌다가(낮은 울림) 가장자리에서
  // 맑은 빛 한 점이 "칭" 하고 튄다(다이아몬드 반지).
  eclipseLauncher(ctx, d, t) {
    const j = jitter(0.03);
    transient(ctx, d, t, 0.34, 2600);
    noiseHit(ctx, d, t + 0.01, { dur: 0.4, kind: "pink", type: "bandpass", freq: 900, sweepTo: 4600, q: 1.4, peak: 0.08, attack: 0.03 }); // 코로나가 번지는 숨
    for (const [f, peak] of [[1318.5, 0.04], [1975.5, 0.03], [2637, 0.022]]) tone(ctx, d, t + 0.05, { type: "sine", f0: f * j, dur: 0.7, peak, attack: 0.01 });
    tone(ctx, d, t, { type: "sine", f0: 70, f1: 28, dur: 0.75, peak: 0.55 });
    tone(ctx, d, t, { type: "sawtooth", f0: 170 * j, f1: 40, dur: 0.45, peak: 0.22 });
    noiseHit(ctx, d, t, { dur: 0.55, kind: "brown", type: "lowpass", freq: 700, sweepTo: 140, q: 0.8, peak: 0.42 });
    tone(ctx, d, t + 0.02, { type: "sine", f0: 207.7, dur: 0.7, peak: 0.12, attack: 0.04 });
    tone(ctx, d, t + 0.02, { type: "sine", f0: 211, dur: 0.7, peak: 0.12, attack: 0.04 });
    tone(ctx, d, t + 0.12, { type: "sine", f0: 3951 * j, dur: 0.5, peak: 0.05, attack: 0.002 });
    tone(ctx, d, t + 0.12, { type: "sine", f0: 5274 * j, dur: 0.35, peak: 0.03, attack: 0.002 });
  },
  voidLauncher(ctx, d, t) {
    const j = jitter(0.03);
    transient(ctx, d, t, 0.32, 2400);
    tone(ctx, d, t, { type: "sawtooth", f0: 190 * j, f1: 42, dur: 0.5, peak: 0.28 });
    tone(ctx, d, t, { type: "sine", f0: 62, f1: 26, dur: 0.7, peak: 0.56 });
    tone(ctx, d, t, { type: "sine", f0: 97, dur: 0.6, peak: 0.16, attack: 0.03 });
    tone(ctx, d, t, { type: "sine", f0: 103, dur: 0.6, peak: 0.16, attack: 0.03 });
    tone(ctx, d, t + 0.02, { type: "sine", f0: 1500 * j, f1: 240, dur: 0.48, peak: 0.1 });
    noiseHit(ctx, d, t, { dur: 0.6, kind: "brown", type: "lowpass", freq: 620, sweepTo: 150, q: 0.8, peak: 0.42 });
  },
  // 물총 — 좁은 구멍으로 물이 뿜기는 "쮹".
  dualWaterGun(ctx, d, t) {
    noiseHit(ctx, d, t, { dur: 0.1, kind: "pink", type: "bandpass", freq: 2400, sweepTo: 900, q: 2.4, peak: 0.34, attack: 0.002 });
    tone(ctx, d, t, { type: "sine", f0: 620 * jitter(0.1), f1: 1050, dur: 0.07, peak: 0.1 });
  },
  // 에너지 피스톨 — 높은음에서 떨어지는 "피융".
  dualEnergyPistol(ctx, d, t) {
    tone(ctx, d, t, { type: "sawtooth", f0: 2300 * jitter(0.06), f1: 320, dur: 0.14, peak: 0.17, attack: 0.001 });
    tone(ctx, d, t, { type: "sine", f0: 1180, f1: 210, dur: 0.17, peak: 0.24, attack: 0.001 });
    noiseHit(ctx, d, t, { dur: 0.05, kind: "pink", type: "highpass", freq: 3200, peak: 0.12, attack: 0.001 });
  },
  // 계산기 — 버튼 누르는 "삑 삑 삐빅".
  calculator(ctx, d, t) {
    [0, 0.1, 0.2, 0.26].forEach((at, i) => {
      tone(ctx, d, t + at, { type: "square", f0: i === 3 ? 2600 : 2100, dur: 0.05, peak: 0.07, attack: 0.002 });
    });
  },
  // 컴퓨터 — 자판을 빠르게 두드리고, 엔터를 "탁" 친 뒤 확인음이 두 번 맑게 울린다(화면의 0.9초와 맞춘다).
  computerMedkit(ctx, d, t) {
    [0, 0.07, 0.12, 0.2, 0.26, 0.33, 0.41, 0.47].forEach((at) => {
      clack(ctx, d, t + at, { freq: 1800 + Math.random() * 900, peak: 0.085, dur: 0.012 });
    });
    clack(ctx, d, t + 0.72, { freq: 1300, peak: 0.17, dur: 0.018 });
    tone(ctx, d, t + 0.74, { type: "sine", f0: 150, f1: 90, dur: 0.05, peak: 0.1 });
    tone(ctx, d, t + 0.8, { type: "triangle", f0: 659.25, dur: 0.16, peak: 0.1, attack: 0.002 });
    tone(ctx, d, t + 0.92, { type: "triangle", f0: 987.77, dur: 0.34, peak: 0.1, attack: 0.002 });
  },
  // 미야옹 — 털을 쓸어 주는 소리, 그르렁, 끝에 기분 좋은 "미야옹"(화면의 한 번 쓰다듬기 1.5초와 맞춘다).
  meowMedkit(ctx, d, t) {
    noiseHit(ctx, d, t + 0.2, { dur: 0.6, kind: "pink", type: "bandpass", freq: 2100, sweepTo: 1200, q: 0.8, peak: 0.05, attack: 0.16 });
    catPurr(ctx, d, t + 0.1, 1.2, 0.3);
    catMeow(ctx, d, t + 0.86, { k: jitter(0.05), peak: 0.24, len: 0.62 });
  },
  // 공허 메디킷 — 공허가 빨려 드는 숨 뒤로, 구슬이 터지는 순간(0.3초, 모형의 BURST와 맞춘다) 낮은 "쿵"과 맑은 화음.
  voidMedkit(ctx, d, t) {
    noiseHit(ctx, d, t, { dur: 0.3, kind: "pink", type: "bandpass", freq: 500, sweepTo: 2800, q: 1.4, peak: 0.14, attack: 0.2 });
    tone(ctx, d, t, { type: "sine", f0: 90, f1: 260, dur: 0.3, peak: 0.12, attack: 0.12 });
    const hit = t + 0.3;
    transient(ctx, d, hit, 0.22, 2600);
    tone(ctx, d, hit, { type: "sine", f0: 150, f1: 48, dur: 0.42, peak: 0.3 });
    [440, 659.25, 880, 1318.5].forEach((f, i) => {
      tone(ctx, d, hit + i * 0.03, { type: "triangle", f0: f, dur: 0.75, peak: 0.055, attack: 0.004 });
    });
    tone(ctx, d, hit + 0.05, { type: "sine", f0: 2637, dur: 0.9, peak: 0.022, attack: 0.01 });
  },
  // 스피커폰 — 찢어지는 스피커 위로 올라갔다 내려오는 사이렌.
  speakerphone(ctx, d, t) {
    const band = ctx.createBiquadFilter();
    band.type = "bandpass";
    band.frequency.value = 1500;
    band.Q.value = 0.9;
    band.connect(d);
    tone(ctx, d, t, { type: "sine", f0: 3100, f1: 2500, dur: 0.1, peak: 0.08, attack: 0.002 }); // 하울링
    tone(ctx, band, t + 0.02, { type: "square", f0: 620, f1: 1320, dur: 0.42, peak: 0.42, attack: 0.02 });
    tone(ctx, band, t + 0.44, { type: "square", f0: 1320, f1: 620, dur: 0.42, peak: 0.42, attack: 0.01 });
    noiseHit(ctx, d, t, { dur: 0.86, kind: "pink", type: "bandpass", freq: 2200, q: 0.8, peak: 0.05, attack: 0.02 });
  },
  // 에너지 드링크 — 따개가 "칙" 따지고 탄산이 치익거린다. 꿀꺽 세 번 뒤에 힘이 차오르는 소리가 올라간다(1.2초).
  energyDrink(ctx, d, t) {
    clack(ctx, d, t, { freq: 2600, peak: 0.16, dur: 0.012 });
    noiseHit(ctx, d, t, { dur: 0.14, kind: "pink", type: "highpass", freq: 3600, peak: 0.32, attack: 0.001 });
    noiseHit(ctx, d, t + 0.04, { dur: 0.75, type: "highpass", freq: 5600, sweepTo: 7800, q: 0.7, peak: 0.07, attack: 0.02 });
    for (const at of [0.5, 0.67, 0.84]) {
      tone(ctx, d, t + at, { type: "sine", f0: 150, f1: 400, dur: 0.11, peak: 0.26, attack: 0.012 });
      noiseHit(ctx, d, t + at, { dur: 0.08, kind: "brown", type: "lowpass", freq: 900, peak: 0.14, attack: 0.006 });
    }
    tone(ctx, d, t + 0.98, { type: "sawtooth", f0: 220, f1: 880, dur: 0.3, peak: 0.075, attack: 0.03 });
    tone(ctx, d, t + 1.0, { type: "square", f0: 440, f1: 1320, dur: 0.26, peak: 0.04, attack: 0.03 });
  },
  // 뿔 — 금속 나팔보다 낮고 숨결이 섞인 "부우우우".
  beastHorn(ctx, d, t) {
    const low = ctx.createBiquadFilter();
    low.type = "lowpass";
    low.frequency.value = 620;
    low.Q.value = 1.4;
    low.connect(d);
    for (const [f0, f1, peak] of [[72, 82, 0.5], [108, 123, 0.34], [146, 164, 0.16]]) {
      tone(ctx, low, t, { type: "sawtooth", f0, f1, dur: 1.5, peak, attack: 0.24 });
    }
    noiseHit(ctx, d, t, { dur: 1.4, kind: "brown", type: "bandpass", freq: 520, q: 0.9, peak: 0.2, attack: 0.2 });
  },
  // 픽셀 스나이퍼 — 옛날 게임기의 사각파 "퓨웅" + 지직거리는 잡음.
  pixelSniper(ctx, d, t) {
    tone(ctx, d, t, { type: "square", f0: 1900 * jitter(0.04), f1: 110, dur: 0.24, peak: 0.26, attack: 0.001 });
    tone(ctx, d, t + 0.03, { type: "square", f0: 950, f1: 55, dur: 0.3, peak: 0.2, attack: 0.001 });
    noiseHit(ctx, d, t, { dur: 0.08, kind: "crackle", type: "highpass", freq: 1200, peak: 0.34, attack: 0.001 });
  },
  // 레트로 스나이퍼 — 흑색화약 장총의 묵직한 "타앙"이 멀리 울려 퍼지고, 쇠 노리쇠를 들어 당겼다 밀어 잠근다.
  retroSniper(ctx, d, t) {
    const j = jitter(0.03);
    transient(ctx, d, t, 0.7, 3800);
    noiseHit(ctx, d, t, { dur: 0.12, type: "bandpass", freq: 1100 * j, q: 1.3, peak: 0.7 });
    noiseHit(ctx, d, t, { dur: 0.8, kind: "pink", type: "lowpass", freq: 1500, sweepTo: 200, q: 0.6, peak: 0.36 });
    tone(ctx, d, t, { type: "sine", f0: 70 * j, f1: 30, dur: 0.42, peak: 0.6, attack: 0.004 });
    const b = t + 0.55;
    clack(ctx, d, b, { freq: 1700, peak: 0.16, ring: 1300 });
    noiseHit(ctx, d, b + 0.07, { dur: 0.1, type: "bandpass", freq: 3000, sweepTo: 2100, q: 2.2, peak: 0.08 });
    noiseHit(ctx, d, b + 0.23, { dur: 0.09, type: "bandpass", freq: 2100, sweepTo: 3000, q: 2.2, peak: 0.08 });
    clack(ctx, d, b + 0.34, { freq: 1400, peak: 0.22, ring: 1100 });
  },
  // 에너지 스나이퍼 — 전자기 포의 찢어지는 "쮸웅" 뒤로, 코일이 다시 차며 음이 높아진다(다음 발까지 1.5초).
  energySniper(ctx, d, t) {
    const j = jitter(0.03);
    transient(ctx, d, t, 0.6, 5200);
    tone(ctx, d, t, { type: "sawtooth", f0: 3600 * j, f1: 240, dur: 0.26, peak: 0.24, attack: 0.001 });
    tone(ctx, d, t, { type: "sine", f0: 1500, f1: 110, dur: 0.34, peak: 0.34, attack: 0.001 });
    tone(ctx, d, t, { type: "sine", f0: 150 * j, f1: 36, dur: 0.42, peak: 0.5, attack: 0.002 });
    noiseHit(ctx, d, t, { dur: 0.22, kind: "crackle", type: "highpass", freq: 2600, peak: 0.26, attack: 0.001 });
    tone(ctx, d, t + 0.45, { type: "sine", f0: 300, f1: 2100, dur: 1, peak: 0.026, attack: 0.3 });
    tone(ctx, d, t + 0.45, { type: "triangle", f0: 150, f1: 1050, dur: 1, peak: 0.018, attack: 0.3 });
  },
  // 공허 폭탄 런처 — "퐁" 소리가 공허로 빨려 들며 낮게 맥놀이한다.
  voidBombLauncher(ctx, d, t) {
    const j = jitter(0.03);
    transient(ctx, d, t, 0.3, 2000);
    tone(ctx, d, t, { type: "sine", f0: 230 * j, f1: 48, dur: 0.3, peak: 0.56, attack: 0.002 });
    tone(ctx, d, t, { type: "sine", f0: 82, dur: 0.4, peak: 0.14, attack: 0.02 });
    tone(ctx, d, t, { type: "sine", f0: 87, dur: 0.4, peak: 0.14, attack: 0.02 });
    noiseHit(ctx, d, t, { dur: 0.26, kind: "pink", type: "bandpass", freq: 2200, sweepTo: 320, q: 1.1, peak: 0.14, attack: 0.004 });
  },
  // 에너지 런처 — 코일이 쓸어 올리는 "지잉"에 플라스마가 나가는 "푸웅", 전기 지직임, 뒤이어 코일이 다시 차오르는 낮은 울림.
  energyLauncher(ctx, d, t) {
    const j = jitter(0.03);
    transient(ctx, d, t, 0.4, 4200);
    tone(ctx, d, t, { type: "sawtooth", f0: 420 * j, f1: 1900, dur: 0.08, peak: 0.12, attack: 0.002 });
    tone(ctx, d, t + 0.03, { type: "sine", f0: 260 * j, f1: 50, dur: 0.32, peak: 0.55, attack: 0.002 });
    tone(ctx, d, t + 0.03, { type: "triangle", f0: 1300, f1: 180, dur: 0.22, peak: 0.12, attack: 0.002 });
    noiseHit(ctx, d, t + 0.02, { dur: 0.2, kind: "crackle", type: "highpass", freq: 2800, peak: 0.18, attack: 0.002 });
    tone(ctx, d, t + 0.35, { type: "sine", f0: 220, f1: 1300, dur: 0.6, peak: 0.022, attack: 0.25 });
  },
  // 픽셀 런처 — 옛날 게임의 "뽁" 하고 떨어지는 사각파.
  pixelLauncher(ctx, d, t) {
    tone(ctx, d, t, { type: "square", f0: 520 * jitter(0.03), f1: 110, dur: 0.16, peak: 0.24, attack: 0.001 });
    tone(ctx, d, t + 0.02, { type: "square", f0: 140, f1: 60, dur: 0.2, peak: 0.2, attack: 0.001 });
    noiseHit(ctx, d, t, { dur: 0.1, kind: "crackle", type: "lowpass", freq: 2000, peak: 0.26, attack: 0.001 });
  },
  // 픽셀 페인트볼 건 — 압축 공기의 "퐁"을 사각파로 찍었다. 위로 튀는 음에 낮은 "뽁"이 받친다.
  pixelPaintball(ctx, d, t) {
    tone(ctx, d, t, { type: "square", f0: 340 * jitter(0.04), f1: 780, dur: 0.07, peak: 0.16, attack: 0.001 });
    tone(ctx, d, t + 0.01, { type: "square", f0: 190, f1: 92, dur: 0.1, peak: 0.2, attack: 0.001 });
    noiseHit(ctx, d, t, { dur: 0.08, kind: "pink", type: "bandpass", freq: 1500, q: 0.9, peak: 0.2, attack: 0.001 });
  },
  // 레트로 폭탄 런처 — 흑색화약이 "펑" 하고 터지고, 굵은 포신이 낮게 울린다.
  retroBombLauncher(ctx, d, t) {
    transient(ctx, d, t, 0.5, 2400);
    tone(ctx, d, t, { type: "sine", f0: 190 * jitter(0.03), f1: 42, dur: 0.38, peak: 0.6, attack: 0.002 });
    noiseHit(ctx, d, t, { dur: 0.4, kind: "brown", type: "lowpass", freq: 1500, sweepTo: 260, q: 0.7, peak: 0.42, attack: 0.002 });
    noiseHit(ctx, d, t + 0.02, { dur: 0.32, kind: "crackle", type: "bandpass", freq: 1900, q: 0.8, peak: 0.16, attack: 0.004 });
  },
  // 오로라 점사소총 — 총성이 얼음처럼 맑게 끊기고, 높은 음이 짧게 맴돈다.
  auroraBurstRifle(ctx, d, t) {
    const j = jitter(0.03);
    transient(ctx, d, t, 0.5, 4200);
    tone(ctx, d, t, { type: "triangle", f0: 780 * j, f1: 190, dur: 0.1, peak: 0.28, attack: 0.001 });
    tone(ctx, d, t, { type: "sine", f0: 200 * j, f1: 74, dur: 0.12, peak: 0.34, attack: 0.001 });
    noiseHit(ctx, d, t, { dur: 0.08, type: "highpass", freq: 3200, q: 0.8, peak: 0.2, attack: 0.001 });
    tone(ctx, d, t + 0.01, { type: "sine", f0: 3136 * j, f1: 2793, dur: 0.14, peak: 0.04, attack: 0.002 });
    tone(ctx, d, t + 0.01, { type: "sine", f0: 4186 * j, f1: 3951, dur: 0.1, peak: 0.022, attack: 0.002 });
  },
  // 코인 런처 — 사각파 세 음이 튀어 오르고, 포신이 낮게 "뽕" 하고 떨어진다.
  pixelBombLauncher(ctx, d, t) {
    [523.25, 783.99, 1046.5].forEach((f, i) => {
      tone(ctx, d, t + i * 0.028, { type: "square", f0: f, dur: 0.05, peak: 0.11, attack: 0.001 });
    });
    tone(ctx, d, t, { type: "square", f0: 310 * jitter(0.03), f1: 62, dur: 0.26, peak: 0.24, attack: 0.001 });
    tone(ctx, d, t, { type: "triangle", f0: 130, f1: 44, dur: 0.3, peak: 0.42, attack: 0.002 });
    noiseHit(ctx, d, t, { dur: 0.12, kind: "crackle", type: "lowpass", freq: 2600, peak: 0.26, attack: 0.001 });
  },
  // 드래곤 스나이퍼 — 묵직한 총성에 불길이 쏟아지고, 두 음이 어긋나 떠는 낮은 으르렁거림이 꼬리를 남긴다.
  dragonSniper(ctx, d, t) {
    const j = jitter(0.03);
    transient(ctx, d, t, 0.8, 3000);
    tone(ctx, d, t, { type: "sine", f0: 170 * j, f1: 34, dur: 0.5, peak: 0.6, attack: 0.002 });
    tone(ctx, d, t, { type: "sawtooth", f0: 420 * j, f1: 70, dur: 0.32, peak: 0.2, attack: 0.002 });
    noiseHit(ctx, d, t, { dur: 0.5, kind: "brown", type: "lowpass", freq: 1500, sweepTo: 300, q: 0.7, peak: 0.42, attack: 0.002 });
    noiseHit(ctx, d, t + 0.03, { dur: 0.6, kind: "crackle", type: "bandpass", freq: 1900, q: 0.8, peak: 0.22, attack: 0.02 });
    tone(ctx, d, t + 0.08, { type: "sawtooth", f0: 118, f1: 62, dur: 0.5, peak: 0.1, attack: 0.04 });
    tone(ctx, d, t + 0.08, { type: "sawtooth", f0: 124, f1: 58, dur: 0.5, peak: 0.1, attack: 0.04 });
  },
  // 얼티밋 스나이퍼 — 묵직한 대포 같은 "쿵" 위로 빛이 갈라지는 날카로운 "칭"과, 높은 곳에서 아래로 쏟아지는 일곱 음의 유리 화음
  // (분광 — 빛이 무지개로 갈라지는 소리)이 흩어지고, 맑은 반짝임과 낮은 울림이 꼬리를 남긴다. 드래곤의 포효 · 에너지의 전기와 다르다.
  ultimateSniper(ctx, d, t) {
    const j = jitter(0.025);
    transient(ctx, d, t, 0.85, 3600);
    tone(ctx, d, t, { type: "sine", f0: 165 * j, f1: 34, dur: 0.58, peak: 0.62, attack: 0.002 });
    noiseHit(ctx, d, t, { dur: 0.07, type: "highpass", freq: 3000, q: 0.8, peak: 0.3, attack: 0.001 });
    noiseHit(ctx, d, t, { dur: 0.42, kind: "brown", type: "lowpass", freq: 1300, sweepTo: 260, q: 0.7, peak: 0.3, attack: 0.002 });
    tone(ctx, d, t, { type: "sawtooth", f0: 2200 * j, f1: 260, dur: 0.12, peak: 0.07, attack: 0.001 });
    tone(ctx, d, t + 0.004, { type: "sine", f0: 5274 * j, f1: 5200, dur: 0.18, peak: 0.05, attack: 0.001 });
    [4186, 3520, 3136, 2637, 2349, 2093, 1760].forEach((f, i) => {
      tone(ctx, d, t + 0.012 + i * 0.013, { type: "sine", f0: f * j, dur: 0.55 - i * 0.04, peak: 0.038, attack: 0.002 });
    });
    noiseHit(ctx, d, t + 0.03, { dur: 0.55, kind: "pink", type: "bandpass", freq: 5200, sweepTo: 9000, q: 1.2, peak: 0.05, attack: 0.05 });
    tone(ctx, d, t + 0.02, { type: "sine", f0: 82.4, dur: 0.9, peak: 0.11, attack: 0.01 });
    tone(ctx, d, t + 0.02, { type: "sine", f0: 83.1, dur: 0.9, peak: 0.08, attack: 0.01 });
  },
  // 사이버 미니건 — 레이저처럼 내리꽂는 짧은 "피융"에 전기가 튄다. 돌아가는 소리는 전용 지속음(startCyberMinigun)이 낸다.
  cyberMinigun(ctx, d, t) {
    const j = jitter(0.1);
    transient(ctx, d, t, 0.28, 6800);
    tone(ctx, d, t, { type: "sawtooth", f0: 2600 * j, f1: 520, dur: 0.05, peak: 0.13, attack: 0.001 });
    tone(ctx, d, t, { type: "square", f0: 1300 * j, f1: 300, dur: 0.04, peak: 0.06, attack: 0.001 });
    tone(ctx, d, t, { type: "sine", f0: 110, f1: 52, dur: 0.06, peak: 0.28 });
    noiseHit(ctx, d, t, { dur: 0.03, kind: "crackle", type: "highpass", freq: 3200, peak: 0.16, attack: 0.001 });
  },
  // 크리스탈 미니건 — 유리를 튕기는 맑은 "팅"에 낮은 받침. 돌아가는 소리는 전용 지속음(startCrystalMinigun)이 낸다.
  crystalMinigun(ctx, d, t) {
    const j = jitter(0.12);
    transient(ctx, d, t, 0.26, 7600);
    tone(ctx, d, t, { type: "sine", f0: 3136 * j, dur: 0.06, peak: 0.1, attack: 0.001 });
    tone(ctx, d, t, { type: "triangle", f0: 1568 * j, f1: 1200, dur: 0.05, peak: 0.08, attack: 0.001 });
    tone(ctx, d, t, { type: "sine", f0: 120, f1: 56, dur: 0.06, peak: 0.26 });
  },
  // 크리스탈 폭탄 런처 — 낮은 "퉁" 위로 결정이 울리는 맑은 잔향.
  crystalBombLauncher(ctx, d, t) {
    const j = jitter(0.03);
    transient(ctx, d, t, 0.36, 3000);
    tone(ctx, d, t, { type: "sine", f0: 240 * j, f1: 54, dur: 0.26, peak: 0.54, attack: 0.002 });
    noiseHit(ctx, d, t, { dur: 0.16, kind: "pink", type: "lowpass", freq: 1800, sweepTo: 320, q: 0.9, peak: 0.24, attack: 0.002 });
    for (const [f, peak] of [[1568, 0.07], [2349, 0.06], [3136, 0.04]]) tone(ctx, d, t + 0.01, { type: "sine", f0: f * j, dur: 0.46, peak, attack: 0.002 });
  },
  // 크리스탈 활 — 시위가 맑게 튕기고, 많이 당길수록 유리 울림이 겹친다.
  // 월궁 활(달빛 뽑기 레전드) — 은 시위가 "팅" 하고 울린 뒤, 당긴 만큼 높은 종이 차례로 겹치며 달빛이 쏟아지는 숨이 따른다.
  moonPalaceBow(ctx, d, t, charge = 1) {
    swing(ctx, d, t, { freq: 1400, to: 6200, dur: 0.14, peak: 0.16 });
    tone(ctx, d, t, { type: "triangle", f0: 620, f1: 300, dur: 0.1, peak: 0.16, attack: 0.002 });
    [1975.5, 2489, 2960, 3951, 4978].slice(0, 2 + Math.round(charge * 3)).forEach((f, i) => {
      tone(ctx, d, t + 0.02 + i * 0.03, { type: "sine", f0: f, dur: 0.6 - i * 0.06, peak: 0.05, attack: 0.002 });
    });
    noiseHit(ctx, d, t + 0.03, { dur: 0.45, kind: "pink", type: "highpass", freq: 4200, sweepTo: 8000, q: 0.7, peak: 0.05 * charge, attack: 0.05 });
  },
  crystalBow(ctx, d, t, charge = 1) {
    swing(ctx, d, t, { freq: 1600, to: 5200, dur: 0.12, peak: 0.16 });
    tone(ctx, d, t, { type: "triangle", f0: 700, f1: 340, dur: 0.09, peak: 0.15, attack: 0.002 });
    [2637, 3136, 3951, 5274].slice(0, 2 + Math.round(charge * 2)).forEach((f, i) => {
      tone(ctx, d, t + 0.015 + i * 0.022, { type: "sine", f0: f, dur: 0.34, peak: 0.05, attack: 0.001 });
    });
    noiseHit(ctx, d, t, { dur: 0.05, type: "highpass", freq: 5200, q: 0.8, peak: 0.1, attack: 0.001 });
  },
  // 크리스탈 점사소총 — 얼음이 갈라지는 "짱"과 맑은 잔향.
  crystalBurstRifle(ctx, d, t) {
    const j = jitter(0.05);
    transient(ctx, d, t, 0.44, 6400);
    tone(ctx, d, t, { type: "sine", f0: 170 * j, f1: 62, dur: 0.12, peak: 0.34, attack: 0.001 });
    tone(ctx, d, t, { type: "triangle", f0: 2637 * j, dur: 0.16, peak: 0.1, attack: 0.001 });
    tone(ctx, d, t + 0.005, { type: "sine", f0: 3951 * j, dur: 0.2, peak: 0.06, attack: 0.001 });
    noiseHit(ctx, d, t, { dur: 0.06, type: "highpass", freq: 4200, q: 0.8, peak: 0.16, attack: 0.001 });
  },
  // 공허 스프레이 — 텅 빈 나팔이 공기를 토하는 "푸슉", 낮게 꺼져 드는 울림과 유리 같은 음.
  voidSpray(ctx, d, t) {
    const j = jitter(0.04);
    transient(ctx, d, t, 0.42, 3000);
    noiseHit(ctx, d, t, { dur: 0.22, kind: "pink", type: "bandpass", freq: 1400 * j, sweepTo: 340, q: 0.8, peak: 0.42 });
    tone(ctx, d, t, { type: "sine", f0: 190 * j, f1: 40, dur: 0.3, peak: 0.46 });
    tone(ctx, d, t, { type: "sawtooth", f0: 420 * j, f1: 80, dur: 0.14, peak: 0.1, attack: 0.002 });
    tone(ctx, d, t + 0.03, { type: "sine", f0: 1760, f1: 1175, dur: 0.26, peak: 0.03, attack: 0.008 });
  },
  // 공허 돌격소총 — 낮게 꺼져 드는 짧은 "뿌슝". 빠르게 이어 쏘므로 길게 끌지 않는다.
  voidRifle(ctx, d, t) {
    const j = jitter(0.05);
    transient(ctx, d, t, 0.32, 3000);
    tone(ctx, d, t, { type: "sawtooth", f0: 700 * j, f1: 120, dur: 0.1, peak: 0.16, attack: 0.001 });
    tone(ctx, d, t, { type: "sine", f0: 240 * j, f1: 52, dur: 0.16, peak: 0.36, attack: 0.001 });
    noiseHit(ctx, d, t, { dur: 0.06, kind: "pink", type: "bandpass", freq: 1700, q: 1, peak: 0.16 });
  },
  // 공허 산탄총 — 공기가 꺼져 드는 무거운 "쿠웅" 뒤로 유리 같은 음이 남고, 산탄총처럼 펌프를 당겼다 민다.
  voidShotgun(ctx, d, t) {
    const j = jitter(0.03);
    transient(ctx, d, t, 0.55, 3200);
    noiseHit(ctx, d, t, { dur: 0.16, kind: "brown", type: "lowpass", freq: 1400 * j, sweepTo: 240, q: 0.7, peak: 0.6 });
    tone(ctx, d, t, { type: "sine", f0: 150 * j, f1: 34, dur: 0.3, peak: 0.55 });
    tone(ctx, d, t, { type: "sawtooth", f0: 520 * j, f1: 70, dur: 0.14, peak: 0.14, attack: 0.001 });
    tone(ctx, d, t + 0.03, { type: "sine", f0: 1760, f1: 1100, dur: 0.24, peak: 0.03, attack: 0.008 });
    clack(ctx, d, t + 0.32, { freq: 1100, peak: 0.18, dur: 0.03, ring: 700 }); // 펌프 당김
    clack(ctx, d, t + 0.46, { freq: 1400, peak: 0.22, dur: 0.03, ring: 800 }); // 펌프 밂
  },
  // 에이캇 돌격소총 — 짧은 총소리 끝에 "먀" 하는 소리가 묻어나고, 목걸이 방울이 살짝 울린다.
  akat(ctx, d, t) {
    const j = jitter(0.06);
    transient(ctx, d, t, 0.4, 3400);
    noiseHit(ctx, d, t, { dur: 0.05, type: "bandpass", freq: 2000 * j, q: 1.2, peak: 0.42 });
    tone(ctx, d, t, { type: "triangle", f0: 190 * j, f1: 62, dur: 0.08, peak: 0.36 });
    const voice = ctx.createBiquadFilter();
    voice.type = "bandpass";
    voice.frequency.value = 1400;
    voice.Q.value = 1.6;
    voice.connect(d);
    tone(ctx, voice, t + 0.02, { type: "sawtooth", f0: 560 * j, f1: 980 * j, dur: 0.05, peak: 0.18, attack: 0.008 });
    tone(ctx, voice, t + 0.07, { type: "sawtooth", f0: 980 * j, f1: 620 * j, dur: 0.08, peak: 0.13, attack: 0.004 });
    tone(ctx, d, t + 0.03, { type: "sine", f0: 4186, dur: 0.06, peak: 0.012, attack: 0.001 });
  },
  // 픽셀 RPG — 사각파가 뚝 떨어지는 "뿌슝" + 옛날 게임기의 지직거림.
  pixelRpg(ctx, d, t) {
    tone(ctx, d, t, { type: "square", f0: 720 * jitter(0.03), f1: 70, dur: 0.3, peak: 0.24, attack: 0.001 });
    tone(ctx, d, t + 0.02, { type: "square", f0: 180, f1: 45, dur: 0.36, peak: 0.24, attack: 0.001 });
    noiseHit(ctx, d, t, { dur: 0.16, kind: "crackle", type: "lowpass", freq: 2600, peak: 0.4, attack: 0.001 });
  },
  // 캔디 발사기 — 말랑한 "뽁" + 사탕이 부딪히는 "딸랑".
  candyLauncher(ctx, d, t) {
    tone(ctx, d, t, { type: "sine", f0: 460 * jitter(0.08), f1: 1280, dur: 0.07, peak: 0.34, attack: 0.002 });
    noiseHit(ctx, d, t, { dur: 0.05, kind: "pink", type: "bandpass", freq: 1500, q: 1.2, peak: 0.2, attack: 0.002 });
    [2093, 2637].forEach((f, i) => {
      tone(ctx, d, t + 0.05 + i * 0.04, { type: "triangle", f0: f, dur: 0.1, peak: 0.05, attack: 0.001 });
    });
  },
  // 네온 칼 — 전기가 흐르는 칼이 공기를 가르는 "위잉".
  neonKnife(ctx, d, t) {
    tone(ctx, d, t, { type: "sawtooth", f0: 240, f1: 760, dur: 0.16, peak: 0.1, attack: 0.01 });
    tone(ctx, d, t + 0.04, { type: "sine", f0: 980, f1: 360, dur: 0.2, peak: 0.13, attack: 0.01 });
    noiseHit(ctx, d, t, { dur: 0.16, kind: "pink", type: "bandpass", freq: 2600, sweepTo: 1100, q: 1.4, peak: 0.16, attack: 0.01 });
  },
  // 슬라임 머신 — 끈적하게 터져 나오는 "철퍽".
  slimeMachine(ctx, d, t) {
    noiseHit(ctx, d, t, { dur: 0.07, kind: "pink", type: "lowpass", freq: 1500 * jitter(0.15), sweepTo: 240, q: 2.6, peak: 0.36, attack: 0.001 });
    tone(ctx, d, t, { type: "sine", f0: 310 * jitter(0.15), f1: 120, dur: 0.06, peak: 0.18 });
  },
  // 버블건 대포 — 낮은 "뿡" + 방울이 터지는 "뽁뽁뽁".
  bubbleCannon(ctx, d, t) {
    tone(ctx, d, t, { type: "sine", f0: 180, f1: 420, dur: 0.14, peak: 0.42, attack: 0.004 });
    noiseHit(ctx, d, t, { dur: 0.12, kind: "pink", type: "lowpass", freq: 900, q: 1.2, peak: 0.3, attack: 0.003 });
    for (let i = 0; i < 6; i++) {
      tone(ctx, d, t + 0.08 + Math.random() * 0.34, { type: "sine", f0: 700 + Math.random() * 900, f1: 1800, dur: 0.03, peak: 0.07 });
    }
  },
  // 천사의 보우 — 시위 소리는 작게 두고, 합창처럼 열리는 화음 위로 종소리가 올라간다. 많이 당길수록 화음이 크다.
  angelBow(ctx, d, t, charge = 1) {
    const c = 0.5 + 0.5 * Math.max(0, Math.min(1, charge));
    noiseHit(ctx, d, t, { dur: 0.012, type: "bandpass", freq: 1500, q: 2, peak: 0.16 * c });
    noiseHit(ctx, d, t + 0.01, { dur: 0.3, kind: "pink", type: "bandpass", freq: 5200, sweepTo: 2400, q: 1.6, peak: 0.1 * c, attack: 0.02 });
    // 합창 — 톱니파를 "아" 모음의 공명대에 통과시키면 사람 목소리처럼 들린다.
    for (const [freq, q, level] of [[720, 5, 1], [1180, 6, 0.6], [2700, 7, 0.34]]) {
      const vowel = ctx.createBiquadFilter();
      vowel.type = "bandpass";
      vowel.frequency.value = freq;
      vowel.Q.value = q;
      const gain = ctx.createGain();
      gain.gain.value = level;
      vowel.connect(gain).connect(d);
      for (const note of [523.25, 659.25, 783.99]) {
        for (const detune of [0.996, 1.004]) {
          tone(ctx, vowel, t + 0.02, { type: "sawtooth", f0: note * detune, dur: 0.95, peak: 0.13 * c, attack: 0.12 });
        }
      }
    }
    [1046.5, 1318.5, 1568, 2093, 2637].forEach((f, i) => {
      tone(ctx, d, t + 0.03 + i * 0.065, { type: "sine", f0: f, dur: 1 - i * 0.1, peak: (0.1 - i * 0.012) * c, attack: 0.003 });
      tone(ctx, d, t + 0.03 + i * 0.065, { type: "sine", f0: f * 2.76, dur: 0.3, peak: 0.018 * c, attack: 0.002 }); // 종의 쇳소리
    });
  },
  // 악마 보우 — 묵직한 시위 소리에 짐승이 으르렁거리는 낮은 소리와 불이 터지는 소리가 겹친다.
  demonBow(ctx, d, t, charge = 1) {
    const c = 0.5 + 0.5 * Math.max(0, Math.min(1, charge));
    bow(ctx, d, t, charge);
    tone(ctx, d, t, { type: "sawtooth", f0: 96, f1: 44, dur: 0.5, peak: 0.26 * c, attack: 0.01 });
    tone(ctx, d, t, { type: "square", f0: 62, f1: 38, dur: 0.42, peak: 0.1 * c, attack: 0.01 });
    noiseHit(ctx, d, t + 0.01, { dur: 0.5, kind: "crackle", type: "bandpass", freq: 1800, q: 0.7, peak: 0.26 * c, attack: 0.02 });
    noiseHit(ctx, d, t, { dur: 0.35, kind: "brown", type: "lowpass", freq: 520, sweepTo: 130, q: 0.8, peak: 0.4 * c });
  },
  // 레트로 점사소총 — 옛 기관단총의 둥글고 굵은 "타타타". 금속음이 적고 몸통이 두껍다.
  retroBurstRifle(ctx, d, t) {
    const j = jitter(0.05);
    transient(ctx, d, t, 0.5, 5200);
    noiseHit(ctx, d, t, { dur: 0.05, type: "bandpass", freq: 1700 * j, q: 1.4, peak: 0.5 });
    noiseHit(ctx, d, t, { dur: 0.1, kind: "pink", type: "lowpass", freq: 1800, sweepTo: 500, q: 0.6, peak: 0.24 });
    tone(ctx, d, t, { type: "square", f0: 190 * j, f1: 90, dur: 0.05, peak: 0.2 });
    tone(ctx, d, t, { type: "sine", f0: 82, f1: 46, dur: 0.09, peak: 0.32 });
    clack(ctx, d, t + 0.03, { freq: 2100, peak: 0.07, dur: 0.014 });
  },
  // 공허 스나이퍼 — 공기가 찢어지며 낮게 꺼져 드는 "드즈웅", 뒤로 유리 같은 여운이 남는다.
  voidSniper(ctx, d, t) {
    const j = jitter(0.03);
    transient(ctx, d, t, 0.7, 3600);
    tone(ctx, d, t, { type: "sawtooth", f0: 1400 * j, f1: 60, dur: 0.36, peak: 0.24, attack: 0.001 });
    tone(ctx, d, t, { type: "sine", f0: 240, f1: 28, dur: 0.6, peak: 0.6, attack: 0.002 });
    tone(ctx, d, t + 0.01, { type: "sine", f0: 58, dur: 0.8, peak: 0.24, attack: 0.02 });
    tone(ctx, d, t + 0.01, { type: "sine", f0: 62.5, dur: 0.8, peak: 0.24, attack: 0.02 }); // 맥놀이
    noiseHit(ctx, d, t, { dur: 0.5, kind: "brown", type: "lowpass", freq: 900, sweepTo: 120, q: 0.8, peak: 0.5 });
    for (const f of [1760, 2640]) tone(ctx, d, t + 0.05, { type: "sine", f0: f, f1: f * 0.82, dur: 0.7, peak: 0.03, attack: 0.01 });
  },
  // 악마 스프레이 — 산탄이 터지는 "쾅" 위로 불이 타닥거리며 뿜어져 나온다.
  demonSpray(ctx, d, t) {
    const j = jitter(0.05);
    transient(ctx, d, t, 0.6, 4800);
    noiseHit(ctx, d, t, { dur: 0.12, type: "lowpass", freq: 3400 * j, sweepTo: 700, q: 0.7, peak: 0.6 });
    noiseHit(ctx, d, t + 0.01, { dur: 0.55, kind: "crackle", type: "bandpass", freq: 2200, q: 0.8, peak: 0.34, attack: 0.01 });
    tone(ctx, d, t, { type: "sawtooth", f0: 150 * j, f1: 42, dur: 0.2, peak: 0.34 });
    tone(ctx, d, t, { type: "sine", f0: 70, f1: 30, dur: 0.3, peak: 0.5 });
  },
  // 픽셀 핸드건 — 옛 게임기의 짧은 사각파 "퓽".
  pixelHandgun(ctx, d, t) {
    const j = jitter(0.04);
    tone(ctx, d, t, { type: "square", f0: 1500 * j, f1: 190, dur: 0.11, peak: 0.24, attack: 0.001 });
    tone(ctx, d, t + 0.015, { type: "square", f0: 750 * j, f1: 95, dur: 0.12, peak: 0.13, attack: 0.001 });
    noiseHit(ctx, d, t, { dur: 0.05, kind: "crackle", type: "highpass", freq: 1400, peak: 0.26, attack: 0.001 });
  },
  // 픽셀 폭탄 — 놓는 소리도 게임기의 "삐빅".
  pixelBomb(ctx, d, t) {
    tone(ctx, d, t, { type: "square", f0: 330, dur: 0.06, peak: 0.1, attack: 0.002 });
    tone(ctx, d, t + 0.07, { type: "square", f0: 660, dur: 0.06, peak: 0.09, attack: 0.002 });
    tone(ctx, d, t + 0.14, { type: "square", f0: 990, dur: 0.09, peak: 0.08, attack: 0.002 });
  },
  // 사이버 C4 — 자석이 "철컥" 붙고, 전자음이 세 번 빠르게 올라간다.
  cyberBomb(ctx, d, t) {
    clack(ctx, d, t, { freq: 1500, peak: 0.18, dur: 0.02 });
    [880, 1318.51, 1975.53].forEach((f, i) => {
      tone(ctx, d, t + 0.05 + i * 0.06, { type: "sawtooth", f0: f, f1: f * 1.04, dur: 0.06, peak: 0.05, attack: 0.002 });
    });
    noiseHit(ctx, d, t + 0.05, { dur: 0.2, type: "highpass", freq: 6000, sweepTo: 9000, q: 0.7, peak: 0.03, attack: 0.02 });
  },
  // 공허 수류탄 — 손바닥으로 밀어내는 낮은 "웅" 뒤로 구슬이 공기를 찢으며 멀어진다.
  voidGrenade(ctx, d, t) {
    transient(ctx, d, t, 0.3, 2600);
    tone(ctx, d, t, { type: "sine", f0: 210, f1: 46, dur: 0.34, peak: 0.42 });
    tone(ctx, d, t, { type: "sawtooth", f0: 120, f1: 300, dur: 0.22, peak: 0.08, attack: 0.01 });
    noiseHit(ctx, d, t, { dur: 0.32, kind: "pink", type: "bandpass", freq: 700, sweepTo: 3000, q: 1.2, peak: 0.2, attack: 0.02 });
    tone(ctx, d, t + 0.04, { type: "sine", f0: 1760, f1: 880, dur: 0.3, peak: 0.04, attack: 0.008 });
  },
  // 공허 핸드건 — 낮게 꺼져 드는 짧은 "뿌융", 뒤로 유리 같은 음이 살짝 남는다.
  voidHandgun(ctx, d, t) {
    const j = jitter(0.05);
    transient(ctx, d, t, 0.3, 3800);
    tone(ctx, d, t, { type: "sawtooth", f0: 900 * j, f1: 140, dur: 0.13, peak: 0.15, attack: 0.001 });
    tone(ctx, d, t, { type: "sine", f0: 300 * j, f1: 58, dur: 0.2, peak: 0.34, attack: 0.001 });
    tone(ctx, d, t + 0.02, { type: "sine", f0: 1760, f1: 1320, dur: 0.16, peak: 0.03, attack: 0.008 });
  },
  // 공허 폭발 — 놓는 순간 "쿵" 하고, 낮은 두 음이 맥놀이하며 공기가 무거워진다.
  voidBomb(ctx, d, t) {
    noiseHit(ctx, d, t, { dur: 0.06, type: "lowpass", freq: 700, q: 0.8, peak: 0.3 });
    tone(ctx, d, t, { type: "sine", f0: 110, f1: 52, dur: 0.14, peak: 0.34 });
    tone(ctx, d, t + 0.08, { type: "sine", f0: 58, dur: 0.6, peak: 0.13, attack: 0.08 });
    tone(ctx, d, t + 0.08, { type: "sine", f0: 62, dur: 0.6, peak: 0.13, attack: 0.08 });
    tone(ctx, d, t + 0.16, { type: "sine", f0: 1320, f1: 990, dur: 0.4, peak: 0.025, attack: 0.03 });
  },
  // 공허의 낫 — 넓게 베는 바람 소리가 낮게 꺼져 들고, 유리 같은 음이 번진다.
  voidScythe(ctx, d, t) {
    swing(ctx, d, t, { freq: 500, to: 2000, dur: 0.32, peak: 0.3 });
    tone(ctx, d, t, { type: "sawtooth", f0: 150, f1: 46, dur: 0.42, peak: 0.13, attack: 0.03 });
    tone(ctx, d, t + 0.03, { type: "sine", f0: 66, dur: 0.5, peak: 0.16, attack: 0.04 });
    tone(ctx, d, t + 0.03, { type: "sine", f0: 70, dur: 0.5, peak: 0.16, attack: 0.04 });
    tone(ctx, d, t + 0.08, { type: "sine", f0: 1975, f1: 1480, dur: 0.42, peak: 0.05, attack: 0.04 });
  },
  // 사신의 낫 — 쇳소리가 섞인 무거운 바람 뒤로 합창 같은 신음이 내려앉고, 끝에 쇠사슬이 찰랑인다.
  reaperScythe(ctx, d, t) {
    swing(ctx, d, t, { freq: 380, to: 1900, dur: 0.34, peak: 0.34 });
    tone(ctx, d, t, { type: "sawtooth", f0: 120, f1: 50, dur: 0.4, peak: 0.12, attack: 0.03 });
    tone(ctx, d, t + 0.02, { type: "sine", f0: 96, f1: 40, dur: 0.46, peak: 0.26, attack: 0.03 });
    const choir = ctx.createBiquadFilter();
    choir.type = "bandpass";
    choir.frequency.value = 760;
    choir.Q.value = 1.8;
    choir.connect(d);
    for (const [f0, f1] of [[311, 207], [370, 247], [466, 311], [314, 209]]) {
      tone(ctx, choir, t + 0.03, { type: "sawtooth", f0, f1, dur: 0.5, peak: 0.1, attack: 0.07 });
    }
    tone(ctx, d, t + 0.02, { type: "triangle", f0: 1397, dur: 0.5, peak: 0.022, attack: 0.002 });
    for (const at of [0.2, 0.25, 0.31]) clack(ctx, d, t + at, { freq: 3200, peak: 0.022, dur: 0.012, ring: 2400 });
  },
  // 픽셀 낫 — 사각파가 뚝 떨어지는 짧은 "휙"과 게임기의 지직거림.
  pixelScythe(ctx, d, t) {
    tone(ctx, d, t, { type: "square", f0: 980, f1: 240, dur: 0.15, peak: 0.13, attack: 0.002 });
    tone(ctx, d, t + 0.03, { type: "square", f0: 490, f1: 120, dur: 0.17, peak: 0.09, attack: 0.002 });
    noiseHit(ctx, d, t, { dur: 0.12, kind: "crackle", type: "bandpass", freq: 1800, sweepTo: 700, q: 0.9, peak: 0.2, attack: 0.002 });
  },
  // 사이버 낫 — 전기가 흐르는 날이 공기를 가르는 "위이잉" 뒤로 디지털 잡음이 부서진다.
  cyberScythe(ctx, d, t) {
    swing(ctx, d, t, { freq: 600, to: 2600, dur: 0.28, peak: 0.22 });
    tone(ctx, d, t, { type: "sawtooth", f0: 180, f1: 1500, dur: 0.2, peak: 0.1, attack: 0.01 });
    tone(ctx, d, t + 0.16, { type: "sawtooth", f0: 1500, f1: 260, dur: 0.18, peak: 0.08, attack: 0.004 });
    tone(ctx, d, t + 0.02, { type: "sine", f0: 88, f1: 54, dur: 0.3, peak: 0.2, attack: 0.02 });
    for (const [at, f] of [[0.1, 2100], [0.14, 3300], [0.19, 1500], [0.23, 2800]]) {
      tone(ctx, d, t + at, { type: "square", f0: f, dur: 0.018, peak: 0.03, attack: 0.001 });
    }
  },
  // 천사 피스톨 — 빠른 연사에 맞춘 맑은 한 음. 다섯음계에서 골라 쏠수록 종소리가 흩날린다.
  angelPistol(ctx, d, t) {
    const f = [1319, 1568, 1760, 2093, 2349, 2637][Math.floor(Math.random() * 6)];
    transient(ctx, d, t, 0.2, 6000);
    noiseHit(ctx, d, t, { dur: 0.03, kind: "pink", type: "highpass", freq: 3400, peak: 0.12, attack: 0.001 });
    tone(ctx, d, t, { type: "sine", f0: 150, f1: 80, dur: 0.05, peak: 0.16 });
    tone(ctx, d, t, { type: "triangle", f0: f, dur: 0.16, peak: 0.07, attack: 0.001 });
    tone(ctx, d, t, { type: "sine", f0: f * 2, dur: 0.1, peak: 0.022, attack: 0.001 });
  },
  // 픽셀 활 — 옛날 게임의 "퓨웅". 많이 당길수록 높이 시작하고 길게 끈다.
  pixelBow(ctx, d, t, charge = 1) {
    const c = 0.5 + 0.5 * Math.max(0, Math.min(1, charge));
    tone(ctx, d, t, { type: "square", f0: 900 + c * 900, f1: 220, dur: 0.12 + c * 0.1, peak: 0.13, attack: 0.001 });
    tone(ctx, d, t + 0.02, { type: "square", f0: 450 + c * 450, f1: 110, dur: 0.12 + c * 0.1, peak: 0.08, attack: 0.001 });
    noiseHit(ctx, d, t, { dur: 0.05, kind: "crackle", type: "highpass", freq: 1600, peak: 0.16 * c, attack: 0.001 });
  },
  // 사이버 핸드건 — 전자음이 내리꽂는 짧은 "핑"에 낮은 울림과 전기 잡음.
  cyberHandgun(ctx, d, t) {
    const j = jitter(0.05);
    transient(ctx, d, t, 0.34, 6000);
    tone(ctx, d, t, { type: "sawtooth", f0: 2400 * j, f1: 380, dur: 0.09, peak: 0.16, attack: 0.001 });
    tone(ctx, d, t, { type: "square", f0: 1200 * j, f1: 220, dur: 0.07, peak: 0.07, attack: 0.001 });
    tone(ctx, d, t, { type: "sine", f0: 170, f1: 62, dur: 0.11, peak: 0.34 });
    noiseHit(ctx, d, t, { dur: 0.05, kind: "crackle", type: "highpass", freq: 2800, peak: 0.2, attack: 0.001 });
  },
  // 공허 칼 — 칼 바람에 낮게 떨리는 공허의 울림이 붙는다.
  voidKnife(ctx, d, t) {
    swing(ctx, d, t, { freq: 1500, to: 4200, dur: 0.13, peak: 0.22 });
    tone(ctx, d, t, { type: "sine", f0: 300, f1: 70, dur: 0.24, peak: 0.16, attack: 0.008 });
    tone(ctx, d, t + 0.03, { type: "sine", f0: 2349, f1: 1760, dur: 0.24, peak: 0.04, attack: 0.02 });
  },
  // 공허 핸드건(핸드건) — 갈라진 틈이 "쩍" 벌어지며 낮게 꺼져 드는 한 발. 더블 핸드건의 같은 이름 스킨보다 무겁다.
  voidPistol(ctx, d, t) {
    const j = jitter(0.05);
    transient(ctx, d, t, 0.4, 3400);
    tone(ctx, d, t, { type: "sawtooth", f0: 700 * j, f1: 110, dur: 0.15, peak: 0.16, attack: 0.001 });
    tone(ctx, d, t, { type: "sine", f0: 240 * j, f1: 48, dur: 0.24, peak: 0.4, attack: 0.001 });
    noiseHit(ctx, d, t, { dur: 0.12, kind: "pink", type: "bandpass", freq: 900, sweepTo: 300, q: 1.1, peak: 0.16, attack: 0.002 });
    tone(ctx, d, t + 0.03, { type: "sine", f0: 1568, f1: 1175, dur: 0.2, peak: 0.03, attack: 0.01 });
  },
  // 픽셀 수류탄 — 던질 때 게임기의 "뾰옹".
  pixelGrenade(ctx, d, t) {
    tone(ctx, d, t, { type: "square", f0: 260, f1: 900, dur: 0.14, peak: 0.1, attack: 0.002 });
    tone(ctx, d, t + 0.1, { type: "square", f0: 900, f1: 420, dur: 0.12, peak: 0.06, attack: 0.002 });
    swing(ctx, d, t + 0.03, { freq: 900, to: 2000, dur: 0.12, peak: 0.12 });
  },
  // 레트로 RPG — 옛 로켓에 불이 붙어 "치이익" 나가는 소리와 둔한 "펑".
  retroRpg(ctx, d, t) {
    const j = jitter(0.03);
    transient(ctx, d, t, 0.5, 2200);
    noiseHit(ctx, d, t, { dur: 0.42, kind: "pink", type: "bandpass", freq: 1800 * j, sweepTo: 600, q: 0.8, peak: 0.34, attack: 0.004 });
    noiseHit(ctx, d, t, { dur: 0.5, kind: "brown", type: "lowpass", freq: 900, sweepTo: 200, q: 0.7, peak: 0.5, attack: 0.002 });
    tone(ctx, d, t, { type: "sine", f0: 120 * j, f1: 40, dur: 0.34, peak: 0.5 });
  },
  // 픽셀 스프레이 — 사각파 "뿌앙"에 도트 알 네 개가 "삐삐삐삐" 흩어진다.
  pixelSpray(ctx, d, t) {
    const j = jitter(0.04);
    tone(ctx, d, t, { type: "square", f0: 480 * j, f1: 70, dur: 0.18, peak: 0.26, attack: 0.001 });
    noiseHit(ctx, d, t, { dur: 0.1, kind: "crackle", type: "lowpass", freq: 3200, peak: 0.34, attack: 0.001 });
    [0, 0.02, 0.04, 0.06].forEach((at, i) => tone(ctx, d, t + at, { type: "square", f0: (1320 + i * 220) * j, dur: 0.03, peak: 0.05, attack: 0.001 }));
  },
  // 크리스탈 스프링 — 스프링의 "뾰옹"이 유리처럼 맑게 튕기고, 결정 종 셋이 올라가며 흩어진 조각이 "틱틱" 떨어진다.
  crystalSpring(ctx, d, t) {
    tone(ctx, d, t, { type: "sine", f0: 260, f1: 1040, dur: 0.3, peak: 0.3, attack: 0.004 });
    tone(ctx, d, t, { type: "triangle", f0: 520, f1: 2080, dur: 0.22, peak: 0.08, attack: 0.004 });
    [2349, 3136, 3951].forEach((f, i) => {
      tone(ctx, d, t + 0.08 + i * 0.05, { type: "sine", f0: f, dur: 0.42 - i * 0.06, peak: 0.06, attack: 0.001 });
    });
    for (let i = 0; i < 4; i++) clack(ctx, d, t + 0.16 + i * 0.03, { freq: 4600 + i * 500, peak: 0.035, dur: 0.006 });
    noiseHit(ctx, d, t, { dur: 0.18, kind: "pink", type: "bandpass", freq: 2400, sweepTo: 6400, q: 1.2, peak: 0.06, attack: 0.01 });
  },
  // 크리스탈 낫 — 큰 날이 공기를 가르는 "쉬익"에 유리가 길게 울리는 맑은 화음, 끝에 조각이 흩어진다.
  crystalScythe(ctx, d, t) {
    const j = jitter(0.04);
    swing(ctx, d, t, { freq: 900 * j, to: 3600 * j, dur: 0.22, peak: 0.22 });
    noiseHit(ctx, d, t + 0.03, { dur: 0.3, kind: "pink", type: "bandpass", freq: 3000, sweepTo: 7200, q: 1.4, peak: 0.08, attack: 0.04 });
    [1568, 2349, 3136, 4186].forEach((f, i) => {
      tone(ctx, d, t + 0.05 + i * 0.03, { type: "sine", f0: f * j, dur: 0.6 - i * 0.08, peak: 0.05, attack: 0.002 });
    });
    for (let i = 0; i < 5; i++) clack(ctx, d, t + 0.18 + i * 0.026, { freq: (4200 + i * 600) * j, peak: 0.04, dur: 0.006 });
  },
  // 사이버 강력총 — 묵직한 "쿵"에 전기가 "지직" 튀고 위에서 아래로 꺾이는 레이저 음, 끝에 드럼이 "틱" 돈다.
  cyberStrongGun(ctx, d, t) {
    const j = jitter(0.03);
    transient(ctx, d, t, 0.8, 5200);
    tone(ctx, d, t, { type: "sine", f0: 80 * j, f1: 34, dur: 0.28, peak: 0.55 });
    tone(ctx, d, t, { type: "sawtooth", f0: 2400 * j, f1: 260, dur: 0.12, peak: 0.16, attack: 0.001 });
    tone(ctx, d, t, { type: "square", f0: 1200 * j, f1: 140, dur: 0.1, peak: 0.07, attack: 0.001 });
    noiseHit(ctx, d, t, { dur: 0.08, kind: "crackle", type: "highpass", freq: 3000, peak: 0.26, attack: 0.001 });
    noiseHit(ctx, d, t, { dur: 0.3, kind: "pink", type: "lowpass", freq: 2200, sweepTo: 300, q: 0.6, peak: 0.24 });
    tone(ctx, d, t + 0.05, { type: "sine", f0: 3200, f1: 1600, dur: 0.2, peak: 0.03, attack: 0.01 }); // 방열 틈의 잔향
    clack(ctx, d, t + 0.26, { freq: 3600, peak: 0.08, dur: 0.008 });
    tone(ctx, d, t + 0.26, { type: "square", f0: 1760, dur: 0.04, peak: 0.02, attack: 0.001 });
  },
  // 레트로 미니건 — 마른 화약이 "탁" 터지고 놋쇠가 "찰칵". 돌아가는 소리는 전용 지속음(startRetroMinigun — 크랭크)이 낸다.
  retroMinigun(ctx, d, t) {
    const j = jitter(0.12);
    transient(ctx, d, t, 0.42, 3600);
    noiseHit(ctx, d, t, { dur: 0.08, kind: "brown", type: "lowpass", freq: 1800 * j, sweepTo: 400, q: 0.7, peak: 0.34, attack: 0.001 });
    tone(ctx, d, t, { type: "sine", f0: 140 * j, f1: 58, dur: 0.07, peak: 0.3 });
    clack(ctx, d, t + 0.02, { freq: 2600 * j, peak: 0.05, dur: 0.006 });
  },
  // 픽셀 더블 핸드건 — 옛 게임기의 "뿅". 1P · 2P가 번갈아 높낮이를 바꿔 쏜다.
  pixelDoubleHandgun(ctx, d, t) {
    const j = jitter(0.03);
    const high = doubleHandgunSide > 0;
    tone(ctx, d, t, { type: "square", f0: (high ? 1320 : 990) * j, f1: 180, dur: 0.1, peak: 0.13, attack: 0.001 });
    tone(ctx, d, t + 0.01, { type: "square", f0: (high ? 2640 : 1980) * j, f1: 600, dur: 0.05, peak: 0.04, attack: 0.001 });
    noiseHit(ctx, d, t, { dur: 0.05, kind: "crackle", type: "lowpass", freq: 3000, peak: 0.16, attack: 0.001 });
  },
  // 크리스탈 강력 총 — 묵직한 "쿵"에 유리가 갈라지는 "챙"이 얹히고, 맑은 잔향 위로 실린더가 "틱" 돌아간다.
  crystalStrongGun(ctx, d, t) {
    const j = jitter(0.03);
    transient(ctx, d, t, 0.8, 5400);
    noiseHit(ctx, d, t, { dur: 0.09, type: "bandpass", freq: 2400 * j, q: 1.4, peak: 0.6 });
    noiseHit(ctx, d, t, { dur: 0.34, kind: "pink", type: "lowpass", freq: 2600, sweepTo: 400, q: 0.6, peak: 0.28 });
    tone(ctx, d, t, { type: "sine", f0: 72 * j, f1: 34, dur: 0.26, peak: 0.52 });
    tone(ctx, d, t, { type: "triangle", f0: 520 * j, f1: 210, dur: 0.1, peak: 0.16 });
    [2349, 3136, 3951, 4699].forEach((f, i) => {
      tone(ctx, d, t + 0.006 + i * 0.012, { type: "sine", f0: f * j, dur: 0.5 - i * 0.06, peak: 0.055, attack: 0.001 });
    });
    clack(ctx, d, t + 0.28, { freq: 3400, peak: 0.08, dur: 0.01 }); // 실린더 회전
    clack(ctx, d, t + 0.34, { freq: 2800, peak: 0.09, dur: 0.012 }); // 공이치기
    tone(ctx, d, t + 0.34, { type: "sine", f0: 3136, dur: 0.16, peak: 0.024, attack: 0.001 });
  },
  // 크리스탈 칼 — 칼 바람에 유리 조각이 스치는 "사르륵"과 맑은 "챙". 조각이 벌어졌다 맞물리며 끝에 작은 소리가 하나 더 난다.
  crystalKnife(ctx, d, t) {
    const j = jitter(0.04);
    swing(ctx, d, t, { freq: 2200 * j, to: 6400 * j, dur: 0.13, peak: 0.19 });
    [2794, 3520, 4186].forEach((f, i) => {
      tone(ctx, d, t + 0.012 + i * 0.024, { type: "sine", f0: f * j, dur: 0.26, peak: 0.05, attack: 0.001 });
    });
    for (let i = 0; i < 4; i++) clack(ctx, d, t + 0.02 + i * 0.022, { freq: (4200 + i * 700) * j, peak: 0.045, dur: 0.006 });
    clack(ctx, d, t + 0.27, { freq: 3300 * j, peak: 0.07, dur: 0.01 });
    tone(ctx, d, t + 0.27, { type: "sine", f0: 3136 * j, dur: 0.18, peak: 0.03, attack: 0.001 });
  },
  // 달빛 칼 — 맑게 갈라지는 칼바람 위로 별빛이 스치는 높은 화음(E 리디안)이 흩어지고, 밑에 낮은 숨이 한 번 깔린다.
  // 크리스탈 칼의 "유리 조각 사르륵"과 달리 금속성 잡음 없이 공기와 달빛만으로 만든 소리다.
  ultimateKnife(ctx, d, t) {
    const j = jitter(0.03);
    swing(ctx, d, t, { freq: 1800 * j, to: 7600 * j, dur: 0.15, peak: 0.2 });
    noiseHit(ctx, d, t + 0.01, { dur: 0.22, kind: "pink", type: "highpass", freq: 6000, sweepTo: 9000, q: 0.7, peak: 0.05, attack: 0.03 });
    [2637, 3322, 3951, 4978].forEach((f, i) => {
      tone(ctx, d, t + 0.02 + i * 0.018, { type: "sine", f0: f * j, dur: 0.32 - i * 0.04, peak: 0.035, attack: 0.002 });
    });
    tone(ctx, d, t, { type: "sine", f0: 140 * j, f1: 70, dur: 0.16, peak: 0.08, attack: 0.01 });
  },
  // 발리송 — 손잡이가 축에서 돌며 내는 "차르륵 찰칵"에 칼 바람이 얹힌다.
  balisong(ctx, d, t) {
    [0, 0.05, 0.1, 0.15].forEach((at, i) => clack(ctx, d, t + at, { freq: 3800 + i * 500, peak: 0.07, dur: 0.01 }));
    clack(ctx, d, t + 0.21, { freq: 2600, peak: 0.13, dur: 0.016 });
    swing(ctx, d, t + 0.02, { freq: 2600, to: 6000, dur: 0.12, peak: 0.16 });
  },
  // 천사 RPG — 낮게 울리는 발사음 위로 맑은 종과 빛이 쏟아지는 소리.
  angelRpg(ctx, d, t) {
    transient(ctx, d, t, 0.5, 2800);
    tone(ctx, d, t, { type: "sine", f0: 170, f1: 52, dur: 0.34, peak: 0.5, attack: 0.002 });
    noiseHit(ctx, d, t, { dur: 0.32, kind: "pink", type: "bandpass", freq: 900, sweepTo: 3200, q: 0.8, peak: 0.24, attack: 0.004 });
    [1046.5, 1568, 2093].forEach((f, i) => {
      tone(ctx, d, t + 0.015 + i * 0.03, { type: "triangle", f0: f, dur: 0.55, peak: 0.06, attack: 0.002 });
    });
  },
  // 사이버 스프레이 — 네 줄기가 터지는 전기 "찌익-펑".
  cyberSpray(ctx, d, t) {
    transient(ctx, d, t, 0.55, 3600);
    tone(ctx, d, t, { type: "sine", f0: 150, f1: 54, dur: 0.2, peak: 0.44, attack: 0.002 });
    tone(ctx, d, t, { type: "sawtooth", f0: 2600, f1: 240, dur: 0.16, peak: 0.13, attack: 0.002 });
    noiseHit(ctx, d, t, { dur: 0.16, kind: "crackle", type: "bandpass", freq: 3400, sweepTo: 1200, q: 0.9, peak: 0.24, attack: 0.002 });
    [0, 0.018, 0.036, 0.054].forEach((at, i) => {
      tone(ctx, d, t + at, { type: "square", f0: 1760 + i * 300, dur: 0.018, peak: 0.05, attack: 0.001 });
    });
  },
  // 에너지 수류탄 — 던질 때 전기가 차오르는 "위잉".
  energyGrenade(ctx, d, t) {
    tone(ctx, d, t, { type: "sawtooth", f0: 220, f1: 1200, dur: 0.2, peak: 0.07, attack: 0.02 });
    noiseHit(ctx, d, t, { dur: 0.16, kind: "crackle", type: "highpass", freq: 3000, q: 0.7, peak: 0.1, attack: 0.01 });
    swing(ctx, d, t + 0.04, { freq: 900, to: 2200, dur: 0.14, peak: 0.16 });
  },
  // 레트로 핸드건 — 흑색화약이 묵직하게 터지는 옛날 권총.
  retroHandgun(ctx, d, t) {
    const j = jitter(0.03);
    transient(ctx, d, t, 0.55, 2600);
    tone(ctx, d, t, { type: "sine", f0: 230 * j, f1: 70, dur: 0.16, peak: 0.42, attack: 0.001 });
    noiseHit(ctx, d, t, { dur: 0.2, kind: "brown", type: "lowpass", freq: 1900, sweepTo: 340, q: 0.7, peak: 0.3, attack: 0.001 });
    noiseHit(ctx, d, t + 0.01, { dur: 0.1, type: "bandpass", freq: 2400, q: 0.8, peak: 0.16, attack: 0.001 });
  },
  // 악마 페인트볼 건 — 공기가 "퐁" 터지고 끓는 용암이 지글거린다.
  demonPaintball(ctx, d, t) {
    transient(ctx, d, t, 0.4, 2000);
    tone(ctx, d, t, { type: "sine", f0: 340, f1: 90, dur: 0.12, peak: 0.34, attack: 0.002 });
    noiseHit(ctx, d, t, { dur: 0.14, kind: "pink", type: "lowpass", freq: 1500, sweepTo: 400, q: 1, peak: 0.2, attack: 0.002 });
    noiseHit(ctx, d, t + 0.02, { dur: 0.24, kind: "crackle", type: "bandpass", freq: 2200, q: 0.8, peak: 0.13, attack: 0.01 });
    tone(ctx, d, t, { type: "sawtooth", f0: 76, f1: 54, dur: 0.14, peak: 0.08, attack: 0.004 });
    clack(ctx, d, t + 0.17, { freq: 1500, peak: 0.1, dur: 0.014 }); // 해골의 턱이 다시 맞물린다
  },
  // 공허 점사소총 — 낮게 빨아들이는 소리 위로 끊어지는 총성.
  voidBurstRifle(ctx, d, t) {
    const j = jitter(0.03);
    transient(ctx, d, t, 0.46, 3200);
    tone(ctx, d, t, { type: "sine", f0: 170 * j, f1: 58, dur: 0.14, peak: 0.36, attack: 0.001 });
    tone(ctx, d, t, { type: "sawtooth", f0: 900 * j, f1: 120, dur: 0.1, peak: 0.1, attack: 0.002 });
    noiseHit(ctx, d, t, { dur: 0.08, type: "bandpass", freq: 2600, sweepTo: 700, q: 1, peak: 0.16, attack: 0.001 });
  },
  // 사이버 산탄총 — 전기가 터지는 굵은 "쾅".
  cyberShotgun(ctx, d, t) {
    transient(ctx, d, t, 0.6, 3000);
    tone(ctx, d, t, { type: "sine", f0: 150, f1: 46, dur: 0.24, peak: 0.5, attack: 0.002 });
    tone(ctx, d, t, { type: "sawtooth", f0: 2000, f1: 160, dur: 0.15, peak: 0.13, attack: 0.002 });
    noiseHit(ctx, d, t, { dur: 0.2, kind: "crackle", type: "bandpass", freq: 3000, sweepTo: 900, q: 0.9, peak: 0.26, attack: 0.002 });
  },
  // 오로라 보우 — 시위가 맑게 튕기고, 많이 당길수록 높은 얼음 소리가 길게 남는다.
  auroraBow(ctx, d, t, charge = 1) {
    swing(ctx, d, t, { freq: 1400, to: 4200, dur: 0.14, peak: 0.16 });
    tone(ctx, d, t, { type: "triangle", f0: 620, f1: 300, dur: 0.1, peak: 0.16, attack: 0.002 });
    [2093, 2637, 3136, 4186].slice(0, 2 + Math.round(charge * 2)).forEach((f, i) => {
      tone(ctx, d, t + 0.02 + i * 0.035, { type: "sine", f0: f, dur: 0.3, peak: 0.04, attack: 0.002 });
    });
  },
  // 공허 스프링 — 낮은 "우웅"이 튕겨 오른다.
  voidSpring(ctx, d, t) {
    tone(ctx, d, t, { type: "sine", f0: 120, f1: 620, dur: 0.26, peak: 0.3, attack: 0.004 });
    tone(ctx, d, t, { type: "sawtooth", f0: 60, f1: 310, dur: 0.22, peak: 0.07, attack: 0.01 });
    noiseHit(ctx, d, t, { dur: 0.24, kind: "pink", type: "bandpass", freq: 500, sweepTo: 2600, q: 1.3, peak: 0.13, attack: 0.02 });
  },
  // 레트로 C4 — 쇠붙이가 "덜컥" 놓이고 태엽을 감는 소리.
  retroBomb(ctx, d, t) {
    clack(ctx, d, t, { freq: 700, peak: 0.2, dur: 0.03 });
    for (let i = 0; i < 5; i++) clack(ctx, d, t + 0.06 + i * 0.04, { freq: 2400 + i * 120, peak: 0.07, dur: 0.008 });
  },
  // 캔디 스프링 — 스프링의 "뾰옹" 위로 올라가는 맑은 음 세 개.
  candySpring(ctx, d, t) {
    tone(ctx, d, t, { type: "sine", f0: 240, f1: 980, dur: 0.34, peak: 0.34, attack: 0.004 });
    tone(ctx, d, t, { type: "triangle", f0: 480, f1: 1960, dur: 0.26, peak: 0.1, attack: 0.004 });
    [1568, 2093, 2637].forEach((f, i) => {
      tone(ctx, d, t + 0.12 + i * 0.07, { type: "sine", f0: f, dur: 0.34, peak: 0.08, attack: 0.002 });
    });
    noiseHit(ctx, d, t, { dur: 0.05, kind: "pink", type: "bandpass", freq: 1200, q: 1.4, peak: 0.16, attack: 0.002 });
  },
  // 픽셀 스프링 — 옛날 게임의 점프음 "뾰옹". 사각파가 위로 튕기고 한 옥타브 위가 따라간다.
  pixelSpring(ctx, d, t) {
    tone(ctx, d, t, { type: "square", f0: 300, f1: 1150, dur: 0.17, peak: 0.13, attack: 0.002 });
    tone(ctx, d, t + 0.08, { type: "square", f0: 700, f1: 1760, dur: 0.15, peak: 0.08, attack: 0.002 });
  },
  // 점프 부스터 — 점화의 "퍽"에 이어 추진기가 "슈우욱" 내뿜으며 위로 빠진다.
  jumpBooster(ctx, d, t) {
    transient(ctx, d, t, 0.36, 3200);
    noiseHit(ctx, d, t, { dur: 0.6, kind: "pink", type: "bandpass", freq: 500, sweepTo: 3000, sweepTime: 0.3, q: 0.9, peak: 0.42, attack: 0.02 });
    noiseHit(ctx, d, t, { dur: 0.45, kind: "brown", type: "lowpass", freq: 500, q: 0.8, peak: 0.5, attack: 0.01 });
    tone(ctx, d, t, { type: "sawtooth", f0: 120, f1: 520, dur: 0.4, peak: 0.1, attack: 0.02 });
    tone(ctx, d, t + 0.02, { type: "sine", f0: 880, f1: 2400, dur: 0.36, peak: 0.05, attack: 0.03 });
  },
};

export const SKIN_SOUNDS = new Set(Object.keys(SKIN_FIRE_RECIPES)); // 발사음이 따로 있는 스킨

// 무기별 잔향 비율 — 큰 총일수록 공간을 많이 울린다. 근접무기는 거의 없다(바로 앞 소리).
const SEND_BY_WEAPON = {
  angelBow: 0.62, demonBow: 0.4, voidSniper: 0.5, demonSpray: 0.34, voidScythe: 0.3, reaperScythe: 0.5, angelPistol: 0.5, jumpBooster: 0.2, retroBurstRifle: 0.26,
  pixelBow: 0.14, cyberHandgun: 0.24,
  bombLauncher: 0.3, voidBombLauncher: 0.42, crystalBombLauncher: 0.46, energyLauncher: 0.45, crystalBow: 0.6, moonPalaceBow: 0.62, eclipseLauncher: 0.5, crystalKnife: 0.5, ultimateKnife: 0.55, pixelLauncher: 0.14, pixelBombLauncher: 0.22, retroBombLauncher: 0.42, auroraBurstRifle: 0.3, angelRpg: 0.55, cyberSpray: 0.3, retroHandgun: 0.3, demonPaintball: 0.34, voidBurstRifle: 0.32, cyberShotgun: 0.3, auroraBow: 0.6, voidSpring: 0.36, crystalSpring: 0.4, crystalScythe: 0.5,
  sniper: 0.42, retroSniper: 0.56, energySniper: 0.5, dragonSniper: 0.56, ultimateSniper: 0.62, strongGun: 0.34, retroStrongGun: 0.44, crystalStrongGun: 0.5, cyberStrongGun: 0.36, cannonLauncher: 0.5, shotgun: 0.32, voidShotgun: 0.42, rpg: 0.38, voidLauncher: 0.5, pixelRpg: 0.3, warhorn: 0.6,
  assaultRifle: 0.22, voidRifle: 0.3, akat: 0.2, burstRifle: 0.2, minigun: 0.16, cyberMinigun: 0.2, crystalMinigun: 0.3, retroMinigun: 0.22, crystalBurstRifle: 0.4, voidSpray: 0.4, cyberScythe: 0.26, handgun: 0.2, doubleHandgun: 0.18, pixelDoubleHandgun: 0.12,
  spray: 0.22, paintballGun: 0.1, bow: 0.12, spring: 0.14, medkit: 0.08, voidMedkit: 0.55, computerMedkit: 0.1, meowMedkit: 0.14,
  fist: 0.04, knife: 0.04, scythe: 0.1, grenade: 0.06, c4: 0.1, needle: 0.1,
};

// 무기별 포화 세기 — 큰 총일수록 세게 찌그러뜨린다(녹음이 더 크게 깨지는 총).
const DRIVE_BY_WEAPON = {
  bombLauncher: 1.8, voidBombLauncher: 1.6, crystalBombLauncher: 1.6, energyLauncher: 1.5, pixelLauncher: 1.2, pixelBombLauncher: 1.4, retroBombLauncher: 2.2, auroraBurstRifle: 1.5, angelRpg: 1.5, cyberSpray: 1.8, retroHandgun: 2, voidBurstRifle: 1.6, cyberShotgun: 2,
  sniper: 2.6, retroSniper: 2.4, energySniper: 1.6, dragonSniper: 2.4, ultimateSniper: 1.8, strongGun: 2.6, retroStrongGun: 2.4, crystalStrongGun: 1.9, cyberStrongGun: 2.2, cannonLauncher: 2.8, shotgun: 2.8, voidShotgun: 2.2, rpg: 2.2, voidLauncher: 2, assaultRifle: 2.2, burstRifle: 1.8,
  minigun: 1.7, retroMinigun: 2.2, handgun: 2.0, doubleHandgun: 1.8, spray: 2.2, paintballGun: 1.2,
};
// 반사음 비율 — 화약 무기만. 근접·유틸리티는 주변에서 되돌아올 만큼 크지 않다.
const SLAP_BY_WEAPON = {
  bombLauncher: 0.36, voidBombLauncher: 0.36, crystalBombLauncher: 0.36, energyLauncher: 0.3, pixelLauncher: 0.12, pixelBombLauncher: 0.16, retroBombLauncher: 0.5, auroraBurstRifle: 0.2, angelRpg: 0.4, cyberSpray: 0.26, retroHandgun: 0.34, voidBurstRifle: 0.22, cyberShotgun: 0.3,
  sniper: 0.55, retroSniper: 0.65, energySniper: 0.4, dragonSniper: 0.6, ultimateSniper: 0.5, strongGun: 0.45, retroStrongGun: 0.6, crystalStrongGun: 0.55, cyberStrongGun: 0.45, cannonLauncher: 0.65, shotgun: 0.45, voidShotgun: 0.4, rpg: 0.5, voidLauncher: 0.4, assaultRifle: 0.32, burstRifle: 0.28,
  minigun: 0.18, retroMinigun: 0.3, handgun: 0.26, doubleHandgun: 0.22, spray: 0.3, warhorn: 0.35,
};
// 좌우 폭(0~1) — 큰 소리일수록 넓게.
const WIDTH_BY_WEAPON = {
  bombLauncher: 0.5, voidBombLauncher: 0.65, crystalBombLauncher: 0.6, energyLauncher: 0.65, pixelLauncher: 0.3, pixelBombLauncher: 0.45, retroBombLauncher: 0.6, auroraBurstRifle: 0.5, angelRpg: 0.75, cyberSpray: 0.6, retroHandgun: 0.4, voidBurstRifle: 0.55, cyberShotgun: 0.6,
  sniper: 0.7, retroSniper: 0.75, energySniper: 0.75, dragonSniper: 0.8, ultimateSniper: 0.85, strongGun: 0.55, retroStrongGun: 0.55, crystalStrongGun: 0.7, cyberStrongGun: 0.65, cannonLauncher: 0.75, shotgun: 0.65, voidShotgun: 0.75, rpg: 0.7, voidLauncher: 0.8, assaultRifle: 0.45, burstRifle: 0.4,
  minigun: 0.3, retroMinigun: 0.35, handgun: 0.35, doubleHandgun: 0.3, spray: 0.5, paintballGun: 0.25, warhorn: 0.6,
};

// ── 내보내는 것 ──────────────────────────────────────────────────────────────

// 내가 무기를 쓸 때(src/main.js의 resolveAction 등). opts는 output()과 같다 — 활은
// opts.charge(0~1)로 당긴 정도를 넘긴다. 소리가 없는 무기 id면 조용히 넘어간다.
export function playWeaponFire(weaponId, opts = {}) {
  const ctx = readyContext();
  if (!ctx) return;
  const recipe = FIRE_RECIPES[weaponId] ?? SKIN_FIRE_RECIPES[weaponId];
  if (!recipe) return;
  let pan = opts.pan ?? 0;
  if (weaponId === "doubleHandgun" || weaponId === "angelPistol" || weaponId === "dualWaterGun" || weaponId === "dualEnergyPistol" || weaponId === "voidHandgun" || weaponId === "pixelDoubleHandgun") {
    doubleHandgunSide = -doubleHandgunSide;
    pan += doubleHandgunSide * 0.28; // 왼손·오른손이 번갈아
  }
  const dest = output(ctx, {
    send: SEND_BY_WEAPON[weaponId] ?? 0.18,
    drive: DRIVE_BY_WEAPON[weaponId] ?? 0,
    slap: SLAP_BY_WEAPON[weaponId] ?? 0,
    ...opts,
    pan,
  });
  currentWidth = WIDTH_BY_WEAPON[weaponId] ?? 0;
  try {
    recipe(ctx, dest, ctx.currentTime, opts.charge);
  } finally {
    currentWidth = 0;
  }
}

// 상대(봇)가 쏠 때 — 그 무기의 소리로, 거리만큼 작고 둔하게, 방향대로. 내 총소리와 같은
// 크기면 누가 쏘는지 헷갈리므로 조금 더 작게(0.7배) 시작한다.
export function playEnemyShot(weaponId, distance = 0, pan = 0) {
  const known = FIRE_RECIPES[weaponId] || SKIN_FIRE_RECIPES[weaponId];
  playWeaponFire(known ? weaponId : "assaultRifle", { distance, pan, volume: 0.7 });
}

// 예전 이름들 — 다른 파일이 아직 부를 수 있어 남겨 둔다.
export const playAssaultRifleShot = () => playWeaponFire("assaultRifle");
export const playBurstRifleShot = () => playWeaponFire("burstRifle");
export const playSniperShot = () => playWeaponFire("sniper");
export const playRpgShot = () => playWeaponFire("rpg");
export const playEnemyRifleShot = (distance = 0) => playEnemyShot("assaultRifle", distance);

// 낫 특수기(대쉬).
export function playScytheDash(skin = null) {
  const ctx = readyContext();
  if (!ctx) return;
  if (skin === "crystalScythe") { // 크리스탈 낫 — 바람 대신 결정 장막이 깨지는 전용 소리
    crystalScytheDash(ctx, output(ctx, { send: 0.45 }), ctx.currentTime);
    return;
  }
  const reaper = skin === "reaperScythe";
  const d = output(ctx, { send: reaper ? 0.5 : 0.12 });
  const t = ctx.currentTime;
  scytheDash(ctx, d, t);
  if (reaper) { // 사신의 낫 — 몸이 빠져나간 자리로 유령의 신음이 쓸려 간다
    tone(ctx, d, t, { type: "sine", f0: 415, f1: 830, dur: 0.3, peak: 0.07, attack: 0.04 });
    tone(ctx, d, t, { type: "sine", f0: 421, f1: 838, dur: 0.3, peak: 0.07, attack: 0.04 });
  }
}

// 수류탄 핀(누르기 시작할 때).
export function playGrenadePin(skin = null) {
  const ctx = readyContext();
  if (!ctx) return;
  if (skin === "voidGrenade") { // 안전핀 대신 공허가 빨려 드는 낮은 소리가 차오른다
    const d = output(ctx, { send: 0.5 });
    const t = ctx.currentTime;
    for (const f of [52, 55.5]) tone(ctx, d, t, { type: "sine", f0: f, f1: f * 1.7, dur: 0.7, peak: 0.16, attack: 0.1 });
    noiseHit(ctx, d, t, { dur: 0.7, kind: "pink", type: "bandpass", freq: 500, sweepTo: 2600, q: 1.5, peak: 0.1, attack: 0.25 });
    return;
  }
  if (skin === "crystalGrenade") { // 크리스탈 수류탄 — 은 핀이 빠지며 원석이 "딱" 갈라지고, 틈에서 결정이 맑게 울린다
    const d = output(ctx, { send: 0.45 });
    const t = ctx.currentTime;
    grenadePin(ctx, output(ctx, { send: 0.06 }), t);
    noiseHit(ctx, d, t + 0.05, { dur: 0.08, kind: "crackle", type: "bandpass", freq: 2400, q: 1.2, peak: 0.12 });
    [1568, 2093, 2637, 3136].forEach((f, i) => {
      tone(ctx, d, t + 0.08 + i * 0.06, { type: "sine", f0: f, dur: 0.6, peak: 0.05, attack: 0.002 });
      tone(ctx, d, t + 0.08 + i * 0.06, { type: "sine", f0: f * 2.76, dur: 0.25, peak: 0.012, attack: 0.002 });
    });
    return;
  }
  grenadePin(ctx, output(ctx, { send: 0.06 }), ctx.currentTime);
}

// 활 시위를 당기기 시작할 때 — 나무가 휘는 "끼이익"(아주 작게, 당기는 동안 이어진다).
export function playBowDraw(skin = null) {
  const ctx = readyContext();
  if (!ctx) return;
  const t = ctx.currentTime;
  if (skin === "pixelBow") { // 픽셀 활 — 당기는 동안 단계마다 음이 한 칸씩 오른다(충전 0.5 · 0.8 · 1.3초)
    const d = output(ctx, { send: 0.1 });
    [[0, 392], [0.5, 523], [0.8, 659], [1.3, 880]].forEach(([at, f]) => {
      tone(ctx, d, t + at, { type: "square", f0: f, dur: 0.08, peak: 0.06, attack: 0.002 });
    });
    return;
  }
  if (skin === "angelBow") {
    // 천사의 보우 — 시위가 휘는 대신 하프를 한 음씩 쓸어 올리고, 밝은 공기가 차오른다.
    const d = output(ctx, { send: 0.5 });
    [523.25, 659.25, 783.99, 1046.5, 1318.5, 1568].forEach((f, i) => {
      tone(ctx, d, t + i * 0.085, { type: "triangle", f0: f, dur: 0.75, peak: 0.075, attack: 0.003 });
      tone(ctx, d, t + i * 0.085, { type: "sine", f0: f * 2, dur: 0.4, peak: 0.02, attack: 0.003 });
    });
    noiseHit(ctx, d, t, { dur: 0.7, kind: "pink", type: "bandpass", freq: 3200, sweepTo: 7000, q: 1.2, peak: 0.03, attack: 0.3 });
    return;
  }
  if (skin === "demonBow") {
    // 악마 보우 — 시위 대신 낮게 으르렁거리고, 불이 타닥거리며 달아오른다.
    const d = output(ctx, { send: 0.3 });
    tone(ctx, d, t, { type: "sawtooth", f0: 52, f1: 78, dur: 0.75, peak: 0.16, attack: 0.15 });
    tone(ctx, d, t, { type: "square", f0: 39, f1: 58, dur: 0.75, peak: 0.07, attack: 0.15 });
    noiseHit(ctx, d, t, { dur: 0.75, kind: "crackle", type: "bandpass", freq: 1500, sweepTo: 2600, q: 0.8, peak: 0.13, attack: 0.25 });
    return;
  }
  const d = output(ctx, { send: 0.06 });
  noiseHit(ctx, d, t, { dur: 0.5, type: "bandpass", freq: 700, sweepTo: 1100, q: 6, peak: 0.07, attack: 0.15 });
}

// 활 재장전(화살을 다시 끼울 때) — 깃이 스치는 소리 + 오늬가 시위에 끼는 "딸깍".
export function playBowNock(skin = null) {
  const ctx = readyContext();
  if (!ctx) return;
  const t = ctx.currentTime;
  if (skin === "angelBow") {
    // 천사의 보우 — 하프가 위로 쓸려 올라가고, 합창이 열리며 끝에서 종이 울린다.
    const d = output(ctx, { send: 0.7 });
    [523.25, 659.25, 783.99, 1046.5, 1318.5, 1568, 2093, 2637].forEach((f, i) => {
      tone(ctx, d, t + i * 0.045, { type: "triangle", f0: f, dur: 0.7, peak: 0.08, attack: 0.002 });
    });
    for (const [freq, q, level] of [[720, 5, 1], [1180, 6, 0.6]]) {
      const vowel = ctx.createBiquadFilter();
      vowel.type = "bandpass";
      vowel.frequency.value = freq;
      vowel.Q.value = q;
      const gain = ctx.createGain();
      gain.gain.value = level;
      vowel.connect(gain).connect(d);
      for (const note of [523.25, 783.99, 1046.5]) {
        tone(ctx, vowel, t + 0.12, { type: "sawtooth", f0: note, dur: 0.8, peak: 0.1, attack: 0.16 });
      }
    }
    for (const [f, at, peak] of [[2093, 0.4, 0.11], [3136, 0.44, 0.07], [4186, 0.48, 0.05]]) {
      tone(ctx, d, t + at, { type: "sine", f0: f, dur: 1, peak, attack: 0.002 });
      tone(ctx, d, t + at, { type: "sine", f0: f * 2.76, dur: 0.3, peak: peak * 0.2, attack: 0.002 });
    }
    return;
  }
  if (skin === "pixelBow") { // 픽셀 활 — "따딩" 두 음으로 화살이 끼워진다
    const d = output(ctx, { send: 0.1 });
    tone(ctx, d, t, { type: "square", f0: 659, dur: 0.06, peak: 0.08, attack: 0.002 });
    tone(ctx, d, t + 0.07, { type: "square", f0: 988, dur: 0.1, peak: 0.08, attack: 0.002 });
    return;
  }
  if (skin === "demonBow") {
    // 악마 보우 — 불이 치솟는 소리에 짐승의 포효가 겹치고, 모루를 내리치듯 화살이 벼려진다.
    const d = output(ctx, { send: 0.5, drive: 2.2 });
    noiseHit(ctx, d, t, { dur: 0.7, kind: "brown", type: "lowpass", freq: 500, sweepTo: 1400, sweepTime: 0.3, q: 0.8, peak: 0.5, attack: 0.08 });
    noiseHit(ctx, d, t, { dur: 0.75, kind: "crackle", type: "bandpass", freq: 1900, q: 0.7, peak: 0.34, attack: 0.05 });
    tone(ctx, d, t, { type: "sawtooth", f0: 62, f1: 118, dur: 0.42, peak: 0.26, attack: 0.04 });
    tone(ctx, d, t + 0.02, { type: "square", f0: 47, f1: 88, dur: 0.42, peak: 0.13, attack: 0.04 });
    const hit = t + 0.42;
    transient(ctx, d, hit, 0.5, 3600);
    tone(ctx, d, hit, { type: "sine", f0: 130, f1: 44, dur: 0.4, peak: 0.44 });
    for (const f of [870, 1370, 2210]) tone(ctx, d, hit, { type: "triangle", f0: f, f1: f * 0.97, dur: 0.46, peak: 0.05, attack: 0.001 });
    return;
  }
  const d = output(ctx, { send: 0.05 });
  noiseHit(ctx, d, t, { dur: 0.12, kind: "pink", type: "bandpass", freq: 2400, q: 1.5, peak: 0.06, attack: 0.03 });
  clack(ctx, d, t + 0.14, { freq: 2200, peak: 0.08, dur: 0.012 });
}

// 재장전 소리(사용자 요청 — "탄창을 뺐다 넣는 모션 추가해줘. 디테일하고 세련되게") — 모션의
// 각 동작이 지나가는 순간 src/reloadAnim.js가 사건 이름을 내고(viewmodel → main.js), 여기서 그
// 동작에 맞는 기계음을 낸다. 같은 "탄창 꽂힘"이라도 총의 무게에 따라 높낮이가 다르다(무거운 총은
// 낮고 굵게, 권총은 높고 짧게). 페인트볼 건은 금속이 아니라 플라스틱이라 둔하게.
const RELOAD_PITCH = {
  assaultRifle: 1, burstRifle: 1.08, sniper: 0.82, minigun: 0.7, rpg: 0.72, bombLauncher: 0.76,
  handgun: 1.22, doubleHandgun: 1.28, strongGun: 1.1, shotgun: 0.86, spray: 0.9, paintballGun: 0.62,
};

// 짧은 딸깍 여러 개 — 탄띠가 걸리는 소리, 실린더가 한 칸씩 도는 소리, 페인트볼이 쏟아지는 소리.
function rattle(ctx, d, t, { count, span, freq, spread = 0.4, peak, dur = 0.008 }) {
  for (let i = 0; i < count; i++) {
    const at = t + (span * i) / count + Math.random() * (span / count) * 0.6;
    clack(ctx, d, at, { freq: freq * (1 - spread / 2 + Math.random() * spread), peak: peak * (0.6 + Math.random() * 0.4), dur });
  }
}

// 레전드 스킨을 꺼낼 때 — 스킨마다 짧은 등장 소리. 그 밖의 스킨은 아무 소리도 내지 않는다.
// 합창 — 톱니파를 "아" 모음의 공명대에 통과시키면 사람 목소리처럼 들린다.
function angelChoir(ctx, d, t, notes, dur, peak) {
  for (const [freq, q, level] of [[720, 5, 1], [1180, 6, 0.6], [2700, 7, 0.34]]) {
    const vowel = ctx.createBiquadFilter();
    vowel.type = "bandpass";
    vowel.frequency.value = freq;
    vowel.Q.value = q;
    const gain = ctx.createGain();
    gain.gain.value = level;
    vowel.connect(gain).connect(d);
    for (const f of notes) tone(ctx, vowel, t, { type: "sawtooth", f0: f, dur, peak, attack: dur * 0.3 });
  }
}

export function playSkinDraw(skin) {
  if (!LEGEND_DRAW.has(skin)) return;
  const ctx = readyContext();
  if (!ctx) return;
  const t = ctx.currentTime;
  const d = output(ctx, { send: 0.6 });
  if (skin === "angelBow") {
    [783.99, 1046.5, 1318.5, 1568, 2093].forEach((f, i) => {
      tone(ctx, d, t + i * 0.04, { type: "triangle", f0: f, dur: 0.55, peak: 0.07, attack: 0.002 });
    });
    tone(ctx, d, t + 0.2, { type: "sine", f0: 2637, dur: 0.7, peak: 0.06, attack: 0.002 });
    noiseHit(ctx, d, t, { dur: 0.3, kind: "pink", type: "bandpass", freq: 3000, sweepTo: 6000, q: 1.2, peak: 0.05, attack: 0.08 }); // 날개가 펴지는 바람
  } else if (skin === "demonBow") {
    noiseHit(ctx, d, t, { dur: 0.5, kind: "brown", type: "lowpass", freq: 520, sweepTo: 1300, q: 0.8, peak: 0.34, attack: 0.05 });
    noiseHit(ctx, d, t, { dur: 0.5, kind: "crackle", type: "bandpass", freq: 1900, q: 0.8, peak: 0.24, attack: 0.04 });
    tone(ctx, d, t, { type: "sawtooth", f0: 58, f1: 104, dur: 0.36, peak: 0.2, attack: 0.03 });
  } else if (skin === "cyberBomb") {
    // 네온이 켜지는 전기 소리와 잠금 해제음.
    noiseHit(ctx, d, t, { dur: 0.16, kind: "crackle", type: "highpass", freq: 3000, q: 0.7, peak: 0.1, attack: 0.002 });
    tone(ctx, d, t + 0.04, { type: "sawtooth", f0: 220, f1: 1320, dur: 0.22, peak: 0.05, attack: 0.02 });
    tone(ctx, d, t + 0.28, { type: "sine", f0: 1760, dur: 0.1, peak: 0.07, attack: 0.002 });
  } else if (skin === "computerMedkit") {
    // 전원이 들어오고 옛날 컴퓨터의 시동음이 울린다(0.7초).
    clack(ctx, d, t, { freq: 1500, peak: 0.12, dur: 0.018 });
    [392, 523.25, 659.25, 783.99].forEach((f, i) => {
      tone(ctx, d, t + 0.1 + i * 0.11, { type: "triangle", f0: f, dur: 0.34, peak: 0.075, attack: 0.008 });
    });
  } else if (skin === "meowMedkit") {
    // 품으로 뛰어들며 내는 짧은 "먀!"와 방울 소리(0.6초).
    catMeow(ctx, d, t + 0.04, { k: 1.3, peak: 0.2, len: 0.32 });
    [0.1, 0.2].forEach((at) => tone(ctx, d, t + at, { type: "sine", f0: 3600, dur: 0.14, peak: 0.026, attack: 0.001 }));
  } else if (skin === "pixelPaintball") {
    // 눈금이 훑고 지나가는 소리 — 사각파 네 음이 칸칸이 올라간다(0.4초).
    [392, 523.25, 659.25, 783.99].forEach((f, i) => {
      tone(ctx, d, t + i * 0.07, { type: "square", f0: f, dur: 0.06, peak: 0.07, attack: 0.001 });
    });
  } else if (skin === "pixelBombLauncher") {
    // 기계가 켜지는 소리 — 낮게 "붕" 하고 전원이 들어온 뒤 사각파가 칸칸이 올라가고, 끝에 두 음이 또렷하게 찍힌다(0.7초).
    tone(ctx, d, t, { type: "square", f0: 55, f1: 110, dur: 0.16, peak: 0.1, attack: 0.002 });
    [261.63, 329.63, 392, 523.25, 659.25, 783.99].forEach((f, i) => {
      tone(ctx, d, t + 0.1 + i * 0.062, { type: "square", f0: f, dur: 0.06, peak: 0.075, attack: 0.001 });
    });
    const done = t + 0.5;
    tone(ctx, d, done, { type: "square", f0: 1046.5, dur: 0.07, peak: 0.09, attack: 0.001 });
    tone(ctx, d, done + 0.075, { type: "square", f0: 1567.98, dur: 0.16, peak: 0.09, attack: 0.001 });
    clack(ctx, d, done, { freq: 1600, peak: 0.1, dur: 0.012 });
  } else if (skin === "dragonStopper") {
    // 똬리 튼 용이 고개를 쳐들며 으르렁대고, 불을 한 번 내뿜은 뒤 턱을 "탁" 다문다(0.7초).
    noiseHit(ctx, d, t, { dur: 0.25, kind: "pink", type: "bandpass", freq: 380, sweepTo: 1400, q: 1, peak: 0.12, attack: 0.04 }); // 비늘이 스친다
    tone(ctx, d, t + 0.05, { type: "sawtooth", f0: 58, f1: 120, dur: 0.32, peak: 0.12, attack: 0.05 });
    tone(ctx, d, t + 0.05, { type: "sawtooth", f0: 62, f1: 112, dur: 0.32, peak: 0.12, attack: 0.05 });
    const breath = t + 0.24;
    noiseHit(ctx, d, breath, { dur: 0.36, kind: "brown", type: "lowpass", freq: 1500, sweepTo: 400, q: 0.7, peak: 0.3, attack: 0.012 });
    noiseHit(ctx, d, breath, { dur: 0.36, kind: "crackle", type: "bandpass", freq: 2100, q: 0.8, peak: 0.17, attack: 0.02 });
    clack(ctx, d, t + 0.62, { freq: 1200, peak: 0.2, dur: 0.025 });
    tone(ctx, d, t + 0.62, { type: "sine", f0: 140, f1: 50, dur: 0.2, peak: 0.24 });
  } else if (skin === "dragonSniper") {
    // 날개가 펴지는 바람 소리에 으르렁거림이 올라오고, 불을 내뿜은 뒤 턱이 "탁" 닫힌다(0.65초).
    noiseHit(ctx, d, t, { dur: 0.32, kind: "pink", type: "bandpass", freq: 420, sweepTo: 1800, q: 0.9, peak: 0.2, attack: 0.05 });
    tone(ctx, d, t + 0.04, { type: "sawtooth", f0: 62, f1: 128, dur: 0.3, peak: 0.13, attack: 0.05 });
    tone(ctx, d, t + 0.04, { type: "sawtooth", f0: 66, f1: 120, dur: 0.3, peak: 0.13, attack: 0.05 });
    const breath = t + 0.27;
    noiseHit(ctx, d, breath, { dur: 0.3, kind: "brown", type: "lowpass", freq: 1500, sweepTo: 420, q: 0.7, peak: 0.34, attack: 0.012 });
    noiseHit(ctx, d, breath, { dur: 0.3, kind: "crackle", type: "bandpass", freq: 2100, q: 0.8, peak: 0.2, attack: 0.02 });
    const shut = t + 0.56;
    clack(ctx, d, shut, { freq: 1100, peak: 0.26, dur: 0.03 });
    tone(ctx, d, shut, { type: "sine", f0: 150, f1: 46, dur: 0.24, peak: 0.34 });
  } else if (skin === "crystalBombLauncher") {
    // 포신이 꺾이는 "철컥", 약실이 도는 톱니 소리와 차오르는 결정 음, 닫히는 "탁"과 맑은 울림.
    clack(ctx, d, t, { freq: 1500, peak: 0.16, dur: 0.02, ring: 700 });
    for (let i = 0; i < 7; i++) clack(ctx, d, t + 0.06 + i * 0.045, { freq: 2600 + i * 90, peak: 0.05, dur: 0.008 });
    [1175, 1568, 2093, 2637, 3136].forEach((f, i) => {
      tone(ctx, d, t + 0.1 + i * 0.06, { type: "sine", f0: f, dur: 0.36, peak: 0.05, attack: 0.006 });
    });
    const snap = t + 0.46;
    clack(ctx, d, snap, { freq: 1900, peak: 0.2, dur: 0.02, ring: 1000 });
    transient(ctx, d, snap, 0.3, 6400);
    tone(ctx, d, snap, { type: "sine", f0: 150, f1: 62, dur: 0.2, peak: 0.26 });
    for (const f of [2093, 4186, 5274]) tone(ctx, d, snap, { type: "sine", f0: f, dur: 0.7, peak: 0.05, attack: 0.002 });
  } else if (skin === "energyLauncher") {
    // 포신이 꺾이는 "철컥", 약실이 도는 틱틱, 닫히는 "탁", 코일 다섯이 차례로 켜지는 오르는 삐 소리, 구슬이 맺히는 "우웅"(0.8초).
    clack(ctx, d, t, { freq: 1400, peak: 0.15, dur: 0.02, ring: 600 });
    for (let i = 0; i < 6; i++) clack(ctx, d, t + 0.08 + i * 0.045, { freq: 2400 + i * 120, peak: 0.045, dur: 0.008 });
    const shut = t + 0.42;
    clack(ctx, d, shut, { freq: 1000, peak: 0.2, dur: 0.03 });
    tone(ctx, d, shut, { type: "sine", f0: 140, f1: 60, dur: 0.16, peak: 0.24 });
    [880, 1109, 1319, 1661, 1976].forEach((f, i) => tone(ctx, d, t + 0.48 + i * 0.04, { type: "square", f0: f, dur: 0.05, peak: 0.025, attack: 0.002 }));
    tone(ctx, d, t + 0.68, { type: "sine", f0: 180, f1: 520, dur: 0.3, peak: 0.12, attack: 0.05 });
    noiseHit(ctx, d, t + 0.7, { dur: 0.16, kind: "crackle", type: "highpass", freq: 3000, peak: 0.08, attack: 0.01 });
  } else if (skin === "crystalStrongGun") {
    // 실린더가 돌며 약실 여섯이 차례로 켜지는 "틱"과 올라가는 음, 빛이 총열을 달려 나가는 소리와 "챙"(0.75초).
    [1568, 1760, 2093, 2349, 2794, 3136].forEach((f, i) => {
      const at = 0.11 + i * 0.08;
      clack(ctx, d, t + at, { freq: 2800 + i * 260, peak: 0.08, dur: 0.008 });
      tone(ctx, d, t + at, { type: "sine", f0: f, dur: 0.28, peak: 0.05, attack: 0.002 });
    });
    noiseHit(ctx, d, t + 0.52, { dur: 0.16, kind: "pink", type: "bandpass", freq: 2600, sweepTo: 7200, q: 1.4, peak: 0.07, attack: 0.03 });
    tone(ctx, d, t + 0.64, { type: "sine", f0: 4186, dur: 0.5, peak: 0.05, attack: 0.002 });
    tone(ctx, d, t + 0.64, { type: "sine", f0: 3136, dur: 0.4, peak: 0.04, attack: 0.002 });
  } else if (skin === "crystalSpring") {
    // 결정이 뒤에서 앞으로 한 조각씩 자라는 "틱틱틱"이 올라가다(0~0.3초) 꽃이 피며 맑게 울린다(0.36초).
    for (let i = 0; i < 8; i++) {
      clack(ctx, d, t + 0.02 + i * 0.035, { freq: 2600 + i * 320, peak: 0.05, dur: 0.006 });
    }
    noiseHit(ctx, d, t, { dur: 0.32, kind: "pink", type: "bandpass", freq: 1800, sweepTo: 6000, q: 1.4, peak: 0.05, attack: 0.08 });
    [2093, 2637, 3136, 4186].forEach((f, i) => {
      tone(ctx, d, t + 0.34 + i * 0.03, { type: "sine", f0: f, dur: 0.55 - i * 0.08, peak: 0.05, attack: 0.002 });
    });
  } else if (skin === "crystalScythe") {
    // 빛이 모이며 차오르는 맑은 쉿 소리(0~0.4초), 날이 자라는 "까드득", 가시가 돋는 "틱" 여섯, 다 자라면 큰 유리 종(0.44초).
    noiseHit(ctx, d, t, { dur: 0.42, kind: "pink", type: "bandpass", freq: 1200, sweepTo: 7000, q: 1.6, peak: 0.08, attack: 0.3 });
    tone(ctx, d, t, { type: "sine", f0: 880, f1: 1760, dur: 0.42, peak: 0.03, attack: 0.3 });
    for (let i = 0; i < 6; i++) clack(ctx, d, t + 0.1 + i * 0.022, { freq: 1800 + i * 200, peak: 0.06, dur: 0.01 });
    for (let i = 0; i < 6; i++) clack(ctx, d, t + 0.32 + i * 0.035, { freq: 3600 + i * 400, peak: 0.05, dur: 0.006 });
    const bell = t + 0.44;
    transient(ctx, d, bell, 0.2, 7000);
    tone(ctx, d, bell, { type: "sine", f0: 196, f1: 120, dur: 0.4, peak: 0.16 });
    for (const [f0, dur, peak] of [[1046.5, 1.4, 0.07], [1568, 1.2, 0.06], [2093, 1, 0.05], [3136, 0.8, 0.04], [4186, 0.6, 0.03]]) {
      tone(ctx, d, bell, { type: "sine", f0, dur, peak, attack: 0.002 });
    }
  } else if (skin === "crystalKnife") {
    // 조각이 하나씩 날아와 박히는 "틱" 다섯과 올라가는 음, 다 맞물리면 빛이 날을 타고 지나가는 소리(0.8초).
    [1760, 2093, 2349, 2794, 3520].forEach((f, i) => {
      const at = 0.2 + i * 0.085;
      clack(ctx, d, t + at, { freq: 3000 + i * 300, peak: 0.08, dur: 0.008 });
      tone(ctx, d, t + at, { type: "sine", f0: f, dur: 0.34, peak: 0.055, attack: 0.002 });
    });
    noiseHit(ctx, d, t + 0.56, { dur: 0.24, kind: "pink", type: "bandpass", freq: 3200, sweepTo: 7000, q: 1.4, peak: 0.06, attack: 0.04 });
    tone(ctx, d, t + 0.6, { type: "sine", f0: 4186, dur: 0.46, peak: 0.04, attack: 0.004 });
  } else if (skin === "ultimateKnife") {
    // 달빛 칼(1초) — viewmodel.js의 꺼내기와 같은 시각표다. 달무리 고리가 펼쳐지며 도는 "위잉"(0~0.36초), 날이 뿌리부터
    // 그려지며 차오르는 맑은 음(0.16~0.7초), 날끝 별빛의 "팅"과 화음(0.7초), 빛이 날을 따라 달리는 숨(0.72초~).
    noiseHit(ctx, d, t, { dur: 0.42, kind: "pink", type: "bandpass", freq: 700, sweepTo: 3200, q: 2.2, peak: 0.07, attack: 0.08 });
    tone(ctx, d, t, { type: "triangle", f0: 220, f1: 660, dur: 0.38, peak: 0.035, attack: 0.05 });
    for (let i = 0; i < 4; i++) clack(ctx, d, t + 0.05 + i * 0.07, { freq: 3600 + i * 400, peak: 0.035, dur: 0.006 });
    tone(ctx, d, t + 0.16, { type: "sine", f0: 659.25, f1: 2637, dur: 0.56, peak: 0.045, attack: 0.3, glide: 0.95 });
    tone(ctx, d, t + 0.16, { type: "sine", f0: 662, f1: 2649, dur: 0.56, peak: 0.03, attack: 0.3, glide: 0.95 });
    noiseHit(ctx, d, t + 0.16, { dur: 0.56, kind: "pink", type: "bandpass", freq: 1600, sweepTo: 7200, q: 1.8, peak: 0.05, attack: 0.4 });
    const glint = t + 0.7;
    transient(ctx, d, glint, 0.16, 8000);
    for (const [f0, dur, peak] of [[2637, 1.3, 0.06], [3322, 1.1, 0.05], [3951, 0.95, 0.045], [4978, 0.8, 0.035], [5274, 0.7, 0.03]]) {
      tone(ctx, d, glint, { type: "sine", f0, dur, peak, attack: 0.002 });
    }
    tone(ctx, d, glint, { type: "sine", f0: 164.8, f1: 82.4, dur: 0.5, peak: 0.12 });
    noiseHit(ctx, d, t + 0.72, { dur: 0.3, kind: "pink", type: "highpass", freq: 4200, sweepTo: 9000, q: 0.8, peak: 0.05, attack: 0.08 });
  } else if (skin === "ultimateSniper") {
    // 얼티밋 스나이퍼(1.1초) — viewmodel.js의 꺼내기와 같은 시각표다. 빛이 뒤에서 앞으로 차오르는 일곱 음의 오름(0.08~0.55초)과
    // 밑에 깔리는 차오름 바람, 금 받침대가 펼쳐지는 "찰칵 · 찰칵"과 프리즘이 도는 "위잉"(0.33~0.6초), 맞물리는 순간(0.66초)의
    // "쿵"과 넓게 피어나는 유리 화음.
    noiseHit(ctx, d, t + 0.06, { dur: 0.52, kind: "pink", type: "bandpass", freq: 500, sweepTo: 4200, q: 1.6, peak: 0.07, attack: 0.3 });
    [523.25, 587.33, 659.25, 783.99, 880, 987.77, 1046.5].forEach((f, i) => {
      tone(ctx, d, t + 0.08 + i * 0.066, { type: "sine", f0: f, dur: 0.42, peak: 0.042, attack: 0.004 });
      tone(ctx, d, t + 0.08 + i * 0.066, { type: "triangle", f0: f * 2, dur: 0.22, peak: 0.012, attack: 0.002 });
    });
    clack(ctx, d, t + 0.36, { freq: 2400, peak: 0.1, dur: 0.016, ring: 900 });
    clack(ctx, d, t + 0.43, { freq: 2600, peak: 0.1, dur: 0.016, ring: 960 });
    tone(ctx, d, t + 0.33, { type: "triangle", f0: 320, f1: 1400, dur: 0.32, peak: 0.03, attack: 0.08, glide: 1 });
    const lock = t + 0.66;
    transient(ctx, d, lock, 0.34, 5200);
    tone(ctx, d, lock, { type: "sine", f0: 140, f1: 48, dur: 0.32, peak: 0.3 });
    for (const [f, peak] of [[1046.5, 0.05], [1318.5, 0.045], [1568, 0.04], [2093, 0.035], [2637, 0.028], [3136, 0.02]]) {
      tone(ctx, d, lock + 0.01, { type: "sine", f0: f, dur: 1.1, peak, attack: 0.004 });
    }
    noiseHit(ctx, d, lock + 0.02, { dur: 0.6, kind: "pink", type: "highpass", freq: 5000, sweepTo: 9000, q: 0.8, peak: 0.045, attack: 0.04 });
  } else if (skin === "moonPalaceBow" || skin === "eclipseLauncher") {
    // 달빛 뽑기 레전드(0.9초) — viewmodel.js의 꺼내기와 같은 시각표: 달이 떠오르는 맑은 상승음(0.05~0.5초), 고리가 펼쳐지는
    // "위잉"(0.25~0.75초), 다 펼쳐지면 은은한 종. 월식 런처는 마지막에 낮은 울림이 한 번 더 깔린다.
    tone(ctx, d, t + 0.05, { type: "sine", f0: 392, f1: 1568, dur: 0.48, peak: 0.05, attack: 0.3, glide: 1 });
    noiseHit(ctx, d, t + 0.25, { dur: 0.5, kind: "pink", type: "bandpass", freq: 900, sweepTo: 3600, q: 2, peak: 0.06, attack: 0.15 });
    for (const [f, peak] of [[1318.5, 0.05], [1975.5, 0.045], [2637, 0.035]]) tone(ctx, d, t + 0.72, { type: "sine", f0: f, dur: 1.1, peak, attack: 0.002 });
    if (skin === "eclipseLauncher") tone(ctx, d, t + 0.7, { type: "sine", f0: 82.4, f1: 55, dur: 0.6, peak: 0.2 });
  } else if (skin === "crystalBow") {
    // 빛이 활대를 타고 오르는 맑은 소리.
    [1760, 2349, 2794, 3520].forEach((f, i) => {
      tone(ctx, d, t + i * 0.08, { type: "sine", f0: f, dur: 0.4, peak: 0.05, attack: 0.004 });
    });
  } else if (skin === "crystalMinigun") {
    // 결정이 자라는 맑은 소리가 차오르다 총구에서 "챙" 하고 울린다.
    [1047, 1319, 1568, 2093, 2637, 3136].forEach((f, i) => {
      tone(ctx, d, t + i * 0.055, { type: "sine", f0: f, dur: 0.34, peak: 0.05, attack: 0.004 });
    });
    noiseHit(ctx, d, t, { dur: 0.42, kind: "pink", type: "highpass", freq: 2600, sweepTo: 7200, q: 0.7, peak: 0.05, attack: 0.16 });
    transient(ctx, d, t + 0.42, 0.26, 7000);
    for (const f of [2093, 4186, 5274]) tone(ctx, d, t + 0.42, { type: "sine", f0: f, dur: 0.7, peak: 0.05, attack: 0.002 });
  } else if (skin === "voidFlamethrower") {
    // 사방의 공기가 빨려 들고, 낮게 "쿵" 하며 소용돌이가 깨어난다.
    noiseHit(ctx, d, t, { dur: 0.4, kind: "pink", type: "bandpass", freq: 400, sweepTo: 2600, q: 1.4, peak: 0.15, attack: 0.14 });
    tone(ctx, d, t, { type: "sawtooth", f0: 70, f1: 240, dur: 0.38, peak: 0.06, attack: 0.1 });
    tone(ctx, d, t + 0.42, { type: "sine", f0: 120, f1: 40, dur: 0.34, peak: 0.34 });
    transient(ctx, d, t + 0.42, 0.3, 2600);
  } else if (skin === "auroraBow") {
    // 얼음이 맑게 쓸려 올라가는 소리.
    [1568, 2093, 2637, 3136, 4186].forEach((f, i) => {
      tone(ctx, d, t + i * 0.07, { type: "sine", f0: f, dur: 0.46, peak: 0.045, attack: 0.004 });
    });
    noiseHit(ctx, d, t, { dur: 0.5, kind: "pink", type: "highpass", freq: 3600, sweepTo: 7000, q: 0.7, peak: 0.05, attack: 0.1 });
  } else if (skin === "cyberSpray") {
    // 전원이 끊겨 들어오는 "지직", 올라가는 전자음, 총열이 맞물리는 "철컥".
    noiseHit(ctx, d, t, { dur: 0.2, kind: "crackle", type: "highpass", freq: 2800, q: 0.7, peak: 0.12, attack: 0.002 });
    tone(ctx, d, t + 0.05, { type: "sawtooth", f0: 180, f1: 1400, dur: 0.3, peak: 0.05, attack: 0.02 });
    clack(ctx, d, t + 0.36, { freq: 1100, peak: 0.16, dur: 0.024 });
    tone(ctx, d, t + 0.4, { type: "sine", f0: 1760, dur: 0.1, peak: 0.07, attack: 0.002 });
  } else if (skin === "angelPistol" || skin === "angelRpg") {
    // 하프가 쓸려 올라가고 합창이 내려앉다가, 날개가 접히는 순간(0.5초) 종이 맑게 울린다.
    [659.25, 783.99, 987.77, 1318.5, 1568, 1975.5].forEach((f, i) => {
      tone(ctx, d, t + i * 0.04, { type: "triangle", f0: f, dur: 0.6, peak: 0.06, attack: 0.002 });
    });
    angelChoir(ctx, d, t + 0.06, [392, 494, 587], 0.5, 0.09);
    noiseHit(ctx, d, t + 0.1, { dur: 0.3, kind: "pink", type: "bandpass", freq: 700, sweepTo: 2400, q: 1.1, peak: 0.1, attack: 0.1 });
    const hit = t + 0.5;
    for (const [f0, dur, peak] of [[1568, 0.9, 0.07], [2349, 0.7, 0.05], [3136, 0.5, 0.035]]) {
      tone(ctx, d, hit, { type: "sine", f0, dur, peak, attack: 0.002 });
    }
  } else if (skin === "reaperScythe") {
    // 눈에 불이 붙고(0~0.2초) 합창이 차오르다 날이 펼쳐지는 순간(0.42초) 큰 종이 한 번 울린다.
    noiseHit(ctx, d, t, { dur: 0.42, kind: "crackle", type: "bandpass", freq: 1500, q: 0.8, peak: 0.22, attack: 0.1 });
    noiseHit(ctx, d, t + 0.1, { dur: 0.32, kind: "pink", type: "bandpass", freq: 300, sweepTo: 2000, q: 1.2, peak: 0.16, attack: 0.1 });
    const choir = ctx.createBiquadFilter();
    choir.type = "bandpass";
    choir.frequency.value = 820;
    choir.Q.value = 1.6;
    choir.connect(d);
    for (const f of [196, 233, 294, 197]) tone(ctx, choir, t + 0.04, { type: "sawtooth", f0: f, f1: f * 1.5, dur: 0.42, peak: 0.1, attack: 0.2 });
    const toll = t + 0.42;
    transient(ctx, d, toll, 0.26, 1800);
    tone(ctx, d, toll, { type: "sine", f0: 130, f1: 40, dur: 0.4, peak: 0.34 }); // 땅이 울린다
    for (const [f0, dur, peak] of [[98, 1.6, 0.26], [196, 1.4, 0.15], [233, 1.2, 0.1], [392, 1, 0.07], [587, 0.7, 0.035], [932, 0.5, 0.02]]) {
      tone(ctx, d, toll, { type: "sine", f0, dur, peak, attack: 0.003 });
    }
  } else if (skin === "voidMedkit") {
    // 틈이 열리며 상자가 자라 나오고(0~0.3초), 문이 벌어졌다가 닫히는 "철컥"(0.56초)에 십자가 켜진다.
    noiseHit(ctx, d, t, { dur: 0.42, kind: "pink", type: "bandpass", freq: 320, sweepTo: 2200, q: 1.5, peak: 0.15, attack: 0.16 });
    tone(ctx, d, t, { type: "sine", f0: 64, f1: 190, dur: 0.4, peak: 0.2, attack: 0.08 });
    tone(ctx, d, t + 0.05, { type: "sine", f0: 1760, f1: 1320, dur: 0.5, peak: 0.024, attack: 0.04 });
    clack(ctx, d, t + 0.22, { freq: 700, peak: 0.1, dur: 0.03 });
    const shut = t + 0.56;
    clack(ctx, d, shut, { freq: 480, peak: 0.24, dur: 0.04 });
    tone(ctx, d, shut, { type: "sine", f0: 130, f1: 46, dur: 0.34, peak: 0.3 });
    tone(ctx, d, shut + 0.02, { type: "triangle", f0: 880, dur: 0.5, peak: 0.04, attack: 0.002 });
    tone(ctx, d, shut + 0.05, { type: "triangle", f0: 1318.5, dur: 0.55, peak: 0.03, attack: 0.002 });
  } else if (skin === "voidLauncher") {
    noiseHit(ctx, d, t, { dur: 0.4, kind: "pink", type: "bandpass", freq: 400, sweepTo: 3000, q: 1.4, peak: 0.16, attack: 0.14 });
    tone(ctx, d, t, { type: "sawtooth", f0: 80, f1: 300, dur: 0.4, peak: 0.06, attack: 0.1 });
    const hit = t + 0.46;
    tone(ctx, d, hit, { type: "sine", f0: 120, f1: 34, dur: 0.46, peak: 0.42 });
    transient(ctx, d, hit, 0.36, 3000);
    tone(ctx, d, hit, { type: "sine", f0: 1760, f1: 1400, dur: 0.5, peak: 0.03, attack: 0.006 });
  } else {
    clack(ctx, d, t, { freq: 900, peak: 0.14, dur: 0.03 });
    noiseHit(ctx, d, t + 0.02, { dur: 0.34, kind: "crackle", type: "bandpass", freq: 2200, q: 0.8, peak: 0.28, attack: 0.02 });
    tone(ctx, d, t + 0.02, { type: "sawtooth", f0: 72, f1: 120, dur: 0.28, peak: 0.16, attack: 0.03 });
    const snap = t + 0.33;
    transient(ctx, d, snap, 0.5, 3400);
    tone(ctx, d, snap, { type: "sine", f0: 130, f1: 44, dur: 0.3, peak: 0.36 });
    tone(ctx, d, snap, { type: "triangle", f0: 680, f1: 650, dur: 0.2, peak: 0.05, attack: 0.001 });
  }
}
// 꺼낼 때 전용 소리가 나는 스킨 — 레전드 전부와 몇몇 신성. 발리송은 동작마다 소리를 낸다(playReloadSound의 balisong*).
const LEGEND_DRAW = new Set(["energyLauncher", "dragonStopper", "moonPalaceBow", "eclipseLauncher", "ultimateKnife", "ultimateSniper", "crystalSpring", "crystalScythe", "crystalBombLauncher", "crystalBow", "crystalKnife", "crystalStrongGun", "crystalMinigun", "demonPaintball", "voidFlamethrower", "auroraBow", "angelRpg", "cyberSpray", "cyberBomb", "computerMedkit", "meowMedkit", "pixelPaintball", "pixelBombLauncher", "angelBow", "demonBow", "voidLauncher", "demonSpray", "voidMedkit", "reaperScythe", "angelPistol", "dragonSniper"]);

const LEGEND_RELOAD = new Set(["energyVent", "energyEject", "energyLink", "energySeat", "energyCells", "energyCharge", "prismWake", "prismEject", "prismShatter", "prismForm", "prismSeat", "prismInfuse", "prismSurge", "prismBolt", "prismReady", "prismTwirl", "eclipseOpen", "eclipseGather", "eclipseSeat", "eclipseRing", "ultimateHum", "ultimateAlign", "crystalCrack", "crystalShatter", "crystalGather", "crystalSeat", "crystalGrow", "crystalHum", "cyberBreak", "cyberShell", "cyberSeal", "balisongLock", "arcadeCoin", "arcadeHatch", "arcadeDrop0", "arcadeDrop1", "arcadeDrop2", "arcadeDrop3", "arcadeDrop4", "arcadeShut", "arcadeReady", "dragonWake", "dragonMagOut", "dragonMagIn", "dragonInhale", "dragonBolt", "dragonRoar", "dragonFold", "voidBreak", "voidDrain", "voidSeal", "angelRelease", "angelDescend", "angelWing", "angelForge", "angelSeal", "railOpen", "railChargeStart", "railLock", "forgeOpen", "forgeDraw", "forgeSnap", "forgeLock", "mawOpen", "hellBelch", "shellBurn", "mawSnap"]); // 레전드 재장전은 공간을 크게 울린다
// 고양이가 정말 우는 소리 — "미이야오". 입이 닫힌 "미"에서 벌어지는 "야"를 지나 다시 오므라드는 "오"로, 세 공명대가 움직이고
// 음높이는 올라갔다 내려온다. 아래의 meowVoice보다 비싸서 미야옹 스킨에만 쓴다.
function catMeow(ctx, d, t, { k = 1, peak = 0.26, len = 0.62 } = {}) {
  const osc = ctx.createOscillator();
  osc.type = "sawtooth";
  osc.frequency.setValueAtTime(540 * k, t);
  osc.frequency.linearRampToValueAtTime(790 * k, t + len * 0.3);
  osc.frequency.linearRampToValueAtTime(700 * k, t + len * 0.58);
  osc.frequency.exponentialRampToValueAtTime(390 * k, t + len);
  const amp = ctx.createGain();
  amp.gain.setValueAtTime(0, t);
  amp.gain.linearRampToValueAtTime(peak * 0.55, t + len * 0.1);
  amp.gain.linearRampToValueAtTime(peak, t + len * 0.34);
  amp.gain.setValueAtTime(peak, t + len * 0.6);
  amp.gain.linearRampToValueAtTime(0, t + len);
  amp.connect(d);
  for (const [[a, b, c], q, gain] of [[[380, 1080, 640], 8, 1], [[2300, 1750, 1020], 9, 0.6], [[3350, 3050, 2700], 11, 0.24]]) {
    const band = ctx.createBiquadFilter();
    band.type = "bandpass";
    band.Q.value = q;
    band.frequency.setValueAtTime(a, t);
    band.frequency.linearRampToValueAtTime(b, t + len * 0.36);
    band.frequency.linearRampToValueAtTime(c, t + len * 0.96);
    const level = ctx.createGain();
    level.gain.value = gain;
    osc.connect(band).connect(level).connect(amp);
  }
  osc.start(t);
  osc.stop(t + len + 0.02);
  noiseHit(ctx, d, t, { dur: len, kind: "pink", type: "bandpass", freq: 2400, q: 1, peak: peak * 0.05, attack: 0.06 }); // 숨소리
}
// 그르렁 — 낮은 숨이 1초에 26번 떤다. 잡음 하나를 떨게 하므로 여러 번 쳐도 노드가 적다.
function catPurr(ctx, d, t, dur, peak) {
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffers(ctx).brown;
  src.loop = true;
  const low = ctx.createBiquadFilter();
  low.type = "lowpass";
  low.frequency.value = 340;
  low.Q.value = 0.8;
  const pulse = ctx.createGain();
  pulse.gain.value = 0.55;
  const lfo = ctx.createOscillator();
  lfo.type = "sawtooth";
  lfo.frequency.value = 26;
  const depth = ctx.createGain();
  depth.gain.value = 0.5;
  lfo.connect(depth).connect(pulse.gain);
  const env = ctx.createGain();
  envelope(ctx, env.gain, t, peak, 0.12, dur);
  src.connect(low).connect(pulse).connect(env).connect(d);
  src.start(t, Math.random() * 1.5);
  src.stop(t + dur + 0.05);
  lfo.start(t);
  lfo.stop(t + dur + 0.05);
}
// 고양이 울음 — 목청 대역 둘로 톱니파를 깎는다. k는 음높이 배수다.
function meowVoice(ctx, d, t, k, peak) {
  for (const [freq, q, gain] of [[1050, 3, 1], [2500, 4, 0.5]]) {
    const voice = ctx.createBiquadFilter();
    voice.type = "bandpass";
    voice.frequency.value = freq;
    voice.Q.value = q;
    const level = ctx.createGain();
    level.gain.value = gain;
    voice.connect(level).connect(d);
    tone(ctx, voice, t, { type: "sawtooth", f0: 460 * k, f1: 780 * k, dur: 0.17, peak, attack: 0.03 });
    tone(ctx, voice, t + 0.15, { type: "sawtooth", f0: 780 * k, f1: 420 * k, dur: 0.33, peak, attack: 0.02 });
  }
}
// 에이캇 돌격소총의 재장전 끝 — 장전손잡이를 놓으면 고양이가 "냐아옹" 하고 운다.
export function playAkatMeow() {
  const ctx = readyContext();
  if (!ctx) return;
  meowVoice(ctx, output(ctx, { send: 0.16 }), ctx.currentTime, jitter(0.05), 0.34);
}

export function playReloadSound(name, weaponId) {
  const ctx = readyContext();
  if (!ctx) return;
  const d = output(ctx, { send: LEGEND_RELOAD.has(name) ? 0.55 : 0.07 });
  const t = ctx.currentTime;
  const k = (RELOAD_PITCH[weaponId] ?? 1) * jitter(0.05);
  switch (name) {
    // 무기 살펴보기(src/inspectAnim.js) — 손을 드는 옷 스침, 굴릴 때 손 안에서 나는 금속 딸깍, 칼을 던지는 휙과 받는 탁, 주먹 너클,
    // 내려놓는 스침과 딸깍, 얼티밋 전용 동작의 반짝임. 무기마다 RELOAD_PITCH로 음높이가 조금씩 다르다.
    case "inspectRaise":
      noiseHit(ctx, d, t, { dur: 0.22, kind: "pink", type: "bandpass", freq: 1400, sweepTo: 2600, q: 0.9, peak: 0.05, attack: 0.06 });
      clack(ctx, d, t + 0.16, { freq: 2400 * k, peak: 0.05, dur: 0.012 });
      break;
    case "inspectFlip":
      noiseHit(ctx, d, t, { dur: 0.16, kind: "pink", type: "bandpass", freq: 2200, sweepTo: 1200, q: 1.1, peak: 0.045, attack: 0.03 });
      clack(ctx, d, t + 0.1, { freq: 1700 * k, peak: 0.07, dur: 0.016, ring: 900 * k });
      break;
    case "inspectToss":
      noiseHit(ctx, d, t, { dur: 0.3, kind: "pink", type: "bandpass", freq: 900, sweepTo: 3600, sweepTime: 0.18, q: 2.4, peak: 0.06, attack: 0.04 });
      break;
    case "inspectCatch":
      clack(ctx, d, t, { freq: 900 * k, peak: 0.12, dur: 0.02 });
      noiseHit(ctx, d, t, { dur: 0.08, type: "lowpass", freq: 1200, q: 0.7, peak: 0.08, attack: 0.002 });
      break;
    case "inspectKnuckle":
      for (const at of [0, 0.07, 0.13]) clack(ctx, d, t + at, { freq: (1500 + at * 2000) * k, peak: 0.045, dur: 0.008 });
      break;
    case "inspectLower":
      noiseHit(ctx, d, t, { dur: 0.2, kind: "pink", type: "bandpass", freq: 2400, sweepTo: 1100, q: 0.9, peak: 0.04, attack: 0.03 });
      clack(ctx, d, t + 0.14, { freq: 1300 * k, peak: 0.06, dur: 0.014 });
      break;
    case "inspectGrand":
      for (const [f, at] of [[1318.5, 0], [1975.5, 0.09], [2637, 0.18], [3951, 0.27]]) tone(ctx, d, t + at, { type: "sine", f0: f, dur: 0.9, peak: 0.03, attack: 0.004 });
      noiseHit(ctx, d, t, { dur: 0.6, kind: "pink", type: "highpass", freq: 5000, sweepTo: 9000, q: 0.7, peak: 0.035, attack: 0.1 });
      break;
    // 발리송 — 칼의 동작마다 viewmodel.js가 부른다. 꺼내기를 공격으로 끊으면 남은 소리도 같이 끊긴다.
    // 사이버 스프레이 — 꺾이며 김 빠지는 "치익", 전지가 꽂히는 "딸깍", 닫히는 "철컥"과 전자음 둘.
    // 월식 런처 — 달이 돌판처럼 미끄러져 비켜나며 해가 확 드러나고, 빛이 손바닥으로 감겨 들며 차오르고, 검은 달이 입구에 "쿵" 물리고,
    // 다시 해를 가리는 순간 다이아몬드 반지가 맑게 울린다(viewmodel.js · reloadAnim.js의 eclipseRite).
    case "eclipseOpen":
      noiseHit(ctx, d, t, { dur: 0.22, kind: "brown", type: "bandpass", freq: 420, sweepTo: 260, q: 1.2, peak: 0.22, attack: 0.01 });
      noiseHit(ctx, d, t + 0.05, { dur: 0.35, kind: "pink", type: "bandpass", freq: 900, sweepTo: 5200, q: 1.5, peak: 0.1, attack: 0.08 });
      tone(ctx, d, t + 0.06, { type: "sine", f0: 523.25, f1: 1046.5, dur: 0.35, peak: 0.04, attack: 0.08, glide: 0.9 });
      break;
    case "eclipseGather":
      noiseHit(ctx, d, t, { dur: 0.42, kind: "pink", type: "bandpass", freq: 4800, sweepTo: 900, q: 1.6, peak: 0.08, attack: 0.25 });
      [659.25, 987.77, 1318.5, 1975.5].forEach((f, i) => tone(ctx, d, t + i * 0.07, { type: "sine", f0: f, dur: 0.5, peak: 0.035, attack: 0.05 }));
      tone(ctx, d, t, { type: "sine", f0: 55, f1: 82.4, dur: 0.45, peak: 0.14, attack: 0.2 });
      break;
    case "eclipseSeat":
      transient(ctx, d, t, 0.36, 1800);
      clack(ctx, d, t, { freq: 640 * k, peak: 0.22, dur: 0.035 });
      tone(ctx, d, t, { type: "sine", f0: 120, f1: 44, dur: 0.32, peak: 0.36 });
      break;
    case "eclipseRing":
      transient(ctx, d, t, 0.18, 8000);
      for (const [f0, dur, peak] of [[2637, 1.1, 0.06], [3951, 0.9, 0.05], [5274, 0.7, 0.035]]) tone(ctx, d, t, { type: "sine", f0, dur, peak, attack: 0.002 });
      tone(ctx, d, t, { type: "sine", f0: 82.4, f1: 55, dur: 0.6, peak: 0.18 });
      break;
    case "cyberBreak":
      clack(ctx, d, t, { freq: 1300, peak: 0.14, dur: 0.02 });
      noiseHit(ctx, d, t + 0.02, { dur: 0.2, kind: "pink", type: "highpass", freq: 3000, sweepTo: 1500, q: 0.7, peak: 0.1, attack: 0.004 });
      break;
    case "cyberShell":
      clack(ctx, d, t, { freq: 2100, peak: 0.13, dur: 0.012 });
      tone(ctx, d, t + 0.01, { type: "sawtooth", f0: 260, f1: 1100, dur: 0.1, peak: 0.04, attack: 0.01 });
      break;
    case "cyberSeal":
      clack(ctx, d, t, { freq: 900, peak: 0.2, dur: 0.03 });
      tone(ctx, d, t, { type: "sine", f0: 150, f1: 70, dur: 0.14, peak: 0.24 });
      tone(ctx, d, t + 0.05, { type: "sine", f0: 1760, dur: 0.07, peak: 0.07, attack: 0.002 });
      tone(ctx, d, t + 0.12, { type: "sine", f0: 2637, dur: 0.1, peak: 0.07, attack: 0.002 });
      break;
    // 에너지 런처(신성) — 열면 코일이 꺼지며 김이 빠지고, 셀이 꽂히며 번쩍, 닫은 뒤 코일 다섯이 차례로 찬다.
    case "energyVent":
      tone(ctx, d, t, { type: "sawtooth", f0: 1200, f1: 160, dur: 0.22, peak: 0.05, attack: 0.002 });
      noiseHit(ctx, d, t + 0.02, { dur: 0.32, kind: "pink", type: "highpass", freq: 3600, sweepTo: 1800, q: 0.7, peak: 0.12, attack: 0.01 });
      break;
    case "energyEject": // 빈 유리 캡슐 다섯이 튕겨 나가 "찰랑 · 땡그랑" 떨어진다
      for (let i = 0; i < 5; i++) {
        const at = t + i * 0.035 + Math.random() * 0.02;
        clack(ctx, d, at, { freq: 3800 + i * 220, peak: 0.05, dur: 0.008 });
        tone(ctx, d, at + 0.25 + i * 0.03, { type: "sine", f0: 2600 + Math.random() * 1400, dur: 0.12, peak: 0.03, attack: 0.001 });
      }
      break;
    case "energyLink": // 새 묶음이 다가가며 약실과 전기가 이어지는 "지지직" — 점점 높아진다
      noiseHit(ctx, d, t, { dur: 0.26, kind: "crackle", type: "bandpass", freq: 2400, sweepTo: 5200, q: 1.1, peak: 0.07, attack: 0.04 });
      tone(ctx, d, t, { type: "sawtooth", f0: 180, f1: 620, dur: 0.26, peak: 0.03, attack: 0.05 });
      break;
    case "energySeat":
      clack(ctx, d, t, { freq: 2000, peak: 0.16, dur: 0.012 });
      tone(ctx, d, t, { type: "sine", f0: 150, f1: 70, dur: 0.12, peak: 0.18 });
      tone(ctx, d, t + 0.01, { type: "sine", f0: 1760, dur: 0.22, peak: 0.06, attack: 0.002 });
      tone(ctx, d, t + 0.01, { type: "sawtooth", f0: 300, f1: 900, dur: 0.12, peak: 0.03, attack: 0.01 });
      for (let i = 0; i < 6; i++) clack(ctx, d, t + 0.03 + i * 0.03, { freq: 2600 + i * 120, peak: 0.035, dur: 0.006 }); // 약실이 한 바퀴 도는 틱틱
      break;
    case "energyCells": // 캡슐 다섯이 하나씩 켜지는 "핑-핑-핑-핑-핑"
      [1319, 1568, 1760, 2093, 2637].forEach((f, i) => {
        tone(ctx, d, t + i * 0.056, { type: "sine", f0: f, dur: 0.14, peak: 0.05, attack: 0.002 });
        tone(ctx, d, t + i * 0.056, { type: "square", f0: f / 2, dur: 0.04, peak: 0.012, attack: 0.002 });
      });
      break;
    case "energyCharge": // 코일이 차오르는 "삐-삐-삐-삐-삥", 빛이 가속기를 달려 나가는 "슈웅", 구슬이 맺히는 "우웅"
      [988, 1175, 1397, 1661, 1976].forEach((f, i) => tone(ctx, d, t + i * 0.035, { type: "square", f0: f, dur: 0.05, peak: 0.025, attack: 0.002 }));
      noiseHit(ctx, d, t + 0.02, { dur: 0.2, kind: "pink", type: "bandpass", freq: 1200, sweepTo: 5200, q: 1.4, peak: 0.07, attack: 0.03 });
      tone(ctx, d, t + 0.1, { type: "sawtooth", f0: 260, f1: 1400, dur: 0.18, peak: 0.03, attack: 0.02 });
      tone(ctx, d, t + 0.18, { type: "sine", f0: 200, f1: 560, dur: 0.3, peak: 0.1, attack: 0.04 });
      break;
    case "balisongLatch":
      clack(ctx, d, t, { freq: 3400, peak: 0.13, dur: 0.01 });
      clack(ctx, d, t + 0.02, { freq: 2500, peak: 0.08, dur: 0.012 });
      break;
    case "balisongFlip": // 손잡이가 축에서 도는 "차르르륵"
      for (let i = 0; i < 12; i++) {
        const u = i / 11;
        clack(ctx, d, t + 0.02 + 0.3 * u ** 0.8, { freq: 3300 + Math.sin(u * Math.PI) * 1900, peak: 0.05 + Math.sin(u * Math.PI) * 0.04, dur: 0.007 });
      }
      swing(ctx, d, t + 0.02, { freq: 1700, to: 5200, dur: 0.16, peak: 0.13 });
      swing(ctx, d, t + 0.17, { freq: 2300, to: 6400, dur: 0.13, peak: 0.15 });
      break;
    case "balisongToss": // 공중에서 두 바퀴 — 바람을 가르는 소리가 위로 올라갔다 내려온다
      swing(ctx, d, t, { freq: 1500, to: 4200, dur: 0.17, peak: 0.13 });
      swing(ctx, d, t + 0.18, { freq: 4200, to: 1700, dur: 0.17, peak: 0.12 });
      [0.04, 0.14, 0.24, 0.32].forEach((at, i) => clack(ctx, d, t + at, { freq: 4300 - i * 300, peak: 0.03, dur: 0.006 }));
      break;
    case "balisongCatch": // 손바닥에 "탁"
      noiseHit(ctx, d, t, { dur: 0.05, kind: "pink", type: "bandpass", freq: 900, q: 1, peak: 0.2, attack: 0.002 });
      clack(ctx, d, t + 0.006, { freq: 1500, peak: 0.13, dur: 0.018 });
      break;
    case "balisongLock": // 잠기는 "찰칵"과 맑게 남는 금속음
      clack(ctx, d, t, { freq: 2300, peak: 0.2, dur: 0.018 });
      clack(ctx, d, t + 0.035, { freq: 3500, peak: 0.13, dur: 0.012 });
      tone(ctx, d, t + 0.02, { type: "sine", f0: 3729, dur: 0.5, peak: 0.022, attack: 0.002 });
      tone(ctx, d, t + 0.02, { type: "sine", f0: 5274, dur: 0.34, peak: 0.012, attack: 0.002 });
      break;
    case "balisongTick":
      clack(ctx, d, t, { freq: 3000, peak: 0.09, dur: 0.01 });
      break;
    // 공허 런처(레전드) — 발톱이 열리고, 힘이 길게 빨려 들어 음이 올라가다가, 닫히는 충격으로 터진다(재장전 1.7초 기준).
    case "forgeOpen":
      clack(ctx, d, t, { freq: 1200, peak: 0.14, dur: 0.03 });
      tone(ctx, d, t, { type: "sawtooth", f0: 70, f1: 150, dur: 0.22, peak: 0.1, attack: 0.02 });
      tone(ctx, d, t, { type: "sine", f0: 1400, f1: 180, dur: 0.24, peak: 0.1 });
      noiseHit(ctx, d, t, { dur: 0.22, kind: "pink", type: "bandpass", freq: 900, sweepTo: 2400, q: 1.1, peak: 0.1, attack: 0.02 });
      break;
    case "forgeDraw":
      for (const [f0, f1, peak] of [[48, 92, 0.2], [51.5, 98, 0.2], [96, 196, 0.08]]) {
        tone(ctx, d, t, { type: "sine", f0, f1, dur: 0.98, peak, attack: 0.16 });
      }
      tone(ctx, d, t, { type: "sawtooth", f0: 120, f1: 620, dur: 0.98, peak: 0.05, attack: 0.3 });
      noiseHit(ctx, d, t, { dur: 0.98, kind: "pink", type: "bandpass", freq: 400, sweepTo: 3800, sweepTime: 0.95, q: 1.5, peak: 0.2, attack: 0.3 });
      [1319, 1760, 2349, 3136].forEach((f, i) => {
        tone(ctx, d, t + 0.2 + i * 0.2, { type: "sine", f0: f, f1: f * 0.9, dur: 0.46, peak: 0.035, attack: 0.02 });
      });
      break;
    case "forgeSnap":
      transient(ctx, d, t, 0.7, 3200);
      tone(ctx, d, t, { type: "sine", f0: 150, f1: 28, dur: 0.72, peak: 0.66, glide: 0.8 });
      tone(ctx, d, t, { type: "sawtooth", f0: 190, f1: 40, dur: 0.3, peak: 0.2 });
      noiseHit(ctx, d, t, { dur: 0.8, kind: "brown", type: "lowpass", freq: 1000, sweepTo: 90, q: 0.7, peak: 0.6 });
      for (const f of [1760, 2637, 3520]) tone(ctx, d, t + 0.02, { type: "sine", f0: f, f1: f * 0.8, dur: 0.9, peak: 0.04, attack: 0.006 });
      break;
    case "forgeLock":
      clack(ctx, d, t, { freq: 1700, peak: 0.13, dur: 0.02 });
      clack(ctx, d, t + 0.07, { freq: 2300, peak: 0.08, dur: 0.014 });
      break;
    // 악마 스프레이(레전드) — 아가리가 삐걱 벌어지고 불이 뿜어지며, 탄이 지글거리다가 턱이 "쾅" 닫힌다(재장전 0.7초 기준).
    case "mawOpen":
      clack(ctx, d, t, { freq: 900, peak: 0.16, dur: 0.03 });
      tone(ctx, d, t, { type: "sawtooth", f0: 240, f1: 90, dur: 0.16, peak: 0.1, attack: 0.01 });
      break;
    case "hellBelch":
      noiseHit(ctx, d, t, { dur: 0.5, kind: "brown", type: "lowpass", freq: 700, sweepTo: 1500, q: 0.8, peak: 0.42, attack: 0.03 });
      noiseHit(ctx, d, t, { dur: 0.52, kind: "crackle", type: "bandpass", freq: 2100, q: 0.8, peak: 0.34, attack: 0.02 });
      tone(ctx, d, t, { type: "sawtooth", f0: 74, f1: 128, dur: 0.42, peak: 0.2, attack: 0.04 });
      break;
    case "shellBurn":
      noiseHit(ctx, d, t, { dur: 0.16, type: "highpass", freq: 3600, sweepTo: 5400, q: 0.8, peak: 0.1, attack: 0.01 });
      clack(ctx, d, t + 0.03, { freq: 2100, peak: 0.13, dur: 0.016 });
      break;
    case "mawSnap":
      transient(ctx, d, t, 0.6, 3400);
      tone(ctx, d, t, { type: "sine", f0: 140, f1: 38, dur: 0.42, peak: 0.5 });
      for (const f of [620, 1040]) tone(ctx, d, t, { type: "triangle", f0: f, f1: f * 0.96, dur: 0.28, peak: 0.05, attack: 0.001 });
      noiseHit(ctx, d, t, { dur: 0.46, kind: "crackle", type: "bandpass", freq: 2600, sweepTo: 1200, q: 0.8, peak: 0.3, attack: 0.005 });
      noiseHit(ctx, d, t, { dur: 0.3, kind: "brown", type: "lowpass", freq: 1000, sweepTo: 180, q: 0.7, peak: 0.42 });
      break;
    // 에너지 피스톨의 충전 재장전 — 셀이 풀리고, 음이 쭉 올라가며 눈금이 한 칸씩 차고, 다 차면 맑게 터진다.
    case "cellEject":
      clack(ctx, d, t, { freq: 3000, peak: 0.08, dur: 0.012 });
      tone(ctx, d, t, { type: "sine", f0: 1300, f1: 240, dur: 0.22, peak: 0.08 });
      noiseHit(ctx, d, t + 0.01, { dur: 0.2, kind: "pink", type: "highpass", freq: 3000, sweepTo: 1200, q: 0.8, peak: 0.07, attack: 0.01 });
      break;
    case "chargeStart": // 재장전 시간(1.85초)에서 충전 구간만큼 이어진다
      tone(ctx, d, t, { type: "sawtooth", f0: 150, f1: 880, dur: 1.15, peak: 0.05, attack: 0.12 });
      tone(ctx, d, t, { type: "sine", f0: 300, f1: 1760, dur: 1.15, peak: 0.06, attack: 0.12 });
      noiseHit(ctx, d, t, { dur: 1.15, kind: "crackle", type: "bandpass", freq: 3200, q: 0.9, peak: 0.1, attack: 0.25 });
      break;
    case "chargeTick1":
    case "chargeTick2":
    case "chargeTick3": {
      const step = Number(name.at(-1)) - 1;
      const f = [1319, 1760, 2349][step];
      tone(ctx, d, t, { type: "square", f0: f, dur: 0.06, peak: 0.045, attack: 0.002 });
      tone(ctx, d, t, { type: "sine", f0: f * 2, dur: 0.14, peak: 0.03, attack: 0.002 });
      break;
    }
    // 공허 핸드건의 재장전 — 구슬이 꺼지고, 틈이 찢어지며 낮게 울리다가, 닫히면서 터진다.
    case "voidCollapse":
      tone(ctx, d, t, { type: "sine", f0: 1100, f1: 70, dur: 0.24, peak: 0.13 });
      noiseHit(ctx, d, t, { dur: 0.2, kind: "pink", type: "bandpass", freq: 2600, sweepTo: 300, q: 1.2, peak: 0.08, attack: 0.01 });
      break;
    case "riftOpen": // 틈이 찢어지는 소리 + 틈이 열린 동안 이어지는 낮은 맥놀이(재장전 시간 1.85초 기준)
      noiseHit(ctx, d, t, { dur: 0.3, kind: "crackle", type: "bandpass", freq: 1500, sweepTo: 4200, q: 0.9, peak: 0.24, attack: 0.02 });
      for (const f of [58, 62.5]) tone(ctx, d, t + 0.04, { type: "sine", f0: f, f1: f * 1.5, dur: 1, peak: 0.13, attack: 0.1 });
      tone(ctx, d, t + 0.05, { type: "sawtooth", f0: 90, f1: 210, dur: 1, peak: 0.035, attack: 0.15 });
      noiseHit(ctx, d, t + 0.1, { dur: 0.9, kind: "pink", type: "bandpass", freq: 700, sweepTo: 2400, q: 1.6, peak: 0.06, attack: 0.2 });
      break;
    case "voidCellIn":
      clack(ctx, d, t, { freq: 1500, peak: 0.13, dur: 0.02 });
      tone(ctx, d, t, { type: "sine", f0: 240, f1: 120, dur: 0.08, peak: 0.1 });
      break;
    case "riftClose": // 틈이 한 점으로 닫히며 낮게 터지고, 유리 같은 음이 남는다
      transient(ctx, d, t, 0.3, 3000);
      tone(ctx, d, t, { type: "sine", f0: 180, f1: 40, dur: 0.34, peak: 0.26 });
      noiseHit(ctx, d, t, { dur: 0.3, kind: "brown", type: "lowpass", freq: 800, sweepTo: 120, q: 0.8, peak: 0.26 });
      for (const f of [1976, 2960]) tone(ctx, d, t + 0.02, { type: "sine", f0: f, f1: f * 0.84, dur: 0.46, peak: 0.03, attack: 0.008 });
      break;
    // 공허 스프레이(재장전 0.7초 기준) — 꺾이며 공허가 터져 나오고, 약실로 빨려 들었다가, 닫히는 충격에 구슬이 튀어나온다.
    case "voidBreak":
      clack(ctx, d, t, { freq: 800, peak: 0.16, dur: 0.024 });
      tone(ctx, d, t, { type: "sine", f0: 260, f1: 60, dur: 0.14, peak: 0.26 });
      noiseHit(ctx, d, t, { dur: 0.1, kind: "pink", type: "bandpass", freq: 1500, sweepTo: 500, q: 1, peak: 0.2 });
      break;
    case "voidDrain":
      noiseHit(ctx, d, t, { dur: 0.28, kind: "pink", type: "bandpass", freq: 400, sweepTo: 3200, q: 1.5, peak: 0.16, attack: 0.1 });
      for (const f of [120, 124]) tone(ctx, d, t, { type: "sine", f0: f, f1: f * 3.2, dur: 0.28, peak: 0.1, attack: 0.06 });
      break;
    case "voidShellIn":
      clack(ctx, d, t, { freq: 1500, peak: 0.13, dur: 0.018 });
      tone(ctx, d, t, { type: "sine", f0: 1760, f1: 1175, dur: 0.12, peak: 0.04, attack: 0.002 });
      break;
    case "voidSeal":
      transient(ctx, d, t, 0.3, 2800);
      clack(ctx, d, t, { freq: 900, peak: 0.2, dur: 0.026 });
      tone(ctx, d, t, { type: "sine", f0: 150, f1: 46, dur: 0.3, peak: 0.42 });
      tone(ctx, d, t + 0.02, { type: "sine", f0: 1760, f1: 1320, dur: 0.3, peak: 0.03, attack: 0.008 });
      break;
    // 천사 피스톨(레전드, 재장전 1.85초 기준) — 탄창이 빛으로 흩어지고, 합창이 내려앉고, 날개를 치고, 종이 울린다.
    case "angelRelease":
      [2637, 2093, 1568].forEach((f, i) => {
        tone(ctx, d, t + i * 0.035, { type: "triangle", f0: f, dur: 0.3, peak: 0.05, attack: 0.002 });
      });
      noiseHit(ctx, d, t, { dur: 0.22, kind: "pink", type: "highpass", freq: 4200, sweepTo: 2000, q: 0.8, peak: 0.08, attack: 0.01 });
      break;
    case "angelDescend":
      angelChoir(ctx, d, t, [261.6, 329.6, 392, 523.3], 1, 0.1);
      [523.25, 659.25, 783.99, 1046.5, 1318.5, 1568, 2093].forEach((f, i) => {
        tone(ctx, d, t + i * 0.06, { type: "triangle", f0: f, dur: 0.7, peak: 0.05, attack: 0.003 });
      });
      break;
    case "angelWing":
      noiseHit(ctx, d, t, { dur: 0.2, kind: "pink", type: "bandpass", freq: 480, sweepTo: 1300, q: 0.9, peak: 0.22, attack: 0.05 });
      tone(ctx, d, t, { type: "sine", f0: 120, f1: 70, dur: 0.14, peak: 0.12, attack: 0.02 });
      break;
    case "angelForge":
      for (const [i, f] of [1568, 2093, 2637, 3136].entries()) tone(ctx, d, t + i * 0.05, { type: "sine", f0: f, dur: 0.34, peak: 0.05, attack: 0.002 });
      break;
    case "angelSeal":
      transient(ctx, d, t, 0.3, 4000);
      clack(ctx, d, t, { freq: 1900, peak: 0.16, dur: 0.02 });
      tone(ctx, d, t, { type: "sine", f0: 196, f1: 98, dur: 0.3, peak: 0.34 });
      for (const [f0, dur, peak] of [[523.25, 1.2, 0.1], [659.25, 1.1, 0.08], [783.99, 1, 0.07], [1046.5, 0.9, 0.06], [2093, 0.7, 0.04]]) {
        tone(ctx, d, t, { type: "sine", f0, dur, peak, attack: 0.003 });
      }
      break;
    // 에너지 스나이퍼(재장전 3.1초 기준) — 레일이 벌어지며 갇힌 열이 뿜어지고, 코일이 하나씩 깨어나고, 닫히는 충격으로 끝난다.
    // 드래곤 스나이퍼(레전드) — 깨어나 으르렁거리고, 탄창이 타 떨어지고, 숨을 길게 들이쉰 뒤 노리쇠가 닫히며 포효한다(재장전 3.1초 기준).
    // 코인 런처(레전드) — 동전 소리, 뚜껑, 칸마다 높아지는 폭탄 다섯, 닫히는 소리, 준비 완료(재장전 2.5초 기준).
    // 픽셀 페인트볼 건 — 칸이 호퍼를 채울 때마다 한 음씩 올라간다.
    case "paintFill0":
    case "paintFill1":
    case "paintFill2":
    case "paintFill3":
    case "paintFill4":
    case "paintFill5":
      tone(ctx, d, t, { type: "square", f0: 523.25 * 2 ** (Number(name.at(-1)) * (2 / 12)), dur: 0.05, peak: 0.07, attack: 0.001 });
      break;
    case "arcadeCoin":
      clack(ctx, d, t, { freq: 3200, peak: 0.12, dur: 0.012 });
      tone(ctx, d, t, { type: "square", f0: 987.77, dur: 0.07, peak: 0.1, attack: 0.001 });
      tone(ctx, d, t + 0.07, { type: "square", f0: 1318.51, dur: 0.26, peak: 0.1, attack: 0.001 });
      break;
    case "arcadeHatch":
      clack(ctx, d, t, { freq: 1200, peak: 0.16, dur: 0.024 });
      tone(ctx, d, t, { type: "square", f0: 180, f1: 420, dur: 0.12, peak: 0.08, attack: 0.002 });
      break;
    case "arcadeDrop0":
    case "arcadeDrop1":
    case "arcadeDrop2":
    case "arcadeDrop3":
    case "arcadeDrop4": {
      const step = Number(name.at(-1));
      tone(ctx, d, t, { type: "square", f0: [392, 493.88, 587.33, 739.99, 987.77][step], dur: 0.09, peak: 0.1, attack: 0.001 });
      tone(ctx, d, t, { type: "triangle", f0: 150, f1: 62, dur: 0.1, peak: 0.26, attack: 0.001 });
      clack(ctx, d, t, { freq: 900, peak: 0.1, dur: 0.016 });
      break;
    }
    case "arcadeShut":
      clack(ctx, d, t, { freq: 800, peak: 0.24, dur: 0.03 });
      tone(ctx, d, t, { type: "sine", f0: 170, f1: 58, dur: 0.18, peak: 0.28 });
      break;
    case "arcadeReady":
      [523.25, 659.25, 783.99, 1046.5, 1318.51].forEach((f, i) => {
        tone(ctx, d, t + i * 0.05, { type: "square", f0: f, dur: i === 4 ? 0.2 : 0.05, peak: 0.085, attack: 0.001 });
      });
      break;
    // 얼티밋 스나이퍼 재장전(4초, reloadAnim.js의 prismReload · viewmodel.js의 chargeAt과 같은 시각표).
    case "prismWake": // 받침대가 벌어지며 빛이 총열에서 셀로 빠져나가는 내려가는 음, 총 뒤에 마법진이 떠오르는 낮은 울림과 맑은 화음
      clack(ctx, d, t, { freq: 2200, peak: 0.08, dur: 0.014, ring: 1300 });
      tone(ctx, d, t + 0.05, { type: "sine", f0: 65.4, f1: 98, dur: 0.9, peak: 0.12, attack: 0.25, glide: 1 });
      for (const [f, at] of [[1318.5, 0.08], [1975.5, 0.14], [2637, 0.2]]) tone(ctx, d, t + at, { type: "sine", f0: f, dur: 0.8, peak: 0.028, attack: 0.01 });
      tone(ctx, d, t, { type: "sine", f0: 1760, f1: 330, dur: 0.42, peak: 0.05, attack: 0.02, glide: 1 });
      tone(ctx, d, t, { type: "triangle", f0: 880, f1: 165, dur: 0.42, peak: 0.025, attack: 0.02, glide: 1 });
      noiseHit(ctx, d, t, { dur: 0.4, kind: "pink", type: "bandpass", freq: 4200, sweepTo: 700, q: 1.4, peak: 0.05, attack: 0.04 });
      break;
    case "prismEject": // 셀이 튕겨 나오는 "탁"과 유리의 "팅"
      clack(ctx, d, t, { freq: 1600, peak: 0.18, dur: 0.02, ring: 1100 });
      tone(ctx, d, t + 0.01, { type: "sine", f0: 3520, dur: 0.22, peak: 0.04, attack: 0.001 });
      break;
    case "prismShatter": // 손안에서 셀이 산산이 부서진다 — 유리가 터지는 "쨍", 바스러지는 소리, 흩어지는 조각들의 맑은 소리, 밑에 낮은 "훅"
      transient(ctx, d, t, 0.32, 6000);
      noiseHit(ctx, d, t, { dur: 0.5, kind: "crackle", type: "highpass", freq: 3800, q: 0.8, peak: 0.2, attack: 0.002 });
      noiseHit(ctx, d, t, { dur: 0.14, type: "bandpass", freq: 2600, q: 1.2, peak: 0.16, attack: 0.001 });
      tone(ctx, d, t, { type: "sine", f0: 200, f1: 64, dur: 0.26, peak: 0.16 });
      for (let i = 0; i < 16; i++) {
        tone(ctx, d, t + 0.02 + i * 0.035 + Math.random() * 0.025, { type: "sine", f0: 2600 + Math.random() * 3800, dur: 0.2 + Math.random() * 0.15, peak: 0.02 + Math.random() * 0.012, attack: 0.001 });
      }
      for (const at of [0.22, 0.31, 0.42, 0.5]) clack(ctx, d, t + at + Math.random() * 0.03, { freq: 4200 + Math.random() * 1600, peak: 0.035, dur: 0.008 }); // 바닥에 떨어지는 조각
      break;
    case "prismForm": { // 부서진 조각과 빛이 손 위로 소용돌이쳐 되돌아와 새 셀이 빚어진다 — 거꾸로 감기는 유리 소리, 돌며 오르는 반짝임,
      // 차오르는 숨, 완성의 "팅"과 화음(0.36초 뒤)
      noiseHit(ctx, d, t, { dur: 0.34, kind: "crackle", type: "highpass", freq: 3600, q: 0.8, peak: 0.1, attack: 0.3 }); // 바스러짐이 거꾸로 — 커지며 모인다
      for (let i = 0; i < 8; i++) tone(ctx, d, t + 0.3 - i * 0.03, { type: "sine", f0: 2600 + Math.random() * 3200, dur: 0.1, peak: 0.018, attack: 0.001 });
      noiseHit(ctx, d, t, { dur: 0.38, kind: "pink", type: "bandpass", freq: 700, sweepTo: 6400, sweepTime: 0.36, q: 2, peak: 0.07, attack: 0.25 });
      tone(ctx, d, t, { type: "sine", f0: 330, f1: 1320, dur: 0.38, peak: 0.035, attack: 0.2, glide: 1 });
      for (let i = 0; i < 12; i++) {
        tone(ctx, d, t + i * 0.028, { type: "sine", f0: 1046.5 * 2 ** (i / 12), dur: 0.12, peak: 0.018 + i * 0.0015, attack: 0.002 });
      }
      const done = t + 0.36;
      transient(ctx, d, done, 0.22, 7000);
      for (const [f, peak] of [[2093, 0.05], [2637, 0.04], [3136, 0.035], [4186, 0.025]]) tone(ctx, d, done, { type: "sine", f0: f, dur: 0.7, peak, attack: 0.002 });
      tone(ctx, d, done, { type: "sine", f0: 196, f1: 98, dur: 0.24, peak: 0.12 });
      break;
    }
    case "prismSeat": // 빛으로 빚은 셀이 "착" 꽂히고 유리가 맑게 운다
      clack(ctx, d, t, { freq: 900, peak: 0.26, dur: 0.028 });
      tone(ctx, d, t, { type: "sine", f0: 160, f1: 60, dur: 0.22, peak: 0.28 });
      tone(ctx, d, t + 0.01, { type: "sine", f0: 2093, dur: 0.6, peak: 0.04, attack: 0.002 });
      tone(ctx, d, t + 0.01, { type: "sine", f0: 3136, dur: 0.4, peak: 0.022, attack: 0.002 });
      break;
    case "prismInfuse": { // 빛 구슬 일곱이 차례로 셀에서 나와(휙) 총열을 감아 돌고, 제 칸에 들어갈 때마다 도레미파솔라시가 한 음씩 오른다
      noiseHit(ctx, d, t, { dur: 1.1, kind: "pink", type: "bandpass", freq: 400, sweepTo: 3600, sweepTime: 1.1, q: 1.3, peak: 0.06, attack: 0.4 });
      tone(ctx, d, t, { type: "sine", f0: 98, f1: 196, dur: 1.1, peak: 0.1, attack: 0.3, glide: 1 });
      for (const at of [0.08, 0.57]) { // 프리즘이 받침대를 떠나 총열을 한 바퀴씩 도는 "휘잉"
        noiseHit(ctx, d, t + at, { dur: 0.5, kind: "pink", type: "bandpass", freq: 700, sweepTo: 2800, sweepTime: 0.25, q: 3, peak: 0.05, attack: 0.12 });
        noiseHit(ctx, d, t + at + 0.25, { dur: 0.26, kind: "pink", type: "bandpass", freq: 2800, sweepTo: 800, q: 3, peak: 0.035, attack: 0.02 });
      }
      const step = 0.114;
      [523.25, 587.33, 659.25, 698.46, 783.99, 880, 987.77].forEach((f, i) => {
        const go = t + i * step;
        noiseHit(ctx, d, go, { dur: 0.22, kind: "pink", type: "bandpass", freq: 1500 + i * 300, sweepTo: 5200, q: 2.4, peak: 0.03, attack: 0.05 });
        const at = go + 0.24;
        tone(ctx, d, at, { type: "sine", f0: f, dur: 0.4, peak: 0.055, attack: 0.004 });
        tone(ctx, d, at, { type: "triangle", f0: f * 2, dur: 0.22, peak: 0.018, attack: 0.002 });
        clack(ctx, d, at, { freq: 3000 + i * 260, peak: 0.03, dur: 0.006 });
      });
      tone(ctx, d, t + 0.24 + 7 * step, { type: "sine", f0: 1046.5, dur: 0.6, peak: 0.055, attack: 0.004 });
      break;
    }
    case "prismSurge": // 흰 서지가 총열을 달린다 — 0.18초 동안 치솟는 "위이잉"과 전기 튀는 소리, 끝에 받침대가 프리즘을 "철컥" 붙든다
      tone(ctx, d, t, { type: "sawtooth", f0: 220, f1: 1760, dur: 0.19, peak: 0.05, attack: 0.03, glide: 1 });
      tone(ctx, d, t, { type: "sine", f0: 440, f1: 3520, dur: 0.19, peak: 0.04, attack: 0.03, glide: 1 });
      noiseHit(ctx, d, t, { dur: 0.2, kind: "crackle", type: "bandpass", freq: 2400, sweepTo: 7000, q: 1, peak: 0.08, attack: 0.05 });
      clack(ctx, d, t + 0.18, { freq: 1300, peak: 0.24, dur: 0.026, ring: 1500 });
      transient(ctx, d, t + 0.18, 0.28, 5200);
      break;
    case "prismBolt": // 금 노리쇠 — 맑게 당겨지고(지금) 불꽃이 튀며, 0.2초 뒤 "착" 닫힌다
      clack(ctx, d, t, { freq: 1700, peak: 0.2, dur: 0.02, ring: 1300 });
      noiseHit(ctx, d, t + 0.02, { dur: 0.14, kind: "crackle", type: "highpass", freq: 5200, q: 0.8, peak: 0.07, attack: 0.004 });
      noiseHit(ctx, d, t + 0.02, { dur: 0.1, kind: "pink", type: "bandpass", freq: 6200, q: 2, peak: 0.05, attack: 0.004 });
      clack(ctx, d, t + 0.2, { freq: 1100, peak: 0.26, dur: 0.024 });
      break;
    case "prismReady": // 준비 완료 — "쿵"과 일곱 빛깔 부채가 펼쳐지는 유리 화음, 마법진이 커지며 흩어지는 바람과 반짝임
      transient(ctx, d, t, 0.5, 5200);
      tone(ctx, d, t, { type: "sine", f0: 150, f1: 42, dur: 0.5, peak: 0.38 });
      noiseHit(ctx, d, t + 0.02, { dur: 0.7, kind: "pink", type: "highpass", freq: 3000, sweepTo: 9000, q: 0.7, peak: 0.05, attack: 0.08 });
      for (let i = 0; i < 10; i++) tone(ctx, d, t + 0.1 + i * 0.04, { type: "sine", f0: 4186 * 2 ** (-(i % 7) / 12), dur: 0.3, peak: 0.016, attack: 0.001 });
      for (const [f, peak] of [[1046.5, 0.05], [1318.5, 0.045], [1568, 0.04], [2093, 0.035], [2637, 0.03], [3136, 0.022], [4186, 0.015]]) {
        tone(ctx, d, t + 0.01, { type: "sine", f0: f, dur: 1.0, peak, attack: 0.004 });
      }
      noiseHit(ctx, d, t, { dur: 0.5, kind: "pink", type: "bandpass", freq: 1200, sweepTo: 7000, q: 1, peak: 0.07, attack: 0.03 });
      break;
    case "prismTwirl": // 총이 제 축으로 한 바퀴 구른다 — 휘감아 도는 바람(0.4초)과 끝에 맑은 "팅"
      noiseHit(ctx, d, t, { dur: 0.42, kind: "pink", type: "bandpass", freq: 900, sweepTo: 3400, sweepTime: 0.22, q: 2.6, peak: 0.07, attack: 0.08 });
      noiseHit(ctx, d, t + 0.18, { dur: 0.24, kind: "pink", type: "bandpass", freq: 3400, sweepTo: 1000, q: 2.6, peak: 0.05, attack: 0.02 });
      tone(ctx, d, t + 0.4, { type: "sine", f0: 3136, dur: 0.45, peak: 0.035, attack: 0.002 });
      tone(ctx, d, t + 0.4, { type: "sine", f0: 4186, dur: 0.3, peak: 0.02, attack: 0.002 });
      break;
    case "dragonWake":
      tone(ctx, d, t, { type: "sawtooth", f0: 56, f1: 112, dur: 0.5, peak: 0.13, attack: 0.08 });
      tone(ctx, d, t, { type: "sawtooth", f0: 60, f1: 104, dur: 0.5, peak: 0.13, attack: 0.08 });
      noiseHit(ctx, d, t, { dur: 0.4, kind: "pink", type: "bandpass", freq: 380, sweepTo: 1500, q: 0.9, peak: 0.16, attack: 0.08 });
      break;
    case "dragonMagOut":
      clack(ctx, d, t, { freq: 1300, peak: 0.16, dur: 0.024 });
      noiseHit(ctx, d, t, { dur: 0.5, kind: "crackle", type: "bandpass", freq: 2300, q: 0.8, peak: 0.16, attack: 0.02 });
      break;
    case "dragonMagIn":
      clack(ctx, d, t, { freq: 800, peak: 0.26, dur: 0.03 });
      tone(ctx, d, t, { type: "sine", f0: 170, f1: 60, dur: 0.2, peak: 0.3 });
      noiseHit(ctx, d, t, { dur: 0.3, kind: "pink", type: "highpass", freq: 3200, sweepTo: 1200, q: 0.7, peak: 0.1, attack: 0.002 }); // 달군 쇠가 식는 소리
      break;
    case "dragonInhale":
      noiseHit(ctx, d, t, { dur: 0.92, kind: "pink", type: "bandpass", freq: 300, sweepTo: 3200, sweepTime: 0.9, q: 1, peak: 0.24, attack: 0.3 });
      tone(ctx, d, t, { type: "sine", f0: 44, f1: 92, dur: 0.92, peak: 0.2, attack: 0.25 });
      tone(ctx, d, t, { type: "sawtooth", f0: 70, f1: 210, dur: 0.92, peak: 0.05, attack: 0.3 });
      break;
    case "dragonBolt":
      clack(ctx, d, t, { freq: 1500, peak: 0.2, dur: 0.02, ring: 1200 });
      clack(ctx, d, t + 0.17, { freq: 1000, peak: 0.26, dur: 0.024 });
      break;
    case "dragonRoar":
      transient(ctx, d, t, 0.7, 2600);
      for (const [f0, f1, peak] of [[150, 58, 0.2], [158, 54, 0.2], [235, 88, 0.1], [78, 40, 0.3]]) {
        tone(ctx, d, t, { type: "sawtooth", f0, f1, dur: 0.72, peak, attack: 0.02 });
      }
      noiseHit(ctx, d, t, { dur: 0.7, kind: "brown", type: "lowpass", freq: 1900, sweepTo: 340, q: 0.7, peak: 0.46, attack: 0.008 });
      noiseHit(ctx, d, t + 0.02, { dur: 0.7, kind: "crackle", type: "bandpass", freq: 2200, q: 0.8, peak: 0.26, attack: 0.02 });
      break;
    case "dragonFold":
      noiseHit(ctx, d, t, { dur: 0.2, kind: "pink", type: "bandpass", freq: 1200, sweepTo: 420, q: 0.9, peak: 0.14, attack: 0.02 });
      clack(ctx, d, t + 0.14, { freq: 1100, peak: 0.2, dur: 0.028 });
      break;
    case "railOpen":
      clack(ctx, d, t, { freq: 900, peak: 0.16, dur: 0.03 });
      tone(ctx, d, t, { type: "sawtooth", f0: 140, f1: 70, dur: 0.2, peak: 0.08 });
      tone(ctx, d, t + 0.02, { type: "sine", f0: 2400, f1: 600, dur: 0.5, peak: 0.04, attack: 0.01 });
      noiseHit(ctx, d, t + 0.02, { dur: 0.9, kind: "pink", type: "highpass", freq: 2400, sweepTo: 900, q: 0.7, peak: 0.2, attack: 0.02 });
      break;
    case "railChargeStart":
      tone(ctx, d, t, { type: "sawtooth", f0: 90, f1: 700, dur: 1.02, peak: 0.055, attack: 0.1 });
      for (const f of [180, 184]) tone(ctx, d, t, { type: "sine", f0: f, f1: f * 8, dur: 1.02, peak: 0.06, attack: 0.1 });
      noiseHit(ctx, d, t + 0.1, { dur: 0.92, kind: "crackle", type: "bandpass", freq: 2600, q: 0.9, peak: 0.14, attack: 0.3 });
      break;
    case "coilTick0":
    case "coilTick1":
    case "coilTick2":
    case "coilTick3":
    case "coilTick4":
    case "coilTick5":
    case "coilTick6": {
      const f = [659, 784, 880, 1047, 1319, 1568, 2093][Number(name.at(-1))];
      tone(ctx, d, t, { type: "square", f0: f, dur: 0.05, peak: 0.04, attack: 0.002 });
      tone(ctx, d, t, { type: "sine", f0: f * 2, dur: 0.16, peak: 0.03, attack: 0.002 });
      clack(ctx, d, t, { freq: 2400, peak: 0.05, dur: 0.01 });
      break;
    }
    case "railLock":
      transient(ctx, d, t, 0.42, 3000);
      clack(ctx, d, t, { freq: 1200, peak: 0.28, dur: 0.03 });
      tone(ctx, d, t, { type: "sine", f0: 170, f1: 42, dur: 0.42, peak: 0.5 });
      noiseHit(ctx, d, t, { dur: 0.3, kind: "brown", type: "lowpass", freq: 900, sweepTo: 200, q: 0.8, peak: 0.42 });
      tone(ctx, d, t + 0.02, { type: "triangle", f0: 1760, dur: 0.6, peak: 0.04, attack: 0.002 });
      tone(ctx, d, t + 0.05, { type: "sine", f0: 2637, dur: 0.7, peak: 0.024, attack: 0.002 });
      break;
    case "chargeFull":
      transient(ctx, d, t, 0.26, 5200);
      tone(ctx, d, t, { type: "sine", f0: 880, f1: 3520, dur: 0.12, peak: 0.12, attack: 0.002 });
      [2637, 3520, 5274].forEach((f, i) => {
        tone(ctx, d, t + 0.04 + i * 0.03, { type: "sine", f0: f, dur: 0.42 - i * 0.08, peak: 0.07 - i * 0.015, attack: 0.002 });
      });
      noiseHit(ctx, d, t, { dur: 0.24, kind: "pink", type: "highpass", freq: 2600, sweepTo: 5200, q: 0.8, peak: 0.1, attack: 0.004 });
      break;
    case "cellLock":
      transient(ctx, d, t, 0.14, 4600);
      clack(ctx, d, t, { freq: 2300, peak: 0.13, dur: 0.018 });
      tone(ctx, d, t, { type: "sine", f0: 190, f1: 110, dur: 0.07, peak: 0.1 });
      break;
    case "magRelease": // 탄창 멈치 — 작은 "딸깍"
      clack(ctx, d, t, { freq: 3600 * k, peak: 0.07, dur: 0.01 });
      break;
    case "magOut": // 탄창이 탄창 우물에서 쓸리며 빠진다
      noiseHit(ctx, d, t, { dur: 0.11, type: "bandpass", freq: 1700 * k, sweepTo: 950 * k, q: 2.2, peak: 0.07, attack: 0.012 });
      clack(ctx, d, t + 0.08, { freq: 2000 * k, peak: 0.05, dur: 0.014 });
      break;
    case "magDrop": // 떨어뜨린 빈 탄창이 바닥에 "탁… 탁" — 멀리서, 작게
      clack(ctx, d, t, { freq: 1300 * k, peak: 0.035, dur: 0.02 });
      clack(ctx, d, t + 0.1, { freq: 1500 * k, peak: 0.016, dur: 0.014 });
      break;
    case "magIn": // 새 탄창이 "철컥" 걸려 잠긴다 — 날카로운 순간음 + 금속 울림 + 손바닥으로 친 둔한 쿵
      transient(ctx, d, t, 0.14, 5200);
      noiseHit(ctx, d, t, { dur: 0.03, type: "bandpass", freq: 2200 * k, q: 3, peak: 0.17 });
      tone(ctx, d, t, { type: "triangle", f0: 950 * k, f1: 640 * k, dur: 0.045, peak: 0.06 });
      tone(ctx, d, t, { type: "sine", f0: 150 * k, f1: 90 * k, dur: 0.06, peak: 0.09 });
      break;
    case "boltBack": // 장전손잡이(노리쇠)를 끝까지 당긴다 — 쓸리는 소리 끝에 걸리는 소리
      noiseHit(ctx, d, t, { dur: 0.07, type: "bandpass", freq: 2700 * k, sweepTo: 1700 * k, q: 2, peak: 0.08, attack: 0.006 });
      clack(ctx, d, t + 0.06, { freq: 2300 * k, peak: 0.1, dur: 0.016, ring: 1400 * k });
      break;
    case "boltForward": // 놓으면 스프링이 노리쇠를 앞으로 "착" — 재장전의 마침표라 가장 크다
      transient(ctx, d, t, 0.2, 6000);
      clack(ctx, d, t, { freq: 2600 * k, peak: 0.2, dur: 0.02, ring: 1700 * k });
      tone(ctx, d, t, { type: "sine", f0: 190 * k, f1: 110 * k, dur: 0.05, peak: 0.08 });
      break;
    case "boltUp": // 노리쇠 손잡이를 들어 올린다(저격총)
      clack(ctx, d, t, { freq: 1900 * k, peak: 0.06, dur: 0.014 });
      break;
    case "boltDown":
      clack(ctx, d, t, { freq: 2100 * k, peak: 0.09, dur: 0.016, ring: 1200 * k });
      break;
    case "slideBack": // 권총 슬라이드를 당긴다
      noiseHit(ctx, d, t, { dur: 0.05, type: "bandpass", freq: 3100 * k, q: 2.4, peak: 0.06, attack: 0.004 });
      clack(ctx, d, t + 0.045, { freq: 2800 * k, peak: 0.08, dur: 0.012 });
      break;
    case "slideForward":
      transient(ctx, d, t, 0.16, 6500);
      clack(ctx, d, t, { freq: 3000 * k, peak: 0.17, dur: 0.016, ring: 2100 * k });
      break;
    case "cylOpen": // 리볼버 실린더가 젖혀진다 — 래치 딸깍 + 크레인이 도는 짧은 쓸림
      clack(ctx, d, t, { freq: 2700 * k, peak: 0.08, dur: 0.012 });
      noiseHit(ctx, d, t + 0.015, { dur: 0.05, type: "bandpass", freq: 2000 * k, q: 2, peak: 0.04 });
      break;
    case "caseEject": // 황동 탄피가 튀어 바닥에 떨어진다 — 높은 "팅" 몇 번(점점 작고 빨라진다)
      for (const [dt, f, pk] of [[0, 4300, 0.05], [0.13, 5100, 0.03], [0.2, 4700, 0.018]]) {
        tone(ctx, d, t + dt, { type: "sine", f0: f * k, dur: 0.07, peak: pk, attack: 0.001 });
        tone(ctx, d, t + dt, { type: "sine", f0: f * k * 1.47, dur: 0.05, peak: pk * 0.5, attack: 0.001 });
      }
      break;
    case "roundIn": // 탄 한 발이 약실에 들어간다
      noiseHit(ctx, d, t - 0.03, { dur: 0.035, type: "bandpass", freq: 2600 * k, q: 2, peak: 0.04 });
      clack(ctx, d, t, { freq: 2500 * k, peak: 0.07, dur: 0.012 });
      break;
    case "cylClose": // 손목을 꺾어 실린더를 닫는다 — 묵직한 "철컥"
      transient(ctx, d, t, 0.15, 5000);
      clack(ctx, d, t, { freq: 2200 * k, peak: 0.18, dur: 0.02, ring: 1500 * k });
      tone(ctx, d, t, { type: "sine", f0: 160, f1: 100, dur: 0.05, peak: 0.07 });
      break;
    case "cylSpin": // 실린더가 한 칸 돌며 멈춤쇠에 걸린다 — 잘게 "드르륵"
      rattle(ctx, d, t, { count: 5, span: 0.12, freq: 3300 * k, spread: 0.2, peak: 0.035 });
      break;
    case "rocketGrab": // 새 로켓을 집어 든다 — 장갑과 금속이 스치는 둔한 소리
      noiseHit(ctx, d, t, { dur: 0.1, kind: "pink", type: "lowpass", freq: 900, q: 0.7, peak: 0.07, attack: 0.02 });
      break;
    case "rocketSlide": // 로켓이 발사관 안으로 길게 쓸려 들어간다
      noiseHit(ctx, d, t, { dur: 0.32, type: "bandpass", freq: 760, sweepTo: 430, q: 1.6, peak: 0.08, attack: 0.04 });
      noiseHit(ctx, d, t, { dur: 0.3, kind: "brown", type: "lowpass", freq: 300, q: 0.7, peak: 0.08, attack: 0.05 });
      break;
    case "rocketLock": // 끝까지 들어가 걸쇠에 걸린다 — 둔하고 무거운 "쿵-철"
      tone(ctx, d, t, { type: "sine", f0: 130, f1: 70, dur: 0.13, peak: 0.2 });
      clack(ctx, d, t + 0.01, { freq: 1300, peak: 0.15, dur: 0.024, ring: 650 });
      break;
    case "boxUnlatch": // 탄약통 걸쇠 두 개를 푼다
      clack(ctx, d, t, { freq: 2200 * k, peak: 0.1, dur: 0.014 });
      clack(ctx, d, t + 0.05, { freq: 1900 * k, peak: 0.08, dur: 0.014 });
      break;
    case "beltOut": // 탄띠를 걷어 낸다 — 황동 고리들이 차르륵
      rattle(ctx, d, t, { count: 7, span: 0.14, freq: 3400, spread: 0.5, peak: 0.04 });
      break;
    case "boxOff": // 빈 탄약통이 떨어져 나간다
      noiseHit(ctx, d, t, { dur: 0.14, kind: "pink", type: "lowpass", freq: 900, q: 0.8, peak: 0.08, attack: 0.01 });
      clack(ctx, d, t + 0.02, { freq: 1100, peak: 0.07, dur: 0.02 });
      break;
    // 크리스탈 미니건 — 원석에 금이 가고, 깨지고, 빛이 모이고, 맞물려 울린다.
    case "crystalCrack":
      for (let i = 0; i < 4; i++) clack(ctx, d, t + i * 0.035, { freq: 3400 + i * 500, peak: 0.1, dur: 0.008 });
      break;
    case "crystalShatter":
      transient(ctx, d, t, 0.42, 6000);
      noiseHit(ctx, d, t, { dur: 0.34, type: "highpass", freq: 3400, sweepTo: 7000, q: 0.7, peak: 0.26, attack: 0.001 });
      for (let i = 0; i < 9; i++) tone(ctx, d, t + i * 0.024 + Math.random() * 0.02, { type: "sine", f0: 2200 + Math.random() * 4200, dur: 0.14, peak: 0.05, attack: 0.001 });
      tone(ctx, d, t, { type: "sine", f0: 150, f1: 60, dur: 0.14, peak: 0.2 });
      break;
    // 달빛 칼 — 날을 세워 달빛에 비춰 볼 때 고리가 빨라지는 낮은 울림, 달무리 고리가 똑바로 서는 순간의 맑은 화음.
    case "ultimateHum":
      tone(ctx, d, t, { type: "sine", f0: 164.8, f1: 329.6, dur: 0.9, peak: 0.05, attack: 0.3, glide: 0.9 });
      noiseHit(ctx, d, t, { dur: 0.9, kind: "pink", type: "bandpass", freq: 900, sweepTo: 2400, q: 2.4, peak: 0.04, attack: 0.4 });
      break;
    case "ultimateAlign":
      clack(ctx, d, t, { freq: 3800, peak: 0.08, dur: 0.01 });
      [1318.5, 1661.2, 1975.5, 2489].forEach((f, i) => tone(ctx, d, t + i * 0.012, { type: "sine", f0: f, dur: 1.1 - i * 0.12, peak: 0.04, attack: 0.002 }));
      break;
    case "crystalGather":
      [1319, 1568, 1976, 2349, 2637].forEach((f, i) => tone(ctx, d, t + i * 0.09, { type: "sine", f0: f, dur: 0.4, peak: 0.05, attack: 0.02 }));
      noiseHit(ctx, d, t, { dur: 0.6, kind: "pink", type: "bandpass", freq: 2400, sweepTo: 5200, q: 1.4, peak: 0.05, attack: 0.3 });
      break;
    case "crystalSeat":
      clack(ctx, d, t, { freq: 2600, peak: 0.16, dur: 0.016, ring: 1400 });
      tone(ctx, d, t, { type: "sine", f0: 3136, dur: 0.4, peak: 0.06, attack: 0.002 });
      break;
    case "crystalGrow":
      for (let i = 0; i < 6; i++) tone(ctx, d, t + i * 0.04, { type: "triangle", f0: 2093 * 2 ** (i / 12), dur: 0.1, peak: 0.05, attack: 0.002 });
      break;
    case "crystalHum":
      tone(ctx, d, t, { type: "sine", f0: 220, f1: 880, dur: 0.34, peak: 0.1, attack: 0.08 });
      tone(ctx, d, t, { type: "sine", f0: 1760, f1: 3520, dur: 0.34, peak: 0.04, attack: 0.1 });
      break;
    case "boxOn": // 새 탄약통이 자리에 걸린다
      noiseHit(ctx, d, t, { dur: 0.06, type: "bandpass", freq: 1100, q: 1.5, peak: 0.06 });
      tone(ctx, d, t + 0.03, { type: "sine", f0: 160, f1: 100, dur: 0.06, peak: 0.08 });
      break;
    case "boxLatch":
      clack(ctx, d, t, { freq: 2000 * k, peak: 0.17, dur: 0.018, ring: 900 });
      break;
    case "beltFeed": // 탄띠를 한 칸씩 물린다
      rattle(ctx, d, t, { count: 8, span: 0.22, freq: 3000, spread: 0.4, peak: 0.045 });
      break;
    case "motorWhir": // 다 물리고 모터가 한 번 웅 돈다
      tone(ctx, d, t, { type: "sawtooth", f0: 80, f1: 260, dur: 0.34, peak: 0.035, attack: 0.03, glide: 0.8 });
      noiseHit(ctx, d, t, { dur: 0.3, type: "bandpass", freq: 1800, sweepTo: 3200, q: 1.5, peak: 0.025, attack: 0.04 });
      break;
    case "shellIn": // 산탄 한 발이 장전구로 "착" 밀려 들어간다(플라스틱 몸통 + 금속 멈춤쇠)
      noiseHit(ctx, d, t - 0.02, { dur: 0.03, type: "bandpass", freq: 1800 * k, q: 2, peak: 0.035 });
      clack(ctx, d, t, { freq: 1600 * k, peak: 0.1, dur: 0.02, ring: 900 * k });
      break;
    case "pumpBack": // 펌프를 당긴다 — "척"
      noiseHit(ctx, d, t, { dur: 0.06, type: "bandpass", freq: 1500, sweepTo: 950, q: 1.8, peak: 0.08 });
      clack(ctx, d, t + 0.05, { freq: 1700, peak: 0.16, dur: 0.02, ring: 720 });
      break;
    case "pumpForward": // 민다 — "척"
      transient(ctx, d, t, 0.14, 5200);
      clack(ctx, d, t, { freq: 1950, peak: 0.2, dur: 0.02, ring: 820 });
      break;
    case "breakOpen": // 총열을 꺾어 연다 — 래치 + 경첩
      clack(ctx, d, t, { freq: 1800, peak: 0.14, dur: 0.018, ring: 620 });
      noiseHit(ctx, d, t + 0.02, { dur: 0.08, type: "bandpass", freq: 1200, q: 1.6, peak: 0.04 });
      break;
    case "breakClose": // 손목을 튕겨 닫는다 — 묵직한 "철컥"
      transient(ctx, d, t, 0.2, 5000);
      clack(ctx, d, t, { freq: 2100, peak: 0.22, dur: 0.022, ring: 900 });
      tone(ctx, d, t, { type: "sine", f0: 150, f1: 90, dur: 0.06, peak: 0.09 });
      break;
    case "lidOpen": // 플라스틱 호퍼 뚜껑 — 둔한 "딱"
      clack(ctx, d, t, { freq: 1200, peak: 0.08, dur: 0.026 });
      break;
    case "lidClose":
      clack(ctx, d, t, { freq: 1000, peak: 0.1, dur: 0.03 });
      break;
    case "podGrab": // 페인트볼 통을 집는다
      noiseHit(ctx, d, t, { dur: 0.08, kind: "pink", type: "lowpass", freq: 1200, q: 0.7, peak: 0.05, attack: 0.01 });
      break;
    case "pour": // 알이 호퍼로 쏟아진다 — 작은 플라스틱 알들이 우르르
      rattle(ctx, d, t, { count: 22, span: 0.32, freq: 1300, spread: 0.6, peak: 0.05, dur: 0.01 });
      noiseHit(ctx, d, t, { dur: 0.3, kind: "pink", type: "bandpass", freq: 1500, q: 0.9, peak: 0.025, attack: 0.05 });
      break;
    default:
      break;
  }
}

// 붕대 감기(메디킷 섬세한 치유, 사용자 요청) — stage: "start"(뚜껑 열고 붕대를 꺼내 찢는
// "찌익") | "wrap"(팔에 한 바퀴 감는 천 스치는 소리). 완료음은 메디킷 소리(playWeaponFire)가 낸다.
export function playBandage(stage, skin = null) {
  const ctx = readyContext();
  if (!ctx) return;
  const voidKit = skin === "voidMedkit";
  const d = output(ctx, { send: voidKit ? 0.45 : 0.06 });
  const t = ctx.currentTime;
  // 상대에게 맞아 붕대가 끊겼다(src/main.js의 interruptBandage) — 스킨과 상관없이 천이 "찌익" 찢기고 남은 붕대가 툭 떨어진다.
  // 감는 소리(부드러운 분홍 잡음)와 확실히 다르게: 짧고 거친 띠 잡음이 빠르게 내려가며 끊긴다.
  if (stage === "torn") {
    for (let i = 0; i < 6; i++) {
      noiseHit(ctx, d, t + i * 0.022, { dur: 0.03, type: "bandpass", freq: 3200 - i * 320 + Math.random() * 400, q: 3, peak: 0.13 });
    }
    noiseHit(ctx, d, t + 0.02, { dur: 0.16, type: "highpass", freq: 2400, q: 0.7, peak: 0.05, attack: 0.01 });
    noiseHit(ctx, d, t + 0.2, { dur: 0.09, type: "lowpass", freq: 520, q: 0.8, peak: 0.12 }); // 떨어지는 두루마리
    tone(ctx, d, t + 0.2, { type: "sine", f0: 150, f1: 85, dur: 0.12, peak: 0.07, attack: 0.004 });
    return;
  }
  if (skin === "computerMedkit") {
    if (stage === "start") { // 하드디스크가 돌기 시작하고 설치가 시작된다
      clack(ctx, d, t, { freq: 1900, peak: 0.12, dur: 0.016 });
      noiseHit(ctx, d, t + 0.05, { dur: 0.4, kind: "pink", type: "bandpass", freq: 700, sweepTo: 1700, q: 1.6, peak: 0.05, attack: 0.08 });
      tone(ctx, d, t + 0.08, { type: "triangle", f0: 523.25, dur: 0.12, peak: 0.07, attack: 0.002 });
    } else { // 두 손이 쉬지 않고 자판을 두드린다(0.75초마다 불린다)
      for (let i = 0; i < 9; i++) clack(ctx, d, t + i * 0.08 + Math.random() * 0.03, { freq: 1800 + Math.random() * 900, peak: 0.075, dur: 0.012 });
    }
    return;
  }
  if (skin === "meowMedkit") {
    if (stage === "start") { // 손이 다가오면 짧게 "냥?" 한다
      catMeow(ctx, d, t, { k: 1.22, peak: 0.16, len: 0.28 });
    } else { // 쓰다듬는 동안 그르렁이 끊기지 않게 조금씩 겹쳐 친다(0.75초마다 불린다)
      catPurr(ctx, d, t, 0.95, 0.3);
      noiseHit(ctx, d, t, { dur: 0.5, kind: "pink", type: "bandpass", freq: 2100, sweepTo: 1200, q: 0.8, peak: 0.035, attack: 0.14 });
    }
    return;
  }
  if (voidKit) {
    if (stage === "start") { // 결정 상자가 갈라지며 공허가 깨어난다
      clack(ctx, d, t, { freq: 620, peak: 0.16, dur: 0.03 });
      noiseHit(ctx, d, t + 0.02, { dur: 0.4, kind: "pink", type: "bandpass", freq: 500, sweepTo: 2400, q: 1.3, peak: 0.16, attack: 0.12 });
      tone(ctx, d, t + 0.02, { type: "sine", f0: 70, f1: 150, dur: 0.6, peak: 0.16, attack: 0.1 });
      tone(ctx, d, t + 0.3, { type: "sine", f0: 880, dur: 0.9, peak: 0.03, attack: 0.1 });
    } else { // 공허의 실이 팔을 감는다 — 유리 같은 높은 두 음이 맥놀이한다
      tone(ctx, d, t, { type: "sine", f0: 1320, dur: 0.6, peak: 0.022, attack: 0.1 });
      tone(ctx, d, t, { type: "sine", f0: 1327, dur: 0.6, peak: 0.022, attack: 0.1 });
      noiseHit(ctx, d, t, { dur: 0.5, kind: "pink", type: "bandpass", freq: 900, sweepTo: 1800, q: 2, peak: 0.04, attack: 0.2 });
    }
    return;
  }
  if (stage === "start") {
    clack(ctx, d, t, { freq: 1800, peak: 0.12, dur: 0.02 }); // 걸쇠 탁
    noiseHit(ctx, d, t + 0.05, { dur: 0.08, type: "lowpass", freq: 900, q: 0.7, peak: 0.08 }); // 뚜껑
    // 접착 붕대를 떼어 내는 "찌이익" — 짧은 띠 잡음 여러 개가 빠르게 이어진다.
    for (let i = 0; i < 9; i++) {
      noiseHit(ctx, d, t + 0.32 + i * 0.026, { dur: 0.024, type: "bandpass", freq: 1500 + Math.random() * 1600, q: 2.6, peak: 0.09 });
    }
  } else {
    // 천이 팔을 스치며 감기는 소리 — 부드러운 분홍 잡음이 부풀었다 잦아든다.
    noiseHit(ctx, d, t, { dur: 0.42, kind: "pink", type: "bandpass", freq: 1300, sweepTo: 2300, q: 1.2, peak: 0.07, attack: 0.15 });
    noiseHit(ctx, d, t + 0.05, { dur: 0.3, type: "highpass", freq: 5200, q: 0.6, peak: 0.02, attack: 0.1 });
  }
}

// 근접 공격이 **맞았을 때**(휘두르는 소리와 따로) — 무기마다 맞는 느낌이 다르다.
export function playMeleeImpact(weaponId, { skin = null, backstab = false } = {}) {
  const ctx = readyContext();
  if (!ctx) return;
  if (skin === "ultimateKnife") {
    ultimateStab(ctx, ctx.currentTime, backstab);
    return;
  }
  if (weaponId === "knife" && backstab) {
    (KNIFE_BACKSTAB_SOUNDS[skin] ?? KNIFE_BACKSTAB_SOUNDS.knife)(ctx, ctx.currentTime);
    return;
  }
  const d = output(ctx, { send: 0.08 });
  const t = ctx.currentTime;
  if (weaponId === "knife") {
    noiseHit(ctx, d, t, { dur: 0.05, type: "bandpass", freq: 900, q: 1.8, peak: 0.32 });
    tone(ctx, d, t, { type: "sine", f0: 180, f1: 90, dur: 0.07, peak: 0.28 });
  } else if (weaponId === "scythe") {
    noiseHit(ctx, d, t, { dur: 0.08, type: "bandpass", freq: 1200, q: 1.4, peak: 0.36 });
    tone(ctx, d, t, { type: "triangle", f0: 140, f1: 60, dur: 0.12, peak: 0.34 });
    tone(ctx, d, t, { type: "sine", f0: 2200, dur: 0.2, peak: 0.05 });
  } else {
    // 주먹·스프링 등 — 둔탁한 "퍽".
    noiseHit(ctx, d, t, { dur: 0.06, kind: "brown", type: "lowpass", freq: 700, q: 0.8, peak: 0.5 });
    tone(ctx, d, t, { type: "sine", f0: 120, f1: 55, dur: 0.1, peak: 0.42 });
  }
}

// 칼 뒤찌르기(백스탭) 전용 소리 — 사용자 요청 "칼 백스탭 전용 소리와 모션, 모든 스킨에 다 다르게 (스킨 없는 버전에도". 1인칭 모션
// (viewmodel.js의 KNIFE_BACKSTAB · 각 스킨의 backstab 클립)과 박자를 맞췄다 — 찌르는 순간(0초) 뒤에 비틀기 · 당기기 · 뽑기가 이어진다.
// 달빛 칼은 아래 ultimateStab, 발리송 · 크리스탈 칼은 모션의 사건 소리(걸쇠 · 펼치기 · 잠금, 파쇄 · 맞물림)가 뒤를 잇는다.
const KNIFE_BACKSTAB_SOUNDS = {
  // 기본 칼 — 깊이 박히는 둔탁한 "퍽", 날을 비트는 "끼긱"(0.1 ~ 0.22초), 뽑아내는 "스윽"(0.44초).
  knife(ctx, t) {
    const d = output(ctx, { send: 0.12, drive: 0.6 });
    transient(ctx, d, t, 0.4, 5600);
    noiseHit(ctx, d, t, { dur: 0.1, kind: "brown", type: "lowpass", freq: 650, q: 0.8, peak: 0.55 });
    tone(ctx, d, t, { type: "sine", f0: 150, f1: 58, dur: 0.16, peak: 0.44 });
    noiseHit(ctx, d, t + 0.005, { dur: 0.05, type: "bandpass", freq: 1000, q: 1.6, peak: 0.24 });
    for (let i = 0; i < 4; i++) {
      noiseHit(ctx, d, t + 0.1 + i * 0.03, { dur: 0.028, type: "bandpass", freq: 1900 + i * 280, q: 7, peak: 0.07 });
    }
    noiseHit(ctx, d, t + 0.1, { dur: 0.14, type: "bandpass", freq: 1600, sweepTo: 2600, q: 4, peak: 0.05, attack: 0.03 });
    noiseHit(ctx, d, t + 0.44, { dur: 0.17, type: "highpass", freq: 2400, sweepTo: 5200, q: 0.8, peak: 0.09, attack: 0.04 });
    tone(ctx, d, t + 0.5, { type: "sine", f0: 3150, dur: 0.32, peak: 0.022, attack: 0.002 });
  },
  // 카람빗 — 갈고리가 걸리는 "턱", 당기며 찢는 소리(0.06 ~ 0.3초), 고리를 돌리는 "휘리릭" 두 번(0.36 · 0.54초), 다시 쥐는 금빛 "팅"(0.74초).
  karambit(ctx, t) {
    const d = output(ctx, { send: 0.16 });
    clack(ctx, d, t, { freq: 1300, peak: 0.16, dur: 0.02 });
    noiseHit(ctx, d, t, { dur: 0.07, type: "bandpass", freq: 850, q: 1.3, peak: 0.32 });
    tone(ctx, d, t, { type: "sine", f0: 165, f1: 70, dur: 0.12, peak: 0.34 });
    for (let i = 0; i < 9; i++) {
      noiseHit(ctx, d, t + 0.06 + i * 0.026, { dur: 0.024, type: "bandpass", freq: 800 + i * 190, q: 2.4, peak: 0.08 + (i % 2) * 0.03 });
    }
    swing(ctx, d, t + 0.36, { freq: 650, to: 1700, dur: 0.17, peak: 0.12 });
    swing(ctx, d, t + 0.54, { freq: 850, to: 2200, dur: 0.16, peak: 0.13 });
    clack(ctx, d, t + 0.74, { freq: 2600, peak: 0.12, dur: 0.014 });
    tone(ctx, d, t + 0.745, { type: "sine", f0: 2637, dur: 0.55, peak: 0.05, attack: 0.002 });
    tone(ctx, d, t + 0.745, { type: "sine", f0: 3951, dur: 0.38, peak: 0.025, attack: 0.002 });
  },
  // 네온 칼 — 전기가 튀는 "지직", 과부하로 떨리는 윙윙거림과 올라가는 신스 아르페지오(0.06 ~ 0.42초), 튕겨 뽑는 "피융"(0.46초).
  neonKnife(ctx, t) {
    const d = output(ctx, { send: 0.3 });
    transient(ctx, d, t, 0.42, 6400);
    tone(ctx, d, t, { type: "sawtooth", f0: 230, f1: 110, dur: 0.12, peak: 0.13 });
    noiseHit(ctx, d, t, { dur: 0.05, type: "bandpass", freq: 1500, q: 1.4, peak: 0.24 });
    tone(ctx, d, t + 0.05, { type: "sawtooth", f0: 110, f1: 104, dur: 0.38, peak: 0.055, attack: 0.02 });
    tone(ctx, d, t + 0.05, { type: "square", f0: 55.5, dur: 0.38, peak: 0.04, attack: 0.02 });
    noiseHit(ctx, d, t + 0.06, { dur: 0.36, kind: "crackle", type: "bandpass", freq: 3200, q: 0.9, peak: 0.1, attack: 0.02 });
    [659.25, 880, 1046.5, 1318.5, 1760].forEach((f, i) => {
      tone(ctx, d, t + 0.1 + i * 0.055, { type: "square", f0: f, dur: 0.07, peak: 0.032, attack: 0.002 });
    });
    tone(ctx, d, t + 0.46, { type: "square", f0: 620, f1: 2600, dur: 0.15, peak: 0.05, glide: 0.8 });
    noiseHit(ctx, d, t + 0.46, { dur: 0.12, type: "highpass", freq: 4200, q: 0.7, peak: 0.05, attack: 0.01 });
  },
  // 공허 칼 — 가슴을 누르는 "쿵", 공허로 빨려 드는 소리가 점점 커지다(0.05 ~ 0.5초) 닫히는 "뚝", 무겁게 뽑는 바람(0.68초).
  voidKnife(ctx, t) {
    const d = output(ctx, { send: 0.5, drive: 0.8 });
    tone(ctx, d, t, { type: "sine", f0: 92, f1: 38, dur: 0.32, peak: 0.48 });
    noiseHit(ctx, d, t, { dur: 0.12, kind: "brown", type: "lowpass", freq: 520, q: 0.8, peak: 0.34 });
    noiseHit(ctx, d, t + 0.005, { dur: 0.05, type: "bandpass", freq: 900, q: 1.5, peak: 0.2 });
    noiseHit(ctx, d, t + 0.05, { dur: 0.45, kind: "pink", type: "bandpass", freq: 3200, sweepTo: 280, q: 1.3, peak: 0.13, attack: 0.36 });
    tone(ctx, d, t + 0.05, { type: "sine", f0: 440, f1: 58, dur: 0.46, peak: 0.2, attack: 0.3, glide: 0.9 });
    noiseHit(ctx, d, t + 0.1, { dur: 0.38, kind: "pink", type: "bandpass", freq: 1200, q: 5, peak: 0.035, attack: 0.15 });
    clack(ctx, d, t + 0.5, { freq: 620, peak: 0.17, dur: 0.032 });
    tone(ctx, d, t + 0.5, { type: "sine", f0: 55, dur: 0.45, peak: 0.3, attack: 0.003 });
    noiseHit(ctx, d, t + 0.68, { dur: 0.26, kind: "pink", type: "highpass", freq: 1300, sweepTo: 420, q: 0.7, peak: 0.05, attack: 0.06 });
  },
  // 발리송 — 정확하게 꽂히는 짧은 "칙"과 맑게 우는 "칭". 걸쇠 · 펼치기 · 잠금 소리는 모션의 사건 소리가 낸다.
  balisong(ctx, t) {
    const d = output(ctx, { send: 0.22 });
    transient(ctx, d, t, 0.36, 6000);
    noiseHit(ctx, d, t, { dur: 0.05, type: "bandpass", freq: 1350, q: 1.6, peak: 0.3 });
    tone(ctx, d, t, { type: "sine", f0: 195, f1: 86, dur: 0.1, peak: 0.3 });
    tone(ctx, d, t + 0.004, { type: "sine", f0: 3520, dur: 0.55, peak: 0.04, attack: 0.001 });
    tone(ctx, d, t + 0.004, { type: "sine", f0: 4699, dur: 0.32, peak: 0.02, attack: 0.001 });
    noiseHit(ctx, d, t + 0.1, { dur: 0.12, type: "bandpass", freq: 2400, sweepTo: 3600, q: 5, peak: 0.04, attack: 0.03 }); // 손목을 비트는 "끽"
  },
  // 크리스탈 칼 — 결정이 박히며 금 가는 "쩍", 사방으로 터지는 유리 조각들이 내려가며 흩어진다(0.12 ~ 0.45초). 맞물리는 소리는 모션이 낸다.
  crystalKnife(ctx, t) {
    const d = output(ctx, { send: 0.45 });
    clack(ctx, d, t, { freq: 3200, peak: 0.18, dur: 0.016, ring: 1600 });
    transient(ctx, d, t, 0.4, 6200);
    noiseHit(ctx, d, t, { dur: 0.08, type: "highpass", freq: 2800, q: 0.8, peak: 0.18 });
    tone(ctx, d, t, { type: "sine", f0: 205, f1: 90, dur: 0.11, peak: 0.26 });
    for (let i = 0; i < 12; i++) {
      const f = 5600 * 2 ** (-i / 9) * (0.94 + Math.random() * 0.12);
      tone(ctx, d, t + 0.12 + i * 0.026, { type: "sine", f0: f, dur: 0.26 - i * 0.01, peak: 0.03, attack: 0.001 });
    }
    noiseHit(ctx, d, t + 0.12, { dur: 0.36, type: "highpass", freq: 5200, sweepTo: 3000, q: 0.7, peak: 0.06, attack: 0.01 });
  },
};

// 달빛 칼이 맞혔을 때(사용자 요청 — "찌르는 소리 (앞이랑 뒤 둘다 다르게)").
//   앞 찌르기 — 날이 파고드는 짧은 "칙"과 맑은 "칭" 하나. 빠르게 끝나 연속으로 찔러도 겹치지 않는다.
//   뒤 찌르기 — 숨을 들이켜듯 빨려 드는 소리 뒤에 가슴을 치는 "쿵", 그 위로 별이 터지듯 화음이 번지고 반짝임이 흩어진다.
function ultimateStab(ctx, t, backstab) {
  if (!backstab) {
    const d = output(ctx, { send: 0.3 });
    transient(ctx, d, t, 0.4, 6800);
    noiseHit(ctx, d, t, { dur: 0.05, type: "bandpass", freq: 1500, q: 1.6, peak: 0.3 });
    tone(ctx, d, t, { type: "sine", f0: 210, f1: 96, dur: 0.08, peak: 0.26 });
    clack(ctx, d, t + 0.004, { freq: 4600, peak: 0.08, dur: 0.008 });
    tone(ctx, d, t + 0.006, { type: "sine", f0: 3951, dur: 0.32, peak: 0.05, attack: 0.001 });
    tone(ctx, d, t + 0.006, { type: "sine", f0: 5274, dur: 0.22, peak: 0.03, attack: 0.001 });
    return;
  }
  const d = output(ctx, { send: 0.62, drive: 1.2 });
  currentWidth = 0.7;
  try {
    noiseHit(ctx, d, t, { dur: 0.12, kind: "pink", type: "bandpass", freq: 900, sweepTo: 5200, q: 1.4, peak: 0.12, attack: 0.08 });
    const hit = t + 0.1;
    transient(ctx, d, hit, 0.55, 5200);
    noiseHit(ctx, d, hit, { dur: 0.08, type: "bandpass", freq: 1100, q: 1.2, peak: 0.42 });
    tone(ctx, d, hit, { type: "sine", f0: 120, f1: 42, dur: 0.42, peak: 0.5 });
    tone(ctx, d, hit, { type: "triangle", f0: 330, f1: 140, dur: 0.18, peak: 0.12 });
    [659.25, 830.6, 987.8, 1244.5, 1318.5, 1975.5].forEach((f, i) => {
      tone(ctx, d, hit + 0.01 + i * 0.022, { type: "sine", f0: f, dur: 1.1 - i * 0.1, peak: 0.05, attack: 0.003 });
    });
    for (let i = 0; i < 10; i++) {
      tone(ctx, d, hit + 0.08 + i * 0.045 + Math.random() * 0.02, { type: "sine", f0: 2637 * 2 ** (Math.floor(Math.random() * 12) / 12), dur: 0.16, peak: 0.022, attack: 0.001 });
    }
    noiseHit(ctx, d, hit + 0.02, { dur: 0.7, kind: "pink", type: "highpass", freq: 5200, sweepTo: 2600, q: 0.7, peak: 0.05, attack: 0.03 });
  } finally {
    currentWidth = 0;
  }
}

// 폭발(RPG 로켓·수류탄·C4 — size로 크기를 나눈다: 수류탄 0.9, RPG 1.35, C4 1.45). 사용자 요청 —
// "터지는것도 더 크고 더 소리 좋게". 실제 폭발음의 층을 따로 쌓는다:
//   1. 충격파의 "딱"  — 첫 수 밀리초의 날카로운 순간음(가까울수록 크다 — 멀면 고역이 먼저 죽는다)
//   2. 몸통 "쾅"      — 넓은 잡음이 빠르게 닫힌다
//   3. 초저역 두 겹   — 가슴을 치는 펀치 + 길게 내려앉는 쿵
//   4. 우르릉 꼬리    — 갈색 잡음이 2초 남짓 가라앉는다(주변 지형에 메아리 — slap을 크게)
//   5. 파편 비        — 흙·자갈이 후드득 떨어지는 자잘한 소리
//   6. 귀 울림        — 아주 가까이서 터지면 높은 "삐—"가 잠깐 남는다
// 그리고 **소리는 빛보다 늦다** — 멀리서 터지면 섬광 뒤 조금 늦게 들린다(1유닛 ≈ 0.27m, 음속 343m/s,
// 최대 0.6초).
export function playExplosion({ distance = 0, pan = 0, size = 1 } = {}) {
  const ctx = readyContext();
  if (!ctx) return;
  const delay = Math.min(0.6, (distance * 0.27) / 343);
  const t = ctx.currentTime + delay;
  const near = Math.max(0, 1 - distance / 60);
  const d = output(ctx, { distance, pan, send: 0.5, drive: 2.8, slap: 0.75 });
  currentWidth = 0.85;
  try {
    transient(ctx, d, t, (0.5 + 0.5 * near) * size, 5200);
    noiseHit(ctx, d, t, { dur: 0.05, type: "highpass", freq: 2400, q: 0.7, peak: 0.55 * size * (0.4 + near * 0.6) });
    noiseHit(ctx, d, t, { dur: 0.42 * size, type: "lowpass", freq: 4200, sweepTo: 260, q: 0.6, peak: 0.85 });
    noiseHit(ctx, d, t + 0.005, { dur: 0.3 * size, type: "bandpass", freq: 900, sweepTo: 220, q: 0.9, peak: 0.45 });
    tone(ctx, d, t, { type: "sine", f0: 95, f1: 38, dur: 0.32 * size, peak: 0.7, glide: 0.6 });
    tone(ctx, d, t, { type: "sine", f0: 58, f1: 21, dur: 1.1 * size, peak: 0.6, attack: 0.004, glide: 0.9 });
    tone(ctx, d, t, { type: "triangle", f0: 160, f1: 45, dur: 0.22 * size, peak: 0.28 });
    noiseHit(ctx, d, t + 0.04, { dur: Math.min(2.6, 2.2 * size), kind: "brown", type: "lowpass", freq: 620, sweepTo: 70, q: 0.7, peak: 0.7, attack: 0.02 });
    for (let i = 0; i < 12; i++) {
      const at = t + 0.28 + Math.random() * 1.3 * size;
      noiseHit(ctx, d, at, { dur: 0.02 + Math.random() * 0.03, type: "bandpass", freq: 1500 + Math.random() * 3000, q: 3, peak: (0.03 + Math.random() * 0.05) * size });
    }
    noiseHit(ctx, d, t + 0.35, { dur: Math.min(2, 1.1 * size), kind: "crackle", type: "bandpass", freq: 2600, q: 0.8, peak: 0.16 * size, attack: 0.15 });
    if (distance < 14) {
      tone(ctx, d, t + 0.05, { type: "sine", f0: 5200, dur: 1.6, peak: 0.035 * (1 - distance / 14), attack: 0.1 });
    }
  } finally {
    currentWidth = 0;
  }
}

// 픽셀 폭탄의 폭발 — 옛 게임기의 폭발음. 사각파가 뚝뚝 떨어지고 거친 잡음이 뒤를 잇는다.
// 레전드 스킨의 처치 이펙트 소리(killFx.js와 짝) — 테마마다 짧은 한 마디. 쓰러지는 소리(playDeathSound) 위에 얹힌다.
export function playKillFlourish(theme, { distance = 0, pan = 0 } = {}) {
  const ctx = readyContext();
  if (!ctx) return;
  const t = ctx.currentTime + 0.05;
  const d = output(ctx, { distance, pan, send: 0.55 });
  if (theme === "angel") { // 합창 화음이 차오르고 맑은 종
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(ctx, d, t + i * 0.03, { type: "triangle", f0: f, dur: 0.9, peak: 0.06, attack: 0.08 }));
    tone(ctx, d, t + 0.18, { type: "sine", f0: 2093, dur: 0.9, peak: 0.07, attack: 0.002 });
  } else if (theme === "demon") { // 낮게 으르렁거리고 불이 확 붙는다
    tone(ctx, d, t, { type: "sawtooth", f0: 70, f1: 46, dur: 0.6, peak: 0.22, attack: 0.03 });
    noiseHit(ctx, d, t, { dur: 0.6, kind: "crackle", type: "bandpass", freq: 1500, sweepTo: 700, q: 0.8, peak: 0.24, attack: 0.02 });
    noiseHit(ctx, d, t, { dur: 0.5, kind: "brown", type: "lowpass", freq: 600, q: 0.7, peak: 0.3, attack: 0.04 });
  } else if (theme === "void") { // 빨려 들어가는 "우웅"과 닫히는 "뚝"
    tone(ctx, d, t, { type: "sine", f0: 420, f1: 50, dur: 0.6, peak: 0.34, attack: 0.02 });
    noiseHit(ctx, d, t, { dur: 0.55, kind: "pink", type: "bandpass", freq: 3000, sweepTo: 300, q: 1.2, peak: 0.12, attack: 0.05 });
    clack(ctx, d, t + 0.58, { freq: 700, peak: 0.16, dur: 0.03 });
  } else if (theme === "crystal") { // 결정이 솟는 "챙"과 맑은 잔향
    [2637, 3136, 3951, 4699, 5274].forEach((f, i) => tone(ctx, d, t + i * 0.035, { type: "sine", f0: f, dur: 0.7, peak: 0.045, attack: 0.001 }));
    clack(ctx, d, t, { freq: 3200, peak: 0.16, dur: 0.016, ring: 1600 });
  } else if (theme === "reaper") { // 멀리서 울리는 조종 한 번과 바람
    [110, 220, 331, 441].forEach((f, i) => tone(ctx, d, t, { type: "sine", f0: f, dur: 1.3 - i * 0.2, peak: 0.12 / (i + 1), attack: 0.002 }));
    swing(ctx, d, t + 0.05, { freq: 500, to: 1400, dur: 0.5, peak: 0.1 });
  } else if (theme === "dragon") { // 숨을 들이켰다 내뿜는 불의 포효
    noiseHit(ctx, d, t, { dur: 0.7, kind: "brown", type: "bandpass", freq: 300, sweepTo: 900, q: 1, peak: 0.42, attack: 0.08 });
    tone(ctx, d, t, { type: "sawtooth", f0: 90, f1: 140, dur: 0.6, peak: 0.16, attack: 0.08 });
    noiseHit(ctx, d, t + 0.1, { dur: 0.5, kind: "crackle", type: "highpass", freq: 2200, q: 0.7, peak: 0.12, attack: 0.03 });
  } else if (theme === "ultimate") {
    ultimateKillFlourish(ctx, d, t);
  } else if (theme === "prism") {
    prismKillFlourish(ctx, d, t);
  } else if (theme === "lunar") { // 달빛 뽑기 레전드 — 멀리서 울리는 낮은 징과 차오르는 맑은 화음, 떡방아 소리 둘
    tone(ctx, d, t, { type: "sine", f0: 98, f1: 92, dur: 1.4, peak: 0.16, attack: 0.004 });
    tone(ctx, d, t, { type: "sine", f0: 147, f1: 140, dur: 1.1, peak: 0.08, attack: 0.004 });
    [1318.5, 1661.2, 1975.5, 2637].forEach((f, i) => tone(ctx, d, t + 0.08 + i * 0.05, { type: "sine", f0: f, dur: 0.9, peak: 0.045, attack: 0.003 }));
    for (const at of [0.42, 0.62]) clack(ctx, d, t + at, { freq: 700, peak: 0.12, dur: 0.03 });
  } else if (theme === "eclipse") { // 월식 — 먹먹하게 가라앉는 낮은 징, 다이아몬드 반지의 "팅", 은빛 화음이 차오른다
    tone(ctx, d, t, { type: "sine", f0: 73.4, f1: 65.4, dur: 1.5, peak: 0.2, attack: 0.004 });
    noiseHit(ctx, d, t, { dur: 0.4, kind: "pink", type: "bandpass", freq: 2200, sweepTo: 420, q: 1.2, peak: 0.06, attack: 0.15 });
    tone(ctx, d, t + 0.32, { type: "sine", f0: 3951, dur: 0.7, peak: 0.06, attack: 0.002 });
    tone(ctx, d, t + 0.32, { type: "sine", f0: 5274, dur: 0.5, peak: 0.035, attack: 0.002 });
    [659.25, 987.77, 1318.5, 1975.5].forEach((f, i) => tone(ctx, d, t + 0.36 + i * 0.05, { type: "sine", f0: f, dur: 1.1, peak: 0.045, attack: 0.01 }));
  } else if (theme === "arcade") { // 동전이 쏟아지는 "띠링"과 "K.O." 팡파르
    [988, 1319, 1976].forEach((f, i) => tone(ctx, d, t + i * 0.06, { type: "square", f0: f, dur: 0.07, peak: 0.07, attack: 0.001 }));
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(ctx, d, t + 0.24 + i * 0.07, { type: "square", f0: f, dur: i === 3 ? 0.3 : 0.07, peak: 0.07, attack: 0.001 }));
  }
}

// 달빛 칼의 처치(약 5초, 사용자 요청 — "처치 이펙트는 더 화려하게") — killFx.js의 시각표와 맞춘다.
//   0~0.3초 불티가 빨려 드는 숨 → 0.3초 하늘 끝까지 울리는 "쿵"과 넓은 화음 → 0.5초부터 불꽃이 솟는 휘파람 →
//   1~3초 첫 물결 · 둘째 물결의 "펑 · 타다닥"과 지나가는 별똥별의 "슈욱" → 3초 마지막 불꽃이 솟고 3.5초 가장 큰 "쾅"과
//   길게 이어지는 "타다다닥", 금빛 버들이 늘어지며 내려앉는 반짝임과 높은 종으로 닫는다.
function ultimateKillFlourish(ctx, d, t) {
  currentWidth = 0.9;
  try {
    noiseHit(ctx, d, t, { dur: 0.3, kind: "pink", type: "bandpass", freq: 600, sweepTo: 7000, q: 1.2, peak: 0.14, attack: 0.24 });
    tone(ctx, d, t, { type: "sine", f0: 220, f1: 880, dur: 0.3, peak: 0.04, attack: 0.25, glide: 1 });
    const hit = t + 0.3;
    transient(ctx, d, hit, 0.65, 4200);
    tone(ctx, d, hit, { type: "sine", f0: 82.4, f1: 30, dur: 1.7, peak: 0.55 });
    noiseHit(ctx, d, hit, { dur: 1.4, kind: "brown", type: "lowpass", freq: 700, sweepTo: 120, q: 0.7, peak: 0.3, attack: 0.004 });
    for (const [f, peak] of [[164.8, 0.07], [246.9, 0.06], [329.6, 0.06], [415.3, 0.05], [493.9, 0.05], [622.3, 0.04], [740, 0.03]]) {
      tone(ctx, d, hit + 0.02, { type: "triangle", f0: f, dur: 3.2, peak, attack: 0.25 });
      tone(ctx, d, hit + 0.02, { type: "sine", f0: f * 1.004, dur: 3.2, peak: peak * 0.6, attack: 0.3 });
    }
    // 불꽃이 솟는 휘파람.
    for (let i = 0; i < 6; i++) {
      const at = t + 0.5 + i * 0.24 + Math.random() * 0.06;
      tone(ctx, d, at, { type: "sine", f0: 900 + Math.random() * 300, f1: 2600 + Math.random() * 600, dur: 0.5, peak: 0.022, attack: 0.05, glide: 1 });
    }
    // 멀리서 터지는 "펑"과 꼬리의 "타다닥" — 첫 물결 12 · 둘째 물결 10.
    const pop = (at, far) => {
      tone(ctx, d, at, { type: "sine", f0: 110 + Math.random() * 40, f1: 45, dur: 0.3, peak: 0.16 * far });
      noiseHit(ctx, d, at, { dur: 0.08, type: "lowpass", freq: 2400, q: 0.7, peak: 0.2 * far });
      noiseHit(ctx, d, at + 0.08, { dur: 0.55, kind: "crackle", type: "highpass", freq: 2600, q: 0.7, peak: 0.07 * far, attack: 0.04 });
    };
    for (let i = 0; i < 12; i++) pop(t + 1.05 + i * 0.15 + Math.random() * 0.06, 0.5 + Math.random() * 0.5);
    for (let i = 0; i < 10; i++) pop(t + 2.3 + i * 0.14 + Math.random() * 0.06, 0.55 + Math.random() * 0.45);
    // 별똥별 — 높고 가는 "슈욱".
    for (const at of [1.0, 1.7, 2.5, 3.2]) {
      noiseHit(ctx, d, t + at, { dur: 0.45, kind: "pink", type: "bandpass", freq: 5200, sweepTo: 1800, q: 2.2, peak: 0.035, attack: 0.08 });
    }
    // 마지막 — 솟는 소리, 가장 큰 "쾅", 여덟 발이 겹쳐 터지는 "펑", 길게 이어지는 "타다다닥", 금빛 버들의 반짝임과 높은 종.
    noiseHit(ctx, d, t + 3.0, { dur: 0.5, kind: "pink", type: "bandpass", freq: 700, sweepTo: 4200, q: 1.4, peak: 0.08, attack: 0.3 });
    const fin = t + 3.5;
    transient(ctx, d, fin, 0.6, 3600);
    tone(ctx, d, fin, { type: "sine", f0: 70, f1: 26, dur: 1.9, peak: 0.6 });
    noiseHit(ctx, d, fin, { dur: 0.6, kind: "brown", type: "lowpass", freq: 1200, sweepTo: 150, q: 0.7, peak: 0.42 });
    for (let i = 0; i < 8; i++) pop(fin + i * 0.03 + Math.random() * 0.03, 0.9);
    noiseHit(ctx, d, fin + 0.15, { dur: 1.7, kind: "crackle", type: "highpass", freq: 3000, q: 0.7, peak: 0.1, attack: 0.1 });
    for (let i = 0; i < 22; i++) {
      tone(ctx, d, fin + 0.25 + i * 0.07 + Math.random() * 0.04, { type: "sine", f0: 3951 * 2 ** (-(i % 12) / 12), dur: 0.4, peak: 0.02, attack: 0.002 });
    }
    tone(ctx, d, fin + 0.6, { type: "sine", f0: 3951, dur: 1.4, peak: 0.04, attack: 0.002 });
    tone(ctx, d, fin + 0.6, { type: "sine", f0: 2637, dur: 1.6, peak: 0.035, attack: 0.002 });
  } finally {
    currentWidth = 0;
  }
}

// 얼티밋 스나이퍼의 처치(약 5초) — killFx.js의 createPrismGrand 시각표와 맞춘다.
//   0~0.45초 하늘의 조준선이 맞춰지는 "삐 · 삐 · 삐"와 도는 소리, "띠링"(락온) → 0.45초 하늘에서 빛이 내리꽂히는 가장 큰 "쾅"과
//   길게 남는 낮은 울림 → 0.55초부터 일곱 빛깔 빛이 맵을 쓸고 도는 넓은 화음과 휘몰아치는 바람 → 0.9초부터 맵 곳곳의 빛기둥이 솟을
//   때마다 오르는 종소리 일곱 → 1~4초 하늘에서 쏟아지는 유리 조각의 반짝임 → 3초 빛이 한 점으로 모이는 오름 → 3.35초 큰 "쾅"과
//   일곱 음 화음 → 3.6초 거대한 프리즘이 부서지며 쏟아지는 유리 소리로 닫는다.
function prismKillFlourish(ctx, d, t) {
  currentWidth = 0.9;
  try {
    [1760, 2093, 2637].forEach((f, i) => tone(ctx, d, t + i * 0.12, { type: "square", f0: f, dur: 0.055, peak: 0.035, attack: 0.001 }));
    tone(ctx, d, t, { type: "sawtooth", f0: 180, f1: 760, dur: 0.42, peak: 0.03, attack: 0.05, glide: 1 });
    tone(ctx, d, t + 0.36, { type: "sine", f0: 2637, dur: 0.14, peak: 0.05, attack: 0.001 });
    tone(ctx, d, t + 0.36, { type: "sine", f0: 3520, dur: 0.14, peak: 0.04, attack: 0.001 });
    noiseHit(ctx, d, t + 0.1, { dur: 0.35, kind: "pink", type: "bandpass", freq: 900, sweepTo: 6000, q: 1.2, peak: 0.08, attack: 0.3 });
    const hit = t + 0.45;
    transient(ctx, d, hit, 0.75, 3800);
    tone(ctx, d, hit, { type: "sine", f0: 72, f1: 26, dur: 2.0, peak: 0.6 });
    noiseHit(ctx, d, hit, { dur: 1.5, kind: "brown", type: "lowpass", freq: 900, sweepTo: 120, q: 0.7, peak: 0.36, attack: 0.004 });
    noiseHit(ctx, d, hit, { dur: 0.14, type: "highpass", freq: 2800, q: 0.7, peak: 0.3, attack: 0.001 });
    tone(ctx, d, hit + 0.02, { type: "sawtooth", f0: 55, dur: 2.2, peak: 0.05, attack: 0.1 });
    tone(ctx, d, hit + 0.02, { type: "sawtooth", f0: 55.6, dur: 2.2, peak: 0.05, attack: 0.1 });
    // 빛이 맵을 쓸고 돈다 — 일곱 음 화음과 휘몰아치는 바람.
    for (const [f, peak] of [[261.63, 0.04], [329.63, 0.035], [392, 0.035], [493.88, 0.03], [587.33, 0.03], [739.99, 0.025], [880, 0.022]]) {
      tone(ctx, d, t + 0.55, { type: "triangle", f0: f, dur: 2.5, peak, attack: 0.4 });
      tone(ctx, d, t + 0.55, { type: "sine", f0: f * 1.004, dur: 2.5, peak: peak * 0.6, attack: 0.45 });
    }
    for (let i = 0; i < 8; i++) {
      noiseHit(ctx, d, t + 0.6 + i * 0.28, { dur: 0.5, kind: "pink", type: "bandpass", freq: 700 + (i % 3) * 400, sweepTo: 4200, q: 1.6, peak: 0.04, attack: 0.18 });
    }
    // 빛기둥 일곱 — 솟을 때마다 한 음씩 오르는 종과 솟는 바람.
    [1046.5, 1174.66, 1318.51, 1567.98, 1760, 2093, 2349.32].forEach((f, i) => {
      const at = t + 0.9 + i * 0.22;
      tone(ctx, d, at, { type: "sine", f0: f, dur: 1.3, peak: 0.05, attack: 0.002 });
      tone(ctx, d, at, { type: "sine", f0: f * 2.76, dur: 0.5, peak: 0.012, attack: 0.002 });
      tone(ctx, d, at, { type: "sine", f0: 130, f1: 50, dur: 0.22, peak: 0.1 });
      noiseHit(ctx, d, at, { dur: 0.45, kind: "pink", type: "bandpass", freq: 600, sweepTo: 3600, q: 1.2, peak: 0.045, attack: 0.05 });
    });
    // 하늘에서 쏟아지는 유리 조각.
    for (let i = 0; i < 34; i++) {
      tone(ctx, d, t + 1.0 + Math.random() * 3.0, { type: "sine", f0: 3000 + Math.random() * 3600, dur: 0.22, peak: 0.012 + Math.random() * 0.01, attack: 0.001 });
    }
    // 마지막 — 빛이 한 점으로 모이고, 큰 "쾅"과 일곱 음 화음, 거대한 프리즘이 부서진다.
    noiseHit(ctx, d, t + 3.0, { dur: 0.38, kind: "pink", type: "bandpass", freq: 500, sweepTo: 6400, q: 1.4, peak: 0.09, attack: 0.3 });
    tone(ctx, d, t + 3.0, { type: "sine", f0: 220, f1: 1760, dur: 0.36, peak: 0.04, attack: 0.25, glide: 1 });
    const fin = t + 3.35;
    transient(ctx, d, fin, 0.6, 4200);
    tone(ctx, d, fin, { type: "sine", f0: 66, f1: 24, dur: 1.9, peak: 0.55 });
    noiseHit(ctx, d, fin, { dur: 0.7, kind: "brown", type: "lowpass", freq: 1200, sweepTo: 150, q: 0.7, peak: 0.4 });
    for (const [f, peak] of [[523.25, 0.05], [659.25, 0.045], [783.99, 0.045], [1046.5, 0.04], [1318.51, 0.035], [1567.98, 0.03], [2093, 0.025]]) {
      tone(ctx, d, fin + 0.01, { type: "sine", f0: f, dur: 2.2, peak, attack: 0.01 });
    }
    noiseHit(ctx, d, fin + 0.25, { dur: 1.3, kind: "crackle", type: "highpass", freq: 3800, q: 0.7, peak: 0.12, attack: 0.02 });
    for (let i = 0; i < 22; i++) {
      tone(ctx, d, fin + 0.25 + i * 0.06 + Math.random() * 0.04, { type: "sine", f0: 5274 * 2 ** (-(i % 14) / 12), dur: 0.35, peak: 0.02, attack: 0.001 });
    }
  } finally {
    currentWidth = 0;
  }
}

export function playPixelBlast({ distance = 0, pan = 0, size = 1 } = {}) {
  const ctx = readyContext();
  if (!ctx) return;
  const t = ctx.currentTime + Math.min(0.6, (distance * 0.27) / 343);
  const d = output(ctx, { distance, pan, send: 0.3, drive: 2.4, slap: 0.4 });
  currentWidth = 0.7;
  try {
    transient(ctx, d, t, 0.6 * size, 3000);
    tone(ctx, d, t, { type: "square", f0: 440, f1: 36, dur: 0.5 * size, peak: 0.3 });
    tone(ctx, d, t, { type: "square", f0: 220, f1: 28, dur: 0.62 * size, peak: 0.28 });
    noiseHit(ctx, d, t, { dur: 0.62 * size, kind: "crackle", type: "lowpass", freq: 3400, sweepTo: 300, q: 0.7, peak: 0.8 });
    noiseHit(ctx, d, t, { dur: 0.55 * size, kind: "brown", type: "lowpass", freq: 900, sweepTo: 120, q: 0.7, peak: 0.55 });
  } finally {
    currentWidth = 0;
  }
}

// 천사 RPG의 폭발 — 땅이 낮게 울리고, 합창이 열리며 큰 종이 맑게 번진다.
export function playAngelBlast({ distance = 0, pan = 0, size = 1 } = {}) {
  const ctx = readyContext();
  if (!ctx) return;
  const t = ctx.currentTime + Math.min(0.6, (distance * 0.27) / 343);
  const d = output(ctx, { distance, pan, send: 0.6, drive: 1.5, slap: 0.4 });
  currentWidth = 0.8;
  try {
    transient(ctx, d, t, 0.6 * size, 2600);
    tone(ctx, d, t, { type: "sine", f0: 120, f1: 36, dur: 0.8 * size, peak: 0.6, attack: 0.002 });
    noiseHit(ctx, d, t, { dur: 0.6 * size, kind: "brown", type: "lowpass", freq: 900, sweepTo: 130, q: 0.7, peak: 0.42, attack: 0.002 });
    noiseHit(ctx, d, t + 0.02, { dur: 0.9, kind: "pink", type: "highpass", freq: 3800, sweepTo: 1600, q: 0.7, peak: 0.08, attack: 0.02 });
    angelChoir(ctx, d, t + 0.02, [261.6, 392, 523.3, 659.3], 1.3, 0.1);
    for (const [f0, dur, peak] of [[523.25, 1.5, 0.1], [1046.5, 1.3, 0.08], [1568, 1.1, 0.06], [2637, 0.9, 0.035]]) {
      tone(ctx, d, t + 0.01, { type: "triangle", f0, dur, peak, attack: 0.002 });
    }
  } finally {
    currentWidth = 0;
  }
}

// 월식 런처의 폭발(사용자 요청 — "전용 소리") — explosionFx.js의 eclipseBlast와 같은 시각표. 검은 달이 해를 가리는 0.24초 동안은
// 소리가 빨려 들며 먹먹해지고(낮은 울림이 차오른다), 터지기 직전 다이아몬드 반지가 "팅", 0.24초에 깊은 "쾅"과 함께 은빛 화음이
// 길게 퍼진다.
export function playEclipseBlast({ distance = 0, pan = 0, size = 1 } = {}) {
  const ctx = readyContext();
  if (!ctx) return;
  const t = ctx.currentTime + Math.min(0.6, (distance * 0.27) / 343);
  const d = output(ctx, { distance, pan, send: 0.6, drive: 1.5, slap: 0.4 });
  currentWidth = 0.8;
  try {
    tone(ctx, d, t, { type: "sine", f0: 46, f1: 58, dur: 0.26, peak: 0.34, attack: 0.2 });
    noiseHit(ctx, d, t, { dur: 0.26, kind: "pink", type: "bandpass", freq: 2600, sweepTo: 380, q: 1.3, peak: 0.12, attack: 0.18 });
    tone(ctx, d, t + 0.15, { type: "sine", f0: 3951, dur: 0.5, peak: 0.06, attack: 0.002 });
    tone(ctx, d, t + 0.15, { type: "sine", f0: 5274, dur: 0.35, peak: 0.035, attack: 0.002 });
    const hit = t + 0.24;
    transient(ctx, d, hit, 0.62 * size, 2400);
    tone(ctx, d, hit, { type: "sine", f0: 110, f1: 30, dur: 0.9 * size, peak: 0.62, attack: 0.002 });
    noiseHit(ctx, d, hit, { dur: 0.7 * size, kind: "brown", type: "lowpass", freq: 900, sweepTo: 120, q: 0.7, peak: 0.44, attack: 0.002 });
    noiseHit(ctx, d, hit + 0.02, { dur: 1.1, kind: "pink", type: "highpass", freq: 4200, sweepTo: 1800, q: 0.7, peak: 0.07, attack: 0.03 });
    for (const [f0, dur, peak] of [[659.25, 1.6, 0.06], [1318.5, 1.5, 0.07], [1975.5, 1.3, 0.055], [2637, 1.1, 0.04], [3322, 0.9, 0.03]]) {
      tone(ctx, d, hit + 0.01, { type: "sine", f0, dur, peak, attack: 0.004 });
    }
    tone(ctx, d, hit + 0.01, { type: "triangle", f0: 987.77, dur: 1.2, peak: 0.035, attack: 0.004 });
  } finally {
    currentWidth = 0;
  }
}

// 크리스탈 폭탄의 폭발 — 낮은 충격에 유리가 산산이 깨지는 소리, 뒤로 맑은 조각들이 떨어진다.
export function playCrystalBlast({ distance = 0, pan = 0, size = 1 } = {}) {
  const ctx = readyContext();
  if (!ctx) return;
  const t = ctx.currentTime + Math.min(0.6, (distance * 0.27) / 343);
  const d = output(ctx, { send: 0.5, drive: 1.6, slap: 0.4 });
  currentWidth = 0.7;
  try {
    transient(ctx, d, t, 0.6 * size, 5000);
    tone(ctx, d, t, { type: "sine", f0: 150, f1: 40, dur: 0.56 * size, peak: 0.56, attack: 0.002 });
    noiseHit(ctx, d, t, { dur: 0.4 * size, kind: "brown", type: "lowpass", freq: 900, sweepTo: 150, q: 0.7, peak: 0.36, attack: 0.002 });
    noiseHit(ctx, d, t, { dur: 0.42 * size, type: "highpass", freq: 3600, sweepTo: 7600, q: 0.7, peak: 0.26, attack: 0.002 });
    for (let i = 0; i < 12; i++) {
      tone(ctx, d, t + 0.04 + i * 0.03 + Math.random() * 0.03, { type: "sine", f0: 1800 + Math.random() * 4600, dur: 0.2, peak: 0.05, attack: 0.001 });
    }
  } finally {
    currentWidth = 0;
  }
}

// 크리스탈 수류탄의 폭발 — 원석이 "쩍" 갈라지는 낮은 충격과 돌 부서지는 소리, 유리가 산산이 깨지는 소리, 결정이 내려오며 울리는
// 종소리 폭포, 1.2초 뒤 결정 꽃이 부서지는 두 번째 "챙그랑"과 반짝이는 잔향.
export function playGeodeBlast({ distance = 0, pan = 0, size = 1 } = {}) {
  const ctx = readyContext();
  if (!ctx) return;
  const t = ctx.currentTime + Math.min(0.6, (distance * 0.27) / 343);
  const d = output(ctx, { distance, pan, send: 0.55, drive: 1.6, slap: 0.4 });
  currentWidth = 0.8;
  try {
    transient(ctx, d, t, 0.7 * size, 4200);
    tone(ctx, d, t, { type: "sine", f0: 170, f1: 36, dur: 0.62 * size, peak: 0.6, attack: 0.002 });
    noiseHit(ctx, d, t, { dur: 0.3 * size, kind: "crackle", type: "bandpass", freq: 1400, sweepTo: 500, q: 0.9, peak: 0.34, attack: 0.002 });
    noiseHit(ctx, d, t, { dur: 0.45 * size, kind: "brown", type: "lowpass", freq: 900, sweepTo: 140, q: 0.7, peak: 0.38, attack: 0.002 });
    noiseHit(ctx, d, t + 0.01, { dur: 0.5 * size, type: "highpass", freq: 4200, sweepTo: 8200, q: 0.7, peak: 0.24, attack: 0.002 });
    [4186, 3520, 3136, 2637, 2349, 2093, 1760, 1568, 1319].forEach((f, i) => {
      tone(ctx, d, t + 0.05 + i * 0.045, { type: "sine", f0: f, dur: 0.5, peak: 0.055, attack: 0.002 });
      tone(ctx, d, t + 0.05 + i * 0.045, { type: "sine", f0: f * 2.76, dur: 0.18, peak: 0.012, attack: 0.002 });
    });
    const shatter = t + 1.2;
    noiseHit(ctx, d, shatter, { dur: 0.35, type: "highpass", freq: 3800, sweepTo: 9000, q: 0.8, peak: 0.18, attack: 0.002 });
    for (let i = 0; i < 14; i++) {
      tone(ctx, d, shatter + i * 0.022 + Math.random() * 0.03, { type: "sine", f0: 2200 + Math.random() * 4800, dur: 0.22, peak: 0.04, attack: 0.001 });
    }
    tone(ctx, d, shatter + 0.05, { type: "sine", f0: 2093, dur: 1.1, peak: 0.03, attack: 0.01 });
    tone(ctx, d, shatter + 0.05, { type: "sine", f0: 3136, dur: 0.9, peak: 0.02, attack: 0.01 });
  } finally {
    currentWidth = 0;
  }
}

// 에너지 런처의 폭발 — 빛이 빨려 드는 짧은 "흡" 뒤에 묵직한 플라스마 "쿠웅"과 찢어지는 방전, 번개가 지직거리는 꼬리, 높게
// 떨며 식는 이온 소리, 바닥에서 잔 전기가 몇 번 "틱틱" 튄다.
export function playPlasmaBlast({ distance = 0, pan = 0, size = 1 } = {}) {
  const ctx = readyContext();
  if (!ctx) return;
  const t = ctx.currentTime + Math.min(0.6, (distance * 0.27) / 343);
  const d = output(ctx, { distance, pan, send: 0.5, drive: 2, slap: 0.45 });
  currentWidth = 0.8;
  try {
    tone(ctx, d, t, { type: "sine", f0: 300, f1: 900, dur: 0.05, peak: 0.12, attack: 0.002 });
    const hit = t + 0.045;
    transient(ctx, d, hit, 0.75 * size, 3000);
    tone(ctx, d, hit, { type: "sine", f0: 150, f1: 32, dur: 0.75 * size, peak: 0.62, attack: 0.002 });
    tone(ctx, d, hit, { type: "sawtooth", f0: 4200, f1: 160, dur: 0.34 * size, peak: 0.14, attack: 0.002 });
    tone(ctx, d, hit, { type: "square", f0: 90, f1: 40, dur: 0.3 * size, peak: 0.08, attack: 0.002 });
    noiseHit(ctx, d, hit, { dur: 0.5 * size, kind: "brown", type: "lowpass", freq: 900, sweepTo: 130, q: 0.7, peak: 0.44, attack: 0.002 });
    noiseHit(ctx, d, hit, { dur: 0.55 * size, kind: "crackle", type: "bandpass", freq: 3800, sweepTo: 1200, q: 0.8, peak: 0.32, attack: 0.002 });
    tone(ctx, d, hit + 0.12, { type: "sine", f0: 2400, f1: 900, dur: 0.6, peak: 0.035, attack: 0.02 });
    tone(ctx, d, hit + 0.12, { type: "sine", f0: 2460, f1: 930, dur: 0.6, peak: 0.03, attack: 0.02 });
    for (let i = 0; i < 6; i++) {
      const at = hit + 0.35 + i * 0.13 + Math.random() * 0.06;
      noiseHit(ctx, d, at, { dur: 0.03, kind: "crackle", type: "highpass", freq: 3000, peak: 0.07 * (1 - i / 7), attack: 0.001 });
    }
  } finally {
    currentWidth = 0;
  }
}

// 에너지 수류탄의 폭발 — 전기가 "지직" 터지고 낮은 충격이 받친다.
export function playEnergyBlast({ distance = 0, pan = 0, size = 1 } = {}) {
  const ctx = readyContext();
  if (!ctx) return;
  const t = ctx.currentTime + Math.min(0.6, (distance * 0.27) / 343);
  const d = output(ctx, { distance, pan, send: 0.4, drive: 2, slap: 0.4 });
  currentWidth = 0.7;
  try {
    transient(ctx, d, t, 0.65 * size, 3200);
    tone(ctx, d, t, { type: "sine", f0: 140, f1: 38, dur: 0.6 * size, peak: 0.58, attack: 0.002 });
    tone(ctx, d, t, { type: "sawtooth", f0: 3200, f1: 180, dur: 0.3 * size, peak: 0.13, attack: 0.002 });
    noiseHit(ctx, d, t, { dur: 0.46 * size, kind: "crackle", type: "bandpass", freq: 3600, sweepTo: 1100, q: 0.8, peak: 0.3, attack: 0.002 });
    noiseHit(ctx, d, t, { dur: 0.4 * size, kind: "brown", type: "lowpass", freq: 800, sweepTo: 140, q: 0.7, peak: 0.42, attack: 0.002 });
  } finally {
    currentWidth = 0;
  }
}

// 사이버 C4의 폭발 — 큰 전기 방전이 끊기듯 지직거리고 낮은 울림이 받친다.
export function playCyberBlast({ distance = 0, pan = 0, size = 1 } = {}) {
  const ctx = readyContext();
  if (!ctx) return;
  const t = ctx.currentTime + Math.min(0.6, (distance * 0.27) / 343);
  const d = output(ctx, { distance, pan, send: 0.4, drive: 2.2, slap: 0.4 });
  currentWidth = 0.75;
  try {
    transient(ctx, d, t, 0.7 * size, 3400);
    tone(ctx, d, t, { type: "sine", f0: 150, f1: 34, dur: 0.7 * size, peak: 0.62, attack: 0.002 });
    tone(ctx, d, t, { type: "sawtooth", f0: 2400, f1: 80, dur: 0.42 * size, peak: 0.16, attack: 0.002 });
    noiseHit(ctx, d, t, { dur: 0.55 * size, kind: "crackle", type: "bandpass", freq: 3200, sweepTo: 900, q: 0.8, peak: 0.34, attack: 0.002 });
    noiseHit(ctx, d, t, { dur: 0.5 * size, kind: "brown", type: "lowpass", freq: 900, sweepTo: 140, q: 0.7, peak: 0.48, attack: 0.002 });
    for (let i = 0; i < 7; i++) { // 끊기는 방전
      tone(ctx, d, t + 0.12 + i * 0.05, { type: "square", f0: 1400 - i * 150, dur: 0.022, peak: 0.07 * (1 - i / 8), attack: 0.001 });
    }
  } finally {
    currentWidth = 0;
  }
}

// 코인 런처의 폭발 — 픽셀 폭발에 사각파가 칸칸이 굴러떨어지는 소리를 얹었다. 옛날 게임에서 보스가 터질 때의 그 소리다.
export function playArcadeBlast({ distance = 0, pan = 0, size = 1 } = {}) {
  playPixelBlast({ distance, pan, size });
  const ctx = readyContext();
  if (!ctx) return;
  const t = ctx.currentTime + Math.min(0.6, (distance * 0.27) / 343);
  const d = output(ctx, { distance, pan, send: 0.3 });
  [1046.5, 783.99, 622.25, 523.25, 392, 311.13, 261.63].forEach((f, i) => {
    tone(ctx, d, t + 0.05 + i * 0.05, { type: "square", f0: f, dur: 0.05, peak: 0.08, attack: 0.001 });
  });
}

// 공허 런처의 폭발 — 공기가 0.2초 동안 빨려 들며 커지다가 낮게 터지고, 유리가 울리듯 맑은 잔향이 남는다.
// 화면의 검은 구가 커졌다 터지는 시간(explosionFx.js의 voidBlast)과 맞췄다.
export function playVoidBlast({ distance = 0, pan = 0, size = 1 } = {}) {
  const ctx = readyContext();
  if (!ctx) return;
  const t = ctx.currentTime + Math.min(0.6, (distance * 0.27) / 343);
  const d = output(ctx, { distance, pan, send: 0.6, drive: 2.4, slap: 0.6 });
  currentWidth = 0.85;
  try {
    noiseHit(ctx, d, t, { dur: 0.2, kind: "pink", type: "bandpass", freq: 300, sweepTo: 3200, q: 1.4, peak: 0.5, attack: 0.16 });
    tone(ctx, d, t, { type: "sawtooth", f0: 60, f1: 520, dur: 0.2, peak: 0.12, attack: 0.15 });
    const boom = t + 0.2;
    transient(ctx, d, boom, 0.7 * size, 3000);
    tone(ctx, d, boom, { type: "sine", f0: 76, f1: 20, dur: 1.1 * size, peak: 0.8, glide: 0.8 });
    tone(ctx, d, boom, { type: "sawtooth", f0: 130, f1: 36, dur: 0.4, peak: 0.26 });
    noiseHit(ctx, d, boom, { dur: 1.5, kind: "brown", type: "lowpass", freq: 900, sweepTo: 80, q: 0.7, peak: 0.72, attack: 0.01 });
    for (const f of [1320, 1980, 2640]) {
      tone(ctx, d, boom + 0.02, { type: "sine", f0: f, f1: f * 0.8, dur: 0.9, peak: 0.03, attack: 0.01 });
    }
  } finally {
    currentWidth = 0;
  }
}

// 날아가는 로켓의 "쉬이익"(사용자 요청 — "더 리얼하게") — 로켓 하나마다 켜고, main.js가 매 프레임
// 로켓 자리(거리·좌우)를 넘겨 소리가 로켓을 따라간다. 멀어질수록 작고 먹먹해지고(고역 차단),
// 추진기가 붙을수록(boost) 음이 올라간다. 터지거나 사라지면 stop. low면 공허 런처의 낮은 "우웅"이다.
export function startRocketLoop({ low = false, pixel = false, angel = false, eclipse = false } = {}) {
  const ctx = readyContext();
  if (!ctx) return null;
  const t = ctx.currentTime;
  const out = output(ctx, { send: 0.22 });
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(0.3, t + 0.06);
  const panner = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
  const lp = ctx.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.value = 9000;
  const sources = [];
  for (const [kind, type, freq, q, level] of [["pink", "bandpass", 1100, 0.9, 1], ["brown", "lowpass", 280, 0.7, 0.9]]) {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffers(ctx)[kind];
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    const g = ctx.createGain();
    g.gain.value = level;
    src.connect(f).connect(g).connect(lp);
    src.start(t, Math.random() * (NOISE_SECONDS - 0.5));
    sources.push({ src, f, type });
  }
  if (angel) { // 금빛 창 — 맑은 화음이 뒤따른다
    for (const [freq, peak] of [[1046.5, 0.05], [1568, 0.04], [2093, 0.03]]) {
      const osc = ctx.createOscillator();
      osc.frequency.value = freq;
      const level = ctx.createGain();
      level.gain.value = peak;
      osc.connect(level).connect(lp);
      osc.start(t);
      sources.push({ src: osc });
    }
  }
  if (eclipse) { // 월식탄 — 맥놀이하는 맑은 두 음이 은빛으로 떨고, 그 밑에 낮은 울림이 깔린다
    for (const [freq, peak] of [[659.25, 0.035], [663.1, 0.035], [1318.5, 0.018], [82.4, 0.09]]) {
      const osc = ctx.createOscillator();
      osc.frequency.value = freq;
      const level = ctx.createGain();
      level.gain.value = peak;
      osc.connect(level).connect(lp);
      osc.start(t);
      sources.push({ src: osc });
    }
  }
  if (pixel) { // 옛날 게임기의 로켓 — 사각파가 덜덜 떨며 따라붙는다
    const osc = ctx.createOscillator();
    osc.type = "square";
    osc.frequency.value = 150;
    const wobble = ctx.createOscillator();
    wobble.type = "square";
    wobble.frequency.value = 18;
    const depth = ctx.createGain();
    depth.gain.value = 40;
    wobble.connect(depth).connect(osc.frequency);
    const level = ctx.createGain();
    level.gain.value = 0.16;
    osc.connect(level).connect(lp);
    osc.start(t);
    wobble.start(t);
    sources.push({ src: osc }, { src: wobble });
  }
  if (panner) lp.connect(gain).connect(panner).connect(out);
  else lp.connect(gain).connect(out);
  let stopped = false;
  return {
    update(distance = 0, pan = 0, boost = 1) {
      if (stopped) return;
      const now = ctx.currentTime;
      const vol = 0.34 * Math.max(0.05, Math.min(1, 10 / Math.max(10, distance)));
      gain.gain.setTargetAtTime(vol, now, 0.05);
      if (panner) panner.pan.setTargetAtTime(Math.max(-1, Math.min(1, pan)), now, 0.05);
      lp.frequency.setTargetAtTime(Math.max(900, 9000 - distance * 55), now, 0.08);
      sources[0].f.frequency.setTargetAtTime(low ? 260 + boost * 200 : 800 + boost * 700, now, 0.08);
    },
    stop() {
      if (stopped) return;
      stopped = true;
      const now = ctx.currentTime;
      gain.gain.setTargetAtTime(0.0001, now, 0.03);
      for (const s of sources) s.src.stop(now + 0.25);
    },
  };
}

// 수류탄이 튕길 때 — 금속 공이 바닥에 "땡"(세게 부딪힐수록 크다).
export function playGrenadeBounce(impactSpeed = 10, style = null) {
  const ctx = readyContext();
  if (!ctx) return;
  const k = Math.max(0.15, Math.min(1, impactSpeed / 18));
  const d = output(ctx, { send: 0.15 });
  const t = ctx.currentTime;
  if (style === "void") { // 쇠붙이가 아니다 — 낮게 울리고 만다
    tone(ctx, d, t, { type: "sine", f0: 150, f1: 70, dur: 0.14, peak: 0.16 * k });
    tone(ctx, d, t, { type: "sine", f0: 1400, f1: 900, dur: 0.12, peak: 0.02 * k, attack: 0.002 });
    return;
  }
  noiseHit(ctx, d, t, { dur: 0.03, type: "bandpass", freq: 1400, q: 2, peak: 0.25 * k });
  tone(ctx, d, t, { type: "sine", f0: 1650 * jitter(0.1), dur: 0.12, peak: 0.06 * k, attack: 0.001 });
  tone(ctx, d, t, { type: "sine", f0: 2900 * jitter(0.1), dur: 0.08, peak: 0.03 * k, attack: 0.001 });
}

// 스토퍼(올가미)가 다리에 감겼다 — 밧줄이 "착" 휘감기는 짧은 바람 세 번 + 매듭이 조여 드는 "끼익". self(내 다리가 묶였다)면
// 귀 바로 옆이라 크고, 조인 밧줄이 한 번 더 버티며 삐걱댄다. 아니면(내가 상대를 묶었다) 그 자리(distance · pan)에서 들린다.
// look — 던진 사람의 스토퍼 스킨(공허 · 드래곤은 감기는 소리가 다르다). 내가 묶일 때(self)는 누가 던졌는지 몰라 기본 소리다.
export function playStopperBind(self = false, { distance = 0, pan = 0 } = {}, look = null) {
  const ctx = readyContext();
  if (!ctx) return;
  const d = output(ctx, { distance, pan, send: look === "voidStopper" ? 0.35 : 0.1, volume: self ? 1 : 0.75 });
  const t = ctx.currentTime;
  if (look === "voidStopper") {
    // 공허 족쇄 — 사슬이 휘감기는 "차라락" 끝에 족쇄가 잠기는 맑은 "칭", 아래로 공허의 낮은 맥놀이가 깔린다.
    transient(ctx, d, t, 0.26, 4200);
    for (let i = 0; i < 5; i++) clack(ctx, d, t + 0.01 + i * 0.032, { freq: 2500 + i * 260, peak: 0.085, dur: 0.012 });
    tone(ctx, d, t + 0.17, { type: "sine", f0: 1318.5, dur: 0.55, peak: 0.05, attack: 0.003 });
    tone(ctx, d, t + 0.17, { type: "sine", f0: 1975.5, dur: 0.42, peak: 0.03, attack: 0.003 });
    tone(ctx, d, t + 0.1, { type: "sine", f0: 82, f1: 70, dur: 0.6, peak: 0.15, attack: 0.03 });
    tone(ctx, d, t + 0.1, { type: "sine", f0: 85, f1: 72, dur: 0.6, peak: 0.15, attack: 0.03 });
    return;
  }
  if (look === "dragonStopper") {
    // 용 몸통 — 불길이 "화르륵" 휘감기며 비늘이 맞부딪치고, 낮게 으르렁댄다.
    transient(ctx, d, t, 0.3, 3000);
    noiseHit(ctx, d, t, { dur: 0.5, kind: "brown", type: "lowpass", freq: 1600, sweepTo: 300, q: 0.7, peak: 0.32, attack: 0.01 });
    noiseHit(ctx, d, t + 0.05, { dur: 0.6, kind: "crackle", type: "bandpass", freq: 2200, q: 0.8, peak: 0.17, attack: 0.03 });
    for (let i = 0; i < 3; i++) clack(ctx, d, t + 0.02 + i * 0.05, { freq: 1500 + i * 220, peak: 0.08, dur: 0.02 });
    tone(ctx, d, t + 0.12, { type: "sawtooth", f0: 70, f1: 110, dur: 0.35, peak: 0.1, attack: 0.05 });
    tone(ctx, d, t + 0.12, { type: "sawtooth", f0: 74, f1: 104, dur: 0.35, peak: 0.1, attack: 0.05 });
    return;
  }
  transient(ctx, d, t, 0.28, 3800); // 밧줄이 몸에 처음 닿는 "착"
  for (let i = 0; i < 3; i++) {
    swing(ctx, d, t + 0.01 + i * 0.045, { freq: 900 + i * 220, to: 2200 + i * 300, dur: 0.06, peak: 0.22 });
  }
  // 조여 드는 삼베 — 좁은 대역 잡음이 아래로 끌리며 삐걱인다.
  noiseHit(ctx, d, t + 0.15, { dur: 0.2, type: "bandpass", freq: 1100, sweepTo: 700, q: 7, peak: 0.16, attack: 0.01 });
  tone(ctx, d, t + 0.15, { type: "triangle", f0: 210, f1: 160, dur: 0.18, peak: 0.06, attack: 0.01 });
  if (!self) return;
  noiseHit(ctx, d, t + 0.55, { dur: 0.24, type: "bandpass", freq: 850, sweepTo: 1000, q: 8, peak: 0.1, attack: 0.03 });
  tone(ctx, d, t + 0.55, { type: "triangle", f0: 170, f1: 190, dur: 0.22, peak: 0.04, attack: 0.03 });
}

// 바늘이 판에서 튀어나오는 "샥" — 짧은 쇳소리가 위로 긁히고 끝이 가늘게 운다. 멀면 작고 둔하다(main.js가 가까운 것만, 자주 내지 않게 거른다).
export function playNeedlePop({ distance = 0, pan = 0 } = {}) {
  const ctx = readyContext();
  if (!ctx) return;
  const d = output(ctx, { distance, pan, send: 0.08, volume: 0.55 });
  const t = ctx.currentTime;
  const j = jitter(0.08);
  noiseHit(ctx, d, t, { dur: 0.06, type: "bandpass", freq: 2600 * j, sweepTo: 7200 * j, q: 2.4, peak: 0.16, attack: 0.002 });
  clack(ctx, d, t + 0.004, { freq: 5200 * j, peak: 0.07, dur: 0.01 });
  tone(ctx, d, t + 0.01, { type: "triangle", f0: 3520 * j, f1: 3300 * j, dur: 0.12, peak: 0.025, attack: 0.002 });
}

// 바늘에 찔렸다 — 둔한 "푹"과 짧게 쓸리는 쇳소리. 내가 찔렸으면 가깝게, 남이 찔렸으면 그 자리에서.
export function playNeedleStab({ distance = 0, pan = 0 } = {}) {
  const ctx = readyContext();
  if (!ctx) return;
  const d = output(ctx, { distance, pan, send: 0.06, volume: 0.8 });
  const t = ctx.currentTime;
  const j = jitter(0.1);
  noiseHit(ctx, d, t, { dur: 0.05, kind: "pink", type: "lowpass", freq: 1200 * j, sweepTo: 300, q: 1.4, peak: 0.3, attack: 0.001 });
  tone(ctx, d, t, { type: "sine", f0: 260 * j, f1: 110, dur: 0.07, peak: 0.2 });
  noiseHit(ctx, d, t + 0.01, { dur: 0.05, type: "highpass", freq: 5200, q: 0.8, peak: 0.06, attack: 0.002 });
}

// C4 경고음 — 깜빡일 때마다. urgency(0~1)가 클수록 높아진다(터지기 직전엔 날카롭다).
export function playC4Beep(urgency = 0, distance = 0, pan = 0, skin = null) {
  const ctx = readyContext();
  if (!ctx) return;
  const d = output(ctx, { distance, pan, send: skin === "voidBomb" ? 0.3 : 0.08, volume: 0.6 });
  if (skin === "retroBomb") { // 레트로 C4 — 자명종의 "똑딱", 터질 때가 가까우면 종이 떤다
    clack(ctx, d, ctx.currentTime, { freq: 2600 + urgency * 500, peak: 0.1, dur: 0.008 });
    if (urgency > 0.7) tone(ctx, d, ctx.currentTime + 0.01, { type: "triangle", f0: 2093, dur: 0.05, peak: 0.05, attack: 0.001 });
    return;
  }
  if (skin === "cyberBomb") { // 사이버 C4 — 맑은 전자음 두 개가 겹치고 터질 때가 가까우면 높아진다
    tone(ctx, d, ctx.currentTime, { type: "sine", f0: 1760 + urgency * 1100, dur: 0.05, peak: 0.08, attack: 0.001 });
    tone(ctx, d, ctx.currentTime + 0.03, { type: "sawtooth", f0: 2640 + urgency * 1650, dur: 0.03, peak: 0.022, attack: 0.001 });
    return;
  }
  if (skin === "pixelBomb") { // 픽셀 폭탄 — 게임기의 경고음처럼 두 음을 번갈아 낸다
    tone(ctx, d, ctx.currentTime, { type: "square", f0: 880 + urgency * 660, dur: 0.035, peak: 0.07, attack: 0.001 });
    tone(ctx, d, ctx.currentTime + 0.04, { type: "square", f0: 1320 + urgency * 990, dur: 0.035, peak: 0.06, attack: 0.001 });
    return;
  }
  if (skin === "voidBomb") { // 공허 폭발 — 삑 대신 낮은 맥박이 빨라지며 올라간다
    tone(ctx, d, ctx.currentTime, { type: "sine", f0: 180 + urgency * 420, f1: 110 + urgency * 300, dur: 0.1, peak: 0.26, attack: 0.004 });
    return;
  }
  tone(ctx, d, ctx.currentTime, { type: "square", f0: 1900 + urgency * 1300, dur: 0.05, peak: 0.07, attack: 0.002 });
}

// 용암이 닿는 소리 — "철퍽"에 지글거림이 따라온다.
export function playDemonSplat({ distance = 0, pan = 0 } = {}) {
  const ctx = readyContext();
  if (!ctx) return;
  const d = output(ctx, { distance, pan, send: 0.14, volume: 0.85 });
  const t = ctx.currentTime;
  noiseHit(ctx, d, t, { dur: 0.09, kind: "pink", type: "lowpass", freq: 2200, sweepTo: 260, q: 2.2, peak: 0.36, attack: 0.002 });
  noiseHit(ctx, d, t + 0.02, { dur: 0.3, kind: "crackle", type: "highpass", freq: 2600, sweepTo: 5200, q: 0.7, peak: 0.14, attack: 0.01 });
  tone(ctx, d, t, { type: "sine", f0: 300 * jitter(0.15), f1: 90, dur: 0.1, peak: 0.16 });
}

// 페인트가 터지는 "철퍽" — 젖은 소리는 **필터를 빠르게 닫는** 잡음 + 아래로 꺾이는 음이다.
export function playPaintSplat({ distance = 0, pan = 0 } = {}) {
  const ctx = readyContext();
  if (!ctx) return;
  const d = output(ctx, { distance, pan, send: 0.1, volume: 0.85 });
  const t = ctx.currentTime;
  noiseHit(ctx, d, t, { dur: 0.09, kind: "pink", type: "lowpass", freq: 2600, sweepTo: 260, q: 2.2, peak: 0.42, attack: 0.001 });
  tone(ctx, d, t, { type: "sine", f0: 520 * jitter(0.15), f1: 140, dur: 0.07, peak: 0.18, glide: 0.5 });
  // 튀는 방울 — 아주 작은 "똑" 몇 개.
  for (let i = 0; i < 3; i++) {
    tone(ctx, d, t + 0.05 + Math.random() * 0.12, { type: "sine", f0: 900 + Math.random() * 700, f1: 500, dur: 0.03, peak: 0.04 });
  }
}

// 픽셀 페인트볼 건의 탄착음 — 철퍽 대신 사각파 "뿍"과 칸으로 튀는 작은 음들.
export function playPixelSplat({ distance = 0, pan = 0 } = {}) {
  const ctx = readyContext();
  if (!ctx) return;
  const d = output(ctx, { distance, pan, send: 0.1, volume: 0.85 });
  const t = ctx.currentTime;
  tone(ctx, d, t, { type: "square", f0: 520 * jitter(0.1), f1: 130, dur: 0.08, peak: 0.16, attack: 0.001 });
  noiseHit(ctx, d, t, { dur: 0.06, kind: "crackle", type: "lowpass", freq: 2400, peak: 0.16, attack: 0.001 });
  for (let i = 0; i < 3; i++) {
    tone(ctx, d, t + 0.05 + i * 0.04, { type: "square", f0: 900 + i * 260, dur: 0.025, peak: 0.04, attack: 0.001 });
  }
}

// 물폭탄이 터지는 "풍덩" — 낮게 내려앉는 음 + 필터가 닫히는 물소리 + 쏟아지는 물방울.
export function playWaterSplash({ distance = 0, pan = 0 } = {}) {
  const ctx = readyContext();
  if (!ctx) return;
  const d = output(ctx, { distance, pan, send: 0.2, volume: 1 });
  const t = ctx.currentTime;
  noiseHit(ctx, d, t, { dur: 0.3, kind: "pink", type: "lowpass", freq: 3400, sweepTo: 320, q: 1.8, peak: 0.6, attack: 0.002 });
  tone(ctx, d, t, { type: "sine", f0: 240 * jitter(0.1), f1: 62, dur: 0.24, peak: 0.42, glide: 0.5 });
  for (let i = 0; i < 9; i++) {
    tone(ctx, d, t + 0.1 + Math.random() * 0.5, { type: "sine", f0: 700 + Math.random() * 1100, f1: 420, dur: 0.035, peak: 0.05 });
  }
}

// ── 지속음: 화염방사기 · 미니건 모터 ───────────────────────────────────────────
// 매 프레임 main.js가 { flame, minigun }으로 "지금 그 무기를 쏘고 있나"를 넘긴다.
// 켜지는 순간 시작음, 켜져 있는 동안 반복음, 꺼지는 순간 끝음을 낸다.

let flameLoop = null; // { ctx, nodes, out }
let minigunLoop = null;

function stopLoopNodes(loop, fade) {
  const t = loop.ctx.currentTime;
  loop.out.gain.cancelScheduledValues(t);
  loop.out.gain.setValueAtTime(Math.max(0.0001, loop.out.gain.value), t);
  loop.out.gain.exponentialRampToValueAtTime(0.0001, t + fade);
  for (const n of loop.nodes) {
    try { n.stop(t + fade + 0.05); } catch { /* 이미 멈춤 */ }
  }
}

// 화염방사기 — "불을 내뿜는 것처럼"(사용자 요청). 세 겹:
//   1. 점화 — 가스에 불이 붙는 "후웅"(켜는 순간 한 번)
//   2. 불꽃 — 갈색 잡음의 **웅웅거리는 저역** + 분홍 잡음의 **쉬이익 가스** + 드문드문
//      **타닥거리는** 소리. 저역 필터를 느린 LFO로 흔들어 불길이 일렁이는 느낌을 준다.
//   3. 꺼짐 — 남은 가스가 빠지는 짧은 "푸시익"
function startFlame(ctx) {
  const t = ctx.currentTime;
  const out = output(ctx, { send: 0.2 });
  out.gain.setValueAtTime(0.0001, t);
  out.gain.exponentialRampToValueAtTime(1, t + 0.08);
  const { brown, pink, crackle } = noiseBuffers(ctx);
  const nodes = [];
  const loopSrc = (buf, filterType, freq, q, gain) => {
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = filterType;
    f.frequency.value = freq;
    f.Q.value = q;
    const g = ctx.createGain();
    g.gain.value = gain;
    src.connect(f).connect(g).connect(out);
    src.start(t, Math.random() * 1.5);
    nodes.push(src);
    return f;
  };
  const roar = loopSrc(brown, "lowpass", 520, 0.9, 0.85);
  loopSrc(pink, "bandpass", 2300, 0.8, 0.18);
  loopSrc(crackle, "highpass", 1800, 0.7, 0.55);
  // 일렁임 — 3.3Hz로 불꽃 저역 필터를 흔든다.
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 3.3;
  const depth = ctx.createGain();
  depth.gain.value = 190;
  lfo.connect(depth).connect(roar.frequency);
  lfo.start(t);
  nodes.push(lfo);
  // 점화 "후웅".
  noiseHit(ctx, out, t, { dur: 0.35, kind: "brown", type: "lowpass", freq: 200, sweepTo: 1600, sweepTime: 0.12, q: 0.8, peak: 0.9, attack: 0.02 });
  tone(ctx, out, t, { type: "sine", f0: 70, f1: 110, dur: 0.25, peak: 0.3 });
  return { ctx, nodes, out };
}

// 연기 발사기 스킨 — 불의 낮은 울림 없이 압축 가스가 빠지는 "쉬이익"만 이어진다.
function startSmoke(ctx) {
  const t = ctx.currentTime;
  const out = output(ctx, { send: 0.16 });
  out.gain.setValueAtTime(0.0001, t);
  out.gain.exponentialRampToValueAtTime(0.8, t + 0.06);
  const { pink } = noiseBuffers(ctx);
  const src = ctx.createBufferSource();
  src.buffer = pink;
  src.loop = true;
  const f = ctx.createBiquadFilter();
  f.type = "bandpass";
  f.frequency.value = 3400;
  f.Q.value = 0.6;
  const g = ctx.createGain();
  g.gain.value = 0.42;
  src.connect(f).connect(g).connect(out);
  src.start(t, Math.random() * 1.5);
  return { ctx, nodes: [src], out, smoke: true };
}

// 픽셀 화염방사기 — 불꽃 소리를 옛 게임기처럼 거칠게 깎는다. 낮은 사각파가 떨고 잡음이 칸칸이 끊긴다.
// 공허 방사기 — 낮은 맥놀이가 울리고 그 위로 바람이 빨려 드는 소리가 흐른다.
function startVoidFlame(ctx) {
  const t = ctx.currentTime;
  const out = output(ctx, { send: 0.3 });
  out.gain.setValueAtTime(0.0001, t);
  out.gain.exponentialRampToValueAtTime(0.7, t + 0.08);
  const { pink, brown } = noiseBuffers(ctx);
  const nodes = [];
  for (const [buffer, type, freq, level] of [[brown, "lowpass", 620, 0.6], [pink, "bandpass", 1300, 0.34]]) {
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.value = level;
    src.connect(f).connect(g).connect(out);
    src.start(t, Math.random() * 1.5);
    nodes.push(src);
  }
  for (const [freq, level] of [[58, 0.2], [61.5, 0.2], [116, 0.06]]) {
    const osc = ctx.createOscillator();
    osc.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.value = level;
    osc.connect(g).connect(out);
    osc.start(t);
    nodes.push(osc);
  }
  return { ctx, nodes, out, smoke: true };
}

function startPixelFlame(ctx) {
  const t = ctx.currentTime;
  const out = output(ctx, { send: 0.1 });
  out.gain.setValueAtTime(0.0001, t);
  out.gain.exponentialRampToValueAtTime(0.7, t + 0.05);
  const { crackle, brown } = noiseBuffers(ctx);
  const nodes = [];
  for (const [buffer, type, freq, level] of [[brown, "lowpass", 800, 0.5], [crackle, "bandpass", 2400, 0.6]]) {
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.value = level;
    src.connect(f).connect(g).connect(out);
    src.start(t, Math.random() * 1.5);
    nodes.push(src);
  }
  const buzz = ctx.createOscillator();
  buzz.type = "square";
  buzz.frequency.value = 96;
  const lfo = ctx.createOscillator();
  lfo.type = "square";
  lfo.frequency.value = 17;
  const depth = ctx.createGain();
  depth.gain.value = 26;
  lfo.connect(depth).connect(buzz.frequency);
  const level = ctx.createGain();
  level.gain.value = 0.09;
  buzz.connect(level).connect(out);
  buzz.start(t);
  lfo.start(t);
  nodes.push(buzz, lfo);
  return { ctx, nodes, out, smoke: true };
}

function stopFlame(loop) {
  const ctx = loop.ctx;
  // 남은 가스 "푸시익".
  const d = output(ctx, { send: 0.15 });
  noiseHit(ctx, d, ctx.currentTime, { dur: 0.3, kind: "pink", type: "bandpass", freq: 1600, sweepTo: 600, q: 1.1, peak: 0.16 });
  stopLoopNodes(loop, 0.22);
}

// 미니건 모터 — 포신이 도는 "위이잉". 켜면 0.35초에 걸쳐 회전이 올라가고(스핀업), 끄면
// 0.9초에 걸쳐 내려간다(스핀다운). 톱니파 + 사각파 두 줄에 기어가 맞물리는 덜덜거림을 얹는다.
function startMinigun(ctx) {
  const t = ctx.currentTime;
  const out = output(ctx, { send: 0.12 });
  out.gain.setValueAtTime(0.0001, t);
  out.gain.exponentialRampToValueAtTime(0.5, t + 0.12);
  const nodes = [];
  const oscs = [];
  for (const [type, mult, gain] of [["sawtooth", 1, 0.16], ["square", 2, 0.06], ["sine", 0.5, 0.22]]) {
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(60 * mult, t);
    osc.frequency.exponentialRampToValueAtTime(200 * mult, t + 0.35);
    const g = ctx.createGain();
    g.gain.value = gain;
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 1400;
    osc.connect(lp).connect(g).connect(out);
    osc.start(t);
    nodes.push(osc);
    oscs.push([osc, mult]);
  }
  // 기어 덜덜거림 — 분홍 잡음을 회전수에 맞춰 떨리는 음량으로.
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffers(ctx).pink;
  src.loop = true;
  const bp = ctx.createBiquadFilter();
  bp.type = "bandpass";
  bp.frequency.value = 1100;
  bp.Q.value = 1.4;
  const trem = ctx.createGain();
  trem.gain.value = 0.12;
  const lfo = ctx.createOscillator();
  lfo.type = "square";
  lfo.frequency.setValueAtTime(8, t);
  lfo.frequency.exponentialRampToValueAtTime(36, t + 0.35);
  const lfoDepth = ctx.createGain();
  lfoDepth.gain.value = 0.08;
  lfo.connect(lfoDepth).connect(trem.gain);
  src.connect(bp).connect(trem).connect(out);
  src.start(t, Math.random());
  lfo.start(t);
  nodes.push(src, lfo);
  return { ctx, nodes, out, oscs, lfo };
}

// 레트로 미니건(개틀링)의 돌아가는 소리 — 모터 대신 손잡이 크랭크. 낮은 나무 · 쇠 마찰음 위로 톱니가 "따르륵" 걸리는 소리가
// 회전수를 따라 빨라진다. 전기 미니건처럼 높게 우는 소리는 없다.
function startRetroMinigun(ctx) {
  const t = ctx.currentTime;
  const out = output(ctx, { send: 0.2 });
  out.gain.setValueAtTime(0.0001, t);
  out.gain.exponentialRampToValueAtTime(0.5, t + 0.1);
  const nodes = [];
  const oscs = [];
  const osc = ctx.createOscillator();
  osc.type = "triangle";
  osc.frequency.setValueAtTime(40, t);
  osc.frequency.exponentialRampToValueAtTime(110, t + 0.4);
  const og = ctx.createGain();
  og.gain.value = 0.14;
  const olp = ctx.createBiquadFilter();
  olp.type = "lowpass";
  olp.frequency.value = 600;
  osc.connect(olp).connect(og).connect(out);
  osc.start(t);
  nodes.push(osc);
  oscs.push([osc, 1]);
  // 톱니 — 높은 띠의 잡음을 사각파로 끊어 "따르륵".
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffers(ctx).pink;
  src.loop = true;
  const bp = ctx.createBiquadFilter();
  bp.type = "bandpass";
  bp.frequency.value = 2400;
  bp.Q.value = 2.2;
  const gate = ctx.createGain();
  gate.gain.value = 0.16; // 사각파 ±0.16과 더해 0 ~ 0.32로 끊긴다
  const lfo = ctx.createOscillator();
  lfo.type = "square";
  lfo.frequency.setValueAtTime(6, t);
  lfo.frequency.exponentialRampToValueAtTime(24, t + 0.4);
  const depth = ctx.createGain();
  depth.gain.value = 0.16;
  lfo.connect(depth).connect(gate.gain);
  src.connect(bp).connect(gate).connect(out);
  src.start(t, Math.random());
  lfo.start(t);
  nodes.push(src, lfo);
  // 나무 · 쇠 마찰 — 낮은 갈색 잡음.
  const rumble = ctx.createBufferSource();
  rumble.buffer = noiseBuffers(ctx).brown;
  rumble.loop = true;
  const rlp = ctx.createBiquadFilter();
  rlp.type = "lowpass";
  rlp.frequency.value = 500;
  const rg = ctx.createGain();
  rg.gain.value = 0.18;
  rumble.connect(rlp).connect(rg).connect(out);
  rumble.start(t, Math.random());
  nodes.push(rumble);
  return { ctx, nodes, out, oscs, lfo };
}

// 사이버 미니건의 돌아가는 소리 — 기어 대신 전기 터빈. 빠르게 치솟아 높게 우는 소리에 전기 잡음과 맥놀이가 겹친다.
// 크리스탈 미니건 — 유리 그릇을 문지르는 듯한 맥놀이가 회전수를 따라 오르고 그 위로 맑은 쉿 소리가 흐른다.
function startCrystalMinigun(ctx) {
  const t = ctx.currentTime;
  const out = output(ctx, { send: 0.35 });
  out.gain.setValueAtTime(0.0001, t);
  out.gain.exponentialRampToValueAtTime(0.5, t + 0.12);
  const nodes = [];
  const oscs = [];
  for (const [mult, gain] of [[1, 0.1], [1.006, 0.1], [2, 0.05], [3.01, 0.03], [0.5, 0.08]]) {
    const osc = ctx.createOscillator();
    osc.frequency.setValueAtTime(330 * mult, t);
    osc.frequency.exponentialRampToValueAtTime(880 * mult, t + 0.42);
    const g = ctx.createGain();
    g.gain.value = gain;
    osc.connect(g).connect(out);
    osc.start(t);
    nodes.push(osc);
    oscs.push([osc, mult]);
  }
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffers(ctx).pink;
  src.loop = true;
  const hp = ctx.createBiquadFilter();
  hp.type = "highpass";
  hp.frequency.value = 5200;
  const g = ctx.createGain();
  g.gain.value = 0.1;
  src.connect(hp).connect(g).connect(out);
  src.start(t, Math.random());
  nodes.push(src);
  // 맑은 소리가 회전수에 맞춰 떨린다 — 멈출 때 함께 느려진다.
  const lfo = ctx.createOscillator();
  lfo.frequency.setValueAtTime(8, t);
  lfo.frequency.exponentialRampToValueAtTime(24, t + 0.42);
  const depth = ctx.createGain();
  depth.gain.value = 0.05;
  lfo.connect(depth).connect(g.gain);
  lfo.start(t);
  nodes.push(lfo);
  return { ctx, nodes, out, oscs, lfo };
}

function startCyberMinigun(ctx) {
  const t = ctx.currentTime;
  const out = output(ctx, { send: 0.2 });
  out.gain.setValueAtTime(0.0001, t);
  out.gain.exponentialRampToValueAtTime(0.5, t + 0.1);
  const nodes = [];
  const oscs = [];
  const lp = ctx.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.setValueAtTime(700, t);
  lp.frequency.exponentialRampToValueAtTime(3400, t + 0.4);
  lp.Q.value = 3;
  lp.connect(out);
  for (const [type, mult, gain] of [["sawtooth", 1, 0.08], ["sawtooth", 1.013, 0.08], ["square", 0.5, 0.05], ["sine", 3, 0.05], ["sine", 0.25, 0.2]]) {
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(90 * mult, t);
    osc.frequency.exponentialRampToValueAtTime(620 * mult, t + 0.4);
    const g = ctx.createGain();
    g.gain.value = gain;
    osc.connect(g).connect(lp);
    osc.start(t);
    nodes.push(osc);
    oscs.push([osc, mult]);
  }
  // 전기 잡음 — 지직거리며 회전수에 맞춰 끊긴다.
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffers(ctx).crackle;
  src.loop = true;
  const bp = ctx.createBiquadFilter();
  bp.type = "bandpass";
  bp.frequency.value = 3000;
  bp.Q.value = 1;
  const trem = ctx.createGain();
  trem.gain.value = 0.09;
  const lfo = ctx.createOscillator();
  lfo.type = "square";
  lfo.frequency.setValueAtTime(10, t);
  lfo.frequency.exponentialRampToValueAtTime(48, t + 0.4);
  const lfoDepth = ctx.createGain();
  lfoDepth.gain.value = 0.06;
  lfo.connect(lfoDepth).connect(trem.gain);
  src.connect(bp).connect(trem).connect(out);
  src.start(t, Math.random());
  lfo.start(t);
  nodes.push(src, lfo);
  return { ctx, nodes, out, oscs, lfo };
}
function stopMinigun(loop) {
  const t = loop.ctx.currentTime;
  for (const [osc, mult] of loop.oscs) {
    osc.frequency.cancelScheduledValues(t);
    osc.frequency.setValueAtTime(osc.frequency.value, t);
    osc.frequency.exponentialRampToValueAtTime(40 * mult, t + 0.9);
  }
  loop.lfo.frequency.cancelScheduledValues(t);
  loop.lfo.frequency.setValueAtTime(loop.lfo.frequency.value, t);
  loop.lfo.frequency.exponentialRampToValueAtTime(5, t + 0.9);
  stopLoopNodes(loop, 0.9);
}

// main.js가 매 프레임 부른다. 상태가 **바뀔 때만** 소리를 켜거나 끈다.
export function updateWeaponLoops({ flame = false, flameStyle = "fire", minigun = false, minigunStyle = null } = {}) {
  if (flame && !flameLoop) {
    const ctx = readyContext();
    if (ctx) flameLoop = (flameStyle === "smoke" ? startSmoke : flameStyle === "pixel" ? startPixelFlame : flameStyle === "void" ? startVoidFlame : startFlame)(ctx);
  } else if (!flame && flameLoop) {
    if (flameLoop.smoke) stopLoopNodes(flameLoop, 0.25);
    else stopFlame(flameLoop);
    flameLoop = null;
  }
  if (minigun && !minigunLoop) {
    const ctx = readyContext();
    if (ctx) minigunLoop = minigunStyle === "cyber" ? startCyberMinigun(ctx) : minigunStyle === "crystal" ? startCrystalMinigun(ctx) : minigunStyle === "retro" ? startRetroMinigun(ctx) : startMinigun(ctx);
  } else if (!minigun && minigunLoop) {
    stopMinigun(minigunLoop);
    minigunLoop = null;
  }
}

// 미리 데우기 — 잡음 버퍼(3초 × 4종)와 반사음 버스는 처음 쓸 때 만든다. 첫 발에 그걸
// 만들면 그 한 프레임이 살짝 끊긴다. 라운드 카운트다운(쏘기 전) 때 불러 미리 만들어 둔다.
export function primeWeaponSounds() {
  const ctx = readyContext();
  if (!ctx) return;
  noiseBuffers(ctx);
  slapBus(ctx);
}

// 이 표에 있는 id 목록 — 검사 스크립트(2. 개발/scripts/check-loadout.mjs)가 config.js의
// 무기 id와 대조한다. 오타가 나면 그 무기만 조용히 무음이 되기 때문이다.
export const SOUNDED_WEAPONS = Object.keys(FIRE_RECIPES);
