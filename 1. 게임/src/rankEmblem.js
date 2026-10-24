// 랭크 엠블럼의 **2D(SVG) 판**. 프로필 화면의 "최대 랭크"/"현재 랭크"를 글자 칩이 아니라
// 그림으로 보여주려고 만들었다(사용자 요청 — "프로필에도 그 랭크전 누를때 나오는 랭크
// 있지? 그 랭크가 그림으로 표시되게"). 지금은 리더보드 시상대·결과 화면·랭크 변동 연출·
// 랭크 사다리 칩까지 전부 이걸 쓴다.
//
// 왜 3D 배지(rankBadge.js)를 재사용하지 않았나: 3D 쪽은 전용 WebGL 렌더러를 하나 더
// 띄워야 한다. 프로필에는 랭크가 둘(최대·현재) 뜨므로 렌더러가 셋이 되고, 숫자 몇 개
// 보여주는 통계 패널에 그만큼 쓸 이유가 없다. SVG는 GPU를 안 쓰고, 어떤 크기에서도
// 선명하고, 글자처럼 색을 물려줄 수 있다.
//
// 대신 **같은 실루엣**이어야 "같은 엠블럼"으로 읽힌다 — 방패 윤곽·보석 윤곽·장식 자리를
// 3D와 똑같이 rankCrest.js에서 읽어 온다(좌표를 여기 또 적으면 한쪽만 고쳐져 어긋난다).
// 색도 ranks.js의 RANK_COLORS 하나에서만 나온다.
//
// ── 세련되게 다시 그림 (사용자 요청 — "랭크 티어들도 디자인을 훨씬 더 세련되게") ──────
// 전까지는 판마다 위→아래 단색 그라디언트 하나였고, 가운데에 모든 랭크가 똑같은 크기의
// 둥근 받침(도넛)을 깔아 보석보다 받침이 먼저 보였다. 지금은:
//   1. **빛 방향이 하나다(왼쪽 위).** 금속 테는 비스듬한 다단 그라디언트(밝음 → 어둠 →
//      반사 띠 → 어둠)로 광택을 내고, 테 안쪽 위 가장자리에 빛 선을 긋는다.
//   2. **방패 안은 어두운 법랑(에나멜)** 이다 — 보석 뒤에서 랭크색이 은은히 번지고, 햇살
//      무늬(기요셰)가 얕게 새겨지고, 위쪽에 유리 같은 광택이 한 번 지나간다. 테와 보석이
//      어두운 바탕 위에서 또렷이 뜬다.
//   3. **보석은 실제 컷의 면을 하나하나 칠한다** — 테이블·스타·카이트·거들 면을 빛 방향에
//      대한 각도로 밝기를 매겨 칠하고, 위에 반짝임 별을 얹는다. 받침은 원이 아니라 보석
//      모양을 따라가는 얇은 금속 테(베젤) + 발톱 구슬 넷이다.
//   4. 장식도 다시 그렸다 — 두 줄로 겹친 깃(큰 깃 + 덮깃, 깃대 선), 줄기가 있는 월계수,
//      끝에 구슬을 단 왕관, 날밑·자루·폼멜이 있는 검, 끝으로 갈수록 사라지는 광선.
//   5. 예전엔 2D에 넣지 않았던 **궤도 고리와 반짝임**도 넣었다 — 고리는 뒤쪽 절반을 방패
//      뒤에, 앞쪽 절반을 방패 앞에 그려 엠블럼을 감싸 도는 것처럼 보이고, 반짝임은 별
//      모양으로 깜빡인다(움직임은 style.css의 .reTwinkle — 움직임 줄이기 설정이면 멈춘다).
//   6. 단계(division) 리본은 **그 랭크의 단계 수만큼 홈**을 파고, 오른 단계까지 보석을
//      박는다 — "골드 2"가 "3칸 중 2칸"으로 읽힌다(예전엔 지금 단계 수만큼만 박혀 있어
//      몇 칸 남았는지 알 수 없었다).
//
// 좌표계: rankCrest.js의 값은 수학 좌표(y가 위로 증가)인데 SVG는 y가 아래로 증가한다.
// 그래서 점을 찍을 때마다 y를 뒤집는다(아래 `sy`). viewBox는 가장 큰 프로(광선 1.5,
// 왕관 1.5, 날개 폭 1.45)가 들어가는 크기로 고정한다 — 랭크마다 박스를 다르게 잡으면
// 화면에서 크기가 들쭉날쭉해지고, 고정해 두면 낮은 랭크가 실제로 작게 보여서 등급 차이가
// 그대로 드러난다(3D 쪽도 같은 성질이다).
import { RANK_COLORS, RANK_TIERS } from "./ranks.js";
import {
  CRESTS, RANK_SPEC, GEM_Y, BLADE, LAUREL_R, LAUREL_FROM, LAUREL_TO,
  crestPolygon, gemOutline, wingFeathers, featherOutline, laurelLeaves, leafOutline,
  crownSpikes, crownSpan, spikeOutline, topEdgeY, RIBBON,
} from "./rankCrest.js";

const VIEW = { x: -1.62, y: -1.62, size: 3.24 }; // viewBox "-1.62 -1.62 3.24 3.24"
// 사다리 칩처럼 아주 작게 쓸 때(mini)는 방패·왕관·보석만 그리고 박스를 좁힌다 — 날개까지
// 담는 큰 박스에 넣으면 25px 칩에서 방패가 12px밖에 안 된다. 위쪽을 더 남기는 건 프로의
// 왕관(꼭대기 ≈1.57)이 들어가야 해서다(아래는 방패 꼭지 ≈-1.26까지).
const MINI_VIEW = { x: -1.45, y: -1.62, size: 2.9 };

const SHADE = "#0d1017"; // 그늘 톤을 섞을 기준 어둠(3D의 SHADE와 같다)
const LIGHT = (135 * Math.PI) / 180; // 빛이 오는 방향 — 왼쪽 위

// 랭크별 단계 수(브론즈 3 … 듀얼 5, 프로 0) — 리본에 팔 홈의 개수다.
const DIVISIONS = RANK_TIERS.reduce((acc, tier) => {
  if (tier.division) acc[tier.rank] = Math.max(acc[tier.rank] ?? 0, tier.division);
  return acc;
}, {});

// 랭크가 오를수록 뒤에 번지는 빛(오라)이 세진다 — 브론즈·실버는 없다.
const AURA = { 브론즈: 0, 실버: 0, 골드: 0.18, 루비: 0.22, 에메랄드: 0.28, 다이아: 0.34, 신화: 0.42, 마스터: 0.46, 듀얼: 0.48, 프로: 0.56 };

// 좌표를 소수 셋째 자리까지만 쓴다 — SVG 문자열이 짧아지고 렌더 결과 차이는 없다.
const n = (v) => (Math.round(v * 1000) / 1000).toString();
const sy = (y) => -y; // 수학 좌표(y 위로) → SVG 좌표(y 아래로)

// 수학 좌표 점 목록 → 닫힌 path.
function poly(pts) {
  return `M${pts.map(([x, y]) => `${n(x)},${n(sy(y))}`).join("L")}Z`;
}

// 로컬 좌표(원점에서 +x로 뻗고 +y가 위인 수학 좌표)로 만든 조각을 (bx, by)에 각도
// angle(라디안)로 돌려 앉히는 transform. mirror면 좌우를 뒤집어 (-bx, by)에 앉힌다 — 왼쪽
// 날개·잎은 회전이 아니라 거울상이어야 앞깃이 계속 위를 본다. 점을 미리 돌려 두지 않고
// transform으로 앉히는 이유: 조각의 그라디언트(objectBoundingBox)가 조각을 따라 같이 돌아서,
// 깃털마다 "뿌리 어둡게 → 촉 밝게"가 방향과 상관없이 유지된다.
function placeAttr(bx, by, angle, mirror = false) {
  const deg = n(-angle * 180 / Math.PI);
  return ` transform="translate(${n(mirror ? -bx : bx)},${n(sy(by))})${mirror ? " scale(-1,1)" : ""} rotate(${deg})"`;
}

const scalePts = (pts, k, cx = 0, cy = 0) => pts.map(([x, y]) => [cx + (x - cx) * k, cy + (y - cy) * k]);
const shiftPts = (pts, dx, dy) => pts.map(([x, y]) => [x + dx, y + dy]);

// 원점에서 각 theta 방향으로 다각형 윤곽까지의 거리(윤곽이 원점을 감싸는 별 모양일 때).
// 보석 면을 나눌 때 "그 방향에서 거들까지 얼마나 되나"를 얻는다.
function rayRadius(pts, theta, cx = 0, cy = 0) {
  const dx = Math.cos(theta), dy = Math.sin(theta);
  let best = 0;
  for (let i = 0; i < pts.length; i++) {
    const ax = pts[i][0] - cx, ay = pts[i][1] - cy;
    const bx = pts[(i + 1) % pts.length][0] - cx, by = pts[(i + 1) % pts.length][1] - cy;
    const ex = bx - ax, ey = by - ay;
    const den = dx * ey - dy * ex;
    if (Math.abs(den) < 1e-12) continue;
    const t = (ax * ey - ay * ex) / den;      // 광선 위 거리
    const u = (ax * dy - ay * dx) / den;      // 변 위 위치(0~1)
    if (t > 0 && u >= -1e-9 && u <= 1 + 1e-9) best = Math.max(best, t);
  }
  return best;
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

// 랭크색 하나에서 명암 일곱 단계를 뽑는다 — 색을 새로 정하지 않고 같은 색의 밝기만 쓰므로
// 랭크색은 그대로인데 단색 덩어리로 보이지 않는다(3D의 makeMaterials와 같은 생각).
function palette(color) {
  return {
    hi: mix(color, "#ffffff", 0.72),
    light: mix(color, "#ffffff", 0.38),
    base: color,
    mid: mix(color, SHADE, 0.3),
    dark: mix(color, SHADE, 0.55),
    deep: mix(color, SHADE, 0.76),
    ink: mix(color, SHADE, 0.9),
  };
}

// 밝기 0~1 → 팔레트 위의 색(deep → dark → base → light → hi 사이를 섞는다).
function ramp(p, b) {
  const stops = [p.deep, p.dark, p.base, p.light, p.hi];
  const v = Math.min(1, Math.max(0, b)) * (stops.length - 1);
  const i = Math.min(stops.length - 2, Math.floor(v));
  return mix(stops[i], stops[i + 1], v - i);
}

// 면 하나의 밝기 — 그 면이 바깥으로 향한 방향(theta)이 빛 방향과 가까울수록 밝다.
const facetLight = (theta, bias = 0) => 0.5 + 0.4 * Math.cos(theta - LIGHT) + bias;

// 네 갈래 반짝임 별 — 옆선이 안으로 휜다.
function starPath(cx, cy, s) {
  const x = n(cx), y = n(sy(cy));
  const k = s * 0.16;
  return `M${x},${n(sy(cy + s))}Q${n(cx + k)},${n(sy(cy + k))} ${n(cx + s)},${y}` +
    `Q${n(cx + k)},${n(sy(cy - k))} ${x},${n(sy(cy - s))}` +
    `Q${n(cx - k)},${n(sy(cy - k))} ${n(cx - s)},${y}` +
    `Q${n(cx - k)},${n(sy(cy + k))} ${x},${n(sy(cy + s))}Z`;
}

// ── 보석 면 나누기 ─────────────────────────────────────────────────────────
// 2D에서 보석은 **위에서 본 컷**이다 — 윤곽(거들) 안을 실제 세공처럼 면으로 나누고 면마다
// 밝기를 따로 매겨 칠한다. 돌려주는 값: [{ d, fill }] (뒤 → 앞 순서).

// 라운드 브릴리언트 계열(브릴리언트·오벌·쿠션·마퀴즈·페어) — 팔각 테이블, 스타 면 8,
// 카이트(베젤) 면 8, 위 거들 면 16. 윤곽이 원이 아니어도 방향마다 거들까지의 거리를 재서
// 나누므로(rayRadius) 늘어나거나 뾰족한 컷에도 같은 무늬가 맞게 앉는다.
function brilliantFacets(outline, cx, cy, p, { table = 0.5, star = 0.76, sides = 8 } = {}) {
  const out = [];
  const r = (a) => rayRadius(outline, a, cx, cy);
  const at = (a, k) => [cx + Math.cos(a) * r(a) * k, cy + Math.sin(a) * r(a) * k];
  const A = (j) => Math.PI / 2 + (j / sides) * Math.PI * 2;      // 테이블 꼭짓점 방향
  const M = (j) => A(j) + Math.PI / sides;                       // 그 사이 방향
  for (let j = 0; j < sides; j++) {
    const T0 = at(A(j), table), T1 = at(A(j + 1), table);
    const S = at(M(j), star), Sp = at(M(j - 1), star);
    const G0 = at(A(j), 1), Gm = at(M(j), 1), G1 = at(A(j + 1), 1);
    // 위 거들 면 둘 — 가장 바깥, 조금 어둡게.
    out.push({ d: poly([S, G0, Gm]), fill: ramp(p, facetLight((A(j) + M(j)) / 2, -0.12)) });
    out.push({ d: poly([S, Gm, G1]), fill: ramp(p, facetLight((M(j) + A(j + 1)) / 2, -0.04)) });
    // 카이트 면 — 테이블 꼭짓점에서 거들까지.
    out.push({ d: poly([T0, Sp, G0, S]), fill: ramp(p, facetLight(A(j), 0.04)) });
    // 스타 면 — 테이블 변에 붙은 작은 삼각형, 가장 밝게.
    out.push({ d: poly([T0, S, T1]), fill: ramp(p, facetLight(M(j), 0.16)) });
  }
  const tablePts = Array.from({ length: sides }, (_, j) => at(A(j), table));
  out.push({ d: poly(tablePts), table: true });
  return out;
}

// 계단 컷 계열(에메랄드·트릴리언·원석) — 윤곽을 안쪽으로 몇 겹 줄인 띠를 변마다 사다리꼴로
// 잘라 칠한다. 바깥 띠일수록 기울기가 커서 대비가 세다.
function stepFacets(outline, cx, cy, p, ks) {
  const out = [];
  const rings = ks.map((k) => scalePts(outline, k, cx, cy));
  for (let ri = 0; ri < rings.length - 1; ri++) {
    const a = rings[ri], b = rings[ri + 1];
    const strength = 1 - ri / rings.length;
    for (let i = 0; i < a.length; i++) {
      const i1 = (i + 1) % a.length;
      const mx = (a[i][0] + a[i1][0]) / 2 - cx, my = (a[i][1] + a[i1][1]) / 2 - cy;
      const theta = Math.atan2(my, mx);
      out.push({ d: poly([a[i], a[i1], b[i1], b[i]]), fill: ramp(p, 0.5 + 0.42 * strength * Math.cos(theta - LIGHT)) });
    }
  }
  out.push({ d: poly(rings[rings.length - 1]), table: true });
  return out;
}

// 원석(브론즈) — 깎지 않은 덩어리. 가운데에서 비껴난 꼭대기 점에서 각 변으로 삼각면을 낸다.
function crystalFacets(outline, cx, cy, p) {
  const apex = [cx - 0.05, cy + 0.06];
  const out = [];
  for (let i = 0; i < outline.length; i++) {
    const a = outline[i], b = outline[(i + 1) % outline.length];
    const theta = Math.atan2((a[1] + b[1]) / 2 - cy, (a[0] + b[0]) / 2 - cx);
    out.push({ d: poly([apex, a, b]), fill: ramp(p, facetLight(theta, (i % 2) * 0.08 - 0.06)) });
  }
  return out;
}

// ── 엠블럼 한 장 ──────────────────────────────────────────────────────────
// rank: "브론즈" … "프로" / division: 1~5 또는 null(프로, 혹은 단계 표시 없이)
// opts.size: 한 변 픽셀 크기(정사각) / opts.id: 같은 화면에 여러 장 둘 때 구분할 접두사
//   — SVG의 gradient id가 문서 전체에서 유일해야 해서 필요하다(둘이 겹치면 한쪽 색이
//   다른 쪽 그라디언트를 쓴다).
// opts.mini: 방패·왕관·보석만 좁은 박스에 그린다(랭크 사다리 칩용).
export function rankEmblemSvg(rank, division, { size = 72, id = "re", mini = false } = {}) {
  const { view, defs, body } = buildEmblem(rank, division, id, mini);
  return `<svg class="rankEmblem" width="${size}" height="${size}" ` +
    `viewBox="${n(view.x)} ${n(view.y)} ${n(view.size)} ${n(view.size)}" ` +
    `role="img" aria-hidden="true" focusable="false">` +
    `<defs>${defs}</defs>${body}</svg>`;
}

// 같은 그림을 <symbol>로 — 문서에 한 번만 심어 두고 여러 곳에서 <use href="#symbolId">로
// 가리킨다. 리더보드 목록은 500줄까지 가는데, 줄마다 SVG 전체를 넣으면 문서가 수 MB로
// 불어난다(src/ui.js의 rankMiniEmblemHtml). 단계 표시가 없는 mini 판만 쓴다.
export function rankEmblemSymbol(rank, symbolId) {
  const { view, defs, body } = buildEmblem(rank, null, symbolId, true);
  return `<symbol id="${symbolId}" viewBox="${n(view.x)} ${n(view.y)} ${n(view.size)} ${n(view.size)}">` +
    `<defs>${defs}</defs>${body}</symbol>`;
}

function buildEmblem(rank, division, id, mini) {
  const spec = RANK_SPEC[rank] ?? RANK_SPEC.브론즈;
  const outline = CRESTS[spec.crest];
  const color = RANK_COLORS[rank] ?? RANK_COLORS.브론즈;
  const p = palette(color);
  const uid = `${id}-${rank}-${division ?? 0}${mini ? "-m" : ""}`;
  const url = (name) => `url(#${uid}-${name})`;
  const view = mini ? MINI_VIEW : VIEW;

  const back = [];   // 방패 뒤(광선·검·날개·월계수·고리 뒤쪽)
  const front = [];  // 방패 앞(왕관·보석·고리 앞쪽·반짝임·리본)

  // 0) 오라 — 뒤에서 번지는 랭크색 빛.
  const aura = mini ? 0 : AURA[rank] ?? 0;
  if (aura) back.push(`<circle cx="0" cy="${n(sy(0.05))}" r="1.55" fill="${url("aura")}" opacity="${n(aura / 0.56)}"/>`);

  // 1) 광선 — 방패 뒤에서 사방으로. 긴 것·짧은 것을 번갈아 두고, 끝으로 갈수록 사라진다.
  if (spec.rays && !mini) {
    const outer = rank === "프로" ? 1.52 : 1.36;
    const rays = [];
    for (let i = 0; i < spec.rays; i++) {
      const a = Math.PI / 2 + (i / spec.rays) * Math.PI * 2;
      const len = i % 2 === 0 ? outer : outer * 0.84;
      const w = i % 2 === 0 ? 0.05 : 0.034;
      const ux = Math.cos(a), uy = Math.sin(a), px = -uy, py = ux;
      rays.push(poly([[ux * 0.5 + px * w, uy * 0.5 + py * w], [ux * len, uy * len], [ux * 0.5 - px * w, uy * 0.5 - py * w]]));
    }
    back.push(`<path d="${rays.join("")}" fill="${url("ray")}"/>`);
  }

  // 2) 궤도 고리 — 뒤쪽 절반(방패 뒤). 앞쪽 절반은 아래 9)에서 방패 앞에 긋는다.
  const rings = mini ? [] : [
    { rx: 1.34, ry: 0.34, tilt: -0.3 },
    { rx: 1.44, ry: 0.25, tilt: 0.36 },
    { rx: 1.52, ry: 0.19, tilt: -0.07 },
  ].slice(0, spec.orbit);
  const ringArc = (ring, frontHalf) => {
    const deg = n(-ring.tilt * 180 / Math.PI);
    // 로컬 타원에서 아래쪽 절반(화면 쪽으로 기운 앞쪽)과 위쪽 절반(뒤쪽).
    const sweep = frontHalf ? 0 : 1;
    return `<path d="M${n(-ring.rx)},0A${n(ring.rx)},${n(ring.ry)} 0 0 ${sweep} ${n(ring.rx)},0" transform="rotate(${deg})"`;
  };
  rings.forEach((ring, i) => {
    back.push(`${ringArc(ring, false)} fill="none" stroke="${p.light}" stroke-width="${n(0.026 - i * 0.004)}" opacity="0.45"/>`);
  });

  // 3) 날개 — 큰 깃(뒷줄, 어둡게) 위에 덮깃(앞줄, 밝게). 아래 깃부터 그려 위 깃이 덮는다.
  if (spec.wings && !mini) {
    const feathers = wingFeathers(spec.wings);
    for (const layer of [0, 1]) {
      const row = feathers.filter((f) => f.layer === layer).reverse();
      for (const side of [1, -1]) {
        for (const f of row) {
          const at = placeAttr(f.x, f.y, f.angle, side === -1);
          // 뒷줄은 밝은 깃·어두운 깃을 번갈아 — 전부 어두우면 깃 두세 장짜리 날개가 뿔처럼 보인다.
          const fill = url(layer === 1 || f.i % 2 === 0 ? "feather" : "featherBack");
          back.push(`<path d="${poly(featherOutline(f.len, f.w))}"${at} fill="${fill}" stroke="${p.ink}" stroke-width="0.016" stroke-linejoin="round"/>`);
          // 깃대 — 뿌리에서 촉 쪽으로 가는 가는 선.
          back.push(`<path d="M${n(f.len * 0.08)},0L${n(f.len * 0.86)},${n(sy(f.w * 0.06))}"${at} ` +
            `stroke="${layer === 0 ? p.mid : p.hi}" stroke-width="0.014" stroke-linecap="round" opacity="${layer === 0 ? 0.7 : 0.6}"/>`);
        }
      }
    }
  }

  // 4) 교차한 검 — 듀얼·프로만. 칼끝이 위, 자루가 아래로 X자. 날개 앞에 그려야 칼끝이
  //    깃에 묻히지 않는다.
  if (spec.blades && !mini) {
    for (const side of [1, -1]) {
      const dir = Math.PI / 2 - side * BLADE.tilt; // 칼끝이 향하는 각
      const ux = Math.cos(dir), uy = Math.sin(dir);
      const at = (d, off = 0) => [ux * d - uy * off, BLADE.cy + uy * d + ux * off];
      const hw = BLADE.halfW;
      const blade = poly([at(-BLADE.guard, hw), at(BLADE.tip - 0.2, hw), at(BLADE.tip, 0), at(BLADE.tip - 0.2, -hw), at(-BLADE.guard, -hw)]);
      // 날의 위쪽 절반만 밝게 — 등날(능선)을 사이에 두고 한쪽은 빛을, 한쪽은 그늘을 받는다.
      const bladeLit = poly([at(-BLADE.guard, hw), at(BLADE.tip - 0.2, hw), at(BLADE.tip, 0), at(-BLADE.guard, 0)]);
      const guard = poly([at(-BLADE.guard + 0.05, 0.2), at(-BLADE.guard - 0.02, 0.23), at(-BLADE.guard - 0.06, 0.18),
        at(-BLADE.guard - 0.06, -0.18), at(-BLADE.guard - 0.02, -0.23), at(-BLADE.guard + 0.05, -0.2)]);
      const grip = poly([at(-BLADE.guard - 0.06, 0.04), at(-BLADE.hilt + 0.07, 0.035), at(-BLADE.hilt + 0.07, -0.035), at(-BLADE.guard - 0.06, -0.04)]);
      const [px, py] = at(-BLADE.hilt + 0.03);
      back.push(`<g stroke="${p.ink}" stroke-width="0.016" stroke-linejoin="round">` +
        `<path d="${blade}" fill="${p.mid}"/><path d="${bladeLit}" fill="${url("blade")}" stroke="none"/>` +
        `<path d="${grip}" fill="${p.deep}"/><path d="${guard}" fill="${url("metal")}"/>` +
        `<circle cx="${n(px)}" cy="${n(sy(py))}" r="0.062" fill="${url("metal")}"/></g>`);
    }
  }

  // 5) 월계수 — 방패 아래를 감싸는 줄기 + 바깥으로 돋는 잎.
  if (spec.laurel && !mini) {
    for (const side of [1, -1]) {
      const a0 = LAUREL_FROM, a1 = LAUREL_TO;
      const x0 = side * Math.cos(a0) * LAUREL_R, y0 = Math.sin(a0) * LAUREL_R;
      const x1 = side * Math.cos(a1) * LAUREL_R, y1 = Math.sin(a1) * LAUREL_R;
      back.push(`<path d="M${n(x0)},${n(sy(y0))}A${LAUREL_R},${LAUREL_R} 0 0 ${side === 1 ? 0 : 1} ${n(x1)},${n(sy(y1))}" ` +
        `fill="none" stroke="${p.mid}" stroke-width="0.03" stroke-linecap="round"/>`);
      for (const leaf of laurelLeaves()) {
        const at = placeAttr(leaf.x, leaf.y, leaf.angle, side === -1);
        back.push(`<path d="${poly(leafOutline(leaf.len, leaf.w))}"${at} fill="${url("leaf")}" stroke="${p.ink}" stroke-width="0.012"/>` +
          `<path d="M${n(leaf.len * 0.1)},0L${n(leaf.len * 0.82)},0"${at} stroke="${p.dark}" stroke-width="0.01" opacity="0.8"/>`);
      }
    }
  }

  // 6) 방패 — 어두운 뒤판 / 광택 나는 금속 테 / 파인 홈 / 어두운 법랑 바탕.
  const crest = (k) => poly(crestPolygon(outline, k));
  const fieldPath = crest(0.815);
  const shield = [];
  shield.push(`<path d="${crest(1.085)}" fill="${url("rim")}" stroke="${p.mid}" stroke-width="0.012"/>`);
  shield.push(`<path d="${crest(1)}" fill="${url("metal")}"/>`);
  shield.push(`<path d="${crest(0.985)}" fill="none" stroke="${url("rimLight")}" stroke-width="0.024"/>`);
  shield.push(`<path d="${crest(0.85)}" fill="${p.ink}"/>`);
  shield.push(`<path d="${fieldPath}" fill="${url("field")}"/>`);
  // 바탕 안쪽 장식 — 햇살 무늬(기요셰)와 안쪽 테두리 선. 큰 크기에서만 보이는 얕은 결이다.
  const inside = [];
  if (!mini) {
    const wedges = [];
    const count = 28;
    for (let i = 0; i < count; i += 2) {
      const a0 = (i / count) * Math.PI * 2, a1 = ((i + 1) / count) * Math.PI * 2;
      wedges.push(poly([[0, GEM_Y], [Math.cos(a0) * 1.4, GEM_Y + Math.sin(a0) * 1.4], [Math.cos(a1) * 1.4, GEM_Y + Math.sin(a1) * 1.4]]));
    }
    inside.push(`<path d="${wedges.join("")}" fill="${p.light}" opacity="0.06"/>`);
    inside.push(`<path d="${crest(0.72)}" fill="none" stroke="${p.light}" stroke-width="0.014" opacity="0.28"/>`);
  }
  // 안쪽 그림자(바탕이 테보다 파여 있다) + 위쪽 유리 광택.
  inside.push(`<path d="${fieldPath}" fill="none" stroke="#000000" stroke-width="0.09" opacity="0.45"/>`);
  inside.push(`<ellipse cx="-0.22" cy="${n(sy(0.86))}" rx="0.95" ry="0.62" fill="${url("gloss")}"/>`);
  shield.push(`<g clip-path="${url("clip")}">${inside.join("")}</g>`);

  // 듀얼 — 가운데를 가르는 밝은 이음선("맞선 둘").
  if (spec.crest === "twin") {
    shield.push(`<path d="${poly([[-0.03, 0.86], [0.03, 0.86], [0.03, -0.9], [-0.03, -0.9]])}" fill="${url("metal")}" stroke="${p.ink}" stroke-width="0.012"/>`);
  }

  // 7) 왕관 — 방패 윗변을 따라. 옆선이 휜 가시 끝에 구슬을 달고, 가운데 가시엔 작은 보석.
  if (spec.crown) {
    const spikes = crownSpikes(outline, spec.crown);
    // 받침 띠 — 바깥 가시 두 밑동을 방패 윗변을 따라 잇는다. 가시가 따로 박힌 못이 아니라
    // 한 덩어리 왕관으로 읽히게 하는 선이다.
    const span = crownSpan(outline) + 0.06;
    const bandPts = Array.from({ length: 13 }, (_, i) => {
      const x = -span + (i / 12) * 2 * span;
      return [x, topEdgeY(outline, x) - 0.02];
    });
    const bandD = `M${bandPts.map(([x, y]) => `${n(x)},${n(sy(y))}`).join("L")}`;
    front.push(`<path d="${bandD}" fill="none" stroke="${p.ink}" stroke-width="0.11" stroke-linecap="round" stroke-linejoin="round"/>` +
      `<path d="${bandD}" fill="none" stroke="${url("metal")}" stroke-width="0.075" stroke-linecap="round" stroke-linejoin="round"/>`);
    for (const s of spikes) {
      const shape = shiftPts(spikeOutline(s.halfW, s.h), s.x, s.y);
      front.push(`<path d="${poly(shape)}" fill="${url("metal")}" stroke="${p.ink}" stroke-width="0.016" stroke-linejoin="round"/>`);
      const orb = s.y + s.h + 0.035;
      front.push(`<circle cx="${n(s.x)}" cy="${n(sy(orb))}" r="${s.center ? 0.062 : 0.045}" fill="${s.center ? url("gemBall") : url("metal")}" stroke="${p.ink}" stroke-width="0.012"/>`);
    }
  }

  // 8) 보석 — 보석 모양을 따라가는 금속 베젤 + 발톱 구슬 넷 + 면을 나눠 칠한 컷 + 반짝임.
  const g = gemOutline(spec.gem);
  const gem = shiftPts(g, 0, GEM_Y);
  if (!mini) front.push(`<circle cx="0" cy="${n(sy(GEM_Y))}" r="0.78" fill="${url("gemGlow")}"/>`);
  // 헤일로는 작은 돌들이 이미 가장자리를 채우므로 베젤을 얇게 둔다(넓으면 다이얼처럼 보인다).
  // 헤일로는 작은 돌을 금속 판에 바로 박는다(실제 헤일로 반지처럼) — 작은 돌을 어두운 홈
  // 위에 띄우면 전화 다이얼처럼 보였다. 어두운 홈은 가운데 큰 돌 뒤에만 판다.
  if (spec.gem === "halo") {
    front.push(`<path d="${poly(scalePts(gem, 1.12, 0, GEM_Y))}" fill="${url("metal")}" stroke="${p.ink}" stroke-width="0.016"/>`);
    front.push(`<circle cx="0" cy="${n(sy(GEM_Y))}" r="0.335" fill="${p.ink}"/>`);
  } else {
    front.push(`<path d="${poly(scalePts(gem, 1.24, 0, GEM_Y))}" fill="${url("metal")}" stroke="${p.ink}" stroke-width="0.016"/>`);
    front.push(`<path d="${poly(scalePts(gem, 1.1, 0, GEM_Y))}" fill="${p.ink}"/>`);
  }
  const facets = spec.gem === "raw" ? crystalFacets(gem, 0, GEM_Y, p)
    : spec.gem === "step" ? stepFacets(gem, 0, GEM_Y, p, [1, 0.74, 0.5])
    : spec.gem === "trillion" ? null
    : spec.gem === "cabochon" ? null
    : spec.gem === "halo" ? brilliantFacets(shiftPts(gemOutline("brilliant").map(([x, y]) => [x * 0.75, y * 0.75]), 0, GEM_Y), 0, GEM_Y, p)
    : brilliantFacets(gem, 0, GEM_Y, p, spec.gem === "marquise" || spec.gem === "pear" ? { table: 0.46, star: 0.72 } : {});
  const gemParts = [];
  if (spec.gem === "cabochon") {
    // 둥근 돔 — 면 대신 둥근 명암 + 초승달 반사.
    gemParts.push(`<path d="${poly(gem)}" fill="${url("dome")}"/>`);
    gemParts.push(`<path d="M-0.24,${n(sy(GEM_Y + 0.1))}A0.27,0.24 0 0 1 0.12,${n(sy(GEM_Y + 0.26))}" fill="none" stroke="${p.hi}" stroke-width="0.04" stroke-linecap="round" opacity="0.8"/>`);
  } else if (spec.gem === "trillion") {
    // 트릴리언 둘 — 삼각 컷을 위아래로 맞세운다("맞선 둘" = 듀얼). 둘 사이에 어두운 틈.
    for (const up of [true, false]) {
      const tri = Array.from({ length: 3 }, (_, i) => {
        const a = Math.PI / 2 + (i / 3) * Math.PI * 2;
        return [Math.cos(a) * 0.31, GEM_Y + (up ? 0.13 : -0.13) + Math.sin(a) * 0.31 * (up ? 1 : -1)];
      });
      const ccw = up ? tri : tri.slice().reverse();
      const cy = GEM_Y + (up ? 0.13 : -0.13);
      for (const f of stepFacets(ccw, 0, cy, p, [1, 0.52])) {
        gemParts.push(`<path d="${f.d}" fill="${f.table ? url("table") : f.fill}"/>`);
      }
    }
  } else {
    for (const f of facets) gemParts.push(`<path d="${f.d}" fill="${f.table ? url("table") : f.fill}"/>`);
  }
  if (spec.gem === "halo") {
    // 헤일로 — 가운데 큰 돌을 작은 돌 열네 개가 둘러싼다(최상위만). 작은 돌은 금속 판에
    // 촘촘히 박는다(어두운 홈 위에 띄우면 전화 다이얼처럼 보였다). 작은 돌은 지름이 화면에서
    // 몇 픽셀이라 면을 나눠 봐야 보이지 않는다 — 빛나는 구슬 + 반짝점 하나로 그린다(면을
    // 나누면 이 SVG 하나가 70KB까지 불어났다).
    for (let i = 0; i < 14; i++) {
      const a = Math.PI / 2 + (i / 14) * Math.PI * 2;
      const x = Math.cos(a) * 0.44, y = GEM_Y + Math.sin(a) * 0.44;
      gemParts.push(`<circle cx="${n(x)}" cy="${n(sy(y))}" r="0.082" fill="${url("gemBall")}" stroke="${p.ink}" stroke-width="0.014"/>` +
        `<circle cx="${n(x - 0.025)}" cy="${n(sy(y + 0.025))}" r="0.018" fill="#ffffff" stroke="none"/>`);
    }
  }
  front.push(`<g stroke="${p.hi}" stroke-width="0.008" stroke-opacity="0.35" stroke-linejoin="round">${gemParts.join("")}</g>`);
  // 발톱 구슬 넷 — 베젤에서 보석 가장자리를 문다(헤일로는 작은 돌들이 그 자리다).
  for (let i = 0; i < (spec.gem === "halo" ? 0 : 4); i++) {
    const a = Math.PI / 4 + (i / 4) * Math.PI * 2;
    const r = rayRadius(g, a) * 1.1;
    front.push(`<circle cx="${n(Math.cos(a) * r)}" cy="${n(sy(GEM_Y + Math.sin(a) * r))}" r="${mini ? 0.05 : 0.04}" fill="${url("metal")}" stroke="${p.ink}" stroke-width="0.01"/>`);
  }
  // 반짝임 — 원석(브론즈)은 깎지 않은 돌이라 빛나지 않는다.
  if (spec.gem !== "raw") {
    const gr = rayRadius(g, LIGHT);
    const gx = Math.cos(LIGHT) * gr * 0.42, gy = GEM_Y + Math.sin(LIGHT) * gr * 0.42;
    front.push(`<path d="${starPath(gx, gy, mini ? 0.1 : 0.12)}" fill="#ffffff" opacity="0.9"/>`);
    front.push(`<circle cx="${n(gx + 0.1)}" cy="${n(sy(gy - 0.07))}" r="0.018" fill="#ffffff" opacity="0.7"/>`);
  }

  // 9) 궤도 고리 — 앞쪽 절반(방패 앞) + 고리를 타고 도는 작은 빛 구슬.
  rings.forEach((ring, i) => {
    front.push(`${ringArc(ring, true)} fill="none" stroke="${url("ring")}" stroke-width="${n(0.026 - i * 0.004)}"/>`);
    const a = 0.55 + i * 1.0; // 앞쪽 절반 위의 자리(로컬 각, 0~π가 앞쪽)
    const lx = Math.cos(a) * ring.rx, ly = Math.sin(a) * ring.ry; // SVG 로컬(아래가 +)
    const c = Math.cos(-ring.tilt), s = Math.sin(-ring.tilt);
    const bx = lx * c - ly * s, by = lx * s + ly * c;
    front.push(`<circle cx="${n(bx)}" cy="${n(by)}" r="${n(0.045 - i * 0.008)}" fill="${p.hi}"/>`);
  });

  // 10) 반짝임 — 엠블럼 둘레의 별(마스터 이상). 하나씩 다른 박자로 깜빡인다.
  if (spec.sparkle && !mini) {
    const spots = [[-1.26, 1.0, 0.13], [1.24, 1.22, 0.1], [1.44, -0.24, 0.11], [-1.4, -0.46, 0.085], [0.66, 1.5, 0.07], [-0.62, -1.42, 0.075]];
    spots.forEach(([x, y, s], i) => {
      front.push(`<path class="reTwinkle" style="animation-delay:${n(-i * 0.47)}s" d="${starPath(x, y, s)}" fill="${p.hi}"/>`);
    });
  }

  // 11) 단계(division) 리본 — 그 랭크의 단계 수만큼 홈을 파고 오른 단계까지 보석을 박는다.
  const total = DIVISIONS[rank] ?? 0;
  if (division && total && !mini) {
    const { gap, y, h, sag } = RIBBON;
    const halfW = (total - 1) * gap / 2 + RIBBON.pad;
    for (const side of [1, -1]) {
      // 제비꼬리 — 띠 뒤로 접혀 내려간 끝자락.
      const tail = [[halfW - 0.08, y + h - 0.02], [halfW + 0.3, y + h - 0.1], [halfW + 0.2, y - 0.04],
        [halfW + 0.33, y - h - 0.08], [halfW - 0.08, y - h + 0.02]].map(([x, yy]) => [x * side, yy]);
      front.push(`<path d="${poly(side === 1 ? tail : tail.slice().reverse())}" fill="${url("tail")}" stroke="${p.ink}" stroke-width="0.014" stroke-linejoin="round"/>`);
    }
    // 띠 — 가운데가 살짝 처진 활 모양.
    const band = `M${n(-halfW)},${n(sy(y + h))}Q0,${n(sy(y + h - sag * 2))} ${n(halfW)},${n(sy(y + h))}` +
      `L${n(halfW + 0.04)},${n(sy(y))}L${n(halfW)},${n(sy(y - h))}Q0,${n(sy(y - h - sag * 2))} ${n(-halfW)},${n(sy(y - h))}` +
      `L${n(-halfW - 0.04)},${n(sy(y))}Z`;
    front.push(`<path d="${band}" fill="${url("band")}" stroke="${url("metal")}" stroke-width="0.04" stroke-linejoin="round"/>`);
    for (let i = 0; i < total; i++) {
      const x = (i - (total - 1) / 2) * gap;
      const t = (x / halfW);
      const cy = y - sag * (1 - t * t); // 띠의 처짐을 따라 앉힌다
      const d = 0.085;
      front.push(`<path d="${poly([[x, cy + d], [x + d * 0.8, cy], [x, cy - d], [x - d * 0.8, cy]])}" fill="${p.ink}" stroke="${p.deep}" stroke-width="0.012"/>`);
      if (i < division) {
        const k = 0.074, c = [x, cy];
        const T = [x, cy + k], R = [x + k * 0.8, cy], B = [x, cy - k], L = [x - k * 0.8, cy];
        front.push(`<circle cx="${n(x)}" cy="${n(sy(cy))}" r="0.13" fill="${url("pipGlow")}"/>` +
          `<path d="${poly([T, c, L])}" fill="${p.hi}"/><path d="${poly([T, R, c])}" fill="${p.light}"/>` +
          `<path d="${poly([c, R, B])}" fill="${p.mid}"/><path d="${poly([L, c, B])}" fill="${p.base}"/>`);
      }
    }
  }

  // 그라디언트 — 랭크색 하나에서 명암만 뽑는다. 깃털·잎의 그라디언트는 조각의 로컬 상자를
  // 따라 돌므로(placeAttr) 왼쪽 거울상도 같은 판 하나로 된다.
  const lin = (name, [x1, y1, x2, y2], stops, extra = "") =>
    `<linearGradient id="${uid}-${name}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"${extra}>` +
    stops.map(([o, c, a = 1]) => `<stop offset="${o}" stop-color="${c}"${a < 1 ? ` stop-opacity="${a}"` : ""}/>`).join("") +
    `</linearGradient>`;
  const rad = (name, [cx, cy, r], stops, extra = "") =>
    `<radialGradient id="${uid}-${name}" cx="${cx}" cy="${cy}" r="${r}"${extra}>` +
    stops.map(([o, c, a = 1]) => `<stop offset="${o}" stop-color="${c}"${a < 1 ? ` stop-opacity="${a}"` : ""}/>`).join("") +
    `</radialGradient>`;
  const metalStops = [[0, p.hi], [0.2, p.light], [0.42, p.mid], [0.54, p.dark], [0.66, p.light], [0.84, p.mid], [1, p.dark]];
  const user = ' gradientUnits="userSpaceOnUse"';
  const allDefs = [
    lin("metal", [0.15, 0, 0.85, 1], metalStops),
    lin("rim", [0, 0, 0, 1], [[0, p.dark], [1, p.ink]]),
    lin("rimLight", [0, 0, 0, 1], [[0, "#ffffff", 0.75], [0.45, "#ffffff", 0.12], [1, "#ffffff", 0]]),
    rad("field", [0, n(sy(GEM_Y)), 1.05], [[0, p.mid], [0.42, p.deep], [1, p.ink]], user),
    lin("gloss", [0, 0, 0, 1], [[0, "#ffffff", 0.2], [0.55, "#ffffff", 0.04], [1, "#ffffff", 0]]),
    rad("aura", [0, n(sy(0.05)), 1.55], [[0, p.base, 0.55], [0.45, p.base, 0.16], [1, p.base, 0]], user),
    rad("ray", [0, 0, 1.52], [[0.3, "#ffffff", 0.9], [0.62, p.hi, 0.55], [1, p.light, 0]], user),
    lin("blade", [0, 0, 1, 1], [[0, "#ffffff"], [0.35, p.hi], [1, p.light]]),
    lin("feather", [0, 0, 1, 0], [[0, p.mid], [0.4, p.light], [0.78, p.hi], [1, p.light]]),
    lin("featherBack", [0, 0, 1, 0], [[0, p.deep], [0.55, p.dark], [1, p.mid]]),
    lin("leaf", [0, 0, 1, 0], [[0, p.mid], [0.6, p.light], [1, p.hi]]),
    rad("gemGlow", [0, n(sy(GEM_Y)), 0.78], [[0, p.light, 0.55], [0.5, p.base, 0.18], [1, p.base, 0]], user),
    lin("table", [0, 0, 1, 1], [[0, p.hi], [0.55, p.light], [1, p.base]]),
    rad("dome", ["0.38", "0.32", "0.75"], [[0, p.hi], [0.35, p.light], [0.75, p.base], [1, p.dark]]),
    rad("gemBall", ["0.35", "0.3", "0.8"], [[0, "#ffffff"], [0.35, p.light], [1, p.dark]]),
    // 고리 앞쪽 절반 — 양 끝은 밝고 가운데(보석 앞을 지나는 곳)는 흐리게. 가운데가 진하면
    // 보석 위로 선이 그어져 컷이 지저분해 보인다.
    lin("ring", [0, 0, 1, 0], [[0, p.hi, 0.95], [0.38, p.light, 0.3], [0.62, p.light, 0.3], [1, p.hi, 0.95]]),
    lin("tail", [0, 0, 0, 1], [[0, p.dark], [1, p.ink]]),
    lin("band", [0, 0, 0, 1], [[0, p.deep], [1, p.ink]]),
    rad("pipGlow", ["0.5", "0.5", "0.5"], [[0, p.light, 0.7], [1, p.base, 0]]),
    `<clipPath id="${uid}-clip"><path d="${fieldPath}"/></clipPath>`,
    // 그림자 — 엠블럼 전체가 바탕에서 살짝 떠 보이게. 단위가 viewBox라 크기를 따라간다.
    `<filter id="${uid}-shadow" x="-20%" y="-20%" width="140%" height="140%">` +
      `<feDropShadow dx="0" dy="0.05" stdDeviation="${mini ? 0.035 : 0.045}" flood-color="#000000" flood-opacity="0.55"/></filter>`,
  ];

  // 실제로 쓰인 정의만 싣는다 — 랭크마다 장식이 달라 안 쓰는 그라디언트가 많고(브론즈엔 날개·
  // 광선이 없다), 사다리·리더보드처럼 한 화면에 여러 장이 뜨면 그만큼 문서가 무거워진다.
  const body = `<g filter="${url("shadow")}">${back.join("")}${shield.join("")}${front.join("")}</g>`;
  const defs = allDefs.filter((d) => body.includes(`url(#${d.match(/id="([^"]+)"/)[1]})`)).join("");
  return { view, defs, body };
}
