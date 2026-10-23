// 무기별 조준경(사용자 요청 — "각 총마다 총에 달려있는 스코프로 보도록 해줘").
//
// 예전에는 조준할 수 있는 총 **일곱 정이 전부 같은 화면**이었다: 가운데만 동그랗게 뚫린
// 검은 덮개 하나에, 구멍 크기만 배율에 따라 달랐다. 그래서 스나이퍼로 보는지 핸드건으로
// 보는지 화면만 봐서는 알 수 없었다.
//
// 이제 총마다 실제로 그 총에 달릴 만한 조준기를 그린다. 종류는 두 축으로 갈린다:
//
//   1. **덮개(mask)** — 렌즈를 들여다보는 조준경은 통 바깥이 캄캄하다(스나이퍼). 반면
//      도트 사이트·가늠쇠는 화면을 가리지 않는다(돌격소총·핸드건 등). 가리지 않는 쪽을
//      억지로 검게 덮으면 "총에 달린 조준기"가 아니라 "망원경"이 돼 버린다.
//   2. **조준선(reticle)** — 십자선·도트·원·셰브론·사다리·가늠쇠. 이게 총의 성격을 말한다.
//
// 조준선은 SVG로 그린다(랭크 엠블럼 src/rankEmblem.js와 같은 방식) — 화면 크기가 달라도
// 선이 또렷하고, CSS 도형을 겹쳐 만드는 것보다 모양을 정확히 잡을 수 있다. viewBox는
// 100×100 고정이고 바깥에서 크기를 정한다.

// 조준기 종류 — config.js의 각 무기 def.scope가 이 중 하나를 고른다.
// mask: "lens"면 조준경 통 바깥이 캄캄해지고, "none"이면 화면을 가리지 않는다.
const SCOPES = {
  // 스나이퍼 — 진짜 망원 조준경. 가는 십자선 + 밀도트(거리 가늠용 점) + 두꺼운 외곽선.
  sniper: {
    mask: "lens",
    tint: "rgba(120, 160, 190, 0.1)", // 렌즈 유리의 옅은 청색
    svg: () => `
      ${line(50, 2, 50, 38)}${line(50, 62, 50, 98)}
      ${line(2, 50, 38, 50)}${line(62, 50, 98, 50)}
      <!-- 가운데는 비워 둔다 — 선이 표적을 가리면 오히려 조준이 어렵다 -->
      ${dot(50, 50, 0.7)}
      <!-- 밀도트: 세로 아래쪽·좌우에 일정 간격 점. 실제 조준경의 거리 가늠 눈금이다 -->
      ${[62, 70, 78, 86].map((y) => dot(50, y, 1.1)).join("")}
      ${[14, 22, 30, 38].map((x) => dot(x, 50, 1.1)).join("")}
      ${[62, 70, 78, 86].map((x) => dot(x, 50, 1.1)).join("")}
      <!-- 굵은 바깥 십자(사냥용 조준경의 두꺼운 가지) -->
      ${line(50, 2, 50, 14, 1.8)}${line(2, 50, 14, 50, 1.8)}${line(86, 50, 98, 50, 1.8)}
    `,
  },

  // 돌격소총 — 적색 도트 사이트. 얇은 통 테두리 안에 점 하나, 시야는 가리지 않는다.
  reddot: {
    mask: "none",
    svg: () => `
      <circle cx="50" cy="50" r="34" fill="none" stroke="rgba(255,255,255,0.16)" stroke-width="1.2"/>
      ${dot(50, 50, 2.6, "#ff4d4d")}
      <circle cx="50" cy="50" r="5.5" fill="none" stroke="rgba(255,77,77,0.35)" stroke-width="0.8"/>
    `,
  },

  // 점사소총 — 홀로그래픽 사이트. 큰 원 안에 도트 + 아래 셰브론(점사 무기의 전형적인 모양).
  holo: {
    mask: "none",
    svg: () => `
      <circle cx="50" cy="50" r="26" fill="none" stroke="rgba(255,77,77,0.5)" stroke-width="1"/>
      ${dot(50, 50, 1.8, "#ff5a5a")}
      <path d="M 42 62 L 50 54 L 58 62" fill="none" stroke="#ff5a5a" stroke-width="1.6" stroke-linecap="round"/>
      ${line(50, 20, 50, 26, 1, "rgba(255,90,90,0.6)")}
    `,
  },

  // 페인트볼 건 — 장난감 총이라 정밀 조준기가 아니라 네 귀퉁이 꺾쇠 + 작은 점이다.
  bracket: {
    mask: "none",
    svg: () => `
      ${corner(26, 26, 1)}${corner(74, 26, -1)}${corner(26, 74, 1, -1)}${corner(74, 74, -1, -1)}
      ${dot(50, 50, 1.6, "#7ee0ff")}
    `,
  },

  // 미니건 — 정밀 조준용이 아니다(설계 문서: "약하게만 좁힌다"). 넓게 벌어진 가늠자만 둔다.
  wide: {
    mask: "none",
    svg: () => `
      ${line(18, 50, 34, 50, 2, "rgba(255,255,255,0.5)")}
      ${line(66, 50, 82, 50, 2, "rgba(255,255,255,0.5)")}
      ${line(50, 18, 50, 30, 2, "rgba(255,255,255,0.5)")}
      ${dot(50, 50, 1.4, "rgba(255,255,255,0.8)")}
    `,
  },

  // RPG — 거리 가늠 사다리(실제 로켓 발사기의 조준기). 통 바깥은 살짝만 어둡게 한다.
  ladder: {
    mask: "lens",
    maskOpacity: 0.72, // 스나이퍼만큼 캄캄하지는 않다
    svg: () => `
      ${line(50, 14, 50, 86, 1.2)}
      <!-- 가로 눈금이 아래로 갈수록 길어진다 = 먼 거리를 겨냥할 때 쓰는 사다리 -->
      ${[
        [34, 10], [46, 14], [58, 18], [70, 22], [82, 26],
      ].map(([y, half]) => line(50 - half, y, 50 + half, y, 1.1)).join("")}
      ${dot(50, 34, 1.6, "#ffd166")}
      ${[46, 58, 70, 82].map((y, i) => text(50 + 16, y + 1.2, String((i + 1) * 100))).join("")}
    `,
  },

  // 활 — 핀 사이트. 수직으로 늘어선 핀(점) 세 개와 둥근 테가 활 조준기의 모양이다.
  bowsight: {
    mask: "none",
    svg: () => `
      <circle cx="50" cy="50" r="28" fill="none" stroke="rgba(255,255,255,0.22)" stroke-width="1"/>
      ${dot(50, 44, 2.2, "#7ee0a1")}
      ${dot(50, 54, 1.8, "#ffd166")}
      ${dot(50, 63, 1.5, "#ff7a7a")}
      ${line(50, 22, 50, 34, 0.9, "rgba(255,255,255,0.3)")}
      ${line(22, 50, 30, 50, 0.9, "rgba(255,255,255,0.3)")}
      ${line(70, 50, 78, 50, 0.9, "rgba(255,255,255,0.3)")}
    `,
  },

  // 핸드건 — 조준경이 아니라 **가늠쇠**다. 뒤 가늠자(ㄷ 모양)와 앞 가늠쇠(기둥)를 겹친
  // 모양으로, 화면을 가리지 않는다.
  iron: {
    mask: "none",
    svg: () => `
      <!-- 뒤 가늠자 — 양옆 기둥 사이의 홈 -->
      <path d="M 36 62 L 36 50 L 44 50 L 44 58" fill="none" stroke="rgba(255,255,255,0.75)" stroke-width="2.2" stroke-linecap="square"/>
      <path d="M 64 62 L 64 50 L 56 50 L 56 58" fill="none" stroke="rgba(255,255,255,0.75)" stroke-width="2.2" stroke-linecap="square"/>
      <!-- 앞 가늠쇠 — 홈 사이에 들어오는 기둥 -->
      ${line(50, 44, 50, 58, 2.4, "rgba(255,255,255,0.9)")}
      ${dot(50, 44, 1.5, "#ffd166")}
    `,
  },
};

// ── SVG 조각 만들기 ─────────────────────────────────────────────────────────
function line(x1, y1, x2, y2, width = 1, stroke = "rgba(255,255,255,0.8)") {
  return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${stroke}" stroke-width="${width}" stroke-linecap="round"/>`;
}

function dot(cx, cy, r, fill = "rgba(255,255,255,0.85)") {
  return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}"/>`;
}

function corner(x, y, sx, sy = 1, len = 9) {
  return `<path d="M ${x + sx * len} ${y} L ${x} ${y} L ${x} ${y + sy * len}" fill="none" stroke="rgba(126,224,255,0.75)" stroke-width="1.6" stroke-linecap="round"/>`;
}

function text(x, y, value) {
  return `<text x="${x}" y="${y}" fill="rgba(255,255,255,0.55)" font-size="5" font-family="monospace">${value}</text>`;
}

// 무기 def에서 조준기 설정을 찾는다. def.scope가 없거나 모르는 이름이면 가장 무해한
// 도트 사이트로 떨어진다 — 조준기가 아예 안 보이는 것보다 낫다.
export function scopeFor(def) {
  if (!def?.zoomFov) return null;
  return SCOPES[def.scope] ?? SCOPES.reddot;
}

// 그 무기의 조준선 SVG 문자열. size는 바깥에서 정하는 픽셀 크기다.
export function reticleSvg(def, size) {
  const scope = scopeFor(def);
  if (!scope) return "";
  return `<svg width="${size}" height="${size}" viewBox="0 0 100 100" aria-hidden="true">${scope.svg()}</svg>`;
}

export const SCOPE_TYPES = Object.keys(SCOPES);
