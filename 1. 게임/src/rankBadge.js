// 랭크전 패널에 뜨는 티어 엠블럼(3D 배지). 무기 뷰모델(viewmodel.js)과 같은 이유로 전용
// 씬·카메라·렌더러를 따로 둔다 — 메인 게임 렌더러와 무관하고, 패널이 열려 있을 때만 그린다
// (start/stop으로 렌더 루프 자체를 껐다 켠다 — 안 보일 때 매 프레임 그리는 낭비를 막는다).
//
// ── 형태 전면 재설계 (사용자 요청 — "랭크도 좀 더 세련되게 티어 색깔은 그대로 모양만
//    리모델링 좀. 지금보다 훨씬 세련되보이게") ─────────────────────────────────────
// 전까지는 랭크마다 **플라톤 다면체 하나**(사면체·팔면체·12면체·20면체·토러스 노트…)를
// 랭크색으로 칠해 받침 위에 띄우고 빙빙 돌렸다. 색은 랭크마다 달랐지만 모양이 "기하 도형"
// 이어서, 게임 랭크 엠블럼이라기보다 지오메트리 견본처럼 보였다. 그래서 **색은 하나도
// 건드리지 않고(RANK_COLORS 그대로) 형태 언어 자체를 엠블럼(크레스트)으로 바꿨다**:
//
//   1. 10개 랭크가 같은 골격을 공유한다 — **모따기한 방패판(크레스트) + 가운데 물린 보석 +
//      양옆 장식**. 랭크가 오를수록 방패 윤곽이 날카로워지고 장식(날개·광선·왕관·고리)이
//      한 겹씩 늘어난다. 한 집안처럼 보이면서 등급 차이가 실루엣만으로 읽힌다.
//   2. 판은 전부 `ExtrudeGeometry`의 **베벨(모따기)**로 만든다 — 테두리가 빛을 받아
//      금속처럼 번쩍인다. 다면체 원형(primitive)에는 없던 "깎아 만든 물건" 느낌의 핵심.
//   3. 보석은 **실제 세공 컷 단면**을 돌려 만든다(`LatheGeometry` + flatShading) —
//      테이블·크라운·거들·퍼빌리언이 있는 라운드 브릴리언트, 계단 컷(에메랄드), 마퀴즈,
//      페어, 트릴리언… 랭크 이름에 맞는 컷을 쓰고 금속 베젤과 발톱(prong)으로 물려 둔다.
//   4. **환경맵을 만들어 쓴다**(작은 스튜디오 씬 → PMREM). 반사할 환경이 생겼으니
//      금속성(metalness)을 0.9 넘게 올릴 수 있고, 그래서 테두리가 진짜 금속으로 보인다.
//      환경맵을 못 만든 경우엔 금속성을 0.55로 낮춘다 — 반사할 게 없으면 검게 나오니까
//      (예전 이 파일의 "0.6 상한"이 그 이유였고, 이제 환경맵이 그 제약을 풀어 준다).
//   5. 받침(플린스)을 없애고 **정면을 보는 엠블럼**으로 세웠다. 한 바퀴씩 돌지 않고 좌우로
//      천천히 흔들리기만 한다 — 그래야 윤곽과 단계 표시가 늘 읽힌다. 단계(division)는
//      받침 위 구슬 대신 크레스트 아래 **리본에 박힌 보석** 개수로 보여준다.
//
// 색은 여전히 src/ranks.js의 RANK_COLORS 하나에서만 나온다 — 랭크전 패널의 점수 바·라벨·
// 테두리 색(src/ui.js의 --rank-color)과 항상 같다. 한 색에서 네 단계 톤(깊은 그늘 / 본판 /
// 밝은 테 / 보석)을 뽑아 쓰기 때문에 단색 덩어리로 보이지 않으면서 랭크색은 그대로다.
//
// ── 한 번 더 다듬음 (사용자 요청 — "랭크 티어들도 디자인을 훨씬 더 세련되게") ──────────
// 2D 엠블럼(rankEmblem.js)을 다시 그리면서 3D도 같은 모양 데이터로 맞췄고, 그 과정에서
// 눈에 띄던 결함 둘을 고쳤다:
//   - **돌려 깎은 보석(브릴리언트·오벌·카보숑·헤일로·리본 보석)이 속이 뒤집혀 있었다.**
//     LatheGeometry는 단면 점이 아래→위로 가야 겉면이 바깥을 보는데 위→아래로 적혀 있어서,
//     앞면이 잘려 나가고 뒤쪽 안벽만 보였다 — 보석 자리가 검은 구멍처럼 보인 이유다.
//     단면을 아래→위로 다시 적었다.
//   - **방패 안쪽 본판이 테 판 뒤에 통째로 가려져 있었다.** 테가 가운데까지 꽉 찬 판이라
//     본판 앞면이 그 뒤에 숨었다. 테를 가운데가 뚫린 고리 판으로 바꿔, 파인 자리에 어두운
//     법랑(래커 광택) 본판과 안쪽 새김선이 보이게 했다.
// 그리고 방패 모서리를 둥글리고(rankCrest.js의 crestPolygon), 베젤이 보석 모양을 따라가게
// 하고(gemOutline), 날개(큰 깃 + 덮깃)·월계수(줄기 + 잎)·왕관(받침 띠 + 구슬)·검(날밑·자루·
// 폼멜)·단계 리본(단계 수만큼 홈)의 자리를 2D와 같은 함수에서 받는다.
import * as THREE from "three";
import { RANK_COLORS, RANK_TIERS } from "./ranks.js";
// 방패 윤곽·보석 윤곽·장식 자리·랭크별 모양 사양은 2D 엠블럼(rankEmblem.js)과 공유한다
// — rankCrest.js 참고.
import {
  CRESTS, RANK_SPEC, GEM_Y, BLADE, RIBBON, LAUREL_R, LAUREL_FROM, LAUREL_TO,
  crestPolygon, gemOutline, wingFeathers, featherOutline, laurelLeaves, leafOutline,
  crownSpikes, crownSpan, spikeOutline, topEdgeY,
  lowerWingFeathers, fourStarOutline, PRISM_HUES,
} from "./rankCrest.js";

// 재질 느낌(3D 전용) — 랭크마다 다르게 둔다. 금속(브론즈/실버/골드)은 거칠기를 높게,
// 보석(루비/에메랄드/다이아)은 낮게. 상위 랭크는 기본 발광(glow)을 세게 둬서 "위로
// 갈수록 빛난다"가 느껴지게 했다(문서 미기재 — 설계 결정). 모양 사양은 rankCrest.js의
// RANK_SPEC에 있고, 여기엔 셰이딩 값만 둔다.
//
// metalness를 0.9 넘게 줄 수 있는 건 이 씬에 환경맵이 있기 때문이다(아래 makeEnvironment)
// — 환경맵이 없으면 반사할 게 없어 오히려 검게 나오므로 makeMaterials가 0.55로 낮춘다.
const RANK_FINISH = {
  브론즈: { metalness: 0.78, roughness: 0.52, gemRoughness: 0.34, glow: 0.22, trimMix: 0.26 },
  실버: { metalness: 0.92, roughness: 0.26, gemRoughness: 0.14, glow: 0.26, trimMix: 0.40 },
  골드: { metalness: 0.95, roughness: 0.20, gemRoughness: 0.12, glow: 0.30, trimMix: 0.42 },
  루비: { metalness: 0.88, roughness: 0.24, gemRoughness: 0.06, glow: 0.38, trimMix: 0.42 },
  에메랄드: { metalness: 0.88, roughness: 0.24, gemRoughness: 0.06, glow: 0.38, trimMix: 0.42 },
  다이아: { metalness: 0.90, roughness: 0.18, gemRoughness: 0.04, glow: 0.44, trimMix: 0.48 },
  신화: { metalness: 0.86, roughness: 0.22, gemRoughness: 0.05, glow: 0.52, trimMix: 0.46 },
  마스터: { metalness: 0.90, roughness: 0.22, gemRoughness: 0.05, glow: 0.56, trimMix: 0.46 },
  듀얼: { metalness: 0.94, roughness: 0.18, gemRoughness: 0.05, glow: 0.52, trimMix: 0.46 },
  프로: { metalness: 0.96, roughness: 0.14, gemRoughness: 0.03, glow: 0.62, trimMix: 0.55 },
  // 제니스 — 금속 · 깃 · 고리가 박막 간섭(iridescence)으로 보는 각도마다 분홍 → 보라 → 하늘로 흐른다(makeMaterials의 prism).
  제니스: { metalness: 0.9, roughness: 0.14, gemRoughness: 0.02, glow: 0.8, trimMix: 0.62 },
};

const WHITE = new THREE.Color(0xffffff);
const SHADE = new THREE.Color(0x0d1017); // 그늘 톤을 섞을 기준 어둠

const CORE_Y = 0.0;
const SPARKLE_COUNT = 16;

// 랭크별 단계 수(브론즈 3 … 듀얼 5, 프로 0) — 리본에 팔 홈의 개수다(2D와 같다).
const DIVISIONS = RANK_TIERS.reduce((acc, tier) => {
  if (tier.division) acc[tier.rank] = Math.max(acc[tier.rank] ?? 0, tier.division);
  return acc;
}, {});

// #rrggbb 두 색을 화면 색(sRGB) 그대로 t 비율로 섞는다 — 2D(rankEmblem.js)의 mix와 같다.
function mixHex(a, b, t) {
  const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
  const ch = (shift) => {
    const va = (pa >> shift) & 255, vb = (pb >> shift) & 255;
    return Math.round(va + (vb - va) * t);
  };
  return `#${[ch(16), ch(8), ch(0)].map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}

// 방패 본판에 입힐 그림 — 2D(rankEmblem.js)의 바탕과 같다: 보석 자리(가운데에서 GEM_Y 위)를
// 중심으로 랭크색 → 깊은 그늘 → 거의 검정으로 번지는 원형 그라디언트 + 14갈래 햇살 무늬 +
// 테 바로 안쪽의 그림자(본판이 테보다 파여 있다는 느낌 — 2D의 안쪽 그림자와 같다). 조명이
// 한 번 더 밝혀 주므로 2D보다 한 단계 어둡게 섞는다.
// 색은 화면 색(sRGB)에서 섞어 2D와 같은 톤이 나오게 한다. 본판의 UV는 ExtrudeGeometry가
// 모양 좌표(x, y) 그대로 주므로, 텍스처의 repeat/offset으로 [-FIELD_UV, FIELD_UV] 범위를
// 그림 한 장에 맞춘다.
const FIELD_UV = 1.1;
function makeFieldTexture(hex, outline, sky = false) {
  if (typeof document === "undefined") return null;
  const size = sky ? 512 : 256;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const g = canvas.getContext("2d");
  const toPx = (v) => ((v + FIELD_UV) / (FIELD_UV * 2)) * size;
  const cx = toPx(0), cy = size - toPx(GEM_Y);
  const r = (1.05 / (FIELD_UV * 2)) * size;
  if (sky) {
    drawSky(g, size, toPx, cx, cy);
  } else {
    const grad = g.createRadialGradient(cx, cy, 0, cx, cy, r);
    grad.addColorStop(0, mixHex(hex, "#0d1017", 0.38));
    grad.addColorStop(0.42, mixHex(hex, "#0d1017", 0.84));
    grad.addColorStop(1, mixHex(hex, "#0d1017", 0.95));
    g.fillStyle = grad;
    g.fillRect(0, 0, size, size);
    g.fillStyle = mixHex(hex, "#ffffff", 0.38);
    g.globalAlpha = 0.07;
    const count = 28;
    for (let i = 0; i < count; i += 2) {
      const a0 = (i / count) * Math.PI * 2, a1 = ((i + 1) / count) * Math.PI * 2;
      g.beginPath();
      g.moveTo(cx, cy);
      g.lineTo(cx + Math.cos(a0) * size, cy - Math.sin(a0) * size);
      g.lineTo(cx + Math.cos(a1) * size, cy - Math.sin(a1) * size);
      g.closePath();
      g.fill();
    }
  }
  // 테 안쪽 그림자 — 테 구멍 윤곽(0.86)을 굵고 흐린 검은 선으로 한 번 긋는다.
  g.globalAlpha = 0.7;
  g.strokeStyle = "#000000";
  g.lineWidth = (0.09 / (FIELD_UV * 2)) * size;
  g.shadowColor = "#000000";
  g.shadowBlur = (0.06 / (FIELD_UV * 2)) * size;
  g.beginPath();
  crestPolygon(outline, 0.86).forEach(([x, y], i) => (i ? g.lineTo(toPx(x), size - toPx(y)) : g.moveTo(toPx(x), size - toPx(y))));
  g.closePath();
  g.stroke();
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.repeat.set(1 / (FIELD_UV * 2), 1 / (FIELD_UV * 2));
  tex.offset.set(0.5, 0.5);
  return tex;
}

// 제니스의 밤하늘(2D의 skyField와 같은 그림) — 보석 뒤의 분홍 · 보라 빛이 깊은 남색으로 가라앉고, 성운 셋 ·
// 흩뿌린 별 · 보석 아래 별자리(선으로 이은 별 다섯)와 위 두 귀의 짧은 별자리를 얹는다.
function drawSky(g, size, toPx, cx, cy) {
  const unit = size / (FIELD_UV * 2);
  const grad = g.createRadialGradient(cx, cy, 0, cx, cy, 1.12 * unit);
  grad.addColorStop(0, "#8a3aa0");
  grad.addColorStop(0.28, "#3a1a6e");
  grad.addColorStop(0.62, "#170f3c");
  grad.addColorStop(1, "#06071a");
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  const blob = (x, y, rx, ry, rot, color, alpha) => {
    g.save();
    g.translate(toPx(x), size - toPx(y));
    g.rotate(rot);
    g.scale(1, ry / rx);
    const rg = g.createRadialGradient(0, 0, 0, 0, 0, rx * unit);
    rg.addColorStop(0, color);
    rg.addColorStop(1, "rgba(0,0,0,0)");
    g.globalAlpha = alpha;
    g.fillStyle = rg;
    g.beginPath();
    g.arc(0, 0, rx * unit, 0, Math.PI * 2);
    g.fill();
    g.restore();
  };
  blob(-0.3, -0.46, 0.62, 0.24, 0.38, "#ff8fe0", 0.42);
  blob(0.38, -0.74, 0.5, 0.2, -0.49, "#8fe9ff", 0.32);
  blob(0.46, 0.62, 0.34, 0.14, -0.61, "#8fe9ff", 0.32);
  let seed = 0x2e417;
  const rnd = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  g.fillStyle = "#ffffff";
  for (let i = 0; i < 46; i++) {
    const x = (rnd() * 2 - 1) * 0.8, y = -1.0 + rnd() * 1.86;
    const rr = 0.005 + rnd() * rnd() * 0.016;
    g.globalAlpha = 0.35 + rnd() * 0.6;
    g.beginPath();
    g.arc(toPx(x), size - toPx(y), rr * unit, 0, Math.PI * 2);
    g.fill();
  }
  const groups = [
    [[-0.44, -0.4], [-0.22, -0.58], [0.04, -0.5], [0.24, -0.66], [0.1, -0.86]],
    [[-0.66, 0.6], [-0.5, 0.72], [-0.56, 0.42]],
    [[0.56, 0.66], [0.68, 0.46]],
  ];
  for (const pts of groups) {
    g.globalAlpha = 0.5;
    g.strokeStyle = "#cfe6ff";
    g.lineWidth = 0.009 * unit;
    g.beginPath();
    pts.forEach(([x, y], i) => (i ? g.lineTo(toPx(x), size - toPx(y)) : g.moveTo(toPx(x), size - toPx(y))));
    g.stroke();
    g.globalAlpha = 1;
    pts.forEach(([x, y], i) => {
      const s = (i === 0 ? 0.05 : 0.036) * unit;
      const px = toPx(x), py = size - toPx(y);
      g.fillStyle = "#ffffff";
      g.beginPath();
      fourStarOutline(s, 0.16).forEach(([sx, sy2], k) => (k ? g.lineTo(px + sx, py - sy2) : g.moveTo(px + sx, py - sy2)));
      g.closePath();
      g.fill();
    });
  }
  g.globalAlpha = 1;
}

// 부드럽게 번지는 빛 한 장(가산 혼합 판에 입힌다) — 가운데에서 바깥으로 stops 색이 옅어진다. streak이면 가로 · 세로로
// 가는 빛줄기(렌즈 플레어)를 함께 긋는다(천정의 별).
function makeGlowTexture(stops, streak = false) {
  if (typeof document === "undefined") return null;
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const g = canvas.getContext("2d");
  const c = size / 2;
  const rg = g.createRadialGradient(c, c, 0, c, c, c);
  for (const [o, col] of stops) rg.addColorStop(o, col);
  g.fillStyle = rg;
  g.fillRect(0, 0, size, size);
  if (streak) {
    for (const [w, h, a] of [[c * 0.92, size * 0.012, 0.95], [size * 0.012, c * 0.36, 0.8]]) {
      const lg = w > h ? g.createLinearGradient(c - w, 0, c + w, 0) : g.createLinearGradient(0, c - h, 0, c + h);
      lg.addColorStop(0, "rgba(255,255,255,0)");
      lg.addColorStop(0.5, `rgba(255,255,255,${a})`);
      lg.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = lg;
      g.beginPath();
      g.ellipse(c, c, w, h, 0, 0, Math.PI * 2);
      g.fill();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// 가산 혼합 판 — 빛만 더하고 깊이는 쓰지 않는다(뒤에 둔 판이 앞 부품을 가리지 않는다).
function glowPlane(tex, w, h = w, opacity = 1) {
  const mat = new THREE.MeshBasicMaterial({
    map: tex, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
}

// 나침반 별(제니스의 보석) — 가운데가 솟은 여덟 갈래 별을 면마다 따로 깎는다(flatShading). 둘레 점은 갈래 끝 ·
// 골이 번갈아 나오므로, 앞 꼭짓점과 이웃한 둘레 점 둘로 만든 삼각형이 곧 능선 한쪽 면이다. 얇은 거들 띠와 낮은
// 뒷면까지 닫는다. 면마다 진주빛 오로라 네 색을 정점색으로 칠한다(2D의 starFacets와 같은 차례).
function starGemGeometry(outline, apex = 0.17, girdle = 0.025, back = 0.09) {
  const pos = [];
  const col = [];
  const tint = (k, lift) => {
    const c = new THREE.Color(PRISM_HUES[k % 4]).lerp(WHITE, lift);
    return [c.r, c.g, c.b];
  };
  const tri = (a, b, c, rgb) => {
    pos.push(...a, ...b, ...c);
    col.push(...rgb, ...rgb, ...rgb);
  };
  const count = outline.length;
  const top = [0, 0, apex], bottom = [0, 0, -back];
  for (let i = 0; i < count; i++) {
    const [x0, y0] = outline[i];
    const [x1, y1] = outline[(i + 1) % count];
    const f0 = [x0, y0, girdle], f1 = [x1, y1, girdle];
    const b0 = [x0, y0, -girdle], b1 = [x1, y1, -girdle];
    const arm = Math.floor(i / 2);
    // 둘레 i가 갈래 끝(짝수)이면 이 면은 능선의 반시계 쪽, 골(홀수)이면 시계 쪽이다.
    const rgb = i % 2 === 0 ? tint(arm, 0.32) : tint(arm + 2, 0.18);
    tri(top, f0, f1, rgb);
    tri(f0, b0, b1, rgb);
    tri(f0, b1, f1, rgb);
    tri(bottom, b1, b0, tint(arm + 1, 0.1));
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  geo.computeVertexNormals();
  return geo;
}

// ── 2D 윤곽 만들기 ────────────────────────────────────────────────────────

// 점 목록(수학 좌표) → 닫힌 Shape. 윤곽 점은 rankCrest.js가 만들고, 그 함수들이 같은 점을
// 두 번 내지 않게 보장한다(두 번 나오면 길이 0인 변이 생겨 베벨 법선이 깨진다).
function polyShape(pts) {
  const s = new THREE.Shape();
  s.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) s.lineTo(pts[i][0], pts[i][1]);
  s.closePath();
  return s;
}

// 가운데가 뚫린 고리 판 — 방패 테·새김선처럼 안쪽이 보여야 하는 판에 쓴다.
function ringShape(outer, inner) {
  const s = polyShape(outer);
  s.holes.push(new THREE.Path(inner.map(([x, y]) => new THREE.Vector2(x, y))));
  return s;
}

const scalePts = (pts, k) => pts.map(([x, y]) => [x * k, y * k]);

// 가로로 긴 직사각형(모서리를 조금 자른 형태). 이음선·날밑처럼 얇고 긴 판에 쓴다.
function barShape(halfW, halfH, chamfer = 0) {
  return polyShape([
    [-halfW + chamfer, halfH], [halfW - chamfer, halfH], [halfW, halfH - chamfer], [halfW, -halfH + chamfer],
    [halfW - chamfer, -halfH], [-halfW + chamfer, -halfH], [-halfW, -halfH + chamfer], [-halfW, halfH - chamfer],
  ]);
}

// 단계 리본의 띠 — 가운데가 살짝 처진 활 모양(2D와 같은 곡선).
function ribbonBandShape(halfW, y, h, sag) {
  const s = new THREE.Shape();
  s.moveTo(-halfW, y + h);
  s.quadraticCurveTo(0, y + h - sag * 2, halfW, y + h);
  s.lineTo(halfW + 0.04, y);
  s.lineTo(halfW, y - h);
  s.quadraticCurveTo(0, y - h - sag * 2, -halfW, y - h);
  s.lineTo(-halfW - 0.04, y);
  s.closePath();
  return s;
}

// 팔각형(에메랄드 계단 컷의 한 단) — 직사각형의 네 귀를 자른 형태 그대로다.
function octagonShape(w, h, cut) {
  return polyShape([[-w + cut, h], [w - cut, h], [w, h - cut], [w, -h + cut], [w - cut, -h], [-w + cut, -h], [-w, -h + cut], [-w, h - cut]]);
}

// 트릴리언 컷(듀얼) — 삼각형. up이 false면 뒤집어서 두 개를 맞세운다.
function trillionShape(r, up) {
  const sign = up ? 1 : -1;
  return polyShape(Array.from({ length: 3 }, (_, i) => {
    const a = Math.PI / 2 + (i / 3) * Math.PI * 2;
    return [Math.cos(a) * r, Math.sin(a) * r * sign];
  }));
}

// ── 3D 만들기 ─────────────────────────────────────────────────────────────

// 2D 윤곽 → 테두리를 모따기한 판. 이 배지의 "깎아 만든 물건" 느낌은 거의 전부 여기서 나온다.
// 베벨 크기는 윤곽의 가장 얇은 부분보다 작아야 한다 — 크면 모따기면이 서로 뚫고 지나간다.
// z 범위는 [-bevel, depth+bevel]로 나오므로 depth/2만큼 당겨 z=0에 가운데를 맞춘다
// (x·y는 건드리지 않는다 — geometry.center()를 쓰면 좌우 비대칭 부품의 위치가 틀어진다).
function plate(shape, mat, { depth = 0.12, bevel = 0.028, curveSegments = 16 } = {}) {
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth, curveSegments, steps: 1,
    bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelOffset: 0, bevelSegments: 2,
  });
  geo.translate(0, 0, -depth / 2);
  return new THREE.Mesh(geo, mat);
}

// 보석 세공 단면을 Y축으로 돌려 깎은 면을 만든다. segments가 적을수록 면이 크고 또렷하다
// (라운드 브릴리언트는 16, 거친 컷은 8). 재질의 flatShading과 짝이어야 면이 살아난다.
function lathe(points, segments) {
  return new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), segments);
}

// 라운드 브릴리언트 단면 — 깊은 퍼빌리언(아래 끝) → 거들(허리) → 비스듬한 크라운 → 평평한
// 테이블. 실제 보석 세공의 비율 그대로라, 돌려 깎으면 다이아몬드 실루엣이 그냥 나온다.
// **점은 아래→위 순서여야 한다** — LatheGeometry는 이 순서로 겉면 방향을 정해서, 거꾸로
// 적으면 겉면이 안쪽을 보고 앞면이 잘려 나간다(예전에 보석이 검은 구멍처럼 보인 이유).
function brilliantProfile(r) {
  return [
    [0, -r * 1.02], [r * 0.40, -r * 0.62], [r, 0], [r, r * 0.07],
    [r * 0.52, r * 0.30], [0, r * 0.30],
  ];
}

// 카보숑(실버) — 위는 둥근 돔, 아래는 평평하게 받친 가장 단순한 가공. 역시 아래→위.
function cabochonProfile(r) {
  const pts = [[0, -r * 0.14], [r * 0.9, -r * 0.14]];
  for (let i = 5; i >= 0; i--) {
    const a = (i / 5) * (Math.PI / 2);
    pts.push([Math.sin(a) * r, Math.cos(a) * r * 0.66]);
  }
  return pts;
}

export function createRankBadge(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

  const scene = new THREE.Scene();
  // 엠블럼이 정면을 보고 서 있으니 화각을 좁게(40°) 두고 멀리서 본다 — 원근이 덜 과장돼
  // 윤곽이 도장처럼 또렷하게 읽힌다. 세로 ±1.93까지 들어오므로 가장 큰 프로(왕관·광선
  // 포함 ±1.57, 날개 끝 ±1.5)도 흔들릴 때까지 담긴다 — 예전엔 ±2.26으로 멀리 잡아 패널에서
  // 엠블럼이 작아 보였다.
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 30);
  camera.position.set(0, 0.06, 5.3);
  camera.lookAt(0, 0, 0);

  // 작은 스튜디오 씬을 PMREM으로 구워 환경맵으로 쓴다 — 반사할 환경이 생기면 금속성을
  // 높게 줄 수 있고(아래 metalness 0.78~0.96), 모따기한 테두리에 길게 흐르는 하이라이트가
  // 생긴다. 실패하면(구형 GPU·컨텍스트 문제) 환경맵 없이 가고 금속성만 낮춘다.
  const envMap = makeEnvironment(renderer);
  if (envMap) scene.environment = envMap;
  const hasEnv = Boolean(envMap);
  let prismEnvMap; // 제니스용 환경맵 — 처음 제니스를 그릴 때 한 번 굽는다(undefined = 아직, null = 실패)

  // 환경맵이 간접광을 거의 다 맡으므로 주변광은 낮게 — 높으면 면 대비가 사라져 납작해진다.
  scene.add(new THREE.AmbientLight(0xffffff, hasEnv ? 0.32 : 0.62));
  const key = new THREE.DirectionalLight(0xffffff, 1.25);
  key.position.set(2.2, 3, 4.2);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x8fb0ff, 0.55);
  rim.position.set(-2.6, -0.6, -3);
  scene.add(rim);
  // 아래에서 올려주는 약한 보조광 — 리본과 아래 꼭지가 통째로 검게 뭉쳐 보이지 않게 한다.
  const fill = new THREE.DirectionalLight(0xffffff, 0.32);
  fill.position.set(0, -2.4, 1.8);
  scene.add(fill);
  // 랭크색 점광원 — 배지 주변 공기가 그 랭크 색으로 물든다. 색은 buildBadge가 바꾼다.
  const tint = new THREE.PointLight(0xffffff, 1.7, 8);
  tint.position.set(0, 0.3, 1.9);
  scene.add(tint);

  // 엠블럼 본체 — 좌우로 천천히 흔들리기만 한다(한 바퀴 돌지 않는다).
  const core = new THREE.Group();
  core.position.y = CORE_Y;
  scene.add(core);
  // 궤도 고리·반짝임 — 본체와 다른 방향·속도로 돈다.
  const orbit = new THREE.Group();
  orbit.position.y = CORE_Y;
  scene.add(orbit);

  let sparkles = [];
  let animated = []; // 매 프레임 userData.tick(t)을 부를 부품(제니스의 천정의 별 · 오로라 빛)
  let rafId = null;
  let shownKey = null; // 같은 티어를 다시 요청하면 다시 만들지 않는다(사다리 호버 대비)

  // ── 환경맵 ──────────────────────────────────────────────────────────────
  // 어두운 방 + 소프트박스 세 개. 위는 흰 큰 광원(테두리에 흐르는 하이라이트), 좌우는
  // 차갑고 따뜻한 작은 광원 — 금속 반사에 두 색이 섞여야 단색 덩어리로 안 보인다.
  // MeshBasicMaterial의 색은 1을 넘겨도 되고(HDR), PMREM이 그 밝기를 그대로 굽는다.
  // prism이면 제니스용 — 같은 방에 소프트박스 색만 오로라(왼쪽 하늘빛 · 오른쪽 분홍 · 바닥 보라 · 뒤 샴페인)로 바꾼다.
  // 진주색 금속이 이 색들을 비춰, 배지가 흔들릴 때마다 테를 따라 분홍 → 보라 → 하늘이 흐른다.
  function makeEnvironment(r, prism = false) {
    let pmrem = null;
    const scrap = [];
    try {
      const envScene = new THREE.Scene();
      const addBox = (w, h, d, pos, rgb) => {
        const geo = new THREE.BoxGeometry(w, h, d);
        const mat = new THREE.MeshBasicMaterial();
        mat.color.setRGB(rgb[0], rgb[1], rgb[2]);
        const mesh = new THREE.Mesh(geo, mat);
        mesh.position.set(pos[0], pos[1], pos[2]);
        envScene.add(mesh);
        scrap.push(geo, mat);
        return mesh;
      };
      // 방 — 안쪽 면만 보이게 뒤집은 큰 상자.
      const roomGeo = new THREE.BoxGeometry(14, 14, 14);
      const roomMat = new THREE.MeshBasicMaterial({ side: THREE.BackSide });
      roomMat.color.setRGB(0.03, 0.035, 0.05);
      envScene.add(new THREE.Mesh(roomGeo, roomMat));
      scrap.push(roomGeo, roomMat);
      if (prism) {
        addBox(7, 0.3, 7, [0, 5.4, 0], [5.0, 4.6, 5.4]);      // 위 — 아주 옅은 라일락빛 흰색
        addBox(0.3, 5, 5, [-5, 0.4, 1.6], [0.7, 2.6, 3.6]);   // 왼쪽 — 하늘빛
        addBox(0.3, 5, 5, [5, -0.2, 1.2], [3.8, 1.1, 2.9]);   // 오른쪽 — 분홍
        addBox(5, 0.3, 5, [0, -5.2, 0], [1.3, 0.7, 2.6]);     // 바닥 — 보라
        addBox(4, 4, 0.3, [0, 0.5, 5.4], [2.6, 2.2, 1.3]);    // 앞(카메라 쪽) — 샴페인, 정면 면에 비친다
      } else {
        addBox(7, 0.3, 7, [0, 5.4, 0], [5.2, 5.2, 5.2]);      // 위 큰 소프트박스
        addBox(0.3, 5, 5, [-5, 0.4, 1.6], [0.9, 1.3, 3.0]);   // 왼쪽 — 차가운 쪽
        addBox(0.3, 5, 5, [5, -0.2, 1.2], [3.0, 2.0, 1.0]);   // 오른쪽 — 따뜻한 쪽
        addBox(5, 0.3, 5, [0, -5.2, 0], [0.5, 0.55, 0.7]);    // 바닥 반사
      }
      pmrem = new THREE.PMREMGenerator(r);
      const texture = pmrem.fromScene(envScene, 0.035).texture;
      return texture;
    } catch (err) {
      console.warn("[rankBadge] 환경맵을 만들지 못해 금속성을 낮춰 그립니다", err);
      return null;
    } finally {
      for (const item of scrap) item.dispose?.();
      pmrem?.dispose();
    }
  }

  // 그룹 하나를 비우고 그 안의 모든 지오메트리/재질을 해제한다. 랭크 사다리에서 커서를
  // 옮길 때마다 setTier가 불려 다시 만들기 때문에, 중첩된 자식까지 빠뜨리지 않고 지운다.
  // (scene.environment는 재질이 아니라 씬에 걸려 있어 여기서 해제되지 않는다 — 한 번
  // 구워서 배지가 살아 있는 동안 계속 쓴다.)
  function clearGroup(g) {
    for (const child of [...g.children]) {
      child.traverse((obj) => {
        obj.geometry?.dispose?.();
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const mat of mats) {
          if (!mat) continue;
          // 재질을 지워도 그 재질의 텍스처(본판 그림)는 따로 남는다 — 같이 지운다.
          mat.map?.dispose?.();
          mat.emissiveMap?.dispose?.();
          mat.dispose?.();
        }
      });
      g.remove(child);
    }
  }

  // ── 재질 ────────────────────────────────────────────────────────────────
  // 랭크색 하나에서 네 단계 톤을 뽑는다 — 그늘(뒤판) / 본판 / 밝은 테 / 보석. 색을 새로
  // 정하는 게 아니라 같은 색의 명암만 쓰기 때문에 랭크색은 그대로 유지된다.
  function makeMaterials(rank, spec, baseColor) {
    const finish = RANK_FINISH[rank] ?? RANK_FINISH.브론즈;
    const metalness = hasEnv ? finish.metalness : 0.55;
    if (spec.prism) return makePrismMaterials(finish, metalness, baseColor, spec);
    const frame = new THREE.MeshStandardMaterial({
      color: SHADE.clone().lerp(baseColor, 0.14),
      roughness: Math.min(0.6, finish.roughness + 0.22), metalness,
      envMapIntensity: 0.85,
    });
    const body = new THREE.MeshStandardMaterial({
      color: baseColor.clone().lerp(SHADE, 0.45),
      emissive: baseColor.clone().multiplyScalar(0.12), emissiveIntensity: 0.6,
      roughness: finish.roughness + 0.1, metalness,
      envMapIntensity: 0.95,
    });
    const trim = new THREE.MeshStandardMaterial({
      color: baseColor.clone().lerp(WHITE, finish.trimMix),
      emissive: baseColor.clone().multiplyScalar(0.16), emissiveIntensity: 0.8,
      roughness: finish.roughness, metalness,
      envMapIntensity: 1.1,
    });
    // 보석만 MeshPhysicalMaterial — clearcoat(래커 한 겹)가 깎인 면 위에 또렷한 흰
    // 하이라이트를 얹어 준다. flatShading은 컷 면이 뭉개지지 않게 하는 핵심이다.
    const gem = new THREE.MeshPhysicalMaterial({
      color: baseColor.clone(),
      emissive: baseColor.clone().multiplyScalar(0.3), emissiveIntensity: finish.glow,
      roughness: finish.gemRoughness, metalness: 0.05,
      clearcoat: 1, clearcoatRoughness: 0.06,
      envMapIntensity: hasEnv ? 1.5 : 0.6,
      flatShading: true,
    });
    // 방패 안쪽 법랑 — 어둡게 가라앉힌 랭크색 위에 래커(clearcoat) 한 겹. 금속 테와 보석이
    // 어두운 바탕 위에서 또렷이 뜬다(2D의 어두운 바탕과 같은 생각).
    // 방패 안쪽 법랑 — 2D와 같은 그림(가운데 보석 뒤에서 랭크색이 번지고 가장자리로 어두워지는
    // 바탕 + 얕은 햇살 무늬)을 캔버스에 구워 입힌다. 단색으로 두면 조명에 따라 올리브빛 판으로
    // 떠서 테와 구분이 안 됐다. 같은 그림을 발광(emissive)에도 걸어, 조명 각도와 상관없이 보석
    // 뒤의 빛이 늘 남게 한다. 금속성 0 + 매끈한 래커(clearcoat) — 거칠기를 높이면 환경맵의 큰
    // 소프트박스가 넓게 번져 회색 막이 씌워진다.
    const hex = RANK_COLORS[rank] ?? RANK_COLORS.브론즈;
    const fieldMap = makeFieldTexture(hex, CRESTS[spec.crest]);
    const enamel = new THREE.MeshPhysicalMaterial({
      map: fieldMap, emissiveMap: fieldMap,
      emissive: new THREE.Color(0xffffff), emissiveIntensity: 0.4,
      roughness: 0.3, metalness: 0,
      clearcoat: 0.6, clearcoatRoughness: 0.06,
      envMapIntensity: 0.12,
    });
    return { frame, body, trim, gem, enamel };
  }

  // 제니스 — 진주빛 오로라. 금속은 진주색 바탕에 박막 간섭(iridescence)을 걸어, 테를 따라 흐르는 하이라이트가 보는
  // 각도마다 분홍 · 보라 · 하늘로 바뀐다(배지가 좌우로 흔들리므로 색이 계속 흐른다). 방패 안은 법랑 대신 밤하늘
  // 그림(drawSky)이고, 보석은 면마다 정점색으로 오로라 네 색을 칠한다(starGemGeometry).
  function makePrismMaterials(finish, metalness, baseColor, spec) {
    const iri = { iridescence: 1, iridescenceIOR: 1.8, iridescenceThicknessRange: [220, 680] };
    const frame = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(0x3a2470), roughness: 0.34, metalness, envMapIntensity: 0.9,
    });
    const body = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(0x7c5ad8),
      emissive: new THREE.Color(0x3a1d6a), emissiveIntensity: 0.6,
      roughness: 0.2, metalness, envMapIntensity: 1.05, ...iri,
    });
    const trim = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(0xfff4ff),
      emissive: baseColor.clone().multiplyScalar(0.1), emissiveIntensity: 0.8,
      roughness: finish.roughness, metalness, envMapIntensity: 1.35, ...iri,
    });
    const gem = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(0xffe4f8),
      emissive: baseColor.clone().multiplyScalar(0.3), emissiveIntensity: finish.glow,
      roughness: finish.gemRoughness, metalness: 0.05,
      clearcoat: 1, clearcoatRoughness: 0.05, ...iri,
      envMapIntensity: hasEnv ? 1.6 : 0.6,
      flatShading: true,
    });
    // 나침반 별 전용 — 정점색(오로라 네 색)을 쓰는 같은 보석.
    const starGem = gem.clone();
    starGem.color.set(0xffffff);
    starGem.vertexColors = true;
    starGem.emissive.set(0x5a2a6a);
    const fieldMap = makeFieldTexture("#ff74e0", CRESTS[spec.crest], true);
    const enamel = new THREE.MeshPhysicalMaterial({
      map: fieldMap, emissiveMap: fieldMap,
      emissive: new THREE.Color(0xffffff), emissiveIntensity: 0.75,
      roughness: 0.3, metalness: 0,
      clearcoat: 0.6, clearcoatRoughness: 0.06,
      envMapIntensity: 0.1,
    });
    // 천정의 별 — 스스로 빛나는 흰 별(조명과 상관없이 늘 밝다).
    const starLight = new THREE.MeshStandardMaterial({
      color: new THREE.Color(0xffffff), emissive: new THREE.Color(0xffe6fa), emissiveIntensity: 1.4,
      roughness: 0.3, metalness: 0,
    });
    return { frame, body, trim, gem, starGem, enamel, starLight };
  }

  // ── 부품 ────────────────────────────────────────────────────────────────
  // 앞뒤(z) 순서 — 2D와 같은 겹침이 나오게 잡았다(뒤 → 앞):
  //   광선 -0.36 / 날개 큰 깃 -0.3 / 덮깃 -0.25 / 검 -0.2 / 월계수 -0.14 / 방패 뒤판 -0.16~0 /
  //   방패 테 -0.1~0.1(본판 앞면 0.04는 그보다 뒤 — 파인 자리) / 왕관 / 베젤·보석 / 리본 0.14~

  // 크레스트 — 어두운 뒤판 / 가운데가 뚫린 금속 테 / 그 구멍 안에 들어앉은 법랑 본판 /
  // 본판 위의 가는 새김선. 테가 꽉 찬 판이면 본판이 그 뒤에 숨어 버린다(예전 결함).
  function addCrest(spec, m) {
    const outline = CRESTS[spec.crest];
    const back = plate(polyShape(crestPolygon(outline, 1.085)), m.frame, { depth: 0.1, bevel: 0.03 });
    back.position.z = -0.08;
    const rim = plate(ringShape(crestPolygon(outline, 1), crestPolygon(outline, 0.86)), m.trim, { depth: 0.14, bevel: 0.03 });
    // 본판은 테의 구멍보다 조금 크게 깎아 테 밑으로 물린다 — 같으면 이음매 틈이 보인다.
    const field = plate(polyShape(crestPolygon(outline, 0.88)), m.enamel, { depth: 0.06, bevel: 0.012 });
    const engrave = plate(ringShape(crestPolygon(outline, 0.74), crestPolygon(outline, 0.715)), m.trim, { depth: 0.012, bevel: 0.006 });
    engrave.position.z = 0.046;
    core.add(back, rim, field, engrave);

    // 듀얼 — 가운데를 세로로 가르는 밝은 이음선. "맞선 둘"이 실루엣에서 읽히게 한다.
    if (spec.crest === "twin") {
      const seam = plate(barShape(0.03, 0.88, 0.025), m.trim, { depth: 0.05, bevel: 0.012 });
      seam.position.set(0, -0.02, 0.05);
      core.add(seam);
    }
  }

  // 날개 — 큰 깃(뒷줄) 위에 덮깃(앞줄). 자리는 rankCrest.js의 wingFeathers가 정한다(2D와 같다).
  // 왼쪽은 회전이 아니라 거울상이어야 앞깃이 위를 본다 — 그룹을 x로 -1 배 뒤집는다(three.js가
  // 뒤집힌 변환의 면 방향을 알아서 맞춘다).
  // 제니스는 아래 날개(lowerCount)가 한 쌍 더 있다 — 깃을 제 축에 대해 위아래로 뒤집어(scale.y = -1) 앉힌다.
  // Object3D는 크기 → 회전 → 이동 순서로 적용하므로, 뒤집힌 깃이 실제 각(아래쪽)으로 돌아간다(2D의 flip과 같다).
  function addWings(count, m, lowerCount = 0) {
    const feathers = [...(lowerCount ? lowerWingFeathers(lowerCount) : []), ...wingFeathers(count)];
    for (const side of [1, -1]) {
      const wing = new THREE.Group();
      wing.scale.x = side;
      for (const f of feathers) {
        const mat = f.layer === 1 || f.i % 2 === 0 ? m.trim : m.body;
        const feather = plate(polyShape(featherOutline(f.len, f.w)), mat, { depth: 0.05, bevel: 0.015 });
        const z = f.layer === 0 ? -0.3 - f.i * 0.012 : -0.25 - f.i * 0.01;
        feather.position.set(f.x, f.y, f.flip ? z - 0.04 : z);
        feather.rotation.z = f.angle;
        if (f.flip) feather.scale.y = -1;
        wing.add(feather);
      }
      core.add(wing);
    }
  }

  // 왕관 — 방패 윗변을 따라 가시를 얹고, 바깥 가시 밑동끼리를 받침 띠로 잇는다. 가시 끝엔
  // 금속 구슬, 가운데 가시 끝엔 보석 구슬.
  function addCrown(count, m, outline, zenithStar = false) {
    for (const spike of crownSpikes(outline, count)) {
      // 제니스 — 가운데 가시는 조금 낮추고 구슬 대신 천정의 별을 단다(2D와 같다).
      const star = zenithStar && spike.center;
      const h = star ? spike.h * 0.86 : spike.h;
      const mesh = plate(polyShape(spikeOutline(spike.halfW, h)), m.trim, { depth: 0.07, bevel: 0.02 });
      mesh.position.set(spike.x, spike.y, 0.02);
      core.add(mesh);
      if (star) {
        addZenithStar(spike.x, spike.y + h + 0.03, m);
        continue;
      }
      const orb = new THREE.Mesh(new THREE.SphereGeometry(spike.center ? 0.062 : 0.045, 16, 12), spike.center ? m.gem : m.trim);
      orb.position.set(spike.x, spike.y + h + 0.035, 0.03);
      core.add(orb);
    }
    const span = crownSpan(outline) + 0.06;
    const points = Array.from({ length: 13 }, (_, i) => {
      const x = -span + (i / 12) * 2 * span;
      return new THREE.Vector3(x, topEdgeY(outline, x) - 0.02, 0.1);
    });
    const band = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 48, 0.036, 8, false), m.trim);
    core.add(band);
  }

  // 천정의 별 — 네 갈래 흰 별(스스로 빛난다) + 45° 돌린 작은 하늘빛 별 + 가로 · 세로 빛줄기가 든 번지는 빛 판.
  // 숨 쉬듯 커졌다 작아지고(animated의 tick), 빛 판은 그보다 조금 늦게 밝아졌다 어두워진다.
  function addZenithStar(x, y, m) {
    const star = new THREE.Group();
    star.position.set(x, y, 0.08);
    const big = plate(polyShape(fourStarOutline(0.13, 0.14)), m.starLight, { depth: 0.03, bevel: 0.012 });
    const diag = plate(polyShape(fourStarOutline(0.075, 0.2)), m.body, { depth: 0.02, bevel: 0.008 });
    diag.rotation.z = Math.PI / 4;
    diag.position.z = -0.03;
    const glow = glowPlane(makeGlowTexture([[0, "rgba(255,255,255,0.95)"], [0.18, "rgba(255,196,240,0.55)"], [0.45, "rgba(180,156,255,0.16)"], [1, "rgba(180,156,255,0)"]], true), 1.0);
    glow.position.z = 0.05;
    star.add(diag, big, glow);
    star.userData.tick = (t) => {
      const k = 0.94 + Math.sin(t * 1.75) * 0.08;
      big.scale.set(k, k, 1);
      diag.rotation.z = Math.PI / 4 + Math.sin(t * 0.6) * 0.12;
      glow.material.opacity = 0.75 + Math.sin(t * 1.75 - 0.6) * 0.25;
    };
    animated.push(star);
    core.add(star);
  }

  // 제니스 — 엠블럼 뒤에 번지는 오로라 빛(분홍 → 보라 → 하늘). 방패가 가리지 않는 가장자리에서만 보인다.
  function addAuroraGlow() {
    const aura = glowPlane(makeGlowTexture([[0, "rgba(255,143,224,0.55)"], [0.35, "rgba(180,156,255,0.3)"], [0.62, "rgba(143,233,255,0.1)"], [1, "rgba(143,233,255,0)"]]), 3.7);
    aura.position.set(0, 0.05, -0.5);
    aura.userData.tick = (t) => { aura.material.opacity = 0.7 + Math.sin(t * 0.9) * 0.18; };
    animated.push(aura);
    core.add(aura);
  }

  // 광선 — 크레스트 뒤에서 사방으로 뻗는 얇은 가시. 긴 것·짧은 것을 번갈아 둔다(2D와 같다).
  function addRays(count, m, outer) {
    for (let i = 0; i < count; i++) {
      const len = i % 2 === 0 ? outer : outer * 0.84;
      const w = i % 2 === 0 ? 0.05 : 0.034;
      const ray = plate(polyShape([[-w, 0.5], [w, 0.5], [0, len]]), m.trim, { depth: 0.03, bevel: 0.01 });
      ray.rotation.z = (i / count) * Math.PI * 2;
      ray.position.z = -0.36;
      core.add(ray);
    }
  }

  // 월계수 — 방패 아래를 감싸는 줄기 + 바깥으로 돋는 잎. 자리는 laurelLeaves(2D와 같다).
  function addLaurel(m) {
    for (const side of [1, -1]) {
      const branch = new THREE.Group();
      branch.scale.x = side;
      const stem = Array.from({ length: 16 }, (_, i) => {
        const a = LAUREL_FROM + (i / 15) * (LAUREL_TO - LAUREL_FROM);
        return new THREE.Vector3(Math.cos(a) * LAUREL_R, Math.sin(a) * LAUREL_R, -0.14);
      });
      branch.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(stem), 32, 0.016, 6, false), m.body));
      for (const leaf of laurelLeaves()) {
        const mesh = plate(polyShape(leafOutline(leaf.len, leaf.w)), m.trim, { depth: 0.04, bevel: 0.012 });
        mesh.position.set(leaf.x, leaf.y, -0.13);
        mesh.rotation.z = leaf.angle;
        branch.add(mesh);
      }
      core.add(branch);
    }
  }

  // 검 두 자루 — 크레스트 뒤에서 X로 교차한다. 날·날밑·자루·폼멜. 자세는 BLADE(2D와 같다):
  // 그룹의 로컬 +y가 칼끝 쪽이다.
  function addBlades(m) {
    for (const side of [1, -1]) {
      const sword = new THREE.Group();
      sword.rotation.z = -side * BLADE.tilt;
      sword.position.set(0, BLADE.cy, -0.2);
      const hw = BLADE.halfW;
      const blade = plate(polyShape([[-hw, -BLADE.guard], [hw, -BLADE.guard], [hw, BLADE.tip - 0.2], [0, BLADE.tip], [-hw, BLADE.tip - 0.2]]),
        m.trim, { depth: 0.04, bevel: 0.012 });
      const guard = plate(barShape(0.2, 0.035, 0.02), m.trim, { depth: 0.06, bevel: 0.014 });
      guard.position.y = -BLADE.guard - 0.02;
      const gripLen = BLADE.hilt - BLADE.guard - 0.13;
      const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, gripLen, 10), m.frame);
      grip.position.y = -BLADE.guard - 0.06 - gripLen / 2;
      const pommel = new THREE.Mesh(new THREE.SphereGeometry(0.062, 14, 10), m.trim);
      pommel.position.y = -BLADE.hilt + 0.03;
      sword.add(blade, guard, grip, pommel);
      core.add(sword);
    }
  }

  // ── 보석 ────────────────────────────────────────────────────────────────
  // 컷은 랭크 이름에 맞춘다. 돌려 깎은 컷(lathe)은 축이 Y라서 테이블이 카메라를 보도록
  // x축으로 90° 돌려 세우고(+y → +z), 판으로 만든 컷(extrude)은 애초에 정면을 본다. 크기는
  // 2D와 같은 윤곽(gemOutline)에 맞췄다 — 판 컷은 그 윤곽을 줄여 깎고 베벨이 나머지를 채운다.
  function lathed(profile, segments, m) {
    const mesh = new THREE.Mesh(lathe(profile, segments), m.gem);
    mesh.rotation.x = Math.PI / 2;
    return mesh;
  }

  function makeGem(spec, m) {
    const g = new THREE.Group();
    switch (spec.gem) {
      case "raw": {
        // 아직 깎지 않은 원석 — 12면체를 비대칭으로 눌러 굴린 덩어리.
        const chunk = new THREE.Mesh(new THREE.DodecahedronGeometry(0.31, 0), m.gem);
        chunk.scale.set(1.05, 1.0, 0.7);
        chunk.rotation.set(0.5, 0.8, 0.25);
        g.add(chunk);
        break;
      }
      case "cabochon": {
        g.add(lathed(cabochonProfile(0.35), 16, m));
        break;
      }
      case "cushion":
      case "marquise":
      case "pear": {
        // 판 컷 — 윤곽을 베벨 폭만큼 줄여 깎는다. 굵은 베벨이 비스듬한 크라운 면이 된다.
        const bevel = spec.gem === "cushion" ? 0.08 : 0.065;
        const pts = gemOutline(spec.gem);
        const r = Math.max(...pts.map(([x, y]) => Math.hypot(x, y)));
        const stone = plate(polyShape(scalePts(pts, (r - bevel) / r)), m.gem, { depth: 0.12, bevel });
        g.add(stone);
        break;
      }
      case "oval": {
        // 오벌 브릴리언트 — 라운드 브릴리언트를 가로로 늘인 컷(2D 윤곽 0.44 × 0.33).
        const stone = lathed(brilliantProfile(0.33), 16, m);
        stone.scale.set(1.33, 1, 0.8);
        g.add(stone);
        break;
      }
      case "step": {
        // 계단 컷 — 팔각형 단을 세 겹 쌓아 올린다. 실제 에메랄드 컷의 단이 그대로 보인다.
        const steps = [[0.37, 0.28, 0.1], [0.29, 0.21, 0.075], [0.2, 0.14, 0.05]];
        steps.forEach(([w, h, cut], i) => {
          const tier = plate(octagonShape(w, h, cut), m.gem, { depth: 0.06, bevel: 0.026 });
          tier.position.z = i * 0.05;
          g.add(tier);
        });
        break;
      }
      case "brilliant": {
        g.add(lathed(brilliantProfile(0.41), 16, m));
        break;
      }
      case "trillion": {
        // 삼각 컷 둘을 위아래로 맞세운다 — 크레스트의 이음선과 같은 "맞선 둘" 주제.
        for (const up of [true, false]) {
          const stone = plate(trillionShape(0.27, up), m.gem, { depth: 0.1, bevel: 0.04 });
          stone.position.y = up ? 0.13 : -0.13;
          g.add(stone);
        }
        break;
      }
      case "star": {
        // 나침반 별(제니스) — 가운데가 솟은 여덟 갈래 별 + 꼭대기에 작은 브릴리언트.
        g.add(new THREE.Mesh(starGemGeometry(gemOutline("star")), m.starGem ?? m.gem));
        const crown = lathed(brilliantProfile(0.07), 8, m);
        crown.position.z = 0.16;
        g.add(crown);
        break;
      }
      case "halo":
      default: {
        // 헤일로 — 큰 브릴리언트 하나를 작은 브릴리언트 열네 개가 둘러싼다(최상위만).
        g.add(lathed(brilliantProfile(0.31), 16, m));
        for (let i = 0; i < 14; i++) {
          const a = Math.PI / 2 + (i / 14) * Math.PI * 2;
          const small = lathed(brilliantProfile(0.076), 8, m);
          small.position.set(Math.cos(a) * 0.44, Math.sin(a) * 0.44, -0.03);
          g.add(small);
        }
        break;
      }
    }
    return g;
  }

  // 보석을 금속 베젤과 발톱 구슬 넷으로 물려 크레스트 가운데에 앉힌다. 베젤은 원이 아니라
  // 보석 윤곽(gemOutline)을 1.24배로 키운 판이라 보석 모양을 따라간다(2D와 같다). 헤일로는
  // 작은 돌들을 금속 판에 바로 박으므로 판을 얇게 두고 발톱도 없다.
  function addGem(spec, m) {
    const outline = gemOutline(spec.gem);
    const halo = spec.gem === "halo";
    const star = spec.gem === "star";
    // 나침반 별 — 별 뒤에 금속 고리(짧은 갈래 끝이 고리 안쪽에 닿는다) + 고리 위 오로라 구슬 여덟. 발톱은 없다.
    if (star) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.43, 0.03, 12, 72), m.trim);
      ring.position.set(0, GEM_Y, 0.07);
      core.add(ring);
      for (let i = 0; i < 8; i++) {
        const a = Math.PI / 2 + Math.PI / 8 + (i / 8) * Math.PI * 2;
        const stud = new THREE.Mesh(new THREE.SphereGeometry(0.03, 12, 8), m.gem);
        stud.position.set(Math.cos(a) * 0.43, GEM_Y + Math.sin(a) * 0.43, 0.1);
        core.add(stud);
      }
    }
    const bezel = plate(polyShape(scalePts(outline, halo ? 1.12 : star ? 1.2 : 1.24)), m.trim, { depth: 0.04, bevel: star ? 0.012 : 0.016 });
    bezel.position.set(0, GEM_Y, 0.06);
    core.add(bezel);
    const seatShape = halo ? polyShape(gemOutline("brilliant").map(([x, y]) => [x * 0.82, y * 0.82]))
      : polyShape(scalePts(outline, star ? 1.07 : 1.1));
    const seat = plate(seatShape, m.frame, { depth: 0.02, bevel: 0.006 });
    seat.position.set(0, GEM_Y, 0.095);
    core.add(seat);
    if (!halo && !star) {
      for (let i = 0; i < 4; i++) {
        const a = Math.PI / 4 + (i / 4) * Math.PI * 2;
        const r = radiusAlong(outline, a) * 1.1;
        const prong = new THREE.Mesh(new THREE.SphereGeometry(0.042, 12, 8), m.trim);
        prong.position.set(Math.cos(a) * r, GEM_Y + Math.sin(a) * r, 0.13);
        core.add(prong);
      }
    }
    const gem = makeGem(spec, m);
    gem.position.set(0, GEM_Y, 0.14);
    core.add(gem);
  }

  // 원점에서 각 a 방향으로 윤곽까지의 거리 — 발톱을 보석 가장자리에 맞춰 앉힐 때 쓴다.
  function radiusAlong(pts, a) {
    const dx = Math.cos(a), dy = Math.sin(a);
    let best = 0;
    for (let i = 0; i < pts.length; i++) {
      const [ax, ay] = pts[i];
      const [bx, by] = pts[(i + 1) % pts.length];
      const ex = bx - ax, ey = by - ay;
      const den = dx * ey - dy * ex;
      if (Math.abs(den) < 1e-12) continue;
      const t = (ax * ey - ay * ex) / den;
      const u = (ax * dy - ay * dx) / den;
      if (t > 0 && u >= -1e-9 && u <= 1 + 1e-9) best = Math.max(best, t);
    }
    return best;
  }

  // 단계(division) — 크레스트 아래 리본에 **그 랭크의 단계 수만큼 홈**을 파고, 오른 단계까지
  // 보석을 박는다(2D와 같다). 단계 수는 RANK_TIERS에서 센다(3/4/5, 프로는 리본 없음).
  function addRibbon(rank, division, m) {
    const total = DIVISIONS[rank] ?? 0;
    if (!total) return;
    const { y, h, gap, sag } = RIBBON;
    const halfW = (total - 1) * gap / 2 + RIBBON.pad;
    for (const side of [1, -1]) {
      // 제비꼬리 — 띠 뒤로 접혀 내려간 끝자락.
      const tail = [[halfW - 0.08, y + h - 0.02], [halfW + 0.3, y + h - 0.1], [halfW + 0.2, y - 0.04],
        [halfW + 0.33, y - h - 0.08], [halfW - 0.08, y - h + 0.02]].map(([x, yy]) => [x * side, yy]);
      const mesh = plate(polyShape(side === 1 ? tail : tail.slice().reverse()), m.body, { depth: 0.04, bevel: 0.012 });
      mesh.position.z = 0.12;
      core.add(mesh);
    }
    const lip = plate(ribbonBandShape(halfW + 0.03, y, h + 0.03, sag), m.trim, { depth: 0.05, bevel: 0.016 });
    lip.position.z = 0.15;
    const band = plate(ribbonBandShape(halfW, y, h, sag), m.frame, { depth: 0.05, bevel: 0.012 });
    band.position.z = 0.17;
    core.add(lip, band);
    for (let i = 0; i < total; i++) {
      const x = (i - (total - 1) / 2) * gap;
      const t = x / halfW;
      const cy = y - sag * (1 - t * t);
      const socket = plate(polyShape([[x, cy + 0.085], [x + 0.068, cy], [x, cy - 0.085], [x - 0.068, cy]]), m.frame, { depth: 0.01, bevel: 0.006 });
      socket.position.z = 0.205;
      core.add(socket);
      if (i < division) {
        const pip = lathed(brilliantProfile(0.07), 8, m);
        pip.position.set(x, cy, 0.215);
        core.add(pip);
      }
    }
  }

  // 궤도 고리 — 기울기를 달리한 금속 띠. 본체와 반대로 돌아 입체감을 만든다.
  function addOrbit(count, m) {
    const tilts = [[Math.PI / 2.4, 0], [Math.PI / 1.75, 0.55], [Math.PI / 3, -0.7]];
    for (let i = 0; i < count; i++) {
      const [rotX, rotY] = tilts[i];
      const ring = new THREE.Mesh(new THREE.TorusGeometry(1.42 + i * 0.1, 0.02 - i * 0.004, 8, 64), m.trim);
      ring.rotation.set(rotX, rotY, 0);
      orbit.add(ring);
    }
  }

  // 반짝임 입자 — 궤도를 따라 돌며 위아래로 흔들린다(마스터 이상).
  function addSparkles(m) {
    const geo = new THREE.OctahedronGeometry(0.045, 0);
    for (let i = 0; i < SPARKLE_COUNT; i++) {
      const mesh = new THREE.Mesh(geo, m.trim);
      const angle = (i / SPARKLE_COUNT) * Math.PI * 2;
      const radius = 1.2 + (i % 4) * 0.12;
      mesh.position.set(Math.cos(angle) * radius, ((i % 7) / 7 - 0.5) * 1.5, Math.sin(angle) * radius);
      mesh.userData.phase = (i / SPARKLE_COUNT) * Math.PI * 2;
      mesh.userData.baseY = mesh.position.y;
      orbit.add(mesh);
      sparkles.push(mesh);
    }
  }

  function buildBadge(rank, division) {
    clearGroup(core);
    clearGroup(orbit);
    sparkles = [];
    animated = [];

    const spec = RANK_SPEC[rank] ?? RANK_SPEC.브론즈;
    const baseColor = new THREE.Color(RANK_COLORS[rank] ?? RANK_COLORS.브론즈);
    if (hasEnv) {
      if (spec.prism && prismEnvMap === undefined) prismEnvMap = makeEnvironment(renderer, true);
      scene.environment = spec.prism && prismEnvMap ? prismEnvMap : envMap;
    }
    const m = makeMaterials(rank, spec, baseColor);
    tint.color.copy(baseColor);

    // 뒤 → 앞 순서로 쌓는다(z는 부품 위 주석).
    if (spec.prism) addAuroraGlow();
    if (spec.rays) addRays(spec.rays, m, spec.prism ? 1.56 : rank === "프로" ? 1.52 : 1.36);
    if (spec.wings) addWings(spec.wings, m, spec.lowerWings ?? 0);
    if (spec.blades) addBlades(m);
    if (spec.laurel) addLaurel(m);
    addCrest(spec, m);
    if (spec.crown) addCrown(spec.crown, m, CRESTS[spec.crest], Boolean(spec.zenithStar));
    addGem(spec, m);
    if (division) addRibbon(rank, division, m);
    if (spec.orbit) addOrbit(spec.orbit, m);
    if (spec.sparkle) addSparkles(m);

    core.rotation.set(0, 0, 0);
    orbit.rotation.set(0, 0, 0);
  }

  // rankProgress: ranks.js의 getRankInfo/getRankProgress가 돌려주는 { rank, division, ... }.
  // 랭크 사다리의 미리보기(src/ui.js)도 같은 모양의 객체를 직접 만들어 넘긴다.
  // 같은 티어를 다시 요청하면 아무것도 하지 않는다 — 사다리 호버/프로필 갱신으로 같은
  // 값이 여러 번 들어와도 판 수십 장을 다시 깎지 않게.
  function setTier(rankProgress) {
    const key = `${rankProgress.rank}/${rankProgress.division ?? 0}`;
    if (key === shownKey) return;
    shownKey = key;
    buildBadge(rankProgress.rank, rankProgress.division);
  }

  function resize() {
    const w = canvas.clientWidth || 1;
    const h = canvas.clientHeight || 1;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }

  function frame() {
    const t = performance.now() / 1000;
    // 엠블럼은 한 바퀴 돌지 않는다 — 좌우로 ±17°만 흔들려 윤곽과 단계 리본이 늘 읽히면서도
    // 모따기한 테두리가 각도에 따라 빛을 바꿔 받아 입체로 보인다.
    core.rotation.y = Math.sin(t * 0.55) * 0.3;
    core.rotation.x = Math.sin(t * 0.41) * 0.055;
    core.position.y = CORE_Y + Math.sin(t * 1.1) * 0.045;
    // 궤도는 본체와 반대로, 더 느리게 — 두 축이 엇갈려 돌면 입체감이 살아난다.
    orbit.rotation.y -= 0.006;
    orbit.rotation.z = Math.sin(t * 0.5) * 0.12;
    orbit.position.y = core.position.y;
    for (const spark of sparkles) {
      spark.position.y = spark.userData.baseY + Math.sin(t * 2 + spark.userData.phase) * 0.12;
      spark.rotation.y += 0.05;
      spark.rotation.x += 0.03;
    }
    for (const part of animated) part.userData.tick(t);
    // 주광을 작은 호로 움직여 하이라이트가 모따기한 테두리 위를 천천히 지나가게 한다 —
    // 가만히 있는 조명으로는 금속이 사진처럼 멈춰 보인다.
    key.position.set(Math.cos(t * 0.33) * 2.4 + 0.4, 3, 4.2);
    rim.intensity = 0.55 + Math.sin(t * 2.2) * 0.14;
    tint.intensity = 1.6 + Math.sin(t * 1.7) * 0.35;
    resize();
    renderer.render(scene, camera);
    rafId = requestAnimationFrame(frame);
  }

  function start() {
    if (rafId !== null) return;
    resize();
    frame();
  }

  function stop() {
    if (rafId !== null) cancelAnimationFrame(rafId);
    rafId = null;
  }

  return { setTier, start, stop };
}
