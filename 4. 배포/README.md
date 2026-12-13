# DUELS — 배포

실제 서버(GCP VM 등)에 DUELS를 올리는 Docker Compose 구성입니다. 아키텍처 결정 배경은
[2. 개발/4. 호스팅과 CI·CD](../2.%20개발/4.%20호스팅과%20CI·CD.md)를 보세요. 로컬에서 개발할 때는
지금처럼 `python3 "3. 서버/server.py"`를 그대로 쓰면 되고, 이 폴더는 필요 없습니다.

## 구성

| 서비스 | 하는 일 |
|---|---|
| `caddy` | 바깥(80 · 443)을 받는 유일한 입구. HTTPS 인증서를 자동으로 받고(Let's Encrypt), HTTP를 HTTPS로 넘기고, `/ws` 웹소켓을 포함한 모든 요청을 `app`에 넘깁니다 |
| `app` | `3. 서버/server.py`. 바깥에는 열려 있지 않고 `caddy`만 닿습니다 |
| `backup` | `duels.db`를 주기적으로(기본 24시간) 떠 둡니다(기본 14개 보관) |

- **코드는 이미지에 굽지 않습니다.** 저장소 전체(`..`)를 `app`에 **읽기 전용**으로 붙입니다.
  서버가 "버전 공개 예약" · "타임립스"에서 `git`을 직접 부르기 때문입니다(`.git`이 있어야 합니다).
  그래서 코드를 갱신할 때는 이미지를 다시 만들 필요 없이 `git pull` 뒤 `app`만 다시 켜면 됩니다.
- **데이터는 볼륨 `duels-data`에 있습니다.** `duels.db`, 일시정지 · 시즌 · 공개 예약 · 타임립스 ·
  메뉴 음악 상태 파일, `backups/`가 여기에 생깁니다. 서버는 환경변수 `DUELS_DATA_DIR`(=`/data`)을 보고
  이곳에 씁니다. 그래서 `git pull`이나 저장소를 지우고 다시 받는 일이 계정 데이터를 건드리지 않습니다.
- **`app`은 실제 접속 주소를 `X-Forwarded-For`에서 읽습니다**(`DUELS_TRUST_PROXY=1`). 모든 요청이
  `caddy`를 거쳐 오기 때문입니다. `app` 포트를 바깥에 직접 열면 이 값을 믿을 수 없게 되니 열지 마세요.

## 처음 올리기 (VM)

Docker와 Docker Compose(v2)가 깔린 리눅스 VM 기준입니다.

```bash
git clone https://github.com/SILVUNN/Duels.git
cd "Duels/4. 배포"
cp .env.example .env
nano .env               # DUELS_DOMAIN · DUELS_ADMIN_PASSWORD · (토스 키) · 메일(SMTP) 채우기
docker compose up -d --build
docker compose logs -f app   # "DUELS 서버 시작"이 보이면 됨
```

- `DUELS_DOMAIN`에 도메인을 넣으려면 그 도메인의 A 레코드가 VM의 외부 IP를 가리키고, 방화벽에서
  80 · 443이 열려 있어야 합니다. 그래야 Caddy가 인증서를 받습니다.
- **관리자 계정(`wkjwjn`)은 가입으로 만들 수 없습니다.** 서버가 켜질 때 그 계정이 없으면
  `.env`의 `DUELS_ADMIN_PASSWORD`로 만듭니다. 이미 있으면 비밀번호를 바꾸지 않습니다.
  (예전에는 새 DB에서 누구든 그 아이디로 먼저 가입하면 관리자가 됐습니다.)
- 기존 `duels.db`를 옮겨 오려면 아래 "백업에서 되살리기"와 같은 방법으로 넣으면 됩니다.

## 코드 갱신

```bash
cd "Duels/4. 배포"
bash deploy.sh        # 진행 중인 매치가 끝나기를 최대 5분 기다린 뒤 배포 (bash deploy.sh 10 — 최대 10분, 0 — 기다리지 않음)
```

`deploy.sh`가 하는 일:

1. **점검 예고**(`drain.py`, app 컨테이너 안에서 관리자 계정으로 `/api/admin/maintenance`를 부른다) — 새 매치(대기열 · 친구 방 찾기 ·
   대전 방)를 막고, 대기 중이던 사람은 로비로 돌려보낸다. 게임 화면 위쪽에 "곧 서버 점검"과 남은 시간이 뜬다.
2. 진행 중인 매치가 **다 끝날 때까지** 기다린다(최대 N분 — 지나면 남은 매치는 끊기고 플레이어는 로비로 돌아간다).
3. `git pull` → `docker compose restart app`(`Dockerfile` · `docker-compose.yml` · `Caddyfile`이 바뀌었으면 `docker compose up -d --build`).
   다시 켜지면 점검 예고는 저절로 사라진다(파일에 남기지 않는다). 중간에 실패하면 점검 예고를 거둔다.

관리자 페이지 › 운영 › "점검 예고"에서 직접 걸고 거둘 수도 있다(진행 중인 매치 수가 보인다 — 0이 되면 다시 켜도 된다).

### 점검 예약

같은 카드의 "점검 예약"에 시작 시각과 점검 시간(5분 ~ 12시간)을 정해 두면 서버가 알아서 진행한다(`3. 서버/server.py`의 `maintenance_tick`).

1. 예약한 때부터 게임 메뉴 맨 위에 "서버 점검 예정 — 언제부터 약 몇 분"이 뜬다.
2. 시작 **10분 전** — 점검 예고가 걸린다(새 매치를 막고, 남은 시간이 뜬다).
3. 시작 시각 — 서버 일시정지(점검 화면). 진행 중이던 매치도 그 자리에서 끝난다. 이때 `bash deploy.sh 0`으로 업데이트한다.
4. 끝나는 시각 — 일시정지가 저절로 풀리고 게임이 새로고침된다. 일찍 끝내려면 "서버 상태" 카드의 "해제"(예약도 함께 끝난다).

예약은 `DATA_DIR/maintenance_schedule.json`에 남아 점검 중에 서버를 다시 켜도 이어진다. "예약 취소"는 예약이 건 예고 · 일시정지도 함께 푼다.
로컬 서버(`python3 "3. 서버/server.py"`)에서는 그 카드로 걸고, 0이 되면 손으로 다시 켠다.

- 예전처럼 곧바로 `git pull` → `docker compose restart app`을 해도 되지만, 그 순간 진행 중인 매치가 끊긴다.
- 관리자 페이지의 "버전 공개 예약"은 작업 트리가 깨끗해야 합니다. VM의 저장소에서 파일을 직접
  고치지 마세요(`.env`는 `.gitignore`에 들어 있어 괜찮습니다).

## 이 컴퓨터에서 시험하기

`.env`에서 `DUELS_DOMAIN`을 비우고(=`localhost`) 포트를 바꿔 띄웁니다.

```bash
DUELS_HTTP_PORT=18080
DUELS_HTTPS_PORT=18443
```

`https://localhost:18443`에 접속합니다. 자체 서명 인증서라 브라우저 경고가 뜨는데, 진행하면 됩니다.

### 밸런스를 개발 서버(8080)에 맞추기

이 컴퓨터에서 개발 서버(`python3 "3. 서버/server.py" 8080`)와 Docker 시험 서버(18080)를 함께 띄우면 DB가 따로라 관리자 밸런스 패치가
갈라집니다. `.env`에 아래 한 줄을 넣으면 Docker 서버가 8080의 밸런스를 **따라갑니다**(사용자 요청 — "18080을 8080에 맞춰").

```bash
DUELS_BALANCE_SOURCE=http://host.docker.internal:8080
```

- 5초마다 8080의 패치 기록(`/api/balance/log`)을 받아 자기 기록을 똑같게 만듭니다 — 무기 값 · 패치 노트 · 안티치트 한도가 모두 같아집니다.
- 이 서버의 관리자 페이지에서는 밸런스 패치를 받지 않습니다(두 기록이 다시 갈라지지 않게) — 8080의 관리자 페이지에서 패치하세요.
- 8080이 꺼져 있으면 마지막으로 받은 값으로 돕니다. `.env`를 바꾼 뒤에는 `docker compose up -d app`.
- **실제 서비스 VM의 `.env`에는 넣지 않습니다** — VM은 스스로 원본입니다.

## 백업

- 자동: `backup` 서비스가 `duels-data` 볼륨 안 `backups/duels-YYYYMMDD-HHMMSS.db`로 뜹니다.
  SQLite 온라인 백업이라 서버가 도는 중에도 안전하고, 무결성 검사를 통과한 사본만 남깁니다.
- **볼륨은 VM 디스크 안에 있습니다.** VM 자체가 망가지는 경우에 대비하려면 `backups/`를 VM 밖
  (GCS 등)으로 복사하는 일을 따로 걸어야 합니다. 아직 그 부분은 없습니다.
- 지금 바로 하나 뜨기:

  ```bash
  docker compose exec backup python3 -c "import sys; sys.path.insert(0, '/opt'); import backup; backup.take_backup()"
  ```

- 꺼내 오기: `docker compose cp app:/data/backups/<파일> ./`

### 백업에서 되살리기

```bash
docker compose stop app
docker compose cp ./<백업파일>.db app:/data/duels.db
docker compose start app
```

## 환경변수 (`.env`)

| 이름 | 뜻 |
|---|---|
| `DUELS_DOMAIN` | 접속 도메인. 비우면 `localhost` |
| `DUELS_HTTP_PORT` · `DUELS_HTTPS_PORT` | 바깥에 여는 포트(기본 80 · 443) |
| `DUELS_ADMIN_PASSWORD` | 관리자 계정이 없을 때 만들 비밀번호(6~100자) |
| `TOSS_CLIENT_KEY` · `TOSS_SECRET_KEY` | 토스페이먼츠 키. 비우면 결제가 꺼집니다 |
| `DUELS_SMTP_HOST` · `DUELS_SMTP_PORT` · `DUELS_SMTP_SSL` · `DUELS_SMTP_USER` · `DUELS_SMTP_PASSWORD` · `DUELS_SMTP_FROM` | 2단계 인증 번호를 보낼 메일 서버. **실제 서비스에서는 반드시 채웁니다** — 비우면 메일 대신 `docker compose logs app`에 번호가 찍혀, 2단계 인증을 켠 사람이 로그인하지 못합니다. Gmail은 "앱 비밀번호"를 `DUELS_SMTP_PASSWORD`에 |
| `DUELS_BACKUP_INTERVAL_HOURS` · `DUELS_BACKUP_KEEP` | 백업 주기(시간) · 보관 개수 |
| `DUELS_BALANCE_SOURCE` | (시험용) 밸런스를 따라갈 원본 서버 주소 — 위 "밸런스를 개발 서버(8080)에 맞추기". 실제 서비스에서는 비운다 |

`server.py`는 같은 이름의 환경변수를 먼저 보고, 없으면 예전처럼 `3. 서버/.env`를 읽습니다.

## 알려진 한계

- **판정은 여전히 클라이언트가 합니다.** 프로필 저장(`PUT /api/profile`)은 브라우저가 계산한
  레벨 · 보석 · 랭크를 그대로 저장합니다([3. 서버 기술 선택](../2.%20개발/3.%20서버%20기술%20선택.md)
  "신뢰 모델"). 결제 라이브 키를 켜기 전에 재화 · 랭크 정산을 서버로 옮기는 일이 필요합니다.
- VM 한 대 · SQLite 파일 하나라 VM이 재시작하는 동안은 접속 · 대전 · 결제가 모두 멈춥니다.
- 대전 연결 하나가 서버 스레드 하나를 매치 내내 씁니다. 동시 접속이 수백 명을 넘으면 따로 봐야 합니다.
