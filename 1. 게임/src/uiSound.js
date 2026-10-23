// 화면 조작 소리 — 룰렛 회전음과 버튼 누르는 소리(사용자 요청 — "룰렛 돌릴때 전용 소리
// 추가좀, 버튼 누르는 소리도 추가좀").
//
// 오프닝 효과음(openingSound.js)·메뉴 배경음악(menuSound.js)·발사음(weaponSound.js)과 같은
// 이유로 외부 음원을 전혀 쓰지 않고 Web Audio API로 직접 합성한다(사용자 요청 — "저작권
// 없는거로, 너가 만들어도 좋고").
//
// ## 룰렛 회전음 — 휠이 느려지는 그대로 틱이 느려진다
//
// 룰렛 소리의 핵심은 "구슬이 프렛을 지나며 내는 딱딱 소리가 휠이 느려질수록 함께 느려지는
// 것"이다. 그래서 틱을 일정 간격으로 뿌리지 않고, **실제 회전 각도가 일정 각도만큼 지날
// 때마다** 하나씩 놓는다. 회전은 CSS transition이 맡으므로(style.css의 #rouletteWheel)
// 그 이징 곡선 `cubic-bezier(0.13, 0.71, 0.13, 1)`을 여기서 똑같이 풀어 시각을 구한다 —
// 숫자를 눈대중으로 맞추면 눈에 보이는 감속과 귀에 들리는 감속이 어긋난다.
//
// 틱은 전부 **미리 스케줄링**한다. setInterval로 그때그때 내면 프레임이 밀릴 때 소리가
// 같이 밀려 들쭉날쭉해지는데, Web Audio는 시각을 지정해 예약하면 오디오 스레드가 정확히
// 지켜 준다.
//
// ## 버튼 누르는 소리
//
// 버튼마다 핸들러를 달지 않고 document 하나에 위임해서 받는다 — 버튼이 76개나 되고,
// 상품 목록·무기 퀘스트처럼 **나중에 그려지는 버튼**도 있어서 개별로 달면 반드시 빠진다.
// click이 아니라 pointerdown에서 낸다: 버튼은 "누를 때" 소리가 나야 눌린 느낌이 든다.

import { getSharedAudioContext } from "./audioContext.js";
import { createVoice, destinationFor } from "./audioBus.js";

// ## 세련되게 (사용자 요청 — "룰렛 소리랑 룰렛을 훨씬더 세련되게")
//
// 예전 룰렛 소리는 스피커 직결의 틱 몇 줄이었다. 바꾼 것:
//   - **공간** — 모든 소리가 audioBus.js의 잔향·압축기를 탄다(한 방 안에서 나는 소리).
//   - **구슬 굴러가는 소리** — 틱 사이를 채우는 낮은 웅웅거림. 휠 속도를 따라 높낮이와
//     크기가 함께 내려간다. 이게 없으면 틱이 허공에서 따로 논다.
//   - **좌우** — 구슬이 휠을 도는 위치대로 틱이 왼쪽·오른쪽으로 움직인다.
//   - **당첨음** — 예전엔 없었다. 등급(보석 3·5·10·25·스킨·랜덤 무기)마다 다르다 — 흔한
//     칸은 작은 종소리 두 개, 드문 칸일수록 화음이 쌓이고 금관 팡파르·동전 쏟아지는 소리까지.

// 소리를 낼 수 있는 상태의 컨텍스트만 돌려준다. 자동재생이 아직 안 풀렸으면 풀기만
// 시도하고 이번 소리는 포기한다(weaponSound.js와 같은 방식).
function readyContext() {
  const ctx = getSharedAudioContext();
  if (!ctx) return null;
  if (ctx.state !== "running") {
    ctx.resume();
    return null;
  }
  return ctx;
}

// 아주 짧은 잡음 버스트 한 방 — 틱·클릭처럼 "때리는" 소리의 재료다.
function noiseClick(ctx, when, { duration, filterType, freq, q = 1, peak, dest = null }) {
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
  src.connect(filter).connect(gain).connect(dest ?? destinationFor(ctx));
  src.start(when);
  src.stop(when + duration);
}

// 사인/삼각파 한 줄 — 음정이 있는 "핑"·"톡"을 더할 때 쓴다.
function tone(ctx, when, { type = "sine", from, to = from, duration, peak, dest = null }) {
  const osc = ctx.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(from, when);
  if (to !== from) osc.frequency.exponentialRampToValueAtTime(to, when + duration);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, when);
  gain.gain.exponentialRampToValueAtTime(peak, when + Math.min(0.006, duration * 0.2));
  gain.gain.exponentialRampToValueAtTime(0.0001, when + duration);
  osc.connect(gain).connect(dest ?? destinationFor(ctx));
  osc.start(when);
  osc.stop(when + duration + 0.01);
}

// 구슬이 프렛(또는 포켓)에 부딪히는 "탁" 한 번 — **순간 타격 + 짧게 울리는 음** 두 겹이다.
//
// 예전에는 Q를 7까지 올린 밴드패스 잡음 **한 겹**뿐이었다. 좁은 밴드패스로 걸러낸 잡음은
// 음정 없이 쉭쉭대는 "쓱"에 가까워서, 딱딱한 타격으로 들리지 않았다(사용자 지적 — "룰렛
// 돌아가고 끝나는 소리 좀 바꾸줘"). 실제 타격음은 아주 짧은 광대역 어택 뒤에 재질의
// 고유음이 짧게 울리는 구조라, 그 둘을 나눠 쌓는다.
//
//   어택 — 4ms 하이패스 잡음. "부딪혔다"는 순간을 만든다.
//   몸통 — 삼각파를 28ms 안에 감쇠시킨다. 나무·플라스틱처럼 단단한 질감을 준다.
//
// freq를 낮추면 더 둔탁해진다(구슬이 힘을 잃을수록 낮춘다). 매번 음을 ±7% 흔들어 같은
// 소리가 기계적으로 반복되지 않게 한다.
function fretTick(ctx, when, freq, peak, dest = null) {
  const jitter = 1 + (Math.random() - 0.5) * 0.14;
  noiseClick(ctx, when, {
    duration: 0.004, filterType: "highpass", freq: 4200, q: 0.8, peak: peak * 0.8, dest,
  });
  tone(ctx, when, {
    type: "triangle", from: freq * jitter, to: freq * jitter * 0.86, duration: 0.028, peak, dest,
  });
  // 금속 칸막이에 닿을 때 아주 가끔 나는 "팅" — 매번 나면 기계음이 되므로 셋 중 하나꼴.
  if (Math.random() < 0.33) {
    tone(ctx, when, { type: "sine", from: 3300 * jitter, duration: 0.03, peak: peak * 0.16, dest });
  }
}

// ── CSS cubic-bezier를 그대로 푼다 ───────────────────────────────────────
// CSS의 cubic-bezier(x1,y1,x2,y2)는 (0,0)·(x1,y1)·(x2,y2)·(1,1) 베지어 곡선이고, 시간
// 비율 x를 넣으면 진행 비율 y가 나온다. x→t는 닫힌 식이 없어 이분법으로 찾는다(틱
// 100여 개를 미리 한 번만 계산하므로 비용은 무시할 만하다).
function bezierXY(p, t) {
  const u = 1 - t;
  return 3 * u * u * t * p[0] + 3 * u * t * t * p[1] + t * t * t;
}

// 시간 비율 x에서의 **진행 비율 y** — CSS 이징을 그대로 평가한다. x→t는 닫힌 식이 없어
// 이분법으로 찾는다.
function easingProgressAtTime(x1, y1, x2, y2, x) {
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    if (bezierXY([x1, x2], mid) < x) lo = mid;
    else hi = mid;
  }
  return bezierXY([y1, y2], (lo + hi) / 2);
}

// style.css의 #rouletteWheel transition과 같은 값으로 유지한다.
const SPIN_EASE = [0.13, 0.71, 0.13, 1];
// 구슬이 프렛을 지나는 간격(도). 작을수록 틱이 촘촘하다.
const TICK_DEGREES = 18;

// 틱 사이 최소 간격(초). **이게 이 소리의 핵심 수치다.**
//
// 사람 귀는 초당 20~30개를 넘는 클릭을 낱개로 분간하지 못한다 — 그보다 촘촘하면 "딱딱"이
// 아니라 "지이잉" 하는 잡음 한 덩어리로 뭉개진다. 처음 구현은 각도만 보고 틱을 뿌려서
// 스핀 시작 0.2초에 **초당 185개**를 쏟았고, 그래서 회전음이 아니라 거친 잡음으로 들렸다
// (사용자 지적 — "룰렛 소리가 좀"). 0.055초 = 초당 18개로 묶는다.
const MIN_TICK_GAP = 0.055;
// 안전 상한 — 간격 제한만으로도 충분하지만, 스핀이 아주 길어져도 예약이 무한정 늘지 않게.
const MAX_TICKS = 80;

// 틱이 날 시각표(초, 스핀 시작 기준) — 소리와 **바늘 튕김**(ui.js)이 같은 표를 쓴다.
//
// 시간을 따라 걸어가며 틱을 놓는다. 각 지점에서 **지금 각속도로 TICK_DEGREES를 지나는 데
// 걸리는 시간**을 다음 간격으로 쓰고, 그게 MIN_TICK_GAP보다 짧으면 MIN_TICK_GAP을 쓴다.
//
// 왜 "각도로 다 뽑아 놓고 가까운 걸 버리는" 방식이 아닌가: 그러면 후보 격자가 최소 간격
// 과 엇갈리는 중간 구간에서 간격이 55ms와 110ms를 오가며 **박자가 절뚝인다**(실제로
// 48ms짜리 들쭉날쭉함이 측정됐다). 이 방식은 빠른 구간은 정확히 MIN_TICK_GAP으로 고르게,
// 느려진 뒤로는 휠을 그대로 따라가서 간격이 단조롭게 벌어진다.
function angularVelocityFn(total, duration) {
  const h = duration / 1000; // 각속도를 수치 미분으로 구할 때 쓰는 아주 작은 시간
  return (tSec) => {
    const a = easingProgressAtTime(...SPIN_EASE, Math.max(0, (tSec - h) / duration));
    const b = easingProgressAtTime(...SPIN_EASE, Math.min(1, (tSec + h) / duration));
    return (total * (b - a)) / (2 * h);
  };
}

export function rouletteTickTimes({ durationMs, totalDegrees }) {
  const total = Math.max(1, Math.abs(totalDegrees));
  const duration = durationMs / 1000;
  const angularVelocity = angularVelocityFn(total, duration);
  const times = [];
  for (let tSec = 0; tSec < duration && times.length < MAX_TICKS; ) {
    times.push(tSec);
    const v = angularVelocity(tSec);
    const angleGap = v > 1 ? TICK_DEGREES / v : duration; // 거의 멈췄으면 더 놓지 않는다
    tSec += Math.max(MIN_TICK_GAP, angleGap);
  }
  return times;
}

// 구슬 굴러가는 소리에 쓰는 잡음(2초, 반복 재생). 컨텍스트마다 한 번만 만든다.
let rollNoise = null;
function rollNoiseBuffer(ctx) {
  if (rollNoise && rollNoise.ctx === ctx) return rollNoise.buffer;
  const len = Math.ceil(ctx.sampleRate * 2);
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) {
    // 갈색에 가까운 잡음 — 굴러가는 소리는 고역보다 저역이 두껍다.
    last = (last + 0.04 * (Math.random() * 2 - 1)) / 1.04;
    d[i] = last * 3 + (Math.random() * 2 - 1) * 0.05;
  }
  rollNoise = { ctx, buffer };
  return buffer;
}

// 룰렛을 돌리기 시작할 때 부른다(ui.js의 spinRouletteWheel). totalDegrees는 이번에 실제로
// 돌 각도, durationMs는 CSS transition 길이다 — 둘을 받아야 눈에 보이는 감속과 틱이 맞는다.
export function playRouletteSpin({ durationMs, totalDegrees }) {
  const ctx = readyContext();
  if (!ctx) return;

  const total = Math.max(1, Math.abs(totalDegrees));
  const start = ctx.currentTime;
  const duration = durationMs / 1000;
  const times = rouletteTickTimes({ durationMs, totalDegrees });
  const angularVelocity = angularVelocityFn(total, duration);
  const v0 = Math.max(1, angularVelocity(0));

  // ── 출발 — 휠을 밀어 돌리는 "쉬익" ──
  noiseClick(ctx, start, { duration: 0.32, filterType: "lowpass", freq: 900, q: 0.6, peak: 0.07,
    dest: createVoice(ctx, { send: 0.2 }) });

  // ── 구슬 굴러가는 소리 — 속도를 따라 크기·높이가 내려간다 ──
  // 32점으로 뽑은 속도 곡선을 setValueCurveAtTime으로 그대로 얹는다(프레임마다 고치지 않는다).
  if (duration > 0.6) {
    const N = 32;
    const level = new Float32Array(N);
    const pitch = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      const v = angularVelocity((i / (N - 1)) * duration) / v0; // 1 → 0
      level[i] = 0.0001 + 0.11 * Math.pow(Math.max(0, v), 0.7);
      pitch[i] = 260 + 900 * Math.max(0, v);
    }
    level[N - 1] = 0.0001;
    const src = ctx.createBufferSource();
    src.buffer = rollNoiseBuffer(ctx);
    src.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.Q.value = 1.6;
    bp.frequency.setValueCurveAtTime(pitch, start, duration);
    const g = ctx.createGain();
    g.gain.setValueCurveAtTime(level, start, duration);
    src.connect(bp).connect(g).connect(createVoice(ctx, { send: 0.18 }));
    src.start(start, Math.random());
    src.stop(start + duration + 0.05);
  }

  // ── 틱 — 구슬이 도는 자리대로 좌우로 움직인다 ──
  // 구슬은 휠과 반대로 7바퀴 돈다(ui.js의 rouletteBallRotation) — 그 각도의 sin이 좌우다.
  for (let i = 0; i < times.length; i++) {
    // 뒤로 갈수록(느려질수록) 음이 낮아진다 — 구슬이 힘을 잃는 느낌.
    const late = times.length > 1 ? i / (times.length - 1) : 1;
    const progress = easingProgressAtTime(...SPIN_EASE, times[i] / duration);
    const ballAngle = -progress * 7 * 2 * Math.PI;
    const voice = createVoice(ctx, { pan: Math.sin(ballAngle) * 0.55, send: 0.12 });
    fretTick(ctx, start + times[i], 1250 - late * 630, 0.055 + late * 0.03, voice);
  }

  // 멈추는 순간 — 구슬이 포켓에 떨어져 두세 번 튕기고(간격이 벌어진다) 가라앉는다.
  // 예전엔 420→150Hz로 **아래로 훑는 스윕** 한 줄이었는데, 그 하강 스윕이 만화에서 뭔가
  // 떨어질 때 쓰는 "뽀잉"처럼 들려 싸구려였다(사용자 지적 — "끝나는 소리 좀 바꾸줘").
  // 스윕을 걷어내고, 실제 룰렛처럼 **튕김 몇 번 + 낮게 내려앉는 소리**로 바꿨다.
  const end = start + duration;
  const landing = createVoice(ctx, { send: 0.22 });
  const bounces = [
    [0.0, 620, 0.1],
    [0.045, 470, 0.075],
    [0.105, 360, 0.05],
  ];
  for (const [delay, freq, peak] of bounces) fretTick(ctx, end + delay, freq, peak, landing);

  // 가라앉는 소리 — 음을 훑지 않고 짧게 내려앉기만 한다. 낮은 잡음 한 겹으로 "쿵"의
  // 몸통을 주고, 사인파 한 줄로 바닥에 닿은 질감을 더한다.
  // 마지막 튕김(105ms)과 겹치지 않게 조금 띄운다 — 5ms 차이면 두 소리가 한 덩어리로
  // 뭉쳐서 "튕기다 가라앉았다"로 안 들린다.
  noiseClick(ctx, end + 0.155, { duration: 0.09, filterType: "lowpass", freq: 320, q: 0.7, peak: 0.2, dest: landing });
  tone(ctx, end + 0.155, { type: "sine", from: 132, duration: 0.17, peak: 0.13, dest: landing });
}

// ── 당첨음 ────────────────────────────────────────────────────────────────────
// 종소리 한 번 — 사인파 몇 줄을 정수배가 **아닌** 비율로 쌓으면 종처럼 들린다(1 : 2 : 3.01 :
// 4.2). 높은 배음일수록 먼저 사라져 "땡—" 하고 남는다.
function bell(ctx, when, freq, peak, dest, decay = 1.1) {
  for (const [ratio, amp, life] of [[1, 1, 1], [2, 0.45, 0.6], [3.01, 0.22, 0.4], [4.2, 0.12, 0.28]]) {
    tone(ctx, when, { type: "sine", from: freq * ratio, duration: decay * life, peak: peak * amp, dest });
  }
}

// 금관 화음 — 톱니파를 저역 통과로 눌렀다가 열어 "빠-밤"을 만든다(팡파르).
function brassChord(ctx, when, freqs, dur, peak, dest) {
  const lp = ctx.createBiquadFilter();
  lp.type = "lowpass";
  lp.Q.value = 1.2;
  lp.frequency.setValueAtTime(500, when);
  lp.frequency.exponentialRampToValueAtTime(3200, when + 0.09);
  lp.frequency.exponentialRampToValueAtTime(1400, when + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, when);
  g.gain.exponentialRampToValueAtTime(peak, when + 0.04);
  g.gain.setValueAtTime(peak, when + dur * 0.6);
  g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
  lp.connect(g).connect(dest);
  for (const f of freqs) {
    for (const det of [-6, 6]) {
      const osc = ctx.createOscillator();
      osc.type = "sawtooth";
      osc.frequency.value = f;
      osc.detune.value = det;
      osc.connect(lp);
      osc.start(when);
      osc.stop(when + dur + 0.02);
    }
  }
}

// 반짝임 — 아주 높은 잡음을 짧게 흩뿌린다(별가루).
function sparkle(ctx, when, count, span, peak, dest) {
  for (let i = 0; i < count; i++) {
    const at = when + Math.random() * span;
    tone(ctx, at, { type: "sine", from: 2600 + Math.random() * 3800, duration: 0.07, peak: peak * (0.4 + Math.random() * 0.6), dest });
  }
}

// 동전이 쏟아지는 소리 — 금속 "찰랑" 여러 개가 앞쪽에 몰렸다가 듬성해진다.
function coinShower(ctx, when, count, span, dest) {
  for (let i = 0; i < count; i++) {
    const at = when + span * Math.pow(Math.random(), 1.8);
    const f = 2200 + Math.random() * 1800;
    tone(ctx, at, { type: "sine", from: f, duration: 0.12, peak: 0.035, dest });
    tone(ctx, at, { type: "sine", from: f * 1.51, duration: 0.07, peak: 0.02, dest });
  }
}

const NOTE = { C5: 523.25, E5: 659.25, G5: 783.99, A5: 880, C6: 1046.5, D6: 1174.66, E6: 1318.51, G6: 1567.98, C7: 2093 };

// tier: "gem3" | "gem5" | "gem10" | "gem25" | "skin" | "weapon" (ui.js의 rouletteWinTier)
export function playRouletteWin(tier) {
  const ctx = readyContext();
  if (!ctx) return;
  const t = ctx.currentTime + 0.01;
  const d = createVoice(ctx, { send: 0.38 });
  if (tier === "gem3") {
    // 가장 흔한 칸 — 작게, 짧게. 좋은 칸의 기쁨을 남겨 두려면 평소엔 조용해야 한다.
    bell(ctx, t, NOTE.E5, 0.05, d, 0.7);
    bell(ctx, t + 0.09, NOTE.A5, 0.05, d, 0.8);
  } else if (tier === "gem5") {
    [NOTE.C6, NOTE.E6, NOTE.G6].forEach((f, i) => bell(ctx, t + i * 0.07, f, 0.055, d, 0.9));
  } else if (tier === "gem10") {
    [NOTE.C5, NOTE.E5, NOTE.G5, NOTE.C6, NOTE.E6].forEach((f, i) => bell(ctx, t + i * 0.065, f, 0.06, d, 1));
    sparkle(ctx, t + 0.3, 10, 0.6, 0.03, d);
  } else if (tier === "gem25") {
    brassChord(ctx, t, [NOTE.C5 / 2, NOTE.E5 / 2, NOTE.G5 / 2], 0.22, 0.05, d);
    brassChord(ctx, t + 0.24, [NOTE.C5 / 2, NOTE.E5 / 2, NOTE.G5 / 2, NOTE.C5], 0.9, 0.06, d);
    [NOTE.C6, NOTE.E6, NOTE.G6, NOTE.C7].forEach((f, i) => bell(ctx, t + 0.24 + i * 0.06, f, 0.05, d, 1.2));
    sparkle(ctx, t + 0.4, 18, 1, 0.035, d);
  } else {
    // 잭팟(스킨·랜덤 무기) — 빠르게 치솟는 아르페지오 + 금관 화음 + 동전이 쏟아진다.
    const run = [NOTE.C5, NOTE.E5, NOTE.G5, NOTE.C6, NOTE.E6, NOTE.G6, NOTE.C7];
    run.forEach((f, i) => bell(ctx, t + i * 0.05, f, 0.05, d, 0.9));
    const hit = t + run.length * 0.05;
    brassChord(ctx, hit, [NOTE.C5 / 2, NOTE.G5 / 2, NOTE.C5, NOTE.E5, NOTE.G5], tier === "weapon" ? 1.6 : 1.3, 0.07, d);
    if (tier === "weapon") {
      // 가장 드문 칸 — 바닥을 울리는 저음 한 방을 더한다.
      tone(ctx, hit, { type: "sine", from: 90, to: 45, duration: 0.6, peak: 0.25, dest: d });
    }
    coinShower(ctx, hit + 0.05, tier === "weapon" ? 46 : 34, 1.3, d);
    sparkle(ctx, hit, 26, 1.4, 0.04, d);
  }
}

// 버튼을 누를 때. 짧은 고역 클릭 + 아주 작은 음정 하나로 "딸깍"을 만든다. 메뉴를 빠르게
// 연타해도 뭉개지지 않도록 전체 길이를 40ms 아래로 묶는다.
export function playButtonClick() {
  const ctx = readyContext();
  if (!ctx) return;
  const when = ctx.currentTime;
  noiseClick(ctx, when, { duration: 0.016, filterType: "highpass", freq: 3200, q: 0.9, peak: 0.1 });
  tone(ctx, when, { type: "sine", from: 1250, to: 900, duration: 0.035, peak: 0.055 });
}

// 버튼 소리를 document 하나에 위임해 붙인다(main.js가 한 번 부른다). 나중에 그려지는
// 버튼(상품 목록·무기 퀘스트·리더보드 행)까지 자동으로 포함된다.
//
// pointerdown을 쓰는 이유: 버튼은 누르는 순간 소리가 나야 눌린 느낌이 든다. click은
// 떼는 순간이라 반 박자 늦게 들린다.
export function attachButtonClickSound() {
  document.addEventListener(
    "pointerdown",
    (e) => {
      // 왼쪽 버튼만 — 오른클릭(조준)이나 가운데 클릭에서 소리가 날 이유가 없다.
      if (e.button !== 0) return;
      const target = e.target instanceof Element ? e.target.closest("button") : null;
      if (!target || target.disabled) return;
      playButtonClick();
    },
    // 캡처 단계에서 받는다 — 버튼 핸들러가 stopPropagation()을 부르는 곳이 많아
    // (ui.js의 on*Click들) 버블 단계로는 document까지 올라오지 않는다.
    true,
  );
}
