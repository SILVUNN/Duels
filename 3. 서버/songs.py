"""노래 만들기 — 관리자가 관리자 페이지에서 만든 메뉴 배경음악(0. 설계/23. 노래 만들기.md).

server.py가 /api/admin/songs*, /api/menu-song 요청을 여기로 위임한다.

곡은 음표 · 화음 · 북 칸 같은 **데이터**로만 저장한다(소리 파일이 아니다) — 모든 접속자의 게임이 이 데이터로 곡을 직접 굽는다
(1. 게임/src/songMaker.js). 그래서 관리자 화면이 보낸 값을 그대로 믿지 않고 종류 · 범위 · 개수를 여기서 다시 검사한다
(clean_song). 상한은 1. 게임/src/config.js의 SONG_MAKER와, 음색 · 음계 목록은 songMaker.js와 같다 — 함께 고친다.
"""

import json
import re
import secrets
import sqlite3
import threading
import time

MAX_SONGS = 30
MAX_NAME_LEN = 24
BPM_MIN, BPM_MAX = 60, 200
BAR_CHOICES = (1, 2, 4, 8, 16)
STEPS_PER_BAR = 16
MAX_NOTES = 512
MAX_SWING = 60
LEAD_RANGE = (60, 84)
BASS_RANGE = (24, 48)
SCALES = ("major", "minor", "dorian", "harmonicMinor", "pentaMajor", "pentaMinor")
LEAD_INSTS = ("saw", "square", "pluck", "bell", "flute")
BASS_INSTS = ("sub", "saw", "pluck", "square")
CHORD_INSTS = ("pad", "piano", "organ", "stab")
CHORD_STYLES = ("hold", "beats", "offbeat", "pulse", "arp")
DRUM_KITS = ("electro", "acoustic", "chip")
DRUM_ROWS = ("kick", "snare", "clap", "hat", "open")
# 곡 하나를 저장하는 요청의 상한 — 음표가 상한까지 꽉 찬 16마디 곡도 30KB 안쪽이다. 다른 API(20KB)보다 크게 받는다.
MAX_BODY_BYTES = 64_000

SONG_ID_RE = re.compile(r"^song-[0-9a-f]{8}$")

_db_path = None
_lock = threading.Lock()
# id → 수정 시각(ms). /api/server-status(접속자마다 5초에 한 번)가 "고른 곡이 만든 곡인가, 몇 번째 판인가"를 묻는데, 그때마다
# DB를 열지 않도록 메모리에 들고 있는다. 저장 · 지우기가 이 표를 함께 고친다.
_revs = {}


def init(db_path):
    global _db_path
    _db_path = db_path
    conn = _connect()
    try:
        conn.execute("""
            CREATE TABLE IF NOT EXISTS songs (
              id          TEXT PRIMARY KEY,
              name        TEXT NOT NULL,
              data        TEXT NOT NULL,
              created_by  TEXT NOT NULL,
              created_at  REAL NOT NULL,
              updated_at  REAL NOT NULL
            )
        """)
        conn.commit()
        with _lock:
            _revs.clear()
            for row in conn.execute("SELECT id, updated_at FROM songs"):
                _revs[row["id"]] = int(row["updated_at"] * 1000)
    finally:
        conn.close()


def _connect():
    conn = sqlite3.connect(str(_db_path), timeout=10)
    conn.row_factory = sqlite3.Row
    return conn


def is_song_id(value):
    return isinstance(value, str) and SONG_ID_RE.match(value) is not None


def exists(song_id):
    with _lock:
        return song_id in _revs


def rev(song_id):
    """그 곡의 판(수정 시각, ms) — 없으면 None. 게임이 이 값이 바뀌면 곡을 다시 받아 간다."""
    with _lock:
        return _revs.get(song_id)


def _is_int(value):
    return isinstance(value, int) and not isinstance(value, bool)


def clean_song(data):
    """관리자 화면이 보낸 곡을 검사한다 — (정리된 곡, 오류 문구). 틀린 칸이 있으면 고치지 않고 거절한다(무엇이 틀렸는지 알려 준다)."""
    if not isinstance(data, dict):
        return None, "곡 데이터가 없습니다."

    def int_in(key, lo, hi, label, source=data):
        value = source.get(key)
        if not _is_int(value) or not lo <= value <= hi:
            raise ValueError(f"{label}: {lo} ~ {hi} 사이의 정수여야 합니다.")
        return value

    def choice(source, key, options, label):
        value = source.get(key)
        if value not in options:
            raise ValueError(f"{label}: 고를 수 있는 값이 아닙니다.")
        return value

    def part(key, label):
        value = data.get(key)
        if not isinstance(value, dict):
            raise ValueError(f"{label} 데이터가 없습니다.")
        return value

    try:
        name = data.get("name")
        name = name.strip() if isinstance(name, str) else ""
        if not name:
            raise ValueError("곡 이름을 적어 주세요.")
        if len(name) > MAX_NAME_LEN:
            raise ValueError(f"곡 이름은 {MAX_NAME_LEN}자까지입니다.")
        bars = data.get("bars")
        if bars not in BAR_CHOICES or not _is_int(bars):
            raise ValueError("마디 수가 올바르지 않습니다.")
        total = bars * STEPS_PER_BAR

        def notes(source, label, lo, hi):
            value = source.get("notes")
            if not isinstance(value, list):
                raise ValueError(f"{label} 음표가 올바르지 않습니다.")
            if len(value) > MAX_NOTES:
                raise ValueError(f"{label} 음표는 {MAX_NOTES}개까지입니다.")
            out = []
            for note in value:
                if not (isinstance(note, list) and len(note) == 3 and all(_is_int(x) for x in note)):
                    raise ValueError(f"{label} 음표가 올바르지 않습니다.")
                step, length, midi = note
                if not (0 <= step < total and 1 <= length and step + length <= total and lo <= midi <= hi):
                    raise ValueError(f"{label} 음표가 곡 밖으로 나갔습니다.")
                out.append([step, length, midi])
            return out

        lead = part("lead", "멜로디")
        bass = part("bass", "베이스")
        chords = part("chords", "화음")
        drums = part("drums", "드럼")
        chord_bars = chords.get("bars")
        if not isinstance(chord_bars, list) or len(chord_bars) != bars or not all(_is_int(x) and 0 <= x <= 7 for x in chord_bars):
            raise ValueError("화음 진행이 올바르지 않습니다.")
        if not isinstance(chords.get("sevenths"), bool):
            raise ValueError("7화음 설정이 올바르지 않습니다.")
        clean = {
            "name": name,
            "bpm": int_in("bpm", BPM_MIN, BPM_MAX, "빠르기(BPM)"),
            "bars": bars,
            "key": int_in("key", 0, 11, "조"),
            "scale": choice(data, "scale", SCALES, "음계"),
            "swing": int_in("swing", 0, MAX_SWING, "스윙"),
            "reverb": int_in("reverb", 0, 100, "잔향"),
            "delay": int_in("delay", 0, 100, "딜레이"),
            "lead": {
                "inst": choice(lead, "inst", LEAD_INSTS, "멜로디 음색"),
                "vol": int_in("vol", 0, 100, "멜로디 음량", lead),
                "notes": notes(lead, "멜로디", *LEAD_RANGE),
            },
            "bass": {
                "inst": choice(bass, "inst", BASS_INSTS, "베이스 음색"),
                "vol": int_in("vol", 0, 100, "베이스 음량", bass),
                "notes": notes(bass, "베이스", *BASS_RANGE),
            },
            "chords": {
                "inst": choice(chords, "inst", CHORD_INSTS, "화음 음색"),
                "style": choice(chords, "style", CHORD_STYLES, "화음 리듬"),
                "vol": int_in("vol", 0, 100, "화음 음량", chords),
                "sevenths": chords["sevenths"],
                "bars": list(chord_bars),
            },
            "drums": {
                "kit": choice(drums, "kit", DRUM_KITS, "드럼 소리"),
                "vol": int_in("vol", 0, 100, "드럼 음량", drums),
            },
        }
        for row in DRUM_ROWS:
            steps = drums.get(row)
            if not isinstance(steps, list) or len(steps) > total or not all(_is_int(x) and 0 <= x < total for x in steps):
                raise ValueError("드럼 칸이 올바르지 않습니다.")
            clean["drums"][row] = sorted(set(steps))
    except ValueError as err:
        return None, str(err)
    return clean, None


def _summary(row):
    song = json.loads(row["data"])
    return {
        "id": row["id"],
        "name": row["name"],
        "createdBy": row["created_by"],
        "createdAt": int(row["created_at"] * 1000),
        "updatedAt": int(row["updated_at"] * 1000),
        "song": song,
    }


def listing():
    """관리자 화면 — 최근에 고친 것부터, 곡 데이터까지(편집기가 바로 연다)."""
    conn = _connect()
    try:
        rows = conn.execute("SELECT * FROM songs ORDER BY updated_at DESC").fetchall()
    finally:
        conn.close()
    return {"songs": [_summary(row) for row in rows], "max": MAX_SONGS}


def get(song_id):
    if not is_song_id(song_id):
        return None
    conn = _connect()
    try:
        row = conn.execute("SELECT * FROM songs WHERE id = ?", (song_id,)).fetchone()
    finally:
        conn.close()
    return _summary(row) if row else None


def save(song_id, data, by, now=None):
    """새로 만들거나(song_id 없음) 고친다 — (저장된 곡, 오류 문구)."""
    clean, error = clean_song(data)
    if error:
        return None, error
    now = time.time() if now is None else now
    blob = json.dumps(clean, ensure_ascii=False, separators=(",", ":"))
    conn = _connect()
    try:
        if song_id is None:
            count = conn.execute("SELECT COUNT(*) AS n FROM songs").fetchone()["n"]
            if count >= MAX_SONGS:
                return None, f"곡은 {MAX_SONGS}개까지 저장할 수 있습니다. 안 쓰는 곡을 지워 주세요."
            song_id = f"song-{secrets.token_hex(4)}"
            while conn.execute("SELECT 1 FROM songs WHERE id = ?", (song_id,)).fetchone():
                song_id = f"song-{secrets.token_hex(4)}"
            conn.execute(
                "INSERT INTO songs (id, name, data, created_by, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)",
                (song_id, clean["name"], blob, by, now, now),
            )
        else:
            if not is_song_id(song_id):
                return None, "없는 곡입니다."
            cur = conn.execute("UPDATE songs SET name = ?, data = ?, updated_at = ? WHERE id = ?",
                               (clean["name"], blob, now, song_id))
            if cur.rowcount == 0:
                return None, "없는 곡입니다. 다른 곳에서 지웠을 수 있습니다."
        conn.commit()
        with _lock:
            _revs[song_id] = int(now * 1000)
    finally:
        conn.close()
    return get(song_id), None


def delete(song_id):
    if not is_song_id(song_id):
        return "없는 곡입니다."
    conn = _connect()
    try:
        cur = conn.execute("DELETE FROM songs WHERE id = ?", (song_id,))
        conn.commit()
    finally:
        conn.close()
    with _lock:
        _revs.pop(song_id, None)
    return None if cur.rowcount else "없는 곡입니다."
