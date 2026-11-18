// 레벨 엠블럼 — 사용자 요청 "레벨 디자인 바꿔줘. 훨씬 고퀄하게" · "뱃지 더 만들어"(0. 설계/3. 레벨 시스템.md "레벨 표시").
//
// 육각 틀 안에 레벨 숫자가 박힌 배지다. 레벨이 오를수록 틀의 색과 장식이 바뀐다 — 열여섯 단계, 단계마다 모양이 하나씩 늘거나
// 바뀌어 옆 단계와 한눈에 구별된다(같은 무기의 스킨끼리 뚜렷이 달라야 한다는 규칙과 같은 생각).
//
//   단계        레벨                  색                    장식
//   stone      1 ~ 4                 회색 돌               틀에 금 간 자국
//   copper     5 ~ 9                 구리                  모서리 리벳 여섯
//   silver     10 ~ 19               은                    리벳 + 꼭대기 보석
//   gold       20 ~ 34               금                    꼭대기 보석 + 아래 리본
//   emerald    35 ~ 49               에메랄드              꼭대기 별 + 리본
//   sapphire   50 ~ 74               사파이어              별 + 작은 날개
//   amethyst   75 ~ 99               자수정                별 + 날개
//   ruby       100 ~ 149             루비                  별 + 날개 + 리본
//   obsidian   150 ~ 199             흑요석(검정 + 보랏빛)  뿔 + 별 + 날개
//   solar      200 ~ 299             태양(주황 · 금)       뒤에 햇살 + 별 + 날개
//   frost      300 ~ 499             서리(얼음빛)          모서리 얼음 결정 + 별 + 날개
//   prism      500 ~ 999             무지갯빛(빙글 돈다)    날개 + 왕관
//   nebula     1,000 ~ 9,999         성운(보라 · 남색)      별 박힌 안쪽 + 궤도 고리 + 날개 + 왕관
//   celestial  10,000 ~ 39,999       천상(흰빛 · 금)        머리 위 후광 + 큰 날개 + 별
//   eternal    40,000 ~ 99,999       영원(검정 · 금)        겹 틀 + 햇살 + 큰 날개 + 왕관
//   infinity   100,000 ~             무한(무지갯빛)          겹 틀 + 햇살 + 큰 날개 + 왕관 + 별 박힌 안쪽 + 아래 ∞
//   (천상 · 영원 · 무한의 경계는 사용자 확정 — "천상: Lv 10000 ~ 39999, 영원: 40000 ~ 99999, 무한: 100000 ~")
//
// 단계 경계는 실제로 오를 수 있는 곳에 촘촘하다: 레벨 N까지 모으는 경험치는 약 5 × N²이라(src/profile.js의 expToNext) 레벨 100은
// 일반 매치 약 1000판, 300은 그 9배다. 1000 위 단계는 관리자 지급 같은 특별한 경우의 몫이다(설계 결정).
//
// 색은 CSS(style.css "레벨 엠블럼")가 data-lv="단계"마다 --lv-a(밝은) · --lv-b(바탕) · --lv-c(어두운)로 준다 — 여기서는 모양만
// 그린다. 배지를 감싼 막대 · 칩도 같은 data-lv를 달면 같은 색을 쓴다(setLevelTier). 안쪽 면 색은 --lv-i1/--lv-i2(없으면 짙은 남회색).
// 그라디언트 id는 배지마다 새로 만든다: 같은 id가 숨겨진 화면(프로필 창 등)에 먼저 있으면 보이는 배지가 그 색을 못 가져다 쓴다.
// 레벨 숫자는 배지 안에 들어가게 짧게 줄인다(10000 이상은 1.2K · 3.4M · … · 1Q). 긴 전체 숫자는 옆 글자가 보여 준다.
// 작은 배지(26px 미만 — 칩 안)는 숫자가 읽히지 않아 숫자 대신 가운데에 단계 색 보석을 박고, 잔 장식(날개 · 햇살 등)은 뺀다.

const TIERS = [
  { id: "stone", from: 1, deco: ["crack"] },
  { id: "copper", from: 5, deco: ["rivets"] },
  { id: "silver", from: 10, deco: ["rivets", "gemTop"] },
  { id: "gold", from: 20, deco: ["gemTop", "ribbon"] },
  { id: "emerald", from: 35, deco: ["star", "ribbon"] },
  { id: "sapphire", from: 50, deco: ["star", "wingsSmall"] },
  { id: "amethyst", from: 75, deco: ["star", "wings"] },
  { id: "ruby", from: 100, deco: ["star", "wings", "ribbon"] },
  { id: "obsidian", from: 150, deco: ["horns", "star", "wings"] },
  { id: "solar", from: 200, deco: ["rays", "star", "wings"] },
  { id: "frost", from: 300, deco: ["shards", "star", "wings"] },
  { id: "prism", from: 500, deco: ["wings", "crown"], rainbow: "prism" },
  { id: "nebula", from: 1000, deco: ["starfield", "orbit", "wings", "crown"] },
  { id: "celestial", from: 10000, deco: ["halo", "wingsBig", "star"] },
  { id: "eternal", from: 40000, deco: ["doubleFrame", "rays", "wingsBig", "crown"] },
  { id: "infinity", from: 100000, deco: ["doubleFrame", "rays", "wingsBig", "crown", "starfield", "infinity"], rainbow: "infinity" },
];

export function levelTier(level) {
  const n = Number(level) || 1;
  let tier = TIERS[0].id;
  for (const t of TIERS) if (n >= t.from) tier = t.id;
  return tier;
}

const tierIndex = (tier) => TIERS.findIndex((t) => t.id === tier);

// 단계 표(레벨 상세 창이 열여섯 단계를 늘어놓는 데 쓴다). to는 그 단계의 마지막 레벨(마지막 단계는 null — 끝이 없다).
export const LEVEL_TIERS = TIERS.map((t, i) => ({ id: t.id, from: t.from, to: TIERS[i + 1] ? TIERS[i + 1].from - 1 : null }));

// 다음 단계 — 마지막 단계(무한)면 null.
export function nextLevelTier(level) {
  const i = tierIndex(levelTier(level));
  return i + 1 < LEVEL_TIERS.length ? LEVEL_TIERS[i + 1] : null;
}

// 배지 안에 들어갈 짧은 숫자 — 9999까지는 그대로, 그 위는 단위를 붙여 한 자리 소수까지.
const UNITS = [["Q", 1e15], ["T", 1e12], ["B", 1e9], ["M", 1e6], ["K", 1e3]];
export function formatLevelCompact(level) {
  const n = Number(level) || 0;
  if (n < 10000) return String(Math.floor(n));
  for (const [u, v] of UNITS) {
    if (n >= v) {
      const x = n / v;
      return `${x >= 100 ? Math.floor(x) : x.toFixed(1).replace(/\.0$/, "")}${u}`;
    }
  }
  return String(Math.floor(n));
}

// 옆에 적는 전체 숫자 — 세 자리마다 쉼표.
export function formatLevelFull(level) {
  return Math.floor(Number(level) || 0).toLocaleString("en-US");
}

// 배지 둘레(막대 · 칩 · 상자)에 단계 색을 입힌다 — CSS가 data-lv로 --lv-a/b/c를 준다.
export function setLevelTier(el, level) {
  if (el) el.dataset.lv = levelTier(level);
}

// ── 모양 ───────────────────────────────────────────────────────────────
// 좌표는 viewBox(-14 -14 92 86) 기준 — 육각 틀의 가운데가 (32, 35), 꼭짓점은 HEX.
const CX = 32, CY = 35;
const HEX = [[32, 3], [59, 18.5], [59, 51.5], [32, 67], [5, 51.5], [5, 18.5]];
const INNER = [[32, 9.5], [53.5, 21.5], [53.5, 48.5], [32, 60.5], [10.5, 48.5], [10.5, 21.5]];
const pts = (list) => list.map(([x, y]) => `${x},${y}`).join(" ");
const f1 = (v) => (Math.round(v * 10) / 10).toString();
const mirror = (x) => 64 - x;

// 무지갯빛 틀 — 색은 그대로 두고 방향만 빙글 돈다(색이 바뀌면 다른 단계처럼 보이므로).
const RAINBOWS = {
  prism: ["#ffd2f2", "#b79cff", "#7fdcff", "#ffe49a", "#ff9fd8"],
  infinity: ["#ff8fd0", "#a98bff", "#5fd8ff", "#7dffb8", "#ffe36e", "#ff8fd0"],
};

// 깃털 하나 — 뿌리(bx, by)에서 끝(tx, ty)으로, 한쪽(w)이 더 부푼 잎 모양.
function feather(id, bx, by, tx, ty, w) {
  const dx = tx - bx, dy = ty - by, len = Math.hypot(dx, dy);
  const nx = -dy / len, ny = dx / len;
  const mx = bx + dx * 0.55, my = by + dy * 0.55;
  return `<path d="M${f1(bx)} ${f1(by)} Q${f1(mx - nx * w)} ${f1(my - ny * w)} ${f1(tx)} ${f1(ty)} Q${f1(mx + nx * w * 0.55)} ${f1(my + ny * w * 0.55)} ${f1(bx)} ${f1(by)} Z" fill="url(#${id}f)" stroke="url(#${id}e)" stroke-width="0.7"/>`;
}
const WING_SETS = {
  wingsSmall: [[53, 34, 72, 30, 6.5], [53, 26, 70, 15, 6.5]],
  wings: [[53, 49, 68, 54, 6], [53, 42, 74, 42, 7.5], [53, 34, 77, 28, 8.5], [53, 26, 73, 11, 8.5]],
  wingsBig: [[53, 53, 66, 61, 5], [53, 46, 73, 50, 6.5], [53, 39, 78, 39, 7.5], [53, 32, 80, 24, 8.5], [53, 25, 77, 8, 8.5], [50, 19, 67, -4, 7.5]],
};
function wingsSvg(id, set) {
  // 바깥 깃부터(아래 → 위) 양쪽을 그린다 — 위 깃이 아래 깃을 덮는다.
  return WING_SETS[set].map(([bx, by, tx, ty, w]) =>
    feather(id, mirror(bx), by, mirror(tx), ty, -w) + feather(id, bx, by, tx, ty, w)).join("");
}

// 햇살 — 가운데에서 뻗는 긴 살 · 짧은 살 열여섯 개(틀 뒤).
function raysSvg(id) {
  let out = "";
  for (let k = 0; k < 16; k += 1) {
    const a = (k / 16) * Math.PI * 2 - Math.PI / 2;
    const r = k % 2 === 0 ? 45 : 38;
    const half = 0.085;
    const p = (ang, rad) => `${f1(CX + Math.cos(ang) * rad)},${f1(CY + Math.sin(ang) * rad)}`;
    out += `<polygon points="${p(a - half, 24)} ${p(a, r)} ${p(a + half, 24)}" fill="url(#${id}f)" opacity="${k % 2 === 0 ? 0.9 : 0.6}"/>`;
  }
  return out;
}

// 얼음 결정 — 틀의 여섯 꼭짓점에서 바깥으로 뻗는 가는 마름모.
function shardsSvg(id) {
  return HEX.map(([x, y]) => {
    const dx = x - CX, dy = y - CY, len = Math.hypot(dx, dy);
    const ux = dx / len, uy = dy / len, px = -uy, py = ux;
    const tip = 11, w = 2.4;
    const q = (a, b) => `${f1(a)},${f1(b)}`;
    return `<polygon points="${q(x - ux * 3, y - uy * 3)} ${q(x + px * w, y + py * w)} ${q(x + ux * tip, y + uy * tip)} ${q(x - px * w, y - py * w)}" fill="#effbff" style="stroke:var(--lv-b)" stroke-width="0.7" opacity="0.95"/>`;
  }).join("");
}

const STAR_PATH = "M32 -4.5 L34.6 1.2 L40.8 1.6 L36 5.6 L37.6 11.6 L32 8.3 L26.4 11.6 L28 5.6 L23.2 1.6 L29.4 1.2 Z";
// 별 박힌 안쪽(성운 · 무한) — 자리는 고정, 크기 · 밝기만 다르게.
const STARFIELD = [[18, 26, 0.7], [44, 20, 0.9], [48, 40, 0.6], [22, 47, 0.8], [38, 54, 0.5], [15, 37, 0.5], [30, 16, 0.6], [50, 30, 0.5], [26, 33, 0.4]];

// 장식 하나를 "틀 뒤(back)"와 "틀 위(front)"로 나눠 돌려준다.
function decoSvg(name, id) {
  switch (name) {
    case "crack": // 돌 — 틀 왼쪽 위와 오른쪽 아래에 금 간 자국
      return { front: `<path d="M7.5 24 L10 27.5 L8.4 31 M56 44 L53.6 46.5 L55.2 49.5" fill="none" stroke="#2b2620" stroke-opacity="0.75" stroke-width="0.9" stroke-linecap="round"/>` };
    case "rivets": // 모서리 리벳 — 틀 두께 한가운데
      return {
        front: HEX.map(([x, y], k) => {
          const [ix, iy] = INNER[k];
          return `<circle cx="${f1((x + ix) / 2)}" cy="${f1((y + iy) / 2)}" r="1.35" style="fill:var(--lv-a)" stroke="#000000" stroke-opacity="0.45" stroke-width="0.5"/>`;
        }).join(""),
      };
    case "gemTop": // 꼭대기 보석 — 꼭짓점에 박힌 마름모
      return { front: `<polygon points="32,-3.5 36.5,2.5 32,8.5 27.5,2.5" fill="url(#${id}f)" stroke="#ffffff" stroke-opacity="0.85" stroke-width="0.9"/><polygon points="32,-1.5 34,2.5 32,2.5 30,2.5" fill="#ffffff" opacity="0.55"/>` };
    case "ribbon": // 아래 리본 꼬리 둘
      return {
        back: [1, -1].map((s) => {
          const x = (v) => (s > 0 ? v : mirror(v));
          return `<path d="M${x(19)} 55 L${x(12.5)} 73 L${x(18.5)} 69.5 L${x(21.5)} 75 L${x(27.5)} 60 Z" fill="url(#${id}f)" stroke="url(#${id}e)" stroke-width="0.6"/>`;
        }).join(""),
      };
    case "star":
      return { front: `<path d="${STAR_PATH}" fill="url(#${id}f)" stroke="url(#${id}e)" stroke-width="0.8"/>` };
    case "wingsSmall":
    case "wings":
    case "wingsBig":
      return { back: wingsSvg(id, name) };
    case "horns": // 흑요석 — 위 양 모서리에서 휘어 오르는 뿔
      return {
        back: [1, -1].map((s) => {
          const x = (v) => (s > 0 ? v : mirror(v));
          return `<path d="M${x(48)} 14 Q${x(60)} 9 ${x(63)} -8 Q${x(57)} 5 ${x(44)} 9 Z" fill="url(#${id}f)" stroke="url(#${id}e)" stroke-width="0.7"/>`;
        }).join(""),
      };
    case "rays":
      return { back: raysSvg(id) };
    case "shards":
      return { front: shardsSvg(id) };
    case "crown": // 꼭대기 왕관 — 세 봉우리 끝에 흰 구슬
      return {
        front: `<path d="M20.5 7 L21.5 -3 L27 2 L32 -7.5 L37 2 L42.5 -3 L43.5 7 Q32 4 20.5 7 Z" fill="url(#${id}f)" stroke="url(#${id}e)" stroke-width="0.9"/>` +
          `<circle cx="21.5" cy="-3.6" r="1.6" fill="#ffffff"/><circle cx="32" cy="-8.3" r="1.9" fill="#ffffff"/><circle cx="42.5" cy="-3.6" r="1.6" fill="#ffffff"/>`,
      };
    case "starfield": // 안쪽 면에 박힌 별 — 숫자 뒤
      return { inner: STARFIELD.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#ffffff" opacity="${0.35 + r * 0.5}"/>`).join("") };
    case "orbit": { // 성운 — 비스듬한 궤도 고리. 윗반은 틀 뒤, 아랫반은 틀 앞이라 배지를 감싸 도는 것처럼 보인다.
      const ring = (sweep, op) => `<path d="M-11 ${CY} A43 11 0 0 ${sweep} 75 ${CY}" fill="none" style="stroke:var(--lv-a)" stroke-opacity="${op}" stroke-width="1.6"/>`;
      return {
        back: `<g transform="rotate(-16 ${CX} ${CY})">${ring(1, 0.55)}</g>`,
        front: `<g transform="rotate(-16 ${CX} ${CY})">${ring(0, 0.95)}<circle cx="63" cy="43.5" r="2.6" fill="#ffffff"/><circle cx="63" cy="43.5" r="4.5" style="fill:var(--lv-a)" opacity="0.3"/></g>`,
      };
    }
    case "halo": // 천상 — 머리 위에 뜬 빛 고리
      return {
        front: `<ellipse cx="32" cy="-7" rx="14" ry="3.6" fill="none" stroke="#fff6d8" stroke-width="2.4" opacity="0.95"/>` +
          `<ellipse cx="32" cy="-7" rx="14" ry="3.6" fill="none" style="stroke:var(--lv-b)" stroke-width="0.8"/>`,
      };
    case "doubleFrame": { // 겹 틀 — 바깥에 가는 육각 테 한 겹 더
      const outer = HEX.map(([x, y]) => [f1(CX + (x - CX) * 1.13), f1(CY + (y - CY) * 1.13)]);
      return { back: `<polygon points="${pts(outer)}" fill="none" stroke="url(#${id}f)" stroke-width="2"/>` };
    }
    case "infinity": // 무한 — 아래 꼭짓점에 ∞
      return {
        front: `<path d="M23.5 70 C23.5 65.5 28.5 65.5 32 70 C35.5 74.5 40.5 74.5 40.5 70 C40.5 65.5 35.5 65.5 32 70 C28.5 74.5 23.5 74.5 23.5 70 Z" fill="none" stroke="#ffffff" stroke-width="2.4"/>` +
          `<path d="M23.5 70 C23.5 65.5 28.5 65.5 32 70 C35.5 74.5 40.5 74.5 40.5 70 C40.5 65.5 35.5 65.5 32 70 C28.5 74.5 23.5 74.5 23.5 70 Z" fill="none" stroke="url(#${id}f)" stroke-width="1.1"/>`,
      };
    default:
      return {};
  }
}

// 작은 배지(칩 안)에서도 남기는 장식 — 나머지는 너무 잘아 뭉개진다.
const SMALL_KEEP = new Set(["gemTop", "star", "crown", "halo"]);

let seq = 0;

// 육각 배지 HTML. size는 배지 높이(px).
export function levelBadgeHtml(level, size = 40) {
  const tierId = levelTier(level);
  const tier = TIERS[tierIndex(tierId)];
  const id = `lvb${++seq}`;
  const small = size < 26;
  const text = formatLevelCompact(level);
  const digits = text.length;
  // 숫자가 길면 글자를 줄인다 — 배지 너비의 약 70% 안에 들어가게.
  const fs = digits <= 2 ? 0.4 : digits === 3 ? 0.3 : digits === 4 ? 0.245 : 0.21;

  const rainbow = RAINBOWS[tier.rainbow];
  const frame = rainbow
    ? `<linearGradient id="${id}f" x1="0" y1="0" x2="1" y2="1">` +
      rainbow.map((c, k) => `<stop offset="${f1(k / (rainbow.length - 1))}" stop-color="${c}"/>`).join("") +
      `<animateTransform attributeName="gradientTransform" type="rotate" from="0 0.5 0.5" to="360 0.5 0.5" dur="${tier.rainbow === "infinity" ? 4 : 6}s" repeatCount="indefinite"/></linearGradient>`
    : `<linearGradient id="${id}f" x1="0" y1="0" x2="0.35" y2="1">` +
      `<stop offset="0" style="stop-color:var(--lv-a)"/><stop offset="0.5" style="stop-color:var(--lv-b)"/><stop offset="1" style="stop-color:var(--lv-c)"/></linearGradient>`;

  let back = "", front = "", innerDeco = "";
  for (const name of tier.deco) {
    if (small && !SMALL_KEEP.has(name)) continue;
    const d = decoSvg(name, id);
    back += d.back ?? "";
    front += d.front ?? "";
    innerDeco += d.inner ?? "";
  }
  const gem = small
    ? `<polygon points="32,24 42,35 32,46 22,35" fill="url(#${id}f)" stroke="#ffffff" stroke-opacity="0.6" stroke-width="1.2"/>`
    : "";

  return `<span class="lvBadge" data-lv="${tierId}" style="--s:${size}px" aria-hidden="true">` +
    `<svg viewBox="-14 -14 92 86" focusable="false">` +
    `<defs>` +
    frame +
    `<linearGradient id="${id}e" x1="0" y1="0" x2="0" y2="1">` +
    `<stop offset="0" stop-color="#ffffff" stop-opacity="0.9"/><stop offset="1" style="stop-color:var(--lv-c)"/></linearGradient>` +
    `<linearGradient id="${id}i" x1="0" y1="0" x2="0" y2="1">` +
    `<stop offset="0" style="stop-color:var(--lv-i1, #262c38)"/><stop offset="1" style="stop-color:var(--lv-i2, #0e1117)"/></linearGradient>` +
    `<radialGradient id="${id}g" cx="0.5" cy="0.38" r="0.6">` +
    `<stop offset="0" style="stop-color:var(--lv-b)" stop-opacity="0.45"/><stop offset="1" style="stop-color:var(--lv-b)" stop-opacity="0"/></radialGradient>` +
    `</defs>` +
    back +
    `<polygon class="lvFrame" points="${pts(HEX)}" fill="url(#${id}f)" stroke="url(#${id}e)" stroke-width="1.2"/>` +
    `<polygon points="${pts(INNER)}" fill="url(#${id}i)"/>` +
    `<polygon points="${pts(INNER)}" fill="url(#${id}g)"/>` +
    innerDeco +
    `<polygon points="${pts(INNER)}" fill="none" style="stroke:var(--lv-a)" stroke-opacity="0.55" stroke-width="1"/>` +
    `<path d="M10.5 21.5 L32 9.5 L53.5 21.5 L53.5 30 Q32 22 10.5 30 Z" fill="#ffffff" opacity="0.07"/>` + // 안쪽 윗면 광택
    `<path d="M5 18.5 L32 3 L59 18.5" fill="none" stroke="#ffffff" stroke-opacity="0.55" stroke-width="0.9"/>` + // 틀 윗변 하이라이트
    gem + front +
    `</svg>` +
    (small ? "" : `<span class="lvBadgeNum" style="font-size:calc(var(--s) * ${fs})">${text}</span>`) +
    `</span>`;
}
