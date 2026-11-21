"""시즌 보상 지급 + 시즌 전환(전원 브론즈 1) — 0. 설계/4. 랭크 시스템.md "시즌 주기"/"시즌
전환 시 포인트 처리"의 사용자 확정 규칙.

시즌은 **2달마다** 바뀐다(사용자 확정 — "랭크는 2달마다 리셋되고"). 시즌 0은 2026-11-05 12:00
KST에 끝나고, 그 뒤로 시즌 n은 시즌 0 종료에서 2n달 뒤(매번 같은 날 · 같은 시각)에 끝난다
(season_end_at). `1. 게임/src/ranks.js`의 seasonAt이 같은 계산을 한다 — 둘을 함께 고친다.

끝난 시즌이 있으면, 로그인 또는 리더보드 조회 요청이 들어올 때(server.py가 maybe_distribute_rewards()와
maybe_apply_season_transition()을 순서대로 부른다) 지연 평가로 시즌마다 딱 한 번씩만 전원에게 ①
순위별 보상을 지급하고(사용자 확정 — "로그인/리더보드 조회 시 자동 지급") ② 그다음 **누구든 브론즈 1로**
되돌린다(사용자 확정 — "리셋은 이제 누구든 다 브론즈 1로 리셋되"). 예전엔 랭크 2단계 강등(신화 3 이상은
에메랄드 3)이었다. 보상이 먼저 계산돼야 하므로(리셋 전 포인트로 순위를 매겨야 한다) 이 순서가 중요하다.
서버가 오래 꺼져 있어 시즌이 여러 개 지났어도 시즌 번호 순서대로 하나씩 처리한다(advance_seasons).
이 서버 구조에는 cron/백그라운드 스케줄러가 없어 별도 작업 없이 기존 요청 경로에 끼워 넣는 방식이다 —
season_state.json에 "어느 시즌까지 지급/리셋했는지"를 각각 영속화해 중복 적용을 막는다
(pause_state.json/release_state.json과 같은 선례, admin.py 참고).

순위는 랭크 포인트 내림차순(동점이면 아이디로 묶어 매 계산마다 흔들리지 않게 한다,
leaderboard.py의 by_rank 정렬과 같은 규칙) — 단, **그 시즌에** 랭크전을 한 번도 안 뛴 계정
(rankMatchesPlayed == 0 — 리셋 때 0으로 되돌린다)은 순위 계산에서 완전히 뺀다. 포인트가 0인 미참가
계정이 우연히 상위권에 묶여 보상을 받는 걸 막기 위해서다. 차단된 계정은 리더보드와 같은 이유로 제외한다
(admin.banned_usernames() 참고).

리셋한 계정에는 rankSeason(지금 시즌 번호)을 올려 둔다 — 리셋 전에 떠 있던 클라이언트가 옛 포인트로
프로필을 덮어쓰지 못하게 저장 때 비교한다(server.py의 handle_save_profile, 신뢰도의 trustRev와 같은 방식).
"""

import json
import sqlite3
from datetime import datetime

import admin
import currency
import ranks

# 시즌 0이 끝나는 시각 — 그 뒤 시즌의 끝은 여기서 SEASON_LENGTH_MONTHS달씩 더한다.
# 1. 게임/src/ranks.js의 SEASON_ZERO(endAt)와 반드시 같은 값으로 유지한다 — 둘 다
# "0. 설계/4. 랭크 시스템.md"의 "시즌 주기"가 원본이다.
SEASON_ZERO_END_AT = "2026-11-05T12:00:00+09:00"
SEASON_LENGTH_MONTHS = 2  # 사용자 확정 — "랭크는 2달마다 리셋되고"

# 리더보드에 올라가는 최대 순위(사용자 확정 — "리더보드에는 상위 500등까지 들어갈수
# 있어") — leaderboard.py의 RANK_LIMIT과 같은 값으로 유지한다.
LEADERBOARD_RANK_LIMIT = 500
# 상위 N위까지만 "프로" 등급으로 인정한다(처음엔 100위 — 사용자 확정 "그중에서 상위 100위까지만 프로 잊지 말고".
# 2026-11 프로 위에 "엘리트"가 생기며 500위로 넓어졌다 — 사용자 확정 "프로는 상위 500위까지").
# 엘리트는 5000점 이상 · 상위 100위다(사용자 요청). 1. 게임/src/ranks.js의 PRO_RANK_CUTOFF · ELITE와 같은 값이다
# — 표시 등급은 클라이언트가 등수로 정하고(getDisplayRankInfo), 서버는 이 값을 판정에 쓰지 않는다(기록용).
PRO_RANK_CUTOFF = 500
ELITE_RANK_CUTOFF = 100
ELITE_MIN_RANK_POINTS = 5000

# 1번이라도 랭크전을 뛰었다면(순위표 500위 밖이라도) 최소 보상으로 보석만 준다.
PARTICIPATION_REWARD = (5, 0)

# 시즌이 바뀌면 누구든 이 점수로 돌아간다 — 브론즈 1의 시작 점수(사용자 확정 — "리셋은 이제 누구든 다
# 브론즈 1로 리셋되").
RESET_RANK_POINTS = 0


def _add_months(dt, months):
    month_index = dt.month - 1 + months
    year = dt.year + month_index // 12
    month = month_index % 12 + 1
    # 시즌 끝은 매번 5일이라 달의 마지막 날을 넘길 일이 없다 — 그래도 안전하게 그 달의 마지막 날로 자른다.
    for day in (dt.day, 30, 29, 28):
        try:
            return dt.replace(year=year, month=month, day=day)
        except ValueError:
            continue
    return dt.replace(year=year, month=month, day=28)


def season_end_at(number):
    """시즌 number가 끝나는 시각(aware datetime)."""
    return _add_months(datetime.fromisoformat(SEASON_ZERO_END_AT), SEASON_LENGTH_MONTHS * number)


def current_season_number(now=None):
    """지금 진행 중인 시즌 번호 — 끝난 시즌 수와 같다(시즌 0이 아직이면 0)."""
    zero = datetime.fromisoformat(SEASON_ZERO_END_AT)
    now = now or datetime.now(zero.tzinfo)
    n = 0
    while n < 10000 and now >= season_end_at(n):
        n += 1
    return n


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


# 끝난 시즌을 번호 순서대로 하나씩 처리한다 — 시즌마다 ① 보상 지급 ② 브론즈 1 리셋. 상태 파일의
# "rewardsDistributedSeason"/"transitionAppliedSeason"은 **어느 시즌까지** 처리했는지(숫자, 아직 없으면
# None)다. 이미 다 처리했으면 상태 파일만 읽고 바로 돌아가 매 요청마다 DB 전체를 다시 훑지 않는다.
def advance_seasons():
    current = current_season_number()
    if current <= 0:
        return
    state = _load_state()
    for number in range(current):
        rewarded = state.get("rewardsDistributedSeason")
        if rewarded is None or rewarded < number:
            _distribute_rewards()
            state["rewardsDistributedSeason"] = number
            _save_state(state)
        applied = state.get("transitionAppliedSeason")
        if applied is None or applied < number:
            _apply_season_transition(number + 1)
            state["transitionAppliedSeason"] = number
            _save_state(state)


# server.py가 부르는 두 이름 — 예전엔 지급과 강등을 따로 불렀다. 이제 시즌마다 "지급 → 리셋"을 한 번에
# 순서대로 해야 해서(여러 시즌이 밀렸을 때 엇갈리지 않게) 둘 다 advance_seasons로 모은다. 같은 요청에서
# 두 번 불려도 두 번째는 상태 파일만 보고 돌아간다.
def maybe_distribute_rewards():
    advance_seasons()


def maybe_apply_season_transition():
    advance_seasons()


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
            # 지갑이 아니라 지급 누계에 더한다 — 시즌이 끝나는 순간 접속 중이던 사람은 게임이 옛 지갑으로 다음 저장에
            # 덮어써 보상이 사라졌다. 게임이 누계의 차이만큼 지갑에 넣는다(server.py default_profile의 gemGrants 설명).
            data["gemGrants"] = currency.clamp(int(currency.parse_amount(data.get("gemGrants", 0) or 0) or 0) + gems)
            data["coinGrants"] = currency.clamp(int(currency.parse_amount(data.get("coinGrants", 0) or 0) or 0) + coins)
            conn.execute(
                "UPDATE profiles SET data = ? WHERE username = ?",
                (json.dumps(data), entry["username"]),
            )
        conn.commit()
    finally:
        conn.close()


def _reset_profile(data, new_season):
    """프로필 하나를 브론즈 1로 되돌린다. 바뀌기 전 점수를 돌려준다."""
    old_rp = int(data.get("rankPoints", 0) or 0)
    data["rankPoints"] = RESET_RANK_POINTS
    # 다음 시즌 보상의 "참여" 판단은 그 시즌 판수로 한다 — 옛 시즌 판수가 남으면 한 판도 안 뛴 계정이 보상을 받는다.
    data["rankMatchesPlayed"] = 0
    # 휴면 방지(다이아 이상 전용)는 브론즈에선 의미가 없다 — 진행 중이던 판수 · 차감을 비운다(경계는 그대로).
    for key in ("dormancyMatches", "dormancyPenaltyDays", "dormancyPenaltyLost", "dormancyRecoveryMatches"):
        data[key] = 0
    data["rankSeason"] = new_season
    # 클라이언트가 다음에 "시즌 종료" 모션을 띄우고 지우는 표식(사용자 요청 — "랭크 시즌이 끝날떄, 랭크가
    # 떨어지는 모션이 나오고"). 이미 브론즈 1이던 계정은 바뀐 게 없어 띄우지 않는다.
    if ranks.tier_for(old_rp) != ranks.tier_for(RESET_RANK_POINTS):
        data["pendingSeasonReset"] = {"from": old_rp, "to": RESET_RANK_POINTS}
    return old_rp


def _apply_season_transition(new_season):
    conn = _get_db()
    try:
        rows = conn.execute("SELECT username, data FROM profiles").fetchall()
        for row in rows:
            try:
                data = json.loads(row["data"])
            except json.JSONDecodeError:
                continue
            _reset_profile(data, new_season)
            conn.execute(
                "UPDATE profiles SET data = ? WHERE username = ?",
                (json.dumps(data), row["username"]),
            )
        conn.commit()
    finally:
        conn.close()


# 관리자 페이지의 "시즌 종료(테스트)" 전용(사용자 확정 — "관리자 계정인 wkjwjn 관리자
# 페이지에 시즌 종료라는 걸 만들어서 관리자 계정만 시즌이 종료되게. 단, 다른 계정은
# 타격을 받지 않고, 테스트용이다"). 진짜 시즌 전환(advance_seasons)과 달리 season_state.json은 전혀
# 건드리지 않고, 호출한 그 계정 하나에만 같은 리셋(브론즈 1)을 그 자리에서 적용한다 — 다른 계정이나
# 실제 시즌 진행에는 영향이 없다. server.py의 handle_admin_end_season_test가 require_admin()으로 확인한
# 그 관리자 계정 이름을 그대로 넘겨 부른다.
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
        # 진짜 시즌 전환과 같은 리셋을 이 계정에만 — 시즌 번호(rankSeason)도 진짜와 같게 한 칸 올려, 떠 있는
        # 클라이언트가 옛 점수로 덮어쓰지 못하게 한다. 실제 시즌 진행(season_state.json)과는 무관하다.
        new_season = max(int(data.get("rankSeason", 0) or 0), current_season_number()) + 1
        old_rp = _reset_profile(data, new_season)
        data["pendingSeasonReset"] = {"from": old_rp, "to": RESET_RANK_POINTS}  # 관리자가 모션까지 시험할 수 있게 늘
        conn.execute(
            "UPDATE profiles SET data = ? WHERE username = ?",
            (json.dumps(data), username),
        )
        conn.commit()
        return {"before": old_rp, "after": RESET_RANK_POINTS}
    finally:
        conn.close()
