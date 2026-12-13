"""2단계 인증(이메일 인증 번호) — 0. 설계/24. 계정 관리.md "2단계 인증".

사용자 요청(2026-12): "2단 인증이라고, 설정에서 할수 있고, 이메일 적으면 로그인 할때 그 이메일 주소를 쓰고 거기로 받은 인증 번호
6자리를 써야되게. (숫자 알바벳 조합), 1분뒤에 그 6자리 인증 번호 코드의 효력은 사라지게 되어서 다시 받아야된다".

- 켜기: 설정 → 계정에서 이메일을 적고 인증 번호를 받아 넣으면 켜진다(받을 수 있는 주소인지 먼저 확인 — 오타로 잠기지 않게).
  끄기는 비밀번호를 확인한다.
- 로그인: 비밀번호가 맞고 2단계 인증이 켜져 있으면 세션 대신 **로그인 표(ticket, 10분)** 를 준다. 그 표로 등록한 이메일 주소를
  적어 인증 번호를 받고(주소가 다르면 보내지 않는다), 번호가 맞아야 세션이 생긴다. 관리자 페이지 로그인도 같다(같은 /api/login —
  pid 없이 부르면 건너뛰는 구멍이 없게).
- 인증 번호: 6자리 영문 대문자 + 숫자(헷갈리는 0 · O · 1 · I는 뺀다). **1분 뒤 효력이 사라지고**, 다시 받아야 한다. 다시 받기는
  15초 간격, 번호 하나에 틀린 시도는 5번까지(넘으면 그 번호는 버린다). 새로 받으면 앞 번호는 버린다.
- 인증 번호와 로그인 표는 서버 메모리에만 둔다(1분 · 10분짜리라 서버를 다시 켜면 다시 받으면 된다). 등록한 이메일만 DB(two_factor 표).
- 메일은 mailer.py가 보낸다(SMTP 설정이 없으면 서버 로그에 번호를 찍는다).
"""

import hmac
import re
import secrets
import sqlite3
import threading
import time

import mailer

CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
CODE_LEN = 6
CODE_TTL = 60          # 인증 번호의 효력(초) — 사용자 확정 "1분"
RESEND_GAP = 15        # 다시 받기 간격(초)
MAX_TRIES = 5          # 번호 하나에 틀릴 수 있는 횟수
TICKET_TTL = 600       # 로그인 표의 효력(초)
MAX_SENDS_PER_TICKET = 12
EMAIL_RE = re.compile(r"^[^@\s]{1,64}@[^@\s.]+(\.[^@\s.]+)+$")

_db_path = None
_lock = threading.Lock()
_codes = {}    # 열쇠("login:<ticket>" · "enable:<username>") → {"code", "email", "expires", "tries", "sent"}
_tickets = {}  # 로그인 표 → {"username", "pid", "expires", "sends"}


def _connect():
    conn = sqlite3.connect(str(_db_path), timeout=10)
    conn.row_factory = sqlite3.Row
    return conn


def init(db_path):
    global _db_path
    _db_path = db_path
    conn = _connect()
    try:
        conn.execute(
            """CREATE TABLE IF NOT EXISTS two_factor (
                 username   TEXT PRIMARY KEY,
                 email      TEXT NOT NULL,
                 enabled_at REAL NOT NULL
               )"""
        )
        conn.commit()
    finally:
        conn.close()


def normalize_email(raw):
    email = raw.strip() if isinstance(raw, str) else ""
    if len(email) > 254 or not EMAIL_RE.match(email):
        return None
    local, domain = email.rsplit("@", 1)
    return f"{local}@{domain.lower()}"


def mask(email):
    """go****@gmail.com — 앞 두 글자만 보인다."""
    if not email or "@" not in email:
        return ""
    local, domain = email.rsplit("@", 1)
    shown = local[:2] if len(local) > 2 else local[:1]
    return f"{shown}{'*' * max(2, len(local) - len(shown))}@{domain}"


def email_of(username):
    conn = _connect()
    try:
        row = conn.execute("SELECT email FROM two_factor WHERE username = ?", (username,)).fetchone()
    finally:
        conn.close()
    return row["email"] if row else None


def status(username):
    email = email_of(username)
    return {"enabled": email is not None, "emailHint": mask(email) if email else ""}


def enable(username, email):
    conn = _connect()
    try:
        conn.execute(
            "INSERT INTO two_factor (username, email, enabled_at) VALUES (?, ?, ?)"
            " ON CONFLICT(username) DO UPDATE SET email = excluded.email, enabled_at = excluded.enabled_at",
            (username, email, time.time()),
        )
        conn.commit()
    finally:
        conn.close()


def disable(username):
    conn = _connect()
    try:
        conn.execute("DELETE FROM two_factor WHERE username = ?", (username,))
        conn.commit()
    finally:
        conn.close()


def rename(old, new):
    """아이디를 바꾸면 등록한 이메일도 따라간다(server.py의 이름 바꾸기)."""
    conn = _connect()
    try:
        conn.execute("UPDATE two_factor SET username = ? WHERE username = ?", (new, old))
        conn.commit()
    except sqlite3.Error:
        pass
    finally:
        conn.close()


def _sweep(now):
    for key in [k for k, v in _codes.items() if v["expires"] + 120 < now]:
        _codes.pop(key, None)
    for key in [k for k, v in _tickets.items() if v["expires"] < now]:
        _tickets.pop(key, None)


def new_ticket(username, pid=None):
    now = time.time()
    ticket = secrets.token_urlsafe(24)
    with _lock:
        _sweep(now)
        _tickets[ticket] = {"username": username, "pid": pid, "expires": now + TICKET_TTL, "sends": 0}
    return ticket


def ticket_info(ticket):
    if not isinstance(ticket, str):
        return None
    with _lock:
        info = _tickets.get(ticket)
        if not info or info["expires"] < time.time():
            return None
        return dict(info)


def drop_ticket(ticket):
    with _lock:
        _tickets.pop(ticket, None)
        _codes.pop(f"login:{ticket}", None)


def _new_code():
    return "".join(secrets.choice(CODE_ALPHABET) for _ in range(CODE_LEN))


def _mail_code(email, code, purpose):
    what = "로그인" if purpose == "login" else "2단계 인증 켜기"
    subject = f"[DUELS] {what} 인증 번호 {code}"
    text = (
        f"DUELS {what} 인증 번호: {code}\n\n"
        f"이 번호는 1분 동안만 쓸 수 있습니다. 1분이 지나면 게임에서 다시 받아 주세요.\n"
        f"직접 요청하지 않았다면 이 메일을 무시하고 비밀번호를 바꿔 주세요."
    )
    html = (
        "<div style=\"font-family:Pretendard,Apple SD Gothic Neo,Malgun Gothic,sans-serif;max-width:420px;margin:0 auto;padding:28px;"
        "background:#0d1118;color:#e8edf6;border-radius:16px\">"
        "<p style=\"margin:0 0 6px;font-size:13px;letter-spacing:.2em;color:#ffd166;font-weight:800\">DUELS</p>"
        f"<p style=\"margin:0 0 18px;font-size:15px;color:#aab4c4\">{what} 인증 번호</p>"
        f"<p style=\"margin:0 0 18px;font-size:38px;font-weight:800;letter-spacing:.28em;color:#ffffff\">{code}</p>"
        "<p style=\"margin:0;font-size:13px;line-height:1.6;color:#8d97a8\">이 번호는 <b style=\"color:#e8edf6\">1분</b> 동안만 쓸 수 있습니다. "
        "1분이 지나면 게임에서 다시 받아 주세요.<br>직접 요청하지 않았다면 이 메일을 무시하고 비밀번호를 바꿔 주세요.</p></div>"
    )
    mailer.send(email, subject, text, html, log_hint=f"인증 번호 {code} ({what})")


def issue(key, email, purpose):
    """인증 번호를 새로 만들어 보낸다 → (보냈나, 다시 받기까지 남은 초)."""
    now = time.time()
    with _lock:
        prev = _codes.get(key)
        if prev and now - prev["sent"] < RESEND_GAP:
            return False, int(RESEND_GAP - (now - prev["sent"])) + 1
        code = _new_code()
        _codes[key] = {"code": code, "email": email, "expires": now + CODE_TTL, "tries": 0, "sent": now}
    _mail_code(email, code, purpose)
    return True, 0


def check(key, code, email=None):
    """→ "ok" | "missing"(받은 적 없음) | "expired" | "invalid" | "locked"(너무 많이 틀림). 맞으면 그 번호는 버린다."""
    typed = re.sub(r"[\s-]", "", code.upper()) if isinstance(code, str) else ""
    now = time.time()
    with _lock:
        entry = _codes.get(key)
        if not entry:
            return "missing"
        if entry["expires"] < now:
            return "expired"
        if email is not None and entry["email"] != email:
            return "invalid"
        if entry["tries"] >= MAX_TRIES:
            _codes.pop(key, None)
            return "locked"
        if len(typed) != CODE_LEN or not hmac.compare_digest(typed, entry["code"]):
            entry["tries"] += 1
            if entry["tries"] >= MAX_TRIES:
                _codes.pop(key, None)
                return "locked"
            return "invalid"
        _codes.pop(key, None)
        return "ok"


def count_send(ticket):
    """로그인 표 하나로 보낸 횟수를 센다 — 너무 많으면 False(로그인부터 다시)."""
    with _lock:
        info = _tickets.get(ticket)
        if not info:
            return False
        if info["sends"] >= MAX_SENDS_PER_TICKET:
            return False
        info["sends"] += 1
        return True
