// 무기 목록이 세 곳에서 어긋나지 않았는지 검사한다 — 무기를 추가할 때 한 곳을 빼먹기
// 쉬운데, 그 증상이 바로 드러나지 않아서 특히 위험하다.
//
// 실제로 두 번 겪었다:
//   - C4를 `config.js`에만 넣고 **상점 목록(index.html)**에 빼먹어 살 수 없었다
//     (사용자 지적 — "C4 왜 무기 상점에서 못사?").
//   - 활을 **무기 선택 창**에만 넣고 `player.js`의 loadout 배열에 빼먹어, 화면의
//     data-index가 배열 첨자와 어긋났다(사용자 지적 — "중간에 총을 얻지 못했다면 총
//     고르는 화면에서 넘어가는 버그").
//
// 검사하는 것:
//   1. player.js의 loadout 배열 == index.html 무기 선택 창(순서까지)
//   2. index.html의 data-index가 슬롯마다 0부터 빠짐없이 이어지는가
//   3. 상점 버튼의 가격 == config.js의 price/cashPriceWon
//   4. config.js에 가격이 있는 무기가 상점 목록에 있는가
//   5. config.js의 모든 무기가 서버 가격표(ALL_WEAPON_IDS)에 있는가
//
// 실행: node "2. 개발/scripts/check-loadout.mjs"
//   (Node가 없는 환경이면 jsc로도 돌아간다 — 아래 readText가 둘 다 지원한다)

// 저장소 루트 — 이 스크립트가 `2. 개발/scripts/`에 있으므로 두 단계 위다.
// jsc에는 URL도 import.meta도 없어서, 실행 위치에 의존하지 않도록 두 후보를 다 시도한다.
const CANDIDATES = ["../../", "./"];

function readText(relative) {
  let lastError = null;
  for (const root of CANDIDATES) {
    try {
      if (typeof readFile === "function") return readFile(root + relative); // jsc
      return require("node:fs").readFileSync(root + relative, "utf8"); // Node
    } catch (e) {
      lastError = e;
    }
  }
  throw new Error(`${relative} 를 읽을 수 없다 (저장소 루트나 2. 개발/scripts 에서 실행하세요): ${lastError}`);
}

// jsc에는 print가, Node에는 console.log가 있다.
const say = typeof print === "function" ? print : console.log;

const html = readText("1. 게임/index.html");
const playerSrc = readText("1. 게임/src/player.js");
const configSrc = readText("1. 게임/src/config.js");
const pricesSrc = readText("3. 서버/weapon_prices.py");
// config.json은 config.js를 **덮어쓰는** 파일이다 — 없을 수도 있다.
let overrideSrc = "{}";
try { overrideSrc = readText("1. 게임/src/config.json"); } catch { /* 없으면 덮어쓰기 없음 */ }

const problems = [];
const note = (msg) => problems.push(msg);

// ── 1·2. 로드아웃 배열 ↔ 무기 선택 창 ───────────────────────────────────────
const loadoutBlock = /this\.loadout = \{([\s\S]*?)\n    \};/.exec(playerSrc)?.[1];
if (!loadoutBlock) note("player.js에서 loadout 배열을 못 찾았다 (코드 구조가 바뀐 듯)");
else {
  for (const slot of ["1", "2", "3"]) {
    const slotSrc = new RegExp(`\\n      ${slot}: \\[([\\s\\S]*?)\\]`).exec(loadoutBlock)?.[1];
    if (!slotSrc) { note(`player.js에 ${slot}번 슬롯 배열이 없다`); continue; }
    const code = [...slotSrc.matchAll(/WEAPONS\.(\w+)/g)].map((m) => m[1]);
    const rows = [...html.matchAll(new RegExp(`data-slot="${slot}" data-index="(\\d+)" data-weapon="(\\w+)"`, "g"))];
    const ui = rows.sort((a, b) => Number(a[1]) - Number(b[1])).map((m) => m[2]);
    if (JSON.stringify(code) !== JSON.stringify(ui)) {
      note(`${slot}번 슬롯 목록이 어긋났다\n    player.js : ${code.join(", ")}\n    index.html: ${ui.join(", ")}`);
    }
    const idxs = rows.map((m) => Number(m[1])).sort((a, b) => a - b);
    if (!idxs.every((v, i) => v === i)) {
      note(`${slot}번 슬롯의 data-index가 0부터 이어지지 않는다: ${idxs.join(",")}`);
    }
  }
}

// ── 1-1. 로드아웃 배열 ↔ 서버의 슬롯별 무기(rank_rules.py) ──────────────────────
// 랭크전 밴과 무기 보유 조건을 서버가 이 목록으로 판정한다 — 무기를 추가하고 여기 빼먹으면 그 무기는 밴할 수
// 없고, 가진 무기 수에서도 빠져 랭크전이 막힐 수 있다.
let rankRulesSrc = "";
try { rankRulesSrc = readText("3. 서버/rank_rules.py"); } catch { note("3. 서버/rank_rules.py를 읽을 수 없다"); }
const slotBlock = /SLOT_WEAPONS = \{([\s\S]*?)\n\}/.exec(rankRulesSrc)?.[1];
if (rankRulesSrc && !slotBlock) note("rank_rules.py에서 SLOT_WEAPONS를 못 찾았다 (코드 구조가 바뀐 듯)");
else if (slotBlock && loadoutBlock) {
  // 정식 출시 전 무기(config.js의 adminOnly — 스토퍼)는 서버 목록에 일부러 없다(rank_rules.py의 주석) — 빼고 견준다.
  const adminOnly = new Set([...configSrc.slice(configSrc.indexOf("const DEFAULT_WEAPONS")).matchAll(/\n  (\w+): \{([\s\S]*?)\n  \},/g)]
    .filter((m) => /\badminOnly:\s*true/.test(m[2])).map((m) => m[1]));
  for (const slot of ["1", "2", "3"]) {
    const code = [...(new RegExp(`\\n      ${slot}: \\[([\\s\\S]*?)\\]`).exec(loadoutBlock)?.[1] ?? "").matchAll(/WEAPONS\.(\w+)/g)].map((m) => m[1])
      .filter((id) => !adminOnly.has(id));
    const server = [...(new RegExp(`\\n    ${slot}: \\(([^)]*)\\)`).exec(slotBlock)?.[1] ?? "").matchAll(/"(\w+)"/g)].map((m) => m[1]);
    if (JSON.stringify(code) !== JSON.stringify(server)) {
      note(`${slot}번 슬롯 목록이 서버(rank_rules.py)와 어긋났다\n    player.js    : ${code.join(", ")}\n    rank_rules.py: ${server.join(", ")}`);
    }
  }
}

// ── 3·4. 상점 가격 ↔ config ────────────────────────────────────────────────
// 무기 표만 잘라 낸다 — 표 끝(맨 앞의 "};")까지. 예전엔 파일 끝까지 잘라 그 뒤의 맵 메이커 설정(sizes · blocks)까지 무기로
// 읽어 "서버 가격표에 없다"는 거짓 경보가 늘 떴다.
const weaponStart = configSrc.indexOf("const DEFAULT_WEAPONS");
const weaponBlock = configSrc.slice(weaponStart, configSrc.indexOf("\n};", weaponStart) + 3);
function weaponField(id, field) {
  const body = new RegExp(`\\n  ${id}: \\{([\\s\\S]*?)\\n  \\},`).exec(weaponBlock)?.[1];
  if (!body) return null;
  const m = new RegExp(`\\b${field}:\\s*(\\d+)`).exec(body);
  return m ? Number(m[1]) : null;
}
const shopRows = [...html.matchAll(/class="shopBuyBtn" data-weapon="(\w+)"[\s\S]*?class="price">(?:<svg[\s\S]*?<\/svg>)?\s*([\d,]+)/g)];
const inShop = new Set();
for (const [, id, shownRaw] of shopRows) {
  inShop.add(id);
  const shown = Number(shownRaw.replace(/,/g, ""));
  const expect = weaponField(id, "price") ?? weaponField(id, "cashPriceWon");
  if (expect == null) note(`상점에 ${id}가 있는데 config.js에 가격이 없다`);
  else if (expect !== shown) note(`${id} 가격이 어긋났다 — 상점 ${shown} vs config ${expect}`);
}
for (const m of weaponBlock.matchAll(/\n  (\w+): \{([\s\S]*?)\n  \},/g)) {
  const [, id, body] = m;
  const hasPrice = /\bprice:\s*\d+/.test(body) || /\bcashPriceWon:\s*\d+/.test(body);
  if (hasPrice && !inShop.has(id)) note(`${id}는 가격이 있는데 상점 목록(index.html)에 없다 — 살 수 없다`);
}

// ── 5. 서버 가격표 ─────────────────────────────────────────────────────────
const allIds = new Set([...pricesSrc.slice(pricesSrc.indexOf("ALL_WEAPON_IDS")).matchAll(/"(\w+)"/g)].map((m) => m[1]));
for (const m of weaponBlock.matchAll(/\n  (\w+): \{/g)) {
  if (!allIds.has(m[1])) note(`${m[1]}이 3. 서버/weapon_prices.py의 ALL_WEAPON_IDS에 없다`);
}

// ── 6. config.json이 옛 수치로 config.js를 덮고 있지 않나 ────────────────────
// 실제로 그랬다: 밸런스 패치를 config.js에 넣었는데 config.json에 옛 무기 표가 남아 있어
// **게임에는 반영되지 않았다**(사용자 지적 — "밸랜스 패치가 제대로 안 됬어"). config.js만
// 보면 멀쩡해 보이므로 이 검사가 필요하다.
try {
  const override = JSON.parse(overrideSrc);
  for (const [section, label] of [["WEAPONS", "무기"], ["BOT_DIFFICULTY", "봇 난이도"]]) {
    if (override[section]) {
      note(`config.json에 ${label} 표(${section})가 있다 — config.js의 값을 덮어써서 밸런스 패치가 게임에 반영되지 않는다. 그 항목을 config.json에서 지워라`);
    }
  }
  // 나머지 항목도 기본값과 다르면 알려 준다(의도한 덮어쓰기일 수 있으니 경고만).
  for (const [section, fields] of Object.entries(override)) {
    if (!fields || typeof fields !== "object" || Array.isArray(fields)) continue;
    const block = new RegExp(`const DEFAULT_${section} = \\{([\\s\\S]*?)\\n\\};`).exec(configSrc)?.[1];
    if (!block) continue;
    for (const [field, value] of Object.entries(fields)) {
      if (typeof value !== "number") continue;
      const m = new RegExp(`\\b${field}:\\s*([\\d.]+)`).exec(block);
      if (m && Number(m[1]) !== value) {
        note(`config.json의 ${section}.${field}(${value})가 config.js 기본값(${m[1]})과 다르다 — 의도한 것인지 확인하라`);
      }
    }
  }
} catch (e) {
  note(`config.json을 읽을 수 없다(JSON 형식 오류?): ${e}`);
}

// ── 봇이 참조하는 무기 id가 실제로 있는지 ──────────────────────────────────
// humanWeapons.js의 WEAPON_MODEL(봇이 든 총 모습 — 예전 humanoid.js의 GUN_BUILDERS)과 main.js의 BOT_WEAPON_POOL(봇이 고르는
// 무기), weaponSound.js의 PRESET_BY_WEAPON(발사음)은 전부 config.js의 무기 id를 키로
// 쓴다. 오타가 나면 **조용히 기본값으로 떨어져** 아무 오류 없이 엉뚱한 모습·소리가 난다
// (실제로 pistol/paintball로 잘못 적어 두 무기가 소총 모습이 됐다).
const weaponIds = new Set([...configSrc.matchAll(/^    id: "(\w+)",/gm)].map((m) => m[1]));
const idTables = [
  ["1. 게임/src/humanWeapons.js", "WEAPON_MODEL", "봇이 든 총 모습"],
  ["1. 게임/src/weaponSound.js", "FIRE_RECIPES", "무기 소리"],
];
for (const [file, tableName, label] of idTables) {
  let src;
  try {
    src = readText(file);
  } catch {
    continue; // 파일이 없으면 넘어간다(이 검사가 다른 작업을 막지 않게)
  }
  // 표의 끝은 **그 표의 들여쓰기와 같은 깊이의 };** 다. 깊이를 안 맞추면 표 밖의 객체까지
  // 삼켜서 엉뚱한 키(crackPeak 등)를 무기 id로 착각한다(실제로 겪었다). 표가 함수 안에
  // 있으면 들여쓰기가 두 칸이므로 그 깊이를 먼저 읽는다.
  const declare = new RegExp(`^([ ]*)(?:const |let )?${tableName} = \\{$`, "m").exec(src);
  if (!declare) {
    note(`${file}에서 ${tableName} 표를 찾을 수 없다 — 이름이 바뀌었으면 이 검사도 함께 고쳐라`);
    continue;
  }
  const indent = declare[1];
  const block = new RegExp(`${tableName} = \\{([\\s\\S]*?)\\n${indent}\\};`).exec(src)?.[1];
  if (!block) {
    note(`${file}에서 ${tableName} 표를 찾을 수 없다 — 이름이 바뀌었으면 이 검사도 함께 고쳐라`);
    continue;
  }
  // 키 읽기 — "a: b," 꼴과 한 줄에 여러 개 늘어놓은 줄임 꼴("a, b, c,") 둘 다.
  const keys = block.split(/[,\n]/).map((t) => t.replace(/\/\/.*$/, "").trim()).filter(Boolean)
    .map((t) => t.split(":")[0].trim()).filter((k) => /^\w+$/.test(k));
  for (const key of keys) {
    if (!weaponIds.has(key)) {
      note(`${tableName}(${label})의 "${key}"은 config.js에 없는 무기 id다 — 오타면 조용히 기본값으로 떨어진다`);
    }
  }
  // 무기 소리 표는 거꾸로도 본다 — **소리가 빠진 무기**가 없어야 한다(사용자 요청 — "모든
  // 총에 총 소리를 추가해주고"). 화염방사기는 발 단위가 아니라 지속음(updateWeaponLoops)이라 뺀다.
  if (tableName === "FIRE_RECIPES") {
    for (const id of weaponIds) {
      if (id !== "flamethrower" && !keys.includes(id)) note(`무기 "${id}"에 소리가 없다 — weaponSound.js의 FIRE_RECIPES에 넣어라`);
    }
  }
}
// main.js의 봇 무기 풀
try {
  const mainSrc = readText("1. 게임/src/main.js");
  const pool = /BOT_WEAPON_POOL = \[([^\]]*)\]/.exec(mainSrc)?.[1];
  if (pool) {
    for (const m of pool.matchAll(/"(\w+)"/g)) {
      if (!weaponIds.has(m[1])) {
        note(`BOT_WEAPON_POOL의 "${m[1]}"은 config.js에 없는 무기 id다 — 봇이 그 무기를 들 수 없다`);
      }
    }
  }
} catch {
  // main.js를 못 읽으면 넘어간다
}

if (problems.length === 0) {
  say("무기 검사 통과 — 로드아웃·무기 선택 창·상점·서버 가격표가 일치하고, 봇 무기 id도 실제로 있고, config.json이 수치를 덮고 있지 않다");
} else {
  say(`무기 목록 검사 실패 (${problems.length}건)`);
  for (const p of problems) print("  - " + p);
}
