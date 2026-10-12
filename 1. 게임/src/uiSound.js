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
function noiseClick(ctx, when, { duration, filterType, freq, q = 1, peak }) {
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

// 사인/삼각파 한 줄 — 음정이 있는 "핑"·"톡"을 더할 때 쓴다.
function tone(ctx, when, { type = "sine", from, to = from, duration, peak }) {
  const osc = ctx.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(from, when);
  if (to !== from) osc.frequency.exponentialRampToValueAtTime(to, when + duration);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, when);
  gain.gain.exponentialRampToValueAtTime(peak, when + Math.min(0.006, duration * 0.2));
  gain.gain.exponentialRampToValueAtTime(0.0001, when + duration);
  osc.connect(gain).connect(ctx.destination);
  osc.start(when);
  osc.stop(when + duration + 0.01);
}

// ── CSS cubic-bezier를 그대로 푼다 ───────────────────────────────────────
// CSS의 cubic-bezier(x1,y1,x2,y2)는 (0,0)·(x1,y1)·(x2,y2)·(1,1) 베지어 곡선이고, 시간
// 비율 x를 넣으면 진행 비율 y가 나온다. x→t는 닫힌 식이 없어 이분법으로 찾는다(틱
// 100여 개를 미리 한 번만 계산하므로 비용은 무시할 만하다).
function bezierXY(p, t) {
  const u = 1 - t;
  return 3 * u * u * t * p[0] + 3 * u * t * t * p[1] + t * t * t;
}

// 진행 비율 y에 도달하는 **시간 비율 x**를 구한다 — 틱은 "각도가 얼마나 돌았나"(=y)로
// 정해지므로, 필요한 건 y→x 방향이다.
function easingTimeForProgress(x1, y1, x2, y2, y) {
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    if (bezierXY([y1, y2], mid) < y) lo = mid;
    else hi = mid;
  }
  const t = (lo + hi) / 2;
  return bezierXY([x1, x2], t);
}

// style.css의 #rouletteWheel transition과 같은 값으로 유지한다.
const SPIN_EASE = [0.13, 0.71, 0.13, 1];
// 구슬이 프렛을 지나는 간격(도). 작을수록 틱이 촘촘하다.
const TICK_DEGREES = 18;
// 틱 총 개수 상한 — 빠른 스핀(0.3초)에서 100개를 쏟으면 소리가 뭉개지고, 느린 스핀에서도
// 이보다 많을 이유가 없다. 넘치면 간격을 넓혀 개수를 맞춘다.
const MAX_TICKS = 130;

// 룰렛을 돌리기 시작할 때 부른다(ui.js의 spinRouletteWheel). totalDegrees는 이번에 실제로
// 돌 각도, durationMs는 CSS transition 길이다 — 둘을 받아야 눈에 보이는 감속과 틱이 맞는다.
export function playRouletteSpin({ durationMs, totalDegrees }) {
  const ctx = readyContext();
  if (!ctx) return;

  const total = Math.max(1, Math.abs(totalDegrees));
  const step = Math.max(TICK_DEGREES, total / MAX_TICKS);
  const ticks = Math.floor(total / step);
  const start = ctx.currentTime;
  const duration = durationMs / 1000;

  for (let i = 1; i <= ticks; i++) {
    // 이 틱이 울릴 각도 → 진행 비율 → 이징을 거친 시간 비율
    const x = easingTimeForProgress(...SPIN_EASE, (i * step) / total);
    const when = start + x * duration;
    // 뒤로 갈수록(느려질수록) 조금 더 크고 낮게 — 구슬이 힘을 잃고 프렛에 "턱" 걸리는 느낌.
    const late = i / ticks;
    noiseClick(ctx, when, {
      duration: 0.012 + late * 0.01,
      filterType: "bandpass",
      freq: (2400 - late * 900) * (1 + (Math.random() - 0.5) * 0.12),
      q: 7,
      peak: 0.08 + late * 0.07,
    });
  }

  // 멈추는 순간 — 구슬이 포켓으로 떨어지는 "톡" + 아래로 훑는 짧은 저역. 회전음이 그냥
  // 끊기면 "멈췄다"는 느낌이 안 난다.
  const end = start + duration;
  noiseClick(ctx, end, { duration: 0.05, filterType: "lowpass", freq: 900, q: 0.8, peak: 0.22 });
  tone(ctx, end, { type: "triangle", from: 420, to: 150, duration: 0.14, peak: 0.16 });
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
