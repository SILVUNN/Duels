"""휴면 방지 랭크 매치 — 0. 설계/9. 휴면 방지.md의 사용자 확정 규칙.

고티어에서 점수를 지키려고 랭크전을 아예 안 하는 것(휴면)을 막는다. 주당 요구 판수를
못 채우면 **매주 월요일 09:00 KST부터 매일 30점씩** 깎는다.

**왜 서버가 하나**: 휴면 계정은 접속을 안 한다. 클라이언트가 계산하는 다른 값들과 달리
(2. 개발/3. 서버 기술 선택.md "신뢰 모델"), 이 차감은 접속하지 않는 계정에도 적용돼야
한다. 판수를 세는 것만 클라이언트(1. 게임/src/profile.js)가 하고, 경계 판정과 차감은
여기가 전담한다.

**어떻게 스케줄러 없이 하나**: 이 서버에는 cron/백그라운드 작업이 없다. season.py와 같은
**지연 평가**다 — 로그인·리더보드 조회 같은 요청이 들어올 때(server.py가
maybe_apply_all()을 부른다) 그 사이 지나간 경계를 전부 따라잡아 한 번에 적용한다. 어느
경계까지 처리했는지(dormancyBoundary)를 프로필에 적어 두므로 같은 날이 두 번 깎이지
않는다. 2주를 아무도 안 들어왔다면 그다음 요청에서 14일치가 한 번에 계산된다.

**경계 계산**: 기한은 "매주 월요일 한국시간 오전 9시"인데, 09:00 KST는 **UTC 자정과 같은
순간**이다(KST = UTC+9, 서머타임 없음). 그래서 시간대 변환 없이 UTC 날짜 번호 하나로
끝난다 — 1. 게임/src/dormancy.js의 boundaryIndexAt/isWeeklyDeadline과 같은 식이다.

이 파일의 표(요구 판수·차감량·3판)는 1. 게임/src/dormancy.js와 **같은 값을 유지**한다 —
한쪽을 고치면 반드시 다른 쪽도 고친다(server.py의 PRO_RANK_CUTOFF 등과 같은 선례).
"""

import json
import sqlite3
import time

import ranks

DAY_MS = 24 * 60 * 60 * 1000

# rankIndex(브론즈 0 … 프로 9) → 주당 요구 판수. 에메랄드(4) 이하는 요구가 없다.
# 1. 게임/src/dormancy.js의 DORMANCY_REQUIREMENTS와 같은 값으로 유지한다.
REQUIREMENTS = {5: 3, 6: 5, 7: 10, 8: 20, 9: 30}
DAILY_PENALTY = 30
RECOVERY_MATCHES = 3
MIN_RANK_INDEX = 5  # 다이아

# 아무리 오래 비어 있던 계정이라도 한 번에 도는 경계 수를 제한한다 — 1970년대 날짜가
# 들어와도 서버가 멈추지 않게 하는 안전장치다(2년 치면 충분하다).
MAX_CATCHUP_BOUNDARIES = 760

_db_path = None


def init(db_path):
    global _db_path
    _db_path = db_path


def _get_db():
    conn = sqlite3.connect(_db_path)
    conn.row_factory = sqlite3.Row
    return conn


def boundary_index_at(now_ms):
    return int(now_ms // DAY_MS)


def boundary_start_ms(boundary_index):
    return boundary_index * DAY_MS


def is_weekly_deadline(boundary_index):
    # 1970-01-01(0번)은 목요일 → (index + 4) % 7 == 1이 월요일.
    return (boundary_index + 4) % 7 == 1


def required_matches_for(rank_points):
    return REQUIREMENTS.get(ranks.rank_index_for(rank_points), 0)


def _int(data, key, default=0):
    try:
        value = int(data.get(key, default))
    except (TypeError, ValueError):
        return default
    return max(0, value)


def advance_profile(data, now_ms):
    """프로필 하나의 휴면 상태를 now_ms까지 진행시킨다.

    바뀐 게 있으면 True를 돌려준다(호출한 쪽이 그때만 DB에 쓴다). data는 그 자리에서
    고친다. 규칙은 0. 설계/9. 휴면 방지.md "못 채웠을 때 (상태 기계)" 표 그대로다.
    """
    now_boundary = boundary_index_at(now_ms)
    last = _int(data, "dormancyBoundary")
    if last <= 0:
        # 이 기능 이전 계정(또는 새 계정) — **지금을 주기 시작으로 잡는다**. 과거에 안 뛴
        # 주를 소급해서 깎지 않는다(사용자에게 불리한 쪽으로 소급 적용하지 않는다).
        data["dormancyBoundary"] = now_boundary
        return True
    if now_boundary <= last:
        return False

    matches = _int(data, "dormancyMatches")
    penalty_days = _int(data, "dormancyPenaltyDays")
    penalty_lost = _int(data, "dormancyPenaltyLost")
    recovery = _int(data, "dormancyRecoveryMatches")
    rank_points = _int(data, "rankPoints")

    start = max(last + 1, now_boundary - MAX_CATCHUP_BOUNDARIES + 1)
    for boundary in range(start, now_boundary + 1):
        # 구간은 매 경계마다 다시 본다 — 깎이다가 에메랄드 이하로 내려가면 그 순간부터
        # 대상이 아니다(설계 문서 "에메랄드 이하로 내려가면 차감 상태가 꺼진다").
        required = REQUIREMENTS.get(ranks.rank_index_for(rank_points), 0)
        if required == 0:
            penalty_days = 0
            penalty_lost = 0
            recovery = 0
        if is_weekly_deadline(boundary):
            if required > 0 and matches < required:
                # 못 채웠다 — 이 자리에서 바로 1번째 차감(사용자 확정 "1번 깍이는건 확정").
                rank_points = max(0, rank_points - DAILY_PENALTY)
                penalty_days += 1
                penalty_lost += DAILY_PENALTY
                recovery = 0
            elif required > 0:
                # 채웠다 — 아무 일 없다. 차감 중이었다면 여기서도 풀린다(3판 규칙으로 이미
                # 풀렸을 상황이지만 안전하게 같이 끈다).
                penalty_days = 0
                penalty_lost = 0
                recovery = 0
            # 주기가 바뀌므로 판수는 구간과 무관하게 항상 0으로 돌린다 — 그래야 아래
            # 구간에서 쌓아 둔 판수를 들고 다이아로 올라오는 일이 없고, 반대로 한 주
            # 안에 오르내려도 "이번 주에 뛴 판수"라는 뜻이 유지된다.
            matches = 0
        elif penalty_days > 0:
            # 차감 중인 날 — 2번째, 3번째… 차감. 랭크전 3판을 돌리면 클라이언트가
            # penalty_days를 0으로 만들어(profile.js) 여기서 더 깎이지 않는다.
            rank_points = max(0, rank_points - DAILY_PENALTY)
            penalty_days += 1
            penalty_lost += DAILY_PENALTY

    data["dormancyBoundary"] = now_boundary
    data["dormancyMatches"] = matches
    data["dormancyPenaltyDays"] = penalty_days
    data["dormancyPenaltyLost"] = penalty_lost
    data["dormancyRecoveryMatches"] = recovery
    data["rankPoints"] = rank_points
    return True


# 모든 프로필을 훑는 일이라 1분에 한 번만 한다(사용자 요청 — "리더보드 더 짧게 걸리게"). 예전엔 로그인 · 리더보드 요청마다
# 모든 프로필을 파싱해 리더보드만큼 오래 걸렸다. 경계(월요일 09:00 · 매일 차감)는 하루 단위라 1분 늦어도 결과가 같고, 저장되는
# 프로필은 저장할 때(server.py의 advance_profile) 따로 따라잡는다.
APPLY_ALL_MIN_GAP_MS = 60_000
_last_apply_all_ms = 0.0


def maybe_apply_all(now_ms=None, force=False):
    """모든 프로필의 휴면 상태를 지금까지 따라잡는다 — server.py가 로그인·리더보드
    조회 때 부른다(season.maybe_* 와 같은 자리). 바뀐 계정 수를 돌려준다. 1분 안에 다시 부르면 건너뛴다.
    """
    global _last_apply_all_ms
    if _db_path is None:
        return 0
    if now_ms is None:
        now_ms = time.time() * 1000
    if not force and now_ms - _last_apply_all_ms < APPLY_ALL_MIN_GAP_MS:
        return 0
    _last_apply_all_ms = now_ms
    conn = _get_db()
    try:
        rows = conn.execute("SELECT username, data FROM profiles").fetchall()
        changed = 0
        for row in rows:
            try:
                data = json.loads(row["data"])
            except json.JSONDecodeError:
                continue
            if advance_profile(data, now_ms):
                conn.execute(
                    "UPDATE profiles SET data = ? WHERE username = ?",
                    (json.dumps(data), row["username"]),
                )
                changed += 1
        if changed:
            conn.commit()
        return changed
    finally:
        conn.close()
