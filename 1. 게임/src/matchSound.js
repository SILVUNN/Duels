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
//   10~4초 — 낮고 짧은 **틱**. 무기를 고르는 동안 방해되지 않게 작게 깔린다.
//    3~1초 — 한 단계씩 **높아지는 종소리**(A4 → C#5 → E5, A장조 3화음). 음이 올라가니
//            숫자를 안 봐도 "이제 곧"이라는 게 귀로 들린다.
//       0초 — **시작음**: 위 3화음을 한 옥타브 위에서 펼쳐 울리고, 아래를 저음이 받치며
//            짧은 휘몰이(노이즈 스윕)가 앞을 때린다.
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

// 3·2·1에서 한 단계씩 올라가는 음(A장조 3화음) — 숫자를 안 봐도 남은 초가 들린다.
const COUNTDOWN_PITCHES = { 3: 440.0, 2: 554.37, 1: 659.25 }; // A4 · C#5 · E5

// 남은 초가 바뀔 때마다 한 번 부른다(round.js가 올림한 초가 바뀌는 프레임에 부른다).
export function playCountdownTick(secondsLeft) {
  const ctx = readyContext();
  if (!ctx) return;
  const when = ctx.currentTime;
  const pitch = COUNTDOWN_PITCHES[secondsLeft];

  if (pitch) {
    // 3·2·1 — 종에 가까운 소리. 기음 + 2옥타브 위 배음(종 특유의 금속성) + 아주 짧은
    // 타격음을 겹치고, 잔향을 넉넉히 보내 넓은 공간에서 울리게 한다.
    const voice = createVoice(ctx, { send: 0.3 });
    const jitter = 1 + (Math.random() - 0.5) * 0.004; // 매번 똑같지 않게 아주 살짝
    unison(ctx, voice, when, {
      type: "triangle", from: pitch * jitter, duration: 0.5, peak: 0.19,
      attack: 0.004, cutoff: 5200, cutoffTo: 1500,
    }, 6, 2);
    // 배음 한 겹 — 기음보다 훨씬 작고 빨리 사라진다. 이게 "삐"를 "댕"으로 바꾼다.
    tone(ctx, voice, when, { type: "sine", from: pitch * 4.02, duration: 0.18, peak: 0.035, attack: 0.002 });
    // 울림 아래를 받치는 낮은 몸통 — 소리에 무게를 준다.
    tone(ctx, voice, when, { type: "sine", from: pitch / 2, duration: 0.3, peak: 0.05, attack: 0.004 });
    noise(ctx, voice, when, { duration: 0.016, filterType: "highpass", freq: 3800, q: 0.8, peak: 0.055 });
    return;
  }

  // 10~4초 — 낮고 작은 틱. 무기를 고르는 동안 거슬리지 않을 만큼만, 잔향도 거의 없이.
  const voice = createVoice(ctx, { send: 0.08 });
  const jitter = 1 + (Math.random() - 0.5) * 0.02;
  tone(ctx, voice, when, {
    type: "sine", from: 300 * jitter, to: 232, duration: 0.07, peak: 0.05,
    attack: 0.003, cutoff: 1400, cutoffTo: 700,
  });
  noise(ctx, voice, when, { duration: 0.012, filterType: "bandpass", freq: 1900, q: 1.4, peak: 0.03 });
}

// 카운트다운이 끝나 라운드가 시작되는 순간. 3·2·1에서 쌓아 올린 A장조 3화음을 한 옥타브
// 위에서 펼쳐 울린다 — 앞의 세 음이 여기서 해결되는 구조라 "출발"로 읽힌다.
export function playRoundStart() {
  const ctx = readyContext();
  if (!ctx) return;
  const when = ctx.currentTime;
  const voice = createVoice(ctx, { send: 0.42 }); // 가장 넓게 — 경기장에서 울리는 신호음

  // 휘몰이 — 화음 직전에 밝은 쪽에서 어두운 쪽으로 훑고 지나가며 "지금이다"를 만든다.
  noise(ctx, voice, when, {
    duration: 0.16, filterType: "bandpass", freq: 900, sweepTo: 5200, q: 1.1, peak: 0.1,
  });
  noise(ctx, voice, when + 0.14, { duration: 0.06, filterType: "bandpass", freq: 2400, q: 0.7, peak: 0.14 });

  // 화음 — 한꺼번에 때리지 않고 18ms씩 펼쳐 쌓아 "펼쳐지는" 느낌을 준다.
  [880.0, 1108.73, 1318.51].forEach((freq, i) => {
    unison(ctx, voice, when + 0.14 + i * 0.018, {
      type: "triangle", from: freq, duration: 0.62, peak: 0.15,
      attack: 0.005, cutoff: 6000, cutoffTo: 2200,
    }, 8, 2);
  });
  // 아래를 받치는 저음 — 신호에 무게를 준다. 살짝 떨어지며 "쿵".
  tone(ctx, voice, when + 0.14, {
    type: "sine", from: 220, to: 146.83, duration: 0.42, peak: 0.14, attack: 0.004,
  });
  // 가장 위에 얹는 반짝임 — 아주 작게. 고역이 조금 있어야 "맑다"고 느낀다.
  tone(ctx, voice, when + 0.16, { type: "sine", from: 2637, duration: 0.3, peak: 0.03, attack: 0.003 });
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
