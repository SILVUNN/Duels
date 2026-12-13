"""테스트용 봇 계정 — 관리자가 한 번에 여러 개 만들고 한 번에 전부 지운다.

사용자 요청 — "봇 계정 73개를 더 만들어주고, 그 모든 계정들을 임시 프로로 만들어줘
(3601점) 101등이면 프로가 아니라 듀얼 5에 있는지 확인하려고. (관리자 페이지에 봇 모두
제거를 넣어서 한꺼번에 다 제거할수 있게)"

리더보드·랭크 경계처럼 **사람이 많아야 확인되는 것**을 시험하려면 계정이 수십~수백 개
필요한데, 손으로 만들 수는 없다. 그래서 관리자 페이지에서 수량과 랭크 포인트를 정해
한꺼번에 만들고, 시험이 끝나면 한 번에 전부 지운다.

## 봇을 어떻게 구분하나 (설계 결정)

`accounts.is_bot` 컬럼으로 **DB에 표식을 남긴다**. 아이디 패턴(`bot_*`)으로 판별하지
않는 이유: 사람이 `bot_test` 같은 아이디로 가입할 수 있고, 그러면 "봇 모두 제거"가 실제
유저 계정을 지운다. 지우는 기능이라 판별을 추측에 맡길 수 없다.

봇도 리더보드에는 **그대로 나온다** — 등수를 채우는 것이 목적이라 빼면 시험 자체가 안 된다.

## 비밀번호

봇은 사람이 로그인할 일이 없지만, 계정 테이블이 salt·해시를 요구하므로 무작위 비밀번호를
만들어 넣고 **어디에도 남기지 않는다**. 봇으로 로그인해 볼 일이 생기면 지우고 다시 만드는
편이 낫다(그게 이 기능의 용도다).
"""

import json
import random
import secrets
import sqlite3
import time

import weapon_prices

# 한 번에 만들 수 있는 최대 개수 — 오타로 10만 개를 만들어 DB를 채우는 걸 막는다.
# 랭크 경계(상위 100위) 시험에는 수백 개면 충분하다.
MAX_CREATE = 500
MAX_RANK_POINTS = 100_000
BOT_PREFIX = "bot_"

_db_path = None
_default_profile = None


def init(db_path, default_profile_factory):
    """default_profile_factory는 server.py의 default_profile — 기본 프로필 모양이 한
    군데(server.py)에만 있도록 함수를 받아서 쓴다. 여기서 모양을 또 적으면 필드가 늘 때
    봇 프로필만 옛 모양으로 남는다."""
    global _db_path, _default_profile
    _db_path = db_path
    _default_profile = default_profile_factory


def _get_db():
    conn = sqlite3.connect(str(_db_path))
    conn.row_factory = sqlite3.Row
    return conn


def count():
    conn = _get_db()
    try:
        row = conn.execute("SELECT COUNT(*) AS n FROM accounts WHERE is_bot = 1").fetchone()
        return int(row["n"])
    finally:
        conn.close()


def create(count_requested, rank_points, created_at_iso):
    """봇 계정을 count_requested개 만들고, 각자의 랭크 포인트를 rank_points로 맞춘다.

    아이디는 bot_0001 … 식으로 **빈 번호를 찾아** 붙인다 — 이미 봇이 있는 상태에서 더
    만들어도 번호가 겹치지 않는다(사용자 요청의 "73개를 **더**").
    """
    if not isinstance(count_requested, int) or isinstance(count_requested, bool) or count_requested <= 0:
        return None, "만들 개수는 1 이상의 정수여야 합니다."
    if count_requested > MAX_CREATE:
        return None, f"한 번에 {MAX_CREATE}개까지 만들 수 있습니다."
    if not isinstance(rank_points, int) or isinstance(rank_points, bool) or rank_points < 0:
        return None, "랭크 포인트는 0 이상의 정수여야 합니다."
    if rank_points > MAX_RANK_POINTS:
        return None, f"랭크 포인트는 {MAX_RANK_POINTS:,} 이하여야 합니다."

    conn = _get_db()
    try:
        taken = {row["username"] for row in conn.execute("SELECT username FROM accounts")}
        created = []
        n = 0
        while len(created) < count_requested:
            n += 1
            if n > MAX_CREATE * 10:
                return None, "쓸 수 있는 봇 아이디를 찾지 못했습니다."
            name = f"{BOT_PREFIX}{n:04d}"
            if name in taken:
                continue
            taken.add(name)
            created.append(name)

        profile = _default_profile()
        profile["rankPoints"] = rank_points
        # 역대 최고점도 같이 맞춘다 — 프로필 화면의 "최대 랭크"가 0으로 남으면 지금
        # 랭크와 어긋나 보인다.
        profile["maxRankPoints"] = rank_points
        # 시즌 보상 판단이 "한 판이라도 했는지"를 보므로(season.py) 1로 둔다 — 랭크
        # 포인트만 있고 참여 기록이 0인 계정은 실제로는 있을 수 없는 상태다.
        profile["rankMatchesPlayed"] = 1
        profile_json = json.dumps(profile)

        rows = []
        for name in created:
            salt = secrets.token_bytes(16)
            pw_hash = secrets.token_bytes(32)  # 봇은 로그인하지 않는다 — 아래 주석 참고
            rows.append((name, salt, pw_hash, created_at_iso))
        conn.executemany(
            "INSERT INTO accounts (username, salt, password_hash, created_at, is_bot) "
            "VALUES (?, ?, ?, ?, 1)",
            rows,
        )
        conn.executemany(
            "INSERT INTO profiles (username, data) VALUES (?, ?)",
            [(name, profile_json) for name in created],
        )
        conn.commit()
        return {"created": len(created), "usernames": created, "total": count()}, None
    finally:
        conn.close()


def delete_all():
    """봇 계정과 그에 딸린 모든 흔적을 지운다.

    계정 하나가 여러 테이블에 흩어져 있으므로(프로필·세션·주문·투표·구매 기록·차단) 전부
    같은 트랜잭션에서 지운다 — 일부만 지워지면 "계정은 없는데 리더보드에 남아 있는" 유령이
    생긴다.
    """
    conn = _get_db()
    try:
        conn.execute("BEGIN IMMEDIATE")
        names = [row["username"] for row in conn.execute("SELECT username FROM accounts WHERE is_bot = 1")]
        if not names:
            conn.rollback()
            return {"deleted": 0}, None
        marks = ",".join("?" for _ in names)
        for table, col in (
            ("profiles", "username"),
            ("kill_log", "username"),  # 봇에게 준 킬(give "kills")의 기간 기록
            ("notices", "username"),   # 무기 리더보드 보상 알림 등
            ("sessions", "username"),
            ("orders", "username"),
            ("poll_votes", "username"),
            ("bundle_purchases", "username"),
            ("bans", "username"),
            ("accounts", "username"),
        ):
            # 테이블이 아직 없는 설치본(예: 예전 DB)에서도 멈추지 않게 한다.
            try:
                conn.execute(f"DELETE FROM {table} WHERE {col} IN ({marks})", names)
            except sqlite3.OperationalError:
                pass
        conn.commit()
        return {"deleted": len(names)}, None
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


# ── 봇에게 주기(사용자 요청 — "관리자 페이지에서 봇한테 레벨도 주고, 연승도 주고, 무기별 처치도 주고, 킬수도 줄수 있게") ─────────────────
# 리더보드(레벨 · 연승 · 킬 · 무기)를 봇으로 채워 시험하려는 것이다. 사람 계정은 관리자 지급이 "지급 누계"를 올리고 게임이 접속할 때
# 받아들이지만(server.py의 _handle_admin_adjust), 봇은 로그인하지 않아 누계를 받아들일 게임이 없다 — 그래서 봇은 **프로필 값을 직접**
# 바꾼다(봇 프로필을 덮어쓸 게임도 없으니 안전하다). 사람 계정에는 쓰지 못하게 is_bot 표식을 확인한다.
#   level        레벨 +N(경험치는 그대로)
#   winStreak    지금 연승 +N(최고 연승도 따라 오른다)
#   weaponCount  그 무기의 무기 진행도 수 +N — 무기 리더보드 값(총 · 근접은 처치, 나머지는 쓴 · 묶은 · 밟힌 · 맞힌 · 대쉬 횟수)
#   kills        총 킬 수 +N — 킬 리더보드 "전체"와, 지금 시각으로 남겨 기간(24시간 ~ 1년)에도 든다(kill_log)
# spread가 참이면 봇마다 1 ~ N 사이 무작위로 준다 — 모두 같은 수면 동점이라 등수 시험이 안 된다.
GIVE_KINDS = ("level", "winStreak", "weaponCount", "kills")
GIVE_MAX = 10 ** 15        # 한 번에 줄 수 있는 양
VALUE_MAX = 9 * 10 ** 15   # 쌓인 값의 상한 — 브라우저 숫자가 정확히 세는 범위 안(연승 상한과 같다)


def _int(value):
    try:
        return max(0, int(value or 0))
    except (TypeError, ValueError):
        return 0


def give(target, kind, amount, weapon=None, spread=False, now=None):
    """봇에게 레벨 · 연승 · 무기별 처치 · 킬 수를 준다. target이 비면 모든 봇. ({bots, given}, 오류)."""
    if kind not in GIVE_KINDS:
        return None, "무엇을 줄지 골라 주세요."
    if not isinstance(amount, int) or isinstance(amount, bool) or amount <= 0:
        return None, "얼마나 줄지 1 이상의 정수로 입력해 주세요."
    if amount > GIVE_MAX:
        return None, f"한 번에 {GIVE_MAX:,}까지 줄 수 있습니다."
    if kind == "weaponCount" and weapon not in weapon_prices.ALL_WEAPON_IDS:
        return None, "무기를 골라 주세요."
    target = target.strip() if isinstance(target, str) else ""
    now = time.time() if now is None else now
    conn = _get_db()
    try:
        conn.execute("BEGIN IMMEDIATE")
        if target:
            row = conn.execute("SELECT is_bot FROM accounts WHERE username = ?", (target,)).fetchone()
            if not row:
                conn.rollback()
                return None, "없는 계정입니다."
            if not row["is_bot"]:
                conn.rollback()
                return None, "봇 계정에만 줄 수 있습니다. 사람 계정은 위의 지급 카드를 쓰세요."
            names = [target]
        else:
            names = [row["username"] for row in conn.execute("SELECT username FROM accounts WHERE is_bot = 1 ORDER BY username")]
        if not names:
            conn.rollback()
            return None, "봇 계정이 없습니다. 먼저 만들어 주세요."
        given_total = 0
        for name in names:
            row = conn.execute("SELECT data FROM profiles WHERE username = ?", (name,)).fetchone()
            if not row:
                continue
            try:
                data = json.loads(row["data"])
            except (json.JSONDecodeError, TypeError):
                continue
            n = random.randint(1, amount) if spread else amount
            if kind == "level":
                data["level"] = min(VALUE_MAX, max(1, _int(data.get("level")) or 1) + n)
            elif kind == "winStreak":
                streak = min(VALUE_MAX, _int(data.get("winStreak")) + n)
                data["winStreak"] = streak
                data["bestWinStreak"] = max(streak, _int(data.get("bestWinStreak")))
            elif kind == "weaponCount":
                progress = data.get("weaponProgress") if isinstance(data.get("weaponProgress"), dict) else {}
                entry = progress.get(weapon) if isinstance(progress.get(weapon), dict) else {"count": 0, "claimed": 0}
                entry["count"] = min(VALUE_MAX, _int(entry.get("count")) + n)
                entry["claimed"] = _int(entry.get("claimed"))
                progress[weapon] = entry
                data["weaponProgress"] = progress
            else:  # kills
                data["totalKills"] = min(VALUE_MAX, _int(data.get("totalKills")) + n)
                try:
                    conn.execute("INSERT INTO kill_log (username, at, kills) VALUES (?, ?, ?)", (name, now, n))
                except sqlite3.OperationalError:
                    pass  # kill_log가 아직 없는 DB — 전체 킬만 오른다
            conn.execute("UPDATE profiles SET data = ? WHERE username = ?", (json.dumps(data), name))
            given_total += n
        conn.commit()
        return {"bots": len(names), "given": given_total}, None
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()

