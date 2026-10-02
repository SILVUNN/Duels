// 시작 메뉴(index.html의 #blocker/#menu)가 떠 있는 동안 반복 재생되는 배경음악.
//
// 오프닝 효과음(openingSound.js)과 같은 이유로 외부 음원을 전혀 쓰지 않고 Web Audio API로
// 직접 작곡·합성한다(사용자 요청: "저작권 없는거로, 너가 만들어도 좋고"). 처음엔 G장조
// 아르페지오+쿵짝 비트였다가 "좀 더 게임 노래 같게"라는 피드백으로 리프·드라이빙 베이스가
// 있는 버전으로 한 차례 고쳤고, 이후 "메뉴 음악을 완전히 새로운 곡으로 바꿔달라"는 요청을
// 받아 조성·진행·리듬·톤을 전부 새로 짰다:
// - 조성을 G장조 I-vi-IV-V(G-Em-C-D)에서 E단조 i-VI-III-VII(Em-C-G-D)로 바꿔 더 어둡고
//   긴장감 있는 신스웨이브풍 색채를 낸다.
// - 리드를 사각파 유니즌 디튠에서 톱니파 유니즌 디튠으로, 패드를 사인파에서 로우패스 필터를
//   먹인 톱니파로 바꿔 신스웨이브 특유의 두껍고 따뜻한 톤을 낸다.
// - 드럼을 당김음 섞인 킥 패턴에서 매 박마다 킥이 찍히는 four-on-the-floor(하우스/신스웨이브
//   그루브)로 바꾸고, 오프비트 하이햇과 클랩을 더해 완전히 다른 리듬감을 준다.
// - 베이스도 삼각파 대신 사각파로 바꿔 더 전자음악스러운 톤을 냈고, 리드 리프도 옛 것과
//   겹치는 음형 없이 새 멜로디(RIFF_A/RIFF_B)로 전부 새로 썼다.
// 템포는 140→132 BPM. E단조 i-VI-III-VII 진행을 4마디씩 9번 돌려 총 65초 안팎(약 1분 5초)짜리
// 곡을 만들고 처음부터 끝까지 이어붙여 매끄럽게 반복(loop)한다. 9번의 4마디 구간마다 편성
// 단계(LEVELS)가 달라진다 — 패드/베이스만 있는 도입부에서 드럼·리프가 붙는 절정부까지 쌓았다
// 한 번 가라앉힌 뒤 다시 쌓는 구조라 1분 내내 같은 패턴만 반복되지 않는다. 이 빌드업 구조
// 자체는 곡의 "내용"이 아니라 "재생 방식"이라 이번 개편에서도 그대로 유지한다.
//
// 매번 실시간으로 수백 개의 오실레이터를 스케줄링하며 반복하면 자바스크립트 타이머 오차로
// 루프 지점에서 어긋나기 쉽다 — 그래서 OfflineAudioContext로 곡 전체를 한 번 미리
// "구워서"(bounce) 오디오 버퍼 하나로 만들고, 그 버퍼를 AudioBufferSourceNode.loop = true로
// 트는 방식을 쓴다. 이러면 브라우저의 네이티브 루프 재생이라 이음매가 완벽하게 맞고, 재생
// 중에는 CPU도 거의 안 든다. 렌더링은 메뉴에 처음 들어갈 때 한 번만 하고 그 결과(버퍼)를
// 재사용한다.

import { getSharedAudioContext } from "./audioContext.js";

const BPM = 132;
const BEAT = 60 / BPM; // 약 0.4545s (4분음표)
const EIGHTH = BEAT / 2; // 8분음표 — 리프/베이스/드럼 모두 이 그리드(한 마디 8칸) 위에 얹는다
const BAR = BEAT * 4; // 4/4박자 한 마디
const CYCLE_BARS = 4; // 코드 진행 한 바퀴 = 4마디
const CYCLE = BAR * CYCLE_BARS;
const CYCLES = 9; // 9바퀴 ≈ 65초(약 1분 5초)
const TOTAL_DURATION = CYCLE * CYCLES;
const RENDER_SAMPLE_RATE = 44100;

// E단조 i-VI-III-VII 진행(Em-C-G-D) — pad/lead는 화음 구성음, bass는 그 한 옥타브 아래
// 근음이다. lead는 [근음, 3도, 5도, 옥타브] 네 음이라 리프가 이 안에서 음을 골라 짚는다.
const CHORDS = [
  { pad: [164.81, 196.0, 246.94], bass: 82.41, lead: [329.63, 392.0, 493.88, 659.25] }, // Em
  { pad: [130.81, 164.81, 196.0], bass: 65.41, lead: [261.63, 329.63, 392.0, 523.25] }, // C
  { pad: [196.0, 246.94, 293.66], bass: 98.0, lead: [392.0, 493.88, 587.33, 783.99] }, // G
  { pad: [146.83, 185.0, 220.0], bass: 73.42, lead: [293.66, 369.99, 440.0, 587.33] }, // D
];

// 9바퀴 각각의 편성 단계 — 0: 패드+베이스만, 1: +드럼(four-on-the-floor), 2: +리드 리프(단순,
// RIFF_A), 3: +리드 리프(촘촘, RIFF_B)+드라이빙 베이스. 0→3으로 쌓았다가 2→0으로 한 번
// 가라앉힌 뒤 다시 2→3으로 쌓아 올려 — 1분 내내 한 방향으로만 두꺼워지지 않고 곡에
// 굴곡(빌드업-브레이크다운-빌드업)이 생기게 한다.
const LEVELS = [0, 1, 2, 3, 2, 1, 0, 2, 3];

function playTone(ctx, when, freq, duration, peak, type) {
  const osc = ctx.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, when);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0, when);
  gain.gain.linearRampToValueAtTime(peak, when + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.001, when + duration);
  osc.connect(gain).connect(ctx.destination);
  osc.start(when);
  osc.stop(when + duration);
}

// 리드 전용 — 살짝 디튠(±6센트)한 톱니파 두 목소리를 겹쳐 신스웨이브 특유의 두껍고 날카로운
// 리드 톤을 낸다(신스 편곡의 "유니즌 디튠" 기법). echoBus를 주면 에코 버스로도 같이 보내
// 리프 끝에 살짝 꼬리를 남긴다.
function playLeadNote(ctx, when, freq, duration, peak, echoBus) {
  for (const cents of [-6, 6]) {
    const osc = ctx.createOscillator();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(freq * Math.pow(2, cents / 1200), when);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, when);
    gain.gain.linearRampToValueAtTime(peak, when + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, when + duration);
    osc.connect(gain).connect(ctx.destination);
    if (echoBus) gain.connect(echoBus);
    osc.start(when);
    osc.stop(when + duration);
  }
}

// 화음 세 음을 낮은 볼륨으로 길게 깔아 곡 전체의 화성을 떠받친다. 톱니파를 로우패스 필터에
// 통과시켜 신스웨이브 패드 특유의 두껍고 따뜻한 톤을 낸다(원래는 얇은 사인파였다).
function schedulePad(ctx, barStart, tones) {
  for (const freq of tones) {
    const osc = ctx.createOscillator();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(freq, barStart);
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(900, barStart);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, barStart);
    gain.gain.linearRampToValueAtTime(0.05, barStart + 0.5);
    gain.gain.setValueAtTime(0.05, barStart + BAR - 0.3);
    gain.gain.linearRampToValueAtTime(0, barStart + BAR);
    osc.connect(filter).connect(gain).connect(ctx.destination);
    osc.start(barStart);
    osc.stop(barStart + BAR);
  }
}

// level 0(도입부)은 근음을 서브 베이스처럼 한 마디 내내 은은하게 깐다. level 1~2는 4분음표
// 4박(근음-근음-5도-근음)으로 걷는 베이스, level 3은 8분음표 그리드를 다 채운 펌핑 패턴으로
// 훨씬 힘차게 밀어붙인다. 톤은 삼각파 대신 사각파로 바꿔 더 전자음악스럽게 만들었다. 완전5도는
// 정확한 음이름 대신 비율(×1.5)로 얻는다 — 코드마다 5도 음을 따로 안 적어도 항상 어울린다.
function scheduleBass(ctx, barStart, rootFreq, level) {
  if (level === 0) {
    playTone(ctx, barStart, rootFreq, BAR * 0.9, 0.1, "sine");
    return;
  }
  const fifth = rootFreq * 1.5;
  const steps = level >= 3
    ? [[0, rootFreq], [1, rootFreq], [2, fifth], [3, fifth], [4, rootFreq], [5, rootFreq], [6, fifth], [7, rootFreq]]
    : [[0, rootFreq], [2, rootFreq], [4, fifth], [6, rootFreq]];
  for (const [step, freq] of steps) playTone(ctx, barStart + step * EIGHTH, freq, EIGHTH * 0.8, 0.12, "square");
}

function noiseBurst(ctx, when, duration, filterType, filterFreq, peak) {
  const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * duration), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = filterType;
  filter.frequency.value = filterFreq;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(peak, when);
  gain.gain.exponentialRampToValueAtTime(0.001, when + duration);
  src.connect(filter).connect(gain).connect(ctx.destination);
  src.start(when);
  src.stop(when + duration);
}

// four-on-the-floor 킥(매 박마다) + 클랩 느낌 노이즈(2·4박) + 오프비트를 강조한 하이햇.
// 원래의 당김음 섞인 킥 패턴 대신 하우스/신스웨이브 특유의 꾸준한 사박자 그루브로 완전히
// 바꿔, 곡의 리듬감 자체를 옛 버전과 다르게 만드는 핵심 요소다.
function scheduleDrums(ctx, barStart) {
  const kickAt = (when) => {
    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(160, when);
    osc.frequency.exponentialRampToValueAtTime(45, when + 0.12);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.55, when);
    gain.gain.exponentialRampToValueAtTime(0.001, when + 0.15);
    osc.connect(gain).connect(ctx.destination);
    osc.start(when);
    osc.stop(when + 0.17);
  };
  for (let i = 0; i < 4; i++) kickAt(barStart + i * 2 * EIGHTH); // 매 박(4분음표)마다 킥
  noiseBurst(ctx, barStart + 2 * EIGHTH, 0.15, "bandpass", 1500, 0.24); // 2박 클랩
  noiseBurst(ctx, barStart + 6 * EIGHTH, 0.15, "bandpass", 1500, 0.24); // 4박 클랩
  for (let i = 0; i < 8; i++) {
    const isOffbeat = i % 2 === 1;
    noiseBurst(
      ctx,
      barStart + i * EIGHTH,
      isOffbeat ? 0.09 : 0.04,
      "highpass",
      isOffbeat ? 6000 : 8500,
      isOffbeat ? 0.06 : 0.032,
    );
  }
}

// 코드 구성음을 그대로 오르내리는 아르페지오 대신, 쉼표와 음 길이 변화가 있는 짧은 리프를
// 쓴다 — 이게 "누가 지은 멜로디"와 "그냥 코드를 훑는 소리"를 가르는 핵심이다. degree는
// tones[] 인덱스(0=근음, 1=3도, 2=5도, 3=옥타브), dur은 8분음표 개수. 옛 버전(RIFF_SIMPLE/
// RIFF_FULL)과 겹치는 음형이 없도록 새로 썼다.
const RIFF_A = [
  { step: 0, degree: 0, dur: 2 },
  { step: 2, degree: 2, dur: 1 },
  { step: 4, degree: 3, dur: 3 }, // 옥타브로 띄워 길게 붙잡는 리프의 "훅"
];
const RIFF_B = [
  { step: 0, degree: 0, dur: 1 },
  { step: 1, degree: 2, dur: 1 },
  { step: 2, degree: 3, dur: 1 },
  { step: 3, degree: 2, dur: 1 },
  { step: 4, degree: 1, dur: 1 },
  { step: 5, degree: 0, dur: 1 },
  { step: 6, degree: 1, dur: 1 },
  { step: 7, degree: 2, dur: 1 }, // 오르내리는 지그재그로 마디를 채워 다음 마디로 넘어가는 힘을 준다
];

function scheduleLead(ctx, barStart, tones, level, echoBus) {
  const pattern = level >= 3 ? RIFF_B : RIFF_A;
  for (const note of pattern) {
    playLeadNote(ctx, barStart + note.step * EIGHTH, tones[note.degree], note.dur * EIGHTH * 0.85, 0.1, echoBus);
  }
}

function composeMenuTheme(ctx) {
  const echoBus = createEchoBus(ctx);
  for (let c = 0; c < CYCLES; c++) {
    const level = LEVELS[c];
    for (let b = 0; b < CYCLE_BARS; b++) {
      const chord = CHORDS[b];
      const barStart = c * CYCLE + b * BAR;
      schedulePad(ctx, barStart, chord.pad);
      scheduleBass(ctx, barStart, chord.bass, level);
      if (level >= 1) scheduleDrums(ctx, barStart);
      if (level >= 2) scheduleLead(ctx, barStart, chord.lead, level, echoBus);
    }
  }
}

// 리드 리프에만 살짝 섞는 딜레이(에코) 버스 — 음이 끝나자마자 뚝 끊기지 않고 짧게 꼬리를
// 남겨 리프에 여운을 준다(값싼 리버브 대용).
function createEchoBus(ctx) {
  const delay = ctx.createDelay(1.0);
  delay.delayTime.value = EIGHTH; // 8분음표 한 칸 뒤에 메아리치게 해서 리듬과 어긋나지 않는다
  const feedback = ctx.createGain();
  feedback.gain.value = 0.25;
  const wet = ctx.createGain();
  wet.gain.value = 0.25;
  delay.connect(feedback).connect(delay);
  delay.connect(wet).connect(ctx.destination);
  return delay;
}

// 곡 전체를 오프라인으로 한 번 렌더링해 재사용 가능한 AudioBuffer로 만든다 — 페이지 세션당
// 한 번만 계산하고(Promise를 캐시), 이후 메뉴에 들어올 때마다 같은 버퍼로 새 소스 노드만 만든다.
let bufferPromise = null;

function getMenuThemeBuffer() {
  if (!bufferPromise) {
    const offline = new OfflineAudioContext(2, Math.ceil(RENDER_SAMPLE_RATE * TOTAL_DURATION), RENDER_SAMPLE_RATE);
    composeMenuTheme(offline);
    bufferPromise = offline.startRendering();
  }
  return bufferPromise;
}

let sourceNode = null;
let musicGain = null;
let starting = false;

// 메뉴가 뜰 때(src/ui.js의 showMenu) 부른다. 이미 재생 중이거나 준비 중이면 아무 일도 안
// 한다(멱등). 자동재생이 막혀 있으면(대부분의 첫 방문) 조용히 포기하고 돌아온다 — 그 경우
// index.html의 음악 버튼(진짜 사용자 클릭)이 다시 이 함수를 부르면 그때는 재생된다.
export async function startMenuMusic() {
  const ctx = getSharedAudioContext();
  if (!ctx || sourceNode || starting) return;
  starting = true;
  try {
    await ctx.resume();
    if (ctx.state !== "running") return;
    const buffer = await getMenuThemeBuffer();
    if (sourceNode) return; // 렌더링/재개를 기다리는 사이 다시 불렸을 수 있다 — 중복 방지
    sourceNode = ctx.createBufferSource();
    sourceNode.buffer = buffer;
    sourceNode.loop = true;
    musicGain = ctx.createGain();
    musicGain.gain.setValueAtTime(0, ctx.currentTime);
    musicGain.gain.linearRampToValueAtTime(0.5, ctx.currentTime + 1.2);
    sourceNode.connect(musicGain).connect(ctx.destination);
    sourceNode.start();
  } finally {
    starting = false;
  }
}

// 메뉴를 벗어날 때(src/ui.js의 hideMenu) 또는 음악 버튼으로 끌 때 부른다. 뚝 끊기지 않게
// 살짝 페이드아웃한 뒤 소스를 멈춘다.
export function stopMenuMusic() {
  if (!sourceNode) return;
  const ctx = getSharedAudioContext();
  const node = sourceNode;
  const gain = musicGain;
  sourceNode = null;
  musicGain = null;
  if (ctx && gain) {
    gain.gain.cancelScheduledValues(ctx.currentTime);
    gain.gain.setValueAtTime(gain.gain.value, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.4);
    setTimeout(() => {
      try { node.stop(); } catch { /* 이미 멈췄으면 무시 */ }
    }, 450);
  } else {
    try { node.stop(); } catch { /* 이미 멈췄으면 무시 */ }
  }
}

// 지금 재생 중인지 — 음악 버튼의 🔊/🔇 표시에 쓴다.
export function isMenuMusicPlaying() {
  return sourceNode !== null;
}
