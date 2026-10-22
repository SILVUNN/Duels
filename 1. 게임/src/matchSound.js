// 매치 중에 나는 소리 — 라운드 시작 카운트다운과 적이 죽는 소리(사용자 요청 — "게임
// 시작할때 10초 카운트다운에 효과음 넣어줘. 그리고 적이 죽는 소리도").
//
// 발사음(weaponSound.js)·화면 조작음(uiSound.js)·오프닝(openingSound.js)·배경음악
// (menuSound.js)과 같은 이유로 외부 음원을 전혀 쓰지 않고 Web Audio API로 직접 합성한다
// (사용자 요청 — "저작권 없는거로, 너가 만들어도 좋고").
//
// ## 카운트다운 — 10초 내내 같은 소리를 내지 않는다
//
// 10번을 똑같이 "삑" 하면 시계 소리일 뿐이고, 언제 시작하는지도 알 수 없다. 그래서 세
// 단계로 나눈다(0. 설계/2. 게임 시스템.md "라운드 시작 카운트다운"):
//
//   10~4초 — 낮고 짧은 **틱**. 무기를 고르는 동안 방해되지 않게 작게 깔린다.
//    3~1초 — 한 단계씩 **높아지는 삑**(A4 → C#5 → E5, A장조 3화음). 음이 올라가니
//            숫자를 안 봐도 "이제 곧"이라는 게 귀로 들린다.
//       0초 — **시작음**: 위 3화음을 한 옥타브 위에서 한꺼번에 울리고 짧은 노이즈로
//            때린다. 앞의 세 삑이 이 화음으로 해결되는 구조라 "출발" 신호로 읽힌다.
//
// ## 적이 죽는 소리 — 내가 죽인 건지 알 수 있어야 한다
//
// 피격음과 구분되지 않으면 "맞혔다"와 "죽였다"를 헷갈린다. 그래서 **아래로 꺾여 내려가는
// 음**(쓰러지는 느낌) + 둔탁한 임팩트 + 짧은 금속성 울림을 겹쳐, 총소리·피격음 어느
// 쪽과도 섞이지 않는 소리로 만든다. 거리에 따라 작아진다 — 멀리서 죽은 팀원 쪽 소리가
// 바로 앞에서 죽인 적과 같은 크기로 들리면 안 된다.

import { getSharedAudioContext } from "./audioContext.js";

function readyContext() {
  const ctx = getSharedAudioContext();
  if (!ctx) return null;
  if (ctx.state !== "running") {
    ctx.resume();
    return null;
  }
  return ctx;
}

// 짧은 잡음 한 방 — 때리는 느낌의 재료(uiSound.js의 noiseClick과 같은 모양).
function noiseHit(ctx, when, { duration, filterType, freq, q = 1, peak }) {
  const length = Math.max(1, Math.ceil(ctx.sampleRate * duration));
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = filterType;
  filter.frequency.value = freq;
  filter.Q.value = q;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(peak, when);
  gain.gain.exponentialRampToValueAtTime(0.0001, when + duration);
  src.connect(filter).connect(gain).connect(ctx.destination);
  src.start(when);
  src.stop(when + duration);
}

// 음 하나. to를 주면 그 주파수까지 미끄러진다(0을 지수 램프의 목표로 줄 수 없어 하한을 둔다).
function tone(ctx, when, { type = "sine", from, to = from, duration, peak, attack = 0.006 }) {
  const osc = ctx.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(from, when);
  if (to !== from) osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), when + duration);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, when);
  gain.gain.exponentialRampToValueAtTime(peak, when + Math.min(attack, duration * 0.2));
  gain.gain.exponentialRampToValueAtTime(0.0001, when + duration);
  osc.connect(gain).connect(ctx.destination);
  osc.start(when);
  osc.stop(when + duration + 0.01);
}

// 3·2·1에서 한 단계씩 올라가는 음(A장조 3화음) — 숫자를 안 봐도 남은 초가 들린다.
const COUNTDOWN_PITCHES = { 3: 440.0, 2: 554.37, 1: 659.25 }; // A4 · C#5 · E5

// 남은 초가 바뀔 때마다 한 번 부른다(round.js가 초 단위로 감지해 부른다).
// secondsLeft: 이제 막 표시가 바뀐 "남은 초" — 10부터 1까지.
export function playCountdownTick(secondsLeft) {
  const ctx = readyContext();
  if (!ctx) return;
  const when = ctx.currentTime;
  const pitch = COUNTDOWN_PITCHES[secondsLeft];
  if (pitch) {
    // 3·2·1 — 분명히 들리는 삑. 무기 선택을 끝내라는 신호다.
    tone(ctx, when, { type: "triangle", from: pitch, duration: 0.16, peak: 0.2 });
    noiseHit(ctx, when, { duration: 0.012, filterType: "highpass", freq: 4200, q: 0.8, peak: 0.05 });
    return;
  }
  // 10~4초 — 낮고 작은 틱. 무기를 고르는 동안 거슬리지 않을 만큼만.
  tone(ctx, when, { type: "sine", from: 300, to: 240, duration: 0.05, peak: 0.055 });
  noiseHit(ctx, when, { duration: 0.01, filterType: "bandpass", freq: 1800, q: 1.2, peak: 0.035 });
}

// 카운트다운이 끝나 라운드가 시작되는 순간. 3·2·1에서 쌓아 올린 A장조 3화음을 한 옥타브
// 위에서 한꺼번에 울려 "출발"로 들리게 한다.
export function playRoundStart() {
  const ctx = readyContext();
  if (!ctx) return;
  const when = ctx.currentTime;
  noiseHit(ctx, when, { duration: 0.05, filterType: "bandpass", freq: 2200, q: 0.7, peak: 0.16 });
  for (const [i, freq] of [880.0, 1108.73, 1318.51].entries()) {
    // 아주 조금씩 늦게 쌓아 한 덩어리가 아니라 "펼쳐지는" 화음으로 들리게 한다.
    tone(ctx, when + i * 0.018, { type: "triangle", from: freq, duration: 0.42, peak: 0.16 });
  }
  // 아래를 받치는 저음 — 신호에 무게를 준다.
  tone(ctx, when, { type: "sine", from: 220, to: 146.83, duration: 0.3, peak: 0.12 });
}

// 적(또는 팀원)이 죽었을 때. distance는 내게서 떨어진 거리(m) — 멀수록 작게 들린다.
// 이 게임은 눈높이가 6m인 큰 스케일이라 20m까지는 또렷하게, 그 밖은 서서히 줄인다.
export function playDeathSound(distance = 0) {
  const ctx = readyContext();
  if (!ctx) return;
  const when = ctx.currentTime;
  const volume = Math.max(0.2, Math.min(1, 20 / Math.max(20, distance)));
  // 1) 쓰러지는 느낌 — 아래로 꺾여 내려가는 음. 이 하강이 "죽었다"를 말한다.
  tone(ctx, when, { type: "sawtooth", from: 420, to: 90, duration: 0.34, peak: 0.16 * volume });
  tone(ctx, when + 0.02, { type: "sine", from: 210, to: 55, duration: 0.4, peak: 0.13 * volume });
  // 2) 둔탁한 임팩트 — 몸이 바닥에 닿는 소리.
  noiseHit(ctx, when + 0.05, { duration: 0.14, filterType: "lowpass", freq: 420, q: 0.6, peak: 0.2 * volume });
  // 3) 짧은 금속성 울림 — 총성·피격음과 헷갈리지 않게 구분해 주는 층이다.
  tone(ctx, when + 0.03, { type: "sine", from: 1560, to: 980, duration: 0.18, peak: 0.05 * volume });
}
