# DUELS 서버 실행 환경 — 코드는 이미지에 굽지 않고 저장소를 통째로 붙인다(docker-compose.yml).
# 서버가 "버전 공개 예약" · "타임립스"에서 git을 부르기 때문이다(4. 배포/README.md).
FROM python:3.12-slim-bookworm

# git: 위 두 기능 · tzdata: KST 계산(zoneinfo) · sqlite3: 운영 중 DB를 들여다볼 때
RUN apt-get update \
 && apt-get install -y --no-install-recommends git tzdata sqlite3 \
 && rm -rf /var/lib/apt/lists/* \
 && git config --system --add safe.directory '*'
# safe.directory: 붙인 저장소의 주인(VM 사용자)과 컨테이너 사용자가 달라도 git이 거부하지 않게.

ENV PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1 \
    TZ=Asia/Seoul \
    LANG=C.UTF-8

WORKDIR /repo
