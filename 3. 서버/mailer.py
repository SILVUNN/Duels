"""메일 보내기 — 2단계 인증 번호(two_factor.py)를 보낸다. Python 표준 라이브러리(smtplib)만 쓴다.

SMTP는 환경 변수로 정한다(4. 배포/의 .env, 로컬은 셸에서 export하거나 3. 서버/.env에 적는다):
  DUELS_SMTP_HOST      예) smtp.gmail.com
  DUELS_SMTP_PORT      기본 587(STARTTLS). DUELS_SMTP_SSL=1이면 기본 465(처음부터 SSL)
  DUELS_SMTP_USER      로그인 아이디(보통 보내는 메일 주소)
  DUELS_SMTP_PASSWORD  비밀번호(Gmail은 "앱 비밀번호")
  DUELS_SMTP_FROM      보내는 사람 표시(없으면 DUELS_SMTP_USER)
설정이 없으면 메일을 보내지 않고 **서버 로그에 인증 번호를 찍는다**(로컬 개발 · 시험용 — 서버 콘솔을 보는 사람만 안다).
보내기는 요청을 붙잡지 않도록 따로 스레드에서 한다.
"""

import os
import smtplib
import ssl
import threading
from email.message import EmailMessage
from email.utils import formataddr, formatdate, make_msgid


# 서버가 켜질 때 3. 서버/.env에서 옮겨 오는 이름들(server.py의 main — 환경변수가 먼저).
SETTING_KEYS = ("DUELS_SMTP_HOST", "DUELS_SMTP_PORT", "DUELS_SMTP_SSL", "DUELS_SMTP_USER", "DUELS_SMTP_PASSWORD", "DUELS_SMTP_FROM")


def _config():
    host = os.environ.get("DUELS_SMTP_HOST", "").strip()
    if not host:
        return None
    use_ssl = os.environ.get("DUELS_SMTP_SSL", "").strip() in ("1", "true", "yes")
    # 비어 있으면(.env에 이름만 적어 둔 경우) 기본 포트.
    raw_port = os.environ.get("DUELS_SMTP_PORT", "").strip()
    port = int(raw_port) if raw_port.isdigit() else (465 if use_ssl else 587)
    user = os.environ.get("DUELS_SMTP_USER", "").strip()
    return {
        "host": host, "port": port, "ssl": use_ssl, "user": user,
        "password": os.environ.get("DUELS_SMTP_PASSWORD", ""),
        "sender": os.environ.get("DUELS_SMTP_FROM", "").strip() or user,
    }


def configured():
    return _config() is not None


def _send_now(cfg, to, subject, text, html):
    msg = EmailMessage()
    msg["Subject"] = subject
    msg["From"] = cfg["sender"] if "<" in cfg["sender"] else formataddr(("DUELS", cfg["sender"]))
    msg["To"] = to
    # 날짜와 Message-ID가 없으면 받는 쪽이 거절한다(Gmail 수신 서버가 실제로 "missing a valid Message-ID"로 막았다).
    msg["Date"] = formatdate(localtime=True)
    sender_domain = cfg["sender"].rsplit("@", 1)[-1].strip("> ") if "@" in cfg["sender"] else "duels.local"
    msg["Message-ID"] = make_msgid(domain=sender_domain)
    msg.set_content(text)
    if html:
        msg.add_alternative(html, subtype="html")
    context = ssl.create_default_context()
    if cfg["ssl"]:
        with smtplib.SMTP_SSL(cfg["host"], cfg["port"], context=context, timeout=15) as s:
            if cfg["user"]:
                s.login(cfg["user"], cfg["password"])
            s.send_message(msg)
    else:
        with smtplib.SMTP(cfg["host"], cfg["port"], timeout=15) as s:
            s.ehlo()
            # 보통의 메일 서버(587)는 STARTTLS를 지원한다 — 지원하면 반드시 암호화한 뒤 로그인한다.
            if s.has_extn("starttls"):
                s.starttls(context=context)
                s.ehlo()
            if cfg["user"]:
                s.login(cfg["user"], cfg["password"])
            s.send_message(msg)


def send(to, subject, text, html=None, log_hint=""):
    """메일을 보낸다(백그라운드). SMTP가 없으면 로그에 log_hint를 찍는다."""
    cfg = _config()
    if cfg is None:
        print(f"[메일] SMTP 설정이 없어 보내지 않았습니다 — 받는 사람 {to} · {log_hint}", flush=True)
        return

    def run():
        try:
            _send_now(cfg, to, subject, text, html)
            print(f"[메일] 보냄 — {to}", flush=True)  # 제목에 인증 번호가 들어 있어 로그에는 남기지 않는다
        except Exception as e:  # 메일이 안 가도 서버는 멈추지 않는다
            print(f"[메일] 보내지 못했습니다 — {to}: {e!r} · {log_hint}", flush=True)

    threading.Thread(target=run, daemon=True).start()
