// 랭크 엠블럼의 **2D(SVG) 판**. 프로필 화면의 "최대 랭크"/"현재 랭크"를 글자 칩이 아니라
// 그림으로 보여주려고 만들었다(사용자 요청 — "프로필에도 그 랭크전 누를때 나오는 랭크
// 있지? 그 랭크가 그림으로 표시되게").
//
// 왜 3D 배지(rankBadge.js)를 재사용하지 않았나: 3D 쪽은 전용 WebGL 렌더러를 하나 더
// 띄워야 한다. 프로필에는 랭크가 둘(최대·현재) 뜨므로 렌더러가 셋이 되고, 숫자 몇 개
// 보여주는 통계 패널에 그만큼 쓸 이유가 없다. SVG는 GPU를 안 쓰고, 어떤 크기에서도
// 선명하고, 글자처럼 색을 물려줄 수 있다.
//
// 대신 **같은 실루엣**이어야 "같은 엠블럼"으로 읽힌다 — 방패 윤곽과 랭크별 모양 사양을
// 3D와 똑같이 rankCrest.js에서 읽어 온다(좌표를 여기 또 적으면 한쪽만 고쳐져 어긋난다).
// 색도 ranks.js의 RANK_COLORS 하나에서만 나온다.
//
// 좌표계: rankCrest.js의 값은 수학 좌표(y가 위로 증가)인데 SVG는 y가 아래로 증가한다.
// 그래서 점을 찍을 때마다 y를 뒤집는다(아래 `sy`). viewBox는 가장 큰 프로(광선 1.5,
// 왕관 1.5, 날개 폭 1.45)가 들어가는 크기로 고정한다 — 랭크마다 박스를 다르게 잡으면
// 화면에서 크기가 들쭉날쭉해지고, 고정해 두면 낮은 랭크가 실제로 작게 보여서 등급 차이가
// 그대로 드러난다(3D 쪽도 같은 성질이다).
import { RANK_COLORS } from "./ranks.js";
import { CRESTS, RANK_SPEC, topEdgeMaxX, topEdgeY } from "./rankCrest.js";

const VIEW = { min: -1.62, size: 3.24 }; // viewBox "-1.62 -1.62 3.24 3.24"

// 좌표를 소수 셋째 자리까지만 쓴다 — SVG 문자열이 짧아지고 렌더 결과 차이는 없다.
const n = (v) => (Math.round(v * 1000) / 1000).toString();
const sy = (y) => -y; // 수학 좌표(y 위로) → SVG 좌표(y 아래로)

// 오른쪽 절반 윤곽을 좌우로 펼쳐 닫힌 path로. 3D의 mirroredShape와 같은 규칙으로
// 양 끝(x=0)을 한 번씩만 쓴다.
function crestPath(outline, scale = 1) {
  const pts = outline.map(([x, y]) => [x * scale, sy(y * scale)]);
  for (let i = outline.length - 2; i >= 1; i--) {
    pts.push([-outline[i][0] * scale, sy(outline[i][1] * scale)]);
  }
  return `M${pts.map(([x, y]) => `${n(x)},${n(y)}`).join("L")}Z`;
}

// 다각형 점 목록 → path.
function poly(pts) {
  return `M${pts.map(([x, y]) => `${n(x)},${n(sy(y))}`).join("L")}Z`;
}

// 뾰족한 가시 하나 — 밑변 2*halfW, 높이 h, 밑동이 (cx, cy)이고 각도 angle(라디안,
// 수학 좌표 기준)로 뻗는다. 왕관·광선·발톱이 전부 이걸 쓴다.
function spike(cx, cy, halfW, h, angle) {
  const ux = Math.cos(angle), uy = Math.sin(angle); // 뻗는 방향
  const px = -uy, py = ux;                          // 그 수직 방향(밑변)
  return poly([
    [cx + px * halfW, cy + py * halfW],
    [cx + ux * h, cy + uy * h],
    [cx - px * halfW, cy - py * halfW],
  ]);
}

// 로컬 좌표(원점에서 +x로 뻗는 모양)로 그린 조각을 (bx, by)에 각도 angle(라디안, 수학
// 좌표)로 앉힌다. SVG는 y가 아래로 증가하므로 회전 각의 부호가 뒤집힌다.
function place(d, bx, by, angle, fill, extra = "") {
  const deg = n(-angle * 180 / Math.PI);
  return `<path d="${d}" transform="translate(${n(bx)},${n(sy(by))}) rotate(${deg})" fill="${fill}"${extra}/>`;
}

// 깃털 한 장 — 뿌리는 두껍고 촉으로 갈수록 가늘어지며, 바깥쪽 모서리가 둥글게 휜다.
// 가시(spike)와 달라야 날개로 읽힌다.
function featherPath(len, w) {
  return `M0,${n(-w * 0.5)}Q${n(len * 0.52)},${n(-w * 0.72)} ${n(len)},${n(-w * 0.1)}` +
         `L${n(len)},${n(w * 0.1)}Q${n(len * 0.46)},${n(w * 0.52)} 0,${n(w * 0.46)}Z`;
}

// 잎 한 장 — 양쪽이 볼록한 렌즈. 월계수에 쓴다.
function leafPath(len, w) {
  return `M0,0Q${n(len * 0.45)},${n(-w)} ${n(len)},0Q${n(len * 0.45)},${n(w)} 0,0Z`;
}

// 검 한 자루 — 날 + 날밑 + 자루. 가시와 달리 자루 쪽이 두껍고 날밑이 가로로 뻗는다.
function swordPath(len, w) {
  const g = w * 2.6; // 날밑 폭
  const hilt = len * 0.2;
  return `M${n(len)},0L${n(len * 0.86)},${n(-w)}L${n(hilt)},${n(-w)}L${n(hilt)},${n(-g)}` +
         `L${n(hilt * 0.6)},${n(-g)}L${n(hilt * 0.6)},${n(-w * 0.7)}L0,${n(-w * 0.7)}L0,${n(w * 0.7)}` +
         `L${n(hilt * 0.6)},${n(w * 0.7)}L${n(hilt * 0.6)},${n(g)}L${n(hilt)},${n(g)}` +
         `L${n(hilt)},${n(w)}L${n(len * 0.86)},${n(w)}Z`;
}

// ── 보석 컷 ───────────────────────────────────────────────────────────────
// 3D는 실제 세공 단면을 돌려 깎지만, 2D에서는 그 컷을 **위에서 본 윤곽 + 면 선**으로
// 그린다. 작은 크기에서도 "무슨 컷인지"가 읽히는 쪽이 이쪽이다.
// 돌려주는 값: { outline: path, facets: [path...] } — facets는 면 경계선(얇게 긋는다).
function gemShape(kind, cx, cy) {
  const ring = (r, sides, rot = 0) =>
    Array.from({ length: sides }, (_, i) => {
      const a = rot + (i / sides) * Math.PI * 2;
      return [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
    });

  switch (kind) {
    case "raw": {
      // 안 깎은 원석 — 면이 들쭉날쭉한 덩어리에 떨어져 나온 조각 둘. 일부러 불규칙하게
      // 적어 둔다(브론즈는 "아직 다듬지 않은 돌"이라는 뜻이다).
      const o = [[0.26, 0.2], [0.05, 0.33], [-0.2, 0.24], [-0.3, -0.02], [-0.17, -0.27], [0.12, -0.3], [0.29, -0.1]]
        .map(([x, y]) => [cx + x, cy + y]);
      const chip = (dx, dy, r) => poly([
        [cx + dx, cy + dy + r], [cx + dx + r, cy + dy], [cx + dx, cy + dy - r], [cx + dx - r, cy + dy],
      ]);
      return { outline: poly(o), extra: [chip(0.38, -0.26, 0.075), chip(-0.36, 0.26, 0.06)], facets: [] };
    }
    case "cabochon": {
      // 둥근 돔 — 윤곽은 원, 면 대신 위쪽에 초승달 하이라이트를 둔다.
      const r = 0.34;
      return {
        circle: { cx, cy, r },
        facets: [`M${n(cx - r * 0.55)},${n(sy(cy + r * 0.3))}A${n(r * 0.62)},${n(r * 0.5)} 0 0 1 ${n(cx + r * 0.2)},${n(sy(cy + r * 0.62))}`],
        stroke: true,
      };
    }
    case "cushion": {
      // 쿠션 컷 — 모서리를 크게 자른 사각형 + 가운데 테이블.
      const o = ring(0.37, 8, Math.PI / 8);
      return { outline: poly(o), facets: [poly(ring(0.2, 8, Math.PI / 8))] };
    }
    case "oval": {
      // 오벌 브릴리언트 — 가로로 늘인 타원 + 가운데 테이블.
      return {
        ellipse: { cx, cy, rx: 0.42, ry: 0.32 },
        facets: [poly(ring(0.2, 8).map(([x, y]) => [cx + (x - cx) * 1.3, y]))],
        stroke: true,
      };
    }
    case "step": {
      // 계단 컷(에메랄드) — 팔각형을 세 겹 겹쳐 단이 보이게.
      const o = (w, h, c) => poly([
        [cx - w + c, cy + h], [cx + w - c, cy + h], [cx + w, cy + h - c],
        [cx + w, cy - h + c], [cx + w - c, cy - h], [cx - w + c, cy - h],
        [cx - w, cy - h + c], [cx - w, cy + h - c],
      ]);
      return { outline: o(0.4, 0.3, 0.1), facets: [o(0.29, 0.21, 0.075), o(0.17, 0.12, 0.045)] };
    }
    case "brilliant": {
      // 라운드 브릴리언트 — 거들(8각) + 크라운 면 + 테이블. 보석 아이콘의 전형이다.
      const girdle = ring(0.4, 8, Math.PI / 8);
      const table = ring(0.19, 8, Math.PI / 8);
      const facets = [poly(table)];
      // 테이블 꼭지점과 거들 꼭지점을 잇는 크라운 면 선.
      for (let i = 0; i < 8; i++) {
        facets.push(`M${n(table[i][0])},${n(sy(table[i][1]))}L${n(girdle[i][0])},${n(sy(girdle[i][1]))}`);
      }
      return { outline: poly(girdle), facets, thinFacets: true };
    }
    case "marquise": {
      // 마퀴즈 — 위아래가 뾰족한 배 모양. 2차 곡선 둘로 긋는다.
      const L = 0.46, W = 0.26;
      return {
        outline: `M${n(cx)},${n(sy(cy + L))}Q${n(cx + W)},${n(sy(cy))} ${n(cx)},${n(sy(cy - L))}` +
                 `Q${n(cx - W)},${n(sy(cy))} ${n(cx)},${n(sy(cy + L))}Z`,
        facets: [`M${n(cx)},${n(sy(cy + L))}L${n(cx)},${n(sy(cy - L))}`],
        thinFacets: true,
      };
    }
    case "pear": {
      // 페어 — 위는 뾰족, 아래는 둥근 물방울.
      const L = 0.44, W = 0.3;
      return {
        outline: `M${n(cx)},${n(sy(cy + L))}C${n(cx + W * 0.6)},${n(sy(cy + L * 0.4))} ${n(cx + W)},${n(sy(cy - L * 0.3))} ${n(cx)},${n(sy(cy - L))}` +
                 `C${n(cx - W)},${n(sy(cy - L * 0.3))} ${n(cx - W * 0.6)},${n(sy(cy + L * 0.4))} ${n(cx)},${n(sy(cy + L))}Z`,
        facets: [poly(ring(0.15, 6).map(([x, y]) => [x, y - 0.08]))],
      };
    }
    case "trillion": {
      // 트릴리언 둘 — 삼각 컷을 위아래로 맞세운다("맞선 둘" = 듀얼).
      const tri = (up, dy) => poly(
        Array.from({ length: 3 }, (_, i) => {
          const a = Math.PI / 2 + (i / 3) * Math.PI * 2;
          return [cx + Math.cos(a) * 0.3, cy + dy + Math.sin(a) * 0.3 * (up ? 1 : -1)];
        }));
      return { outline: tri(true, 0.12), extra: [tri(false, -0.12)], facets: [] };
    }
    case "halo":
    default: {
      // 헤일로 — 큰 브릴리언트 하나를 작은 돌 열 개가 둘러싼다(최상위만).
      const girdle = ring(0.3, 8, Math.PI / 8);
      const table = ring(0.14, 8, Math.PI / 8);
      const facets = [poly(table)];
      for (let i = 0; i < 8; i++) {
        facets.push(`M${n(table[i][0])},${n(sy(table[i][1]))}L${n(girdle[i][0])},${n(sy(girdle[i][1]))}`);
      }
      const halo = Array.from({ length: 10 }, (_, i) => {
        const a = (i / 10) * Math.PI * 2;
        return { cx: cx + Math.cos(a) * 0.46, cy: cy + Math.sin(a) * 0.46, r: 0.085 };
      });
      return { outline: poly(girdle), facets, thinFacets: true, halo };
    }
  }
}

// ── 엠블럼 한 장 ──────────────────────────────────────────────────────────
// rank: "브론즈" … "프로" / division: 1~5 또는 null(프로)
// opts.size: 한 변 픽셀 크기(정사각) / opts.id: 같은 화면에 여러 장 둘 때 구분할 접두사
//   — SVG의 gradient id가 문서 전체에서 유일해야 해서 필요하다(둘이 겹치면 한쪽 색이
//   다른 쪽 그라디언트를 쓴다).
export function rankEmblemSvg(rank, division, { size = 72, id = "re" } = {}) {
  const spec = RANK_SPEC[rank] ?? RANK_SPEC.브론즈;
  const outline = CRESTS[spec.crest];
  const color = RANK_COLORS[rank] ?? RANK_COLORS.브론즈;
  const uid = `${id}-${rank}-${division ?? 0}`;

  const parts = [];

  // 1) 광선 — 방패 뒤에서 사방으로. 테두리 밖으로 삐져나온 끝만 보인다.
  if (spec.rays) {
    const outer = rank === "프로" ? 1.5 : 1.34;
    const rays = [];
    for (let i = 0; i < spec.rays; i++) {
      const a = Math.PI / 2 + (i / spec.rays) * Math.PI * 2;
      // 밑동을 안쪽(0.6)에 두고 바깥으로 뻗는 아주 얇은 가시 — 날개·검과 섞이지 않게
      // 가늘고 흐리게 둬서 "뒤에서 번지는 빛"으로만 읽히게 한다.
      const bx = Math.cos(a) * 0.6, by = Math.sin(a) * 0.6;
      rays.push(spike(bx, by, 0.028, outer - 0.6, a));
    }
    parts.push(`<path d="${rays.join("")}" fill="url(#${uid}-trim)" opacity="0.38"/>`);
  }

  // 2) 교차한 검 — 듀얼·프로만. 자루 쪽이 아래로 오게 기울인다.
  if (spec.blades) {
    for (const side of [1, -1]) {
      const a = Math.PI / 2 - side * 0.56; // 위로 뻗으며 좌우로 기운 각
      // 자루가 아래에 오도록 밑동을 반대쪽으로 물린다.
      const bx = -Math.cos(a) * 0.52, by = -Math.sin(a) * 0.52;
      parts.push(place(swordPath(1.95, 0.062), bx, by, a, `url(#${uid}-trim)`, ' opacity="0.72"'));
    }
  }

  // 3) 날개 — 깃털을 부채처럼. 위 깃털이 가장 길고 아래로 짧아진다.
  if (spec.wings) {
    // 펼침 각과 길이를 깃털 수에 비례시킨다 — 고정값(0.9rad)으로 두면 깃털이 2장뿐인
    // 실버에서 둘이 멀찍이 떨어져 날개가 아니라 창 두 자루처럼 보였다.
    const spread = 0.3 + spec.wings * 0.13;
    const start = 0.12 + spread * 0.5;
    const reach = 0.72 + spec.wings * 0.035;
    for (const side of [1, -1]) {
      for (let i = 0; i < spec.wings; i++) {
        const tt = spec.wings === 1 ? 0 : i / (spec.wings - 1);
        const len = reach * (1 - tt * 0.26);
        const angle = side * (start - tt * spread);
        const bx = side * 0.5, by = 0.46 - tt * 0.2;
        // 부호 있는 각을 그대로 쓰면 왼쪽은 반대로 기울어 좌우 대칭이 된다.
        const a = side === 1 ? angle : Math.PI - angle;
        // 깃털을 한 장씩 번갈아 밝게/어둡게 칠해 겹쳐 쌓인 게 보이게 한다.
        parts.push(place(featherPath(len, 0.26 - tt * 0.03), bx, by, a,
          i % 2 === 0 ? `url(#${uid}-trim)` : `url(#${uid}-body)`));
      }
    }
  }

  // 4) 월계수 — 아래 양옆으로 내려가며 작아지는 잎.
  if (spec.laurel) {
    for (const side of [1, -1]) {
      for (let i = 0; i < 5; i++) {
        const tt = i / 4;
        const ang = -0.26 - tt * 0.92;
        const r = 0.95 - tt * 0.05;
        const bx = side * Math.cos(ang) * r, by = Math.sin(ang) * r;
        // 잎은 지나는 호의 바깥(반지름) 방향을 본다 — 방패에서 밖으로 뻗어 나간다.
        const a = side === 1 ? ang : Math.PI - ang;
        parts.push(place(leafPath(0.3 - tt * 0.06, 0.1), bx, by, a, `url(#${uid}-trim)`, ' opacity="0.85"'));
      }
    }
  }

  // 5) 방패 세 겹 — 어두운 뒤판 / 밝은 테 / 안쪽 면. 3D의 back·frame·field와 같은 순서다.
  parts.push(`<path d="${crestPath(outline, 1.085)}" fill="url(#${uid}-frame)"/>`);
  parts.push(`<path d="${crestPath(outline, 1)}" fill="url(#${uid}-trim)"/>`);
  parts.push(`<path d="${crestPath(outline, 0.82)}" fill="url(#${uid}-body)"/>`);

  // 듀얼 — 가운데를 가르는 밝은 이음선("맞선 둘").
  if (spec.crest === "twin") {
    parts.push(`<path d="${poly([[-0.035, 0.9], [0.035, 0.9], [0.035, -0.95], [-0.035, -0.95]])}" fill="url(#${uid}-trim)"/>`);
  }

  // 6) 왕관 — 방패 윗변을 따라. 가운데가 가장 높다.
  if (spec.crown) {
    const span = topEdgeMaxX(outline) * 0.74;
    const height = 0.34 + spec.crown * 0.02;
    const spikes = [];
    for (let i = 0; i < spec.crown; i++) {
      const tt = spec.crown === 1 ? 0.5 : i / (spec.crown - 1);
      const x = (tt - 0.5) * 2 * span;
      const h = height * (1 - Math.abs(tt - 0.5) * 1.05);
      spikes.push(spike(x, topEdgeY(outline, x) - 0.07, 0.075, h, Math.PI / 2));
    }
    parts.push(`<path d="${spikes.join("")}" fill="url(#${uid}-trim)"/>`);
  }

  // 7) 보석 — 금속 받침과 테(베젤)에 물려 가운데에. 3D와 같이 살짝 위(y=0.1)에 앉힌다.
  const gemY = 0.1;
  const setting = spec.gem === "halo" ? 0.62 : 0.5;
  parts.push(`<circle cx="0" cy="${n(sy(gemY))}" r="${n(setting * 0.97)}" fill="url(#${uid}-frame)"/>`);
  parts.push(`<circle cx="0" cy="${n(sy(gemY))}" r="${n(setting)}" fill="none" stroke="url(#${uid}-trim)" stroke-width="0.075"/>`);
  // 발톱 넷 — 베젤에서 보석 쪽(안)으로 물린다.
  const prongs = [];
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + (i / 4) * Math.PI * 2;
    prongs.push(spike(Math.cos(a) * setting, gemY + Math.sin(a) * setting, 0.05, 0.17, a + Math.PI));
  }
  parts.push(`<path d="${prongs.join("")}" fill="url(#${uid}-trim)"/>`);

  const gem = gemShape(spec.gem, 0, gemY);
  const gemFill = `url(#${uid}-gem)`;
  if (gem.circle) parts.push(`<circle cx="${n(gem.circle.cx)}" cy="${n(sy(gem.circle.cy))}" r="${n(gem.circle.r)}" fill="${gemFill}"/>`);
  else if (gem.ellipse) parts.push(`<ellipse cx="${n(gem.ellipse.cx)}" cy="${n(sy(gem.ellipse.cy))}" rx="${n(gem.ellipse.rx)}" ry="${n(gem.ellipse.ry)}" fill="${gemFill}"/>`);
  else parts.push(`<path d="${gem.outline}" fill="${gemFill}"/>`);
  for (const extra of gem.extra ?? []) parts.push(`<path d="${extra}" fill="${gemFill}"/>`);
  for (const h of gem.halo ?? []) parts.push(`<circle cx="${n(h.cx)}" cy="${n(sy(h.cy))}" r="${n(h.r)}" fill="${gemFill}"/>`);
  // 면 경계선 — 얇은 흰 선으로 깎인 면이 보이게 한다.
  const facetWidth = gem.thinFacets ? 0.022 : 0.03;
  for (const f of gem.facets ?? []) {
    parts.push(`<path d="${f}" fill="none" stroke="#ffffff" stroke-opacity="0.5" stroke-width="${facetWidth}" stroke-linejoin="round"/>`);
  }

  // 8) 단계(division) — 방패 아래 리본에 박힌 보석 개수. 프로는 단계가 없어 안 그린다.
  if (division) {
    const gap = 0.26;
    const halfW = (division - 1) * gap / 2 + 0.17;
    const h = 0.14;
    parts.push(`<path d="${poly([
      [-halfW, h], [halfW, h], [halfW + h * 1.1, h * 0.45], [halfW + h * 0.5, 0],
      [halfW + h * 1.1, -h * 0.45], [halfW, -h], [-halfW, -h],
      [-halfW - h * 1.1, -h * 0.45], [-halfW - h * 0.5, 0], [-halfW - h * 1.1, h * 0.45],
    ].map(([x, y]) => [x, y - 0.62]))}" fill="url(#${uid}-frame)" stroke="url(#${uid}-trim)" stroke-width="0.045"/>`);
    for (let i = 0; i < division; i++) {
      const x = (i - (division - 1) / 2) * gap;
      parts.push(`<path d="${poly([[x, -0.52], [x + 0.072, -0.62], [x, -0.72], [x - 0.072, -0.62]])}" fill="url(#${uid}-gem)"/>`);
    }
  }

  // 그라디언트 — 랭크색 하나에서 네 단계 톤을 뽑는다(3D의 makeMaterials와 같은 생각).
  // 색을 새로 정하는 게 아니라 같은 색의 명암만 쓰므로 랭크색이 그대로 유지된다.
  const defs = `
    <linearGradient id="${uid}-frame" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${mix(color, "#0d1017", 0.62)}"/>
      <stop offset="1" stop-color="${mix(color, "#0d1017", 0.84)}"/>
    </linearGradient>
    <linearGradient id="${uid}-body" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${mix(color, "#0d1017", 0.3)}"/>
      <stop offset="1" stop-color="${mix(color, "#0d1017", 0.62)}"/>
    </linearGradient>
    <linearGradient id="${uid}-trim" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${mix(color, "#ffffff", 0.52)}"/>
      <stop offset="1" stop-color="${color}"/>
    </linearGradient>
    <linearGradient id="${uid}-gem" x1="0" y1="0" x2="0.3" y2="1">
      <stop offset="0" stop-color="${mix(color, "#ffffff", 0.7)}"/>
      <stop offset="0.5" stop-color="${color}"/>
      <stop offset="1" stop-color="${mix(color, "#0d1017", 0.35)}"/>
    </linearGradient>`;

  return `<svg class="rankEmblem" width="${size}" height="${size}" ` +
    `viewBox="${n(VIEW.min)} ${n(VIEW.min)} ${n(VIEW.size)} ${n(VIEW.size)}" ` +
    `role="img" aria-hidden="true" focusable="false">` +
    `<defs>${defs}</defs>${parts.join("")}</svg>`;
}

// #rrggbb 두 색을 t 비율로 섞는다(t=0이면 a, 1이면 b). CSS color-mix를 못 쓰는 이유는
// SVG의 stop-color에 넣을 문자열이 필요하기 때문이다.
function mix(a, b, t) {
  const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
  const ch = (shift) => {
    const va = (pa >> shift) & 255, vb = (pb >> shift) & 255;
    return Math.round(va + (vb - va) * t);
  };
  return `#${[ch(16), ch(8), ch(0)].map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}
