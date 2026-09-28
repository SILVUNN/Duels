#!/usr/bin/env python3
"""DUELS 계정/프로필 서버.

이 환경엔 Node.js도, Flask 같은 외부 패키지도 없다(2. 개발/0. 개발 규칙.md "코드 스타일").
그래서 파이썬 표준 라이브러리만으로 정적 파일(`1. 게임/`)과 `/api/*` 계정·프로필 API,
`/ws` 실시간 1v1 대전(웹소켓)을 같은 포트에서 함께 서비스한다 — 기존에 쓰던
`python3 -m http.server`를 대체한다. 기술 선택 배경은 `2. 개발/3. 서버 기술 선택.md` 참고.

실행: python3 "3. 서버/server.py" [포트]  (기본 8080, 저장소 루트에서 실행 권장)
"""

import hashlib
import hmac
import http.cookies
import http.server
import json
import os
import re
import secrets
import socket
import sqlite3
import subprocess
import sys
import time
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

import match
import payments

SCRIPT_DIR = Path(__file__).resolve().parent
REPO_ROOT = SCRIPT_DIR.parent
STATIC_ROOT = REPO_ROOT / "1. 게임"
DB_PATH = SCRIPT_DIR / "duels.db"
RELEASE_STATE_PATH = SCRIPT_DIR / "release_state.json"

KST = ZoneInfo("Asia/Seoul")
PBKDF2_ITERATIONS = 200_000
MAX_BODY_BYTES = 20_000
USERNAME_RE = re.compile(r"^[A-Za-z0-9_]{3,20}$")

# 문서 미기재 — 0. 설계/7. 경제 시스템.md에 확정된 시작 보석 수치.
# 신규 계정 생성 시 이 서버가 지급하는 값(클라이언트 config.js에는 없다).
STARTING_GEMS = 0  # 사용자 확정 — 원래 50이었다가 지급하지 않는 것으로 바꿨다

# 관리자 계정 — 1. 게임/src/profile.js의 ADMIN_USERNAME과 반드시 함께 맞춘다. 이 계정으로
# 로그인하면 새 버전 지연 적용(아래 "새 버전 지연 적용" 절)을 건너뛴다(사용자 확정).
ADMIN_USERNAME = "wkjwjn"
ADMIN_COOKIE = "duels_admin"


# ── 새 버전 지연 적용 (설계 결정) ───────────────────────────────────────
# release.sh가 버전을 올릴 때마다 RELEASE_STATE_PATH에 {version, releasedAt(epoch ms),
# delayMs, previousCommit(그 시점의 git HEAD)}를 남긴다. 이 서버는 releasedAt+delayMs가
# 지나기 전까지, 관리자 계정이 아닌 요청에는 현재 디스크 파일이 아니라 previousCommit
# 시점의 파일을 git show로 그대로 돌려준다 — 그래야 "새로고침해도 옛 버전"이 보장된다
# (사용자 확정 — 브라우저 탭 폴링만으로는 새로 접속한 사람에게 새 버전이 바로 보였다).
def read_release_state():
    try:
        return json.loads(RELEASE_STATE_PATH.read_text(encoding="utf-8"))
    except (FileNotFoundError, json.JSONDecodeError, OSError):
        return None


def holdback_active(state):
    if not state:
        return False
    released_at = state.get("releasedAt", 0)
    delay_ms = state.get("delayMs", 0)
    return (time.time() * 1000) < (released_at + delay_ms)


def today_kst():
    return datetime.now(KST).strftime("%Y-%m-%d")


def default_profile():
    return {
        "level": 1,
        "exp": 0,
        "gems": STARTING_GEMS,
        "rankPoints": 0,  # 0. 설계/4. 랭크 시스템.md — 브론즈 1 바닥에서 시작
        "pvpLeaveCount": 0,  # 랭크전 도중 이탈 누적 횟수 — 0. 설계/2. 게임 시스템.md "교전 중 이탈"
        "pvpPenaltyUntil": 0,  # 다음 랭크전 큐 참가가 막히는 시각(epoch ms), 없으면 0
        "unlockedWeapons": [],
        "quests": {"date": today_kst(), "progress": {}, "claimed": []},
        # 무기 퀘스트(0. 설계/7. 경제 시스템.md) — 2일 주기 판단과 무기 선택은 서버가 아니라
        # 클라이언트(profile.js)가 전담한다(신뢰 모델은 위 quests와 동일, "저장" 절 참고).
        # cycleStart를 일부러 아주 옛날로 잡아, 클라이언트가 첫 로드 때 바로 첫 주기를
        # 뽑아내게 한다 — 서버는 이 무기 목록을 직접 고르지 않는다.
        "weaponQuests": {"cycleStart": "1970-01-01", "weapons": [], "progress": {}, "claimed": []},
        # 스킨(코스메틱, 0. 설계/7. 경제 시스템.md "스킨") — ownedSkins는 산 스킨 id 목록,
        # equippedSkins는 무기 id → 장착된 스킨 id. 스탯에는 전혀 영향이 없어 검증 없이
        # 그대로 저장만 한다(다른 값들과 같은 신뢰 모델).
        "ownedSkins": [],
        "equippedSkins": {},
    }


# 일일 퀘스트는 로컬 기기 시각이 아니라 한국 표준시(KST) 자정을 기준으로 초기화한다 —
# 기기의 시간대 설정과 무관하게 항상 같은 시각에 초기화되도록 서버가 최종 판단을 맡는다.
def apply_daily_reset(profile):
    if profile["quests"]["date"] != today_kst():
        profile["quests"] = {"date": today_kst(), "progress": {}, "claimed": []}
    return profile


def hash_password(password, salt):
    return hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, PBKDF2_ITERATIONS)


def make_account_secret(password):
    salt = os.urandom(16)
    return salt, hash_password(password, salt)


def verify_password(password, salt, expected_hash):
    return hmac.compare_digest(hash_password(password, salt), expected_hash)


def validate_credentials(data):
    username = data.get("username") if isinstance(data, dict) else None
    password = data.get("password") if isinstance(data, dict) else None
    if not isinstance(username, str) or not USERNAME_RE.match(username):
        return None, None, "아이디는 영문/숫자/밑줄 3~20자여야 합니다."
    if not isinstance(password, str) or not (6 <= len(password) <= 100):
        return None, None, "비밀번호는 6~100자여야 합니다."
    return username, password, None


# 클라이언트(profile.js)가 통째로 올려 보낸 프로필을 그대로 믿고 저장한다 — 레벨/경험치/
# 보석 계산은 지금도 클라이언트가 하고 서버는 인증·저장만 맡는 구조다(치트 방지는 범위 밖,
# 2. 개발/3. 서버 기술 선택.md "신뢰 모델" 참고). 다만 모양이 깨진 값이 DB에 들어가지 않도록
# 타입만 가볍게 검사한다.
def normalize_profile(data):
    if not isinstance(data, dict):
        return None, "잘못된 프로필 형식입니다."
    try:
        level = int(data.get("level", 1))
        exp = float(data.get("exp", 0))
        gems = int(data.get("gems", 0))
        rank_points = int(data.get("rankPoints", 0))
        pvp_leave_count = int(data.get("pvpLeaveCount", 0))
        pvp_penalty_until = float(data.get("pvpPenaltyUntil", 0))
        unlocked = data.get("unlockedWeapons", [])
        if not isinstance(unlocked, list) or not all(isinstance(w, str) for w in unlocked):
            raise ValueError("unlockedWeapons")
        quests = data.get("quests")
        if not isinstance(quests, dict):
            raise ValueError("quests")
        date = quests.get("date")
        progress = quests.get("progress", {})
        claimed = quests.get("claimed", [])
        if not isinstance(date, str) or not isinstance(progress, dict) or not isinstance(claimed, list):
            raise ValueError("quests shape")
        # 무기 퀘스트 — quests와 같은 얕은 모양 검사만 한다(초기화 판단·무기 선택은 클라이언트
        # 전담, default_profile()의 주석 참고).
        weapon_quests = data.get("weaponQuests")
        if not isinstance(weapon_quests, dict):
            raise ValueError("weaponQuests")
        wq_cycle_start = weapon_quests.get("cycleStart")
        wq_weapons = weapon_quests.get("weapons", [])
        wq_progress = weapon_quests.get("progress", {})
        wq_claimed = weapon_quests.get("claimed", [])
        if (
            not isinstance(wq_cycle_start, str)
            or not isinstance(wq_weapons, list) or not all(isinstance(w, str) for w in wq_weapons)
            or not isinstance(wq_progress, dict)
            or not isinstance(wq_claimed, list) or not all(isinstance(c, str) for c in wq_claimed)
        ):
            raise ValueError("weaponQuests shape")
        # 스킨 — 스탯에 영향이 없는 코스메틱이라 모양만 가볍게 검사한다.
        owned_skins = data.get("ownedSkins", [])
        if not isinstance(owned_skins, list) or not all(isinstance(s, str) for s in owned_skins):
            raise ValueError("ownedSkins")
        # 값은 보통 문자열(스킨 id)이지만, 해제 상태를 null로 보내는 경우도 방어적으로
        # 허용한다(클라이언트는 지금 키 자체를 지우는 쪽을 쓰지만, 다른 값이 와도 프로필
        # 저장 전체가 실패하지 않게 한다).
        equipped_skins = data.get("equippedSkins", {})
        if not isinstance(equipped_skins, dict) or not all(
            isinstance(k, str) and (v is None or isinstance(v, str)) for k, v in equipped_skins.items()
        ):
            raise ValueError("equippedSkins")
    except (TypeError, ValueError, AttributeError):
        return None, "잘못된 프로필 형식입니다."
    if level < 1 or gems < 0 or exp < 0 or rank_points < 0 or pvp_leave_count < 0 or pvp_penalty_until < 0:
        return None, "잘못된 프로필 값입니다."
    return {
        "level": level,
        "exp": exp,
        "gems": gems,
        "rankPoints": rank_points,
        "pvpLeaveCount": pvp_leave_count,
        "pvpPenaltyUntil": pvp_penalty_until,
        "unlockedWeapons": unlocked,
        "quests": {"date": date, "progress": progress, "claimed": claimed},
        "weaponQuests": {
            "cycleStart": wq_cycle_start,
            "weapons": wq_weapons,
            "progress": wq_progress,
            "claimed": wq_claimed,
        },
        "ownedSkins": owned_skins,
        "equippedSkins": equipped_skins,
    }, None


def get_db():
    conn = sqlite3.connect(str(DB_PATH))
    conn.row_factory = sqlite3.Row
    return conn


def init_db():
    conn = get_db()
    try:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS accounts (
              username TEXT PRIMARY KEY,
              salt BLOB NOT NULL,
              password_hash BLOB NOT NULL,
              created_at TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS sessions (
              token TEXT PRIMARY KEY,
              username TEXT NOT NULL,
              created_at TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS profiles (
              username TEXT PRIMARY KEY,
              data TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS orders (
              order_id TEXT PRIMARY KEY,
              username TEXT NOT NULL,
              gems INTEGER NOT NULL,
              amount INTEGER NOT NULL,
              status TEXT NOT NULL,
              payment_key TEXT,
              created_at TEXT NOT NULL
            );
            """
        )
        conn.commit()
    finally:
        conn.close()


class DuelsHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(STATIC_ROOT), **kwargs)

    # 개발 서버라 파일을 수시로 고친다 — 브라우저가 예전 index.html/JS를 캐시해
    # 새 코드가 반영 안 된 것처럼 보이는 문제(스프레이 무기 추가 때 실제로 겪었다)를
    # 막기 위해 모든 응답에 캐시 금지 헤더를 붙인다.
    def end_headers(self):
        self.send_header("Cache-Control", "no-store, no-cache, must-revalidate")
        self.send_header("Pragma", "no-cache")
        super().end_headers()

    # ── 공통 유틸 ──────────────────────────────────────────
    def send_json(self, status, payload, extra_headers=None):
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        for key, value in (extra_headers or {}).items():
            self.send_header(key, value)
        self.end_headers()
        self.wfile.write(body)

    # 관리자 계정으로 로그인/회원가입하면 쿠키를 심고, 로그아웃하면 지운다 — 정적 파일
    # 요청(아래 serve_holdback_file_if_needed)은 이 쿠키만으로 관리자 여부를 판단한다.
    # 이 프로젝트의 다른 관리자 전용 처리와 같은 클라이언트 신뢰 모델이라 서명 없이 값만
    # 본다(2. 개발/3. 서버 기술 선택.md "신뢰 모델").
    def admin_cookie_header(self, on):
        return {"Set-Cookie": f"{ADMIN_COOKIE}=1; Path=/; Max-Age=31536000" if on
                else f"{ADMIN_COOKIE}=; Path=/; Max-Age=0"}

    def is_admin_request(self):
        raw = self.headers.get("Cookie")
        if not raw:
            return False
        jar = http.cookies.SimpleCookie()
        jar.load(raw)
        morsel = jar.get(ADMIN_COOKIE)
        return morsel is not None and morsel.value == "1"

    # 새 버전 지연 적용 중(holdback_active)이고 관리자가 아니면, 지금 디스크 파일 대신
    # release_state.json에 적힌 previousCommit 시점의 파일을 git show로 그대로 돌려준다.
    # 그 커밋에 없던 파일(이번에 새로 생긴 파일)은 "아직 존재하면 안 되는 파일"이니 404.
    # True를 돌려주면 이미 응답을 다 보낸 것이니 호출부는 더 이상 아무것도 하면 안 된다.
    def serve_holdback_file_if_needed(self):
        state = read_release_state()
        if not holdback_active(state) or self.is_admin_request():
            return False
        previous_commit = state.get("previousCommit")
        if not previous_commit:
            return False
        url_path = self.path.split("?", 1)[0].split("#", 1)[0]
        if url_path == "/":
            url_path = "/index.html"
        rel_path = url_path.lstrip("/")
        try:
            result = subprocess.run(
                ["git", "show", f"{previous_commit}:1. 게임/{rel_path}"],
                cwd=REPO_ROOT, capture_output=True, timeout=5,
            )
        except (OSError, subprocess.SubprocessError):
            return False
        if result.returncode != 0:
            # send_error의 메시지는 HTTP 상태줄에 그대로 들어가는데, 상태줄은 latin-1로만
            # 인코딩되므로 한글을 넣으면 그 자리에서 UnicodeEncodeError가 난다(favicon.ico
            # 요청으로 실제로 겪었다) — ASCII 메시지만 쓴다.
            self.send_error(404, "Not found in previous version")
            return True
        content_type = self.guess_type(rel_path)  # 문자열 하나를 돌려준다(튜플 아님)
        self.send_response(200)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(result.stdout)))
        self.end_headers()
        self.wfile.write(result.stdout)
        return True

    def read_json_body(self):
        length = int(self.headers.get("Content-Length", 0) or 0)
        if length <= 0:
            self.send_json(400, {"error": "요청 본문이 비어 있습니다."})
            return None
        if length > MAX_BODY_BYTES:
            self.send_json(413, {"error": "요청이 너무 큽니다."})
            return None
        raw = self.rfile.read(length)
        try:
            return json.loads(raw.decode("utf-8"))
        except (UnicodeDecodeError, json.JSONDecodeError):
            self.send_json(400, {"error": "JSON 형식이 아닙니다."})
            return None

    def bearer_token(self):
        auth = self.headers.get("Authorization", "")
        if auth.startswith("Bearer "):
            token = auth[len("Bearer "):].strip()
            return token or None
        return None

    # 세션 토큰을 검사해 아이디를 돌려준다. 실패하면 직접 401을 보내고 None을 돌려주므로,
    # 호출 쪽은 None이면 그냥 바로 return하면 된다.
    def require_auth(self):
        token = self.bearer_token()
        if not token:
            self.send_json(401, {"error": "로그인이 필요합니다."})
            return None
        conn = get_db()
        try:
            row = conn.execute("SELECT username FROM sessions WHERE token = ?", (token,)).fetchone()
        finally:
            conn.close()
        if not row:
            self.send_json(401, {"error": "세션이 만료됐습니다. 다시 로그인해 주세요."})
            return None
        return row["username"]

    # ── 라우팅 ────────────────────────────────────────────
    def do_GET(self):
        if self.path.startswith("/api/"):
            self.handle_api_get()
        elif self.path.startswith("/ws"):
            match.handle(self)
        elif self.serve_holdback_file_if_needed():
            pass  # 예전 버전 파일을 이미 응답으로 보냈다
        else:
            super().do_GET()

    def do_POST(self):
        if self.path == "/api/signup":
            self.handle_signup()
        elif self.path == "/api/login":
            self.handle_login()
        elif self.path == "/api/logout":
            self.handle_logout()
        elif self.path == "/api/charge/create-order":
            self.handle_charge_create_order()
        elif self.path == "/api/charge/confirm":
            self.handle_charge_confirm()
        else:
            self.send_json(404, {"error": "찾을 수 없는 API입니다."})

    def do_PUT(self):
        if self.path == "/api/profile":
            self.handle_save_profile()
        else:
            self.send_json(404, {"error": "찾을 수 없는 API입니다."})

    # ── API 구현 ──────────────────────────────────────────
    def handle_api_get(self):
        if self.path == "/api/online-count":
            # 로그인 여부와 무관하게 시작 메뉴에서 바로 보여줄 값이라 인증을 요구하지 않는다.
            self.send_json(200, {"count": match.online_count()})
            return
        if self.path == "/api/charge/config":
            # 클라이언트 키만 돌려준다 — 시크릿 키는 여기서도 절대 노출하지 않는다.
            self.send_json(200, {
                "enabled": payments.configured(),
                "clientKey": payments.client_key(),
                "gemPriceKrw": payments.GEM_PRICE_KRW,
            })
            return
        if self.path == "/api/release-state":
            # 로그인 여부와 무관하다 — 대기 중인 업데이트가 있는지, 언제 적용되는지를
            # 카운트다운으로 보여줘야 하니 로그인 전에도 알 수 있어야 한다(versionCheck.js).
            # 관리자 계정은 이미 최신을 받고 있어 대기 자체가 의미 없으니 항상 "없음"이다 —
            # 안 그러면 실제로는 안 기다리면서 카운트다운만 뜨는 이상한 화면이 된다.
            state = read_release_state()
            if holdback_active(state) and not self.is_admin_request():
                self.send_json(200, {"releasedAt": state["releasedAt"], "delayMs": state["delayMs"]})
            else:
                self.send_json(200, {"releasedAt": None, "delayMs": None})
            return
        if self.path != "/api/profile":
            self.send_json(404, {"error": "찾을 수 없는 API입니다."})
            return
        username = self.require_auth()
        if username is None:
            return
        conn = get_db()
        try:
            row = conn.execute("SELECT data FROM profiles WHERE username = ?", (username,)).fetchone()
            profile = json.loads(row["data"])
            before = profile["quests"]["date"]
            profile = apply_daily_reset(profile)
            if profile["quests"]["date"] != before:
                conn.execute(
                    "UPDATE profiles SET data = ? WHERE username = ?",
                    (json.dumps(profile), username),
                )
                conn.commit()
        finally:
            conn.close()
        self.send_json(200, {"profile": profile, "username": username})

    def handle_signup(self):
        data = self.read_json_body()
        if data is None:
            return
        username, password, error = validate_credentials(data)
        if error:
            self.send_json(400, {"error": error})
            return
        conn = get_db()
        try:
            if conn.execute("SELECT 1 FROM accounts WHERE username = ?", (username,)).fetchone():
                self.send_json(409, {"error": "이미 있는 아이디입니다."})
                return
            salt, pw_hash = make_account_secret(password)
            now = datetime.now(KST).isoformat()
            conn.execute(
                "INSERT INTO accounts (username, salt, password_hash, created_at) VALUES (?, ?, ?, ?)",
                (username, salt, pw_hash, now),
            )
            profile = default_profile()
            conn.execute(
                "INSERT INTO profiles (username, data) VALUES (?, ?)",
                (username, json.dumps(profile)),
            )
            token = secrets.token_hex(32)
            conn.execute(
                "INSERT INTO sessions (token, username, created_at) VALUES (?, ?, ?)",
                (token, username, now),
            )
            conn.commit()
        finally:
            conn.close()
        headers = self.admin_cookie_header(True) if username == ADMIN_USERNAME else None
        self.send_json(201, {"token": token, "profile": profile, "username": username}, headers)

    def handle_login(self):
        data = self.read_json_body()
        if data is None:
            return
        username, password, error = validate_credentials(data)
        if error:
            self.send_json(400, {"error": error})
            return
        conn = get_db()
        try:
            account = conn.execute(
                "SELECT salt, password_hash FROM accounts WHERE username = ?", (username,)
            ).fetchone()
            if not account or not verify_password(password, account["salt"], account["password_hash"]):
                self.send_json(401, {"error": "아이디 또는 비밀번호가 올바르지 않습니다."})
                return
            row = conn.execute("SELECT data FROM profiles WHERE username = ?", (username,)).fetchone()
            profile = apply_daily_reset(json.loads(row["data"]))
            conn.execute(
                "UPDATE profiles SET data = ? WHERE username = ?",
                (json.dumps(profile), username),
            )
            token = secrets.token_hex(32)
            conn.execute(
                "INSERT INTO sessions (token, username, created_at) VALUES (?, ?, ?)",
                (token, username, datetime.now(KST).isoformat()),
            )
            conn.commit()
        finally:
            conn.close()
        headers = self.admin_cookie_header(True) if username == ADMIN_USERNAME else None
        self.send_json(200, {"token": token, "profile": profile, "username": username}, headers)

    def handle_logout(self):
        token = self.bearer_token()
        if token:
            conn = get_db()
            try:
                conn.execute("DELETE FROM sessions WHERE token = ?", (token,))
                conn.commit()
            finally:
                conn.close()
        # 다음에 이 브라우저로 로그인하는 계정이 관리자가 아닐 수도 있으니 항상 지운다.
        self.send_json(200, {"ok": True}, self.admin_cookie_header(False))

    def handle_save_profile(self):
        username = self.require_auth()
        if username is None:
            return
        data = self.read_json_body()
        if data is None:
            return
        profile, error = normalize_profile(data)
        if error:
            self.send_json(400, {"error": error})
            return
        profile = apply_daily_reset(profile)
        conn = get_db()
        try:
            conn.execute(
                "UPDATE profiles SET data = ? WHERE username = ?",
                (json.dumps(profile), username),
            )
            conn.commit()
        finally:
            conn.close()
        self.send_json(200, {"profile": profile})

    def handle_charge_create_order(self):
        username = self.require_auth()
        if username is None:
            return
        if not payments.configured():
            self.send_json(503, {"error": "결제가 아직 설정되지 않았습니다."})
            return
        data = self.read_json_body()
        if data is None:
            return
        gems = data.get("gems") if isinstance(data, dict) else None
        order, error = payments.create_order(username, gems)
        if error:
            self.send_json(400, {"error": error})
            return
        self.send_json(200, order)

    def handle_charge_confirm(self):
        username = self.require_auth()
        if username is None:
            return
        if not payments.configured():
            self.send_json(503, {"error": "결제가 아직 설정되지 않았습니다."})
            return
        data = self.read_json_body()
        if data is None:
            return
        if not isinstance(data, dict):
            self.send_json(400, {"error": "잘못된 요청입니다."})
            return
        order_id = data.get("orderId")
        payment_key = data.get("paymentKey")
        amount = data.get("amount")
        if not order_id or not payment_key or not isinstance(amount, int):
            self.send_json(400, {"error": "잘못된 요청입니다."})
            return
        profile, error = payments.confirm_order(username, order_id, payment_key, amount)
        if error:
            self.send_json(400, {"error": error})
            return
        self.send_json(200, {"profile": profile})

    # SimpleHTTPRequestHandler 기본 로그를 그대로 쓰되, /api/ 요청도 같이 보이게 한다.
    def log_message(self, format_, *args):
        sys.stderr.write(f"[{self.log_date_time_string()}] {self.address_string()} {format_ % args}\n")


def local_lan_ip():
    # 실제로 패킷을 보내지 않고 소켓만 연결해서, OS가 이 요청에 쓸 아웃바운드 인터페이스의
    # IP를 알려주는 표준 트릭이다 — 어떤 OS인지 따지는 코드 없이 LAN IP를 얻을 수 있다.
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try:
        s.connect(("8.8.8.8", 80))
        return s.getsockname()[0]
    except OSError:
        return None
    finally:
        s.close()


def main():
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8080
    init_db()
    match.init(DB_PATH)

    env = payments.load_env(SCRIPT_DIR / ".env")
    payments.init(DB_PATH, env.get("TOSS_CLIENT_KEY"), env.get("TOSS_SECRET_KEY"))
    if payments.configured():
        print("현질(토스페이먼츠) 연동 활성화됨")
    else:
        print("현질(토스페이먼츠) 키 없음 — 3. 서버/.env 에 TOSS_CLIENT_KEY/TOSS_SECRET_KEY를 채우면 켜집니다")
    # host를 ""(모든 인터페이스)로 바인딩하므로 같은 Wi-Fi/LAN의 다른 기기에서도
    # http://<이 컴퓨터의 LAN IP>:포트 로 접속할 수 있다 — 방화벽이 막고 있지 않다면.
    httpd = http.server.ThreadingHTTPServer(("", port), DuelsHandler)
    print(f"DUELS 서버 시작 — http://localhost:{port} (정적 파일: {STATIC_ROOT}, DB: {DB_PATH})")
    lan_ip = local_lan_ip()
    if lan_ip:
        print(f"  같은 Wi-Fi의 다른 기기에서는 → http://{lan_ip}:{port}")
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        httpd.server_close()


if __name__ == "__main__":
    main()
