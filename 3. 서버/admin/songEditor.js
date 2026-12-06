// 노래 만들기 편집기 — 관리자 페이지 "노래" 화면(사용자 요청 — "노래를 관리자 페이지에서 직접 만들 수 있게",
// 0. 설계/23. 노래 만들기.md).
//
// 음표 · 화음 · 북 칸을 찍어 곡 데이터를 만들고, 게임과 **같은 엔진**(/src/songMaker.js)과 **같은 굽기**(/src/menuSound.js의
// renderTrackLoop)로 미리 듣는다 — 여기서 들은 소리가 메뉴에서 나는 소리다. 저장은 서버(3. 서버/songs.py)가 다시 검사한다.
//
// 화면은 파트(멜로디 · 베이스 · 화음 · 드럼)마다 한 칸 그리드를 캔버스 하나에 그린다. 가로 한 칸은 16분음표, 굵은 세로줄은 마디다.
// admin.js가 initSongEditor로 띄우고, 메뉴 배경음악 카드와는 콜백으로만 이야기한다(곡 목록 · 지금 고른 곡).

import { SONG_MAKER } from "/src/config.js";
import {
  newSong, normalizeSong, songTrack, songSeconds, previewSound, chordInfo, scaleById, midiName, NOTE_NAMES,
  SCALES, LEAD_INSTRUMENTS, BASS_INSTRUMENTS, CHORD_INSTRUMENTS, CHORD_STYLES, DRUM_KITS, DRUM_ROWS,
} from "/src/songMaker.js";
import { renderTrackLoop } from "/src/menuSound.js";

const el = (id) => document.getElementById(id);
const STEPS = SONG_MAKER.stepsPerBar;
const CELL_W = 20; // 16분음표 한 칸의 너비(CSS px) — 한 마디 320px
const LABEL_W = 112;
const PART_COLORS = { lead: "#f4c95d", bass: "#74d2f7", chords: "#62d9a0", drums: "#f47f7f" };
// 게임의 MUSIC_LEVEL(src/menuSound.js) — 설정의 배경음악 음량 100%일 때와 같은 크기로 듣는다.
const PREVIEW_LEVEL = 0.5;
const PITCHED = (part) => part === "lead" || part === "bass";

const HINTS = {
  lead: "빈 칸을 누르면 음이 생기고, 누른 채 오른쪽으로 끌면 길어집니다 · 음을 누르면 지워집니다(끌면 여러 개) · 밝은 줄은 음계 안의 음, 초록 띠는 그 마디 화음의 음이라 잘 어울립니다 · 왼쪽 건반을 누르면 소리를 들어 봅니다",
  bass: "멜로디와 같은 방법으로 찍습니다 · 초록 띠(그 마디 화음의 음) 가운데 맨 아래 근음을 박자에 맞춰 짚으면 가장 단단하게 들립니다",
  chords: "마디마다 화음을 하나 고릅니다 — 같은 칸을 다시 누르면 비웁니다 · 끌면 여러 마디에 같은 화음 · 조나 음계를 바꾸면 진행이 그대로 따라 옮겨 갑니다 · 왼쪽 이름을 누르면 소리를 들어 봅니다",
  drums: "칸을 눌러 켜고 끕니다(끌면 여러 칸) · 하이햇은 박자에 맞춰 세기가 저절로 달라지고, 오픈 하이햇은 다음 하이햇에서 끊깁니다",
};

export function initSongEditor({ request, onSongsChange, onMenuTrackChange, getMenuTrack }) {
  let songs = [];         // 서버에 저장된 곡 — [{ id, name, song, updatedAt, … }], 최근에 고친 것부터
  let maxSongs = SONG_MAKER.maxSongs;
  let editingId = null;   // 지금 편집 중인 곡 — 아직 저장하지 않은 새 곡이면 null
  let song = newSong();
  let savedJson = null;   // 마지막으로 저장(또는 연) 상태 — 지금과 다르면 "저장 안 됨"
  let part = "lead";
  let undoStack = [];
  let redoStack = [];
  let lastLen = 2;        // 새 음의 길이 — 마지막으로 끌어 만든 길이를 따른다
  let loaded = false;
  let saving = false;

  const canvas = el("songCanvas");
  const labels = el("songLabels");
  const scroller = el("songScroll");
  const playhead = document.createElement("div");
  playhead.className = "songPlayhead";
  playhead.hidden = true;
  scroller.appendChild(playhead);

  const snapshot = () => JSON.stringify(song);
  const dirty = () => editingId === null || snapshot() !== savedJson;
  const totalSteps = () => song.bars * STEPS;

  function status(text, kind = "") {
    const p = el("songStatus");
    p.className = `status${kind ? ` ${kind}` : ""}`;
    p.textContent = text;
  }

  // ── 되돌리기 ───────────────────────────────────────────────────────────
  // 바꾸기 전 상태(JSON)를 쌓는다. 곡 이름은 되돌리지 않는다(타자를 치는 중에 되돌리기로 이름이 사라지지 않게).
  function commit(before) {
    if (before !== snapshot()) {
      undoStack.push(before);
      if (undoStack.length > SONG_MAKER.history) undoStack.shift();
      redoStack = [];
    }
    afterChange();
  }
  function edit(fn) {
    const before = snapshot();
    fn();
    commit(before);
  }
  function restore(json) {
    const name = song.name;
    song = JSON.parse(json);
    song.name = name;
    afterChange();
  }
  function undo() {
    if (!undoStack.length) return;
    redoStack.push(snapshot());
    restore(undoStack.pop());
  }
  function redo() {
    if (!redoStack.length) return;
    undoStack.push(snapshot());
    restore(redoStack.pop());
  }
  function afterChange() {
    renderControls();
    draw();
    scheduleRerender();
  }

  // ── 곡 전체를 바꾸는 편집 ───────────────────────────────────────────────
  // 마디 수 — 늘리면 앞 마디를 이어 붙이고(4 → 8마디면 같은 4마디가 두 번 — 거기서 바꿔 나가면 된다), 줄이면 뒤를 자른다.
  function resizeBars(next) {
    const oldBars = song.bars;
    if (next === oldBars) return;
    const oldTotal = oldBars * STEPS;
    const total = next * STEPS;
    if (next > oldBars) {
      const copies = next / oldBars;
      for (const key of ["lead", "bass"]) {
        const base = song[key].notes.slice();
        for (let k = 1; k < copies; k++) for (const [s, len, m] of base) song[key].notes.push([s + k * oldTotal, len, m]);
        if (song[key].notes.length > SONG_MAKER.maxNotes) {
          song[key].notes.length = SONG_MAKER.maxNotes;
          status(`음표가 ${SONG_MAKER.maxNotes}개를 넘어 뒤쪽 일부를 버렸습니다.`, "error");
        }
      }
      song.chords.bars = Array.from({ length: next }, (_, b) => song.chords.bars[b % oldBars]);
      for (const { id } of DRUM_ROWS) {
        const base = song.drums[id];
        song.drums[id] = Array.from({ length: copies }, (_, k) => base.map((s) => s + k * oldTotal)).flat();
      }
    } else {
      for (const key of ["lead", "bass"]) {
        song[key].notes = song[key].notes.filter((n) => n[0] < total).map(([s, len, m]) => [s, Math.min(len, total - s), m]);
      }
      song.chords.bars = song.chords.bars.slice(0, next);
      for (const { id } of DRUM_ROWS) song.drums[id] = song.drums[id].filter((s) => s < total);
    }
    song.bars = next;
  }

  // 건반 범위 밖으로 나간 음은 옥타브를 옮겨 안으로 들인다.
  function fold(midi, key) {
    const [lo, hi] = key === "lead" ? SONG_MAKER.leadRange : SONG_MAKER.bassRange;
    while (midi > hi) midi -= 12;
    while (midi < lo) midi += 12;
    return midi;
  }

  // 조 바꾸기 — 멜로디 · 베이스를 같은 만큼 옮긴다(가까운 쪽으로, -5 ~ +6반음). 화음은 도수라 저절로 따라온다.
  function changeKey(next) {
    let delta = next - song.key;
    if (delta > 6) delta -= 12;
    if (delta < -5) delta += 12;
    for (const key of ["lead", "bass"]) for (const n of song[key].notes) n[2] = fold(n[2] + delta, key);
    song.key = next;
  }

  // 음계 바꾸기 — 음 수가 같은 음계끼리는 음계 안의 음을 같은 자리(도수)로 옮긴다. 단조 → 장조면 단3도가 장3도로 올라가
  // 멜로디가 그대로 밝아진다. 음계 밖의 음(경과음)은 그대로 둔다.
  function changeScale(next) {
    const from = scaleById(song.scale).steps;
    const to = scaleById(next).steps;
    if (from.length === to.length) {
      for (const key of ["lead", "bass"]) {
        for (const n of song[key].notes) {
          const index = from.indexOf((((n[2] - song.key) % 12) + 12) % 12);
          if (index >= 0) n[2] = fold(n[2] + to[index] - from[index], key);
        }
      }
    }
    song.scale = next;
  }

  // ── 그리기 ─────────────────────────────────────────────────────────────
  function rowsFor(p) {
    if (PITCHED(p)) {
      const [lo, hi] = p === "lead" ? SONG_MAKER.leadRange : SONG_MAKER.bassRange;
      return Array.from({ length: hi - lo + 1 }, (_, i) => hi - i); // 높은 음이 위
    }
    if (p === "chords") return [7, 6, 5, 4, 3, 2, 1];
    return DRUM_ROWS.map((r) => r.id);
  }
  const rowHeight = (p) => (PITCHED(p) ? 15 : 30);

  function sizeCanvas(c, w, h) {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) {
      c.width = Math.round(w * dpr);
      c.height = Math.round(h * dpr);
      c.style.width = `${w}px`;
      c.style.height = `${h}px`;
    }
    const g = c.getContext("2d");
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    return g;
  }

  // 그 마디 화음의 음이름(0 ~ 11) — 멜로디 · 베이스 그리드에 초록 띠로 깔아 길잡이를 한다.
  function chordClassesByBar() {
    const scale = scaleById(song.scale).chordScale;
    return song.chords.bars.map((degree) => {
      if (!degree) return null;
      const count = song.chords.sevenths ? 4 : 3;
      return new Set(Array.from({ length: count }, (_, k) => (song.key + scale[(degree - 1 + k * 2) % 7]) % 12));
    });
  }

  function roundRect(g, x, y, w, h, r) {
    g.beginPath();
    g.roundRect ? g.roundRect(x, y, w, h, r) : g.rect(x, y, w, h);
    g.fill();
  }

  function draw() {
    const rows = rowsFor(part);
    const rh = rowHeight(part);
    const total = totalSteps();
    const w = total * CELL_W;
    const h = rows.length * rh;
    const g = sizeCanvas(canvas, w, h);
    const scale = scaleById(song.scale);
    const pc = (midi) => (((midi - song.key) % 12) + 12) % 12;

    // 줄 바탕 — 음계 안(밝게) · 밖(어둡게) · 으뜸음(금색 기운).
    rows.forEach((row, i) => {
      if (PITCHED(part)) {
        const rel = pc(row);
        g.fillStyle = rel === 0 ? "#272418" : scale.steps.includes(rel) ? "#1a1e26" : "#0e1015";
      } else {
        g.fillStyle = i % 2 ? "#13161c" : "#171a21";
      }
      g.fillRect(0, i * rh, w, rh);
    });
    // 화음 띠
    if (PITCHED(part)) {
      chordClassesByBar().forEach((classes, b) => {
        if (!classes) return;
        g.fillStyle = "rgba(98, 217, 160, 0.10)";
        rows.forEach((row, i) => {
          if (classes.has(row % 12)) g.fillRect(b * STEPS * CELL_W, i * rh, STEPS * CELL_W, rh);
        });
      });
    }
    // 세로줄 — 16분음표 · 박 · 마디
    for (let s = 0; s <= total; s++) {
      g.fillStyle = s % STEPS === 0 ? "rgba(255,255,255,0.26)" : s % 4 === 0 ? "rgba(255,255,255,0.10)" : "rgba(255,255,255,0.04)";
      g.fillRect(s * CELL_W - (s % STEPS === 0 ? 1 : 0.5), 0, s % STEPS === 0 ? 2 : 1, h);
    }
    // 가로줄
    g.fillStyle = "rgba(255,255,255,0.035)";
    for (let i = 1; i < rows.length; i++) g.fillRect(0, i * rh - 0.5, w, 1);
    // 마디 번호
    g.font = "600 10px Pretendard, sans-serif";
    g.fillStyle = "rgba(255,255,255,0.28)";
    for (let b = 0; b < song.bars; b++) g.fillText(String(b + 1), b * STEPS * CELL_W + 4, 11);

    const color = PART_COLORS[part];
    if (PITCHED(part)) {
      for (const [s, len, midi] of song[part].notes) {
        const i = rows.indexOf(midi);
        if (i < 0) continue;
        g.fillStyle = color;
        roundRect(g, s * CELL_W + 1, i * rh + 1, len * CELL_W - 2, rh - 2, 3);
        g.fillStyle = "rgba(0,0,0,0.25)";
        g.fillRect(s * CELL_W + 1, i * rh + 1, 3, rh - 2); // 음 머리 — 이어 붙은 두 음이 한 음으로 보이지 않게
      }
    } else if (part === "chords") {
      g.font = "700 12px Pretendard, sans-serif";
      song.chords.bars.forEach((degree, b) => {
        if (!degree) return;
        const i = rows.indexOf(degree);
        g.fillStyle = color;
        roundRect(g, b * STEPS * CELL_W + 2, i * rh + 2, STEPS * CELL_W - 4, rh - 4, 5);
        g.fillStyle = "#0b1a12";
        g.fillText(chordInfo(song, degree).name, b * STEPS * CELL_W + 10, i * rh + rh / 2 + 4);
      });
    } else {
      rows.forEach((id, i) => {
        for (const s of song.drums[id]) {
          g.fillStyle = color;
          roundRect(g, s * CELL_W + 2, i * rh + 3, CELL_W - 4, rh - 6, 3);
        }
      });
    }
    drawLabels(rows, rh, h);
  }

  function drawLabels(rows, rh, h) {
    const g = sizeCanvas(labels, LABEL_W, h);
    g.fillStyle = "#0d0f14";
    g.fillRect(0, 0, LABEL_W, h);
    const scale = scaleById(song.scale);
    rows.forEach((row, i) => {
      const y = i * rh;
      let text;
      let strong = false;
      if (PITCHED(part)) {
        const black = NOTE_NAMES[row % 12].includes("#");
        g.fillStyle = black ? "#0a0b0e" : "#1c2028";
        g.fillRect(0, y, LABEL_W, rh - 1);
        const rel = (((row - song.key) % 12) + 12) % 12;
        strong = rel === 0;
        text = midiName(row);
        g.fillStyle = strong ? "#f4c95d" : scale.steps.includes(rel) ? "#d6dbe3" : "#5d6573";
        g.font = `${strong ? 700 : 500} 10.5px Pretendard, sans-serif`;
      } else if (part === "chords") {
        const info = chordInfo(song, row);
        g.fillStyle = i % 2 ? "#13161c" : "#171a21";
        g.fillRect(0, y, LABEL_W, rh - 1);
        text = `${info.roman} · ${info.name}`;
        g.fillStyle = row === 1 ? "#f4c95d" : "#d6dbe3";
        g.font = "600 12px Pretendard, sans-serif";
      } else {
        g.fillStyle = i % 2 ? "#13161c" : "#171a21";
        g.fillRect(0, y, LABEL_W, rh - 1);
        text = DRUM_ROWS.find((r) => r.id === row).label;
        g.fillStyle = "#d6dbe3";
        g.font = "600 12px Pretendard, sans-serif";
      }
      g.fillText(text, 10, y + rh / 2 + 4);
    });
  }

  // ── 그리드 조작 ─────────────────────────────────────────────────────────
  let drag = null;

  function cellAt(e) {
    const rect = canvas.getBoundingClientRect();
    const step = Math.floor((e.clientX - rect.left) / CELL_W);
    const row = Math.floor((e.clientY - rect.top) / rowHeight(part));
    const rows = rowsFor(part);
    if (step < 0 || step >= totalSteps() || row < 0 || row >= rows.length) return null;
    return { step, row: rows[row] };
  }

  // 같은 줄에서 다음 음까지 남은 칸 — 새 음이 그 음을 덮지 않게 길이를 여기까지로 묶는다.
  function roomAfter(notes, midi, step) {
    let room = totalSteps() - step;
    for (const n of notes) if (n[2] === midi && n[0] > step) room = Math.min(room, n[0] - step);
    return room;
  }

  function noteAt(notes, midi, step) {
    return notes.findIndex((n) => n[2] === midi && step >= n[0] && step < n[0] + n[1]);
  }

  function setDrum(id, step, on) {
    const list = song.drums[id];
    const has = list.includes(step);
    if (on && !has) {
      list.push(step);
      list.sort((a, b) => a - b);
    } else if (!on && has) {
      list.splice(list.indexOf(step), 1);
    }
  }

  canvas.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return;
    const cell = cellAt(e);
    if (!cell) return;
    e.preventDefault();
    canvas.setPointerCapture(e.pointerId);
    const before = snapshot();
    if (PITCHED(part)) {
      const notes = song[part].notes;
      const hit = noteAt(notes, cell.row, cell.step);
      if (hit >= 0) {
        notes.splice(hit, 1);
        drag = { mode: "erase", before };
      } else if (notes.length >= SONG_MAKER.maxNotes) {
        status(`음표는 파트마다 ${SONG_MAKER.maxNotes}개까지입니다.`, "error");
        return;
      } else {
        const room = roomAfter(notes, cell.row, cell.step);
        const note = [cell.step, Math.min(lastLen, room), cell.row];
        notes.push(note);
        drag = { mode: "draw", before, note, room };
        sound(part, cell.row);
      }
    } else if (part === "chords") {
      const bar = Math.floor(cell.step / STEPS);
      const value = song.chords.bars[bar] === cell.row ? 0 : cell.row;
      song.chords.bars[bar] = value;
      drag = { mode: "chord", before, value };
      if (value) sound("chords", value);
    } else {
      const on = !song.drums[cell.row].includes(cell.step);
      setDrum(cell.row, cell.step, on);
      drag = { mode: "drum", before, on };
      if (on) sound("drums", cell.row);
    }
    draw();
  });

  canvas.addEventListener("pointermove", (e) => {
    if (!drag) return;
    const cell = cellAt(e);
    if (!cell) return;
    if (drag.mode === "draw") {
      // 누른 칸 안에서 손이 조금 흔들린 것은 끌기로 치지 않는다 — 그러면 마지막 길이로 찍은 음이 한 칸으로 줄어든다.
      if (!drag.moved && cell.step === drag.note[0]) return;
      drag.moved = true;
      const len = Math.max(1, Math.min(drag.room, cell.step - drag.note[0] + 1));
      if (len === drag.note[1]) return;
      drag.note[1] = len;
    } else if (drag.mode === "erase") {
      const notes = song[part].notes;
      const hit = noteAt(notes, cell.row, cell.step);
      if (hit < 0) return;
      notes.splice(hit, 1);
    } else if (drag.mode === "chord") {
      const bar = Math.floor(cell.step / STEPS);
      if (song.chords.bars[bar] === drag.value) return;
      song.chords.bars[bar] = drag.value;
    } else if (drag.mode === "drum") {
      if (song.drums[cell.row].includes(cell.step) === drag.on) return;
      setDrum(cell.row, cell.step, drag.on);
    }
    draw();
  });

  function endDrag() {
    if (!drag) return;
    if (drag.mode === "draw") lastLen = drag.note[1];
    const { before } = drag;
    drag = null;
    commit(before);
  }
  canvas.addEventListener("pointerup", endDrag);
  canvas.addEventListener("pointercancel", endDrag);

  // 왼쪽 이름 칸을 누르면 그 줄의 소리를 들어 본다.
  labels.addEventListener("pointerdown", (e) => {
    const rect = labels.getBoundingClientRect();
    const rows = rowsFor(part);
    const row = rows[Math.floor((e.clientY - rect.top) / rowHeight(part))];
    if (row != null) sound(part, row);
  });

  // ── 소리 ───────────────────────────────────────────────────────────────
  let audio = null;
  let output = null;
  function ensureAudio() {
    if (!audio) {
      audio = new AudioContext();
      output = audio.createGain();
      output.gain.value = PREVIEW_LEVEL;
      output.connect(audio.destination);
    }
    if (audio.state === "suspended") audio.resume();
    return audio;
  }
  function sound(p, value) {
    try {
      previewSound(ensureAudio(), song, p, value);
    } catch {
      // 들어 보기는 곁가지다 — 실패해도 편집은 그대로 된다
    }
  }

  // 미리 듣기 — 곡을 게임과 같은 방법으로 구워(renderTrackLoop) 반복으로 튼다. 틀어 둔 채 고치면 잠깐 뒤 다시 구워 **같은
  // 자리에서** 새 판으로 갈아 끼운다(30ms 교차 페이드) — 고치면서 바로 들을 수 있다.
  let playing = false;
  let current = null; // { source, gain, buffer, startedAt, offset, steps }
  let renderSerial = 0;
  let rerenderTimer = 0;
  let rafId = 0;

  function position() {
    if (!current) return 0;
    return Math.max(0, audio.currentTime - current.startedAt + current.offset) % current.buffer.duration;
  }

  async function renderAndSwap() {
    const serial = ++renderSerial;
    let buffer;
    try {
      buffer = await renderTrackLoop(songTrack("preview", song));
    } catch (err) {
      status(`미리 듣기를 만들지 못했습니다: ${err.message}`, "error");
      stopPlayback();
      return;
    }
    if (serial !== renderSerial || !playing) return;
    const fraction = current ? position() / current.buffer.duration : 0;
    const when = audio.currentTime + 0.03;
    const offset = (fraction * buffer.duration) % buffer.duration;
    const source = audio.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const gain = audio.createGain();
    gain.gain.setValueAtTime(0, when);
    gain.gain.linearRampToValueAtTime(1, when + 0.03);
    source.connect(gain).connect(output);
    source.start(when, offset);
    if (current) {
      current.gain.gain.setValueAtTime(1, when);
      current.gain.gain.linearRampToValueAtTime(0, when + 0.03);
      current.source.stop(when + 0.06);
    }
    current = { source, gain, buffer, startedAt: when, offset, steps: totalSteps() };
  }

  function scheduleRerender() {
    if (!playing) return;
    clearTimeout(rerenderTimer);
    rerenderTimer = setTimeout(renderAndSwap, 220);
  }

  async function startPlayback() {
    ensureAudio();
    playing = true;
    renderPlayButton();
    await renderAndSwap();
    if (!playing) return;
    playhead.hidden = false;
    tick();
  }

  function stopPlayback() {
    playing = false;
    renderSerial++;
    clearTimeout(rerenderTimer);
    cancelAnimationFrame(rafId);
    if (current) {
      const now = audio.currentTime;
      current.gain.gain.cancelScheduledValues(now);
      current.gain.gain.setValueAtTime(current.gain.gain.value, now);
      current.gain.gain.linearRampToValueAtTime(0, now + 0.08);
      current.source.stop(now + 0.1);
      current = null;
    }
    playhead.hidden = true;
    renderPlayButton();
    renderTime();
  }

  function tick() {
    if (!playing) return;
    if (current) {
      const x = (position() / current.buffer.duration) * current.steps * CELL_W;
      playhead.style.transform = `translateX(${x}px)`;
    }
    renderTime();
    rafId = requestAnimationFrame(tick);
  }

  const clock = (sec) => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, "0")}`;
  function renderTime() {
    const length = songSeconds(song);
    el("songTime").textContent = playing && current ? `${clock(position())} / ${clock(current.buffer.duration)}` : `한 바퀴 ${clock(length)}`;
  }

  function renderPlayButton() {
    el("songPlayLabel").textContent = playing ? "정지" : "미리 듣기";
    el("songPlayIcon").setAttribute("d", playing ? "M6 6h12v12H6z" : "M7 5l12 7-12 7z");
    el("songPlayButton").classList.toggle("on", playing);
  }

  el("songPlayButton").addEventListener("click", () => (playing ? stopPlayback() : startPlayback()));

  // "노래" 화면을 떠나면 멈춘다 — 다른 화면에서 일하는 동안 계속 나면 시끄럽다.
  const view = el("songMakerCard").closest(".view");
  new MutationObserver(() => { if (view.hidden && playing) stopPlayback(); })
    .observe(view, { attributes: true, attributeFilter: ["hidden"] });

  // ── 설정 칸 ─────────────────────────────────────────────────────────────
  const fill = (select, options) => {
    select.innerHTML = options.map(([value, label]) => `<option value="${value}">${label}</option>`).join("");
  };
  fill(el("songBars"), SONG_MAKER.barChoices.map((b) => [b, `${b}마디`]));
  fill(el("songKey"), NOTE_NAMES.map((n, i) => [i, n]));
  fill(el("songScale"), SCALES.map((s) => [s.id, s.label]));
  fill(el("songStyle"), CHORD_STYLES.map((s) => [s.id, s.label]));
  el("songBpm").min = SONG_MAKER.bpm.min;
  el("songBpm").max = SONG_MAKER.bpm.max;
  el("songSwing").min = 0;
  el("songSwing").max = SONG_MAKER.maxSwing;
  el("songName").maxLength = SONG_MAKER.maxNameLength;

  const instruments = { lead: LEAD_INSTRUMENTS, bass: BASS_INSTRUMENTS, chords: CHORD_INSTRUMENTS, drums: DRUM_KITS };
  const instKey = (p) => (p === "drums" ? "kit" : "inst");

  function renderControls() {
    const active = document.activeElement;
    const set = (id, value) => { if (el(id) !== active) el(id).value = value; };
    set("songName", song.name);
    set("songBpm", song.bpm);
    set("songBars", song.bars);
    set("songKey", song.key);
    set("songScale", song.scale);
    for (const key of ["swing", "reverb", "delay"]) {
      const id = `song${key[0].toUpperCase()}${key.slice(1)}`;
      set(id, song[key]);
      el(`${id}Value`).textContent = `${song[key]}%`;
    }
    for (const tab of el("songTabs").children) {
      const on = tab.dataset.part === part;
      tab.classList.toggle("on", on);
      tab.setAttribute("aria-selected", String(on));
    }
    const instSelect = el("songInst");
    if (instSelect.dataset.part !== part) {
      fill(instSelect, instruments[part].map((x) => [x.id, x.label]));
      instSelect.dataset.part = part;
    }
    instSelect.value = song[part][instKey(part)];
    el("songStyleField").hidden = part !== "chords";
    el("songSeventhsField").hidden = part !== "chords";
    el("songStyle").value = song.chords.style;
    el("songSevenths").checked = song.chords.sevenths;
    set("songVol", song[part].vol);
    el("songVolValue").textContent = `${song[part].vol}%`;
    el("songHint").textContent = `${HINTS[part]} · Space 재생/정지 · Ctrl+Z 되돌리기`;

    const isDirty = dirty();
    el("songDirty").hidden = !isDirty;
    el("songUndoButton").disabled = !undoStack.length;
    el("songRedoButton").disabled = !redoStack.length;
    el("songSaveButton").disabled = saving || !isDirty;
    el("songDeleteButton").disabled = editingId === null;
    const onMenu = editingId !== null && editingId === getMenuTrack();
    el("songUseButton").disabled = saving || (onMenu && !isDirty);
    el("songUseButton").textContent = onMenu ? (isDirty ? "저장하고 메뉴에 반영" : "메뉴에서 재생 중") : "메뉴에 틀기";
    el("songCount").textContent = `저장한 곡 ${songs.length} / ${maxSongs}`;
    renderPicker();
    renderTime();
  }

  function renderPicker() {
    const picker = el("songPicker");
    const options = songs.map((s) => [s.id, s.id === editingId ? song.name || s.name : s.name]);
    if (editingId === null) options.unshift(["", `${song.name || "새 노래"} (저장 전)`]);
    const html = options.map(([value, label]) => `<option value="${value}">${escape(label)}</option>`).join("");
    if (picker.innerHTML !== html) picker.innerHTML = html;
    picker.value = editingId ?? "";
  }
  const escape = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  el("songName").addEventListener("input", () => {
    song.name = el("songName").value;
    renderControls();
  });
  el("songBpm").addEventListener("change", () => {
    const value = Math.round(Number(el("songBpm").value));
    if (!Number.isFinite(value)) return renderControls();
    edit(() => { song.bpm = Math.max(SONG_MAKER.bpm.min, Math.min(SONG_MAKER.bpm.max, value)); });
  });
  el("songBars").addEventListener("change", () => edit(() => resizeBars(Number(el("songBars").value))));
  el("songKey").addEventListener("change", () => edit(() => changeKey(Number(el("songKey").value))));
  el("songScale").addEventListener("change", () => edit(() => changeScale(el("songScale").value)));
  el("songInst").addEventListener("change", () => {
    edit(() => { song[part][instKey(part)] = el("songInst").value; });
    if (PITCHED(part)) sound(part, PITCHED(part) && part === "lead" ? 69 : 33);
    else if (part === "chords") sound("chords", 1);
    else sound("drums", "kick");
  });
  el("songStyle").addEventListener("change", () => edit(() => { song.chords.style = el("songStyle").value; }));
  el("songSevenths").addEventListener("change", () => edit(() => { song.chords.sevenths = el("songSevenths").checked; }));

  // 슬라이더 — 끄는 동안 바로 반영하고(틀어 두었으면 다시 구워 들려준다), 놓을 때 되돌리기 한 단계로 묶는다.
  function slider(id, read, write) {
    let before = null;
    el(id).addEventListener("input", () => {
      before ??= snapshot();
      write(Number(el(id).value));
      el(`${id}Value`).textContent = `${read()}%`;
      scheduleRerender();
    });
    el(id).addEventListener("change", () => {
      if (before !== null) commit(before);
      before = null;
    });
  }
  slider("songSwing", () => song.swing, (v) => { song.swing = v; });
  slider("songReverb", () => song.reverb, (v) => { song.reverb = v; });
  slider("songDelay", () => song.delay, (v) => { song.delay = v; });
  slider("songVol", () => song[part].vol, (v) => { song[part].vol = v; });

  el("songTabs").addEventListener("click", (e) => {
    const tab = e.target.closest("[data-part]");
    if (!tab || tab.dataset.part === part) return;
    part = tab.dataset.part;
    renderControls();
    draw();
  });

  el("songClearPartButton").addEventListener("click", () => {
    const names = { lead: "멜로디", bass: "베이스", chords: "화음", drums: "드럼" };
    edit(() => {
      if (PITCHED(part)) song[part].notes = [];
      else if (part === "chords") song.chords.bars = song.chords.bars.map(() => 0);
      else for (const { id } of DRUM_ROWS) song.drums[id] = [];
    });
    status(`${names[part]}을(를) 비웠습니다 — 되돌리기로 살릴 수 있습니다.`);
  });

  el("songUndoButton").addEventListener("click", undo);
  el("songRedoButton").addEventListener("click", redo);

  document.addEventListener("keydown", (e) => {
    if (view.hidden || el("dashboard").hidden) return;
    const typing = e.target.closest?.("input, textarea, select, [contenteditable='true']");
    const mod = e.ctrlKey || e.metaKey;
    if (mod && !typing && e.key.toLowerCase() === "z") {
      e.preventDefault();
      if (e.shiftKey) redo();
      else undo();
    } else if (mod && !typing && e.key.toLowerCase() === "y") {
      e.preventDefault();
      redo();
    } else if (e.code === "Space" && !typing && !e.target.closest?.("button")) {
      e.preventDefault();
      if (playing) stopPlayback();
      else startPlayback();
    }
  });

  // ── 곡 열기 · 저장 · 지우기 ──────────────────────────────────────────────
  function open(id, data) {
    editingId = id;
    song = normalizeSong(JSON.parse(JSON.stringify(data)));
    savedJson = id === null ? null : snapshot();
    undoStack = [];
    redoStack = [];
    afterChange();
  }

  const leaveOk = () => !dirty() || window.confirm("저장하지 않은 내용이 사라집니다. 계속할까요?");

  el("songPicker").addEventListener("change", () => {
    const id = el("songPicker").value;
    if (id === (editingId ?? "")) return;
    if (!leaveOk()) {
      renderPicker();
      return;
    }
    const found = songs.find((s) => s.id === id);
    if (found) {
      open(found.id, found.song);
      status("");
    }
  });

  el("songNewButton").addEventListener("click", () => {
    if (!leaveOk()) return;
    open(null, newSong());
    status("새 노래를 시작했습니다 — 화음 · 베이스 · 드럼을 깔아 두었으니 멜로디부터 찍어 보세요.");
  });

  el("songCopyButton").addEventListener("click", () => {
    const copy = JSON.parse(snapshot());
    copy.name = `${song.name} 복사본`.slice(0, SONG_MAKER.maxNameLength);
    open(null, copy);
    status("복제했습니다 — 저장하면 새 곡으로 남습니다.");
  });

  function upsert(saved) {
    songs = [saved, ...songs.filter((s) => s.id !== saved.id)];
    onSongsChange(songs);
  }

  async function save() {
    if (!song.name.trim()) {
      status("곡 이름을 적어 주세요.", "error");
      el("songName").focus();
      return false;
    }
    saving = true;
    renderControls();
    status("저장하는 중…");
    const sent = snapshot();
    try {
      const res = await request("/api/admin/songs", { method: "POST", body: { id: editingId, song: JSON.parse(sent) } });
      upsert(res.song);
      editingId = res.song.id;
      // 서버가 정리한 모양(이름 앞뒤 빈칸 등)으로 맞춘다 — 저장하는 사이 고친 것이 있으면 그대로 두어 "저장 안 됨"으로 남긴다.
      savedJson = JSON.stringify(normalizeSong(res.song.song));
      if (snapshot() === sent) song = JSON.parse(savedJson);
      const live = editingId === getMenuTrack();
      status(live ? "저장했습니다 — 지금 메뉴에서 트는 곡이라 접속자들은 5초 안에 새 판으로 바뀝니다." : "저장했습니다.", "ok");
      return true;
    } catch (err) {
      status(err.message, "error");
      return false;
    } finally {
      saving = false;
      afterChange();
    }
  }
  el("songSaveButton").addEventListener("click", save);

  el("songUseButton").addEventListener("click", async () => {
    if (dirty() && !(await save())) return;
    try {
      const res = await request("/api/admin/menu-track", { method: "POST", body: { track: editingId } });
      onMenuTrackChange(res.track);
      status(`"${song.name}"을(를) 메뉴 배경음악으로 틀었습니다 — 접속자들은 5초 안에 바뀝니다.`, "ok");
    } catch (err) {
      status(err.message, "error");
    }
    renderControls();
  });

  el("songDeleteButton").addEventListener("click", async () => {
    if (editingId === null) return;
    const onMenu = editingId === getMenuTrack();
    const warn = onMenu ? "\n지금 메뉴에서 트는 곡이라 1번 곡으로 바뀝니다." : "";
    if (!window.confirm(`"${song.name}"을(를) 지울까요? 되돌릴 수 없습니다.${warn}`)) return;
    try {
      const res = await request("/api/admin/songs/delete", { method: "POST", body: { id: editingId } });
      songs = songs.filter((s) => s.id !== editingId);
      onSongsChange(songs);
      onMenuTrackChange(res.menuTrack);
      if (songs.length) open(songs[0].id, songs[0].song);
      else open(null, newSong());
      status("지웠습니다.", "ok");
    } catch (err) {
      status(err.message, "error");
    }
  });

  window.addEventListener("beforeunload", (e) => {
    if (loaded && editingId !== null && dirty()) {
      e.preventDefault();
      e.returnValue = "";
    }
  });

  // 저장된 곡을 받아 온다 — 처음 한 번은 가장 최근에 고친 곡을 연다(없으면 새 노래).
  async function refresh() {
    try {
      const res = await request("/api/admin/songs");
      songs = res.songs;
      maxSongs = res.max ?? maxSongs;
      onSongsChange(songs);
      if (!loaded) {
        loaded = true;
        if (songs.length) open(songs[0].id, songs[0].song);
        else open(null, newSong());
      } else {
        renderControls();
      }
    } catch (err) {
      status(err.message, "error");
    }
  }

  open(null, song);
  return {
    refresh,
    // 메뉴 배경음악 카드에서 곡을 바꾸면 "메뉴에 틀기" 단추 글자를 맞춘다.
    menuTrackChanged: () => renderControls(),
    // 메뉴 배경음악 카드의 "편집" — 그 곡을 편집기에 연다.
    edit(id) {
      const found = songs.find((s) => s.id === id);
      if (!found || id === editingId || !leaveOk()) return;
      open(found.id, found.song);
      el("songMakerCard").scrollIntoView({ behavior: "smooth", block: "start" });
    },
  };
}
