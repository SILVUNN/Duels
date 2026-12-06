"""한 계정은 한 곳에서만 플레이한다(사용자 확정 — "이미 다른곳에 로그인이 되어 있고 다른 기기또는 브라우저로
접속을 시도하면, 이미 누가 플레이중입니다라고 뜨고, 한쪽이 나갈때까지 못하게", 0. 설계/2. 게임 시스템.md
"한 계정 한 곳 접속").

계정마다 "지금 플레이 중인 세션(토큰)" 하나를 메모리에 잡아 둔다. 다른 세션은 그 세션이 나가거나 소식이
PRESENCE_TTL_SEC 동안 끊길 때까지 게임에 들어오지 못한다. 같은 브라우저의 탭들은 로그인 토큰을 함께 쓰므로
같은 세션으로 본다 — 막는 건 "다른 기기 또는 브라우저"다.

- 잡기·갱신: 게임 로그인, 저장된 세션으로 다시 들어올 때(/api/presence/claim), 하트비트(20초), 프로필 저장
- 놓기: 로그아웃, 창을 닫거나 새로고침할 때 보내는 신호(/api/presence/leave), 관리자의 강제 로그아웃·차단
- pid는 페이지를 열 때마다 새로 만드는 번호다. 새로고침 전 페이지의 "놓기" 신호가 새 페이지가 잡은 뒤에
  늦게 도착해도, 번호가 달라 새 페이지의 자리를 풀지 않는다.

match.py의 대기열·방과 같은 신뢰 모델로 메모리에만 둔다 — 서버가 다시 켜지면 먼저 소식을 보내는 쪽이 잡는다.
관리자 페이지(/admin)는 pid 없이 로그인하므로 이 제한을 받지 않는다.
"""

import threading
import time

# 이 시간 동안 소식(하트비트·저장)이 없으면 나간 것으로 본다. 하트비트는 20초마다지만, 가려진 탭은 브라우저가
# 타이머를 1분에 한 번으로 늦추므로 그보다 넉넉해야 한다. 창을 정상적으로 닫으면 leave 신호로 바로 풀린다.
PRESENCE_TTL_SEC = 90

_lock = threading.Lock()
_holders = {}  # username → {"token": 세션 토큰, "pid": 페이지 번호, "seen": time.monotonic()}


def _active(holder, now):
    return holder is not None and now - holder["seen"] < PRESENCE_TTL_SEC


def held_elsewhere(username, token=None):
    """다른 세션이 지금 이 계정으로 플레이 중인가. token이 None이면(새 로그인) 누구든 잡고 있으면 True."""
    now = time.monotonic()
    with _lock:
        holder = _holders.get(username)
        return _active(holder, now) and holder["token"] != token


def claim(username, token, pid=None):
    """이 세션이 자리를 잡거나 갱신한다. 다른 세션이 플레이 중이면 False(아무것도 바꾸지 않는다)."""
    now = time.monotonic()
    with _lock:
        holder = _holders.get(username)
        if _active(holder, now) and holder["token"] != token:
            return False
        if pid is None and holder and holder["token"] == token:
            pid = holder["pid"]  # 저장처럼 pid를 모르는 갱신은 마지막 페이지 번호를 그대로 둔다
        _holders[username] = {"token": token, "pid": pid, "seen": now}
        return True


def leave(token, pid):
    """창을 닫을 때 — 그 페이지가 잡고 있던 자리만 푼다(같은 토큰의 다른 페이지가 잡았으면 그대로 둔다)."""
    with _lock:
        for username, holder in list(_holders.items()):
            if holder["token"] == token and holder["pid"] == pid:
                del _holders[username]


def release_token(token):
    """로그아웃 — 그 세션이 잡은 자리를 푼다."""
    with _lock:
        for username, holder in list(_holders.items()):
            if holder["token"] == token:
                del _holders[username]


def release_user(username):
    """관리자의 강제 로그아웃·차단 — 세션이 지워졌으니 자리도 비운다."""
    with _lock:
        _holders.pop(username, None)


def rename(old, new):
    """이름 바꾸기 — 지금 잡고 있는 자리를 새 이름으로 옮긴다(같은 세션 토큰이 그대로 이어진다)."""
    with _lock:
        holder = _holders.pop(old, None)
        if holder is not None:
            _holders[new] = holder


def release_other_tokens(username, keep_token):
    """비밀번호를 바꾼 뒤 — 다른 기기의 세션이 잡은 자리를 푼다(이 세션 keep_token은 그대로)."""
    with _lock:
        holder = _holders.get(username)
        if holder is not None and holder["token"] != keep_token:
            del _holders[username]
