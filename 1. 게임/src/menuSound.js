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
// 길이는 이제 곡마다 gridFor()로 계산한다(getMenuThemeBuffer) — 모듈 상수로 둘 수 없다.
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
function schedulePad(ctx, barStart, tones, g) {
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
    gain.gain.setValueAtTime(0.05, barStart + g.bar - 0.3);
    gain.gain.linearRampToValueAtTime(0, barStart + g.bar);
    osc.connect(filter).connect(gain).connect(ctx.destination);
    osc.start(barStart);
    osc.stop(barStart + g.bar);
  }
}

// level 0(도입부)은 근음을 서브 베이스처럼 한 마디 내내 은은하게 깐다. level 1~2는 4분음표
// 4박(근음-근음-5도-근음)으로 걷는 베이스, level 3은 8분음표 그리드를 다 채운 펌핑 패턴으로
// 훨씬 힘차게 밀어붙인다. 톤은 삼각파 대신 사각파로 바꿔 더 전자음악스럽게 만들었다. 완전5도는
// 정확한 음이름 대신 비율(×1.5)로 얻는다 — 코드마다 5도 음을 따로 안 적어도 항상 어울린다.
function scheduleBass(ctx, barStart, rootFreq, level, g) {
  if (level === 0) {
    playTone(ctx, barStart, rootFreq, g.bar * 0.9, 0.1, "sine");
    return;
  }
  const fifth = rootFreq * 1.5;
  const steps = level >= 3
    ? [[0, rootFreq], [1, rootFreq], [2, fifth], [3, fifth], [4, rootFreq], [5, rootFreq], [6, fifth], [7, rootFreq]]
    : [[0, rootFreq], [2, rootFreq], [4, fifth], [6, rootFreq]];
  for (const [step, freq] of steps) playTone(ctx, barStart + step * g.eighth, freq, g.eighth * 0.8, 0.12, "square");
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
function scheduleDrums(ctx, barStart, g) {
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
  for (let i = 0; i < 4; i++) kickAt(barStart + i * 2 * g.eighth); // 매 박(4분음표)마다 킥
  noiseBurst(ctx, barStart + 2 * g.eighth, 0.15, "bandpass", 1500, 0.24); // 2박 클랩
  noiseBurst(ctx, barStart + 6 * g.eighth, 0.15, "bandpass", 1500, 0.24); // 4박 클랩
  for (let i = 0; i < 8; i++) {
    const isOffbeat = i % 2 === 1;
    noiseBurst(
      ctx,
      barStart + i * g.eighth,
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

function scheduleLead(ctx, barStart, tones, level, echoBus, g) {
  const pattern = level >= 3 ? RIFF_B : RIFF_A;
  for (const note of pattern) {
    playLeadNote(ctx, barStart + note.step * g.eighth, tones[note.degree], note.dur * g.eighth * 0.85, 0.1, echoBus);
  }
}

function composeDoom(ctx, g) {
  const echoBus = createEchoBus(ctx, g);
  for (let c = 0; c < CYCLES; c++) {
    const level = LEVELS[c];
    for (let b = 0; b < CYCLE_BARS; b++) {
      const chord = CHORDS[b];
      const barStart = c * g.cycle + b * g.bar;
      schedulePad(ctx, barStart, chord.pad, g);
      scheduleBass(ctx, barStart, chord.bass, level, g);
      if (level >= 1) scheduleDrums(ctx, barStart, g);
      if (level >= 2) scheduleLead(ctx, barStart, chord.lead, level, echoBus, g);
    }
  }
}

// ════════════════════════════════════════════════════════════════════════
// 2번째 곡 — "DUELS (LAST ONE STANDING)"
// ════════════════════════════════════════════════════════════════════════
// 사용자 요청 — "너가 다른 고퀄리티의 노래 1개 더 만들어줘". 1번 곡(THE POWER OF DOOM,
// 132 BPM 신스웨이브)과 **의도적으로 반대쪽**으로 짰다. 같은 장르에서 멜로디만 바꾸면
// "같은 노래의 다른 버전"으로 들리기 때문이다.
//
//                1번 (THE POWER OF DOOM)        2번 (LAST ONE STANDING)
//   템포          132 BPM, 사박자 하우스          84 BPM, 하프타임 서사
//   조성/진행     E단조 i-VI-III-VII             A단조 i-VI-iv-**V**(E장조)
//   화성 색       자연단음계만                    화성단음계 V — G#이 섞여 극적인 종지
//   리듬          매 박 킥 + 오프비트 하이햇       1·3박 큰 타격 + 16분음표 아르페지오
//   음색          톱니 유니즌 리드, 사각 베이스     합창 패드, 금관 스탭, 플럭 아르페지오
//   멜로디        8분음표 지그재그 리프            마디를 넘기는 긴 음의 찬가
//
// 느린 템포에서 비는 공간은 **16분음표 아르페지오**가 메우고, 무게는 **1·3박의 큰 타격**이
// 만든다 — 느린 곡이 밋밋해지는 건 거의 항상 중간 음역의 잔잔한 움직임이 없기 때문이다.

const S2_BPM = 84;
const S2_CYCLES = 6; // 6바퀴 × 4마디 ≈ 69초 — 1번 곡(65초)과 비슷한 길이로 맞췄다

// A단조 i - VI - iv - V. 마지막 V를 **E장조**(G#)로 둔 것이 이 곡의 핵심이다 — 자연단음계
// 의 v(Em)로 끝내면 맥없이 돌아가는데, 화성단음계 V는 으뜸음으로 강하게 끌어당겨 네 마디
// 마다 "다시 시작한다"는 추진력이 생긴다.
const S2_CHORDS = [
  { pad: [220.0, 261.63, 329.63], bass: 110.0, arp: [220.0, 261.63, 329.63, 440.0], lead: [440.0, 523.25, 659.25] }, // Am
  { pad: [174.61, 220.0, 261.63], bass: 87.31, arp: [174.61, 220.0, 261.63, 349.23], lead: [349.23, 440.0, 523.25] }, // F
  { pad: [146.83, 174.61, 220.0], bass: 73.42, arp: [146.83, 174.61, 220.0, 293.66], lead: [293.66, 349.23, 440.0] }, // Dm
  { pad: [164.81, 207.65, 246.94], bass: 82.41, arp: [164.81, 207.65, 246.94, 329.63], lead: [329.63, 415.3, 493.88] }, // E (G#=207.65)
];

// 0: 합창 패드만 / 1: +타이코 / 2: +아르페지오 / 3: +금관 스탭 + 찬가 멜로디
const S2_LEVELS = [0, 1, 2, 3, 2, 3];

// 합창 패드 — 사인파를 한 음에 3겹(±8센트) 쌓고 아주 느리게 열었다 닫는다. 디튠된 사인
// 여러 겹은 비브라토가 서로 어긋나며 사람 목소리 떼처럼 뭉친다(톱니 패드는 신스로 들린다).
function s2Choir(ctx, barStart, tones, g, peak) {
  for (const freq of tones) {
    for (const cents of [-8, 0, 8]) {
      const osc = ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq * Math.pow(2, cents / 1200), barStart);
      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(2200, barStart);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0, barStart);
      gain.gain.linearRampToValueAtTime(peak, barStart + g.bar * 0.35); // 느린 어택이 "숨"을 만든다
      gain.gain.setValueAtTime(peak, barStart + g.bar * 0.8);
      gain.gain.linearRampToValueAtTime(0, barStart + g.bar);
      osc.connect(filter).connect(gain).connect(ctx.destination);
      osc.start(barStart);
      osc.stop(barStart + g.bar);
    }
  }
}

// 타이코 — 1번 곡의 킥보다 더 낮고 길게 떨어뜨리고(55→28Hz) 가죽 질감의 잡음을 얹는다.
// 하프타임이라 1·3박에만 놓여 한 방 한 방이 무겁게 들린다.
function s2Taiko(ctx, when, startFreq, endFreq, peak) {
  const osc = ctx.createOscillator();
  osc.type = "sine";
  osc.frequency.setValueAtTime(startFreq, when);
  osc.frequency.exponentialRampToValueAtTime(endFreq, when + 0.26);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(peak, when);
  gain.gain.exponentialRampToValueAtTime(0.001, when + 0.34);
  osc.connect(gain).connect(ctx.destination);
  osc.start(when);
  osc.stop(when + 0.36);
  noiseBurst(ctx, when, 0.05, "lowpass", 700, peak * 0.3); // 북 가죽이 울리는 질감
}

function s2Drums(ctx, barStart, g, level) {
  s2Taiko(ctx, barStart, 58, 28, 0.6); // 1박
  s2Taiko(ctx, barStart + g.beat * 2, 52, 26, 0.5); // 3박
  // 4박 뒤쪽에 작은 북 두 번 — 다음 마디로 넘기는 "밀어주기"다.
  if (level >= 2) {
    s2Taiko(ctx, barStart + g.beat * 3.5, 96, 60, 0.26);
    s2Taiko(ctx, barStart + g.beat * 3.75, 110, 70, 0.22);
  }
  // 심벌 대신 아주 느리게 열리는 잡음 한 겹 — 마디 머리에서 공간을 넓힌다.
  noiseBurst(ctx, barStart, 0.5, "highpass", 7000, 0.05);
}

// 플럭 아르페지오 — 삼각파를 짧게 끊어 하프/기타처럼 뜯는 소리를 낸다. 16분음표로 코드
// 구성음을 오르내려 느린 템포의 빈 공간을 메운다.
function s2Arp(ctx, barStart, tones, g) {
  const order = [0, 1, 2, 3, 2, 1, 0, 1, 2, 3, 2, 3, 2, 1, 0, 1]; // 16칸 — 단순 상하행보다 결이 생긴다
  for (let i = 0; i < 16; i++) {
    const when = barStart + i * g.sixteenth;
    const accent = i % 4 === 0 ? 0.075 : 0.045; // 4칸마다 살짝 세게 짚어 박자가 읽히게
    playTone(ctx, when, tones[order[i]], g.sixteenth * 1.6, accent, "triangle");
  }
}

// 금관 스탭 — 톱니파에 로우패스 "필터 엔벨로프"를 걸어, 열렸다 닫히며 금관이 부는 듯한
// 어택을 만든다. 필터를 고정하면 그냥 톱니파 소리가 나서 금관으로 안 들린다.
function s2Brass(ctx, when, freq, duration, peak) {
  for (const cents of [-5, 5]) {
    const osc = ctx.createOscillator();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(freq * Math.pow(2, cents / 1200), when);
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.Q.value = 1.2;
    filter.frequency.setValueAtTime(600, when);
    filter.frequency.linearRampToValueAtTime(3200, when + 0.07); // 확 열리는 어택
    filter.frequency.linearRampToValueAtTime(900, when + duration);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, when);
    gain.gain.linearRampToValueAtTime(peak, when + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.001, when + duration);
    osc.connect(filter).connect(gain).connect(ctx.destination);
    osc.start(when);
    osc.stop(when + duration);
  }
}

// 찬가 멜로디 — 마디당 음이 두 개뿐이고 길게 끈다. 1번 곡의 8분음표 리프와 정반대로,
// 느린 곡에서는 음을 적게 쓰고 길게 끄는 쪽이 "노래"로 들린다. step/dur은 4분음표 단위다.
const S2_MELODY = [
  [{ step: 0, degree: 2, dur: 2.5 }, { step: 2.5, degree: 1, dur: 1.5 }], // Am — 5도에서 시작해 내려앉는다
  [{ step: 0, degree: 1, dur: 2 }, { step: 2, degree: 0, dur: 2 }], // F
  [{ step: 0, degree: 0, dur: 1.5 }, { step: 1.5, degree: 1, dur: 2.5 }], // Dm — 올라가며 긴장을 쌓는다
  [{ step: 0, degree: 2, dur: 3 }, { step: 3, degree: 1, dur: 1 }], // E — 가장 높은 음을 길게 붙잡는 훅
];

function s2Lead(ctx, barStart, tones, bar, g, echoBus) {
  for (const note of S2_MELODY[bar]) {
    const freq = tones[note.degree];
    const dur = note.dur * g.beat * 0.92;
    const when = barStart + note.step * g.beat;
    // 사각파(몸통) + 삼각파 한 옥타브 위(반짝임)를 겹쳐 두껍게 만든다.
    playLeadNote(ctx, when, freq, dur, 0.075, echoBus);
    playTone(ctx, when, freq * 2, dur * 0.7, 0.028, "triangle");
  }
}

function composeLastOneStanding(ctx, g) {
  const echoBus = createEchoBus(ctx, g);
  for (let c = 0; c < S2_CYCLES; c++) {
    const level = S2_LEVELS[c];
    for (let b = 0; b < 4; b++) {
      const chord = S2_CHORDS[b];
      const barStart = c * g.cycle + b * g.bar;
      s2Choir(ctx, barStart, chord.pad, g, level === 0 ? 0.05 : 0.035);
      // 베이스는 1·3박 근음 + 4박 5도로 느리게 걷는다.
      playTone(ctx, barStart, chord.bass, g.beat * 1.8, 0.13, "triangle");
      playTone(ctx, barStart + g.beat * 2, chord.bass, g.beat * 1.3, 0.11, "triangle");
      if (level >= 2) playTone(ctx, barStart + g.beat * 3, chord.bass * 1.5, g.beat * 0.8, 0.09, "triangle");
      if (level >= 1) s2Drums(ctx, barStart, g, level);
      if (level >= 2) s2Arp(ctx, barStart, chord.arp, g);
      if (level >= 3) {
        // 금관은 마디 머리와 3박 뒤에 짧게 찍어 타이코와 함께 무게를 만든다.
        for (const freq of chord.pad) {
          s2Brass(ctx, barStart, freq, g.beat * 0.9, 0.05);
          s2Brass(ctx, barStart + g.beat * 2.5, freq, g.beat * 0.6, 0.038);
        }
        s2Lead(ctx, barStart, chord.lead, b, g, echoBus);
      }
    }
  }
}

// ── 곡 목록 ───────────────────────────────────────────────────────────────
// 관리자 페이지(/admin)가 이 목록을 그대로 읽어 선택 버튼을 그린다 — 이름을 두 곳에 적어
// 두면 어긋나므로 여기 하나만 둔다(3. 서버/admin/admin.js가 /src/menuSound.js에서 가져간다).
export const MENU_TRACKS = [
  { id: "doom", name: "DUELS (THE POWER OF DOOM)", bpm: BPM, bars: CYCLE_BARS, cycles: CYCLES, compose: composeDoom },
  { id: "standing", name: "DUELS (LAST ONE STANDING)", bpm: S2_BPM, bars: 4, cycles: S2_CYCLES, compose: composeLastOneStanding },
];

export const DEFAULT_MENU_TRACK = "doom";

function trackById(id) {
  return MENU_TRACKS.find((x) => x.id === id) ?? MENU_TRACKS[0];
}

// BPM에서 리듬 그리드를 뽑는다 — 두 곡이 템포가 달라 모듈 상수를 공유할 수 없다.
function gridFor(track) {
  const beat = 60 / track.bpm;
  const bar = beat * 4;
  return { beat, bar, eighth: beat / 2, sixteenth: beat / 4, cycle: bar * track.bars };
}

// 리드 리프에만 살짝 섞는 딜레이(에코) 버스 — 음이 끝나자마자 뚝 끊기지 않고 짧게 꼬리를
// 남겨 리프에 여운을 준다(값싼 리버브 대용).
function createEchoBus(ctx, g) {
  const delay = ctx.createDelay(1.0);
  delay.delayTime.value = g.eighth; // 8분음표 한 칸 뒤에 메아리치게 해서 리듬과 어긋나지 않는다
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
// 곡마다 따로 캐시한다 — 관리자가 곡을 바꿔도 이미 구워 둔 쪽은 다시 렌더링하지 않는다.
const bufferPromises = new Map();

function getMenuThemeBuffer(trackId) {
  if (!bufferPromises.has(trackId)) {
    const track = trackById(trackId);
    const g = gridFor(track);
    const total = g.cycle * track.cycles;
    const offline = new OfflineAudioContext(2, Math.ceil(RENDER_SAMPLE_RATE * total), RENDER_SAMPLE_RATE);
    track.compose(offline, g);
    bufferPromises.set(trackId, offline.startRendering());
  }
  return bufferPromises.get(trackId);
}

// 지금 틀 곡 — 서버가 관리자 설정을 알려주면 main.js가 이걸 바꾼다(기본값은 1번 곡).
let currentTrack = DEFAULT_MENU_TRACK;

// 관리자가 고른 곡을 반영한다. 이미 재생 중이면 그 자리에서 새 곡으로 바꿔 튼다 —
// 메뉴에 머문 채로 바꿔도 다음에 메뉴를 다시 열 때까지 기다리지 않는다.
export function setMenuTrack(id) {
  const next = trackById(id).id;
  if (next === currentTrack) return;
  currentTrack = next;
  if (sourceNode) {
    stopMenuMusic();
    startMenuMusic();
  }
}

export function getMenuTrack() {
  return currentTrack;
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
    const wanted = currentTrack;
    const buffer = await getMenuThemeBuffer(wanted);
    if (wanted !== currentTrack) return; // 렌더링 중에 곡이 바뀌었으면 이 재생은 버린다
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
