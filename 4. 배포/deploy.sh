#!/usr/bin/env bash
# 코드 갱신(배포) — 점검 예고로 새 매치를 막고, 진행 중인 매치가 끝나기를 기다린 뒤 새 코드로 서버를 다시 띄운다.
# 예전처럼 곧바로 `docker compose restart app`을 하면 그 순간 진행 중이던 매치가 전부 끊겼다.
#
#   bash deploy.sh        # 매치가 끝나기를 최대 5분 기다린다(다 끝나면 바로 진행)
#   bash deploy.sh 10     # 최대 10분
#   bash deploy.sh 0      # 기다리지 않는다(급한 수정)
#
# 기다리는 동안 게임 화면 위쪽에 "곧 서버 점검"과 남은 시간이 뜬다. 자세한 설명은 README.md "코드 갱신".
set -euo pipefail
cd "$(dirname "$0")"
MINUTES="${1:-5}"

# 이 Mac의 Docker Desktop은 docker 명령을 PATH에 넣지 않는다.
if ! command -v docker >/dev/null 2>&1 && [ -x /Applications/Docker.app/Contents/Resources/bin/docker ]; then
  export PATH="/Applications/Docker.app/Contents/Resources/bin:$PATH"
fi

drain() { docker compose exec -T app python3 "/repo/4. 배포/drain.py" "$@"; }

before=$(git -C .. rev-parse HEAD)
if [ "$MINUTES" != "0" ]; then
  if drain "$MINUTES"; then
    # 여기서부터 실패하면(git pull 충돌 등) 점검 예고를 거둔다 — 안 그러면 새 매치가 막힌 채로 남는다.
    trap 'echo "배포가 실패해 점검 예고를 거둡니다."; drain --cancel || true' ERR
  else
    echo "점검 예고를 걸지 못했습니다 — 기다리지 않고 진행합니다(진행 중인 매치는 끊깁니다)."
  fi
fi

git -C .. pull --ff-only
if git -C .. diff --quiet "$before" HEAD -- "4. 배포/Dockerfile" "4. 배포/docker-compose.yml" "4. 배포/Caddyfile"; then
  docker compose restart app   # 코드만 바뀌었다 — 저장소를 붙여 쓰므로 다시 켜기만 하면 된다(점검 예고도 함께 사라진다)
else
  docker compose up -d --build # 실행 환경이 바뀌었다
fi
trap - ERR
echo "배포 끝 — $(git -C .. log -1 --format='%h %s' | cut -c1-100)"
