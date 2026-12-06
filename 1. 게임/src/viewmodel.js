// 1인칭 손·무기 모델(뷰모델).
//
// 월드 씬에 넣으면 총이 벽을 뚫고 나가 보이므로, 전용 씬과 전용 카메라를 따로 두고
// 월드를 그린 뒤 깊이 버퍼만 지우고 그 위에 덧그린다. FPS에서 흔히 쓰는 방식이고,
// 덕분에 뷰모델 크기를 월드 스케일과 무관하게 잡을 수 있다.

import * as THREE from "three";
import {
  PIXEL_PAINT_BODY, PIXEL_PAINT_BARREL, PIXEL_PAINT_GRIP, PIXEL_PAINT_TANK,
  drawComputerScreen, pixelText, pixelTextWidth, ARCADE_TUBE, ARCADE_BODY, ARCADE_GRIP, ARCADE_HUES, arcadeBombCells, drawArcadeScreen,
  PIXEL_LAUNCHER_TUBE, PIXEL_LAUNCHER_BODY, PIXEL_LAUNCHER_GRIP, PIXEL_RPG_TUBE, PIXEL_RPG_PARTS, PIXEL_RPG_ROCKET, PIXEL_RPG_FINS, PIXEL_RPG_SIGHT, pixelCells, pixelLathe,
  PIXEL_SPRING_BASE, PIXEL_SPRING_STAR, pixelHelix,
  SCYTHE_BACK, SCYTHE_FRONT, scytheUv, paintReaperBlade, paintRuneRing, paintSlash, paintTatter,
  PIXEL_SCYTHE_SHAFT, pixelScytheBlade, paintCyberBlade, paintCyberHud, NEON_RAMP, pixelBowArt, PIXEL_BOW_ARROW,
  PIXEL_SNIPER_ART, PIXEL_SNIPER_MAG, PIXEL_FLAME_ART, PIXEL_HANDGUN_SLIDE, PIXEL_HANDGUN_BODY, PIXEL_HANDGUN_MAG, PIXEL_C4_ART, PIXEL_C4_TOP,
  PIXEL_COLORS, drawVoidDisk,
  PIXEL_GRENADE_BODY, PIXEL_SPRAY_BODY, PIXEL_SPRAY_SHELLS, PIXEL_SPRAY_GRIP, PIXEL_SPRAY_BARREL, PIXEL_SPRAY_MUZZLE, pixelDualArt,
} from "./skinArt.js";
import { WEAPONS } from "./config.js";
import { studioEnv } from "./studioEnv.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { crystalMaterial, crystalPrism, crystalKnifeShards } from "./crystalFx.js";
import { ropeMaterial, dragonRopeMaterial } from "./stopperFx.js";
import { chainLinkGeometry, chainMaterial, strandMaterial, layChain, circlePoints, voidCore, voidSigil, obsidianClawGeometry, glowSprite, dragonBody, dragonHead } from "./stopperSkins.js";
import { demonGunSculpt, demonGunSculptLow, lavaMaterial, lavaFlowMaterial, DEMON_SKULL_HOME, DEMON_JAW_HINGE } from "./demonSculpt.js";
import { meshSDF, refineMesh, ellipsoid, sphere, roundCone, blend, smax, noise3 } from "./sdfMesh.js";
import { HAND_POSES, handGeometry, handPalmGeometry, buildFingers, setFingerCurl, skinMaterial, sleeveGroup } from "./hands.js";
import { createReloadAnimator } from "./reloadAnim.js";
import { createInspect, inspectKindFor } from "./inspectAnim.js";

// ── 재질 ──────────────────────────────────────────────────────────────────────
// 부품을 금속/폴리머/강재/흑연처리강/고무/목재/황동/유리로 갈라 거칠기·금속성을 다르게
// 준다. 예전에는 거의 모든 부품이 METAL·DARK 두 가지뿐이어서, 형태를 아무리 잘게 나눠도
// 같은 조명 아래에서 한 덩어리 회색 플라스틱으로 보였다 — 재질이 갈리면 반사가 달라져
// 부품 경계와 윤곽이 눈에 들어온다(사용자 요청 — "모든 무기들을 전체적으로 고퀄로").
// (주의) 이 씬에는 환경맵이 없다 — MeshStandardMaterial의 금속은 "주변을 반사"해서
// 밝아지는 재질이라, metalness를 1에 가깝게 주면 반사할 환경이 없어 오히려 거의 검게
// 나온다. 그래서 금속성은 0.5~0.65에서 멈추고 밝기는 색으로 올리고, "쇠 느낌"은 조명
// 하이라이트(낮은 roughness)로 낸다.
const METAL = new THREE.MeshStandardMaterial({ color: 0x4a515a, roughness: 0.4, metalness: 0.55 });
const DARK = new THREE.MeshStandardMaterial({ color: 0x282d34, roughness: 0.7, metalness: 0.25 });
// 폴리머(플라스틱) 부품 — 금속과 달리 거칠고 거의 반사하지 않아 리시버·핸드가드·개머리판이
// 총열·볼트와 구분된다.
const POLY = new THREE.MeshStandardMaterial({ color: 0x2a2e34, roughness: 0.92, metalness: 0.04 });
// 노출된 강재(총열·볼트·공이) — 가장 밝고 가장 매끈하다. 총에서 "쇠"로 보여야 하는 부분.
const STEEL = new THREE.MeshStandardMaterial({ color: 0xbcc4cc, roughness: 0.26, metalness: 0.6 });
// 흑연처리(블루잉)된 강재 — 거의 검지만 금속성이 높아 각도에 따라 번쩍인다.
const BLUED = new THREE.MeshStandardMaterial({ color: 0x242a32, roughness: 0.36, metalness: 0.55 });
const RUBBER = new THREE.MeshStandardMaterial({ color: 0x121417, roughness: 1, metalness: 0 });
const BRASS = new THREE.MeshStandardMaterial({ color: 0xd8b24a, roughness: 0.3, metalness: 0.62 });
// 조준경 렌즈 — 살짝 자체발광시켜 "빛을 받아 반짝이는 유리"로 보이게 한다. 조명 각도와
// 무관하게 늘 렌즈처럼 보여야 해서 emissive를 쓴다.
const LENS = new THREE.MeshStandardMaterial({
  color: 0x2b5c8a, roughness: 0.06, metalness: 0.25, emissive: 0x0b2038, emissiveIntensity: 1,
});

// **들여다보는** 렌즈 유리 — 사용자 지적("스나이퍼는 그 조준경 사이로 적이 보여야할꺼
// 아니야")으로 새로 뒀다. 위 LENS는 불투명해서 조준경 안을 막아 버린다(겉에서 볼 때
// 유리처럼 보이게 만든 재질이다).
//
// 뷰모델은 월드를 다 그린 뒤 깊이만 지우고 덧그리므로(main.js의 render), 투명한 면은
// **이미 그려진 월드와 섞인다** — 그래서 이 유리를 통해 적이 그대로 보인다.
// depthWrite를 끄는 게 중요하다: 켜 두면 이 유리가 깊이 버퍼를 채워 뒤에 그려지는
// 조준선(십자선)을 가려 버린다.
const GLASS_SEE_THROUGH = new THREE.MeshBasicMaterial({
  color: 0x9fd8ff,
  transparent: true,
  opacity: 0.1, // 유리가 있다는 느낌만 — 적을 가리지 않는다
  depthWrite: false,
});

// ── 조준경을 세련되게 만드는 재료 (사용자 요청 — "조준경도 더 세련되게") ──────────
// 반사 방지 코팅 — 실제 조준경 대물렌즈를 비스듬히 보면 호박색/보라색으로 비친다. 아주 옅게
// 한 겹 더 얹어 "유리에 코팅이 돼 있다"는 느낌만 준다. 들여다볼 때 적을 가리면 안 되므로
// 불투명도는 GLASS_SEE_THROUGH보다도 낮다.
const LENS_COATING = new THREE.MeshBasicMaterial({
  color: 0xffa65c, transparent: true, opacity: 0.07, depthWrite: false, side: THREE.DoubleSide,
});
// 코팅은 **렌즈 테두리에만** 비치게 한다(고리 모양). 원판으로 덮으면 들여다볼 때 가운데가
// 호박색으로 물들어 적이 덜 보인다(사용자 지적 — "조준경을 했을떄, 적이 안 보이면 어떻게").
// 실제 코팅도 정면으로 보면 투명하고, 비스듬히 볼 때 가장자리만 빛난다.
function coatingRing(r, { x = 0, y = 0, z = 0 } = {}) {
  const mesh = new THREE.Mesh(new THREE.RingGeometry(r * 0.74, r, 32), LENS_COATING);
  mesh.position.set(x, y, z);
  return mesh;
}

// 무광 아노다이징 — 조준경 몸체. BLUED보다 살짝 거칠어 총몸과 재질 차이가 읽힌다.
const ANODIZED = new THREE.MeshStandardMaterial({ color: 0x1b1f25, roughness: 0.55, metalness: 0.45 });
// 널링(미끄럼 방지 홈) — 터렛·배율 링의 가는 홈. 몸체보다 밝아야 홈이 보인다.
const KNURL = new THREE.MeshStandardMaterial({ color: 0x3a414b, roughness: 0.42, metalness: 0.6 });
// 각인 — 터렛 눈금. 흰색 페인트가 채워진 각인처럼 보이게 살짝만 빛낸다.
const ENGRAVE = new THREE.MeshStandardMaterial({
  color: 0xd9dde2, emissive: 0x8a9099, emissiveIntensity: 0.35, roughness: 0.5,
});

// 발광 조준점 — 단단한 점 하나만 두면 "구슬"처럼 보인다. 실제 레드닷은 점 주위로 빛이
// 살짝 번진다. 그래서 심(core) + 더 큰 반투명 원(halo)을 겹친다. halo는 **가산 혼합**이라
// 뒤의 월드를 밝게 물들이기만 하고 가리지 않는다.
function glowDot(radius, coreMat, haloColor, { x = 0, y = 0, z = 0, halo = 3.2 } = {}) {
  const g = new THREE.Group();
  const core = new THREE.Mesh(new THREE.SphereGeometry(radius, 12, 10), coreMat);
  g.add(core);
  const haloMesh = new THREE.Mesh(
    new THREE.CircleGeometry(radius * halo, 20),
    new THREE.MeshBasicMaterial({
      color: haloColor, transparent: true, opacity: 0.22, depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  g.add(haloMesh);
  g.position.set(x, y, z);
  return g;
}

// 널링 링 — 원기둥 둘레에 가는 홈을 촘촘히 두른다(터렛·배율 링·조절 다이얼).
// axis는 cyl과 같다. 홈은 원기둥 바깥으로 아주 조금만 튀어나온다.
function knurledRing(r, len, mat, { x = 0, y = 0, z = 0, axis = "z", ribs = 18 } = {}) {
  const g = new THREE.Group();
  // z축(조준경 통을 감싸는 링)이면 **속이 뚫려 있어야** 한다 — 막힌 원기둥이면 통 안을
  // 막아 조준할 때 앞이 안 보인다(스나이퍼 배율 링에서 실제로 그랬다, 시야 검사가 잡았다).
  // 터렛 캡(y·x축)은 조준선 밖이라 막혀 있어도 된다.
  g.add(cyl(r, r, len, mat, { axis, seg: 24, open: axis === "z" }));
  for (let i = 0; i < ribs; i++) {
    const a = (i / ribs) * Math.PI * 2;
    const rib = box(0.0022, 0.0022, len * 0.96, KNURL);
    // 리브는 원기둥의 축 방향으로 눕힌다.
    if (axis === "z") rib.position.set(Math.cos(a) * r, Math.sin(a) * r, 0);
    else if (axis === "y") { rib.rotation.x = Math.PI / 2; rib.position.set(Math.cos(a) * r, 0, Math.sin(a) * r); }
    else { rib.rotation.y = Math.PI / 2; rib.position.set(0, Math.cos(a) * r, Math.sin(a) * r); }
    g.add(rib);
  }
  g.position.set(x, y, z);
  return g;
}

// 피카티니 마운트 — 레일을 무는 아래턱 + 가로 볼트 머리. 조준기 밑에 공통으로 붙인다.
function opticMount(w, d, { y = 0, z = 0 } = {}) {
  const g = new THREE.Group();
  g.add(roundedBox(w, 0.014, d, 0.004, ANODIZED, 0, y, z));
  g.add(box(w * 1.08, 0.006, d * 0.86, DARK, 0, y - 0.009, z)); // 레일을 무는 턱
  g.add(cyl(0.005, 0.005, 0.008, STEEL, { x: w / 2 + 0.004, y: y - 0.004, z, axis: "x", seg: 10 })); // 볼트 머리
  g.add(cyl(0.0035, 0.0035, 0.006, KNURL, { x: -w / 2 - 0.003, y: y - 0.004, z, axis: "x", seg: 8 })); // 너트
  return g;
}

// 조준기의 발광 조준선 색 — 붉은 점은 위 DOT_RED를 그대로 쓰고, 그 외 색만 더한다
// (활 핀 세 가지·페인트볼 청록·RPG 사다리 흰색).
const PIN_GREEN = new THREE.MeshStandardMaterial({
  color: 0x7ee0a1, emissive: 0x4fd98a, emissiveIntensity: 1.8, roughness: 0.4,
});
const PIN_AMBER = new THREE.MeshStandardMaterial({
  color: 0xffd166, emissive: 0xffbe3d, emissiveIntensity: 1.8, roughness: 0.4,
});
const PIN_RED = new THREE.MeshStandardMaterial({
  color: 0xff7a7a, emissive: 0xff5555, emissiveIntensity: 1.8, roughness: 0.4,
});
const CYAN_SIGHT = new THREE.MeshStandardMaterial({
  color: 0x7ee0ff, emissive: 0x4fd0ff, emissiveIntensity: 1.6, roughness: 0.4,
});
const SIGHT_WHITE = new THREE.MeshStandardMaterial({
  color: 0xf2f6ff, emissive: 0xdfe8ff, emissiveIntensity: 0.9, roughness: 0.5,
});
// 도트사이트의 조준점 — 작지만 강하게 발광해 어두운 실내에서도 보인다.
const DOT_RED = new THREE.MeshStandardMaterial({
  color: 0xff3b30, emissive: 0xff2a20, emissiveIntensity: 1.8, roughness: 0.4,
});
// 수류탄 몸통 — 올리브색 금속에 어두운 홈.
const GRENADE_BODY = new THREE.MeshStandardMaterial({ color: 0x47552a, roughness: 0.72, metalness: 0.25 });
const GRENADE_DARK = new THREE.MeshStandardMaterial({ color: 0x2b3319, roughness: 0.8 });

const SKIN = new THREE.MeshStandardMaterial({ color: 0xd8a077, roughness: 0.9 });
const NAIL = new THREE.MeshStandardMaterial({ color: 0xe8c3a4, roughness: 0.6 });
const SLEEVE = new THREE.MeshStandardMaterial({ color: 0x2f4d7a, roughness: 0.9 });
// 소매 끝단(커프스)·봉제선 — 소매와 같은 색이면 소매가 그냥 잘린 막대로 보인다.
const SLEEVE_DARK = new THREE.MeshStandardMaterial({ color: 0x1e3353, roughness: 0.95 });
const CASE_WHITE = new THREE.MeshStandardMaterial({ color: 0xe8e6df, roughness: 0.7 });
const CROSS_RED = new THREE.MeshStandardMaterial({ color: 0xcc2a2a, roughness: 0.6 });
const ROCKET_RED = new THREE.MeshStandardMaterial({ color: 0xaa2222, roughness: 0.5 });
// RPG 전용 — 건메탈 발사관, 그을린 나팔 속, 군용 올리브 탄두.
const RPG_TUBE = new THREE.MeshStandardMaterial({ color: 0x565d66, roughness: 0.34, metalness: 0.55 });
const RPG_SOOT = new THREE.MeshStandardMaterial({ color: 0x0f0f10, roughness: 0.95 });
const RPG_OLIVE = new THREE.MeshStandardMaterial({ color: 0x4f5737, roughness: 0.5, metalness: 0.16 });
// 더블 물총 — 알록달록한 장난감 플라스틱 + 물이 비치는 물통.
const WATER_ORANGE = new THREE.MeshStandardMaterial({ color: 0xff7d22, roughness: 0.36, metalness: 0.02 });
const WATER_YELLOW = new THREE.MeshStandardMaterial({ color: 0xffd23c, roughness: 0.4, metalness: 0.02 });
const WATER_BLUE = new THREE.MeshStandardMaterial({ color: 0x1f8fe0, roughness: 0.34, metalness: 0.02 });
const WATER_TANK = new THREE.MeshStandardMaterial({ color: 0xbfe8ff, roughness: 0.08, transparent: true, opacity: 0.38, depthWrite: false });
const WATER_FILL = new THREE.MeshStandardMaterial({ color: 0x2f9dff, roughness: 0.14, transparent: true, opacity: 0.78, depthWrite: false });
const WATER_JET = new THREE.MeshBasicMaterial({ color: 0xc4ecff, transparent: true, opacity: 0.85, depthWrite: false });
// 에너지 피스톨 — 흰 외장 + 어두운 속 + 스스로 빛나는 줄(조명과 무관하게 늘 밝아야 한다).
const ENERGY_SHELL = new THREE.MeshStandardMaterial({ color: 0xf4f7fb, roughness: 0.34, metalness: 0.04 });
const ENERGY_DARK = new THREE.MeshStandardMaterial({ color: 0x1b2230, roughness: 0.42, metalness: 0.5 });
const ENERGY_GLOW = new THREE.MeshBasicMaterial({ color: 0x55efff });
const ENERGY_BOLT = new THREE.MeshBasicMaterial({ color: 0x9ff5ff, transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending });
// 연기 발사기 — 회청색 몸통 + 흰 연기통 + 노란 표시 띠.
const SMOKE_BODY = new THREE.MeshStandardMaterial({ color: 0x59636c, roughness: 0.55, metalness: 0.3 });
const SMOKE_DARK = new THREE.MeshStandardMaterial({ color: 0x2c3238, roughness: 0.6, metalness: 0.3 });
const SMOKE_CAN = new THREE.MeshStandardMaterial({ color: 0xd9dcde, roughness: 0.42, metalness: 0.2 });
const SMOKE_MARK = new THREE.MeshStandardMaterial({ color: 0xe0b52c, roughness: 0.5 });
// 물폭탄 — 물이 비치는 고무 풍선.
const BALLOON_SKIN = new THREE.MeshStandardMaterial({ color: 0x39a9f5, roughness: 0.12, transparent: true, opacity: 0.62, depthWrite: false });
const BALLOON_WATER = new THREE.MeshStandardMaterial({ color: 0x1e7fd6, roughness: 0.2, transparent: true, opacity: 0.55, depthWrite: false });
const BALLOON_KNOT = new THREE.MeshStandardMaterial({ color: 0x1d78c4, roughness: 0.3 });
// 계산기 — 무광 검정 몸통, 회색·주황·빨강 버튼.
const CALC_BODY = new THREE.MeshStandardMaterial({ color: 0x24282e, roughness: 0.58, metalness: 0.12 });
const CALC_FACE = new THREE.MeshStandardMaterial({ color: 0x33383f, roughness: 0.5, metalness: 0.1 });
const CALC_KEY = new THREE.MeshStandardMaterial({ color: 0x15181c, roughness: 0.4 });
const CALC_KEY_GREY = new THREE.MeshStandardMaterial({ color: 0x6e757e, roughness: 0.42 });
const CALC_KEY_ORANGE = new THREE.MeshStandardMaterial({ color: 0xe8822a, roughness: 0.38 });
const CALC_KEY_RED = new THREE.MeshStandardMaterial({ color: 0xc8352e, roughness: 0.38 });
const CALC_SOLAR = new THREE.MeshStandardMaterial({ color: 0x2b1c3a, roughness: 0.22, metalness: 0.5 });
// 픽셀 스나이퍼의 도트 큐브가 아닌 부품(볼트·조준경 껍데기) — 도트 색과 맞춘다.
const PIXEL_BODY = new THREE.MeshStandardMaterial({ color: PIXEL_COLORS.M, roughness: 0.62, metalness: 0.04 });
const PIXEL_LIGHT = new THREE.MeshStandardMaterial({ color: PIXEL_COLORS.L, roughness: 0.62, metalness: 0.04 });
const PIXEL_METAL = new THREE.MeshStandardMaterial({ color: PIXEL_COLORS.S, roughness: 0.5, metalness: 0.1 });
const PIXEL_ACCENT = new THREE.MeshStandardMaterial({ color: PIXEL_COLORS.A, roughness: 0.5, metalness: 0.04 });
// 사이버 스킨 — 검은 탄소 몸체에 청록·자홍 네온.
const CYBER_SHELL = new THREE.MeshStandardMaterial({ color: 0x14161f, roughness: 0.3, metalness: 0.55 });
const CYBER_PLATE = new THREE.MeshStandardMaterial({ color: 0x2a3042, roughness: 0.34, metalness: 0.5 });
const CYBER_FRAME = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.45 });
const CYBER_CYAN = new THREE.MeshBasicMaterial({ color: 0x2ff3ff });
const CYBER_PINK = new THREE.MeshBasicMaterial({ color: 0xff2fb4 });
const CYBER_BOLT = new THREE.MeshBasicMaterial({ color: 0x9ffbff, transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending });
// 사신의 낫 — 뼈와 흑철과 금, 그리고 핏빛 불. 뼈는 불빛을 받은 듯 안쪽에서 붉게 달아오른다.
const REAPER_BONE = new THREE.MeshStandardMaterial({ color: 0xdccfb2, roughness: 0.48, metalness: 0.02, emissive: 0x6a0a12, emissiveIntensity: 0.3 });
const REAPER_IRON = new THREE.MeshStandardMaterial({ color: 0x17161a, roughness: 0.3, metalness: 0.6 });
const REAPER_FIRE = new THREE.MeshBasicMaterial({ color: 0xff2a3a });
const REAPER_HOT = new THREE.MeshBasicMaterial({ color: 0xffe2cc });
const REAPER_SWEEP = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.28, metalness: 0.45 }); // 끝으로 갈수록 색이 변하는 뿔·가시·금 줄
// 에이캇 돌격소총 — 치즈 고양이의 털빛.
const AKAT_FUR = new THREE.MeshStandardMaterial({ color: 0xee9a45, roughness: 0.62, metalness: 0.02 });
const AKAT_STRIPE = new THREE.MeshStandardMaterial({ color: 0xa8551b, roughness: 0.66, metalness: 0.02 });
const AKAT_CREAM = new THREE.MeshStandardMaterial({ color: 0xfff1dc, roughness: 0.6, metalness: 0.02 });
const AKAT_PINK = new THREE.MeshStandardMaterial({ color: 0xff9db8, roughness: 0.5, metalness: 0.02 });
const AKAT_COLLAR = new THREE.MeshStandardMaterial({ color: 0xd8344a, roughness: 0.48, metalness: 0.04 });
const AKAT_TAIL = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.02 });
const AKAT_EYE = new THREE.MeshBasicMaterial({ color: 0x9dff7a });
// 네온 칼 — 스스로 빛나는 날.
const NEON_PINK = new THREE.MeshBasicMaterial({ color: 0xff3fb4 });
const NEON_CORE = new THREE.MeshBasicMaterial({ color: 0xffe6f6 });
const NEON_CYAN = new THREE.MeshBasicMaterial({ color: 0x4fefff });
const NEON_HALO = new THREE.MeshBasicMaterial({ color: 0xff3fb4, transparent: true, opacity: 0.22, depthWrite: false, blending: THREE.AdditiveBlending });
// 슬라임 머신 — 끈적한 초록 슬라임이 비치는 통과 관.
const SLIME_GOO = new THREE.MeshStandardMaterial({ color: 0x69e01f, roughness: 0.14, emissive: 0x2f8a00, emissiveIntensity: 0.55, transparent: true, opacity: 0.86, depthWrite: false });
const SLIME_SOLID = new THREE.MeshStandardMaterial({ color: 0x7bf02a, roughness: 0.16, emissive: 0x2f8a00, emissiveIntensity: 0.5 });
const SLIME_GLASS = new THREE.MeshStandardMaterial({ color: 0xd4ffc0, roughness: 0.06, transparent: true, opacity: 0.26, depthWrite: false });
const SLIME_METAL = new THREE.MeshStandardMaterial({ color: 0x7a5fd0, roughness: 0.42, metalness: 0.08 });
const SLIME_JET = new THREE.MeshBasicMaterial({ color: 0x8dff3e, transparent: true, opacity: 0.9, depthWrite: false });
// 버블건 대포 — 장난감 플라스틱 + 비눗물.
const BUBBLE_PURPLE = new THREE.MeshStandardMaterial({ color: 0x8f6bff, roughness: 0.3, metalness: 0.03 });
const BUBBLE_AQUA = new THREE.MeshStandardMaterial({ color: 0x4fe0e8, roughness: 0.3, metalness: 0.03 });
const BUBBLE_PINK = new THREE.MeshStandardMaterial({ color: 0xff8fc8, roughness: 0.3, metalness: 0.03 });
const BUBBLE_SOAP = new THREE.MeshStandardMaterial({ color: 0xb8f4ff, roughness: 0.06, transparent: true, opacity: 0.5, depthWrite: false });
// 캔디 발사기 — 사탕 색 플라스틱 + 사탕이 비치는 유리병.
const CANDY_PINK = new THREE.MeshStandardMaterial({ color: 0xff7eb6, roughness: 0.28, metalness: 0.02 });
const CANDY_WHITE = new THREE.MeshStandardMaterial({ color: 0xfff6f2, roughness: 0.3, metalness: 0.02 });
const CANDY_RED = new THREE.MeshStandardMaterial({ color: 0xf0304f, roughness: 0.28, metalness: 0.02 });
const CANDY_MINT = new THREE.MeshStandardMaterial({ color: 0x5fe3c0, roughness: 0.3, metalness: 0.02 });
const CANDY_LEMON = new THREE.MeshStandardMaterial({ color: 0xffdf5a, roughness: 0.3, metalness: 0.02 });
const CANDY_GRAPE = new THREE.MeshStandardMaterial({ color: 0xb678ff, roughness: 0.3, metalness: 0.02 });
const CANDY_JAR = new THREE.MeshStandardMaterial({ color: 0xffd6ea, roughness: 0.08, transparent: true, opacity: 0.32, depthWrite: false });
// 스피커폰 — 흰 플라스틱 나팔 + 빨간 띠.
const PHONE_WHITE = new THREE.MeshStandardMaterial({ color: 0xeef0f2, roughness: 0.36, metalness: 0.03 });
const PHONE_RED = new THREE.MeshStandardMaterial({ color: 0xd02a2a, roughness: 0.36, metalness: 0.05 });
const PHONE_RING = new THREE.MeshBasicMaterial({ color: 0xcfeaff, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
// 뿔 — 금테와 가죽끈. 뿔 자체의 색은 부위마다 달라 정점 색으로 칠한다.
const HORN_BODY = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.46, metalness: 0.02 });
const HORN_GOLD = new THREE.MeshStandardMaterial({ color: 0xd8b05a, roughness: 0.24, metalness: 0.7 });
const HORN_LEATHER = new THREE.MeshStandardMaterial({ color: 0x4a2f1c, roughness: 0.82 });
const HORN_INNER = new THREE.MeshStandardMaterial({ color: 0x160e09, roughness: 0.95 });
// 천사의 보우 — 금 활대 + 흰 깃털 + 은은한 빛.
const ANGEL_GOLD = new THREE.MeshStandardMaterial({ color: 0xe6bd55, roughness: 0.28, metalness: 0.6 });
const ANGEL_WHITE = new THREE.MeshStandardMaterial({ color: 0xf6f2e6, roughness: 0.42, metalness: 0.05 });
const ANGEL_GLOW = new THREE.MeshBasicMaterial({ color: 0xfff0b4, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending });
// 레트로 강력총 — 니켈 도금·열처리 무늬는 텍스처라 모델 함수에서 만든다.
const RETRO_IVORY = new THREE.MeshStandardMaterial({ color: 0xefe3c9, roughness: 0.38, metalness: 0.02 });
const RETRO_STEEL = new THREE.MeshStandardMaterial({ color: 0x747a84, roughness: 0.34, metalness: 0.55 });
// 대포 발사기 — 주철 포신은 살짝 거칠고, 포탄은 더 검고 매끈하다.
const CANNON_IRON = new THREE.MeshStandardMaterial({ color: 0x555a62, roughness: 0.5, metalness: 0.5 });
const CANNON_SHOT = new THREE.MeshStandardMaterial({ color: 0x1b1d21, roughness: 0.34, metalness: 0.55 });
const CANNON_ROPE = new THREE.MeshStandardMaterial({ color: 0xb79a6a, roughness: 0.9 });
// 공허 런처 — 각진 면이 그대로 보이게 면 단위로 그늘진다. 핵은 빛을 내지 않는 완전한 검정이다.
const VOID_SHELL = new THREE.MeshStandardMaterial({ color: 0x2e2547, roughness: 0.3, metalness: 0.5, flatShading: true });
const VOID_TRIM = new THREE.MeshStandardMaterial({ color: 0x4d3b75, roughness: 0.34, metalness: 0.5, flatShading: true });
const VOID_CLAW = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.35 });
const VOID_GLOW = new THREE.MeshBasicMaterial({ color: 0xc98bff });
const VOID_CORE = new THREE.MeshBasicMaterial({ color: 0x030106 });
const VOID_BEAM = new THREE.MeshBasicMaterial({ color: 0xd6a4ff, transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending });
const VOID_BLADE = new THREE.MeshStandardMaterial({ color: 0x241b3c, roughness: 0.2, metalness: 0.55, side: THREE.DoubleSide });
// 악마 스킨 — 그을린 쇠 + 뼈 + 붉게 달아오른 틈.
const DEMON_IRON = new THREE.MeshStandardMaterial({ color: 0x2c1a1c, roughness: 0.42, metalness: 0.5 });
const DEMON_BONE = new THREE.MeshStandardMaterial({ color: 0xc9b89a, roughness: 0.58, metalness: 0.02 });
const DEMON_HORN = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.05 });
const DEMON_RED = new THREE.MeshStandardMaterial({ color: 0x7c1420, roughness: 0.36, metalness: 0.35 });
const DEMON_WING = new THREE.MeshStandardMaterial({ color: 0x5c0f1b, emissive: 0x3a0610, emissiveIntensity: 0.8, roughness: 0.6, side: THREE.DoubleSide });
const DEMON_GLOW = new THREE.MeshBasicMaterial({ color: 0xff4a24 });
// 캔디 스프링 — 지팡이 사탕 줄무늬는 꼭짓점 색으로 칠한다.
const CANDY_STRIPE = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.26, metalness: 0.02 });
// 점프 부스터 — 흰 외장 + 푸른 불빛.
const BOOST_SHELL = new THREE.MeshStandardMaterial({ color: 0xdfe5ea, roughness: 0.36, metalness: 0.3 });
const BOOST_DARK = new THREE.MeshStandardMaterial({ color: 0x2a2f38, roughness: 0.4, metalness: 0.5 });
const BOOST_ACCENT = new THREE.MeshStandardMaterial({ color: 0xff7a1a, roughness: 0.42, metalness: 0.1 });
const BOOST_GLOW = new THREE.MeshBasicMaterial({ color: 0x6fe6ff });
// 탈부착식 탄창 전용 색 — 총열·몸통(METAL/DARK)과 비슷한 어두운 톤이면 재장전 때 빠졌다
// 꽂히는 게 잘 안 보여서, 올리브빛 도는 밝은 회색으로 눈에 띄게 구분했다.
const MAG_COL = new THREE.MeshStandardMaterial({ color: 0x5c6350, roughness: 0.7 });
// 페인트볼 건 전용 — 밀리터리 총들과 달리 스포츠 용구답게 짙은 초록 바디 + 페인트볼을
// 채워 넣는 노란 호퍼로 눈에 띄게 구분한다("페인트를 쏘는 총", 사용자 확정).
const PAINT_BODY = new THREE.MeshStandardMaterial({ color: 0x2a6b4a, roughness: 0.45, metalness: 0.2 });
const PAINT_HOPPER = new THREE.MeshStandardMaterial({ color: 0xffcc00, roughness: 0.35, metalness: 0.1 });
const PAINT_TANK = new THREE.MeshStandardMaterial({ color: 0x8a8f94, roughness: 0.3, metalness: 0.6 });
// 페인트볼 통(재장전 때 호퍼에 붓는 팟) — 안의 알이 비쳐 보이는 반투명 플라스틱.
const POD_SHELL = new THREE.MeshStandardMaterial({ color: 0xbfe8ff, roughness: 0.2, metalness: 0, transparent: true, opacity: 0.45, depthWrite: false });
// 돌격소총의 "AK47" 스킨 전용 — 금속·플라스틱뿐인 다른 총들과 달리 목재 개머리판/
// 핸드가드/그립으로 실루엣부터 구분한다. 나뭇결 느낌을 내려고 밝은 목재와 짙은 목재
// 두 가지를 섞어 쓴다(산탄총의 목재 부품도 같은 재질을 쓴다).
const WOOD = new THREE.MeshStandardMaterial({ color: 0x7a4a25, roughness: 0.62 });
const WOOD_DARK = new THREE.MeshStandardMaterial({ color: 0x5a3317, roughness: 0.7 });

// ── 스킨 전용 재질 (사용자 요청 — "스킨들도 더 세련되어 보이게") ─────────────────────
// 스킨은 돈을 내고 사는 코스메틱이라 기본 무기보다 확실히 "비싸 보여야" 한다. 그래서
// 기본 무기엔 전혀 안 쓰는 금도금·광택 재질을 여기 따로 둔다 — 공용 재질(WOOD 등)을
// 고치면 같은 재질을 쓰는 다른 총(산탄총의 목재 부품 등)까지 같이 변해 버린다.
//
// 금색은 UI의 금색(style.css --accent #ffd166, 룰렛 테두리·코인 아이콘과 같은 계열)과
// 톤을 맞췄다 — 게임 안의 "금"이 2D든 3D든 같은 금으로 보이게. 이 씬엔 환경맵이 없어서
// metalness는 파일 맨 위 주석대로 0.65 아래로 두고 밝기는 색으로 낸다.
const GOLD = new THREE.MeshStandardMaterial({ color: 0xd9a441, roughness: 0.22, metalness: 0.62 });
// 금의 그늘진 면·각인 바닥 — 금 부품끼리 맞닿은 경계가 뭉개지지 않게 한 단 어둡게 쓴다.
const GOLD_DARK = new THREE.MeshStandardMaterial({ color: 0x8a6420, roughness: 0.38, metalness: 0.55 });
// 스킨 AK의 목재 — 기본 WOOD보다 깊고 어두운 호두나무 색에 광택(낮은 roughness)을 줘서,
// 거친 군용 목재가 아니라 기름칠해 광을 낸 고급 목재로 보이게 한다. 색을 더 밝고 붉게
// (0x8a3f18) 잡아 봤더니 헤드리스 크롬으로 직접 렌더해 보니 나무가 아니라 주황색 플라스틱
// 장난감처럼 보여서, 채도를 내리고 어둡게 당겼다.
const WOOD_RICH = new THREE.MeshStandardMaterial({ color: 0x53392a, roughness: 0.45, metalness: 0.06 });
const WOOD_RICH_DARK = new THREE.MeshStandardMaterial({ color: 0x33211a, roughness: 0.55, metalness: 0.05 });
// 스킨 칼 손잡이 — 기본 DARK(0x282d34)로 두면 상점 미리보기의 어두운 배경에 묻혀 손가락
// 고리만 허공에 뜬 것처럼 보인다(렌더해서 확인). 한 단 밝은 회색으로 띄워 둔다.
const GRIP_GREY = new THREE.MeshStandardMaterial({ color: 0x3e444d, roughness: 0.72, metalness: 0.2 });

// ── 모델링 도우미 ─────────────────────────────────────────────────────────────

function box(w, h, d, mat, x = 0, y = 0, z = 0) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  mesh.position.set(x, y, z);
  return mesh;
}

// 모서리를 둥글린 상자. 총 몸통·탄창·케이스처럼 덩어리인 부품을 각진 상자로 두면 레고
// 블록처럼 보이는데, 윤곽만 둥글려도 "사출된 부품"으로 읽힌다. 2D 윤곽을 그려 밀어내는
// (Extrude) 방식이라 밀어내는 방향(along)을 골라야 한다 — "z"는 앞뒤로 긴 부품(총 몸통),
// "x"는 좌우로 긴 부품(케이스 손잡이)에 쓴다.
function roundedBox(w, h, d, r, mat, x = 0, y = 0, z = 0, along = "z") {
  const flat = along === "x";
  const sw = flat ? d : w; // 윤곽의 가로
  const depth = flat ? w : d; // 밀어낼 길이
  const rr = Math.max(0.001, Math.min(r, sw / 2 - 0.001, h / 2 - 0.001));
  const hw = sw / 2 - rr;
  const hh = h / 2 - rr;
  const shape = new THREE.Shape();
  shape.moveTo(-hw - rr, -hh);
  shape.lineTo(-hw - rr, hh);
  shape.quadraticCurveTo(-hw - rr, hh + rr, -hw, hh + rr);
  shape.lineTo(hw, hh + rr);
  shape.quadraticCurveTo(hw + rr, hh + rr, hw + rr, hh);
  shape.lineTo(hw + rr, -hh);
  shape.quadraticCurveTo(hw + rr, -hh - rr, hw, -hh - rr);
  shape.lineTo(-hw, -hh - rr);
  shape.quadraticCurveTo(-hw - rr, -hh - rr, -hw - rr, -hh);
  // 앞뒤 끝면도 살짝 깎는다(베벨) — 윤곽만 둥글리면 정면에서는 여전히 각진 상자로 보인다.
  // 베벨은 바깥으로 자라므로, 그만큼 안쪽 길이를 줄여 전체 치수를 요청한 값으로 맞춘다.
  const bev = Math.min(depth * 0.2, rr * 0.5, 0.005);
  const inner = Math.max(0.001, depth - bev * 2);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: inner, curveSegments: 4,
    bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelOffset: 0, bevelSegments: 2,
  });
  geo.translate(0, 0, -inner / 2);
  const mesh = new THREE.Mesh(geo, mat);
  if (flat) mesh.rotation.y = Math.PI / 2;
  mesh.position.set(x, y, z);
  return mesh;
}

// 원기둥. three.js 기본 축은 Y인데 총기 부품은 거의 다 앞뒤(Z)라서, 매번 눕히던 코드를
// 여기 한 곳으로 모았다. axis "z"에서는 rTop이 앞쪽(총구 쪽) 반지름이다.
function cyl(rTop, rBot, len, mat, { x = 0, y = 0, z = 0, axis = "z", seg = 20, open = false } = {}) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, len, seg, 1, open), mat);
  if (axis === "z") mesh.rotation.x = -Math.PI / 2;
  else if (axis === "x") mesh.rotation.z = Math.PI / 2;
  mesh.position.set(x, y, z);
  return mesh;
}

// 원뿔. 총구 보정기·로켓 탄두·칼끝에 쓴다. axis "z"는 뾰족한 끝이 앞(-Z)을 향한다.
function cone(r, len, mat, { x = 0, y = 0, z = 0, seg = 18 } = {}) {
  const mesh = new THREE.Mesh(new THREE.ConeGeometry(r, len, seg), mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(x, y, z);
  return mesh;
}

// 회전체. 로켓 탄두·배기 나팔처럼 앞뒤로 굵기가 변하는 부품을 한 덩어리로 깎는다. profile은
// [반지름, z] 목록이고, z가 커지는(뒤로 가는) 순서면 겉면, 되돌아오면 안쪽 면이 된다(나팔 속처럼).
// 세 번째 값이 true면 각진 모서리다 — 같은 점을 두 번 넣으면 양쪽 면의 법선이 섞이지 않는다.
function lathe(profile, mat, { x = 0, y = 0, z = 0, seg = 36 } = {}) {
  const points = [];
  for (const [r, pz, sharp] of profile) {
    points.push(new THREE.Vector2(r, pz));
    if (sharp) points.push(new THREE.Vector2(r, pz));
  }
  const geo = new THREE.LatheGeometry(points, seg);
  geo.rotateX(Math.PI / 2); // 회전축 Y → Z
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x, y, z);
  return mesh;
}

// 도넛. 총열 밴드·방아쇠울·고리에 쓴다. axis는 도넛의 중심축 방향이다.
function ring(radius, tube, mat, { x = 0, y = 0, z = 0, axis = "z", seg = 22, tubeSeg = 10 } = {}) {
  const mesh = new THREE.Mesh(new THREE.TorusGeometry(radius, tube, tubeSeg, seg), mat);
  if (axis === "x") mesh.rotation.y = Math.PI / 2;
  else if (axis === "y") mesh.rotation.x = Math.PI / 2;
  mesh.position.set(x, y, z);
  return mesh;
}

// 피카티니 레일 — 위에 톱니 홈이 반복되는 띠. 조준경·도트사이트가 얹히는 자리이고, 이것
// 하나만 얹어도 밋밋한 상자가 "현대 총기"로 읽힌다.
function rail(len, mat, x, y, z, teeth = 7) {
  const g = new THREE.Group();
  g.add(box(0.03, 0.008, len, mat));
  const step = len / teeth;
  for (let i = 0; i < teeth; i++) {
    g.add(box(0.038, 0.01, step * 0.5, mat, 0, 0.008, -len / 2 + step * (i + 0.5)));
  }
  g.position.set(x, y, z);
  return g;
}

// 방열/통풍 홈 여러 개 — 핸드가드·히트실드에 뚫린 구멍을 어두운 홈으로 흉내낸다. 구멍을
// 실제로 뚫으려면 지오메트리를 깎아야 해서(비용이 크다) 어두운 띠를 얕게 덧대는 쪽을 썼다.
function vents(count, mat, { x = 0, y = 0, z = 0, step = 0.035, w = 0.05, h = 0.01, d = 0.014 } = {}) {
  const g = new THREE.Group();
  for (let i = 0; i < count; i++) g.add(box(w, h, d, mat, 0, 0, i * step));
  g.position.set(x, y, z - ((count - 1) * step) / 2);
  return g;
}

// 방아쇠 + 방아쇠울. 거의 모든 총에 있는 부품인데 예전 모델에는 아예 없어서, 그립과 몸통
// 사이가 통짜로 붙어 있었다.
function triggerGroup(mat, x, y, z, scale = 1) {
  const g = new THREE.Group();
  g.add(ring(0.028, 0.005, mat, { axis: "x", seg: 14 }));
  const tr = box(0.01, 0.034, 0.008, BLUED, 0, -0.006, -0.008);
  tr.rotation.x = -0.3;
  g.add(tr);
  g.scale.setScalar(scale);
  g.position.set(x, y, z);
  return g;
}

// 손가락 홈이 파인 피스톨 그립. 예전엔 기울인 상자 하나였다 — 고무 띠를 얕게 덧대 손이
// 걸리는 자리를 만들고, 바닥에 마감판을 붙였다.
function pistolGrip(mat, x, y, z, { w = 0.055, h = 0.16, d = 0.075, tilt = 0.3, grooves = 3 } = {}) {
  const g = new THREE.Group();
  g.add(roundedBox(w, h, d, 0.016, mat));
  for (let i = 0; i < grooves; i++) {
    g.add(box(w * 1.02, 0.01, 0.012, RUBBER, 0, h / 2 - 0.035 - i * 0.034, -d / 2 + 0.004));
  }
  g.add(box(w * 1.06, 0.01, d * 0.92, mat, 0, -h / 2, 0.004));
  g.rotation.x = tilt;
  g.position.set(x, y, z);
  return g;
}

// 탈부착식 탄창 — 몸통 + 보강 리브 + 바닥판. 재장전 때 빠졌다 꽂히는 주인공이라 리브를
// 넣어 "통짜 블록"이 아니라 탄창으로 보이게 한다.
function magazine(w, h, d, mat, { ribs = 3 } = {}) {
  const g = new THREE.Group();
  g.add(roundedBox(w, h, d, 0.012, mat));
  for (let i = 0; i < ribs; i++) {
    g.add(box(w * 1.04, 0.008, d * 0.72, BLUED, 0, h / 2 - 0.03 - i * 0.032, 0));
  }
  g.add(box(w * 1.12, 0.014, d * 1.06, BLUED, 0, -h / 2 - 0.004, 0)); // 바닥판
  g.add(box(w * 0.9, 0.012, d * 0.9, BRASS, 0, h / 2 - 0.002, 0)); // 위로 보이는 탄
  return g;
}

// 총구 장치(소염기/보정기) — 끝을 뭉툭하게 끊지 않고 가스가 빠지는 홈을 넣는다.
function muzzleDevice(r, len, mat, z, ports = 4) {
  const g = new THREE.Group();
  g.add(cyl(r, r * 1.05, len, mat));
  g.add(cyl(r * 0.6, r * 0.6, len * 1.02, BLUED)); // 안쪽이 비어 보이게 어두운 심
  for (let i = 0; i < ports; i++) {
    g.add(box(r * 2.2, 0.006, len * 0.16, BLUED, 0, 0, -len / 2 + len * 0.22 * (i + 0.5)));
  }
  g.position.z = z;
  return g;
}

// 조준경 — 몸통 + 앞뒤 렌즈 + 마운트 고리 두 개 + 조절 터렛. 스나이퍼·RPG가 같이 쓴다.
// 망원 조준경. **통 안이 들여다보여야 한다**(사용자 지적 — "스나이퍼는 그 조준경 사이로
// 적이 보여야할꺼 아니야"). 그래서:
//   - 통(원기둥)은 **뚫린 채로**(open) 만든다. 막힌 원기둥은 뚜껑이 시야를 가린다.
//   - 양쪽 렌즈는 불투명 LENS가 아니라 **거의 투명한 유리**(GLASS_SEE_THROUGH)다.
//   - 조준선은 통 안에 있으므로 유리를 통해 그대로 보인다.
function scopeAssembly(len, r, { x = 0, y = 0, z = 0, lensScale = 1.18 } = {}) {
  // 세련되게(사용자 요청) — 실제 망원 조준경의 실루엣을 따른다: **앞이 나팔처럼 벌어진
  // 대물 벨** → 가는 본체 → 터렛 세 개(상하·좌우·시차) → **배율 링** → 뒤로 벌어지는 접안부.
  // 예전 모양은 굵기가 같은 원통 하나에 고리 두 개라 "파이프"처럼 보였다.
  // 통은 여전히 **뚫려 있다**(open) — 들여다볼 때 적이 보여야 한다(사용자 지적).
  const g = new THREE.Group();
  const front = -len / 2;
  const back = len / 2;
  const bellR = r * lensScale * 1.12;

  g.add(cyl(r, r, len * 0.56, ANODIZED, { seg: 24, open: true })); // 본체(가운데 가는 부분)
  // 대물 벨 — 앞이 넓고 뒤가 좁은 원뿔대. rTop이 앞쪽 반지름이다(cyl 규약).
  g.add(cyl(bellR, r, len * 0.26, ANODIZED, { z: front + len * 0.13, seg: 24, open: true }));
  g.add(ring(bellR, 0.0035, KNURL, { z: front + 0.002, seg: 26 })); // 벨 앞 테두리
  // 접안 벨 — 뒤로 벌어진다.
  g.add(cyl(r * 1.02, r * 1.24, len * 0.18, ANODIZED, { z: back - len * 0.09, seg: 24, open: true }));
  // 배율 링 — 접안부 바로 앞, 널링 + 돌기 하나(손가락 걸이).
  g.add(knurledRing(r * 1.1, len * 0.07, ANODIZED, { z: back - len * 0.22, ribs: 22 }));
  g.add(box(0.008, 0.012, len * 0.05, KNURL, 0, r * 1.18, back - len * 0.22)); // 배율 돌기
  g.add(ring(r * 1.26, 0.003, RUBBER, { z: back - 0.002, seg: 24 })); // 접안 고무 눈받이

  // 렌즈 — 대물·접안 둘 다 들여다보이는 유리 + 대물에만 반사 방지 코팅 한 겹.
  g.add(cyl(bellR * 0.9, bellR * 0.9, 0.004, GLASS_SEE_THROUGH, { z: front + 0.004, seg: 24, open: true }));
  g.add(coatingRing(bellR * 0.88, { z: front + 0.008 }));
  g.add(cyl(r * 1.15, r * 1.15, 0.004, GLASS_SEE_THROUGH, { z: back - 0.004, seg: 24, open: true }));

  // 터렛 — 위(상하), 오른쪽(좌우), 왼쪽(시차). 각각 받침 + 널링 캡 + 눈금 각인.
  const turretZ = -len * 0.02;
  g.add(cyl(r * 0.78, r * 0.86, r * 0.5, ANODIZED, { y: r + r * 0.25, z: turretZ, axis: "y", seg: 20 })); // 위 받침
  g.add(knurledRing(r * 0.62, r * 0.7, ANODIZED, { y: r + r * 0.82, z: turretZ, axis: "y", ribs: 16 }));
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI - Math.PI / 2;
    g.add(box(0.0016, 0.004, 0.0016, ENGRAVE,
      Math.cos(a) * r * 0.64, r + r * 1.18, turretZ + Math.sin(a) * r * 0.64)); // 위 눈금
  }
  g.add(cyl(r * 0.68, r * 0.76, r * 0.42, ANODIZED, { x: r + r * 0.21, z: turretZ, axis: "x", seg: 20 })); // 오른쪽 받침
  g.add(knurledRing(r * 0.52, r * 0.56, ANODIZED, { x: r + r * 0.66, z: turretZ, axis: "x", ribs: 14 }));
  // 시차(패럴랙스) 다이얼 — 왼쪽, 지름이 크고 얇다(사이드 포커스 휠).
  g.add(cyl(r * 0.95, r * 0.95, r * 0.2, KNURL, { x: -r - r * 0.12, z: turretZ, axis: "x", seg: 26 }));
  g.add(cyl(r * 0.4, r * 0.4, r * 0.26, ANODIZED, { x: -r - r * 0.16, z: turretZ, axis: "x", seg: 16 }));

  // 마운트 링 두 개 — 링 + 위 뚜껑 볼트 + 아래 받침.
  for (const mz of [-len * 0.22, len * 0.16]) {
    g.add(ring(r + 0.005, 0.0065, ANODIZED, { z: mz, seg: 22 }));
    for (const sx of [-1, 1]) {
      g.add(cyl(0.0032, 0.0032, 0.006, STEEL, { x: sx * (r * 0.7), y: r * 0.72, z: mz, axis: "y", seg: 8 }));
    }
    g.add(roundedBox(0.032, 0.02, 0.02, 0.004, ANODIZED, 0, -r - 0.012, mz));
  }
  g.position.set(x, y, z);
  return g;
}

// ── 총에 달리는 조준기 (사용자 요청 — "그 총에 달려 있는 스코프로 보라고") ──────────
// 처음에는 화면 위에 조준선 SVG를 덮었는데, 그건 "총에 달린 조준기로 보는 것"이 아니라
// 화면에 그림을 얹는 것이었다(사용자 지적 — "이게 아니라"). 그래서 조준기를 **총 위에
// 실제 부품으로** 올리고, 조준하면 그 조준기의 렌즈 중심이 눈높이(카메라 축)에 오도록
// 총을 끌어올린다(아래 update의 ADS 자세). 그러면 조준선이 화면이 아니라 **총에 붙어**
// 움직인다 — 총을 흔들면 조준선도 같이 흔들린다.
//
// 각 builder는 그룹과 함께 "눈이 들여다보는 점"(렌즈 중심)을 돌려준다. 그 점이 ADS 정렬의
// 기준이다.

// 조준선 선분 하나 — 아주 얇은 상자로 만든다(3D라서 총과 함께 움직인다).
function reticleBar(w, h, mat, x, y, z) {
  return box(w, h, 0.001, mat, x, y, z);
}

// 적색 도트 사이트 — 열린 통 안에 붉은 점. 시야를 가리지 않는 조준기다.
// 세련되게(사용자 요청): 앞뒤가 살짝 벌어진 통 + 차양 후드 + 옆 밝기 다이얼 + 위 조절 캡 +
// 피카티니 마운트. 점은 심+번짐(glowDot)이라 "구슬"이 아니라 빛으로 보인다.
function redDotSight({ x = 0, y = 0, z = 0 } = {}) {
  const g = new THREE.Group();
  const r = 0.026;
  g.add(cyl(r * 1.04, r, 0.064, ANODIZED, { seg: 24, open: true })); // 통(앞이 살짝 넓다)
  g.add(cyl(r * 1.12, r * 1.06, 0.016, ANODIZED, { z: -0.04, seg: 24, open: true })); // 차양 후드
  g.add(ring(r * 1.12, 0.0026, KNURL, { z: -0.048, seg: 24 }));
  g.add(ring(r * 1.02, 0.003, KNURL, { z: 0.033, seg: 24 }));
  // 앞 렌즈 — 들여다보이는 유리 + 코팅(바깥에서 보면 살짝 호박색으로 비친다).
  g.add(cyl(r * 0.94, r * 0.94, 0.003, GLASS_SEE_THROUGH, { z: -0.03, seg: 24, open: true }));
  g.add(coatingRing(r * 0.92, { z: -0.033 }));
  // 옆 밝기 다이얼(오른쪽) + 위 조절 캡.
  g.add(knurledRing(0.011, 0.012, ANODIZED, { x: r + 0.007, axis: "x", ribs: 12 }));
  g.add(cyl(0.006, 0.006, 0.002, ENGRAVE, { x: r + 0.0135, axis: "x", seg: 12 }));
  g.add(cyl(0.008, 0.009, 0.01, ANODIZED, { y: r + 0.005, axis: "y", seg: 14 }));
  g.add(opticMount(0.042, 0.05, { y: -r - 0.008 }));
  // 붉은 점 — 렌즈 안쪽에 떠 있다.
  g.add(glowDot(0.0028, DOT_RED, 0xff3030, { z: -0.01 }));
  g.position.set(x, y, z);
  return { group: g, eye: new THREE.Vector3(x, y, z + 0.035) };
}

// 홀로그래픽 사이트 — 네모난 창 + 원형 조준선 + 아래 셰브론.
// 세련되게(사용자 요청): 창을 감싸는 **아치형 보호 후드**(실물 홀로 사이트의 상징) + 뒤쪽
// 버튼 두 개 + 옆 배터리 캡 + 창 테두리 베젤. 조준선은 번짐이 있는 발광선이다.
function holoSight({ x = 0, y = 0, z = 0 } = {}) {
  const g = new THREE.Group();
  g.add(box(0.06, 0.05, 0.003, GLASS_SEE_THROUGH, 0, 0, -0.02)); // 앞 창(유리)
  g.add(box(0.06, 0.05, 0.003, GLASS_SEE_THROUGH, 0, 0, 0.03)); // 뒤 창
  // 창 베젤 — 앞 창을 두르는 얇은 테.
  g.add(box(0.064, 0.004, 0.006, ANODIZED, 0, 0.026, -0.02));
  g.add(box(0.004, 0.054, 0.006, ANODIZED, -0.032, 0, -0.02));
  g.add(box(0.004, 0.054, 0.006, ANODIZED, 0.032, 0, -0.02));
  // 아치형 후드 — 위에서 반원으로 창을 덮는다(반쪽 도넛 두 겹).
  for (const hz of [-0.016, 0.022]) {
    const arch = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.004, 8, 20, Math.PI), ANODIZED);
    arch.position.set(0, -0.004, hz);
    g.add(arch);
  }
  g.add(box(0.074, 0.004, 0.044, ANODIZED, 0, 0.032, 0.003)); // 후드 지붕
  // 몸통 — 창 아래 배터리/회로 상자.
  g.add(roundedBox(0.064, 0.018, 0.074, 0.004, ANODIZED, 0, -0.034, 0.004));
  g.add(cyl(0.008, 0.008, 0.012, KNURL, { x: 0.036, y: -0.034, z: 0.0, axis: "x", seg: 14 })); // 배터리 캡
  for (const bx of [-0.012, 0.012]) {
    g.add(roundedBox(0.012, 0.008, 0.006, 0.002, RUBBER, bx, -0.03, 0.042)); // 뒤 버튼
  }
  g.add(opticMount(0.05, 0.06, { y: -0.05, z: 0.004 }));
  // 조준선 — 원 + 가운데 점 + 셰브론 두 줄. 원에도 은은한 번짐을 한 겹.
  g.add(ring(0.016, 0.0011, DOT_RED, { z: -0.018, seg: 32 }));
  g.add(new THREE.Mesh(
    new THREE.RingGeometry(0.0145, 0.0175, 32),
    new THREE.MeshBasicMaterial({ color: 0xff3030, transparent: true, opacity: 0.16, depthWrite: false, blending: THREE.AdditiveBlending }),
  ).translateZ(-0.0182));
  g.add(glowDot(0.0022, DOT_RED, 0xff3030, { z: -0.018 }));
  const left = reticleBar(0.011, 0.0013, DOT_RED, -0.005, -0.009, -0.018);
  left.rotation.z = 0.7;
  const right = reticleBar(0.011, 0.0013, DOT_RED, 0.005, -0.009, -0.018);
  right.rotation.z = -0.7;
  g.add(left, right);
  g.position.set(x, y, z);
  return { group: g, eye: new THREE.Vector3(x, y, z + 0.035) };
}

// 활 핀 사이트 — 둥근 테 안에 색이 다른 핀 세 개가 수직으로 선다.
// 세련되게(사용자 요청): 테를 두툼한 **핀 가드**로 + 핀마다 광섬유 끝이 빛나고 + 아래에
// 수평 기포(레벨) + 테를 활에 고정하는 팔. 핀은 길이를 다르게 해 거리별로 읽힌다.
function bowSight({ x = 0, y = 0, z = 0 } = {}) {
  const g = new THREE.Group();
  g.add(ring(0.03, 0.0042, ANODIZED, { z: 0, seg: 32 })); // 핀 가드
  g.add(ring(0.0272, 0.0012, PIN_GREEN, { z: -0.002, seg: 32 })); // 가드 안쪽 발광 테
  const pins = [[0.008, PIN_GREEN, 0x55ff99, 0.022], [0, PIN_AMBER, 0xffc040, 0.025], [-0.009, PIN_RED, 0xff5050, 0.028]];
  for (const [py, mat, glow, len] of pins) {
    g.add(box(len, 0.0018, 0.0026, ANODIZED, -0.03 + len / 2, py, 0.001)); // 핀 몸체(왼쪽에서 뻗는다)
    g.add(glowDot(0.0021, mat, glow, { x: -0.03 + len, y: py, z: 0, halo: 2.6 })); // 광섬유 끝
  }
  // 수평 기포 — 테 아래 작은 유리관 + 기포.
  g.add(cyl(0.0035, 0.0035, 0.016, GLASS_SEE_THROUGH, { y: -0.024, axis: "x", seg: 12 }));
  g.add(new THREE.Mesh(new THREE.SphereGeometry(0.0022, 8, 6), PIN_GREEN).translateY(-0.024));
  // 활에 붙이는 팔 — 오른쪽으로 뻗는다.
  g.add(roundedBox(0.03, 0.008, 0.008, 0.002, ANODIZED, 0.044, 0, 0));
  g.add(knurledRing(0.005, 0.008, ANODIZED, { x: 0.06, axis: "x", ribs: 10 }));
  g.position.set(x, y, z);
  return { group: g, eye: new THREE.Vector3(x, y, z + 0.04) };
}

// 가늠쇠(핸드건) — 앞 기둥과 뒤 홈. 조준하면 둘이 겹쳐 보인다.
function ironSights({ frontZ = -0.2, rearZ = 0.02, y = 0.03 } = {}) {
  const g = new THREE.Group();
  g.add(box(0.006, 0.02, 0.008, STEEL, 0, y + 0.004, frontZ)); // 앞 가늠쇠 기둥
  const dot = new THREE.Mesh(new THREE.SphereGeometry(0.0022, 8, 6), PIN_AMBER);
  dot.position.set(0, y + 0.012, frontZ);
  g.add(dot); // 앞 기둥의 발광 점
  g.add(box(0.008, 0.016, 0.008, STEEL, -0.011, y, rearZ)); // 뒤 가늠자 좌
  g.add(box(0.008, 0.016, 0.008, STEEL, 0.011, y, rearZ)); // 뒤 가늠자 우
  return { group: g, eye: new THREE.Vector3(0, y + 0.006, rearZ + 0.02) };
}

// 꺾쇠 조준기(페인트볼 건) — 네모난 테 네 귀퉁이만 남긴 모양.
// 세련되게(사용자 요청): 장난감 총답게 **둥근 반투명 창 + 청록 발광 꺾쇠**. 꺾쇠에 번짐을
// 줘 네온처럼 보이고, 창 테두리는 몸통 색(노랑)과 맞춘 둥근 프레임이다.
function bracketSight({ x = 0, y = 0, z = 0 } = {}) {
  const g = new THREE.Group();
  const half = 0.024;
  g.add(box(0.056, 0.056, 0.003, GLASS_SEE_THROUGH, 0, 0, -0.002)); // 창
  // 둥근 프레임 — 노란 호퍼와 같은 색.
  g.add(roundedBox(0.064, 0.006, 0.012, 0.003, PAINT_HOPPER, 0, half + 0.007, 0));
  g.add(roundedBox(0.006, 0.062, 0.012, 0.003, PAINT_HOPPER, -half - 0.007, 0, 0));
  g.add(roundedBox(0.006, 0.062, 0.012, 0.003, PAINT_HOPPER, half + 0.007, 0, 0));
  const haloMat = new THREE.MeshBasicMaterial({
    color: 0x33ffee, transparent: true, opacity: 0.18, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      g.add(box(0.012, 0.002, 0.002, CYAN_SIGHT, sx * (half - 0.006), sy * (half - 0.002), 0));
      g.add(box(0.002, 0.012, 0.002, CYAN_SIGHT, sx * (half - 0.002), sy * (half - 0.006), 0));
      g.add(box(0.015, 0.005, 0.001, haloMat, sx * (half - 0.006), sy * (half - 0.002), -0.0005));
      g.add(box(0.005, 0.015, 0.001, haloMat, sx * (half - 0.002), sy * (half - 0.006), -0.0005));
    }
  }
  g.add(glowDot(0.0019, CYAN_SIGHT, 0x33ffee));
  g.add(roundedBox(0.05, 0.012, 0.03, 0.004, PAINT_BODY, 0, -half - 0.014, 0)); // 받침
  g.position.set(x, y, z);
  return { group: g, eye: new THREE.Vector3(x, y, z + 0.04) };
}

// 거리 가늠 사다리(RPG) — 세로줄에 가로 눈금이 아래로 갈수록 길어진다.
// 세련되게(사용자 요청): 실제 RPG 광학 조준기처럼 **고무 눈받이가 달린 짧은 경통** 안에
// 사다리를 넣고, 눈금 끝에 거리 숫자 대신 짧은 틱을, 위에는 발광 셰브론을 둔다.
function ladderSight({ x = 0, y = 0, z = 0, mat = ANODIZED, cup = RUBBER } = {}) {
  const g = new THREE.Group();
  const r = 0.028;
  g.add(cyl(r, r, 0.05, mat, { z: 0.01, seg: 24, open: true })); // 짧은 경통
  g.add(lathe([
    [r * 1.02, 0.031], [r * 1.2, 0.048], [r * 1.24, 0.05], [r * 1.18, 0.051], [r * 0.98, 0.034],
  ], cup, { seg: 24 })); // 고무 눈받이 — 겉과 속이 다 있어야 비스듬히 봐도 초승달처럼 잘리지 않는다
  g.add(ring(r, 0.0028, KNURL, { z: -0.015, seg: 24 }));
  g.add(cyl(r * 0.94, r * 0.94, 0.003, GLASS_SEE_THROUGH, { z: -0.014, seg: 24, open: true }));
  g.add(coatingRing(r * 0.92, { z: -0.017 }));
  // 사다리 — 세로줄 + 아래로 갈수록 넓어지는 눈금 + 끝 틱.
  g.add(reticleBar(0.0014, 0.04, SIGHT_WHITE, 0, -0.002, -0.004));
  const rungs = [[0.01, 0.007], [0.002, 0.01], [-0.007, 0.013], [-0.016, 0.016]];
  for (const [ry, halfW] of rungs) {
    g.add(reticleBar(halfW * 2, 0.0012, SIGHT_WHITE, 0, ry, -0.004));
    g.add(reticleBar(0.0012, 0.003, SIGHT_WHITE, -halfW, ry - 0.0015, -0.004));
    g.add(reticleBar(0.0012, 0.003, SIGHT_WHITE, halfW, ry - 0.0015, -0.004));
  }
  // 조준점 셰브론(발광).
  const cl = reticleBar(0.007, 0.0013, PIN_AMBER, -0.0025, 0.0155, -0.004);
  cl.rotation.z = -0.75;
  const cr = reticleBar(0.007, 0.0013, PIN_AMBER, 0.0025, 0.0155, -0.004);
  cr.rotation.z = 0.75;
  g.add(cl, cr);
  g.add(glowDot(0.0018, PIN_AMBER, 0xffb030, { y: 0.0135, z: -0.004 }));
  g.add(knurledRing(0.008, 0.01, mat, { x: r + 0.006, z: 0.006, axis: "x", ribs: 12 })); // 조명 다이얼
  g.add(opticMount(0.036, 0.034, { y: -r - 0.008, z: -0.04 }));
  g.add(box(0.012, 0.012, 0.026, mat, 0, -r - 0.002, -0.022)); // 경통과 받침을 잇는 목
  g.position.set(x, y, z);
  return { group: g, eye: new THREE.Vector3(x, y, z + 0.045) };
}

// 접이식 가늠쇠(앞) — 좌우 보호 날개 사이에 기둥이 선 형태.
function frontSight(mat, x, y, z) {
  const g = new THREE.Group();
  g.add(box(0.006, 0.034, 0.01, mat, -0.018, 0, 0));
  g.add(box(0.006, 0.034, 0.01, mat, 0.018, 0, 0));
  g.add(cyl(0.005, 0.005, 0.03, mat, { axis: "y", seg: 8 }));
  g.add(box(0.044, 0.008, 0.016, mat, 0, -0.016, 0));
  g.position.set(x, y, z);
  return g;
}

// 가늠자(뒤) — 가운데가 파인 판.
function rearSight(mat, x, y, z) {
  const g = new THREE.Group();
  g.add(box(0.008, 0.026, 0.012, mat, -0.015, 0, 0));
  g.add(box(0.008, 0.026, 0.012, mat, 0.015, 0, 0));
  g.add(box(0.038, 0.008, 0.012, mat, 0, -0.013, 0));
  g.position.set(x, y, z);
  return g;
}

// 총을 쥔 손 + 소매. 총만 떠 있으면 "들고 있는 게 없다"는 느낌이 그대로라서 손을 붙인다.
// 예전에는 상자 세 개(손·주먹·소매)뿐이어서 가까이 보면 각목처럼 보였다 — 손등을 둥글리고
// 손가락 네 개와 엄지를 따로 만들고, 손목과 소매 끝단을 넣었다.
// userData.isHand는 무기 상점 미리보기(src/weaponPreview.js)가 "손은 빼고 무기만" 보여줄 때
// 떼어낼 대상을 찾는 표식이다 — 1인칭에서는 손이 있어야 자연스럽지만, 상점에서 무기 생김새를
// 볼 때는 손·소매가 총을 가린다.
// 날 — 등선(spine)과 날선(edge) 사이를 등 → 갈기 시작선 → 날끝 3단으로 깎는다. 판을 그대로 밀어낸
// 날은 어느 각도에서든 평평한 색이지만, 갈아 낸 면이 따로 있으면 빛을 다르게 받아 진짜 칼날로 읽힌다.
// body(평면·등)와 bevel(갈린 면)을 나눠 돌려주므로 재질을 따로 줄 수 있다. axis는 두께 방향이다.
function groundBlade(spine, edge, { thick = 0.01, grind = 0.5, segments = 48, axis = new THREE.Vector3(1, 0, 0) } = {}) {
  const body = [];
  const bevel = [];
  const quad = (out, a, b, c, d) => {
    for (const p of [a, b, c, a, c, d]) out.push(p.x, p.y, p.z);
  };
  const at = (t) => {
    const back = spine.getPoint(t);
    const tip = edge.getPoint(t);
    const half = thick * 0.5 * (1 - Math.pow(t, 3) * 0.86); // 끝으로 갈수록 얇아진다
    const mid = back.clone().lerp(tip, grind);
    return {
      up: back.clone().addScaledVector(axis, half), down: back.clone().addScaledVector(axis, -half),
      midUp: mid.clone().addScaledVector(axis, half), midDown: mid.clone().addScaledVector(axis, -half), tip,
    };
  };
  let p0 = at(0);
  for (let i = 1; i <= segments; i++) {
    const p1 = at(i / segments);
    quad(body, p0.up, p1.up, p1.midUp, p0.midUp);
    quad(body, p0.down, p0.midDown, p1.midDown, p1.down);
    quad(body, p0.up, p0.down, p1.down, p1.up);
    quad(bevel, p0.midUp, p1.midUp, p1.tip, p0.tip);
    quad(bevel, p0.midDown, p0.tip, p1.tip, p1.midDown);
    p0 = p1;
  }
  const make = (list) => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(list, 3));
    geo.computeVertexNormals(); // 면마다 법선 — 갈린 면의 모서리가 또렷하다
    return geo;
  };
  return { body: make(body), bevel: make(bevel) };
}

// 2차 베지어 조각들을 이어 하나의 곡선으로. points는 [시작, 조절, 끝, 조절, 끝 …].
function quadPath(points) {
  const path = new THREE.CurvePath();
  for (let i = 0; i + 2 < points.length; i += 2) {
    path.add(new THREE.QuadraticBezierCurve3(points[i], points[i + 1], points[i + 2]));
  }
  return path;
}

// 재장전 동안만 보이는 소품(새로 꺼내는 산탄·탄·페인트볼 통, 재장전 때만 들어오는 왼손 등) —
// 평소엔 숨겨 두고, 무기 상점 미리보기(src/weaponPreview.js)는 이 표식이 붙은 것을 떼어 낸다
// (숨겨 둔 물체도 크기 계산에는 들어가서 미리보기 화면 구도가 틀어진다).
function reloadProp(obj) {
  obj.visible = false;
  obj.userData.reloadProp = true;
  return obj;
}

// ── 1인칭 손(사용자 요청 — "손은 진짜 사람 손 처럼 재디자인", 0. 설계/2. 게임 시스템.md "1인칭 손") ─────────────────────────
// 손은 SDF로 깎아 구운 한 장의 피부다(hands.js · handShapes.js) — 세 마디 손가락 · 손톱 · 주먹 관절 · 손등 힘줄 · 엄지두덩 ·
// 손목뼈까지 있다. 여기서는 그 손("기본 좌표" — 손바닥이 아래, 손가락 -Z, 엄지 -X, 손목 +Z)을 무기마다 쥐는 자리로 돌려 놓는다.
// 손은 자세마다 한 번만 꾸리고(handTemplate) 쓰는 곳마다 복제한다 — 지오메트리 · 재질은 모두 같은 것을 나눠 쓴다.
const HAND_SKIN = skinMaterial();
const handTemplates = new Map();
function handTemplate(key, build) {
  if (!handTemplates.has(key)) handTemplates.set(key, build());
  return handTemplates.get(key).clone();
}
// 기본 좌표의 손 + 소매. 소매는 손목이 꺾인 쪽(자세의 wrist)을 따라간다.
function sculptedArm(pose, { sleeveFrom = 0.082, sleeveTo = 0.24, sleeveR = 0.044, sleeveRy = 0.86 } = {}) {
  const canon = new THREE.Group();
  canon.add(new THREE.Mesh(handGeometry(pose), HAND_SKIN));
  if (sleeveTo > sleeveFrom) {
    canon.add(sleeveGroup({ z0: sleeveFrom, z1: sleeveTo, radius: sleeveR, ry: sleeveRy, material: SLEEVE, cuffMaterial: SLEEVE_DARK, bend: HAND_POSES[pose].wrist }));
  }
  return canon;
}

// 무기 손잡이를 쥔 손. 원점은 손잡이 가운데이고, 손잡이는 +Y로 선 막대다(권총 손잡이 · 앞손잡이). 오른손이 손등을 +X로 두고
// 감아쥔다 — 검지가 위, 새끼가 아래, 엄지는 위에서 왼쪽(-X)으로 넘어가고, 손목은 새끼 쪽으로 조금 꺾여 뒤(+Z) 아래로 빠진다.
// 기본 좌표의 손이 손바닥 아래 (y -0.036, z -0.036)에 쥔 막대를 이 원점에 오게 손을 굴리고(손등 +Y → +X) 옮긴다.
// 뒤쪽(z > 0) 손은 방아쇠 손이라 검지가 덜 굽고, 앞쪽 손은 다 감아쥔다. 놓는 자리 · 기울기(x, y, z, rotX)는 예전 그대로다.
function makeHand(x, y, z, rotX = 0) {
  const pose = z > 0 ? "trigger" : "grip";
  const hand = handTemplate(`grip:${pose}`, () => {
    const g = new THREE.Group();
    const canon = sculptedArm(pose);
    canon.rotation.z = -Math.PI / 2;
    canon.position.set(0.036, 0, 0.036);
    g.add(canon);
    return g;
  });
  hand.userData.isHand = true;
  hand.position.set(x, y, z);
  hand.rotation.x = rotX;
  return hand;
}

// 기본 돌격소총 — 어퍼/로워 리시버로 나눈 몸통, 방열 홈이 난 핸드가드, 피카티니 레일 위의
// 접이식 가늠쇠·가늠자, 가스블록과 가스튜브, 장전손잡이, 탄피 배출구, 소염기, 조절식
// 개머리판까지 실제 소총의 부품 구성을 그대로 따라간다(사용자 요청 — "고퀄로 리모델링").
// 손 위치와 총구 위치(muzzleZ)는 예전 모델과 같게 유지했다 — 1인칭 포즈와 총구 화염 위치가
// 바뀌면 안 되기 때문이다.
// 돌격소총의 "공허 돌격소총" 스킨 — 몸체 치수와 손 자리는 돌격소총 그대로다. 흑요석 몸체를 빛줄기가 가르고, 총구의
// 세 갈래 발톱 사이에 작은 공허가 떠 있으며, 쏘면 보라색 빛줄기가 나간다.
function makeVoidRifle() {
  const g = new THREE.Group();
  const bore = 0.012;
  g.add(roundedBox(0.076, 0.07, 0.4, 0.018, VOID_SHELL, 0, 0.018, -0.09)); // 어퍼 리시버
  g.add(roundedBox(0.07, 0.056, 0.26, 0.016, VOID_SHELL, 0, -0.026, 0.05)); // 로워 리시버
  g.add(box(0.072, 0.03, 0.12, VOID_TRIM, 0, 0.004, 0.03));
  g.add(box(0.0785, 0.006, 0.36, VOID_GLOW, 0, 0.024, -0.09)); // 몸통을 가르는 빛줄기
  g.add(box(0.0725, 0.004, 0.22, VOID_GLOW, 0, -0.034, 0.05));
  for (const side of [-1, 1]) g.add(box(0.0034, 0.0034, 0.34, VOID_GLOW, side * 0.03, 0.0525, -0.09)); // 윗면 모서리 — 내 눈에 보이는 쪽
  for (const side of [-1, 1]) g.add(box(0.003, 0.03, 0.05, VOID_GLOW, side * 0.0385, -0.006, 0.02)); // 옆구리의 빛나는 창
  const chargingHandle = box(0.03, 0.014, 0.03, VOID_TRIM, 0.05, 0.05, 0.08);
  g.add(chargingHandle);

  // 팔각 총열과 각진 핸드가드 — 옆구리의 틈으로 안쪽 빛이 샌다.
  const barrel = cyl(0.0135, 0.0165, 0.44, VOID_SHELL, { y: bore, z: -0.44, seg: 8 });
  barrel.geometry.rotateY(Math.PI / 8);
  g.add(barrel);
  g.add(roundedBox(0.054, 0.052, 0.24, 0.012, VOID_SHELL, 0, bore, -0.32));
  for (const side of [-1, 1]) {
    g.add(box(0.058, 0.008, 0.2, VOID_TRIM, 0, bore + side * 0.02, -0.32));
    for (const rz of [-0.4, -0.355, -0.31, -0.265]) g.add(box(0.003, 0.02, 0.03, VOID_GLOW, side * 0.0278, bore, rz));
  }
  for (const rz of [-0.46, -0.54]) g.add(cyl(0.0195, 0.0195, 0.012, VOID_GLOW, { y: bore, z: rz, seg: 8 }));
  g.add(lathe([[0.016, -0.63], [0.024, -0.62], [0.026, -0.6], [0.019, -0.585]], VOID_TRIM, { y: bore, seg: 8 }));

  const dark = new THREE.Color(0x2e2547);
  const lit = new THREE.Color(0xd6a4ff);
  for (const deg of [90, 210, 330]) {
    const a = (deg * Math.PI) / 180;
    const at = (r, z) => new THREE.Vector3(Math.cos(a) * r, bore + Math.sin(a) * r, z);
    const curve = new THREE.CatmullRomCurve3([at(0.02, -0.615), at(0.042, -0.65), at(0.048, -0.7), at(0.034, -0.75), at(0.012, -0.77)]);
    const geo = taperedSweep(curve, (t) => 0.0066 * (1 - t) + 0.001, (t, c) => c.copy(dark).lerp(lit, t * t), 20, 6);
    g.add(new THREE.Mesh(geo, VOID_CLAW));
  }
  const orb = voidOrb(0.021);
  orb.group.position.set(0, bore, -0.7);
  g.add(orb.group);

  g.add(rail(0.3, VOID_TRIM, 0, 0.056, -0.11, 9));
  // 탄창 — 앞면에 빛나는 창이 있어 공허가 찬 전지처럼 보인다.
  const mag = magazine(0.055, 0.19, 0.085, VOID_TRIM, { ribs: 4 });
  mag.add(box(0.0575, 0.12, 0.03, VOID_GLOW, 0, 0, -0.012));
  mag.rotation.x = -0.12;
  mag.position.set(0, -0.14, 0.02);
  g.add(mag);

  g.add(triggerGroup(VOID_TRIM, 0, -0.045, 0.14));
  g.add(pistolGrip(VOID_SHELL, 0, -0.12, 0.19, { tilt: 0.3 }));
  // 뼈대 개머리판.
  g.add(cyl(0.014, 0.014, 0.16, VOID_TRIM, { y: 0.02, z: 0.27, seg: 8 }));
  g.add(cyl(0.014, 0.014, 0.16, VOID_TRIM, { y: -0.04, z: 0.27, seg: 8 }));
  g.add(box(0.066, 0.1, 0.018, VOID_SHELL, 0, -0.008, 0.36));
  g.add(box(0.0024, 0.09, 0.02, VOID_GLOW, 0.034, -0.008, 0.36));
  g.add(box(0.0024, 0.09, 0.02, VOID_GLOW, -0.034, -0.008, 0.36));

  g.add(makeHand(0, -0.11, 0.19, 0.3));
  const support = makeHand(0, -0.09, -0.24, 0.1);
  g.add(support);
  const sight = redDotSight({ y: 0.082, z: -0.12 });
  g.add(sight.group);
  g.add(ring(0.0285, 0.0016, VOID_GLOW, { y: 0.082, z: -0.145, seg: 28 })); // 대물렌즈 쪽 — 조준선 둘레를 보랏빛으로

  const wisps = voidWisps(g, 4, (out, t, seed) => {
    out.set(Math.sin(seed + t * 4) * 0.022, bore + Math.cos(seed + t * 3) * 0.022 + t * 0.022, -0.7 + Math.sin(seed) * 0.04);
  });
  const model = {
    sight: sight.eye, group: g, muzzleZ: -0.77, muzzleY: bore,
    animate: (dt) => { orb.animate(dt); wisps(dt); },
    reload: {
      style: "magazine", support, mag, grip: [0, -0.05, -0.09], gripRot: [1.15, 0, 0.1],
      bolt: chargingHandle, boltTravel: [0, 0, 0.055], boltHand: [0.088, 0.034, 0.082], boltHandRot: [1.23, -0.3, 1.57],
    },
  };
  return addShotStreaks(model, { material: VOID_BEAM, length: 0.6, radius: 0.011, life: 0.08, flashColor: 0xc98bff }, [
    { group: g, muzzle: { y: bore, z: -0.77 } },
  ]);
}

// 고양이 발바닥 그림 — 흰색으로 그려 재질 색을 입힌다.
let pawTex = null;
function pawTexture() {
  if (pawTex) return pawTex;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  const c = canvas.getContext("2d");
  c.fillStyle = "#fff";
  c.beginPath();
  c.ellipse(32, 41, 15, 12.5, 0, 0, Math.PI * 2);
  c.fill();
  for (const [x, y, tilt] of [[11, 27, -0.35], [24, 15, -0.1], [40, 15, 0.1], [53, 27, 0.35]]) {
    c.beginPath();
    c.ellipse(x, y, 6.2, 8.2, tilt, 0, Math.PI * 2);
    c.fill();
  }
  pawTex = new THREE.CanvasTexture(canvas);
  pawTex.colorSpace = THREE.SRGBColorSpace;
  return pawTex;
}

// 돌격소총의 "에이캇 돌격소총" 스킨 — AK에 고양이를 더했다(AK + 캣). 몸체 치수·탄창·손 자리는 AK47 스킨과 같아 재장전도
// 같다. 줄무늬 치즈 털빛에, 리시버 위의 고양이 머리가 나를 보고 눈을 깜빡이며, 그 귀 두 개가 곧 가늠자다. 꼬리가
// 살랑이고, 쏘면 귀가 눕고 꼬리가 곤두서고 목걸이 방울이 흔들리며 총구에 발바닥 자국이 찍힌다.
function makeAkatRifle() {
  const g = new THREE.Group();

  g.add(roundedBox(0.082, 0.082, 0.38, 0.014, AKAT_FUR, 0, 0.004, -0.1)); // 리시버
  g.add(box(0.084, 0.03, 0.36, AKAT_CREAM, 0, -0.024, -0.1)); // 배 쪽은 크림색
  g.add(box(0.086, 0.016, 0.3, AKAT_FUR, 0, 0.044, -0.1));
  for (const rz of [-0.09, -0.03, 0.03]) g.add(box(0.088, 0.019, 0.02, AKAT_STRIPE, 0, 0.044, rz)); // 등의 줄무늬
  g.add(box(0.016, 0.03, 0.06, GOLD, 0.046, 0.02, -0.02)); // 조정간
  const chargingHandle = box(0.026, 0.014, 0.026, GOLD, 0.05, 0.034, -0.06);
  g.add(chargingHandle);

  g.add(cyl(0.013, 0.015, 0.36, BLUED, { y: -0.005, z: -0.42 })); // 총열
  g.add(cyl(0.008, 0.008, 0.22, GOLD_DARK, { y: 0.03, z: -0.36 })); // 가스튜브
  g.add(roundedBox(0.056, 0.05, 0.17, 0.02, AKAT_CREAM, 0, -0.026, -0.3)); // 핸드가드
  g.add(roundedBox(0.05, 0.044, 0.1, 0.018, AKAT_FUR, 0, 0.026, -0.42));
  for (const rz of [-0.44, -0.4]) g.add(box(0.052, 0.02, 0.012, AKAT_STRIPE, 0, 0.042, rz));
  g.add(ring(0.024, 0.007, GOLD, { y: -0.01, z: -0.37, seg: 16 }));

  const brake = cyl(0.021, 0.021, 0.07, GOLD, { y: -0.005, z: -0.58 });
  brake.rotation.z = 0.12;
  g.add(brake);
  g.add(cyl(0.012, 0.012, 0.072, DARK, { y: -0.005, z: -0.58 }));
  g.add(ring(0.021, 0.005, GOLD_DARK, { y: -0.005, z: -0.55, seg: 18 }));

  // 개머리판 — 치즈 털에 띠 무늬.
  const stock = roundedBox(0.058, 0.082, 0.26, 0.02, AKAT_FUR, 0, -0.012, 0.28);
  stock.rotation.x = -0.06;
  g.add(stock);
  for (const rz of [0.2, 0.26, 0.32]) g.add(roundedBox(0.0605, 0.085, 0.02, 0.008, AKAT_STRIPE, 0, -0.012 - (rz - 0.28) * 0.06, rz));
  g.add(box(0.06, 0.086, 0.014, AKAT_PINK, 0, -0.022, 0.408)); // 어깨판 — 분홍 젤리
  g.add(box(0.062, 0.016, 0.1, AKAT_CREAM, 0, 0.028, 0.14)); // 개머리판 목

  g.add(pistolGrip(AKAT_STRIPE, 0, -0.09, 0.08, { w: 0.05, h: 0.14, d: 0.062, tilt: 0.35, grooves: 0 }));
  g.add(triggerGroup(GOLD, 0, -0.04, 0.03));

  // 바나나 탄창 — 양옆에 분홍 발바닥. AK47 스킨과 같은 자리·같은 동작이다.
  const mag = new THREE.Group();
  mag.add(roundedBox(0.044, 0.15, 0.058, 0.012, AKAT_CREAM, 0, -0.1, 0));
  for (let i = 0; i < 2; i++) mag.add(box(0.046, 0.007, 0.05, AKAT_STRIPE, 0, -0.05 - i * 0.078, 0));
  const magCurve = roundedBox(0.04, 0.13, 0.054, 0.012, AKAT_FUR, 0, -0.21, 0.08);
  magCurve.rotation.x = -0.55;
  mag.add(magCurve);
  mag.add(box(0.042, 0.012, 0.056, BRASS, 0, -0.025, 0));
  for (const side of [-1, 1]) {
    mag.add(cyl(0.012, 0.012, 0.003, AKAT_PINK, { x: side * 0.0225, y: -0.096, z: 0, axis: "x", seg: 14 }));
    for (const [ty, tz] of [[-0.078, -0.01], [-0.074, 0], [-0.078, 0.01]]) {
      mag.add(cyl(0.0042, 0.0042, 0.003, AKAT_PINK, { x: side * 0.0225, y: ty, z: tz, axis: "x", seg: 10 }));
    }
  }
  g.add(mag);

  // 가늠쇠 — 긴 기둥 끝의 분홍 구슬에 적을 얹는다. 아래 머리·귀 사이의 틈이 가늠자다.
  g.add(box(0.026, 0.014, 0.03, BLUED, 0, 0.03, -0.56));
  g.add(box(0.005, 0.06, 0.006, BLUED, 0, 0.066, -0.56));
  const bead = new THREE.Mesh(new THREE.SphereGeometry(0.0062, 14, 12), AKAT_PINK);
  bead.position.set(0, 0.098, -0.56);
  g.add(bead);

  // 고양이 머리 — 리시버 위에서 나를 본다. 조준선이 정수리 위를 지나가도록 눌러 앉혔다.
  const head = new THREE.Group();
  head.position.set(0, 0.058, -0.175);
  head.add(roundedBox(0.078, 0.05, 0.056, 0.022, AKAT_FUR, 0, 0, 0));
  for (const dx of [-0.016, 0, 0.016]) head.add(box(0.008, 0.012, 0.03, AKAT_STRIPE, dx, 0.02, 0.006)); // 이마의 줄무늬
  head.add(roundedBox(0.044, 0.02, 0.01, 0.008, AKAT_CREAM, 0, -0.012, 0.026)); // 주둥이
  head.add(box(0.0075, 0.005, 0.004, AKAT_PINK, 0, -0.005, 0.031)); // 코
  const eyes = [-1, 1].map((side) => {
    const eye = new THREE.Group();
    eye.position.set(side * 0.021, 0.004, 0.028);
    const white = new THREE.Mesh(new THREE.SphereGeometry(0.0088, 14, 12), AKAT_EYE);
    white.scale.set(1, 1.15, 0.3);
    eye.add(white);
    eye.add(box(0.003, 0.0125, 0.002, DARK, 0, 0, 0.003)); // 세로로 찢어진 동공
    head.add(eye);
    return eye;
  });
  for (const side of [-1, 1]) {
    for (const [dy, tilt] of [[-0.008, 0.16], [-0.013, 0], [-0.018, -0.16]]) { // 수염
      const whisker = box(0.034, 0.0012, 0.0012, DARK, side * 0.04, dy, 0.028);
      whisker.rotation.z = side * tilt;
      head.add(whisker);
    }
  }
  // 귀 — 납작한 사각뿔 둘. 뿌리를 축으로 눕는다. 둘 사이로 조준한다.
  const ears = [-1, 1].map((side) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.03, 0.02, 0);
    const shape = new THREE.ConeGeometry(0.021, 0.036, 4);
    shape.rotateY(Math.PI / 4);
    const outer = new THREE.Mesh(shape, AKAT_FUR);
    outer.scale.z = 0.4;
    outer.position.y = 0.018;
    pivot.add(outer);
    const inner = new THREE.Mesh(shape, AKAT_PINK);
    inner.scale.set(0.58, 0.68, 0.2);
    inner.position.set(0, 0.0135, 0.0065);
    pivot.add(inner);
    head.add(pivot);
    return { pivot, side };
  });
  g.add(head);

  // 목걸이와 방울 — 머리 앞쪽 목에 두르고, 방울은 왼쪽(내 쪽)으로 늘어진다.
  g.add(roundedBox(0.09, 0.09, 0.02, 0.012, AKAT_COLLAR, 0, 0.005, -0.222));
  const bell = new THREE.Group();
  bell.position.set(-0.046, 0.002, -0.222);
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.0125, 16, 12), GOLD);
  ball.position.y = -0.017;
  bell.add(ball);
  bell.add(box(0.016, 0.002, 0.002, DARK, -0.002, -0.022, 0)); // 방울의 틈
  g.add(bell);

  // 꼬리 — 개머리판 목에서 말려 올라간다. 끝으로 갈수록 가늘고 띠가 진다.
  const tailCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.012, 0.03, 0.01), new THREE.Vector3(0.04, 0.056, 0.016),
    new THREE.Vector3(0.062, 0.084, 0.006), new THREE.Vector3(0.048, 0.112, -0.008), new THREE.Vector3(0.024, 0.11, -0.012),
  ]);
  const furColor = new THREE.Color(0xee9a45);
  const stripeColor = new THREE.Color(0xa8551b);
  const tail = new THREE.Mesh(
    taperedSweep(tailCurve, (t) => 0.0105 * Math.sqrt(1 - t * 0.92), (t, c) => c.copy(Math.floor(t * 7) % 2 ? stripeColor : furColor), 36, 10),
    AKAT_TAIL,
  );
  tail.position.set(0, 0.03, 0.15);
  g.add(tail);

  g.add(makeHand(0, -0.1, 0.08, 0.3));
  const support = makeHand(0, -0.05, -0.3, 0.12);
  g.add(support);

  // 쏠 때마다 총구 앞에 찍히는 발바닥 — 번갈아 쓴다.
  const paws = [0, 1, 2].map(() => {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: pawTexture(), color: 0xffb3c9, transparent: true, depthWrite: false,
    }));
    sprite.visible = false;
    sprite.userData.reloadProp = true;
    g.add(sprite);
    return { sprite, t: 1 };
  });
  let nextPaw = 0;
  let time = 0;
  let startle = 0; // 쏜 직후 1에서 0으로 — 귀가 눕고 꼬리가 곤두선다
  let ringing = 0;
  let blink = 2.4;
  function onRelease() {
    startle = 1;
    ringing = 0.7;
    const paw = paws[nextPaw];
    nextPaw = (nextPaw + 1) % paws.length;
    paw.t = 0;
    paw.sprite.material.rotation = (Math.random() - 0.5) * 0.9;
    paw.sprite.position.set((Math.random() - 0.5) * 0.03, 0.02 + Math.random() * 0.03, -0.72);
  }
  function animate(dt) {
    time += dt;
    startle = Math.max(0, startle - dt * 5);
    ringing = Math.max(0, ringing - dt * 1.6);
    tail.rotation.z = Math.sin(time * 2.1) * 0.2 - startle * 0.1;
    tail.rotation.x = Math.sin(time * 1.3) * 0.08 + startle * 0.34;
    bell.rotation.z = Math.sin(time * 27) * ringing + Math.sin(time * 1.7) * 0.05;
    for (const { pivot, side } of ears) pivot.rotation.z = -side * (0.08 + startle * 0.55);
    // 깜빡임 — 몇 초에 한 번, 쏘는 순간에는 눈을 질끈 감는다.
    blink -= dt;
    if (blink < -0.11) blink = 2 + Math.random() * 3;
    const shut = blink < 0 || startle > 0.72;
    for (const eye of eyes) eye.scale.y = shut ? 0.1 : 1;
    for (const paw of paws) {
      paw.sprite.visible = paw.t < 1;
      if (paw.t >= 1) continue;
      paw.t = Math.min(1, paw.t + dt / 0.2);
      paw.sprite.scale.setScalar(0.07 + paw.t * 0.05);
      paw.sprite.material.opacity = (1 - paw.t) * 0.9;
      paw.sprite.position.z -= dt * 0.4;
    }
  }
  return {
    sight: new THREE.Vector3(0, 0.098, -0.07), group: g, muzzleZ: -0.6, flashColor: 0xff9db8, onRelease, animate,
    reload: {
      style: "magazine", support, mag, grip: [0, -0.15, -0.075], gripRot: [1.1, 0, 0.1],
      pre: [0, -0.07, -0.035], preRot: [-0.42, 0, 0.04],
      bolt: chargingHandle, boltTravel: [0, 0, 0.075], boltHand: [0.088, 0.02, -0.058], boltHandRot: [1.23, -0.3, 1.57],
    },
  };
}

function makeRifle() {
  const g = new THREE.Group();

  g.add(roundedBox(0.076, 0.07, 0.4, 0.018, POLY, 0, 0.018, -0.09)); // 어퍼 리시버
  g.add(roundedBox(0.07, 0.056, 0.26, 0.016, POLY, 0, -0.026, 0.05)); // 로워 리시버
  g.add(box(0.072, 0.03, 0.12, POLY, 0, 0.004, 0.03)); // 두 리시버 이음부
  g.add(box(0.018, 0.026, 0.05, BLUED, 0.044, 0.03, -0.02)); // 탄피 배출구 덮개
  const chargingHandle = box(0.03, 0.014, 0.03, STEEL, 0.05, 0.05, 0.08); // 장전손잡이 — 재장전 끝에 당겼다 놓는다
  g.add(chargingHandle);

  g.add(cyl(0.013, 0.016, 0.44, STEEL, { y: 0.012, z: -0.44 })); // 총열
  g.add(roundedBox(0.054, 0.052, 0.24, 0.022, POLY, 0, 0.012, -0.32)); // 핸드가드
  g.add(vents(4, BLUED, { y: 0.038, z: -0.32, step: 0.042, w: 0.03 }));
  g.add(vents(4, BLUED, { x: 0.027, y: 0.012, z: -0.32, step: 0.042, w: 0.01, h: 0.022 }));
  g.add(vents(4, BLUED, { x: -0.027, y: 0.012, z: -0.32, step: 0.042, w: 0.01, h: 0.022 }));
  g.add(box(0.03, 0.036, 0.04, BLUED, 0, 0.034, -0.2)); // 가스블록
  g.add(cyl(0.007, 0.007, 0.2, STEEL, { y: 0.036, z: -0.3 })); // 가스튜브
  g.add(muzzleDevice(0.019, 0.07, BLUED, -0.63));

  g.add(rail(0.3, BLUED, 0, 0.056, -0.11, 9));
  // 접이식 가늠쇠 — **접은 상태**로 둔다. 펴 두면 앞 기둥이 레드닷 시야 한가운데에
  // 서서 조준할 때 적을 가린다(시야 검사가 잡았다 — 중앙 광선의 3할이 기둥에 막혔다).
  // 광학 조준기를 단 실총도 평소엔 이렇게 접어 둔다.
  const foldedFront = frontSight(BLUED, 0, 0.062, -0.24);
  foldedFront.rotation.x = -Math.PI / 2;
  g.add(foldedFront);
  const foldedRear = rearSight(BLUED, 0, 0.06, 0.0);
  foldedRear.rotation.x = Math.PI / 2;
  g.add(foldedRear);

  const mag = magazine(0.055, 0.19, 0.085, MAG_COL, { ribs: 4 });
  mag.rotation.x = -0.12;
  mag.position.set(0, -0.14, 0.02);
  g.add(mag);

  g.add(triggerGroup(BLUED, 0, -0.045, 0.14));
  g.add(pistolGrip(POLY, 0, -0.12, 0.19, { tilt: 0.3 }));

  // 조절식 개머리판 — 완충관 + 볼받침 + 고무 어깨판.
  g.add(cyl(0.016, 0.016, 0.16, BLUED, { y: 0.0, z: 0.27 }));
  g.add(roundedBox(0.062, 0.085, 0.16, 0.022, POLY, 0, -0.005, 0.3));
  g.add(box(0.05, 0.03, 0.09, POLY, 0, 0.045, 0.3)); // 볼받침
  g.add(box(0.064, 0.09, 0.016, RUBBER, 0, -0.005, 0.382)); // 어깨판
  g.add(ring(0.012, 0.004, STEEL, { axis: "x", x: 0.036, y: -0.03, z: 0.24, seg: 14 })); // 멜빵 고리

  // 손으로 만지는 조작 부품들 — 이것들이 있어야 "모형"이 아니라 쓰는 총으로 보인다.
  g.add(roundedBox(0.016, 0.022, 0.03, 0.006, BLUED, -0.042, -0.012, 0.1)); // 안전자(셀렉터)
  g.add(cyl(0.007, 0.007, 0.018, BLUED, { x: 0.04, y: -0.03, z: 0.02, axis: "x", seg: 12 })); // 탄창 멈치
  g.add(box(0.012, 0.03, 0.016, BLUED, -0.04, -0.01, 0.06)); // 볼트 캐치
  g.add(box(0.016, 0.016, 0.02, BLUED, 0.034, 0.034, 0.1)); // 전진기(포워드 어시스트)
  g.add(ring(0.013, 0.004, STEEL, { axis: "x", x: -0.036, y: -0.03, z: -0.2, seg: 14 })); // 앞쪽 멜빵 고리
  g.add(roundedBox(0.03, 0.028, 0.07, 0.008, BLUED, -0.044, 0.014, -0.3)); // 측면 레이저 모듈
  g.add(cyl(0.006, 0.006, 0.008, DOT_RED, { x: -0.044, y: 0.014, z: -0.338, seg: 12 }));

  g.add(makeHand(0, -0.11, 0.19, 0.3)); // 방아쇠 손
  const support = makeHand(0, -0.09, -0.24, 0.1); // 총열 잡은 손 — 재장전 때 탄창을 바꾸는 손
  g.add(support);
  // 레일에 적색 도트 사이트를 올린다(사용자 요청 — 총에 달린 조준기로 본다).
  const sight = redDotSight({ y: 0.082, z: -0.12 });
  g.add(sight.group);

  return {
    sight: sight.eye, group: g, muzzleZ: -0.66,
    // 재장전(src/reloadAnim.js의 magazine) — 탄창 앞쪽 아래를 쥔 손 자리와 장전손잡이. 장전손잡이는
    // 손이 총 **아래에서** 올라와 옆에서 걸어 당긴다 — 위로 넘어가 잡게 했더니 카메라에 너무 가까운
    // 자리라 소매가 화면을 덮었다(찍어 보고 바꿨다).
    reload: {
      style: "magazine", support, mag, grip: [0, -0.05, -0.09], gripRot: [1.15, 0, 0.1],
      bolt: chargingHandle, boltTravel: [0, 0, 0.055], boltHand: [0.088, 0.034, 0.082], boltHandRot: [1.23, -0.3, 1.57],
    },
  };
}

// 돌격소총의 "AK47" 스킨(0. 설계/7. 경제 시스템.md "스킨") — 금속·플라스틱뿐인 기본
// 돌격소총과 달리 목재 개머리판/핸드가드/그립으로 한눈에 구분되고, 아래로 갈수록 앞으로
// 휘는 바나나 탄창과 짧은 원기둥 앞가늠쇠로 AK 특유의 실루엣을 살렸다. 가스튜브·가스블록·
// 조정간(셀렉터)·경사 소염기까지 넣어 AK로 읽히는 특징을 모두 챙겼다.
//
// 여기에 "돈 주고 산 물건"으로 보이도록 금도금 마감을 더했다(사용자 요청 — "스킨들도 더
// 세련되어 보이게"). 전부 금칠하면 장난감처럼 보여서, 실제 도금 총기처럼 **움직이거나
// 손이 닿는 부품**(더스트커버·조정간·장전손잡이·방아쇠·소염기·밴드)에만 금을 쓰고 몸통은
// 어두운 강재로 남겨 금이 돋보이게 했다. 목재도 거친 군용 WOOD 대신 광을 낸 WOOD_RICH다.
function makeAK47() {
  const g = new THREE.Group();

  g.add(roundedBox(0.082, 0.082, 0.38, 0.014, BLUED, 0, 0.004, -0.1)); // 리시버 — 금이 받쳐 보이게 어둡게
  g.add(box(0.086, 0.016, 0.3, GOLD, 0, 0.044, -0.1)); // 더스트커버 능선(금도금)
  // 리시버 옆면 금 각인판 — 고급 도금 총기의 상징. 얇게 띄워 붙여 "새긴 판"으로 읽힌다.
  for (const side of [-0.0425, 0.0425]) {
    g.add(box(0.003, 0.03, 0.17, GOLD, side, 0.004, -0.1));
    g.add(box(0.004, 0.012, 0.14, GOLD_DARK, side, 0.004, -0.1)); // 각인 홈
  }
  g.add(box(0.016, 0.03, 0.06, GOLD, 0.046, 0.02, -0.02)); // 조정간(셀렉터)
  const chargingHandle = box(0.026, 0.014, 0.026, GOLD, 0.05, 0.034, -0.06); // 장전손잡이 — 재장전 끝에 당긴다
  g.add(chargingHandle);

  g.add(cyl(0.013, 0.015, 0.36, BLUED, { y: -0.005, z: -0.42 })); // 총열
  g.add(cyl(0.008, 0.008, 0.22, GOLD_DARK, { y: 0.03, z: -0.36 })); // 가스튜브
  g.add(box(0.034, 0.04, 0.05, BLUED, 0, 0.022, -0.26)); // 가스블록
  g.add(roundedBox(0.056, 0.05, 0.17, 0.02, WOOD_RICH, 0, -0.026, -0.3)); // 목재 핸드가드
  g.add(roundedBox(0.05, 0.044, 0.1, 0.018, WOOD_RICH, 0, 0.026, -0.42)); // 가스튜브 위 목재 덮개
  g.add(ring(0.024, 0.007, GOLD, { y: -0.01, z: -0.37, seg: 16 })); // 핸드가드 밴드(금)
  // 핸드가드에 길게 파인 홈 — 밋밋한 나무 덩어리에 결이 생겨 광택이 살아난다.
  for (const side of [-0.026, 0.026]) g.add(box(0.006, 0.01, 0.13, WOOD_RICH_DARK, side, -0.026, -0.3));

  // 경사로 잘린 소염기 — AK의 상징적인 총구 모양. 금도금 부품 중 가장 눈에 띄는 자리다.
  const brake = cyl(0.021, 0.021, 0.07, GOLD, { y: -0.005, z: -0.58 });
  brake.rotation.z = 0.12;
  g.add(brake);
  g.add(cyl(0.012, 0.012, 0.072, DARK, { y: -0.005, z: -0.58 }));
  g.add(ring(0.021, 0.005, GOLD_DARK, { y: -0.005, z: -0.55, seg: 18 })); // 소염기 뿌리 띠

  // 목재 개머리판 — 아래로 살짝 처진 AK 특유의 각도 + 금속 어깨판.
  const stock = roundedBox(0.058, 0.082, 0.26, 0.02, WOOD_RICH, 0, -0.012, 0.28);
  stock.rotation.x = -0.06;
  g.add(stock);
  g.add(box(0.06, 0.086, 0.014, GOLD_DARK, 0, -0.022, 0.408)); // 어깨판
  g.add(box(0.062, 0.004, 0.016, GOLD, 0, 0.018, 0.401)); // 어깨판 위 금 테
  g.add(box(0.062, 0.016, 0.1, WOOD_RICH_DARK, 0, 0.028, 0.22)); // 개머리판 목 부분

  g.add(pistolGrip(WOOD_RICH, 0, -0.09, 0.08, { w: 0.05, h: 0.14, d: 0.062, tilt: 0.35, grooves: 0 }));
  g.add(triggerGroup(GOLD, 0, -0.04, 0.03)); // 방아쇠·방아쇠울도 금도금

  // 바나나 탄창 — 곡선 지오메트리 대신 아래로 갈수록 앞으로 기운 조각을 이어붙여 특유의
  // 굽은 실루엣을 낸다. reload 애니메이션이 이 그룹째로 빠졌다 꽂힌다(makeRifle과 동일).
  // 스킨에서는 탄창도 목재로 맞춰 개머리판·핸드가드와 한 벌로 보이게 했다.
  const mag = new THREE.Group();
  const magTop = roundedBox(0.044, 0.15, 0.058, 0.012, WOOD_RICH_DARK, 0, -0.1, 0);
  mag.add(magTop);
  for (let i = 0; i < 3; i++) mag.add(box(0.046, 0.007, 0.05, GOLD_DARK, 0, -0.05 - i * 0.034, 0));
  const magCurve = roundedBox(0.04, 0.13, 0.054, 0.012, WOOD_RICH_DARK, 0, -0.21, 0.08);
  magCurve.rotation.x = -0.55;
  mag.add(magCurve);
  mag.add(box(0.042, 0.012, 0.056, BRASS, 0, -0.025, 0)); // 위로 보이는 탄
  g.add(mag);

  g.add(frontSight(BLUED, 0, 0.05, -0.56));
  g.add(box(0.03, 0.022, 0.03, BLUED, 0, 0.044, -0.24)); // 가늠자 블록

  // 리시버 리벳 — AK는 판금을 리벳으로 접어 만든 총이라, 이 점들이 AK다운 질감을 만든다.
  // 스킨에서는 이 리벳까지 금이라 어두운 리시버 위에 점점이 박힌 금 점으로 보인다.
  for (const [rx, ry, rz] of [[0.042, -0.02, -0.02], [0.042, -0.02, -0.16], [-0.042, -0.02, -0.02], [-0.042, -0.02, -0.16]]) {
    { const rivet = new THREE.Mesh(new THREE.SphereGeometry(0.005, 12, 10), GOLD); rivet.position.set(rx, ry, rz); g.add(rivet); }
  }
  g.add(box(0.03, 0.01, 0.07, BLUED, 0, 0.056, -0.24)); // 가늠자 잎
  g.add(cyl(0.004, 0.004, 0.3, STEEL, { y: -0.03, z: -0.4, seg: 10 })); // 총열 아래 꼬질대
  g.add(box(0.022, 0.026, 0.05, BLUED, 0, -0.024, -0.54)); // 총검 고정대
  g.add(ring(0.012, 0.004, GOLD, { axis: "x", x: -0.032, y: 0.01, z: 0.18, seg: 14 })); // 멜빵 고리

  g.add(makeHand(0, -0.1, 0.08, 0.3)); // 방아쇠 손
  const support = makeHand(0, -0.05, -0.3, 0.12); // 핸드가드 잡은 손 — 재장전 때 탄창을 바꾸는 손
  g.add(support);
  // 눈 자리 — 예전엔 없어서 AK47 스킨은 **조준해도 총을 안 들어 올렸다**(조준점이 없으면
  // ADS 자세가 안 걸린다 — 시야 검사가 "조준기 없음"으로 잡았다). 가늠자 잎(y 0.061) 바로
  // 위, 가늠쇠 기둥 끝(y 0.065)에 맞춘다 — 기둥 끝에 적을 얹는 가늠쇠 조준이다.
  return {
    sight: new THREE.Vector3(0, 0.066, -0.17), group: g, muzzleZ: -0.6,
    // AK 탄창은 앞을 먼저 걸고 뒤로 젖혀 잠그는(rock-in) 방식이라 비스듬히 크게 기울여 넣는다.
    reload: {
      style: "magazine", support, mag, grip: [0, -0.15, -0.075], gripRot: [1.1, 0, 0.1],
      pre: [0, -0.07, -0.035], preRot: [-0.42, 0, 0.04],
      bolt: chargingHandle, boltTravel: [0, 0, 0.075], boltHand: [0.088, 0.02, -0.058], boltHandRot: [1.23, -0.3, 1.57],
    },
  };
}

// 돌격소총보다 몸통·개머리판이 짧은 카빈형 몸체에, 총구 끝에 작은 구멍 3개(3점사라는 걸
// 생김새로 암시)와 레일의 아이언사이트 대신 도트 사이트, 총열 아래 수직 전방 손잡이를
// 달아 형태로 구분되게 한다(문서상 "3발이 한번에 나온다"는 점사소총의 핵심 특징).
// 도트사이트는 통짜 고리가 아니라 유리창 + 빨간 조준점까지 넣었다.
function makeBurstRifle() {
  const g = new THREE.Group();

  g.add(roundedBox(0.074, 0.078, 0.36, 0.018, POLY, 0, 0.006, -0.02)); // 몸통(돌격소총보다 짧다)
  g.add(roundedBox(0.066, 0.05, 0.2, 0.016, POLY, 0, -0.03, 0.06)); // 로워 리시버
  g.add(box(0.016, 0.024, 0.044, BLUED, 0.042, 0.03, 0.0)); // 탄피 배출구
  const chargingHandle = box(0.026, 0.012, 0.024, STEEL, 0.046, 0.046, 0.08); // 장전손잡이 — 재장전 끝에 당긴다
  g.add(chargingHandle);

  g.add(cyl(0.018, 0.02, 0.26, BLUED, { y: 0.005, z: -0.34 })); // 짧고 굵은 총열 슈라우드
  g.add(vents(3, DARK, { y: 0.026, z: -0.34, step: 0.05, w: 0.022 }));

  // 점사(3발) 컨셉의 3구멍 총구.
  for (let i = -1; i <= 1; i++) {
    g.add(cyl(0.009, 0.009, 0.05, BLUED, { x: i * 0.022, y: 0.005, z: -0.47, seg: 14 }));
    g.add(cyl(0.005, 0.005, 0.054, DARK, { x: i * 0.022, y: 0.005, z: -0.47, seg: 12 }));
  }
  g.add(box(0.062, 0.03, 0.03, BLUED, 0, 0.005, -0.45)); // 세 총구를 묶는 블록

  // 홀로 사이트를 얹는 레일.
  g.add(rail(0.14, BLUED, 0, 0.05, -0.1, 5));
  // 홀로 사이트 받침 — 창 아래까지만 올라오게 낮췄다(예전 높이는 창 한가운데를 가렸다).
  g.add(box(0.044, 0.02, 0.05, BLUED, 0, 0.046, -0.12));
  // (예전 내장 조준경의 불투명 렌즈와 테는 뺐다 — 홀로 사이트를 단 뒤에도 남아 있어서
  //  홀로 창 바로 앞을 막고 있었다. 조준하면 앞이 안 보였던 원인이다, 시야 검사가 잡았다.)
  // (옛 빨간 점도 뺐다 — 홀로 창 위쪽에 떠서 조준점이 두 개로 보였다.)

  const foregrip = roundedBox(0.038, 0.1, 0.038, 0.014, POLY, 0, -0.09, -0.32);
  foregrip.rotation.x = 0.05;
  g.add(foregrip); // 총열 아래 수직 전방 손잡이
  g.add(box(0.042, 0.014, 0.042, RUBBER, 0, -0.142, -0.32));

  const mag = magazine(0.052, 0.17, 0.078, MAG_COL, { ribs: 3 });
  mag.rotation.x = -0.12;
  mag.position.set(0, -0.12, 0.02);
  g.add(mag);

  g.add(triggerGroup(BLUED, 0, -0.045, 0.13));
  g.add(pistolGrip(POLY, 0, -0.11, 0.18, { h: 0.15, tilt: 0.3 }));

  g.add(cyl(0.014, 0.014, 0.1, BLUED, { z: 0.24 }));
  g.add(roundedBox(0.06, 0.082, 0.13, 0.02, POLY, 0, -0.005, 0.27)); // 짧은 개머리판
  g.add(box(0.062, 0.086, 0.014, RUBBER, 0, -0.005, 0.342));

  // 몸통 옆에 찍힌 점 세 개 — "한 번에 3발"이라는 걸 표식으로도 알려준다.
  for (let i = 0; i < 3; i++) {
    g.add(cyl(0.004, 0.004, 0.006, STEEL, { x: -0.038, y: 0.026 - i * 0.012, z: 0.06, axis: "x", seg: 10 }));
  }
  g.add(rail(0.1, BLUED, -0.03, 0.01, -0.34, 4)); // 측면 레일
  g.add(ring(0.012, 0.004, STEEL, { axis: "x", x: 0.034, y: -0.02, z: 0.2, seg: 14 })); // 멜빵 고리

  g.add(makeHand(0, -0.1, 0.18, 0.3)); // 방아쇠 손
  const support = makeHand(0, -0.09, -0.32, 0.15); // 전방 손잡이 잡은 손 — 재장전 때 탄창을 바꾸는 손
  g.add(support);
  // 홀로그래픽 사이트.
  const sight = holoSight({ y: 0.082, z: -0.1 });
  g.add(sight.group);

  return {
    sight: sight.eye, group: g, muzzleZ: -0.49,
    reload: {
      style: "magazine", support, mag, grip: [0, -0.045, -0.085], gripRot: [1.15, 0, 0.1],
      bolt: chargingHandle, boltTravel: [0, 0, 0.05], boltHand: [0.083, 0.03, 0.082], boltHandRot: [1.23, -0.3, 1.57],
    },
  };
}

// 점사소총의 "오로라 점사소총" 스킨(영웅, 사용자 요청 — "점사소총 영웅 스킨 1개") — 오로라 설원 기지의 극지용 소총이다. 흰 세라믹
// 껍데기에 얼음빛 총열 덮개를 씌웠고, 옆면과 총열의 띠에 오로라 빛이 흐른다. 쏘면 띠의 색이 한 칸 넘어가 세 발이 세 색으로 나가고,
// 총구에서 얼음 조각이 튄다. 치수와 손 자리, 재장전은 점사소총 그대로다.
const POLAR_SHELL = new THREE.MeshStandardMaterial({ color: 0xf8fcff, roughness: 0.42, metalness: 0, emissive: 0x24303a, emissiveIntensity: 0.5 });
const POLAR_DARK = new THREE.MeshStandardMaterial({ color: 0x1a2534, roughness: 0.36, metalness: 0.5 });
const POLAR_ICE = new THREE.MeshStandardMaterial({
  color: 0xa9e6ff, emissive: 0x2a86c8, emissiveIntensity: 0.4, roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.5, depthWrite: false,
});
const POLAR_SHARD = new THREE.MeshStandardMaterial({ color: 0xc6efff, emissive: 0x2a86c8, emissiveIntensity: 0.5, roughness: 0.1, flatShading: true });
const POLAR_BEAM = new THREE.MeshBasicMaterial({ color: 0x9dffe0, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending });
function auroraRibbon() {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 4;
  const c = canvas.getContext("2d");
  const grad = c.createLinearGradient(0, 0, 256, 0);
  [[0, "#3dffa8"], [0.33, "#2ee0e0"], [0.66, "#a06bff"], [1, "#3dffa8"]].forEach(([at, color]) => grad.addColorStop(at, color));
  c.fillStyle = grad;
  c.fillRect(0, 0, 256, 4);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
function makeAuroraBurstRifle() {
  const g = new THREE.Group();
  const y = 0.005; // 총열 중심선
  const ribbon = auroraRibbon();
  const glow = new THREE.MeshBasicMaterial({ map: ribbon });

  g.add(roundedBox(0.074, 0.078, 0.36, 0.018, POLAR_SHELL, 0, 0.006, -0.02));
  g.add(roundedBox(0.066, 0.05, 0.2, 0.016, POLAR_DARK, 0, -0.03, 0.06));
  g.add(box(0.016, 0.024, 0.044, POLAR_DARK, 0.042, 0.03, 0.0));
  const chargingHandle = box(0.026, 0.012, 0.024, STEEL, 0.046, 0.046, 0.08);
  g.add(chargingHandle);
  for (const side of [-1, 1]) { // 옆면과 윗면에 흐르는 빛 띠 — 들고 있을 때는 윗면과 왼쪽 옆면이 눈에 들어온다
    g.add(box(0.002, 0.012, 0.32, glow, side * 0.0425, 0.022, -0.03)); // roundedBox의 겉면은 베벨만큼 바깥이다
    g.add(box(0.002, 0.004, 0.22, glow, side * 0.0425, 0.004, 0.02));
    g.add(box(0.006, 0.002, 0.3, glow, side * 0.029, 0.0505, -0.03));
  }

  // 총열 — 안쪽 빛 띠 넷을 얼음 덮개가 감싼다.
  g.add(cyl(0.0095, 0.0095, 0.27, POLAR_DARK, { y, z: -0.34, seg: 14 }));
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    g.add(box(0.0036, 0.0036, 0.26, glow, Math.cos(a) * 0.0125, y + Math.sin(a) * 0.0125, -0.34));
  }
  g.add(cyl(0.021, 0.0225, 0.262, POLAR_ICE, { y, z: -0.34, seg: 18 }));
  for (const z of [-0.216, -0.34, -0.464]) g.add(ring(0.0225, 0.0034, POLAR_SHELL, { y, z, seg: 22, tubeSeg: 8 }));

  // 3구멍 총구 + 얼음 결정 넷.
  for (let i = -1; i <= 1; i++) {
    g.add(cyl(0.009, 0.009, 0.05, POLAR_SHELL, { x: i * 0.022, y, z: -0.47, seg: 14 }));
    g.add(cyl(0.005, 0.005, 0.054, DARK, { x: i * 0.022, y, z: -0.47, seg: 12 }));
  }
  g.add(box(0.062, 0.03, 0.03, POLAR_DARK, 0, y, -0.45));
  for (const [sx, sy] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) {
    const shard = new THREE.Mesh(new THREE.ConeGeometry(0.0078, 0.05, 5), POLAR_SHARD);
    shard.position.set(sx * 0.03, y + sy * 0.014, -0.47);
    shard.rotation.set(-Math.PI / 2 + sy * 0.14, 0, -sx * 0.16);
    g.add(shard);
  }

  g.add(rail(0.14, POLAR_DARK, 0, 0.05, -0.1, 5));
  g.add(box(0.044, 0.02, 0.05, POLAR_DARK, 0, 0.046, -0.12));

  const foregrip = roundedBox(0.038, 0.1, 0.038, 0.014, POLAR_SHELL, 0, -0.09, -0.32);
  foregrip.rotation.x = 0.05;
  g.add(foregrip);
  g.add(box(0.042, 0.014, 0.042, POLAR_DARK, 0, -0.142, -0.32));

  // 탄창 — 흰 몸통에 얼음 창이 있어 빛나는 탄이 비친다.
  const mag = magazine(0.052, 0.17, 0.078, POLAR_SHELL, { ribs: 3 });
  for (const side of [-1, 1]) {
    mag.add(box(0.002, 0.12, 0.02, glow, side * 0.0268, -0.012, 0.012));
    mag.add(box(0.0024, 0.126, 0.026, POLAR_ICE, side * 0.0272, -0.012, 0.012));
  }
  mag.rotation.x = -0.12;
  mag.position.set(0, -0.12, 0.02);
  g.add(mag);

  g.add(triggerGroup(POLAR_DARK, 0, -0.045, 0.13));
  g.add(pistolGrip(POLAR_DARK, 0, -0.11, 0.18, { h: 0.15, tilt: 0.3 }));
  g.add(cyl(0.014, 0.014, 0.1, POLAR_DARK, { z: 0.24 }));
  g.add(roundedBox(0.06, 0.082, 0.13, 0.02, POLAR_SHELL, 0, -0.005, 0.27));
  g.add(box(0.062, 0.086, 0.014, POLAR_DARK, 0, -0.005, 0.342));
  for (const side of [-1, 1]) g.add(box(0.002, 0.008, 0.1, glow, side * 0.0352, 0.018, 0.27));
  for (let i = 0; i < 3; i++) g.add(cyl(0.004, 0.004, 0.006, glow, { x: -0.0425, y: 0.036 - i * 0.012, z: 0.12, axis: "x", seg: 10 })); // 3발 표식

  g.add(makeHand(0, -0.1, 0.18, 0.3));
  const support = makeHand(0, -0.09, -0.32, 0.15);
  g.add(support);
  const sight = holoSight({ y: 0.082, z: -0.1 });
  g.add(sight.group);

  // 쏠 때 총구에서 튀는 얼음 조각.
  const shards = Array.from({ length: 8 }, (_, i) => {
    const mesh = new THREE.Mesh(new THREE.TetrahedronGeometry(1), POLAR_SHARD);
    mesh.visible = false;
    mesh.userData.reloadProp = true;
    mesh.userData.vel = new THREE.Vector3();
    mesh.userData.life = 0;
    mesh.userData.spin = 8 + i * 3;
    g.add(mesh);
    return mesh;
  });
  let pulse = 0;
  const model = {
    sight: sight.eye, group: g, muzzleZ: -0.49,
    animate(dt) {
      ribbon.offset.x = (ribbon.offset.x + dt * 0.28) % 1;
      pulse = Math.max(0, pulse - dt * 6);
      POLAR_ICE.emissiveIntensity = 0.4 + pulse * 1.4;
      for (const s of shards) {
        const u = s.userData;
        if (u.life <= 0) continue;
        u.life -= dt;
        s.visible = u.life > 0;
        s.position.addScaledVector(u.vel, dt);
        s.rotation.x += u.spin * dt;
        s.rotation.y += u.spin * 0.7 * dt;
      }
    },
    reload: {
      style: "magazine", support, mag, grip: [0, -0.045, -0.085], gripRot: [1.15, 0, 0.1],
      bolt: chargingHandle, boltTravel: [0, 0, 0.05], boltHand: [0.083, 0.03, 0.082], boltHandRot: [1.23, -0.3, 1.57],
    },
  };
  addShotStreaks(model, { material: POLAR_BEAM, length: 0.8, radius: 0.012, life: 0.07, flashColor: 0x8dffd8 }, [
    { group: g, muzzle: new THREE.Vector3(0, y, -0.49) },
  ]);
  const fire = model.onRelease;
  model.onRelease = () => {
    fire();
    pulse = 1;
    ribbon.offset.x = (ribbon.offset.x + 0.33) % 1; // 세 발이 세 색으로 나간다
    shards.forEach((s, i) => {
      const a = (i / shards.length) * Math.PI * 2;
      s.scale.setScalar(0.0034 + (i % 3) * 0.0016);
      s.position.set(Math.cos(a) * 0.02, y + Math.sin(a) * 0.016, -0.5);
      s.userData.vel.set(Math.cos(a) * 0.42, Math.sin(a) * 0.4 + 0.1, -0.7 - (i % 3) * 0.28);
      s.userData.life = 0.2 + (i % 3) * 0.04;
      s.visible = true;
    });
  };
  const clear = model.reset;
  model.reset = () => {
    clear();
    for (const s of shards) {
      s.userData.life = 0;
      s.visible = false;
    }
  };
  return model;
}

// 수류탄의 "에너지 수류탄" 스킨(영웅, 사용자 요청) — 흰 껍데기 둘 사이의 틈으로 플라스마 핵이 비치고, 빛 고리 둘이 둘레를 돈다.
// 던지면 전기 불티를 흘리며 날아가 푸른 충격파로 터진다(explosionFx.js의 energyBlast). 판정은 수류탄과 같다.
function energyBomb() {
  const bomb = new THREE.Group();
  const shell = new THREE.Group();
  bomb.add(shell);
  for (const side of [1, -1]) {
    const half = new THREE.Mesh(new THREE.SphereGeometry(0.056, 28, 14, 0, Math.PI * 2, 0, Math.PI * 0.41), ENERGY_SHELL);
    half.rotation.x = side > 0 ? 0 : Math.PI;
    half.scale.y = 1.06;
    shell.add(half);
    shell.add(ring(0.0425, 0.0026, ENERGY_DARK, { axis: "y", y: side * 0.016, seg: 28, tubeSeg: 6 }));
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const slit = box(0.0034, 0.022, 0.002, ENERGY_GLOW, Math.cos(a) * 0.0515, side * 0.034, Math.sin(a) * 0.0515);
      slit.rotation.y = -a + Math.PI / 2;
      slit.rotation.x = side * 0.5;
      shell.add(slit);
    }
  }
  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.036, 1), ENERGY_GLOW);
  bomb.add(core);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: softPuffTexture(), color: 0x55efff, opacity: 0.55, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  halo.scale.setScalar(0.18);
  bomb.add(halo);
  bomb.add(cyl(0.015, 0.018, 0.024, ENERGY_DARK, { y: 0.07, axis: "y", seg: 14 }));
  bomb.add(cyl(0.008, 0.008, 0.006, ENERGY_GLOW, { y: 0.084, axis: "y", seg: 12 }));
  bomb.add(box(0.011, 0.05, 0.007, ENERGY_SHELL, 0.021, 0.056, 0));
  const orbitA = new THREE.Group();
  orbitA.add(ring(0.079, 0.0015, ENERGY_GLOW, { axis: "y", seg: 48, tubeSeg: 5 }));
  const orbitB = new THREE.Group();
  orbitB.add(ring(0.09, 0.0012, ENERGY_GLOW, { axis: "y", seg: 48, tubeSeg: 5 }));
  bomb.add(orbitA, orbitB);
  let t = 0;
  bomb.userData.wobble = (dt) => {
    t += dt;
    orbitA.rotation.set(0.7 + Math.sin(t * 1.3) * 0.2, t * 2.4, 0);
    orbitB.rotation.set(-0.9, -t * 1.8, Math.sin(t) * 0.3);
    const pulse = 1 + Math.sin(t * 7) * 0.08;
    core.scale.setScalar(pulse);
    core.rotation.y = t * 1.6;
    halo.scale.setScalar(0.17 * pulse);
  };
  return bomb;
}
function makeEnergyGrenade() {
  return makeGrenade(energyBomb);
}

// 핸드건의 "레트로 핸드건" 스킨(희귀, 사용자 요청) — 1911식 옛날 권총. 푸른 쇠 슬라이드에 호두나무 손잡이, 황동 방아쇠와 메달을 달았다.
// 쏘면 총구에 흰 화약 연기가 핀다(main.js의 POWDER_SMOKE). 치수·손 자리·재장전은 핸드건과 같다.
function makeRetroHandgun() {
  const g = new THREE.Group();
  const walnut = new THREE.MeshStandardMaterial({ map: walnutTexture(), roughness: 0.4, metalness: 0.02 });
  walnut.color.setRGB(1.5, 1.32, 1.14);

  const slide = new THREE.Group();
  slide.add(roundedBox(0.056, 0.06, 0.28, 0.008, BLUED, 0, 0.012, -0.07));
  slide.add(box(0.022, 0.006, 0.26, STEEL, 0, 0.043, -0.07)); // 윗면의 닦인 띠 — 내 눈에 보이는 쪽
  for (let i = 0; i < 7; i++) slide.add(box(0.058, 0.03, 0.0034, DARK, 0, 0.014, 0.02 + i * 0.0092)); // 뒤쪽 톱니
  slide.add(box(0.012, 0.022, 0.048, BRASS, 0.029, 0.024, -0.03)); // 탄피 배출구
  slide.add(box(0.0575, 0.0022, 0.2, BRASS, 0, -0.012, -0.08)); // 황동 띠
  slide.add(box(0.018, 0.028, 0.012, BRASS, 0, 0.012, 0.0695)); // 뒷면 — 1인칭에서 보이는 금속
  g.add(slide);
  g.add(cyl(0.0155, 0.0155, 0.022, BRASS, { y: 0.008, z: -0.214, seg: 18 })); // 총구 고리
  g.add(cyl(0.012, 0.012, 0.11, BLUED, { y: 0.008, z: -0.24, seg: 16 }));
  g.add(cyl(0.0075, 0.0075, 0.114, DARK, { y: 0.008, z: -0.24, seg: 14 }));
  g.add(box(0.016, 0.03, 0.016, BRASS, 0, 0.04, 0.08)); // 공이

  g.add(roundedBox(0.052, 0.05, 0.17, 0.008, BLUED, 0, -0.03, -0.01));
  g.add(triggerGroup(BRASS, 0, -0.056, 0.02));
  const grip = pistolGrip(walnut, 0, -0.13, 0.05, { w: 0.056, h: 0.18, d: 0.085, tilt: 0.28, grooves: 0 });
  for (let r = 0; r < 5; r++) grip.add(box(0.0575, 0.0016, 0.07, WOOD_DARK, 0, 0.05 - r * 0.026, 0)); // 새긴 줄무늬
  for (const side of [-1, 1]) grip.add(cyl(0.0105, 0.0105, 0.0016, BRASS, { x: side * 0.0284, y: -0.002, axis: "x", seg: 18 })); // 메달
  g.add(grip);

  const mag = magazine(0.044, 0.17, 0.068, BLUED, { ribs: 4 });
  mag.rotation.x = 0.28;
  mag.position.set(0, -0.149, 0.0445);
  g.add(mag);
  g.add(box(0.012, 0.012, 0.04, BRASS, -0.03, -0.012, 0.0)); // 슬라이드 멈치
  g.add(ring(0.009, 0.0028, BRASS, { axis: "x", y: -0.228, z: 0.122, seg: 14 })); // 끈 고리

  g.add(makeHand(0, -0.11, 0.06, 0.28));
  const reloadHand = reloadProp(makeHand(0, 0, 0, 0));
  g.add(reloadHand);
  const sight = ironSights({ frontZ: -0.16, rearZ: 0.02, y: 0.028 });
  slide.add(sight.group);
  return {
    sight: sight.eye, group: g, muzzleZ: -0.32, flashColor: 0xffc27a,
    reload: {
      style: "pistol", mag, slide, reloadHand, grip: [-0.004, -0.112, -0.022], gripRot: [0.95, 0, 0.2],
      rackHand: [-0.06, 0.028, 0.07], rackHandRot: [1.0, -0.305, -1.571], slideTravel: 0.045,
    },
  };
}

// 점사소총의 "공허 점사소총" 스킨(영웅, 사용자 요청) — 흑요석 몸통을 빛줄기가 가르고, 세 구멍 총구마다 보라색 구슬이 걸려 있다. 리시버 창의
// 공허 구슬은 쏠 때마다 쪼그라들고, 세 발이 고리를 남기며 나간다. 치수·손 자리·재장전은 점사소총과 같다.
function makeVoidBurstRifle() {
  const g = new THREE.Group();
  const y = 0.005;
  g.add(roundedBox(0.074, 0.078, 0.36, 0.012, VOID_SHELL, 0, 0.006, -0.02));
  g.add(roundedBox(0.066, 0.05, 0.2, 0.012, VOID_TRIM, 0, -0.03, 0.06));
  g.add(box(0.0805, 0.0036, 0.33, VOID_GLOW, 0, 0.02, -0.03));
  g.add(box(0.012, 0.0036, 0.3, VOID_GLOW, 0, 0.0505, -0.03)); // 윗면 — 내 눈에 보이는 쪽
  const chargingHandle = box(0.026, 0.012, 0.024, VOID_TRIM, 0.046, 0.046, 0.08);
  g.add(chargingHandle);

  const shroud = cyl(0.0185, 0.0205, 0.26, VOID_SHELL, { y, z: -0.34, seg: 8 });
  shroud.geometry.rotateY(Math.PI / 8);
  g.add(shroud);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    g.add(box(0.0026, 0.0026, 0.22, VOID_GLOW, Math.cos(a) * 0.0196, y + Math.sin(a) * 0.0196, -0.34));
  }
  for (const rz of [-0.25, -0.34, -0.43]) g.add(cyl(0.0235, 0.0235, 0.012, VOID_TRIM, { y, z: rz, seg: 8 }));

  // 세 구멍 총구 — 구멍마다 빛나는 입술이 있고, 세 갈래 발톱이 앞을 감싼다.
  g.add(box(0.074, 0.032, 0.03, VOID_TRIM, 0, y, -0.45));
  for (let i = -1; i <= 1; i++) {
    g.add(cyl(0.0095, 0.0095, 0.05, VOID_SHELL, { x: i * 0.024, y, z: -0.47, seg: 8 }));
    g.add(cyl(0.0056, 0.0056, 0.054, VOID_CORE, { x: i * 0.024, y, z: -0.47, seg: 10 }));
    g.add(ring(0.0072, 0.0015, VOID_GLOW, { x: i * 0.024, y, z: -0.496, seg: 8, tubeSeg: 5 }));
  }
  const dark = new THREE.Color(0x2e2547);
  const lit = new THREE.Color(0xd6a4ff);
  for (const deg of [90, 210, 330]) {
    const a = (deg * Math.PI) / 180;
    const at = (r, z) => new THREE.Vector3(Math.cos(a) * r * 1.4, y + Math.sin(a) * r, z);
    const curve = new THREE.CatmullRomCurve3([at(0.024, -0.45), at(0.034, -0.49), at(0.03, -0.53), at(0.014, -0.56)]);
    g.add(new THREE.Mesh(taperedSweep(curve, (t) => 0.006 * (1 - t) + 0.0008, (t, c) => c.copy(dark).lerp(lit, t * t), 16, 6), VOID_CLAW));
  }

  g.add(rail(0.14, VOID_TRIM, 0, 0.05, -0.1, 5));
  g.add(box(0.044, 0.02, 0.05, VOID_TRIM, 0, 0.046, -0.12));
  const foregrip = roundedBox(0.038, 0.1, 0.038, 0.01, VOID_SHELL, 0, -0.09, -0.32);
  foregrip.rotation.x = 0.05;
  g.add(foregrip);
  g.add(box(0.042, 0.014, 0.042, VOID_TRIM, 0, -0.142, -0.32));

  const mag = magazine(0.052, 0.17, 0.078, VOID_TRIM, { ribs: 3 });
  for (const side of [-1, 1]) mag.add(box(0.002, 0.11, 0.016, VOID_GLOW, side * 0.0268, -0.01, 0.012));
  mag.rotation.x = -0.12;
  mag.position.set(0, -0.12, 0.02);
  g.add(mag);

  // 리시버 왼쪽 창의 구슬 — 내 쪽을 본다.
  const orb = voidOrb(0.021);
  orb.group.position.set(-0.044, 0.002, 0.03);
  g.add(orb.group);
  g.add(ring(0.027, 0.0026, VOID_GLOW, { axis: "x", x: -0.043, y: 0.002, z: 0.03, seg: 8, tubeSeg: 6 }));

  g.add(triggerGroup(VOID_TRIM, 0, -0.045, 0.13));
  g.add(pistolGrip(VOID_SHELL, 0, -0.11, 0.18, { h: 0.15, tilt: 0.3 }));
  g.add(cyl(0.014, 0.014, 0.1, VOID_TRIM, { z: 0.24, seg: 8 }));
  g.add(roundedBox(0.06, 0.082, 0.13, 0.012, VOID_SHELL, 0, -0.005, 0.27));
  g.add(box(0.0625, 0.0034, 0.1, VOID_GLOW, 0, 0.012, 0.27));
  g.add(box(0.062, 0.086, 0.014, VOID_TRIM, 0, -0.005, 0.342));

  g.add(makeHand(0, -0.1, 0.18, 0.3));
  const support = makeHand(0, -0.09, -0.32, 0.15);
  g.add(support);
  const sight = holoSight({ y: 0.082, z: -0.1 });
  g.add(sight.group);

  const wisps = voidWisps(g, 4, (out, t, seed) => {
    out.set(Math.sin(seed + t * 4) * 0.03, y + Math.cos(seed + t * 3) * 0.024, -0.52 - t * 0.06);
  });
  const wave = fxRing(g, 0xe6ccff, 0.9);
  let waveT = 1;
  let spent = 0;
  const model = {
    sight: sight.eye, group: g, muzzleZ: -0.49,
    animate(dt) {
      orb.animate(dt);
      wisps(dt);
      spent = Math.max(0, spent - dt / 0.3);
      orb.group.scale.setScalar(1 - spent * 0.65);
      wave.visible = waveT < 1;
      if (waveT >= 1) return;
      waveT = Math.min(1, waveT + dt / 0.16);
      wave.position.set(0, y, -0.52 - waveT * 0.09);
      wave.scale.setScalar(0.03 + (1 - (1 - waveT) ** 2) * 0.075);
      wave.material.opacity = (1 - waveT) * 0.85;
    },
    reload: {
      style: "magazine", support, mag, grip: [0, -0.045, -0.085], gripRot: [1.15, 0, 0.1],
      bolt: chargingHandle, boltTravel: [0, 0, 0.05], boltHand: [0.083, 0.03, 0.082], boltHandRot: [1.23, -0.3, 1.57],
    },
  };
  addShotStreaks(model, { material: VOID_BEAM, length: 0.75, radius: 0.012, life: 0.08, flashColor: 0xc98bff }, [
    { group: g, muzzle: new THREE.Vector3(0, y, -0.49) },
  ]);
  const fire = model.onRelease;
  model.onRelease = () => {
    fire();
    spent = 1;
    waveT = 0;
  };
  return model;
}

// 점사소총의 "레트로 점사소총" 스킨 — 1920년대 기관단총. 호두나무 개머리판과 앞 손잡이, 방열 핀이 촘촘한 총열, 총구의
// 보정기, 그리고 재장전 때 통째로 갈아 끼우는 드럼 탄창으로 구분된다. 조준은 가늠쇠로 한다. 쥐는 자리는 점사소총과 같다.
function makeRetroBurstRifle() {
  const g = new THREE.Group();
  const walnut = new THREE.MeshStandardMaterial({ map: walnutTexture(), roughness: 0.4, metalness: 0.02 });
  walnut.color.setRGB(1.5, 1.32, 1.14);
  const y = 0.012; // 총열 중심선

  g.add(roundedBox(0.066, 0.09, 0.36, 0.008, BLUED, 0, 0.008, -0.03)); // 각진 쇠 리시버
  g.add(box(0.07, 0.008, 0.24, METAL, 0, 0.056, -0.03)); // 윗면 띠
  g.add(box(0.004, 0.03, 0.07, DARK, 0.034, 0.024, -0.05)); // 탄피 배출구
  for (const bz of [-0.17, 0.11]) g.add(cyl(0.0058, 0.0058, 0.072, BRASS, { y: -0.02, z: bz, axis: "x", seg: 12 })); // 쇠 핀
  const chargingHandle = new THREE.Group(); // 장전손잡이 — 둥근 쇠 꼭지
  chargingHandle.position.set(0.046, 0.046, 0.08);
  chargingHandle.add(cyl(0.005, 0.005, 0.03, STEEL, { x: -0.006, axis: "x", seg: 10 }));
  chargingHandle.add(new THREE.Mesh(new THREE.SphereGeometry(0.0095, 14, 10), STEEL).translateX(0.012));
  g.add(chargingHandle);

  // 총열 — 뿌리에 방열 핀, 끝에 보정기.
  g.add(cyl(0.0135, 0.0145, 0.26, BLUED, { y, z: -0.33, seg: 16 }));
  for (let i = 0; i < 13; i++) g.add(cyl(0.0255, 0.0255, 0.0045, METAL, { y, z: -0.222 - i * 0.0105, seg: 22 }));
  g.add(cyl(0.021, 0.0225, 0.062, BLUED, { y, z: -0.468, seg: 18 }));
  for (let i = 0; i < 4; i++) g.add(box(0.03, 0.0052, 0.0052, DARK, 0, y + 0.0196, -0.448 - i * 0.0126)); // 보정기 위 틈
  g.add(cyl(0.0125, 0.0125, 0.064, RUBBER, { y, z: -0.468, seg: 14 }));

  // 드럼 탄창 — 재장전 때 통째로 바뀐다.
  const mag = new THREE.Group();
  mag.position.set(0, -0.115, -0.02);
  mag.add(cyl(0.082, 0.082, 0.052, BLUED, { axis: "x", seg: 40 }));
  for (const side of [-1, 1]) {
    mag.add(ring(0.082, 0.0035, METAL, { x: side * 0.024, axis: "x", seg: 40 }));
    mag.add(cyl(0.064, 0.064, 0.056, METAL, { axis: "x", seg: 36 }));
    mag.add(ring(0.048, 0.0024, DARK, { x: side * 0.028, axis: "x", seg: 32 }));
    mag.add(ring(0.03, 0.0024, DARK, { x: side * 0.028, axis: "x", seg: 28 }));
  }
  mag.add(cyl(0.013, 0.013, 0.064, BRASS, { axis: "x", seg: 16 })); // 가운데 태엽 축
  mag.add(box(0.008, 0.008, 0.034, BRASS, -0.034, 0, 0)); // 태엽 열쇠
  mag.add(box(0.03, 0.05, 0.05, BLUED, 0, 0.076, 0)); // 탄창 목
  g.add(mag);

  // 앞 손잡이 — 손가락 홈이 파인 호두나무.
  const foregrip = roundedBox(0.04, 0.115, 0.046, 0.017, walnut, 0, -0.078, -0.268);
  foregrip.rotation.x = 0.13;
  g.add(foregrip);
  for (let i = 0; i < 3; i++) g.add(box(0.042, 0.006, 0.01, WOOD_DARK, 0, -0.06 - i * 0.028, -0.292 - i * 0.004));
  g.add(cyl(0.017, 0.017, 0.05, BLUED, { y: -0.02, z: -0.268, axis: "x", seg: 12 }));

  g.add(triggerGroup(BLUED, 0, -0.05, 0.1));
  g.add(pistolGrip(walnut, 0, -0.118, 0.16, { h: 0.15, d: 0.08, tilt: 0.34, grooves: 0 }));

  // 개머리판 — 옆모습을 그려 밀어낸다.
  const stock = new THREE.Shape();
  stock.moveTo(0.14, 0.04);
  stock.lineTo(0.17, 0.04);
  stock.quadraticCurveTo(0.3, 0.012, 0.46, 0.026);
  stock.lineTo(0.47, -0.106);
  stock.quadraticCurveTo(0.33, -0.05, 0.2, -0.05);
  stock.lineTo(0.14, -0.036);
  stock.closePath();
  const stockGeo = new THREE.ExtrudeGeometry(stock, {
    depth: 0.044, curveSegments: 12, bevelEnabled: true, bevelThickness: 0.009, bevelSize: 0.008, bevelSegments: 3,
  });
  stockGeo.translate(0, 0, -0.022);
  stockGeo.rotateY(-Math.PI / 2);
  g.add(new THREE.Mesh(stockGeo, walnut));
  g.add(box(0.066, 0.146, 0.012, DARK, 0, -0.04, 0.476)); // 쇠 어깨판
  g.add(ring(0.012, 0.004, STEEL, { axis: "x", x: 0.034, y: -0.03, z: 0.3, seg: 14 })); // 멜빵 고리

  // 가늠쇠 — 몸통이 시야를 가리지 않게 높이 세운다(낮게 뒀더니 조준할 때 화면 아래 절반이 몸통이었다).
  const sight = ironSights({ frontZ: -0.44, rearZ: -0.05, y: 0.102 });
  g.add(sight.group);
  g.add(box(0.006, 0.075, 0.016, BLUED, 0, 0.062, -0.44)); // 가늠쇠 받침
  for (const side of [-1, 1]) g.add(box(0.005, 0.042, 0.012, BLUED, side * 0.011, 0.074, -0.05)); // 가늠자 받침 — 가운데는 비워 둔다

  g.add(makeHand(0, -0.105, 0.155, 0.32));
  const support = makeHand(0, -0.075, -0.268, 0.15);
  g.add(support);
  return {
    sight: sight.eye, group: g, muzzleZ: -0.5, muzzleY: y, flashColor: 0xffc060,
    reload: {
      style: "magazine", support, mag, grip: [0, -0.06, -0.09], gripRot: [1.15, 0, 0.1],
      bolt: chargingHandle, boltTravel: [0, 0, 0.05], boltHand: [0.083, 0.03, 0.082], boltHandRot: [1.23, -0.3, 1.57],
    },
  };
}

// 돌격소총보다 총열·개머리판이 길고, 위에 큰 스코프가 얹혀 있어 "저격총"이라는 걸 생김새로
// 알 수 있게 한다(문서상 스나이퍼는 조준 배율이 가장 강하다 — 0. 설계/5. 아이템/총기류/
// 0. 무기 개요.md "조준(스코프) 확정"). 실제 조준 시 화면 시야각이 좁아지는 연출은 main.js의
// updateAim이 따로 담당하고, 여기 스코프는 손에 든 총의 생김새일 뿐이다. 홈이 파인 중량
// 총열, 접이식 양각대, 볼받침, 볼트 손잡이까지 저격총의 부품을 챙겼다.
function sniperReticle() {
  // 통 안에 십자선을 둔다 — 화면이 아니라 조준경 안에 있으므로 총과 함께 움직인다.
  // 밀도트 십자선(세련되게, 사용자 요청) — 바깥은 **굵은 기둥**, 가운데로 오면 **가는 선**
  // (정밀 조준), 선 위에 일정 간격의 점(거리·바람 보정용), 정중앙은 발광 점. 예전에는 굵기가
  // 같은 십자 하나라 장난감 조준경처럼 보였다.
  const cross = new THREE.Group();
  const reticleInk = new THREE.MeshBasicMaterial({ color: 0x0b0d10 });
  for (const sgn of [-1, 1]) {
    cross.add(reticleBar(0.012, 0.0024, reticleInk, sgn * 0.017, 0, 0)); // 좌우 굵은 기둥
    cross.add(reticleBar(0.0024, 0.012, reticleInk, 0, sgn * 0.017, 0)); // 상하 굵은 기둥
  }
  cross.add(reticleBar(0.022, 0.0007, reticleInk, 0, 0, 0)); // 가는 가로선
  cross.add(reticleBar(0.0007, 0.022, reticleInk, 0, 0, 0)); // 가는 세로선
  for (const d of [-0.0088, -0.0066, -0.0044, -0.0022, 0.0022, 0.0044, 0.0066, 0.0088]) {
    cross.add(new THREE.Mesh(new THREE.CircleGeometry(0.00075, 10), reticleInk).translateX(d));
    cross.add(new THREE.Mesh(new THREE.CircleGeometry(0.00075, 10), reticleInk).translateY(d));
  }
  cross.add(glowDot(0.0009, DOT_RED, 0xff2a2a, { z: 0.0005, halo: 3 }));
  cross.position.set(0, 0.095, -0.16);
  return cross;
}

// 폭탄 런처 — 다섯 발이 그대로 드러나는 노출형 회전 약실이 얼굴이다(사용자 요청 — "좀 더 고퀄하게, 디자인 좀 바꿔줘"). 약실은
// 앞뒤 판과 축만 있고 그 사이에 폭탄이 보여, 쏠 때마다 맨 위 폭탄이 사라지고 약실이 한 칸 돈다 — 남은 탄이 눈에 보인다. 포신은
// 맨 위 칸과 일직선이고(약실 축은 그 아래다) 끝이 나팔처럼 벌어진다. 올리브 몸통에 황동, 경고 줄무늬 띠, 앞 손잡이, 뼈대형
// 개머리판. 꺾어 열고 다섯 발 묶음을 넣는다(한 번에 5발). 기본 총과 공허 스킨이 같은 뼈대를 쓴다(재료만 다르다).
const BOMB_OLIVE = new THREE.MeshStandardMaterial({ color: 0x4f5a36, roughness: 0.5, metalness: 0.32 });
const BOMB_OLIVE_DARK = new THREE.MeshStandardMaterial({ color: 0x303722, roughness: 0.56, metalness: 0.34 });
const BOMB_TIP = new THREE.MeshStandardMaterial({ color: 0xd8421e, roughness: 0.34, metalness: 0.35 });
let bombHazard = null;
function bombHazardMaterial() {
  if (bombHazard) return bombHazard;
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 32;
  const c = canvas.getContext("2d");
  c.fillStyle = "#f2c230";
  c.fillRect(0, 0, 256, 32);
  c.fillStyle = "#15161a";
  for (let x = -32; x < 288; x += 40) {
    c.beginPath();
    c.moveTo(x, 32);
    c.lineTo(x + 20, 32);
    c.lineTo(x + 52, 0);
    c.lineTo(x + 32, 0);
    c.closePath();
    c.fill();
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  bombHazard = new THREE.MeshStandardMaterial({ map, roughness: 0.46, metalness: 0.2 });
  return bombHazard;
}
const BOMB_RELOAD = { chamber: [0, 0.05, 0.06], shellInHand: [-0.006, -0.05, 0.04], holdRot: [0.7, 0, 0.3] };
const bombSight = () => new THREE.Vector3(0, 0.082, 0.1);
function bombSightPosts(g, barrel, mat) {
  barrel.add(box(0.005, 0.024, 0.006, mat, 0, 0.1, -0.31)); // 가늠쇠
  for (const side of [-1, 1]) barrel.add(box(0.0035, 0.024, 0.012, mat, side * 0.013, 0.1, -0.31)); // 가늠쇠 보호대
  g.add(roundedBox(0.034, 0.034, 0.05, 0.006, mat, 0, 0.046, 0.075)); // 가늠자 받침 — 몸통 위의 낮은 언덕
  for (const side of [-1, 1]) g.add(box(0.005, 0.024, 0.012, mat, side * 0.0165, 0.066, 0.07)); // 고리 보호대
  g.add(ring(0.0115, 0.0026, mat, { y: 0.0805, z: 0.07, seg: 18, tubeSeg: 6 })); // 들여다보는 고리
}
function bombLauncherFrame({ body, dark, metal, trim, round, nose, hazard, grip, lamp }) {
  const g = new THREE.Group();

  // 몸통 — 옆판·나사·금줄.
  g.add(roundedBox(0.072, 0.082, 0.2, 0.014, body, 0, -0.012, 0.03));
  g.add(box(0.0745, 0.04, 0.11, dark, 0, -0.028, 0.045));
  g.add(box(0.0745, 0.014, 0.17, dark, 0, 0.018, 0.03));
  g.add(box(0.0758, 0.0034, 0.16, trim, 0, 0.018, 0.03));
  g.add(box(0.0756, 0.012, 0.11, hazard, 0, -0.0485, 0.045)); // 몸통 아래의 경고 띠
  for (const side of [-1, 1]) {
    for (const [sy, sz] of [[-0.036, -0.002], [-0.036, 0.092], [-0.014, -0.002], [-0.014, 0.092]]) {
      g.add(cyl(0.0042, 0.0042, 0.0024, trim, { x: side * 0.0378, y: sy, z: sz, axis: "x", seg: 8 }));
    }
    g.add(ring(0.0098, 0.0022, trim, { axis: "x", x: side * 0.0376, y: -0.025, z: 0.045, seg: 18, tubeSeg: 6 })); // 약실 축 마개
    g.add(cyl(0.0088, 0.0088, 0.002, metal, { x: side * 0.0376, y: -0.025, z: 0.045, axis: "x", seg: 14 }));
  }
  g.add(triggerGroup(dark, 0, -0.058, 0.07));
  g.add(pistolGrip(grip, 0, -0.13, 0.145, { w: 0.055, h: 0.15, d: 0.075, tilt: 0.3 }));
  g.add(cyl(0.011, 0.011, 0.084, metal, { y: -0.03, z: -0.07, axis: "x", seg: 12 })); // 경첩

  // 뼈대형 개머리판 — 막대 둘, 볼받침, 고무 어깨판.
  for (const sy of [0.008, -0.056]) g.add(cyl(0.0078, 0.0078, 0.24, metal, { y: sy, z: 0.25, seg: 10 }));
  g.add(roundedBox(0.05, 0.02, 0.13, 0.008, body, 0, 0.022, 0.27));
  g.add(roundedBox(0.054, 0.104, 0.032, 0.01, body, 0, -0.026, 0.355));
  g.add(box(0.056, 0.012, 0.034, hazard, 0, -0.026, 0.355));
  g.add(roundedBox(0.06, 0.122, 0.016, 0.007, RUBBER, 0, -0.026, 0.378));

  const barrel = new THREE.Group();
  barrel.position.set(0, -0.03, -0.07);
  g.add(barrel);
  const yB = BOMB_RELOAD.chamber[1]; // 포신 축 — 약실 맨 위 칸과 일직선이다
  const yD = yB - 0.036; // 약실 축

  // 노출형 회전 약실 — 앞뒤 판, 축, 그 사이의 폭탄 다섯 발.
  const drum = new THREE.Group();
  drum.position.set(0, yD, -0.005);
  barrel.add(drum);
  for (const z of [0.058, -0.058]) {
    drum.add(cyl(0.059, 0.059, 0.012, body, { z, seg: 26 }));
    drum.add(ring(0.059, 0.0022, trim, { z: z * 1.1, seg: 30, tubeSeg: 6 }));
  }
  drum.add(cyl(0.017, 0.017, 0.11, metal, { seg: 12 }));
  const rounds = Array.from({ length: 5 }, (_, i) => {
    const a = Math.PI / 2 - (i / 5) * Math.PI * 2;
    const bomb = new THREE.Group();
    bomb.position.set(Math.cos(a) * 0.036, Math.sin(a) * 0.036, 0);
    bomb.add(cyl(0.0172, 0.0172, 0.104, round, { seg: 14 }));
    bomb.add(cyl(0.0178, 0.0178, 0.014, hazard, { z: -0.016, seg: 14 }));
    bomb.add(cyl(0.0178, 0.0178, 0.012, trim, { z: 0.044, seg: 14 })); // 황동 밑동
    bomb.add(cyl(0.0176, 0.0176, 0.016, nose, { z: -0.04, seg: 14 }));
    drum.add(bomb);
    return bomb;
  });

  // 포신 — 경고 띠, 숨구멍, 나팔처럼 벌어진 포구.
  barrel.add(cyl(0.039, 0.039, 0.02, metal, { y: yB, z: -0.072, seg: 20 }));
  barrel.add(cyl(0.0305, 0.0335, 0.28, body, { y: yB, z: -0.205, seg: 18 }));
  barrel.add(cyl(0.0345, 0.0345, 0.03, hazard, { y: yB, z: -0.104, seg: 20 }));
  for (const z of [-0.128, -0.292]) barrel.add(ring(0.0342, 0.0024, trim, { y: yB, z, seg: 24, tubeSeg: 6 }));
  const vents = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.0044, 0.0044, 0.003, 8), RPG_SOOT, 21);
  const o = new THREE.Object3D();
  for (let row = 0; row < 3; row++) {
    for (let i = 0; i < 7; i++) {
      const a = Math.PI / 2 + (row - 1) * 0.72;
      o.position.set(Math.cos(a) * 0.0322, yB + Math.sin(a) * 0.0322, -0.15 - i * 0.022);
      o.rotation.set(0, 0, a - Math.PI / 2);
      o.updateMatrix();
      vents.setMatrixAt(row * 7 + i, o.matrix);
    }
  }
  barrel.add(vents);
  barrel.add(lathe([
    [0.03, -0.33], [0.033, -0.342], [0.042, -0.356], [0.054, -0.372], [0.057, -0.382, true], [0.05, -0.385, true], [0.036, -0.372], [0.026, -0.36],
  ], metal, { y: yB, seg: 26 }));
  barrel.add(ring(0.0565, 0.0026, trim, { y: yB, z: -0.382, seg: 30, tubeSeg: 6 }));
  barrel.add(cyl(0.026, 0.026, 0.004, RPG_SOOT, { y: yB, z: -0.36, seg: 16 }));
  barrel.add(rail(0.2, dark, 0, yB + 0.037, -0.205, 7));
  bombSightPosts(g, barrel, metal);

  // 앞 손잡이 — 포신 밑. 꺾을 때 함께 내려간다.
  barrel.add(roundedBox(0.03, 0.022, 0.1, 0.008, dark, 0, yB - 0.04, -0.2));
  barrel.add(pistolGrip(grip, 0, yB - 0.1, -0.205, { w: 0.042, h: 0.1, d: 0.052, tilt: 0.08, grooves: 2 }));
  barrel.add(makeHand(0, -0.038, -0.205, 0.08));

  // 재장전 때 손에 들고 오는 다섯 발 묶음.
  const shell = new THREE.Group();
  shell.add(cyl(0.05, 0.05, 0.006, metal, { z: 0.052, seg: 20 }));
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const [x, sy] = [Math.cos(a) * 0.033, Math.sin(a) * 0.033];
    shell.add(cyl(0.0155, 0.0155, 0.09, round, { x, y: sy, seg: 12 }));
    shell.add(cyl(0.016, 0.016, 0.014, nose, { x, y: sy, z: -0.04, seg: 12 }));
    shell.add(cyl(0.016, 0.016, 0.012, trim, { x, y: sy, z: 0.04, seg: 12 }));
  }
  reloadProp(shell);
  g.add(shell);
  const reloadHand = reloadProp(makeHand(0, 0, 0, 0));
  g.add(reloadHand);
  g.add(makeHand(0, -0.12, 0.145, 0.3));

  // 장전 표시등 — 몸통 위 가늠자 앞. 쏠 준비가 되면 숨 쉬듯 깜빡인다.
  const lampMat = new THREE.MeshBasicMaterial({ color: lamp });
  const lampOn = new THREE.Color(lamp);
  const lampDim = lampOn.clone().multiplyScalar(0.3);
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.0058, 10, 8), lampMat);
  led.position.set(0, 0.0325, 0.012);
  g.add(led);
  g.add(ring(0.0066, 0.0016, trim, { axis: "y", y: 0.03, z: 0.012, seg: 14, tubeSeg: 6 }));

  let turned = 0;
  let time = 0;
  let next = 0;
  const refill = () => {
    for (const bomb of rounds) bomb.visible = true;
  };
  return {
    g, barrel, shell, reloadHand, refill, drum, rounds,
    fire() { // 맨 위 칸의 폭탄이 나가고 다음 칸이 올라온다 — 돌아가는 건 spin이 조금 늦게 따라간다
      rounds[next].visible = false;
      next = (next + 1) % rounds.length;
      turned += (Math.PI * 2) / rounds.length;
    },
    turnDrum(turns) { turned += turns * Math.PI * 2; }, // 레전드 스킨의 꺼내기 — 약실이 돈다(spin이 따라간다)
    spin(dt) {
      drum.rotation.z += (turned - drum.rotation.z) * Math.min(1, dt * 14);
      time += dt;
      lampMat.color.copy(lampDim).lerp(lampOn, 0.5 + Math.sin(time * 4) * 0.5);
    },
    reload: (p) => { if (p >= 0.56) refill(); }, // 묶음이 약실에 들어가는 순간(reloadAnim.js의 break)
  };
}
function bombReloadSpec(parts) {
  return {
    style: "break", barrel: parts.barrel, reloadHand: parts.reloadHand, shell: parts.shell, ...BOMB_RELOAD,
    charge: parts.reload, endCharge: parts.refill,
  };
}
function makeBombLauncher() {
  const parts = bombLauncherFrame({
    body: BOMB_OLIVE, dark: BLUED, metal: STEEL, trim: GOLD, round: BOMB_OLIVE_DARK, nose: BOMB_TIP,
    hazard: bombHazardMaterial(), grip: BOMB_OLIVE_DARK, lamp: 0xff4a24,
  });
  return {
    sight: bombSight(), group: parts.g, muzzleZ: -0.46, muzzleY: 0.02, flashScale: 1.4, recoilKick: 1.4,
    onRelease: parts.fire, animate: parts.spin, reset: parts.refill, reload: bombReloadSpec(parts),
  };
}

// 폭탄 런처의 "레트로 폭탄 런처" 스킨(희귀, 사용자 요청 — "폭탄런처는 레트로 폭탄 런처는 희긔") — 호두나무와 황동으로 짠 옛날
// 포다. 쏘면 흑색화약 연기가 뭉치고(main.js의 POWDER_SMOKE), 심지에 불이 붙은 둥근 쇠 폭탄이 날아간다. 치수와 재장전은 폭탄 런처와 같다.
function makeRetroBombLauncher() {
  const walnut = new THREE.MeshStandardMaterial({ map: walnutTexture(), roughness: 0.42, metalness: 0.02 });
  walnut.color.setRGB(1.5, 1.32, 1.14);
  const parts = bombLauncherFrame({
    body: walnut, dark: BLUED, metal: BRASS, trim: BRASS, round: BLUED, nose: BRASS,
    hazard: WOOD_DARK, grip: walnut, lamp: 0xffb04a,
  });
  // 포구의 황동 나팔 — 옛날 나팔총처럼 벌어진다.
  parts.barrel.add(cyl(0.064, 0.05, 0.05, BRASS, { y: 0.05, z: -0.385, seg: 24 }));
  return {
    sight: bombSight(), group: parts.g, muzzleZ: -0.46, muzzleY: 0.02, flashScale: 1.5, flashColor: 0xffc27a, recoilKick: 1.5,
    onRelease: parts.fire, animate: parts.spin, reset: parts.refill, reload: bombReloadSpec(parts),
  };
}

// 폭탄 런처의 "공허 폭탄 런처" 스킨 — 포구에 작은 공허가 맺혀 있고 빛 고리가 포신을 감는다. 쏘면 보랏빛 줄기가 나가고,
// 공허 수류탄과 같은 구슬이 날아가 공허 폭발로 터진다.
function makeVoidBombLauncher() {
  const parts = bombLauncherFrame({
    body: VOID_SHELL, dark: VOID_TRIM, metal: VOID_TRIM, trim: VOID_GLOW, round: VOID_SHELL, nose: VOID_GLOW,
    hazard: VOID_GLOW, grip: VOID_SHELL, lamp: 0xc98bff,
  });
  const { barrel } = parts;
  const orb = voidOrb(0.022);
  orb.group.position.set(0, 0.05, -0.368);
  barrel.add(orb.group);
  const wisps = voidWisps(barrel, 6, (out, t, seed) => {
    const a = seed + t * 5;
    const r = 0.05 + t * 0.03;
    out.set(Math.cos(a) * r, 0.05 + Math.sin(a) * r, -0.38 - t * 0.09);
  });
  const model = {
    sight: bombSight(), group: parts.g, muzzleZ: -0.46, muzzleY: 0.02, flashScale: 1.4, recoilKick: 1.4,
    animate(dt) {
      parts.spin(dt);
      orb.animate(dt);
      wisps(dt);
    },
    reload: bombReloadSpec(parts),
  };
  addShotStreaks(model, { material: VOID_BEAM, length: 0.6, radius: 0.016, life: 0.12, flashColor: 0xc98bff }, [
    { group: parts.g, muzzle: new THREE.Vector3(0, 0.02, -0.46) },
  ]);
  const shot = model.onRelease;
  model.onRelease = () => {
    shot();
    parts.fire();
  };
  const resetStreaks = model.reset;
  model.reset = () => {
    resetStreaks();
    parts.refill();
  };
  return model;
}

// 폭탄 런처의 "픽셀 런처" 스킨 — 칸으로 쌓인 도트 그림이다. 약실과 포신은 둥글게 깎이고, 폭탄도 네모난 도트 폭탄이 날아간다.
function makePixelLauncher() {
  const g = new THREE.Group();
  const size = 0.0125;
  g.add(pixelBlock(PIXEL_LAUNCHER_BODY, { size, width: 0.052, top: 0.026, rear: 0.44 }));
  const barrel = new THREE.Group();
  barrel.position.set(0, -0.03, -0.07);
  g.add(barrel);
  barrel.add(pixelBlock(PIXEL_LAUNCHER_TUBE, { size, round: true, top: 0.05 + 4 * size, rear: 0.06 }));
  bombSightPosts(g, barrel, PIXEL_BODY);
  g.add(cyl(0.01, 0.01, 0.08, PIXEL_BODY, { y: -0.03, z: -0.07, axis: "x", seg: 8 }));

  const shell = new THREE.Group();
  const navy = new THREE.MeshStandardMaterial({ color: PIXEL_COLORS.D, roughness: 0.62 });
  const yellow = new THREE.MeshStandardMaterial({ color: PIXEL_COLORS.Y, roughness: 0.62 });
  shell.add(box(0.07, 0.07, 0.056, navy, 0, 0, -0.006));
  for (const [x, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 0]]) shell.add(box(0.014, 0.014, 0.01, yellow, x * 0.02, sy * 0.02, -0.038));
  reloadProp(shell);
  g.add(shell);
  const reloadHand = reloadProp(makeHand(0, 0, 0, 0));
  g.add(reloadHand);
  g.add(makeHand(0, -0.12, 0.125, 0.3));
  barrel.add(makeHand(0, -0.038, -0.205, 0.08));
  barrel.add(pixelBlock(PIXEL_LAUNCHER_GRIP, { size, width: 0.04, top: 0.022, rear: -0.17 }));
  return {
    sight: bombSight(), group: g, muzzleZ: -0.44, muzzleY: 0.02, flashScale: 1.3, flashColor: PIXEL_COLORS.Y, recoilKick: 1.4,
    reload: { style: "break", barrel, reloadHand, shell, ...BOMB_RELOAD },
  };
}

// 폭탄 런처의 "코인 런처" 스킨(레전드, 사용자 요청 — "픽셀 폭탄 런처 레전드 스킨 만들어줘") — 오락실 기계가 그대로 대포가
// 됐다. 포신 양옆과 포구를 무지개 LED가 칸으로 돌고, 옆면에는 남은 탄을 보여 주는 작은 화면과 조이스틱·버튼·동전 구멍이
// 달렸다. 포구에는 도트 폭탄이 얹혀 있어, 쏘면 날아가고 다음 발까지(0.95초) 아래부터 한 줄씩 다시 쌓인다. 꺼내면 뒤에서
// 앞으로 칸이 찍히며 켜진다(0.7초). 재장전은 전용이다(reloadAnim.js의 arcadeLoad).
const ARCADE_DRAW = 0.7;
const ARCADE_GOLD = new THREE.MeshStandardMaterial({ color: PIXEL_COLORS.T, roughness: 0.34, metalness: 0.55 });
const ARCADE_BLACK = new THREE.MeshStandardMaterial({ color: PIXEL_COLORS.K, roughness: 0.5, metalness: 0.2 });
const ARCADE_RED = new THREE.MeshStandardMaterial({ color: 0xff2f45, roughness: 0.3, metalness: 0.1 });
const ARCADE_PINK = new THREE.MeshStandardMaterial({ color: PIXEL_COLORS.A, emissive: 0x7a1a4c, roughness: 0.4 });
const ARCADE_CYAN = new THREE.MeshStandardMaterial({ color: PIXEL_COLORS.C, emissive: 0x1a6a8a, roughness: 0.4 });
const ARCADE_RAINBOW = ARCADE_HUES.map((hex) => new THREE.Color(hex));

// pixelBlock과 같지만 칸을 뒤에서 앞으로 정렬해 둔다 — mesh.count만 늘리면 뒤부터 찍혀 나온다.
function arcadeBlock(rects, { size, width, top = 0, rear = 0, round = false }) {
  const cells = (round ? pixelLathe(rects) : pixelCells(rects)).sort((a, b) => a.c - b.c);
  const mesh = new THREE.InstancedMesh(
    new THREE.BoxGeometry(round ? size : width, size * 0.97, size * 0.97),
    new THREE.MeshStandardMaterial({ roughness: 0.46, metalness: 0.12 }),
    cells.length,
  );
  const m = new THREE.Matrix4();
  const color = new THREE.Color();
  cells.forEach(({ c, r, key, span = 1 }, i) => {
    m.makeScale(span, 1, 1).setPosition(0, top - r * size, rear - c * size);
    mesh.setMatrixAt(i, m);
    mesh.setColorAt(i, color.set(PIXEL_COLORS[key]).multiplyScalar((c + r) % 2 ? 1 : 0.9));
  });
  mesh.userData.full = cells.length;
  // 화면 밖 판정을 끈다. 경계구는 처음 그릴 때 그 순간의 count로 한 번만 계산되는데, 꺼내는 연출은 0칸부터 시작해서
  // 빈 경계구가 저장되면 칸이 다 찍힌 뒤에도 늘 화면 밖으로 판정돼 몸통이 통째로 사라진다(금색 부품만 떠 있었다).
  mesh.frustumCulled = false;
  return mesh;
}
function arcadeBombMesh(cell) {
  const cells = arcadeBombCells();
  const mesh = new THREE.InstancedMesh(
    new THREE.BoxGeometry(cell * 0.97, cell * 0.97, cell * 0.97),
    new THREE.MeshStandardMaterial({ roughness: 0.4, metalness: 0.25 }),
    cells.length,
  );
  const m = new THREE.Matrix4();
  const color = new THREE.Color();
  cells.forEach(({ x, y, z, key }, i) => {
    m.makeTranslation(x * cell, y * cell, z * cell);
    mesh.setMatrixAt(i, m);
    mesh.setColorAt(i, color.set(PIXEL_COLORS[key]));
  });
  mesh.userData.full = cells.length;
  mesh.frustumCulled = false;
  return mesh;
}
// 칸으로 끊어 그리는 작은 화면 — 내용이 바뀔 때만 다시 그린다.
function arcadeScreen(w, h) {
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 48;
  const ctx = canvas.getContext("2d");
  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex }));
  let key = "";
  mesh.userData.show = (state) => {
    const next = `${state.mode}|${state.ammo}|${state.frame}|${Math.round(state.progress * 20)}`;
    if (next === key) return;
    key = next;
    drawArcadeScreen(ctx, 64, 48, state);
    tex.needsUpdate = true;
  };
  return mesh;
}

function makePixelBombLauncher() {
  const g = new THREE.Group();
  const size = 0.0125;
  const bore = 0.05; // 포신 그룹 안의 중심 높이
  const body = arcadeBlock(ARCADE_BODY, { size, width: 0.056, top: 0.026, rear: 0.44 });
  g.add(body);
  const barrel = new THREE.Group();
  barrel.position.set(0, -0.03, -0.07);
  g.add(barrel);
  const tube = arcadeBlock(ARCADE_TUBE, { size, round: true, top: bore + 4 * size, rear: 0.06 });
  barrel.add(tube);
  const sightRear = new THREE.Group(); // 꺼낼 때 칸이 찍히기 전에 조준기만 떠 있지 않게 묶어 둔다
  const sightFront = new THREE.Group();
  g.add(sightRear);
  barrel.add(sightFront);
  bombSightPosts(sightRear, sightFront, ARCADE_GOLD);
  g.add(cyl(0.01, 0.01, 0.08, ARCADE_GOLD, { y: -0.03, z: -0.07, axis: "x", seg: 8 }));
  const grip = arcadeBlock(ARCADE_GRIP, { size, width: 0.044, top: 0.022, rear: -0.17 });
  barrel.add(grip);

  // 왼쪽에 달린 휴대용 게임기 — 화면 · 조이스틱 · 버튼 둘 · 동전 구멍이 한 면에 모여 플레이어를 본다.
  const panel = new THREE.Group();
  panel.position.set(-0.074, 0.02, 0.15);
  panel.rotation.set(0, 1, -0.4);
  panel.scale.setScalar(0.68);
  panel.updateMatrix();
  g.add(panel);
  g.add(box(0.03, 0.012, 0.02, ARCADE_GOLD, -0.04, 0.012, 0.15)); // 몸통과 잇는 팔
  panel.add(box(0.014, 0.17, 0.13, ARCADE_BLACK, 0, 0, 0));
  for (const y of [-0.085, 0.085]) panel.add(box(0.017, 0.007, 0.136, ARCADE_GOLD, 0, y, 0));
  for (const z of [-0.065, 0.065]) panel.add(box(0.017, 0.176, 0.007, ARCADE_GOLD, 0, 0, z));
  const screen = arcadeScreen(0.104, 0.078);
  screen.rotation.y = -Math.PI / 2;
  screen.position.set(-0.0076, 0.03, 0);
  panel.add(screen);
  const stick = new THREE.Group();
  stick.position.set(-0.007, -0.042, -0.032);
  stick.add(cyl(0.0034, 0.0034, 0.024, ARCADE_GOLD, { x: -0.012, axis: "x", seg: 8 }));
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.0115, 14, 10), ARCADE_RED);
  knob.position.x = -0.027;
  stick.add(knob);
  panel.add(stick);
  panel.add(cyl(0.0125, 0.0125, 0.003, ARCADE_GOLD, { x: -0.0078, y: -0.042, z: -0.032, axis: "x", seg: 14 }));
  for (const [y, z, mat] of [[-0.05, 0.016, ARCADE_PINK], [-0.034, 0.04, ARCADE_CYAN]]) {
    panel.add(cyl(0.0085, 0.0085, 0.006, mat, { x: -0.0095, y, z, axis: "x", seg: 12 }));
  }
  const slotGlow = new THREE.MeshBasicMaterial({ color: 0xff3b4e });
  panel.add(box(0.002, 0.0042, 0.03, slotGlow, -0.0076, -0.072, 0)); // 동전 구멍
  const slot = new THREE.Vector3(-0.0076, -0.072, 0).applyMatrix4(panel.matrix);
  const slotOut = new THREE.Vector3(-1, 0, 0).applyEuler(panel.rotation);

  // 무지개 LED — 포신 양옆에 한 줄씩, 포구 둘레에 한 바퀴. 색은 animate가 칸으로 돌린다.
  const ledPos = [];
  for (const side of [-1, 1]) {
    for (let c = 9; c < 34; c += 2) ledPos.push([side * 0.0455, bore, 0.06 - c * size]);
  }
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    ledPos.push([Math.cos(a) * 0.05, bore + Math.sin(a) * 0.05, 0.06 - 39 * size]);
  }
  const leds = new THREE.InstancedMesh(new THREE.BoxGeometry(0.0078, 0.0078, 0.0078), new THREE.MeshBasicMaterial(), ledPos.length);
  ledPos.forEach(([x, y, z], i) => {
    leds.setMatrixAt(i, new THREE.Matrix4().makeTranslation(x, y, z));
    leds.setColorAt(i, ARCADE_RAINBOW[i % 8]);
  });
  leds.userData.full = ledPos.length;
  leds.frustumCulled = false; // arcadeBlock과 같은 이유 — 꺼낼 때 count가 0부터 시작한다
  barrel.add(leds);

  // 포구에 얹힌 폭탄과 심지 불꽃.
  const shellZ = 0.06 - 39 * size - 0.034;
  const ball = arcadeBombMesh(0.0092);
  ball.position.set(0, bore, shellZ);
  barrel.add(ball);
  const spark = new THREE.Mesh(new THREE.BoxGeometry(0.0085, 0.0085, 0.0085), new THREE.MeshBasicMaterial({ color: 0xffe26a }));
  spark.position.set(0.0092, bore + 0.0092 * 6, shellZ);
  barrel.add(spark);

  // 재장전 소품 — 뚜껑, 뚜껑 밑의 빛, 동전, 동전을 넣는 손, 떨어지는 폭탄(가장 많을 때 다섯).
  const hatchZ = -0.0325;
  const pit = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.003, 0.09), new THREE.MeshBasicMaterial({ color: 0xffffff }));
  pit.position.set(0, bore + 0.0572, hatchZ);
  pit.visible = false;
  pit.userData.reloadProp = true;
  barrel.add(pit);
  const hatch = new THREE.Group();
  hatch.position.set(0, bore + 0.0575, hatchZ + 0.048);
  hatch.add(box(0.06, 0.006, 0.094, ARCADE_GOLD, 0, 0.002, -0.047));
  for (const x of [-0.022, 0.022]) hatch.add(box(0.006, 0.0075, 0.074, ARCADE_BLACK, x, 0.002, -0.047));
  barrel.add(hatch);
  const drops = Array.from({ length: 5 }, () => {
    const drop = reloadProp(arcadeBombMesh(0.0078));
    drop.position.set(0, 0, hatchZ);
    barrel.add(drop);
    return drop;
  });
  const coin = new THREE.Group();
  coin.add(cyl(0.017, 0.017, 0.004, ARCADE_GOLD, { seg: 10, axis: "y" }));
  coin.add(box(0.0075, 0.0052, 0.0075, ARCADE_RED, 0, 0, 0));
  reloadProp(coin);
  g.add(coin);
  const reloadHand = reloadProp(makeHand(0, 0, 0, 0));
  g.add(reloadHand);
  g.add(makeHand(0, -0.12, 0.125, 0.3));
  barrel.add(makeHand(0, -0.038, -0.205, 0.08));

  // 쏠 때 포구에서 튀는 무지개 칸.
  const chips = Array.from({ length: 16 }, (_, i) => {
    const chip = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: ARCADE_HUES[i % 8] }));
    chip.visible = false;
    chip.userData.reloadProp = true;
    chip.userData.vel = new THREE.Vector3();
    chip.userData.life = 0;
    barrel.add(chip);
    return chip;
  });

  const blocks = [body, tube, grip];
  let t = 0;
  let boot = 1;
  let armed = 1; // 포구 폭탄이 쌓인 정도
  let ammo = 0;
  let lit = -1;
  let boom = 0; // "BOOM!"이 떠 있는 남은 시간
  let loading = false;
  let loadScreen = { mode: "load", progress: 0 };
  let dropCount = 5; // 이번 재장전에 떨어지는 폭탄 수 — 실제로 들어오는 발 수다
  let stickKick = 0;

  function paintLeds(step) {
    if (step === lit) return;
    lit = step;
    for (let i = 0; i < ledPos.length; i++) leds.setColorAt(i, ARCADE_RAINBOW[(i + step) % 8]);
    leds.instanceColor.needsUpdate = true;
  }
  function showAll() {
    for (const mesh of [...blocks, leds]) mesh.count = mesh.userData.full;
    panel.visible = true;
    hatch.visible = true;
    sightRear.visible = true;
    sightFront.visible = true;
  }
  // 들어오는 발 수가 달라도 같은 구간(0.26~0.685)에 고르게 놓는다. 5발이면 0.085 간격이다.
  const dropStart = (i) => {
    const gap = 0.425 / dropCount;
    return 0.26 + gap * (i + 0.5) - 0.0425;
  };
  const DROP_FALL = 0.11;
  function dropEvents(from, to, fired) {
    for (let i = 0; i < dropCount; i++) {
      const land = dropStart(i) + DROP_FALL;
      if (land > from && land <= to) fired.push(`arcadeDrop${i + 5 - dropCount}`); // 끝 음은 늘 같고, 적을수록 높은 데서 시작한다
    }
  }
  function endLoad() {
    loading = false;
    barrel.position.y = -0.03;
    hatch.rotation.x = 0;
    pit.visible = false;
    for (const drop of drops) drop.visible = false;
    armed = 1;
    ball.count = ball.userData.full;
    ball.visible = true;
    showAll();
  }
  // 재장전의 효과 — 진행률(0~1)에 맞춰 그린다(reloadAnim.js의 arcadeLoad). 뚜껑 · 떨어지는 폭탄 · LED · 화면을 맡는다.
  function load(p) {
    loading = true;
    ball.visible = ammo > 0 || p > 0.74; // 탄이 남은 채로 재장전하면 포구의 폭탄은 그대로 있다
    if (ammo <= 0 && p > 0.74) ball.count = Math.ceil(ball.userData.full * fxRamp(p, 0.74, 0.84));
    const open = smoothRamp(p, 0.17, 0.24) * (1 - smoothRamp(p, 0.68, 0.73));
    hatch.rotation.x = open * 1.9;
    pit.visible = open > 0.05;
    pit.material.color.copy(ARCADE_RAINBOW[Math.floor(t * 12) % 8]);
    let landed = 0;
    let dip = 0;
    drops.forEach((drop, i) => {
      drop.visible = false;
      if (i >= dropCount) return;
      const from = dropStart(i);
      const a = fxRamp(p, from, from + DROP_FALL);
      drop.visible = a > 0 && a < 1;
      if (a >= 1) {
        landed++;
        dip = Math.max(dip, 0.007 * (1 - fxRamp(p, from + DROP_FALL, from + DROP_FALL + 0.03))); // 떨어질 때마다 포신이 "톡" 내려앉는다
      }
      if (!drop.visible) return;
      const row = Math.floor(a * 9); // 테트리스처럼 칸으로 떨어진다
      drop.position.y = bore + 0.31 - row * 0.03;
      drop.position.x = 0;
    });
    barrel.position.y = -0.03 - dip;
    loadScreen = p < 0.17 ? { mode: "coin", progress: 0 } : p < 0.76 ? { mode: "load", progress: landed / dropCount, slots: dropCount } : { mode: "ready", progress: 1 };
    paintLeds(Math.floor(t * (p > 0.76 ? 30 : 12)));
  }

  const model = {
    sight: bombSight(), group: g, muzzleZ: -0.5, muzzleY: 0.02, flashScale: 1.4, flashColor: PIXEL_COLORS.Y, recoilKick: 1.4,
    onDraw() { boot = 0; lit = -1; },
    setAmmo(n) { ammo = n; },
    setReloadCount(n) { if (n > 0) dropCount = Math.min(5, n); },
    animate(dt) {
      t += dt;
      const frame = Math.floor(t * 8);
      stickKick = Math.max(0, stickKick - dt * 5);
      stick.rotation.z = Math.sin(t * 2.1) * 0.1 + stickKick * Math.sin(t * 44) * 0.5;
      stick.rotation.y = Math.cos(t * 1.7) * 0.1;
      for (const chip of chips) {
        const u = chip.userData;
        if (u.life <= 0) continue;
        u.life -= dt;
        chip.visible = u.life > 0;
        chip.position.addScaledVector(u.vel, dt);
        u.vel.y -= dt * 1.4;
      }
      boom = Math.max(0, boom - dt);
      const empty = ammo <= 0;
      spark.visible = armed >= 1 && !empty && !loading && boot >= 1 && Math.floor(t * 14) % 2 === 0;
      if (loading) {
        screen.userData.show({ ...loadScreen, ammo, frame });
        return; // 재장전이 뚜껑·폭탄·LED를 맡는다(이 뒤에 load가 불린다)
      }
      if (boot < 1) {
        boot = Math.min(1, boot + dt / ARCADE_DRAW);
        const k = boot;
        body.count = Math.ceil(body.userData.full * smoothRamp(k, 0, 0.55));
        tube.count = Math.ceil(tube.userData.full * smoothRamp(k, 0.2, 0.75));
        grip.count = k > 0.5 ? grip.userData.full : 0;
        leds.count = Math.ceil(leds.userData.full * smoothRamp(k, 0.5, 0.86));
        panel.visible = k > 0.35;
        hatch.visible = k > 0.5;
        sightRear.visible = k > 0.4;
        sightFront.visible = k > 0.7;
        ball.visible = k > 0.72;
        ball.count = Math.ceil(ball.userData.full * fxRamp(k, 0.72, 0.96));
        paintLeds(Math.floor(t * 30));
        screen.userData.show({ mode: "boot", ammo, frame: Math.floor(t * 16), progress: k });
        if (boot >= 1) showAll();
        return;
      }
      if (armed < 1) {
        armed = Math.min(1, armed + dt / 0.85);
        ball.count = Math.ceil(ball.userData.full * armed);
      }
      ball.visible = !empty;
      paintLeds(Math.floor(t * (empty ? 3 : 12)));
      if (boom > 0) screen.userData.show({ mode: "fire", ammo, frame: Math.floor(t * 24), progress: 0 });
      else if (empty) screen.userData.show({ mode: "coin", ammo, frame, progress: 0 });
      else screen.userData.show({ mode: "idle", ammo, frame, progress: 0 });
    },
    reload: {
      style: "arcadeLoad", reloadHand, coin, slot: slot.toArray(), slotOut: slotOut.toArray(),
      coinRot: [panel.rotation.x, panel.rotation.y, panel.rotation.z], charge: load, endCharge: endLoad, moreEvents: dropEvents,
    },
  };
  addShotStreaks(model, {
    material: new THREE.MeshBasicMaterial({ color: 0xffe26a, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending }),
    length: 0.5, radius: 0.03, life: 0.1, flashColor: PIXEL_COLORS.Y,
  }, [{ group: barrel, muzzle: new THREE.Vector3(0, bore, shellZ) }]);
  const fire = model.onRelease;
  model.onRelease = () => {
    fire();
    armed = 0;
    ball.count = 0;
    boom = 0.34;
    stickKick = 1;
    chips.forEach((chip, i) => {
      const a = (i / chips.length) * Math.PI * 2;
      const s = 0.006 + (i % 3) * 0.0035;
      chip.scale.setScalar(s);
      chip.position.set(Math.cos(a) * 0.04, bore + Math.sin(a) * 0.04, shellZ);
      chip.userData.vel.set(Math.cos(a) * 0.5, Math.sin(a) * 0.5, -1.1 - (i % 4) * 0.35);
      chip.userData.life = 0.32 + (i % 4) * 0.05;
      chip.visible = true;
    });
  };
  const resetStreaks = model.reset;
  model.reset = () => {
    resetStreaks?.();
    endLoad();
    boom = 0;
    for (const chip of chips) {
      chip.userData.life = 0;
      chip.visible = false;
    }
  };
  return model;
}

// 스나이퍼의 "드래곤 스나이퍼" 스킨(레전드, 사용자 요청 — "스나이퍼 레전드 스킨 만들어줘") — 흑철 비늘로 덮인 용이 총이
// 됐다. 총열이 목이고 총구는 턱이 움직이는 머리, 개머리판은 꼬리이며, 양옆에 날개가 접혀 있다. 비늘 사이 고리에 용암빛이
// 흐른다. 쏘면 턱이 벌어져 불을 뿜고 고리가 꺼졌다가, 다음 발까지(1.5초) 꼬리에서 머리로 다시 찬다. 눈의 밝기도 같이 찬다.
// 꺼내면 날개를 펴 한 번 치고 불을 내뿜은 뒤 턱을 "탁" 다문다(0.65초). 재장전은 전용이다(reloadAnim.js의 dragonForge).
const DRAGON_DRAW = 0.65;
const DRAGON_HIDE = new THREE.MeshStandardMaterial({ color: 0x1d1215, roughness: 0.5, metalness: 0.4 });
const DRAGON_SCALE = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.32, metalness: 0.42 });
const DRAGON_SKULL = new THREE.MeshStandardMaterial({ color: 0x4c1c18, roughness: 0.38, metalness: 0.35 });
const DRAGON_BONE = new THREE.MeshStandardMaterial({ color: 0xdcc8a0, roughness: 0.46, metalness: 0.15 });
const DRAGON_WING = new THREE.MeshStandardMaterial({
  color: 0x7a1712, emissive: 0x2a0500, roughness: 0.62, metalness: 0.1, side: THREE.DoubleSide,
});
const DRAGON_BREATH = new THREE.MeshBasicMaterial({
  color: 0xffa64a, transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending,
});

// 비늘 — 납작한 타원 하나를 고리마다 어긋나게 겹쳐 깐다. 머리 쪽으로 갈수록 붉게 달아오르고, 몇 장은 금빛이다.
function dragonScales(sleeves) {
  const total = sleeves.reduce((sum, s) => sum + s.rows * s.count, 0);
  const mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 5), DRAGON_SCALE, total);
  const o = new THREE.Object3D();
  o.rotation.order = "ZXY";
  const dark = new THREE.Color(0x2c1416);
  const hot = new THREE.Color(0x8e2412);
  const gold = new THREE.Color(0xc8912f);
  const color = new THREE.Color();
  let n = 0;
  for (const s of sleeves) {
    for (let row = 0; row < s.rows; row++) {
      const k = row / (s.rows - 1);
      const r = s.r0 + (s.r1 - s.r0) * k;
      for (let i = 0; i < s.count; i++) {
        const a = ((i + (row % 2) * 0.5) / s.count) * Math.PI * 2;
        o.position.set(Math.cos(a) * r, s.y + Math.sin(a) * r, s.from + (s.to - s.from) * k);
        o.rotation.set(-0.3, 0, a - Math.PI / 2);
        o.scale.set(0.0108 * s.size, 0.0034, 0.0172 * s.size);
        o.updateMatrix();
        mesh.setMatrixAt(n, o.matrix);
        color.copy(dark).lerp(hot, k * 0.7 + ((row * 7 + i * 3) % 5) * 0.05);
        if ((row * 5 + i * 7) % 13 === 0) color.lerp(gold, 0.75);
        mesh.setColorAt(n, color);
        n++;
      }
    }
  }
  return mesh;
}

// 등지느러미·꼬리 지느러미 — 뒤로 휜 삼각형 판. 크기는 scale로 준다.
function dragonFinGeometry() {
  const fin = new THREE.Shape();
  fin.moveTo(-0.5, 0);
  fin.quadraticCurveTo(-0.1, 0.5, 0.8, 1);
  fin.quadraticCurveTo(0.26, 0.36, 0.5, 0);
  fin.closePath();
  const geo = new THREE.ExtrudeGeometry(fin, { depth: 0.1, bevelEnabled: false, curveSegments: 8 });
  geo.translate(0, 0, -0.05);
  geo.rotateY(-Math.PI / 2); // 뒤(+Z)로 휘게
  return geo;
}

// 날개 — 어깨에서 뻗은 세 손가락뼈 사이로 막이 오목하게 처진다. 바깥쪽이 +X다.
function dragonWing() {
  const wing = new THREE.Group();
  const tips = [[0.37, 0.11], [0.28, -0.1], [0.13, -0.17]];
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.quadraticCurveTo(0.18, 0.13, tips[0][0], tips[0][1]);
  shape.quadraticCurveTo(0.23, -0.0, tips[1][0], tips[1][1]);
  shape.quadraticCurveTo(0.15, -0.06, tips[2][0], tips[2][1]);
  shape.quadraticCurveTo(0.05, -0.08, 0, -0.03);
  shape.closePath();
  wing.add(new THREE.Mesh(new THREE.ShapeGeometry(shape, 14), DRAGON_WING));
  tips.forEach(([x, y], i) => {
    const bend = new THREE.Vector3(x * 0.5, y * 0.5 + (i === 0 ? 0.075 : 0.012), 0);
    const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(), bend, new THREE.Vector3(x, y, 0));
    wing.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 14, 0.0034 - i * 0.0005, 6, false), DRAGON_BONE));
    const claw = new THREE.Mesh(new THREE.ConeGeometry(0.0045, 0.022, 6), GOLD);
    claw.position.set(x, y, 0);
    claw.rotation.z = Math.atan2(y - bend.y, x - bend.x) - Math.PI / 2;
    wing.add(claw);
  });
  return wing;
}

function makeDragonSniper() {
  const root = new THREE.Group();
  const g = new THREE.Group(); // 꺼낼 때 총 전체가 움직인다 — 재장전 자세(root)와 겹치지 않게 한 겹 안에 둔다
  root.add(g);
  const bore = -0.005;
  const lava = new THREE.MeshBasicMaterial({ color: 0xff8a24 }); // 몸에 도는 빛 — 이 모형만 쓰므로 밝기를 바꿔도 된다

  // 몸통 — 금 띠 사이로 빛이 흐르고, 양옆에 심장 보석이 박혀 있다.
  g.add(roundedBox(0.072, 0.08, 0.4, 0.016, DRAGON_HIDE, 0, 0, -0.11));
  g.add(roundedBox(0.066, 0.05, 0.2, 0.014, DRAGON_HIDE, 0, -0.034, 0.04));
  g.add(box(0.0745, 0.012, 0.3, GOLD_DARK, 0, 0.012, -0.13));
  g.add(box(0.0758, 0.0042, 0.27, lava, 0, 0.012, -0.13));
  for (const side of [-1, 1]) {
    g.add(ring(0.0135, 0.0028, GOLD, { axis: "x", x: side * 0.0375, y: -0.012, z: -0.2, seg: 18, tubeSeg: 6 }));
    const heart = new THREE.Mesh(new THREE.SphereGeometry(0.0115, 12, 10), lava);
    heart.position.set(side * 0.0345, -0.012, -0.2);
    g.add(heart);
  }

  // 목 — 총열을 비늘이 덮고, 비늘 사이 일곱 고리에 빛이 돈다.
  g.add(cyl(0.017, 0.024, 0.5, DRAGON_HIDE, { y: bore, z: -0.56, seg: 14 }));
  const rings = Array.from({ length: 7 }, (_, i) => {
    const mat = lava.clone();
    g.add(ring(0.03 - i * 0.0011, 0.0024, mat, { y: bore, z: -0.355 - i * 0.068, seg: 20, tubeSeg: 6 }));
    return mat;
  });
  g.add(dragonScales([
    { from: -0.33, to: -0.77, r0: 0.0272, r1: 0.021, y: bore, count: 10, rows: 26, size: 1 },
    { from: 0.19, to: 0.44, r0: 0.031, r1: 0.019, y: -0.012, count: 10, rows: 13, size: 1.2 },
  ]));
  const finGeo = dragonFinGeometry();
  const addFin = (size, x, y, z, rotY = 0) => {
    const fin = new THREE.Mesh(finGeo, DRAGON_BONE);
    fin.scale.setScalar(size);
    fin.position.set(x, y, z);
    fin.rotation.y = rotY;
    g.add(fin);
    return fin;
  };
  for (let i = 0; i < 9; i++) addFin(0.04 - i * 0.0024, 0, bore + 0.026 - i * 0.0007, -0.34 - i * 0.053); // 등지느러미

  // 머리 — 위턱은 머리뼈에 붙어 있고 아래턱만 돈다. 쏠 때마다 벌어진다.
  const head = new THREE.Group();
  head.position.set(0, bore + 0.004, -0.79);
  head.scale.setScalar(1.5); // 총열 끝이라 멀어서, 실제 비례로는 머리가 읽히지 않는다
  g.add(head);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.037, 14, 10), DRAGON_SKULL);
  skull.scale.set(0.95, 0.82, 1.2);
  skull.position.z = -0.016;
  head.add(skull);
  const snout = cyl(0.0145, 0.03, 0.1, DRAGON_SKULL, { y: 0.004, z: -0.086, seg: 8 });
  snout.scale.y = 0.62;
  head.add(snout);
  const faceScales = dragonScales([{ from: 0.01, to: -0.112, r0: 0.033, r1: 0.0165, y: 0.006, count: 8, rows: 9, size: 0.62 }]);
  faceScales.scale.y = 0.74; // 납작한 주둥이를 따라간다
  head.add(faceScales);
  head.add(box(0.005, 0.004, 0.092, GOLD, 0, 0.0166, -0.082)); // 콧등의 금 줄
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xffc24a });
  const eyeGlows = [-1, 1].map((side) => {
    const brow = box(0.012, 0.0065, 0.044, GOLD_DARK, side * 0.0228, 0.0305, -0.03);
    brow.rotation.set(0.22, side * 0.3, side * -0.3);
    head.add(brow);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.0066, 10, 8), eyeMat);
    eye.position.set(side * 0.0285, 0.019, -0.032);
    head.add(eye);
    // 뿔 — 뒤로 휘어 오른다.
    const horn = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(side * 0.021, 0.025, 0.002),
      new THREE.Vector3(side * 0.036, 0.042, 0.052),
      new THREE.Vector3(side * 0.03, 0.078, 0.104),
    );
    head.add(new THREE.Mesh(new THREE.TubeGeometry(horn, 14, 0.0058, 6, false), DRAGON_BONE));
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.0058, 0.024, 6), GOLD);
    tip.position.set(side * 0.03, 0.078, 0.104);
    tip.rotation.x = 1.05;
    head.add(tip);
    const nostril = new THREE.Mesh(new THREE.SphereGeometry(0.0032, 8, 6), lava);
    nostril.position.set(side * 0.0085, 0.0118, -0.124);
    head.add(nostril);
    for (let i = 0; i < 4; i++) { // 위턱 이빨
      const tooth = new THREE.Mesh(new THREE.ConeGeometry(0.0031, 0.0125 - i * 0.0008, 5), DRAGON_BONE);
      tooth.position.set(side * (0.0148 - i * 0.0014), -0.0062, -0.128 + i * 0.022);
      tooth.rotation.x = Math.PI;
      head.add(tooth);
    }
    const frill = new THREE.Mesh(finGeo, DRAGON_BONE); // 턱 뒤의 볏
    frill.scale.setScalar(0.042);
    frill.position.set(side * 0.03, -0.004, 0.01);
    frill.rotation.set(0, side * 0.5, side * -1.15);
    head.add(frill);
    const glow = fxSprite(head, 0xffb04a);
    glow.position.copy(eye.position);
    return glow;
  });
  const jaw = new THREE.Group();
  jaw.position.set(0, -0.015, -0.03);
  head.add(jaw);
  const jawBone = cyl(0.0115, 0.024, 0.094, DRAGON_SKULL, { z: -0.05, seg: 8 });
  jawBone.scale.y = 0.42;
  jaw.add(jawBone);
  jaw.add(box(0.0085, 0.0024, 0.07, lava, 0, 0.0052, -0.048)); // 혀
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const tooth = new THREE.Mesh(new THREE.ConeGeometry(0.0028, 0.0105, 5), DRAGON_BONE);
      tooth.position.set(side * (0.0112 - i * 0.0006), 0.0068, -0.086 + i * 0.022);
      jaw.add(tooth);
    }
  }
  const nostrilSmoke = [-1, 1].map((side) => {
    const puff = fxSprite(head, 0xffb27a);
    puff.userData.side = side;
    return puff;
  });
  const mouthGlow = fxSprite(head, 0xff7a24);
  mouthGlow.position.set(0, -0.006, -0.07);

  // 앞발 — 양각대 자리. 금 발톱 셋.
  for (const side of [-1, 1]) {
    const leg = cyl(0.0058, 0.0086, 0.11, DRAGON_HIDE, { x: side * 0.034, y: -0.075, z: -0.44, seg: 10 });
    leg.rotation.set(0.5, 0, side * 0.46);
    g.add(leg);
    for (let i = 0; i < 3; i++) {
      const claw = new THREE.Mesh(new THREE.ConeGeometry(0.0034, 0.022, 6), GOLD);
      claw.position.set(side * (0.056 + (i - 1) * 0.008), -0.128, -0.464 - Math.abs(i - 1) * -0.004);
      claw.rotation.set(Math.PI - 0.5, 0, (i - 1) * 0.3);
      g.add(claw);
    }
  }
  g.add(box(0.03, 0.03, 0.04, GOLD_DARK, 0, -0.03, -0.44));

  // 노리쇠 — 금 손잡이.
  const bolt = new THREE.Group();
  bolt.position.set(0, 0.02, 0.02);
  bolt.add(cyl(0.008, 0.008, 0.05, GOLD_DARK, { x: 0.05, axis: "x", seg: 12 }));
  const boltKnob = new THREE.Mesh(new THREE.SphereGeometry(0.014, 14, 12), GOLD);
  boltKnob.position.set(0.078, 0, 0);
  bolt.add(boltKnob);
  g.add(bolt);
  g.add(cyl(0.022, 0.022, 0.04, DRAGON_HIDE, { y: 0.02, z: 0.08, seg: 18 }));

  g.add(rail(0.26, GOLD_DARK, 0, 0.044, -0.14, 8));
  g.add(scopeAssembly(0.28, 0.028, { y: 0.095, z: -0.14 }));
  g.add(ring(0.0322, 0.0018, GOLD, { y: 0.095, z: -0.27, seg: 32 }));
  g.add(ring(0.0322, 0.0018, GOLD, { y: 0.095, z: -0.02, seg: 32 }));
  g.add(cyl(0.016, 0.016, 0.012, GOLD, { y: 0.142, z: -0.14, axis: "y", seg: 14 }));
  g.add(sniperReticle());

  // 탄창 — 재장전 때 불타 떨어지고 새것이 꽂힌다.
  const mag = magazine(0.05, 0.15, 0.072, DRAGON_HIDE, { ribs: 3 });
  mag.add(box(0.0525, 0.1, 0.03, lava, 0, 0, -0.012));
  mag.rotation.x = -0.1;
  mag.position.set(0, -0.13, 0.05);
  g.add(mag);
  g.add(triggerGroup(GOLD_DARK, 0, -0.05, 0.12));
  g.add(pistolGrip(DRAGON_HIDE, 0, -0.12, 0.2, { h: 0.15, tilt: 0.3 }));

  // 꼬리 — 개머리판. 끝에 금 판과 꼬리 지느러미.
  g.add(cyl(0.028, 0.018, 0.3, DRAGON_HIDE, { y: -0.012, z: 0.31, seg: 12 }));
  g.add(roundedBox(0.05, 0.03, 0.12, 0.012, DRAGON_HIDE, 0, 0.03, 0.3));
  for (const rz of [0.18, 0.445]) g.add(ring(rz < 0.3 ? 0.032 : 0.021, 0.0028, GOLD, { y: -0.012, z: rz, seg: 18, tubeSeg: 6 }));
  g.add(box(0.06, 0.1, 0.014, GOLD_DARK, 0, -0.012, 0.452));
  addFin(0.1, 0, 0.03, 0.42);
  addFin(0.08, 0, -0.056, 0.43).rotation.z = Math.PI;

  // 날개 — 접으면 몸통 옆에 붙고, 펴면 양옆으로 뻗는다.
  const wings = [-1, 1].map((side) => {
    const hinge = new THREE.Group();
    hinge.position.set(side * 0.04, 0.012, -0.27);
    const inner = dragonWing();
    hinge.add(inner);
    g.add(hinge);
    return { side, hinge, inner };
  });

  g.add(makeHand(0, -0.11, 0.2, 0.3));
  const support = makeHand(0, -0.06, -0.36, 0.08);
  g.add(support);

  const MOUTH = new THREE.Vector3(0, bore - 0.006, -1);
  const bright = new THREE.Color(0xff8a24);
  const dim = new THREE.Color(0x2a0a04);
  const WHITE = new THREE.Color(0xfff2d0);
  const FLAME_HOT = new THREE.Color(0xff9a2e);
  const FLAME_COOL = new THREE.Color(0xa81c06);

  // 불길 — 입에서 튀어나가 커지며 식는 입자. 꺼낼 때·쏠 때·포효할 때 함께 쓴다.
  const flames = Array.from({ length: 56 }, () => ({
    sprite: fxSprite(g, 0xffffff), v: new THREE.Vector3(), age: 0, life: 0, size: 0,
  }));
  function breathe(count, speed, spread, size) {
    let left = count;
    for (const f of flames) {
      if (f.life > 0) continue;
      if (left-- <= 0) break;
      f.age = 0;
      f.life = 0.2 + Math.random() * 0.24;
      f.size = size * (0.7 + Math.random() * 0.6);
      f.v.set((Math.random() - 0.5) * spread, (Math.random() - 0.4) * spread, -speed * (0.6 + Math.random() * 0.6));
      f.sprite.position.copy(MOUTH);
      f.sprite.scale.setScalar(f.size * 0.45); // 첫 프레임부터 — 안 그러면 기본 크기 1로 화면을 덮는다
      f.sprite.material.opacity = 0.6;
      f.sprite.material.color.copy(FLAME_HOT);
      f.sprite.visible = true;
    }
  }
  function moveFlames(dt) {
    for (const f of flames) {
      if (f.life <= 0) continue;
      f.age += dt;
      const k = f.age / f.life;
      if (k >= 1) {
        f.life = 0;
        f.sprite.visible = false;
        continue;
      }
      f.sprite.position.addScaledVector(f.v, dt);
      f.v.multiplyScalar(Math.max(0, 1 - dt * 2.4));
      f.sprite.scale.setScalar(f.size * (0.45 + k * 1.7));
      f.sprite.material.opacity = (1 - k) ** 1.3 * 0.6;
      f.sprite.material.color.copy(FLAME_HOT).lerp(FLAME_COOL, k);
    }
  }

  let t = 0;
  let charge = 1; // 1이면 다음 발까지 다 찼다
  let snap = 0; // 쏠 때 벌어진 턱이 다시 닫힌다
  let awaken = 1; // 꺼내는 연출(0~1)
  let forging = false;

  // 꺼낼 때 옆으로 돌려 드는 자세(0~1) — 앞을 향한 채로는 머리와 날개가 총에 가려 작게 보인다.
  function present(k) {
    g.position.set(0.02 * k, 0.15 * k, 0.2 * k);
    g.rotation.set(0.05 * k, 0.84 * k, -0.26 * k);
  }
  function pose(open, flap, jawOpen, lift) {
    for (const w of wings) {
      // 펴면 바깥·위·뒤로 뻗는다 — 옆으로 돌려 든 자세에서도 날개 면이 넓게 보인다.
      w.hinge.rotation.set(-open * 0.85 - flap, -w.side * (1.5 - open * 0.5), 0);
      w.inner.scale.set(w.side * (0.5 + open * 0.42), 0.36 + open * 0.56, 1);
    }
    jaw.rotation.x = -(0.05 + jawOpen * 0.66);
    head.rotation.x = lift;
    mouthGlow.visible = jawOpen > 0.04;
    mouthGlow.scale.setScalar(0.03 + jawOpen * 0.1);
  }
  pose(0, 0, 0, 0);
  const light = (amount) => rings.forEach((mat, i) => {
    mat.color.copy(dim).lerp(bright, fxRamp(amount * rings.length, i, i + 1));
  });

  // 재장전의 효과들 — 진행률(0~1)에 맞춰 그린다(reloadAnim.js의 dragonForge). 턱·날개도 여기서 움직인다.
  const motes = Array.from({ length: 14 }, () => fxSprite(g, 0xffb04a));
  const magFire = Array.from({ length: 4 }, () => fxSprite(g, 0xff6a24));
  const magGlow = fxSprite(g, 0xff8a24);
  const seatRing = fxRing(g, 0xffc27a, 0.9);
  const wave = fxRing(g, 0xffd08a, 0.94);
  const waveWide = fxRing(g, 0xff7a24, 0.97);
  const sparks = Array.from({ length: 16 }, (_, i) => fxSprite(g, i % 3 ? 0xff8a24 : 0xffe6a0));
  function forge(p) {
    forging = true;
    if (awaken < 1) { // 꺼내는 도중에 재장전을 시작했다 — 들고 있던 자세를 풀어 둔다
      awaken = 1;
      present(0);
    }
    const fill = fxRamp(p, 0.5, 0.8);
    const roar = fxRamp(p, 0.82, 0.92);
    const spread = smoothRamp(p, 0.02, 0.12) * (0.62 + 0.38 * smoothRamp(p, 0.8, 0.825)) * (1 - smoothRamp(p, 0.9, 0.985));
    const beat = roar > 0 && roar < 1 ? Math.sin(roar * Math.PI * 2) * 0.24 : Math.sin(p * 44) * 0.02 * fill;
    const jawOpen = p < 0.5
      ? smoothRamp(p, 0.06, 0.14) * (0.6 - 0.45 * smoothRamp(p, 0.3, 0.42))
      : (0.15 + 0.65 * smoothRamp(p, 0.5, 0.6) + 0.2 * smoothRamp(p, 0.8, 0.825)) * (1 - smoothRamp(p, 0.9, 0.97));
    const lift = fill * 0.16 * (1 - smoothRamp(p, 0.8, 0.83)) - Math.sin(roar * Math.PI) * 0.14;
    pose(spread, beat, jawOpen, lift);

    // 고리 — 열리면 꺼지고, 숨을 들이쉬는 동안 꼬리에서 머리로 한 칸씩 켜진다.
    const lit = p < 0.5 ? 0 : Math.min(rings.length, 1 + Math.floor((p - 0.5) / 0.044));
    const fading = 1 - fxRamp(p, 0.05, 0.13);
    rings.forEach((mat, i) => {
      const just = i === lit - 1 ? 1 - fxRamp(p, 0.5 + i * 0.044, 0.5 + (i + 1) * 0.044) : 0;
      mat.color.copy(dim).lerp(bright, Math.max(fading, i < lit ? 1 : 0)).lerp(WHITE, just);
    });
    lava.color.copy(dim).lerp(bright, Math.max(fading, fill, 0.14)).lerp(WHITE, Math.sin(roar * Math.PI) * 0.7);
    eyeMat.color.copy(dim).lerp(bright, Math.max(fading, 0.3 + fill * 0.7));

    // 다 쓴 탄창이 불타며 떨어지고, 새 탄창이 달궈져 올라와 꽂힌다.
    const burning = p > 0.135 && p < 0.295;
    magFire.forEach((fire, i) => {
      fire.visible = burning;
      if (!burning) return;
      const k = (p * 22 + i / magFire.length) % 1;
      fire.position.set(mag.position.x + (i - 1.5) * 0.012, mag.position.y + k * 0.09 - 0.02, mag.position.z);
      fire.scale.setScalar(0.05 + k * 0.05);
      fire.material.opacity = (1 - k) * 0.9;
    });
    magGlow.visible = p > 0.315 && p < 0.47;
    if (magGlow.visible) {
      magGlow.position.copy(mag.position);
      magGlow.scale.setScalar(0.13 + Math.sin(p * 90) * 0.015);
      magGlow.material.opacity = 0.75;
    }
    const seat = fxRamp(p, 0.442, 0.5);
    seatRing.visible = seat > 0 && seat < 1;
    if (seatRing.visible) {
      seatRing.position.copy(mag.position);
      seatRing.rotation.x = Math.PI / 2;
      seatRing.scale.setScalar(0.04 + seat * 0.2);
      seatRing.material.opacity = (1 - seat) * 0.85;
    }

    // 숨 — 주위의 불티가 돌며 입으로 빨려 든다.
    const inhaling = p > 0.5 && p < 0.82;
    motes.forEach((mote, i) => {
      mote.visible = inhaling;
      if (!inhaling) return;
      const k = (p * 6 + i / motes.length) % 1;
      const a = i * 2.4 + k * 5;
      const r = (1 - k) * 0.42;
      mote.position.set(MOUTH.x + Math.cos(a) * r, MOUTH.y + Math.sin(a) * r, MOUTH.z - r * 0.7);
      mote.scale.setScalar(0.018 + k * 0.03);
      mote.material.opacity = Math.min(1, k * 3);
    });

    // 포효 — 불길이 쏟아지고 고리와 불티가 터진다.
    if (p >= 0.82 && p < 0.9) breathe(3, 4.4, 1.6, 0.1);
    wave.visible = waveWide.visible = roar > 0 && roar < 1;
    if (wave.visible) {
      wave.position.copy(MOUTH);
      waveWide.position.copy(MOUTH);
      wave.scale.setScalar(0.05 + (1 - (1 - roar) ** 2) * 0.4);
      waveWide.scale.setScalar(0.04 + (1 - (1 - roar) ** 3) * 0.64);
      wave.material.opacity = (1 - roar) * 0.9;
      waveWide.material.opacity = (1 - roar) * 0.6;
    }
    sparks.forEach((spark, i) => {
      spark.visible = roar > 0 && roar < 1;
      if (!spark.visible) return;
      const a = i * 2.4;
      const reach = (1 - (1 - roar) ** 2) * (0.24 + (i % 4) * 0.06);
      spark.position.set(MOUTH.x + Math.cos(a) * reach, MOUTH.y + Math.sin(a) * reach, MOUTH.z - roar * 0.14);
      spark.scale.setScalar(0.024 * (1 - roar) + 0.004);
    });
  }
  function endForge() {
    forging = false;
    charge = 1;
    lava.color.copy(bright);
    eyeMat.color.copy(bright);
    light(1);
    pose(0, 0, 0, 0);
    for (const fx of [...motes, ...magFire, ...sparks, magGlow, seatRing, wave, waveWide]) fx.visible = false;
  }

  const model = {
    sight: new THREE.Vector3(0, 0.095, 0.015), group: root, muzzleZ: -1, muzzleY: bore, flashScale: 1.6,
    onDraw() { awaken = 0; },
    animate(dt) {
      t += dt;
      moveFlames(dt);
      charge = Math.min(1, charge + dt / 1.5);
      snap = Math.max(0, snap - dt * 3.4);
      const flick = 0.85 + Math.sin(t * 11) * 0.1 + Math.sin(t * 23) * 0.05;
      for (const glow of eyeGlows) {
        glow.visible = true;
        glow.scale.setScalar(0.03 * flick * (0.45 + charge * 0.55));
      }
      nostrilSmoke.forEach((puff, i) => {
        const k = (t * 0.45 + i * 0.5) % 1;
        puff.visible = true;
        puff.position.set(puff.userData.side * (0.0085 + k * 0.012), 0.018 + k * 0.05, -0.128 + k * 0.02);
        puff.scale.setScalar(0.008 + k * 0.03);
        puff.material.opacity = Math.sin(k * Math.PI) * 0.16;
      });
      if (forging) return; // 재장전이 턱·날개·고리를 맡는다(이 뒤에 forge가 불린다)
      if (awaken < 1) {
        awaken = Math.min(1, awaken + dt / DRAGON_DRAW);
        const a = awaken;
        present(smoothRamp(a, 0, 0.26) * (1 - smoothRamp(a, 0.74, 1)));
        if (a >= 0.42 && a < 0.7) breathe(2, 3.6, 1.1, 0.085); // 불줄기 — 입에서 끊기지 않게 프레임마다 뿜는다
        light(smoothRamp(a, 0.05, 0.42));
        eyeMat.color.copy(dim).lerp(bright, fxRamp(a, 0.08, 0.3));
        const blast = fxRamp(a, 0.42, 0.82);
        wave.visible = blast > 0 && blast < 1;
        if (wave.visible) {
          wave.position.copy(MOUTH);
          wave.scale.setScalar(0.04 + (1 - (1 - blast) ** 2) * 0.26);
          wave.material.opacity = (1 - blast) * 0.8;
        }
        pose(
          smoothRamp(a, 0.02, 0.28) * (1 - smoothRamp(a, 0.74, 1)),
          Math.sin(fxRamp(a, 0.28, 0.74) * Math.PI * 2) * 0.26,
          Math.max(snap, smoothRamp(a, 0.3, 0.46) * (1 - smoothRamp(a, 0.8, 0.88))),
          Math.sin(fxRamp(a, 0.05, 0.9) * Math.PI) * 0.2,
        );
        return;
      }
      light(charge);
      eyeMat.color.copy(dim).lerp(bright, 0.25 + charge * 0.75);
      lava.color.copy(dim).lerp(bright, 0.3 + charge * 0.7);
      pose(snap * 0.1, 0, snap, -snap * 0.08);
    },
    reload: { style: "dragonForge", support, mag, bolt, charge: forge, endCharge: endForge },
  };
  addShotStreaks(model, { material: DRAGON_BREATH, length: 1.5, radius: 0.026, life: 0.18, flashColor: 0xff7a1e }, [
    { group: g, muzzle: new THREE.Vector3(0, bore, -1) },
  ]);
  const fire = model.onRelease;
  model.onRelease = () => {
    fire();
    charge = 0;
    snap = 1;
    awaken = 1;
    present(0);
    breathe(16, 4.2, 1, 0.06);
  };
  const resetStreaks = model.reset;
  model.reset = () => {
    resetStreaks();
    endForge();
    present(0);
    awaken = 1;
    snap = 0;
    for (const f of flames) {
      f.life = 0;
      f.sprite.visible = false;
    }
  };
  return model;
}

function makeSniper() {
  const g = new THREE.Group();

  g.add(roundedBox(0.072, 0.08, 0.4, 0.016, POLY, 0, 0, -0.11)); // 몸통
  g.add(roundedBox(0.066, 0.05, 0.2, 0.014, POLY, 0, -0.034, 0.04)); // 방아쇠 뭉치

  // 홈이 파인 중량 총열 — 굵은 원기둥에 길게 홈을 둘러 "저격총용 두꺼운 총열"로 보이게 한다.
  g.add(cyl(0.016, 0.019, 0.52, STEEL, { y: -0.005, z: -0.56 }));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    g.add(box(0.005, 0.005, 0.36, BLUED, Math.cos(a) * 0.016, -0.005 + Math.sin(a) * 0.016, -0.56));
  }
  g.add(muzzleDevice(0.024, 0.08, BLUED, -0.78, 3));

  // 볼트 손잡이 — 오른쪽으로 꺾여 나온 막대 + 구슬 손잡이.
  // 재장전 때 들어 올렸다 당기는 부품이라, 총열 중심선(노리쇠 축)을 원점으로 하는 그룹에 담는다.
  const bolt = new THREE.Group();
  bolt.position.set(0, 0.02, 0.02);
  bolt.add(cyl(0.008, 0.008, 0.05, STEEL, { x: 0.05, axis: "x", seg: 14 }));
  const boltKnob = new THREE.Mesh(new THREE.SphereGeometry(0.014, 14, 12), STEEL);
  boltKnob.position.set(0.078, 0, 0);
  bolt.add(boltKnob);
  g.add(bolt);

  g.add(rail(0.26, BLUED, 0, 0.044, -0.14, 8));
  // 이미 달려 있는 망원 조준경 — 그 **뒤 렌즈(접안부) 중심**이 눈이 들여다보는 점이다.
  // 조준하면 이 점이 카메라 축에 오도록 총을 끌어올린다(update의 ADS 자세).
  g.add(scopeAssembly(0.28, 0.028, { y: 0.095, z: -0.14 }));
  const cross = sniperReticle();
  g.add(cross);
  const sight = { eye: new THREE.Vector3(0, 0.095, 0.015) };

  const mag = magazine(0.05, 0.15, 0.072, MAG_COL, { ribs: 3 });
  mag.rotation.x = -0.1;
  mag.position.set(0, -0.13, 0.05);
  g.add(mag);

  g.add(triggerGroup(BLUED, 0, -0.05, 0.12));
  g.add(pistolGrip(POLY, 0, -0.12, 0.2, { h: 0.15, tilt: 0.3 }));

  // 개머리판 — 엄지 구멍 대신 목 + 볼받침 + 어깨판으로 길게 뻗는다.
  g.add(roundedBox(0.062, 0.062, 0.24, 0.018, POLY, 0, -0.01, 0.32));
  g.add(roundedBox(0.05, 0.04, 0.12, 0.014, POLY, 0, 0.038, 0.3)); // 볼받침
  g.add(box(0.066, 0.1, 0.016, RUBBER, 0, -0.012, 0.448)); // 어깨판
  g.add(box(0.05, 0.03, 0.06, POLY, 0, -0.05, 0.42)); // 아래 받침(모노포드)

  // 접이식 양각대 — 총열 앞쪽에서 양쪽으로 벌어진 다리 두 개.
  for (const side of [-1, 1]) {
    const leg = cyl(0.006, 0.008, 0.14, BLUED, { x: side * 0.035, y: -0.085, z: -0.44, seg: 12 });
    leg.rotation.set(0.5, 0, side * 0.5);
    g.add(leg);
  }
  g.add(box(0.03, 0.03, 0.04, BLUED, 0, -0.03, -0.44)); // 양각대 받침

  g.add(cyl(0.034, 0.034, 0.07, BLUED, { y: 0.095, z: -0.32, seg: 22, open: true })); // 스코프 차양 후드
  g.add(cyl(0.016, 0.016, 0.012, STEEL, { y: 0.142, z: -0.14, axis: "y", seg: 14 })); // 터렛 뚜껑
  g.add(cyl(0.022, 0.022, 0.04, BLUED, { y: 0.02, z: 0.08, seg: 18 })); // 볼트 슈라우드
  g.add(cyl(0.012, 0.012, 0.016, BLUED, { x: 0.03, y: 0.038, z: 0.3, axis: "x", seg: 14 })); // 볼받침 조절 노브
  g.add(ring(0.013, 0.004, STEEL, { axis: "x", x: -0.034, y: -0.04, z: 0.4, seg: 14 })); // 뒤쪽 멜빵 고리
  g.add(ring(0.013, 0.004, STEEL, { axis: "x", x: -0.03, y: -0.05, z: -0.4, seg: 14 })); // 앞쪽 멜빵 고리

  g.add(makeHand(0, -0.11, 0.2, 0.3)); // 방아쇠 손
  const support = makeHand(0, -0.06, -0.36, 0.08); // 총열 받친 손 (스코프 밑, 더 멀리 뻗는다)
  g.add(support);
  return {
    sight: sight.eye, group: g, muzzleZ: -0.79,
    // 탄창을 바꾼 뒤 노리쇠를 들고 → 당기고 → 밀고 → 내린다(src/reloadAnim.js의 magazine, bolt).
    reload: {
      style: "magazine", boltStyle: "bolt", support, mag, grip: [0, -0.04, -0.08], gripRot: [1.15, 0, 0.1],
      bolt, knob: [0.078, 0, 0], boltTravel: [0, 0, 0.08], boltHandOffset: [0.03, -0.02, 0.004], boltHandRot: [1.23, -0.3, 1.57],
    },
  };
}

// 도트 그림(src/skinArt.js)을 큐브로 쌓는다 — 칸마다 큐브 하나라 수백 개지만 한 번에 그린다. 격자무늬로
// 밝기를 살짝 흔들어 통짜 덩어리가 아니라 한 칸 한 칸이 보이게 한다.
function pixelBlock(rects, { size, width, top = 0, rear = 0, round = false }) {
  const cells = round ? pixelLathe(rects) : pixelCells(rects); // round면 width 대신 줄마다 다른 폭으로 둥글게 깎인다
  const mesh = new THREE.InstancedMesh(
    new THREE.BoxGeometry(round ? size : width, size * 0.97, size * 0.97),
    new THREE.MeshStandardMaterial({ roughness: 0.62, metalness: 0.04 }),
    cells.length,
  );
  const m = new THREE.Matrix4();
  const color = new THREE.Color();
  let i = 0;
  for (const { c, r, key, span = 1 } of cells) {
    m.makeScale(span, 1, 1).setPosition(0, top - r * size, rear - c * size);
    mesh.setMatrixAt(i, m);
    mesh.setColorAt(i, color.set(PIXEL_COLORS[key]).multiplyScalar((c + r) % 2 ? 1 : 0.9));
    i++;
  }
  return mesh;
}

// 스나이퍼의 "픽셀 스나이퍼" 스킨 — 게임기 시절 도트 그림을 그대로 세운 총. 쥐는 자리·총구·조준 위치는
// 스나이퍼와 같고, 조준경 안(십자선·렌즈)도 같은 부품이라 조준 성능이 달라지지 않는다. 조준경에는 네모난
// 도트 껍데기만 씌웠다 — 가운데는 뚫려 있어 들여다보는 시야를 가리지 않는다.
function makePixelSniper() {
  const g = new THREE.Group();
  const size = 0.022;
  g.add(pixelBlock(PIXEL_SNIPER_ART, { size, width: 0.05, top: 0.05, rear: 0.45 }));

  const mag = new THREE.Group();
  mag.position.set(0, -0.137, 0.03);
  mag.add(pixelBlock(PIXEL_SNIPER_MAG, { size, width: 0.044, top: 0.055, rear: 0.055 }));
  g.add(mag);

  // 볼트 손잡이 — 재장전 때 들어 올렸다 당긴다.
  const bolt = new THREE.Group();
  bolt.position.set(0, 0.02, 0.02);
  bolt.add(box(0.05, 0.016, 0.016, PIXEL_METAL, 0.05, 0, 0));
  bolt.add(box(0.026, 0.026, 0.026, PIXEL_ACCENT, 0.078, 0, 0));
  g.add(bolt);

  // 조준경 — 원래 조준경 + 네모난 도트 껍데기 + 받침.
  g.add(scopeAssembly(0.28, 0.028, { y: 0.095, z: -0.14 }));
  const inner = 0.043, shell = 0.012, length = 0.27, scopeZ = -0.155, scopeY = 0.095;
  for (const side of [-1, 1]) {
    g.add(box(inner * 2 + shell * 2, shell, length, PIXEL_BODY, 0, scopeY + side * (inner + shell / 2), scopeZ));
    g.add(box(shell, inner * 2, length, PIXEL_BODY, side * (inner + shell / 2), scopeY, scopeZ));
  }
  for (const z of [scopeZ - length / 2 - 0.009, scopeZ + length / 2 + 0.009]) {
    for (const side of [-1, 1]) {
      g.add(box(inner * 2 + shell * 2, shell, 0.018, PIXEL_LIGHT, 0, scopeY + side * (inner + shell / 2), z));
      g.add(box(shell, inner * 2, 0.018, PIXEL_LIGHT, side * (inner + shell / 2), scopeY, z));
    }
  }
  g.add(sniperReticle());
  const sight = { eye: new THREE.Vector3(0, 0.095, 0.015) };

  g.add(makeHand(0, -0.11, 0.2, 0.3));
  const support = makeHand(0, -0.06, -0.36, 0.08);
  g.add(support);
  return {
    sight: sight.eye, group: g, muzzleZ: -0.91, flashColor: 0xff4fa3,
    reload: {
      style: "magazine", boltStyle: "bolt", support, mag, grip: [0, -0.04, -0.08], gripRot: [1.15, 0, 0.1],
      bolt, knob: [0.078, 0, 0], boltTravel: [0, 0, 0.08], boltHandOffset: [0.03, -0.02, 0.004], boltHandRot: [1.23, -0.3, 1.57],
    },
  };
}

// 스나이퍼의 "공허 스나이퍼" 스킨 — 각진 흑요석 몸통에 보랏빛 금이 달린다. 총구에서 세 갈래 발톱이 벌어져 검은 구슬을
// 붙들고 있고, 쏘면 보라색 줄기가 뻗는다. 조준경 안(십자선·렌즈)과 쥐는 자리, 볼트 동작은 스나이퍼와 같다.
// 스나이퍼의 "레트로 스나이퍼" 스킨 — 호두나무 통 개머리판에 푸른 쇠 총열, 황동 띠와 황동 조준경 고리를 두른 옛날 장총.
// 쥐는 자리·탄창·노리쇠·조준점은 스나이퍼 그대로라 재장전도 같다. 쏘면 흑색화약 연기가 뭉친다(main.js의 POWDER_SMOKE).
function makeRetroSniper() {
  const g = new THREE.Group();
  const walnut = new THREE.MeshStandardMaterial({ map: walnutTexture(), roughness: 0.4, metalness: 0.02 });
  walnut.color.setRGB(1.5, 1.32, 1.14);
  const leather = new THREE.MeshStandardMaterial({ color: 0x5a3820, roughness: 0.74, metalness: 0.02 });
  const bore = 0.014;

  // 통 개머리판 — 총구 앞까지 이어진 나무 한 덩어리. 옆모습 그대로 잘라 민다.
  const profile = new THREE.Shape();
  profile.moveTo(-0.58, 0.004);
  profile.lineTo(0.06, 0.006);
  profile.quadraticCurveTo(0.1, -0.022, 0.15, -0.014); // 손목
  profile.quadraticCurveTo(0.2, 0.026, 0.24, 0.028); // 볼받침
  profile.lineTo(0.46, 0.01);
  profile.lineTo(0.482, -0.13); // 어깨
  profile.quadraticCurveTo(0.36, -0.072, 0.26, -0.072);
  profile.quadraticCurveTo(0.22, -0.074, 0.2, -0.086);
  profile.lineTo(0.12, -0.064);
  profile.lineTo(-0.54, -0.05);
  profile.quadraticCurveTo(-0.58, -0.046, -0.58, 0.004);
  const stockGeo = new THREE.ExtrudeGeometry(profile, { depth: 0.044, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.005, bevelSegments: 2, curveSegments: 12 });
  stockGeo.translate(0, 0, -0.022);
  stockGeo.rotateY(-Math.PI / 2);
  const uv = stockGeo.getAttribute("uv");
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 1.6, uv.getY(i) * 1.6);
  g.add(new THREE.Mesh(stockGeo, walnut));
  g.add(box(0.058, 0.15, 0.012, BRASS, 0, -0.058, 0.474)); // 황동 어깨판
  stockGeo.computeVertexNormals();

  g.add(roundedBox(0.066, 0.066, 0.34, 0.012, BLUED, 0, 0.034, -0.08)); // 리시버
  g.add(box(0.068, 0.006, 0.2, BRASS, 0, 0.012, -0.08)); // 황동 띠
  const barrel = cyl(0.0152, 0.0192, 0.62, BLUED, { y: bore, z: -0.56, seg: 8 });
  barrel.geometry.rotateY(Math.PI / 8);
  g.add(barrel);
  for (const rz of [-0.33, -0.52]) g.add(roundedBox(0.062, 0.078, 0.02, 0.006, BRASS, 0, -0.012, rz)); // 총열 띠
  g.add(cyl(0.0225, 0.0225, 0.034, BRASS, { y: bore, z: -0.86, seg: 8 })); // 총구 고리
  g.add(cyl(0.012, 0.012, 0.036, DARK, { y: bore, z: -0.86, seg: 12 }));
  g.add(box(0.014, 0.018, 0.022, BRASS, 0, bore + 0.03, -0.82)); // 가늠쇠

  const bolt = new THREE.Group();
  bolt.position.set(0, 0.02, 0.02);
  bolt.add(cyl(0.008, 0.008, 0.05, STEEL, { x: 0.05, axis: "x", seg: 12 }));
  const boltKnob = new THREE.Mesh(new THREE.SphereGeometry(0.0145, 14, 12), BRASS);
  boltKnob.position.set(0.078, 0, 0);
  bolt.add(boltKnob);
  g.add(bolt);

  // 조준경 — 황동 고리로 받쳤다.
  g.add(scopeAssembly(0.28, 0.028, { y: 0.095, z: -0.14 }));
  g.add(sniperReticle());
  for (const rz of [-0.2, -0.07]) {
    g.add(ring(0.0312, 0.0042, BRASS, { y: 0.095, z: rz, seg: 24 }));
    g.add(box(0.02, 0.034, 0.022, BRASS, 0, 0.06, rz));
  }
  g.add(cyl(0.034, 0.034, 0.05, BRASS, { y: 0.095, z: -0.31, seg: 22, open: true })); // 황동 차양

  const mag = magazine(0.05, 0.15, 0.072, BLUED, { ribs: 3 });
  mag.rotation.x = -0.1;
  mag.position.set(0, -0.13, 0.05);
  g.add(mag);
  g.add(triggerGroup(BRASS, 0, -0.05, 0.12));
  g.add(pistolGrip(walnut, 0, -0.12, 0.2, { h: 0.15, tilt: 0.3, grooves: 0 }));

  // 가죽 멜빵 — 앞뒤 황동 고리 사이로 늘어진다.
  for (const [ry, rz] of [[-0.058, -0.42], [-0.108, 0.42]]) g.add(ring(0.012, 0.0032, BRASS, { axis: "x", x: -0.03, y: ry, z: rz, seg: 14 }));
  const sling = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.03, -0.066, -0.42), new THREE.Vector3(-0.04, -0.13, -0.2),
    new THREE.Vector3(-0.042, -0.17, 0.06), new THREE.Vector3(-0.038, -0.16, 0.28), new THREE.Vector3(-0.03, -0.118, 0.42),
  ]);
  const slingMesh = new THREE.Mesh(new THREE.TubeGeometry(sling, 36, 0.0058, 6, false), leather);
  slingMesh.scale.x = 0.5;
  slingMesh.position.x = -0.02;
  g.add(slingMesh);

  g.add(makeHand(0, -0.11, 0.2, 0.3));
  const support = makeHand(0, -0.06, -0.36, 0.08);
  g.add(support);
  return {
    sight: new THREE.Vector3(0, 0.095, 0.015), group: g, muzzleZ: -0.88, muzzleY: bore, flashColor: 0xffc060, flashScale: 1.3,
    reload: {
      style: "magazine", boltStyle: "bolt", support, mag, grip: [0, -0.04, -0.08], gripRot: [1.15, 0, 0.1],
      bolt, knob: [0.078, 0, 0], boltTravel: [0, 0, 0.08], boltHandOffset: [0.03, -0.02, 0.004], boltHandRot: [1.23, -0.3, 1.57],
    },
  };
}

// 스나이퍼의 "에너지 스나이퍼" 스킨 — 에너지 피스톨과 한 벌인 흰 전자기 포. 레일 두 줄 사이로 코일이 줄지어 있다.
// 쏘면 코일과 뒤의 눈금이 꺼지고, 다음 발까지(1.5초) 뒤에서 앞으로 한 칸씩 다시 찬다. 쥐는 자리는 스나이퍼와 같고 재장전은 전용이다.
function makeEnergySniper() {
  const g = new THREE.Group();
  const bore = -0.005;
  g.add(roundedBox(0.072, 0.08, 0.4, 0.016, ENERGY_SHELL, 0, 0, -0.11));
  g.add(roundedBox(0.066, 0.05, 0.2, 0.014, ENERGY_DARK, 0, -0.034, 0.04));
  g.add(box(0.074, 0.012, 0.3, ENERGY_DARK, 0, 0.004, -0.13));
  g.add(box(0.0755, 0.004, 0.26, ENERGY_GLOW, 0, 0.004, -0.13));

  // 레일 — 위아래 흰 날 두 줄. 재장전 때 벌어졌다 닫히므로 따로 묶는다. 그 사이에 빛나는 심이 있고 코일이 감겨 있다.
  const railGlow = ENERGY_GLOW.clone(); // 재장전 때 달아올랐다 식는다 — 에너지 피스톨과 재질을 나누지 않는다
  const rails = [1, -1].map((side) => {
    const rail = new THREE.Group();
    rail.add(roundedBox(0.03, 0.014, 0.56, 0.005, ENERGY_SHELL, 0, bore + side * 0.03, -0.58));
    rail.add(box(0.012, 0.004, 0.5, railGlow, 0, bore + side * 0.0225, -0.58));
    for (const rz of [-0.42, -0.58, -0.74]) rail.add(box(0.034, 0.016, 0.012, ENERGY_DARK, 0, bore + side * 0.03, rz)); // 레일 마디
    g.add(rail);
    return rail;
  });
  for (const side of [-1, 1]) {
    g.add(roundedBox(0.012, 0.03, 0.03, 0.004, ENERGY_DARK, side * 0.02, bore, -0.3)); // 레일 받침
    g.add(roundedBox(0.012, 0.03, 0.03, 0.004, ENERGY_DARK, side * 0.02, bore, -0.84));
    for (const rz of [-0.42, -0.74]) g.add(cyl(0.0034, 0.0034, 0.1, ENERGY_DARK, { x: side * 0.019, y: bore, z: rz, axis: "y", seg: 8 })); // 레일이 타고 움직이는 기둥
  }
  g.add(cyl(0.006, 0.0075, 0.52, ENERGY_DARK, { y: bore, z: -0.58, seg: 10 }));
  const coreLine = new THREE.Mesh(new THREE.CylinderGeometry(0.0028, 0.0028, 0.5, 8).rotateX(Math.PI / 2), railGlow);
  coreLine.position.set(0, bore, -0.58);
  coreLine.visible = false; // 재장전 때 심이 드러나 빛난다
  coreLine.userData.reloadProp = true;
  g.add(coreLine);
  const coils = Array.from({ length: 7 }, (_, i) => {
    const mat = ENERGY_GLOW.clone();
    g.add(ring(0.0165, 0.0034, mat, { y: bore, z: -0.36 - i * 0.075, seg: 18, tubeSeg: 6 }));
    return mat;
  });
  g.add(ring(0.04, 0.0036, ENERGY_GLOW, { y: bore, z: -0.875, seg: 24, tubeSeg: 6 })); // 총구 고리
  g.add(ring(0.04, 0.0036, ENERGY_DARK, { y: bore, z: -0.86, seg: 24, tubeSeg: 6 }));

  const bolt = new THREE.Group();
  bolt.position.set(0, 0.02, 0.02);
  bolt.add(cyl(0.008, 0.008, 0.05, ENERGY_DARK, { x: 0.05, axis: "x", seg: 12 }));
  const boltKnob = new THREE.Mesh(new THREE.SphereGeometry(0.014, 14, 12), ENERGY_GLOW);
  boltKnob.position.set(0.078, 0, 0);
  bolt.add(boltKnob);
  g.add(bolt);

  g.add(rail(0.26, ENERGY_DARK, 0, 0.044, -0.14, 8));
  g.add(scopeAssembly(0.28, 0.028, { y: 0.095, z: -0.14 }));
  g.add(ring(0.0322, 0.0016, ENERGY_GLOW, { y: 0.095, z: -0.27, seg: 32 }));
  g.add(sniperReticle());

  // 에너지 셀 — 재장전 때 갈아 끼운다.
  const mag = magazine(0.05, 0.15, 0.072, ENERGY_DARK, { ribs: 3 });
  mag.add(box(0.0525, 0.1, 0.03, ENERGY_GLOW, 0, 0, -0.012));
  mag.rotation.x = -0.1;
  mag.position.set(0, -0.13, 0.05);
  g.add(mag);
  g.add(triggerGroup(ENERGY_DARK, 0, -0.05, 0.12));
  g.add(pistolGrip(ENERGY_DARK, 0, -0.12, 0.2, { h: 0.15, tilt: 0.3 }));

  // 개머리판 — 흰 껍데기 뼈대에 뒷면의 충전 눈금.
  g.add(roundedBox(0.058, 0.026, 0.38, 0.01, ENERGY_SHELL, 0, 0.026, 0.26));
  g.add(roundedBox(0.058, 0.022, 0.34, 0.009, ENERGY_SHELL, 0, -0.052, 0.29));
  g.add(box(0.064, 0.12, 0.018, ENERGY_DARK, 0, -0.014, 0.456));
  g.add(roundedBox(0.05, 0.03, 0.11, 0.012, ENERGY_DARK, 0, 0.05, 0.3));
  const bars = Array.from({ length: 5 }, (_, i) => {
    const mat = ENERGY_GLOW.clone();
    g.add(box(0.03, 0.005, 0.016, mat, 0, 0.042, 0.1 + i * 0.024 - 0.13));
    return mat;
  });

  g.add(makeHand(0, -0.11, 0.2, 0.3));
  const support = makeHand(0, -0.06, -0.36, 0.08);
  g.add(support);

  // 레일을 따라 앞으로 달리는 빛.
  const surges = [0, 1, 2].map(() => fxSprite(g, 0x9ff5ff));
  const bright = new THREE.Color(0x55efff);
  const dim = new THREE.Color(0x0d3440);
  let charge = 1; // 1이면 다 찼다
  let t = 0;
  const light = (mats, amount) => mats.forEach((mat, i) => {
    const lit = fxRamp(amount * mats.length, i, i + 1);
    mat.color.copy(dim).lerp(bright, lit);
  });

  // 재장전의 효과들 — 진행률(0~1)에 맞춰 그린다(reloadAnim.js의 energyRail).
  const MUZZLE = new THREE.Vector3(0, bore, -0.9);
  const steam = Array.from({ length: 14 }, () => fxSprite(g, 0xc8fbff));
  const bolts = [energyArc(g, 0xc8fbff), energyArc(g, 0x55efff), energyArc(g, 0xffffff)];
  const stream = Array.from({ length: 12 }, () => fxSprite(g, 0x9ff5ff));
  const cellGlow = fxSprite(g, 0x55efff);
  const halo = fxSprite(g, 0x35d8ff);
  const star = fxSprite(g, 0xffffff);
  const wave = fxRing(g, 0xc8fbff, 0.94);
  const waveWide = fxRing(g, 0x55efff, 0.97);
  const seatRing = fxRing(g, 0x9ff5ff, 0.9);
  const sparks = Array.from({ length: 16 }, (_, i) => fxSprite(g, i % 3 ? 0x55efff : 0xffffff));
  const WHITE = new THREE.Color(0xffffff);
  const _from = new THREE.Vector3();
  const _to = new THREE.Vector3();
  function railCharge(p) {
    for (const surge of surges) surge.visible = false;
    // 코일과 눈금 — 열리면 꺼지고, 셀을 꽂은 뒤 소리에 맞춰 뒤에서 앞으로 한 칸씩 켜진다.
    const lit = p < 0.5 ? 0 : Math.min(coils.length, 1 + Math.floor((p - 0.5) / 0.044));
    const fading = 1 - fxRamp(p, 0.05, 0.13);
    coils.forEach((mat, i) => {
      const just = i === lit - 1 ? 1 - fxRamp(p, 0.5 + i * 0.044, 0.5 + (i + 1) * 0.044) : 0; // 막 켜진 칸은 희게 번쩍인다
      mat.color.copy(dim).lerp(bright, Math.max(fading, i < lit ? 1 : 0)).lerp(WHITE, just);
    });
    bars.forEach((mat, i) => mat.color.copy(dim).lerp(bright, Math.max(fading, lit > (i * 7) / 5 ? 1 : 0)));

    // 레일 — 열리는 순간 하얗게 달았다가 식고, 충전하며 다시 달아오른다. 벌어진 틈으로 심이 보인다.
    const cool = 1 - fxRamp(p, 0.1, 0.34);
    const fill = fxRamp(p, 0.47, 0.8);
    const burst = fxRamp(p, 0.822, 0.93);
    const glow = p < 0.47 ? cool : fill * (1 - burst);
    railGlow.color.copy(dim).lerp(bright, Math.max(glow, p < 0.12 ? 1 : 0.12)).lerp(WHITE, glow * glow * 0.8);
    coreLine.visible = p > 0.1 && p < 0.84;

    // 증기 — 벌어진 틈 양옆으로 뿜어져 흩어진다.
    const venting = p > 0.08 && p < 0.34;
    steam.forEach((puff, i) => {
      puff.visible = venting;
      if (!venting) return;
      const k = ((p - 0.08) * 7 + i / steam.length) % 1;
      const side = i % 2 ? 1 : -1;
      puff.position.set(side * (0.03 + k * 0.2), bore + (i % 3 - 1) * 0.024 + k * 0.08, -0.36 - ((i * 37) % 11) * 0.046);
      puff.scale.setScalar(0.05 + k * 0.2);
      puff.material.opacity = Math.min(1, k * 6) * (1 - k) * 0.95 * (1 - fxRamp(p, 0.26, 0.34));
    });

    // 새 셀 — 빛을 달고 올라와 꽂히는 순간 고리가 번진다.
    cellGlow.visible = p > 0.315 && p < 0.47;
    if (cellGlow.visible) {
      cellGlow.position.copy(mag.position);
      cellGlow.scale.setScalar(0.12 + Math.sin(p * 90) * 0.012);
      cellGlow.material.opacity = 0.7;
    }
    const seat = fxRamp(p, 0.442, 0.5);
    seatRing.visible = seat > 0 && seat < 1;
    if (seatRing.visible) {
      seatRing.position.copy(mag.position);
      seatRing.rotation.x = Math.PI / 2;
      seatRing.scale.setScalar(0.04 + seat * 0.2);
      seatRing.material.opacity = (1 - seat) * 0.85;
    }

    // 번개 — 충전이 오를수록 굵고 잦아진다.
    const arcing = p > 0.5 && p < 0.822;
    bolts.forEach((arc, i) => {
      if (!arcing || (i && Math.random() > 0.3 + fill * 0.6)) {
        arc.mesh.visible = false;
        return;
      }
      const rz = -0.32 - Math.random() * Math.min(0.54, 0.1 + fill * 0.5);
      _from.set((Math.random() - 0.5) * 0.02, bore + 0.048, rz);
      _to.set((Math.random() - 0.5) * 0.02, bore - 0.048, rz - (Math.random() - 0.5) * 0.06);
      arc.draw(_from, _to, 0.02 + fill * 0.03, 0.0018 + (i === 2 ? 0.0016 : 0));
    });
    // 뒤에서 앞으로 빨려 가는 빛 — 총구에 뭉친다.
    stream.forEach((mote, i) => {
      mote.visible = arcing;
      if (!arcing) return;
      const k = (p * 7 + i / stream.length) % 1;
      const a = i * 2.4 + k * 9;
      mote.position.set(Math.cos(a) * 0.014, bore + Math.sin(a) * 0.014, -0.3 - k * 0.6);
      mote.scale.setScalar(0.016 + k * 0.028);
      mote.material.opacity = Math.min(1, k * 2);
    });
    const shown = p > 0.54 && burst < 1;
    halo.visible = star.visible = shown;
    if (shown) {
      const flick = 0.9 + Math.random() * 0.2;
      const size = burst > 0 ? (0.26 + Math.sin(burst * Math.PI) * 0.4) * (1 - burst) : (0.02 + fill * fill * 0.2) * flick;
      halo.position.copy(MUZZLE);
      star.position.copy(MUZZLE);
      halo.scale.setScalar(size);
      star.scale.setScalar(size * 0.42);
    }
    // 레일이 닫히는 충격 — 두 겹의 고리와 불티가 총구로 터진다.
    wave.visible = waveWide.visible = burst > 0 && burst < 1;
    if (wave.visible) {
      wave.position.copy(MUZZLE);
      waveWide.position.copy(MUZZLE);
      wave.scale.setScalar(0.04 + (1 - (1 - burst) ** 2) * 0.34);
      waveWide.scale.setScalar(0.03 + (1 - (1 - burst) ** 3) * 0.56);
      wave.material.opacity = (1 - burst) * 0.9;
      waveWide.material.opacity = (1 - burst) * 0.6;
    }
    sparks.forEach((spark, i) => {
      spark.visible = burst > 0 && burst < 1;
      if (!spark.visible) return;
      const a = i * 2.4;
      const reach = (1 - (1 - burst) ** 2) * (0.22 + (i % 4) * 0.05);
      spark.position.set(MUZZLE.x + Math.cos(a) * reach, MUZZLE.y + Math.sin(a) * reach, MUZZLE.z - burst * 0.1);
      spark.scale.setScalar(0.02 * (1 - burst) + 0.004);
    });
  }
  function endRailCharge() {
    charge = 1;
    coreLine.visible = false;
    railGlow.color.copy(bright);
    light(coils, 1);
    light(bars, 1);
    for (const fx of [...steam, ...stream, ...sparks, cellGlow, halo, star, wave, waveWide, seatRing]) fx.visible = false;
    for (const arc of bolts) arc.mesh.visible = false;
  }
  const model = {
    sight: new THREE.Vector3(0, 0.095, 0.015), group: g, muzzleZ: -0.88, muzzleY: bore,
    animate(dt) {
      t += dt;
      charge = Math.min(1, charge + dt / 1.5);
      light(coils, charge);
      light(bars, charge);
      surges.forEach((surge, i) => {
        surge.visible = charge >= 1;
        if (!surge.visible) return;
        const k = (t * 0.9 + i / surges.length) % 1;
        surge.position.set(0, bore + (i % 2 ? 0.0225 : -0.0225), -0.32 - k * 0.52);
        surge.scale.setScalar(0.02 + Math.sin(k * Math.PI) * 0.03);
      });
    },
    reload: { style: "energyRail", support, mag, rails, bolt, charge: railCharge, endCharge: endRailCharge },
  };
  addShotStreaks(model, { material: ENERGY_BOLT, length: 1.3, radius: 0.016, life: 0.15, flashColor: 0x55efff }, [
    { group: g, muzzle: new THREE.Vector3(0, bore, -0.88) },
  ]);
  const fire = model.onRelease;
  model.onRelease = () => {
    fire();
    charge = 0;
  };
  return model;
}

function makeVoidSniper() {
  const g = new THREE.Group();
  const bore = -0.005;
  g.add(roundedBox(0.072, 0.08, 0.4, 0.016, VOID_SHELL, 0, 0, -0.11));
  g.add(roundedBox(0.066, 0.05, 0.2, 0.014, VOID_TRIM, 0, -0.034, 0.04));
  g.add(box(0.074, 0.003, 0.34, VOID_GLOW, 0, 0.014, -0.11)); // 몸통을 가르는 빛줄기

  // 팔각 총열 — 면을 따라 빛이 흐른다.
  const barrel = cyl(0.0165, 0.0195, 0.42, VOID_SHELL, { y: bore, z: -0.51, seg: 8 });
  barrel.geometry.rotateY(Math.PI / 8);
  g.add(barrel);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    g.add(box(0.0024, 0.0024, 0.32, VOID_GLOW, Math.cos(a) * 0.0185, bore + Math.sin(a) * 0.0185, -0.52));
  }
  for (const rz of [-0.36, -0.5, -0.64]) g.add(cyl(0.0235, 0.0235, 0.014, VOID_TRIM, { y: bore, z: rz, seg: 8 }));
  g.add(lathe([[0.02, -0.74], [0.028, -0.73], [0.03, -0.71], [0.021, -0.69]], VOID_TRIM, { y: bore, seg: 8 }));

  // 세 갈래 발톱과 구슬.
  const dark = new THREE.Color(0x2e2547);
  const lit = new THREE.Color(0xd6a4ff);
  for (const deg of [90, 210, 330]) {
    const a = (deg * Math.PI) / 180;
    const at = (r, z) => new THREE.Vector3(Math.cos(a) * r, bore + Math.sin(a) * r, z);
    const curve = new THREE.CatmullRomCurve3([at(0.024, -0.72), at(0.05, -0.76), at(0.06, -0.82), at(0.046, -0.88), at(0.022, -0.92)]);
    const geo = taperedSweep(curve, (t) => 0.0078 * (1 - t) + 0.001, (t, c) => c.copy(dark).lerp(lit, t * t), 22, 6);
    g.add(new THREE.Mesh(geo, VOID_CLAW));
  }
  const orb = voidOrb(0.027);
  orb.group.position.set(0, bore, -0.82);
  g.add(orb.group);

  // 볼트 — 재장전 때 들어 올렸다 당긴다.
  const bolt = new THREE.Group();
  bolt.position.set(0, 0.02, 0.02);
  bolt.add(cyl(0.008, 0.008, 0.05, VOID_TRIM, { x: 0.05, axis: "x", seg: 8 }));
  const boltKnob = new THREE.Mesh(new THREE.SphereGeometry(0.014, 14, 12), VOID_GLOW);
  boltKnob.position.set(0.078, 0, 0);
  bolt.add(boltKnob);
  g.add(bolt);

  g.add(rail(0.26, VOID_TRIM, 0, 0.044, -0.14, 8));
  g.add(scopeAssembly(0.28, 0.028, { y: 0.095, z: -0.14 }));
  g.add(ring(0.0322, 0.0016, VOID_GLOW, { y: 0.095, z: -0.27, seg: 32 })); // 대물렌즈 쪽만 — 눈앞에 두면 조준할 때 커다란 고리로 보인다
  g.add(sniperReticle());
  const sight = { eye: new THREE.Vector3(0, 0.095, 0.015) };

  const mag = magazine(0.05, 0.15, 0.072, VOID_TRIM, { ribs: 3 });
  mag.rotation.x = -0.1;
  mag.position.set(0, -0.13, 0.05);
  g.add(mag);

  g.add(triggerGroup(VOID_TRIM, 0, -0.05, 0.12));
  g.add(pistolGrip(VOID_SHELL, 0, -0.12, 0.2, { h: 0.15, tilt: 0.3 }));

  // 개머리판 — 속이 뚫린 뼈대.
  g.add(roundedBox(0.06, 0.03, 0.26, 0.01, VOID_SHELL, 0, 0.026, 0.32));
  g.add(roundedBox(0.06, 0.026, 0.24, 0.01, VOID_SHELL, 0, -0.052, 0.34));
  g.add(box(0.066, 0.12, 0.018, VOID_TRIM, 0, -0.014, 0.456));
  g.add(box(0.012, 0.012, 0.2, VOID_GLOW, 0, -0.014, 0.34));
  g.add(roundedBox(0.05, 0.03, 0.11, 0.012, VOID_TRIM, 0, 0.05, 0.3)); // 볼받침

  g.add(makeHand(0, -0.11, 0.2, 0.3));
  const support = makeHand(0, -0.06, -0.36, 0.08);
  g.add(support);
  const wisps = voidWisps(g, 5, (out, t, seed) => {
    out.set(Math.sin(seed + t * 4) * 0.03, bore + Math.cos(seed + t * 3) * 0.03 + t * 0.03, -0.82 + Math.sin(seed) * 0.05);
  });
  const model = {
    sight: sight.eye, group: g, muzzleZ: -0.93, muzzleY: bore,
    animate: (dt) => { orb.animate(dt); wisps(dt); },
    reload: {
      style: "magazine", boltStyle: "bolt", support, mag, grip: [0, -0.04, -0.08], gripRot: [1.15, 0, 0.1],
      bolt, knob: [0.078, 0, 0], boltTravel: [0, 0, 0.08], boltHandOffset: [0.03, -0.02, 0.004], boltHandRot: [1.23, -0.3, 1.57],
    },
  };
  return addShotStreaks(model, { material: VOID_BEAM, length: 1.3, radius: 0.016, life: 0.15, flashColor: 0xc98bff }, [
    { group: g, muzzle: new THREE.Vector3(0, bore, -0.93) },
  ]);
}

// "페인트를 쏘는 총"(사용자 확정) — 밀리터리 소총과 헷갈리지 않도록 통통한 초록 바디에,
// 페인트볼을 위에서 채워 넣는 노란 호퍼와 그립 뒤로 늘어진 은색 CO2 탱크로 한눈에
// 페인트볼 마커임을 알 수 있게 한다. 호퍼는 낱개 페인트볼을 중력으로 흘려보내는 구조라
// 탈부착식 탄창이 아니다 — 재장전은 호퍼 뚜껑을 젖히고 페인트볼 통(팟)을 부어 채운다
// (src/reloadAnim.js의 hopper). 호퍼 안에 들어 있는 페인트볼 알과 탱크 밸브·호스까지 넣었다.
function paintballLook() {
  return {
    body: PAINT_BODY, band: PAINT_HOPPER, barrel: BLUED, hopper: PAINT_HOPPER, trim: DARK, tank: PAINT_TANK,
    balls: [CROSS_RED, LENS, PAINT_BODY],
  };
}

function makePaintballGun(look = paintballLook()) {
  const g = new THREE.Group();

  if (!look.ownFrame) { // 레전드 스킨은 몸통·총열·호퍼 통을 직접 깎는다 — 공용 틀에서는 손·재장전 소품만 빌린다
    g.add(roundedBox(0.086, 0.1, 0.3, 0.026, look.body, 0, 0, -0.08)); // 통통한 몸통
    g.add(box(0.09, 0.02, 0.2, look.band, 0, 0.052, -0.08)); // 몸통 위 노란 띠
    g.add(cyl(0.022, 0.024, 0.3, look.barrel, { y: -0.005, z: -0.4 })); // 총열
    for (let i = 0; i < 5; i++) {
      g.add(box(0.008, 0.03, 0.01, look.trim, 0, 0.012, -0.3 - i * 0.03)); // 총열 포팅 구멍
    }
    g.add(ring(0.026, 0.006, look.body, { y: -0.005, z: -0.28, seg: 16 }));
  }

  // 호퍼 — 아래로 좁아지는 통 + 뚜껑 + 안에 보이는 페인트볼 알.
  // **왼쪽 옆에** 단다(사이드 피드). 예전엔 몸통 바로 위 가운데라 조준하면 노란 통이
  // 시야를 통째로 가렸다(시야 검사 — 중앙 광선 99%가 호퍼에 막혔다). 살짝 바깥으로 눕혀
  // 조준선에서 더 멀어지게 하고, 몸통과는 짧은 급탄 목으로 잇는다.
  const hopper = new THREE.Group();
  if (!look.ownFrame) hopper.add(cyl(0.056, 0.022, 0.14, look.hopper, { y: 0.07, axis: "y", seg: 18 }));
  // 뚜껑 — 바깥쪽 가장자리의 경첩을 원점으로 하는 그룹. 재장전 때 젖혀 열린다.
  const lid = new THREE.Group();
  lid.position.set(-0.058, 0.147, 0);
  if (!look.ownFrame) {
    lid.add(cyl(0.058, 0.058, 0.014, look.trim, { x: 0.058, y: -0.007, axis: "y", seg: 18 }));
    lid.add(cyl(0.02, 0.02, 0.02, look.body, { x: 0.058, y: 0.005, axis: "y", seg: 14 }));
  }
  hopper.add(lid);
  const ballMats = look.balls;
  const balls = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.013, 14, 12), ballMats[i % 3]);
    ball.position.set(Math.cos(a) * 0.026, 0.118, Math.sin(a) * 0.026);
    hopper.add(ball);
    balls.push(ball);
  }
  hopper.position.set(-0.1, 0.06, -0.05);
  hopper.rotation.z = 0.32; // 바깥(왼쪽)으로 눕힌다
  g.add(hopper);
  // 급탄 목 — 몸통 왼쪽 위에서 호퍼 아래로.
  if (!look.ownFrame) {
    const neck = cyl(0.016, 0.016, 0.07, look.body, { x: -0.06, y: 0.055, z: -0.05, axis: "x", seg: 12 });
    neck.rotation.y = 0.35;
    g.add(neck);
  }

  // CO2 탱크 — 몸통 + 목 + 밸브 + 호스.
  const tank = cyl(0.036, 0.036, 0.2, look.tank, { y: -0.19, z: 0.14, axis: "y", seg: 18 });
  tank.rotation.x = 0.15;
  g.add(tank);
  g.add(cyl(0.038, 0.038, 0.012, DARK, { y: -0.29, z: 0.125, axis: "y", seg: 18 }));
  g.add(cyl(0.016, 0.018, 0.04, BRASS, { y: -0.075, z: 0.158, axis: "y", seg: 14 }));
  g.add(cyl(0.008, 0.008, 0.12, BLUED, { y: -0.04, z: 0.1, seg: 12 }));

  if (!look.ownFrame) g.add(box(0.04, 0.022, 0.026, look.trim, 0, 0.052, -0.22)); // 가늠쇠 — 꺾쇠 창 아래까지만
  g.add(triggerGroup(look.trim, 0, -0.04, 0.0));
  g.add(pistolGrip(look.trim, 0, -0.1, 0.06, { tilt: 0.3 }));
  look.decorate?.(g, hopper, lid);

  g.add(makeHand(0, -0.09, 0.06, 0.3)); // 방아쇠 손
  const support = makeHand(0, -0.07, -0.26, 0.1); // 총열 받친 손 — 재장전 때 호퍼를 채운다
  g.add(support);
  // 꺾쇠 조준기 — 장난감 총이라 정밀 조준기가 아니다.
  const sight = look.sight?.({ y: 0.078, z: -0.1 }) ?? bracketSight({ y: 0.078, z: -0.1 });
  g.add(sight.group);

  // 재장전 소품 — 페인트볼이 든 반투명 통(팟) + 뚜껑.
  const pod = new THREE.Group();
  if (look.podFrame) look.podFrame(pod);
  else {
    pod.add(cyl(0.028, 0.028, 0.13, POD_SHELL, { axis: "y", seg: 16 }));
    pod.add(cyl(0.03, 0.03, 0.016, DARK, { y: -0.068, axis: "y", seg: 16 }));
    for (let i = 0; i < 4; i++) {
      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.012, 10, 8), ballMats[i % 3]);
      ball.position.set((i % 2 ? 1 : -1) * 0.008, -0.04 + i * 0.026, 0);
      pod.add(ball);
    }
  }
  reloadProp(pod);
  g.add(pod);
  // 호퍼 입구 위(모델 좌표) — 호퍼 그룹(-0.1, 0.06, -0.05, z축 0.32 기울임) 안의 (0, 0.14, 0).
  const hopperTop = new THREE.Vector3(0, 0.14, 0).applyEuler(hopper.rotation).add(hopper.position);

  const model = {
    sight: sight.eye, group: g, muzzleZ: -0.54, flashColor: look.flashColor, flashScale: look.flashScale,
    reload: {
      style: "hopper", support, lid, lidOpen: 1.9, balls, pod, above: hopperTop.toArray(),
      // 손은 전부 **왼쪽 옆에서** 들어온다(팔이 화면 가운데 쪽으로 눕는다) — 호퍼가 총 위 왼쪽에 높이
      // 있어서, 아래나 뒤에서 오게 하면 소매 끝이 카메라를 향해 화면을 덮었다(찍어 보고 바꿨다).
      lidHand: [hopperTop.x + 0.03, hopperTop.y + 0.045, hopperTop.z], lidHandRot: [0.5, -1.3, 3.14],
      podInHand: [-0.04, -0.03, 0.0], pourHandOffset: [-0.03, 0.0, 0.0], podHandRot: [0.5, -1.3, 0],
    },
  };
  look.finish?.(model, { g, hopper, lid, hopperTop }); // 레전드 스킨의 전용 연출
  return model;
}

// 페인트볼 건의 "악마 페인트볼 건" 스킨(레전드, 사용자 요청 — 뒤에 "더 세련되고 고퀄이게") — 지옥에서 벼린 쇠와 뼈로 만든 총. 몸통은 뒤가 뿔 달린 악마의 얼굴로
// 녹아 들어가고, 호퍼는 진짜 해골이다. 머리뼈 윗부분이 뚜껑이고 아래턱은 쏠 때마다 벌어진다. 총열은 등뼈 마디 사이로 용암이 비치고, 총구는 짐승의 아가리다.
// 쇠와 뼈에는 용암 금이 흐르며(demonSculpt.js) 왼쪽 옆구리의 유리관이 남은 탄을 보여 준다. 쏘는 것은 끓는 용암 알이라 맞은 자리에서 식어 굳는다. 재장전은
// 뚜껑을 열면 지옥불이 뿜어지고, 쇠 도가니를 기울여 용암을 붓고, 턱이 닫히는 충격에 총구로 불이 터진다. 쥐는 자리·재장전 시간은 페인트볼 건과 같다.
const LAVA_HOT = new THREE.MeshBasicMaterial({ color: 0xffb03a });
const LAVA_MID = new THREE.MeshBasicMaterial({ color: 0xff5a24 });
const _lavaMouth = new THREE.Vector3();

// 두 점 사이에 늘어진 사슬 — 고리를 번갈아 90도씩 돌려 잇는다. axis를 축으로 mesh를 돌리면 흔들린다.
function sagChain(from, to, sag, links, material) {
  const link = new THREE.TorusGeometry(0.0045, 0.00125, 6, 10);
  link.scale(1.5, 1, 1);
  const mesh = new THREE.InstancedMesh(link, material, links);
  mesh.frustumCulled = false;
  mesh.position.copy(from);
  const span = to.clone().sub(from);
  const at = (t, out) => out.copy(span).multiplyScalar(t).setY(span.y * t - Math.sin(t * Math.PI) * sag);
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const q = new THREE.Quaternion();
  const roll = new THREE.Quaternion();
  const m = new THREE.Matrix4();
  const unit = new THREE.Vector3(1, 1, 1);
  const X = new THREE.Vector3(1, 0, 0);
  for (let i = 0; i < links; i++) {
    at(i / (links - 1), a);
    at((i + 0.5) / (links - 1), b);
    q.setFromUnitVectors(X, b.sub(a).normalize());
    q.multiply(roll.setFromAxisAngle(X, i % 2 ? Math.PI / 2 : 0));
    mesh.setMatrixAt(i, m.compose(a, q, unit));
  }
  return { mesh, axis: span.clone().normalize() };
}

function demonSight({ y = 0, z = 0 }, gold, iron) {
  const g = new THREE.Group();
  const r = 0.03;
  const v = (a, b) => new THREE.Vector3(a, b, 0);
  g.add(ring(r, 0.0026, gold, { seg: 48, tubeSeg: 8 }));
  g.add(new THREE.Mesh(new THREE.CircleGeometry(r, 40), GLASS_SEE_THROUGH));
  // 뿔 두 개가 고리를 아래에서 감싸 오른다 — 위는 비워 둬서 조준할 때 시야를 막지 않는다.
  for (const side of [-1, 1]) g.add(demonHorn([v(side * 0.012, -0.04), v(side * 0.036, -0.03), v(side * 0.042, -0.002), v(side * 0.031, 0.031)], 0.0046));
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const tick = new THREE.Mesh(new THREE.ConeGeometry(0.0017, 0.0075, 6), DEMON_GLOW);
    tick.position.set(Math.cos(a) * (r - 0.0045), Math.sin(a) * (r - 0.0045), 0);
    tick.rotation.z = a + Math.PI / 2;
    g.add(tick);
  }
  g.add(glowDot(0.0019, DEMON_GLOW, 0xff3a1e));
  g.add(cyl(0.01, 0.015, 0.014, iron, { y: -0.037, axis: "y", seg: 14 }));
  g.position.set(0, y, z);
  return { group: g, eye: new THREE.Vector3(0, y, z + 0.04) };
}

function demonPaintLook() {
  const sculpt = demonGunSculpt();
  const heat = { uLavaTime: { value: 0 }, uLavaHeat: { value: 1 } };
  const env = studioEnv();
  const metal = { color: 0x3a2f33, metalness: 0.9, roughness: 0.38, envMap: env, envMapIntensity: 1.3 };
  const iron = lavaMaterial({ ...metal, vertexColors: true }, heat, { scale: 46, width: 0.045, lo: 0.5, hi: 0.64 });
  const bone = lavaMaterial({ color: 0xc9b083, metalness: 0, roughness: 0.56, envMap: env, envMapIntensity: 0.5, vertexColors: true }, heat, { scale: 62, width: 0.035, lo: 0.56, hi: 0.72, grain: true });
  const plain = new THREE.MeshStandardMaterial(metal);
  const gold = new THREE.MeshStandardMaterial({ color: 0xcf9d45, metalness: 1, roughness: 0.26, envMap: env, envMapIntensity: 1.6 });
  const lava = lavaFlowMaterial(heat);
  const eyes = [];
  const faceEyes = [];
  const part = (parent, geo, mat) => {
    const mesh = new THREE.Mesh(geo, mat);
    parent.add(mesh);
    return mesh;
  };
  let jaw = null;
  let fill = null;
  let chain = null;
  let chainAxis = null;
  return {
    ownFrame: true, body: plain, band: plain, barrel: plain, hopper: plain, trim: plain, tank: plain,
    balls: [LAVA_HOT, LAVA_MID, DEMON_GLOW], flashColor: 0xff5a24, flashScale: 0.75,
    sight: (at) => demonSight(at, gold, plain),
    podFrame(pod) { // 쇠 도가니 — 위가 끓는 용암이다
      pod.add(cyl(0.036, 0.026, 0.11, plain, { axis: "y", seg: 20 }));
      pod.add(ring(0.0365, 0.0036, gold, { y: 0.055, axis: "y", seg: 28, tubeSeg: 8 }));
      pod.add(ring(0.0295, 0.0026, gold, { y: -0.034, axis: "y", seg: 24, tubeSeg: 6 }));
      pod.add(cyl(0.032, 0.032, 0.004, lava, { y: 0.056, axis: "y", seg: 20 }));
    },
    decorate(g, hopper, lid) {
      part(g, sculpt.receiver, iron);
      part(g, sculpt.spine, bone);
      part(g, sculpt.maw, iron);
      g.add(cyl(0.0165, 0.0165, 0.29, lava, { y: -0.005, z: -0.37, seg: 14 })); // 등뼈 마디 사이로 비치는 용암
      for (const [r, z] of [[0.0315, -0.232], [0.029, -0.478]]) g.add(ring(r, 0.0036, gold, { y: -0.005, z, seg: 30, tubeSeg: 8 }));

      // 총구 — 입속의 용암, 위아래로 맞물린 이빨, 작은 눈과 뿔.
      const throat = new THREE.Mesh(new THREE.CircleGeometry(0.024, 20), lava);
      throat.position.set(0, -0.0085, -0.532);
      throat.rotation.y = Math.PI;
      g.add(throat);
      for (let i = -3; i <= 3; i++) {
        const x = i * 0.0072;
        const long = Math.abs(i) === 2;
        const up = new THREE.Mesh(new THREE.ConeGeometry(0.0034, long ? 0.019 : 0.011, 7), DEMON_BONE);
        up.rotation.x = Math.PI;
        up.position.set(x, 0.002 - (long ? 0.0095 : 0.0055), -0.578 + x * x * 12);
        g.add(up);
        const down = new THREE.Mesh(new THREE.ConeGeometry(0.003, long ? 0.016 : 0.009, 7), DEMON_BONE);
        down.position.set(x * 0.86, -0.0225 + (long ? 0.008 : 0.0045), -0.566 + x * x * 12);
        g.add(down);
      }
      for (const side of [-1, 1]) {
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.0046, 10, 8), DEMON_GLOW);
        eye.position.set(side * 0.024, 0.0235, -0.522);
        g.add(eye);
        eyes.push(eye);
        g.add(demonHorn([
          new THREE.Vector3(side * 0.024, 0.03, -0.492), new THREE.Vector3(side * 0.034, 0.046, -0.47),
          new THREE.Vector3(side * 0.036, 0.056, -0.44), new THREE.Vector3(side * 0.03, 0.058, -0.414),
        ], 0.0064));
      }

      // 뒷면의 얼굴 — 1인칭에서 가장 크게 보이는 곳이다.
      for (const side of [-1, 1]) {
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.0095, 14, 10), DEMON_GLOW);
        eye.position.set(side * 0.024, 0.0125, 0.0735);
        eye.scale.set(1.3, 0.42, 0.6);
        eye.rotation.z = side * 0.35;
        g.add(eye);
        faceEyes.push(eye);
        const core = new THREE.Mesh(new THREE.SphereGeometry(0.0095, 12, 8), LAVA_HOT); // 가늘게 타는 심지 — 한 가지 색이면 스티커처럼 보인다
        core.position.set(side * 0.024, 0.0125, 0.0752);
        core.scale.set(0.8, 0.14, 0.5);
        core.rotation.z = side * 0.35;
        g.add(core);
        for (const [x, len] of [[0.0185, 0.023], [0.0075, 0.014]]) {
          const fang = new THREE.Mesh(new THREE.ConeGeometry(0.0048, len, 8), DEMON_BONE);
          fang.rotation.x = Math.PI;
          fang.position.set(side * x, -0.0225 - len / 2, 0.0815);
          g.add(fang);
        }
        const low = new THREE.Mesh(new THREE.ConeGeometry(0.0042, 0.016, 8), DEMON_BONE);
        low.position.set(side * 0.0128, -0.0395 + 0.008, 0.0815);
        g.add(low);
        g.add(demonHorn([
          new THREE.Vector3(side * 0.038, 0.042, 0.03), new THREE.Vector3(side * 0.062, 0.066, 0.03),
          new THREE.Vector3(side * 0.074, 0.092, 0.05), new THREE.Vector3(side * 0.062, 0.112, 0.078),
        ], 0.0135));
        const collar = ring(0.0138, 0.0032, gold, { seg: 22, tubeSeg: 8 });
        collar.position.set(side * 0.044, 0.048, 0.03);
        collar.rotation.set(Math.PI / 2, 0, side * -0.76);
        g.add(collar);
        const stud = new THREE.Mesh(new THREE.SphereGeometry(0.0034, 10, 8), gold);
        stud.position.set(side * 0.0465, -0.018, 0.0585);
        g.add(stud);
      }
      g.add(box(0.05, 0.015, 0.002, lava, 0, -0.031, 0.0685)); // 입속

      // 왼쪽 옆구리의 유리관 — 안의 용암이 남은 탄이다.
      const gauge = new THREE.Group();
      gauge.position.set(-0.052, 0.015, -0.1);
      fill = cyl(0.0068, 0.0068, 0.124, lava, { seg: 12 });
      gauge.add(fill);
      gauge.add(cyl(0.0086, 0.0086, 0.126, new THREE.MeshStandardMaterial({
        color: 0xffc9a0, transparent: true, opacity: 0.2, roughness: 0.08, metalness: 0, envMap: env, envMapIntensity: 2.4, depthWrite: false,
      }), { seg: 16 }));
      for (const z of [-0.064, 0.064]) gauge.add(cyl(0.0102, 0.0102, 0.007, gold, { z, seg: 16 }));
      for (const z of [-0.022, 0.022]) gauge.add(ring(0.0093, 0.0014, gold, { z, seg: 18, tubeSeg: 6 }));
      g.add(gauge);

      // 옆구리에 늘어진 사슬 — 쏘면 흔들린다.
      const from = new THREE.Vector3(-0.05, -0.034, -0.02);
      const to = new THREE.Vector3(-0.03, -0.03, -0.232);
      ({ mesh: chain, axis: chainAxis } = sagChain(from, to, 0.042, 15, gold));
      g.add(chain);
      for (const p of [from, to]) {
        const eyelet = new THREE.Mesh(new THREE.SphereGeometry(0.0046, 10, 8), gold);
        eyelet.position.copy(p);
        g.add(eyelet);
      }

      // 호퍼의 목 — 몸통에서 나온 쇠 관이 해골을 받친다.
      const neck = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.044, 0.028, -0.05), new THREE.Vector3(-0.066, 0.036, -0.05),
        new THREE.Vector3(-0.09, 0.044, -0.05), new THREE.Vector3(-0.102, 0.066, -0.05),
      ]);
      g.add(new THREE.Mesh(new THREE.TubeGeometry(neck, 18, 0.0135, 10, false), plain));
      for (const t of [0.22, 0.5, 0.78]) {
        const p = neck.getPoint(t);
        const band = ring(0.015, 0.0028, gold, { seg: 18, tubeSeg: 6 });
        band.position.copy(p);
        band.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), neck.getTangent(t));
        g.add(band);
      }

      // 해골 — 얼굴이 나를 본다. 윗머리는 뚜껑이고 아래턱은 따로 움직인다.
      const yaw = 0.16;
      const skull = new THREE.Group();
      skull.position.y = DEMON_SKULL_HOME;
      skull.rotation.y = yaw;
      part(skull, sculpt.skull, bone);
      jaw = new THREE.Group();
      jaw.position.set(...DEMON_JAW_HINGE);
      part(jaw, sculpt.jaw, bone).position.set(-DEMON_JAW_HINGE[0], -DEMON_JAW_HINGE[1], -DEMON_JAW_HINGE[2]);
      skull.add(jaw);
      for (const side of [-1, 1]) {
        // 눈 — 까만 구멍 깊숙이 잉걸불 하나. 구멍을 메울 만큼 크면 만화 같은 빨간 공이 된다(찍어 보고 바꿨다).
        const socket = new THREE.Mesh(new THREE.SphereGeometry(0.0138, 14, 10), RPG_SOOT);
        socket.position.set(side * 0.0225, -0.006, 0.0375);
        skull.add(socket);
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.0034, 10, 8), LAVA_HOT);
        eye.position.set(side * 0.0225, -0.0065, 0.0515);
        skull.add(eye);
        eyes.push(eye);
        const halo = new THREE.Sprite(new THREE.SpriteMaterial({
          map: softPuffTexture(), color: 0xff4a18, transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending,
        }));
        halo.scale.setScalar(0.03);
        eye.add(halo);
      }
      const pool = new THREE.Mesh(new THREE.CircleGeometry(0.036, 24), lava); // 뚜껑을 열면 보이는 용암
      pool.position.set(0, 0.022, -0.008);
      pool.rotation.x = -Math.PI / 2;
      pool.scale.set(1, 1.2, 1);
      skull.add(pool);
      hopper.add(skull);
      const cap = new THREE.Group();
      cap.position.set(0.058, DEMON_SKULL_HOME - 0.147, 0);
      cap.rotation.y = yaw;
      part(cap, sculpt.cap, bone);
      for (const side of [-1, 1]) {
        cap.add(demonHorn([
          new THREE.Vector3(side * 0.03, 0.05, 0), new THREE.Vector3(side * 0.06, 0.07, 0.004),
          new THREE.Vector3(side * 0.07, 0.1, 0.016), new THREE.Vector3(side * 0.054, 0.124, 0.03),
        ], 0.0118));
        const collar = ring(0.0122, 0.0028, gold, { seg: 20, tubeSeg: 8 });
        collar.position.set(side * 0.036, 0.0555, 0.001);
        collar.rotation.set(Math.PI / 2, 0, side * -0.84);
        cap.add(collar);
      }
      lid.add(cap);
    },
    finish(model, { g, hopper, lid, hopperTop }) {
      const embers = voidWisps(hopper, 6, (out, t, seed) => {
        out.set(Math.sin(seed + t * 6) * 0.03, 0.15 + t * 0.1, Math.cos(seed) * 0.024);
      }, 0xff6a2a);
      const flames = Array.from({ length: 18 }, () => fxSprite(g, 0xff7a2a));
      const stream = Array.from({ length: 10 }, () => fxSprite(g, 0xffa040));
      const spit = Array.from({ length: 10 }, () => ({ sprite: fxSprite(g, 0xffb04a), vel: new THREE.Vector3(), life: 0 }));
      const snapRing = fxRing(g, 0xffa040, 0.76);
      const snapFlare = fxSprite(g, 0xffc04a);
      const MUZZLE = new THREE.Vector3(0, -0.0085, -0.588);
      const hot = new THREE.Color(0xff8a2e); // 가산 혼합이라 겹치면 밝아진다 — 처음부터 진한 주황으로 둬야 희게 타지 않는다
      const cool = new THREE.Color(0xa81208);
      const pod = model.reload.pod;
      const blazeEyes = (k) => {
        for (const eye of eyes) eye.scale.setScalar(1 + k * 0.9);
        for (const eye of faceEyes) eye.scale.set(1.3 + k * 0.5, 0.42 + k * 0.6, 0.6);
      };
      let roar = 0;
      let refill = 0;
      // 지옥불과 턱 — 재장전과 꺼내기가 같이 쓴다.
      const burn = (p) => {
        const burning = p > 0.2 && p < 0.9;
        roar = fxRamp(p, 0.2, 0.3) * (1 - fxRamp(p, 0.84, 0.9));
        flames.forEach((flame, i) => {
          flame.visible = burning;
          if (!burning) return;
          const k = (p * 5 + i / flames.length) % 1;
          flame.position.set(
            hopperTop.x + Math.sin(i * 2.4) * 0.03 * (1 + k), hopperTop.y + k * 0.24, hopperTop.z + Math.cos(i * 1.7) * 0.03 * (1 + k),
          );
          flame.scale.setScalar((0.04 + Math.sin(k * Math.PI) * 0.09) * (0.6 + roar * 0.9));
          flame.material.color.copy(hot).lerp(cool, k);
          flame.material.opacity = (1 - k) * roar * 0.5;
        });
        const snap = fxRamp(p, 0.89, 1);
        snapRing.visible = snapFlare.visible = snap > 0 && snap < 1;
        if (snapRing.visible) {
          snapRing.position.copy(MUZZLE);
          snapRing.scale.setScalar(0.03 + snap * 0.3);
          snapRing.material.opacity = (1 - snap) * 0.95;
          snapFlare.position.copy(MUZZLE);
          snapFlare.scale.setScalar(0.08 + Math.sin(snap * Math.PI) * 0.42);
        }
        blazeEyes(Math.max(roar * 0.7, snap > 0 ? 1 - snap : 0));
      };
      // 재장전 — 위에 더해 도가니에서 용암 줄기가 해골로 떨어지고 유리관이 차오른다.
      const charge = (p) => {
        burn(p);
        refill = fxRamp(p, 0.62, 0.8);
        const pouring = p > 0.63 && p < 0.8;
        _lavaMouth.set(0, 0.06, 0).applyEuler(pod.rotation).add(pod.position);
        stream.forEach((drop, i) => {
          drop.visible = pouring;
          if (!pouring) return;
          const k = (i / stream.length + p * 16) % 1;
          drop.position.lerpVectors(_lavaMouth, hopperTop, k);
          drop.position.y -= Math.sin(k * Math.PI) * 0.012;
          drop.scale.setScalar(0.03 - k * 0.012);
          drop.material.opacity = 0.9;
        });
      };
      const quiet = () => {
        for (const fx of [...flames, ...stream, snapRing, snapFlare]) fx.visible = false;
        roar = 0;
        refill = 0;
        blazeEyes(0);
      };
      const WAKE = 0.62;
      let wake = 1;
      let flare = 0;
      let bite = 1;
      let time = 0;
      let level = 1;
      let shown = 1;
      let swing = 0;
      let swingV = 0;
      const chainQ = new THREE.Quaternion();
      model.muzzleZ = -0.588;
      model.setAmmo = (n) => {
        level = Math.min(1, Math.max(0, n / WEAPONS.paintballGun.maxAmmo));
      };
      model.onRelease = () => {
        flare = 1;
        bite = 0;
        swingV += 3.4;
        spit.forEach((s) => {
          s.life = 0.2 + Math.random() * 0.18;
          s.sprite.visible = true;
          s.sprite.position.copy(MUZZLE);
          s.vel.set((Math.random() - 0.5) * 0.5, (Math.random() - 0.3) * 0.4, -0.9 - Math.random() * 1.1);
          s.sprite.scale.setScalar(0.01 + Math.random() * 0.012);
        });
      };
      model.onDraw = () => { wake = 0; };
      model.reset = () => {
        wake = 1;
        bite = 1;
        lid.rotation.z = 0;
        jaw.rotation.x = 0;
        swing = swingV = 0;
        for (const s of spit) {
          s.life = 0;
          s.sprite.visible = false;
        }
        quiet();
      };
      model.animate = (dt) => {
        embers(dt);
        time += dt;
        flare = Math.max(0, flare - dt * 3.4);
        bite = Math.min(1, bite + dt / 0.3);
        const snapJaw = Math.sin(bite * Math.PI);
        heat.uLavaTime.value = time;
        heat.uLavaHeat.value = (0.5 + 0.5 * shown) * (0.82 + Math.sin(time * 2.2) * 0.12 + Math.sin(time * 7.3) * 0.06) + flare * 1.3 + roar * 1.4;
        jaw.rotation.x = Math.max(snapJaw * 0.42, roar * 0.34);
        if (wake >= 1 && !roar) {
          lid.rotation.z = snapJaw * 0.14; // 쏠 때마다 뚜껑이 들썩인다 — 재장전 중에는 재장전이 뚜껑을 쥔다
          blazeEyes(flare);
        }
        shown += (Math.max(level, refill) - shown) * Math.min(1, dt * 7);
        fill.scale.y = Math.max(0.001, shown);
        fill.position.z = 0.062 * (1 - shown);
        swingV += (-swing * 90 - swingV * 4.2) * dt;
        swing += swingV * dt;
        chain.quaternion.copy(chainQ.setFromAxisAngle(chainAxis, swing + Math.sin(time * 1.3) * 0.05));
        for (const s of spit) {
          if (s.life <= 0) continue;
          s.life -= dt;
          s.vel.y -= 2.2 * dt;
          s.sprite.position.addScaledVector(s.vel, dt);
          s.sprite.visible = s.life > 0;
        }
        // 꺼낼 때(레전드) — 해골이 머리를 열어 불을 뿜고 "쾅" 하고 다문다.
        if (wake >= 1) return;
        wake = Math.min(1, wake + dt / WAKE);
        lid.rotation.z = 1.5 * fxRamp(wake, 0, 0.25) * (1 - fxRamp(wake, 0.55, 0.64));
        burn(0.22 + wake * 0.76);
        if (wake >= 1) model.reset();
      };
      Object.assign(model.reload, {
        charge, endCharge: quiet, pourRot: [0, 0, 2.2], pourHandRot: [0.5, -1.3, 1.2],
        events: [[0.21, "mawOpen"], [0.25, "hellBelch"], [0.42, "podGrab"], [0.61, "shellBurn"], [0.89, "mawSnap"]],
      });
    },
  };
}
function makeDemonPaintball() {
  return makePaintballGun(demonPaintLook());
}

// 소용돌이 사탕 그림 — 막대 사탕 머리에 입힌다.
function swirlTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext("2d");
  ctx.translate(64, 64);
  const colors = ["#ff4f8b", "#fff6f2", "#ffd34f", "#fff6f2", "#5fe3c0", "#fff6f2"];
  for (let i = 0; i < 60; i++) {
    ctx.fillStyle = colors[i % colors.length];
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, 64, (i / 60) * Math.PI * 8, ((i + 1.2) / 60) * Math.PI * 8);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// 페인트볼 건의 "캔디 발사기" 스킨 — 재장전(호퍼에 사탕을 붓는다)·쥐는 자리는 페인트볼 건 그대로다. 호퍼는 사탕이
// 비치는 유리병, 총열은 지팡이 사탕 줄무늬, 뚜껑 위엔 막대 사탕이 꽂혀 있다.
function candyLook() {
  return {
    body: CANDY_PINK, band: CANDY_WHITE, barrel: CANDY_WHITE, hopper: CANDY_JAR, trim: CANDY_MINT, tank: CANDY_LEMON,
    balls: [CANDY_RED, CANDY_MINT, CANDY_LEMON, CANDY_GRAPE, CANDY_PINK, CANDY_WHITE], flashColor: 0xff9ccf,
    decorate(g, hopper, lid) {
      for (let i = 0; i < 9; i++) { // 총열의 비스듬한 빨간 줄
        const stripe = ring(0.0245, 0.0035, CANDY_RED, { y: -0.005, z: -0.29 - i * 0.03, seg: 18 });
        stripe.rotation.y = 0.5;
        g.add(stripe);
      }
      g.add(cyl(0.034, 0.026, 0.03, CANDY_PINK, { y: -0.005, z: -0.555, seg: 18 })); // 총구 — 사탕 포장 끝처럼 벌어진다
      // 병 속 사탕을 더 채운다.
      const candies = [CANDY_RED, CANDY_LEMON, CANDY_GRAPE, CANDY_MINT, CANDY_PINK];
      for (let i = 0; i < 14; i++) {
        const a = i * 2.4;
        const r = 0.012 + (i % 3) * 0.009;
        const candy = new THREE.Mesh(new THREE.SphereGeometry(0.0125, 12, 10), candies[i % candies.length]);
        candy.position.set(Math.cos(a) * r, 0.03 + (i / 14) * 0.08, Math.sin(a) * r);
        hopper.add(candy);
      }
      // 막대 사탕.
      lid.add(cyl(0.0035, 0.0035, 0.055, CANDY_WHITE, { x: 0.058, y: 0.04, axis: "y", seg: 10 }));
      const swirl = new THREE.MeshStandardMaterial({ map: swirlTexture(), roughness: 0.25 });
      const pop = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.012, 28), [CANDY_PINK, swirl, swirl]);
      pop.rotation.x = Math.PI / 2;
      pop.position.set(0.058, 0.09, 0);
      lid.add(pop);
    },
  };
}

function makeCandyLauncher() {
  return makePaintballGun(candyLook());
}

// 기본 핸드건 — 슬라이드(가로 세레이션·배출구·공이), 프레임, 방아쇠울, 격자무늬 그립,
// 액세서리 레일까지 실제 자동권총의 구성을 따른다.
// 핸드건의 "사이버 핸드건" 스킨 — 치수와 손 자리는 핸드건 그대로다. 탄소 슬라이드에 네온이 흐르고, 뒷면 눈금이 쏠 때마다 줄었다
// 다시 찬다. 쏘면 네온 빛줄기가 나가고 슬라이드의 빛이 자홍으로 튀었다가 식는다.
function makeCyberHandgun() {
  const g = new THREE.Group();
  const neon = CYBER_CYAN.clone();
  const COOL = new THREE.Color(0x2ff3ff);
  const HOT = new THREE.Color(0xff2fb4);
  const slide = new THREE.Group();
  slide.add(roundedBox(0.05, 0.05, 0.25, 0.008, CYBER_SHELL, 0, 0.002, -0.06));
  slide.add(box(0.0515, 0.012, 0.21, CYBER_PLATE, 0, -0.008, -0.06));
  slide.add(box(0.053, 0.0036, 0.19, neon, 0, -0.008, -0.06));
  slide.add(box(0.024, 0.004, 0.2, CYBER_PLATE, 0, 0.0275, -0.07));
  slide.add(box(0.008, 0.0045, 0.1, neon, 0, 0.028, -0.115)); // 윗면 — 조준할 때 눈앞을 덮지 않게 앞쪽에만
  for (let i = 0; i < 4; i++) slide.add(box(0.0525, 0.022, 0.003, CYBER_PINK, 0, 0.004, 0.012 + i * 0.01)); // 뒤쪽 홈
  slide.add(box(0.038, 0.036, 0.004, CYBER_PLATE, 0, 0.002, 0.0645)); // 뒷면 판 — 눈금이 나를 본다
  const bars = Array.from({ length: 4 }, (_, i) => {
    const mat = CYBER_CYAN.clone();
    slide.add(box(0.026, 0.0052, 0.002, mat, 0, -0.011 + i * 0.0088, 0.0672));
    return mat;
  });
  g.add(slide);

  g.add(cyl(0.012, 0.0135, 0.1, CYBER_PLATE, { y: 0.004, z: -0.22, seg: 8 }));
  g.add(roundedBox(0.046, 0.046, 0.05, 0.006, CYBER_SHELL, 0, 0.004, -0.265)); // 네모난 총구 보정기
  for (const sx of [-1, 1]) g.add(box(0.0026, 0.024, 0.03, neon, sx * 0.0236, 0.004, -0.265));
  g.add(cyl(0.0105, 0.0105, 0.052, VOID_CORE, { y: 0.004, z: -0.265, seg: 12 }));
  g.add(ring(0.0125, 0.002, CYBER_CYAN, { y: 0.004, z: -0.2915, seg: 14, tubeSeg: 5 }));

  g.add(roundedBox(0.046, 0.03, 0.1, 0.008, CYBER_PLATE, 0, -0.036, -0.075));
  g.add(box(0.047, 0.003, 0.08, CYBER_PINK, 0, -0.042, -0.075));
  g.add(triggerGroup(CYBER_PLATE, 0, -0.05, 0.0, 0.85));
  g.add(pistolGrip(CYBER_SHELL, 0, -0.13, 0.05, { tilt: 0.28 }));
  const mag = magazine(0.044, 0.17, 0.068, CYBER_PLATE, { ribs: 4 });
  mag.add(box(0.0455, 0.13, 0.008, CYBER_CYAN, 0, 0.004, 0.012)); // 탄창 옆의 빛나는 창
  mag.rotation.x = 0.28;
  mag.position.set(0, -0.149, 0.0445);
  g.add(mag);

  g.add(makeHand(0, -0.11, 0.06, 0.28));
  const reloadHand = reloadProp(makeHand(0, 0, 0, 0));
  g.add(reloadHand);
  const sight = ironSights({ frontZ: -0.16, rearZ: 0.02, y: 0.044 });
  slide.add(sight.group);
  slide.add(box(0.005, 0.016, 0.01, CYBER_PLATE, 0, 0.034, -0.16));
  for (const sx of [-1, 1]) slide.add(box(0.007, 0.016, 0.01, CYBER_PLATE, sx * 0.014, 0.034, 0.02));

  let heat = 0;
  let fill = 1;
  const dim = new THREE.Color(0x0f3a4a);
  const model = {
    sight: sight.eye, group: g, muzzleZ: -0.3, muzzleY: 0.004,
    animate(dt) {
      heat = Math.max(0, heat - dt * 3.2);
      fill = Math.min(1, fill + dt / 0.36);
      neon.color.copy(COOL).lerp(HOT, heat);
      bars.forEach((mat, i) => mat.color.copy(dim).lerp(COOL, fxRamp(fill * bars.length, i, i + 1)));
    },
    reload: {
      style: "pistol", mag, slide, reloadHand, grip: [-0.004, -0.112, -0.022], gripRot: [0.95, 0, 0.2],
      rackHand: [-0.06, 0.028, 0.07], rackHandRot: [1.0, -0.305, -1.571], slideTravel: 0.045,
    },
  };
  addShotStreaks(model, { material: CYBER_BOLT, length: 0.5, radius: 0.0095, life: 0.07, flashColor: 0x2ff3ff }, [
    { group: g, muzzle: new THREE.Vector3(0, 0.004, -0.3) },
  ]);
  const fire = model.onRelease;
  model.onRelease = () => {
    fire();
    heat = 1;
    fill = 0;
  };
  return model;
}

function makeHandgun() {
  const g = new THREE.Group();

  // 슬라이드 — 재장전 끝에 당겼다 놓는다(가늠쇠·가늠자도 슬라이드에 붙어 함께 움직인다).
  const slide = new THREE.Group();
  slide.add(roundedBox(0.062, 0.062, 0.26, 0.014, METAL, 0, 0.012, -0.06)); // 슬라이드
  for (let i = 0; i < 5; i++) {
    slide.add(box(0.064, 0.006, 0.008, BLUED, 0, 0.012, 0.03 + i * 0.014)); // 슬라이드 세레이션
  }
  slide.add(box(0.016, 0.022, 0.05, BLUED, 0.032, 0.022, -0.03)); // 탄피 배출구
  g.add(slide);
  g.add(cyl(0.013, 0.013, 0.1, BLUED, { y: 0.004, z: -0.22 })); // 총구
  g.add(cyl(0.008, 0.008, 0.104, DARK, { y: 0.004, z: -0.22, seg: 14 }));
  g.add(box(0.02, 0.024, 0.014, BLUED, 0, 0.036, 0.07)); // 공이(해머)

  g.add(roundedBox(0.056, 0.05, 0.16, 0.012, POLY, 0, -0.03, 0.0)); // 프레임
  g.add(rail(0.07, BLUED, 0, -0.05, -0.1, 3)); // 총구 아래 액세서리 레일

  slide.add(box(0.03, 0.03, 0.02, BLUED, 0, 0.05, -0.15)); // 앞 가늠쇠 받침
  slide.add(box(0.008, 0.016, 0.012, STEEL, 0, 0.062, -0.16));
  slide.add(rearSight(BLUED, 0, 0.052, 0.04));

  g.add(triggerGroup(BLUED, 0, -0.056, 0.02));

  // 격자무늬 그립 — 고무 돌기를 격자로 얕게 덧댄다.
  const grip = pistolGrip(POLY, 0, -0.13, 0.05, { w: 0.056, h: 0.18, d: 0.085, tilt: 0.28, grooves: 0 });
  for (let r = 0; r < 4; r++) {
    for (let c = -1; c <= 1; c++) {
      grip.add(box(0.014, 0.012, 0.01, RUBBER, c * 0.017, 0.05 - r * 0.034, -0.044));
    }
  }
  g.add(grip);

  // 탄창 — 그립 속에 통째로 들어 있는 긴 탄창(바닥판만 그립 아래로 살짝 보인다). 예전엔 그립
  // 아래로 튀어나온 바닥 조각만 따로 있어서, 재장전 때 짧은 토막이 빠졌다 들어왔다. 이제 그립과
  // 같은 기울기로 그립 축 위에 놓여, 빠질 때 탄창 전체가 그립에서 미끄러져 나온다.
  const mag = magazine(0.044, 0.17, 0.068, MAG_COL, { ribs: 4 });
  mag.rotation.x = 0.28;
  mag.position.set(0, -0.149, 0.0445); // 그립 중심(0, −0.13, 0.05)에서 그립 축을 따라 0.02 아래
  g.add(mag);

  g.add(box(0.012, 0.012, 0.04, BLUED, -0.032, -0.012, 0.0)); // 슬라이드 멈치 레버
  g.add(cyl(0.006, 0.006, 0.016, BLUED, { x: -0.03, y: -0.05, z: 0.02, axis: "x", seg: 12 })); // 탄창 멈치
  g.add(cyl(0.005, 0.005, 0.058, STEEL, { y: -0.03, z: -0.06, axis: "x", seg: 12 })); // 분해 핀
  g.add(ring(0.008, 0.003, STEEL, { axis: "x", y: -0.22, z: 0.12, seg: 14 })); // 끈 고리

  g.add(makeHand(0, -0.11, 0.06, 0.28));
  // 재장전 때만 화면 아래에서 올라오는 왼손 — 새 탄창을 들고 와 꽂고 슬라이드를 당긴다.
  const reloadHand = reloadProp(makeHand(0, 0, 0, 0));
  g.add(reloadHand);
  // 가늠쇠 — 조준경이 아니라 앞 기둥 + 뒤 홈이다.
  const sight = ironSights({ frontZ: -0.16, rearZ: 0.02, y: 0.028 });
  slide.add(sight.group);

  return {
    sight: sight.eye, group: g, muzzleZ: -0.32,
    reload: {
      style: "pistol", mag, slide, reloadHand, grip: [-0.004, -0.112, -0.022], gripRot: [0.95, 0, 0.2],
      // 슬라이드는 왼쪽 옆에서 손바닥으로 감싸 쥐고 당긴다(팔은 왼쪽 아래로 빠진다 — 위에서 덮어 쥐게 하면
      // 소매가 카메라를 향해 화면을 덮었다).
      rackHand: [-0.06, 0.028, 0.07], rackHandRot: [1.0, -0.305, -1.571], slideTravel: 0.045,
    },
  };
}

// "스프레이" — 트리거 한 번에 4발이 한꺼번에 나가는 2번 슬롯 보조무기(0. 설계/5. 아이템/
// 총기류/2. 2번 슬롯 (보조무기).md "한번에 발사되는 발의 수:4발"). 이름처럼 "흩뿌리는"
// 느낌을 주려고 톱아웃(sawed-off) 샷건 모양으로 만들었다 — 가늘고 긴 핸드건류 슬라이드와
// 달리 짧고 뭉툭한 몸통에 굵은 단일 총열 하나를 준다(처음엔 총열 두 개짜리로 만들었는데
// "홀이 두 개는 아니다" 피드백으로 하나로 합쳤다). 탈부착식 탄창이 없는 꺾어 여는(브레이크
// 액션) 총이라, 재장전은 총열을 경첩에서 아래로 꺾어 열고 → 빈 탄피가 튀고 → 새 탄을 꽂고 →
// 손목을 튕겨 닫는다(src/reloadAnim.js의 break).
// 스프레이의 "공허 스프레이" 스킨 — 몸통·경첩·손 자리는 스프레이 그대로다. 총구가 나팔처럼 벌어지고 그 속에서 공허 구슬이
// 소용돌이친다. 쏘면 구슬이 쪼그라들며 빛줄기 넷과 보라색 안개가 부채꼴로 뿜어지고, 총에서 공허가 새어 나온다.
function makeVoidSpray() {
  const g = new THREE.Group();
  g.add(roundedBox(0.12, 0.096, 0.16, 0.014, VOID_SHELL, 0, 0, -0.05));
  g.add(box(0.124, 0.02, 0.1, VOID_TRIM, 0, 0.042, -0.05));
  g.add(box(0.1245, 0.0044, 0.13, VOID_GLOW, 0, 0.006, -0.05));
  g.add(box(0.03, 0.0044, 0.09, VOID_GLOW, 0, 0.0535, -0.05)); // 윗면 — 내 눈에 보이는 쪽
  for (const rz of [-0.09, -0.05, -0.01]) g.add(box(0.1245, 0.022, 0.0065, VOID_GLOW, 0, -0.022, rz)); // 옆구리의 빛나는 틈
  const barrel = new THREE.Group();
  barrel.position.set(0, -0.03, -0.12);
  const y = 0.04;
  // 벌어지는 총열 — 뿌리는 좁고 앞으로 갈수록 각지게 벌어진다.
  barrel.add(lathe([
    [0.034, 0.05], [0.032, -0.02], [0.036, -0.08], [0.048, -0.14], [0.066, -0.18], [0.09, -0.206, true], [0.094, -0.216, true], [0.086, -0.22],
  ], VOID_SHELL, { y, seg: 8 }));
  barrel.add(lathe([[0.086, -0.22], [0.06, -0.18], [0.03, -0.14], [0, -0.13]], RPG_SOOT, { y, seg: 16 })); // 나팔 속
  for (const [rz, r] of [[0.04, 0.038], [-0.08, 0.04], [-0.14, 0.052]]) barrel.add(ring(r, 0.0032, VOID_GLOW, { y, z: rz, seg: 8, tubeSeg: 6 }));
  barrel.add(ring(0.094, 0.0034, VOID_GLOW, { y, z: -0.217, seg: 8, tubeSeg: 6 }));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    barrel.add(box(0.0026, 0.0026, 0.11, VOID_GLOW, Math.cos(a) * 0.05, y + Math.sin(a) * 0.05, -0.14));
  }
  // 발톱 넷이 입을 감싼다.
  const dark = new THREE.Color(0x2e2547);
  const lit = new THREE.Color(0xd6a4ff);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const at = (r, z) => new THREE.Vector3(Math.cos(a) * r, y + Math.sin(a) * r, z);
    const curve = new THREE.CatmullRomCurve3([at(0.09, -0.205), at(0.112, -0.24), at(0.1, -0.28), at(0.066, -0.3)]);
    barrel.add(new THREE.Mesh(taperedSweep(curve, (t) => 0.0085 * (1 - t) + 0.001, (t, c) => c.copy(dark).lerp(lit, t * t), 16, 6), VOID_CLAW));
  }
  // 입 속의 구슬과 소용돌이.
  const pulse = new THREE.Group();
  pulse.position.set(0, y, -0.205);
  const orb = voidOrb(0.034);
  pulse.add(orb.group);
  barrel.add(pulse);
  const vortex = new THREE.Mesh(new THREE.PlaneGeometry(0.19, 0.19), new THREE.MeshBasicMaterial({
    map: voidDiskTexture(), transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
  }));
  vortex.position.set(0, y, -0.2);
  barrel.add(vortex);
  g.add(barrel);
  g.add(cyl(0.012, 0.012, 0.124, VOID_TRIM, { y: -0.03, z: -0.12, axis: "x", seg: 8 }));

  for (let i = 0; i < 4; i++) { // 예비 탄 — 공허가 찬 탄
    g.add(cyl(0.011, 0.011, 0.05, VOID_GLOW, { x: -0.066, y: 0.03 - i * 0.026, z: -0.02, seg: 8 }));
    g.add(cyl(0.012, 0.012, 0.012, VOID_TRIM, { x: -0.066, y: 0.03 - i * 0.026, z: 0.008, seg: 8 }));
  }
  g.add(triggerGroup(VOID_TRIM, 0, -0.058, -0.01));
  g.add(pistolGrip(VOID_SHELL, 0, -0.14, 0.06, { w: 0.07, h: 0.16, d: 0.09, tilt: 0.3 }));
  g.add(makeHand(0, -0.1, 0.07, 0.3));

  const shell = new THREE.Group();
  shell.add(cyl(0.021, 0.021, 0.06, VOID_GLOW, { seg: 8 }));
  shell.add(cyl(0.023, 0.023, 0.014, VOID_TRIM, { z: 0.034, seg: 8 }));
  reloadProp(shell);
  g.add(shell);
  const reloadHand = reloadProp(makeHand(0, 0, 0, 0));
  g.add(reloadHand);

  const wisps = voidWisps(barrel, 6, (out, t, seed) => {
    const a = seed + t * 5;
    const r = 0.1 + t * 0.03;
    out.set(Math.cos(a) * r, y + Math.sin(a) * r, -0.23 - t * 0.09);
  });
  // 쏠 때 — 안개가 부채꼴로 퍼지며 사라지고, 고리가 번지고, 빛줄기 넷이 벌어진다.
  const MOUTH = new THREE.Vector3(0, 0.01, -0.34);
  const mist = Array.from({ length: 12 }, (_, i) => {
    const sprite = fxSprite(g, i % 3 ? 0x7a3dff : 0xc98bff);
    return { sprite, vel: new THREE.Vector3(), t: 1 };
  });
  const wave = fxRing(g, 0xe6ccff, 0.9);
  const rays = [0, 1, 2, 3].map((i) => {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const ray = new THREE.Group();
    ray.position.copy(MOUTH);
    ray.rotation.set(Math.sin(a) * 0.16, Math.cos(a) * 0.16, 0);
    g.add(ray);
    return { group: ray, muzzle: { y: 0, z: 0 } };
  });
  let spent = 0;
  let waveT = 1;

  // 재장전(0.7초, reloadAnim.js의 break) — 꺾이면 구슬이 꺼지고 약실에서 공허가 터져 나온다. 사방의 빛이 약실로 소용돌이쳐
  // 빨려 들어 새 탄이 빚어지고, 닫히는 충격에 총구에서 구슬이 다시 터져 나온다.
  const breachGlow = fxSprite(barrel, 0xb06bff);
  breachGlow.position.set(0, 0.04, 0.07);
  const inrush = Array.from({ length: 18 }, (_, i) => fxSprite(g, i % 4 ? 0xb06bff : 0xffffff));
  const swirl = [0, 1].map(() => fxRing(barrel, 0xd6a4ff, 0.9));
  const belch = Array.from({ length: 8 }, () => fxSprite(g, 0x7a3dff));
  const _breach = new THREE.Vector3();
  let sealed = false;
  function riteCharge(p) {
    _breach.set(0, 0.04, 0.07).applyEuler(barrel.rotation).add(barrel.position);
    // 구슬 — 꺾이는 순간 꺼졌다가 닫히는 충격에 튀어나온다.
    const pop = fxRamp(p, 0.79, 0.9);
    pulse.scale.setScalar(Math.max(0.03, p < 0.12 ? 1 - p / 0.12 : pop > 0 ? fxBack(pop) * (1 + (1 - pop) * 0.5) : 0.03));
    vortex.material.opacity = p < 0.12 ? 0.75 * (1 - p / 0.12) : 0.75 * pop;
    vortex.rotation.z -= 0.2;
    // 약실 — 열리며 터져 나온 공허가 잦아들고, 빨려 드는 동안 다시 달아오른다.
    const blow = fxRamp(p, 0.04, 0.3);
    belch.forEach((puff, i) => {
      puff.visible = blow > 0 && blow < 1;
      if (!puff.visible) return;
      const a = i * 2.4;
      puff.position.copy(_breach);
      puff.position.x += Math.cos(a) * blow * 0.14;
      puff.position.y += blow * (0.1 + (i % 3) * 0.05);
      puff.position.z += Math.sin(a) * blow * 0.1 + blow * 0.08;
      puff.scale.setScalar(0.05 + blow * 0.18);
      puff.material.opacity = (1 - blow) * 0.8;
    });
    const drawing = p > 0.17 && p < 0.62;
    const heat = fxRamp(p, 0.17, 0.56) * (1 - fxRamp(p, 0.6, 0.78));
    breachGlow.visible = heat > 0 || blow < 0.4;
    breachGlow.scale.setScalar(0.05 + Math.max(heat * 0.26, (1 - blow) * 0.2));
    breachGlow.material.opacity = Math.max(heat, 1 - blow) * 0.9;
    inrush.forEach((mote, i) => {
      mote.visible = drawing;
      if (!drawing) return;
      const k = (p * 6 + i / inrush.length) % 1;
      const r = 0.34 * (1 - k) ** 1.3 + 0.012;
      const a = i * 2.4 + k * 8;
      mote.position.set(_breach.x + Math.cos(a) * r, _breach.y + Math.sin(a) * r * 0.8, _breach.z + Math.sin(a * 0.7) * r * 0.6);
      mote.scale.setScalar(0.01 + k * 0.022);
      mote.material.opacity = Math.min(1, k * 3);
    });
    swirl.forEach((band, i) => {
      band.visible = drawing;
      if (!drawing) return;
      band.position.set(0, 0.04, 0.07);
      band.rotation.set(0.6 + i * 1.1, p * 8 * (i ? -1 : 1), p * 11);
      band.scale.setScalar(0.1 * (1 - fxRamp(p, 0.2, 0.6)) + 0.03 + i * 0.012);
      band.material.opacity = 0.85;
    });
    // 닫히는 충격 — 총구에서 고리가 번진다.
    if (p >= 0.79 && !sealed) {
      sealed = true;
      waveT = 0;
    }
    if (p < 0.5) sealed = false;
  }
  function endRite() {
    pulse.scale.setScalar(1);
    vortex.material.opacity = 0.75;
    sealed = false;
    for (const fx of [breachGlow, ...inrush, ...swirl, ...belch]) fx.visible = false;
  }
  const model = {
    group: g, muzzleZ: -0.36, muzzleY: 0.01, barrel,
    animate(dt) {
      orb.animate(dt);
      wisps(dt);
      vortex.rotation.z -= dt * 3.4;
      spent = Math.max(0, spent - dt / 0.75); // 다음 발까지(0.85초) 다시 찬다
      pulse.scale.setScalar(Math.max(0.05, 1 - spent * 0.9));
      vortex.material.opacity = 0.75 - spent * 0.6;
      for (const m of mist) {
        if (m.t >= 1) continue;
        m.t = Math.min(1, m.t + dt / 0.42);
        m.sprite.visible = m.t < 1;
        m.sprite.position.addScaledVector(m.vel, dt);
        m.vel.multiplyScalar(1 - dt * 3);
        m.sprite.scale.setScalar(0.07 + m.t * 0.24);
        m.sprite.material.opacity = (1 - m.t) * 0.7;
      }
      wave.visible = waveT < 1;
      if (waveT >= 1) return;
      waveT = Math.min(1, waveT + dt / 0.24);
      wave.position.copy(MOUTH).setZ(MOUTH.z - waveT * 0.16);
      wave.scale.setScalar(0.06 + (1 - (1 - waveT) ** 2) * 0.17);
      wave.material.opacity = (1 - waveT) * 0.85;
    },
    reload: {
      style: "break", barrel, reloadHand, shell, chamber: [0, 0.04, 0.07], shellInHand: [-0.006, -0.05, 0.04], holdRot: [0.7, 0, 0.3],
      charge: riteCharge, endCharge: endRite,
      events: [[0.04, "voidBreak"], [0.17, "voidDrain"], [0.55, "voidShellIn"], [0.79, "voidSeal"]],
    },
  };
  addShotStreaks(model, { material: VOID_BEAM, length: 0.5, radius: 0.012, life: 0.1, flashColor: 0xc98bff }, rays);
  const fireRay = model.onRelease;
  const resetRays = model.reset;
  model.onRelease = () => {
    for (let i = 0; i < rays.length; i++) fireRay();
    spent = 1;
    waveT = 0;
    for (const m of mist) {
      m.t = 0;
      m.sprite.position.copy(MOUTH);
      m.vel.set((Math.random() - 0.5) * 1.1, (Math.random() - 0.5) * 0.9, -0.9 - Math.random() * 1.2);
    }
  };
  model.reset = () => {
    resetRays();
    spent = 0;
    waveT = 1;
    wave.visible = false;
    for (const m of mist) {
      m.t = 1;
      m.sprite.visible = false;
    }
  };
  return model;
}

// 스프레이의 "사이버 스프레이" 스킨(신성, 사용자 요청 — "사이버 스프레이는 신성") — 탄소 몸통에 네온을 넣은 전자 산탄총이다. 네모난
// 총구의 네 모서리에서 빛줄기 넷이 나가고, 쏘면 옆구리의 방열판이 벌어지며 네온이 자홍으로 달아올랐다가 식는다. 윗면에는 남은 탄이
// 홀로그램으로 뜬다. 꺾어 여는 재장전과 손 자리는 스프레이와 같고, 탄 퍼짐·피해도 같다.
function makeCyberSpray() {
  const g = new THREE.Group();
  const neon = CYBER_CYAN.clone(); // 달아오르면 색이 바뀐다
  const COOL = new THREE.Color(0x2ff3ff);
  const HOT = new THREE.Color(0xff2fb4);
  g.add(roundedBox(0.12, 0.096, 0.16, 0.012, CYBER_SHELL, 0, 0, -0.05));
  g.add(box(0.124, 0.02, 0.1, CYBER_PLATE, 0, 0.042, -0.05));
  g.add(box(0.1245, 0.0044, 0.13, neon, 0, 0.012, -0.05));
  g.add(box(0.03, 0.0044, 0.09, neon, 0, 0.0535, -0.05)); // 윗면 — 내 눈에 보이는 쪽
  g.add(box(0.1236, 0.03, 0.092, CYBER_PINK, 0, -0.024, -0.05)); // 방열판 안쪽의 빛
  // 뒷면 — 1인칭에서 가장 넓게 보이는 면이다. 얇은 판에 네온 화살표와 네 칸 눈금을 넣는다.
  g.add(box(0.1, 0.076, 0.004, CYBER_PLATE, 0, 0, 0.0325));
  g.add(box(0.088, 0.0024, 0.0016, neon, 0, 0.03, 0.0352));
  g.add(box(0.088, 0.0024, 0.0016, CYBER_PINK, 0, -0.03, 0.0352));
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const chevron = box(0.016, 0.003, 0.0016, neon, side * (0.016 + i * 0.012), 0.014 - i * 0.012, 0.0352);
      chevron.rotation.z = -side * 0.8;
      g.add(chevron);
    }
  }
  const cellBars = Array.from({ length: 4 }, (_, i) => {
    const mat = CYBER_CYAN.clone();
    g.add(box(0.016, 0.006, 0.0016, mat, -0.027 + i * 0.018, -0.02, 0.0352));
    return mat;
  });
  const vents = [-1, 1].map((side) => {
    const plate = new THREE.Group();
    plate.position.x = side * 0.0635;
    plate.add(box(0.005, 0.034, 0.1, CYBER_PLATE, 0, -0.024, -0.05));
    for (let i = 0; i < 4; i++) plate.add(box(0.0056, 0.0026, 0.086, CYBER_SHELL, 0, -0.036 + i * 0.008, -0.05));
    g.add(plate);
    return { plate, side };
  });

  // 총열 — 몸통 앞 아래의 경첩을 원점으로 하는 그룹. 재장전 때 아래로 꺾여 열린다.
  const barrel = new THREE.Group();
  barrel.position.set(0, -0.03, -0.12);
  const y = 0.04;
  barrel.add(roundedBox(0.094, 0.086, 0.24, 0.012, CYBER_SHELL, 0, y, -0.07));
  barrel.add(box(0.034, 0.003, 0.2, CYBER_PLATE, 0, y + 0.0485, -0.07));
  barrel.add(box(0.009, 0.0036, 0.19, neon, 0, y + 0.049, -0.07));
  for (const side of [-1, 1]) {
    barrel.add(box(0.003, 0.05, 0.2, CYBER_PLATE, side * 0.0485, y, -0.07));
    barrel.add(box(0.0036, 0.0042, 0.19, neon, side * 0.0495, y + 0.015, -0.07));
    barrel.add(box(0.0036, 0.0042, 0.19, CYBER_PINK, side * 0.0495, y - 0.015, -0.07));
  }
  // 네모난 총구 — 안쪽은 어둡고 네 모서리에 방출구가 박혀 있다.
  for (const sy of [-1, 1]) barrel.add(box(0.116, 0.015, 0.036, CYBER_PLATE, 0, y + sy * 0.05, -0.19));
  for (const sx of [-1, 1]) barrel.add(box(0.015, 0.086, 0.036, CYBER_PLATE, sx * 0.05, y, -0.19));
  barrel.add(box(0.086, 0.086, 0.006, VOID_CORE, 0, y, -0.178));
  const emitters = [];
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      barrel.add(cyl(0.0095, 0.012, 0.024, CYBER_SHELL, { x: sx * 0.024, y: y + sy * 0.024, z: -0.192, seg: 8 }));
      barrel.add(ring(0.0088, 0.0014, CYBER_CYAN, { x: sx * 0.024, y: y + sy * 0.024, z: -0.205, seg: 8, tubeSeg: 5 }));
      const core = cyl(0.0058, 0.0058, 0.002, neon, { x: sx * 0.024, y: y + sy * 0.024, z: -0.205, seg: 8 });
      barrel.add(core);
      emitters.push(core);
    }
  }
  barrel.add(ring(0.0102, 0.0016, CYBER_PINK, { y, z: -0.181, seg: 6, tubeSeg: 5 }));
  g.add(barrel);
  g.add(cyl(0.012, 0.012, 0.124, CYBER_PLATE, { y: -0.03, z: -0.12, axis: "x", seg: 8 }));

  for (let i = 0; i < 4; i++) { // 예비 탄 — 빛이 찬 전지
    g.add(cyl(0.0098, 0.0098, 0.04, neon, { x: -0.066, y: 0.03 - i * 0.026, z: -0.02, seg: 8 }));
    for (const rz of [-0.044, 0.004]) g.add(cyl(0.0112, 0.0112, 0.008, CYBER_PLATE, { x: -0.066, y: 0.03 - i * 0.026, z: rz, seg: 8 }));
  }
  g.add(triggerGroup(CYBER_PLATE, 0, -0.058, -0.01));
  g.add(pistolGrip(CYBER_SHELL, 0, -0.14, 0.06, { w: 0.07, h: 0.16, d: 0.09, tilt: 0.3 }));
  g.add(box(0.072, 0.006, 0.03, neon, 0, -0.078, 0.092));
  g.add(makeHand(0, -0.1, 0.07, 0.3));

  // 남은 탄 — 윗면에 뜬 숫자.
  const panel = pixelHolo();
  panel.sprite.position.set(0, 0.098, 0.0);
  panel.sprite.scale.set(0.09, 0.0375, 1);
  panel.sprite.userData.reloadProp = true;
  g.add(panel.sprite);
  let ammoNow = 0;

  const shell = new THREE.Group();
  shell.add(cyl(0.02, 0.02, 0.05, neon, { seg: 8 }));
  for (const rz of [-0.028, 0.03]) shell.add(cyl(0.023, 0.023, 0.012, CYBER_PLATE, { z: rz, seg: 8 }));
  reloadProp(shell);
  g.add(shell);
  const reloadHand = reloadProp(makeHand(0, 0, 0, 0));
  g.add(reloadHand);

  // 쏠 때 — 빛줄기 넷이 벌어지고 고리가 번지며 데이터 조각이 튄다.
  const MOUTH = new THREE.Vector3(0, 0.01, -0.33);
  const rays = [0, 1, 2, 3].map((i) => {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const ray = new THREE.Group();
    ray.position.set(Math.cos(a) * 0.034, MOUTH.y + Math.sin(a) * 0.034, MOUTH.z);
    ray.rotation.set(Math.sin(a) * 0.14, -Math.cos(a) * 0.14, 0);
    g.add(ray);
    return { group: ray, muzzle: { y: 0, z: 0 } };
  });
  const wave = fxRing(g, 0x9ffbff, 0.92);
  const bits = Array.from({ length: 12 }, (_, i) => {
    const mesh = box(0.0062, 0.0062, 0.0062, i % 3 ? CYBER_CYAN : CYBER_PINK, 0, 0, 0);
    mesh.visible = false;
    mesh.userData.reloadProp = true;
    g.add(mesh);
    return { mesh, vel: new THREE.Vector3(), t: 1 };
  });
  let heat = 0;
  let waveT = 1;
  let boot = 1; // 꺼낸 뒤 흐른 비율(1이면 쉬는 중)
  const DRAW = 0.5;

  // 재장전 — 꺾이면 김이 빠지듯 약실이 빛나고, 전지가 꽂히면 네온이 차오르며, 닫히는 충격에 총구에서 고리가 번진다.
  const breachGlow = fxSprite(barrel, 0x7ff6ff);
  breachGlow.position.set(0, 0.04, 0.07);
  let sealed = false;
  let reloading = false;
  const charge = (p) => {
    reloading = true;
    const open = fxRamp(p, 0.04, 0.14) * (1 - fxRamp(p, 0.76, 0.84));
    breachGlow.visible = open > 0;
    breachGlow.scale.setScalar(0.05 + open * (0.14 + Math.sin(p * 40) * 0.02));
    breachGlow.material.opacity = open * 0.85;
    neon.color.copy(HOT).lerp(COOL, fxRamp(p, 0.5, 0.8));
    panel.show(p < 0.79 ? "LOAD" : String(ammoNow), p < 0.79 ? "#ff2fb4" : "#2ff3ff");
    if (p >= 0.79 && !sealed) {
      sealed = true;
      waveT = 0;
    }
    if (p < 0.5) sealed = false;
  };
  const endCharge = () => {
    reloading = false;
    sealed = false;
    breachGlow.visible = false;
    neon.color.copy(COOL);
  };

  const model = {
    group: g, muzzleZ: -0.33, muzzleY: 0.01, flashColor: 0x2ff3ff, barrel,
    setAmmo(n) { ammoNow = n; },
    animate(dt) {
      heat = Math.max(0, heat - dt / 0.72);
      const charged = 1 - heat; // 다음 발까지 뒷면 눈금이 왼쪽부터 다시 찬다
      cellBars.forEach((mat, i) => mat.color.copy(HOT).multiplyScalar(0.25).lerp(COOL, fxRamp(charged * cellBars.length, i, i + 1)));
      for (const { plate, side } of vents) plate.position.x = side * (0.0635 + heat * 0.012);
      for (const core of emitters) core.scale.setScalar(1 + heat * 0.8);
      if (boot < 1) { // 꺼낼 때 — 전원이 들어오며 네온이 끊겨 켜지고 숫자가 뜬다
        boot = Math.min(1, boot + dt / DRAW);
        const lit = boot > 0.8 || Math.sin(boot * 46) > 0.1;
        neon.color.copy(lit ? COOL : HOT).multiplyScalar(lit ? 1 : 0.35);
        panel.show(boot < 0.7 ? "BOOT" : String(ammoNow), "#2ff3ff");
        if (boot >= 1) waveT = 0;
      } else if (!reloading) {
        neon.color.copy(COOL).lerp(HOT, heat ** 1.4);
        panel.show(String(ammoNow), ammoNow > 0 ? "#2ff3ff" : "#ff2fb4");
      }
      for (const b of bits) {
        if (b.t >= 1) continue;
        b.t = Math.min(1, b.t + dt / 0.36);
        b.mesh.visible = b.t < 1;
        b.mesh.position.addScaledVector(b.vel, dt);
        b.vel.multiplyScalar(1 - dt * 3);
        b.mesh.scale.setScalar(Math.ceil((1 - b.t) * 3) / 3); // 칸으로 줄어든다
      }
      wave.visible = waveT < 1;
      if (waveT >= 1) return;
      waveT = Math.min(1, waveT + dt / 0.22);
      wave.position.copy(MOUTH).setZ(MOUTH.z - waveT * 0.14);
      wave.scale.setScalar(0.07 + (1 - (1 - waveT) ** 2) * 0.17);
      wave.material.opacity = (1 - waveT) * 0.85;
    },
    onDraw() { boot = 0; },
    reload: {
      style: "break", barrel, reloadHand, shell, chamber: [0, 0.04, 0.07], shellInHand: [-0.006, -0.05, 0.04], holdRot: [0.7, 0, 0.3],
      charge, endCharge, events: [[0.04, "cyberBreak"], [0.55, "cyberShell"], [0.79, "cyberSeal"]],
    },
  };
  addShotStreaks(model, { material: CYBER_BOLT, length: 0.5, radius: 0.0105, life: 0.08, flashColor: 0x2ff3ff }, rays);
  const fireRay = model.onRelease;
  const resetRays = model.reset;
  model.onRelease = () => {
    for (let i = 0; i < rays.length; i++) fireRay();
    heat = 1;
    waveT = 0;
    for (const b of bits) {
      b.t = 0;
      b.mesh.position.copy(MOUTH);
      b.vel.set((Math.random() - 0.5) * 1.3, (Math.random() - 0.5) * 1.1, -1 - Math.random() * 1.3);
      b.mesh.visible = true;
    }
  };
  model.reset = () => {
    resetRays();
    heat = 0;
    waveT = 1;
    boot = 1;
    wave.visible = false;
    for (const b of bits) {
      b.t = 1;
      b.mesh.visible = false;
    }
    endCharge();
  };
  return model;
}

function makeSpray() {
  const g = new THREE.Group();

  g.add(roundedBox(0.12, 0.096, 0.16, 0.024, METAL, 0, 0, -0.05)); // 뭉툭한 몸통
  g.add(box(0.124, 0.02, 0.1, BLUED, 0, 0.042, -0.05)); // 몸통 위 능선
  // 총열 — 몸통 앞 아래의 경첩(0, −0.03, −0.12)을 원점으로 하는 그룹. 재장전 때 아래로 꺾여 열린다.
  const barrel = new THREE.Group();
  barrel.position.set(0, -0.03, -0.12);
  barrel.add(cyl(0.032, 0.034, 0.26, BLUED, { y: 0.04, z: -0.06 })); // 굵은 단일 총열
  barrel.add(cyl(0.024, 0.024, 0.264, DARK, { y: 0.04, z: -0.06, seg: 16 })); // 총구 안쪽
  barrel.add(ring(0.038, 0.008, METAL, { y: 0.04, z: 0.04, seg: 18 })); // 총열 밴드
  barrel.add(ring(0.036, 0.007, METAL, { y: 0.04, z: -0.14, seg: 18 }));
  barrel.add(box(0.014, 0.014, 0.012, STEEL, 0, 0.076, -0.17)); // 끝 구슬 가늠쇠
  g.add(barrel);
  // 경첩 핀 — 꺾일 때 이 점을 축으로 돈다는 게 보이게.
  g.add(cyl(0.012, 0.012, 0.124, STEEL, { y: -0.03, z: -0.12, axis: "x", seg: 14 }));

  // 몸통 옆에 꽂힌 예비 탄 네 발 — "한 번에 4발"이라는 특징을 생김새로 보여준다.
  for (let i = 0; i < 4; i++) {
    g.add(cyl(0.011, 0.011, 0.05, BRASS, { x: -0.066, y: 0.03 - i * 0.026, z: -0.02, seg: 14 }));
  }

  g.add(triggerGroup(BLUED, 0, -0.058, -0.01));
  g.add(pistolGrip(DARK, 0, -0.14, 0.06, { w: 0.07, h: 0.16, d: 0.09, tilt: 0.3 }));
  g.add(makeHand(0, -0.1, 0.07, 0.3));

  // 재장전 소품 — 빠졌다 들어가는 산탄 한 발(빨간 몸통 + 황동 뇌관), 그걸 집어 오는 왼손.
  const shell = new THREE.Group();
  shell.add(cyl(0.021, 0.021, 0.06, CROSS_RED, { seg: 16 }));
  shell.add(cyl(0.023, 0.023, 0.014, BRASS, { z: 0.034, seg: 16 }));
  reloadProp(shell);
  g.add(shell);
  const reloadHand = reloadProp(makeHand(0, 0, 0, 0));
  g.add(reloadHand);
  return {
    group: g, muzzleZ: -0.31,
    reload: { style: "break", barrel, reloadHand, shell, chamber: [0, 0.04, 0.07], shellInHand: [-0.006, -0.05, 0.04], holdRot: [0.7, 0, 0.3] },
  };
}

// 핸드건의 "공허 핸드건" 스킨(영웅, 사용자 요청) — 더블 핸드건의 같은 이름 스킨(앞으로 뻗은 두 발톱 사이의 구슬)과 겹치지 않게, 흑요석 슬라이드가
// 위로 갈라져 그 틈에서 공허가 빛나며 새어 나온다. 총구는 세로로 찢어진 눈처럼 생겼고, 손잡이에는 보랏빛 금이 비스듬히 그어져 있다. 쏘면 틈이 벌어지며
// 번쩍이고 보라색 빛줄기가 나간다. 쥐는 자리·조준선·재장전은 핸드건과 같다.
function makeVoidSlitHandgun() {
  const g = new THREE.Group();
  const slide = new THREE.Group();
  // 갈라진 슬라이드 — 좌우 두 쪽 사이가 벌어져 있고, 그 바닥에서 빛이 올라온다.
  const halves = [-1, 1].map((sx) => {
    const half = new THREE.Group();
    half.add(roundedBox(0.027, 0.062, 0.26, 0.008, VOID_SHELL, sx * 0.0175, 0.012, -0.06));
    for (let i = 0; i < 5; i++) {
      const groove = box(0.029, 0.005, 0.006, VOID_TRIM, sx * 0.0175, 0.012, 0.03 + i * 0.014);
      groove.rotation.x = 0.35;
      half.add(groove);
    }
    // 겉면을 타고 내려가는 금.
    // 옆면에서도 갈라진 게 보이게 금을 굵고 길게, 위 틈에서 뻗어 내려가게 긋는다.
    for (const [z0, len, lean] of [[-0.16, 0.05, 1], [-0.1, 0.042, -1], [-0.04, 0.05, 1], [0.02, 0.036, -1]]) {
      const pts = [];
      for (let k = 0; k <= 6; k++) pts.push(new THREE.Vector3(sx * 0.0328, 0.042 - k * (len / 6), z0 + lean * (Math.sin(k * 2.3) * 0.005 + k * 0.0035)));
      half.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 12, 0.0017, 4, false), VOID_GLOW));
    }
    half.add(box(0.0012, 0.003, 0.25, VOID_GLOW, sx * 0.0328, -0.017, -0.06)); // 아래 이음매
    slide.add(half);
    return { half, sx };
  });
  slide.add(box(0.006, 0.05, 0.25, VOID_CORE, 0, 0.006, -0.06)); // 틈 속의 어둠
  const rift = box(0.0034, 0.018, 0.236, VOID_GLOW, 0, 0.04, -0.06); // 슬라이드 위로 살짝 솟아 옆에서도 빛줄이 보인다
  slide.add(rift);
  slide.add(box(0.03, 0.03, 0.02, VOID_TRIM, 0, 0.05, -0.15)); // 앞 가늠쇠 받침
  slide.add(rearSight(VOID_TRIM, 0, 0.052, 0.04));
  g.add(slide);

  // 총열과 찢어진 눈 모양의 총구.
  g.add(cyl(0.0135, 0.0135, 0.11, VOID_TRIM, { y: 0.004, z: -0.225, seg: 6 }));
  for (const z of [-0.2, -0.25]) g.add(ring(0.0142, 0.0012, VOID_GLOW, { y: 0.004, z, seg: 6, tubeSeg: 4 }));
  const lid = ring(0.017, 0.0036, VOID_SHELL, { y: 0.004, z: -0.282, seg: 20, tubeSeg: 6 });
  lid.scale.set(0.62, 1.3, 1);
  g.add(lid);
  const iris = cyl(0.0135, 0.0135, 0.004, VOID_CORE, { y: 0.004, z: -0.28, seg: 16 });
  iris.scale.set(0.62, 1, 1.3);
  g.add(iris);
  const slit = box(0.0034, 0.03, 0.003, VOID_GLOW, 0, 0.004, -0.2835);
  g.add(slit);
  for (const sy of [-1, 1]) {
    const fang = cone(0.0042, 0.024, VOID_TRIM, { y: 0.004 + sy * 0.021, z: -0.294, seg: 6 });
    fang.rotation.x = -Math.PI / 2 + sy * 0.25;
    g.add(fang);
  }
  g.add(box(0.02, 0.024, 0.014, VOID_TRIM, 0, 0.036, 0.07)); // 공이
  g.add(roundedBox(0.056, 0.05, 0.16, 0.012, VOID_TRIM, 0, -0.03, 0.0)); // 프레임
  g.add(rail(0.07, VOID_SHELL, 0, -0.05, -0.1, 3));
  g.add(box(0.0574, 0.003, 0.15, VOID_GLOW, 0, -0.012, 0.0));
  g.add(triggerGroup(VOID_TRIM, 0, -0.056, 0.02));

  const grip = pistolGrip(VOID_SHELL, 0, -0.13, 0.05, { w: 0.056, h: 0.18, d: 0.085, tilt: 0.28, grooves: 0 });
  for (const sx of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const scar = box(0.0016, 0.004, 0.05, VOID_GLOW, sx * 0.0334, 0.05 - i * 0.04, 0.0);
      scar.rotation.x = 0.55;
      grip.add(scar);
    }
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.0068), VOID_GLOW);
    gem.position.set(sx * 0.0336, -0.068, 0.012);
    gem.scale.x = 0.4;
    grip.add(gem);
  }
  g.add(grip);
  const mag = magazine(0.044, 0.17, 0.068, VOID_TRIM, { ribs: 4 });
  mag.add(box(0.046, 0.006, 0.06, VOID_GLOW, 0, -0.077, 0));
  mag.rotation.x = 0.28;
  mag.position.set(0, -0.149, 0.0445);
  g.add(mag);

  g.add(makeHand(0, -0.11, 0.06, 0.28));
  const reloadHand = reloadProp(makeHand(0, 0, 0, 0));
  g.add(reloadHand);
  const sight = ironSights({ frontZ: -0.16, rearZ: 0.02, y: 0.028 });
  slide.add(sight.group);

  const wisps = voidWisps(g, 4, (out, t, seed) => {
    out.set(Math.sin(seed + t * 3) * 0.008, 0.05 + t * 0.05, -0.16 + ((seed * 0.13) % 0.2));
  });
  let flare = 0;
  const model = {
    sight: sight.eye, group: g, muzzleZ: -0.32, muzzleY: 0.004, flashColor: 0xc98bff,
    animate(dt) {
      wisps(dt);
      flare = Math.max(0, flare - dt * 5);
      for (const { half, sx } of halves) half.position.x = sx * flare * 0.004;
      rift.scale.set(1 + flare * 1.6, 1 + flare * 1.2, 1);
      slit.scale.set(1 + flare * 1.8, 1 + flare * 0.3, 1);
    },
    reset() {
      flare = 0;
    },
    reload: {
      style: "pistol", mag, slide, reloadHand, grip: [-0.004, -0.112, -0.022], gripRot: [0.95, 0, 0.2],
      rackHand: [-0.06, 0.028, 0.07], rackHandRot: [1.0, -0.305, -1.571], slideTravel: 0.045,
    },
  };
  addShotStreaks(model, { material: VOID_BEAM, length: 0.55, radius: 0.0105, life: 0.07, flashColor: 0xc98bff }, [{ group: g, muzzle: { y: 0.004, z: -0.3 } }]);
  const fire = model.onRelease;
  model.onRelease = () => {
    fire();
    flare = 1;
  };
  return model;
}

// 스프레이의 "픽셀 스프레이" 스킨(영웅, 사용자 요청) — 도트 그림으로 쌓은 뭉툭한 산탄총. 몸통 옆에 한 번에 나가는 네 발이 그려져 있고, 네모난 총구
// 판에도 구멍이 넷 뚫려 있다. 쏘면 네모난 도트 알 넷이 부채꼴로 튀어 나가고 옆구리의 네 발이 꺼졌다 켜진다. 경첩·손 자리·재장전(꺾어 열기)은 스프레이와 같다.
function makePixelSpray() {
  const g = new THREE.Group();
  const size = 0.012;
  g.add(pixelBlock(PIXEL_SPRAY_BODY, { size, width: 0.112, top: 0.048, rear: 0.034 }));
  const shells = pixelBlock(PIXEL_SPRAY_SHELLS, { size, width: 0.118, top: 0.048, rear: 0.034 });
  g.add(shells);
  g.add(pixelBlock(PIXEL_SPRAY_GRIP, { size, width: 0.066, top: -0.042, rear: 0.14 }));
  const barrel = new THREE.Group();
  barrel.position.set(0, -0.03, -0.12);
  barrel.add(pixelBlock(PIXEL_SPRAY_BARREL, { size, round: true, top: 0.04 + 3 * size, rear: 0.07 }));
  const face = pixelBlock(PIXEL_SPRAY_MUZZLE, { size: 0.0108, width: 0.006, top: 0.04 + 3 * 0.0108, rear: 3 * 0.0108 });
  face.rotation.y = -Math.PI / 2; // 그림의 칸이 x가 되게 세운다
  face.position.z = -0.196;
  barrel.add(face);
  barrel.add(box(0.012, 0.012, 0.012, PIXEL_METAL, 0, 0.088, -0.16)); // 가늠쇠
  g.add(barrel);
  g.add(box(0.124, 0.018, 0.018, PIXEL_METAL, 0, -0.03, -0.12)); // 경첩 핀
  g.add(makeHand(0, -0.1, 0.07, 0.3));

  // 재장전 소품 — 네모난 도트 산탄 한 발과 그걸 집어 오는 왼손.
  const shell = new THREE.Group();
  shell.add(box(0.036, 0.036, 0.05, new THREE.MeshStandardMaterial({ color: PIXEL_COLORS.R, roughness: 0.6 })));
  shell.add(box(0.04, 0.04, 0.012, new THREE.MeshStandardMaterial({ color: PIXEL_COLORS.Y, roughness: 0.5 }), 0, 0, 0.031));
  reloadProp(shell);
  g.add(shell);
  const reloadHand = reloadProp(makeHand(0, 0, 0, 0));
  g.add(reloadHand);

  // 쏠 때 튀어 나가는 도트 알.
  const pelletMats = [PIXEL_COLORS.Y, PIXEL_COLORS.A, PIXEL_COLORS.C, PIXEL_COLORS.Y].map((color) => new THREE.MeshBasicMaterial({ color }));
  const pellets = Array.from({ length: 8 }, (_, i) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.014, 0.014), pelletMats[i % 4]);
    mesh.visible = false;
    mesh.userData.reloadProp = true;
    g.add(mesh);
    return { mesh, vel: new THREE.Vector3(), t: 1 };
  });
  let pelletAt = 0;
  let blink = 0;
  const MUZZLE = new THREE.Vector3(0, 0.01, -0.33);
  const model = {
    group: g, muzzleZ: -0.31, flashColor: PIXEL_COLORS.Y,
    onRelease() {
      blink = 0.14;
      for (let i = 0; i < 4; i++) {
        const p = pellets[pelletAt++ % pellets.length];
        const sx = i % 2 ? 1 : -1;
        const sy = i < 2 ? 1 : -1;
        p.t = 0;
        p.mesh.visible = true;
        p.mesh.position.copy(MUZZLE).add(new THREE.Vector3(sx * 0.012, sy * 0.012, 0));
        p.vel.set(sx * (0.35 + Math.random() * 0.2), sy * (0.3 + Math.random() * 0.2), -2.6);
      }
    },
    animate(dt) {
      blink = Math.max(0, blink - dt);
      shells.visible = blink <= 0;
      for (const p of pellets) {
        if (p.t >= 1) continue;
        p.t = Math.min(1, p.t + dt / 0.2);
        p.mesh.visible = p.t < 1;
        p.mesh.position.addScaledVector(p.vel, dt);
        p.mesh.scale.setScalar(1 - p.t * 0.5);
      }
    },
    reset() {
      blink = 0;
      shells.visible = true;
      for (const p of pellets) {
        p.t = 1;
        p.mesh.visible = false;
      }
    },
    reload: { style: "break", barrel, reloadHand, shell, chamber: [0, 0.04, 0.07], shellInHand: [-0.006, -0.05, 0.04], holdRot: [0.7, 0, 0.3] },
  };
  return model;
}

// 핸드건의 "픽셀 핸드건" 스킨 — 도트 그림을 그대로 세운 권총. 쥐는 자리·재장전은 핸드건과 같다. 조준할 때 눈이 큐브 속에
// 들어가면 앞을 막으므로(기본 총은 통짜라 안쪽이 안 보인다) 슬라이드 윗면을 조준선보다 낮게 둔다.
function makePixelHandgun() {
  const g = new THREE.Group();
  const size = 0.0135;
  const top = 0.0235;
  const rear = 0.1;
  const slide = new THREE.Group();
  slide.add(pixelBlock(PIXEL_HANDGUN_SLIDE, { size, width: 0.056, top, rear }));
  g.add(slide);
  g.add(pixelBlock(PIXEL_HANDGUN_BODY, { size, width: 0.05, top, rear }));
  const mag = new THREE.Group(); // 재장전 때 빠진다 — 계단으로 뒤로 누운 도트 손잡이의 기울기를 따른다
  mag.rotation.x = -0.245;
  mag.position.set(0, -0.145, 0.039);
  mag.add(pixelBlock(PIXEL_HANDGUN_MAG, { size, width: 0.04, top: 0.08, rear: 0.027 }));
  g.add(mag);
  g.add(makeHand(0, -0.11, 0.06, 0.28));
  const reloadHand = reloadProp(makeHand(0, 0, 0, 0));
  g.add(reloadHand);
  // 가늠쇠를 높이 세운다 — 조준할 때 슬라이드 윗면이 화면 아래쪽을 덜 가린다.
  const sight = ironSights({ frontZ: -0.16, rearZ: 0.02, y: 0.064 });
  slide.add(sight.group);
  slide.add(box(0.006, 0.03, 0.012, PIXEL_METAL, 0, 0.044, -0.16));
  for (const side of [-1, 1]) slide.add(box(0.008, 0.03, 0.012, PIXEL_METAL, side * 0.015, 0.042, 0.02));
  return {
    sight: sight.eye, group: g, muzzleZ: -0.3, muzzleY: 0.004, flashColor: 0xffd23c,
    reload: {
      style: "pistol", mag, slide, reloadHand, grip: [-0.004, -0.112, -0.022], gripRot: [0.95, 0, 0.2],
      rackHand: [-0.06, 0.028, 0.07], rackHandRot: [1.0, -0.305, -1.571], slideTravel: 0.045,
    },
  };
}

// 뿔 — 뿌리는 검고 끝으로 갈수록 뼈빛이다. points는 뿌리에서 끝까지의 점들.
function demonHorn(points, radius) {
  const curve = new THREE.CatmullRomCurve3(points);
  const root = new THREE.Color(0x1c1214);
  const tip = new THREE.Color(0xd9c9a8);
  const geo = taperedSweep(curve, (t) => radius * (1 - t) + 0.0008, (t, c) => c.copy(root).lerp(tip, t * t), 20, 9);
  return new THREE.Mesh(geo, DEMON_HORN);
}

// 스프레이의 "악마 스프레이" 스킨(레전드, 사용자 요청 — 뒤에 "훨씬 고퀄하게") — 총 자체가 살아 있는 짐승이다. 총열은 벌어진 입의 머리이고 아래턱이 따로 움직여 쏠 때마다 벌어졌다 닫힌다. 몸통은 근육처럼 부풀어 뒤가 뿔 달린
// 악마의 얼굴로 이어지고, 옆구리는 갈비뼈가 감는다. 갈비뼈 사이의 불빛이 남은 탄을 보여 주고, 왼쪽 옆구리에 작은 해골이 사슬로 매달려 있다. 쇠의 금 사이로 용암이 흐르고(demonSculpt.js) 입에서 용암이 뚝뚝 떨어진다.
// 재장전(꺾어 열기)과 쥐는 자리는 스프레이와 같다. 조각의 원본은 demonSculptBake.js다.
function makeDemonSpray() {
  const sculpt = demonGunSculpt();
  const low = demonGunSculptLow();
  const heat = { uLavaTime: { value: 0 }, uLavaHeat: { value: 1 } };
  const env = studioEnv();
  const metal = { color: 0x3a2f33, metalness: 0.9, roughness: 0.38, envMap: env, envMapIntensity: 1.3 };
  const iron = lavaMaterial({ ...metal, vertexColors: true }, heat, { scale: 46, width: 0.045, lo: 0.48, hi: 0.62 });
  const bone = lavaMaterial({ color: 0xc9b083, metalness: 0, roughness: 0.56, envMap: env, envMapIntensity: 0.5 }, heat, { scale: 62, width: 0.035, lo: 0.56, hi: 0.72, grain: true });
  const plain = new THREE.MeshStandardMaterial(metal);
  const gold = new THREE.MeshStandardMaterial({ color: 0xcf9d45, metalness: 1, roughness: 0.26, envMap: env, envMapIntensity: 1.6 });
  const lava = lavaFlowMaterial(heat);
  const g = new THREE.Group();
  const v = (x, y, z) => new THREE.Vector3(x, y, z);
  const glowEye = (parent, x, y, z, size) => {
    // 까만 구멍은 겉면 안쪽에 묻는다 — 겉에 얹으면 검은 공이 튀어나온 것처럼 보인다(찍어 보고 바꿨다).
    const facing = z > 0 ? 1 : -1;
    const socket = new THREE.Mesh(new THREE.SphereGeometry(size * 4, 12, 8), RPG_SOOT);
    socket.position.set(x, y, z - facing * size * 4.1);
    parent.add(socket);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(size, 10, 8), LAVA_HOT);
    eye.position.set(x, y, z + facing * size * 0.4);
    parent.add(eye);
    return eye;
  };

  g.add(new THREE.Mesh(sculpt.sprayBody, iron));

  // 뒷면의 얼굴 — 1인칭에서 가장 크게 보인다. 금테 두른 큰 뿔, 가늘게 타는 눈, 입속의 용암과 어금니.
  const faceEyes = [];
  for (const side of [-1, 1]) {
    g.add(demonHorn([v(side * 0.042, 0.048, 0.016), v(side * 0.072, 0.074, 0.016), v(side * 0.09, 0.108, 0.05), v(side * 0.074, 0.138, 0.094)], 0.0172));
    const collar = ring(0.0172, 0.0034, gold, { seg: 22, tubeSeg: 8 });
    collar.position.set(side * 0.048, 0.053, 0.016);
    collar.rotation.set(Math.PI / 2, 0, side * -0.74);
    g.add(collar);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.0098, 14, 10), DEMON_GLOW);
    eye.position.set(side * 0.024, 0.0165, 0.0668);
    eye.scale.set(1.3, 0.42, 0.6);
    eye.rotation.z = side * 0.35;
    g.add(eye);
    faceEyes.push(eye);
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.0098, 12, 8), LAVA_HOT);
    core.position.set(side * 0.024, 0.0165, 0.0684);
    core.scale.set(0.8, 0.14, 0.5);
    core.rotation.z = side * 0.35;
    g.add(core);
    for (const [x, len] of [[0.0192, 0.024], [0.0078, 0.014]]) {
      const fang = new THREE.Mesh(new THREE.ConeGeometry(0.005, len, 8), DEMON_BONE);
      fang.rotation.x = Math.PI;
      fang.position.set(side * x, -0.0155 - len / 2, 0.0715);
      g.add(fang);
    }
    const under = new THREE.Mesh(new THREE.ConeGeometry(0.0044, 0.016, 8), DEMON_BONE);
    under.position.set(side * 0.0132, -0.0325 + 0.002, 0.0715);
    g.add(under);
    const stud = new THREE.Mesh(new THREE.SphereGeometry(0.0034, 10, 8), gold);
    stud.position.set(side * 0.05, -0.012, 0.05);
    g.add(stud);
  }
  g.add(box(0.05, 0.0145, 0.002, lava, 0, -0.024, 0.0585)); // 입속

  // 갈비뼈 사이의 불빛 — 남은 탄이다.
  const ribLights = [];
  for (let i = 0; i < 5; i++) {
    const z = -0.125 + i * 0.033 + 0.0172;
    const pair = [-1, 1].map((side) => {
      const light = box(0.003, 0.04, 0.0078, lava, side * 0.0598, 0.0035, z);
      g.add(light);
      return light;
    });
    ribLights.push(pair);
  }

  // 총열 — 짐승의 머리. 경첩이 원점이다.
  const barrel = new THREE.Group();
  barrel.position.set(0, -0.03, -0.12);
  barrel.add(new THREE.Mesh(sculpt.sprayHead, iron));
  const HINGE = [0, 0.012, -0.085];
  const jaw = new THREE.Group();
  jaw.position.set(...HINGE);
  const jawMesh = new THREE.Mesh(sculpt.sprayJaw, iron);
  jawMesh.position.set(-HINGE[0], -HINGE[1], -HINGE[2]);
  jaw.add(jawMesh);
  barrel.add(jaw);
  const throat = new THREE.Mesh(new THREE.CircleGeometry(0.036, 20), lava);
  throat.position.set(0, 0.03, -0.142);
  throat.rotation.y = Math.PI;
  throat.scale.y = 0.62;
  barrel.add(throat);
  for (let i = -4; i <= 4; i++) {
    const x = i * 0.0098;
    const curve = (x / 0.05) ** 2 * 0.075;
    const fang = Math.abs(i) === 3;
    const up = new THREE.Mesh(new THREE.ConeGeometry(fang ? 0.0056 : 0.0042, fang ? 0.03 : 0.017, 7), DEMON_BONE);
    up.rotation.x = Math.PI;
    up.position.set(x, 0.04 - (fang ? 0.015 : 0.0085), -0.238 + curve);
    barrel.add(up);
    if (Math.abs(i) < 4) {
      const down = new THREE.Mesh(new THREE.ConeGeometry(fang ? 0.0048 : 0.0036, fang ? 0.022 : 0.013, 7), DEMON_BONE);
      down.position.set(x * 0.9 - HINGE[0], 0.006 + (fang ? 0.011 : 0.0065) - HINGE[1], -0.226 + curve * 0.9 - HINGE[2]);
      jaw.add(down);
    }
  }
  const headEyes = [-1, 1].map((side) => glowEye(barrel, side * 0.033, 0.074, -0.128, 0.0036));
  for (const side of [-1, 1]) {
    barrel.add(demonHorn([v(side * 0.03, 0.084, -0.1), v(side * 0.05, 0.102, -0.06), v(side * 0.056, 0.114, -0.016), v(side * 0.048, 0.12, 0.02)], 0.0095));
  }
  for (const [r, z] of [[0.0502, 0.046], [0.0492, -0.044]]) barrel.add(ring(r, 0.0036, gold, { y: 0.042, z, seg: 30, tubeSeg: 8 }));
  g.add(barrel);
  g.add(cyl(0.012, 0.012, 0.128, gold, { y: -0.03, z: -0.12, axis: "x", seg: 14 }));

  // 왼쪽 옆구리에 매달린 작은 해골과 사슬 — 쏘면 흔들린다.
  const charm = new THREE.Group();
  charm.position.set(-0.086, -0.012, -0.05);
  charm.rotation.y = -0.93; // 얼굴이 왼쪽 뒤를 본다 — 1인칭에서 눈이 보여야 한다
  charm.scale.setScalar(0.56);
  charm.add(new THREE.Mesh(low.skull, bone), new THREE.Mesh(low.cap, bone), new THREE.Mesh(low.jaw, bone));
  const charmEyes = [-1, 1].map((side) => glowEye(charm, side * 0.0225, -0.0065, 0.05, 0.0036));
  g.add(charm);
  const chain = sagChain(v(-0.064, 0.03, -0.09), v(-0.062, 0.028, -0.012), 0.026, 11, gold);
  g.add(chain.mesh);

  g.add(triggerGroup(plain, 0, -0.058, -0.01));
  const grip = pistolGrip(plain, 0, -0.125, 0.056, { w: 0.054, h: 0.135, d: 0.072, tilt: 0.3, grooves: 0 });
  for (let i = 0; i < 4; i++) grip.add(box(0.058, 0.009, 0.076, DEMON_BONE, 0, 0.044 - i * 0.03, 0)); // 뼈를 감은 손잡이
  g.add(grip);
  g.add(makeHand(0, -0.1, 0.07, 0.3));

  // 재장전 소품 — 쇠 띠를 두른 용암 약통.
  const shell = new THREE.Group();
  shell.add(cyl(0.021, 0.021, 0.06, lava, { seg: 14 }));
  for (const z of [-0.018, 0.012]) shell.add(ring(0.0218, 0.0028, plain, { z, seg: 18, tubeSeg: 6 }));
  shell.add(cyl(0.023, 0.023, 0.014, gold, { z: 0.034, seg: 16 }));
  reloadProp(shell);
  g.add(shell);
  const reloadHand = reloadProp(makeHand(0, 0, 0, 0));
  g.add(reloadHand);

  const embers = voidWisps(barrel, 6, (out, t, seed) => {
    out.set(Math.sin(seed + t * 6) * 0.024, 0.066 + t * 0.09, -0.21 - Math.cos(seed) * 0.03);
  }, 0xff6a2a);
  // 입에서 떨어지는 용암 방울과 쏠 때 튀는 불티.
  const drips = Array.from({ length: 6 }, () => ({ sprite: fxSprite(g, 0xff8a2e), vel: new THREE.Vector3(), life: 0 }));
  const spit = Array.from({ length: 12 }, () => ({ sprite: fxSprite(g, 0xffb04a), vel: new THREE.Vector3(), life: 0 }));
  const flames = Array.from({ length: 16 }, () => fxSprite(g, 0xff7a2a));
  const shellFire = fxSprite(shell, 0xff8a2a);
  const snapRing = fxRing(g, 0xffa040, 0.76);
  const snapFlare = fxSprite(g, 0xffc04a);
  const chamberAt = new THREE.Vector3();
  const MOUTH = new THREE.Vector3(0, 0.002, -0.35);
  const hot = new THREE.Color(0xff8a2e); // 가산 혼합이라 겹치면 밝아진다 — 처음부터 진한 주황으로 둬야 희게 타지 않는다
  const cool = new THREE.Color(0xa81208);
  const eyesAll = [...headEyes, ...charmEyes];
  const blaze = (k) => {
    for (const eye of faceEyes) eye.scale.set(1.3 + k * 0.5, 0.42 + k * 0.6, 0.6);
    for (const eye of eyesAll) eye.scale.setScalar(1 + k * 1.2);
  };
  let roar = 0;
  let refill = 0;
  let wake = 1; // 꺼낸 뒤 흐른 비율(1이면 쉬는 중)
  const DRAW = 0.62;
  let flare = 0;
  let bite = 1;
  let time = 0;
  let level = 1;
  let shown = 1;
  let swing = 0;
  let swingV = 0;
  const swingQ = new THREE.Quaternion();
  function letDrip(d) {
    d.life = 0.5 + Math.random() * 0.3;
    d.sprite.visible = true;
    d.sprite.position.set(MOUTH.x + (Math.random() - 0.5) * 0.05, MOUTH.y - 0.02, MOUTH.z + 0.03 + Math.random() * 0.04);
    d.sprite.scale.setScalar(0.007 + Math.random() * 0.006);
    d.vel.set(0, -0.02, 0);
    d.sprite.material.opacity = 1;
  }
  function onRelease() {
    flare = 1;
    bite = 0;
    swingV += 3.6;
    spit.forEach((s) => {
      s.life = 0.22 + Math.random() * 0.2;
      s.sprite.visible = true;
      s.sprite.position.copy(MOUTH);
      s.vel.set((Math.random() - 0.5) * 0.7, (Math.random() - 0.35) * 0.5, -0.9 - Math.random() * 1.2);
      s.sprite.scale.setScalar(0.01 + Math.random() * 0.014);
    });
    for (const d of drips) if (d.life <= 0) letDrip(d);
  }
  function onDraw() { wake = 0; }
  function setAmmo(n) { level = Math.min(1, Math.max(0, n / WEAPONS.spray.maxAmmo)); }
  function animate(dt) {
    embers(dt);
    time += dt;
    flare = Math.max(0, flare - dt * 3);
    bite = Math.min(1, bite + dt / 0.34);
    const chew = Math.sin(bite * Math.PI);
    heat.uLavaTime.value = time;
    heat.uLavaHeat.value = (0.5 + 0.5 * shown) * (0.82 + Math.sin(time * 2.2) * 0.12 + Math.sin(time * 7.3) * 0.06) + flare * 1.4 + roar * 1.4;
    jaw.rotation.x = -Math.max(chew * 0.55, roar * 0.42);
    if (wake >= 1 && !roar) blaze(flare);
    shown += (Math.max(level, refill) - shown) * Math.min(1, dt * 8);
    ribLights.forEach((pair, i) => {
      const on = shown * 5 > i + 0.05; // 앞쪽 불부터 꺼진다
      pair[0].visible = pair[1].visible = on;
    });
    swingV += (-swing * 80 - swingV * 4) * dt;
    swing += swingV * dt;
    charm.rotation.z = swing * 0.8 + Math.sin(time * 1.4) * 0.03;
    chain.mesh.quaternion.copy(swingQ.setFromAxisAngle(chain.axis, swing + Math.sin(time * 1.4) * 0.05));
    for (const s of spit) {
      if (s.life <= 0) continue;
      s.life -= dt;
      s.vel.y -= 2.4 * dt;
      s.sprite.position.addScaledVector(s.vel, dt);
      s.sprite.visible = s.life > 0;
    }
    for (const d of drips) {
      if (d.life <= 0) continue;
      d.life -= dt;
      d.vel.y -= 1.1 * dt;
      d.sprite.position.addScaledVector(d.vel, dt);
      d.sprite.material.opacity = Math.min(1, d.life * 4);
      d.sprite.visible = d.life > 0;
    }
    if (flare <= 0 && Math.random() < dt * 0.7) { // 쉬는 동안에도 가끔 한 방울 떨어진다
      const free = drips.find((d) => d.life <= 0);
      if (free) letDrip(free);
    }
    // 꺼낼 때(레전드) — 턱을 벌려 불을 뿜고 "쾅" 하고 다문다. 불과 섬광은 재장전의 그림을 짧게 압축해 쓴다.
    if (wake < 1) {
      wake = Math.min(1, wake + dt / DRAW);
      if (wake >= 1) {
        endCharge();
        barrel.rotation.x = 0;
        return;
      }
      barrel.rotation.x = -0.5 * fxRamp(wake, 0, 0.3) * (1 - fxRamp(wake, 0.5, 0.58));
      burn(0.06 + wake * 0.9);
    }
  }
  function reset() {
    wake = 1;
    bite = 1;
    endCharge();
    barrel.rotation.x = 0;
    jaw.rotation.x = 0;
    swing = swingV = 0;
    for (const s of [...spit, ...drips]) {
      s.life = 0;
      s.sprite.visible = false;
    }
  }

  // 재장전(레전드) — 턱이 열리면 약실에서 지옥불이 뿜어져 나오고, 불붙은 탄을 물리면 턱이 닫히며 총구로 불꽃이 터진다.
  const burn = (p) => {
    chamberAt.set(0, 0.04, 0.07).applyEuler(barrel.rotation).add(barrel.position);
    const burning = p > 0.05 && p < 0.8;
    roar = fxRamp(p, 0.05, 0.16) * (1 - fxRamp(p, 0.72, 0.8));
    flames.forEach((flame, i) => {
      flame.visible = burning;
      if (!burning) return;
      const k = (p * 6 + i / flames.length) % 1;
      flame.position.set(
        chamberAt.x + Math.sin(i * 2.4) * 0.03 * (1 + k),
        chamberAt.y + k * 0.22,
        chamberAt.z + Math.cos(i * 1.7) * 0.03 * (1 + k),
      );
      flame.scale.setScalar((0.04 + Math.sin(k * Math.PI) * 0.09) * (0.6 + roar * 0.9));
      flame.material.color.copy(hot).lerp(cool, k);
      flame.material.opacity = (1 - k) * roar * 0.5;
    });
    shellFire.visible = true;
    shellFire.position.set(0, 0, -0.03);
    shellFire.scale.setScalar(0.07 + Math.random() * 0.03);
    const snap = fxRamp(p, 0.79, 0.95);
    snapRing.visible = snapFlare.visible = snap > 0 && snap < 1;
    if (snapRing.visible) {
      snapRing.position.copy(MOUTH);
      snapRing.scale.setScalar(0.03 + snap * 0.3);
      snapRing.material.opacity = (1 - snap) * 0.95;
      snapFlare.position.copy(MOUTH);
      snapFlare.scale.setScalar(0.08 + Math.sin(snap * Math.PI) * 0.46);
    }
    blaze(Math.max(roar * 0.6, snap > 0 ? 1 - snap : 0));
  };
  const charge = (p) => {
    burn(p);
    refill = fxRamp(p, 0.5, 0.58); // 탄이 물리면 갈비뼈 불이 차오른다
  };
  const endCharge = () => {
    for (const fx of [...flames, shellFire, snapRing, snapFlare]) fx.visible = false;
    roar = 0;
    refill = 0;
    blaze(0);
  };

  return {
    group: g, muzzleZ: -0.35, muzzleY: 0.002, flashColor: 0xff5a24, flashScale: 0.8, onRelease, onDraw, animate, reset, setAmmo,
    reload: {
      style: "break", barrel, reloadHand, shell, chamber: [0, 0.04, 0.07], shellInHand: [-0.006, -0.05, 0.04], holdRot: [0.7, 0, 0.3],
      charge, endCharge,
      events: [[0.03, "mawOpen"], [0.08, "hellBelch"], [0.17, "caseEject"], [0.5, "shellBurn"], [0.79, "mawSnap"]],
    },
  };
}

// 핸드건 한 자루(손 없이)를 x축으로 offset만큼 밀어 만든다 — 더블 핸드건이 똑같은 걸
// 좌우로 하나씩 든 모양이라, 이 조각을 두 번 찍어 쓴다. group과 별개로 mag을 함께 돌려줘야
// 더블 핸드건 쪽에서 양쪽 탄창을 각각 재장전 애니메이션에 물릴 수 있다. 기본 핸드건보다
// 조금 작게 잡되 세레이션·배출구·가늠쇠 같은 디테일은 같이 가져간다.
function makePistolBody(offsetX) {
  const g = new THREE.Group();
  g.position.x = offsetX; // 총 한 자루의 중심 — 재장전 때 이 점을 축으로 기울고 내려간다
  const slide = new THREE.Group();
  slide.add(roundedBox(0.052, 0.054, 0.22, 0.012, METAL, 0, 0, -0.05));
  for (let i = 0; i < 4; i++) {
    slide.add(box(0.054, 0.005, 0.007, BLUED, 0, 0, 0.018 + i * 0.013));
  }
  slide.add(box(0.014, 0.018, 0.04, BLUED, 0.027, 0.01, -0.03)); // 배출구
  slide.add(box(0.008, 0.014, 0.01, STEEL, 0, 0.038, -0.13)); // 가늠쇠
  g.add(slide);
  g.add(cyl(0.011, 0.011, 0.08, BLUED, { y: -0.006, z: -0.19 }));
  g.add(cyl(0.007, 0.007, 0.084, DARK, { y: -0.006, z: -0.19, seg: 14 }));
  g.add(box(0.016, 0.02, 0.012, BLUED, 0, 0.03, 0.06)); // 해머
  g.add(triggerGroup(BLUED, 0, -0.05, 0.0, 0.85));
  g.add(pistolGrip(POLY, 0, -0.12, 0.04, { w: 0.048, h: 0.15, d: 0.075, tilt: 0.28 }));
  // 그립 속 긴 탄창(바닥판만 살짝 보인다) — 핸드건과 같은 이유로 바닥 조각에서 바꿨다.
  const mag = magazine(0.036, 0.14, 0.058, MAG_COL, { ribs: 3 });
  mag.rotation.x = 0.28;
  mag.position.set(0, -0.1344, 0.0359);
  g.add(mag);
  g.add(makeHand(0, -0.1, 0.05, 0.28)); // 이 총을 쥔 손 — 총과 함께 움직인다
  return { group: g, mag, slide };
}

// "쌍권총" — 작은 핸드건 두 자루를 양손에 하나씩 쥔 모양으로, 한 손으로 드는 핸드건과
// 생김새로 구분되게 한다. barrels에 각 총의 그룹(독립적으로 살짝 젖혀지는 반동용)과 총구
// 위치를 따로 담아, 왼쪽/오른쪽이 번갈아 발사되는 걸 표현할 수 있게 한다.
function makeDualPistols(makeBody) {
  const g = new THREE.Group();
  const left = makeBody(-0.1);
  const right = makeBody(0.1);
  g.add(left.group);
  g.add(right.group);
  return {
    group: g,
    muzzleZ: -0.29,
    barrels: [
      { group: left.group, muzzle: { x: -0.1, y: 0.01, z: -0.29 } },
      { group: right.group, muzzle: { x: 0.1, y: 0.01, z: -0.29 } },
    ],
    reload: { style: "dual", pistols: [left, right] },
  };
}

function makeDoubleHandgun() {
  return makeDualPistols(makePistolBody);
}

// 쌍권총 스킨의 "총알" — 총구 화염 대신 총구에서 앞으로 뻗어 나가는 짧은 줄기(물줄기·에너지 탄).
// 왼쪽·오른쪽이 번갈아 나간다(viewmodel의 nextBarrel과 같은 순서 — reset이 함께 처음으로 되돌린다).
function addShotStreaks(model, { material, length, radius, life, flashColor }, mounts = model.barrels) {
  const streaks = mounts.map((barrel) => {
    const geo = new THREE.CylinderGeometry(radius * 0.45, radius, length, 10);
    geo.translate(0, length / 2, 0); // 밑동이 총구 — 늘이면 앞으로 뻗는다
    const mesh = new THREE.Mesh(geo, material);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(0, barrel.muzzle.y, barrel.muzzle.z);
    mesh.visible = false;
    mesh.userData.reloadProp = true; // 숨겨 둬도 상점 그림의 크기 계산에 들어가므로 뗀다
    barrel.group.add(mesh);
    return { mesh, t: -1, z: barrel.muzzle.z };
  });
  let next = 0;
  model.flashColor = flashColor;
  model.onRelease = () => {
    streaks[next].t = 0;
    next = (next + 1) % streaks.length;
  };
  const animateBody = model.animate;
  model.animate = (dt) => {
    animateBody?.(dt);
    for (const s of streaks) {
      if (s.t < 0) continue;
      s.t += dt / life;
      if (s.t >= 1) {
        s.t = -1;
        s.mesh.visible = false;
        continue;
      }
      s.mesh.visible = true;
      s.mesh.scale.y = Math.min(1, s.t * 3.5);
      s.mesh.position.z = s.z - s.t * s.t * length * 1.3;
    }
  };
  model.reset = () => {
    next = 0;
    for (const s of streaks) {
      s.t = -1;
      s.mesh.visible = false;
    }
  };
  return model;
}

// 더블 물총 — 쌍권총과 쥐는 자리·탄창 자리는 같고, 재장전 때 갈아 끼우는 탄창이 물통이다. 위에 물이
// 찰랑이는 둥근 물탱크가 얹혀 있고 가느다란 노란 노즐로 쏜다.
function makeWaterPistol(offsetX) {
  const g = new THREE.Group();
  g.position.x = offsetX;
  const slide = new THREE.Group(); // 윗덮개 — 재장전 때 뒤로 밀리는 펌프 손잡이
  slide.add(roundedBox(0.056, 0.048, 0.2, 0.02, WATER_ORANGE, 0, -0.002, -0.05));
  for (let i = 0; i < 3; i++) slide.add(box(0.058, 0.03, 0.006, WATER_YELLOW, 0, -0.002, 0.012 + i * 0.016));
  slide.add(roundedBox(0.04, 0.032, 0.006, 0.008, WATER_BLUE, 0, -0.002, 0.051)); // 뒤 덮개
  g.add(slide);
  g.add(lathe([
    [0, -0.29], [0.0045, -0.288], [0.006, -0.27], [0.0095, -0.255, true], [0.0125, -0.252], [0.0125, -0.235, true],
    [0.0085, -0.232, true], [0.0085, -0.2], [0.02, -0.17], [0.024, -0.13],
  ], WATER_YELLOW, { y: 0.01 })); // 노즐
  // 물탱크 — 투명한 공 + 그 안에서 찰랑이는 물.
  const tankY = 0.058;
  g.add(lathe([
    [0.004, -0.098], [0.022, -0.09], [0.031, -0.058], [0.032, -0.02], [0.028, 0.012], [0.012, 0.03], [0.004, 0.032],
  ], WATER_TANK, { y: tankY, seg: 24 }));
  const water = lathe([
    [0.003, -0.09], [0.019, -0.083], [0.027, -0.056], [0.0275, -0.022], [0.024, 0.006], [0.008, 0.022],
  ], WATER_FILL, { y: tankY - 0.004, seg: 20 });
  g.add(water);
  g.add(cyl(0.007, 0.009, 0.02, WATER_BLUE, { y: tankY - 0.002, z: 0.036, seg: 12 })); // 물 넣는 마개
  g.add(box(0.03, 0.012, 0.06, WATER_BLUE, 0, 0.025, -0.03)); // 탱크 받침
  g.add(triggerGroup(WATER_YELLOW, 0, -0.05, 0.0, 0.85));
  g.add(pistolGrip(WATER_BLUE, 0, -0.12, 0.04, { w: 0.048, h: 0.15, d: 0.075, tilt: 0.28 }));
  // 탄창 자리의 물통 — 재장전 때 쑥 빠지고 새 물통이 들어온다.
  const mag = new THREE.Group();
  mag.add(roundedBox(0.04, 0.15, 0.062, 0.014, WATER_TANK));
  mag.add(roundedBox(0.03, 0.128, 0.05, 0.01, WATER_FILL, 0, -0.004, 0));
  mag.add(box(0.044, 0.01, 0.066, WATER_ORANGE, 0, -0.078, 0));
  mag.rotation.x = 0.28;
  mag.position.set(0, -0.15, 0.03);
  g.add(mag);
  g.add(makeHand(0, -0.1, 0.05, 0.28));
  return { group: g, mag, slide, water };
}

function makeDualWaterGun() {
  const bodies = [];
  const model = makeDualPistols((x) => {
    const pistol = makeWaterPistol(x);
    bodies.push(pistol);
    return pistol;
  });
  let wave = 0;
  model.animate = (dt) => { // 찰랑임 — 총이 움직이지 않아도 물은 살아 있어 보인다
    wave += dt * 5;
    bodies.forEach((p, i) => { p.water.rotation.z = Math.sin(wave + i) * 0.1; });
  };
  return addShotStreaks(model, { material: WATER_JET, length: 0.9, radius: 0.012, life: 0.13, flashColor: 0x9fdcff });
}

// 에너지 피스톨 — 슬라이드 대신 흰 외장을 두른 미래형 권총. 총구는 앞으로 뻗은 두 날 사이의 빛나는
// 고리 셋이고, 탄창은 끝이 빛나는 에너지 셀이다. 총알 대신 빛줄기를 쏜다.
function makeEnergyPistol(offsetX) {
  const g = new THREE.Group();
  g.position.x = offsetX;
  const slide = new THREE.Group();
  slide.add(roundedBox(0.05, 0.05, 0.24, 0.014, ENERGY_SHELL, 0, 0.002, -0.06));
  slide.add(box(0.052, 0.012, 0.19, ENERGY_DARK, 0, -0.006, -0.06));
  slide.add(box(0.0535, 0.004, 0.16, ENERGY_GLOW, 0, -0.006, -0.06));
  // 윗면·뒷면의 빛 — 1인칭에서는 총의 위와 뒤만 보이므로 여기에 있어야 "에너지 총"으로 읽힌다.
  slide.add(box(0.024, 0.004, 0.17, ENERGY_DARK, 0, 0.0275, -0.07));
  slide.add(box(0.008, 0.005, 0.15, ENERGY_GLOW, 0, 0.0285, -0.07));
  slide.add(box(0.036, 0.034, 0.004, ENERGY_DARK, 0, 0.002, 0.0605));
  const bars = []; // 뒷면의 에너지 눈금 — 재장전 때 꺼졌다가 한 칸씩 찬다(addEnergyCharge)
  for (let i = 0; i < 3; i++) {
    const bar = box(0.026, 0.005, 0.002, ENERGY_GLOW, 0, -0.008 + i * 0.01, 0.0632);
    slide.add(bar);
    bars.push(bar);
  }
  g.add(slide);
  g.add(cyl(0.012, 0.014, 0.12, ENERGY_DARK, { y: 0.002, z: -0.22, seg: 14 })); // 속 총열
  for (const side of [-1, 1]) {
    g.add(roundedBox(0.022, 0.009, 0.11, 0.004, ENERGY_SHELL, 0, 0.002 + side * 0.026, -0.235)); // 앞으로 뻗은 두 날
  }
  [-0.205, -0.24, -0.275].forEach((rz, i) => {
    g.add(ring(0.021 - i * 0.003, 0.0026, ENERGY_GLOW, { y: 0.002, z: rz, seg: 20 }));
  });
  g.add(cyl(0.007, 0.007, 0.004, ENERGY_GLOW, { y: 0.002, z: -0.282, seg: 14 }));
  g.add(triggerGroup(ENERGY_DARK, 0, -0.05, 0.0, 0.85));
  g.add(pistolGrip(ENERGY_DARK, 0, -0.12, 0.04, { w: 0.048, h: 0.15, d: 0.075, tilt: 0.28 }));
  // 에너지 셀 — 재장전 때 갈아 끼운다.
  const mag = new THREE.Group();
  mag.add(roundedBox(0.04, 0.15, 0.062, 0.012, ENERGY_SHELL));
  mag.add(box(0.044, 0.008, 0.066, ENERGY_GLOW, 0, -0.058, 0));
  mag.add(box(0.044, 0.012, 0.066, ENERGY_DARK, 0, -0.074, 0));
  mag.rotation.x = 0.28;
  mag.position.set(0, -0.15, 0.03);
  g.add(mag);
  g.add(makeHand(0, -0.1, 0.05, 0.28));
  return { group: g, mag, slide, bars };
}

// 더블 핸드건의 "공허 핸드건" 스킨 — 흑요석 슬라이드에 보랏빛 금이 달리고, 앞으로 뻗은 두 발톱 사이에 작은 검은 구슬이
// 떠 있다. 탄창은 끝이 빛나는 공허 셀이다. 총알 대신 보라색 빛줄기를 쏜다. 쥐는 자리와 재장전은 더블 핸드건과 같다.
function makeVoidPistol(offsetX) {
  const g = new THREE.Group();
  g.position.x = offsetX;
  const slide = new THREE.Group();
  slide.add(roundedBox(0.05, 0.05, 0.24, 0.012, VOID_SHELL, 0, 0.002, -0.06));
  slide.add(box(0.0535, 0.0036, 0.18, VOID_GLOW, 0, -0.008, -0.06));
  // 윗면·뒷면의 빛 — 1인칭에서는 총의 위와 뒤만 보인다.
  slide.add(box(0.024, 0.004, 0.17, VOID_TRIM, 0, 0.0275, -0.07));
  slide.add(box(0.006, 0.005, 0.15, VOID_GLOW, 0, 0.0285, -0.07));
  slide.add(box(0.036, 0.034, 0.004, VOID_TRIM, 0, 0.002, 0.0605));
  for (const lean of [-0.72, 0.72]) { // 뒷면의 X자 금
    const crack = box(0.0036, 0.03, 0.002, VOID_GLOW, 0, 0.002, 0.0632);
    crack.rotation.z = lean;
    slide.add(crack);
  }
  g.add(slide);
  g.add(cyl(0.012, 0.014, 0.08, VOID_SHELL, { y: 0.002, z: -0.205, seg: 8 }));
  // 두 발톱 — 위아래로 벌어졌다가 구슬 앞에서 다시 모인다.
  const dark = new THREE.Color(0x2e2547);
  const lit = new THREE.Color(0xd6a4ff);
  for (const side of [-1, 1]) {
    const at = (r, z) => new THREE.Vector3(0, 0.002 + side * r, z);
    const curve = new THREE.CatmullRomCurve3([at(0.012, -0.19), at(0.034, -0.215), at(0.038, -0.25), at(0.026, -0.28), at(0.01, -0.292)]);
    const geo = taperedSweep(curve, (t) => 0.0066 * (1 - t) + 0.0009, (t, c) => c.copy(dark).lerp(lit, t * t), 18, 6);
    g.add(new THREE.Mesh(geo, VOID_CLAW));
  }
  const orb = voidOrb(0.021);
  orb.group.position.set(0, 0.002, -0.25);
  g.add(orb.group);
  g.add(triggerGroup(VOID_TRIM, 0, -0.05, 0.0, 0.85));
  g.add(pistolGrip(VOID_SHELL, 0, -0.12, 0.04, { w: 0.048, h: 0.15, d: 0.075, tilt: 0.28 }));
  // 공허 셀 — 재장전 때 갈아 끼운다.
  const mag = new THREE.Group();
  mag.add(roundedBox(0.04, 0.15, 0.062, 0.012, VOID_TRIM));
  mag.add(box(0.044, 0.008, 0.066, VOID_GLOW, 0, -0.058, 0));
  mag.add(box(0.044, 0.012, 0.066, VOID_SHELL, 0, -0.074, 0));
  mag.rotation.x = 0.28;
  mag.position.set(0, -0.15, 0.03);
  g.add(mag);
  g.add(makeHand(0, -0.1, 0.05, 0.28));
  return { group: g, mag, slide, orb };
}

// 공허 핸드건의 재장전에서 움직이는 것들 — 총 앞 허공의 검은 틈, 틈에서 총구로 흘러가는 입자, 꺼졌다 다시 차오르는
// 구슬. 진행률(0~1)을 받아 그린다(src/reloadAnim.js의 voidRift가 부른다).
function addVoidRift(model) {
  const g = model.group;
  const { pistols } = model.reload;
  const RIFT = new THREE.Vector3(0, 0.075, -0.46);

  // 틈 — 세로로 찢어진 들쭉날쭉한 윤곽. 검은 속 + 그보다 큰 보라 테두리 + 뒤의 번짐.
  const tear = new THREE.Shape();
  const outline = [[0, 1], [0.3, 0.46], [0.2, 0.12], [0.42, -0.2], [0.14, -0.5], [0, -1], [-0.2, -0.42], [-0.12, -0.08], [-0.4, 0.18], [-0.16, 0.52]];
  outline.forEach(([x, y], i) => (i ? tear.lineTo(x, y) : tear.moveTo(x, y)));
  tear.closePath();
  const tearGeo = new THREE.ShapeGeometry(tear);
  const rift = new THREE.Group();
  rift.position.copy(RIFT);
  rift.visible = false;
  rift.userData.reloadProp = true;
  g.add(rift);
  const haloTex = softPuffTexture();
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: haloTex, color: 0x8a3dff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  glow.scale.set(5, 3.4, 1);
  rift.add(glow);
  const rim = new THREE.Mesh(tearGeo, new THREE.MeshBasicMaterial({
    color: 0xd6a4ff, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
  }));
  rim.scale.set(1.42, 1.14, 1);
  rim.position.z = -0.001;
  rift.add(rim);
  rift.add(new THREE.Mesh(tearGeo, new THREE.MeshBasicMaterial({ color: 0x030106, side: THREE.DoubleSide })));

  // 틈이 닫힐 때의 충격파.
  const waveMat = new THREE.MeshBasicMaterial({
    color: 0xc98bff, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
  });
  const wave = new THREE.Mesh(new THREE.RingGeometry(0.86, 1, 48), waveMat);
  wave.position.copy(RIFT);
  wave.visible = false;
  wave.userData.reloadProp = true;
  g.add(wave);

  // 입자 — 틈에서 나와 나선을 그리며 두 총구로 흘러간다.
  const motes = Array.from({ length: 16 }, (_, i) => {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: haloTex, color: i % 3 ? 0xb06bff : 0xffffff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    }));
    sprite.visible = false;
    sprite.userData.reloadProp = true;
    g.add(sprite);
    return sprite;
  });

  const tips = [new THREE.Vector3(), new THREE.Vector3()];
  const ramp = (p, from, to) => Math.min(1, Math.max(0, (p - from) / (to - from)));
  const setOrbs = (size) => {
    for (const pistol of pistols) pistol.orb.group.scale.setScalar(Math.max(0.001, size));
  };

  model.reload.charge = (p) => {
    pistols.forEach((pistol, i) => tips[i].set(0, 0.002, -0.25).applyEuler(pistol.group.rotation).add(pistol.group.position));
    const open = ramp(p, 0.15, 0.3);
    const close = ramp(p, 0.71, 0.76);
    const width = open * (1 - close);

    // 구슬 — 쪼그라들어 꺼졌다가, 틈이 열린 동안 크게 차오르고, 닫힐 때 제 크기로 돌아온다.
    if (p < 0.12) setOrbs(1 - ramp(p, 0, 0.12));
    else if (p < 0.34) setOrbs(0);
    else if (p < 0.72) setOrbs(ramp(p, 0.34, 0.72) * 1.35);
    else setOrbs(1.35 - ramp(p, 0.72, 0.84) * 0.35);

    rift.visible = width > 0.01;
    if (rift.visible) {
      const tremble = 1 + Math.sin(p * 90) * 0.05;
      rift.scale.set(0.1 * width * tremble, 0.17 * Math.sqrt(width), 1);
      rift.rotation.z = Math.sin(p * 40) * 0.03;
      glow.material.opacity = 0.75 * width;
    }

    const flowing = p > 0.26 && p < 0.72;
    motes.forEach((mote, i) => {
      mote.visible = flowing;
      if (!flowing) return;
      const t = (p * 4.5 + i / motes.length) % 1;
      const a = t * 9 + i * 1.7;
      const r = Math.sin(t * Math.PI) * 0.026;
      mote.position.copy(RIFT).lerp(tips[i % 2], t);
      mote.position.x += Math.cos(a) * r;
      mote.position.y += Math.sin(a) * r;
      mote.scale.setScalar(0.011 + Math.sin(t * Math.PI) * 0.012);
      mote.material.opacity = Math.sin(t * Math.PI);
    });

    const blast = ramp(p, 0.72, 0.84);
    wave.visible = blast > 0 && blast < 1;
    if (wave.visible) {
      wave.scale.setScalar(0.02 + blast * 0.34);
      waveMat.opacity = (1 - blast) * 0.85;
    }
  };
  model.reload.endCharge = () => {
    rift.visible = false;
    wave.visible = false;
    for (const mote of motes) mote.visible = false;
    setOrbs(1);
  };
}

// 더블 핸드건의 "천사 피스톨" 스킨(레전드) 한 자루 — 상아색 슬라이드에 금 테, 나팔처럼 벌어진 금 총구. 바깥 옆구리에 깃털
// 날개가 접혀 있고 머리 위에 작은 후광이 떠 있다. 쥐는 자리·슬라이드·탄창은 더블 핸드건과 같다.
let angelFeather = null;
// 1인칭에서는 총의 뒷면만 보이는데 그쪽엔 빛이 안 든다 — 스스로 은은히 빛나게 해 희고 금빛으로 보이게 한다.
const PISTOL_IVORY = new THREE.MeshStandardMaterial({ color: 0xfff8ea, roughness: 0.4, metalness: 0.05, emissive: 0xffeed6, emissiveIntensity: 0.42 });
const PISTOL_GOLD = new THREE.MeshStandardMaterial({ color: 0xf0c860, roughness: 0.26, metalness: 0.6, emissive: 0xb07e1c, emissiveIntensity: 0.6 });
// 흩날리는 깃털 — 천사 피스톨과 천사 RPG가 함께 쓴다.
function looseFeathers(g, count) {
  const loose = Array.from({ length: count }, () => {
    const mesh = angelFeather(g, new THREE.Vector3(), new THREE.Vector3(0, 1, 0), 0.06, 0.03, new THREE.Vector3(0, 0, 1));
    mesh.visible = false;
    mesh.userData.reloadProp = true;
    return { mesh, t: 1, life: 1, vel: new THREE.Vector3(), spin: 0 };
  });
  let next = 0;
  return {
    shed(x, y, z, speed = 0.1) {
      const f = loose[next];
      next = (next + 1) % loose.length;
      f.t = 0;
      f.life = 0.8 + Math.random() * 0.7;
      f.mesh.position.set(x, y, z);
      f.mesh.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
      f.vel.set((Math.random() - 0.5) * speed, Math.random() * speed * 0.6, (Math.random() - 0.5) * speed);
      f.spin = (Math.random() - 0.5) * 4;
    },
    animate(dt) {
      for (const f of loose) {
        if (f.t >= 1) continue;
        f.t = Math.min(1, f.t + dt / f.life);
        f.mesh.visible = f.t < 1;
        f.mesh.position.addScaledVector(f.vel, dt);
        f.mesh.position.y -= dt * 0.07;
        f.mesh.position.x += Math.sin(f.t * 9 + f.spin) * dt * 0.04;
        f.mesh.rotation.z += f.spin * dt;
        const s = 1 - f.t ** 3;
        f.mesh.scale.set(0.034 * s, 0.06 * s, 1);
      }
    },
    clear() {
      for (const f of loose) {
        f.t = 1;
        f.mesh.visible = false;
      }
    },
  };
}

function makeAngelPistol(offsetX) {
  angelFeather ??= featherStamp();
  const outer = Math.sign(offsetX);
  const g = new THREE.Group();
  g.position.x = offsetX;
  const slide = new THREE.Group();
  slide.add(roundedBox(0.05, 0.05, 0.24, 0.012, PISTOL_IVORY, 0, 0.002, -0.06));
  slide.add(box(0.0515, 0.006, 0.21, PISTOL_GOLD, 0, 0.02, -0.06)); // 어깨의 금 테
  slide.add(box(0.0515, 0.004, 0.21, PISTOL_GOLD, 0, -0.016, -0.06));
  slide.add(box(0.022, 0.004, 0.2, PISTOL_GOLD, 0, 0.0275, -0.07)); // 윗면 — 1인칭에서 보이는 면
  slide.add(box(0.008, 0.005, 0.17, REAPER_HOT, 0, 0.0285, -0.07));
  for (let i = 0; i < 5; i++) slide.add(box(0.0525, 0.018, 0.0034, PISTOL_GOLD, 0, 0.002, 0.012 + i * 0.008)); // 뒤쪽 톱니
  for (const sx of [-1, 1]) { // 옆면의 덩굴무늬
    for (let i = 0; i < 3; i++) {
      slide.add(ring(0.0088, 0.0012, PISTOL_GOLD, { axis: "x", x: sx * 0.0255, y: 0.002, z: -0.13 + i * 0.043, seg: 16, tubeSeg: 5 }));
      slide.add(cyl(0.0024, 0.0024, 0.0012, PISTOL_GOLD, { axis: "x", x: sx * 0.0258, y: 0.002, z: -0.13 + i * 0.043, seg: 8 }));
    }
  }
  slide.add(box(0.038, 0.036, 0.004, PISTOL_GOLD, 0, 0.002, 0.0605)); // 뒷면 금판 — 가운데 빛나는 보석
  const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.0085), REAPER_HOT);
  gem.position.set(0, 0.002, 0.0645);
  slide.add(gem);
  g.add(slide);

  // 나팔 총구.
  g.add(cyl(0.0115, 0.0135, 0.1, PISTOL_GOLD, { y: 0.002, z: -0.22, seg: 16 }));
  g.add(lathe([
    [0.0135, -0.19], [0.015, -0.24], [0.02, -0.27], [0.03, -0.29], [0.0375, -0.298, true], [0.038, -0.303, true], [0.032, -0.303],
  ], PISTOL_GOLD, { y: 0.002, seg: 28 }));
  g.add(lathe([[0.032, -0.303], [0.02, -0.285], [0.01, -0.262], [0, -0.255]], PISTOL_IVORY, { y: 0.002, seg: 20 }));
  g.add(ring(0.0345, 0.0018, REAPER_HOT, { y: 0.002, z: -0.303, seg: 28, tubeSeg: 6 }));
  for (const rz of [-0.2, -0.235]) g.add(ring(0.0142, 0.0022, PISTOL_IVORY, { y: 0.002, z: rz, seg: 16, tubeSeg: 6 }));

  g.add(roundedBox(0.046, 0.03, 0.1, 0.01, PISTOL_IVORY, 0, -0.036, -0.075)); // 앞 프레임
  g.add(triggerGroup(PISTOL_GOLD, 0, -0.05, 0.0, 0.85));
  g.add(pistolGrip(PISTOL_IVORY, 0, -0.12, 0.04, { w: 0.048, h: 0.15, d: 0.075, tilt: 0.28, grooves: 0 }));
  const mag = new THREE.Group();
  mag.add(roundedBox(0.04, 0.15, 0.062, 0.012, PISTOL_IVORY));
  mag.add(box(0.044, 0.01, 0.066, PISTOL_GOLD, 0, -0.058, 0));
  mag.add(box(0.044, 0.012, 0.066, PISTOL_GOLD, 0, -0.074, 0));
  mag.rotation.x = 0.28;
  mag.position.set(0, -0.15, 0.03);
  g.add(mag);
  g.add(makeHand(0, -0.1, 0.05, 0.28));

  // 후광 — 뒤 가늠자 위에 떠 있다.
  const halo = new THREE.Group();
  halo.position.set(0, 0.068, 0.02);
  halo.add(ring(0.024, 0.0026, PISTOL_GOLD, { axis: "y", seg: 28, tubeSeg: 6 }));
  halo.add(ring(0.024, 0.0042, ANGEL_GLOW, { axis: "y", seg: 28, tubeSeg: 6 }));
  g.add(halo);

  // 날개 — 뿌리를 축으로 접혔다 펴진다. 펼치면 바깥·위로 부채처럼 벌어져 나를 향한다.
  const wing = new THREE.Group();
  wing.position.set(outer * 0.03, 0.012, 0.0);
  const face = new THREE.Vector3(0, 0.1, 1);
  for (const [count, spread, length] of [[8, 0, 0.13], [6, 0.008, 0.075]]) {
    for (let i = 0; i < count; i++) {
      const k = i / (count - 1);
      const a = 0.1 + k * 1.5;
      const dir = new THREE.Vector3(outer * Math.cos(a), Math.sin(a), 0.1);
      const len = length * (0.62 + Math.sin(k * Math.PI * 0.9 + 0.3) * 0.5);
      angelFeather(wing, new THREE.Vector3(outer * k * 0.012, -spread + k * 0.008, 0.004 - spread), dir, len, len * 0.62, face);
    }
  }
  g.add(wing);
  return { group: g, mag, slide, wing, halo, outer, gem };
}

const ANGEL_BEAM = new THREE.MeshBasicMaterial({ color: 0xffe9a0, transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending });
function makeDualAngelPistol() {
  const model = makeDualPistols(makeAngelPistol);
  const g = model.group;
  const { pistols } = model.reload;

  // 날개의 자세 — open 0이면 접혀 옆구리에 붙고 1이면 활짝 펴진다. beat는 날갯짓.
  const setWing = (pst, open, beat = 0) => {
    pst.wing.scale.setScalar(0.34 + open * 0.86);
    pst.wing.rotation.z = pst.outer * (-0.95 * (1 - open) + beat);
    pst.wing.rotation.y = pst.outer * (0.9 * (1 - open));
  };

  // 효과 — 흩날리는 깃털, 빛기둥, 큰 후광, 별빛, 섬광.
  const bigHalo = new THREE.Group();
  bigHalo.add(ring(0.17, 0.0048, ANGEL_GOLD, { axis: "y", seg: 64, tubeSeg: 8 }));
  bigHalo.add(ring(0.17, 0.0095, ANGEL_GLOW, { axis: "y", seg: 64, tubeSeg: 8 }));
  bigHalo.visible = false;
  bigHalo.userData.reloadProp = true;
  g.add(bigHalo);
  const pillar = fxSprite(g, 0xfff2c0);
  const pillarCore = fxSprite(g, 0xffffff);
  const blessing = fxSprite(g, 0xffffff);
  const wave = fxRing(g, 0xffe08a, 0.95);
  const waveWide = fxRing(g, 0xfff2c0, 0.975);
  const stars = Array.from({ length: 26 }, (_, i) => fxSprite(g, i % 3 ? 0xffe9a8 : 0xffffff));
  const magLights = pistols.map(() => fxSprite(g, 0xffe9a8));
  const feathers = looseFeathers(g, 14);
  const shedFeather = feathers.shed;
  const pistolTop = (pst, out) => out.copy(pst.group.position).setY(pst.group.position.y + 0.06);
  const _top = new THREE.Vector3();

  // 재장전(레전드) — 진행률(0~1)에 맞춰 그린다(reloadAnim.js의 angelRite).
  let shed = 0;
  model.reload.charge = (p) => {
    const descend = fxRamp(p, 0.14, 0.38);
    const sealed = fxRamp(p, 0.74, 1);
    const open = p < 0.18 ? 0 : p < 0.34 ? fxBack(fxRamp(p, 0.18, 0.34)) : p < 0.73 ? 1 : 1 - fxRamp(p, 0.73, 0.77) ** 2;
    const beat = Math.sin(fxRamp(p, 0.42, 0.62) * Math.PI * 2) * 0.5;
    for (const pst of pistols) {
      setWing(pst, open, beat);
      pst.halo.visible = p < 0.16 || p > 0.8;
    }
    // 큰 후광 — 위에서 내려와 두 총 위에 앉았다가, 봉인되는 순간 위로 튕겨 사라진다.
    bigHalo.visible = p > 0.12 && sealed < 0.5;
    if (bigHalo.visible) {
      const fall = 1 - (1 - descend) ** 3;
      bigHalo.position.set(0, 0.5 - fall * 0.36 + sealed * 0.4, 0.0);
      bigHalo.rotation.set(0.25, p * 3, 0);
      bigHalo.scale.setScalar(0.6 + fall * 0.4 + sealed * 1.2);
    }
    // 빛기둥 — 후광 위에서 쏟아진다.
    const bell = fxRamp(p, 0.14, 0.32) * (1 - fxRamp(p, 0.74, 0.86));
    pillar.visible = pillarCore.visible = bell > 0;
    if (bell > 0) {
      pillar.position.set(0, 0.42, -0.04);
      pillar.scale.set(0.44 * bell, 1.5, 1);
      pillar.material.opacity = bell * 0.5;
      pillarCore.position.set(0, 0.42, -0.04);
      pillarCore.scale.set(0.11 * bell, 1.5, 1);
      pillarCore.material.opacity = bell * 0.5;
    }
    // 빛에서 빚어지는 탄창.
    pistols.forEach((pst, i) => {
      const glow = magLights[i];
      const forming = fxRamp(p, 0.46, 0.6) * (1 - fxRamp(p, 0.68, 0.76));
      glow.visible = forming > 0;
      if (forming > 0) {
        glow.position.copy(pst.mag.position).applyEuler(pst.group.rotation).add(pst.group.position);
        glow.scale.setScalar(0.04 + forming * 0.14);
        glow.material.opacity = forming;
      }
    });
    // 별빛이 빛기둥을 타고 내려온다.
    stars.forEach((star, i) => {
      const k = (p * 2.6 + i / stars.length) % 1;
      star.visible = bell > 0.1;
      if (!star.visible) return;
      const a = i * 2.4 + k * 3;
      const r = 0.05 + (i % 5) * 0.022 + (1 - k) * 0.03;
      star.position.set(Math.cos(a) * r, 0.5 - k * 0.56, Math.sin(a) * r * 0.5);
      star.scale.setScalar(0.008 + Math.sin(k * Math.PI) * 0.016);
      star.material.opacity = Math.sin(k * Math.PI) * bell;
    });
    // 날갯짓에 깃털이 흩어진다.
    if (p > 0.42 && p < 0.72 && p - shed > 0.022) {
      shed = p;
      const pst = pistols[Math.floor(Math.random() * 2)];
      pistolTop(pst, _top);
      shedFeather(_top.x + pst.outer * 0.08, _top.y + 0.04, _top.z, 0.16);
    }
    if (p < shed) shed = 0;
    // 봉인 — 날개가 접히며 빛이 터진다.
    const flash = fxRamp(p, 0.735, 0.78) * (1 - fxRamp(p, 0.78, 0.96));
    blessing.visible = flash > 0;
    if (flash > 0) {
      blessing.position.set(0, 0.06, -0.08);
      blessing.scale.setScalar(0.1 + flash * 0.6);
      blessing.material.opacity = flash * 0.9;
    }
    const out = fxRamp(p, 0.74, 0.98);
    wave.visible = waveWide.visible = out > 0 && out < 1;
    if (wave.visible) {
      wave.position.set(0, 0.06, -0.1);
      waveWide.position.set(0, 0.06, -0.12);
      wave.scale.setScalar(0.05 + (1 - (1 - out) ** 2) * 0.42);
      waveWide.scale.setScalar(0.04 + (1 - (1 - out) ** 3) * 0.7);
      wave.material.opacity = (1 - out) * 0.9;
      waveWide.material.opacity = (1 - out) * 0.6;
    }
  };
  const hideFx = () => {
    for (const fx of [pillar, pillarCore, blessing, wave, waveWide, ...stars, ...magLights]) fx.visible = false;
    bigHalo.visible = false;
  };
  model.reload.endCharge = () => {
    hideFx();
    shed = 0;
    for (const pst of pistols) {
      setWing(pst, 0);
      pst.halo.visible = true;
    }
  };
  model.reload.style = "angelRite";

  // 꺼낼 때(레전드) — 두 총이 위에서 날개를 활짝 편 채 내려앉고, 한 번 날갯짓하며 접는다. 후광이 켜지고 빛이 번진다.
  const DRAW = 0.7;
  let awaken = 1;
  let time = 0;
  let shots = 0;
  const base = model.onRelease;
  const animateBody = (dt) => {
    time += dt;
    for (const pst of pistols) {
      pst.halo.position.y = 0.068 + Math.sin(time * 1.8 + pst.outer) * 0.003;
      pst.halo.rotation.y = time * 0.8;
      pst.gem.rotation.y = time * 1.4;
    }
    feathers.animate(dt);
    if (awaken >= 1) return;
    awaken = Math.min(1, awaken + dt / DRAW);
    const a = awaken;
    const settle = fxBack(fxRamp(a, 0, 0.55));
    const open = a < 0.72 ? Math.min(1, fxRamp(a, 0, 0.2) * 1.2) : 1 - fxRamp(a, 0.72, 0.96) ** 2;
    const beat = Math.sin(fxRamp(a, 0.42, 0.78) * Math.PI * 2) * 0.45;
    pistols.forEach((pst) => {
      pst.group.position.y = (1 - settle) * 0.34;
      pst.group.rotation.z = -pst.outer * (1 - settle) * 0.5;
      pst.group.rotation.x = (1 - settle) * 0.7;
      setWing(pst, open, beat);
    });
    const flash = Math.sin(fxRamp(a, 0.34, 0.86) * Math.PI);
    blessing.visible = flash > 0;
    blessing.position.set(0, 0.04, -0.08);
    blessing.scale.setScalar(0.06 + flash * 0.38);
    blessing.material.opacity = flash * 0.8;
    const out = fxRamp(a, 0.5, 1);
    wave.visible = out > 0 && out < 1;
    wave.position.set(0, 0.04, -0.1);
    wave.scale.setScalar(0.05 + (1 - (1 - out) ** 2) * 0.34);
    wave.material.opacity = (1 - out) * 0.8;
    stars.forEach((star, i) => {
      star.visible = out > 0 && out < 1;
      if (!star.visible) return;
      const turn = (i / stars.length) * Math.PI * 2;
      const r = (1 - (1 - out) ** 2) * (0.14 + (i % 4) * 0.05);
      star.position.set(Math.cos(turn) * r, 0.04 + Math.sin(turn) * r, -0.1);
      star.scale.setScalar(0.008 + (1 - out) * 0.016);
      star.material.opacity = 1 - out;
    });
    if (a >= 1) {
      hideFx();
      for (const pst of pistols) {
        pst.group.position.y = 0;
        pst.group.rotation.set(0, 0, 0);
        setWing(pst, 0);
      }
    }
  };
  model.animate = animateBody;
  model.onDraw = () => { awaken = 0; };
  addShotStreaks(model, { material: ANGEL_BEAM, length: 0.55, radius: 0.012, life: 0.08, flashColor: 0xffe9a0 });
  const fire = model.onRelease;
  model.onRelease = () => {
    fire();
    shots++;
    if (shots % 4 === 0) { // 쏘는 동안 깃털이 몇 장씩 흩날린다
      const pst = pistols[shots % 8 === 0 ? 0 : 1];
      shedFeather(pst.group.position.x + pst.outer * 0.06, 0.06, -0.06);
    }
  };
  const resetRays = model.reset;
  model.reset = () => {
    resetRays();
    awaken = 1;
    hideFx();
    feathers.clear();
    for (const pst of pistols) {
      pst.group.position.y = 0;
      pst.group.rotation.set(0, 0, 0);
      setWing(pst, 0);
    }
  };
  for (const pst of pistols) setWing(pst, 0);
  return model;
}

function makeDualVoidPistol() {
  const orbs = [];
  const model = makeDualPistols((x) => {
    const body = makeVoidPistol(x);
    orbs.push(body.orb);
    return body;
  });
  model.animate = (dt) => {
    for (const orb of orbs) orb.animate(dt);
  };
  model.reload.style = "voidRift"; // 셀을 가는 대신 틈에서 공허를 끌어온다
  addVoidRift(model);
  return addShotStreaks(model, { material: VOID_BEAM, length: 0.6, radius: 0.015, life: 0.09, flashColor: 0xc98bff });
}

// 에너지 피스톨의 충전 재장전에서 움직이는 것들 — 진행률(0~1)을 받아 그린다(src/reloadAnim.js의 energy가 부른다).
// 두 총구 사이의 전기, 커지는 빛 구슬, 빨려 드는 입자, 뒷면 눈금. 총구 끝은 총이 움직이는 대로 매번 다시 계산한다.
// 두 점을 잇는 들쭉날쭉한 전기 띠 — draw를 부를 때마다 꺾이는 자리를 새로 뽑아 지직거리게 보인다.
function energyArc(g, color) {
  const SEG = 12;
  const positions = new THREE.BufferAttribute(new Float32Array((SEG + 1) * 6), 3);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", positions);
  const index = [];
  for (let i = 0; i < SEG; i++) {
    const a = i * 2;
    index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  geo.setIndex(index);
  const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({
    color, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
  }));
  mesh.frustumCulled = false;
  mesh.visible = false;
  mesh.userData.reloadProp = true;
  g.add(mesh);
  function draw(from, to, reach, width) {
    for (let i = 0; i <= SEG; i++) {
      const t = i / SEG;
      const bow = Math.sin(t * Math.PI); // 양 끝은 붙어 있고 가운데가 가장 크게 튄다
      _arcPoint.lerpVectors(from, to, t);
      _arcPoint.x += (Math.random() - 0.5) * reach * 0.4 * bow;
      _arcPoint.y += (Math.random() - 0.5) * reach * bow + bow * reach * 0.3;
      _arcPoint.z += (Math.random() - 0.5) * reach * 0.5 * bow;
      positions.setXYZ(i * 2, _arcPoint.x, _arcPoint.y - width, _arcPoint.z);
      positions.setXYZ(i * 2 + 1, _arcPoint.x, _arcPoint.y + width, _arcPoint.z);
    }
    positions.needsUpdate = true;
    mesh.visible = true;
  }
  return { mesh, draw };
}

function addEnergyCharge(model) {
  const g = model.group;
  const { pistols } = model.reload;
  const glowTex = softPuffTexture();
  const sprite = (color) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTex, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    }));
    s.visible = false;
    s.userData.reloadProp = true;
    g.add(s);
    return s;
  };
  const halo = sprite(0x35d8ff);
  const core = sprite(0xffffff);
  const motes = Array.from({ length: 8 }, () => sprite(0x9ff5ff));

  const arcs = [energyArc(g, 0xc8fbff), energyArc(g, 0x55efff)];

  const tipOf = (pistol, out) => out.set(0, 0.002, -0.282).applyEuler(pistol.group.rotation).add(pistol.group.position);
  const tipA = new THREE.Vector3();
  const tipB = new THREE.Vector3();
  const mid = new THREE.Vector3();
  const ramp = (p, from, to) => Math.min(1, Math.max(0, (p - from) / (to - from)));

  model.reload.charge = (p) => {
    tipOf(pistols[0], tipA);
    tipOf(pistols[1], tipB);
    mid.lerpVectors(tipA, tipB, 0.5);
    const fill = ramp(p, 0.17, 0.78); // 차오른 정도
    const burst = ramp(p, 0.79, 0.88); // 다 찬 뒤의 섬광

    // 뒷면 눈금 — 금방 꺼졌다가 소리에 맞춰 한 칸씩 찬다. 총마다 아래 칸부터.
    const lit = p < 0.07 ? 3 : p < 0.1 ? 2 : p < 0.13 ? 1 : p < 0.36 ? 0 : p < 0.5 ? 1 : p < 0.64 ? 2 : 3;
    for (const pistol of pistols) pistol.bars.forEach((bar, i) => { bar.visible = i < lit; });

    const charging = p > 0.2 && p < 0.79;
    for (const [i, arc] of arcs.entries()) {
      if (charging && (i === 0 || Math.random() < 0.7)) {
        arc.draw(tipA, tipB, 0.016 + fill * 0.042, i === 0 ? 0.0016 : 0.0034);
      } else {
        arc.mesh.visible = false;
      }
    }

    const flicker = 0.9 + Math.random() * 0.2;
    const size = burst > 0 ? (0.22 + Math.sin(burst * Math.PI) * 0.34) * (1 - burst) : (0.03 + fill * fill * 0.19) * flicker;
    const shown = p > 0.17 && burst < 1;
    halo.visible = core.visible = shown;
    if (shown) {
      halo.position.copy(mid);
      core.position.copy(mid);
      halo.scale.setScalar(size);
      core.scale.setScalar(size * 0.45);
    }

    // 입자 — 둘레에서 빙글 돌며 구슬로 빨려 든다.
    motes.forEach((mote, i) => {
      const t = (p * 5 + i / motes.length) % 1;
      mote.visible = charging;
      if (!charging) return;
      const a = i * 2.4 + p * 14;
      const r = 0.11 * (1 - t);
      mote.position.set(mid.x + Math.cos(a) * r, mid.y + Math.sin(a) * r * 0.8, mid.z + Math.sin(a * 0.7) * r * 0.4);
      mote.scale.setScalar(0.012 + (1 - t) * 0.012);
      mote.material.opacity = Math.min(1, t * 3);
    });

    // 총의 빛도 함께 밝아진다 — 차오를수록 희어지고, 섬광 뒤에 원래 색으로 돌아온다.
    const bright = fill * (1 - burst);
    ENERGY_GLOW.color.setRGB(0.33 + bright * 0.67, 0.87 + bright * 0.13, 1);
  };
  model.reload.endCharge = () => {
    for (const s of [halo, core, ...motes]) s.visible = false;
    for (const arc of arcs) arc.mesh.visible = false;
    for (const pistol of pistols) for (const bar of pistol.bars) bar.visible = true;
  };
}
const _arcPoint = new THREE.Vector3();

function makeDualEnergyPistol() {
  const model = makeDualPistols(makeEnergyPistol);
  let phase = 0;
  model.animate = (dt) => { // 숨 쉬듯 밝아졌다 어두워진다
    phase += dt * 3;
    ENERGY_GLOW.color.setRGB(0.33 + Math.sin(phase) * 0.06, 0.87 + Math.sin(phase) * 0.08, 1);
  };
  model.reload.style = "energy"; // 탄창을 갈지 않고 충전한다
  addEnergyCharge(model);
  return addShotStreaks(model, { material: ENERGY_BOLT, length: 0.55, radius: 0.014, life: 0.09, flashColor: 0x55efff });
}

// 호두나무 방열판의 결 — 발사관 길이 방향(텍스처 세로)으로 흐르는 가는 줄. 항상 같은 무늬가
// 나오게 간단한 난수를 쓴다.
function walnutTexture() {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#54301a";
  ctx.fillRect(0, 0, size, size);
  let seed = 7;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 240; i++) {
    const x0 = rand() * size;
    const sway = 1 + rand() * 3;
    const phase = rand() * 6.28;
    const dark = rand() < 0.7;
    ctx.strokeStyle = dark ? `rgba(26,12,6,${0.08 + rand() * 0.22})` : `rgba(134,84,44,${0.05 + rand() * 0.12})`;
    ctx.lineWidth = 0.4 + rand() * 1.2;
    ctx.beginPath();
    for (let y = 0; y <= size; y += 16) {
      const x = x0 + Math.sin((y / size) * Math.PI * 2 + phase) * sway;
      if (y === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 1);
  tex.anisotropy = 4;
  return tex;
}

function rpgRocket(y, { head, band, fuze, neck, vane }) {
  // 로켓(몸통·탄두·꼬리날개)을 한 그룹으로 묶는다 — 재장전 때 이 그룹째로 들고 와 꼬리부터 꽂는다.
  // 그룹의 원점은 탄두 어깨 근처 — 재장전 때 들고 와 비스듬히 기울이므로 자기 중심으로 돌아야 한다.
  const rocket = new THREE.Group();
  rocket.position.set(0, y, -0.5);
  // 탄두 앞쪽 — 탄젠트 오자이브(포탄 코의 곡선). s는 어깨에서 앞으로 간 거리.
  const R = 0.098;
  const L = 0.25;
  const bend = (R * R + L * L) / (2 * R);
  const ogive = (s0, s1, steps) => {
    const out = [];
    for (let i = steps; i >= 0; i--) {
      const s = s0 + ((s1 - s0) * i) / steps;
      out.push([Math.sqrt(bend * bend - s * s) + R - bend, -0.03 - s]);
    }
    return out;
  };
  rocket.add(lathe(ogive(0.03, 0.225, 14), head, { seg: 40 }));
  rocket.add(lathe(ogive(0.016, 0.03, 2), band, { seg: 40 })); // 식별 띠
  rocket.add(lathe(ogive(0, 0.016, 2), head, { seg: 40 }));
  rocket.add(lathe([
    [R, -0.03], [0.0975, -0.015], [0.094, 0], [0.085, 0.02], [0.074, 0.04], [0.063, 0.06], [0.056, 0.074],
  ], head, { seg: 40 })); // 어깨에서 목으로 조여드는 뒷부분
  rocket.add(lathe([
    [0, -0.288], [0.004, -0.287], [0.007, -0.282], [0.0105, -0.274, true], [0.012, -0.262], [0.0212, -0.255],
  ], fuze, { seg: 24 })); // 신관
  rocket.add(lathe([
    [0.056, 0.074], [0.058, 0.076, true], [0.058, 0.09, true], [0.045, 0.094, true], [0.045, 0.19],
    [0.041, 0.198, true], [0.041, 0.222, true], [0.03, 0.222],
  ], neck, { seg: 28 })); // 목 + 꼬리 몸통(장전돼 있을 땐 발사관 속이다)
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const fin = box(0.004, 0.018, 0.07, vane, Math.cos(a) * 0.048, Math.sin(a) * 0.048, 0.17);
    fin.rotation.z = a + Math.PI / 2;
    rocket.add(fin);
  }
  return rocket;
}

// 어깨에 매는 발사관 + 그 안에 장전된 로켓. 원통·원뿔을 이어 붙이던 모양을 RPG-7의 실루엣으로
// 다시 깎았다(사용자 요청 — "RPG 무기 모형을 더 세련되게"): 가는 건메탈 발사관을 호두나무 방열판이
// 감싸고, 뒤는 매끈하게 벌어지는 배기 나팔, 앞에는 뾰족한 올리브색 탄두가 물려 있다. 실제 비행
// 로켓(src/explosionFx.js의 buildRocket)도 같은 색·같은 탄두 모양을 쓴다.
function makeRPG() {
  const g = new THREE.Group();
  const y = 0.02; // 발사관 중심선 높이
  const walnut = new THREE.MeshStandardMaterial({ map: walnutTexture(), roughness: 0.44, metalness: 0.02 });

  // 띠 — 앞뒤 모서리가 각진 얇은 고리.
  const band = (bz, width, r, mat) => lathe([
    [r - 0.005, bz - width / 2], [r, bz - width / 2, true], [r, bz + width / 2, true], [r - 0.005, bz + width / 2],
  ], mat, { y });

  // 발사관 — 앞 입구의 굵은 고리부터 뒤 나팔 목까지.
  g.add(lathe([
    [0.046, -0.4], [0.0635, -0.4, true], [0.0665, -0.396], [0.0665, -0.372], [0.061, -0.364, true],
    [0.0565, -0.36, true], [0.0565, 0.18],
  ], RPG_TUBE, { y }));
  for (const bz of [-0.34, -0.325]) g.add(band(bz, 0.005, 0.0595, BLUED));

  // 뒤로 벌어지는 배기 나팔 — 겉은 매끈한 곡선, 끝은 말린 입술, 속은 그을렸다.
  const flare = [];
  for (let i = 0; i <= 10; i++) {
    const t = i / 10;
    flare.push([0.0565 + 0.043 * Math.pow(t, 2.4), 0.165 + 0.125 * t]);
  }
  g.add(lathe([...flare, [0.1015, 0.292], [0.1, 0.297]], RPG_TUBE, { y }));
  g.add(lathe([
    [0.1, 0.297], [0.094, 0.295], [0.08, 0.262], [0.066, 0.225], [0.05, 0.19], [0.03, 0.165], [0, 0.16],
  ], RPG_SOOT, { y }));
  g.add(band(0.172, 0.012, 0.0615, BLUED));

  // 호두나무 방열판 — 가운데가 살짝 불룩하고 앞뒤는 쇠띠로 조인다. 양옆의 이음매 + 황동 리벳.
  g.add(lathe([
    [0.0565, -0.222], [0.0665, -0.22, true], [0.0695, -0.205], [0.071, -0.13], [0.072, -0.05],
    [0.071, 0.03], [0.0695, 0.095], [0.0665, 0.112, true], [0.0565, 0.114],
  ], walnut, { y }));
  for (const side of [-1, 1]) g.add(box(0.0014, 0.003, 0.3, RUBBER, side * 0.0718, y, -0.055));
  const rivet = new THREE.SphereGeometry(0.0032, 10, 8);
  for (const bz of [-0.19, 0.082]) {
    g.add(band(bz, 0.02, 0.0745, RPG_TUBE));
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
      const head = new THREE.Mesh(rivet, BRASS);
      head.position.set(Math.cos(a) * 0.074, y + Math.sin(a) * 0.074, bz);
      g.add(head);
    }
  }

  // 앞 손잡이 고정 띠 + 멜빵 고리 두 개.
  g.add(band(-0.27, 0.03, 0.0615, BLUED));
  for (const sz of [-0.12, 0.13]) {
    g.add(box(0.007, 0.01, 0.014, BLUED, 0, y - 0.074, sz));
    g.add(ring(0.0105, 0.0022, STEEL, { axis: "x", x: 0, y: y - 0.088, z: sz, seg: 14 }));
  }

  const rocket = rpgRocket(y, { head: RPG_OLIVE, band: ROCKET_RED, fuze: BRASS, neck: BLUED, vane: RPG_TUBE });
  g.add(rocket);

  // 쇠 가늠쇠·가늠자 — 발사관 위 중심선. 조준은 왼쪽 옆 조준기로 하므로 조준선을 가리지 않는다.
  g.add(frontSight(BLUED, 0, y + 0.084, -0.385));
  g.add(roundedBox(0.03, 0.005, 0.046, 0.002, BLUED, 0, y + 0.074, 0.03));
  g.add(rearSight(BLUED, 0, y + 0.09, 0.03));

  // 조준기 받침 — 발사관 왼쪽 옆구리의 판에서 조준기 밑까지 뻗는다. 조준할 때 눈앞을 가리지 않게
  // 앞쪽으로 치우쳐 달았다.
  g.add(roundedBox(0.01, 0.05, 0.09, 0.003, BLUED, -0.074, y + 0.016, -0.09));
  g.add(roundedBox(0.056, 0.01, 0.036, 0.003, BLUED, -0.104, 0.064, -0.095));
  for (const bz of [-0.122, -0.058]) g.add(cyl(0.0038, 0.0038, 0.004, STEEL, { x: -0.08, y: y + 0.016, z: bz, axis: "x", seg: 10 }));

  // 방아쇠 뭉치 — 발사관 밑의 하우징, 방아쇠울, 손잡이. 앞 손잡이는 위쪽 고정 띠에 물린다.
  g.add(roundedBox(0.034, 0.024, 0.14, 0.007, BLUED, 0, y - 0.078, 0.03));
  g.add(triggerGroup(BLUED, 0, y - 0.112, -0.008, 0.85));
  g.add(pistolGrip(walnut, 0, -0.122, 0.075, { tilt: 0.3 }));
  const foreGrip = roundedBox(0.034, 0.09, 0.04, 0.014, walnut, 0, -0.082, -0.27);
  foreGrip.rotation.x = 0.1;
  g.add(foreGrip);

  g.add(makeHand(0, -0.112, 0.075, 0.3)); // 방아쇠 손
  const support = makeHand(0.095, -0.02, -0.28, 0.05); // 발사관 받친 손 — 재장전 때 새 로켓을 들고 온다
  g.add(support);
  // 거리 가늠 사다리 조준기 — **발사관 왼쪽 옆에** 단다(실제 RPG-7의 광학 조준기 자리). 조준하면
  // 이 점이 카메라 정면에 오고 발사관은 오른쪽 아래로 비켜난다. 탄두가 발사관보다 굵으므로 예전보다
  // 왼쪽 위로 옮겨, 조준선과 탄두 가장자리가 충분히 떨어지게 했다.
  const sight = ladderSight({ x: -0.14, y: 0.106, z: -0.05 });
  g.add(sight.group);

  return {
    sight: sight.eye, group: g, muzzleZ: -0.79,
    reload: { style: "rocket", rocket, support, holdOffset: [0.012, -0.125, 0.03], holdRot: [0.35, 0, 0] },
  };
}

// RPG의 "공허 런처" 스킨 — 로켓 대신 작은 블랙홀을 쏜다. 각진 흑요석 발사관 앞에 세 갈래 발톱이 뻗어 나와
// 빛을 내지 않는 검은 핵과 그 둘레를 도는 보라색 강착원반을 붙들고 있다. 쥐는 자리·조준기·재장전은 RPG와
// 같다. RPG 자리의 조준기는 허리 자세에서 핵을 정확히 가려서(찍어 보니 그랬다) 받침 팔로 더 높이 띄웠다.
// RPG의 "레트로 RPG" 스킨(희귀, 사용자 요청) — 2차 대전의 바주카. RPG의 뒤 나팔 대신 곧고 긴 올리브색 발사관 끝에 철사 고리가 둘리고, 뒤쪽에 나무
// 어깨받침, 왼쪽 옆구리에 배터리 상자가 붙어 있다. 노란 띠를 두른 옛 로켓을 쏘고, 쏘면 흰 화약 연기가 핀다(main.js의 POWDER_SMOKE). 손 자리·조준기
// 자리·재장전은 RPG와 같다.
function makeRetroRpg() {
  const g = new THREE.Group();
  const y = 0.02;
  const walnut = new THREE.MeshStandardMaterial({ map: walnutTexture(), roughness: 0.5, metalness: 0.02 });
  const stencil = new THREE.MeshStandardMaterial({ color: 0xd9c25a, roughness: 0.62 });
  const canvas = new THREE.MeshStandardMaterial({ color: 0x6b6446, roughness: 0.95 });
  const band = (bz, width, r, mat) => lathe([
    [r - 0.004, bz - width / 2], [r, bz - width / 2, true], [r, bz + width / 2, true], [r - 0.004, bz + width / 2],
  ], mat, { y });
  // 발사관 — 앞 덧테 + 곧은 관 + 뒤로 살짝 벌어지는 끝. 속은 그을렸다.
  g.add(lathe([
    [0.048, -0.4], [0.0605, -0.4, true], [0.0605, -0.372, true], [0.054, -0.368, true], [0.054, 0.26, true], [0.06, 0.296], [0.066, 0.338, true], [0.06, 0.342],
  ], RPG_OLIVE, { y }));
  g.add(lathe([[0.06, 0.342], [0.05, 0.3], [0.047, 0.2], [0, 0.19]], RPG_SOOT, { y }));
  // 뒤의 철사 고리 — 세 가닥 받침으로 관에 붙어 있다.
  g.add(ring(0.086, 0.0028, STEEL, { y, z: 0.33, seg: 36, tubeSeg: 6 }));
  for (let i = 0; i < 3; i++) {
    const a = Math.PI / 2 + (i / 3) * Math.PI * 2;
    const rod = box(0.0032, 0.032, 0.0032, STEEL, Math.cos(a) * 0.072, y + Math.sin(a) * 0.072, 0.33);
    rod.rotation.z = a - Math.PI / 2;
    g.add(rod);
  }
  g.add(ring(0.063, 0.0045, BLUED, { y, z: -0.39, seg: 30, tubeSeg: 6 })); // 앞 덧테
  for (const [bz, w] of [[-0.27, 0.03], [-0.06, 0.016], [0.06, 0.016], [0.24, 0.02]]) g.add(band(bz, w, 0.058, BLUED));
  g.add(band(-0.33, 0.014, 0.0558, stencil)); // 노란 표시 띠
  g.add(band(-0.305, 0.006, 0.0558, stencil));
  // 나무 어깨받침 — 관을 감싼 굵은 나무 토막.
  g.add(lathe([[0.054, 0.1], [0.064, 0.104, true], [0.07, 0.124], [0.071, 0.2], [0.066, 0.226, true], [0.054, 0.23]], walnut, { y }));
  // 왼쪽 옆구리의 배터리 상자와 전선.
  g.add(roundedBox(0.024, 0.042, 0.07, 0.005, RPG_OLIVE, -0.068, y - 0.014, -0.02));
  g.add(cyl(0.0042, 0.0042, 0.006, BRASS, { x: -0.081, y: y - 0.004, z: -0.03, axis: "x", seg: 10 }));
  g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.07, y - 0.036, -0.02), new THREE.Vector3(-0.05, y - 0.07, 0.0), new THREE.Vector3(-0.02, y - 0.08, 0.03),
  ]), 12, 0.0022, 6, false), RUBBER));
  // 천 멜빵 — 앞뒤 고리 사이에 처진다.
  const strap = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.05, y - 0.04, -0.2), new THREE.Vector3(0.07, y - 0.1, -0.05), new THREE.Vector3(0.07, y - 0.1, 0.08), new THREE.Vector3(0.05, y - 0.04, 0.22),
  ]), 24, 0.004, 4, false), canvas);
  strap.scale.x = 0.6;
  g.add(strap);
  for (const sz of [-0.2, 0.22]) g.add(ring(0.008, 0.0018, STEEL, { x: 0.05, y: y - 0.042, z: sz, axis: "z", seg: 12 }));

  const rocket = rpgRocket(y, { head: RPG_OLIVE, band: stencil, fuze: BRASS, neck: BLUED, vane: RPG_TUBE });
  g.add(rocket);

  g.add(frontSight(BLUED, 0, y + 0.078, -0.36));
  g.add(rearSight(BLUED, 0, y + 0.084, 0.03));
  g.add(roundedBox(0.01, 0.05, 0.09, 0.003, BLUED, -0.072, y + 0.016, -0.09));
  g.add(roundedBox(0.056, 0.01, 0.036, 0.003, BLUED, -0.102, 0.064, -0.095));
  g.add(roundedBox(0.034, 0.024, 0.14, 0.007, BLUED, 0, y - 0.074, 0.03));
  g.add(triggerGroup(BLUED, 0, y - 0.108, -0.008, 0.85));
  g.add(pistolGrip(walnut, 0, -0.122, 0.075, { tilt: 0.3 }));
  const foreGrip = roundedBox(0.034, 0.09, 0.04, 0.014, walnut, 0, -0.082, -0.27);
  foreGrip.rotation.x = 0.1;
  g.add(foreGrip);
  g.add(makeHand(0, -0.112, 0.075, 0.3));
  const support = makeHand(0.095, -0.02, -0.28, 0.05);
  g.add(support);
  const sight = ladderSight({ x: -0.14, y: 0.106, z: -0.05 });
  g.add(sight.group);
  return {
    sight: sight.eye, group: g, muzzleZ: -0.79, flashColor: 0xffc27a,
    reload: { style: "rocket", rocket, support, holdOffset: [0.012, -0.125, 0.03], holdRot: [0.35, 0, 0] },
  };
}

// RPG의 "픽셀 RPG" 스킨 — 발사관과 로켓이 칸으로 쌓인 도트 그림이다. 손·손잡이·조준점 자리는 RPG 그대로라
// 재장전(style "rocket")을 함께 쓴다. 조준은 발사관 왼쪽 옆의 네모난 틀로 한다 — 칸 속에 눈이 들어가면 큐브 면만
// 보이므로 조준선을 몸통 밖에 둔다.
function makePixelRpg() {
  const g = new THREE.Group();
  const y = 0.02;
  const size = 0.021;
  g.add(pixelBlock(PIXEL_RPG_TUBE, { size, round: true, top: y + 5 * size, rear: 0.29 }));
  g.add(pixelBlock(PIXEL_RPG_PARTS, { size, width: 0.04, top: y + 5 * size, rear: 0.29 }));

  // 로켓은 RPG와 원점이 같다 — 재장전 때 이 그룹째로 들고 와 꼬리부터 꽂는다.
  const rocket = new THREE.Group();
  rocket.position.set(0, y, -0.5);
  rocket.add(pixelBlock(PIXEL_RPG_ROCKET, { size, round: true, top: 4 * size, rear: 0.2 }));
  for (const spin of [0, Math.PI / 2]) {
    const fins = pixelBlock(PIXEL_RPG_FINS, { size, width: 0.012, top: 4 * size, rear: 0.2 });
    fins.rotation.z = spin;
    rocket.add(fins);
  }
  g.add(rocket);

  // 조준기 — 발사관 왼쪽 옆. 틀을 세워 카메라를 보게 하고(그림의 칸이 x, 줄이 y가 된다), 가운데에 조준점을 찍는다.
  const eye = new THREE.Vector3(-0.14, 0.106, 0.04);
  const cell = 0.0085;
  const frame = pixelBlock(PIXEL_RPG_SIGHT, { size: cell, width: 0.016, top: 5 * cell, rear: 5 * cell });
  frame.rotation.y = -Math.PI / 2;
  frame.position.set(eye.x, eye.y, -0.09);
  g.add(frame);
  const dot = (w, h, color, dx, dy) => g.add(box(w, h, 0.003, new THREE.MeshBasicMaterial({ color }), eye.x + dx, eye.y + dy, -0.09));
  dot(0.0034, 0.0034, PIXEL_COLORS.Y, 0, 0);
  for (const side of [-1, 1]) {
    dot(0.0085, 0.0017, PIXEL_COLORS.A, side * 0.012, 0);
    dot(0.0017, 0.0085, PIXEL_COLORS.A, 0, side * 0.012);
  }
  g.add(box(0.08, 0.012, 0.02, PIXEL_BODY, -0.1, 0.054, -0.09)); // 받침 — 발사관 옆구리에서 틀 밑까지

  g.add(makeHand(0, -0.112, 0.075, 0.3)); // 방아쇠 손
  const support = makeHand(0.095, -0.02, -0.28, 0.05); // 발사관 받친 손 — 재장전 때 새 로켓을 들고 온다
  g.add(support);

  return {
    sight: eye, group: g, muzzleZ: -0.79, flashColor: PIXEL_COLORS.Y,
    reload: { style: "rocket", rocket, support, holdOffset: [0.012, -0.125, 0.03], holdRot: [0.35, 0, 0] },
  };
}

// RPG의 "천사 RPG" 스킨(레전드, 사용자 요청 — "천사 RPG는 레전드") — 상아 발사관에 금띠를 두르고, 뒤의 배기 나팔은 금 나팔이다.
// 탄두는 금빛 창이고 그 둘레에 후광이 떠 있으며, 발사관 양옆에 날개가 접혀 있다. 쥐는 자리·조준기는 RPG와 같다. 재장전은 왼손을
// 내밀면 빛기둥을 타고 새 창이 내려와 꽂히고(reloadAnim.js의 angelLance), 터지면 불길 대신 빛기둥이 서고 깃털이 흩날린다
// (explosionFx.js의 angelBlast). 피해·범위·로켓 점프는 RPG와 같다.
let ANGEL_RPG_GOLD = null;
let ANGEL_CARVED = null;
let ANGEL_PEARL = null;
// 상아에 새긴 금 덩굴 — 둘레를 따라 두 줄기가 흐르고, 덩굴손이 말리며 잎이 돋는다. 선은 살짝 패여(요철) 빛을 받는다.
function angelCarvedIvory() {
  if (ANGEL_CARVED) return ANGEL_CARVED;
  const S = 512;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = S;
  const c = canvas.getContext("2d");
  c.fillStyle = "#fff8ea";
  c.fillRect(0, 0, S, S);
  c.lineCap = "round";
  const stem = (x0, y) => x0 + Math.sin((y / S) * Math.PI * 4) * 38;
  for (const x0 of [128, 384]) {
    c.strokeStyle = "rgba(196,146,48,0.95)";
    c.lineWidth = 4.5;
    c.beginPath();
    for (let y = 0; y <= S; y += 4) {
      if (y === 0) c.moveTo(stem(x0, y), y);
      else c.lineTo(stem(x0, y), y);
    }
    c.stroke();
    for (let k = 0; k < 8; k++) {
      const y = ((k + 0.5) * S) / 8;
      const x = stem(x0, y);
      const dir = k % 2 ? 1 : -1;
      c.lineWidth = 2.6;
      c.beginPath();
      for (let s = 0; s <= 32; s++) {
        const tt = s / 32;
        const ang = tt * Math.PI * 1.7;
        const r = 26 * (1 - tt * 0.72);
        const px = x + dir * (Math.sin(ang) * r + tt * 8);
        const py = y - Math.cos(ang) * r + r - 4;
        if (s === 0) c.moveTo(px, py);
        else c.lineTo(px, py);
      }
      c.stroke();
      c.fillStyle = "rgba(210,162,62,0.92)";
      for (const [lx, ly, rot] of [[dir * 16, -10, dir * 0.7], [-dir * 12, 14, -dir * 0.5]]) {
        c.beginPath();
        c.ellipse(x + lx, y + ly, 8, 3.4, rot, 0, Math.PI * 2);
        c.fill();
      }
    }
  }
  c.fillStyle = "rgba(220,176,80,0.9)";
  for (let i = 0; i < 16; i++) {
    c.beginPath();
    c.arc(((i * 97) % 256) + (i % 2) * 256, (i * 151) % S, 2.6, 0, Math.PI * 2);
    c.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 1);
  tex.anisotropy = 4;
  ANGEL_CARVED = new THREE.MeshStandardMaterial({
    map: tex, roughness: 0.4, metalness: 0.05, emissive: 0xffeed6, emissiveMap: tex, emissiveIntensity: 0.42, bumpMap: tex, bumpScale: 0.8,
  });
  return ANGEL_CARVED;
}
const angelPearl = () => (ANGEL_PEARL ??= new THREE.MeshStandardMaterial({
  color: 0xfffaf0, roughness: 0.22, metalness: 0.15, emissive: 0xfff0dc, emissiveIntensity: 0.32, envMap: studioEnv(), envMapIntensity: 1.2,
}));
// 진주 한 줄 — 축이 z인 고리 위에 알을 늘어놓는다.
function pearlString(parent, r, z, count, size, mat, cy = 0) {
  const geo = new THREE.SphereGeometry(size, 8, 6);
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    const bead = new THREE.Mesh(geo, mat);
    bead.position.set(Math.cos(a) * r, cy + Math.sin(a) * r, z);
    parent.add(bead);
  }
}
// 별 — 끝이 n개인 납작한 별 윤곽.
function starShape(points, outer, inner) {
  const shape = new THREE.Shape();
  for (let i = 0; i < points * 2; i++) {
    const a = (i / (points * 2)) * Math.PI * 2 + Math.PI / 2;
    const r = i % 2 ? inner : outer;
    if (i === 0) shape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else shape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  shape.closePath();
  return shape;
}
function makeAngelRpg() {
  angelFeather ??= featherStamp();
  // 천사 피스톨의 금보다 깊은 거울 금 — 발사관이 크고 정면으로 보여서 반사가 없으면 겨자색 판이 된다(찍어 보고 바꿨다).
  ANGEL_RPG_GOLD ??= new THREE.MeshStandardMaterial({ color: 0xf6d27e, metalness: 1, roughness: 0.2, envMap: studioEnv(), envMapIntensity: 1.7 });
  const gold = ANGEL_RPG_GOLD;
  const g = new THREE.Group();
  const y = 0.02;
  const band = (bz, width, r, mat) => lathe([
    [r - 0.005, bz - width / 2], [r, bz - width / 2, true], [r, bz + width / 2, true], [r - 0.005, bz + width / 2],
  ], mat, { y });

  g.add(lathe([
    [0.046, -0.4], [0.0635, -0.4, true], [0.0665, -0.396], [0.0665, -0.372], [0.061, -0.364, true],
    [0.0565, -0.36, true], [0.0565, 0.18],
  ], PISTOL_IVORY, { y }));
  g.add(band(-0.388, 0.03, 0.0695, gold));
  for (const bz of [-0.34, -0.325]) g.add(band(bz, 0.005, 0.0595, gold));

  // 금 나팔 — 속이 빛난다. 1인칭에서는 이 안쪽이 눈앞에 있다.
  const flare = [];
  for (let i = 0; i <= 10; i++) {
    const t = i / 10;
    flare.push([0.0565 + 0.043 * Math.pow(t, 2.4), 0.165 + 0.125 * t]);
  }
  g.add(lathe([...flare, [0.1015, 0.292], [0.1, 0.297]], gold, { y }));
  g.add(lathe([[0.1, 0.297], [0.094, 0.295], [0.08, 0.262], [0.066, 0.225], [0.05, 0.19], [0.03, 0.165], [0, 0.16]], gold, { y }));
  const bellGlow = fxSprite(g, 0xfff0c0); // 나팔 깊은 곳의 빛
  bellGlow.position.set(0, y, 0.2);
  bellGlow.scale.setScalar(0.11);
  bellGlow.material.opacity = 0.8;
  bellGlow.visible = true;
  g.add(ring(0.098, 0.0028, PISTOL_IVORY, { y, z: 0.296, seg: 40, tubeSeg: 6 }));
  g.add(band(0.172, 0.012, 0.0625, PISTOL_IVORY));

  // 가운데 덮개 — 상아에 금띠, 옆구리의 덩굴무늬, 윗면의 금줄(내 눈에 보이는 쪽).
  g.add(lathe([
    [0.0565, -0.222], [0.0665, -0.22, true], [0.0695, -0.205], [0.071, -0.13], [0.072, -0.05],
    [0.071, 0.03], [0.0695, 0.095], [0.0665, 0.112, true], [0.0565, 0.114],
  ], angelCarvedIvory(), { y, seg: 48 }));
  for (const bz of [-0.19, 0.082]) g.add(band(bz, 0.02, 0.0755, gold));
  g.add(band(-0.27, 0.03, 0.0625, gold));
  g.add(box(0.016, 0.003, 0.26, gold, 0, y + 0.0718, -0.055));
  g.add(box(0.006, 0.0034, 0.25, ANGEL_GLOW, 0, y + 0.0722, -0.055));
  for (const sx of [-1, 1]) {
    for (const i of [3]) { // 앞쪽 고리 자리에는 날개 문장이 있다
      const rz = -0.145 + i * 0.062;
      g.add(ring(0.013, 0.0016, gold, { axis: "x", x: sx * 0.0728, y, z: rz, seg: 18, tubeSeg: 5 }));
      g.add(cyl(0.0036, 0.0036, 0.0016, gold, { axis: "x", x: sx * 0.0732, y, z: rz, seg: 10 }));
    }
  }

  // ── 장식(사용자 요청 — "천사 RPG도 더 디테일 하게") ── 움직이지 않는 것은 deco에 모아 끝에서 한 덩이로 합친다.
  const pearl = angelPearl();
  const deco = new THREE.Group();
  g.add(deco);
  for (const bz of [-0.19, 0.082]) for (const side of [-1, 1]) pearlString(deco, 0.0762, bz + side * 0.0122, 34, 0.0026, pearl, y);
  pearlString(deco, 0.0702, -0.3712, 30, 0.0024, pearl, y);
  pearlString(deco, 0.0648, 0.181, 28, 0.0024, pearl, y);
  // 옆구리의 날개 문장 — 금 테 안의 상아 판에 금별이 돋고, 양옆으로 작은 날개가 편다.
  const star8 = new THREE.ExtrudeGeometry(starShape(8, 0.0128, 0.0058), { depth: 0.0018, bevelEnabled: false });
  for (const sx of [-1, 1]) {
    const crest = new THREE.Group();
    crest.position.set(sx * 0.0768, y, -0.136); // 덮개(반지름 0.072) 밖, 접힌 날개(z −0.09~0.04)가 덮지 않는 앞쪽
    crest.rotation.y = sx * Math.PI / 2; // 앞(+z)이 바깥을 본다
    crest.add(cyl(0.0236, 0.0236, 0.004, gold, { seg: 32 }));
    crest.add(cyl(0.0178, 0.0178, 0.0048, PISTOL_IVORY, { z: 0.0004, seg: 32 }));
    const star = new THREE.Mesh(star8, gold);
    star.position.z = 0.0028;
    crest.add(star);
    pearlString(crest, 0.0208, 0.0026, 18, 0.0014, pearl);
    for (const side of [-1, 1]) {
      for (let k = 0; k < 5; k++) {
        const ang = 0.5 + k * 0.24;
        angelFeather(crest, new THREE.Vector3(side * 0.018, 0.004, -0.0006), new THREE.Vector3(side * Math.cos(ang), Math.sin(ang), 0), 0.042 - k * 0.004, 0.02, new THREE.Vector3(0, 0, 1));
      }
    }
    deco.add(crest);
  }
  // 나팔 — 안쪽에 햇살이 돋을새김되고, 테두리가 물결진다.
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    const pts = [[0.034, 0.17], [0.05, 0.19], [0.066, 0.225], [0.08, 0.262], [0.0905, 0.29]].map(([r, z]) => new THREE.Vector3(Math.cos(a) * (r - 0.0024), y + Math.sin(a) * (r - 0.0024), z));
    deco.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 10, i % 2 ? 0.0009 : 0.0014, 4, false), PISTOL_GOLD));
  }
  const scallop = new THREE.SphereGeometry(0.0074, 10, 6);
  scallop.scale(1, 1, 0.34);
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * Math.PI * 2;
    const bead = new THREE.Mesh(scallop, gold);
    bead.position.set(Math.cos(a) * 0.1015, y + Math.sin(a) * 0.1015, 0.2965);
    deco.add(bead);
  }
  // 손잡이 — 금 밑판과 옆줄, 앞손잡이에 금띠.
  const gripTrim = new THREE.Group();
  gripTrim.position.set(0, -0.122, 0.075);
  gripTrim.rotation.x = 0.3;
  gripTrim.add(box(0.064, 0.008, 0.084, gold, 0, -0.084, 0.004));
  for (const sx of [-1, 1]) {
    gripTrim.add(box(0.0016, 0.13, 0.004, gold, sx * 0.0334, -0.004, -0.03));
    gripTrim.add(box(0.0016, 0.13, 0.004, gold, sx * 0.0334, -0.004, 0.034));
    const gem = new THREE.Mesh(new THREE.SphereGeometry(0.0058, 12, 8), pearl);
    gem.position.set(sx * 0.0334, 0.004, 0.002);
    gem.scale.x = 0.5;
    gripTrim.add(gem);
  }
  deco.add(gripTrim);
  const foreTrim = new THREE.Group();
  foreTrim.position.set(0, -0.082, -0.27);
  foreTrim.rotation.x = 0.1;
  for (const py of [0.034, -0.04]) foreTrim.add(box(0.044, 0.006, 0.05, gold, 0, py, 0));
  deco.add(foreTrim);

  const rocket = rpgRocket(y, { head: gold, band: PISTOL_IVORY, fuze: gold, neck: gold, vane: PISTOL_IVORY });
  // 창머리 뒤의 작은 날개와 진주 띠 — 창이 날개 달린 모양이 된다(재장전 때 창과 함께 움직인다).
  const spearDeco = new THREE.Group();
  pearlString(spearDeco, 0.0592, 0.077, 26, 0.0022, pearl);
  for (const sx of [-1, 1]) {
    for (let k = 0; k < 3; k++) {
      const up = 0.3 + k * 0.32;
      angelFeather(spearDeco, new THREE.Vector3(sx * 0.05, 0.012 + k * 0.006, 0.064), new THREE.Vector3(sx * 0.62, up, 0.62), 0.07 - k * 0.012, 0.03, new THREE.Vector3(0, -sx * 0.3, 1));
    }
  }
  rocket.add(bakeStatic(spearDeco));
  const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.017), ANGEL_GLOW); // 창끝의 빛
  gem.position.z = -0.3;
  rocket.add(gem);
  g.add(rocket);

  // 후광 — 창머리 둘레에 떠서 천천히 돈다.
  const halo = new THREE.Group();
  halo.position.set(0, y, -0.62);
  halo.add(ring(0.122, 0.0032, gold, { seg: 64, tubeSeg: 8 }));
  halo.add(ring(0.122, 0.0066, ANGEL_GLOW, { seg: 64, tubeSeg: 8 }));
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const point = new THREE.Mesh(new THREE.OctahedronGeometry(0.0085), gold);
    point.position.set(Math.cos(a) * 0.122, Math.sin(a) * 0.122, 0);
    point.scale.set(1, 1, 0.4);
    halo.add(point);
  }
  // 후광 바깥으로 뻗은 빛살과 거꾸로 도는 안쪽 고리.
  const haloRays = new THREE.Group();
  for (let i = 0; i < 16; i++) {
    const a = ((i + 0.5) / 16) * Math.PI * 2;
    const long = i % 2 === 0;
    const ray = box(0.0024, long ? 0.022 : 0.012, 0.0016, PISTOL_GOLD, Math.cos(a) * (0.134 + (long ? 0.011 : 0.006)), Math.sin(a) * (0.134 + (long ? 0.011 : 0.006)), 0);
    ray.rotation.z = a - Math.PI / 2;
    haloRays.add(ray);
  }
  halo.add(bakeStatic(haloRays));
  const haloInner = new THREE.Group();
  haloInner.add(ring(0.106, 0.0017, gold, { seg: 64, tubeSeg: 6 }));
  pearlString(haloInner, 0.106, 0, 12, 0.003, pearl);
  halo.add(haloInner);
  g.add(halo);
  const sparkles = Array.from({ length: 7 }, (_, i) => fxSprite(g, i % 2 ? 0xfff2c0 : 0xffffff));

  // 날개 — 뿌리를 축으로 접혔다 펴진다. 펼치면 바깥·위로 부채처럼 벌어져 나를 향한다.
  const wings = [-1, 1].map((outer) => {
    const wing = new THREE.Group();
    wing.position.set(outer * 0.07, y + 0.034, 0.03);
    const face = new THREE.Vector3(0, 0.1, 1);
    for (const [count, spread, length] of [[10, 0, 0.27], [7, 0.012, 0.16]]) {
      for (let i = 0; i < count; i++) {
        const k = i / (count - 1);
        const a = 0.1 + k * 1.5;
        const dir = new THREE.Vector3(outer * Math.cos(a), Math.sin(a), 0.1);
        const len = length * (0.62 + Math.sin(k * Math.PI * 0.9 + 0.3) * 0.5);
        angelFeather(wing, new THREE.Vector3(outer * k * 0.02, -spread + k * 0.012, 0.004 - spread), dir, len, len * 0.62, face);
      }
    }
    g.add(wing);
    return { wing, outer };
  });
  const setWing = ({ wing, outer }, open, beat = 0) => {
    wing.scale.setScalar(0.42 + open * 0.6);
    wing.rotation.z = outer * (-1.2 * (1 - open) + beat);
    wing.rotation.y = outer * (1.3 * (1 - open));
  };
  wings.forEach((w) => setWing(w, 0));

  g.add(frontSight(gold, 0, y + 0.084, -0.385));
  g.add(roundedBox(0.03, 0.005, 0.046, 0.002, gold, 0, y + 0.074, 0.03));
  g.add(rearSight(gold, 0, y + 0.09, 0.03));
  g.add(roundedBox(0.01, 0.05, 0.09, 0.003, gold, -0.074, y + 0.016, -0.09));
  g.add(roundedBox(0.056, 0.01, 0.036, 0.003, gold, -0.104, 0.064, -0.095));
  g.add(roundedBox(0.034, 0.024, 0.14, 0.007, gold, 0, y - 0.078, 0.03));
  g.add(triggerGroup(gold, 0, y - 0.112, -0.008, 0.85));
  g.add(pistolGrip(PISTOL_IVORY, 0, -0.122, 0.075, { tilt: 0.3 }));
  const foreGrip = roundedBox(0.034, 0.09, 0.04, 0.014, PISTOL_IVORY, 0, -0.082, -0.27);
  foreGrip.rotation.x = 0.1;
  g.add(foreGrip);
  const charm = new THREE.Group();
  charm.position.set(-0.04, y - 0.058, -0.205);
  g.add(charm);
  g.add(ring(0.0052, 0.0014, gold, { x: -0.04, y: y - 0.0565, z: -0.205, axis: "x", seg: 12, tubeSeg: 5 }));
  const charmChain = sagChain(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, -0.044, 0), 0.002, 7, gold);
  charm.add(charmChain.mesh);
  const charmStar = new THREE.Group();
  charmStar.position.y = -0.058;
  charmStar.add(new THREE.Mesh(new THREE.ExtrudeGeometry(starShape(5, 0.015, 0.0068), { depth: 0.003, bevelEnabled: true, bevelThickness: 0.001, bevelSize: 0.001, bevelSegments: 1 }).translate(0, 0, -0.0015), gold));
  const charmPearl = new THREE.Mesh(new THREE.SphereGeometry(0.0046, 12, 8), pearl);
  charmStar.add(charmPearl);
  charmStar.rotation.y = Math.PI / 2;
  charm.add(charmStar);
  for (const sx of [-1, 1]) { // 별 밑으로 늘어진 리본 두 가닥
    const ribbon = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -0.006, 0), new THREE.Vector3(0, -0.026, sx * 0.008), new THREE.Vector3(0, -0.046, sx * 0.004), new THREE.Vector3(0, -0.06, sx * 0.012),
    ]), 12, 0.0016, 4, false), PISTOL_IVORY);
    ribbon.scale.x = 0.5;
    charm.add(ribbon);
  }
  bakeStatic(deco);

  g.add(makeHand(0, -0.112, 0.075, 0.3));
  const support = makeHand(0.095, -0.02, -0.28, 0.05);
  g.add(support);
  const sight = ladderSight({ x: -0.14, y: 0.106, z: -0.05, mat: gold, cup: PISTOL_IVORY });
  g.add(sight.group);

  // 효과 — 빛기둥, 별빛, 고리, 섬광, 흩날리는 깃털.
  const MOUTH = new THREE.Vector3(0, y, -0.66);
  const pillar = fxSprite(g, 0xfff2c0);
  const pillarCore = fxSprite(g, 0xffffff);
  const blessing = fxSprite(g, 0xffffff);
  const wave = fxRing(g, 0xffe08a, 0.95);
  const waveWide = fxRing(g, 0xfff2c0, 0.975);
  const stars = Array.from({ length: 24 }, (_, i) => fxSprite(g, i % 3 ? 0xffe9a8 : 0xffffff));
  const feathers = looseFeathers(g, 16);

  let spin = 0;
  let spinBoost = 0;
  let charging = false;
  let shed = 0;
  const hideFx = () => {
    for (const fx of [pillar, pillarCore, blessing, wave, waveWide, ...stars]) fx.visible = false;
  };
  // 재장전(레전드, 1.55초) — 진행률에 맞춰 그린다. 날개가 펴지고 후광이 커지면 빛기둥이 서고, 새 창이 그 빛을 타고 내려와 꽂히면
  // 빛이 터지며 날개가 접힌다.
  const charge = (p) => {
    charging = true;
    const open = p < 0.1 ? 0 : p < 0.24 ? fxBack(fxRamp(p, 0.1, 0.24)) : p < 0.66 ? 1 : 1 - fxRamp(p, 0.66, 0.8) ** 2;
    const beat = Math.sin(fxRamp(p, 0.26, 0.62) * Math.PI * 4) * 0.36;
    wings.forEach((w) => setWing(w, open, beat));
    const wide = fxRamp(p, 0.08, 0.24) * (1 - fxRamp(p, 0.64, 0.72));
    halo.scale.setScalar(1 + wide * 0.8);
    spinBoost = wide * 7;
    const bell = fxRamp(p, 0.1, 0.26) * (1 - fxRamp(p, 0.64, 0.78));
    pillar.visible = pillarCore.visible = bell > 0;
    if (bell > 0) {
      pillar.position.set(MOUTH.x, 0.72, MOUTH.z);
      pillar.scale.set(0.36 * bell, 1.9, 1);
      pillar.material.opacity = bell * 0.55;
      pillarCore.position.copy(pillar.position);
      pillarCore.scale.set(0.09 * bell, 1.9, 1);
      pillarCore.material.opacity = bell * 0.55;
    }
    stars.forEach((star, i) => {
      const k = (p * 2.8 + i / stars.length) % 1;
      star.visible = bell > 0.1;
      if (!star.visible) return;
      const a = i * 2.4 + k * 3;
      const r = 0.05 + (i % 5) * 0.02 + (1 - k) * 0.03;
      star.position.set(MOUTH.x + Math.cos(a) * r, 0.62 - k * 0.66, MOUTH.z + Math.sin(a) * r * 0.5);
      star.scale.setScalar(0.009 + Math.sin(k * Math.PI) * 0.018);
      star.material.opacity = Math.sin(k * Math.PI) * bell;
    });
    if (p > 0.26 && p < 0.64 && p - shed > 0.05) {
      shed = p;
      const w = wings[Math.floor(Math.random() * 2)];
      feathers.shed(w.outer * 0.2, 0.2, 0.0, 0.16);
    }
    if (p < shed) shed = 0;
    // 봉인 — 창이 꽂히는 순간 빛이 터진다.
    const flash = fxRamp(p, 0.64, 0.68) * (1 - fxRamp(p, 0.68, 0.86));
    blessing.visible = flash > 0;
    if (flash > 0) {
      blessing.position.copy(MOUTH).setZ(MOUTH.z + 0.12);
      blessing.scale.setScalar(0.1 + flash * 0.62);
      blessing.material.opacity = flash * 0.9;
    }
    const out = fxRamp(p, 0.645, 0.92);
    wave.visible = waveWide.visible = out > 0 && out < 1;
    if (wave.visible) {
      wave.position.copy(MOUTH);
      waveWide.position.copy(MOUTH);
      wave.scale.setScalar(0.06 + (1 - (1 - out) ** 2) * 0.44);
      waveWide.scale.setScalar(0.05 + (1 - (1 - out) ** 3) * 0.72);
      wave.material.opacity = (1 - out) * 0.9;
      waveWide.material.opacity = (1 - out) * 0.6;
    }
  };
  const endCharge = () => {
    charging = false;
    spinBoost = 0;
    shed = 0;
    hideFx();
    halo.scale.setScalar(1);
    wings.forEach((w) => setWing(w, 0));
  };

  const DRAW = 0.7;
  let awaken = 1;
  let kick = 0;
  let shotRing = 1;
  let time = 0;
  let swing = 0;
  let swingV = 0;
  let idleShed = 4;
  function animate(dt) {
    time += dt;
    feathers.animate(dt);
    spin += dt * (0.7 + spinBoost);
    halo.rotation.z = spin;
    haloInner.rotation.z = -spin * 2.4;
    // 별 장식이 흔들린다 — 쏘거나 재장전하면 크게.
    swingV += (-swing * 70 - swingV * 3.4) * dt;
    swing += swingV * dt;
    charm.rotation.x = swing + Math.sin(time * 1.3) * 0.05;
    charm.rotation.z = swing * 0.4;
    charmStar.rotation.x = Math.sin(time * 0.9) * 0.3;
    // 후광 둘레에서 반짝이는 빛.
    sparkles.forEach((sp, i) => {
      const a = i * 0.9 + time * (0.4 + (i % 3) * 0.12);
      const r = 0.1 + (i % 3) * 0.03;
      const tw = Math.max(0, Math.sin(time * (2.1 + i * 0.37) + i * 1.7));
      sp.visible = tw > 0.02;
      sp.position.set(halo.position.x + Math.cos(a) * r, halo.position.y + Math.sin(a) * r, halo.position.z + Math.sin(a * 1.7) * 0.03);
      sp.scale.setScalar(0.006 + tw * 0.016);
      sp.material.opacity = tw;
    });
    gem.rotation.y = time * 2;
    gold.envMapRotation.y = time * 0.12; // 빛이 금 위를 천천히 흐른다
    if (charging) {
      swingV += Math.sin(time * 9) * dt * 3;
      return;
    }
    kick = Math.max(0, kick - dt / 0.42);
    if (awaken >= 1) {
      idleShed -= dt;
      if (idleShed <= 0) { // 가만히 있어도 날개 끝에서 깃털이 가끔 한 장씩 떨어진다
        idleShed = 3.5 + Math.random() * 3;
        feathers.shed((Math.random() < 0.5 ? -1 : 1) * 0.09, y + 0.05, 0.0, 0.05);
      }
      halo.position.y = y + Math.sin(time * 1.8) * 0.004;
      wings.forEach((w) => setWing(w, kick * 0.3, -kick * 0.3));
      halo.scale.setScalar(1 + kick * 0.3);
      if (shotRing < 1) { // 쏠 때 총구에서 번지는 고리
        shotRing = Math.min(1, shotRing + dt / 0.3);
        wave.visible = shotRing < 1;
        wave.position.copy(MOUTH).setZ(MOUTH.z - shotRing * 0.14);
        wave.scale.setScalar(0.1 + (1 - (1 - shotRing) ** 2) * 0.3);
        wave.material.opacity = (1 - shotRing) * 0.85;
      }
      return;
    }
    // 꺼낼 때(레전드) — 날개가 활짝 펴져 한 번 치고, 후광이 위에서 내려앉으며 빛이 번진다.
    awaken = Math.min(1, awaken + dt / DRAW);
    const a = awaken;
    const open = a < 0.7 ? Math.min(1, fxRamp(a, 0, 0.24) * 1.15) : 1 - fxRamp(a, 0.7, 0.96) ** 2;
    const beat = Math.sin(fxRamp(a, 0.3, 0.76) * Math.PI * 2) * 0.45;
    wings.forEach((w) => setWing(w, open, beat));
    const fall = 1 - (1 - fxRamp(a, 0, 0.5)) ** 3;
    halo.position.y = y + (1 - fall) * 0.34;
    halo.scale.setScalar(1.6 - fall * 0.6);
    const flash = Math.sin(fxRamp(a, 0.34, 0.86) * Math.PI);
    blessing.visible = flash > 0;
    blessing.position.copy(MOUTH).setZ(MOUTH.z + 0.1);
    blessing.scale.setScalar(0.08 + flash * 0.46);
    blessing.material.opacity = flash * 0.8;
    const out = fxRamp(a, 0.5, 1);
    wave.visible = out > 0 && out < 1;
    wave.position.copy(MOUTH);
    wave.scale.setScalar(0.06 + (1 - (1 - out) ** 2) * 0.4);
    wave.material.opacity = (1 - out) * 0.8;
    stars.forEach((star, i) => {
      star.visible = out > 0 && out < 1;
      if (!star.visible) return;
      const turn = (i / stars.length) * Math.PI * 2;
      const r = (1 - (1 - out) ** 2) * (0.16 + (i % 4) * 0.05);
      star.position.set(MOUTH.x + Math.cos(turn) * r, MOUTH.y + Math.sin(turn) * r, MOUTH.z);
      star.scale.setScalar(0.009 + (1 - out) * 0.018);
      star.material.opacity = 1 - out;
    });
    if (a >= 1) {
      hideFx();
      halo.position.y = y;
      halo.scale.setScalar(1);
      wings.forEach((w) => setWing(w, 0));
    }
  }
  function onRelease() {
    kick = 1;
    shotRing = 0;
    swingV += 5;
    for (let i = 0; i < 3; i++) feathers.shed((Math.random() - 0.5) * 0.14, y + 0.06, -0.56 - Math.random() * 0.1, 0.34);
  }
  function onDraw() {
    awaken = 0;
    swingV += 3;
  }
  function reset() {
    awaken = 1;
    swing = swingV = 0;
    kick = 0;
    shotRing = 1;
    endCharge();
    halo.position.y = y;
    feathers.clear();
  }
  return {
    sight: sight.eye, group: g, muzzleZ: -0.79, flashColor: 0xffe9a0, onRelease, onDraw, animate, reset,
    reload: {
      style: "angelLance", rocket, support, palm: [0.012, -0.095, -0.53], palmRot: [0.35, 0, 0], charge, endCharge,
    },
  };
}

function makeVoidLauncher() {
  const g = new THREE.Group();
  const y = 0.02;
  const faceted = { y, seg: 8 };
  // 앞이 좁아진다 — 굵은 채로 끝나면 허리 자세에서 발사관이 핵을 통째로 가린다.
  g.add(lathe([
    [0.032, -0.4], [0.048, -0.4, true], [0.052, -0.39], [0.055, -0.36], [0.06, -0.31, true], [0.06, 0.16],
  ], VOID_SHELL, faceted));
  g.add(ring(0.05, 0.0018, VOID_GLOW, { y, z: -0.396, seg: 8, tubeSeg: 6 }));
  // 뒤 배기구 — 각진 나팔. 안쪽 깊은 곳이 보라색으로 달아올라 있다.
  g.add(lathe([[0.06, 0.15], [0.07, 0.18], [0.09, 0.235], [0.112, 0.29, true], [0.104, 0.297, true]], VOID_SHELL, faceted));
  g.add(lathe([[0.104, 0.297], [0.09, 0.27], [0.06, 0.2], [0.03, 0.17], [0, 0.165]], RPG_SOOT, { y, seg: 16 }));
  const vent = new THREE.Mesh(new THREE.CircleGeometry(0.04, 20), new THREE.MeshBasicMaterial({
    map: softPuffTexture(), color: 0xb25cff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  vent.position.set(0, y, 0.2);
  g.add(vent);
  // 앞뒤 외장판 두 벌 — 둘레에 빛나는 금이 간다.
  const sleeve = (z0, z1) => lathe([
    [0.06, z0], [0.07, z0 + 0.008, true], [0.0735, z0 + 0.022], [0.0735, z1 - 0.022], [0.07, z1 - 0.008, true], [0.06, z1],
  ], VOID_TRIM, faceted);
  g.add(sleeve(-0.27, -0.09), sleeve(-0.05, 0.12));
  for (const rz of [-0.262, -0.098, -0.042, 0.112]) g.add(ring(0.0705, 0.0016, VOID_GLOW, { y, z: rz, seg: 8, tubeSeg: 6 }));
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 8;
    for (const [mid, len] of [[-0.18, 0.13], [0.035, 0.12]]) {
      g.add(box(0.0022, 0.0022, len, VOID_GLOW, Math.cos(a) * 0.0742, y + Math.sin(a) * 0.0742, mid));
    }
  }

  // 세 갈래 발톱 — 뿌리는 어둡고 끝으로 갈수록 빛을 띤다.
  const dark = new THREE.Color(0x2e2547);
  const lit = new THREE.Color(0xd6a4ff);
  const claws = [];
  for (const deg of [90, 210, 330]) {
    const a = (deg * Math.PI) / 180;
    const at = (r, z) => new THREE.Vector3(Math.cos(a) * r, y + Math.sin(a) * r, z);
    const curve = new THREE.CatmullRomCurve3([at(0.058, -0.33), at(0.118, -0.4), at(0.15, -0.53), at(0.128, -0.66), at(0.07, -0.72)]);
    const geo = taperedSweep(curve, (t) => 0.017 * (1 - t) + 0.0015, (t, c) => c.copy(dark).lerp(lit, t * t), 28, 6);
    // 뿌리를 축으로 벌어진다 — 재장전 때 새 핵이 들어갈 자리를 연다.
    const root = at(0.058, -0.33);
    const pivot = new THREE.Group();
    pivot.position.copy(root);
    const claw = new THREE.Mesh(geo, VOID_CLAW);
    claw.position.copy(root).negate();
    pivot.add(claw);
    g.add(pivot);
    claws.push({ pivot, axis: new THREE.Vector3(-Math.sin(a), Math.cos(a), 0) });
  }

  // 핵 — 재장전 때 이 그룹째로 들고 와 발톱 사이에 놓는다. 쏘면 작아졌다가 다시 뭉친다(pulse).
  const orb = new THREE.Group();
  orb.position.set(0, y, -0.56);
  const pulse = new THREE.Group();
  orb.add(pulse);
  pulse.add(new THREE.Mesh(new THREE.SphereGeometry(0.075, 36, 26), VOID_CORE));
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: softPuffTexture(), color: 0x9b4dff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  halo.scale.setScalar(0.3);
  halo.renderOrder = -1; // 검은 핵이 그 앞에 그려져 테두리만 빛난다
  pulse.add(halo);
  const diskCanvas = document.createElement("canvas");
  diskCanvas.width = diskCanvas.height = 256;
  drawVoidDisk(diskCanvas.getContext("2d"), 256);
  const diskTex = new THREE.CanvasTexture(diskCanvas);
  diskTex.colorSpace = THREE.SRGBColorSpace;
  const disk = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.28), new THREE.MeshBasicMaterial({
    map: diskTex, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
  }));
  disk.rotation.x = 1.18;
  pulse.add(disk);
  g.add(orb);

  // 조준기 받침 팔 — 발사관 왼쪽 옆구리에서 비스듬히 올라간다. 방아쇠 뭉치·손잡이는 RPG와 같은 자리다.
  const arm = roundedBox(0.014, 0.1, 0.05, 0.004, VOID_TRIM, -0.092, 0.092, -0.09);
  arm.rotation.z = 0.68;
  g.add(arm);
  g.add(roundedBox(0.05, 0.01, 0.04, 0.003, VOID_TRIM, -0.125, 0.128, -0.09));
  g.add(roundedBox(0.034, 0.024, 0.14, 0.007, VOID_TRIM, 0, y - 0.078, 0.03));
  g.add(triggerGroup(VOID_TRIM, 0, y - 0.112, -0.008, 0.85));
  g.add(pistolGrip(VOID_SHELL, 0, -0.122, 0.075, { tilt: 0.3 }));
  const foreGrip = roundedBox(0.034, 0.09, 0.04, 0.014, VOID_SHELL, 0, -0.082, -0.27);
  foreGrip.rotation.x = 0.1;
  g.add(foreGrip);
  g.add(makeHand(0, -0.112, 0.075, 0.3));
  const support = makeHand(0.095, -0.02, -0.28, 0.05);
  g.add(support);
  const sight = ladderSight({ x: -0.125, y: 0.165, z: -0.05 });
  g.add(sight.group);

  // 재장전(레전드) — 발톱이 벌어지고 사방의 공허가 빨려 들어 새 핵이 응축된다. 진행률에 맞춰 그린다(reloadAnim.js의 voidForge).
  const motes = Array.from({ length: 26 }, (_, i) => fxSprite(g, i % 4 ? 0xb06bff : 0xffffff));
  const bands = [0, 1, 2].map(() => fxRing(g, 0xc98bff, 0.92));
  const surges = [0, 1, 2, 3].map(() => fxSprite(g, 0xe0c0ff));
  const wave = fxRing(g, 0xe6ccff, 0.78);
  const flare = fxSprite(g, 0xd6a4ff);
  const charge = (p) => {
    const center = orb.position;
    const spread = fxRamp(p, 0.02, 0.13) * (1 - fxRamp(p, 0.7, 0.735));
    const settle = fxRamp(p, 0.735, 0.88);
    const rebound = p > 0.735 ? Math.sin(settle * Math.PI * 3) * (1 - settle) * 0.1 : 0; // 닫힌 충격으로 떨린다
    for (const c of claws) c.pivot.setRotationFromAxisAngle(c.axis, -spread * 0.62 + rebound);

    // 핵 — 쓰던 것이 꺼지고, 새 핵이 크게 부풀었다가 발톱에 눌려 제 크기로 돌아온다.
    const grow = fxRamp(p, 0.16, 0.7);
    const size = p < 0.1 ? 1 - fxRamp(p, 0, 0.1) : p < 0.7 ? grow * grow * 1.55 : 1.55 - fxRamp(p, 0.7, 0.8) * 0.55;
    pulse.scale.setScalar(Math.max(0.001, size));
    vent.material.opacity = Math.min(1, 0.4 + grow * 0.6);

    const gathering = p > 0.12 && p < 0.72;
    motes.forEach((mote, i) => {
      mote.visible = gathering;
      if (!gathering) return;
      const k = (p * 3.4 + i / motes.length) % 1;
      const r = 0.46 * (1 - k) ** 1.3 + 0.03;
      const a = i * 2.4 + k * 6.5;
      mote.position.set(center.x + Math.cos(a) * r, center.y + Math.sin(a) * r, center.z + ((i % 5) - 2) * 0.05 * (1 - k));
      mote.scale.setScalar(0.012 + k * 0.02);
      mote.material.opacity = Math.min(1, k * 3);
    });
    // 핵 둘레로 조여드는 고리 셋.
    bands.forEach((band, i) => {
      const k = fxRamp(p, 0.2 + i * 0.13, 0.62 + i * 0.03);
      band.visible = k > 0 && k < 1;
      if (!band.visible) return;
      band.position.copy(center);
      band.rotation.set(0.5 + i * 0.5, i * 0.7, p * 9);
      band.scale.setScalar(0.34 * (1 - k) + 0.1);
      band.material.opacity = Math.sin(k * Math.PI) * 0.9;
    });
    // 발사관을 따라 앞으로 달리는 빛 — 뒤에서 끌어 올린 힘이 앞으로 모인다.
    surges.forEach((surge, i) => {
      surge.visible = gathering;
      if (!gathering) return;
      const k = (p * 3 + i / surges.length) % 1;
      const a = (i / surges.length) * Math.PI * 2 + Math.PI / 8;
      surge.position.set(Math.cos(a) * 0.076, y + Math.sin(a) * 0.076, 0.1 - k * 0.5);
      surge.scale.setScalar(0.03 + Math.sin(k * Math.PI) * 0.03);
    });
    // 발톱이 닫히는 충격.
    const blast = fxRamp(p, 0.7, 0.84);
    wave.visible = flare.visible = blast > 0 && blast < 1;
    if (wave.visible) {
      wave.position.copy(center);
      wave.scale.setScalar(0.05 + blast * 0.6);
      wave.material.opacity = (1 - blast) * 0.9;
      flare.position.copy(center);
      flare.scale.setScalar(0.08 + Math.sin(blast * Math.PI) * 0.62);
    }
  };
  const endCharge = () => {
    for (const c of claws) c.pivot.rotation.set(0, 0, 0);
    pulse.scale.setScalar(1);
    for (const fx of [...motes, ...bands, ...surges, wave, flare]) fx.visible = false;
  };

  let t = 0;
  let spent = 0;
  let awaken = 1; // 꺼낸 뒤 흐른 비율(1이면 쉬는 중)
  const DRAW = 0.72;
  function onRelease() { spent = 1; }
  function onDraw() { awaken = 0; }
  function animate(dt) {
    t += dt;
    spent = Math.max(0, spent - dt / 0.42);
    disk.rotation.z -= dt * 2.6;
    pulse.scale.setScalar(1 - spent * 0.82);
    const breath = 0.5 + 0.5 * Math.sin(t * 2.2);
    halo.material.opacity = 0.62 + breath * 0.28;
    vent.material.opacity = 0.5 + breath * 0.4;
    // 꺼낼 때(레전드) — 재장전의 응축을 짧게 압축해 보여 준다. 잠든 발사관이 공허를 빨아들여 깨어나고 발톱이 물린다.
    if (awaken < 1) {
      awaken = Math.min(1, awaken + dt / DRAW);
      if (awaken >= 1) endCharge();
      else charge(0.14 + awaken * 0.74);
    }
  }
  function reset() {
    spent = 0;
    awaken = 1;
    endCharge();
  }

  return {
    sight: sight.eye, group: g, muzzleZ: -0.7, muzzleY: y, flashColor: 0xb25cff, onRelease, onDraw, animate, reset,
    reload: { style: "voidForge", support, palm: [0.012, -0.095, -0.53], palmRot: [0.35, 0, 0], charge, endCharge },
  };
}

// 굵고 짧은 연료 탱크 + 호스 + 훨씬 굵은 분사구 + 끝에 빨갛게 달아오른 점화 고리 —
// "총알이 아니라 화염을 내뿜는다"는 걸 생김새만으로 알 수 있게 한다. 탱크 두 통과 압력
// 계기판, 꼬인 호스, 방열 홈이 난 분사구로 장비처럼 보이게 다듬었다.
// 몸통 뒤 아래에서 시작해 아래·뒤로 화면 밖(배낭)까지 내려가는 호스 — 화염방사기·연기 발사기 공용.
function addPackHose(g) {
  const hose = new THREE.Group();
  hose.userData.reloadProp = true; // 상점 그림에서는 뗀다 — 호스가 길어서 총이 작게 찍힌다
  g.add(hose);
  const hoseCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.0, -0.04, 0.1),
    new THREE.Vector3(0.03, -0.06, 0.17),
    new THREE.Vector3(0.09, -0.16, 0.2),
    new THREE.Vector3(0.14, -0.34, 0.16),
    new THREE.Vector3(0.18, -0.6, 0.12),
  ]);
  hose.add(new THREE.Mesh(new THREE.TubeGeometry(hoseCurve, 32, 0.017, 12, false), FT_HOSE));
  // 꼰 무늬 — 호스를 따라 가는 고리를 촘촘히.
  for (let i = 1; i < 22; i++) {
    const t = i / 22;
    const b = ring(0.0175, 0.0022, DARK, { seg: 12 });
    b.position.copy(hoseCurve.getPointAt(t));
    b.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), hoseCurve.getTangentAt(t));
    hose.add(b);
  }
  // 몸통 쪽 금속 이음쇠(육각 너트).
  g.add(cyl(0.024, 0.024, 0.026, STEEL, { y: -0.04, z: 0.095, seg: 6 }));
  g.add(cyl(0.02, 0.02, 0.016, BRASS, { y: -0.04, z: 0.115, seg: 14 }));
}

// 화염방사기 — 진짜 같게(사용자 요청 — "화염방사기 디자인을 진짜 같게"). 예전엔 검은 통에
// 주황 고리를 두르고 총 밑에 연료통 두 개를 매단 모양이라 장난감처럼 보였다. 실제 휴대용
// 화염방사기는 **연료를 배낭에 메고 손에는 분사기(완드)만** 든다. 그 구조를 따른다:
//   - 뒤 손잡이 + 방아쇠, 몸통 위 **압력계**(유리 + 바늘), 오른쪽 안전 레버
//   - 앞쪽 연료 밸브(빨간 휠)와 수직 앞 손잡이 + 연료 레버
//   - **구멍 뚫린 방열 덮개**를 씌운 분사관, 노란·검은 위험 표시 띠
//   - 열에 그을린 **황동 노즐**과 그 아래 **점화관 끝의 작은 파란 불꽃**(일렁인다)
//   - 점화용 프로판 통(빨강), 몸통 뒤에서 아래로 화면 밖까지 이어지는 꼰 연료 호스(배낭으로)
// 쏘는 동안 노즐 끝이 달아오르고(onRelease — 발사마다), 멈추면 천천히 식는다(animate).
const FT_OD = new THREE.MeshStandardMaterial({ color: 0x4b5320, roughness: 0.82, metalness: 0.12 }); // 국방색
const FT_SHIELD = new THREE.MeshStandardMaterial({ color: 0x5b6068, roughness: 0.45, metalness: 0.65 });
const FT_HOSE = new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: 0.75, metalness: 0.1 });
const FT_HAZARD = new THREE.MeshStandardMaterial({ color: 0xf2c230, roughness: 0.55 });
const FT_RED = new THREE.MeshStandardMaterial({ color: 0xb3261e, roughness: 0.5, metalness: 0.2 });
const FT_BRASS_DARK = new THREE.MeshStandardMaterial({ color: 0x7a5426, roughness: 0.4, metalness: 0.75 });

function makeFlamethrower() {
  const g = new THREE.Group();

  // ── 몸통(리시버) — 국방색 폴리머 + 아래 금속 판 ──
  g.add(roundedBox(0.074, 0.088, 0.22, 0.02, FT_OD, 0, 0, -0.02));
  g.add(box(0.078, 0.012, 0.2, BLUED, 0, -0.046, -0.02));
  for (let i = 0; i < 4; i++) g.add(box(0.078, 0.006, 0.014, DARK, 0, 0.02, -0.08 + i * 0.03)); // 손 미끄럼 홈
  // 오른쪽 안전 레버(빨강)와 축.
  const lever = box(0.008, 0.012, 0.05, FT_RED, 0.041, 0.012, 0.02);
  lever.rotation.x = -0.35;
  g.add(lever);
  g.add(cyl(0.008, 0.008, 0.008, STEEL, { x: 0.04, y: 0.012, z: 0.04, axis: "x", seg: 10 }));

  // 압력계 — 몸통 위. 베젤 + 흰 눈금판 + 빨간 바늘 + 유리.
  const gauge = new THREE.Group();
  gauge.add(cyl(0.012, 0.014, 0.02, BLUED, { y: -0.012, axis: "y", seg: 12 })); // 목
  gauge.add(cyl(0.028, 0.028, 0.016, STEEL, { seg: 24 })); // 베젤(정면을 본다)
  gauge.add(cyl(0.024, 0.024, 0.004, CASE_WHITE, { z: 0.006, seg: 24 }));
  for (let i = 0; i < 7; i++) {
    const a = -2.2 + (i / 6) * 4.4;
    gauge.add(box(0.0015, 0.005, 0.001, DARK, Math.sin(a) * 0.019, Math.cos(a) * 0.019, 0.0085).rotateZ(-a));
  }
  const needle = box(0.0018, 0.018, 0.0012, FT_RED, 0, 0.006, 0.009);
  needle.geometry.translate(0, 0.006, 0);
  needle.position.y = 0;
  needle.rotation.z = -0.6;
  gauge.add(needle);
  gauge.add(cyl(0.024, 0.024, 0.002, GLASS_SEE_THROUGH, { z: 0.01, seg: 24 }));
  gauge.position.set(-0.02, 0.07, -0.01);
  gauge.rotation.x = -0.35; // 쥔 사람 쪽으로 살짝 눕힌다
  g.add(gauge);

  // 뒤 손잡이 + 방아쇠.
  g.add(triggerGroup(BLUED, 0, -0.06, 0.05));
  g.add(pistolGrip(FT_OD, 0, -0.12, 0.1, { tilt: 0.3 }));

  // ── 연료 밸브 블록 + 빨간 밸브 휠(왼쪽) ──
  g.add(roundedBox(0.064, 0.07, 0.07, 0.012, BLUED, 0, -0.004, -0.16));
  g.add(cyl(0.008, 0.008, 0.03, STEEL, { x: -0.044, y: 0.0, z: -0.16, axis: "x", seg: 10 }));
  const wheel = new THREE.Group();
  wheel.add(ring(0.022, 0.0045, FT_RED, { axis: "x", seg: 22 }));
  for (let i = 0; i < 3; i++) {
    const spoke = box(0.004, 0.042, 0.004, FT_RED);
    spoke.rotation.x = (i / 3) * Math.PI;
    wheel.add(spoke);
  }
  wheel.position.set(-0.06, 0, -0.16);
  g.add(wheel);

  // 수직 앞 손잡이 + 그 앞의 연료 레버.
  g.add(pistolGrip(FT_OD, 0, -0.1, -0.22, { h: 0.12, tilt: 0.02, grooves: 4 }));
  const fuelLever = box(0.014, 0.05, 0.01, BLUED, 0, -0.07, -0.265);
  fuelLever.rotation.x = 0.25;
  g.add(fuelLever);

  // ── 분사관(완드) + 구멍 뚫린 방열 덮개 ──
  g.add(cyl(0.02, 0.022, 0.44, FT_SHIELD, { y: 0.005, z: -0.42, seg: 18 }));
  g.add(cyl(0.035, 0.035, 0.3, FT_SHIELD, { y: 0.005, z: -0.44, seg: 24, open: true })); // 덮개
  g.add(cyl(0.031, 0.031, 0.302, DARK, { y: 0.005, z: -0.44, seg: 24, open: true })); // 덮개 안쪽 그림자
  for (const bz of [-0.3, -0.44, -0.58]) g.add(ring(0.036, 0.004, BLUED, { y: 0.005, z: bz, seg: 24 }));
  for (let row = 0; row < 7; row++) {
    for (let k = 0; k < 6; k++) {
      const a = Math.PI * 0.18 + (k / 5) * Math.PI * 0.64; // 위쪽 반원에만
      const hole = box(0.01, 0.01, 0.014, DARK,
        Math.cos(a) * 0.0355, 0.005 + Math.sin(a) * 0.0355, -0.33 - row * 0.034 - (k % 2) * 0.017);
      hole.rotation.z = a - Math.PI / 2;
      g.add(hole);
    }
  }
  // 위험 표시 띠 — 노랑·검정 번갈아.
  for (let i = 0; i < 6; i++) {
    g.add(cyl(0.0365, 0.0365, 0.008, i % 2 ? DARK : FT_HAZARD, { y: 0.005, z: -0.282 - i * 0.008, seg: 24 }));
  }

  // ── 노즐 — 앞으로 벌어지는 황동, 끝은 그을림 + 열이 오르면 빛난다 ──
  const heatMat = new THREE.MeshStandardMaterial({
    color: 0x3a2a1e, emissive: 0xff5a1a, emissiveIntensity: 0, roughness: 0.6, metalness: 0.4,
  });
  g.add(cyl(0.03, 0.022, 0.06, FT_BRASS_DARK, { y: 0.005, z: -0.62, seg: 22 }));
  // 그을린 끝 — **고리**다(속이 뚫려 있다). 막힌 원기둥으로 만들었더니 정면에서 노즐 구멍을
  // 주황 원판이 막아 버렸다(찍어 보고 고쳤다).
  g.add(ring(0.025, 0.0065, heatMat, { y: 0.005, z: -0.652, seg: 24 }));
  g.add(cyl(0.017, 0.017, 0.07, DARK, { y: 0.005, z: -0.622, seg: 18, open: true })); // 안쪽 구멍 벽
  g.add(cyl(0.017, 0.017, 0.002, RUBBER, { y: 0.005, z: -0.6, seg: 18 })); // 구멍 안 깊은 곳(까맣게)

  // 점화관 — 노즐 아래로 나란히 뻗어 끝에서 작은 파란 불꽃이 늘 탄다(실제 화염방사기의 상징).
  g.add(cyl(0.0065, 0.0065, 0.22, STEEL, { y: -0.034, z: -0.54, seg: 10 }));
  g.add(cyl(0.009, 0.009, 0.014, FT_BRASS_DARK, { y: -0.034, z: -0.652, seg: 12 }));
  const pilotMat = new THREE.MeshBasicMaterial({
    color: 0x6fb6ff, transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const pilotCoreMat = new THREE.MeshBasicMaterial({
    color: 0xe8f6ff, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const pilot = new THREE.Group();
  // 불꽃은 바늘처럼 뾰족하면 안 된다 — 밑동이 둥근 물방울 꼴(공 + 짧은 원뿔) + 둘레의 옅은 빛.
  const outer = new THREE.Mesh(new THREE.ConeGeometry(0.009, 0.026, 12), pilotMat);
  outer.rotation.x = -Math.PI / 2;
  outer.position.z = -0.017;
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.009, 12, 10), pilotMat);
  bulb.position.z = -0.004;
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.0045, 10, 8), pilotCoreMat);
  core.position.z = -0.006;
  const haloMat = new THREE.MeshBasicMaterial({
    color: 0x4f9dff, transparent: true, opacity: 0.18, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const halo = new THREE.Mesh(new THREE.SphereGeometry(0.02, 12, 10), haloMat);
  halo.position.z = -0.01;
  pilot.add(outer, bulb, core, halo);
  pilot.position.set(0, -0.034, -0.66);
  g.add(pilot);

  // 점화용 프로판 통 — 분사관 아래, 앞 손잡이 앞쪽에 띠로 묶여 있다.
  g.add(cyl(0.028, 0.028, 0.14, FT_RED, { y: -0.062, z: -0.42, seg: 20 }));
  g.add(cyl(0.022, 0.028, 0.02, FT_RED, { y: -0.062, z: -0.5, seg: 20 }));
  g.add(cyl(0.01, 0.012, 0.02, BRASS, { y: -0.062, z: -0.52, seg: 12 }));
  for (const bz of [-0.38, -0.46]) g.add(ring(0.03, 0.004, BLUED, { y: -0.062, z: bz, seg: 20 }));
  g.add(box(0.012, 0.03, 0.02, BLUED, 0, -0.03, -0.42)); // 통을 매는 걸이

  addPackHose(g);

  // 멜빵 고리.
  g.add(ring(0.012, 0.0035, STEEL, { axis: "x", x: -0.04, y: -0.03, z: 0.06, seg: 14 }));
  g.add(ring(0.012, 0.0035, STEEL, { axis: "x", x: -0.04, y: -0.02, z: -0.3, seg: 14 }));

  g.add(makeHand(0, -0.11, 0.1, 0.3)); // 방아쇠 손
  g.add(makeHand(0, -0.13, -0.22, 0.02)); // 앞 손잡이를 쥔 손

  let heat = 0;
  let flick = 0;
  function onRelease() {
    heat = Math.min(1, heat + 0.12); // 쏠 때마다 달아오른다(초당 약 8발)
  }
  function animate(dt) {
    heat = Math.max(0, heat - dt * 0.35); // 멈추면 3초쯤에 걸쳐 식는다
    heatMat.emissiveIntensity = heat * 2.2;
    heatMat.color.setRGB(0.23 + heat * 0.25, 0.16 + heat * 0.08, 0.12);
    // 점화 불꽃 — 늘 일렁인다. 쏘는 중엔 조금 커진다.
    flick += dt * 22;
    const f = 1 + Math.sin(flick) * 0.12 + Math.sin(flick * 2.7) * 0.08;
    pilot.scale.set(1, 1, f * (1 + heat * 0.35));
    pilotMat.opacity = 0.55 + Math.sin(flick * 1.9) * 0.12;
    haloMat.opacity = 0.14 + heat * 0.1 + Math.sin(flick * 1.3) * 0.04;
    // 압력계 바늘 — 쏘는 동안 압력이 떨어졌다가 멈추면 돌아온다.
    needle.rotation.z = -0.6 + heat * 0.9 + Math.sin(flick * 0.7) * 0.02;
  }
  return { group: g, muzzleZ: -0.66, onRelease, animate };
}

// 가장자리가 스르르 사라지는 연기 한 줌.
function softPuffTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext("2d");
  const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 31);
  grad.addColorStop(0, "rgba(255,255,255,0.9)");
  grad.addColorStop(0.5, "rgba(255,255,255,0.4)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(canvas);
}

// 화염방사기의 "연기 발사기" 스킨 — 쥐는 자리·총구 위치는 화염방사기와 같다. 불 대신 연기를 뿜는
// 장비답게 분사관 위에 흰 연기통 두 개를 얹고, 끝은 넓게 벌어진 타공 분사구다. 쉬는 동안에도
// 분사구에서 연기가 조금씩 샌다. 불꽃은 main.js가 스킨을 보고 연기로 바꾼다(flameFx.setStyle).
function makeSmokeLauncher() {
  const g = new THREE.Group();

  // 몸통 + 손잡이.
  g.add(roundedBox(0.078, 0.09, 0.26, 0.022, SMOKE_BODY, 0, 0, -0.04));
  g.add(box(0.082, 0.012, 0.22, SMOKE_DARK, 0, -0.046, -0.04));
  for (let i = 0; i < 5; i++) g.add(box(0.082, 0.005, 0.012, SMOKE_DARK, 0, 0.02, -0.11 + i * 0.03));
  g.add(triggerGroup(BLUED, 0, -0.06, 0.05));
  g.add(pistolGrip(SMOKE_DARK, 0, -0.12, 0.1, { tilt: 0.3 }));
  g.add(pistolGrip(SMOKE_DARK, 0, -0.1, -0.22, { h: 0.12, tilt: 0.02, grooves: 4 }));

  // 분사관 — 몸통에서 앞으로 굵어졌다가 넓은 나팔로 벌어진다.
  g.add(lathe([
    [0.016, -0.665], [0.066, -0.665, true], [0.07, -0.66], [0.066, -0.655, true], [0.052, -0.62], [0.04, -0.58],
    [0.033, -0.54], [0.03, -0.5, true], [0.034, -0.495, true], [0.034, -0.47, true], [0.03, -0.465, true],
    [0.03, -0.2],
  ], SMOKE_BODY, { y: 0.005 }));
  g.add(lathe([[0.066, -0.664], [0.05, -0.63], [0.03, -0.59], [0, -0.57]], SMOKE_DARK, { y: 0.005 })); // 나팔 안쪽
  // 타공판 — 나팔 안쪽의 작은 구멍 무늬.
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    g.add(cyl(0.005, 0.005, 0.002, RUBBER, { x: Math.cos(a) * 0.02, y: 0.005 + Math.sin(a) * 0.02, z: -0.576, seg: 8 }));
  }
  for (const bz of [-0.3, -0.38]) g.add(ring(0.032, 0.004, BLUED, { y: 0.005, z: bz, seg: 22 }));

  // 연기통 둘 — 분사관 위 양옆에 띠로 묶여 있고, 앞쪽은 밸브로 분사관에 이어진다.
  for (const side of [-1, 1]) {
    const x = side * 0.036;
    g.add(lathe([
      [0, -0.45], [0.012, -0.447], [0.024, -0.43], [0.028, -0.405], [0.028, -0.2], [0.024, -0.178], [0.012, -0.17], [0, -0.17],
    ], SMOKE_CAN, { x, y: 0.058, seg: 22 }));
    g.add(cyl(0.0285, 0.0285, 0.03, SMOKE_MARK, { x, y: 0.058, z: -0.34, seg: 22 })); // 노란 표시 띠
    g.add(cyl(0.0285, 0.0285, 0.006, SMOKE_DARK, { x, y: 0.058, z: -0.32, seg: 22 }));
    g.add(cyl(0.007, 0.007, 0.03, STEEL, { x, y: 0.058, z: -0.462, seg: 10 }));
    g.add(cyl(0.012, 0.012, 0.012, FT_RED, { x, y: 0.058, z: -0.482, seg: 12 })); // 밸브 손잡이
    g.add(box(0.01, 0.032, 0.012, STEEL, x, 0.03, -0.462));
  }
  for (const bz of [-0.24, -0.4]) g.add(roundedBox(0.128, 0.012, 0.018, 0.004, SMOKE_DARK, 0, 0.09, bz));

  // 압력계.
  const needle = box(0.0018, 0.018, 0.0012, FT_RED, 0, 0.006, 0.009);
  needle.geometry.translate(0, 0.006, 0);
  needle.position.y = 0;
  needle.rotation.z = -0.6;
  const gauge = new THREE.Group();
  gauge.add(cyl(0.024, 0.024, 0.012, STEEL, { seg: 22 }));
  gauge.add(cyl(0.021, 0.021, 0.004, CASE_WHITE, { z: 0.006, seg: 22 }));
  gauge.add(needle);
  gauge.position.set(0, 0.066, 0.03);
  gauge.rotation.x = -0.35;
  g.add(gauge);

  addPackHose(g);
  g.add(makeHand(0, -0.11, 0.1, 0.3));
  g.add(makeHand(0, -0.13, -0.22, 0.02));

  // 쉬는 동안 분사구에서 새어 나오는 연기 세 줌 — 커지며 옅어졌다가 처음으로 돌아온다.
  const puffTex = softPuffTexture();
  const puffs = [];
  for (let i = 0; i < 3; i++) {
    const mat = new THREE.SpriteMaterial({ map: puffTex, color: 0xdfe2e5, transparent: true, opacity: 0, depthWrite: false });
    const mesh = new THREE.Sprite(mat);
    mesh.userData.reloadProp = true; // 상점 미리보기에서는 뗀다
    g.add(mesh);
    puffs.push({ mesh, mat, t: i / 3 });
  }
  let heat = 0;
  function onRelease() {
    heat = Math.min(1, heat + 0.12);
  }
  function animate(dt) {
    heat = Math.max(0, heat - dt * 0.35);
    needle.rotation.z = -0.6 + heat * 0.9;
    for (const p of puffs) {
      p.t = (p.t + dt * 0.55) % 1;
      p.mesh.position.set(Math.sin(p.t * 6 + p.t) * 0.012, 0.01 + p.t * 0.09, -0.68 - p.t * 0.04);
      p.mesh.scale.setScalar(0.07 + p.t * 0.16);
      p.mat.opacity = 0.42 * Math.sin(p.t * Math.PI);
    }
  }
  return { group: g, muzzleZ: -0.66, flashColor: 0xd8dcdf, onRelease, animate };
}

// 화염방사기의 "픽셀 화염방사기" 스킨 — 도트 그림을 그대로 세운 화염방사기. 불꽃도 네모난 도트로 나간다(weaponFx.js의
// "pixel"). 쥐는 자리·총구 위치는 화염방사기와 같다. 노즐 앞의 작은 불씨 도트가 쉬는 동안에도 깜빡인다.
// 화염방사기의 "공허 방사기" 스킨(신성, 사용자 요청) — 불 대신 보라색 공허를 뿜는다(weaponFx.js의 void). 흑요석 분사관이 나팔처럼 벌어지고 입 속에서
// 공허가 소용돌이치며, 몸통 위 유리관에 구슬이 갇혀 있다. 쏘는 동안 소용돌이가 빨라지고 구슬이 쪼그라든다. 쥐는 자리·사거리·피해는 화염방사기와 같다.
function makeVoidFlamethrower() {
  const g = new THREE.Group();
  const y = 0.005;
  g.add(roundedBox(0.074, 0.088, 0.22, 0.012, VOID_SHELL, 0, 0, -0.02));
  g.add(box(0.078, 0.012, 0.2, VOID_TRIM, 0, -0.046, -0.02));
  g.add(box(0.0785, 0.0036, 0.19, VOID_GLOW, 0, 0.016, -0.02));
  g.add(triggerGroup(VOID_TRIM, 0, -0.06, 0.05));
  g.add(pistolGrip(VOID_SHELL, 0, -0.12, 0.1, { tilt: 0.3 }));
  g.add(roundedBox(0.064, 0.07, 0.07, 0.01, VOID_TRIM, 0, -0.004, -0.16));
  g.add(pistolGrip(VOID_SHELL, 0, -0.1, -0.22, { h: 0.12, tilt: 0.02, grooves: 4 }));

  // 구슬을 가둔 유리관 — 몸통 위, 내 눈에 보이는 자리다.
  g.add(cyl(0.031, 0.031, 0.17, GLASS_SEE_THROUGH, { y: 0.082, z: -0.05, seg: 20, open: true }));
  for (const rz of [-0.134, 0.034]) g.add(cyl(0.034, 0.034, 0.014, VOID_TRIM, { y: 0.082, z: rz, seg: 8 }));
  for (const side of [-1, 1]) g.add(box(0.008, 0.038, 0.02, VOID_TRIM, side * 0.022, 0.056, -0.05));
  const orb = voidOrb(0.022);
  orb.group.position.set(0, 0.082, -0.05);
  g.add(orb.group);

  // 분사관 — 뒤는 좁고 앞으로 갈수록 각지게 벌어진다.
  g.add(lathe([
    [0.021, -0.2], [0.024, -0.36], [0.028, -0.5], [0.04, -0.59], [0.058, -0.64], [0.07, -0.655, true], [0.072, -0.665, true], [0.062, -0.668],
  ], VOID_SHELL, { y, seg: 8 }));
  g.add(lathe([[0.062, -0.668], [0.044, -0.63], [0.022, -0.59], [0, -0.58]], RPG_SOOT, { y, seg: 16 }));
  for (const [rz, r] of [[-0.28, 0.027], [-0.4, 0.029], [-0.52, 0.033]]) g.add(ring(r, 0.003, VOID_GLOW, { y, z: rz, seg: 8, tubeSeg: 6 }));
  g.add(ring(0.07, 0.003, VOID_GLOW, { y, z: -0.666, seg: 8, tubeSeg: 6 }));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    g.add(box(0.0024, 0.0024, 0.2, VOID_GLOW, Math.cos(a) * 0.03, y + Math.sin(a) * 0.03, -0.42));
  }
  const dark = new THREE.Color(0x2e2547);
  const lit = new THREE.Color(0xd6a4ff);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const at = (r, z) => new THREE.Vector3(Math.cos(a) * r, y + Math.sin(a) * r, z);
    const curve = new THREE.CatmullRomCurve3([at(0.066, -0.65), at(0.082, -0.685), at(0.072, -0.72), at(0.044, -0.74)]);
    g.add(new THREE.Mesh(taperedSweep(curve, (t) => 0.0072 * (1 - t) + 0.001, (t, c) => c.copy(dark).lerp(lit, t * t), 14, 6), VOID_CLAW));
  }
  const vortex = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 0.14), new THREE.MeshBasicMaterial({
    map: voidDiskTexture(), transparent: true, opacity: 0.75, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
  }));
  vortex.position.set(0, y, -0.645);
  g.add(vortex);

  addPackHose(g);
  g.add(makeHand(0, -0.11, 0.1, 0.3));
  g.add(makeHand(0, -0.13, -0.22, 0.02));

  const wisps = voidWisps(g, 6, (out, t, seed) => {
    const a = seed + t * 5;
    const r = 0.076 + t * 0.03;
    out.set(Math.cos(a) * r, y + Math.sin(a) * r, -0.68 - t * 0.08);
  });
  // 꺼낼 때 — 사방의 빛이 소용돌이로 빨려 들고 고리가 번진다.
  const MOUTH = new THREE.Vector3(0, y, -0.66);
  const motes = Array.from({ length: 16 }, (_, i) => fxSprite(g, i % 4 ? 0xb06bff : 0xffffff));
  const wave = fxRing(g, 0xe6ccff, 0.88);
  const DRAW = 0.6;
  let waking = 1;
  let heat = 0;
  function onRelease() { heat = Math.min(1, heat + 0.12); }
  function onDraw() { waking = 0; }
  function hideFx() {
    for (const fx of [...motes, wave]) fx.visible = false;
  }
  function reset() {
    waking = 1;
    heat = 0;
    orb.group.scale.setScalar(1);
    hideFx();
  }
  function animate(dt) {
    orb.animate(dt);
    wisps(dt);
    heat = Math.max(0, heat - dt * 0.5);
    vortex.rotation.z -= dt * (3 + heat * 16);
    vortex.material.opacity = 0.7 + heat * 0.3;
    orb.group.scale.setScalar(1 - heat * 0.55);
    if (waking >= 1) return;
    waking = Math.min(1, waking + dt / DRAW);
    motes.forEach((mote, i) => {
      const k = (waking * 1.7 + i / motes.length) % 1;
      const r = 0.34 * (1 - k) ** 1.3 + 0.02;
      const a = i * 2.4 + k * 7;
      mote.visible = waking < 0.7;
      mote.position.set(MOUTH.x + Math.cos(a) * r, MOUTH.y + Math.sin(a) * r, MOUTH.z - (1 - k) * 0.08);
      mote.scale.setScalar(0.012 + k * 0.024);
      mote.material.opacity = Math.min(1, k * 3);
    });
    const out = fxRamp(waking, 0.66, 1);
    wave.visible = out > 0 && out < 1;
    wave.position.copy(MOUTH);
    wave.scale.setScalar(0.06 + (1 - (1 - out) ** 2) * 0.3);
    wave.material.opacity = (1 - out) * 0.9;
    orb.group.scale.setScalar(0.2 + waking * 0.8);
    if (waking >= 1) reset();
  }
  return { group: g, muzzleZ: -0.68, flashColor: 0xb06bff, onRelease, onDraw, animate, reset };
}

function makePixelFlamethrower() {
  const g = new THREE.Group();
  g.add(pixelBlock(PIXEL_FLAME_ART, { size: 0.022, width: 0.056, top: 0.1, rear: 0.21 }));
  addPackHose(g);
  g.add(makeHand(0, -0.11, 0.1, 0.3));
  g.add(makeHand(0, -0.13, -0.22, 0.02));
  const sparks = [];
  for (const [color, x, y] of [[0xffd23c, 0, -0.03], [0xff8a1f, 0.018, -0.052], [0xd8342a, -0.016, -0.05]]) {
    const dot = box(0.012, 0.012, 0.012, new THREE.MeshBasicMaterial({ color }), x, y, -0.68);
    dot.userData.reloadProp = true;
    g.add(dot);
    sparks.push({ dot, y });
  }
  let t = 0;
  let heat = 0;
  function onRelease() { heat = Math.min(1, heat + 0.12); }
  function animate(dt) {
    t += dt;
    heat = Math.max(0, heat - dt * 0.35);
    sparks.forEach(({ dot, y }, i) => {
      // 도트답게 부드럽게 움직이지 않고 칸 단위로 튄다.
      dot.visible = Math.floor(t * 6 + i * 2) % 3 !== 0;
      dot.position.y = y + Math.floor((t * 5 + i) % 3) * 0.012;
    });
  }
  return { group: g, muzzleZ: -0.66, flashColor: 0xff8a1f, onRelease, animate };
}

// "총 탄창 150발·1발당 딜레이 0.1초"라는 문서 그대로 압도적 지속딜을 자랑하는 무기라,
// 개틀링(여러 총열이 원통형으로 둘러싼) 실루엣으로 한눈에 다른 총들과 구분되게 했다.
// 무거운 무기답게 양손으로 받쳐 들고, 옆에 붙은 탄약통을 mag 삼아 재장전 애니메이션에 쓴다.
// 총열 묶음을 감싸는 슈라우드 고리, 구동 모터, 탄약통에서 올라오는 황동 탄띠까지 넣었다.
// 사이버 스킨의 그림들 — 한 벌만 만들어 둔다.
let cyberTex = null;
function cyberTextures() {
  if (cyberTex) return cyberTex;
  const paint = (w, h, draw) => {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    draw(c.getContext("2d"));
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  };
  const scan = paint(4, 128, (c) => {
    const grad = c.createLinearGradient(0, 0, 0, 128);
    grad.addColorStop(0.44, "#000");
    grad.addColorStop(0.5, "#fff");
    grad.addColorStop(0.56, "#000");
    c.fillStyle = grad;
    c.fillRect(0, 0, 4, 128);
  });
  scan.wrapT = THREE.RepeatWrapping;
  cyberTex = {
    blade: paint(1024, 1024, (c) => paintCyberBlade(c, 1024)),
    slash: paint(512, 512, (c) => paintSlash(c, 512, NEON_RAMP)),
    hud: paint(256, 128, (c) => paintCyberHud(c, 256, 128)),
    scan,
  };
  return cyberTex;
}

// 미니건의 "사이버 미니건" 스킨 — 치수·탄약통·손 자리는 미니건 그대로다. 총열 묶음이 쏠 때 실제로 돌고, 많이 쏠수록 네온이
// 청록에서 자홍으로 달아오른다. 몸통 위에 홀로그램 판이 떠서 흔들리고, 탄띠는 빛나는 탄환 전지다.
function makeCyberMinigun() {
  const tex = cyberTextures();
  const g = new THREE.Group();
  const heatMat = CYBER_CYAN.clone();
  const COOL = new THREE.Color(0x2ff3ff);
  const HOT = new THREE.Color(0xff2fb4);

  const hub = cyl(0.05, 0.05, 0.14, CYBER_SHELL, { y: 0.02, z: -0.28, seg: 6 });
  g.add(hub);
  g.add(ring(0.052, 0.0034, heatMat, { y: 0.02, z: -0.215, seg: 6, tubeSeg: 6 }));
  g.add(ring(0.052, 0.0034, heatMat, { y: 0.02, z: -0.345, seg: 6, tubeSeg: 6 }));
  const drum = new THREE.Group(); // 쏘면 도는 총열 묶음
  drum.position.y = 0.02;
  g.add(drum);
  drum.add(cyl(0.024, 0.024, 0.42, CYBER_PLATE, { z: -0.48, seg: 6 }));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const bx = Math.cos(a) * 0.045;
    const by = Math.sin(a) * 0.045;
    drum.add(cyl(0.0125, 0.0135, 0.42, CYBER_SHELL, { x: bx, y: by, z: -0.48, seg: 8 }));
    drum.add(cyl(0.0075, 0.0075, 0.424, VOID_CORE, { x: bx, y: by, z: -0.48, seg: 10 }));
    drum.add(box(0.0034, 0.0034, 0.34, heatMat, Math.cos(a) * 0.0585, Math.sin(a) * 0.0585, -0.48)); // 총열마다 네온 줄
    drum.add(cyl(0.0162, 0.0162, 0.03, CYBER_PLATE, { x: bx, y: by, z: -0.675, seg: 8 }));
    drum.add(ring(0.0162, 0.0022, heatMat, { x: bx, y: by, z: -0.692, seg: 10, tubeSeg: 5 }));
  }
  for (const rz of [-0.4, -0.56]) {
    drum.add(ring(0.062, 0.0065, CYBER_PLATE, { z: rz, seg: 6, tubeSeg: 6 }));
    drum.add(ring(0.0655, 0.0018, CYBER_PINK, { z: rz, seg: 6, tubeSeg: 5 }));
  }

  g.add(roundedBox(0.125, 0.13, 0.22, 0.016, CYBER_SHELL, 0, -0.01, -0.05));
  g.add(box(0.1275, 0.022, 0.2, CYBER_PLATE, 0, 0.02, -0.05));
  g.add(box(0.129, 0.004, 0.18, CYBER_CYAN, 0, 0.02, -0.05));
  for (const rz of [0.02, 0, -0.02]) g.add(box(0.129, 0.018, 0.012, CYBER_PINK, 0, -0.03, rz - 0.1)); // 옆구리 경고 표시
  g.add(cyl(0.045, 0.045, 0.1, CYBER_PLATE, { x: 0.075, y: 0.02, z: -0.05, axis: "x", seg: 6 }));
  g.add(ring(0.047, 0.0034, heatMat, { x: 0.125, y: 0.02, z: -0.05, axis: "x", seg: 6, tubeSeg: 5 }));
  g.add(box(0.13, 0.02, 0.12, CYBER_PLATE, 0, 0.062, -0.05));
  g.add(roundedBox(0.03, 0.03, 0.1, 0.01, CYBER_SHELL, 0, 0.084, -0.05)); // 홀로그램 투사기
  g.add(box(0.018, 0.004, 0.07, CYBER_CYAN, 0, 0.1, -0.05));

  // 홀로그램 판 — 투사기 위에 떠서 나를 본다.
  const hudMat = new THREE.MeshBasicMaterial({
    map: tex.hud, color: 0x2ff3ff, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
  });
  const hud = new THREE.Mesh(new THREE.PlaneGeometry(0.15, 0.075), hudMat);
  hud.position.set(-0.012, 0.15, -0.02);
  hud.rotation.set(-0.5, -0.25, 0);
  g.add(hud);

  const ammoBox = new THREE.Group();
  ammoBox.position.set(-0.11, -0.09, 0.03);
  ammoBox.add(roundedBox(0.13, 0.11, 0.1, 0.012, CYBER_SHELL));
  ammoBox.add(box(0.134, 0.014, 0.104, CYBER_PLATE, 0, 0.06, 0));
  ammoBox.add(box(0.05, 0.012, 0.05, CYBER_PINK, 0, 0.065, 0));
  for (let i = 0; i < 4; i++) ammoBox.add(box(0.134, 0.012, 0.008, i % 2 ? CYBER_PINK : CYBER_CYAN, 0, -0.03 + i * 0.016, 0.05));
  g.add(ammoBox);

  const beltLinks = [];
  for (let i = 0; i < 6; i++) {
    const t = i / 5;
    const link = box(0.022, 0.016, 0.01, CYBER_CYAN, -0.105 + t * 0.055, -0.03 + t * 0.045, 0.03);
    link.rotation.z = -0.6;
    g.add(link);
    beltLinks.push(link);
  }

  g.add(triggerGroup(CYBER_PLATE, 0, -0.08, 0.06));
  g.add(pistolGrip(CYBER_SHELL, 0, -0.15, 0.09, { tilt: 0.25 }));
  const cable = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.1, -0.04, 0.07), new THREE.Vector3(-0.02, 0, 0.12), new THREE.Vector3(0.07, 0.02, 0.06), new THREE.Vector3(0.09, 0.02, -0.02),
  ]);
  g.add(new THREE.Mesh(new THREE.TubeGeometry(cable, 20, 0.0055, 8, false), CYBER_PINK));

  g.add(makeHand(0, -0.1, 0.1, 0.28));
  const support = makeHand(0.12, -0.06, -0.1, 0.1);
  g.add(support);

  let time = 0;
  let spin = 0;
  let heat = 0;
  const model = {
    group: g, muzzleZ: -0.7, muzzleY: 0.02,
    animate(dt) {
      time += dt;
      spin = Math.max(0, spin - dt * 26);
      heat = Math.max(0, heat - dt * 0.28);
      drum.rotation.z += spin * dt;
      heatMat.color.copy(COOL).lerp(HOT, heat);
      hud.position.y = 0.15 + Math.sin(time * 1.7) * 0.003;
      hudMat.opacity = (Math.floor(time * 11) % 19 === 0 ? 0.35 : 0.72) + Math.sin(time * 5) * 0.08;
      hudMat.color.copy(COOL).lerp(HOT, heat);
    },
    reload: {
      style: "box", box: ammoBox, support, links: beltLinks, holdOffset: [-0.09, -0.004, 0.002], holdRot: [0.1, 0, -1.45],
      feed: [-0.09, -0.01, 0.03], feedRot: [0.3, 0, -0.9],
    },
  };
  addShotStreaks(model, { material: CYBER_BOLT, length: 0.7, radius: 0.0085, life: 0.06, flashColor: 0x2ff3ff }, [
    { group: g, muzzle: new THREE.Vector3(0, 0.02, -0.7) },
  ]);
  const fire = model.onRelease;
  model.onRelease = () => {
    fire();
    spin = Math.min(30, spin + 9);
    heat = Math.min(1, heat + 0.035);
  };
  return model;
}

// 크리스탈 스킨의 금속 — 은은 고리처럼 작은 곳에만 쓴다. 몸통 같은 넓은 면에 거울 은을 쓰면 반사 하나가 면 전체를 덮어 흰 판·황토색 판이 된다(찍어 보고 바꿨다).
// 넓은 면은 결정을 돋보이게 하는 어두운 푸른 강철이다.
let CRYSTAL_SILVER = null;
let CRYSTAL_STEEL = null;
const crystalSilver = () => (CRYSTAL_SILVER ??= new THREE.MeshStandardMaterial({ color: 0xdfe6ef, metalness: 1, roughness: 0.2, envMap: studioEnv(), envMapIntensity: 1.5 }));
const crystalSteel = () => (CRYSTAL_STEEL ??= new THREE.MeshStandardMaterial({ color: 0x27303f, metalness: 0.88, roughness: 0.44, envMap: studioEnv(), envMapIntensity: 0.85 }));
// 샴페인 금 — 크리스탈 낫의 세공(덩굴 · 보석 테 · 발톱)에만 쓴다. 은처럼 가는 선에만 써야 판이 되지 않는다.
let CRYSTAL_GOLD = null;
const crystalGold = () => (CRYSTAL_GOLD ??= new THREE.MeshStandardMaterial({ color: 0xf0d6a2, metalness: 1, roughness: 0.17, envMap: studioEnv(), envMapIntensity: 1.6 }));
// 강철에 새긴 결정 격자 — 어두운 바탕에 선만 밝아서, 달아오를수록 무늬가 따라 빛난다. 넓은 판이 민짜로 보이지 않게 한다.
let CRYSTAL_ETCH = null;
function crystalEtchTexture() {
  if (CRYSTAL_ETCH) return CRYSTAL_ETCH;
  const S = 512;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = S;
  const c = canvas.getContext("2d");
  c.fillStyle = "#000";
  c.fillRect(0, 0, S, S);
  let seed = 41;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const STEP = 74;
  const H = STEP * 0.866;
  const point = (col, row) => [col * STEP + (row % 2 ? STEP / 2 : 0) - STEP, row * H - H];
  c.lineCap = "round";
  for (let row = 0; row < 11; row++) {
    for (let col = 0; col < 10; col++) {
      const [x, y] = point(col, row);
      const ends = [point(col + 1, row), point(col + (row % 2 ? 1 : 0), row + 1), point(col + (row % 2 ? 0 : -1), row + 1)];
      for (const [ex, ey] of ends) {
        if (rand() < 0.3) continue; // 군데군데 끊겨야 깎인 면처럼 보인다
        const violet = rand() < 0.22;
        c.strokeStyle = violet ? "rgba(190,130,255,0.85)" : "rgba(92,226,255,0.9)";
        c.lineWidth = rand() < 0.18 ? 3 : 1.5;
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(ex, ey);
        c.stroke();
      }
      if (rand() < 0.4) {
        c.fillStyle = "rgba(214,247,255,0.95)";
        c.beginPath();
        c.arc(x, y, 3.2, 0, Math.PI * 2);
        c.fill();
      }
    }
  }
  CRYSTAL_ETCH = new THREE.CanvasTexture(canvas);
  CRYSTAL_ETCH.colorSpace = THREE.SRGBColorSpace;
  CRYSTAL_ETCH.anisotropy = 4;
  return CRYSTAL_ETCH;
}
const crystalEtched = () => new THREE.MeshStandardMaterial({
  color: 0x2b3547, metalness: 0.86, roughness: 0.42, envMap: studioEnv(), envMapIntensity: 0.85,
  emissive: 0xffffff, emissiveMap: crystalEtchTexture(), emissiveIntensity: 0.7, bumpMap: crystalEtchTexture(), bumpScale: 0.7,
});
// 움직이지 않는 잔부품을 재질별로 한 덩이로 합친다 — 볼트·핀 수십 개가 그리기 호출 수십 번이 되지 않게 한다.
function bakeStatic(group) {
  group.updateMatrixWorld(true);
  const toLocal = new THREE.Matrix4().copy(group.matrixWorld).invert();
  const meshes = [];
  group.traverse((obj) => { if (obj.isMesh) meshes.push(obj); });
  const byMaterial = new Map();
  for (const mesh of meshes) {
    const geo = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
    for (const name of Object.keys(geo.attributes)) if (!["position", "normal", "uv"].includes(name)) geo.deleteAttribute(name);
    if (!geo.attributes.uv) geo.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array(geo.attributes.position.count * 2), 2));
    geo.applyMatrix4(new THREE.Matrix4().multiplyMatrices(toLocal, mesh.matrixWorld));
    if (!byMaterial.has(mesh.material)) byMaterial.set(mesh.material, []);
    byMaterial.get(mesh.material).push(geo);
  }
  while (group.children.length) group.remove(group.children[0]);
  for (const [material, list] of byMaterial) {
    group.add(new THREE.Mesh(mergeGeometries(list, false), material));
    for (const geo of list) geo.dispose();
  }
  return group;
}
// 톱니바퀴 — 축이 x인 얇은 원판과 이빨.
function crystalGear(radius, teeth, mat, hubMat) {
  const gear = new THREE.Group();
  gear.add(cyl(radius, radius, 0.0032, mat, { axis: "x", seg: 24 }));
  for (let i = 0; i < teeth; i++) {
    const a = (i / teeth) * Math.PI * 2;
    const tooth = box(0.0032, 0.0048, (radius * 2.4) / teeth, mat, 0, Math.cos(a) * (radius + 0.002), Math.sin(a) * (radius + 0.002));
    tooth.rotation.x = -a;
    gear.add(tooth);
  }
  gear.add(cyl(radius * 0.36, radius * 0.36, 0.0052, hubMat, { axis: "x", seg: 6 }));
  return bakeStatic(gear);
}
const CRYSTAL_BOLT = new THREE.MeshBasicMaterial({ color: 0xc8f4ff, transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending });
const CRYSTAL_CORE = new THREE.MeshBasicMaterial({ color: 0xbff4ff });

// 미니건의 "크리스탈 미니건" 스킨(레전드, 사용자 요청) — 은으로 벼린 몸통에서 얼음빛 결정이 자라난 총. 총열 여섯 개가 속이 빛나는 결정 기둥이고, 몸통 왼쪽 위로 결정 무리가 돋았으며,
// 오른쪽 구동부에는 결정 핵이 떠서 돈다. 탄약통은 속에 결정이 찬 원석이고 탄띠는 결정 알이다. 쏘면 결정이 공명하듯 달아오르고 작은 파편이 튄다. 꺼내면 결정이 몸통에서 자라 나오고,
// 재장전은 빈 원석이 산산이 깨진 뒤 빛이 모여 새 원석이 된다. 쥐는 자리·재장전 시간은 미니건과 같다.
function makeCrystalMinigun() {
  const heat = { uCrystalTime: { value: 0 }, uCrystalHeat: { value: 0 } };
  const coreGlow = CRYSTAL_CORE.clone(); // 달아오르며 색이 변한다 — 공용 재질을 바꾸면 다른 크리스탈 스킨까지 물든다
  const crystal = crystalMaterial(heat);
  const violet = crystalMaterial(heat, { color: 0xd8b8ff, a: 0xc98bff, b: 0x62e6ff, opacity: 0.8 });
  const barrelGlass = crystalMaterial(heat, { color: 0x86d8ff, a: 0x3fd2ff, b: 0xa98bff, opacity: 0.58 });
  const silver = crystalSilver();
  const steel = crystalSteel();
  const etched = crystalEtched();
  const dimCell = new THREE.MeshStandardMaterial({ color: 0x1a2230, metalness: 0.6, roughness: 0.5 });
  const g = new THREE.Group();
  const y = 0.02;
  const deco = new THREE.Group(); // 움직이지 않는 잔부품 — 맨 끝에서 한 덩이로 합친다
  const PLATE_X = 0.0683; // roundedBox는 베벨만큼 바깥으로 커진다(몸통 반폭 0.0675)
  const BACK_Z = 0.0606;
  g.add(deco);
  const part = (parent, geo, mat, x = 0, py = 0, z = 0) => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, py, z);
    parent.add(mesh);
    return mesh;
  };

  // 허브 — 앞뒤로 결정 무늬 고리를 두른 은 통.
  g.add(cyl(0.05, 0.05, 0.14, steel, { y, z: -0.28, seg: 12 }));
  for (const z of [-0.215, -0.345]) g.add(ring(0.052, 0.0036, coreGlow, { y, z, seg: 24, tubeSeg: 6 }));
  // 몸통과 허브를 잇는 목 — 방열판이 둘러 있다. 허브에는 세로 홈이 파여 있고 앞쪽에 베어링 알이 보인다.
  deco.add(lathe([[0.046, -0.216], [0.0515, -0.216, true], [0.056, -0.206], [0.058, -0.178, true], [0.066, -0.17], [0.073, -0.158, true], [0.04, -0.156]], steel, { y, seg: 12 }));
  deco.add(ring(0.0585, 0.0022, silver, { y, z: -0.178, seg: 24, tubeSeg: 6 }));
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const fin = box(0.0024, 0.013, 0.03, i % 4 ? steel : silver, Math.cos(a) * 0.0625, y + Math.sin(a) * 0.0625, -0.195);
    fin.rotation.z = a - Math.PI / 2;
    deco.add(fin);
    const flute = box(0.0034, 0.004, 0.106, silver, Math.cos(a + 0.2) * 0.0505, y + Math.sin(a + 0.2) * 0.0505, -0.28);
    flute.rotation.z = a + 0.2 - Math.PI / 2;
    if (i % 2) deco.add(flute);
  }

  // 쏘면 도는 결정 총열 — growth가 꺼낼 때 앞으로 자라 나온다(원점이 허브 앞이다).
  const drum = new THREE.Group();
  drum.position.y = y;
  g.add(drum);
  const growth = new THREE.Group();
  growth.position.z = -0.3;
  drum.add(growth);
  const LENGTH = 0.4;
  growth.add(cyl(0.0185, 0.0185, LENGTH, steel, { z: -LENGTH / 2, seg: 6 })); // 가운데 축 — 결정의 면이 어두운 바탕 위에서 보이게 한다
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const bx = Math.cos(a) * 0.045;
    const by = Math.sin(a) * 0.045;
    const prism = crystalPrism(0.0148, LENGTH + 0.03, 0.03, i + 1);
    prism.rotateX(-Math.PI / 2);
    part(growth, prism, barrelGlass, bx, by, 0);
    growth.add(cyl(0.0021, 0.0021, LENGTH, coreGlow, { x: bx, y: by, z: -LENGTH / 2, seg: 5 })); // 안에서 비치는 심
  }
  // 조임판 — 총열이 지나는 구멍이 뚫린 강철판. 멀리서도 총열 다발이 묶여 있는 게 보인다.
  const clampShape = new THREE.Shape();
  clampShape.absarc(0, 0, 0.0605, 0, Math.PI * 2);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const hole = new THREE.Path();
    hole.absarc(Math.cos(a) * 0.045, Math.sin(a) * 0.045, 0.0156, 0, Math.PI * 2, true);
    clampShape.holes.push(hole);
  }
  const clampGeo = new THREE.ExtrudeGeometry(clampShape, { depth: 0.007, bevelEnabled: false, curveSegments: 12 });
  clampGeo.translate(0, 0, -0.0035);
  const barrelDeco = new THREE.Group(); // 같이 돌고 같이 자라는 잔부품 — 끝에서 합친다
  growth.add(barrelDeco);
  for (const z of [-0.12, -0.28, -0.372]) part(barrelDeco, clampGeo, steel, 0, 0, z);
  barrelDeco.add(ring(0.058, 0.0034, silver, { z: -0.372, seg: 30, tubeSeg: 6 }));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const bx = Math.cos(a) * 0.045;
    const by = Math.sin(a) * 0.045;
    barrelDeco.add(cyl(0.0174, 0.0174, 0.034, silver, { x: bx, y: by, z: -0.016, seg: 6 })); // 뿌리 슬리브
    for (const z of [-0.106, -0.134, -0.266, -0.294]) barrelDeco.add(cyl(0.0164, 0.0164, 0.005, steel, { x: bx, y: by, z, seg: 6 }));
    barrelDeco.add(cyl(0.0168, 0.0156, 0.012, silver, { x: bx, y: by, z: -0.356, seg: 6 })); // 총구 고리
    barrelDeco.add(ring(0.0166, 0.0012, coreGlow, { x: bx, y: by, z: -0.33, seg: 6, tubeSeg: 4 }));
    // 총구 둘레의 결정 가시 — 총열 사이에서 바깥으로 벌어진다.
    const b2 = ((i + 0.5) / 6) * Math.PI * 2;
    const prong = new THREE.Group();
    prong.position.set(Math.cos(b2) * 0.052, Math.sin(b2) * 0.052, -0.374);
    prong.rotation.z = b2 - Math.PI / 2;
    const tilt = new THREE.Group();
    tilt.rotation.x = -Math.PI / 2 + 0.34;
    tilt.add(new THREE.Mesh(crystalPrism(0.0062, 0.05, 0.016, i + 4), i % 2 ? violet : crystal));
    prong.add(tilt);
    barrelDeco.add(prong);
  }
  // 심을 감아 오르는 빛과 앞으로 돋은 결정 코.
  const helix = [];
  for (let i = 0; i <= 80; i++) {
    const k = i / 80;
    const a = k * Math.PI * 6;
    helix.push(new THREE.Vector3(Math.cos(a) * 0.0208, Math.sin(a) * 0.0208, -0.012 - k * 0.37));
  }
  growth.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(helix), 160, 0.0014, 5, false), coreGlow));
  const nose = crystalPrism(0.02, 0.07, 0.042, 9);
  nose.rotateX(-Math.PI / 2);
  part(growth, nose, violet, 0, 0, -0.378);
  for (const z of [-0.12, -0.28]) {
    growth.add(ring(0.0625, 0.006, silver, { z, seg: 30, tubeSeg: 8 }));
    for (let i = 0; i < 6; i++) {
      const a = ((i + 0.5) / 6) * Math.PI * 2;
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.0062), violet);
      gem.position.set(Math.cos(a) * 0.0625, Math.sin(a) * 0.0625, z);
      growth.add(gem);
    }
  }

  // 몸통 — 은 판 사이로 결정 줄이 비친다.
  g.add(roundedBox(0.125, 0.13, 0.22, 0.022, steel, 0, -0.01, -0.05));
  for (const py of [0.022, -0.03]) g.add(box(0.1394, 0.0034, 0.17, coreGlow, 0, py, -0.05));
  g.add(box(0.13, 0.02, 0.12, steel, 0, 0.062, -0.05));
  // 판 — 격자를 새긴 강철판을 뒤와 양옆에 덧대고 은 띠로 조였다. 옆판에는 육각 볼트가 박혀 있다.
  const SIDE = PLATE_X;
  deco.add(box(0.108, 0.112, 0.0016, etched, 0, -0.01, BACK_Z));
  for (const sx of [-1, 1]) {
    deco.add(box(0.0016, 0.1, 0.18, etched, sx * SIDE, -0.012, -0.05));
    for (const py of [0.0385, -0.0625]) deco.add(box(0.0026, 0.0024, 0.18, silver, sx * (SIDE + 0.0006), py, -0.05));
    for (let i = 0; i < 4; i++) {
      const bz = -0.128 + i * 0.052;
      for (const py of [0.0325, -0.0565]) deco.add(cyl(0.0034, 0.0034, 0.0034, silver, { axis: "x", x: sx * (SIDE + 0.0014), y: py, z: bz, seg: 6 }));
    }
    deco.add(box(0.0026, 0.1, 0.0024, silver, sx * (SIDE + 0.0006), -0.012, -0.14));
  }
  // 뒷판 모서리 — 은 꺾쇠와 보라 결정 못.
  for (const [cx, cy] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) {
    const px = cx * 0.0505;
    const py = -0.01 + cy * 0.0515;
    deco.add(box(0.03, 0.0034, 0.002, silver, px - cx * 0.0135, py + cy * 0.0014, 0.0622));
    deco.add(box(0.0034, 0.03, 0.002, silver, px + cx * 0.0014, py - cy * 0.0135, 0.0622));
  }
  // 윗면 — 빛이 새는 비늘 환기구.
  deco.add(box(0.1, 0.002, 0.104, coreGlow, 0, 0.0728, -0.05));
  for (let i = 0; i < 8; i++) {
    const slat = box(0.104, 0.0026, 0.0088, steel, 0, 0.0752, -0.095 + i * 0.0128);
    slat.rotation.x = 0.55;
    deco.add(slat);
  }
  for (const sx of [-1, 1]) deco.add(box(0.005, 0.009, 0.116, steel, sx * 0.0545, 0.0755, -0.05));
  // 손잡이 — 민짜 덩어리 대신 뼈대만 남긴 아치에 은줄을 감고, 위에 떠 있는 조준 결정을 얹었다.
  const arch = new THREE.CatmullRomCurve3([[0, 0.072, -0.118], [0, 0.112, -0.104], [0, 0.123, -0.05], [0, 0.112, 0.004], [0, 0.072, 0.018]].map(([ax, ay, az]) => new THREE.Vector3(ax, ay, az)));
  deco.add(new THREE.Mesh(new THREE.TubeGeometry(arch, 40, 0.0078, 8, false), steel));
  for (let i = 0; i < 9; i++) {
    const at = arch.getPoint(0.24 + i * 0.065);
    const wrap = ring(0.0086, 0.0013, silver, { y: at.y, z: at.z, axis: "z", seg: 12, tubeSeg: 4 });
    wrap.rotation.x = arch.getTangent(0.24 + i * 0.065).y * -1.2;
    deco.add(wrap);
  }
  deco.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(arch.getPoints(12).map((p) => p.clone().setY(p.y + 0.0072))), 40, 0.0013, 5, false), coreGlow));
  for (const az of [-0.118, 0.018]) deco.add(cyl(0.0112, 0.0132, 0.008, silver, { y: 0.0755, z: az, axis: "y", seg: 8 }));
  const sightRing = ring(0.0115, 0.0012, silver, { seg: 20, tubeSeg: 5 });
  const sightGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.0072), crystal);
  const sightMount = new THREE.Group();
  sightMount.position.set(0, 0.146, -0.086);
  sightMount.add(sightRing, sightGem);
  g.add(sightMount);
  deco.add(cyl(0.0022, 0.0034, 0.016, silver, { y: 0.1305, z: -0.086, axis: "y", seg: 6 }));

  // 오른쪽 옆구리 — 총열을 돌리는 톱니바퀴 셋이 판 사이로 보인다.
  deco.add(box(0.0026, 0.04, 0.104, dimCell, 0.0696, -0.0365, -0.092));
  const gearTrain = [[0.0174, 12, -0.122, -0.034, 1], [0.0122, 9, -0.094, -0.041, -1.43], [0.0156, 11, -0.066, -0.032, 1.12]].map(([r, teeth, gz, gy, rate]) => {
    const gear = crystalGear(r, teeth, silver, steel);
    gear.position.set(0.0722, gy - 0.003, gz);
    g.add(gear);
    return { gear, rate };
  });

  // 뒷면의 큰 결정 — 1인칭에서 눈앞에 가장 크게 보이는 곳이다. 은 테에 박혀 있고 속이 빛난다.
  const heart = crystalPrism(0.04, 0.032, 0.03, 7);
  heart.rotateX(Math.PI / 2);
  part(g, heart, crystal, 0, -0.008, 0.052);
  g.add(cyl(0.013, 0.004, 0.03, coreGlow, { y: -0.008, z: 0.072, seg: 6 }));
  g.add(ring(0.0425, 0.0036, silver, { y: -0.008, z: 0.0605, seg: 6, tubeSeg: 8 }));
  for (const [x, py] of [[-0.05, 0.04], [0.05, 0.04], [-0.05, -0.058], [0.05, -0.058]]) {
    const rivet = new THREE.Mesh(new THREE.OctahedronGeometry(0.0058), violet);
    rivet.position.set(x, py, 0.0635);
    deco.add(rivet);
  }
  // 큰 결정을 둘러 도는 톱니 고리 — 총열이 돌면 같이 돈다.
  deco.add(cyl(0.0448, 0.0448, 0.0042, steel, { y: -0.008, z: 0.0622, seg: 6 }));
  const toothRing = new THREE.Group();
  toothRing.add(ring(0.0462, 0.0016, silver, { seg: 40, tubeSeg: 5 }));
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const tooth = box(0.0034, 0.0044, 0.0026, silver, Math.cos(a) * 0.0488, Math.sin(a) * 0.0488, 0);
    tooth.rotation.z = a - Math.PI / 2;
    toothRing.add(tooth);
  }
  bakeStatic(toothRing);
  toothRing.position.set(0, -0.008, 0.0642);
  g.add(toothRing);
  // 탄약 눈금 — 큰 결정 위쪽 호. 남은 탄만큼 칸이 켜져 있다.
  const ammoCells = [];
  const CELLS = 15;
  for (let i = 0; i < CELLS; i++) {
    const a = Math.PI * (0.13 + (i / (CELLS - 1)) * 0.74);
    const cell = box(0.0066, 0.0034, 0.0014, coreGlow, Math.cos(a) * 0.0556, -0.008 + Math.sin(a) * 0.0556, 0.0622);
    cell.rotation.z = a - Math.PI / 2;
    g.add(cell);
    ammoCells.unshift(cell); // 왼쪽 칸이 마지막까지 남는다
  }
  // 열 눈금 — 양옆의 유리관. 오래 쏠수록 빛이 차오른다.
  const heatVials = [-1, 1].map((sx) => {
    const vx = sx * 0.0515;
    deco.add(cyl(0.0052, 0.0052, 0.046, crystal, { x: vx, y: -0.033, z: 0.0634, axis: "y", seg: 6 }));
    for (const py of [-0.0565, -0.0095]) deco.add(cyl(0.0062, 0.0062, 0.0036, silver, { x: vx, y: py, z: 0.0634, axis: "y", seg: 8 }));
    const fluid = new THREE.Group();
    fluid.position.set(vx, -0.0555, 0.0634);
    const body = cyl(0.0032, 0.0032, 0.044, coreGlow, { axis: "y", seg: 6 });
    body.position.y = 0.022;
    fluid.add(body);
    g.add(fluid);
    return fluid;
  });

  // 결정 무리 — 몸통 왼쪽 위와 뒤에서 돋는다. 꺼낼 때 밑동부터 하나씩 자라난다.
  const cluster = [];
  const SPROUT = [
    [-0.058, 0.04, -0.12, 0.017, 0.09, 0.25, 0.85], [-0.062, 0.03, -0.05, 0.015, 0.08, 0.1, 1.0], [-0.06, 0.036, 0.01, 0.014, 0.07, -0.25, 0.95],
    [-0.05, 0.056, -0.02, 0.012, 0.06, -0.1, 0.5], [-0.045, 0.058, -0.12, 0.011, 0.055, 0.3, 0.45], [-0.064, 0.0, -0.1, 0.012, 0.06, 0.2, 1.4],
    [0.052, 0.058, -0.12, 0.012, 0.07, 0.36, -0.42], [0.05, 0.056, 0, 0.0105, 0.06, -0.3, -0.5],
  ];
  SPROUT.forEach(([x, py, z, r, len, rx, rz], i) => {
    const pivot = new THREE.Group();
    pivot.position.set(x, py, z);
    pivot.rotation.set(rx, 0, rz);
    part(pivot, crystalPrism(r, len, r * 1.9, i + 3), i % 3 === 1 ? violet : crystal);
    pivot.add(cyl(r * 0.32, r * 0.12, len * 0.62, coreGlow, { y: len * 0.3, axis: "y", seg: 6 }));
    g.add(pivot);
    cluster.push(pivot);
  });

  // 구동부 — 은 틀 안에 결정 핵이 떠서 돈다.
  const coreGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.03), crystal);
  coreGem.position.set(0.09, y, -0.05);
  g.add(coreGem);
  // 혼천의처럼 겹친 은 고리 셋이 서로 다른 축으로 돌고, 바깥 고리에 작은 결정이 얹혀 있다.
  const gimbal = new THREE.Group();
  gimbal.position.set(0.09, y, -0.05);
  g.add(gimbal);
  const gimbalA = ring(0.04, 0.0036, silver, { axis: "x", seg: 36, tubeSeg: 8 });
  const gimbalB = new THREE.Group();
  gimbalB.add(ring(0.0345, 0.0028, silver, { seg: 32, tubeSeg: 7 }));
  for (const sx of [-1, 1]) {
    const pearl = new THREE.Mesh(new THREE.OctahedronGeometry(0.0044), violet);
    pearl.position.x = sx * 0.0345;
    gimbalB.add(pearl);
  }
  const gimbalC = new THREE.Group();
  gimbalC.add(ring(0.04, 0.0036, silver, { seg: 36, tubeSeg: 8 }));
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const pearl = new THREE.Mesh(new THREE.OctahedronGeometry(0.0052), crystal);
    pearl.position.set(Math.cos(a) * 0.04, Math.sin(a) * 0.04, 0);
    gimbalC.add(pearl);
  }
  gimbal.add(gimbalA, gimbalB, gimbalC);
  g.add(ring(0.046, 0.0024, coreGlow, { x: 0.125, y, z: -0.05, axis: "x", seg: 22, tubeSeg: 5 }));
  g.add(cyl(0.01, 0.01, 0.04, silver, { x: 0.06, y, z: -0.05, axis: "x", seg: 10 }));

  // 탄약통 — 겉은 거친 돌, 앞이 깨져 속의 결정이 비치는 원석이다.
  const ammoBox = new THREE.Group();
  ammoBox.position.set(-0.11, -0.09, 0.03);
  const rock = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.066, 1),
    new THREE.MeshStandardMaterial({ color: 0x2f2b3d, roughness: 0.88, metalness: 0.08, flatShading: true }),
  );
  rock.scale.set(1.05, 0.86, 0.82);
  ammoBox.add(rock);
  ammoBox.add(ring(0.066, 0.0042, silver, { y: 0.0, axis: "y", seg: 26, tubeSeg: 8 }));
  for (const [x, py, z, r, len, rx, rz] of [
    [-0.03, 0.03, 0.028, 0.0145, 0.07, 0.6, 0.6], [-0.056, 0.008, 0.03, 0.012, 0.055, 0.8, 1.1], [-0.034, -0.014, 0.04, 0.012, 0.055, 1.2, 0.7],
    [-0.012, 0.012, 0.046, 0.0125, 0.052, 1.0, 0.2], [-0.052, 0.038, 0.0, 0.0115, 0.056, 0.2, 0.9], [-0.064, -0.012, 0.004, 0.0105, 0.05, 0.3, 1.5],
  ]) {
    const pivot = new THREE.Group();
    pivot.position.set(x, py, z);
    pivot.rotation.set(rx, 0, rz);
    part(pivot, crystalPrism(r, len, r * 1.8, x * 100), crystal);
    ammoBox.add(pivot);
  }
  // 원석을 조인 은 띠와 걸쇠, 겉돌에 번진 빛나는 금.
  ammoBox.add(ring(0.0582, 0.0026, silver, { x: 0.012, seg: 26, tubeSeg: 6 }));
  ammoBox.add(roundedBox(0.018, 0.012, 0.009, 0.003, silver, 0.05, 0.0, 0.05));
  ammoBox.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.03, 0.05, 0), new THREE.Vector3(-0.012, 0.068, 0.002), new THREE.Vector3(0.016, 0.068, 0.002), new THREE.Vector3(0.034, 0.05, 0),
  ]), 14, 0.0028, 6, false), silver));
  for (const [theta, phi, sign] of [[0.5, 0.9, 1], [2.4, 0.2, -1], [4.3, -0.3, 1]]) {
    const vein = [];
    for (let i = 0; i <= 8; i++) {
      const a = theta + i * 0.2 * sign;
      const b2 = phi + Math.sin(i * 2.3) * 0.13 - i * 0.05;
      vein.push(new THREE.Vector3(Math.cos(a) * Math.cos(b2) * 0.071, Math.sin(b2) * 0.0585, Math.sin(a) * Math.cos(b2) * 0.0555));
    }
    ammoBox.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(vein, false, "catmullrom", 0.3), 24, 0.0007, 4, false), coreGlow));
  }
  g.add(ammoBox);

  // 탄띠 — 결정 알. 재장전 때 끝에서부터 걷히고, 처음부터 한 알씩 물린다.
  const beltLinks = [];
  const beadGeo = new THREE.OctahedronGeometry(0.0115);
  for (let i = 0; i < 6; i++) {
    const t = i / 5;
    const link = new THREE.Mesh(beadGeo, violet);
    link.position.set(-0.105 + t * 0.055, -0.03 + t * 0.045, 0.03);
    link.scale.set(1, 0.72, 1);
    g.add(link);
    beltLinks.push(link);
  }

  // 탄띠 가이드 — 양옆 은 레일을 가로대로 이은 사다리라 결정 알이 들여다보인다.
  const chutePath = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.122, -0.052, 0), new THREE.Vector3(-0.106, -0.031, 0), new THREE.Vector3(-0.078, -0.006, 0), new THREE.Vector3(-0.05, 0.015, 0),
  ]);
  for (const sz of [-1, 1]) {
    const rail2 = new THREE.Mesh(new THREE.TubeGeometry(chutePath, 18, 0.0017, 5, false), silver);
    rail2.position.z = 0.03 + sz * 0.0138;
    deco.add(rail2);
  }
  for (let i = 0; i <= 8; i++) {
    const k = i / 8;
    const at = chutePath.getPoint(k);
    const tan = chutePath.getTangent(k);
    const rung = box(0.0034, 0.0022, 0.0296, i % 2 ? steel : silver, at.x - tan.y * 0.0108, at.y + tan.x * 0.0108, 0.03);
    rung.rotation.z = Math.atan2(tan.y, tan.x) + Math.PI / 2;
    deco.add(rung);
  }
  deco.add(roundedBox(0.009, 0.034, 0.038, 0.003, steel, -0.0705, 0.012, 0.03)); // 탄띠가 들어가는 입
  deco.add(box(0.0024, 0.0036, 0.03, coreGlow, -0.0772, 0.012, 0.03));

  g.add(triggerGroup(silver, 0, -0.08, 0.06));
  g.add(pistolGrip(steel, 0, -0.15, 0.09, { tilt: 0.25 }));
  for (const py of [-0.11, -0.13, -0.15]) deco.add(ring(0.0345, 0.0014, silver, { y: py, z: 0.09 + (py + 0.15) * -0.26, axis: "y", seg: 6, tubeSeg: 4 })); // 손잡이에 감은 은줄
  const cable = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.1, -0.05, 0.05), new THREE.Vector3(-0.04, -0.086, 0.07), new THREE.Vector3(0.05, -0.086, 0.04), new THREE.Vector3(0.085, -0.02, -0.02),
  ]);
  g.add(new THREE.Mesh(new THREE.TubeGeometry(cable, 20, 0.003, 8, false), coreGlow)); // 뒷면 결정을 가리지 않게 몸통 아래로 돌린다

  g.add(makeHand(0, -0.1, 0.1, 0.28));
  const support = makeHand(0.12, -0.06, -0.1, 0.1);
  g.add(support);

  // 쏠 때 튀는 파편, 재장전에 깨지는 원석 조각, 새 원석으로 모이는 빛.
  const chipGeo = new THREE.TetrahedronGeometry(1);
  const chip = () => {
    const mesh = new THREE.Mesh(chipGeo, crystal);
    mesh.visible = false;
    mesh.userData.reloadProp = true;
    g.add(mesh);
    return mesh;
  };
  const ejected = Array.from({ length: 9 }, () => ({ mesh: chip(), vel: new THREE.Vector3(), life: 0 }));
  let ejectAt = 0;
  const shards = Array.from({ length: 18 }, (_, i) => {
    const a = i * 2.4;
    return { mesh: chip(), dir: new THREE.Vector3(Math.cos(a) * (0.5 + (i % 3) * 0.3), 0.5 + (i % 4) * 0.34, Math.sin(a) * 0.6), size: 0.006 + (i % 4) * 0.0028 };
  });
  const motes = Array.from({ length: 16 }, (_, i) => fxSprite(g, i % 3 ? 0x9de9ff : 0xffffff));
  const flare = fxSprite(g, 0xd8f6ff);
  const wave = fxRing(g, 0xd8f6ff, 0.9);
  const crackFlash = fxSprite(g, 0xc8f4ff);
  // 쏠 때마다 총열을 타고 달리는 빛 고리, 달아오른 총구의 아지랑이, 총열이 빨리 돌면 둘레를 도는 파편 셋.
  const pulses = Array.from({ length: 6 }, () => ({ mesh: fxRing(g, 0xd8f6ff, 0.72), t: 1 }));
  let pulseAt = 0;
  const haze = fxSprite(g, 0xffc2ee);
  const orbit = new THREE.Group();
  orbit.position.set(0, y, -0.5);
  orbit.userData.reloadProp = true;
  g.add(orbit);
  const moons = [0, 1, 2].map((i) => {
    const mesh = new THREE.Mesh(crystalPrism(0.0052, 0.03, 0.012, i + 6), i === 1 ? violet : crystal);
    const a = (i / 3) * Math.PI * 2;
    mesh.position.set(Math.cos(a) * 0.098, Math.sin(a) * 0.098, (i - 1) * 0.05);
    mesh.rotation.z = a;
    orbit.add(mesh);
    return mesh;
  });
  const MUZZLE = new THREE.Vector3(0, y, -0.7);
  const cool = new THREE.Color(0xbff4ff);
  const hot = new THREE.Color(0xffc2ee);
  const _at = new THREE.Vector3();

  let time = 0;
  let spin = 0;
  let glow = 0;
  let pulse = 0;
  let wake = 1;
  let waveT = 1;
  let reloadGlow = 0;
  let bloomed = false;
  const WAKE = 0.66;
  const setGrowth = (k) => {
    growth.scale.set(0.4 + k * 0.6, 0.4 + k * 0.6, Math.max(0.001, k));
  };
  const hideAll = () => {
    for (const s of shards) s.mesh.visible = false;
    for (const m of motes) m.visible = false;
    crackFlash.visible = false;
  };

  // 재장전 — 빈 원석이 금이 가 산산이 깨지고(0.27~0.47), 빛이 모여 새 원석이 되며(0.55~0.72), 끝에 총열을 따라 빛이 달린다(0.9~).
  const charge = (p) => {
    const burst = fxRamp(p, 0.27, 0.47);
    shards.forEach((s) => {
      const on = burst > 0 && burst < 1;
      s.mesh.visible = on;
      if (!on) return;
      s.mesh.scale.setScalar(s.size * (1 - burst * 0.5));
      s.mesh.position.set(
        -0.13 + s.dir.x * burst * 0.2, -0.1 + s.dir.y * burst * 0.2 - burst * burst * 0.28, 0.03 + s.dir.z * burst * 0.2,
      );
      s.mesh.rotation.set(burst * 16 + s.size * 900, burst * 12, 0);
    });
    const cracking = p > 0.2 && p < 0.33;
    crackFlash.visible = cracking;
    if (cracking) {
      crackFlash.position.set(-0.11, -0.09, 0.05);
      crackFlash.scale.setScalar(0.05 + fxRamp(p, 0.2, 0.3) * 0.2);
      crackFlash.material.opacity = 1 - fxRamp(p, 0.27, 0.33);
    }
    const gather = fxRamp(p, 0.53, 0.73);
    const box = ammoBox.position;
    motes.forEach((m, i) => {
      const on = gather > 0 && gather < 1;
      m.visible = on;
      if (!on) return;
      const k = (gather * 1.6 + i / motes.length) % 1;
      const a = i * 2.4;
      const r = 0.2 * (1 - k) ** 1.3;
      m.position.set(box.x + Math.cos(a) * r, box.y + Math.sin(a * 1.3) * r, box.z + Math.sin(a) * r * 0.7);
      m.scale.setScalar(0.012 + k * 0.016);
      m.material.opacity = Math.min(1, k * 2.4);
    });
    reloadGlow = Math.max(gather > 0 && gather < 1 ? 0.5 : 0, fxRamp(p, 0.88, 0.95) * (1 - fxRamp(p, 0.95, 1)) * 1.6);
    if (p > 0.88) spin = Math.max(spin, 26 * Math.sin(fxRamp(p, 0.88, 1) * Math.PI));
  };

  bakeStatic(barrelDeco);
  bakeStatic(deco);
  let shownCells = CELLS;
  const model = {
    group: g, muzzleZ: -0.72, muzzleY: y, flashColor: 0xbff4ff,
    setAmmo(ammo) {
      const lit = Math.ceil((ammo / WEAPONS.minigun.maxAmmo) * CELLS);
      if (lit === shownCells) return;
      shownCells = lit;
      ammoCells.forEach((cell, i) => { cell.material = i < lit ? coreGlow : dimCell; });
    },
    onDraw() {
      wake = 0;
      bloomed = false;
      setGrowth(0);
    },
    reset() {
      wake = 1;
      setGrowth(1);
      for (const pivot of cluster) pivot.scale.setScalar(1);
      waveT = 1;
      wave.visible = flare.visible = false;
      reloadGlow = 0;
      for (const p of pulses) {
        p.t = 1;
        p.mesh.visible = false;
      }
      haze.visible = false;
      for (const e of ejected) {
        e.life = 0;
        e.mesh.visible = false;
      }
      hideAll();
    },
    animate(dt) {
      time += dt;
      spin = Math.max(0, spin - dt * 26);
      glow = Math.max(0, glow - dt * 0.3);
      pulse = Math.max(0, pulse - dt * 9);
      drum.rotation.z += spin * dt;
      coreGem.rotation.x += (0.7 + spin * 0.5) * dt;
      coreGem.rotation.y += (1.1 + spin * 0.7) * dt;
      toothRing.rotation.z -= (0.12 + spin * 0.3) * dt;
      for (const { gear, rate } of gearTrain) gear.rotation.x += (0.25 + spin * 0.8) * rate * dt;
      gimbalA.rotation.x += (0.35 + spin * 0.22) * dt;
      gimbalB.rotation.y += (0.6 + spin * 0.34) * dt;
      gimbalC.rotation.z -= (0.45 + spin * 0.28) * dt;
      sightMount.rotation.y += 1.1 * dt;
      sightMount.position.y = 0.146 + Math.sin(time * 1.7) * 0.0014;
      etched.emissiveIntensity = 0.62 + glow * 1.5 + pulse * 0.5 + reloadGlow * 1.4;
      for (const fluid of heatVials) fluid.scale.y = Math.max(0.06, glow);
      // 총열이 빨리 돌수록 파편이 벌어져 나와 함께 돈다.
      const fast = Math.min(1, spin / 18);
      orbit.visible = fast > 0.02;
      orbit.rotation.z += (1 + spin * 0.5) * dt;
      for (const moon of moons) {
        moon.rotation.x += 6 * dt;
        moon.scale.setScalar(fast);
      }
      for (const p of pulses) {
        if (p.t >= 1) continue;
        p.t = Math.min(1, p.t + dt / 0.11);
        p.mesh.visible = p.t < 1;
        p.mesh.position.set(0, y, -0.3 - p.t * 0.38);
        p.mesh.scale.setScalar(0.07 - p.t * 0.012);
        p.mesh.material.opacity = (1 - p.t) * 0.8;
      }
      haze.visible = glow > 0.12;
      if (haze.visible) {
        haze.position.set(0, y + 0.01, MUZZLE.z + 0.03);
        haze.scale.setScalar(0.14 + glow * 0.16 + Math.sin(time * 19) * 0.012);
        haze.material.opacity = (glow - 0.12) * 0.42;
      }
      heat.uCrystalTime.value = time;
      heat.uCrystalHeat.value = glow * 0.9 + pulse * 0.45 + reloadGlow + Math.sin(time * 1.6) * 0.04 + 0.04;
      coreGlow.color.copy(cool).lerp(hot, glow);
      const tremble = 1 + Math.sin(time * 71) * 0.022 * glow;
      if (wake >= 1) for (const pivot of cluster) pivot.scale.set(tremble, 1 + (tremble - 1) * 1.6, tremble); // 공명하듯 떤다
      for (const e of ejected) {
        if (e.life <= 0) continue;
        e.life -= dt;
        e.vel.y -= 1.9 * dt;
        e.mesh.position.addScaledVector(e.vel, dt);
        e.mesh.rotation.x += 19 * dt;
        e.mesh.rotation.z += 13 * dt;
        e.mesh.visible = e.life > 0;
      }
      if (waveT < 1) {
        waveT = Math.min(1, waveT + dt / 0.2);
        wave.visible = waveT < 1;
        wave.position.set(0, y, MUZZLE.z - waveT * 0.1);
        wave.scale.setScalar(0.04 + (1 - (1 - waveT) ** 2) * 0.16);
        wave.material.opacity = (1 - waveT) * 0.9;
      }
      if (wake >= 1) return;
      // 꺼낼 때(레전드) — 총열이 앞으로 자라 나오고 결정 무리가 차례로 돋은 뒤, 총구에서 빛이 터진다.
      wake = Math.min(1, wake + dt / WAKE);
      setGrowth(smoothRamp(wake, 0, 0.62) ** 0.8);
      cluster.forEach((pivot, i) => {
        const from = 0.2 + (i / cluster.length) * 0.5;
        pivot.scale.setScalar(Math.max(0.001, fxBack(fxRamp(wake, from, from + 0.28))));
      });
      heat.uCrystalHeat.value += Math.sin(wake * Math.PI) * 0.9;
      const bloom = fxRamp(wake, 0.62, 0.72) * (1 - fxRamp(wake, 0.72, 1));
      flare.visible = bloom > 0;
      flare.position.copy(MUZZLE);
      flare.scale.setScalar(0.04 + bloom * 0.3);
      flare.material.opacity = bloom;
      if (!bloomed && wake >= 0.62) {
        bloomed = true;
        waveT = 0;
      }
    },
    reload: {
      style: "box", box: ammoBox, support, links: beltLinks, holdOffset: [-0.09, -0.004, 0.002], holdRot: [0.1, 0, -1.45],
      feed: [-0.09, -0.01, 0.03], feedRot: [0.3, 0, -0.9], charge, endCharge: hideAll,
      events: [[0.18, "boxUnlatch"], [0.21, "crystalCrack"], [0.28, "crystalShatter"], [0.55, "crystalGather"], [0.72, "boxOn"], [0.735, "crystalSeat"], [0.78, "crystalGrow"], [0.9, "crystalHum"]],
    },
  };
  addShotStreaks(model, { material: CRYSTAL_BOLT, length: 0.7, radius: 0.0085, life: 0.06, flashColor: 0xbff4ff }, [
    { group: g, muzzle: MUZZLE },
  ]);
  const fire = model.onRelease;
  model.onRelease = () => {
    fire();
    spin = Math.min(30, spin + 9);
    glow = Math.min(1, glow + 0.035);
    pulse = 1;
    pulses[pulseAt++ % pulses.length].t = 0;
    const e = ejected[ejectAt++ % ejected.length];
    e.life = 0.3;
    e.mesh.visible = true;
    e.mesh.scale.setScalar(0.005 + Math.random() * 0.004);
    e.mesh.position.set(0.07, 0.05, -0.12);
    e.vel.set(0.5 + Math.random() * 0.35, 0.7 + Math.random() * 0.4, 0.2 + Math.random() * 0.3);
  };
  return model;
}

// 점사소총의 "크리스탈 점사소총" 스킨(신성, 사용자 요청) — 은 몸통의 윗면에 결정 세 개가 박혀 있고, 총열은 통째로 깎은 육각 결정이다. 쏘면 세 결정이 차례로 번쩍여 "한 번에 세 발"을 보여
// 주고 빛줄기가 나간다. 탄창에 결정이 박혀 있고 개머리판 끝에서도 결정이 돋는다. 재장전은 전용이다(사용자 요청 — "재장전 모션을 더 세련되게", reloadAnim.js의 crystalMag). 쥐는 자리·재장전 시간은 점사소총과 같다.
function makeCrystalBurstRifle() {
  const heat = { uCrystalTime: { value: 0 }, uCrystalHeat: { value: 0 } };
  const crystal = crystalMaterial(heat);
  const violet = crystalMaterial(heat, { color: 0xd8b8ff, a: 0xc98bff, b: 0x62e6ff, opacity: 0.82 });
  const silver = crystalSilver();
  const steel = crystalSteel();
  const g = new THREE.Group();
  const y = 0.005;
  const shard = (parent, r, len, mat, x, py, z, rx, rz, seed) => {
    const pivot = new THREE.Group();
    pivot.position.set(x, py, z);
    pivot.rotation.set(rx, 0, rz);
    pivot.add(new THREE.Mesh(crystalPrism(r, len, r * 1.9, seed), mat));
    parent.add(pivot);
    return pivot;
  };
  g.add(roundedBox(0.074, 0.078, 0.36, 0.016, steel, 0, 0.006, -0.02));
  g.add(roundedBox(0.066, 0.05, 0.2, 0.014, steel, 0, -0.03, 0.06));
  g.add(box(0.0805, 0.0036, 0.33, CRYSTAL_CORE, 0, 0.02, -0.03));
  const chargingHandle = box(0.026, 0.012, 0.024, silver, 0.046, 0.046, 0.08);
  g.add(chargingHandle);

  // 총열 — 통째로 깎은 육각 결정. 안의 심이 비친다.
  const barrel = crystalPrism(0.0215, 0.27, 0.012, 2);
  barrel.rotateX(-Math.PI / 2);
  const shaft = new THREE.Mesh(barrel, crystal);
  shaft.position.set(0, y, -0.21);
  g.add(shaft);
  g.add(cyl(0.0078, 0.0078, 0.25, CRYSTAL_CORE, { y, z: -0.34, seg: 6 }));
  for (const rz of [-0.25, -0.34, -0.43]) g.add(ring(0.0232, 0.0026, silver, { y, z: rz, seg: 24, tubeSeg: 6 }));

  // 세 구멍 총구.
  g.add(box(0.074, 0.032, 0.03, steel, 0, y, -0.45));
  for (let i = -1; i <= 1; i++) {
    g.add(cyl(0.0095, 0.0095, 0.05, silver, { x: i * 0.024, y, z: -0.47, seg: 10 }));
    g.add(cyl(0.0056, 0.0056, 0.054, VOID_CORE, { x: i * 0.024, y, z: -0.47, seg: 10 }));
    g.add(ring(0.0072, 0.0015, CRYSTAL_CORE, { x: i * 0.024, y, z: -0.496, seg: 12, tubeSeg: 5 }));
  }
  for (const side of [-1, 1]) shard(g, 0.0078, 0.07, crystal, side * 0.03, y + 0.012, -0.47, -1.35, side * -0.24, side + 3);
  shard(g, 0.0082, 0.075, violet, 0, y + 0.02, -0.46, -1.2, 0, 8);

  g.add(rail(0.14, steel, 0, 0.05, -0.1, 5));
  g.add(box(0.044, 0.02, 0.05, steel, 0, 0.046, -0.12));

  // 윗면의 세 결정 — 쏘면 차례로 번쩍인다. 내 눈에 보이는 면이다.
  const lamps = [0, 1, 2].map((i) => {
    const mat = crystalMaterial({ uCrystalTime: heat.uCrystalTime, uCrystalHeat: { value: 0 } }, { color: 0xbfe8ff });
    const pivot = shard(g, 0.0088, 0.042, mat, -0.03, 0.048, 0.1 + i * 0.03, 0.18, 0.5, i + 5);
    return { pivot, mat, level: 0 };
  });
  lamps.forEach((lamp) => {
    const inner = lamp.mat.onBeforeCompile;
    lamp.uniform = { value: 0 };
    lamp.mat.onBeforeCompile = (shader) => {
      inner(shader);
      shader.uniforms.uCrystalHeat = lamp.uniform;
    };
  });

  const foregrip = roundedBox(0.038, 0.1, 0.038, 0.012, steel, 0, -0.09, -0.32);
  foregrip.rotation.x = 0.05;
  g.add(foregrip);
  shard(g, 0.012, 0.05, violet, 0, -0.14, -0.32, Math.PI, 0, 9);

  const mag = magazine(0.052, 0.17, 0.078, steel, { ribs: 3 });
  for (const [x, py, z, r, len, rx, rz] of [[-0.022, -0.02, 0.016, 0.0115, 0.06, 0.1, 1.2], [-0.022, 0.02, 0.0, 0.0095, 0.05, 0.3, 1.45], [-0.022, -0.05, 0.03, 0.009, 0.042, -0.2, 1.0]]) {
    shard(mag, r, len, crystal, x, py, z, rx, rz, x + py);
  }
  mag.rotation.x = -0.12;
  mag.position.set(0, -0.12, 0.02);
  g.add(mag);

  g.add(triggerGroup(silver, 0, -0.045, 0.13));
  g.add(pistolGrip(steel, 0, -0.11, 0.18, { h: 0.15, tilt: 0.3 }));
  g.add(cyl(0.014, 0.014, 0.1, steel, { z: 0.24, seg: 12 }));
  g.add(roundedBox(0.06, 0.082, 0.13, 0.016, steel, 0, -0.005, 0.27));
  g.add(box(0.0625, 0.0034, 0.1, CRYSTAL_CORE, 0, 0.012, 0.27));
  shard(g, 0.0105, 0.05, violet, -0.03, 0.03, 0.29, -0.3, 0.75, 11);
  shard(g, 0.0088, 0.04, crystal, -0.031, 0.024, 0.25, 0.1, 0.9, 12);

  g.add(makeHand(0, -0.1, 0.18, 0.3));
  const support = makeHand(0, -0.09, -0.32, 0.15);
  g.add(support);
  const sight = holoSight({ y: 0.082, z: -0.1 });
  g.add(sight.group);

  const wave = fxRing(g, 0xd8f6ff, 0.9);
  // 재장전 소품 — 깨지는 빈 탄창의 조각, 새 탄창으로 모이는 빛, 몸통을 타고 오르는 빛.
  const FLY = [-0.13, 0.05, 0.05]; // 탄창 자리에서 깨지는 곳까지 — 화면 안쪽이다
  const flyAt = mag.position.clone().add(new THREE.Vector3(...FLY));
  const shards = Array.from({ length: 16 }, (_, i) => {
    const mesh = new THREE.Mesh(new THREE.TetrahedronGeometry(1), i % 3 ? crystal : violet);
    mesh.visible = false;
    mesh.userData.reloadProp = true;
    g.add(mesh);
    const a = i * 2.4;
    return { mesh, dir: new THREE.Vector3(Math.cos(a) * (0.5 + (i % 3) * 0.3), 0.4 + (i % 4) * 0.3, Math.sin(a) * 0.6), size: 0.0048 + (i % 4) * 0.0024 };
  });
  const motes = Array.from({ length: 14 }, (_, i) => fxSprite(g, i % 3 ? 0x9de9ff : 0xffffff));
  const crack = fxSprite(g, 0xd8f6ff);
  const surge = fxSprite(g, 0xbff4ff);
  const WELL = new THREE.Vector3(-0.04, -0.04, 0.03);
  const LAMPS = new THREE.Vector3(-0.034, 0.048, 0.1);
  let waveT = 1;
  let time = 0;
  let glow = 0;
  let shot = 0;
  let dim = 0; // 빈 총은 빛이 죽는다 — 새 탄창을 꽂아야 다시 켜진다
  let forming = 0;
  let lit = 0;
  let rang = false;
  // 재장전 — 빈 탄창이 돌며 날아가다 깨지고(0.3), 손바닥 위에서 빛이 모여 새 탄창이 자란다(0.34~0.5). 꽂으면 빛이 몸통을 타고 올라 결정 셋을 차례로 켜고(0.66~0.8),
  // 장전손잡이를 놓는 순간 총구에서 빛이 울린다.
  const charge = (p) => {
    dim = fxRamp(p, 0.05, 0.14) * (1 - fxRamp(p, 0.66, 0.72));
    mag.scale.setScalar(p < 0.36 ? 1 : Math.max(0.001, smoothRamp(p, 0.36, 0.5)));
    const burst = fxRamp(p, 0.3, 0.46);
    shards.forEach((s) => {
      const on = burst > 0 && burst < 1;
      s.mesh.visible = on;
      if (!on) return;
      s.mesh.scale.setScalar(s.size * (1 - burst * 0.5));
      s.mesh.position.copy(flyAt).addScaledVector(s.dir, burst * 0.2);
      s.mesh.position.y -= burst * burst * 0.22;
      s.mesh.rotation.set(burst * 16 + s.size * 900, burst * 12, 0);
    });
    const cracking = p > 0.26 && p < 0.34;
    crack.visible = cracking;
    if (cracking) {
      crack.position.copy(flyAt);
      crack.scale.setScalar(0.03 + fxRamp(p, 0.26, 0.31) * 0.16);
      crack.material.opacity = 1 - fxRamp(p, 0.3, 0.34);
    }
    const gather = fxRamp(p, 0.33, 0.52);
    forming = gather > 0 && gather < 1 ? Math.sin(gather * Math.PI) : 0;
    motes.forEach((m, i) => {
      const on = gather > 0 && gather < 1;
      m.visible = on;
      if (!on) return;
      const k = (gather * 1.7 + i / motes.length) % 1;
      const a = i * 2.4;
      const r = 0.16 * (1 - k) ** 1.3;
      m.position.set(mag.position.x + Math.cos(a) * r, mag.position.y + Math.sin(a * 1.3) * r, mag.position.z + Math.sin(a) * r * 0.7);
      m.scale.setScalar(0.01 + k * 0.014);
      m.material.opacity = Math.min(1, k * 2.4);
    });
    const rise = fxRamp(p, 0.665, 0.72);
    surge.visible = rise > 0 && rise < 1;
    if (surge.visible) {
      surge.position.lerpVectors(WELL, LAMPS, rise);
      surge.scale.setScalar(0.03 + Math.sin(rise * Math.PI) * 0.03);
      surge.material.opacity = 1;
    }
    while (lit < 3 && p >= 0.72 + lit * 0.03) lamps[lit++].level = 1.3;
    if (!rang && p >= 0.858) {
      rang = true;
      glow = 1;
      waveT = 0;
    }
  };
  const endCharge = () => {
    for (const s of shards) s.mesh.visible = false;
    for (const m of motes) m.visible = false;
    crack.visible = surge.visible = false;
    mag.scale.setScalar(1);
    dim = forming = lit = 0;
    rang = false;
  };
  const model = {
    sight: sight.eye, group: g, muzzleZ: -0.49, flashColor: 0xbff4ff,
    animate(dt) {
      time += dt;
      glow = Math.max(0, glow - dt * 1.4);
      heat.uCrystalTime.value = time;
      heat.uCrystalHeat.value = (glow * 0.7 + 0.05 + Math.sin(time * 1.5) * 0.04) * (1 - dim) + forming * 0.8;
      for (const lamp of lamps) {
        lamp.level = Math.max(0, lamp.level - dt * 3.2);
        lamp.uniform.value = 0.1 + lamp.level * 2.2;
        lamp.pivot.scale.setScalar(1 + lamp.level * 0.16);
      }
      wave.visible = waveT < 1;
      if (waveT >= 1) return;
      waveT = Math.min(1, waveT + dt / 0.16);
      wave.position.set(0, y, -0.52 - waveT * 0.09);
      wave.scale.setScalar(0.03 + (1 - (1 - waveT) ** 2) * 0.075);
      wave.material.opacity = (1 - waveT) * 0.85;
    },
    reset() {
      waveT = 1;
      wave.visible = false;
      endCharge();
    },
    reload: {
      style: "crystalMag", support, mag, grip: [0, -0.045, -0.085], gripRot: [1.15, 0, 0.1], flyTo: FLY,
      bolt: chargingHandle, boltTravel: [0, 0, 0.05], boltHand: [0.083, 0.03, 0.082], boltHandRot: [1.23, -0.3, 1.57],
      charge, endCharge,
    },
  };
  addShotStreaks(model, { material: CRYSTAL_BOLT, length: 0.75, radius: 0.0105, life: 0.08, flashColor: 0xbff4ff }, [
    { group: g, muzzle: new THREE.Vector3(0, y, -0.49) },
  ]);
  const fire = model.onRelease;
  model.onRelease = () => {
    fire();
    glow = 1;
    waveT = 0;
    lamps[shot++ % 3].level = 1; // 세 발이 세 결정을 차례로 켠다
  };
  return model;
}

// 활의 "크리스탈 활" 스킨(신성, 사용자 요청) — 어두운 강철 뼈대에 끝마다 도르래(캠)가 달린 컴파운드 보우. 활대를 따라 커다란 자수정 날이 접혀 있다가 당길수록 날개처럼 펼쳐지고, 놓으면 탁 닫힌다.
// 오로라 보우와 너무 비슷하다는 지적을 받고 다시 만들었다(사용자 요청 — "크리스탈 활이랑 오로라 보우랑 너무 비슷하게 생겼잖아"): 저쪽이 가늘고 매끈한 흰 활에 하늘색 빛이라면 이쪽은 각진 검은 활에
// 깊은 보랏빛이고, 저쪽은 빛의 장막이 드리우지만 이쪽은 활 자체가 펼쳐진다. 시위·손 자리·판정은 활과 같다.
const AMETHYST_CORE = new THREE.MeshBasicMaterial({ color: 0xe6c4ff });
function crystalBowLook() {
  const heat = { uCrystalTime: { value: 0 }, uCrystalHeat: { value: 0 } };
  const amethyst = crystalMaterial(heat, { color: 0x8f4dff, a: 0xb44bff, b: 0xff5fd2, opacity: 0.88 });
  const rose = crystalMaterial(heat, { color: 0xd98bff, a: 0xff5fd2, b: 0xb44bff, opacity: 0.86 });
  const steel = crystalSteel();
  const silver = crystalSilver();
  const UP = new THREE.Vector3(0, 1, 0);
  return {
    ownFrame: true, limb: steel, grip: steel, band: silver, rest: silver, string: AMETHYST_CORE, shaft: AMETHYST_CORE, tip: amethyst, fletch: rose,
    decorate(g, curves, arrow) {
      const blades = [];
      const cams = [];
      for (const { curve, sign } of curves) {
        g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.0088, 6, false), steel)); // 각진 강철 뼈대
        // 자수정 날 — 평소엔 활대를 따라 눕고, 당기면 바깥 앞쪽으로 벌어진다.
        [[0.14, 0.0165, 0.105], [0.36, 0.0205, 0.15], [0.58, 0.0185, 0.135], [0.8, 0.0145, 0.1]].forEach(([t, r, len], i) => {
          const pivot = new THREE.Group();
          pivot.position.copy(curve.getPoint(t));
          const along = curve.getTangent(t);
          const closed = along.clone().add(new THREE.Vector3(0.2, 0, -0.1)).normalize();
          const open = new THREE.Vector3(0.84, sign * (0.42 - i * 0.14), -0.42).normalize();
          const geo = crystalPrism(r, len, r * 2.4, i + sign * 4);
          geo.scale(1, 1, 0.5); // 납작한 날이어야 펼쳤을 때 날개로 읽힌다
          pivot.add(new THREE.Mesh(geo, i % 2 ? rose : amethyst));
          g.add(pivot);
          blades.push({
            pivot, lag: i * 0.07,
            closed: new THREE.Quaternion().setFromUnitVectors(UP, closed),
            open: new THREE.Quaternion().setFromUnitVectors(UP, open),
          });
        });
        // 끝의 도르래 — 당기면 돈다.
        const cam = new THREE.Group();
        cam.position.copy(curve.getPoint(1));
        cam.add(cyl(0.025, 0.025, 0.008, steel, { axis: "x", seg: 22 })); // 판은 강철 — 은판은 반사가 면을 덮어 황토색으로 보였다
        cam.add(ring(0.025, 0.0024, silver, { axis: "x", seg: 24, tubeSeg: 6 }));
        cam.add(cyl(0.012, 0.012, 0.0095, amethyst, { axis: "x", seg: 6 }));
        cam.add(cyl(0.0046, 0.0046, 0.011, steel, { y: 0.016, axis: "x", seg: 8 })); // 치우친 축 — 도는 게 눈에 보인다
        g.add(cam);
        cams.push(cam);
      }
      // 손잡이 틀 — 위아래 자수정이 박힌 긴 강철 틀, 앞으로 뻗은 안정봉.
      g.add(roundedBox(0.03, 0.22, 0.044, 0.008, steel, 0, 0, 0));
      for (const py of [0.08, -0.08]) {
        const gemGeo = crystalPrism(0.0185, 0.02, 0.018, py * 40);
        gemGeo.rotateX(Math.PI / 2);
        const gem = new THREE.Mesh(gemGeo, rose);
        gem.position.set(0, py, 0.02);
        g.add(gem);
        g.add(ring(0.0205, 0.0026, silver, { y: py, z: 0.0225, seg: 6, tubeSeg: 6 }));
      }
      g.add(cyl(0.0048, 0.0048, 0.16, steel, { y: -0.06, z: -0.1, seg: 8 }));
      const tipGem = crystalPrism(0.0098, 0.03, 0.02, 3);
      tipGem.rotateX(-Math.PI / 2);
      const stab = new THREE.Mesh(tipGem, amethyst);
      stab.position.set(0, -0.06, -0.178);
      g.add(stab);

      // 화살촉 둘레의 자수정 고리 — 당길수록 자란다.
      const halo = new THREE.Group();
      halo.position.z = -0.66;
      halo.scale.setScalar(0.001);
      halo.userData.reloadProp = true;
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const dir = new THREE.Vector3(Math.cos(a) * 0.5, Math.sin(a) * 0.5, -1).normalize();
        const mesh = new THREE.Mesh(crystalPrism(0.0055, 0.036, 0.009, i), i % 2 ? rose : amethyst);
        mesh.position.set(Math.cos(a) * 0.026, Math.sin(a) * 0.026, 0);
        mesh.quaternion.setFromUnitVectors(UP, dir);
        halo.add(mesh);
      }
      arrow.add(halo);

      const chips = Array.from({ length: 14 }, (_, i) => {
        const mesh = new THREE.Mesh(new THREE.TetrahedronGeometry(1), i % 2 ? rose : amethyst);
        mesh.visible = false;
        mesh.userData.reloadProp = true;
        g.add(mesh);
        return { mesh, vel: new THREE.Vector3(), spin: 8 + i * 2, life: 0 };
      });
      const wave = fxRing(g, 0xe6a8ff, 0.92);
      const forge = fxSprite(g, 0xf0d0ff);
      const motes = Array.from({ length: 14 }, (_, i) => fxSprite(g, i % 3 ? 0xc98bff : 0xff9be0));
      let time = 0;
      let drawn = 0;
      let spread = 0; // 날이 벌어진 정도 — 값을 쫓아가므로 놓으면 탁 닫힌다
      let waveT = 1;
      let rite = 1;
      let wake = 1;
      let shine = 0;
      const RITE = 0.6;
      const WAKE = 0.6;
      const hide = () => {
        forge.visible = wave.visible = false;
        for (const m of motes) m.visible = false;
      };
      const setSpread = (k) => {
        for (const b of blades) b.pivot.quaternion.slerpQuaternions(b.closed, b.open, Math.max(0, Math.min(1, k * (1 + b.lag) - b.lag * 0.5)));
        cams.forEach((cam, i) => { cam.rotation.x = (i ? -1 : 1) * k * 2.6; });
      };
      setSpread(0);
      return {
        charge(ratio) {
          drawn = Math.max(0, Math.min(1, ratio));
          halo.scale.setScalar(0.001 + drawn);
        },
        release() {
          waveT = 0;
          shine = 1;
          drawn = 0;
          halo.scale.setScalar(0.001);
          chips.forEach((chip, i) => {
            const a = (i / chips.length) * Math.PI * 2;
            chip.mesh.scale.setScalar(0.0045 + (i % 3) * 0.0022);
            chip.mesh.position.set(Math.cos(a) * 0.03, Math.sin(a) * 0.03, -0.3);
            chip.vel.set(Math.cos(a) * 0.55, Math.sin(a) * 0.55, -1.5 - (i % 4) * 0.5);
            chip.life = 0.26 + (i % 3) * 0.05;
            chip.mesh.visible = true;
          });
        },
        animate(dt) {
          time += dt;
          shine = Math.max(0, shine - dt * 3);
          halo.rotation.z += dt * (1 + drawn * 5);
          let target = drawn;
          heat.uCrystalTime.value = time;
          heat.uCrystalHeat.value = 0.05 + Math.sin(time * 1.5) * 0.03 + drawn * 0.7 + shine * 0.9;
          for (const chip of chips) {
            if (chip.life <= 0) continue;
            chip.life -= dt;
            chip.mesh.visible = chip.life > 0;
            chip.mesh.position.addScaledVector(chip.vel, dt);
            chip.mesh.rotation.x += chip.spin * dt;
            chip.mesh.rotation.y += chip.spin * 0.7 * dt;
          }
          if (waveT < 1) {
            waveT = Math.min(1, waveT + dt / 0.24);
            wave.visible = waveT < 1;
            wave.position.set(0, 0, -0.4 - waveT * 0.3);
            wave.scale.setScalar(0.05 + (1 - (1 - waveT) ** 2) * 0.3);
            wave.material.opacity = (1 - waveT) * 0.85;
          }
          // 꺼낼 때 — 날이 한 번 활짝 펼쳐졌다가 접힌다.
          if (wake < 1) {
            wake = Math.min(1, wake + dt / WAKE);
            const bloom = Math.sin(wake * Math.PI);
            target = Math.max(target, bloom);
            heat.uCrystalHeat.value += bloom * 0.8;
            motes.forEach((m, i) => {
              const k = (wake * 1.4 + i / motes.length) % 1;
              m.visible = wake < 1;
              m.position.set(0.05 + Math.sin(i * 2.4) * 0.05, (i % 2 ? 1 : -1) * k * 0.44, -0.05 - k * 0.1);
              m.scale.setScalar(0.008 + Math.sin(k * Math.PI) * 0.016);
              m.material.opacity = Math.sin(k * Math.PI);
            });
            if (wake >= 1) hide();
          }
          // 재장전 — 빛이 시위 가운데로 모여 화살이 되고, 끼워지는 순간 번쩍인다.
          if (rite < 1) {
            rite = Math.min(1, rite + dt / RITE);
            const bell = Math.sin(rite * Math.PI);
            target = Math.max(target, bell * 0.5);
            heat.uCrystalHeat.value += bell * 0.6;
            motes.forEach((m, i) => {
              const k = (rite * 1.8 + i / motes.length) % 1;
              const a = i * 2.4;
              const r = 0.34 * (1 - k) ** 1.3;
              m.visible = rite < 1;
              m.position.set(Math.cos(a) * r, Math.sin(a) * r, -0.16);
              m.scale.setScalar(0.007 + k * 0.016);
              m.material.opacity = Math.min(1, k * 2.5) * bell;
            });
            const flash = fxRamp(rite, 0.4, 0.56) * (1 - fxRamp(rite, 0.56, 0.9));
            forge.visible = flash > 0;
            forge.position.set(0, 0, -0.16);
            forge.scale.setScalar(0.05 + flash * 0.4);
            forge.material.opacity = flash;
            if (rite >= 1) hide();
          }
          spread += (target - spread) * Math.min(1, dt * (target < spread ? 26 : 12));
          setSpread(spread);
        },
        nock() { rite = 0; },
        draw() { wake = 0; },
        reset() {
          rite = 1;
          wake = 1;
          waveT = 1;
          drawn = 0;
          shine = 0;
          spread = 0;
          setSpread(0);
          hide();
          halo.scale.setScalar(0.001);
          for (const chip of chips) {
            chip.life = 0;
            chip.mesh.visible = false;
          }
        },
      };
    },
  };
}
function makeCrystalBow() {
  return makeBow(crystalBowLook());
}

// 폭탄 런처의 "크리스탈 폭탄 런처" 스킨(레전드, 사용자 요청 — 신성에서 올리며 "장착 모션도 넣어주고") — 어두운 강철 포신에 결정이 박혀 있고, 포구를 결정 왕관이 두르며 그 둘레를 결정 셋이 떠서 돈다.
// 약실의 다섯 발도 결정이다. 꺼내면 포신이 꺾여 열리고 약실이 한 바퀴 도는 동안 왕관이 자라 나온 뒤 "탁" 닫히며 빛이 터진다. 재장전은 빈 다발이 손끝에서 깨져 흩어지고, 빛이 모여 새 결정 다발이
// 손에서 자라며, 닫는 충격에 왕관이 울린다. 쏘면 빛줄기와 파편이 나가고, 결정 덩어리가 날아가 터지면 땅에서 결정 가시가 솟았다 부서진다(explosionFx.js의 crystalBlast). 피해·범위·재장전 시간은 폭탄 런처와 같다.
function makeCrystalBombLauncher() {
  const heat = { uCrystalTime: { value: 0 }, uCrystalHeat: { value: 0 } };
  const crystal = crystalMaterial(heat);
  const violet = crystalMaterial(heat, { color: 0xd8b8ff, a: 0xc98bff, b: 0x62e6ff, opacity: 0.84 });
  const steel = crystalSteel();
  const silver = crystalSilver();
  const parts = bombLauncherFrame({
    body: steel, dark: steel, metal: steel, trim: silver, round: crystal, nose: violet, hazard: violet, grip: steel, lamp: 0xbff4ff,
  });
  const { barrel, g, shell, drum, rounds } = parts;
  const yB = BOMB_RELOAD.chamber[1];
  const place = (parent, r, len, mat, x, py, z, rx, rz, seed) => {
    const pivot = new THREE.Group();
    pivot.position.set(x, py, z);
    pivot.rotation.set(rx, 0, rz);
    pivot.add(new THREE.Mesh(crystalPrism(r, len, r * 1.8, seed), mat));
    parent.add(pivot);
    return pivot;
  };
  // 포구의 결정 왕관 — 벌어진 포구 둘레에서 앞으로 뻗는다. 꺼낼 때 하나씩 자라 나온다.
  const crown = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const c = Math.cos(a);
    const s = Math.sin(a);
    const tilt = 0.42;
    crown.push(place(barrel, i % 2 ? 0.0098 : 0.0128, i % 2 ? 0.066 : 0.094, i % 4 === 2 ? violet : crystal, c * 0.05, yB + s * 0.05, -0.37, -Math.PI / 2 + s * tilt, -c * tilt, i + 2));
  }
  const bore = new THREE.Mesh(new THREE.OctahedronGeometry(0.021), CRYSTAL_CORE);
  bore.position.set(0, yB, -0.354);
  barrel.add(bore);
  // 왕관 둘레를 떠서 도는 결정 셋 — 레전드의 표시다.
  const orbit = new THREE.Group();
  orbit.position.set(0, yB, -0.4);
  barrel.add(orbit);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    place(orbit, 0.0078, 0.04, i % 2 ? violet : crystal, Math.cos(a) * 0.082, Math.sin(a) * 0.082, 0, -Math.PI / 2, 0, i + 6);
  }
  // 포신 옆을 따라 박힌 결정 — 내 쪽(왼쪽)이 크다.
  for (const [side, r] of [[-1, 0.0088], [1, 0.0068]]) {
    const inlay = crystalPrism(r, 0.13, r * 1.5, side + 4);
    inlay.rotateX(-Math.PI / 2);
    const mesh = new THREE.Mesh(inlay, crystal);
    mesh.position.set(side * 0.0345, yB + 0.004, -0.16);
    barrel.add(mesh);
  }
  // 빛 도관 — 약실에서 왕관까지 포신 양옆을 따라 간다. 은 죔쇠가 잡아 준다.
  for (const side of [-1, 1]) {
    barrel.add(cyl(0.0028, 0.0028, 0.25, CRYSTAL_CORE, { x: side * 0.0375, y: yB - 0.012, z: -0.215, seg: 6 }));
    for (const z of [-0.12, -0.215, -0.31]) barrel.add(box(0.012, 0.012, 0.007, silver, side * 0.0352, yB - 0.012, z));
  }
  // 포신을 따라 앞으로 갈수록 커지는 결정 가시 — 등지느러미처럼 양옆으로 돋는다.
  for (let i = 0; i < 5; i++) {
    for (const side of [-1, 1]) {
      place(barrel, 0.0044 + i * 0.0007, 0.024 + i * 0.0042, i % 2 ? violet : crystal, side * 0.031, yB + 0.018, -0.13 - i * 0.04, 0.7, -side * 0.85, i + side + 12);
    }
  }
  // 포신과 약실 사이의 육각 깃 — 은 테에 보석을 박았다.
  barrel.add(ring(0.0415, 0.0044, silver, { y: yB, z: -0.0735, seg: 6, tubeSeg: 8 }));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const stud = new THREE.Mesh(new THREE.OctahedronGeometry(0.0052), violet);
    stud.position.set(Math.cos(a) * 0.0415, yB + Math.sin(a) * 0.0415, -0.0695);
    barrel.add(stud);
  }

  // 약실 뒤판의 장미창 — 1인칭에서 크게 보이는 둥근 판이다. 약실과 함께 돈다.
  const rosette = new THREE.Group();
  rosette.position.z = 0.0652;
  drum.add(rosette);
  const heartGeo = crystalPrism(0.0158, 0.011, 0.013, 5);
  heartGeo.rotateX(Math.PI / 2);
  rosette.add(new THREE.Mesh(heartGeo, crystal));
  rosette.add(cyl(0.0048, 0.0014, 0.018, CRYSTAL_CORE, { z: 0.012, seg: 6 }));
  rosette.add(ring(0.0176, 0.0022, silver, { seg: 6, tubeSeg: 6 }));
  rosette.add(ring(0.0498, 0.0014, silver, { seg: 10, tubeSeg: 5 }));
  for (let i = 0; i < 5; i++) {
    const a = Math.PI / 2 - (i / 5) * Math.PI * 2;
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.0098), i % 2 ? crystal : violet);
    gem.position.set(Math.cos(a) * 0.036, Math.sin(a) * 0.036, 0.002);
    gem.scale.z = 0.5;
    rosette.add(gem);
    const a2 = a + Math.PI / 5;
    const spoke = box(0.0015, 0.03, 0.001, silver, Math.cos(a2) * 0.033, Math.sin(a2) * 0.033, 0);
    spoke.rotation.z = a2 - Math.PI / 2;
    rosette.add(spoke);
  }
  // 탄마다 속에서 빛나는 심 — 탄이 나가면 함께 사라진다.
  for (const bomb of rounds) bomb.add(cyl(0.0056, 0.0056, 0.09, CRYSTAL_CORE, { seg: 6 }));

  // 몸통 양옆의 큰 결정 — 은 육각 테.
  for (const side of [-1, 1]) {
    const gemGeo = crystalPrism(0.0172, 0.009, 0.012, side + 8);
    gemGeo.rotateZ(side > 0 ? -Math.PI / 2 : Math.PI / 2);
    const gem = new THREE.Mesh(gemGeo, crystal);
    gem.position.set(side * 0.0372, -0.012, 0.075);
    g.add(gem);
    g.add(ring(0.0188, 0.0024, silver, { axis: "x", x: side * 0.0385, y: -0.012, z: 0.075, seg: 6, tubeSeg: 6 }));
  }
  // 개머리판 — 막대의 은 띠, 어깨판의 결정. 손잡이 끝과 앞 손잡이 끝의 결정.
  for (const py of [0.008, -0.056]) for (const z of [0.18, 0.31]) g.add(ring(0.0098, 0.0022, silver, { y: py, z, seg: 14, tubeSeg: 5 }));
  place(g, 0.0092, 0.04, crystal, 0, -0.216, 0.176, Math.PI + 0.3, 0, 21);
  place(barrel, 0.0085, 0.034, violet, 0, yB - 0.152, -0.205, Math.PI, 0, 22);
  place(g, 0.0062, 0.026, violet, 0, 0.094, 0.07, 0, 0, 23); // 가늠자 위

  // 포신 왼쪽에 늘어진 사슬과 결정 펜던트 — 쏘면 흔들린다.
  const pendantChain = sagChain(new THREE.Vector3(-0.042, yB - 0.004, -0.3), new THREE.Vector3(-0.042, yB - 0.004, -0.14), 0.03, 13, silver);
  barrel.add(pendantChain.mesh);
  const pendant = new THREE.Mesh(crystalPrism(0.0088, 0.03, 0.016, 13), crystal);
  pendant.position.set(0, -0.03, 0.08);
  pendant.rotation.x = Math.PI;
  pendantChain.mesh.add(pendant);

  // 몸통 왼쪽 위와 개머리판의 결정 무리.
  for (const [x, py, z, r, len, rx, rz, mat] of [
    [-0.036, 0.018, 0.0, 0.0115, 0.06, 0.2, 0.75, crystal], [-0.036, 0.016, 0.05, 0.0095, 0.05, -0.2, 0.9, violet], [-0.036, 0.0, 0.09, 0.008, 0.042, -0.3, 1.15, crystal],
    [-0.026, 0.03, 0.31, 0.0098, 0.052, -0.5, 0.6, violet], [-0.026, 0.024, 0.27, 0.0082, 0.04, 0.0, 0.8, crystal], [0.026, 0.03, 0.3, 0.0078, 0.036, -0.4, -0.6, crystal],
    [0.036, 0.018, 0.02, 0.0088, 0.044, 0.1, -0.8, crystal], [0.03, 0.03, 0.34, 0.0064, 0.028, -0.8, -0.3, violet],
  ]) place(g, r, len, mat, x, py, z, rx, rz, x + z);

  const sparkle = voidWisps(barrel, 6, (out, t, seed) => {
    const a = seed + t * 4;
    const r = 0.05 + t * 0.03;
    out.set(Math.cos(a) * r, yB + Math.sin(a) * r, -0.4 - t * 0.09);
  }, 0x9de9ff);
  const wave = fxRing(g, 0xbff4ff, 0.9);
  const flare = fxSprite(g, 0xd8f6ff);
  const chipMesh = () => {
    const mesh = new THREE.Mesh(new THREE.TetrahedronGeometry(1), crystal);
    mesh.visible = false;
    mesh.userData.reloadProp = true;
    g.add(mesh);
    return mesh;
  };
  const chips = Array.from({ length: 10 }, (_, i) => ({ mesh: chipMesh(), vel: new THREE.Vector3(), spin: 9 + i * 2, life: 0 }));
  // 재장전에 깨지는 빈 다발 조각과, 새 다발로 모이는 빛.
  const shards = Array.from({ length: 16 }, (_, i) => {
    const a = i * 2.4;
    return { mesh: chipMesh(), dir: new THREE.Vector3(Math.cos(a) * (0.5 + (i % 3) * 0.3), 0.5 + (i % 4) * 0.34, Math.sin(a) * 0.6), size: 0.0055 + (i % 4) * 0.0026 };
  });
  const motes = Array.from({ length: 14 }, (_, i) => fxSprite(g, i % 3 ? 0x9de9ff : 0xffffff));
  const MUZZLE = new THREE.Vector3(0, 0.02, -0.5);
  const _chamber = new THREE.Vector3();
  let time = 0;
  let glow = 0;
  let waveT = 1;
  let wake = 1;
  let bloomed = true;
  let reloadGlow = 0;
  let shatterFrom = null;
  let swing = 0;
  let swingV = 0;
  const swingQ = new THREE.Quaternion();
  const WAKE = 0.7;
  const flash = (k) => {
    flare.visible = k > 0;
    flare.position.copy(MUZZLE);
    flare.scale.setScalar(0.05 + k * 0.34);
    flare.material.opacity = k;
  };
  const quiet = () => {
    for (const s of shards) s.mesh.visible = false;
    for (const m of motes) m.visible = false;
    flash(0);
    reloadGlow = 0;
    shatterFrom = null;
    shell.scale.setScalar(1);
  };
  const settle = () => { // 꺼내던 중에 재장전·무기 교체가 끼어들면 꺼내기를 그 자리에서 끝낸다
    wake = 1;
    bloomed = true;
    barrel.rotation.x = 0;
    for (const shard of crown) shard.scale.setScalar(1);
  };
  const burst = () => {
    glow = 1;
    waveT = 0;
    swingV += 4.2;
    chips.forEach((chip, i) => {
      const a = (i / chips.length) * Math.PI * 2;
      chip.mesh.scale.setScalar(0.0055 + (i % 3) * 0.0026);
      chip.mesh.position.set(Math.cos(a) * 0.04, 0.02 + Math.sin(a) * 0.04, -0.46);
      chip.vel.set(Math.cos(a) * 0.6, Math.sin(a) * 0.6 + 0.1, -1.3 - (i % 3) * 0.5);
      chip.life = 0.24 + (i % 3) * 0.05;
      chip.mesh.visible = true;
    });
  };
  // 재장전(레전드) — 빈 다발이 깨지고(0.17~0.36), 빛이 모여 손에서 새 다발이 자라고(0.33~0.5), 약실에 들면 빛이 돌고(0.56~0.72), 닫는 충격에 왕관이 울린다(0.79~).
  const charge = (p) => {
    if (wake < 1) settle();
    parts.reload(p);
    shell.scale.setScalar(Math.max(0.001, p < 0.31 ? 1 - fxRamp(p, 0.17, 0.25) : smoothRamp(p, 0.33, 0.46)));
    const crack = fxRamp(p, 0.17, 0.36);
    if (crack > 0 && !shatterFrom) shatterFrom = shell.position.clone();
    shards.forEach((s) => {
      const on = crack > 0 && crack < 1;
      s.mesh.visible = on;
      if (!on) return;
      s.mesh.scale.setScalar(s.size * (1 - crack * 0.5));
      s.mesh.position.copy(shatterFrom).addScaledVector(s.dir, crack * 0.2);
      s.mesh.position.y -= crack * crack * 0.26;
      s.mesh.rotation.set(crack * 16 + s.size * 900, crack * 12, 0);
    });
    const gather = fxRamp(p, 0.3, 0.5);
    motes.forEach((m, i) => {
      const on = gather > 0 && gather < 1;
      m.visible = on;
      if (!on) return;
      const k = (gather * 1.7 + i / motes.length) % 1;
      const a = i * 2.4;
      const r = 0.2 * (1 - k) ** 1.3;
      m.position.set(shell.position.x + Math.cos(a) * r, shell.position.y + Math.sin(a * 1.3) * r, shell.position.z + Math.sin(a) * r * 0.7);
      m.scale.setScalar(0.012 + k * 0.016);
      m.material.opacity = Math.min(1, k * 2.4);
    });
    _chamber.set(...BOMB_RELOAD.chamber).applyEuler(barrel.rotation).add(barrel.position);
    const seated = fxRamp(p, 0.56, 0.6) * (1 - fxRamp(p, 0.68, 0.76));
    const snap = fxRamp(p, 0.79, 0.84) * (1 - fxRamp(p, 0.84, 1));
    reloadGlow = Math.max(gather > 0 && gather < 1 ? 0.5 : 0, seated * 1.1, snap * 1.6);
    if (p >= 0.79 && waveT >= 1 && glow < 0.2) burst();
    flash(snap);
  };
  const model = {
    sight: bombSight(), group: g, muzzleZ: -0.46, muzzleY: 0.02, flashScale: 1.2, flashColor: 0xbff4ff, recoilKick: 1.4,
    animate(dt) {
      parts.spin(dt);
      time += dt;
      glow = Math.max(0, glow - dt * 1.5);
      heat.uCrystalTime.value = time;
      heat.uCrystalHeat.value = 0.06 + Math.sin(time * 1.6) * 0.04 + glow + reloadGlow;
      bore.rotation.y += dt * (1 + glow * 10);
      bore.scale.setScalar(1 + Math.sin(time * 3) * 0.08 + glow * 0.7);
      orbit.rotation.z += dt * (1.1 + glow * 9);
      orbit.position.z = -0.4 + Math.sin(time * 1.8) * 0.006;
      sparkle(dt);
      swingV += (-swing * 70 - swingV * 3.6) * dt;
      swing += swingV * dt;
      pendantChain.mesh.quaternion.copy(swingQ.setFromAxisAngle(pendantChain.axis, swing + Math.sin(time * 1.2) * 0.06));
      if (wake >= 1) crown.forEach((shard, i) => shard.scale.setScalar(1 + glow * 0.25 * (i % 2 ? 1 : 0.6)));
      for (const chip of chips) {
        if (chip.life <= 0) continue;
        chip.life -= dt;
        chip.mesh.visible = chip.life > 0;
        chip.mesh.position.addScaledVector(chip.vel, dt);
        chip.mesh.rotation.x += chip.spin * dt;
        chip.mesh.rotation.z += chip.spin * 0.7 * dt;
      }
      wave.visible = waveT < 1;
      if (waveT < 1) {
        waveT = Math.min(1, waveT + dt / 0.22);
        wave.position.set(0, 0.02, -0.5 - waveT * 0.12);
        wave.scale.setScalar(0.05 + (1 - (1 - waveT) ** 2) * 0.16);
        wave.material.opacity = (1 - waveT) * 0.9;
      }
      // 꺼낼 때(레전드) — 포신이 꺾여 열리고 약실이 도는 동안 왕관이 차례로 자라고, "탁" 닫히는 순간 빛이 터진다.
      if (wake >= 1) return;
      wake = Math.min(1, wake + dt / WAKE);
      barrel.rotation.x = -0.5 * smoothRamp(wake, 0, 0.26) * (1 - fxRamp(wake, 0.6, 0.68));
      crown.forEach((shard, i) => {
        const from = 0.2 + (i / crown.length) * 0.36;
        shard.scale.setScalar(Math.max(0.001, fxBack(fxRamp(wake, from, from + 0.22))));
      });
      heat.uCrystalHeat.value += Math.sin(wake * Math.PI) * 0.8;
      flash(fxRamp(wake, 0.66, 0.72) * (1 - fxRamp(wake, 0.72, 1)));
      if (!bloomed && wake >= 0.67) {
        bloomed = true;
        burst();
      }
      if (wake >= 1) {
        settle();
        flash(0);
      }
    },
    onDraw() {
      wake = 0;
      bloomed = false;
      parts.turnDrum(1); // 약실이 한 바퀴 돈다
      for (const shard of crown) shard.scale.setScalar(0.001);
    },
    reload: { ...bombReloadSpec(parts), charge, endCharge() { parts.refill(); quiet(); }, events: [[0.04, "breakOpen"], [0.18, "crystalShatter"], [0.32, "crystalGather"], [0.55, "crystalSeat"], [0.58, "crystalGrow"], [0.79, "breakClose"], [0.8, "crystalHum"]] },
  };
  addShotStreaks(model, { material: CRYSTAL_BOLT, length: 0.6, radius: 0.016, life: 0.12, flashColor: 0xbff4ff }, [
    { group: g, muzzle: new THREE.Vector3(0, 0.02, -0.46) },
  ]);
  const shot = model.onRelease;
  model.onRelease = () => {
    shot();
    parts.fire();
    burst();
  };
  const resetStreaks = model.reset;
  model.reset = () => {
    resetStreaks();
    parts.refill();
    settle();
    quiet();
    waveT = 1;
    wave.visible = false;
    for (const chip of chips) {
      chip.life = 0;
      chip.mesh.visible = false;
    }
  };
  return model;
}

function makeMinigun() {
  const g = new THREE.Group();

  g.add(cyl(0.05, 0.05, 0.14, BLUED, { y: 0.02, z: -0.28, seg: 18 })); // 총열 허브
  g.add(cyl(0.028, 0.028, 0.16, STEEL, { y: 0.02, z: -0.28, seg: 16 })); // 회전축

  // 여섯 총열을 허브 둘레에 원형으로 둘러 개틀링 실루엣을 만든다.
  const barrelCount = 6;
  const barrelRadius = 0.045;
  for (let i = 0; i < barrelCount; i++) {
    const angle = (i / barrelCount) * Math.PI * 2;
    const bx = Math.cos(angle) * barrelRadius;
    const by = 0.02 + Math.sin(angle) * barrelRadius;
    g.add(cyl(0.013, 0.013, 0.42, METAL, { x: bx, y: by, z: -0.48, seg: 14 }));
    g.add(cyl(0.008, 0.008, 0.424, DARK, { x: bx, y: by, z: -0.48, seg: 12 })); // 총구 구멍
    g.add(cyl(0.016, 0.016, 0.03, BLUED, { x: bx, y: by, z: -0.675, seg: 14 })); // 총구 보강
  }
  for (const rz of [-0.4, -0.56]) {
    g.add(ring(0.058, 0.008, BLUED, { y: 0.02, z: rz, seg: 22 })); // 총열 묶음 슈라우드 고리
  }

  g.add(roundedBox(0.125, 0.13, 0.22, 0.03, DARK, 0, -0.01, -0.05)); // 몸통
  g.add(cyl(0.045, 0.045, 0.1, METAL, { x: 0.075, y: 0.02, z: -0.05, axis: "x", seg: 18 })); // 구동 모터
  g.add(ring(0.046, 0.006, BLUED, { x: 0.125, y: 0.02, z: -0.05, axis: "x", seg: 18 }));
  g.add(box(0.13, 0.02, 0.12, BLUED, 0, 0.062, -0.05)); // 몸통 위 손잡이 받침
  g.add(roundedBox(0.03, 0.04, 0.14, 0.012, POLY, 0, 0.095, -0.05)); // 운반 손잡이

  // 탄약통 — 원점이 통 한가운데라 재장전 때 제자리에서 기울며 떨어져 나간다.
  const ammoBox = new THREE.Group();
  ammoBox.position.set(-0.11, -0.09, 0.03);
  ammoBox.add(roundedBox(0.13, 0.11, 0.1, 0.018, MAG_COL));
  ammoBox.add(box(0.134, 0.014, 0.104, BLUED, 0, 0.06, 0)); // 뚜껑
  ammoBox.add(box(0.05, 0.012, 0.05, BLUED, 0, 0.065, 0)); // 걸쇠
  g.add(ammoBox); // 옆에 붙은 탄약통

  // 탄약통에서 몸통으로 올라가는 황동 탄띠 — 재장전 때 끝에서부터 걷히고, 처음부터 한 칸씩 물린다.
  const beltLinks = [];
  for (let i = 0; i < 6; i++) {
    const t = i / 5;
    const link = box(0.022, 0.016, 0.01, BRASS, -0.105 + t * 0.055, -0.03 + t * 0.045, 0.03);
    link.rotation.z = -0.6;
    g.add(link);
    beltLinks.push(link);
  }

  g.add(triggerGroup(BLUED, 0, -0.08, 0.06));
  g.add(pistolGrip(DARK, 0, -0.15, 0.09, { tilt: 0.25 }));
  for (let i = 0; i < 4; i++) {
    g.add(ring(0.046, 0.005, METAL, { x: 0.05 + i * 0.016, y: 0.02, z: -0.05, axis: "x", seg: 20 })); // 모터 냉각 핀
  }
  {
    // 탄약통에서 모터로 이어지는 전원 케이블 — 기계장치라는 느낌을 준다.
    const cable = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.1, -0.04, 0.07),
      new THREE.Vector3(-0.02, 0.0, 0.12),
      new THREE.Vector3(0.07, 0.02, 0.06),
      new THREE.Vector3(0.09, 0.02, -0.02),
    ]);
    g.add(new THREE.Mesh(new THREE.TubeGeometry(cable, 20, 0.007, 12, false), RUBBER));
  }

  g.add(makeHand(0, -0.1, 0.1, 0.28)); // 방아쇠 손
  const support = makeHand(0.12, -0.06, -0.1, 0.1); // 무거운 총열을 받친 손 — 재장전 때 탄약통을 바꾼다
  g.add(support);
  return {
    group: g, muzzleZ: -0.68,
    reload: {
      style: "box", box: ammoBox, support, links: beltLinks, holdOffset: [-0.09, -0.004, 0.002], holdRot: [0.1, 0, -1.45],
      feed: [-0.09, -0.01, 0.03], feedRot: [0.3, 0, -0.9],
    },
  };
}

// 미니건의 "슬라임 머신" 스킨 — 회전 포신 자리에 슬라임이 차오른 투명관 여섯 개, 탄약통 자리에 슬라임 통, 탄띠
// 자리에 관을 타고 올라가는 슬라임 방울이 있다. 재장전은 미니건처럼 통을 갈아 끼우고 방울이 한 칸씩 올라온다.
function makeSlimeMachine() {
  const g = new THREE.Group();
  const y = 0.02;
  g.add(cyl(0.05, 0.05, 0.14, SLIME_METAL, { y, z: -0.28, seg: 18 }));
  const count = 6;
  const radius = 0.045;
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    const x = Math.cos(a) * radius;
    const by = y + Math.sin(a) * radius;
    g.add(cyl(0.0085, 0.0085, 0.41, SLIME_SOLID, { x, y: by, z: -0.48, seg: 10 })); // 관 속 슬라임
    g.add(cyl(0.0135, 0.0135, 0.42, SLIME_GLASS, { x, y: by, z: -0.48, seg: 14 }));
    g.add(cyl(0.017, 0.015, 0.034, SLIME_METAL, { x, y: by, z: -0.675, seg: 14 }));
  }
  for (const rz of [-0.4, -0.56]) g.add(ring(0.058, 0.008, SLIME_METAL, { y, z: rz, seg: 22 }));
  // 총구 끝에서 흘러내리는 슬라임.
  const drips = [];
  for (let i = 0; i < 3; i++) {
    const drip = new THREE.Mesh(new THREE.SphereGeometry(0.012, 12, 10), SLIME_SOLID);
    drip.position.set(-0.03 + i * 0.03, y - 0.05, -0.68 + i * 0.012);
    drip.scale.y = 1.8;
    g.add(drip);
    drips.push({ mesh: drip, t: i / 3 });
  }

  g.add(roundedBox(0.125, 0.13, 0.22, 0.03, SLIME_METAL, 0, -0.01, -0.05)); // 몸통
  g.add(roundedBox(0.03, 0.04, 0.14, 0.012, SMOKE_DARK, 0, 0.095, -0.05)); // 운반 손잡이
  g.add(box(0.13, 0.02, 0.12, SMOKE_DARK, 0, 0.062, -0.05));
  g.add(cyl(0.045, 0.045, 0.1, SLIME_METAL, { x: 0.075, y, z: -0.05, axis: "x", seg: 18 })); // 펌프
  const dial = cyl(0.03, 0.03, 0.006, CASE_WHITE, { x: 0.128, y, z: -0.05, axis: "x", seg: 18 });
  g.add(dial);

  // 슬라임 통 — 재장전 때 갈아 끼운다.
  const ammoBox = new THREE.Group();
  ammoBox.position.set(-0.11, -0.09, 0.03);
  ammoBox.add(roundedBox(0.13, 0.11, 0.1, 0.018, SLIME_GLASS));
  ammoBox.add(roundedBox(0.112, 0.088, 0.084, 0.014, SLIME_GOO, 0, -0.005, 0));
  ammoBox.add(box(0.134, 0.014, 0.104, SLIME_METAL, 0, 0.06, 0));
  ammoBox.add(box(0.05, 0.012, 0.05, SMOKE_DARK, 0, 0.065, 0));
  g.add(ammoBox);

  // 통에서 몸통으로 올라가는 슬라임 방울.
  const beltLinks = [];
  for (let i = 0; i < 6; i++) {
    const t = i / 5;
    const link = new THREE.Mesh(new THREE.SphereGeometry(0.012, 10, 8), SLIME_SOLID);
    link.position.set(-0.105 + t * 0.055, -0.03 + t * 0.045, 0.03);
    g.add(link);
    beltLinks.push(link);
  }
  g.add(triggerGroup(BLUED, 0, -0.08, 0.06));
  g.add(pistolGrip(SMOKE_DARK, 0, -0.15, 0.09, { tilt: 0.25 }));
  g.add(makeHand(0, -0.1, 0.1, 0.28));
  const support = makeHand(0.12, -0.06, -0.1, 0.1);
  g.add(support);
  const model = {
    group: g, muzzleZ: -0.68,
    animate(dt) {
      for (const d of drips) {
        d.t = (d.t + dt * 0.5) % 1;
        d.mesh.position.y = y - 0.05 - d.t * d.t * 0.12;
        d.mesh.scale.setScalar(1 - d.t * 0.5);
        d.mesh.scale.y = 1.8;
      }
    },
    reload: {
      style: "box", box: ammoBox, support, links: beltLinks, holdOffset: [-0.09, -0.004, 0.002], holdRot: [0.1, 0, -1.45],
      feed: [-0.09, -0.01, 0.03], feedRot: [0.3, 0, -0.9],
    },
  };
  return addShotStreaks(model, { material: SLIME_JET, length: 0.8, radius: 0.016, life: 0.11, flashColor: 0x8dff3e }, [
    { group: g, muzzle: { y, z: -0.68 } },
  ]);
}

// 산탄총의 "버블건 대포" 스킨 — 재장전(비눗물 캡슐을 한 발씩 밀어 넣는다)·펌프·쥐는 자리는 산탄총 그대로다. 앞이
// 활짝 벌어진 대포 포구 + 위에 얹은 비눗물 통. 쏘면 판정은 산탄총이고, 보이는 것은 비눗방울이다(main.js).
function makeBubbleCannon() {
  const g = new THREE.Group();
  const y = 0.03;
  g.add(lathe([
    [0.03, -0.555], [0.078, -0.555, true], [0.084, -0.548], [0.08, -0.538, true], [0.06, -0.5], [0.046, -0.44], [0.04, -0.34],
    [0.04, -0.09],
  ], BUBBLE_PURPLE, { y, seg: 28 }));
  g.add(lathe([[0.078, -0.553], [0.05, -0.5], [0.03, -0.45], [0, -0.43]], SMOKE_DARK, { y, seg: 28 })); // 포구 속
  g.add(ring(0.082, 0.0055, BUBBLE_AQUA, { y, z: -0.552, seg: 32 })); // 포구 고리
  for (const rz of [-0.42, -0.34, -0.26]) g.add(ring(0.0425, 0.0045, BUBBLE_PINK, { y, z: rz, seg: 22 }));
  g.add(cyl(0.021, 0.021, 0.3, BUBBLE_AQUA, { y: -0.025, z: -0.26, seg: 14 })); // 총열 밑 튜브

  // 비눗물 통 — 대포 위에 얹혀 있고 방울이 안에서 떠오른다.
  g.add(cyl(0.036, 0.036, 0.19, BUBBLE_SOAP, { y: 0.102, z: -0.22, seg: 18 }));
  g.add(cyl(0.039, 0.039, 0.014, BUBBLE_PINK, { y: 0.102, z: -0.32, seg: 18 }));
  g.add(cyl(0.039, 0.039, 0.014, BUBBLE_PINK, { y: 0.102, z: -0.12, seg: 18 }));
  g.add(box(0.03, 0.03, 0.04, BUBBLE_AQUA, 0, 0.066, -0.14));
  const bubbles = [];
  for (let i = 0; i < 5; i++) {
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.0075, 10, 8), CASE_WHITE);
    b.position.set(-0.012 + i * 0.006, 0.09, -0.3 + i * 0.036);
    g.add(b);
    bubbles.push({ mesh: b, t: i / 5 });
  }

  const pump = new THREE.Group();
  pump.add(roundedBox(0.07, 0.066, 0.14, 0.024, BUBBLE_AQUA, 0, -0.025, -0.22));
  for (let i = 0; i < 4; i++) pump.add(box(0.074, 0.008, 0.014, BUBBLE_PINK, 0, -0.025, -0.27 + i * 0.033));
  g.add(pump);

  g.add(roundedBox(0.09, 0.1, 0.2, 0.03, BUBBLE_PURPLE, 0, 0, -0.03)); // 리시버
  g.add(box(0.016, 0.03, 0.08, BUBBLE_PINK, 0.046, 0.01, -0.03));
  g.add(triggerGroup(BUBBLE_PINK, 0, -0.05, 0.04));
  g.add(pistolGrip(BUBBLE_AQUA, 0, -0.12, 0.1, { w: 0.058, h: 0.15, d: 0.08, tilt: 0.3, grooves: 0 }));
  g.add(roundedBox(0.07, 0.09, 0.22, 0.03, BUBBLE_PURPLE, 0, -0.02, 0.21)); // 개머리판
  g.add(box(0.074, 0.094, 0.014, BUBBLE_PINK, 0, -0.02, 0.328));

  g.add(makeHand(0, -0.1, 0.1, 0.3));
  const support = makeHand(0, -0.07, -0.22, 0.05);
  g.add(support);
  // 재장전 소품 — 손에 들려 장전구로 들어가는 비눗물 캡슐.
  const shell = new THREE.Group();
  shell.add(cyl(0.012, 0.012, 0.055, BUBBLE_SOAP, { seg: 14 }));
  shell.add(cyl(0.013, 0.013, 0.016, BUBBLE_PINK, { z: 0.026, seg: 14 }));
  reloadProp(shell);
  g.add(shell);
  return {
    group: g, muzzleZ: -0.55, pump, flashColor: 0xb8f4ff,
    animate(dt) {
      for (const b of bubbles) {
        b.t = (b.t + dt * 0.45) % 1;
        b.mesh.position.y = 0.074 + b.t * 0.054;
      }
    },
    reload: { style: "shells", support, pump, shell, port: [0, -0.05, -0.06], shellInHand: [0, -0.044, 0.036], holdRot: [0.85, 0, 0.15] },
  };
}

// 산탄총(현질 전용 무기, 사용자 확정 — 현금 7,500원으로만 산다) — 펌프액션 실루엣: 두꺼운
// 총열 아래 원통형 튜브 탄창, 목재 펌프 손잡이와 목재 개머리판으로 다른 1번 슬롯 총들과
// 뚜렷이 구분한다. 근접할수록 세지는 무기라는 컨셉에 맞게 다른 총보다 짧고 뭉툭하게 잡는다.
// 방열 슈라우드와 홈이 난 펌프, 측면 장전구, 구슬 가늠쇠, 예비 산탄까지 넣었다.
// 활(사용자 요청 — "활도 넣어줘"). 1인칭 모델이 총과 근본적으로 다르다: **시위를 당기는
// 동작**이 보여야 하므로, 활대(정적)와 시위·화살(당길 때 뒤로 움직임)을 따로 들고 있다가
// update()에서 충전 비율만큼 뒤로 끌어당긴다(아래 setChargeAmount).
//
// 활대는 상하로 휘는 곡선이라 박스/실린더로는 모양이 안 난다 — CatmullRomCurve3 +
// TubeGeometry로 만든다(워혼의 굽은 뿔피리와 같은 수법).
// 활의 겉모습 — 기본 나무 활과 스킨이 재질만 갈아 끼운다. decorate는 활대가 다 지어진 뒤 불려
// 장식을 달고, 충전(charge)·매 프레임(animate) 훅을 돌려줄 수 있다.
function woodBowLook() {
  return {
    limb: WOOD_RICH, grip: WOOD_RICH_DARK, band: DARK, rest: STEEL, string: STEEL,
    shaft: WOOD_DARK, tip: STEEL, fletch: CROSS_RED,
  };
}

const _stringAxis = new THREE.Vector3(0, 1, 0);
const _stringDir = new THREE.Vector3();
function makeBow(look = woodBowLook()) {
  const g = new THREE.Group();

  // 활대 — 가운데(그립)에서 위아래로 뻗어 바깥으로 휘는 곡선 두 개(상/하 림).
  const limbPoints = (sign) => [
    new THREE.Vector3(0, 0.02 * sign, 0),
    new THREE.Vector3(0.01, 0.16 * sign, -0.02),
    new THREE.Vector3(0.016, 0.3 * sign, -0.06),
    new THREE.Vector3(0.01, 0.4 * sign, -0.12), // 끝은 안쪽으로 다시 휜다(리커브)
  ];
  const tips = [];
  const curves = [];
  for (const sign of [1, -1]) {
    const curve = new THREE.CatmullRomCurve3(limbPoints(sign));
    if (!look.ownFrame) { // ownFrame이면 활대·손잡이를 스킨이 decorate에서 직접 그린다(픽셀 활)
      const limb = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.013, 10, false), look.limb);
      limb.castShadow = false;
      g.add(limb);
    }
    tips.push(curve.getPoint(1));
    curves.push({ curve, sign });
  }

  // 그립 — 손이 쥐는 가운데 부분. 가죽을 감은 느낌으로 어두운 띠를 두 줄 얹는다.
  if (!look.ownFrame) {
    g.add(roundedBox(0.034, 0.12, 0.036, 0.012, look.grip, 0, 0, 0));
    g.add(box(0.038, 0.016, 0.04, look.band, 0, 0.035, 0));
    g.add(box(0.038, 0.016, 0.04, look.band, 0, -0.035, 0));
  }
  // 화살받이(애로우 레스트) — 화살이 얹히는 작은 선반.
  g.add(box(0.03, 0.006, 0.016, look.rest, 0.022, 0.012, -0.004));

  // 시위와 화살 — 이 두 개만 당길 때 뒤로 움직인다. 한 그룹에 담아 함께 끌어당긴다.
  const draw = new THREE.Group();
  draw.name = "bowDraw"; // 시위·화살·당긴 손이 함께 뒤로 끌리는 그룹
  // 시위는 위 끝 → 손가락 → 아래 끝으로 꺾이는 두 선분이라, 당기면 V자가 깊어진다.
  const stringTop = cyl(0.0016, 0.0016, 1, look.string, { seg: 6 });
  const stringBottom = cyl(0.0016, 0.0016, 1, look.string, { seg: 6 });
  draw.add(stringTop, stringBottom);
  // 화살 — 샤프트 + 촉 + 깃.
  const arrow = new THREE.Group();
  arrow.name = "bowArrow"; // 쏘면 앞으로 날아가고, 재장전하면 새로 끼워지는 화살
  arrow.add(cyl(0.004, 0.004, 0.62, look.shaft, { z: -0.31, seg: 8 }));
  arrow.add(cyl(0, 0.009, 0.05, look.tip, { z: -0.645, seg: 10 })); // 촉
  for (let i = 0; i < 3; i++) {
    const fin = box(0.001, 0.022, 0.05, look.fletch, 0, 0, -0.015);
    fin.rotation.z = (i / 3) * Math.PI * 2;
    arrow.add(fin);
  }
  draw.add(arrow);
  g.add(draw);
  const deco = look.decorate?.(g, curves, arrow);

  g.add(makeHand(0.04, -0.02, 0.0, 0.1)); // 활대를 쥔 손
  const drawHand = makeHand(-0.02, 0, 0.06, -0.2); // 시위를 당기는 손 — 시위와 함께 움직인다
  draw.add(drawHand);

  // 충전 비율(0~1)을 받아 시위·화살·당기는 손을 뒤로 끌어당긴다. 화살촉이 활대를 지나
  // 뒤로 빠지지 않을 만큼만(0.26) 당긴다.
  const maxDraw = 0.26;
  let releaseTimer = 0; // 0보다 크면 "방금 쏴서 화살이 날아가는 중"이다
  let nockTimer = 0; // 0보다 크면 "새 화살을 끼우는 중"(재장전)
  let releasePull = 0; // 쏘는 순간 당겨져 있던 깊이 — 시위가 그 자리에서 튕겨 돌아온다
  // 지금 시위에 화살이 걸려 있나. 쏘고 나면 **비어 있어야** 하고, 재장전으로 끼울 때
  // 다시 참이 된다(활은 한 발씩 재어 쏘므로 쏘면 반드시 재장전이 따라온다).
  // 이 플래그가 없으면 발사 모션이 끝난 직후 setChargeAmount가 화살을 그 자리에
  // 되살려서, 쏜 순간 새 화살이 공중에서 생겨난 것처럼 보인다(테스트로 잡았다).
  let hasArrow = true;

  // 시위를 양 끝과 손가락 사이에 이어 준다. 시위는 당기는 묶음(draw) 안에 있어 손가락이 그 원점이고, 활대 끝은
  // 그만큼 앞에 있는 셈이다 — 당길수록 V자가 깊어진다.
  function restring() {
    for (const [mesh, tip] of [[stringTop, tips[0]], [stringBottom, tips[1]]]) {
      _stringDir.copy(tip);
      _stringDir.z -= draw.position.z;
      mesh.position.copy(_stringDir).multiplyScalar(0.5);
      // 원기둥은 세로축(y)으로 서 있다. lookAt은 월드 좌표를 받고 앞축(z)을 맞추므로 쓰지 않는다.
      mesh.scale.set(1, _stringDir.length(), 1);
      mesh.quaternion.setFromUnitVectors(_stringAxis, _stringDir.normalize());
    }
  }

  function setChargeAmount(ratio) {
    deco?.charge?.(ratio);
    // 쏘는 중·끼우는 중에는 충전 값이 아니라 그 모션이 화살을 쥔다(아래 animate).
    if (releaseTimer > 0 || nockTimer > 0) return;
    // 화살이 없으면(쏜 뒤 재장전 전) 당겨지지도 않는다 — 빈 시위만 제자리에 있다.
    if (!hasArrow) {
      draw.position.z = 0;
      arrow.visible = false;
      drawHand.visible = true;
      restring();
      return;
    }
    const pull = maxDraw * Math.max(0, Math.min(1, ratio));
    draw.position.z = pull;
    arrow.visible = true;
    arrow.position.set(0, 0, 0);
    drawHand.visible = true;
    restring();
  }

  // 활을 놓는 순간(사용자 요청 — "활 놓을때 실제로 그 화살이 나가는 모션"). 당겨져 있던
  // 깊이를 기억해 두고, 그 자리에서 화살을 앞으로 날려 보낸다.
  function onRelease() {
    releasePull = draw.position.z;
    releaseTimer = RELEASE_TIME;
    nockTimer = 0;
    deco?.release?.();
  }

  // 재장전(사용자 요청 — "재장전 할때는 다시 끼우는것도"). 화살을 뒤에서 가져와 시위에
  // 끼우는 동작이라, 날아간 화살이 사라진 상태에서 새 화살이 들어온다.
  function onReloadStart() {
    nockTimer = NOCK_TIME;
    releaseTimer = 0;
    deco?.nock?.(); // 레전드 스킨의 전용 연출
  }

  // 무기를 다시 꺼내 들 때 — 쏘다 만 모션이나 빈 시위 상태로 시작하지 않게 되돌린다
  // (setWeapon이 부른다).
  function resetBow() {
    deco?.reset?.();
    releaseTimer = 0;
    nockTimer = 0;
    hasArrow = true;
    draw.position.z = 0;
    arrow.position.set(0, 0, 0);
    arrow.visible = true;
    drawHand.visible = true;
    restring();
  }

  const RELEASE_TIME = 0.22; // 화살이 화면을 벗어나기까지
  const NOCK_TIME = 0.5; // 새 화살을 끼우기까지(실제 재장전 0.7초 안에 끝난다)

  // 매 프레임 — 쏘는 중/끼우는 중일 때만 화살·시위·손을 직접 움직인다.
  function animate(dt) {
    deco?.animate?.(dt);
    if (releaseTimer > 0) {
      releaseTimer = Math.max(0, releaseTimer - dt);
      const p = 1 - releaseTimer / RELEASE_TIME; // 0 → 1
      // 화살은 앞으로 **가속하며** 날아간다(처음이 느리고 뒤가 빠른 p²) — 등속으로 빼면
      // 미끄러지듯 보이고 "튕겨 나갔다"는 느낌이 안 난다.
      arrow.visible = p < 0.9; // 끝에서 사라진다(화면 밖으로 나간 셈)
      arrow.position.z = -p * p * 3.2;
      // 시위는 쏜 자리에서 **앞으로 튕겼다가 떨리며** 제자리로 돌아온다(감쇠 진동).
      const snap = Math.cos(p * Math.PI * 3.2) * Math.exp(-p * 4.5);
      draw.position.z = releasePull * snap * 0.55;
      // 당긴 손은 시위를 놓았으니 제자리로 돌아간다.
      drawHand.visible = true;
      restring();
      if (releaseTimer === 0) {
        draw.position.z = 0;
        arrow.visible = false;
        hasArrow = false; // 다음 화살은 재장전에서 끼운다(setChargeAmount가 이걸 본다)
        restring();
      }
      return;
    }

    if (nockTimer > 0) {
      nockTimer = Math.max(0, nockTimer - dt);
      const p = 1 - nockTimer / NOCK_TIME; // 0 → 1
      // 새 화살이 **뒤에서 앞으로 밀려 들어와** 시위에 걸린다. 절반쯤에서 모습을 드러내
      // "집어서 끼운다"처럼 보이게 한다.
      arrow.visible = p > 0.35;
      arrow.position.z = (1 - Math.min(1, (p - 0.35) / 0.65)) * 0.5;
      draw.position.z = 0;
      drawHand.visible = true;
      restring();
      if (nockTimer === 0) {
        arrow.position.set(0, 0, 0);
        arrow.visible = true;
        hasArrow = true; // 끼웠다 — 이제 다시 당길 수 있다
      }
      return;
    }
  }

  setChargeAmount(0);

  // muzzleZ를 null로 둬서 총구 화염이 안 뜨게 한다 — 활은 불이 나지 않는다.
  // 핀 사이트 — 활대 위쪽에 단다.
  const sight = bowSight({ x: 0.03, y: 0.1, z: -0.02 });
  g.add(sight.group);

  return {
    sight: sight.eye, group: g, muzzleZ: null, setChargeAmount, onRelease, onReloadStart, animate, reset: resetBow,
    onDraw: () => deco?.draw?.() };
}

// 깃털 한 장의 무늬 — 가운데 깃대 + 비스듬한 깃가지.
function featherTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#fdfbf3";
  ctx.fillRect(0, 0, 128, 256);
  ctx.strokeStyle = "rgba(150,140,120,0.28)";
  ctx.lineWidth = 1;
  for (let y = -40; y < 256; y += 9) {
    ctx.beginPath();
    ctx.moveTo(64, y + 26);
    ctx.lineTo(0, y);
    ctx.moveTo(64, y + 26);
    ctx.lineTo(128, y);
    ctx.stroke();
  }
  ctx.strokeStyle = "#d9b860";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(64, 256);
  ctx.lineTo(64, 0);
  ctx.stroke();
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// 길이 1, 밑동이 원점이고 +Y로 뻗는 깃털 판.
function featherGeometry() {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.bezierCurveTo(0.2, 0.16, 0.22, 0.7, 0.04, 1);
  shape.bezierCurveTo(-0.14, 0.8, -0.18, 0.2, 0, 0);
  const geo = new THREE.ShapeGeometry(shape, 10);
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) + 0.5);
  return geo;
}

// 천사의 보우 — 금 활대 위아래가 앞으로 펼친 날개가 된다. 깃털은 활대에서 **앞쪽(−Z)** 으로 뻗고 왼쪽으로
// 살짝 눕는다: 사수 눈에는 옆면이 비스듬히 보이고, 왼쪽으로 눕혀서 오른쪽의 핀 조준선을 가리지 않는다
// (날개가 시야를 막으면 스킨이 스탯처럼 작용한다). 머리 위엔 빛 고리, 쥠쇠엔 빛나는 보석, 시위를 당길수록
// 화살촉이 밝아진다.
// 깃털을 찍는 함수를 돌려준다 — 천사 스킨들이 함께 쓴다. face는 깃털 면이 바라보는 쪽의 어림값이다.
function featherStamp() {
  const feather = featherTexture();
  const featherMat = new THREE.MeshStandardMaterial({ // 뒷면까지 희게 보이도록 스스로도 조금 빛난다
    map: feather, emissiveMap: feather, emissive: 0xffffff, emissiveIntensity: 0.45, roughness: 0.62, side: THREE.DoubleSide,
  });
  const featherGeo = featherGeometry();
  return (g, base, dir, length, width, face = new THREE.Vector3(1, 0.1, 0)) => {
    const y = dir.clone().normalize();
    const z = face.clone().normalize();
    const x = new THREE.Vector3().crossVectors(y, z).normalize();
    z.crossVectors(x, y);
    const mesh = new THREE.Mesh(featherGeo, featherMat);
    mesh.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
    mesh.position.copy(base);
    mesh.scale.set(width, length, 1);
    g.add(mesh);
    return mesh;
  };
}

function angelBowLook() {
  const addFeather = featherStamp();
  return {
    limb: ANGEL_GOLD, grip: ANGEL_WHITE, band: ANGEL_GOLD, rest: ANGEL_GOLD, string: ANGEL_GOLD,
    shaft: ANGEL_WHITE, tip: ANGEL_GOLD, fletch: ANGEL_WHITE,
    decorate(g, curves, arrow) {
      const wings = [];
      for (const { curve, sign } of curves) {
        const wing = new THREE.Group(); // 재장전 때 날개가 함께 한 번 펄럭인다
        g.add(wing);
        wings.push({ wing, sign });
        const rows = [
          { count: 10, from: 0.14, to: 1, length: 0.1, grow: 0.17, lean: 1 }, // 긴 날개깃
          { count: 8, from: 0.12, to: 0.86, length: 0.06, grow: 0.07, lean: 0.7 }, // 덮깃 — 앞줄 밑동을 덮는다
        ];
        for (const row of rows) {
          for (let i = 0; i < row.count; i++) {
            const k = i / (row.count - 1);
            const t = row.from + (row.to - row.from) * k;
            const base = curve.getPoint(t);
            const dir = new THREE.Vector3(-0.1, sign * (0.28 + k * 1.1 * row.lean), -1 + k * 0.45);
            const length = row.length + row.grow * Math.sin(Math.pow(k, 0.8) * Math.PI * 0.82);
            addFeather(wing, base, dir, length, length * 1.15);
          }
        }
      }
      const halo = ring(0.062, 0.0036, ANGEL_GLOW, { axis: "y", x: 0.008, y: 0.47, z: -0.13, seg: 40 });
      const haloGold = ring(0.062, 0.0018, ANGEL_GOLD, { axis: "y", x: 0.008, y: 0.47, z: -0.13, seg: 40 });
      g.add(halo, haloGold);
      g.add(cyl(0.012, 0.012, 0.004, ANGEL_GLOW, { x: 0, y: 0, z: 0.019, seg: 16 })); // 쥠쇠의 보석
      g.add(ring(0.0135, 0.0022, ANGEL_GOLD, { x: 0, y: 0, z: 0.019, seg: 18 }));
      const tipGlow = new THREE.Sprite(new THREE.SpriteMaterial({
        map: softPuffTexture(), color: 0xffdf8a, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      }));
      tipGlow.position.z = -0.66;
      tipGlow.scale.setScalar(0.001);
      tipGlow.userData.reloadProp = true; // 상점 미리보기에서는 뗀다
      arrow.add(tipGlow);

      // 재장전(레전드) — 하늘에서 빛기둥이 내려와 화살이 빛으로 빚어지고, 날개가 한 번 펄럭이며 별빛이 흩어진다.
      const pillar = fxSprite(g, 0xfff2c0);
      const blessing = fxSprite(g, 0xffffff);
      const ringFx = fxRing(g, 0xffe08a, 0.9);
      const stars = Array.from({ length: 18 }, (_, i) => fxSprite(g, i % 3 ? 0xffe9a8 : 0xffffff));
      const RITE = 0.85; // 활의 재장전(0.55초)보다 조금 길게 남아 여운이 있다
      let rite = 1;
      const hide = () => {
        for (const fx of [pillar, blessing, ringFx, ...stars]) fx.visible = false;
        for (const { wing } of wings) {
          wing.rotation.x = 0;
          wing.scale.setScalar(1);
        }
      };
      // 꺼낼 때(레전드) — 접혀 있던 날개가 활짝 펼쳐지고, 후광이 위에서 내려앉으며 별빛이 터진다.
      const DRAW = 0.65;
      let unfold = 1;
      const drawFx = (dt) => {
        unfold = Math.min(1, unfold + dt / DRAW);
        if (unfold >= 1) {
          hide();
          return;
        }
        const open = Math.max(0.02, fxBack(fxRamp(unfold, 0.05, 0.62)));
        for (const { wing } of wings) wing.scale.setScalar(open);
        const drop = (1 - fxRamp(unfold, 0, 0.5)) ** 2 * 0.5;
        halo.position.y += drop;
        haloGold.position.y += drop;
        const flash = Math.sin(fxRamp(unfold, 0, 0.7) * Math.PI);
        blessing.visible = true;
        blessing.position.set(0, 0, -0.12);
        blessing.scale.setScalar(0.04 + flash * 0.42);
        blessing.material.opacity = flash;
        const out = fxRamp(unfold, 0.2, 1);
        ringFx.visible = out > 0;
        ringFx.position.set(0, 0, -0.14);
        ringFx.scale.setScalar(0.04 + out * 0.56);
        ringFx.material.opacity = (1 - out) * 0.8;
        stars.forEach((star, i) => {
          const a = (i / stars.length) * Math.PI * 2;
          const r = out * (0.16 + (i % 4) * 0.07);
          star.visible = out > 0;
          star.position.set(Math.cos(a) * r * 0.5, Math.sin(a) * r * 1.6, -0.14);
          star.scale.setScalar(0.01 + (1 - out) * 0.018);
          star.material.opacity = 1 - out;
        });
      };

      let bob = 0;
      return {
        charge(ratio) {
          tipGlow.scale.setScalar(0.001 + Math.max(0, Math.min(1, ratio)) * 0.11);
        },
        animate(dt) {
          bob += dt * 1.6;
          halo.position.y = haloGold.position.y = 0.47 + Math.sin(bob) * 0.008;
          if (unfold < 1) drawFx(dt);
          if (rite >= 1) return;
          rite = Math.min(1, rite + dt / RITE);
          if (rite >= 1) {
            hide();
            halo.scale.setScalar(1);
            haloGold.scale.setScalar(1);
            return;
          }
          const bell = Math.sin(rite * Math.PI);
          pillar.visible = true;
          pillar.position.set(0, 0.58 - (1 - fxRamp(rite, 0, 0.3)) * 0.5, -0.2);
          pillar.scale.set(0.3 * bell, 1.9, 1);
          pillar.material.opacity = bell * 0.85;
          // 끼워지는 순간의 섬광 — 활 재장전이 끝나는 쪽에서 가장 밝다.
          const flash = fxRamp(rite, 0.34, 0.5) * (1 - fxRamp(rite, 0.5, 0.82));
          blessing.visible = true;
          blessing.position.set(0, 0, -0.12);
          blessing.scale.setScalar(0.05 + flash * 0.56);
          blessing.material.opacity = flash;
          const spreadOut = fxRamp(rite, 0.46, 1);
          ringFx.visible = spreadOut > 0;
          ringFx.position.set(0, 0, -0.14);
          ringFx.scale.setScalar(0.04 + spreadOut * 0.5);
          ringFx.material.opacity = (1 - spreadOut) * 0.85;
          for (const { wing, sign } of wings) wing.rotation.x = sign * Math.sin(rite * Math.PI * 2) * (1 - rite) * 0.34;
          const swell = 1 + bell * 0.5;
          halo.scale.setScalar(swell);
          haloGold.scale.setScalar(swell);
          stars.forEach((star, i) => {
            const k = (rite * 1.6 + i / stars.length) % 1;
            star.visible = true;
            star.position.set(Math.sin(i * 2.4) * (0.05 + k * 0.1), -0.34 + k * 0.82, -0.14 + Math.cos(i * 1.7) * 0.08);
            star.scale.setScalar(0.008 + Math.sin(k * Math.PI) * 0.016);
            star.material.opacity = Math.sin(k * Math.PI) * bell;
          });
        },
        nock() { rite = 0; },
        draw() { unfold = 0; },
        reset() {
          rite = 1;
          unfold = 1;
          hide();
          halo.scale.setScalar(1);
          haloGold.scale.setScalar(1);
        },
      };
    },
  };
}

// 활의 "픽셀 활" 스킨 — 활대와 손잡이, 화살까지 도트로 찍었다(줄이 높이, 칸이 앞쪽 거리다). 당기면 시위와 손 자리는 활 그대로이고, 촉 둘레의 칸이 충전 단계만큼
// 켜진다. 놓으면 네모 칸들이 화살을 따라 한 칸씩 앞으로 튀어 나간다.
function pixelBowLook() {
  return {
    ownFrame: true, limb: PIXEL_BODY, grip: PIXEL_BODY, band: PIXEL_LIGHT, rest: PIXEL_METAL, string: PIXEL_LIGHT,
    shaft: PIXEL_METAL, tip: PIXEL_LIGHT, fletch: PIXEL_ACCENT,
    decorate(g, curves, arrow) {
      const size = 0.0125;
      g.add(pixelBlock(pixelBowArt(size), { size, width: 0.016 }));
      arrow.clear();
      arrow.add(pixelBlock(PIXEL_BOW_ARROW, { size: 0.0132, width: 0.0132, top: 2 * 0.0132 }));
      // 촉 둘레의 충전 칸.
      const stages = [0, 1, 2].map((i) => {
        const dot = box(0.012, 0.012, 0.012, new THREE.MeshBasicMaterial({ color: [PIXEL_COLORS.C, PIXEL_COLORS.Y, PIXEL_COLORS.A][i] }));
        dot.position.set(i === 1 ? 0 : (i - 1) * 0.03, i === 1 ? 0.03 : 0.012, -0.64);
        dot.visible = false;
        dot.userData.reloadProp = true;
        arrow.add(dot);
        return dot;
      });
      // 놓을 때 앞으로 튀는 칸.
      const shots = Array.from({ length: 12 }, (_, i) => {
        const dot = box(0.014, 0.014, 0.022, new THREE.MeshBasicMaterial({ color: [PIXEL_COLORS.C, PIXEL_COLORS.L, PIXEL_COLORS.A][i % 3] }));
        dot.visible = false;
        dot.userData.reloadProp = true;
        g.add(dot);
        return dot;
      });
      let flight = 1;
      let time = 0;
      return {
        charge(ratio) {
          stages.forEach((dot, i) => { dot.visible = ratio > (i + 1) * 0.3 && Math.floor(time * 8 + i) % 4 !== 0; });
        },
        release() { flight = 0; },
        animate(dt) {
          time += dt;
          flight = Math.min(1, flight + dt / 0.26);
          const head = Math.floor(flight * 20);
          shots.forEach((dot, i) => {
            dot.visible = flight < 1 && i <= head && i > head - 6;
            dot.position.set((i % 2 ? 1 : -1) * 0.012, ((i * 7) % 3 - 1) * 0.012, -0.5 - i * 0.2);
          });
        },
        reset() {
          flight = 1;
          for (const dot of [...stages, ...shots]) dot.visible = false;
        },
      };
    },
  };
}
function makePixelBow() {
  return makeBow(pixelBowLook());
}

function makeAngelBow() {
  return makeBow(angelBowLook());
}

// 활의 "악마 보우" 스킨 — 천사의 보우와 짝이다. 활대는 그을린 뼈이고 양쪽으로 박쥐 날개가 앞으로 펼쳐지며, 끝에 뿔이 돋고
// 쥠쇠에 붉은 눈의 해골이 박혀 있다. 시위는 달아올라 있고 당길수록 화살촉이 타오른다. 날개는 앞으로 뻗어 핀 조준을 가리지 않는다.
function batWing(g, curve, sign) {
  const fingers = [
    { t: 0.16, reach: 0.2 }, { t: 0.42, reach: 0.27 }, { t: 0.68, reach: 0.31 }, { t: 0.92, reach: 0.26 },
  ];
  const points = fingers.map(({ t, reach }, i) => {
    const k = i / (fingers.length - 1);
    const base = curve.getPoint(t);
    const dir = new THREE.Vector3(-0.1, sign * (0.3 + k * 1.1), -1 + k * 0.45).normalize();
    return { base, tip: base.clone().addScaledVector(dir, reach) };
  });
  const position = [];
  const tri = (a, b, c) => { for (const p of [a, b, c]) position.push(p.x, p.y, p.z); };
  for (let i = 0; i + 1 < points.length; i++) {
    const a = points[i];
    const b = points[i + 1];
    // 날개막 — 두 뼈 사이가 안쪽으로 패인다.
    const dip = a.tip.clone().lerp(b.tip, 0.5).lerp(a.base.clone().lerp(b.base, 0.5), 0.36);
    tri(a.base, a.tip, dip);
    tri(a.base, dip, b.base);
    tri(b.base, dip, b.tip);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  geo.computeVertexNormals();
  g.add(new THREE.Mesh(geo, DEMON_WING));
  for (const { base, tip } of points) {
    const mid = base.clone().lerp(tip, 0.55).add(new THREE.Vector3(0, 0, -0.012));
    g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([base, mid, tip]), 10, 0.0034, 6, false), DEMON_BONE));
    const claw = new THREE.Mesh(new THREE.SphereGeometry(0.0052, 8, 6), DEMON_BONE);
    claw.position.copy(tip);
    g.add(claw);
  }
}

function demonBowLook() {
  return {
    limb: DEMON_IRON, grip: DEMON_RED, band: DEMON_BONE, rest: DEMON_BONE, string: DEMON_GLOW,
    shaft: DEMON_IRON, tip: DEMON_GLOW, fletch: DEMON_RED,
    decorate(g, curves, arrow) {
      const wings = [];
      for (const { curve, sign } of curves) {
        const wing = new THREE.Group(); // 재장전 때 날개를 크게 친다
        g.add(wing);
        wings.push({ wing, sign });
        batWing(wing, curve, sign);
        const tip = curve.getPoint(1);
        g.add(demonHorn([
          tip, tip.clone().add(new THREE.Vector3(0.002, sign * 0.04, -0.03)),
          tip.clone().add(new THREE.Vector3(-0.006, sign * 0.1, -0.03)), tip.clone().add(new THREE.Vector3(-0.012, sign * 0.13, 0.012)),
        ], 0.012));
      }
      // 쥠쇠의 해골 — 앞쪽에서 보이고, 뒤로 작은 눈빛이 샌다.
      const dome = new THREE.Mesh(new THREE.SphereGeometry(0.023, 16, 12), DEMON_BONE);
      dome.position.set(-0.002, 0.0, -0.018);
      g.add(dome);
      const eyes = [];
      for (const side of [-1, 1]) {
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.0055, 10, 8), DEMON_GLOW);
        eye.position.set(-0.002 + side * 0.009, 0.004, 0.0035);
        g.add(eye);
        eyes.push(eye);
      }
      const tipFlame = new THREE.Sprite(new THREE.SpriteMaterial({
        map: softPuffTexture(), color: 0xff5a24, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      }));
      tipFlame.position.z = -0.66;
      tipFlame.scale.setScalar(0.001);
      tipFlame.userData.reloadProp = true;
      arrow.add(tipFlame);
      const embers = voidWisps(g, 7, (out, t, seed) => {
        const sign = seed % 2 < 1 ? 1 : -1;
        out.set(Math.sin(seed + t * 5) * 0.03, sign * (0.2 + (seed * 0.37) % 0.2) + t * 0.08, -0.08 - t * 0.05);
      }, 0xff6a2a);
      // 재장전(레전드) — 활 둘레로 지옥불이 치솟아 화살이 불 속에서 벼려지고, 날개를 크게 치며 해골의 눈이 타오른다.
      const flames = Array.from({ length: 22 }, () => fxSprite(g, 0xff7a2a));
      const forge = fxSprite(g, 0xffc04a);
      const ringFx = fxRing(g, 0xff6a2a, 0.82);
      const RITE = 0.85;
      let rite = 1;
      const hide = () => {
        for (const fx of [...flames, forge, ringFx]) fx.visible = false;
        for (const { wing } of wings) {
          wing.rotation.x = 0;
          wing.scale.setScalar(1);
        }
        for (const eye of eyes) eye.scale.setScalar(1);
      };
      const hot = new THREE.Color(0xffd27a);
      const cool = new THREE.Color(0xd8281a);
      // 꺼낼 때(레전드) — 불길 속에서 날개가 확 펴지며 한 번 치고, 해골의 눈에 불이 붙는다.
      const DRAW = 0.65;
      let unfold = 1;
      const drawFx = (dt) => {
        unfold = Math.min(1, unfold + dt / DRAW);
        if (unfold >= 1) {
          hide();
          return;
        }
        const open = Math.max(0.02, fxBack(fxRamp(unfold, 0, 0.5)));
        const fade = 1 - fxRamp(unfold, 0.4, 1);
        for (const { wing, sign } of wings) {
          wing.scale.setScalar(open);
          wing.rotation.x = sign * Math.sin(unfold * Math.PI * 3) * (1 - unfold) * 0.42;
        }
        flames.forEach((flame, i) => {
          const k = (unfold * 1.8 + i / flames.length) % 1;
          const side = i % 2 ? 1 : -1;
          flame.visible = true;
          flame.position.set(Math.sin(i * 2.4) * 0.05, side * (0.04 + (i % 8) * 0.05) + k * 0.16, -0.06 - (i % 3) * 0.05);
          flame.scale.setScalar(0.05 + Math.sin(k * Math.PI) * 0.1);
          flame.material.color.copy(hot).lerp(cool, k);
          flame.material.opacity = (1 - k) * fade;
        });
        const out = fxRamp(unfold, 0.12, 0.95);
        ringFx.visible = out > 0;
        ringFx.position.set(0, 0, -0.14);
        ringFx.scale.setScalar(0.04 + out * 0.54);
        ringFx.material.opacity = (1 - out) * 0.85;
        for (const eye of eyes) eye.scale.setScalar(1 + Math.sin(unfold * Math.PI) * 1.5);
      };

      let flicker = 0;
      let drawn = 0;
      return {
        charge(ratio) {
          drawn = Math.max(0, Math.min(1, ratio));
        },
        animate(dt) {
          embers(dt);
          flicker += dt * 18;
          const roar = rite < 1 ? Math.sin(rite * Math.PI) : 0;
          tipFlame.scale.setScalar(0.001 + Math.max(drawn, roar) * (0.13 + Math.sin(flicker) * 0.02));
          if (unfold < 1) drawFx(dt);
          if (rite >= 1) return;
          rite = Math.min(1, rite + dt / RITE);
          if (rite >= 1) {
            hide();
            return;
          }
          flames.forEach((flame, i) => {
            const k = (rite * 2.6 + i / flames.length) % 1;
            const side = i % 2 ? 1 : -1;
            flame.visible = true;
            flame.position.set(Math.sin(i * 2.4) * 0.05, side * (0.05 + (i % 7) * 0.05) + k * 0.2, -0.05 - (i % 5) * 0.11);
            flame.scale.setScalar((0.05 + Math.sin(k * Math.PI) * 0.12) * (0.5 + roar * 0.7));
            flame.material.color.copy(hot).lerp(cool, k);
            flame.material.opacity = (1 - k) * roar;
          });
          const flash = fxRamp(rite, 0.3, 0.48) * (1 - fxRamp(rite, 0.48, 0.8));
          forge.visible = true;
          forge.position.set(0, 0, -0.14);
          forge.scale.setScalar(0.06 + flash * 0.5);
          forge.material.opacity = flash;
          const spreadOut = fxRamp(rite, 0.46, 1);
          ringFx.visible = spreadOut > 0;
          ringFx.position.set(0, 0, -0.14);
          ringFx.scale.setScalar(0.04 + spreadOut * 0.46);
          ringFx.material.opacity = (1 - spreadOut) * 0.9;
          for (const { wing, sign } of wings) wing.rotation.x = sign * Math.sin(rite * Math.PI * 3) * (1 - rite) * 0.48;
          for (const eye of eyes) eye.scale.setScalar(1 + roar * 1.4);
        },
        nock() { rite = 0; },
        draw() { unfold = 0; },
        reset() {
          rite = 1;
          unfold = 1;
          hide();
        },
      };
    },
  };
}
function makeDemonBow() {
  return makeBow(demonBowLook());
}

// 활의 "오로라 보우" 스킨(신성, 사용자 요청 — "활 신성 스킨 1개") — 오로라 설원의 얼음으로 깎은 활. 흰 활대를 따라 오로라 빛이 흐르고 끝에 얼음 결정이
// 돋았다. 당길수록 활 양옆에 오로라 장막이 드리우고 화살촉이 빛난다. 놓으면 빛줄기와 얼음 조각이 앞으로 튀고, 재장전 때는 빛에서 새 화살이 빚어진다.
// 조준선을 가리지 않게 장막은 양옆에만 둔다. 시위·손 자리·판정은 활과 같다.
function auroraCurtainTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 256;
  const c = canvas.getContext("2d");
  for (let x = 0; x < 128; x += 2) {
    const reach = 150 + Math.sin(x * 0.19) * 44 + Math.sin(x * 0.53) * 26;
    const grad = c.createLinearGradient(0, 256, 0, 256 - reach);
    grad.addColorStop(0, "rgba(61,255,168,0)");
    grad.addColorStop(0.14, "rgba(61,255,168,0.95)");
    grad.addColorStop(0.5, "rgba(46,224,224,0.6)");
    grad.addColorStop(0.8, "rgba(176,107,255,0.5)");
    grad.addColorStop(1, "rgba(176,107,255,0)");
    c.fillStyle = grad;
    // 양끝은 사라지게 — 판의 네모난 경계가 보이면 빛이 아니라 그림이 된다.
    c.globalAlpha = Math.sin((x / 128) * Math.PI) ** 0.7 * (0.55 + Math.sin(x * 0.37) * 0.25 + Math.sin(x * 0.11) * 0.2);
    c.fillRect(x, 0, 2, 256);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}
function auroraBowLook() {
  const ribbon = auroraRibbon();
  const glow = new THREE.MeshBasicMaterial({ map: ribbon });
  const stringMat = new THREE.MeshBasicMaterial({ color: 0xbffff0 });
  return {
    limb: POLAR_SHELL, grip: POLAR_DARK, band: glow, rest: POLAR_SHARD, string: stringMat, shaft: POLAR_SHARD, tip: POLAR_SHARD, fletch: glow,
    decorate(g, curves, arrow) {
      const crystal = (parent, x, y, z, size, tilt) => {
        const shard = new THREE.Mesh(new THREE.ConeGeometry(size * 0.3, size, 5), POLAR_SHARD);
        shard.position.set(x, y, z);
        shard.rotation.set(tilt, 0, 0);
        parent.add(shard);
      };
      for (const { curve, sign } of curves) {
        // 활대 바깥을 따라 흐르는 빛 띠.
        const path = new THREE.CatmullRomCurve3(curve.getPoints(16).map((p) => p.clone().add(new THREE.Vector3(0, 0, -0.0125))));
        g.add(new THREE.Mesh(new THREE.TubeGeometry(path, 40, 0.0036, 6, false), glow));
        for (let i = 1; i < 5; i++) {
          const p = curve.getPoint(i / 5);
          crystal(g, p.x, p.y, p.z - 0.018, 0.03 + i * 0.008, -Math.PI / 2 + sign * 0.3);
        }
        const tip = curve.getPoint(1);
        crystal(g, tip.x, tip.y + sign * 0.03, tip.z - 0.01, 0.075, sign > 0 ? -0.5 : Math.PI + 0.5);
        crystal(g, tip.x + 0.01, tip.y + sign * 0.012, tip.z - 0.026, 0.045, sign > 0 ? -1.1 : Math.PI + 1.1);
      }
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.016), glow); // 쥠쇠의 결정
      gem.position.set(0, 0, -0.024);
      gem.scale.set(0.8, 1.5, 0.8);
      g.add(gem);
      g.add(ring(0.0225, 0.0022, POLAR_SHELL, { z: -0.024, seg: 20, tubeSeg: 6 }));

      // 양옆의 오로라 장막 — 가운데는 비워 조준선을 가리지 않는다.
      const curtainMat = new THREE.MeshBasicMaterial({
        map: auroraCurtainTexture(), transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      });
      const curtains = [-1, 1].map((side) => {
        const curtain = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.86), curtainMat);
        curtain.position.set(side * 0.26, 0.02, -0.1);
        curtain.rotation.y = side * 0.5;
        curtain.userData.reloadProp = true;
        curtain.visible = false;
        g.add(curtain);
        return curtain;
      });
      const tipGlow = new THREE.Sprite(new THREE.SpriteMaterial({
        map: softPuffTexture(), color: 0x9dffe0, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      }));
      tipGlow.position.z = -0.66;
      tipGlow.scale.setScalar(0.001);
      tipGlow.userData.reloadProp = true;
      arrow.add(tipGlow);

      // 놓을 때 앞으로 튀는 얼음 조각과 번지는 고리, 빛에서 빚어지는 새 화살.
      const chips = Array.from({ length: 14 }, (_, i) => {
        const mesh = new THREE.Mesh(new THREE.TetrahedronGeometry(1), POLAR_SHARD);
        mesh.visible = false;
        mesh.userData.reloadProp = true;
        g.add(mesh);
        return { mesh, vel: new THREE.Vector3(), spin: 8 + i * 2, life: 0 };
      });
      const wave = fxRing(g, 0x9dffe0, 0.92);
      const forge = fxSprite(g, 0xbffff0);
      const stars = Array.from({ length: 14 }, (_, i) => fxSprite(g, i % 3 ? 0x9dffe0 : 0xffffff));
      let flow = 0.28;
      let drawn = 0;
      let waveT = 1;
      let rite = 1;
      let unfold = 1;
      const RITE = 0.6;
      const DRAW = 0.6;
      const hide = () => {
        for (const fx of [forge, wave, ...stars]) fx.visible = false;
      };
      const setCurtains = (k) => {
        curtainMat.opacity = k * 0.62;
        for (const curtain of curtains) curtain.visible = k > 0.01;
      };
      return {
        charge(ratio) {
          drawn = Math.max(0, Math.min(1, ratio));
          flow = 0.28 + drawn * 1.6;
          tipGlow.scale.setScalar(0.001 + drawn * 0.1);
          if (rite >= 1 && unfold >= 1) setCurtains(drawn);
        },
        release() {
          waveT = 0;
          chips.forEach((chip, i) => {
            const a = (i / chips.length) * Math.PI * 2;
            chip.mesh.scale.setScalar(0.004 + (i % 3) * 0.002);
            chip.mesh.position.set(Math.cos(a) * 0.03, Math.sin(a) * 0.03, -0.3);
            chip.vel.set(Math.cos(a) * 0.5, Math.sin(a) * 0.5, -1.5 - (i % 4) * 0.5);
            chip.life = 0.26 + (i % 3) * 0.05;
            chip.mesh.visible = true;
          });
        },
        animate(dt) {
          ribbon.offset.x = (ribbon.offset.x + dt * flow) % 1;
          for (const chip of chips) {
            if (chip.life <= 0) continue;
            chip.life -= dt;
            chip.mesh.visible = chip.life > 0;
            chip.mesh.position.addScaledVector(chip.vel, dt);
            chip.mesh.rotation.x += chip.spin * dt;
            chip.mesh.rotation.y += chip.spin * 0.7 * dt;
          }
          if (waveT < 1) {
            waveT = Math.min(1, waveT + dt / 0.24);
            wave.visible = waveT < 1;
            wave.position.set(0, 0, -0.4 - waveT * 0.3);
            wave.scale.setScalar(0.05 + (1 - (1 - waveT) ** 2) * 0.3);
            wave.material.opacity = (1 - waveT) * 0.85;
          }
          // 꺼낼 때 — 장막이 내려앉았다 걷히고, 빛 입자가 활대를 타고 오른다.
          if (unfold < 1) {
            unfold = Math.min(1, unfold + dt / DRAW);
            setCurtains(Math.sin(unfold * Math.PI));
            flow = 0.28 + Math.sin(unfold * Math.PI) * 1.6;
            stars.forEach((star, i) => {
              const k = (unfold * 1.4 + i / stars.length) % 1;
              star.visible = unfold < 1;
              star.position.set(Math.sin(i * 2.4) * 0.05, (i % 2 ? 1 : -1) * k * 0.42, -0.1);
              star.scale.setScalar(0.008 + Math.sin(k * Math.PI) * 0.016);
              star.material.opacity = Math.sin(k * Math.PI);
            });
            if (unfold >= 1) {
              hide();
              setCurtains(0);
            }
          }
          // 재장전 — 빛이 시위 가운데로 모여 화살이 빚어지고, 끼워지는 순간 번쩍인다.
          if (rite >= 1) return;
          rite = Math.min(1, rite + dt / RITE);
          const bell = Math.sin(rite * Math.PI);
          setCurtains(bell * 0.8);
          stars.forEach((star, i) => {
            const k = (rite * 1.8 + i / stars.length) % 1;
            const a = i * 2.4;
            const r = 0.34 * (1 - k) ** 1.3;
            star.visible = rite < 1;
            star.position.set(Math.cos(a) * r, Math.sin(a) * r, -0.16);
            star.scale.setScalar(0.007 + k * 0.016);
            star.material.opacity = Math.min(1, k * 2.5) * bell;
          });
          const flash = fxRamp(rite, 0.4, 0.56) * (1 - fxRamp(rite, 0.56, 0.9));
          forge.visible = flash > 0;
          forge.position.set(0, 0, -0.16);
          forge.scale.setScalar(0.05 + flash * 0.4);
          forge.material.opacity = flash;
          if (rite >= 1) {
            hide();
            setCurtains(0);
          }
        },
        nock() { rite = 0; },
        draw() { unfold = 0; },
        reset() {
          rite = 1;
          unfold = 1;
          waveT = 1;
          drawn = 0;
          flow = 0.28;
          hide();
          setCurtains(0);
          tipGlow.scale.setScalar(0.001);
          for (const chip of chips) {
            chip.life = 0;
            chip.mesh.visible = false;
          }
        },
      };
    },
  };
}
function makeAuroraBow() {
  return makeBow(auroraBowLook());
}

// 산탄총의 "공허 산탄총" 스킨 — 치수·펌프·손 자리는 산탄총 그대로다. 총구는 다섯 발톱이 둘러싼 검은 입이고, 리시버 옆
// 창에 공허 구슬이 들어 있다. 쏘면 빛줄기가 부챗살처럼 퍼지고 고리가 번지며, 구슬이 쪼그라들었다가 다시 차오른다.
function makeVoidShotgun() {
  const g = new THREE.Group();
  const bore = 0.03;
  const barrel = cyl(0.034, 0.038, 0.46, VOID_SHELL, { y: bore, z: -0.32, seg: 8 });
  barrel.geometry.rotateY(Math.PI / 8);
  g.add(barrel);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    g.add(box(0.0034, 0.0034, 0.34, VOID_GLOW, Math.cos(a) * 0.0365, bore + Math.sin(a) * 0.0365, -0.34));
  }
  g.add(cyl(0.021, 0.021, 0.38, VOID_TRIM, { y: -0.025, z: -0.3, seg: 8 })); // 튜브형 탄창
  g.add(cyl(0.024, 0.024, 0.03, VOID_GLOW, { y: -0.025, z: -0.48, seg: 8 }));
  for (const rz of [-0.42, -0.3]) g.add(ring(0.042, 0.0045, VOID_GLOW, { y: bore, z: rz, seg: 8, tubeSeg: 6 }));

  // 총구 — 벌어진 입. 속은 빛을 삼키듯 까맣고 가장자리만 빛난다.
  g.add(lathe([[0.03, -0.55], [0.046, -0.56], [0.052, -0.585], [0.046, -0.602], [0.03, -0.592]], VOID_TRIM, { y: bore, seg: 8 }));
  g.add(cyl(0.031, 0.031, 0.02, VOID_CORE, { y: bore, z: -0.586, seg: 16 }));
  g.add(ring(0.032, 0.0032, VOID_GLOW, { y: bore, z: -0.598, seg: 8, tubeSeg: 6 }));
  const dark = new THREE.Color(0x2e2547);
  const lit = new THREE.Color(0xd6a4ff);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + Math.PI / 2;
    const at = (r, z) => new THREE.Vector3(Math.cos(a) * r, bore + Math.sin(a) * r, z);
    const curve = new THREE.CatmullRomCurve3([at(0.046, -0.57), at(0.062, -0.61), at(0.058, -0.65), at(0.038, -0.69)]);
    const geo = taperedSweep(curve, (t) => 0.0078 * (1 - t) + 0.001, (t, c) => c.copy(dark).lerp(lit, t * t), 18, 6);
    g.add(new THREE.Mesh(geo, VOID_CLAW));
  }

  // 펌프 — 빛나는 홈이 파인 흑요석. 재장전 때 산탄총과 똑같이 움직인다.
  const pump = new THREE.Group();
  pump.add(roundedBox(0.07, 0.066, 0.14, 0.012, VOID_TRIM, 0, -0.025, -0.22));
  for (let i = 0; i < 4; i++) pump.add(box(0.074, 0.006, 0.014, VOID_GLOW, 0, -0.025, -0.27 + i * 0.033));
  g.add(pump);

  g.add(roundedBox(0.086, 0.096, 0.2, 0.016, VOID_SHELL, 0, 0, -0.03)); // 리시버
  g.add(box(0.09, 0.018, 0.12, VOID_TRIM, 0, 0.046, -0.03));
  g.add(box(0.016, 0.03, 0.08, VOID_GLOW, 0.044, 0.01, -0.03)); // 장전구 — 안쪽 빛이 샌다
  // 리시버 왼쪽 창의 구슬 — 내 쪽을 본다.
  const orb = voidOrb(0.024);
  orb.group.position.set(-0.046, 0.002, -0.05);
  g.add(orb.group);
  g.add(ring(0.031, 0.003, VOID_GLOW, { axis: "x", x: -0.045, y: 0.002, z: -0.05, seg: 8, tubeSeg: 6 }));

  // 예비 산탄 — 안에 공허가 찬 탄.
  for (let i = 0; i < 3; i++) {
    g.add(cyl(0.012, 0.012, 0.055, VOID_GLOW, { x: -0.052, y: 0.03 - i * 0.028, z: 0.03, seg: 8 }));
    g.add(cyl(0.013, 0.013, 0.016, VOID_TRIM, { x: -0.052, y: 0.03 - i * 0.028, z: 0.056, seg: 8 }));
  }

  g.add(triggerGroup(VOID_TRIM, 0, -0.05, 0.04));
  g.add(pistolGrip(VOID_SHELL, 0, -0.12, 0.1, { w: 0.058, h: 0.15, d: 0.08, tilt: 0.3, grooves: 0 }));
  g.add(roundedBox(0.066, 0.086, 0.22, 0.012, VOID_SHELL, 0, -0.02, 0.21)); // 개머리판
  g.add(box(0.0685, 0.004, 0.18, VOID_GLOW, 0, -0.008, 0.21));
  g.add(box(0.07, 0.09, 0.014, VOID_TRIM, 0, -0.02, 0.328));
  g.add(box(0.068, 0.014, 0.1, VOID_TRIM, 0, 0.026, 0.16));

  g.add(makeHand(0, -0.1, 0.1, 0.3));
  const support = makeHand(0, -0.07, -0.22, 0.05); // 펌프 쥔 손 — 재장전 때 산탄을 한 발씩 밀어 넣는다
  g.add(support);
  const shell = new THREE.Group();
  shell.add(cyl(0.012, 0.012, 0.055, VOID_GLOW, { seg: 8 }));
  shell.add(cyl(0.013, 0.013, 0.016, VOID_TRIM, { z: 0.026, seg: 8 }));
  reloadProp(shell);
  g.add(shell);

  const wisps = voidWisps(g, 4, (out, t, seed) => {
    out.set(Math.sin(seed + t * 4) * 0.04, bore + Math.cos(seed + t * 3) * 0.04, -0.62 - t * 0.05);
  });
  // 쏠 때 — 총구에서 여러 갈래로 벌어지는 빛줄기와 번지는 고리.
  const rays = Array.from({ length: 6 }, (_, i) => {
    const a = (i / 6) * Math.PI * 2;
    const ray = new THREE.Group();
    ray.position.set(0, bore, -0.6);
    ray.rotation.set(Math.sin(a) * 0.09, Math.cos(a) * 0.09, 0);
    g.add(ray);
    return { group: ray, muzzle: { y: 0, z: 0 } };
  });
  const wave = fxRing(g, 0xe6ccff, 0.88);
  let waveT = 1;
  let spent = 0;
  const model = {
    group: g, muzzleZ: -0.6, muzzleY: bore, pump,
    animate(dt) {
      orb.animate(dt);
      wisps(dt);
      spent = Math.max(0, spent - dt / 0.7); // 다음 발까지(0.78초) 구슬이 다시 차오른다
      orb.group.scale.setScalar(1 - spent * 0.75);
      wave.visible = waveT < 1;
      if (waveT >= 1) return;
      waveT = Math.min(1, waveT + dt / 0.22);
      wave.position.set(0, bore, -0.62 - waveT * 0.14);
      wave.scale.setScalar(0.04 + (1 - (1 - waveT) ** 2) * 0.11);
      wave.material.opacity = (1 - waveT) * 0.85;
    },
    reload: { style: "shells", support, pump, shell, port: [0, -0.05, -0.06], shellInHand: [0, -0.044, 0.036], holdRot: [0.85, 0, 0.15] },
  };
  addShotStreaks(model, { material: VOID_BEAM, length: 0.7, radius: 0.012, life: 0.1, flashColor: 0xc98bff }, rays);
  const fireRay = model.onRelease;
  model.onRelease = () => {
    for (let i = 0; i < rays.length; i++) fireRay();
    waveT = 0;
    spent = 1;
  };
  return model;
}

// 산탄총의 "사이버 산탄총" 스킨(영웅, 사용자 요청) — 탄소 몸통에 네온 줄을 넣은 펌프 산탄총. 윗면에 남은 탄이 홀로그램으로 뜨고, 쏘면 네모난 총구에서
// 빛줄기가 벌어지며 네온이 자홍으로 달아올랐다 식는다. 펌프·재장전·손 자리는 산탄총과 같다.
function makeCyberShotgun() {
  const g = new THREE.Group();
  const bore = 0.03;
  const neon = CYBER_CYAN.clone();
  const COOL = new THREE.Color(0x2ff3ff);
  const HOT = new THREE.Color(0xff2fb4);

  g.add(roundedBox(0.066, 0.066, 0.46, 0.012, CYBER_SHELL, 0, bore, -0.32));
  for (const side of [-1, 1]) {
    g.add(box(0.0026, 0.04, 0.4, CYBER_PLATE, side * 0.0338, bore, -0.33));
    g.add(box(0.003, 0.0044, 0.38, neon, side * 0.0346, bore + 0.01, -0.33));
    g.add(box(0.003, 0.0044, 0.38, CYBER_PINK, side * 0.0346, bore - 0.01, -0.33));
  }
  g.add(box(0.02, 0.003, 0.4, CYBER_PLATE, 0, bore + 0.034, -0.33));
  g.add(box(0.006, 0.0034, 0.38, neon, 0, bore + 0.0352, -0.33));
  g.add(roundedBox(0.046, 0.04, 0.38, 0.01, CYBER_PLATE, 0, -0.03, -0.3)); // 탄 튜브
  g.add(box(0.048, 0.0034, 0.34, CYBER_PINK, 0, -0.03, -0.31));

  // 네모난 총구 — 안은 어둡고 고리가 겹쳐 있다.
  for (const sy of [-1, 1]) g.add(box(0.084, 0.012, 0.04, CYBER_PLATE, 0, bore + sy * 0.038, -0.56));
  for (const sx of [-1, 1]) g.add(box(0.012, 0.064, 0.04, CYBER_PLATE, sx * 0.036, bore, -0.56));
  g.add(box(0.062, 0.066, 0.004, VOID_CORE, 0, bore, -0.546));
  g.add(ring(0.024, 0.002, neon, { y: bore, z: -0.56, seg: 6, tubeSeg: 5 }));
  g.add(ring(0.014, 0.0016, CYBER_PINK, { y: bore, z: -0.552, seg: 6, tubeSeg: 5 }));

  const pump = new THREE.Group();
  pump.add(roundedBox(0.07, 0.066, 0.14, 0.012, CYBER_PLATE, 0, -0.025, -0.22));
  for (let i = 0; i < 4; i++) pump.add(box(0.074, 0.005, 0.014, i % 2 ? CYBER_PINK : neon, 0, -0.025, -0.27 + i * 0.033));
  g.add(pump);

  g.add(roundedBox(0.086, 0.096, 0.2, 0.012, CYBER_SHELL, 0, 0, -0.03));
  g.add(box(0.09, 0.018, 0.12, CYBER_PLATE, 0, 0.046, -0.03));
  g.add(box(0.016, 0.03, 0.08, neon, 0.044, 0.01, -0.03));
  g.add(box(0.034, 0.0036, 0.1, neon, 0, 0.0562, -0.03));
  for (let i = 0; i < 3; i++) { // 예비 탄 — 빛이 찬 전지
    g.add(cyl(0.0105, 0.0105, 0.04, neon, { x: -0.052, y: 0.03 - i * 0.028, z: 0.03, seg: 8 }));
    for (const rz of [0.006, 0.054]) g.add(cyl(0.0125, 0.0125, 0.008, CYBER_PLATE, { x: -0.052, y: 0.03 - i * 0.028, z: rz, seg: 8 }));
  }
  g.add(triggerGroup(CYBER_PLATE, 0, -0.05, 0.04));
  g.add(pistolGrip(CYBER_SHELL, 0, -0.12, 0.1, { w: 0.058, h: 0.15, d: 0.08, tilt: 0.3, grooves: 0 }));
  g.add(roundedBox(0.066, 0.086, 0.22, 0.012, CYBER_SHELL, 0, -0.02, 0.21));
  g.add(box(0.0685, 0.0036, 0.18, CYBER_PINK, 0, -0.008, 0.21));
  g.add(box(0.07, 0.09, 0.014, CYBER_PLATE, 0, -0.02, 0.328));
  g.add(box(0.068, 0.014, 0.1, CYBER_PLATE, 0, 0.026, 0.16));

  g.add(makeHand(0, -0.1, 0.1, 0.3));
  const support = makeHand(0, -0.07, -0.22, 0.05);
  g.add(support);
  const shell = new THREE.Group();
  shell.add(cyl(0.0105, 0.0105, 0.04, neon, { seg: 8 }));
  for (const rz of [-0.024, 0.026]) shell.add(cyl(0.0125, 0.0125, 0.008, CYBER_PLATE, { z: rz, seg: 8 }));
  reloadProp(shell);
  g.add(shell);

  const panel = pixelHolo();
  panel.sprite.position.set(0, 0.096, -0.02);
  panel.sprite.scale.set(0.08, 0.033, 1);
  panel.sprite.userData.reloadProp = true;
  g.add(panel.sprite);
  let ammoNow = 0;

  const rays = Array.from({ length: 6 }, (_, i) => {
    const a = (i / 6) * Math.PI * 2;
    const ray = new THREE.Group();
    ray.position.set(0, bore, -0.58);
    ray.rotation.set(Math.sin(a) * 0.09, Math.cos(a) * 0.09, 0);
    g.add(ray);
    return { group: ray, muzzle: { y: 0, z: 0 } };
  });
  const wave = fxRing(g, 0x9ffbff, 0.9);
  let waveT = 1;
  let heat = 0;
  const model = {
    group: g, muzzleZ: -0.6, muzzleY: bore, pump, flashColor: 0x2ff3ff,
    setAmmo(n) { ammoNow = n; },
    animate(dt) {
      heat = Math.max(0, heat - dt / 0.66);
      neon.color.copy(COOL).lerp(HOT, heat ** 1.4);
      panel.show(String(ammoNow), ammoNow > 0 ? "#2ff3ff" : "#ff2fb4");
      wave.visible = waveT < 1;
      if (waveT >= 1) return;
      waveT = Math.min(1, waveT + dt / 0.2);
      wave.position.set(0, bore, -0.6 - waveT * 0.12);
      wave.scale.setScalar(0.04 + (1 - (1 - waveT) ** 2) * 0.12);
      wave.material.opacity = (1 - waveT) * 0.85;
    },
    reload: { style: "shells", support, pump, shell, port: [0, -0.05, -0.06], shellInHand: [0, -0.044, 0.036], holdRot: [0.85, 0, 0.15] },
  };
  addShotStreaks(model, { material: CYBER_BOLT, length: 0.7, radius: 0.0115, life: 0.09, flashColor: 0x2ff3ff }, rays);
  const fireRay = model.onRelease;
  model.onRelease = () => {
    for (let i = 0; i < rays.length; i++) fireRay();
    heat = 1;
    waveT = 0;
  };
  return model;
}

function makeShotgun() {
  const g = new THREE.Group();

  g.add(cyl(0.034, 0.036, 0.46, METAL, { y: 0.03, z: -0.32, seg: 18 })); // 두꺼운 총열
  g.add(cyl(0.026, 0.026, 0.464, DARK, { y: 0.03, z: -0.32, seg: 16 })); // 총구 안쪽
  g.add(cyl(0.021, 0.021, 0.38, BLUED, { y: -0.025, z: -0.3, seg: 16 })); // 총열 밑 튜브형 탄창
  g.add(cyl(0.024, 0.024, 0.03, DARK, { y: -0.025, z: -0.48, seg: 16 })); // 탄창 마감 캡
  g.add(box(0.016, 0.014, 0.012, STEEL, 0, 0.066, -0.53)); // 구슬 가늠쇠

  // 방열 슈라우드 — 총열 위를 감싼 구멍 난 띠.
  g.add(ring(0.042, 0.007, BLUED, { y: 0.03, z: -0.42, seg: 18 }));
  g.add(ring(0.042, 0.007, BLUED, { y: 0.03, z: -0.3, seg: 18 }));
  g.add(vents(4, DARK, { y: 0.066, z: -0.36, step: 0.04, w: 0.02 }));

  // 목재 펌프 손잡이 — 당겨서 재장전하는 부분. 손이 미끄러지지 않게 홈이 파여 있다.
  const pump = new THREE.Group();
  pump.add(roundedBox(0.07, 0.066, 0.14, 0.02, WOOD, 0, -0.025, -0.22));
  for (let i = 0; i < 4; i++) {
    pump.add(box(0.074, 0.008, 0.014, WOOD_DARK, 0, -0.025, -0.27 + i * 0.033));
  }
  g.add(pump);

  g.add(roundedBox(0.086, 0.096, 0.2, 0.022, DARK, 0, 0, -0.03)); // 리시버
  g.add(box(0.016, 0.03, 0.08, BLUED, 0.044, 0.01, -0.03)); // 측면 장전구
  g.add(box(0.09, 0.018, 0.12, BLUED, 0, 0.046, -0.03)); // 리시버 위 능선

  // 예비 산탄 세 발 — 리시버 옆 탄 보관대.
  for (let i = 0; i < 3; i++) {
    g.add(cyl(0.012, 0.012, 0.055, CROSS_RED, { x: -0.052, y: 0.02 - i * 0.028, z: 0.02, seg: 14 }));
    g.add(cyl(0.013, 0.013, 0.016, BRASS, { x: -0.052, y: 0.02 - i * 0.028, z: 0.046, seg: 14 }));
  }

  g.add(triggerGroup(BLUED, 0, -0.05, 0.04));
  g.add(pistolGrip(WOOD, 0, -0.12, 0.1, { w: 0.058, h: 0.15, d: 0.08, tilt: 0.3, grooves: 0 }));
  const stock = roundedBox(0.066, 0.086, 0.22, 0.022, WOOD, 0, -0.02, 0.21);
  g.add(stock); // 목재 개머리판
  g.add(box(0.07, 0.09, 0.014, RUBBER, 0, -0.02, 0.328)); // 어깨판
  g.add(box(0.068, 0.014, 0.1, WOOD_DARK, 0, 0.026, 0.16)); // 개머리판 목

  g.add(box(0.022, 0.014, 0.02, STEEL, 0.05, 0.012, 0.0)); // 측면 볼트 손잡이
  g.add(cyl(0.007, 0.007, 0.02, CROSS_RED, { y: 0.03, z: 0.07, axis: "x", seg: 12 })); // 안전 버튼
  g.add(ring(0.013, 0.004, STEEL, { axis: "x", x: -0.03, y: -0.05, z: 0.3, seg: 14 })); // 뒤 멜빵 고리
  g.add(ring(0.013, 0.004, STEEL, { axis: "x", x: -0.026, y: -0.05, z: -0.46, seg: 14 })); // 앞 멜빵 고리

  g.add(makeHand(0, -0.1, 0.1, 0.3)); // 방아쇠 손
  const support = makeHand(0, -0.07, -0.22, 0.05); // 펌프 쥔 손 — 재장전 때 산탄을 한 발씩 밀어 넣는다
  g.add(support);
  // 재장전 소품 — 손에 들려 장전구로 들어가는 산탄 한 발.
  const shell = new THREE.Group();
  shell.add(cyl(0.012, 0.012, 0.055, CROSS_RED, { seg: 14 }));
  shell.add(cyl(0.013, 0.013, 0.016, BRASS, { z: 0.026, seg: 14 }));
  reloadProp(shell);
  g.add(shell);
  return {
    group: g, muzzleZ: -0.55, pump,
    reload: { style: "shells", support, pump, shell, port: [0, -0.05, -0.06], shellInHand: [0, -0.044, 0.036], holdRot: [0.85, 0, 0.15] },
  };
}

// 리볼버 실린더가 드러난 두껍고 긴 총열 + 양손으로 받쳐 든 자세 — "한손 핸드건"보다
// 훨씬 묵직하고 강력해 보이게 한다(문서상 강력 총은 몸통 50/헤드 100으로 2번 슬롯 중 가장
// 세다). 홈이 파인 실린더에 약실 여섯 개를 뚫고, 총열 위 환기 리브와 탄피 배출대, 노출된
// 공이와 나무 그립으로 대구경 리볼버의 특징을 챙겼다.
function makeStrongGun() {
  const g = new THREE.Group();

  g.add(roundedBox(0.062, 0.06, 0.34, 0.014, METAL, 0, 0.015, -0.16)); // 두꺼운 총열 몸통
  g.add(box(0.05, 0.016, 0.3, BLUED, 0, 0.048, -0.16)); // 총열 위 환기 리브
  for (let i = 0; i < 6; i++) {
    g.add(box(0.054, 0.008, 0.012, DARK, 0, 0.05, -0.28 + i * 0.042)); // 리브 환기 홈
  }
  g.add(cyl(0.022, 0.022, 0.12, BLUED, { y: 0.01, z: -0.36, seg: 18 })); // 총구
  g.add(cyl(0.014, 0.014, 0.124, DARK, { y: 0.01, z: -0.36, seg: 16 }));
  g.add(cyl(0.012, 0.012, 0.2, BLUED, { y: -0.025, z: -0.26, seg: 14 })); // 탄피 배출대
  g.add(box(0.03, 0.03, 0.02, BLUED, 0, 0.066, -0.28)); // 가늠쇠 받침
  g.add(box(0.008, 0.016, 0.012, STEEL, 0, 0.08, -0.29));
  g.add(rearSight(BLUED, 0, 0.056, -0.02));

  // 리볼버 실린더 — 홈이 파인 원기둥에 약실 여섯 개. 다른 총의 탈부착식 탄창과 달리
  // 재장전 때 옆으로 젖혀졌다 돌아온다.
  const cylinder = new THREE.Group();
  const cases = []; // 약실에 꽂힌 탄(뒤 끝) — 재장전 때 추출봉에 밀려 나왔다 들어간다
  cylinder.add(cyl(0.062, 0.062, 0.09, METAL, { seg: 22 }));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const cx = Math.cos(a) * 0.038;
    const cy = Math.sin(a) * 0.038;
    cylinder.add(cyl(0.015, 0.015, 0.094, DARK, { x: cx, y: cy, seg: 14 })); // 약실
    const caseMesh = cyl(0.013, 0.013, 0.02, BRASS, { x: cx, y: cy, z: 0.04, seg: 14 }); // 꽂힌 탄
    cylinder.add(caseMesh);
    cases.push(caseMesh);
    cylinder.add(box(0.008, 0.008, 0.07, BLUED, Math.cos(a + 0.52) * 0.056, Math.sin(a + 0.52) * 0.056, 0)); // 홈
  }
  cylinder.position.set(0, 0.005, -0.06);
  g.add(cylinder);

  g.add(box(0.018, 0.026, 0.016, BLUED, 0, 0.052, 0.07)); // 노출된 공이(해머)
  g.add(triggerGroup(BLUED, 0, -0.055, 0.03));

  const grip = pistolGrip(WOOD, 0, -0.15, 0.07, { w: 0.07, h: 0.2, d: 0.095, tilt: 0.28, grooves: 0 });
  grip.add(box(0.072, 0.018, 0.09, WOOD_DARK, 0, 0.09, 0.004)); // 그립 상단 금속판 자리
  g.add(grip);

  g.add(box(0.014, 0.03, 0.05, BLUED, -0.044, 0.005, 0.0)); // 실린더 개방 래치
  g.add(ring(0.009, 0.003, STEEL, { axis: "x", y: -0.245, z: 0.12, seg: 14 })); // 끈 고리
  { const medal = new THREE.Mesh(new THREE.SphereGeometry(0.009, 12, 10), BRASS); medal.position.set(0, -0.14, 0.025); g.add(medal); } // 그립 메달

  g.add(makeHand(0, -0.12, 0.08, 0.28)); // 방아쇠 손
  const support = makeHand(0.1, -0.08, -0.1, 0.15); // 받침 손 — 묵직해서 양손으로 든다(재장전 때 새 탄을 넣는다)
  g.add(support);
  // 재장전 소품 — 새로 넣는 탄 한 발(황동 탄피 + 납빛 탄두).
  const round = new THREE.Group();
  round.add(cyl(0.013, 0.013, 0.045, BRASS, { seg: 14 }));
  round.add(cyl(0.0145, 0.0145, 0.004, BRASS, { z: 0.0225, seg: 14 })); // 테두리(림)
  round.add(cone(0.0115, 0.022, STEEL, { z: -0.033, seg: 14 }));
  reloadProp(round);
  g.add(round);
  return {
    group: g, muzzleZ: -0.42, cylinder,
    reload: {
      style: "revolver", cylinder, support, round, cases, cranePivot: [-0.05, -0.05, 0], chamber: [0.038, 0, 0.045],
      roundHandOffset: [0.012, -0.04, 0.055], roundHandRot: [0.6, 0, 0.4],
      closeHandOffset: [-0.075, -0.012, 0.0], closeHandRot: [0.2, 0, 1.3],
    },
  };
}

// 니켈 도금 위에 판화처럼 새긴 덩굴무늬 — 대부분 어두운 음각이고 다섯에 하나는 금상감이다.
function engravedNickelTexture() {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#d3d7dc";
  ctx.fillRect(0, 0, size, size);
  let seed = 11;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  ctx.lineCap = "round";
  for (let i = 0; i < 34; i++) {
    const cx = rand() * size;
    const cy = rand() * size;
    const r0 = 11 + rand() * 17;
    const turns = 1.2 + rand() * 1.1;
    const dir = rand() < 0.5 ? -1 : 1;
    const a0 = rand() * Math.PI * 2;
    ctx.strokeStyle = i % 5 === 0 ? "rgba(176,128,38,0.95)" : "rgba(52,56,64,0.72)";
    ctx.lineWidth = i % 5 === 0 ? 1.9 : 1.25;
    ctx.beginPath();
    for (let k = 0; k <= 44; k++) {
      const t = k / 44;
      const a = a0 + dir * t * turns * Math.PI * 2;
      const r = r0 * (1 - t * 0.86);
      const x = cx + Math.cos(a) * r;
      const y = cy + Math.sin(a) * r;
      if (k === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}

// 열처리한 쇠의 얼룩 — 푸른색·보라색·호박색이 뒤섞인다(서부 시대 리볼버 프레임의 무늬).
function caseHardenedTexture() {
  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#6c727c";
  ctx.fillRect(0, 0, size, size);
  let seed = 29;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const tints = ["66,98,150", "116,92,124", "172,136,82", "46,50,58"];
  for (let i = 0; i < 70; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 7 + rand() * 18;
    const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
    const tint = tints[i % tints.length];
    grad.addColorStop(0, `rgba(${tint},0.46)`);
    grad.addColorStop(1, `rgba(${tint},0)`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 5); // 밀어낸 윤곽의 UV는 실제 좌표(0.2 남짓)라 그대로면 그림의 한 귀퉁이만 보인다
  return tex;
}

// 강력 총의 "레트로 강력총" 스킨 — 서부 시대의 싱글 액션 리볼버. 쥐는 자리·재장전 동작은 강력 총과
// 같다. 가늘고 긴 팔각 총열, 금을 박아 넣은 니켈 도금, 열처리 프레임, 쟁기 손잡이 모양의 상아 그립으로
// 구분된다. 쏘면 젖혀져 있던 공이치기가 떨어졌다 다시 젖혀지고 실린더가 한 칸 돈다.
function makeRetroStrongGun() {
  const g = new THREE.Group();
  const nickel = new THREE.MeshStandardMaterial({ map: engravedNickelTexture(), roughness: 0.27, metalness: 0.45 });
  const hardened = new THREE.MeshStandardMaterial({ map: caseHardenedTexture(), roughness: 0.3, metalness: 0.5 });
  const boreY = 0.03; // 총열 중심선

  const barrel = cyl(0.0235, 0.0265, 0.4, nickel, { y: boreY, z: -0.31, seg: 8 });
  barrel.geometry.rotateY(Math.PI / 8); // 팔각의 평평한 면이 위로 오게
  g.add(barrel);
  g.add(lathe([
    [0.012, -0.513], [0.022, -0.513, true], [0.0272, -0.509], [0.0272, -0.496], [0.0232, -0.492, true],
  ], GOLD, { y: boreY, seg: 8 })); // 금테 두른 총구
  g.add(cyl(0.0122, 0.0122, 0.03, RUBBER, { y: boreY, z: -0.499, seg: 14 }));
  g.add(ring(0.0285, 0.0028, GOLD, { y: boreY, z: -0.128, seg: 8 })); // 총열 뿌리의 금띠
  g.add(cyl(0.0105, 0.0105, 0.23, nickel, { x: 0.022, y: 0.004, z: -0.25, seg: 12 })); // 탄피 배출대
  g.add(cyl(0.0058, 0.0058, 0.02, GOLD, { x: 0.022, y: 0.004, z: -0.372, seg: 10 }));
  g.add(box(0.0045, 0.02, 0.03, GOLD, 0, boreY + 0.03, -0.482)); // 칼날 가늠쇠

  // 프레임 — 옆모습 윤곽을 그려 한 덩어리로 밀어냈다. 실린더 자리는 창처럼 뚫려 있다. 뒤는 둥근 방패판이 막는다.
  const frameShape = new THREE.Shape();
  frameShape.moveTo(-0.142, 0.072);
  frameShape.lineTo(0.022, 0.078);
  frameShape.quadraticCurveTo(0.048, 0.078, 0.056, 0.052); // 공이치기 자리로 내려간다
  frameShape.quadraticCurveTo(0.066, 0.002, 0.064, -0.05);
  frameShape.lineTo(0.014, -0.074);
  frameShape.lineTo(-0.04, -0.076);
  frameShape.quadraticCurveTo(-0.1, -0.074, -0.142, -0.022);
  frameShape.closePath();
  const windowHole = new THREE.Path();
  windowHole.moveTo(-0.112, 0.06);
  windowHole.lineTo(-0.112, -0.052);
  windowHole.lineTo(-0.008, -0.052);
  windowHole.lineTo(-0.008, 0.062);
  windowHole.closePath();
  frameShape.holes.push(windowHole);
  const frameDepth = 0.044;
  const frameGeo = new THREE.ExtrudeGeometry(frameShape, {
    depth: frameDepth, curveSegments: 12, bevelEnabled: true, bevelThickness: 0.005, bevelSize: 0.004, bevelSegments: 2,
  });
  frameGeo.translate(0, 0, -frameDepth / 2);
  frameGeo.rotateY(-Math.PI / 2);
  g.add(new THREE.Mesh(frameGeo, hardened));
  g.add(roundedBox(0.03, 0.006, 0.17, 0.0025, nickel, 0, 0.084, -0.04)); // 윗면 띠
  g.add(box(0.01, 0.003, 0.03, DARK, 0, 0.0872, 0.03)); // 가늠자 홈
  g.add(cyl(0.0595, 0.0595, 0.016, RETRO_STEEL, { y: 0.008, z: 0.002, seg: 30 })); // 둥근 방패판
  for (const bz of [-0.09, -0.03]) { // 프레임 나사
    g.add(cyl(0.0048, 0.0048, 0.056, BRASS, { y: -0.062, z: bz, axis: "x", seg: 10 }));
  }

  // 실린더 — 홈이 없는 흑색화약 시대의 민짜 원통. 재장전은 이 그룹째로 젖혀지고, 쏠 때 도는 것은 안쪽 drum이다.
  const cylinder = new THREE.Group();
  const drum = new THREE.Group();
  cylinder.add(drum);
  const cases = [];
  drum.add(cyl(0.057, 0.057, 0.086, nickel, { seg: 28 }));
  for (const rz of [-0.04, 0.04]) drum.add(ring(0.0572, 0.0024, GOLD, { z: rz, seg: 28 }));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const cx = Math.cos(a) * 0.038;
    const cy = Math.sin(a) * 0.038;
    drum.add(cyl(0.0145, 0.0145, 0.09, DARK, { x: cx, y: cy, seg: 14 }));
    const caseMesh = cyl(0.0125, 0.0125, 0.02, BRASS, { x: cx, y: cy, z: 0.04, seg: 14 });
    drum.add(caseMesh);
    cases.push(caseMesh);
    // 멈치 홈 — 약실 사이 둘레에 파인 작은 자국.
    drum.add(box(0.008, 0.008, 0.016, DARK, Math.cos(a + 0.52) * 0.0555, Math.sin(a + 0.52) * 0.0555, 0.03));
  }
  cylinder.position.set(0, 0.008, -0.06);
  g.add(cylinder);

  // 공이치기 — 평소엔 뒤로 젖혀 둔다. 납작한 엄지 걸이가 화면에 보이는 가장 "옛날 총"다운 부품이다.
  const hammer = new THREE.Group();
  hammer.position.set(0, 0.036, 0.042);
  hammer.add(box(0.013, 0.058, 0.015, nickel, 0, 0.029, 0));
  const spur = roundedBox(0.022, 0.009, 0.04, 0.0035, nickel, 0, 0.061, 0.014);
  spur.rotation.x = 0.28;
  hammer.add(spur);
  for (let i = 0; i < 4; i++) hammer.add(box(0.023, 0.002, 0.003, DARK, 0, 0.0675 - i * 0.0012, 0.0 + i * 0.0085));
  const HAMMER_COCKED = 0.78;
  hammer.rotation.x = HAMMER_COCKED;
  g.add(hammer);

  g.add(triggerGroup(BRASS, 0, -0.092, 0.012, 1.08));

  // 쟁기 손잡이 — 목이 좁고 밑으로 갈수록 벌어지며 뒤로 휜다. 앞뒤를 황동 띠가 감싸고 가운데 금 별이 박혀 있다.
  const outline = new THREE.Shape();
  outline.moveTo(0.016, -0.066);
  outline.quadraticCurveTo(0.034, -0.13, 0.024, -0.2);
  outline.quadraticCurveTo(0.064, -0.22, 0.104, -0.192);
  outline.quadraticCurveTo(0.08, -0.13, 0.062, -0.052);
  outline.closePath();
  const depth = 0.036;
  const gripGeo = new THREE.ExtrudeGeometry(outline, {
    depth, curveSegments: 14, bevelEnabled: true, bevelThickness: 0.009, bevelSize: 0.004, bevelSegments: 3,
  });
  gripGeo.translate(0, 0, -depth / 2);
  gripGeo.rotateY(-Math.PI / 2); // 윤곽의 가로가 앞뒤(+Z)가 되게
  g.add(new THREE.Mesh(gripGeo, RETRO_IVORY));
  const strap = (points) => {
    const path = new THREE.CatmullRomCurve3(points.map(([py, pz]) => new THREE.Vector3(0, py, pz)));
    g.add(new THREE.Mesh(new THREE.TubeGeometry(path, 16, 0.0045, 6), BRASS));
  };
  strap([[-0.05, 0.066], [-0.12, 0.082], [-0.19, 0.109]]); // 등줄기
  strap([[-0.07, 0.013], [-0.13, 0.031], [-0.2, 0.02]]); // 앞줄기
  const star = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
    const r = i % 2 ? 0.0052 : 0.0125;
    if (i === 0) star.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else star.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  star.closePath();
  const starGeo = new THREE.ShapeGeometry(star);
  for (const side of [-1, 1]) {
    const inlay = new THREE.Mesh(starGeo, GOLD);
    inlay.rotation.y = side * Math.PI / 2;
    inlay.position.set(side * 0.0276, -0.135, 0.055);
    g.add(inlay);
  }
  g.add(roundedBox(0.03, 0.006, 0.086, 0.0025, BRASS, 0, -0.214, 0.064)); // 손잡이 밑판

  g.add(makeHand(0, -0.13, 0.08, 0.28));
  const support = makeHand(0.1, -0.085, -0.1, 0.15);
  g.add(support);
  const round = new THREE.Group(); // 재장전 소품 — 황동 탄피 + 납 탄두
  round.add(cyl(0.0125, 0.0125, 0.045, BRASS, { seg: 14 }));
  round.add(cyl(0.014, 0.014, 0.004, BRASS, { z: 0.0225, seg: 14 }));
  round.add(lathe([[0, -0.042], [0.006, -0.04], [0.0105, -0.03], [0.0115, -0.022]], STEEL, { seg: 14 }));
  reloadProp(round);
  g.add(round);

  let shot = 1; // 쏜 뒤 흐른 비율(1이면 쉬는 중)
  let turn = 0;
  let turnTo = 0;
  function onRelease() {
    shot = 0;
    turnTo += Math.PI / 3;
  }
  function animate(dt) {
    shot = Math.min(1, shot + dt / 0.42);
    const fallen = shot < 0.09 ? shot / 0.09 : Math.max(0, 1 - (shot - 0.3) / 0.7);
    hammer.rotation.x = HAMMER_COCKED * (1 - Math.min(1, fallen));
    turn += (turnTo - turn) * Math.min(1, dt * 12);
    drum.rotation.z = turn;
  }
  function reset() {
    shot = 1;
    hammer.rotation.x = HAMMER_COCKED;
  }

  return {
    group: g, muzzleZ: -0.525, muzzleY: boreY, flashColor: 0xffb45e, onRelease, animate, reset,
    reload: {
      style: "revolver", cylinder, support, round, cases, cranePivot: [-0.05, -0.05, 0], chamber: [0.038, 0, 0.045],
      roundHandOffset: [0.012, -0.04, 0.055], roundHandRot: [0.6, 0, 0.4],
      closeHandOffset: [-0.075, -0.012, 0.0], closeHandRot: [0.2, 0, 1.3],
    },
  };
}

// 강력 총의 "크리스탈 강력 총" 스킨(신성, 사용자 요청) — 실린더가 통째로 깎은 보석이라 약실 여섯의 결정 탄이 속으로 비치고, 총열은 위아래 강철 뼈대 사이에 끼운 굵은 육각 결정 기둥이다.
// 총구는 결정 왕관이 둘러 있고 공이치기도 결정이다. 남은 탄만큼 약실과 윗면 눈금이 켜져 있다. 쏘면 공이치기가 떨어지고 실린더가 한 칸 돌며, 빛이 기둥을 달려 나가 왕관이 벌어졌다 닫히고 찬 김이 오른다.
// 꺼내면 실린더가 빠르게 돌며 약실이 하나씩 켜진 뒤 빛이 총구까지 달린다. 재장전은 강력 총과 같은 동작으로 다 쓴 탄이 부서져 떨어지고 새 결정 탄이 맞물린다. 피해·재장전 시간은 강력 총과 같다.
function makeCrystalStrongGun() {
  const heat = { uCrystalTime: { value: 0 }, uCrystalHeat: { value: 0 } };
  const crystal = crystalMaterial(heat, { color: 0x8fdcff, a: 0x3fd2ff, b: 0xa98bff, opacity: 0.58 });
  const facet = crystalMaterial(heat, { color: 0xc8f0ff, a: 0x62e6ff, b: 0xc98bff, opacity: 0.72 });
  const violet = crystalMaterial(heat, { color: 0xd8b8ff, a: 0xc98bff, b: 0x62e6ff, opacity: 0.88 });
  const silver = crystalSilver();
  const steel = crystalSteel();
  const etched = crystalEtched();
  const core = CRYSTAL_CORE.clone();
  const dim = new THREE.MeshStandardMaterial({ color: 0x1a2230, metalness: 0.6, roughness: 0.5 });
  const BORE_Y = 0.036;
  const g = new THREE.Group();
  const deco = new THREE.Group(); // 움직이지 않는 잔부품 — 맨 끝에서 한 덩이로 합친다
  g.add(deco);
  const prism = (parent, r, len, mat, x, y, z, seed, tip = r * 2.2) => {
    const geo = crystalPrism(r, len, tip, seed);
    geo.rotateX(-Math.PI / 2);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  };

  // 뼈대 — 옆모습을 그려 밀어낸 강철. 실린더 자리가 뚫려 있어 옆에서 보석이 보인다.
  const outline = new THREE.Shape();
  outline.moveTo(0.084, 0.046);
  outline.lineTo(0.058, 0.088);
  outline.lineTo(-0.122, 0.088);
  outline.lineTo(-0.136, 0.07);
  outline.lineTo(-0.136, -0.05);
  outline.lineTo(-0.12, -0.066);
  outline.lineTo(0.02, -0.07);
  outline.lineTo(0.064, -0.09);
  outline.lineTo(0.098, -0.03);
  outline.closePath();
  const gap = new THREE.Path();
  gap.moveTo(-0.114, 0.0735);
  gap.lineTo(-0.114, -0.058);
  gap.lineTo(-0.004, -0.058);
  gap.lineTo(-0.004, 0.0735);
  gap.closePath();
  outline.holes.push(gap);
  const FRAME_W = 0.046;
  const frameGeo = new THREE.ExtrudeGeometry(outline, { depth: FRAME_W, curveSegments: 4, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.0028, bevelSegments: 2 });
  frameGeo.translate(0, 0, -FRAME_W / 2);
  frameGeo.rotateY(-Math.PI / 2); // 윤곽의 가로가 앞뒤(+Z)가 되게
  deco.add(new THREE.Mesh(frameGeo, steel));
  const SIDE = FRAME_W / 2 + 0.0048;
  for (const sx of [-1, 1]) {
    deco.add(box(0.0016, 0.062, 0.07, etched, sx * SIDE, 0.012, 0.046)); // 뒤쪽 옆판의 격자
    deco.add(box(0.0024, 0.0026, 0.074, silver, sx * (SIDE + 0.0004), 0.0445, 0.046));
    deco.add(box(0.0024, 0.0026, 0.074, silver, sx * (SIDE + 0.0004), -0.0205, 0.046));
    for (const [bz, by] of [[0.016, 0.038], [0.076, 0.038], [0.016, -0.014], [0.076, -0.014]]) deco.add(cyl(0.0032, 0.0032, 0.003, silver, { axis: "x", x: sx * (SIDE + 0.0012), y: by, z: bz, seg: 6 }));
    deco.add(box(0.0016, 0.08, 0.012, etched, sx * SIDE, 0.006, -0.125)); // 앞 기둥
  }
  // 뒷면 — 1인칭에서 가장 크게 보이는 곳이다. 격자판에 은 테를 두르고 가운데 결정을 박았다.
  const rear = new THREE.Group();
  rear.position.set(0, 0.0065, 0.0945);
  rear.rotation.x = -0.182;
  rear.add(box(0.036, 0.07, 0.0016, etched));
  // 테는 어두운 강철에 가는 빛줄 — 은 테는 1인칭에서 하얀 액자처럼 날아갔다(찍어 보고 바꿨다).
  for (const sy of [-1, 1]) {
    rear.add(box(0.04, 0.0034, 0.003, steel, 0, sy * 0.036, 0.0008));
    rear.add(box(0.034, 0.0009, 0.0008, core, 0, sy * 0.036, 0.0026));
  }
  for (const sx of [-1, 1]) {
    rear.add(box(0.0034, 0.07, 0.003, steel, sx * 0.0186, 0, 0.0008));
    rear.add(box(0.0009, 0.064, 0.0008, core, sx * 0.0186, 0, 0.0026));
  }
  rear.add(cyl(0.0122, 0.0122, 0.003, steel, { z: 0.002, seg: 6 }));
  rear.add(ring(0.0124, 0.0014, silver, { z: 0.0034, seg: 6, tubeSeg: 4 }));
  const rearGem = crystalPrism(0.0096, 0.012, 0.009, 5);
  rearGem.rotateX(Math.PI / 2);
  const rearGemMesh = new THREE.Mesh(rearGem, violet);
  rearGemMesh.position.z = 0.0032;
  rear.add(rearGemMesh);
  deco.add(rear);
  const nape = new THREE.Group(); // 공이치기 아래 비탈
  nape.position.set(0, 0.0685, 0.0735);
  nape.rotation.x = -0.554;
  nape.add(box(0.03, 0.03, 0.0016, etched));
  deco.add(nape);
  deco.add(box(0.0014, 0.012, 0.03, silver, -(SIDE + 0.0006), 0.012, 0.01)); // 실린더 멈치
  deco.add(cyl(0.0052, 0.0052, 0.004, core, { axis: "x", x: -(SIDE + 0.0016), y: 0.012, z: 0.01, seg: 6 }));

  // 윗면 — 가운데 빛나는 홈과 남은 탄 눈금. 실린더는 뒤에서 잘 안 보여서 들고 있는 사람은 이 눈금을 본다.
  deco.add(box(0.03, 0.0016, 0.158, etched, 0, 0.0914, -0.04));
  for (const sx of [-1, 1]) deco.add(box(0.0024, 0.0028, 0.16, silver, sx * 0.0162, 0.0918, -0.04));
  const pips = [];
  for (let i = 0; i < 6; i++) {
    const pip = cyl(0.0052, 0.0052, 0.002, core, { y: 0.0932, z: -0.112 + i * 0.0245, axis: "y", seg: 6 });
    g.add(pip);
    deco.add(cyl(0.0066, 0.0066, 0.0012, silver, { y: 0.0924, z: -0.112 + i * 0.0245, axis: "y", seg: 6 }));
    pips.push(pip);
  }
  deco.add(rearSight(steel, 0, 0.09, 0.046));
  for (const sx of [-1, 1]) deco.add(cyl(0.0016, 0.0016, 0.002, core, { x: sx * 0.0072, y: 0.1, z: 0.0475, seg: 6 }));

  // 총열 — 위 리브와 아래 받침 사이에 결정 기둥을 끼웠다. 리브에는 환기 구멍, 받침에는 추출봉이 있다.
  deco.add(roundedBox(0.03, 0.015, 0.3, 0.005, steel, 0, 0.0785, -0.28));
  deco.add(box(0.008, 0.0016, 0.286, core, 0, 0.0882, -0.28));
  for (let i = 0; i < 9; i++) {
    for (const sx of [-1, 1]) deco.add(box(0.0076, 0.0026, 0.012, silver, sx * 0.0118, 0.0878, -0.156 - i * 0.03));
  }
  deco.add(roundedBox(0.026, 0.022, 0.3, 0.006, steel, 0, -0.018, -0.28));
  deco.add(cyl(0.0058, 0.0058, 0.25, silver, { y: -0.0405, z: -0.255, seg: 10 }));
  deco.add(cyl(0.0084, 0.0084, 0.014, silver, { y: -0.0405, z: -0.386, seg: 6 }));
  const bore = prism(g, 0.034, 0.362, crystal, 0, BORE_Y, -0.118, 4, 0.066);
  g.add(cyl(0.0032, 0.0032, 0.3, core, { y: BORE_Y, z: -0.272, seg: 6 }));
  // 기둥 속에 떠 있는 결정 알 — 빛줄기를 따라 천천히 돈다.
  const grains = Array.from({ length: 7 }, (_, i) => {
    const grain = new THREE.Mesh(new THREE.OctahedronGeometry(0.0062 + (i % 3) * 0.0014), i % 2 ? violet : facet);
    const a = i * 2.1;
    grain.position.set(Math.cos(a) * 0.013, BORE_Y + Math.sin(a) * 0.013, -0.148 - i * 0.042);
    g.add(grain);
    return grain;
  });
  for (const z of [-0.2, -0.3]) {
    deco.add(ring(0.0372, 0.0034, silver, { y: BORE_Y, z, seg: 6, tubeSeg: 5 }));
    deco.add(ring(0.0345, 0.0012, core, { y: BORE_Y, z: z - 0.008, seg: 6, tubeSeg: 4 }));
    deco.add(box(0.012, 0.012, 0.016, steel, 0, BORE_Y + 0.0385, z));
    deco.add(box(0.012, 0.012, 0.016, steel, 0, BORE_Y - 0.0415, z));
  }
  deco.add(ring(0.0416, 0.0062, silver, { y: BORE_Y, z: -0.428, seg: 6, tubeSeg: 6 })); // 총구 고리
  deco.add(box(0.018, 0.016, 0.02, steel, 0, BORE_Y + 0.0425, -0.428));
  deco.add(box(0.018, 0.016, 0.02, steel, 0, BORE_Y - 0.0465, -0.428));
  // 가늠쇠 — 강철 받침에 세운 작은 결정.
  deco.add(box(0.012, 0.01, 0.022, steel, 0, 0.0895, -0.408));
  const blade = new THREE.Group();
  blade.position.set(0, 0.094, -0.408);
  blade.add(new THREE.Mesh(crystalPrism(0.0042, 0.018, 0.009, 8), violet));
  g.add(blade);

  // 총구의 결정 왕관 — 쏘면 벌어졌다 닫힌다.
  const crown = Array.from({ length: 6 }, (_, i) => {
    const a = ((i + 0.5) / 6) * Math.PI * 2;
    const pivot = new THREE.Group();
    pivot.position.set(Math.cos(a) * 0.0405, BORE_Y + Math.sin(a) * 0.0405, -0.432);
    pivot.rotation.z = a - Math.PI / 2;
    const tilt = new THREE.Group();
    tilt.add(new THREE.Mesh(crystalPrism(i % 2 ? 0.0066 : 0.0088, i % 2 ? 0.046 : 0.07, 0.02, i + 3), i % 2 ? violet : facet));
    pivot.add(tilt);
    g.add(pivot);
    return tilt;
  });
  const CROWN_TILT = 0.36;
  const setCrown = (open) => { for (const tilt of crown) tilt.rotation.x = -Math.PI / 2 + CROWN_TILT + open * 0.42; };
  setCrown(0);

  // 실린더 — 보석처럼 깎은 드럼 속에 결정 탄 여섯이 비친다. 재장전 동작은 바깥 그룹을 움직이고, 쏠 때 도는 건 안쪽 그룹이다.
  const cylinder = new THREE.Group();
  const spinner = new THREE.Group();
  cylinder.add(spinner);
  spinner.add(lathe([[0.04, -0.046], [0.056, -0.046, true], [0.0615, -0.036, true], [0.0615, 0.036, true], [0.056, 0.046, true], [0.04, 0.046]], crystal, { seg: 12 }));
  spinner.add(cyl(0.0415, 0.0415, 0.004, steel, { z: -0.0462, seg: 12 }));
  spinner.add(cyl(0.0415, 0.0415, 0.004, steel, { z: 0.0462, seg: 12 }));
  spinner.add(cyl(0.0135, 0.0135, 0.098, steel, { seg: 6 })); // 굴대
  spinner.add(ring(0.0135, 0.0012, silver, { z: 0.0496, seg: 6, tubeSeg: 4 }));
  const cases = [];
  const chamberCore = [];
  for (let i = 0; i < 6; i++) {
    const a = Math.PI / 2 + (i / 6) * Math.PI * 2;
    const cx = Math.cos(a) * 0.0385;
    const cy = Math.sin(a) * 0.0385;
    prism(spinner, 0.0108, 0.078, violet, cx, cy, 0.039, i + 2, 0.02);
    const glow = cyl(0.0034, 0.0034, 0.058, core, { x: cx, y: cy, z: 0.004, seg: 5 });
    spinner.add(glow);
    chamberCore.push(glow);
    const shell = cyl(0.0122, 0.0122, 0.009, steel, { x: cx, y: cy, z: 0.049, seg: 6 }); // 넓은 은 면은 하얗게 날아간다(찍어 보고 바꿨다)
    spinner.add(shell);
    cases.push(shell);
    spinner.add(ring(0.0122, 0.0013, silver, { x: cx, y: cy, z: -0.0485, seg: 6, tubeSeg: 4 }));
    spinner.add(ring(0.0118, 0.0011, silver, { x: cx, y: cy, z: 0.0538, seg: 6, tubeSeg: 4 }));
    const flute = box(0.0034, 0.0034, 0.064, silver, Math.cos(a + Math.PI / 6) * 0.0612, Math.sin(a + Math.PI / 6) * 0.0612, 0);
    flute.rotation.z = a + Math.PI / 6;
    spinner.add(flute);
  }
  cylinder.position.set(0, 0.005, -0.06);
  g.add(cylinder);
  const seatGlow = fxSprite(cylinder, 0xd8f6ff);
  seatGlow.position.set(0.0385, 0, 0.05);

  // 공이치기 — 강철 팔에 결정 가시. 젖혀 둔 채로 있다가 쏠 때 떨어진다.
  const hammer = new THREE.Group();
  hammer.position.set(0, 0.058, 0.084);
  hammer.add(roundedBox(0.012, 0.036, 0.014, 0.004, steel, 0, 0.016, 0.004));
  const spur = new THREE.Group();
  spur.position.set(0, 0.03, 0.006);
  spur.rotation.x = 0.5;
  spur.add(new THREE.Mesh(crystalPrism(0.0072, 0.04, 0.018, 6), facet));
  hammer.add(spur);
  g.add(hammer);
  const COCKED = 0.95;

  g.add(triggerGroup(silver, 0, -0.055, 0.03));
  const grip = pistolGrip(steel, 0, -0.15, 0.082, { w: 0.066, h: 0.19, d: 0.09, tilt: -0.22, grooves: 0 }); // 앞으로 기울면 손잡이가 총구 쪽으로 꺾여 보인다
  for (const sx of [-1, 1]) {
    grip.add(box(0.0014, 0.128, 0.058, etched, sx * 0.0392, 0.002, 0));
    for (const [gy, gh] of [[0.0675, 0.003], [-0.0635, 0.003]]) grip.add(box(0.002, gh, 0.06, silver, sx * 0.0394, gy, 0));
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.0078), violet);
    gem.position.set(sx * 0.0398, 0.002, 0);
    gem.scale.x = 0.42;
    grip.add(gem);
  }
  grip.add(box(0.05, 0.006, 0.072, silver, 0, -0.103, 0.004));
  g.add(grip);
  // 손잡이 끝에 매단 작은 결정.
  const charm = new THREE.Group();
  charm.position.set(0, -0.247, 0.106);
  charm.rotation.x = Math.PI;
  charm.add(new THREE.Mesh(crystalPrism(0.0072, 0.026, 0.012, 2), violet));
  g.add(charm);

  g.add(makeHand(0, -0.12, 0.08, 0.28));
  const support = makeHand(0.1, -0.08, -0.1, 0.15);
  g.add(support);
  // 재장전 소품 — 새 결정 탄.
  const round = new THREE.Group();
  round.add(cyl(0.0122, 0.0122, 0.01, silver, { z: 0.0225, seg: 6 }));
  prism(round, 0.0105, 0.066, violet, 0, 0, 0.02, 3, 0.02);
  round.add(cyl(0.0034, 0.0034, 0.05, core, { seg: 5 }));
  reloadProp(round);
  g.add(round);

  // 효과 — 기둥을 달리는 빛, 총구의 고리 둘, 찬 김, 재장전 때 부서지는 탄 조각.
  const MUZZLE = new THREE.Vector3(0, BORE_Y, -0.488);
  const runner = fxSprite(g, 0xeafcff);
  const waveA = fxRing(g, 0xd8f6ff, 0.9);
  const waveB = fxRing(g, 0xbff4ff, 0.96);
  const mist = Array.from({ length: 5 }, () => ({ sprite: fxSprite(g, 0xbfeaff), vel: new THREE.Vector3(), t: 1 }));
  let mistAt = 0;
  const chipGeo = new THREE.TetrahedronGeometry(1);
  const muzzleChips = Array.from({ length: 8 }, () => {
    const mesh = new THREE.Mesh(chipGeo, facet);
    mesh.visible = false;
    mesh.userData.reloadProp = true;
    g.add(mesh);
    return { mesh, vel: new THREE.Vector3(), t: 1 };
  });
  const spent = Array.from({ length: 10 }, (_, i) => {
    const mesh = new THREE.Mesh(chipGeo, violet);
    mesh.visible = false;
    mesh.userData.reloadProp = true;
    g.add(mesh);
    const a = i * 2.4;
    return { mesh, dir: new THREE.Vector3(-0.3 + Math.cos(a) * 0.5, 0.3 + (i % 3) * 0.3, 0.5 + Math.sin(a) * 0.4), size: 0.0034 + (i % 3) * 0.0014 };
  });

  let time = 0;
  let shots = 0;
  let turn = 0;
  let turnTo = 0;
  let shot = 1;
  let flare = 0;
  let runT = 1;
  let ringT = 1;
  let awaken = 1;
  let reloadGlow = 0;
  let ammoNow = 6;
  let litShown = -1;
  const DRAW = 0.74;
  const paintRounds = () => {
    const n = awaken < 1 ? Math.min(ammoNow, Math.floor(fxRamp(awaken, 0.14, 0.66) * 6.99)) : Math.min(6, ammoNow);
    const key = n * 10 + (((-shots % 6) + 6) % 6);
    if (key === litShown) return;
    litShown = key;
    chamberCore.forEach((glow, i) => {
      const wait = (((-shots - i) % 6) + 6) % 6; // 이 약실이 앞으로 몇 발 뒤에 쏘이는가
      glow.material = wait < n ? core : dim;
    });
    pips.forEach((pip, i) => { pip.material = i < n ? core : dim; });
  };
  const hideReloadFx = () => {
    seatGlow.visible = false;
    for (const s of spent) s.mesh.visible = false;
    reloadGlow = 0;
  };
  // 재장전 — 다 쓴 탄이 밀려 나오며 부서지고(0.24~0.5), 새 탄이 들어가면 약실이 빛나며(0.5), 닫히는 충격에 빛이 번진다(0.67~).
  const charge = (p) => {
    const burst = fxRamp(p, 0.24, 0.5);
    for (const s of spent) {
      const on = burst > 0 && burst < 1;
      s.mesh.visible = on;
      if (!on) continue;
      s.mesh.scale.setScalar(s.size * (1 - burst * 0.6));
      s.mesh.position.set(
        cylinder.position.x + s.dir.x * burst * 0.16, cylinder.position.y + s.dir.y * burst * 0.13 - burst * burst * 0.26, cylinder.position.z + 0.05 + s.dir.z * burst * 0.12,
      );
      s.mesh.rotation.set(burst * 14 + s.size * 800, burst * 10, 0);
    }
    const seat = fxRamp(p, 0.47, 0.5) * (1 - fxRamp(p, 0.52, 0.66));
    seatGlow.visible = seat > 0;
    if (seat > 0) {
      seatGlow.scale.setScalar(0.03 + seat * 0.05);
      seatGlow.material.opacity = seat;
    }
    reloadGlow = fxRamp(p, 0.67, 0.72) * (1 - fxRamp(p, 0.74, 0.96));
  };

  function animate(dt) {
    time += dt;
    heat.uCrystalTime.value = time;
    shot = Math.min(1, shot + dt / 0.5);
    flare = Math.max(0, flare - dt * 3.4);
    turn += (turnTo - turn) * Math.min(1, dt * 15);
    const fallen = shot < 0.07 ? shot / 0.07 : Math.max(0, 1 - (shot - 0.3) / 0.7);
    hammer.rotation.x = COCKED * (1 - Math.min(1, fallen));
    charm.rotation.z = Math.sin(time * 1.4) * 0.05 + flare * Math.sin(time * 19) * 0.2;
    grains.forEach((grain, i) => {
      grain.rotation.x += (0.7 + flare * 6) * dt;
      grain.rotation.y += (0.9 + i * 0.1 + flare * 8) * dt;
    });
    let spin = 0;
    let crownOpen = fxBack(Math.min(1, flare * 1.5)) * (flare > 0 ? 1 : 0);
    if (awaken < 1) {
      // 꺼낼 때 — 실린더가 빠르게 돌다 멈추며 약실이 하나씩 켜지고, 빛이 기둥을 달려 왕관이 한 번 벌어졌다 닫힌다.
      const before = awaken;
      awaken = Math.min(1, awaken + dt / DRAW);
      spin = (1 - fxRamp(awaken, 0, 0.7)) ** 2 * Math.PI * 5;
      hammer.rotation.x = COCKED * smoothRamp(awaken, 0.56, 0.7);
      if (before < 0.7 && awaken >= 0.7) runT = 0;
      if (before < 0.86 && awaken >= 0.86) {
        ringT = 0;
        flare = Math.max(flare, 0.8);
      }
      crownOpen = Math.max(crownOpen, Math.sin(fxRamp(awaken, 0.74, 1) * Math.PI));
    }
    spinner.rotation.z = turn + spin;
    setCrown(crownOpen);
    paintRounds();

    if (runT < 1) {
      runT = Math.min(1, runT + dt / 0.12);
      runner.visible = runT < 1;
      runner.position.set(0, BORE_Y, -0.13 - runT * 0.35);
      runner.scale.setScalar(0.06 + Math.sin(runT * Math.PI) * 0.06);
    }
    if (ringT < 1) {
      ringT = Math.min(1, ringT + dt / 0.26);
      const k = 1 - (1 - ringT) ** 2;
      waveA.visible = waveB.visible = ringT < 1;
      waveA.position.copy(MUZZLE).setZ(MUZZLE.z - ringT * 0.1);
      waveB.position.copy(MUZZLE).setZ(MUZZLE.z - ringT * 0.2);
      waveA.scale.setScalar(0.05 + k * 0.17);
      waveB.scale.setScalar(0.04 + k * 0.3);
      waveA.material.opacity = (1 - ringT) * 0.9;
      waveB.material.opacity = (1 - ringT) * 0.55;
    }
    for (const m of mist) {
      if (m.t >= 1) continue;
      m.t = Math.min(1, m.t + dt / 0.75);
      m.sprite.visible = m.t < 1;
      m.sprite.position.addScaledVector(m.vel, dt);
      m.sprite.scale.setScalar(0.02 + m.t * 0.07);
      m.sprite.material.opacity = Math.sin(m.t * Math.PI) * 0.2;
    }
    for (const c of muzzleChips) {
      if (c.t >= 1) continue;
      c.t = Math.min(1, c.t + dt / 0.34);
      c.mesh.visible = c.t < 1;
      c.vel.y -= dt * 2.4;
      c.mesh.position.addScaledVector(c.vel, dt);
      c.mesh.rotation.x += dt * 18;
      c.mesh.rotation.y += dt * 13;
    }
    const idle = (Math.sin(time * 0.8) * 0.5 + 0.5) ** 8 * 0.3;
    heat.uCrystalHeat.value = Math.min(1.2, flare * 0.9 + reloadGlow + idle);
    etched.emissiveIntensity = 0.62 + flare * 1.5 + reloadGlow * 1.2;
  }
  function onDraw() {
    awaken = 0;
    litShown = -1;
  }
  function reset() {
    awaken = 1;
    shot = 1;
    flare = 0;
    runT = ringT = 1;
    turn = turnTo = 0;
    shots = 0;
    litShown = -1;
    spinner.rotation.z = 0;
    setCrown(0);
    hammer.rotation.x = COCKED;
    runner.visible = waveA.visible = waveB.visible = false;
    for (const m of mist) {
      m.t = 1;
      m.sprite.visible = false;
    }
    for (const c of muzzleChips) {
      c.t = 1;
      c.mesh.visible = false;
    }
    hideReloadFx();
  }

  bakeStatic(deco);
  hammer.rotation.x = COCKED;
  const model = {
    group: g, muzzleZ: -0.47, muzzleY: BORE_Y, flashScale: 1.25, recoilKick: 1.25, flashColor: 0xbff4ff, animate, reset, onDraw,
    setAmmo(ammo) { ammoNow = ammo; },
    reload: {
      style: "revolver", cylinder, support, round, cases, cranePivot: [-0.05, -0.05, 0], chamber: [0.0385, 0, 0.045],
      roundHandOffset: [0.012, -0.04, 0.055], roundHandRot: [0.6, 0, 0.4],
      closeHandOffset: [-0.075, -0.012, 0.0], closeHandRot: [0.2, 0, 1.3], charge, endCharge: hideReloadFx,
      events: [[0.05, "cylOpen"], [0.24, "crystalCrack"], [0.5, "crystalSeat"], [0.67, "cylClose"], [0.72, "crystalGrow"]],
    },
  };
  addShotStreaks(model, { material: CRYSTAL_BOLT, length: 0.95, radius: 0.017, life: 0.08, flashColor: 0xbff4ff }, [{ group: g, muzzle: MUZZLE }]);
  const fire = model.onRelease;
  model.onRelease = () => {
    fire();
    shot = 0;
    shots++;
    turnTo += Math.PI / 3;
    flare = 1;
    runT = 0;
    ringT = 0;
    for (let i = 0; i < 2; i++) {
      const m = mist[mistAt++ % mist.length];
      m.t = 0;
      m.sprite.visible = true;
      m.sprite.position.copy(MUZZLE).setZ(MUZZLE.z + 0.03 + i * 0.03);
      m.vel.set((Math.random() - 0.5) * 0.04, 0.09 + Math.random() * 0.05, 0.02);
    }
    for (const c of muzzleChips) {
      const a = Math.random() * Math.PI * 2;
      c.t = 0;
      c.mesh.visible = true;
      c.mesh.scale.setScalar(0.003 + Math.random() * 0.003);
      c.mesh.position.set(Math.cos(a) * 0.04, BORE_Y + Math.sin(a) * 0.04, -0.47);
      c.vel.set(Math.cos(a) * 0.5, Math.sin(a) * 0.5 + 0.1, -0.9 - Math.random() * 0.6);
    }
  };
  return model;
}

// 강력 총의 "대포 발사기" 스킨 — 작은 함포를 나무 포가에 얹어 그대로 손에 들었다. 판정은 강력 총의
// 한 발이고, 재장전은 왼손이 쇠 포탄을 들고 와 포구로 밀어 넣는다(RPG의 "rocket" 동작을 포탄으로 쓴다).
// 쏘면 포신이 포가 위에서 뒤로 물러났다 돌아오고, 도화선 끝의 불씨는 쉬는 동안에도 깜빡인다.
function makeCannonLauncher() {
  const g = new THREE.Group();
  const oak = new THREE.MeshStandardMaterial({ map: walnutTexture(), roughness: 0.58, metalness: 0.02 });
  oak.color.setRGB(2.1, 1.75, 1.3); // 호두나무 무늬를 밝은 참나무 색으로 끌어올린다
  const y = 0.03; // 포신 중심선
  // 그대로면 포미가 화면 오른쪽 아래를 다 덮는다(찍어 보고 줄였다) — 조금 줄여 앞으로 내민다.
  const SCALE = 0.8;
  const FORWARD = -0.09;
  g.scale.setScalar(SCALE);
  g.position.set(0, 0.02, FORWARD);

  const barrel = new THREE.Group();
  barrel.position.y = y;
  g.add(barrel);
  // 포구 입술 → 가는 포신 → 띠 → 불룩한 약실 → 둥근 포미 → 꼬리 손잡이까지 한 덩어리로 깎는다.
  barrel.add(lathe([
    [0.045, -0.5], [0.072, -0.5, true], [0.079, -0.492], [0.079, -0.478], [0.073, -0.468], [0.065, -0.45],
    [0.0605, -0.42], [0.0585, -0.38], [0.06, -0.25, true], [0.066, -0.247], [0.066, -0.23], [0.062, -0.227, true],
    [0.0635, -0.226], [0.069, -0.1, true], [0.075, -0.097], [0.075, -0.078], [0.07, -0.075, true], [0.072, -0.074],
    [0.078, 0.058, true], [0.086, 0.062], [0.086, 0.09], [0.08, 0.096, true], [0.078, 0.11], [0.07, 0.14],
    [0.05, 0.164], [0.028, 0.178], [0.018, 0.19], [0.021, 0.2], [0.03, 0.21], [0.031, 0.224], [0.021, 0.236], [0, 0.24],
  ], CANNON_IRON, { seg: 40 }));
  barrel.add(lathe([[0, -0.36], [0.0425, -0.36, true], [0.0425, -0.49], [0.045, -0.5]], RPG_SOOT, { seg: 28 })); // 그을린 포강
  for (const [r, bz] of [[0.0668, -0.2385], [0.0758, -0.0875], [0.0868, 0.076]]) {
    barrel.add(ring(r, 0.0032, BRASS, { z: bz, seg: 36 }));
  }
  barrel.add(ring(0.0795, 0.0026, BRASS, { z: -0.485, seg: 36 }));
  barrel.add(cyl(0.019, 0.019, 0.2, CANNON_IRON, { z: -0.1, y: -0.012, axis: "x", seg: 16 })); // 포이(포가에 얹히는 축)
  // 점화구 + 짧은 도화선. 불씨는 끝에 얹힌 가산 스프라이트다.
  barrel.add(cyl(0.008, 0.01, 0.01, BRASS, { y: 0.083, z: 0.03, axis: "y", seg: 12 }));
  const fuse = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.085, 0.03), new THREE.Vector3(0.004, 0.106, 0.034),
    new THREE.Vector3(0.012, 0.118, 0.05), new THREE.Vector3(0.02, 0.116, 0.066),
  ]);
  barrel.add(new THREE.Mesh(new THREE.TubeGeometry(fuse, 12, 0.0032, 6), CANNON_ROPE));
  const ember = new THREE.Sprite(new THREE.SpriteMaterial({
    map: softPuffTexture(), color: 0xff8a2c, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  ember.position.set(0.02, 0.116, 0.066);
  ember.scale.setScalar(0.03);
  barrel.add(ember);

  // 포가 — 계단처럼 깎은 양쪽 볼판 + 바닥판 + 앞뒤 굴대 + 나무 바퀴 네 개.
  const cheek = new THREE.Shape();
  cheek.moveTo(-0.215, -0.095);
  cheek.lineTo(-0.215, -0.01);
  cheek.lineTo(-0.04, 0.03);
  cheek.lineTo(-0.018, 0.03);
  cheek.lineTo(0.03, 0.002);
  cheek.lineTo(0.08, 0.002);
  cheek.lineTo(0.08, -0.03);
  cheek.lineTo(0.14, -0.03);
  cheek.lineTo(0.14, -0.06);
  cheek.lineTo(0.205, -0.06);
  cheek.lineTo(0.205, -0.095);
  cheek.closePath();
  const cheekGeo = new THREE.ExtrudeGeometry(cheek, {
    depth: 0.022, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.002, bevelSegments: 1,
  });
  cheekGeo.translate(0, 0, -0.011);
  cheekGeo.rotateY(-Math.PI / 2);
  for (const side of [-1, 1]) {
    const plank = new THREE.Mesh(cheekGeo, oak);
    plank.position.x = side * 0.078;
    g.add(plank);
    g.add(roundedBox(0.03, 0.011, 0.07, 0.004, CANNON_IRON, side * 0.078, 0.04, -0.1)); // 포이를 누르는 쇠 띠
    for (const bz of [-0.08, -0.12]) g.add(cyl(0.0042, 0.0042, 0.034, BRASS, { x: side * 0.078, y: 0.047, z: bz, axis: "y", seg: 10 }));
  }
  g.add(roundedBox(0.17, 0.018, 0.42, 0.005, oak, 0, -0.105, -0.005));
  for (const az of [-0.15, 0.13]) {
    g.add(cyl(0.0085, 0.0085, 0.25, CANNON_IRON, { y: -0.122, z: az, axis: "x", seg: 12 }));
    for (const side of [-1, 1]) {
      const wx = side * 0.116;
      g.add(cyl(0.05, 0.05, 0.024, oak, { x: wx, y: -0.122, z: az, axis: "x", seg: 26 }));
      g.add(ring(0.05, 0.0042, CANNON_IRON, { x: wx, y: -0.122, z: az, axis: "x", seg: 28 }));
      g.add(cyl(0.012, 0.012, 0.03, BRASS, { x: wx, y: -0.122, z: az, axis: "x", seg: 14 }));
    }
  }
  g.add(triggerGroup(BLUED, 0, -0.14, 0.04, 0.9));
  g.add(pistolGrip(oak, 0, -0.19, 0.082, { tilt: 0.3, grooves: 0 }));

  // 재장전 때 들고 오는 쇠 포탄 — 장전돼 있을 땐 포구 안쪽에 보인다.
  const ball = new THREE.Group();
  ball.position.set(0, y, -0.46);
  ball.add(new THREE.Mesh(new THREE.SphereGeometry(0.041, 28, 20), CANNON_SHOT));
  g.add(ball);

  g.add(makeHand(0, -0.17, 0.082, 0.3));
  const support = makeHand(-0.135, -0.03, 0.0, 0.12); // 왼쪽 볼판을 움켜쥔 손 — 재장전 때 포탄을 들고 온다
  g.add(support);

  let kick = 0;
  let glow = 0;
  function onRelease() {
    kick = 1;
    glow = 1;
  }
  function animate(dt) {
    kick = Math.max(0, kick - dt / 0.5);
    glow = Math.max(0, glow - dt * 3);
    const back = kick > 0.84 ? (1 - kick) / 0.16 : kick / 0.84; // 순식간에 물러났다가 천천히 돌아온다
    barrel.position.z = 0.05 * back;
    ember.scale.setScalar(0.024 + Math.random() * 0.012 + glow * 0.09);
  }
  function reset() {
    kick = 0;
    barrel.position.z = 0;
  }

  return {
    group: g, muzzleZ: -0.53 * SCALE + FORWARD, muzzleY: y * SCALE + 0.02, flashColor: 0xffa640, flashScale: 1.7, recoilKick: 1.6, onRelease, animate, reset,
    reload: { style: "rocket", rocket: ball, support, holdOffset: [0.012, -0.08, 0.03], holdRot: [0.35, 0, 0] },
  };
}

// 기본 근접 — 꽉 쥔 주먹. 손가락 관절과 손등 힘줄, 손목에 감은 붕대까지 넣어 "뭉툭한
// 상자"에서 벗어나게 했다.
// 수류탄(사용자 요청 — "수료탄 던지는 모션을 넣어주고, 때면은 던져지게"). 예전에는
// 손에 주먹 모델이 들려 있었다(grenade: makeFist) — 수류탄이 보이지도 않았다.
//
// 세 가지 상태를 그린다:
//   - 들고 있음: 손에 수류탄이 있다
//   - 겨눔(누르는 동안): 팔을 머리 뒤로 들어 올린다(와인드업)
//   - 던짐(떼는 순간): 팔을 앞으로 휘두르고 손의 수류탄이 사라진다
function fragBomb() {
  const bomb = new THREE.Group();
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.055, 16, 12), GRENADE_BODY);
  body.scale.set(1, 1.15, 1); // 살짝 길쭉한 파인애플형
  bomb.add(body);
  for (let i = 0; i < 3; i++) {
    bomb.add(ring(0.054, 0.004, GRENADE_DARK, { axis: "y", y: -0.022 + i * 0.022, seg: 16 }));
  }
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    bomb.add(box(0.004, 0.1, 0.004, GRENADE_DARK, Math.cos(a) * 0.052, 0, Math.sin(a) * 0.052));
  }
  bomb.add(cyl(0.016, 0.018, 0.028, STEEL, { y: 0.07, axis: "y", seg: 12 })); // 신관 뭉치
  bomb.add(box(0.012, 0.05, 0.008, STEEL, 0.02, 0.055, 0)); // 안전 레버
  bomb.add(ring(0.013, 0.0035, STEEL, { axis: "x", x: -0.026, y: 0.072, seg: 14 })); // 안전핀 고리
  return bomb;
}

// 수류탄의 "물폭탄" 스킨 — 물이 찰랑이는 풍선. 입구를 묶은 매듭이 위로 온다. 손 안에서 말랑하게
// 출렁인다(bomb.userData.wobble — makeGrenade의 animate가 매 프레임 부른다).
function waterBalloonBomb() {
  const bomb = new THREE.Group();
  const held = new THREE.Group(); // 수류탄보다 크고 손 위로 올라와 있어야 풍선이 가려지지 않는다
  held.position.y = 0.035;
  held.scale.setScalar(1.15);
  bomb.add(held);
  const smooth = (points) => new THREE.SplineCurve(points.map(([r, z]) => new THREE.Vector2(r, z)))
    .getPoints(30).map((p) => [Math.max(0, p.x), p.y]);
  const upright = (mesh) => {
    mesh.rotation.x = -Math.PI / 2; // 회전체의 z축을 위(+Y)로 세운다
    held.add(mesh);
    return mesh;
  };
  const skin = upright(lathe(smooth([
    [0, -0.064], [0.034, -0.056], [0.054, -0.034], [0.0615, -0.004], [0.056, 0.024], [0.04, 0.046], [0.022, 0.064], [0.0105, 0.078], [0.0075, 0.088],
  ]), BALLOON_SKIN, { seg: 32 }));
  const water = upright(lathe(smooth([
    [0, -0.055], [0.03, -0.048], [0.047, -0.03], [0.0535, -0.004], [0.05, 0.018], [0.043, 0.03], [0, 0.033],
  ]), BALLOON_WATER, { seg: 28 }));
  upright(lathe([
    [0.0075, 0.088], [0.0055, 0.092], [0.0085, 0.097], [0.0125, 0.104], [0.0115, 0.107], [0.006, 0.104], [0, 0.101],
  ], BALLOON_KNOT, { seg: 16 }));
  held.add(ring(0.0062, 0.002, BALLOON_KNOT, { axis: "y", y: 0.092, seg: 12 }));
  let wave = 0;
  bomb.userData.wobble = (dt) => {
    wave += dt * 7;
    const squash = 1 + Math.sin(wave) * 0.03;
    bomb.scale.set(1 / Math.sqrt(squash), squash, 1 / Math.sqrt(squash));
    water.rotation.z = Math.sin(wave * 0.7) * 0.08;
    skin.rotation.z = -water.rotation.z * 0.3;
  };
  return bomb;
}

// 공을 감싸 든 손(수류탄 · 올가미 뭉치) — 깎은 손을 손바닥이 위로 오게 뒤집고 손가락이 앞 위를 보게 세운다. 손이 감싸는
// 공(기본 좌표의 손바닥 아래 (0, -0.036, -0.03))이 폭탄 자리 (0, 0.02, -0.12)에 오게 옮긴다. 화면 가까이 있어 실제 손의 1.65배.
function cupHand() {
  return handTemplate("cup", () => {
    const g = new THREE.Group();
    const canon = sculptedArm("cup", { sleeveFrom: 0.07, sleeveTo: 0.2, sleeveR: 0.042, sleeveRy: 0.86 });
    canon.rotation.set(0.4, 0, Math.PI);
    canon.scale.setScalar(1.65);
    canon.updateMatrix();
    const ball = new THREE.Vector3(0, -0.036, -0.03).applyMatrix4(canon.matrix);
    canon.position.set(0, 0.02, -0.12).sub(ball);
    g.add(canon);
    return g;
  });
}

function makeGrenade(buildBomb = fragBomb) {
  const g = new THREE.Group();

  // 팔 전체를 한 그룹에 담아 함께 휘두른다.
  const arm = new THREE.Group();

  // 손에 든 폭탄 — 기본은 홈이 파인 둥근 몸통 + 위 안전 레버와 핀.
  const bomb = buildBomb();
  bomb.position.set(0, 0.02, -0.12);
  arm.add(bomb);

  // 수류탄을 감싼 손 — 주먹보다 느슨하게 쥔 모양.
  const hand = cupHand();
  hand.userData.isHand = true; // 상점 미리보기는 손을 떼고 폭탄만 보여 준다
  arm.add(hand);
  g.add(arm);

  const BASE_POS = new THREE.Vector3(0, 0, 0);
  let windup = 0; // 0=평소, 1=완전히 들어 올림
  let throwT = -1; // 0 이상이면 던지는 중(진행도)

  // 겨누기 — 누르는 동안 팔이 머리 뒤로 올라간다. ratio는 weapons.js의 chargeRatio다.
  function setChargeAmount(ratio) {
    if (throwT >= 0) return; // 던지는 중에는 그 모션이 우선한다
    windup = Math.max(0, Math.min(1, ratio));
    applyPose();
  }

  // 떼는 순간 — 팔을 앞으로 휘두른다. 손의 수류탄은 바로 사라지고(실제 수류탄이 날아간다)
  // 빈 손이 휘둘러진 뒤 제자리로 돌아온다.
  function onRelease() {
    throwT = 0;
    bomb.visible = false;
  }

  function applyPose() {
    // 겨눌 때: 팔이 뒤(+z)·위(+y)로 가고 몸쪽으로 당겨진다.
    const back = windup;
    arm.position.set(BASE_POS.x - back * 0.04, BASE_POS.y + back * 0.1, BASE_POS.z + back * 0.18);
    arm.rotation.set(-back * 0.9, back * 0.25, 0);
  }

  function animate(dt) {
    bomb.userData.wobble?.(dt);
    if (throwT >= 0) {
      throwT += dt / 0.36; // 0.36초짜리 휘두르기
      if (throwT >= 1) {
        throwT = -1;
        windup = 0;
        bomb.visible = true; // 다음 수류탄을 다시 쥔다(탄약이 없으면 모델 자체가 안 보인다)
        applyPose();
        return;
      }
      // 뒤로 젖힌 자리에서 앞으로 쭉 뻗었다가(0~0.45) 천천히 돌아온다(0.45~1).
      const p = throwT;
      const swing = p < 0.45 ? p / 0.45 : 1 - (p - 0.45) / 0.55;
      arm.position.set(-0.04 + swing * 0.04, 0.1 - swing * 0.26, 0.18 - swing * 0.5);
      arm.rotation.set(-0.9 + swing * 1.7, 0.25 - swing * 0.25, 0);
      return;
    }
    // 겨누지 않을 때는 천천히 원래 자세로 돌아온다.
    if (windup > 0) {
      windup = Math.max(0, windup - dt * 4);
      applyPose();
    }
  }

  function reset() {
    throwT = -1;
    windup = 0;
    bomb.visible = true;
    applyPose();
  }

  applyPose();
  return { group: g, muzzleZ: null, setChargeAmount, onRelease, animate, reset };
}

// 수류탄의 "픽셀 수류탄" 스킨(초희귀, 사용자 요청) — 도트 칸으로 쌓은 국방색 파인애플 수류탄. 손잡이 레버와 노란 안전핀 고리도 칸이다.
// 던지면 네모난 도트 폭탄이 날아가 픽셀 폭발로 터진다(main.js의 grenadeStyle "pixel"). 피해·범위·던지기는 수류탄과 같다.
function pixelGrenadeBomb() {
  const bomb = new THREE.Group();
  const size = 0.0102;
  const body = pixelBlock(PIXEL_GRENADE_BODY, { size, round: true, top: 4 * size, rear: 6.5 * size });
  body.rotation.x = Math.PI / 2; // 눕혀 깎은 몸통을 세운다(칸 0이 바닥)
  bomb.add(body);
  const lever = new THREE.Group(); // 몸통 옆을 따라 내려오는 레버
  lever.add(box(0.014, 0.05, 0.008, PIXEL_METAL, 0, 0.02, 0.052));
  lever.add(box(0.014, 0.008, 0.024, PIXEL_METAL, 0, 0.048, 0.042));
  bomb.add(lever);
  const yellow = new THREE.MeshStandardMaterial({ color: PIXEL_COLORS.Y, roughness: 0.5 });
  const pin = new THREE.Group(); // 네모난 안전핀 고리
  pin.position.set(0.024, 0.062, 0.0);
  for (const [w, h, px, py] of [[0.03, 0.006, 0, 0.012], [0.03, 0.006, 0, -0.012], [0.006, 0.03, 0.012, 0], [0.006, 0.03, -0.012, 0]]) pin.add(box(w, h, 0.006, yellow, px, py, 0));
  pin.rotation.y = 0.5;
  bomb.add(pin);
  let time = 0;
  bomb.userData.wobble = (dt) => {
    time += dt;
    pin.rotation.z = Math.sin(time * 2.4) * 0.12;
  };
  return bomb;
}
function makePixelGrenade() {
  return makeGrenade(pixelGrenadeBomb);
}

function makeWaterBalloon() {
  return makeGrenade(waterBalloonBomb);
}

// 수류탄의 "공허 수류탄" 스킨 — 쥐는 폭탄이 아니라 펼친 손바닥 위에 뜬 작은 블랙홀이다. 던지는 동작도 다르다. 누르는 동안
// 팔을 끌어당기면 구슬이 부풀고 사방의 빛이 빨려 들며, 떼는 순간 손바닥을 앞으로 내질러 구슬을 밀어 보낸다. 손을 떠난
// 구슬은 고리를 남기며 앞으로 멀어지고, 빈 손바닥 위에 새 구슬이 천천히 뭉친다. 판정은 수류탄과 같다.
// 공허 수류탄의 손바닥 룬진 그림.
let voidSigilTex = null;
function voidSigilTexture() {
  if (voidSigilTex) return voidSigilTex;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 512;
  paintRuneRing(canvas.getContext("2d"), 512);
  voidSigilTex = new THREE.CanvasTexture(canvas);
  voidSigilTex.colorSpace = THREE.SRGBColorSpace;
  return voidSigilTex;
}

// 작은 블랙홀 — 검은 핵의 가장자리가 빛나고(카메라 쪽 각도로 계산), 그 둘레를 광자 고리가 늘 카메라를 보며 두른다.
// 기울어진 강착원반 두 겹이 서로 반대로 돈다. 공허 수류탄이 손에 들고 있는 구슬이다.
const SINGULARITY_RIM = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  uniforms: { heat: { value: 0 } },
  vertexShader: `
    varying vec3 vNormal;
    varying vec3 vView;
    void main() {
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      vNormal = normalize(normalMatrix * normal);
      vView = normalize(-mv.xyz);
      gl_Position = projectionMatrix * mv;
    }`,
  fragmentShader: `
    uniform float heat;
    varying vec3 vNormal;
    varying vec3 vView;
    void main() {
      float edge = 1.0 - abs(dot(normalize(vNormal), normalize(vView)));
      float rim = pow(edge, 3.2) * (1.1 + heat);
      vec3 color = mix(vec3(0.42, 0.14, 1.0), vec3(1.0, 0.92, 1.0), pow(edge, 7.0));
      gl_FragColor = vec4(color * rim, rim);
    }`,
});
let photonTex = null;
function photonRingTexture() {
  if (photonTex) return photonTex;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  const c = canvas.getContext("2d");
  const grad = c.createRadialGradient(128, 128, 0, 128, 128, 128);
  grad.addColorStop(0.3, "rgba(170,90,255,0)");
  grad.addColorStop(0.4, "rgba(170,90,255,0.32)");
  grad.addColorStop(0.46, "rgba(255,240,255,1)");
  grad.addColorStop(0.5, "rgba(200,130,255,0.5)");
  grad.addColorStop(0.72, "rgba(110,40,230,0.14)");
  grad.addColorStop(1, "rgba(80,20,200,0)");
  c.fillStyle = grad;
  c.fillRect(0, 0, 256, 256);
  photonTex = new THREE.CanvasTexture(canvas);
  photonTex.colorSpace = THREE.SRGBColorSpace;
  return photonTex;
}
function singularity(radius) {
  const group = new THREE.Group();
  voidHaloTex ??= softPuffTexture();
  const corona = new THREE.Sprite(new THREE.SpriteMaterial({
    map: voidHaloTex, color: 0x6a22ff, opacity: 0.8, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  corona.scale.setScalar(radius * 7);
  corona.renderOrder = -2;
  group.add(corona);
  const additive = { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending };
  const diskBack = new THREE.Mesh(new THREE.PlaneGeometry(radius * 6.4, radius * 6.4), new THREE.MeshBasicMaterial({ map: voidDiskTexture(), opacity: 0.55, ...additive }));
  const diskFront = new THREE.Mesh(new THREE.PlaneGeometry(radius * 4.2, radius * 4.2), new THREE.MeshBasicMaterial({ map: voidDiskTexture(), ...additive }));
  for (const disk of [diskBack, diskFront]) {
    disk.rotation.x = 1.25;
    group.add(disk);
  }
  const lens = new THREE.Sprite(new THREE.SpriteMaterial({
    map: photonRingTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  lens.scale.setScalar(radius * 4.4);
  lens.renderOrder = -1;
  group.add(lens);
  group.add(new THREE.Mesh(new THREE.SphereGeometry(radius, 36, 26), VOID_CORE));
  const rim = new THREE.Mesh(new THREE.SphereGeometry(radius * 1.03, 36, 26), SINGULARITY_RIM);
  group.add(rim);
  let t = 0;
  function animate(dt, heat = 0) {
    t += dt;
    diskFront.rotation.z -= dt * 3.1;
    diskBack.rotation.z += dt * 1.4;
    corona.material.opacity = 0.62 + Math.sin(t * 2.2) * 0.16 + heat * 0.3;
    lens.scale.setScalar(radius * (4.4 + Math.sin(t * 3.1) * 0.08));
    SINGULARITY_RIM.uniforms.heat.value = heat;
  }
  return { group, animate };
}

function makeVoidGrenade() {
  const g = new THREE.Group();
  const arm = new THREE.Group();
  g.add(arm);

  // 위를 향한 손바닥 — 깎은 손(받쳐 든 자세)을 뒤집어 손가락이 구슬을 받치듯 살짝 올라오게 둔다. 손바닥 가운데가 예전 자리
  // (0, -0.07, -0.06)에 온다. 화면 가까이 있어 실제 손의 1.55배.
  const hand = handTemplate("offer", () => {
    const g = new THREE.Group();
    const canon = sculptedArm("offer", { sleeveFrom: 0.07, sleeveTo: 0.2, sleeveR: 0.042, sleeveRy: 0.86 });
    canon.rotation.set(0.18, 0, Math.PI);
    canon.scale.setScalar(1.55);
    canon.position.set(0, -0.07, -0.06);
    g.add(canon);
    return g;
  });
  hand.userData.isHand = true;
  arm.add(hand);

  // 손바닥 위의 룬진 — 손과 함께 움직이고, 끌어당기면 빨리 돈다.
  const sigilMat = new THREE.MeshBasicMaterial({
    map: voidSigilTexture(), color: 0xc98bff, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
  });
  const sigil = new THREE.Mesh(new THREE.RingGeometry(0.03, 0.098, 64), sigilMat);
  sigil.rotation.x = -Math.PI / 2;
  sigil.position.set(0, -0.042, -0.095);
  sigil.userData.reloadProp = true;
  arm.add(sigil);

  // 구슬은 팔과 따로 움직인다 — 손을 떠나면 팔은 돌아오고 구슬은 앞으로 간다.
  const orbHolder = new THREE.Group();
  g.add(orbHolder);
  const orb = singularity(0.05);
  orbHolder.add(orb.group);
  // 삼중 고리 — 빛이 박힌 흑요석 띠 셋이 자이로스코프처럼 서로 다른 축으로 돌며 핵을 가둔다.
  const gyro = [[0.096, 0.0065], [0.111, 0.0055], [0.126, 0.0045]].map(([radius, half], n) => {
    const pivot = new THREE.Group();
    pivot.add(lathe([
      [radius - 0.0035, -half], [radius, -half, true], [radius, half, true], [radius - 0.0035, half],
    ], VOID_TRIM, { seg: 64 }));
    pivot.add(lathe([[radius - 0.0035, -half], [radius - 0.0035, half]], VOID_SHELL, { seg: 64 }));
    pivot.add(ring(radius + 0.0002, 0.0011, VOID_GLOW, { seg: 72, tubeSeg: 5 }));
    for (let i = 0; i < 3; i++) { // 띠에 박힌 작은 결정
      const a = (i / 3) * Math.PI * 2 + n;
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.0062), VOID_GLOW);
      gem.position.set(Math.cos(a) * (radius + 0.002), Math.sin(a) * (radius + 0.002), 0);
      pivot.add(gem);
    }
    orbHolder.add(pivot);
    return pivot;
  });
  // 원반을 따라 도는 결정 조각.
  const shardMat = new THREE.MeshStandardMaterial({
    color: 0x8a5ae8, emissive: 0x6a2ee0, emissiveIntensity: 0.8, roughness: 0.25, metalness: 0.2, flatShading: true,
  });
  const shardGeo = new THREE.OctahedronGeometry(0.0075);
  const shardRing = new THREE.Group();
  shardRing.rotation.x = 1.25;
  orbHolder.add(shardRing);
  const shards = Array.from({ length: 8 }, (_, i) => {
    const mesh = new THREE.Mesh(shardGeo, shardMat);
    mesh.scale.set(0.7, 1.5, 0.7);
    shardRing.add(mesh);
    return { mesh, r: 0.14 + (i % 3) * 0.012, a: (i / 8) * Math.PI * 2, speed: 1.3 - (i % 3) * 0.25 };
  });
  // 핵에서 고리로 튀는 번개 — 몇 프레임마다 모양이 바뀐다.
  const arcMat = new THREE.LineBasicMaterial({ color: 0xe6ccff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  const arcs = [0, 1, 2].map(() => {
    const line = new THREE.Line(new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(new Float32Array(7 * 3), 3)), arcMat);
    line.frustumCulled = false;
    line.visible = false;
    line.userData.reloadProp = true;
    orbHolder.add(line);
    return line;
  });
  let arcClock = 0;
  function strikeArc(line, chance) {
    line.visible = Math.random() < chance;
    if (!line.visible) return;
    const a = Math.random() * Math.PI * 2;
    const tiltY = (Math.random() - 0.5) * 1.6;
    const pos = line.geometry.getAttribute("position");
    for (let i = 0; i < 7; i++) {
      const r = 0.05 + (i / 6) * 0.08;
      const jag = i && i < 6 ? 0.012 : 0;
      pos.setXYZ(i,
        Math.cos(a + i * 0.12) * r + (Math.random() - 0.5) * jag,
        Math.sin(a + i * 0.12) * r * 0.7 + tiltY * r * 0.5 + (Math.random() - 0.5) * jag,
        Math.sin(a * 1.7 + i * 0.12) * r * 0.6 + (Math.random() - 0.5) * jag);
    }
    pos.needsUpdate = true;
  }
  // 원반으로 빨려 드는 빛.
  const spiral = voidWisps(orbHolder, 12, (out, k, seed) => {
    const r = 0.17 * (1 - k) + 0.05;
    const a = seed + k * 9;
    const c = Math.cos(a) * r;
    const s = Math.sin(a) * r;
    out.set(c, s * Math.cos(1.25), s * Math.sin(1.25));
  });

  const motes = Array.from({ length: 22 }, (_, i) => fxSprite(g, i % 4 ? 0xb06bff : 0xffffff));
  const wave = fxRing(g, 0xe6ccff, 0.95);
  const waveWide = fxRing(g, 0xb06bff, 0.975);
  const flash = fxSprite(g, 0xc98bff);
  // 던질 때 사방으로 튀는 빛.
  const sparks = Array.from({ length: 14 }, (_, i) => ({
    sprite: fxSprite(g, i % 3 ? 0xc98bff : 0xffffff), vel: new THREE.Vector3(), t: 1,
  }));

  const PALM = new THREE.Vector3(0, 0.03, -0.09);
  const THROW = 0.42; // 내지르고 돌아오기까지(초)
  const REFORM = 0.5; // 새 구슬이 뭉치는 시간
  let windup = 0;
  let throwT = -1; // 0 이상이면 던지는 중(진행도)
  let reform = 1;
  let spin = 0;
  const palmAt = new THREE.Vector3();
  const pushAt = new THREE.Vector3();

  function setChargeAmount(ratio) {
    if (throwT >= 0) return;
    windup = Math.max(windup, Math.min(1, ratio));
  }
  function onRelease() {
    throwT = 0;
    pushAt.copy(palmAt);
    for (const s of sparks) {
      s.t = 0;
      s.sprite.position.copy(palmAt);
      s.sprite.position.z -= 0.1;
      s.vel.set(Math.random() - 0.5, Math.random() - 0.5, -Math.random() * 0.7).normalize().multiplyScalar(0.8 + Math.random() * 1.1);
    }
  }
  function holdOrb(size) {
    orbHolder.position.copy(palmAt);
    orbHolder.scale.setScalar(Math.max(0.001, size));
  }

  function animate(dt) {
    spin += dt * (2 + windup * 9);
    orb.animate(dt * (1 + windup * 3), windup);
    spiral(dt * (1 + windup * 2.5));
    // 고리 — 평소엔 느긋하게 서로 다른 축으로 돌고, 끌어당길수록 빨라지며 한 평면으로 조여 든다.
    const lock = windup * windup;
    gyro[0].rotation.set(spin * 0.9 * (1 - lock) + 1.25 * lock, spin * 0.5 * (1 - lock), spin * 1.2);
    gyro[1].rotation.set(-spin * 0.6 * (1 - lock) + 1.25 * lock, spin * 1.1 * (1 - lock), -spin * 0.8);
    gyro[2].rotation.set(0.5 * (1 - lock) + 1.25 * lock, spin * 0.75 * (1 - lock), spin * 0.6);
    shardRing.rotation.y = Math.sin(spin * 0.2) * 0.1;
    for (const s of shards) {
      s.a += dt * s.speed * (1 + windup * 4);
      const r = s.r * (1 - windup * 0.34);
      s.mesh.position.set(Math.cos(s.a) * r, Math.sin(s.a) * r, Math.sin(s.a * 3) * 0.006);
      s.mesh.rotation.y += dt * 3;
    }
    sigil.rotation.z = spin * 0.5;
    sigilMat.opacity = 0.55 + windup * 0.45 + Math.sin(spin * 0.8) * 0.1;
    sigil.scale.setScalar(1 + windup * 0.3);
    arcClock -= dt;
    if (arcClock <= 0) {
      arcClock = 0.07;
      for (const line of arcs) strikeArc(line, 0.16 + windup * 0.7);
    }
    for (const s of sparks) {
      if (s.t >= 1) continue;
      s.t = Math.min(1, s.t + dt / 0.42);
      s.sprite.visible = s.t < 1;
      s.sprite.position.addScaledVector(s.vel, dt);
      s.sprite.scale.setScalar(0.024 * (1 - s.t) + 0.003);
      s.sprite.material.opacity = 1 - s.t * s.t;
    }

    let gathering = false;
    if (throwT >= 0) {
      throwT += dt / THROW;
      if (throwT >= 1) {
        throwT = -1;
        windup = 0;
        reform = 0;
        wave.visible = waveWide.visible = flash.visible = false;
      } else {
        const p = throwT;
        const push = p < 0.3 ? fxBack(p / 0.3) : 1 - fxRamp(p, 0.42, 1) ** 2;
        // 끌어당긴 자리에서 손바닥을 앞으로 내지른다 — 손목을 세워 손바닥이 앞을 본다.
        arm.position.set(-0.03 + push * -0.09, 0.08 - push * 0.02, 0.16 - push * 0.42);
        arm.rotation.set(-0.5 + push * 1.75, 0.3 - push * 0.42, -0.2 + push * 0.2);
        palmAt.copy(PALM).applyEuler(arm.rotation).add(arm.position);
        // 구슬은 손을 떠나 앞으로 빨라지며 멀어진다. 그 뒤는 월드에 뜬 진짜 수류탄이 이어받는다.
        const away = fxRamp(p, 0.1, 0.62);
        orbHolder.visible = away < 1;
        if (orbHolder.visible) {
          orbHolder.position.copy(pushAt).lerp(palmAt, Math.min(1, p / 0.1));
          orbHolder.position.z -= away * away * 3.2;
          orbHolder.position.y += away * 0.2;
          orbHolder.scale.setScalar(1.5 - away * 0.3);
        }
        const out = fxRamp(p, 0.14, 0.7);
        wave.visible = out > 0 && out < 1;
        if (wave.visible) {
          wave.position.copy(palmAt).setZ(palmAt.z - 0.16);
          wave.scale.setScalar(0.05 + (1 - (1 - out) ** 2) * 0.36);
          wave.material.opacity = (1 - out) * 0.9;
        }
        const outWide = fxRamp(p, 0.1, 0.85);
        waveWide.visible = outWide > 0 && outWide < 1;
        if (waveWide.visible) {
          waveWide.position.copy(palmAt).setZ(palmAt.z - 0.2);
          waveWide.scale.setScalar(0.04 + (1 - (1 - outWide) ** 3) * 0.58);
          waveWide.material.opacity = (1 - outWide) * 0.6;
        }
        const burst = Math.sin(fxRamp(p, 0.06, 0.4) * Math.PI);
        flash.visible = burst > 0;
        if (flash.visible) {
          flash.position.copy(palmAt).setZ(palmAt.z - 0.14);
          flash.scale.setScalar(0.06 + burst * 0.28);
          flash.material.opacity = burst * 0.8;
        }
        for (const mote of motes) mote.visible = false;
        return;
      }
    }

    // 끌어당긴 자세 — 팔이 뒤·위로 가고 손바닥이 몸쪽으로 말린다. 떼지 않고 그치면 천천히 풀린다.
    if (windup > 0 && !(g.userData.holding)) windup = Math.max(0, windup - dt * 4);
    g.userData.holding = false;
    const w = windup;
    arm.position.set(-w * 0.03, w * 0.08, w * 0.16);
    arm.rotation.set(-w * 0.5, w * 0.3, -w * 0.2);
    palmAt.copy(PALM).applyEuler(arm.rotation).add(arm.position);
    palmAt.y += Math.sin(spin * 0.6) * 0.004; // 손바닥 위에서 살짝 떠 있다

    if (reform < 1) reform = Math.min(1, reform + dt / REFORM);
    orbHolder.visible = true;
    holdOrb(fxBack(reform) * (1 + w * 0.5));
    gathering = w > 0.04;
    motes.forEach((mote, i) => {
      mote.visible = gathering;
      if (!gathering) return;
      const k = (spin * 0.16 + i / motes.length) % 1;
      const r = 0.3 * (1 - k) + 0.05;
      const a = i * 2.4 + k * 6.5;
      mote.position.set(palmAt.x + Math.cos(a) * r, palmAt.y + Math.sin(a) * r * 0.8, palmAt.z + Math.sin(a * 0.7) * r * 0.5);
      mote.scale.setScalar(0.008 + k * 0.012);
      mote.material.opacity = Math.min(1, k * 3) * w;
    });
  }

  function reset() {
    throwT = -1;
    windup = 0;
    reform = 1;
    arm.position.set(0, 0, 0);
    arm.rotation.set(0, 0, 0);
    palmAt.copy(PALM);
    holdOrb(1);
    orbHolder.visible = true;
    for (const fx of [...motes, wave, waveWide, flash]) fx.visible = false;
    for (const s of sparks) {
      s.t = 1;
      s.sprite.visible = false;
    }
  }

  reset();
  return {
    group: g, muzzleZ: null, onRelease, animate, reset,
    setChargeAmount(ratio) {
      setChargeAmount(ratio);
      if (ratio > 0) g.userData.holding = true;
    },
  };
}

// 주먹 — **두 손**(사용자 요청 — "주먹은 1개말고 2개. 휘두르는것 까지"). 오른손은 늘 있던 자리, 왼손은 화면 왼쪽에 거울상으로
// 선다(scale.x = -1 — 엄지가 안쪽을 본다). 쏠(휘두를) 때마다 오른손 · 왼손이 번갈아 앞으로 내지른다: 살짝 끌어당겼다가(준비)
// 가운데를 향해 비틀며 뻗고(코르크 스크루 — 주먹이 안쪽으로 돈다) 천천히 돌아온다. 가만히 있을 때는 두 주먹이 숨 쉬듯
// 엇갈려 까딱인다(가드 자세). 공통 반동(recoilKick)은 작게 둬서 무기 전체가 뒤로 튀는 대신 주먹 자체가 나가는 게 보이게 한다.
function makeFistMesh() {
  // 꽉 쥔 주먹(깎은 손, 오른손 — 엄지가 안쪽 -X를 본다). 화면 가까이 있어 실제 손의 1.8배로 둔다. 앞으로 나온 주먹 관절 면이
  // 예전 자리(z -0.17 언저리)에 오게 옮긴다. 손목에는 붕대 두 줄을 감는다.
  return handTemplate("fist", () => {
    const fist = new THREE.Group();
    const canon = sculptedArm("fist", { sleeveFrom: 0.104, sleeveTo: 0.27, sleeveR: 0.04, sleeveRy: 0.9 });
    for (const bz of [0.074, 0.091]) {
      const wrap = new THREE.Mesh(new THREE.TorusGeometry(0.0275, 0.0038, 8, 28), CASE_WHITE);
      wrap.scale.set(1, 0.74, 1);
      wrap.position.set(0, -0.0015, bz);
      canon.add(wrap);
    }
    canon.scale.setScalar(1.8);
    canon.position.z = -0.085;
    fist.add(canon);
    return fist;
  });
}

function makeFist() {
  const g = new THREE.Group();
  // 두 손의 쉬는 자리 · 기울기. 왼손은 오른손(무기 자리)에서 화면 왼쪽으로 0.5 떨어져 거울상으로 선다. 둘 다 가운데를 조금 본다.
  const hands = [
    { side: 1, rest: new THREE.Vector3(0.0, 0, 0), restRot: new THREE.Euler(0.04, 0.1, 0) },
    { side: -1, rest: new THREE.Vector3(-0.5, -0.01, 0.02), restRot: new THREE.Euler(0.04, -0.1, 0) },
  ];
  for (const h of hands) {
    h.group = makeFistMesh();
    if (h.side < 0) h.group.scale.x = -1;
    h.group.position.copy(h.rest);
    h.group.rotation.copy(h.restRot);
    h.punch = -1; // 내지르는 중이면 0→1 진행, 아니면 -1
    g.add(h.group);
  }

  const PUNCH_TIME = 0.3; // 한 번 내지르고 돌아오기까지(주먹의 fireDelay 0.5초보다 짧다 — 다음 주먹 전에 돌아와 있다)
  let next = 0; // 다음에 나갈 손(0 오른손 · 1 왼손)
  let t = 0;

  const easeOut = (x) => 1 - (1 - x) * (1 - x);
  const easeInOut = (x) => (x < 0.5 ? 2 * x * x : 1 - (-2 * x + 2) ** 2 / 2);
  // 진행 p(0~1) → 내지른 정도(-0.12 끌어당김 … 1 끝까지 뻗음 … 0 제자리).
  function reach(p) {
    if (p < 0.18) return -0.12 * easeOut(p / 0.18);
    if (p < 0.42) return -0.12 + 1.12 * easeOut((p - 0.18) / 0.24);
    return 1 - easeInOut((p - 0.42) / 0.58);
  }

  function onRelease() {
    const h = hands[next];
    h.punch = 0;
    next = 1 - next;
  }

  function animate(dt) {
    t += dt;
    hands.forEach((h, i) => {
      // 가드 자세 — 두 주먹이 엇갈려 아주 조금 오르내린다.
      const sway = Math.sin(t * 2.2 + i * Math.PI) * 0.006;
      let k = 0;
      if (h.punch >= 0) {
        h.punch += dt / PUNCH_TIME;
        if (h.punch >= 1) h.punch = -1;
        else k = reach(h.punch);
      }
      // 앞(-z)으로 0.3 뻗고, 가운데로 0.11 모이고, 조금 올라간다. 주먹은 안쪽으로 비틀린다.
      h.group.position.set(
        h.rest.x - h.side * 0.11 * Math.max(0, k),
        h.rest.y + 0.035 * k + sway,
        h.rest.z - 0.3 * k,
      );
      h.group.rotation.set(
        h.restRot.x - 0.12 * k,
        h.restRot.y + h.side * 0.18 * Math.max(0, k),
        h.restRot.z - h.side * 0.55 * Math.max(0, k),
      );
    });
  }

  function reset() {
    for (const h of hands) {
      h.punch = -1;
      h.group.position.copy(h.rest);
      h.group.rotation.copy(h.restRot);
    }
    next = 0;
  }

  return { group: g, muzzleZ: null, recoilKick: 0.15, onRelease, animate, reset };
}

// 스토퍼(사용자 요청 — "맞추면 상대를 1.75초 동안 제자리에 묶어놓을 수 있는 무기" → "던지는거야" → "이름을 '스토퍼'로" → "밧줄 던지는
// 건데?" · "밧줄이 보여야지" → "아니 밧줄을 잡아서 던지는 거야", 0. 설계/5. 아이템/총기류/3. 3번 슬롯 (유틸리티).md "스토퍼") — 올가미
// 밧줄. 손에는 삼베 밧줄을 감아 쥔 뭉치가 있고, 거기서 이어진 올가미 고리가 손 옆에 늘어져 흔들린다. 누르는 동안(겨누기) 팔을 들어
// **머리 위에서 올가미를 빙빙 돌리고**, 떼면 팔을 앞으로 휘두르며 올가미를 내던진다 — 손의 올가미는 사라지고(세상 쪽에서 main.js의
// updateLassos가 쥔 손부터 뻗어 나가는 밧줄을 그린다) 밧줄을 거둬들이는 시간(LASSO_BACK_SHOW)이 지나면 다시 손 옆에 늘어진다.
// 밧줄 결 무늬는 stopperFx.js의 ropeMaterial을 같이 쓴다.
// 올가미 틀 — 손 · 감아 쥔 뭉치 · 올가미 · 손에서 올가미로 이어진 밧줄과, 돌리기 · 던지기 · 거둬들이기 동작. 스토퍼와 스킨들이 같이
// 쓰고 겉모습만 넘긴다:
//   coil(group)      감아 쥔 뭉치를 채운다(손이 쥔 자리에 놓인다).
//   noose(group)     올가미를 채우고, 밧줄이 이어지는 자리(매듭)를 돌려준다.
//   leadMat · leadR  손에서 매듭까지 이어진 밧줄 한 토막의 재질 · 굵기.
//   lead(arm)        그 토막을 원기둥 대신 직접 놓는다 — { place(from, to), setVisible(on) }(공허 사슬은 고리를 엮는다).
//   extra(parts)     스킨의 움직임 — { tick(dt, state), onRelease(), onDraw(), reset() }. tick은 올가미를 놓은 뒤 · 밧줄을 잇기 전에
//                    불려서 올가미 크기 · 자세를 더 바꿀 수 있다.
function lassoRig({ coil, noose: buildNoose, leadMat, leadR = 0.009, lead: customLead = null, extra = null }) {
  const g = new THREE.Group();
  const arm = new THREE.Group(); // 팔 전체 — 겨누기 · 던지기 때 함께 움직인다

  // 감아 쥔 뭉치 — 면이 거의 카메라를 보게 둔다(옆으로 세우면 선 하나로만 보인다).
  const coilGroup = new THREE.Group();
  coilGroup.position.set(0.0, 0.085, -0.13);
  coilGroup.rotation.set(0.32, -0.45, 0.08);
  coil(coilGroup);
  arm.add(coilGroup);

  // 손 — 수류탄과 같은 느슨한 주먹.
  const hand = cupHand();
  hand.userData.isHand = true; // 상점 미리보기는 손을 떼고 밧줄만 보여 준다
  arm.add(hand);

  // 올가미 — 손에서 매듭까지는 한 줄(lead)이 매 프레임 두 점 사이에 놓인다.
  const noose = new THREE.Group();
  const knotAt = buildNoose(noose);
  arm.add(noose);
  const lead = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 7, 1, true), leadMat);
  arm.add(lead);
  const own = customLead?.(arm);
  const GRIP = new THREE.Vector3(-0.03, 0.03, -0.14); // 밧줄이 손에서 나오는 자리
  const UP = new THREE.Vector3(0, 1, 0);
  const _a = new THREE.Vector3();
  const _d = new THREE.Vector3();
  function placeLead(from, to) {
    if (own) {
      own.place(from, to);
      return;
    }
    _d.subVectors(to, from);
    const len = _d.length();
    lead.position.copy(from).addScaledVector(_d, 0.5);
    lead.quaternion.setFromUnitVectors(UP, _d.multiplyScalar(1 / Math.max(1e-5, len)));
    lead.scale.set(leadR, len, leadR);
  }

  const LASSO_BACK_SHOW = 0.55; // 던진 뒤 올가미가 다시 손에 보일 때까지(세상 쪽 밧줄이 뻗었다 돌아오는 시간쯤)
  let windup = 0; // 0=평소, 1=팔을 다 든 채 돌리는 중
  let throwT = -1; // 0 이상이면 던지는 중(진행도)
  let hidden = 0; // 남은 숨김 시간
  let time = 0;
  let spin = 0;
  const fx = extra?.({ g, arm, coil: coilGroup, noose }) ?? {};

  function setChargeAmount(ratio) {
    if (throwT >= 0) return;
    windup = Math.max(0, Math.min(1, ratio));
  }
  function onRelease() {
    throwT = 0;
    hidden = LASSO_BACK_SHOW;
    fx.onRelease?.();
  }

  function pose() {
    if (throwT >= 0) {
      // 들어 올린 자리에서 앞으로 쭉 뻗었다가(0~0.45) 천천히 돌아온다(0.45~1) — 수류탄 던지기와 같은 궤적.
      const p = throwT;
      const swing = p < 0.45 ? p / 0.45 : 1 - (p - 0.45) / 0.55;
      arm.position.set(-0.04 + swing * 0.04, 0.1 - swing * 0.26, 0.18 - swing * 0.5);
      arm.rotation.set(-0.9 + swing * 1.7, 0.25 - swing * 0.25, 0);
      return;
    }
    // 겨누기 — 팔을 들어 올린다(올가미를 머리 위로).
    arm.position.set(-windup * 0.02, windup * 0.13, windup * 0.06);
    arm.rotation.set(-windup * 0.35, windup * 0.15, 0);
  }

  function animate(dt) {
    time += dt;
    hidden = Math.max(0, hidden - dt);
    if (throwT >= 0) {
      throwT += dt / 0.36;
      if (throwT >= 1) {
        throwT = -1;
        windup = 0;
      }
    }
    pose();
    const show = hidden <= 0;
    noose.visible = show;
    lead.visible = show && !own;
    own?.setVisible(show);
    if (show) {
      if (windup > 0.05) {
        // 머리 위에서 빙빙 — 고리를 눕혀 손 위에서 원을 그리며 돈다. 밧줄은 손에서 고리 가장자리(매듭)로 이어진다.
        spin += dt * (8 + windup * 10);
        const r = 0.05 + windup * 0.06;
        noose.position.set(GRIP.x + Math.cos(spin) * r, GRIP.y + 0.1 + windup * 0.08, GRIP.z + Math.sin(spin) * r * 0.6);
        noose.rotation.set(Math.PI / 2 - 0.25, 0, spin);
        noose.scale.setScalar(1 + windup * 0.35);
      } else {
        // 손 옆에 늘어져 흔들린다.
        noose.position.set(-0.1 + Math.sin(time * 2.1) * 0.006, -0.06, -0.13 + Math.cos(time * 1.7) * 0.006);
        noose.rotation.set(0.25 + Math.sin(time * 2.1) * 0.08, 0.5, Math.sin(time * 1.6) * 0.12);
        noose.scale.setScalar(1);
      }
    }
    fx.tick?.(dt, { time, windup, throwT, show, spin });
    if (!show) return;
    noose.updateMatrix();
    placeLead(GRIP, _a.copy(knotAt).applyMatrix4(noose.matrix));
  }

  function reset() {
    throwT = -1;
    windup = 0;
    hidden = 0;
    fx.reset?.();
    pose();
  }

  g.add(arm);
  // 만들자마자 평소 자세(손 옆에 늘어진 올가미 + 손에서 이어진 밧줄)로 한 번 놓는다 — 상점 미리보기 · 카드 그림은 animate를 부르지
  // 않아서, 안 놓으면 밧줄 토막이 크기 1짜리 원기둥 그대로 남아 모델 전체를 덮는다.
  animate(0);
  return { group: g, muzzleZ: null, setChargeAmount, onRelease, animate, reset, onDraw: fx.onDraw };
}

function makeLasso() {
  const mat = ropeMaterial(14);
  const knotMat = ropeMaterial(2.5);
  return lassoRig({
    leadMat: mat,
    // 고리 다섯이 조금씩 어긋나게 겹쳐 있고, 한데 묶은 매듭을 손이 쥔다.
    coil(coil) {
      for (let i = 0; i < 5; i++) {
        const loop = new THREE.Mesh(new THREE.TorusGeometry(0.078 - i * 0.003, 0.0105, 8, 32), mat);
        loop.position.set((i - 2) * 0.004, (i - 2) * 0.003, (i - 2) * 0.006);
        loop.rotation.set((i - 2) * 0.06, (i - 2) * 0.1, (i - 2) * 0.05);
        coil.add(loop);
      }
      const tie = new THREE.Mesh(new THREE.TorusGeometry(0.02, 0.009, 6, 14), mat);
      tie.position.set(0, -0.074, 0);
      tie.rotation.y = Math.PI / 2;
      coil.add(tie);
    },
    // 고리 + 매듭(혼다).
    noose(noose) {
      noose.add(new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.0095, 8, 32), mat));
      const honda = new THREE.Mesh(new THREE.SphereGeometry(0.015, 10, 8), knotMat);
      honda.position.set(0, -0.07, 0);
      noose.add(honda);
      return honda.position;
    },
  });
}

// 스토퍼의 "공허 스토퍼" 스킨(영웅, 사용자 요청 — "공허 스토퍼랑 (영웅) 레전드 스토퍼 스킨 만들어줘", 뒤에 "너무 대충 만들었는데" — 처음엔
// 결 무늬를 입힌 고리였다) — 밧줄 대신 흑요석 고리를 하나하나 맞물려 엮은 사슬이다(src/stopperSkins.js). 손에는 사슬이 세 바퀴 똬리를
// 틀고 그 속으로 보랏빛 공허 줄기가 지나며, 손이 쥔 자리는 흑요석 발톱 셋이 문 검은 핵(강착원반이 돈다)과 흑요석 고리로 여미어져
// 있다. 올가미도 사슬 고리이고 안쪽에서 공허 문양이 거꾸로 돌며, 매듭 자리에 발톱이 문 핵, 그 둘레를 흑요석 조각 셋과 빛 둘이 돈다.
// 보라 티끌이 새어 나온다. 돌리면 문양이 빨라지고 밝게 달아오르며, 던지면 손에서 보랏빛 고리가 번진다.
const VOID_LASSO_LINK = 0.024; // 손에 든 사슬 고리 하나의 길이
function voidClasp(parent, coreR, clawS) {
  const core = voidCore(coreR);
  parent.add(core);
  for (let i = 0; i < 3; i++) {
    const claw = new THREE.Mesh(obsidianClawGeometry(), chainMaterial());
    const a = (i / 3) * Math.PI * 2 + Math.PI / 2;
    claw.position.set(Math.cos(a) * coreR, Math.sin(a) * coreR, 0);
    claw.rotation.z = a + Math.PI / 2;
    claw.scale.setScalar(clawS);
    parent.add(claw);
  }
  return core;
}
function makeVoidLasso() {
  return lassoRig({
    leadMat: strandMaterial(),
    // 손에서 매듭까지도 사슬 — 고리를 그때그때 엮는다(빛 줄기는 원기둥 하나).
    lead(arm) {
      const links = new THREE.InstancedMesh(chainLinkGeometry(), chainMaterial(), 40);
      links.count = 0;
      links.frustumCulled = false;
      const strand = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 6, 1, true), strandMaterial());
      arm.add(links, strand);
      const UP = new THREE.Vector3(0, 1, 0);
      const d = new THREE.Vector3();
      return {
        place(from, to) {
          links.count = layChain(links, 0, [from, to], VOID_LASSO_LINK * 0.9);
          links.instanceMatrix.needsUpdate = true;
          d.subVectors(to, from);
          const len = d.length();
          strand.position.copy(from).addScaledVector(d, 0.5);
          strand.quaternion.setFromUnitVectors(UP, d.multiplyScalar(1 / Math.max(1e-5, len)));
          strand.scale.set(0.0024, len, 0.0024);
        },
        setVisible(on) { links.visible = strand.visible = on; },
      };
    },
    coil(coil) {
      // 세 바퀴 똬리 — 바퀴마다 조금씩 작아지며 앞으로 쌓인다. 고리를 엮고 그 속으로 빛 줄기를 지나게 한다.
      const pts = Array.from({ length: 151 }, (_, i) => {
        const t = i / 150;
        const a = -Math.PI / 2 + t * Math.PI * 2 * 3;
        const r = 0.078 - t * 0.008;
        return new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, (t - 0.5) * 0.024);
      });
      const links = new THREE.InstancedMesh(chainLinkGeometry(), chainMaterial(), 160);
      links.count = layChain(links, 0, pts, VOID_LASSO_LINK);
      coil.add(links);
      coil.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 150, 0.0022, 5), strandMaterial()));
      // 손이 쥔 자리 — 흑요석 고리가 사슬을 여미고, 발톱 셋이 문 검은 핵이 그 앞에 박혀 있다.
      const clasp = new THREE.Group();
      clasp.position.set(0, -0.08, 0.016);
      clasp.add(new THREE.Mesh(new THREE.TorusGeometry(0.019, 0.0042, 8, 24), VOID_SHELL));
      coil.userData.core = voidClasp(clasp, 0.0085, 0.017);
      coil.add(clasp);
    },
    noose(noose) {
      const links = new THREE.InstancedMesh(chainLinkGeometry(), chainMaterial(), 64);
      links.count = layChain(links, 0, circlePoints(0.07, 96), VOID_LASSO_LINK);
      noose.add(links);
      noose.add(new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.0021, 5, 48), strandMaterial()));
      const sigil = voidSigil(0.06);
      noose.add(sigil);
      noose.userData.sigil = sigil;
      const knot = new THREE.Group();
      knot.position.set(0, -0.07, 0);
      noose.userData.core = voidClasp(knot, 0.011, 0.02);
      noose.add(knot);
      return knot.position;
    },
    extra({ g, arm, coil, noose }) {
      const sigil = noose.userData.sigil;
      const cores = [noose.userData.core, coil.userData.core];
      // 핵 둘레를 도는 흑요석 조각 셋 · 빛 둘.
      const shards = [0, 1, 2].map(() => {
        const sh = new THREE.Mesh(new THREE.OctahedronGeometry(0.0055, 0), chainMaterial());
        sh.scale.set(0.7, 1.5, 0.7);
        noose.add(sh);
        return sh;
      });
      const motes = [0, 1].map(() => {
        const m = glowSprite(0xe6ccff, 0.9);
        m.scale.setScalar(0.011);
        noose.add(m);
        return m;
      });
      // 보라 티끌 — 올가미에서 새어 나와 맴돌다 사라진다(상점 그림에서는 뗀다).
      const wisps = voidWisps(arm, 7, (pos, t, seed) => {
        noose.updateMatrix();
        pos.set(Math.cos(seed + t * 4) * 0.08, -0.07 + t * 0.1, Math.sin(seed + t * 4) * 0.03).applyMatrix4(noose.matrix);
      });
      // 던질 때 손에서 번지는 보랏빛 고리.
      const burst = fxRing(arm, 0xc98bff, 0.8);
      burst.position.set(-0.03, 0.06, -0.2);
      let burstT = -1;
      let t = 0;
      return {
        tick(dt, { windup }) {
          t += dt;
          sigil.rotation.z -= dt * (1.2 + windup * 6);
          sigil.material.opacity = Math.min(0.95, 0.4 + windup * 0.5 + Math.sin(t * 4) * 0.12);
          for (const c of cores) c.userData.animate(dt, t);
          shards.forEach((sh, i) => {
            const a = t * (2.2 + windup * 5) + (i / 3) * Math.PI * 2;
            sh.position.set(Math.cos(a) * 0.026, -0.07 + Math.sin(a) * 0.026, Math.sin(a * 1.3) * 0.006);
            sh.rotation.set(t * 3 + i, t * 2, 0);
          });
          motes.forEach((m, i) => {
            const a = -t * (3 + windup * 6) + i * Math.PI;
            m.position.set(Math.cos(a) * 0.017, -0.07 + Math.sin(a) * 0.017, 0.004);
          });
          wisps(dt);
          if (burstT >= 0) {
            burstT += dt / 0.32;
            burst.visible = burstT < 1;
            burst.scale.setScalar(0.02 + burstT * 0.12);
            burst.material.opacity = (1 - burstT) * 0.9;
            if (burstT >= 1) burstT = -1;
          }
        },
        onRelease() { burstT = 0; },
        reset() { burstT = -1; burst.visible = false; },
      };
    },
  });
}

// 스토퍼의 "드래곤 스토퍼" 스킨(레전드, 사용자 요청 — "공허 스토퍼랑 (영웅) 레전드 스토퍼 스킨 만들어줘", 이름은 설계 결정. 뒤에 "너무
// 대충 만들었는데" — 처음엔 비늘 무늬를 입힌 고리였다) — 밧줄이 살아 있는 용이다(src/stopperSkins.js). 손에는 용의 몸통이 두 바퀴 반
// 똬리를 틀고 꼬리 끝으로 갈수록 가늘어진다 — 등에는 겹친 비늘 판과 금 등가시, 배에는 금빛 배판, 옆구리를 따라 용암빛 핏줄이 흐른다.
// 쥔 자리는 금 띠 둘이 여민다. 올가미는 그 몸통을 용 머리가 물어 만든 고리(우로보로스) — 굽은 금 뿔 · 수염 · 볏 · 이빨 줄 · 세로
// 동공의 눈을 갖춘 머리이고, 고리 둘레로 불꽃이 일렁이며 벌린 입에서 불빛이 새고 불티가 피어오른다. 돌리면 불꽃이 커지고 턱이
// 벌어지며, 던지면 손에서 불길이 확 번진다. 꺼내면 용이 고개를 쳐들어 불을 뿜고 턱을 다문다(0.7초). 드래곤 스나이퍼와 같은 흑적
// 비늘 · 용암빛 · 금 뿔이다.
const DRAGON_LASSO_DRAW = 0.7;
let dragonLassoCoil = null;
let dragonLassoRing = null;
function makeDragonLasso() {
  return lassoRig({
    leadMat: dragonRopeMaterial(1.4),
    leadR: 0.0125,
    coil(coil) {
      dragonLassoCoil ??= (() => {
        const turns = 2.5;
        const pts = Array.from({ length: 121 }, (_, i) => {
          const t = i / 120;
          const a = -Math.PI / 2 + t * Math.PI * 2 * turns;
          const r = 0.079 - t * 0.014;
          return new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, (t - 0.5) * 0.03);
        });
        return dragonBody(pts, (t) => 0.0155 * (1 - t) ** 0.8 + 0.0022, {
          segments: 220, radial: 10, plates: 0.95,
          bellyAt: (t, out) => { // 배는 똬리 안쪽(축)을 본다
            const a = -Math.PI / 2 + t * Math.PI * 2 * turns;
            return out.set(-Math.cos(a), -Math.sin(a), 0);
          },
        });
      })();
      coil.add(dragonLassoCoil.clone());
      for (const x of [-0.012, 0.012]) { // 쥔 자리를 여민 금 띠
        const band = new THREE.Mesh(new THREE.TorusGeometry(0.0195, 0.0042, 8, 22), GOLD);
        band.position.set(x, -0.079, -0.015);
        band.rotation.y = Math.PI / 2;
        coil.add(band);
      }
    },
    noose(noose) {
      dragonLassoRing ??= dragonBody(circlePoints(0.07, 48).slice(0, 48), () => 0.0125, { segments: 96, radial: 10, closed: true, plates: 1.05 });
      const body = dragonLassoRing.clone();
      noose.add(body);
      const head = dragonHead();
      head.rotation.set(0, Math.PI / 2, Math.PI); // 주둥이는 고리를 따라, 정수리는 고리 바깥으로
      head.position.set(0.025, -0.07, 0); // 몸통이 위아래 턱 사이로 지나간다
      head.scale.setScalar(0.068);
      noose.add(head);
      noose.userData.head = head;
      noose.userData.body = body;
      return new THREE.Vector3(0, -0.07, 0);
    },
    extra({ arm, noose }) {
      const head = noose.userData.head;
      const { jaw, eyes } = head.userData;
      // 고리 둘레의 불꽃 — 몸통과 함께 흔들린다.
      const flames = Array.from({ length: 6 }, (_, i) => {
        const f = glowSprite(i % 2 ? 0xff8a24 : 0xffc24a, 0.7);
        const a = (i / 6) * Math.PI * 2;
        f.position.set(Math.cos(a) * 0.085, Math.sin(a) * 0.085, 0);
        noose.userData.body.add(f);
        return f;
      });
      // 벌린 입의 불빛 · 내뿜는 불길(꺼낼 때 · 돌릴 때 크게).
      const mouth = glowSprite(0xff7a1a, 0.8);
      mouth.position.set(0, -0.1, -0.5);
      mouth.scale.setScalar(0.45);
      head.add(mouth);
      const breath = fxSprite(head, 0xffa64a);
      breath.position.set(0, -0.1, -1.4);
      const eyeGlow = eyes.map((eye) => {
        const s = glowSprite(0xffb347, 0.7);
        s.scale.setScalar(0.32);
        eye.add(s);
        return s;
      });
      // 피어오르는 불티 — 올가미에서 위로(상점 그림에서는 뗀다).
      const embers = Array.from({ length: 9 }, (_, i) => {
        const e = fxSprite(arm, i % 3 ? 0xff8a24 : 0xffd27a);
        e.userData.t = i / 9;
        return e;
      });
      // 던질 때 손에서 번지는 불길.
      const blast = fxSprite(arm, 0xff8a24);
      blast.position.set(-0.03, 0.06, -0.22);
      let blastT = -1;
      let drawT = 1;
      let t = 0;
      const _p = new THREE.Vector3();
      return {
        tick(dt, { windup, show }) {
          t += dt;
          if (drawT < 1) drawT = Math.min(1, drawT + dt / DRAGON_LASSO_DRAW);
          // 꺼내기 — 고리가 웅크렸다 펴지고(0~0.35), 고개를 쳐들어 불을 뿜고(0.3~0.8), 턱을 다문다.
          const rise = smoothRamp(drawT, 0, 0.35);
          const roar = drawT < 1 ? smoothRamp(drawT, 0.3, 0.45) * (1 - smoothRamp(drawT, 0.75, 1)) : 0;
          if (show && drawT < 1) noose.scale.multiplyScalar(0.55 + 0.45 * fxBack(rise));
          head.rotation.x = -roar * 0.5;
          jaw.rotation.x = 0.25 + windup * 0.25 + roar * 0.5 + Math.max(0, Math.sin(t * 2.3)) * 0.06;
          breath.visible = roar > 0.02 || windup > 0.6;
          breath.scale.setScalar(0.6 + Math.max(roar * 1.8, (windup - 0.6) * 1.5));
          breath.material.opacity = Math.max(roar * 0.95, (windup - 0.6) * 1.6 * (0.7 + 0.3 * Math.sin(t * 31)));
          const heat = Math.max(windup, roar);
          mouth.material.opacity = 0.5 + heat * 0.45 + Math.sin(t * 11) * 0.1;
          for (const s of eyeGlow) s.material.opacity = 0.45 + heat * 0.5 + Math.sin(t * 3) * 0.1;
          flames.forEach((f, i) => {
            const k = Math.abs(Math.sin(t * 19 + i * 1.9) * Math.sin(t * 6.7 + i));
            f.material.opacity = (0.3 + 0.5 * k) * (0.6 + heat * 0.6);
            f.scale.setScalar((0.012 + 0.014 * k) * (1 + heat * 0.8));
          });
          // 불티는 올가미가 보일 때만 — 손에서 사라졌다가(던진 뒤) 다시 보이면 이어서 오른다.
          noose.updateMatrix();
          embers.forEach((e, i) => {
            e.userData.t = (e.userData.t + dt * (0.9 + heat)) % 1;
            const k = e.userData.t;
            const a = k * 9 + i * 2.2;
            _p.set(Math.cos(a) * 0.06, -0.06 + Math.sin(a) * 0.05, 0).applyMatrix4(noose.matrix);
            e.position.set(_p.x, _p.y + k * 0.09, _p.z);
            e.visible = show;
            e.scale.setScalar(0.012 * (1 - k) + 0.004);
            e.material.opacity = Math.sin(k * Math.PI) * 0.9;
          });
          if (blastT >= 0) {
            blastT += dt / 0.3;
            blast.visible = blastT < 1;
            blast.scale.setScalar(0.04 + blastT * 0.16);
            blast.material.opacity = (1 - blastT) * 0.9;
            if (blastT >= 1) blastT = -1;
          }
        },
        onRelease() { blastT = 0; },
        onDraw() { drawT = 0; },
        reset() { blastT = -1; blast.visible = false; },
      };
    },
  });
}

// "이동속도가 빨라지는" 근접 무기(0. 설계/5. 아이템/총기류/3. 3번 슬롯 (유틸리티).md) —
// 가늘고 긴 칼날 + 손잡이를 쥔 손으로, 뭉툭한 주먹과 뚜렷이 구분되는 실루엣을 준다. 앞으로
// 곧게 뻗은 찌르기 자세를 기본 포즈로 잡았다 — 문서상 핵심이 "앞/뒤 찌르기"이기 때문이다.
// 원뿔 하나였던 칼날을 2D 윤곽 압출로 바꿔, 날 쪽은 얇고 등 쪽은 두꺼운 실제 칼 단면에
// 가깝게 만들고 중앙 홈(피홈)·날밑·감은 손잡이·손잡이 끝 쇠를 더했다.
// ── 칼 뒤찌르기(백스탭) 전용 모션 ─────────────────────────────────────────────────────────────────────────────
// 사용자 요청 — "칼 백스탭 전용 소리와 모션, 모든 스킨에 다 다르게 (스킨 없는 버전에도". 뒤찌르기가 들어간 순간(main.js의 applyDamage →
// viewmodel.onMeleeHit("back")) 손 전체(holder)에 얹어 트는 키프레임이다 — 값은 기본 자세에서 더하는 양(x · y · z 위치, rx · ry · rz
// 회전), 키는 [초, 값, 이징](balisongTrack). shake는 [시작, 끝, 세기] — 그 사이 손이 떨린다. 손목 클립을 따로 가진 스킨(발리송 ·
// 크리스탈 칼 · 달빛 칼)은 모델 안의 자기 클립(각 CLIPS의 backstab)으로 튼다. 스킨마다 동작이 겹치지 않게 잡았다:
//   기본 칼 — 깊이 찔러 90° 비튼 뒤 뽑아낸다         카람빗 — 걸어서 대각선으로 당겨 뜯고, 손가락 고리로 두 바퀴 돌린다(모델)
//   네온 칼 — 찌른 채 손이 떨리며 네온이 과부하로 번쩍이다 위로 튕겨 뽑는다   공허 칼 — 더 깊이 빨려 들어가며 공허가 날로 오그라든 뒤 무겁게 뽑는다
const KNIFE_BACKSTAB = {
  knife: {
    dur: 0.7,
    x: [[0, 0], [0.07, -0.06, "out"], [0.42, -0.06], [0.55, 0.02], [0.7, 0]],
    y: [[0, 0], [0.07, 0.04, "out"], [0.42, 0.04], [0.55, -0.05, "out"], [0.7, 0]],
    z: [[0, 0], [0.07, -0.21, "out"], [0.42, -0.2], [0.55, 0.05, "out"], [0.7, 0]],
    rx: [[0, 0], [0.07, 0.08], [0.42, 0.08], [0.55, -0.28, "out"], [0.7, 0]],
    ry: [[0, 0], [0.07, 0.14], [0.42, 0.14], [0.7, 0]],
    rz: [[0, 0], [0.1, 0], [0.22, -1.55, "out"], [0.42, -1.55], [0.56, 0]],
    shake: [0.12, 0.3, 0.003],
  },
  // 걸어 당긴 뒤(0 ~ 0.24초) 손을 화면 가운데로 들어 올려 고리 돌리기(모델, 0.34 ~ 0.74초)가 잘 보이게 한다.
  karambit: {
    dur: 0.84,
    x: [[0, 0], [0.06, 0.02, "out"], [0.24, -0.12, "out"], [0.4, -0.1], [0.72, -0.08], [0.84, 0]],
    y: [[0, 0], [0.06, 0.08, "out"], [0.24, -0.03, "out"], [0.4, 0.06], [0.72, 0.06], [0.84, 0]],
    z: [[0, 0], [0.06, -0.15, "out"], [0.24, 0], [0.4, -0.03], [0.72, -0.03], [0.84, 0]],
    rx: [[0, 0], [0.06, 0.3], [0.24, -0.45], [0.4, 0.05], [0.84, 0]],
    ry: [[0, 0], [0.24, 0.3], [0.4, 0.36], [0.72, 0.36], [0.84, 0]],
    rz: [[0, 0], [0.06, -0.3], [0.24, 0.55], [0.4, 0], [0.84, 0]],
  },
  neonKnife: {
    dur: 0.74,
    x: [[0, 0], [0.06, -0.06, "out"], [0.4, -0.06], [0.5, -0.03], [0.74, 0]],
    y: [[0, 0], [0.06, 0.03, "out"], [0.4, 0.03], [0.5, 0.1, "out"], [0.74, 0]],
    z: [[0, 0], [0.06, -0.19, "out"], [0.4, -0.18], [0.52, -0.02, "out"], [0.74, 0]],
    rx: [[0, 0], [0.06, 0.06], [0.4, 0.06], [0.5, 0.78, "out"], [0.74, 0]],
    ry: [[0, 0], [0.06, 0.1], [0.74, 0]],
    rz: [[0, 0], [0.4, 0], [0.5, -0.3], [0.74, 0]],
    shake: [0.07, 0.42, 0.006],
  },
  voidKnife: {
    dur: 0.92,
    x: [[0, 0], [0.07, -0.07, "out"], [0.5, -0.09], [0.92, 0]],
    y: [[0, 0], [0.07, 0.03, "out"], [0.5, 0.045], [0.68, -0.035, "out"], [0.92, 0]],
    z: [[0, 0], [0.07, -0.19, "out"], [0.5, -0.28, "in"], [0.68, 0.04, "out"], [0.92, 0]],
    rx: [[0, 0], [0.07, 0.05], [0.5, 0.11], [0.68, -0.22, "out"], [0.92, 0]],
    ry: [[0, 0], [0.07, 0.1], [0.5, 0.16], [0.92, 0]],
    rz: [[0, 0], [0.07, 0], [0.5, 0.55, "in"], [0.68, -0.12], [0.92, 0]],
    shake: [0.1, 0.5, 0.0035],
  },
};

// 칼날 지오메트리 — 등(위)은 곧게 뻗고 날(아래)은 끝에서 올라와 뾰족한 촉에서 만난다. 칼과 네온 칼이 같은
// 윤곽을 쓴다(k로 윤곽을 굵히고, depth는 두께).
function knifeBladeGeometry(depth, k = 1) {
  const blade = new THREE.Shape();
  blade.moveTo(0, 0.022 * k);
  blade.lineTo(0.22, 0.02 * k);
  blade.quadraticCurveTo(0.3, 0.016 * k, 0.34 + (k - 1) * 0.2, 0); // 등에서 촉으로
  blade.quadraticCurveTo(0.28, -0.016 * k, 0.2, -0.021 * k); // 촉에서 날로
  blade.lineTo(0, -0.024 * k);
  blade.lineTo(0, 0.022 * k);
  const geo = new THREE.ExtrudeGeometry(blade, { depth, bevelEnabled: false });
  geo.translate(0, 0, -depth / 2);
  return geo;
}

function makeKnife() {
  const g = new THREE.Group();
  const bladeMat = new THREE.MeshStandardMaterial({ color: 0xc7ccd1, roughness: 0.18, metalness: 0.9 });
  const edgeMat = new THREE.MeshStandardMaterial({ color: 0xe8edf2, roughness: 0.08, metalness: 0.95 });
  const wrapMat = new THREE.MeshStandardMaterial({ color: 0x2b2b2f, roughness: 0.95 });

  const bladeMesh = new THREE.Mesh(knifeBladeGeometry(0.012), bladeMat);
  bladeMesh.rotation.y = Math.PI / 2; // 날 방향(로컬 X)을 앞(-Z)으로
  bladeMesh.position.set(0, -0.01, -0.06);
  g.add(bladeMesh);

  g.add(box(0.004, 0.012, 0.24, edgeMat, 0, -0.03, -0.17)); // 날 선(아래쪽 밝은 띠)
  g.add(box(0.014, 0.008, 0.19, BLUED, 0, -0.008, -0.16)); // 중앙 홈(피홈)
  g.add(box(0.038, 0.05, 0.016, STEEL, 0, -0.01, -0.035)); // 날밑(가드)

  // 감은 손잡이 — 짧은 띠를 여러 겹 둘러 감은 가죽처럼 보이게 한다.
  g.add(cyl(0.015, 0.016, 0.1, wrapMat, { y: -0.01, z: 0.06, seg: 16 }));
  for (let i = 0; i < 6; i++) {
    const w = ring(0.017, 0.005, DARK, { y: -0.01, z: 0.02 + i * 0.016, seg: 14 });
    w.rotation.y = 0.3;
    g.add(w);
  }
  g.add(cyl(0.018, 0.018, 0.016, STEEL, { y: -0.01, z: 0.115, seg: 16 })); // 손잡이 끝 쇠

  for (let i = 0; i < 5; i++) {
    g.add(box(0.016, 0.004, 0.008, BLUED, 0, 0.012, -0.055 - i * 0.014)); // 날등 지밍(엄지 홈)
  }

  g.add(makeHand(0, -0.04, 0.12, 0.18)); // 칼자루를 쥔 손
  return { group: g, muzzleZ: null, backstab: KNIFE_BACKSTAB.knife }; // 근접 무기라 총구 화염 없음
}

// 칼의 "네온 칼" 스킨 — 윤곽은 칼과 같고, 날이 분홍 네온관처럼 빛난다. 흰 심 + 분홍 날 + 둘레의 번짐 세 겹이고,
// 숨 쉬듯 밝아졌다 어두워진다. 쥐는 자리는 칼과 같다.
function makeNeonKnife() {
  const g = new THREE.Group();
  const layer = (geo, mat) => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.rotation.y = Math.PI / 2;
    mesh.position.set(0, -0.01, -0.06);
    g.add(mesh);
    return mesh;
  };
  layer(knifeBladeGeometry(0.01), NEON_PINK);
  layer(knifeBladeGeometry(0.003, 0.56), NEON_CORE).position.x = 0.0044;
  layer(knifeBladeGeometry(0.003, 0.56), NEON_CORE).position.x = -0.0044;
  const halo = layer(knifeBladeGeometry(0.03, 1.7), NEON_HALO);
  g.add(box(0.044, 0.056, 0.018, CALC_BODY, 0, -0.01, -0.035)); // 날밑
  g.add(box(0.046, 0.006, 0.02, NEON_CYAN, 0, 0.012, -0.035));
  g.add(box(0.046, 0.006, 0.02, NEON_CYAN, 0, -0.032, -0.035));
  g.add(cyl(0.015, 0.016, 0.1, CALC_BODY, { y: -0.01, z: 0.06, seg: 16 })); // 손잡이
  for (let i = 0; i < 3; i++) g.add(ring(0.0165, 0.0028, NEON_CYAN, { y: -0.01, z: 0.03 + i * 0.03, seg: 16 }));
  g.add(cyl(0.018, 0.018, 0.016, CALC_BODY, { y: -0.01, z: 0.115, seg: 16 }));
  g.add(makeHand(0, -0.04, 0.12, 0.18));
  // 뒤찌르기 — 찌른 채 네온이 과부하로 깜빡이며 번지고(0.07 ~ 0.42초), 위로 튕겨 뽑을 때 날끝에서 분홍 빛이 터진다.
  const flash = fxSprite(g, 0xff5fd2);
  const TIP = new THREE.Vector3(0, -0.01, -0.39);
  let phase = 0;
  let overload = 1; // 뒤찌르기 뒤 지난 시간(초) — 1 이상이면 끝났다
  function onHit(kind) {
    if (kind === "back") overload = 0;
  }
  function animate(dt) {
    phase += dt * 3.2;
    let surge = 0;
    let strobe = 0;
    if (overload < 1) {
      overload = Math.min(1, overload + dt);
      surge = smoothRamp(overload, 0.04, 0.12) * (1 - smoothRamp(overload, 0.42, 0.7));
      strobe = overload < 0.42 && Math.sin(overload * 95) > 0 ? 1 : 0;
      const burst = fxRamp(overload, 0.46, 0.7);
      flash.visible = burst > 0 && burst < 1;
      if (flash.visible) {
        flash.position.copy(TIP);
        flash.scale.setScalar(0.06 + burst * 0.22);
        flash.material.opacity = (1 - burst) * 0.9;
      }
    } else {
      flash.visible = false;
    }
    halo.scale.setScalar(1 + Math.sin(phase) * 0.05 + surge * (0.9 + strobe * 0.5));
    NEON_HALO.opacity = 0.2 + Math.sin(phase * 1.7) * 0.06 + surge * (0.35 + strobe * 0.3);
  }
  return { group: g, muzzleZ: null, animate, onHit, backstab: KNIFE_BACKSTAB.neonKnife };
}

// 전용 재장전 이펙트의 공용 재료 — 가산 혼합 빛 입자와 퍼지는 고리. 상점 그림에서는 뗀다.
let fxGlowTex = null;
function fxSprite(parent, color) {
  fxGlowTex ??= softPuffTexture();
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
    map: fxGlowTex, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  sprite.visible = false;
  sprite.userData.reloadProp = true;
  parent.add(sprite);
  return sprite;
}
function fxRing(parent, color, inner = 0.86) {
  const mesh = new THREE.Mesh(new THREE.RingGeometry(inner, 1, 56), new THREE.MeshBasicMaterial({
    color, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
  }));
  mesh.visible = false;
  mesh.userData.reloadProp = true;
  parent.add(mesh);
  return mesh;
}
const fxRamp = (p, from, to) => Math.min(1, Math.max(0, (p - from) / (to - from)));
const fxBack = (x) => 1 + 2.7 * (x - 1) ** 3 + 1.7 * (x - 1) ** 2; // 살짝 넘쳤다가 제자리로 — 펼쳐지는 동작에 쓴다
const smoothRamp = (p, from, to) => { const x = fxRamp(p, from, to); return x * x * (3 - 2 * x); };

function voidDiskTexture() {
  if (voidDiskTex) return voidDiskTex;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  drawVoidDisk(canvas.getContext("2d"), 256);
  voidDiskTex = new THREE.CanvasTexture(canvas);
  voidDiskTex.colorSpace = THREE.SRGBColorSpace;
  return voidDiskTex;
}

// 공허 스킨들의 구슬 — 빛을 내지 않는 검은 핵 + 뒤의 보라 빛 + 둘레를 도는 강착원반.
let voidHaloTex = null; // 구슬마다 캔버스를 새로 그리지 않게 한 벌만 둔다(C4는 설치할 때마다 구슬을 만든다)
let voidDiskTex = null;
function voidOrb(radius) {
  const group = new THREE.Group();
  group.add(new THREE.Mesh(new THREE.SphereGeometry(radius, 28, 20), VOID_CORE));
  voidHaloTex ??= softPuffTexture();
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: voidHaloTex, color: 0x9b4dff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  halo.scale.setScalar(radius * 4);
  halo.renderOrder = -1; // 검은 핵이 그 앞에 그려져 테두리만 빛난다
  group.add(halo);
  const disk = new THREE.Mesh(new THREE.PlaneGeometry(radius * 3.7, radius * 3.7), new THREE.MeshBasicMaterial({
    map: voidDiskTexture(), transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
  }));
  disk.rotation.x = 1.18;
  group.add(disk);
  let t = 0;
  function animate(dt) {
    t += dt;
    disk.rotation.z -= dt * 2.6;
    halo.material.opacity = 0.7 + Math.sin(t * 2.2) * 0.24;
  }
  return { group, animate };
}

// 공허가 새어 나오는 보라 입자 — 부품 둘레를 맴돌다 사라진다. 상점 그림에서는 뗀다.
function voidWisps(g, count, place, color = 0xb06bff) {
  const tex = softPuffTexture();
  const list = [];
  for (let i = 0; i < count; i++) {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: tex, color, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending,
    }));
    sprite.userData.reloadProp = true;
    g.add(sprite);
    list.push({ sprite, t: i / count, seed: i * 2.4 });
  }
  return (dt) => {
    for (const w of list) {
      w.t = (w.t + dt * 0.55) % 1;
      place(w.sprite.position, w.t, w.seed);
      w.sprite.scale.setScalar(0.02 + Math.sin(w.t * Math.PI) * 0.03);
      w.sprite.material.opacity = Math.sin(w.t * Math.PI) * 0.8;
    }
  };
}

// 칼의 "공허 칼" 스킨 — 윤곽은 칼과 같다. 검게 갈린 날에 보랏빛 금이 가 있고, 날끝을 따라 빛이 흐르며, 날밑에
// 작은 검은 구슬이 박혀 있다. 쥐는 자리는 칼과 같다.
function makeVoidKnife() {
  const g = new THREE.Group();
  const at = (fwd, up) => new THREE.Vector3(0, up - 0.01, -0.06 - fwd);
  const spine = quadPath([at(0, 0.024), at(0.11, 0.024), at(0.22, 0.022), at(0.3, 0.018), at(0.345, 0)]);
  const edge = quadPath([at(0, -0.026), at(0.1, -0.026), at(0.2, -0.024), at(0.28, -0.018), at(0.345, 0)]);
  const blade = groundBlade(spine, edge, { thick: 0.011, grind: 0.52 });
  g.add(new THREE.Mesh(blade.body, VOID_BLADE), new THREE.Mesh(blade.bevel, new THREE.MeshBasicMaterial({ color: 0xb871ff, side: THREE.DoubleSide })));
  // 날에 간 금 — 등에서 시작해 갈라진다.
  const crack = (points) => {
    const line = new THREE.CatmullRomCurve3(points.map(([fwd, up]) => at(fwd, up)), false, "catmullrom", 0.1);
    for (const side of [-1, 1]) {
      const mesh = new THREE.Mesh(new THREE.TubeGeometry(line, 14, 0.0011, 5, false), VOID_GLOW);
      mesh.position.x = side * 0.0056;
      g.add(mesh);
    }
  };
  crack([[0.03, 0.02], [0.07, 0.006], [0.115, 0.012], [0.16, -0.002], [0.21, 0.006], [0.25, 0.0]]);
  crack([[0.115, 0.012], [0.135, 0.02]]);
  crack([[0.07, 0.006], [0.1, -0.008]]);

  // 날밑 — 앞으로 꺾인 양 날개 사이에 구슬이 박혀 있다.
  g.add(roundedBox(0.03, 0.06, 0.02, 0.006, VOID_TRIM, 0, -0.01, -0.04));
  for (const side of [-1, 1]) {
    const wing = roundedBox(0.012, 0.05, 0.012, 0.004, VOID_SHELL, 0, -0.01 + side * 0.044, -0.05);
    wing.rotation.x = -side * 0.7;
    g.add(wing);
  }
  const orb = voidOrb(0.0125);
  orb.group.position.set(-0.016, -0.01, -0.04);
  g.add(orb.group);

  g.add(cyl(0.012, 0.012, 0.06, VOID_TRIM, { y: -0.01, z: -0.015, seg: 6 })); // 날밑과 손잡이를 잇는 목
  g.add(cyl(0.015, 0.016, 0.1, VOID_SHELL, { y: -0.01, z: 0.06, seg: 6 })); // 각진 손잡이
  for (let i = 0; i < 3; i++) g.add(ring(0.0172, 0.0016, VOID_GLOW, { y: -0.01, z: 0.03 + i * 0.03, seg: 6, tubeSeg: 5 }));
  g.add(cone(0.016, 0.03, VOID_TRIM, { y: -0.01, z: 0.13, seg: 6 }).rotateX(Math.PI)); // 뾰족한 손잡이 끝
  g.add(makeHand(0, -0.04, 0.12, 0.18));
  g.rotation.set(0.04, 0.62, 0.08); // 날의 옆면이 보이게

  const wisps = voidWisps(g, 6, (out, t, seed) => {
    const fwd = 0.06 + ((seed * 0.17) % 0.26);
    out.set(Math.sin(seed + t * 3) * 0.018, -0.01 + 0.02 + t * 0.07, -0.06 - fwd);
  });
  // 뒤찌르기 — 보라 고리 둘이 크게 벌어졌다가 날 가운데로 오그라들며(빨려 든다) 구슬이 부풀고, 다 빨아들인 순간(0.5초) 닫힌다.
  const rings = [fxRing(g, 0xa45cff, 0.8), fxRing(g, 0x6a2bff, 0.9)];
  for (const ring of rings) {
    ring.position.set(0, -0.01, -0.2);
    ring.rotation.y = -0.62; // 칼을 옆으로 돌려 둔 만큼 되돌려 고리가 화면을 마주 본다
  }
  let drain = 1;
  function onHit(kind) {
    if (kind === "back") drain = 0;
  }
  function animate(dt) {
    let pull = 0;
    if (drain < 1) {
      drain = Math.min(1, drain + dt);
      pull = smoothRamp(drain, 0.05, 0.2) * (1 - smoothRamp(drain, 0.5, 0.62));
      rings.forEach((ring, i) => {
        const k = fxRamp(drain, 0.06 + i * 0.12, 0.5);
        ring.visible = k > 0 && k < 1;
        ring.scale.setScalar(0.26 * (1 - k) ** 1.6 + 0.004);
        ring.material.opacity = Math.sin(k * Math.PI) * 0.95;
      });
    } else {
      for (const ring of rings) ring.visible = false;
    }
    orb.group.scale.setScalar(1 + pull * 1.5);
    orb.animate(dt * (1 + pull * 5));
    wisps(dt * (1 + pull * 4));
  }
  return { group: g, muzzleZ: null, animate, onHit, backstab: KNIFE_BACKSTAB.voidKnife };
}

// 다마스커스 강철 — 어두운 바탕에 은빛 결이 촘촘히 물결친다. 같은 그림을 요철로도 써서 결이 빛을 받는다.
function balisongDamascusTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 256;
  const c = canvas.getContext("2d");
  c.fillStyle = "#8d96a4";
  c.fillRect(0, 0, 1024, 256);
  for (let layer = 0; layer < 60; layer++) {
    const y0 = (layer / 60) * 330 - 36;
    c.strokeStyle = layer % 2 ? "rgba(250, 252, 255, 0.9)" : "rgba(38, 44, 56, 0.78)";
    c.lineWidth = 1.6 + (layer % 3) * 0.7;
    c.beginPath();
    for (let x = 0; x <= 1024; x += 6) {
      const wave = Math.sin(x * 0.024 + layer * 0.42) * 15 + Math.sin(x * 0.061 - layer * 0.8) * 6 + Math.sin(x * 0.009 + layer * 0.1) * 12;
      if (x === 0) c.moveTo(x, y0 + wave);
      else c.lineTo(x, y0 + wave);
    }
    c.stroke();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

// 손잡이의 기요셰 무늬 — 고급 시계 문자판처럼 가는 물결이 겹친다. 요철로 써서 빛이 결을 따라 미끄러진다.
function balisongGuillocheTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  const c = canvas.getContext("2d");
  c.fillStyle = "#808080";
  c.fillRect(0, 0, 256, 256);
  c.lineWidth = 1.4;
  for (let row = -2; row < 28; row++) {
    c.strokeStyle = row % 2 ? "#f4f4f4" : "#161616";
    c.beginPath();
    for (let x = 0; x <= 256; x += 2) {
      const y = row * 10 + Math.sin((x / 256) * Math.PI * 6) * 9; // 가로로 이어 붙어도 끊기지 않는다
      if (x === 0) c.moveTo(x, y);
      else c.lineTo(x, y);
    }
    c.stroke();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 8;
  return texture;
}

// 자개 — 연한 분홍·청록·금빛이 구름처럼 번진다. 보는 각도에 따라 색이 달라지는 건 재질(무지갯빛 막)이 맡는다.
function balisongPearlTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  const c = canvas.getContext("2d");
  c.fillStyle = "#f3efe6";
  c.fillRect(0, 0, 256, 256);
  const tints = ["rgba(70,206,214,0.8)", "rgba(244,130,190,0.8)", "rgba(255,204,110,0.8)", "rgba(128,128,250,0.8)"];
  for (let i = 0; i < 42; i++) {
    const x = (i * 97) % 256;
    const y = (i * 61) % 256;
    const r = 26 + (i % 5) * 16;
    const blot = c.createRadialGradient(x, y, 0, x, y, r);
    blot.addColorStop(0, tints[i % 4]);
    blot.addColorStop(1, "rgba(255,255,255,0)");
    c.fillStyle = blot;
    c.fillRect(0, 0, 256, 256);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

// 날에 새긴 금빛 글자.
function balisongEtchTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 128;
  const c = canvas.getContext("2d");
  c.fillStyle = "#e9c97a";
  c.strokeStyle = "#e9c97a";
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.font = "italic 600 70px Georgia, 'Times New Roman', serif";
  c.fillText("Duels", 256, 58);
  c.lineWidth = 2;
  for (const side of [-1, 1]) { // 글자 양옆의 가는 덩굴
    c.beginPath();
    c.moveTo(256 + side * 110, 62);
    c.bezierCurveTo(256 + side * 150, 26, 256 + side * 190, 100, 256 + side * 240, 60);
    c.stroke();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

// 잠기는 순간 날을 따라 지나가는 십자 빛.
function balisongGlintTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const c = canvas.getContext("2d");
  const glow = c.createRadialGradient(64, 64, 0, 64, 64, 64);
  glow.addColorStop(0, "rgba(255,255,255,1)");
  glow.addColorStop(0.16, "rgba(255,232,170,0.7)");
  glow.addColorStop(1, "rgba(255,200,100,0)");
  c.fillStyle = glow;
  c.fillRect(0, 0, 128, 128);
  c.fillStyle = "rgba(255,255,255,0.95)";
  c.beginPath();
  for (const [x, y] of [[64, 0], [68, 60], [128, 64], [68, 68], [64, 128], [60, 68], [0, 64], [60, 60]]) c.lineTo(x, y);
  c.closePath();
  c.fill();
  return new THREE.CanvasTexture(canvas);
}

// 재질은 한 벌을 나눠 쓴다 — 이 칼은 뷰모델·상점 미리보기·로비 진열대에서 여러 번 만들어진다.
let balisongMats = null;
function balisongLook() {
  if (balisongMats) return balisongMats;
  const envMap = studioEnv();
  const guilloche = balisongGuillocheTexture();
  guilloche.repeat.set(5, 22); // 돌출 면의 UV는 좌표 그대로(미터)라 한 칸의 크기를 여기서 정한다
  const pearlMap = balisongPearlTexture();
  pearlMap.repeat.set(16, 60);
  const damascusMap = balisongDamascusTexture();
  balisongMats = {
    envMap,
    onyx: new THREE.MeshStandardMaterial({
      color: 0x20242e, metalness: 1, roughness: 0.34, envMap, envMapIntensity: 1.5, bumpMap: guilloche, bumpScale: 1.4,
    }),
    gold: new THREE.MeshStandardMaterial({ color: 0xf2d08a, metalness: 1, roughness: 0.2, envMap, envMapIntensity: 1.5 }),
    goldDark: new THREE.MeshStandardMaterial({ color: 0x8a6a30, metalness: 1, roughness: 0.42, envMap, envMapIntensity: 1 }),
    socket: new THREE.MeshStandardMaterial({ color: 0x0b0c10, metalness: 0.8, roughness: 0.5 }),
    pearl: new THREE.MeshPhysicalMaterial({
      map: pearlMap, color: 0xd8d4cc, roughness: 0.3, metalness: 0, envMap, envMapIntensity: 0.7,
      iridescence: 1, iridescenceIOR: 1.7, iridescenceThicknessRange: [240, 640], clearcoat: 1, clearcoatRoughness: 0.08,
    }),
    satin: new THREE.MeshStandardMaterial({ color: 0xc2c8d0, metalness: 1, roughness: 0.3, envMap, envMapIntensity: 1.3, side: THREE.DoubleSide }),
    mirror: new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 1, roughness: 0.04, envMap, envMapIntensity: 1.8, side: THREE.DoubleSide }),
    damascus: new THREE.MeshStandardMaterial({
      map: damascusMap, metalness: 0.62, roughness: 0.32, envMap, envMapIntensity: 1.8, bumpMap: damascusMap, bumpScale: 0.8, side: THREE.DoubleSide,
    }),
    etch: new THREE.MeshBasicMaterial({ map: balisongEtchTexture(), transparent: true, depthWrite: false, side: THREE.DoubleSide }),
    sapphire: new THREE.MeshPhysicalMaterial({
      color: 0x1c4fe0, emissive: 0x0a2a90, emissiveIntensity: 0.55, roughness: 0.06, metalness: 0, envMap, envMapIntensity: 2.4, clearcoat: 1, flatShading: true,
    }),
  };
  // 금속마다 반사 지도를 천천히 돌려, 칼을 가만히 들고 있어도 빛이 면을 따라 흐른다.
  balisongMats.shimmer = ["onyx", "gold", "goldDark", "satin", "mirror", "damascus", "pearl", "sapphire"].map((name) => balisongMats[name]);
  return balisongMats;
}

// 손가락이 펴지고 쥐어지는 손 — 공중에 던진 칼을 받을 때 쓴다. 생김새는 makeHand와 같고 손가락만 관절로 나뉜다.
function balisongHand(x, y, z, rotX) {
  const hand = new THREE.Group();
  hand.userData.isHand = true;
  // makeHand와 같은 자리의 손 — 손바닥(엄지 포함)은 깎은 한 덩어리, 네 손가락은 마디마다 따로 붙어 굽었다 펴진다.
  const canon = new THREE.Group();
  canon.add(new THREE.Mesh(handPalmGeometry("trigger"), HAND_SKIN));
  const fingers = buildFingers(HAND_SKIN, "grip");
  for (const f of fingers) canon.add(f.root);
  canon.add(sleeveGroup({ z0: 0.082, z1: 0.24, radius: 0.044, ry: 0.86, material: SLEEVE, cuffMaterial: SLEEVE_DARK, bend: HAND_POSES.trigger.wrist }));
  canon.rotation.z = -Math.PI / 2;
  canon.position.set(0.036, 0, 0.036);
  hand.add(canon);
  hand.position.set(x, y, z);
  hand.rotation.x = rotX;
  // curl 1이면 쥐고 0이면 펴진다. 새끼손가락부터 차례로 움직여 파도처럼 쥔다.
  const OPEN = HAND_POSES.open.fingers;
  const GRIP = HAND_POSES.grip.fingers;
  const setCurl = (curl) => {
    fingers.forEach((finger, i) => {
      const k = Math.max(0, Math.min(1, curl * (1.3 - (3 - i) * 0.1)));
      setFingerCurl(finger, [0, 1, 2].map((j) => OPEN[i][j] + (GRIP[i][j] - OPEN[i][j]) * k));
    });
  };
  setCurl(1);
  return { hand, setCurl };
}

// 칼의 "발리송" 스킨 — 신성 나비 칼(사용자 요청 — "발리송 엄청 더 세련되고 고급지게. 모션도 더"). 흑금 티타늄 손잡이에
// 기요셰 무늬를 넣고 자개를 금테로 둘렀으며, 날은 다마스커스에 거울 날, 갈린 선을 따라 금 줄이 지나간다. 색을 줄이고
// 금속의 반사(studioEnv)로 고급스럽게 보이게 한다.
//
// 진짜 나비 칼처럼 세 몸체가 핀 두 개로 이어진 사슬이다 — 쥔 손잡이(safe) → 날(blade) → 튕기는 손잡이(biteHandle). 날은
// safe의 핀을, biteHandle은 날의 다른 핀을 축으로 돈다. 그래서 날이 반 바퀴 돌 때 손잡이는 한 바퀴 돌며 날개처럼 펄럭이고,
// 접으면 날이 두 손잡이 사이로 정말 들어간다.
//
// 모션은 키프레임 묶음(BALISONG_CLIPS)이고, 꺼내기(1.62초, 공격하면 끊긴다) · 공격 네 가지(번갈아) · 한가할 때의 묘기 다섯 가지다.
const BALISONG_PIN_GAP = 0.017; // 두 핀 사이 거리 — 두 손잡이가 그만큼 위아래로 나란하다
const BALISONG_TOSS = [0, -0.01, 0.05]; // 공중에서 도는 무게 중심(손목 기준)
const TAU = Math.PI * 2;
// 꺼낼 때 칼을 드는 자리 — 날개가 도는 면이 카메라를 정면으로 본다.
const BP = { x: -0.25, y: 0.1, z: 0.05, ry: 0.8, rz: -0.1 };
const BALISONG_CLIPS = {
  draw: {
    dur: 1.62,
    x: [[0, -0.08], [0.16, BP.x], [1.32, BP.x], [1.6, 0]],
    y: [[0, -0.14], [0.16, BP.y], [0.62, BP.y], [0.72, BP.y - 0.03], [1.0, BP.y - 0.03], [1.04, BP.y - 0.05, "out"], [1.1, BP.y], [1.32, BP.y], [1.6, 0]],
    z: [[0, 0.02], [0.16, BP.z], [1.32, BP.z], [1.6, 0]],
    rx: [[0, 0.4], [0.16, 0], [0.22, 0], [0.28, 0.2], [0.36, -0.12], [0.52, 0.14], [0.62, 0], [0.67, -0.24], [0.74, 0], [1.02, 0], [1.05, 0.2, "out"], [1.12, -0.05], [1.2, 0], [1.3, 0], [1.335, -0.2, "out"], [1.42, 0.04], [1.5, 0], [1.6, 0]],
    ry: [[0, 0.3], [0.16, BP.ry], [1.32, BP.ry], [1.6, 0]],
    rz: [[0, -0.3], [0.16, BP.rz], [0.33, BP.rz + 0.2], [0.62, BP.rz - 0.16], [0.8, BP.rz], [1.04, BP.rz], [1.16, BP.rz + 0.18], [1.3, BP.rz], [1.6, 0]],
    blade: [[0, Math.PI], [0.33, Math.PI], [0.62, -TAU, "flick"]],
    bite: [[0, 0], [0.2, 0], [0.33, -Math.PI], [0.62, -2 * TAU, "flick"]],
    latch: [[0, 0], [0.16, 0], [0.21, 1.5, "out"], [1.28, 1.5], [1.325, -0.14, "in"], [1.36, 0]],
    ty: [[0.62, 0], [0.82, 0.15, "out"], [1.02, 0, "in"]],
    tz: [[0.62, 0], [0.82, -0.02], [1.02, 0]],
    spin: [[0.62, 0], [1.02, -2 * TAU, "lin"]],
    roll: [[1.04, 0], [1.3, -TAU]],
    fan: [[0.62, 0], [0.72, -1.1, "out"], [0.94, -1.1], [1.02, 0, "in"]],
    curl: [[0, 1], [0.6, 1], [0.66, 0, "out"], [0.97, 0], [1.03, 1, "in"], [1.08, 0.55], [1.26, 0.55], [1.32, 1]],
    trail: [[0.3, 0], [0.36, 1], [0.64, 1], [0.68, 0.8], [0.98, 0.8], [1.03, 0]],
    glint: [1.325, 1.58],
    dust: 1.325,
    events: [[0.19, "balisongLatch"], [0.33, "balisongFlip"], [0.64, "balisongToss"], [1.02, "balisongCatch"], [1.08, "balisongTick"], [1.28, "balisongTick"], [1.325, "balisongLock"]],
  },
  // 공격 — 오른쪽에서 왼쪽으로 베기.
  slash: {
    dur: 0.46,
    x: [[0, 0], [0.07, 0.07, "out"], [0.2, -0.22], [0.46, 0]],
    y: [[0, 0], [0.07, 0.06, "out"], [0.2, -0.03], [0.46, 0]],
    z: [[0, 0], [0.07, 0.03], [0.2, -0.15], [0.46, 0]],
    rx: [[0, 0], [0.07, 0.34], [0.2, -0.44], [0.46, 0]],
    ry: [[0, 0], [0.07, -0.56], [0.2, 1.14], [0.46, 0]],
    rz: [[0, 0], [0.07, 0.5], [0.2, -0.86], [0.46, 0]],
    trail: [[0.05, 0], [0.09, 1], [0.2, 1], [0.27, 0]],
  },
  // 공격 — 돌아오는 손등 베기. 베는 동안 날이 한 바퀴 돈다.
  backhand: {
    dur: 0.5,
    x: [[0, 0], [0.08, -0.15, "out"], [0.24, 0.1], [0.5, 0]],
    y: [[0, 0], [0.08, 0.07, "out"], [0.24, -0.05], [0.5, 0]],
    z: [[0, 0], [0.24, -0.14], [0.5, 0]],
    rx: [[0, 0], [0.08, -0.2], [0.24, 0.26], [0.5, 0]],
    ry: [[0, 0], [0.08, 0.92], [0.24, -0.56], [0.5, 0]],
    rz: [[0, 0], [0.08, -0.46], [0.24, 0.64], [0.5, 0]],
    blade: [[0, 0], [0.05, 0], [0.31, -TAU, "flick"]],
    bite: [[0, 0], [0.05, 0], [0.31, -2 * TAU, "flick"]],
    latch: [[0, 0], [0.05, 1.4, "out"], [0.31, 1.4], [0.35, 0, "in"]],
    trail: [[0.05, 0], [0.09, 1], [0.28, 1], [0.34, 0]],
    events: [[0.32, "balisongTick"]],
  },
  // 공격 — 칼을 비틀어 깊게 찌르기.
  thrust: {
    dur: 0.44,
    x: [[0, 0], [0.08, 0.04], [0.19, -0.1, "out"], [0.44, 0]],
    y: [[0, 0], [0.08, -0.02], [0.19, 0.05, "out"], [0.44, 0]],
    z: [[0, 0], [0.08, 0.08, "out"], [0.19, -0.24, "out"], [0.44, 0]],
    rx: [[0, 0], [0.08, -0.22], [0.19, 0.14], [0.44, 0]],
    ry: [[0, 0], [0.19, 0.64], [0.44, 0]],
    roll: [[0, 0], [0.06, 0], [0.24, -TAU, "flick"]],
    trail: [[0.08, 0], [0.11, 0.8], [0.2, 0.8], [0.25, 0]],
  },
  // 공격 — 손 안에서 칼을 뒤집어 역수로 내리찍고, 다시 돌려 쥔다.
  reverse: {
    dur: 0.54,
    x: [[0, 0], [0.1, 0.03], [0.25, -0.13, "out"], [0.54, 0]],
    y: [[0, 0], [0.1, 0.13, "out"], [0.25, -0.015, "out"], [0.54, 0]],
    z: [[0, 0], [0.1, 0.05], [0.25, -0.17, "out"], [0.54, 0]],
    rx: [[0, 0], [0.1, -0.5], [0.25, 0.46, "out"], [0.54, 0]],
    ry: [[0, 0], [0.25, 0.42], [0.54, 0]],
    spin: [[0, 0], [0.1, -1.9], [0.3, -1.9], [0.47, -TAU, "flick"]],
    curl: [[0, 1], [0.05, 0.4, "out"], [0.11, 1, "in"], [0.32, 1], [0.37, 0.5, "out"], [0.46, 1, "in"]],
    trail: [[0.1, 0], [0.13, 1], [0.25, 1], [0.3, 0]],
    events: [[0.1, "balisongTick"], [0.46, "balisongTick"]],
  },
  // 뒤찌르기(KNIFE_BACKSTAB 머리말) — 깊이 찔러 손목을 비틀고, 뽑아 올리면서 걸쇠를 풀어 날을 나비처럼 한 바퀴 펼쳤다 잠근다.
  backstab: {
    dur: 1.0,
    x: [[0, 0], [0.07, -0.08, "out"], [0.3, -0.08], [0.44, -0.13], [0.84, -0.13], [1.0, 0]],
    y: [[0, 0], [0.07, 0.04, "out"], [0.3, 0.04], [0.46, 0.09, "out"], [0.84, 0.09], [1.0, 0]],
    z: [[0, 0], [0.07, -0.21, "out"], [0.3, -0.2], [0.44, 0.03, "out"], [1.0, 0]],
    rx: [[0, 0], [0.07, 0.1], [0.3, 0.1], [0.44, -0.22], [0.86, -0.06], [0.9, -0.18, "out"], [1.0, 0]],
    ry: [[0, 0], [0.07, 0.18], [0.3, 0.18], [0.46, 0.62], [0.84, 0.62], [1.0, 0]],
    rz: [[0, 0], [0.09, 0], [0.22, -1.2, "out"], [0.3, -1.2], [0.44, 0.1], [0.84, 0], [1.0, 0]],
    blade: [[0, 0], [0.48, 0], [0.84, -TAU, "flick"]],
    bite: [[0, 0], [0.48, 0], [0.84, -2 * TAU, "flick"]],
    latch: [[0, 0], [0.42, 0], [0.47, 1.4, "out"], [0.86, 1.4], [0.9, -0.12, "in"], [0.94, 0]],
    curl: [[0, 1], [0.44, 1], [0.5, 0.6], [0.84, 0.6], [0.9, 1]],
    trail: [[0.44, 0], [0.5, 0.85], [0.82, 0.85], [0.88, 0]],
    glint: [0.9, 1.0],
    events: [[0.45, "balisongLatch"], [0.52, "balisongFlip"], [0.9, "balisongLock"]],
  },
  // 한가할 때 — 엄지로 걸쇠를 풀고 손잡이를 툭툭 튕겼다가 잠근다.
  flutter: {
    dur: 1.2,
    y: [[0, 0], [0.14, 0.03], [0.94, 0.03], [1.2, 0]],
    rx: [[0, 0], [0.14, 0.08], [0.36, 0.14], [0.42, 0.04], [0.6, 0.14], [0.66, 0.04], [0.94, 0.08], [1.2, 0]],
    ry: [[0, 0], [0.14, 0.26], [0.94, 0.26], [1.2, 0]],
    fan: [[0.16, 0], [0.3, -0.85, "out"], [0.42, 0, "in"], [0.54, -0.85, "out"], [0.66, 0, "in"]],
    latch: [[0, 0], [0.12, 1.4, "out"], [0.72, 1.4], [0.78, -0.12, "in"], [0.82, 0]],
    events: [[0.1, "balisongLatch"], [0.42, "balisongTick"], [0.66, "balisongTick"], [0.78, "balisongLock"]],
  },
  // 한가할 때 — 칼을 손가락 위로 굴려 한 바퀴 돌린다.
  rollover: {
    dur: 1.1,
    x: [[0, 0], [0.2, -0.05], [0.8, -0.05], [1.1, 0]],
    y: [[0, 0], [0.2, 0.05], [0.8, 0.05], [1.1, 0]],
    ry: [[0, 0], [0.2, 0.34], [0.8, 0.34], [1.1, 0]],
    rz: [[0, 0], [0.2, -0.24], [0.5, 0.22], [0.8, 0], [1.1, 0]],
    roll: [[0.14, 0], [0.74, -TAU]],
    curl: [[0.1, 1], [0.24, 0.5], [0.66, 0.5], [0.76, 1]],
    events: [[0.2, "balisongTick"], [0.74, "balisongTick"]],
  },
  // 한가할 때 — 살짝 들어 올려 날을 한 바퀴 돌리고 잠근다.
  flip: {
    dur: 1.25,
    x: [[0, 0], [0.18, -0.09], [0.9, -0.09], [1.25, 0]],
    y: [[0, 0], [0.18, 0.08], [0.9, 0.08], [1.25, 0]],
    ry: [[0, 0], [0.18, 0.5], [0.9, 0.5], [1.25, 0]],
    rx: [[0, 0], [0.26, 0.14], [0.42, -0.1], [0.62, 0.12], [0.78, 0], [0.84, -0.1], [0.92, 0], [1.25, 0]],
    blade: [[0.26, 0], [0.76, -TAU, "flick"]],
    bite: [[0.26, 0], [0.76, -2 * TAU, "flick"]],
    latch: [[0, 0], [0.18, 1.4, "out"], [0.78, 1.4], [0.84, -0.12, "in"], [0.88, 0]],
    trail: [[0.28, 0], [0.34, 0.75], [0.72, 0.75], [0.8, 0]],
    events: [[0.16, "balisongLatch"], [0.3, "balisongFlip"], [0.84, "balisongLock"]],
  },
  // 한가할 때 — 살짝 던져 한 바퀴 돌리고 받는다.
  aerial: {
    dur: 1.3,
    x: [[0, 0], [0.2, -0.06], [0.95, -0.06], [1.3, 0]],
    y: [[0, 0], [0.2, 0.05], [0.8, 0.05], [0.86, 0.02, "out"], [1.0, 0.05], [1.3, 0]],
    ry: [[0, 0], [0.2, 0.4], [0.95, 0.4], [1.3, 0]],
    rx: [[0, 0], [0.26, 0.12], [0.34, -0.22, "out"], [0.46, 0], [0.8, 0], [0.84, 0.16, "out"], [0.96, 0], [1.3, 0]],
    ty: [[0.3, 0], [0.56, 0.11, "out"], [0.8, 0, "in"]],
    spin: [[0.3, 0], [0.8, -TAU, "lin"]],
    fan: [[0.3, 0], [0.4, -0.8, "out"], [0.7, -0.8], [0.8, 0, "in"]],
    curl: [[0.28, 1], [0.34, 0, "out"], [0.76, 0], [0.82, 1, "in"]],
    latch: [[0, 0], [0.2, 1.4, "out"], [0.86, 1.4], [0.92, -0.12, "in"], [0.96, 0]],
    trail: [[0.34, 0], [0.4, 0.6], [0.74, 0.6], [0.8, 0]],
    dust: 0.92,
    events: [[0.18, "balisongLatch"], [0.34, "balisongToss"], [0.8, "balisongCatch"], [0.92, "balisongLock"]],
  },
  // 한가할 때 — 쥔 손잡이를 축으로 날을 두 바퀴 프로펠러처럼 돌린다.
  helicopter: {
    dur: 1.5,
    x: [[0, 0], [0.2, -0.13], [1.14, -0.13], [1.5, 0]],
    y: [[0, 0], [0.2, 0.07], [1.14, 0.07], [1.5, 0]],
    z: [[0, 0], [0.2, 0.03], [1.14, 0.03], [1.5, 0]],
    ry: [[0, 0], [0.2, 0.62], [1.14, 0.62], [1.5, 0]],
    rz: [[0, 0], [0.34, 0.14], [0.66, -0.14], [0.98, 0.1], [1.14, 0], [1.5, 0]],
    rx: [[0, 0], [1.02, 0], [1.08, -0.14, "out"], [1.18, 0], [1.5, 0]],
    blade: [[0.24, 0], [1.02, -2 * TAU, "flick"]],
    bite: [[0.24, 0], [1.02, -4 * TAU, "flick"]],
    latch: [[0, 0], [0.2, 1.4, "out"], [1.04, 1.4], [1.09, -0.12, "in"], [1.13, 0]],
    trail: [[0.28, 0], [0.36, 0.75], [0.96, 0.75], [1.04, 0]],
    glint: [1.09, 1.34],
    dust: 1.09,
    events: [[0.18, "balisongLatch"], [0.3, "balisongFlip"], [0.66, "balisongFlip"], [1.09, "balisongLock"]],
  },
};
const BALISONG_ATTACKS = ["slash", "backhand", "thrust", "reverse"];
const BALISONG_FIDGETS = ["flutter", "aerial", "rollover", "helicopter", "flip"];
const BALISONG_EASE = {
  lin: (k) => k,
  io: (k) => k * k * k * (k * (k * 6 - 15) + 10),
  in: (k) => k * k * k,
  out: (k) => 1 - (1 - k) ** 3,
  flick: (k) => (k < 0.5 ? 2 * k * k : 1 - (2 - 2 * k) ** 2 / 2), // 손목을 튕긴 뒤 관성으로 도는 회전
};
function balisongTrack(keys, t, fallback = 0) {
  if (!keys) return fallback;
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    const [t1, v1, ease] = keys[i];
    if (t > t1) continue;
    const [t0, v0] = keys[i - 1];
    return v0 + (v1 - v0) * BALISONG_EASE[ease ?? "io"]((t - t0) / (t1 - t0));
  }
  return keys[keys.length - 1][1];
}

function makeBalisong() {
  const look = balisongLook();
  const g = new THREE.Group();
  const wrist = new THREE.Group(); // 손까지 함께 움직인다
  g.add(wrist);
  const toss = new THREE.Group(); // 공중에서 칼이 도는 축
  toss.position.set(...BALISONG_TOSS);
  wrist.add(toss);
  const knife = new THREE.Group(); // 원점이 쥔 손잡이의 핀이다
  knife.position.set(-BALISONG_TOSS[0], -0.0015 - BALISONG_TOSS[1], -0.03 - BALISONG_TOSS[2]);
  toss.add(knife);

  // 손잡이 한 짝 — 측판 둘 사이가 비어 접힌 날이 들어간다. 바깥(side 쪽) 모서리만 끝을 깎아 둘이 맞물린다.
  const L = 0.215;
  const H = 0.0078;
  const outline = (side, grow = 0) => {
    const points = [];
    const r = H + grow;
    for (let i = 0; i <= 14; i++) {
      const a = Math.PI / 2 + (i / 14) * Math.PI;
      points.push(new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r));
    }
    const cut = 0.016;
    if (side < 0) points.push(new THREE.Vector2(L - cut, -r), new THREE.Vector2(L, -r * 0.2), new THREE.Vector2(L, r));
    else points.push(new THREE.Vector2(L, -r), new THREE.Vector2(L, r * 0.2), new THREE.Vector2(L - cut, r));
    return new THREE.Shape(points);
  };
  const stadium = (from, to, half) => {
    const s = new THREE.Shape();
    s.moveTo(from, half);
    s.lineTo(to, half);
    s.absarc(to, 0, half, Math.PI / 2, -Math.PI / 2, true);
    s.lineTo(from, -half);
    s.absarc(from, 0, half, -Math.PI / 2, Math.PI / 2, true);
    return s;
  };
  const alongZ = (geo, depth) => { // 윤곽의 가로를 뒤(+Z)로, 두께를 좌우(X)로 눕힌다
    geo.translate(0, 0, -depth / 2);
    geo.rotateY(-Math.PI / 2);
    return geo;
  };
  const SCALE = 0.0026;
  const SCALE_AT = 0.0056;
  const OUTER = SCALE_AT + SCALE / 2 + 0.0006; // 측판 바깥면(모따기 포함)
  const scaleGeo = (side) => alongZ(new THREE.ExtrudeGeometry(outline(side), {
    depth: SCALE, curveSegments: 8, bevelEnabled: true, bevelThickness: 0.0006, bevelSize: 0.0006, bevelSegments: 2,
  }), SCALE);
  const bezelGeo = alongZ(new THREE.ExtrudeGeometry(stadium(0.044, 0.158, 0.0047), {
    depth: 0.0004, curveSegments: 12, bevelEnabled: true, bevelThickness: 0.0002, bevelSize: 0.00025, bevelSegments: 1,
  }), 0.0004);
  const pearlGeo = alongZ(new THREE.ExtrudeGeometry(stadium(0.045, 0.157, 0.0039), { depth: 0.0004, curveSegments: 12, bevelEnabled: false }), 0.0004);
  const makeHandle = (side) => {
    const h = new THREE.Group();
    const geo = scaleGeo(side);
    for (const face of [-1, 1]) {
      const plate = new THREE.Mesh(geo, [look.onyx, look.gold]); // 앞뒤 면은 흑금, 모따기는 금
      plate.position.x = face * SCALE_AT;
      h.add(plate);
      const bezel = new THREE.Mesh(bezelGeo, look.gold);
      bezel.position.x = face * OUTER;
      h.add(bezel);
      const pearl = new THREE.Mesh(pearlGeo, look.pearl);
      pearl.position.x = face * (OUTER + 0.00034);
      h.add(pearl);
      for (const z of [0.026, 0.176]) { // 금 나사
        h.add(cyl(0.002, 0.002, 0.0006, look.gold, { x: face * (OUTER + 0.0001), z, axis: "x", seg: 16 }));
        h.add(box(0.0003, 0.0028, 0.0005, look.socket, face * (OUTER + 0.00044), 0, z));
      }
      h.add(cyl(0.0054, 0.0054, 0.0006, look.gold, { x: face * (OUTER + 0.0001), axis: "x", seg: 24 })); // 축 볼트
      h.add(ring(0.0036, 0.00036, look.goldDark, { x: face * (OUTER + 0.00044), axis: "x", seg: 24, tubeSeg: 5 }));
      const stone = new THREE.Mesh(new THREE.SphereGeometry(0.0027, 12, 6), look.sapphire); // 축 볼트의 사파이어
      stone.scale.x = 0.55;
      stone.position.x = face * (OUTER + 0.0005);
      h.add(stone);
    }
    h.add(box(0.0086, 0.0014, L - 0.018, look.gold, 0, side * (H - 0.0005), (L - 0.018) / 2)); // 바깥 모서리의 금 띠
    h.add(box(0.0086, H * 2 - 0.0012, 0.012, look.goldDark, 0, 0, L - 0.008)); // 꽁무니 받침
    return h;
  };
  const safe = makeHandle(1);
  knife.add(safe);

  // 날 — 원점이 safe의 핀이다. 날의 중심선은 두 핀의 가운데라 그만큼 아래로 내린다.
  const blade = new THREE.Group();
  knife.add(blade);
  const steel = new THREE.Group();
  steel.position.y = -BALISONG_PIN_GAP / 2;
  blade.add(steel);
  const at = (fwd, up) => new THREE.Vector3(0, up, -fwd);
  const spine = quadPath([at(0, 0.0156), at(0.1, 0.0172), at(0.2, 0.0166), at(0.256, 0.0122), at(0.302, 0.0016)]);
  const edge = quadPath([at(0, -0.0156), at(0.11, -0.0204), at(0.22, -0.0196), at(0.276, -0.0098), at(0.302, 0.0016)]);
  const GRIND = 0.52;
  const ground = groundBlade(spine, edge, { thick: 0.0066, grind: GRIND });
  steel.add(new THREE.Mesh(ground.body, look.satin), new THREE.Mesh(ground.bevel, look.mirror));

  // 다마스커스 면 — 갈기 시작선까지만 덮어 거울 날이 남고, 끝으로 갈수록 얇아지는 날을 그대로 따라간다(groundBlade의 두께 식).
  const STEPS = 28;
  for (const side of [-1, 1]) {
    const pos = [];
    const uv = [];
    const index = [];
    for (let i = 0; i <= STEPS; i++) {
      const k = 0.075 + (i / STEPS) * 0.8;
      const back = spine.getPoint(k);
      const mid = back.clone().lerp(edge.getPoint(k), GRIND);
      const half = 0.0033 * (1 - k ** 3 * 0.86) + 0.00008;
      for (const p of [back, mid]) {
        pos.push(side * half, p.y, p.z);
        uv.push(-p.z / 0.3, (p.y + 0.012) / 0.03);
      }
      if (i > 0) index.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2 - 1, i * 2 + 1, i * 2);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(index);
    geo.computeVertexNormals();
    steel.add(new THREE.Mesh(geo, look.damascus));
    // 갈린 선을 따라 지나가는 금 줄.
    const pin = [];
    for (let i = 0; i <= 24; i++) {
      const k = 0.075 + (i / 24) * 0.8;
      const point = spine.getPoint(k).lerp(edge.getPoint(k), GRIND);
      point.x = side * (0.0033 * (1 - k ** 3 * 0.86) + 0.0001);
      pin.push(point);
    }
    steel.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pin), 40, 0.00042, 5, false), look.gold));
    const etch = new THREE.Mesh(new THREE.PlaneGeometry(0.058, 0.0145), look.etch);
    etch.rotation.y = side * (Math.PI / 2);
    etch.position.set(side * 0.00345, 0.0078, -0.058);
    steel.add(etch);
  }
  steel.add(new THREE.Mesh(new THREE.TubeGeometry(spine, 40, 0.0009, 5, false), look.gold)); // 등 금 상감
  steel.add(roundedBox(0.0068, 0.0316, 0.024, 0.004, look.satin, 0, 0, -0.002)); // 슴베
  for (const pinY of [0.0085, -0.0085]) steel.add(cyl(0.0036, 0.0036, 0.0076, look.gold, { y: pinY, axis: "x", seg: 16 }));

  // 튕기는 손잡이 — 날의 다른 핀을 축으로 돈다.
  const biteHandle = makeHandle(-1);
  biteHandle.position.y = -BALISONG_PIN_GAP;
  blade.add(biteHandle);

  // 걸쇠 — 튕기는 손잡이 끝에서 쥔 손잡이를 물고 있다가 엄지에 튕겨 풀린다.
  const latch = new THREE.Group();
  latch.position.set(0, 0, L + 0.0028);
  biteHandle.add(latch);
  latch.add(roundedBox(0.0108, 0.03, 0.0034, 0.0012, look.gold, 0, BALISONG_PIN_GAP / 2, 0.0008));
  latch.add(cyl(0.0026, 0.0026, 0.0124, look.goldDark, { axis: "x", seg: 12 }));
  latch.add(cyl(0.0034, 0.0034, 0.0044, look.gold, { y: BALISONG_PIN_GAP * 1.1, z: 0.0018, seg: 14 }));
  const latchStone = new THREE.Mesh(new THREE.OctahedronGeometry(0.0034), look.sapphire); // 걸쇠 끝의 사파이어
  latchStone.position.set(0, BALISONG_PIN_GAP * 1.1, 0.0052);
  latch.add(latchStone);

  // 칼끝이 그리는 잔상 — 지나온 자리를 띠로 잇는다. 모양을 미리 그려 두는 고리와 달리 어떤 동작이든 그대로 따라간다.
  const TRAIL = 34;
  const trailPos = new Float32Array(TRAIL * 6);
  const trailCol = new Float32Array(TRAIL * 6);
  const trailPower = new Float32Array(TRAIL);
  const trailGeo = new THREE.BufferGeometry();
  trailGeo.setAttribute("position", new THREE.BufferAttribute(trailPos, 3));
  trailGeo.setAttribute("color", new THREE.BufferAttribute(trailCol, 3));
  const trailIndex = [];
  for (let i = 0; i < TRAIL - 1; i++) {
    const a = i * 2;
    trailIndex.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  trailGeo.setIndex(trailIndex);
  const trail = new THREE.Mesh(trailGeo, new THREE.MeshBasicMaterial({
    vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
  }));
  trail.frustumCulled = false; // 매 프레임 꼭짓점이 바뀐다 — 경계 구를 처음 한 번만 재면 사라진다
  trail.userData.reloadProp = true;
  trail.visible = false;
  g.add(trail);
  const TIP = new THREE.Vector3(0, -BALISONG_PIN_GAP / 2, -0.302);
  const ROOT = new THREE.Vector3(0, -BALISONG_PIN_GAP / 2, -0.242);
  const _chain = new THREE.Matrix4();
  const _point = new THREE.Vector3();
  const headColor = new THREE.Color(0xfff0c8);
  const tailColor = new THREE.Color(0xc98a2e);
  function pushTrail(power) {
    trailPos.copyWithin(6, 0, (TRAIL - 1) * 6);
    trailPower.copyWithin(1, 0, TRAIL - 1);
    for (const part of [wrist, toss, knife, blade]) part.updateMatrix();
    _chain.copy(wrist.matrix).multiply(toss.matrix).multiply(knife.matrix).multiply(blade.matrix);
    _point.copy(TIP).applyMatrix4(_chain).toArray(trailPos, 0);
    _point.copy(ROOT).applyMatrix4(_chain).toArray(trailPos, 3);
    trailPower[0] = power;
  }
  function paintTrail() {
    let lit = false;
    for (let i = 0; i < TRAIL; i++) {
      const k = i / (TRAIL - 1);
      const fade = trailPower[i] * (1 - k) ** 2 * 0.62;
      if (fade > 0.004) lit = true;
      const r = (headColor.r + (tailColor.r - headColor.r) * k) * fade;
      const gr = (headColor.g + (tailColor.g - headColor.g) * k) * fade;
      const b = (headColor.b + (tailColor.b - headColor.b) * k) * fade;
      trailCol.set([r, gr, b, r * 0.05, gr * 0.05, b * 0.05], i * 6); // 날끝이 밝고 안쪽으로 사라진다
    }
    trailGeo.attributes.position.needsUpdate = true;
    trailGeo.attributes.color.needsUpdate = true;
    trail.visible = lit;
  }

  // 잠기는 순간 날을 따라 지나가는 빛.
  const glint = new THREE.Sprite(new THREE.SpriteMaterial({
    map: balisongGlintTexture(), transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
  }));
  glint.userData.reloadProp = true;
  glint.visible = false;
  steel.add(glint);

  // 잠기는 순간 축에서 튀는 금가루 — 몇 알만.
  const dust = Array.from({ length: 12 }, (_, i) => ({ sprite: fxSprite(g, i % 3 ? 0xffe2a0 : 0xffffff), vel: new THREE.Vector3(), t: 1 }));
  const PIVOT = new THREE.Vector3(0, -BALISONG_PIN_GAP / 2, 0);
  function burstDust() {
    for (const part of [wrist, toss, knife, blade]) part.updateMatrix();
    _chain.copy(wrist.matrix).multiply(toss.matrix).multiply(knife.matrix).multiply(blade.matrix);
    _point.copy(PIVOT).applyMatrix4(_chain);
    for (const d of dust) {
      d.t = 0;
      d.sprite.position.copy(_point);
      d.vel.set((Math.random() - 0.5) * 0.5, (Math.random() - 0.2) * 0.5, (Math.random() - 0.5) * 0.5);
      d.sprite.visible = true;
    }
  }
  function stepDust(dt) {
    for (const d of dust) {
      if (d.t >= 1) continue;
      d.t = Math.min(1, d.t + dt / 0.5);
      d.sprite.visible = d.t < 1;
      d.sprite.position.addScaledVector(d.vel, dt);
      d.vel.multiplyScalar(1 - dt * 4);
      d.sprite.scale.setScalar(0.009 * (1 - d.t) + 0.002);
      d.sprite.material.opacity = 1 - d.t * d.t;
    }
  }

  const grip = balisongHand(0, -0.04, 0.125, 0.18);
  wrist.add(grip.hand);
  g.rotation.set(0.1, 0.78, 0.1); // 날의 넓은 면이 보이게
  g.scale.setScalar(1.08);

  let clip = null; // 지금 재생 중인 동작
  let clipT = 0;
  let nextEvent = 0;
  let attackCount = 0;
  let fidgetCount = 0;
  let idle = 0; // 다음 묘기까지 남은 시간
  let time = 0;
  let dustFired = false;
  const IDLE_FIRST = 3.5;

  function poseAt(c, t) {
    const v = balisongTrack;
    wrist.position.set(v(c.x, t), v(c.y, t), v(c.z, t));
    wrist.rotation.set(v(c.rx, t), v(c.ry, t), v(c.rz, t));
    toss.position.set(BALISONG_TOSS[0], BALISONG_TOSS[1] + v(c.ty, t), BALISONG_TOSS[2] + v(c.tz, t));
    toss.rotation.set(v(c.spin, t), 0, v(c.roll, t));
    const a = v(c.blade, t);
    blade.rotation.x = a;
    biteHandle.rotation.x = v(c.bite, t) - a + v(c.fan, t);
    latch.rotation.x = v(c.latch, t);
    grip.setCurl(v(c.curl, t, 1));
  }
  function rest() {
    wrist.position.set(0, 0, 0);
    wrist.rotation.set(0, 0, 0);
    toss.position.set(...BALISONG_TOSS);
    toss.rotation.set(0, 0, 0);
    blade.rotation.x = 0;
    biteHandle.rotation.x = 0;
    latch.rotation.x = 0;
    grip.setCurl(1);
    glint.visible = false;
  }
  function play(name) {
    clip = BALISONG_CLIPS[name];
    clipT = 0;
    nextEvent = 0;
    dustFired = false;
    glint.visible = false;
  }
  function reset() {
    clip = null;
    idle = IDLE_FIRST;
    trailPower.fill(0);
    trail.visible = false;
    for (const d of dust) {
      d.t = 1;
      d.sprite.visible = false;
    }
    rest();
  }
  function onDraw() { play("draw"); }
  function onRelease() {
    play(BALISONG_ATTACKS[attackCount % BALISONG_ATTACKS.length]);
    attackCount++;
  }
  function onHit(kind) {
    if (kind === "back") play("backstab");
  }
  function animate(dt) {
    time += dt;
    const sheen = Math.sin(time * 0.55) * 0.55 + time * 0.08;
    for (const mat of look.shimmer) mat.envMapRotation.y = sheen;
    stepDust(dt);
    if (!clip) {
      idle -= dt;
      // 숨 쉬듯 손목이 아주 조금 움직인다 — 칼이 박제처럼 멈춰 있지 않게.
      wrist.rotation.z = Math.sin(time * 0.9) * 0.014;
      wrist.rotation.x = Math.sin(time * 0.63) * 0.01;
      wrist.position.y = Math.sin(time * 1.3) * 0.0016;
      if (idle <= 0) play(BALISONG_FIDGETS[fidgetCount++ % BALISONG_FIDGETS.length]);
      else if (trail.visible) { // 동작이 끝나도 남은 잔상은 마저 사라진다
        for (let i = 0; i < 4; i++) pushTrail(0);
        paintTrail();
      }
      if (!clip) return;
    }
    // 날끝이 한 프레임에 크게 움직여도 띠가 각져 보이지 않게 프레임 사이를 잘게 나눠 기록한다.
    const steps = Math.min(4, Math.ceil(dt * 240));
    for (let i = 1; i <= steps; i++) {
      const t = clipT + (dt * i) / steps;
      poseAt(clip, t);
      pushTrail(balisongTrack(clip.trail, t));
    }
    paintTrail();
    clipT += dt;
    if (clip.glint) {
      const k = (clipT - clip.glint[0]) / (clip.glint[1] - clip.glint[0]);
      glint.visible = k > 0 && k < 1;
      if (glint.visible) {
        glint.position.set(0, -0.004, -0.02 - k * 0.27);
        glint.scale.setScalar(0.03 + Math.sin(k * Math.PI) * 0.055);
      }
    }
    if (clip.dust !== undefined && !dustFired && clipT >= clip.dust) {
      dustFired = true;
      burstDust();
    }
    const events = clip.events;
    while (events && nextEvent < events.length && clipT >= events[nextEvent][0]) model.emitSound?.(events[nextEvent++][1]);
    if (clipT >= clip.dur) {
      clip = null;
      idle = 5.5 + Math.random() * 3;
      rest();
    }
  }
  const model = { group: g, muzzleZ: null, onRelease, animate, reset, onDraw, onHit };
  return model;
}

// 공격은 베기 → 손등 베기 → 찌르기를 돌아가며 쓴다. bend는 날 조각이 손을 늦게 따라오며 휘는 정도, stretch는 조각 사이가 벌어지는 정도다.
const CRYSTAL_KNIFE_ATTACKS = ["slash", "backhand", "thrust"];
const CRYSTAL_KNIFE_CLIPS = {
  slash: {
    dur: 0.46,
    x: [[0, 0], [0.07, 0.08, "out"], [0.2, -0.2], [0.46, 0]],
    y: [[0, 0], [0.07, 0.05, "out"], [0.2, -0.03], [0.46, 0]],
    z: [[0, 0], [0.07, 0.03], [0.2, -0.12], [0.46, 0]],
    rx: [[0, 0], [0.07, 0.3], [0.2, -0.4], [0.46, 0]],
    ry: [[0, 0], [0.07, -0.5], [0.2, 1.02], [0.46, 0]],
    rz: [[0, 0], [0.07, 0.46], [0.2, -0.78], [0.46, 0]],
    bend: [[0, 0], [0.07, 0.3, "out"], [0.2, -0.9], [0.31, 0.34], [0.46, 0]],
    stretch: [[0, 0], [0.08, 0.2], [0.2, 1], [0.34, 0.3], [0.44, 0]],
    trail: [[0.05, 0], [0.09, 1], [0.22, 1], [0.29, 0]],
    chips: 0.17,
  },
  backhand: {
    dur: 0.46,
    x: [[0, 0], [0.08, -0.14, "out"], [0.22, 0.1], [0.46, 0]],
    y: [[0, 0], [0.08, 0.07, "out"], [0.22, -0.05], [0.46, 0]],
    z: [[0, 0], [0.22, -0.11], [0.46, 0]],
    rx: [[0, 0], [0.08, -0.2], [0.22, 0.26], [0.46, 0]],
    ry: [[0, 0], [0.08, 0.86], [0.22, -0.52], [0.46, 0]],
    rz: [[0, 0], [0.08, -0.42], [0.22, 0.6], [0.46, 0]],
    bend: [[0, 0], [0.08, -0.3, "out"], [0.22, 0.86], [0.33, -0.3], [0.46, 0]],
    stretch: [[0, 0], [0.09, 0.2], [0.22, 1], [0.35, 0.3], [0.44, 0]],
    trail: [[0.06, 0], [0.1, 1], [0.24, 1], [0.31, 0]],
    chips: 0.19,
  },
  // 찌르기 — 손이 뒤로 빠졌다가 뻗는 순간 조각들이 앞으로 쏘아져 날이 길어진다.
  thrust: {
    dur: 0.46,
    x: [[0, 0], [0.08, 0.03, "out"], [0.18, -0.1], [0.46, 0]],
    y: [[0, 0], [0.08, -0.03, "out"], [0.18, 0.06], [0.46, 0]],
    z: [[0, 0], [0.08, 0.07, "out"], [0.18, -0.2, "out"], [0.46, 0]],
    rx: [[0, 0], [0.08, 0.14], [0.18, 0.08], [0.46, 0]],
    ry: [[0, 0], [0.08, -0.2], [0.18, 0.42], [0.46, 0]],
    rz: [[0, 0], [0.08, 0.2], [0.18, -0.5, "out"], [0.46, 0]],
    stretch: [[0, 0], [0.09, 0], [0.18, 1.9, "out"], [0.31, 0.5], [0.44, 0]],
    trail: [[0.09, 0], [0.12, 0.7], [0.19, 0.7], [0.25, 0]],
    chips: 0.16,
  },
  // 뒤찌르기(KNIFE_BACKSTAB 머리말) — 찌르는 순간 날이 길게 쏘아졌다가, 조각들이 사방으로 터져 나가(reach) 빠르게 돌고 다시 날로 맞물린다.
  backstab: {
    dur: 1.0,
    x: [[0, 0], [0.07, -0.07, "out"], [0.2, -0.08], [0.62, -0.05], [1.0, 0]],
    y: [[0, 0], [0.07, 0.03, "out"], [0.2, 0.05], [0.74, 0.05], [1.0, 0]],
    z: [[0, 0], [0.07, -0.2, "out"], [0.16, -0.18], [0.32, -0.02], [0.76, -0.02], [1.0, 0]],
    rx: [[0, 0], [0.07, 0.08], [0.32, -0.16], [0.76, -0.16], [1.0, 0]],
    ry: [[0, 0], [0.07, 0.2], [0.32, 0.08], [1.0, 0]],
    rz: [[0, 0], [0.32, -0.22], [0.76, -0.22], [1.0, 0]],
    stretch: [[0, 0], [0.07, 1.7, "out"], [0.14, 0.4], [0.3, 0]],
    open: [[0, 0], [0.12, 0], [0.19, 1, "out"], [0.62, 1], [0.8, 0, "in"]],
    reach: [[0, 1], [0.12, 1], [0.22, 2.1, "out"], [0.46, 1.1], [0.8, 1]],
    spin: [[0.12, 0], [0.8, TAU * 1.5, "out"]],
    // 잔상(trail)은 뺐다 — 짧게 찔렀다 터지는 사이 띠가 넓은 판으로 펴져 보였다(헤드리스 렌더로 확인).
    chips: 0.13,
    flare: 0.8,
    events: [[0.12, "crystalShatter"], [0.79, "crystalSeat"]],
  },
  // 가만히 들고 있으면 조각들이 풀려나 손잡이 앞에서 꽃처럼 한 바퀴 돈 뒤 다시 날로 맞물린다.
  fidget: {
    dur: 1.72,
    open: [[0, 0], [0.38, 1, "out"], [1.3, 1], [1.56, 0, "in"]],
    spin: [[0.1, 0], [1.52, TAU]],
    rx: [[0, 0], [0.4, -0.12], [1.34, -0.12], [1.7, 0]],
    rz: [[0, 0], [0.4, -0.18], [1.34, -0.18], [1.7, 0]],
    y: [[0, 0], [0.4, 0.03], [1.34, 0.03], [1.7, 0]],
    events: [[0.02, "crystalGather"], [1.55, "crystalSeat"]],
    flare: 1.56,
  },
};
const CRYSTAL_KNIFE_DRAW = 0.78; // 꺼낼 때 조각이 다 모이는 시간
const CRYSTAL_KNIFE_FLIGHT = 0.18; // 조각 하나가 날아와 박히는 시간

// 칼의 "크리스탈 칼" 스킨(신성, 사용자 요청) — 날이 한 덩이가 아니라 비스듬히 쪼개진 결정 다섯 조각이고, 빛으로 이어진 채 공중에 떠 있다. 날밑은 결정이 왕관처럼
// 벌어져 있고 손잡이 끝에도 결정이 돋으며, 날 뿌리를 작은 파편 셋이 돈다. 휘두르면 조각들이 채찍처럼 늦게 따라오며 벌어지고, 찌르면 앞으로 쏘아져 날이 길어진다.
// 꺼내면 흩어져 있던 조각이 뿌리부터 하나씩 날아와 박히고, 오래 들고 있으면 꽃처럼 풀려 한 바퀴 돈 뒤 다시 맞물린다. 사거리·피해는 칼과 같다.
function makeCrystalKnife() {
  const heat = { uCrystalTime: { value: 0 }, uCrystalHeat: { value: 0 } };
  const crystal = crystalMaterial(heat, { color: 0x7fd6ff, a: 0x3fd2ff, b: 0x7f9dff, opacity: 0.64 });
  const violet = crystalMaterial(heat, { color: 0xd8b8ff, a: 0xc98bff, b: 0x62e6ff, opacity: 0.84 });
  const silver = crystalSilver();
  const steel = crystalSteel();
  const core = CRYSTAL_CORE.clone();
  const AXIS_Y = -0.01;
  const ROOT_Z = -0.058;

  const g = new THREE.Group();
  const wrist = new THREE.Group(); // 손까지 함께 움직인다
  g.add(wrist);
  const shardAt = (r, len, mat, x, y, z, rx, rz, seed) => {
    const pivot = new THREE.Group();
    pivot.position.set(x, y, z);
    pivot.rotation.set(rx, 0, rz);
    pivot.add(new THREE.Mesh(crystalPrism(r, len, r * 2.3, seed), mat));
    wrist.add(pivot);
    return pivot;
  };

  // 날 — 조각마다 자기 자리를 기억해 두고, 동작은 그 자리에서 얼마나 벗어나는지만 정한다.
  const shards = crystalKnifeShards().map((s, i) => {
    const pivot = new THREE.Group();
    pivot.add(new THREE.Mesh(s.body, crystal), new THREE.Mesh(s.core, core));
    wrist.add(pivot);
    const home = new THREE.Vector3(s.center.x, s.center.y + AXIS_Y, s.center.z + ROOT_Z);
    pivot.position.copy(home);
    return { pivot, home, fwd: -s.center.z };
  });
  const LAST = shards.length - 1;
  const BLADE = 0.38;
  // 조각 사이를 잇는 빛.
  const joints = shards.slice(1).map(() => fxSprite(wrist, 0xa9efff));

  // 날밑 — 강철 받침에 은 테를 두르고, 위아래로 결정이 왕관처럼 벌어진다.
  wrist.add(roundedBox(0.03, 0.05, 0.02, 0.007, steel, 0, AXIS_Y, -0.046));
  wrist.add(box(0.033, 0.054, 0.004, silver, 0, AXIS_Y, -0.038));
  wrist.add(box(0.033, 0.054, 0.004, silver, 0, AXIS_Y, -0.054));
  for (const side of [-1, 1]) {
    const y = AXIS_Y + side * 0.017;
    shardAt(0.0095, 0.082, crystal, 0, y, -0.048, -Math.PI / 2 + side * 0.98, 0, 3 + side);
    shardAt(0.007, 0.056, violet, side * 0.005, y - side * 0.006, -0.054, -Math.PI / 2 + side * 0.52, -side * 0.12, 7 + side);
    shardAt(0.0055, 0.04, crystal, -side * 0.006, y + side * 0.005, -0.044, -Math.PI / 2 + side * 1.42, side * 0.2, 11 + side);
  }

  // 손잡이 — 팔각 강철에 은줄을 감고 양옆으로 빛나는 홈을 냈다. 끝에는 보라 결정이 뒤로 돋는다.
  wrist.add(cyl(0.0135, 0.0165, 0.13, steel, { y: AXIS_Y, z: 0.03, seg: 8 }));
  for (let i = 0; i < 5; i++) wrist.add(ring(0.0162 + i * 0.0002, 0.0012, silver, { y: AXIS_Y, z: -0.022 + i * 0.024, seg: 8, tubeSeg: 5 }));
  for (const side of [-1, 1]) wrist.add(box(0.0016, 0.0058, 0.1, core, side * 0.0162, AXIS_Y, 0.03));
  wrist.add(cyl(0.0172, 0.0172, 0.016, silver, { y: AXIS_Y, z: 0.1, seg: 8 }));
  shardAt(0.0135, 0.05, violet, 0, AXIS_Y, 0.104, Math.PI / 2, 0, 5);

  // 날 뿌리를 도는 파편 셋.
  const orbit = new THREE.Group();
  orbit.position.set(0, AXIS_Y, ROOT_Z - 0.052);
  orbit.rotation.x = 0.26;
  wrist.add(orbit);
  const moons = [0, 1, 2].map((i) => {
    const a = (i / 3) * TAU;
    const pivot = new THREE.Group();
    pivot.position.set(Math.cos(a) * 0.058, Math.sin(a) * 0.058, 0);
    pivot.rotation.z = a;
    pivot.add(new THREE.Mesh(crystalPrism(0.0042, 0.022, 0.009, i + 2), i === 1 ? violet : crystal));
    orbit.add(pivot);
    return pivot;
  });

  wrist.add(makeHand(0, -0.04, 0.12, 0.18));
  g.rotation.set(0.04, 0.62, 0.08); // 날의 넓은 면이 보이게
  g.scale.setScalar(1.06);

  // 날끝이 그리는 잔상.
  const TRAIL = 30;
  const trailPos = new Float32Array(TRAIL * 6);
  const trailCol = new Float32Array(TRAIL * 6);
  const trailPower = new Float32Array(TRAIL);
  const trailGeo = new THREE.BufferGeometry();
  trailGeo.setAttribute("position", new THREE.BufferAttribute(trailPos, 3));
  trailGeo.setAttribute("color", new THREE.BufferAttribute(trailCol, 3));
  const trailIndex = [];
  for (let i = 0; i < TRAIL - 1; i++) {
    const a = i * 2;
    trailIndex.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  trailGeo.setIndex(trailIndex);
  const trail = new THREE.Mesh(trailGeo, new THREE.MeshBasicMaterial({
    vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
  }));
  trail.frustumCulled = false; // 매 프레임 꼭짓점이 바뀐다
  trail.userData.reloadProp = true;
  trail.visible = false;
  g.add(trail);
  const _point = new THREE.Vector3();
  const TIP_LOCAL = new THREE.Vector3(0, 0, -0.078);
  const headColor = new THREE.Color(0xe6fbff);
  const tailColor = new THREE.Color(0x4aa6ff);
  function pushTrail(power) {
    trailPos.copyWithin(6, 0, (TRAIL - 1) * 6);
    trailPower.copyWithin(1, 0, TRAIL - 1);
    wrist.updateMatrix();
    _point.copy(shards[LAST].pivot.position).add(TIP_LOCAL).applyMatrix4(wrist.matrix).toArray(trailPos, 0);
    _point.copy(shards[LAST - 1].pivot.position).applyMatrix4(wrist.matrix).toArray(trailPos, 3);
    trailPower[0] = power;
  }
  function paintTrail() {
    let lit = false;
    for (let i = 0; i < TRAIL; i++) {
      const k = i / (TRAIL - 1);
      const fade = trailPower[i] * (1 - k) ** 2 * 0.42;
      if (fade > 0.004) lit = true;
      const r = (headColor.r + (tailColor.r - headColor.r) * k) * fade;
      const gr = (headColor.g + (tailColor.g - headColor.g) * k) * fade;
      const b = (headColor.b + (tailColor.b - headColor.b) * k) * fade;
      trailCol.set([r, gr, b, r * 0.06, gr * 0.06, b * 0.06], i * 6);
    }
    trailGeo.attributes.position.needsUpdate = true;
    trailGeo.attributes.color.needsUpdate = true;
    trail.visible = lit;
  }

  // 휘두를 때 날에서 떨어져 나가는 작은 조각.
  const chips = Array.from({ length: 9 }, (_, i) => {
    const mesh = new THREE.Mesh(crystalPrism(0.0034, 0.015, 0.007, i), crystal);
    mesh.userData.reloadProp = true;
    mesh.visible = false;
    g.add(mesh);
    return { mesh, vel: new THREE.Vector3(), turn: new THREE.Vector3(), t: 1 };
  });
  function burstChips() {
    wrist.updateMatrix();
    chips.forEach((c, i) => {
      const shard = shards[1 + (i % (shards.length - 1))];
      c.t = 0;
      c.mesh.visible = true;
      c.mesh.position.copy(shard.pivot.position).applyMatrix4(wrist.matrix);
      c.mesh.rotation.set(Math.random() * 6, Math.random() * 6, 0);
      c.vel.set((Math.random() - 0.5) * 0.9, (Math.random() - 0.3) * 0.7, -0.2 - Math.random() * 0.5);
      c.turn.set(Math.random() * 16 - 8, Math.random() * 16 - 8, 0);
    });
  }
  function stepChips(dt) {
    for (const c of chips) {
      if (c.t >= 1) continue;
      c.t = Math.min(1, c.t + dt / 0.44);
      c.mesh.visible = c.t < 1;
      c.vel.y -= dt * 1.5;
      c.mesh.position.addScaledVector(c.vel, dt);
      c.mesh.rotation.x += c.turn.x * dt;
      c.mesh.rotation.y += c.turn.y * dt;
      c.mesh.scale.setScalar(1.15 * (1 - c.t * c.t));
    }
  }

  // 조각이 박히는 순간의 불빛과 다 모였을 때 날을 타고 지나가는 빛.
  const lockGlow = fxSprite(wrist, 0xdff8ff);
  const sweep = fxSprite(wrist, 0xffffff);

  // 꺼낼 때 조각이 흩어져 있던 자리(제자리에서 얼마나 떨어졌는지)와 돌던 양.
  const SCATTER = [[0.12, -0.1, 0.05], [-0.17, 0.05, -0.03], [0.18, 0.09, -0.08], [-0.13, -0.11, -0.13], [0.09, 0.13, -0.18]];
  const TUMBLE = [3.2, -4, 4.6, -3.4, 4.2];
  const lockAt = (i) => 0.2 + i * 0.085;

  let time = 0;
  let clip = null;
  let clipT = 0;
  let nextEvent = 0;
  let chipsFired = false;
  let flareFired = false;
  let attackCount = 0;
  let idle = 7;
  let flare = 0;
  let drawT = CRYSTAL_KNIFE_DRAW;
  let bend = 0;
  let stretch = 0;
  let open = 0; // 꽃처럼 풀린 정도. 공격으로 끊겨도 빠르게 닫힌다
  let spin = 0;
  let reach = 1; // 풀린 조각이 도는 고리의 크기 — 뒤찌르기에서는 사방으로 터져 나갔다 돌아온다

  const v = balisongTrack;
  function poseWrist(c, t) {
    wrist.position.set(v(c.x, t), v(c.y, t), v(c.z, t));
    wrist.rotation.set(v(c.rx, t), v(c.ry, t), v(c.rz, t));
    bend = v(c.bend, t);
    stretch = v(c.stretch, t);
    if (c.open) {
      open = v(c.open, t);
      spin = v(c.spin, t);
      reach = v(c.reach, t, 1);
    }
  }
  function poseShards() {
    const eased = (x) => 1 - (1 - x) ** 3;
    let locking = -1;
    shards.forEach((s, i) => {
      const k = s.fwd / BLADE;
      const p = s.pivot.position.copy(s.home);
      const r = s.pivot.rotation;
      r.set(0, 0, 0);
      // 날이 손을 늦게 따라오며 휜다 — 끝으로 갈수록 크게. 가까이 있으면 조각이 살짝 숨 쉰다.
      p.x += bend * 0.085 * k * k;
      r.y = -bend * 0.75 * k;
      p.z -= stretch * 0.03 * i;
      p.y += Math.sin(time * 1.9 + i * 1.3) * 0.0011 * k;
      r.x = Math.sin(time * 1.3 + i * 2.1) * 0.012;
      if (open > 0) {
        const a = (i / shards.length) * TAU + spin + Math.PI / 2;
        p.x += (Math.cos(a) * 0.088 * reach - p.x) * open;
        p.y += (AXIS_Y + Math.sin(a) * 0.088 * reach - p.y) * open;
        p.z += (ROOT_Z - 0.17 + (i - 2) * 0.014 - p.z) * open;
        r.z = (a - Math.PI / 2) * open;
      }
      if (drawT < CRYSTAL_KNIFE_DRAW) {
        const fly = fxRamp(drawT, lockAt(i) - CRYSTAL_KNIFE_FLIGHT, lockAt(i));
        s.pivot.visible = fly > 0;
        const away = 1 - eased(fly);
        p.x += SCATTER[i][0] * away;
        p.y += SCATTER[i][1] * away;
        p.z += SCATTER[i][2] * away;
        r.x += TUMBLE[i] * away;
        r.z += TUMBLE[i] * 0.7 * away;
        if (fly >= 1 && drawT < lockAt(i) + 0.09) locking = i;
      } else {
        s.pivot.visible = true;
      }
    });
    joints.forEach((sprite, i) => {
      const a = shards[i];
      const b = shards[i + 1];
      sprite.visible = a.pivot.visible && b.pivot.visible && open < 0.4;
      sprite.position.copy(a.pivot.position).lerp(b.pivot.position, 0.5);
      sprite.scale.setScalar(0.02 + stretch * 0.022 + flare * 0.02);
      sprite.material.opacity = 0.5 + Math.sin(time * 3.1 + i * 1.7) * 0.14 + stretch * 0.3;
    });
    lockGlow.visible = locking >= 0;
    if (locking >= 0) {
      const glow = 1 - (drawT - lockAt(locking)) / 0.09;
      lockGlow.position.copy(shards[locking].pivot.position);
      lockGlow.scale.setScalar(0.05 + glow * 0.05);
      lockGlow.material.opacity = glow;
    }
    moons.forEach((pivot, i) => {
      const a = (i / 3) * TAU;
      const reach = 0.058 + stretch * 0.03 + open * 0.05;
      pivot.position.set(Math.cos(a) * reach, Math.sin(a) * reach, 0);
    });
    orbit.visible = drawT >= lockAt(0);
  }
  function rest() {
    wrist.position.set(0, 0, 0);
    wrist.rotation.set(0, 0, 0);
    bend = stretch = 0;
  }
  function play(name) {
    clip = CRYSTAL_KNIFE_CLIPS[name];
    clipT = 0;
    nextEvent = 0;
    chipsFired = false;
    flareFired = false;
  }
  function onDraw() { drawT = 0; }
  function onRelease() {
    drawT = CRYSTAL_KNIFE_DRAW; // 꺼내는 중에 휘두르면 조각이 곧바로 제자리에 있다
    play(CRYSTAL_KNIFE_ATTACKS[attackCount % CRYSTAL_KNIFE_ATTACKS.length]);
    attackCount++;
    flare = Math.max(flare, 0.5);
  }
  function onHit(kind) {
    if (kind !== "back") return;
    play("backstab");
    flare = 1;
  }
  function reset() {
    clip = null;
    drawT = CRYSTAL_KNIFE_DRAW;
    open = spin = flare = 0;
    idle = 7;
    trailPower.fill(0);
    trail.visible = false;
    sweep.visible = false;
    lockGlow.visible = false;
    for (const c of chips) {
      c.t = 1;
      c.mesh.visible = false;
    }
    rest();
    poseShards();
  }
  function animate(dt) {
    time += dt;
    heat.uCrystalTime.value = time;
    flare = Math.max(0, flare - dt * 2.6);
    orbit.rotation.z = time * 1.1;
    for (const pivot of moons) pivot.rotation.x = time * 2.3;
    stepChips(dt);

    if (drawT < CRYSTAL_KNIFE_DRAW) {
      const before = drawT;
      drawT = Math.min(CRYSTAL_KNIFE_DRAW, drawT + dt);
      const up = 1 - smoothRamp(drawT, 0, 0.26);
      if (!clip) {
        wrist.position.set(0, -0.1 * up, 0.03 * up);
        wrist.rotation.set(0.5 * up, 0, -0.2 * up);
      }
      for (let i = 0; i <= LAST; i++) {
        if (before < lockAt(i) && drawT >= lockAt(i)) flare = Math.max(flare, 0.34);
      }
      if (before < lockAt(LAST) && drawT >= lockAt(LAST)) flare = 1;
    }

    // 조각이 다 박힌 직후 빛이 뿌리에서 날끝으로 지나간다.
    const light = fxRamp(drawT, lockAt(LAST) + 0.02, CRYSTAL_KNIFE_DRAW);
    sweep.visible = drawT < CRYSTAL_KNIFE_DRAW && light > 0;
    if (sweep.visible) {
      sweep.position.set(0, AXIS_Y, ROOT_Z - light * BLADE);
      sweep.scale.setScalar(0.05 + Math.sin(light * Math.PI) * 0.07);
    }

    if (clip) {
      // 날끝이 한 프레임에 크게 움직여도 띠가 각져 보이지 않게 프레임 사이를 잘게 나눠 기록한다.
      const steps = Math.min(4, Math.ceil(dt * 240));
      for (let i = 1; i <= steps; i++) {
        const t = clipT + (dt * i) / steps;
        poseWrist(clip, t);
        pushTrail(v(clip.trail, t));
      }
      paintTrail();
      clipT += dt;
      if (clip.chips !== undefined && !chipsFired && clipT >= clip.chips) {
        chipsFired = true;
        burstChips();
      }
      if (clip.flare !== undefined && !flareFired && clipT >= clip.flare) {
        flareFired = true;
        flare = 1;
      }
      const events = clip.events;
      while (events && nextEvent < events.length && clipT >= events[nextEvent][0]) model.emitSound?.(events[nextEvent++][1]);
      if (clipT >= clip.dur) {
        clip = null;
        idle = 7 + Math.random() * 4;
        rest();
      }
    } else {
      if (trail.visible) { // 동작이 끝나도 남은 잔상은 마저 사라진다
        for (let i = 0; i < 4; i++) pushTrail(0);
        paintTrail();
      }
      if (drawT >= CRYSTAL_KNIFE_DRAW) {
        // 숨 쉬듯 손목이 아주 조금 움직인다.
        wrist.rotation.z = Math.sin(time * 0.9) * 0.012;
        wrist.rotation.x = Math.sin(time * 0.63) * 0.009;
        wrist.position.y = Math.sin(time * 1.3) * 0.0015;
        idle -= dt;
        if (idle <= 0) play("fidget");
      }
    }
    if (!clip?.open) {
      open = Math.max(0, open - dt * 9);
      reach = 1;
    }
    heat.uCrystalHeat.value = Math.min(1, flare + stretch * 0.34 + (Math.sin(time * 0.8) * 0.5 + 0.5) ** 8 * 0.3);
    poseShards();
  }
  const model = { group: g, muzzleZ: null, onRelease, animate, reset, onDraw, onHit };
  return model;
}

// ── 달빛 칼(얼티밋 등급 — 사용자 요청 "얼티밋 칼 스킨을 레전드 스킨보다 훨씬 고퀄하고, 세련되게", 뒤에 "좀 더 고퀄이고, 세련되게,
// 그리고 이름을 달빛 칼로 바꿔줘", 다시 "달빛 칼 훨씬 더 고퀄하게") ──────────────────────────────────────────────────────────────
// v3 — 색과 모티프(흑요석 속에 흐르는 성운 · 별, 무지갯빛 날선, 백금, 오팔 구슬, 검은 칠 손잡이, 초승달 · 달무리 고리 · 달의 위상)는
// 그대로 두고(사용자 요청 "달빛 칼 색깔은 원래대로") **모양을 실제로 깎았다**. 예전 날은 윤곽을 얇게 밀어낸 판이라 1인칭에서 바늘처럼 보였다.
//  · 날 — 진짜 칼처럼 단면이 있다: 둥근 등 → 넓은 평면(가운데 홈이 실제로 파여 있다) → 능선(시노기) → 날선으로 갈려 내려가는 연마면.
//    면마다 법선이 달라 빛이 능선에서 꺾이고, 끝 쪽 등은 날처럼 갈려(등날) 날끝이 위로 휘어 오른다. 뿌리는 좁아져 오팔 구슬 속으로 들어간다.
//    연마면에는 물결치는 하몬 아래로 보는 각도마다 색이 흐르는 무지갯빛 막이 끼고, 그 경계에 작은 별가루(니에)가 반짝인다.
//    홈 안에는 초승달에서 보름달까지 차오르는 달의 위상 다섯이 상감돼 있고, 날선 밖으로 무지갯빛이 옅게 번진다.
//  · 날밑 — 판이 아니라 가운데(등)가 두껍고 뿔 끝으로 가늘어지는 입체 초승달. 오팔 구슬은 백금 테 · 발에 물려 백금 대 위에 앉는다.
//  · 손잡이 — 검은 칠 끈 세 가닥씩이 서로 반대로 감기며 교차할 때마다 위 · 아래가 바뀌고(실제 쓰카마키), 그 사이 마름모 창으로 백금 바탕이
//    보인다. 앞에는 홈 파인 백금 테(후치), 끝에는 백금 마개(가시라), 그 뒤에 작은 입체 초승달이 떠서 돈다.
//  · 달무리 고리 — 납작한 백금 띠 고리(금강석 셋)와 안쪽의 가는 고리가 서로 다른 기울기로 반대로 돈다.
// 꺼내면 달무리 고리가 펼쳐지고 보름달 구슬이 밝아진 뒤, 날이 뿌리부터 달빛으로 그려지며 차오르다 날끝에서 별빛이 한 번 터진다.
// 휘두르면 흰빛에서 무지갯빛으로 옅어지는 잔상이 남고, 앞을 찌르면 날끝에서 빛이 튀며, 뒤를 찌르면 고리가 번쩍이고 빛이 크게 터진다.
// 사거리 · 피해는 칼과 같다. 무기 id는 저장 호환 때문에 ultimateKnife 그대로다.
const MOON_AXIS_Y = -0.01;
const MOON_ROOT_Z = -0.056; // 날이 시작하는 자리 — 보름달 구슬 속
const MOON_LEN = 0.39;
const MOON_H = 0.024; // 가운데 줄에서 날선까지(가장 넓은 곳)
const MOON_SPINE = 0.7; // 등 쪽 폭(날 쪽 대비)
const MOON_CURVE = 0.03; // 날끝이 등 쪽으로 휘어 오르는 높이
const MOON_THICK = 0.0029; // 등의 반두께
const MOON_SHINOGI = 0.56; // 평면이 끝나고 연마면이 시작하는 자리(등 0 → 날선 1)
const MOON_FULLER = [0.13, 0.41]; // 홈이 파인 자리(같은 잣대)
const MOON_HALO_Z = -0.082; // 달무리 고리의 중심
const MOON_DRAW = 1.0; // 꺼내는 연출 길이
// 날의 윤곽(t = 뿌리 0 → 끝 1) — 가운데 줄은 휘어 오르고, 날 쪽은 배가 살짝 불렀다가 끝으로 모이며, 등은 62%부터 깎여 내려간다(클립 포인트).
// 뿌리 13%는 좁아져 구슬 속으로 들어간다. 셰이더(MOON_GLSL)와 같은 식이다.
const moonSS = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
const moonCenter = (t) => MOON_CURVE * t * t;
const moonRoot = (t) => 0.45 + 0.55 * moonSS(0, 0.13, t);
const moonHalf = (t) => MOON_H * moonRoot(t) * (1 + 0.14 * Math.sin(Math.PI * t)) * (1 - t ** 2.6); // 가운데 줄 → 날선
const moonSpineHalf = (t) => MOON_H * MOON_SPINE * moonRoot(t) * (1 - t ** 2.6) * (1 - 0.6 * moonSS(0.6, 1, t)); // 가운데 줄 → 등
const moonFullerK = (t) => moonSS(0.03, 0.09, t) * (1 - moonSS(0.5, 0.6, t));
const MOON_GLSL = /* glsl */ `
  const float MOON_LEN = ${MOON_LEN.toFixed(4)};
  const float MOON_SHINOGI = ${MOON_SHINOGI.toFixed(3)};
  float moonC(float t) { return ${MOON_CURVE.toFixed(4)} * t * t; }
  float moonRoot(float t) { return 0.45 + 0.55 * smoothstep(0.0, 0.13, t); }
  float moonH(float t) { return ${MOON_H.toFixed(4)} * moonRoot(t) * (1.0 + 0.14 * sin(3.14159 * t)) * (1.0 - pow(t, 2.6)); }
  float moonS(float t) { return ${(MOON_H * MOON_SPINE).toFixed(5)} * moonRoot(t) * (1.0 - pow(t, 2.6)) * (1.0 - 0.6 * smoothstep(0.6, 1.0, t)); }
  float moonFuller(float t) { return smoothstep(0.03, 0.09, t) * (1.0 - smoothstep(0.5, 0.6, t)); }
`;
const MOON_WHITE = new THREE.Color(0xffffff);
// 무지갯빛 — 셰이더의 prism()과 같은 식(코사인 팔레트). 잔상 · 달가루 · 빛 조각 · 고리 빛에 쓴다.
const moonPrism = (h, out) => out.setRGB(
  0.56 + 0.44 * Math.cos(TAU * h),
  0.56 + 0.44 * Math.cos(TAU * (h + 0.33)),
  0.56 + 0.44 * Math.cos(TAU * (h + 0.67)),
);

// 날의 반두께 — v는 등 0 → 날선 1. 둥근 등 → 평면(살짝 얇아진다) → 능선 → 날선까지 갈려 내려가는 연마면. 홈은 반원으로 파이고,
// 끝 쪽 등은 날처럼 갈리며(등날), 날끝으로 갈수록 얇아져 끝에서 0이 된다.
function moonHalfThick(v, t) {
  const T = MOON_THICK * (1 - 0.62 * t ** 1.3) * Math.sqrt(Math.max(0, 1 - t ** 8));
  let z;
  if (v < 0.05) z = T * Math.sqrt(Math.max(0, 1 - (1 - v / 0.05) ** 2));
  else if (v <= MOON_SHINOGI) z = T * (1 - (0.1 * (v - 0.05)) / (MOON_SHINOGI - 0.05));
  else z = T * 0.9 * ((1 - v) / (1 - MOON_SHINOGI)) ** 0.92;
  const f = moonFullerK(t);
  const [f0, f1] = MOON_FULLER;
  if (f > 0 && v > f0 && v < f1) {
    const k = (v - f0) / (f1 - f0);
    z -= MOON_THICK * 0.42 * f * Math.sqrt(Math.max(0, 1 - (2 * k - 1) ** 2));
  }
  const fe = moonSS(0.62, 0.9, t);
  if (fe > 0 && v < 0.34) z *= 1 - fe * 0.85 * (1 - v / 0.34);
  return Math.max(z, 0.00008);
}

// 격자 면 — us × vs 자리마다 fn(u, v)가 점을 준다. 바깥(outward)을 향하도록 감는 방향을 맞춘다(가운데 점의 법선을 보고 뒤집는다).
function moonStrip(us, vs, fn, outward) {
  const pos = [];
  for (const u of us) for (const v of vs) pos.push(...fn(u, v));
  const nv = vs.length;
  const idx = [];
  for (let i = 0; i < us.length - 1; i++) {
    for (let j = 0; j < nv - 1; j++) {
      const a = i * nv + j;
      idx.push(a, a + nv, a + 1, a + nv, a + nv + 1, a + 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const n = geo.attributes.normal;
  const mid = Math.floor(us.length / 2) * nv + Math.floor(nv / 2);
  if (n.getX(mid) * outward[0] + n.getY(mid) * outward[1] + n.getZ(mid) * outward[2] < 0) {
    for (let k = 0; k < idx.length; k += 3) [idx[k + 1], idx[k + 2]] = [idx[k + 2], idx[k + 1]];
    geo.setIndex(idx);
    geo.computeVertexNormals();
  }
  return geo;
}

// 날 — 로컬 X가 날 길이, Y가 높이, Z가 두께다. 평면(등 ~ 능선)과 연마면(능선 ~ 날선)을 따로 만들어 능선 · 날선의 모서리가 선다.
function moonBladeGeometry() {
  const us = [-0.03, -0.015]; // 뿌리 속 — 구슬 안에 묻힌다
  const NS = 120;
  for (let i = 0; i <= NS; i++) us.push(i / NS);
  const upperV = [0, 0.004, 0.012, 0.024, 0.038, 0.05, 0.07, 0.095, 0.115, 0.13, 0.136, 0.15, 0.17, 0.195, 0.22, 0.25, 0.28, 0.31, 0.34,
    0.365, 0.385, 0.4, 0.41, 0.425, 0.46, 0.51, MOON_SHINOGI];
  const grindV = [MOON_SHINOGI, 0.6, 0.65, 0.7, 0.76, 0.82, 0.87, 0.92, 0.96, 0.985, 1];
  const parts = [];
  for (const side of [1, -1]) {
    const point = (u, v) => {
      const t = Math.max(0, u);
      const ys = moonCenter(t) + moonSpineHalf(t);
      const ye = moonCenter(t) - moonHalf(t);
      return [u * MOON_LEN, ys - v * (ys - ye), side * moonHalfThick(v, t)];
    };
    parts.push(moonStrip(us, upperV, point, [0, 0, side]), moonStrip(us, grindV, point, [0, 0, side]));
  }
  return mergeGeometries(parts);
}

// 날선 밖으로 번지는 무지갯빛 — 날선에서 바깥(날선의 법선 쪽)으로 뻗는 얇은 띠. aK는 날선 0 → 바깥 1.
function moonEdgeGlowGeometry() {
  const N = 90;
  const pos = [];
  const aT = [];
  const aK = [];
  const idx = [];
  const edgeY = (t) => moonCenter(t) - moonHalf(t);
  for (let i = 0; i <= N; i++) {
    const t = 0.03 + (i / N) * 0.97;
    const y = edgeY(t);
    const d = 0.002;
    const slope = (edgeY(Math.min(1, t + d)) - edgeY(Math.max(0, t - d))) / (2 * d * MOON_LEN);
    const len = Math.hypot(slope, 1);
    const w = (0.0075 * (1 - t ** 3) + 0.0012) * moonSS(0.03, 0.18, t); // 뿌리(구슬 곁)에서는 번지지 않는다
    pos.push(t * MOON_LEN, y, 0, t * MOON_LEN + (slope / len) * w, y - w / len, 0);
    aT.push(t, t);
    aK.push(0, 1);
    if (i < N) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("aT", new THREE.Float32BufferAttribute(aT, 1));
  geo.setAttribute("aK", new THREE.Float32BufferAttribute(aK, 1));
  geo.setIndex(idx);
  return geo;
}

// 둥근 단면(초타원)의 한 점 — n이 2면 타원, 클수록 모서리가 둥근 네모에 가깝다.
const moonSuper = (psi, ra, rb, n) => {
  const c = Math.cos(psi);
  const s = Math.sin(psi);
  return [ra * Math.sign(c) * Math.abs(c) ** (2 / n), rb * Math.sign(s) * Math.abs(s) ** (2 / n)];
};
// 길을 따라 단면을 쓸어 만든 관. frame(s)는 그 자리의 중심 p와 단면의 두 축 a(바깥) · b를, radii(s, ψ)는 [a 쪽, b 쪽] 거리를 준다.
// 둘레는 이음매 없이 이어 붙인다(같은 점을 두 번 두지 않아 법선이 갈라지지 않는다).
function moonSweep(n, m, frame, radii) {
  const pos = [];
  for (let i = 0; i <= n; i++) {
    const s = i / n;
    const { p, a, b } = frame(s);
    for (let j = 0; j < m; j++) {
      const [ra, rb] = radii(s, (j / m) * TAU);
      pos.push(p.x + a.x * ra + b.x * rb, p.y + a.y * ra + b.y * rb, p.z + a.z * ra + b.z * rb);
    }
  }
  const idx = [];
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < m; j++) {
      const a = i * m + j;
      const b = i * m + ((j + 1) % m);
      idx.push(a, a + m, b, a + m, b + m, b);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  // 바깥을 향하는지 — 가운데 고리의 첫 점(a 쪽)의 법선이 a를 향해야 한다.
  const mid = Math.floor(n / 2);
  const { a } = frame(mid / n);
  const nm = geo.attributes.normal;
  if (nm.getX(mid * m) * a.x + nm.getY(mid * m) * a.y + nm.getZ(mid * m) * a.z < 0) {
    for (let k = 0; k < idx.length; k += 3) [idx[k + 1], idx[k + 2]] = [idx[k + 2], idx[k + 1]];
    geo.setIndex(idx);
    geo.computeVertexNormals();
  }
  return geo;
}

// 입체 초승달 — XY 평면의 원 둘레를 따라 쓸고, 가운데(등)가 두껍고 뿔 끝으로 갈수록 가늘다. 바깥 둘레는 늘 반지름 R이고,
// 뿔은 +X 쪽을 향한다(open은 뿔 끝이 +X에서 벌어진 각도).
function moonCrescentGeometry(R, thick, width, open) {
  const prof = (s) => Math.sin(Math.PI * s) ** 0.75;
  return moonSweep(110, 16, (s) => {
    const ang = open + (TAU - 2 * open) * s;
    const radial = new THREE.Vector3(Math.cos(ang), Math.sin(ang), 0);
    const b = thick * prof(s) + 0.0003;
    return { p: radial.clone().multiplyScalar(R - b / 2), a: radial, b: new THREE.Vector3(0, 0, 1) };
  }, (s, psi) => {
    const k = prof(s);
    return moonSuper(psi, (thick * k + 0.0003) / 2, (width * (0.08 + 0.92 * k ** 0.6)) / 2, 2.2);
  });
}

// 손잡이 감개 끈 한 가닥 — 바탕(반지름 rCore(z)) 위를 dir 방향으로 감는다. 반대 방향 끈과 교차할 때마다 위 · 아래가 바뀐다
// (N가닥씩이면 N·ω·z가 π의 배수인 자리에서 만난다 — 그 자리마다 cos가 ±1로 번갈아 바뀌므로 한쪽은 올라가고 한쪽은 내려간다).
function moonWrapGeometry(z0, z1, rCore, dir, phase, turns, N, width, thick) {
  const L = z1 - z0;
  const w = (TAU * turns) / L;
  const lift = thick * 1.08;
  return moonSweep(Math.ceil(turns * 110), 10, (s) => {
    const zl = s * L;
    const ang = dir * w * zl + phase;
    const over = 0.5 + 0.5 * Math.max(-1, Math.min(1, dir * Math.cos(N * w * zl) * 1.6));
    const r = rCore(z0 + zl) + thick / 2 + lift * over;
    const radial = new THREE.Vector3(Math.cos(ang), Math.sin(ang), 0);
    const tangent = new THREE.Vector3(-Math.sin(ang) * r * dir * w, Math.cos(ang) * r * dir * w, 1).normalize();
    return {
      p: new THREE.Vector3(Math.cos(ang) * r, MOON_AXIS_Y + Math.sin(ang) * r, z0 + zl),
      a: radial,
      b: new THREE.Vector3().crossVectors(tangent, radial).normalize(),
    };
  }, (s, psi) => moonSuper(psi, thick / 2, width / 2, 4));
}

// 날의 재질 — 흑요석 바탕에 흐르는 성운 · 반짝이는 별, 홈 속의 달의 위상 상감, 연마면의 하몬 · 무지갯빛 막 · 니에, 무지갯빛 날선 · 등선,
// 유리처럼 매끈한 반사(면마다 법선이 달라 능선에서 빛이 꺾인다), 날을 달리는 빛, 꺼낼 때 그려지는 앞줄.
// 등 → 날선 자리(v)는 꼭짓점 값이 아니라 위치로 계산한다(윤곽 식이 JS와 같다).
function moonBladeMaterial(uniforms) {
  return new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      varying vec3 vPos;
      varying vec3 vN;
      varying vec3 vView;
      void main() {
        vPos = position;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vN = normalize(normalMatrix * normal);
        vView = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uReveal;
      uniform float uFlare;
      uniform float uSweep;
      varying vec3 vPos;
      varying vec3 vN;
      varying vec3 vView;
      ${MOON_GLSL}
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float vnoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      float fbm(vec2 p) {
        float s = 0.0;
        float a = 0.5;
        for (int i = 0; i < 4; i++) { s += a * vnoise(p); p = p * 2.03 + 7.1; a *= 0.5; }
        return s;
      }
      vec3 prism(float h) { return 0.56 + 0.44 * cos(6.28318 * (h + vec3(0.0, 0.33, 0.67))); }
      void main() {
        float t = clamp(vPos.x / MOON_LEN, 0.0, 1.0);
        float front = uReveal * 1.1 - 0.05; // 꺼내는 중 — 날이 이 자리까지만 그려져 있다
        if (t > front) discard;
        float ys = moonC(t) + moonS(t);
        float ye = moonC(t) - moonH(t);
        float v = clamp((ys - vPos.y) / max(ys - ye, 0.0004), 0.0, 1.0); // 등 0 → 날선 1
        vec3 N = normalize(vN);
        vec3 V = normalize(vView);
        float facing = abs(dot(N, V));
        float grind = smoothstep(MOON_SHINOGI - 0.008, MOON_SHINOGI + 0.008, v); // 연마면
        float rim = smoothstep(0.9, 0.995, v); // 날선
        float spine = 1.0 - smoothstep(0.0, 0.035, v); // 등선
        float fk = moonFuller(t);
        float inFuller = fk * smoothstep(0.125, 0.145, v) * (1.0 - smoothstep(0.395, 0.415, v));
        // 흑요석 바탕 위의 성운 — 날을 따라 뿌리에서 끝으로 천천히 흐른다.
        vec2 p = vPos.xy * vec2(30.0, 60.0);
        float neb = fbm(p + vec2(-uTime * 0.35, uTime * 0.08));
        float neb2 = fbm(p * 1.6 + vec2(uTime * 0.21, -uTime * 0.12) + 3.7);
        vec3 col = vec3(0.010, 0.012, 0.028);
        col += vec3(0.05, 0.08, 0.26) * smoothstep(0.42, 0.9, neb);
        col += vec3(0.20, 0.07, 0.30) * smoothstep(0.58, 0.95, neb2) * 0.7;
        // 별 — 칸마다 하나씩, 반짝이는 박자가 다 다르다.
        vec2 sp = vPos.xy * 230.0;
        vec2 cell = floor(sp);
        float h = hash(cell);
        vec2 off = vec2(hash(cell + 3.1), hash(cell + 7.7)) - 0.5;
        float star = step(0.82, h) * smoothstep(0.26, 0.0, length(fract(sp) - 0.5 - off * 0.5));
        float tw = 0.3 + 0.7 * (0.5 + 0.5 * sin(uTime * (1.5 + h * 4.0) + h * 40.0));
        col += vec3(0.88, 0.92, 1.0) * star * tw * 1.5 * (1.0 - rim) * (1.0 - grind * 0.5);
        // 홈 — 한 겹 더 깊은 밤하늘. 가운데 줄을 따라 초승달 → 보름달 다섯이 상감돼 있다.
        col = mix(col, col * 0.5 + vec3(0.004, 0.008, 0.03), inFuller * 0.7);
        float inlay = 0.0;
        for (int i = 0; i < 5; i++) {
          float ti = 0.12 + float(i) * 0.085;
          float k = float(i + 1) / 5.0;
          float ysi = moonC(ti) + moonS(ti);
          float yei = moonC(ti) - moonH(ti);
          vec2 q = (vPos.xy - vec2(ti * MOON_LEN, ysi - 0.27 * (ysi - yei))) / 0.0036;
          float dq = length(q);
          inlay += smoothstep(0.16, 0.0, abs(dq - 1.0)) * 0.35;
          inlay += step(dq, 1.0) * step((1.0 - 2.0 * k) * sqrt(max(0.0, 1.0 - q.y * q.y)), q.x);
        }
        col += vec3(0.86, 0.9, 1.0) * inlay * inFuller * (0.6 + 0.2 * sin(uTime * 1.1) + uFlare * 0.6);
        // 하몬 — 연마면 속 물결치는 경계. 그 아래(날 쪽)에는 보는 각도마다 색이 흐르는 무지갯빛 막이 안개처럼 끼고,
        // 경계에는 작은 별가루(니에)가 반짝인다.
        float hamon = 0.72 + 0.035 * sin(t * 46.0 + 1.3) + 0.02 * sin(t * 97.0 + 0.4) + 0.012 * sin(t * 171.0);
        float below = smoothstep(hamon - 0.014, hamon + 0.014, v) * grind;
        float mist = fbm(vPos.xy * vec2(140.0, 320.0) + vec2(uTime * 0.05, 0.0));
        vec3 film = prism(t * 0.85 - uTime * 0.16 + (1.0 - facing) * 0.9 + v * 0.35);
        col += film * (0.16 + 0.34 * mist) * below;
        vec2 np = vPos.xy * 900.0;
        vec2 nc = floor(np);
        float nh = hash(nc + 11.0);
        float nie = step(0.8, nh) * smoothstep(0.38, 0.0, length(fract(np) - 0.5)) * exp(-pow((v - hamon) * 34.0, 2.0)) * grind;
        col += vec3(1.0) * nie * (0.55 + 0.45 * sin(uTime * 3.0 + nh * 30.0));
        // 능선 — 가는 빛 한 줄.
        col += vec3(0.6, 0.68, 0.95) * exp(-pow((v - MOON_SHINOGI) * 110.0, 2.0)) * 0.22;
        // 날선은 무지갯빛이 날을 따라 흐르고, 등과 끝 쪽 등날에도 무지갯빛이 비친다.
        vec3 pc = prism(t * 0.85 - uTime * 0.16 + v * 0.05);
        float falseEdge = smoothstep(0.62, 0.9, t) * (1.0 - smoothstep(0.05, 0.3, v));
        col = mix(col, pc * 1.15 + 0.08, rim * 0.95);
        col = mix(col, pc * 0.9 + 0.05, spine * 0.55);
        col = mix(col, pc * 0.8 + 0.04, falseEdge * 0.45);
        col += pc * (rim + spine * 0.5 + below * 0.35) * uFlare * 0.9;
        // 유리처럼 매끈한 겉면 — 하늘 · 바닥이 비치는 반사와 길쭉한 소프트박스 한 줄, 날카로운 하이라이트. 면마다 법선이 달라
        // 평면 · 연마면 · 등이 서로 다르게 빛난다.
        vec3 R = reflect(-V, N);
        vec3 env = mix(vec3(0.012, 0.016, 0.04), vec3(0.3, 0.36, 0.58), smoothstep(-0.25, 0.85, R.y));
        env += vec3(0.9, 0.95, 1.0) * exp(-pow((R.y - 0.42) * 6.0, 2.0)) * smoothstep(-0.7, 0.2, R.x) * 0.75;
        float fres = 0.05 + 0.95 * pow(1.0 - facing, 5.0);
        col += env * (0.16 + fres * 0.85) * (1.0 - rim * 0.5);
        vec3 L = normalize(vec3(-0.35, 0.75, 0.55));
        col += vec3(1.0) * pow(max(dot(N, normalize(L + V)), 0.0), 140.0) * 1.2;
        // 빛이 뿌리에서 날끝으로 달린다(꺼낼 때 · 가만히 들고 있을 때 가끔 · 뒤 찌르기).
        float sw = uSweep < 0.0 ? 0.0 : exp(-pow((t - uSweep) * 13.0, 2.0));
        col += mix(vec3(1.0), pc, 0.35) * sw * (0.45 + rim * 1.3 + grind * 0.4);
        // 꺼내는 중 — 날이 그려지는 맨 앞줄이 밝게 빛난다.
        float fr = uReveal < 1.0 ? smoothstep(0.07, 0.0, front - t) : 0.0;
        col += mix(vec3(1.0), pc, 0.5) * fr * 2.4;
        col *= 1.0 + uFlare * 0.25;
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

// 날선 밖 무지갯빛의 재질 — 날선에서 멀어질수록 옅어지고, 날을 따라 천천히 숨 쉬며, 휘두르거나 맞히면(flare) · 빛이 달리면(sweep) 밝아진다.
function moonEdgeGlowMaterial(uniforms) {
  return new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      attribute float aT;
      attribute float aK;
      varying float vT;
      varying float vK;
      void main() {
        vT = aT;
        vK = aK;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uReveal;
      uniform float uFlare;
      uniform float uSweep;
      varying float vT;
      varying float vK;
      vec3 prism(float h) { return 0.56 + 0.44 * cos(6.28318 * (h + vec3(0.0, 0.33, 0.67))); }
      void main() {
        if (vT > uReveal * 1.1 - 0.05) discard;
        vec3 pc = prism(vT * 0.85 - uTime * 0.16);
        float sw = uSweep < 0.0 ? 0.0 : exp(-pow((vT - uSweep) * 10.0, 2.0));
        float pulse = 0.5 + 0.5 * sin(uTime * 1.7 - vT * 9.0);
        float a = pow(1.0 - vK, 2.4) * (0.14 + 0.1 * pulse + 0.55 * uFlare + 0.9 * sw) * smoothstep(0.03, 0.18, vT);
        gl_FragColor = vec4(mix(pc, vec3(1.0), 0.25), a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

// 초승달 — 큰 원에서 앞으로 비낀 원을 덜어 낸 모양(날밑 · 손잡이 끝). R 큰 원, d 비낀 거리, r 덜어 낼 원.
function crescentShape(R, d, r) {
  const ix = (R * R - r * r + d * d) / (2 * d);
  const iy = Math.sqrt(R * R - ix * ix);
  const outerA = Math.atan2(iy, ix);
  const innerA = Math.atan2(iy, ix - d);
  const moon = new THREE.Shape();
  moon.absarc(0, 0, R, outerA, TAU - outerA, false);
  moon.absarc(d, 0, r, TAU - innerA, innerA, true);
  return moon;
}

// 보름달 겉면 — 밝은 고지 위에 어두운 바다 몇 곳과 크고 작은 구덩이(가장자리가 어둡고 가운데가 밝다). 한 번 그려 나눠 쓴다.
let moonSurfaceTex = null;
function moonSurfaceTexture() {
  if (moonSurfaceTex) return moonSurfaceTex;
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 256;
  const c = canvas.getContext("2d");
  c.fillStyle = "#ecebf3";
  c.fillRect(0, 0, 512, 256);
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const blob = (x, y, r, color) => {
    for (const dx of [-512, 0, 512]) { // 이음매에서 끊기지 않게 좌우로 한 번씩 더 그린다
      const g = c.createRadialGradient(x + dx, y, 0, x + dx, y, r);
      g.addColorStop(0, color);
      g.addColorStop(1, "rgba(0,0,0,0)");
      c.fillStyle = g;
      c.beginPath();
      c.arc(x + dx, y, r, 0, Math.PI * 2);
      c.fill();
    }
  };
  for (let i = 0; i < 9; i++) blob(rnd() * 512, 50 + rnd() * 150, 26 + rnd() * 46, "rgba(120,118,150,0.38)"); // 바다
  for (let i = 0; i < 70; i++) { // 구덩이
    const x = rnd() * 512;
    const y = 20 + rnd() * 216;
    const r = 2 + rnd() ** 2.5 * 14;
    blob(x, y, r * 1.25, "rgba(95,92,125,0.32)");
    blob(x - r * 0.15, y - r * 0.15, r * 0.7, "rgba(255,255,255,0.45)");
  }
  moonSurfaceTex = new THREE.CanvasTexture(canvas);
  moonSurfaceTex.colorSpace = THREE.SRGBColorSpace;
  return moonSurfaceTex;
}

// 네 갈래 별빛 — 날끝에서 번쩍이는 빛(꺼낼 때 · 찌를 때 · 맞혔을 때).
let moonGlintTex = null;
function moonGlintTexture() {
  if (moonGlintTex) return moonGlintTex;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const c = canvas.getContext("2d");
  const core = c.createRadialGradient(64, 64, 0, 64, 64, 64);
  core.addColorStop(0, "rgba(255,255,255,1)");
  core.addColorStop(0.1, "rgba(255,255,255,0.85)");
  core.addColorStop(0.35, "rgba(190,210,255,0.2)");
  core.addColorStop(1, "rgba(0,0,0,0)");
  c.fillStyle = core;
  c.fillRect(0, 0, 128, 128);
  c.globalCompositeOperation = "lighter";
  const ray = (len, width, angle) => {
    c.save();
    c.translate(64, 64);
    c.rotate(angle);
    const g = c.createLinearGradient(-len, 0, len, 0);
    g.addColorStop(0, "rgba(255,255,255,0)");
    g.addColorStop(0.5, "rgba(255,255,255,0.95)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    c.fillStyle = g;
    c.fillRect(-len, -width / 2, len * 2, width);
    c.restore();
  };
  ray(64, 3, 0);
  ray(64, 3, Math.PI / 2);
  ray(28, 2, Math.PI / 4);
  ray(28, 2, -Math.PI / 4);
  moonGlintTex = new THREE.CanvasTexture(canvas);
  moonGlintTex.colorSpace = THREE.SRGBColorSpace;
  return moonGlintTex;
}

// 공격은 베기 → 손등 베기 → 찌르기를 돌아가며 쓴다. 칼이 가벼워 크리스탈 칼보다 손목을 짧고 빠르게 꺾는다.
const MOON_KNIFE_ATTACKS = ["slash", "backhand", "thrust"];
const MOON_KNIFE_CLIPS = {
  slash: {
    dur: 0.42,
    x: [[0, 0], [0.06, 0.07, "out"], [0.18, -0.19], [0.42, 0]],
    y: [[0, 0], [0.06, 0.045, "out"], [0.18, -0.035], [0.42, 0]],
    z: [[0, 0], [0.06, 0.025], [0.18, -0.11], [0.42, 0]],
    rx: [[0, 0], [0.06, 0.28], [0.18, -0.38], [0.42, 0]],
    ry: [[0, 0], [0.06, -0.48], [0.18, 0.98], [0.42, 0]],
    rz: [[0, 0], [0.06, 0.44], [0.18, -0.74], [0.42, 0]],
    trail: [[0.04, 0], [0.08, 1], [0.2, 1], [0.27, 0]],
  },
  backhand: {
    dur: 0.42,
    x: [[0, 0], [0.07, -0.13, "out"], [0.2, 0.1], [0.42, 0]],
    y: [[0, 0], [0.07, 0.065, "out"], [0.2, -0.05], [0.42, 0]],
    z: [[0, 0], [0.2, -0.1], [0.42, 0]],
    rx: [[0, 0], [0.07, -0.2], [0.2, 0.24], [0.42, 0]],
    ry: [[0, 0], [0.07, 0.84], [0.2, -0.5], [0.42, 0]],
    rz: [[0, 0], [0.07, -0.4], [0.2, 0.58], [0.42, 0]],
    trail: [[0.05, 0], [0.09, 1], [0.22, 1], [0.29, 0]],
  },
  // 찌르기 — 손이 살짝 빠졌다가 곧게 뻗는다. 뻗는 끝에서 날끝 별빛이 한 번 반짝인다(glint).
  thrust: {
    dur: 0.42,
    x: [[0, 0], [0.07, 0.025, "out"], [0.16, -0.09], [0.42, 0]],
    y: [[0, 0], [0.07, -0.025, "out"], [0.16, 0.05], [0.42, 0]],
    z: [[0, 0], [0.07, 0.065, "out"], [0.16, -0.22, "out"], [0.42, 0]],
    rx: [[0, 0], [0.07, 0.12], [0.16, 0.07], [0.42, 0]],
    ry: [[0, 0], [0.07, -0.18], [0.16, 0.36], [0.42, 0]],
    rz: [[0, 0], [0.07, 0.18], [0.16, -0.46, "out"], [0.42, 0]],
    trail: [[0.08, 0], [0.11, 0.7], [0.17, 0.7], [0.23, 0]],
    glint: 0.16,
  },
  // 뒤찌르기(KNIFE_BACKSTAB 머리말) — 찔러 넣은 날을 초승달을 그리며 뽑아 올려(왼쪽 위 → 오른쪽으로 휘어 돈다) 똑바로 세운다. 세우는
  // 순간 달무리 고리가 맞물리고 빛이 날을 따라 달린다.
  backstab: {
    dur: 0.98,
    x: [[0, 0], [0.06, -0.08, "out"], [0.22, -0.1], [0.4, -0.18, "out"], [0.6, -0.08], [0.8, -0.04], [0.98, 0]],
    y: [[0, 0], [0.06, 0.04, "out"], [0.22, 0.04], [0.4, 0.06], [0.6, 0.1, "out"], [0.8, 0.1], [0.98, 0]],
    z: [[0, 0], [0.06, -0.2, "out"], [0.22, -0.18], [0.4, -0.08], [0.8, -0.04], [0.98, 0]],
    rx: [[0, 0], [0.06, 0.08], [0.22, 0.08], [0.4, 0.3], [0.6, 1.0, "out"], [0.8, 1.0], [0.98, 0]],
    ry: [[0, 0], [0.06, 0.2], [0.4, 0.85], [0.6, 0.3], [0.8, 0.3], [0.98, 0]],
    rz: [[0, 0], [0.22, -0.2], [0.4, 0.6], [0.6, -0.1], [0.98, 0]],
    align: [[0, 0], [0.5, 0], [0.62, 1, "out"], [0.84, 1], [0.98, 0]],
    spin: [[0, 0], [0.1, 1], [0.84, 1], [0.98, 0]],
    trail: [[0.22, 0], [0.3, 1], [0.6, 1], [0.68, 0]],
    sweep: 0.62,
    events: [[0.6, "ultimateAlign"]],
  },
  // 가만히 들고 있으면 날을 비스듬히 세워 달빛에 비춰 본다 — 달무리 고리가 빨라지며 똑바로 서는 순간 빛이 날을 따라 달린다.
  admire: {
    dur: 2.0,
    x: [[0, 0], [0.45, -0.02], [1.5, -0.02], [2.0, 0]],
    y: [[0, 0], [0.45, 0.035], [1.5, 0.035], [2.0, 0]],
    z: [[0, 0], [0.45, 0.02], [1.5, 0.02], [2.0, 0]],
    rx: [[0, 0], [0.45, -0.22], [1.5, -0.22], [2.0, 0]],
    ry: [[0, 0], [0.45, 0.52], [1.5, 0.52], [2.0, 0]],
    rz: [[0, 0], [0.45, -0.12], [1.5, -0.12], [2.0, 0]],
    align: [[0, 0], [0.5, 0], [0.95, 1, "out"], [1.45, 1], [1.85, 0]],
    spin: [[0, 0], [0.4, 1], [1.5, 1], [1.95, 0]],
    sweep: 0.98,
    events: [[0.05, "ultimateHum"], [0.95, "ultimateAlign"]],
  },
};

function makeMoonlightKnife() {
  const env = studioEnv();
  const uniforms = {
    uTime: { value: 1.7 }, uReveal: { value: 1 }, uFlare: { value: 0 }, uSweep: { value: -1 },
  };
  const bladeMat = moonBladeMaterial(uniforms);
  const silver = new THREE.MeshStandardMaterial({ color: 0xe9e1d2, metalness: 1, roughness: 0.18, envMap: env, envMapIntensity: 1.6 }); // 백금
  const satin = new THREE.MeshStandardMaterial({ color: 0xd9d2c4, metalness: 1, roughness: 0.34, envMap: env, envMapIntensity: 1.3 }); // 손잡이 창의 백금(덜 번쩍이게)
  const lacquer = new THREE.MeshPhysicalMaterial({ // 검은 칠 끈 — 비단처럼 결 따라 밤하늘빛이 살짝 돈다
    color: 0x0a0b12, metalness: 0.15, roughness: 0.4, clearcoat: 0.8, clearcoatRoughness: 0.18,
    sheen: 1, sheenColor: 0x3b4170, sheenRoughness: 0.45, envMap: env, envMapIntensity: 1,
  });
  // 보름달 구슬 · 금강석 — 얇은 막의 간섭(iridescence)이라 보는 각도마다 색이 흐르는 오팔이다.
  const moonPearl = new THREE.MeshPhysicalMaterial({
    color: 0xf4f0ff, metalness: 0.1, roughness: 0.05, clearcoat: 1, clearcoatRoughness: 0.03,
    iridescence: 1, iridescenceIOR: 1.7, iridescenceThicknessRange: [160, 640],
    envMap: env, envMapIntensity: 2.4, emissive: 0x241a4a, emissiveIntensity: 0.35,
  });
  const diamond = moonPearl.clone();
  diamond.flatShading = true;
  // 보름달 구슬은 실제 보름달 겉면(바다 · 구덩이)이 오팔 막 아래로 비친다.
  const fullMoon = moonPearl.clone();
  fullMoon.map = moonSurfaceTexture();
  fullMoon.emissiveMap = fullMoon.map;
  fullMoon.emissive = new THREE.Color(0x6a6290);

  const g = new THREE.Group();
  const wrist = new THREE.Group(); // 손까지 함께 움직인다
  g.add(wrist);

  // 날 — 로컬 X(길이)를 앞(-Z)으로 눕힌다. 날선 밖 무지갯빛도 같은 자리에 붙는다.
  const blade = new THREE.Mesh(moonBladeGeometry(), bladeMat);
  blade.rotation.y = Math.PI / 2;
  blade.position.set(0, MOON_AXIS_Y, MOON_ROOT_Z);
  wrist.add(blade);
  const edgeGlow = new THREE.Mesh(moonEdgeGlowGeometry(), moonEdgeGlowMaterial(uniforms));
  edgeGlow.rotation.y = Math.PI / 2;
  edgeGlow.position.copy(blade.position);
  edgeGlow.userData.reloadProp = true;
  wrist.add(edgeGlow);
  const TIP = new THREE.Vector3(0, MOON_AXIS_Y + moonCenter(1), MOON_ROOT_Z - MOON_LEN);

  // 날밑 — 입체 초승달. 등이 두껍고 두 뿔이 날 쪽으로 가늘게 휘어 보름달 구슬을 감싼다. 등의 양쪽 면에 금강석 셋.
  const GUARD_Z = -0.05;
  {
    const R = 0.037;
    const thick = 0.0118;
    const width = 0.0092;
    const guard = new THREE.Mesh(moonCrescentGeometry(R, thick, width, 0.95), silver);
    guard.rotation.y = Math.PI / 2; // 로컬 +X(뿔) → 앞(-Z), 로컬 Z(두께) → X
    guard.position.set(0, MOON_AXIS_Y, GUARD_Z);
    wrist.add(guard);
    for (const side of [1, -1]) {
      for (const a of [Math.PI * 0.8, Math.PI, Math.PI * 1.2]) {
        const r = R - thick * 0.5;
        const stud = new THREE.Mesh(new THREE.OctahedronGeometry(a === Math.PI ? 0.0021 : 0.0015), diamond);
        stud.position.set(side * width * 0.42, MOON_AXIS_Y + Math.sin(a) * r, GUARD_Z - Math.cos(a) * r);
        stud.scale.set(0.6, 1, 1);
        wrist.add(stud);
      }
    }
  }
  // 보름달 구슬(오팔) — 날이 여기서 솟는다. 백금 테와 네 발에 물려 백금 대 위에 앉고, 천천히 돌며 보는 각도마다 색이 흐른다.
  const ORB_R = 0.0112;
  const orb = new THREE.Mesh(new THREE.SphereGeometry(ORB_R, 48, 32), fullMoon);
  orb.position.set(0, MOON_AXIS_Y, GUARD_Z);
  wrist.add(orb);
  wrist.add(ring(ORB_R * 1.02, 0.0009, silver, { y: MOON_AXIS_Y, z: GUARD_Z, axis: "x", seg: 48, tubeSeg: 8 }));
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + (i * Math.PI) / 2;
    const prong = new THREE.Mesh(new THREE.SphereGeometry(0.0013, 10, 8), silver);
    prong.position.set(0, MOON_AXIS_Y + Math.sin(a) * ORB_R * 1.02, GUARD_Z - Math.cos(a) * ORB_R * 1.02);
    wrist.add(prong);
  }
  wrist.add(lathe([[0.0042, -0.0405], [0.0056, -0.036], [0.0074, -0.029], [0.0098, -0.0235], [0.0108, -0.022]], silver, { y: MOON_AXIS_Y, seg: 28 }));
  const orbGlow = fxSprite(wrist, 0xcfe0ff);
  orbGlow.visible = true;
  orbGlow.position.copy(orb.position);

  // 달무리 고리 — 납작한 백금 띠 고리(금강석 셋)가 기울어져 돌고, 기운 축도 천천히 돈다. 안쪽의 가는 고리는 다른 기울기로 반대로 돈다.
  // 맞물리면(align) 둘 다 기울기가 풀려 똑바로 선다.
  const haloPrecess = new THREE.Group();
  haloPrecess.position.set(0, MOON_AXIS_Y, MOON_HALO_Z);
  const haloTilt = new THREE.Group();
  const haloSpin = new THREE.Group();
  const HALO_R = 0.046;
  const HALO_TILT = [0.3, 0.12];
  haloSpin.add(new THREE.Mesh(moonSweep(128, 12, (s) => { // 납작한 띠 — 단면이 모서리 둥근 네모다
    const radial = new THREE.Vector3(Math.cos(s * TAU), Math.sin(s * TAU), 0);
    return { p: radial.clone().multiplyScalar(HALO_R), a: radial, b: new THREE.Vector3(0, 0, 1) };
  }, (s, psi) => moonSuper(psi, 0.0013, 0.00045, 6)), silver));
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU;
    const stud = new THREE.Mesh(new THREE.OctahedronGeometry(i === 0 ? 0.0026 : 0.0017), diamond);
    stud.position.set(Math.cos(a) * HALO_R, Math.sin(a) * HALO_R, 0);
    stud.rotation.z = a;
    haloSpin.add(stud);
  }
  for (let i = 0; i < 12; i++) { // 띠 위의 눈금 — 도는 게 보이게
    const a = ((i + 0.5) / 12) * TAU;
    const tick = new THREE.Mesh(new THREE.SphereGeometry(0.0006, 6, 4), diamond);
    tick.position.set(Math.cos(a) * HALO_R, Math.sin(a) * HALO_R, 0.0006);
    haloSpin.add(tick);
  }
  const haloGlow = new THREE.Mesh(new THREE.TorusGeometry(HALO_R, 0.0032, 8, 96), new THREE.MeshBasicMaterial({
    color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  haloGlow.userData.reloadProp = true;
  haloSpin.add(haloGlow);
  haloTilt.add(haloSpin);
  haloPrecess.add(haloTilt);
  const innerTilt = new THREE.Group();
  const innerSpin = new THREE.Group();
  innerSpin.add(new THREE.Mesh(new THREE.TorusGeometry(HALO_R * 0.86, 0.0005, 6, 96), silver));
  for (let i = 0; i < 2; i++) {
    const bead = new THREE.Mesh(new THREE.SphereGeometry(0.0014, 12, 8), moonPearl);
    bead.position.set(Math.cos(i * Math.PI) * HALO_R * 0.86, Math.sin(i * Math.PI) * HALO_R * 0.86, 0);
    innerSpin.add(bead);
  }
  innerTilt.add(innerSpin);
  haloPrecess.add(innerTilt);
  wrist.add(haloPrecess);

  // 손잡이 — 백금 바탕 위를 검은 칠 끈 세 가닥씩이 서로 반대로 감는다(교차할 때마다 위 · 아래가 바뀐다). 사이의 마름모 창으로 백금이
  // 보인다. 앞은 홈 파인 백금 테(후치), 끝은 백금 마개(가시라). 바탕은 뒤로 갈수록 살짝 굵어지고 가운데가 조금 부푼다.
  const GRIP_Z0 = -0.007;
  const GRIP_Z1 = 0.106;
  const coreR = (z) => {
    const u = Math.min(1, Math.max(0, (z - GRIP_Z0) / (GRIP_Z1 - GRIP_Z0)));
    return 0.0108 + 0.0016 * u + 0.0008 * Math.sin(Math.PI * u);
  };
  {
    const prof = [];
    for (let i = 0; i <= 24; i++) {
      const z = GRIP_Z0 - 0.002 + ((GRIP_Z1 - GRIP_Z0 + 0.004) * i) / 24;
      prof.push([coreR(z), z]);
    }
    wrist.add(lathe(prof, satin, { y: MOON_AXIS_Y, seg: 40 }));
  }
  for (const dir of [1, -1]) {
    for (let k = 0; k < 3; k++) {
      const geo = moonWrapGeometry(GRIP_Z0, GRIP_Z1, coreR, dir, (k / 3) * TAU + (dir < 0 ? Math.PI / 3 : 0), 1.3, 3, 0.0096, 0.0012);
      wrist.add(new THREE.Mesh(geo, lacquer));
    }
  }
  wrist.add(lathe([ // 후치
    [0.0104, -0.022, true], [0.0137, -0.0205], [0.0141, -0.0165], [0.0141, -0.0125, true], [0.0134, -0.0118, true], [0.0134, -0.0106, true],
    [0.0142, -0.0098, true], [0.0142, -0.0068], [0.0136, -0.0056], [0.0126, -0.0052],
  ], silver, { y: MOON_AXIS_Y, seg: 40 }));
  wrist.add(lathe([ // 가시라
    [0.0128, 0.1045], [0.0152, 0.1058], [0.0158, 0.109], [0.0158, 0.1148, true], [0.0151, 0.1155, true], [0.0151, 0.1168, true],
    [0.0157, 0.1176], [0.0149, 0.1228], [0.0121, 0.1262], [0.0066, 0.1282], [0, 0.1287],
  ], silver, { y: MOON_AXIS_Y, seg: 40 }));
  const pommel = new THREE.Group(); // 손잡이 끝에 떠서 도는 작은 초승달과 오팔 알
  pommel.position.set(0, MOON_AXIS_Y, 0.142);
  pommel.add(new THREE.Mesh(moonCrescentGeometry(0.0128, 0.0052, 0.0036, 0.9), silver));
  {
    const bead = new THREE.Mesh(new THREE.SphereGeometry(0.0028, 20, 14), moonPearl);
    bead.position.set(0.0035, 0, 0);
    pommel.add(bead);
  }
  wrist.add(pommel);

  wrist.add(makeHand(0, -0.04, 0.12, 0.18));
  g.rotation.set(0.04, 0.6, 0.06); // 날의 넓은 면(달빛 · 상감)이 보이게
  g.scale.setScalar(1.05);

  // 날끝 별빛과 날선에서 피어오르는 달가루.
  const glint = new THREE.Sprite(new THREE.SpriteMaterial({
    map: moonGlintTexture(), color: 0xffffff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  glint.visible = false;
  glint.userData.reloadProp = true;
  glint.position.copy(TIP);
  wrist.add(glint);
  const motes = Array.from({ length: 9 }, () => ({
    sprite: fxSprite(wrist, 0xffffff), t: 0, life: 1.6, pos: new THREE.Vector3(), vel: new THREE.Vector3(),
  }));
  function spawnMote(m) {
    const t = 0.08 + Math.random() * 0.86;
    m.t = 0;
    m.life = 1.4 + Math.random() * 1;
    m.pos.set((Math.random() - 0.5) * 0.004, MOON_AXIS_Y + moonCenter(t) - moonHalf(t) - 0.0012, MOON_ROOT_Z - t * MOON_LEN);
    m.vel.set((Math.random() - 0.5) * 0.005, 0.004 + Math.random() * 0.008, (Math.random() - 0.5) * 0.005);
    moonPrism(Math.random(), m.sprite.material.color).lerp(MOON_WHITE, 0.55);
  }
  motes.forEach((m, i) => { // 한꺼번에 피지 않게 수명의 서로 다른 자리에서 시작한다
    spawnMote(m);
    m.t = i / motes.length;
  });
  // 맞혔을 때 날끝에서 튀는 빛 조각.
  const sparks = Array.from({ length: 16 }, () => ({ sprite: fxSprite(wrist, 0xffffff), t: 1, vel: new THREE.Vector3() }));
  function burstSparks(count, speed) {
    for (let i = 0; i < count; i++) {
      const s = sparks[i];
      s.t = 0;
      s.sprite.visible = true;
      s.sprite.position.copy(TIP);
      const a = Math.random() * TAU;
      const b = Math.acos(Math.random() * 2 - 1);
      s.vel.set(Math.sin(b) * Math.cos(a), Math.sin(b) * Math.sin(a), Math.cos(b)).multiplyScalar(speed * (0.5 + Math.random() * 0.7));
      moonPrism(i / count + Math.random() * 0.1, s.sprite.material.color);
    }
  }

  // 날끝이 그리는 잔상 — 머리는 흰빛, 꼬리로 갈수록 무지갯빛.
  const TRAIL = 30;
  const trailPos = new Float32Array(TRAIL * 6);
  const trailCol = new Float32Array(TRAIL * 6);
  const trailPower = new Float32Array(TRAIL);
  const trailGeo = new THREE.BufferGeometry();
  trailGeo.setAttribute("position", new THREE.BufferAttribute(trailPos, 3));
  trailGeo.setAttribute("color", new THREE.BufferAttribute(trailCol, 3));
  const trailIndex = [];
  for (let i = 0; i < TRAIL - 1; i++) {
    const a = i * 2;
    trailIndex.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  trailGeo.setIndex(trailIndex);
  const trail = new THREE.Mesh(trailGeo, new THREE.MeshBasicMaterial({
    vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
  }));
  trail.frustumCulled = false; // 매 프레임 꼭짓점이 바뀐다
  trail.userData.reloadProp = true;
  trail.visible = false;
  g.add(trail);
  const MID = new THREE.Vector3(0, MOON_AXIS_Y + moonCenter(0.62), MOON_ROOT_Z - MOON_LEN * 0.62); // 날 앞쪽 40%만 — 날 전체로 그리면 띠가 넓고 둔하다
  const _point = new THREE.Vector3();
  const _col = new THREE.Color();
  function pushTrail(power) {
    trailPos.copyWithin(6, 0, (TRAIL - 1) * 6);
    trailPower.copyWithin(1, 0, TRAIL - 1);
    wrist.updateMatrix();
    _point.copy(TIP).applyMatrix4(wrist.matrix).toArray(trailPos, 0);
    _point.copy(MID).applyMatrix4(wrist.matrix).toArray(trailPos, 3);
    trailPower[0] = power;
  }
  function paintTrail() {
    let lit = false;
    for (let i = 0; i < TRAIL; i++) {
      const k = i / (TRAIL - 1);
      const fade = trailPower[i] * (1 - k) ** 2 * 0.4;
      if (fade > 0.004) lit = true;
      moonPrism(k * 0.9 - time * 0.3, _col).lerp(MOON_WHITE, (1 - k) ** 6 * 0.7);
      trailCol.set([_col.r * fade, _col.g * fade, _col.b * fade, _col.r * fade * 0.05, _col.g * fade * 0.05, _col.b * fade * 0.05], i * 6);
    }
    trailGeo.attributes.position.needsUpdate = true;
    trailGeo.attributes.color.needsUpdate = true;
    trail.visible = lit;
  }

  let time = 0;
  let clip = null;
  let clipT = 0;
  let nextEvent = 0;
  let glintFired = false;
  let sweepFired = false;
  let attackCount = 0;
  let idle = 9;
  let sweepIdle = 5;
  let drawT = MOON_DRAW;
  let flare = 0;
  let glintT = 1; // 별빛이 터진 뒤 지난 시간(1 이상이면 꺼져 있다)
  let glintSize = 0.07;
  let ringPulse = 0; // 고리가 번쩍이는 세기
  let sweepT = -1; // 빛이 달리는 중이면 0 → 1
  let sweepDur = 0.6;
  let align = 0;
  let spinBoost = 0;
  let haloAngle = 0;

  const v = balisongTrack;
  function poseWrist(c, t) {
    wrist.position.set(v(c.x, t), v(c.y, t), v(c.z, t));
    wrist.rotation.set(v(c.rx, t), v(c.ry, t), v(c.rz, t));
    align = v(c.align, t);
    spinBoost = Math.max(spinBoost, v(c.spin, t) * 6);
  }
  function rest() {
    wrist.position.set(0, 0, 0);
    wrist.rotation.set(0, 0, 0);
    align = 0;
  }
  function play(name) {
    clip = MOON_KNIFE_CLIPS[name];
    clipT = 0;
    nextEvent = 0;
    glintFired = false;
    sweepFired = false;
  }
  function fireGlint(size) {
    glintT = 0;
    glintSize = size;
  }
  function startSweep(dur) {
    sweepT = 0;
    sweepDur = dur;
  }
  function onDraw() {
    drawT = 0;
    clip = null;
    rest();
  }
  function onRelease() {
    drawT = MOON_DRAW; // 꺼내는 중에 휘두르면 날이 곧바로 다 그려져 있다
    play(MOON_KNIFE_ATTACKS[attackCount % MOON_KNIFE_ATTACKS.length]);
    attackCount++;
    flare = Math.max(flare, 0.45);
    spinBoost = Math.max(spinBoost, 5);
  }
  // 맞혔을 때(main.js → viewmodel.onMeleeHit). 앞 찌르기는 날끝에서 빛이 튀고, 뒤 찌르기는 고리가 번쩍이며 빛이 크게 터진다.
  function onHit(kind) {
    if (kind === "back") {
      play("backstab"); // 초승달을 그리며 뽑아 세운다 — 빛이 날을 따라 달리는 것(sweep)은 세우는 순간에
      fireGlint(0.2);
      burstSparks(16, 0.5);
      flare = 1;
      ringPulse = 1;
      spinBoost = 14;
    } else {
      fireGlint(0.11);
      burstSparks(8, 0.32);
      flare = Math.max(flare, 0.7);
      ringPulse = Math.max(ringPulse, 0.4);
    }
  }
  function reset() {
    clip = null;
    drawT = MOON_DRAW;
    flare = ringPulse = align = spinBoost = 0;
    glintT = 1;
    sweepT = -1;
    idle = 9;
    trailPower.fill(0);
    trail.visible = false;
    glint.visible = false;
    for (const s of sparks) {
      s.t = 1;
      s.sprite.visible = false;
    }
    uniforms.uReveal.value = 1;
    uniforms.uSweep.value = -1;
    rest();
  }

  function animate(dt) {
    time += dt;
    uniforms.uTime.value = time;
    flare = Math.max(0, flare - dt * 2.2);
    ringPulse = Math.max(0, ringPulse - dt * 1.8);
    spinBoost = Math.max(0, spinBoost - dt * 7);

    // 꺼내기 — 손이 올라오며 달무리 고리가 펼쳐지고 보름달 구슬이 밝아진다(0~0.36초), 날이 뿌리부터 그려진다(0.16~0.7초).
    let haloOpen = 1;
    let pearlUp = 1;
    if (drawT < MOON_DRAW) {
      const before = drawT;
      drawT = Math.min(MOON_DRAW, drawT + dt);
      const up = 1 - smoothRamp(drawT, 0, 0.3);
      if (!clip) {
        wrist.position.set(0, -0.1 * up, 0.03 * up);
        wrist.rotation.set(0.5 * up, 0, -0.2 * up);
      }
      haloOpen = fxBack(fxRamp(drawT, 0.02, 0.36));
      pearlUp = smoothRamp(drawT, 0, 0.22);
      spinBoost = Math.max(spinBoost, (1 - fxRamp(drawT, 0, 0.9)) * 16);
      ringPulse = Math.max(ringPulse, (1 - fxRamp(drawT, 0.1, 0.6)) * 0.8);
      uniforms.uReveal.value = smoothRamp(drawT, 0.16, 0.7);
      if (before < 0.7 && drawT >= 0.7) {
        fireGlint(0.17);
        flare = 1;
      }
      if (before < 0.72 && drawT >= 0.72) startSweep(0.26);
    } else {
      uniforms.uReveal.value = 1;
    }

    // 달무리 고리 — 기운 축이 천천히 돌고, 고리는 그 안에서 돈다. 맞물리면(align) 기울기가 풀려 똑바로 선다.
    haloAngle += dt * (0.8 + spinBoost);
    haloSpin.rotation.z = haloAngle;
    haloPrecess.rotation.z = time * 0.2;
    haloTilt.rotation.set(HALO_TILT[0] * (1 - align), HALO_TILT[1] * (1 - align), 0);
    haloPrecess.scale.setScalar(Math.max(0.001, haloOpen * (1 + ringPulse * 0.12)));
    haloGlow.material.opacity = Math.min(1, ringPulse * 0.85 + align * 0.3);
    moonPrism(time * 0.15, haloGlow.material.color);
    innerSpin.rotation.z = -haloAngle * 1.35;
    innerTilt.rotation.set(-0.42 * (1 - align), 0.26 * (1 - align), 0);

    // 보름달 구슬과 손잡이 끝 초승달 — 천천히 돌고, 구슬은 숨 쉬듯 빛난다.
    orb.rotation.y = time * 0.35;
    moonPrism(time * 0.1, orbGlow.material.color).lerp(MOON_WHITE, 0.5);
    pommel.rotation.z = Math.sin(time * 0.6) * 0.5;
    pommel.rotation.y = time * 0.7;
    const breathe = 0.5 + 0.5 * Math.sin(time * 1.6);
    fullMoon.emissiveIntensity = (0.3 + breathe * 0.15 + flare * 0.6) * (0.25 + pearlUp * 0.75);
    orbGlow.scale.setScalar((0.04 + breathe * 0.008 + flare * 0.03 + ringPulse * 0.03) * (0.4 + pearlUp * 0.6));
    orbGlow.material.opacity = (0.13 + breathe * 0.08 + flare * 0.5) * pearlUp; // 구슬을 덮어 하얗게 날리지 않게 옅게 · 넓게

    if (clip) {
      // 날끝이 한 프레임에 크게 움직여도 띠가 각져 보이지 않게 프레임 사이를 잘게 나눠 기록한다.
      const steps = Math.min(4, Math.ceil(dt * 240));
      for (let i = 1; i <= steps; i++) {
        const t = clipT + (dt * i) / steps;
        poseWrist(clip, t);
        pushTrail(v(clip.trail, t));
      }
      paintTrail();
      clipT += dt;
      if (clip.glint !== undefined && !glintFired && clipT >= clip.glint) {
        glintFired = true;
        fireGlint(0.09);
      }
      if (clip.sweep !== undefined && !sweepFired && clipT >= clip.sweep) {
        sweepFired = true;
        startSweep(0.55);
      }
      const events = clip.events;
      while (events && nextEvent < events.length && clipT >= events[nextEvent][0]) model.emitSound?.(events[nextEvent++][1]);
      if (clipT >= clip.dur) {
        clip = null;
        idle = 9 + Math.random() * 5;
        rest();
      }
    } else {
      if (trail.visible) { // 동작이 끝나도 남은 잔상은 마저 사라진다
        for (let i = 0; i < 4; i++) pushTrail(0);
        paintTrail();
      }
      if (drawT >= MOON_DRAW) {
        // 숨 쉬듯 손목이 아주 조금 움직인다.
        wrist.rotation.z = Math.sin(time * 0.9) * 0.012;
        wrist.rotation.x = Math.sin(time * 0.63) * 0.009;
        wrist.position.y = Math.sin(time * 1.3) * 0.0015;
        idle -= dt;
        if (idle <= 0) play("admire");
        sweepIdle -= dt;
        if (sweepIdle <= 0) { // 가끔 빛이 날을 따라 가볍게 흐른다
          sweepIdle = 5 + Math.random() * 4;
          if (sweepT < 0) startSweep(0.8);
        }
      }
    }

    // 날을 달리는 빛.
    if (sweepT >= 0) {
      sweepT += dt / sweepDur;
      uniforms.uSweep.value = sweepT >= 1 ? -1 : sweepT * 1.15 - 0.05;
      if (sweepT >= 1) sweepT = -1;
    } else {
      uniforms.uSweep.value = -1;
    }
    uniforms.uFlare.value = flare;

    // 날끝 별빛 — 크게 터졌다가 빠르게 줄며 돈다.
    if (glintT < 1) {
      glintT = Math.min(1, glintT + dt / 0.42);
      glint.visible = glintT < 1;
      const k = glintT < 0.18 ? glintT / 0.18 : 1 - (glintT - 0.18) / 0.82;
      glint.scale.setScalar(glintSize * (0.3 + k * 0.9));
      glint.material.opacity = k;
      glint.material.rotation = glintT * 1.4;
    }
    // 달가루 — 날선에서 피어올라 흩어진다(꺼내는 중에는 날이 다 그려진 뒤부터).
    const revealing = uniforms.uReveal.value < 1;
    for (const m of motes) {
      m.t += dt / m.life;
      if (revealing) { // 날이 아직 다 그려지지 않았으면 허공에 달가루가 떠 있지 않게
        m.sprite.visible = false;
        if (m.t >= 1) m.t -= 1;
        continue;
      }
      if (m.t >= 1) spawnMote(m);
      m.pos.addScaledVector(m.vel, dt);
      m.sprite.visible = true;
      m.sprite.position.copy(m.pos);
      m.sprite.scale.setScalar(0.004 + Math.sin(m.t * Math.PI) * 0.003);
      m.sprite.material.opacity = Math.sin(m.t * Math.PI) * 0.7;
    }
    for (const s of sparks) {
      if (s.t >= 1) continue;
      s.t = Math.min(1, s.t + dt / 0.4);
      s.sprite.visible = s.t < 1;
      s.sprite.position.addScaledVector(s.vel, dt);
      s.vel.multiplyScalar(Math.max(0, 1 - dt * 5));
      s.sprite.scale.setScalar(0.012 * (1 - s.t) + 0.002);
      s.sprite.material.opacity = 1 - s.t;
    }
  }
  const model = { group: g, muzzleZ: null, onRelease, animate, reset, onDraw, onHit };
  return model;
}

// ── 얼티밋 스나이퍼(얼티밋 등급 — 사용자 요청 "2번째 얼티밋 스킨을 만들건데, 이번에는 스나이퍼, 이름은 얼티밋 스나이퍼, 소리랑,
// 재장전 모션 따로, 들었을때, 상대를 죽였을때 킬 이펙트, 맵 전체 그거 까지") ─────────────────────────────────────────────────
// 주제는 **빛을 무지개로 가르는 프리즘**이다 — 달빛 칼이 밤하늘이라면 이쪽은 한낮의 분광. 얼티밋의 표식(무지갯빛)은 같지만 색 · 모양 ·
// 움직임은 다른 스나이퍼 스킨 누구와도 겹치지 않게 했다(검은 기본, 파랑 · 분홍 도트, 흑요석 · 보라 공허, 호두나무 레트로, 흰 · 하늘색
// 레일의 에너지, 붉은 · 금 드래곤, 밤하늘 월광).
//  · 몸통 — 매끈하게 흐르는 곡선 윤곽을 깎아 낸 **진주빛** 몸(보는 각도마다 무지갯빛이 도는 얇은 막)에 샴페인 금 등줄 · 상감,
//    옆구리에 금 삼각 문장과 가운데 결정, 앞쪽 삼각 통풍구, 금 테 두른 배출구. 손이 받치는 앞총몸도 진주빛.
//    결정(프리즘 · 보석)은 면마다 다른 무지갯빛으로 빛나고 가장자리가 흰빛으로 번쩍이는 전용 재질이다.
//  · 총열 — **유리관 속에 분광의 빛줄기**가 흐른다(뒤에서 앞으로 무지개가 흘러간다). 금 레일 세 줄이 삼각형으로 유리를 붙들고,
//    양 끝과 사이에 금 고리. 쏘면 빛이 하얗게 번쩍인 뒤 비고, 다음 발(2초)까지 뒤에서 앞으로 다시 차오른다 — 차오르는 머리가 밝다.
//  · 총구 — 나팔처럼 벌어진 금 고리에서 양옆으로 뻗은 금 받침대가 **가로로 누운 큰 유리 프리즘**을 붙들고 있다(빛이 그것을 지나
//    무지개로 갈라진다). 프리즘은 제 축으로 천천히 구르고, 쏘면 빠르게 돌며 무지갯빛 고리와 일곱 빛깔 조각이 터진다.
//  · 조준경 — 진주빛 몸통에 금 고리 · 금 터렛, 터렛 위에 보석. 대물렌즈 앞에 **무지갯빛 홀로그램 고리**가 떠서 돈다.
//    통 안(십자선 · 렌즈)은 스나이퍼와 같은 부품이라 조준 성능은 같다.
//  · 개머리판 — 진주빛 한 덩어리에 둥근 삼각 창이 뚫려 있고(창 둘레에 금 테), 그 안에 **결정 프리즘**이 떠서 돈다. 금 어깨판.
//  · 탄창 — 금 마개를 씌운 유리 **분광 셀**. 안에서 무지개가 아래에서 위로 흐른다. 노리쇠 손잡이 끝은 깎은 보석.
// 꺼낼 때(1.1초) — 총을 옆으로 돌려 들며, 총열의 빛이 뒤에서 앞으로 차오르고, 접혀 있던 금 받침대가 펼쳐지며 그 사이에 프리즘이
// 생겨나 빠르게 돈다. 맞물리는 순간 무지갯빛 고리가 터지고 홀로그램 고리가 펼쳐진다. 재장전은 전용(reloadAnim.js의
// prismReload) — 받침대가 벌어지며 빛이 셀로 빠지고, 셀이 손안에서 결정 조각과 무지갯빛 가루로 부서지고, 그 조각과 빛이 손 위로
// 소용돌이쳐 되돌아와 새 셀이 빚어진다(총 뒤에는 금빛 마법진이 떠서 돈다). 꽂으면 셀에서 빛 구슬 일곱이 차례로 나와 총열을 감아 돌며 제 칸을 채우고, 흰 서지가 총열을 달려 받침대가 닫히고,
// 노리쇠의 불꽃 뒤에 프리즘이 일곱 빛깔 부채를 쏘아 내며, 총이 제 축으로 한 바퀴 구르며 돌아온다(chargeAt 위의 시각표).
// 쥐는 자리 · 탄창 자리 · 조준점은 스나이퍼와 같다.
const ULT_SNIPER_DRAW = 1.1;
const ULT_SNIPER_SPECTRUM = [0xff3d4a, 0xff8f2e, 0xffe14a, 0x4dff8a, 0x3ad7ff, 0x4f6bff, 0xb562ff]; // 빨주노초파남보
const ULT_SNIPER_GLSL = /* glsl */ `
  vec3 prism(float h) { return 0.56 + 0.44 * cos(6.28318 * (h + vec3(0.0, 0.33, 0.67))); }
  vec3 spectral(float i) { // 0 빨강 → 6 보라
    vec3 k = vec3(1.0, 2.0 / 3.0, 1.0 / 3.0);
    vec3 p = abs(fract(vec3(i / 7.0 * 0.78) + k) * 6.0 - 3.0);
    return mix(vec3(1.0), clamp(p - 1.0, 0.0, 1.0), 0.78);
  }
`;

// 총열 속 빛줄기 — uv.y가 뒤 0 → 앞 1(cyl은 원기둥의 위가 앞이다). uFill까지만 차 있고, 차오르는 머리가 밝다. uBand(0~7)가 있으면
// (재장전) 일곱 칸을 빨강부터 한 칸씩 그 색으로 채운다.
function ultSniperCoreMaterial(u) {
  return new THREE.ShaderMaterial({
    uniforms: u,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: /* glsl */ `
      uniform float uTime; uniform float uFill; uniform float uFlash; uniform float uBand; uniform float uMode; uniform float uSurge;
      varying vec2 vUv;
      ${ULT_SNIPER_GLSL}
      void main() {
        float s = vUv.y;
        float lit = 1.0 - smoothstep(uFill - 0.05, uFill, s);
        float head = uFill < 0.995 ? exp(-pow((s - uFill) * 26.0, 2.0)) : 0.0;
        vec3 flow = prism(s * 1.7 - uTime * 0.55) * (0.72 + 0.28 * sin(s * 46.0 - uTime * 10.0));
        float idx = floor(s * 7.0);
        float band = step(fract(s * 7.0), clamp(uBand - idx, 0.0, 1.0));
        vec3 bands = spectral(idx) * band * 1.6;
        vec3 col = mix(flow * lit, bands, uMode) + vec3(1.0) * head * 1.3 * (1.0 - uMode) + vec3(1.0) * uFlash * 1.6;
        col += uSurge < 0.0 ? vec3(0.0) : vec3(1.0) * exp(-pow((s - uSurge) * 16.0, 2.0)) * 2.2; // 재장전의 흰 서지
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
}

// 쏘는 빛줄기 — 가운데(보는 쪽을 향한 면)는 흰빛, 가장자리는 무지개가 앞으로 흐른다. 3인칭 줄기(weaponFx.js)와 같은 모양이다.
function ultSniperBeamMaterial() {
  const u = { uTime: { value: 0 } };
  const mat = new THREE.ShaderMaterial({
    uniforms: u,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: `varying vec2 vUv; varying float vFace;
      void main() {
        vUv = uv;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vec3 n = normalize(normalMatrix * normal);
        vFace = abs(dot(n, normalize(-mv.xyz)));
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `uniform float uTime; varying vec2 vUv; varying float vFace;
      ${ULT_SNIPER_GLSL}
      void main() {
        vec3 rim = prism(vUv.y * 2.4 - uTime * 3.0 + vUv.x);
        vec3 col = mix(rim * 1.1, vec3(1.0), smoothstep(0.35, 0.95, vFace));
        gl_FragColor = vec4(col, 0.25 + 0.75 * vFace);
      }`,
  });
  mat.userData.u = u;
  return mat;
}

// 꼭짓점이 위인 정삼각형 — 모서리를 round(변 길이 비율)만큼 둥글린다. 총구 제퇴기의 단면이다.
function ultRoundedTriangle(R, round) {
  const P = [0, 1, 2].map((i) => {
    const a = Math.PI / 2 + (i * TAU) / 3;
    return new THREE.Vector2(Math.cos(a) * R, Math.sin(a) * R);
  });
  const s = new THREE.Shape();
  for (let i = 0; i < 3; i++) {
    const cur = P[i];
    const a = cur.clone().lerp(P[(i + 2) % 3], round);
    const b = cur.clone().lerp(P[(i + 1) % 3], round);
    if (i === 0) s.moveTo(a.x, a.y);
    else s.lineTo(a.x, a.y);
    s.quadraticCurveTo(cur.x, cur.y, b.x, b.y);
  }
  s.closePath();
  return s;
}

// 매끈하게 흐르는 몸통 — 옆에서 본 윤곽(z, y)을 곡선으로 그리고 좌우로 밀어낸 뒤 모서리를 크게 둥글린다.
function ultSniperBodyGeometry() {
  const shape = new THREE.Shape();
  shape.moveTo(0.135, 0.026);
  shape.splineThru([
    new THREE.Vector2(0.08, 0.041), new THREE.Vector2(0.0, 0.045), new THREE.Vector2(-0.16, 0.045), new THREE.Vector2(-0.26, 0.04),
    new THREE.Vector2(-0.33, 0.024), new THREE.Vector2(-0.37, 0.008),
  ]);
  shape.lineTo(-0.372, -0.018);
  shape.splineThru([
    new THREE.Vector2(-0.3, -0.03), new THREE.Vector2(-0.18, -0.036), new THREE.Vector2(-0.06, -0.044), new THREE.Vector2(-0.015, -0.062),
  ]);
  shape.lineTo(0.098, -0.064);
  shape.splineThru([new THREE.Vector2(0.135, -0.05), new THREE.Vector2(0.158, -0.022), new THREE.Vector2(0.152, 0.006)]);
  shape.lineTo(0.135, 0.026);
  const depth = 0.048;
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth, curveSegments: 18, bevelEnabled: true, bevelThickness: 0.009, bevelSize: 0.0075, bevelSegments: 5,
  });
  geo.translate(0, 0, -depth / 2);
  geo.rotateY(-Math.PI / 2); // 윤곽의 가로 → 총의 앞뒤(z), 밀어낸 쪽 → 좌우(x)
  geo.computeVertexNormals();
  return geo;
}

// 깎은 결정(프리즘 · 보석) — 면마다 법선이 달라(면을 나눈 지오메트리) 보는 각도마다 면이 저마다 다른 무지갯빛으로 빛나고,
// 가장자리(비스듬한 면)는 흰빛으로 번쩍인다. 쏘거나(uFlash) 빛을 채울 때(uTint) 그 빛깔로 물든다.
function ultCrystalMaterial(u) {
  return new THREE.ShaderMaterial({
    uniforms: u,
    transparent: true,
    vertexShader: `varying vec3 vN; varying vec3 vV;
      void main() {
        vN = normalize(normalMatrix * normal);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vV = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `uniform float uTime; uniform float uFlash; uniform vec3 uTint; uniform float uTintAmt;
      varying vec3 vN; varying vec3 vV;
      ${ULT_SNIPER_GLSL}
      void main() {
        vec3 n = normalize(vN);
        float f = 1.0 - abs(dot(n, vV));
        vec3 disp = prism(dot(n, vec3(0.31, 0.62, 0.72)) * 1.6 + f * 1.3 + uTime * 0.12);
        vec3 col = disp * (0.32 + 0.6 * f) + vec3(1.0) * pow(f, 3.0) * 0.8;
        col += vec3(1.0) * pow(max(dot(reflect(-vV, n), normalize(vec3(-0.3, 0.8, 0.5))), 0.0), 36.0) * 1.4;
        col = mix(col, uTint * (0.6 + f), uTintAmt * 0.7);
        col += vec3(1.0) * uFlash * 0.9;
        gl_FragColor = vec4(col, 0.62 + 0.38 * f);
        #include <colorspace_fragment>
      }`,
  });
}
// 면을 나눈(꼭짓점을 공유하지 않는) 지오메트리 — 결정의 면이 저마다 평평하게 빛난다.
function ultFaceted(geo) {
  const flat = geo.index ? geo.toNonIndexed() : geo; // 다면체(정팔면체 · 정사면체)는 처음부터 면이 나뉘어 있다
  flat.computeVertexNormals();
  return flat;
}

// 개머리판 — 옆에서 본 윤곽(z, y)을 밀어내고, 가운데에 둥근 삼각 창을 뚫는다(그 안에 프리즘이 떠서 돈다).
const ULT_STOCK_HOLE = { z: 0.325, y: -0.018, R: 0.034 };
function ultSniperStockGeometry() {
  const shape = new THREE.Shape();
  shape.moveTo(0.12, 0.026);
  shape.splineThru([new THREE.Vector2(0.22, 0.04), new THREE.Vector2(0.34, 0.046), new THREE.Vector2(0.452, 0.05)]);
  shape.quadraticCurveTo(0.468, 0.05, 0.468, 0.034);
  shape.lineTo(0.468, -0.078);
  shape.quadraticCurveTo(0.468, -0.094, 0.452, -0.094);
  shape.splineThru([new THREE.Vector2(0.36, -0.084), new THREE.Vector2(0.26, -0.07), new THREE.Vector2(0.19, -0.054), new THREE.Vector2(0.15, -0.036)]);
  shape.lineTo(0.12, -0.02);
  shape.lineTo(0.12, 0.026);
  const tri = ultRoundedTriangle(ULT_STOCK_HOLE.R, 0.22);
  const hole = new THREE.Path();
  const pts = tri.getPoints(12).map((p) => new THREE.Vector2(ULT_STOCK_HOLE.z - p.y, ULT_STOCK_HOLE.y + p.x)); // 꼭짓점이 앞(-z)을 보게 돌린다
  hole.setFromPoints(pts.reverse());
  shape.holes.push(hole);
  const depth = 0.034;
  const geo = new THREE.ExtrudeGeometry(shape, { depth, curveSegments: 16, bevelEnabled: true, bevelThickness: 0.0075, bevelSize: 0.006, bevelSegments: 4 });
  geo.translate(0, 0, -depth / 2);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  return { geo, holePoints: pts };
}

// 얼티밋 스나이퍼 재장전의 마법진 그림 — 바깥 고리(눈금 · 룬)와 삼각형. 흰 선으로 그리고 재질 색(금빛)으로 물들인다.
let ultSigilTex = null;
function ultSigilTextures() {
  if (ultSigilTex) return ultSigilTex;
  const make = (draw) => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 512;
    const c = canvas.getContext("2d");
    c.translate(256, 256);
    c.strokeStyle = "#ffffff";
    c.fillStyle = "#ffffff";
    c.shadowColor = "#ffffff";
    c.shadowBlur = 10;
    c.lineCap = "round";
    draw(c);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  };
  let seed = 3;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const ring = (c, r, w) => { c.lineWidth = w; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.stroke(); };
  const outer = make((c) => {
    ring(c, 244, 6);
    ring(c, 228, 2);
    ring(c, 158, 2.5);
    for (let i = 0; i < 96; i++) { // 눈금
      const a = (i / 96) * TAU;
      const long = i % 8 === 0;
      c.lineWidth = long ? 4 : 2;
      c.beginPath();
      c.moveTo(Math.cos(a) * 228, Math.sin(a) * 228);
      c.lineTo(Math.cos(a) * (long ? 206 : 218), Math.sin(a) * (long ? 206 : 218));
      c.stroke();
    }
    for (let i = 0; i < 28; i++) { // 룬 — 두 고리 사이의 짧은 획 · 호 · 점
      const a = (i / 28) * TAU + 0.05;
      const r = 182 + (rnd() - 0.5) * 18;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      c.lineWidth = 3;
      c.beginPath();
      const kind = i % 4;
      if (kind === 0) { c.moveTo(x - 8, y); c.lineTo(x + 8, y); c.moveTo(x, y - 8); c.lineTo(x, y + 8); }
      else if (kind === 1) c.arc(x, y, 7, a, a + Math.PI * 1.3);
      else if (kind === 2) { c.moveTo(x - 7, y + 6); c.lineTo(x, y - 8); c.lineTo(x + 7, y + 6); }
      else { c.arc(x, y, 3.5, 0, TAU); c.fill(); }
      c.stroke();
    }
    for (let i = 0; i < 3; i++) { // 꼭짓점 자리의 작은 원
      const a = -Math.PI / 2 + (i * TAU) / 3;
      c.lineWidth = 3;
      c.beginPath();
      c.arc(Math.cos(a) * 244, Math.sin(a) * 244, 12, 0, TAU);
      c.stroke();
    }
  });
  const tri = make((c) => {
    const triangle = (r, w, rot = 0) => {
      c.lineWidth = w;
      c.beginPath();
      for (let i = 0; i <= 3; i++) {
        const a = -Math.PI / 2 + rot + (i * TAU) / 3;
        if (i === 0) c.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else c.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      c.stroke();
    };
    triangle(150, 5);
    triangle(70, 3, Math.PI);
    ring(c, 74, 2);
    ring(c, 22, 3);
  });
  ultSigilTex = { outer, tri };
  return ultSigilTex;
}

function makeUltimateSniper() {
  const env = studioEnv();
  const pearl = new THREE.MeshPhysicalMaterial({
    color: 0xf7f0e4, metalness: 0.14, roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.04,
    iridescence: 1, iridescenceIOR: 1.3, iridescenceThicknessRange: [300, 1100], envMap: env, envMapIntensity: 1.35,
  });
  const pearlSatin = pearl.clone();
  pearlSatin.roughness = 0.36;
  pearlSatin.color.set(0xe3dbcf);
  pearlSatin.iridescence = 0.7;
  const gold = new THREE.MeshStandardMaterial({ color: 0xf2d295, metalness: 1, roughness: 0.18, envMap: env, envMapIntensity: 1.7 }); // 샴페인 금
  const goldDeep = new THREE.MeshStandardMaterial({ color: 0xc29a58, metalness: 1, roughness: 0.28, envMap: env, envMapIntensity: 1.5 });
  const glass = new THREE.MeshPhysicalMaterial({
    color: 0xffffff, metalness: 0, roughness: 0.03, transparent: true, opacity: 0.3, depthWrite: false,
    iridescence: 1, iridescenceIOR: 1.6, iridescenceThicknessRange: [300, 900], envMap: env, envMapIntensity: 2.4,
  });
  const crystalU = { uTime: { value: 0 }, uFlash: { value: 0 }, uTint: { value: new THREE.Color(1, 1, 1) }, uTintAmt: { value: 0 } };
  const crystal = ultCrystalMaterial(crystalU);
  const coreU = { uTime: { value: 0 }, uFill: { value: 1 }, uFlash: { value: 0 }, uBand: { value: 0 }, uMode: { value: 0 }, uSurge: { value: -1 } };

  const root = new THREE.Group();
  const g = new THREE.Group(); // 꺼낼 때 총 전체가 움직인다 — 재장전 자세(root)와 겹치지 않게 한 겹 안에 둔다
  root.add(g);
  const bore = -0.005;

  // 몸통 — 곡선으로 흐르는 진주빛 몸. 위에는 금 등줄, 옆에는 금 상감 · 삼각 문장과 결정, 오른쪽에 금 테 두른 배출구, 앞쪽에 삼각 통풍구.
  g.add(new THREE.Mesh(ultSniperBodyGeometry(), pearl));
  const tubeAlong = (pts, r, mat) => g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), 64, r, 8, false), mat));
  tubeAlong([[0, 0.051, 0.1], [0, 0.0535, 0.0], [0, 0.0535, -0.16], [0, 0.048, -0.26], [0, 0.033, -0.33]], 0.0022, gold);
  for (const side of [-1, 1]) {
    const x = side * 0.0336;
    tubeAlong([[x, 0.012, 0.12], [x * 1.01, 0.006, 0.0], [x * 1.01, 0.008, -0.2], [x * 0.96, 0.004, -0.33]], 0.0017, gold);
    const emblem = new THREE.Mesh(new THREE.TorusGeometry(0.0155, 0.0026, 6, 3), gold); // 마디 셋인 고리 = 삼각 문장
    emblem.rotation.set(0, Math.PI / 2, -Math.PI / 2);
    emblem.position.set(side * 0.0352, -0.014, -0.11);
    g.add(emblem);
    const stone = new THREE.Mesh(ultFaceted(new THREE.OctahedronGeometry(0.0072)), crystal);
    stone.scale.set(0.55, 1, 1);
    stone.position.set(side * 0.0356, -0.0145, -0.11);
    g.add(stone);
    for (let k = 0; k < 3; k++) { // 앞쪽 삼각 통풍구
      const vent = new THREE.Mesh(new THREE.TorusGeometry(0.0062, 0.0013, 4, 3), gold);
      vent.rotation.set(0, Math.PI / 2, Math.PI / 2);
      vent.position.set(side * 0.0335, 0.002, -0.245 - k * 0.026);
      g.add(vent);
    }
  }
  g.add(roundedBox(0.004, 0.018, 0.06, 0.0018, gold, 0.0355, 0.02, 0.005)); // 배출구 금 테
  g.add(box(0.002, 0.011, 0.052, new THREE.MeshBasicMaterial({ color: 0x14110e }), 0.0372, 0.02, 0.005));
  g.add(roundedBox(0.054, 0.046, 0.2, 0.017, pearlSatin, 0, -0.014, -0.45)); // 앞총몸 — 받친 손 자리
  for (const z of [-0.37, -0.53]) g.add(ring(0.0215, 0.0026, gold, { y: -0.008, z, seg: 28, tubeSeg: 6 }));

  // 총열 — 유리관 속 빛줄기, 유리를 붙드는 금 레일 셋, 금 고리.
  const BARREL_Z0 = -0.36;
  const BARREL_Z1 = -0.87;
  const blen = BARREL_Z0 - BARREL_Z1;
  const bmid = (BARREL_Z0 + BARREL_Z1) / 2;
  const core = cyl(0.0074, 0.0074, blen, ultSniperCoreMaterial(coreU), { y: bore, z: bmid, seg: 14, open: true });
  core.renderOrder = 1;
  g.add(core);
  g.add(cyl(0.011, 0.011, blen, glass, { y: bore, z: bmid, seg: 24, open: true }));
  const sleeve = cyl(0.0205, 0.0205, blen - 0.13, glass, { y: bore, z: bmid - 0.065, seg: 32, open: true });
  sleeve.renderOrder = 2;
  g.add(sleeve);
  for (let i = 0; i < 3; i++) {
    const a = Math.PI / 2 + (i * TAU) / 3;
    g.add(box(0.0034, 0.0034, blen - 0.12, gold, Math.cos(a) * 0.0225, bore + Math.sin(a) * 0.0225, bmid - 0.06));
  }
  for (const z of [-0.55, -0.66, -0.77]) g.add(ring(0.0232, 0.0026, gold, { y: bore, z, seg: 30, tubeSeg: 6 }));

  // 총구 — 나팔처럼 벌어진 금 고리, 양옆으로 뻗은 금 받침대가 가로로 누운 큰 유리 프리즘을 붙들고 있다. 빛이 프리즘을 지나
  // 무지개로 갈라진다. 프리즘은 제 축(좌우)으로 천천히 구르고, 쏘면 빠르게 돈다.
  g.add(lathe([
    [0.011, -0.855, true], [0.0215, -0.858], [0.0255, -0.872], [0.0262, -0.892], [0.0228, -0.906], [0.0155, -0.91], [0.0112, -0.909],
  ], gold, { y: bore, seg: 36 }));
  g.add(ring(0.026, 0.0022, goldDeep, { y: bore, z: -0.882, seg: 36, tubeSeg: 6 }));
  const PRISM_Z = -0.958;
  const cradle = [-1, 1].map((side) => {
    const arm = new THREE.Group(); // 꺼낼 때 총열 쪽으로 접혀 있다가 펼쳐진다 — 고리에 붙은 자리가 축이다
    arm.position.set(side * 0.02, bore, -0.9);
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0), new THREE.Vector3(side * 0.012, 0, -0.022), new THREE.Vector3(side * 0.018, 0, -0.05), new THREE.Vector3(side * 0.017, 0, -0.078),
    ]);
    arm.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.0036, 8, false), gold));
    const pad = cyl(0.0118, 0.0118, 0.0042, gold, { x: side * 0.0165, z: PRISM_Z + 0.9, axis: "x", seg: 24 });
    arm.add(pad);
    arm.add(ring(0.0118, 0.0014, goldDeep, { x: side * 0.0187, z: PRISM_Z + 0.9, axis: "x", seg: 24, tubeSeg: 5 }));
    g.add(arm);
    return { arm, side };
  });
  const prismPivot = new THREE.Group();
  prismPivot.position.set(0, bore, PRISM_Z);
  g.add(prismPivot);
  const bigPrism = new THREE.Mesh(ultFaceted((() => {
    const geo = new THREE.CylinderGeometry(0.019, 0.019, 0.046, 3, 1);
    geo.rotateZ(Math.PI / 2); // 축이 좌우(x)
    return geo;
  })()), crystal);
  prismPivot.add(bigPrism);
  const prismGlow = fxSprite(prismPivot, 0xffffff);
  prismGlow.visible = true;

  // 조준경 — 스나이퍼와 같은 통에 진주빛 · 금을 입힌다. 터렛 위 결정, 대물렌즈 앞에 무지갯빛 홀로그램 고리.
  const scope = scopeAssembly(0.3, 0.029, { y: 0.095, z: -0.13 });
  scope.traverse((o) => {
    if (!o.isMesh) return;
    if (o.material === ANODIZED) o.material = pearl;
    else if (o.material === KNURL || o.material === ENGRAVE) o.material = gold;
    else if (o.material === RUBBER) o.material = goldDeep;
  });
  g.add(scope);
  g.add(sniperReticle());
  for (const z of [-0.235, -0.03]) {
    g.add(ring(0.0335, 0.0034, gold, { y: 0.095, z, seg: 32, tubeSeg: 8 }));
    g.add(roundedBox(0.03, 0.03, 0.022, 0.006, goldDeep, 0, 0.058, z));
  }
  const turretGem = new THREE.Mesh(ultFaceted(new THREE.OctahedronGeometry(0.0095)), crystal);
  turretGem.position.set(0, 0.164, -0.134);
  g.add(turretGem);
  const holo = new THREE.Group();
  holo.position.set(0, 0.095, -0.312);
  g.add(holo);
  const holoMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.75, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  holo.add(new THREE.Mesh(new THREE.RingGeometry(0.041, 0.0435, 64), holoMat));
  for (let i = 0; i < 3; i++) { // 고리 위의 삼각 눈금 — 도는 게 보이게
    const mark = new THREE.Mesh(new THREE.CircleGeometry(0.0046, 3), holoMat);
    const a = Math.PI / 2 + (i * TAU) / 3;
    mark.position.set(Math.cos(a) * 0.05, Math.sin(a) * 0.05, 0);
    mark.rotation.z = a + Math.PI;
    holo.add(mark);
  }
  holo.userData.reloadProp = true;

  // 노리쇠 — 금 손잡이 끝에 깎은 결정.
  const bolt = new THREE.Group();
  bolt.position.set(0, 0.02, 0.02);
  bolt.add(cyl(0.0068, 0.0068, 0.05, gold, { x: 0.05, axis: "x", seg: 14 }));
  const boltGem = new THREE.Mesh(ultFaceted(new THREE.OctahedronGeometry(0.0135)), crystal);
  boltGem.position.set(0.078, 0, 0);
  bolt.add(boltGem);
  g.add(bolt);
  g.add(cyl(0.021, 0.021, 0.036, goldDeep, { y: 0.02, z: 0.085, seg: 20 }));

  // 탄창 — 금 마개를 씌운 유리 분광 셀. 안의 무지개 기둥(cellCore)은 재장전 때 비었다가 아래부터 다시 찬다.
  const mag = new THREE.Group();
  mag.add(roundedBox(0.048, 0.138, 0.068, 0.012, glass));
  const cellCore = roundedBox(0.03, 0.118, 0.048, 0.008, new THREE.MeshBasicMaterial({ vertexColors: true }));
  {
    const p = cellCore.geometry.attributes.position;
    const col = new Float32Array(p.count * 3);
    const c = new THREE.Color();
    for (let i = 0; i < p.count; i++) {
      const k = THREE.MathUtils.clamp((p.getY(i) + 0.059) / 0.118, 0, 1);
      c.setHSL(0.78 * (1 - k), 0.85, 0.62);
      col.set([c.r, c.g, c.b], i * 3);
    }
    cellCore.geometry.setAttribute("color", new THREE.BufferAttribute(col, 3));
  }
  const cellFill = new THREE.Group(); // 아래 끝을 축으로 늘였다 줄인다
  cellFill.position.y = -0.059;
  cellCore.position.y = 0.059;
  cellFill.add(cellCore);
  mag.add(cellFill);
  for (const y of [0.071, -0.071]) mag.add(roundedBox(0.054, 0.012, 0.074, 0.004, gold, 0, y, 0));
  mag.rotation.x = -0.1;
  mag.position.set(0, -0.13, 0.05);
  g.add(mag);

  g.add(triggerGroup(gold, 0, -0.05, 0.12));
  g.add(pistolGrip(pearlSatin, 0, -0.12, 0.2, { h: 0.15, tilt: 0.3 }));

  // 개머리판 — 진주빛 한 덩어리에 둥근 삼각 창이 뚫려 있고, 창 둘레에 금 테, 그 안에 결정 프리즘이 떠서 돈다. 끝은 금 어깨판.
  {
    const { geo, holePoints } = ultSniperStockGeometry();
    g.add(new THREE.Mesh(geo, pearl));
    for (const side of [-1, 1]) {
      const x = side * 0.0236;
      const c = new THREE.Vector2(ULT_STOCK_HOLE.z, ULT_STOCK_HOLE.y);
      const loop = holePoints.map((p) => { const d = p.clone().sub(c).multiplyScalar(1.16).add(c); return new THREE.Vector3(x, d.y, d.x); });
      g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(loop, true), 60, 0.0019, 6, true), gold));
    }
    g.add(roundedBox(0.05, 0.152, 0.012, 0.005, gold, 0, -0.022, 0.474)); // 어깨판
  }
  const stockPrism = new THREE.Group();
  stockPrism.position.set(0, ULT_STOCK_HOLE.y, ULT_STOCK_HOLE.z);
  g.add(stockPrism);
  {
    const geo = new THREE.CylinderGeometry(0.0125, 0.0125, 0.03, 3);
    geo.rotateZ(Math.PI / 2); // 축이 좌우(x)
    stockPrism.add(new THREE.Mesh(ultFaceted(geo), crystal));
  }
  const stockGlow = fxSprite(stockPrism, 0xfff3e0);
  stockGlow.visible = true;

  g.add(makeHand(0, -0.11, 0.2, 0.3));
  const support = makeHand(0, -0.06, -0.36, 0.08);
  g.add(support);

  // ── 빛 효과 ──
  const easeOutCubic = (x) => 1 - (1 - x) ** 3;
  const MUZZLE = new THREE.Vector3(0, bore, -0.985);
  const muzzleRings = [0, 1, 2].map(() => fxRing(g, 0xffffff, 0.9));
  const sparks = Array.from({ length: 21 }, () => ({ sprite: fxSprite(g, 0xffffff), v: new THREE.Vector3(), t: 1 }));
  let ringT = 1;
  function burst(power) {
    let n = 0;
    for (const s of sparks) {
      if (n >= Math.round(21 * power)) break;
      const i = n % 7;
      s.t = 0;
      s.sprite.visible = true;
      s.sprite.position.copy(MUZZLE);
      s.sprite.scale.setScalar(0.026); // 첫 프레임부터 — 재장전 중에는 그리기 전에 animate가 돌지 않아 기본 크기 1로 화면을 덮는다
      s.sprite.material.color.set(ULT_SNIPER_SPECTRUM[i]);
      const a = (i / 7) * TAU + Math.random() * 0.4;
      const spread = 0.35 + Math.random() * 0.4;
      s.v.set(Math.cos(a) * spread, Math.sin(a) * spread, -1.2 - Math.random() * 0.8).multiplyScalar(0.9 * power);
      n++;
    }
    ringT = 0;
  }

  // 재장전 효과들 — 부서지는 셀의 결정 조각 · 가루, 손 위에서 빛이 빚어 내는 새 셀, 셀에서 나와 총열을 감아 도는 빛 구슬 일곱,
  // 칸마다 터지는 빛깔 고리, 총열을 달리는 흰 서지, 노리쇠의 불꽃, 프리즘이 쏘아 내는 일곱 빛깔 부채.
  const motes = Array.from({ length: 34 }, () => ({ sprite: fxSprite(g, 0xffffff), v: new THREE.Vector3(), t: 1, life: 1 }));
  const shatterFlash = fxSprite(g, 0xffffff);
  let shatterT = 1;
  const shards = Array.from({ length: 14 }, (_, i) => {
    const mesh = new THREE.Mesh(ultFaceted(new THREE.TetrahedronGeometry(0.0075 + (i % 4) * 0.0028)), crystal);
    mesh.visible = false;
    mesh.userData.reloadProp = true;
    g.add(mesh);
    return { mesh, v: new THREE.Vector3(), spin: new THREE.Vector3(), t: 1, from: null };
  });
  function shatterCell() {
    shatterT = 0;
    motes.forEach((m, i) => {
      m.t = 0;
      m.sprite.visible = true;
      m.sprite.position.copy(mag.position);
      m.sprite.scale.setScalar(0.03);
      m.sprite.material.color.set(ULT_SNIPER_SPECTRUM[i % 7]);
      const a = Math.random() * TAU;
      const b = (Math.random() - 0.3) * 1.6;
      m.v.set(Math.cos(a) * Math.cos(b), Math.sin(b), Math.sin(a) * Math.cos(b)).multiplyScalar(0.1 + Math.random() * 0.22);
      m.life = 0.7 + Math.random() * 0.5;
    });
    for (const s of shards) { // 결정 조각 — 사방으로 튀며 구르다 떨어진다
      s.t = 0;
      s.mesh.visible = true;
      s.mesh.position.copy(mag.position);
      const a = Math.random() * TAU;
      s.v.set(Math.cos(a) * (0.25 + Math.random() * 0.35), 0.15 + Math.random() * 0.4, Math.sin(a) * (0.25 + Math.random() * 0.35));
      s.spin.set((Math.random() - 0.5) * 20, (Math.random() - 0.5) * 20, (Math.random() - 0.5) * 20);
    }
  }
  const seatRing = fxRing(g, 0xffffff, 0.84);
  // 마법진 — 총 뒤(오른쪽)에 세운 금빛 원. 바깥 고리 · 엇갈려 도는 삼각형 둘(겹치면 육각별) · 일곱 빛깔 칸 고리(빛 구슬이 들어올 때마다
  // 한 칸씩 켜진다). 재장전 내내 돌며 중요한 순간마다 번쩍이고, 준비 완료에 커지며 사라진다.
  const sigil = new THREE.Group();
  sigil.position.set(0.11, -0.01, -0.34);
  sigil.rotation.y = -Math.PI / 2; // 판의 앞면이 총 쪽(카메라 쪽)을 본다
  sigil.visible = false;
  g.add(sigil);
  const sigilTex = ultSigilTextures();
  const sigilMat = (map) => new THREE.MeshBasicMaterial({
    map, color: 0xffe2a0, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  });
  const sigilOuter = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), sigilMat(sigilTex.outer));
  const sigilTri = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), sigilMat(sigilTex.tri));
  const sigilTri2 = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), sigilMat(sigilTex.tri));
  const sigilBandU = { uLit: { value: 0 }, uAlpha: { value: 0 }, uTime: { value: 0 } };
  const sigilBand = new THREE.Mesh(new THREE.RingGeometry(0.33, 0.38, 140, 1), new THREE.ShaderMaterial({
    uniforms: sigilBandU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: "varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform float uLit; uniform float uAlpha; uniform float uTime; varying vec2 vP;
      ${ULT_SNIPER_GLSL}
      void main() {
        float u = fract(atan(vP.x, vP.y) / 6.28318 + 1.0); // 위에서 시계 방향으로 0 → 1
        float idx = floor(u * 7.0);
        float f = fract(u * 7.0);
        float seg = smoothstep(0.04, 0.1, f) * smoothstep(0.96, 0.9, f);
        float lit = clamp(uLit - idx, 0.0, 1.0);
        vec3 col = spectral(idx) * (0.25 + 1.1 * lit) + vec3(1.0) * lit * 0.15 * (0.5 + 0.5 * sin(uTime * 8.0 + idx));
        gl_FragColor = vec4(col, seg * uAlpha * (0.3 + 0.7 * lit));
      }`,
  }));
  sigil.add(sigilOuter, sigilTri, sigilTri2, sigilBand);
  sigil.traverse((o) => { o.userData.reloadProp = true; });
  // 네 갈래 별빛 — 부서질 때 · 빚어질 때 · 꽂힐 때 · 칸마다 · 서지가 닿을 때 · 준비 완료에 번쩍인다.
  const glints = Array.from({ length: 6 }, () => {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: moonGlintTexture(), color: 0xffffff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    sp.visible = false;
    sp.userData.reloadProp = true;
    g.add(sp);
    return { sp, t: 1, size: 0.1 };
  });
  let glintNext = 0;
  function glintAt(pos, size, color = 0xffffff) {
    const gl = glints[glintNext++ % glints.length];
    gl.t = 0;
    gl.size = size;
    gl.sp.position.copy(pos);
    gl.sp.scale.setScalar(size * 0.3);
    gl.sp.material.opacity = 0;
    gl.sp.material.color.set(color);
    gl.sp.visible = true;
  }
  // 총구를 떠나 총열을 두 바퀴 도는 프리즘의 꼬리.
  const prismTrail = Array.from({ length: 12 }, () => fxSprite(g, 0xffffff));
  const _orbit = new THREE.Vector3();
  const _rest = new THREE.Vector3();
  const fired = new Set(); // 재장전 중 한 번만 일어나는 순간들
  let lastP = -1;
  const gather = Array.from({ length: 28 }, (_, i) => { // 새 셀로 모여드는 빛 알갱이
    const sprite = fxSprite(g, ULT_SNIPER_SPECTRUM[i % 7]);
    return { sprite, a0: (i / 28) * TAU * 3 + Math.random(), r0: 0.07 + Math.random() * 0.06, lag: Math.random() * 0.03, rise: (Math.random() - 0.5) * 0.08 };
  });
  const formGlow = fxSprite(g, 0xffffff);
  const formRing = fxRing(g, 0xffffff, 0.86);
  // 빛 구슬 일곱 — 셀에서 나와 총열을 감아 돌며 자기 칸까지 가서 들어간다. 머리 하나에 꼬리 둘.
  const BARREL_LEN_Z0 = -0.36;
  const BARREL_LEN_Z1 = -0.87;
  const bandZ = (i) => BARREL_LEN_Z0 + (BARREL_LEN_Z1 - BARREL_LEN_Z0) * ((i + 0.5) / 7);
  const orbs = ULT_SNIPER_SPECTRUM.map((color) => ({
    head: fxSprite(g, color), tails: [fxSprite(g, color), fxSprite(g, color), fxSprite(g, color)], ring: fxRing(g, color, 0.8),
  }));
  const ORB_START = 0.48;
  const ORB_STEP = 0.2 / 7;
  const ORB_TRAVEL = 0.06;
  const _orbP = new THREE.Vector3();
  function orbAt(i, u, out) { // u 0 → 1: 셀 → 총열 뿌리 → 나선으로 감아 돌며 자기 칸 → 총열 속으로
    const r0 = 0.034;
    const start = _orbP.set(Math.cos(i) * r0, bore + Math.sin(i) * r0, -0.38);
    if (u < 0.28) return out.copy(mag.position).lerp(start, smoothRamp(u, 0, 0.28));
    const k = (u - 0.28) / 0.72;
    const a = i + k * 2.4 * TAU;
    const r = r0 * (1 - smoothRamp(k, 0.82, 1) * 0.8);
    return out.set(Math.cos(a) * r, bore + Math.sin(a) * r, -0.38 + (bandZ(i) + 0.38) * k);
  }
  // 흰 서지가 총열을 달릴 때 유리관 겉이 함께 빛난다.
  const sleeveGlow = cyl(0.0225, 0.0225, BARREL_LEN_Z0 - BARREL_LEN_Z1 - 0.13, new THREE.MeshBasicMaterial({
    color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending,
  }), { y: bore, z: (BARREL_LEN_Z0 + BARREL_LEN_Z1) / 2 - 0.065, seg: 30, open: true });
  sleeveGlow.visible = false;
  sleeveGlow.userData.reloadProp = true;
  sleeveGlow.renderOrder = 3;
  g.add(sleeveGlow);
  const boltSparks = Array.from({ length: 10 }, () => ({ sprite: fxSprite(g, 0xffe7b0), v: new THREE.Vector3(), t: 1 }));
  function sparkBolt() {
    for (const s of boltSparks) {
      s.t = 0;
      s.sprite.visible = true;
      s.sprite.position.set(bolt.position.x + 0.078, bolt.position.y, bolt.position.z);
      s.sprite.scale.setScalar(0.015);
      s.v.set(0.1 + Math.random() * 0.25, (Math.random() - 0.2) * 0.3, (Math.random() - 0.5) * 0.3);
    }
  }
  const fanGeo = new THREE.CylinderGeometry(0.0026, 0.0007, 1, 6, 1, true);
  fanGeo.translate(0, 0.5, 0);
  fanGeo.rotateX(-Math.PI / 2); // 밑동이 원점, 앞(-z)으로 뻗는다
  const fan = ULT_SNIPER_SPECTRUM.map((color, i) => {
    const mesh = new THREE.Mesh(fanGeo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
    mesh.position.copy(MUZZLE);
    mesh.rotation.set(0.04 + (i % 2) * 0.02, (i - 3) * 0.11, 0);
    mesh.visible = false;
    mesh.userData.reloadProp = true;
    g.add(mesh);
    return mesh;
  });

  let time = 0;
  let charge = 1; // 1이면 다음 발까지 다 찼다
  let flash = 0;
  let spin = 0.7; // 큰 프리즘이 제 축으로 구르는 빠르기(라디안/초)
  let spinBoost = 0;
  let prismAngle = 0;
  let drawT = ULT_SNIPER_DRAW;
  let reloading = false;
  let shattered = false;
  let formed = false;
  let sparked = false;
  let readied = false;
  let tintIdx = -1; // 재장전 때 프리즘이 물든 빛깔(-1이면 무지갯빛 그대로)

  function present(k) {
    g.position.set(0.02 * k, 0.12 * k, 0.17 * k);
    g.rotation.set(0.05 * k, 0.72 * k, -0.22 * k);
  }
  function setArms(a) { // 받침대 — 0이면 제자리, 양수면 총열 쪽으로 접히고, 음수면 바깥으로 벌어진다
    for (const { arm, side } of cradle) arm.rotation.y = side * a;
  }
  function unfold(k) { // 받침대가 총열 쪽으로 접혔다(0) 펼쳐진다(1), 프리즘은 그 사이에서 생겨난다
    setArms((1 - k) * 1.25);
    prismPivot.scale.setScalar(Math.max(0.001, k));
  }

  // 재장전(reloadAnim.js의 prismReload, 4초) — 진행률(0~1)에 맞춰 빛을 그린다. 시각표:
  //   0.02~0.12 받침대가 벌어지며 프리즘이 앞으로 떠오르고, 총열의 빛이 셀로 빠진다.
  //   0.14 셀이 튕겨 나온다 → 0.17 손안에서 부서진다 — 섬광, 결정 조각 열넷이 튀어 구르고, 무지갯빛 가루가 흩어진다.
  //   0.03~0.13 총 뒤(오른쪽)에 금빛 마법진이 떠올라 재장전 내내 돌고, 중요한 순간마다 번쩍인다(0.86~0.95 커지며 사라진다).
  //   0.27~0.36 부서진 조각들과 빛 알갱이가 손 위로 소용돌이치며 되돌아와 새 셀이 빚어진다 → 0.36 완성의 섬광 · 별빛 · 고리 → 0.42 꽂힌다.
  //   0.48~0.74 셀에서 빛 구슬 일곱이 차례로 나와 총열을 감아 돌며 자기 칸으로 들어가고, 들어갈 때마다 그 칸이 그 빛깔로 차며
  //             그 빛깔 고리 · 별빛이 터지고 마법진의 칸이 하나씩 켜진다. 그동안 프리즘은 받침대를 떠나 빛 꼬리를 끌며 총열을 두 바퀴
  //             돌고, 그 빛깔로 물들며 점점 빨리 돈다.
  //   0.745~0.79 흰 서지가 뒤에서 앞으로 총열을 달리고 유리관이 빛난다 → 0.79 받침대가 "탁" 닫히며 프리즘을 붙든다.
  //   0.79 노리쇠가 당겨지며 불꽃이 튄다 → 0.86 준비 완료 — 프리즘이 일곱 빛깔 부채를 쏘아 내고 무지갯빛 고리 · 빛 조각이 터진다.
  //   0.9~1 총이 제 축으로 한 바퀴 구르며 제자리로 돌아온다(reloadAnim.js의 rig).
  function chargeAt(p) {
    reloading = true;
    if (drawT < ULT_SNIPER_DRAW) {
      drawT = ULT_SNIPER_DRAW;
      present(0);
      unfold(1);
    }
    if (p < lastP - 0.2) fired.clear();
    lastP = p;
    const cross = (key, at) => {
      if (p < at || fired.has(key)) return false;
      fired.add(key);
      return true;
    };
    // 받침대 · 프리즘 — 벌어져 프리즘이 떠오르고(0.02~0.12), 빛 구슬이 도는 동안 프리즘이 받침대를 떠나 총열을 두 바퀴 돌고(0.5~0.785),
    // 돌아오는 순간 받침대가 "탁" 닫히며 붙든다(0.79, 살짝 넘쳤다 돌아온다).
    const open = smoothRamp(p, 0.02, 0.12) * (1 - fxBack(fxRamp(p, 0.775, 0.81)));
    setArms(-0.42 * open);
    const orbitK = smoothRamp(p, 0.5, 0.56) * (1 - smoothRamp(p, 0.745, 0.785));
    const orbitAt = (th, out) => out.set(Math.cos(th) * 0.15, bore + Math.sin(th) * 0.15, -0.66 + Math.sin(th * 0.5) * 0.06);
    const th = ((p - 0.5) / 0.285) * TAU * 2 + Math.PI / 2;
    _rest.set(0, bore, PRISM_Z - 0.03 * open);
    prismPivot.position.lerpVectors(_rest, orbitAt(th, _orbit), orbitK);
    prismPivot.scale.setScalar(1);
    prismTrail.forEach((sp, k) => {
      sp.visible = orbitK > 0.05;
      if (!sp.visible) return;
      orbitAt(th - (k + 1) * 0.16, sp.position).lerp(_rest, 1 - orbitK);
      sp.scale.setScalar((0.04 - k * 0.0028) * orbitK);
      sp.material.opacity = (1 - k / prismTrail.length) * 0.8;
      if (tintIdx >= 0) sp.material.color.set(ULT_SNIPER_SPECTRUM[tintIdx]);
      else sp.material.color.setHSL((th * 0.08 + k * 0.03) % 1, 0.85, 0.72);
    });
    // 마법진 — 떠올라(0.03~0.12) 돌고, 중요한 순간마다 번쩍이며, 준비 완료에 커지며 사라진다(0.86~0.95).
    const appear = fxBack(fxRamp(p, 0.03, 0.13));
    const vanish = fxRamp(p, 0.86, 0.95);
    sigil.visible = appear > 0 && vanish < 1;
    if (sigil.visible) {
      const pulse = [0.17, 0.36, 0.42, 0.79, 0.86].reduce((m, t) => Math.max(m, Math.exp(-(((p - t) / 0.014) ** 2))), 0)
        + Math.max(0, ...[0, 1, 2, 3, 4, 5, 6].map((i) => Math.exp(-(((p - (ORB_START + i * ORB_STEP + ORB_TRAVEL)) / 0.008) ** 2)))) * 0.6;
      sigil.scale.setScalar(Math.max(0.001, 0.4 * appear * (1 + easeOutCubic(vanish) * 0.9) * (1 + pulse * 0.06)));
      const alpha = Math.min(1, appear) * (1 - vanish) * (0.55 + 0.45 * Math.min(1, pulse));
      for (const m of [sigilOuter, sigilTri, sigilTri2]) {
        m.material.opacity = alpha;
        m.material.color.set(0xffe2a0).lerp(MOON_WHITE, Math.min(1, pulse) * 0.6);
      }
      if (p > 0.745) for (const m of [sigilOuter, sigilTri, sigilTri2]) m.material.color.setHSL((p * 6) % 1, 0.7, 0.8);
      sigilOuter.rotation.z = p * 3.2;
      sigilTri.rotation.z = -p * 6.5;
      sigilTri2.rotation.z = Math.PI + p * 4.6;
      sigilBandU.uAlpha.value = alpha;
      sigilBandU.uLit.value = p < 0.54 ? 0 : Math.min(7, (p - (ORB_START + ORB_TRAVEL)) / ORB_STEP + 1);
      sigilBandU.uTime.value = time;
    }
    // 총열 속 빛.
    const drain = 1 - smoothRamp(p, 0.02, 0.12);
    const infuse = fxRamp(p, 0.54, 0.74);
    if (p < 0.54) {
      coreU.uMode.value = 0;
      coreU.uFill.value = drain;
    } else if (p < 0.79) {
      coreU.uMode.value = 1;
      coreU.uBand.value = infuse * 7;
    } else {
      coreU.uMode.value = 1 - smoothRamp(p, 0.79, 0.85);
      coreU.uBand.value = 7;
      coreU.uFill.value = 1;
    }
    const surge = fxRamp(p, 0.745, 0.79);
    coreU.uSurge.value = surge > 0 && surge < 1 ? surge * 1.1 - 0.05 : -1;
    sleeveGlow.visible = surge > 0 && surge < 1;
    sleeveGlow.material.opacity = Math.sin(surge * Math.PI) * 0.32;
    sleeveGlow.material.color.setHSL((surge * 0.8) % 1, 0.6, 0.8);
    // 프리즘 — 빛이 빠지면 흐려지고, 빛깔이 한 칸 들어올 때마다 그 빛깔로 물든다.
    tintIdx = p >= 0.54 && p < 0.745 ? Math.min(6, Math.floor(infuse * 7)) : -1;
    crystalU.uTintAmt.value = tintIdx >= 0 ? 1 : p >= 0.12 && p < 0.54 ? 0.6 : 0;
    if (tintIdx >= 0) crystalU.uTint.value.set(ULT_SNIPER_SPECTRUM[tintIdx]);
    else if (p >= 0.12 && p < 0.54) crystalU.uTint.value.setRGB(0.25, 0.25, 0.3);
    spin = p < 0.12 ? 0.7 * drain : p < 0.54 ? 0.08 : 0.08 + infuse * 4 + surge * 6;
    // 셀 — 손안에서 부서지고(0.17~0.24), 손 위에서 빛으로 빚어진다(0.29~0.36).
    if (p >= 0.17 && !shattered) {
      shattered = true;
      shatterCell();
    }
    if (p < 0.17) shattered = false;
    // 부서진 결정 조각이 손 위로 소용돌이치며 되돌아와 새 셀이 된다(0.27~0.345).
    if (p >= 0.27 && p < 0.36) {
      shards.forEach((sh, i) => {
        if (!sh.from) {
          sh.from = sh.mesh.position.clone();
          sh.t = 1; // 떨어지던 움직임은 멈춘다
        }
        const k = fxRamp(p, 0.27 + (i % 5) * 0.006, 0.345);
        const e = k * k * (3 - 2 * k);
        const a = i * 2.1 + k * 6;
        const r = (1 - e) * 0.055;
        _orbit.set(mag.position.x + Math.cos(a) * r, mag.position.y + Math.sin(a) * r * 0.6, mag.position.z + Math.sin(a + 1) * r * 0.5);
        sh.mesh.position.lerpVectors(sh.from, _orbit, e);
        sh.mesh.scale.setScalar(Math.max(0.001, 1 - e * 0.9));
        sh.mesh.rotation.y += 0.25;
        sh.mesh.visible = k < 1;
      });
    } else if (p >= 0.36 || p < 0.17) {
      for (const sh of shards) {
        if (sh.from) sh.mesh.visible = false;
        sh.from = null;
      }
    }
    // 별빛 — 셀은 카메라 바로 앞이라 작게 둔다.
    if (cross("glintShatter", 0.17)) glintAt(mag.position, 0.07);
    if (cross("glintForm", 0.36)) glintAt(mag.position, 0.09);
    if (cross("glintSeat", 0.425)) glintAt(mag.position, 0.055, 0xfff0c8);
    for (let i = 0; i < 7; i++) {
      if (cross(`glintBand${i}`, ORB_START + i * ORB_STEP + ORB_TRAVEL)) {
        _orbit.set(0, bore, bandZ(i));
        glintAt(_orbit, 0.055, ULT_SNIPER_SPECTRUM[i]);
      }
    }
    if (cross("glintClamp", 0.79)) glintAt(_rest.set(0, bore, PRISM_Z), 0.11);
    if (cross("glintReady", 0.86)) glintAt(MUZZLE, 0.2);
    const crumble = smoothRamp(p, 0.17, 0.24);
    const grow = fxBack(fxRamp(p, 0.29, 0.36));
    mag.scale.setScalar(Math.max(0.001, p < 0.26 ? 1 - crumble : p < 0.36 ? grow : 1));
    cellFill.scale.y = 1;
    cellCore.visible = true;
    gather.forEach((d, i) => {
      const k = fxRamp(p, 0.27 + d.lag, 0.35 + d.lag);
      d.sprite.visible = k > 0 && k < 1;
      if (!d.sprite.visible) return;
      const a = d.a0 + k * 7;
      const r = d.r0 * (1 - k) ** 1.4;
      d.sprite.position.set(mag.position.x + Math.cos(a) * r, mag.position.y + Math.sin(a) * r * 0.7 + d.rise * (1 - k), mag.position.z + Math.sin(a + 1.3) * r * 0.6);
      d.sprite.scale.setScalar(0.012 + Math.sin(k * Math.PI) * 0.014);
      d.sprite.material.opacity = Math.min(1, k * 4) * (1 - k * 0.3);
      d.sprite.material.color.set(ULT_SNIPER_SPECTRUM[i % 7]);
    });
    const form = fxRamp(p, 0.28, 0.4);
    formGlow.visible = form > 0 && form < 1;
    if (formGlow.visible) {
      formGlow.position.copy(mag.position);
      const pop = Math.max(0, 1 - Math.abs(p - 0.36) / 0.025);
      formGlow.scale.setScalar(0.04 + smoothRamp(p, 0.28, 0.35) * 0.05 + pop * 0.1);
      formGlow.material.opacity = Math.min(1, form * 3) * (1 - smoothRamp(p, 0.37, 0.4)) * 0.8 + pop * 0.2;
      formGlow.material.color.setHSL((p * 9) % 1, 0.55, 0.85);
    }
    if (p >= 0.36 && !formed) formed = true;
    if (p < 0.36) formed = false;
    const fr = fxRamp(p, 0.36, 0.41);
    formRing.visible = fr > 0 && fr < 1;
    if (formRing.visible) {
      formRing.position.copy(mag.position);
      formRing.rotation.set(Math.PI / 2 - 0.1, 0, 0);
      formRing.scale.setScalar(0.03 + easeOutCubic(fr) * 0.12);
      formRing.material.opacity = (1 - fr) * 0.9;
      formRing.material.color.setHSL((fr * 0.7) % 1, 0.85, 0.75);
    }
    const seat = fxRamp(p, 0.42, 0.5);
    seatRing.visible = seat > 0 && seat < 1;
    if (seatRing.visible) {
      seatRing.position.copy(mag.position);
      seatRing.rotation.set(Math.PI / 2 - 0.1, 0, 0);
      seatRing.scale.setScalar(0.03 + seat * 0.14);
      seatRing.material.opacity = (1 - seat) * 0.9;
      seatRing.material.color.setHSL((p * 7) % 1, 0.9, 0.7);
    }
    // 빛 구슬 일곱과 칸마다 터지는 고리.
    orbs.forEach((o, i) => {
      const t0 = ORB_START + i * ORB_STEP;
      const u = (p - t0) / ORB_TRAVEL;
      const live = u > 0 && u < 1;
      o.head.visible = live;
      if (live) {
        orbAt(i, u, o.head.position);
        o.head.scale.setScalar(0.034 + Math.sin(u * Math.PI) * 0.016);
        o.head.material.opacity = 1;
      }
      o.tails.forEach((tail, k) => {
        const ut = u - (k + 1) * 0.06;
        tail.visible = live && ut > 0;
        if (!tail.visible) return;
        orbAt(i, ut, tail.position);
        tail.scale.setScalar(0.026 - k * 0.006);
        tail.material.opacity = 0.75 - k * 0.2;
      });
      const rk = (p - (t0 + ORB_TRAVEL)) / 0.05;
      o.ring.visible = rk > 0 && rk < 1;
      if (o.ring.visible) {
        o.ring.position.set(0, bore, bandZ(i));
        o.ring.scale.setScalar(0.026 + easeOutCubic(rk) * 0.06);
        o.ring.material.opacity = (1 - rk) * 0.95;
      }
    });
    // 노리쇠의 불꽃(0.79).
    if (p >= 0.79 && !sparked) {
      sparked = true;
      sparkBolt();
    }
    if (p < 0.79) sparked = false;
    // 준비 완료(0.86) — 무지갯빛 고리 · 빛 조각과 일곱 빛깔 부채.
    if (p >= 0.86 && !readied) {
      readied = true;
      flash = 1;
      spinBoost = 16;
      burst(1);
    }
    if (p < 0.86) readied = false;
    const fk = fxRamp(p, 0.86, 0.95);
    fan.forEach((m, i) => {
      m.visible = fk > 0 && fk < 1;
      if (!m.visible) return;
      const w = 1 + (1 - fk) * 1.5;
      m.scale.set(w, w, 0.05 + easeOutCubic(Math.min(1, fk * 2.2)) * (0.42 + (i % 3) * 0.05));
      m.material.opacity = (1 - fk) ** 1.5 * 0.95;
    });
  }
  function endCharge() {
    reloading = false;
    shattered = formed = sparked = readied = false;
    tintIdx = -1;
    crystalU.uTintAmt.value = 0;
    coreU.uMode.value = 0;
    coreU.uFill.value = 1;
    coreU.uBand.value = 0;
    coreU.uSurge.value = -1;
    charge = 1;
    mag.scale.setScalar(1);
    cellFill.scale.y = 1;
    cellCore.visible = true;
    setArms(0);
    prismPivot.position.set(0, bore, PRISM_Z);
    fired.clear();
    lastP = -1;
    for (const fx of [seatRing, formGlow, formRing, sleeveGlow, sigil, ...fan, ...prismTrail, ...gather.map((d) => d.sprite)]) fx.visible = false;
    for (const sh of shards) {
      if (sh.from) sh.mesh.visible = false;
      sh.from = null;
    }
    for (const o of orbs) {
      o.head.visible = o.ring.visible = false;
      for (const tail of o.tails) tail.visible = false;
    }
    spin = 0.7;
  }

  const beamMat = ultSniperBeamMaterial();
  const model = {
    sight: new THREE.Vector3(0, 0.095, 0.015), group: root, muzzleZ: -0.985, muzzleY: bore, flashScale: 1.4,
    onDraw() {
      drawT = 0;
      charge = 0;
      unfold(0);
    },
    animate(dt) {
      time += dt;
      coreU.uTime.value = time;
      crystalU.uTime.value = time;
      beamMat.userData.u.uTime.value = time;
      flash = Math.max(0, flash - dt * 3.2);
      spinBoost = Math.max(0, spinBoost - dt * 9);
      coreU.uFlash.value = flash;
      crystalU.uFlash.value = flash * 0.8;
      if (!reloading) {
        charge = Math.min(1, charge + dt / 1.9);
        coreU.uFill.value = charge;
      }
      // 꺼낼 때(1.1초) — 옆으로 돌려 들고, 빛이 뒤에서 앞으로 차오르고, 받침대가 펼쳐지며 프리즘이 생겨나 맞물린다.
      let holoOpen = 1;
      if (drawT < ULT_SNIPER_DRAW) {
        const before = drawT / ULT_SNIPER_DRAW;
        drawT = Math.min(ULT_SNIPER_DRAW, drawT + dt);
        const a = drawT / ULT_SNIPER_DRAW;
        present(smoothRamp(a, 0, 0.24) * (1 - smoothRamp(a, 0.76, 1)));
        coreU.uFill.value = charge = smoothRamp(a, 0.08, 0.55);
        unfold(fxBack(fxRamp(a, 0.3, 0.6)));
        spinBoost = Math.max(spinBoost, (1 - fxRamp(a, 0.3, 0.72)) * 16);
        holoOpen = fxBack(fxRamp(a, 0.5, 0.74));
        if (before < 0.6 && a >= 0.6) {
          flash = 1;
          burst(1);
        }
        if (a >= 1) {
          present(0);
          unfold(1);
        }
      }
      // 큰 프리즘 — 제 축으로 구르고, 빛이 찰수록 속이 밝다.
      prismAngle += dt * (spin + spinBoost);
      bigPrism.rotation.x = prismAngle;
      prismGlow.scale.setScalar(0.035 + coreU.uFill.value * 0.02 + flash * 0.06 + Math.sin(time * 2.6) * 0.003);
      prismGlow.material.opacity = 0.3 + coreU.uFill.value * 0.35 + flash * 0.35;
      if (tintIdx >= 0) prismGlow.material.color.set(ULT_SNIPER_SPECTRUM[tintIdx]);
      else prismGlow.material.color.setHSL((time * 0.15) % 1, 0.8, 0.78);
      // 홀로그램 고리 · 개머리판 프리즘.
      holo.rotation.z = -time * 0.6 - spinBoost * 0.02;
      holo.scale.setScalar(Math.max(0.001, holoOpen * (1 + flash * 0.25)));
      holoMat.color.setHSL((time * 0.12) % 1, 0.85, 0.72);
      holoMat.opacity = 0.55 + 0.25 * Math.sin(time * 2.1) + flash * 0.3;
      stockPrism.rotation.x = time * 0.5;
      stockGlow.scale.setScalar(0.045 + Math.sin(time * 1.7) * 0.005 + flash * 0.03);
      stockGlow.material.opacity = 0.3 + flash * 0.4;
      stockGlow.material.color.setHSL((time * 0.08 + 0.5) % 1, 0.7, 0.75);
      // 총구 고리 · 빛 조각 · 셀 가루.
      if (ringT < 1) ringT = Math.min(1, ringT + dt / 0.45);
      muzzleRings.forEach((r, i) => {
        const k = Math.max(0, Math.min(1, ringT * 1.15 - i * 0.15));
        r.visible = ringT < 1 && k > 0;
        if (!r.visible) return;
        r.position.copy(MUZZLE);
        r.position.z -= k * 0.05;
        r.scale.setScalar(0.02 + (1 - (1 - k) ** 3) * (0.11 + i * 0.07));
        r.material.opacity = (1 - k) * 0.9;
        r.material.color.setHSL((time * 0.5 + i * 0.33) % 1, 0.9, 0.7);
      });
      for (const s of sparks) {
        if (s.t >= 1) continue;
        s.t = Math.min(1, s.t + dt / 0.42);
        s.sprite.visible = s.t < 1;
        s.sprite.position.addScaledVector(s.v, dt);
        s.v.multiplyScalar(Math.max(0, 1 - dt * 4));
        s.sprite.scale.setScalar(0.022 * (1 - s.t) + 0.004);
        s.sprite.material.opacity = 1 - s.t;
      }
      for (const m of motes) { // 부서진 셀의 무지갯빛 가루 — 떠오르며 반짝이다 사라진다
        if (m.t >= 1) continue;
        m.t = Math.min(1, m.t + dt / m.life);
        m.sprite.visible = m.t < 1;
        m.sprite.position.addScaledVector(m.v, dt);
        m.v.multiplyScalar(Math.max(0, 1 - dt * 1.5));
        m.v.y += dt * 0.1;
        m.sprite.scale.setScalar((0.03 * (1 - m.t) + 0.006) * (0.75 + 0.25 * Math.sin(time * 30 + m.life * 40)));
        m.sprite.material.opacity = 1 - m.t * m.t;
      }
      if (shatterT < 1) { // 셀이 부서지는 순간의 섬광
        shatterT = Math.min(1, shatterT + dt / 0.35);
        shatterFlash.visible = shatterT < 1;
        shatterFlash.position.copy(mag.position);
        shatterFlash.scale.setScalar(0.06 + shatterT * 0.16);
        shatterFlash.material.opacity = (1 - shatterT) * 0.95;
        shatterFlash.material.color.setHSL((time * 2) % 1, 0.7, 0.8);
      }
      for (const sh of shards) { // 결정 조각 — 튀어 구르다 떨어지며 작아진다
        if (sh.t >= 1) continue;
        sh.t = Math.min(1, sh.t + dt / 0.9);
        sh.mesh.visible = sh.t < 1;
        sh.v.y -= dt * 0.9;
        sh.mesh.position.addScaledVector(sh.v, dt);
        sh.mesh.rotation.x += sh.spin.x * dt;
        sh.mesh.rotation.y += sh.spin.y * dt;
        sh.mesh.rotation.z += sh.spin.z * dt;
        sh.mesh.scale.setScalar(Math.max(0.001, 1 - sh.t ** 3));
      }
      for (const gl of glints) { // 네 갈래 별빛 — 확 커졌다가 돌며 줄어든다
        if (gl.t >= 1) continue;
        gl.t = Math.min(1, gl.t + dt / 0.45);
        gl.sp.visible = gl.t < 1;
        const k = gl.t < 0.15 ? gl.t / 0.15 : 1 - (gl.t - 0.15) / 0.85;
        gl.sp.scale.setScalar(gl.size * (0.3 + k * 0.9));
        gl.sp.material.opacity = k;
        gl.sp.material.rotation = gl.t * 1.3;
      }
      for (const s of boltSparks) { // 노리쇠의 불꽃
        if (s.t >= 1) continue;
        s.t = Math.min(1, s.t + dt / 0.32);
        s.sprite.visible = s.t < 1;
        s.v.y -= dt * 0.6;
        s.sprite.position.addScaledVector(s.v, dt);
        s.sprite.scale.setScalar(0.012 * (1 - s.t) + 0.003);
        s.sprite.material.opacity = 1 - s.t;
      }
    },
    reload: { style: "prismReload", support, mag, bolt, charge: chargeAt, endCharge },
  };
  addShotStreaks(model, { material: beamMat, length: 1.7, radius: 0.03, life: 0.2, flashColor: 0xffffff }, [
    { group: g, muzzle: MUZZLE },
  ]);
  const fire = model.onRelease;
  model.onRelease = () => {
    fire();
    charge = 0;
    flash = 1;
    spinBoost = 18;
    drawT = ULT_SNIPER_DRAW;
    present(0);
    unfold(1);
    burst(1);
  };
  const resetStreaks = model.reset;
  model.reset = () => {
    resetStreaks();
    endCharge();
    present(0);
    unfold(1);
    drawT = ULT_SNIPER_DRAW;
    flash = spinBoost = 0;
    ringT = 1;
    for (const s of [...sparks, ...motes, ...boltSparks]) {
      s.t = 1;
      s.sprite.visible = false;
    }
    for (const sh of shards) {
      sh.t = 1;
      sh.mesh.visible = false;
      sh.from = null;
    }
    for (const gl of glints) {
      gl.t = 1;
      gl.sp.visible = false;
    }
    shatterT = 1;
    shatterFlash.visible = false;
  };
  return model;
}

// 낫의 "공허의 낫" 스킨 — 흑요석 자루를 보랏빛 혈관이 감아 오르고, 날은 검게 갈린 뒤 바깥 날선만 빛난다. 날 뿌리에
// 검은 구슬이 박혀 있고, 끝에서 공허가 새어 나온다. 휘두르면 날을 따라 보라색 호가 그려진다. 쥐는 자리는 낫과 같다.
function makeVoidScythe() {
  const g = new THREE.Group();
  g.add(cyl(0.02, 0.0165, 0.6, VOID_SHELL, { y: -0.02, z: -0.22, seg: 6 }));
  g.add(cyl(0.0235, 0.0235, 0.09, VOID_TRIM, { y: -0.02, z: 0.06, seg: 6 })); // 쥐는 자리
  g.add(cyl(0.022, 0.022, 0.018, VOID_TRIM, { y: -0.02, z: 0.108, seg: 6 }));
  // 혈관 — 자루를 나선으로 감아 오른다.
  const vein = [];
  for (let i = 0; i <= 90; i++) {
    const t = i / 90;
    const a = t * Math.PI * 9;
    vein.push(new THREE.Vector3(Math.cos(a) * 0.0195, -0.02 + Math.sin(a) * 0.0195, 0.0 - t * 0.5));
  }
  g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(vein), 180, 0.0019, 5, false), VOID_GLOW));

  g.add(lathe([[0.012, -0.54], [0.03, -0.53], [0.034, -0.5], [0.026, -0.46], [0.018, -0.45]], VOID_TRIM, { seg: 8 }));
  const orb = voidOrb(0.03);
  orb.group.position.set(0, -0.002, -0.5);
  g.add(orb.group);

  // 날 — 평면 좌표(x, y)를 낫의 자리로 옮긴다. 안쪽이 등, 바깥이 날선이다.
  const place = (x, y) => {
    const cos = Math.cos(-0.3);
    const sin = Math.sin(-0.3);
    return new THREE.Vector3(x * cos - y * sin - 0.05, x * sin + y * cos + 0.05, -0.5);
  };
  const back = quadPath([place(0, -0.03), place(0.04, -0.05), place(0.1, -0.14), place(0.2, -0.3), place(0.34, -0.42)]);
  const front = quadPath([place(0, 0.02), place(0.2, 0.12), place(0.42, -0.06), place(0.5, -0.22), place(0.34, -0.42)]);
  const blade = groundBlade(back, front, { thick: 0.014, grind: 0.9, segments: 64, axis: new THREE.Vector3(0, 0, 1) });
  g.add(new THREE.Mesh(blade.body, VOID_BLADE));
  g.add(new THREE.Mesh(blade.bevel, new THREE.MeshBasicMaterial({ color: 0xd6a4ff, side: THREE.DoubleSide })));
  // 날 면을 따라 흐르는 금 — 뿌리에서 끝으로 가지를 친다.
  const vein2 = (from, to, count, wobble) => {
    const pts = [];
    for (let i = 0; i <= count; i++) {
      const t = from + ((to - from) * i) / count;
      const p = back.getPoint(t).lerp(front.getPoint(t), 0.42 + Math.sin(i * 1.9) * wobble);
      pts.push(p);
    }
    const line = new THREE.CatmullRomCurve3(pts, false, "catmullrom", 0.15);
    for (const side of [-1, 1]) {
      const mesh = new THREE.Mesh(new THREE.TubeGeometry(line, count * 3, 0.0016, 5, false), VOID_GLOW);
      mesh.position.z = side * 0.0072;
      g.add(mesh);
    }
  };
  vein2(0.12, 0.86, 9, 0.16);
  vein2(0.3, 0.52, 3, 0.3);
  // 뒤쪽 가시 — 작은 갈고리가 소켓 뒤로 뻗는다.
  const spike = new THREE.Shape();
  spike.moveTo(0, 0.016);
  spike.quadraticCurveTo(-0.07, 0.03, -0.13, 0.11);
  spike.quadraticCurveTo(-0.06, 0.05, 0, -0.012);
  spike.closePath();
  const spikeGeo = new THREE.ExtrudeGeometry(spike, { depth: 0.01, bevelEnabled: false, curveSegments: 10 });
  spikeGeo.translate(0, 0, -0.005);
  const spikeMesh = new THREE.Mesh(spikeGeo, VOID_BLADE);
  spikeMesh.position.set(-0.02, 0.012, -0.5);
  g.add(spikeMesh);

  // 휘두를 때의 호.
  const sweepMat = new THREE.MeshBasicMaterial({
    color: 0xb871ff, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
  });
  const sweep = new THREE.Mesh(new THREE.RingGeometry(0.34, 0.5, 48, 1, -1.5, 2.3), sweepMat);
  sweep.position.set(-0.05, 0.05, -0.52);
  sweep.visible = false;
  sweep.userData.reloadProp = true;
  g.add(sweep);

  g.add(makeHand(0, -0.07, 0.1, 0.08));
  const tip = place(0.34, -0.42);
  const wisps = voidWisps(g, 7, (out, t, seed) => {
    out.copy(tip).lerp(place(0.42, 0.0), (seed * 0.31) % 1);
    out.x += Math.sin(seed + t * 4) * 0.02;
    out.y += t * 0.1;
  });
  let swing = 1;
  function onRelease() { swing = 0; }
  function reset() {
    swing = 1;
    sweep.visible = false;
  }
  function animate(dt) {
    orb.animate(dt);
    wisps(dt);
    swing = Math.min(1, swing + dt / 0.26);
    sweep.visible = swing < 1;
    sweepMat.opacity = (1 - swing) * 0.8;
    sweep.rotation.z = -0.4 + swing * 0.9;
  }
  return { group: g, muzzleZ: null, onRelease, animate, reset };
}

// "위로 올라가는데 쓰는 이동기 무기"(0. 설계/5. 아이템/총기류/3. 3번 슬롯 (유틸리티).md
// "낫") — 긴 검은 자루 + 크게 휘어 감기는 낫날로 "사신이 쓰는 낫"(사용자 확정) 실루엣을
// 준다. 처음엔 TorusGeometry의 둥근 호를 그대로 썼는데, 토러스는 끝이 둥글게 뭉툭해질
// 수밖에 없어서("둥굴게 말고 끝은 날카롭게" 피드백) 카람빗과 같은 Shape+Extrude 방식으로
// 바꿨다 — 바깥쪽(날) 곡선과 안쪽(등) 곡선이 한 점에서 만나 각을 이루게 그려서 끝이
// 자동으로 뾰족해지게 했다(토러스처럼 원형 단면이 감싸며 뭉툭해지는 일이 없다). 카람빗과
// 달리 안쪽을 채우지 않고 얇은 띠로 남긴다 — 낫날은 실제로 얇기 때문이다. 자루에 감은
// 가죽과 금속 고리, 날 밑동의 소켓, 자루 끝 쇠를 더해 공예품처럼 보이게 다듬었다.
// 사신의 낫의 그림들 — 캔버스에 그려 한 벌만 만들어 둔다.
let reaperTex = null;
function reaperTextures() {
  if (reaperTex) return reaperTex;
  const canvas = (w, h = w) => {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    return c;
  };
  const texture = (c) => {
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  };
  const base = canvas(1024);
  const glow = canvas(1024);
  paintReaperBlade(base.getContext("2d"), glow.getContext("2d"), 1024);
  const runes = canvas(512);
  paintRuneRing(runes.getContext("2d"), 512);
  const slash = canvas(512);
  paintSlash(slash.getContext("2d"), 512);
  const tatter = canvas(128, 512);
  paintTatter(tatter.getContext("2d"), 128, 512, 4231);
  const sheen = canvas(256, 4);
  const grad = sheen.getContext("2d").createLinearGradient(0, 0, 256, 0);
  grad.addColorStop(0.42, "#000");
  grad.addColorStop(0.5, "#fff");
  grad.addColorStop(0.58, "#000");
  sheen.getContext("2d").fillStyle = grad;
  sheen.getContext("2d").fillRect(0, 0, 256, 4);
  reaperTex = {
    blade: texture(base), glow: texture(glow), runes: texture(runes), slash: texture(slash),
    tatter: texture(tatter), sheen: texture(sheen),
  };
  return reaperTex;
}

// 낫의 "사신의 낫" 스킨(레전드) — 핏빛으로 달아오른 날에 룬과 금 상감이 새겨져 있고, 뿔 달린 왕관을 쓴 해골이 소켓에
// 앉아 나를 본다. 해골 뒤로 룬 고리가 돌고, 찢어진 천이 나부끼고, 등불이 흔들리며, 광택이 날을 훑고 지나간다.
// 꺼내면 해골의 눈에 불이 붙고 접혀 있던 날이 불길과 함께 펼쳐지며 종이 울린다("뎅" — weaponSound.js의 playSkinDraw, 0.42초).
// 휘두르면 해골이 입을 벌리고, 뜨겁게 달군 호와 잉걸불이 터진다.
function makeReaperScythe() {
  const tex = reaperTextures();
  const g = new THREE.Group();

  // 자루 — 쇠막대에 척추뼈를 꿰고 금줄로 감았다. 마디 사이로 불빛이 샌다.
  g.add(cyl(0.0185, 0.0165, 0.42, REAPER_FIRE, { y: -0.02, z: -0.27, seg: 8 }));
  for (let i = 0; i < 11; i++) {
    const z = -0.46 + i * 0.04;
    g.add(cyl(0.0245, 0.0205, 0.027, REAPER_BONE, { y: -0.02, z, seg: 10 }));
    g.add(box(0.066 - i * 0.002, 0.0065, 0.012, REAPER_BONE, 0, -0.02, z)); // 양옆 돌기
    g.add(box(0.008, 0.016, 0.012, REAPER_BONE, 0, -0.002, z)); // 위 돌기
    if (i % 3 === 1) g.add(ring(0.0248, 0.0026, GOLD, { y: -0.02, z: z + 0.02, seg: 18 }));
  }
  const wire = [];
  for (let i = 0; i <= 120; i++) {
    const t = i / 120;
    const a = t * Math.PI * 14;
    wire.push(new THREE.Vector3(Math.cos(a) * 0.0232, -0.02 + Math.sin(a) * 0.0232, -0.47 + t * 0.44));
  }
  g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(wire), 240, 0.0014, 5, false), GOLD));
  // 손잡이 — 검은 가죽 감개, 금 테, 끝에는 핏빛 보석을 문 금 뾰족장식.
  g.add(cyl(0.0225, 0.0225, 0.1, REAPER_IRON, { y: -0.02, z: 0.06, seg: 12 }));
  for (let i = 0; i < 6; i++) g.add(ring(0.0232, 0.0022, DARK, { y: -0.02, z: 0.018 + i * 0.017, seg: 12, tubeSeg: 6 }));
  for (const rz of [0.0, 0.112]) g.add(ring(0.0246, 0.0034, GOLD, { y: -0.02, z: rz, seg: 18 }));
  g.add(lathe([[0.022, 0.116], [0.026, 0.126], [0.016, 0.142], [0.006, 0.17], [0, 0.182]], GOLD, { y: -0.02, seg: 12 }));
  const pommelGem = new THREE.Mesh(new THREE.SphereGeometry(0.0078, 12, 10), REAPER_FIRE);
  pommelGem.position.set(-0.0165, -0.02, 0.134);
  g.add(pommelGem);

  // 날 — reap은 소켓을 축으로 접혔다 펴지고, 그 안의 tilt가 자루에 붙는 각도다. 안쪽 부품은 평면 좌표 그대로 놓는다.
  const reap = new THREE.Group();
  reap.position.set(-0.05, 0.05, -0.5);
  const tilt = new THREE.Group();
  tilt.rotation.z = -0.3;
  reap.add(tilt);
  const vec = ([x, y]) => new THREE.Vector3(x, y, 0);
  const back = quadPath(SCYTHE_BACK.map(vec));
  const front = quadPath(SCYTHE_FRONT.map(vec));
  const blade = groundBlade(back, front, { thick: 0.016, grind: 0.9, segments: 72, axis: new THREE.Vector3(0, 0, 1) });
  for (const geo of [blade.body, blade.bevel]) {
    const pos = geo.getAttribute("position");
    const uv = new Float32Array(pos.count * 2);
    for (let i = 0; i < pos.count; i++) uv.set(scytheUv(pos.getX(i), pos.getY(i)), i * 2);
    geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  }
  const bladeMat = new THREE.MeshStandardMaterial({
    map: tex.blade, emissiveMap: tex.glow, emissive: 0xffffff, emissiveIntensity: 1,
    roughness: 0.3, metalness: 0.5, side: THREE.DoubleSide,
  });
  tilt.add(new THREE.Mesh(blade.body, bladeMat));
  tilt.add(new THREE.Mesh(blade.bevel, new THREE.MeshBasicMaterial({ map: tex.glow, side: THREE.DoubleSide }))); // 날선 — 흰 심지에서 붉게 번진다
  // 광택 — 날 위로 겹친 빛의 띠. 텍스처를 밀어 뿌리에서 끝으로 훑고 지나간다.
  tex.sheen.wrapS = THREE.ClampToEdgeWrapping;
  const sheenMat = new THREE.MeshBasicMaterial({
    map: tex.sheen, color: 0xffb8a0, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
  });
  const sheen = new THREE.Mesh(blade.body, sheenMat);
  sheen.userData.reloadProp = true;
  tilt.add(sheen);

  // 등의 금 — 뿌리에서 끝으로 가늘어지고 끝은 달아오른다. 등을 따라 가시가 돋았다.
  const goldRoot = new THREE.Color(0xe6b552);
  const goldEnd = new THREE.Color(0xff3a30);
  tilt.add(new THREE.Mesh(
    taperedSweep(back, (t) => 0.0062 * (1 - t * 0.8), (t, c) => c.copy(goldRoot).lerp(goldEnd, t * t * t), 64, 7),
    REAPER_SWEEP,
  ));
  const thornRoot = new THREE.Color(0x17161a);
  const thornTip = new THREE.Color(0xff3a30);
  const _away = new THREE.Vector3();
  for (const [t, size] of [[0.2, 0.05], [0.32, 0.062], [0.44, 0.07], [0.56, 0.066], [0.68, 0.056], [0.8, 0.044]]) {
    const root = back.getPoint(t);
    const along = back.getTangent(t);
    _away.subVectors(root, front.getPoint(t)).normalize(); // 날 반대쪽으로 뻗는다
    const curve = new THREE.QuadraticBezierCurve3(
      root, root.clone().addScaledVector(_away, size * 0.6).addScaledVector(along, size * 0.1),
      root.clone().addScaledVector(_away, size).addScaledVector(along, size * 0.62),
    );
    tilt.add(new THREE.Mesh(
      taperedSweep(curve, (k) => 0.0092 * (1 - k) + 0.0006, (k, c) => c.copy(thornRoot).lerp(thornTip, k * k), 12, 6),
      REAPER_SWEEP,
    ));
  }
  // 뒤쪽 보조 날 — 소켓 뒤로 작은 초승달이 뻗는다.
  const hook = new THREE.Shape();
  hook.moveTo(0.02, 0.03);
  hook.quadraticCurveTo(-0.07, 0.06, -0.165, 0.15);
  hook.quadraticCurveTo(-0.115, 0.05, -0.03, -0.02);
  hook.closePath();
  const hookGeo = new THREE.ExtrudeGeometry(hook, {
    depth: 0.006, bevelEnabled: true, bevelThickness: 0.0035, bevelSize: 0.0035, bevelSegments: 1, curveSegments: 14,
  });
  hookGeo.translate(0, 0, -0.003);
  tilt.add(new THREE.Mesh(hookGeo, REAPER_IRON));
  const hookEdge = new THREE.QuadraticBezierCurve3(new THREE.Vector3(0.02, 0.033, 0), new THREE.Vector3(-0.07, 0.063, 0), new THREE.Vector3(-0.165, 0.152, 0));
  tilt.add(new THREE.Mesh(taperedSweep(hookEdge, (t) => 0.0052 * (1 - t) + 0.0012, (t, c) => c.copy(goldRoot).lerp(goldEnd, t), 20, 6), REAPER_SWEEP));
  g.add(reap);

  // 해골 — 소켓에 앉아 나를 본다. 뿔과 금관을 쓰고, 휘두르면 입을 벌린다.
  const skull = new THREE.Group();
  skull.position.set(0, 0.018, -0.5);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.05, 28, 20), REAPER_BONE);
  dome.scale.set(0.92, 1, 1.06);
  dome.position.y = 0.008;
  skull.add(dome);
  skull.add(roundedBox(0.08, 0.011, 0.018, 0.005, REAPER_BONE, 0, 0.014, 0.043)); // 눈두덩
  const eyes = [-1, 1].map((side) => {
    skull.add(roundedBox(0.026, 0.017, 0.03, 0.007, REAPER_BONE, side * 0.031, -0.021, 0.03)); // 광대
    const socket = new THREE.Mesh(new THREE.SphereGeometry(0.0145, 14, 12), VOID_CORE);
    socket.scale.z = 0.5;
    socket.position.set(side * 0.0195, -0.002, 0.0455);
    skull.add(socket);
    const ember = new THREE.Mesh(new THREE.SphereGeometry(0.0056, 12, 10), REAPER_HOT);
    ember.position.set(side * 0.0195, -0.002, 0.05);
    skull.add(ember);
    const glow = fxSprite(skull, 0xff3a30);
    glow.position.copy(ember.position);
    return glow;
  });
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.0075, 0.015, 3), VOID_CORE);
  nose.position.set(0, -0.016, 0.0485);
  skull.add(nose);
  for (let i = 0; i < 7; i++) skull.add(box(0.0062, 0.012, 0.005, REAPER_BONE, -0.0186 + i * 0.0062, -0.036, 0.0405)); // 윗니
  const jaw = new THREE.Group();
  jaw.position.set(0, -0.034, -0.002);
  jaw.add(roundedBox(0.058, 0.018, 0.05, 0.008, REAPER_BONE, 0, -0.018, 0.018));
  for (let i = 0; i < 6; i++) jaw.add(box(0.006, 0.01, 0.005, REAPER_BONE, -0.015 + i * 0.006, -0.008, 0.041)); // 아랫니
  skull.add(jaw);
  // 금관 — 머리띠와 뾰족한 살, 이마의 핏빛 보석.
  const crown = ring(0.0442, 0.0034, GOLD, { y: 0.034, z: 0.002, axis: "y", seg: 28 });
  crown.scale.z = 1.06;
  skull.add(crown);
  for (let i = 0; i < 7; i++) {
    const a = ((i - 3) / 7) * Math.PI * 1.15 + Math.PI / 2;
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.0058, i % 2 ? 0.02 : 0.03, 4), GOLD);
    spike.position.set(Math.cos(a) * 0.0442, 0.044 + (i % 2 ? 0 : 0.004), Math.sin(a) * 0.047);
    skull.add(spike);
  }
  const brow = new THREE.Mesh(new THREE.OctahedronGeometry(0.0076), REAPER_FIRE);
  brow.position.set(0, 0.034, 0.05);
  skull.add(brow);
  // 뿔 — 검은 뿌리에서 끝으로 달아오른다.
  const hornRoot = new THREE.Color(0x121014);
  const hornTip = new THREE.Color(0xff3a30);
  for (const side of [-1, 1]) {
    const horn = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.03, 0.034, -0.006), new THREE.Vector3(side * 0.066, 0.064, -0.012),
      new THREE.Vector3(side * 0.086, 0.116, -0.004), new THREE.Vector3(side * 0.068, 0.17, 0.018),
      new THREE.Vector3(side * 0.04, 0.2, 0.034),
    ]);
    skull.add(new THREE.Mesh(
      taperedSweep(horn, (t) => 0.0122 * (1 - t) + 0.0007, (t, c) => c.copy(hornRoot).lerp(hornTip, t * t * t), 26, 9),
      REAPER_SWEEP,
    ));
    for (const t of [0.14, 0.27, 0.4]) { // 뿔의 마디
      const p = horn.getPoint(t);
      const band = ring(0.0122 * (1 - t) + 0.0014, 0.0016, GOLD, { x: p.x, y: p.y, z: p.z, axis: "y", seg: 14, tubeSeg: 6 });
      skull.add(band);
    }
  }
  g.add(skull);

  // 해골 뒤의 룬 고리 — 둘이 서로 반대로 돈다.
  const runeMat = new THREE.MeshBasicMaterial({
    map: tex.runes, color: 0xff3a30, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
  });
  const halo = new THREE.Mesh(new THREE.RingGeometry(0.066, 0.15, 72), runeMat);
  halo.position.set(0, 0.018, -0.552);
  g.add(halo);
  const haloInner = new THREE.Mesh(new THREE.RingGeometry(0.04, 0.09, 56), runeMat);
  haloInner.position.set(0, 0.018, -0.558);
  g.add(haloInner);

  // 등불 — 소켓에서 늘어진 쇠사슬 끝. 금 테에 불이 갇혀 있다.
  const chain = new THREE.Group();
  chain.position.set(0.034, -0.02, -0.455);
  for (let i = 0; i < 4; i++) {
    const link = ring(0.0072, 0.0017, GOLD_DARK, { y: -0.01 - i * 0.0125, seg: 10, tubeSeg: 6 });
    link.rotation.y = i % 2 ? Math.PI / 2 : 0;
    chain.add(link);
  }
  chain.add(cyl(0.0035, 0.016, 0.012, GOLD, { y: -0.062, axis: "y", seg: 8 }));
  chain.add(cyl(0.017, 0.0035, 0.012, GOLD, { y: -0.106, axis: "y", seg: 8 }));
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    chain.add(box(0.0024, 0.036, 0.0024, REAPER_IRON, Math.cos(a) * 0.014, -0.084, Math.sin(a) * 0.014));
  }
  const flame = new THREE.Mesh(new THREE.SphereGeometry(0.0098, 12, 10), REAPER_HOT);
  flame.position.y = -0.084;
  flame.scale.y = 1.3;
  chain.add(flame);
  const lanternGlow = fxSprite(chain, 0xff3a30);
  lanternGlow.position.y = -0.084;
  g.add(chain);

  // 찢어진 천 — 소켓 밑에서 늘어져 나부낀다. 꼭짓점을 매 프레임 흔든다.
  const clothMat = new THREE.MeshStandardMaterial({ map: tex.tatter, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.85, metalness: 0 });
  const ribbons = [[-0.036, 0.056, 0.2, 0.3, 0.4], [-0.012, 0.06, 0.25, 1.7, 0], [0.012, 0.046, 0.17, 3.1, -0.4]].map(([x, w, len, seed, turn]) => {
    const geo = new THREE.PlaneGeometry(w, len, 2, 14);
    geo.translate(0, -len / 2, 0);
    const mesh = new THREE.Mesh(geo, clothMat);
    mesh.position.set(x, -0.034, -0.452);
    mesh.rotation.y = turn;
    mesh.frustumCulled = false;
    g.add(mesh);
    return { mesh, rest: geo.getAttribute("position").array.slice(), len, seed };
  });

  // 휘두를 때의 호 — 앞머리가 흰 불꽃이고 꼬리가 사라지는 그림 한 장을 돌린다. 날의 잔상 둘이 뒤따른다.
  const slashMat = new THREE.MeshBasicMaterial({
    map: tex.slash, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
  });
  const sweep = new THREE.Mesh(new THREE.PlaneGeometry(1.02, 1.02), slashMat);
  sweep.position.set(-0.05, 0.05, -0.53);
  sweep.visible = false;
  sweep.userData.reloadProp = true;
  g.add(sweep);
  const ghostMat = new THREE.MeshBasicMaterial({
    color: 0xff3a30, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
  });
  const ghosts = [0.26, 0.52].map((lag) => {
    const mesh = new THREE.Mesh(blade.body, ghostMat);
    mesh.position.copy(reap.position);
    mesh.visible = false;
    mesh.userData.reloadProp = true;
    g.add(mesh);
    return { mesh, lag };
  });

  g.add(makeHand(0, -0.07, 0.1, 0.08));

  // 날을 따라 타오르는 불과 흰 불티.
  const edgeFlame = (out, t, seed) => {
    const along = (seed * 0.37) % 1;
    out.copy(front.getPoint(along)).lerp(back.getPoint(along), 0.12 + (seed * 0.61) % 0.3);
    out.x += Math.sin(seed + t * 5) * 0.012;
    out.y += t * 0.11;
    out.z += Math.cos(seed * 2) * 0.01;
  };
  const flames = voidWisps(tilt, 18, edgeFlame, 0xff3a24);
  const sparks = voidWisps(tilt, 6, edgeFlame, 0xffd2a8);
  // 날에서 피어오르는 어두운 연기 — 밝은 하늘을 배경으로도 불이 묻히지 않게 깔아 준다.
  fxGlowTex ??= softPuffTexture();
  const fumes = Array.from({ length: 6 }, (_, i) => {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: fxGlowTex, color: 0x140406, transparent: true, opacity: 0, depthWrite: false }));
    sprite.userData.reloadProp = true;
    sprite.renderOrder = -1;
    tilt.add(sprite);
    return { sprite, t: i / 6, seed: i * 3.1 + 0.4 };
  });
  // 튀는 잉걸불 — 휘두를 때와 꺼낼 때 터져 나간다.
  const embers = Array.from({ length: 22 }, (_, i) => ({
    sprite: fxSprite(g, i % 3 ? 0xff3a24 : 0xffc9a0), vel: new THREE.Vector3(), t: 1, life: 0.5,
  }));
  let nextEmber = 0;
  const _spawn = new THREE.Vector3();
  function burst(count, speed, spread) {
    for (let i = 0; i < count; i++) {
      const e = embers[nextEmber];
      nextEmber = (nextEmber + 1) % embers.length;
      _spawn.copy(front.getPoint(Math.random())).applyAxisAngle(_zAxis, tilt.rotation.z + reap.rotation.z).add(reap.position);
      e.sprite.position.copy(_spawn);
      e.vel.set(0.2 + (Math.random() - 0.3) * spread, (Math.random() - 0.3) * spread, (Math.random() - 0.5) * spread * 0.6).multiplyScalar(speed);
      e.t = 0;
      e.life = 0.3 + Math.random() * 0.35;
    }
  }
  const _zAxis = new THREE.Vector3(0, 0, 1);

  const motes = Array.from({ length: 16 }, (_, i) => fxSprite(g, i % 4 ? 0xff3a24 : 0xffffff));
  const wave = fxRing(g, 0xffc8a8, 0.955);
  const waveThin = fxRing(g, 0xff3a30, 0.975);
  const flare = fxSprite(g, 0xff6a50);
  const CENTER = new THREE.Vector3(0, 0.018, -0.5);

  const DRAW = 0.7;
  let time = 0;
  let swing = 1;
  let sway = 0;
  let awaken = 1; // 꺼낸 뒤 흐른 비율(1이면 쉬는 중)
  let rung = true; // 꺼낼 때의 충격을 터뜨렸나
  let sheenT = 0.4;
  function onRelease() {
    swing = 0;
    sway = 0.7;
    sheenT = 0;
    burst(9, 1.5, 1.1);
  }
  function onDraw() {
    awaken = 0;
    rung = false;
  }
  function endDraw() {
    awaken = 1;
    for (const fx of [...motes, wave, waveThin, flare]) fx.visible = false;
    reap.rotation.z = 0;
    reap.scale.setScalar(1);
    halo.scale.setScalar(1);
    haloInner.scale.setScalar(1);
    for (const r of ribbons) r.mesh.scale.y = 1;
  }
  function reset() {
    endDraw();
    swing = 1;
    sway = 0;
    sweep.visible = false;
    jaw.rotation.x = 0;
    for (const ghost of ghosts) ghost.mesh.visible = false;
    for (const e of embers) {
      e.t = 1;
      e.sprite.visible = false;
    }
  }
  function animate(dt) {
    time += dt;
    flames(dt);
    sparks(dt);
    swing = Math.min(1, swing + dt / 0.32);
    sway = Math.max(0, sway - dt * 1.1);
    const lash = 1 - swing;

    // 호 — 앞머리가 날을 따라 돈다. 끝날 때 꼬리부터 사라진다.
    sweep.visible = swing < 1;
    slashMat.opacity = Math.min(1, lash * 1.8);
    sweep.rotation.z = 0.7 - swing * 1.9;
    ghostMat.opacity = lash * 0.22;
    for (const ghost of ghosts) {
      ghost.mesh.visible = swing < 1;
      ghost.mesh.rotation.z = -0.3 + ghost.lag * lash * 1.5;
    }
    jaw.rotation.x = Math.sin(Math.min(1, swing * 1.4) * Math.PI) * 0.62; // 휘두르는 동안 입을 쫙 벌린다
    chain.rotation.z = Math.sin(time * 1.6) * 0.07 + Math.sin(time * 9) * sway;
    chain.rotation.x = Math.sin(time * 1.1) * 0.05;
    halo.rotation.z = time * 0.42;
    haloInner.rotation.z = -time * 0.7;
    runeMat.opacity = 0.62 + Math.sin(time * 2.2) * 0.14 + lash * 0.3;

    // 천 — 위는 소켓에 묶여 있고 끝으로 갈수록 크게 나부낀다. 휘두르면 뒤로 크게 끌린다.
    for (const r of ribbons) {
      const pos = r.mesh.geometry.getAttribute("position");
      for (let i = 0; i < pos.count; i++) {
        const q = -r.rest[i * 3 + 1] / r.len;
        const curl = q * q;
        pos.setX(i, r.rest[i * 3] + Math.sin(time * 3.1 + q * 5 + r.seed) * 0.03 * curl + lash * curl * 0.16);
        pos.setZ(i, Math.cos(time * 2.3 + q * 4 + r.seed + r.rest[i * 3] * 30) * 0.034 * curl + curl * 0.05 + lash * curl * 0.1);
      }
      pos.needsUpdate = true;
    }

    // 날 — 안에서 맥박치듯 달아오르고, 광택이 몇 초에 한 번(휘두르면 바로) 뿌리에서 끝으로 훑고 지나간다.
    bladeMat.emissiveIntensity = 0.92 + Math.sin(time * 2.4) * 0.22 + lash * 0.6;
    REAPER_BONE.emissiveIntensity = 0.3 + Math.sin(time * 2.4) * 0.08 + lash * 0.5;
    sheenT += dt / (swing < 1 ? 0.3 : 0.9);
    if (sheenT > 4) sheenT = 0;
    sheen.visible = sheenT < 1;
    tex.sheen.offset.x = 0.62 - sheenT * 1.3;

    for (const f of fumes) {
      f.t = (f.t + dt * 0.4) % 1;
      const along = (f.seed * 0.37) % 1;
      f.sprite.position.copy(front.getPoint(along)).lerp(back.getPoint(along), 0.5);
      f.sprite.position.y += f.t * 0.14;
      f.sprite.scale.setScalar(0.05 + f.t * 0.1);
      f.sprite.material.opacity = Math.sin(f.t * Math.PI) * 0.34;
    }
    for (const e of embers) {
      if (e.t >= 1) continue;
      e.t = Math.min(1, e.t + dt / e.life);
      e.sprite.visible = e.t < 1;
      e.sprite.position.addScaledVector(e.vel, dt);
      e.vel.y -= dt * 0.9;
      e.sprite.scale.setScalar(0.022 * (1 - e.t) + 0.004);
      e.sprite.material.opacity = 1 - e.t * e.t;
    }

    let burn = 0; // 눈의 불이 치솟은 정도
    if (awaken < 1) {
      awaken = Math.min(1, awaken + dt / DRAW);
      const a = awaken;
      burn = fxRamp(a, 0, 0.2) * (1 - fxRamp(a, 0.6, 1));
      // 날 — 해골 뒤에 접혀 있다가 불길과 함께 휙 펼쳐진다. 룬 고리가 뒤늦게 튀어나오고 천이 풀려 내린다.
      const unfold = fxBack(fxRamp(a, 0.14, 0.6));
      reap.rotation.z = (1 - unfold) * 2.7;
      reap.scale.setScalar(Math.max(0.02, unfold));
      const ringOut = Math.max(0.02, fxBack(fxRamp(a, 0.3, 0.72)));
      halo.scale.setScalar(ringOut);
      haloInner.scale.setScalar(ringOut);
      const fall = Math.max(0.02, smoothRamp(a, 0.1, 0.62));
      for (const r of ribbons) r.mesh.scale.y = fall;
      sweep.visible = a > 0.16 && a < 0.62; // 펼쳐지는 궤적에도 호가 남는다
      if (sweep.visible) {
        sweep.rotation.z = reap.rotation.z - 0.7;
        slashMat.opacity = Math.sin(fxRamp(a, 0.16, 0.62) * Math.PI) * 0.9;
      }
      const gathering = a > 0.04 && a < 0.6;
      motes.forEach((mote, i) => {
        mote.visible = gathering;
        if (!gathering) return;
        const k = (a * 2.4 + i / motes.length) % 1;
        const r = 0.3 * (1 - k) ** 1.3 + 0.03;
        const turn = i * 2.4 + k * 6.5;
        mote.position.set(CENTER.x + Math.cos(turn) * r, CENTER.y + Math.sin(turn) * r, CENTER.z + ((i % 5) - 2) * 0.04 * (1 - k));
        mote.scale.setScalar(0.012 + k * 0.02);
        mote.material.opacity = Math.min(1, k * 3);
      });
      // 날이 다 펼쳐지는 순간의 충격 — 종소리와 같은 때다.
      if (a >= 0.6 && !rung) {
        rung = true;
        sheenT = 0;
        burst(16, 1.9, 1.6);
      }
      const blast = fxRamp(a, 0.6, 0.96);
      wave.visible = waveThin.visible = flare.visible = blast > 0 && blast < 1;
      if (wave.visible) {
        wave.position.copy(CENTER);
        waveThin.position.copy(CENTER);
        wave.scale.setScalar(0.06 + (1 - (1 - blast) ** 2) * 0.34);
        waveThin.scale.setScalar(0.05 + (1 - (1 - blast) ** 3) * 0.5);
        wave.material.opacity = (1 - blast) * 0.9;
        waveThin.material.opacity = (1 - blast) * 0.7;
        flare.position.copy(CENTER);
        flare.scale.setScalar(0.08 + Math.sin(blast * Math.PI) * 0.3);
        flare.material.opacity = (1 - blast) * 0.8;
      }
      if (a >= 1) endDraw();
    }
    const flick = 0.85 + Math.sin(time * 13) * 0.1 + Math.sin(time * 29) * 0.05;
    for (const glow of eyes) {
      glow.visible = true;
      glow.scale.setScalar(0.03 * flick * (1 + burn * 3 + lash * 0.8));
    }
    lanternGlow.visible = true;
    lanternGlow.scale.setScalar(0.06 * flick);
  }
  return { group: g, muzzleZ: null, onRelease, animate, reset, onDraw };
}

// 낫의 "픽셀 낫" 스킨 — 자루와 날이 모두 칸으로 쌓인 도트 그림이다. 날은 화면과 나란한 격자로 찍혀 있고(skinArt.js의
// pixelScytheBlade), 휘두르면 네모 칸들이 호를 따라 한 칸씩 켜졌다 꺼진다. 쥐는 자리는 낫과 같다.
function makePixelScythe() {
  const g = new THREE.Group();
  const size = 0.0135;
  g.add(pixelBlock(PIXEL_SCYTHE_SHAFT, { size, round: true, top: -0.02 + 1.5 * size, rear: 0.13 }));
  const blade = pixelBlock(pixelScytheBlade(size), { size, width: 0.016 });
  blade.rotation.y = -Math.PI / 2;
  blade.position.set(-0.05, 0.05, -0.5);
  g.add(blade);
  g.add(makeHand(0, -0.07, 0.1, 0.08));

  // 호 — 낫 끝이 지나가는 자리에 칸이 하나씩 켜진다.
  const trail = Array.from({ length: 12 }, (_, i) => {
    const a = 1.5 - (i / 11) * 2.7;
    const dot = box(0.03, 0.03, 0.03, new THREE.MeshBasicMaterial({ color: [PIXEL_COLORS.C, PIXEL_COLORS.L, PIXEL_COLORS.A][i % 3] }), -0.05 + Math.cos(a) * 0.5, 0.05 + Math.sin(a) * 0.5, -0.52);
    dot.visible = false;
    dot.userData.reloadProp = true;
    g.add(dot);
    return dot;
  });
  // 날선에서 깜빡이는 칸 — 도트답게 부드럽게 움직이지 않고 자리를 건너뛴다.
  const sparks = [PIXEL_COLORS.C, PIXEL_COLORS.Y, PIXEL_COLORS.A].map((color) => {
    const dot = box(size, size, size * 1.6, new THREE.MeshBasicMaterial({ color }));
    dot.userData.reloadProp = true;
    g.add(dot);
    return dot;
  });
  const glints = [[0.31, -0.06], [0.42, -0.2], [0.44, -0.34], [0.36, 0.05], [0.2, 0.13]];
  let swing = 1;
  let time = 0;
  function onRelease() { swing = 0; }
  function reset() {
    swing = 1;
    for (const dot of trail) dot.visible = false;
  }
  function animate(dt) {
    time += dt;
    swing = Math.min(1, swing + dt / 0.3);
    const head = Math.floor(swing * 16);
    trail.forEach((dot, i) => { dot.visible = swing < 1 && i <= head && i > head - 6; });
    sparks.forEach((dot, i) => {
      const [x, y] = glints[(Math.floor(time * 4) + i * 2) % glints.length];
      dot.position.set(-0.05 + x, 0.05 + y, -0.5);
      dot.visible = Math.floor(time * 6 + i) % 3 !== 0;
    });
  }
  return { group: g, muzzleZ: null, onRelease, animate, reset };
}

// 낫의 "사이버 낫" 스킨 — 탄소 자루 끝의 금속 틀에서 빛으로 된 날이 뻗는다. 주사선이 날을 훑고, 가끔 글리치가 튀며,
// 휘두르면 네온 호와 데이터 조각이 흩어진다. 판정·대쉬는 낫과 같다.
function makeCyberScythe() {
  const tex = cyberTextures();
  const g = new THREE.Group();
  g.add(cyl(0.0175, 0.0155, 0.6, CYBER_SHELL, { y: -0.02, z: -0.22, seg: 8 }));
  g.add(box(0.0036, 0.0036, 0.5, CYBER_CYAN, -0.0178, -0.02, -0.24));
  g.add(box(0.0036, 0.0036, 0.5, CYBER_PINK, 0.0178, -0.02, -0.24));
  for (const rz of [-0.42, -0.32, -0.22, -0.12]) {
    g.add(cyl(0.0225, 0.0225, 0.03, CYBER_PLATE, { y: -0.02, z: rz, seg: 8 }));
    g.add(ring(0.0232, 0.0018, CYBER_CYAN, { y: -0.02, z: rz + 0.016, seg: 8, tubeSeg: 5 }));
  }
  g.add(cyl(0.0235, 0.0235, 0.1, CYBER_PLATE, { y: -0.02, z: 0.06, seg: 8 })); // 쥐는 자리
  for (let i = 0; i < 4; i++) g.add(ring(0.0242, 0.0016, CYBER_PINK, { y: -0.02, z: 0.024 + i * 0.024, seg: 8, tubeSeg: 5 }));
  g.add(cyl(0.02, 0.026, 0.026, CYBER_SHELL, { y: -0.02, z: 0.124, seg: 6 }));
  g.add(cyl(0.012, 0.012, 0.004, CYBER_CYAN, { y: -0.02, z: 0.139, seg: 12 }));

  // 머리 — 날을 쏘는 투사기. 나를 보는 면에 상태등이 있다.
  g.add(roundedBox(0.074, 0.074, 0.084, 0.012, CYBER_SHELL, 0, 0.012, -0.5));
  g.add(roundedBox(0.06, 0.03, 0.09, 0.008, CYBER_PLATE, 0, 0.036, -0.5));
  g.add(ring(0.018, 0.0028, CYBER_CYAN, { y: 0.008, z: -0.457, seg: 18, tubeSeg: 6 }));
  const core = cyl(0.009, 0.009, 0.004, CYBER_PINK, { y: 0.008, z: -0.457, seg: 12 });
  g.add(core);

  const reap = new THREE.Group();
  reap.position.set(-0.05, 0.05, -0.5);
  reap.rotation.z = -0.3;
  const vec = ([x, y]) => new THREE.Vector3(x, y, 0);
  const back = quadPath(SCYTHE_BACK.map(vec));
  const front = quadPath(SCYTHE_FRONT.map(vec));
  const blade = groundBlade(back, front, { thick: 0.006, grind: 0.92, segments: 72, axis: new THREE.Vector3(0, 0, 1) });
  for (const geo of [blade.body, blade.bevel]) {
    const pos = geo.getAttribute("position");
    const uv = new Float32Array(pos.count * 2);
    for (let i = 0; i < pos.count; i++) uv.set(scytheUv(pos.getX(i), pos.getY(i)), i * 2);
    geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  }
  // 어두운 밑판 — 가산 빛은 밝은 하늘에서 묻히므로 뒤를 살짝 눌러 둔다.
  const backing = new THREE.Mesh(blade.body, new THREE.MeshBasicMaterial({ color: 0x050a18, transparent: true, opacity: 0.84, side: THREE.DoubleSide, depthWrite: false }));
  reap.add(backing);
  const lightMat = new THREE.MeshBasicMaterial({ map: tex.blade, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
  const light = new THREE.Mesh(blade.body, lightMat);
  light.renderOrder = 1;
  reap.add(light);
  const edge = new THREE.Mesh(blade.bevel, new THREE.MeshBasicMaterial({ color: 0xc8feff, side: THREE.DoubleSide }));
  reap.add(edge);
  tex.scan.repeat.set(1, 1.6);
  const scan = new THREE.Mesh(blade.body, new THREE.MeshBasicMaterial({
    map: tex.scan, color: 0xffffff, opacity: 0.5, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
  }));
  scan.renderOrder = 2;
  scan.userData.reloadProp = true;
  reap.add(scan);
  // 금속 틀 — 등을 따라 뻗고 끝으로 갈수록 빛에 녹아든다. 살이 날 안쪽으로 찌른다.
  const plate = new THREE.Color(0x2a3042);
  const cyan = new THREE.Color(0x2ff3ff);
  reap.add(new THREE.Mesh(taperedSweep(back, (t) => 0.0085 * (1 - t * 0.82), (t, c) => c.copy(plate).lerp(cyan, t * t), 60, 6), CYBER_FRAME));
  for (const t of [0.14, 0.3, 0.46, 0.62, 0.78]) {
    const a = back.getPoint(t);
    const b = a.clone().lerp(front.getPoint(t), 0.2 - t * 0.1);
    const rib = new THREE.LineCurve3(a, b);
    reap.add(new THREE.Mesh(taperedSweep(rib, (k) => 0.0048 * (1 - k * 0.8), (k, c) => c.copy(plate).lerp(cyan, k), 4, 5), CYBER_FRAME));
    const node = new THREE.Mesh(new THREE.OctahedronGeometry(0.0062), CYBER_PINK);
    node.position.copy(a);
    reap.add(node);
  }
  g.add(reap);

  g.add(makeHand(0, -0.07, 0.1, 0.08));

  const slashMat = new THREE.MeshBasicMaterial({
    map: tex.slash, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
  });
  const sweep = new THREE.Mesh(new THREE.PlaneGeometry(1.02, 1.02), slashMat);
  sweep.position.set(-0.05, 0.05, -0.53);
  sweep.visible = false;
  sweep.userData.reloadProp = true;
  g.add(sweep);
  // 글리치 — 날 둘레에 잠깐 튀는 어긋난 조각.
  const glitches = Array.from({ length: 6 }, (_, i) => {
    const bit = box(0.06, 0.007, 0.002, i % 2 ? CYBER_PINK : CYBER_CYAN);
    bit.visible = false;
    bit.userData.reloadProp = true;
    reap.add(bit);
    return bit;
  });
  // 흩어지는 데이터 조각 — 네모난 칸.
  const bits = Array.from({ length: 14 }, (_, i) => {
    const mesh = box(0.011, 0.011, 0.004, i % 3 ? CYBER_CYAN : CYBER_PINK);
    mesh.visible = false;
    mesh.userData.reloadProp = true;
    g.add(mesh);
    return { mesh, vel: new THREE.Vector3(), t: 1 };
  });
  const rising = voidWisps(reap, 8, (out, t, seed) => {
    const along = (seed * 0.37) % 1;
    out.copy(front.getPoint(along)).lerp(back.getPoint(along), 0.3);
    out.y += t * 0.09;
  }, 0x2ff3ff);

  let time = 0;
  let swing = 1;
  let nextGlitch = 1.2;
  let glitchT = 0;
  const _at = new THREE.Vector3();
  const _z = new THREE.Vector3(0, 0, 1);
  function strike(amount) {
    glitchT = 0.09;
    glitches.forEach((bit, i) => {
      bit.visible = i < amount;
      if (!bit.visible) return;
      bit.position.copy(front.getPoint(Math.random())).lerp(back.getPoint(Math.random()), Math.random() * 0.5);
      bit.scale.x = 0.5 + Math.random() * 1.2;
    });
  }
  function onRelease() {
    swing = 0;
    strike(6);
    for (const b of bits) {
      b.t = 0;
      _at.copy(front.getPoint(Math.random())).applyAxisAngle(_z, -0.3).add(reap.position);
      b.mesh.position.copy(_at);
      b.vel.set(Math.random() - 0.1, Math.random() - 0.4, (Math.random() - 0.5) * 0.5).multiplyScalar(0.7 + Math.random());
    }
  }
  function reset() {
    swing = 1;
    sweep.visible = false;
    glitchT = 0;
    for (const bit of glitches) bit.visible = false;
    for (const b of bits) {
      b.t = 1;
      b.mesh.visible = false;
    }
    light.position.x = 0;
  }
  function animate(dt) {
    time += dt;
    rising(dt);
    swing = Math.min(1, swing + dt / 0.3);
    sweep.visible = swing < 1;
    slashMat.opacity = Math.min(1, (1 - swing) * 1.8);
    sweep.rotation.z = 0.7 - swing * 1.9;
    tex.scan.offset.y = -time * 0.55;
    lightMat.opacity = 0.86 + Math.sin(time * 37) * 0.05 + Math.sin(time * 3.1) * 0.07; // 빛이 살짝 떨린다
    core.material = Math.floor(time * 2) % 2 ? CYBER_PINK : CYBER_CYAN;
    nextGlitch -= dt;
    if (nextGlitch <= 0) {
      nextGlitch = 0.8 + Math.random() * 2;
      strike(3);
    }
    if (glitchT > 0) {
      glitchT -= dt;
      light.position.x = glitchT > 0 ? (Math.random() - 0.5) * 0.012 : 0;
      if (glitchT <= 0) for (const bit of glitches) bit.visible = false;
    }
    for (const b of bits) {
      if (b.t >= 1) continue;
      b.t = Math.min(1, b.t + dt / 0.4);
      b.mesh.visible = b.t < 1 && Math.floor(b.t * 16) % 3 !== 2;
      b.mesh.position.addScaledVector(b.vel, dt);
    }
  }
  return { group: g, muzzleZ: null, onRelease, animate, reset };
}

function makeScythe() {
  const g = new THREE.Group();
  const shaftMat = new THREE.MeshStandardMaterial({ color: 0x1c1c1c, roughness: 0.7 });
  const bladeMat = new THREE.MeshStandardMaterial({ color: 0xc4c9cf, roughness: 0.18, metalness: 0.88 });
  const wrapMat = new THREE.MeshStandardMaterial({ color: 0x3a2b1c, roughness: 0.95 });

  // 긴 자루 — 손 쪽(카메라 가까이)에서 앞으로 곧게 뻗는다.
  g.add(cyl(0.02, 0.017, 0.6, shaftMat, { y: -0.02, z: -0.22, seg: 16 }));
  g.add(cyl(0.023, 0.023, 0.09, wrapMat, { y: -0.02, z: 0.06, seg: 16 })); // 손이 쥐는 가죽 감개
  for (let i = 0; i < 5; i++) {
    const w = ring(0.024, 0.005, DARK, { y: -0.02, z: 0.02 + i * 0.02, seg: 14 });
    w.rotation.y = 0.25;
    g.add(w);
  }
  g.add(ring(0.023, 0.006, STEEL, { y: -0.02, z: -0.12, seg: 16 })); // 중간 금속 고리
  g.add(cyl(0.022, 0.022, 0.018, STEEL, { y: -0.02, z: 0.108, seg: 16 })); // 자루 끝 쇠
  g.add(cyl(0.026, 0.03, 0.06, STEEL, { y: 0.0, z: -0.49, seg: 16 })); // 날이 꽂히는 소켓

  // 낫날 — 자루 끝에서 크게 부풀며 휘어나가다 뾰족한 끝점(0.34, -0.42)에서 각을 이루고,
  // 얇은 두께로 안쪽 곡선을 따라 밑동까지 되돌아온다.
  const bladeShape = new THREE.Shape();
  bladeShape.moveTo(0, 0.02);
  bladeShape.quadraticCurveTo(0.2, 0.12, 0.42, -0.06); // 바깥쪽(날) 곡선
  bladeShape.quadraticCurveTo(0.5, -0.22, 0.34, -0.42); // 계속 휘어 뾰족한 끝점까지
  bladeShape.quadraticCurveTo(0.2, -0.3, 0.1, -0.14); // 안쪽(등) 곡선 — 얇은 두께로 되돌아온다
  bladeShape.quadraticCurveTo(0.04, -0.05, 0, -0.03);
  bladeShape.lineTo(0, 0.02); // 밑동에서 닫는다
  const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, { depth: 0.012, bevelEnabled: false });
  bladeGeo.translate(0, 0, -0.006); // 두께 방향으로 중앙 정렬
  const blade = new THREE.Mesh(bladeGeo, bladeMat);
  blade.rotation.z = -0.3; // 자루 축에 비스듬히 붙는 각도
  blade.position.set(-0.05, 0.05, -0.5); // 자루 끝
  g.add(blade);

  g.add(makeHand(0, -0.07, 0.1, 0.08)); // 자루를 쥔 손
  return { group: g, muzzleZ: null }; // 근접 무기라 총구 화염 없음
}

// 칼의 "카람빗" 스킨(0. 설계/7. 경제 시스템.md "스킨") — 곧은 칼날 대신 안쪽으로 굽은
// 갈고리 모양 날과 손잡이 끝 손가락 고리로 한눈에 카람빗임을 알아보게 한다. 스킨은 스탯에
// 영향을 주지 않는 순수 겉모습 교체라, 이 모델도 makeKnife처럼 muzzleZ 없이 근접무기로
// 취급된다 — models 맵에는 무기 id(knife)가 아니라 스킨 id(karambit)로 등록해서, 장착
// 중일 때만 setWeapon이 이 모델을 대신 골라 쓴다.
// 실제 카람빗을 찾아보고 그 형태에 맞춰 다시 만들었다(사용자 요청 — "카람빗 인터넷에
// 쳐봐, 그거보고 다시 구현좀"). 실물의 핵심은 세 가지다:
//   1. 호랑이 발톱(초승달) 모양으로 **안이 빈** 굽은 날 — 손잡이에서 앞으로 뻗다가
//      아래로 말려 들어가고, 촉이 사용자 쪽을 향한다.
//   2. 날이 **오목한 안쪽**에 있다(hawkbill) — 밀어서가 아니라 당겨서 베는 칼이다.
//   3. 손잡이 끝의 **손가락 고리** — 날과 같은 평면에 뚫려 있어, 칼을 옆에서 보면
//      고리 구멍이 동그랗게 보인다.
// 예전 모델은 "너무 갈고리 같다"는 피드백에 오목한 안쪽을 통째로 메워 뒀었는데, 그러면
// 카람빗이 아니라 금색 덩어리로 보여서(헤드리스 크롬으로 렌더해 확인) 실물대로 되돌렸다.
// 대신 날 자체를 두껍게(뿌리~배 폭 0.05 안팎) 잡아 얇은 철사 갈고리처럼 보이지는 않게 했다.
//
// 마감은 스킨답게 금도금이다(사용자 요청 — "스킨들도 더 세련되어 보이게") — 은빛 강철로
// 두면 기본 칼(makeKnife)과 멀리서 구분이 안 되는데, 금색이면 들고만 있어도 다른 칼로
// 읽히고 AK47 스킨의 금도금과도 한 벌로 보인다.
function makeKarambit() {
  const g = new THREE.Group();
  // 금도금 날 — 등과 평면은 결이 살아 있는 무광 금, 갈린 날은 거울처럼 밝다. 자루는 금 라이너를 사이에 둔
  // 검은 패널 두 장이고, 금 핀으로 조인다.
  const satin = new THREE.MeshStandardMaterial({ map: brushedGoldTexture(), roughness: 0.3, metalness: 0.58, side: THREE.DoubleSide });
  const mirror = new THREE.MeshStandardMaterial({ color: 0xfff1c8, roughness: 0.07, metalness: 0.5, side: THREE.DoubleSide });
  const scale = new THREE.MeshStandardMaterial({ color: 0x17181c, roughness: 0.46, metalness: 0.2 });

  // 손가락 고리를 축으로 도는 그룹 — 카람빗의 상징인 고리 돌리기. 손은 그 밖에 있어서 제자리다.
  const RING = new THREE.Vector3(0, -0.026, 0.128);
  const spin = new THREE.Group();
  spin.position.copy(RING);
  g.add(spin);
  const knife = new THREE.Group();
  knife.position.copy(RING).negate();
  spin.add(knife);

  // 날 — 앞으로 부풀었다가 아래로 말려 촉에서 끝난다. 평면 좌표(앞, 위)를 z = −0.03 − 앞으로 옮긴다.
  const at = (fwd, up) => new THREE.Vector3(0, up, -0.03 - fwd);
  const spine = quadPath([
    at(0, 0.045), at(0.115, 0.088), at(0.196, 0.046), at(0.268, -0.006), at(0.232, -0.09), at(0.206, -0.142), at(0.14, -0.152),
  ]);
  const edge = quadPath([at(0, 0.008), at(0.118, 0.028), at(0.152, -0.026), at(0.182, -0.082), at(0.14, -0.152)]);
  const blade = groundBlade(spine, edge, { thick: 0.0125, grind: 0.46 });
  knife.add(new THREE.Mesh(blade.body, satin), new THREE.Mesh(blade.bevel, mirror));

  // 날을 따라 파인 홈 — 등에서 조금 떨어져 나란히 달린다.
  for (const side of [-1, 1]) {
    const pts = [];
    for (let i = 0; i <= 28; i++) {
      const t = 0.06 + (i / 28) * 0.66;
      pts.push(spine.getPoint(t).lerp(edge.getPoint(t), 0.2).setX(side * 0.0058 * (1 - t * t * 0.6)));
    }
    const groove = new THREE.CatmullRomCurve3(pts);
    knife.add(new THREE.Mesh(new THREE.TubeGeometry(groove, 40, 0.0017, 6, false), GOLD_DARK));
  }
  // 등의 엄지 홈.
  for (let i = 0; i < 7; i++) {
    const p = spine.getPoint(0.03 + i * 0.019);
    const notch = box(0.0135, 0.0045, 0.0028, GOLD_DARK, 0, p.y + 0.0006, p.z);
    notch.rotation.x = -0.32;
    knife.add(notch);
  }

  // 자루 — 뿌리에서 고리 쪽으로 살짝 휘고 손가락 자리가 파였다. 옆모습을 그려 밀어낸다.
  const outline = new THREE.Shape();
  outline.moveTo(-0.034, 0.044);
  outline.quadraticCurveTo(0.05, 0.034, 0.112, 0.006);
  outline.lineTo(0.112, -0.03);
  outline.quadraticCurveTo(0.082, -0.05, 0.056, -0.034);
  outline.quadraticCurveTo(0.03, -0.018, 0, -0.026);
  outline.quadraticCurveTo(-0.022, -0.026, -0.034, 0.006);
  outline.closePath();
  const plate = (depth, bevelled) => {
    const geo = new THREE.ExtrudeGeometry(outline, {
      depth, curveSegments: 14, bevelEnabled: bevelled, bevelThickness: 0.003, bevelSize: 0.0025, bevelSegments: 3,
    });
    geo.translate(0, 0, -depth / 2);
    geo.rotateY(-Math.PI / 2);
    return geo;
  };
  knife.add(new THREE.Mesh(plate(0.013, false), GOLD)); // 금 라이너 — 패널 사이로 금줄이 보인다
  const panel = plate(0.0046, true);
  for (const side of [-1, 1]) {
    const mesh = new THREE.Mesh(panel, scale);
    mesh.position.x = side * 0.0102;
    knife.add(mesh);
    for (let i = 0; i < 3; i++) {
      knife.add(cyl(0.0048, 0.0048, 0.0028, GOLD, { x: side * 0.0162, y: 0.018 - i * 0.012, z: 0.0 + i * 0.04, axis: "x", seg: 14 }));
    }
  }
  knife.add(roundedBox(0.03, 0.05, 0.022, 0.007, GOLD, 0, 0.02, -0.024)); // 날과 자루 사이 금 이음쇠

  // 손가락 고리 — 굵은 금 고리 + 안쪽 어두운 홈 + 자루로 이어지는 목.
  knife.add(roundedBox(0.03, 0.03, 0.026, 0.008, GOLD, 0, -0.012, 0.104));
  knife.add(ring(0.034, 0.0078, GOLD, { axis: "x", y: RING.y, z: RING.z, seg: 40, tubeSeg: 14 }));
  knife.add(ring(0.0285, 0.0024, GOLD_DARK, { axis: "x", y: RING.y, z: RING.z, seg: 40 }));
  knife.add(ring(0.0398, 0.0015, scale, { axis: "x", y: RING.y, z: RING.z, seg: 40 }));

  g.add(makeHand(0, -0.04, 0.1, 0.18));
  // 곧게 들면 날의 옆면이 카메라를 등져 칼날이 선 하나로 보인다 — 살짝 돌려 굽은 날을 보여 준다.
  g.rotation.set(0.04, 0.72, 0.1);

  // 들 때 고리를 축으로 두 바퀴, 휘두를 때는 앞으로 짧게 베고 돌아온다. 뒤찌르기는 걸어 당긴 뒤(손 전체 — KNIFE_BACKSTAB.karambit)
  // 고리를 축으로 두 바퀴 휙 돌려 다시 쥔다.
  const DRAW = 0.62;
  const RING_SPIN = [[0, 0], [0.34, 0], [0.74, -Math.PI * 4, "flick"]];
  let draw = 1;
  let slash = 1;
  let flourish = 1; // 뒤찌르기 뒤 지난 시간(초)
  function reset() {
    draw = 0;
    slash = 1;
    flourish = 1;
  }
  function onRelease() {
    slash = 0;
  }
  function onHit(kind) {
    if (kind !== "back") return;
    flourish = 0;
    slash = 1; // 앞으로 베는 짧은 손목질 대신 당기기 · 고리 돌리기가 주인공이다
  }
  function animate(dt) {
    draw = Math.min(1, draw + dt / DRAW);
    slash = Math.min(1, slash + dt / 0.3);
    flourish = Math.min(1, flourish + dt);
    const eased = 1 - (1 - draw) ** 3;
    const ring = flourish < 1 ? balisongTrack(RING_SPIN, flourish) : 0;
    spin.rotation.x = -(1 - eased) * Math.PI * 4 + Math.sin(slash * Math.PI) * 0.75 + ring;
  }
  return { group: g, muzzleZ: null, onRelease, animate, reset, onHit, backstab: KNIFE_BACKSTAB.karambit };
}

// 금도금에 남은 가는 결 — 날 방향으로 줄이 흐른다. 판을 그대로 칠하면 금색 플라스틱처럼 보인다.
function brushedGoldTexture() {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#e6bd5a";
  ctx.fillRect(0, 0, size, size);
  let seed = 17;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 520; i++) {
    const y = rand() * size;
    ctx.strokeStyle = rand() < 0.5 ? `rgba(255,236,176,${0.04 + rand() * 0.14})` : `rgba(136,92,28,${0.04 + rand() * 0.14})`;
    ctx.lineWidth = 0.5 + rand();
    ctx.beginPath();
    ctx.moveTo(rand() * 40 - 20, y);
    ctx.lineTo(size + 20, y + rand() * 4 - 2);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

// 하얀 상자 + 빨간 십자 — 누가 봐도 구급상자로 보이게. 양손으로 들고 있는 모양이라
// 총처럼 발사할 게 없으니 muzzleZ는 null (총구 화염이 안 뜬다). 모서리를 둥글리고 걸쇠·
// 경첩·접이 손잡이·측면 띠를 더해 실제 구급상자처럼 다듬었다.
// 메디킷 — 세련되게(사용자 요청 — "메디킷을 좀 더 세련되게"). 예전엔 흰 상자에 빨간 십자
// 하나였다. 실물 응급 키트처럼:
//   - 아래 트레이 + **경첩으로 열리는 뚜껑**(뒤쪽 위가 축)
//   - 네 모서리 **고무 범퍼** — 험하게 굴리는 장비라는 인상
//   - 앞면 원형 배지(흰 원판 + 빨간 테) 위 십자, 크롬 걸쇠 두 개, 초록 **상태등**
//   - 뚜껑 위 손잡이(고무 그립)와 클립에 꽂힌 **자동 주사기**
//   - 안쪽 붕대 두루마리·약병 — 뚜껑이 열릴 때 보인다
// 쓰면(onRelease — 뷰모델의 공용 "발사" 훅) 뚜껑이 열리며 안에서 초록빛이 번지고 "+" 표시가
// 떠오른 뒤 닫힌다(animate). 손 위치는 예전 그대로다.
const MEDKIT_TRAY = new THREE.MeshStandardMaterial({ color: 0xdfe3e7, roughness: 0.55, metalness: 0.05 });
const MEDKIT_INNER = new THREE.MeshStandardMaterial({ color: 0x2b3a36, roughness: 0.9 });
const MEDKIT_LED = new THREE.MeshStandardMaterial({ color: 0x7dffb0, emissive: 0x2bff8a, emissiveIntensity: 1.2, roughness: 0.3 });
const MEDKIT_ORANGE = new THREE.MeshStandardMaterial({ color: 0xff8a2a, roughness: 0.45 });
const MEDKIT_BANDAGE = new THREE.MeshStandardMaterial({ color: 0xf2efe6, roughness: 0.95 });
const MEDKIT_BUMPER = new THREE.MeshStandardMaterial({ color: 0x3a4048, roughness: 0.85, metalness: 0.05 });
// 주사기 끝 파랑 — 소매(SLEEVE)와 같은 색을 쓰면 상점 썸네일이 손·소매로 보고 떼어 낸다
// (weaponPreview.js의 HAND_COLORS) — 그래서 따로 둔다.
const MEDKIT_BLUE = new THREE.MeshStandardMaterial({ color: 0x3b82f6, roughness: 0.4 });

// 메디킷의 겉모습 — 상자·뚜껑·안에 든 붕대·초록빛·상태등을 g에 붙이고 동작에 필요한 부품을 돌려준다.
function medkitShell(g) {
  const W = 0.3, H = 0.2, D = 0.16, Z = -0.06;

  // 아래 트레이 — 살짝 회색, 뚜껑보다 조금 좁게 들어가 이음매가 보인다.
  g.add(roundedBox(W - 0.006, H * 0.62, D - 0.004, 0.026, MEDKIT_TRAY, 0, -0.045, Z, "x"));
  g.add(box(W - 0.01, 0.008, D - 0.01, DARK, 0, 0.018, Z)); // 이음 고무 패킹

  // 안쪽(뚜껑이 열리면 보인다) — 어두운 바닥 + 붕대 두루마리 + 약병 + 초록빛.
  g.add(box(W - 0.03, 0.006, D - 0.03, MEDKIT_INNER, 0, 0.02, Z));
  // 붕대 두루마리 — 섬세한 치유 때 꺼내 쓰므로 따로 묶어 둔다(아래 startBandage).
  const boxRoll = new THREE.Group();
  boxRoll.add(cyl(0.028, 0.028, 0.07, MEDKIT_BANDAGE, { axis: "x", seg: 18 }));
  boxRoll.add(cyl(0.012, 0.012, 0.072, MEDKIT_TRAY, { axis: "x", seg: 10 }));
  const BOX_ROLL_POS = new THREE.Vector3(-0.06, 0.045, Z);
  boxRoll.position.copy(BOX_ROLL_POS);
  g.add(boxRoll);
  g.add(cyl(0.016, 0.016, 0.05, GLASS_SEE_THROUGH, { x: 0.05, y: 0.045, z: Z - 0.02, axis: "y", seg: 14 }));
  g.add(cyl(0.017, 0.017, 0.012, CROSS_RED, { x: 0.05, y: 0.074, z: Z - 0.02, axis: "y", seg: 14 }));
  const glowMat = new THREE.MeshBasicMaterial({
    color: 0x5dffa0, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(W * 0.9, D * 0.9), glowMat);
  glow.rotation.x = -Math.PI / 2;
  glow.position.set(0, 0.03, Z);
  g.add(glow);

  // 뚜껑 — 뒤쪽 위 모서리가 경첩 축이다. 그룹의 원점을 축에 두고 안의 부품을 앞으로 민다.
  const hingeY = 0.022, hingeZ = Z - D / 2;
  const lid = new THREE.Group();
  lid.position.set(0, hingeY, hingeZ);
  const L = (mesh) => { mesh.position.y -= hingeY; mesh.position.z -= hingeZ; lid.add(mesh); return mesh; };
  L(roundedBox(W, H * 0.4, D, 0.028, CASE_WHITE, 0, 0.058, Z, "x")); // 뚜껑 몸체
  // 앞면 원형 배지 — 흰 원판 + 빨간 테 + 십자(카메라 쪽 면에 살짝 돋는다).
  const badge = new THREE.Group();
  badge.add(cyl(0.07, 0.07, 0.006, CASE_WHITE, { seg: 32 }));
  badge.add(ring(0.066, 0.005, CROSS_RED, { seg: 36 }));
  badge.add(roundedBox(0.09, 0.028, 0.01, 0.006, CROSS_RED, 0, 0, 0.004, "x"));
  badge.add(roundedBox(0.028, 0.09, 0.01, 0.006, CROSS_RED, 0, 0, 0.004, "x"));
  badge.position.set(0, -0.03, Z + D / 2 + 0.004);
  g.add(badge); // 배지는 트레이 앞면 — 뚜껑과 함께 열리지 않는다
  // 초록 상태등 — 뚜껑 앞 모서리. 쓰는 순간 밝아진다.
  const ledMat = MEDKIT_LED.clone();
  L(roundedBox(0.09, 0.008, 0.006, 0.003, ledMat, 0, 0.036, Z + D / 2 + 0.002, "x"));
  // 손잡이 — 기둥 둘 + 고무 그립.
  L(box(0.016, 0.03, 0.022, DARK, -0.06, 0.092, Z));
  L(box(0.016, 0.03, 0.022, DARK, 0.06, 0.092, Z));
  L(roundedBox(0.13, 0.02, 0.03, 0.009, RUBBER, 0, 0.11, Z, "x"));
  for (let i = 0; i < 5; i++) L(box(0.003, 0.022, 0.032, DARK, -0.04 + i * 0.02, 0.11, Z));
  // 자동 주사기 — 뚜껑 위 뒤쪽 클립에 꽂혀 있다(흰 몸통 + 주황 캡 + 파란 끝).
  L(cyl(0.011, 0.011, 0.11, CASE_WHITE, { x: 0, y: 0.088, z: Z - 0.05, axis: "x", seg: 14 }));
  L(cyl(0.012, 0.012, 0.022, MEDKIT_ORANGE, { x: 0.064, y: 0.088, z: Z - 0.05, axis: "x", seg: 14 }));
  L(cyl(0.01, 0.01, 0.014, MEDKIT_BLUE, { x: -0.062, y: 0.088, z: Z - 0.05, axis: "x", seg: 14 }));
  L(box(0.012, 0.016, 0.018, STEEL, -0.03, 0.082, Z - 0.05)); // 클립
  L(box(0.012, 0.016, 0.018, STEEL, 0.03, 0.082, Z - 0.05));
  g.add(lid);

  // 모서리 고무 범퍼 — 세로 모서리 넷을 감싼다. 처음엔 굵고 새까매서 화면 양옆에 검은
  // 기둥이 선 것처럼 보였다(찍어 보고 줄였다) — 가늘게, 짙은 회색으로, 트레이 높이까지만.
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      g.add(roundedBox(0.026, H * 0.66, 0.026, 0.009, MEDKIT_BUMPER, sx * (W / 2 - 0.006), -0.043, Z + sz * (D / 2 - 0.006), "y"));
    }
  }
  // 크롬 걸쇠 — 트레이에서 뚜껑으로 걸친다.
  for (const side of [-0.09, 0.09]) {
    g.add(roundedBox(0.036, 0.034, 0.012, 0.006, STEEL, side, 0.018, Z + D / 2 + 0.004, "x"));
    g.add(box(0.024, 0.006, 0.014, BLUED, side, 0.006, Z + D / 2 + 0.006));
  }
  // 옆면 띠(손이 쥐는 자리).
  for (const side of [-0.112, 0.112]) g.add(box(0.012, H * 0.6, D * 0.7, MAG_COL, side, -0.045, Z));
  return { lid, boxRoll, rollPos: BOX_ROLL_POS, glowMat, ledMat, Z };
}

// 메디킷의 "계산기" 스킨 — 두 손으로 든 커다란 공학용 계산기. 동작은 메디킷 그대로다: 뚜껑 자리에
// 화면 부분이 있어서, 쓰면 화면이 앞으로 들리며 숨은 칸의 붕대와 초록빛이 드러나고 화면 글자가 바뀐다.
function calculatorShell(g) {
  const W = 0.24, H = 0.33, T = 0.034, Z = 0;
  const tilt = new THREE.Group();
  tilt.position.set(0, -0.015, -0.085);
  tilt.rotation.x = -0.62; // 윗부분이 앞으로 눕는다 — 화면과 버튼이 사수를 본다
  g.add(tilt);

  // 아래쪽 버튼판은 통짜, 위쪽은 화면이 들어앉는 빈 칸이다(뒤판 + 양옆 + 윗변).
  const splitY = 0.042;
  const lowerH = splitY + H / 2;
  tilt.add(roundedBox(W, lowerH, T, 0.016, CALC_BODY, 0, -H / 2 + lowerH / 2, 0));
  tilt.add(box(W - 0.024, lowerH - 0.022, 0.002, CALC_FACE, 0, -H / 2 + lowerH / 2, T / 2));
  const upperH = H / 2 - splitY;
  const upperY = splitY + upperH / 2;
  tilt.add(roundedBox(W, upperH, 0.008, 0.004, CALC_BODY, 0, upperY, -T / 2 + 0.004));
  for (const side of [-1, 1]) tilt.add(roundedBox(0.012, upperH, T, 0.004, CALC_BODY, side * (W / 2 - 0.006), upperY, 0));
  tilt.add(roundedBox(W, 0.012, T, 0.004, CALC_BODY, 0, H / 2 - 0.006, 0));
  tilt.add(box(W - 0.03, upperH - 0.014, 0.001, MEDKIT_INNER, 0, upperY, -T / 2 + 0.0085));

  // 숨은 칸의 붕대 + 초록빛.
  const boxRoll = new THREE.Group();
  boxRoll.add(cyl(0.028, 0.028, 0.07, MEDKIT_BANDAGE, { axis: "x", seg: 18 }));
  boxRoll.add(cyl(0.012, 0.012, 0.072, MEDKIT_TRAY, { axis: "x", seg: 10 }));
  boxRoll.scale.setScalar(0.5);
  const rollPos = new THREE.Vector3(-0.04, upperY, -0.003);
  boxRoll.position.copy(rollPos);
  tilt.add(boxRoll);
  tilt.add(cyl(0.009, 0.009, 0.03, CROSS_RED, { x: 0.05, y: upperY, z: -0.003, axis: "x", seg: 12 }));
  const glowMat = new THREE.MeshBasicMaterial({
    color: 0x5dffa0, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.03, upperH - 0.016), glowMat);
  glow.position.set(0, upperY, -T / 2 + 0.01);
  tilt.add(glow);

  // 버튼 — 네 줄 다섯 칸. 글자는 버튼 위에 깐 투명판 하나에 다 그린다(그리기 호출 절약).
  const keys = [
    ["AC", "√", "%", "÷"],
    ["7", "8", "9", "×"],
    ["4", "5", "6", "−"],
    ["1", "2", "3", "+"],
    ["0", ".", "±", "="],
  ];
  const keyW = 0.038, keyH = 0.025, stepX = 0.047, stepY = 0.039;
  const keyTop = -0.008;
  const labelCanvas = document.createElement("canvas");
  labelCanvas.width = 512;
  labelCanvas.height = 512;
  const lc = labelCanvas.getContext("2d");
  lc.textAlign = "center";
  lc.textBaseline = "middle";
  lc.font = 'bold 46px "Helvetica Neue", Arial, sans-serif';
  lc.fillStyle = "#f4f6f8";
  const labelW = stepX * 4.4, labelH = stepY * 5.4;
  keys.forEach((row, j) => row.forEach((label, i) => {
    const x = (i - 1.5) * stepX;
    const y = keyTop - j * stepY;
    const mat = i === 3 ? CALC_KEY_ORANGE : j === 0 ? (i === 0 ? CALC_KEY_RED : CALC_KEY_GREY) : CALC_KEY;
    tilt.add(roundedBox(keyW, keyH, 0.008, 0.006, mat, x, y, T / 2 + 0.003));
    lc.fillText(label, 256 + (x / labelW) * 512, 256 - ((y - (keyTop - 2 * stepY)) / labelH) * 512);
  }));
  const labelTex = new THREE.CanvasTexture(labelCanvas);
  labelTex.colorSpace = THREE.SRGBColorSpace;
  const labels = new THREE.Mesh(
    new THREE.PlaneGeometry(labelW, labelH),
    new THREE.MeshBasicMaterial({ map: labelTex, transparent: true, depthWrite: false }),
  );
  labels.position.set(0, keyTop - 2 * stepY, T / 2 + 0.0075);
  tilt.add(labels);

  // 화면 부분(뚜껑) — 윗변이 경첩이라 쓰면 아래쪽이 앞으로 들린다.
  const hingeY = H / 2 - 0.012, hingeZ = T / 2 - 0.004;
  const lid = new THREE.Group();
  lid.position.set(0, hingeY, hingeZ);
  const panelH = upperH - 0.014;
  lid.add(roundedBox(W - 0.028, panelH, 0.016, 0.005, CALC_FACE, 0, -panelH / 2, -0.006));
  lid.add(box(0.1, 0.014, 0.002, CALC_SOLAR, 0.044, -0.016, 0.002)); // 태양 전지
  // 화면 글자 — 쉴 땐 숫자, 쓰는 중엔 "+HP".
  const lcdCanvas = document.createElement("canvas");
  lcdCanvas.width = 320;
  lcdCanvas.height = 96;
  const lcdTex = new THREE.CanvasTexture(lcdCanvas);
  lcdTex.colorSpace = THREE.SRGBColorSpace;
  const drawLcd = (text) => {
    const c = lcdCanvas.getContext("2d");
    c.fillStyle = "#a9c1a4";
    c.fillRect(0, 0, 320, 96);
    c.fillStyle = "#16241a";
    c.font = 'bold 68px "Courier New", Menlo, monospace';
    c.textAlign = "right";
    c.textBaseline = "middle";
    c.fillText(text, 308, 52);
    lcdTex.needsUpdate = true;
  };
  drawLcd("1337.");
  const ledMat = new THREE.MeshStandardMaterial({
    map: lcdTex, emissiveMap: lcdTex, emissive: 0x777777, emissiveIntensity: 1, roughness: 0.3,
  });
  const lcd = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.056, 0.05), ledMat);
  lcd.position.set(0, -panelH / 2 - 0.009, 0.0025);
  lid.add(lcd);
  tilt.add(lid);

  let using = false;
  const setUsing = (on) => {
    if (on === using) return;
    using = on;
    drawLcd(on ? "+HP" : "1337.");
  };
  return { lid, boxRoll, rollPos, glowMat, ledMat, Z, setUsing };
}

// 치유할 때 떠오르는 "+" 셋 — 평소엔 안 보인다. show(t)의 t는 0~1 진행률이다.
function healPluses(g, color, z, shape = "plus", y0 = 0.06) {
  const mat = new THREE.MeshBasicMaterial({
    color, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide,
    blending: shape === "heart" ? THREE.NormalBlending : THREE.AdditiveBlending, // 하트는 밝은 털 위에서도 분홍으로 보여야 한다
  });
  const list = [];
  for (let i = 0; i < 3; i++) {
    const p = new THREE.Group();
    if (shape === "heart") {
      const s = new THREE.Shape();
      s.moveTo(0, -0.018);
      s.bezierCurveTo(-0.03, 0.004, -0.018, 0.024, 0, 0.01);
      s.bezierCurveTo(0.018, 0.024, 0.03, 0.004, 0, -0.018);
      p.add(new THREE.Mesh(new THREE.ShapeGeometry(s, 10), mat));
    } else {
      p.add(new THREE.Mesh(new THREE.PlaneGeometry(0.03, 0.009), mat));
      p.add(new THREE.Mesh(new THREE.PlaneGeometry(0.009, 0.03), mat));
    }
    p.visible = false;
    p.userData.reloadProp = true;
    g.add(p);
    list.push({ group: p, x: (i - 1) * 0.06, delay: i * 0.08 });
  }
  return {
    show(t) {
      for (const p of list) {
        const k = Math.min(1, Math.max(0, (t - p.delay) / 0.7));
        p.group.visible = k > 0 && k < 1;
        p.group.position.set(p.x, y0 + k * 0.16, z);
        p.group.scale.setScalar(0.6 + k * 0.6);
      }
      mat.opacity = Math.max(0, 0.95 * Math.sin(Math.min(1, t / 0.85) * Math.PI));
    },
    hide() {
      for (const p of list) p.group.visible = false;
      mat.opacity = 0;
    },
  };
}

// 섬세한 치유 때 화면 가운데로 들어오는 왼팔 — 소매 + 맨살 아래팔 + 손. x축을 따라 손목 쪽으로 뻗는다.
function healingArm() {
  const arm = new THREE.Group();
  arm.add(cyl(0.036, 0.04, 0.16, SLEEVE, { x: -0.15, axis: "x", seg: 16 })); // 소매
  arm.add(cyl(0.038, 0.038, 0.02, SLEEVE_DARK, { x: -0.07, axis: "x", seg: 16 })); // 소맷부리
  arm.add(cyl(0.026, 0.03, 0.16, SKIN, { x: 0.02, axis: "x", seg: 16 })); // 맨살 아래팔
  // 편 왼손(깎은 손을 거울로 뒤집어 손가락이 +X를 보게 돌린다) — 손바닥 가운데가 예전 손등 자리(0.13, 0, 0)에 온다.
  const hand = handTemplate("open:left:x", () => {
    const g = new THREE.Group();
    const canon = new THREE.Group();
    canon.add(new THREE.Mesh(handGeometry("open"), HAND_SKIN));
    canon.scale.set(-0.85, 0.85, 0.85);
    canon.rotation.y = -Math.PI / 2;
    g.add(canon);
    return g;
  });
  hand.position.set(0.13, 0, 0);
  arm.add(hand);
  arm.rotation.set(0.15, 0.42, 0.28);
  arm.visible = false;
  return arm;
}

// 두 점 사이에 걸쳐 늘어나는 띠 — 길이 1짜리 판을 매 프레임 늘여 놓는다(한쪽 끝이 원점이다).
function stretchStrip(width, height, material) {
  const geo = new THREE.BoxGeometry(width, height, 1);
  geo.translate(0, 0, 0.5);
  const mesh = new THREE.Mesh(geo, material);
  mesh.visible = false;
  const dir = new THREE.Vector3();
  const zAxis = new THREE.Vector3(0, 0, 1);
  return {
    mesh,
    span(from, to) {
      dir.subVectors(to, from);
      const len = dir.length();
      mesh.position.copy(from);
      mesh.quaternion.setFromUnitVectors(zAxis, dir.divideScalar(len || 1));
      mesh.scale.set(1, 1, len);
    },
  };
}

function makeMedkit(buildShell = medkitShell) {
  const g = new THREE.Group();
  const shell = buildShell(g);
  const { lid, boxRoll, rollPos: BOX_ROLL_POS, glowMat, ledMat, Z, setUsing } = shell;

  const pluses = healPluses(g, shell.plusColor ?? 0x7dffb0, shell.plusZ ?? Z + 0.02, shell.plusShape);

  // 스킨이 손을 직접 그리면(shell.ownHands) 틀의 두 손은 만들지 않는다 — 컴퓨터는 두 손이 키보드 위에 있다.
  const leftHand = shell.ownHands ? new THREE.Group() : makeHand(-0.14, -0.1, 0.06, 0.22);
  if (!shell.ownHands) g.add(makeHand(0.14, -0.1, 0.06, 0.22));
  g.add(leftHand);

  // ── 섬세한 치유 — 붕대를 꺼내 팔에 감는다(사용자 요청 — "메디킷에서 붕대를 꺼내면서 감는
  // 모션 (치유까지는 5초)") ──
  // 화면 가운데로 왼팔(소매 + 맨살 아래팔 + 손)이 들어오고, 상자에서 꺼낸 붕대 두루마리가 그
  // 팔을 빙글빙글 돌며 감긴 붕대 띠가 손목 쪽으로 한 겹씩 늘어난다. 다 감으면 팔이 빠지고
  // 뚜껑이 닫히며 초록빛이 난다. 길이는 main.js가 넘기는 seconds(5초)를 그대로 따른다.
  const arm = healingArm();
  const bands = [];
  for (let i = 0; i < 8; i++) {
    const band = ring(0.031, 0.0065, MEDKIT_BANDAGE, { axis: "x", x: -0.045 + i * 0.016, seg: 18 });
    band.rotation.z = (i % 2 ? 1 : -1) * 0.22; // 엇갈려 감긴 모양
    band.visible = false;
    arm.add(band);
    bands.push(band);
  }
  const armRoll = new THREE.Group(); // 팔을 도는 두루마리
  armRoll.add(cyl(0.022, 0.022, 0.05, MEDKIT_BANDAGE, { axis: "x", seg: 16 }));
  armRoll.add(cyl(0.01, 0.01, 0.052, MEDKIT_TRAY, { axis: "x", seg: 10 }));
  arm.add(armRoll);
  // 두루마리에서 팔로 풀려 나가는 띠 — 이게 있어야 "감는" 게 보인다(없으면 두루마리가 팔 옆을
  // 맴돌기만 하는 것처럼 보인다).
  const strip = stretchStrip(0.016, 0.0025, MEDKIT_BANDAGE);
  arm.add(strip.mesh);
  const _stripTo = new THREE.Vector3();
  const ARM_IN = new THREE.Vector3(-0.27, 0.13, 0.03);
  const ARM_OUT = new THREE.Vector3(-0.55, -0.12, 0.08);
  g.add(arm);

  let bandT = -1;
  let bandSeconds = 5;
  const smooth = (x) => x * x * (3 - 2 * x);
  function startBandage(seconds) {
    bandT = 0;
    bandSeconds = Math.max(0.5, seconds || 5);
  }
  function cancelBandage() {
    bandT = -1;
    arm.visible = false;
    strip.mesh.visible = false;
    for (const b of bands) b.visible = false;
    boxRoll.visible = true;
    boxRoll.position.copy(BOX_ROLL_POS);
    leftHand.visible = true;
    lid.rotation.x = 0;
  }
  function stepBandage(dt) {
    bandT += dt;
    const p = Math.min(1, bandT / bandSeconds);
    // 붕대를 쓰지 않는 스킨(shell.noBandage) — 시간만 재고 모습은 스킨의 tick이 그린다.
    if (shell.noBandage) {
      if (p >= 0.9 && useT < 0) useT = 0;
      if (p >= 1) bandT = -1;
      return;
    }
    // 뚜껑 — 처음에 열리고 끝에서 닫힌다.
    const open = p < 0.08 ? p / 0.08 : p < 0.9 ? 1 : Math.max(0, 1 - (p - 0.9) / 0.08);
    lid.rotation.x = -0.75 * open;
    // 두루마리를 상자에서 꺼낸다(0~0.14) — 위로 들려 팔 쪽으로.
    const lift = Math.min(1, p / 0.14);
    boxRoll.visible = p < 0.14;
    boxRoll.position.set(BOX_ROLL_POS.x - 0.1 * smooth(lift), BOX_ROLL_POS.y + 0.12 * smooth(lift), BOX_ROLL_POS.z);
    // 팔이 들어온다(0.06~0.18) / 나간다(0.88~1).
    const armIn = p < 0.88 ? smooth(Math.min(1, Math.max(0, (p - 0.06) / 0.12))) : 1 - smooth(Math.min(1, (p - 0.88) / 0.12));
    arm.visible = armIn > 0.001;
    arm.position.lerpVectors(ARM_OUT, ARM_IN, armIn);
    leftHand.visible = !arm.visible; // 상자를 받치던 왼손이 붕대를 감는 팔이 된다
    // 감기(0.16~0.86) — 두루마리가 팔을 돌며 손목 쪽으로 나아가고, 띠가 한 겹씩 생긴다.
    const w = Math.min(1, Math.max(0, (p - 0.16) / 0.7));
    armRoll.visible = p >= 0.14 && p < 0.88;
    const angle = w * Math.PI * 2 * 6; // 여섯 바퀴
    const along = -0.05 + w * 0.12;
    armRoll.position.set(along, Math.cos(angle) * 0.05, Math.sin(angle) * 0.05);
    armRoll.scale.setScalar(1 - w * 0.3); // 감을수록 두루마리가 줄어든다
    // 띠 — 두루마리에서, 그보다 조금 뒤(감겨 온 쪽) 팔 표면의 점까지.
    strip.mesh.visible = armRoll.visible && w > 0;
    if (strip.mesh.visible) {
      _stripTo.set(along - 0.01, Math.cos(angle - 0.9) * 0.03, Math.sin(angle - 0.9) * 0.03);
      strip.span(armRoll.position, _stripTo);
    }
    bands.forEach((b, i) => { b.visible = w > (i + 0.5) / bands.length; });
    if (p >= 0.9 && useT < 0) useT = 0; // 다 감았다 — 메디킷이 초록빛을 낸다
    if (p >= 1) {
      bandT = -1;
      arm.visible = false;
      for (const b of bands) b.visible = false;
      boxRoll.visible = true;
      boxRoll.position.copy(BOX_ROLL_POS);
      leftHand.visible = true;
    }
  }

  const USE_SECONDS = 0.9;
  let useT = -1;
  function onRelease() { useT = 0; }
  function animate(dt) {
    setUsing?.(bandT >= 0 || useT >= 0);
    shell.tick?.(dt, bandT >= 0 ? Math.min(1, bandT / bandSeconds) : -1, useT >= 0 ? useT / USE_SECONDS : -1);
    if (bandT >= 0) stepBandage(dt);
    if (useT < 0) {
      if (bandT >= 0) return; // 붕대를 감는 동안 뚜껑은 stepBandage가 쥔다
      lid.rotation.x = 0;
      ledMat.emissiveIntensity = 1.1 + Math.sin(performance.now() / 600) * 0.25; // 대기 중엔 숨쉬듯
      return;
    }
    useT += dt;
    const t = Math.min(1, useT / USE_SECONDS);
    // 뚜껑 — 0.15초에 확 열렸다가 0.6초부터 닫힌다(붕대를 감는 중이면 그쪽이 뚜껑을 쥔다).
    const open = t < 0.17 ? t / 0.17 : t < 0.62 ? 1 : 1 - (t - 0.62) / 0.38;
    if (bandT < 0 && !shell.noBandage) lid.rotation.x = -0.75 * Math.max(0, open) * (1 - 0.15 * Math.sin(t * Math.PI * 6) * (1 - t));
    glowMat.opacity = 0.75 * Math.max(0, open);
    ledMat.emissiveIntensity = 1.2 + 3.5 * Math.max(0, open);
    pluses.show(t);
    if (t >= 1) {
      useT = -1;
      pluses.hide();
      glowMat.opacity = 0;
    }
  }
  // reset — 감다가 무기를 바꾸면 main.js의 취소는 이미 바뀐 무기에 닿으므로, 다시 꺼낼 때 여기서 지운다.
  return { group: g, muzzleZ: null, onRelease, animate, startBandage, cancelBandage, reset: cancelBandage, onDraw: shell.onDraw };
}

// 메디킷의 "공허 메디킷" 스킨(레전드) — 검은 결정 상자가 가운데서 두 쪽으로 갈라지고, 그 속의 작은 공허가 상처를
// 메운다. 평소에는 가운데 둥근 창으로 구슬이 보이고, 위에 결정 조각 셋이 떠 있다. 꺼낼 때·빠른 치유·섬세한 치유가
// 모두 전용 동작이다(아래 animate). 치유 소리의 "땅"과 BURST가 맞물려 있다(weaponSound.js의 voidMedkit).
function makeVoidMedkit() {
  const g = new THREE.Group();
  const W = 0.3, H = 0.2, D = 0.16, Z = -0.06, CY = -0.007, R = 0.058, C = 0.032;
  const TOP = CY + H / 2, BOTTOM = CY - H / 2, FRONT = Z + D / 2, BACK = Z - D / 2;
  const ORB_Z = Z + 0.03;
  const body = new THREE.Group(); // 꺼낼 때 이 덩어리째 공허에서 자라 나온다
  g.add(body);

  // 안쪽 제단 — 문이 갈라지면 드러난다.
  body.add(box(W - 0.02, H - 0.016, 0.03, VOID_SHELL, 0, CY, BACK + 0.016));
  for (const y of [TOP - 0.008, BOTTOM + 0.008]) body.add(box(W - 0.03, 0.012, D - 0.02, VOID_SHELL, 0, y, Z)); // 바닥·천장
  body.add(ring(0.082, 0.0026, VOID_GLOW, { y: CY, z: BACK + 0.033, seg: 8, tubeSeg: 6 }));
  const altar = new THREE.Mesh(new THREE.CircleGeometry(0.086, 28), new THREE.MeshBasicMaterial({
    map: softPuffTexture(), color: 0x9b4dff, transparent: true, opacity: 0.4, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  altar.position.set(0, CY, BACK + 0.034);
  body.add(altar);
  const orb = voidOrb(0.05);
  orb.group.position.set(0, CY, ORB_Z);
  body.add(orb.group);

  // 문 두 짝 — 뒤 바깥 모서리가 경첩이다. 카메라 쪽으로 활짝 벌어져 안의 구슬을 내놓는다. 안쪽 모서리에 반원을 파서
  // 닫혀 있어도 둘이 합쳐 둥근 창이 된다.
  const crossMat = VOID_GLOW.clone();
  const CROSS_COLOR = crossMat.color.clone();
  const CROSS_HOT = new THREE.Color(0xffffff);
  const doors = [1, -1].map((s) => {
    const shape = new THREE.Shape();
    shape.moveTo(s * 0.002, TOP);
    shape.lineTo(s * (W / 2 - C), TOP);
    shape.lineTo(s * (W / 2), TOP - C);
    shape.lineTo(s * (W / 2), BOTTOM + C);
    shape.lineTo(s * (W / 2 - C), BOTTOM);
    shape.lineTo(s * 0.002, BOTTOM);
    shape.lineTo(s * 0.002, CY - R);
    shape.absarc(s * 0.002, CY, R, -Math.PI / 2, Math.PI / 2, s < 0);
    shape.lineTo(s * 0.002, TOP);
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: D - 0.012, curveSegments: 16, bevelEnabled: true,
      bevelThickness: 0.006, bevelSize: 0.006, bevelOffset: -0.006, bevelSegments: 1,
    });
    geo.translate(0, 0, BACK + 0.006);
    const hinge = new THREE.Group();
    hinge.position.set(s * (W / 2), 0, BACK);
    const part = new THREE.Group();
    part.position.set(-s * (W / 2), 0, -BACK);
    hinge.add(part);
    part.add(new THREE.Mesh(geo, VOID_SHELL));
    // 앞면 — 둥근 창의 테, 외장판 위아래 띠, 빛나는 십자.
    const rim = new THREE.Mesh(new THREE.TorusGeometry(R + 0.002, 0.0042, 8, 20, Math.PI), VOID_GLOW);
    rim.rotation.z = -s * Math.PI / 2;
    rim.position.set(s * 0.002, CY, FRONT);
    part.add(rim);
    for (const [y, h] of [[TOP - 0.012, 0.012], [BOTTOM + 0.012, 0.012]]) {
      part.add(box(W / 2 - C - 0.012, h, 0.005, VOID_TRIM, s * (W / 4 - C / 2 + 0.002), y, FRONT));
    }
    part.add(box(0.012, H - C * 2 - 0.012, 0.005, VOID_TRIM, s * (W / 2 - 0.012), CY, FRONT));
    part.add(box(0.054, 0.012, 0.004, crossMat, s * 0.104, CY, FRONT + 0.002));
    part.add(box(0.012, 0.054, 0.004, crossMat, s * 0.104, CY, FRONT + 0.002));
    // 모서리를 따라 흐르는 빛줄기.
    part.add(box(W / 2 - C - 0.01, 0.0024, 0.0024, VOID_GLOW, s * (W / 4 - C / 2 + 0.002), TOP - 0.0015, FRONT + 0.0005));
    part.add(box(W / 2 - C - 0.01, 0.0024, 0.0024, VOID_GLOW, s * (W / 4 - C / 2 + 0.002), BOTTOM + 0.0015, FRONT + 0.0005));
    const corner = (y, turn) => {
      const edge = box(C * Math.SQRT2, 0.0024, 0.0024, VOID_GLOW, s * (W / 2 - C / 2 - 0.001), y, FRONT + 0.0005);
      edge.rotation.z = turn;
      part.add(edge);
    };
    corner(TOP - C / 2 - 0.001, -s * Math.PI / 4);
    corner(BOTTOM + C / 2 + 0.001, s * Math.PI / 4);
    body.add(hinge);
    return { hinge, s };
  });

  // 위에 떠 있는 결정 조각 셋 — 치유할 때 구슬로 빨려 든다.
  const shardGeo = new THREE.OctahedronGeometry(0.018);
  const shardMat = new THREE.MeshStandardMaterial({
    color: 0x8a5ae8, emissive: 0x5a22d8, emissiveIntensity: 0.6, roughness: 0.25, metalness: 0.2, flatShading: true,
  });
  const SHARD_SCALE = new THREE.Vector3(0.7, 1.7, 0.7);
  const hover = (i, a) => new THREE.Vector3((i - 1) * 0.09, TOP + 0.05 + Math.sin(a) * 0.008 - Math.abs(i - 1) * 0.012, Z + 0.01);
  const shards = [0, 1, 2].map((i) => {
    const mesh = new THREE.Mesh(shardGeo, shardMat);
    mesh.position.copy(hover(i, i * 2.1));
    mesh.scale.copy(SHARD_SCALE);
    body.add(mesh);
    return mesh;
  });

  g.add(makeHand(0.14, -0.1, 0.06, 0.22));
  const leftHand = makeHand(-0.14, -0.1, 0.06, 0.22);
  g.add(leftHand);

  // 섬세한 치유의 왼팔 — 구슬이 건너가 팔을 돌며, 공허의 실이 빛나는 고리로 한 겹씩 감긴다.
  const arm = healingArm();
  const bandMat = VOID_GLOW.clone();
  const bands = [];
  for (let i = 0; i < 8; i++) {
    const band = ring(0.0305, 0.0034, bandMat, { axis: "x", x: -0.045 + i * 0.016, seg: 18 });
    band.rotation.z = (i % 2 ? 1 : -1) * 0.22;
    band.visible = false;
    arm.add(band);
    bands.push(band);
  }
  const armOrb = voidOrb(0.02);
  armOrb.group.visible = false;
  arm.add(armOrb.group);
  const thread = stretchStrip(0.0036, 0.0036, VOID_BEAM);
  arm.add(thread.mesh);
  const _threadTo = new THREE.Vector3();
  const ARM_IN = new THREE.Vector3(-0.27, 0.13, 0.03);
  const ARM_OUT = new THREE.Vector3(-0.55, -0.12, 0.08);
  g.add(arm);

  // 효과 — 모여드는 입자, 꺼낼 때 열리는 틈, 치유의 충격파와 섬광, 떠오르는 "+".
  const wispsStep = voidWisps(g, 6, (pos, k, seed) => {
    const a = seed + k * 3;
    pos.set(Math.cos(a) * (R + 0.012), CY + Math.sin(a) * (R + 0.012), FRONT + 0.012 + k * 0.04);
  });
  const motes = Array.from({ length: 20 }, (_, i) => fxSprite(g, i % 4 ? 0xb06bff : 0xffffff));
  const rift = fxRing(g, 0xe6ccff, 0.93);
  const riftGlow = fxSprite(g, 0x9b4dff);
  const wave = fxRing(g, 0xe6ccff, 0.94);
  const flare = fxSprite(g, 0xd6a4ff);
  const pluses = healPluses(g, 0xd6a4ff, FRONT + 0.04);

  const smooth = (x) => x * x * (3 - 2 * x);
  const DRAW = 0.7;
  const USE = 0.95;
  const BURST = 0.3 / USE; // 구슬이 터지는 때 — 진행률로 적었다
  const FLASH = 0.75;
  let time = 0;
  let awaken = 1; // 꺼낸 뒤 흐른 비율(1이면 쉬는 중)
  let useT = -1;
  let flashT = -1;
  let flashScale = 1; // 꺼낼 때의 문 닫히는 충격은 작게, "+" 없이
  let shut = true; // 꺼낼 때의 문이 닫혔나
  let burst = false; // 이번 치유에서 터뜨렸나
  let carryOpen = false; // 섬세한 치유 끝에 이어지면 문이 이미 열려 있다
  let bandT = -1;
  let bandSeconds = 5;

  function clearArm() {
    bandT = -1;
    arm.visible = false;
    thread.mesh.visible = false;
    armOrb.group.visible = false;
    for (const b of bands) b.visible = false;
    leftHand.visible = true;
  }
  function startBandage(seconds) {
    bandT = 0;
    bandSeconds = Math.max(0.5, seconds || 5);
  }
  function onRelease() {
    useT = 0;
    burst = false;
    carryOpen = false;
  }
  function onDraw() {
    awaken = 0;
    shut = false;
  }
  function reset() {
    clearArm();
    awaken = 1;
    useT = -1;
    flashT = -1;
    wave.visible = flare.visible = rift.visible = riftGlow.visible = false;
    for (const mote of motes) mote.visible = false;
    pluses.hide();
    body.scale.setScalar(1);
    body.rotation.set(0, 0, 0);
    crossMat.color.copy(CROSS_COLOR);
  }

  function animate(dt) {
    time += dt;
    orb.animate(dt);
    wispsStep(dt);
    let open = 0; // 문이 벌어진 정도
    let size = 1; // 구슬 크기
    let forward = 0; // 구슬이 카메라 쪽으로 나온 정도
    let pull = 0; // 결정 조각이 구슬로 빨려 든 정도
    let gather = -1; // 입자가 모이는 진행률(음수면 안 모인다)
    let hot = 0; // 십자가 달아오른 정도

    // 꺼낼 때 — 손 사이에 틈이 열리고 상자가 비틀리며 자라 나온다. 문이 벌어져 구슬이 응축되고, 조각들이 튀어나와
    // 제자리를 찾고, 문이 닫히는 충격으로 십자가 켜진다.
    if (awaken < 1) {
      awaken = Math.min(1, awaken + dt / DRAW);
      const a = awaken;
      const grow = fxBack(fxRamp(a, 0, 0.42));
      body.scale.setScalar(Math.max(0.02, grow));
      body.rotation.y = (1 - smooth(fxRamp(a, 0, 0.5))) * 1.5;
      const opening = fxRamp(a, 0, 0.3) * (1 - fxRamp(a, 0.32, 0.5));
      rift.visible = riftGlow.visible = opening > 0;
      if (rift.visible) {
        rift.position.set(0, CY, FRONT + 0.05);
        rift.rotation.z = time * 3;
        rift.scale.setScalar(0.02 + opening * 0.2);
        rift.material.opacity = opening;
        riftGlow.position.set(0, CY, FRONT + 0.04);
        riftGlow.scale.setScalar(0.1 + opening * 0.5);
        riftGlow.material.opacity = opening * 0.9;
      }
      open = fxBack(fxRamp(a, 0.3, 0.5)) * (1 - smooth(fxRamp(a, 0.66, 0.8)));
      gather = a > 0.12 && a < 0.66 ? fxRamp(a, 0.12, 0.66) : -1;
      size = fxBack(fxRamp(a, 0.28, 0.66)) * (1 + 0.25 * (1 - fxRamp(a, 0.66, 0.85)) * fxRamp(a, 0.4, 0.66));
      pull = 1 - fxBack(fxRamp(a, 0.45, 0.82));
      hot = fxRamp(a, 0.78, 0.82) * (1 - fxRamp(a, 0.82, 1));
      if (a >= 0.8 && !shut) {
        shut = true;
        flashT = 0;
        flashScale = 0.45;
      }
      if (a >= 1) {
        body.scale.setScalar(1);
        body.rotation.y = 0;
      }
    }

    // 섬세한 치유 — 문이 열리고 왼팔이 들어온다. 구슬이 팔로 건너가 여섯 바퀴를 돌며 공허의 실을 감고, 다 감으면
    // 돌아와 빠른 치유의 마지막(터지는 부분)으로 이어진다.
    if (bandT >= 0) {
      bandT += dt;
      armOrb.animate(dt);
      const p = Math.min(1, bandT / bandSeconds);
      open = Math.max(open, p < 0.08 ? fxBack(p / 0.08) : 1);
      forward = Math.max(forward, smooth(fxRamp(p, 0.02, 0.1)) * 0.5);
      const armIn = p < 0.88 ? smooth(fxRamp(p, 0.06, 0.18)) : 1 - smooth(fxRamp(p, 0.88, 1));
      arm.visible = armIn > 0.001;
      arm.position.lerpVectors(ARM_OUT, ARM_IN, armIn);
      leftHand.visible = !arm.visible;
      size = Math.min(size, Math.max(0.001, 1 - smooth(fxRamp(p, 0.08, 0.16)) * (1 - smooth(fxRamp(p, 0.88, 0.98)))));
      const w = fxRamp(p, 0.16, 0.86);
      const angle = w * Math.PI * 2 * 6;
      const along = -0.05 + w * 0.12;
      armOrb.group.visible = p >= 0.1 && p < 0.92;
      armOrb.group.position.set(along, Math.cos(angle) * 0.052, Math.sin(angle) * 0.052);
      armOrb.group.scale.setScalar(Math.max(0.001, (1 - 0.55 * w) * smooth(fxRamp(p, 0.1, 0.16)) * (1 - fxRamp(p, 0.86, 0.92))));
      thread.mesh.visible = armOrb.group.visible && w > 0;
      if (thread.mesh.visible) {
        _threadTo.set(along - 0.01, Math.cos(angle - 0.9) * 0.03, Math.sin(angle - 0.9) * 0.03);
        thread.span(armOrb.group.position, _threadTo);
      }
      bands.forEach((b, i) => { b.visible = w > (i + 0.5) / bands.length; });
      // 다 감으면 고리가 한꺼번에 달아올랐다 팔 속으로 스민다.
      const soak = fxRamp(p, 0.84, 0.9);
      bandMat.color.copy(CROSS_COLOR).lerp(CROSS_HOT, Math.sin(soak * Math.PI) * 0.8);
      pull = Math.max(pull, Math.sin(p * Math.PI) ** 0.5 * 0.45);
      hot = Math.max(hot, 0.25 + Math.sin(time * 5) * 0.15);
      if (p >= 1) {
        clearArm();
        useT = 0;
        burst = false;
        carryOpen = true;
      }
    }

    // 치유 — 구슬이 앞으로 나오며 부풀고 조각들을 빨아들인 뒤, 터져서 몸으로 스민다. 문이 닫히고 구슬이 다시 뭉친다.
    if (useT >= 0) {
      useT += dt;
      const k = Math.min(1, useT / USE);
      open = Math.max(open, k < 0.12 ? (carryOpen ? 1 : fxBack(k / 0.12)) : 1 - smooth(fxRamp(k, 0.5, 0.82)));
      forward = Math.max(forward, Math.max(carryOpen ? 0.5 : 0, fxRamp(k, 0.02, BURST)) * (1 - fxRamp(k, BURST, 0.6)));
      if (k < BURST) {
        gather = k / BURST;
        size = Math.max(size * (1 + 0.6 * (k / BURST) ** 2), 0.001);
      } else {
        size = Math.max(0.001, smooth(fxRamp(k, 0.5, 0.92)));
      }
      pull = Math.max(pull, smooth(fxRamp(k, 0.02, BURST)) * (1 - smooth(fxRamp(k, 0.55, 0.95))));
      hot = Math.max(hot, fxRamp(k, 0, BURST));
      if (k >= BURST && !burst) {
        burst = true;
        flashT = 0;
        flashScale = 1;
      }
      if (k >= 1) {
        useT = -1;
        burst = false;
      }
    }

    // 터지는 순간 — 충격파와 섬광, 떠오르는 "+".
    if (flashT >= 0) {
      flashT += dt;
      const f = Math.min(1, flashT / FLASH);
      wave.visible = flare.visible = f < 1;
      if (f < 1) {
        wave.position.set(0, CY, FRONT + 0.08);
        wave.scale.setScalar((0.06 + (1 - (1 - f) ** 3) * 0.3) * flashScale);
        wave.material.opacity = (1 - f) * 0.85;
        flare.position.set(0, CY, FRONT + 0.09);
        flare.scale.setScalar((0.1 + Math.sin(Math.min(1, f * 2.2) * Math.PI) * 0.5) * flashScale);
        flare.material.opacity = (1 - f) * 0.8;
      }
      hot = Math.max(hot, 1 - f);
      if (flashScale === 1) pluses.show(f);
      if (f >= 1) {
        flashT = -1;
        pluses.hide();
      }
    }

    for (const { hinge, s } of doors) {
      hinge.rotation.y = s * 0.62 * open;
      hinge.position.x = s * (W / 2 + 0.03 * open);
    }
    orb.group.position.z = ORB_Z + forward * 0.13;
    orb.group.scale.setScalar(size);
    crossMat.color.copy(CROSS_COLOR).lerp(CROSS_HOT, Math.min(1, hot));

    motes.forEach((mote, i) => {
      mote.visible = gather >= 0;
      if (!mote.visible) return;
      const k = (gather * 2.6 + i / motes.length) % 1;
      const r = 0.34 * (1 - k) ** 1.3 + 0.02;
      const a = i * 2.4 + k * 6.5;
      mote.position.set(Math.cos(a) * r, CY + Math.sin(a) * r, orb.group.position.z + ((i % 5) - 2) * 0.04 * (1 - k));
      mote.scale.setScalar(0.012 + k * 0.02);
      mote.material.opacity = Math.min(1, k * 3);
    });

    const eased = smooth(Math.min(1, Math.max(0, pull)));
    shards.forEach((mesh, i) => {
      const a = time * 1.1 + i * 2.1;
      const spin = time * 7 + i * 2.1;
      const r = 0.11 * (1 - eased) + 0.03;
      mesh.position.copy(hover(i, a)).lerp(_shardAt.set(Math.cos(spin) * r, CY + Math.sin(spin) * r, orb.group.position.z), eased);
      mesh.rotation.y = a * 1.4;
      mesh.scale.copy(SHARD_SCALE).multiplyScalar(1 - eased * 0.5);
    });
  }
  const _shardAt = new THREE.Vector3();
  return { group: g, muzzleZ: null, onRelease, animate, startBandage, cancelBandage: reset, reset, onDraw };
}

function makeCalculator() {
  return makeMedkit(calculatorShell);
}


// 메디킷의 "컴퓨터" 스킨(신성, 사용자 요청 — "메디킷은 컴퓨터 스킨 신성") — 두 손으로 든 옛날 노트북이다. 상아색 껍데기,
// 두꺼운 화면 테두리, 키보드. 화면은 옛날 운영체제 바탕화면에 심전도가 흐르고, 빠른 치유는 HP +25 창이, 섬세한 치유는
// BANDAGE.EXE를 설치하는 진행률 창이 5초 동안 뜬다. 두 손이 키보드 위에 있어서, 치유하는 동안 손가락이 하나씩 자판을 두드리고
// 끝에 오른손이 엔터를 친다(사용자 요청 — "컴퓨터는 좀 더 크게하고, 타자 치는 모션 넣어줘"). 붕대는 나오지 않는다. 꺼내면
// 전원이 들어와 DUELS OS가 부팅한다.
const PC_CASE = new THREE.MeshStandardMaterial({ color: 0xf2ecd8, roughness: 0.62, metalness: 0.02 });
const PC_DARK = new THREE.MeshStandardMaterial({ color: 0x8d8876, roughness: 0.7 });
const PC_KEY = new THREE.MeshStandardMaterial({ color: 0xfffaf0, roughness: 0.55 });
const PC_LIT = new THREE.MeshBasicMaterial({ color: 0x7dffb0 });
function computerShell(holder) {
  const W = 0.3, T = 0.026, D = 0.19, Z = -0.05, SH = 0.2;
  const g = new THREE.Group(); // 메디킷보다 크게 든다
  g.position.set(-0.1, 0.075, -0.05);
  g.scale.setScalar(1.3);
  holder.add(g);
  const deck = new THREE.Group();
  deck.position.set(0, -0.1, Z);
  deck.rotation.x = 0.5; // 자판이 사수를 본다
  g.add(deck);
  deck.add(roundedBox(W, T, D, 0.01, PC_CASE, 0, 0, 0, "x"));
  deck.add(box(W - 0.03, 0.002, 0.108, PC_DARK, 0, T / 2, -0.014));
  deck.add(box(0.075, 0.002, 0.044, PC_DARK, 0, T / 2, 0.066)); // 터치패드
  const keys = [];
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 12; col++) keys.push([(col - 5.5) * 0.0222, -0.052 + row * 0.0246, 0.019, 0.02]);
  }
  keys.push([0, 0.0465, 0.11, 0.018]); // 띄어쓰기
  const keyMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.006, 1), PC_KEY, keys.length);
  keys.forEach(([x, z, w, d], i) => keyMesh.setMatrixAt(i, new THREE.Matrix4().makeScale(w, 1, d).setPosition(x, T / 2 + 0.004, z)));
  deck.add(keyMesh);
  const litKeys = [-1, 1].map(() => { // 지금 눌린 자판 — 손마다 하나
    const key = box(0.0195, 0.0062, 0.0205, PC_LIT, 0, T / 2 + 0.0035, 0);
    key.visible = false;
    key.userData.reloadProp = true;
    deck.add(key);
    return key;
  });
  // 키보드 위의 두 손 — 손목에서 사수 쪽으로 팔이 내려온다.
  const hands = [-1, 1].map((side) => {
    const { hand, fingers } = openHand(side);
    hand.position.set(side * 0.074, T / 2 + 0.033, 0.03);
    hand.rotation.y = -side * 0.14;
    hand.scale.setScalar(0.76);
    const arm = new THREE.Group();
    arm.position.z = 0.03;
    arm.rotation.set(0.1, side * 0.32, 0);
    arm.add(cyl(0.03, 0.036, 0.2, SKIN, { z: 0.11, seg: 16 }));
    arm.add(cyl(0.043, 0.043, 0.022, SLEEVE_DARK, { z: 0.22, seg: 18 }));
    arm.add(cyl(0.043, 0.06, 0.7, SLEEVE, { z: 0.58, seg: 18 }));
    hand.add(arm);
    hand.userData.isHand = true;
    deck.add(hand);
    return { hand, side, x: hand.position.x, z: hand.position.z, aimX: 0, aimZ: 0, fingers: fingers.map((finger) => ({ finger, press: 0 })) };
  });
  const ledMat = MEDKIT_LED.clone();
  deck.add(box(0.016, 0.003, 0.006, ledMat, W / 2 - 0.03, T / 2 + 0.001, D / 2 - 0.012));

  const glowMat = new THREE.MeshBasicMaterial({
    color: 0x5dffa0, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.03, D - 0.03), glowMat);
  glow.rotation.x = -Math.PI / 2;
  glow.position.y = T / 2 + 0.009;
  deck.add(glow);

  // 화면 — 뒤 모서리가 경첩이다. 쉴 때 lid의 각도는 0이어야 하므로(makeMedkit) 세우는 각도는 안쪽 그룹이 맡는다.
  const lid = new THREE.Group();
  lid.position.set(0, T / 2, -D / 2 + 0.004);
  deck.add(lid);
  const stand = new THREE.Group();
  stand.rotation.x = -0.72;
  lid.add(stand);
  stand.add(roundedBox(W, SH, 0.018, 0.01, PC_CASE, 0, SH / 2, 0));
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 96;
  const ctx = canvas.getContext("2d");
  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.044, SH - 0.042), new THREE.MeshBasicMaterial({ map: tex }));
  screen.position.set(0, SH / 2 + 0.002, 0.0095);
  stand.add(screen);
  // 화면 뒷면 — 상대가 보는 쪽의 빨간 십자.
  stand.add(box(0.09, 0.026, 0.002, CROSS_RED, 0, SH / 2, -0.0098));
  stand.add(box(0.026, 0.09, 0.002, CROSS_RED, 0, SH / 2, -0.0098));

  let frame = 0;
  let time = 0;
  let boot = 1;
  let shown = "";
  let lastHeal = 0;
  let doneT = 0;
  const show = (state) => {
    const key = `${state.mode}|${state.frame ?? 0}|${Math.round((state.progress ?? 0) * 100)}|${state.text ?? ""}`;
    if (key === shown) return;
    shown = key;
    drawComputerScreen(ctx, 128, 96, state);
    tex.needsUpdate = true;
  };
  show({ mode: "idle" });
  let keyT = 0;
  let idleTap = 2;
  let shiftT = 0;
  const pressKey = (h, column, row) => { // 손가락 하나가 자판 하나를 친다
    const f = h.fingers[Math.floor(Math.random() * h.fingers.length)];
    f.press = 1;
    const key = keys[row * 12 + column];
    const lit = litKeys[h.side < 0 ? 0 : 1];
    lit.position.set(key[0], T / 2 + 0.0035, key[1]);
    lit.userData.life = 0.07;
    lit.visible = true;
  };
  return {
    lid, boxRoll: new THREE.Group(), rollPos: new THREE.Vector3(), glowMat, ledMat, Z: Z + 0.02, plusZ: 0.05,
    noBandage: true, ownHands: true,
    onDraw() { boot = 0; },
    tick(dt, band, use) {
      time += dt;
      frame = Math.floor(time * 10);
      doneT = Math.max(0, doneT - dt);
      if (band >= 0) lastHeal = band;
      else if (lastHeal > 0.5) {
        doneT = 0.9;
        lastHeal = 0;
      }
      if (boot < 1) {
        boot = Math.min(1, boot + dt / 0.7);
        show({ mode: "boot", progress: boot });
      } else if (band >= 0 && band >= 0.92) show({ mode: "done", text: `+${WEAPONS.medkit.carefulHeal}` });
      else if (band >= 0) show({ mode: "install", progress: Math.min(1, band / 0.92) });
      else if (use >= 0) show({ mode: "heal", text: `+${WEAPONS.medkit.quickHeal}` });
      else if (doneT > 0) show({ mode: "done", text: `+${WEAPONS.medkit.carefulHeal}` });
      else show({ mode: "idle", frame });
      // 타자 — 치유하는 동안에는 빠르게, 쉴 때는 가끔 몇 자만 친다. 끝에 오른손을 들어 엔터를 친다.
      const typing = (band >= 0 && band < 0.9) || (use >= 0 && use < 0.62);
      const enter = band >= 0.9 ? (band - 0.9) / 0.1 : use >= 0.62 ? (use - 0.62) / 0.3 : -1;
      idleTap -= dt;
      if (idleTap <= 0) idleTap = 2.4 + Math.random() * 3;
      keyT -= dt;
      if ((typing || idleTap > 2.2 && idleTap < 2.4 + 0.3) && keyT <= 0 && boot >= 1) {
        keyT = typing ? 0.05 + Math.random() * 0.06 : 0.13;
        const h = hands[Math.floor(Math.random() * 2)];
        const column = (h.side < 0 ? 0 : 6) + Math.floor(Math.random() * 6);
        pressKey(h, column, 1 + Math.floor(Math.random() * 3));
      }
      shiftT -= dt;
      if (typing && shiftT <= 0) { // 손이 키보드 위를 조금씩 옮겨 다닌다
        shiftT = 0.22 + Math.random() * 0.22;
        for (const h of hands) {
          h.aimX = (Math.random() - 0.5) * 0.034;
          h.aimZ = (Math.random() - 0.5) * 0.02;
        }
      } else if (!typing) for (const h of hands) h.aimX = h.aimZ = 0;
      const ease = Math.min(1, dt * 14);
      for (const h of hands) {
        h.hand.position.x += (h.x + h.aimX - h.hand.position.x) * ease;
        h.hand.position.z += (h.z + h.aimZ - h.hand.position.z) * ease;
        // 엔터 — 오른손이 들렸다가 내리친다.
        const lift = h.side > 0 && enter >= 0 ? (enter < 0.6 ? enter / 0.6 : Math.max(0, 1 - (enter - 0.6) / 0.08)) * 0.05 : 0;
        h.hand.position.y = T / 2 + 0.033 + lift + (typing ? Math.sin(time * 19 + h.side) * 0.0016 : Math.sin(time * 1.6 + h.side) * 0.001);
        for (const f of h.fingers) {
          f.press = Math.max(0, f.press - dt * 10);
          f.finger.rotation.x = -0.26 - f.press * 0.46;
        }
      }
      if (enter >= 0.6 && enter < 0.7) {
        litKeys[1].position.set(keys[23][0], T / 2 + 0.0035, keys[23][1]);
        litKeys[1].userData.life = 0.14;
        litKeys[1].visible = true;
      }
      for (const lit of litKeys) {
        lit.userData.life = (lit.userData.life ?? 0) - dt;
        if (lit.userData.life <= 0) lit.visible = false;
      }
    },
  };
}
function makeComputerMedkit() {
  return makeMedkit(computerShell);
}

// 메디킷의 "미야옹" 스킨(신성, 사용자 요청 — "미야옹 스킨 신성", "미야옹 스킨은 고양이를 쓰다듬어 준다고. 그리고 더 고양이 같게") —
// 품에 안은 치즈 태비 고양이다. 치유는 고양이를 쓰다듬는 것이다. 왼팔이 들어와 머리에서 등까지 쓸어 주면 고양이가 머리를
// 손에 밀어 올리고, 눈을 감고, 귀를 눕히고, 그르렁거리며, 섬세한 치유 동안에는 앞발로 꾹꾹이를 한다. 쉴 때도 숨을 쉬고,
// 눈을 깜빡이고, 두리번거리고, 귀를 움찔거리고, 꼬리를 살랑인다. 치유량·시간·충전은 메디킷과 같다.
//
// 몸과 머리는 sdfMesh.js로 덩어리를 녹여 붙여 뜨고(사람 모델과 같은 도구), 털은 같은 모양을 털 방향으로 조금씩 부풀린
// 열두 겹을 겹쳐 그린다 — 겹마다 털 뿌리 격자의 위쪽을 조금씩 지워서 한 올씩 가늘어지는 털이 된다. 그림 파일은 없다.
const FUR_LAYERS = 12;
const CAT_BASE = new THREE.Color(0xffb763);
const CAT_DARK = new THREE.Color(0xc76a24);
const CAT_CREAM = new THREE.Color(0xffffff);
const CAT_INK = new THREE.MeshStandardMaterial({ color: 0x2c1c18, roughness: 0.5 });
const CAT_LID = new THREE.MeshStandardMaterial({ color: 0xf2a858, roughness: 0.9 });
const CAT_NOSE = new THREE.MeshStandardMaterial({ color: 0xe88796, roughness: 0.4 });
const CAT_WHISKER = new THREE.MeshBasicMaterial({ color: 0xfffdf6 });
const CAT_COLLAR = new THREE.MeshStandardMaterial({ color: 0xd8344a, roughness: 0.55 });
const CAT_DARK_LINE = new THREE.MeshStandardMaterial({ color: 0xc9a58c, roughness: 0.8 }); // 발가락 사이

function furMaterial(length, density) {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0 });
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>
        varying vec3 vFurBase;
        varying float vFurLayer;`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>
        vFurBase = position;
        vFurLayer = float(gl_InstanceID) / ${(FUR_LAYERS - 1).toFixed(1)};
        transformed += normalize(objectNormal) * vFurLayer * ${length.toFixed(5)};
        transformed.y -= vFurLayer * vFurLayer * ${(length * 0.35).toFixed(5)};`);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>
        varying vec3 vFurBase;
        varying float vFurLayer;
        float furHash(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        vec3 furCell = vFurBase * ${density.toFixed(1)};
        float furH = furHash(floor(furCell));
        float furR = length(fract(furCell) - 0.5);
        if (vFurLayer > 0.0 && (1.0 - furR * 1.45) * (0.4 + furH * 0.7) < vFurLayer) discard;
        diffuseColor.rgb *= (0.8 + 0.62 * vFurLayer) * (0.93 + furH * 0.14);`);
  };
  mat.customProgramCacheKey = () => `catFur${length}|${density}`;
  return mat;
}
function furMesh(geo, mat) {
  const mesh = new THREE.InstancedMesh(geo, mat, FUR_LAYERS);
  const m = new THREE.Matrix4();
  for (let i = 0; i < FUR_LAYERS; i++) mesh.setMatrixAt(i, m);
  mesh.frustumCulled = false;
  return mesh;
}
function sdfGeometry(sdf, bounds, cell, paint) {
  const mesh = refineMesh(sdf, meshSDF(sdf, bounds, cell), cell);
  const n = mesh.positions.length / 3;
  const colors = new Float32Array(n * 3);
  const c = new THREE.Color();
  for (let i = 0; i < n; i++) {
    paint(mesh.positions[i * 3], mesh.positions[i * 3 + 1], mesh.positions[i * 3 + 2], c);
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(mesh.positions, 3));
  geo.setAttribute("normal", new THREE.BufferAttribute(mesh.normals, 3));
  geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  geo.setIndex(new THREE.BufferAttribute(mesh.indices, 1));
  return geo;
}
const catEdge = (a, b, v) => {
  const x = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return x * x * (3 - 2 * x);
};
// 모양은 모듈에서 한 번만 뜬다 — 상점 미리보기가 다시 만들어도 나눠 쓴다.
let catBake = null;
function bakeCat() {
  if (catBake) return catBake;
  // 머리 — 원점이 두개골 가운데, +z가 얼굴이다. 납작한 두개골에 볼, 주둥이, 수염 패드, 턱, 눈두덩을 녹여 붙이고 눈구멍을 판다.
  const skull = blend([
    ellipsoid([0, 0.004, 0], [0.074, 0.06, 0.066]),
    ellipsoid([-0.05, -0.022, 0.012], [0.036, 0.03, 0.036]),
    ellipsoid([0.05, -0.022, 0.012], [0.036, 0.03, 0.036]),
    ellipsoid([0, -0.024, 0.056], [0.036, 0.025, 0.026]),
    sphere([-0.015, -0.027, 0.071], 0.0165),
    sphere([0.015, -0.027, 0.071], 0.0165),
    ellipsoid([0, -0.044, 0.058], [0.016, 0.011, 0.016]),
    roundCone([0, 0.012, 0.058], [0, -0.012, 0.08], 0.0115, 0.0095),
    ellipsoid([-0.03, 0.026, 0.052], [0.024, 0.012, 0.016]),
    ellipsoid([0.03, 0.026, 0.052], [0.024, 0.012, 0.016]),
  ], 0.016);
  const sockets = [sphere([-0.031, 0.006, 0.077], 0.02), sphere([0.031, 0.006, 0.077], 0.02)];
  const headSdf = (x, y, z) => smax(smax(skull(x, y, z), -sockets[0](x, y, z), 0.008), -sockets[1](x, y, z), 0.008);
  const head = sdfGeometry(headSdf, [-0.1, -0.075, -0.08, 0.1, 0.075, 0.1], 0.0034, (x, y, z, c) => {
    const ax = Math.abs(x);
    const wob = noise3(x * 70, y * 70, z * 70) * 0.12;
    c.copy(CAT_BASE);
    const top = catEdge(0.012, 0.03, y + z * 0.05);
    const brow = catEdge(0.5, 0.72, Math.sin(ax * 225 + wob * 8)) * top * catEdge(-0.03, 0.02, z); // 이마의 M자 줄
    const cheek = ax > 0.04 && z > -0.02 ? catEdge(0.3, 0.55, Math.sin(y * 240 + z * 90 + wob * 10)) * (1 - catEdge(-0.02, 0.018, y)) : 0;
    c.lerp(CAT_DARK, Math.max(brow, cheek));
    const muzzle = 1 - catEdge(0.03, 0.05, Math.hypot(x * 0.82, y + 0.03, (z - 0.076) * 0.55)); // 코 아래부터 턱까지 흰 털
    const chin = catEdge(-0.03, -0.05, y) * catEdge(0.02, 0.05, z);
    c.lerp(CAT_CREAM, Math.max(muzzle, chin));
  });
  // 몸 — 품에 안겨 사수 쪽으로 가슴을 두고, 등이 앞으로 뻗는다.
  const bodySdf = blend([
    ellipsoid([0, -0.045, -0.03], [0.068, 0.07, 0.085]),
    ellipsoid([0, -0.05, -0.13], [0.08, 0.072, 0.1]),
    ellipsoid([0, -0.045, -0.235], [0.074, 0.07, 0.07]),
    roundCone([0, -0.015, -0.03], [0, 0.03, 0.045], 0.05, 0.043),
    ellipsoid([-0.058, -0.078, -0.215], [0.03, 0.045, 0.06]),
    ellipsoid([0.058, -0.078, -0.215], [0.03, 0.045, 0.06]),
  ], 0.03);
  const body = sdfGeometry(bodySdf, [-0.115, -0.15, -0.33, 0.115, 0.09, 0.1], 0.0058, (x, y, z, c) => {
    const wob = noise3(x * 30, y * 30, z * 30);
    c.copy(CAT_BASE);
    const band = catEdge(0.12, 0.42, Math.sin(z * 92 + x * x * 700 + wob * 1.8)) * catEdge(-0.09, -0.03, y);
    c.lerp(CAT_DARK, band);
    c.lerp(CAT_CREAM, Math.max(catEdge(-0.08, -0.115, y), catEdge(-0.075, -0.015, z) * catEdge(-0.02, -0.06, y))); // 배와 가슴 턱받이
  });
  // 앞다리 — 어깨가 원점이다. 꾹꾹이를 하도록 따로 움직인다.
  const legSdf = blend([
    roundCone([0, 0, 0], [0, -0.036, 0.054], 0.022, 0.017),
    ellipsoid([0, -0.043, 0.068], [0.0205, 0.0125, 0.0245]),
  ], 0.012);
  const leg = sdfGeometry(legSdf, [-0.03, -0.065, -0.03, 0.03, 0.03, 0.1], 0.0036, (x, y, z, c) => {
    c.copy(CAT_BASE).lerp(CAT_DARK, catEdge(0.3, 0.6, Math.sin(z * 170)) * (1 - catEdge(0.03, 0.05, z)));
    c.lerp(CAT_CREAM, catEdge(0.036, 0.056, z)); // 흰 양말
  });
  catBake = { head, body, leg };
  return catBake;
}
function catEyeTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const c = canvas.getContext("2d");
  const iris = c.createRadialGradient(64, 64, 8, 64, 64, 64);
  iris.addColorStop(0, "#fff29a");
  iris.addColorStop(0.42, "#e4ec74");
  iris.addColorStop(0.78, "#9ccb4a");
  iris.addColorStop(1, "#4b6b22");
  c.fillStyle = iris;
  c.fillRect(0, 0, 128, 128);
  c.strokeStyle = "rgba(120,150,50,0.4)";
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * Math.PI * 2;
    c.beginPath();
    c.moveTo(64 + Math.cos(a) * 26, 64 + Math.sin(a) * 26);
    c.lineTo(64 + Math.cos(a) * 60, 64 + Math.sin(a) * 60);
    c.stroke();
  }
  c.fillStyle = "#070505"; // 고양이의 세로 동공 — 실내에서처럼 넉넉하게 열려 있다
  c.beginPath();
  c.ellipse(64, 64, 19, 47, 0, 0, Math.PI * 2);
  c.fill();
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
function catEye(side, tex) {
  const eye = new THREE.Group();
  eye.position.set(side * 0.0335, 0.0075, 0.0675);
  eye.rotation.set(0, side * 0.3, -side * 0.16); // 눈꼬리가 살짝 올라간다
  eye.scale.set(1, 0.92, 0.56);
  const R = 0.0212;
  const open = new THREE.Group(); // 뜬 눈 전부 — 감으면 통째로 치운다(눈꺼풀을 다 내리면 고글처럼 튀어나온다)
  eye.add(open);
  const geo = new THREE.SphereGeometry(R, 22, 16);
  const p = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, 0.5 + p.getX(i) / (R * 2), 0.5 + p.getY(i) / (R * 2)); // 앞에서 평평하게 비춘다
  open.add(new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.1, metalness: 0.02 })));
  for (const [x, y, r] of [[-0.0066, 0.0084, 0.0046], [0.0072, -0.0072, 0.0022]]) {
    const shine = new THREE.Mesh(new THREE.CircleGeometry(r, 14), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    shine.position.set(x, y, R * 0.95);
    open.add(shine);
  }
  open.add(ring(R * 1.0, 0.0015, CAT_INK, { seg: 26, tubeSeg: 6, z: 0.002 })); // 눈테
  const upper = new THREE.Mesh(new THREE.SphereGeometry(R * 1.05, 22, 10, 0, Math.PI * 2, 0, Math.PI / 2), CAT_LID);
  open.add(upper);
  // 감은 눈 — 만족한 고양이의 위로 굽은 선 하나.
  const seam = new THREE.Mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(-R * 0.98, -0.003, R * 0.7), new THREE.Vector3(0, 0.0068, R * 1.05), new THREE.Vector3(R * 0.98, -0.003, R * 0.7),
  ), 12, 0.0017, 6, false), CAT_INK);
  seam.visible = false;
  eye.add(seam);
  return {
    eye,
    // 0이면 뜬 눈, 1이면 감은 눈.
    shut(k) {
      upper.rotation.x = -1.1 + k * 1.5;
      open.visible = k < 0.8;
      seam.visible = !open.visible;
    },
  };
}
// 귀 — 가운데가 오목한 삼각 조개껍데기. 안쪽은 분홍, 바깥과 가장자리는 털색이고 안쪽에 흰 털이 난다.
function catEar(side) {
  const U = 12, V = 10;
  const pos = [], col = [], idx = [];
  const base = new THREE.Color(0xe99a48), pink = new THREE.Color(0xf7b4b8), cream = new THREE.Color(0xfff4e2);
  const c = new THREE.Color();
  for (let sheet = 0; sheet < 2; sheet++) {
    for (let i = 0; i <= U; i++) {
      for (let j = 0; j <= V; j++) {
        const u = i / U, v = (j / V) * 2 - 1;
        const w = 0.033 * Math.pow(1 - u, 0.8) + 0.0012;
        const x = w * v + side * 0.008 * u;
        const y = 0.074 * u;
        const z = -0.017 * (1 - v * v) * (1 - u * 0.55) - (sheet ? 0.0035 : 0);
        pos.push(x, y, z);
        const inner = sheet === 0 ? 1 - catEdge(0.62, 0.95, Math.abs(v)) : 0;
        c.copy(base).lerp(pink, inner * (1 - catEdge(0.75, 1, u)));
        if (sheet === 0 && u < 0.4) c.lerp(cream, (1 - u / 0.4) * inner * (Math.sin(v * 22) > 0 ? 0.8 : 0.2));
        col.push(c.r, c.g, c.b);
      }
    }
    const o = sheet * (U + 1) * (V + 1);
    for (let i = 0; i < U; i++) {
      for (let j = 0; j < V; j++) {
        const a = o + i * (V + 1) + j, b = a + 1, d = a + V + 1, e = d + 1;
        if (sheet) idx.push(a, b, d, b, e, d);
        else idx.push(a, d, b, b, d, e);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const ear = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, side: THREE.DoubleSide }));
  ear.position.set(side * 0.044, 0.046, 0.002);
  return ear;
}
function catLine(points, radius, mat) {
  return new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), 12, radius, 5, false), mat);
}
// 편 손 — 손바닥이 아래를 본다. 원점이 손바닥 가운데이고 손가락은 -z다. side는 -1이 왼손, 1이 오른손이다(엄지가 안쪽으로 온다).
function openHand(side) {
  // 깎은 손바닥(엄지 포함) + 마디마다 따로 붙은 네 손가락. 왼손(side -1)은 거울로 뒤집는다 — 엄지가 늘 안쪽을 본다.
  // 손가락 그룹의 rotation.x를 음수로 돌리면 손바닥 쪽으로 굽는다(키보드를 누를 때).
  const hand = new THREE.Group();
  const canon = new THREE.Group();
  canon.add(new THREE.Mesh(handPalmGeometry("open"), HAND_SKIN));
  const built = buildFingers(HAND_SKIN, "open");
  for (const f of built) canon.add(f.root);
  if (side < 0) canon.scale.x = -1;
  hand.add(canon);
  return { hand, fingers: built.map((f) => f.root) };
}
// 쓰다듬는 왼팔 — 손가락은 -z, 팔꿈치는 +z다.
function pettingArm() {
  const arm = openHand(-1).hand;
  arm.add(cyl(0.03, 0.036, 0.2, SKIN, { z: 0.14, seg: 16 }));
  arm.add(cyl(0.043, 0.043, 0.022, SLEEVE_DARK, { z: 0.25, seg: 18 }));
  arm.add(cyl(0.043, 0.06, 0.8, SLEEVE, { z: 0.66, seg: 18 })); // 소매 끝이 화면 안에 보이지 않을 만큼 길다
  arm.rotation.set(0.62, -0.86, 0.05); // 왼쪽 아래 몸 쪽에서 올라와 얼굴을 가리지 않는다
  arm.visible = false;
  arm.userData.reloadProp = true;
  return arm;
}
function makeMeowMedkit() {
  const g = new THREE.Group();
  const bake = bakeCat();
  const longFur = furMaterial(0.0095, 420);
  const shortFur = furMaterial(0.0058, 520);

  const cat = new THREE.Group(); // 고양이 전체 — 품에 안긴 자리
  cat.position.set(-0.06, 0.05, -0.05);
  cat.rotation.set(0.06, -0.3, 0.03);
  cat.scale.setScalar(0.96);
  g.add(cat);
  const body = furMesh(bake.body, longFur);
  cat.add(body);
  const head = new THREE.Group();
  head.position.set(0, 0.058, 0.062);
  cat.add(head);
  head.add(furMesh(bake.head, shortFur));
  const tex = catEyeTexture();
  const eyes = [catEye(-1, tex), catEye(1, tex)];
  for (const e of eyes) head.add(e.eye);
  const earL = catEar(-1), earR = catEar(1);
  head.add(earL, earR);
  // 코 · 입 · 수염 — 고양이 얼굴의 절반은 여기서 나온다.
  const noseShape = new THREE.Shape();
  noseShape.moveTo(-0.0078, 0.0036);
  noseShape.quadraticCurveTo(0, 0.0072, 0.0078, 0.0036);
  noseShape.quadraticCurveTo(0.0066, -0.0014, 0, -0.0056);
  noseShape.quadraticCurveTo(-0.0066, -0.0014, -0.0078, 0.0036);
  const nose = new THREE.Mesh(new THREE.ExtrudeGeometry(noseShape, { depth: 0.002, bevelEnabled: false }), CAT_NOSE);
  nose.position.set(0, -0.0115, 0.0945);
  nose.rotation.x = 0.42;
  nose.scale.set(1.4, 1.4, 1.6);
  head.add(nose);
  head.add(catLine([[0, -0.0195, 0.0935], [0, -0.0285, 0.0925]], 0.0012, CAT_INK));
  for (const s of [-1, 1]) head.add(catLine([[0, -0.0285, 0.0925], [s * 0.0088, -0.0345, 0.0915], [s * 0.02, -0.03, 0.0885]], 0.0012, CAT_INK));
  const whiskers = new THREE.Group();
  head.add(whiskers);
  for (const s of [-1, 1]) {
    [[0.012, 0.09], [0.005, 0.1], [-0.003, 0.094], [-0.011, 0.08]].forEach(([y, len], i) => {
      const from = [s * 0.024, -0.0255 - i * 0.0017, 0.0815 - i * 0.0012];
      whiskers.add(catLine([from, [s * (0.024 + len * 0.55), from[1] + y * 1.5, 0.066], [s * (0.024 + len), from[1] + y * 0.8 - 0.012, 0.05]], 0.00062, CAT_WHISKER));
    });
    whiskers.add(catLine([[s * 0.024, 0.031, 0.06], [s * 0.04, 0.05, 0.062], [s * 0.056, 0.058, 0.056]], 0.0005, CAT_WHISKER)); // 눈썹 수염
  }
  // 목걸이 + 십자 방울 — 이게 메디킷이라는 표시다.
  const collar = ring(0.05, 0.0062, CAT_COLLAR, { seg: 30, tubeSeg: 8 });
  collar.position.set(0, 0.01, 0.018);
  collar.rotation.x = 0.92;
  cat.add(collar);
  const bell = new THREE.Group();
  bell.position.set(0, -0.031, 0.056);
  bell.add(new THREE.Mesh(new THREE.SphereGeometry(0.014, 14, 10), BRASS));
  bell.add(box(0.015, 0.0052, 0.003, CROSS_RED, 0, 0, 0.0135));
  bell.add(box(0.0052, 0.015, 0.003, CROSS_RED, 0, 0, 0.0135));
  cat.add(bell);
  // 앞다리 둘.
  const legs = [-1, 1].map((side) => {
    const leg = new THREE.Group();
    leg.position.set(side * 0.038, -0.082, 0.012);
    leg.add(furMesh(bake.leg, shortFur));
    for (let i = -1; i <= 1; i++) leg.add(box(0.0016, 0.006, 0.012, CAT_DARK_LINE, i * 0.0075, -0.0505, 0.086));
    cat.add(leg);
    return { leg, side };
  });
  // 꼬리 — 두 마디로 나눠 끝이 따로 살랑인다.
  const tailPoints = [[0, 0, 0], [0.05, 0.016, -0.04], [0.112, 0.05, -0.024], [0.146, 0.105, 0.024], [0.13, 0.168, 0.058], [0.09, 0.2, 0.05]].map((p) => new THREE.Vector3(...p));
  const tailCurve = new THREE.CatmullRomCurve3(tailPoints);
  const tailPiece = (from, to, pivot) => {
    const pts = [];
    for (let i = 0; i <= 8; i++) pts.push(tailCurve.getPointAt(from + ((to - from) * i) / 8).sub(pivot));
    return taperedSweep(new THREE.CatmullRomCurve3(pts), (t) => 0.0225 * (1 - 0.52 * (from + (to - from) * t)), (t, c) => {
      const k = from + (to - from) * t;
      c.copy(CAT_BASE).lerp(CAT_DARK, k > 0.9 ? 1 : catEdge(0, 0.5, Math.sin(k * 34)));
    }, 28, 12);
  };
  const tailRoot = new THREE.Group();
  tailRoot.position.set(0.012, -0.022, -0.286);
  cat.add(tailRoot);
  const midPoint = tailCurve.getPointAt(0.5);
  tailRoot.add(furMesh(tailPiece(0, 0.5, new THREE.Vector3()), longFur));
  const tailTip = new THREE.Group();
  tailTip.position.copy(midPoint);
  tailTip.add(furMesh(tailPiece(0.5, 1, midPoint), longFur));
  tailRoot.add(tailTip);

  // 안은 두 손.
  g.add(makeHand(0.06, -0.135, 0.02, 0.2));
  const leftHand = makeHand(-0.17, -0.135, 0.01, 0.2);
  g.add(leftHand);
  const arm = pettingArm();
  g.add(arm);
  const hearts = healPluses(g, 0xff5c9e, 0.07, "heart", 0.2);

  cat.updateMatrix();
  const spot = (x, y, z) => new THREE.Vector3(x, y, z).applyMatrix4(cat.matrix);
  const STROKE_FROM = spot(0, 0.168, 0.1); // 이마 위 — 손바닥 가운데 자리
  const STROKE_TO = spot(0, 0.105, -0.17); // 등 위
  const ARM_OUT = STROKE_FROM.clone().add(new THREE.Vector3(-0.5, -0.46, 0.3));
  const QUICK_SECONDS = 1.5;
  const _hand = new THREE.Vector3();
  const rest = cat.position.clone();

  let t = 0;
  let petT = -1;
  let petLen = 0;
  let careful = false;
  let bliss = 0;
  let touch = 0; // 손이 닿아 있는 정도
  let knead = 0;
  let appear = 1;
  let blink = 0;
  let nextBlink = 1.6;
  let twitch = 0;
  let nextLook = 1.2;
  let lookYaw = 0, lookPitch = 0, yaw = 0, pitch = 0;
  const smooth = (x) => x * x * (3 - 2 * x);

  function startPet(seconds, isCareful) {
    petT = 0;
    petLen = seconds;
    careful = isCareful;
    hearts.hide();
  }
  function stopPet() {
    petT = -1;
    careful = false;
    arm.visible = false;
    leftHand.visible = true;
    hearts.hide();
  }
  function stepPet(dt) {
    petT += dt;
    if (petT >= petLen) {
      stopPet();
      return;
    }
    const inn = smooth(Math.min(1, petT / 0.26));
    const out = smooth(Math.min(1, Math.max(0, (petT - (petLen - 0.26)) / 0.26)));
    const reach = inn * (1 - out);
    const period = careful ? 1.15 : petLen - 0.44;
    const s = (Math.max(0, petT - 0.22) % period) / period;
    // 앞의 62%는 머리에서 등까지 쓸고, 나머지는 손을 들어 돌아온다.
    const stroke = s < 0.62 ? smooth(s / 0.62) : 1 - smooth((s - 0.62) / 0.38);
    const lift = s < 0.62 ? 0.004 * Math.sin((s / 0.62) * Math.PI) : Math.sin(((s - 0.62) / 0.38) * Math.PI) * 0.055;
    _hand.lerpVectors(STROKE_FROM, STROKE_TO, stroke);
    _hand.y += lift;
    arm.position.lerpVectors(ARM_OUT, _hand, reach);
    arm.visible = reach > 0.01;
    leftHand.visible = !arm.visible;
    touch = reach > 0.9 && s < 0.62 ? Math.sin((s / 0.62) * Math.PI) : 0;
    hearts.show(careful ? s : Math.min(1, petT / petLen));
  }

  return {
    group: g, muzzleZ: null,
    onRelease() { startPet(QUICK_SECONDS, false); },
    startBandage(seconds) { startPet(Math.max(0.5, seconds || 5), true); },
    cancelBandage: stopPet,
    reset: stopPet,
    onDraw() { appear = 0; },
    animate(dt) {
      t += dt;
      const petting = petT >= 0;
      if (petting) stepPet(dt);
      else touch = 0;
      bliss += ((petting ? 1 : 0) - bliss) * Math.min(1, dt * (petting ? 5 : 2.2));
      knead += ((careful && petting ? 1 : 0) - knead) * Math.min(1, dt * 4);

      // 안겨 오는 연출 — 아래에서 폴짝 뛰어 들어온다.
      appear = Math.min(1, appear + dt / 0.6);
      const up = 1 - (1 - appear) ** 3;
      cat.position.copy(rest);
      cat.position.y += (up - 1) * 0.3 + Math.sin(appear * Math.PI) * 0.03;

      // 숨 · 그르렁 떨림.
      const breath = Math.sin(t * (petting ? 3.4 : 2.2));
      body.scale.set(1 + breath * 0.009, 1 + breath * 0.015, 1);
      const purr = bliss > 0.4 ? Math.sin(t * 150) * 0.00055 * bliss : 0;

      // 두리번거린다 — 쓰다듬는 동안에는 손으로 머리를 밀어 올린다.
      nextLook -= dt;
      if (nextLook <= 0) {
        nextLook = 1.4 + Math.random() * 3;
        lookYaw = (Math.random() - 0.5) * 0.6;
        lookPitch = (Math.random() - 0.4) * 0.26;
      }
      const ease = Math.min(1, dt * 4);
      yaw += ((petting ? 0.08 : lookYaw) - yaw) * ease;
      pitch += ((petting ? -0.3 - touch * 0.14 : lookPitch) - pitch) * ease;
      head.rotation.set(pitch, yaw, Math.sin(t * 0.7) * 0.04 + bliss * 0.09);
      head.position.y = 0.058 + purr + touch * 0.006;

      // 눈 — 깜빡임, 쓰다듬으면 지그시 감는다.
      nextBlink -= dt;
      if (nextBlink <= 0) {
        nextBlink = 1.8 + Math.random() * 3.4;
        blink = 0.16;
        if (Math.random() < 0.45) twitch = 0.26;
      }
      blink = Math.max(0, blink - dt);
      twitch = Math.max(0, twitch - dt);
      const shut = Math.max(blink > 0 ? Math.sin((blink / 0.16) * Math.PI) : 0, bliss);
      for (const e of eyes) e.shut(shut);

      // 귀 — 손이 지나가면 눕고, 가끔 움찔한다.
      const flat = bliss * 0.3 + touch * 0.5 - Math.sin(appear * Math.PI) * 0.3;
      const flick = twitch > 0 ? Math.sin(twitch * 70) * 0.2 : 0;
      earL.rotation.set(-0.16 - flat * 0.9, 0.34, 0.2 + flat * 0.7 + flick);
      earR.rotation.set(-0.16 - flat * 0.9, -0.34, -0.2 - flat * 0.7);

      // 꾹꾹이 — 앞발을 번갈아 민다.
      for (const { leg, side } of legs) leg.rotation.x = Math.sin(t * 6.2 + side * 1.57) * 0.3 * knead + 0.04;
      whiskers.rotation.x = Math.sin(t * 1.1) * 0.03 + bliss * -0.08;
      bell.rotation.z = Math.sin(t * (petting ? 9 : 2)) * (petting ? 0.2 : 0.05);

      // 꼬리 — 평소엔 느리게, 기분이 좋으면 끝만 천천히 말린다.
      tailRoot.rotation.y = Math.sin(t * 1.15) * 0.16;
      tailRoot.rotation.z = Math.sin(t * 0.8) * 0.08;
      tailTip.rotation.z = Math.sin(t * 2.1 + 1) * (0.26 + bliss * 0.16);
      tailTip.rotation.x = Math.cos(t * 1.7) * 0.14;
    },
  };
}

// 지뢰(예전 C4, 3번 슬롯 무기 — 무기 id는 저장 호환 때문에 "c4" 그대로다).
//
// 처음에는 G키로 까는 빨간 구체였고, 3번 슬롯 무기가 되며 점토 블록 두 장에 기폭 장치를 얹은 C4가 됐다가(사용자 확정 —
// "디자인 부터 리메이크 좀"), 밟으면 터지는 지뢰로 바뀌며(사용자 확정 — "C4는 지뢰로 개편, 디자인은 바꿔줘, 스킨은 그대로")
// 기본 모양이 원반 지뢰(아래 buildLandmine)가 됐다. 아래 붉은 전선 재질은 지뢰의 안전 마개가 쓴다.
// 손에 드는 모델과 바닥에 놓이는 모델은 같은 함수를 공유한다 — 같은 물건이 손에 있을 때와 놓였을 때 달라 보이면
// "내가 놓은 그것"으로 읽히지 않는다. 바닥 쪽은 월드 스케일(캐릭터 키 ≈ 1.8)에 맞춰 훨씬 크게 쓴다.
const C4_WIRE_RED = new THREE.MeshStandardMaterial({ color: 0xc23a2a, roughness: 0.8, metalness: 0.05 });



// ── 지뢰(예전 C4, 사용자 확정 — "C4는 지뢰로 개편, 디자인은 바꿔줘, 스킨은 그대로") ──────────────────────────────
// 둥글납작한 대인 지뢰 — 올리브색 금속 몸통 위에 검은 압력판, 가운데 신관과 비스듬히 솟은 세 갈래 감지침, 옆을 두른 노란
// 식별 띠와 운반 고리. 바닥에 깔렸을 때 멀리서도 "밟으면 터지는 것"으로 읽히는 실루엣이 목표다. 스킨(공허 · 픽셀 · 사이버 ·
// 레트로)은 예전 모양 그대로다 — 기본 모양만 바뀐다.
const MINE_BODY = new THREE.MeshStandardMaterial({ color: 0x4e5532, roughness: 0.62, metalness: 0.35 });
const MINE_DARK = new THREE.MeshStandardMaterial({ color: 0x23262a, roughness: 0.5, metalness: 0.55 });
const MINE_BAND = new THREE.MeshStandardMaterial({ color: 0xd7b03a, roughness: 0.55, metalness: 0.2 });
const MINE_PRONG = new THREE.MeshStandardMaterial({ color: 0x9aa1a8, roughness: 0.32, metalness: 0.75 });

function buildLandmine(s = 1) {
  const g = new THREE.Group();
  // 몸통 — 아래가 넓고 위가 완만한 돔인 원반(세로축 회전체).
  const profile = [[0, 0], [0.148, 0], [0.153, 0.006], [0.153, 0.03], [0.146, 0.04], [0.118, 0.048], [0.066, 0.054], [0, 0.056]]
    .map(([r, y]) => new THREE.Vector2(r * s, y * s));
  g.add(new THREE.Mesh(new THREE.LatheGeometry(profile, 44), MINE_BODY));
  // 노란 식별 띠 — 몸통 옆을 한 바퀴 두른다. 그 위아래로 가는 홈.
  g.add(cyl(0.1545 * s, 0.1545 * s, 0.009 * s, MINE_BAND, { y: 0.018 * s, axis: "y", seg: 44, open: true }));
  for (const y of [0.008, 0.029]) {
    const groove = new THREE.Mesh(new THREE.TorusGeometry(0.1538 * s, 0.0022 * s, 6, 48), MINE_DARK);
    groove.rotation.x = Math.PI / 2;
    groove.position.y = y * s;
    g.add(groove);
  }
  // 돔 둘레의 볼트 여섯.
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
    g.add(cyl(0.007 * s, 0.007 * s, 0.007 * s, MINE_DARK, { x: Math.cos(a) * 0.104 * s, y: 0.05 * s, z: Math.sin(a) * 0.104 * s, axis: "y", seg: 6 }));
  }
  // 압력판 — 가운데 검은 원판과 금속 테.
  g.add(cyl(0.058 * s, 0.062 * s, 0.013 * s, MINE_DARK, { y: 0.06 * s, axis: "y", seg: 36 }));
  const lip = new THREE.Mesh(new THREE.TorusGeometry(0.06 * s, 0.003 * s, 6, 40), MINE_PRONG);
  lip.rotation.x = Math.PI / 2;
  lip.position.y = 0.067 * s;
  g.add(lip);
  // 신관 — 압력판 가운데의 짧은 기둥과 붉은 안전 마개.
  g.add(cyl(0.016 * s, 0.019 * s, 0.018 * s, MINE_PRONG, { y: 0.076 * s, axis: "y", seg: 16 }));
  g.add(cyl(0.012 * s, 0.014 * s, 0.006 * s, C4_WIRE_RED, { y: 0.088 * s, axis: "y", seg: 16 }));
  // 세 갈래 감지침 — 신관에서 바깥으로 비스듬히 솟는다.
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const prong = cyl(0.0028 * s, 0.0036 * s, 0.042 * s, MINE_PRONG, { axis: "y", seg: 6 });
    prong.position.set(Math.cos(a) * 0.013 * s, 0.1 * s, Math.sin(a) * 0.013 * s);
    prong.rotation.set(Math.sin(a) * 0.38, 0, -Math.cos(a) * 0.38);
    g.add(prong);
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.0042 * s, 8, 6), MINE_PRONG);
    tip.position.set(Math.cos(a) * 0.021 * s, 0.12 * s, Math.sin(a) * 0.021 * s);
    g.add(tip);
  }
  // 운반 고리 — 한쪽 옆에서 바깥으로 누운 반원 손잡이.
  const handle = new THREE.Group();
  const loop = new THREE.Mesh(new THREE.TorusGeometry(0.03 * s, 0.0045 * s, 6, 16, Math.PI), MINE_DARK);
  loop.rotation.x = -Math.PI / 2;
  handle.add(loop);
  handle.position.set(0.15 * s, 0.022 * s, 0);
  handle.rotation.y = -Math.PI / 2;
  g.add(handle);
  // 경고등 — 몸통 위 가장자리의 작은 등. 작동 전에는 빠르게, 작동하면 느리게 깜빡인다(main.js의 updateC4).
  const light = new THREE.Mesh(new THREE.SphereGeometry(0.011 * s, 12, 10), new THREE.MeshStandardMaterial({
    color: 0x3a0a0a, emissive: 0xff2a22, emissiveIntensity: 2.2, roughness: 0.25, metalness: 0.1,
  }));
  light.position.set(-0.098 * s, 0.05 * s, 0.072 * s);
  g.add(light);
  return { group: g, light };
}

// 바닥에 설치된 C4 — main.js의 placeC4가 쓴다. 경고등 재질은 개체마다 복제한다 —
// 공유하면 깔아 둔 여러 개가 한꺼번에 깜빡인다.
// C4의 "공허 폭발" 스킨 — 흑요석 판 두 장 사이의 기둥 안에 검은 구슬을 가둔 장치. 터질 때가 가까우면 구슬이 부푼다.
function buildVoidBomb(s = 1) {
  const g = new THREE.Group();
  const plate = (y, h) => {
    g.add(roundedBox(0.3 * s, h * s, 0.19 * s, 0.012 * s, VOID_SHELL, 0, y * s, 0, "x"));
    g.add(box(0.304 * s, 0.0045 * s, 0.194 * s, VOID_GLOW, 0, y * s, 0));
  };
  plate(0.025, 0.05);
  plate(0.185, 0.04);
  for (const x of [-0.125, 0.125]) {
    for (const z of [-0.07, 0.07]) {
      const post = cyl(0.012 * s, 0.015 * s, 0.13 * s, VOID_TRIM, { x: x * s, y: 0.105 * s, z: z * s, axis: "y", seg: 6 });
      g.add(post);
      g.add(cyl(0.0034 * s, 0.0034 * s, 0.1 * s, VOID_GLOW, { x: x * s * 1.13, y: 0.105 * s, z: z * s * 1.2, axis: "y", seg: 5 }));
    }
  }
  const orb = voidOrb(0.056 * s);
  orb.group.position.set(0, 0.105 * s, 0);
  g.add(orb.group);

  // 기폭 장치 — 윗판의 납작한 상자 + 경고등. 경고등은 일반 C4처럼 깜빡인다(main.js의 updateC4).
  g.add(roundedBox(0.12 * s, 0.03 * s, 0.09 * s, 0.008 * s, VOID_TRIM, 0.055 * s, 0.218 * s, 0, "x"));
  const lightMat = new THREE.MeshStandardMaterial({
    color: 0x24103c, emissive: 0xb45cff, emissiveIntensity: 2.2, roughness: 0.25, metalness: 0.1,
  });
  const light = new THREE.Mesh(new THREE.SphereGeometry(0.017 * s, 12, 10), lightMat);
  light.position.set(-0.07 * s, 0.218 * s, 0.03 * s);
  g.add(light);
  g.add(cyl(0.022 * s, 0.024 * s, 0.024 * s, VOID_TRIM, { x: -0.07 * s, y: 0.205 * s, z: 0.03 * s, axis: "y", seg: 8 }));
  // 위로 뻗은 세 갈래 발톱 — 실루엣으로 일반 C4와 구분된다.
  const dark = new THREE.Color(0x2e2547);
  const lit = new THREE.Color(0xd6a4ff);
  for (const [x, z] of [[-0.12, -0.06], [0.0, -0.075], [0.12, -0.06]]) {
    const at = (px, py, pz) => new THREE.Vector3(px * s, py * s, pz * s);
    const curve = new THREE.CatmullRomCurve3([
      at(x, 0.2, z), at(x * 1.15, 0.27, z - 0.012), at(x * 0.9, 0.33, z + 0.006), at(x * 0.55, 0.36, z + 0.04),
    ]);
    const geo = taperedSweep(curve, (t) => 0.0098 * s * (1 - t) + 0.001 * s, (t, c) => c.copy(dark).lerp(lit, t * t), 16, 6);
    g.add(new THREE.Mesh(geo, VOID_CLAW));
  }
  return { group: g, light, orb };
}

// C4의 "픽셀 C4" 스킨 — 도트로 쌓은 붉은 폭약 다발과 위의 디지털 타이머. 경고등도 네모난 큐브다.
// C4의 "사이버 C4" 스킨(신성, 사용자 요청 — "사이버 C4는 신성") — 탄소 판 사이에 네온 회로를 넣은 전자 폭약이다. 위에는 남은 시간을
// 보여 주는 홀로그램 숫자가 떠 있고, 둘레로 빛 고리가 돈다. 놓으면 터질 때가 가까울수록 네온이 청록에서 자홍으로 달아오르고 고리가
// 빨라진다. 터지면 불길 대신 네온 고리와 데이터 조각이 번지는 전자 폭발이 난다(explosionFx.js의 cyberBlast). 피해는 C4와 같다.
// 칸 글자를 띄우는 홀로그램 — 어디서 봐도 나를 본다. 글이 바뀔 때만 다시 그린다.
function pixelHolo() {
  const canvas = document.createElement("canvas");
  canvas.width = 96;
  canvas.height = 40;
  const ctx = canvas.getContext("2d");
  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  let shown = "";
  const show = (text, color) => {
    const key = text + color;
    if (key === shown) return;
    shown = key;
    ctx.clearRect(0, 0, 96, 40);
    ctx.fillStyle = "rgba(47,243,255,0.1)";
    ctx.fillRect(0, 0, 96, 40);
    pixelText(ctx, text, Math.round((96 - pixelTextWidth(text, 4)) / 2), 10, 4, color);
    ctx.fillStyle = "rgba(0,0,0,0.4)"; // 주사선
    for (let y = 1; y < 40; y += 3) ctx.fillRect(0, y, 96, 1);
    tex.needsUpdate = true;
  };
  return { sprite, show };
}

// 윗판의 회로 기판 — 모든 사이버 C4가 한 장을 같이 쓴다.
let cyberBoardTex = null;
function cyberBoard() {
  if (cyberBoardTex) return cyberBoardTex;
  const canvas = document.createElement("canvas");
  canvas.width = 340;
  canvas.height = 192;
  const c = canvas.getContext("2d");
  c.fillStyle = "#0a0d18";
  c.fillRect(0, 0, 340, 192);
  c.strokeStyle = "#1c2438";
  c.lineWidth = 1;
  for (let x = 0; x < 340; x += 20) c.strokeRect(x + 0.5, 0.5, 20, 191);
  for (let y = 0; y < 192; y += 20) c.strokeRect(0.5, y + 0.5, 339, 20);
  const trace = (color, width, points) => {
    c.strokeStyle = color;
    c.lineWidth = width;
    c.shadowColor = color;
    c.shadowBlur = 10;
    c.lineJoin = "round";
    c.beginPath();
    points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.stroke();
    c.fillStyle = color;
    for (const [x, y] of [points[0], points[points.length - 1]]) c.fillRect(x - 5, y - 5, 10, 10);
  };
  trace("#2ff3ff", 4, [[14, 40], [80, 40], [110, 70], [130, 70]]);
  trace("#2ff3ff", 4, [[14, 150], [70, 150], [110, 112], [130, 112]]);
  trace("#2ff3ff", 3, [[210, 70], [250, 70], [280, 34], [326, 34]]);
  trace("#ff2fb4", 4, [[210, 112], [262, 112], [290, 150], [326, 150]]);
  trace("#ff2fb4", 3, [[52, 96], [130, 96]]);
  trace("#ff2fb4", 3, [[210, 92], [326, 92]]);
  trace("#2ff3ff", 3, [[170, 14], [170, 54]]);
  trace("#ff2fb4", 3, [[170, 178], [170, 138]]);
  c.shadowBlur = 0;
  cyberBoardTex = new THREE.CanvasTexture(canvas);
  cyberBoardTex.colorSpace = THREE.SRGBColorSpace;
  cyberBoardTex.anisotropy = 4;
  return cyberBoardTex;
}
function buildCyberBomb(s = 1) {
  const g = new THREE.Group();
  const neon = CYBER_CYAN.clone(); // 개체마다 복제 — 놓인 것이 여럿이어도 각자 달아오른다
  const COOL = new THREE.Color(0x2ff3ff);
  const HOT = new THREE.Color(0xff2fb4);
  // 판 둘 사이에 빛나는 회로층.
  for (const y of [0.024, 0.104]) g.add(roundedBox(0.3 * s, 0.044 * s, 0.17 * s, 0.01 * s, CYBER_SHELL, 0, y * s, 0, "x"));
  g.add(box(0.286 * s, 0.036 * s, 0.158 * s, CYBER_PLATE, 0, 0.064 * s, 0));
  for (const z of [-0.08, 0.08]) g.add(box(0.29 * s, 0.009 * s, 0.003 * s, neon, 0, 0.064 * s, z * s));
  for (const x of [-0.144, 0.144]) g.add(box(0.003 * s, 0.009 * s, 0.16 * s, neon, x * s, 0.064 * s, 0));
  // 윗판의 회로 기판.
  const board = new THREE.Mesh(new THREE.BoxGeometry(0.276 * s, 0.002 * s, 0.15 * s), [
    CYBER_PLATE, CYBER_PLATE, new THREE.MeshBasicMaterial({ map: cyberBoard() }), CYBER_PLATE, CYBER_PLATE, CYBER_PLATE,
  ]);
  const top = 0.126 * s + 0.005; // 윗판 겉면 — roundedBox의 베벨은 s와 무관하게 5mm다
  board.position.y = top + 0.0008 * s;
  g.add(board);
  g.add(cyl(0.03 * s, 0.036 * s, 0.012 * s, CYBER_PLATE, { y: top + 0.008 * s, axis: "y", seg: 24 })); // 투사기
  g.add(cyl(0.02 * s, 0.026 * s, 0.004 * s, neon, { y: top + 0.016 * s, axis: "y", seg: 24 }));
  // 앞면의 LED 사슬 — 빛이 한 칸씩 달린다.
  const leds = Array.from({ length: 7 }, (_, i) => {
    const led = box(0.012 * s, 0.006 * s, 0.002 * s, neon, (-0.06 + i * 0.02) * s, 0.104 * s, 0.085 * s + 0.0055);
    g.add(led);
    return led;
  });
  // 경고등 — 네온 사각. main.js가 밝기로 깜빡인다.
  const lightMat = new THREE.MeshStandardMaterial({ color: 0x3a0a2a, emissive: 0xff2fb4, emissiveIntensity: 2.2, roughness: 0.25 });
  const light = new THREE.Mesh(new THREE.BoxGeometry(0.018 * s, 0.008 * s, 0.018 * s), lightMat);
  light.position.set(-0.122 * s, top + 0.004 * s, 0.056 * s);
  g.add(light);

  // 도는 빛 고리 둘 + 떠 있는 데이터 조각.
  const halo = new THREE.Group();
  halo.position.y = 0.185 * s;
  const ringA = new THREE.Group(); // 기울임은 고리 안쪽이 아니라 바깥 무리에 건다 — ring()이 눕히는 데 rotation.x를 쓴다
  const ringB = new THREE.Group();
  ringA.add(ring(0.104 * s, 0.002 * s, neon, { axis: "y", seg: 48, tubeSeg: 5 }));
  ringB.add(ring(0.08 * s, 0.0015 * s, CYBER_PINK, { axis: "y", seg: 40, tubeSeg: 5 }));
  halo.add(ringA, ringB);
  const bits = Array.from({ length: 8 }, (_, i) => {
    const bit = box(0.007 * s, 0.007 * s, 0.007 * s, i % 3 === 0 ? CYBER_PINK : neon, 0, 0, 0);
    bit.userData.a = (i / 8) * Math.PI * 2;
    halo.add(bit);
    return bit;
  });
  g.add(halo);

  // 홀로그램 숫자 — 어디서 봐도 정면을 본다.
  const panel = pixelHolo();
  const holo = panel.sprite;
  const showText = panel.show;
  holo.position.y = 0.26 * s;
  holo.scale.set(0.2 * s, 0.083 * s, 1);
  g.add(holo);
  showText("ARM", "#2ff3ff");

  let t = 0;
  function spin(dt, heat) {
    t += dt;
    const speed = 1.2 + heat * 7;
    ringA.rotation.y += dt * speed;
    ringB.rotation.y -= dt * speed * 1.4;
    ringA.rotation.x = 0.16 * Math.sin(t * 1.4);
    ringB.rotation.z = 0.2 * Math.sin(t * 1.1);
    bits.forEach((bit, i) => {
      const a = bit.userData.a + t * (0.8 + heat * 4);
      bit.position.set(Math.cos(a) * 0.09 * s, Math.sin(t * 2.4 + i) * 0.014 * s, Math.sin(a) * 0.09 * s);
    });
    holo.material.opacity = 0.82 + Math.sin(t * 31) * 0.1 * (Math.sin(t * 3) > 0.7 ? 1 : 0.2); // 가끔 지직거린다
    const lit = heat > 0.65 ? -1 : Math.floor(t * (9 + heat * 16)) % leds.length;
    leds.forEach((led, i) => { led.visible = lit < 0 || i === lit; });
  }
  return {
    group: g,
    light,
    animate: (dt) => spin(dt, 0),
    reset() {
      neon.color.copy(COOL);
      showText("ARM", "#2ff3ff");
    },
  };
}
function buildPixelBomb(s = 1) {
  const g = new THREE.Group();
  const size = 0.02 * s;
  for (const [art, width] of [[PIXEL_C4_ART, 0.17 * s], [PIXEL_C4_TOP, 0.07 * s]]) {
    const block = pixelBlock(art, { size, width, top: size * 9.5, rear: size * 7 });
    block.rotation.y = Math.PI / 2; // 칸이 좌우로 놓인다 — 납작하고 긴 C4 모양
    g.add(block);
  }
  const lightMat = new THREE.MeshStandardMaterial({
    color: 0x3a0a0a, emissive: 0xff2a22, emissiveIntensity: 2.2, roughness: 0.4,
  });
  const light = new THREE.Mesh(new THREE.BoxGeometry(size * 1.4, size * 1.4, size * 1.4), lightMat);
  light.position.set(size * 3, size * 7, 0);
  g.add(light);
  return { group: g, light };
}

export function buildC4WorldMesh(skin = null) {
  // 지뢰는 터질 때까지 남은 시간이 없다(밟히면 터진다) — 스킨은 기다리는 동안의 움직임(idle)만 돈다.
  if (skin === "retroBomb") {
    const { group, light, animate } = buildRetroBomb(3.2);
    group.userData.light = light;
    group.userData.idle = animate;
    return group;
  }
  if (skin === "cyberBomb") {
    const { group, light, animate } = buildCyberBomb(3.2);
    group.userData.light = light;
    group.userData.idle = animate;
    return group;
  }
  if (skin === "pixelBomb") {
    const { group, light } = buildPixelBomb(3.2);
    group.userData.light = light;
    return group;
  }
  if (skin === "voidBomb") {
    const { group, light, orb } = buildVoidBomb(3.2);
    group.userData.light = light;
    group.userData.idle = (dt) => orb.animate(dt);
    return group;
  }
  // 기본 지뢰 — 바닥에서 멀리서도 보이게 스킨보다 크게 깐다(지름 약 1.5).
  const { group, light } = buildLandmine(5);
  group.userData.light = light;
  return group;
}

// 손에 드는 C4 — 메디킷과 같은 "두 손으로 든 장비" 구성이다.
function holdC4(block) {
  const g = new THREE.Group();
  block.position.set(0, -0.14, -0.1);
  block.rotation.y = -0.3;
  g.add(block);
  g.add(makeHand(0.15, -0.13, 0.02, 0.2));
  g.add(makeHand(-0.13, -0.11, -0.12, 0.26));
  return g;
}
// 손에 든 지뢰 — 윗면(압력판 · 감지침)이 보이게 앞으로 기울여 두 손으로 받친다.
function holdMine(mine) {
  const g = new THREE.Group();
  mine.position.set(0, -0.06, -0.12);
  mine.rotation.set(0.24, -0.35, 0);
  g.add(mine);
  g.add(makeHand(0.16, -0.07, -0.03, 0.2));
  g.add(makeHand(-0.15, -0.05, -0.16, 0.26));
  return g;
}
function makeC4() {
  return { group: holdMine(buildLandmine(1).group), muzzleZ: null };
}
function makePixelBomb() {
  return { group: holdC4(buildPixelBomb(1).group), muzzleZ: null };
}
// 스프링의 "공허 스프링" 스킨(영웅, 사용자 요청) — 코일이 흑요석 나선이고 그 틈으로 보라색 빛이 흐르며, 끝에 작은 공허 구슬이 맺혀 있다. 쓰면 코일이 눌렸다가
// 튕겨 나오고 구슬에서 고리가 번진다. 쥐는 자리·효과는 스프링과 같다.
function makeVoidSpring() {
  const g = new THREE.Group();
  const turns = 4;
  const r = 0.045;
  const length = 0.22;
  const steps = turns * 12;
  const points = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const angle = t * turns * Math.PI * 2;
    points.push(new THREE.Vector3(Math.cos(angle) * r, Math.sin(angle) * r, -t * length));
  }
  const curve = new THREE.CatmullRomCurve3(points);
  const coil = new THREE.Group();
  coil.position.z = -0.08;
  coil.add(new THREE.Mesh(new THREE.TubeGeometry(curve, steps * 2, 0.0125, 6, false), VOID_SHELL));
  const seam = new THREE.Mesh(new THREE.TubeGeometry(curve, steps * 2, 0.0028, 5, false), VOID_GLOW); // 코일 바깥의 빛줄기
  seam.scale.set(1.3, 1.3, 1);
  coil.add(seam);
  g.add(coil);
  const rod = cyl(0.009, 0.009, 0.26, VOID_TRIM, { z: -0.19, seg: 8 });
  g.add(rod);

  g.add(cyl(0.06, 0.06, 0.02, VOID_SHELL, { z: -0.08, seg: 8 }));
  g.add(ring(0.057, 0.0034, VOID_GLOW, { z: -0.07, seg: 8, tubeSeg: 6 }));
  g.add(cyl(0.03, 0.034, 0.05, VOID_TRIM, { z: -0.04, seg: 8 }));
  for (let i = 0; i < 3; i++) g.add(ring(0.035, 0.0026, VOID_GLOW, { z: -0.055 + i * 0.018, seg: 8, tubeSeg: 5 }));

  const top = new THREE.Group();
  top.position.z = -0.33;
  top.add(cyl(0.03, 0.022, 0.018, VOID_TRIM, { seg: 8 }));
  const dark = new THREE.Color(0x2e2547);
  const lit = new THREE.Color(0xd6a4ff);
  for (const deg of [90, 210, 330]) {
    const a = (deg * Math.PI) / 180;
    const at = (radius, z) => new THREE.Vector3(Math.cos(a) * radius, Math.sin(a) * radius, z);
    const claw = new THREE.CatmullRomCurve3([at(0.024, 0), at(0.04, -0.03), at(0.034, -0.06), at(0.014, -0.08)]);
    top.add(new THREE.Mesh(taperedSweep(claw, (t) => 0.0062 * (1 - t) + 0.0008, (t, c) => c.copy(dark).lerp(lit, t * t), 12, 6), VOID_CLAW));
  }
  const orb = voidOrb(0.02);
  orb.group.position.z = -0.046;
  top.add(orb.group);
  g.add(top);

  g.add(makeHand(0, -0.03, -0.02, 0.12));

  const wave = fxRing(g, 0xe6ccff, 0.88);
  const wisps = voidWisps(g, 4, (out, t, seed) => {
    out.set(Math.sin(seed + t * 4) * 0.03, Math.cos(seed + t * 3) * 0.03, -0.37 - t * 0.05);
  });
  let press = 1;
  function onRelease() { press = 0; }
  function reset() {
    press = 1;
    coil.scale.z = 1;
    top.position.z = -0.33;
    wave.visible = false;
  }
  function animate(dt) {
    orb.animate(dt);
    wisps(dt);
    if (press >= 1) return;
    press = Math.min(1, press + dt / 0.42);
    // 눌렸다가(0.3까지) 넘치게 튕겨 나온 뒤 제자리로 떨린다.
    const squash = press < 0.3 ? 1 - (press / 0.3) * 0.5 : 1 + Math.sin((press - 0.3) * 14) * (1 - press) * 0.4;
    coil.scale.z = squash;
    top.position.z = -0.08 - 0.25 * squash;
    const out = fxRamp(press, 0.3, 1);
    wave.visible = out > 0 && out < 1;
    wave.position.set(0, 0, top.position.z - 0.05 - out * 0.1);
    wave.scale.setScalar(0.03 + (1 - (1 - out) ** 2) * 0.18);
    wave.material.opacity = (1 - out) * 0.85;
  }
  return { group: g, muzzleZ: null, flashColor: 0xc98bff, onRelease, animate, reset };
}

// C4의 "레트로 C4" 스킨(희귀, 사용자 요청) — 옛날 시한폭탄. 붉은 다이너마이트 여섯 개를 가죽끈으로 묶고 위에 태엽 자명종을 얹었다. 놓으면 자명종 바늘이 돌고
// "똑딱" 소리가 나며, 터지기 직전에 종이 떤다. 터지는 모습과 피해는 C4와 같다.
function buildRetroBomb(s = 1) {
  const g = new THREE.Group();
  const paper = new THREE.MeshStandardMaterial({ color: 0xa8281e, roughness: 0.72, metalness: 0 });
  const paperDark = new THREE.MeshStandardMaterial({ color: 0x7c1a14, roughness: 0.8 });
  const fuse = new THREE.MeshStandardMaterial({ color: 0xcdb98e, roughness: 0.9 });
  const leather = new THREE.MeshStandardMaterial({ color: 0x4a2c16, roughness: 0.74 });
  const face = new THREE.MeshStandardMaterial({ color: 0xf1e6cc, roughness: 0.5 });
  for (let row = 0; row < 2; row++) {
    for (let i = 0; i < (row ? 2 : 3); i++) {
      const y = (0.042 + row * 0.072) * s;
      const z = (i - (row ? 0.5 : 1)) * 0.074 * s;
      g.add(cyl(0.037 * s, 0.037 * s, 0.3 * s, paper, { y, z, axis: "x", seg: 18 }));
      for (const x of [-0.152, 0.152]) g.add(cyl(0.0375 * s, 0.0375 * s, 0.006 * s, paperDark, { x: x * s, y, z, axis: "x", seg: 18 }));
      g.add(cyl(0.0048 * s, 0.0048 * s, 0.022 * s, fuse, { x: -0.164 * s, y, z, axis: "x", seg: 8 }));
    }
  }
  for (const x of [-0.08, 0.08]) { // 묶은 가죽끈 + 황동 고리
    g.add(box(0.03 * s, 0.158 * s, 0.232 * s, leather, x * s, 0.08 * s, 0));
    g.add(box(0.02 * s, 0.018 * s, 0.006 * s, BRASS, x * s, 0.08 * s, 0.118 * s));
  }

  // 자명종 — 쌍종 태엽 시계.
  const clock = new THREE.Group();
  clock.position.set(0.02 * s, 0.2 * s, 0.004 * s);
  clock.rotation.x = -0.32;
  clock.add(cyl(0.056 * s, 0.056 * s, 0.03 * s, BRASS, { seg: 32 }));
  clock.add(cyl(0.05 * s, 0.05 * s, 0.002 * s, face, { z: 0.0155 * s, seg: 32 }));
  clock.add(ring(0.052 * s, 0.003 * s, BRASS, { z: 0.016 * s, seg: 32, tubeSeg: 6 }));
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    clock.add(box(0.0024 * s, (i % 3 ? 0.005 : 0.009) * s, 0.001 * s, DARK, Math.sin(a) * 0.042 * s, Math.cos(a) * 0.042 * s, 0.0172 * s).rotateZ(-a));
  }
  const hand = (length, width) => {
    const pivot = new THREE.Group();
    pivot.position.z = 0.0182 * s;
    pivot.add(box(width * s, length * s, 0.0012 * s, DARK, 0, (length / 2) * s, 0));
    clock.add(pivot);
    return pivot;
  };
  const minute = hand(0.036, 0.0028);
  const second = hand(0.042, 0.0014);
  second.children[0].material = new THREE.MeshStandardMaterial({ color: 0xc02a1e, roughness: 0.5 });
  clock.add(cyl(0.0034 * s, 0.0034 * s, 0.003 * s, BRASS, { z: 0.019 * s, seg: 12 }));
  const bells = new THREE.Group();
  for (const side of [-1, 1]) {
    const bell = new THREE.Mesh(new THREE.SphereGeometry(0.024 * s, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), BRASS);
    bell.position.set(side * 0.03 * s, 0.056 * s, 0);
    bell.rotation.z = -side * 0.5;
    bells.add(bell);
  }
  bells.add(box(0.004 * s, 0.024 * s, 0.004 * s, BRASS, 0, 0.066 * s, 0));
  clock.add(bells);
  for (const side of [-1, 1]) clock.add(box(0.008 * s, 0.03 * s, 0.008 * s, BRASS, side * 0.034 * s, -0.056 * s, 0));
  // 경고등 — 시계 옆의 작은 전구. main.js가 밝기로 깜빡인다.
  const lightMat = new THREE.MeshStandardMaterial({ color: 0x3a0a08, emissive: 0xff3a1e, emissiveIntensity: 2, roughness: 0.3 });
  const light = new THREE.Mesh(new THREE.SphereGeometry(0.0095 * s, 10, 8), lightMat);
  light.position.set(-0.1 * s, 0.17 * s, 0.03 * s);
  g.add(light);
  g.add(clock);
  // 시계로 가는 전선.
  const wire = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.1 * s, 0.16 * s, 0.03 * s), new THREE.Vector3(-0.09 * s, 0.13 * s, 0.09 * s), new THREE.Vector3(-0.03 * s, 0.17 * s, 0.05 * s),
  ]);
  g.add(new THREE.Mesh(new THREE.TubeGeometry(wire, 12, 0.0022 * s, 5, false), new THREE.MeshStandardMaterial({ color: 0xb8301e, roughness: 0.6 })));

  let t = 0;
  const spin = (dt, heat) => {
    t += dt;
    second.rotation.z = -Math.floor(t * (1 + heat * 5)) * (Math.PI / 30); // 초침은 끊어 간다
    minute.rotation.z = -t * 0.3;
    bells.position.x = heat > 0.7 ? Math.sin(t * 90) * 0.0016 * s : 0; // 터지기 직전에 종이 떤다
  };
  return {
    group: g,
    light,
    animate: (dt) => spin(dt, 0),
  };
}
function makeRetroBomb() {
  const { group: block, animate } = buildRetroBomb(1);
  return { group: holdC4(block), muzzleZ: null, animate };
}
function makeCyberBomb() {
  const { group: block, animate, reset } = buildCyberBomb(1);
  return { group: holdC4(block), muzzleZ: null, animate, reset };
}
function makeVoidBomb() {
  const { group: block, orb } = buildVoidBomb(1);
  return { group: holdC4(block), muzzleZ: null, animate: orb.animate };
}

// "이동속도를 +15로 만들어 준다"(0. 설계/5. 아이템/총기류/3. 3번 슬롯 (유틸리티).md
// "워혼") — 입에 대고 부는 굽은 뿔피리 모양으로 총·칼과 뚜렷이 구분되는 실루엣을 준다.
// 카람빗처럼 Shape+Extrude로 정확한 2D 윤곽을 그리는 대신, 지점 몇 개만 찍으면 나머지는
// three.js가 매끈하게 이어주는 CatmullRomCurve3 + TubeGeometry를 썼다 — 좌표를 일일이
// 맞대응시켜야 하는 방식보다 다루기 쉽고 예측한 대로 나온다. 황동 띠 여러 겹과 마우스피스,
// 나팔 테두리, 어깨에 걸치는 가죽끈을 더해 장식된 뿔피리처럼 보이게 했다.
function makeWarhorn() {
  const g = new THREE.Group();
  const hornMat = new THREE.MeshStandardMaterial({ color: 0xb8862f, roughness: 0.3, metalness: 0.8 });
  const bandMat = new THREE.MeshStandardMaterial({ color: 0x4a3520, roughness: 0.85 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0xd8b05a, roughness: 0.2, metalness: 0.92 });

  // 손에 쥔 마우스피스 쪽(p0)에서 시작해 위·앞으로 둥글게 말아 올라가 나팔(p3)로 벌어진다.
  const p0 = new THREE.Vector3(0, -0.03, 0.10);
  const p1 = new THREE.Vector3(0, 0.02, -0.05);
  const p2 = new THREE.Vector3(0, 0.10, -0.20);
  const p3 = new THREE.Vector3(0, 0.14, -0.32);
  const curve = new THREE.CatmullRomCurve3([p0, p1, p2, p3]);

  const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 28, 0.026, 12, false), hornMat);
  g.add(tube);

  // 가죽으로 감은 손잡이 띠 + 장식 황동 띠 — 곡선을 감싸도록 접선 방향에 맞춰 돌린다.
  for (const [t, mat, r] of [[0.22, bandMat, 0.033], [0.45, trimMat, 0.031], [0.68, trimMat, 0.03]]) {
    const band = new THREE.Mesh(new THREE.TorusGeometry(r, 0.011, 8, 16), mat);
    band.position.copy(curve.getPointAt(t));
    band.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), curve.getTangentAt(t));
    g.add(band);
  }

  // 마우스피스 — 손 쪽 끝에 입을 대는 작은 나팔.
  const mouthDir = curve.getTangentAt(0).negate();
  const mouth = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.03, 0.03, 20), trimMat);
  mouth.position.copy(p0).addScaledVector(mouthDir, 0.015);
  mouth.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), mouthDir);
  g.add(mouth);

  // 나팔처럼 벌어지는 끝부분 — 좁은 쪽이 관에 이어지고 넓은 쪽이 곡선 접선 방향으로 더 나간다.
  const bellDir = curve.getTangentAt(1);
  const bellLen = 0.09;
  const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.03, bellLen, 24, 1, true), hornMat);
  bell.position.copy(p3).addScaledVector(bellDir, bellLen / 2);
  bell.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), bellDir);
  g.add(bell);

  // 나팔 테두리 — 잘린 원통 끝이 종이처럼 얇아 보이지 않게 황동 테를 두른다.
  const trim = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.008, 10, 20), trimMat);
  trim.position.copy(p3).addScaledVector(bellDir, bellLen);
  trim.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), bellDir);
  g.add(trim);

  // 어깨에 걸치는 가죽끈 — 마우스피스 쪽과 나팔 쪽을 잇는다.
  const strap = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.02, -0.03, 0.1),
    new THREE.Vector3(0.07, 0.0, -0.08),
    new THREE.Vector3(0.05, 0.1, -0.26),
  ]);
  g.add(new THREE.Mesh(new THREE.TubeGeometry(strap, 16, 0.006, 12, false), bandMat));

  g.add(makeHand(0, -0.06, 0.09, 0.1)); // 마우스피스 쪽을 쥔 손
  return { group: g, muzzleZ: null }; // 총이 아니라 총구 화염 없음
}

// 워혼의 "스피커폰" 스킨 — 시위 현장의 확성기. 쓰면 나팔에서 음파 고리가 퍼진다.
function makeSpeakerphone() {
  const g = new THREE.Group();
  const horn = new THREE.Group();
  horn.position.set(0, 0.03, 0);
  horn.rotation.x = 0.1; // 입에 대는 쪽이 살짝 낮다
  g.add(horn);
  horn.add(lathe([
    [0.125, -0.3], [0.118, -0.28], [0.1, -0.215], [0.076, -0.13], [0.052, -0.05], [0.04, 0.01], [0.038, 0.08],
    [0.034, 0.1, true], [0.024, 0.1, true], [0.024, 0.13], [0.018, 0.14], [0, 0.14],
  ], PHONE_WHITE));
  horn.add(lathe([[0.1265, -0.306], [0.13, -0.3, true], [0.124, -0.27, true], [0.118, -0.27]], PHONE_RED)); // 앞 테두리
  horn.add(lathe([[0.0845, -0.15], [0.087, -0.15, true], [0.072, -0.11, true], [0.069, -0.11]], PHONE_RED)); // 빨간 띠
  horn.add(lathe([[0, -0.155], [0.05, -0.18], [0.1, -0.26], [0.122, -0.302]], SMOKE_DARK)); // 나팔 속
  const plug = new THREE.Mesh(new THREE.SphereGeometry(0.026, 14, 10), SMOKE_DARK); // 가운데 위상 플러그
  plug.scale.z = 1.5;
  plug.position.z = -0.18;
  horn.add(plug);
  horn.add(roundedBox(0.062, 0.05, 0.11, 0.012, PHONE_WHITE, 0, -0.04, 0.03)); // 전지 칸
  horn.add(box(0.02, 0.01, 0.03, CROSS_RED, 0, 0.0, 0.05).translateY(0.042)); // 전원 표시등
  horn.add(cyl(0.02, 0.02, 0.004, RUBBER, { z: 0.14, seg: 20 })); // 뒤쪽 마이크 망
  horn.add(ring(0.021, 0.0028, PHONE_RED, { z: 0.14, seg: 20 }));
  g.add(triggerGroup(BLUED, 0, -0.07, 0.015));
  g.add(pistolGrip(SMOKE_DARK, 0, -0.12, 0.05, { tilt: 0.25 }));
  const cord = new THREE.CatmullRomCurve3(Array.from({ length: 40 }, (_, i) => {
    const t = i / 39;
    const a = t * Math.PI * 12;
    return new THREE.Vector3(0.05 + Math.cos(a) * 0.012, -0.05 + Math.sin(a) * 0.012 - t * 0.1, 0.08 - t * 0.22);
  }));
  g.add(new THREE.Mesh(new THREE.TubeGeometry(cord, 120, 0.0028, 6, false), RUBBER)); // 나선 코드
  g.add(makeHand(0, -0.11, 0.05, 0.25));

  // 음파 고리 셋 — 쓰는 순간부터 차례로 앞으로 퍼지며 사라진다.
  const rings = [];
  for (let i = 0; i < 3; i++) {
    const mat = PHONE_RING.clone();
    const mesh = new THREE.Mesh(new THREE.RingGeometry(0.92, 1, 48), mat);
    mesh.visible = false;
    mesh.userData.reloadProp = true;
    horn.add(mesh);
    rings.push({ mesh, mat, delay: i * 0.12 });
  }
  let useT = -1;
  function onRelease() { useT = 0; }
  function animate(dt) {
    if (useT < 0) return;
    useT += dt;
    let alive = false;
    for (const r of rings) {
      const k = (useT - r.delay) / 0.5;
      r.mesh.visible = k > 0 && k < 1;
      if (k < 1) alive = true;
      if (!r.mesh.visible) continue;
      r.mesh.position.z = -0.3 - k * 0.5;
      r.mesh.scale.setScalar(0.13 + k * 0.28);
      r.mat.opacity = 0.7 * (1 - k);
    }
    if (!alive) useT = -1;
  }
  return { group: g, muzzleZ: null, onRelease, animate };
}

// 페인트볼 건의 "픽셀 페인트볼 건" 스킨(신성, 사용자 요청 — "페이트볼 건은 픽셀 페인트볼 건은 신성") — 치수와 손 자리는
// 페인트볼 건 그대로이고, 전부 칸으로 쌓았다. 네모난 유리 호퍼에 칸 페인트가 쌓여 있고, 몸통 옆 무지개 눈금이 남은 탄을
// 보여 준다. 쏘면 호퍼의 칸이 한 번 튀고 포구에서 그 발의 색 칸이 터진다. 재장전은 페인트볼 건의 동작 위에, 통에서 칸이
// 쏟아져 호퍼와 눈금이 한 칸씩 차는 연출이 얹힌다.
const PIXEL_GLASS = new THREE.MeshStandardMaterial({ color: 0x9fdcff, transparent: true, opacity: 0.24, roughness: 0.2, depthWrite: false });
const PIXEL_PAINT_DARK = new THREE.MeshStandardMaterial({ color: PIXEL_COLORS.D, roughness: 0.6 });
const PIXEL_PAINT_PINK = new THREE.MeshStandardMaterial({ color: PIXEL_COLORS.A, roughness: 0.55 });
const PIXEL_PAINT_OFF = new THREE.Color(0x1d2240);

function makePixelPaintball() {
  const g = new THREE.Group();
  const size = 0.0125;
  const bore = -0.005;
  g.add(pixelBlock(PIXEL_PAINT_BODY, { size, width: 0.086, top: 0.05, rear: 0.07 }));
  g.add(pixelBlock(PIXEL_PAINT_BARREL, { size, round: true, top: bore + 2 * size, rear: -0.225 }));
  g.add(pixelBlock(PIXEL_PAINT_GRIP, { size, width: 0.05, top: -0.05, rear: 0.11 }));
  g.add(pixelBlock(PIXEL_PAINT_TANK, { size, round: true, top: -0.058, rear: 0.34 }));
  const tipMat = new THREE.MeshBasicMaterial({ color: ARCADE_HUES[0] }); // 포구 띠 — 다음 발의 색
  const tip = box(0.05, 0.05, 0.022, tipMat, 0, bore, -0.54);
  g.add(tip);
  g.add(box(0.04, 0.022, 0.026, PIXEL_PAINT_DARK, 0, 0.052, -0.22)); // 가늠쇠

  // 호퍼 — 왼쪽 옆, 살짝 바깥으로 눕혔다(페인트볼 건과 같은 이유로 조준선을 가리지 않는다).
  const hopper = new THREE.Group();
  hopper.add(box(0.08, 0.12, 0.08, PIXEL_GLASS, 0, 0.078, 0));
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) hopper.add(box(0.01, 0.13, 0.01, PIXEL_PAINT_DARK, x * 0.04, 0.078, z * 0.04));
  hopper.add(box(0.09, 0.0125, 0.09, PIXEL_PAINT_DARK, 0, 0.014, 0));
  hopper.add(box(0.04, 0.03, 0.04, PIXEL_PAINT_DARK, 0, -0.008, 0));
  const lid = new THREE.Group();
  lid.position.set(-0.046, 0.144, 0);
  lid.add(box(0.092, 0.0105, 0.092, PIXEL_PAINT_PINK, 0.046, -0.002, 0));
  lid.add(box(0.04, 0.0105, 0.04, PIXEL_PAINT_DARK, 0.046, 0.008, 0));
  hopper.add(lid);
  const balls = [];
  for (let layer = 0; layer < 3; layer++) {
    for (let i = 0; i < 4; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: ARCADE_HUES[(layer * 3 + i * 2) % 8] });
      const ball = new THREE.Mesh(new THREE.BoxGeometry(0.0245, 0.0245, 0.0245), mat);
      ball.position.set(((i & 1) * 2 - 1) * 0.0155, 0.036 + layer * 0.028, ((i >> 1) * 2 - 1) * 0.0155);
      ball.userData.restY = ball.position.y;
      hopper.add(ball);
      balls.push(ball);
    }
  }
  hopper.position.set(-0.112, 0.056, -0.06);
  hopper.rotation.z = 0.36;
  g.add(hopper);
  g.add(box(0.07, 0.026, 0.026, PIXEL_PAINT_DARK, -0.066, 0.05, -0.06)); // 급탄 목

  // 무지개 눈금 — 몸통 왼쪽 옆, 칸 하나가 한 발이다. 탄 수가 바뀔 때만 다시 칠한다.
  const GAUGE = WEAPONS.paintballGun.reloadChunk;
  const gauge = new THREE.InstancedMesh(new THREE.BoxGeometry(0.004, 0.0105, 0.0105), new THREE.MeshBasicMaterial(), GAUGE);
  for (let i = 0; i < GAUGE; i++) gauge.setMatrixAt(i, new THREE.Matrix4().makeTranslation(-0.0445, 0.0065, 0.04 - i * 0.0125 - 0.03));
  g.add(gauge);

  g.add(makeHand(0, -0.09, 0.06, 0.3));
  const support = makeHand(0, -0.07, -0.26, 0.1);
  g.add(support);
  const sight = bracketSight({ y: 0.078, z: -0.1 });
  g.add(sight.group);

  // 재장전 소품 — 칸 페인트가 든 네모난 통. 쏟아지는 칸은 load가 움직인다.
  const pod = new THREE.Group();
  pod.add(box(0.05, 0.12, 0.05, PIXEL_GLASS, 0, 0, 0));
  pod.add(box(0.054, 0.0125, 0.054, PIXEL_PAINT_PINK, 0, -0.064, 0));
  for (let i = 0; i < 4; i++) {
    pod.add(new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.024, 0.024), new THREE.MeshBasicMaterial({ color: ARCADE_HUES[i * 2] })));
    pod.children[pod.children.length - 1].position.set(0, -0.042 + i * 0.027, 0);
  }
  reloadProp(pod);
  g.add(pod);
  const hopperTop = new THREE.Vector3(0, 0.14, 0).applyEuler(hopper.rotation).add(hopper.position);
  const makeChip = (i) => {
    const chip = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: ARCADE_HUES[i % 8] }));
    chip.visible = false;
    chip.userData.reloadProp = true;
    chip.userData.vel = new THREE.Vector3();
    chip.userData.life = 0;
    g.add(chip);
    return chip;
  };
  const stream = Array.from({ length: 10 }, (_, i) => makeChip(i)); // 통에서 호퍼로 쏟아지는 칸
  const spray = Array.from({ length: 10 }, (_, i) => makeChip(i)); // 포구에서 터지는 칸

  let t = 0;
  let ammo = -1;
  let shownAmmo = -2;
  let hue = 0;
  let hop = 0;
  let sweep = 1; // 꺼낼 때 눈금이 앞으로 훑고 지나간다
  let refilling = false;
  const off = new THREE.Color();
  function paintGauge(lit) {
    for (let i = 0; i < GAUGE; i++) gauge.setColorAt(i, i < lit ? off.set(ARCADE_HUES[i % 8]) : PIXEL_PAINT_OFF);
    gauge.instanceColor.needsUpdate = true;
  }
  paintGauge(GAUGE);
  const FILL_FROM = 0.62;
  const FILL_TO = 0.8;
  function fillEvents(from, to, fired) {
    for (let i = 0; i < 6; i++) {
      const at = FILL_FROM + ((FILL_TO - FILL_FROM) * i) / 6;
      if (at > from && at <= to) fired.push(`paintFill${i}`);
    }
  }
  function load(p) {
    refilling = true;
    const a = fxRamp(p, FILL_FROM, FILL_TO);
    stream.forEach((chip, i) => {
      chip.visible = a > 0 && a < 1;
      if (!chip.visible) return;
      const k = (a * 3 + i * 0.1) % 1;
      const step = Math.floor(k * 6) / 6; // 칸으로 끊겨 떨어진다
      chip.scale.setScalar(0.014);
      chip.position.set(
        hopperTop.x + 0.03 * (1 - step) + (i % 3 - 1) * 0.008,
        hopperTop.y + 0.05 * (1 - step) + 0.02,
        hopperTop.z + (i % 2 ? 0.01 : -0.01),
      );
    });
    paintGauge(a > 0 ? Math.round(ammo + (GAUGE - ammo) * a) : Math.max(0, ammo));
    shownAmmo = -2;
  }
  function endLoad() {
    refilling = false;
    for (const chip of stream) chip.visible = false;
    shownAmmo = -2;
  }

  const model = {
    sight: sight.eye, group: g, muzzleZ: -0.54, flashColor: ARCADE_HUES[0],
    setAmmo(n) { ammo = n; },
    onDraw() { sweep = 0; },
    onRelease() {
      hop = 1;
      const color = ARCADE_HUES[hue];
      hue = (hue + 1) % ARCADE_HUES.length;
      tipMat.color.set(ARCADE_HUES[hue]);
      spray.forEach((chip, i) => {
        const a = (i / spray.length) * Math.PI * 2;
        chip.material.color.set(color);
        chip.scale.setScalar(0.007 + (i % 3) * 0.0035);
        chip.position.set(Math.cos(a) * 0.02, bore + Math.sin(a) * 0.02, -0.56);
        chip.userData.vel.set(Math.cos(a) * 0.46, Math.sin(a) * 0.46, -0.9 - (i % 4) * 0.3);
        chip.userData.life = 0.26 + (i % 3) * 0.05;
        chip.visible = true;
      });
    },
    animate(dt) {
      t += dt;
      hop = Math.max(0, hop - dt * 5);
      const step = Math.floor(hop * 3) / 3; // 호퍼의 칸은 칸 단위로만 튄다
      balls.forEach((ball, i) => { ball.position.y = ball.userData.restY + step * (0.008 + (i % 3) * 0.004); });
      for (const chip of spray) {
        const u = chip.userData;
        if (u.life <= 0) continue;
        u.life -= dt;
        chip.visible = u.life > 0;
        chip.position.addScaledVector(u.vel, dt);
      }
      if (refilling) return;
      if (sweep < 1) {
        sweep = Math.min(1, sweep + dt / 0.4);
        paintGauge(Math.ceil(GAUGE * sweep));
        shownAmmo = -2;
      } else if (ammo !== shownAmmo && ammo >= 0) {
        shownAmmo = ammo;
        paintGauge(ammo);
      }
    },
    reset() {
      endLoad();
      hop = 0;
      for (const chip of spray) {
        chip.userData.life = 0;
        chip.visible = false;
      }
    },
    reload: {
      style: "hopper", support, lid, lidOpen: 1.9, balls, pod, above: hopperTop.toArray(),
      lidHand: [hopperTop.x + 0.03, hopperTop.y + 0.045, hopperTop.z], lidHandRot: [0.5, -1.3, 3.14],
      podInHand: [-0.04, -0.03, 0.0], pourHandOffset: [-0.03, 0.0, 0.0], podHandRot: [0.5, -1.3, 0],
      charge: load, endCharge: endLoad, moreEvents: fillEvents,
    },
  };
  return model;
}

// 워혼의 "에너지 드링크" 스킨(영웅, 사용자 요청 — "워혼 스킨으로는 에너지 드링크 영웅 스킨") — 손에 쥔 캔이다. 쓰면 따개를
// "칙" 따고, 입으로 가져가 세 모금 마신 뒤 내려온다. 효과는 워혼과 같고, 버프가 도는 동안 캔의 번개가 번쩍이며
// 전기 칸이 캔 둘레를 돈다.
const ENERGY_USE = 1.2;
const CAN_METAL = new THREE.MeshStandardMaterial({ color: 0xc9d1d8, roughness: 0.28, metalness: 0.85 });
function energyLabel() {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 256;
  const c = canvas.getContext("2d");
  const base = c.createLinearGradient(0, 0, 0, 256);
  base.addColorStop(0, "#0a0f1f");
  base.addColorStop(0.6, "#10162e");
  base.addColorStop(1, "#050810");
  c.fillStyle = base;
  c.fillRect(0, 0, 512, 256);
  c.strokeStyle = "rgba(182,255,46,0.2)"; // 비스듬한 빠른 줄
  c.lineWidth = 10;
  for (let x = -256; x < 512; x += 46) {
    c.beginPath();
    c.moveTo(x, 256);
    c.lineTo(x + 180, 0);
    c.stroke();
  }
  const bolt = (ox) => {
    c.beginPath();
    for (const [i, [x, y]] of [[62, 6], [18, 118], [50, 118], [26, 250], [106, 92], [68, 92], [100, 6]].entries()) {
      c[i ? "lineTo" : "moveTo"](ox + x, y);
    }
    c.closePath();
    c.shadowColor = "#b6ff2e";
    c.shadowBlur = 22;
    c.fillStyle = "#d8ff4a";
    c.fill();
    c.shadowBlur = 0;
    c.lineWidth = 4;
    c.strokeStyle = "#f7ffd0";
    c.stroke();
  };
  bolt(20);
  bolt(276);
  c.textAlign = "center";
  c.font = '900 38px "Arial Black", Arial, sans-serif';
  for (const x of [190, 446]) {
    c.fillStyle = "#ffffff";
    c.fillText("DUELS", x, 100);
    c.fillStyle = "#b6ff2e";
    c.fillText("ENERGY", x, 150);
    c.font = '700 20px Arial, sans-serif';
    c.fillStyle = "#8fa3c8";
    c.fillText("MAX CHARGE", x, 184);
    c.font = '900 38px "Arial Black", Arial, sans-serif';
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}
function makeEnergyDrink() {
  const g = new THREE.Group();
  const holder = new THREE.Group(); // 손과 캔을 함께 움직인다
  holder.position.set(-0.02, 0.05, 0.02);
  holder.rotation.y = 0;
  g.add(holder);
  const can = new THREE.Group();
  holder.add(can);
  const tex = energyLabel();
  const label = new THREE.MeshStandardMaterial({
    map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 0.3, roughness: 0.32, metalness: 0.5,
  });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.165, 40, 1, true), label);
  can.add(body);
  can.add(cyl(0.031, 0.038, 0.015, CAN_METAL, { y: 0.09, axis: "y", seg: 40 }));
  can.add(cyl(0.038, 0.03, 0.013, CAN_METAL, { y: -0.089, axis: "y", seg: 40 }));
  can.add(ring(0.0305, 0.0023, CAN_METAL, { y: 0.0985, axis: "y", seg: 30, tubeSeg: 8 }));
  can.add(cyl(0.029, 0.029, 0.002, CAN_METAL, { y: 0.0965, axis: "y", seg: 30 }));
  const mouth = box(0.016, 0.001, 0.021, ARCADE_BLACK, 0, 0.0978, -0.012); // 따고 나면 보이는 입구
  mouth.visible = false;
  mouth.userData.reloadProp = true;
  can.add(mouth);
  const tab = new THREE.Group(); // 뒤쪽 경첩으로 들린다
  tab.position.set(0, 0.0982, 0.004);
  tab.add(box(0.014, 0.0016, 0.03, CAN_METAL, 0, 0, -0.008));
  tab.add(ring(0.0052, 0.0014, CAN_METAL, { y: 0.0004, z: 0.0035, axis: "y", seg: 12, tubeSeg: 6 }));
  can.add(tab);

  // 물방울 — 차가운 캔.
  const drops = new THREE.InstancedMesh(
    new THREE.SphereGeometry(1, 6, 5),
    new THREE.MeshStandardMaterial({ color: 0xdff4ff, roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.75 }),
    34,
  );
  {
    const m = new THREE.Matrix4();
    let seed = 7;
    const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 34; i++) {
      const a = rand() * Math.PI * 2;
      const s = 0.0011 + rand() * 0.0013;
      m.makeScale(s, s * 1.4, s).setPosition(Math.cos(a) * 0.0385, -0.075 + rand() * 0.15, Math.sin(a) * 0.0385);
      drops.setMatrixAt(i, m);
    }
  }
  can.add(drops);

  // 쥔 손 — 캔을 뒤에서 감싼다.
  const hand = makeHand(0.012, -0.05, 0.052, 0);
  holder.add(hand);

  const foam = Array.from({ length: 10 }, () => { // 딸 때 솟는 거품
    const puff = new THREE.Mesh(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshBasicMaterial({ color: 0xf0fff0, transparent: true, depthWrite: false }));
    puff.visible = false;
    puff.userData.reloadProp = true;
    can.add(puff);
    return puff;
  });
  const sparks = Array.from({ length: 8 }, (_, i) => { // 버프 동안 캔 둘레를 도는 전기 칸
    const spark = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.005, 0.005), new THREE.MeshBasicMaterial({ color: i % 2 ? 0xd8ff4a : 0x9ff8ff }));
    spark.visible = false;
    spark.userData.reloadProp = true;
    can.add(spark);
    return spark;
  });

  let t = 0;
  let useT = -1;
  let boost = 0;
  const rest = holder.position.clone();
  // 입 앞 — 마실 때는 윗면이 입 쪽으로 내려가고 바닥이 앞으로 들리므로, 캔 옆면이 화면 가운데에 비스듬히 보인다.
  const lip = new THREE.Vector3(-0.21, 0.05, 0.16);
  function pose(k, tilt) {
    holder.position.lerpVectors(rest, lip, k);
    holder.rotation.set(tilt * 2.05, tilt * -0.28, tilt * 0.1);
  }
  function onRelease() {
    useT = 0;
    boost = WEAPONS.warhorn.speedBoost.duration;
    mouth.visible = false;
    tab.rotation.x = 0;
  }
  function animate(dt) {
    t += dt;
    if (boost > 0) {
      boost = Math.max(0, boost - dt);
      const fading = Math.min(1, boost);
      label.emissiveIntensity = 0.3 + (0.6 + Math.max(0, Math.sin(t * 17)) * 0.9) * fading;
      sparks.forEach((spark, i) => {
        const a = t * 6 + i * 2.4;
        spark.visible = fading > 0.05 && Math.floor(t * 18 + i) % 3 !== 0;
        spark.position.set(Math.cos(a) * 0.05, -0.07 + ((i * 0.13 + t * 0.7) % 1) * 0.15, Math.sin(a) * 0.05);
      });
    } else {
      label.emissiveIntensity = 0.3;
      for (const spark of sparks) spark.visible = false;
    }
    if (useT < 0) return;
    useT += dt;
    const a = useT / ENERGY_USE;
    if (a >= 1) {
      useT = -1;
      pose(0, 0);
      for (const puff of foam) puff.visible = false;
      return;
    }
    const opened = smoothRamp(a, 0.02, 0.1);
    tab.rotation.x = opened * (1 - smoothRamp(a, 0.1, 0.16)) * 1.3;
    mouth.visible = a > 0.07;
    const up = smoothRamp(a, 0.16, 0.4) * (1 - smoothRamp(a, 0.8, 1));
    const gulp = a > 0.42 && a < 0.8 ? Math.abs(Math.sin((a - 0.42) * Math.PI * 7.9)) * 0.04 : 0; // 세 모금
    pose(up, up * (1 + gulp));
    foam.forEach((puff, i) => {
      const k = fxRamp(a, 0.05 + i * 0.012, 0.3 + i * 0.012);
      puff.visible = k > 0 && k < 1;
      if (!puff.visible) return;
      puff.position.set(Math.sin(i * 2.3) * 0.012 * (1 + k), 0.1 + k * 0.05 * (1 + (i % 3) * 0.5), -0.012 + Math.cos(i * 1.7) * 0.012);
      puff.scale.setScalar(0.006 + (1 - k) * 0.005);
      puff.material.opacity = (1 - k) * 0.9;
    });
  }
  function reset() {
    useT = -1;
    pose(0, 0);
    for (const puff of foam) puff.visible = false;
  }
  return { group: g, muzzleZ: null, onRelease, animate, reset };
}

// 곡선을 따라 굵기가 변하는 관 — TubeGeometry는 굵기가 일정해서 뿔처럼 끝으로 갈수록 굵어지는 모양을 못 만든다.
// radius(t)와 color(t, 색)는 t(0~1, 곡선의 시작~끝)마다 불린다.
function taperedSweep(curve, radius, color, segments = 64, sides = 16) {
  const frames = curve.computeFrenetFrames(segments, false);
  const position = [];
  const colors = [];
  const index = [];
  const point = new THREE.Vector3();
  const c = new THREE.Color();
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    curve.getPointAt(t, point);
    const r = radius(t);
    color(t, c);
    for (let j = 0; j <= sides; j++) {
      const a = (j / sides) * Math.PI * 2;
      const cos = Math.cos(a) * r;
      const sin = Math.sin(a) * r;
      position.push(
        point.x + frames.normals[i].x * cos + frames.binormals[i].x * sin,
        point.y + frames.normals[i].y * cos + frames.binormals[i].y * sin,
        point.z + frames.normals[i].z * cos + frames.binormals[i].z * sin,
      );
      colors.push(c.r, c.g, c.b);
      if (i < segments && j < sides) {
        const p = i * (sides + 1) + j;
        const q = p + sides + 1;
        index.push(p, p + 1, q, p + 1, q + 1, q);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(index);
  geo.computeVertexNormals();
  return geo;
}

// 워혼의 "뿔" 스킨 — 금속 나팔이 아니라 짐승의 뿔을 그대로 깎은 뿔피리. 입 쪽 끝은 짙고 넓은 쪽으로 갈수록
// 상아색으로 밝아지며, 표면에 나이테 같은 마디가 있다. 쥐는 자리는 워혼과 같다.
function makeBeastHorn() {
  const g = new THREE.Group();
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.04, 0.12),
    new THREE.Vector3(0.012, -0.04, 0.0),
    new THREE.Vector3(0.032, 0.0, -0.13),
    new THREE.Vector3(0.03, 0.09, -0.25),
    new THREE.Vector3(0.0, 0.2, -0.31),
  ]);
  const radius = (t) => 0.017 + 0.078 * Math.pow(t, 1.5) + 0.0024 * Math.sin(t * 74) * (1 - t * 0.4);
  const dark = new THREE.Color(0x3a281a);
  const ivory = new THREE.Color(0xeadbb8);
  const shade = new THREE.Color(0x8c6f4e);
  g.add(new THREE.Mesh(taperedSweep(curve, radius, (t, c) => {
    c.copy(dark).lerp(ivory, Math.min(1, Math.pow(t, 0.75) * 1.25));
    c.lerp(shade, Math.max(0, Math.sin(t * 74)) * 0.32);
  }), HORN_BODY));

  const addRing = (t, r, tube, mat) => {
    const band = new THREE.Mesh(new THREE.TorusGeometry(r, tube, 10, 32), mat);
    band.position.copy(curve.getPointAt(t));
    band.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), curve.getTangentAt(t));
    g.add(band);
    return band;
  };
  addRing(1, radius(1), 0.0075, HORN_GOLD); // 금테
  addRing(0.93, radius(0.93) + 0.002, 0.0035, HORN_GOLD);
  addRing(0.46, radius(0.46) + 0.002, 0.0055, HORN_GOLD);
  addRing(0.2, radius(0.2) + 0.002, 0.0085, HORN_LEATHER); // 손잡이 가죽끈
  addRing(0.24, radius(0.24) + 0.002, 0.0085, HORN_LEATHER);
  addRing(0.28, radius(0.28) + 0.002, 0.0085, HORN_LEATHER);
  // 넓은 끝 속 — 어두운 구멍.
  const mouthEnd = new THREE.Mesh(new THREE.CircleGeometry(radius(1) - 0.002, 28), HORN_INNER);
  mouthEnd.position.copy(curve.getPointAt(0.995));
  mouthEnd.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), curve.getTangentAt(1));
  g.add(mouthEnd);
  // 입 대는 끝.
  const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.024, 0.03, 18), HORN_GOLD);
  tip.position.copy(curve.getPointAt(0)).addScaledVector(curve.getTangentAt(0), -0.012);
  tip.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), curve.getTangentAt(0).negate());
  g.add(tip);
  // 어깨끈.
  const strap = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.012, -0.03, 0.09),
    new THREE.Vector3(0.09, 0.0, -0.08),
    new THREE.Vector3(0.05, 0.13, -0.28),
  ]);
  g.add(new THREE.Mesh(new THREE.TubeGeometry(strap, 16, 0.006, 8, false), HORN_LEATHER));
  g.add(makeHand(0, -0.06, 0.09, 0.1));
  return { group: g, muzzleZ: null };
}

// "점프력을 더 올려준다"(0. 설계/5. 아이템/총기류/3. 3번 슬롯 (유틸리티).md "스프링") —
// 감긴 코일 자체의 실루엣으로 한눈에 알아볼 수 있게, 워혼과 같은 CatmullRomCurve3 +
// TubeGeometry 기법을 나선형 점 목록으로 확장해 썼다. 총구 방향(-Z)을 코일이 감기는
// 축으로 그대로 써서 별도 회전 없이 앞을 향한다. 파란색(사용자 확정)이고, 끝(먼 쪽)의
// 뚜껑은 뺐다(사용자 확정) — 코일이 그대로 열려 있는 채로 끝난다. 손잡이 쪽 캡만 남아
// 코일이 손에서 시작되는 지점을 잡아 준다. 코일 안으로 지나가는 피스톤 축과 손잡이 쪽
// 고무 손잡이를 더해 "눌러 쓰는 장비"로 보이게 했다.
function makeSpring() {
  const g = new THREE.Group();
  const springMat = new THREE.MeshStandardMaterial({ color: 0x2f6fe0, roughness: 0.22, metalness: 0.9 });
  const springDark = new THREE.MeshStandardMaterial({ color: 0x1d4a9c, roughness: 0.35, metalness: 0.8 });

  const turns = 4;
  const r = 0.045;
  const length = 0.22;
  const steps = turns * 12;
  const points = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const angle = t * turns * Math.PI * 2;
    points.push(new THREE.Vector3(Math.cos(angle) * r, Math.sin(angle) * r, -0.08 - t * length));
  }
  const coil = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), steps, 0.013, 10, false), springMat);
  g.add(coil);

  // 코일 속을 지나는 피스톤 축 — 빈 나선만 있으면 "감긴 철사"로만 보인다.
  g.add(cyl(0.012, 0.012, 0.26, STEEL, { z: -0.19, seg: 14 }));
  g.add(cyl(0.02, 0.02, 0.016, springDark, { z: -0.31, seg: 16 }));

  const backCap = cyl(r + 0.015, r + 0.015, 0.02, springMat, { z: -0.08, seg: 20 });
  g.add(backCap);
  g.add(ring(r + 0.012, 0.007, springDark, { z: -0.072, seg: 20 }));
  g.add(cyl(0.03, 0.034, 0.05, RUBBER, { z: -0.04, seg: 18 })); // 손이 쥐는 고무 손잡이
  for (let i = 0; i < 3; i++) g.add(ring(0.035, 0.005, DARK, { z: -0.055 + i * 0.018, seg: 16 }));

  g.add(makeHand(0, -0.03, -0.02, 0.12)); // 뒤쪽 캡 근처를 쥔 손
  return { group: g, muzzleZ: null }; // 근접/이동기 무기라 총구 화염 없음
}

// 무기 id(스킨 id 포함) → 그 무기 모델을 새로 만드는 함수. 1인칭 뷰모델(createViewmodel)과
// 무기 상점의 3D 미리보기(src/weaponPreview.js)가 같은 맵을 읽어 각자 자기 씬에 쓸 인스턴스를
// 따로 만든다 — three.js 객체 하나를 두 씬이 공유할 수 없어서(부모가 하나뿐이다) 인스턴스가
// 아니라 "만드는 법"을 공유한다. 덕분에 상점에서 본 생김새가 실제로 손에 드는 생김새와 늘 같다.
//
// 수류탄은 아직 전용 3D 모델이 없어 주먹 모델을 대체로 쓴다 — 전용 모델은 추후 교체 대상이다.
// 나머지 총은 각자 생김새로 뭘 하는 무기인지 알 수 있는 전용 모델을 만들었다.
// 스프링의 "캔디 스프링" 스킨 — 코일이 분홍·흰색 줄무늬의 지팡이 사탕이고, 끝에 소용돌이 막대사탕이 붙어 있다.
// 쓰면 코일이 눌렸다가 튕겨 나온다. 쥐는 자리는 스프링과 같다.
// 스프링의 "픽셀 스프링" 스킨 — 코일이 칸으로 끊긴 나선이고 끝에 눈 달린 별이 달렸다. 튕길 때도 칸 단위로 움직인다.
function makePixelSpring() {
  const g = new THREE.Group();
  const size = 0.0125;
  const cells = pixelHelix({ turns: 4, radius: 4, length: 18 });
  const coilMesh = new THREE.InstancedMesh(
    new THREE.BoxGeometry(size, size, size),
    new THREE.MeshStandardMaterial({ roughness: 0.62, metalness: 0.04 }),
    cells.length,
  );
  const m = new THREE.Matrix4();
  const color = new THREE.Color();
  cells.forEach(({ x, y, z, key }, i) => {
    coilMesh.setMatrixAt(i, m.makeTranslation(x * size, y * size, -z * size));
    coilMesh.setColorAt(i, color.set(PIXEL_COLORS[key]).multiplyScalar((x + y + z) % 2 ? 1 : 0.9));
  });
  const coil = new THREE.Group();
  coil.position.z = -0.08;
  coil.add(coilMesh);
  g.add(coil);
  g.add(box(0.012, 0.012, 0.26, PIXEL_METAL, 0, 0, -0.19)); // 코일 속 막대

  g.add(pixelBlock(PIXEL_SPRING_BASE, { size: 0.012, round: true, top: 4 * 0.012, rear: 0.02 }));

  // 끝의 별 — 그림을 세워 나를 보게 한다(칸이 x, 줄이 y가 된다).
  const top = new THREE.Group();
  const cell = 0.0105;
  const star = pixelBlock(PIXEL_SPRING_STAR, { size: cell, width: 0.022, top: 5 * cell, rear: 5 * cell });
  star.rotation.y = -Math.PI / 2;
  top.add(star);
  top.position.z = -0.32;
  g.add(top);

  g.add(makeHand(0, -0.03, -0.02, 0.12));

  let t = 1;
  let time = 0;
  function onRelease() { t = 0; }
  function reset() {
    t = 1;
    coil.scale.z = 1;
    top.position.z = -0.32;
  }
  function animate(dt) {
    t = Math.min(1, t + dt / 0.6);
    time += dt;
    // 캔디 스프링과 같은 출렁임을 여섯 칸으로 끊는다.
    const k = t < 0.18 ? -(t / 0.18) * 0.42 : Math.sin((t - 0.18) * 16) * Math.exp(-(t - 0.18) * 6) * 0.5;
    const stepped = Math.round(k * 6) / 6;
    coil.scale.z = 1 + stepped;
    top.position.z = -0.08 - 0.24 * (1 + stepped);
    top.position.y = Math.floor(time * 3) % 2 ? cell : 0; // 쉴 때 별이 한 칸씩 통통 뛴다
  }
  return { group: g, muzzleZ: null, onRelease, animate, reset };
}

function makeCandySpring() {
  const g = new THREE.Group();
  const turns = 4;
  const r = 0.048;
  const length = 0.23;
  const steps = turns * 12;
  const points = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const angle = t * turns * Math.PI * 2;
    points.push(new THREE.Vector3(Math.cos(angle) * r, Math.sin(angle) * r, -t * length));
  }
  const tube = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 420, 0.0105, 12, false);
  const colors = [];
  const pink = new THREE.Color(0xff4f96);
  const white = new THREE.Color(0xfff6f2);
  const position = tube.getAttribute("position");
  const rows = 421;
  const sides = 13;
  for (let i = 0; i < position.count; i++) {
    const row = Math.floor(i / sides) / (rows - 1);
    const around = (i % sides) / (sides - 1);
    const c = (row * 36 + around) % 1 < 0.5 ? pink : white; // 코일을 비스듬히 도는 줄무늬
    colors.push(c.r, c.g, c.b);
  }
  tube.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  const coil = new THREE.Group();
  coil.position.z = -0.08;
  coil.add(new THREE.Mesh(tube, CANDY_STRIPE));
  g.add(coil);

  // 끝의 막대사탕 — 코일과 함께 앞뒤로 움직인다.
  const pop = new THREE.Group();
  pop.position.z = -0.32;
  const swirl = swirlTexture();
  const faceMat = new THREE.MeshStandardMaterial({ map: swirl, roughness: 0.24, metalness: 0.02 });
  pop.add(cyl(0.062, 0.062, 0.022, CANDY_PINK, { seg: 36 }));
  for (const side of [-1, 1]) {
    const face = new THREE.Mesh(new THREE.CircleGeometry(0.062, 36), faceMat);
    face.position.z = side * 0.0115;
    if (side > 0) face.rotation.y = Math.PI;
    else face.rotation.y = 0;
    pop.add(face);
  }
  pop.add(ring(0.062, 0.004, CANDY_WHITE, { seg: 40 }));
  g.add(pop);

  g.add(cyl(0.012, 0.012, 0.26, CANDY_WHITE, { z: -0.19, seg: 14 })); // 코일 속 막대
  g.add(cyl(0.06, 0.06, 0.02, CANDY_MINT, { z: -0.08, seg: 24 }));
  g.add(ring(0.058, 0.007, CANDY_LEMON, { z: -0.072, seg: 24 }));
  g.add(cyl(0.03, 0.034, 0.05, CANDY_GRAPE, { z: -0.04, seg: 18 }));
  for (let i = 0; i < 3; i++) g.add(ring(0.035, 0.0045, CANDY_WHITE, { z: -0.055 + i * 0.018, seg: 16 }));
  g.add(makeHand(0, -0.03, -0.02, 0.12));

  let t = 1;
  function onRelease() { t = 0; }
  function reset() {
    t = 1;
    coil.scale.z = 1;
    pop.position.z = -0.32;
  }
  function animate(dt) {
    t = Math.min(1, t + dt / 0.6);
    // 눌렸다가(앞 2할) 튕겨 나가며 출렁이다 잦아든다.
    const k = t < 0.18 ? -(t / 0.18) * 0.42 : Math.sin((t - 0.18) * 16) * Math.exp(-(t - 0.18) * 6) * 0.5;
    coil.scale.z = 1 + k;
    pop.position.z = -0.08 - 0.24 * (1 + k);
  }
  return { group: g, muzzleZ: null, onRelease, animate, reset };
}

// 스프링의 "점프 부스터" 스킨 — 코일 대신 손에 쥐는 소형 추진기. 앞의 흡입구 팬이 돌고, 양옆 노즐이 뒤를 본다.
// 쓰면 불빛이 확 밝아지고 팬이 빨라졌다가 잦아든다. 쥐는 자리는 스프링과 같다.
function makeJumpBooster() {
  const g = new THREE.Group();
  // 몸통 — 앞이 넓은 흡입구, 가운데가 잘록하고 뒤로 모인다.
  g.add(lathe([
    [0.04, -0.33], [0.056, -0.33, true], [0.062, -0.32], [0.062, -0.285, true], [0.05, -0.28, true], [0.05, -0.26], [0.054, -0.23, true],
    [0.058, -0.225], [0.058, -0.13, true], [0.052, -0.125], [0.048, -0.1], [0.036, -0.08], [0, -0.075],
  ], BOOST_SHELL, { seg: 12 }));
  g.add(lathe([[0, -0.29], [0.052, -0.29, true], [0.052, -0.325], [0.056, -0.33]], BOOST_DARK, { seg: 28 })); // 흡입구 안
  g.add(ring(0.0625, 0.003, BOOST_ACCENT, { z: -0.302, seg: 30 }));
  // 가운데 빛나는 띠와 냉각 핀.
  g.add(ring(0.0505, 0.0026, BOOST_GLOW, { z: -0.268, seg: 30 }));
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + Math.PI / 12;
    const fin = box(0.0035, 0.014, 0.075, BOOST_DARK, Math.cos(a) * 0.063, Math.sin(a) * 0.063, -0.178);
    fin.rotation.z = a + Math.PI / 2;
    g.add(fin);
  }
  // 위쪽 출력 표시 + 경고 띠.
  g.add(roundedBox(0.03, 0.01, 0.08, 0.003, BOOST_DARK, 0, 0.066, -0.178));
  for (let i = 0; i < 5; i++) g.add(box(0.016, 0.003, 0.0085, BOOST_GLOW, 0, 0.0722, -0.146 - i * 0.0135));
  for (let i = 0; i < 6; i++) {
    g.add(box(0.012, 0.0026, 0.02, i % 2 ? BOOST_DARK : BOOST_ACCENT, -0.018 + i * 0.0072, 0.0335, -0.095 + 0.0).rotateX(-0.6));
  }

  // 흡입구 팬.
  const fan = new THREE.Group();
  fan.position.z = -0.312;
  for (let i = 0; i < 11; i++) {
    const blade = box(0.044, 0.0085, 0.002, BOOST_SHELL);
    blade.geometry.translate(0.025, 0, 0);
    blade.rotation.set(0.62, 0, (i / 11) * Math.PI * 2, "ZXY");
    fan.add(blade);
  }
  fan.add(cone(0.014, 0.02, BOOST_ACCENT, { z: -0.006, seg: 18 }));
  g.add(fan);

  // 양옆 노즐 — 지지대로 몸통에 물려 있고, 뒤로 벌어진 나팔 속이 빛난다.
  const coreMat = new THREE.MeshBasicMaterial({ color: 0x6fe6ff, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending });
  const plumes = [];
  for (const side of [-1, 1]) {
    const x = side * 0.092;
    g.add(roundedBox(0.04, 0.016, 0.06, 0.005, BOOST_DARK, side * 0.066, -0.006, -0.19));
    g.add(lathe([
      [0.012, -0.235], [0.021, -0.232], [0.024, -0.22], [0.024, -0.15, true], [0.026, -0.148], [0.034, -0.108, true], [0.036, -0.1],
    ], BOOST_SHELL, { x, y: -0.006, seg: 18 }));
    g.add(lathe([[0, -0.125], [0.016, -0.125], [0.033, -0.102]], BOOST_DARK, { x, y: -0.006, seg: 18 }));
    const glow = new THREE.Mesh(new THREE.CircleGeometry(0.016, 18), BOOST_GLOW);
    glow.position.set(x, -0.006, -0.124);
    g.add(glow);
    g.add(ring(0.0255, 0.0024, BOOST_ACCENT, { x, y: -0.006, z: -0.158, seg: 20 }));
    const plume = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.13, 14), coreMat);
    plume.rotation.x = Math.PI / 2;
    plume.position.set(x, -0.006, -0.05);
    plume.userData.reloadProp = true;
    plume.visible = false;
    g.add(plume);
    plumes.push(plume);
  }
  g.add(cyl(0.024, 0.028, 0.05, BOOST_DARK, { z: -0.05, seg: 18 }));
  g.add(cyl(0.03, 0.034, 0.05, RUBBER, { z: -0.02, seg: 18 }));
  for (let i = 0; i < 3; i++) g.add(ring(0.035, 0.0045, DARK, { z: -0.036 + i * 0.016, seg: 16 }));
  g.add(makeHand(0, -0.03, -0.02, 0.12));

  let power = 0;
  let spin = 0;
  function onRelease() { power = 1; }
  function reset() {
    power = 0;
    for (const p of plumes) p.visible = false;
  }
  function animate(dt) {
    power = Math.max(0, power - dt / 0.9);
    spin += dt * (5 + power * 60);
    fan.rotation.z = -spin;
    const lit = power > 0.02;
    for (const p of plumes) {
      p.visible = lit;
      p.scale.set(1, 0.6 + power * 1.4 * (0.85 + Math.random() * 0.3), 1);
    }
    coreMat.opacity = 0.25 + power * 0.65;
  }
  return { group: g, muzzleZ: null, onRelease, animate, reset };
}

// ── 스킨 다섯(사용자 요청 — "크리스탈 스프링 신성, 크리스탈 낫 레전드, 사이버 강력총 영웅, 레트로 미니건은 희긔, 픽셀 더블 핸드건은 영웅") ──

// 결정 조각 하나를 a에서 b로 눕힌다 — crystalPrism은 y축으로 자라므로 그 축을 a→b 방향으로 돌린다.
const _yAxis = new THREE.Vector3(0, 1, 0);
function prismAlong(mat, radius, a, b, seed, tip = radius * 1.6) {
  const dir = b.clone().sub(a);
  const mesh = new THREE.Mesh(crystalPrism(radius, dir.length(), tip, seed), mat);
  mesh.position.copy(a);
  mesh.quaternion.setFromUnitVectors(_yAxis, dir.normalize());
  return mesh;
}

// 늘 켜져 있는 부드러운 빛(상점 그림에도 남는다) — fxSprite는 재장전 소품이라 숨겨지고 상점에서 떼인다.
let softGlowTex = null;
function softGlow(color, size, opacity = 0.6) {
  softGlowTex ??= softPuffTexture();
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
    map: softGlowTex, color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  sprite.scale.setScalar(size);
  return sprite;
}

// 스프링의 "크리스탈 스프링" 스킨(신성) — 코일이 나선을 따라 이어 자란 결정 조각 서른여섯 개이고, 그 속을 빛줄기 하나가 감아 돈다.
// 끝에는 은 받침에 꽂힌 결정 꽃(가운데 큰 기둥 + 둘레 다섯)이 있고 은 고리가 그 둘레를 돈다. 뒤 캡은 새긴 육각 은판에 작은 결정이
// 바깥으로 돋았다. 쓰면 코일이 눌렸다 튕기며 결정이 달아오르고, 꽃 앞에서 빛 고리가 퍼지며 조각이 흩어진다. 꺼내면 결정이 뒤에서
// 앞으로 차례로 자라 꽃이 피어난다. 쥐는 자리는 스프링과 같다.
function makeCrystalSpring() {
  const heat = { uCrystalTime: { value: 0 }, uCrystalHeat: { value: 0 } };
  const crystal = crystalMaterial(heat, { color: 0x8fdcff, a: 0x3fd2ff, b: 0xa98bff, opacity: 0.64 });
  const violet = crystalMaterial(heat, { color: 0xd8b8ff, a: 0xc98bff, b: 0x62e6ff, opacity: 0.86 });
  const silver = crystalSilver();
  const steel = crystalSteel();
  const etched = crystalEtched();
  const core = CRYSTAL_CORE.clone();
  const g = new THREE.Group();

  // 코일 — 원점이 뒤 캡이라 눌리면 앞쪽(−z)으로 줄었다 늘어난다.
  const coil = new THREE.Group();
  coil.position.z = -0.08;
  const TURNS = 4;
  const R = 0.046;
  const LEN = 0.22;
  const helix = (t) => new THREE.Vector3(Math.cos(t * TURNS * Math.PI * 2) * R, Math.sin(t * TURNS * Math.PI * 2) * R, -t * LEN);
  const shards = [];
  const COUNT = 36;
  for (let i = 0; i < COUNT; i++) {
    const a = helix(i / COUNT);
    const b = helix((i + 1.18) / COUNT); // 조금 길게 — 이웃 조각과 겹쳐 이음매가 끊기지 않는다
    const mesh = prismAlong(i % 5 === 4 ? violet : crystal, 0.0108, a, b, i + 1, 0.008);
    coil.add(mesh);
    shards.push(mesh);
  }
  const thread = [];
  for (let i = 0; i <= 96; i++) thread.push(helix(i / 96));
  coil.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(thread), 160, 0.0026, 5, false), core));
  g.add(coil);

  // 코일 속 축 — 빛나는 심에 은 깃 넷.
  g.add(cyl(0.0055, 0.0055, 0.26, core, { z: -0.19, seg: 8 }));
  for (let i = 0; i < 4; i++) g.add(cyl(0.0095, 0.0095, 0.006, silver, { z: -0.11 - i * 0.055, seg: 6 }));

  // 뒤 캡 + 손잡이 — 새긴 육각 은판, 테두리 은 고리, 바깥으로 돋은 작은 결정 여섯.
  g.add(cyl(0.062, 0.062, 0.02, etched, { z: -0.08, seg: 6 }));
  g.add(ring(0.061, 0.0042, silver, { z: -0.0695, seg: 6, tubeSeg: 5 }));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
    const from = new THREE.Vector3(Math.cos(a) * 0.05, Math.sin(a) * 0.05, -0.084);
    const to = new THREE.Vector3(Math.cos(a) * 0.084, Math.sin(a) * 0.084, -0.094);
    g.add(prismAlong(i % 2 ? violet : crystal, 0.0062, from, to, 40 + i));
  }
  g.add(cyl(0.03, 0.034, 0.05, steel, { z: -0.04, seg: 6 }));
  for (let i = 0; i < 3; i++) g.add(ring(0.0345, 0.0028, silver, { z: -0.055 + i * 0.018, seg: 6, tubeSeg: 4 }));
  for (const sx of [-1, 1]) g.add(box(0.0016, 0.034, 0.002, core, sx * 0.031, 0, -0.04));

  // 끝의 결정 꽃 — 코일과 함께 앞뒤로 움직인다.
  const top = new THREE.Group();
  top.position.z = -0.33;
  const bloom = new THREE.Group(); // 꺼낼 때 피어난다
  top.add(bloom);
  bloom.add(cyl(0.028, 0.02, 0.018, silver, { seg: 6 }));
  bloom.add(ring(0.029, 0.0026, core, { z: -0.009, seg: 6, tubeSeg: 4 }));
  const petals = [];
  const center = prismAlong(crystal, 0.017, new THREE.Vector3(0, 0, -0.006), new THREE.Vector3(0, 0, -0.088), 70, 0.026);
  bloom.add(center);
  petals.push(center);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.3;
    const from = new THREE.Vector3(Math.cos(a) * 0.012, Math.sin(a) * 0.012, -0.008);
    const to = new THREE.Vector3(Math.cos(a) * 0.05, Math.sin(a) * 0.05, -0.058);
    const petal = prismAlong(i % 2 ? violet : crystal, 0.0105, from, to, 80 + i, 0.014);
    bloom.add(petal);
    petals.push(petal);
  }
  const halo = new THREE.Group(); // 꽃 둘레를 비스듬히 도는 은 고리
  halo.position.z = -0.045;
  halo.add(ring(0.062, 0.0018, silver, { seg: 40, tubeSeg: 5 }));
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const bead = new THREE.Mesh(crystalPrism(0.004, 0.012, 0.005, 90 + i), violet);
    bead.position.set(Math.cos(a) * 0.062, Math.sin(a) * 0.062, 0);
    bead.rotation.z = a - Math.PI / 2;
    halo.add(bead);
  }
  halo.rotation.x = 0.5;
  top.add(halo);
  const bloomGlow = softGlow(0x9fe6ff, 0.13, 0.42);
  bloomGlow.position.z = -0.05;
  top.add(bloomGlow);
  g.add(top);

  g.add(makeHand(0, -0.03, -0.02, 0.12));

  // 쓸 때의 빛 고리 + 흩어지는 조각.
  const wave = fxRing(g, 0xbff4ff, 0.9);
  const burst = Array.from({ length: 8 }, (_, i) => {
    const piece = new THREE.Mesh(crystalPrism(0.005, 0.018, 0.007, 100 + i), i % 2 ? violet : crystal);
    piece.visible = false;
    piece.userData.reloadProp = true;
    piece.userData.dir = new THREE.Vector3(Math.cos(i * 0.785), Math.sin(i * 0.785), -0.6).normalize();
    g.add(piece);
    return piece;
  });
  const motes = Array.from({ length: 10 }, (_, i) => fxSprite(g, i % 3 ? 0x9fe6ff : 0xffffff));

  const DRAW = 0.6;
  let time = 0;
  let press = 1;
  let drawn = 1;
  let glowHeat = 0;
  function onRelease() {
    press = 0;
    glowHeat = 1;
  }
  function onDraw() {
    drawn = 0;
  }
  function endDraw() {
    drawn = 1;
    for (const s of shards) s.scale.setScalar(1);
    bloom.scale.setScalar(1);
    halo.scale.setScalar(1);
    for (const m of motes) m.visible = false;
  }
  function reset() {
    endDraw();
    press = 1;
    glowHeat = 0;
    coil.scale.z = 1;
    top.position.z = -0.33;
    wave.visible = false;
    for (const p of burst) p.visible = false;
  }
  function animate(dt) {
    time += dt;
    glowHeat = Math.max(0, glowHeat - dt * 1.6);
    heat.uCrystalTime.value = time;
    heat.uCrystalHeat.value = glowHeat;
    halo.rotation.z += dt * 0.9;
    bloomGlow.material.opacity = 0.34 + Math.sin(time * 2.4) * 0.08 + glowHeat * 0.4;
    core.color.setHSL(0.53, 1, 0.82 + glowHeat * 0.12);

    if (press < 1) {
      press = Math.min(1, press + dt / 0.46);
      const squash = press < 0.28 ? 1 - (press / 0.28) * 0.5 : 1 + Math.sin((press - 0.28) * 14) * (1 - press) * 0.42;
      coil.scale.z = squash;
      top.position.z = -0.08 - 0.25 * squash;
      const out = fxRamp(press, 0.28, 1);
      wave.visible = out > 0 && out < 1;
      wave.position.set(0, 0, top.position.z - 0.07 - out * 0.12);
      wave.scale.setScalar(0.03 + (1 - (1 - out) ** 2) * 0.2);
      wave.material.opacity = (1 - out) * 0.9;
      burst.forEach((p) => {
        p.visible = out > 0 && out < 1;
        if (!p.visible) return;
        p.position.set(0, 0, top.position.z - 0.06).addScaledVector(p.userData.dir, out * 0.16);
        p.rotation.set(time * 7, time * 5, 0);
        p.scale.setScalar(1 - out * 0.8);
      });
    }

    if (drawn < 1) {
      drawn = Math.min(1, drawn + dt / DRAW);
      const a = drawn;
      // 결정이 뒤 캡에서 앞으로 한 조각씩 자란다.
      shards.forEach((s, i) => s.scale.setScalar(Math.max(0.02, fxBack(fxRamp(a, (i / COUNT) * 0.5, (i / COUNT) * 0.5 + 0.18)))));
      bloom.scale.setScalar(Math.max(0.02, fxBack(fxRamp(a, 0.5, 0.86))));
      halo.scale.setScalar(Math.max(0.02, fxBack(fxRamp(a, 0.62, 0.95))));
      const gathering = a < 0.6;
      motes.forEach((mote, i) => {
        mote.visible = gathering;
        if (!gathering) return;
        const k = (a * 2 + i / motes.length) % 1;
        const r = 0.16 * (1 - k) + 0.02;
        const turn = i * 2.1 + k * 6;
        mote.position.set(Math.cos(turn) * r, Math.sin(turn) * r, -0.3 + (1 - k) * 0.06);
        mote.scale.setScalar(0.01 + k * 0.016);
        mote.material.opacity = Math.min(1, k * 3);
      });
      if (a >= 1) endDraw();
    }
  }
  return { group: g, muzzleZ: null, flashColor: 0xbff4ff, onRelease, animate, reset, onDraw };
}

// 크리스탈 낫의 별빛 — 네 갈래로 뻗는 차가운 빛(날 속 별자리 · 날선을 타고 흐르는 반짝임 · 휘두른 호의 반짝임).
let crystalStarTex = null;
function crystalStarTexture() {
  if (crystalStarTex) return crystalStarTex;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const c = canvas.getContext("2d");
  const glow = c.createRadialGradient(64, 64, 0, 64, 64, 64);
  glow.addColorStop(0, "rgba(255,255,255,1)");
  glow.addColorStop(0.14, "rgba(205,240,255,0.6)");
  glow.addColorStop(1, "rgba(150,200,255,0)");
  c.fillStyle = glow;
  c.fillRect(0, 0, 128, 128);
  c.fillStyle = "rgba(255,255,255,0.95)";
  c.beginPath();
  for (const [x, y] of [[64, 0], [67, 61], [128, 64], [67, 67], [64, 128], [61, 67], [0, 64], [61, 61]]) c.lineTo(x, y);
  c.closePath();
  c.fill();
  crystalStarTex = new THREE.CanvasTexture(canvas);
  return crystalStarTex;
}
// 반투명한 결정 날보다 나중에 그린다(renderOrder) — 먼저 그리면 날에 덮여 흐려진다.
function crystalStar(color, size, opacity) {
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
    map: crystalStarTexture(), color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  sprite.scale.setScalar(size);
  sprite.renderOrder = 2;
  return sprite;
}

// 낫의 "크리스탈 낫" 스킨(레전드) — 보석 세공품처럼 꾸민 결정 낫. 새긴 강철 육각 자루를 샴페인 금 덩굴 두 가닥이 엇갈려 감아 오르며
// 마름모 격자를 짜고, 띠마다 금 테에 박힌 보석 셋이 빛난다. 손잡이는 은실로 감고 양 끝을 금 테로 맺었으며, 자루 끝은 금 발톱 넷이
// 움켜쥔 결정 꽃이다. 날은 통째로 깎은 커다란 결정이라 속으로 빛나는 심과 갈라진 금이 비치고, 등은 금 테가 물고 있으며 그 위로 금
// 받침에 앉은 결정 가시 여섯이 자랐다. 날 뿌리 양면엔 마주 말린 금 소용돌이, 날 속엔 별자리처럼 반짝이는 별 일곱이 있고, 이따금
// 별빛 하나가 날선을 타고 끝까지 달린다. 소켓에는 보랏빛 심장 결정이 박혔고, 그 둘레로 금 궤도 고리를 탄 결정 셋과 비스듬한 은
// 고리를 탄 빛 구슬 둘이 엇갈려 돈다. 소켓에서 날 반대쪽으로는 꼬리 결정이 뻗었고, 날 둘레로 빛 알갱이가 천천히 피어오른다.
// 휘두르면 세 겹 호(흰 심 · 얼음빛 · 보랏빛 테)에 별빛이 반짝이고, 날이 달아오르며 잔상이 남고 끝에서 조각이 흩어진다.
// 대쉬하면 눈앞의 결정 장막이 "쨍" 깨져 조각이 사방으로 튀고, 결정 빛줄기가 곁을 스쳐 지나가며, 낫이 앞으로 내밀려 보랏빛 잔상을 끈다.
// 꺼내면 소켓에서 결정이 자라 날이 되고, 가시 · 고리 · 꼬리 결정이 차례로 돋은 뒤 맑게 울린다. 쥐는 자리와 휘두르는 판정은 낫과 같다.
function makeCrystalScythe() {
  const heat = { uCrystalTime: { value: 0 }, uCrystalHeat: { value: 0 } };
  const crystal = crystalMaterial(heat, { color: 0xa8e8ff, a: 0x3fd2ff, b: 0xa98bff, opacity: 0.72 });
  const violet = crystalMaterial(heat, { color: 0xd8b8ff, a: 0xc98bff, b: 0x62e6ff, opacity: 0.88 });
  const silver = crystalSilver();
  const steel = crystalSteel();
  const etched = crystalEtched();
  const gold = crystalGold();
  const core = CRYSTAL_CORE.clone();
  const g = new THREE.Group();
  // 낫 본체 — 대쉬할 때 이 그룹만 앞으로 내민다. 화면 기준으로 터지는 대쉬 연출(screenFx)은 바깥 g에 둔다.
  const rig = new THREE.Group();
  g.add(rig);
  const jewelry = new THREE.Group(); // 움직이지 않는 잔세공 — 다 붙인 뒤 재질별로 한 덩이로 합친다(bakeStatic)
  rig.add(jewelry);
  let seed = 23;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const _z = new THREE.Vector3(0, 0, 1);
  // 보석 하나 — 바깥(out)을 보는 금 테에 납작하게 깎은 알이 박혔다.
  const GEM = new THREE.OctahedronGeometry(0.0052, 0);
  function setGem(at, out, mat) {
    const q = new THREE.Quaternion().setFromUnitVectors(_z, out);
    const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.0054, 0.0012, 4, 12), gold);
    bezel.position.copy(at);
    bezel.quaternion.copy(q);
    const gem = new THREE.Mesh(GEM, mat);
    gem.position.copy(at).addScaledVector(out, 0.0012);
    gem.quaternion.copy(q);
    gem.scale.set(1, 1, 0.8);
    jewelry.add(bezel, gem);
  }
  // 육각 기둥(cyl의 seg 6) 겉면까지의 거리 — 꼭짓점이 위(90°)에 오고, 면 가운데는 0° · 60° · 120° …에 있다.
  const hexR = (corner, a) => {
    const face = Math.round(a / (Math.PI / 3)) * (Math.PI / 3);
    return (corner * Math.cos(Math.PI / 6)) / Math.cos(a - face);
  };
  const hexRing = (radius, tube, mat, z, y = -0.02) => {
    const r = ring(radius, tube, mat, { y, z, seg: 6, tubeSeg: 4 });
    r.rotation.z = Math.PI / 6; // 고리의 모서리를 기둥 모서리에 맞춘다
    return r;
  };

  // 자루 — 육각 강철, 새긴 띠, 위쪽을 달리는 빛줄.
  rig.add(cyl(0.019, 0.016, 0.6, steel, { y: -0.02, z: -0.22, seg: 6 }));
  rig.add(box(0.0036, 0.0022, 0.52, core, 0, -0.0014, -0.23));
  // 금 덩굴 두 가닥 — 서로 반대로 감겨 마름모 격자를 짠다. 육각 면을 그대로 타고 가서 떠 보이지 않고, 자루가 뒤로 갈수록 가늘어지는 만큼 따라 좁아진다.
  for (const turn of [1, -1]) {
    const pts = [];
    for (let i = 0; i <= 180; i++) {
      const t = i / 180;
      const z = -0.455 + t * 0.445;
      const a = turn * t * Math.PI * 12;
      const r = hexR(0.019 - ((z + 0.52) / 0.6) * 0.003, ((a % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) + 0.0008;
      pts.push(new THREE.Vector3(Math.cos(a) * r, -0.02 + Math.sin(a) * r, z));
    }
    jewelry.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 540, 0.0011, 4, false), gold));
  }
  for (const z of [-0.4, -0.27, -0.14]) {
    rig.add(cyl(0.0215, 0.0215, 0.03, etched, { y: -0.02, z, seg: 6 }));
    rig.add(ring(0.0212, 0.0022, silver, { y: -0.02, z: z - 0.016, seg: 6, tubeSeg: 4 }));
    rig.add(ring(0.0212, 0.0022, silver, { y: -0.02, z: z + 0.016, seg: 6, tubeSeg: 4 }));
    // 띠마다 금 테에 박힌 보석 셋 — 눈에 드는 위쪽 면 둘과 왼쪽 면에.
    [Math.PI / 3, (Math.PI * 2) / 3, Math.PI].forEach((a, k) => {
      const out = new THREE.Vector3(Math.cos(a), Math.sin(a), 0);
      setGem(new THREE.Vector3(0, -0.02, z).addScaledVector(out, hexR(0.0215, a) + 0.0003), out, k === 1 ? violet : crystal);
    });
  }
  // 손이 쥐는 자리 — 은실을 감은 손잡이, 양 끝은 금 테.
  rig.add(cyl(0.023, 0.023, 0.1, etched, { y: -0.02, z: 0.06, seg: 6 }));
  const wire = [];
  for (let i = 0; i <= 80; i++) {
    const t = i / 80;
    const a = t * Math.PI * 12;
    wire.push(new THREE.Vector3(Math.cos(a) * 0.0238, -0.02 + Math.sin(a) * 0.0238, 0.012 + t * 0.096));
  }
  rig.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(wire), 240, 0.0016, 4, false), silver));
  for (const z of [0.01, 0.11]) jewelry.add(hexRing(0.0252, 0.0017, gold, z));
  // 자루 끝 — 은 받침 위에서 금 발톱 넷이 움켜쥔 결정 꽃(가운데 보랏빛 큰 결정 + 비스듬히 벌어진 얼음빛 넷).
  rig.add(cyl(0.024, 0.02, 0.016, silver, { y: -0.02, z: 0.116, seg: 6 }));
  jewelry.add(hexRing(0.0214, 0.0016, gold, 0.123));
  rig.add(prismAlong(violet, 0.014, new THREE.Vector3(0, -0.02, 0.12), new THREE.Vector3(0, -0.02, 0.18), 3, 0.024));
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    jewelry.add(prismAlong(crystal, 0.0062, new THREE.Vector3(c * 0.009, -0.02 + s * 0.009, 0.124), new THREE.Vector3(c * 0.027, -0.02 + s * 0.027, 0.156), 60 + i, 0.011));
    const [cb, sb] = [Math.cos(a + Math.PI / 4), Math.sin(a + Math.PI / 4)];
    jewelry.add(prismAlong(gold, 0.0022, new THREE.Vector3(cb * 0.019, -0.02 + sb * 0.019, 0.12), new THREE.Vector3(cb * 0.0105, -0.02 + sb * 0.0105, 0.152), 70 + i, 0.006));
  }

  // 소켓 — 은 잔 + 새긴 깃, 보랏빛 심장 결정. 심장 결정이 없는 오른쪽 · 아래 면엔 보석을 박았다.
  rig.add(cyl(0.026, 0.03, 0.06, etched, { y: 0, z: -0.49, seg: 6 }));
  rig.add(ring(0.029, 0.003, silver, { y: 0, z: -0.462, seg: 6, tubeSeg: 4 }));
  rig.add(ring(0.027, 0.003, silver, { y: 0, z: -0.518, seg: 6, tubeSeg: 4 }));
  for (const a of [0, -Math.PI / 3, (-Math.PI * 2) / 3]) {
    const out = new THREE.Vector3(Math.cos(a), Math.sin(a), 0);
    setGem(new THREE.Vector3(0, 0, -0.49).addScaledVector(out, hexR(0.028, a) + 0.0003), out, a ? crystal : violet);
  }
  const heart = new THREE.Group();
  heart.position.set(0, 0.012, -0.49);
  for (const [dx, dy, len, r, sd] of [[0, 1, 0.07, 0.016, 7], [0.7, 0.7, 0.05, 0.011, 8], [-0.7, 0.7, 0.045, 0.01, 9], [0.95, 0.2, 0.034, 0.008, 10], [-0.95, 0.25, 0.03, 0.007, 11]]) {
    heart.add(prismAlong(violet, r, new THREE.Vector3(0, 0, 0), new THREE.Vector3(dx * len, dy * len, 0.01), sd, r * 1.8));
  }
  heart.add(softGlow(0xc98bff, 0.14, 0.55));
  rig.add(heart);
  // 금 궤도 고리를 타고 도는 결정 셋.
  const orbit = new THREE.Group();
  orbit.position.set(0, 0, -0.49);
  orbit.add(ring(0.058, 0.0011, gold, { seg: 56, tubeSeg: 4 }));
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const bit = new THREE.Mesh(crystalPrism(0.0055, 0.022, 0.008, 20 + i), i ? crystal : violet);
    bit.position.set(Math.cos(a) * 0.058, Math.sin(a) * 0.058, 0);
    bit.rotation.z = a;
    orbit.add(bit);
  }
  orbit.rotation.x = 0.4;
  rig.add(orbit);
  // 비스듬히 기운 은 고리 — 궤도 고리와 엇갈려 돌고, 빛 구슬 둘이 그 위를 탄다.
  const gimbal = new THREE.Group();
  gimbal.position.set(0, 0.006, -0.49);
  gimbal.rotation.set(-0.9, 0.7, 0);
  const gimbalSpin = new THREE.Group();
  gimbalSpin.add(ring(0.068, 0.0009, silver, { seg: 64, tubeSeg: 4 }));
  for (const a of [0, Math.PI]) {
    const bead = new THREE.Mesh(new THREE.SphereGeometry(0.0034, 8, 6), core);
    bead.position.set(Math.cos(a) * 0.068, Math.sin(a) * 0.068, 0);
    const glow = softGlow(0xbff4ff, 0.026, 0.55);
    glow.position.copy(bead.position);
    gimbalSpin.add(bead, glow);
  }
  gimbal.add(gimbalSpin);
  rig.add(gimbal);
  // 꼬리 결정 — 소켓에서 날 반대쪽(왼쪽 조금 아래)으로 뻗어 날과 무게를 맞춘다. 금 잔에 꽂힌 보랏빛 큰 결정 + 얼음빛 작은 결정.
  const tail = new THREE.Group();
  tail.position.set(-0.024, 0.002, -0.49);
  const tailDir = new THREE.Vector3(-0.96, -0.28, 0).normalize();
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.0145, 0.011, 0.012, 6), gold);
  cup.quaternion.setFromUnitVectors(_yAxis, tailDir);
  cup.position.copy(tailDir).multiplyScalar(0.005);
  tail.add(cup);
  tail.add(prismAlong(violet, 0.0115, tailDir.clone().multiplyScalar(0.004), tailDir.clone().multiplyScalar(0.088), 80, 0.028));
  tail.add(prismAlong(crystal, 0.0065, tailDir.clone().multiplyScalar(0.008).add(new THREE.Vector3(0, -0.004, 0.006)), new THREE.Vector3(-0.045, -0.034, 0.012), 81, 0.014));
  rig.add(tail);

  // 날 — reap은 소켓을 축으로 자라 나오고, 그 안의 tilt가 자루에 붙는 각도다(다른 낫과 같은 자리 · 각도).
  const reap = new THREE.Group();
  reap.position.set(-0.05, 0.05, -0.5);
  const tilt = new THREE.Group();
  tilt.rotation.z = -0.3;
  reap.add(tilt);
  const vec = ([x, y]) => new THREE.Vector3(x, y, 0);
  const back = quadPath(SCYTHE_BACK.map(vec));
  const front = quadPath(SCYTHE_FRONT.map(vec));
  const blade = groundBlade(back, front, { thick: 0.022, grind: 0.85, segments: 64, axis: new THREE.Vector3(0, 0, 1) });
  const halfAt = (t) => 0.011 * (1 - t ** 3 * 0.86); // groundBlade가 깎은 등 두께의 절반(thick 0.022)
  tilt.add(new THREE.Mesh(blade.body, crystal));
  tilt.add(new THREE.Mesh(blade.bevel, violet));
  // 날 속의 빛나는 심 — 등과 날 사이의 가운데를 따라간다.
  const spine = [];
  for (let i = 0; i <= 40; i++) {
    const t = i / 40;
    spine.push(back.getPoint(t).lerp(front.getPoint(t), 0.42));
  }
  tilt.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(spine), 80, 0.0032, 5, false), core));
  // 날선 — 바깥 곡선을 따라 가늘게 빛난다. 날 속의 균열 — 등에서 날로 비스듬히 갈라진 빛줄이 깎인 면처럼 보인다.
  const edgeLine = [];
  for (let i = 0; i <= 48; i++) edgeLine.push(front.getPoint(0.04 + (i / 48) * 0.95));
  for (const zs of [-1, 1]) {
    const line = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(edgeLine), 96, 0.0022, 4, false), core);
    line.position.z = zs * 0.004;
    tilt.add(line);
  }
  // 균열은 고르게 늘어서면 우산살처럼 보인다 — 자리 · 기울기 · 길이를 제각각 두고, 몇 개는 가지를 친다.
  const CRACKS = [[0.16, 0.3, 0.9, 0.012], [0.33, 0.08, 0.62, -0.016], [0.47, 0.22, 0.96, 0.02], [0.66, -0.04, 0.7, -0.01], [0.8, 0.12, 0.88, 0.014]];
  CRACKS.forEach(([t, skew, reach, bend], i) => {
    const from = back.getPoint(t);
    const to = front.getPoint(Math.min(0.97, Math.max(0.05, t + skew)));
    const pts = [from];
    for (const k of [0.3, 0.55, 0.8]) {
      if (k > reach) break;
      pts.push(from.clone().lerp(to, k).add(new THREE.Vector3(bend * Math.sin(k * 9 + i), bend * 0.6 * Math.cos(k * 7 + i), 0)));
    }
    pts.push(from.clone().lerp(to, reach));
    const crack = new THREE.CatmullRomCurve3(pts, false, "catmullrom", 0.1);
    const twig = i % 2 === 0 ? new THREE.CatmullRomCurve3([pts[1], pts[1].clone().lerp(front.getPoint(Math.min(0.97, t + skew + 0.12)), 0.45)]) : null;
    for (const zs of [-1, 1]) {
      for (const curve of [crack, twig]) {
        if (!curve) continue;
        const m = new THREE.Mesh(new THREE.TubeGeometry(curve, 12, curve === twig ? 0.0009 : 0.0013, 4, false), core);
        m.position.z = zs * 0.0105;
        tilt.add(m);
      }
    }
  });
  // 등의 금 테 — 등의 두 모서리를 따라 금줄이 결정을 물고 있다. 끝으로 갈수록 날이 얇아지는 만큼 둘이 좁혀 든다.
  for (const zs of [-1, 1]) {
    const pts = [];
    for (let i = 0; i <= 40; i++) {
      const t = 0.01 + (i / 40) * 0.9;
      pts.push(back.getPoint(t).setZ(zs * halfAt(t)));
    }
    tilt.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 80, 0.0021, 5, false), gold));
  }
  // 날 뿌리 양면의 금 소용돌이 — 한 점에서 갈라져 서로 반대로 말려 들어가는 두 소용돌이(리라 모양)와, 뿌리 쪽으로 내린 짧은 줄기.
  {
    const b0 = back.getPoint(0.15);
    const f0 = front.getPoint(0.15);
    const mid = b0.clone().lerp(f0, 0.5);
    const u = f0.clone().sub(b0).normalize(); // 등 → 날 방향
    const toRoot = back.getPoint(0.03).lerp(front.getPoint(0.03), 0.5).sub(mid).normalize();
    const v = new THREE.Vector3(-u.y, u.x, 0);
    const w = 0.019;
    for (const zs of [-1, 1]) {
      const z = zs * (halfAt(0.15) + 0.0006);
      for (const side of [1, -1]) {
        const center = mid.clone().addScaledVector(u, side * w);
        const pts = [];
        for (let i = 0; i <= 40; i++) {
          const f = i / 40;
          const a = (side > 0 ? Math.PI : 0) + side * f * Math.PI * 3;
          const r = w * (1 - 0.82 * f);
          pts.push(center.clone().addScaledVector(u, Math.cos(a) * r).addScaledVector(v, Math.sin(a) * r).setZ(z));
        }
        tilt.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 80, 0.0013, 4, false), gold));
      }
      const stem = new THREE.CatmullRomCurve3([mid.clone().setZ(z), mid.clone().addScaledVector(toRoot, 0.03).setZ(z)]);
      tilt.add(new THREE.Mesh(new THREE.TubeGeometry(stem, 6, 0.0013, 4, false), gold));
    }
  }
  // 날 등의 결정 가시 — 뿌리 쪽이 크고 끝으로 갈수록 작다. 등에서 안쪽(자루 쪽)으로 비스듬히 자라고, 밑동은 금 받침에 앉았다(가시와 함께 자란다).
  const spikes = [];
  for (let i = 0; i < 6; i++) {
    const t = 0.18 + i * 0.12;
    const p = back.getPoint(t);
    const n = back.getTangent(t);
    const outward = new THREE.Vector3(n.y, -n.x, 0).normalize(); // 등의 바깥(날 반대쪽)
    const len = 0.075 - i * 0.008;
    const r = 0.013 - i * 0.0012;
    const spike = prismAlong(i % 2 ? violet : crystal, r, p, p.clone().addScaledVector(outward, len).add(new THREE.Vector3(0, 0, 0.004)), 30 + i, 0.018);
    const seat = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.32, r * 1.05, 0.009, 6), gold);
    seat.position.y = 0.0025;
    spike.add(seat);
    tilt.add(spike);
    spikes.push(spike);
  }
  const tipGlow = softGlow(0xbff4ff, 0.08, 0.5);
  tipGlow.position.copy(back.getPoint(1));
  tilt.add(tipGlow);
  // 날 속의 별자리 — 일곱 별이 제 박자로 반짝인다. 날 앞면 바로 위에 띄운다.
  const stars = [[0.2, 0.55, 0.026], [0.3, 0.3, 0.02], [0.41, 0.66, 0.03], [0.53, 0.42, 0.022], [0.64, 0.68, 0.026], [0.75, 0.38, 0.02], [0.86, 0.6, 0.024]].map(([t, k, size], i) => {
    const s = crystalStar(i % 3 === 1 ? 0xd8b8ff : 0xe8fbff, size, 0.4);
    s.position.copy(back.getPoint(t).lerp(front.getPoint(t), k)).setZ(halfAt(t) + 0.003);
    tilt.add(s);
    return { s, size, phase: i * 1.9 + rand() * 2 };
  });
  // 날선을 타고 달리는 별빛 하나(쉬는 동안 이따금).
  const glint = crystalStar(0xffffff, 0.05, 0);
  glint.visible = false;
  glint.userData.reloadProp = true;
  tilt.add(glint);
  // 날 둘레로 천천히 피어오르는 빛 알갱이.
  const drift = Array.from({ length: 9 }, (_, i) => {
    const sprite = fxSprite(tilt, i % 3 ? 0xbff4ff : 0xd8b8ff);
    sprite.renderOrder = 2;
    const t = 0.12 + rand() * 0.8;
    const home = back.getPoint(t).lerp(front.getPoint(t), 0.2 + rand() * 0.7).setZ((rand() - 0.5) * 0.05);
    return { sprite, home, phase: rand(), speed: 0.26 + rand() * 0.2 };
  });
  rig.add(reap);
  bakeStatic(jewelry);

  // 휘두를 때 — 세 겹 호(흰 심 · 얼음빛 · 보랏빛 테)와 호 위의 별빛, 날 잔상 둘, 끝에서 흩어지는 조각.
  const ARC = [-1.5, 2.3];
  const arcMat = (color) => new THREE.MeshBasicMaterial({
    color, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
  });
  const slashMat = arcMat(0x9fe6ff);
  const slashCore = arcMat(0xffffff);
  const slashRim = arcMat(0xc98bff);
  const sweep = new THREE.Mesh(new THREE.RingGeometry(0.33, 0.52, 56, 1, ...ARC), slashMat);
  sweep.add(new THREE.Mesh(new THREE.RingGeometry(0.494, 0.518, 56, 1, ...ARC), slashCore));
  sweep.add(new THREE.Mesh(new THREE.RingGeometry(0.52, 0.6, 56, 1, ...ARC), slashRim));
  const arcStars = [-1.25, -0.7, -0.15, 0.4].map((a, i) => {
    const s = crystalStar(0xe8fbff, 0.04 + (i % 2) * 0.016, 0);
    s.position.set(Math.cos(a) * 0.51, Math.sin(a) * 0.51, 0.002);
    sweep.add(s);
    return s;
  });
  sweep.position.set(-0.05, 0.05, -0.52);
  sweep.visible = false;
  sweep.userData.reloadProp = true;
  rig.add(sweep);
  const ghostMat = arcMat(0x9fe6ff);
  const ghosts = [0.5, 1].map((lag) => {
    const mesh = new THREE.Mesh(blade.body, ghostMat);
    mesh.position.set(-0.05, 0.05, -0.5);
    mesh.visible = false;
    mesh.userData.reloadProp = true;
    rig.add(mesh);
    return { mesh, lag };
  });
  const tipLocal = back.getPoint(1);
  const shardsOut = Array.from({ length: 14 }, (_, i) => {
    const piece = new THREE.Mesh(crystalPrism(0.005, 0.02, 0.007, 50 + i), i % 2 ? violet : crystal);
    piece.visible = false;
    piece.userData.reloadProp = true;
    g.add(piece);
    return { piece, vel: new THREE.Vector3(), t: 1 };
  });
  const _tipWorld = new THREE.Vector3();
  let nextShard = 0;
  function scatter(n, speed) {
    tilt.updateWorldMatrix(true, false);
    _tipWorld.copy(tipLocal).applyMatrix4(tilt.matrixWorld);
    g.worldToLocal(_tipWorld);
    for (let i = 0; i < n; i++) {
      const s = shardsOut[nextShard++ % shardsOut.length];
      s.t = 0;
      s.piece.position.copy(_tipWorld);
      s.vel.set((Math.random() - 0.3) * speed, (Math.random() - 0.2) * speed, (Math.random() - 0.5) * speed * 0.6);
    }
  }

  // 대쉬 — 낫이 앞으로 내밀리며 보랏빛 잔상 셋을 끌고, 눈앞의 결정 장막이 깨져 조각이 사방으로 튀며, 결정 빛줄기가 곁을 스쳐 간다.
  // 장막 · 빛줄기는 카메라 기준 자리다 — EYE는 이 모델 좌표에서 본 1인칭 카메라 자리(createViewmodel의 BASE를 뒤집은 값)다.
  const dashGhosts = [1, 2, 3].map((k) => {
    const mat = arcMat(0xc98bff);
    const mesh = new THREE.Mesh(blade.body, mat);
    mesh.position.set(-0.05, 0.05, -0.5);
    mesh.rotation.z = -0.3;
    mesh.visible = false;
    mesh.userData.reloadProp = true;
    rig.add(mesh);
    return { mesh, mat, k };
  });
  const EYE = new THREE.Vector3(-0.26, 0.22, 0.62);
  const PANE = EYE.clone().add(new THREE.Vector3(0, 0, -0.85));
  const screenFx = new THREE.Group();
  screenFx.visible = false;
  screenFx.userData.reloadProp = true;
  g.add(screenFx);
  // 장막 — 육각 판이 바큇살 여섯 줄로 갈라진 조각 열여덟(안쪽 삼각형 여섯 + 바깥 고리 열둘). 조각마다 제 가운데를 축으로 돈다.
  const paneFill = arcMat(0xbfeeff);
  const paneEdge = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  const PANE_R = 0.2;
  const spokes = Array.from({ length: 6 }, (_, i) => ({ a: (i / 6) * Math.PI * 2 + (rand() - 0.5) * 0.35, k: 0.36 + rand() * 0.2 }));
  const at = (a, r) => new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, 0);
  const tris = [];
  spokes.forEach((s, i) => {
    const n = spokes[(i + 1) % 6];
    const a1 = i === 5 ? n.a + Math.PI * 2 : n.a;
    const [inA, inB] = [at(s.a, PANE_R * s.k), at(a1, PANE_R * n.k)];
    tris.push([new THREE.Vector3(), inA, inB], [inA, at(s.a, PANE_R), at(a1, PANE_R)], [inA, at(a1, PANE_R), inB]);
  });
  const paneShards = tris.map((pts) => {
    const mid = pts[0].clone().add(pts[1]).add(pts[2]).divideScalar(3);
    const geo = new THREE.BufferGeometry().setFromPoints(pts.map((p) => p.clone().sub(mid)));
    const piece = new THREE.Group();
    piece.add(new THREE.Mesh(geo, paneFill), new THREE.LineLoop(geo, paneEdge));
    screenFx.add(piece);
    return { piece, home: mid, out: mid.clone().normalize(), vel: new THREE.Vector3(), spin: new THREE.Vector3() };
  });
  // 빛줄기 — 화면 가장자리 둘레에서 앞에서 뒤로 스쳐 지나간다(대쉬 동안 되풀이).
  const streakMats = [0x9fe6ff, 0xc98bff, 0xffffff].map(arcMat);
  const streakGeo = new THREE.BoxGeometry(0.003, 0.003, 1);
  const streaks = Array.from({ length: 18 }, (_, i) => {
    const mesh = new THREE.Mesh(streakGeo, streakMats[i % 3]);
    const a = (i / 18) * Math.PI * 2 + rand() * 0.3;
    const r = 0.2 + rand() * 0.32;
    mesh.position.set(EYE.x + Math.cos(a) * r, EYE.y + Math.sin(a) * r * 0.7, 0);
    mesh.scale.z = 0.22 + rand() * 0.24;
    screenFx.add(mesh);
    return { mesh, z0: -1.2 - rand() * 1.6, speed: 7 + rand() * 4 };
  });
  const dashWave = fxRing(screenFx, 0xbff4ff, 0.93);
  const dashWave2 = fxRing(screenFx, 0xc98bff, 0.95);
  const dashFlare = fxSprite(screenFx, 0xe8fbff);

  // 꺼낼 때 — 빛 알갱이가 소켓으로 모이고, 날이 자라 나온 뒤 가시 · 고리 · 꼬리 결정이 돋고, 고리가 퍼진다.
  const motes = Array.from({ length: 14 }, (_, i) => fxSprite(g, i % 3 ? 0x9fe6ff : 0xffffff));
  const wave = fxRing(g, 0xbff4ff, 0.95);
  const flare = fxSprite(g, 0xd8f6ff);
  const CENTER = new THREE.Vector3(0, 0.03, -0.5);

  const DRAW = 0.7;
  const DASH = 0.6;
  let time = 0;
  let swing = 1;
  let awaken = 1;
  let dash = 1;
  let rung = true;
  let flash = 0;
  let spin = 0; // 대쉬 직후 고리들이 빨리 돌았다가 잦아든다
  function onRelease() {
    swing = 0;
    flash = 1;
    scatter(9, 1.3);
  }
  function onDash() {
    dash = 0;
    flash = 1.3;
    spin = 1;
    scatter(12, 2.2);
    screenFx.visible = true;
    for (const s of paneShards) {
      s.piece.position.copy(PANE).add(s.home);
      s.piece.rotation.set(0, 0, 0);
      s.vel.copy(s.out).multiplyScalar(1.3 + Math.random() * 1.3);
      s.vel.z = 0.9 + Math.random() * 0.9; // 카메라 쪽으로 — 몸이 장막을 뚫고 지나간다
      s.spin.set((Math.random() - 0.5) * 14, (Math.random() - 0.5) * 14, (Math.random() - 0.5) * 6);
    }
    for (const ghost of dashGhosts) ghost.mesh.visible = true;
  }
  function onDraw() {
    awaken = 0;
    rung = false;
  }
  function endDraw() {
    awaken = 1;
    reap.scale.setScalar(1);
    reap.rotation.z = 0;
    for (const s of spikes) s.scale.setScalar(1);
    orbit.scale.setScalar(1);
    gimbal.scale.setScalar(1);
    tail.scale.setScalar(1);
    for (const fx of [...motes, wave, flare]) fx.visible = false;
  }
  function endDash() {
    dash = 1;
    rig.position.set(0, 0, 0);
    rig.rotation.set(0, 0, 0);
    screenFx.visible = false;
    for (const ghost of dashGhosts) ghost.mesh.visible = false;
  }
  function reset() {
    endDraw();
    endDash();
    swing = 1;
    flash = 0;
    spin = 0;
    sweep.visible = false;
    for (const ghost of ghosts) ghost.mesh.visible = false;
    for (const s of shardsOut) {
      s.t = 1;
      s.piece.visible = false;
    }
  }
  function animate(dt) {
    time += dt;
    flash = Math.max(0, flash - dt * 2.2);
    spin = Math.max(0, spin - dt * 2.4);
    heat.uCrystalTime.value = time;
    heat.uCrystalHeat.value = flash + 0.12 + (Math.sin(time * 1.8) * 0.5 + 0.5) * 0.16;
    orbit.rotation.z += dt * (1.1 + spin * 16);
    gimbalSpin.rotation.z -= dt * (0.7 + spin * 11);
    tipGlow.material.opacity = 0.38 + Math.sin(time * 3) * 0.1 + flash * 0.5;

    // 별자리 — 별마다 제 박자로 날카롭게 켜졌다 스러진다.
    for (const { s, size, phase } of stars) {
      const tw = Math.max(0, Math.sin(time * 2.1 + phase)) ** 4;
      s.material.opacity = 0.18 + tw * 0.75 + flash * 0.3;
      s.scale.setScalar(size * (0.7 + tw * 0.6));
    }
    // 날선을 타고 달리는 별빛 — 2.6초마다 뿌리에서 끝까지 한 번(0.7초).
    const run = (time % 2.6) / 0.7;
    glint.visible = run < 1 && awaken >= 1;
    if (glint.visible) {
      const f = run * (edgeLine.length - 1);
      const i = Math.min(edgeLine.length - 2, Math.floor(f));
      glint.position.lerpVectors(edgeLine[i], edgeLine[i + 1], f - i);
      glint.position.z = 0.006;
      const k = Math.sin(run * Math.PI);
      glint.material.opacity = k;
      glint.scale.setScalar(0.03 + k * 0.035);
    }
    for (const m of drift) {
      m.sprite.visible = awaken >= 1;
      if (!m.sprite.visible) continue;
      const life = (time * m.speed + m.phase) % 1;
      const k = Math.sin(life * Math.PI);
      m.sprite.position.set(m.home.x + Math.sin(time * 1.3 + m.phase * 9) * 0.008, m.home.y + life * 0.08, m.home.z);
      m.sprite.material.opacity = k * 0.65;
      m.sprite.scale.setScalar(0.006 + k * 0.006);
    }

    swing = Math.min(1, swing + dt / 0.3);
    const lash = 1 - swing;
    sweep.visible = swing < 1;
    slashMat.opacity = Math.min(1, lash * 1.7) * 0.85;
    slashCore.opacity = Math.min(1, lash * 2.2) * 0.9;
    slashRim.opacity = lash * 0.32;
    arcStars.forEach((s, i) => { s.material.opacity = lash * (0.6 + 0.4 * Math.sin(time * 40 + i * 2)); });
    sweep.rotation.z = 0.7 - swing * 1.9;
    ghostMat.opacity = lash * 0.12;
    for (const ghost of ghosts) {
      ghost.mesh.visible = swing < 1;
      ghost.mesh.rotation.z = -0.3 + ghost.lag * lash * 1.4;
    }
    for (const s of shardsOut) {
      if (s.t >= 1) continue;
      s.t = Math.min(1, s.t + dt / 0.5);
      s.piece.visible = s.t < 1;
      s.piece.position.addScaledVector(s.vel, dt);
      s.vel.y -= dt * 1.4;
      s.piece.rotation.x += dt * 9;
      s.piece.rotation.y += dt * 6;
      s.piece.scale.setScalar(1 - s.t * 0.7);
    }

    if (dash < 1) {
      dash = Math.min(1, dash + dt / DASH);
      const d = dash;
      // 낫이 앞으로 쑥 내밀리며 머리가 살짝 숙여졌다가 돌아온다. 잔상은 그 뒤(카메라 쪽)로 끌린다.
      const lunge = smoothRamp(d, 0, 0.1) * (1 - smoothRamp(d, 0.35, 0.9));
      rig.position.set(-0.02 * lunge, 0.012 * lunge, -0.08 * lunge);
      rig.rotation.set(-0.16 * lunge, 0, 0.12 * lunge);
      for (const { mesh, mat, k } of dashGhosts) {
        mesh.position.set(-0.05, 0.05 + k * 0.012 * lunge, -0.5 + k * 0.075 * lunge);
        mat.opacity = (0.22 / k) * lunge;
      }
      // 장막 — 두 프레임쯤 금 간 채 멈춰 있다가 깨져 사방으로 튄다.
      paneFill.opacity = 0.3 * (1 - fxRamp(d, 0.12, 0.6));
      paneEdge.opacity = 0.95 * (1 - fxRamp(d, 0.1, 0.65));
      if (d > 0.05) {
        for (const s of paneShards) {
          s.piece.position.addScaledVector(s.vel, dt);
          s.vel.y -= dt * 1.2;
          s.piece.rotation.x += s.spin.x * dt;
          s.piece.rotation.y += s.spin.y * dt;
          s.piece.rotation.z += s.spin.z * dt;
        }
      }
      const rush = fxRamp(d, 0, 0.06) * (1 - fxRamp(d, 0.45, 0.85));
      for (const m of streakMats) m.opacity = rush * 0.85;
      for (const s of streaks) {
        const z = ((((s.z0 + s.speed * d * DASH + 2.8) % 3.2) + 3.2) % 3.2) - 2.8;
        s.mesh.position.z = EYE.z + z;
      }
      const w = fxRamp(d, 0.02, 0.5);
      dashWave.visible = w > 0 && w < 1;
      dashWave.position.copy(PANE);
      dashWave.scale.setScalar(0.06 + (1 - (1 - w) ** 2) * 0.6);
      dashWave.material.opacity = (1 - w) * 0.8;
      const w2 = fxRamp(d, 0.1, 0.6);
      dashWave2.visible = w2 > 0 && w2 < 1;
      dashWave2.position.copy(PANE);
      dashWave2.scale.setScalar(0.05 + (1 - (1 - w2) ** 2) * 0.45);
      dashWave2.material.opacity = (1 - w2) * 0.6;
      const f = fxRamp(d, 0, 0.25);
      dashFlare.visible = f < 1;
      dashFlare.position.copy(PANE);
      dashFlare.scale.setScalar(0.12 + f * 0.3);
      dashFlare.material.opacity = (1 - f) ** 2 * 0.55;
      if (d >= 1) endDash();
    }

    if (awaken < 1) {
      awaken = Math.min(1, awaken + dt / DRAW);
      const a = awaken;
      // 날 — 소켓에서 작게 접힌 채 돋아 휙 자라 나온다.
      const grow = fxBack(fxRamp(a, 0.12, 0.6));
      reap.scale.setScalar(Math.max(0.02, grow));
      reap.rotation.z = (1 - grow) * 1.4;
      spikes.forEach((s, i) => s.scale.setScalar(Math.max(0.02, fxBack(fxRamp(a, 0.46 + i * 0.05, 0.62 + i * 0.05)))));
      orbit.scale.setScalar(Math.max(0.02, fxBack(fxRamp(a, 0.3, 0.7))));
      gimbal.scale.setScalar(Math.max(0.02, fxBack(fxRamp(a, 0.36, 0.76))));
      tail.scale.setScalar(Math.max(0.02, fxBack(fxRamp(a, 0.5, 0.78))));
      heat.uCrystalHeat.value += (1 - fxRamp(a, 0.6, 1)) * 0.8;
      const gathering = a < 0.55;
      motes.forEach((mote, i) => {
        mote.visible = gathering;
        if (!gathering) return;
        const k = (a * 2.2 + i / motes.length) % 1;
        const r = 0.28 * (1 - k) ** 1.3 + 0.02;
        const turn = i * 2.4 + k * 6.5;
        mote.position.set(CENTER.x + Math.cos(turn) * r, CENTER.y + Math.sin(turn) * r, CENTER.z + ((i % 5) - 2) * 0.03 * (1 - k));
        mote.scale.setScalar(0.012 + k * 0.02);
        mote.material.opacity = Math.min(1, k * 3);
      });
      if (a >= 0.62 && !rung) {
        rung = true;
        flash = 1;
        scatter(10, 1.6);
      }
      const blast = fxRamp(a, 0.62, 0.96);
      wave.visible = flare.visible = blast > 0 && blast < 1;
      if (wave.visible) {
        wave.position.copy(CENTER);
        wave.scale.setScalar(0.06 + (1 - (1 - blast) ** 2) * 0.36);
        wave.material.opacity = (1 - blast) * 0.85;
        flare.position.copy(CENTER);
        flare.scale.setScalar(0.08 + Math.sin(blast * Math.PI) * 0.28);
        flare.material.opacity = (1 - blast) * 0.8;
      }
      if (a >= 1) endDraw();
    }
  }
  return { group: g, muzzleZ: null, onRelease, onDash, animate, reset, onDraw };
}

// 강력 총의 "사이버 강력총" 스킨(영웅) — 각진 탄소 외장에 청록 네온 줄이 달리는 리볼버. 실린더 자리는 육각 드럼이고 약실마다 빛나는
// 에너지 전지가 꽂혀 있다. 총열 위 리브의 분홍 방열 틈이 쏠 때마다 달아오르고, 네모난 총구 테가 번쩍인다. 뒤쪽 위에는 작은 홀로그램
// 조준판이 떠 흔들린다. 쏘면 공이가 튀고 드럼이 한 칸 돈다. 쥐는 자리 · 재장전 동작은 강력 총과 같다(빈 전지가 빠지고 새 전지가 꽂힌다).
function makeCyberStrongGun() {
  const tex = cyberTextures();
  const g = new THREE.Group();
  const pinkHot = CYBER_PINK.clone();
  const cyanHot = CYBER_CYAN.clone();

  g.add(roundedBox(0.062, 0.06, 0.34, 0.006, CYBER_SHELL, 0, 0.015, -0.16)); // 각진 총열 몸통
  g.add(box(0.05, 0.016, 0.3, CYBER_PLATE, 0, 0.048, -0.16)); // 위 리브
  for (let i = 0; i < 6; i++) g.add(box(0.034, 0.004, 0.016, pinkHot, 0, 0.0565, -0.28 + i * 0.042)); // 방열 틈
  for (const sx of [-1, 1]) {
    // 옆 장갑판 — 몸통보다 밝은 판을 덧대야 검은 덩어리로 뭉치지 않는다. 그 위로 굵은 청록 줄과 가는 분홍 줄.
    g.add(box(0.004, 0.034, 0.28, CYBER_PLATE, sx * 0.0325, 0.016, -0.17));
    g.add(box(0.004, 0.012, 0.06, CYBER_PLATE, sx * 0.0325, -0.008, -0.05));
    g.add(box(0.0018, 0.005, 0.27, cyanHot, sx * 0.0352, 0.026, -0.17)); // 옆 네온 줄
    g.add(box(0.0018, 0.0024, 0.2, CYBER_PINK, sx * 0.0352, 0.006, -0.2));
    for (let k = 0; k < 3; k++) g.add(box(0.0018, 0.008, 0.008, cyanHot, sx * 0.0352, 0.012, -0.29 + k * 0.016)); // 총구 쪽 빛 칸
  }
  // 네모난 총구 — 판 + 구멍 + 빛나는 테.
  g.add(box(0.074, 0.074, 0.05, CYBER_PLATE, 0, 0.012, -0.355));
  g.add(cyl(0.014, 0.014, 0.054, DARK, { y: 0.01, z: -0.355, seg: 12 }));
  for (const s of [-1, 1]) {
    g.add(box(0.074, 0.004, 0.002, cyanHot, 0, 0.012 + s * 0.035, -0.381));
    g.add(box(0.004, 0.074, 0.002, cyanHot, s * 0.035, 0.012, -0.381));
  }
  g.add(cyl(0.007, 0.007, 0.2, cyanHot, { y: -0.025, z: -0.26, seg: 8 })); // 빛나는 추출봉
  g.add(box(0.026, 0.026, 0.02, CYBER_PLATE, 0, 0.066, -0.29)); // 가늠쇠 받침
  g.add(box(0.006, 0.014, 0.01, CYBER_PINK, 0, 0.083, -0.29));
  g.add(rearSight(CYBER_PLATE, 0, 0.056, -0.02));

  // 홀로그램 조준판 — 뒤쪽 위에 떠서 흔들린다(쏠 때 밝아진다).
  const hudMat = new THREE.MeshBasicMaterial({ map: tex.hud, color: 0x2ff3ff, transparent: true, opacity: 0.6, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
  const hud = new THREE.Mesh(new THREE.PlaneGeometry(0.09, 0.045), hudMat);
  hud.position.set(0.058, 0.094, -0.03);
  hud.rotation.y = -0.6;
  g.add(hud);
  g.add(box(0.002, 0.03, 0.002, CYBER_PINK, 0.04, 0.07, -0.02));

  // 실린더 — 재장전 때 옆으로 젖혀지는 그룹(cylinder) 안에서 drum이 쏠 때마다 한 칸 돈다.
  const cylinder = new THREE.Group();
  const drum = new THREE.Group();
  cylinder.add(drum);
  const cases = [];
  drum.add(cyl(0.062, 0.062, 0.09, CYBER_PLATE, { seg: 6 }));
  for (const z of [-0.046, 0.046]) drum.add(ring(0.06, 0.0028, cyanHot, { z, seg: 6, tubeSeg: 4 })); // 앞뒤 테
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const cx = Math.cos(a) * 0.038;
    const cy = Math.sin(a) * 0.038;
    drum.add(cyl(0.015, 0.015, 0.094, DARK, { x: cx, y: cy, seg: 10 })); // 약실
    const cell = new THREE.Group(); // 에너지 전지 — 재장전 때 추출봉에 밀려 나온다
    cell.add(cyl(0.012, 0.012, 0.022, cyanHot, { seg: 10 }));
    cell.add(cyl(0.0135, 0.0135, 0.004, CYBER_PLATE, { z: 0.012, seg: 10 }));
    cell.position.set(cx, cy, 0.04);
    drum.add(cell);
    cases.push(cell);
    const facet = (a + Math.PI / 6);
    drum.add(box(0.0014, 0.02, 0.08, i % 2 ? CYBER_PINK : cyanHot, Math.cos(facet) * 0.0535, Math.sin(facet) * 0.0535, 0)); // 면마다 빛줄
    drum.children[drum.children.length - 1].rotation.z = facet;
  }
  cylinder.position.set(0, 0.005, -0.06);
  g.add(cylinder);

  const hammer = new THREE.Group();
  hammer.position.set(0, 0.04, 0.062);
  hammer.add(box(0.018, 0.026, 0.016, CYBER_PLATE, 0, 0.012, 0.008));
  hammer.add(box(0.012, 0.004, 0.012, CYBER_PINK, 0, 0.026, 0.008));
  g.add(hammer);
  g.add(triggerGroup(CYBER_PLATE, 0, -0.055, 0.03));

  const grip = pistolGrip(CYBER_SHELL, 0, -0.15, 0.07, { w: 0.07, h: 0.2, d: 0.095, tilt: 0.28, grooves: 0 });
  grip.add(box(0.072, 0.018, 0.09, CYBER_PLATE, 0, 0.09, 0.004));
  grip.add(box(0.074, 0.006, 0.006, cyanHot, 0, -0.098, -0.03)); // 손잡이 밑 테
  for (const sx of [-1, 1]) {
    grip.add(box(0.003, 0.15, 0.05, CYBER_PLATE, sx * 0.0352, 0.0, 0.0)); // 손잡이 옆판
    grip.add(box(0.0016, 0.13, 0.004, cyanHot, sx * 0.0372, -0.005, -0.028)); // 손잡이 옆 빛줄
    for (let k = 0; k < 4; k++) grip.add(box(0.0016, 0.01, 0.01, CYBER_PINK, sx * 0.0372, 0.04 - k * 0.024, 0.012)); // 전지 칸
  }
  g.add(grip);
  g.add(box(0.014, 0.03, 0.05, CYBER_PLATE, -0.044, 0.005, 0.0)); // 실린더 개방 래치
  g.add(box(0.0016, 0.012, 0.03, cyanHot, -0.0516, 0.005, 0.0));

  g.add(makeHand(0, -0.12, 0.08, 0.28));
  const support = makeHand(0.1, -0.08, -0.1, 0.15);
  g.add(support);
  // 재장전 소품 — 새 에너지 전지 한 개.
  const round = new THREE.Group();
  round.add(cyl(0.012, 0.012, 0.045, CYBER_CYAN, { seg: 10 }));
  round.add(cyl(0.0135, 0.0135, 0.005, CYBER_PLATE, { z: 0.0225, seg: 10 }));
  round.add(cyl(0.0135, 0.0135, 0.005, CYBER_PLATE, { z: -0.0225, seg: 10 }));
  reloadProp(round);
  g.add(round);

  const COOL = new THREE.Color(0x2ff3ff);
  const HOT = new THREE.Color(0xffffff);
  let time = 0;
  let shot = 1;
  let turn = 0;
  let turnTo = 0;
  function onRelease() {
    shot = 0;
    turnTo += Math.PI / 3;
  }
  function animate(dt) {
    time += dt;
    shot = Math.min(1, shot + dt / 0.4);
    const kick = shot < 0.08 ? shot / 0.08 : Math.max(0, 1 - (shot - 0.08) / 0.5);
    hammer.rotation.x = -0.6 * (1 - kick);
    turn += (turnTo - turn) * Math.min(1, dt * 14);
    drum.rotation.z = turn;
    const glowK = Math.max(0, 1 - shot * 1.6);
    pinkHot.color.setRGB(1, 0.18 + glowK * 0.7, 0.7 + glowK * 0.3);
    cyanHot.color.copy(COOL).lerp(HOT, glowK * 0.8);
    hud.position.y = 0.09 + Math.sin(time * 1.9) * 0.002;
    hudMat.opacity = (Math.floor(time * 11) % 23 === 0 ? 0.3 : 0.6) + glowK * 0.3;
  }
  function reset() {
    shot = 1;
    hammer.rotation.x = -0.6;
  }
  const model = {
    group: g, muzzleZ: -0.42, muzzleY: 0.012, flashColor: 0x2ff3ff, cylinder, animate,
    reload: {
      style: "revolver", cylinder, support, round, cases, cranePivot: [-0.05, -0.05, 0], chamber: [0.038, 0, 0.045],
      roundHandOffset: [0.012, -0.04, 0.055], roundHandRot: [0.6, 0, 0.4],
      closeHandOffset: [-0.075, -0.012, 0.0], closeHandRot: [0.2, 0, 1.3],
    },
  };
  addShotStreaks(model, { material: CYBER_BOLT, length: 0.6, radius: 0.012, life: 0.08, flashColor: 0x2ff3ff }, [
    { group: g, muzzle: new THREE.Vector3(0, 0.012, -0.42) },
  ]);
  // addShotStreaks가 onRelease · reset을 갈아 끼우므로(이어 부르지 않는다) 공이 · 드럼 동작을 다시 잇는다.
  const streakFire = model.onRelease;
  const streakReset = model.reset;
  model.onRelease = () => {
    streakFire();
    onRelease();
  };
  model.reset = () => {
    streakReset();
    reset();
  };
  return model;
}

// 미니건의 "레트로 미니건" 스킨(희귀) — 1860년대 개틀링 기관총. 쇠 총열 여섯을 놋쇠 판 둘이 묶고, 뒤는 놋쇠 약실통이다. 몸통은
// 나무 틀에 놋쇠 띠, 위에는 세로로 꽂힌 놋쇠 탄창, 오른쪽에는 손잡이 크랭크가 달려 있다. 탄약통은 밧줄 손잡이가 달린 나무 상자이고
// 탄띠는 놋쇠 탄이다. 쏘면 총열 묶음과 크랭크가 함께 돈다. 쥐는 자리 · 재장전(상자를 갈아 끼운다)은 미니건과 같다.
function makeRetroMinigun() {
  const g = new THREE.Group();
  const iron = new THREE.MeshStandardMaterial({ color: 0x2c2a28, roughness: 0.55, metalness: 0.7 });
  const brass = BRASS;
  const oak = new THREE.MeshStandardMaterial({ color: 0x8a5a2e, roughness: 0.66 });
  const oakDark = new THREE.MeshStandardMaterial({ color: 0x5c3a1c, roughness: 0.72 });
  const rope = new THREE.MeshStandardMaterial({ color: 0xc2a46a, roughness: 0.95 });

  // 총열 묶음 — drum이 쏠 때 돈다.
  const drum = new THREE.Group();
  drum.position.set(0, 0.02, 0);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const bx = Math.cos(a) * 0.044;
    const by = Math.sin(a) * 0.044;
    drum.add(cyl(0.0125, 0.0125, 0.42, iron, { x: bx, y: by, z: -0.48, seg: 12 }));
    drum.add(cyl(0.0075, 0.0075, 0.424, DARK, { x: bx, y: by, z: -0.48, seg: 10 }));
    drum.add(cyl(0.0145, 0.0145, 0.02, brass, { x: bx, y: by, z: -0.684, seg: 12 })); // 총구 놋쇠 테
  }
  drum.add(cyl(0.012, 0.012, 0.44, iron, { z: -0.47, seg: 10 })); // 가운데 축
  for (const z of [-0.62, -0.42]) {
    drum.add(cyl(0.066, 0.066, 0.016, brass, { z, seg: 24 })); // 총열을 묶는 놋쇠 판
    drum.add(ring(0.066, 0.004, oakDark, { z: z - 0.009, seg: 24, tubeSeg: 6 }));
  }
  drum.add(cyl(0.07, 0.07, 0.12, brass, { z: -0.24, seg: 24 })); // 뒤 약실통
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
    drum.add(box(0.008, 0.008, 0.1, oakDark, Math.cos(a) * 0.068, Math.sin(a) * 0.068, -0.24)); // 약실통 홈
  }
  g.add(drum);
  // 앞 가늠쇠 — 앞 판 위의 놋쇠 칼날.
  g.add(box(0.004, 0.02, 0.012, brass, 0, 0.098, -0.62));

  // 몸통 — 나무 틀 + 놋쇠 띠, 위에 세로 탄창.
  g.add(roundedBox(0.13, 0.13, 0.22, 0.02, oak, 0, -0.01, -0.06));
  for (const z of [-0.15, 0.03]) g.add(box(0.134, 0.134, 0.016, brass, 0, -0.01, z));
  for (const sx of [-1, 1]) {
    for (const [y, z] of [[0.04, -0.12], [-0.06, -0.12], [0.04, 0.0], [-0.06, 0.0]]) g.add(cyl(0.006, 0.006, 0.004, brass, { axis: "x", x: sx * 0.066, y, z, seg: 8 })); // 놋쇠 못
  }
  g.add(box(0.044, 0.15, 0.07, brass, 0, 0.13, -0.08)); // 세로 탄창
  g.add(box(0.048, 0.012, 0.074, oakDark, 0, 0.205, -0.08));
  g.add(box(0.03, 0.12, 0.002, oakDark, 0, 0.13, -0.044)); // 탄창 창

  // 크랭크 — 오른쪽 옆 축에 붙은 팔과 나무 손잡이. 총열과 함께 돈다.
  const crank = new THREE.Group();
  crank.position.set(0.075, 0.0, -0.06);
  crank.add(cyl(0.016, 0.016, 0.03, brass, { axis: "x", x: 0.0, seg: 12 }));
  crank.add(box(0.012, 0.09, 0.016, iron, 0.018, -0.04, 0));
  crank.add(cyl(0.012, 0.012, 0.05, oak, { axis: "x", x: 0.04, y: -0.08, seg: 10 }));
  g.add(crank);

  // 탄약통 — 밧줄 손잡이가 달린 나무 상자(원점이 상자 한가운데라 재장전 때 제자리에서 기울며 떨어진다).
  const ammoBox = new THREE.Group();
  ammoBox.position.set(-0.11, -0.09, 0.03);
  ammoBox.add(roundedBox(0.13, 0.11, 0.1, 0.008, oak));
  for (const y of [-0.05, 0.05]) ammoBox.add(box(0.134, 0.012, 0.104, oakDark, 0, y, 0)); // 위아래 덧댄 판
  for (const sx of [-1, 1]) ammoBox.add(box(0.008, 0.11, 0.104, oakDark, sx * 0.063, 0, 0)); // 모서리 덧판
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.004, 6, 16, Math.PI), rope);
  handle.position.set(0, 0.058, 0);
  ammoBox.add(handle);
  ammoBox.add(box(0.05, 0.03, 0.002, new THREE.MeshStandardMaterial({ color: 0x2a1a0c, roughness: 0.9 }), 0, 0.0, 0.051)); // 찍힌 표식
  g.add(ammoBox);

  // 탄띠 — 놋쇠 탄 여섯.
  const beltLinks = [];
  for (let i = 0; i < 6; i++) {
    const t = i / 5;
    const link = new THREE.Group();
    link.add(cyl(0.007, 0.007, 0.03, brass, { axis: "x", seg: 8 }));
    const bullet = new THREE.Mesh(new THREE.ConeGeometry(0.007, 0.012, 8), iron);
    bullet.rotation.z = -Math.PI / 2; // 탄두가 +x(몸통 쪽)를 본다
    bullet.position.x = 0.021;
    link.add(bullet);
    link.position.set(-0.105 + t * 0.055, -0.03 + t * 0.045, 0.03);
    link.rotation.z = -0.6;
    g.add(link);
    beltLinks.push(link);
  }

  g.add(triggerGroup(brass, 0, -0.08, 0.06));
  g.add(pistolGrip(oak, 0, -0.15, 0.09, { tilt: 0.25, grooves: 0 }));
  g.add(box(0.058, 0.01, 0.08, brass, 0, -0.232, 0.112)); // 손잡이 밑판

  g.add(makeHand(0, -0.1, 0.1, 0.28));
  const support = makeHand(0.12, -0.06, -0.1, 0.1);
  g.add(support);

  let spin = 0;
  const model = {
    group: g, muzzleZ: -0.69, muzzleY: 0.02, flashColor: 0xffb45e,
    animate(dt) {
      spin = Math.max(0, spin - dt * 22);
      drum.rotation.z += spin * dt;
      crank.rotation.x -= spin * dt * 0.5;
    },
    onRelease() {
      spin = Math.min(26, spin + 8);
    },
    reload: {
      style: "box", box: ammoBox, support, links: beltLinks, holdOffset: [-0.09, -0.004, 0.002], holdRot: [0.1, 0, -1.45],
      feed: [-0.09, -0.01, 0.03], feedRot: [0.3, 0, -0.9],
    },
  };
  return model;
}

// 더블 핸드건의 "픽셀 더블 핸드건" 스킨(영웅) — 옛 게임기의 1P(빨강, 왼손) · 2P(파랑, 오른손) 패드 색을 입힌 도트 권총 한 쌍.
// 프레임에 십자 방향키와 A · B 버튼, 손잡이에 노란 숫자가 박혀 있다. 쥐는 자리 · 번갈아 쏘기 · 재장전은 더블 핸드건과 같다.
function pixelDualBody(team) {
  const art = pixelDualArt(team);
  return (offsetX) => {
    const g = new THREE.Group();
    g.position.x = offsetX;
    const size = 0.0125;
    const top = 0.0235;
    const rear = 0.09;
    const slide = new THREE.Group();
    slide.add(pixelBlock(art.slide, { size, width: 0.052, top, rear }));
    g.add(slide);
    g.add(pixelBlock(art.body, { size, width: 0.046, top, rear }));
    const mag = new THREE.Group();
    mag.rotation.x = -0.245;
    mag.position.set(0, -0.134, 0.036);
    mag.add(pixelBlock(art.mag, { size, width: 0.036, top: 0.074, rear: 0.025 }));
    g.add(mag);
    g.add(makeHand(0, -0.1, 0.05, 0.28));
    return { group: g, mag, slide };
  };
}
function makePixelDoubleHandgun() {
  const red = pixelDualBody("red");
  const blue = pixelDualBody("blue");
  const model = makeDualPistols((x) => (x < 0 ? red : blue)(x));
  model.flashColor = 0xffd23c;
  return model;
}

// ── 달빛 뽑기 스킨(뽑기 전용 — 사용자 요청 "스킨을 따로 만들어줘 희긔는 10개, 초희긔는 7개, 영웅은 5개, 신성은 3개, 레전드는 2개",
// "이번 뽑기 테마는 달빛임", 0. 설계/14. 스킨 뽑기.md) ─────────────────────────────────────────────────────────────
// 27개를 한 테마로 묶으면서 등급의 차이가 눈에 보이게, 무기 기본 모델 위에 달빛을 등급만큼 쌓는다(설계 결정):
//   희귀(1)   몸통은 밤하늘색, 쇠는 푸른 강철 · 은으로 다시 칠하고, 옆으로 달빛 줄 하나와 작은 초승달 장식을 단다.
//   초희귀(2) 위에 더해 위로 초승달 날개 둘이 서고, 달빛 줄 위로 빛이 천천히 흐른다.
//   영웅(3)   몸통이 별이 흐르는 밤하늘 재질이 되고, 위에 보름달 구슬이 떠서 달무리 고리가 그 둘레를 돈다. 둘레에 달가루가 핀다.
//   신성(4)   위에 더해 구슬이 초승달 → 보름달 → 그믐달로 차고 기울며, 옆에 달의 위상 상감이 빛나고, 총구 불꽃이 푸른 달빛이다.
//   레전드(5) 위에 더해 꺼낼 때 달이 떠오르고(구슬이 커지며 고리가 펼쳐진다), 쏠 때 달빛이 터진다. 전용 소리 · 처치 이펙트가 있다.
// 장식 자리는 무기마다 좌표를 적지 않고 그 무기 모양(손을 뺀 경계 상자)에서 비율로 잡는다 — 카메라는 총의 왼쪽 · 위를 보므로
// 장식은 왼쪽 면과 윗면에 단다. 같은 무기에 달빛 스킨이 둘이면 낮은 등급과 높은 등급을 짝지어 윤곽(날개 · 구슬 · 고리)이 갈린다.
let MOONKIT = null;
function moonKit() {
  if (MOONKIT) return MOONKIT;
  const env = studioEnv();
  MOONKIT = {
    navy: new THREE.MeshStandardMaterial({ color: 0x161d44, metalness: 0.45, roughness: 0.32, envMap: env, envMapIntensity: 1.1 }),
    steel: new THREE.MeshStandardMaterial({ color: 0x3b4780, metalness: 0.75, roughness: 0.28, envMap: env, envMapIntensity: 1.3 }),
    silver: new THREE.MeshStandardMaterial({ color: 0xdfe4ee, metalness: 1, roughness: 0.16, envMap: env, envMapIntensity: 1.6 }),
    pearl: new THREE.MeshStandardMaterial({ color: 0xf3f5ff, metalness: 0.1, roughness: 0.35, emissive: 0xb9c8ff, emissiveIntensity: 0.35, envMap: env }),
    glow: new THREE.MeshBasicMaterial({ color: 0xbfd2ff }),
    glass: new THREE.MeshPhysicalMaterial({ color: 0x9fb6ff, metalness: 0, roughness: 0.05, transparent: true, opacity: 0.5, envMap: env, envMapIntensity: 2 }),
    dark: new THREE.MeshBasicMaterial({ color: 0x05060f }),
  };
  return MOONKIT;
}
const MOON_GLOW = 0xbfd2ff;

// 별이 흐르는 밤하늘 재질(영웅 이상의 몸통) — 모델 좌표에서 성운과 별을 계산한다. 조명은 받지 않는 대신 비스듬한 면의 푸른 반사와
// 하이라이트를 직접 그린다(달빛 칼의 날과 같은 방식).
function moonSkyMaterial(uniforms) {
  return new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      varying vec3 vPos;
      varying vec3 vN;
      varying vec3 vView;
      void main() {
        vPos = position;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vN = normalize(normalMatrix * normal);
        vView = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      varying vec3 vPos;
      varying vec3 vN;
      varying vec3 vView;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float vnoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      float fbm(vec2 p) {
        float s = 0.0;
        float a = 0.5;
        for (int i = 0; i < 4; i++) { s += a * vnoise(p); p = p * 2.03 + 7.1; a *= 0.5; }
        return s;
      }
      void main() {
        vec3 N = normalize(vN);
        vec3 V = normalize(vView);
        vec2 p = vec2(vPos.z * 26.0 + vPos.x * 9.0, vPos.y * 26.0 - vPos.x * 7.0);
        float neb = fbm(p + vec2(uTime * 0.12, -uTime * 0.05));
        float neb2 = fbm(p * 1.7 - vec2(uTime * 0.08, uTime * 0.1) + 4.2);
        vec3 col = vec3(0.016, 0.02, 0.05);
        col += vec3(0.06, 0.09, 0.28) * smoothstep(0.4, 0.88, neb);
        col += vec3(0.18, 0.08, 0.3) * smoothstep(0.6, 0.95, neb2) * 0.6;
        vec2 sp = vec2(vPos.z * 210.0 + vPos.x * 60.0, vPos.y * 210.0 + vPos.x * 40.0);
        vec2 cell = floor(sp);
        float h = hash(cell);
        float star = step(0.84, h) * smoothstep(0.3, 0.0, length(fract(sp) - 0.5));
        col += vec3(0.9, 0.93, 1.0) * star * (0.3 + 0.7 * (0.5 + 0.5 * sin(uTime * (1.5 + h * 4.0) + h * 40.0)));
        col += vec3(0.5, 0.62, 1.0) * pow(1.0 - abs(dot(N, V)), 3.0) * 0.45;
        col += vec3(1.0) * pow(max(dot(N, normalize(normalize(vec3(-0.35, 0.75, 0.55)) + V)), 0.0), 90.0) * 0.8;
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

// 보름달 구슬 — 옅은 바다와 크레이터. phase가 참이면 빛이 구슬을 한 바퀴 돌아 초승달 → 보름달 → 그믐달로 차고 기운다(신성 이상).
function moonOrbMaterial(uniforms) {
  return new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      varying vec3 vLocal;
      varying vec3 vN;
      varying vec3 vView;
      void main() {
        vLocal = normalize(position);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vN = normalize(normalMatrix * normal);
        vView = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uPhase;
      uniform float uGlow;
      varying vec3 vLocal;
      varying vec3 vN;
      varying vec3 vView;
      float hash(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
      float vnoise(vec3 p) {
        vec3 i = floor(p);
        vec3 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x), mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y);
        float b = mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x), mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y);
        return mix(a, b, f.z);
      }
      void main() {
        float sea = vnoise(vLocal * 3.2) * 0.6 + vnoise(vLocal * 7.0) * 0.4;
        vec3 day = mix(vec3(0.97, 0.98, 1.0), vec3(0.68, 0.73, 0.88), smoothstep(0.45, 0.75, sea));
        // 위상 — 빛이 구슬 둘레를 천천히 돈다. uPhase가 0이면 늘 보름달(보는 쪽에서 빛이 온다).
        float a = uTime * 0.55;
        vec3 L = mix(normalize(vN * 0.0 + normalize(vView)), normalize(vec3(cos(a), 0.12, sin(a))), uPhase);
        vec3 n = uPhase > 0.5 ? vLocal : normalize(vN);
        float lit = smoothstep(-0.06, 0.14, dot(n, L));
        vec3 col = mix(vec3(0.05, 0.07, 0.16), day, lit);
        col += vec3(0.6, 0.72, 1.0) * pow(1.0 - abs(dot(normalize(vN), normalize(vView))), 2.5) * 0.55;
        col *= 1.0 + uGlow * 0.5;
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

// 다시 칠하기 — 손(isHand)과 재장전 소품(reloadProp)은 건드리지 않는다. 색의 밝기로 나눈다: 어두운 몸통 → 밤하늘색(영웅 이상은
// 밤하늘 재질), 중간 → 푸른 강철, 밝은 쇠 → 은, 스스로 빛나는 것 → 달빛, 반투명 → 푸른 유리.
const _moonSrgb = new THREE.Color();
function moonRecolor(group, sky) {
  const kit = moonKit();
  const cache = new Map();
  const lum = (c) => {
    _moonSrgb.copy(c).convertLinearToSRGB();
    return 0.2126 * _moonSrgb.r + 0.7152 * _moonSrgb.g + 0.0722 * _moonSrgb.b;
  };
  const pick = (mat) => {
    if (cache.has(mat)) return cache.get(mat);
    let out = mat;
    if (mat.isShaderMaterial || mat.isSpriteMaterial || mat.blending === THREE.AdditiveBlending) {
      out = mat; // 이펙트 · 전용 셰이더는 그대로
    } else if (mat.isMeshBasicMaterial) {
      out = lum(mat.color) > 0.45 ? kit.glow : kit.dark;
    } else if (mat.transparent && mat.opacity < 0.9) {
      out = kit.glass;
    } else if (mat.emissive && mat.emissiveIntensity * lum(mat.emissive) > 0.2) {
      out = kit.glow;
    } else {
      const l = mat.map ? 0.3 : lum(mat.color);
      out = l < 0.24 ? (sky ?? kit.navy) : l < 0.55 ? kit.steel : kit.silver;
    }
    cache.set(mat, out);
    return out;
  };
  const walk = (obj) => {
    if (obj.userData.isHand || obj.userData.reloadProp) return;
    if (obj.isMesh && obj.material) obj.material = Array.isArray(obj.material) ? obj.material.map(pick) : pick(obj.material);
    for (const child of obj.children) walk(child);
  };
  walk(group);
}

// 손 · 소품 · 숨은 것을 뺀 무기 몸의 경계 상자(모델 좌표)와 그 메시들 — 장식을 겉면에 붙일 때 광선을 쏠 대상이다.
function moonBounds(group) {
  const box = new THREE.Box3();
  const part = new THREE.Box3();
  const meshes = [];
  group.updateMatrixWorld(true);
  const walk = (obj) => {
    if (obj.userData.isHand || obj.userData.reloadProp || !obj.visible) return;
    if (obj.isMesh && obj.geometry) {
      obj.geometry.computeBoundingBox();
      part.copy(obj.geometry.boundingBox).applyMatrix4(obj.matrixWorld);
      box.union(part);
      meshes.push(obj);
    }
    for (const child of obj.children) walk(child);
  };
  walk(group);
  return { box, meshes };
}
const _moonRay = new THREE.Raycaster();
const _moonFrom = new THREE.Vector3();
const _moonDir = new THREE.Vector3();
// 왼쪽(-X)에서 쏜 광선이 처음 닿는 겉면의 x, 위에서 쏜 광선이 처음 닿는 윗면의 y — 안 닿으면 null.
function moonHit(meshes, from, dir) {
  _moonRay.set(_moonFrom.copy(from), _moonDir.copy(dir));
  const hit = _moonRay.intersectObjects(meshes, false)[0];
  return hit ? hit.point : null;
}

// 초승달 판 — 가장자리에 달빛이 도는 은 초승달. 판의 앞(+Z)이 바라보는 쪽이다.
function moonCrescentMesh(radius, mat) {
  const geo = new THREE.ExtrudeGeometry(crescentShape(radius, radius * 0.32, radius * 0.88), {
    depth: radius * 0.12, curveSegments: 20, bevelEnabled: true, bevelThickness: radius * 0.04, bevelSize: radius * 0.035, bevelSegments: 2,
  });
  geo.translate(0, 0, -radius * 0.06);
  return new THREE.Mesh(geo, mat);
}

// 달의 위상 상감(신성 이상) — 초승달에서 보름달까지 다섯 칸을 그린 가는 판. 스스로 빛난다.
let moonPhaseTex = null;
function moonPhaseTexture() {
  if (moonPhaseTex) return moonPhaseTex;
  const canvas = document.createElement("canvas");
  canvas.width = 320;
  canvas.height = 64;
  const c = canvas.getContext("2d");
  for (let i = 0; i < 5; i++) {
    const cx = 32 + i * 64;
    const k = (i + 1) / 5;
    c.strokeStyle = "rgba(220,230,255,0.85)";
    c.lineWidth = 2;
    c.beginPath();
    c.arc(cx, 32, 22, 0, TAU);
    c.stroke();
    // 빛나는 쪽 — 오른쪽에서 차오른다(타원 경계).
    c.fillStyle = "#f2f6ff";
    c.beginPath();
    c.arc(cx, 32, 22, -Math.PI / 2, Math.PI / 2, false);
    c.ellipse(cx, 32, Math.abs(1 - 2 * k) * 22, 22, 0, Math.PI / 2, -Math.PI / 2, k < 0.5);
    c.fill();
  }
  moonPhaseTex = new THREE.CanvasTexture(canvas);
  moonPhaseTex.colorSpace = THREE.SRGBColorSpace;
  return moonPhaseTex;
}

// 기본 모델을 받아 등급만큼 달빛을 입힌다. opts.extra(model, ctx)로 무기마다 덧붙일 것을 더할 수 있다.
function dressMoonlight(model, tier, opts = {}) {
  const kit = moonKit();
  const g = model.group;
  const skyU = { uTime: { value: 1.3 } };
  const sky = tier >= 3 ? moonSkyMaterial(skyU) : null;
  moonRecolor(g, sky);
  const { box: B, meshes } = moonBounds(g);
  const S = B.getSize(new THREE.Vector3());
  const C = B.getCenter(new THREE.Vector3());
  const at = (fx, fy, fz) => new THREE.Vector3(B.min.x + S.x * fx, B.min.y + S.y * fy, B.min.z + S.z * fz);
  const minor = Math.max(0.012, Math.min(S.x, S.y, S.z));
  // 왼쪽 겉면 · 윗면 찾기 — 경계 상자 모서리에 붙이면 몸이 가는 곳에서 장식이 허공에 뜬다(찍어 보고 바꿨다).
  const sideX = (y, z) => moonHit(meshes, new THREE.Vector3(B.min.x - 0.2, y, z), new THREE.Vector3(1, 0, 0))?.x ?? null;
  const topY = (x, z) => moonHit(meshes, new THREE.Vector3(x, B.max.y + 0.2, z), new THREE.Vector3(0, -1, 0))?.y ?? null;
  const ctx = { B, S, C, at, kit, tier, sideX, topY };
  const updates = [];

  // 달빛 줄 — 몸통 왼쪽 겉면을 따라 가운데 몸통 구간에만(개머리판은 카메라 코앞이라 뺀다). 겉면이 고르게 이어지는 가장 긴
  // 구간을 높이 셋 중에서 골라 그 위에 붙인다. 초희귀부터는 그 위로 빛이 흐른다.
  let best = null;
  for (const fy of [0.62, 0.5, 0.75, 0.38]) {
    const y = B.min.y + S.y * fy;
    const N = 11;
    const pts = [];
    for (let i = 0; i < N; i++) {
      const z = C.z - S.z * 0.3 + (S.z * 0.42 * i) / (N - 1);
      pts.push({ z, x: sideX(y, z) });
    }
    const xs = pts.filter((p) => p.x !== null).map((p) => p.x).sort((a, b) => a - b);
    if (xs.length < 3) continue;
    const mid = xs[Math.floor(xs.length / 2)];
    let run = [];
    let longest = [];
    for (const p of pts) {
      if (p.x !== null && Math.abs(p.x - mid) < 0.0045) run.push(p);
      else run = [];
      if (run.length > longest.length) longest = [...run];
    }
    if (longest.length >= 3 && (!best || longest.length > best.run.length)) best = { y, x: mid, run: longest };
  }
  if (best) {
    const z0 = best.run[0].z;
    const z1 = best.run[best.run.length - 1].z;
    const len = Math.abs(z1 - z0);
    const stripeX = Math.min(...best.run.map((p) => p.x)) - 0.0009;
    g.add(box(0.0012, 0.0026, len, kit.glow, stripeX, best.y, (z0 + z1) / 2));
    if (tier >= 2) {
      const runner = fxSprite(g, 0xffffff);
      let t = 0;
      updates.push((dt) => {
        t = (t + dt / 2.6) % 1;
        runner.visible = true;
        runner.position.set(stripeX - 0.001, best.y, z1 + (z0 - z1) * t);
        runner.scale.setScalar(0.012 + Math.sin(t * Math.PI) * 0.01);
        runner.material.opacity = Math.sin(t * Math.PI) * 0.9;
      });
    }
  }

  // 작은 초승달 장식 — 왼쪽 겉면, 몸통 가운데쯤. 영웅 이상은 조금 크다.
  const charmR = Math.min(0.026, minor * (tier >= 3 ? 0.38 : 0.3));
  for (const fz of [0.55, 0.45, 0.65, 0.35]) {
    const y = best ? best.y - charmR * 1.6 : C.y;
    const z = B.min.z + S.z * fz;
    const x = sideX(y, z);
    if (x === null) continue;
    const charm = moonCrescentMesh(charmR, kit.silver);
    charm.rotation.y = -Math.PI / 2;
    charm.position.set(x - charmR * 0.08, y, z);
    g.add(charm);
    break;
  }

  // 초승달 날개 — 윗면에 둘, 앞을 향해 벌어진다(초희귀 · 신성 · 레전드).
  if (tier === 2 || tier >= 4) {
    const finR = Math.min(0.034, Math.max(0.016, S.y * 0.26));
    for (const [fz, k] of [[0.3, 1], [0.5, 0.8]]) {
      const z = B.min.z + S.z * fz;
      const y = topY(C.x, z);
      if (y === null) continue;
      for (const [mat, grow, depth] of [[kit.silver, 1, 1], [kit.glow, 1.05, 0.4]]) {
        const fin = moonCrescentMesh(finR * k * grow, mat);
        fin.rotation.set(0, -Math.PI / 2, -Math.PI / 2 + 0.35);
        fin.position.set(C.x, y + finR * k * 0.55, z);
        fin.scale.z = depth;
        g.add(fin);
      }
    }
  }

  // 보름달 구슬 + 달무리 고리 + 달가루(영웅 이상).
  let orb = null;
  let orbGlow = null;
  let halo = null;
  const orbU = { uTime: { value: 0 }, uPhase: { value: tier >= 4 ? 1 : 0 }, uGlow: { value: 0 } };
  if (tier >= 3) {
    const r = Math.min(0.026, Math.max(0.012, minor * 0.4));
    const anchor = opts.orbAt ? opts.orbAt(ctx) : at(0.5, 1, 0.45).add(new THREE.Vector3(0, r * 1.7, 0));
    orb = new THREE.Mesh(new THREE.SphereGeometry(r, 32, 24), moonOrbMaterial(orbU));
    orb.position.copy(anchor);
    g.add(orb);
    orbGlow = fxSprite(g, 0xcfdcff);
    orbGlow.visible = true;
    orbGlow.position.copy(anchor);
    halo = new THREE.Group();
    halo.position.copy(anchor);
    const spin = new THREE.Group();
    spin.add(ring(r * 1.9, r * 0.05, kit.silver, { seg: 64, tubeSeg: 6 }));
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * TAU;
      const stud = new THREE.Mesh(new THREE.OctahedronGeometry(r * (i === 0 ? 0.16 : 0.11)), kit.pearl);
      stud.position.set(Math.cos(a) * r * 1.9, Math.sin(a) * r * 1.9, 0);
      spin.add(stud);
    }
    halo.add(spin);
    halo.rotation.set(1.15, 0.2, 0);
    g.add(halo);
    let haloT = 0;
    updates.push((dt, state) => {
      haloT += dt * (0.9 + state.boost * 6);
      spin.rotation.z = haloT;
      halo.rotation.y = 0.2 + Math.sin(haloT * 0.3) * 0.12;
      orb.rotation.y += dt * 0.3;
      const pulse = 0.5 + 0.5 * Math.sin(haloT * 1.7);
      orbGlow.scale.setScalar((r * 4.2 + pulse * r * 0.6) * (1 + state.flare * 0.8) * state.rise);
      orbGlow.material.opacity = (0.35 + pulse * 0.15 + state.flare * 0.4) * state.rise;
      orbU.uGlow.value = state.flare;
      orb.scale.setScalar(Math.max(0.001, state.rise));
      halo.scale.setScalar(Math.max(0.001, state.ring));
    });
    // 달가루 — 무기 둘레에서 피어올라 흩어진다.
    const motes = Array.from({ length: 7 }, (_, i) => ({ s: fxSprite(g, 0xffffff), t: i / 7, life: 1.8, p: new THREE.Vector3(), v: new THREE.Vector3() }));
    const spawn = (m) => {
      m.t = 0;
      m.life = 1.5 + Math.random();
      m.p.copy(at(Math.random() < 0.5 ? 0 : 1, 0.4 + Math.random() * 0.6, 0.1 + Math.random() * 0.8));
      m.v.set((Math.random() - 0.5) * 0.01, 0.008 + Math.random() * 0.01, (Math.random() - 0.5) * 0.01);
    };
    motes.forEach(spawn);
    motes.forEach((m, i) => { m.t = i / motes.length; });
    updates.push((dt) => {
      for (const m of motes) {
        m.t += dt / m.life;
        if (m.t >= 1) spawn(m);
        m.p.addScaledVector(m.v, dt);
        m.s.visible = true;
        m.s.position.copy(m.p);
        m.s.scale.setScalar(0.004 + Math.sin(m.t * Math.PI) * 0.004);
        m.s.material.opacity = Math.sin(m.t * Math.PI) * 0.7;
      }
    });
  }

  // 달의 위상 상감(신성 이상) — 왼쪽 면, 달빛 줄 아래.
  if (tier >= 4) {
    const w = Math.min(0.11, S.z * 0.34);
    const py = (best ? best.y : C.y) - Math.max(0.014, S.y * 0.12);
    const px = sideX(py, C.z - S.z * 0.08);
    if (px !== null) {
      const plate = new THREE.Mesh(new THREE.PlaneGeometry(w, w / 5), new THREE.MeshBasicMaterial({ map: moonPhaseTexture(), transparent: true, depthWrite: false }));
      plate.rotation.y = -Math.PI / 2;
      plate.position.set(px - 0.0012, py, C.z - S.z * 0.08);
      g.add(plate);
    }
    model.flashColor = MOON_GLOW;
  }

  opts.extra?.(model, ctx, updates);

  // 레전드 — 꺼낼 때 달이 떠오르고 고리가 펼쳐진다(0.9초), 쏠 때 달빛이 터진다.
  const state = { rise: 1, ring: 1, flare: 0, boost: 0 };
  let drawT = 1;
  const burst = tier >= 5 ? fxSprite(g, 0xe6eeff) : null;
  const muzzle = opts.muzzleAt ? opts.muzzleAt(ctx) : at(0.5, 0.62, 0);
  let burstT = 1;
  if (tier >= 5) {
    const baseDraw = model.onDraw;
    model.onDraw = () => {
      baseDraw?.();
      drawT = 0;
    };
    const baseRelease = model.onRelease;
    model.onRelease = (...args) => {
      baseRelease?.(...args);
      burstT = 0;
      state.flare = 1;
      state.boost = 1;
    };
  }
  const baseAnimate = model.animate;
  model.animate = (dt, ...rest) => {
    baseAnimate?.(dt, ...rest);
    skyU.uTime.value += dt;
    orbU.uTime.value += dt;
    if (drawT < 1) {
      drawT = Math.min(1, drawT + dt / 0.9);
      state.rise = smoothRamp(drawT, 0.05, 0.5);
      state.ring = fxBack(fxRamp(drawT, 0.25, 0.75));
      state.flare = Math.max(state.flare, 1 - fxRamp(drawT, 0.5, 1));
      if (burst && drawT > 0.7 && drawT - dt / 0.9 <= 0.7) burstT = 0;
    }
    state.flare = Math.max(0, state.flare - dt * 1.6);
    state.boost = Math.max(0, state.boost - dt * 1.4);
    if (burst) {
      burstT = Math.min(1, burstT + dt / 0.35);
      burst.visible = burstT < 1;
      burst.position.copy(muzzle);
      burst.scale.setScalar(0.03 + burstT * 0.09);
      burst.material.opacity = 1 - burstT;
    }
    for (const u of updates) u(dt, state);
  };
  const baseReset = model.reset;
  model.reset = () => {
    baseReset?.();
    drawT = 1;
    state.rise = state.ring = 1;
    state.flare = state.boost = 0;
  };
  return model;
}

// 기본 모델 이름과 등급으로 만드는 함수를 돌려준다.
const moonSkin = (base, tier, opts) => () => dressMoonlight(WEAPON_MODEL_BUILDERS[base](), tier, opts);

// 던진 수류탄의 모양 — 손에 든 폭탄을 그대로 크게 만든다(사용자 지적 — "달토끼 수류탄 스킨 던지면 스킨이 풀린다": 예전엔 던지는
// 순간 기본 국방색 공으로 바뀌었다). 전용 탄(공허 · 에너지 · 픽셀 · 물풍선, main.js의 buildGrenadeMesh)이 없는 달빛 스킨만 여기서
// 만든다. radius는 월드의 수류탄 반지름이다. 해당 없으면 null.
export function thrownGrenadeLook(skinId, radius) {
  let bomb = null;
  let size = 0.05;
  if (skinId === "moonRabbitGrenade") {
    bomb = moonRabbitBomb();
    size = 0.046;
  } else if (skinId === "moonGrenade") {
    bomb = fragBomb();
    moonRecolor(bomb);
    size = 0.055;
  }
  if (!bomb) return null;
  const g = new THREE.Group();
  bomb.scale.setScalar(radius / size);
  g.add(bomb);
  return g;
}

// 달토끼 수류탄(영웅) — 손에 쥔 것이 수류탄이 아니라 보름달 떡 같은 구슬이고, 위로 토끼 귀 둘이 솟아 있다(안전핀 고리는 은빛
// 초승달). 던지는 동작은 수류탄 그대로다(makeGrenade의 폭탄 자리만 바꿨다).
function moonRabbitBomb() {
  const kit = moonKit();
  const b = new THREE.Group();
  const orbU = { uTime: { value: 0.6 }, uPhase: { value: 0 }, uGlow: { value: 0.2 } };
  b.add(new THREE.Mesh(new THREE.SphereGeometry(0.046, 36, 26), moonOrbMaterial(orbU)));
  const inner = new THREE.MeshStandardMaterial({ color: 0xffc8dc, roughness: 0.6, emissive: 0x6a3050, emissiveIntensity: 0.25 });
  for (const side of [-1, 1]) {
    const ear = new THREE.Group();
    const outer = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), kit.pearl);
    outer.scale.set(0.012, 0.042, 0.007);
    const pink = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 10), inner);
    pink.scale.set(0.006, 0.032, 0.003);
    pink.position.z = -0.005;
    ear.add(outer, pink);
    ear.position.set(side * 0.018, 0.074, 0.006);
    ear.rotation.set(-0.15, 0, side * -0.28);
    b.add(ear);
  }
  const pin = moonCrescentMesh(0.016, kit.silver);
  pin.rotation.y = Math.PI / 2;
  pin.position.set(0.03, 0.04, 0.012);
  b.add(pin);
  // 얼굴 쪽 — 작은 계수나무 무늬(달의 바다 대신).
  const tree = box(0.002, 0.02, 0.002, kit.steel, 0, -0.005, -0.046);
  b.add(tree);
  return b;
}

// 월궁 활(레전드) — 사용자 요청 "월궁 활 훨씬 더 고급지게"로 다시 만들었다. 예전에는 보통 활대 뒤에 은 초승달 판을 세웠을
// 뿐이라 "활 + 장식"으로 읽혔다. 이제는 **활 몸 자체가 초승달 하나**다 — 손잡이에서 가장 두껍고 양 끝으로 갈수록 가늘고
// 날카로워지는 월장석(문스톤) 몸에, 가운데를 따라 밤하늘이 상감되고 은 세공선이 그 둘레를 두른다. 안쪽 가장자리는 달빛으로
// 빛나고, 등은 은테다. 쥠 위에는 보름달 메달(달무리 고리), 몸 곳곳에 금빛 계수나무 꽃, 쥠 아래에는 비단 술(노리개)이 늘어져
// 흔들린다. 화살은 진주 살에 초승달 촉이다.
//   - 꺼낼 때(0.9초): 초승달이 손잡이에서 양 끝으로 차오르고(끝에 빛이 선다), 메달이 떠오르며 꽃잎이 흩날린다.
//   - 당길 때: 몸을 따라 흐르는 달빛이 밝아지고 메달이 차오르며, 꽃잎이 화살촉으로 감겨 들고 촉에 달빛이 모인다.
//   - 놓을 때: 초승달 모양의 빛이 앞으로 날아가고 메달이 번쩍이며 술이 튄다. 끼울 때는 시위 가운데로 달빛이 모여 화살이 된다.
// 활 몸은 makeBow가 그리지 않는다(ownFrame) — 시위가 걸리는 자리(활 끝)는 makeBow의 곡선 끝 그대로라, 뿔은 그보다 조금 더
// 앞으로 뻗고 시위는 은 고리에 걸린다.

// 초승달 판 — 등(바깥 원)과 배(안쪽 원) 두 원호 사이. 두 원은 뿔(hornZ, ±hornY)에서 만나고, y=0에서 등은 backZ, 배는 frontZ를
// 지난다. 모양은 (z, y) 평면에 그린 뒤 두께(x)로 밀어낸다. 끝으로 갈수록 두께도 얇아진다(taper).
function moonBowCircle(edgeZ, hornZ, hornY) {
  const c = (edgeZ * edgeZ - hornZ * hornZ - hornY * hornY) / (2 * (edgeZ - hornZ));
  return { c, r: edgeZ - c };
}
function moonBowArcZ(circle, y) {
  return circle.c + Math.sqrt(Math.max(0, circle.r * circle.r - y * y));
}
// 두 원(등 · 배)이 만나는 높이 — 가운데(두께 > 0)에서 끝(두께 0)까지 반으로 나눠 찾는다.
function moonBowMeet(back, front, top) {
  let lo = 0;
  let hi = top;
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    if (moonBowArcZ(back, mid) - moonBowArcZ(front, mid) > 0) lo = mid;
    else hi = mid;
  }
  return lo;
}
// 초승달 몸 — y를 따라 자른 단면(둥근 모서리의 납작한 사각형, 초타원)을 이어 붙인 덩어리. 앞뒤 너비(z)는 두 원호 사이,
// 두께(x)는 half(y)다. 끝에서는 너비와 두께가 함께 0으로 모여 뿔이 뾰족해진다. 평면 도형을 밀어내면(ExtrudeGeometry)
// 가늘고 긴 초승달의 삼각형 분할이 군데군데 빠져서(찍어 보니 띠에 흰 금이 갔다) 직접 짠다.
function moonBowSolid(back, front, half, { slices = 120, ring = 28, power = 0.28, shrink = true } = {}) {
  const meet = moonBowMeet(back, front, Math.min(back.r, front.r) * 0.999);
  const position = [];
  const index = [];
  const w0 = (moonBowArcZ(back, 0) - moonBowArcZ(front, 0)) / 2;
  for (let i = 0; i <= slices; i++) {
    const k = i / slices;
    const y = -meet * Math.cos(k * Math.PI); // 끝 쪽을 촘촘하게
    const zb = moonBowArcZ(back, Math.abs(y));
    const zf = moonBowArcZ(front, Math.abs(y));
    const w = Math.max(0, (zb - zf) / 2);
    const h = half(Math.abs(y)) * (shrink ? 0.3 + 0.7 * Math.sqrt(w / w0) : 1);
    for (let j = 0; j < ring; j++) {
      const t = (j / ring) * TAU;
      const c = Math.cos(t);
      const sn = Math.sin(t);
      position.push(h * Math.sign(c) * Math.abs(c) ** power, y, (zb + zf) / 2 + w * Math.sign(sn) * Math.abs(sn) ** power);
      if (i < slices) {
        const a = i * ring + j;
        const b = i * ring + ((j + 1) % ring);
        index.push(a, a + ring, b, b, a + ring, b + ring); // 바깥에서 볼 때 반시계 — 거꾸로 감으면 바깥 면이 잘려 속이 보였다
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  geo.setIndex(index);
  geo.computeVertexNormals();
  return { geo, meet, halfAt: (ay) => {
    const w = Math.max(0, (moonBowArcZ(back, ay) - moonBowArcZ(front, ay)) / 2);
    return half(ay) * (shrink ? 0.3 + 0.7 * Math.sqrt(w / w0) : 1);
  } };
}

// 월장석 — 진줏빛 몸 속에서 비스듬히 볼수록 푸른 빛이 떠오르고(아둘라레센스), 달빛 한 줄기가 손잡이에서 끝으로 천천히
// 흐른다. uReveal은 꺼낼 때 가운데에서 끝으로 차오르는 정도, uGlow는 당긴 정도 · 놓을 때의 번쩍임이다.
function moonstoneMaterial(u) {
  return new THREE.ShaderMaterial({
    uniforms: u,
    vertexShader: /* glsl */ `
      varying vec3 vPos;
      varying vec3 vN;
      varying vec3 vView;
      void main() {
        vPos = position;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vN = normalize(normalMatrix * normal);
        vView = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uGlow;
      uniform float uReveal;
      uniform float uTipY;
      varying vec3 vPos;
      varying vec3 vN;
      varying vec3 vView;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float vnoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
      }
      void main() {
        float ay = abs(vPos.y) / uTipY;
        if (ay > uReveal + 0.001) discard;
        vec3 n = normalize(vN);
        vec3 v = normalize(vView);
        float ndv = clamp(dot(n, v), 0.0, 1.0);
        vec2 q = vPos.zy * 40.0;
        float cloud = vnoise(q + vec2(0.0, uTime * 0.06)) * 0.6 + vnoise(q * 2.7) * 0.4;
        vec3 base = mix(vec3(0.82, 0.86, 0.96), vec3(0.98, 0.985, 1.0), cloud);
        float sheen = pow(1.0 - ndv, 1.5);
        vec3 adul = vec3(0.42, 0.6, 1.0) * sheen * (0.5 + 0.5 * vnoise(q * 0.6 + uTime * 0.12));
        float flow = fract(uTime * 0.16);
        float band = exp(-pow((ay - flow) * 8.0, 2.0)) * (0.3 + uGlow * 0.6);
        vec3 L = normalize(vec3(-0.45, 0.75, 0.5));
        float diff = 0.7 + 0.3 * max(dot(n, L), 0.0);
        float spec = pow(max(dot(reflect(-L, n), v), 0.0), 30.0) * 0.6;
        vec3 col = base * diff + adul + vec3(0.72, 0.82, 1.0) * (band + uGlow * 0.35) + vec3(spec);
        float edge = uReveal < 0.999 ? smoothstep(uReveal - 0.1, uReveal, ay) : 0.0;
        col += vec3(0.85, 0.9, 1.0) * edge * 1.6;
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

// 상감한 밤하늘 — 깊은 남색에 별이 반짝이고 성운이 천천히 흐른다(활 몸 가운데의 띠).
function moonBowSkyMaterial(u) {
  return new THREE.ShaderMaterial({
    uniforms: u,
    vertexShader: /* glsl */ `
      varying vec3 vPos;
      varying vec3 vN;
      varying vec3 vView;
      void main() {
        vPos = position;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vN = normalize(normalMatrix * normal);
        vView = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uGlow;
      uniform float uReveal;
      uniform float uTipY;
      varying vec3 vPos;
      varying vec3 vN;
      varying vec3 vView;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float vnoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
      }
      void main() {
        if (abs(vPos.y) / uTipY > uReveal + 0.001) discard;
        vec2 q = vPos.zy * 60.0;
        float neb = vnoise(q * 0.5 + vec2(uTime * 0.05, 0.0)) * 0.65 + vnoise(q * 1.3) * 0.35;
        vec3 col = mix(vec3(0.02, 0.03, 0.1), vec3(0.12, 0.14, 0.38), smoothstep(0.35, 0.9, neb));
        col += vec3(0.25, 0.12, 0.4) * smoothstep(0.7, 1.0, neb) * 0.5;
        vec2 cell = floor(q * 2.2);
        vec2 fr = fract(q * 2.2) - 0.5;
        float h = hash(cell);
        float star = step(0.9, h) * smoothstep(0.16, 0.0, length(fr)) * (0.6 + 0.4 * sin(uTime * (2.0 + h * 5.0) + h * 40.0));
        col += vec3(0.85, 0.9, 1.0) * star * 1.4;
        float rim = pow(1.0 - clamp(dot(normalize(vN), normalize(vView)), 0.0, 1.0), 2.0);
        col += vec3(0.35, 0.45, 0.9) * rim * 0.4 + vec3(0.3, 0.4, 0.8) * uGlow * 0.25;
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

// 기존 재질을 복제해 "가운데에서 끝으로 차오르는" 꺼내기 연출을 덧씌운다(은테 · 세공선 · 달빛 가장자리).
function moonRevealMaterial(base, u) {
  const mat = base.clone();
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uReveal = u.uReveal;
    shader.uniforms.uTipY = u.uTipY;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying float vRevealY;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvRevealY = position.y;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform float uReveal;\nuniform float uTipY;\nvarying float vRevealY;")
      .replace("void main() {", "void main() {\n  if (abs(vRevealY) / uTipY > uReveal + 0.001) discard;");
  };
  mat.customProgramCacheKey = () => `moonReveal-${base.type}`;
  return mat;
}

// 계수나무 꽃 — 네 잎 금꽃(달의 궁전에 핀다는 꽃). 가운데에 진주 한 알.
let osmanthusGeo = null;
function osmanthus(size, gold, pearl) {
  if (!osmanthusGeo) {
    // 네 잎 — 극좌표 r(θ)가 잎 끝(0 · 90 · 180 · 270도)에서 크고 잎 사이에서 움푹 들어간다.
    const pts = [];
    for (let i = 0; i < 64; i++) {
      const a = (i / 64) * TAU;
      const r = 0.28 + 0.72 * Math.abs(Math.cos(2 * a)) ** 0.6;
      pts.push(new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r));
    }
    osmanthusGeo = new THREE.ExtrudeGeometry(new THREE.Shape(pts), { depth: 0.12, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.08, bevelSegments: 1, curveSegments: 4 });
  }
  const g = new THREE.Group();
  const flower = new THREE.Mesh(osmanthusGeo, gold);
  flower.scale.setScalar(size);
  g.add(flower);
  const heart = new THREE.Mesh(new THREE.SphereGeometry(size * 0.32, 10, 8), pearl);
  heart.position.z = size * 0.2;
  g.add(heart);
  return g;
}

function moonPalaceBowLook() {
  const kit = moonKit();
  const env = studioEnv();
  const gold = new THREE.MeshStandardMaterial({ color: 0xf3d48a, metalness: 0.85, roughness: 0.25, envMap: env, envMapIntensity: 1.5, emissive: 0x9a7424, emissiveIntensity: 0.55 });
  const silk = new THREE.MeshStandardMaterial({ color: 0x1c2558, metalness: 0.15, roughness: 0.55, emissive: 0x0a1030, emissiveIntensity: 0.4 });
  const silkHi = new THREE.MeshStandardMaterial({ color: 0x3a4a9a, metalness: 0.2, roughness: 0.5 });
  return {
    ownFrame: true, limb: kit.silver, grip: silk, band: kit.silver, rest: kit.silver, string: kit.glow,
    shaft: kit.pearl, tip: kit.silver, fletch: kit.glow,
    decorate(g, curves, arrow) {
      const tip = curves[0].curve.getPoint(1); // 시위가 걸리는 자리(makeBow의 활 끝)
      const hornY = tip.y + 0.03;
      const hornZ = tip.z - 0.05;
      const u = { uTime: { value: 0 }, uGlow: { value: 0 }, uReveal: { value: 1 }, uTipY: { value: hornY } };
      const back = moonBowCircle(0.02, hornZ, hornY); // 등 — 쏘는 사람 쪽
      const front = moonBowCircle(-0.07, hornZ, hornY); // 배 — 과녁 쪽
      const taper = (ay) => 1 - 0.55 * Math.min(1, ay / hornY) ** 2.2;
      const body = new THREE.Group();
      g.add(body);
      const solid = moonBowSolid(back, front, (ay) => 0.0088 * taper(ay));
      body.add(new THREE.Mesh(solid.geo, moonstoneMaterial(u)));

      // 가운데의 밤하늘 띠 — 등 · 배에서 안쪽으로 물러난 작은 초승달. 몸보다 아주 조금 두꺼워 양면에 상감처럼 드러난다.
      const inBack = { c: back.c, r: back.r - 0.016 };
      const inFront = { c: front.c, r: front.r + 0.013 };
      // 두께는 몸의 두께를 그대로 따른다(띠가 몸보다 얇아지는 자리가 있으면 몸이 비쳐 흰 얼룩이 생겼다).
      const inlay = moonBowSolid(inBack, inFront, (ay) => solid.halfAt(ay) + 0.0003, { slices: 100, ring: 24, power: 0.12, shrink: false });
      body.add(new THREE.Mesh(inlay.geo, moonBowSkyMaterial(u)));
      // 은 세공선 — 띠의 둘레(양면).
      const silverR = moonRevealMaterial(kit.silver, u);
      const glowR = moonRevealMaterial(kit.glow, u);
      const surfX = (y, extra = 0) => inlay.halfAt(Math.abs(y)) + extra;
      for (const side of [-1, 1]) {
        const pts = [];
        const N = 60;
        for (let i = 0; i <= N; i++) {
          const y = inlay.meet - (2 * inlay.meet * i) / N;
          pts.push(new THREE.Vector3(side * surfX(y, 0.0006), y, moonBowArcZ(inBack, y)));
        }
        for (let i = 1; i <= N; i++) {
          const y = -inlay.meet + (2 * inlay.meet * i) / N;
          pts.push(new THREE.Vector3(side * surfX(y, 0.0006), y, moonBowArcZ(inFront, y)));
        }
        body.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 240, 0.0009, 5, true), silverR));
      }
      // 등의 은테와 배의 달빛 — 가장자리를 따라 끝에서 끝까지.
      const meet = moonBowMeet(back, front, hornY);
      const edgeLine = (circle, offset, radius, mat) => {
        const pts = [];
        for (let i = 0; i <= 64; i++) {
          const y = (meet - 0.004) * (1 - (2 * i) / 64);
          pts.push(new THREE.Vector3(0, y, moonBowArcZ(circle, y) + offset));
        }
        body.add(new THREE.Mesh(taperedSweep(new THREE.CatmullRomCurve3(pts), (t) => radius * (0.35 + 0.65 * Math.sin(t * Math.PI) ** 0.5), (t, c) => c.set(0xffffff), 96, 8), mat));
      };
      edgeLine(front, -0.0006, 0.0022, glowR);
      // 등 — 쏘는 사람이 늘 보는 면이다. 양 가장자리에 은선 두 줄, 가운데에 달의 위상 보석이 줄지어 박혀 있다(위상이 천천히 돈다).
      for (const side of [-1, 1]) {
        const pts = [];
        for (let i = 0; i <= 64; i++) {
          const y = (meet - 0.01) * (1 - (2 * i) / 64);
          pts.push(new THREE.Vector3(side * solid.halfAt(Math.abs(y)) * 0.82, y, moonBowArcZ(back, Math.abs(y)) + 0.0003));
        }
        body.add(new THREE.Mesh(taperedSweep(new THREE.CatmullRomCurve3(pts), (t) => 0.0011 * (0.4 + 0.6 * Math.sin(t * Math.PI) ** 0.4), (t, c) => c.set(0xffffff), 96, 6), silverR));
      }
      const gems = [];
      for (const y of [0.115, 0.165, 0.215, 0.265, 0.31, -0.115, -0.165, -0.215, -0.265, -0.31]) {
        const gu = { uTime: { value: 0 }, uPhase: { value: 1 }, uGlow: { value: 0 } };
        const zb = moonBowArcZ(back, Math.abs(y));
        const rr = Math.min(0.0044, solid.halfAt(Math.abs(y)) * 0.62);
        const gem = new THREE.Mesh(new THREE.SphereGeometry(rr, 20, 14), moonOrbMaterial(gu));
        gem.position.set(0, y, zb + rr * 0.15);
        body.add(gem);
        body.add(ring(rr * 1.15, rr * 0.22, silverR, { y, z: zb + rr * 0.35, seg: 20, tubeSeg: 5 }));
        gems.push({ gu, offset: y * 30 });
      }

      // 뿔 끝 — 은 덧쇠와 진주, 시위가 걸리는 은 고리(뿔보다 조금 뒤, makeBow의 활 끝 자리).
      for (const { curve, sign } of curves) {
        const t = curve.getPoint(1);
        const edge = new THREE.Vector3(0, t.y, moonBowArcZ(back, Math.abs(t.y)));
        const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.0022, 0.0022, 1, 8), kit.silver);
        const span = t.clone().sub(edge);
        arm.position.copy(edge).addScaledVector(span, 0.5);
        arm.scale.y = span.length();
        arm.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), span.normalize());
        body.add(arm);
        body.add(ring(0.0042, 0.0013, kit.silver, { x: t.x, y: t.y, z: t.z, axis: "x", seg: 14, tubeSeg: 5 }));
        const hornTip = new THREE.Mesh(new THREE.SphereGeometry(0.0045, 14, 10), kit.pearl);
        hornTip.position.set(0, sign * (meet - 0.002), moonBowArcZ(back, meet - 0.002) - 0.002);
        body.add(hornTip);
        const cap = new THREE.Mesh(new THREE.ConeGeometry(0.0052, 0.03, 12, 1, true), kit.silver);
        cap.position.set(0, sign * (meet - 0.018), moonBowArcZ(back, meet - 0.018) - 0.006);
        cap.rotation.x = sign > 0 ? -0.35 : Math.PI + 0.35;
        body.add(cap);
      }

      // 쥠 — 남색 비단을 감고 위아래를 은사로 묶었다.
      body.add(roundedBox(0.026, 0.13, 0.05, 0.011, silk, 0, 0, -0.022));
      for (let i = 0; i < 9; i++) body.add(box(0.027, 0.0015, 0.051, silkHi, 0, -0.056 + i * 0.014, -0.022)); // 비단 결
      for (const y of [0.068, -0.068]) {
        body.add(roundedBox(0.0295, 0.0045, 0.0535, 0.0015, kit.silver, 0, y, -0.022));
        body.add(roundedBox(0.0285, 0.0016, 0.0525, 0.0006, gold, 0, y + Math.sign(y) * 0.0042, -0.022));
      }

      // 보름달 메달 — 쥠 위 왼쪽 면. 은 테두리에 금 빛살 열둘, 달 구슬, 그 둘레를 도는 달무리 고리.
      const MEDAL = new THREE.Vector3(-0.03, 0.1, -0.012);
      const orbU = { uTime: { value: 0 }, uPhase: { value: 1 }, uGlow: { value: 0 } };
      const medal = new THREE.Group();
      medal.position.copy(MEDAL);
      medal.rotation.y = -0.95; // 앞(+Z)이 왼쪽 뒤 — 쏘는 사람 쪽으로 비스듬히 본다(옆면에 붙이면 1인칭에서 모서리만 보였다)
      body.add(medal);
      // 메달을 몸에 거는 은 받침 — 몸 왼쪽 면에서 비스듬히 뻗는다.
      const bracket = cyl(0.0024, 0.0034, 0.024, kit.silver, { axis: "x", seg: 10 });
      bracket.position.set(-0.018, 0.1, -0.02);
      bracket.rotation.y = 0.5;
      body.add(bracket);
      medal.add(ring(0.021, 0.0024, kit.silver, { seg: 40, tubeSeg: 8 }));
      medal.add(ring(0.0245, 0.0009, gold, { seg: 40, tubeSeg: 5 }));
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * TAU;
        const ray = box(0.0016, i % 2 ? 0.006 : 0.0095, 0.0012, gold, Math.cos(a) * (0.029 + (i % 2 ? 0 : 0.0018)), Math.sin(a) * (0.029 + (i % 2 ? 0 : 0.0018)), 0);
        ray.rotation.z = a - Math.PI / 2;
        medal.add(ray);
      }
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.017, 32, 24), moonOrbMaterial(orbU));
      orb.position.z = 0.004;
      medal.add(orb);
      const orbGlow = fxSprite(medal, 0xcfdcff);
      orbGlow.visible = true;
      orbGlow.position.z = 0.012;
      const halo = new THREE.Group();
      halo.rotation.x = 0.5;
      const haloSpin = new THREE.Group();
      haloSpin.add(ring(0.036, 0.0009, kit.silver, { seg: 64, tubeSeg: 5 }));
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * TAU;
        const stud = new THREE.Mesh(new THREE.OctahedronGeometry(i === 0 ? 0.0034 : 0.0022), i === 0 ? kit.pearl : gold);
        stud.position.set(Math.cos(a) * 0.036, Math.sin(a) * 0.036, 0);
        haloSpin.add(stud);
      }
      halo.add(haloSpin);
      medal.add(halo);

      // 계수나무 꽃 — 메달 아래 · 밤하늘 띠 양 끝 근처(왼쪽 면).
      for (const [y, s] of [[0.16, 0.0075], [0.215, 0.006], [-0.16, 0.0075], [-0.215, 0.006], [0.26, 0.0048], [-0.26, 0.0048]]) {
        const f = osmanthus(s, gold, kit.pearl);
        const z = (moonBowArcZ(inBack, Math.abs(y)) + moonBowArcZ(inFront, Math.abs(y))) / 2;
        f.position.set(-surfX(y, 0.0016), y, z);
        f.rotation.set(0, -Math.PI / 2, y * 6);
        body.add(f);
      }
      // 쥠 위아래 등에 꽃 한 송이씩 — 쏘는 사람에게 보이는 자리.
      for (const y of [0.082, -0.082]) {
        const f = osmanthus(0.0062, gold, kit.pearl);
        f.position.set(0, y, moonBowArcZ(back, Math.abs(y)) + 0.0012);
        f.rotation.z = 0.4;
        body.add(f);
      }

      // 노리개 — 쥠 아래에 달린 비단 술. 은 고리 → 금 매듭 → 월장석 구슬 → 은 꼭지 → 남색 술이 늘어지고, 흔들린다.
      // 몸 왼쪽 면에서 은 받침으로 조금 띄워 건다 — 몸 속에 걸면 술이 몸을 뚫고 지나간다.
      const hook = cyl(0.0014, 0.0014, 0.014, kit.silver, { x: -0.0145, y: -0.081, z: -0.03, axis: "x", seg: 8 });
      body.add(hook);
      const tassel = new THREE.Group();
      tassel.position.set(-0.021, -0.082, -0.03);
      body.add(tassel);
      tassel.add(ring(0.0045, 0.0012, kit.silver, { axis: "x", seg: 12, tubeSeg: 5 }));
      const cord = cyl(0.0009, 0.0009, 0.026, silkHi, { y: -0.017, axis: "y", seg: 6 });
      tassel.add(cord);
      const knot = new THREE.Mesh(new THREE.TorusKnotGeometry(0.0042, 0.0013, 40, 6, 2, 3), gold);
      knot.position.y = -0.032;
      tassel.add(knot);
      const bead = new THREE.Mesh(new THREE.SphereGeometry(0.0062, 18, 14), moonstoneMaterial({ ...u, uReveal: { value: 1 } }));
      bead.position.y = -0.045;
      tassel.add(bead);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.0028, 0.0055, 0.008, 14), kit.silver);
      cap.position.y = -0.055;
      tassel.add(cap);
      const strands = new THREE.Group();
      strands.position.y = -0.059;
      tassel.add(strands);
      for (let i = 0; i < 18; i++) {
        const a = (i / 18) * TAU;
        const s = cyl(0.00055, 0.00055, 0.05, i % 3 ? silk : silkHi, { axis: "y", seg: 4 });
        s.position.set(Math.cos(a) * 0.0034, -0.025, Math.sin(a) * 0.0034);
        s.rotation.set(Math.sin(a) * 0.08, 0, -Math.cos(a) * 0.08);
        strands.add(s);
      }
      strands.add(cyl(0.0045, 0.0045, 0.002, kit.silver, { y: -0.002, axis: "y", seg: 14 })); // 술 머리의 은띠

      // 화살 — 진주 살에 은 초승달 촉. 원래 원뿔 촉은 숨긴다.
      arrow.children[1].visible = false;
      const head = moonCrescentMesh(0.016, kit.silver);
      head.rotation.y = -Math.PI / 2; // 볼록한 쪽이 앞(-Z), 뿔이 뒤
      head.position.z = -0.648;
      arrow.add(head);
      const headGlow = fxSprite(arrow, 0xe6eeff);
      for (let i = 0; i < 3; i++) arrow.add(ring(0.0047, 0.0008, kit.silver, { z: -0.6 + i * 0.006, seg: 12, tubeSeg: 4 }));

      // 효과 — 꽃잎(흩날림), 놓을 때 앞으로 나는 초승달 빛, 끼울 때 모이는 빛.
      const petals = Array.from({ length: 12 }, (_, i) => ({ s: fxSprite(g, i % 3 ? 0xffe2a0 : 0xffffff), t: i / 12, life: 2, p: new THREE.Vector3(), v: new THREE.Vector3() }));
      const waveMat = new THREE.MeshBasicMaterial({ color: 0xdfe8ff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
      const wave = moonCrescentMesh(0.07, waveMat);
      // 정면에서 보이는 초승달(☾)이 앞으로 날아간다.
      wave.visible = false;
      wave.userData.reloadProp = true;
      g.add(wave);
      const forge = fxSprite(g, 0xeef3ff);
      const gather = Array.from({ length: 12 }, (_, i) => fxSprite(g, i % 2 ? 0xcfdcff : 0xffe2a0));

      let time = 0;
      let drawn = 0;
      let flare = 0;
      let boost = 0;
      let waveT = 1;
      let drawT = 1;
      let nockT = 1;
      let swingX = 0;
      let swingZ = 0;
      let swingVX = 0;
      let swingVZ = 0;
      const DRAW = 0.9;
      const NOCK = 0.5;
      const spawnPetal = (pt, burst = false) => {
        pt.t = 0;
        pt.life = burst ? 0.9 + Math.random() * 0.5 : 2 + Math.random() * 1.5;
        const y = (Math.random() - 0.5) * 0.7;
        pt.p.set(-0.02 - Math.random() * 0.03, y, (moonBowArcZ(back, Math.abs(y)) + moonBowArcZ(front, Math.abs(y))) / 2);
        if (burst) pt.v.set(-0.05 - Math.random() * 0.08, (Math.random() - 0.5) * 0.12, -0.04 - Math.random() * 0.1);
        else pt.v.set(-0.004 - Math.random() * 0.008, -0.012 - Math.random() * 0.01, (Math.random() - 0.5) * 0.01);
      };
      petals.forEach((pt, i) => { spawnPetal(pt); pt.t = i / petals.length; });
      const hideFx = () => {
        forge.visible = false;
        for (const s of gather) s.visible = false;
      };
      return {
        charge(k) { drawn = Math.max(0, Math.min(1, k)); },
        release() {
          flare = 1;
          boost = 1;
          drawn = 0;
          waveT = 0;
          swingVX += 9;
          swingVZ += (Math.random() - 0.5) * 6;
          petals.forEach((pt, i) => { if (i % 2 === 0) spawnPetal(pt, true); });
        },
        nock() {
          nockT = 0;
          boost = Math.max(boost, 0.6);
          swingVX += 3;
        },
        draw() {
          drawT = 0;
          swingVZ += 4;
          petals.forEach((pt) => spawnPetal(pt, true));
        },
        reset() {
          drawn = flare = boost = 0;
          waveT = drawT = nockT = 1;
          swingX = swingZ = swingVX = swingVZ = 0;
          u.uReveal.value = 1;
          wave.visible = false;
          hideFx();
        },
        animate(dt) {
          time += dt;
          u.uTime.value = time;
          orbU.uTime.value = time;
          for (const gm of gems) {
            gm.gu.uTime.value = time * 0.6 + gm.offset;
            gm.gu.uGlow.value = drawn * 0.5 + flare * 0.8;
          }
          flare = Math.max(0, flare - dt * 1.5);
          boost = Math.max(0, boost - dt * 1.2);
          // 꺼낼 때 — 초승달이 손잡이에서 끝으로 차오르고, 메달이 떠오른다.
          let rise = 1;
          if (drawT < 1) {
            drawT = Math.min(1, drawT + dt / DRAW);
            u.uReveal.value = 0.04 + 0.96 * (1 - (1 - fxRamp(drawT, 0, 0.62)) ** 3);
            rise = fxBack(fxRamp(drawT, 0.3, 0.8));
            flare = Math.max(flare, Math.sin(fxRamp(drawT, 0.55, 1) * Math.PI) * 0.9);
            if (drawT >= 1) u.uReveal.value = 1;
          }
          medal.scale.setScalar(Math.max(0.001, rise));
          u.uGlow.value = drawn * 0.8 + flare * 0.9;
          orbU.uGlow.value = drawn * 0.6 + flare;
          haloSpin.rotation.z += dt * (0.7 + drawn * 3 + boost * 6);
          halo.rotation.y = Math.sin(time * 0.6) * 0.25;
          const pulse = 0.5 + 0.5 * Math.sin(time * 2);
          orbGlow.scale.setScalar((0.07 + pulse * 0.012 + drawn * 0.04) * (1 + flare));
          orbGlow.material.opacity = (0.4 + pulse * 0.12 + drawn * 0.3 + flare * 0.4) * Math.min(1, rise);
          // 화살촉의 달빛 — 당길수록.
          headGlow.visible = drawn > 0.03;
          headGlow.position.set(0, 0, -0.652);
          headGlow.scale.setScalar(0.012 + drawn * 0.05 + Math.sin(time * 9) * 0.002 * drawn);
          headGlow.material.opacity = drawn;
          // 노리개 — 용수철처럼 흔들리고, 가만히 있어도 살랑인다.
          swingVX += (-swingX * 60 - swingVX * 3.2) * dt + Math.sin(time * 1.3) * dt * 0.25;
          swingVZ += (-swingZ * 60 - swingVZ * 3.2) * dt + Math.cos(time * 1.1) * dt * 0.2;
          swingX += swingVX * dt;
          swingZ += swingVZ * dt;
          tassel.rotation.set(swingX * 0.6, 0, swingZ * 0.6);
          strands.rotation.set(swingX * 0.5, time * 0.2, swingZ * 0.5);
          // 꽃잎 — 평소엔 천천히 떨어지고, 당기면 화살촉으로 감겨 든다.
          for (const pt of petals) {
            pt.t += dt / pt.life;
            if (pt.t >= 1) spawnPetal(pt);
            if (drawn > 0.05) {
              const target = _moonPetal.set(0, 0, -0.62);
              pt.v.lerp(target.sub(pt.p).multiplyScalar(1.6), Math.min(1, dt * drawn * 4));
            }
            pt.p.addScaledVector(pt.v, dt);
            pt.s.visible = true;
            pt.s.position.copy(pt.p);
            pt.s.scale.setScalar(0.0045 + Math.sin(pt.t * Math.PI) * 0.004 * (1 + drawn));
            pt.s.material.opacity = Math.sin(pt.t * Math.PI) * (0.55 + drawn * 0.4) * Math.min(1, u.uReveal.value);
          }
          // 놓을 때 — 초승달 빛이 앞으로 날아가며 커지고 흐려진다.
          if (waveT < 1) {
            waveT = Math.min(1, waveT + dt / 0.32);
            wave.visible = waveT < 1;
            wave.position.set(0, 0, -0.1 - waveT * 0.7);
            wave.scale.setScalar(0.5 + (1 - (1 - waveT) ** 2) * 1.6);
            waveMat.opacity = (1 - waveT) ** 1.4 * 0.7;
          }
          // 끼울 때 — 사방의 달빛이 시위 가운데로 모여 화살이 되고, 끼워지는 순간 번쩍인다.
          if (nockT < 1) {
            nockT = Math.min(1, nockT + dt / NOCK);
            gather.forEach((s, i) => {
              const k = (nockT * 1.7 + i / gather.length) % 1;
              const a = i * 2.39;
              const r = 0.3 * (1 - k) ** 1.4;
              s.visible = nockT < 0.8;
              s.position.set(Math.cos(a) * r * 0.4, Math.sin(a) * r, -0.12 - Math.sin(a * 1.3) * r * 0.3);
              s.scale.setScalar(0.006 + k * 0.012);
              s.material.opacity = Math.min(1, k * 2.5) * (1 - fxRamp(nockT, 0.6, 0.8));
            });
            const flash = fxRamp(nockT, 0.55, 0.68) * (1 - fxRamp(nockT, 0.68, 1));
            forge.visible = flash > 0;
            forge.position.set(0, 0, -0.1);
            forge.scale.setScalar(0.04 + flash * 0.22);
            forge.material.opacity = flash;
            if (nockT >= 1) hideFx();
          }
        },
      };
    },
  };
}
const _moonPetal = new THREE.Vector3();
const makeMoonPalaceBow = () => makeBow(moonPalaceBowLook());

// 월식 런처(레전드) — 발사관 앞쪽을 검은 달(원반)이 감싸고 그 둘레로 해의 코로나가 타오른다 — 달이 해를 가린 일식(월식 런처)이다.
// 입구에는 로켓 대신 은빛 테를 두른 검은 달(월식탄)이 물려 있어, 뒤에서 보면 코로나 고리 속에 검은 원이 박힌 일식 그 자체다.
// 쏘면 코로나가 번쩍 커지며 고리가 빨라진다. 몸통은 밤하늘 재질, 위에는 위상이 차고 기우는 구슬.
// 재장전(사용자 요청 — "월식 런처도 전용 소리랑 이팩트, 재장전 모션", 1.3초) — 달이 옆으로 비켜나며 해가 눈부시게 드러나고,
// 왼손바닥 위로 사방의 빛이 감겨 들어 새 검은 달이 응축된다. 손이 그 달을 입구에 밀어 넣으면 달이 다시 해를 가리고, 가장자리에서
// 마지막 햇빛 한 점이 "다이아몬드 반지"로 번쩍인다(reloadAnim.js의 eclipseRite).
const ECLIPSE_SHELL_R = 0.072;
function eclipseExtra(model, ctx, updates) {
  const g = model.group;
  const kit = moonKit();
  // makeRPG의 발사관은 반지름 0.0665, 중심 높이 0.02, 앞 입구 고리가 z -0.4~-0.36이다 — 그 바로 뒤를 감싼다.
  const r = 0.104;
  const front = new THREE.Vector3(0, 0.02, -0.33);
  const moon = new THREE.Group(); // 달 — 재장전 때 옆으로 미끄러져 비켜난다
  moon.position.copy(front);
  g.add(moon);
  moon.add(new THREE.Mesh(new THREE.RingGeometry(0.069, r, 64), kit.dark));
  moon.add(ring(r, 0.0015, kit.silver, { seg: 72, tubeSeg: 5 }));
  // 가운데 구멍(발사관이 지나는 자리)은 비켜났을 때만 메운다 — 그때는 온전한 검은 달로 보여야 한다.
  const moonCore = new THREE.Mesh(new THREE.CircleGeometry(0.0695, 48), kit.dark);
  moonCore.visible = false;
  moonCore.userData.reloadProp = true;
  moon.add(moonCore);
  const corona = new THREE.Mesh(new THREE.RingGeometry(r * 0.98, r * 1.35, 96), new THREE.MeshBasicMaterial({
    color: 0xe6eeff, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
  }));
  corona.position.copy(front);
  corona.userData.reloadProp = true;
  g.add(corona);
  const sun = fxSprite(g, 0xfff3d6); // 달이 비켜났을 때 드러나는 해
  const sunCore = fxSprite(g, 0xffffff);
  const bead = fxSprite(g, 0xffffff); // 다이아몬드 반지 — 월식 가장자리에서 반짝이는 한 점

  // 월식탄 — 입구에 반쯤 물린 검은 달. 가장자리에 달빛 테, 그 바깥에 은 테.
  const shell = new THREE.Group();
  shell.position.set(0, 0.02, -0.47);
  shell.add(new THREE.Mesh(new THREE.SphereGeometry(ECLIPSE_SHELL_R, 32, 24), kit.dark));
  shell.add(ring(ECLIPSE_SHELL_R * 1.01, 0.0016, kit.glow, { seg: 56, tubeSeg: 4 }));
  shell.add(ring(ECLIPSE_SHELL_R * 1.07, 0.0011, kit.silver, { seg: 56, tubeSeg: 4 }));
  const aura = fxSprite(shell, 0xdfe8ff);
  g.add(shell);

  // 재장전 효과 — 응축되는 빛, 다 맞물릴 때 번지는 고리.
  const motes = Array.from({ length: 16 }, (_, i) => fxSprite(g, i % 3 ? 0xdfe8ff : 0xffe7b8));
  const wave = fxRing(g, 0xfff2d8, 0.9);
  const ecl = { glare: 0, ring: 0 };
  const hideFx = () => {
    for (const m of motes) m.visible = false;
    wave.visible = false;
    aura.visible = false;
  };
  const charge = (p) => {
    // 달이 비켜난 정도 — 0.02~0.14에 미끄러져 나갔다가 0.58~0.68에 돌아와 해를 가린다.
    const off = smoothRamp(p, 0.02, 0.14) * (1 - smoothRamp(p, 0.58, 0.68));
    moon.position.set(front.x - off * 0.17, front.y + off * 0.045, front.z + off * 0.01);
    moon.rotation.z = off * 0.6;
    moonCore.visible = off > 0.35;
    ecl.glare = off;
    // 응축 — 손바닥 위 달이 작은 점에서 자라고, 빛이 감겨 든다.
    const grow = smoothRamp(p, 0.2, 0.44);
    shell.scale.setScalar(p < 0.2 ? 0.001 : 0.12 + 0.88 * grow);
    const gather = fxRamp(p, 0.14, 0.2) * (1 - fxRamp(p, 0.42, 0.5));
    motes.forEach((m, i) => {
      const k = (p * 3.2 + i / motes.length) % 1;
      const a = i * 2.39 + k * 4;
      const rr = 0.2 * (1 - k) ** 1.5 + ECLIPSE_SHELL_R * 0.9;
      m.visible = gather > 0.01;
      if (!m.visible) return;
      m.position.set(shell.position.x + Math.cos(a) * rr, shell.position.y + Math.sin(a) * rr, shell.position.z + Math.sin(a * 0.7) * rr * 0.4);
      m.scale.setScalar(0.008 + k * 0.016);
      m.material.opacity = Math.min(1, k * 2.4) * gather;
    });
    aura.visible = p > 0.2 && p < 0.7;
    if (aura.visible) {
      const pulse = 0.5 + 0.5 * Math.sin(p * 60);
      aura.scale.setScalar(0.22 + gather * 0.12 + pulse * 0.02);
      aura.material.opacity = 0.35 + gather * 0.45;
    }
    // 다이아몬드 반지 — 달이 다시 해를 가리는 순간 마지막 햇빛 한 점이 번쩍이고, 고리가 번진다.
    ecl.ring = fxRamp(p, 0.64, 0.68) * (1 - fxRamp(p, 0.68, 0.9));
    const out = fxRamp(p, 0.67, 0.95);
    wave.visible = out > 0 && out < 1;
    if (wave.visible) {
      wave.position.copy(front).setZ(front.z - 0.02);
      wave.scale.setScalar(0.11 + (1 - (1 - out) ** 2) * 0.22);
      wave.material.opacity = (1 - out) * 0.8;
    }
  };
  const endCharge = () => {
    moon.position.copy(front);
    moon.rotation.z = 0;
    moonCore.visible = false;
    shell.scale.setScalar(1);
    ecl.glare = ecl.ring = 0;
    hideFx();
  };

  updates.push((dt, state) => {
    const k = 0.5 + 0.5 * Math.sin(performance.now() / 600);
    corona.scale.setScalar(1 + state.flare * 0.45 + k * 0.04 + ecl.glare * 0.4 + ecl.ring * 0.35);
    corona.material.opacity = Math.min(1, 0.4 + k * 0.15 + state.flare * 0.45 + ecl.glare * 0.5);
    corona.rotation.z += dt * (0.2 + state.boost * 3 + ecl.glare * 2.5);
    sun.visible = sunCore.visible = ecl.glare > 0.01;
    if (sun.visible) {
      sun.position.copy(front).setZ(front.z - 0.005);
      sun.scale.setScalar(0.18 + ecl.glare * 0.26 + k * 0.012);
      sun.material.opacity = ecl.glare;
      sunCore.position.copy(sun.position);
      sunCore.scale.setScalar(0.1 + ecl.glare * 0.08);
      sunCore.material.opacity = ecl.glare;
    }
    bead.visible = true;
    const a = Math.PI * 0.28;
    bead.position.set(moon.position.x + Math.cos(a) * r * 0.98, moon.position.y + Math.sin(a) * r * 0.98, front.z - 0.004);
    bead.scale.setScalar(0.03 + state.flare * 0.05 + k * 0.006 + ecl.ring * 0.26);
    bead.material.opacity = Math.min(1, 0.7 + state.flare * 0.3 + ecl.ring);
  });

  // 쏘면 입구의 검은 달이 날아간다 — 재장전이 다시 물린다(끝나면 reloadAnim이 원래대로 보이게 돌려놓는다).
  const baseRelease = model.onRelease;
  model.onRelease = (...args) => {
    baseRelease?.(...args);
    shell.visible = false;
  };
  const baseReset = model.reset;
  model.reset = () => {
    baseReset?.();
    shell.visible = true;
    endCharge();
  };
  model.reload = {
    style: "eclipseRite", shell, support: model.reload.support,
    palm: [0.012, -0.095, -0.53], palmRot: [0.35, 0, 0], shellOnPalm: [-0.012, 0.105, -0.025],
    charge, endCharge,
  };
}
// RPG 틀에서 로켓을 빼고(검은 달을 쏜다) 달빛 레전드 차림을 입힌다.
function makeEclipseLauncher() {
  const base = makeRPG();
  base.reload.rocket.visible = false;
  base.muzzleZ = -0.56; // 총구 섬광은 검은 달 바로 앞에서 — 로켓 탄두 끝(-0.79)이면 허공에 뜬다
  return dressMoonlight(base, 5, { extra: eclipseExtra, muzzleAt: () => new THREE.Vector3(0, 0.02, -0.55) });
}

// 달빛 뽑기 스킨 — id → 만드는 함수. config.js의 SKINS(drawOnly)와 같은 id다.
const MOON_SKIN_BUILDERS = {
  // 희귀 — 달빛
  moonRifle: moonSkin("assaultRifle", 1),
  moonBurstRifle: moonSkin("burstRifle", 1),
  moonHandgun: moonSkin("handgun", 1),
  moonGrenade: moonSkin("grenade", 1),
  moonMedkit: moonSkin("medkit", 1),
  moonSpray: moonSkin("spray", 1),
  moonPaintball: moonSkin("paintballGun", 1),
  moonSpring: moonSkin("spring", 1),
  moonMine: moonSkin("c4", 1),
  moonFlamethrower: moonSkin("flamethrower", 1),
  // 초희귀 — 초승달
  crescentShotgun: moonSkin("shotgun", 2),
  crescentStrongGun: moonSkin("strongGun", 2),
  crescentDoubleHandgun: moonSkin("doubleHandgun", 2),
  crescentWarhorn: moonSkin("warhorn", 2),
  crescentBombLauncher: moonSkin("bombLauncher", 2),
  crescentMinigun: moonSkin("minigun", 2),
  crescentRpg: moonSkin("rpg", 2),
  // 영웅
  moonbeamSniper: moonSkin("sniper", 3),
  waningScythe: moonSkin("scythe", 3),
  haloHandgun: moonSkin("handgun", 3),
  moonRabbitGrenade: () => makeGrenade(moonRabbitBomb), // 폭탄 자리 자체가 달토끼라 따로 장식하지 않는다
  milkyWaySpray: moonSkin("spray", 3),
  // 신성
  moonbeamMedkit: moonSkin("medkit", 4),
  fullMoonMinigun: moonSkin("minigun", 4),
  moonfireThrower: moonSkin("flamethrower", 4),
  // 레전드
  moonPalaceBow: () => {
    const model = makeMoonPalaceBow();
    model.flashColor = MOON_GLOW;
    return model;
  },
  eclipseLauncher: makeEclipseLauncher,
};

export const WEAPON_MODEL_BUILDERS = {
  assaultRifle: makeRifle,
  burstRifle: makeBurstRifle,
  sniper: makeSniper,
  paintballGun: makePaintballGun,
  handgun: makeHandgun,
  spray: makeSpray,
  rpg: makeRPG,
  bombLauncher: makeBombLauncher,
  voidBombLauncher: makeVoidBombLauncher,
  retroBombLauncher: makeRetroBombLauncher,
  pixelLauncher: makePixelLauncher,
  pixelBombLauncher: makePixelBombLauncher,
  flamethrower: makeFlamethrower,
  minigun: makeMinigun,
  cyberMinigun: makeCyberMinigun, // 미니건 스킨
  shotgun: makeShotgun,
  voidShotgun: makeVoidShotgun, // 산탄총 스킨
  bow: makeBow, // 활 — 시위를 당기는 모델이라 setChargeAmount로 충전 비율을 받는다
  strongGun: makeStrongGun,
  doubleHandgun: makeDoubleHandgun,
  fist: makeFist,
  stopper: makeLasso, // 스토퍼(올가미 밧줄) — 정식 출시 전, 관리자만
  voidStopper: makeVoidLasso, // 스토퍼 스킨 — 공허 사슬(영웅)
  dragonStopper: makeDragonLasso, // 스토퍼 스킨 — 우로보로스 용(레전드)
  knife: makeKnife,
  scythe: makeScythe,
  medkit: makeMedkit,
  warhorn: makeWarhorn,
  spring: makeSpring,
  grenade: makeGrenade, // 손에 수류탄을 들고 던지는 모션이 있다(예전엔 주먹 모델이었다)
  c4: makeC4, // 3번 슬롯 무기가 되면서 손에 드는 모델이 필요해졌다(사용자 확정)
  karambit: makeKarambit, // 칼의 "카람빗" 스킨 — 스킨 id로 등록해 setWeapon이 골라 쓴다
  ak47: makeAK47, // 돌격소총의 "AK47" 스킨 — 마찬가지로 스킨 id로 등록한다
  voidRifle: makeVoidRifle, // 돌격소총 스킨
  akat: makeAkatRifle, // 돌격소총 스킨
  dualWaterGun: makeDualWaterGun, // 더블 핸드건 스킨 둘
  dualEnergyPistol: makeDualEnergyPistol,
  smokeLauncher: makeSmokeLauncher, // 화염방사기 스킨
  waterBalloon: makeWaterBalloon, // 수류탄 스킨 둘
  voidGrenade: makeVoidGrenade,
  calculator: makeCalculator, // 메디킷 스킨
  computerMedkit: makeComputerMedkit, // 메디킷 스킨
  meowMedkit: makeMeowMedkit, // 메디킷 스킨
  voidMedkit: makeVoidMedkit, // 메디킷 스킨
  angelBow: makeAngelBow, // 활 스킨
  pixelBow: makePixelBow,
  cyberHandgun: makeCyberHandgun, // 핸드건 스킨
  speakerphone: makeSpeakerphone, // 워혼 스킨 셋
  beastHorn: makeBeastHorn,
  energyDrink: makeEnergyDrink,
  pixelSniper: makePixelSniper, // 스나이퍼 스킨
  candyLauncher: makeCandyLauncher, // 페인트볼 건 스킨
  pixelPaintball: makePixelPaintball,
  neonKnife: makeNeonKnife, // 칼 스킨(카람빗 말고 하나 더)
  slimeMachine: makeSlimeMachine, // 미니건 스킨
  bubbleCannon: makeBubbleCannon, // 산탄총 스킨
  retroStrongGun: makeRetroStrongGun, // 강력 총 스킨 셋
  crystalStrongGun: makeCrystalStrongGun,
  voidPistol: makeVoidSlitHandgun, // 핸드건 스킨 — 더블 핸드건의 makeVoidPistol(공허 핸드건)과 다른 총이다
  pixelGrenade: makePixelGrenade,
  retroRpg: makeRetroRpg,
  pixelSpray: makePixelSpray,
  crystalSpring: makeCrystalSpring,
  crystalScythe: makeCrystalScythe,
  cyberStrongGun: makeCyberStrongGun,
  retroMinigun: makeRetroMinigun,
  pixelDoubleHandgun: makePixelDoubleHandgun,
  cannonLauncher: makeCannonLauncher,
  voidLauncher: makeVoidLauncher, // RPG 스킨
  pixelRpg: makePixelRpg, // RPG 스킨
  crystalMinigun: makeCrystalMinigun,
  crystalKnife: makeCrystalKnife,
  ultimateKnife: makeMoonlightKnife, // 달빛 칼(얼티밋 등급) — id는 처음 이름 그대로
  ultimateSniper: makeUltimateSniper, // 얼티밋 스나이퍼(얼티밋 등급)
  crystalBow: makeCrystalBow,
  crystalBombLauncher: makeCrystalBombLauncher,
  crystalBurstRifle: makeCrystalBurstRifle,
  energyGrenade: makeEnergyGrenade,
  retroHandgun: makeRetroHandgun,
  voidFlamethrower: makeVoidFlamethrower,
  demonPaintball: makeDemonPaintball,
  voidBurstRifle: makeVoidBurstRifle,
  cyberShotgun: makeCyberShotgun,
  auroraBow: makeAuroraBow,
  voidSpring: makeVoidSpring,
  retroBomb: makeRetroBomb,
  angelRpg: makeAngelRpg,
  retroBurstRifle: makeRetroBurstRifle, // 점사소총 스킨
  auroraBurstRifle: makeAuroraBurstRifle,
  voidSniper: makeVoidSniper, // 스나이퍼 스킨(픽셀 스나이퍼 말고)
  retroSniper: makeRetroSniper,
  energySniper: makeEnergySniper,
  dragonSniper: makeDragonSniper,
  demonSpray: makeDemonSpray, // 스프레이 스킨
  voidSpray: makeVoidSpray,
  cyberSpray: makeCyberSpray,
  demonBow: makeDemonBow, // 활 스킨(천사의 보우 말고)
  pixelFlamethrower: makePixelFlamethrower, // 화염방사기 스킨(연기 발사기 말고)
  voidHandgun: makeDualVoidPistol, // 더블 핸드건 스킨(더블 물총·에너지 피스톨 말고)
  angelPistol: makeDualAngelPistol,
  voidBomb: makeVoidBomb, // C4 스킨 셋
  pixelBomb: makePixelBomb,
  cyberBomb: makeCyberBomb,
  pixelHandgun: makePixelHandgun, // 핸드건 스킨
  voidKnife: makeVoidKnife, // 칼 스킨 둘(카람빗·네온 칼 말고)
  balisong: makeBalisong,
  voidScythe: makeVoidScythe, // 낫 스킨
  reaperScythe: makeReaperScythe,
  pixelScythe: makePixelScythe,
  cyberScythe: makeCyberScythe,
  candySpring: makeCandySpring, // 스프링 스킨 둘
  jumpBooster: makeJumpBooster,
  pixelSpring: makePixelSpring,
  ...MOON_SKIN_BUILDERS, // 달빛 뽑기 스킨 27개(뽑기 전용)
};

export function createViewmodel(aspect) {
  const scene = new THREE.Scene();
  scene.add(new THREE.AmbientLight(0xffffff, 0.85));
  const key = new THREE.DirectionalLight(0xffffff, 0.9);
  key.position.set(-0.5, 1, 1);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x88aaff, 0.35);
  rim.position.set(1, 0.2, -0.6);
  scene.add(rim);
  // 아래에서 올려주는 약한 보조광 — 부품을 잘게 나누고 금속 재질을 쓰기 시작하면서
  // 총 밑면(탄창·그립·방아쇠울)이 통째로 검게 뭉쳐 보였다. 세기를 낮게 둬서 위에서
  // 오는 주광의 명암은 그대로 두고 어두운 쪽 윤곽만 살린다.
  const fill = new THREE.DirectionalLight(0xffffff, 0.3);
  fill.position.set(0.3, -1, 0.4);
  scene.add(fill);

  const camera = new THREE.PerspectiveCamera(55, aspect, 0.01, 10);

  // 총구 화염. 발사할 때만 아주 짧게 보인다.
  const flash = new THREE.Mesh(
    new THREE.SphereGeometry(0.05, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xffcc55, transparent: true, opacity: 0.9 }),
  );
  flash.visible = false;

  const holder = new THREE.Group();
  holder.add(flash);
  scene.add(holder);

  const models = {};
  for (const [id, build] of Object.entries(WEAPON_MODEL_BUILDERS)) models[id] = build();

  // 모델은 미리 다 만들어 두지만 장면(holder)에는 **지금 든 하나만** 단다(setWeapon) — 무기 · 스킨 모델이 100개가 넘어 전부 달아
  // 두면 숨겨 놓아도 three.js가 매 프레임 모든 부품(1만 개 넘게)의 행렬을 다시 계산했다(성능 최적화 — 한 프레임에 약 6ms).
  for (const m of new Set(Object.values(models))) {
    m.group.visible = false;
    // 탄창을 뺐다 넣는 재장전 모션(src/reloadAnim.js) — 모델이 reload 부품을 알려 준 무기만.
    m.reloadAnim = createReloadAnimator(m);
    m.emitSound = (name) => reloadEventHandler?.(name, currentWeaponId); // 재장전이 아닌 동작의 소리(발리송의 묘기)
  }
  let currentWeaponId = null;
  let reloadEventHandler = null;

  const BASE = new THREE.Vector3(0.26, -0.22, -0.62);
  let current = null;
  let recoil = 0;
  let flashTimer = 0;
  let bobT = 0;
  let lowered = 0; // 0=정상, 1=완전히 내림 (재장전·라운드 대기)
  // 0=허리 자세, 1=조준 자세(총의 조준기가 눈앞에 와 있다). 부드럽게 오간다.
  let ads = 0;

  const lerp = (a, b, k) => a + (b - a) * k;

  // 더블 핸드건처럼 def.barrels가 있는 무기 전용 — 다음 발사가 barrels[0]/[1] 중 어느 쪽인지
  // 번갈아 추적하고, 방금 쏜 쪽만 살짝 젖혀지는 반동을 따로 감쇠시킨다.
  let nextBarrel = 0;
  let barrelKick = [];

  // 낫 휘두르기(사용자 요청 — "낫은 좌우로 휘두르는 모션 넣어줘 (스킨들도)") — 휘두를 때마다 **번갈아** 오른쪽 → 왼쪽, 왼쪽 →
  // 오른쪽으로 화면을 가로질러 크게 벤다. 한쪽으로 젖혀 들었다가(0 ~ 0.2) 반대쪽으로 빠르게 베고(0.2 ~ 0.55) 제자리로
  // 돌아온다(0.55 ~ 1). 손 전체(holder)를 움직이므로 낫 스킨 다섯도 모델을 고치지 않고 같은 모션을 탄다. 길이 0.42초 —
  // 낫의 공격 간격(0.5초 안팎)보다 짧아 다음 휘두르기와 겹치지 않는다.
  const SWEEP_TIME = 0.42;
  let sweepWeapon = false;
  let swingT = -1;
  let swingDir = -1;

  // 칼 뒤찌르기 — 모델이 손 전체 클립(KNIFE_BACKSTAB)을 들고 있으면 여기서 튼다. 손목 클립을 따로 가진 스킨은 모델이 onHit에서 튼다.
  let stabClip = null;
  let stabT = 0;

  // 무기 살펴보기(src/inspectAnim.js) — 손 전체에 얹는 동작이라 스킨도 같은 동작을 탄다. 쏘기 · 재장전 · 조준 · 무기 바꾸기 ·
  // 붕대 · 대쉬가 시작되면 부드럽게 멈춘다.
  const inspectAnim = createInspect();

  // skinId가 있고(장착된 스킨) 그 스킨의 모델이 있으면 무기 기본 모델 대신 그걸 쓴다
  // (0. 설계/7. 경제 시스템.md "스킨" — src/profile.js의 equippedSkinFor가 넘겨준다).
  function setWeapon(def, skinId) {
    // 재장전하다 무기를 바꿨으면 그 총의 부품(빠져 있던 탄창 등)을 제자리로 돌려 둔다.
    for (const m of Object.values(models)) m.reloadAnim?.restore();
    if (current) {
      current.group.visible = false;
      holder.remove(current.group);
    }
    currentWeaponId = def.id;
    current = (skinId && models[skinId]) || models[def.id] || models.fist;
    current.group.visible = true;
    holder.add(current.group);
    inspectAnim.cancel(true); // 살펴보다 바꿨으면 새 무기는 제자리에서 든다
    current.reset?.(); // 활 — 쏘다 만 모션/빈 시위 상태로 다시 들리지 않게 되돌린다
    current.onDraw?.(); // 레전드 스킨의 꺼내는 연출
    sweepWeapon = def.id === "scythe"; // 낫 · 낫 스킨 모두
    swingT = -1;
    stabClip = null;
    flash.material.color.set(current.flashColor ?? 0xffcc55); // 물총·에너지 스킨은 불꽃 색이 다르다
    recoil = 1; // 무기를 바꾸면 한 번 들어올리는 느낌
    nextBarrel = 0;
    barrelKick = current.barrels ? current.barrels.map(() => 0) : [];
  }

  function onFire() {
    inspectAnim.cancel();
    recoil = current?.recoilKick ?? 1; // 대포처럼 무거운 스킨은 더 크게 튄다
    if (!current) return;
    if (sweepWeapon) {
      swingT = 0;
      swingDir = -swingDir; // 번갈아
      recoil = 0.2; // 뒤로 튀는 반동은 거의 없앤다 — 옆으로 베는 모션이 주인공이다
    }
    // 활 — 총구 화염 대신 "화살이 날아가는" 모션을 시작한다(사용자 요청).
    current.onRelease?.();
    if (current.barrels) {
      // 왼쪽·오른쪽 총구가 번갈아 발사된다 — 이펙트(화염)도 그때그때 쏜 쪽에서 나온다.
      const i = nextBarrel % current.barrels.length;
      const muzzle = current.barrels[i].muzzle;
      flashTimer = 0.05;
      flash.position.set(muzzle.x, muzzle.y, muzzle.z);
      barrelKick[i] = 1;
      nextBarrel = (nextBarrel + 1) % current.barrels.length;
    } else if (current.muzzleZ !== null) {
      flashTimer = 0.05;
      flash.position.set(0, current.muzzleY ?? 0.01, current.muzzleZ);
    }
  }

  function update(dt, { ammo = 0, reloadCount = 0, moving = false, reloading = false, reloadProgress = 0, ready = true, chargeRatio = 0, aiming = false } = {}) {
    recoil = Math.max(0, recoil - dt * 6);

    // 활 — 당긴 정도를 모델에 그대로 옮기고(시위·화살·당기는 손이 뒤로 끌린다), 쏘는
    // 중·새 화살을 끼우는 중이면 그 모션이 우선한다(makeBow의 animate).
    current?.setAmmo?.(ammo); // 탄 수를 보여 주는 화면이 달린 스킨
    current?.setReloadCount?.(reloadCount); // 들어오는 발 수만큼만 보여 주는 재장전
    current?.animate?.(dt);
    current?.setChargeAmount?.(chargeRatio);

    // 무기 살펴보기 — 조준 · 재장전이 시작되면 멈춘다. 살펴보는 동안은 내려 둔 자세(로비 · 라운드 대기)에서도 들어 올린다.
    if (aiming || reloading) inspectAnim.cancel();
    const ins = inspectAnim.update(dt);
    if (ins.events.length && reloadEventHandler) {
      for (const name of ins.events) reloadEventHandler(name, currentWeaponId);
    }

    // 라운드 대기·사망 등 "지금 쏠 수 없음" 상태는 기존처럼 은은하게 내려가 있는 포즈다.
    const loweredTarget = !ready && !ins.active ? 1 : 0;
    lowered += (loweredTarget - lowered) * Math.min(1, dt * 8);

    // 재장전은 그 위에 얹는 별개의 모션이다 — reloadProgress(0→1)를 sin으로 매핑해
    // 실제 재장전 시간이 짧든 길든 "내려갔다(중간) 다시 올라오는" 동작이 항상 시작·끝에는
    // 0으로 돌아온다. 한때 탄창을 화면에 다 보여주겠다고 총 전체를 화면 중앙·카메라 쪽으로
    // 크게 들어 올려 봤는데, 실제 총 재장전은 총을 들지 않는다 — 사용자가 "왜 총을
    // 들어올리는 거야"라고 지적해 되돌렸다. 이제는 총을 살짝 내려다보듯 숙이는 정도의
    // 작은 동작만 남기고, 탄창/로켓/실린더가 실제로 화면 안에 다 들어오는지는 더 이상
    // 강제하지 않는다(아래 mag/cylinder 애니메이션은 원래 위치에서 그대로 빠졌다 들어온다).
    // 탄창을 뺐다 넣는 모션이 있는 총은 그쪽이 총의 자세(살짝 비틀기)를 정한다(src/reloadAnim.js) —
    // 옛 "살짝 숙였다 드는" 동작은 그런 모션이 없는 무기(활)만 탄다.
    const rel = current?.reloadAnim?.update(reloading, reloadProgress) ?? null;
    if (rel?.events.length && reloadEventHandler) {
      for (const name of rel.events) reloadEventHandler(name, currentWeaponId);
    }
    const rigPos = rel?.rig.pos ?? null;
    const rigRot = rel?.rig.rot ?? null;
    const reloadDip = reloading && !rel ? Math.sin(Math.min(1, reloadProgress) * Math.PI) : 0;

    bobT += moving ? dt * 9 : -bobT * Math.min(1, dt * 6);
    const bobX = moving ? Math.sin(bobT) * 0.012 : 0;
    const bobY = moving ? -Math.abs(Math.cos(bobT)) * 0.01 : 0;

    // ── 조준(ADS) 자세 — 사용자 요청: "그 총에 달려 있는 스코프로 보라고" ──────────
    // 화면에 조준선을 그리는 게 아니라, **총을 눈앞으로 끌어올려 그 총의 조준기를
    // 들여다본다**. 조준기의 렌즈 중심(current.sight)이 카메라 축(x=0, y=0)에 오도록
    // 총 전체를 옮기면, 조준선이 화면 가운데에 저절로 놓이고 총을 흔들면 함께 흔들린다.
    // 조준 중에는 흔들림(bob)도 거의 없어진다 — 숨을 참고 겨누는 느낌이다.
    // 재장전 중엔 조준 자세를 풀어 둔다 — 탄창을 바꾸며 조준경을 들여다볼 수는 없다.
    const adsTarget = aiming && current?.sight && ready && !reloading ? 1 : 0;
    ads += (adsTarget - ads) * Math.min(1, dt * 11);
    const sight = current?.sight;
    const bobScale = 1 - ads * 0.85;

    // 조준 자세에서의 총 위치 — 조준기 렌즈가 원점(=카메라 정면)에 오게 한다.
    // z는 눈에 너무 붙지 않게 조금 앞(-0.1)에 둔다(접안 거리).
    const adsX = sight ? -sight.x : 0;
    const adsY = sight ? -sight.y : 0;
    const adsZ = sight ? -sight.z - 0.1 : BASE.z;

    // 낫 휘두르기 — k는 -1(젖혀 든 쪽 끝) → +1(벤 쪽 끝), amp는 들어가고 빠지는 정도.
    let swX = 0, swY = 0, swZ = 0, swYaw = 0, swRoll = 0, swPitch = 0;
    if (swingT >= 0) {
      swingT += dt / SWEEP_TIME;
      if (swingT >= 1) {
        swingT = -1;
      } else {
        const t = swingT;
        let k;
        let amp;
        if (t < 0.2) {
          const u = t / 0.2;
          k = -(1 - (1 - u) ** 2);
          amp = u;
        } else if (t < 0.55) {
          const u = (t - 0.2) / 0.35;
          k = -1 + 2 * (1 - (1 - u) ** 3);
          amp = 1;
        } else {
          const u = (t - 0.55) / 0.45;
          k = 1;
          amp = 1 - u * u * (3 - 2 * u);
        }
        const d = swingDir;
        const mid = 1 - k * k; // 벨 때(가운데)가 가장 크다
        // 손은 화면 오른쪽에 있어서 오른쪽으로 크게 돌리면 날이 화면 밖으로 나간다 — 휘두르는 동안 손을 조금 왼쪽(가운데)으로
        // 끌어오고, 오른쪽으로 도는 폭은 왼쪽보다 작게 둔다. 그래야 어느 방향으로 베든 날이 화면 안에서 지나간다.
        const turn = d * k; // + 왼쪽을 본다, - 오른쪽을 본다
        swX = (-d * k * 0.15 - 0.11) * amp;
        swY = 0.05 * Math.max(0, -k) * amp - 0.03 * mid * amp;
        swZ = -0.07 * mid * amp;
        swYaw = turn * (turn >= 0 ? 0.85 : 0.45) * amp;
        swRoll = -d * k * 0.38 * amp;
        swPitch = -0.16 * mid * amp;
      }
    }

    // 칼 뒤찌르기(KNIFE_BACKSTAB) — 기본 자세 위에 더한다. shake 구간에서는 손이 잘게 떨린다.
    if (stabClip) {
      stabT += dt;
      if (stabT >= stabClip.dur) {
        stabClip = null;
      } else {
        const c = stabClip;
        const t = stabT;
        const v = balisongTrack;
        swX += v(c.x, t);
        swY += v(c.y, t);
        swZ += v(c.z, t);
        swPitch += v(c.rx, t);
        swYaw += v(c.ry, t);
        swRoll += v(c.rz, t);
        if (c.shake) {
          const amp = Math.sin(Math.PI * fxRamp(t, c.shake[0], c.shake[1])) * c.shake[2];
          swX += Math.sin(t * 97) * amp;
          swY += Math.sin(t * 83 + 1.3) * amp;
          swRoll += Math.sin(t * 71 + 0.4) * amp * 6;
        }
      }
    }

    holder.position.set(
      lerp(BASE.x, adsX, ads) + bobX * bobScale + (rigPos ? rigPos[0] : 0) + swX,
      lerp(BASE.y, adsY, ads) + bobY * bobScale - lowered * 0.22 - reloadDip * 0.08 + (rigPos ? rigPos[1] : 0) + swY,
      lerp(BASE.z, adsZ, ads) + recoil * 0.05 + (rigPos ? rigPos[2] : 0) + swZ,
    );
    holder.rotation.set(
      -recoil * 0.18 * (1 - ads * 0.5) + lowered * 0.7 + reloadDip * 0.18 + (rigRot ? rigRot[0] : 0) + swPitch,
      lowered * 0.3 + (rigRot ? rigRot[1] : 0) + swYaw,
      reloadDip * 0.1 + (rigRot ? rigRot[2] : 0) + swRoll,
    );
    holder.position.x += ins.pos[0];
    holder.position.y += ins.pos[1];
    holder.position.z += ins.pos[2];
    holder.rotation.x += ins.rot[0];
    holder.rotation.y += ins.rot[1];
    holder.rotation.z += ins.rot[2];
    holder.scale.setScalar(ins.scale);

    if (flashTimer > 0) {
      flashTimer -= dt;
      flash.visible = true;
      flash.scale.setScalar((0.8 + Math.random() * 0.7) * (current?.flashScale ?? 1));
    } else {
      flash.visible = false;
    }

    if (current?.barrels) {
      current.barrels.forEach((b, i) => {
        barrelKick[i] = Math.max(0, barrelKick[i] - dt * 8);
        b.group.position.z = barrelKick[i] * 0.035; // 방금 쏜 쪽만 살짝 뒤로 젖혀졌다 돌아온다
      });
    }

  }

  function resize(nextAspect) {
    camera.aspect = nextAspect;
    camera.updateProjectionMatrix();
  }

  // 재장전이 **시작되는 순간**을 모델에 알린다(활이 새 화살을 끼우는 모션에 쓴다).
  // reloadProgress만으로는 "시작한 프레임"을 알 수 없어서 따로 둔다 — main.js가 부른다.
  function onReloadStart() {
    inspectAnim.cancel();
    current?.onReloadStart?.();
  }

  // 무기 살펴보기를 시작한다(main.js — 살펴보기 키). ultimate면 전용 동작(앞으로 띄워 한 바퀴)에 그 스킨의 꺼내기 연출을 다시 튼다.
  function inspect({ ultimate = false } = {}) {
    if (!current) return;
    inspectAnim.start(inspectKindFor(currentWeaponId, ultimate));
    if (ultimate) current.onDraw?.();
  }

  // 낫 대쉬 순간 — 전용 대쉬 연출이 있는 스킨(크리스탈 낫의 onDash)만 받는다. main.js가 부른다.
  function onDash() { inspectAnim.cancel(); current?.onDash?.(); }

  // 메디킷 섬세한 치유 — 붕대를 꺼내 감는 모션(makeMedkit의 startBandage). 다른 무기는 무시한다.
  function startBandage(seconds) { inspectAnim.cancel(); current?.startBandage?.(seconds); }
  function cancelBandage() { current?.cancelBandage?.(); }

  // 재장전 소리 사건(탄창 멈치·빠짐·꽂힘·노리쇠…)을 받을 곳 — main.js가 소리를 낸다.
  function onReloadEvent(fn) { reloadEventHandler = fn; }
  // 근접 무기가 맞혔을 때(main.js의 applyDamage). 칼의 뒤찌르기는 스킨마다 전용 모션을 튼다(KNIFE_BACKSTAB 머리말) — 손 전체 클립은
  // 여기서, 손목 클립을 가진 스킨(발리송 · 크리스탈 칼 · 달빛 칼)은 모델의 onHit에서. 휘두를 때 뒤로 튄 반동은 빼야 찌른 손이 흔들리지 않는다.
  function onMeleeHit(kind) {
    if (kind === "back" && (current?.backstab || current?.onHit)) {
      inspectAnim.cancel();
      recoil = 0;
      if (current.backstab) {
        stabClip = current.backstab;
        stabT = 0;
      }
    }
    current?.onHit?.(kind);
  }

  return {
    scene, camera, setWeapon, onFire, onDash, onReloadStart, update, resize, startBandage, cancelBandage, onReloadEvent, onMeleeHit, inspect,
    get inspecting() { return inspectAnim.active; },
  };
}
