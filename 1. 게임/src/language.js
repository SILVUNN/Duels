// 언어 설정(한국어/English/Русский) — 브라우저 localStorage에 저장한다(사용자 요청, 설정 화면.
// keybinds.js와 같은 이유로 계정 진행 상황과는 분리해 이 컴퓨터/브라우저에만 남긴다).
//
// 범위(사용자 확정): 화면에 보이는 글씨를 전부 번역한다 — 무기/스킨 이름도 포함이다.
// 처음엔 "총들 빼고"였다가, 사용자가 각 무기의 정확한 영문 표기를 직접 정해 주면서
// 무기 이름도 번역 대상에 포함됐다(아래 weaponNames/skinNames). 패치 노트(CHANGELOG.md
// 전체 역사)도 포함이라, 새 버전을 릴리스할 때마다 CHANGELOG.md와 CHANGELOG.en.md 둘 다
// 같이 쓴다(2. 개발/2. 릴리스 절차.md 참고).
//
// 구조:
//  - t(key, ...args): 문자열 하나 또는 함수(동적 문자열용) 사전에서 지금 언어로 찾아 준다.
//  - [data-i18n] 속성이 붙은 요소는 applyLanguage()가 textContent를 자동으로 채운다
//    (순수 정적 텍스트용) — [data-i18n-title]은 title(툴팁), [data-i18n-placeholder]는
//    input의 placeholder 속성을 채운다.
//  - 무기 이름·순수 숫자처럼 매번 다시 그려지는 동적 텍스트(HUD, 상태 메시지 등)는 그
//    텍스트를 만드는 곳(ui.js/main.js)에서 직접 t()를 부른다.
//  - 퀘스트 진행도·랭크 표시처럼 "다시 그려야만" 갱신되는 것들은 setLanguage()가
//    "duels:languagechange" 이벤트를 쏴서 main.js/ui.js가 각자 맡은 부분을 다시 그리게 한다.

const STORAGE_KEY = "duels.language";

const T = {
  ko: {
    // 시작 메뉴 버튼 7개(사용자 확정 1차 요청)
    logoutButton: "로그아웃",
    chargeButton: "충전",
    shopButton: "무기 상점",
    skinShopButton: "스킨 상점",
    patchNotesButton: "패치 노트",
    settingsButton: "설정",
    rankButton: "랭크전",
    rouletteButton: "룰렛",

    // 공통
    close: "닫기",
    loading: "불러오는 중…",
    daysPrefix: (days, rest) => `${days}일 ${rest}`,
    musicToggleTitle: "배경음악 켜기/끄기",
    documentTitle: (versionLabel) => `DUELS — 프로토타입 ${versionLabel}`,

    // 오프닝
    openingSoundButton: "🔊 소리 켜기",

    // 로그인 화면
    authIntro:
      '로그인해야 플레이할 수 있습니다. 처음이라면 아이디/비밀번호를 정하고 "계정 만들기"를 눌러 주세요 — 진행 상황이 이 계정에 저장됩니다.',
    authUsernameLabel: "아이디",
    authPasswordLabel: "비밀번호",
    authLoginBtn: "로그인",
    authSignupBtn: "계정 만들기",
    authHint: "아이디는 영문/숫자/밑줄 3~20자, 비밀번호는 6자 이상입니다.",
    authFillRequired: "아이디와 비밀번호를 입력해 주세요.",
    webglUnavailable: "이 브라우저에서는 WebGL(3D 그래픽)을 쓸 수 없어 게임을 시작할 수 없습니다.",
    webglUnavailableCta: "브라우저의 하드웨어 가속 설정을 켜거나, 최신 Chrome/Edge/Firefox로 다시 열어 보세요.",

    // 서버 일시정지(관리자 페이지, 사용자 요청) — src/main.js의 pollServerStatus/
    // onServerPaused가 띄운다.
    pauseTitle: "서버가 일시 정지되었습니다",
    pauseDefaultMessage: "관리자에 의해 서버가 잠시 멈췄습니다. 잠시 후 다시 접속해 주세요.",

    // 전체 공지(관리자 페이지, 사용자 요청) — src/main.js의 pollAnnouncement가 띄운다.
    announcementTitle: "공지",
    announcementCloseButton: "확인",

    // 시작 메뉴
    menuSub: "설계 문서 기반 프로토타입 · 연습 모드 (봇 상대 1v1)",
    // 2v2/3v3(사용자 요청)부터는 1v1 전용 문구가 아니라 teamSize 전체를 합친 숫자라
    // "1v1" 표기를 뺐다(match.py의 online_count 참고).
    onlineCountLabel: "지금 대기/대전 중:",
    onlineCountSuffix: "명",
    questsLabel: "일일 퀘스트",
    questResetLabel: "일일 퀘스트 초기화까지",
    weaponQuestsLabel: "무기 퀘스트 (2일마다 무기 2종 무작위)",
    weaponQuestResetLabel: "무기 퀘스트 초기화까지",
    questLabelPlay3: "매치 3회 플레이",
    questLabelWin1: "매치 1회 승리",
    questLabelHeadshot5: "헤드샷 5회",
    questClaim: "받기",
    questComplete: "완료",
    questRewardBanner: "퀘스트 보상 획득!",
    weaponQuestRewardBanner: "무기 퀘스트 보상 획득!",
    weaponQuestLabel: (weaponName, goal) => `${weaponName} ${goal}킬`,
    weaponQuestLabelDone: (weaponName) => `${weaponName} (완료)`,
    // "대전 찾기"(사용자 요청 — "2대2 및 3대3도 추가해줘"로 1v1 전용이 아니게 되면서
    // "1v1" 표기를 뺐다 — 실제 인원은 바로 위 "랭크전 인원:" 행(T키)이 알려준다.
    pvpFindButton: "대전 찾기",
    lobbyCta: "또는 클릭해서 로비 입장",
    pvpPenaltyText: (countdown) => `이탈 페널티 — ${countdown} 후 다시 시도할 수 있습니다`,

    healthBarLabel: "나",
    hudFps: "FPS",
    hudPing: "핑",
    weaponSelectHint: "1/2/3 키로 슬롯 전환 · 같은 키를 다시 누르면 슬롯 안 무기가 바뀝니다",
    slotLabel: (n) => `${n}번 슬롯`,
    lobbyHintEnter: "Enter를 눌러 매치 시작",
    lobbyHintWaiting: "상대를 기다리는 중…",
    matchStart: "시작!",
    reloading: "재장전 중…",
    hitMarkerHead: (amount) => `헤드샷 -${amount}`,
    hitMarkerBackstab: (amount) => `백스탭 -${amount}`,
    hitMarkerBody: (amount) => `-${amount}`,

    mapLabels: { basic: "기본 맵", sniper: "저격 맵", neon: "네온 맵" },
    difficultyLabels: { easy: "쉬움", normal: "보통", hard: "어려움" },
    mapSettingPrefix: "맵:",
    difficultySettingPrefix: "봇 난이도:",
    teamSizeSettingPrefix: "랭크전 인원:",

    // 조작 안내(설정 화면에서 바뀐 키를 그대로 반영해 매번 다시 그린다 — ui.js의 renderHintLines).
    // k는 액션 id별 codeLabel() 결과 맵이다({moveForward: "W", jump: "Space", ...}).
    hintLine1: (k) =>
      `<span class="key">${k.moveForward}</span><span class="key">${k.moveLeft}</span><span class="key">${k.moveBack}</span><span class="key">${k.moveRight}</span> 이동 · <span class="key">${k.jump}</span> 점프 · <span class="key">${k.slide}</span> 슬라이딩(점프하면 풀림) · 마우스로 시점 조작`,
    hintLine2: (k) =>
      `<b><span class="key">${k.fire}</span>을 누르고 있으면 연사</b> · <b><span class="key">${k.aim}</span>로 조준(스코프)</b> · <span class="key">${k.reload}</span> 재장전 · <span class="key">${k.special}</span> 보조 동작`,
    hintLine3: (k) =>
      `<span class="key">${k.placeC4}</span> C4 설치 · 1/2/3 키로 슬롯 전환 · 라운드 시작 전 같은 키를 다시 누르면 슬롯 안 무기가 바뀝니다`,
    hintLine4: '클릭하면 먼저 걸어다니는 로비로 들어갑니다 · <b>Enter로 봇 연습 매치 시작</b>',
    hintLine5: "라운드마다 10초 무기 선택 시간 후 시작 · Esc 시점 잠금 해제",
    hintLine6: "무기 상점에서 보석으로 무기를 구매할 수 있습니다 · 일일 퀘스트를 깨면 보석을 받습니다",
    hintLine7: '조작 키는 <b>설정</b> 화면에서 바꿀 수 있습니다',

    // 매치메이킹
    matchmakingSearching: "대전 상대를 찾는 중입니다",
    matchmakingClickToWait: "클릭하면 계속 대기합니다.",
    matchmakingFound: "상대를 찾았습니다!",
    matchmakingFoundSub: (name) => `${name}님과 매칭됐습니다 — 아무 곳이나 클릭하면 바로 입장합니다.`,
    matchEnterButton: "클릭하여 입장",
    matchmakingUnavailable: "매칭 서버에 연결할 수 없습니다",
    matchServerUnreachable: "대전 서버에 연결할 수 없습니다.",
    opponentBanner: (name) => `상대: ${name}`,
    opponentLeft: "상대가 나갔습니다",

    // 상점
    shopTitle: "무기 상점",
    shopOwned: "보유중",
    shopNotEnoughGems: "보석이 부족합니다",
    shopPurchaseComplete: (name) => `${name} 구매 완료`,

    // 스킨 상점
    skinShopTitle: "스킨 상점",
    skinEquipped: "장착중",
    skinEquip: "장착하기",
    skinEquippedStatus: (name) => `${name} 장착`,
    skinUnequippedStatus: (name) => `${name} 해제`,
    skinPurchaseComplete: (name) => `${name} 구매 완료`,

    // 패치 노트
    patchNotesTitle: "패치 노트",
    patchNotesLoadFailed: "패치 노트를 불러오지 못했습니다.",

    // 설정
    settingsTitle: "설정",
    settingsDesc: "바꾸고 싶은 기능의 키 버튼을 누른 뒤, 쓰고 싶은 키나 마우스 버튼을 누르세요. Esc를 누르면 취소됩니다.",
    keybindResetButton: "기본값으로 초기화",
    keybindResetDone: "기본값으로 초기화했습니다.",
    keybindListening: "입력 대기…",
    keybindUnknownAction: "알 수 없는 기능입니다.",
    keybindReserved: "다른 기능이 이미 쓰고 있는 고정 키입니다.",
    keybindMouseNotAllowed: "이 기능은 마우스 버튼으로 설정할 수 없습니다.",
    keybindConflict: (label) => `이미 "${label}"에 쓰고 있는 키입니다.`,
    keybindUnset: "미설정",
    keybindMouseLeft: "좌클릭",
    keybindMouseMiddle: "휠클릭",
    keybindMouseRight: "우클릭",
    keybindMouseN: (n) => `마우스${n}`,
    keybindShift: "Shift",
    keybindCtrl: "Ctrl",
    keybindAlt: "Alt",
    keybindActions: {
      moveForward: { label: "앞으로 이동", desc: "캐릭터를 앞으로 움직입니다." },
      moveLeft: { label: "왼쪽 이동", desc: "캐릭터를 왼쪽으로 움직입니다." },
      moveBack: { label: "뒤로 이동", desc: "캐릭터를 뒤로 움직입니다." },
      moveRight: { label: "오른쪽 이동", desc: "캐릭터를 오른쪽으로 움직입니다." },
      jump: { label: "점프", desc: "제자리에서 위로 뜁니다." },
      slide: { label: "슬라이딩", desc: "이동 중 누르면 낮은 자세로 미끄러집니다. 점프하면 풀립니다." },
      fire: { label: "발사", desc: "누르고 있는 동안 무기가 계속 발사됩니다." },
      aim: { label: "조준(스코프)", desc: "누르고 있는 동안 조준합니다. 조준 가능한 무기만 시야가 좁아집니다." },
      reload: { label: "재장전", desc: "현재 무기를 재장전합니다." },
      special: { label: "보조 동작", desc: "무기별 보조 동작을 사용합니다(낫의 대쉬, 메디킷의 정밀 치유 등)." },
      placeC4: { label: "C4 설치", desc: "C4를 설치합니다." },
    },

    // 랭크전
    rankTitle: "랭크전",
    rankMaxTier: (rp) => `${rp} RP (최고 단계)`,
    rankNames: {
      브론즈: "브론즈", 실버: "실버", 골드: "골드", 루비: "루비", 에메랄드: "에메랄드",
      다이아: "다이아", 신화: "신화", 마스터: "마스터", 듀얼: "듀얼", 프로: "프로",
    },

    // 보석 충전
    chargeTitle: "보석 충전",
    chargeUnavailable: "아직 결제 기능이 준비되지 않았습니다. 나중에 다시 시도해 주세요.",
    creatingOrder: "주문을 만드는 중…",
    chargePackageBtn: (gems, amountKrw) => `${gems}개 · ${amountKrw}원`,
    gemsOrderName: (gems) => `보석 ${gems}개`,
    payButton: "결제하기",

    // 코인 충전(사용자 확정 — 1코인 = 500원). 같은 충전 화면 안에 보석 패키지와 나란히
    // 있는 두 번째 묶음이라, 화면 제목·주문서/닫기 버튼은 보석 쪽과 공유하고 여기서는
    // 구간 라벨과 패키지 버튼 문구만 따로 둔다.
    chargeCoinsLabel: "코인",
    chargeCoinPackageBtn: (coins, amountKrw) => `${coins}개 · ${amountKrw}원`,
    coinsOrderName: (coins) => `코인 ${coins}개`,

    // 룰렛(사용자 확정) — 일일 퀘스트 3개를 하루 안에 전부 받으면 생기는 코인을 써서
    // 돌린다. 돌릴 때마다 코인 1개가 들고 보석을 무작위로 준다(0. 설계/7. 경제
    // 시스템.md "코인과 룰렛"의 확률표 그대로).
    rouletteTitle: "룰렛",
    rouletteDesc: "일일 퀘스트를 모두 받으면 생기는 코인 1개로 룰렛을 돌려 보석을 얻습니다.",
    rouletteSpinButton: "코인 1개로 돌리기",
    rouletteNotEnoughCoins: "코인이 부족합니다",
    rouletteResult: (gems) => `보석 ${gems}개 획득!`,

    // 얼리액세스
    earlyAccessTitle: "얼리액세스",
    earlyAccessDefaultTitle: (name) => `${name} 얼리액세스`,
    earlyAccessStatus: (name, amount) => `${name} · ${amount}원`,
    earlyAccessOrderName: (name) => `${name} 얼리액세스`,

    // 산탄총처럼 출시일 없이 정액 현금으로만 사는 "현질 전용 무기"(사용자 확정 — "보석으로
    // 못 삼") — 얼리액세스 결제 화면을 재사용하되, "기다림을 건너뛴다"는 뜻의 문구는
    // 쓰지 않는다.
    cashPriceWon: (amount) => `${amount}원`,
    cashPurchaseTitle: (name) => `${name} 구매`,
    cashPurchaseOrderName: (name) => `${name} 구매`,

    // 라운드/매치 종료
    roundWin: "라운드 승리",
    roundLose: "라운드 패배",
    roundDraw: "무승부",
    matchWin: "매치 승리!",
    matchLose: "매치 패배",
    restartButton: "다시 하기",
    restartHint: "Enter 를 눌러도 다시 시작합니다",
    endProgressLevelUp: (exp, level, gems) => `+${exp} EXP · 레벨업! Lv.${level} (+${gems}💎)`,
    endProgressExp: (exp) => `+${exp} EXP`,
    endProgressRank: (sign, delta, label) => ` · ${sign}${delta} RP (${label})`,

    // 서버 연결 / 결제 공통 에러
    serverUnreachable: "서버에 연결할 수 없습니다. 서버가 켜져 있는지 확인해 주세요.",
    requestFailed: (status) => `요청이 실패했습니다 (${status})`,
    paymentModuleUnavailable: "결제 모듈을 불러오지 못했습니다. 인터넷 연결을 확인해 주세요.",

    // charge-result.html (독립 페이지)
    chargeResultChecking: "결제 확인 중…",
    chargeResultWait: "잠시만 기다려 주세요.",
    chargeResultBackLink: "게임으로 돌아가기",
    chargeResultCancelled: "결제가 취소됐습니다",
    chargeResultCancelledSub: "결제창을 닫았거나 취소했습니다.",
    chargeResultFailed: "결제 확인에 실패했습니다",
    chargeResultMissingInfo: "로그인 세션이나 결제 정보를 찾을 수 없습니다.",
    chargeResultDone: "충전 완료!",
    chargeResultGems: (gems) => `현재 보석: 💎 ${gems}`,
    chargeResultCoins: (coins) => `현재 코인: 🪙 ${coins}`,
    chargeResultEarlyAccessDone: "얼리액세스 구매 완료!",
    chargeResultEarlyAccessSub: (name) => `${name}을(를) 정식 출시 전에 바로 쓸 수 있습니다.`,
    chargeResultApprovalFailed: "결제 승인에 실패했습니다",

    // 투표(설문, 사용자 확정) — wkjwjn 계정만 만들고 닫을 수 있다. 서버 에러 메시지(이미
    // 투표함 등)는 서버가 그대로 내려주는 한글이라 여기 대상이 아니다(위 requestFailed
    // 주석과 같은 원칙).
    pollButton: "투표",
    pollTitle: "투표",
    pollQuestionPlaceholder: "질문을 입력하세요",
    pollOptionPlaceholder: "선택지",
    pollCreateSubmit: "투표 만들기",
    pollCreateComplete: "투표를 만들었습니다.",
    pollNeedTwoOptions: "선택지를 2개 이상 입력해 주세요.",
    pollClosePoll: "마감하기",
    pollCloseComplete: "투표를 마감했습니다.",
    pollClosedBadge: "마감됨",
    pollTotalVotes: (n) => `총 ${n}표`,
    pollEmpty: "아직 투표가 없습니다.",
    pollVoteComplete: "투표했습니다.",

    // 리더보드(레벨/랭크전, 사용자 확정)
    leaderboardButton: "리더보드",
    leaderboardTitle: "리더보드",
    leaderboardTabLevel: "레벨",
    leaderboardTabRank: "랭크전",
    leaderboardEmpty: "아직 순위가 없습니다.",
    leaderboardMyRank: (rank, total) => `내 순위: ${rank} / ${total}`,
    leaderboardMyRankUnranked: "아직 순위권 밖입니다.",
    leaderboardLevelCol: (level) => `Lv.${level}`,

    // 무기/스킨 이름(config.js의 WEAPONS/SKINS id로 찾는다) — 사용자가 영문 표기를 하나씩
    // 직접 정해 줬다. handgun/fist/karambit 세 개는 목록에 없어 같은 스타일로 유추했다
    // (핸드건→HANDGUN, 주먹→FIST, 카람빗→KARAMBIT) — 틀렸으면 알려 달라.
    weaponNames: {
      assaultRifle: "돌격소총", burstRifle: "점사소총", sniper: "스나이퍼", rpg: "RPG",
      paintballGun: "페인트볼 건", flamethrower: "화염방사기", minigun: "미니건",
      handgun: "핸드건(권총)", spray: "스프레이", strongGun: "강력 총",
      doubleHandgun: "더블 핸드건", fist: "주먹", scythe: "낫", knife: "칼",
      medkit: "메디킷", grenade: "수류탄", warhorn: "워혼", c4: "C4", spring: "스프링",
      shotgun: "산탄총",
    },
    skinNames: { ak47: "AK47", karambit: "카람빗" },
  },

  en: {
    logoutButton: "LOGOUT",
    chargeButton: "CHARGE",
    shopButton: "WEAPON SHOP",
    skinShopButton: "SKIN SHOP",
    patchNotesButton: "PATCH NOTE",
    settingsButton: "SETTINGS",
    rankButton: "RANK",
    rouletteButton: "ROULETTE",

    close: "Close",
    loading: "Loading…",
    daysPrefix: (days, rest) => `${days}d ${rest}`,
    musicToggleTitle: "Toggle background music",
    documentTitle: (versionLabel) => `DUELS — Prototype ${versionLabel}`,

    openingSoundButton: "🔊 Enable Sound",

    authIntro:
      'You must log in to play. If this is your first time, choose a username/password and press "Create Account" — your progress will be saved to this account.',
    authUsernameLabel: "Username",
    authPasswordLabel: "Password",
    authLoginBtn: "Log In",
    authSignupBtn: "Create Account",
    authHint: "Username: 3-20 letters/numbers/underscores. Password: 6+ characters.",
    authFillRequired: "Please enter a username and password.",
    webglUnavailable: "This browser doesn't support WebGL (3D graphics), so the game can't start.",
    webglUnavailableCta: "Turn on hardware acceleration in your browser, or open the game in a recent Chrome/Edge/Firefox.",

    pauseTitle: "The server has been paused",
    pauseDefaultMessage: "An admin has paused the server for a moment. Please try again shortly.",

    announcementTitle: "Announcement",
    announcementCloseButton: "OK",

    menuSub: "Design-doc-driven prototype · Practice mode (1v1 vs bot)",
    onlineCountLabel: "Now in queue/in a match:",
    onlineCountSuffix: "",
    questsLabel: "Daily Quests",
    questResetLabel: "Daily quests reset in",
    weaponQuestsLabel: "Weapon Quests (2 random weapons every 2 days)",
    weaponQuestResetLabel: "Weapon quests reset in",
    questLabelPlay3: "Play 3 matches",
    questLabelWin1: "Win 1 match",
    questLabelHeadshot5: "5 headshots",
    questClaim: "Claim",
    questComplete: "Done",
    questRewardBanner: "Quest reward claimed!",
    weaponQuestRewardBanner: "Weapon quest reward claimed!",
    weaponQuestLabel: (weaponName, goal) => `${weaponName} ${goal} kills`,
    weaponQuestLabelDone: (weaponName) => `${weaponName} (Done)`,
    pvpFindButton: "Find Match",
    lobbyCta: "Or click to enter the lobby",
    pvpPenaltyText: (countdown) => `Leave penalty — try again in ${countdown}`,

    healthBarLabel: "Me",
    hudFps: "FPS",
    hudPing: "PING",
    weaponSelectHint: "Press 1/2/3 to switch slots · press the same key again to cycle the weapon in that slot",
    slotLabel: (n) => `Slot ${n}`,
    lobbyHintEnter: "Press Enter to start a match",
    lobbyHintWaiting: "Waiting for opponent…",
    matchStart: "GO!",
    reloading: "Reloading…",
    hitMarkerHead: (amount) => `Headshot -${amount}`,
    hitMarkerBackstab: (amount) => `Backstab -${amount}`,
    hitMarkerBody: (amount) => `-${amount}`,

    mapLabels: { basic: "Basic Map", sniper: "Sniper Map", neon: "Neon Map" },
    difficultyLabels: { easy: "Easy", normal: "Normal", hard: "Hard" },
    mapSettingPrefix: "Map:",
    difficultySettingPrefix: "Bot Difficulty:",
    teamSizeSettingPrefix: "Ranked Team Size:",

    hintLine1: (k) =>
      `<span class="key">${k.moveForward}</span><span class="key">${k.moveLeft}</span><span class="key">${k.moveBack}</span><span class="key">${k.moveRight}</span> Move · <span class="key">${k.jump}</span> Jump · <span class="key">${k.slide}</span> Slide (cancels on jump) · Mouse to look around`,
    hintLine2: (k) =>
      `<b>Hold <span class="key">${k.fire}</span> to fire</b> · <b><span class="key">${k.aim}</span> to aim (scope)</b> · <span class="key">${k.reload}</span> Reload · <span class="key">${k.special}</span> Secondary action`,
    hintLine3: (k) =>
      `<span class="key">${k.placeC4}</span> Place C4 · Switch slots with 1/2/3 · pressing the same key again before the round starts cycles the weapon in that slot`,
    hintLine4: 'Click to walk into the lobby first · <b>Press Enter to start a bot practice match</b>',
    hintLine5: "Each round starts after a 10-second weapon select · Esc unlocks the pointer",
    hintLine6: "Buy weapons with gems in the weapon shop · complete daily quests to earn gems",
    hintLine7: 'Change your controls in the <b>Settings</b> screen',

    matchmakingSearching: "Searching for an opponent",
    matchmakingClickToWait: "Click to keep waiting.",
    matchmakingFound: "Opponent found!",
    matchmakingFoundSub: (name) => `Matched with ${name} — click anywhere to enter now.`,
    matchEnterButton: "Click to Enter",
    matchmakingUnavailable: "Unable to connect to the matchmaking server",
    matchServerUnreachable: "Unable to connect to the match server.",
    opponentBanner: (name) => `Opponent: ${name}`,
    opponentLeft: "Your opponent has left",

    shopTitle: "Weapon Shop",
    shopOwned: "Owned",
    shopNotEnoughGems: "Not enough gems",
    shopPurchaseComplete: (name) => `${name} purchased`,

    skinShopTitle: "Skin Shop",
    skinEquipped: "Equipped",
    skinEquip: "Equip",
    skinEquippedStatus: (name) => `${name} equipped`,
    skinUnequippedStatus: (name) => `${name} unequipped`,
    skinPurchaseComplete: (name) => `${name} purchased`,

    patchNotesTitle: "Patch Notes",
    patchNotesLoadFailed: "Failed to load patch notes.",

    settingsTitle: "Settings",
    settingsDesc: "Press the key button for the action you want to change, then press the key or mouse button you want to use. Press Esc to cancel.",
    keybindResetButton: "Reset to Defaults",
    keybindResetDone: "Reset to defaults.",
    keybindListening: "Press a key…",
    keybindUnknownAction: "Unknown action.",
    keybindReserved: "That key is a fixed key already used by another feature.",
    keybindMouseNotAllowed: "This action can't be bound to a mouse button.",
    keybindConflict: (label) => `That key is already used by "${label}".`,
    keybindUnset: "Not set",
    keybindMouseLeft: "LClick",
    keybindMouseMiddle: "MClick",
    keybindMouseRight: "RClick",
    keybindMouseN: (n) => `Mouse${n}`,
    keybindShift: "Shift",
    keybindCtrl: "Ctrl",
    keybindAlt: "Alt",
    keybindActions: {
      moveForward: { label: "Move Forward", desc: "Moves your character forward." },
      moveLeft: { label: "Move Left", desc: "Moves your character left." },
      moveBack: { label: "Move Back", desc: "Moves your character backward." },
      moveRight: { label: "Move Right", desc: "Moves your character right." },
      jump: { label: "Jump", desc: "Jumps straight up." },
      slide: { label: "Slide", desc: "Slide low while moving. Cancels if you jump." },
      fire: { label: "Fire", desc: "Fires continuously while held." },
      aim: { label: "Aim (Scope)", desc: "Aims while held. Only weapons with a scope narrow their view." },
      reload: { label: "Reload", desc: "Reloads your current weapon." },
      special: { label: "Secondary Action", desc: "Uses each weapon's secondary action (scythe dash, medkit careful heal, etc.)." },
      placeC4: { label: "Place C4", desc: "Places a C4 charge." },
    },

    rankTitle: "Rank",
    rankMaxTier: (rp) => `${rp} RP (Max Tier)`,
    rankNames: {
      브론즈: "Bronze", 실버: "Silver", 골드: "Gold", 루비: "Ruby", 에메랄드: "Emerald",
      다이아: "Diamond", 신화: "Mythic", 마스터: "Master", 듀얼: "Duel", 프로: "Pro",
    },

    chargeTitle: "Charge Gems",
    chargeUnavailable: "Payments aren't set up yet. Please try again later.",
    creatingOrder: "Creating order…",
    chargePackageBtn: (gems, amountKrw) => `${gems} · ${amountKrw} KRW`,
    gemsOrderName: (gems) => `${gems} Gems`,
    payButton: "Pay",

    chargeCoinsLabel: "Coins",
    chargeCoinPackageBtn: (coins, amountKrw) => `${coins} · ${amountKrw} KRW`,
    coinsOrderName: (coins) => `${coins} Coins`,

    rouletteTitle: "Roulette",
    rouletteDesc: "Clear all daily quests to earn a coin, then spend 1 to spin for gems.",
    rouletteSpinButton: "Spin for 1 coin",
    rouletteNotEnoughCoins: "Not enough coins",
    rouletteResult: (gems) => `You got ${gems} gems!`,

    earlyAccessTitle: "Early Access",
    earlyAccessDefaultTitle: (name) => `${name} Early Access`,
    earlyAccessStatus: (name, amount) => `${name} · ${amount} KRW`,
    earlyAccessOrderName: (name) => `${name} Early Access`,

    cashPriceWon: (amount) => `${amount} KRW`,
    cashPurchaseTitle: (name) => `Buy ${name}`,
    cashPurchaseOrderName: (name) => `Buy ${name}`,

    roundWin: "Round Won",
    roundLose: "Round Lost",
    roundDraw: "Draw",
    matchWin: "Match Won!",
    matchLose: "Match Lost",
    restartButton: "Play Again",
    restartHint: "Press Enter to restart as well",
    endProgressLevelUp: (exp, level, gems) => `+${exp} EXP · Level Up! Lv.${level} (+${gems}💎)`,
    endProgressExp: (exp) => `+${exp} EXP`,
    endProgressRank: (sign, delta, label) => ` · ${sign}${delta} RP (${label})`,

    serverUnreachable: "Unable to connect to the server. Please check that the server is running.",
    requestFailed: (status) => `Request failed (${status})`,
    paymentModuleUnavailable: "Failed to load the payment module. Please check your internet connection.",

    chargeResultChecking: "Confirming payment…",
    chargeResultWait: "Please wait a moment.",
    chargeResultBackLink: "Back to Game",
    chargeResultCancelled: "Payment cancelled",
    chargeResultCancelledSub: "You closed or cancelled the checkout.",
    chargeResultFailed: "Payment confirmation failed",
    chargeResultMissingInfo: "Couldn't find your login session or payment info.",
    chargeResultDone: "Charge complete!",
    chargeResultGems: (gems) => `Current gems: 💎 ${gems}`,
    chargeResultCoins: (coins) => `Current coins: 🪙 ${coins}`,
    chargeResultEarlyAccessDone: "Early access purchase complete!",
    chargeResultEarlyAccessSub: (name) => `You can use ${name} right away, ahead of its official release.`,
    chargeResultApprovalFailed: "Payment approval failed",

    pollButton: "VOTE",
    pollTitle: "Vote",
    pollQuestionPlaceholder: "Enter a question",
    pollOptionPlaceholder: "Option",
    pollCreateSubmit: "Create Poll",
    pollCreateComplete: "Poll created.",
    pollNeedTwoOptions: "Please enter at least 2 options.",
    pollClosePoll: "Close",
    pollCloseComplete: "Poll closed.",
    pollClosedBadge: "Closed",
    pollTotalVotes: (n) => `${n} vote${n === 1 ? "" : "s"}`,
    pollEmpty: "No polls yet.",
    pollVoteComplete: "Voted.",

    leaderboardButton: "LEADERBOARD",
    leaderboardTitle: "Leaderboard",
    leaderboardTabLevel: "Level",
    leaderboardTabRank: "Ranked",
    leaderboardEmpty: "No rankings yet.",
    leaderboardMyRank: (rank, total) => `Your rank: ${rank} / ${total}`,
    leaderboardMyRankUnranked: "You're not ranked yet.",
    leaderboardLevelCol: (level) => `Lv.${level}`,

    weaponNames: {
      assaultRifle: "RIFLE", burstRifle: "BURST RIFLE", sniper: "SNIPER", rpg: "RPG",
      paintballGun: "PAINTBALL GUN", flamethrower: "FLAME THROWER", minigun: "MINIGUN",
      handgun: "HANDGUN", spray: "SPRAY", strongGun: "POWERGUN",
      doubleHandgun: "DOUBLE HANDGUN", fist: "FIST", scythe: "SCYTHE", knife: "KNIFE",
      medkit: "MEDIKIT", grenade: "GRENADE", warhorn: "WARHORN", c4: "C4", spring: "SPRING",
      shotgun: "SHOTGUN",
    },
    skinNames: { ak47: "AK47", karambit: "KARAMBIT" },
  },

  ru: {
    logoutButton: "ВЫХОД",
    chargeButton: "ПОПОЛНИТЬ",
    shopButton: "МАГАЗИН ОРУЖИЯ",
    skinShopButton: "МАГАЗИН СКИНОВ",
    patchNotesButton: "ПАТЧНОУТ",
    settingsButton: "НАСТРОЙКИ",
    rankButton: "РЕЙТИНГ",
    rouletteButton: "Рулетка",

    close: "Закрыть",
    loading: "Загрузка…",
    daysPrefix: (days, rest) => `${days} дн. ${rest}`,
    musicToggleTitle: "Включить/выключить музыку",
    documentTitle: (versionLabel) => `DUELS — Прототип ${versionLabel}`,

    openingSoundButton: "🔊 Включить звук",

    authIntro:
      'Чтобы играть, нужно войти. Если вы здесь впервые, придумайте имя пользователя и пароль и нажмите «Создать аккаунт» — ваш прогресс будет сохранён в этом аккаунте.',
    authUsernameLabel: "Имя пользователя",
    authPasswordLabel: "Пароль",
    authLoginBtn: "Войти",
    authSignupBtn: "Создать аккаунт",
    authHint: "Имя пользователя: буквы/цифры/подчёркивание, 3–20 символов. Пароль: не менее 6 символов.",
    authFillRequired: "Введите имя пользователя и пароль.",
    webglUnavailable: "Этот браузер не поддерживает WebGL (3D-графику), поэтому игра не может запуститься.",
    webglUnavailableCta: "Включите аппаратное ускорение в браузере или откройте игру в свежей версии Chrome/Edge/Firefox.",

    pauseTitle: "Сервер на паузе",
    pauseDefaultMessage: "Администратор временно приостановил сервер. Попробуйте зайти ещё раз через некоторое время.",

    announcementTitle: "Объявление",
    announcementCloseButton: "ОК",

    menuSub: "Прототип по дизайн-документу · Тренировка (1 на 1 против бота)",
    onlineCountLabel: "Сейчас в очереди/в бою:",
    onlineCountSuffix: "",
    questsLabel: "Ежедневные задания",
    questResetLabel: "Сброс ежедневных заданий через",
    weaponQuestsLabel: "Задания на оружие (2 случайных оружия раз в 2 дня)",
    weaponQuestResetLabel: "Сброс заданий на оружие через",
    questLabelPlay3: "Сыграть 3 матча",
    questLabelWin1: "Победить в 1 матче",
    questLabelHeadshot5: "5 попаданий в голову",
    questClaim: "Забрать",
    questComplete: "Готово",
    questRewardBanner: "Награда за задание получена!",
    weaponQuestRewardBanner: "Награда за оружейное задание получена!",
    weaponQuestLabel: (weaponName, goal) => `${weaponName}: ${goal} убийств`,
    weaponQuestLabelDone: (weaponName) => `${weaponName} (готово)`,
    pvpFindButton: "Найти матч",
    lobbyCta: "Или нажмите, чтобы зайти в лобби",
    pvpPenaltyText: (countdown) => `Штраф за выход — повторная попытка через ${countdown}`,

    healthBarLabel: "Я",
    hudFps: "FPS",
    hudPing: "ПИНГ",
    weaponSelectHint: "1/2/3 — переключение слотов · повторное нажатие той же клавиши меняет оружие в слоте",
    slotLabel: (n) => `Слот ${n}`,
    lobbyHintEnter: "Нажмите Enter, чтобы начать матч",
    lobbyHintWaiting: "Ожидание соперника…",
    matchStart: "Старт!",
    reloading: "Перезарядка…",
    hitMarkerHead: (amount) => `Голова -${amount}`,
    hitMarkerBackstab: (amount) => `Со спины -${amount}`,
    hitMarkerBody: (amount) => `-${amount}`,

    mapLabels: { basic: "Обычная карта", sniper: "Снайперская карта", neon: "Неоновая карта" },
    difficultyLabels: { easy: "Легко", normal: "Нормально", hard: "Сложно" },
    mapSettingPrefix: "Карта:",
    difficultySettingPrefix: "Сложность бота:",
    teamSizeSettingPrefix: "Размер команды в рейтинге:",

    hintLine1: (k) =>
      `<span class="key">${k.moveForward}</span><span class="key">${k.moveLeft}</span><span class="key">${k.moveBack}</span><span class="key">${k.moveRight}</span> Движение · <span class="key">${k.jump}</span> Прыжок · <span class="key">${k.slide}</span> Подкат (отменяется прыжком) · Мышь — обзор`,
    hintLine2: (k) =>
      `<b>Удерживайте <span class="key">${k.fire}</span> для стрельбы</b> · <b><span class="key">${k.aim}</span> — прицеливание (оптика)</b> · <span class="key">${k.reload}</span> Перезарядка · <span class="key">${k.special}</span> Доп. действие`,
    hintLine3: (k) =>
      `<span class="key">${k.placeC4}</span> Установка C4 · 1/2/3 — переключение слотов · повторное нажатие той же клавиши до начала раунда меняет оружие в слоте`,
    hintLine4: 'Нажмите, чтобы сначала зайти в лобби · <b>Enter — начать тренировочный матч против бота</b>',
    hintLine5: "Каждый раунд начинается после 10 секунд выбора оружия · Esc — разблокировать курсор",
    hintLine6: "Покупайте оружие за кристаллы в магазине оружия · выполняйте ежедневные задания, чтобы получать кристаллы",
    hintLine7: 'Управление можно изменить в разделе <b>Настройки</b>',

    matchmakingSearching: "Поиск соперника",
    matchmakingClickToWait: "Нажмите, чтобы продолжить ожидание.",
    matchmakingFound: "Соперник найден!",
    matchmakingFoundSub: (name) => `Вы сыграете против ${name} — нажмите в любом месте, чтобы войти.`,
    matchEnterButton: "Нажмите, чтобы войти",
    matchmakingUnavailable: "Не удалось подключиться к серверу подбора игр",
    matchServerUnreachable: "Не удалось подключиться к игровому серверу.",
    opponentBanner: (name) => `Соперник: ${name}`,
    opponentLeft: "Соперник покинул матч",

    shopTitle: "Магазин оружия",
    shopOwned: "Куплено",
    shopNotEnoughGems: "Недостаточно кристаллов",
    shopPurchaseComplete: (name) => `${name} куплено`,

    skinShopTitle: "Магазин скинов",
    skinEquipped: "Надето",
    skinEquip: "Надеть",
    skinEquippedStatus: (name) => `${name} надет`,
    skinUnequippedStatus: (name) => `${name} снят`,
    skinPurchaseComplete: (name) => `${name} куплен`,

    patchNotesTitle: "Патчноут",
    patchNotesLoadFailed: "Не удалось загрузить патчноут.",

    settingsTitle: "Настройки",
    settingsDesc: "Нажмите кнопку нужного действия, затем нажмите клавишу или кнопку мыши, которую хотите назначить. Esc — отмена.",
    keybindResetButton: "Сбросить по умолчанию",
    keybindResetDone: "Сброшено по умолчанию.",
    keybindListening: "Ожидание ввода…",
    keybindUnknownAction: "Неизвестное действие.",
    keybindReserved: "Эта клавиша зарезервирована другой функцией.",
    keybindMouseNotAllowed: "Это действие нельзя назначить на кнопку мыши.",
    keybindConflict: (label) => `Эта клавиша уже используется для «${label}».`,
    keybindUnset: "Не задано",
    keybindMouseLeft: "ЛКМ",
    keybindMouseMiddle: "СКМ",
    keybindMouseRight: "ПКМ",
    keybindMouseN: (n) => `Мышь${n}`,
    keybindShift: "Shift",
    keybindCtrl: "Ctrl",
    keybindAlt: "Alt",
    keybindActions: {
      moveForward: { label: "Движение вперёд", desc: "Двигает персонажа вперёд." },
      moveLeft: { label: "Движение влево", desc: "Двигает персонажа влево." },
      moveBack: { label: "Движение назад", desc: "Двигает персонажа назад." },
      moveRight: { label: "Движение вправо", desc: "Двигает персонажа вправо." },
      jump: { label: "Прыжок", desc: "Прыжок на месте." },
      slide: { label: "Подкат", desc: "Подкат на низкой стойке во время движения. Отменяется прыжком." },
      fire: { label: "Стрельба", desc: "Оружие стреляет, пока зажата кнопка." },
      aim: { label: "Прицеливание (оптика)", desc: "Прицеливание, пока зажата кнопка. Сужает обзор только у оружия с оптикой." },
      reload: { label: "Перезарядка", desc: "Перезаряжает текущее оружие." },
      special: { label: "Доп. действие", desc: "Использует особое действие оружия (рывок косы, точное лечение аптечкой и т.д.)." },
      placeC4: { label: "Установка C4", desc: "Устанавливает заряд C4." },
    },

    rankTitle: "Рейтинг",
    rankMaxTier: (rp) => `${rp} RP (высший ранг)`,
    rankNames: {
      브론즈: "Бронза", 실버: "Серебро", 골드: "Золото", 루비: "Рубин", 에메랄드: "Изумруд",
      다이아: "Алмаз", 신화: "Миф", 마스터: "Мастер", 듀얼: "Дуэль", 프로: "Про",
    },

    chargeTitle: "Пополнение кристаллов",
    chargeUnavailable: "Платежи пока не настроены. Попробуйте позже.",
    creatingOrder: "Создание заказа…",
    chargePackageBtn: (gems, amountKrw) => `${gems} · ${amountKrw} ₩`,
    gemsOrderName: (gems) => `${gems} кристаллов`,
    payButton: "Оплатить",

    chargeCoinsLabel: "Монеты",
    chargeCoinPackageBtn: (coins, amountKrw) => `${coins} · ${amountKrw} ₩`,
    coinsOrderName: (coins) => `${coins} монет`,

    rouletteTitle: "Рулетка",
    rouletteDesc: "Выполните все ежедневные задания, чтобы получить монету, и потратьте её на рулетку, чтобы выиграть кристаллы.",
    rouletteSpinButton: "Крутить за 1 монету",
    rouletteNotEnoughCoins: "Недостаточно монет",
    rouletteResult: (gems) => `Вы получили ${gems} кристаллов!`,

    earlyAccessTitle: "Ранний доступ",
    earlyAccessDefaultTitle: (name) => `Ранний доступ: ${name}`,
    earlyAccessStatus: (name, amount) => `${name} · ${amount} ₩`,
    earlyAccessOrderName: (name) => `Ранний доступ: ${name}`,

    cashPriceWon: (amount) => `${amount} ₩`,
    cashPurchaseTitle: (name) => `Купить ${name}`,
    cashPurchaseOrderName: (name) => `Купить ${name}`,

    roundWin: "Раунд выигран",
    roundLose: "Раунд проигран",
    roundDraw: "Ничья",
    matchWin: "Матч выигран!",
    matchLose: "Матч проигран",
    restartButton: "Играть снова",
    restartHint: "Enter также перезапускает матч",
    endProgressLevelUp: (exp, level, gems) => `+${exp} опыта · Новый уровень! Lv.${level} (+${gems}💎)`,
    endProgressExp: (exp) => `+${exp} опыта`,
    endProgressRank: (sign, delta, label) => ` · ${sign}${delta} RP (${label})`,

    serverUnreachable: "Не удалось подключиться к серверу. Убедитесь, что сервер запущен.",
    requestFailed: (status) => `Запрос не выполнен (${status})`,
    paymentModuleUnavailable: "Не удалось загрузить платёжный модуль. Проверьте подключение к интернету.",

    chargeResultChecking: "Проверка платежа…",
    chargeResultWait: "Пожалуйста, подождите.",
    chargeResultBackLink: "Вернуться в игру",
    chargeResultCancelled: "Платёж отменён",
    chargeResultCancelledSub: "Вы закрыли или отменили оплату.",
    chargeResultFailed: "Не удалось подтвердить платёж",
    chargeResultMissingInfo: "Не удалось найти сессию входа или данные платежа.",
    chargeResultDone: "Пополнение завершено!",
    chargeResultGems: (gems) => `Текущие кристаллы: 💎 ${gems}`,
    chargeResultCoins: (coins) => `Текущие монеты: 🪙 ${coins}`,
    chargeResultEarlyAccessDone: "Покупка раннего доступа завершена!",
    chargeResultEarlyAccessSub: (name) => `Вы можете использовать ${name} прямо сейчас, до официального релиза.`,
    chargeResultApprovalFailed: "Не удалось подтвердить платёж",

    pollButton: "ГОЛОСОВАНИЕ",
    pollTitle: "Голосование",
    pollQuestionPlaceholder: "Введите вопрос",
    pollOptionPlaceholder: "Вариант",
    pollCreateSubmit: "Создать голосование",
    pollCreateComplete: "Голосование создано.",
    pollNeedTwoOptions: "Введите не менее 2 вариантов.",
    pollClosePoll: "Завершить",
    pollCloseComplete: "Голосование завершено.",
    pollClosedBadge: "Завершено",
    pollTotalVotes: (n) => `Всего голосов: ${n}`,
    pollEmpty: "Пока нет голосований.",
    pollVoteComplete: "Голос засчитан.",

    leaderboardButton: "ТАБЛИЦА ЛИДЕРОВ",
    leaderboardTitle: "Таблица лидеров",
    leaderboardTabLevel: "Уровень",
    leaderboardTabRank: "Рейтинг",
    leaderboardEmpty: "Пока нет рейтинга.",
    leaderboardMyRank: (rank, total) => `Ваше место: ${rank} / ${total}`,
    leaderboardMyRankUnranked: "Вы пока вне рейтинга.",
    leaderboardLevelCol: (level) => `Ур.${level}`,

    weaponNames: {
      assaultRifle: "Штурмовая винтовка", burstRifle: "Винтовка очередями", sniper: "Снайперка", rpg: "РПГ",
      paintballGun: "Пейнтбольное ружьё", flamethrower: "Огнемёт", minigun: "Миниган",
      handgun: "Пистолет", spray: "Спрей", strongGun: "Мощная пушка",
      doubleHandgun: "Два пистолета", fist: "Кулаки", scythe: "Коса", knife: "Нож",
      medkit: "Аптечка", grenade: "Граната", warhorn: "Боевой рог", c4: "C4", spring: "Пружина",
      shotgun: "Дробовик",
    },
    skinNames: { ak47: "АК-47", karambit: "Карамбит" },
  },
};

function loadLanguage() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === "en" || saved === "ko" || saved === "ru") return saved;
  } catch {
    /* 프라이빗 모드 등 */
  }
  return "ko";
}

let language = loadLanguage();

export function getLanguage() {
  return language;
}

// key를 지금 언어의 사전에서 찾아 돌려준다 — 값이 함수면 args로 호출한다(동적 문자열).
// 지금 언어에 없으면(있을 수 없지만 안전망으로) 한국어로 대체한다.
export function t(key, ...args) {
  const entry = T[language][key] ?? T.ko[key];
  return typeof entry === "function" ? entry(...args) : entry;
}

// [data-i18n]이 붙은 요소는 textContent를, [data-i18n-title]이 붙은 요소는 title 속성을
// 지금 언어로 채운다 — 순수 정적 텍스트(무기/스킨 이름이 아닌 라벨·설명·버튼 등) 전용이다.
// 동적으로 매번 다시 그려지는 텍스트(HUD, 상태 메시지, 퀘스트 진행도 등)는 여기서 다루지
// 않는다 — 그 텍스트를 만드는 곳(ui.js/main.js)이 직접 t()를 불러 쓴다.
export function applyLanguage() {
  for (const el of document.querySelectorAll("[data-i18n]")) {
    const text = t(el.getAttribute("data-i18n"));
    if (text != null) el.textContent = text;
  }
  for (const el of document.querySelectorAll("[data-i18n-title]")) {
    const text = t(el.getAttribute("data-i18n-title"));
    if (text != null) el.title = text;
  }
  for (const el of document.querySelectorAll("[data-i18n-placeholder]")) {
    const text = t(el.getAttribute("data-i18n-placeholder"));
    if (text != null) el.placeholder = text;
  }
  // 무기/스킨 이름 — [data-i18n]과 갈라 둔 이유는 사전 키가 아니라 config.js의
  // weaponId/skinId로 바로 찾아야 해서다(translateWeaponName/translateSkinName 참고).
  // 이름만 담긴 요소는 이미 있는 data-weapon/data-skin 속성을 그대로 재사용하고
  // (무기 선택 패널·상점 그룹 라벨), 가격 등 다른 내용과 섞인 곳은 이름만 따로 감싼
  // [data-i18n-weapon]/[data-i18n-skin] span을 쓴다(상점 구매 버튼).
  for (const el of document.querySelectorAll(".weaponSelectOption[data-weapon], .shopGroupLabel[data-weapon], [data-i18n-weapon]")) {
    el.textContent = translateWeaponName(el.getAttribute("data-weapon") ?? el.getAttribute("data-i18n-weapon"));
  }
  for (const el of document.querySelectorAll("[data-i18n-skin]")) {
    el.textContent = translateSkinName(el.getAttribute("data-i18n-skin"));
  }
  // 대문자 단어 자간(사용자가 처음 요청했던 7개 버튼 스타일)은 영어·러시아어처럼 그
  // 언어의 버튼 라벨을 대문자로 적은 경우에만 붙인다(한국어·룰렛 버튼은 대문자가 아니라
  // 글자가 촘촘해 보이지 않아 자간이 필요 없다).
  const isWideLabel = language === "en" || language === "ru";
  for (const id of ["logoutButton", "chargeButton", "shopButton", "skinShopButton", "patchNotesButton", "settingsButton", "rankButton", "pollButton", "leaderboardButton"]) {
    document.getElementById(id)?.classList.toggle("enLabel", isWideLabel);
  }
}

// 무기 이름 앞뒤로 붙는 조사·꾸밈말처럼 순수 JS 로직으로만 다시 그릴 수 있는 부분
// (퀘스트 진행도, 랭크 표시, 맵/난이도 라벨, 조작 안내 문구)은 이 이벤트를 듣는 쪽
// (main.js/ui.js)이 각자 맡은 함수를 다시 불러 갱신한다.
export function setLanguage(lang) {
  if (lang !== "ko" && lang !== "en" && lang !== "ru") return;
  language = lang;
  try {
    localStorage.setItem(STORAGE_KEY, lang);
  } catch {
    /* 프라이빗 모드 등 — 이번 세션에서만 적용되고 저장은 안 될 뿐 */
  }
  applyLanguage();
  window.dispatchEvent(new Event("duels:languagechange"));
}

// 랭크 이름(브론즈/실버/…/프로)만 번역하고 단계 숫자는 그대로 이어 붙인다 — ranks.js의
// RANK_TIERS/getRankInfo·getRankProgress는 한국어 이름을 canonical 값으로 그대로 들고
// 있고(서버 ranks.py·설계 문서와 맞춰야 해서), 화면에 보여줄 때만 이 함수로 번역한다.
export function translateRankLabel(rank, division) {
  const name = t("rankNames")[rank] ?? rank;
  return division ? `${name} ${division}` : name;
}

// 무기/스킨 이름 번역 — config.js의 WEAPONS/SKINS는 한국어 name을 canonical 값으로 그대로
// 들고 있다(설계 문서·저장된 프로필 등과 맞춰야 해서). weaponId/skinId로 찾아 화면에
// 보여줄 때만 번역한다 — 못 찾으면(새 무기를 추가하고 아직 사전에 안 넣은 경우 등)
// 한국어 이름을 그대로 돌려줘 화면이 깨지지 않게 한다.
export function translateWeaponName(weaponId) {
  return t("weaponNames")[weaponId] ?? T.ko.weaponNames[weaponId] ?? weaponId;
}

export function translateSkinName(skinId) {
  return t("skinNames")[skinId] ?? T.ko.skinNames[skinId] ?? skinId;
}

applyLanguage(); // 페이지를 열자마자 저장된 언어로 바로 보이게 한다
