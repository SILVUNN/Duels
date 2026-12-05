"""배포 전 점검 예고 — 새 매치를 막고, 진행 중인 매치가 끝날 때까지(최대 N분) 기다린다.

deploy.sh가 app 컨테이너 안에서 부른다(파이썬 표준 라이브러리만 쓴다):
    python3 "/repo/4. 배포/drain.py" 5          # 최대 5분 기다림 — 매치가 다 끝나면 바로 끝난다
    python3 "/repo/4. 배포/drain.py" --cancel   # 점검 예고를 거둔다(배포가 중간에 실패했을 때)

관리자 계정으로 로그인해 서버의 /api/admin/maintenance를 부른다 — 비밀번호는 컨테이너 환경변수 DUELS_ADMIN_PASSWORD
(4. 배포/.env). 컨테이너 밖에서 쓸 때는 DUELS_DRAIN_URL로 서버 주소를 준다(기본 http://127.0.0.1:8080).
"""

import json
import os
import sys
import time
import urllib.error
import urllib.request

BASE = os.environ.get("DUELS_DRAIN_URL", "http://127.0.0.1:8080").rstrip("/")
ADMIN_USERNAME = "wkjwjn"
POLL_SECONDS = 5


def call(method, path, body=None, token=None):
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(BASE + path, data=data, method=method)
    req.add_header("Content-Type", "application/json")
    if token:
        req.add_header("Authorization", f"Bearer {token}")
    try:
        with urllib.request.urlopen(req, timeout=10) as res:
            raw = res.read()
    except urllib.error.HTTPError as err:
        detail = err.read().decode("utf-8", "replace")[:200]
        raise SystemExit(f"서버가 거절했습니다({err.code} {path}): {detail}")
    return json.loads(raw) if raw else {}


def main():
    password = os.environ.get("DUELS_ADMIN_PASSWORD")
    if not password:
        raise SystemExit("DUELS_ADMIN_PASSWORD가 없어 관리자로 로그인할 수 없습니다(4. 배포/.env).")
    token = call("POST", "/api/login", {"username": ADMIN_USERNAME, "password": password})["token"]
    try:
        if "--cancel" in sys.argv[1:]:
            call("POST", "/api/admin/maintenance/cancel", {}, token)
            print("점검 예고를 거뒀습니다.")
            return
        minutes = float(sys.argv[1]) if len(sys.argv) > 1 else 5.0
        state = call("POST", "/api/admin/maintenance", {"minutes": minutes}, token)
        deadline = state["maintenance"]["deadline"] / 1000
        print(f"점검 예고를 걸었습니다 — 새 매치를 막고, 진행 중인 매치가 끝나기를 최대 {minutes:g}분 기다립니다.", flush=True)
        while True:
            active = call("GET", "/api/admin/maintenance", token=token)["activeMatches"]
            if active == 0:
                print("진행 중인 매치가 없습니다 — 다시 띄워도 됩니다.", flush=True)
                return
            left = deadline - time.time()
            if left <= 0:
                print(f"기다리는 시간이 끝났습니다 — 남은 매치 {active}개는 끊깁니다(플레이어는 로비로 돌아갑니다).", flush=True)
                return
            print(f"진행 중인 매치 {active}개 — 최대 {int(left)}초 더 기다립니다", flush=True)
            time.sleep(min(POLL_SECONDS, max(1, left)))
    finally:
        try:
            call("POST", "/api/logout", {}, token)  # 배포마다 세션이 쌓이지 않게
        except SystemExit:
            pass


if __name__ == "__main__":
    main()
