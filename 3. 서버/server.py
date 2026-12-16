#!/usr/bin/env python3
"""DUELS 계정/프로필 서버.

이 환경엔 Node.js도, Flask 같은 외부 패키지도 없다(2. 개발/0. 개발 규칙.md "코드 스타일").
그래서 파이썬 표준 라이브러리만으로 정적 파일(`1. 게임/`)과 `/api/*` 계정·프로필 API,
`/ws` 실시간 1v1 대전(웹소켓)을 같은 포트에서 함께 서비스한다 — 기존에 쓰던
`python3 -m http.server`를 대체한다. 기술 선택 배경은 `2. 개발/3. 서버 기술 선택.md` 참고.

실행: python3 "3. 서버/server.py" [포트]  (기본 8080, 저장소 루트에서 실행 권장)
"""

import gzip
import hashlib
import hmac
import http.cookies
import http.server
import json
import unicodedata
import os
import re
import secrets
import socket
import sqlite3
import subprocess
import sys
import threading
import time
from datetime import datetime
from pathlib import Path
from urllib.parse import parse_qs, urlsplit
from zoneinfo import ZoneInfo

import admin
import anticheat
import balance
import battle_pass
import bots
import bundles
import clubs
import currency
import dormancy
import friends
import leaderboard
import maps
import match
import matches
import notices
import party
import payments
import polls
import profanity
import presence
import ranks
import rename
import season_honors
import mailer
import membership
import two_factor
import reports
import season
import songs
import weapon_rewards
import skin_owners

SCRIPT_DIR = Path(__file__).resolve().parent
REPO_ROOT = SCRIPT_DIR.parent
STATIC_ROOT = REPO_ROOT / "1. 게임"
# 계정 DB와 런타임 상태 파일을 두는 곳. 실제 서비스(4. 배포/, Docker)는 저장소를 읽기 전용으로
# 붙이고 이 값들을 볼륨(DUELS_DATA_DIR)에 둔다 — 코드 갱신(git pull)이 데이터를 건드리지 않게.
# 환경변수가 없으면 예전처럼 이 폴더(3. 서버/)다.
DATA_DIR = Path(os.environ.get("DUELS_DATA_DIR") or SCRIPT_DIR)
DB_PATH = DATA_DIR / "duels.db"
RELEASE_STATE_PATH = DATA_DIR / "release_state.json"
PAUSE_STATE_PATH = DATA_DIR / "pause_state.json"
SEASON_STATE_PATH = DATA_DIR / "season_state.json"
TIME_TRAVEL_STATE_PATH = DATA_DIR / "time_travel_state.json"
MENU_MUSIC_STATE_PATH = DATA_DIR / "menu_music_state.json"
# 리버스 프록시(Caddy) 뒤에서 돌 때만 "1" — 그때는 모든 요청이 프록시 주소에서 오므로 실제
# 접속 주소를 프록시가 붙인 X-Forwarded-For에서 읽는다(client_ip). 프록시 없이 외부에 직접
# 열린 서버에서 켜면 누구나 주소를 속일 수 있으니 켜지 않는다.
TRUST_PROXY = os.environ.get("DUELS_TRUST_PROXY") == "1"
# 관리자 페이지(/admin) 정적 파일 — STATIC_ROOT(1. 게임/) 밖에 둬서 "새 버전 지연 적용"
# (serve_holdback_file_if_needed)의 영향을 받지 않고 항상 최신 파일을 그대로 서빙한다.
ADMIN_ROOT = SCRIPT_DIR / "admin"

KST = ZoneInfo("Asia/Seoul")
PBKDF2_ITERATIONS = 200_000
MAX_BODY_BYTES = 20_000
# 패스 토큰 지급 — 한 번에 패스 전체(1000토큰)까지. 누계는 JS 안전 정수 안에 묶는다(클라이언트가 숫자로 읽는다).
PASS_TOKEN_GRANT_MAX = 1000
PASS_TOKEN_GRANT_LIMIT = 10 ** 15
# 스킨 뽑기 지급(관리자) — 한 번에 이만큼까지. 누계의 상한은 패스 토큰과 같다.
DRAW_GRANT_MAX = 10_000
# 관리자 연승 지급(사용자 요청 — "연승은 관리자 페이지에서도 줄 수 있게") — 한 번에 줄 수 있는 최대 연승.
# 1만이던 것을 1000조로 키웠다(사용자 요청 — "한번에 줄수 있는 연승 수 더 크게", 레벨 지급과 같은 한도).
WIN_STREAK_GRANT_MAX = 10 ** 15
# 관리자 레벨 지급 · 차감(사용자 요청 — "레벨 관리자 페이지에서 깍을수도 있게") — 한 번에 이만큼까지. 누계는 브라우저 숫자가 정확히 세는
# 범위(약 9천조) 안에 둔다(LEVEL_GRANT_LIMIT) — 게임의 레벨은 보통 숫자다.
LEVEL_GRANT_MAX = 10 ** 15
LEVEL_GRANT_LIMIT = 9 * 10 ** 15
# 관리자 페이지 "룰렛 결과 고르기"가 가리킬 수 있는 칸과 스킨 등급(src/profile.js의 rouletteSlotKey와 같은 이름).
ROULETTE_FILTER_SLOTS = ("gems3", "gems5", "gems10", "gems25", "skin", "weapon")
ROULETTE_FILTER_RARITIES = ("rare", "superRare", "heroic", "divine", "legendary", "ultimate")
# 관리자 페이지 "스킨 뽑기 결과 고르기"가 가리킬 수 있는 등급 — 룰렛 스킨 등급과 같은 이름이다(src/config.js의 SKIN_DRAW).
DRAW_FILTER_RARITIES = ROULETTE_FILTER_RARITIES
# 관리자 페이지 "개발자 치트"(사용자 요청 — "개발자 계정은 관리자 페이지에서 치트 활성화하면, 플라이, 에임, 벽뚫 쓸수 있게. (단,
# 안티치트에는 안걸림)") — 플라이 · 에임(자동 조준) · 벽뚫(벽 통과) · 스피드(사용자 요청 — "스피드 핵도 추가해줘, 속도 정할수
# 있게", 배수 speedMult 1 ~ 20). 게임(src/player.js · main.js)이 관리자 계정일 때만 읽는다.
ADMIN_CHEATS = ("fly", "aim", "noclip", "speed")
CHEAT_SPEED_MIN, CHEAT_SPEED_MAX, CHEAT_SPEED_DEFAULT = 1.0, 20.0, 2.0
USERNAME_RE = re.compile(r"^[A-Za-z0-9_]{3,20}$")
# /api/polls/<id>/vote, /api/polls/<id>/close처럼 id가 경로 중간에 오는 요청을 매치한다 —
# 나머지 라우팅은 전부 고정 문자열 비교라 이 두 개만 예외적으로 정규식을 쓴다.
POLL_VOTE_RE = re.compile(r"^/api/polls/([^/]+)/vote$")
POLL_CLOSE_RE = re.compile(r"^/api/polls/([^/]+)/close$")

# 문서 미기재 — 0. 설계/7. 경제 시스템.md에 확정된 시작 보석 수치.
# 신규 계정 생성 시 이 서버가 지급하는 값(클라이언트 config.js에는 없다).
STARTING_GEMS = 0  # 사용자 확정 — 원래 50이었다가 지급하지 않는 것으로 바꿨다
# 코인(사용자 확정, 0. 설계/7. 경제 시스템.md "코인과 룰렛") — 계정 생성 시엔 없고, 일일
# 퀘스트 3개를 하루 안에 전부 받거나 현질로만 생긴다.
STARTING_COINS = 0

# 신뢰도 상한·시작값(0. 설계/8. 신뢰도.md). 깎이고 되돌리는 계산은 전부 클라이언트
# (1. 게임/src/trust.js의 TRUST_MAX와 같은 값)이 하고, 서버는 이 범위를 벗어난 값이
# DB에 들어가지 않게만 막는다.
TRUST_MAX = 100

# 관리자 계정 — 1. 게임/src/profile.js의 ADMIN_USERNAME과 반드시 함께 맞춘다. 이 계정으로
# 로그인하면 새 버전 지연 적용(아래 "새 버전 지연 적용" 절)을 건너뛴다(사용자 확정).
ADMIN_USERNAME = "wkjwjn"
ADMIN_COOKIE = "duels_admin"
# 로그인 여부와 무관하게 이 브라우저에 계속 남는 기기 식별자 — 투표 기능의 부계정 악용
# 방지에 쓴다(사용자 확정, polls.py 참고). 계정 쿠키가 아니라서 로그아웃해도 안 지운다.
DEVICE_COOKIE = "duels_device"

# 서버 일시정지 중에도 반드시 열려 있어야 하는 API(관리자 페이지 자체 로그인이 막히면
# 아무도 못 풀 수 있다 — "자물쇠 안에 열쇠" 문제를 피한다). /api/admin/*는 require_admin()이
# 따로 권한을 검사하므로 pause 여부와 무관하게 항상 통과시켜도 안전하다.
# /api/balance — 게임이 켜질 때 무기 값을 받는다(src/config.js). 점검 중에도 관리자는 게임을 쓰므로 막지 않는다.
# /api/balance/log — 다른 서버가 이 서버의 밸런스를 따라올 때 받아 간다. 점검 중이라고 끊으면 따라가는 서버가 옛 값에 머문다.
PAUSE_BYPASS_PATHS = {"/api/login", "/api/login/2fa/send", "/api/login/2fa/verify", "/api/logout", "/api/server-status", "/api/announcement", "/api/presence/leave", "/api/balance", "/api/balance/log"}

# 한 계정 한 곳 접속(presence.py) — 다른 기기·브라우저에서 이미 플레이 중일 때 보내는 오류 코드. 화면 문구는
# 클라이언트가 언어에 맞춰 띄운다(SERVER_PAUSED와 같은 방식).
ALREADY_PLAYING = "ALREADY_PLAYING"

# "시간당 평균 동접자 수"(사용자 요청) 집계 주기 — 이 간격으로 지금 접속자 수를 한 번씩
# 재서 admin.record_online_sample()에 쌓는다. 1분이면 시간당 최대 60개 샘플이라 평균이
# 충분히 안정적이고, DB에 쓰는 양도 부담스럽지 않다.
ONLINE_SAMPLE_INTERVAL_SEC = 60


# ── 새 버전 공개 예약 (설계 결정) ───────────────────────────────────────
# RELEASE_STATE_PATH에 {baseline: <커밋>, stages: [{commit, visibleAt(epoch ms)}, ...]}
# 형태로 "공개 큐"를 남긴다 — stages는 visibleAt 오름차순이다. 관리자가 아닌 요청에는
# 지금 시각 기준으로 아직 안 지난 단계는 무시하고, 이미 지난 단계 중 가장 나중 것의
# 커밋(또는 baseline)을 git show로 그대로 돌려준다. 예전엔 release.sh가 버전을 올릴
# 때마다 PATCH 15분/MINOR 1시간으로 자동으로 이 큐에 단계를 추가했는데, 사용자 요청으로
# "원래있던 15분 뒤랑 1시간 뒤 업데이트 빼고 ... 원하는 시간대에 버전업 할 수 있게"
# 바뀌면서 지금은 완전히 수동이다 — 커밋은 올라가는 즉시 모두에게 바로 보이는 게
# 기본값이고(이 파일에 아무 단계도 없으면), 관리자가 `/admin` 페이지에서
# set_release_schedule()을 불러야만(= 공개 시각을 직접 고를 때만) 그 시각까지 숨겨진다.
def read_release_state():
    try:
        return json.loads(RELEASE_STATE_PATH.read_text(encoding="utf-8"))
    except (FileNotFoundError, json.JSONDecodeError, OSError):
        return None


# 지금 시각 기준으로 서빙해야 할 커밋을 고른다. None을 돌려주면 baseline조차 없다는
# 뜻이라(지연 자체가 걸려 있지 않음) 디스크 파일을 그대로 쓰면 된다. 문자열 "" 은 "이 단계는
# 디스크 그대로"를 뜻하는 내부 표시로 쓴다(아래 serve_holdback_file_if_needed 참고).
def commit_to_serve(state):
    if not state or not state.get("baseline"):
        return None
    now = time.time() * 1000
    applicable = state["baseline"]
    for stage in state.get("stages", []):
        if now >= stage.get("visibleAt", 0):
            applicable = stage.get("commit") or ""  # null(디스크 그대로)은 ""로 표시
        else:
            break  # stages는 오름차순이므로 여기서부터는 전부 아직 안 지났다
    return applicable


# 관리자 페이지가 공개 시각을 직접 고를 때 쓴다(사용자 요청 — "관리자 페이지에서
# 원하는 시간대에 버전업 할 수 있게"). 지금 HEAD 커밋을 고른 시각까지 숨기고, 그
# 전까지는 그 직전 커밋(HEAD의 부모)을 그대로 보여준다 — 즉 "지금 올린 버전을 나중에
# 공개"하는 예약이다. 이미 커밋해 둔 상태에서만 쓸 수 있다.
def _git_rev_parse(ref):
    try:
        result = subprocess.run(
            ["git", "rev-parse", ref], cwd=REPO_ROOT, capture_output=True, text=True, timeout=5,
        )
    except (OSError, subprocess.SubprocessError):
        return None
    return result.stdout.strip() if result.returncode == 0 else None


def _git_is_clean():
    """커밋 안 된 변경(수정이든 새 파일이든)이 하나도 없으면 True. 이 검사가 없으면
    실제로 겪은 버그가 또 난다 — 아직 커밋하지 않은 작업이 디스크에 쌓인 채로 예약을
    걸면, HEAD/HEAD~1이 둘 다 그 작업이 시작되기 한참 전 커밋을 가리켜서 baseline이
    훨씬 옛날 버전(예: v0.52.6)으로 보여 버린다."""
    try:
        result = subprocess.run(
            ["git", "status", "--porcelain"], cwd=REPO_ROOT, capture_output=True, text=True, timeout=5,
        )
    except (OSError, subprocess.SubprocessError):
        return False
    return result.returncode == 0 and result.stdout.strip() == ""


def set_release_schedule(visible_at_ms, target_commit=None):
    # baseline(= 예약 시각 전까지 보일 버전)이 그 대상 커밋의 부모이므로, 대상이 실제로
    # 존재하는 커밋일 때만 의미가 있다 — 커밋 안 한 변경이 디스크에 남아 있으면 HEAD/
    # HEAD~1 둘 다 그 변경이 시작되기 전의 옛 커밋을 가리켜 엉뚱한 옛 버전으로
    # 되돌아간다(사용자가 실제로 겪은 버그 — "예약을 해두면 다시 v0.52.6으로 돌아가지
    # 말고"). 그래서 작업 트리가 깨끗할 때만(= 이번 릴리스를 막 커밋한 직후에만) 예약을
    # 허용한다.
    if not _git_is_clean():
        return None, "커밋하지 않은 변경이 있어 예약할 수 없습니다 — 먼저 이번 변경을 커밋한 뒤 예약해 주세요."
    # target_commit을 안 주면 HEAD(가장 최근 버전) — 관리자 페이지의 "최근 버전" 목록에서
    # 아무것도 고르지 않았을 때의 기본값이다(사용자 요청 — "커밋하면 버전이 아래에 떠서
    # 고를 수 있게").
    head = _git_rev_parse(target_commit or "HEAD")
    if not head:
        return None, "그 커밋을 찾을 수 없습니다." if target_commit else "git 커밋이 없어 공개를 예약할 수 없습니다."
    parent = _git_rev_parse(f"{head}~1")
    if not parent:
        return None, "이전 커밋이 없어(첫 커밋) 공개를 예약할 수 없습니다."
    state = {"baseline": parent, "stages": [{"commit": head, "visibleAt": visible_at_ms}]}
    RELEASE_STATE_PATH.write_text(json.dumps(state, ensure_ascii=False), encoding="utf-8")
    return state, None


def clear_release_schedule():
    try:
        RELEASE_STATE_PATH.unlink()
    except FileNotFoundError:
        pass


# 관리자 페이지의 "버전 공개 예약" 카드에 최근 버전들을 목록으로 보여준다(사용자 요청 —
# "커밋하면 버전이 아래에 떠서 고를 수 있게") — version.js를 바꾼 커밋들만 추려서, 각
# 커밋 시점의 GAME_VERSION 값과 커밋 시각을 같이 돌려준다.
def list_recent_version_commits(limit=10):
    try:
        log = subprocess.run(
            ["git", "log", f"-{limit}", "--format=%H|%cI", "--", "1. 게임/src/version.js"],
            cwd=REPO_ROOT, capture_output=True, text=True, timeout=5,
        )
    except (OSError, subprocess.SubprocessError):
        return []
    if log.returncode != 0:
        return []
    results = []
    for line in log.stdout.strip().splitlines():
        if not line or "|" not in line:
            continue
        sha, committed_at = line.split("|", 1)
        try:
            shown = subprocess.run(
                ["git", "show", f"{sha}:1. 게임/src/version.js"],
                cwd=REPO_ROOT, capture_output=True, text=True, timeout=5,
            )
        except (OSError, subprocess.SubprocessError):
            continue
        if shown.returncode != 0:
            continue
        m = re.search(r'GAME_VERSION\s*=\s*"([\d.]+)"', shown.stdout)
        if not m:
            continue
        results.append({"commit": sha, "version": m.group(1), "committedAt": committed_at})
    return results


# ── 타임립스 (설계 결정, 사용자 요청 — "타임립스라는 걸 관리자 페이지인 wkjwin 계정만
# 쓸수 있게 하고 이건 지금까지 나온 버전중 아무 버전으로 돌아갈수 있는 장치") ──────────
# 위 "새 버전 공개 예약"과 반대 방향이다 — 그건 "전원"에게 보일 버전을 시간 기준으로
# 늦추는 것이고, 이건 "관리자 한 명"에게만 과거 어느 버전이든 지금 바로 보여주는 것이다.
# TIME_TRAVEL_STATE_PATH에 {commit: <sha>}만 담아 둔다 — null/파일 없음이면 평소처럼
# 디스크(지금 버전)를 그대로 서빙한다. 다른 계정의 화면에는 전혀 영향이 없다(아래
# serve_time_travel_file_if_needed가 관리자 쿠키가 있을 때만 적용한다). 계정 데이터
# (보석·코인·언락 등)는 이 기능과 완전히 별개인 DB에 그대로 남아 있으므로, 옛 버전
# 화면을 보는 동안에도 "원래 보유중이었던 것들은 그대로 남는다"(사용자 확정)가 자연히
# 성립한다 — 어느 버전의 코드가 그려지든 같은 계정의 같은 프로필을 그대로 읽고 쓴다.
def read_time_travel_commit():
    try:
        state = json.loads(TIME_TRAVEL_STATE_PATH.read_text(encoding="utf-8"))
    except (FileNotFoundError, json.JSONDecodeError, OSError):
        return None
    return state.get("commit") if isinstance(state, dict) else None


# ── 메뉴 배경음악 선택 (사용자 요청) ───────────────────────────────────
# "그 노래를 선택할수 있는 걸 관리자 페이지에 만들고" — 관리자가 고른 곡 id를
# MENU_MUSIC_STATE_PATH에 남기고, /api/server-status 응답에 실어 모든 클라이언트에 알린다.
# 그 응답은 클라이언트가 이미 30초마다 폴링하고 있어(src/main.js의 pollServerStatus) 요청이
# 하나도 늘지 않는다 — 곡 선택만을 위한 별도 폴링을 만들지 않은 이유다.
#
# 곡 목록의 원본은 `1. 게임/src/menuSound.js`의 MENU_TRACKS다. 서버는 "아무 문자열이나
# 저장되지 않게" 막는 검증용으로만 id를 들고 있다 — 곡을 추가하면 두 곳을 함께 고친다
# (weapon_prices.py가 무기 가격표를 들고 있는 것과 같은 방식).
MENU_TRACK_IDS = ("doom", "standing", "afterglow", "horizon", "overdrive", "pixelrush", "mirrorball", "eclipse")  # 8번 eclipse — 1. 게임/src/musicEclipse.js
DEFAULT_MENU_TRACK = "doom"


def read_menu_track():
    try:
        state = json.loads(MENU_MUSIC_STATE_PATH.read_text(encoding="utf-8"))
    except (FileNotFoundError, json.JSONDecodeError, OSError):
        return DEFAULT_MENU_TRACK
    track = state.get("track") if isinstance(state, dict) else None
    return track if is_menu_track(track) else DEFAULT_MENU_TRACK


# 고를 수 있는 곡 — 게임에 들어 있는 곡이거나, 관리자 페이지에서 만든 곡(songs.py, 0. 설계/23. 노래 만들기.md). 만든 곡을 지우면
# 그 곡을 고른 상태는 저절로 1번 곡으로 돌아간다(read_menu_track).
def is_menu_track(track):
    return track in MENU_TRACK_IDS or (songs.is_song_id(track) and songs.exists(track))


def set_menu_track(track):
    MENU_MUSIC_STATE_PATH.write_text(json.dumps({"track": track}, ensure_ascii=False), encoding="utf-8")


def set_time_travel_commit(commit):
    TIME_TRAVEL_STATE_PATH.write_text(json.dumps({"commit": commit}, ensure_ascii=False), encoding="utf-8")


def clear_time_travel():
    try:
        TIME_TRAVEL_STATE_PATH.unlink()
    except FileNotFoundError:
        pass


# 디스크에 있는(아직 커밋 전일 수도 있는) 지금 버전 — "현재 버전으로 돌아가기"가
# 가리키는 대상이다. 커밋 기준이 아니라 디스크 기준인 이유: 이 서버가 작업 중인 저장소를
# 그대로 서빙하므로, 방금 고친 내용이 아직 커밋 전이어도 "지금 버전"은 그 디스크 내용이
# 맞다 — git 커밋 하나를 "현재"로 고정하면 그 사이의 작업 내용이 통째로 안 보이게 된다.
def version_at_commit(commit):
    try:
        shown = subprocess.run(
            ["git", "show", f"{commit}:1. 게임/src/version.js"],
            cwd=REPO_ROOT, capture_output=True, text=True, timeout=5,
        )
    except (OSError, subprocess.SubprocessError):
        return None
    if shown.returncode != 0:
        return None
    m = re.search(r'GAME_VERSION\s*=\s*"([\d.]+)"', shown.stdout)
    return m.group(1) if m else None


def current_disk_version():
    try:
        text = (STATIC_ROOT / "src" / "version.js").read_text(encoding="utf-8")
    except OSError:
        return None
    m = re.search(r'GAME_VERSION\s*=\s*"([\d.]+)"', text)
    return m.group(1) if m else None


def today_kst():
    return datetime.now(KST).strftime("%Y-%m-%d")


# admin.active_ban()이 돌려준 {username, untilMs, reason, bannedBy}로 로그인/요청 실패
# 메시지를 만든다 — handle_login과 require_auth가 같은 문구를 쓴다.
def ban_message(ban):
    until_str = datetime.fromtimestamp(ban["untilMs"] / 1000, KST).strftime("%Y-%m-%d %H:%M")
    reason_suffix = f" (사유: {ban['reason']})" if ban.get("reason") else ""
    return f"차단된 계정입니다. {until_str}까지 이용할 수 없습니다.{reason_suffix}"


def default_profile():
    return {
        "level": 1,
        "exp": 0,
        "gems": STARTING_GEMS,
        "coins": STARTING_COINS,
        "rankPoints": 0,  # 0. 설계/4. 랭크 시스템.md — 브론즈 1 바닥에서 시작
        # 랭크전(1v1/2v2/3v3) 완료 횟수 — season.py가 시즌 보상 지급 때 "1번이라도
        # 참여했는지"를 판단하는 데 쓴다(profile.js의 applyRankResult가 매치마다 올린다).
        "rankMatchesPlayed": 0,
        # 이 계정의 랭크 포인트가 어느 시즌 것인지(season.py) — 시즌이 바뀌어 전원이 브론즈 1로 돌아갈 때 서버가
        # 올린다. 리셋을 모르는 클라이언트가 옛 포인트로 덮어쓰지 못하게 저장 때 비교한다(handle_save_profile).
        "rankSeason": season.current_season_number(),
        "pvpLeaveCount": 0,  # 랭크전 도중 이탈 누적 횟수 — 0. 설계/2. 게임 시스템.md "매치 도중 이탈"
        "pvpPenaltyUntil": 0,  # 다음 랭크전 큐 참가가 막히는 시각(epoch ms), 없으면 0
        # 신뢰도(0. 설계/8. 신뢰도.md) — 100에서 시작해 매치 도중 이탈로 깎이고 매치를
        # 끝까지 해서 되돌린다. 70 이하면 랭크전이, 50 이하면 단체전까지 막힌다. 계산은
        # 클라이언트(1. 게임/src/trust.js)가 하고 서버는 범위만 검사해 저장한다.
        "trust": TRUST_MAX,
        "trustLeaveCount": 0,  # 다음 이탈에 깎일 폭(5씩 커진다)을 정하는 누적 횟수
        "trustCleanStreak": 0,  # 다음 완주에 돌아올 폭(1→2→3)을 정하는 연속 완주 수
        # 관리자가 신뢰도를 바꾼 횟수(handle_admin_set_trust) — 접속 중인 클라이언트가 아직 모르는
        # 조정을 옛 값으로 덮어쓰지 못하게 저장 때 비교한다(handle_save_profile).
        "trustRev": 0,
        # 관리자가 랭크 포인트를 바꾼 횟수 — trustRev와 같은 방식이다. 이 번호가 저장보다 크면 서버가 랭크 포인트를 지킨다
        # (handle_save_profile). 예전엔 접속 중인 사람의 랭크 조정이 다음 저장에 옛 점수로 덮여 사라졌다.
        "rankRev": 0,
        # 휴면 방지 랭크 매치(0. 설계/9. 휴면 방지.md) — 다이아 이상은 주당 요구 판수를
        # 못 채우면 매주 월요일 09:00 KST부터 매일 30점씩 깎인다. 판수는 클라이언트가
        # 세고, 경계 판정·차감은 dormancy.py가 한다(접속하지 않는 계정에도 적용돼야 한다).
        "dormancyMatches": 0,  # 이번 주기에 끝까지 한 랭크전 판수(도중 이탈은 안 센다)
        "dormancyBoundary": 0,  # 어느 경계(UTC 날짜 번호)까지 처리했는지 — 0이면 아직 시작 전
        "dormancyPenaltyDays": 0,  # 지금 차감 구간에서 몇 번 깎였는지(0이면 차감 중 아님)
        "dormancyPenaltyLost": 0,  # 지금 차감 구간에서 깎인 총점(바에 보여준다)
        "dormancyRecoveryMatches": 0,  # 차감을 멈추려고 돌린 판수(3판이면 멈춘다)
        # 프로필 화면(사용자 요청 — "프로필이라는 걸 만들어서...")용 전적 통계.
        # maxRankPoints는 시즌 리셋(season.py — 브론즈 1)으로 rankPoints가 내려가도 그대로
        # 남는 역대 최고점이다 — "최대 랭크" 표시에 쓴다.
        "maxRankPoints": 0,
        "totalKills": 0,
        "maxKillsInMatch": 0,
        "deaths": 0,
        # 연승(0. 설계/3. 레벨 시스템.md "연승") — 지금 이어 가는 연승과 역대 최고 연승. 랭크전 · 일반 매치 승리로 오르고
        # 패배 · 무승부 · 이탈로 0이 된다. 계산은 클라이언트(profile.js의 addMatchResult)가 하고 서버는 저장만 한다.
        "winStreak": 0,
        "bestWinStreak": 0,
        "unlockedWeapons": [],
        # coinClaimed — 오늘치 "일일 퀘스트 올클리어 코인"을 이미 줬는지(profile.js의
        # claimQuest가 판단·지급하고, 여기는 그 값을 그대로 저장만 한다).
        "quests": {"date": today_kst(), "progress": {}, "claimed": [], "coinClaimed": False},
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
        # 꾸미기(얼굴 · 위옷 · 바지, 0. 설계/15. 꾸미기.md) — 가진 아이템 id 목록과 부위 → 입은 아이템 id. 스킨과 같은 신뢰 모델.
        "ownedCosmetics": [],
        "equippedCosmetics": {},
        # 얼리액세스(0. 설계/16. 조각 RPG.md) — 강화 슬롯과 보호권. 강화 · 지급(스킨 뽑기 조각)은 클라이언트(1. 게임/src/profile.js)가
        # 계산하고 여기는 모양만 맞춘다(normalize_ea_forge · normalize_ea_protect).
        "eaForge": {"slots": 1, "items": [{"stage": 0, "finalizedAt": 0, "paid": 0}]},
        "eaProtect": {"count": 0, "freeDay": "", "buyDay": "", "buys": 0},
        # 패스(0. 설계/13. 패스.md) — 토큰·레벨·보상 수령·일일 패스 퀘스트는 클라이언트가 계산하고
        # (battle_pass.normalize_pass가 모양만 본다), 로얄 소유(passRoyalMonth)만 서버가 쥔다 — 돈이나
        # 루비를 내고 사는 것이라 저장 때 클라이언트 값을 버린다(handle_save_profile).
        "rubies": 0,
        "pass": battle_pass.default_pass(),
        "passRoyalMonth": "",
        "passUltimateMonth": "",
        # 관리자가 준 패스 토큰 — 지급 누계는 서버가 쥐고(handle_save_profile이 지킨다), 받아 넣은 누계는
        # 클라이언트가 저장한다. pass.tokens를 직접 올리면 접속 중인 사람의 다음 저장에 지워지기 때문이다.
        "passTokenGrants": 0,
        "passTokenGrantsApplied": 0,
        # 스킨 뽑기(0. 설계/14. 스킨 뽑기.md)도 같은 방식이다 — 현금으로 산 뽑기와 관리자가 준 뽑기는 지급 누계
        # (drawGrants)에 쌓이고, 클라이언트가 그 차이만큼 draws에 더한다. draws는 클라이언트가 저장마다 덮어쓰므로
        # 서버가 draws를 직접 올리면 열려 있던 다른 창의 저장에 지워진다.
        "drawGrants": 0,
        "drawGrantsApplied": 0,
        # 관리자가 준 연승(0. 설계/3. 레벨 시스템.md "연승") — 같은 지급 누계 방식이다. 클라이언트가 그 차이만큼 지금 연승에 더한다
        # (winStreak는 클라이언트가 저장마다 덮어쓰므로 서버가 직접 올리면 접속 중인 사람의 다음 저장에 지워진다).
        "winStreakGrants": 0,
        "winStreakGrantsApplied": 0,
        # 관리자 레벨 지급 · 차감 — 같은 지급 누계 방식이다(레벨도 클라이언트가 저장마다 덮어쓴다). 클라이언트가 지급 차이만큼 올리고,
        # 차감 차이만큼 내린다(1 아래로는 안 내려간다 — src/profile.js의 applyAdminGrants).
        "levelGrants": 0,
        "levelGrantsApplied": 0,
        "levelTakes": 0,
        "levelTakesApplied": 0,
        # 관리자 보석 · 코인 지급 · 차감과 시즌 보상 — 같은 지급 누계 방식이다. 예전엔 서버가 gems · coins를 직접 바꿨는데,
        # 접속 중인 사람은 게임이 들고 있던 옛 지갑으로 다음 저장에 덮어써 **받은 보석 · 코인이 사라졌다**. 이제 서버는 누계만
        # 올리고, 게임이 이미 받은 만큼(…Applied)과의 차이를 지갑에 더하고 뺀다(src/profile.js의 applyAdminGrants). 지갑과 같은
        # 30자리 한도(currency.MAX)로 자른다 — 게임도 같은 한도로 읽어 두 쪽 누계가 늘 맞는다.
        "gemGrants": 0,
        "gemGrantsApplied": 0,
        "gemTakes": 0,
        "gemTakesApplied": 0,
        "coinGrants": 0,
        "coinGrantsApplied": 0,
        # 관리자 페이지 "룰렛 결과 고르기" — 관리자 계정에만 값이 생기고, 서버만 바꾼다.
        "adminRouletteFilter": normalize_roulette_filter(None),
        # 관리자 페이지 "스킨 뽑기 결과 고르기" — 위와 같다.
        "adminDrawFilter": normalize_draw_filter(None),
        # 관리자 페이지 "개발자 치트" — 위와 같다.
        "adminCheats": normalize_admin_cheats(None),
        # 스킨 뽑기 — 가진 뽑기 수와 모은 조각(0.1개 단위라 10배한 정수로 쥔다). 뽑기는 클라이언트가 계산한다.
        "draws": 0,
        "skinShardTenths": 0,
        # 무기 진행도(0. 설계/18. 무기 진행도.md) — 무기 id → {"count": 처치 · 사용 수, "claimed": 받은 단계 수}. 세기와 보상은
        # 클라이언트(1. 게임/src/profile.js)가 하고 여기는 모양만 맞춘다(normalize_weapon_progress).
        "weaponProgress": {},
        # 일일 스킨 상점(0. 설계/20. 일일 스킨 상점.md) — 오늘의 칸과 그날 다시 뽑은 횟수. 뽑기 · 구매는 클라이언트(1. 게임/src/profile.js)가
        # 하고 여기는 모양만 맞춘다(normalize_daily_shop).
        "dailyShop": {"day": "", "items": [], "rerolls": 0, "wishSeen": False},
        # 찜한 스킨(0. 설계/20. 일일 스킨 상점.md "찜하기") — 오늘의 상점에 오르면 게임이 알려 준다. 모양만 맞춘다(normalize_wishlist).
        "wishlist": [],
        # 업적과 칭호(0. 설계/21. 업적과 칭호.md) — 깬 단계 · 본 단계 · 새로 세는 기록, 단 칭호 id. 세기와 판단은 클라이언트
        # (1. 게임/src/profile.js)가 하고 여기는 모양만 맞춘다(normalize_achievements · normalize_title). 칭호는 매치 상대에게도
        # 보인다(match.py의 _roster_entry).
        "achievements": {"earned": {}, "seen": {}, "stats": {}},
        "title": "",
        # 시즌 프로 · 엘리트(0. 설계/21. 업적과 칭호.md "시즌 칭호와 테두리") — {"시즌 번호": "pro" | "elite"}. 서버만 채운다
        # (season_honors.py — 게임이 보낸 값은 저장 때 버린다). frame은 단 테두리 id("s1elite" 같은 — 없으면 "").
        "seasonHonors": {},
        "frame": "",
        # 전적 공개 범위(0. 설계/12. 전적과 관전.md "전적 공개") — "all"(누구나) | "friends"(친구만) | "none"(나만). 설정 → 계정에서 고른다.
        "historyPrivacy": "all",
        # 프로필 꾸미기(0. 설계/25. 프로필 꾸미기.md) — 배경 테마 id("" = 기본)와 진열장(가진 스킨 id 4개까지). 모양만 맞춘다
        # (normalize_profile_deco — 테마를 열었는지는 게임이 본다). 자기소개(bio)는 서버만 바꾼다(POST /api/profile/bio — 비속어 검사).
        # 남이 내 전적을 볼 때도 함께 보인다(전적 공개 범위와 무관 — 이름 · 랭크처럼).
        "profileDeco": {"theme": "", "showcase": []},
        "bio": "",
        # 보석으로 산 배경 · 만든 커스텀 배경(0. 설계/25. 프로필 꾸미기.md "보석 상점" · "커스텀 배경") — **서버만** 바꾼다(보석을 깎는
        # 일이라 POST /api/profile/theme/* 가 한 트랜잭션에서 깎고 준다). owned: 산 테마 id, customs: 만든 배경의 설정,
        # day · made: 그날(KST) 만든 수(하루 PROFILE_CUSTOM_DAILY개).
        "decoShop": {"owned": [], "customs": [], "day": "", "made": 0},
        # 멤버십(0. 설계/26. 멤버십.md, membership.py) — 프리미엄 · 프로가 끝나는 때(ms)와 매일 보석을 준 날(KST). **서버만** 바꾼다.
        "membership": {"premiumUntil": 0, "proUntil": 0, "dailyDay": "", "dailyGiven": 0},
    }


# 얼리액세스 강화 슬롯의 모양을 맞춘다 — 클라이언트의 normalizeForge(1. 게임/src/earlyAccess.js)와 같은 규칙이다. 깨진 칸은 저장을
# 거부하지 않고 빈 슬롯으로 되돌린다. 한도(슬롯 5칸 · 15단계 · 지급 2일)는 config.js의 EARLY_ACCESS와 같다.
EA_MAX_SLOTS = 5
EA_MAX_STAGE = 15  # 사용자 확정 — 11 · 12 · 13단계, 다시 14 · 15단계 추가
EA_PAYOUT_COUNT = 2  # 사용자 요청 — "기존 3일이 아닌, 2일후에 깨진다"
# 10단계부터는 하루 몫을 10분마다 나눠 준다(사용자 확정) — 하루 144번이라 2일이면 288번. pv(지급 방식의 판) 2부터 paid가 그 횟수다.
# pv가 없는 옛 슬롯의 paid는 "받은 날 수"라 2로 자른다 — 게임(earlyAccess.js의 normalizeForge)이 읽을 때 10분 칸 수로 옮긴다.
EA_DRIP_FROM_STAGE = 10
EA_DRIP_PER_DAY = 144


def normalize_ea_forge(value):
    raw = value if isinstance(value, dict) else {}
    slots = raw.get("slots")
    slots = slots if isinstance(slots, int) and not isinstance(slots, bool) else 1
    slots = max(1, min(EA_MAX_SLOTS, slots))
    items_in = raw.get("items") if isinstance(raw.get("items"), list) else []
    items = []
    for i in range(slots):
        it = items_in[i] if i < len(items_in) and isinstance(items_in[i], dict) else {}
        stage = it.get("stage")
        stage = max(0, min(EA_MAX_STAGE, stage)) if isinstance(stage, int) and not isinstance(stage, bool) else 0
        fin = it.get("finalizedAt")
        fin = fin if isinstance(fin, (int, float)) and not isinstance(fin, bool) and 0 < fin < 1e15 and stage > 0 else 0
        pv = 2 if fin and it.get("pv") == 2 else 0
        cap = EA_PAYOUT_COUNT * (EA_DRIP_PER_DAY if pv == 2 and stage >= EA_DRIP_FROM_STAGE else 1)
        paid = it.get("paid")
        paid = max(0, min(cap, paid)) if fin and isinstance(paid, int) and not isinstance(paid, bool) else 0
        items.append({"stage": stage, "finalizedAt": fin, "paid": paid, "pv": pv})
    return {"slots": slots, "items": items}


# 무기 진행도의 모양을 맞춘다 — 무기 id(영문 · 숫자 40자까지) → {"count", "claimed"} 정수. 깨진 칸은 저장을 거부하지 않고 버리고,
# 받은 단계 수가 터무니없이 크면(처치 수보다 많을 수는 없다) 처치 수로 자른다. 단계 계산은 게임(src/weaponProgress.js)이 한다.
WEAPON_PROGRESS_MAX_WEAPONS = 64
WEAPON_PROGRESS_MAX_COUNT = 1_000_000_000


def normalize_weapon_progress(value):
    out = {}
    if not isinstance(value, dict):
        return out
    for key, entry in value.items():
        if len(out) >= WEAPON_PROGRESS_MAX_WEAPONS:
            break
        if not isinstance(key, str) or not (0 < len(key) <= 40) or not key.isascii() or not key.isalnum():
            continue
        if not isinstance(entry, dict):
            continue
        count, claimed = entry.get("count"), entry.get("claimed")
        if not isinstance(count, int) or isinstance(count, bool) or not isinstance(claimed, int) or isinstance(claimed, bool):
            continue
        count = max(0, min(WEAPON_PROGRESS_MAX_COUNT, count))
        claimed = max(0, min(count, claimed))
        if count or claimed:
            out[key] = {"count": count, "claimed": claimed}
    return out


# 일일 스킨 상점의 모양을 맞춘다 — 클라이언트의 normalizeDailyShop(1. 게임/src/dailyShop.js)과 같은 규칙이다. 스킨 id는 영문 · 숫자
# 40자까지, 칸은 DAILY_SHOP_MAX_ITEMS개까지(겹친 칸은 버린다), 다시 뽑은 횟수는 하루 한도(config.js의 DAILY_SHOP.rerollsPerDay)까지.
DAILY_SHOP_MAX_ITEMS = 8
DAILY_SHOP_REROLLS_PER_DAY = 3  # 사용자 확정 — "리롤은 하루에 3번"


def normalize_daily_shop(value):
    raw = value if isinstance(value, dict) else {}
    day = raw.get("day")
    day = day if isinstance(day, str) and len(day) == 10 and day[4] == "-" and day[7] == "-" and day.replace("-", "").isdigit() else ""
    items = []
    seen = set()
    for it in raw.get("items") if isinstance(raw.get("items"), list) else []:
        if len(items) >= DAILY_SHOP_MAX_ITEMS:
            break
        if not isinstance(it, dict):
            continue
        skin_id = it.get("skinId")
        if not isinstance(skin_id, str) or not (0 < len(skin_id) <= 40) or not skin_id.isascii() or not skin_id.isalnum():
            continue
        if skin_id in seen:
            continue
        seen.add(skin_id)
        items.append({"skinId": skin_id, "sold": it.get("sold") is True})
    rerolls = raw.get("rerolls")
    rerolls = max(0, min(DAILY_SHOP_REROLLS_PER_DAY, rerolls)) if isinstance(rerolls, int) and not isinstance(rerolls, bool) else 0
    return {"day": day, "items": items, "rerolls": rerolls, "wishSeen": raw.get("wishSeen") is True}


# 찜 목록 — 스킨 id(영문 · 숫자 40자까지)를 겹치지 않게 WISHLIST_MAX개까지. 어느 스킨을 찜할 수 있는지는 게임
# (1. 게임/src/dailyShop.js의 wishEligible)이 안다 — 모르는 id는 게임이 읽을 때 버린다.
WISHLIST_MAX = 128


def normalize_wishlist(value):
    out = []
    for skin_id in value if isinstance(value, list) else []:
        if len(out) >= WISHLIST_MAX:
            break
        if isinstance(skin_id, str) and 0 < len(skin_id) <= 40 and skin_id.isascii() and skin_id.isalnum() and skin_id not in out:
            out.append(skin_id)
    return out


# 업적의 모양을 맞춘다 — 클라이언트의 normalizeAchievements(1. 게임/src/achievements.js)와 같은 규칙이다. 업적 · 칭호 목록은
# 게임(config.js의 ACHIEVEMENTS)만 알므로 여기서는 id 모양(영문 · 숫자 40자)과 숫자 범위만 본다 — 모르는 id는 게임이 읽을 때 버린다.
ACHIEVEMENT_MAX_IDS = 200
ACHIEVEMENT_MAX_TIER = 20
ACHIEVEMENT_STAT_KEYS = (
    "wins", "matches", "headshots", "rankedWins", "flawless", "quests", "draws", "dailyBuys", "passBest",
    # 2026-12 업적 추가(사용자 요청 — "업적도 훨씬더 많이 만들어주고")
    "duelWins", "teamWins", "shutouts", "clutchWins", "totalDamage", "bestDamage", "bestHeadshots", "rankedMatches", "days", "lastDay",
    # 2026-12 두 번째 추가(랭크 · 성장 · 수집 · 조각 RPG)
    "rankedFlawless", "rankedStreak", "rankedBestStreak", "promotions", "bestRankGain", "rankSeasons", "lastRankSeason", "dayStreak", "bestDayStreak", "passQuests", "weaponQuests",
    "eaUpgrades", "eaBest", "eaShardTenths", "eaFinalizes", "eaBreaks", "eaHighBreaks", "eaProtects", "gemsSpent", "shardTrades", "rouletteSpins",
)


def _short_id(v):
    return isinstance(v, str) and 0 < len(v) <= 40 and v.isascii() and v.isalnum()


def normalize_achievements(value):
    raw = value if isinstance(value, dict) else {}

    def count(v, top):
        return max(0, min(top, v)) if isinstance(v, int) and not isinstance(v, bool) else 0

    def tiers(d):
        out = {}
        for key, v in (d.items() if isinstance(d, dict) else []):
            if len(out) >= ACHIEVEMENT_MAX_IDS:
                break
            if _short_id(key) and count(v, ACHIEVEMENT_MAX_TIER):
                out[key] = count(v, ACHIEVEMENT_MAX_TIER)
        return out

    earned = tiers(raw.get("earned"))
    seen = {k: min(v, earned.get(k, 0)) for k, v in tiers(raw.get("seen")).items() if earned.get(k, 0)}
    stats_in = raw.get("stats") if isinstance(raw.get("stats"), dict) else {}
    stats = {k: count(stats_in.get(k), 1_000_000_000) for k in ACHIEVEMENT_STAT_KEYS}
    return {"earned": earned, "seen": seen, "stats": stats}


# 단 칭호 id — 모양만 본다(어느 칭호가 있는지는 게임이 안다). 매치 상대 화면에 이 id를 넘기고, 화면은 아는 칭호만 그린다.
def normalize_title(value):
    return value if _short_id(value) else ""


# 단 테두리 — 지금은 시즌 프로 · 엘리트 테두리뿐이라 그 모양("s1pro" · "s1elite")만 받는다. 가졌는지는 저장 때 season_honors 표로 본다.
def normalize_frame(value):
    return value if _short_id(value) and season_honors.parse_id(value) else ""


# 전적 공개 범위 — 모르는 값은 "all"(예전처럼 누구나).
HISTORY_PRIVACY = ("all", "friends", "none")


def normalize_history_privacy(value):
    return value if value in HISTORY_PRIVACY else "all"


# 프로필 꾸미기(0. 설계/25. 프로필 꾸미기.md) — 1. 게임/src/config.js의 PROFILE_DECO와 같게 유지한다.
PROFILE_THEMES = ("aurora", "abyss", "sunset", "sakura", "snow", "neon", "ember", "storm", "galaxy", "royal")
# 저장 상한(가장 높은 멤버십 등급의 값) — 실제 한도는 등급마다 membership.perk("showcase_max" · "bio_max"): 진열 4 · 5 · 5칸, 자기소개 60 · 80 · 100자.
# 멤버십이 끝나도 이미 진열한 스킨 · 쓴 자기소개는 자르지 않는다(새로 넣거나 쓸 때만 지금 한도, 0. 설계/26. 멤버십.md).
PROFILE_SHOWCASE_MAX = 5
PROFILE_BIO_MAX = 100
# 보석 상점 배경(테마 id → 보석)과 커스텀 배경(사용자 확정 — "개당 50보석, 하루 3개 제한"). 상점 값 50은 설계 결정(커스텀과 같게).
PROFILE_SHOP_THEMES = {"fireworks": 50, "fireflies": 50, "coderain": 50, "crystal": 50, "jellyfish": 50}
PROFILE_CUSTOM_PRICE = 50
PROFILE_CUSTOM_DAILY = 3
ADMIN_MEMBERSHIP_MAX_DAYS = 3650  # 관리자 멤버십 지급 한 번에 최대 일 수(10년, 0. 설계/26. 멤버십.md "관리자 지급")
PROFILE_CUSTOM_MAX = 15  # 저장 상한 — 가질 수 있는 수는 멤버십에 따라 5 · 10 · 15(membership.perk "custom_max")
# 커스텀 배경에서 고를 수 있는 것 — 1. 게임/src/config.js의 PROFILE_DECO.custom과 같게.
CUSTOM_GLOWS = ("none", "top", "center", "bottom")
CUSTOM_SHAPES = ("none", "sun", "moon", "planet", "halo")
CUSTOM_PARTICLES = ("none", "snow", "petals", "bubbles", "embers", "stars", "rain", "hearts", "sparkles")
CUSTOM_PATTERNS = ("none", "grid", "stripes", "dots", "waves")
CUSTOM_DENSITIES = ("low", "mid", "high")
_HEX_COLOR = re.compile(r"^#[0-9a-f]{6}$")


def _custom_color(value, fallback):
    value = value.lower() if isinstance(value, str) else ""
    return value if _HEX_COLOR.match(value) else fallback


def normalize_custom_spec(value):
    """커스텀 배경 한 장의 설정 — 색 넷(위 · 아래 · 빛 · 알갱이)과 고르는 것 다섯. 모르는 값은 기본으로."""
    v = value if isinstance(value, dict) else {}
    pick = lambda key, options: v.get(key) if v.get(key) in options else options[0]
    return {
        "top": _custom_color(v.get("top"), "#1b1f4a"),
        "bottom": _custom_color(v.get("bottom"), "#07080f"),
        "glow": _custom_color(v.get("glow"), "#8c9bff"),
        "part": _custom_color(v.get("part"), "#ffffff"),
        "glowAt": pick("glowAt", CUSTOM_GLOWS),
        "shape": pick("shape", CUSTOM_SHAPES),
        "particles": pick("particles", CUSTOM_PARTICLES),
        "pattern": pick("pattern", CUSTOM_PATTERNS),
        "density": v.get("density") if v.get("density") in CUSTOM_DENSITIES else "mid",
    }


def normalize_deco_shop(value):
    v = value if isinstance(value, dict) else {}
    owned = [t for t in (v.get("owned") if isinstance(v.get("owned"), list) else []) if t in PROFILE_SHOP_THEMES]
    customs, seen = [], set()
    for item in v.get("customs") if isinstance(v.get("customs"), list) else []:
        cid = item.get("id") if isinstance(item, dict) else None
        if isinstance(cid, str) and re.fullmatch(r"[0-9a-f]{8}", cid) and cid not in seen:
            seen.add(cid)
            customs.append({"id": cid, **normalize_custom_spec(item)})
        if len(customs) >= PROFILE_CUSTOM_MAX:
            break
    day = v.get("day") if isinstance(v.get("day"), str) and len(v.get("day")) <= 10 else ""
    made = v.get("made") if isinstance(v.get("made"), int) and v.get("made") >= 0 else 0
    return {"owned": list(dict.fromkeys(owned)), "customs": customs, "day": day, "made": made}


# 고른 배경이 이 계정이 쓸 수 있는 것인가 — 기본 열 개(여는 조건은 게임이 본다) · 산 상점 배경 · 만든 커스텀("c:" + id).
def deco_theme_allowed(theme, shop):
    if theme in PROFILE_THEMES:
        return True
    if theme in PROFILE_SHOP_THEMES:
        return theme in shop["owned"]
    return isinstance(theme, str) and theme.startswith("c:") and any(c["id"] == theme[2:] for c in shop["customs"])


def normalize_profile_deco(value, owned_skins=None):
    value = value if isinstance(value, dict) else {}
    theme = value.get("theme")
    showcase = []
    for skin_id in value.get("showcase") if isinstance(value.get("showcase"), list) else []:
        # 가진 스킨만, 같은 것은 한 번 — 저장 때는 그 프로필의 ownedSkins로 본다.
        if _short_id(skin_id) and skin_id not in showcase and (owned_skins is None or skin_id in owned_skins):
            showcase.append(skin_id)
        if len(showcase) >= PROFILE_SHOWCASE_MAX:
            break
    ok_theme = isinstance(theme, str) and (theme in PROFILE_THEMES or theme in PROFILE_SHOP_THEMES or re.fullmatch(r"c:[0-9a-f]{8}", theme))
    return {"theme": theme if ok_theme else "", "showcase": showcase}


# 자기소개 — 한 줄로 편다(줄바꿈 · 제어 문자는 빈칸, 빈칸 여럿은 하나), 앞뒤 빈칸을 떼고 저장 상한(100자, 코드 포인트)까지. 등급별 한도는
# handle_profile_bio가 자른다.
def normalize_bio(value):
    if not isinstance(value, str):
        return ""
    text = "".join(" " if (ch.isspace() or unicodedata.category(ch).startswith("C")) else ch for ch in value)
    return " ".join(text.split())[:PROFILE_BIO_MAX]


# 남에게 보이는 꾸미기(전적 머리) — 테마 · 진열장 · 자기소개.
def public_deco(profile_data):
    data = profile_data if isinstance(profile_data, dict) else {}
    deco = normalize_profile_deco(data.get("profileDeco"))
    shop = normalize_deco_shop(data.get("decoShop"))
    out = {**deco, "bio": normalize_bio(data.get("bio"))}
    if not deco_theme_allowed(deco["theme"], shop):
        out["theme"] = ""
    elif deco["theme"].startswith("c:"):
        # 커스텀이면 보는 사람의 화면이 그릴 수 있게 설정을 같이 싣는다.
        out["custom"] = next(c for c in shop["customs"] if c["id"] == deco["theme"][2:])
    return out


# 시즌 프로 · 엘리트 기록 — 모양만(저장 때는 어차피 season_honors 표로 다시 채운다).
def normalize_season_honors(value):
    out = {}
    for key, honor in (value.items() if isinstance(value, dict) else []):
        if isinstance(key, str) and key.isdigit() and len(key) <= 5 and honor in season_honors.HONORS:
            out[str(int(key))] = honor
    return out


# 보호권 — 한도(최대 3장 · 하루 3번 구매)는 config.js의 EARLY_ACCESS.protect와 같다. 깨진 값은 0으로 되돌린다.
EA_PROTECT_MAX = 3
EA_PROTECT_BUY_PER_DAY = 10  # 저장 모양 상한 — 하루 살 수 있는 수는 멤버십에 따라 3 · 5 · 10(게임이 센다, 0. 설계/26. 멤버십.md)


def normalize_ea_protect(value):
    raw = value if isinstance(value, dict) else {}

    def day(v):
        return v if isinstance(v, str) and len(v) == 10 and v[4] == "-" and v[7] == "-" and v.replace("-", "").isdigit() else ""

    def count(v, top):
        return max(0, min(top, v)) if isinstance(v, int) and not isinstance(v, bool) else 0

    return {
        "count": count(raw.get("count"), EA_PROTECT_MAX),
        "freeDay": day(raw.get("freeDay")),
        "buyDay": day(raw.get("buyDay")),
        "buys": count(raw.get("buys"), EA_PROTECT_BUY_PER_DAY),
    }


# 일일 퀘스트는 로컬 기기 시각이 아니라 한국 표준시(KST) 자정을 기준으로 초기화한다 —
# 기기의 시간대 설정과 무관하게 항상 같은 시각에 초기화되도록 서버가 최종 판단을 맡는다.
def apply_daily_reset(profile):
    if profile["quests"]["date"] != today_kst():
        profile["quests"] = {"date": today_kst(), "progress": {}, "claimed": [], "coinClaimed": False}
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
def normalize_roulette_filter(value):
    """룰렛 결과 고르기 — 아는 이름만 남긴다. 둘 다 비면 원래 확률표 그대로 돈다."""
    value = value if isinstance(value, dict) else {}
    chosen = lambda key, allowed: [k for k in allowed if isinstance(value.get(key), list) and k in value[key]]
    return {
        "slots": chosen("slots", ROULETTE_FILTER_SLOTS),
        "rarities": chosen("rarities", ROULETTE_FILTER_RARITIES),
    }


def normalize_admin_cheats(value):
    """개발자 치트 — 아는 이름만 참/거짓으로 남기고, 스피드 배수는 1 ~ 20으로 자른다."""
    value = value if isinstance(value, dict) else {}
    out = {key: value.get(key) is True for key in ADMIN_CHEATS}
    try:
        mult = float(value.get("speedMult", CHEAT_SPEED_DEFAULT))
    except (TypeError, ValueError):
        mult = CHEAT_SPEED_DEFAULT
    if mult != mult:  # NaN
        mult = CHEAT_SPEED_DEFAULT
    out["speedMult"] = round(max(CHEAT_SPEED_MIN, min(CHEAT_SPEED_MAX, mult)), 2)
    return out


def cheats_active(cheats):
    """켜진 치트가 하나라도 있나 — 안티치트 예외를 걸지 정한다(배수 숫자는 세지 않는다)."""
    return any(cheats.get(key) is True for key in ADMIN_CHEATS)


def normalize_draw_filter(value):
    """스킨 뽑기 결과 고르기 — 아는 등급만 남긴다. 비면 원래 확률표 그대로 뽑는다."""
    value = value if isinstance(value, dict) else {}
    rarities = value.get("rarities")
    return {"rarities": [k for k in DRAW_FILTER_RARITIES if isinstance(rarities, list) and k in rarities]}


# 연승 상한 — 넘으면 이 값으로 끌어당긴다. 관리자 지급이 1000조까지 되므로(WIN_STREAK_GRANT_MAX) 브라우저 숫자가 정확히 세는
# 범위(약 9천조) 끝에 둔다 — 예전엔 100만이라 그 위로 준 연승은 저장 때 잘렸다. 지급 누계(winStreakGrants)도 같은 상한이다.
WIN_STREAK_MAX = 9 * 10 ** 15


def normalize_profile(data):
    if not isinstance(data, dict):
        return None, "잘못된 프로필 형식입니다."
    try:
        level = int(data.get("level", 1))
        exp = float(data.get("exp", 0))
        # 보석·코인은 16자리를 넘으면 문자열로 온다 — 3. 서버/currency.py
        gems = currency.parse_amount(data.get("gems", 0))
        coins = currency.parse_amount(data.get("coins", 0))
        if gems is None or coins is None:
            raise ValueError("gems/coins")
        # 랭크 포인트 — 숫자가 아니면(NaN이 JSON에서 null로 온다) 저장 전체를 거부하지 않고 None으로 두어, 저장하는 쪽
        # (handle_save_profile)이 서버에 있던 값을 지킨다. 예전엔 int(None)에서 저장이 통째로 실패해 그 뒤의 진행이 모두 날아갔다.
        rank_points = ranks.clamp_rank_points(data.get("rankPoints", 0))
        rank_matches_played = int(data.get("rankMatchesPlayed", 0))
        rank_season = max(0, int(data.get("rankSeason", 0) or 0))
        pvp_leave_count = int(data.get("pvpLeaveCount", 0))
        pvp_penalty_until = float(data.get("pvpPenaltyUntil", 0))
        # 신뢰도 — 이 필드가 없는(이 기능 이전) 프로필은 100으로 본다. 0~100 밖으로
        # 벗어난 값은 저장을 거부하지 않고 범위 안으로 끌어당긴다: 표시가 깨지는 것보다
        # 프로필 저장 전체가 실패하는 쪽이 더 나쁘다.
        trust = max(0, min(TRUST_MAX, int(data.get("trust", TRUST_MAX))))
        trust_leave_count = int(data.get("trustLeaveCount", 0))
        trust_clean_streak = int(data.get("trustCleanStreak", 0))
        trust_rev = max(0, int(data.get("trustRev", 0)))
        rank_rev = max(0, int(data.get("rankRev", 0) or 0))
        # 휴면 방지(0. 설계/9. 휴면 방지.md) — 판수·경계는 음수가 될 수 없다.
        dormancy_matches = int(data.get("dormancyMatches", 0))
        dormancy_boundary = int(data.get("dormancyBoundary", 0))
        dormancy_penalty_days = int(data.get("dormancyPenaltyDays", 0))
        dormancy_penalty_lost = int(data.get("dormancyPenaltyLost", 0))
        dormancy_recovery = int(data.get("dormancyRecoveryMatches", 0))
        max_rank_points = ranks.clamp_rank_points(data.get("maxRankPoints", 0)) or 0
        total_kills = int(data.get("totalKills", 0))
        max_kills_in_match = int(data.get("maxKillsInMatch", 0))
        deaths = int(data.get("deaths", 0))
        # 연승 — 음수는 0으로, 최고 연승은 지금 연승보다 작을 수 없다(위 trust처럼 저장 전체를 거부하지 않고 끌어당긴다).
        win_streak = max(0, min(WIN_STREAK_MAX, int(data.get("winStreak", 0) or 0)))
        best_win_streak = max(win_streak, min(WIN_STREAK_MAX, int(data.get("bestWinStreak", 0) or 0)))
        unlocked = data.get("unlockedWeapons", [])
        if not isinstance(unlocked, list) or not all(isinstance(w, str) for w in unlocked):
            raise ValueError("unlockedWeapons")
        quests = data.get("quests")
        if not isinstance(quests, dict):
            raise ValueError("quests")
        date = quests.get("date")
        progress = quests.get("progress", {})
        claimed = quests.get("claimed", [])
        coin_claimed = bool(quests.get("coinClaimed", False))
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
        # {"from": 강등 전 RP, "to": 강등 후 RP} 또는 None. 모양이 어긋나면 그냥 버린다 —
        # 표식 하나 때문에 프로필 저장 전체가 실패하면 안 된다.
        pending_season_reset = data.get("pendingSeasonReset")
        if not (
            pending_season_reset is None
            or (
                isinstance(pending_season_reset, dict)
                and isinstance(pending_season_reset.get("from"), int)
                and isinstance(pending_season_reset.get("to"), int)
            )
        ):
            pending_season_reset = None
        equipped_skins = data.get("equippedSkins", {})
        if not isinstance(equipped_skins, dict) or not all(
            isinstance(k, str) and (v is None or isinstance(v, str)) for k, v in equipped_skins.items()
        ):
            raise ValueError("equippedSkins")
        # 꾸미기 — 스킨과 같이 모양만 본다. 부위는 셋뿐이라 다른 키는 버린다(프로필 저장 전체를 실패시키지는 않는다).
        owned_cosmetics = data.get("ownedCosmetics", [])
        if not isinstance(owned_cosmetics, list) or not all(isinstance(c, str) for c in owned_cosmetics):
            raise ValueError("ownedCosmetics")
        equipped_cosmetics = data.get("equippedCosmetics", {})
        if not isinstance(equipped_cosmetics, dict):
            raise ValueError("equippedCosmetics")
        equipped_cosmetics = {
            k: v for k, v in equipped_cosmetics.items() if k in ("face", "top", "pants") and isinstance(v, str)
        }
        # 루비(패스 로얄을 사는 재화, 0. 설계/13. 패스.md) — 10보석 뽑기로만 생기고 개수가 작아
        # 보석·코인 같은 큰 수 처리(currency.py)는 쓰지 않는다. 음수는 0으로 끌어올린다.
        rubies = max(0, min(1_000_000, int(data.get("rubies", 0) or 0)))
        pass_state = battle_pass.normalize_pass(data.get("pass"))
        draws = max(0, min(10_000_000, int(data.get("draws", 0) or 0)))
        skin_shard_tenths = max(0, min(10_000_000_000, int(data.get("skinShardTenths", 0) or 0)))
        # 클라이언트가 보낸 로얄 소유 값 — handle_save_profile이 DB 값으로 다시 덮는다(위 default_profile).
        pass_royal_month = data.get("passRoyalMonth") if isinstance(data.get("passRoyalMonth"), str) else ""
        pass_ultimate_month = data.get("passUltimateMonth") if isinstance(data.get("passUltimateMonth"), str) else ""
        pass_token_grants = max(0, min(PASS_TOKEN_GRANT_LIMIT, int(data.get("passTokenGrants", 0) or 0)))
        pass_token_grants_applied = max(0, min(PASS_TOKEN_GRANT_LIMIT, int(data.get("passTokenGrantsApplied", 0) or 0)))
        draw_grants = max(0, min(PASS_TOKEN_GRANT_LIMIT, int(data.get("drawGrants", 0) or 0)))
        draw_grants_applied = max(0, min(PASS_TOKEN_GRANT_LIMIT, int(data.get("drawGrantsApplied", 0) or 0)))
        win_streak_grants = max(0, min(WIN_STREAK_MAX, int(data.get("winStreakGrants", 0) or 0)))
        win_streak_grants_applied = max(0, min(WIN_STREAK_MAX, int(data.get("winStreakGrantsApplied", 0) or 0)))
        level_grants = max(0, min(LEVEL_GRANT_LIMIT, int(data.get("levelGrants", 0) or 0)))
        level_grants_applied = max(0, min(LEVEL_GRANT_LIMIT, int(data.get("levelGrantsApplied", 0) or 0)))
        level_takes = max(0, min(LEVEL_GRANT_LIMIT, int(data.get("levelTakes", 0) or 0)))
        level_takes_applied = max(0, min(LEVEL_GRANT_LIMIT, int(data.get("levelTakesApplied", 0) or 0)))
        wallet_grants = {}
        for key in ("gemGrants", "gemGrantsApplied", "gemTakes", "gemTakesApplied", "coinGrants", "coinGrantsApplied"):
            amount = currency.parse_amount(data.get(key, 0) or 0)
            if amount is None:
                raise ValueError(key)
            wallet_grants[key] = currency.clamp(amount)
    except (TypeError, ValueError, AttributeError):
        return None, "잘못된 프로필 형식입니다."
    if (
        level < 1 or gems < 0 or coins < 0 or exp < 0
        or rank_matches_played < 0 or pvp_leave_count < 0 or pvp_penalty_until < 0
        or max_rank_points < 0 or total_kills < 0 or max_kills_in_match < 0 or deaths < 0
        or trust_leave_count < 0 or trust_clean_streak < 0
        or dormancy_matches < 0 or dormancy_boundary < 0 or dormancy_penalty_days < 0
        or dormancy_penalty_lost < 0 or dormancy_recovery < 0
    ):
        return None, "잘못된 프로필 값입니다."
    return {
        "level": level,
        "exp": exp,
        "gems": currency.clamp(gems),
        "coins": currency.clamp(coins),
        "rankPoints": rank_points,
        "rankMatchesPlayed": rank_matches_played,
        "rankSeason": rank_season,
        "pvpLeaveCount": pvp_leave_count,
        "pvpPenaltyUntil": pvp_penalty_until,
        "trust": trust,
        "trustLeaveCount": trust_leave_count,
        "trustCleanStreak": trust_clean_streak,
        "trustRev": trust_rev,
        "rankRev": rank_rev,
        "dormancyMatches": dormancy_matches,
        "dormancyBoundary": dormancy_boundary,
        "dormancyPenaltyDays": dormancy_penalty_days,
        "dormancyPenaltyLost": dormancy_penalty_lost,
        "dormancyRecoveryMatches": dormancy_recovery,
        "maxRankPoints": max_rank_points,
        "totalKills": total_kills,
        "maxKillsInMatch": max_kills_in_match,
        "deaths": deaths,
        "winStreak": win_streak,
        "bestWinStreak": best_win_streak,
        "unlockedWeapons": unlocked,
        "quests": {"date": date, "progress": progress, "claimed": claimed, "coinClaimed": coin_claimed},
        "weaponQuests": {
            "cycleStart": wq_cycle_start,
            "weapons": wq_weapons,
            "progress": wq_progress,
            "claimed": wq_claimed,
        },
        "ownedSkins": owned_skins,
        "equippedSkins": equipped_skins,
        "ownedCosmetics": owned_cosmetics,
        "equippedCosmetics": equipped_cosmetics,
        "eaForge": normalize_ea_forge(data.get("eaForge")),
        "eaProtect": normalize_ea_protect(data.get("eaProtect")),
        # 시즌 종료 강등 표식(season.py가 남기고, 모션을 띄운 클라이언트가 지운다).
        # 이 정규화는 화이트리스트라 여기 적지 않으면 다음 저장 때 조용히 사라진다.
        "pendingSeasonReset": pending_season_reset,
        "rubies": rubies,
        "pass": pass_state,
        "passRoyalMonth": pass_royal_month[:7],
        "passUltimateMonth": pass_ultimate_month[:7],
        "passTokenGrants": pass_token_grants,
        "passTokenGrantsApplied": pass_token_grants_applied,
        "drawGrants": draw_grants,
        "drawGrantsApplied": draw_grants_applied,
        "winStreakGrants": win_streak_grants,
        "winStreakGrantsApplied": win_streak_grants_applied,
        "levelGrants": level_grants,
        "levelGrantsApplied": level_grants_applied,
        "levelTakes": level_takes,
        "levelTakesApplied": level_takes_applied,
        **wallet_grants,
        "draws": draws,
        "skinShardTenths": skin_shard_tenths,
        "weaponProgress": normalize_weapon_progress(data.get("weaponProgress")),
        "dailyShop": normalize_daily_shop(data.get("dailyShop")),
        "wishlist": normalize_wishlist(data.get("wishlist")),
        "achievements": normalize_achievements(data.get("achievements")),
        "title": normalize_title(data.get("title")),
        "seasonHonors": normalize_season_honors(data.get("seasonHonors")),
        "frame": normalize_frame(data.get("frame")),
        "historyPrivacy": normalize_history_privacy(data.get("historyPrivacy")),
        "profileDeco": normalize_profile_deco(data.get("profileDeco"), owned_skins),
        "bio": "",  # 자기소개는 저장 때 서버에 있던 값을 그대로 둔다(handle_save_profile)
        "decoShop": normalize_deco_shop(None),  # 산 배경 · 만든 배경도 서버 값 그대로(handle_save_profile)
        "membership": membership.normalize(None),  # 멤버십도 서버 값 그대로(handle_save_profile)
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
              created_at TEXT NOT NULL,
              -- 관리자가 시험용으로 만든 봇 계정이면 1 (3. 서버/bots.py). "봇 모두 제거"가
              -- 이 표식만 보고 지운다 — 아이디 패턴으로 추측하면 bot_* 로 가입한 실제
              -- 유저까지 지워진다.
              is_bot INTEGER NOT NULL DEFAULT 0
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
              created_at TEXT NOT NULL,
              kind TEXT NOT NULL DEFAULT 'gems',
              weapon_id TEXT,
              -- kind='bundle'(관리자가 만든 판매 상품) 주문이 가리키는 상품
              bundle_id TEXT
            );
            CREATE TABLE IF NOT EXISTS polls (
              poll_id TEXT PRIMARY KEY,
              question TEXT NOT NULL,
              options TEXT NOT NULL,
              created_by TEXT NOT NULL,
              created_at TEXT NOT NULL,
              closed INTEGER NOT NULL DEFAULT 0,
              closed_at TEXT
            );
            CREATE TABLE IF NOT EXISTS poll_votes (
              poll_id TEXT NOT NULL,
              username TEXT NOT NULL,
              option_index INTEGER NOT NULL,
              device_id TEXT,
              ip TEXT,
              created_at TEXT NOT NULL,
              PRIMARY KEY (poll_id, username)
            );
            CREATE TABLE IF NOT EXISTS announcements (
              id INTEGER PRIMARY KEY AUTOINCREMENT,
              message TEXT NOT NULL,
              created_at TEXT NOT NULL,
              created_by TEXT NOT NULL,
              active INTEGER NOT NULL DEFAULT 1
            );
            CREATE TABLE IF NOT EXISTS bans (
              username TEXT PRIMARY KEY,
              until_ms REAL NOT NULL,
              reason TEXT,
              banned_by TEXT NOT NULL,
              created_at TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS hourly_stats (
              hour_key TEXT PRIMARY KEY,
              sample_sum INTEGER NOT NULL DEFAULT 0,
              sample_count INTEGER NOT NULL DEFAULT 0
            );
            -- 무기별 사용 기록(관리자 페이지 "총" 탭, 사용자 요청). 라운드가 끝날 때마다
            -- 클라이언트가 그 라운드에서 무기별로 입힌 피해와 들고 있던 시간을 보고하고,
            -- 여기에 시간 단위로 누적한다. hourly_stats와 같은 "시간 버킷" 방식이라
            -- 24시간/3일/7일/1달 같은 구간 합계를 hour_key 문자열 비교로 구할 수 있다
            -- (형식이 0으로 채워져 있어 사전식 비교가 곧 시간순 비교다).
            CREATE TABLE IF NOT EXISTS weapon_stats (
              hour_key TEXT NOT NULL,
              weapon_id TEXT NOT NULL,
              damage REAL NOT NULL DEFAULT 0,
              held_ms INTEGER NOT NULL DEFAULT 0,
              rounds INTEGER NOT NULL DEFAULT 0,
              PRIMARY KEY (hour_key, weapon_id)
            );
            -- 관리자가 만드는 판매 상품(묶음 상품, 사용자 요청) — 무기·보석·코인을 묶어
            -- 현금 또는 보석으로 판다. 자세한 규칙은 3. 서버/bundles.py 참고.
            -- weapons는 무기 id JSON 배열, starts/ends_at_ms가 NULL이면 각각 "지금부터"·
            -- "무기한", purchase_limit 0은 1인당 무제한 구매다. removed는 내린 상품 —
            -- 행을 지우지 않는 이유는 이미 팔린 주문이 가리키는 대상이 사라지면 과거
            -- 결제를 설명할 수 없게 되기 때문이다.
            CREATE TABLE IF NOT EXISTS bundles (
              bundle_id TEXT PRIMARY KEY,
              name TEXT NOT NULL,
              currency TEXT NOT NULL,
              price INTEGER NOT NULL,
              weapons TEXT NOT NULL,
              gems INTEGER NOT NULL DEFAULT 0,
              coins INTEGER NOT NULL DEFAULT 0,
              starts_at_ms REAL,
              ends_at_ms REAL,
              purchase_limit INTEGER NOT NULL DEFAULT 1,
              created_by TEXT NOT NULL,
              created_at TEXT NOT NULL,
              removed INTEGER NOT NULL DEFAULT 0
            );
            -- 계정별 상품 구매 횟수 — "한 번 구매하면 끝" 상품의 한도를 서버가 센다
            -- (클라이언트가 세면 새로고침·다른 기기로 얼마든지 다시 살 수 있다).
            CREATE TABLE IF NOT EXISTS bundle_purchases (
              bundle_id TEXT NOT NULL,
              username TEXT NOT NULL,
              count INTEGER NOT NULL DEFAULT 0,
              last_at TEXT NOT NULL,
              PRIMARY KEY (bundle_id, username)
            );
            """
        )
        conn.commit()
        # 이미 만들어져 있던(얼리액세스 이전) orders 테이블에는 위 컬럼이 없을 수 있다 —
        # CREATE TABLE IF NOT EXISTS는 기존 테이블에 컬럼을 더해 주지 않으므로 직접 검사해
        # 없을 때만 추가한다.
        existing_cols = {row[1] for row in conn.execute("PRAGMA table_info(orders)")}
        if "kind" not in existing_cols:
            conn.execute("ALTER TABLE orders ADD COLUMN kind TEXT NOT NULL DEFAULT 'gems'")
        if "weapon_id" not in existing_cols:
            conn.execute("ALTER TABLE orders ADD COLUMN weapon_id TEXT")
        # 판매 상품(bundles.py) 현금 결제가 생기기 전 orders에는 이 컬럼이 없다.
        if "bundle_id" not in existing_cols:
            conn.execute("ALTER TABLE orders ADD COLUMN bundle_id TEXT")
        # 봇 계정 표식이 생기기 전 accounts에는 이 컬럼이 없다.
        account_cols = {row[1] for row in conn.execute("PRAGMA table_info(accounts)")}
        if "is_bot" not in account_cols:
            conn.execute("ALTER TABLE accounts ADD COLUMN is_bot INTEGER NOT NULL DEFAULT 0")
        conn.commit()
    finally:
        conn.close()



def account_created_at(username):
    """계정을 만든 시각(ISO 문자열) — 랭크전 참가 조건(계정 생성 3일, 0. 설계/4. 랭크 시스템.md)을 화면에 보여 주는 데 쓴다.
    판정은 서버가 큐에 들어올 때 다시 한다(match.py의 _ranked_entry_error)."""
    conn = get_db()
    try:
        row = conn.execute("SELECT created_at FROM accounts WHERE username = ?", (username,)).fetchone()
    finally:
        conn.close()
    return row["created_at"] if row else None

# ── 정적 파일 전송 최적화(성능 최적화 — "이제 성능 최적화 좀 해줘") ────────────────────────────────────────────────
# 예전에는 모든 응답에 "no-store"를 붙이고 압축 없이 보냈다 — 들어올 때마다 게임 파일 약 8MB를 처음부터 다시 받았다. 이제는:
#   1. 압축(gzip) — JS · CSS · HTML · JSON 같은 글자 파일을 압축해 보낸다(약 1/4 크기). 압축한 결과는 파일이 바뀔 때까지 메모리에
#      두고 다시 쓴다(한 번 압축하면 끝).
#   2. 조건부 캐시(ETag + 304) — "no-cache": 브라우저가 가진 사본을 쓰기 전에 **매번** 바뀌었는지 묻는다. 안 바뀌었으면 304(본문
#      없음)로 답한다. 새 코드가 바로 보이게 하려던 예전 의도(스프레이 추가 때 옛 JS가 남던 문제)는 그대로 지킨다 — 파일이 바뀌면
#      ETag가 달라져 새로 받는다.
#   3. 예전 버전 보여 주기(버전 공개 예약 · 타임립스)는 파일마다 git show를 실행했다 — 같은 커밋의 같은 파일은 다시 실행하지 않고
#      메모리에 둔다(커밋의 내용은 바뀌지 않는다).
COMPRESSIBLE_TYPES = ("text/", "application/javascript", "application/json", "image/svg+xml", "application/xml")
GZIP_MIN_BYTES = 1024
STATIC_CACHE_MAX_ENTRIES = 600
_static_cache = {}  # 캐시 열쇠 → (원본 bytes, 압축 bytes 또는 None)
_static_cache_lock = threading.Lock()
_GIT_MISSING = object()  # 그 커밋에 없던 파일


def _cache_get(key):
    with _static_cache_lock:
        return _static_cache.get(key)


def _cache_put(key, value):
    with _static_cache_lock:
        if len(_static_cache) >= STATIC_CACHE_MAX_ENTRIES:
            # 가장 오래 넣은 것부터 버린다(dict는 넣은 순서를 지킨다) — 파일이 자주 바뀌는 개발 중에도 메모리가 늘지만은 않게.
            for old in list(_static_cache)[: STATIC_CACHE_MAX_ENTRIES // 4]:
                _static_cache.pop(old, None)
        _static_cache[key] = value


def _compressible(content_type):
    return any(content_type.startswith(t) for t in COMPRESSIBLE_TYPES)


def _gzip_bytes(raw):
    return gzip.compress(raw, compresslevel=6, mtime=0)


def _maintenance_public():
    """게임에 보여 줄 점검 예고 — {leftMs: 남은 시간, message} 또는 None(누가 켰는지는 빼고). 끝나는 시각 대신 남은 시간을 준다 —
    플레이어 컴퓨터의 시계가 서버와 어긋나 있어도 남은 시간 표시가 맞게."""
    state = admin.maintenance_state()
    if not state:
        return None
    return {"leftMs": max(0, int(state["deadline"] - time.time() * 1000)), "message": state["message"]}


def _schedule_public():
    """게임 메뉴의 "점검 예정" — {startsInMs, durationMs, message}. 이미 시작했으면 None(그때는 점검 화면이 뜬다)."""
    sched = admin.schedule_state()
    if not sched or sched.get("started"):
        return None
    now = time.time() * 1000
    return {"startsInMs": max(0, int(sched["startAt"] - now)), "durationMs": int(sched["endAt"] - sched["startAt"]),
            "message": sched.get("message", "")}


def reject_json_constant(name):
    """json.loads의 parse_constant — NaN · Infinity를 받지 않는다. 표준 JSON이 아니고 브라우저의 JSON.stringify는 만들지 않는데, 파이썬은
    기본으로 받아들인다. 예전엔 프로필 저장의 숫자 칸(레벨 · 신뢰도 · 처치 수 등 32곳)에 Infinity를 넣으면 int()에서 터져 요청이 응답 없이
    끊겼다."""
    raise ValueError(f"JSON에 {name}은 쓸 수 없습니다")


def _git_show_cached(commit, rel_path):
    """그 커밋의 파일 내용(bytes) — 없던 파일이면 _GIT_MISSING, git이 실패하면 None. 커밋 해시(40자)일 때만 메모리에 둔다."""
    cacheable = isinstance(commit, str) and len(commit) == 40 and all(c in "0123456789abcdef" for c in commit)
    key = ("git", commit, rel_path)
    if cacheable:
        hit = _cache_get(key)
        if hit is not None:
            return hit[0]
    try:
        result = subprocess.run(
            ["git", "show", f"{commit}:1. 게임/{rel_path}"],
            cwd=REPO_ROOT, capture_output=True, timeout=5,
        )
    except (OSError, subprocess.SubprocessError):
        return None
    value = result.stdout if result.returncode == 0 else _GIT_MISSING
    if cacheable:
        _cache_put(key, (value, None))
    return value


class DuelsHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(STATIC_ROOT), **kwargs)

    # 개발 서버라 파일을 수시로 고친다 — 브라우저가 예전 index.html/JS를 캐시해
    # 새 코드가 반영 안 된 것처럼 보이는 문제(스프레이 무기 추가 때 실제로 겪었다)를
    # 막기 위해 캐시 헤더를 붙인다. API 응답은 저장 자체를 막고(no-store), 정적 파일은 저장은 하되 쓸 때마다 바뀌었는지
    # 묻게 한다(no-cache + ETag — send_static_bytes). 어느 쪽이든 새 코드는 바로 보인다.
    _cache_policy = None

    # HTTP/1.1로 답한다 — 브라우저(Chrome)는 HTTP/1.0 응답의 ETag로는 다시 묻지 않아(사본을 쓰지 않고 통째로 다시 받는다) 위 조건부
    # 캐시가 듣지 않았다. 다만 **연결은 예전처럼 요청마다 닫는다**(Connection: close) — 연결을 이어 쓰면 본문을 다 읽지 않고 답하는
    # 경로(일시정지 503 · 너무 큰 요청 413 등)의 남은 본문이 다음 요청으로 읽혀 꼬인다. 웹소켓 핸드셰이크(101)에는 붙이지 않는다.
    protocol_version = "HTTP/1.1"
    _status = None
    _connection_sent = False

    def send_response(self, code, message=None):
        self._status = code
        self._connection_sent = False
        super().send_response(code, message)

    def send_header(self, keyword, value):
        if keyword.lower() == "connection":
            self._connection_sent = True
        super().send_header(keyword, value)

    def end_headers(self):
        policy, self._cache_policy = self._cache_policy, None
        if policy == "revalidate":
            self.send_header("Cache-Control", "no-cache")
        else:
            self.send_header("Cache-Control", "no-store, no-cache, must-revalidate")
            self.send_header("Pragma", "no-cache")
        if self._status != 101 and not self._connection_sent:
            self.send_header("Connection", "close")
        self.close_connection = True
        super().end_headers()

    def accepts_gzip(self):
        return "gzip" in (self.headers.get("Accept-Encoding") or "").lower()

    # 정적 파일 한 개를 보낸다 — 브라우저가 가진 사본과 ETag가 같으면 304(본문 없음), 아니면 (압축할 수 있으면 압축해) 200.
    # cache_key가 같으면 압축한 결과를 다시 쓴다(파일이 바뀌면 열쇠가 달라진다).
    def send_static_bytes(self, raw, content_type, etag, cache_key):
        # Vary에 Cookie는 넣지 않는다 — 첫 방문 뒤에 기기 쿠키가 생기면 브라우저가 사본을 "다른 요청의 것"으로 보고 묻지도 않고 다시
        # 받는다. 관리자 쿠키로 다른 버전을 보내는 경우(버전 공개 예약 · 타임립스)는 ETag가 버전마다 달라 매번 묻는 것으로 충분하다.
        vary = "Accept-Encoding"
        if_none_match = self.headers.get("If-None-Match") or ""
        if etag in [tag.strip() for tag in if_none_match.split(",")]:
            self.send_response(304)
            self.send_header("ETag", etag)
            self.send_header("Vary", vary)
            self._cache_policy = "revalidate"
            self.end_headers()
            return
        body, encoding = raw, None
        if len(raw) >= GZIP_MIN_BYTES and _compressible(content_type) and self.accepts_gzip():
            hit = _cache_get(cache_key)
            gz = hit[1] if hit and hit[1] is not None else None
            if gz is None:
                gz = _gzip_bytes(raw)
                _cache_put(cache_key, (raw, gz))
            if len(gz) < len(raw):
                body, encoding = gz, "gzip"
        self.send_response(200)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(body)))
        if encoding:
            self.send_header("Content-Encoding", encoding)
        self.send_header("ETag", etag)
        self.send_header("Vary", vary)
        self._cache_policy = "revalidate"
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(body)

    # 디스크의 게임 파일(1. 게임/) — 이 처리기가 보낼 수 없는 경우(폴더 목록 · 없는 파일 · 폴더 주소의 / 보정)는 예전 그대로
    # SimpleHTTPRequestHandler에 맡긴다.
    def serve_static(self):
        fs_path = self.translate_path(self.path)
        if os.path.isdir(fs_path):
            if not self.path.split("?", 1)[0].split("#", 1)[0].endswith("/"):
                return super().do_GET()
            index = os.path.join(fs_path, "index.html")
            if not os.path.isfile(index):
                return super().do_GET()
            fs_path = index
        try:
            st = os.stat(fs_path)
        except OSError:
            return super().do_GET()
        if not os.path.isfile(fs_path):
            return super().do_GET()
        key = ("disk", fs_path, st.st_mtime_ns, st.st_size)
        hit = _cache_get(key)
        if hit is not None:
            raw = hit[0]
        else:
            try:
                with open(fs_path, "rb") as f:
                    raw = f.read()
            except OSError:
                return super().do_GET()
            _cache_put(key, (raw, None))
        etag = f'"{st.st_mtime_ns:x}-{st.st_size:x}"'
        self.send_static_bytes(raw, self.guess_type(fs_path), etag, key)

    # 접속한 쪽의 주소. 프록시 뒤(TRUST_PROXY)면 프록시가 X-Forwarded-For 맨 끝에 붙인 주소다 —
    # 맨 앞은 브라우저가 마음대로 적어 보낼 수 있어 믿지 않는다.
    def client_ip(self):
        if TRUST_PROXY:
            last = self.headers.get("X-Forwarded-For", "").split(",")[-1].strip()
            if last:
                return last
        return self.client_address[0]

    # 요청 로그(log_message)에도 실제 접속 주소가 찍히게 한다.
    def address_string(self):
        return self.client_ip()

    # ── 공통 유틸 ──────────────────────────────────────────
    # extra_headers는 [(key, value), ...] 목록이다 — dict가 아닌 이유는 쿠키를 한 번에
    # 두 개(관리자 쿠키 + 기기 쿠키) 심어야 할 때 "Set-Cookie" 헤더가 두 번 나와야 하는데,
    # dict는 같은 key를 두 번 못 담기 때문이다.
    def send_json(self, status, payload, extra_headers=None):
        # 16자리를 넘는 정수(보석·코인)는 문자열로 — 브라우저가 끝자리를 잃지 않게(currency.py)
        body = json.dumps(currency.js_safe(payload), ensure_ascii=False).encode("utf-8")
        # 큰 응답(리더보드 · 전적 등)은 압축한다 — 작은 응답은 압축해도 얻는 게 없다.
        encoding = None
        if len(body) >= 4096 and self.accepts_gzip():
            body, encoding = _gzip_bytes(body), "gzip"
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        if encoding:
            self.send_header("Content-Encoding", encoding)
            self.send_header("Vary", "Accept-Encoding")
        for key, value in (extra_headers or []):
            self.send_header(key, value)
        self.end_headers()
        self.wfile.write(body)

    # 관리자 계정으로 로그인/회원가입하면 쿠키를 심고, 로그아웃하면 지운다 — 정적 파일
    # 요청(아래 serve_holdback_file_if_needed)은 이 쿠키만으로 관리자 여부를 판단한다.
    # 이 프로젝트의 다른 관리자 전용 처리와 같은 클라이언트 신뢰 모델이라 서명 없이 값만
    # 본다(2. 개발/3. 서버 기술 선택.md "신뢰 모델").
    def admin_cookie_header(self, on):
        return [("Set-Cookie", f"{ADMIN_COOKIE}=1; Path=/; Max-Age=31536000" if on
                 else f"{ADMIN_COOKIE}=; Path=/; Max-Age=0")]

    def is_admin_request(self):
        raw = self.headers.get("Cookie")
        if not raw:
            return False
        jar = http.cookies.SimpleCookie()
        jar.load(raw)
        morsel = jar.get(ADMIN_COOKIE)
        return morsel is not None and morsel.value == "1"

    # 기기 쿠키(duels_device)를 읽고, 없으면 새로 만든다 — 계정과 무관하게 이 브라우저에
    # 계속 남아서, 같은 기기로 여러 계정을 오가며 투표하는 부계정 악용을 잡아내는 데
    # 쓴다(polls.py "부계정 악용 방지" 참고). (device_id, 응답에 붙일 헤더 목록)을 돌려준다
    # — 이미 있으면 헤더 목록은 빈 리스트다(다시 심을 필요가 없다).
    def device_id_and_headers(self):
        raw = self.headers.get("Cookie")
        if raw:
            jar = http.cookies.SimpleCookie()
            jar.load(raw)
            morsel = jar.get(DEVICE_COOKIE)
            if morsel and morsel.value:
                return morsel.value, []
        device_id = secrets.token_hex(16)
        return device_id, [("Set-Cookie", f"{DEVICE_COOKIE}={device_id}; Path=/; Max-Age=31536000")]

    # 관리자가 아니면 commit_to_serve()가 골라 준 단계의 커밋을 git show로 그대로 돌려준다
    # (""면 그 단계가 이미 디스크 그대로이므로 서빙하지 않고 기본 정적 파일 처리로 넘긴다).
    # 그 커밋에 없던 파일(이번에 새로 생긴 파일)은 "아직 존재하면 안 되는 파일"이니 404.
    # True를 돌려주면 이미 응답을 다 보낸 것이니 호출부는 더 이상 아무것도 하면 안 된다.
    def serve_holdback_file_if_needed(self):
        if self.is_admin_request():
            return False
        commit = commit_to_serve(read_release_state())
        if not commit:  # None(지연 자체가 없음) 또는 ""(가장 최근 단계가 이미 디스크 그대로)
            return False
        url_path = self.path.split("?", 1)[0].split("#", 1)[0]
        if url_path == "/":
            url_path = "/index.html"
        rel_path = url_path.lstrip("/")
        content = _git_show_cached(commit, rel_path)
        if content is None:
            return False
        if content is _GIT_MISSING:
            # send_error의 메시지는 HTTP 상태줄에 그대로 들어가는데, 상태줄은 latin-1로만
            # 인코딩되므로 한글을 넣으면 그 자리에서 UnicodeEncodeError가 난다(favicon.ico
            # 요청으로 실제로 겪었다) — ASCII 메시지만 쓴다.
            self.send_error(404, "Not found in previous version")
            return True
        content_type = self.guess_type(rel_path)  # 문자열 하나를 돌려준다(튜플 아님)
        etag = f'"git-{commit[:12]}-{hashlib.sha1(rel_path.encode()).hexdigest()[:10]}"'
        self.send_static_bytes(content, content_type, etag, ("git", commit, rel_path))
        return True

    # 타임립스(사용자 요청) — 관리자가 time_travel_state.json에 과거 버전을 지정해 뒀으면
    # 그 커밋의 파일을 그대로 돌려준다. 관리자 본인에게만 적용된다(is_admin_request()) —
    # 위 serve_holdback_file_if_needed와 반대로, 관리자가 "아니면" 바로 포기한다. 그 버전에
    # 없던 파일은 404, git 실행 자체가 실패하면(거의 없겠지만) 기본 정적 파일 처리로
    # 넘긴다. True를 돌려주면 이미 응답을 다 보낸 것이다.
    def serve_time_travel_file_if_needed(self):
        if not self.is_admin_request():
            return False
        commit = read_time_travel_commit()
        if not commit:
            return False
        url_path = self.path.split("?", 1)[0].split("#", 1)[0]
        if url_path == "/":
            url_path = "/index.html"
        rel_path = url_path.lstrip("/")
        content = _git_show_cached(commit, rel_path)
        if content is None:
            return False
        if content is _GIT_MISSING:
            self.send_error(404, "Not found in that version")
            return True
        content_type = self.guess_type(rel_path)
        etag = f'"git-{commit[:12]}-{hashlib.sha1(rel_path.encode()).hexdigest()[:10]}"'
        self.send_static_bytes(content, content_type, etag, ("git", commit, rel_path))
        return True

    def read_json_body(self, max_bytes=MAX_BODY_BYTES):
        length = int(self.headers.get("Content-Length", 0) or 0)
        if length <= 0:
            self.send_json(400, {"error": "요청 본문이 비어 있습니다."})
            return None
        if length > max_bytes:
            self.send_json(413, {"error": "요청이 너무 큽니다."})
            return None
        raw = self.rfile.read(length)
        try:
            data = json.loads(raw.decode("utf-8"), parse_constant=reject_json_constant)
        except ValueError:  # UnicodeDecodeError · JSONDecodeError · NaN/Infinity 모두 ValueError다
            self.send_json(400, {"error": "JSON 형식이 아닙니다."})
            return None
        # 모든 API의 본문은 JSON 객체다 — 배열 · 문자열 · 숫자가 오면 처리기가 data.get(...)에서 죽어 응답 없이 연결이 끊겼다
        # (밸런스 패치 · 안티치트 초기화에서 실제로 겪었다). 여기서 한 번에 거른다.
        if not isinstance(data, dict):
            self.send_json(400, {"error": "JSON 객체가 아닙니다."})
            return None
        return data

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
        username = row["username"]
        # 이미 로그인된 상태에서 관리자가 차단해도 다음 요청부터는 막혀야 한다 — 로그인
        # 시점만 검사하면 차단 전에 받아 둔 토큰으로 기간 내내 계속 쓸 수 있다. 세션도
        # 같이 지워서 이 토큰으로는 다시 못 들어오게 한다(사용자 요청 — "플레이어를
        # 원하는 기간동안 차단할수 있는 기능").
        ban = admin.active_ban(username)
        if ban:
            conn = get_db()
            try:
                conn.execute("DELETE FROM sessions WHERE token = ?", (token,))
                conn.commit()
            finally:
                conn.close()
            self.send_json(401, {"error": ban_message(ban)})
            return None
        return username

    # require_auth()로 로그인을 먼저 확인한 뒤, 그 계정이 관리자(ADMIN_USERNAME)인지 다시
    # 검사한다 — 관리자 페이지(/admin)의 모든 /api/admin/* 요청이 이걸로 권한을 확인한다.
    # 실패하면 직접 응답을 보내고 None을 돌려주므로, 호출 쪽은 None이면 그냥 return한다.
    def require_admin(self):
        username = self.require_auth()
        if username is None:
            return None
        if username != ADMIN_USERNAME:
            self.send_json(403, {"error": "관리자만 접근할 수 있습니다."})
            return None
        return username

    # 관리자 페이지 정적 파일 — ADMIN_ROOT(STATIC_ROOT 밖)에서 직접 읽어서 보낸다.
    # SimpleHTTPRequestHandler의 디렉터리 서빙을 재사용하지 않는 이유는 그게 STATIC_ROOT
    # 하나에 고정돼 있어서다(생성자의 directory=STATIC_ROOT 참고). 경로 순회(..)는 막는다.
    def serve_admin_static(self):
        rel = self.path.split("?", 1)[0].split("#", 1)[0][len("/admin"):].lstrip("/")
        if rel == "":
            rel = "index.html"
        if ".." in rel.split("/"):
            self.send_error(400, "Bad path")
            return
        try:
            body = (ADMIN_ROOT / rel).read_bytes()
        except OSError:
            self.send_error(404, "Not found")
            return
        content_type = self.guess_type(rel)
        self.send_response(200)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    # Authorization 헤더의 토큰이 관리자(wkjwjn) 세션인지만 조용히 확인한다 — require_auth()와
    # 달리 없거나 틀려도 에러를 보내지 않고 그냥 False를 돌려준다. 로그인 여부와 무관하게
    # 항상 응답해야 하는 /api/server-status와, 일시정지 예외를 판단하는 pause_blocked()가
    # 공통으로 쓴다.
    def _is_admin_session(self):
        token = self.bearer_token()
        if not token:
            return False
        conn = get_db()
        try:
            row = conn.execute("SELECT username FROM sessions WHERE token = ?", (token,)).fetchone()
        finally:
            conn.close()
        return bool(row and row["username"] == ADMIN_USERNAME)

    # 서버가 일시정지 중이면 /api/* 요청을 대부분 막는다 — "모든 접속자의 일괄 접속
    # 차단"(사용자 요청)을 새 요청 쪽에서 구현하는 부분이다. 다만 관리자(wkjwjn) 본인의
    # 요청은 예외로 통과시킨다(사용자 요청 — "관리자 계정인 wkjwjn만 서버 일시정지를
    # 해도 할수 있게") — 그래야 서버를 멈춘 채로도 관리자가 평소처럼 게임을 쓸 수 있다.
    # 이미 연결된 웹소켓은 여기가 아니라 match.broadcast_pause()/match.handle()이 따로
    # 처리한다(handle_admin_pause 참고). True를 돌려주면 이미 503 응답을 보낸 것이니
    # 호출부는 더 이상 아무것도 하면 안 된다.
    def pause_blocked(self):
        path = self.path.split("?", 1)[0]
        if not path.startswith("/api/"):
            return False
        if path in PAUSE_BYPASS_PATHS or path.startswith("/api/admin/"):
            return False
        if not admin.is_paused():
            return False
        if self._is_admin_session():
            return False
        self.send_json(503, {"error": "SERVER_PAUSED", "message": admin.pause_state().get("message", "")})
        return True

    # ── 라우팅 ────────────────────────────────────────────
    def do_GET(self):
        if self.path == "/admin" or self.path.startswith("/admin/"):
            self.serve_admin_static()
        elif self.pause_blocked():
            pass  # 이미 503을 보냈다
        elif self.path.startswith("/api/"):
            self.handle_api_get()
        elif self.path.startswith("/ws"):
            match.handle(self)
        elif self.serve_time_travel_file_if_needed():
            pass  # 관리자가 타임립스로 지정한 옛 버전 파일을 보냈다
        elif self.serve_holdback_file_if_needed():
            pass  # 예전 버전 파일을 이미 응답으로 보냈다
        else:
            self.serve_static()

    def do_POST(self):
        if self.pause_blocked():
            return
        vote_match = POLL_VOTE_RE.match(self.path)
        close_match = POLL_CLOSE_RE.match(self.path)
        if self.path == "/api/signup":
            self.handle_signup()
        elif self.path == "/api/login":
            self.handle_login()
        elif self.path == "/api/login/2fa/send":
            self.handle_login_2fa_send()
        elif self.path == "/api/login/2fa/verify":
            self.handle_login_2fa_verify()
        elif self.path == "/api/profile/bio":
            self.handle_profile_bio()
        elif self.path == "/api/profile/theme/buy":
            self.handle_profile_theme_buy()
        elif self.path == "/api/profile/theme/custom":
            self.handle_profile_theme_custom()
        elif self.path == "/api/profile/theme/custom/delete":
            self.handle_profile_theme_custom_delete()
        elif self.path == "/api/account/2fa/send":
            self.handle_account_2fa_send()
        elif self.path == "/api/account/2fa/enable":
            self.handle_account_2fa_enable()
        elif self.path == "/api/account/2fa/disable":
            self.handle_account_2fa_disable()
        elif self.path == "/api/logout":
            self.handle_logout()
        elif self.path == "/api/heartbeat":
            self.handle_heartbeat()
        elif self.path == "/api/notices/read":
            self.handle_notices_read()
        elif self.path == "/api/club-tags":
            self.handle_club_tags()
        elif self.path == "/api/account/password":
            self.handle_account_password()
        elif self.path == "/api/account/rename":
            self.handle_account_rename()
        elif self.path == "/api/presence/claim":
            self.handle_presence_claim()
        elif self.path == "/api/presence/leave":
            self.handle_presence_leave()
        elif self.path == "/api/charge/create-order":
            self.handle_charge_create_order()
        elif self.path == "/api/charge/coin/create-order":
            self.handle_charge_coin_create_order()
        elif self.path == "/api/charge/weapon/create-order":
            self.handle_charge_weapon_create_order()
        elif self.path == "/api/charge/draws/create-order":
            self.handle_charge_draw_create_order()
        elif self.path == "/api/charge/bundle/create-order":
            self.handle_charge_bundle_create_order()
        elif self.path == "/api/charge/pass/create-order":
            self.handle_charge_pass_create_order()
        elif self.path == "/api/charge/membership/create-order":
            self.handle_charge_membership_create_order()
        elif self.path == "/api/pass/royal/buy-rubies":
            self.handle_pass_buy_royal_rubies()
        elif self.path == "/api/pass/ultimate/buy-rubies":
            self.handle_pass_buy_ultimate_rubies()
        elif self.path == "/api/charge/confirm":
            self.handle_charge_confirm()
        elif self.path == "/api/bundles/buy":
            self.handle_buy_bundle_with_gems()
        elif self.path == "/api/admin/bundles":
            self.handle_admin_create_bundle()
        elif self.path == "/api/admin/bundles/delete":
            self.handle_admin_delete_bundle()
        elif self.path == "/api/admin/bots":
            self.handle_admin_create_bots()
        elif self.path == "/api/admin/bots/delete-all":
            self.handle_admin_delete_bots()
        elif self.path == "/api/admin/bots/give":
            self.handle_admin_give_bots()
        elif self.path == "/api/admin/anticheat/reset":
            self.handle_admin_reset_anticheat()
        elif self.path == "/api/admin/menu-track":
            self.handle_admin_set_menu_track()
        elif self.path == "/api/admin/songs":
            self.handle_admin_save_song()
        elif self.path == "/api/admin/songs/delete":
            self.handle_admin_delete_song()
        elif self.path == "/api/friends/search":
            self.handle_friends_search()
        elif self.path == "/api/friends/request":
            self._friend_action(friends.request)
        elif self.path == "/api/friends/accept":
            self._friend_action(friends.accept)
        elif self.path == "/api/friends/decline":
            self._friend_action(friends.decline)
        elif self.path == "/api/friends/remove":
            self._friend_action(friends.remove)
        elif self.path == "/api/friends/suggest":
            self.handle_friends_suggest()
        elif self.path == "/api/matches/ai":
            self.handle_record_ai_match()
        elif self.path == "/api/friends/hide-suggestion":
            self.handle_friends_hide_suggestion()
        elif self.path.startswith("/api/party/"):
            self.handle_party(self.path[len("/api/party/"):])
        elif self.path.startswith("/api/club/"):
            self.handle_club(self.path[len("/api/club/"):])
        elif self.path.startswith("/api/maps/"):
            self.handle_maps_post(self.path[len("/api/maps/"):])
        elif self.path == "/api/polls":
            self.handle_create_poll()
        elif vote_match:
            self.handle_vote_poll(vote_match.group(1))
        elif close_match:
            self.handle_close_poll(close_match.group(1))
        elif self.path == "/api/admin/announcement":
            self.handle_admin_create_announcement()
        elif self.path == "/api/admin/announcement/clear":
            self.handle_admin_clear_announcement()
        elif self.path == "/api/admin/pause":
            self.handle_admin_pause()
        elif self.path == "/api/admin/kick":
            self.handle_admin_kick()
        elif self.path == "/api/admin/reset-password":
            self.handle_admin_reset_password()
        elif self.path == "/api/admin/two-factor-off":
            self.handle_admin_two_factor_off()
        elif self.path in ("/api/admin/membership/lookup", "/api/admin/membership/give", "/api/admin/membership/revoke"):
            self.handle_admin_membership(self.path.rsplit("/", 1)[1])
        elif self.path == "/api/admin/maintenance":
            self.handle_admin_maintenance()
        elif self.path == "/api/admin/maintenance/cancel":
            self.handle_admin_maintenance_cancel()
        elif self.path == "/api/admin/maintenance/schedule":
            self.handle_admin_schedule_maintenance()
        elif self.path == "/api/admin/maintenance/schedule/cancel":
            self.handle_admin_cancel_schedule()
        elif self.path == "/api/reports":
            self.handle_report_player()
        elif self.path == "/api/admin/reports/resolve":
            self.handle_admin_resolve_report()
        elif self.path == "/api/admin/ban":
            self.handle_admin_ban()
        elif self.path == "/api/admin/unban":
            self.handle_admin_unban()
        elif self.path == "/api/admin/rank-adjust":
            self.handle_admin_rank_set()
        elif self.path == "/api/admin/rank-lookup":
            self.handle_admin_rank_lookup()
        elif self.path == "/api/admin/trust-lookup":
            self.handle_admin_trust_lookup()
        elif self.path == "/api/admin/set-trust":
            self.handle_admin_set_trust()
        elif self.path == "/api/admin/give-gems":
            self.handle_admin_give_gems()
        elif self.path == "/api/admin/take-gems":
            self.handle_admin_take_gems()
        elif self.path == "/api/admin/give-coins":
            self.handle_admin_give_coins()
        elif self.path == "/api/admin/give-levels":
            self.handle_admin_give_levels()
        elif self.path == "/api/admin/take-levels":
            self.handle_admin_take_levels()
        elif self.path == "/api/admin/give-pass-tokens":
            self.handle_admin_give_pass_tokens()
        elif self.path == "/api/admin/give-draws":
            self.handle_admin_give_draws()
        elif self.path == "/api/admin/give-win-streak":
            self.handle_admin_give_win_streak()
        elif self.path == "/api/admin/roulette-filter":
            self.handle_admin_set_roulette_filter()
        elif self.path == "/api/admin/draw-filter":
            self.handle_admin_set_draw_filter()
        elif self.path == "/api/admin/cheats":
            self.handle_admin_set_cheats()
        elif self.path == "/api/admin/end-season-test":
            self.handle_admin_end_season_test()
        elif self.path == "/api/admin/schedule-release":
            self.handle_admin_schedule_release()
        elif self.path == "/api/admin/schedule-release/clear":
            self.handle_admin_schedule_release_clear()
        elif self.path == "/api/weapon-stats":
            self.handle_report_weapon_stats()
        elif self.path == "/api/admin/time-travel":
            self.handle_admin_time_travel()
        elif self.path == "/api/admin/balance":
            self.handle_admin_balance_patch()
        else:
            self.send_json(404, {"error": "찾을 수 없는 API입니다."})

    def do_PUT(self):
        if self.pause_blocked():
            return
        if self.path == "/api/profile":
            self.handle_save_profile()
        else:
            self.send_json(404, {"error": "찾을 수 없는 API입니다."})

    # ── API 구현 ──────────────────────────────────────────
    def handle_api_get(self):
        if self.path == "/api/account/2fa":
            self.handle_account_2fa_status()
        elif self.path == "/api/online-count":
            # 로그인 여부와 무관하게 시작 메뉴에서 바로 보여줄 값이라 인증을 요구하지 않는다.
            self.send_json(200, {"count": match.online_count()})
            return
        if self.path == "/api/server-status":
            # 일시정지 여부와 무관하게(PAUSE_BYPASS_PATHS) 항상 응답해야 한다 — 클라이언트가
            # 이 값으로 점검 화면을 띄울지 판단한다(src/main.js의 pollServerStatus). 로그인
            # 토큰이 있으면(필수는 아니다) 그 계정이 관리자인지 봐서 exempt도 같이 알려준다
            # (사용자 요청 — "관리자 계정인 wkjwjn만 서버 일시정지를 해도 할수 있게") — 실제
            # 예외 적용은 pause_blocked()가 한다, 여기 값은 점검 화면을 띄울지 판단하는 데만 쓴다.
            state = admin.pause_state()
            menu_track = read_menu_track()
            self.send_json(200, {
                "paused": state["paused"],
                "message": state.get("message", ""),
                "exempt": self._is_admin_session(),
                # 관리자가 고른 메뉴 배경음악 — 이 응답을 이미 30초마다 폴링하므로
                # 여기 실어 보내면 곡 선택을 위한 요청이 따로 들지 않는다.
                "menuTrack": menu_track,
                # 관리자가 만든 곡이면 그 판(수정 시각) — 바뀌면 게임이 /api/menu-song에서 곡을 다시 받는다(0. 설계/23. 노래 만들기.md).
                "menuSongRev": songs.rev(menu_track),
                # 밸런스 패치 번호 — 바뀌면 게임이 /api/balance에서 새 무기 값을 받아 간다(src/balance.js).
                "balanceRev": balance.rev(),
                # 시작 메뉴의 "지금 대기/대전 중" 인원 — 예전엔 /api/online-count를 따로 5초마다 물었다. 같은 주기라 여기 실어
                # 요청 하나로 합쳤다(성능 최적화 — 접속자 한 명당 1분에 12번 줄어든다). /api/online-count는 예전 화면을 위해 남겨 둔다.
                "online": match.online_count(),
                # 점검 예고(배포 전 대기) — 켜져 있으면 게임이 위쪽에 "곧 점검"과 남은 시간을 띄우고 새 매치를 막는다(src/main.js).
                "maintenance": _maintenance_public(),
                # 점검 예약 — 시작 전이면 메뉴에 "점검 예정 · 언제부터 몇 분"이 뜬다.
                "maintenanceSchedule": _schedule_public(),
            })
            return
        if self.path == "/api/announcement":
            # 로그인 여부와 무관하다 — 로그인 화면에도 띄울 수 있어야 한다.
            self.send_json(200, {"announcement": admin.active_announcement()})
            return
        if self.path.startswith("/api/maps/"):
            self.handle_maps_get()
            return
        if self.path == "/api/friends":
            self.handle_friends_overview()
            return
        if self.path == "/api/club":
            self.handle_club_overview()
            return
        if self.path.startswith("/api/matches"):
            self.handle_matches_history()
            return
        if self.path == "/api/admin/whoami":
            # 관리자 전용이 아니다 — 로그인한 아무 계정이나 쓸 수 있다. "/admin" 화면이
            # 접속자 현황은 모두에게 보여주고, 일시정지·공지·차단 같은 관리자 전용 조작만
            # isAdmin으로 가려서 숨긴다(사용자 요청 — "일반인들은 접속자 현황만 볼 수
            # 있게"). 실제 관리자 전용 API는 각자 require_admin()으로 다시 검사하므로,
            # 여기서 isAdmin을 속여도 그 API들은 그대로 막힌다.
            username = self.require_auth()
            if username is None:
                return
            self.send_json(200, {"username": username, "isAdmin": username == ADMIN_USERNAME})
            return
        # 무기별 합계라 개인정보가 없다 — 로그인한 계정이면 누구나 본다(사용자 요청 — "관리자가 아닌 다른 계정들도 총 탭은 볼 수 있게").
        if self.path.startswith("/api/admin/weapon-stats"):
            username = self.require_auth()
            if username is None:
                return
            # hours는 관리자 페이지의 구간 선택(24시간/3일/7일/1달)에서 온다.
            try:
                hours = int((parse_qs(urlsplit(self.path).query).get("hours") or ["24"])[0])
            except ValueError:
                hours = 24
            hours = max(1, min(24 * 31, hours))
            self.send_json(200, {"hours": hours, "weapons": admin.weapon_totals(hours)})
            return
        if self.path == "/api/admin/online-users":
            self.handle_admin_online_users()
            return
        if self.path == "/api/admin/stats":
            self.handle_admin_stats()
            return
        if self.path == "/api/admin/online-history":
            # "시간당 평균 동접자 수"(사용자 요청) — online-users/stats와 같은 "접속자
            # 현황" 묶음이라 관리자 전용이 아니다.
            username = self.require_auth()
            if username is None:
                return
            self.send_json(200, {"hours": admin.hourly_averages()})
            return
        if self.path == "/api/admin/announcements":
            username = self.require_admin()
            if username is None:
                return
            self.send_json(200, {"announcements": admin.list_announcements()})
            return
        if self.path == "/api/admin/release-schedule":
            # 공개 카운트다운용 공개 API(/api/release-state)는 관리자에게는 항상
            # nextVisibleAt: null을 돌려준다(관리자는 항상 최신을 보므로) — 그래서 관리자
            # 페이지가 "지금 예약돼 있는 공개 시각"을 보려면 이 전용 엔드포인트가 따로
            # 필요하다.
            username = self.require_admin()
            if username is None:
                return
            state = read_release_state()
            next_visible_at = None
            now = time.time() * 1000
            for stage in (state or {}).get("stages", []):
                if stage.get("visibleAt", 0) > now:
                    next_visible_at = stage["visibleAt"]
                    break
            self.send_json(200, {
                "scheduled": next_visible_at is not None,
                "visibleAt": next_visible_at,
                "clean": _git_is_clean(),
                "versions": list_recent_version_commits(),
            })
            return
        if self.path == "/api/admin/time-travel":
            username = self.require_admin()
            if username is None:
                return
            commit = read_time_travel_commit()
            self.send_json(200, {
                "activeCommit": commit,
                "activeVersion": version_at_commit(commit) if commit else None,
                "currentVersion": current_disk_version(),
                # 사용자 확정 — "v0.1.0부터 모든 버전을 ... 다 돌아다닐수 있게": 최근
                # 몇 개가 아니라 지금까지 나온 전체 버전이 대상이라 넉넉히 큰 값을 준다
                # (실제 개수만큼만 돌아오고, 이 수를 넘겨도 에러 없이 그만큼만 돌아온다).
                "versions": list_recent_version_commits(limit=9999),
            })
            return
        if self.path == "/api/admin/bans":
            username = self.require_admin()
            if username is None:
                return
            self.send_json(200, {"bans": admin.list_active_bans()})
            return
        # 관리자 페이지의 판매 상품 목록 — 내린 상품까지 전부 보여준다(플레이어가 보는
        # /api/bundles는 지금 판매 중인 것만).
        if self.path == "/api/admin/bundles":
            username = self.require_admin()
            if username is None:
                return
            self.send_json(200, {"bundles": bundles.list_bundles()})
            return
        # 플레이어 상점(스킨 목록 아래)에 띄울 상품 — 지금 판매 기간 안이고 안 내려진
        # 것만, 내 남은 구매 횟수와 함께 돌려준다.
        if self.path == "/api/bundles":
            username = self.require_auth()
            if username is None:
                return
            self.send_json(200, {"bundles": bundles.visible_bundles(username)})
            return
        # 점검 예고 상태와 지금 진행 중인 매치 수 — 관리자 카드와 배포 스크립트(4. 배포/drain.py)가 0이 되기를 기다린다.
        if self.path == "/api/admin/maintenance":
            username = self.require_admin()
            if username is None:
                return
            self.send_json(200, {"maintenance": admin.maintenance_state(), "activeMatches": match.active_match_count(),
                                 "schedule": admin.schedule_state()})
            return
        # 신고함(0. 설계/22. 신고.md) — ?status=open(처리 전, 기본) | all
        if self.path.split("?", 1)[0] == "/api/admin/reports":
            username = self.require_admin()
            if username is None:
                return
            status = parse_qs(urlsplit(self.path).query).get("status", ["open"])[0]
            self.send_json(200, reports.listing(status))
            return
        # 지금 몇 개의 봇 계정이 있나 — 관리자 카드가 "봇 모두 제거" 버튼 옆에 보여준다.
        if self.path == "/api/admin/bots":
            username = self.require_admin()
            if username is None:
                return
            self.send_json(200, {"count": bots.count()})
            return
        # 안티치트 현황(0. 설계/10. 안티치트.md "관리자 페이지") — 의심 점수가 쌓인 계정과
        # 왜 걸렸는지. 자동 차단은 하지 않으므로, 최종 판단은 이 목록을 본 관리자가 한다.
        if self.path == "/api/admin/anticheat":
            username = self.require_admin()
            if username is None:
                return
            self.send_json(200, anticheat.report())
            return
        if self.path == "/api/admin/menu-track":
            username = self.require_admin()
            if username is None:
                return
            self.send_json(200, {"track": read_menu_track()})
            return
        # 노래 만들기(0. 설계/23. 노래 만들기.md) — 저장해 둔 곡 전부(편집기가 바로 연다).
        if self.path == "/api/admin/songs":
            username = self.require_admin()
            if username is None:
                return
            self.send_json(200, songs.listing())
            return
        # 메뉴 배경음악으로 고른 곡이 관리자가 만든 곡이면 그 곡 데이터 — 게임이 받아 직접 굽는다(src/main.js의 applyMenuTrack).
        # 메뉴 음악은 로그인 전에도 나므로 토큰을 요구하지 않는다(곡 데이터에는 숨길 것이 없다).
        if self.path == "/api/menu-song":
            track = read_menu_track()
            song = songs.get(track) if songs.is_song_id(track) else None
            if not song:
                self.send_json(404, {"error": "고른 곡이 만든 곡이 아닙니다."})
                return
            self.send_json(200, {"id": song["id"], "rev": song["updatedAt"], "song": song["song"]})
            return
        if self.path == "/api/polls":
            username = self.require_auth()
            if username is None:
                return
            # 관리자 전용 버튼(새 투표 만들기·마감) 표시 여부는 클라이언트가 이미 갖고
            # 있는 profile.isAdmin으로 판단한다 — 실제 권한 검사는 create_poll/close_poll이
            # 서버에서 다시 하므로 여기서 굳이 또 내려줄 필요는 없다.
            self.send_json(200, {"polls": polls.list_polls(username)})
            return
        if urlsplit(self.path).path == "/api/skins/owners":
            # GET /api/skins/owners?ids=a,b — 스킨 · 꾸미기 아이템마다 그것을 가진 계정 수(얼티밋이 세상에 몇 개 있는지, skin_owners.py).
            if self.require_auth() is None:
                return
            ids = skin_owners.clean_ids((parse_qs(urlsplit(self.path).query).get("ids") or [""])[0])
            self.send_json(200, {"owners": skin_owners.counts(ids)})
            return
        # 무기별 리더보드(leaderboard.py의 weapon_board) — GET /api/leaderboard/weapon?id=무기 id. 무기가 수십 개라 공통 리더보드에
        # 싣지 않고 고른 무기만 준다. GET /api/leaderboard/my-weapons — 내 무기별 등수(무기 진행도 창의 무지개색).
        if urlsplit(self.path).path == "/api/leaderboard/weapon":
            username = self.require_auth()
            if username is None:
                return
            result = leaderboard.weapon_board((parse_qs(urlsplit(self.path).query).get("id") or [""])[0], username)
            if result is None:
                self.send_json(400, {"error": "없는 무기입니다."})
                return
            result["reward"] = weapon_rewards.info()  # 다음 낮 12시 지급 시각 · 등수별 보석(화면이 남은 시간과 내 몫을 적는다)
            self.send_json(200, result)
            return
        if self.path == "/api/leaderboard/my-weapons":
            username = self.require_auth()
            if username is None:
                return
            self.send_json(200, leaderboard.my_weapon_ranks(username))
            return
        if self.path == "/api/leaderboard":
            username = self.require_auth()
            if username is None:
                return
            season.maybe_distribute_rewards()
            season.maybe_apply_season_transition()
            dormancy.maybe_apply_all() # 휴면 방지 차감 따라잡기(0. 설계/9. 휴면 방지.md)
            # 공통 표는 leaderboard.py가 만들어 둔 JSON을 그대로 보낸다(요청마다 수천 줄을 다시 만들지 않게).
            body = leaderboard.leaderboard_body(username)
            # 리더보드는 수천 줄이라 가장 큰 응답이다 — 압축해 보낸다(성능 최적화, send_json과 같은 기준).
            gzipped = len(body) >= 4096 and self.accepts_gzip()
            if gzipped:
                body = _gzip_bytes(body)
            self.send_response(200)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            if gzipped:
                self.send_header("Content-Encoding", "gzip")
                self.send_header("Vary", "Accept-Encoding")
            self.end_headers()
            self.wfile.write(body)
            return
        if self.path == "/api/charge/config":
            # 클라이언트 키만 돌려준다 — 시크릿 키는 여기서도 절대 노출하지 않는다.
            self.send_json(200, {
                "enabled": payments.configured(),
                "clientKey": payments.client_key(),
                "gemPriceKrw": payments.GEM_PRICE_KRW,
                "coinPriceKrw": payments.COIN_PRICE_KRW,
                "drawPriceKrw": payments.DRAW_PRICE_KRW,  # 스킨 뽑기 1개 — 충전 화면의 뽑기 묶음이 쓴다
                "drawBulkPriceKrw": payments.DRAW_BULK_PRICE_KRW,  # drawBulkMin개 이상 살 때의 1개 값
                "drawBulkMin": payments.DRAW_BULK_MIN,
                "passRoyalPriceKrw": battle_pass.ROYAL_PRICE_KRW,
                "passUltimatePriceKrw": battle_pass.ULTIMATE_PRICE_KRW,
            })
            return
        if self.path == "/api/balance":
            # 무기 밸런스(0. 설계/5. 아이템/총기류/0. 무기 개요.md "관리자 밸런스 패치") — 로그인 전에도 받는다. 게임이 켜질 때
            # 이 값을 기본값 위에 덮어쓰고(src/config.js), 패치 노트의 "밸런스" 탭이 기록을 보여 준다. following — 다른 서버를
            # 따라가는 중이면 true(관리자 페이지가 패치 단추 대신 안내를 띄운다).
            self.send_json(200, {**balance.state(), "following": bool(balance.following())})
            return
        if self.path == "/api/balance/log":
            # 패치 기록 전부 — 다른 서버가 이 서버의 밸런스를 따라올 때(DUELS_BALANCE_SOURCE) 받아 간다(balance.py "다른 서버를 따라가기").
            self.send_json(200, balance.log())
            return
        if self.path == "/api/release-state":
            # 로그인 여부와 무관하다 — 대기 중인 업데이트가 있는지, 언제 적용되는지를
            # 카운트다운으로 보여줘야 하니 로그인 전에도 알 수 있어야 한다(versionCheck.js).
            # 관리자 계정은 이미 최신을 받고 있어 대기 자체가 의미 없으니 항상 "없음"이다 —
            # 안 그러면 실제로는 안 기다리면서 카운트다운만 뜨는 이상한 화면이 된다. 지금은
            # 관리자가 /admin에서 예약한 단계가 최대 하나뿐이지만(set_release_schedule),
            # 여러 개가 쌓여 있어도 그중 제일 가까운 시각 하나만 보여준다.
            next_visible_at = None
            now = time.time() * 1000
            if not self.is_admin_request():
                state = read_release_state()
                for stage in (state or {}).get("stages", []):
                    if stage.get("visibleAt", 0) > now:
                        next_visible_at = stage["visibleAt"]
                        break
            # releasedAt/delayMs는 하위 호환용이다 — 지금 대기 중인 채로 아직 안 지난
            # (holdback으로 예전 파일을 받고 있는) 클라이언트의 versionCheck.js는 이 API의
            # 스키마가 바뀌기 전({releasedAt, delayMs})에 커밋된 버전이라, nextVisibleAt만
            # 보내면 그 필드를 모르는 옛 코드가 "대기 없음"으로 착각해 카운트다운을 숨겨
            # 버린다(실제로 겪은 버그). now를 releasedAt으로 잡고 delayMs를 거기 맞춰 주면
            # 옛 코드가 계산하는 releasedAt+delayMs도 결국 nextVisibleAt과 같아진다.
            legacy = (
                {"releasedAt": None, "delayMs": None}
                if next_visible_at is None
                else {"releasedAt": now, "delayMs": next_visible_at - now}
            )
            self.send_json(200, {"nextVisibleAt": next_visible_at, **legacy})
            return
        if self.path != "/api/profile":
            self.send_json(404, {"error": "찾을 수 없는 API입니다."})
            return
        username = self.require_auth()
        if username is None:
            return
        # 시즌이 끝났으면 여기서도 보상 → 브론즈 1 리셋을 당긴다 — 새로고침으로 들어오는 계정과 메뉴에서 프로필을
        # 주기적으로 받는 계정(main.js의 pollProfile)도 로그인 없이 바로 새 시즌을 본다. 이미 처리했으면 상태 파일만 읽는다.
        season.maybe_distribute_rewards()
        conn = get_db()
        try:
            row = conn.execute("SELECT data FROM profiles WHERE username = ?", (username,)).fetchone()
            profile = json.loads(row["data"])
            before = profile["quests"]["date"]
            profile = apply_daily_reset(profile)
            changed = profile["quests"]["date"] != before
            # 멤버십 매일 보석(0. 설계/26. 멤버십.md) — 그날 처음 받는 조회에서 지급 누계에 더한다(게임이 받아 지갑에 넣는다).
            if membership.daily_grant(profile):
                changed = True
            # 휴면 방지 경계도 여기서 따라잡는다(0. 설계/9. 휴면 방지.md). 클라이언트가
            # 로비에 있는 동안 이 조회를 주기적으로 하므로(src/main.js의 pollProfile),
            # 월요일 09:00을 넘기는 순간 **새로고침 없이** 차감이 바로 내려간다 — 조회가
            # 이 계산을 당겨 주지 않으면 다음 로그인까지 아무도 깎지 않는다.
            if dormancy.advance_profile(profile, time.time() * 1000):
                changed = True
            if changed:
                conn.execute(
                    "UPDATE profiles SET data = ? WHERE username = ?",
                    (json.dumps(profile), username),
                )
                conn.commit()
        finally:
            conn.close()
        self.send_json(200, {"profile": profile, "username": username, "accountCreatedAt": account_created_at(username)})

    def handle_signup(self):
        data = self.read_json_body()
        if data is None:
            return
        username, password, error = validate_credentials(data)
        if error:
            self.send_json(400, {"error": error})
            return
        # 비속어 · 욕설이 든 아이디는 못 만든다(사용자 요청 — "이름 정할떄 비속어나 욕설이 들어가거나 … 안되게", profanity.py).
        # 로그인(validate_credentials를 같이 쓴다)에는 걸지 않는다 — 예전에 만든 계정이 갑자기 못 들어오면 안 된다.
        if not profanity.is_clean(username):
            self.send_json(400, {"error": "아이디에 쓸 수 없는 말이 들어 있습니다. 다른 아이디를 골라 주세요."})
            return
        # 관리자 아이디는 가입으로 만들 수 없다 — 새 DB에서 누구든 먼저 가입하면 관리자가 되던 구멍.
        # 관리자 계정은 서버가 켜질 때 DUELS_ADMIN_PASSWORD로 만든다(ensure_admin_account).
        # 대소문자만 바꾼 아이디도 막는다(관리자 사칭).
        if username.lower() == ADMIN_USERNAME.lower():
            self.send_json(403, {"error": "쓸 수 없는 아이디입니다. 다른 아이디를 골라 주세요."})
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
        if isinstance(data.get("pid"), str):
            presence.claim(username, token, data["pid"])  # 게임에서 만든 새 계정 — 이 세션이 자리를 잡는다
        # 관리자가 아니면 명시적으로 쿠키를 지운다 — 안 그러면 admin 계정으로 로그인했다가
        # 로그아웃 없이 바로 다른 계정으로 로그인할 때(계정 전환) 예전 쿠키가 그대로 남아
        # 그 다른 계정까지 관리자로 취급되는 버그가 생긴다(사용자가 실제로 겪었다).
        _, device_headers = self.device_id_and_headers()
        headers = self.admin_cookie_header(username == ADMIN_USERNAME) + device_headers
        self.send_json(201, {"token": token, "profile": profile, "username": username, "accountCreatedAt": account_created_at(username)}, headers)

    def handle_login(self):
        data = self.read_json_body()
        if data is None:
            return
        username, password, error = validate_credentials(data)
        if error:
            self.send_json(400, {"error": error})
            return
        # 로그인 시점에 시즌 보상 지급·전환 여부를 확인한다(사용자 확정 — "로그인/리더보드
        # 조회 시 자동 지급") — 이 로그인이 트리거하는 순간이면, 아래에서 읽는 이 계정의
        # 프로필에도 바로 반영돼 응답에 실린다. 보상이 강등 전 포인트로 순위를 매겨야
        # 하므로 반드시 이 순서(보상 먼저, 전환 나중)를 지킨다.
        season.maybe_distribute_rewards()
        season.maybe_apply_season_transition()
        # 휴면 방지 차감도 같은 지연 평가로 따라잡는다(0. 설계/9. 휴면 방지.md) — 접속하지
        # 않는 계정의 점수가 깎이려면 다른 사람의 요청이 그 계산을 대신 당겨 줘야 한다.
        dormancy.maybe_apply_all()
        conn = get_db()
        try:
            account = conn.execute(
                "SELECT salt, password_hash FROM accounts WHERE username = ?", (username,)
            ).fetchone()
        finally:
            conn.close()
        if not account or not verify_password(password, account["salt"], account["password_hash"]):
            self.send_json(401, {"error": "아이디 또는 비밀번호가 올바르지 않습니다."})
            return
        ban = admin.active_ban(username)
        if ban:
            self.send_json(403, {"error": ban_message(ban)})
            return
        # 게임에서 로그인할 때만 pid가 온다(관리자 페이지는 안 보낸다).
        pid = data.get("pid") if isinstance(data.get("pid"), str) else None
        # 2단계 인증(two_factor.py) — 켜 둔 계정은 세션 대신 로그인 표를 주고, 등록한 이메일로 받은 인증 번호가 맞아야
        # 세션이 생긴다(handle_login_2fa_verify). 게임 · 관리자 페이지 모두 같다(pid 없이 불러 건너뛸 수 없다).
        email = two_factor.email_of(username)
        if email:
            ticket = two_factor.new_ticket(username, pid)
            self.send_json(200, {
                "twoFactor": True, "ticket": ticket, "emailHint": two_factor.mask(email),
                "codeSeconds": two_factor.CODE_TTL, "resendSeconds": two_factor.RESEND_GAP,
            })
            return
        self._complete_login(username, pid)

    def _complete_login(self, username, pid):
        """비밀번호(와 2단계 인증)를 통과한 뒤 — 플레이 자리를 잡고 세션을 만들어 응답한다."""
        conn = get_db()
        try:
            # 다른 기기·브라우저에서 이 계정으로 플레이 중이면 세션을 만들지 않고 거절한다(presence.py).
            # 비밀번호를 확인한 뒤라 남의 접속 여부가 새지 않는다.
            token = secrets.token_hex(32)
            if pid is not None and not presence.claim(username, token, pid):
                self.send_json(409, {"error": ALREADY_PLAYING})
                return
            row = conn.execute("SELECT data FROM profiles WHERE username = ?", (username,)).fetchone()
            profile = apply_daily_reset(json.loads(row["data"]))
            membership.daily_grant(profile)  # 멤버십 매일 보석 — 로그인한 날 몫
            conn.execute(
                "UPDATE profiles SET data = ? WHERE username = ?",
                (json.dumps(profile), username),
            )
            conn.execute(
                "INSERT INTO sessions (token, username, created_at) VALUES (?, ?, ?)",
                (token, username, datetime.now(KST).isoformat()),
            )
            conn.commit()
        finally:
            conn.close()
        # 관리자가 아니면 명시적으로 쿠키를 지운다 — 안 그러면 admin 계정으로 로그인했다가
        # 로그아웃 없이 바로 다른 계정으로 로그인할 때(계정 전환) 예전 쿠키가 그대로 남아
        # 그 다른 계정까지 관리자로 취급되는 버그가 생긴다(사용자가 실제로 겪었다).
        _, device_headers = self.device_id_and_headers()
        headers = self.admin_cookie_header(username == ADMIN_USERNAME) + device_headers
        self.send_json(200, {"token": token, "profile": profile, "username": username, "accountCreatedAt": account_created_at(username)}, headers)

    # ── 2단계 인증(two_factor.py, 0. 설계/24. 계정 관리.md "2단계 인증") ──────────────────────
    TWO_FACTOR_ERRORS = {
        "missing": "먼저 인증 번호를 받아 주세요.",
        "expired": "인증 번호가 만료됐습니다(1분) — 다시 받아 주세요.",
        "invalid": "인증 번호가 올바르지 않습니다.",
        "locked": "여러 번 틀려 이 인증 번호는 더 쓸 수 없습니다 — 다시 받아 주세요.",
    }

    def _two_factor_fail(self, result):
        self.send_json(400, {"error": self.TWO_FACTOR_ERRORS.get(result, "인증에 실패했습니다."), "code": result})

    def handle_login_2fa_send(self):
        data = self.read_json_body()
        if data is None:
            return
        ticket = data.get("ticket")
        info = two_factor.ticket_info(ticket)
        if not info:
            self.send_json(400, {"error": "로그인 시간이 지났습니다 — 처음부터 다시 로그인해 주세요.", "code": "ticket"})
            return
        registered = two_factor.email_of(info["username"])
        typed = two_factor.normalize_email(data.get("email"))
        if not registered:  # 그 사이 2단계 인증을 껐다
            self.send_json(400, {"error": "로그인 시간이 지났습니다 — 처음부터 다시 로그인해 주세요.", "code": "ticket"})
            return
        if not typed or typed.lower() != registered.lower():
            self.send_json(400, {"error": "등록한 이메일 주소와 다릅니다.", "code": "email"})
            return
        if not two_factor.count_send(ticket):
            two_factor.drop_ticket(ticket)
            self.send_json(429, {"error": "인증 번호를 너무 많이 받았습니다 — 처음부터 다시 로그인해 주세요.", "code": "ticket"})
            return
        sent, wait = two_factor.issue(f"login:{ticket}", registered, "login")
        if not sent:
            self.send_json(429, {"error": f"{wait}초 뒤에 다시 받을 수 있습니다.", "code": "wait", "retryAfter": wait})
            return
        self.send_json(200, {"ok": True, "expiresIn": two_factor.CODE_TTL, "resendIn": two_factor.RESEND_GAP})

    def handle_login_2fa_verify(self):
        data = self.read_json_body()
        if data is None:
            return
        ticket = data.get("ticket")
        info = two_factor.ticket_info(ticket)
        if not info:
            self.send_json(400, {"error": "로그인 시간이 지났습니다 — 처음부터 다시 로그인해 주세요.", "code": "ticket"})
            return
        result = two_factor.check(f"login:{ticket}", data.get("code"))
        if result != "ok":
            self._two_factor_fail(result)
            return
        username = info["username"]
        ban = admin.active_ban(username)
        if ban:
            self.send_json(403, {"error": ban_message(ban)})
            return
        two_factor.drop_ticket(ticket)
        self._complete_login(username, info["pid"])

    # 자기소개(0. 설계/25. 프로필 꾸미기.md) — 남에게 보이는 글이라 이름 · 클럽 이름과 같은 비속어 검사를 거친다. 프로필 JSON의 bio만 고친다.
    def handle_profile_bio(self):
        username = self.require_auth()
        if username is None:
            return
        data = self.read_json_body()
        if data is None:
            return
        raw = data.get("bio") if isinstance(data, dict) else None
        if not isinstance(raw, str) or len(raw) > PROFILE_BIO_MAX * 4:
            self.send_json(400, {"error": "잘못된 요청입니다.", "code": "invalid"})
            return
        bio = normalize_bio(raw)
        conn = get_db()
        try:
            row = conn.execute("SELECT data FROM profiles WHERE username = ?", (username,)).fetchone()
            if not row:
                self.send_json(404, {"error": "프로필이 없습니다."})
                return
            profile = json.loads(row["data"] or "{}")
            # 글자 수는 멤버십 등급까지(60 · 80 · 100자, 0. 설계/26. 멤버십.md).
            bio = bio[:membership.perk(profile, "bio_max")].rstrip()
            if bio and not profanity.is_clean(bio):
                self.send_json(400, {"error": "쓸 수 없는 말이 들어 있습니다.", "code": "profanity"})
                return
            profile["bio"] = bio
            conn.execute("UPDATE profiles SET data = ? WHERE username = ?", (json.dumps(profile), username))
            conn.commit()
        finally:
            conn.close()
        self.send_json(200, {"ok": True, "bio": bio})

    # ── 보석 상점 배경 · 커스텀 배경(0. 설계/25. 프로필 꾸미기.md) — 보석을 깎고 주는 것을 한 트랜잭션에서 한다(bundles.buy_with_gems와
    # 같은 방식). 바뀐 프로필 전체를 돌려주고, 게임은 그대로 받아들인다(adoptServerProfile).
    def _deco_transaction(self, username, change):
        """change(profile, shop) → (error, code) | None. 성공하면 프로필을 저장하고 돌려준다."""
        conn = get_db()
        try:
            conn.execute("BEGIN IMMEDIATE")
            row = conn.execute("SELECT data FROM profiles WHERE username = ?", (username,)).fetchone()
            if not row:
                conn.rollback()
                return None, ("프로필이 없습니다.", "missing")
            profile = json.loads(row["data"] or "{}")
            shop = normalize_deco_shop(profile.get("decoShop"))
            failed = change(profile, shop)
            if failed:
                conn.rollback()
                return None, failed
            profile["decoShop"] = shop
            conn.execute("UPDATE profiles SET data = ? WHERE username = ?", (json.dumps(profile), username))
            conn.commit()
            return profile, None
        except Exception:
            conn.rollback()
            raise
        finally:
            conn.close()

    def _deco_send(self, profile, failed, extra=None):
        if failed:
            message, code = failed
            self.send_json(400, {"error": message, "code": code})
            return
        self.send_json(200, {"profile": profile, **(extra or {})})

    @staticmethod
    def _take_gems(profile, price):
        gems = currency.parse_amount(profile.get("gems", 0)) or 0
        if gems < price:
            return False
        profile["gems"] = currency.clamp(gems - price)
        return True

    def handle_profile_theme_buy(self):
        username = self.require_auth()
        if username is None:
            return
        data = self.read_json_body()
        if data is None:
            return
        theme = data.get("theme") if isinstance(data, dict) else None
        if theme not in PROFILE_SHOP_THEMES:
            self.send_json(400, {"error": "그런 배경이 없습니다.", "code": "theme"})
            return
        price = PROFILE_SHOP_THEMES[theme]

        def change(profile, shop):
            if theme in shop["owned"]:
                return ("이미 가진 배경입니다.", "owned")
            if not self._take_gems(profile, price):
                return ("보석이 부족합니다.", "gems")
            shop["owned"].append(theme)
            deco = normalize_profile_deco(profile.get("profileDeco"))
            profile["profileDeco"] = {**deco, "theme": theme}  # 산 배경을 바로 입는다
            return None

        profile, failed = self._deco_transaction(username, change)
        if not failed:
            print(f"[프로필 배경] {username} — {theme} 구매({price} 보석)", flush=True)
        self._deco_send(profile, failed)

    def handle_profile_theme_custom(self):
        username = self.require_auth()
        if username is None:
            return
        data = self.read_json_body()
        if data is None:
            return
        spec = normalize_custom_spec(data.get("spec") if isinstance(data, dict) else None)
        today = datetime.now(KST).date().isoformat()
        made = {}

        def change(profile, shop):
            count = shop["made"] if shop["day"] == today else 0
            if count >= PROFILE_CUSTOM_DAILY:
                return (f"커스텀 배경은 하루 {PROFILE_CUSTOM_DAILY}개까지 만들 수 있습니다 — 내일 다시 만들어 주세요.", "daily")
            cap = membership.perk(profile, "custom_max")
            if len(shop["customs"]) >= cap:
                return (f"커스텀 배경은 {cap}개까지 둘 수 있습니다 — 안 쓰는 것을 지우거나 멤버십으로 늘려 주세요.", "full")
            if not self._take_gems(profile, PROFILE_CUSTOM_PRICE):
                return ("보석이 부족합니다.", "gems")
            taken = {c["id"] for c in shop["customs"]}
            cid = secrets.token_hex(4)
            while cid in taken:
                cid = secrets.token_hex(4)
            item = {"id": cid, **spec}
            shop["customs"].append(item)
            shop["day"], shop["made"] = today, count + 1
            deco = normalize_profile_deco(profile.get("profileDeco"))
            profile["profileDeco"] = {**deco, "theme": "c:" + cid}  # 만든 배경을 바로 입는다
            made["item"] = item
            return None

        profile, failed = self._deco_transaction(username, change)
        if not failed:
            print(f"[프로필 배경] {username} — 커스텀 배경 만듦({PROFILE_CUSTOM_PRICE} 보석)", flush=True)
        self._deco_send(profile, failed, {"custom": made.get("item")})

    def handle_profile_theme_custom_delete(self):
        username = self.require_auth()
        if username is None:
            return
        data = self.read_json_body()
        if data is None:
            return
        cid = data.get("id") if isinstance(data, dict) else None

        def change(profile, shop):
            if not any(c["id"] == cid for c in shop["customs"]):
                return ("그런 커스텀 배경이 없습니다.", "missing")
            shop["customs"] = [c for c in shop["customs"] if c["id"] != cid]
            deco = normalize_profile_deco(profile.get("profileDeco"))
            if deco["theme"] == "c:" + str(cid):
                profile["profileDeco"] = {**deco, "theme": ""}
            return None

        profile, failed = self._deco_transaction(username, change)
        self._deco_send(profile, failed)

    def handle_account_2fa_status(self):
        username = self.require_auth()
        if username is None:
            return
        self.send_json(200, {**two_factor.status(username), "codeSeconds": two_factor.CODE_TTL, "resendSeconds": two_factor.RESEND_GAP})

    def handle_account_2fa_send(self):
        username = self.require_auth()
        if username is None:
            return
        data = self.read_json_body()
        if data is None:
            return
        email = two_factor.normalize_email(data.get("email"))
        if not email:
            self.send_json(400, {"error": "이메일 주소가 올바르지 않습니다.", "code": "email"})
            return
        sent, wait = two_factor.issue(f"enable:{username}", email, "enable")
        if not sent:
            self.send_json(429, {"error": f"{wait}초 뒤에 다시 받을 수 있습니다.", "code": "wait", "retryAfter": wait})
            return
        self.send_json(200, {"ok": True, "emailHint": two_factor.mask(email), "expiresIn": two_factor.CODE_TTL, "resendIn": two_factor.RESEND_GAP})

    def handle_account_2fa_enable(self):
        username = self.require_auth()
        if username is None:
            return
        data = self.read_json_body()
        if data is None:
            return
        email = two_factor.normalize_email(data.get("email"))
        if not email:
            self.send_json(400, {"error": "이메일 주소가 올바르지 않습니다.", "code": "email"})
            return
        result = two_factor.check(f"enable:{username}", data.get("code"), email)
        if result != "ok":
            self._two_factor_fail(result)
            return
        two_factor.enable(username, email)
        print(f"[2단계 인증] {username} — 켰습니다", flush=True)
        self.send_json(200, two_factor.status(username))

    def handle_account_2fa_disable(self):
        username = self.require_auth()
        if username is None:
            return
        data = self.read_json_body()
        if data is None:
            return
        password = data.get("password") if isinstance(data.get("password"), str) else ""
        conn = get_db()
        try:
            account = conn.execute("SELECT salt, password_hash FROM accounts WHERE username = ?", (username,)).fetchone()
        finally:
            conn.close()
        if not account or not verify_password(password, account["salt"], account["password_hash"]):
            self.send_json(400, {"error": "비밀번호가 올바르지 않습니다.", "code": "password"})
            return
        two_factor.disable(username)
        print(f"[2단계 인증] {username} — 껐습니다", flush=True)
        self.send_json(200, two_factor.status(username))

    def handle_logout(self):
        token = self.bearer_token()
        if token:
            presence.release_token(token)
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
        # 다른 기기·브라우저가 이 계정으로 플레이 중이면 이 세션의 저장은 받지 않는다 — 저장은 프로필을 통째로
        # 덮어써서, 밀려난 창의 옛 상태가 지금 플레이 중인 쪽의 진행 상황을 지운다(presence.py).
        if not presence.claim(username, self.bearer_token()):
            self.send_json(409, {"error": ALREADY_PLAYING})
            return
        data = self.read_json_body()
        if data is None:
            return
        profile, error = normalize_profile(data)
        if error:
            self.send_json(400, {"error": error})
            return
        profile = apply_daily_reset(profile)
        rank_points_invalid = profile["rankPoints"] is None
        try:
            prev_conn = get_db()
            try:
                prev_row = prev_conn.execute(
                    "SELECT data FROM profiles WHERE username = ?", (username,)
                ).fetchone()
            finally:
                prev_conn.close()
            prev = json.loads(prev_row["data"]) if prev_row else None
        except (sqlite3.Error, json.JSONDecodeError):
            prev = None  # 비교 실패가 저장을 막아서는 안 된다
        # 랭크 포인트가 숫자가 아니었다(NaN 등) — 서버에 있던 값을 지킨다. 상한 밖의 옛 값(관리자가 넣은 큰 수)도 여기서 잘린다.
        prev_rank_points = ranks.clamp_rank_points((prev or {}).get("rankPoints", 0)) or 0
        if rank_points_invalid:
            profile["rankPoints"] = prev_rank_points
        if prev:
            # 관리자가 신뢰도를 바꿨는데(handle_admin_set_trust) 이 클라이언트는 아직 모른다 — 클라이언트는
            # 프로필을 통째로 보내므로 그대로 두면 관리자 조정이 옛 값으로 덮인다. 신뢰도 묶음만 서버 값을
            # 지키고, 응답의 profile로 클라이언트가 새 값을 받아 간다(src/profile.js).
            if int(prev.get("trustRev", 0) or 0) > profile["trustRev"]:
                for key in ("trust", "trustLeaveCount", "trustCleanStreak", "trustRev"):
                    if key in prev:
                        profile[key] = prev[key]
            # 관리자가 랭크 포인트를 바꿨는데(handle_admin_rank_set) 이 클라이언트는 아직 모른다 — 같은 방식으로 서버 값을 지키고,
            # 응답의 profile로 클라이언트가 받아 간다(src/profile.js의 applyServerRank).
            if int(prev.get("rankRev", 0) or 0) > profile["rankRev"]:
                profile["rankPoints"] = prev_rank_points
                profile["rankRev"] = int(prev.get("rankRev", 0) or 0)
        # 로얄 패스 소유는 서버만 바꾼다(결제 승인·루비 결제, battle_pass.py) — 클라이언트가 보낸 값은
        # 언제나 버리고 DB 값을 지킨다. 안 그러면 프로필을 고쳐 보내는 것만으로 로얄이 켜진다.
        # 시즌이 바뀌어 서버가 전원을 브론즈 1로 되돌렸는데(season.py) 이 클라이언트는 아직 모른다 — 옛 시즌
        # 포인트로 덮어쓰면 리셋이 사라진다. 랭크 묶음만 서버 값을 지키고, 응답의 profile로 클라이언트가 받아 간다
        # (src/profile.js의 applyServerSeason — 신뢰도의 trustRev와 같은 방식).
        if prev and int(prev.get("rankSeason", 0) or 0) > profile["rankSeason"]:
            for key in (
                "rankPoints", "rankMatchesPlayed", "rankSeason", "pendingSeasonReset",
                "dormancyMatches", "dormancyPenaltyDays", "dormancyPenaltyLost", "dormancyRecoveryMatches",
            ):
                if key in prev:
                    profile[key] = prev[key]
        server_royal_month = (prev or {}).get("passRoyalMonth", "") or ""
        server_ultimate_month = (prev or {}).get("passUltimateMonth", "") or ""
        if prev and (profile["passRoyalMonth"] != server_royal_month or profile["passUltimateMonth"] != server_ultimate_month):
            # 이 클라이언트는 아직 서버의 로얄 구매를 모른다(구매 응답을 받기 전에 떠난 저장) — 그
            # 루비 개수는 루비를 깎기 전 값일 수 있다. 큰 쪽을 믿으면 쓴 루비가 되살아나므로 작은 쪽을 쓴다.
            profile["rubies"] = min(profile["rubies"], max(0, int(prev.get("rubies", 0) or 0)))
        profile["passRoyalMonth"] = server_royal_month
        profile["passUltimateMonth"] = server_ultimate_month
        profile["passTokenGrants"] = int((prev or {}).get("passTokenGrants", 0) or 0)
        profile["drawGrants"] = int((prev or {}).get("drawGrants", 0) or 0) # 현금 · 관리자 지급 누계는 서버 값
        profile["winStreakGrants"] = int((prev or {}).get("winStreakGrants", 0) or 0)  # 관리자 연승 지급 누계도 서버 값
        profile["levelGrants"] = int((prev or {}).get("levelGrants", 0) or 0)  # 관리자 레벨 지급 · 차감 누계도 서버 값
        profile["levelTakes"] = int((prev or {}).get("levelTakes", 0) or 0)
        for key in ("gemGrants", "gemTakes", "coinGrants"):  # 관리자 보석 · 코인과 시즌 보상 누계도 서버 값
            profile[key] = currency.clamp(currency.parse_amount((prev or {}).get(key, 0) or 0) or 0)
        profile["adminRouletteFilter"] = normalize_roulette_filter((prev or {}).get("adminRouletteFilter"))
        profile["adminDrawFilter"] = normalize_draw_filter((prev or {}).get("adminDrawFilter"))
        profile["adminCheats"] = normalize_admin_cheats((prev or {}).get("adminCheats"))
        # 시즌 프로 · 엘리트 칭호와 테두리는 서버만 준다(season_honors.py) — 보낸 값은 버리고 표에서 다시 채운다. 단 칭호 · 테두리가
        # 시즌 것인데 받은 적이 없으면 뗀다(고쳐 보낸 프로필로 "시즌 1 엘리트"를 달 수 없게).
        try:
            honors = season_honors.honors_of(username)
        except sqlite3.Error:
            honors = normalize_season_honors((prev or {}).get("seasonHonors"))
        profile["seasonHonors"] = honors
        for key in ("title", "frame"):
            if season_honors.owns(honors, profile[key]) is False:
                profile[key] = ""
        # 자기소개는 POST /api/profile/bio로만 바뀐다(비속어 검사) — 프로필 저장이 보낸 값은 버리고 서버에 있던 값을 둔다.
        profile["bio"] = normalize_bio((prev or {}).get("bio"))
        # 산 배경 · 만든 커스텀 배경도 서버만 바꾼다(보석) — 서버에 있던 값을 두고, 고른 배경이 그 안에 없으면 기본으로.
        profile["decoShop"] = normalize_deco_shop((prev or {}).get("decoShop"))
        # 멤버십(결제로만 켜진다) · 매일 보석을 준 날도 서버 값.
        profile["membership"] = membership.normalize((prev or {}).get("membership"))
        if not deco_theme_allowed(profile["profileDeco"]["theme"], profile["decoShop"]):
            profile["profileDeco"]["theme"] = ""
        # 진열장 칸 수는 멤버십 등급까지(4 · 5 · 5) — 멤버십이 끝나 한도가 줄어도 이미 진열해 둔 만큼은 둔다(늘릴 수만 없다).
        prev_showcase = normalize_profile_deco((prev or {}).get("profileDeco"))["showcase"]
        showcase_cap = max(membership.perk(profile, "showcase_max"), len(prev_showcase))
        profile["profileDeco"]["showcase"] = profile["profileDeco"]["showcase"][:showcase_cap]
        if prev:
            # 안티치트 — 저장 전 값과 비교해 비정상적인 증가를 **기록만** 한다(0. 설계/
            # 10. 안티치트.md). 거부하지 않는 이유: 프로필 저장은 그 사람의 모든 진행 상황이라,
            # 판단이 틀렸을 때 막으면 레벨·보석·무기가 사라진다.
            try:
                # 상한으로 잘린 옛 값과 비교한다 — 관리자가 넣은 큰 수가 잘리는 것을 "랭크 포인트가 비정상적으로 움직였다"로 세지 않게.
                anticheat.inspect_profile_change(username, {**prev, "rankPoints": prev_rank_points}, profile)
            except Exception:
                pass  # 검사 실패가 저장을 막아서는 안 된다
        # 저장 직전에 휴면 방지 경계를 따라잡는다(0. 설계/9. 휴면 방지.md). 로그인 때 한 번만
        # 보면, 메뉴를 열어 둔 채 월요일 09:00을 넘긴 세션이 **차감 전 포인트를 그대로 덮어
        # 써서** 차감이 사라진다 — 클라이언트는 프로필 전체를 보내기 때문이다. 여기서
        # 클라이언트가 들고 있던 경계부터 다시 계산하면 그 경우에도 차감이 그대로 남고,
        # 같은 저장을 두 번 해도 결과가 같다(멱등).
        dormancy.advance_profile(profile, time.time() * 1000)
        conn = get_db()
        try:
            conn.execute(
                "UPDATE profiles SET data = ? WHERE username = ?",
                (json.dumps(profile), username),
            )
            # 킬 리더보드의 기간(24시간 ~ 1년) — 총 킬 수가 늘어난 만큼을 이 시각으로 남긴다(leaderboard.py의 kill_log).
            if prev:
                leaderboard.record_kills(conn, username, prev.get("totalKills", 0), profile.get("totalKills", 0))
            conn.commit()
            leaderboard.mark_dirty()  # 레벨 · 랭크 · 연승이 바뀌었을 수 있다 — 다음 리더보드 요청 때 새로 만든다
            skin_owners.mark_dirty()  # 가진 스킨이 바뀌었을 수 있다 — 얼티밋이 몇 개 있는지 다시 센다
        finally:
            conn.close()
        self.send_json(200, {"profile": profile})

    # ── 한 계정 한 곳 접속(presence.py) ─────────────────────────────────
    # 저장된 세션으로 다시 들어올 때(새로고침·재방문) 게임이 먼저 부른다. 다른 기기·브라우저가 플레이 중이면
    # 409 — 게임은 "이미 누가 플레이 중입니다" 화면을 띄우고, 그쪽이 나갈 때까지 몇 초마다 다시 부른다.
    def handle_presence_claim(self):
        username = self.require_auth()
        if username is None:
            return
        data = self.read_json_body()
        if data is None:
            return
        pid = data.get("pid") if isinstance(data, dict) and isinstance(data.get("pid"), str) else None
        if not presence.claim(username, self.bearer_token(), pid):
            self.send_json(409, {"error": ALREADY_PLAYING})
            return
        self.send_json(200, {"ok": True})

    # 창을 닫거나 새로고침할 때 navigator.sendBeacon으로 온다 — 헤더를 못 붙여서 토큰을 본문에 싣는다. 그 페이지가
    # 잡은 자리만 풀므로 토큰이 맞아도 pid가 다르면 아무 일도 없다. 기다리는 쪽이 90초를 기다리지 않게 하는 길이다.
    def handle_presence_leave(self):
        data = self.read_json_body()
        if data is None:
            return
        if isinstance(data, dict) and isinstance(data.get("token"), str) and isinstance(data.get("pid"), str):
            presence.leave(data["token"], data["pid"])
        self.send_json(200, {"ok": True})

    # ── 관리자(접속자 현황·전체 공지·서버 일시정지) ─────────────────────
    def handle_heartbeat(self):
        # 로그인한 유저가 메뉴/상점 등에 머물고 있다는 걸 20초마다 알려준다(src/main.js의
        # sendHeartbeatIfLoggedIn) — match.py의 대기열/방에는 안 잡히는 사람들을 관리자
        # 현황판(handle_admin_online_users)이 보여줄 수 있게 한다.
        username = self.require_auth()
        if username is None:
            return
        # 이 창이 계속 플레이 중이라는 소식이기도 하다(presence.py) — 그 사이 다른 기기가 자리를 잡았으면
        # (이 창이 오래 잠들어 있었다) 이 창은 밀려났다고 알린다.
        pid = None
        if int(self.headers.get("Content-Length", 0) or 0) > 0:
            body = self.read_json_body()
            if body is None:
                return
            pid = body.get("pid") if isinstance(body, dict) and isinstance(body.get("pid"), str) else None
        if not presence.claim(username, self.bearer_token(), pid):
            self.send_json(409, {"error": ALREADY_PLAYING})
            return
        admin.touch(username)
        # 관리자가 신뢰도를 바꿨으면 메뉴에 가만히 있는 사람도 20초 안에 알 수 있게 조정 번호를 같이
        # 준다 — 클라이언트가 자기 번호보다 크면 프로필을 다시 받아 신뢰도만 바꾼다(src/main.js).
        trust_rev = 0
        try:
            conn = get_db()
            try:
                row = conn.execute("SELECT data FROM profiles WHERE username = ?", (username,)).fetchone()
            finally:
                conn.close()
            if row:
                trust_rev = int(json.loads(row["data"]).get("trustRev", 0) or 0)
        except (sqlite3.Error, json.JSONDecodeError, TypeError, ValueError):
            pass
        # 읽지 않은 알림(신고 결과 등, notices.py) — 게임이 메뉴에서 보여 주고 /api/notices/read로 읽음 표시한다.
        try:
            unread = notices.unread(username)
        except sqlite3.Error:
            unread = []
        self.send_json(200, {"ok": True, "trustRev": trust_rev, "notices": unread})

    def handle_notices_read(self):
        username = self.require_auth()
        if username is None:
            return
        data = self.read_json_body()
        if data is None:
            return
        ids = data.get("ids") if isinstance(data, dict) else None
        self.send_json(200, {"ok": True, "read": notices.mark_read(username, ids)})

    # ── 계정 관리 — 비밀번호 · 이름 바꾸기(0. 설계/24. 계정 관리.md) ───────────────────────
    # 둘 다 지금 비밀번호를 다시 받는다 — 켜 둔 창을 누가 잠깐 만져서 계정을 가로채지 못하게.
    def handle_account_password(self):
        username = self.require_auth()
        if username is None:
            return
        data = self.read_json_body()
        if data is None:
            return
        current = data.get("current") if isinstance(data, dict) else None
        new = data.get("next") if isinstance(data, dict) else None
        if not isinstance(current, str) or not current:
            self.send_json(400, {"error": "지금 비밀번호를 입력해 주세요."})
            return
        if not isinstance(new, str) or not (6 <= len(new) <= 100):
            self.send_json(400, {"error": "새 비밀번호는 6~100자여야 합니다."})
            return
        if new == current:
            self.send_json(400, {"error": "새 비밀번호가 지금 비밀번호와 같습니다."})
            return
        token = self.bearer_token()
        conn = get_db()
        try:
            account = conn.execute("SELECT salt, password_hash FROM accounts WHERE username = ?", (username,)).fetchone()
            if not account or not verify_password(current, account["salt"], account["password_hash"]):
                self.send_json(403, {"error": "지금 비밀번호가 올바르지 않습니다."})
                return
            salt, password_hash = make_account_secret(new)
            conn.execute("UPDATE accounts SET salt = ?, password_hash = ? WHERE username = ?", (salt, password_hash, username))
            # 다른 기기 · 브라우저의 로그인은 끊는다 — 비밀번호를 바꾸는 흔한 이유가 "누가 내 계정에 들어온 것 같다"이다.
            # 이 창(지금 세션)은 그대로 둔다.
            cur = conn.execute("DELETE FROM sessions WHERE username = ? AND token != ?", (username, token))
            conn.commit()
            signed_out = cur.rowcount
        finally:
            conn.close()
        presence.release_other_tokens(username, token)
        self.send_json(200, {"ok": True, "signedOut": signed_out})

    def handle_account_rename(self):
        username = self.require_auth()
        if username is None:
            return
        data = self.read_json_body()
        if data is None:
            return
        name = data.get("name") if isinstance(data, dict) else None
        password = data.get("password") if isinstance(data, dict) else None
        if username == ADMIN_USERNAME:
            self.send_json(403, {"error": "관리자 계정은 이름을 바꿀 수 없습니다."})
            return
        if not isinstance(name, str) or not USERNAME_RE.match(name):
            self.send_json(400, {"error": "아이디는 영문/숫자/밑줄 3~20자여야 합니다."})
            return
        if name == username:
            self.send_json(400, {"error": "지금 이름과 같습니다."})
            return
        if not profanity.is_clean(name):
            self.send_json(400, {"error": "아이디에 쓸 수 없는 말이 들어 있습니다. 다른 아이디를 골라 주세요."})
            return
        if name.lower() == ADMIN_USERNAME.lower():
            self.send_json(403, {"error": "쓸 수 없는 아이디입니다. 다른 아이디를 골라 주세요."})
            return
        if not isinstance(password, str) or not password:
            self.send_json(400, {"error": "비밀번호를 입력해 주세요."})
            return
        # 매치 · 대기열 · 친구와 만든 파티 중에는 못 바꾼다 — 방 명단과 결과 기록이 옛 이름으로 남아 어긋난다.
        if match.is_busy(username):
            self.send_json(409, {"error": "매치나 매치 찾기가 끝난 뒤에 바꿔 주세요."})
            return
        my_party = party.party_of(username)
        if my_party and len(my_party["members"]) > 1:
            self.send_json(409, {"error": "파티에서 나온 뒤에 바꿔 주세요."})
            return
        now = time.time()
        conn = get_db()
        try:
            account = conn.execute("SELECT salt, password_hash FROM accounts WHERE username = ?", (username,)).fetchone()
            if not account or not verify_password(password, account["salt"], account["password_hash"]):
                self.send_json(403, {"error": "비밀번호가 올바르지 않습니다."})
                return
            last = rename.last_rename_at(conn, username)
            if last is not None and now - last < rename.RENAME_COOLDOWN_SEC:
                wait_days = max(1, int((rename.RENAME_COOLDOWN_SEC - (now - last)) // 86400) + 1)
                self.send_json(429, {"error": f"이름은 30일에 한 번 바꿀 수 있습니다. {wait_days}일 뒤에 다시 해 주세요.",
                                     "nextAt": int((last + rename.RENAME_COOLDOWN_SEC) * 1000)})
                return
            # 대소문자만 다른 이름도 남의 것이면 막는다(사칭) — 자기 이름의 대소문자만 바꾸는 건 된다.
            taken = conn.execute("SELECT 1 FROM accounts WHERE username = ? COLLATE NOCASE AND username != ?",
                                 (name, username)).fetchone()
            if taken or rename.reserved(conn, name, owner=username, now=now):
                self.send_json(409, {"error": "이미 쓰이고 있는 이름입니다."})
                return
            try:
                rename.rename_everywhere(conn, username, name, now)
                conn.commit()
            except sqlite3.IntegrityError:  # 같은 순간 다른 사람이 그 이름을 가져갔다
                conn.rollback()
                self.send_json(409, {"error": "이미 쓰이고 있는 이름입니다."})
                return
        finally:
            conn.close()
        # 혼자 있는 파티 방은 닫는다(방 열쇠가 옛 이름이다).
        if my_party:
            party.leave(username)
        presence.rename(username, name)
        admin.rename_seen(username, name)
        leaderboard.mark_dirty()
        print(f"[계정] 이름 바꿈: {username} → {name}", flush=True)
        self.send_json(200, {"ok": True, "username": name, "nextAt": int((now + rename.RENAME_COOLDOWN_SEC) * 1000)})

    # 사용자 요청 — "일반인들은 웹사이트로 로그인시에 접속자 현황만 볼수 있게" — 관리자가
    # ── 친구 (0. 설계/11. 친구.md) ────────────────────────
    # 지금 접속 중인 아이디 집합 — 친구 목록에 "접속 중"을 표시하는 데 쓴다. 매치 중인
    # 사람(match.py의 대기열·방)과 메뉴에 있는 사람(admin.py의 하트비트)을 합친다,
    # handle_admin_online_users와 같은 방식이다.
    def _online_usernames(self):
        return admin.online_usernames() | {s["username"] for s in match.active_sessions()}

    # 아이디 목록 → {아이디: 랭크포인트}. 친구 목록에 상대 랭크를 보여주기 위한 것이라
    # 랭크 "이름"은 보내지 않는다 — 번역은 클라이언트(src/language.js)가 한다.
    def _rank_points_for(self, names):
        if not names:
            return {}
        conn = get_db()
        try:
            marks = ",".join("?" * len(names))
            rows = conn.execute(
                f"SELECT username, data FROM profiles WHERE username IN ({marks})",
                tuple(names),
            ).fetchall()
        finally:
            conn.close()
        result = {}
        for row in rows:
            try:
                result[row["username"]] = json.loads(row["data"]).get("rankPoints", 0)
            except (ValueError, TypeError):
                result[row["username"]] = 0
        return result

    # 아이디 목록 → {아이디: {"status": "queue"|"match", "live": {...}}} — 친구 목록에 "매치 찾는
    # 중"·"대전 중(스코어)"을 보여 주고 관전 버튼을 붙이기 위한 것이다(0. 설계/12. 전적과 관전.md).
    # 메뉴에만 있는 사람은 여기 없고 online으로만 잡힌다.
    def _status_for(self, names):
        wanted = set(names)
        result = {}
        for s in match.active_sessions():
            if s["username"] in wanted and s["username"] not in result:
                result[s["username"]] = {"status": s["status"]}
        for name, entry in result.items():
            if entry["status"] == "match":
                entry["live"] = match.live_info(name)
        return result

    def handle_friends_overview(self):
        username = self.require_auth()
        if username is None:
            return
        data = friends.overview(username, self._online_usernames(), self._rank_points_for,
                                status_lookup=self._status_for)
        self.send_json(200, data)

    # ── 전적 (0. 설계/12. 전적과 관전.md) ───────────────────────────────
    # GET /api/matches?username=<이름>&kind=all|pvp|ai — 그 사람의 끝난 매치·요약·지금 하고 있는
    # 매치(관전용). 리더보드처럼 누구의 전적이든 볼 수 있다(닉네임·스코어·처치 수뿐이다).
    def handle_matches_history(self):
        me = self.require_auth()
        if me is None:
            return
        query = parse_qs(urlsplit(self.path).query)
        target = ((query.get("username") or [me])[0] or me).strip()[:40]
        kind = (query.get("kind") or ["all"])[0]
        conn = get_db()
        try:
            row = conn.execute(
                "SELECT a.username, p.data FROM accounts a LEFT JOIN profiles p ON p.username = a.username"
                " WHERE a.username = ?",
                (target,),
            ).fetchone()
        finally:
            conn.close()
        if not row:
            self.send_json(404, {"error": "그런 플레이어가 없습니다."})
            return
        try:
            profile_data = json.loads(row["data"] or "{}")
        except (ValueError, TypeError):
            profile_data = {}
        rank_points = profile_data.get("rankPoints", 0) if isinstance(profile_data, dict) else 0
        # 전적 공개 범위(사용자 요청 — "설정에서 남이 전투 기록 보는거 막을수 있고") — 본인 · 관리자는 늘 본다. 막혔으면 머리(이름 ·
        # 랭크 · 클럽)만 주고 매치 · 요약 · 지금 하는 매치(관전 카드)는 주지 않는다.
        privacy = normalize_history_privacy(profile_data.get("historyPrivacy") if isinstance(profile_data, dict) else None)
        owner = row["username"]
        allowed = (
            owner == me or privacy == "all" or self._is_admin_session()
            or (privacy == "friends" and friends.are_friends(me, owner))
        )
        if not allowed:
            self.send_json(200, {
                "username": target,
                "rankPoints": rank_points,
                "club": clubs.club_of(owner),
                "rankPosition": leaderboard.rank_positions([owner]).get(owner),
                "online": target in self._online_usernames(),
                "live": None,
                "canSpectate": False,
                "private": privacy,
                "deco": public_deco(profile_data),
                "matches": [],
                "summary": {},
            })
            return
        data = matches.history(target, kind=kind if kind in ("pvp", "normal", "ai") else None)
        live = match.live_info(target)
        self.send_json(200, {
            "username": target,
            "rankPoints": rank_points,
            # 공개 범위 — 내 전적이면 화면이 "친구에게만 공개" 같은 표시를 붙인다.
            "privacy": privacy if owner == me else None,
            # 그 사람의 클럽(이름 · 엠블럼 · 등급) — 전적 머리에 띄운다(0. 설계/17. 클럽.md "프로필과 전적"). 없으면 None.
            "club": clubs.club_of(row["username"]),
            # 리더보드 등수 — 전적 머리의 랭크를 랭크전 창과 같은 기준(엘리트 · 프로 · 듀얼 5)으로 그리게 한다.
            "rankPosition": leaderboard.rank_positions([row["username"]]).get(row["username"]),
            "online": target in self._online_usernames(),
            "live": live,
            "canSpectate": bool(live and live["spectatable"] and target != me
                                and me not in {m["username"] for t in live["teams"].values() for m in t}),
            # 프로필 꾸미기(배경 테마 · 진열장 · 자기소개) — 전적 머리를 그 사람의 프로필처럼 꾸민다.
            "deco": public_deco(profile_data),
            **data,
        })

    # POST /api/matches/ai — AI 일반 매치·관리자 봇 랭크 매치는 서버를 거치지 않으므로 끝난 뒤
    # 클라이언트가 한 줄을 남긴다. 혼자 하는 연습 모드는 보내지 않는다.
    def handle_record_ai_match(self):
        username = self.require_auth()
        if username is None:
            return
        data = self.read_json_body()
        if data is None:
            return
        conn = get_db()
        try:
            row = conn.execute("SELECT data FROM profiles WHERE username = ?", (username,)).fetchone()
        finally:
            conn.close()
        try:
            rank_points = json.loads(row["data"]).get("rankPoints", 0) if row else 0
        except (ValueError, TypeError):
            rank_points = 0
        match_id = matches.record_ai(username, data.get("result") if isinstance(data, dict) else None, rank_points)
        if not match_id:
            self.send_json(400, {"error": "기록할 수 없는 결과입니다."})
            return
        self.send_json(200, {"id": match_id})

    # 친구 관련 POST는 전부 {"username": ...} 하나만 받는다 — 본문을 읽고 그 이름을
    # 꺼내는 부분이 같아서 한곳에 모았다. 실패하면 응답을 보내고 None을 돌려준다.
    def _friend_target(self):
        data = self.read_json_body()
        if data is None:
            return None
        target = data.get("username") if isinstance(data, dict) else None
        if not isinstance(target, str) or not target.strip():
            self.send_json(400, {"error": "아이디를 입력해 주세요."})
            return None
        return target.strip()

    # 친구 관계를 바꾸는 네 요청(신청/수락/거절/삭제)은 모두 "로그인 확인 → 대상 읽기 →
    # friends.py 호출 → 오류면 400"이 같다. action만 다르다.
    def _friend_action(self, action):
        username = self.require_auth()
        if username is None:
            return
        target = self._friend_target()
        if target is None:
            return
        result = action(username, target)
        if "error" in result:
            self.send_json(400, result)
            return
        # 바뀐 뒤의 목록을 함께 돌려준다 — 화면이 곧바로 다시 조회하지 않아도 되게 한다
        # (사용자 확정 "새로고침 안해도 바로 반영되게"와 같은 이유다).
        result["overview"] = friends.overview(
            username, self._online_usernames(), self._rank_points_for
        )
        self.send_json(200, result)

    def handle_friends_search(self):
        username = self.require_auth()
        if username is None:
            return
        data = self.read_json_body()
        if data is None:
            return
        query = data.get("query") if isinstance(data, dict) else None
        result = friends.search(
            username,
            query if isinstance(query, str) else "",
            self._online_usernames(),
            self._rank_points_for,
        )
        self.send_json(400 if "error" in result else 200, result)

    def handle_friends_suggest(self):
        username = self.require_auth()
        if username is None:
            return
        data = self.read_json_body()
        if data is None:
            return
        teammates = data.get("teammates") if isinstance(data, dict) else None
        if not isinstance(teammates, list):
            self.send_json(400, {"error": "아군 목록이 필요합니다."})
            return
        self.send_json(200, friends.suggest(username, teammates))

    def handle_friends_hide_suggestion(self):
        username = self.require_auth()
        if username is None:
            return
        target = self._friend_target()
        if target is None:
            return
        friends.hide_suggestion(username, target)
        self.send_json(200, {
            "ok": True,
            "overview": friends.overview(
                username, self._online_usernames(), self._rank_points_for
            ),
        })

    # ── 클럽 (0. 설계/17. 클럽.md, 3. 서버/clubs.py) ────────────────────────────────
    # GET /api/club — 내 클럽(구성원 · 클럽장이면 받은 가입 신청) 또는 내가 넣어 둔 신청.
    # POST /api/club/<동작> — list · create · join · cancel · leave · kick · role · transfer · accept · decline · settings.
    # 등급(클럽장 · 부클럽장 · 운영진 · 멤버)과 권한 판정은 clubs.py가 한다.
    # 바꾸는 요청은 전부 바뀐 뒤의 overview를 함께 돌려준다(친구와 같다 — 새로고침 없이 반영). create는 보석을 깎은
    # 프로필(profile)도 함께 준다 — 클라이언트가 adoptServerProfile로 받아들인다(보석 상품 구매와 같은 길).
    def _club_overview(self, username):
        return clubs.overview(username, self._online_usernames(), self._rank_points_for, leaderboard.rank_positions)

    # POST /api/club-tags {names} — 이름 → 클럽 태그(없으면 ""). 게임이 화면에 보이는 이름을 모아 묻고 "태그/ 이름"으로 그린다
    # (src/clubTag.js). 친구 · 리더보드 · 전적 · 관전 같은 응답마다 태그를 싣는 대신 한 곳에서 준다. 한 번에 200개까지.
    def handle_club_tags(self):
        username = self.require_auth()
        if username is None:
            return
        data = self.read_json_body()
        if data is None:
            return
        names = data.get("names") if isinstance(data, dict) else None
        if not isinstance(names, list):
            self.send_json(400, {"error": "잘못된 요청입니다."})
            return
        wanted = [n for n in names[:200] if isinstance(n, str) and len(n) <= 20]
        # frames — 단 테두리(시즌 프로 · 엘리트, season_honors.py). 게임이 그 사람의 아바타에 테두리를 그린다(src/clubTag.js).
        # marks — 멤버십 전용 마크(membership.py). 게임이 이름 옆에 그린다(src/clubTag.js).
        self.send_json(200, {"tags": clubs.tag_map(wanted), "frames": season_honors.frames_of(wanted), "marks": membership.marks_of(wanted)})

    def handle_club_overview(self):
        username = self.require_auth()
        if username is None:
            return
        self.send_json(200, self._club_overview(username))

    def handle_club(self, action):
        username = self.require_auth()
        if username is None:
            return
        data = self.read_json_body()
        if data is None:
            return
        if not isinstance(data, dict):
            data = {}

        def text(key):
            value = data.get(key)
            return value.strip() if isinstance(value, str) else ""

        club_id = data.get("clubId")
        if isinstance(club_id, bool) or not isinstance(club_id, int):
            club_id = None
        if action == "list":
            self.send_json(200, clubs.list_clubs(username, text("query")[:40]))
            return
        if action == "create":
            result = clubs.create(username, data.get("name"), data.get("description"),
                                  data.get("badge"), data.get("color"), data.get("joinMode"), data.get("tag"))
        elif action == "join":
            result = clubs.join(username, club_id)
        elif action == "cancel":
            result = clubs.cancel_request(username, club_id)
        elif action == "leave":
            result = clubs.leave(username)
        elif action == "kick":
            result = clubs.kick(username, text("username"))
        elif action == "role":
            result = clubs.set_role(username, text("username"), text("role"))
        elif action == "transfer":
            result = clubs.transfer(username, text("username"))
        elif action == "accept":
            result = clubs.accept(username, text("username"))
        elif action == "decline":
            result = clubs.decline(username, text("username"))
        elif action == "settings":
            result = clubs.update_settings(username, data.get("description"), data.get("joinMode"),
                                           data.get("badge"), data.get("color"), data.get("tag"))
        else:
            self.send_json(404, {"error": "없는 요청입니다."})
            return
        if "error" in result:
            self.send_json(400, result)
            return
        result["overview"] = self._club_overview(username)
        self.send_json(200, result)

    # ── 방(파티)과 초대 (0. 설계/11. 친구.md "초대와 방", 3. 서버/party.py) ──────────
    # 경로 하나에 동작 이름만 바뀌는 POST 묶음이다. 본문은 {"username"}·{"from"}·{"teamSize"}·
    # {"ready"} 중 그 동작에 필요한 것만 쓴다. poll은 메뉴에 있는 동안 3초마다 와서 하트비트도
    # 겸한다(접속 중 표시가 끊기지 않게).
    def handle_party(self, action):
        username = self.require_auth()
        if username is None:
            return
        data = self.read_json_body()
        if data is None:
            return
        if not isinstance(data, dict):
            data = {}

        def text(key):
            value = data.get(key)
            return value.strip() if isinstance(value, str) else ""

        online = self._online_usernames
        if action == "poll":
            admin.touch(username)
            # rankedReady — 랭크전까지 같이 찾을 수 있나(신뢰도·이탈 페널티). 없으면 ready를 그대로 쓴다.
            ranked_ready = data.get("rankedReady")
            result = party.poll(username, bool(data.get("ready")),
                                None if ranked_ready is None else bool(ranked_ready))
        elif action == "create":
            result = party.create(username)
        elif action == "invite":
            result = party.invite(
                username, text("username"), friends.are_friends, lambda name: name in online()
            )
        elif action == "cancel-invite":
            result = party.cancel_invite(username, text("username"))
        elif action == "accept":
            result = party.accept(username, text("from"))
        elif action == "decline":
            result = party.decline(username, text("from"))
        elif action == "leave":
            result = party.leave(username)
        elif action == "kick":
            result = party.kick(username, text("username"))
        elif action == "search":
            team_size = data.get("teamSize")
            result = party.start_search(username, team_size if isinstance(team_size, int) else 0,
                                        data.get("mode") if data.get("mode") in ("ranked", "normal") else "ranked")
        elif action == "search-cancel":
            result = party.cancel_search(username, "declined")
        else:
            self.send_json(404, {"error": "없는 요청입니다."})
            return
        self.send_json(400 if "error" in result else 200, result)

    # 아니어도 로그인만 했으면 볼 수 있다. 일시정지·공지·차단 등 실제 조작은 여전히 각
    # 핸들러가 require_admin()으로 따로 막는다.
    def handle_admin_online_users(self):
        username = self.require_auth()
        if username is None:
            return
        sessions = {s["username"]: s for s in match.active_sessions()}
        names = admin.online_usernames() | set(sessions)
        users = [
            {
                "username": name,
                "status": sessions[name]["status"] if name in sessions else "menu",
                "teamSize": sessions.get(name, {}).get("teamSize"),
            }
            for name in names
        ]
        users.sort(key=lambda u: u["username"])
        self.send_json(200, {
            "users": users,
            "total": len(users),
            "queueCount": sum(1 for s in sessions.values() if s["status"] == "queue"),
            "matchCount": sum(1 for s in sessions.values() if s["status"] == "match"),
        })

    # 위 handle_admin_online_users와 같은 이유로 관리자 전용이 아니다.
    def handle_admin_stats(self):
        username = self.require_auth()
        if username is None:
            return
        conn = get_db()
        try:
            total = conn.execute("SELECT COUNT(*) AS c FROM accounts").fetchone()["c"]
            signups_today = conn.execute(
                "SELECT COUNT(*) AS c FROM accounts WHERE substr(created_at, 1, 10) = ?", (today_kst(),)
            ).fetchone()["c"]
        finally:
            conn.close()
        self.send_json(200, {"totalAccounts": total, "signupsToday": signups_today})

    def handle_admin_create_announcement(self):
        username = self.require_admin()
        if username is None:
            return
        data = self.read_json_body()
        if data is None:
            return
        result, error = admin.create_announcement(username, data.get("message") if isinstance(data, dict) else None)
        if error:
            self.send_json(400, {"error": error})
            return
        self.send_json(201, {"announcement": result})

    def handle_admin_clear_announcement(self):
        username = self.require_admin()
        if username is None:
            return
        admin.clear_announcement()
        self.send_json(200, {"ok": True})

    def handle_admin_pause(self):
        username = self.require_admin()
        if username is None:
            return
        data = self.read_json_body()
        if data is None:
            return
        if not isinstance(data, dict):
            self.send_json(400, {"error": "잘못된 요청입니다."})
            return
        paused = bool(data.get("paused"))
        message = data.get("message") if isinstance(data.get("message"), str) else ""
        state = admin.set_paused(paused, message, username)
        # 예약 점검이 진행 중일 때 관리자가 직접 풀면 그 예약은 끝난 것이다 — 안 그러면 다음 2초에 다시 멈추지는 않지만
        # 끝나는 시각에 또 "해제"를 하고, 메뉴에도 예약이 남는다.
        sched = admin.schedule_state()
        if not paused and sched and sched.get("started"):
            admin.cancel_schedule()
        # 일시정지를 "켤" 때만 지금 대기열/방에 있는 연결에 알린다 — 끌 때는 알릴 대상이
        # 없다(끊겼던 클라이언트는 각자 /api/server-status 폴링으로 복귀를 감지한다).
        if paused:
            match.broadcast_pause(state["message"])
        self.send_json(200, state)

    # 점검 예고(4. 배포/README.md "배포") — 새 매치를 막고 대기열을 비운 뒤, 진행 중인 매치가 끝나기를 기다린다. minutes는
    # 게임 화면에 보여 줄 "최대 기다리는 시간"(1 ~ 60분)이다 — 그 시간이 지나면 배포 스크립트가 남은 매치째로 서버를 다시 띄운다.
    def handle_admin_maintenance(self):
        username = self.require_admin()
        if username is None:
            return
        data = self.read_json_body()
        if data is None:
            return
        minutes = data.get("minutes", 5)
        if not isinstance(minutes, (int, float)) or isinstance(minutes, bool):
            self.send_json(400, {"error": "기다릴 시간(분)을 숫자로 넣어 주세요."})
            return
        message = data.get("message") if isinstance(data.get("message"), str) else ""
        state = admin.start_maintenance(minutes, message, username)
        match.drain_waiting()
        self.send_json(200, {"maintenance": state, "activeMatches": match.active_match_count()})

    def handle_admin_maintenance_cancel(self):
        username = self.require_admin()
        if username is None:
            return
        admin.cancel_maintenance()
        self.send_json(200, {"maintenance": None, "activeMatches": match.active_match_count(), "schedule": admin.schedule_state()})

    # 점검 예약 — startAt(epoch ms, 관리자 브라우저가 고른 시각) · minutes(점검 시간) · message(선택). 진행은 maintenance_tick이 한다.
    def handle_admin_schedule_maintenance(self):
        username = self.require_admin()
        if username is None:
            return
        data = self.read_json_body()
        if data is None:
            return
        message = data.get("message") if isinstance(data.get("message"), str) else ""
        state, error = admin.schedule_maintenance(data.get("startAt"), data.get("minutes"), message, username)
        if error:
            self.send_json(400, {"error": error})
            return
        maintenance_tick()  # 10분 안쪽으로 예약했으면 점검 예고를 바로 건다
        self.send_json(200, {"maintenance": admin.maintenance_state(), "activeMatches": match.active_match_count(),
                             "schedule": admin.schedule_state()})

    # 예약 취소 — 예약이 건 점검 예고 · 일시정지도 함께 거둔다(관리자가 직접 건 것과 구분하지 않는다).
    def handle_admin_cancel_schedule(self):
        username = self.require_admin()
        if username is None:
            return
        sched = admin.schedule_state()
        admin.cancel_schedule()
        if sched and sched.get("drainStarted") and not sched.get("started"):
            admin.cancel_maintenance()
        if sched and sched.get("started") and admin.is_paused():
            admin.set_paused(False, "", username)
        self.send_json(200, {"maintenance": admin.maintenance_state(), "activeMatches": match.active_match_count(),
                             "schedule": None})

    # 플레이어 신고(0. 설계/22. 신고.md) — 같이 한 매치의 사람만, 매치마다 한 번.
    def handle_report_player(self):
        username = self.require_auth()
        if username is None:
            return
        data = self.read_json_body()
        if data is None:
            return
        result, error = reports.create(username, data.get("target"), data.get("reason"), data.get("note"), data.get("matchId"))
        if error:
            self.send_json(400, {"error": error})
            return
        self.send_json(201, result)

    def handle_admin_resolve_report(self):
        username = self.require_admin()
        if username is None:
            return
        data = self.read_json_body()
        if data is None:
            return
        error = reports.resolve(data.get("id"), data.get("status"), username)
        if error:
            self.send_json(400, {"error": error})
            return
        self.send_json(200, reports.listing(data.get("view") if data.get("view") in ("open", "all") else "open"))

    def handle_admin_kick(self):
        username = self.require_admin()
        if username is None:
            return
        data = self.read_json_body()
        if data is None:
            return
        target = data.get("username") if isinstance(data, dict) else None
        if not isinstance(target, str) or not target:
            self.send_json(400, {"error": "잘못된 요청입니다."})
            return
        if target == ADMIN_USERNAME:
            # 관리자 계정이 하나뿐이라, 실수로 이 계정을 강제 로그아웃하면 관리자 페이지
            # 자체에 다시 들어갈 방법이 없어진다(사용자 확인 — "wkjwjn 계정은 강제
            # 로그아웃 못 시키게"). 이미 로그인된 다른 관리자 세션이 있어도 막는다.
            self.send_json(400, {"error": "관리자 계정은 강제 로그아웃할 수 없습니다."})
            return
        conn = get_db()
        try:
            conn.execute("DELETE FROM sessions WHERE username = ?", (target,))
            conn.commit()
        finally:
            conn.close()
        presence.release_user(target)
        self.send_json(200, {"ok": True})

    # 비밀번호를 잊은 사람 — 관리자가 임시 비밀번호를 만들어 준다(0. 설계/24. 계정 관리.md). 이메일이 없는 게임이라
    # 본인 확인은 관리자가 따로 한다. 그 계정의 모든 로그인을 끊고, 임시 비밀번호는 응답으로 한 번만 보여 준다(저장하지 않는다).
    # 받은 사람은 로그인한 뒤 설정 → 계정에서 바로 바꾸면 된다.
    def handle_admin_reset_password(self):
        username = self.require_admin()
        if username is None:
            return
        data = self.read_json_body()
        if data is None:
            return
        target = data.get("username") if isinstance(data, dict) else None
        if not isinstance(target, str) or not target:
            self.send_json(400, {"error": "잘못된 요청입니다."})
            return
        if target == ADMIN_USERNAME:
            self.send_json(400, {"error": "관리자 계정의 비밀번호는 여기서 바꿀 수 없습니다."})
            return
        # 헷갈리는 글자(0 · O · 1 · l · I)는 뺐다 — 사람이 보고 옮겨 적는다.
        alphabet = "abcdefghjkmnpqrstuvwxyz23456789"
        temp = "".join(secrets.choice(alphabet) for _ in range(10))
        salt, password_hash = make_account_secret(temp)
        conn = get_db()
        try:
            cur = conn.execute("UPDATE accounts SET salt = ?, password_hash = ? WHERE username = ?", (salt, password_hash, target))
            if cur.rowcount == 0:
                self.send_json(404, {"error": "없는 계정입니다."})
                return
            conn.execute("DELETE FROM sessions WHERE username = ?", (target,))
            conn.commit()
        finally:
            conn.close()
        presence.release_user(target)
        print(f"[계정] 임시 비밀번호 발급: {target} (관리자 {username})", flush=True)
        self.send_json(200, {"ok": True, "username": target, "password": temp})

    # 등록한 이메일을 더 쓸 수 없게 된 사람의 2단계 인증을 관리자가 끈다(0. 설계/24. 계정 관리.md "2단계 인증") — 임시 비밀번호와
    # 같이, 본인인지 따로 확인한 뒤에만. 끄면 비밀번호만으로 들어오고, 설정에서 새 주소로 다시 켤 수 있다.
    def handle_admin_two_factor_off(self):
        username = self.require_admin()
        if username is None:
            return
        data = self.read_json_body()
        if data is None:
            return
        target = data.get("username") if isinstance(data, dict) else None
        if not isinstance(target, str) or not target:
            self.send_json(400, {"error": "잘못된 요청입니다."})
            return
        conn = get_db()
        try:
            exists = conn.execute("SELECT 1 FROM accounts WHERE username = ?", (target,)).fetchone()
        finally:
            conn.close()
        if not exists:
            self.send_json(404, {"error": "없는 계정입니다."})
            return
        was_on = two_factor.email_of(target) is not None
        two_factor.disable(target)
        if was_on:
            print(f"[2단계 인증] {target} — 관리자 {username}가 껐습니다", flush=True)
        self.send_json(200, {"ok": True, "username": target, "wasOn": was_on})

    # 멤버십 지급 · 해제(사용자 요청 — "관리자 페이지에서 멤버십을 줄수 있다", 0. 설계/26. 멤버십.md "관리자 지급").
    # action: lookup(지금 상태만) · give {tier, days}(그 등급을 days일 늘린다 — 남아 있으면 그 끝에서, 산 것과 같게 오늘 몫 보석도) ·
    # revoke {tier}(그 등급을 지금 끝낸다). 접속 중인 게임은 다음 프로필 조회에서 받는다(src/profile.js의 syncServerOwnedState).
    # 게임의 저장과 겹쳐도 어느 한쪽이 지워지지 않게 한 트랜잭션에서 읽고 쓴다(저장은 서버의 membership 값을 둔다).
    def handle_admin_membership(self, action):
        username = self.require_admin()
        if username is None:
            return
        data = self.read_json_body()
        if data is None:
            return
        data = data if isinstance(data, dict) else {}
        target = data.get("username")
        tier = data.get("tier") if isinstance(data.get("tier"), str) else None
        days = data.get("days", membership.TIERS[tier]["days"] if tier in membership.TIERS else None)
        if not isinstance(target, str) or not target.strip():
            self.send_json(400, {"error": "아이디를 입력해 주세요."})
            return
        target = target.strip()
        if action != "lookup" and tier not in membership.TIERS:
            self.send_json(400, {"error": "등급을 골라 주세요(프리미엄 · 프로)."})
            return
        if action == "give" and (not isinstance(days, int) or isinstance(days, bool) or not 1 <= days <= ADMIN_MEMBERSHIP_MAX_DAYS):
            self.send_json(400, {"error": f"일 수는 1~{ADMIN_MEMBERSHIP_MAX_DAYS} 사이의 정수로 입력해 주세요."})
            return
        conn = get_db()
        try:
            conn.execute("BEGIN IMMEDIATE")
            row = conn.execute("SELECT data FROM profiles WHERE username = ?", (target,)).fetchone()
            if not row:
                conn.rollback()
                self.send_json(404, {"error": "그 아이디의 계정을 찾을 수 없습니다."})
                return
            profile = json.loads(row["data"] or "{}")
            extra = {}
            if action == "give":
                membership.grant(profile, tier, days=days)
                extra["dailyGems"] = membership.daily_grant(profile)
            elif action == "revoke":
                extra["wasOn"] = membership.revoke(profile, tier)
            if action == "lookup":
                conn.rollback()
            else:
                conn.execute("UPDATE profiles SET data = ? WHERE username = ?", (json.dumps(profile), target))
                conn.commit()
        except Exception:
            conn.rollback()
            raise
        finally:
            conn.close()
        if action != "lookup":
            what = f"{tier} {days}일 지급" if action == "give" else f"{tier} 해제"
            print(f"[멤버십] {target} — 관리자 {username}가 {what}", flush=True)
        m = membership.normalize(profile.get("membership"))
        self.send_json(200, {
            "username": target,
            "tier": membership.tier_of(profile),
            "premiumUntil": m["premiumUntil"],
            "proUntil": m["proUntil"],
            "now": membership.now_ms(),
            **extra,
        })

    # "강제 로그아웃"과 달리 지정한 기간 동안 로그인 자체를 막는다(사용자 요청 — "플레이어를
    # 원하는 기간동안 차단할수 있는 기능"). 이미 로그인돼 있던 세션도 같이 끊는다 — 기간
    # 시작부터 바로 접속이 막히게 하려는 것이다(require_auth가 이후 매 요청에서도 다시
    # 검사하므로, 혹시 지워지지 않은 다른 세션이 있어도 다음 요청에서 막힌다).
    def handle_admin_ban(self):
        username = self.require_admin()
        if username is None:
            return
        data = self.read_json_body()
        if data is None:
            return
        if not isinstance(data, dict):
            self.send_json(400, {"error": "잘못된 요청입니다."})
            return
        target = data.get("username")
        if not isinstance(target, str) or not target:
            self.send_json(400, {"error": "잘못된 요청입니다."})
            return
        if target == ADMIN_USERNAME:
            self.send_json(400, {"error": "관리자 계정은 차단할 수 없습니다."})
            return
        result, error = admin.ban_user(target, data.get("durationMinutes"), data.get("reason"), username)
        if error:
            self.send_json(400, {"error": error})
            return
        conn = get_db()
        try:
            conn.execute("DELETE FROM sessions WHERE username = ?", (target,))
            conn.commit()
        finally:
            conn.close()
        presence.release_user(target)
        self.send_json(200, {"ban": result})

    def handle_admin_unban(self):
        username = self.require_admin()
        if username is None:
            return
        data = self.read_json_body()
        if data is None:
            return
        target = data.get("username") if isinstance(data, dict) else None
        if not isinstance(target, str) or not target:
            self.send_json(400, {"error": "잘못된 요청입니다."})
            return
        admin.unban_user(target)
        self.send_json(200, {"ok": True})

    # 관리자 페이지의 랭크 포인트 조정 — 처음엔 관리자 자신(wkjwjn)만 대상이었는데(새 랭크
    # 배지를 매치 없이 미리 보기용), 사용자 요청으로 "다른 사람의 티어도 오르락 내리락
    # 하게"로 넓어졌다. 그래서 대상 계정을 body의 username으로 받는다 — require_admin()은
    # "호출한 사람이 관리자인지"만 보장하고, 그 관리자가 누구를 조작할지는 이제 자유다.
    def handle_admin_rank_lookup(self):
        username = self.require_admin()
        if username is None:
            return
        data = self.read_json_body()
        if data is None:
            return
        target = data.get("username") if isinstance(data, dict) else None
        if not isinstance(target, str) or not target:
            self.send_json(400, {"error": "아이디를 입력해 주세요."})
            return
        conn = get_db()
        try:
            row = conn.execute("SELECT data FROM profiles WHERE username = ?", (target,)).fetchone()
        finally:
            conn.close()
        if not row:
            self.send_json(404, {"error": "그 아이디의 계정을 찾을 수 없습니다."})
            return
        profile = json.loads(row["data"])
        self.send_json(200, {"username": target, "rankPoints": ranks.clamp_rank_points(profile.get("rankPoints", 0)) or 0})

    # ── 신뢰도 조정(사용자 요청 — "관리자 페이지에서 신뢰도 조정할 수 있게") ──────────────
    # 0. 설계/8. 신뢰도.md "관리자 조정". 조회는 지금 값 셋(신뢰도·이탈 기록·연속 완주)을, 설정은
    # 신뢰도를 0~100 사이 값으로 **바꾼다**(더하기가 아니다 — 랭크 포인트 조정과 같은 방식).
    def _admin_trust_view(self, target, profile):
        return {
            "username": target,
            "trust": int(profile.get("trust", TRUST_MAX)),
            "trustLeaveCount": int(profile.get("trustLeaveCount", 0) or 0),
            "trustCleanStreak": int(profile.get("trustCleanStreak", 0) or 0),
        }

    def handle_admin_trust_lookup(self):
        username = self.require_admin()
        if username is None:
            return
        data = self.read_json_body()
        if data is None:
            return
        target = data.get("username") if isinstance(data, dict) else None
        if not isinstance(target, str) or not target:
            self.send_json(400, {"error": "아이디를 입력해 주세요."})
            return
        conn = get_db()
        try:
            row = conn.execute("SELECT data FROM profiles WHERE username = ?", (target,)).fetchone()
        finally:
            conn.close()
        if not row:
            self.send_json(404, {"error": "그 아이디의 계정을 찾을 수 없습니다."})
            return
        self.send_json(200, self._admin_trust_view(target, json.loads(row["data"])))

    # {username, trust, reset}. reset이면 100으로 되돌리면서 이탈 기록·연속 완주까지 0으로 —
    # 처음 상태 그대로다. trust만 주면 그 값으로 바꾸고, 100이 되면 게임 규칙("100까지 돌아오면
    # 이탈 기록이 0")과 같게 이탈 기록도 0으로 둔다. 접속 중인 사람의 클라이언트가 옛 값으로
    # 덮지 못하게 trustRev를 올린다(handle_save_profile).
    def handle_admin_set_trust(self):
        username = self.require_admin()
        if username is None:
            return
        data = self.read_json_body()
        if data is None:
            return
        target = data.get("username") if isinstance(data, dict) else None
        reset = bool(data.get("reset")) if isinstance(data, dict) else False
        value = TRUST_MAX if reset else (data.get("trust") if isinstance(data, dict) else None)
        if not isinstance(target, str) or not target:
            self.send_json(400, {"error": "아이디를 입력해 주세요."})
            return
        if not isinstance(value, (int, float)) or isinstance(value, bool) or not (0 <= value <= TRUST_MAX):
            self.send_json(400, {"error": f"0~{TRUST_MAX} 사이의 숫자를 입력해 주세요."})
            return
        value = int(round(value))
        conn = get_db()
        try:
            row = conn.execute("SELECT data FROM profiles WHERE username = ?", (target,)).fetchone()
            if not row:
                self.send_json(404, {"error": "그 아이디의 계정을 찾을 수 없습니다."})
                return
            profile = json.loads(row["data"])
            before = int(profile.get("trust", TRUST_MAX))
            profile["trust"] = value
            if reset or value >= TRUST_MAX:
                profile["trustLeaveCount"] = 0
            if reset:
                profile["trustCleanStreak"] = 0
            profile["trustRev"] = int(profile.get("trustRev", 0) or 0) + 1
            conn.execute("UPDATE profiles SET data = ? WHERE username = ?", (json.dumps(profile), target))
            conn.commit()
        finally:
            conn.close()
        self.send_json(200, {**self._admin_trust_view(target, profile), "before": before})

    def handle_admin_rank_set(self):
        username = self.require_admin()
        if username is None:
            return
        data = self.read_json_body()
        if data is None:
            return
        target = data.get("username") if isinstance(data, dict) else None
        rank_points = data.get("rankPoints") if isinstance(data, dict) else None
        if not isinstance(target, str) or not target:
            self.send_json(400, {"error": "아이디를 입력해 주세요."})
            return
        # 숫자 또는 숫자 문자열(관리자 페이지는 16자리가 넘으면 문자열로 보낸다 — 브라우저 숫자가 끝자리를 잃지 않게).
        parsed = ranks.clamp_rank_points(rank_points)
        if parsed is None or (isinstance(rank_points, (int, float)) and rank_points < 0):
            self.send_json(400, {"error": "0 이상의 정수를 입력해 주세요."})
            return
        raw_digits = rank_points.strip().lstrip("0") if isinstance(rank_points, str) else None
        if (raw_digits is not None and len(raw_digits) > ranks.MAX_DIGITS) or (not isinstance(rank_points, str) and rank_points > ranks.MAX_RANK_POINTS):
            self.send_json(400, {"error": f"랭크 포인트는 {ranks.MAX_DIGITS}자리(10^{ranks.MAX_DIGITS} - 1)까지입니다."})
            return
        rank_points = parsed
        conn = get_db()
        try:
            row = conn.execute("SELECT data FROM profiles WHERE username = ?", (target,)).fetchone()
            if not row:
                self.send_json(404, {"error": "그 아이디의 계정을 찾을 수 없습니다."})
                return
            profile = json.loads(row["data"])
            profile["rankPoints"] = rank_points
            profile["rankRev"] = int(profile.get("rankRev", 0) or 0) + 1  # 떠 있는 게임이 옛 점수로 덮지 못하게(handle_save_profile)
            conn.execute(
                "UPDATE profiles SET data = ? WHERE username = ?",
                (json.dumps(profile), target),
            )
            conn.commit()
        finally:
            conn.close()
        self.send_json(200, {"username": target, "rankPoints": rank_points})

    # 관리자 페이지에서 특정 계정의 보석/코인/레벨을 조정한다(사용자 요청 — "원하는
    # 계정에 보석 줄 수 있고", "코인이랑 레벨도 관리자 페이지에서 줄 수 있게", "보석
    # 제거도 가능하게"). 랭크 조정과 달리 절대값을 "설정"하지 않고 현재 값에 "더하거나
    # 뺀다"(sign=+1/-1) — 0 아래로는 안 내려간다. 핸들러들의 구조가 완전히 같아 공통
    # 로직을 여기 하나로 모았다.
    def _handle_admin_adjust(self, field, sign, max_amount=None):
        username = self.require_admin()
        if username is None:
            return
        data = self.read_json_body()
        if data is None:
            return
        target = data.get("username") if isinstance(data, dict) else None
        # 수량은 16자리를 넘으면 문자열로 온다(admin.js) — 3. 서버/currency.py
        amount = currency.parse_amount(data.get("amount")) if isinstance(data, dict) else None
        if not isinstance(target, str) or not target:
            self.send_json(400, {"error": "아이디를 입력해 주세요."})
            return
        if amount is None or amount <= 0:
            self.send_json(400, {"error": "1 이상의 정수를 입력해 주세요."})
            return
        if max_amount is not None and amount > max_amount:
            self.send_json(400, {"error": f"한 번에 {max_amount:,} 이하로 입력해 주세요."})
            return
        conn = get_db()
        try:
            row = conn.execute("SELECT data FROM profiles WHERE username = ?", (target,)).fetchone()
            if not row:
                self.send_json(404, {"error": "그 아이디의 계정을 찾을 수 없습니다."})
                return
            profile = json.loads(row["data"])
            # 0 아래로도, 보유 한도(30자리) 위로도 넘지 않는다
            profile[field] = currency.clamp(int(profile.get(field, 0)) + sign * min(amount, currency.MAX))
            conn.execute(
                "UPDATE profiles SET data = ? WHERE username = ?",
                (json.dumps(profile), target),
            )
            conn.commit()
        finally:
            conn.close()
        self.send_json(200, {"username": target, field: profile[field]})

    # 보석 · 코인 지급 · 차감 — 지갑을 직접 바꾸지 않고 누계만 올린다(default_profile의 gemGrants 설명). 접속 중이면 몇 초 안에,
    # 아니면 다음 접속 때 게임이 지갑에 넣는다.
    def handle_admin_give_gems(self):
        self._handle_admin_adjust("gemGrants", 1)

    def handle_admin_take_gems(self):
        self._handle_admin_adjust("gemTakes", 1)

    def handle_admin_give_coins(self):
        self._handle_admin_adjust("coinGrants", 1)

    # 레벨 지급 · 차감(사용자 요청 — "레벨 관리자 페이지에서 깍을수도 있게") — 예전엔 레벨 칸을 직접 올렸는데, 레벨은 게임이 저장마다
    # 덮어쓰는 값이라 접속 중인 사람에게는 다음 저장에 지워졌다. 이제 연승 지급처럼 지급 · 차감 누계만 올리고, 게임이 그 차이만큼
    # 레벨을 고친다(접속 중이면 몇 초 안에, 아니면 다음 접속 때 — src/profile.js의 applyAdminGrants).
    def handle_admin_give_levels(self):
        self._handle_admin_adjust("levelGrants", 1, LEVEL_GRANT_MAX)

    def handle_admin_take_levels(self):
        self._handle_admin_adjust("levelTakes", 1, LEVEL_GRANT_MAX)

    # 패스 토큰 지급(사용자 요청 — "관리자 페이지에서 토큰 줄수 있음") — 지급 누계만 올린다. 실제로 토큰을
    # 더하는 건 클라이언트다(src/profile.js의 applyPassTokenGrants, default_profile의 설명 참고).
    def handle_admin_give_pass_tokens(self):
        self._handle_admin_adjust("passTokenGrants", 1, PASS_TOKEN_GRANT_MAX)

    # 스킨 뽑기 지급 — 얼리액세스 티켓 지급 자리를 그대로 이었다(얼리액세스는 사용자 요청으로 없어졌다). 패스 토큰과
    # 같은 지급 누계 방식이다.
    def handle_admin_give_draws(self):
        self._handle_admin_adjust("drawGrants", 1, DRAW_GRANT_MAX)

    # 연승 지급(사용자 요청 — "연승은 관리자 페이지에서도 줄 수 있게") — 지금 연승에 더할 수를 지급 누계에 쌓는다. 클라이언트가
    # 받아 넣으며 최고 연승도 함께 갱신한다(src/profile.js의 applyAdminGrants). 패스 토큰 · 뽑기와 같은 방식이다.
    # 무기 밸런스 패치(사용자 요청 — "관리자 페이지에서 wkjwjn 계정이 밸런스 패치 할수 있게") — 관리자 페이지가 "정말로
    # 바꾸시겠습니까?" · "확실합니까?" 두 번을 확인받은 뒤에만 보낸다. 기록되는 순간 모든 게임이 다음 상태 조회에서 새 값을
    # 받아 간다(balanceRev). 검사 · 기록은 balance.py가 한다.
    def handle_admin_balance_patch(self):
        username = self.require_admin()
        if username is None:
            return
        data = self.read_json_body()
        if data is None:
            return
        if balance.following():
            # 다른 서버를 따라가는 중(DUELS_BALANCE_SOURCE) — 여기서 패치하면 두 서버의 기록이 다시 갈라진다.
            self.send_json(409, {"error": "이 서버는 다른 서버의 밸런스를 따라갑니다(DUELS_BALANCE_SOURCE). 원본 서버의 관리자 페이지에서 패치하면 이 서버에도 5초 안에 들어옵니다."})
            return
        result, error = balance.apply_patch(data.get("changes"), data.get("note"), username, data.get("limits"))
        if error:
            self.send_json(400, {"error": error})
            return
        self.send_json(200, result)

    def handle_admin_give_win_streak(self):
        self._handle_admin_adjust("winStreakGrants", 1, WIN_STREAK_GRANT_MAX)

    # 룰렛 결과 고르기(사용자 요청 — "관리자 계정은 관리자 페이지에서 원하는것만 나오게 고를수 있어") — 추첨은
    # 클라이언트가 하므로 관리자 자기 프로필에 고른 칸을 적어 두고, 게임이 프로필을 조회할 때 받아 간다.
    def handle_admin_set_roulette_filter(self):
        self._handle_admin_set_filter("adminRouletteFilter", normalize_roulette_filter)

    # 스킨 뽑기 결과 고르기(사용자 요청 — "룰렛 처럼 개발자 계정인 wkjwjn 에만 확률 그거") — 룰렛과 같은 방식이다. 뽑기도
    # 클라이언트(src/profile.js의 drawSkin)가 굴리므로 관리자 자기 프로필에 고른 등급을 적어 둔다.
    def handle_admin_set_draw_filter(self):
        self._handle_admin_set_filter("adminDrawFilter", normalize_draw_filter)

    # 개발자 치트(사용자 요청 — "개발자 계정은 관리자 페이지에서 치트 활성화하면, 플라이, 에임, 벽뚫 쓸수 있게. (단, 안티치트에는
    # 안걸림)") — 관리자 자기 프로필에 켠 치트를 적고, 하나라도 켜져 있으면 안티치트 검사에서 뺀다(anticheat.set_cheat_exempt).
    def handle_admin_set_cheats(self):
        username = self._handle_admin_set_filter("adminCheats", normalize_admin_cheats)
        if username:
            conn = get_db()
            try:
                row = conn.execute("SELECT data FROM profiles WHERE username = ?", (username,)).fetchone()
            finally:
                conn.close()
            cheats = normalize_admin_cheats(json.loads(row["data"]).get("adminCheats")) if row else {}
            anticheat.set_cheat_exempt(username, cheats_active(cheats))

    # 관리자 자기 프로필의 key에 고른 값을 적는다 — require_admin()이 돌려주는 이름은 정의상 관리자 계정이라 다른 계정에는 닿지 않는다.
    def _handle_admin_set_filter(self, key, normalize):
        username = self.require_admin()
        if username is None:
            return None
        data = self.read_json_body()
        if data is None:
            return None
        chosen = normalize(data)
        conn = get_db()
        try:
            row = conn.execute("SELECT data FROM profiles WHERE username = ?", (username,)).fetchone()
            profile = json.loads(row["data"])
            profile[key] = chosen
            conn.execute(
                "UPDATE profiles SET data = ? WHERE username = ?",
                (json.dumps(profile), username),
            )
            conn.commit()
        finally:
            conn.close()
        self.send_json(200, chosen)
        return username

    # 관리자 페이지의 "시즌 종료(테스트)" — 사용자 확정("관리자 계정인 wkjwjn 관리자
    # 페이지에 시즌 종료라는 걸 만들어서 관리자 계정만 시즌이 종료되게. 단, 다른 계정은
    # 타격을 받지 않고, 테스트용이다. ... 시즌 숫자는 동일하게 시즌 초기화만 적용되게").
    # require_admin()이 돌려주는 이름은 정의상 항상 ADMIN_USERNAME이라 대상을 따로 받지
    # 않는다 — season.apply_test_demotion은 season_state.json을 전혀
    # 건드리지 않고 그 계정 하나의 포인트에만 강등 공식을 적용한다(실제 시즌 진행·다른
    # 계정과 완전히 무관하다).
    # 라운드가 끝날 때마다 클라이언트가 그 라운드의 무기별 피해·사용 시간을 보고한다
    # (src/main.js의 reportWeaponStats). 다른 값들과 같은 클라이언트 신뢰 모델이라 서버는
    # 형식만 보고 그대로 누적한다 — 치트 방지는 범위 밖이다(2. 개발/3. 서버 기술 선택.md).
    # 로그인만 요구하고 관리자 권한은 요구하지 않는다(모든 플레이어가 보내는 값이다).
    def handle_report_weapon_stats(self):
        username = self.require_auth()
        if username is None:
            return
        data = self.read_json_body()
        if data is None:
            return
        entries = data.get("weapons")
        if not isinstance(entries, list):
            self.send_json(400, {"error": "잘못된 형식입니다."})
            return
        admin.record_weapon_round(entries)
        self.send_json(200, {"ok": True})

    def handle_admin_end_season_test(self):
        username = self.require_admin()
        if username is None:
            return
        result = season.apply_test_demotion(username)
        if result is None:
            self.send_json(404, {"error": "프로필을 찾을 수 없습니다."})
            return
        self.send_json(200, result)

    # 관리자가 고른 시각에 지금 커밋을 공개한다(사용자 요청 — "관리자 페이지에서
    # 원하는 시간대에 버전업 할 수 있게", "원래있던 15분 뒤랑 1시간 뒤 업데이트 빼고").
    def handle_admin_schedule_release(self):
        username = self.require_admin()
        if username is None:
            return
        data = self.read_json_body()
        if data is None:
            return
        visible_at = data.get("visibleAt") if isinstance(data, dict) else None
        # 관리자 페이지의 최근 버전 목록에서 고른 커밋(사용자 요청 — "커밋하면 버전이
        # 아래에 떠서 고를 수 있게") — 안 고르면 None이라 set_release_schedule이
        # HEAD(가장 최근 버전)를 기본값으로 쓴다.
        target_commit = data.get("commit") if isinstance(data, dict) else None
        if target_commit is not None and not isinstance(target_commit, str):
            self.send_json(400, {"error": "잘못된 요청입니다."})
            return
        if not isinstance(visible_at, (int, float)) or isinstance(visible_at, bool):
            self.send_json(400, {"error": "공개 시각을 올바르게 선택해 주세요."})
            return
        if visible_at <= time.time() * 1000:
            self.send_json(400, {"error": "지금보다 나중인 시각을 선택해 주세요."})
            return
        state, error = set_release_schedule(visible_at, target_commit)
        if error:
            self.send_json(400, {"error": error})
            return
        self.send_json(200, {"visibleAt": visible_at})

    def handle_admin_schedule_release_clear(self):
        username = self.require_admin()
        if username is None:
            return
        clear_release_schedule()
        self.send_json(200, {"ok": True})

    # 타임립스(사용자 요청) — body의 commit이 없거나 비어 있으면 "현재 버전으로 돌아가기"
    # (사용자 확정 — "최신버전을 돌아가기를 누르면 다시 돌아가지고")로 보고 time-travel
    # 상태를 지운다. commit이 있으면 그 커밋이 실제로 존재하는지만 확인하고(_git_rev_parse)
    # 그대로 저장한다 — 다른 계정의 화면에는 영향이 없다(serve_time_travel_file_if_needed
    # 참고).
    def handle_admin_time_travel(self):
        username = self.require_admin()
        if username is None:
            return
        data = self.read_json_body()
        if data is None:
            return
        commit = data.get("commit") if isinstance(data, dict) else None
        if not commit:
            clear_time_travel()
            self.send_json(200, {"activeCommit": None, "activeVersion": None})
            return
        if not isinstance(commit, str):
            self.send_json(400, {"error": "잘못된 요청입니다."})
            return
        resolved = _git_rev_parse(commit)
        if not resolved:
            self.send_json(404, {"error": "그 버전(커밋)을 찾을 수 없습니다."})
            return
        set_time_travel_commit(resolved)
        self.send_json(200, {"activeCommit": resolved, "activeVersion": version_at_commit(resolved)})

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

    def handle_charge_coin_create_order(self):
        username = self.require_auth()
        if username is None:
            return
        if not payments.configured():
            self.send_json(503, {"error": "결제가 아직 설정되지 않았습니다."})
            return
        data = self.read_json_body()
        if data is None:
            return
        coins = data.get("coins") if isinstance(data, dict) else None
        order, error = payments.create_coin_order(username, coins)
        if error:
            self.send_json(400, {"error": error})
            return
        self.send_json(200, order)

    # 현금 전용 무기(산탄총)를 사는 주문. 예전엔 얼리액세스 주문과 길을 같이 썼는데, 얼리액세스가 없어지며
    # (사용자 요청) 이 길만 남았다.
    def handle_charge_weapon_create_order(self):
        username = self.require_auth()
        if username is None:
            return
        if not payments.configured():
            self.send_json(503, {"error": "결제가 아직 설정되지 않았습니다."})
            return
        data = self.read_json_body()
        if data is None:
            return
        weapon_id = data.get("weaponId") if isinstance(data, dict) else None
        order, error = payments.create_weapon_order(username, weapon_id)
        if error:
            self.send_json(400, {"error": error})
            return
        self.send_json(200, order)

    # 스킨 뽑기를 현금으로 사는 주문(사용자 확정 — 1개 5,000원). 개수만 받고 금액은 서버가 계산한다.
    def handle_charge_draw_create_order(self):
        username = self.require_auth()
        if username is None:
            return
        if not payments.configured():
            self.send_json(503, {"error": "결제가 아직 설정되지 않았습니다."})
            return
        data = self.read_json_body()
        if data is None:
            return
        count = data.get("count") if isinstance(data, dict) else None
        order, error = payments.create_draw_order(username, count)
        if error:
            self.send_json(400, {"error": error})
            return
        self.send_json(200, order)

    # 관리자가 만든 판매 상품(bundles.py)을 현금으로 사는 주문 — 금액은 보내지 않는다,
    # 서버가 상품 정의에서 직접 읽는다(무기 · 뽑기 주문과 같은 원칙).
    def handle_charge_bundle_create_order(self):
        username = self.require_auth()
        if username is None:
            return
        if not payments.configured():
            self.send_json(503, {"error": "결제가 아직 설정되지 않았습니다."})
            return
        data = self.read_json_body()
        if data is None:
            return
        bundle_id = data.get("bundleId") if isinstance(data, dict) else None
        if not isinstance(bundle_id, str) or not bundle_id:
            self.send_json(400, {"error": "상품을 지정해 주세요."})
            return
        order, error = payments.create_bundle_order(username, bundle_id)
        if error:
            self.send_json(400, {"error": error})
            return
        self.send_json(200, order)

    # 로얄 패스를 현금(20,000원)으로 사는 주문 — 금액은 클라이언트가 말하지 않는다(battle_pass.py).
    def handle_charge_pass_create_order(self):
        username = self.require_auth()
        if username is None:
            return
        if not payments.configured():
            self.send_json(503, {"error": "결제가 아직 설정되지 않았습니다."})
            return
        data = self.read_json_body()
        if data is None:
            return
        tier = data.get("tier") if isinstance(data, dict) else None
        order, error = payments.create_pass_order(username, "ultimate" if tier == "ultimate" else "royal")
        if error:
            self.send_json(400, {"error": error})
            return
        self.send_json(200, order)

    # 멤버십(프리미엄 10,000원 · 프로 25,000원, 30일) — 금액은 서버가 정한다(membership.TIERS). 승인되면 payments.confirm_order가 켠다.
    def handle_charge_membership_create_order(self):
        username = self.require_auth()
        if username is None:
            return
        if not payments.configured():
            self.send_json(503, {"error": "결제가 아직 설정되지 않았습니다."})
            return
        data = self.read_json_body()
        if data is None:
            return
        order, error = payments.create_membership_order(username, data.get("tier") if isinstance(data, dict) else None)
        if error:
            self.send_json(400, {"error": error})
            return
        self.send_json(200, order)

    # 로얄 패스를 루비 5개로 산다 — 서버가 그 자리에서 루비를 깎고 로얄을 켠 프로필 전체를 돌려준다.
    # 클라이언트는 그걸 받아들인다(src/profile.js의 adoptServerProfile — 보석 상품 구매와 같은 길).
    def handle_pass_buy_royal_rubies(self):
        username = self.require_auth()
        if username is None:
            return
        profile, error = battle_pass.buy_royal_with_rubies(username)
        if error:
            self.send_json(400, {"error": error})
            return
        self.send_json(200, {"profile": profile})

    # 얼티밋 패스를 루비 15개로 산다 — 로얄도 함께 켠 프로필 전체를 돌려준다(battle_pass.grant_ultimate).
    def handle_pass_buy_ultimate_rubies(self):
        username = self.require_auth()
        if username is None:
            return
        profile, error = battle_pass.buy_ultimate_with_rubies(username)
        if error:
            self.send_json(400, {"error": error})
            return
        self.send_json(200, {"profile": profile})

    # 보석으로 사는 상품 — 결제 중계가 없으니 그 자리에서 보석을 깎고 지급한다.
    # 지급된 프로필 전체를 돌려주고, 클라이언트는 그걸 자기 상태에 덮어쓴다
    # (src/profile.js의 adoptServerProfile) — 안 그러면 다음 저장에 지워진다.
    def handle_buy_bundle_with_gems(self):
        username = self.require_auth()
        if username is None:
            return
        data = self.read_json_body()
        if data is None:
            return
        bundle_id = data.get("bundleId") if isinstance(data, dict) else None
        if not isinstance(bundle_id, str) or not bundle_id:
            self.send_json(400, {"error": "상품을 지정해 주세요."})
            return
        result, error = bundles.buy_with_gems(username, bundle_id)
        if error:
            self.send_json(400, {"error": error})
            return
        self.send_json(200, result)

    def handle_admin_create_bundle(self):
        username = self.require_admin()
        if username is None:
            return
        data = self.read_json_body()
        if data is None:
            return
        bundle, error = bundles.create_bundle(username, data)
        if error:
            self.send_json(400, {"error": error})
            return
        self.send_json(200, {"bundle": bundle})

    def handle_admin_delete_bundle(self):
        username = self.require_admin()
        if username is None:
            return
        data = self.read_json_body()
        if data is None:
            return
        bundle_id = data.get("bundleId") if isinstance(data, dict) else None
        if not isinstance(bundle_id, str) or not bundle_id:
            self.send_json(400, {"error": "상품을 지정해 주세요."})
            return
        ok, error = bundles.remove_bundle(bundle_id)
        if not ok:
            self.send_json(404, {"error": error})
            return
        self.send_json(200, {"ok": True})

    # 시험용 봇 계정 일괄 생성 (사용자 요청) — 리더보드·랭크 경계처럼 사람이 많아야
    # 확인되는 것을 시험하는 데 쓴다. 자세한 설계는 3. 서버/bots.py 참고.
    def handle_admin_set_menu_track(self):
        username = self.require_admin()
        if username is None:
            return
        data = self.read_json_body()
        if data is None:
            return
        track = data.get("track") if isinstance(data, dict) else None
        if not is_menu_track(track):
            self.send_json(400, {"error": "그런 곡이 없습니다."})
            return
        set_menu_track(track)
        self.send_json(200, {"track": track})

    # 노래 만들기(0. 설계/23. 노래 만들기.md) — {id?, song}. id가 없으면 새로 만든다. 저장하면 판(수정 시각)이 바뀌어, 그 곡이
    # 메뉴 배경음악이면 접속자들이 다음 폴링(5초)에 새 판을 받아 그 자리에서 다시 튼다.
    def handle_admin_save_song(self):
        username = self.require_admin()
        if username is None:
            return
        data = self.read_json_body(songs.MAX_BODY_BYTES)
        if data is None:
            return
        song_id = data.get("id")
        if song_id is not None and not isinstance(song_id, str):
            self.send_json(400, {"error": "잘못된 요청입니다."})
            return
        song, error = songs.save(song_id, data.get("song"), username)
        if error:
            self.send_json(404 if "없는 곡" in error else 400, {"error": error})
            return
        self.send_json(200, {"song": song, "menuTrack": read_menu_track()})

    # 지우기 — 그 곡이 메뉴 배경음악이었으면 1번 곡으로 돌린다(read_menu_track이 없는 곡을 기본값으로 읽지만, 파일에도 남겨 둔다).
    def handle_admin_delete_song(self):
        username = self.require_admin()
        if username is None:
            return
        data = self.read_json_body()
        if data is None:
            return
        song_id = data.get("id")
        was_menu = song_id == read_menu_track()
        error = songs.delete(song_id)
        if error:
            self.send_json(404, {"error": error})
            return
        if was_menu:
            set_menu_track(DEFAULT_MENU_TRACK)
        self.send_json(200, {"ok": True, "menuTrack": read_menu_track()})

    def handle_admin_create_bots(self):
        username = self.require_admin()
        if username is None:
            return
        data = self.read_json_body()
        if data is None:
            return
        result, error = bots.create(
            data.get("count") if isinstance(data, dict) else None,
            data.get("rankPoints") if isinstance(data, dict) else None,
            datetime.now(KST).isoformat(),
        )
        if error:
            self.send_json(400, {"error": error})
            return
        # 아이디 목록은 수백 개가 될 수 있어 개수만 돌려준다.
        self.send_json(200, {"created": result["created"], "total": result["total"]})

    # 의심 기록 초기화(0. 설계/10. 안티치트.md) — 거짓 양성을 되돌리는 길이다. 기준이
    # "사람이 못 하는 값"이라 걸릴 일이 없어야 정상이지만, 걸렸다면 되돌릴 수 있어야 한다.
    def handle_admin_reset_anticheat(self):
        admin_user = self.require_admin()
        if admin_user is None:
            return
        data = self.read_json_body()
        if data is None:
            return
        target = data.get("username")
        if not isinstance(target, str) or not target.strip():
            self.send_json(400, {"error": "계정 이름이 필요합니다."})
            return
        anticheat.reset(target.strip())
        self.send_json(200, anticheat.report())

    # 봇에게 레벨 · 연승 · 무기별 처치 · 킬 수 주기(bots.give) — 리더보드를 봇으로 채워 시험한다. 바뀐 값이 리더보드에 바로 보이게
    # 표를 낡음으로 표시한다.
    def handle_admin_give_bots(self):
        username = self.require_admin()
        if username is None:
            return
        data = self.read_json_body()
        if data is None:
            return
        if not isinstance(data, dict):
            self.send_json(400, {"error": "잘못된 요청입니다."})
            return
        result, error = bots.give(data.get("target"), data.get("kind"), data.get("amount"),
                                  data.get("weapon"), bool(data.get("spread")))
        if error:
            self.send_json(400, {"error": error})
            return
        leaderboard.forget_kill_cache()
        self.send_json(200, result)

    def handle_admin_delete_bots(self):
        username = self.require_admin()
        if username is None:
            return
        result, error = bots.delete_all()
        if error:
            self.send_json(400, {"error": error})
            return
        self.send_json(200, result)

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

    # ── 투표(설문) ────────────────────────────────────────
    def handle_create_poll(self):
        username = self.require_auth()
        if username is None:
            return
        data = self.read_json_body()
        if data is None:
            return
        if not isinstance(data, dict):
            self.send_json(400, {"error": "잘못된 요청입니다."})
            return
        result, error = polls.create_poll(username, data.get("question"), data.get("options"))
        if error:
            self.send_json(400, {"error": error})
            return
        self.send_json(201, result)

    # ── 맵 메이커 (0. 설계/6. 맵/6. 맵 메이커.md) ─────────────────────────────────
    def handle_maps_get(self):
        username = self.require_auth()
        if username is None:
            return
        parts = urlsplit(self.path)
        name = parts.path[len("/api/maps/"):]
        if name == "mine":
            self.send_json(200, {"maps": maps.list_mine(username)})
        elif name == "browse":
            sort = (parse_qs(parts.query).get("sort") or ["popular"])[0]
            self.send_json(200, {"maps": maps.browse(username, sort)})
        else:
            item, error = maps.get_map(username, name.upper()[:12])
            if error:
                self.send_json(404, {"error": error})
            else:
                self.send_json(200, item)

    def handle_maps_post(self, action):
        username = self.require_auth()
        if username is None:
            return
        data = self.read_json_body()
        if data is None:
            return
        if not isinstance(data, dict):
            self.send_json(400, {"error": "잘못된 요청입니다."})
            return
        code = data.get("code")
        code = code.upper()[:12] if isinstance(code, str) and code else None
        if action == "save":
            result, error = maps.save_map(username, code, data.get("map"))
        elif action == "delete":
            error = maps.delete_map(username, code, username == ADMIN_USERNAME)
            result = {"ok": True}
        elif action == "publish":
            error = maps.set_published(username, code, bool(data.get("on")))
            result = {"ok": True}
        elif action == "like":
            count, error = maps.set_like(username, code, bool(data.get("on")))
            result = {"likes": count}
        else:
            self.send_json(404, {"error": "찾을 수 없습니다."})
            return
        if error:
            self.send_json(400, {"error": error})
        else:
            self.send_json(200, result)

    def handle_vote_poll(self, poll_id):
        username = self.require_auth()
        if username is None:
            return
        data = self.read_json_body()
        if data is None:
            return
        option_index = data.get("optionIndex") if isinstance(data, dict) else None
        device_id, device_headers = self.device_id_and_headers()
        ip = self.client_ip()
        ok, error = polls.cast_vote(username, poll_id, option_index, device_id, ip)
        if error:
            self.send_json(400, {"error": error}, device_headers)
            return
        self.send_json(200, {"ok": ok}, device_headers)

    def handle_close_poll(self, poll_id):
        username = self.require_auth()
        if username is None:
            return
        ok, error = polls.close_poll(username, poll_id)
        if error:
            self.send_json(400, {"error": error})
            return
        self.send_json(200, {"ok": ok})

    # SimpleHTTPRequestHandler 기본 로그를 그대로 쓰되, /api/ 요청도 같이 보이게 한다.
    def log_message(self, format_, *args):
        sys.stderr.write(f"[{self.log_date_time_string()}] {self.address_string()} {format_ % args}\n")


# "시간당 평균 동접자 수"(사용자 요청) — ONLINE_SAMPLE_INTERVAL_SEC마다 지금 접속자
# 수(관리자 현황판과 같은 계산 — 하트비트 유저 ∪ 대기열/방에 있는 유저)를 재서
# admin.record_online_sample()에 쌓는다. 서버가 켜져 있는 동안 계속 돌아야 하는
# 백그라운드 작업이라 daemon 스레드로 띄운다(메인 스레드가 끝나면 같이 끝난다).
def maintenance_tick(now_ms=None):
    """점검 예약을 시각에 맞춰 진행한다(admin.schedule_maintenance) — 2초마다 부른다(_run_maintenance_scheduler).
    시작 10분 전: 점검 예고(새 매치 막기) → 시작: 서버 일시정지(점검 화면, 진행 중인 매치에도 알린다) → 끝: 일시정지를 푼다."""
    sched = admin.schedule_state()
    if not sched:
        return
    now = time.time() * 1000 if now_ms is None else now_ms
    if now >= sched["endAt"]:
        if sched.get("started") and admin.is_paused():
            admin.set_paused(False, "", "점검 예약")
        admin.cancel_schedule()
        return
    if now >= sched["startAt"]:
        if not sched.get("started"):
            end_kst = datetime.fromtimestamp(sched["endAt"] / 1000, KST)
            message = sched.get("message") or f"서버 점검 중입니다. {end_kst:%H:%M}(한국 시간)에 끝날 예정입니다."
            state = admin.set_paused(True, message, "점검 예약")
            admin.update_schedule(started=True)
            admin.cancel_maintenance()  # 예고는 끝났다 — 이제 점검 화면이다
            match.broadcast_pause(state["message"])
        return
    if now >= sched["startAt"] - admin.SCHEDULE_DRAIN_LEAD_MIN * 60 * 1000 and not sched.get("drainStarted"):
        admin.start_maintenance(0, sched.get("message", ""), "점검 예약", deadline_ms=sched["startAt"])
        admin.update_schedule(drainStarted=True)  # 관리자가 예고만 거둬도 다시 걸지 않는다
        match.drain_waiting()


def _run_maintenance_scheduler():
    while True:
        try:
            maintenance_tick()
        except Exception as err:  # 예약 하나가 잘못돼도 서버 전체가 죽으면 안 된다
            print(f"[점검 예약] 진행 실패: {err}")
        time.sleep(2)


def _run_online_sampler():
    while True:
        try:
            sessions = {s["username"] for s in match.active_sessions()}
            admin.record_online_sample(len(admin.online_usernames() | sessions))
        except Exception:
            pass  # 집계 하나 실패해도 서버 전체가 죽으면 안 된다 — 다음 주기에 다시 시도
        time.sleep(ONLINE_SAMPLE_INTERVAL_SEC)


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


# 관리자 계정이 아직 없으면 password로 만든다 — 가입으로는 만들 수 없게 막았으므로(handle_signup)
# 새 DB에서는 이 길뿐이다. 이미 있으면 아무것도 바꾸지 않는다(비밀번호를 덮어쓰지 않는다).
def ensure_admin_account(password):
    conn = get_db()
    try:
        if conn.execute("SELECT 1 FROM accounts WHERE username = ?", (ADMIN_USERNAME,)).fetchone():
            return "exists"
        if not password:
            return "missing"
        _, _, error = validate_credentials({"username": ADMIN_USERNAME, "password": password})
        if error:
            return "invalid"
        salt, pw_hash = make_account_secret(password)
        conn.execute(
            "INSERT INTO accounts (username, salt, password_hash, created_at) VALUES (?, ?, ?, ?)",
            (ADMIN_USERNAME, salt, pw_hash, datetime.now(KST).isoformat()),
        )
        conn.execute("INSERT OR IGNORE INTO profiles (username, data) VALUES (?, ?)", (ADMIN_USERNAME, json.dumps(default_profile())))
        conn.commit()
        return "created"
    finally:
        conn.close()


def main():
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8080
    # 설정은 환경변수가 먼저, 없으면 3. 서버/.env(예전 방식 그대로). Docker(4. 배포/)는 환경변수로 넣는다.
    file_env = payments.load_env(SCRIPT_DIR / ".env")

    def setting(key):
        return os.environ.get(key) or file_env.get(key)

    DATA_DIR.mkdir(parents=True, exist_ok=True)
    init_db()
    admin_state = ensure_admin_account(setting("DUELS_ADMIN_PASSWORD"))
    if admin_state == "created":
        print(f"관리자 계정({ADMIN_USERNAME})을 DUELS_ADMIN_PASSWORD로 만들었습니다")
    elif admin_state == "missing":
        print(f"관리자 계정({ADMIN_USERNAME})이 없습니다 — DUELS_ADMIN_PASSWORD를 넣고 다시 켜면 만들어집니다")
    elif admin_state == "invalid":
        print("DUELS_ADMIN_PASSWORD가 6~100자가 아니라 관리자 계정을 만들지 않았습니다")
    match.init(DB_PATH)
    polls.init(DB_PATH)
    notices.init(DB_PATH)
    reports.init(DB_PATH)
    weapon_rewards.init(DB_PATH)
    two_factor.init(DB_PATH)  # 2단계 인증(등록한 이메일)
    membership.init(DB_PATH)  # 멤버십 — 이름 옆 전용 마크를 읽는다
    season_honors.init(DB_PATH)  # 시즌 프로 · 엘리트 칭호와 테두리(리더보드를 새로 만들 때 준다)  # 무기 리더보드 매일 낮 12시 보상(처음 켜면 다음 낮 12시부터)
    rename.init(DB_PATH)
    songs.init(DB_PATH)
    maps.init(DB_PATH)
    leaderboard.init(DB_PATH)
    skin_owners.init(DB_PATH)
    admin.init(DB_PATH, PAUSE_STATE_PATH)
    bundles.init(DB_PATH)
    battle_pass.init(DB_PATH)
    bots.init(DB_PATH, default_profile)
    season.init(DB_PATH, SEASON_STATE_PATH)
    dormancy.init(DB_PATH)
    anticheat.init(DB_PATH)
    # 개발자 치트를 켠 채로 서버가 다시 켜졌으면 안티치트 예외도 다시 건다(예외 목록은 메모리에만 있다).
    try:
        conn = get_db()
        row = conn.execute("SELECT data FROM profiles WHERE username = ?", (ADMIN_USERNAME,)).fetchone()
        conn.close()
        if row:
            anticheat.set_cheat_exempt(ADMIN_USERNAME, cheats_active(normalize_admin_cheats(json.loads(row["data"]).get("adminCheats"))))
    except (sqlite3.Error, json.JSONDecodeError):
        pass
    # 관리자 밸런스 패치(무기 값) — 안티치트 한도도 여기서 넓힌다. DUELS_BALANCE_SOURCE가 있으면 그 서버의 밸런스를 따라간다
    # (balance.py "다른 서버를 따라가기") — 켜자마자 한 번 맞추고, 그 뒤로는 배경에서 5초마다.
    balance.init(DB_PATH, os.environ.get("DUELS_BALANCE_SOURCE"))
    if balance.following():
        threading.Thread(target=balance.run_follower, daemon=True).start()
    friends.init(DB_PATH)
    clubs.init(DB_PATH, ADMIN_USERNAME)  # 관리자가 든 클럽에 파란 체크(공식 클럽)
    matches.init(DB_PATH)
    # 지난번 실행에서 끝나지 못한(서버가 꺼질 때 진행 중이던) 매치를 "중단됨"으로 닫는다.
    stale = matches.close_stale()
    if stale:
        print(f"끝나지 못한 매치 {stale}개를 전적에 '중단됨'으로 남겼습니다")
    threading.Thread(target=_run_online_sampler, daemon=True).start()
    threading.Thread(target=_run_maintenance_scheduler, daemon=True).start()
    threading.Thread(target=weapon_rewards.run_scheduler, daemon=True).start()

    # 메일(2단계 인증 번호, mailer.py)도 같은 규칙 — 환경변수가 없으면 3. 서버/.env에 적은 값을 쓴다.
    for key in mailer.SETTING_KEYS:
        if not os.environ.get(key) and file_env.get(key):
            os.environ[key] = file_env[key]
    if mailer.configured():
        print("메일(SMTP) 설정됨 — 2단계 인증 번호를 이메일로 보냅니다")
    else:
        print("메일(SMTP) 설정 없음 — 2단계 인증 번호를 보내지 않고 이 로그에 찍습니다(DUELS_SMTP_HOST 등을 채우면 보냅니다)")
    payments.init(DB_PATH, setting("TOSS_CLIENT_KEY"), setting("TOSS_SECRET_KEY"))
    if payments.configured():
        print("현질(토스페이먼츠) 연동 활성화됨")
    else:
        print("현질(토스페이먼츠) 키 없음 — TOSS_CLIENT_KEY/TOSS_SECRET_KEY를 환경변수나 3. 서버/.env 에 채우면 켜집니다")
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
