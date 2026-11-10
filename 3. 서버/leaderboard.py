"""레벨/랭크전 리더보드 — server.py가 /api/leaderboard 요청을 여기로 위임한다(사용자 확정).

profiles 테이블 전체를 훑어 레벨/랭크 포인트로 정렬한다. 이 프로젝트 규모(소규모 하비
프로젝트)에서는 사용자 수가 많지 않아 인덱스나 캐시 없이 요청마다 다시 계산해도 충분하다
(문서 미기재 설계 결정) — 나중에 사용자가 많아지면 그때 다시 생각한다.

레벨/경험치/랭크 포인트는 이 프로젝트의 다른 값들과 같은 클라이언트 신뢰 모델이다
(2. 개발/3. 서버 기술 선택.md "신뢰 모델" 참고) — 리더보드도 프로필에 저장된 값을 그대로
보여줄 뿐 따로 검증하지 않는다(치트 방지는 범위 밖, 같은 문서에 이미 명시돼 있다).
"""

import json
import sqlite3

import admin
import ranks

LEVEL_LIMIT = 50
# 랭크 리더보드는 레벨보다 넓게 보여준다(사용자 확정 — "리더보드에는 상위 500등까지
# 들어갈수 있어") — season.py의 LEADERBOARD_RANK_LIMIT과 같은 값으로 유지한다.
RANK_LIMIT = 500

_db_path = None


def init(db_path):
    global _db_path
    _db_path = db_path


def _get_db():
    conn = sqlite3.connect(str(_db_path))
    conn.row_factory = sqlite3.Row
    return conn


def _pack(sorted_entries, username, extra_fields, limit):
    top = [
        {"rank": i + 1, "username": e["username"], **{k: e[k] for k in extra_fields}}
        for i, e in enumerate(sorted_entries[:limit])
    ]
    my_rank = next((i + 1 for i, e in enumerate(sorted_entries) if e["username"] == username), None)
    return top, my_rank


def get_leaderboard(username):
    conn = _get_db()
    try:
        rows = conn.execute("SELECT username, data FROM profiles").fetchall()
    finally:
        conn.close()

    # 차단된 계정은 풀릴 때까지 리더보드에서 완전히 뺀다(사용자 요청 — "차단된 계정은
    # 리더보드에 풀릴때가지 안뜨게"). 차단 중엔 로그인도 막혀 있어(server.py의
    # require_auth) username 인자가 차단된 계정 자신일 일은 없다 — 남들 눈에만 안 보이면
    # 된다.
    banned = admin.banned_usernames()

    entries = []
    for row in rows:
        if row["username"] in banned:
            continue
        try:
            data = json.loads(row["data"])
        except json.JSONDecodeError:
            continue
        entries.append({
            "username": row["username"],
            "level": data.get("level", 1),
            "exp": data.get("exp", 0),
            "rankPoints": ranks.clamp_rank_points(data.get("rankPoints", 0)) or 0,  # 상한 밖의 옛 값도 잘라 보인다
        })

    # 레벨은 레벨 → 그 안의 경험치 순, 랭크는 포인트 순 — 동점이면 아이디로 묶어 순서가
    # 매 요청마다 흔들리지 않게 한다.
    by_level = sorted(entries, key=lambda e: (-e["level"], -e["exp"], e["username"]))
    by_rank = sorted(entries, key=lambda e: (-e["rankPoints"], e["username"]))

    level_top, my_level_rank = _pack(by_level, username, ["level", "exp"], LEVEL_LIMIT)
    rank_top, my_rank_rank = _pack(by_rank, username, ["rankPoints"], RANK_LIMIT)

    return {
        "byLevel": level_top,
        "myLevelRank": my_level_rank,
        "byRank": rank_top,
        "myRankRank": my_rank_rank,
        "totalPlayers": len(entries),
    }
