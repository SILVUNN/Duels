"""시즌 0 보상 지급 — 0. 설계/4. 랭크 시스템.md "시즌 0 기간"/사용자 확정 보상표.

시즌 종료 시각(SEASON_END_AT, `1. 게임/src/ranks.js`의 SEASON.endAt과 같은 값을 유지한다)이
지나면, 로그인 또는 리더보드 조회 요청이 들어올 때(server.py가 maybe_distribute_rewards()를
부른다) 지연 평가로 딱 한 번만 전원에게 보상을 지급한다(사용자 확정 — "로그인/리더보드 조회
시 자동 지급"). 이 서버 구조에는 cron/백그라운드 스케줄러가 없어 별도 작업 없이 기존 요청
경로에 끼워 넣는 방식이다 — season_state.json에 "지급 완료" 플래그를 영속화해 중복 지급을
막는다(pause_state.json/release_state.json과 같은 선례, admin.py 참고).

순위는 랭크 포인트 내림차순(동점이면 아이디로 묶어 매 계산마다 흔들리지 않게 한다,
leaderboard.py의 by_rank 정렬과 같은 규칙) — 단, 랭크전을 한 번도 안 뛴 계정
(rankMatchesPlayed == 0)은 순위 계산에서 완전히 뺀다. 포인트가 0인 미참가 계정이 우연히
상위권에 묶여 보상을 받는 걸 막기 위해서다. 차단된 계정은 리더보드와 같은 이유로 제외한다
(admin.banned_usernames() 참고).
"""

import json
import sqlite3
from datetime import datetime

import admin

SEASON_NUMBER = 0
# 1. 게임/src/ranks.js의 SEASON.endAt과 반드시 같은 값으로 유지한다 — 둘 다
# "0. 설계/4. 랭크 시스템.md"의 "시즌 0 기간"이 원본이다.
SEASON_END_AT = "2026-11-05T12:00:00+09:00"

# 리더보드에 올라가는 최대 순위(사용자 확정 — "리더보드에는 상위 500등까지 들어갈수
# 있어") — leaderboard.py의 RANK_LIMIT과 같은 값으로 유지한다.
LEADERBOARD_RANK_LIMIT = 500
# 상위 100위까지만 "프로" 등급으로 인정한다(설계 문서 "프로: 6000 + 상위 100위", 사용자
# 확정 — "그중에서 상위 100위까지만 프로 잊지 말고"). 지금 플레이 중인 본인 뱃지(RP 6000
# 기준, ranks.js의 getRankInfo)는 그대로 두고, 리더보드 표시/시즌 최종 결과에만 적용한다
# (사용자 확정 — 범위를 리더보드/시즌 최종 결과로 한정).
PRO_RANK_CUTOFF = 100

# 1번이라도 랭크전을 뛰었다면(순위표 500위 밖이라도) 최소 보상으로 보석만 준다.
PARTICIPATION_REWARD = (5, 0)

_db_path = None
_state_path = None


def init(db_path, state_path):
    global _db_path, _state_path
    _db_path = db_path
    _state_path = state_path


def _get_db():
    conn = sqlite3.connect(str(_db_path))
    conn.row_factory = sqlite3.Row
    return conn


def _load_state():
    try:
        return json.loads(_state_path.read_text(encoding="utf-8"))
    except (FileNotFoundError, json.JSONDecodeError, OSError):
        return {"rewardsDistributedSeason": None}


def _save_state(state):
    _state_path.write_text(json.dumps(state, ensure_ascii=False), encoding="utf-8")


def _season_ended():
    end_at = datetime.fromisoformat(SEASON_END_AT)
    return datetime.now(end_at.tzinfo) >= end_at


# 순위(1부터)에 맞는 (보석, 코인) — 사용자가 확정한 등수별 보상표 그대로다. 500위를
# 넘으면 None을 돌려주고, 호출부가 PARTICIPATION_REWARD로 대신한다.
def _reward_for_rank(rank):
    if rank == 1:
        return 150, 10
    if rank == 2:
        return 100, 5
    if rank == 3:
        return 75, 3
    if rank <= 10:
        return 50, 1
    if rank <= 50:
        return 25, 0
    if rank <= LEADERBOARD_RANK_LIMIT:
        return 10, 0
    return None


# 로그인/리더보드 조회 요청마다 불러 "아직 지급 안 했고 시즌이 끝났으면 지금 지급한다"를
# 확인한다 — 이미 지급했으면 _load_state()만 읽고 바로 반환해 매 요청마다 DB 전체를 다시
# 훑지 않는다.
def maybe_distribute_rewards():
    if not _season_ended():
        return
    state = _load_state()
    if state.get("rewardsDistributedSeason") == SEASON_NUMBER:
        return
    _distribute_rewards()
    state["rewardsDistributedSeason"] = SEASON_NUMBER
    _save_state(state)


def _distribute_rewards():
    banned = admin.banned_usernames()
    conn = _get_db()
    try:
        rows = conn.execute("SELECT username, data FROM profiles").fetchall()
        parsed = {}
        entries = []
        for row in rows:
            if row["username"] in banned:
                continue
            try:
                data = json.loads(row["data"])
            except json.JSONDecodeError:
                continue
            parsed[row["username"]] = data
            if int(data.get("rankMatchesPlayed", 0)) <= 0:
                continue
            entries.append({"username": row["username"], "rankPoints": int(data.get("rankPoints", 0))})

        entries.sort(key=lambda e: (-e["rankPoints"], e["username"]))

        for i, entry in enumerate(entries):
            rank = i + 1
            reward = _reward_for_rank(rank)
            gems, coins = reward if reward else PARTICIPATION_REWARD
            data = parsed[entry["username"]]
            data["gems"] = int(data.get("gems", 0)) + gems
            data["coins"] = int(data.get("coins", 0)) + coins
            conn.execute(
                "UPDATE profiles SET data = ? WHERE username = ?",
                (json.dumps(data), entry["username"]),
            )
        conn.commit()
    finally:
        conn.close()
