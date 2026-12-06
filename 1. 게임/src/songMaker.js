// 노래 만들기 — 관리자 페이지에서 만든 곡(0. 설계/23. 노래 만들기.md)을 소리로 바꾸는 엔진.
//
// 사용자 요청 — "노래를 관리자 페이지에서 직접 만들 수 있게". 관리자 페이지의 편집기(3. 서버/admin/songEditor.js)와
// 게임(src/menuSound.js)이 **이 파일 하나를 같이 쓴다** — 편집기에서 미리 들은 소리와 메뉴에서 나는 소리가 샘플 하나까지
// 같게. 앞의 여덟 곡처럼 외부 음원 없이 Web Audio로 합성하고, menuSound.js가 OfflineAudioContext로 한 번 구워 반복 재생한다.
//
// ── 곡 데이터(JSON) ──────────────────────────────────────────────────────────
// 서버(3. 서버/songs.py)가 같은 규칙으로 다시 검사한다 — 모든 접속자의 게임이 이 데이터로 곡을 굽기 때문이다.
//   { name, bpm, bars, key(0=C … 11=B), scale, swing(0~60), reverb(0~100), delay(0~100),
//     lead:   { inst, vol, notes: [[칸, 길이, MIDI 번호], …] },
//     bass:   { inst, vol, notes: [[칸, 길이, MIDI 번호], …] },
//     chords: { inst, style, vol, sevenths, bars: [도수(0 = 쉼, 1 ~ 7) — 마디마다 하나] },
//     drums:  { kit, vol, kick: [칸, …], snare: […], clap: […], hat: […], open: […] } }
// 칸은 16분음표 하나이고 곡 처음부터 센다(0 ~ 마디 × 16 - 1). 한 바퀴(bars 마디)를 메뉴에서 이음매 없이 되풀이한다.
//
// ── 화음은 "도수"로 적는다 ───────────────────────────────────────────────────
// 마디마다 C · Am 같은 이름 대신 음계의 몇 번째 화음(1 ~ 7)인지를 적는다. 그래서 조(key)나 음계를 바꾸면 화음 진행이
// 통째로 따라 옮겨 간다 — 진행은 그대로 두고 분위기(장조 ↔ 단조)만 바꿔 볼 수 있다. 펜타토닉처럼 다섯 음짜리 음계는
// 화음을 쌓을 일곱 음이 없어 바탕 음계(장조 · 단조)에서 쌓는다(SCALES의 chordScale).
//
// 멜로디 · 베이스는 MIDI 번호(반음)로 적는다 — 음계 밖 음(경과음 · 블루노트)도 찍을 수 있어야 해서다. 편집기는 음계 안
// 음을 밝게, 밖의 음을 어둡게 칠해 길잡이만 한다.

import { SONG_MAKER } from "./config.js";
import { seededRandom, makeReverbImpulse, saturationCurve } from "./musicAfterglow.js";

export const SONG_ID_RE = /^song-[0-9a-f]{8}$/;
export const isSongId = (id) => typeof id === "string" && SONG_ID_RE.test(id);

// 반복 이음매에서 넘치는 잔향 · 딜레이 꼬리 — menuSound.js가 이만큼 더 구워 앞머리에 겹친다(wrapTail).
const TAIL_SECONDS = 3;
// 전체 음량 — 1 ~ 8번 곡과 같은 크기로 들리게 맞췄다(0. 설계/23. 노래 만들기.md "음량").
const MASTER_GAIN = 0.58;

export const NOTE_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
export const midiName = (midi) => `${NOTE_NAMES[midi % 12]}${Math.floor(midi / 12) - 1}`;
const mtof = (midi) => 440 * Math.pow(2, (midi - 69) / 12);

// 음계 — steps는 으뜸음에서 몇 반음 위인가. chordScale은 화음을 쌓을 일곱 음 음계다(위 머리말).
const MAJOR = [0, 2, 4, 5, 7, 9, 11];
const MINOR = [0, 2, 3, 5, 7, 8, 10];
export const SCALES = [
  { id: "major", label: "장조", steps: MAJOR, chordScale: MAJOR },
  { id: "minor", label: "단조", steps: MINOR, chordScale: MINOR },
  { id: "dorian", label: "도리안", steps: [0, 2, 3, 5, 7, 9, 10], chordScale: [0, 2, 3, 5, 7, 9, 10] },
  { id: "harmonicMinor", label: "화성단음계", steps: [0, 2, 3, 5, 7, 8, 11], chordScale: [0, 2, 3, 5, 7, 8, 11] },
  { id: "pentaMajor", label: "장조 펜타토닉", steps: [0, 2, 4, 7, 9], chordScale: MAJOR },
  { id: "pentaMinor", label: "단조 펜타토닉", steps: [0, 3, 5, 7, 10], chordScale: MINOR },
];

// 음색 — id는 저장되는 값이라 바꾸지 않는다(서버 3. 서버/songs.py와 같은 목록). label만 화면에 보인다.
export const LEAD_INSTRUMENTS = [
  { id: "saw", label: "신스 리드" },
  { id: "square", label: "8비트" },
  { id: "pluck", label: "플럭" },
  { id: "bell", label: "벨" },
  { id: "flute", label: "플루트" },
];
export const BASS_INSTRUMENTS = [
  { id: "sub", label: "서브 베이스" },
  { id: "saw", label: "톱니 베이스" },
  { id: "pluck", label: "플럭 베이스" },
  { id: "square", label: "8비트 베이스" },
];
export const CHORD_INSTRUMENTS = [
  { id: "pad", label: "패드" },
  { id: "piano", label: "일렉 피아노" },
  { id: "organ", label: "오르간" },
  { id: "stab", label: "신스 스탭" },
];
// 화음을 마디 안에서 어떤 리듬으로 치나.
export const CHORD_STYLES = [
  { id: "hold", label: "길게" },
  { id: "beats", label: "4분음표" },
  { id: "offbeat", label: "뒷박" },
  { id: "pulse", label: "8분음표" },
  { id: "arp", label: "아르페지오" },
];
export const DRUM_KITS = [
  { id: "electro", label: "전자" },
  { id: "acoustic", label: "어쿠스틱" },
  { id: "chip", label: "8비트" },
];
// 위에서 아래로 편집기의 줄 순서다.
export const DRUM_ROWS = [
  { id: "open", label: "오픈 하이햇" },
  { id: "hat", label: "하이햇" },
  { id: "clap", label: "클랩" },
  { id: "snare", label: "스네어" },
  { id: "kick", label: "킥" },
];

const ids = (list) => list.map((x) => x.id);
export const scaleById = (id) => SCALES.find((x) => x.id === id) ?? SCALES[1];

// ── 새 곡 ─────────────────────────────────────────────────────────────────
// 빈 화면보다 바로 소리가 나는 출발점이 낫다 — A단조 i-VI-III-VII(Am-F-C-G) 화음, 사박자 비트, 3-3-2 베이스를 깔아 두고
// 멜로디는 비워 둔다(만드는 사람이 채운다).
export function newSong() {
  const bars = 4;
  const roots = [33, 29, 36, 31]; // A1 · F1 · C2 · G1
  const bassNotes = [];
  roots.forEach((root, b) => {
    for (const [s, len] of [[0, 3], [3, 3], [6, 2], [8, 3], [11, 3], [14, 2]]) bassNotes.push([b * 16 + s, len, root]);
  });
  const every = (offsets) => Array.from({ length: bars }, (_, b) => offsets.map((s) => b * 16 + s)).flat();
  return {
    name: "새 노래",
    bpm: SONG_MAKER.bpm.value,
    bars,
    key: 9, // A
    scale: "minor",
    swing: 0,
    reverb: 35,
    delay: 25,
    lead: { inst: "saw", vol: 80, notes: [] },
    bass: { inst: "sub", vol: 80, notes: bassNotes },
    chords: { inst: "pad", style: "hold", vol: 70, sevenths: false, bars: [1, 6, 3, 7] },
    drums: { kit: "electro", vol: 80, kick: every([0, 4, 8, 12]), snare: [], clap: every([4, 12]), hat: every([2, 6, 10, 14]), open: [] },
  };
}

// ── 데이터 정리 ───────────────────────────────────────────────────────────
// 서버가 이미 검사해 보내지만, 게임은 받은 값을 한 번 더 정리해 쓴다(옛 형식 · 빠진 칸이 있어도 굽다가 죽지 않게).
// 규칙은 3. 서버/songs.py의 clean_song과 같다 — 거기서는 틀리면 거절하고, 여기서는 틀린 칸만 버린다.
export function normalizeSong(raw) {
  const s = raw && typeof raw === "object" ? raw : {};
  const L = SONG_MAKER;
  const int = (v, lo, hi, def) => (Number.isInteger(v) && v >= lo && v <= hi ? v : def);
  const pick = (v, list, def) => (ids(list).includes(v) ? v : def);
  const part = (p) => (p && typeof p === "object" ? p : {});
  const bars = L.barChoices.includes(s.bars) ? s.bars : 4;
  const total = bars * L.stepsPerBar;
  const notes = (list, [lo, hi]) => (Array.isArray(list) ? list : [])
    .filter((n) => Array.isArray(n) && n.length === 3 && n.every(Number.isInteger)
      && n[0] >= 0 && n[0] < total && n[1] >= 1 && n[0] + n[1] <= total && n[2] >= lo && n[2] <= hi)
    .slice(0, L.maxNotes)
    .map((n) => [n[0], n[1], n[2]]);
  const steps = (list) => [...new Set((Array.isArray(list) ? list : []).filter((x) => Number.isInteger(x) && x >= 0 && x < total))]
    .sort((a, b) => a - b);
  const lead = part(s.lead);
  const bass = part(s.bass);
  const chords = part(s.chords);
  const drums = part(s.drums);
  const chordBars = Array.isArray(chords.bars) ? chords.bars : [];
  const out = {
    name: typeof s.name === "string" && s.name.trim() ? s.name.trim().slice(0, L.maxNameLength) : "새 노래",
    bpm: int(s.bpm, L.bpm.min, L.bpm.max, L.bpm.value),
    bars,
    key: int(s.key, 0, 11, 0),
    scale: pick(s.scale, SCALES, "minor"),
    swing: int(s.swing, 0, L.maxSwing, 0),
    reverb: int(s.reverb, 0, 100, 30),
    delay: int(s.delay, 0, 100, 20),
    lead: { inst: pick(lead.inst, LEAD_INSTRUMENTS, "saw"), vol: int(lead.vol, 0, 100, 80), notes: notes(lead.notes, L.leadRange) },
    bass: { inst: pick(bass.inst, BASS_INSTRUMENTS, "sub"), vol: int(bass.vol, 0, 100, 80), notes: notes(bass.notes, L.bassRange) },
    chords: {
      inst: pick(chords.inst, CHORD_INSTRUMENTS, "pad"),
      style: pick(chords.style, CHORD_STYLES, "hold"),
      vol: int(chords.vol, 0, 100, 70),
      sevenths: chords.sevenths === true,
      bars: Array.from({ length: bars }, (_, b) => int(chordBars[b], 0, 7, 0)),
    },
    drums: { kit: pick(drums.kit, DRUM_KITS, "electro"), vol: int(drums.vol, 0, 100, 80) },
  };
  for (const row of ids(DRUM_ROWS)) out.drums[row] = steps(drums[row]);
  return out;
}

// ── 화음 ─────────────────────────────────────────────────────────────────
// 도수(1 ~ 7)의 화음 구성음 — 으뜸음 기준 반음 수(0 ~ 23). sevenths면 7음까지 네 음.
function chordIntervals(song, degree) {
  const scale = scaleById(song.scale).chordScale;
  const i = degree - 1;
  const count = song.chords?.sevenths ? 4 : 3;
  return Array.from({ length: count }, (_, k) => {
    const j = i + k * 2;
    return scale[j % 7] + 12 * Math.floor(j / 7);
  });
}

const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII"];
// 화음 이름 — 편집기의 줄 이름("vi · Am")에 쓴다. 3음 · 5음 · 7음의 간격으로 장 · 단 · 감 · 증을 가린다.
export function chordInfo(song, degree) {
  const t = chordIntervals(song, degree);
  const third = t[1] - t[0];
  const fifth = t[2] - t[0];
  const seventh = t.length > 3 ? t[3] - t[0] : null;
  const quality = third === 4 ? (fifth === 8 ? "aug" : "maj") : fifth === 6 ? "dim" : "min";
  const root = NOTE_NAMES[(song.key + t[0]) % 12];
  const numeral = quality === "min" || quality === "dim" ? ROMAN[degree - 1].toLowerCase() : ROMAN[degree - 1];
  // [이름 뒤에 붙는 것, 로마 숫자 뒤에 붙는 것]
  const SUFFIX = {
    maj: ["", ""], min: ["m", ""], dim: ["dim", "°"], aug: ["aug", "+"],
    maj11: ["maj7", "maj7"], maj10: ["7", "7"], min10: ["m7", "7"], min11: ["m(maj7)", "(maj7)"],
    dim10: ["m7♭5", "ø7"], dim9: ["dim7", "°7"], aug11: ["+maj7", "+maj7"], aug10: ["+7", "+7"],
  };
  const [nameSuffix, romanSuffix] = SUFFIX[seventh == null ? quality : `${quality}${seventh}`] ?? ["7", "7"];
  return { roman: numeral + romanSuffix, name: root + nameSuffix };
}

// 화음을 실제 건반 위치(MIDI)에 놓는다 — 자리바꿈 가운데 **앞 화음과 가장 가까운 것**을 고른다(보이스 리딩). 화음이 바뀔 때
// 손이 크게 뛰지 않아 진행이 미끄러지듯 이어진다. 52(E3) ~ 79(G5) 안에서만 고른다.
function voiceChord(song, degree, previousCenter) {
  const intervals = chordIntervals(song, degree);
  const classes = intervals.map((x) => (song.key + x) % 12);
  let best = null;
  for (let rot = 0; rot < classes.length; rot++) {
    const order = classes.slice(rot).concat(classes.slice(0, rot));
    for (let base = 48; base < 64; base++) {
      if (base % 12 !== order[0]) continue;
      const notes = [base];
      for (let k = 1; k < order.length; k++) {
        let n = notes[k - 1] + 1;
        while (n % 12 !== order[k]) n++;
        notes.push(n);
      }
      if (notes[0] < 52 || notes[notes.length - 1] > 79) continue;
      const center = notes.reduce((a, b) => a + b, 0) / notes.length;
      const score = Math.abs(center - previousCenter);
      if (!best || score < best.score) best = { notes, score, center };
    }
  }
  return best ?? { notes: intervals.map((x) => 60 + ((song.key + x) % 12)), center: 64 };
}

// 마디별 화음 음 — 0(쉼)인 마디는 null.
function chordVoicings(song) {
  let center = 64;
  return song.chords.bars.map((degree) => {
    if (!degree) return null;
    const v = voiceChord(song, degree, center);
    center = v.center;
    return v.notes;
  });
}

// 화음 리듬 — [마디 안의 칸, 길이(칸), 아르페지오면 몇 번째 음]. 길게(hold)는 아래 composeSong이 같은 화음이 이어지는 마디를 묶는다.
function chordHits(style, toneCount) {
  switch (style) {
    case "beats": return [0, 4, 8, 12].map((s) => [s, 3]);
    case "offbeat": return [2, 6, 10, 14].map((s) => [s, 1.6]);
    case "pulse": return [0, 2, 4, 6, 8, 10, 12, 14].map((s) => [s, 1.4]);
    case "arp": {
      // 위로 올라가는 아르페지오 — 화음 음을 차례로 짚고 맨 위에 근음 옥타브를 얹는다(세 음이면 한 박에 한 바퀴).
      const seq = Array.from({ length: toneCount + 1 }, (_, k) => k);
      return Array.from({ length: 16 }, (_, s) => [s, 0.9, seq[s % seq.length]]);
    }
    default: return [[0, 16]];
  }
}

// ── 소리 부품 ─────────────────────────────────────────────────────────────
// 음량 곡선(ADSR) — a 올라가기, d 내려가기, s 버티는 크기(최고의 몇 배), r 놓은 뒤 사라지기. 아주 짧은 음은 올라가는 시간을
// 음 길이의 40%로 줄인다(아르페지오에 패드를 골라도 소리가 난다).
function envelope(ctx, when, dur, { a, d, s, r }, peak) {
  const gain = ctx.createGain();
  const p = gain.gain;
  const attack = Math.min(a, Math.max(0.002, dur * 0.4));
  const off = when + Math.max(dur, attack);
  p.setValueAtTime(0, when);
  p.linearRampToValueAtTime(peak, when + attack);
  if (s < 1) p.setTargetAtTime(peak * s, when + attack, d / 3);
  p.setTargetAtTime(0, off, r / 4);
  return { gain, end: off + r * 1.6 };
}

function osc(ctx, type, freq, when, end, cents = 0) {
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.value = freq;
  if (cents) o.detune.value = cents;
  o.start(when);
  o.stop(end);
  return o;
}

function biquad(ctx, type, freq, q = 0.7) {
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.frequency.value = freq;
  f.Q.value = q;
  return f;
}

function panner(ctx, pan, out) {
  if (!pan) return out;
  const p = ctx.createStereoPanner();
  p.pan.value = pan;
  p.connect(out);
  return p;
}

// 늦게 드는 비브라토 — 길게 끄는 음에만 들린다(짧은 음은 떨리기 전에 끝난다).
function vibrato(ctx, oscs, freq, when, end, depth = 0.004) {
  const lfo = osc(ctx, "sine", 5.4, when, end);
  const amount = ctx.createGain();
  amount.gain.setValueAtTime(0, when);
  amount.gain.setValueAtTime(0, when + 0.28);
  amount.gain.linearRampToValueAtTime(freq * depth, when + 0.7);
  lfo.connect(amount);
  for (const o of oscs) amount.connect(o.frequency);
}

// 멜로디 — (ctx, 나갈 곳, 시각, 길이, 주파수, 세기)
const LEAD = {
  saw(ctx, out, when, dur, freq, vel) {
    const e = envelope(ctx, when, dur, { a: 0.01, d: 0.3, s: 0.72, r: 0.14 }, 0.062 * vel);
    const lp = biquad(ctx, "lowpass", Math.min(9000, freq * 6 + 1400), 0.9);
    const oscs = [-9, 9].map((c) => osc(ctx, "sawtooth", freq, when, e.end, c));
    for (const o of oscs) o.connect(lp);
    vibrato(ctx, oscs, freq, when, e.end);
    lp.connect(e.gain).connect(out);
  },
  square(ctx, out, when, dur, freq, vel) {
    const e = envelope(ctx, when, dur, { a: 0.004, d: 0.12, s: 0.6, r: 0.05 }, 0.05 * vel);
    const o = osc(ctx, "square", freq, when, e.end);
    vibrato(ctx, [o], freq, when, e.end, 0.006);
    o.connect(biquad(ctx, "lowpass", 6500)).connect(e.gain).connect(out);
  },
  pluck(ctx, out, when, dur, freq, vel) {
    const e = envelope(ctx, when, Math.max(dur, 0.05), { a: 0.003, d: 0.55, s: 0, r: 0.12 }, 0.1 * vel);
    const lp = biquad(ctx, "lowpass", 400, 1.4);
    lp.frequency.setValueAtTime(Math.min(9000, freq * 9), when);
    lp.frequency.exponentialRampToValueAtTime(Math.max(300, freq * 1.3), when + 0.32);
    osc(ctx, "sawtooth", freq, when, e.end).connect(lp);
    const sq = osc(ctx, "square", freq, when, e.end, 6);
    const half = ctx.createGain();
    half.gain.value = 0.5;
    sq.connect(half).connect(lp);
    lp.connect(e.gain).connect(out);
  },
  bell(ctx, out, when, dur, freq, vel) {
    // FM 벨 — 변조기(3.5배 음)가 처음에 세게 흔들다 잦아들어 "땡" 하는 쇳소리가 둥근 소리로 바뀐다.
    const e = envelope(ctx, when, Math.max(dur, 0.1), { a: 0.002, d: 1.4, s: 0, r: 0.5 }, 0.085 * vel);
    const end = e.end + 0.6;
    const carrier = osc(ctx, "sine", freq, when, end);
    const mod = osc(ctx, "sine", freq * 3.5, when, end);
    const index = ctx.createGain();
    index.gain.setValueAtTime(freq * 2.4, when);
    index.gain.exponentialRampToValueAtTime(freq * 0.15, when + 0.7);
    mod.connect(index).connect(carrier.frequency);
    carrier.connect(e.gain).connect(out);
    const shimmer = ctx.createGain();
    shimmer.gain.value = 0.18;
    osc(ctx, "sine", freq * 2, when, end).connect(shimmer).connect(e.gain);
  },
  flute(ctx, out, when, dur, freq, vel) {
    const e = envelope(ctx, when, dur, { a: 0.06, d: 0.25, s: 0.82, r: 0.13 }, 0.085 * vel);
    const body = osc(ctx, "sine", freq, when, e.end);
    const edge = osc(ctx, "triangle", freq, when, e.end, 4);
    const edgeGain = ctx.createGain();
    edgeGain.gain.value = 0.35;
    vibrato(ctx, [body, edge], freq, when, e.end, 0.005);
    body.connect(e.gain);
    edge.connect(edgeGain).connect(e.gain);
    e.gain.connect(out);
  },
};

const BASS = {
  sub(ctx, out, when, dur, freq, vel) {
    const e = envelope(ctx, when, dur, { a: 0.006, d: 0.2, s: 0.88, r: 0.07 }, 0.21 * vel);
    osc(ctx, "sine", freq, when, e.end).connect(e.gain);
    const grit = ctx.createGain();
    grit.gain.value = 0.18;
    osc(ctx, "triangle", freq * 2, when, e.end).connect(grit).connect(e.gain); // 작은 스피커에서도 음높이가 들리게 2배음을 조금
    e.gain.connect(out);
  },
  saw(ctx, out, when, dur, freq, vel) {
    const e = envelope(ctx, when, dur, { a: 0.004, d: 0.3, s: 0.72, r: 0.06 }, 0.1 * vel);
    const lp = biquad(ctx, "lowpass", 420, 5);
    lp.frequency.setValueAtTime(1900, when);
    lp.frequency.exponentialRampToValueAtTime(380, when + 0.22);
    osc(ctx, "sawtooth", freq, when, e.end).connect(lp);
    osc(ctx, "sawtooth", freq, when, e.end, 8).connect(lp);
    lp.connect(e.gain);
    const sub = ctx.createGain();
    sub.gain.value = 0.9;
    osc(ctx, "sine", freq, when, e.end).connect(sub).connect(e.gain);
    e.gain.connect(out);
  },
  pluck(ctx, out, when, dur, freq, vel) {
    const e = envelope(ctx, when, Math.max(dur, 0.06), { a: 0.002, d: 0.5, s: 0.1, r: 0.08 }, 0.17 * vel);
    const lp = biquad(ctx, "lowpass", 200, 3);
    lp.frequency.setValueAtTime(2600, when);
    lp.frequency.exponentialRampToValueAtTime(170, when + 0.3);
    osc(ctx, "square", freq, when, e.end).connect(lp);
    lp.connect(e.gain);
    const sub = ctx.createGain();
    sub.gain.value = 0.5;
    osc(ctx, "sine", freq, when, e.end).connect(sub).connect(e.gain);
    e.gain.connect(out);
  },
  square(ctx, out, when, dur, freq, vel) {
    const e = envelope(ctx, when, dur, { a: 0.003, d: 0.1, s: 0.82, r: 0.03 }, 0.085 * vel);
    osc(ctx, "square", freq, when, e.end).connect(biquad(ctx, "lowpass", 2600)).connect(e.gain).connect(out);
  },
};

// 화음 — 한 음씩 부른다. pan은 음마다 살짝 다르게 벌려 화음이 넓게 들리게 한다.
const CHORD = {
  pad(ctx, out, when, dur, freq, vel, pan) {
    const e = envelope(ctx, when, dur, { a: 0.22, d: 0.6, s: 0.82, r: 0.4 }, 0.026 * vel);
    const lp = biquad(ctx, "lowpass", 1500, 0.6);
    osc(ctx, "sawtooth", freq, when, e.end, -11).connect(lp);
    osc(ctx, "sawtooth", freq, when, e.end, 11).connect(lp);
    lp.connect(e.gain).connect(panner(ctx, pan, out));
  },
  piano(ctx, out, when, dur, freq, vel, pan) {
    // 일렉 피아노 — 기음 + 금방 사라지는 "팅" 하는 2배음.
    const e = envelope(ctx, when, Math.max(dur, 0.08), { a: 0.003, d: 1.5, s: 0.08, r: 0.22 }, 0.06 * vel);
    osc(ctx, "sine", freq, when, e.end).connect(e.gain);
    const tine = envelope(ctx, when, 0.05, { a: 0.002, d: 0.25, s: 0, r: 0.1 }, 0.35);
    osc(ctx, "sine", freq * 2, when, e.end).connect(tine.gain).connect(e.gain);
    const warm = ctx.createGain();
    warm.gain.value = 0.12;
    osc(ctx, "triangle", freq, when, e.end, 5).connect(warm).connect(e.gain);
    e.gain.connect(panner(ctx, pan, out));
  },
  organ(ctx, out, when, dur, freq, vel, pan) {
    const e = envelope(ctx, when, dur, { a: 0.01, d: 0.1, s: 1, r: 0.07 }, 0.028 * vel);
    for (const [mult, amp] of [[1, 1], [2, 0.55], [3, 0.3], [4, 0.18]]) {
      const g = ctx.createGain();
      g.gain.value = amp;
      osc(ctx, "sine", freq * mult, when, e.end).connect(g).connect(e.gain);
    }
    e.gain.connect(panner(ctx, pan, out));
  },
  stab(ctx, out, when, dur, freq, vel, pan) {
    const e = envelope(ctx, when, Math.min(dur, 0.35), { a: 0.003, d: 0.2, s: 0.35, r: 0.09 }, 0.03 * vel);
    const lp = biquad(ctx, "lowpass", 900, 1.2);
    lp.frequency.setValueAtTime(5200, when);
    lp.frequency.exponentialRampToValueAtTime(1100, when + 0.18);
    for (const c of [-14, 0, 14]) osc(ctx, "sawtooth", freq, when, e.end, c).connect(lp);
    lp.connect(e.gain).connect(panner(ctx, pan, out));
  },
};

// ── 북 ───────────────────────────────────────────────────────────────────
// 잡음은 시드 고정 난수로 한 번 만든 1초짜리를 돌려 쓴다 — 몇 번 구워도 같은 소리라 menuSound.js가 앞부분과 전체를 이음매
// 없이 잇는다(1 ~ 8번 곡과 같은 이유).
function makeKit(ctx, kitId, random) {
  const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  if (kitId === "chip") {
    // 8비트 잡음 — 값을 몇 샘플씩 붙잡아 거친 계단 모양으로(옛 게임기의 잡음 채널).
    let v = 0;
    for (let i = 0; i < data.length; i++) {
      if (i % 6 === 0) v = random() < 0.5 ? -1 : 1;
      data[i] = v;
    }
  } else {
    for (let i = 0; i < data.length; i++) data[i] = random() * 2 - 1;
  }
  return { id: kitId, noise: buffer, random };
}

function noise(ctx, kit, when, dur, filters, peak, out, decay) {
  const src = ctx.createBufferSource();
  src.buffer = kit.noise;
  src.loop = true;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(peak, when);
  gain.gain.exponentialRampToValueAtTime(0.0008, when + decay);
  let node = src;
  for (const [type, freq, q] of filters) node = node.connect(biquad(ctx, type, freq, q ?? 0.7));
  node.connect(gain).connect(out);
  src.start(when, kit.random() * 0.9);
  src.stop(when + dur);
  return gain;
}

function tone(ctx, type, when, from, to, glide, decay, peak, out) {
  const o = osc(ctx, type, from, when, when + decay + 0.05);
  if (to !== from) o.frequency.exponentialRampToValueAtTime(to, when + glide);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(peak, when);
  gain.gain.exponentialRampToValueAtTime(0.0008, when + decay);
  o.connect(gain).connect(out);
}

const DRUM = {
  kick(ctx, kit, when, vel, out) {
    if (kit.id === "chip") {
      tone(ctx, "square", when, 170, 42, 0.08, 0.15, 0.16 * vel, out);
    } else if (kit.id === "acoustic") {
      tone(ctx, "sine", when, 125, 56, 0.06, 0.3, 0.62 * vel, out);
      noise(ctx, kit, when, 0.03, [["lowpass", 2200]], 0.22 * vel, out, 0.025);
    } else {
      tone(ctx, "sine", when, 155, 47, 0.09, 0.45, 0.66 * vel, out);
      noise(ctx, kit, when, 0.015, [["highpass", 3000]], 0.12 * vel, out, 0.01);
    }
  },
  snare(ctx, kit, when, vel, out) {
    if (kit.id === "chip") {
      noise(ctx, kit, when, 0.12, [["highpass", 2200]], 0.13 * vel, out, 0.1);
      tone(ctx, "square", when, 240, 180, 0.04, 0.05, 0.05 * vel, out);
    } else if (kit.id === "acoustic") {
      noise(ctx, kit, when, 0.25, [["highpass", 1300]], 0.24 * vel, out, 0.22);
      tone(ctx, "sine", when, 210, 180, 0.03, 0.08, 0.24 * vel, out);
      tone(ctx, "sine", when, 335, 320, 0.03, 0.05, 0.1 * vel, out);
    } else {
      noise(ctx, kit, when, 0.2, [["bandpass", 1900, 0.9]], 0.32 * vel, out, 0.17);
      tone(ctx, "triangle", when, 190, 160, 0.05, 0.1, 0.22 * vel, out);
    }
  },
  clap(ctx, kit, when, vel, out) {
    // 손뼉 — 짧은 잡음 셋을 10ms 간격으로 겹쳐 여러 손이 치는 소리를 낸 뒤 꼬리를 남긴다.
    const filters = kit.id === "chip" ? [["highpass", 1800]] : [["bandpass", 1250, 1.4]];
    const peak = (kit.id === "chip" ? 0.12 : 0.34) * vel;
    for (const dt of [0, 0.011, 0.022]) noise(ctx, kit, when + dt, 0.02, filters, peak, out, 0.012);
    noise(ctx, kit, when + 0.03, 0.2, filters, peak * 0.8, out, kit.id === "chip" ? 0.08 : 0.15);
  },
  hat(ctx, kit, when, vel, out) {
    if (kit.id === "chip") return noise(ctx, kit, when, 0.05, [["highpass", 9000]], 0.07 * vel, out, 0.025);
    if (kit.id === "acoustic") return noise(ctx, kit, when, 0.07, [["bandpass", 10000, 0.8]], 0.16 * vel, out, 0.05);
    return noise(ctx, kit, when, 0.06, [["highpass", 8200]], 0.12 * vel, out, 0.042);
  },
  // limit — 다음 닫힌 하이햇까지의 시간. 그때 끊긴다(실제 하이햇처럼 — 발로 밟아 닫는다).
  open(ctx, kit, when, vel, out, limit = Infinity) {
    const decay = Math.max(0.03, Math.min(kit.id === "chip" ? 0.15 : 0.34, limit));
    if (kit.id === "chip") return noise(ctx, kit, when, decay + 0.05, [["highpass", 8000]], 0.06 * vel, out, decay);
    return noise(ctx, kit, when, decay + 0.08, [["highpass", 7200]], 0.1 * vel, out, decay);
  },
};

// 하이햇 세기 — 8분음표 뒷박을 가장 세게, 박 머리를 그다음, 16분음표 사이를 가장 여리게. 같은 세기로 찍으면 기계처럼 들린다.
const HAT_VELOCITY = [0.75, 0.5, 1, 0.55];

// ── 믹스 ─────────────────────────────────────────────────────────────────
// 파트마다 자기 음량 노드를 지나 마스터로 모이고, 멜로디 · 화음은 잔향과 핑퐁 딜레이로도 보낸다. 마스터는 가볍게 묶는 압축 →
// 따뜻한 포화 → 리미터 순서다(1 ~ 8번 곡과 같은 구조).
const volumeGain = (vol) => Math.pow(vol / 80, 1.6);

function createMix(ctx, song, random) {
  const master = ctx.createGain();
  const glue = ctx.createDynamicsCompressor();
  glue.threshold.value = -16;
  glue.knee.value = 6;
  glue.ratio.value = 2.6;
  glue.attack.value = 0.008;
  glue.release.value = 0.2;
  const warmth = ctx.createWaveShaper();
  warmth.curve = saturationCurve(1.1);
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -1.5;
  limiter.knee.value = 0;
  limiter.ratio.value = 20;
  limiter.attack.value = 0.002;
  limiter.release.value = 0.06;
  const out = ctx.createGain();
  out.gain.value = MASTER_GAIN;
  master.connect(glue).connect(warmth).connect(limiter).connect(out).connect(ctx.destination);

  // 잔향 — 2.6초, 220Hz 아래는 보내지 않는다(저음이 뭉개지지 않게).
  const rev = ctx.createGain();
  const revHighpass = biquad(ctx, "highpass", 220);
  const convolver = ctx.createConvolver();
  convolver.buffer = makeReverbImpulse(ctx, 2.6, random);
  const revReturn = ctx.createGain();
  revReturn.gain.value = (song.reverb / 100) * 0.95;
  rev.connect(revHighpass).connect(convolver).connect(revReturn).connect(master);

  // 핑퐁 딜레이 — 점8분음표, 왼 → 오. 되돌아올수록 어두워진다.
  const del = ctx.createGain();
  const delTone = biquad(ctx, "lowpass", 4500);
  const delHighpass = biquad(ctx, "highpass", 380);
  const dotted = (60 / song.bpm) * 0.75;
  const left = ctx.createDelay(2);
  const right = ctx.createDelay(2);
  left.delayTime.value = dotted;
  right.delayTime.value = dotted;
  const feedback = ctx.createGain();
  feedback.gain.value = 0.36;
  const stereo = ctx.createChannelMerger(2);
  const delReturn = ctx.createGain();
  delReturn.gain.value = (song.delay / 100) * 0.55;
  del.connect(delHighpass).connect(delTone).connect(left);
  left.connect(stereo, 0, 0);
  left.connect(right);
  right.connect(stereo, 0, 1);
  right.connect(feedback).connect(left);
  stereo.connect(delReturn).connect(master);

  const channel = (vol, revSend, delSend) => {
    const g = ctx.createGain();
    g.gain.value = volumeGain(vol);
    g.connect(master);
    if (revSend) {
      const s = ctx.createGain();
      s.gain.value = revSend;
      g.connect(s).connect(rev);
    }
    if (delSend) {
      const s = ctx.createGain();
      s.gain.value = delSend;
      g.connect(s).connect(del);
    }
    return g;
  };
  return {
    lead: channel(song.lead.vol, 0.4, 1),
    bass: channel(song.bass.vol, 0, 0),
    chords: channel(song.chords.vol, 0.6, 0.35),
    drums: channel(song.drums.vol, 0.12, 0),
  };
}

// ── 곡 굽기 ───────────────────────────────────────────────────────────────
// menuSound.js의 renderTrack이 OfflineAudioContext와 리듬 그리드(g)를 넘긴다. 한 바퀴만 스케줄링한다 — 반복은 menuSound가
// 버퍼를 loop로 틀어서 하고, 바퀴 끝에서 넘치는 꼬리는 앞머리에 겹쳐 넣는다.
export function composeSong(ctx, g, raw) {
  const song = normalizeSong(raw);
  const random = seededRandom(0x50f7 + song.bpm * 31 + song.bars);
  const mix = createMix(ctx, song, random);
  const total = song.bars * SONG_MAKER.stepsPerBar;
  const swing = (song.swing / 100) * 0.5 * g.sixteenth; // 뒤 16분음표를 늦추는 시간
  const at = (step) => step * g.sixteenth + (step % 2 === 1 ? swing : 0);
  const span = (step, len) => Math.max(0.03, (at(Math.min(total, step + len)) - at(step)) * 0.94);

  const lead = LEAD[song.lead.inst];
  for (const [step, len, midi] of song.lead.notes) lead(ctx, mix.lead, at(step), span(step, len), mtof(midi), 1);
  const bass = BASS[song.bass.inst];
  for (const [step, len, midi] of song.bass.notes) bass(ctx, mix.bass, at(step), span(step, len), mtof(midi), 1);

  // 화음 — "길게"는 같은 화음이 이어지는 마디를 한 음으로 묶는다(마디마다 다시 치면 패드가 덜컥거린다).
  const voicings = chordVoicings(song);
  const chord = CHORD[song.chords.inst];
  const play = (notes, when, dur, vel) => notes.forEach((midi, k) => {
    const pan = notes.length > 1 ? (k / (notes.length - 1) - 0.5) * 0.5 : 0;
    chord(ctx, mix.chords, when, dur, mtof(midi), vel, pan);
  });
  for (let b = 0; b < song.bars; b++) {
    const notes = voicings[b];
    if (!notes) continue;
    const barStep = b * SONG_MAKER.stepsPerBar;
    if (song.chords.style === "hold") {
      if (b > 0 && song.chords.bars[b - 1] === song.chords.bars[b]) continue; // 앞 마디에서 이미 이어 치고 있다
      let bars = 1;
      while (b + bars < song.bars && song.chords.bars[b + bars] === song.chords.bars[b]) bars++;
      play(notes, at(barStep), span(barStep, bars * 16), 1);
      continue;
    }
    for (const [s, len, tone] of chordHits(song.chords.style, notes.length)) {
      const when = at(barStep + s);
      const dur = Math.max(0.03, len * g.sixteenth * 0.94);
      if (tone == null) play(notes, when, dur, s % 4 === 0 ? 1 : 0.82);
      else play([tone < notes.length ? notes[tone] : notes[0] + 12], when, dur, (s % 4 === 0 ? 1.15 : 0.9) * 1.6);
    }
  }

  // 북 — 오픈 하이햇은 다음 닫힌 하이햇이 나오면 끊는다(DRUM.open의 limit).
  const kit = makeKit(ctx, song.drums.kit, random);
  const hats = song.drums.hat;
  for (const row of ids(DRUM_ROWS)) {
    for (const step of song.drums[row]) {
      const when = at(step);
      const vel = row === "hat" || row === "open" ? HAT_VELOCITY[step % 4] : 1;
      const nextHat = row === "open" ? hats.find((s) => s > step) : undefined;
      DRUM[row](ctx, kit, when, vel, mix.drums, nextHat == null ? Infinity : at(nextHat) - when);
    }
  }
}

// menuSound.js가 기존 곡과 같은 방식으로 굽고 틀 수 있게 곡 정보(MENU_TRACKS의 한 칸과 같은 모양)로 감싼다.
export function songTrack(id, raw) {
  const song = normalizeSong(raw);
  return {
    id,
    name: song.name,
    bpm: song.bpm,
    bars: song.bars,
    cycles: 1,
    tail: TAIL_SECONDS,
    custom: true,
    compose: (ctx, g) => composeSong(ctx, g, song),
  };
}

export const songSeconds = (song) => (60 / song.bpm) * 4 * song.bars;

// ── 편집기에서 한 음 들어 보기 ────────────────────────────────────────────
// 건반 · 화음 줄 · 북 줄을 누르면 그 소리를 바로 낸다(실시간 AudioContext). 잔향 없이 마스터 리미터만 지난다.
const previewChains = new WeakMap();
export function previewSound(ctx, song, part, value) {
  if (!previewChains.has(ctx)) {
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -3;
    limiter.ratio.value = 12;
    const out = ctx.createGain();
    out.gain.value = MASTER_GAIN * 0.5;
    limiter.connect(out).connect(ctx.destination);
    previewChains.set(ctx, { input: limiter, kits: new Map() });
  }
  const chain = previewChains.get(ctx);
  const s = normalizeSong(song);
  const when = ctx.currentTime + 0.01;
  const bus = ctx.createGain();
  bus.connect(chain.input);
  if (part === "lead") {
    bus.gain.value = volumeGain(s.lead.vol);
    LEAD[s.lead.inst](ctx, bus, when, 0.35, mtof(value), 1);
  } else if (part === "bass") {
    bus.gain.value = volumeGain(s.bass.vol);
    BASS[s.bass.inst](ctx, bus, when, 0.35, mtof(value), 1);
  } else if (part === "chords") {
    bus.gain.value = volumeGain(s.chords.vol);
    const notes = voiceChord(s, value, 64).notes;
    notes.forEach((midi, k) => CHORD[s.chords.inst](ctx, bus, when, 0.6, mtof(midi), 1, (k / (notes.length - 1) - 0.5) * 0.5));
  } else if (part === "drums" && DRUM[value]) {
    bus.gain.value = volumeGain(s.drums.vol);
    if (!chain.kits.has(s.drums.kit)) chain.kits.set(s.drums.kit, makeKit(ctx, s.drums.kit, seededRandom(7)));
    DRUM[value](ctx, chain.kits.get(s.drums.kit), when, 1, bus);
  }
}
