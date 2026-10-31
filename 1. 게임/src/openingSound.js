// 오프닝 화면(index.html의 #openingScreen)과 함께 재생되는 효과음.
//
// 저작권 문제를 피하려고 외부 음원 파일을 전혀 쓰지 않는다 — Web Audio API로 그 자리에서
// 직접 소리를 합성한다(사용자 요청: "저작권 없는거로, 너가 만들어도 좋고"). 첫 버전은
// 단순한 4음 아르페지오였는데 "더 음악 같게"라는 피드백을 받아, 킥 + 지속되는 베이스 드론
// + 리듬이 있는 6음 팡파르 모티프(각 음마다 3도 아래 화음을 곁들임) + 마지막 코드에 걸리는
// 에코(딜레이) 꼬리까지 갖춘 약 2.5초짜리 작은 곡으로 다시 짰다. 화음은 밝은 G장조
// (G-B-D)를 기준으로 잡았다 — 제목 글자가 하나씩 내려앉는 타이밍(style.css의
// openingLetterIn, 시작 0.35s·간격 0.09s)과도 대략 맞물린다.
//
// 오프닝이 뜨는 바로 그 순간 자동재생을 한 번 "시도"한다(tryAutoplayOpeningSting). 브라우저
// 자동재생 정책상 그 순간 아직 이 페이지와 한 번도 상호작용하지 않았다면(대부분의 첫 방문이
// 여기 해당한다) 재생이 막힌다 — 이건 이 파일의 버그가 아니라 브라우저가 "사용자 동작 없이
// 소리를 내지 않는다"는 원칙으로 모든 사이트에 거는 제약이라, 페이지 안에서 더 강제로
// 재생시킬 방법이 없다. 그래서 자동재생이 막히면 index.html의 작은 사운드 버튼이 잠깐
// 나타나고(src/ui.js의 startOpeningScreen), 그 버튼 클릭(playOpeningStingNow)은 진짜 사용자
// 동작 안에서 호출되므로 항상 재생된다. played 플래그로 두 경로가 겹쳐도 한 번만 울리게 한다.
//
// AudioContext는 menuSound.js(메뉴 배경음악)와 audioContext.js를 통해 공유한다 — 여기서
// 자동재생이 풀리면 메뉴로 넘어갔을 때 배경음악도 다시 풀 필요 없이 바로 재생될 수 있다.

import { getSharedAudioContext } from "./audioContext.js";
import { volumeGain } from "./preferences.js";
import { createVoice } from "./audioBus.js";

let played = false;

// 팡파르도 설정의 효과음 음량을 따른다 — 잔향·압축기 없이 스피커로 바로 나가는 소리라 음량만 따로 건다.
let stingGain = null;
function stingOutput(ctx) {
  if (stingGain?.context === ctx) return stingGain;
  stingGain = ctx.createGain();
  stingGain.gain.value = volumeGain("sfxVolume");
  stingGain.connect(ctx.destination);
  return stingGain;
}

function attemptPlay(ctx) {
  return ctx.resume().then(() => {
    if (played || ctx.state !== "running") return false;
    played = true;
    scheduleSting(ctx);
    return true;
  }).catch(() => false);
}

// 모든 소리가 공유하는 딜레이(에코) 버스 — 마른 신스음만 나열하면 단조롭기 쉬워, 반복되며
// 잦아드는 에코 꼬리를 살짝 섞어 훨씬 "제작된" 느낌을 준다(값싼 리버브 대용).
function createEchoBus(ctx) {
  const delay = ctx.createDelay(1.0);
  delay.delayTime.value = 0.22;
  const feedback = ctx.createGain();
  feedback.gain.value = 0.32;
  const wet = ctx.createGain();
  wet.gain.value = 0.3;
  delay.connect(feedback).connect(delay);
  delay.connect(wet).connect(stingOutput(ctx));
  return delay; // 이 노드에 연결하면 원음(직결)과는 별개로 에코가 섞여 나간다
}

// 화면이 번쩍이는 순간과 같이 울리는 타격음 — 낮은 톤이 빠르게 떨어지는 신스킥 +
// 로우패스로 깎은 화이트 노이즈를 겹쳐 "퍽" 하는 임팩트를 낸다.
function playHit(ctx, when) {
  const kick = ctx.createOscillator();
  kick.type = "sine";
  kick.frequency.setValueAtTime(150, when);
  kick.frequency.exponentialRampToValueAtTime(46, when + 0.22);
  const kickGain = ctx.createGain();
  kickGain.gain.setValueAtTime(0.6, when);
  kickGain.gain.exponentialRampToValueAtTime(0.001, when + 0.28);
  kick.connect(kickGain).connect(stingOutput(ctx));
  kick.start(when);
  kick.stop(when + 0.3);

  const duration = 0.3;
  const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * duration), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) {
    data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  }
  const noise = ctx.createBufferSource();
  noise.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.setValueAtTime(1200, when);
  filter.frequency.exponentialRampToValueAtTime(120, when + duration);
  const noiseGain = ctx.createGain();
  noiseGain.gain.setValueAtTime(0.4, when);
  noiseGain.gain.exponentialRampToValueAtTime(0.001, when + duration);
  noise.connect(filter).connect(noiseGain).connect(stingOutput(ctx));
  noise.start(when);
  noise.stop(when + duration);
}

// 곡 전체를 떠받치는 지속음(페달톤) — 낮은 G를 은은하게 깔아, 위에서 움직이는 멜로디가
// 화성 안에 붙어 있다는 느낌을 준다. 서서히 차올랐다 끝에서 서서히 사라진다.
function playDrone(ctx, when, duration) {
  const osc = ctx.createOscillator();
  osc.type = "sine";
  osc.frequency.setValueAtTime(98.0, when); // G2
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0, when);
  gain.gain.linearRampToValueAtTime(0.1, when + 0.5);
  gain.gain.setValueAtTime(0.1, when + duration - 0.6);
  gain.gain.linearRampToValueAtTime(0, when + duration);
  osc.connect(gain).connect(stingOutput(ctx));
  osc.start(when);
  osc.stop(when + duration);
}

// 멜로디 음 하나 + 그 아래 3도 화음을 함께 울린다(2성부 화음) — 단선율보다 훨씬 꽉 찬
// 소리가 난다. echoBus를 주면 에코 버스로도 같이 보내 꼬리를 남긴다.
function playChordNote(ctx, when, freq, harmonyFreq, { duration = 0.4, peak = 0.16, echoBus = null } = {}) {
  const voice = (f, gainMult, type) => {
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(f, when);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, when);
    gain.gain.linearRampToValueAtTime(peak * gainMult, when + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, when + duration);
    osc.connect(gain);
    gain.connect(stingOutput(ctx));
    if (echoBus) gain.connect(echoBus);
    osc.start(when);
    osc.stop(when + duration);
  };
  voice(freq, 1, "triangle");
  if (harmonyFreq) voice(harmonyFreq, 0.55, "sawtooth");
}

// G장조 음계 — 실제 음이름을 그대로 상수 이름으로 써서 아래 멜로디 진행을 악보 읽듯 볼 수 있게 한다.
const G3 = 196.0, B3 = 246.94, D4 = 293.66, G4 = 392.0, B4 = 493.88, D5 = 587.33, G5 = 783.99;

function scheduleSting(ctx) {
  const now = ctx.currentTime;
  const echoBus = createEchoBus(ctx);

  playHit(ctx, now);
  playDrone(ctx, now + 0.3, 2.3);

  // 6음 팡파르 모티프 — "따-따-따안 따-따-따아안"처럼 리듬에 강약이 있게 짜서 한 줄로
  // 쭉 올라가기만 하는 스케일보다 훨씬 음악처럼 들리게 한다. 각 음은 한 옥타브 아래
  // 3도 화음을 곁들인다. 마지막 음만 훨씬 길게 끌고 에코를 태워 마무리를 짓는다.
  const phrase = [
    { t: 0.35, freq: G4, harmony: D4, duration: 0.16 },
    { t: 0.53, freq: G4, harmony: D4, duration: 0.16 },
    { t: 0.71, freq: D5, harmony: B4, duration: 0.32 },
    { t: 1.05, freq: B4, harmony: G4, duration: 0.16 },
    { t: 1.23, freq: D5, harmony: B4, duration: 0.16 },
    { t: 1.41, freq: G5, harmony: D5, duration: 0.9 },
  ];
  for (const note of phrase) {
    const isFinal = note === phrase[phrase.length - 1];
    playChordNote(ctx, now + note.t, note.freq, note.harmony, {
      duration: note.duration,
      peak: isFinal ? 0.2 : 0.15,
      echoBus,
    });
    if (isFinal) playChordNote(ctx, now + note.t, G3, B3, { duration: note.duration, peak: 0.12, echoBus });
  }
}

// 오프닝 화면이 뜨는 순간 한 번 호출한다. 자동재생에 성공했는지(Promise<boolean>)를
// 돌려주므로, 실패했을 때만 ui.js가 사운드 버튼을 보여줄 수 있다.
export function tryAutoplayOpeningSting() {
  const ctx = getSharedAudioContext();
  if (!ctx) return Promise.resolve(false); // Web Audio API 자체를 지원 안 하면 버튼도 소용없다
  return attemptPlay(ctx);
}

// 오프닝 화면의 사운드 버튼 클릭 시 호출한다 — 진짜 사용자 동작 안에서 호출되므로
// 자동재생 정책과 무관하게 재생된다(이미 played라면 아무 일도 안 한다).
export function playOpeningStingNow() {
  const ctx = getSharedAudioContext();
  if (!ctx) return;
  attemptPlay(ctx);
}


// 제목 글자가 꽂히는 순간(ui.js의 OPENING_IMPACT_MS)에 터지는 타격음 — 사용자 요청
// ("겁나 고퀄하게")으로 더한 층이다. 위 팡파르는 "음악"이고 이건 "충격"이라 역할이 다르다:
// 화면의 플래시·충격파·흔들림과 **같은 시각**에 나야 한 방으로 느껴진다.
//
// 네 겹이다 — 아래로 떨어지는 서브베이스(몸으로 느끼는 쿵) + 저역 노이즈 임팩트(공기가
// 터지는 소리) + 금속성 울림 두 줄(어긋난 비율이라 조성이 없다) + 길게 빠지는 잔향.
// 공용 버스(audioBus.js)로 보내 큰 공간에서 울리게 한다.
export function playOpeningImpact() {
  const ctx = getSharedAudioContext();
  if (!ctx || ctx.state !== "running") return;
  const when = ctx.currentTime;
  const out = createVoice(ctx, { send: 0.55 }); // 가장 넓게 — 경기장 한가운데서 터지는 소리

  // 1) 서브베이스 — 90Hz에서 30Hz로 떨어진다. 소리라기보다 "충격"으로 느껴지는 층.
  const sub = ctx.createOscillator();
  sub.type = "sine";
  sub.frequency.setValueAtTime(90, when);
  sub.frequency.exponentialRampToValueAtTime(30, when + 0.5);
  const subGain = ctx.createGain();
  subGain.gain.setValueAtTime(0.0001, when);
  subGain.gain.exponentialRampToValueAtTime(0.34, when + 0.012);
  subGain.gain.exponentialRampToValueAtTime(0.0001, when + 0.85);
  sub.connect(subGain).connect(out);
  sub.start(when);
  sub.stop(when + 0.9);

  // 2) 공기가 터지는 임팩트 — 저역으로 훑어 내리는 짧은 잡음.
  const length = Math.ceil(ctx.sampleRate * 0.45);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, 2.2);
  const noiseSrc = ctx.createBufferSource();
  noiseSrc.buffer = buffer;
  const noiseFilter = ctx.createBiquadFilter();
  noiseFilter.type = "lowpass";
  noiseFilter.Q.value = 0.8;
  noiseFilter.frequency.setValueAtTime(2600, when);
  noiseFilter.frequency.exponentialRampToValueAtTime(220, when + 0.42);
  const noiseGain = ctx.createGain();
  noiseGain.gain.setValueAtTime(0.3, when);
  noiseGain.gain.exponentialRampToValueAtTime(0.0001, when + 0.45);
  noiseSrc.connect(noiseFilter).connect(noiseGain).connect(out);
  noiseSrc.start(when);
  noiseSrc.stop(when + 0.45);

  // 3) 금속성 울림 두 줄 — 1 : 1.47 비율이라 어느 조성에도 속하지 않는 "쨍"이 난다.
  for (const [freq, peak, dur] of [[1320, 0.07, 0.9], [1940, 0.045, 0.7]]) {
    const ring = ctx.createOscillator();
    ring.type = "sine";
    ring.frequency.setValueAtTime(freq, when);
    ring.frequency.exponentialRampToValueAtTime(freq * 0.72, when + dur);
    const ringGain = ctx.createGain();
    ringGain.gain.setValueAtTime(0.0001, when);
    ringGain.gain.exponentialRampToValueAtTime(peak, when + 0.006);
    ringGain.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    ring.connect(ringGain).connect(out);
    ring.start(when);
    ring.stop(when + dur + 0.02);
  }
}
