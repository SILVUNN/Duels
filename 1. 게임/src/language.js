// 언어 설정(한국어/English/Русский/日本語/हिन्दी) — 브라우저 localStorage에 저장한다(사용자 요청, 설정 화면.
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
    skinShopButton: "상점",
    patchNotesButton: "패치 노트",
    rulesButton: "규칙",
    profileButton: "프로필",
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
    openingTagline: "1v1 · 2v2 · 3v3 건파이트",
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
    pvpFindButton: "랭크전 매치",
    waitTimerLabel: "상대를 찾는 중",
    waitTimerLabelLong: "계속 찾고 있습니다",
    matchmakingWaited: (time) => `${time} 기다림`,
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
    chargeStage: (now, max) => `충전 ${now}/${max}단계`,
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
      `1/2/3 키로 슬롯 전환 · 라운드 시작 전 같은 키를 다시 누르면 슬롯 안 무기가 바뀝니다`,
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
    shopPreviewHint: "무기에 커서를 올리면 생김새를 볼 수 있습니다",
    shopUnlockMotion: "잠금 해제!",
    shopPreviewZoom: "크게 보기",
    shopPreviewZoomOut: "작게 보기",
    shopPreviewZoomHint: "배경을 누르거나 Esc를 눌러 닫습니다",

    // 스킨 상점
    shopScreenTitle: "상점",
    // ── 판매 상품(관리자가 만드는 묶음 상품, 사용자 요청) ──────────────
    bundleTitle: "상품",
    bundleLoading: "상품을 불러오는 중…",
    bundleBuyGems: "구매",
    bundleBuyCash: "구매",
    bundlePriceCash: (won) => `${won}원`,
    bundleSoldOut: "구매 완료",
    bundleRemaining: (left, limit) => `${limit}회 중 ${left}회 남음`,
    bundleUnlimited: "횟수 제한 없음",
    bundleOnceOnly: "1회 한정",
    bundleEndsAt: (when) => `${when}까지`,
    bundleContentsWeapons: "무기",
    bundlePurchaseComplete: (name) => `${name} 구매 완료`,
    bundleSubstituteNote: (count) => `이미 보유한 ${count}종 대신`,
    bundlePurchaseCompleteSubstitute: (name, count, gems) =>
      `${name} 구매 완료 — 이미 가진 무기 ${count}종 대신 보석 ${gems}개를 받았습니다`,
    bundleBuying: "구매 중…",
    skinEquipped: "장착중",
    skinEquip: "장착하기",
    skinEquippedStatus: (name) => `${name} 장착`,
    skinUnequippedStatus: (name) => `${name} 해제`,
    skinPurchaseComplete: (name) => `${name} 구매 완료`,
    skinShopPreviewHint: "스킨에 커서를 올리면 생김새를 볼 수 있습니다",

    // 패치 노트
    patchNotesTitle: "패치 노트",
    patchNotesLoadFailed: "패치 노트를 불러오지 못했습니다.",
    patchNotesLatest: "최신",

    // 규칙(사용자 요청 — "규칙이라는 것도 게임안에 넣어주고...") — 사용자가 불러준 운영
    // 규정을 그대로 옮겼다. 패치 노트처럼 파일로 안 두고 번역 문자열 하나(HTML)로 바로
    // 넣는다(ui.js의 showRules 참고).
    rulesTitle: "규칙",
    rulesBody: `<ol>
      <li><b>핵 금지</b> — 아이템 복제뿐 아니라 에임핵·플라이핵·벽뚫핵 등 모든 핵을 허용하지 않습니다. 적발 시 1회는 계정 30일 정지, 2회는 3개월 정지, 3회는 1년 정지, 4회는 영구정지를 당할 수 있습니다. (단, 핵으로 오해받아 억울하게 정지·영구정지를 당했다면 발견 즉시 풀어드리고, 보상으로 코인 또는 보석을 드립니다.)</li>
      <li><b>계정 거래 금지</b> — 온라인에서 돈을 주고 계정을 사고파는 행위는 허용되지 않습니다. 계정을 사거나 팔다 적발되면 바로 3개월 정지를 당하며, 한 번 더 적발되면 영구정지를 당할 수 있습니다.</li>
      <li><b>욕설·비하 금지</b> — 게임에서 욕을 쓰거나 상대를 비하하는 말을 쓰면 1회는 5분 정지, 2회는 30분 정지, 3회 이상은 1시간 정지를 받습니다.</li>
      <li><b>해킹 금지</b> — 이 게임을 해킹하면 걸리는 즉시 시스템에 의해 영구정지를 당하니 시도조차 하지 마세요! (영구정지로 사라진 게임 진척도 또는 게임에 쓴 돈은 이 게임이 책임지지 않습니다 — 오직 본인의 몫입니다.)</li>
      <li><b>음악 사용</b> — 이 게임의 음악을 써서 홍보용 영상·쇼츠를 만드는 것은 가능하지만, 그 음원으로 수익을 내는 것은 허용되지 않습니다. (개발자의 허락을 받으면 수익을 낼 수 있으며, 이 경우 그 영상·쇼츠 수익의 30%는 개발자가 가져갑니다.)</li>
    </ol>`,

    // 프로필(사용자 요청 — "프로필이라는 걸 만들어서...")
    profileTitle: "프로필",
    profileStatMaxRank: "최대 랭크",
    profileStatCurrentRank: "현재 랭크",
    profileStatLevel: "레벨",
    profileStatTotalKills: "총 킬 수",
    profileStatMaxKills: "1판 최대 킬 수",
    profileStatDeaths: "사망 횟수",

    // 설정
    settingsTitle: "설정",
    settingsDesc: "바꾸고 싶은 기능의 키 버튼을 누른 뒤, 쓰고 싶은 키나 마우스 버튼을 누르세요. Esc를 누르면 취소됩니다.",
    settingsKeysLabel: "조작 키",
    keybindGroupMove: "이동",
    keybindGroupCombat: "전투",
    keybindGroupOther: "기타",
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
    },

    // 랭크전
    rankTitle: "랭크전",
    rankMaxTier: (rp) => `${rp} RP (최고 단계)`,
    rankNextHint: (rp) => `다음 단계까지 ${rp} RP`,
    rankTopTierHint: "최고 랭크에 도달했습니다",
    rankProCutoffHint: (cutoff, position) =>
      `프로는 상위 ${cutoff}위까지입니다 — 현재 ${position}위`,
    rankLadderHint: "커서를 올리면 그 랭크를 미리 봅니다 · 내 랭크를 누르면 고정됩니다",
    // 랭크 전환 모션 제목(사용자 요청 — 티어업/랭크업/강등/시즌 종료).
    // 키 이름은 ui.js가 `rankMotionTitle_${kind}`로 바로 조립해 쓴다.
    rankMotionTitle_tierUp: "티어 업",
    rankMotionTitle_rankUp: "랭크 업",
    rankMotionTitle_tierDown: "티어 하락",
    rankMotionTitle_rankDown: "강등",
    rankMotionTitle_seasonReset: "시즌 종료",
    rankMotionHint: "아무 곳이나 누르면 닫힙니다",
    endCasualAiLine: "AI와 일반 매치 · 랭크 포인트 변화 없음",
    matchmakingCasualAi: "AI와 일반 매치",
    matchmakingCasualAiSub: "랭크 포인트는 움직이지 않습니다",
    matchmakingAiStarting: "상대를 못 찾아 AI와 일반 매치를 시작합니다",
    matchmakingBotRanked: "봇과 랭크 매치 (관리자)",
    matchmakingBotRankLabel: "봇 랭크",
    matchmakingBotRankedSub: "관리자 전용 테스트 — 랭크 포인트가 실제로 반영됩니다",
    rankNames: {
      브론즈: "브론즈", 실버: "실버", 골드: "골드", 루비: "루비", 에메랄드: "에메랄드",
      다이아: "다이아", 신화: "신화", 마스터: "마스터", 듀얼: "듀얼", 프로: "프로",
    },
    seasonUpcomingLabel: (n) => `시즌 ${n} 시작까지`,
    seasonEndingLabel: (n) => `시즌 ${n} 종료까지`,

    // 보석 충전
    chargeTitle: "보석 충전",
    chargeUnavailable: "아직 결제 기능이 준비되지 않았습니다. 나중에 다시 시도해 주세요.",
    creatingOrder: "주문을 만드는 중…",
    chargePackageBtn: (gems, amountKrw) => `${gems}개 · ${amountKrw}원`,
    gemsOrderName: (gems) => `보석 ${gems}개`,
    payButton: "결제하기",

    // 코인 충전(사용자 확정 — 1코인 = 1000원, 원래 500원이었다). 같은 충전 화면 안에 보석 패키지와 나란히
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
    rouletteResultSkin: (skinName) => `스킨 "${skinName}" 획득!`,
    // 룰렛 랜덤 무기(1%, 사용자 요청). 받을 무기가 안 남은 계정은 대체 보상이라
    // rouletteResult(보석)로 간다 — 여기 문구는 실제로 무기를 받았을 때만 쓴다.
    rouletteResultWeapon: (weaponName) => `무기 "${weaponName}" 획득!`,
    // 휠 안의 좁은 칸(7.2도)과 확률 목록에 둘 다 쓰는 짧은 이름 — "랜덤 스킨"처럼 길면
    // 휠 칸 글자가 옆 칸을 침범한다(좁은 칸은 글자를 반지름 방향으로 세우지만 그래도
    // 짧아야 한다 — style.css의 .rouletteLabelNarrow 참고).
    rouletteSkinLabel: "스킨",
    // 룰렛 "랜덤 무기" 칸 라벨(사용자 확정 — 영어는 "RANDOM WEAPON", 한국어는
    // "랜덤 무기"). 다른 라벨들과 같이 언어별로 번역한다.
    rouletteWeaponLabel: "랜덤 무기",
    rouletteOddsGemsLabel: (gems) => `보석 ${gems}개`,
    rouletteQuickSpinLabel: "빠른 스핀",
    rouletteOddsTitle: "당첨 확률",
    rouletteBalanceLabel: "보유 코인",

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
    matchDraw: "무승부",
    // 결과창 경험치 내역 (성과별 EXP, 사용자 확정) — 기준 경험치 한 줄 + 2v2/3v3의
    // 처치/사망 가산 줄 + 하한에 걸렸을 때의 안내 한 줄.
    endExpTotal: (exp) => `+${exp} EXP`,
    endExpBaseScore: (score) => `스코어 ${score}`,
    endExpBaseAhead: "제한시간 종료 · 우세",
    endExpBaseBehind: "제한시간 종료 · 열세",
    endExpBaseDraw: "제한시간 종료 · 동점",
    endExpKills: (n) => `처치 ${n}회`,
    endExpDeaths: (n) => `사망 ${n}회`,
    endExpFloored: (min) => `최소 ${min} EXP는 보장됩니다`,
    endExpForfeit: "도중 이탈 — 경험치 없음",
    endTagPerfect: "완승",
    endTagShutout: "완패",
    endTagClose: "접전",
    endTagTimeout: "제한시간 종료",
    endLevelUpNote: (level, gems) => `레벨업! Lv.${level} · 보석 +${gems}`,
    endRankLine: (sign, delta, label) => `${sign}${delta} RP · ${label}`,
    endRankPoints: (now, need) => `${now} / ${need} RP`,
    endRankPointsMax: (now) => `${now} RP`,
    rankPerf_rank: (rank, rp) => `${rank} ${rp} RP`,
    rankPerf_score: (rp) => `라운드 ${rp} RP`,
    rankPerf_kd: (rp) => `처치/사망 ${rp} RP`,
    endSaveFailed: "서버에 저장하지 못했습니다 — 연결을 확인하고, 이 점수가 남으려면 새로고침하지 마세요.",
    matchLose: "매치 패배",
    restartButton: "다시 하기",
    endLobbyButton: "로비로 나가기",
    restartHint: "Enter 를 눌러도 다시 시작합니다",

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
    chargeResultBundleDone: "구매 완료!",
    chargeResultBundleSub: "상품에 담긴 무기·보석·코인이 계정에 지급됐습니다.",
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
    pollCreateFormTitle: "새 투표 만들기",
    pollOpenBadge: "진행 중",
    pollMyVoteBadge: "내 선택",
    pollLeadingBadge: "최다",
    pollOptionVotes: (n) => `${n}표`,
    pollCreatedBy: (name) => `${name} 만듦`,

    // 리더보드(레벨/랭크전, 사용자 확정)
    leaderboardButton: "리더보드",
    // 신뢰도(사용자 요청 — "현재 자기 계정의 신뢰도를 볼 수 있게 신뢰도 버튼도 넣어줘").
    // 규칙은 0. 설계/8. 신뢰도.md.
    trustButton: "신뢰도",
    trustTitle: "신뢰도",
    trustTeamMark: "50 단체전",
    trustRankedMark: "70 랭크전",
    trustNextPenaltyLabel: "다음 도중 이탈",
    trustNextRecoveryLabel: "다음 완주",
    trustCleanStreakLabel: "연속 완주",
    trustLeaveCountLabel: "도중 이탈",
    trustStatusOk: (margin) => `랭크전·단체전 모두 참가할 수 있습니다 — 기준치까지 ${margin} 여유`,
    trustStatusRankedLocked: (need) => `랭크전이 막혔습니다 — ${need} 더 올리면 다시 참가할 수 있습니다`,
    trustStatusTeamLocked: (needTeam, needRanked) =>
      `랭크전과 단체전이 모두 막혔습니다 — 단체전은 ${needTeam}, 랭크전은 ${needRanked} 더 올리면 풀립니다`,
    trustRule1: "랭크전 도중에 나가면 신뢰도가 깎입니다 · 반복할수록 5씩 더 깎입니다",
    trustRule2: "매치를 끝까지 하면 되돌아옵니다 · 연달아 할수록 1 → 2 → 3 (최대 3)",
    trustRule3: "70 이하면 랭크전을, 50 이하면 단체전(2v2·3v3)까지 할 수 없습니다",
    trustRule4: "연습 모드는 신뢰도와 무관하게 언제나 할 수 있습니다 · 완주하면 되돌아옵니다",
    trustLockRanked: (trust, need) => `신뢰도 ${trust} — ${need} 더 올려야 랭크전에 참가할 수 있습니다`,
    trustTeamBlocked: (trust) => `신뢰도 ${trust} — 단체전은 신뢰도 51부터 고를 수 있습니다`,
    trustGained: (amount) => `완주 보상으로 신뢰도 +${amount}`,
    trustLostText: (amount, trust) => `도중 이탈로 신뢰도 -${amount} (${trust})`,
    // 휴면 방지 랭크 매치(사용자 요청 — "다이아 이상부터 아래에 휴먼 방지 랭크 매치라는
    // 바가 생기고"). 규칙은 0. 설계/9. 휴면 방지.md.
    dormancyLabel: "휴면 방지 랭크 매치",
    dormancyTimeDays: (d, h) => `${d}일 ${h}시간`,
    dormancyTimeHours: (h, m) => `${h}시간 ${m}분`,
    dormancyRemainText: (left, time) => `${left}판 더 · 월요일 오전 9시까지 ${time} 남음`,
    dormancyDoneText: (time) => `이번 주 달성 · 다음 기한까지 ${time}`,
    dormancyPenaltyText: (lost, done, need) =>
      `미달로 매일 -30점 (지금까지 -${lost}) · 랭크전 ${done}/${need}판을 끝내면 멈춥니다`,
    leaderboardTitle: "리더보드",
    leaderboardTabLevel: "레벨",
    leaderboardTabRank: "랭크전",
    leaderboardEmpty: "아직 순위가 없습니다.",
    leaderboardMyRank: (rank, total) => `내 순위: ${rank} / ${total}`,
    leaderboardMyRankUnranked: "아직 순위권 밖입니다.",
    leaderboardLevelCol: (level) => `Lv.${level}`,
    leaderboardMe: "나",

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
      bow: "활",
    },
    skinNames: { ak47: "AK47", karambit: "카람빗" },
  },

  en: {
    logoutButton: "LOGOUT",
    chargeButton: "CHARGE",
    shopButton: "WEAPON SHOP",
    skinShopButton: "SHOP",
    patchNotesButton: "PATCH NOTE",
    rulesButton: "RULES",
    profileButton: "PROFILE",
    settingsButton: "SETTINGS",
    rankButton: "RANK",
    rouletteButton: "ROULETTE",

    close: "Close",
    loading: "Loading…",
    daysPrefix: (days, rest) => `${days}d ${rest}`,
    musicToggleTitle: "Toggle background music",
    documentTitle: (versionLabel) => `DUELS — Prototype ${versionLabel}`,

    openingTagline: "1v1 · 2v2 · 3v3 GUNFIGHT",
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
    pvpFindButton: "Ranked Match",
    waitTimerLabel: "Searching",
    waitTimerLabelLong: "Still searching",
    matchmakingWaited: (time) => `waited ${time}`,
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
    chargeStage: (now, max) => `Charge ${now}/${max}`,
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
      `Switch slots with 1/2/3 · pressing the same key again before the round starts cycles the weapon in that slot`,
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
    shopPreviewHint: "Hover a weapon to see what it looks like",
    shopUnlockMotion: "UNLOCKED!",
    shopPreviewZoom: "View larger",
    shopPreviewZoomOut: "View smaller",
    shopPreviewZoomHint: "Click the background or press Esc to close",

    shopScreenTitle: "Shop",
    // ── Bundles (products the admin creates, user request) ──────────────
    bundleTitle: "Bundles",
    bundleLoading: "Loading bundles…",
    bundleBuyGems: "Buy",
    bundleBuyCash: "Buy",
    bundlePriceCash: (won) => `₩${won}`,
    bundleSoldOut: "Purchased",
    bundleRemaining: (left, limit) => `${left} of ${limit} left`,
    bundleUnlimited: "No purchase limit",
    bundleOnceOnly: "One per account",
    bundleEndsAt: (when) => `Until ${when}`,
    bundleContentsWeapons: "Weapons",
    bundlePurchaseComplete: (name) => `${name} purchased`,
    bundleSubstituteNote: (count) => `instead of ${count} you already own:`,
    bundlePurchaseCompleteSubstitute: (name, count, gems) =>
      `${name} purchased — ${gems} gems instead of ${count} weapon(s) you already owned`,
    bundleBuying: "Purchasing…",
    skinEquipped: "Equipped",
    skinEquip: "Equip",
    skinEquippedStatus: (name) => `${name} equipped`,
    skinUnequippedStatus: (name) => `${name} unequipped`,
    skinPurchaseComplete: (name) => `${name} purchased`,
    skinShopPreviewHint: "Hover a skin to see what it looks like",

    patchNotesTitle: "Patch Notes",
    patchNotesLoadFailed: "Failed to load patch notes.",
    patchNotesLatest: "LATEST",

    rulesTitle: "Rules",
    rulesBody: `<ol>
      <li><b>No hacking</b> — item duplication is not allowed, and neither is any kind of hack (aimbot, fly hack, wallhack, etc.). If you're caught, the 1st offense is a 30-day suspension, the 2nd is a 3-month suspension, the 3rd is a 1-year suspension, and the 4th is a permanent ban. (If you were wrongly suspended or banned after being mistaken for hacking, we'll lift it the moment we find out and compensate you with coins or gems.)</li>
      <li><b>No account trading</b> — buying or selling accounts for real money online is not allowed. Getting caught buying or selling an account results in an immediate 3-month suspension, and a second offense can get you permanently banned.</li>
      <li><b>No abusive language</b> — using profanity or insulting your opponent in-game gets you a 5-minute suspension the 1st time, 30 minutes the 2nd time, and 1 hour from the 3rd time onward.</li>
      <li><b>No hacking the game itself</b> — if you hack this game's systems, you'll be permanently banned by the system the instant you're caught, so don't even try! (Progress or money lost to a permanent ban is not the game's responsibility — it's entirely on you.)</li>
      <li><b>Using the game's music</b> — you're welcome to use this game's music in your own promotional videos or shorts, but monetizing that footage with this music is not allowed. (With the developer's permission, monetization can be approved — in that case, 30% of the revenue from that video/shorts goes to the developer.)</li>
    </ol>`,

    profileTitle: "Profile",
    profileStatMaxRank: "Peak Rank",
    profileStatCurrentRank: "Current Rank",
    profileStatLevel: "Level",
    profileStatTotalKills: "Total Kills",
    profileStatMaxKills: "Best Kills (1 Match)",
    profileStatDeaths: "Deaths",

    settingsTitle: "Settings",
    settingsDesc: "Press the key button for the action you want to change, then press the key or mouse button you want to use. Press Esc to cancel.",
    settingsKeysLabel: "Controls",
    keybindGroupMove: "Movement",
    keybindGroupCombat: "Combat",
    keybindGroupOther: "Other",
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
    },

    rankTitle: "Rank",
    rankMaxTier: (rp) => `${rp} RP (Max Tier)`,
    rankNextHint: (rp) => `${rp} RP to the next tier`,
    rankTopTierHint: "You have reached the highest rank",
    rankProCutoffHint: (cutoff, position) =>
      `Pro is the top ${cutoff} only — you are ${position}th`,
    rankLadderHint: "Hover a rank to preview it · click your own rank to keep it on screen",
    rankMotionTitle_tierUp: "Tier up",
    rankMotionTitle_rankUp: "Rank up",
    rankMotionTitle_tierDown: "Tier down",
    rankMotionTitle_rankDown: "Demoted",
    rankMotionTitle_seasonReset: "Season over",
    rankMotionHint: "Click anywhere to close",
    endCasualAiLine: "Casual match vs AI · rank points unchanged",
    matchmakingCasualAi: "Casual match vs AI",
    matchmakingCasualAiSub: "Rank points are not affected",
    matchmakingAiStarting: "No opponent found — starting a casual match against the AI",
    matchmakingBotRanked: "Ranked vs bot (admin)",
    matchmakingBotRankLabel: "Bot rank",
    matchmakingBotRankedSub: "Admin-only test — rank points really do change",
    rankNames: {
      브론즈: "Bronze", 실버: "Silver", 골드: "Gold", 루비: "Ruby", 에메랄드: "Emerald",
      다이아: "Diamond", 신화: "Mythic", 마스터: "Master", 듀얼: "Duel", 프로: "Pro",
    },
    seasonUpcomingLabel: (n) => `Season ${n} starts in`,
    seasonEndingLabel: (n) => `Season ${n} ends in`,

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
    rouletteResultSkin: (skinName) => `You got the "${skinName}" skin!`,
    rouletteResultWeapon: (weaponName) => `You got the "${weaponName}" weapon!`,
    rouletteSkinLabel: "Skin",
    rouletteWeaponLabel: "RANDOM WEAPON",
    rouletteOddsGemsLabel: (gems) => `${gems} gems`,
    rouletteQuickSpinLabel: "Quick spin",
    rouletteOddsTitle: "Odds",
    rouletteBalanceLabel: "Your coins",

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
    matchDraw: "Draw",
    endExpTotal: (exp) => `+${exp} EXP`,
    endExpBaseScore: (score) => `Score ${score}`,
    endExpBaseAhead: "Time up · ahead",
    endExpBaseBehind: "Time up · behind",
    endExpBaseDraw: "Time up · level",
    endExpKills: (n) => `${n} ${n === 1 ? "kill" : "kills"}`,
    endExpDeaths: (n) => `${n} ${n === 1 ? "death" : "deaths"}`,
    endExpFloored: (min) => `A minimum of ${min} EXP is guaranteed`,
    endExpForfeit: "Left mid-match — no EXP",
    endTagPerfect: "Perfect",
    endTagShutout: "Shut out",
    endTagClose: "Close one",
    endTagTimeout: "Time up",
    endLevelUpNote: (level, gems) => `Level up! Lv.${level} · +${gems} gems`,
    endRankLine: (sign, delta, label) => `${sign}${delta} RP · ${label}`,
    endRankPoints: (now, need) => `${now} / ${need} RP`,
    endRankPointsMax: (now) => `${now} RP`,
    rankPerf_rank: (rank, rp) => `${rank} ${rp} RP`,
    rankPerf_score: (rp) => `Rounds ${rp} RP`,
    rankPerf_kd: (rp) => `K/D ${rp} RP`,
    endSaveFailed: "Couldn't save to the server — check your connection, and don't refresh if you want to keep these points.",
    matchLose: "Match Lost",
    restartButton: "Play Again",
    endLobbyButton: "BACK TO LOBBY",
    restartHint: "Press Enter to restart as well",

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
    chargeResultBundleDone: "Purchase complete!",
    chargeResultBundleSub: "The weapons, gems and coins in the bundle were added to your account.",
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
    pollCreateFormTitle: "Create a new poll",
    pollOpenBadge: "Open",
    pollMyVoteBadge: "Your pick",
    pollLeadingBadge: "Most",
    pollOptionVotes: (n) => `${n} votes`,
    pollCreatedBy: (name) => `by ${name}`,

    leaderboardButton: "LEADERBOARD",
    trustButton: "TRUST",
    trustTitle: "TRUST",
    trustTeamMark: "50 TEAM",
    trustRankedMark: "70 RANKED",
    trustNextPenaltyLabel: "Next leave",
    trustNextRecoveryLabel: "Next finish",
    trustCleanStreakLabel: "Finish streak",
    trustLeaveCountLabel: "Leaves",
    trustStatusOk: (margin) => `Ranked and team modes are open — ${margin} above the threshold`,
    trustStatusRankedLocked: (need) => `Ranked is locked — raise trust by ${need} to play again`,
    trustStatusTeamLocked: (needTeam, needRanked) =>
      `Ranked and team modes are locked — +${needTeam} unlocks team modes, +${needRanked} unlocks ranked`,
    trustRule1: "Leaving a ranked match mid-game costs trust · 5 more each time you repeat it",
    trustRule2: "Finishing a match restores it · 1 → 2 → 3 in a row (3 at most)",
    trustRule3: "At 70 or below ranked is locked; at 50 or below team modes (2v2/3v3) too",
    trustRule4: "Practice mode is always open regardless of trust · finishing it restores trust",
    trustLockRanked: (trust, need) => `Trust ${trust} — raise it by ${need} to play ranked`,
    trustTeamBlocked: (trust) => `Trust ${trust} — team modes need trust 51 or above`,
    trustGained: (amount) => `Finished the match: trust +${amount}`,
    trustLostText: (amount, trust) => `Left mid-match: trust -${amount} (${trust})`,
    dormancyLabel: "ANTI-IDLE RANKED MATCHES",
    dormancyTimeDays: (d, h) => `${d}d ${h}h`,
    dormancyTimeHours: (h, m) => `${h}h ${m}m`,
    dormancyRemainText: (left, time) => `${left} more · ${time} until Monday 9 AM KST`,
    dormancyDoneText: (time) => `Met for this week · ${time} until the next deadline`,
    dormancyPenaltyText: (lost, done, need) =>
      `Missed: -30 per day (-${lost} so far) · finish ${done}/${need} ranked matches to stop it`,
    leaderboardTitle: "Leaderboard",
    leaderboardTabLevel: "Level",
    leaderboardTabRank: "Ranked",
    leaderboardEmpty: "No rankings yet.",
    leaderboardMyRank: (rank, total) => `Your rank: ${rank} / ${total}`,
    leaderboardMyRankUnranked: "You're not ranked yet.",
    leaderboardLevelCol: (level) => `Lv.${level}`,
    leaderboardMe: "YOU",

    weaponNames: {
      assaultRifle: "RIFLE", burstRifle: "BURST RIFLE", sniper: "SNIPER", rpg: "RPG",
      paintballGun: "PAINTBALL GUN", flamethrower: "FLAME THROWER", minigun: "MINIGUN",
      handgun: "HANDGUN", spray: "SPRAY", strongGun: "POWERGUN",
      doubleHandgun: "DOUBLE HANDGUN", fist: "FIST", scythe: "SCYTHE", knife: "KNIFE",
      medkit: "MEDIKIT", grenade: "GRENADE", warhorn: "WARHORN", c4: "C4", spring: "SPRING",
      shotgun: "SHOTGUN",
      bow: "BOW",
    },
    skinNames: { ak47: "AK47", karambit: "KARAMBIT" },
  },

  ru: {
    logoutButton: "ВЫХОД",
    chargeButton: "ПОПОЛНИТЬ",
    shopButton: "МАГАЗИН ОРУЖИЯ",
    skinShopButton: "МАГАЗИН",
    patchNotesButton: "ПАТЧНОУТ",
    rulesButton: "ПРАВИЛА",
    profileButton: "ПРОФИЛЬ",
    settingsButton: "НАСТРОЙКИ",
    rankButton: "РЕЙТИНГ",
    rouletteButton: "Рулетка",

    close: "Закрыть",
    loading: "Загрузка…",
    daysPrefix: (days, rest) => `${days} дн. ${rest}`,
    musicToggleTitle: "Включить/выключить музыку",
    documentTitle: (versionLabel) => `DUELS — Прототип ${versionLabel}`,

    openingTagline: "1v1 · 2v2 · 3v3 ПЕРЕСТРЕЛКА",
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
    pvpFindButton: "Рейтинговый матч",
    waitTimerLabel: "Поиск",
    waitTimerLabelLong: "Поиск продолжается",
    matchmakingWaited: (time) => `ожидание ${time}`,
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
    chargeStage: (now, max) => `Натяг ${now}/${max}`,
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
      `1/2/3 — переключение слотов · повторное нажатие той же клавиши до начала раунда меняет оружие в слоте`,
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
    shopPreviewHint: "Наведите курсор на оружие, чтобы увидеть его внешний вид",
    shopUnlockMotion: "РАЗБЛОКИРОВАНО!",
    shopPreviewZoom: "Увеличить",
    shopPreviewZoomOut: "Уменьшить",
    shopPreviewZoomHint: "Нажмите на фон или Esc, чтобы закрыть",

    shopScreenTitle: "Магазин",
    // ── Наборы (товары, созданные администратором) ──────────────────────
    bundleTitle: "Наборы",
    bundleLoading: "Загрузка наборов…",
    bundleBuyGems: "Купить",
    bundleBuyCash: "Купить",
    bundlePriceCash: (won) => `${won} ₩`,
    bundleSoldOut: "Куплено",
    bundleRemaining: (left, limit) => `Осталось ${left} из ${limit}`,
    bundleUnlimited: "Без ограничений",
    bundleOnceOnly: "Один раз на аккаунт",
    bundleEndsAt: (when) => `До ${when}`,
    bundleContentsWeapons: "Оружие",
    bundlePurchaseComplete: (name) => `${name} куплен`,
    bundleSubstituteNote: (count) => `вместо ${count} уже имеющихся:`,
    bundlePurchaseCompleteSubstitute: (name, count, gems) =>
      `${name} куплен — ${gems} кристаллов вместо ${count} уже имеющегося оружия`,
    bundleBuying: "Покупка…",
    skinEquipped: "Надето",
    skinEquip: "Надеть",
    skinEquippedStatus: (name) => `${name} надет`,
    skinUnequippedStatus: (name) => `${name} снят`,
    skinPurchaseComplete: (name) => `${name} куплен`,
    skinShopPreviewHint: "Наведите курсор на скин, чтобы увидеть его внешний вид",

    patchNotesTitle: "Патчноут",
    patchNotesLoadFailed: "Не удалось загрузить патчноут.",
    patchNotesLatest: "НОВОЕ",

    rulesTitle: "Правила",
    rulesBody: `<ol>
      <li><b>Запрет читов</b> — запрещено не только дублирование предметов, но и любые читы (аимбот, флай-хак, прохождение сквозь стены и т.д.). При обнаружении: 1-е нарушение — блокировка аккаунта на 30 дней, 2-е — на 3 месяца, 3-е — на 1 год, 4-е — бессрочная блокировка. (Если аккаунт заблокировали по ошибке, приняв вас за читера, мы снимем блокировку сразу же, как только разберёмся, и компенсируем это монетами или кристаллами.)</li>
      <li><b>Запрет торговли аккаунтами</b> — запрещена покупка и продажа аккаунтов за реальные деньги. При обнаружении покупки или продажи аккаунта — немедленная блокировка на 3 месяца, а при повторном нарушении — бессрочная блокировка.</li>
      <li><b>Запрет оскорблений</b> — за нецензурную лексику или оскорбления соперника в игре: 1-е нарушение — блокировка на 5 минут, 2-е — на 30 минут, с 3-го — на 1 час.</li>
      <li><b>Запрет взлома игры</b> — если вы взломаете системы этой игры, вас немедленно заблокируют навсегда в момент обнаружения — даже не пытайтесь! (Прогресс или деньги, потерянные из-за бессрочной блокировки, — не ответственность игры, а целиком на вашей совести.)</li>
      <li><b>Использование музыки игры</b> — вы можете использовать музыку этой игры в собственных промо-роликах и шортсах, но монетизировать их с этой музыкой нельзя. (С разрешения разработчика монетизация может быть одобрена — в этом случае 30% дохода с этого видео/шортса получает разработчик.)</li>
    </ol>`,

    profileTitle: "Профиль",
    profileStatMaxRank: "Пиковый ранг",
    profileStatCurrentRank: "Текущий ранг",
    profileStatLevel: "Уровень",
    profileStatTotalKills: "Всего убийств",
    profileStatMaxKills: "Рекорд убийств за матч",
    profileStatDeaths: "Смертей",

    settingsTitle: "Настройки",
    settingsDesc: "Нажмите кнопку нужного действия, затем нажмите клавишу или кнопку мыши, которую хотите назначить. Esc — отмена.",
    settingsKeysLabel: "Управление",
    keybindGroupMove: "Передвижение",
    keybindGroupCombat: "Бой",
    keybindGroupOther: "Прочее",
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
    },

    rankTitle: "Рейтинг",
    rankMaxTier: (rp) => `${rp} RP (высший ранг)`,
    rankNextHint: (rp) => `${rp} RP до следующей ступени`,
    rankTopTierHint: "Вы достигли высшего ранга",
    rankProCutoffHint: (cutoff, position) =>
      `Про — только топ-${cutoff}; вы на ${position} месте`,
    rankLadderHint: "Наведите на ранг для предпросмотра · нажмите свой ранг, чтобы закрепить",
    rankMotionTitle_tierUp: "Новый уровень",
    rankMotionTitle_rankUp: "Новый ранг",
    rankMotionTitle_tierDown: "Уровень понижен",
    rankMotionTitle_rankDown: "Понижение",
    rankMotionTitle_seasonReset: "Сезон завершён",
    rankMotionHint: "Нажмите в любом месте, чтобы закрыть",
    endCasualAiLine: "Обычный матч против ИИ · очки рейтинга не изменились",
    matchmakingCasualAi: "Обычный матч против ИИ",
    matchmakingCasualAiSub: "Очки рейтинга не меняются",
    matchmakingAiStarting: "Соперник не найден — начинаем обычный матч против ИИ",
    matchmakingBotRanked: "Рейтинг против бота (админ)",
    matchmakingBotRankLabel: "Ранг бота",
    matchmakingBotRankedSub: "Тест только для админа — очки ранга меняются по-настоящему",
    rankNames: {
      브론즈: "Бронза", 실버: "Серебро", 골드: "Золото", 루비: "Рубин", 에메랄드: "Изумруд",
      다이아: "Алмаз", 신화: "Миф", 마스터: "Мастер", 듀얼: "Дуэль", 프로: "Про",
    },
    seasonUpcomingLabel: (n) => `Сезон ${n} начнётся через`,
    seasonEndingLabel: (n) => `Сезон ${n} закончится через`,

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
    rouletteResultSkin: (skinName) => `Вы получили скин «${skinName}»!`,
    rouletteResultWeapon: (weaponName) => `Вы получили оружие «${weaponName}»!`,
    rouletteSkinLabel: "Скин",
    rouletteWeaponLabel: "СЛУЧАЙНОЕ ОРУЖИЕ",
    rouletteOddsGemsLabel: (gems) => `${gems} кристаллов`,
    rouletteQuickSpinLabel: "Быстрая прокрутка",
    rouletteOddsTitle: "Шансы",
    rouletteBalanceLabel: "Ваши монеты",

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
    matchDraw: "Ничья",
    endExpTotal: (exp) => `+${exp} опыта`,
    endExpBaseScore: (score) => `Счёт ${score}`,
    endExpBaseAhead: "Время вышло · впереди",
    endExpBaseBehind: "Время вышло · позади",
    endExpBaseDraw: "Время вышло · равный счёт",
    endExpKills: (n) => `Убийств: ${n}`,
    endExpDeaths: (n) => `Смертей: ${n}`,
    endExpFloored: (min) => `Гарантируется минимум ${min} опыта`,
    endExpForfeit: "Выход из матча — без опыта",
    endTagPerfect: "Чистая победа",
    endTagShutout: "Чистое поражение",
    endTagClose: "В упор",
    endTagTimeout: "Время вышло",
    endLevelUpNote: (level, gems) => `Новый уровень! Lv.${level} · +${gems} самоцветов`,
    endRankLine: (sign, delta, label) => `${sign}${delta} RP · ${label}`,
    endRankPoints: (now, need) => `${now} / ${need} RP`,
    endRankPointsMax: (now) => `${now} RP`,
    rankPerf_rank: (rank, rp) => `${rank} ${rp} RP`,
    rankPerf_score: (rp) => `Раунды ${rp} RP`,
    rankPerf_kd: (rp) => `К/С ${rp} RP`,
    endSaveFailed: "Не удалось сохранить на сервере — проверьте соединение и не обновляйте страницу, чтобы сохранить эти очки.",
    matchLose: "Матч проигран",
    restartButton: "Играть снова",
    endLobbyButton: "В ЛОББИ",
    restartHint: "Enter также перезапускает матч",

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
    chargeResultBundleDone: "Покупка завершена!",
    chargeResultBundleSub: "Оружие, кристаллы и монеты из набора добавлены на ваш аккаунт.",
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
    pollCreateFormTitle: "Создать опрос",
    pollOpenBadge: "Идёт",
    pollMyVoteBadge: "Ваш выбор",
    pollLeadingBadge: "Лидер",
    pollOptionVotes: (n) => `${n} голос.`,
    pollCreatedBy: (name) => `автор: ${name}`,

    leaderboardButton: "ТАБЛИЦА ЛИДЕРОВ",
    trustButton: "ДОВЕРИЕ",
    trustTitle: "ДОВЕРИЕ",
    trustTeamMark: "50 КОМАНДЫ",
    trustRankedMark: "70 РЕЙТИНГ",
    trustNextPenaltyLabel: "Следующий выход",
    trustNextRecoveryLabel: "Следующий финиш",
    trustCleanStreakLabel: "Серия финишей",
    trustLeaveCountLabel: "Выходы",
    trustStatusOk: (margin) => `Рейтинг и командные режимы доступны — запас ${margin}`,
    trustStatusRankedLocked: (need) => `Рейтинг закрыт — поднимите доверие на ${need}`,
    trustStatusTeamLocked: (needTeam, needRanked) =>
      `Рейтинг и командные режимы закрыты — +${needTeam} откроет команды, +${needRanked} рейтинг`,
    trustRule1: "Выход из рейтингового матча снижает доверие · каждый раз на 5 больше",
    trustRule2: "Матч до конца возвращает доверие · подряд 1 → 2 → 3 (максимум 3)",
    trustRule3: "При 70 и ниже закрыт рейтинг, при 50 и ниже — и командные режимы (2v2/3v3)",
    trustRule4: "Тренировка доступна всегда · её завершение тоже возвращает доверие",
    trustLockRanked: (trust, need) => `Доверие ${trust} — нужно ещё ${need} для рейтинга`,
    trustTeamBlocked: (trust) => `Доверие ${trust} — командные режимы с 51 и выше`,
    trustGained: (amount) => `Матч завершён: доверие +${amount}`,
    trustLostText: (amount, trust) => `Выход из матча: доверие -${amount} (${trust})`,
    dormancyLabel: "МАТЧИ ПРОТИВ ПРОСТОЯ",
    dormancyTimeDays: (d, h) => `${d} д ${h} ч`,
    dormancyTimeHours: (h, m) => `${h} ч ${m} мин`,
    dormancyRemainText: (left, time) => `ещё ${left} · до понедельника 9:00 KST ${time}`,
    dormancyDoneText: (time) => `Норма недели выполнена · до следующего срока ${time}`,
    dormancyPenaltyText: (lost, done, need) =>
      `Не выполнено: -30 в день (уже -${lost}) · сыграйте ${done}/${need} матчей, чтобы остановить`,
    leaderboardTitle: "Таблица лидеров",
    leaderboardTabLevel: "Уровень",
    leaderboardTabRank: "Рейтинг",
    leaderboardEmpty: "Пока нет рейтинга.",
    leaderboardMyRank: (rank, total) => `Ваше место: ${rank} / ${total}`,
    leaderboardMyRankUnranked: "Вы пока вне рейтинга.",
    leaderboardLevelCol: (level) => `Ур.${level}`,
    leaderboardMe: "Вы",

    weaponNames: {
      assaultRifle: "Штурмовая винтовка", burstRifle: "Винтовка очередями", sniper: "Снайперка", rpg: "РПГ",
      paintballGun: "Пейнтбольное ружьё", flamethrower: "Огнемёт", minigun: "Миниган",
      handgun: "Пистолет", spray: "Спрей", strongGun: "Мощная пушка",
      doubleHandgun: "Два пистолета", fist: "Кулаки", scythe: "Коса", knife: "Нож",
      medkit: "Аптечка", grenade: "Граната", warhorn: "Боевой рог", c4: "C4", spring: "Пружина",
      shotgun: "Дробовик",
      bow: "ЛУК",
    },
    skinNames: { ak47: "АК-47", karambit: "Карамбит" },
  },

  ja: {
    logoutButton: "ログアウト",
    chargeButton: "チャージ",
    shopButton: "武器ショップ",
    skinShopButton: "ショップ",
    patchNotesButton: "パッチノート",
    rulesButton: "ルール",
    profileButton: "プロフィール",
    settingsButton: "設定",
    rankButton: "ランク戦",
    rouletteButton: "ルーレット",

    close: "閉じる",
    loading: "読み込み中…",
    daysPrefix: (days, rest) => `${days}日 ${rest}`,
    musicToggleTitle: "BGMのオン/オフ",
    documentTitle: (versionLabel) => `DUELS — プロトタイプ ${versionLabel}`,

    openingTagline: "1v1 · 2v2 · 3v3 ガンファイト",
    openingSoundButton: "🔊 サウンドをオンにする",

    authIntro:
      'プレイするにはログインが必要です。初めての方はユーザー名とパスワードを決めて「アカウント作成」を押してください — 進行状況はこのアカウントに保存されます。',
    authUsernameLabel: "ユーザー名",
    authPasswordLabel: "パスワード",
    authLoginBtn: "ログイン",
    authSignupBtn: "アカウント作成",
    authHint: "ユーザー名は英数字/アンダースコア3〜20文字、パスワードは6文字以上です。",
    authFillRequired: "ユーザー名とパスワードを入力してください。",
    webglUnavailable: "このブラウザではWebGL(3Dグラフィック)が使えないため、ゲームを開始できません。",
    webglUnavailableCta: "ブラウザのハードウェアアクセラレーションを有効にするか、最新のChrome/Edge/Firefoxで開いてみてください。",

    pauseTitle: "サーバーが一時停止中です",
    pauseDefaultMessage: "管理者によってサーバーが一時停止されています。しばらくしてから再度お試しください。",

    announcementTitle: "お知らせ",
    announcementCloseButton: "OK",

    menuSub: "設計書に基づくプロトタイプ · 練習モード(ボット相手1v1)",
    onlineCountLabel: "現在待機/対戦中:",
    onlineCountSuffix: "人",
    questsLabel: "デイリークエスト",
    questResetLabel: "デイリークエストのリセットまで",
    weaponQuestsLabel: "武器クエスト(2日ごとに武器2種がランダム)",
    weaponQuestResetLabel: "武器クエストのリセットまで",
    questLabelPlay3: "マッチを3回プレイ",
    questLabelWin1: "マッチに1回勝利",
    questLabelHeadshot5: "ヘッドショット5回",
    questClaim: "受け取る",
    questComplete: "完了",
    questRewardBanner: "クエスト報酬を獲得!",
    weaponQuestRewardBanner: "武器クエスト報酬を獲得!",
    weaponQuestLabel: (weaponName, goal) => `${weaponName} ${goal}キル`,
    weaponQuestLabelDone: (weaponName) => `${weaponName}(完了)`,
    pvpFindButton: "ランクマッチ",
    waitTimerLabel: "探索中",
    waitTimerLabelLong: "まだ探しています",
    matchmakingWaited: (time) => `${time} 待機`,
    lobbyCta: "またはクリックしてロビーに入る",
    pvpPenaltyText: (countdown) => `離脱ペナルティ — ${countdown}後に再試行できます`,

    healthBarLabel: "自分",
    hudFps: "FPS",
    hudPing: "Ping",
    weaponSelectHint: "1/2/3キーでスロット切替 · 同じキーを再度押すとスロット内の武器が変わります",
    slotLabel: (n) => `スロット${n}`,
    lobbyHintEnter: "Enterキーでマッチを開始",
    lobbyHintWaiting: "対戦相手を待っています…",
    matchStart: "スタート!",
    reloading: "リロード中…",
    chargeStage: (now, max) => `チャージ ${now}/${max}段`,
    hitMarkerHead: (amount) => `ヘッドショット -${amount}`,
    hitMarkerBackstab: (amount) => `バックスタブ -${amount}`,
    hitMarkerBody: (amount) => `-${amount}`,

    mapLabels: { basic: "ベーシックマップ", sniper: "スナイパーマップ", neon: "ネオンマップ" },
    difficultyLabels: { easy: "易しい", normal: "普通", hard: "難しい" },
    mapSettingPrefix: "マップ:",
    difficultySettingPrefix: "ボット難易度:",
    teamSizeSettingPrefix: "ランク戦人数:",

    hintLine1: (k) =>
      `<span class="key">${k.moveForward}</span><span class="key">${k.moveLeft}</span><span class="key">${k.moveBack}</span><span class="key">${k.moveRight}</span> 移動 · <span class="key">${k.jump}</span> ジャンプ · <span class="key">${k.slide}</span> スライディング(ジャンプで解除) · マウスで視点操作`,
    hintLine2: (k) =>
      `<b><span class="key">${k.fire}</span>を押し続けると連射</b> · <b><span class="key">${k.aim}</span>でエイム(スコープ)</b> · <span class="key">${k.reload}</span> リロード · <span class="key">${k.special}</span> サブアクション`,
    hintLine3: (k) =>
      `1/2/3キーでスロット切替 · ラウンド開始前に同じキーを再度押すとスロット内の武器が変わります`,
    hintLine4: 'クリックするとまず歩けるロビーに入ります · <b>Enterでボット練習マッチを開始</b>',
    hintLine5: "各ラウンドは10秒の武器選択時間の後に開始 · Escで視点ロック解除",
    hintLine6: "武器ショップでジェムを使って武器を購入できます · デイリークエストをクリアするとジェムがもらえます",
    hintLine7: '操作キーは<b>設定</b>画面で変更できます',

    matchmakingSearching: "対戦相手を探しています",
    matchmakingClickToWait: "クリックすると待機を続けます。",
    matchmakingFound: "対戦相手が見つかりました!",
    matchmakingFoundSub: (name) => `${name}さんとマッチングしました — どこかをクリックするとすぐに入場します。`,
    matchEnterButton: "クリックして入場",
    matchmakingUnavailable: "マッチングサーバーに接続できません",
    matchServerUnreachable: "対戦サーバーに接続できません。",
    opponentBanner: (name) => `対戦相手: ${name}`,
    opponentLeft: "対戦相手が退出しました",

    shopTitle: "武器ショップ",
    shopOwned: "所持中",
    shopNotEnoughGems: "ジェムが不足しています",
    shopPurchaseComplete: (name) => `${name}を購入しました`,
    shopPreviewHint: "武器にカーソルを合わせると見た目を確認できます",
    shopUnlockMotion: "アンロック!",
    shopPreviewZoom: "大きく見る",
    shopPreviewZoomOut: "小さく見る",
    shopPreviewZoomHint: "背景をクリックするか Esc キーで閉じます",

    shopScreenTitle: "ショップ",
    // ── 商品(管理者が作る セット商品、ユーザー要望) ──────────────────────
    bundleTitle: "商品",
    bundleLoading: "商品を読み込み中…",
    bundleBuyGems: "購入",
    bundleBuyCash: "購入",
    bundlePriceCash: (won) => `${won}ウォン`,
    bundleSoldOut: "購入済み",
    bundleRemaining: (left, limit) => `${limit}回中 ${left}回 残り`,
    bundleUnlimited: "回数制限なし",
    bundleOnceOnly: "1回限り",
    bundleEndsAt: (when) => `${when}まで`,
    bundleContentsWeapons: "武器",
    bundlePurchaseComplete: (name) => `${name}を購入しました`,
    bundleSubstituteNote: (count) => `既に所持の${count}種の代わりに`,
    bundlePurchaseCompleteSubstitute: (name, count, gems) =>
      `${name}を購入しました — 既に所持の武器${count}種の代わりにジェム${gems}個を受け取りました`,
    bundleBuying: "購入中…",
    skinEquipped: "装備中",
    skinEquip: "装備する",
    skinEquippedStatus: (name) => `${name}を装備`,
    skinUnequippedStatus: (name) => `${name}を解除`,
    skinPurchaseComplete: (name) => `${name}を購入しました`,
    skinShopPreviewHint: "スキンにカーソルを合わせると見た目を確認できます",

    patchNotesTitle: "パッチノート",
    patchNotesLoadFailed: "パッチノートを読み込めませんでした。",
    patchNotesLatest: "最新",

    rulesTitle: "ルール",
    rulesBody: `<ol>
      <li><b>チート禁止</b> — アイテム複製はもちろん、エイムボット・フライハック・壁抜けハックなど、あらゆるチートを禁止します。発覚した場合、1回目はアカウント30日間停止、2回目は3か月停止、3回目は1年停止、4回目は永久停止となることがあります。(ただし、チートと誤認されて不当に停止・永久停止された場合は、判明次第すぐに解除し、お詫びとしてコインまたはジェムを差し上げます。)</li>
      <li><b>アカウント取引禁止</b> — オンラインでお金を払ってアカウントを売買する行為は禁止されています。アカウントの売買が発覚した場合、即座に3か月停止となり、再度発覚した場合は永久停止となることがあります。</li>
      <li><b>暴言・誹謗中傷の禁止</b> — ゲーム内で暴言を吐いたり相手を侮辱する発言をした場合、1回目は5分間停止、2回目は30分間停止、3回目以降は1時間停止となります。</li>
      <li><b>ハッキング禁止</b> — このゲームをハッキングした場合、発覚した瞬間にシステムによって永久停止となりますので、試みることすらしないでください!(永久停止によって失われたゲームの進行状況やゲームに使ったお金について、本ゲームは一切の責任を負いません — すべて自己責任です。)</li>
      <li><b>音楽の使用について</b> — このゲームの音楽を使って自分の宣伝用動画やショート動画を作ることは可能ですが、その音源で収益を得ることは禁止されています。(開発者の許可を得れば収益化が認められる場合があります。その場合、その動画・ショート動画の収益の30%は開発者が受け取ります。)</li>
    </ol>`,

    profileTitle: "プロフィール",
    profileStatMaxRank: "最高ランク",
    profileStatCurrentRank: "現在のランク",
    profileStatLevel: "レベル",
    profileStatTotalKills: "総キル数",
    profileStatMaxKills: "1試合の最多キル数",
    profileStatDeaths: "死亡数",

    settingsTitle: "設定",
    settingsDesc: "変更したい機能のキーボタンを押した後、使いたいキーまたはマウスボタンを押してください。Escでキャンセルします。",
    settingsKeysLabel: "操作キー",
    keybindGroupMove: "移動",
    keybindGroupCombat: "戦闘",
    keybindGroupOther: "その他",
    keybindResetButton: "デフォルトに戻す",
    keybindResetDone: "デフォルトに戻しました。",
    keybindListening: "入力待機中…",
    keybindUnknownAction: "不明な機能です。",
    keybindReserved: "他の機能が既に使用している固定キーです。",
    keybindMouseNotAllowed: "この機能はマウスボタンに設定できません。",
    keybindConflict: (label) => `既に「${label}」に使われているキーです。`,
    keybindUnset: "未設定",
    keybindMouseLeft: "左クリック",
    keybindMouseMiddle: "ホイールクリック",
    keybindMouseRight: "右クリック",
    keybindMouseN: (n) => `マウス${n}`,
    keybindShift: "Shift",
    keybindCtrl: "Ctrl",
    keybindAlt: "Alt",
    keybindActions: {
      moveForward: { label: "前に移動", desc: "キャラクターを前に移動させます。" },
      moveLeft: { label: "左に移動", desc: "キャラクターを左に移動させます。" },
      moveBack: { label: "後ろに移動", desc: "キャラクターを後ろに移動させます。" },
      moveRight: { label: "右に移動", desc: "キャラクターを右に移動させます。" },
      jump: { label: "ジャンプ", desc: "その場で上にジャンプします。" },
      slide: { label: "スライディング", desc: "移動中に押すと低い姿勢で滑ります。ジャンプすると解除されます。" },
      fire: { label: "発射", desc: "押し続けている間、武器が連続して発射されます。" },
      aim: { label: "エイム(スコープ)", desc: "押し続けている間エイムします。スコープがある武器のみ視野が狭くなります。" },
      reload: { label: "リロード", desc: "現在の武器をリロードします。" },
      special: { label: "サブアクション", desc: "武器ごとのサブアクションを使用します(大鎌のダッシュ、メディキットの精密ヒールなど)。" },
    },

    rankTitle: "ランク戦",
    rankMaxTier: (rp) => `${rp} RP (最高ランク)`,
    rankNextHint: (rp) => `次のティアまで ${rp} RP`,
    rankTopTierHint: "最高ランクに到達しました",
    rankProCutoffHint: (cutoff, position) =>
      `プロは上位${cutoff}位までです — 現在${position}位`,
    rankLadderHint: "カーソルを合わせるとプレビュー · 自分のランクを押すと固定されます",
    rankMotionTitle_tierUp: "ティアアップ",
    rankMotionTitle_rankUp: "ランクアップ",
    rankMotionTitle_tierDown: "ティアダウン",
    rankMotionTitle_rankDown: "降格",
    rankMotionTitle_seasonReset: "シーズン終了",
    rankMotionHint: "どこかをクリックで閉じます",
    endCasualAiLine: "AIと通常マッチ · ランクポイントの変化なし",
    matchmakingCasualAi: "AIと通常マッチ",
    matchmakingCasualAiSub: "ランクポイントは動きません",
    matchmakingAiStarting: "相手が見つからないのでAIと通常マッチを始めます",
    matchmakingBotRanked: "ボットとランクマッチ (管理者)",
    matchmakingBotRankLabel: "ボットのランク",
    matchmakingBotRankedSub: "管理者専用テスト — ランクポイントが実際に変動します",
    rankNames: {
      브론즈: "ブロンズ", 실버: "シルバー", 골드: "ゴールド", 루비: "ルビー", 에메랄드: "エメラルド",
      다이아: "ダイヤ", 신화: "ミシカル", 마스터: "マスター", 듀얼: "デュエル", 프로: "プロ",
    },
    seasonUpcomingLabel: (n) => `シーズン${n} 開始まで`,
    seasonEndingLabel: (n) => `シーズン${n} 終了まで`,

    chargeTitle: "ジェムチャージ",
    chargeUnavailable: "決済機能はまだ準備中です。後でもう一度お試しください。",
    creatingOrder: "注文を作成中…",
    chargePackageBtn: (gems, amountKrw) => `${gems}個 · ${amountKrw}円`,
    gemsOrderName: (gems) => `ジェム${gems}個`,
    payButton: "決済する",

    chargeCoinsLabel: "コイン",
    chargeCoinPackageBtn: (coins, amountKrw) => `${coins}個 · ${amountKrw}円`,
    coinsOrderName: (coins) => `コイン${coins}個`,

    rouletteTitle: "ルーレット",
    rouletteDesc: "デイリークエストを全て受け取るとコインがもらえます。コイン1個でルーレットを回してジェムを獲得しましょう。",
    rouletteSpinButton: "コイン1個で回す",
    rouletteNotEnoughCoins: "コインが不足しています",
    rouletteResult: (gems) => `ジェム${gems}個を獲得!`,
    rouletteResultSkin: (skinName) => `スキン「${skinName}」を獲得!`,
    rouletteResultWeapon: (weaponName) => `武器「${weaponName}」を獲得!`,
    rouletteSkinLabel: "スキン",
    rouletteWeaponLabel: "ランダム武器",
    rouletteOddsGemsLabel: (gems) => `ジェム${gems}個`,
    rouletteQuickSpinLabel: "クイックスピン",
    rouletteOddsTitle: "当選確率",
    rouletteBalanceLabel: "所持コイン",

    earlyAccessTitle: "早期アクセス",
    earlyAccessDefaultTitle: (name) => `${name} 早期アクセス`,
    earlyAccessStatus: (name, amount) => `${name} · ${amount}円`,
    earlyAccessOrderName: (name) => `${name} 早期アクセス`,

    cashPriceWon: (amount) => `${amount}円`,
    cashPurchaseTitle: (name) => `${name}を購入`,
    cashPurchaseOrderName: (name) => `${name}を購入`,

    roundWin: "ラウンド勝利",
    roundLose: "ラウンド敗北",
    roundDraw: "引き分け",
    matchWin: "マッチ勝利!",
    matchDraw: "引き分け",
    endExpTotal: (exp) => `+${exp} EXP`,
    endExpBaseScore: (score) => `スコア ${score}`,
    endExpBaseAhead: "時間切れ · 優勢",
    endExpBaseBehind: "時間切れ · 劣勢",
    endExpBaseDraw: "時間切れ · 同点",
    endExpKills: (n) => `${n}キル`,
    endExpDeaths: (n) => `${n}デス`,
    endExpFloored: (min) => `最低 ${min} EXP は保証されます`,
    endExpForfeit: "途中退出 — EXP なし",
    endTagPerfect: "完勝",
    endTagShutout: "完敗",
    endTagClose: "接戦",
    endTagTimeout: "時間切れ",
    endLevelUpNote: (level, gems) => `レベルアップ! Lv.${level} · ジェム +${gems}`,
    endRankLine: (sign, delta, label) => `${sign}${delta} RP · ${label}`,
    endRankPoints: (now, need) => `${now} / ${need} RP`,
    endRankPointsMax: (now) => `${now} RP`,
    rankPerf_rank: (rank, rp) => `${rank} ${rp} RP`,
    rankPerf_score: (rp) => `ラウンド ${rp} RP`,
    rankPerf_kd: (rp) => `撃破/死亡 ${rp} RP`,
    endSaveFailed: "サーバーに保存できませんでした — 接続を確認し、このスコアを残すには再読み込みしないでください。",
    matchLose: "マッチ敗北",
    restartButton: "もう一度プレイ",
    endLobbyButton: "ロビーへ戻る",
    restartHint: "Enterキーでも再スタートします",

    serverUnreachable: "サーバーに接続できません。サーバーが起動しているか確認してください。",
    requestFailed: (status) => `リクエストに失敗しました (${status})`,
    paymentModuleUnavailable: "決済モジュールを読み込めませんでした。インターネット接続を確認してください。",

    chargeResultChecking: "決済を確認中…",
    chargeResultWait: "しばらくお待ちください。",
    chargeResultBackLink: "ゲームに戻る",
    chargeResultCancelled: "決済がキャンセルされました",
    chargeResultCancelledSub: "決済画面を閉じたかキャンセルしました。",
    chargeResultFailed: "決済の確認に失敗しました",
    chargeResultMissingInfo: "ログインセッションまたは決済情報が見つかりません。",
    chargeResultDone: "チャージ完了!",
    chargeResultGems: (gems) => `現在のジェム: 💎 ${gems}`,
    chargeResultCoins: (coins) => `現在のコイン: 🪙 ${coins}`,
    chargeResultEarlyAccessDone: "早期アクセスの購入が完了しました!",
    chargeResultBundleDone: "購入完了!",
    chargeResultBundleSub: "商品に含まれる武器・ジェム・コインがアカウントに付与されました。",
    chargeResultEarlyAccessSub: (name) => `${name}を正式リリース前にすぐ使えます。`,
    chargeResultApprovalFailed: "決済の承認に失敗しました",

    pollButton: "投票",
    pollTitle: "投票",
    pollQuestionPlaceholder: "質問を入力してください",
    pollOptionPlaceholder: "選択肢",
    pollCreateSubmit: "投票を作成",
    pollCreateComplete: "投票を作成しました。",
    pollNeedTwoOptions: "選択肢を2つ以上入力してください。",
    pollClosePoll: "締め切る",
    pollCloseComplete: "投票を締め切りました。",
    pollClosedBadge: "終了",
    pollTotalVotes: (n) => `合計${n}票`,
    pollEmpty: "まだ投票がありません。",
    pollVoteComplete: "投票しました。",
    pollCreateFormTitle: "新しい投票を作成",
    pollOpenBadge: "進行中",
    pollMyVoteBadge: "自分の選択",
    pollLeadingBadge: "最多",
    pollOptionVotes: (n) => `${n}票`,
    pollCreatedBy: (name) => `作成: ${name}`,

    leaderboardButton: "リーダーボード",
    trustButton: "信頼度",
    trustTitle: "信頼度",
    trustTeamMark: "50 団体戦",
    trustRankedMark: "70 ランク戦",
    trustNextPenaltyLabel: "次の途中離脱",
    trustNextRecoveryLabel: "次の完走",
    trustCleanStreakLabel: "連続完走",
    trustLeaveCountLabel: "途中離脱",
    trustStatusOk: (margin) => `ランク戦・団体戦に参加できます — 基準値まで ${margin} の余裕`,
    trustStatusRankedLocked: (need) => `ランク戦が制限中 — あと ${need} 上げれば参加できます`,
    trustStatusTeamLocked: (needTeam, needRanked) =>
      `ランク戦と団体戦が制限中 — 団体戦はあと ${needTeam}、ランク戦はあと ${needRanked}`,
    trustRule1: "ランク戦を途中で抜けると信頼度が下がります · 繰り返すほど 5 ずつ多く下がります",
    trustRule2: "マッチを最後までやると戻ります · 連続で 1 → 2 → 3（最大 3）",
    trustRule3: "70 以下でランク戦、50 以下では団体戦（2v2・3v3）もできません",
    trustRule4: "練習モードは信頼度に関係なくいつでも可能 · 完走すれば信頼度が戻ります",
    trustLockRanked: (trust, need) => `信頼度 ${trust} — あと ${need} 上げるとランク戦に参加できます`,
    trustTeamBlocked: (trust) => `信頼度 ${trust} — 団体戦は信頼度 51 以上で選べます`,
    trustGained: (amount) => `完走報酬として信頼度 +${amount}`,
    trustLostText: (amount, trust) => `途中離脱で信頼度 -${amount}（${trust}）`,
    dormancyLabel: "休眠防止ランク戦",
    dormancyTimeDays: (d, h) => `${d}日 ${h}時間`,
    dormancyTimeHours: (h, m) => `${h}時間 ${m}分`,
    dormancyRemainText: (left, time) => `あと${left}戦 · 月曜9時(KST)まで ${time}`,
    dormancyDoneText: (time) => `今週は達成 · 次の期限まで ${time}`,
    dormancyPenaltyText: (lost, done, need) =>
      `未達で毎日 -30点（これまで -${lost}）· ランク戦 ${done}/${need}戦で止まります`,
    leaderboardTitle: "リーダーボード",
    leaderboardTabLevel: "レベル",
    leaderboardTabRank: "ランク戦",
    leaderboardEmpty: "まだ順位がありません。",
    leaderboardMyRank: (rank, total) => `自分の順位: ${rank} / ${total}`,
    leaderboardMyRankUnranked: "まだ順位外です。",
    leaderboardLevelCol: (level) => `Lv.${level}`,
    leaderboardMe: "自分",

    weaponNames: {
      assaultRifle: "アサルトライフル", burstRifle: "バーストライフル", sniper: "スナイパー", rpg: "RPG",
      paintballGun: "ペイントボールガン", flamethrower: "火炎放射器", minigun: "ミニガン",
      handgun: "ハンドガン", spray: "スプレー", strongGun: "強力ガン",
      doubleHandgun: "ダブルハンドガン", fist: "拳", scythe: "大鎌", knife: "ナイフ",
      medkit: "メディキット", grenade: "手榴弾", warhorn: "ウォーホーン", c4: "C4", spring: "スプリング",
      shotgun: "ショットガン",
      bow: "弓",
    },
    skinNames: { ak47: "AK47", karambit: "カランビット" },
  },

  // "인도 표준어"(사용자 요청) — 인도 헌법이 정한 표준어인 힌디어(हिन्दी).
  hi: {
    logoutButton: "लॉग आउट",
    chargeButton: "चार्ज करें",
    shopButton: "हथियार दुकान",
    skinShopButton: "दुकान",
    patchNotesButton: "पैच नोट्स",
    rulesButton: "नियम",
    profileButton: "प्रोफ़ाइल",
    settingsButton: "सेटिंग्स",
    rankButton: "रैंक मैच",
    rouletteButton: "रूलेट",

    close: "बंद करें",
    loading: "लोड हो रहा है…",
    daysPrefix: (days, rest) => `${days} दिन ${rest}`,
    musicToggleTitle: "बैकग्राउंड म्यूज़िक ऑन/ऑफ़ करें",
    documentTitle: (versionLabel) => `DUELS — प्रोटोटाइप ${versionLabel}`,

    openingTagline: "1v1 · 2v2 · 3v3 गनफाइट",
    openingSoundButton: "🔊 आवाज़ चालू करें",

    authIntro:
      'खेलने के लिए लॉगिन ज़रूरी है। अगर आप पहली बार आए हैं, तो यूज़रनेम/पासवर्ड चुनें और "अकाउंट बनाएं" दबाएँ — आपकी प्रगति इस अकाउंट में सेव होगी।',
    authUsernameLabel: "यूज़रनेम",
    authPasswordLabel: "पासवर्ड",
    authLoginBtn: "लॉग इन करें",
    authSignupBtn: "अकाउंट बनाएं",
    authHint: "यूज़रनेम: अक्षर/अंक/अंडरस्कोर, 3–20 वर्ण। पासवर्ड: कम से कम 6 वर्ण।",
    authFillRequired: "कृपया यूज़रनेम और पासवर्ड दर्ज करें।",
    webglUnavailable: "इस ब्राउज़र में WebGL (3D ग्राफ़िक्स) उपलब्ध नहीं है, इसलिए गेम शुरू नहीं हो सकता।",
    webglUnavailableCta: "अपने ब्राउज़र में हार्डवेयर एक्सेलरेशन चालू करें, या नवीनतम Chrome/Edge/Firefox में फिर से खोलें।",

    pauseTitle: "सर्वर अस्थायी रूप से रोका गया है",
    pauseDefaultMessage: "एडमिन ने सर्वर को कुछ समय के लिए रोक दिया है। कृपया थोड़ी देर बाद फिर से कोशिश करें।",

    announcementTitle: "घोषणा",
    announcementCloseButton: "ठीक है",

    menuSub: "डिज़ाइन दस्तावेज़ पर आधारित प्रोटोटाइप · अभ्यास मोड (बॉट के विरुद्ध 1v1)",
    onlineCountLabel: "अभी प्रतीक्षा/मैच में:",
    onlineCountSuffix: " लोग",
    questsLabel: "दैनिक क्वेस्ट",
    questResetLabel: "दैनिक क्वेस्ट रीसेट होने में",
    weaponQuestsLabel: "हथियार क्वेस्ट (हर 2 दिन में 2 यादृच्छिक हथियार)",
    weaponQuestResetLabel: "हथियार क्वेस्ट रीसेट होने में",
    questLabelPlay3: "3 मैच खेलें",
    questLabelWin1: "1 मैच जीतें",
    questLabelHeadshot5: "5 हेडशॉट",
    questClaim: "प्राप्त करें",
    questComplete: "पूर्ण",
    questRewardBanner: "क्वेस्ट इनाम मिला!",
    weaponQuestRewardBanner: "हथियार क्वेस्ट इनाम मिला!",
    weaponQuestLabel: (weaponName, goal) => `${weaponName} ${goal} किल`,
    weaponQuestLabelDone: (weaponName) => `${weaponName} (पूर्ण)`,
    pvpFindButton: "रैंक मैच",
    waitTimerLabel: "खोज रहे हैं",
    waitTimerLabelLong: "अभी भी खोज रहे हैं",
    matchmakingWaited: (time) => `${time} प्रतीक्षा`,
    lobbyCta: "या लॉबी में जाने के लिए क्लिक करें",
    pvpPenaltyText: (countdown) => `छोड़ने का दंड — ${countdown} बाद फिर कोशिश कर सकते हैं`,

    healthBarLabel: "मैं",
    hudFps: "FPS",
    hudPing: "पिंग",
    weaponSelectHint: "स्लॉट बदलने के लिए 1/2/3 दबाएँ · वही कुंजी फिर दबाने पर स्लॉट का हथियार बदलता है",
    slotLabel: (n) => `स्लॉट ${n}`,
    lobbyHintEnter: "मैच शुरू करने के लिए Enter दबाएँ",
    lobbyHintWaiting: "प्रतिद्वंद्वी का इंतज़ार…",
    matchStart: "शुरू!",
    reloading: "रीलोड हो रहा है…",
    chargeStage: (now, max) => `चार्ज ${now}/${max}`,
    hitMarkerHead: (amount) => `हेडशॉट -${amount}`,
    hitMarkerBackstab: (amount) => `बैकस्टैब -${amount}`,
    hitMarkerBody: (amount) => `-${amount}`,

    mapLabels: { basic: "बेसिक मैप", sniper: "स्नाइपर मैप", neon: "नियॉन मैप" },
    difficultyLabels: { easy: "आसान", normal: "सामान्य", hard: "कठिन" },
    mapSettingPrefix: "मैप:",
    difficultySettingPrefix: "बॉट कठिनाई:",
    teamSizeSettingPrefix: "रैंक मैच टीम आकार:",

    hintLine1: (k) =>
      `<span class="key">${k.moveForward}</span><span class="key">${k.moveLeft}</span><span class="key">${k.moveBack}</span><span class="key">${k.moveRight}</span> चलें · <span class="key">${k.jump}</span> कूदें · <span class="key">${k.slide}</span> स्लाइड करें (कूदने पर रुक जाता है) · माउस से नज़र घुमाएँ`,
    hintLine2: (k) =>
      `<b><span class="key">${k.fire}</span> दबाकर रखें तो लगातार फायर</b> · <b><span class="key">${k.aim}</span> से निशाना लगाएँ (स्कोप)</b> · <span class="key">${k.reload}</span> रीलोड · <span class="key">${k.special}</span> विशेष क्रिया`,
    hintLine3: (k) =>
      `1/2/3 से स्लॉट बदलें · राउंड शुरू होने से पहले वही कुंजी फिर दबाने पर स्लॉट का हथियार बदलता है`,
    hintLine4: 'क्लिक करने पर पहले घूमने वाली लॉबी में जाएँगे · <b>Enter से बॉट अभ्यास मैच शुरू करें</b>',
    hintLine5: "हर राउंड 10 सेकंड के हथियार चयन के बाद शुरू होता है · Esc से कर्सर अनलॉक करें",
    hintLine6: "हथियार दुकान में जेम्स से हथियार खरीदें · दैनिक क्वेस्ट पूरी करने पर जेम्स मिलते हैं",
    hintLine7: '<b>सेटिंग्स</b> में नियंत्रण बदले जा सकते हैं',

    matchmakingSearching: "प्रतिद्वंद्वी खोजा जा रहा है",
    matchmakingClickToWait: "प्रतीक्षा जारी रखने के लिए क्लिक करें।",
    matchmakingFound: "प्रतिद्वंद्वी मिल गया!",
    matchmakingFoundSub: (name) => `आपका मैच ${name} से हुआ — अभी प्रवेश करने के लिए कहीं भी क्लिक करें।`,
    matchEnterButton: "प्रवेश के लिए क्लिक करें",
    matchmakingUnavailable: "मैचमेकिंग सर्वर से जुड़ नहीं सके",
    matchServerUnreachable: "मैच सर्वर से जुड़ नहीं सके।",
    opponentBanner: (name) => `प्रतिद्वंद्वी: ${name}`,
    opponentLeft: "प्रतिद्वंद्वी ने मैच छोड़ दिया",

    shopTitle: "हथियार दुकान",
    shopOwned: "पास में है",
    shopNotEnoughGems: "जेम्स कम हैं",
    shopPurchaseComplete: (name) => `${name} खरीदा गया`,
    shopPreviewHint: "किसी हथियार पर कर्सर ले जाकर उसका रूप देखें",
    shopUnlockMotion: "अनलॉक!",
    shopPreviewZoom: "बड़ा देखें",
    shopPreviewZoomOut: "छोटा देखें",
    shopPreviewZoomHint: "बंद करने के लिए बैकग्राउंड पर क्लिक करें या Esc दबाएँ",

    shopScreenTitle: "दुकान",
    // ── बंडल (एडमिन द्वारा बनाए गए उत्पाद) ──────────────────────────────
    bundleTitle: "बंडल",
    bundleLoading: "बंडल लोड हो रहे हैं…",
    bundleBuyGems: "खरीदें",
    bundleBuyCash: "खरीदें",
    bundlePriceCash: (won) => `₩${won}`,
    bundleSoldOut: "खरीदा गया",
    bundleRemaining: (left, limit) => `${limit} में से ${left} शेष`,
    bundleUnlimited: "खरीद की कोई सीमा नहीं",
    bundleOnceOnly: "प्रति खाता एक बार",
    bundleEndsAt: (when) => `${when} तक`,
    bundleContentsWeapons: "हथियार",
    bundlePurchaseComplete: (name) => `${name} खरीदा गया`,
    bundleSubstituteNote: (count) => `आपके पास पहले से ${count} के बदले:`,
    bundlePurchaseCompleteSubstitute: (name, count, gems) =>
      `${name} खरीदा गया — पहले से मौजूद ${count} हथियार के बदले ${gems} जेम्स मिले`,
    bundleBuying: "खरीद रहे हैं…",
    skinEquipped: "लगा हुआ है",
    skinEquip: "लगाएं",
    skinEquippedStatus: (name) => `${name} लगाया गया`,
    skinUnequippedStatus: (name) => `${name} हटाया गया`,
    skinPurchaseComplete: (name) => `${name} खरीदा गया`,
    skinShopPreviewHint: "किसी स्किन पर कर्सर ले जाकर उसका रूप देखें",

    patchNotesTitle: "पैच नोट्स",
    patchNotesLoadFailed: "पैच नोट्स लोड नहीं हो सके।",
    patchNotesLatest: "नवीनतम",

    rulesTitle: "नियम",
    rulesBody: `<ol>
      <li><b>हैक प्रतिबंधित</b> — आइटम डुप्लिकेशन के साथ-साथ एमहैक, फ्लाई हैक, वॉल हैक जैसे किसी भी हैक की अनुमति नहीं है। पकड़े जाने पर: पहली बार खाता 30 दिनों के लिए, दूसरी बार 3 महीनों के लिए, तीसरी बार 1 साल के लिए निलंबित किया जा सकता है, और चौथी बार स्थायी रूप से बैन किया जा सकता है। (यदि गलती से हैकर समझकर खाता निलंबित या बैन कर दिया गया हो, तो पता चलते ही तुरंत हटा दिया जाएगा और मुआवज़े के रूप में कॉइन या जेम्स दिए जाएंगे।)</li>
      <li><b>खाता खरीद-बिक्री प्रतिबंधित</b> — असली पैसों से ऑनलाइन खाता खरीदना या बेचना अनुमति नहीं है। खाता खरीदते या बेचते पकड़े जाने पर तुरंत 3 महीने के लिए निलंबन होगा, और दोबारा पकड़े जाने पर स्थायी बैन हो सकता है।</li>
      <li><b>गाली-गलौज/अपमान प्रतिबंधित</b> — गेम में गाली देने या प्रतिद्वंद्वी का अपमान करने पर पहली बार 5 मिनट, दूसरी बार 30 मिनट, और तीसरी बार से 1 घंटे के लिए निलंबन होगा।</li>
      <li><b>हैकिंग प्रतिबंधित</b> — अगर आपने इस गेम को हैक किया, तो पकड़े जाते ही सिस्टम द्वारा तुरंत स्थायी रूप से बैन कर दिया जाएगा, इसलिए कोशिश भी मत कीजिए! (स्थायी बैन के कारण खोई हुई गेम प्रगति या गेम में खर्च किए गए पैसे के लिए यह गेम ज़िम्मेदार नहीं है — यह पूरी तरह आपकी अपनी ज़िम्मेदारी है।)</li>
      <li><b>संगीत के उपयोग के बारे में</b> — इस गेम के संगीत का उपयोग करके अपने प्रचार वीडियो या शॉर्ट्स बनाना ठीक है, लेकिन इस संगीत से कमाई करना अनुमति नहीं है। (डेवलपर की अनुमति से कमाई की जा सकती है — ऐसी स्थिति में उस वीडियो/शॉर्ट्स की कमाई का 30% डेवलपर को मिलेगा।)</li>
    </ol>`,

    profileTitle: "प्रोफ़ाइल",
    profileStatMaxRank: "सर्वोच्च रैंक",
    profileStatCurrentRank: "वर्तमान रैंक",
    profileStatLevel: "लेवल",
    profileStatTotalKills: "कुल किल",
    profileStatMaxKills: "1 मैच में सबसे ज़्यादा किल",
    profileStatDeaths: "मृत्यु संख्या",

    settingsTitle: "सेटिंग्स",
    settingsDesc: "जो सुविधा बदलनी है उसके बटन को दबाएँ, फिर जो कुंजी या माउस बटन इस्तेमाल करना है उसे दबाएँ। रद्द करने के लिए Esc दबाएँ।",
    settingsKeysLabel: "नियंत्रण",
    keybindGroupMove: "चाल",
    keybindGroupCombat: "युद्ध",
    keybindGroupOther: "अन्य",
    keybindResetButton: "डिफ़ॉल्ट पर रीसेट करें",
    keybindResetDone: "डिफ़ॉल्ट पर रीसेट हो गया।",
    keybindListening: "इनपुट की प्रतीक्षा…",
    keybindUnknownAction: "अज्ञात क्रिया।",
    keybindReserved: "यह कुंजी पहले से किसी और सुविधा द्वारा आरक्षित है।",
    keybindMouseNotAllowed: "यह क्रिया माउस बटन पर सेट नहीं की जा सकती।",
    keybindConflict: (label) => `यह कुंजी पहले से "${label}" के लिए इस्तेमाल हो रही है।`,
    keybindUnset: "सेट नहीं है",
    keybindMouseLeft: "लेफ्ट क्लिक",
    keybindMouseMiddle: "मिडिल क्लिक",
    keybindMouseRight: "राइट क्लिक",
    keybindMouseN: (n) => `माउस${n}`,
    keybindShift: "Shift",
    keybindCtrl: "Ctrl",
    keybindAlt: "Alt",
    keybindActions: {
      moveForward: { label: "आगे बढ़ें", desc: "किरदार को आगे की ओर चलाता है।" },
      moveLeft: { label: "बाएँ बढ़ें", desc: "किरदार को बाईं ओर चलाता है।" },
      moveBack: { label: "पीछे बढ़ें", desc: "किरदार को पीछे की ओर चलाता है।" },
      moveRight: { label: "दाएँ बढ़ें", desc: "किरदार को दाईं ओर चलाता है।" },
      jump: { label: "कूदना", desc: "अपनी जगह पर ऊपर कूदता है।" },
      slide: { label: "स्लाइड", desc: "चलते समय दबाने पर नीची मुद्रा में फिसलता है। कूदने पर रुक जाता है।" },
      fire: { label: "फायर", desc: "दबाए रखने पर हथियार लगातार फायर करता है।" },
      aim: { label: "निशाना (स्कोप)", desc: "दबाए रखने पर निशाना लगाता है। केवल स्कोप वाले हथियारों का नज़ारा संकरा होता है।" },
      reload: { label: "रीलोड", desc: "मौजूदा हथियार को रीलोड करता है।" },
      special: { label: "विशेष क्रिया", desc: "हर हथियार की विशेष क्रिया इस्तेमाल करता है (दरांती की डैश, मेडकिट की सटीक हीलिंग आदि)।" },
    },

    rankTitle: "रैंक मैच",
    rankMaxTier: (rp) => `${rp} RP (सर्वोच्च रैंक)`,
    rankNextHint: (rp) => `अगले टियर तक ${rp} RP`,
    rankTopTierHint: "आप सर्वोच्च रैंक पर पहुँच गए हैं",
    rankProCutoffHint: (cutoff, position) =>
      `प्रो केवल शीर्ष ${cutoff} तक — आप ${position}वें स्थान पर हैं`,
    rankLadderHint: "किसी रैंक पर होवर करके झलक देखें · अपनी रैंक पर क्लिक करके उसे टिकाए रखें",
    rankMotionTitle_tierUp: "टियर अप",
    rankMotionTitle_rankUp: "रैंक अप",
    rankMotionTitle_tierDown: "टियर डाउन",
    rankMotionTitle_rankDown: "डिमोशन",
    rankMotionTitle_seasonReset: "सीज़न समाप्त",
    rankMotionHint: "बंद करने के लिए कहीं भी क्लिक करें",
    endCasualAiLine: "AI के साथ सामान्य मैच · रैंक पॉइंट अपरिवर्तित",
    matchmakingCasualAi: "AI के साथ सामान्य मैच",
    matchmakingCasualAiSub: "रैंक पॉइंट नहीं बदलते",
    matchmakingAiStarting: "कोई प्रतिद्वंद्वी नहीं मिला — AI के साथ सामान्य मैच शुरू",
    matchmakingBotRanked: "बॉट के साथ रैंक मैच (एडमिन)",
    matchmakingBotRankLabel: "बॉट की रैंक",
    matchmakingBotRankedSub: "केवल एडमिन परीक्षण — रैंक पॉइंट वास्तव में बदलते हैं",
    rankNames: {
      브론즈: "ब्रॉन्ज़", 실버: "सिल्वर", 골드: "गोल्ड", 루비: "रूबी", 에메랄드: "एमराल्ड",
      다이아: "डायमंड", 신화: "मिथिकल", 마스터: "मास्टर", 듀얼: "ड्यूल", 프로: "प्रो",
    },
    seasonUpcomingLabel: (n) => `सीज़न ${n} शुरू होने में`,
    seasonEndingLabel: (n) => `सीज़न ${n} समाप्त होने में`,

    chargeTitle: "जेम्स चार्ज करें",
    chargeUnavailable: "पेमेंट सुविधा अभी तैयार नहीं है। बाद में फिर कोशिश करें।",
    creatingOrder: "ऑर्डर बनाया जा रहा है…",
    chargePackageBtn: (gems, amountKrw) => `${gems} · ₩${amountKrw}`,
    gemsOrderName: (gems) => `${gems} जेम्स`,
    payButton: "भुगतान करें",

    chargeCoinsLabel: "सिक्के",
    chargeCoinPackageBtn: (coins, amountKrw) => `${coins} · ₩${amountKrw}`,
    coinsOrderName: (coins) => `${coins} सिक्के`,

    rouletteTitle: "रूलेट",
    rouletteDesc: "सभी दैनिक क्वेस्ट पूरी करने पर मिलने वाले 1 सिक्के से रूलेट घुमाएँ और जेम्स पाएँ।",
    rouletteSpinButton: "1 सिक्के से घुमाएँ",
    rouletteNotEnoughCoins: "सिक्के कम हैं",
    rouletteResult: (gems) => `${gems} जेम्स मिले!`,
    rouletteResultSkin: (skinName) => `"${skinName}" स्किन मिली!`,
    rouletteResultWeapon: (weaponName) => `"${weaponName}" हथियार मिला!`,
    rouletteSkinLabel: "स्किन",
    rouletteWeaponLabel: "रैंडम हथियार",
    rouletteOddsGemsLabel: (gems) => `${gems} जेम्स`,
    rouletteQuickSpinLabel: "तेज़ स्पिन",
    rouletteOddsTitle: "संभावना",
    rouletteBalanceLabel: "आपके कॉइन",

    earlyAccessTitle: "अर्ली एक्सेस",
    earlyAccessDefaultTitle: (name) => `${name} अर्ली एक्सेस`,
    earlyAccessStatus: (name, amount) => `${name} · ₩${amount}`,
    earlyAccessOrderName: (name) => `${name} अर्ली एक्सेस`,

    cashPriceWon: (amount) => `₩${amount}`,
    cashPurchaseTitle: (name) => `${name} खरीदें`,
    cashPurchaseOrderName: (name) => `${name} खरीदें`,

    roundWin: "राउंड जीता",
    roundLose: "राउंड हारा",
    roundDraw: "बराबरी",
    matchWin: "मैच जीता!",
    matchDraw: "ड्रॉ",
    endExpTotal: (exp) => `+${exp} EXP`,
    endExpBaseScore: (score) => `स्कोर ${score}`,
    endExpBaseAhead: "समय समाप्त · आगे",
    endExpBaseBehind: "समय समाप्त · पीछे",
    endExpBaseDraw: "समय समाप्त · बराबर",
    endExpKills: (n) => `${n} किल`,
    endExpDeaths: (n) => `${n} मौत`,
    endExpFloored: (min) => `कम से कम ${min} EXP की गारंटी है`,
    endExpForfeit: "मैच छोड़ा — कोई EXP नहीं",
    endTagPerfect: "पूर्ण जीत",
    endTagShutout: "पूर्ण हार",
    endTagClose: "कड़ा मुकाबला",
    endTagTimeout: "समय समाप्त",
    endLevelUpNote: (level, gems) => `लेवल अप! Lv.${level} · +${gems} रत्न`,
    endRankLine: (sign, delta, label) => `${sign}${delta} RP · ${label}`,
    endRankPoints: (now, need) => `${now} / ${need} RP`,
    endRankPointsMax: (now) => `${now} RP`,
    rankPerf_rank: (rank, rp) => `${rank} ${rp} RP`,
    rankPerf_score: (rp) => `राउंड ${rp} RP`,
    rankPerf_kd: (rp) => `K/D ${rp} RP`,
    endSaveFailed: "सर्वर पर सहेजा नहीं जा सका — अपना कनेक्शन जाँचें, और ये अंक बनाए रखने के लिए पेज रीफ़्रेश न करें।",
    matchLose: "मैच हारा",
    restartButton: "फिर से खेलें",
    endLobbyButton: "लॉबी में वापस",
    restartHint: "Enter दबाने पर भी फिर से शुरू होगा",

    serverUnreachable: "सर्वर से जुड़ नहीं सके। जांचें कि सर्वर चल रहा है या नहीं।",
    requestFailed: (status) => `रिक्वेस्ट विफल हुई (${status})`,
    paymentModuleUnavailable: "पेमेंट मॉड्यूल लोड नहीं हो सका। अपना इंटरनेट कनेक्शन जांचें।",

    chargeResultChecking: "भुगतान की पुष्टि हो रही है…",
    chargeResultWait: "कृपया थोड़ी देर प्रतीक्षा करें।",
    chargeResultBackLink: "गेम पर वापस जाएँ",
    chargeResultCancelled: "भुगतान रद्द हुआ",
    chargeResultCancelledSub: "आपने पेमेंट स्क्रीन बंद कर दी या रद्द कर दी।",
    chargeResultFailed: "भुगतान की पुष्टि नहीं हो सकी",
    chargeResultMissingInfo: "लॉगिन सेशन या भुगतान जानकारी नहीं मिली।",
    chargeResultDone: "चार्ज पूरा हुआ!",
    chargeResultGems: (gems) => `वर्तमान जेम्स: 💎 ${gems}`,
    chargeResultCoins: (coins) => `वर्तमान सिक्के: 🪙 ${coins}`,
    chargeResultEarlyAccessDone: "अर्ली एक्सेस खरीद पूरी हुई!",
    chargeResultBundleDone: "खरीद पूरी हुई!",
    chargeResultBundleSub: "बंडल के हथियार, जेम्स और सिक्के आपके खाते में जोड़ दिए गए।",
    chargeResultEarlyAccessSub: (name) => `आप ${name} को आधिकारिक रिलीज़ से पहले ही इस्तेमाल कर सकते हैं।`,
    chargeResultApprovalFailed: "भुगतान की मंज़ूरी नहीं मिल सकी",

    pollButton: "वोट",
    pollTitle: "वोट",
    pollQuestionPlaceholder: "सवाल दर्ज करें",
    pollOptionPlaceholder: "विकल्प",
    pollCreateSubmit: "वोटिंग बनाएं",
    pollCreateComplete: "वोटिंग बन गई।",
    pollNeedTwoOptions: "कम से कम 2 विकल्प दर्ज करें।",
    pollClosePoll: "बंद करें",
    pollCloseComplete: "वोटिंग बंद हो गई।",
    pollClosedBadge: "बंद",
    pollTotalVotes: (n) => `कुल ${n} वोट`,
    pollEmpty: "अभी तक कोई वोटिंग नहीं है।",
    pollVoteComplete: "वोट दर्ज हुआ।",
    pollCreateFormTitle: "नया पोल बनाएँ",
    pollOpenBadge: "चालू",
    pollMyVoteBadge: "आपकी पसंद",
    pollLeadingBadge: "सर्वाधिक",
    pollOptionVotes: (n) => `${n} वोट`,
    pollCreatedBy: (name) => `${name} द्वारा`,

    leaderboardButton: "लीडरबोर्ड",
    trustButton: "विश्वसनीयता",
    trustTitle: "विश्वसनीयता",
    trustTeamMark: "50 टीम",
    trustRankedMark: "70 रैंक",
    trustNextPenaltyLabel: "अगला बीच में छोड़ना",
    trustNextRecoveryLabel: "अगला पूरा मैच",
    trustCleanStreakLabel: "लगातार पूरे मैच",
    trustLeaveCountLabel: "बीच में छोड़े",
    trustStatusOk: (margin) => `रैंक और टीम मोड खुले हैं — सीमा से ${margin} ऊपर`,
    trustStatusRankedLocked: (need) => `रैंक मैच बंद है — ${need} और बढ़ाएँ`,
    trustStatusTeamLocked: (needTeam, needRanked) =>
      `रैंक और टीम मोड बंद हैं — टीम के लिए +${needTeam}, रैंक के लिए +${needRanked}`,
    trustRule1: "रैंक मैच बीच में छोड़ने पर विश्वसनीयता घटती है · हर बार 5 और",
    trustRule2: "मैच पूरा करने पर वापस आती है · लगातार 1 → 2 → 3 (अधिकतम 3)",
    trustRule3: "70 या कम पर रैंक, 50 या कम पर टीम मोड (2v2/3v3) भी बंद",
    trustRule4: "प्रैक्टिस मोड हमेशा खुला है · उसे पूरा करने पर भी विश्वसनीयता लौटती है",
    trustLockRanked: (trust, need) => `विश्वसनीयता ${trust} — रैंक के लिए ${need} और चाहिए`,
    trustTeamBlocked: (trust) => `विश्वसनीयता ${trust} — टीम मोड के लिए 51 या अधिक चाहिए`,
    trustGained: (amount) => `मैच पूरा: विश्वसनीयता +${amount}`,
    trustLostText: (amount, trust) => `बीच में छोड़ा: विश्वसनीयता -${amount} (${trust})`,
    dormancyLabel: "निष्क्रियता-रोधी रैंक मैच",
    dormancyTimeDays: (d, h) => `${d} दिन ${h} घंटे`,
    dormancyTimeHours: (h, m) => `${h} घंटे ${m} मिनट`,
    dormancyRemainText: (left, time) => `${left} और · सोमवार 9 बजे (KST) तक ${time}`,
    dormancyDoneText: (time) => `इस हफ़्ते पूरा · अगली समय-सीमा तक ${time}`,
    dormancyPenaltyText: (lost, done, need) =>
      `अपूर्ण: रोज़ -30 (अब तक -${lost}) · ${done}/${need} रैंक मैच पूरे करने पर रुकेगा`,
    leaderboardTitle: "लीडरबोर्ड",
    leaderboardTabLevel: "लेवल",
    leaderboardTabRank: "रैंक मैच",
    leaderboardEmpty: "अभी तक कोई रैंकिंग नहीं है।",
    leaderboardMyRank: (rank, total) => `आपकी रैंक: ${rank} / ${total}`,
    leaderboardMyRankUnranked: "आप अभी रैंक में नहीं हैं।",
    leaderboardLevelCol: (level) => `Lv.${level}`,
    leaderboardMe: "आप",

    weaponNames: {
      assaultRifle: "असॉल्ट राइफल", burstRifle: "बर्स्ट राइफल", sniper: "स्नाइपर", rpg: "RPG",
      paintballGun: "पेंटबॉल गन", flamethrower: "फ्लेमथ्रोअर", minigun: "मिनिगन",
      handgun: "हैंडगन", spray: "स्प्रे", strongGun: "स्ट्रॉन्ग गन",
      doubleHandgun: "डबल हैंडगन", fist: "मुट्ठी", scythe: "दरांती", knife: "चाकू",
      medkit: "मेडकिट", grenade: "ग्रेनेड", warhorn: "वॉरहॉर्न", c4: "C4", spring: "स्प्रिंग",
      shotgun: "शॉटगन",
      bow: "धनुष",
    },
    skinNames: { ak47: "AK47", karambit: "करम्बित" },
  },
};

function loadLanguage() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === "en" || saved === "ko" || saved === "ru" || saved === "ja" || saved === "hi") return saved;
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
  for (const id of ["logoutButton", "chargeButton", "shopButton", "skinShopButton", "patchNotesButton", "rulesButton", "profileButton", "settingsButton", "rankButton", "pollButton", "leaderboardButton"]) {
    document.getElementById(id)?.classList.toggle("enLabel", isWideLabel);
  }
}

// 무기 이름 앞뒤로 붙는 조사·꾸밈말처럼 순수 JS 로직으로만 다시 그릴 수 있는 부분
// (퀘스트 진행도, 랭크 표시, 맵/난이도 라벨, 조작 안내 문구)은 이 이벤트를 듣는 쪽
// (main.js/ui.js)이 각자 맡은 함수를 다시 불러 갱신한다.
export function setLanguage(lang) {
  if (lang !== "ko" && lang !== "en" && lang !== "ru" && lang !== "ja" && lang !== "hi") return;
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
