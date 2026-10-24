// 매치 중에 나는 소리 — 라운드 시작 카운트다운과 적이 죽는 소리(사용자 요청 — "게임
// 시작할때 10초 카운트다운에 효과음 넣어줘. 그리고 적이 죽는 소리도", 이어서 "더 고퀄하게
// 최대한").
//
// 발사음(weaponSound.js)·화면 조작음(uiSound.js)·오프닝(openingSound.js)·배경음악
// (menuSound.js)과 같은 이유로 외부 음원을 전혀 쓰지 않고 Web Audio API로 직접 합성한다
// (사용자 요청 — "저작권 없는거로, 너가 만들어도 좋고").
//
// ## 무엇이 소리의 "급"을 만드나
//
// 처음 판은 오실레이터 하나에 음량 봉투만 씌운 것이었다. 그건 "삐" 소리지 악기가 아니다.
// 고쳐 쓰면서 아래 다섯 가지를 전부 넣었다 — 하나씩이 아니라 **겹쳐야** 급이 올라간다:
//
//   1. **공간(잔향)** — audioBus.js의 공용 리버브로 보낸다. 울림이 없으면 소리가 귀 앞에서
//      뚝 끊겨 싸구려로 들린다. 소리마다 보내는 양을 다르게 줘 거리감을 만든다.
//   2. **디튠 레이어** — 같은 음을 몇 센트 어긋나게 두 겹 이상 쌓으면 맥놀이가 생겨 두껍고
//      살아 있는 소리가 된다(유니즌). 한 겹짜리 사인파와는 완전히 다르다.
//   3. **필터 움직임** — 밝기가 고정된 소리는 기계적이다. 로우패스를 열었다 닫으며 음색
//      자체가 변하게 한다.
//   4. **트랜지언트** — 모든 실제 소리는 시작에 "때리는" 순간이 있다. 짧은 잡음 한 겹을
//      앞에 붙이면 같은 음도 또렷하게 들린다.
//   5. **흔들림** — 매번 똑같으면 기계음이다. 피치·타이밍을 미세하게 난수로 흔든다.
//
// ## 카운트다운 — 10초 내내 같은 소리를 내지 않는다
//
// 10번을 똑같이 "삑" 하면 시계 소리일 뿐이고, 언제 시작하는지도 알 수 없다. 세 단계다
// (0. 설계/2. 게임 시스템.md "라운드 시작 카운트다운 소리"):
//
//   10~4초 — 정밀한 시계의 **틱-톡**(두 음이 번갈아, 좌우로도 살짝). 무기를 고르는 동안 방해되지
//            않게 작게, 남은 시간이 줄수록 조금씩 또렷해진다.
//    3~1초 — 한 단계씩 **높아지는 종소리**(A4 → C#5 → E5, A장조 3화음)를 FM 종으로 + 저음 "쿵".
//            음이 올라가니 숫자를 안 봐도 "이제 곧"이라는 게 귀로 들린다. 1에서는 0초를 향해
//            빨려 들어가는 역방향 휘몰이가 붙는다.
//       0초 — **시작음**: 저음 "쾅" + 필터가 확 열렸다 닫히는 A장조 화음 + 꼭대기의 종.
//   그리고 10초 내내 아주 작은 **긴장 상승음**이 깔린다(낮은 A에서 한 옥타브 위로, 점점 밝게).
//   (사용자 요청 — "카운트다운 소리도 세련되게")
//
// ## 적이 죽는 소리 — 내가 죽인 건지 알 수 있어야 한다
//
// 피격음과 구분되지 않으면 "맞혔다"와 "죽였다"를 헷갈린다. 네 겹으로 쌓고(하강음 · 임팩트 ·
// 장비 쓸리는 소리 · 금속 울림) **왼쪽에서 죽었으면 왼쪽에서** 들리게 패닝한다.

import { getSharedAudioContext } from "./audioContext.js";
import { createVoice } from "./audioBus.js";

function readyContext() {
  const ctx = getSharedAudioContext();
  if (!ctx) return null;
  if (ctx.state !== "running") {
    ctx.resume();
    return null;
  }
  return ctx;
}

// 지수 램프는 0을 목표로 삼을 수 없다(실제 Web Audio가 예외를 던진다) — 들리지 않는
// 값으로 수렴시킨다.
const SILENT = 0.0001;

// 짧은 잡음 한 방 — "때리는" 트랜지언트의 재료. sweepTo를 주면 필터가 그 주파수까지
// 미끄러져 "치익" 하고 지나가는 느낌이 된다.
function noise(ctx, out, when, { duration, filterType, freq, sweepTo, q = 1, peak }) {
  const length = Math.max(1, Math.ceil(ctx.sampleRate * duration));
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = filterType;
  filter.frequency.setValueAtTime(freq, when);
  if (sweepTo) filter.frequency.exponentialRampToValueAtTime(Math.max(30, sweepTo), when + duration);
  filter.Q.value = q;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(peak, when);
  gain.gain.exponentialRampToValueAtTime(SILENT, when + duration);
  src.connect(filter).connect(gain).connect(out);
  src.start(when);
  src.stop(when + duration);
}

// 음 하나. detune(센트)으로 유니즌 레이어를 만들고, cutoff를 주면 로우패스가 함께
// 움직여 음색이 변한다.
function tone(ctx, out, when, {
  type = "sine", from, to = from, duration, peak,
  attack = 0.006, detune = 0, cutoff = null, cutoffTo = null, q = 0.7,
}) {
  const osc = ctx.createOscillator();
  osc.type = type;
  osc.detune.value = detune;
  osc.frequency.setValueAtTime(from, when);
  if (to !== from) osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), when + duration);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(SILENT, when);
  gain.gain.exponentialRampToValueAtTime(peak, when + Math.min(attack, duration * 0.3));
  gain.gain.exponentialRampToValueAtTime(SILENT, when + duration);
  let node = osc;
  if (cutoff) {
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.Q.value = q;
    filter.frequency.setValueAtTime(cutoff, when);
    if (cutoffTo) filter.frequency.exponentialRampToValueAtTime(Math.max(60, cutoffTo), when + duration);
    node.connect(filter);
    node = filter;
  }
  node.connect(gain).connect(out);
  osc.start(when);
  osc.stop(when + duration + 0.02);
}

// 같은 음을 살짝 어긋난 여러 겹으로 쌓는다 — 맥놀이가 생겨 한 겹보다 훨씬 두껍고 살아
// 있는 소리가 된다(유니즌). 겹마다 음량을 나눠 전체 크기는 그대로 둔다.
function unison(ctx, out, when, opts, spreadCents = 7, voices = 2) {
  for (let i = 0; i < voices; i++) {
    const offset = voices === 1 ? 0 : (i / (voices - 1) - 0.5) * 2 * spreadCents;
    tone(ctx, out, when, { ...opts, peak: opts.peak / voices, detune: offset });
  }
}

// FM 종 — 운반파에 **비정수 배** 변조파를 걸고 변조 깊이를 빠르게 줄인다. 처음엔 금속을 때린 듯
// 거칠고 밝다가 금세 맑은 울림만 남는다 — 실제 종·트라이앵글이 그렇게 운다(사용자 요청 — "카운트다운
// 소리도 세련되게"). 예전 3·2·1은 삼각파 "삐"에 배음 한 겹이라 전자음 티가 났다.
function fmBell(ctx, out, when, { freq, duration, peak, ratio = 2.76, index = 2.4 }) {
  const car = ctx.createOscillator();
  car.type = "sine";
  car.frequency.setValueAtTime(freq, when);
  const mod = ctx.createOscillator();
  mod.type = "sine";
  mod.frequency.setValueAtTime(freq * ratio, when);
  const depth = ctx.createGain();
  depth.gain.setValueAtTime(freq * index, when);
  depth.gain.exponentialRampToValueAtTime(Math.max(1, freq * 0.04), when + duration * 0.5);
  mod.connect(depth).connect(car.frequency);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(SILENT, when);
  gain.gain.exponentialRampToValueAtTime(peak, when + 0.003);
  gain.gain.exponentialRampToValueAtTime(SILENT, when + duration);
  car.connect(gain).connect(out);
  car.start(when);
  mod.start(when);
  car.stop(when + duration + 0.02);
  mod.stop(when + duration + 0.02);
}

// 긴장 상승음 — 10초에서 0초까지 이어지는 아주 작은 바탕음. 낮은 A(55Hz)에서 한 옥타브 위까지
// 올라가며 필터가 열려 점점 밝아진다. 한 번에 10초짜리를 틀면 카운트다운이 중간에 끊겨도(이탈 등)
// 끝까지 울리므로, **1초 조각씩** 이어 붙인다(조각 끝을 50ms 겹쳐 이음매가 안 들린다).
const riserFreq = (s) => 55 * 2 ** ((10 - s) / 10);
const riserCut = (s) => 260 * (2600 / 260) ** ((10 - s) / 10);
const riserVol = (s) => 0.01 + 0.032 * ((10 - s) / 9);
function riserSegment(ctx, out, when, secondsLeft) {
  const s0 = secondsLeft;
  const s1 = Math.max(0, secondsLeft - 1);
  const dur = 1.05;
  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.Q.value = 2.2;
  filter.frequency.setValueAtTime(riserCut(s0), when);
  filter.frequency.exponentialRampToValueAtTime(riserCut(s1), when + 1);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(SILENT, when);
  gain.gain.exponentialRampToValueAtTime(riserVol(s0), when + 0.05);
  gain.gain.exponentialRampToValueAtTime(riserVol(s1), when + 1);
  gain.gain.exponentialRampToValueAtTime(SILENT, when + dur);
  filter.connect(gain).connect(out);
  for (const [type, mult, det] of [["sawtooth", 1, -6], ["sawtooth", 1, 6], ["triangle", 2, 0]]) {
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.detune.value = det;
    osc.frequency.setValueAtTime(riserFreq(s0) * mult, when);
    osc.frequency.exponentialRampToValueAtTime(riserFreq(s1) * mult, when + 1);
    osc.connect(filter);
    osc.start(when);
    osc.stop(when + dur + 0.02);
  }
}

// 3·2·1에서 한 단계씩 올라가는 음(A장조 3화음) — 숫자를 안 봐도 남은 초가 들린다.
const COUNTDOWN_PITCHES = { 3: 440.0, 2: 554.37, 1: 659.25 }; // A4 · C#5 · E5

// 남은 초가 바뀔 때마다 한 번 부른다(round.js가 올림한 초가 바뀌는 프레임에 부른다).
export function playCountdownTick(secondsLeft) {
  const ctx = readyContext();
  if (!ctx) return;
  const when = ctx.currentTime;
  const pitch = COUNTDOWN_PITCHES[secondsLeft];
  if (secondsLeft >= 1 && secondsLeft <= 10) riserSegment(ctx, createVoice(ctx, { send: 0.25 }), when, secondsLeft);

  if (pitch) {
    // 3·2·1 — FM 종 두 겹(기음 + 한 옥타브 위 반짝임) + 가슴을 치는 저음 "쿵" + 아주 짧은 타격음.
    const voice = createVoice(ctx, { send: 0.34 });
    const jitter = 1 + (Math.random() - 0.5) * 0.003;
    fmBell(ctx, voice, when, { freq: pitch * jitter, duration: 1.1, peak: 0.13, ratio: 2.76, index: 2.2 });
    fmBell(ctx, voice, when, { freq: pitch * 2 * jitter, duration: 0.55, peak: 0.035, ratio: 1.41, index: 1.4 });
    tone(ctx, voice, when, { type: "sine", from: 92, to: 50, duration: 0.26, peak: 0.16, attack: 0.003 });
    noise(ctx, voice, when, { duration: 0.014, filterType: "highpass", freq: 4200, q: 0.7, peak: 0.05 });
    if (secondsLeft === 1) {
      // 1 → 0 — 시작 순간을 향해 빨려 들어가는 역방향 휘몰이. 소리가 점점 커지며 밝아지다가 0초에
      // 딱 끊기고, 그 자리를 시작음이 받는다.
      const swell = ctx.createBufferSource();
      const len = Math.ceil(ctx.sampleRate * 0.5);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      swell.buffer = buf;
      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.Q.value = 0.9;
      bp.frequency.setValueAtTime(500, when + 0.48);
      bp.frequency.exponentialRampToValueAtTime(5200, when + 0.97);
      const g = ctx.createGain();
      g.gain.setValueAtTime(SILENT, when + 0.48);
      g.gain.exponentialRampToValueAtTime(0.085, when + 0.96);
      g.gain.exponentialRampToValueAtTime(SILENT, when + 0.985);
      swell.connect(bp).connect(g).connect(createVoice(ctx, { send: 0.3 }));
      swell.start(when + 0.48);
      swell.stop(when + 0.99);
    }
    return;
  }

  // 10~4초 — 정밀한 시계의 "틱-톡". 두 음이 번갈아 울리고(좌우로도 살짝 번갈아) 남은 시간이 줄수록
  // 조금씩 또렷해진다. 무기를 고르는 동안 거슬리지 않게 작게, 잔향은 조금만.
  const tock = secondsLeft % 2 === 0;
  const k = Math.max(0, Math.min(1, (10 - secondsLeft) / 6));
  const voice = createVoice(ctx, { send: 0.1, pan: tock ? -0.16 : 0.16 });
  const jitter = 1 + (Math.random() - 0.5) * 0.01;
  const lift = 0.8 + 0.4 * k;
  noise(ctx, voice, when, { duration: 0.016, filterType: "bandpass", freq: (tock ? 2700 : 3500) * jitter, q: 4.5, peak: 0.06 * lift });
  tone(ctx, voice, when, { type: "sine", from: (tock ? 880 : 1175) * jitter, duration: 0.05, peak: 0.022 * lift, attack: 0.002 });
  tone(ctx, voice, when, { type: "sine", from: tock ? 150 : 175, to: 110, duration: 0.06, peak: 0.03 * lift, attack: 0.002 });
}

// 카운트다운이 끝나 라운드가 시작되는 순간. 3·2·1에서 쌓아 올린 A장조 3화음이 여기서 해결된다 —
// 저음 "쾅" + 필터가 확 열렸다 서서히 닫히는 화음(A장조를 두 옥타브에 걸쳐 펼친다) + 꼭대기의 종 +
// 공기를 가르는 휘몰이. 가장 넓은 잔향으로 경기장 전체에 울린다.
export function playRoundStart() {
  const ctx = readyContext();
  if (!ctx) return;
  const when = ctx.currentTime;
  const voice = createVoice(ctx, { send: 0.46 });

  noise(ctx, voice, when, { duration: 0.32, filterType: "lowpass", freq: 3200, sweepTo: 220, q: 0.6, peak: 0.16 }); // "훅"
  noise(ctx, voice, when, { duration: 0.012, filterType: "highpass", freq: 4500, q: 0.7, peak: 0.08 }); // 타격의 "딱"
  tone(ctx, voice, when, { type: "sine", from: 112, to: 38, duration: 0.65, peak: 0.22, attack: 0.003 }); // 저음 "쾅"

  // 화음 — 톱니파 두 겹씩, 로우패스가 0.08초 만에 확 열렸다가 1초에 걸쳐 닫힌다(브라스 같은 "빠-").
  const chordOut = ctx.createBiquadFilter();
  chordOut.type = "lowpass";
  chordOut.Q.value = 1.4;
  chordOut.frequency.setValueAtTime(500, when);
  chordOut.frequency.exponentialRampToValueAtTime(5200, when + 0.08);
  chordOut.frequency.exponentialRampToValueAtTime(900, when + 1.1);
  const chordGain = ctx.createGain();
  chordGain.gain.setValueAtTime(SILENT, when);
  chordGain.gain.exponentialRampToValueAtTime(0.11, when + 0.02);
  chordGain.gain.exponentialRampToValueAtTime(0.05, when + 0.4);
  chordGain.gain.exponentialRampToValueAtTime(SILENT, when + 1.25);
  chordOut.connect(chordGain).connect(voice);
  [220, 277.18, 329.63, 440, 554.37, 659.25].forEach((freq, i) => {
    for (const det of [-7, 7]) {
      const osc = ctx.createOscillator();
      osc.type = "sawtooth";
      osc.detune.value = det;
      osc.frequency.setValueAtTime(freq, when + i * 0.006);
      const g = ctx.createGain();
      g.gain.value = 0.16;
      osc.connect(g).connect(chordOut);
      osc.start(when + i * 0.006);
      osc.stop(when + 1.3);
    }
  });
  // 꼭대기의 종 두 개 — 화음 위에서 맑게 반짝인다.
  fmBell(ctx, voice, when + 0.01, { freq: 1318.51, duration: 1.3, peak: 0.06, ratio: 2.76, index: 1.8 });
  fmBell(ctx, voice, when + 0.03, { freq: 1760, duration: 0.9, peak: 0.03, ratio: 1.41, index: 1.2 });
  tone(ctx, voice, when + 0.02, { type: "sine", from: 2637, duration: 0.45, peak: 0.018, attack: 0.003 });
}

// 적(또는 팀원)이 죽었을 때.
//   distance 내게서 떨어진 거리(m) — 멀수록 작고, 잔향 비율은 반대로 커진다(멀리서 난 소리).
//   pan      -1(왼쪽) ~ 1(오른쪽) — 적이 죽은 방향. main.js가 카메라 기준으로 계산해 준다.
// 이 게임은 눈높이가 6m인 큰 스케일이라 20m까지는 또렷하게, 그 밖은 서서히 줄인다.
export function playDeathSound({ distance = 0, pan = 0 } = {}) {
  const ctx = readyContext();
  if (!ctx) return;
  const when = ctx.currentTime;
  const volume = Math.max(0.2, Math.min(1, 20 / Math.max(20, distance)));
  // 멀수록 원음 대비 잔향이 많이 섞인다 — 실제로 멀리서 난 소리가 그렇게 들린다.
  const send = 0.22 + 0.33 * (1 - volume);
  const voice = createVoice(ctx, { pan, send });
  const jitter = 1 + (Math.random() - 0.5) * 0.05; // 매번 조금씩 다른 죽음

  // 1) 쓰러지는 하강음 — 두 겹 디튠 톱니에 필터를 닫아 가며 떨어뜨린다. 이 하강이
  //    "죽었다"를 말하는 주된 층이다.
  unison(ctx, voice, when, {
    type: "sawtooth", from: 430 * jitter, to: 82, duration: 0.42, peak: 0.15 * volume,
    attack: 0.004, cutoff: 2600, cutoffTo: 320, q: 1.1,
  }, 11, 2);
  // 그 아래를 받치는 사인 — 저역으로 몸을 만든다.
  tone(ctx, voice, when + 0.02, {
    type: "sine", from: 200 * jitter, to: 48, duration: 0.5, peak: 0.13 * volume, attack: 0.005,
  });

  // 2) 바닥에 닿는 둔탁한 임팩트 — 짧은 저역 노이즈 + 아래로 꺾이는 사인(킥 드럼과 같은 수법).
  noise(ctx, voice, when + 0.07, {
    duration: 0.17, filterType: "lowpass", freq: 520, sweepTo: 170, q: 0.7, peak: 0.2 * volume,
  });
  tone(ctx, voice, when + 0.07, {
    type: "sine", from: 120, to: 42, duration: 0.2, peak: 0.16 * volume, attack: 0.002,
  });

  // 3) 장비가 쓸리는 소리 — 임팩트 바로 뒤에 짧게. 이 한 겹이 "사람이 쓰러졌다"는 실감을
  //    만든다(순수한 전자음으로만 두면 신호음처럼 들린다).
  noise(ctx, voice, when + 0.13, {
    duration: 0.22, filterType: "bandpass", freq: 2600, sweepTo: 900, q: 0.9, peak: 0.055 * volume,
  });

  // 4) 금속 울림 — 총성·피격음과 헷갈리지 않게 구분해 주는 층. 두 음을 어긋난 비율로 겹쳐
  //    (1 : 1.48) 조성이 없는 "쨍" 소리를 만든다.
  tone(ctx, voice, when + 0.04, { type: "sine", from: 1570, to: 1020, duration: 0.26, peak: 0.045 * volume, attack: 0.002 });
  tone(ctx, voice, when + 0.04, { type: "sine", from: 2324, to: 1510, duration: 0.2, peak: 0.028 * volume, attack: 0.002 });
}
