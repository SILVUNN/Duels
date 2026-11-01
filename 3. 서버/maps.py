"""맵 메이커 — 사람들이 만든 맵의 저장·공개·둘러보기(0. 설계/6. 맵/6. 맵 메이커.md).

server.py가 /api/maps* 요청을, match.py가 커스텀 대전 방의 맵을 여기로 위임한다.

클라이언트가 보낸 맵을 그대로 믿지 않는다 — 다른 사람의 게임이 이 데이터로 맵을 짓기 때문에, 종류·범위·개수를
여기서 다시 검사하고 숫자를 정수로 자른다(clean_map). 상한은 1. 게임/src/config.js의 MAP_MAKER와 같다.
"""

import json
import secrets
import sqlite3
from datetime import datetime, timezone

MAX_MAPS_PER_USER = 20
MAX_BLOCKS = 150
MAX_NAME_LEN = 24
MAX_SIZE = 60
MAX_TOP = 24  # 블록 꼭대기 높이 상한 — 담 높이 30과 투명 천장 아래에서 움직일 틈을 남긴다
BROWSE_LIMIT = 40

SIZES = {"small": (40, 80), "medium": (60, 120), "large": (60, 150)}
THEMES = ("arena", "desert", "neon", "space", "sakura", "frost")
BLOCK_TYPES = ("wall", "cover", "tall", "crate", "pillar", "platform", "stairs", "sandbag")

# 헷갈리는 글자(0/O, 1/I)를 뺐다 — 친구에게 말로 불러 주는 코드다.
CODE_LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
CODE_LENGTH = 6

_db_path = None


def init(db_path):
    global _db_path
    _db_path = db_path
    conn = _get_db()
    try:
        conn.execute("""
            CREATE TABLE IF NOT EXISTS custom_maps (
                code TEXT PRIMARY KEY,
                owner TEXT NOT NULL,
                name TEXT NOT NULL,
                theme TEXT NOT NULL,
                size TEXT NOT NULL,
                data TEXT NOT NULL,
                published INTEGER NOT NULL DEFAULT 0,
                plays INTEGER NOT NULL DEFAULT 0,
                likes INTEGER NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            )
        """)
        conn.execute("CREATE INDEX IF NOT EXISTS idx_custom_maps_owner ON custom_maps (owner)")
        conn.execute("CREATE INDEX IF NOT EXISTS idx_custom_maps_published ON custom_maps (published, likes)")
        conn.execute("""
            CREATE TABLE IF NOT EXISTS custom_map_likes (
                code TEXT NOT NULL,
                username TEXT NOT NULL,
                PRIMARY KEY (code, username)
            )
        """)
        conn.commit()
    finally:
        conn.close()


def _get_db():
    conn = sqlite3.connect(str(_db_path))
    conn.row_factory = sqlite3.Row
    return conn


def _now():
    return datetime.now(timezone.utc).isoformat()


def new_code(length=CODE_LENGTH):
    return "".join(secrets.choice(CODE_LETTERS) for _ in range(length))


def _int(value, lo, hi, fallback):
    """숫자가 아니거나(참/거짓 포함) NaN이면 fallback, 아니면 범위 안의 정수."""
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        return fallback
    if value != value or value in (float("inf"), float("-inf")):
        return fallback
    return max(lo, min(hi, int(round(value))))


def clean_name(value):
    if not isinstance(value, str):
        return None
    name = " ".join(value.split())[:MAX_NAME_LEN]
    return name or None


def clean_map(raw):
    """(맵, None) 또는 (None, 오류 문구). 돌려주는 맵은 다른 사람의 게임에 넘겨도 안전하다."""
    if not isinstance(raw, dict):
        return None, "맵 데이터가 올바르지 않습니다."
    name = clean_name(raw.get("name"))
    if not name:
        return None, "맵 이름을 입력해 주세요."
    theme = raw.get("theme") if raw.get("theme") in THEMES else THEMES[0]
    size = raw.get("size") if raw.get("size") in SIZES else "medium"
    half_w, half_l = SIZES[size]
    raw_blocks = raw.get("blocks")
    if not isinstance(raw_blocks, list):
        return None, "맵 데이터가 올바르지 않습니다."
    if len(raw_blocks) > MAX_BLOCKS:
        return None, f"블록은 {MAX_BLOCKS}개까지 놓을 수 있습니다."
    blocks = []
    for b in raw_blocks:
        if not isinstance(b, dict) or b.get("t") not in BLOCK_TYPES:
            continue
        h = _int(b.get("h"), 2, MAX_TOP, 4)
        y = _int(b.get("y"), 0, MAX_TOP - h, 0)
        blocks.append({
            "t": b["t"],
            "x": _int(b.get("x"), -half_w, half_w, 0),
            "y": y,
            "z": _int(b.get("z"), -half_l, half_l, 0),
            "w": _int(b.get("w"), 2, MAX_SIZE, 4),
            "h": h,
            "d": _int(b.get("d"), 2, MAX_SIZE, 4),
            "r": _int(b.get("r"), 0, 3, 0),
        })
    spawns = raw.get("spawns") if isinstance(raw.get("spawns"), dict) else {}

    def spawn(team, sign):
        s = spawns.get(team) if isinstance(spawns.get(team), dict) else {}
        margin = 10  # 스폰 자리 셋이 담에 묻히지 않게
        z = _int(s.get("z"), 4, half_l - margin, half_l - 20) if sign > 0 else _int(s.get("z"), -(half_l - margin), -4, -(half_l - 20))
        return {"x": _int(s.get("x"), -(half_w - margin), half_w - margin, 0), "z": z}

    return {
        "name": name, "theme": theme, "size": size, "mirror": raw.get("mirror") is not False,
        "spawns": {"red": spawn("red", -1), "blue": spawn("blue", 1)},
        "blocks": blocks,
    }, None


def _public(row, username, with_data=True):
    out = {
        "code": row["code"], "owner": row["owner"], "name": row["name"], "theme": row["theme"], "size": row["size"],
        "published": bool(row["published"]), "plays": row["plays"], "likes": row["likes"],
        "updatedAt": row["updated_at"], "mine": row["owner"] == username,
    }
    if with_data:
        out["data"] = json.loads(row["data"])
    return out


def list_mine(username):
    conn = _get_db()
    try:
        rows = conn.execute("SELECT * FROM custom_maps WHERE owner = ? ORDER BY updated_at DESC", (username,)).fetchall()
        return [_public(r, username) for r in rows]
    finally:
        conn.close()


def browse(username, sort="popular"):
    order = "updated_at DESC" if sort == "new" else "likes DESC, plays DESC, updated_at DESC"
    conn = _get_db()
    try:
        rows = conn.execute(f"SELECT * FROM custom_maps WHERE published = 1 ORDER BY {order} LIMIT ?", (BROWSE_LIMIT,)).fetchall()
        liked = {r["code"] for r in conn.execute("SELECT code FROM custom_map_likes WHERE username = ?", (username,))}
        out = []
        for r in rows:
            item = _public(r, username)
            item["liked"] = r["code"] in liked
            out.append(item)
        return out
    finally:
        conn.close()


def get_map(username, code):
    """(맵, None) 또는 (None, 오류). 비공개 맵은 만든 사람만 본다 — 없는 맵과 같은 답을 준다."""
    conn = _get_db()
    try:
        row = conn.execute("SELECT * FROM custom_maps WHERE code = ?", (code,)).fetchone()
        if row is None or (not row["published"] and row["owner"] != username):
            return None, "맵을 찾을 수 없습니다."
        item = _public(row, username)
        item["liked"] = conn.execute("SELECT 1 FROM custom_map_likes WHERE code = ? AND username = ?", (code, username)).fetchone() is not None
        return item, None
    finally:
        conn.close()


def save_map(username, code, raw):
    """새로 만들거나(code 없음) 고친다. 공개 여부·좋아요·판수는 그대로 둔다."""
    data, error = clean_map(raw)
    if error:
        return None, error
    now = _now()
    text = json.dumps(data, ensure_ascii=False, separators=(",", ":"))
    conn = _get_db()
    try:
        if code:
            row = conn.execute("SELECT owner FROM custom_maps WHERE code = ?", (code,)).fetchone()
            if row is None or row["owner"] != username:
                return None, "맵을 찾을 수 없습니다."
            conn.execute(
                "UPDATE custom_maps SET name = ?, theme = ?, size = ?, data = ?, updated_at = ? WHERE code = ?",
                (data["name"], data["theme"], data["size"], text, now, code),
            )
        else:
            count = conn.execute("SELECT COUNT(*) FROM custom_maps WHERE owner = ?", (username,)).fetchone()[0]
            if count >= MAX_MAPS_PER_USER:
                return None, f"맵은 계정당 {MAX_MAPS_PER_USER}개까지 저장할 수 있습니다."
            for _ in range(8):  # 코드가 겹치면 새로 뽑는다
                code = new_code()
                try:
                    conn.execute(
                        "INSERT INTO custom_maps (code, owner, name, theme, size, data, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
                        (code, username, data["name"], data["theme"], data["size"], text, now, now),
                    )
                    break
                except sqlite3.IntegrityError:
                    code = None
            if not code:
                return None, "잠시 후 다시 시도해 주세요."
        conn.commit()
        return {"code": code, "data": data, "updatedAt": now}, None
    finally:
        conn.close()


def delete_map(username, code, is_admin=False):
    conn = _get_db()
    try:
        row = conn.execute("SELECT owner FROM custom_maps WHERE code = ?", (code,)).fetchone()
        if row is None or (row["owner"] != username and not is_admin):
            return "맵을 찾을 수 없습니다."
        conn.execute("DELETE FROM custom_maps WHERE code = ?", (code,))
        conn.execute("DELETE FROM custom_map_likes WHERE code = ?", (code,))
        conn.commit()
        return None
    finally:
        conn.close()


def set_published(username, code, on):
    conn = _get_db()
    try:
        row = conn.execute("SELECT owner FROM custom_maps WHERE code = ?", (code,)).fetchone()
        if row is None or row["owner"] != username:
            return "맵을 찾을 수 없습니다."
        conn.execute("UPDATE custom_maps SET published = ? WHERE code = ?", (1 if on else 0, code))
        conn.commit()
        return None
    finally:
        conn.close()


def set_like(username, code, on):
    """(좋아요 수, None) 또는 (None, 오류). 눌러 놓은 표는 맵마다 하나뿐이라(PRIMARY KEY) 여러 번 보내도 한 번이다."""
    conn = _get_db()
    try:
        row = conn.execute("SELECT published, owner FROM custom_maps WHERE code = ?", (code,)).fetchone()
        if row is None or (not row["published"] and row["owner"] != username):
            return None, "맵을 찾을 수 없습니다."
        if on:
            conn.execute("INSERT OR IGNORE INTO custom_map_likes (code, username) VALUES (?, ?)", (code, username))
        else:
            conn.execute("DELETE FROM custom_map_likes WHERE code = ? AND username = ?", (code, username))
        count = conn.execute("SELECT COUNT(*) FROM custom_map_likes WHERE code = ?", (code,)).fetchone()[0]
        conn.execute("UPDATE custom_maps SET likes = ? WHERE code = ?", (count, code))
        conn.commit()
        return count, None
    finally:
        conn.close()


def load_for_room(username, code):
    """대전 방에 쓸 맵 — (맵 데이터, None) 또는 (None, 오류)."""
    item, error = get_map(username, code)
    if error:
        return None, error
    return item["data"], None


def record_play(code):
    conn = _get_db()
    try:
        conn.execute("UPDATE custom_maps SET plays = plays + 1 WHERE code = ?", (code,))
        conn.commit()
    finally:
        conn.close()
