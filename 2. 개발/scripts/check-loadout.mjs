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

// ── 3·4. 상점 가격 ↔ config ────────────────────────────────────────────────
const weaponBlock = configSrc.slice(configSrc.indexOf("const DEFAULT_WEAPONS"));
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

if (problems.length === 0) {
  say("무기 목록 검사 통과 — 로드아웃·무기 선택 창·상점·서버 가격표가 모두 일치한다");
} else {
  say(`무기 목록 검사 실패 (${problems.length}건)`);
  for (const p of problems) print("  - " + p);
}
