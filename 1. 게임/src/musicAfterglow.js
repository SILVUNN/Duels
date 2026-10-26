// 메뉴 배경음악 3번째 곡 — "DUELS (AFTERGLOW)"
//
// 사용자 요청 — "노래를 1개 더 만들어줘. 엄청 세련되고 엄청 고퀄리티하게". 1·2번 곡처럼 외부
// 음원 없이 Web Audio로 직접 작곡·합성하고, menuSound.js가 OfflineAudioContext로 한 번 구워
// 반복 재생한다(재생 방식은 그쪽 머리말 주석 참고). 이 파일은 "무엇을 연주하나"만 맡는다.
//
// ── 장르를 앞의 두 곡과 겹치지 않게 ─────────────────────────────────────────
//                1번 DOOM            2번 LAST ONE STANDING     3번 AFTERGLOW
//   템포          132 BPM 사박자       96 BPM 하프타임 서사       174 BPM 리퀴드 드럼앤베이스
//   조성          E단조 3화음          A단조 + 조성 밖 음         F단조 재즈 화성(9·11·13화음)
//   리듬          매 박 킥             1·3박 타이코               투스텝 브레이크비트(1박·3박 뒤)
//   음색          톱니 리드·사각 베이스  합창 패드·금관·플럭         FM 일렉트릭 피아노·목소리 리드·서브
//
// ── "세련됨"이 실제로 어디서 나오나 ────────────────────────────────────────
// 앞의 두 곡은 모든 소리를 출력에 바로 꽂는다 — 공간(잔향)도, 좌우도, 음량 다듬기도 없다.
// 이 곡은 실제 음악 제작처럼 **믹스 버스**를 따로 짰다(createMix):
//   - 리버브: 잡음으로 공간 응답(IR)을 직접 만들어 ConvolverNode에 건다 — 꼬리로 갈수록 고역이
//     먼저 사라지는 진짜 방 같은 잔향이다. 저역은 잔향에 보내지 않는다(웅웅거림 방지).
//   - 핑퐁 딜레이: 점8분음표 간격으로 왼쪽·오른쪽을 번갈아 튀는 메아리(리드·종소리).
//   - 사이드체인 펌핑: 킥이 칠 때마다 패드·피아노·베이스 음량을 잠깐 눌렀다 풀어 곡 전체가
//     숨 쉬듯 출렁인다(실제 사이드체인 대신 음량 곡선을 킥에 맞춰 그린다).
//   - 스테레오: 패드는 디튠한 세 목소리를 좌·중·우로 벌리고, 피아노는 좌우로 천천히 흔들리며
//     (오토팬), 하이햇은 살짝 좌우로 갈린다.
//   - 마스터: 글루 컴프레서 → 부드러운 포화(tanh) → 리미터. 서브 베이스는 포화를 한 번 더
//     거쳐 배음을 얻는다 — 노트북 스피커는 40~70Hz를 못 내서, 배음이 없으면 베이스가 안 들린다.
//
// ── 곡 구성(88마디, 약 121초) ──────────────────────────────────────────────
//   인트로 16  │ 드롭 A 24  │ 브레이크 16  │ 드롭 B 24  │ 아웃트로 8
//   피아노·패드  │ 전 편성 +    │ 화성을 두 배로 │ + 종소리 아르페지오│ 북이 닫히며
//   → 필터가 열리며│ 목소리 리드    │ 늘인 피아노 독주│ + 셰이커, 리드     │ 인트로로 돌아간다
//     북이 들어온다│ 훅          │ → 하프타임 빌드 │ 옥타브 겹침       │
// 아웃트로의 마지막 코드(C7b9)가 인트로 첫 코드(Dbmaj9)로 거짓마침(V → VI)을 하며 이어져,
// 반복할 때 "곡이 끝났다 다시 시작한다"가 아니라 한 흐름으로 들린다. 곡 끝의 잔향 꼬리는
// menuSound.js가 곡 앞머리에 겹쳐 넣는다(tail) — 반복 지점에서 잔향이 뚝 끊기지 않는다.
//
// 음이름·시드 난수·잔향·포화·보내기·지연 생성·사이드체인 같은 도구는 4번 곡(musicHorizon.js)도 가져다 쓴다(export).
//
// 잡음(하이햇·스네어·리버브)은 시드를 고정한 난수로 만든다 — 같은 곡을 몇 번 구워도 샘플
// 하나까지 같아서, menuSound.js가 앞부분과 전체를 이어 붙일 때 두 렌더링이 정확히 겹친다.

const BPM = 174;
const BARS = 88;
// 곡 끝에서 넘치는 잔향·딜레이 꼬리 길이 — menuSound.js가 이만큼 더 구워 앞머리에 겹친다.
const TAIL_SECONDS = 3;

// 음이름 → 주파수(A4 = 440Hz 평균율). "Db4"·"G#3"처럼 적는다.
const SEMITONE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
export function hz(name) {
  const m = /^([A-G])([#b]?)(-?\d)$/.exec(name);
  const semis = SEMITONE[m[1]] + (m[2] === "#" ? 1 : m[2] === "b" ? -1 : 0);
  return 440 * Math.pow(2, ((Number(m[3]) + 1) * 12 + semis - 69) / 12);
}

// 시드 고정 난수(mulberry32) — 위 머리말의 "몇 번 구워도 같은 소리".
export function seededRandom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ── 화성 ───────────────────────────────────────────────────────────────────
// 8마디 진행. 피아노는 근음을 빼고(베이스가 친다) 3·5·7·9·11·13음만 쥐는 "루트리스 보이싱"
// 이다 — 재즈 피아노가 화음을 세련되게 들리게 하는 가장 큰 비결이다. 그리고 코드가 바뀔 때
// **네 목소리가 거의 다 반음·온음씩만 움직이게** 골랐다(보이스 리딩). 화음이 "덜컥 바뀌지"
// 않고 미끄러지듯 넘어간다.
//
//   1 Dbmaj9   2 C7(b9)   3 Fm9   4 Fm11   5 Bbm9   6 Eb13sus4   7 Abmaj9   8 Gm7b5 → C7(b9)
//
// 2마디 C7(b9)은 F단조의 딸림화음(V)인데 바로 i로 가지 않고 3마디 Fm9로 풀리며, 8마디 끝의
// C7(b9)은 다시 1마디 Dbmaj9(VI)로 **거짓마침**한다 — 기대한 곳에 착지하지 않고 한 칸 옆으로
// 비켜 앉는 이 진행이 곡에 끝나지 않는 "여운(afterglow)"을 준다.
// 한 마디 안에 코드가 둘이면 박 수로 나눈다(8마디).
const PROG = [
  [[4, "Db2", ["C4", "Eb4", "F4", "Ab4"]]],                                          // 1 Dbmaj9
  [[4, "C2", ["Bb3", "Db4", "E4", "G4"]]],                                           // 2 C7(b9)
  [[4, "F1", ["Ab3", "C4", "Eb4", "G4"]]],                                           // 3 Fm9
  [[4, "F1", ["Ab3", "Bb3", "Eb4", "G4"]]],                                          // 4 Fm11
  [[4, "Bb1", ["Ab3", "C4", "Db4", "F4"]]],                                          // 5 Bbm9
  [[4, "Eb2", ["Bb3", "C4", "Db4", "F4"]]],                                          // 6 Eb13sus4
  [[4, "Ab1", ["Bb3", "C4", "Eb4", "G4"]]],                                          // 7 Abmaj9
  [[2, "G1", ["Bb3", "Db4", "F4", "G4"]], [2, "C2", ["Bb3", "Db4", "E4", "G4"]]],    // 8 Gm7b5 → C7(b9)
].map((bar) => bar.map(([beats, bass, voicing]) => ({ beats, bass: hz(bass), voicing: voicing.map(hz) })));

// ── 멜로디(훅) ─────────────────────────────────────────────────────────────
// [마디, 16분음표 자리, 길이(16분음표), 음]. 거의 모든 마디가 박 머리가 아니라 2·6번째
// 16분음표에서 들어온다 — 박보다 살짝 먼저 당겨 부르는 이 엇박(싱코페이션)이 노래하는 듯한
// 리퀴드 드럼앤베이스 보컬의 결이다. 음은 전부 그 마디 화음의 구성음(9·11·13음 포함)에서
// 골랐고, 8마디 끝은 C7의 3음 E에서 길게 버텨 다음 마디 Dbmaj9의 F로 반음 올라가며 풀린다.
const HOOK_A = [
  [0, 2, 2, "C5"], [0, 4, 2, "Eb5"], [0, 6, 6, "F5"], [0, 12, 2, "Eb5"], [0, 14, 2, "C5"],
  [1, 0, 6, "Db5"], [1, 6, 2, "C5"], [1, 8, 4, "Bb4"], [1, 12, 4, "G4"],
  [2, 0, 4, "Ab4"], [2, 4, 2, "C5"], [2, 6, 10, "Eb5"],
  [3, 2, 4, "G5"], [3, 6, 2, "F5"], [3, 8, 6, "Eb5"],
  [4, 2, 2, "Db5"], [4, 4, 2, "F5"], [4, 6, 6, "Ab5"], [4, 12, 2, "G5"], [4, 14, 2, "F5"],
  [5, 0, 6, "F5"], [5, 6, 2, "Eb5"], [5, 8, 4, "Db5"], [5, 12, 4, "Bb4"],
  [6, 0, 6, "C5"], [6, 6, 2, "Eb5"], [6, 8, 8, "G5"],
  [7, 0, 4, "F5"], [7, 4, 4, "Db5"], [7, 8, 8, "E5"],
];
// 두 번째 훅 — 앞 4마디는 같고(같은 노래로 들려야 한다), 뒤 4마디가 한 옥타브 가까이 치솟아
// 7마디 Abmaj9 위에서 C6을 길게 붙잡는 곡의 절정이 된다.
const HOOK_B = [
  ...HOOK_A.filter(([bar]) => bar < 4),
  [4, 2, 2, "F5"], [4, 4, 2, "Ab5"], [4, 6, 6, "C6"], [4, 12, 2, "Bb5"], [4, 14, 2, "Ab5"],
  [5, 0, 6, "Bb5"], [5, 6, 2, "Ab5"], [5, 8, 4, "F5"], [5, 12, 4, "Db5"],
  [6, 0, 4, "Eb5"], [6, 4, 2, "G5"], [6, 6, 10, "C6"],
  [7, 0, 4, "Bb5"], [7, 4, 4, "F5"], [7, 8, 4, "G5"], [7, 12, 4, "E5"],
];

// ── 북 패턴(한 마디 16칸) ───────────────────────────────────────────────────
// 드럼앤베이스의 "투스텝" — 킥이 1박과 3박 뒤(10번째 칸)에, 스네어가 2·4박에 온다. 이 엇갈린
// 킥 하나가 사박자 하우스(1번 곡)와 완전히 다른 굴러가는 느낌을 만든다. 두 패턴을 번갈아 쓰고
// 8마디마다 스네어를 몰아치는 필인으로 다음 구절을 연다. ghost는 [칸, 세기] — 아주 작게 스치는
// 스네어로, 이게 있어야 북이 기계가 아니라 사람 손으로 들린다.
const BEAT_A = { kick: [0, 10], snare: [4, 12], ghost: [[7, 0.14], [9, 0.1], [15, 0.12]] };
const BEAT_B = { kick: [0, 7, 10], snare: [4, 12], ghost: [[2, 0.08], [14, 0.13]] };
const BEAT_FILL = { kick: [0, 10], snare: [4, 12, 13, 14, 15], ghost: [[9, 0.15]], roll: true };
// 하이햇 세기 — 8분음표 뒷박(2·6·10·14칸)을 세게 짚는다.
const HAT_VEL = [0.5, 0.2, 0.85, 0.22];

// ── 믹스 버스 ───────────────────────────────────────────────────────────────

// 잔향(공간 응답) — 잡음에 지수 감쇠를 걸고, 시간이 갈수록 저역통과를 세게 걸어 꼬리가
// 어두워지게 한다(실제 방에서 고역이 먼저 흡수되는 것과 같다). 앞쪽엔 초기 반사 몇 개를 찍는다.
export function makeReverbImpulse(ctx, seconds, random) {
  const length = Math.floor(ctx.sampleRate * seconds);
  const impulse = ctx.createBuffer(2, length, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const data = impulse.getChannelData(ch);
    let low = 0;
    for (let i = 0; i < length; i++) {
      const t = i / ctx.sampleRate;
      const decay = Math.exp(-t * 2.6) * (1 - t / seconds);
      const brightness = 0.9 - 0.75 * (t / seconds);
      low += ((random() * 2 - 1) - low) * brightness;
      data[i] = low * decay;
    }
    for (const [ms, amp] of [[11, 0.5], [19, 0.35], [29, 0.28], [41, 0.2]]) {
      const at = Math.floor(((ms + ch * 3) / 1000) * ctx.sampleRate); // 좌우 반사 시각을 살짝 어긋낸다
      data[at] += amp * (ch === 0 ? 1 : -1);
    }
  }
  return impulse;
}

// tanh 포화 곡선 — drive가 클수록 배음이 많다. 0 근처는 거의 직선이라 작은 소리는 그대로다.
export function saturationCurve(drive) {
  const curve = new Float32Array(2048);
  const norm = Math.tanh(drive);
  for (let i = 0; i < curve.length; i++) {
    const x = (i / (curve.length - 1)) * 2 - 1;
    curve[i] = Math.tanh(x * drive) / norm;
  }
  return curve;
}

// 곡 전체가 지나는 버스들. 악기는 자기 버스에 꽂고, 공간이 필요하면 rev/del 보내기(send)에도
// 같이 꽂는다. 반환값의 duckMusic/duckBass는 킥마다 음량을 누르는 사이드체인 대용 노드다.
function createMix(ctx, g, random) {
  const master = ctx.createGain();
  const glue = ctx.createDynamicsCompressor(); // 여러 소리를 한 덩어리로 묶는 완만한 압축
  glue.threshold.value = -16;
  glue.knee.value = 8;
  glue.ratio.value = 2.5;
  glue.attack.value = 0.015;
  glue.release.value = 0.25;
  const warmth = ctx.createWaveShaper();
  warmth.curve = saturationCurve(1.1);
  const limiter = ctx.createDynamicsCompressor(); // 마지막 안전장치 — 찌그러지기 전에 막는다
  limiter.threshold.value = -2;
  limiter.knee.value = 0;
  limiter.ratio.value = 20;
  limiter.attack.value = 0.002;
  limiter.release.value = 0.08;
  const out = ctx.createGain();
  out.gain.value = MASTER_GAIN;
  master.connect(glue).connect(warmth).connect(limiter).connect(out).connect(ctx.destination);

  // 북 — 인트로·빌드에서 열리는 저역통과 필터를 지난다(필터가 닫혀 있으면 멀리서 들린다).
  const drums = ctx.createGain();
  const drumFilter = ctx.createBiquadFilter();
  drumFilter.type = "lowpass";
  drumFilter.Q.value = 0.8;
  drumFilter.frequency.setValueAtTime(20000, 0);
  drums.connect(drumFilter).connect(master);

  // 화성(패드·피아노·종소리) — 킥마다 눌리는 duckMusic을 지난다.
  const music = ctx.createGain();
  const duckMusic = ctx.createGain();
  music.connect(duckMusic).connect(master);

  // 피아노는 오토팬(좌우로 천천히 흔들림)을 한 번 더 지난다 — 일렉트릭 피아노 특유의 출렁임.
  const keys = ctx.createGain();
  const autoPan = ctx.createStereoPanner();
  const panLfo = ctx.createOscillator();
  panLfo.frequency.value = 60 / BPM * 2; // 2박에 한 번 — 템포에 묶어 박과 함께 흔들린다
  const panDepth = ctx.createGain();
  panDepth.gain.value = 0.42;
  panLfo.connect(panDepth).connect(autoPan.pan);
  panLfo.start(0);
  panLfo.stop(g.bar * BARS + TAIL_SECONDS);
  keys.connect(autoPan).connect(music);

  // 베이스 — 따로 눌린다(킥과 서브가 같은 순간 겹치면 저역이 뭉개진다).
  const bass = ctx.createGain();
  const duckBass = ctx.createGain();
  bass.connect(duckBass).connect(master);

  const lead = ctx.createGain();
  lead.connect(master);

  // 잔향 보내기 — 200Hz 아래는 보내지 않고, 22ms 늦게 시작해(프리딜레이) 원음과 잔향이 갈린다.
  const rev = ctx.createGain();
  const revHighpass = ctx.createBiquadFilter();
  revHighpass.type = "highpass";
  revHighpass.frequency.value = 220;
  const preDelay = ctx.createDelay(0.1);
  preDelay.delayTime.value = 0.022;
  const convolver = ctx.createConvolver();
  convolver.buffer = makeReverbImpulse(ctx, 2.8, random);
  const revReturn = ctx.createGain();
  revReturn.gain.value = 0.75;
  rev.connect(revHighpass).connect(preDelay).connect(convolver).connect(revReturn).connect(master);

  // 핑퐁 딜레이 보내기 — 점8분음표(3/4박) 간격으로 왼쪽 → 오른쪽 → 왼쪽… 되돌아올 때마다
  // 조금씩 어두워지고 작아진다(되먹임 길에 필터).
  const del = ctx.createGain();
  const delHighpass = ctx.createBiquadFilter();
  delHighpass.type = "highpass";
  delHighpass.frequency.value = 380;
  const delTone = ctx.createBiquadFilter();
  delTone.type = "lowpass";
  delTone.frequency.value = 3800;
  const dotted = g.beat * 0.75;
  const left = ctx.createDelay(2);
  const right = ctx.createDelay(2);
  left.delayTime.value = dotted;
  right.delayTime.value = dotted;
  const feedback = ctx.createGain();
  feedback.gain.value = 0.4;
  const stereo = ctx.createChannelMerger(2);
  const delReturn = ctx.createGain();
  delReturn.gain.value = 0.32;
  del.connect(delHighpass).connect(delTone).connect(left);
  left.connect(stereo, 0, 0);
  left.connect(right);
  right.connect(stereo, 0, 1);
  right.connect(feedback).connect(left);
  stereo.connect(delReturn).connect(master);

  return { drums, drumFilter, music, duckMusic, keys, bass, duckBass, lead, rev, del };
}

// 전체 음량 — 1·2번 곡과 같은 크기로 들리게 맞춘 값. 세 곡을 구워 **150Hz 위 RMS**를 맞췄다
// (1번 -21.7dB · 2번 -20.3dB · 이 곡 -21dB). 전체 RMS로 맞추면 안 된다 — 이 곡만 서브 베이스가
// 깊어서 저역이 음량계를 가져가, 전체 RMS를 맞추면 귀에 들리는 중·고역이 앞의 두 곡보다 6dB
// 가까이 작아진다.
const MASTER_GAIN = 0.46;

// 소리 하나를 버스와 보내기에 함께 꽂는다. 보내기 양마다 GainNode를 **하나만** 만들어 여러
// 소리가 같이 쓴다(sendGain) — 음마다 새로 만들면 노드가 수천 개 늘고, 굽는 시간은 살아 있는
// 노드 수에 비례한다.
export function route(node, bus, sends = []) {
  node.connect(bus);
  for (const [send, amount] of sends) {
    if (amount <= 0) continue;
    node.connect(sendGain(send, amount));
  }
}

function sendGain(send, amount) {
  const key = Math.round(amount * 100);
  send.shared ??= new Map();
  if (!send.shared.has(key)) {
    const g = send.context.createGain();
    g.gain.value = key / 100;
    g.connect(send);
    send.shared.set(key, g);
  }
  return send.shared.get(key);
}

// 좌우 자리마다 패너도 하나만 — 하이햇·종소리처럼 자리가 몇 가지뿐인 소리가 같이 쓴다.
export function sharedPanner(bus, pan) {
  const key = Math.round(pan * 20);
  bus.panners ??= new Map();
  if (!bus.panners.has(key)) {
    const p = bus.context.createStereoPanner();
    p.pan.value = key / 20;
    p.connect(bus);
    bus.panners.set(key, p);
  }
  return bus.panners.get(key);
}

// ── 굽는 도중에 만들기 ──────────────────────────────────────────────────────
// Chrome은 그래프에 꽂힌 노드를 **아직 소리를 내기 전이어도** 매 순간 처리한다. 곡 전체의
// 음(노드 수만 개)을 시작 전에 다 만들어 두면 첫 마디를 구울 때도 그 전부를 돌린다 — 실제로
// 8초를 굽는 데 2번 곡의 7배 가까이 걸렸다. 그래서 OfflineAudioContext의 suspend()로 **한
// 마디마다 렌더링을 잠깐 멈추고 그 마디의 음만 만들어 넣는다.** 살아 있는 노드가 지금 울리는
// 소리 몇백 개로 줄고, 앞부분(16초)만 구울 때는 뒷부분 노드를 아예 만들지 않아 첫 소리도
// 빨라진다. 실시간 AudioContext(suspend 시각 지정이 없다)에서는 그냥 바로 만든다.
const MAKE_AHEAD = 0.02; // 마디 머리보다 이만큼 먼저 멈춰서 만든다 — 늦게 만들면 첫 음이 밀린다

// 곡을 짜는 동안 그 컨텍스트의 스케줄러 — 악기 함수들이 ctx만 받으므로 컨텍스트로 찾는다.
const schedulers = new WeakMap();
export function later(ctx, when, make) {
  const sched = schedulers.get(ctx);
  if (sched) sched.at(when, make);
  else make();
}

export function createScheduler(ctx, chunk) {
  const lazy = typeof ctx.suspend === "function" && typeof ctx.length === "number";
  const buckets = new Map();
  const at = (when, make) => {
    if (!lazy) {
      make();
      return;
    }
    const i = Math.max(0, Math.floor(when / chunk));
    if (!buckets.has(i)) buckets.set(i, []);
    buckets.get(i).push(make);
  };
  const run = (i) => {
    for (const make of buckets.get(i) ?? []) make();
    buckets.delete(i);
  };
  // 곡을 다 짠 뒤 한 번 부른다 — 첫 마디는 바로 만들고, 나머지는 마디마다 멈춰 만든다.
  const start = () => {
    if (!lazy) return;
    const end = ctx.length / ctx.sampleRate;
    run(0);
    for (const i of [...buckets.keys()].sort((a, b) => a - b)) {
      const t = i * chunk - MAKE_AHEAD;
      if (t >= end) break; // 굽는 길이 밖 — 앞부분만 구울 때는 여기서 끝난다
      ctx.suspend(t).then(() => {
        run(i);
        ctx.resume();
      });
    }
  };
  const sched = { at, start };
  schedulers.set(ctx, sched);
  return sched;
}

// ── 악기 ───────────────────────────────────────────────────────────────────

// FM 일렉트릭 피아노 — 사인파(반송파)의 주파수를 같은 높이의 사인파(변조파)로 흔들면 "탕"
// 하는 나무망치 소리가 나고, 그 흔들림(변조 지수)을 빠르게 줄이면 소리가 둥글게 가라앉는다.
// 14배 높이의 변조를 아주 짧게 한 번 더 걸어 쇠막대(tine)를 때리는 금속성 어택을 얹는다.
// 세게 칠수록(vel) 변조가 커져 밝아진다 — 진짜 건반처럼.
function keysNote(ctx, mix, when, freq, dur, vel, sends) {
  later(ctx, when, () => {
    const carrier = ctx.createOscillator();
    carrier.frequency.value = freq;
    const body = ctx.createOscillator();
    body.frequency.value = freq;
    const bodyDepth = ctx.createGain();
    bodyDepth.gain.setValueAtTime(freq * (0.9 + 1.6 * vel), when);
    bodyDepth.gain.exponentialRampToValueAtTime(freq * 0.18, when + 0.45);
    const tine = ctx.createOscillator();
    tine.frequency.value = freq * 14;
    const tineDepth = ctx.createGain();
    tineDepth.gain.setValueAtTime(freq * 0.7 * vel, when);
    tineDepth.gain.exponentialRampToValueAtTime(freq * 0.01, when + 0.05);
    body.connect(bodyDepth).connect(carrier.frequency);
    tine.connect(tineDepth).connect(carrier.frequency);
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(0, when);
    amp.gain.linearRampToValueAtTime(0.085 * vel, when + 0.004);
    amp.gain.setTargetAtTime(0.0001, when + 0.004, 1.3); // 건반을 누르고 있어도 천천히 사그라든다
    amp.gain.setTargetAtTime(0, when + dur, 0.09); // 건반을 뗀다
    carrier.connect(amp);
    route(amp, mix.keys, sends);
    const end = when + dur + 0.6;
    for (const osc of [carrier, body, tine]) {
      osc.start(when);
      osc.stop(end);
    }
  });
}

function keysChord(ctx, mix, when, voicing, dur, vel, sends, spread = 0.012) {
  // 화음을 아래에서 위로 아주 살짝 흩어 친다(롤) — 네 음이 칼같이 동시에 나면 기계 같다.
  voicing.forEach((freq, i) => keysNote(ctx, mix, when + i * spread, freq, dur - i * spread, vel * (0.92 + i * 0.04), sends));
}

// 패드 — 한 음에 톱니파 셋(-11·0·+11센트)을 좌·중·우로 벌려 넓게 깔고, 저역통과 필터가
// 코드 하나 동안 천천히 열린다. 느린 어택·릴리스가 다음 코드와 겹쳐 이음매 없이 넘어간다.
function padChord(ctx, mix, when, dur, voicing, level, cutoff, sends) {
  later(ctx, when, () => {
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.Q.value = 0.6;
    filter.frequency.setValueAtTime(cutoff * 0.6, when);
    filter.frequency.linearRampToValueAtTime(cutoff, when + dur);
    const env = ctx.createGain();
    env.gain.setValueAtTime(0, when);
    env.gain.linearRampToValueAtTime(level, when + Math.min(0.7, dur * 0.4));
    env.gain.setValueAtTime(level, when + dur);
    env.gain.linearRampToValueAtTime(0, when + dur + 0.8);
    filter.connect(env);
    route(env, mix.music, sends);
    for (const freq of voicing) {
      for (const [cents, pan] of [[-11, -0.75], [0, 0], [11, 0.75]]) {
        const osc = ctx.createOscillator();
        osc.type = "sawtooth";
        osc.frequency.value = freq * 2 * Math.pow(2, cents / 1200); // 피아노보다 한 옥타브 위
        const panner = ctx.createStereoPanner();
        panner.pan.value = pan;
        osc.connect(panner).connect(filter);
        osc.start(when);
        osc.stop(when + dur + 0.85);
      }
    }
  });
}

// 서브 베이스 — 곡 전체에 사인파 **하나**를 두고 음높이·음량만 그린다. 음이 바뀔 때 25ms
// 미끄러지고(포르타멘토), 끊김 없이 이어진다. 포화를 거쳐 배음을 얻는다(머리말 주석).
function createSub(ctx, mix, total) {
  const osc = ctx.createOscillator();
  const env = ctx.createGain();
  env.gain.setValueAtTime(0, 0);
  const drive = ctx.createWaveShaper();
  drive.curve = saturationCurve(1.8);
  const trim = ctx.createGain();
  trim.gain.value = 0.62;
  osc.connect(env).connect(drive).connect(trim).connect(mix.bass);
  osc.start(0);
  osc.stop(total);
  let last = null;
  return function subNote(when, dur, freq, level) {
    if (last === null) osc.frequency.setValueAtTime(freq, when);
    else {
      osc.frequency.setValueAtTime(last, when);
      osc.frequency.exponentialRampToValueAtTime(freq, when + 0.025);
    }
    last = freq;
    env.gain.setTargetAtTime(level, when, 0.006);
    env.gain.setTargetAtTime(0, when + dur - 0.03, 0.015);
  };
}

// 리스 베이스 — 서브 한 옥타브 위에서 넓게 디튠한 톱니 둘이 서로 맥놀이하며 으르렁거리고,
// 필터가 음마다 열렸다 닫힌다. 서브가 무게를, 이게 "움직이는 베이스"를 맡는다.
function reeseNote(ctx, mix, when, dur, freq, level) {
  later(ctx, when, () => {
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.Q.value = 3.2;
    filter.frequency.setValueAtTime(240, when);
    filter.frequency.exponentialRampToValueAtTime(950, when + Math.min(0.18, dur * 0.4));
    filter.frequency.exponentialRampToValueAtTime(320, when + dur);
    const env = ctx.createGain();
    env.gain.setValueAtTime(0, when);
    env.gain.linearRampToValueAtTime(level, when + 0.012);
    env.gain.setValueAtTime(level, when + dur - 0.03);
    env.gain.linearRampToValueAtTime(0, when + dur);
    filter.connect(env).connect(mix.bass);
    for (const cents of [-16, 16]) {
      const osc = ctx.createOscillator();
      osc.type = "sawtooth";
      osc.frequency.value = freq * 2 * Math.pow(2, cents / 1200);
      osc.connect(filter);
      osc.start(when);
      osc.stop(when + dur + 0.01);
    }
  });
}

// 목소리 리드 — 톱니파(성대)를 모음의 공명대(포먼트) 세 개에 통과시키면 "아—" 하는 목소리
// 같은 소리가 된다. 음 머리에서 첫·둘째 포먼트를 "오"에서 "아"로 옮겨 "야" 하고 여는 발음을
// 내고, 긴 음엔 늦게 들어오는 비브라토를 건다(가수가 음을 잡은 뒤에 떨듯이). 앞 음에서 이어
// 부를 때는 음높이가 미끄러진다(레가토).
function leadNote(ctx, mix, when, dur, freq, prevFreq, vel, octave = 1) {
  later(ctx, when, () => {
    const f = freq * octave;
    const voice = ctx.createGain();
    const oscs = [];
    for (const [type, cents, amount] of [["sawtooth", -5, 0.6], ["sawtooth", 5, 0.6], ["triangle", 0, 0.5]]) {
      const osc = ctx.createOscillator();
      osc.type = type;
      osc.detune.value = cents;
      if (prevFreq) {
        osc.frequency.setValueAtTime(prevFreq * octave, when);
        osc.frequency.exponentialRampToValueAtTime(f, when + 0.055);
      } else {
        osc.frequency.setValueAtTime(f, when);
      }
      const g = ctx.createGain();
      g.gain.value = amount;
      osc.connect(g).connect(voice);
      oscs.push(osc);
    }
    // 늦은 비브라토 — 0.22초 뒤부터 깊어진다. 짧은 음엔 거의 안 걸린다.
    const vibrato = ctx.createOscillator();
    vibrato.frequency.value = 5.3;
    const vibDepth = ctx.createGain();
    vibDepth.gain.setValueAtTime(0, when);
    vibDepth.gain.setValueAtTime(0, when + 0.22);
    vibDepth.gain.linearRampToValueAtTime(f * 0.007, when + 0.6);
    vibrato.connect(vibDepth);
    for (const osc of oscs) vibDepth.connect(osc.frequency);
    oscs.push(vibrato);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0, when);
    env.gain.linearRampToValueAtTime(vel, when + 0.028);
    env.gain.setValueAtTime(vel, when + dur);
    env.gain.linearRampToValueAtTime(0, when + dur + 0.14);
    const air = ctx.createBiquadFilter(); // 너무 날카로운 윗배음을 덜어 둥근 목소리로
    air.type = "lowpass";
    air.frequency.value = 5200;
    // 포먼트 [시작 Hz, 끝 Hz, Q, 세기] — "오"(520·950) → "아"(720·1200), 셋째는 고정.
    for (const [from, to, q, amount] of [[520, 720, 6, 1], [950, 1200, 8, 0.55], [2650, 2650, 10, 0.2]]) {
      const band = ctx.createBiquadFilter();
      band.type = "bandpass";
      band.Q.value = q;
      band.frequency.setValueAtTime(from, when);
      band.frequency.linearRampToValueAtTime(to, when + 0.12);
      const g = ctx.createGain();
      g.gain.value = amount * 2.4;
      voice.connect(band).connect(g).connect(env);
    }
    env.connect(air);
    route(air, mix.lead, [[mix.rev, 0.42], [mix.del, 0.3]]);
    const end = when + dur + 0.2;
    for (const osc of oscs) {
      osc.start(when);
      osc.stop(end);
    }
  });
}

// 종소리(글라스 벨) — 3.5배 높이의 변조가 정수배가 아니라서 배음이 어긋나며 유리·종 같은
// 소리가 난다. 점8분 딜레이로 좌우에 메아리친다.
function glassNote(ctx, mix, when, freq, vel, pan) {
  later(ctx, when, () => {
    const carrier = ctx.createOscillator();
    carrier.frequency.value = freq;
    const mod = ctx.createOscillator();
    mod.frequency.value = freq * 3.5;
    const depth = ctx.createGain();
    depth.gain.setValueAtTime(freq * 1.8, when);
    depth.gain.exponentialRampToValueAtTime(freq * 0.05, when + 0.2);
    mod.connect(depth).connect(carrier.frequency);
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(0, when);
    amp.gain.linearRampToValueAtTime(vel, when + 0.002);
    amp.gain.setTargetAtTime(0, when + 0.002, 0.22);
    carrier.connect(amp);
    route(amp, sharedPanner(mix.music, pan), [[mix.del, 0.5], [mix.rev, 0.4]]);
    for (const osc of [carrier, mod]) {
      osc.start(when);
      osc.stop(when + 1.05); // 0.22초 감쇠라 1초면 들리지 않는다
    }
  });
}

// ── 북 ─────────────────────────────────────────────────────────────────────
// 잡음은 시드 고정 버퍼 하나(2초)를 여러 소리가 서로 다른 자리에서 잘라 쓴다 — 타격마다 새
// 버퍼를 만들면 수천 개가 생긴다.
export function makeNoise(ctx, random) {
  const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = random() * 2 - 1;
  return buffer;
}

export function noiseHit(ctx, kit, when, length, filters, peak, tc, bus, pan = 0, sends = []) {
  const offset = kit.random() * 1.6; // 잡음 버퍼의 어디를 자를지 — 곡을 짤 때 정해 둔다(시드 고정)
  later(ctx, when, () => {
    const src = ctx.createBufferSource();
    src.buffer = kit.noise;
    let node = src;
    for (const [type, freq, q] of filters) {
      const f = ctx.createBiquadFilter();
      f.type = type;
      f.frequency.value = freq;
      if (q) f.Q.value = q;
      node = node.connect(f);
    }
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(peak, when);
    amp.gain.setTargetAtTime(0, when + 0.001, tc);
    node.connect(amp);
    route(amp, pan ? sharedPanner(bus, pan) : bus, sends);
    src.start(when, offset, length);
  });
}

function kick(ctx, kit, when, vel) {
  later(ctx, when, () => {
    const osc = ctx.createOscillator();
    osc.frequency.setValueAtTime(165, when);
    osc.frequency.exponentialRampToValueAtTime(52, when + 0.07);
    osc.frequency.exponentialRampToValueAtTime(42, when + 0.3);
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(0.95 * vel, when);
    amp.gain.setTargetAtTime(0, when + 0.06, 0.09);
    osc.connect(amp).connect(kit.mix.drums);
    osc.start(when);
    osc.stop(when + 0.5);
  });
  noiseHit(ctx, kit, when, 0.01, [["highpass", 3000]], 0.28 * vel, 0.004, kit.mix.drums); // 비터가 가죽을 치는 딸깍
  kit.kicks.push(when); // 사이드체인용 — 곡을 다 짠 뒤 한꺼번에 그린다
}

function snare(ctx, kit, when, vel) {
  later(ctx, when, () => {
    const body = ctx.createOscillator();
    body.type = "triangle";
    body.frequency.setValueAtTime(205, when);
    body.frequency.exponentialRampToValueAtTime(172, when + 0.06);
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(0.42 * vel, when);
    amp.gain.setTargetAtTime(0, when + 0.005, 0.045);
    body.connect(amp).connect(kit.mix.drums);
    body.start(when);
    body.stop(when + 0.3);
  });
  const sends = [[kit.mix.rev, 0.26 * vel]];
  noiseHit(ctx, kit, when, 0.35, [["bandpass", 1900, 0.7], ["highpass", 500]], 0.6 * vel, 0.065, kit.mix.drums, 0, sends); // 울림줄
  noiseHit(ctx, kit, when, 0.08, [["highpass", 6200]], 0.3 * vel, 0.022, kit.mix.drums); // 딱 하는 크랙
}

function hat(ctx, kit, when, vel, open = false) {
  const pan = (kit.random() - 0.5) * 0.36;
  noiseHit(ctx, kit, when, open ? 0.45 : 0.06, [["highpass", 7600], ["bandpass", 10500, 0.6]],
    (open ? 0.2 : 0.15) * vel * (0.9 + kit.random() * 0.2), open ? 0.1 : 0.013, kit.mix.drums, pan, [[kit.mix.rev, open ? 0.12 : 0.04]]);
}

function shaker(ctx, kit, when, vel) {
  noiseHit(ctx, kit, when, 0.07, [["bandpass", 5600, 1.3]], 0.09 * vel * (0.85 + kit.random() * 0.3), 0.022, kit.mix.drums, 0.38);
}

function crash(ctx, kit, when, level) {
  noiseHit(ctx, kit, when, 2.6, [["highpass", 3600], ["peaking", 7800, 0.8]], level, 0.75, kit.mix.drums, 0, [[kit.mix.rev, 0.3]]);
}

// 드롭 첫 박의 "쿵" — 서브가 낮게 떨어지며 길게 운다.
function impact(ctx, kit, when) {
  later(ctx, when, () => {
    const osc = ctx.createOscillator();
    osc.frequency.setValueAtTime(78, when);
    osc.frequency.exponentialRampToValueAtTime(30, when + 1.3);
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(0.45, when);
    amp.gain.setTargetAtTime(0, when + 0.05, 0.4);
    osc.connect(amp).connect(kit.mix.drums);
    osc.start(when);
    osc.stop(when + 2);
    crash(ctx, kit, when, 0.16);
  });
}

// 라이저 — 잡음의 띠가 낮은 데서 높은 데로 쓸려 올라가며 커진다. 톱니 한 줄이 함께 올라가
// 음정감 있는 긴장을 더한다. 드롭 직전까지 쌓고 끝에서 끊는다.
function riser(ctx, kit, from, to, level) {
  later(ctx, from, () => {
    const src = ctx.createBufferSource();
    src.buffer = kit.noise;
    src.loop = true;
    const band = ctx.createBiquadFilter();
    band.type = "bandpass";
    band.Q.value = 1.6;
    band.frequency.setValueAtTime(320, from);
    band.frequency.exponentialRampToValueAtTime(9500, to);
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(0.0001, from);
    amp.gain.exponentialRampToValueAtTime(level, to - 0.02);
    amp.gain.linearRampToValueAtTime(0, to);
    src.connect(band).connect(amp);
    route(amp, kit.mix.music, [[kit.mix.rev, 0.5]]);
    src.start(from);
    src.stop(to);
    const saw = ctx.createOscillator();
    saw.type = "sawtooth";
    saw.frequency.setValueAtTime(hz("F2"), from);
    saw.frequency.exponentialRampToValueAtTime(hz("F5"), to);
    const tone = ctx.createBiquadFilter();
    tone.type = "lowpass";
    tone.frequency.value = 2600;
    const sawAmp = ctx.createGain();
    sawAmp.gain.setValueAtTime(0.0001, from);
    sawAmp.gain.exponentialRampToValueAtTime(level * 0.18, to - 0.02);
    sawAmp.gain.linearRampToValueAtTime(0, to);
    saw.connect(tone).connect(sawAmp);
    route(sawAmp, kit.mix.music, [[kit.mix.rev, 0.4]]);
    saw.start(from);
    saw.stop(to);
  });
}

// 다운리프터 — 드롭이 끝나고 브레이크로 내려앉을 때 잡음이 위에서 아래로 쓸려 내려간다.
function downlifter(ctx, kit, when, length, level) {
  later(ctx, when, () => {
    const src = ctx.createBufferSource();
    src.buffer = kit.noise;
    src.loop = true;
    const band = ctx.createBiquadFilter();
    band.type = "bandpass";
    band.Q.value = 1.2;
    band.frequency.setValueAtTime(8000, when);
    band.frequency.exponentialRampToValueAtTime(250, when + length);
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(level, when);
    amp.gain.exponentialRampToValueAtTime(0.0001, when + length);
    src.connect(band).connect(amp);
    route(amp, kit.mix.music, [[kit.mix.rev, 0.5]]);
    src.start(when);
    src.stop(when + length);
  });
}

// 한 마디의 북. pattern은 위 BEAT_*, opts.hats/opts.shaker/opts.openHat으로 겹을 고른다.
function drumBar(ctx, kit, barStart, pattern, opts, g) {
  const at = (step) => barStart + step * g.sixteenth;
  for (const step of pattern.kick) kick(ctx, kit, at(step), step === 0 ? 1 : 0.85);
  pattern.snare.forEach((step, i) => {
    // 필인은 뒤로 갈수록 세진다(몰아치기).
    const vel = pattern.roll && i >= 2 ? 0.35 + (i - 2) * 0.17 : 1;
    snare(ctx, kit, at(step), vel);
  });
  for (const [step, vel] of pattern.ghost) snare(ctx, kit, at(step), vel);
  if (opts.hats) {
    for (let step = 0; step < 16; step++) {
      if (opts.openHat && step === 14) {
        hat(ctx, kit, at(step), 0.8, true);
        continue;
      }
      if (opts.hats === "eighths" && step % 2 === 1) continue;
      hat(ctx, kit, at(step), HAT_VEL[step % 4] * (opts.hatLevel ?? 1));
    }
  }
  if (opts.shaker) {
    for (let step = 0; step < 16; step++) shaker(ctx, kit, at(step), step % 2 === 0 ? 0.55 : 1);
  }
}

// ── 곡 짜기 ─────────────────────────────────────────────────────────────────

// 진행 8마디를 stretch배로 늘려 그 안의 코드 자리를 돌려준다(브레이크는 2배 — 한 코드가 두
// 마디). 각 항목: { t, dur, bass, voicing, bar(진행 안 마디 0~7), half(마디 안 두 번째 코드인가) }.
function chordsOf(startBar, stretch, g) {
  const out = [];
  let t = startBar * g.bar;
  PROG.forEach((bar, barIndex) => {
    bar.forEach((seg, segIndex) => {
      const dur = seg.beats * g.beat * stretch;
      out.push({ t, dur, bass: seg.bass, voicing: seg.voicing, bar: barIndex, half: segIndex > 0 });
      t += dur;
    });
  });
  return out;
}

// 멜로디 한 구절(8마디)을 리드로 부른다. 앞 음과 16분음표 하나 안쪽으로 이어지면 레가토.
function singPhrase(ctx, mix, startBar, hook, g, vel, octave = 1) {
  let prevEnd = -1;
  let prevFreq = null;
  for (const [bar, step, len, note] of hook) {
    const when = (startBar + bar) * g.bar + step * g.sixteenth;
    const freq = hz(note);
    const legato = prevFreq && when - prevEnd < g.sixteenth * 1.01;
    leadNote(ctx, mix, when, len * g.sixteenth * 0.94, freq, legato ? prevFreq : null, vel, octave);
    prevEnd = when + len * g.sixteenth;
    prevFreq = freq;
  }
}

// 종소리 아르페지오 — 피아노 보이싱을 두 옥타브 위에서 8분음표(또는 4분음표)로 짚는다.
const GLASS_ORDER = [0, 2, 1, 3, 0, 2, 3, 1];
function glassArp(ctx, mix, chord, g, vel, every = 2) {
  const steps = Math.round(chord.dur / g.sixteenth);
  for (let s = 0, i = 0; s < steps; s += every, i++) {
    const freq = chord.voicing[GLASS_ORDER[i % GLASS_ORDER.length]] * 4;
    glassNote(mix.music.context, mix, chord.t + s * g.sixteenth, freq, vel * (s % 8 === 0 ? 1 : 0.75), i % 2 === 0 ? -0.45 : 0.45);
  }
}

// 사이드체인 — 킥이 칠 때마다 음량을 depth까지 눌렀다가 풀어 준다. 시각 순서대로 그려야 해서
// (AudioParam 예약은 시간순이어야 한다) 곡을 다 짠 뒤 모아 둔 킥 시각으로 한 번에 그린다.
export function applyDucking(param, kicks, depth, recover) {
  param.setValueAtTime(1, 0);
  for (const t of kicks) {
    param.setValueAtTime(1, t);
    param.linearRampToValueAtTime(depth, t + 0.008);
    param.setTargetAtTime(1, t + 0.008, recover);
  }
}

function composeAfterglow(ctx, g) {
  const sched = createScheduler(ctx, g.bar);
  const random = seededRandom(0xa17e6104);
  const mix = createMix(ctx, g, random);
  const kit = { mix, noise: makeNoise(ctx, random), random, kicks: [] };
  const total = g.bar * BARS;
  const subNote = createSub(ctx, mix, total + TAIL_SECONDS);
  const T = (bar, step = 0) => bar * g.bar + step * g.sixteenth;
  const keySends = (rev, del = 0) => [[mix.rev, rev], [mix.del, del]];
  const padSends = [[mix.rev, 0.45]];

  // 곡 내내 깔리는 아주 옅은 "공기" — 고역 잡음 한 줄. 조용한 구간에서만 살짝 올라온다.
  const air = ctx.createBufferSource();
  air.buffer = kit.noise;
  air.loop = true;
  const airBand = ctx.createBiquadFilter();
  airBand.type = "bandpass";
  airBand.frequency.value = 7200;
  airBand.Q.value = 0.5;
  const airAmp = ctx.createGain();
  airAmp.gain.setValueAtTime(0.012, 0);
  airAmp.gain.setValueAtTime(0.012, T(16));
  airAmp.gain.linearRampToValueAtTime(0.004, T(16) + 0.5);
  airAmp.gain.setValueAtTime(0.004, T(40));
  airAmp.gain.linearRampToValueAtTime(0.014, T(40) + 1);
  airAmp.gain.setValueAtTime(0.014, T(56));
  airAmp.gain.linearRampToValueAtTime(0.004, T(56) + 0.5);
  airAmp.gain.setValueAtTime(0.004, T(80));
  airAmp.gain.linearRampToValueAtTime(0.012, T(84));
  air.connect(airBand).connect(airAmp);
  route(airAmp, mix.music, [[mix.rev, 0.3]]);
  air.start(0);
  air.stop(total + TAIL_SECONDS);

  const drumFreq = mix.drumFilter.frequency;
  let beatIndex = 0;
  const nextBeat = (barInPhrase) => (barInPhrase === 7 ? BEAT_FILL : (beatIndex++ % 2 === 0 ? BEAT_A : BEAT_B));

  // 드롭의 베이스 리듬 — 킥(0·10칸)과 같은 자리에서 서브와 리스가 함께 친다. 한 마디에 코드가
  // 둘이면(8마디) 각 코드 머리에서 친다.
  // level은 서브의 세기 — 서브는 귀보다 음량계에 크게 잡혀서(저역이 에너지를 다 가져간다)
  // 북보다 살짝 아래로 둔다. 리스는 노트북 스피커에서도 들리는 베이스의 몸통이다.
  const dropBass = (chord, level = 0.3) => {
    if (chord.half || PROG[chord.bar].length > 1) {
      const steps = Math.round(chord.dur / g.sixteenth);
      subNote(chord.t, steps * g.sixteenth * 0.9, chord.bass, level);
      reeseNote(ctx, mix, chord.t, steps * g.sixteenth * 0.85, chord.bass, 0.07);
      return;
    }
    subNote(chord.t, g.sixteenth * 9, chord.bass, level);
    reeseNote(ctx, mix, chord.t, g.sixteenth * 8, chord.bass, 0.07);
    subNote(chord.t + g.sixteenth * 10, g.sixteenth * 5.5, chord.bass, level * 0.92);
    reeseNote(ctx, mix, chord.t + g.sixteenth * 10, g.sixteenth * 5, chord.bass * (chord.bar % 2 ? 1.5 : 1), 0.06);
  };

  // 드롭의 피아노 — 1박에 길게, 2박 뒤(6칸)와 4박(12칸)에 짧게 다시 친다. 이 엇박 컴핑이
  // 북의 투스텝과 맞물려 굴러간다.
  const dropKeys = (chord) => {
    if (PROG[chord.bar].length > 1) {
      keysChord(ctx, mix, chord.t, chord.voicing, chord.dur * 0.95, 0.75, keySends(0.28));
      return;
    }
    keysChord(ctx, mix, chord.t, chord.voicing, g.sixteenth * 5.5, 0.8, keySends(0.28));
    keysChord(ctx, mix, chord.t + g.sixteenth * 6, chord.voicing, g.sixteenth * 3.5, 0.55, keySends(0.28));
    keysChord(ctx, mix, chord.t + g.sixteenth * 12, chord.voicing, g.sixteenth * 3.5, 0.62, keySends(0.28));
  };

  // ── 1. 인트로(0~15마디) ─────────────────────────────────────────────
  // 앞 8마디: 피아노가 화음을 길게, 패드가 천천히 열리고, 서브가 코드마다 부풀었다 가라앉는다.
  // 뒤 8마디: 닫힌 필터 너머에서 북이 들어와 8마디에 걸쳐 열리고, 끝 2마디에서 라이저·필인.
  for (let p = 0; p < 2; p++) {
    const start = p * 8;
    for (const chord of chordsOf(start, 1, g)) {
      keysChord(ctx, mix, chord.t, chord.voicing, chord.dur * 0.98, p === 0 ? 0.55 : 0.62, keySends(0.4, 0.14), 0.03);
      if (p === 1 && !chord.half && PROG[chord.bar].length === 1) {
        keysChord(ctx, mix, chord.t + g.sixteenth * 10, chord.voicing, g.sixteenth * 5, 0.42, keySends(0.4, 0.14));
      }
      padChord(ctx, mix, chord.t, chord.dur, chord.voicing, p === 0 ? 0.011 : 0.013, p === 0 ? 1300 : 1900, padSends);
      if (p === 0) subNote(chord.t, chord.dur * 0.96, chord.bass, 0.08); // 도입은 바닥만 살짝 받친다
      else dropBass(chord, 0.22);
      glassArp(ctx, mix, chord, g, p === 0 ? 0.02 : 0.026, p === 0 ? 4 : 2);
    }
  }
  drumFreq.setValueAtTime(20000, 0);
  drumFreq.setValueAtTime(200, T(8));
  drumFreq.exponentialRampToValueAtTime(15000, T(16) - 0.01);
  drumFreq.setValueAtTime(20000, T(16));
  for (let b = 8; b < 16; b++) {
    const pattern = b === 15 ? BEAT_FILL : nextBeat(b - 8);
    drumBar(ctx, kit, T(b), pattern, { hats: "sixteenths", hatLevel: 0.8 }, g);
  }
  riser(ctx, kit, T(14), T(16), 0.07);

  // ── 2. 드롭 A(16~39마디) — 훅 A · 훅 B · 훅 A ─────────────────────────
  const drop = (startBar, variant) => {
    impact(ctx, kit, T(startBar));
    const hooks = variant === "B" ? [HOOK_A, HOOK_B, HOOK_B] : [HOOK_A, HOOK_B, HOOK_A];
    for (let p = 0; p < 3; p++) {
      const phraseBar = startBar + p * 8;
      if (p > 0) crash(ctx, kit, T(phraseBar), 0.09);
      for (const chord of chordsOf(phraseBar, 1, g)) {
        dropKeys(chord);
        padChord(ctx, mix, chord.t, chord.dur, chord.voicing, 0.014, 2600, padSends);
        dropBass(chord);
        if (variant === "B") glassArp(ctx, mix, chord, g, 0.03, 2);
      }
      for (let b = 0; b < 8; b++) {
        const last = p === 2 && b === 7;
        const pattern = last && variant === "A" ? BEAT_A : nextBeat(b);
        drumBar(ctx, kit, T(phraseBar + b), pattern, {
          hats: "sixteenths", openHat: b % 2 === 1, shaker: variant === "B" && b % 4 !== 3,
        }, g);
      }
      singPhrase(ctx, mix, phraseBar, hooks[p], g, 0.1);
      // 드롭 B의 마지막 구절은 한 옥타브 아래를 겹쳐 부른다 — 합창처럼 두꺼워지는 마무리.
      if (variant === "B" && p === 2) singPhrase(ctx, mix, phraseBar, hooks[p], g, 0.05, 0.5);
    }
  };
  drop(16, "A");

  // ── 3. 브레이크(40~55마디) ───────────────────────────────────────────
  // 진행을 두 배로 늘려(한 코드가 두 마디) 피아노가 훅을 반 빠르기로 혼자 노래한다 — 같은
  // 멜로디가 발라드처럼 들린다. 뒤 8마디에서 하프타임 북이 필터 너머로 들어오고, 끝 4마디는
  // 라이저, 마지막 두 박은 모든 게 멎는 "숨 멈춤" 뒤에 드롭 B가 터진다.
  downlifter(ctx, kit, T(40), g.bar * 2, 0.06);
  crash(ctx, kit, T(40), 0.1);
  for (const chord of chordsOf(40, 2, g)) {
    keysChord(ctx, mix, chord.t, chord.voicing, chord.dur * 0.97, 0.45, keySends(0.45, 0.1), 0.035);
    padChord(ctx, mix, chord.t, chord.dur, chord.voicing, 0.013, 1500, padSends);
    // 마지막 두 박(숨 멈춤)에는 베이스를 끊는다.
    const end = Math.min(chord.t + chord.dur, T(56) - g.beat * 2);
    if (end > chord.t + 0.1) subNote(chord.t, (end - chord.t) * 0.97, chord.bass, 0.11);
    if (chord.t < T(48)) glassArp(ctx, mix, chord, g, 0.018, 4);
  }
  // 피아노 독주 — 훅 A를 반 빠르기로. 가장 마지막 음은 숨 멈춤 전에 끊는다.
  for (const [bar, step, len, note] of HOOK_A) {
    const when = T(40) + (bar * 16 + step) * 2 * g.sixteenth;
    const dur = Math.min(len * 2 * g.sixteenth * 0.95, T(56) - g.beat * 2 - when);
    if (dur > 0.05) keysNote(ctx, mix, when, hz(note) * 2, dur, 0.85, keySends(0.5, 0.22));
  }
  drumFreq.setValueAtTime(320, T(48));
  drumFreq.exponentialRampToValueAtTime(16000, T(55));
  const halftime = { kick: [0], snare: [8], ghost: [[11, 0.1], [14, 0.08]] };
  for (let b = 48; b < 56; b++) {
    if (b < 52) drumBar(ctx, kit, T(b), halftime, { hats: "eighths", hatLevel: 0.7 }, g);
    else if (b < 55) drumBar(ctx, kit, T(b), b % 2 ? BEAT_B : BEAT_A, { hats: "sixteenths", hatLevel: 0.85 }, g);
    else {
      // 마지막 마디 — 앞 두 박은 스네어가 16분음표로 몰아치고, 뒤 두 박은 침묵.
      for (let s = 0; s < 8; s++) snare(ctx, kit, T(b, s), 0.3 + s * 0.09);
    }
  }
  riser(ctx, kit, T(52), T(56) - g.beat * 2, 0.08);
  drumFreq.setValueAtTime(20000, T(56));

  // ── 4. 드롭 B(56~79마디) — 종소리·셰이커가 더해지고, 마지막은 훅 B를 옥타브로 ─────
  drop(56, "B");

  // ── 5. 아웃트로(80~87마디) ───────────────────────────────────────────
  // 북이 4마디에 걸쳐 닫히며 멀어지고, 피아노·패드·종소리만 남아 인트로 첫 마디로 이어진다.
  crash(ctx, kit, T(80), 0.1);
  for (const chord of chordsOf(80, 1, g)) {
    keysChord(ctx, mix, chord.t, chord.voicing, chord.dur * 0.98, 0.55, keySends(0.42, 0.16), 0.03);
    padChord(ctx, mix, chord.t, chord.dur, chord.voicing, 0.012, 1500, padSends);
    subNote(chord.t, chord.dur * 0.96, chord.bass, chord.bar < 4 ? 0.14 : 0.09);
    glassArp(ctx, mix, chord, g, 0.022, chord.bar < 4 ? 2 : 4);
  }
  // 마지막 구절 머리 두 마디를 메아리처럼 한 번 더 — 작게, 딜레이에 실려 멀어진다.
  singPhrase(ctx, mix, 80, HOOK_A.filter(([bar]) => bar < 2), g, 0.05);
  drumFreq.setValueAtTime(20000, T(80));
  drumFreq.exponentialRampToValueAtTime(260, T(84));
  for (let b = 80; b < 84; b++) {
    drumBar(ctx, kit, T(b), { kick: [0, 10], snare: b < 82 ? [4, 12] : [], ghost: [] }, { hats: "sixteenths", hatLevel: 0.7 }, g);
  }

  // 킥을 다 찍었으니 사이드체인을 그린다 — 화성은 깊고 느리게, 베이스는 짧고 빠르게.
  kit.kicks.sort((a, b) => a - b);
  applyDucking(mix.duckMusic.gain, kit.kicks, 0.5, 0.075);
  applyDucking(mix.duckBass.gain, kit.kicks, 0.3, 0.035);
  sched.start(); // 첫 마디의 음을 만들고, 나머지는 굽는 도중 마디마다 만든다
}

// menuSound.js의 MENU_TRACKS에 그대로 들어가는 곡 정보. tail은 곡 끝의 잔향 꼬리 길이 —
// menuSound.js가 이만큼 더 구워 곡 앞머리에 겹쳐 넣는다(반복 이음매에서 잔향이 끊기지 않게).
export const AFTERGLOW_TRACK = {
  id: "afterglow",
  name: "DUELS (AFTERGLOW)",
  bpm: BPM,
  bars: BARS,
  cycles: 1,
  tail: TAIL_SECONDS,
  compose: composeAfterglow,
};
