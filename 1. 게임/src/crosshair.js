// 조준점 꾸미기(사용자 요청 — "조준경 꾸미기", 0. 설계/2. 게임 시스템.md "조준점 꾸미기"). 모양 · 색 · 길이 · 두께 · 간격 · 불투명도 ·
// 테두리 · 가운데 점 · 조준할 때 숨기기를 이 브라우저에 남기고(감도 · 조작 키와 같다), 화면 가운데 조준점(#crosshair)과 설정의
// 미리보기를 같은 SVG로 그린다. 범위와 기본값의 원본은 config.js의 CROSSHAIR다.
import { CROSSHAIR } from "./config.js";

const STORAGE_KEY = "duels.crosshair";
const NUMBERS = ["length", "thickness", "gap", "opacity", "outline"];

function clampNum(key, value) {
  const spec = CROSSHAIR[key];
  const v = Number(value);
  if (!Number.isFinite(v)) return CROSSHAIR.defaults[key];
  return Math.min(spec.max, Math.max(spec.min, Math.round(v / spec.step) * spec.step));
}

const isColor = (v) => typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v);

// 저장된 값(또는 아무 값)의 모양을 맞춘다 — 모르는 모양 · 깨진 숫자는 기본값으로.
export function normalizeCrosshair(raw) {
  const r = raw && typeof raw === "object" ? raw : {};
  const d = CROSSHAIR.defaults;
  const out = {
    shape: CROSSHAIR.shapes.includes(r.shape) ? r.shape : d.shape,
    color: isColor(r.color) ? r.color.toLowerCase() : d.color,
    centerDot: typeof r.centerDot === "boolean" ? r.centerDot : d.centerDot,
    hideOnAim: typeof r.hideOnAim === "boolean" ? r.hideOnAim : d.hideOnAim,
  };
  for (const key of NUMBERS) out[key] = key in r ? clampNum(key, r[key]) : d[key];
  return out;
}

let current = null;

export function getCrosshair() {
  if (!current) {
    let saved = null;
    try {
      saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null");
    } catch { /* 프라이빗 모드 · 깨진 값 — 기본값으로 */ }
    current = normalizeCrosshair(saved);
  }
  return current;
}

export function setCrosshair(patch) {
  current = normalizeCrosshair({ ...getCrosshair(), ...patch });
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(current));
  } catch { /* 프라이빗 모드 — 이번 접속에만 */ }
  return current;
}

export function resetCrosshair() {
  current = normalizeCrosshair(null);
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch { /* 무시 */ }
  return current;
}

// 조준점 SVG — 화면 픽셀 그대로의 크기(scale배). 검은 테두리를 먼저 다 그리고 그 위에 색을 칠한다(두 번 그리기) — 팔마다 테두리를
// 따로 두르면 십자 가운데에서 한 팔의 테두리가 다른 팔 위로 지나가 검은 금이 생긴다.
export function crosshairSvg(cfg = getCrosshair(), scale = 1) {
  const { shape, color, length: L, thickness: T, gap: G, outline: O, centerDot } = cfg;
  const rects = []; // [x, y, w, h]
  const strokes = []; // 선으로 그리는 것 — { d: path, circle: [r] }
  const dots = []; // [r]
  if (shape === "cross" || shape === "tee") {
    rects.push([G, -T / 2, L, T], [-G - L, -T / 2, L, T], [-T / 2, G, T, L]);
    if (shape === "cross") rects.push([-T / 2, -G - L, T, L]);
  } else if (shape === "dot") {
    dots.push(Math.max(1, T));
  } else if (shape === "circle") {
    strokes.push({ circle: Math.max(2, G + L) });
  } else if (shape === "chevron") {
    const top = G + T / 2;
    strokes.push({ d: `M${-L} ${top + L}L0 ${top}L${L} ${top + L}` });
  }
  if (centerDot && shape !== "dot") dots.push(Math.max(1, T / 2 + 0.5));

  const reach = shape === "circle" ? G + L + T / 2 : shape === "dot" ? T : G + L + T;
  const half = Math.ceil(Math.max(reach, T) + O + 2);
  const size = half * 2;
  const rectEls = (fill, grow) => rects.map(([x, y, w, h]) =>
    `<rect x="${x - grow}" y="${y - grow}" width="${w + grow * 2}" height="${h + grow * 2}" fill="${fill}"/>`).join("");
  const dotEls = (fill, grow) => dots.map((r) => `<circle r="${r + grow}" fill="${fill}"/>`).join("");
  const strokeEls = (stroke, width) => strokes.map((s) => (s.circle
    ? `<circle r="${s.circle}" fill="none" stroke="${stroke}" stroke-width="${width}"/>`
    : `<path d="${s.d}" fill="none" stroke="${stroke}" stroke-width="${width}" stroke-linecap="square" stroke-linejoin="miter"/>`)).join("");
  const outline = O > 0 ? `<g opacity="0.85">${rectEls("#000", O)}${dotEls("#000", O)}${strokeEls("#000", T + O * 2)}</g>` : "";
  return `<svg width="${size * scale}" height="${size * scale}" viewBox="${-half} ${-half} ${size} ${size}" shape-rendering="crispEdges" aria-hidden="true">` +
    `${outline}${rectEls(color, 0)}${dotEls(color, 0)}${strokeEls(color, T)}</svg>`;
}

// 화면 가운데 조준점에 지금 설정을 입힌다.
export function applyCrosshair(el, cfg = getCrosshair()) {
  if (!el) return;
  el.innerHTML = crosshairSvg(cfg);
  el.style.opacity = "";
  el.style.setProperty("--ch-opacity", String(cfg.opacity / 100));
  el.classList.toggle("hideOnAim", cfg.hideOnAim);
}
