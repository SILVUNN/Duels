# DUELS — 서버

[1. 게임](../1.%20게임/README.md)의 계정 생성·로그인·프로필(레벨/경험치/보석/무기 잠금 해제/
일일 퀘스트/무기 퀘스트/스킨) 저장을 맡는 서버입니다. 기술 선택 배경은
[2. 개발/3. 서버 기술 선택](../2.%20개발/3.%20서버%20기술%20선택.md)을 참고하세요.

## 실행 방법

빌드/설치 과정이 없습니다. 저장소 루트에서 그대로 실행하세요.

```bash
python3 "3. 서버/server.py"        # 기본 8080 포트
python3 "3. 서버/server.py" 8081   # 포트를 바꾸고 싶을 때
```

`http://localhost:8080`에 접속하면 정적 파일(`1. 게임/`), `/api/*` 계정 API, `/ws` 실시간
1v1 대전을 같은 서버가 함께 응답합니다 — `1. 게임/`만 따로 `python3 -m http.server`로 띄우면
화면은 뜨지만 로그인은 되지 않습니다.

정적 파일은 gzip으로 압축하고(압축 결과는 메모리에 둔다), ETag를 붙여 `no-cache`로 보냅니다 — 브라우저는 쓸 때마다
바뀌었는지 묻고, 안 바뀐 파일은 304로 본문 없이 끝납니다. 응답은 HTTP/1.1이지만 연결은 요청마다 닫습니다. 자세한 이유는
[2. 개발/5. 성능 최적화](../2.%20개발/5.%20성능%20최적화.md).

호스트를 `""`(모든 인터페이스)로 열어 두기 때문에, 같은 Wi-Fi/LAN의 다른 기기에서도
`http://<이 컴퓨터의 LAN IP>:8080`으로 접속됩니다 — 서버를 띄우면 그 주소를 콘솔에 함께
출력합니다. 방화벽이 켜져 있으면 막힐 수 있습니다.

## 저장 파일

`duels.db`(SQLite, 이 폴더 안에 실행 중 생성됨)에 계정·세션·프로필을 담습니다. 개인 계정
데이터라 커밋하지 않습니다(`.gitignore` 참고). 지우고 다시 실행하면 계정이 전부 초기화됩니다.

보석·코인은 각각 **30자리**까지 담습니다(`currency.py`, `0. 설계/7. 경제 시스템.md` "보유 한도").
Python 정수라 계산은 그대로지만, 브라우저는 16자리(2^53 - 1)를 넘는 JSON 숫자의 끝자리를 잃어서
**모든 JSON 응답에서 그보다 큰 정수는 문자열로** 보냅니다(`send_json` → `currency.js_safe`). 받을 때는
숫자든 숫자 문자열이든 받고(`parse_amount`), 프로필 저장·결제·시즌 보상·상품·관리자 지급 모두
0 ~ 10^30 - 1로 자릅니다(`clamp`).

`wkjwjn` 계정은 개발 중 기능 확인용 테스트 계정입니다(레벨/보석을 임의로 999·1000처럼
맞춰 둔 상태) — 실제 유저 진행도가 아니니 통계·밸런스 판단에 쓰지 마세요.

**관리자 아이디(`wkjwjn`)는 가입으로 만들 수 없습니다**(대소문자만 바꾼 것도). 새 DB에서 누구든 먼저
가입하면 관리자가 되던 구멍을 막은 것입니다. 계정이 없으면 서버가 켜질 때 `DUELS_ADMIN_PASSWORD`로
만들고(`ensure_admin_account`), 이미 있으면 그대로 둡니다 — 이미 쓰던 로컬 DB에는 아무 영향이 없습니다.

### 환경변수

설정은 같은 이름의 환경변수를 먼저 보고, 없으면 `3. 서버/.env`를 읽습니다(`.env.example` 참고).

| 이름 | 뜻 |
|---|---|
| `DUELS_DATA_DIR` | `duels.db`와 런타임 상태 파일(`*_state.json`)을 둘 폴더. 없으면 이 폴더(`3. 서버/`) |
| `DUELS_TRUST_PROXY` | `1`이면 실제 접속 주소를 `X-Forwarded-For` 맨 끝에서 읽는다(투표의 IP당 제한 · 요청 로그). 리버스 프록시 뒤에서만 켠다 |
| `DUELS_ADMIN_PASSWORD` | 관리자 계정이 없을 때 만들 비밀번호 |
| `TOSS_CLIENT_KEY` · `TOSS_SECRET_KEY` | 토스페이먼츠 키 |
| `DUELS_SMTP_HOST` · `DUELS_SMTP_PORT` · `DUELS_SMTP_SSL` · `DUELS_SMTP_USER` · `DUELS_SMTP_PASSWORD` · `DUELS_SMTP_FROM` | 2단계 인증 번호를 보낼 메일 서버(`mailer.py`). 포트는 비우면 587(STARTTLS), `DUELS_SMTP_SSL=1`이면 465. **비우면 메일을 보내지 않고 서버 로그에 번호를 찍는다**(시험용) — 켤 때 콘솔에 어느 쪽인지 나온다 |

실제 서버에 올릴 때는 [4. 배포](../4.%20배포/README.md)의 Docker Compose 구성이 이 값들을 채웁니다.

## 맵 메이커

`maps.py`가 사람들이 만든 맵을 `duels.db`의 `custom_maps`·`custom_map_likes`에 담습니다(`0. 설계/6. 맵/6. 맵 메이커.md`).
다른 사람의 게임이 이 데이터로 맵을 짓기 때문에 저장할 때 종류·범위·개수를 다시 검사합니다(`clean_map`).
커스텀 대전 방은 `match.py`가 관리하고(`custom_create`·`custom_join`), 전적에 남기지 않습니다.

## API

| 메서드 | 경로 | 인증 | 설명 |
|---|---|---|---|
| GET | `/api/maps/mine` | 필요 | 내 맵 목록 |
| GET | `/api/maps/browse?sort=popular\|new` | 필요 | 공개된 맵 목록 |
| GET | `/api/maps/<코드>` | 필요 | 맵 하나 (비공개는 만든 사람만) |
| POST | `/api/maps/save` | 필요 | `{code?, map}` 저장 (code가 없으면 새로 만든다) |
| POST | `/api/maps/delete` | 필요 | `{code}` 지우기 (관리자는 남의 맵도 지운다) |
| POST | `/api/maps/publish` | 필요 | `{code, on}` 공개·비공개 |
| POST | `/api/maps/like` | 필요 | `{code, on}` 좋아요 |
| POST | `/api/signup` | — | `{username, password, pid?}` → 계정 생성, 토큰·프로필 반환. 비속어 · 욕설이 든 아이디는 400(`profanity.py`) |
| POST | `/api/login` | — | `{username, password, pid?}` → 토큰·프로필 반환(2단계 인증을 켜 둔 계정은 대신 `{twoFactor: true, ticket, …}` — 아래 `/api/login/2fa/*`). 게임은 `pid`를 보내고, 다른 기기·브라우저가 이 계정으로 플레이 중이면 409 `ALREADY_PLAYING`(관리자 페이지는 `pid`를 안 보내 제한받지 않는다, `presence.py`) |
| POST | `/api/login/2fa/send` | — | 2단계 인증(`two_factor.py`, 0. 설계/24. 계정 관리.md) — `/api/login`이 켜 둔 계정에 준 `{twoFactor, ticket, emailHint, codeSeconds, resendSeconds}`의 표로 `{ticket, email}`. 등록한 주소와 같아야(대소문자 무시) 영문 대문자 · 숫자 6자리 번호(1분)를 보낸다 → `{ok, expiresIn, resendIn}`. 15초 안에 다시 받으면 429 `code: "wait"`(`retryAfter`) |
| POST | `/api/login/2fa/verify` | — | `{ticket, code}` → 맞으면 `/api/login`과 같은 응답(토큰 · 프로필). 실패는 400에 `code`: `missing` · `expired` · `invalid` · `locked`(5번 틀림) · `ticket`(로그인 표 10분 지남 · 다 씀) |
| POST | `/api/logout` | 토큰 | 현재 세션 토큰 무효화 · 플레이 자리도 푼다 |
| POST | `/api/presence/claim` | 토큰 | `{pid}` — 저장된 세션으로 게임에 다시 들어올 때 자리를 잡는다. 다른 곳이 플레이 중이면 409 `ALREADY_PLAYING` |
| POST | `/api/presence/leave` | 본문 토큰 | `{token, pid}` — 창을 닫을 때 `sendBeacon`으로 자리를 푼다(헤더를 못 붙여 본문에 싣는다). 그 페이지가 잡은 자리만 푼다 |
| GET | `/api/profile` | 토큰 | 현재 프로필 조회 (KST 자정이 지났으면 일일 퀘스트 초기화 — 무기 퀘스트의 2일 주기 초기화는 서버가 아니라 클라이언트가 판단한다) |
| PUT | `/api/profile` | 토큰 | 프로필 전체를 덮어쓴다 (클라이언트가 계산한 값을 그대로 저장). 다른 기기·브라우저가 플레이 중인 세션의 저장은 409 `ALREADY_PLAYING`으로 거절한다 — 밀려난 창의 옛 상태가 진행 상황을 지우지 않게 |
| GET | `/ws?token=<토큰>` | 토큰(쿼리) | 웹소켓 업그레이드 — 1v1 실시간 대전 매치메이킹/중계 |
| POST | `/api/heartbeat` | 토큰 | 로그인한 유저가 메뉴/상점 등에 머물고 있다는 걸 알린다 (관리자 접속자 현황판용) → `{ok, trustRev, notices}` — 관리자가 신뢰도를 바꿨으면 클라이언트가 이 번호로 알아챈다. 본문 `{pid}`로 플레이 자리도 갱신하고, 그 사이 다른 곳이 자리를 잡았으면 409 `ALREADY_PLAYING`(이 창은 밀려났다) — `notices`는 읽지 않은 알림(신고 결과 등, `notices.py`) |
| GET | `/api/leaderboard/weapon?id=` | 토큰 | 무기 하나의 리더보드 — 무기 진행도의 센 수(처치 · 사용 · 묶음 · 밟힘) 순 상위 1000명 `{weapon, rows, myRank, total, totalPlayers, limit, reward}` (`leaderboard.py`의 `weapon_board`). `reward`는 매일 낮 12시 보상(`weapon_rewards.py`)의 다음 지급 시각 · 등수별 보석 |
| GET | `/api/leaderboard/my-weapons` | 토큰 | 내 무기별 등수 `{ranks: {무기 id: 등수}, limit: 500}` — 무기 진행도 창이 500위 안이면 무지개색으로 그린다 |
| POST | `/api/club-tags` | 토큰 | 이름 → 클럽 태그 · 테두리 — 본문 `{names}`(200개까지) → `{tags: {이름: 태그 또는 ""}, frames: {이름: 단 테두리 id}}`. 게임이 화면의 이름 앞에 "태그/ "를 붙이고(0. 설계/17. 클럽.md "태그") 아바타에 시즌 프로 · 엘리트 테두리를 두른다(0. 설계/21. 업적과 칭호.md, `season_honors.py`) |
| POST | `/api/notices/read` | 토큰 | 게임이 보여 준 알림을 읽음으로 — 본문 `{ids}`, 자기 알림만 바뀐다 → `{ok, read}` |
| POST | `/api/account/password` | 토큰 | 비밀번호 바꾸기 — 본문 `{current, next}`, 다른 기기의 로그인을 끊는다(이 세션은 그대로) → `{ok, signedOut}` (0. 설계/24. 계정 관리.md) |
| POST | `/api/account/rename` | 토큰 | 이름(아이디) 바꾸기 — 본문 `{name, password}`, 30일에 한 번 · 버린 이름 30일 보호 · 매치/대기열/파티 중 409 · 관리자 불가. 아이디가 든 모든 칸을 한 트랜잭션에서 고친다(`rename.py`) → `{ok, username, nextAt}` |
| POST | `/api/profile/bio` | 토큰 | 프로필 자기소개(0. 설계/25. 프로필 꾸미기.md) — `{bio}`를 한 줄 60자로 펴고 비속어 검사(`profanity.py`, 걸리면 400 `code: "profanity"`) 뒤 프로필의 bio만 고친다 → `{ok, bio}`. 프로필 저장(`PUT /api/profile`)은 bio를 바꾸지 못한다 |
| POST | `/api/charge/membership/create-order` | 토큰 | 멤버십(0. 설계/26. 멤버십.md) 현금 결제 주문 — `{tier: "premium" | "pro"}`, 금액은 서버(`membership.TIERS` — 10,000 · 25,000원). 승인(`/api/charge/confirm`)되면 그 등급을 30일 늘리고(남아 있으면 그 끝에서) 오늘 몫의 보석을 지급 누계에 더한다(`membership.py`). 프로필 조회 · 로그인 때도 그날 몫(프리미엄 5 · 프로 10)을 준다. `/api/club-tags` 응답의 `marks`가 이름 옆 전용 마크 |
| POST | `/api/profile/theme/buy` · `/api/profile/theme/custom` · `/api/profile/theme/custom/delete` | 토큰 | 프로필 배경(0. 설계/25. 프로필 꾸미기.md) — 보석 상점 배경 사기 `{theme}`(50 보석) · 커스텀 배경 만들기 `{spec}`(50 보석, KST 하루 3개, 30개까지) · 지우기 `{id}`. 보석을 깎고 주는 것을 한 트랜잭션에서 하고 `{profile}`(바뀐 프로필 전체)를 돌려준다. 실패 `code`: gems · daily · full · owned · theme · missing. 산 것 · 만든 것(`decoShop`)은 프로필 저장으로 바뀌지 않는다 |
| GET | `/api/account/2fa` | 토큰 | 2단계 인증 상태 `{enabled, emailHint, codeSeconds, resendSeconds}` |
| POST | `/api/account/2fa/send` | 토큰 | 켜기 전에 그 주소가 내 것인지 — `{email}`로 번호를 보낸다 → `{ok, emailHint, expiresIn, resendIn}` |
| POST | `/api/account/2fa/enable` | 토큰 | `{email, code}` — 받은 번호가 맞으면 켠다 → `{enabled, emailHint}` |
| POST | `/api/account/2fa/disable` | 토큰 | `{password}` — 비밀번호가 맞으면 끈다(틀리면 400 `code: "password"`) → `{enabled: false}` |
| GET | `/api/server-status` | — | `{paused, message}` — 서버 일시정지 여부 |
| GET | `/api/announcement` | — | `{announcement}` — 현재 활성 공지(없으면 null) |
| POST | `/api/weapon-stats` | 토큰 | 라운드가 끝날 때 그 라운드의 무기별 피해·사용 시간을 보고한다 (관리자 페이지 "총" 카드용) |
| GET/POST | `/api/admin/menu-track` | 토큰(관리자) | GET은 지금 고른 메뉴 배경음악, POST `{track}`은 변경(게임에 든 곡 id 또는 만든 곡 id `song-…`) |
| GET/POST | `/api/admin/songs` | 토큰(관리자) | 노래 만들기(0. 설계/23. 노래 만들기.md) — GET은 저장한 곡 전부(곡 데이터 포함), POST `{id?, song}`은 새로 만들기 · 고치기(`songs.py`가 다시 검사, 본문 64KB까지) |
| POST | `/api/admin/songs/delete` | 토큰(관리자) | `{id}` — 곡 지우기. 메뉴에서 트는 곡이면 1번 곡으로 돌린다 |
| GET | `/api/menu-song` | — | 메뉴 배경음악으로 고른 곡이 만든 곡이면 `{id, rev, song}`(아니면 404) — 게임이 받아 직접 굽는다 |
| POST | `/api/admin/reset-password` | 토큰(관리자) | `{username}` — 비밀번호를 잊은 계정에 10자 임시 비밀번호를 만들어 응답으로 한 번만 준다(저장하지 않음), 그 계정의 모든 로그인을 끊는다. 관리자 계정은 안 된다 → `{ok, username, password}` |
| POST | `/api/admin/two-factor-off` | 토큰(관리자) | `{username}` — 등록한 이메일을 잃은 계정의 2단계 인증을 끈다(본인 확인은 관리자가 따로) → `{ok, username, wasOn}` |
| POST | `/api/admin/give-pass-tokens` | 토큰(관리자) | `{username, amount}` — 패스 토큰 지급(1000 이하). 지급 누계만 올리고 게임이 그 차이를 패스에 더한다 |
| POST | `/api/admin/give-draws` | 토큰(관리자) | `{username, amount}` — 스킨 뽑기 지급(10000 이하). 패스 토큰과 같은 지급 누계 방식이다(얼리액세스 티켓 지급 자리) |
| POST | `/api/admin/give-levels` · `/api/admin/take-levels` | 토큰(관리자) | `{username, amount}` — 레벨 지급 · 차감(1000조 이하, 1 아래로는 안 내려감). 같은 지급 누계 방식(`levelGrants` · `levelTakes`) |
| POST | `/api/admin/give-win-streak` | 토큰(관리자) | `{username, amount}` — 지금 연승에 더한다(1000조 이하, 최고 연승도 따라 오름 · 연승은 9000조까지 저장). 같은 지급 누계 방식(`winStreakGrants`) |
| POST | `/api/admin/membership/lookup` · `/give` · `/revoke` | 토큰(관리자) | 멤버십(0. 설계/26. 멤버십.md "관리자 지급") — `{username}`은 지금 상태, `{username, tier, days}`는 그 등급을 days일(1~3650, 빼면 30) 늘리고(남아 있으면 그 끝에서) 오늘 몫 보석도 준다, `{username, tier}` 해제는 그 등급을 바로 끝낸다(다른 등급 · 이미 준 보석은 그대로). 한 트랜잭션 → `{username, tier, premiumUntil, proUntil, now, dailyGems?, wasOn?}` |
| POST | `/api/admin/roulette-filter` | 토큰(관리자) | `{slots, rarities}` — 관리자 계정의 룰렛에서 나올 칸과 스킨 등급. 둘 다 비우면 원래 확률 |
| POST | `/api/admin/draw-filter` | 토큰(관리자) | `{rarities}` — 관리자 계정의 스킨 뽑기에서 나올 등급. 비우면 원래 확률 |
| POST | `/api/admin/cheats` | 토큰(관리자) | `{fly, aim, noclip, speed, speedMult}` — 관리자 계정의 개발자 치트(스피드 배수 1 ~ 20). 하나라도 켜면 안티치트 예외(`anticheat.set_cheat_exempt`) |
| GET | `/api/bundles` | 토큰 | 지금 판매 중인 상품 목록 + 내 남은 구매 횟수 (`bundles.py`) |
| POST | `/api/bundles/buy` | 토큰 | `{bundleId}` → **보석** 상품을 그 자리에서 구매·지급, 갱신된 프로필 반환 |
| POST | `/api/charge/weapon/create-order` | 토큰 | `{weaponId}` → 현금 전용 무기(산탄총)의 결제 주문 생성 (금액은 서버가 `weapon_prices.WEAPON_CASH_PRICES_WON`에서 읽는다) |
| POST | `/api/charge/draws/create-order` | 토큰 | `{count}`(1~100) → 스킨 뽑기 결제 주문 생성 (1개 5,000원, 승인되면 `drawGrants`에 더한다 — 0. 설계/14. 스킨 뽑기.md) |
| POST | `/api/charge/bundle/create-order` | 토큰 | `{bundleId}` → **현금** 상품의 결제 주문 생성 (금액은 서버가 상품 정의에서 읽는다) |
| POST | `/api/charge/pass/create-order` | 토큰 | 이번 달 패스 현금 결제 주문 생성 — 본문 `tier`가 `"ultimate"`면 **얼티밋**(40,000원), 아니면 **로얄**(20,000원). 이미 가진 패스면 거부 (`battle_pass.py`, 0. 설계/13. 패스.md) |
| POST | `/api/pass/ultimate/buy-rubies` | 토큰 | 루비 15개로 이번 달 **얼티밋 패스** 구매 — 서버가 루비를 깎고 얼티밋·로얄을 켠 프로필 반환. 얼티밋 소유(`passUltimateMonth`)도 프로필 저장으로 바뀌지 않는다 (`battle_pass.py`) |
| POST | `/api/pass/royal/buy-rubies` | 토큰 | 루비 5개로 이번 달 로얄 패스 구매 — 서버가 루비를 깎고 로얄을 켠 프로필 반환. 로얄 소유(`passRoyalMonth`)는 프로필 저장으로 못 바꾼다 |
| GET/POST | `/api/admin/bots` | 토큰(관리자) | GET은 봇 계정 수, POST `{count, rankPoints}`는 시험용 봇 계정 일괄 생성 (`bots.py`) |
| POST | `/api/admin/bots/give` | 토큰(관리자) | 봇에게 주기 `{target, kind, amount, weapon?, spread?}` — `kind`: `level` · `winStreak` · `weaponCount`(무기 진행도 수) · `kills`(총 킬 + 기간 기록). `target`이 비면 모든 봇, `spread`면 봇마다 1 ~ amount 무작위. 봇만 된다(`bots.give`) → `{bots, given}` |
| GET | `/api/admin/anticheat` | 토큰(관리자) | 의심 점수가 쌓인 계정 목록과 왜 걸렸는지 (`anticheat.py`) |
| POST | `/api/admin/anticheat/reset` | 토큰(관리자) | `{username}` 계정의 의심 기록 초기화 |
| GET | `/api/balance` | 없음 | 무기 밸런스 패치 — 지금 덮어쓸 값(`overrides`)과 패치 기록(최신이 앞, 전 → 후). 게임이 켜질 때 받고(`src/config.js`), 상태 조회의 `balanceRev`가 바뀌면 다시 받는다 (`balance.py`) |
| POST | `/api/admin/balance` | 토큰(관리자) | `{changes: [{weapon, path, before, after}], note, limits}` — 관리자 페이지가 두 번 확인받은 뒤 보낸다. 무기 · 칸 · 숫자를 검사해 기록하고, `limits`로 안티치트 한도를 넓힌다 (`balance.py`). 다른 서버를 따라가는 서버(`DUELS_BALANCE_SOURCE`)는 409로 거절한다 |
| GET | `/api/balance/log` | 없음 | 패치 기록 전부(한도 · 패치한 사람 포함, 오래된 것부터) — 다른 서버가 `DUELS_BALANCE_SOURCE`로 이 서버의 밸런스를 따라올 때 5초마다 받아 간다 (`balance.py`의 `sync_from_source`) |
| POST | `/api/admin/bots/delete-all` | 토큰(관리자) | `is_bot` 표식이 붙은 계정 전부와 그 흔적을 지운다 |
| GET/POST | `/api/admin/*` | 토큰(관리자) | 관리자 페이지(`/admin`) 전용 — 아래 "관리자 페이지" 참고. 보석 지급 · 제거(`give-gems` · `take-gems`)와 코인 지급(`give-coins`)은 지갑이 아니라 지급 누계(`gemGrants` · `gemTakes` · `coinGrants`)를 올리고 게임이 그 차이를 지갑에 넣는다. 랭크 조정(`rank-adjust`)은 `rankRev`를 올려 접속 중인 게임이 옛 점수로 덮지 못하게 한다 |
| POST | `/api/admin/trust-lookup` | 토큰(관리자) | `{username}` → 그 계정의 신뢰도·이탈 기록·연속 완주 |
| POST | `/api/admin/set-trust` | 토큰(관리자) | `{username, trust}` 신뢰도를 0~100 값으로 바꾼다 · `{username, reset: true}` 100/0/0으로 초기화. 접속 중인 클라이언트가 덮지 못하게 `trustRev`를 올린다(`0. 설계/8. 신뢰도.md` "관리자 조정") |
| POST | `/api/party/poll` | 토큰 | `{ready, rankedReady}` → 내 방·받은 초대 (`party.py`, 메뉴에 있는 동안 3초마다 — 하트비트를 겸한다) |
| POST | `/api/party/invite` · `cancel-invite` · `kick` | 토큰 | `{username}` — 접속 중인 친구 초대(방이 없으면 만든다) / 초대 취소 / 내보내기(방장만) |
| POST | `/api/party/accept` · `decline` | 토큰 | `{from}` — 받은 초대 수락(그 방으로 옮긴다) / 거절 |
| POST | `/api/party/leave` | 토큰 | 방에서 나간다 — 방장이 나가면 다음 사람이 방장이 된다 |
| POST | `/api/party/search` · `search-cancel` | 토큰 | `{teamSize, mode}` 방장이 같은 팀으로 찾기 시작(`mode`: `ranked` 랭크전 · `normal` 일반 매치 — 랭크전은 팀원 전원이 `rankedReady`여야 한다) / 팀원이 거절해 취소 |
| GET | `/api/leaderboard` (추가 칸) | 토큰 | 레벨 · 랭크(`byLevel` · `byRank`)에 더해 `byRankMax`(역대 최고 점수 순) · `byStreak`(지금 연승 순) · `byStreakBest`(역대 최고 연승 순, 둘 다 2연승 이상만)와 각각의 내 순위(`myRankMaxRank` · `myStreakRank` · `myStreakBestRank`) |
| GET | `/api/skins/owners?ids=a,b` | 토큰 | 아이템(무기 스킨 · 꾸미기) id마다 그것을 **지금 가진 계정 수** — `{ owners: { id: 수 } }`. 한 계정은 1개로 세고(가진 목록에 같은 id가 두 번 있어도), 봇 계정은 빼고, 장착만 된 것은 세지 않는다. 얼티밋이 세상에 몇 개 있는지 보여 주는 데 쓴다(`skin_owners.py`, 프로필 저장 뒤 5초 · 그 밖엔 60초마다 다시 센다). id는 영문 · 숫자, 한 번에 20개까지 |
| GET | `/api/club` | 토큰 | 내 클럽(구성원 — 랭크 포인트 · 리더보드 등수 `rankPosition` 포함 · 운영진 이상이면 받은 가입 신청) 또는 보낸 가입 신청 + `config`(개설 비용 50 · 정원 50) (`clubs.py`, `0. 설계/17. 클럽.md`) |
| POST | `/api/club/list` | 토큰 | `{query}` → 클럽 목록(사람 많은 순, 검색어가 있으면 이름 검색) |
| POST | `/api/club/create` | 토큰 | `{name, description, badge, color, joinMode, tag}` — **서버가 보석 50개를 깎고** 클럽을 만든다. 깎은 프로필(`profile`)과 `overview` 반환 |
| POST | `/api/club/join` · `cancel` · `leave` | 토큰 | `{clubId}` 가입(승인제면 신청) / 신청 취소 / 탈퇴(클럽장이 나가면 가장 먼저 들어온 사람이 승계, 마지막 한 사람이 나가면 클럽 삭제) |
| POST | `/api/club/accept` · `decline` | 토큰(운영진 이상) | `{username}` 가입 신청 수락 / 거절 |
| POST | `/api/club/role` · `kick` | 토큰(부클럽장 이상) | `{username, role}` 등급 바꾸기(`vice`·`officer`·`member`) / `{username}` 내보내기 — 둘 다 자기보다 낮은 등급에게만 |
| POST | `/api/club/transfer` · `settings` | 토큰(클럽장) | `{username}` 클럽장 넘기기(넘긴 사람은 부클럽장) / `{description, joinMode, badge, color}` 설정 |
| GET | `/api/matches?username=&kind=` | 토큰 | 그 사람의 전적(끝난 매치 30판·요약)과 지금 대전 중이면 관전 정보 (`matches.py`, `0. 설계/12. 전적과 관전.md`), 그 사람의 클럽 · 등급(`club`) · 리더보드 등수(`rankPosition` — 엘리트 · 프로 판정용) |
| POST | `/api/matches/ai` | 토큰 | `{result}` AI 일반 매치·봇 랭크 매치 결과 한 줄 |
| GET | `/ws?token=<토큰>&spectate=<이름>` | 토큰(쿼리) | 웹소켓 — 그 사람의 매치를 **5초 늦게** 관전 |

인증이 필요한 요청은 `Authorization: Bearer <토큰>` 헤더를 보냅니다(`/ws`만 예외 — 브라우저
WebSocket API가 커스텀 헤더를 못 보내 쿼리 스트링으로 받는다). 자세한 신뢰 모델(왜 서버가
값을 검증하지 않는지, 1v1 대전의 판정 권위 모델)은
[2. 개발/3. 서버 기술 선택](../2.%20개발/3.%20서버%20기술%20선택.md)을 참고하세요.

## 관리자 페이지 (`/admin`)

사용자 요청으로 추가한 운영 도구입니다. 서버를 띄운 뒤 `http://localhost:8080/admin`으로
접속해 로그인하세요 — **게임 계정이면 누구나 로그인은 되지만**, 관리자 계정
(`ADMIN_USERNAME`)이 아니면 접속자 현황판과 총 통계만 보이고 나머지 카드는 전부 숨겨집니다
(사용자 요청 — "일반인들은 웹사이트로 로그인시에 접속자 현황만 볼수 있게", 뒤에 "총 탭은 볼 수 있게"). 일반 계정은 접속자 현황과 총 통계(`/api/admin/weapon-stats`)를 봅니다. 관리자
계정으로 로그인하면 다음을 할 수 있습니다.

- **접속자 현황판** — 지금 메뉴/상점에 머무는 유저(`/api/heartbeat`로 20초마다 알려온 것)와
  대기열/대전 중인 유저(`match.py`)를 합쳐서 3초마다 보여줍니다. 총 가입자 수·오늘 신규가입자
  수, 시간당 평균 동접자 추이(꺾은선 그래프)도 함께 보여줍니다. 일반 계정도 볼 수 있는
  유일한 카드입니다.
- **전체 공지** — 등록하면 모든 클라이언트가 30초 폴링 안에 모달로 한 번 보게 됩니다
  (`1. 게임/src/main.js`의 `pollAnnouncement`). 이력은 지우지 않고 계속 쌓입니다.
- **서버 일시정지** — 켜면 `/api/admin/*`·`/api/login`·`/api/logout`을 뺀 모든 `/api/*`
  요청과 새 `/ws` 연결이 즉시 503을 받고, 이미 대기열/대전 중이던 연결에는 웹소켓으로
  바로 알립니다(`match.py`의 `broadcast_pause`) — "모든 접속자의 일괄 접속 차단"을
  구현한 것입니다. 상태는 `pause_state.json`(커밋하지 않음)에 저장돼 서버를 재시작해도
  유지됩니다. **관리자(`wkjwjn`) 계정만은 예외**입니다(사용자 요청 — "관리자 계정인
  wkjwjn만 서버 일시정지를 해도 할수 있게") — 자기 세션으로 보내는 요청은 일시정지
  중에도 평소처럼 통과하고(`pause_blocked()`/`match.handle()`이 토큰의 주인을 봐서
  판단), 게임 화면의 점검 오버레이도 안 뜹니다(`/api/server-status`의 `exempt`).
- **강제 로그아웃** — 특정 아이디의 모든 세션 토큰을 즉시 무효화합니다(다시 로그인은
  바로 가능).
- **플레이어 차단** — 강제 로그아웃과 달리, 지정한 기간(분/시간/일) 동안 그 계정의
  로그인 자체를 막습니다. 끊는 즉시 기존 세션도 함께 무효화되고, 차단 중인 계정은
  리더보드에서도 빠집니다(`3. 서버/leaderboard.py`). 관리자 계정은 차단 대상에서
  제외됩니다.
- **랭크 포인트 조정** — 아이디를 지정해 그 계정의 랭크 포인트를 등급별 바로가기 버튼이나
  직접 입력으로 설정합니다. `wkjwjn`을 넣으면 매치 없이 랭크 배지(`1. 게임/src/rankBadge.js`)를
  등급별로 미리 보는 용도로, 다른 아이디를 넣으면 그 플레이어의 랭크를 직접 조정하는
  용도로 씁니다(`0. 설계/4. 랭크 시스템.md` "관리자 페이지의 랭크 포인트 조정" 참고).
- **보석 지급** — 아이디와 수량을 입력하면 그 계정의 보석에 더해집니다(설정이 아니라 지급).
- **총** — 무기별 **1초당 넣을 수 있는 최대 피해**와 **쓰인 횟수**를 많이 쓰인 순으로
  보여줍니다(사용자 확정 — "무기별 1초당 넣을수 있는 최대 데미지랑, 쓰인 총의 횟수").
  구간은 **24시간 / 3일 / 7일 / 1달** 중에 고르고, 맨 윗줄(제일 많이 쓰인 총)에는 "최다"
  표가 붙습니다. 두 값의 성격이 다릅니다:
  - **1초당 최대 피해** — `1. 게임/src/config.js`의 `WEAPONS`에서 **관리자 페이지가 그
    자리에서 계산**합니다(`admin.js`의 `maxDpsOf`). 서버를 거치지 않으므로 무기 수치를
    고치면 즉시 따라오고, 구간을 바꿔도 값은 같습니다. "최대"의 뜻에 맞춰 재장전은 빼고
    세는데, 1초 안에는 어차피 어느 무기도 탄창이 바닥나지 않습니다. 피해가 없는 무기
    (메디킷·워혼)는 목록에서 빠집니다.
    - 주기 계산은 **실제 발사 코드**(`1. 게임/src/weapons.js`의 `fire()`)에 맞췄습니다:
      일반 무기는 `fireDelay`마다 1발, **점사**는 점사 안에서 `burstFireDelay`로 빨리
      나가고 마지막 발 뒤에만 `fireDelay`를 기다리므로 한 주기가
      `(발수-1) × burstFireDelay + fireDelay`, **산탄**(`pelletsPerShot`)은 한 번에 그만큼
      나가므로 한 번 쏠 때 피해가 곱절, C4처럼 `cooldown`이 있으면 그게 주기입니다.
    - 이 둘을 빼먹으면 크게 틀립니다 — 점사소총은 실제(78.1)보다 60% 높은 125로, 스프레이는
      실제(76.9)의 1/4인 19.2로 나옵니다. 실제로 그렇게 틀렸다가 고쳤습니다.
  - **쓰인 횟수** — 그 기간에 그 무기가 쓰인 **라운드 수**입니다. 라운드가 끝날 때마다
    클라이언트가 그 라운드에 쓴 무기를 `/api/weapon-stats`로 보고하고
    (`1. 게임/src/main.js`의 `flushWeaponStats`), 서버가 시간 단위로 누적합니다
    (`admin.py`의 `record_weapon_round`, `weapon_stats` 테이블). 동접자 통계와 같은
    "시간 버킷" 방식이라 구간 합계를 `hour_key` 문자열 비교 하나로 구합니다.
  - 보고에는 **입힌 피해와 들고 있던 시간도 함께** 담겨 서버에 쌓입니다. 지금 화면에는
    안 쓰지만, 나중에 "이론상 최대 DPS 대비 실제 전투 효율"을 보고 싶을 때 쓰려고 남겨
    뒀습니다.
  - 다른 값들과 같은 **클라이언트 신뢰 모델**이라 서버는 형식과 상한(한 라운드 10분·
    피해 10만)만 보고 그대로 누적합니다 — 치트 방지는 범위 밖이고, 그 상한은 오염된 값
    하나가 통계를 망가뜨리지 않게 두는 안전장치입니다.
- **안티치트** — 사람이 낼 수 없는 값을 잡아 의심 점수를 쌓습니다(사용자 요청,
  `0. 설계/10. 안티치트.md`, `anticheat.py`). **차단이 아니라 탐지입니다** — 이 서버는
  클라이언트가 계산한 값을 저장·중계하는 구조라, 조작 자체를 막을 방법이 없습니다.
  - **거부하는 것**(매치 중 메시지): 과속·순간이동(`state`), 한 방/초당 피해·초당 횟수
    상한 초과(`hit`). 하나 버려도 그 프레임만 손해라 거부해도 안전합니다.
  - **기록만 하는 것**(프로필 저장): 재화 폭증, 랭크 포인트 비정상 변동. 저장을 막으면
    판단이 틀렸을 때 그 사람의 진행 상황이 사라지므로 절대 거부하지 않습니다.
  - **통계 탐지**: 매치가 끝날 때 클라이언트가 `match_stats`로 보고하는 명중률·헤드샷
    비율·즉시 반응 횟수를 봅니다. 표본이 적으면(20발/10킬 미만) 판단하지 않습니다.
  - 점수가 **120점**을 넘으면 랭크전 참가가 자동으로 막히고(일반 매치는 가능),
    **영구 차단은 하지 않습니다** — 관리자 페이지 목록을 보고 사람이 기존 차단 기능으로
    합니다. 멀쩡히 플레이하면 하루 10점씩 깎입니다.
  - 관리자 API: `GET /api/admin/anticheat`(목록), `POST /api/admin/anticheat/reset`
    (`{username}` — 거짓 양성을 되돌리는 길).
- **신뢰도** — 프로필에 `trust`(100에서 시작) / `trustLeaveCount` / `trustCleanStreak`로
  저장합니다(사용자 요청, `0. 설계/8. 신뢰도.md`). 깎고 되돌리는 계산은 클라이언트
  (`1. 게임/src/trust.js`)가 하고 서버는 **0~100 범위로 끌어당겨 저장만** 합니다 — 다른
  값들과 같은 신뢰 모델입니다. 범위 밖 값이 와도 저장을 거부하지 않습니다(표시가 깨지는
  것보다 프로필 저장 전체가 실패하는 쪽이 더 나쁩니다). 이 필드가 없는 기존 계정은 100으로
  읽힙니다.
- **휴면 방지 랭크 매치** — 다이아 이상에서 주당 요구 판수를 못 채우면 매주 월요일
  09:00 KST부터 **매일 30점**씩 깎습니다(사용자 요청, `0. 설계/9. 휴면 방지.md`,
  `dormancy.py`). 판수는 클라이언트가 세고 **경계 판정과 차감은 서버**가 합니다 —
  접속하지 않는 계정에도 적용돼야 하기 때문입니다.
  - cron이 없어 `season.py`와 같은 **지연 평가**입니다: 로그인·리더보드 조회 때
    `dormancy.maybe_apply_all()`이 모든 프로필의 밀린 경계를 한 번에 따라잡고, 프로필
    저장(PUT) 때도 그 계정 하나를 따라잡습니다(메뉴를 열어 둔 채 기한을 넘긴 세션이
    차감 전 점수를 덮어쓰지 않도록).
  - 어디까지 처리했는지(`dormancyBoundary`, UTC 날짜 번호)를 프로필에 적어 두므로 같은
    날이 두 번 깎이지 않습니다. 09:00 KST는 UTC 자정과 같은 순간이라 경계 계산에
    시간대 변환이 필요 없습니다.
- **메뉴 배경음악** — 시작 메뉴에서 어떤 곡을 틀지 고릅니다(사용자 요청 — "그 노래를
  선택할수 있는 걸 관리자 페이지에 만들고"). 곡 목록은 관리자 페이지가
  `1. 게임/src/menuSound.js`의 `MENU_TRACKS`를 그대로 읽어 그리므로, 곡을 추가하면 카드가
  자동으로 따라옵니다.
  - 고른 곡은 `menu_music_state.json`(커밋하지 않음)에 남고, **`/api/server-status` 응답에
    실려** 모든 접속자에게 퍼집니다 — 그 응답은 클라이언트가 이미 폴링하고 있어서
    곡 선택을 위한 요청이 하나도 늘지 않습니다.
  - 서버는 곡 id를 검증용으로만 들고 있습니다(`MENU_TRACK_IDS` — 지금 `doom`·`standing`·
    `afterglow`·`horizon`·`overdrive`·`pixelrush`·`mirrorball`·`eclipse`) — 곡을 추가하면 `menuSound.js`와 함께 고칩니다. 새 id는 **서버를 다시 띄워야**
    받아들여집니다. 상태 파일이 깨졌거나 모르는 id가 적혀 있으면 1번 곡으로
    떨어집니다.
  - 클라이언트는 이 응답으로 곡을 받기 전에는 아무것도 틀지 않고, 재생은 탭마다 따로 돌므로 마지막으로 튼 탭만
    소리를 내며 가려진 탭은 멈춥니다(`menuSound.js`) — 기본값인 1번 곡이 다른 탭의 곡과 겹치던 문제의 재발 방지입니다.
  - **관리자가 만든 곡**(관리자 페이지 › 노래 › 노래 만들기, `songs.py`, [0. 설계/23. 노래 만들기.md](../0.%20설계/23.%20노래%20만들기.md))도
    고를 수 있습니다. 곡 데이터는 DB의 `songs` 표에 있고, 고른 곡이면 `/api/server-status`에 판(`menuSongRev`, 마지막 저장 시각)이
    실려 게임이 바뀐 판을 `/api/menu-song`에서 받아 갑니다. 만든 곡은 서버를 다시 띄우지 않아도 바로 고를 수 있고, 지우면 그 곡을
    고른 상태는 1번 곡으로 돌아갑니다.
- **봇 계정 (시험용)** — 리더보드·랭크 경계처럼 **사람이 많아야 확인되는 것**을 시험할
  계정을 한꺼번에 만들고, 한 번에 전부 지웁니다(사용자 요청 — "봇 계정 73개를 더
  만들어주고 ... 관리자 페이지에 봇 모두 제거를 넣어서 한꺼번에 다 제거할수 있게").
  개수와 랭크 포인트를 정해 만들면 `bot_0001` 식으로 빈 번호를 찾아 붙습니다.
  - 봇 판별은 **아이디 패턴이 아니라 `accounts.is_bot` 표식**입니다 — 지우는 기능이라
    추측에 맡기면 `bot_test` 같은 아이디로 가입한 실제 유저까지 지워집니다.
  - 봇은 **로그인할 수 없습니다** — 비밀번호 해시 자리에 무작위 바이트를 넣고 어디에도
    남기지 않습니다. 봇으로 들어가 볼 일이 생기면 지우고 다시 만드는 쪽이 맞습니다.
  - 봇도 **리더보드에는 그대로 나옵니다** — 등수를 채우는 것이 목적이라 빼면 시험이
    안 됩니다.
  - **봇에게 주기** — 레벨 · 연승 · 무기별 처치 · 킬 수를 봇에게 더해 레벨 · 연승 · 킬 · 무기 리더보드를 채웁니다(사용자 요청 —
    "관리자 페이지에서 봇한테 레벨도 주고, 연승도 주고, 무기별 처치도 주고, 킬수도 줄수 있게"). 봇은 로그인하지 않아 서버가 프로필 값을
    직접 바꿉니다(사람 계정에는 쓸 수 없습니다). 아이디를 비우면 모든 봇, "봇마다 무작위"를 켜면 동점 없이 퍼집니다.
  - "봇 모두 제거"는 계정·프로필·처치 기록·알림·세션·주문·투표·상품 구매 기록·차단을 **한 트랜잭션**에서
    지웁니다. 일부만 지워지면 "계정은 없는데 리더보드에 남아 있는" 유령이 생깁니다.
  - 로직은 `3. 서버/bots.py`입니다. 한 번에 500개까지 만들 수 있습니다(오타 방지 상한).
- **판매 상품** — 무기·보석·코인을 묶어 **현금 또는 보석**으로 파는 상품을 만들고 내립니다
  (사용자 요청 — "관리자 페이지에서 돈으로 살수 있는 상품 ... 묶어서 판매할수 있다").
  이름·결제 수단·가격·판매 기간(시작/종료)·1인당 구매 횟수(0은 무제한)를 관리자가 정합니다.
  만든 상품은 게임의 **상점**(스킨 목록 아래, 예전 "스킨 상점")에 바로 뜹니다.
  - 로직은 `3. 서버/bundles.py`, 저장은 `bundles`·`bundle_purchases` 테이블입니다.
  - **이 기능만 서버가 계산 주체입니다** — 다른 값은 클라이언트가 계산하고 서버가 저장만
    하지만, 구매 횟수와 판매 기간은 클라이언트를 믿으면 새로고침·기기 시계로 뚫립니다
    (`0. 설계/7. 경제 시스템.md` "판매 상품" 참고). 보석 결제는 서버가 보석을 깎고 지급을
    한 트랜잭션에서 처리하고, 현금 결제는 보석 현질과 같은 토스페이먼츠 흐름을 탑니다.
  - "내리기"는 행을 지우지 않고 `removed`만 세웁니다 — 이미 팔린 주문이 그 상품을
    가리키기 때문입니다. 플레이어 상점에서는 즉시 빠집니다.
- **버전 공개 예약** — 새 버전은 기본적으로 커밋 즉시 모두에게 바로 보입니다. 특정 시각까지
  미루고 싶으면 이 카드에서 시각을 고르세요(`2. 개발/2. 릴리스 절차.md` "새 버전이 실제
  플레이어에게 적용되는 시점" 참고) — 예전엔 release.sh가 PATCH 15분/MINOR 1시간으로
  자동 지연시켰는데, 이제는 관리자가 직접 고른다.

### 화면 구성 (설계 결정, 사용자 요청 — "아얘 관리자 페이지를 더 세련되게")

카드 14장이 아무 구분 없이 한 그리드에 깔려 있어 "기능을 쌓아 둔 판"처럼 보였습니다.
성격별로 **여섯 묶음**으로 나누고 사이에 머리줄을 둬서 읽는 순서를 만들었습니다 —
**현황 / 운영 / 계정 / 지급 / 상점 / 배포** 순이고, 위험한 조작일수록 아래가 아니라 위쪽
묶음에 모읍니다. "판매 상품" 카드만은 입력이 많아 그리드 한 칸(380px)에 안 들어가서
한 줄을 통째로 씁니다(`.cardWide`). 머리줄은 그리드 한 줄을 통째로 차지해(`grid-column: 1 / -1`) 카드
흐름을 끊지 않습니다.

카드마다 **색조**(`data-tone`)를 둡니다 — 전부 같은 금색이면 평평해 보여서,
아이콘 칸과 위 테두리 선이 그 색을 따릅니다. 색은 쓰임새를 따릅니다: **되돌리기 어려운
조작은 빨강**(일시정지·강제 퇴장·차단), **지급은 초록**, **현황·배포는 청록**, 나머지는
금색. 묶음 머리줄은 관리자 전용 카드와 함께 숨겨지므로(`adminOnly`), 일반 계정에는
"현황" 묶음과 접속자 현황 카드만 보입니다.

정적 파일은 `3. 서버/admin/`에 있고(`1. 게임/` 밖), 관련 서버 로직은 `3. 서버/admin.py`에
모여 있습니다 — "새 버전 지연 적용"(아래)의 영향을 받지 않고 항상 최신 파일을 그대로
서빙합니다.

## 1v1 실시간 대전 (`/ws`)

`match.py`가 담당합니다. Flask/외부 패키지 없이 표준 라이브러리만으로 RFC6455 웹소켓 핸드셰이크와
프레임을 직접 구현했고, 서버는 매치메이킹(선착순 큐)과 두 소켓 사이 메시지 중계만 합니다.
큐에는 **묶음** 단위로 들어갑니다 — 혼자면 1명 묶음, 친구와 방(`party.py`)으로 찾으면 그 방
사람들이 한 묶음이고, 묶음은 쪼개지지 않고 같은 팀이 됩니다(`0. 설계/11. 친구.md` "초대와 방") —
위치·피격 판정은 검증하지 않고 그대로 전달하는 클라이언트 신뢰 모델입니다. 설계 배경은
[2. 개발/3. 서버 기술 선택](../2.%20개발/3.%20서버%20기술%20선택.md)을 참고하세요.

- **전적**(`matches.py`) — 방이 만들어지는 순간 서버가 기록을 열고(양 팀 명단·그때 랭크 포인트),
  끝나면 각자 보내는 `match_result`로 마무리합니다. 보고 없이 나가 방이 깨지면 "이탈"로 닫히고,
  서버가 매치 도중 꺼졌으면 다시 켤 때 "중단됨"으로 닫습니다.
- **관전** — `/ws?…&spectate=<이름>`으로 붙은 관전자에게 그 방의 중계를 **서버가 5초 늦춰** 보냅니다
  (방마다 최근 6.5초를 쌓아 두고 관전자마다 펌프 스레드가 5초 지난 것만 보낸다). 한 방에 최대 10명,
  그 매치 선수는 관전할 수 없습니다. 스코어·라운드 단계는 선수들이 따로 보내는 `status`(관전자 전용)로
  받습니다. 자세한 건 `0. 설계/12. 전적과 관전.md`.
- `matched`에 `side`(A/B — A 빨간 스폰, B 파란 스폰)와 `matchId`가 실립니다.
- **구역 규칙 · 밴픽 · 3판2선**(`rank_rules.py`, `0. 설계/4. 랭크 시스템.md` "구역별 규칙") — 랭크전은 ±2랭크이면서
  같은 구역(브론즈~에메랄드 · 다이아 이상)끼리만 잡는다. 모든 랭크가 밴픽이고 다이아부터 3판2선이다. `queue_join` 때
  DB의 레벨(20 이상) · 계정 생성 시각(3일 이후) · 보유 무기(슬롯별 3개, 신화부터 5·4·5)를 검사해 모자라면
  `error`(방이면 `party_cancel`)로 막는다(`match.py`의 `_ranked_entry_error`). `matched`에 `rules`(`bans`·`bestOf`·
  `banSeconds`)가 실리고, 밴픽이면 `ban`(첫 판)도 함께 온다. 프로필 · 로그인 응답에는 `accountCreatedAt`이 실린다
  (랭크전 창의 참가 조건 표시용).
  - 밴: 클라이언트가 `ban` `{slot, weapon}` → 서버가 규칙(팀당 슬롯마다 1개, 팀원 몫 남기기)을 검사해 그 팀에만
    `ban_update` `{teamBans}`. 양 팀이 다 고르거나 30초(+1.5초)가 지나면 못 고른 몫을 무작위로 채워 전원에게
    `ban_done` `{bans: {A, B}}`. 판정 권위는 서버다.
  - 3판2선: 판이 끝나면 각자 `game_end` `{game, winner: "A"|"B"|null}` → 전원이 보고하거나 첫 보고 뒤 5초가 지나면
    많은 쪽으로 정해(반반이면 무승부) 전원에게 `series` `{game, winner, wins, over, seriesWinner}`. 안 끝났으면 4초 뒤
    `ban_start` `{game, seconds}`로 다음 판 밴이 시작된다. 방은 시리즈가 끝날 때까지 유지된다.
- **동시 사망 판정용 서버 시각**(`0. 설계/2. 게임 시스템.md` "동시 사망") — 라운드 승패는 클라이언트마다
  따로 정하므로, 0.001초 안에 함께 죽었는지 가리려면 모두가 같은 시계를 써야 합니다. 서버가 중계하는
  `opponent_hit`에 `st`(서버 시각, ms)를 붙이고, `death`를 받으면 사망 시각 `at`을 정해 `opponent_death`에
  실어 보내며 죽은 본인에게도 `death_at`으로 돌려줍니다. `at`은 막타의 `st`(클라이언트가 `hitSt`로 되보냄)이고,
  그게 없거나 10초보다 오래됐거나 미래면 `death`를 받은 시각입니다. 시계는 `time.monotonic()`이라
  **이 기능을 바꾸면 서버를 다시 띄워야** 적용됩니다.
- **매치 종류** — `queue_join`의 `mode`가 `"ranked"`(랭크전, 생략하면 이것)나 `"normal"`(일반 매치 —
  랭크 포인트가 안 움직인다)입니다. 대기열은 (종류, 인원)마다 따로라 서로 안 잡히고, 일반 매치는
  랭크 범위(±2랭크)를 보지 않습니다. `matched`·관전 정보에도 `mode`가 실리고, 전적에는 `kind`가
  `pvp`/`normal`로 남습니다(`0. 설계/2. 게임 시스템.md` "일반 매치").
