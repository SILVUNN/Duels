"""스킨 · 꾸미기 아이템을 가진 계정 수 — 얼티밋 등급(달빛 칼 · 달의 여신 얼굴)이 세상에 몇 개 있는지 보여 준다(사용자 요청 — "얼티밋 등급은 몇개가 존재하는지 볼수 있다.
(단, 중복은 카운트되지 않는다). 한 계정당 보유중인 1개만 인정된다"). 설계는 0. 설계/7. 경제 시스템.md "얼티밋이 몇 개 있는지".

- **센 값 = 그 아이템을 지금 가진 계정 수**다. 한 계정은 몇 번을 갖고 있든 1로 센다 — 프로필의 ownedSkins(무기 스킨) ·
  ownedCosmetics(꾸미기)에 같은 id가 두 번 들어가 있어도(예전 저장 · 클라이언트 신뢰 모델) 계정 하나로 친다. 장착만 돼 있고
  가진 목록에 없는 것은 세지 않는다.
- 관리자가 시험용으로 만든 봇 계정(accounts.is_bot)은 세지 않는다 — 진짜 사람이 가진 수가 아니다.
- 어느 아이템이 얼티밋인지는 서버가 모른다(목록은 1. 게임/src/config.js의 SKINS · COSMETICS에 있다) — 클라이언트가 얼티밋
  id를 넘기고, 서버는 그 id들만 센다(무기 스킨과 꾸미기 id는 겹치지 않으므로 두 목록을 함께 본다). id는 영문 · 숫자만, 한 번에 MAX_IDS개까지.
- 세는 건 profiles 전체를 훑는 일이라 잠깐 담아 둔다(리더보드와 같은 방식): 프로필이 저장되면 "낡음"만 표시하고(mark_dirty),
  다음 요청 때 MIN_AGE초가 지났으면 다시 센다. 저장이 없어도 MAX_AGE초마다 다시 센다(관리자 조정처럼 저장을 거치지 않는 변화).
  먼저 글자열로 그 id가 들어 있는 프로필만 거른 뒤(LIKE) 그 안에서 가진 목록을 확인하므로 가진 사람이 적을수록 빠르다.
"""

import re
import sqlite3
import threading
import time

MAX_IDS = 20
ID_RE = re.compile(r"^[A-Za-z0-9]{1,40}$")
MIN_AGE = 5.0
MAX_AGE = 60.0

_db_path = None
_cache = {}  # id → (센 시각, 개수)
_dirty_at = 0.0  # 마지막으로 프로필이 저장된 시각
_lock = threading.Lock()


def init(db_path):
    global _db_path
    _db_path = db_path


def mark_dirty():
    """프로필이 저장됐다 — 담아 둔 수를 다음 요청 때(MIN_AGE초가 지났으면) 다시 센다."""
    global _dirty_at
    _dirty_at = time.time()


def clean_ids(raw):
    """"a,b,c" → 올바른 id 목록(중복 제거, 순서 유지). 틀린 id는 버린다."""
    out = []
    for part in (raw or "").split(","):
        part = part.strip()
        if ID_RE.match(part) and part not in out:
            out.append(part)
        if len(out) >= MAX_IDS:
            break
    return out


def _count(conn, skin_id):
    row = conn.execute(
        """
        SELECT COUNT(*) FROM profiles p
        JOIN accounts a ON a.username = p.username
        WHERE a.is_bot = 0
          AND p.data LIKE ?
          AND (EXISTS (SELECT 1 FROM json_each(p.data, '$.ownedSkins') WHERE json_each.value = ?)
               OR EXISTS (SELECT 1 FROM json_each(p.data, '$.ownedCosmetics') WHERE json_each.value = ?))
        """,
        (f'%"{skin_id}"%', skin_id, skin_id),
    ).fetchone()
    return int(row[0]) if row else 0


def counts(ids):
    """{id: 가진 계정 수}. 담아 둔 값이 낡았으면 다시 센다."""
    now = time.time()
    with _lock:
        stale = [
            i for i in ids
            if i not in _cache
            or now - _cache[i][0] >= MAX_AGE
            or (_cache[i][0] < _dirty_at and now - _cache[i][0] >= MIN_AGE)
        ]
        if stale:
            conn = sqlite3.connect(str(_db_path))
            try:
                for i in stale:
                    _cache[i] = (now, _count(conn, i))
            finally:
                conn.close()
        return {i: _cache[i][1] for i in ids}
