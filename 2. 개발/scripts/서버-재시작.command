#!/bin/bash
# 더블클릭으로 DUELS 서버를 켭니다. 이미 떠 있으면 종료하고 재시작합니다.

set -e

PORT=8080

# 루트의 바로가기(심볼릭 링크)로 실행해도 실제 스크립트 위치를 찾도록 링크를 끝까지 따라간다.
SOURCE="${BASH_SOURCE[0]}"
while [ -h "$SOURCE" ]; do
    DIR="$(cd -P "$(dirname "$SOURCE")" && pwd)"
    SOURCE="$(readlink "$SOURCE")"
    [[ "$SOURCE" != /* ]] && SOURCE="$DIR/$SOURCE"
done
SCRIPT_DIR="$(cd -P "$(dirname "$SOURCE")" && pwd)"
ROOT_DIR="$(cd "$SCRIPT_DIR/../.." && pwd)"
cd "$ROOT_DIR"

PID="$(lsof -ti tcp:$PORT || true)"

if [ -n "$PID" ]; then
    echo "포트 $PORT 에서 실행 중인 서버(PID $PID)를 종료합니다..."
    kill $PID

    for _ in $(seq 1 10); do
        [ -z "$(lsof -ti tcp:$PORT || true)" ] && break
        sleep 0.5
    done

    LEFT="$(lsof -ti tcp:$PORT || true)"
    if [ -n "$LEFT" ]; then
        echo "정상 종료되지 않아 강제 종료합니다."
        kill -9 $LEFT
    fi

    echo "서버를 재시작합니다."
else
    echo "서버가 꺼져 있어 새로 시작합니다."
fi

echo "python3 \"3. 서버/server.py\" $PORT 실행 (종료하려면 이 창을 닫거나 Ctrl+C)"
echo "http://localhost:$PORT"
echo
python3 "3. 서버/server.py" $PORT
