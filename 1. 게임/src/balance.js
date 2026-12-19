// 관리자 밸런스 패치 — 0. 설계/5. 아이템/총기류/0. 무기 개요.md "관리자 밸런스 패치".
//
// 사용자 요청: "관리자 페이지에서 wkjwjn 계정이 밸런스 패치 할수 있게. 각 총별로 재장전 대기 시간, 발의 수, 범위, 데미지(얼굴 및
// 몸통), 1발당의 딜레이 등등 ... 전후에 있는 총 밸런스 패치내용은 패치노트 탭에서 밸런스라고 따로 안에 있음. 버프면 총 미리보기에
// 초록색 위 화살표, 너프면 빨간색 아래 화살표가 뜨게, 둘다 받았다면 조정이라고 회색에 - 사인".
//
// 이 파일은 아무것도 가져오지 않는다(config.js가 켜질 때 이 파일의 applyOverrides로 무기 값을 덮어쓰므로, 여기서 config.js를
// 가져오면 서로를 기다리게 된다). 무기 표가 필요한 함수는 부르는 쪽이 넘겨 준다.
//
//   applyOverrides(weapons, overrides)  서버가 준 값(무기 → { "칸 경로": 값 })을 무기 표 위에 덮어쓴다. 칸 경로는 점으로 잇는다 —
//                                       "bodyDamage", "damageFalloff.bodyNear", "chargeStages.2.body"(배열은 칸 번호).
//                                       3. 서버/balance.py가 같은 규칙으로 기록한다.
//   STAT_FIELDS · statInfo(path)        칸마다 이름(5개 언어) · 좋아지는 방향(dir: +1 클수록 좋다, -1 작을수록 좋다, 0 어느 쪽도
//                                       아니다) · 단위. 관리자 페이지(한국어)와 패치 노트(5개 언어)가 같은 표를 본다.
//   verdictOf(changes)                  바뀐 칸 목록 → "buff" | "nerf" | "adjust" — 좋아진 것만 있으면 버프, 나빠진 것만 있으면
//                                       너프, 둘 다(또는 방향이 없는 칸만) 있으면 조정.
//   recentVerdicts(patches, now)        최근 VERDICT_DAYS일 안에 바뀐 무기마다 판정 — 상점 카드 · 미리보기의 화살표.
//   balanceState · setBalanceState      지금 받아 둔 패치 기록(최신이 앞)과 번호(rev).
//   fetchBalance()                      /api/balance에서 새로 받는다(게임 · 관리자 페이지 공용).

// 상점의 화살표가 보이는 기간(설계 결정) — 패치 뒤 7일. 그 뒤에는 "요즘 바뀐 무기"가 아니다.
export const VERDICT_DAYS = 7;
const DAY_MS = 24 * 60 * 60 * 1000;

// 칸 이름은 [한국어, 영어, 러시아어, 일본어, 힌디어] 차례다(language.js의 언어 순서와 같다).
const LANGS = ["ko", "en", "ru", "ja", "hi"];
// unit "s" — 초. 패치 노트가 언어마다 "초" · "s" · " с" · "秒"를 붙인다.
export const STAT_FIELDS = {
  bodyDamage: { dir: 1, names: ["몸통 데미지", "Body damage", "Урон по телу", "胴体ダメージ", "शरीर डैमेज"] },
  headDamage: { dir: 1, names: ["얼굴 데미지", "Head damage", "Урон в голову", "頭部ダメージ", "सिर डैमेज"] },
  fireDelay: { dir: -1, unit: "s", names: ["1발당 딜레이", "Delay per shot", "Задержка между выстрелами", "1発ごとの間隔", "प्रति शॉट देरी"] },
  reloadTime: { dir: -1, unit: "s", names: ["재장전 시간", "Reload time", "Время перезарядки", "リロード時間", "रीलोड समय"] },
  reloadChunk: { dir: 1, names: ["탄창(발 수)", "Magazine size", "Ёмкость магазина", "装弾数", "मैगज़ीन क्षमता"] },
  maxAmmo: { dir: 1, names: ["총 탄약(개수)", "Total ammo", "Всего боеприпасов", "総弾数", "कुल गोला-बारूद"] },
  range: { dir: 1, names: ["범위", "Range", "Дальность", "射程", "रेंज"] },
  zoomFov: { dir: 0, names: ["조준 시야각", "Aim FOV", "Угол обзора в прицеле", "エイム時の視野角", "निशाना FOV"] },
  burstCount: { dir: 1, names: ["점사 발 수", "Shots per burst", "Выстрелов в очереди", "バースト弾数", "प्रति बर्स्ट शॉट"] },
  burstFireDelay: { dir: -1, unit: "s", names: ["점사 간격", "Burst interval", "Интервал в очереди", "バースト間隔", "बर्स्ट अंतराल"] },
  pelletsPerShot: { dir: 1, names: ["한 번에 나가는 발 수", "Pellets per shot", "Дробин за выстрел", "1回の発射弾数", "प्रति शॉट छर्रे"] },
  "chargeStages.*.time": { dir: -1, unit: "s", names: ["충전 {n}단계 시간", "Charge stage {n} time", "Время заряда, этап {n}", "チャージ{n}段階の時間", "चार्ज चरण {n} समय"] },
  "chargeStages.*.body": { dir: 1, names: ["충전 {n}단계 몸통 데미지", "Charge stage {n} body damage", "Урон по телу, этап {n}", "チャージ{n}段階 胴体ダメージ", "चार्ज चरण {n} शरीर डैमेज"] },
  "chargeStages.*.head": { dir: 1, names: ["충전 {n}단계 얼굴 데미지", "Charge stage {n} head damage", "Урон в голову, этап {n}", "チャージ{n}段階 頭部ダメージ", "चार्ज चरण {n} सिर डैमेज"] },
  damage: { dir: 1, names: ["데미지", "Damage", "Урон", "ダメージ", "डैमेज"] },
  explosionDamage: { dir: 1, names: ["폭발 데미지", "Blast damage", "Урон от взрыва", "爆発ダメージ", "विस्फोट डैमेज"] },
  explosionRadius: { dir: 1, names: ["폭발 반경", "Blast radius", "Радиус взрыва", "爆発半径", "विस्फोट त्रिज्या"] },
  splashFullRadius: { dir: 1, names: ["최대 피해 반경", "Full-damage radius", "Радиус полного урона", "最大ダメージ半径", "पूर्ण डैमेज त्रिज्या"] },
  splashEdgeRatio: { dir: 1, names: ["가장자리 피해 비율", "Edge damage ratio", "Доля урона на краю", "端のダメージ割合", "किनारे का डैमेज अनुपात"] },
  "damageFalloff.bodyNear": { dir: 1, names: ["근거리 몸통 데미지", "Close-range body damage", "Урон по телу вблизи", "近距離 胴体ダメージ", "पास से शरीर डैमेज"] },
  "damageFalloff.bodyFar": { dir: 1, names: ["원거리 몸통 데미지", "Long-range body damage", "Урон по телу издалека", "遠距離 胴体ダメージ", "दूर से शरीर डैमेज"] },
  "damageFalloff.headNear": { dir: 1, names: ["근거리 얼굴 데미지", "Close-range head damage", "Урон в голову вблизи", "近距離 頭部ダメージ", "पास से सिर डैमेज"] },
  "damageFalloff.headFar": { dir: 1, names: ["원거리 얼굴 데미지", "Long-range head damage", "Урон в голову издалека", "遠距離 頭部ダメージ", "दूर से सिर डैमेज"] },
  "damageFalloff.nearDist": { dir: 1, names: ["근거리 기준 거리", "Close-range distance", "Дистанция «вблизи»", "近距離の基準距離", "पास की दूरी"] },
  "damageFalloff.farDist": { dir: 1, names: ["원거리 기준 거리", "Long-range distance", "Дистанция «издалека»", "遠距離の基準距離", "दूर की दूरी"] },
  backstabDamage: { dir: 1, names: ["백스탭 데미지", "Backstab damage", "Урон в спину", "バックスタブダメージ", "बैकस्टैब डैमेज"] },
  meleeAngle: { dir: 1, names: ["공격 각도", "Swing angle", "Угол удара", "攻撃角度", "वार का कोण"] },
  moveSpeedBonus: { dir: 1, names: ["이동속도 보너스", "Move speed bonus", "Бонус к скорости", "移動速度ボーナス", "गति बोनस"] },
  "special.dashStrength": { dir: 1, names: ["대쉬 세기", "Dash strength", "Сила рывка", "ダッシュの強さ", "डैश शक्ति"] },
  "special.cooldown": { dir: -1, unit: "s", names: ["대쉬 대기 시간", "Dash cooldown", "Перезарядка рывка", "ダッシュの待ち時間", "डैश कूलडाउन"] },
  quickHeal: { dir: 1, names: ["빠른 치유량", "Quick heal", "Быстрое лечение", "クイック回復量", "त्वरित हील"] },
  carefulHeal: { dir: 1, names: ["붕대 치유량", "Bandage heal", "Лечение бинтом", "包帯の回復量", "पट्टी हील"] },
  carefulHealTime: { dir: -1, unit: "s", names: ["붕대 감는 시간", "Bandage time", "Время перевязки", "包帯を巻く時間", "पट्टी का समय"] },
  throwSpeed: { dir: 1, names: ["던지는 속도", "Throw speed", "Скорость броска", "投げる速さ", "फेंकने की गति"] },
  // 수류탄이 날아가며 받는 중력(몸의 중력에 곱한다) — 작을수록 멀리 날아간다.
  gravityScale: { dir: -1, names: ["낙하 중력", "Fall gravity", "Гравитация полёта", "落下の重力", "गिरने का गुरुत्व"] },
  fuseTime: { dir: 0, unit: "s", names: ["터지기까지 시간", "Fuse time", "Время до взрыва", "爆発までの時間", "फ्यूज़ समय"] },
  bounce: { dir: 0, names: ["튕김", "Bounce", "Отскок", "跳ね返り", "उछाल"] },
  "speedBoost.amount": { dir: 1, names: ["속도 증가량", "Speed boost", "Прибавка скорости", "速度上昇量", "गति बढ़त"] },
  "speedBoost.duration": { dir: 1, unit: "s", names: ["속도 증가 시간", "Speed boost duration", "Длительность ускорения", "速度上昇の時間", "गति बढ़त अवधि"] },
  launchSelf: { dir: 1, names: ["점프 세기", "Jump strength", "Сила прыжка", "ジャンプの強さ", "कूद शक्ति"] },
  hoverDuration: { dir: 1, unit: "s", names: ["허공에 떠 있는 시간", "Hover time", "Время зависания", "滞空時間", "हवा में रुकने का समय"] },
  triggerRadius: { dir: 1, names: ["밟힘 반경", "Trigger radius", "Радиус срабатывания", "起爆半径", "ट्रिगर त्रिज्या"] },
  armTime: { dir: -1, unit: "s", names: ["작동까지 시간", "Arming time", "Время взведения", "作動までの時間", "सक्रिय होने का समय"] },
  // 바늘(0. 설계/5. 아이템/총기류/3. 3번 슬롯 (유틸리티).md "바늘") — 튀어나와 있는 시간 · 사라져 있는 시간 · 찔리는 넓이 · 설치 거리.
  upTime: { dir: 1, unit: "s", names: ["튀어나와 있는 시간", "Spikes-up time", "Время выдвижения", "出ている時間", "बाहर रहने का समय"] },
  downTime: { dir: -1, unit: "s", names: ["사라져 있는 시간", "Spikes-down time", "Время скрытия", "引っ込んでいる時間", "छिपे रहने का समय"] },
  hitRadius: { dir: 1, names: ["찔리는 넓이", "Stab radius", "Радиус укола", "刺さる範囲", "चुभने का दायरा"] },
  placeRange: { dir: 1, names: ["설치 거리", "Placement range", "Дальность установки", "設置距離", "लगाने की दूरी"] },
  rootSeconds: { dir: 1, unit: "s", names: ["묶는 시간", "Root time", "Время обездвиживания", "拘束時間", "बांधने का समय"] },
  bindRange: { dir: 1, names: ["묶이는 범위", "Catch range", "Дальность захвата", "拘束できる範囲", "पकड़ की रेंज"] },
  loopReach: { dir: 1, names: ["올가미가 걸리는 넓이", "Lasso catch width", "Ширина петли", "投げ縄の当たり幅", "फंदे की चौड़ाई"] },
  ropeSpeed: { dir: 1, names: ["올가미가 뻗는 속도", "Lasso speed", "Скорость лассо", "投げ縄の速さ", "फंदे की गति"] },
  flameRadius: { dir: 1, names: ["불길 반경", "Flame radius", "Радиус пламени", "炎の半径", "लौ त्रिज्या"] },
  regenAmount: { dir: 1, names: ["연료 회복량", "Fuel regen", "Восстановление топлива", "燃料の回復量", "ईंधन रीजन"] },
  regenInterval: { dir: -1, unit: "s", names: ["연료 회복 간격", "Fuel regen interval", "Интервал восстановления", "燃料の回復間隔", "ईंधन रीजन अंतराल"] },
  knockback: { dir: 1, names: ["밀어내는 힘", "Knockback", "Отбрасывание", "ノックバック", "नॉकबैक"] },
  launchStrength: { dir: 1, names: ["띄우는 힘", "Launch strength", "Сила подброса", "打ち上げる力", "उछालने की शक्ति"] },
  launchSpeed: { dir: 1, names: ["발사 속도", "Launch speed", "Скорость снаряда", "発射速度", "लॉन्च गति"] },
  launchLift: { dir: 0, names: ["발사 각도(띄움)", "Launch lift", "Подъём снаряда", "発射時の浮き", "लॉन्च लिफ्ट"] },
  rocketLaunchSpeed: { dir: 1, names: ["로켓 첫 속도", "Rocket launch speed", "Начальная скорость ракеты", "ロケット初速", "रॉकेट प्रारंभिक गति"] },
  rocketSpeed: { dir: 1, names: ["로켓 속도", "Rocket speed", "Скорость ракеты", "ロケット速度", "रॉकेट गति"] },
  rocketBoostTime: { dir: 0, unit: "s", names: ["로켓 가속 시간", "Rocket boost time", "Время разгона ракеты", "ロケット加速時間", "रॉकेट बूस्ट समय"] },
  rocketLife: { dir: 1, unit: "s", names: ["로켓 비행 시간", "Rocket flight time", "Время полёта ракеты", "ロケット飛行時間", "रॉकेट उड़ान समय"] },
  selfLaunchStrength: { dir: 1, names: ["로켓 점프 세기", "Rocket jump strength", "Сила ракетного прыжка", "ロケットジャンプの強さ", "रॉकेट जंप शक्ति"] },
  selfBlastRadius: { dir: 1, names: ["로켓 점프 반경", "Rocket jump radius", "Радиус ракетного прыжка", "ロケットジャンプの半径", "रॉकेट जंप त्रिज्या"] },
  selfPush: { dir: 0, names: ["자기 밀어내기", "Self push", "Самоотталкивание", "自分への押し出し", "स्वयं धक्का"] },
  selfPushMax: { dir: 0, names: ["자기 밀어내기 최대", "Self push max", "Макс. самоотталкивание", "自分への押し出し最大", "अधिकतम स्वयं धक्का"] },
  selfFullRadius: { dir: 0, names: ["자기 밀어내기 반경", "Self push radius", "Радиус самоотталкивания", "自分への押し出し半径", "स्वयं धक्का त्रिज्या"] },
  selfAirDrag: { dir: 0, names: ["공중 감속", "Air drag", "Сопротивление в воздухе", "空中の減速", "हवा में धीमापन"] },
  selfGroundFriction: { dir: 0, names: ["바닥 마찰", "Ground friction", "Трение о землю", "地面の摩擦", "ज़मीन घर्षण"] },
  cooldown: { dir: -1, unit: "s", names: ["대기 시간", "Cooldown", "Перезарядка", "待ち時間", "कूलडाउन"] },
  // 상점 보석 가격 — 내려가면 사는 사람에게 좋다(▲). 표의 맨 뒤라 관리자 페이지에서도 칸 목록 맨 아래에 온다.
  price: { dir: -1, names: ["가격(보석)", "Price (gems)", "Цена (кристаллы)", "価格(ジェム)", "कीमत (जेम्स)"] },
};

// 관리자 페이지에서 바꿀 수 없는 칸(3. 서버/balance.py의 LOCKED_KEYS와 같다) — 숫자지만 밸런스가 아니다. 보석 가격(price)은 바꿀 수
// 있다(사용자 확정, 2026-12 — "이제부터는 관리자 페이지에서 밸런스에서 바꿀수 있다") — 서버가 1 이상의 정수만 받는다.
export const LOCKED_FIELDS = new Set(["slot", "cashPriceWon", "throwWindup"]);

// 칸 경로 → 표의 열쇠. 배열 칸 번호는 *로 바꿔 찾는다("chargeStages.2.body" → "chargeStages.*.body").
function fieldKey(path) {
  if (STAT_FIELDS[path]) return path;
  const wild = path.split(".").map((p) => (/^\d+$/.test(p) ? "*" : p)).join(".");
  return STAT_FIELDS[wild] ? wild : null;
}

// 관리자 페이지의 칸 차례 — 위 표의 차례(데미지 · 딜레이 · 재장전 · 탄창 · 범위가 먼저), 표에 없는 칸은 맨 뒤.
const FIELD_ORDER = Object.keys(STAT_FIELDS);
export function statOrder(path) {
  const key = fieldKey(path);
  const i = key ? FIELD_ORDER.indexOf(key) : -1;
  return i < 0 ? FIELD_ORDER.length : i;
}

// 무기 정의 안의 숫자 칸 경로 전부(바꿀 수 없는 칸은 뺀다) — 관리자 페이지가 바꿀 칸 목록으로 쓴다.
export function numericPaths(def, prefix = "") {
  const out = [];
  for (const [key, value] of Object.entries(def ?? {})) {
    if (!prefix && LOCKED_FIELDS.has(key)) continue;
    const path = prefix ? `${prefix}.${key}` : key;
    if (typeof value === "number" && Number.isFinite(value)) out.push(path);
    else if (value && typeof value === "object") out.push(...numericPaths(value, path));
  }
  return out;
}

// 칸 하나의 정보 — 이름(언어별), 방향, 단위. 표에 없는 칸은 경로를 그대로 이름으로 쓰고 방향은 0이다.
export function statInfo(path, lang = "ko") {
  const key = fieldKey(path);
  const field = key ? STAT_FIELDS[key] : null;
  const idx = Math.max(0, LANGS.indexOf(lang));
  const stage = path.match(/\.(\d+)\./);
  const name = field ? field.names[idx] ?? field.names[1] ?? field.names[0] : path;
  return {
    name: stage ? name.replace("{n}", String(Number(stage[1]) + 1)) : name,
    dir: field?.dir ?? 0,
    unit: field?.unit ?? "",
  };
}

const UNIT_TEXT = { s: { ko: "초", en: "s", ru: " с", ja: "秒", hi: "s" } };
// 값 하나를 글자로 — 소수는 4자리까지, 단위를 붙인다. 없는 값(null)은 "—"(예: 원래 범위가 없던 총 = 무제한).
export function formatStatValue(value, unit, lang = "ko") {
  if (value === null || value === undefined) return "—";
  const text = Number.isInteger(value) ? String(value) : String(Math.round(value * 10000) / 10000);
  return unit ? `${text}${UNIT_TEXT[unit]?.[lang] ?? UNIT_TEXT[unit]?.en ?? ""}` : text;
}

// 바뀐 칸 하나가 좋아졌나(1) · 나빠졌나(-1) · 어느 쪽도 아닌가(0).
export function changeDirection(change) {
  const { dir } = statInfo(change.path);
  if (!dir || change.before === null || change.before === undefined) return 0;
  const delta = change.after - change.before;
  return delta === 0 ? 0 : Math.sign(delta) * dir;
}

// 바뀐 칸 목록 → 버프 · 너프 · 조정(사용자 확정 — "버프면 초록색 위 화살표, 너프면 빨간색 아래 화살표, 둘다 받았다면 조정이라고
// 회색에 - 사인"). 방향이 없는 칸만 바뀌었으면(조준 시야각 등) 좋아졌다고도 나빠졌다고도 할 수 없으니 조정이다.
export function verdictOf(changes) {
  let up = 0;
  let down = 0;
  for (const c of changes) {
    const d = changeDirection(c);
    if (d > 0) up++;
    else if (d < 0) down++;
  }
  if (up && !down) return "buff";
  if (down && !up) return "nerf";
  return "adjust";
}

// 최근 VERDICT_DAYS일 안에 바뀐 무기마다 판정 — 그 기간의 **처음 값과 지금 값**을 견준다. 같은 칸을 올렸다가 도로 내렸으면
// 바뀐 게 없는 것으로 본다. patches는 최신이 앞이다(서버가 그렇게 준다).
export function recentVerdicts(patches, now = Date.now()) {
  const since = now - VERDICT_DAYS * DAY_MS;
  const span = new Map(); // weapon → Map(path → { before, after })
  for (const patch of [...(patches ?? [])].reverse()) { // 오래된 것부터
    if (!(patch.at >= since)) continue;
    for (const c of patch.changes) {
      if (!span.has(c.weapon)) span.set(c.weapon, new Map());
      const fields = span.get(c.weapon);
      const prev = fields.get(c.path);
      fields.set(c.path, { path: c.path, before: prev ? prev.before : c.before, after: c.after });
    }
  }
  const out = new Map();
  for (const [weapon, fields] of span) {
    const changes = [...fields.values()].filter((c) => c.before !== c.after);
    if (changes.length) out.set(weapon, verdictOf(changes));
  }
  return out;
}

// 칸 경로로 값을 읽고 쓴다. 쓸 때 중간 객체가 없으면 만든다(원래 범위가 없던 총에 범위를 넣는 경우 등).
export function getPath(obj, path) {
  let cur = obj;
  for (const part of path.split(".")) {
    if (cur === null || typeof cur !== "object") return undefined;
    cur = cur[/^\d+$/.test(part) ? Number(part) : part];
  }
  return cur;
}
function setPath(obj, path, value) {
  const parts = path.split(".");
  let cur = obj;
  for (let i = 0; i < parts.length - 1; i++) {
    const key = /^\d+$/.test(parts[i]) ? Number(parts[i]) : parts[i];
    if (cur[key] === null || typeof cur[key] !== "object") cur[key] = /^\d+$/.test(parts[i + 1]) ? [] : {};
    cur = cur[key];
  }
  const last = parts[parts.length - 1];
  cur[/^\d+$/.test(last) ? Number(last) : last] = value;
}

// 서버 값을 무기 표에 덮어쓴다 — **그 자리에서** 고친다. 손에 든 무기(weapons.js의 createWeapon)는 무기 정의를 그대로 붙들고
// 있어서, 매치 밖에서 고치면 다음 사격부터 새 값을 쓴다. 표에 없는 무기 · 숫자가 아닌 값은 건너뛴다.
export function applyOverrides(weapons, overrides) {
  for (const [weaponId, fields] of Object.entries(overrides ?? {})) {
    const def = weapons[weaponId];
    if (!def || !fields || typeof fields !== "object") continue;
    for (const [path, value] of Object.entries(fields)) {
      if (typeof value !== "number" || !Number.isFinite(value)) continue;
      if (LOCKED_FIELDS.has(path.split(".")[0])) continue;
      setPath(def, path, value);
    }
  }
}

// 지금 받아 둔 밸런스 — config.js가 켜질 때 한 번 채우고, 게임이 새 패치를 감지하면 refresh로 바꾼다.
export const balanceState = { rev: 0, patches: [], overrides: {} };
export function setBalanceState(state) {
  balanceState.rev = Number(state?.rev) || 0;
  balanceState.patches = Array.isArray(state?.patches) ? state.patches : [];
  balanceState.overrides = state?.overrides && typeof state.overrides === "object" ? state.overrides : {};
}

// /api/balance — 서버 없이 정적 파일로만 띄웠으면(로그인 안 되는 모드) 실패하고 null이다.
export async function fetchBalance() {
  try {
    const res = await fetch("/api/balance", { cache: "no-store" });
    return res.ok ? await res.json() : null;
  } catch {
    return null;
  }
}
