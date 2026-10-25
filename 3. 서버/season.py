"""시즌 0 보상 지급 + 시즌 전환 강등 — 0. 설계/4. 랭크 시스템.md "시즌 0 기간"/"시즌
전환 시 포인트 처리"의 사용자 확정 규칙.

시즌 종료 시각(SEASON_END_AT, `1. 게임/src/ranks.js`의 SEASON.endAt과 같은 값을 유지한다)이
지나면, 로그인 또는 리더보드 조회 요청이 들어올 때(server.py가 maybe_distribute_rewards()와
maybe_apply_season_transition()을 순서대로 부른다) 지연 평가로 딱 한 번씩만 전원에게 ①
순위별 보상을 지급하고(사용자 확정 — "로그인/리더보드 조회 시 자동 지급") ② 그다음 포인트를
강등시킨다(사용자 확정 — "시즌이 바뀌면 끝난 티어에서 2단계 떨어지게 되고") — 보상이 먼저
계산돼야 하므로(강등 전 포인트로 순위를 매겨야 한다) 이 순서가 중요하다. 이 서버 구조에는
cron/백그라운드 스케줄러가 없어 별도 작업 없이 기존 요청 경로에 끼워 넣는 방식이다 —
season_state.json에 "지급/강등 완료" 플래그를 각각 영속화해 중복 적용을 막는다
(pause_state.json/release_state.json과 같은 선례, admin.py 참고).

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
import currency
import ranks

SEASON_NUMBER = 0
# 1. 게임/src/ranks.js의 SEASON.endAt과 반드시 같은 값으로 유지한다 — 둘 다
# "0. 설계/4. 랭크 시스템.md"의 "시즌 0 기간"이 원본이다.
SEASON_END_AT = "2026-11-05T12:00:00+09:00"

# 리더보드에 올라가는 최대 순위(사용자 확정 — "리더보드에는 상위 500등까지 들어갈수
# 있어") — leaderboard.py의 RANK_LIMIT과 같은 값으로 유지한다.
LEADERBOARD_RANK_LIMIT = 500
# 상위 100위까지만 "프로" 등급으로 인정한다(설계 문서 "프로: 3600 + 상위 100위", 사용자
# 확정 — "그중에서 상위 100위까지만 프로 잊지 말고"). 여기 시즌 최종 결과 계산은 처음부터
# 이 기준을 썼고, 클라이언트 쪽은 적용 범위가 넓어졌다 — 처음엔 리더보드 목록에만 적용하고
# 본인 등급은 늘 "프로"였는데, 사용자 지적("랭크전 눌렀을떄 랭크도 듀얼 5로 표시가 되야지")
# 으로 랭크전 패널·결과창까지 적용한다(1. 게임/src/ranks.js의 getDisplayRankInfo).
PRO_RANK_CUTOFF = 100

# 1번이라도 랭크전을 뛰었다면(순위표 500위 밖이라도) 최소 보상으로 보석만 준다.
PARTICIPATION_REWARD = (5, 0)

# 시즌 전환 강등(사용자 확정 — "시즌이 바뀌면 끝난 티어에서 2단계 떨어지게 되고(예시/
# 다이아 3 -> 루비 3)"): "2단계"는 division이 아니라 rankIndex(랭크 10종) 기준 2단계다 —
# division 숫자는 그대로 두고 rankIndex만 2 내린다. 단, 랭크마다 단계 개수가 다르므로
# (ranks.DIVISIONS_PER_RANK — 사용자 확정 "루비, 에메랄드, 다이아는 4티어가 있고, 신화,
# 마스터, 듀얼은 5티어까지 있어") 내려간 랭크가 그 division을 못 받으면(예: 루비4 -2
# 랭크 = 실버인데 실버는 3단계뿐) 그 랭크의 최대 단계로 눌러 담는다. "밸런스를 위해
# 신화 3이상 부터는 다 에메랄드 3로 떨어지게 된다"는 신화3과 그 위 전부(신화4/5,
# 마스터·듀얼 전 단계, 프로)를 하나같이 에메랄드3으로 묶는 상한이다 — 일반 공식대로라면
# 제각각 다른 티어로 떨어지지만, 다 똑같이 에메랄드3 하나로 수렴시킨다. "이상"은 표
# 순서(_tier_order) 기준이라 랭크별 단계 개수가 달라도 정확하다. 브론즈/실버처럼 2랭크를
# 내릴 수 없는 바닥은 rankIndex 0(브론즈)에서 멈춘다(division은 그대로 — 브론즈/실버/
# 골드는 셋 다 3단계라 여기서는 분모 불일치가 없다).
DEMOTION_RANK_STEPS = 2
DEMOTION_CAP_TO = (4, 3)  # 에메랄드 3


def _tier_order(rank_index, division):
    """rank_index/division을 표 순서(0부터)로 환산한다 — 랭크마다 단계 개수가 달라
    "rank_index * 3 + ..." 같은 고정 공식을 못 쓰고, 그 앞 랭크들의 단계 수를 전부
    더해야 한다."""
    order = sum(ranks.DIVISIONS_PER_RANK[r] for r in range(rank_index))
    return order + (division - 1)


_DEMOTION_CAP_FROM_ORDER = _tier_order(6, 3)  # 신화3의 표 순서


def _demoted_tier(rank_index, division):
    if division is None:  # 프로 — division이 없어 바로 상한행
        return DEMOTION_CAP_TO
    if _tier_order(rank_index, division) >= _DEMOTION_CAP_FROM_ORDER:
        return DEMOTION_CAP_TO
    new_rank_index = max(0, rank_index - DEMOTION_RANK_STEPS)
    new_division = min(division, ranks.DIVISIONS_PER_RANK[new_rank_index])
    return new_rank_index, new_division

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
        return {"rewardsDistributedSeason": None, "transitionAppliedSeason": None}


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
            data["gems"] = currency.clamp(int(data.get("gems", 0)) + gems)
            data["coins"] = currency.clamp(int(data.get("coins", 0)) + coins)
            conn.execute(
                "UPDATE profiles SET data = ? WHERE username = ?",
                (json.dumps(data), entry["username"]),
            )
        conn.commit()
    finally:
        conn.close()


# 로그인/리더보드 조회 요청마다 불러 "아직 강등 안 했고 시즌이 끝났으면 지금 강등한다"를
# 확인한다 — maybe_distribute_rewards()와 별도 플래그라 둘 중 하나만 먼저 끝난 상태에서
# 서버가 재시작돼도 나머지 하나를 다시 건너뛰지 않는다. 호출 순서(보상 먼저, 강등 나중)는
# server.py가 보장한다 — 강등 전 포인트로 순위를 매겨야 하기 때문이다.
def maybe_apply_season_transition():
    if not _season_ended():
        return
    state = _load_state()
    if state.get("transitionAppliedSeason") == SEASON_NUMBER:
        return
    _apply_season_transition()
    state["transitionAppliedSeason"] = SEASON_NUMBER
    _save_state(state)


def _apply_season_transition():
    conn = _get_db()
    try:
        rows = conn.execute("SELECT username, data FROM profiles").fetchall()
        for row in rows:
            try:
                data = json.loads(row["data"])
            except json.JSONDecodeError:
                continue
            old_rp = int(data.get("rankPoints", 0))
            rank_index, division = ranks.tier_for(old_rp)
            new_rank_index, new_division = _demoted_tier(rank_index, division)
            data["rankPoints"] = ranks.min_rp_for(new_rank_index, new_division)
            # 클라이언트가 다음 로그인 때 "시즌 종료 강등" 모션을 띄우고 지우는 표식
            # (사용자 요청 — "랭크 시즌이 끝날떄, 랭크가 떨어지는 모션이 나오고").
            # 서버는 남기기만 하고, 지우는 건 모션을 보여준 클라이언트다.
            data["pendingSeasonReset"] = {"from": old_rp, "to": data["rankPoints"]}
            conn.execute(
                "UPDATE profiles SET data = ? WHERE username = ?",
                (json.dumps(data), row["username"]),
            )
        conn.commit()
    finally:
        conn.close()


# 관리자 페이지의 "시즌 종료(테스트)" 전용(사용자 확정 — "관리자 계정인 wkjwjn 관리자
# 페이지에 시즌 종료라는 걸 만들어서 관리자 계정만 시즌이 종료되게. 단, 다른 계정은
# 타격을 받지 않고, 테스트용이다. 그리고 ... 시즌 숫자는 동일하게 시즌 초기화만
# 적용되게"). 위의 진짜 시즌 전환(maybe_apply_season_transition)과 달리 SEASON_NUMBER나
# season_state.json은 전혀 건드리지 않고, 호출한 그 계정 하나의 포인트에만 같은 강등
# 공식을 그 자리에서 적용한다 — 전역 상태와 무관해 몇 번을 다시 눌러도 다른 계정이나
# 실제 시즌 진행에는 영향이 없다. server.py의 handle_admin_end_season_test가 require_admin()
# 으로 확인한 그 관리자 계정 이름을 그대로 넘겨 부른다.
def apply_test_demotion(username):
    conn = _get_db()
    try:
        row = conn.execute("SELECT data FROM profiles WHERE username = ?", (username,)).fetchone()
        if not row:
            return None
        try:
            data = json.loads(row["data"])
        except json.JSONDecodeError:
            return None
        old_rp = int(data.get("rankPoints", 0))
        rank_index, division = ranks.tier_for(old_rp)
        new_rank_index, new_division = _demoted_tier(rank_index, division)
        new_rp = ranks.min_rp_for(new_rank_index, new_division)
        data["rankPoints"] = new_rp
        # 진짜 시즌 전환과 같은 표식 — 관리자가 모션까지 시험할 수 있어야 한다.
        data["pendingSeasonReset"] = {"from": old_rp, "to": new_rp}
        conn.execute(
            "UPDATE profiles SET data = ? WHERE username = ?",
            (json.dumps(data), username),
        )
        conn.commit()
        return {"before": old_rp, "after": new_rp}
    finally:
        conn.close()
