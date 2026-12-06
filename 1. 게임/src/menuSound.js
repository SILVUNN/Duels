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
//
// 다만 **곡 전체를 다 구운 뒤에 재생을 시작하면 소리가 늦게 난다**(사용자 지적 — "곡이
// 왜이렇게 늦게 나와. 3초뒤에 나와야지"). 2번 곡은 120초짜리라 굽는 데 몇 초가 걸린다.
// 그래서 **두 단계로 굽는다**:
//
//   1. 앞부분(HEAD_SECONDS초)만 먼저 굽는다 — 렌더링 비용은 길이에 비례하므로 전체의
//      1/7~1/8이고, 0.5초 안쪽에 끝난다. 이걸 바로 틀어서 소리를 먼저 낸다.
//   2. 그 소리가 나는 동안 뒤에서 곡 전체를 굽고, 다 구워지면 **앞부분이 끝나는 바로 그
//      지점**에 전체 버퍼를 이어 붙인다(loop = true). 이음매는 start(when, offset)이
//      샘플 단위로 정확해서 티가 나지 않는다.
//
// 앞부분만 굽는 방법이 중요하다 — 짧은 OfflineAudioContext에 곡 **전체**를 스케줄링하면
// 컨텍스트 길이를 넘는 음들은 아예 처리되지 않고 잘린다. 즉 같은 compose()를 그대로 쓰고
// 길이만 줄이면 "곡의 앞 N초"가 정확히 나온다 — 별도의 축약판을 따로 작곡할 필요가 없다.

import { getSharedAudioContext } from "./audioContext.js";
import { volumeGain } from "./preferences.js";
// 3번 곡은 믹스 버스까지 따로 짠 큰 곡이라 파일을 나눴다 — 이 파일은 재생 방식만 맡는다.
import { AFTERGLOW_TRACK } from "./musicAfterglow.js";
// 4번 곡도 같은 이유로 따로 — 퓨처 베이스(src/musicHorizon.js).
import { HORIZON_TRACK } from "./musicHorizon.js";
import { OVERDRIVE_TRACK } from "./musicOverdrive.js";
import { PIXEL_RUSH_TRACK } from "./musicPixelRush.js";
import { MIRRORBALL_TRACK } from "./musicMirrorball.js";
import { ECLIPSE_TRACK } from "./musicEclipse.js";
// 관리자 페이지에서 만든 곡(0. 설계/23. 노래 만들기.md) — 곡 데이터를 서버에서 받아 loadCustomTrack으로 넣는다.
import { songTrack } from "./songMaker.js";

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

// 템포와 길이는 사용자 요청으로 한 번 올렸다 — "노래를 더 길고 조금만 더 빠르게".
// 84 → 96 BPM(+14%)으로 하프타임의 무게는 두고 추진력만 조금 더 줬고, 2바퀴(91초) →
// 3바퀴(120초)로 늘렸다. 1번 곡(132 BPM, 65초)과는 여전히 분명히 다른 템포·길이다.
const S2_BPM = 96;
const S2_BARS = 16; // 한 바퀴 16마디 — 4마디 반복이 아니라 A·B 두 부분이 있는 구성이다
const S2_CYCLES = 3; // 16마디 × 3바퀴 = 정확히 120초

// 음이름 → 주파수. 코드를 숫자로 적으면 어떤 화음인지 읽을 수 없고 오타도 안 잡힌다 —
// "A2"·"G#4" 처럼 적고 여기서 변환한다(A4 = 440Hz 기준 평균율).
const SEMITONE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
function hz(name) {
  const m = /^([A-G])([#b]?)(-?\d)$/.exec(name);
  const semis = SEMITONE[m[1]] + (m[2] === "#" ? 1 : m[2] === "b" ? -1 : 0);
  const midi = (Number(m[3]) + 1) * 12 + semis;
  return 440 * Math.pow(2, (midi - 69) / 12);
}
const hzAll = (names) => names.map(hz);

// 16마디 진행 — 사용자 요청("좀 더 노래를 복잡하게 A단조만 쓰지 말고 여러 음을 섞어서")으로
// 4코드 반복(Am-F-Dm-E)에서 **A·B 두 부분 16마디**로 늘리고, A단조 바깥 음을 네 개 섞었다.
//
//   G#  (E7의 3음)      화성단음계 V — 으뜸음으로 끌어당기는 종지
//   Bb  (bII, 나폴리탄) 4·7마디의 급격한 색 변화. A단조에 없는 음이라 귀에 바로 걸린다
//   F#  (D7의 3음)      B부분에서 G로 가는 이차 도미넌트 — 한순간 장조로 들린다
//   Ab  (Fm의 3음)      같은으뜸단조에서 빌려온 iv — B부분 끝에서 다시 어둡게 꺾는다
//
// 7음을 쌓은 코드(Dm7·Am7·E7·D7·G7·Fmaj7)를 섞은 것도 "복잡하게"의 일부다 — 3화음만
// 쓰면 화성이 단순하게 들린다.
//
//   A부분  1 Am    2 Fmaj7  3 Dm7  4 Bb    5 Am    6 C     7 Bb    8 E7
//   B부분  9 C    10 G     11 Am7 12 D7   13 G    14 Fm   15 Dm7  16 E7
//
// A부분은 A단조 안에서 나폴리탄(Bb)으로 한 번 틀고 E7로 닫는다. B부분은 C장조(III)로
// 올라가 D7로 한순간 밝아진 뒤, Fm으로 다시 어둡게 꺾어 E7로 돌아온다 — 같은 16마디
// 안에서 밝아졌다 어두워지는 굴곡이 생긴다.
function s2Chord(bassName, padNames, arpNames, leadNames) {
  return { bass: hz(bassName), pad: hzAll(padNames), arp: hzAll(arpNames), lead: hzAll(leadNames) };
}

const S2_PROG = [
  // ── A부분 ──
  s2Chord("A2", ["A3", "C4", "E4"], ["A3", "C4", "E4", "A4"], ["A4", "C5", "E5"]), // 1 Am
  s2Chord("F2", ["F3", "A3", "C4", "E4"], ["F3", "A3", "C4", "E4"], ["A4", "C5", "E5"]), // 2 Fmaj7
  s2Chord("D2", ["D3", "F3", "A3", "C4"], ["D3", "F3", "A3", "C4"], ["D4", "F4", "A4"]), // 3 Dm7
  s2Chord("Bb2", ["Bb3", "D4", "F4"], ["Bb3", "D4", "F4", "Bb4"], ["Bb4", "D5", "F5"]), // 4 Bb (bII)
  s2Chord("A2", ["A3", "C4", "E4"], ["A3", "C4", "E4", "A4"], ["A4", "C5", "E5"]), // 5 Am
  s2Chord("C3", ["C4", "E4", "G4"], ["C4", "E4", "G4", "C5"], ["C5", "E5", "G5"]), // 6 C (III)
  s2Chord("Bb2", ["Bb3", "D4", "F4"], ["Bb3", "D4", "F4", "Bb4"], ["Bb4", "D5", "F5"]), // 7 Bb (bII)
  s2Chord("E2", ["E3", "G#3", "B3", "D4"], ["E3", "G#3", "B3", "D4"], ["E4", "G#4", "B4"]), // 8 E7 (V7)
  // ── B부분 ──
  s2Chord("C3", ["C4", "E4", "G4"], ["C4", "E4", "G4", "C5"], ["C5", "E5", "G5"]), // 9 C
  s2Chord("G2", ["G3", "B3", "D4", "F4"], ["G3", "B3", "D4", "F4"], ["B4", "D5", "G5"]), // 10 G7
  s2Chord("A2", ["A3", "C4", "E4", "G4"], ["A3", "C4", "E4", "G4"], ["A4", "C5", "E5"]), // 11 Am7
  s2Chord("D3", ["D4", "F#4", "A4", "C5"], ["D4", "F#4", "A4", "C5"], ["D5", "F#4", "A4"]), // 12 D7 (F#)
  s2Chord("G2", ["G3", "B3", "D4"], ["G3", "B3", "D4", "G4"], ["B4", "D5", "G5"]), // 13 G
  s2Chord("F2", ["F3", "Ab3", "C4"], ["F3", "Ab3", "C4", "F4"], ["F4", "Ab4", "C5"]), // 14 Fm (Ab)
  s2Chord("D2", ["D3", "F3", "A3", "C4"], ["D3", "F3", "A3", "C4"], ["D4", "F4", "A4"]), // 15 Dm7
  s2Chord("E2", ["E3", "G#3", "B3", "D4"], ["E3", "G#3", "B3", "D4"], ["E4", "G#4", "B4"]), // 16 E7
];

// 4마디 묶음마다 편성 단계 — 16마디 × 3바퀴 = 12묶음. 2분 동안 한 방향으로만 두꺼워지면
// 지루해지므로, 쌓아 올린 뒤 한 번 크게 덜어내고(9번째 묶음) 다시 끝까지 쌓는다.
//
//   1바퀴  0 1 2 3   도입에서 전편성까지 쌓는다
//   2바퀴  2 3 3 2   절정을 유지하다 끝에서 살짝 덜어낸다
//   3바퀴  1 2 3 3   거의 비운 데서 다시 쌓아 가장 두껍게 끝낸다
const S2_LEVELS = [0, 1, 2, 3, 2, 3, 3, 2, 1, 2, 3, 3];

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

// 찬가 멜로디 — 16마디 전체에 걸쳐 하나의 활을 그린다. 1번 곡의 8분음표 리프와 정반대로,
// 느린 곡에서는 음을 적게 쓰고 길게 끄는 쪽이 "노래"로 들린다. step/dur은 4분음표 단위이고
// degree는 그 마디 lead[] 안의 인덱스다(0이 가장 낮은 음).
//
// 활의 모양: A부분(1~8)은 낮게 시작해 나폴리탄(4·7마디)에서 한 번씩 치솟고, B부분(9~16)은
// 가장 높은 음역에서 시작해 D7(12)에서 F#으로 반짝인 뒤 Fm(14)에서 어둡게 내려앉아 E7로
// 돌아온다. 4마디마다 끝에 쉼을 둬 숨을 만든다 — 쉼이 없으면 찬가가 아니라 연습곡이 된다.
const S2_MELODY = [
  [{ step: 0, degree: 0, dur: 2.5 }, { step: 2.5, degree: 1, dur: 1.2 }], // 1 Am
  [{ step: 0, degree: 2, dur: 1.5 }, { step: 1.5, degree: 1, dur: 2.2 }], // 2 Fmaj7
  [{ step: 0, degree: 1, dur: 1 }, { step: 1, degree: 2, dur: 1 }, { step: 2, degree: 1, dur: 1.8 }], // 3 Dm7
  [{ step: 0, degree: 2, dur: 3.2 }], // 4 Bb — 나폴리탄에서 가장 높은 음을 길게 붙잡는 훅
  [{ step: 0, degree: 0, dur: 2 }, { step: 2, degree: 1, dur: 1.7 }], // 5 Am
  [{ step: 0, degree: 1, dur: 1.5 }, { step: 1.5, degree: 2, dur: 2.2 }], // 6 C
  [{ step: 0, degree: 2, dur: 1 }, { step: 1, degree: 1, dur: 1 }, { step: 2, degree: 2, dur: 1.8 }], // 7 Bb
  [{ step: 0, degree: 1, dur: 2.6 }], // 8 E7 — G#을 길게 울려 A부분을 닫는다
  [{ step: 0, degree: 2, dur: 2.2 }, { step: 2.5, degree: 1, dur: 1.2 }], // 9 C — B부분은 높은 데서 시작
  [{ step: 0, degree: 2, dur: 1.5 }, { step: 1.5, degree: 1, dur: 1 }, { step: 2.5, degree: 0, dur: 1.2 }], // 10 G7
  [{ step: 0, degree: 1, dur: 2 }, { step: 2, degree: 2, dur: 1.7 }], // 11 Am7
  [{ step: 0, degree: 1, dur: 3.2 }], // 12 D7 — F#을 길게 끌어 한순간 밝아진다
  [{ step: 0, degree: 2, dur: 1.5 }, { step: 1.5, degree: 1, dur: 2.2 }], // 13 G
  [{ step: 0, degree: 1, dur: 2 }, { step: 2, degree: 0, dur: 1.7 }], // 14 Fm — Ab로 어둡게 꺾는다
  [{ step: 0, degree: 2, dur: 1 }, { step: 1, degree: 1, dur: 1 }, { step: 2, degree: 0, dur: 1.8 }], // 15 Dm7
  [{ step: 0, degree: 1, dur: 2.8 }], // 16 E7 — 다시 G#으로 닫고 1마디로 돌아간다
];

function s2Lead(ctx, barStart, tones, bar, g, echoBus) {
  for (const note of S2_MELODY[bar]) {
    const freq = tones[note.degree % tones.length];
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
    for (let b = 0; b < S2_BARS; b++) {
      // 편성 단계는 4마디 묶음 단위다 — 16마디 안에서도 두께가 변해야 한 바퀴가 길어도
      // 지루해지지 않는다.
      const level = S2_LEVELS[(c * S2_BARS + b) >> 2];
      const chord = S2_PROG[b];
      const barStart = c * g.cycle + b * g.bar;
      s2Choir(ctx, barStart, chord.pad, g, level === 0 ? 0.05 : 0.033);
      // 베이스는 1·3박 근음 + 4박 5도로 느리게 걷는다.
      playTone(ctx, barStart, chord.bass, g.beat * 1.8, 0.13, "triangle");
      playTone(ctx, barStart + g.beat * 2, chord.bass, g.beat * 1.3, 0.11, "triangle");
      if (level >= 2) playTone(ctx, barStart + g.beat * 3, chord.bass * 1.5, g.beat * 0.8, 0.09, "triangle");
      if (level >= 1) s2Drums(ctx, barStart, g, level);
      if (level >= 2) s2Arp(ctx, barStart, chord.arp, g);
      if (level >= 3) {
        // 금관은 마디 머리와 3박 뒤에 짧게 찍어 타이코와 함께 무게를 만든다.
        for (const freq of chord.pad) {
          s2Brass(ctx, barStart, freq, g.beat * 0.9, 0.045);
          s2Brass(ctx, barStart + g.beat * 2.5, freq, g.beat * 0.6, 0.034);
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
  { id: "standing", name: "DUELS (LAST ONE STANDING)", bpm: S2_BPM, bars: S2_BARS, cycles: S2_CYCLES, compose: composeLastOneStanding },
  // 3번 — 174 BPM 리퀴드 드럼앤베이스(사용자 요청 — "엄청 세련되고 엄청 고퀄리티하게").
  // src/musicAfterglow.js 참고.
  AFTERGLOW_TRACK,
  // 4번 — 150 BPM 퓨처 베이스(사용자 요청 — "노래 1개 더 만들어줘", "노래는 엄청 고퀄하게").
  // src/musicHorizon.js 참고.
  HORIZON_TRACK,
  // 5번 — 140 BPM 드리프트 폰크(사용자 요청 — "노래랑 맵 1개씩 더 추가해줘"). src/musicOverdrive.js 참고.
  OVERDRIVE_TRACK,
  // 6번 — 160 BPM 칩튠(사용자 요청 — "노래 1개 더 만들어줘"). src/musicPixelRush.js 참고.
  PIXEL_RUSH_TRACK,
  // 7번 — 118 BPM 누디스코(필터 하우스)(사용자 요청 — "노래 1개 새로 만들어줘"). src/musicMirrorball.js 참고.
  MIRRORBALL_TRACK,
  // 8번 — 124 BPM 멜로딕 테크노(사용자 요청 — "노래 엄청 고퀄하게 1개 만들어줘"). src/musicEclipse.js 참고.
  ECLIPSE_TRACK,
];

export const DEFAULT_MENU_TRACK = "doom";

// 관리자 페이지에서 만든 곡 — id("song-…") → { track, rev }. 고른 곡만 받아 오므로 보통 하나다.
const customTracks = new Map();

function trackById(id) {
  return MENU_TRACKS.find((x) => x.id === id) ?? customTracks.get(id)?.track ?? MENU_TRACKS[0];
}

// 이미 받아 둔 만든 곡의 판(서버의 수정 시각) — 다르면 main.js가 새로 받아 온다.
export function customTrackRev(id) {
  return customTracks.get(id)?.rev ?? null;
}

// 만든 곡을 넣는다(또는 고친 판으로 바꾼다). 관리자가 지금 흐르는 곡을 고쳐 저장했으면 구워 둔 버퍼를 버리고 그 자리에서
// 새 판으로 다시 튼다 — setMenuTrack은 id가 같으면 아무것도 안 하므로 여기서 직접 한다.
export function loadCustomTrack(id, rev, song) {
  const had = customTracks.has(id);
  customTracks.set(id, { track: songTrack(id, song), rev });
  bufferPromises.delete(id);
  headPromises.delete(id);
  if (had && trackKnown && currentTrack === id && wantPlaying) {
    stopMenuMusic();
    startMenuMusic();
  }
}

// BPM에서 리듬 그리드를 뽑는다 — 곡마다 템포가 달라 모듈 상수를 공유할 수 없다.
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

// 곡을 오프라인으로 렌더링해 재사용 가능한 AudioBuffer로 만든다 — 페이지 세션당 한 번만
// 계산하고(Promise를 캐시), 이후 메뉴에 들어올 때마다 같은 버퍼로 새 소스 노드만 만든다.
// 곡마다 따로 캐시한다 — 관리자가 곡을 바꿔도 이미 구워 둔 쪽은 다시 렌더링하지 않는다.
//
// seconds를 주면 **그 길이만큼만** 굽는다(머리말 주석의 2단계 렌더링). compose()는 곡
// 전체를 스케줄링하지만 컨텍스트 길이를 넘는 부분은 처리되지 않아, 결과는 곡의 앞부분과
// 샘플 단위로 똑같다.
//
// track.tail(초)이 있는 곡(3번)은 전체를 구울 때 **곡 길이 + tail만큼** 더 굽고, 넘친 꼬리를
// 곡 앞머리에 겹쳐 넣은 뒤 곡 길이로 자른다. 잔향·딜레이는 곡 끝에서도 몇 초 더 울리는데,
// 그냥 자르면 반복 이음매에서 잔향이 뚝 끊기고 다음 바퀴 첫머리엔 앞 바퀴의 꼬리가 없다 —
// 반복은 원래 끝과 처음이 이어진 고리이니 꼬리도 고리를 따라 처음으로 돌려 놓는 것이다.
// 앞부분만 구울 때는 겹치지 않는다 — 처음 트는 순간엔 앞 바퀴가 없었으니 꼬리가 없는 게
// 맞고, 앞부분 → 전체로 넘어가는 이음매(16초쯤)는 꼬리(앞 몇 초)와 상관없는 자리라 두
// 렌더링이 그대로 같다.
async function renderTrack(trackId, seconds) {
  return renderTrackData(trackById(trackId), seconds);
}

// 관리자 페이지의 노래 만들기가 미리 듣기에 쓴다 — 메뉴에서 나는 소리와 같게 이 함수로 굽는다(꼬리 겹치기까지).
export function renderTrackLoop(track) {
  return renderTrackData(track, null);
}

async function renderTrackData(track, seconds) {
  const g = gridFor(track);
  const total = g.cycle * track.cycles;
  const full = seconds == null || seconds >= total;
  const tail = full ? track.tail ?? 0 : 0;
  const loopLength = Math.ceil(RENDER_SAMPLE_RATE * Math.min(seconds ?? total, total));
  const length = loopLength + Math.ceil(RENDER_SAMPLE_RATE * tail);
  const offline = new OfflineAudioContext(2, length, RENDER_SAMPLE_RATE);
  track.compose(offline, g);
  const rendered = await offline.startRendering();
  return tail ? wrapTail(rendered, loopLength) : rendered;
}

// 곡 길이(loopLength)를 넘친 샘플을 앞머리에 더해 넣고 곡 길이로 자른다(위 주석). 꼬리가 곡보다 긴 경우(관리자가 만든
// 한 마디짜리 곡)는 몇 바퀴에 걸쳐 겹친다 — 그래서 나머지(%)로 접는다.
function wrapTail(buffer, loopLength) {
  const out = new AudioBuffer({ length: loopLength, numberOfChannels: buffer.numberOfChannels, sampleRate: buffer.sampleRate });
  for (let ch = 0; ch < buffer.numberOfChannels; ch++) {
    const src = buffer.getChannelData(ch);
    const dst = out.getChannelData(ch);
    dst.set(src.subarray(0, loopLength));
    for (let i = loopLength; i < src.length; i++) dst[i % loopLength] += src[i];
  }
  return out;
}

// 먼저 구워 바로 트는 앞부분의 목표 길이. 짧을수록 소리가 빨리 나지만, 전체가 구워지기를
// 기다리는 시간도 그만큼 짧아진다. 120초짜리 곡을 굽는 데 몇 초면 되므로 16초면 양쪽이
// 모두 넉넉하다 — 16초를 굽는 건 전체의 1/8 비용이라 0.5초 안쪽에 끝난다.
const HEAD_TARGET_SECONDS = 16;
// 이음매에서 앞부분과 전체 버퍼를 겹쳐 넘기는 시간. 두 렌더링은 내용이 같아서(드럼의
// 잡음만 난수라 다르다) 선형 교차페이드면 음량이 그대로 유지되고 딸깍거림도 안 생긴다.
const HANDOFF_FADE = 0.04;

function totalSecondsFor(trackId) {
  const track = trackById(trackId);
  const g = gridFor(track);
  return g.cycle * track.cycles;
}

// 앞부분 길이를 **마디에 맞춰** 끊는다. 앞부분은 loop = true로 트기 때문에(아래
// startMenuMusic) 전체가 늦게 구워지면 앞부분이 한 번 더 돌 수 있는데, 마디 중간에서
// 끊기면 그 지점에서 박자가 어긋나 티가 난다. 마디에 맞추면 박은 계속 맞는다.
function headSecondsFor(trackId) {
  const track = trackById(trackId);
  const g = gridFor(track);
  const bars = Math.max(1, Math.round(HEAD_TARGET_SECONDS / g.bar));
  return Math.min(totalSecondsFor(trackId), bars * g.bar);
}

const bufferPromises = new Map();
const headPromises = new Map();

function getMenuThemeBuffer(trackId) {
  if (!bufferPromises.has(trackId)) bufferPromises.set(trackId, renderTrack(trackId, null));
  return bufferPromises.get(trackId);
}

function getMenuHeadBuffer(trackId) {
  // 앞부분이 곡 전체만큼 긴(= 아주 짧은) 곡이면 나눌 이유가 없다 — 전체를 그대로 쓴다.
  if (headSecondsFor(trackId) >= totalSecondsFor(trackId)) return getMenuThemeBuffer(trackId);
  if (!headPromises.has(trackId)) headPromises.set(trackId, renderTrack(trackId, headSecondsFor(trackId)));
  return headPromises.get(trackId);
}

// 지금 틀 곡 — 서버가 관리자 설정을 알려주면 main.js가 이걸 바꾼다(기본값은 1번 곡).
let currentTrack = DEFAULT_MENU_TRACK;
// 서버가 정한 곡을 받았나. 받기 전에는 아무것도 틀지 않는다 — 기본값이 1번 곡이라 페이지가 뜰 때마다 관리자가
// 고른 곡과 상관없이 DOOM이 먼저 나왔고, 다른 탭의 곡과 겹쳐 들렸다(사용자 지적 — "모든 노래에 THE POWER OF
// DOOM 노래가 겹치는 버그").
let trackKnown = false;

// 관리자가 고른 곡을 반영한다. 메뉴에 머문 채로 바꿔도 그 자리에서 새 곡으로 갈린다.
//
// 판단 기준이 sourceNode(지금 소리가 나고 있나)가 아니라 **wantPlaying**(지금 메뉴에 있어서
// 소리가 나야 하나)인 것이 중요하다. 곡을 구워 두는 데 시간이 걸리므로, "메뉴에 들어왔고
// 아직 렌더링 중"인 구간에는 sourceNode가 없다 — 그때 sourceNode로 판단하면 아무것도 하지
// 않고 넘어가고, 먼저 돌던 재생은 곡이 바뀐 것을 보고 스스로 그만둔다. 결국 음악이 아예
// 안 나는 상태가 됐다(사용자 지적 — "왜 재생이 안되냐").
export function setMenuTrack(id) {
  const next = trackById(id).id;
  const known = trackKnown;
  trackKnown = true;
  if (known && next === currentTrack) return;
  currentTrack = next;
  if (!wantPlaying) return; // 메뉴 밖이면 다음에 열 때 새 곡으로 난다
  stopMenuMusic();
  startMenuMusic();
}

export function getMenuTrack() {
  return currentTrack;
}

let sourceNode = null;   // 곡 전체(루프) 소스 — 이음매 뒤부터 이게 소리를 낸다
let headNode = null;     // 먼저 구운 앞부분 소스 — 이음매까지만 소리를 낸다
let headGain = null;
let musicGain = null;    // 둘이 함께 지나는 음량 노드 — 페이드인/아웃은 여기서만 한다
const MUSIC_LEVEL = 0.5; // 설정의 배경음악 음량이 100%일 때의 크기
let starting = false;
// 재생 세대 — 끄고 바로 다시 켜면 앞부분은 새로 트는데 전체 렌더링을 기다리던 예전 호출이
// 뒤늦게 깨어난다. 그게 새 재생에 엉뚱한 시작 시각으로 끼어들지 않도록 번호로 걸러낸다.
let playGeneration = 0;
// "지금 메뉴에 있어서 소리가 나야 하나" — sourceNode(실제로 소리가 나고 있나)와 다르다.
// 곡을 구워 두는 동안에는 소리가 나야 하는데도 sourceNode가 없다(위 setMenuTrack 주석).
let wantPlaying = false;
// 재생은 탭마다 따로 돈다. 게임을 두 탭으로 열어 두면 곡이 겹치므로 마지막으로 튼 탭만 소리를 낸다.
const musicChannel = typeof BroadcastChannel === "function" ? new BroadcastChannel("duels.menuMusic") : null;
if (musicChannel) musicChannel.onmessage = () => stopMenuMusic();

// 메뉴가 뜰 때(src/ui.js의 showMenu) 부른다. 이미 재생 중이거나 준비 중이면 아무 일도 안
// 한다(멱등). 자동재생이 막혀 있으면(대부분의 첫 방문) 조용히 포기하고 돌아온다 — 그 경우
// index.html의 음악 버튼(진짜 사용자 클릭)이 다시 이 함수를 부르면 그때는 재생된다.
export async function startMenuMusic() {
  const ctx = getSharedAudioContext();
  if (!ctx || document.hidden) return; // 가려진 탭은 틀지 않는다 — 돌아오면 ui.js가 다시 부른다
  wantPlaying = true; // 소리가 나야 하는 구간에 들어왔다 — 실제 재생은 아래에서
  if (!trackKnown) return; // 서버가 곡을 알려 주면 setMenuTrack이 다시 부른다
  if (sourceNode || headNode || starting) return;
  starting = true;
  try {
    await ctx.resume();
    if (ctx.state !== "running") return;
    // 곡을 구워 두는 동안 관리자가 곡을 바꿀 수 있다. 예전에는 그러면 이 재생을 그냥
    // 버렸는데, 그 사이 setMenuTrack도 "아직 소리가 안 나니 할 일 없다"고 넘어가서 음악이
    // 아예 안 나는 상태가 됐다. 이제는 버리지 않고 **새 곡으로 다시 시도**한다.
    // 반복 상한을 두는 이유는 곡을 계속 바꾸는 동안 이 루프가 끝나지 않을 수 있어서다 —
    // 상한에 걸려 빠져나가도 마지막 setMenuTrack이 다시 부른다.
    for (let attempt = 0; attempt < 5; attempt++) {
      const wanted = currentTrack;
      // 전체(getMenuThemeBuffer)가 아니라 **앞부분**만 기다린다 — 여기서 전체를 기다리면
      // 소리가 몇 초 늦게 난다(사용자 지적). 전체는 아래 handOffToFullTrack이 맡는다.
      const head = await getMenuHeadBuffer(wanted);
      if (!wantPlaying) return; // 그 사이 메뉴를 떠났다
      if (wanted !== currentTrack) continue; // 곡이 바뀌었다 — 새 곡으로 다시
      if (sourceNode || headNode) return; // 기다리는 사이 다른 호출이 이미 틀었다
      const generation = ++playGeneration;
      musicGain = ctx.createGain();
      musicGain.gain.setValueAtTime(0, ctx.currentTime);
      musicGain.gain.linearRampToValueAtTime(MUSIC_LEVEL * volumeGain("musicVolume"), ctx.currentTime + 1.2);
      musicGain.connect(ctx.destination);
      headGain = ctx.createGain();
      headGain.connect(musicGain);
      const node = ctx.createBufferSource();
      node.buffer = head;
      // 앞부분도 반복으로 틀어 둔다. 전체를 굽는 데 앞부분보다 오래 걸리는 느린 기기에서도
      // 소리가 끊기지 않고, 앞부분이 한 번 더 돌고 있는 중에 이어 붙여도 **그 버퍼가 곡의
      // 앞부분 그 자체**라 전체 버퍼의 같은 위치로 샘플 단위로 정확히 이어진다.
      node.loop = true;
      node.connect(headGain);
      const startedAt = ctx.currentTime + 0.02;
      node.start(startedAt);
      musicChannel?.postMessage("playing"); // 다른 탭은 끈다
      const headLength = head.duration;
      if (headLength >= totalSecondsFor(wanted) - 0.001) {
        sourceNode = node; // 앞부분이 곧 곡 전체인 짧은 곡 — 이어 붙일 것이 없다
        return;
      }
      headNode = node;
      // 일부러 await하지 않는다 — 전체가 구워지기를 기다리지 않고 바로 돌려줘야
      // ui.js의 음악 버튼 표시(🔊)도 소리와 같은 때에 바뀐다.
      handOffToFullTrack(ctx, wanted, startedAt, headLength, generation);
      return;
    }
  } finally {
    starting = false;
  }
}

// 앞부분이 흐르는 동안 곡 전체를 구워, 앞부분이 끝나는 지점에 이어 붙인다.
//
// when을 앞부분의 끝(에서 교차페이드만큼 앞)으로 잡고, offset을 "그때 앞부분이 들려주고
// 있는 위치"로 주면 곡은 끊긴 적 없는 것처럼 그 자리에서 이어진다. 전체를 굽는 데 앞부분
// 길이보다 오래 걸렸다면 when이 이미 지난 시각이 되어 "지금부터" 이어 붙이는데, 그때도
// 앞부분이 반복으로 계속 돌고 있으므로(startMenuMusic) 소리는 끊기지 않았고 offset을
// 앞부분 길이로 나눈 나머지로 잡으면 역시 정확히 그 위치에서 이어진다.
async function handOffToFullTrack(ctx, trackId, headStartedAt, headLength, generation) {
  let full;
  try {
    full = await getMenuThemeBuffer(trackId);
  } catch {
    return; // 전체 렌더링이 실패하면 앞부분만 흐르고 끝난다 — 음악 버튼으로 다시 켤 수 있다
  }
  if (generation !== playGeneration || !wantPlaying || !headNode || sourceNode) return;
  if (trackId !== currentTrack) return; // 그 사이 관리자가 곡을 바꿨다 — setMenuTrack이 다시 튼다
  const when = Math.max(headStartedAt + headLength - HANDOFF_FADE, ctx.currentTime + 0.05);
  const offset = (when - headStartedAt) % headLength; // 그 순간 앞부분이 들려주고 있는 위치
  sourceNode = ctx.createBufferSource();
  sourceNode.buffer = full;
  sourceNode.loop = true;
  const fullGain = ctx.createGain();
  fullGain.gain.value = 0;
  fullGain.gain.setValueAtTime(0, when);
  fullGain.gain.linearRampToValueAtTime(1, when + HANDOFF_FADE);
  sourceNode.connect(fullGain).connect(musicGain);
  sourceNode.start(when, offset);
  headGain.gain.setValueAtTime(1, when);
  headGain.gain.linearRampToValueAtTime(0, when + HANDOFF_FADE);
  const node = headNode;
  headNode = null;
  headGain = null;
  const msUntilDone = Math.max(0, (when + HANDOFF_FADE - ctx.currentTime) * 1000) + 100;
  setTimeout(() => {
    try { node.stop(); } catch { /* 이미 끝났으면 무시 */ }
  }, msUntilDone);
}

// 메뉴를 벗어날 때(src/ui.js의 hideMenu) 또는 음악 버튼으로 끌 때 부른다. 뚝 끊기지 않게
// 살짝 페이드아웃한 뒤 소스를 멈춘다.
export function stopMenuMusic() {
  wantPlaying = false;
  playGeneration++; // 전체 렌더링을 기다리던 호출이 뒤늦게 깨어나 끼어들지 않게
  if (!sourceNode && !headNode) return;
  const ctx = getSharedAudioContext();
  // 앞부분이 흐르는 동안 끄면 둘 다 소리를 내고 있을 수 있어 함께 멈춘다.
  const nodes = [sourceNode, headNode].filter(Boolean);
  const gain = musicGain;
  sourceNode = null;
  headNode = null;
  headGain = null;
  musicGain = null;
  const stopAll = () => {
    for (const node of nodes) {
      try { node.stop(); } catch { /* 이미 멈췄으면 무시 */ }
    }
  };
  if (ctx && gain) {
    gain.gain.cancelScheduledValues(ctx.currentTime);
    gain.gain.setValueAtTime(gain.gain.value, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.4);
    setTimeout(stopAll, 450);
  } else {
    stopAll();
  }
}

// 설정 화면에서 배경음악 음량을 바꾸면 흐르는 곡에 바로 반영한다. 다음에 틀 때는 startMenuMusic이 읽는다.
export function applyMusicVolume() {
  const ctx = getSharedAudioContext();
  if (!ctx || !musicGain) return;
  musicGain.gain.cancelScheduledValues(ctx.currentTime);
  musicGain.gain.setTargetAtTime(MUSIC_LEVEL * volumeGain("musicVolume"), ctx.currentTime, 0.03);
}

// 지금 재생 중인지 — 음악 버튼의 🔊/🔇 표시에 쓴다. 앞부분만 흐르는 동안(전체를 아직
// 굽고 있는 16초)도 소리가 나고 있으므로 재생 중이다.
export function isMenuMusicPlaying() {
  return sourceNode !== null || headNode !== null;
}
