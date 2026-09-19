#!/usr/bin/env python3
"""DUELS 계정/프로필 서버.

이 환경엔 Node.js도, Flask 같은 외부 패키지도 없다(2. 개발/0. 개발 규칙.md "코드 스타일").
그래서 파이썬 표준 라이브러리만으로 정적 파일(`1. 게임/`)과 `/api/*` 계정·프로필 API를
같은 포트에서 함께 서비스한다 — 기존에 쓰던 `python3 -m http.server`를 대체한다.
기술 선택 배경은 `2. 개발/3. 서버 기술 선택.md` 참고.

실행: python3 "3. 서버/server.py" [포트]  (기본 8080, 저장소 루트에서 실행 권장)
"""

import hashlib
import hmac
import http.server
import json
import os
import re
import secrets
import sqlite3
import sys
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

SCRIPT_DIR = Path(__file__).resolve().parent
STATIC_ROOT = SCRIPT_DIR.parent / "1. 게임"
DB_PATH = SCRIPT_DIR / "duels.db"

KST = ZoneInfo("Asia/Seoul")
PBKDF2_ITERATIONS = 200_000
MAX_BODY_BYTES = 20_000
USERNAME_RE = re.compile(r"^[A-Za-z0-9_]{3,20}$")

# 문서 미기재 — 0. 설계/7. 경제 시스템.md에 확정된 시작 보석 수치.
# 1. 게임/src/config.js의 ECONOMY.startingGems와 반드시 함께 맞춘다(회원가입 시 이 서버가
# 발급하는 값이라 클라이언트 config.js에는 더 이상 없다).
STARTING_GEMS = 50


def today_kst():
    return datetime.now(KST).strftime("%Y-%m-%d")


def default_profile():
    return {
        "level": 1,
        "exp": 0,
        "gems": STARTING_GEMS,
        "unlockedWeapons": [],
        "quests": {"date": today_kst(), "progress": {}, "claimed": []},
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
    except (TypeError, ValueError, AttributeError):
        return None, "잘못된 프로필 형식입니다."
    if level < 1 or gems < 0 or exp < 0:
        return None, "잘못된 프로필 값입니다."
    return {
        "level": level,
        "exp": exp,
        "gems": gems,
        "unlockedWeapons": unlocked,
        "quests": {"date": date, "progress": progress, "claimed": claimed},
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
    def send_json(self, status, payload):
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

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
        else:
            super().do_GET()

    def do_POST(self):
        if self.path == "/api/signup":
            self.handle_signup()
        elif self.path == "/api/login":
            self.handle_login()
        elif self.path == "/api/logout":
            self.handle_logout()
        else:
            self.send_json(404, {"error": "찾을 수 없는 API입니다."})

    def do_PUT(self):
        if self.path == "/api/profile":
            self.handle_save_profile()
        else:
            self.send_json(404, {"error": "찾을 수 없는 API입니다."})

    # ── API 구현 ──────────────────────────────────────────
    def handle_api_get(self):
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
        self.send_json(201, {"token": token, "profile": profile, "username": username})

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
        self.send_json(200, {"token": token, "profile": profile, "username": username})

    def handle_logout(self):
        token = self.bearer_token()
        if token:
            conn = get_db()
            try:
                conn.execute("DELETE FROM sessions WHERE token = ?", (token,))
                conn.commit()
            finally:
                conn.close()
        self.send_json(200, {"ok": True})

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

    # SimpleHTTPRequestHandler 기본 로그를 그대로 쓰되, /api/ 요청도 같이 보이게 한다.
    def log_message(self, format_, *args):
        sys.stderr.write(f"[{self.log_date_time_string()}] {self.address_string()} {format_ % args}\n")


def main():
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8080
    init_db()
    httpd = http.server.ThreadingHTTPServer(("", port), DuelsHandler)
    print(f"DUELS 서버 시작 — http://localhost:{port} (정적 파일: {STATIC_ROOT}, DB: {DB_PATH})")
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        httpd.server_close()


if __name__ == "__main__":
    main()
