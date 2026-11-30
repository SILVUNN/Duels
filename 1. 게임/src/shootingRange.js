// 사격장(사용자 요청 — "사격장 만들어줘 (모든 무기를 체험해볼수 있게)", 0. 설계/19. 사격장.md).
// 매치가 아닌 혼자 쓰는 공간이다 — 맵(buildRangeMap)과 과녁 인형(createRangeTargets)을 여기 둔다. 무기 고르기 창 · 기록판은
// rangeUi.js, 들어가고 나오기 · 판정 연결은 main.js(appState "range")가 맡는다.
//
// 모양: 남쪽 끝 사격대(빨강 · 검정 사선 띠가 사격선)에서 북쪽으로 290m 가까이 뻗은 밤의 야외 사격장(폭 128m — 사용자 요청
// "사격장을 훨씬 더 크게, 천장도 더 높이"로 예전 72 × 148m에서 넓혔다). 바닥에 거리선 · 숫자(100m까지 10m마다, 그 뒤 25m마다),
// 레인 구분선, 끝에 두 단 흙 둔덕(백스톱)과 "DUELS RANGE" 간판, 머리 위로 25m마다 조명 문(門). 담은 60m, 보이지 않는 천장은
// 120m다. 과녁은 10 · 25 · 50 · 75 · 100 · 150 · 200m에 서 있는 인형 일곱(사격대에서 다 보이게 부채꼴로)과, 18 · 40 · 70m에서
// 좌우로 걷는 인형 셋이다.
// 판정에 들어가는 것은 바닥 · 담 · 백스톱뿐이다(사격 차폐 · 충돌). 간판 · 조명 문 · 바닥 그림은 보이기만 한다.

import * as THREE from "three";
import { CHARACTER, MAP } from "./config.js";
import {
  Batch, floorPlane, wallPlane, standard, glow, decal, worldUV, blockGeometry, skyDome, canvasTexture, css, rng,
  concreteTexture, floorTileTexture, hazardTexture, wallPanelTexture, seamGlowTexture, signTexture, textTexture, radialGlowTexture,
  chevronTexture, beamTexture,
} from "./mapArt.js";
import { createHumanoidBody } from "./humanoid.js";
import { WEAPON_MODEL_BUILDERS } from "./viewmodel.js";

const HALF_W = 64;
const HALF_L = 160;
const LINE_Z = 130; // 사격선 — 과녁 거리는 여기서 잰다
const WALL_H = 60; // 담 — 다른 맵(30)의 두 배
const CEIL_H = 120; // 보이지 않는 천장 — 스프링 · 로켓 점프를 마음껏 해 보게 높게 둔다

export const RANGE_SPAWN = { x: 0, z: 142 };

// 과녁 — 서 있는 인형은 레인 하나에 하나씩(x), 걷는 인형은 from ~ to를 오간다(speed m/s). dist는 사격선에서의 거리(m).
// 서 있는 인형은 가까운 것부터 가운데에서 좌우로 번갈아 벌어지는 부채꼴이다 — 사격대에서 고개를 크게 돌리지 않아도 다 보이고, 가장
// 먼 200m가 정면 가운데에 선다.
export const RANGE_TARGETS = [
  { id: "d10", x: -12, dist: 10 },
  { id: "d25", x: 12, dist: 25 },
  { id: "d50", x: -28, dist: 50 },
  { id: "d75", x: 28, dist: 75 },
  { id: "d100", x: -44, dist: 100 },
  { id: "d150", x: 44, dist: 150 },
  { id: "d200", x: 0, dist: 200 },
  { id: "m18", dist: 18, moving: { from: -36, to: 36, speed: 11 } },
  { id: "m40", dist: 40, moving: { from: -50, to: 50, speed: 19 } },
  { id: "m70", dist: 70, moving: { from: -56, to: 56, speed: 26 } },
];

const TARGET_HP = CHARACTER.maxHP;
const RESPAWN_SEC = 1.4; // 쓰러진 인형이 다시 서기까지
const REGEN_AFTER = 2.5; // 이만큼 안 맞으면 체력이 가득 찬다 — 한 발 피해 · 처치 시간을 늘 꽉 찬 체력에서 재게
const GRAVITY = CHARACTER.gravity ?? 220;

// ── 맵 ──────────────────────────────────────────────────────────────────────────────
// 다듬기(사용자 요청 — "사격장 디자인을 더 고퀄이고, 더 화려하게, 더 세련되게"): 호박빛(AMBER) · 청록(CYAN) · 흰빛 세 색으로 맞췄다.
//   하늘      별이 박힌 밤하늘, 백스톱 위로 뜬 달
//   사격 부스 사격선 뒤에 칸막이 부스 일곱 — 강철 아래판 + 빛나는 테의 유리 윗판, 받침대(1.1m — 걸어서 넘는다), 레인 모니터,
//             지붕 아래 부스 등과 빛줄기, 부스 번호 01 ~ 07, 지붕 앞 흐르는 LED 띠
//   레인      부스마다 사격선에서 과녁 쪽으로 흐르는 청록 꺾쇠
//   담        조명 문마다 세로 빛기둥, 그 사이에 호박빛 테의 LED 광고판
//   백스톱    과녁 무늬 LED 스크린(은은히 숨 쉰다)과 그 아래 흐르는 LED 띠, 둔덕 위 강철 방탄판, 둔덕 모서리 빛줄
//   과녁      발밑에서 도는 점선 고리와 위로 오르는 빛기둥, 걷는 인형 레일 위를 흐르는 불빛
//   사격대 뒤 "무기 전시대" — 빛나는 받침대 여덟 위에서 무기가 천천히 돈다, 바닥의 DUELS 로고
//   공기      조명 아래 떠다니는 먼지 빛 알갱이
// 판정에 새로 들어간 것은 부스 칸막이 · 받침대 · 부스 지붕 · 전시대 받침대뿐이다(모두 사격선 뒤 — 과녁 쪽 사격을 가리지 않는다).
const AMBER = 0xffb84a;
const CYAN = 0x7ee0ff;
const BOOTH_EDGES = [-56, -40, -24, -8, 8, 24, 40, 56]; // 부스 칸막이(레인 구분선과 같은 자리)
const BOOTH_CENTERS = [-48, -32, -16, 0, 16, 32, 48];
const BOOTH_FRONT = LINE_Z + 0.7; // 부스 앞면(사격선 바로 뒤)
const BOOTH_DEPTH = 8;
const BOOTH_H = 4.6; // 칸막이 높이
const CANOPY_Y = 9.6; // 부스 지붕 밑면
const ARMORY = [
  ["sniper", "SNIPER"], ["rpg", "RPG"], ["minigun", "MINIGUN"], ["bow", "BOW"],
  ["flamethrower", "FLAMETHROWER"], ["scythe", "SCYTHE"], ["strongGun", "STRONG GUN"], ["bombLauncher", "BOMB LAUNCHER"],
];
const BILLBOARDS = [
  { key: "duels", title: "DUELS", sub: "OFFICIAL SHOOTING RANGE", glow: AMBER },
  { key: "all", title: "ALL WEAPONS", sub: "TRY · TRAIN · MASTER", glow: CYAN },
  { key: "head", title: "HEADSHOT", sub: "AIM FOR THE HEAD", glow: 0xff6b5a },
  { key: "range", title: "LONG RANGE", sub: "200 M · MOVING TARGETS", glow: CYAN },
];

// 전시대 무기 — 로비 진열대와 같은 방식(1인칭 모델에서 손 · 재장전 소품을 떼고 크기를 맞춘다).
function showcaseModel(weaponId, size) {
  try {
    const build = WEAPON_MODEL_BUILDERS[weaponId];
    if (!build) return null;
    const model = build().group;
    const strip = [];
    model.traverse((o) => { if (o.userData.isHand || o.userData.reloadProp) strip.push(o); });
    for (const o of strip) o.removeFromParent();
    model.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = false;
        o.receiveShadow = false;
      }
    });
    const box = new THREE.Box3().setFromObject(model);
    if (box.isEmpty()) return null;
    const dims = box.getSize(new THREE.Vector3());
    model.position.sub(box.getCenter(new THREE.Vector3()));
    const pivot = new THREE.Group();
    pivot.add(model);
    pivot.scale.setScalar(size / Math.max(dims.x, dims.y, dims.z, 0.01));
    return pivot;
  } catch {
    return null; // 모델을 못 지어도 사격장은 열린다
  }
}

// 흐르는 LED 띠의 무늬 — 어두운 바탕에 호박빛 칸 넷(가로로 되풀이해 offset.x를 밀면 불빛이 달린다).
function marqueeTexture(key, color) {
  const tex = canvasTexture(`range-marquee-${key}`, 256, 32, (g, w, h) => {
    g.fillStyle = "#07080b";
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 4; i++) {
      const x = i * (w / 4) + 8;
      const grad = g.createLinearGradient(x, 0, x + w / 4 - 16, 0);
      grad.addColorStop(0, css(color, 0.15));
      grad.addColorStop(1, css(color, 1));
      g.fillStyle = grad;
      g.fillRect(x, 6, w / 4 - 16, h - 12);
    }
  });
  return tex;
}

// 백스톱 LED 스크린 — 남색 격자 위에 양쪽 과녁 무늬, 가운데 DUELS RANGE, 주사선.
function screenTexture() {
  return canvasTexture("range-screen", 2048, 512, (g, w, h) => {
    const bg = g.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, "#0d1a3a");
    bg.addColorStop(1, "#04060e");
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    g.strokeStyle = "rgba(126, 224, 255, 0.09)";
    g.lineWidth = 2;
    for (let x = 0; x <= w; x += 32) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
    for (let y = 0; y <= h; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    for (const cx of [250, w - 250]) {
      [190, 150, 110, 70, 30].forEach((r, i) => {
        g.beginPath();
        g.arc(cx, h / 2, r, 0, Math.PI * 2);
        g.lineWidth = i === 4 ? 30 : 10;
        g.strokeStyle = i % 2 ? "rgba(255, 255, 255, 0.85)" : css(AMBER, 0.95);
        g.shadowColor = css(AMBER, 0.9);
        g.shadowBlur = 24;
        g.stroke();
      });
      g.shadowBlur = 0;
      g.strokeStyle = "rgba(255, 255, 255, 0.5)";
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(cx - 220, h / 2); g.lineTo(cx + 220, h / 2);
      g.moveTo(cx, h / 2 - 220); g.lineTo(cx, h / 2 + 220);
      g.stroke();
    }
    g.textAlign = "center";
    g.textBaseline = "middle";
    if ("letterSpacing" in g) g.letterSpacing = "18px";
    g.font = '800 190px "Rajdhani", "Arial Black", sans-serif';
    g.shadowColor = css(AMBER, 1);
    g.shadowBlur = 40;
    g.fillStyle = "#ffffff";
    g.fillText("DUELS RANGE", w / 2, h * 0.44);
    g.shadowBlur = 16;
    if ("letterSpacing" in g) g.letterSpacing = "10px";
    g.font = '700 58px "Rajdhani", "Arial", sans-serif';
    g.fillStyle = "#ffd38a";
    g.fillText("SHOOTING RANGE · ALL WEAPONS · ALL SKINS", w / 2, h * 0.8);
    g.shadowBlur = 0;
    g.fillStyle = "rgba(0, 0, 0, 0.22)";
    for (let y = 0; y < h; y += 4) g.fillRect(0, y, w, 1);
  });
}

// 레인 모니터 — 받침대 위 작은 화면. 레인 번호와 조준 표시.
function monitorTexture(n) {
  return canvasTexture(`range-monitor-${n}`, 256, 160, (g, w, h) => {
    g.fillStyle = "#06121c";
    g.fillRect(0, 0, w, h);
    g.strokeStyle = css(CYAN, 0.18);
    g.lineWidth = 1;
    for (let x = 0; x <= w; x += 16) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
    for (let y = 0; y <= h; y += 16) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    g.strokeStyle = css(CYAN, 0.95);
    g.lineWidth = 4;
    g.beginPath(); g.arc(70, 82, 34, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.arc(70, 82, 12, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.moveTo(26, 82); g.lineTo(114, 82); g.moveTo(70, 38); g.lineTo(70, 126); g.stroke();
    g.fillStyle = "#ffffff";
    g.font = '800 40px "Rajdhani", "Arial", sans-serif';
    g.textAlign = "left";
    g.fillText(`LANE ${String(n).padStart(2, "0")}`, 124, 74);
    g.fillStyle = css(AMBER, 1);
    g.font = '700 22px "Rajdhani", "Arial", sans-serif';
    g.fillText("READY", 126, 106);
  });
}

// 점선 고리 — 과녁 발밑에서 돈다.
function dashRingTexture() {
  return canvasTexture("range-dashring", 256, 256, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.strokeStyle = "#ffffff";
    g.lineWidth = 10;
    g.setLineDash([20, 14]);
    g.beginPath(); g.arc(w / 2, h / 2, w / 2 - 12, 0, Math.PI * 2); g.stroke();
    g.setLineDash([]);
    g.lineWidth = 3;
    g.beginPath(); g.arc(w / 2, h / 2, w / 2 - 34, 0, Math.PI * 2); g.stroke();
  });
}

export function buildRangeMap(group) {
  const colliders = [];
  const obstacles = [];
  const decorations = [];
  const art = new Batch();
  const glowArt = new Batch(); // 빛만 내는 것(그림자 없음)
  const glassArt = new Batch(); // 부스 유리(반투명, 그림자 없음)
  const additive = (opts) => new THREE.MeshBasicMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, side: THREE.DoubleSide, ...opts,
  });
  const solid = (geo, mat) => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    colliders.push(new THREE.Box3().setFromObject(mesh));
    obstacles.push(mesh);
    return mesh;
  };
  const animated = (obj, fn) => {
    obj.userData.animate = fn;
    decorations.push(obj);
    return obj;
  };
  const steel = standard(0x262b33, { roughness: 0.38, metalness: 0.75 });
  const steelDark = standard(0x14171c, { roughness: 0.48, metalness: 0.65 });
  const amberGlow = glow(AMBER, 1.7);
  const cyanGlow = glow(CYAN, 1.35);
  const whiteGlow = glow(0xfff1d6, 2.2);

  // ── 하늘 — 별이 박힌 밤하늘, 백스톱(북쪽) 위로 달.
  skyDome(group, { top: 0x02040b, horizon: 0x1a2546, bottom: 0x0a0f1a, sunDir: [0, 0.3, -1], sunColor: 0xe6ecff, sunSize: 0.0035, stars: 1 });

  // ── 바닥 — 사격 구역은 짙은 광택 콘크리트, 사격대(사격선 뒤)는 고무 매트 타일.
  const floorGeo = new THREE.PlaneGeometry(HALF_W * 2, HALF_L * 2);
  floorGeo.rotateX(-Math.PI / 2);
  worldUV(floorGeo, 10);
  const ground = new THREE.Mesh(floorGeo, standard(0xffffff, {
    map: concreteTexture({ key: "range2", base: 0x3b4048 }), roughness: 0.62, metalness: 0.18,
  }));
  ground.receiveShadow = true;
  group.add(ground);
  obstacles.push(ground);
  const matMat = standard(0xffffff, {
    map: floorTileTexture({ key: "rangeMat2", base: 0x181b21, grout: 0x0c0e11, tiles: 4, variation: 0.03 }), roughness: 0.7,
  });
  const matGeo = floorPlane(HALF_W * 2, HALF_L - LINE_Z, 0, (HALF_L + LINE_Z) / 2, 0.012);
  worldUV(matGeo, 6);
  art.add(matMat, matGeo);

  // 사격선 — 빨강 · 검정 사선 띠, 그 앞 흰 선, 부스 앞면을 따라 호박빛 띠.
  const lineMat = decal({ map: hazardTexture({ key: "rangeLine", a: 0xe8453c, b: 0x16171b }), opacity: 0.95 });
  const lineGeo = floorPlane(HALF_W * 2 - 2, 1.4, 0, LINE_Z, 0.04);
  worldUV(lineGeo, 2);
  art.add(lineMat, lineGeo);
  glowArt.add(glow(0xffffff, 0.9), floorPlane(HALF_W * 2 - 2, 0.14, 0, LINE_Z - 0.9, 0.042));
  glowArt.add(amberGlow, floorPlane(116, 0.16, 0, BOOTH_FRONT - 0.15, 0.044));

  // 사격대 뒤 바닥 로고.
  const logoMat = decal({
    map: textTexture({ key: "range-logo", text: "DUELS", w: 1024, h: 256, color: AMBER, font: '900 200px "Rajdhani", "Arial Black", sans-serif' }),
    color: AMBER, emissive: AMBER, emissiveIntensity: 0.35, opacity: 0.32,
  });
  art.add(logoMat, floorPlane(30, 7.5, 0, LINE_Z + 19, 0.045, Math.PI)); // 무기 전시대 쪽을 볼 때 바로 읽히게

  // 레인 구분선 — 사격선에서 백스톱까지.
  const laneMat = decal({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.25, opacity: 0.32 });
  const laneLen = LINE_Z + HALF_L - 8;
  for (const x of BOOTH_EDGES) art.add(laneMat, floorPlane(0.16, laneLen, x, LINE_Z - laneLen / 2 - 1, 0.03));
  // 부스마다 과녁 쪽으로 흐르는 청록 꺾쇠(60m).
  const chevTex = chevronTexture({ key: "range-lane" }).clone();
  chevTex.repeat.set(1, 60 / 5);
  chevTex.needsUpdate = true;
  const chevMat = decal({ map: chevTex, color: CYAN, emissive: CYAN, emissiveIntensity: 0.9, emissiveMap: chevTex, opacity: 0.26 });
  for (const cx of BOOTH_CENTERS) art.add(chevMat, floorPlane(2.4, 60, cx, LINE_Z - 2.5 - 30, 0.038));
  animated(new THREE.Object3D(), (dt) => { chevTex.offset.y -= dt * 0.5; });

  // 거리선 · 숫자 — 100m까지 10m마다, 그 뒤 25m마다. 25의 배수는 금빛.
  const tickMat = decal({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.2, opacity: 0.2 });
  const majorMat = decal({ color: 0xffd166, emissive: 0xffd166, emissiveIntensity: 0.5, opacity: 0.5 });
  for (let d = 10; LINE_Z - d > -HALF_L + 16; d += 5) {
    if (d <= 100 ? d % 10 !== 0 && d % 25 !== 0 : d % 25 !== 0) continue;
    const z = LINE_Z - d;
    const major = d % 25 === 0;
    art.add(major ? majorMat : tickMat, floorPlane(HALF_W * 2 - 4, major ? 0.22 : 0.1, 0, z, 0.033));
    const numMat = decal({
      map: textTexture({ key: `range-d${d}`, text: `${d}m`, w: 512, h: 256, color: major ? 0xffd166 : 0xffffff,
        font: '800 150px "Rajdhani", "Arial Black", sans-serif' }),
      opacity: major ? 0.85 : 0.5,
    });
    for (const side of [-1, 1]) art.add(numMat, floorPlane(6.4, 3.2, side * (HALF_W - 4.4), z + 2.2, 0.036));
  }

  // ── 사격 부스 — 칸막이(강철 아래 + 유리 위), 받침대, 지붕과 그 밑의 등 · 빛줄기, 번호.
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x9fdcff, transparent: true, opacity: 0.14, roughness: 0.06, metalness: 0.2, depthWrite: false, side: THREE.DoubleSide,
  });
  const boothMid = BOOTH_FRONT + BOOTH_DEPTH / 2;
  for (const x of BOOTH_EDGES) {
    colliders.push(new THREE.Box3(new THREE.Vector3(x - 0.2, 0, BOOTH_FRONT), new THREE.Vector3(x + 0.2, BOOTH_H, BOOTH_FRONT + BOOTH_DEPTH)));
    art.box(steel, 0.32, 1.7, BOOTH_DEPTH, x, 0.85, boothMid);
    glassArt.add(glassMat, blockGeometry(0.08, BOOTH_H - 1.7, BOOTH_DEPTH - 0.4, x, 1.7 + (BOOTH_H - 1.7) / 2, boothMid));
    for (const z of [BOOTH_FRONT, BOOTH_FRONT + BOOTH_DEPTH]) art.box(steelDark, 0.42, BOOTH_H, 0.42, x, BOOTH_H / 2, z);
    glowArt.add(cyanGlow, blockGeometry(0.12, 0.12, BOOTH_DEPTH, x, BOOTH_H + 0.04, boothMid));
    glowArt.add(amberGlow, blockGeometry(0.36, 0.06, BOOTH_DEPTH, x, 1.73, boothMid));
    // 칸막이 기둥에서 지붕까지 — 가는 강철 기둥.
    art.box(steelDark, 0.3, CANOPY_Y - BOOTH_H, 0.3, x, BOOTH_H + (CANOPY_Y - BOOTH_H) / 2, BOOTH_FRONT + 0.2);
  }
  // 지붕 — 사격대 위를 덮는 강철 판(밑면에 부스 등). 판정: 부스 안에서 뛰면 머리가 닿는다.
  const canopyW = 118;
  const canopyD = BOOTH_DEPTH + 1.4;
  solid(blockGeometry(canopyW, 0.7, canopyD, 0, CANOPY_Y + 0.35, BOOTH_FRONT + canopyD / 2 - 0.3), steelDark);
  // 지붕 앞 흐르는 LED 띠(사격장 쪽을 향한다)와 뒤쪽 호박빛 띠.
  const frontLed = marqueeTexture("canopy", AMBER).clone();
  frontLed.repeat.set(canopyW / 4, 1);
  frontLed.needsUpdate = true;
  const frontLedMat = new THREE.MeshBasicMaterial({ map: frontLed, toneMapped: false });
  const frontStrip = new THREE.Mesh(wallPlane(canopyW, 0.5, 0, CANOPY_Y + 0.35, BOOTH_FRONT - 0.33, "-z"), frontLedMat);
  group.add(frontStrip);
  const backLed = frontLed.clone();
  backLed.needsUpdate = true;
  group.add(new THREE.Mesh(wallPlane(canopyW, 0.5, 0, CANOPY_Y + 0.35, BOOTH_FRONT + canopyD - 0.27, "+z"), new THREE.MeshBasicMaterial({ map: backLed, toneMapped: false })));
  animated(new THREE.Object3D(), (dt) => {
    frontLed.offset.x += dt * 0.9;
    backLed.offset.x -= dt * 0.9;
  });
  const coneTex = beamTexture({ key: "range-cone" }).clone();
  coneTex.repeat.set(1, -1);
  coneTex.offset.set(0, 1);
  coneTex.needsUpdate = true;
  const coneMat = additive({ map: coneTex, color: 0xffe6c0, opacity: 0.08 }); // 부스 안에 서면 빛줄기 면이 눈앞에 온다 — 옅게
  const counterTop = standard(0x2a2118, { roughness: 0.45, metalness: 0.15 });
  const tubeGlow = glow(0xfff1d6, 1.3);
  BOOTH_CENTERS.forEach((cx, i) => {
    const n = i + 1;
    const cz = BOOTH_FRONT + 0.8;
    // 받침대 — 1.1m라 걸어서 넘는다(디딤 높이 1.5).
    colliders.push(new THREE.Box3(new THREE.Vector3(cx - 7.5, 0, cz - 0.7), new THREE.Vector3(cx + 7.5, 1.1, cz + 0.7)));
    art.box(steel, 15, 1.0, 1.4, cx, 0.5, cz);
    art.box(counterTop, 15.2, 0.12, 1.6, cx, 1.06, cz);
    glowArt.add(amberGlow, blockGeometry(15, 0.06, 0.06, cx, 1.0, cz - 0.82));
    // 레인 모니터 — 받침대 오른쪽, 사격수 쪽으로 기울어 있다.
    const monGeo = new THREE.PlaneGeometry(1.7, 1.06);
    monGeo.rotateX(-0.55);
    monGeo.translate(cx + 4.6, 1.62, cz + 0.15);
    glowArt.add(new THREE.MeshBasicMaterial({ map: monitorTexture(n), toneMapped: false }), monGeo);
    art.box(steelDark, 0.2, 0.5, 0.2, cx + 4.6, 1.3, cz - 0.1);
    // 부스 등(지붕 밑면)과 받침대로 떨어지는 빛줄기.
    // 등은 가는 LED 관 둘 — 넓은 판이면 부스 뒤에서 볼 때 하얀 덩어리가 시야 위를 덮었다.
    for (const dz of [2.5, 3.9]) glowArt.add(tubeGlow, blockGeometry(9, 0.1, 0.16, cx, CANOPY_Y - 0.08, BOOTH_FRONT + dz));
    const cone = new THREE.CylinderGeometry(1.2, 3.6, CANOPY_Y - 0.2, 24, 1, true);
    cone.translate(cx, (CANOPY_Y - 0.2) / 2, BOOTH_FRONT + 3.2);
    glowArt.add(coneMat, cone);
    // 부스 번호 — 지붕 뒤 가장자리 위에 서서 사격대 뒤(스폰 쪽)를 본다. 예전엔 지붕 밑 앞쪽에 매달아 부스 안 사격수의 시야 위를
    // 가렸다.
    const numMat = new THREE.MeshBasicMaterial({
      map: signTexture({ key: `range-booth-${n}`, title: String(n).padStart(2, "0"), sub: "LANE", color: 0xffffff, glowColor: AMBER, w: 512, h: 256 }),
      transparent: true, depthWrite: false,
    });
    glowArt.add(numMat, wallPlane(3.2, 1.6, cx, CANOPY_Y + 1.6, BOOTH_FRONT + BOOTH_DEPTH + 0.95, "+z"));
  });

  // ── 담 — 콘크리트 판넬에 청록 이음매. 사격 차폐 · 충돌.
  const wallMat = standard(0xffffff, {
    map: wallPanelTexture({ key: "rangeWall2", base: 0x23272f, seam: 0x111317, bolt: 0x4f5661 }),
    emissiveMap: seamGlowTexture({ key: "range-cyan", color: CYAN }), emissive: 0xffffff, emissiveIntensity: 0.35,
    roughness: 0.6, metalness: 0.2,
  });
  const t = 2;
  for (const s of [
    { w: HALF_W * 2 + t * 2, d: t, x: 0, z: -HALF_L },
    { w: HALF_W * 2 + t * 2, d: t, x: 0, z: HALF_L },
    { w: t, d: HALF_L * 2, x: -HALF_W, z: 0 },
    { w: t, d: HALF_L * 2, x: HALF_W, z: 0 },
  ]) {
    solid(blockGeometry(s.w, WALL_H, s.d, s.x, WALL_H / 2, s.z, 0.12), wallMat);
    // 담 위에서 천장까지 보이지 않는 벽 — 담을 넘어 빠져나가지 못하게(다른 맵의 buildCeiling과 같다). 로켓은 담 높이 위의 상자를
    // 무시하므로(main.js의 rocketBlockers) 하늘로 쏜 로켓이 허공에서 터지지 않는다.
    colliders.push(new THREE.Box3(
      new THREE.Vector3(s.x - s.w / 2, WALL_H, s.z - s.d / 2), new THREE.Vector3(s.x + s.w / 2, CEIL_H + 4, s.z + s.d / 2),
    ));
  }
  // 보이지 않는 천장 — 스프링 · 로켓 점프로 하늘로 빠져나가지 못하게.
  colliders.push(new THREE.Box3(new THREE.Vector3(-HALF_W, CEIL_H, -HALF_L), new THREE.Vector3(HALF_W, CEIL_H + 4, HALF_L)));
  // 담의 빛줄 — 양옆 담 안쪽 면을 따라 가로로 세 단, 바닥 가까이 호박빛 한 단.
  for (const side of [-1, 1]) {
    for (const y of [12, 31, 58]) glowArt.add(cyanGlow, blockGeometry(0.12, 0.2, HALF_L * 2 - 4, side * (HALF_W - 1.05), y, 0));
    glowArt.add(amberGlow, blockGeometry(0.1, 0.12, HALF_L * 2 - 4, side * (HALF_W - 1.05), 2.4, 0));
  }

  // ── 백스톱 — 흙 둔덕 두 단, 위에 강철 방탄판, 모서리 빛줄, 그 위 LED 스크린과 흐르는 LED 띠. 사격 차폐 · 충돌.
  const berm = standard(0xffffff, { map: concreteTexture({ key: "rangeBerm", base: 0x5a4a39 }), roughness: 1 });
  solid(blockGeometry(HALF_W * 2, 12, 12, 0, 6, -HALF_L + 7, 0.15), berm);
  solid(blockGeometry(HALF_W * 2, 8, 8, 0, 16, -HALF_L + 5, 0.15), berm);
  glowArt.add(amberGlow, blockGeometry(HALF_W * 2 - 2, 0.16, 0.16, 0, 12.05, -HALF_L + 13.05));
  glowArt.add(amberGlow, blockGeometry(HALF_W * 2 - 2, 0.16, 0.16, 0, 20.05, -HALF_L + 9.05));
  for (let x = -HALF_W + 8; x <= HALF_W - 8; x += 14) {
    const plate = new THREE.BoxGeometry(12, 0.5, 5);
    plate.rotateX(-0.55);
    plate.translate(x, 21.6, -HALF_L + 6);
    art.add(steel, plate);
  }
  art.box(steelDark, 90, 26, 1, 0, 34, -HALF_L + 1.6);
  const screenMat = new THREE.MeshBasicMaterial({ map: screenTexture(), fog: false, toneMapped: false });
  group.add(new THREE.Mesh(wallPlane(86, 21.5, 0, 34, -HALF_L + 2.15, "+z"), screenMat));
  for (const y of [22.8, 45.2]) glowArt.add(amberGlow, blockGeometry(90, 0.3, 0.3, 0, y, -HALF_L + 2.2));
  for (const x of [-44.85, 44.85]) glowArt.add(amberGlow, blockGeometry(0.3, 22.6, 0.3, x, 34, -HALF_L + 2.2));
  const screenLed = marqueeTexture("screen", AMBER).clone();
  screenLed.repeat.set(30, 1);
  screenLed.needsUpdate = true;
  group.add(new THREE.Mesh(wallPlane(86, 0.9, 0, 21.6, -HALF_L + 2.2, "+z"), new THREE.MeshBasicMaterial({ map: screenLed, fog: false, toneMapped: false })));
  let screenT = 0;
  animated(new THREE.Object3D(), (dt) => {
    screenT += dt;
    screenLed.offset.x -= dt * 0.8;
    screenMat.color.setScalar(0.88 + 0.12 * Math.sin(screenT * 1.6)); // 은은히 숨 쉰다
  });

  // ── 조명 문 — 25m마다 레인을 가로지르는 높은 빔과 등, 바닥의 빛 웅덩이, 가운데 거리판, 양옆 담의 세로 빛기둥.
  const poolMat = additive({ map: radialGlowTexture(), color: 0xffe8c0, opacity: 0.16 });
  const gantryZs = [];
  for (let d = 0; LINE_Z - d > -HALF_L + 20; d += 25) {
    const z = LINE_Z - d - 2;
    gantryZs.push(z);
    art.box(steelDark, HALF_W * 2 - 2.4, 1.4, 1.4, 0, 30, z);
    for (const side of [-1, 1]) {
      art.box(steelDark, 1.2, 30, 1.2, side * (HALF_W - 1.8), 15, z);
      glowArt.add(cyanGlow, blockGeometry(0.14, WALL_H - 2, 0.34, side * (HALF_W - 1.08), WALL_H / 2, z));
    }
    glowArt.add(amberGlow, blockGeometry(HALF_W * 2 - 4, 0.1, 0.12, 0, 29.25, z + 0.72));
    for (const x of [-48, -32, -16, 0, 16, 32, 48]) {
      glowArt.add(whiteGlow, blockGeometry(3.2, 0.16, 0.6, x, 29.2, z));
      const pool = new THREE.Mesh(floorPlane(18, 18, x, z, 0.02), poolMat);
      pool.renderOrder = 1;
      group.add(pool);
    }
    if (d > 0) {
      art.box(steelDark, 11, 3.2, 0.4, 0, 27.6, z + 0.6);
      const boardMat = new THREE.MeshBasicMaterial({
        map: signTexture({ key: `range-gantry-${d}`, title: `${d} M`, color: 0xffffff, glowColor: AMBER, w: 1024, h: 256 }),
        transparent: true, depthWrite: false, fog: false,
      });
      glowArt.add(boardMat, wallPlane(10, 2.5, 0, 27.6, z + 0.82, "+z"));
    }
  }

  // ── LED 광고판 — 조명 문 사이, 양옆 담에.
  const bbBack = new THREE.MeshBasicMaterial({ color: 0x080b12 });
  for (let i = 0; i + 1 < gantryZs.length; i++) {
    const z = (gantryZs[i] + gantryZs[i + 1]) / 2;
    for (const side of [-1, 1]) {
      const b = BILLBOARDS[(i * 2 + (side > 0 ? 1 : 0)) % BILLBOARDS.length];
      const wx = side * (HALF_W - 1.3);
      art.box(steelDark, 0.4, 10.6, 19.4, wx, 20, z);
      const mat = new THREE.MeshBasicMaterial({
        map: signTexture({ key: `range-bb-${b.key}`, title: b.title, sub: b.sub, color: 0xffffff, glowColor: b.glow, w: 1024, h: 512 }),
        transparent: true, depthWrite: false,
      });
      glowArt.add(bbBack, wallPlane(18.6, 9.8, side * (HALF_W - 1.52), 20, z, side < 0 ? "+x" : "-x"));
      glowArt.add(mat, wallPlane(18.4, 9.2, side * (HALF_W - 1.54), 20, z, side < 0 ? "+x" : "-x"));
      for (const y of [14.75, 25.25]) glowArt.add(glow(b.glow, 1.6), blockGeometry(0.16, 0.16, 19.4, side * (HALF_W - 1.52), y, z));
    }
  }

  // ── 과녁 자리 — 서 있는 인형: 발밑 빛 고리 + 도는 점선 고리 + 빛기둥 + 머리 위 거리 간판. 걷는 인형: 레일과 흐르는 불빛 · 양 끝 기둥.
  const padMat = decal({ color: AMBER, emissive: AMBER, emissiveIntensity: 0.9, opacity: 0.85 });
  const railMat = glow(0xff8f3a, 1.2);
  const dashMat = additive({ map: dashRingTexture(), color: AMBER, opacity: 0.55 });
  const columnTex = beamTexture({ key: "range-column" });
  const columnMat = additive({ map: columnTex, color: AMBER, opacity: 0.16 });
  const railLed = marqueeTexture("rail", 0xff8f3a).clone();
  railLed.needsUpdate = true;
  const railLeds = [];
  for (const spec of RANGE_TARGETS) {
    const z = LINE_Z - spec.dist;
    if (spec.moving) {
      const { from, to } = spec.moving;
      const len = to - from + 3;
      glowArt.add(railMat, floorPlane(len, 0.22, (from + to) / 2, z - 1.6, 0.04));
      glowArt.add(railMat, floorPlane(len, 0.22, (from + to) / 2, z + 1.6, 0.04));
      const led = railLed.clone();
      led.repeat.set(len / 4, 1);
      led.needsUpdate = true;
      railLeds.push(led);
      const strip = new THREE.Mesh(floorPlane(len, 0.6, (from + to) / 2, z, 0.041), new THREE.MeshBasicMaterial({
        map: led, transparent: true, opacity: 0.75, depthWrite: false, blending: THREE.AdditiveBlending,
      }));
      group.add(strip);
      for (const x of [from - 2.2, to + 2.2]) {
        art.box(steel, 0.7, 2.6, 0.7, x, 1.3, z);
        glowArt.add(glow(0xff8f3a, 1.8), blockGeometry(0.76, 0.22, 0.76, x, 2.7, z));
      }
    } else {
      const ring = new THREE.RingGeometry(2.0, 2.35, 48);
      ring.rotateX(-Math.PI / 2);
      ring.translate(spec.x, 0.045, z);
      art.add(padMat, ring);
      const dashGeo = new THREE.PlaneGeometry(6.2, 6.2);
      dashGeo.rotateX(-Math.PI / 2);
      const dash = new THREE.Mesh(dashGeo, dashMat);
      dash.position.set(spec.x, 0.05, z);
      dash.renderOrder = 2;
      group.add(dash);
      animated(dash, (dt) => { dash.rotation.y += dt * 0.5; });
      for (const a of [0, Math.PI / 2]) {
        const col = new THREE.PlaneGeometry(3.6, 12);
        col.rotateY(a);
        col.translate(spec.x, 6, z);
        glowArt.add(columnMat, col);
      }
    }
    const signMat = new THREE.MeshBasicMaterial({
      map: signTexture({ key: `range-sign-${spec.id}`, title: `${spec.dist} M`, sub: spec.moving ? "MOVING" : "", color: 0xffffff,
        glowColor: spec.moving ? 0xff8f3a : AMBER, w: 1024, h: 256 }),
      transparent: true, depthWrite: false, fog: false, // 먼 과녁의 거리 간판도 또렷하게
    });
    const sx = spec.moving ? spec.moving.to + 2.2 : spec.x;
    const sy = spec.moving ? 4.8 : 12.5;
    glowArt.add(signMat, wallPlane(spec.moving ? 5 : 6.4, spec.moving ? 1.25 : 1.6, sx, sy, z + 0.4, "+z"));
  }
  animated(new THREE.Object3D(), (dt) => { for (const led of railLeds) led.offset.x += dt * 1.2; });

  // ── 무기 전시대 — 사격대 뒤(스폰 뒤쪽)에 빛나는 받침대 여덟, 그 위에서 무기가 천천히 돈다. 뒤 담에 "ARMORY" 간판.
  const armZ = LINE_Z + 25;
  ARMORY.forEach(([weaponId, label], i) => {
    const x = -42 + i * 12;
    const base = new THREE.CylinderGeometry(1.9, 2.2, 1.2, 32);
    base.translate(x, 0.6, armZ);
    art.add(steel, base);
    colliders.push(new THREE.Box3(new THREE.Vector3(x - 2, 0, armZ - 2), new THREE.Vector3(x + 2, 1.2, armZ + 2)));
    const top = new THREE.RingGeometry(1.5, 1.85, 40);
    top.rotateX(-Math.PI / 2);
    top.translate(x, 1.22, armZ);
    glowArt.add(amberGlow, top);
    const col = new THREE.CylinderGeometry(1.4, 1.7, 5, 24, 1, true);
    col.translate(x, 3.7, armZ);
    glowArt.add(columnMat, col);
    const model = showcaseModel(weaponId, 3.4);
    if (model) {
      let tt = i * 0.8;
      model.position.set(x, 3.4, armZ);
      model.rotation.y = i * 0.7;
      group.add(model);
      animated(model, (dt) => {
        tt += dt;
        model.rotation.y += dt * 0.45;
        model.position.y = 3.4 + Math.sin(tt * 1.2) * 0.12;
      });
    }
    const labelMat = new THREE.MeshBasicMaterial({
      map: signTexture({ key: `range-arm-${weaponId}`, title: label, color: 0xffffff, glowColor: AMBER, w: 1024, h: 256 }),
      transparent: true, depthWrite: false,
    });
    glowArt.add(labelMat, wallPlane(4, 1, x, 0.62, armZ - 2.25, "-z"));
  });
  for (const x of [-28, 0, 28]) { // 무기는 1인칭과 같은 어두운 금속이라 앞에서 비춰야 보인다(로비 진열대와 같은 까닭)
    const light = new THREE.PointLight(0xfff0dc, 40, 30, 2);
    light.position.set(x, 8, armZ - 4);
    group.add(light);
  }
  const armorySign = new THREE.MeshBasicMaterial({
    map: signTexture({ key: "range-armory", title: "ARMORY", sub: "EVERY WEAPON · READY TO FIRE", color: 0xffffff, glowColor: CYAN }),
    transparent: true, depthWrite: false,
  });
  glowArt.add(armorySign, wallPlane(40, 10, 0, 16, HALF_L - 1.1, "-z"));

  // ── 먼지 빛 알갱이 — 조명 아래 떠다닌다.
  const dustCount = 700;
  const dustPos = new Float32Array(dustCount * 3);
  const r = rng(77);
  for (let i = 0; i < dustCount; i++) {
    dustPos[i * 3] = (r() * 2 - 1) * (HALF_W - 4);
    dustPos[i * 3 + 1] = 0.6 + r() * 26;
    dustPos[i * 3 + 2] = LINE_Z + 26 - r() * 170;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute("position", new THREE.BufferAttribute(dustPos, 3));
  const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({
    map: radialGlowTexture(), color: 0xffe2b8, size: 0.32, transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  group.add(dust);
  let dustT = 0;
  animated(dust, (dt) => {
    dustT += dt;
    dust.position.y = Math.sin(dustT * 0.18) * 0.9;
    dust.position.x = Math.sin(dustT * 0.07) * 1.4;
  });

  art.flush(group);
  glowArt.flush(group, { castShadow: false, receiveShadow: false });
  glassArt.flush(group, { castShadow: false, receiveShadow: false });

  const spawns = { red: [RANGE_SPAWN], blue: [{ x: 0, z: -100 }] };
  const bounds = { halfWidth: HALF_W, halfLength: HALF_L, wallGapHalfWidth: HALF_W };
  // 안개는 멀리(200m 인형이 흐려지지 않게), 그림자는 사격장 전체를 덮게.
  const env = {
    background: 0x0b111c, fog: [0x0b111c, 300, 760], ambient: 0.44,
    hemi: [0xa6bce6, 0x1a1c22, 0.62], sun: { color: 0xfff0db, intensity: 1.05, dir: [0.3, 0.9, 0.45] }, shadowRadius: 175,
  };
  return { colliders, obstacles, spawns, bounds, decorations, env };
}

// ── 과녁 인형 ─────────────────────────────────────────────────────────────────────────
// 매치의 적과 같은 모양(hp · alive · group · hittables · takeDamage · applyKnockback · applyLaunch · applyRoot)이라 main.js의 판정
// (히트스캔 · 근접 · 화염 · 폭발 · 수류탄 직격 · 지뢰 · 올가미)이 그대로 맞힌다. 총을 들고 있지만 쏘지는 않는다. 머리 위에 체력 막대가 뜬다.
class RangeTarget {
  constructor(scene, spec) {
    this.spec = spec;
    this.z = LINE_Z - spec.dist;
    this.homeX = spec.moving ? spec.moving.from : spec.x;
    const body = createHumanoidBody({ bodyColor: spec.moving ? 0xe0762c : 0xd29a3c });
    // 사람 모델의 팔은 늘 총을 쥐는 자세라 총을 든 채로 둔다(빈손이면 허공을 겨눈다) — 쏘지는 않는다.
    body.setGunModel(spec.moving ? "burstRifle" : "assaultRifle");
    this._humanoid = body;
    this.group = body.group;
    this.bodyMesh = body.bodyMesh;
    this.headMesh = body.headMesh;
    this.group.rotation.y = Math.PI; // 사격선(+z)을 본다 — 뒤로 돌아가면 칼 뒤치기가 된다
    this.group.visible = false;
    scene.add(this.group);

    this.barCanvas = document.createElement("canvas");
    this.barCanvas.width = 256;
    this.barCanvas.height = 56;
    this.barTex = new THREE.CanvasTexture(this.barCanvas);
    this.barTex.colorSpace = THREE.SRGBColorSpace;
    this.bar = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.barTex, transparent: true, depthWrite: false }));
    this.bar.scale.set(3.4, 0.74, 1);
    this.bar.position.y = CHARACTER.height + 1.15;
    this.group.add(this.bar);

    this.knock = new THREE.Vector2(); // 밀려나는 속도(x, z)
    this.offset = new THREE.Vector2(); // 밀려난 거리 — 천천히 제자리로 돌아온다
    this.spawn();
    this.group.visible = false;
  }

  get hittables() {
    return [this.bodyMesh, this.headMesh];
  }

  spawn() {
    this.hp = TARGET_HP;
    this.alive = true;
    this.respawnTimer = 0;
    this.sinceHit = 99;
    this.x = this.homeX;
    this.dir = 1;
    this.y = 0;
    this.vy = 0;
    this.rootTimer = 0;
    this.knock.set(0, 0);
    this.offset.set(0, 0);
    this.damageStartAt = null;
    this.lastTtk = null;
    this.group.visible = true;
    this._place();
    this._drawBar();
  }

  takeDamage(amount) {
    if (!this.alive || !(amount > 0)) return;
    const now = performance.now();
    if (this.hp >= TARGET_HP) this.damageStartAt = now; // 가득 찬 체력에서 맞기 시작한 시각 — 처치 시간의 출발점
    this.hp = Math.max(0, this.hp - amount);
    this.sinceHit = 0;
    if (this.hp <= 0) {
      this.alive = false;
      this.group.visible = false;
      this.respawnTimer = RESPAWN_SEC;
      this.lastTtk = this.damageStartAt != null ? (now - this.damageStartAt) / 1000 : null;
    }
    this._drawBar();
  }

  applyKnockback(x, z) {
    if (this.rootTimer > 0) return;
    this.knock.x += x;
    this.knock.y += z;
  }

  applyLaunch(strength) {
    if (this.rootTimer > 0) return;
    this.vy = Math.max(this.vy, strength);
  }

  applyRoot(seconds) {
    if (!this.alive || !(seconds > 0)) return;
    this.rootTimer = Math.max(this.rootTimer, seconds);
    this.knock.set(0, 0);
    if (this.vy > 0) this.vy = 0;
  }

  update(dt) {
    if (!this.alive) {
      this.respawnTimer -= dt;
      if (this.respawnTimer <= 0) this.spawn();
      return;
    }
    this.rootTimer = Math.max(0, this.rootTimer - dt);
    this.sinceHit += dt;
    if (this.sinceHit > REGEN_AFTER && this.hp < TARGET_HP) {
      this.hp = TARGET_HP;
      this.damageStartAt = null;
      this._drawBar();
    }
    const m = this.spec.moving;
    if (m && this.rootTimer <= 0) {
      this.x += this.dir * m.speed * dt;
      if (this.x > m.to) { this.x = m.to; this.dir = -1; }
      if (this.x < m.from) { this.x = m.from; this.dir = 1; }
    }
    // 밀려남 — 속도가 빠르게 잦아들고, 밀려난 거리는 천천히 제자리로 돌아온다(서 있는 인형이 레인을 벗어나지 않게).
    this.offset.x += this.knock.x * dt;
    this.offset.y += this.knock.y * dt;
    const damp = Math.exp(-6 * dt);
    this.knock.multiplyScalar(damp);
    if (this.knock.lengthSq() < 4) this.offset.multiplyScalar(Math.exp(-1.6 * dt));
    // 띄우기 — 중력으로 떨어져 바닥에 선다.
    if (this.y > 0 || this.vy > 0) {
      this.vy -= GRAVITY * dt;
      this.y += this.vy * dt;
      if (this.y <= 0) { this.y = 0; this.vy = 0; }
    }
    this._place();
    this._humanoid.update(dt);
  }

  _place() {
    const limit = HALF_W - 3;
    const x = THREE.MathUtils.clamp(this.x + this.offset.x, -limit, limit);
    this.group.position.set(x, this.y, this.z + this.offset.y);
  }

  // 체력 막대 — 체력이 바뀔 때만 다시 그린다. 초록 → 노랑 → 빨강.
  _drawBar() {
    const g = this.barCanvas.getContext("2d");
    const w = this.barCanvas.width, h = this.barCanvas.height;
    const k = this.hp / TARGET_HP;
    g.clearRect(0, 0, w, h);
    g.fillStyle = "rgba(8, 10, 14, 0.78)";
    roundRect(g, 4, 10, w - 8, h - 20, 10);
    g.fill();
    const color = k > 0.6 ? "#5fe08f" : k > 0.3 ? "#ffd166" : "#ff5c5c";
    g.fillStyle = color;
    roundRect(g, 9, 15, Math.max(0, (w - 18) * k), h - 30, 7);
    g.fill();
    g.font = '800 26px "Rajdhani", "Arial", sans-serif';
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillStyle = "#ffffff";
    g.shadowColor = "rgba(0,0,0,0.8)";
    g.shadowBlur = 4;
    g.fillText(`${Math.ceil(this.hp)} / ${TARGET_HP}`, w / 2, h / 2 + 1);
    g.shadowBlur = 0;
    this.barTex.needsUpdate = true;
  }
}

function roundRect(g, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  g.beginPath();
  g.moveTo(x + rr, y);
  g.arcTo(x + w, y, x + w, y + h, rr);
  g.arcTo(x + w, y + h, x, y + h, rr);
  g.arcTo(x, y + h, x, y, rr);
  g.arcTo(x, y, x + w, y, rr);
  g.closePath();
}

// 과녁 묶음 — 사격장에 들어갈 때 setActive(true)로 세우고, 나갈 때 숨긴다. list는 main.js가 opponents로 쓴다.
export function createRangeTargets(scene) {
  const list = RANGE_TARGETS.map((spec) => new RangeTarget(scene, spec));
  let active = false;
  return {
    list,
    setActive(on) {
      active = on;
      for (const target of list) {
        if (on) target.spawn();
        else target.group.visible = false;
      }
    },
    update(dt) {
      if (!active) return;
      for (const target of list) target.update(dt);
    },
  };
}
