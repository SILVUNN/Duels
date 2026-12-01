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
import { createVoice, destinationFor, reverbFor } from "./audioBus.js";

// ## 세련되게 (사용자 요청 — "룰렛 소리랑 룰렛을 훨씬더 세련되게")
//
// 예전 룰렛 소리는 스피커 직결의 틱 몇 줄이었다. 바꾼 것:
//   - **공간** — 모든 소리가 audioBus.js의 잔향·압축기를 탄다(한 방 안에서 나는 소리).
//   - **구슬 굴러가는 소리** — 틱 사이를 채우는 낮은 웅웅거림. 휠 속도를 따라 높낮이와
//     크기가 함께 내려간다. 이게 없으면 틱이 허공에서 따로 논다.
//   - **좌우** — 구슬이 휠을 도는 위치대로 틱이 왼쪽·오른쪽으로 움직인다.
//   - **당첨음** — 예전엔 없었다. 등급(보석 3·5·10·25·스킨·랜덤 무기)마다 다르다 — 흔한
//     칸은 작은 종소리 두 개, 드문 칸일수록 화음이 쌓인다. 큰 당첨 셋(25보석·스킨·랜덤 무기)은
//     뒤에 다시 짜 성격이 전부 다르다(아래 playRouletteWin 앞의 주석).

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
  // 처음 값을 0으로 둔다 — 게인의 기본값은 1이라, when이 표본 경계에 딱 맞지 않으면 아래 setValueAtTime이 걸리기 전 한 표본이
  // 잡음 그대로(최대 ±1) 새어 나가 "딱" 하고 튄다(9 ~ 13단계 소리를 구워 보다 찾았다 — 한 표본짜리 튐이 ±1.4까지 나왔다).
  gain.gain.value = 0;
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
    g.gain.value = 0; // noiseClick과 같은 까닭 — 첫 표본이 잡음 그대로 새지 않게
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

// ── 큰 당첨 세 가지(25보석 · 스킨 · 랜덤 무기) — 다시 짬 ─────────────────────────────────────
// 사용자 요청 — "룰렛에 25보석, 스킨, 랜덤 무기 걸릴때의 소리 다시 짜줘". 예전엔 스킨과 무기가 같은
// "잭팟" 소리를 나눠 썼고(무기만 저음 한 방이 더 붙었다), 25보석은 그 축소판이라 셋이 한 소리의
// 크기 차이로만 들렸다. 이제 **셋의 성격을 아예 다르게** 짠다 — 무엇을 탔는지 소리만 듣고도 안다.
//
//   25보석   유리 보석이 쏟아진다 — 짧게 빨려 들어가는 숨 뒤에 유리 종(FM) 화음이 터지고, 보석
//            알갱이가 왼쪽에서 오른쪽으로 굴러가며 반짝인다(5음 음계 폭포). 맑고 가볍다.
//   스킨     베일을 걷는다 — 바람이 올라가는 소리(휘익) 끝에 하프가 두 옥타브를 훑고, 넓게 퍼지는
//            화음(Dmaj9)과 높은 차임이 열린다. 우아하고 부드럽다.
//   랜덤 무기 가장 드문 칸 — 총을 장전하는 "철컥" 두 번, 바닥을 울리는 충격, 팀파니가 구르는 위로
//            금관이 bVI → bVII → I(Ab → Bb → C)로 세 번 올라가며 영웅처럼 끝난다. 묵직하다.
//
// 모든 소리는 audioBus.js의 잔향을 타고(createVoice의 send), 좌우로 흩어지는 부분은 그 자리마다
// 패너를 따로 둔다.

// 유리 종 — 사인파의 높이를 3.5배(정수배가 아닌) 높이의 사인파로 흔든다(FM). 배음이 어긋나 유리·
// 크리스털처럼 맑고 차갑게 울린다. 흔드는 세기를 빨리 줄여 "팅" 하는 어택만 반짝이게 한다.
function glassBell(ctx, when, freq, peak, dest, decay = 1.2, ratio = 3.5) {
  const carrier = ctx.createOscillator();
  carrier.frequency.value = freq;
  const mod = ctx.createOscillator();
  mod.frequency.value = freq * ratio;
  const depth = ctx.createGain();
  depth.gain.setValueAtTime(freq * 1.6, when);
  depth.gain.exponentialRampToValueAtTime(freq * 0.04, when + 0.25);
  mod.connect(depth).connect(carrier.frequency);
  const amp = ctx.createGain();
  amp.gain.setValueAtTime(0.0001, when);
  amp.gain.exponentialRampToValueAtTime(peak, when + 0.003);
  amp.gain.exponentialRampToValueAtTime(0.0001, when + decay);
  carrier.connect(amp).connect(dest);
  for (const osc of [carrier, mod]) {
    osc.start(when);
    osc.stop(when + decay + 0.02);
  }
}

// 좌우 자리 하나 — 그 자리로 보내면 그쪽에서 들린다.
function panned(ctx, dest, pan) {
  if (!ctx.createStereoPanner) return dest;
  const p = ctx.createStereoPanner();
  p.pan.value = Math.max(-1, Math.min(1, pan));
  p.connect(dest);
  return p;
}

// 빨려 들어가는 숨 — 잡음이 점점 커지며 높아지다가 when + dur에서 뚝 끊긴다(그 끊긴 자리에 당첨음이
// 터진다). 시간을 거꾸로 돌린 심벌 같은 소리다.
function suckIn(ctx, when, dur, peak, dest, from = 500, to = 7000) {
  const length = Math.ceil(ctx.sampleRate * dur);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const band = ctx.createBiquadFilter();
  band.type = "bandpass";
  band.Q.value = 1.2;
  band.frequency.setValueAtTime(from, when);
  band.frequency.exponentialRampToValueAtTime(to, when + dur);
  const g = ctx.createGain();
  g.gain.value = 0; // noiseClick과 같은 까닭 — 첫 표본이 잡음 그대로 새지 않게
  g.gain.setValueAtTime(0.0001, when);
  g.gain.exponentialRampToValueAtTime(peak, when + dur * 0.96);
  g.gain.linearRampToValueAtTime(0, when + dur);
  src.connect(band).connect(g).connect(dest);
  src.start(when);
  src.stop(when + dur);
}

// 넓게 퍼지는 화음 — 음마다 삼각파 둘을 ±9센트로 벌려 좌우에 두고 느리게 열었다 닫는다.
function widePad(ctx, when, freqs, dur, peak, dest) {
  const lp = ctx.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.setValueAtTime(1400, when);
  lp.frequency.linearRampToValueAtTime(4200, when + dur * 0.4);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, when);
  g.gain.linearRampToValueAtTime(peak, when + 0.12);
  g.gain.setValueAtTime(peak, when + dur * 0.45);
  g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
  lp.connect(g).connect(dest);
  freqs.forEach((f, i) => {
    for (const [det, pan] of [[-9, -0.6], [9, 0.6]]) {
      const osc = ctx.createOscillator();
      osc.type = "triangle";
      osc.frequency.value = f;
      osc.detune.value = det + (i % 2 ? 2 : -2);
      osc.connect(panned(ctx, lp, pan));
      osc.start(when);
      osc.stop(when + dur + 0.02);
    }
  });
}

// 하프 한 줄 — 삼각파를 뜯고 빠르게 줄인다. 위 배음(2배) 하나를 짧게 얹어 줄이 튕기는 소리를 낸다.
function harpPluck(ctx, when, freq, peak, dest) {
  tone(ctx, when, { type: "triangle", from: freq, duration: 0.9, peak, dest });
  tone(ctx, when, { type: "sine", from: freq * 2, duration: 0.25, peak: peak * 0.4, dest });
}

// 바람이 올라가는 휘익 — 대역 잡음이 위로 쓸려 올라가며 커졌다가 사라진다.
function whooshUp(ctx, when, dur, peak, dest) {
  suckIn(ctx, when, dur, peak, dest, 260, 5200);
}

// 총 장전 "철컥" — 짧은 쇳소리 타격(고역 잡음) + 금속이 맞물리는 낮은 타격 + 아주 짧은 쇠 울림.
function cockClack(ctx, when, dest, pitch = 1) {
  noiseClick(ctx, when, { duration: 0.035, filterType: "bandpass", freq: 3400 * pitch, q: 2.2, peak: 0.32, dest });
  noiseClick(ctx, when + 0.004, { duration: 0.06, filterType: "lowpass", freq: 900 * pitch, q: 1.4, peak: 0.25, dest });
  tone(ctx, when, { type: "square", from: 1850 * pitch, to: 1500 * pitch, duration: 0.05, peak: 0.03, dest });
}

// 바닥을 울리는 충격 — 사인파가 70Hz에서 32Hz로 떨어지고, 그 위에 넓은 잡음 한 겹(쾅).
function impactBoom(ctx, when, peak, dest) {
  tone(ctx, when, { type: "sine", from: 78, to: 32, duration: 0.9, peak, dest });
  noiseClick(ctx, when, { duration: 0.5, filterType: "lowpass", freq: 1600, q: 0.7, peak: peak * 0.55, dest });
  noiseClick(ctx, when, { duration: 1.4, filterType: "highpass", freq: 5200, q: 0.6, peak: peak * 0.16, dest });
}

// 팀파니 — 낮은 북이 빠르게 구르며 커진다(롤). 음높이를 조금씩 흔들어 손으로 치는 느낌을 낸다.
function timpaniRoll(ctx, when, dur, freq, peak, dest) {
  const hits = Math.round(dur / 0.045);
  for (let i = 0; i < hits; i++) {
    const t = when + i * 0.045;
    const k = (i + 1) / hits;
    tone(ctx, t, { type: "sine", from: freq * (1.04 + Math.random() * 0.03), to: freq, duration: 0.22, peak: peak * (0.25 + 0.75 * k * k), dest });
  }
}

const HZ = (semi) => 440 * Math.pow(2, semi / 12); // A4에서 반음 몇 개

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
    playGemCascade(ctx, t);
  } else if (tier === "skin") {
    playSkinReveal(ctx, t);
  } else if (tier === "ultimate") {
    playUltimateReveal(ctx, t);
  } else {
    playWeaponUnlock(ctx, t);
  }
}

// 25보석 — 유리 보석이 쏟아진다(약 2.2초).
// 세 소리의 크기는 구워서 RMS를 재 맞췄다 — 드문 칸일수록 크다(25보석 < 스킨 < 무기), 그리고
// 예전 당첨음과 비슷한 크기로 들린다(VOICE_GAIN).
const VOICE_GAIN = { gem25: 2.0, skin: 1.6, weapon: 0.85, ultimate: 1.1 };

function playGemCascade(ctx, t) {
  const wet = createVoice(ctx, { send: 0.5 });
  wet.gain.value = VOICE_GAIN.gem25;
  suckIn(ctx, t, 0.24, 0.08, wet);
  const hit = t + 0.24;
  // 터지는 화음 — Cmaj7(C6 E6 G6 B6)을 30ms씩 흩어 꽃이 피듯.
  [NOTE.C6, NOTE.E6, NOTE.G6, HZ(26)].forEach((f, i) => glassBell(ctx, hit + i * 0.03, f, 0.05, panned(ctx, wet, -0.3 + i * 0.2), 1.6));
  tone(ctx, hit, { type: "sine", from: 140, to: 70, duration: 0.3, peak: 0.12, dest: wet }); // 가벼운 "톡" 무게
  // 보석 알갱이 폭포 — 5음 음계로 두 옥타브를 올라가며 왼쪽에서 오른쪽으로 굴러간다.
  const run = [NOTE.C6, NOTE.D6, NOTE.E6, NOTE.G6, NOTE.A5 * 2, NOTE.C7, NOTE.D6 * 2, NOTE.E6 * 2];
  run.forEach((f, i) => glassBell(ctx, hit + 0.16 + i * 0.055, f, 0.035, panned(ctx, wet, -0.8 + (i / (run.length - 1)) * 1.6), 0.9, 4.1));
  widePad(ctx, hit + 0.05, [NOTE.C5, NOTE.E5, NOTE.G5, HZ(14)], 1.9, 0.022, wet);
  sparkle(ctx, hit + 0.3, 22, 1.3, 0.03, wet);
}

// 스킨 — 베일을 걷는다(약 2.4초).
function playSkinReveal(ctx, t) {
  const wet = createVoice(ctx, { send: 0.55 });
  wet.gain.value = VOICE_GAIN.skin;
  whooshUp(ctx, t, 0.5, 0.07, wet);
  const open = t + 0.5;
  // 하프 글리산도 — D 장조 9화음(D F# A C# E)을 두 옥타브 위로 훑는다.
  const gliss = [HZ(-7), HZ(-3), HZ(0), HZ(4), HZ(7), HZ(9), HZ(12), HZ(16), HZ(19), HZ(21), HZ(24)];
  gliss.forEach((f, i) => harpPluck(ctx, open - 0.36 + i * 0.033, f, 0.045, panned(ctx, wet, -0.7 + i * 0.14)));
  widePad(ctx, open, [HZ(-7), HZ(-3), HZ(0), HZ(4), HZ(7)], 2.0, 0.035, wet); // D4 F#4 A4 C#5 E5
  glassBell(ctx, open, HZ(31), 0.045, panned(ctx, wet, 0.25), 1.8, 2.76); // 높은 차임(E7)
  glassBell(ctx, open + 0.12, HZ(28), 0.03, panned(ctx, wet, -0.25), 1.5, 2.76);
  sparkle(ctx, open + 0.05, 26, 1.6, 0.03, wet);
}

// 랜덤 무기 — 장전, 충격, 영웅 팡파르(약 2.6초).
function playWeaponUnlock(ctx, t) {
  const dry = createVoice(ctx, { send: 0.22 });
  const wet = createVoice(ctx, { send: 0.42 });
  dry.gain.value = VOICE_GAIN.weapon;
  wet.gain.value = VOICE_GAIN.weapon;
  cockClack(ctx, t, dry, 1);
  cockClack(ctx, t + 0.13, dry, 0.82);
  const hit = t + 0.34;
  impactBoom(ctx, hit, 0.26, dry);
  // 금관 bVI → bVII → I : Ab → Bb → C. 앞의 둘은 짧게, 마지막은 길게 버틴다.
  const C3 = HZ(-21);
  const chord = (root) => [root, root * 1.5, root * 2, root * 2.5198, root * 3];
  brassChord(ctx, hit, chord(C3 * Math.pow(2, 8 / 12) / 2), 0.2, 0.06, wet); // Ab
  brassChord(ctx, hit + 0.21, chord(C3 * Math.pow(2, 10 / 12) / 2), 0.2, 0.065, wet); // Bb
  brassChord(ctx, hit + 0.42, chord(C3), 1.7, 0.075, wet); // C
  timpaniRoll(ctx, hit + 0.02, 0.4, 65.4, 0.2, dry);
  tone(ctx, hit + 0.42, { type: "sine", from: 65.4, to: 60, duration: 1.1, peak: 0.24, dest: dry }); // 마지막 화음 밑의 큰 북
  glassBell(ctx, hit + 0.44, NOTE.C7, 0.045, panned(ctx, wet, 0.2), 1.6);
  glassBell(ctx, hit + 0.5, NOTE.G6, 0.035, panned(ctx, wet, -0.2), 1.4);
  coinShower(ctx, hit + 0.5, 30, 1.3, wet);
  sparkle(ctx, hit + 0.45, 24, 1.5, 0.035, wet);
}

// 얼티밋(등급 룰렛 0.1%) — 공기가 빨려 들어 한순간 멎은 뒤, 별이 터지듯 하프가 세 옥타브를 훑어 오르고 넓은 화음 위로
// 종이 겹겹이 울린다(약 3.8초). 무기 팡파르보다 길고 넓게 — 가장 드문 칸이다.
function playUltimateReveal(ctx, t) {
  const dry = createVoice(ctx, { send: 0.25 });
  const wet = createVoice(ctx, { send: 0.62 });
  dry.gain.value = VOICE_GAIN.ultimate;
  wet.gain.value = VOICE_GAIN.ultimate;
  suckIn(ctx, t, 0.6, 0.09, wet, 300, 9000);
  const hit = t + 0.62;
  impactBoom(ctx, hit, 0.3, dry);
  tone(ctx, hit, { type: "sine", from: 98, to: 41, duration: 1.6, peak: 0.26, dest: dry });
  // E 리디안(E F# G# A# B C# D#) — 올림 4음이 "하늘로 떠오르는" 느낌을 준다.
  const lydian = [0, 2, 4, 6, 7, 9, 11];
  for (let i = 0; i < 18; i++) {
    const semi = -5 + lydian[i % 7] + 12 * Math.floor(i / 7);
    harpPluck(ctx, hit - 0.5 + i * 0.028, HZ(semi), 0.04, panned(ctx, wet, -0.85 + (i / 17) * 1.7));
  }
  widePad(ctx, hit, [HZ(-17), HZ(-10), HZ(-5), HZ(-1), HZ(2), HZ(6)], 3.0, 0.03, wet);
  [HZ(19), HZ(23), HZ(26), HZ(30), HZ(31)].forEach((f, i) => {
    glassBell(ctx, hit + 0.05 + i * 0.09, f, 0.04, panned(ctx, wet, i % 2 ? 0.35 : -0.35), 2.2, 2.76);
  });
  glassBell(ctx, hit + 0.55, HZ(35), 0.035, panned(ctx, wet, 0), 2.4, 3.5);
  sparkle(ctx, hit + 0.1, 40, 2.6, 0.03, wet);
}

// 버튼을 누를 때. 짧은 고역 클릭 + 아주 작은 음정 하나로 "딸깍"을 만든다. 메뉴를 빠르게
// 연타해도 뭉개지지 않도록 전체 길이를 40ms 아래로 묶는다.
// 밴 도장 — 낮게 "쿵" 찍히는 소리와 짧은 쇳소리(사용자 요청 — 밴 화면을 더 고급지게). 상대 팀 밴은 조금 낮다.
export function playBanStamp(enemy = false) {
  const ctx = readyContext();
  if (!ctx) return;
  const when = ctx.currentTime;
  tone(ctx, when, { type: "sine", from: enemy ? 140 : 175, to: 52, duration: 0.24, peak: 0.3 });
  noiseClick(ctx, when, { duration: 0.07, filterType: "lowpass", freq: 900, q: 0.7, peak: 0.26 });
  noiseClick(ctx, when + 0.004, { duration: 0.03, filterType: "bandpass", freq: enemy ? 2300 : 3100, q: 2, peak: 0.12 });
}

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

// 라운드 승리 — 묵직한 한 방 뒤에 금관이 한 계단 올라 열리고, 종소리가 위로 쏟아진다(약 1.6초). 다음 라운드
// 카운트다운이 곧 이어지므로 짧게 끝낸다. 사용자 요청 — "더 화려하게 이겼다고 뜨게".
export function playRoundWinFanfare() {
  const ctx = readyContext();
  if (!ctx) return;
  const t = ctx.currentTime + 0.01;
  const dry = createVoice(ctx, { send: 0.22 });
  const wet = createVoice(ctx, { send: 0.5 });
  dry.gain.value = 0.9;
  wet.gain.value = 1.05;
  impactBoom(ctx, t, 0.2, dry);
  const C = HZ(3) / 2;
  const chord = (r) => [r, r * 1.5, r * 2, r * 2.52, r * 3];
  brassChord(ctx, t, chord(C * Math.pow(2, -2 / 12)), 0.16, 0.06, wet); // bVII
  brassChord(ctx, t + 0.17, chord(C), 1.0, 0.078, wet); // I
  tone(ctx, t + 0.17, { type: "sine", from: C / 2, to: C / 2, duration: 0.7, peak: 0.16, dest: dry });
  [0, 4, 7, 12, 16, 19, 24].forEach((semi, i) => {
    glassBell(ctx, t + 0.2 + i * 0.055, C * 4 * Math.pow(2, semi / 12), 0.032, panned(ctx, wet, -0.75 + i * 0.25), 1.0, 4.1);
  });
  sparkle(ctx, t + 0.3, 22, 1.1, 0.03, wet);
}

// ── 승급 모션 소리(사용자 요청 — "승급 모션을 더 디테일하게 구현해줘") ─────────────────────────────────────
// 화면의 막(src/ui.js의 RANK_MOTION_BEATS)과 **같은 박자**로 미리 예약한다. beats.break가 깨지는 순간이다.
//
//   기 모으기  낮은 웅웅거림이 위로 끌려 올라가며 커지고(필터가 열린다), 숨이 빨려 들고, 심장 박동 같은
//              "둥"이 점점 빨라진다
//   균열       (랭크 업) 금이 한 줄 그어질 때마다 유리가 "틱" 하고 갈라진다
//   깨짐       유리가 산산이 터지는 소리 + 바닥을 울리는 충격 + 파편이 좌우로 흩어진다
//   등장       금관 화음이 크게 열리고(랭크 업은 bVI → bVII → I로 올라간다), 성가대 같은 넓은 화음과 높은 차임
//   글자·눈금  제목에 바람 한 줄, 새 랭크 이름에 반짝임, 단계 눈금이 켜질 때마다 종이 한 음씩 오르고 방금 닿은
//              칸에서 한 번 더 빛난다, 점수 바가 차는 동안 맑은 음이 위로 미끄러진다
//
// 티어 업은 같은 흐름을 짧고 가볍게(균열·큰 충격 없이 맑은 화음이 핀다). 돌려주는 함수를 부르면 소리가 0.2초에
// 걸쳐 사그라진다 — 눌러서 일찍 닫았을 때(ui.js의 closeRankMotion) 팡파르만 혼자 남지 않게.

function motionBus(ctx) {
  const outs = [];
  const verb = reverbFor(ctx);
  const make = (send, gain = 1) => {
    const out = ctx.createGain();
    out.gain.value = gain;
    out.connect(destinationFor(ctx));
    if (send > 0 && verb) {
      const sendGain = ctx.createGain();
      sendGain.gain.value = send;
      out.connect(sendGain).connect(verb);
    }
    outs.push(out);
    return out;
  };
  const stop = () => {
    const now = ctx.currentTime;
    for (const out of outs) {
      out.gain.cancelScheduledValues(now);
      out.gain.setValueAtTime(out.gain.value, now);
      out.gain.linearRampToValueAtTime(0, now + 0.2);
    }
  };
  return { make, stop };
}

// 끌어올리는 웅웅거림 — 톱니파 두 줄(살짝 어긋나게)이 저역 통과를 지나며 음도 필터도 함께 올라간다.
function chargeDrone(ctx, when, dur, fromHz, toHz, peak, dest) {
  const lp = ctx.createBiquadFilter();
  lp.type = "lowpass";
  lp.Q.value = 4;
  lp.frequency.setValueAtTime(180, when);
  lp.frequency.exponentialRampToValueAtTime(2600, when + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, when);
  g.gain.exponentialRampToValueAtTime(peak, when + dur * 0.97);
  g.gain.linearRampToValueAtTime(0, when + dur + 0.04);
  lp.connect(g).connect(dest);
  for (const det of [-9, 9]) {
    const osc = ctx.createOscillator();
    osc.type = "sawtooth";
    osc.detune.value = det;
    osc.frequency.setValueAtTime(fromHz, when);
    osc.frequency.exponentialRampToValueAtTime(toHz, when + dur);
    osc.connect(lp);
    osc.start(when);
    osc.stop(when + dur + 0.06);
  }
}

// 유리가 산산이 터진다 — 넓은 잡음 균열 + 좌우로 흩어지며 떨어지는 파편.
function glassBurst(ctx, when, count, span, peak, dest) {
  noiseClick(ctx, when, { duration: 0.22, filterType: "highpass", freq: 2000, q: 0.6, peak: peak, dest });
  noiseClick(ctx, when + 0.004, { duration: 0.08, filterType: "bandpass", freq: 5600, q: 2.5, peak: peak * 0.6, dest });
  for (let i = 0; i < count; i++) {
    const at = when + 0.015 + span * Math.pow(Math.random(), 1.8);
    const f = 2200 + Math.random() * 5000;
    const d = panned(ctx, dest, (Math.random() * 2 - 1) * 0.95);
    tone(ctx, at, { type: "sine", from: f, to: f * 0.96, duration: 0.05 + Math.random() * 0.1, peak: 0.02 + Math.random() * 0.03, dest: d });
    if (Math.random() < 0.35) noiseClick(ctx, at, { duration: 0.01, filterType: "highpass", freq: 6500, q: 0.8, peak: 0.045, dest: d });
  }
}

// 강등 · 시즌 종료의 "떨어지는" 소리(사용자 요청 — "강등도 떨어지는 모션") — 손을 놓는 순간(beats.drop) 바람이 아래로 쓸려
// 내려가며 커지고, 새 엠블럼이 박히는 순간(beats.land) 낮은 "쿵"과 흙먼지 같은 잡음, 뒤이어 짧게 한 번 더 튄다. 랭크 강등 ·
// 시즌 종료는 티어 강등보다 무겁다. 돌려주는 함수를 부르면 0.2초에 걸쳐 사그라진다(닫기 버튼).
export function playRankFallSound(kind, beats) {
  const ctx = readyContext();
  if (!ctx) return null;
  const t0 = ctx.currentTime + 0.02;
  const heavy = kind !== "tierDown";
  const bus = motionBus(ctx);
  const dry = bus.make(0.15, heavy ? 1 : 0.8);
  const wet = bus.make(0.45, heavy ? 0.9 : 0.7);
  const drop = t0 + (beats.drop ?? 0.6);
  const land = t0 + (beats.land ?? 1.5);
  // 떨어지는 바람 — 잡음을 저역 통과로 걸러 높은 데서 낮은 데로 쓸어내린다.
  const len = Math.max(0.1, land - drop);
  const n = Math.ceil(ctx.sampleRate * (len + 0.1));
  const buf = ctx.createBuffer(1, n, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < n; i++) data[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const lp = ctx.createBiquadFilter();
  lp.type = "bandpass";
  lp.Q.value = 1.4;
  lp.frequency.setValueAtTime(2400, drop);
  lp.frequency.exponentialRampToValueAtTime(260, land);
  const g = ctx.createGain();
  g.gain.value = 0; // noiseClick과 같은 까닭
  g.gain.setValueAtTime(0.0001, drop);
  g.gain.exponentialRampToValueAtTime(heavy ? 0.16 : 0.1, land - 0.04);
  g.gain.linearRampToValueAtTime(0, land + 0.02);
  src.connect(lp).connect(g).connect(wet);
  src.start(drop);
  src.stop(land + 0.1);
  // 아래로 미끄러지는 음 — "추락"이 들리게.
  tone(ctx, drop, { type: "triangle", from: heavy ? 520 : 660, to: heavy ? 110 : 180, duration: len, peak: 0.05, dest: wet });
  // 박히는 "쿵" — 낮은 사인이 아래로 꺼지고, 흙먼지 잡음이 뒤따른다. 한 번 더 작게 튄다.
  tone(ctx, land, { type: "sine", from: heavy ? 95 : 120, to: 38, duration: heavy ? 0.55 : 0.4, peak: heavy ? 0.42 : 0.3, dest: dry });
  noiseClick(ctx, land, { duration: heavy ? 0.4 : 0.28, filterType: "lowpass", freq: 900, q: 0.7, peak: heavy ? 0.3 : 0.2, dest: dry });
  noiseClick(ctx, land + 0.003, { duration: 0.06, filterType: "bandpass", freq: 2200, q: 1.2, peak: 0.12, dest: wet });
  tone(ctx, land + 0.2, { type: "sine", from: 80, to: 50, duration: 0.18, peak: heavy ? 0.12 : 0.08, dest: dry });
  return bus.stop;
}

// kind: "tierUp" | "rankUp", beats: { break, title, label, info }(초), pips: 단계 칸 수, reached: 닿은 단계.
export function playRankMotionSound(kind, beats, { pips = 0, reached = 0 } = {}) {
  const ctx = readyContext();
  if (!ctx) return null;
  const t0 = ctx.currentTime + 0.02;
  const big = kind === "rankUp";
  const bus = motionBus(ctx);
  const dry = bus.make(0.2, big ? 0.9 : 0.95);
  const wet = bus.make(0.5, big ? 1.0 : 1.15);
  const B = t0 + beats.break;

  // 기 모으기
  chargeDrone(ctx, t0 + 0.05, beats.break - 0.05, big ? 55 : 82, big ? 220 : 247, big ? 0.07 : 0.045, dry);
  suckIn(ctx, t0 + 0.12, beats.break - 0.12, big ? 0.11 : 0.07, wet, 260, big ? 9500 : 7000);
  const beatsCount = big ? 6 : 3;
  for (let i = 0; i < beatsCount; i++) {
    // 남은 시간의 절반씩 당겨지며 빨라진다 — 마지막 박동이 깨지는 순간 바로 앞에 온다.
    const at = t0 + beats.break * (1 - Math.pow(0.55, i + 1)) - 0.04;
    tone(ctx, at, { type: "sine", from: 92, to: 48, duration: 0.22, peak: 0.1 + i * 0.025, dest: dry });
  }
  if (big) {
    // 균열 — 금 일곱 줄(ui.js의 renderRankMotionCracks와 같은 간격)
    for (let i = 0; i < 7; i++) {
      const at = B - 0.62 + i * 0.07;
      const d = panned(ctx, wet, (i % 2 ? 1 : -1) * (0.2 + i * 0.08));
      noiseClick(ctx, at, { duration: 0.02, filterType: "highpass", freq: 4200, q: 1.2, peak: 0.09, dest: d });
      tone(ctx, at, { type: "sine", from: 3400 + i * 260, to: 2900 + i * 200, duration: 0.07, peak: 0.03, dest: d });
    }
    timpaniRoll(ctx, B - 0.5, 0.48, 65.4, 0.16, dry);
  }

  // 깨짐 · 등장
  if (big) {
    glassBurst(ctx, B, 34, 0.9, 0.32, wet);
    impactBoom(ctx, B, 0.28, dry);
    const C = HZ(-21); // C3
    const chord = (r) => [r, r * 1.5, r * 2, r * 2.52, r * 3];
    brassChord(ctx, B + 0.06, chord(C * Math.pow(2, -4 / 12)), 0.24, 0.055, wet); // bVI
    brassChord(ctx, B + 0.31, chord(C * Math.pow(2, -2 / 12)), 0.24, 0.06, wet); // bVII
    brassChord(ctx, B + 0.56, chord(C), 2.6, 0.075, wet); // I
    tone(ctx, B + 0.56, { type: "sine", from: C / 2, to: C / 2 * 0.94, duration: 1.6, peak: 0.24, dest: dry });
    widePad(ctx, B + 0.56, [C * 2, C * 2.52, C * 3, C * 3.78, C * 4.49], 3.0, 0.03, wet);
    [4, 5, 6, 8].forEach((m, i) => glassBell(ctx, B + 0.6 + i * 0.08, C * m * 2, 0.04, panned(ctx, wet, -0.45 + i * 0.3), 2.0, 2.76));
    sparkle(ctx, B + 0.6, 34, 2.6, 0.032, wet);
  } else {
    noiseClick(ctx, B, { duration: 0.14, filterType: "highpass", freq: 2600, q: 0.6, peak: 0.16, dest: wet });
    tone(ctx, B, { type: "sine", from: 150, to: 70, duration: 0.35, peak: 0.16, dest: dry });
    const root = HZ(3); // C5
    [1, 1.26, 1.5, 1.89].forEach((m, i) => glassBell(ctx, B + 0.02 + i * 0.035, root * m, 0.05, panned(ctx, wet, -0.4 + i * 0.27), 1.8));
    brassChord(ctx, B + 0.05, [root / 4, root / 4 * 1.5, root / 2, root / 2 * 1.26], 1.2, 0.04, wet);
    widePad(ctx, B + 0.05, [root / 2, root / 2 * 1.26, root / 2 * 1.5, root * 0.94], 1.8, 0.026, wet);
    sparkle(ctx, B + 0.15, 16, 1.4, 0.03, wet);
  }

  // 글자 — 제목에 바람 한 줄, 새 랭크 이름에 반짝임
  whooshUp(ctx, t0 + beats.title - 0.05, 0.3, big ? 0.04 : 0.03, wet);
  sparkle(ctx, t0 + beats.label + 0.75, 10, 0.5, 0.026, wet);

  // 단계 눈금 — 켜질 때마다 한 음씩 오르고(5음 음계), 방금 닿은 칸은 종이 한 번 더 울린다
  const scale = [0, 2, 4, 7, 9];
  for (let i = 0; i < Math.min(pips, reached); i++) {
    const at = t0 + beats.info + 0.2 + i * 0.13;
    const f = HZ(15 + scale[i % scale.length] + 12 * Math.floor(i / scale.length)); // C6부터
    const last = i === reached - 1;
    glassBell(ctx, at, f, last ? 0.05 : 0.032, panned(ctx, wet, -0.3 + i * 0.15), last ? 1.6 : 0.9, 3.5);
    if (last) sparkle(ctx, at + 0.05, 10, 0.6, 0.03, wet);
  }

  // 점수 바 — 차오르는 동안 맑은 음이 위로 미끄러진다
  tone(ctx, t0 + beats.info + 0.6, { type: "sine", from: HZ(10), to: HZ(22), duration: 1.1, peak: 0.022, dest: wet });

  return bus.stop;
}

// ── 얼리액세스 티켓 강화 소리(사용자 요청 — "얼리엑세스 티켓 성공할때 다 소리가 다르게 고퀄하게. 깨질때
// 소리도 추가해주고", 0. 설계/14. 얼리액세스 티켓.md) ───────────────────────────────────────────────
// 성공음은 단계마다 **성격이 다르고**, 오를수록 화음이 쌓이고 길어지고 무거워진다. 으뜸음도 단계마다
// 올라가서(C → D → E → F# → G# → A# → 높은 C) 소리만 듣고도 "높이 올라가고 있다"를 안다.
//
//   1단계  유리 "팅" 두 번 — 가장 흔한 성공이라 작고 가볍다
//   2단계  유리 아르페지오 셋이 오르고 반짝임 몇 개
//   3단계  짧게 빨려 들어간 뒤 맑은 화음이 꽃처럼 핀다(maj7)
//   4단계  바람이 올라가며 하프가 두 옥타브를 훑고, 넓은 화음이 열린다
//   5단계  모루를 내리치는 쇳소리 + 금관 한 번 + 유리 보석 폭포
//   6단계  크게 빨려 들어간 뒤 바닥이 울리고, 금관이 두 계단 오르며 동전이 쏟아진다
//   7단계  가장 드문 순간(0.1%) — 장전처럼 맞물리는 소리, 긴 숨, 충격, 팀파니 롤, 금관 bVI → bVII → I,
//          성가대 같은 넓은 화음과 높은 차임, 길게 흩날리는 별가루(약 3.5초)
//
// 깨지는 소리는 유리 결정이 산산이 부서진다 — 날카로운 "쨍" 균열 + 파편이 사방(좌우)으로 흩어지며
// 떨어지고 + 낮은 "쿵" + 단2도로 내려앉는 짧은 한숨. **높은 단계에서 깨질수록** 균열이 크고 파편이
// 많고 길다 — 잃은 게 클수록 아프게 들린다.

// 단계별 으뜸음 — 단계마다 오른다(8단계 = 높은 D … 13단계 = 높은 B). 8단계부터는 단계마다 조가 달라 같은 소리로 들리지 않는다.
const EA_ROOTS = [0, 3, 5, 7, 9, 11, 13, 15, 17, 19, 21, 22, 24, 26, 27, 29].map((semi) => HZ(semi));
const EA_TOP = EA_ROOTS.length - 1;

function eaGlassPing(ctx, when, freq, peak, dest, pan = 0) {
  glassBell(ctx, when, freq, peak, panned(ctx, dest, pan), 1.0, 3.5);
  tone(ctx, when, { type: "sine", from: freq * 2, duration: 0.12, peak: peak * 0.35, dest });
}

// 모루 — 짧고 단단한 쇳소리. 정수배가 아닌 배음 몇 개를 겹쳐 금속판을 친 소리를 만든다.
function anvilStrike(ctx, when, peak, dest) {
  noiseClick(ctx, when, { duration: 0.03, filterType: "highpass", freq: 3000, q: 0.7, peak: peak * 0.9, dest });
  for (const [ratio, amp, life] of [[1, 1, 0.9], [2.76, 0.55, 0.6], [5.4, 0.3, 0.4], [8.93, 0.16, 0.25]]) {
    tone(ctx, when, { type: "sine", from: 620 * ratio, duration: life, peak: peak * 0.3 * amp, dest });
  }
  tone(ctx, when, { type: "sine", from: 150, to: 80, duration: 0.25, peak: peak * 0.6, dest });
}

// stage: 방금 오른 단계(1~7).
export function playEaUpgrade(stage) {
  const ctx = readyContext();
  if (!ctx) return;
  const t = ctx.currentTime + 0.01;
  const root = EA_ROOTS[Math.max(1, Math.min(EA_TOP, stage))];
  if (stage <= 1) {
    const d = createVoice(ctx, { send: 0.35 });
    d.gain.value = 1.4;
    eaGlassPing(ctx, t, root * 2, 0.05, d, -0.15);
    eaGlassPing(ctx, t + 0.085, root * 3, 0.045, d, 0.15);
  } else if (stage === 2) {
    const d = createVoice(ctx, { send: 0.4 });
    d.gain.value = 1.5;
    [1, 1.25, 1.5].forEach((m, i) => eaGlassPing(ctx, t + i * 0.075, root * 2 * m, 0.048, d, -0.4 + i * 0.4));
    sparkle(ctx, t + 0.22, 6, 0.4, 0.028, d);
  } else if (stage === 3) {
    const d = createVoice(ctx, { send: 0.48 });
    d.gain.value = 1.7;
    suckIn(ctx, t, 0.18, 0.06, d, 700, 6000);
    const hit = t + 0.18;
    [1, 1.26, 1.5, 1.89].forEach((m, i) => glassBell(ctx, hit + i * 0.028, root * 2 * m, 0.045, panned(ctx, d, -0.45 + i * 0.3), 1.5));
    tone(ctx, hit, { type: "sine", from: root / 2, to: root / 4, duration: 0.3, peak: 0.09, dest: d });
    sparkle(ctx, hit + 0.15, 12, 0.8, 0.03, d);
  } else if (stage === 4) {
    const d = createVoice(ctx, { send: 0.52 });
    d.gain.value = 1.6;
    whooshUp(ctx, t, 0.38, 0.065, d);
    const open = t + 0.38;
    const steps = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
    steps.forEach((semi, i) => harpPluck(ctx, open - 0.3 + i * 0.03, root * Math.pow(2, semi / 12), 0.04, panned(ctx, d, -0.7 + i * 0.14)));
    widePad(ctx, open, [root / 2, root / 2 * 1.26, root / 2 * 1.5, root * 0.94], 1.7, 0.03, d);
    glassBell(ctx, open, root * 4, 0.04, panned(ctx, d, 0.3), 1.6, 2.76);
    sparkle(ctx, open + 0.05, 16, 1.2, 0.03, d);
  } else if (stage === 5) {
    const dry = createVoice(ctx, { send: 0.25 });
    const wet = createVoice(ctx, { send: 0.5 });
    dry.gain.value = 1.1;
    wet.gain.value = 1.3;
    anvilStrike(ctx, t, 0.32, dry);
    const hit = t + 0.06;
    brassChord(ctx, hit, [root / 2, root / 2 * 1.5, root, root * 1.26], 0.9, 0.055, wet);
    const run = [0, 2, 4, 7, 9, 12, 14, 16, 19];
    run.forEach((semi, i) => glassBell(ctx, hit + 0.12 + i * 0.05, root * 2 * Math.pow(2, semi / 12), 0.032, panned(ctx, wet, -0.8 + i * 0.2), 0.9, 4.1));
    sparkle(ctx, hit + 0.25, 18, 1.1, 0.032, wet);
  } else if (stage === 6) {
    const dry = createVoice(ctx, { send: 0.22 });
    const wet = createVoice(ctx, { send: 0.48 });
    dry.gain.value = 0.95;
    wet.gain.value = 1.15;
    suckIn(ctx, t, 0.42, 0.09, wet, 300, 8000);
    const hit = t + 0.42;
    impactBoom(ctx, hit, 0.24, dry);
    const chord = (r) => [r / 2, r / 2 * 1.5, r, r * 1.26, r * 1.5];
    brassChord(ctx, hit, chord(root * Math.pow(2, -2 / 12)), 0.22, 0.06, wet);
    brassChord(ctx, hit + 0.23, chord(root), 1.4, 0.07, wet);
    glassBell(ctx, hit + 0.24, root * 4, 0.045, panned(ctx, wet, 0.25), 1.6);
    coinShower(ctx, hit + 0.3, 26, 1.2, wet);
    sparkle(ctx, hit + 0.3, 22, 1.4, 0.034, wet);
  } else if (stage === 7) {
    playEaJackpot(ctx, t, root);
  } else if (stage === 8) {
    playEaUltimate(ctx, t, root);
  } else {
    // 9 ~ 15단계 — 단계마다 카드 재질에 맞춘 **다른 소리**다(사용자 지적 — "소리가 같잖아 8단계부터", "소리가 너무 비슷해 (특히 9단계에서
    // 13단계)"). 예전엔 `표[stage]?.(…) ?? playEaSolar(…)`였는데, 소리 함수는 아무것도 돌려주지 않아(undefined) `??` 뒤의 13단계
    // 소리가 **9 ~ 12단계에서도 늘 함께 울렸다** — 다섯이 비슷하게 들린 가장 큰 까닭이다. 함수를 먼저 고르고 하나만 부른다.
    const play = { 9: playEaCathedral, 10: playEaAurora, 11: playEaRoyal, 12: playEaCosmos, 14: playEaAbyss, 15: playEaCelestial }[stage] ?? playEaSolar;
    play(ctx, t, root);
  }
}

// ── 8단계 위의 소리 재료 ─────────────────────────────────────────────────────────────────────

// 대성당 종 — 낮게 길게 운다. 종 특유의 어긋난 배음(아래 옥타브 웅 · 단3도 · 5도 · 옥타브 …)을 겹치고, 쇠망치 타격을 얹는다.
function churchBell(ctx, when, freq, peak, dest, decay = 3) {
  noiseClick(ctx, when, { duration: 0.04, filterType: "bandpass", freq: freq * 4, q: 1.5, peak: peak * 0.8, dest });
  for (const [r, a, l] of [[0.5, 0.6, 1.25], [1, 1, 1], [1.19, 0.45, 0.8], [1.5, 0.35, 0.7], [2, 0.3, 0.6], [2.52, 0.18, 0.45], [3.01, 0.12, 0.35]]) {
    tone(ctx, when, { type: "sine", from: freq * r, to: freq * r * 0.998, duration: decay * l, peak: peak * a, dest });
  }
}

// 성가대 — 톱니파 화음을 "아" 모음의 포먼트(약 750 · 1200 · 2600Hz)로 거르고 느리게 떨게 한다(비브라토).
function choir(ctx, when, freqs, dur, peak, dest) {
  const out = ctx.createGain();
  out.gain.setValueAtTime(0.0001, when);
  out.gain.linearRampToValueAtTime(peak, when + Math.min(0.45, dur * 0.25));
  out.gain.setValueAtTime(peak, when + dur * 0.6);
  out.gain.exponentialRampToValueAtTime(0.0001, when + dur);
  out.connect(dest);
  const formants = [[750, 4, 1], [1200, 5, 0.7], [2600, 6, 0.35]].map(([f, q, a]) => {
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = f;
    bp.Q.value = q;
    const g = ctx.createGain();
    g.gain.value = a;
    bp.connect(g).connect(out);
    return bp;
  });
  const vib = ctx.createOscillator();
  vib.frequency.value = 5.2;
  const vibDepth = ctx.createGain();
  vibDepth.gain.value = 9; // 센트
  vib.connect(vibDepth);
  vib.start(when);
  vib.stop(when + dur + 0.05);
  freqs.forEach((f, i) => {
    for (const det of [-8, 8]) {
      const osc = ctx.createOscillator();
      osc.type = "sawtooth";
      osc.frequency.value = f;
      osc.detune.value = det + (i % 2 ? 3 : -3);
      vibDepth.connect(osc.detune);
      for (const bp of formants) osc.connect(bp);
      osc.start(when);
      osc.stop(when + dur + 0.05);
    }
  });
}

// 스네어 롤 — 잡음 타격이 빠르게 구르며 커진다.
function snareRoll(ctx, when, dur, peak, dest) {
  const hits = Math.round(dur / 0.034);
  for (let i = 0; i < hits; i++) {
    const k = (i + 1) / hits;
    const at = when + i * 0.034;
    noiseClick(ctx, at, { duration: 0.06, filterType: "bandpass", freq: 2300, q: 0.8, peak: peak * (0.2 + 0.8 * k * k), dest });
    tone(ctx, at, { type: "triangle", from: 200, to: 170, duration: 0.04, peak: peak * 0.25 * k, dest });
  }
}

// 심벌 — 높은 잡음이 크게 터지고 길게 사라진다.
function cymbalCrash(ctx, when, peak, dest) {
  noiseClick(ctx, when, { duration: 2.4, filterType: "highpass", freq: 5200, q: 0.5, peak, dest });
  noiseClick(ctx, when, { duration: 1.1, filterType: "bandpass", freq: 8800, q: 1.4, peak: peak * 0.55, dest });
}

// 바닥이 꺼지는 낮음 — 아주 낮은 사인파가 떨어진다.
function subDrop(ctx, when, peak, dest, from = 110, to = 28, dur = 1.6) {
  tone(ctx, when, { type: "sine", from, to, duration: dur, peak, dest });
}

// 메아리 종 — 같은 유리 종이 좌우를 오가며 점점 작게 되풀이된다.
function echoBell(ctx, when, freq, peak, dest, repeats = 3, gap = 0.2, pan = 0.6) {
  for (let i = 0; i < repeats; i++) {
    glassBell(ctx, when + i * gap, freq, peak * Math.pow(0.5, i), panned(ctx, dest, i % 2 ? -pan : pan), 1.3, 3.5);
  }
}

const semi = (f, n) => f * Math.pow(2, n / 12);

// ── 9 ~ 13단계 — 단계마다 **악기부터 다르다**(사용자 지적 — "소리가 너무 비슷해 (특히 9단계에서 13단계)"). 예전 다섯은 모두
// "쌓아 올림 → 쿵 → 금관 · 성가대 장조 화음 → 유리 종 폭포 → 별가루"라 크기와 조만 달랐다. 이제 한 단계가 한 악기 세계를 맡고,
// 그 단계의 대표 악기는 다른 단계에서 쓰지 않는다:
//   9  흑요석과 로즈골드  파이프 오르간 — 오르간 페달이 단조로 세 번 울린 뒤 i → iv → V → I(피카르디)로 "아멘"을 부른다
//   10 플래티넘과 진주    오르골 · 풍경 — 충격도 금관도 없다. 바람 소리와 풍경 사이로 오르골이 리디안 왈츠를 연주한다
//   11 에메랄드와 금      트럼펫 팡파르 · 행진 북 — 군악대 북 행진 박 뒤에 트럼펫 둘이 "따따따 따—"와 행진 선율을 부른다
//   12 자수정 은하        신시사이저 — 레이저 · 808 킥 · 출렁이는 슈퍼소 화음 위로 16분음 아르페지오가 핑퐁으로 튄다
//   13 태양의 왕관        징 · 큰북 · 성가대 — 큰북이 몰아치고 거꾸로 감기는 징이 차오르다 거대한 징이 터진다. 성가대가
//                         I → bVII → IV → I(믹솔리디안 찬가)를 부르고 현이 끓듯 떤다
// 예전 소리의 재료(대성당 종 · 금관 bVI → bVII → I · 유리 종 폭포 · 스네어 롤 · 장전 소리 · 별가루 폭포)는 9 ~ 13단계에 쓰지 않는다.
// 쌓아 올리는 길이(성공음이 터지는 시각)와 그 안의 박자 자리는 예전 그대로다 — ui.js의 EA_HIT_SEC · EA_CUE_SEC가 그 박자에 빛을 맞춘다.

// 파이프 오르간 — 한 음이 배음을 섞은 파형 하나(8' 원음 · 4' · 2⅔' · 2' · 혼합 음전)다. 바람이 들어가는 짧은 "칙"(chiff) 뒤에
// 평평하게 울리고 손을 떼면 0.3초에 잦아든다. swell이면 천천히 부풀어 오른다(스웰 페달).
const organWaves = new WeakMap();
function organWaveFor(ctx) {
  let wave = organWaves.get(ctx);
  if (!wave) {
    const amps = [0, 1, 0.6, 0.45, 0.4, 0.12, 0.3, 0.05, 0.22, 0.04, 0.1, 0, 0.14, 0, 0, 0, 0.09];
    wave = ctx.createPeriodicWave(new Float32Array(amps.length), Float32Array.from(amps));
    organWaves.set(ctx, wave);
  }
  return wave;
}
function organ(ctx, when, freqs, dur, peak, dest, swell = false) {
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, when);
  g.gain.linearRampToValueAtTime(peak, when + (swell ? dur * 0.8 : 0.05));
  g.gain.setValueAtTime(peak, when + dur);
  g.gain.linearRampToValueAtTime(0.0001, when + dur + 0.3);
  const lp = ctx.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.value = 5600;
  lp.connect(g).connect(dest);
  for (const f of freqs) {
    const o = ctx.createOscillator();
    o.setPeriodicWave(organWaveFor(ctx));
    o.frequency.value = f;
    o.detune.value = (Math.random() - 0.5) * 5;
    o.connect(lp);
    o.start(when);
    o.stop(when + dur + 0.35);
    if (!swell) noiseClick(ctx, when, { duration: 0.05, filterType: "bandpass", freq: Math.min(9000, f * 6), q: 2, peak: peak * 0.5, dest });
  }
}

// 바람 — 잡음을 좁은 대역으로 거르고 그 높이를 천천히 일렁이게 해 "휘이잉" 하고 운다.
function windHowl(ctx, when, dur, peak, dest) {
  const length = Math.ceil(ctx.sampleRate * dur);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const bp = ctx.createBiquadFilter();
  bp.type = "bandpass";
  bp.Q.value = 7;
  bp.frequency.setValueCurveAtTime(Float32Array.from({ length: 64 }, (_, i) => 520 + 520 * (0.5 + 0.5 * Math.sin(i * 0.33)) * (0.6 + (0.8 * i) / 63)), when, dur);
  const g = ctx.createGain();
  g.gain.value = 0; // noiseClick과 같은 까닭
  g.gain.setValueAtTime(0.0001, when);
  g.gain.linearRampToValueAtTime(peak, when + dur * 0.4);
  g.gain.linearRampToValueAtTime(0.0001, when + dur);
  src.connect(bp).connect(g).connect(dest);
  src.start(when);
  src.stop(when + dur);
}

// 풍경(바람 종) — 쇠 대롱의 어긋난 배음(1 · 2.76 · 5.4 · 8.93)이 길게 운다.
function windChime(ctx, when, freq, peak, dest) {
  for (const [r, a, d] of [[1, 1, 2.6], [2.76, 0.45, 1.5], [5.4, 0.25, 0.8], [8.93, 0.12, 0.45]]) {
    tone(ctx, when, { type: "sine", from: freq * r, duration: d, peak: peak * a, dest });
  }
}

// 오르골 빗살 한 번 — 맑은 사인 위에 짧은 쇳소리 배음과 핀이 튕기는 "틱".
function musicBox(ctx, when, freq, peak, dest) {
  tone(ctx, when, { type: "sine", from: freq, duration: 1.5, peak, dest });
  tone(ctx, when, { type: "sine", from: freq * 2, duration: 0.6, peak: peak * 0.22, dest });
  tone(ctx, when, { type: "sine", from: freq * 5.03, duration: 0.16, peak: peak * 0.2, dest });
  noiseClick(ctx, when, { duration: 0.006, filterType: "highpass", freq: 6000, q: 0.7, peak: peak * 0.5, dest });
}

// 유리 하모니카 — 사인 화음이 천천히 떠올라 물결처럼 떨린다(트레몰로).
function glassHarmonica(ctx, when, freqs, dur, peak, dest) {
  const out = ctx.createGain();
  out.gain.setValueAtTime(0.0001, when);
  out.gain.linearRampToValueAtTime(peak, when + Math.min(0.5, dur * 0.3));
  out.gain.setValueAtTime(peak, when + dur * 0.65);
  out.gain.linearRampToValueAtTime(0.0001, when + dur);
  const am = ctx.createGain();
  am.gain.value = 0.75;
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 4.6;
  const depth = ctx.createGain();
  depth.gain.value = 0.25;
  lfo.connect(depth).connect(am.gain);
  am.connect(out).connect(dest);
  lfo.start(when);
  lfo.stop(when + dur + 0.05);
  for (const f of freqs) {
    for (const [m, a] of [[1, 1], [2, 0.25]]) {
      const o = ctx.createOscillator();
      o.frequency.value = f * m;
      const g = ctx.createGain();
      g.gain.value = a;
      o.connect(g).connect(am);
      o.start(when);
      o.stop(when + dur + 0.05);
    }
  }
}

// 트럼펫 — 톱니 · 사각을 섞어 입술이 터지듯 밝게 열리고(필터가 확 열렸다 조금 닫힌다), 아래에서 살짝 올라붙으며(스쿱)
// 길게 끌면 떨린다(비브라토).
function trumpet(ctx, when, freq, dur, peak, dest) {
  const lp = ctx.createBiquadFilter();
  lp.type = "lowpass";
  lp.Q.value = 2;
  lp.frequency.setValueAtTime(700, when);
  lp.frequency.exponentialRampToValueAtTime(4200, when + 0.05);
  lp.frequency.exponentialRampToValueAtTime(2400, when + Math.max(0.12, dur));
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, when);
  g.gain.exponentialRampToValueAtTime(peak, when + 0.025);
  g.gain.setValueAtTime(peak * 0.85, when + Math.max(0.05, dur - 0.05));
  g.gain.exponentialRampToValueAtTime(0.0001, when + dur + 0.08);
  lp.connect(g).connect(dest);
  const vib = ctx.createOscillator();
  vib.frequency.value = 5.6;
  const vibDepth = ctx.createGain();
  vibDepth.gain.setValueAtTime(0, when);
  vibDepth.gain.linearRampToValueAtTime(dur > 0.4 ? 14 : 0, when + Math.max(0.05, dur));
  vib.connect(vibDepth);
  vib.start(when);
  vib.stop(when + dur + 0.1);
  for (const [type, a, det] of [["sawtooth", 1, -4], ["square", 0.45, 4]]) {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq * 0.97, when);
    o.frequency.exponentialRampToValueAtTime(freq, when + 0.04);
    o.detune.value = det;
    vibDepth.connect(o.detune);
    const og = ctx.createGain();
    og.gain.value = a;
    o.connect(og).connect(lp);
    o.start(when);
    o.stop(when + dur + 0.1);
  }
}

// 행진 큰북 — 낮은 "둥"과 가죽을 치는 잡음.
function bassDrum(ctx, when, peak, dest) {
  tone(ctx, when, { type: "sine", from: 85, to: 46, duration: 0.45, peak, dest });
  noiseClick(ctx, when, { duration: 0.09, filterType: "lowpass", freq: 700, q: 0.7, peak: peak * 0.5, dest });
}

// 스네어 한 번 — 줄이 떠는 잡음과 북통의 짧은 음.
function snareHit(ctx, when, peak, dest) {
  noiseClick(ctx, when, { duration: 0.14, filterType: "bandpass", freq: 3200, q: 0.8, peak, dest });
  tone(ctx, when, { type: "triangle", from: 240, to: 180, duration: 0.07, peak: peak * 0.5, dest });
}

// 신시사이저 플럭 — 톱니 · 사각을 공진이 큰 로우패스로 거르고 필터를 빠르게 닫아 "뿅" 하고 튄다.
function synthPluck(ctx, when, freq, peak, dest, bright = 1) {
  const lp = ctx.createBiquadFilter();
  lp.type = "lowpass";
  lp.Q.value = 9;
  lp.frequency.setValueAtTime(700 + 5200 * bright, when);
  lp.frequency.exponentialRampToValueAtTime(380, when + 0.22);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, when);
  g.gain.exponentialRampToValueAtTime(peak, when + 0.004);
  g.gain.exponentialRampToValueAtTime(0.0001, when + 0.3);
  lp.connect(g).connect(dest);
  for (const [type, m] of [["sawtooth", 1], ["square", 1.004]]) {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.value = freq * m;
    o.connect(lp);
    o.start(when);
    o.stop(when + 0.32);
  }
}

// 슈퍼소 — 톱니 셋을 벌려 두껍게 쌓고 필터가 열린다. pump(초)를 주면 그 박마다 숨을 쉬듯 출렁인다(사이드체인).
function supersaw(ctx, when, freqs, dur, peak, dest, { from = 500, to = 5000, pump = 0 } = {}) {
  const lp = ctx.createBiquadFilter();
  lp.type = "lowpass";
  lp.Q.value = 2;
  lp.frequency.setValueAtTime(from, when);
  lp.frequency.exponentialRampToValueAtTime(to, when + dur * 0.5);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, when);
  g.gain.linearRampToValueAtTime(peak, when + 0.06);
  g.gain.setValueAtTime(peak, when + dur * 0.7);
  g.gain.linearRampToValueAtTime(0.0001, when + dur);
  const pg = ctx.createGain();
  if (pump > 0) {
    for (let b = when; b < when + dur; b += pump) {
      pg.gain.setValueAtTime(0.2, b);
      pg.gain.linearRampToValueAtTime(1, b + pump * 0.8);
    }
  }
  lp.connect(pg).connect(g).connect(dest);
  for (const f of freqs) {
    for (const det of [-14, 0, 14]) {
      const o = ctx.createOscillator();
      o.type = "sawtooth";
      o.frequency.value = f;
      o.detune.value = det;
      o.connect(lp);
      o.start(when);
      o.stop(when + dur + 0.02);
    }
  }
}

// 레이저 — 사각파가 높은 곳에서 뚝 떨어진다.
function laserZap(ctx, when, peak, dest, from = 3200, to = 140) {
  tone(ctx, when, { type: "square", from, to, duration: 0.22, peak, dest });
}

// 808 킥 — 사인이 150Hz에서 42Hz로 떨어지는 묵직한 전자 북.
function kick808(ctx, when, peak, dest) {
  tone(ctx, when, { type: "sine", from: 150, to: 42, duration: 0.55, peak, dest });
  noiseClick(ctx, when, { duration: 0.012, filterType: "highpass", freq: 3000, q: 0.7, peak: peak * 0.3, dest });
}

// 큰북(타이코) — 아주 낮게 떨어지는 북통과 가죽을 때리는 "탁".
function taiko(ctx, when, peak, dest, pitch = 1) {
  tone(ctx, when, { type: "sine", from: 120 * pitch, to: 50 * pitch, duration: 0.75, peak, dest });
  tone(ctx, when, { type: "triangle", from: 240 * pitch, to: 90 * pitch, duration: 0.12, peak: peak * 0.4, dest });
  noiseClick(ctx, when, { duration: 0.18, filterType: "lowpass", freq: 900, q: 0.8, peak: peak * 0.7, dest });
  noiseClick(ctx, when, { duration: 0.03, filterType: "bandpass", freq: 2200, q: 1, peak: peak * 0.35, dest });
}

// 징(탐탐) — 어긋난 배음 열한 개가 **높은 것일수록 늦게 피어올라** "우와아앙" 하고 부풀고, 쇳소리 잡음이 길게 번진다.
function gong(ctx, when, freq, peak, dest, decay = 6) {
  [1, 1.42, 1.83, 2.31, 2.76, 3.18, 3.77, 4.41, 5.15, 6.02, 7.1].forEach((r, i) => {
    const o = ctx.createOscillator();
    o.frequency.value = freq * r * (1 + (Math.random() - 0.5) * 0.012);
    const g = ctx.createGain();
    const a = peak * Math.pow(0.8, i) * (0.7 + Math.random() * 0.6);
    g.gain.setValueAtTime(0.0001, when);
    g.gain.exponentialRampToValueAtTime(a, when + 0.02 + i * 0.07);
    g.gain.exponentialRampToValueAtTime(0.0001, when + decay * (1 - i * 0.05));
    o.connect(g).connect(dest);
    o.start(when);
    o.stop(when + decay + 0.05);
  });
  noiseClick(ctx, when, { duration: 0.25, filterType: "lowpass", freq: 600, q: 0.7, peak: peak * 0.9, dest });
  noiseClick(ctx, when + 0.05, { duration: 2.8, filterType: "bandpass", freq: freq * 7, q: 0.7, peak: peak * 0.4, dest });
}

// 거꾸로 감기는 징 — 징의 배음이 점점 커지며 차오르다 when + dur에서 뚝 끊긴다(그 자리에서 진짜 징이 터진다).
function gongSwell(ctx, when, dur, freq, peak, dest) {
  [1, 1.42, 1.83, 2.31, 2.76, 3.18, 3.77, 4.41].forEach((r, i) => {
    const o = ctx.createOscillator();
    o.frequency.value = freq * r * (1 + (Math.random() - 0.5) * 0.012);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, when);
    g.gain.exponentialRampToValueAtTime(peak * Math.pow(0.82, i), when + dur * 0.97);
    g.gain.linearRampToValueAtTime(0, when + dur);
    o.connect(g).connect(dest);
    o.start(when);
    o.stop(when + dur + 0.02);
  });
}

// 현악 트레몰로 — 톱니 둘을 벌려 활로 빠르게 긁듯 떨게 한다(가장 높은 단계의 끓어오르는 긴장).
function stringsTremolo(ctx, when, freqs, dur, peak, dest, rate = 11) {
  const lp = ctx.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.value = 3000;
  const out = ctx.createGain();
  out.gain.setValueAtTime(0.0001, when);
  out.gain.linearRampToValueAtTime(peak, when + 0.3);
  out.gain.setValueAtTime(peak, when + dur * 0.7);
  out.gain.linearRampToValueAtTime(0.0001, when + dur);
  const am = ctx.createGain();
  am.gain.value = 0.6;
  const lfo = ctx.createOscillator();
  lfo.frequency.value = rate;
  const depth = ctx.createGain();
  depth.gain.value = 0.4;
  lfo.connect(depth).connect(am.gain);
  lp.connect(am).connect(out).connect(dest);
  lfo.start(when);
  lfo.stop(when + dur + 0.05);
  for (const f of freqs) {
    for (const det of [-7, 7]) {
      const o = ctx.createOscillator();
      o.type = "sawtooth";
      o.frequency.value = f;
      o.detune.value = det;
      o.connect(lp);
      o.start(when);
      o.stop(when + dur + 0.05);
    }
  }
}

// 9단계 — 흑요석과 로즈골드: 대성당 오르간. 오르간 페달과 리드 음전이 단조 화음을 한 음씩 세 번 짚으며 어둡게 부풀고, 터지는
// 순간 오르간 전체 음전이 열려 i → iv → V → I(마지막은 장조 — 피카르디 3도)로 "아멘"을 부른다. 32' 페달이 바닥을 울린다(약 6초).
function playEaCathedral(ctx, t, root) {
  const dry = createVoice(ctx, { send: 0.35 });
  const wet = createVoice(ctx, { send: 0.75 });
  dry.gain.value = ORGAN_DRY;
  wet.gain.value = ORGAN_WET;
  const C = root / 4;
  const E = (n, base = C) => semi(base, n);
  [0, 3, 7].forEach((n, i) => {
    organ(ctx, t + i * 0.5, [E(n, C / 8), E(n, C / 4), E(n, C / 2)], 0.42, 0.03, panned(ctx, wet, -0.3 + i * 0.3)); // 페달이 한 음씩 짚는다
    tone(ctx, t + i * 0.5, { type: "sine", from: E(n, C / 8), duration: 0.6, peak: 0.12, dest: dry });
  });
  organ(ctx, t + 0.15, [C / 4, C / 2, E(3, C / 2), E(7, C / 2), C], 1.5, 0.018, wet, true);
  const hit = t + 1.65;
  const chord = (n, third) => [E(n, C / 4), E(n, C / 2), E(n + 7, C / 2), E(n, C), E(n + third, C), E(n + 7, C), E(n, C * 2)];
  organ(ctx, hit, chord(0, 3), 0.8, 0.026, wet); // i
  organ(ctx, hit + 0.85, chord(5, 3), 0.8, 0.026, wet); // iv
  organ(ctx, hit + 1.7, chord(7, 4), 0.65, 0.027, wet); // V
  organ(ctx, hit + 2.4, [...chord(0, 4), E(16, C)], 2.6, 0.03, wet); // I — 피카르디
  organ(ctx, hit + 2.4, [E(12, C * 2), E(16, C * 2), E(19, C * 2)], 2.6, 0.012, wet, true); // 높은 혼합 음전이 부푼다
  tone(ctx, hit, { type: "sine", from: C / 8, to: C / 8, duration: 2.4, peak: 0.16, dest: dry }); // 32' 페달
  tone(ctx, hit + 2.4, { type: "sine", from: C / 8, to: C / 8, duration: 3.2, peak: 0.2, dest: dry });
}

// 10단계 — 플래티넘과 진주: 오르골과 풍경. 바람이 일렁이며 풍경이 몇 번 부딪히다가, 오르골 빗살이 한 번 훑고 리디안 왈츠가
// 흐른다. 아래에는 유리 하모니카가 물결치고, 끝은 풍경이 한꺼번에 흔들리며 오르골 화음이 오른다. 충격도 금관도 없다(약 5.5초).
function playEaAurora(ctx, t, root) {
  const dry = createVoice(ctx, { send: 0.35 });
  const wet = createVoice(ctx, { send: 0.8 });
  dry.gain.value = BOX_DRY;
  wet.gain.value = BOX_WET;
  const C = root / 4;
  const r = C * 2; // 오르골 음역
  windHowl(ctx, t, 4.5, 0.09, wet);
  const chimeSet = [0, 2, 4, 7, 9].map((n) => semi(C * 4, n));
  [0.2, 0.5, 0.8, 1.1].forEach((at, i) => {
    for (let k = 0; k < 3; k++) windChime(ctx, t + at + k * 0.06 + Math.random() * 0.04, chimeSet[(i + k * 2) % 5], 0.02, panned(ctx, wet, (Math.random() * 2 - 1) * 0.8));
  });
  glassHarmonica(ctx, t + 0.3, [C, semi(C, 4), semi(C, 7), semi(C, 11)], 2.4, 0.03, wet);
  const hit = t + 1.35;
  [0, 7, 12, 16, 19, 23, 26].forEach((n, i) => musicBox(ctx, hit + i * 0.03, semi(r, n), 0.026, panned(ctx, dry, -0.6 + i * 0.2)));
  const beat = 0.26;
  const tune = [7, 11, 14, 18, 16, 14, 19, 18, 14, 11, 14, 12];
  tune.forEach((n, i) => musicBox(ctx, hit + 0.35 + i * beat, semi(r, n), 0.06, panned(ctx, dry, i % 2 ? 0.25 : -0.25)));
  [0, 2, 0, 7].forEach((n, bar) => musicBox(ctx, hit + 0.35 + bar * 3 * beat, semi(r / 2, n), 0.05, dry));
  glassHarmonica(ctx, hit + 0.35, [semi(C, 2), semi(C, 6), semi(C, 9), semi(C, 14)], 1.7, 0.034, wet);
  const end = hit + 0.35 + tune.length * beat;
  glassHarmonica(ctx, hit + 0.35 + 6 * beat, [C, semi(C, 4), semi(C, 7), semi(C, 11), semi(C, 18)], 3.2, 0.03, wet);
  [0, 7, 12, 16, 19, 24].forEach((n, i) => musicBox(ctx, end + i * 0.07, semi(r, n), 0.032, panned(ctx, dry, -0.5 + i * 0.2)));
  for (let k = 0; k < 9; k++) windChime(ctx, end + 0.1 + k * 0.08 + Math.random() * 0.05, chimeSet[k % 5] * (k > 4 ? 2 : 1), 0.016, panned(ctx, wet, (Math.random() * 2 - 1) * 0.9));
}

// 11단계 — 에메랄드와 금: 왕실 팡파르. 군악대 북이 행진 박을 치며 다가오고, 심벌 · 큰북과 함께 트럼펫 둘이 "따따따 따—"를 부른 뒤 행진하는
// 선율(도 · 미 · 솔 · 높은 솔)로 이어진다. 호른이 화음을 받치고 스네어가 행진 박을 치다, 마지막 큰 화음에 금화가 쏟아진다(약 5초).
function playEaRoyal(ctx, t, root) {
  const dry = createVoice(ctx, { send: 0.25 });
  const wet = createVoice(ctx, { send: 0.55 });
  dry.gain.value = FANFARE_DRY;
  wet.gain.value = FANFARE_WET;
  const C = root / 4;
  [1, 0.55, 0.7, 0.55, 1, 0.6, 0.8, 1.1].forEach((a, i) => snareHit(ctx, t + i * 0.125, 0.06 + 0.06 * a * (0.5 + i / 14), dry));
  bassDrum(ctx, t, 0.2, dry);
  bassDrum(ctx, t + 0.5, 0.24, dry);
  trumpet(ctx, t + 0.75, semi(C, -5), 0.1, 0.03, panned(ctx, wet, -0.25)); // 올림박 "따-"
  trumpet(ctx, t + 0.875, semi(C, -5), 0.1, 0.034, panned(ctx, wet, -0.25));
  const hit = t + 1.0;
  cymbalCrash(ctx, hit, 0.12, wet);
  bassDrum(ctx, hit, 0.3, dry);
  const lead = [[0, 7, 0.12], [0.14, 7, 0.12], [0.28, 7, 0.12], [0.42, 12, 0.5], [0.98, 16, 0.19], [1.2, 12, 0.19], [1.42, 7, 0.19], [1.64, 19, 1.5]];
  const second = [4, 4, 4, 7, 12, 7, 4, 16];
  lead.forEach(([d, n, len], i) => {
    trumpet(ctx, hit + d, semi(C, n), len, 0.05, panned(ctx, wet, -0.25));
    trumpet(ctx, hit + d, semi(C, second[i]), len, 0.034, panned(ctx, wet, 0.3));
  });
  brassChord(ctx, hit, [C / 2, semi(C / 2, 4), semi(C / 2, 7)], 0.9, 0.03, wet); // 호른 I
  brassChord(ctx, hit + 0.98, [semi(C / 2, 5), semi(C / 2, 9), C], 0.42, 0.03, wet); // IV
  brassChord(ctx, hit + 1.42, [semi(C / 2, 7), semi(C / 2, 11), semi(C, 2)], 0.2, 0.03, wet); // V
  for (const d of [0.98, 1.09, 1.2, 1.31, 1.42, 1.53]) snareHit(ctx, hit + d, 0.11, dry);
  for (const d of [0.42, 0.98, 1.42]) bassDrum(ctx, hit + d, 0.22, dry);
  const fin = hit + 1.64;
  brassChord(ctx, fin, [C / 2, semi(C / 2, 7), C, semi(C, 4), semi(C, 7), C * 2], 2.4, 0.06, wet);
  bassDrum(ctx, fin, 0.34, dry);
  cymbalCrash(ctx, fin, 0.1, wet);
  coinShower(ctx, fin + 0.1, 80, 2.4, wet);
}

// 12단계 — 자수정 은하: 신시사이저. 점점 빨라지는 신스 펄스 위로 레이저가 세 번 쏘이고, 필터가 열리는 슈퍼소가 차오른다. 808 킥과 함께 터지면
// 박마다 출렁이는 화음 위로 16분음 아르페지오가 좌우로 메아리치며(핑퐁) 리디안 → bVI → 리디안으로 돈다. 끝은 워프로 빠져나간다(약 5.5초).
function playEaCosmos(ctx, t, root) {
  const dry = createVoice(ctx, { send: 0.2 });
  const wet = createVoice(ctx, { send: 0.55 });
  dry.gain.value = SYNTH_DRY;
  wet.gain.value = SYNTH_WET;
  const C = root / 4;
  for (let at = 0, gap = 0.16; at < 1.35; at += gap, gap = Math.max(0.045, gap * 0.86)) synthPluck(ctx, t + at, semi(C / 2, at > 0.9 ? 7 : 0), 0.03, dry, 0.2 + at * 0.5);
  for (const [i, at] of [0, 0.6, 1.0].entries()) {
    laserZap(ctx, t + at, 0.035, panned(ctx, wet, i % 2 ? 0.6 : -0.6), 3200 - i * 400, 140);
    laserZap(ctx, t + at + 0.16, 0.015, panned(ctx, wet, i % 2 ? -0.6 : 0.6), 3200 - i * 400, 140);
  }
  supersaw(ctx, t + 0.2, [C / 2, semi(C / 2, 7), semi(C, 4)], 1.2, 0.03, wet, { from: 200, to: 7000 });
  const hit = t + 1.4;
  const beat = 0.32;
  for (let b = 0; b < 10; b++) kick808(ctx, hit + b * beat, b === 0 ? 0.24 : 0.14, dry);
  for (let b = 0; b < 10; b++) noiseClick(ctx, hit + b * beat + beat / 2, { duration: 0.04, filterType: "highpass", freq: 8000, q: 0.7, peak: 0.05, dest: panned(ctx, dry, 0.4) });
  const chords = [[0, 4, 7, 11, 14, 18], [-4, 0, 3, 7, 10, 14], [0, 4, 7, 11, 14, 18]];
  const shape = [0, 1, 2, 3, 4, 5, 4, 3, 2, 3, 4, 5, 4, 3, 2, 1];
  chords.forEach((ch, c) => {
    const at = hit + c * 16 * (beat / 4);
    supersaw(ctx, at, ch.slice(0, 4).map((n) => semi(C / 2, n)), 16 * (beat / 4) + (c === 2 ? 1.2 : 0.05), 0.026, wet, { from: 900, to: 4200, pump: beat });
    shape.forEach((k, i) => {
      const f = semi(C, ch[k] + (c === 2 ? 12 : 0));
      const when = at + i * (beat / 4);
      synthPluck(ctx, when, f, 0.05, panned(ctx, dry, i % 2 ? 0.5 : -0.5), 0.6 + 0.4 * (i / 15));
      synthPluck(ctx, when + beat * 0.75, f, 0.018, panned(ctx, wet, i % 2 ? -0.7 : 0.7), 0.4); // 핑퐁 메아리
    });
  });
  const out = hit + 3 * 16 * (beat / 4);
  tone(ctx, out, { type: "sawtooth", from: 1800, to: 50, duration: 1.1, peak: 0.03, dest: wet }); // 워프로 빠져나간다
  laserZap(ctx, out + 0.1, 0.025, panned(ctx, wet, 0.6), 4200, 300);
  laserZap(ctx, out + 0.3, 0.015, panned(ctx, wet, -0.6), 4200, 300);
}

// 13단계 — 태양의 왕관: 징 · 큰북 · 성가대. 큰북이 "둥둥둥" 몰아치고 낮은 성가대가 웅얼거리며 거꾸로 감기는 징 소리가 차오르다가,
// 거대한 징과 큰북이 함께 터진다. 성가대가 "아—"로 I → bVII → IV → I(믹솔리디안 찬가)를 부르고 화음마다 큰북이 짚는다. 현이 끓듯
// 떨고, 마지막에 작은 징 하나와 태양의 낮은 울림이 길게 남는다(약 7초).
function playEaSolar(ctx, t, root) {
  const dry = createVoice(ctx, { send: 0.3 });
  const wet = createVoice(ctx, { send: 0.7 });
  dry.gain.value = SOLAR_DRY;
  wet.gain.value = SOLAR_WET;
  const C = root / 4;
  [[0, 0.9], [0.13, 1], [0.26, 1.12], [0.8, 0.85], [1.2, 0.8]].forEach(([at, p]) => taiko(ctx, t + at, at >= 0.8 ? 0.34 : 0.24, dry, p));
  choir(ctx, t + 0.35, [C / 4, C / 2, semi(C / 2, 7)], 1.4, 0.03, wet);
  gongSwell(ctx, t + 0.4, 1.2, 62, 0.07, wet); // 거꾸로 감기는 징
  const hit = t + 1.6;
  gong(ctx, hit, 62, 0.16, wet, 6.5);
  taiko(ctx, hit, 0.4, dry, 0.8);
  taiko(ctx, hit + 0.18, 0.3, dry, 0.95);
  subDrop(ctx, hit, 0.24, dry, 90, 24, 2.4);
  const R = C / 2;
  [[0, 0, 0.85], [0.85, -2, 0.85], [1.7, 5, 0.75], [2.45, 0, 3.8]].forEach(([d, k, len], i) => {
    const r = semi(R, k);
    const at = hit + d;
    const last = i === 3;
    choir(ctx, at, [r / 2, r, semi(r, 4), semi(r, 7), r * 2, semi(r * 2, 4)], len + 0.25, last ? 0.065 : 0.055, wet);
    stringsTremolo(ctx, at, [r * 2, semi(r * 2, 7), r * 4], len + 0.2, last ? 0.02 : 0.014, wet);
    if (i) taiko(ctx, at, 0.32, dry, 0.9 + i * 0.04);
    if (!last) for (const b of [0.42, 0.63]) taiko(ctx, at + b, 0.17, dry, 1.1);
  });
  const fin = hit + 2.45;
  gong(ctx, fin, 93, 0.08, wet, 4.5);
  tone(ctx, fin, { type: "sine", from: C / 8, to: C / 8 * 0.97, duration: 3.6, peak: 0.22, dest: dry }); // 태양의 낮은 울림
  stringsTremolo(ctx, fin + 0.6, [semi(C * 4, 4), semi(C * 4, 7), C * 8], 3, 0.008, wet, 16); // 태양빛 — 아주 높은 현이 반짝이며 떤다
}

// ── 14 · 15단계 소리(사용자 확정 — 15단계까지, "14랑 15 너무 소리 비슷함, 그리고 더 고퀄하고 세련되게") ──────────────────────────
// 둘은 악기부터 다르다. 14 심연의 사파이어는 **깊은 물속** — 수중 음파 · 고래의 노래 · 거품 · 유리 하모니카, 단조에서 장조로 떠오른다.
// 15 천상의 다이아몬드는 **하늘의 관현악** — 수정 종 · 하프 · 금관 · 현 · 심벌, 처음부터 끝까지 밝은 장조로 행진한다.

// 깊은 물의 일렁임 — 갈색 잡음을 낮게 거르고, 그 높이가 밀려왔다 빠지며 소리도 함께 부풀었다 가라앉는다.
function oceanSwell(ctx, when, dur, peak, dest, top = 800) {
  const length = Math.ceil(ctx.sampleRate * dur);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < length; i++) {
    last = last * 0.985 + (Math.random() * 2 - 1) * 0.015;
    data[i] = last * 9;
  }
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const lp = ctx.createBiquadFilter();
  lp.type = "lowpass";
  lp.Q.value = 1.1;
  lp.frequency.setValueAtTime(90, when);
  lp.frequency.exponentialRampToValueAtTime(top, when + dur * 0.72);
  lp.frequency.exponentialRampToValueAtTime(140, when + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, when);
  g.gain.exponentialRampToValueAtTime(peak, when + dur * 0.72);
  g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
  src.connect(lp).connect(g).connect(dest);
  src.start(when);
  src.stop(when + dur + 0.02);
}

// 수중 음파(핑) — 맑은 사인이 살짝 내려앉으며 길게 울리고, 먼 벽에 부딪혀 좌우로 작게 되돌아온다.
function sonarPing(ctx, when, freq, peak, dest, echoes = 3) {
  for (let i = 0; i <= echoes; i++) {
    const at = when + i * 0.34;
    const p = peak * Math.pow(0.4, i);
    const d = i ? panned(ctx, dest, i % 2 ? 0.75 : -0.75) : dest;
    tone(ctx, at, { type: "sine", from: freq, to: freq * 0.985, duration: 1.5 - i * 0.25, peak: p, dest: d });
    tone(ctx, at, { type: "sine", from: freq * 2.006, duration: 0.45, peak: p * 0.16, dest: d });
  }
}

// 고래의 노래 — 사인과 삼각파가 천천히 부풀며 미끄러져 오르내리고, 길게 끌수록 떨림(비브라토)이 깊어진다. path는 [시간 비율, 높이]들.
function whaleSong(ctx, when, path, dur, peak, dest) {
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, when);
  g.gain.linearRampToValueAtTime(peak, when + dur * 0.3);
  g.gain.setValueAtTime(peak, when + dur * 0.68);
  g.gain.linearRampToValueAtTime(0.0001, when + dur);
  const lp = ctx.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.value = 1500;
  lp.connect(g).connect(dest);
  const vib = ctx.createOscillator();
  vib.frequency.value = 5;
  vib.start(when);
  vib.stop(when + dur + 0.05);
  for (const [type, amp] of [["sine", 1], ["triangle", 0.3]]) {
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(path[0][1], when);
    for (const [k, f] of path.slice(1)) osc.frequency.exponentialRampToValueAtTime(f, when + dur * k);
    const depth = ctx.createGain();
    depth.gain.setValueAtTime(0, when);
    depth.gain.linearRampToValueAtTime(path[0][1] * 0.014, when + dur * 0.6);
    vib.connect(depth).connect(osc.frequency);
    const a = ctx.createGain();
    a.gain.value = amp;
    osc.connect(a).connect(lp);
    osc.start(when);
    osc.stop(when + dur + 0.05);
  }
}

// 거품 — 작은 사인이 아주 빠르게 위로 튄다("뽁"). count개를 span초에 걸쳐 점점 촘촘하게 띄운다.
function bubbles(ctx, when, count, span, peak, dest, low = 500, high = 1800) {
  for (let i = 0; i < count; i++) {
    const at = when + Math.pow(i / count, 0.8) * span + Math.random() * 0.03;
    const f = low + Math.random() * (high - low);
    tone(ctx, at, {
      type: "sine", from: f, to: f * (1.7 + Math.random() * 0.7), duration: 0.045 + Math.random() * 0.04,
      peak: peak * (0.55 + Math.random() * 0.45), dest: panned(ctx, dest, Math.random() * 1.6 - 0.8),
    });
  }
}

// 팀파니 한 방 — 낮은 사인이 조금 높게 시작해 제 음으로 내려앉고, 가죽을 치는 둔탁한 잡음을 얹는다.
function timpaniHit(ctx, when, freq, peak, dest) {
  tone(ctx, when, { type: "sine", from: freq * 1.18, to: freq, duration: 1.1, peak, dest });
  tone(ctx, when, { type: "sine", from: freq * 2.01, duration: 0.5, peak: peak * 0.25, dest });
  noiseClick(ctx, when, { duration: 0.12, filterType: "lowpass", freq: 900, q: 0.8, peak: peak * 0.6, dest });
}

// 14단계 — 심연의 사파이어: 깊은 물속. 물이 밀려오며 수중 음파가 세 번 울리고(점점 높게), 멀리서 고래가 부르고 거품이 오르다가,
// 물속의 둔중한 "둥"과 함께 바닥이 꺼지고 사파이어의 맑은 종이 메아리친다. 유리 하모니카가 i(add9) → bVI(maj7)로 어둡게 출렁이고
// 고래 둘이 크게 부르다가, 마지막에 같은 으뜸음의 **장조**(피카르디 3도)로 풀리며 빛 방울이 떠오른다 — 심연에서 빛으로(약 6.5초).
function playEaAbyss(ctx, t, root) {
  const dry = createVoice(ctx, { send: 0.35 });
  const wet = createVoice(ctx, { send: 0.85 });
  dry.gain.value = ABYSS_DRY;
  wet.gain.value = ABYSS_WET;
  const C = root / 8; // 가운데 도
  oceanSwell(ctx, t, 1.75, 0.2, dry, 900);
  [0, 0.55, 1.1].forEach((at, i) => sonarPing(ctx, t + at, semi(C * 4, [0, 3, 7][i]), 0.05 + i * 0.012, wet));
  whaleSong(ctx, t + 0.15, [[0, semi(C / 2, 7)], [0.45, semi(C / 2, 12)], [1, semi(C / 2, 10)]], 1.45, 0.03, wet);
  tone(ctx, t + 0.2, { type: "sine", from: 32, to: 64, duration: 1.4, peak: 0.12, dest: dry }); // 아래에서 차오르는 낮음
  bubbles(ctx, t + 0.8, 18, 0.8, 0.018, wet);
  const hit = t + 1.6;
  impactBoom(ctx, hit, 0.3, dry);
  subDrop(ctx, hit, 0.24, dry, 120, 22, 2.6);
  noiseClick(ctx, hit, { duration: 0.9, filterType: "lowpass", freq: 380, q: 0.7, peak: 0.22, dest: dry }); // 물이 밀려나는 "훅"
  echoBell(ctx, hit + 0.02, semi(C * 8, 7), 0.05, wet, 4, 0.26, 0.75);
  bubbles(ctx, hit + 0.05, 30, 1.3, 0.022, wet, 600, 2600);
  const R = C / 2;
  [[0, [0, 3, 7, 10, 14], 1.45], [1.4, [-4, 0, 3, 7, 11], 1.45], [2.8, [0, 4, 7, 11, 14], 3.4]].forEach(([d, ch, len], i) => {
    const at = hit + d;
    glassHarmonica(ctx, at, ch.map((n) => semi(R * 2, n)), len + 0.2, 0.02 + i * 0.004, wet);
    widePad(ctx, at, ch.slice(0, 4).map((n) => semi(R, n)), len + 0.3, 0.018 + i * 0.004, wet);
    tone(ctx, at, { type: "sine", from: semi(R / 2, ch[0]), duration: len + 0.6, peak: 0.11, dest: dry }); // 밑음
    if (i) sonarPing(ctx, at, semi(C * 4, i === 2 ? 4 : 3), 0.04, wet, 2);
  });
  whaleSong(ctx, hit + 0.3, [[0, semi(R, 7)], [0.3, semi(R, 12)], [0.6, semi(R, 15)], [1, semi(R, 14)]], 2.6, 0.036, wet);
  whaleSong(ctx, hit + 0.45, [[0, R], [0.4, semi(R, 7)], [1, semi(R, 3)]], 2.2, 0.022, panned(ctx, wet, 0.5));
  const fin = hit + 2.8;
  echoBell(ctx, fin, semi(C * 8, 4), 0.045, wet, 4, 0.3, 0.8);
  sparkle(ctx, fin + 0.1, 26, 2.4, 0.024, wet);
  bubbles(ctx, fin, 20, 2.2, 0.014, wet, 900, 3200);
}

// 15단계 — 천상의 다이아몬드: 하늘의 관현악. 수정 종과 하프가 리디안 음계를 한 음씩 짚으며 오르고(점점 빨라진다) 넓은 화음 · 현의
// 떨림 · 바람 · 팀파니가 차오르다가, 심벌과 함께 금관이 장조로 열리고 다이아몬드의 "팅"이 세 겹으로 울리며 하프가 쓸어 오른다. 이어
// I → III(장조 — 반음계 3도로 하늘이 열리는 느낌) → IV → I로 행진하고(화음마다 팀파니 · 하프 아르페지오), 끝은 높은 유리 화음과 별가루,
// 멀리 메아리치는 종 하나(약 7.5초).
function playEaCelestial(ctx, t, root) {
  const dry = createVoice(ctx, { send: 0.3 });
  const wet = createVoice(ctx, { send: 0.75 });
  dry.gain.value = CELESTIAL_DRY;
  wet.gain.value = CELESTIAL_WET;
  const C = root / 8; // 으뜸음(레)
  const lyd = [0, 2, 4, 6, 7, 9, 11, 12];
  [0, 0.3, 0.6, 0.9, 1.2, 1.4, 1.6, 1.8].forEach((at, i) => {
    const f = semi(C * 2, lyd[i]);
    glassBell(ctx, t + at, f * 2, 0.034 + i * 0.003, panned(ctx, wet, i % 2 ? 0.55 : -0.55), 1.6);
    harpPluck(ctx, t + at, f, 0.036, panned(ctx, wet, i % 2 ? -0.4 : 0.4));
  });
  widePad(ctx, t + 0.2, [C, semi(C, 4), semi(C, 7), semi(C, 11), semi(C * 2, 6)], 2.0, 0.024, wet); // maj7#11 — 리디안의 빛
  stringsTremolo(ctx, t + 0.9, [semi(C * 2, 7), C * 4, semi(C * 4, 4)], 1.3, 0.008, wet, 14);
  whooshUp(ctx, t + 0.6, 1.5, 0.045, wet);
  timpaniRoll(ctx, t + 1.25, 0.85, C / 4, 0.16, dry);
  sparkle(ctx, t + 1.2, 30, 0.9, 0.022, wet);
  const hit = t + 2.1;
  cymbalCrash(ctx, hit, 0.11, wet);
  impactBoom(ctx, hit, 0.26, dry);
  subDrop(ctx, hit, 0.14, dry, 90, 30, 1.6);
  [C * 8, semi(C * 8, 7), semi(C * 16, 4)].forEach((f, i) => glassBell(ctx, hit + i * 0.05, f, 0.045, panned(ctx, wet, -0.5 + i * 0.5), 2.4));
  for (let i = 0; i < 16; i++) {
    harpPluck(ctx, hit + i * 0.018, semi(C, [0, 4, 7, 11, 14][i % 5] + 12 * Math.floor(i / 5)), 0.03, panned(ctx, wet, -0.8 + i * 0.1));
  }
  [[0, [0, 4, 7]], [0.9, [4, 8, 11]], [1.8, [5, 9, 12]], [2.7, [0, 4, 7]]].forEach(([d, ch], i) => {
    const at = hit + d;
    const last = i === 3;
    const len = last ? 3.4 : 0.95;
    brassChord(ctx, at, [semi(C / 2, ch[0]), ...ch.map((n) => semi(C, n)), semi(C * 2, ch[1])], len, last ? 0.066 : 0.054, wet);
    stringsTremolo(ctx, at, ch.map((n) => semi(C * 2, n)), len + 0.1, last ? 0.013 : 0.009, wet, 12);
    if (i) timpaniHit(ctx, at, semi(C / 4, ch[0]), last ? 0.24 : 0.17, dry);
    const arp = [0, 1, 2, 3, 4, 5].map((k) => semi(C * 2, ch[k % 3] + 12 * Math.floor(k / 3)));
    arp.forEach((f, k) => harpPluck(ctx, at + 0.08 + k * 0.11, f, 0.026, panned(ctx, wet, -0.6 + k * 0.24)));
  });
  const fin = hit + 2.7;
  glassHarmonica(ctx, fin + 0.2, [C * 4, semi(C * 4, 4), semi(C * 4, 7), semi(C * 8, 2)], 3.2, 0.018, wet);
  cymbalCrash(ctx, fin, 0.06, wet);
  sparkle(ctx, fin + 0.15, 40, 3, 0.024, wet);
  echoBell(ctx, fin + 1.2, C * 16, 0.03, wet, 4, 0.32, 0.8);
}

// 단계 사이 소리 크기 — 오프라인으로 구워 보고 맞춘 값(위 다섯 소리의 평균 · 가장 큰 순간이 예전과 같게, 8단계보다 조금 크고 넘치지 않게).
const ORGAN_DRY = 1.68, ORGAN_WET = 1.68;
const BOX_DRY = 2.5, BOX_WET = 2.5;
const FANFARE_DRY = 1.55, FANFARE_WET = 1.55;
const SYNTH_DRY = 2.2, SYNTH_WET = 2.2;
const SOLAR_DRY = 1, SOLAR_WET = 1;
const ABYSS_DRY = 1.5, ABYSS_WET = 1.5;
const CELESTIAL_DRY = 1.4, CELESTIAL_WET = 1.4;

// 7단계 — 3%의 순간. 길고 무겁다(약 3.5초).
function playEaJackpot(ctx, t, root) {
  const dry = createVoice(ctx, { send: 0.22 });
  const wet = createVoice(ctx, { send: 0.55 });
  dry.gain.value = 0.85;
  wet.gain.value = 1.0;
  cockClack(ctx, t, dry, 1.15);
  cockClack(ctx, t + 0.12, dry, 0.9);
  suckIn(ctx, t + 0.12, 0.55, 0.1, wet, 220, 9000);
  const hit = t + 0.67;
  impactBoom(ctx, hit, 0.3, dry);
  timpaniRoll(ctx, hit - 0.45, 0.45, 65.4, 0.18, dry);
  const C = root / 4; // 낮은 으뜸음
  const chord = (r) => [r, r * 1.5, r * 2, r * 2.52, r * 3, r * 4];
  brassChord(ctx, hit, chord(C * Math.pow(2, -4 / 12)), 0.24, 0.06, wet); // bVI
  brassChord(ctx, hit + 0.25, chord(C * Math.pow(2, -2 / 12)), 0.24, 0.065, wet); // bVII
  brassChord(ctx, hit + 0.5, chord(C), 2.2, 0.08, wet); // I
  tone(ctx, hit + 0.5, { type: "sine", from: C, to: C * 0.92, duration: 1.4, peak: 0.26, dest: dry });
  widePad(ctx, hit + 0.5, [C * 2, C * 2.52, C * 3, C * 3.78, C * 4.49], 2.6, 0.03, wet); // 성가대처럼 넓게
  [4, 6, 8].forEach((m, i) => glassBell(ctx, hit + 0.52 + i * 0.09, C * m * 2, 0.04, panned(ctx, wet, -0.4 + i * 0.4), 2.0, 2.76));
  const run = [0, 4, 7, 11, 12, 16, 19, 23, 24];
  run.forEach((semi, i) => glassBell(ctx, hit + 0.7 + i * 0.06, root * 2 * Math.pow(2, semi / 12), 0.03, panned(ctx, wet, 0.8 - i * 0.2), 1.1, 4.1));
  coinShower(ctx, hit + 0.55, 40, 1.8, wet);
  sparkle(ctx, hit + 0.5, 40, 2.6, 0.035, wet);
}

// 8단계 — 7단계에서 1%, 처음부터 따지면 약 0.00003%의 순간(사용자 확정 — "7단계에서 8단계는 1%"). 7단계의
// 팡파르를 한 번 더 키운다: 세 번 맞물리는 쇳소리, 더 긴 숨, 두 번의 충격, 금관 bVI → bVII → I 뒤에 **온음 위로
// 조를 올려** 한 번 더 I, 성가대처럼 넓은 화음, 위아래로 쏟아지는 종소리, 오래 남는 별가루(약 5초).
function playEaUltimate(ctx, t, root) {
  const dry = createVoice(ctx, { send: 0.22 });
  const wet = createVoice(ctx, { send: 0.6 });
  dry.gain.value = 0.85;
  wet.gain.value = 1.0;
  cockClack(ctx, t, dry, 1.2);
  cockClack(ctx, t + 0.11, dry, 0.95);
  cockClack(ctx, t + 0.22, dry, 1.1);
  suckIn(ctx, t + 0.22, 0.75, 0.11, wet, 160, 10000);
  const hit = t + 0.97;
  impactBoom(ctx, hit, 0.34, dry);
  impactBoom(ctx, hit + 0.5, 0.22, dry);
  timpaniRoll(ctx, hit - 0.6, 0.6, 65.4, 0.2, dry);
  const C = root / 4;
  const chord = (r) => [r, r * 1.5, r * 2, r * 2.52, r * 3, r * 4];
  brassChord(ctx, hit, chord(C * Math.pow(2, -4 / 12)), 0.24, 0.06, wet); // bVI
  brassChord(ctx, hit + 0.25, chord(C * Math.pow(2, -2 / 12)), 0.24, 0.065, wet); // bVII
  brassChord(ctx, hit + 0.5, chord(C), 0.7, 0.075, wet); // I
  const up = C * Math.pow(2, 2 / 12); // 온음 위로 조 바꿈
  brassChord(ctx, hit + 1.2, chord(up), 2.6, 0.085, wet);
  tone(ctx, hit + 1.2, { type: "sine", from: up, to: up * 0.93, duration: 1.8, peak: 0.28, dest: dry });
  widePad(ctx, hit + 0.5, [C * 2, C * 2.52, C * 3, C * 3.78, C * 4.49], 1.2, 0.03, wet);
  widePad(ctx, hit + 1.2, [up * 2, up * 2.52, up * 3, up * 3.78, up * 4.49, up * 6], 3.2, 0.034, wet);
  [4, 6, 8, 12].forEach((m, i) => glassBell(ctx, hit + 1.22 + i * 0.08, up * m * 2, 0.04, panned(ctx, wet, -0.6 + i * 0.4), 2.4, 2.76));
  const run = [0, 4, 7, 11, 12, 16, 19, 23, 24, 28, 31];
  run.forEach((semi, i) => glassBell(ctx, hit + 0.55 + i * 0.05, root * 2 * Math.pow(2, semi / 12), 0.03, panned(ctx, wet, 0.9 - i * 0.18), 1.1, 4.1));
  run.forEach((semi, i) => glassBell(ctx, hit + 1.4 + i * 0.06, up * 8 * Math.pow(2, -semi / 12), 0.026, panned(ctx, wet, -0.9 + i * 0.18), 1.3, 4.1));
  coinShower(ctx, hit + 0.55, 70, 2.6, wet);
  sparkle(ctx, hit + 0.5, 70, 3.8, 0.036, wet);
}

// 보호권이 막았을 때 — 금이 가는 소리가 "쨍" 하고 시작하다가 방패가 "탕" 받아 내고, 지켜 냈다는 두 음이 오른다.
// 깨짐(아래)과 같은 균열로 시작해야 "깨질 뻔했다"가 들리고, 끝은 밝아야 안도가 든다. 높은 단계를 지킬수록 조금 크다.
export function playEaProtected(fromStage = 1) {
  const ctx = readyContext();
  if (!ctx) return;
  const t = ctx.currentTime + 0.01;
  const k = Math.max(0, Math.min(7, fromStage)) / 7;
  const d = createVoice(ctx, { send: 0.4 + k * 0.1 });
  d.gain.value = 1.25 + k * 0.3;
  noiseClick(ctx, t, { duration: 0.05, filterType: "highpass", freq: 3000, q: 0.6, peak: 0.16, dest: d }); // 금 가는 첫소리
  tone(ctx, t, { type: "triangle", from: 3400, to: 2600, duration: 0.05, peak: 0.03, dest: d });
  const block = t + 0.07;
  impactBoom(ctx, block, 0.16 + k * 0.06, d); // 방패가 받아 낸다
  glassBell(ctx, block, 520, 0.05, panned(ctx, d, -0.2), 0.9, 2.76); // 쇠 방패의 울림
  glassBell(ctx, block + 0.004, 1310, 0.03, panned(ctx, d, 0.2), 0.7, 3.1);
  const root = EA_ROOTS[Math.max(1, Math.min(EA_TOP, fromStage))];
  tone(ctx, block + 0.16, { type: "sine", from: root * 2, to: root * 2, duration: 0.18, peak: 0.07, dest: d });
  tone(ctx, block + 0.3, { type: "sine", from: root * 3, to: root * 3, duration: 0.42, peak: 0.08, dest: d });
  sparkle(ctx, block + 0.3, 8, 0.6, 0.025, d);
}

// 깨짐 — fromStage: 깨지기 전 단계(0~7). 높을수록 크고 길다.
export function playEaBreak(fromStage = 0) {
  const ctx = readyContext();
  if (!ctx) return;
  const t = ctx.currentTime + 0.01;
  const k = Math.max(0, Math.min(7, fromStage)) / 7; // 0(가장 흔한 0단계 실패) … 1(7단계에서 깨짐)
  const dry = createVoice(ctx, { send: 0.3 + k * 0.15 });
  dry.gain.value = 1.2 + k * 0.4;
  // 균열 — 넓은 대역의 날카로운 "쨍"(하이패스 잡음 + 아주 짧은 금속 비명).
  noiseClick(ctx, t, { duration: 0.09 + k * 0.08, filterType: "highpass", freq: 2400, q: 0.6, peak: 0.28 + k * 0.12, dest: dry });
  noiseClick(ctx, t + 0.005, { duration: 0.05, filterType: "bandpass", freq: 5200, q: 3, peak: 0.16, dest: dry });
  tone(ctx, t, { type: "triangle", from: 3600, to: 1800, duration: 0.08, peak: 0.05, dest: dry });
  // 파편 — 음정 있는 작은 유리 조각들이 좌우로 흩어지며 떨어진다(앞에 몰렸다가 듬성해진다).
  const shards = Math.round(10 + k * 22);
  const span = 0.45 + k * 0.5;
  for (let i = 0; i < shards; i++) {
    const at = t + 0.02 + span * Math.pow(Math.random(), 1.7);
    const f = 1800 + Math.random() * 4200;
    const pan = (Math.random() * 2 - 1) * 0.9;
    const dest = panned(ctx, dry, pan);
    tone(ctx, at, { type: "sine", from: f, to: f * 0.97, duration: 0.05 + Math.random() * 0.09, peak: 0.022 + Math.random() * 0.03, dest });
    if (Math.random() < 0.4) noiseClick(ctx, at, { duration: 0.012, filterType: "highpass", freq: 6000, q: 0.8, peak: 0.05, dest });
  }
  // 무게 — 낮은 "쿵". 높은 단계일수록 깊다.
  tone(ctx, t + 0.01, { type: "sine", from: 120 - k * 30, to: 48, duration: 0.35 + k * 0.4, peak: 0.16 + k * 0.12, dest: dry });
  if (k > 0.5) impactBoom(ctx, t + 0.01, 0.1 + k * 0.08, dry);
  // 8단계 위에서 깨지면 — 잃은 게 클수록 무겁다: 깊은 충격 한 번 더, 파편이 더 많고 길게, 어둡게 가라앉는 낮은 불협화음.
  if (fromStage >= 8) {
    const x = (Math.min(13, fromStage) - 7) / 6; // 8단계 0.17 … 13단계 1
    impactBoom(ctx, t + 0.02, 0.14 + x * 0.12, dry);
    glassBurst(ctx, t + 0.03, Math.round(14 + x * 26), 0.6 + x * 0.6, 0.12 + x * 0.08, dry);
    widePad(ctx, t + 0.15, [HZ(-26), HZ(-25), HZ(-21), HZ(-19)], 1.0 + x * 1.0, 0.03 + x * 0.02, createVoice(ctx, { send: 0.6 }));
  }
  // 한숨 — 단2도로 내려앉는 두 음(E5 → D#5 → B4). 실패했다는 걸 음악적으로 짚는다.
  const sigh = createVoice(ctx, { send: 0.45 });
  sigh.gain.value = 0.9;
  tone(ctx, t + 0.22, { type: "triangle", from: HZ(7), to: HZ(6), duration: 0.28, peak: 0.05, dest: sigh });
  tone(ctx, t + 0.46, { type: "triangle", from: HZ(2), to: HZ(1.5), duration: 0.5 + k * 0.4, peak: 0.05, dest: sigh });
}

// 최종 결정 — 쇠 자물쇠가 "철컥" 맞물리고, 확인하는 두 음이 위로 올라가며 은은하게 반짝인다.
export function playEaFinalize() {
  const ctx = readyContext();
  if (!ctx) return;
  const t = ctx.currentTime + 0.01;
  const d = createVoice(ctx, { send: 0.4 });
  d.gain.value = 1.3;
  cockClack(ctx, t, d, 1.3);
  glassBell(ctx, t + 0.08, HZ(7), 0.05, panned(ctx, d, -0.2), 1.2); // E5
  glassBell(ctx, t + 0.2, HZ(14), 0.05, panned(ctx, d, 0.2), 1.6); // B5
  sparkle(ctx, t + 0.25, 8, 0.6, 0.026, d);
}

// ── 얼리액세스 강화 — 기 모으기(사용자 요청 — "얼리엑세스도 단계마다 더 연출 최대한 화려하게") ─────────────────────────────
// 강화를 누른 뒤 결과가 나오기 전까지 dur초. 성공 · 실패와 상관없이 똑같이 모으고(미리 들키지 않게), 노리는 단계(stage)가 높을수록
// 겹이 쌓인다: 숨이 빨려 들며 음이 올라가고(모든 단계 — 단계마다 반음씩 높다), 4단계부터 낮은 웅웅거림, 6단계부터 팀파니, 8단계부터
// 번개(ui.js가 같은 자리에 번개를 그린다 — eaBoltTimes), 10단계부터 넓은 화음, 12단계부터 심장 소리. 건너뛰면 돌려준 함수로 바로 끈다.
export const eaBoltTimes = (stage) => (stage >= 11 ? [0.3, 0.52, 0.72, 0.88] : stage >= 8 ? [0.38, 0.66, 0.86] : []);

export function playEaCharge(stage, dur) {
  const ctx = readyContext();
  if (!ctx) return () => {};
  const t = ctx.currentTime + 0.01;
  const d = createVoice(ctx, { send: 0.3 + stage * 0.015 });
  const k = stage / 13;
  suckIn(ctx, t, dur, 0.035 + k * 0.05, d, 350, 3000 + stage * 420);
  const root = 330 * Math.pow(2, stage / 12);
  tone(ctx, t, { type: "triangle", from: root, to: root * (1.5 + k * 0.5), duration: dur, peak: 0.012 + k * 0.012, dest: d });
  if (stage >= 4) chargeDrone(ctx, t, dur, 55, 90 + stage * 10, 0.025 + k * 0.03, d);
  if (stage >= 6) timpaniRoll(ctx, t + dur * 0.35, dur * 0.65, 65.4, 0.06 + k * 0.12, d);
  for (const f of eaBoltTimes(stage)) {
    noiseClick(ctx, t + dur * f, { duration: 0.16, filterType: "highpass", freq: 1800, q: 0.7, peak: 0.1, dest: d });
    tone(ctx, t + dur * f, { type: "sawtooth", from: 2600, to: 280, duration: 0.14, peak: 0.025, dest: d });
  }
  if (stage >= 10) widePad(ctx, t + dur * 0.25, [HZ(-17), HZ(-10), HZ(-5), HZ(-1)], dur * 0.8, 0.012 + (stage - 10) * 0.005, d);
  if (stage >= 12) {
    for (let b = 0; b < dur - 0.2; b += 0.55) {
      for (const o of [0, 0.2]) tone(ctx, t + b + o, { type: "sine", from: 70, to: 42, duration: 0.2, peak: 0.18, dest: d });
    }
  }
  return () => {
    const now = ctx.currentTime;
    d.gain.cancelScheduledValues(now);
    d.gain.setValueAtTime(d.gain.value, now);
    d.gain.linearRampToValueAtTime(0, now + 0.05);
  };
}

// ── 스킨 뽑기 연출(사용자 요청 — "스킨 뽑기 연출 최대한 화려하게, 특히 좋은 스킨 등급 떴을때") ────────────────────────────
// rank는 등급 순서(0 희귀 · 1 초희귀 · 2 영웅 · 3 신성 · 4 레전드 · 5 얼티밋). 좋은 등급이 숨어 있을수록 기를 오래 · 크게 모은다.

// 소환 — 가운데 마법진으로 빛이 빨려 드는 동안. 바람이 빨려 들고 낮은 웅웅거림이 끌어올려지며, 영웅부터는 팀파니가 구르고,
// 신성부터는 넓은 화음이 부풀고, 레전드부터는 번개가 두 번 친다. dur은 초 — 그 끝에 카드가 나온다.
export function playDrawCharge(rank, dur) {
  const ctx = readyContext();
  if (!ctx) return;
  const t = ctx.currentTime + 0.01;
  const d = createVoice(ctx, { send: 0.45 });
  suckIn(ctx, t, dur, 0.05 + rank * 0.012, d, 300, 6000 + rank * 700);
  chargeDrone(ctx, t, dur, 70, 140 + rank * 45, 0.035 + rank * 0.01, d);
  if (rank >= 2) timpaniRoll(ctx, t + dur * 0.45, dur * 0.55, 65.4, 0.1 + rank * 0.03, d);
  if (rank >= 3) widePad(ctx, t + dur * 0.3, [HZ(-9), HZ(-5), HZ(-2), HZ(3)], dur * 0.75 + 0.3, 0.018 + (rank - 3) * 0.008, d);
  if (rank >= 4) {
    for (const k of [0.68, 0.84]) {
      noiseClick(ctx, t + dur * k, { duration: 0.18, filterType: "highpass", freq: 1800, q: 0.7, peak: 0.12, dest: d });
      tone(ctx, t + dur * k, { type: "sawtooth", from: 2400, to: 300, duration: 0.16, peak: 0.03, dest: d });
    }
  }
}

// 영웅 이상 카드가 뒤집히기 직전의 멈춤 — 심장이 두 번 뛰고 북이 구르며 높은 유리 떨림이 올라간다.
export function playDrawSuspense(rank, dur) {
  const ctx = readyContext();
  if (!ctx) return;
  const t = ctx.currentTime + 0.01;
  const d = createVoice(ctx, { send: 0.35 });
  for (const k of [0, 0.26]) tone(ctx, t + k, { type: "sine", from: 70, to: 42, duration: 0.2, peak: 0.22, dest: d });
  timpaniRoll(ctx, t + 0.1, Math.max(0.2, dur - 0.1), 73.4, 0.1 + rank * 0.03, d);
  const n = Math.round(dur / 0.06);
  for (let i = 0; i < n; i++) tone(ctx, t + i * 0.06, { type: "sine", from: 1400 + i * (60 + rank * 25), duration: 0.05, peak: 0.012 + i * 0.002, dest: d });
}

// 흔한 카드 한 장이 넘어가는 소리 — 종이를 튕기는 짧은 "탁"과 작은 종(10회 뽑기에서 소리가 뭉개지지 않게 짧게).
export function playDrawFlick() {
  const ctx = readyContext();
  if (!ctx) return;
  const t = ctx.currentTime + 0.005;
  const d = createVoice(ctx, { send: 0.2 });
  noiseClick(ctx, t, { duration: 0.025, filterType: "bandpass", freq: 3200, q: 1.2, peak: 0.07, dest: d });
  tone(ctx, t + 0.01, { type: "sine", from: 1760, duration: 0.18, peak: 0.02, dest: d });
}

// 일일 스킨 상점에서 샀을 때(0. 설계/20. 일일 스킨 상점.md) — 동전 두 닢이 떨어지는 짤랑, 이어서 종소리가 아르페지오로 오른다.
// 등급이 높을수록 종이 더 높이 쌓이고(희귀 둘 → 레전드 여섯), 영웅부터 반짝임이 얹힌다.
const PURCHASE_STEPS = { rare: 2, superRare: 3, heroic: 4, divine: 5, legendary: 6 };
const PURCHASE_SCALE = [0, 4, 7, 12, 16, 19]; // C5에서 도 · 미 · 솔 · 도 · 미 · 솔

export function playShopPurchase(rarity = "rare") {
  const ctx = readyContext();
  if (!ctx) return;
  const t = ctx.currentTime + 0.01;
  const d = createVoice(ctx, { send: 0.35 });
  d.gain.value = 1.2;
  for (const [dt, freq, pan] of [[0, 2093, -0.25], [0.07, 2637, 0.25]]) {
    glassBell(ctx, t + dt, freq, 0.035, panned(ctx, d, pan), 0.35, 2.76);
    noiseClick(ctx, t + dt, { duration: 0.02, filterType: "highpass", freq: 5200, q: 0.8, peak: 0.05, dest: d });
  }
  const steps = PURCHASE_STEPS[rarity] ?? 2;
  for (let i = 0; i < steps; i++) {
    glassBell(ctx, t + 0.16 + i * 0.075, HZ(3 + PURCHASE_SCALE[i]), 0.045, panned(ctx, d, -0.3 + i * 0.12), 1.0 + i * 0.15);
  }
  if (steps >= 4) sparkle(ctx, t + 0.3, 6 + steps * 2, 0.7, 0.022, d);
}

// 업적 달성(0. 설계/21. 업적과 칭호.md) — 낮은 북 한 번에 종소리 화음이 위로 펼쳐진다. 단계가 높을수록 화음이 높이 쌓이고(1단계 셋
// → 5단계 일곱), 칭호가 함께 열리면 마지막에 반짝임과 한 옥타브 위 종이 한 번 더 울린다. 구매음(위)과 겹치지 않게 장조 화음을
// 한꺼번에가 아니라 빠르게 펼친다.
const ACH_SCALE = [0, 7, 12, 16, 19, 24, 28]; // G4에서 솔 · 레 · 솔 · 시 · 레 · 솔 · 시
export function playAchievement(tier = 1, withTitle = false) {
  const ctx = readyContext();
  if (!ctx) return;
  const t = ctx.currentTime + 0.01;
  const d = createVoice(ctx, { send: 0.45 });
  d.gain.value = 1.15;
  tone(ctx, t, { type: "sine", from: 150, to: 70, duration: 0.28, peak: 0.12, dest: d });
  noiseClick(ctx, t, { duration: 0.05, filterType: "lowpass", freq: 900, q: 0.8, peak: 0.08, dest: d });
  const steps = Math.min(ACH_SCALE.length, 2 + Math.max(1, tier));
  for (let i = 0; i < steps; i++) {
    glassBell(ctx, t + 0.08 + i * 0.055, HZ(-2 + ACH_SCALE[i]), 0.04, panned(ctx, d, -0.35 + (i / Math.max(1, steps - 1)) * 0.7), 1.3 + i * 0.1);
  }
  if (withTitle) {
    const at = t + 0.12 + steps * 0.055;
    glassBell(ctx, at, HZ(22), 0.035, d, 1.8);
    glassBell(ctx, at + 0.02, HZ(26), 0.025, d, 1.8);
    sparkle(ctx, at, 16, 0.9, 0.024, d);
  }
}

// 오늘의 상점 다시 뽑기 — 바람이 한 번 쓸고 지나가며, 카드 넷이 차례로 뒤집히는 때(style.css의 .dailyCard.fresh — 0.08초 간격)에
// 맞춰 카드 넘기는 소리가 네 번 난다. 마지막에 작은 종 하나.
export function playShopReroll() {
  const ctx = readyContext();
  if (!ctx) return;
  const t = ctx.currentTime + 0.01;
  const d = createVoice(ctx, { send: 0.3 });
  d.gain.value = 1.2;
  noiseClick(ctx, t, { duration: 0.32, filterType: "bandpass", freq: 1400, q: 0.7, peak: 0.08, dest: d });
  tone(ctx, t, { type: "sine", from: 380, to: 900, duration: 0.3, peak: 0.025, dest: d });
  for (let i = 0; i < 4; i++) {
    const at = t + 0.12 + i * 0.08;
    const p = panned(ctx, d, -0.45 + i * 0.3);
    noiseClick(ctx, at, { duration: 0.03, filterType: "bandpass", freq: 3000 + i * 250, q: 1.3, peak: 0.12, dest: p });
    tone(ctx, at, { type: "triangle", from: 1500 + i * 120, to: 1100 + i * 120, duration: 0.05, peak: 0.014, dest: p });
  }
  glassBell(ctx, t + 0.5, HZ(15), 0.03, d, 0.8); // C6
}

// 좋은 등급의 당첨음 — 룰렛의 당첨음(영웅 보석 폭포 · 신성 베일 · 레전드 팡파르 · 얼티밋 별)에, 신성부터는 바닥을 울리는 충격과
// 합창처럼 넓은 화음을 한 겹 더 얹는다.
export function playDrawJackpot(rank) {
  const ctx = readyContext();
  if (!ctx) return;
  const t = ctx.currentTime + 0.01;
  const d = createVoice(ctx, { send: 0.5 });
  impactBoom(ctx, t, 0.16 + (rank - 3) * 0.06, d);
  widePad(ctx, t + 0.05, rank >= 5 ? [HZ(-17), HZ(-10), HZ(-5), HZ(2), HZ(7)] : rank >= 4 ? [HZ(-21), HZ(-14), HZ(-9), HZ(-5), HZ(0)] : [HZ(-7), HZ(-3), HZ(0), HZ(4)], 2.6, 0.03, d);
  sparkle(ctx, t + 0.2, 20 + rank * 6, 1.8, 0.03, d);
}
