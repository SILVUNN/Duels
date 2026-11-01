// 충전 화면의 보석 미리보기(사용자 요청 — "충전 탭의 보석은 미리보기로 고퀄로 뜨게").
//
// 예전 충전 패키지는 글자 버튼뿐이었다. 이제 무기 상점처럼 오른쪽에서 진짜 3D 보석이 돌아가고, 카드마다 그 패키지의
// 그림이 찍힌다. 패키지가 클수록 보석 더미가 커진다(10개 → 한 알, 300개 → 큰 더미).
//
// 보석은 실제 라운드 브릴리언트 컷을 따라 깎았다(테이블·스타·베젤·어퍼 거들·로어 거들·파빌리온). 진짜 굴절을
// 계산하면 패스가 늘어 무거우므로, 전용 셰이더로 두 겹을 칠한다:
//   1. **안쪽 면** — 시선이 뒷면에서 꺾여 나간 방향으로 가상의 스튜디오 조명을 읽는다. 빨강·초록·파랑을 조금씩 다른
//      방향으로 읽어 다이아몬드의 무지갯빛(분산)을 낸다. 면마다 방향이 달라 돌릴 때마다 조각조각 번쩍인다.
//   2. **바깥 면** — 표면 반사만 더한다(가산 혼합). 비스듬할수록 강하다.
// 두 겹이 투명처럼 겹치므로 깊이 검사로는 보석끼리 가려지지 않는다(더미가 흰 덩어리로 뭉쳤다). 보석은 볼록해서 안쪽 면이
// 윤곽 전체를 덮으므로, 매 프레임 **먼 보석부터 차례로** 그리면 앞 보석이 뒤 보석을 그대로 가린다(sortGems).
// 전용 렌더러를 두고, 충전 화면이 열려 있을 때만 start()/stop()으로 렌더 루프를 켜고 끈다(weaponPreview.js와 같다).
// 코인도 같은 캔버스가 그린다(coinModel.js) — 충전 화면과 상점 상품의 미리보기가 칸 하나로 보석과 코인을 번갈아 보여 준다.
import * as THREE from "three";
import { buildCoinPile } from "./coinModel.js";

const TAU = Math.PI * 2;

// 항상 같은 그림이 나오도록 쓰는 난수(카드 그림과 미리보기의 더미 모양이 같아야 한다).
function seeded(seed) {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

// 라운드 브릴리언트 컷. 지름 2, 위가 크라운, 아래가 파빌리온이다. 면마다 꼭짓점을 따로 두어 각진 면이 그대로
// 보이게 하고(부드러운 법선을 쓰면 구슬이 된다), 면마다 색을 조금씩 달리해 안쪽 빛을 쪼갠다.
const _ab = new THREE.Vector3();
const _ac = new THREE.Vector3();
const _center = new THREE.Vector3();
function brilliantGeometry() {
  const tableR = 0.54;
  const tableY = 0.36;
  const girdleY = 0.018;
  const culetY = -0.88;
  const starR = 0.76;
  const lowerR = 0.24;
  const polar = (r, a, y) => new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r);
  const step = TAU / 8;
  const half = step / 2;
  // 베젤(연)·파빌리온 메인이 한 평면이 되도록, 스타·로어 점의 높이를 그 평면 위로 잡는다.
  const starY = tableY + ((starR * Math.cos(half) - tableR) / (1 - tableR)) * (girdleY - tableY);
  const lowerY = culetY + lowerR * Math.cos(half) * (-girdleY - culetY);

  const T = [], S = [], L = [];
  const G = [], H = []; // 거들 위·아래 16점
  for (let i = 0; i < 8; i++) {
    T.push(polar(tableR, i * step, tableY));
    S.push(polar(starR, i * step + half, starY));
    L.push(polar(lowerR, i * step + half, lowerY));
  }
  for (let i = 0; i < 16; i++) {
    G.push(polar(1, i * half, girdleY));
    H.push(polar(1, i * half, -girdleY));
  }
  const culet = new THREE.Vector3(0, culetY, 0);
  const crownCenter = new THREE.Vector3(0, tableY, 0);
  const at = (list, i) => list[(i + list.length) % list.length];

  const positions = [];
  const colors = [];
  const random = seeded(1234);
  const palette = [0x0f52ff, 0x1a86f8, 0x18a8ff, 0x35d0ff, 0x6a7dff, 0x2a6cff, 0x7fe3ff].map((c) => new THREE.Color(c));
  const facet = (points, tint = null) => {
    const color = tint ?? palette[Math.floor(random() * palette.length)];
    for (let i = 1; i < points.length - 1; i++) {
      // 면이 늘 바깥을 보게 감는다 — 거꾸로 감긴 면은 안쪽 칠에서 빠져 그 자리가 까맣게 뚫린다.
      const tri = [points[0], points[i], points[i + 1]];
      _ab.subVectors(tri[1], tri[0]);
      _ac.subVectors(tri[2], tri[0]);
      _center.copy(tri[0]).add(tri[1]).add(tri[2]);
      if (_ab.cross(_ac).dot(_center) < 0) tri.reverse();
      for (const p of tri) {
        positions.push(p.x, p.y, p.z);
        colors.push(color.r, color.g, color.b);
      }
    }
  };

  for (let i = 0; i < 8; i++) {
    facet([crownCenter, at(T, i + 1), at(T, i)], palette[2]); // 테이블 — 가운데부터 부채꼴로
    facet([at(T, i), at(T, i + 1), at(S, i)]); // 스타
    facet([at(T, i), at(S, i), at(G, i * 2), at(S, i - 1)]); // 베젤
    facet([at(G, i * 2), at(S, i), at(G, i * 2 + 1)]); // 어퍼 거들 둘
    facet([at(G, i * 2 + 1), at(S, i), at(G, i * 2 + 2)]);
    facet([at(H, i * 2), at(L, i - 1), culet, at(L, i)]); // 파빌리온 메인
    facet([at(H, i * 2), at(L, i), at(H, i * 2 + 1)]); // 로어 거들 둘
    facet([at(H, i * 2 + 1), at(L, i), at(H, i * 2 + 2)]);
  }
  for (let i = 0; i < 16; i++) facet([at(G, i), at(G, i + 1), at(H, i + 1), at(H, i)], palette[3]); // 거들 띠

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals(); // 꼭짓점을 공유하지 않으므로 면 법선이 그대로 나온다
  return geo;
}

const GEM_VERTEX = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vWorld;
  varying vec3 vTint;
  void main() {
    vec4 local = vec4(position, 1.0);
    mat3 rotation = mat3(modelMatrix);
    #ifdef USE_INSTANCING
      local = instanceMatrix * local;
      rotation = rotation * mat3(instanceMatrix);
    #endif
    vec4 world = modelMatrix * local;
    vNormal = normalize(rotation * normal);
    vWorld = world.xyz;
    vTint = color;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

// 가상의 스튜디오 — 위가 밝은 하늘빛 바탕 + 뚜렷한 조명판 넷 + 잘게 흩어진 점 조명.
const GEM_STUDIO = /* glsl */ `
  float beam(vec3 d, vec3 to, float a, float b) { return smoothstep(a, b, dot(d, normalize(to))); }
  vec3 studio(vec3 d) {
    float up = 0.5 + 0.5 * d.y;
    vec3 c = mix(vec3(0.015, 0.06, 0.2), vec3(0.42, 0.74, 1.0), up * up);
    c += 3.0 * beam(d, vec3(0.4, 0.8, 0.45), 0.9, 0.97);
    c += 2.4 * beam(d, vec3(-0.7, 0.35, 0.6), 0.88, 0.96);
    c += 1.8 * beam(d, vec3(0.75, -0.1, 0.65), 0.9, 0.96) * vec3(0.85, 0.95, 1.0);
    c += 1.3 * beam(d, vec3(-0.2, -0.7, 0.7), 0.88, 0.96) * vec3(0.6, 0.75, 1.0);
    float grain = sin(d.x * 23.0) * sin(d.y * 19.0) * sin(d.z * 29.0);
    c += 1.5 * smoothstep(0.62, 0.86, grain);
    return c;
  }
`;

const GEM_INNER_FRAGMENT = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vWorld;
  varying vec3 vTint;
  ${GEM_STUDIO}
  void main() {
    vec3 view = normalize(vWorld - cameraPosition);
    vec3 n = normalize(vNormal);
    vec3 r = reflect(view, n);
    // 분산 — 빛깔마다 꺾이는 정도가 달라 살짝 다른 방향을 본다.
    vec3 spread = normalize(cross(r, vec3(0.3, 1.0, 0.2))) * 0.075;
    vec3 c = vec3(studio(normalize(r + spread)).r, studio(r).g, studio(normalize(r - spread)).b);
    float bright = dot(c, vec3(0.3, 0.5, 0.2));
    // 어두운 조각은 면의 파란색, 밝은 조각은 흰빛에 가깝게 — 보석이 까맣게 죽지 않는다.
    vec3 body = vTint * (0.36 + 1.6 * bright);
    gl_FragColor = vec4(body + pow(c, vec3(3.0)) * 0.12, 1.0);
    #include <colorspace_fragment>
  }
`;

const GEM_OUTER_FRAGMENT = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vWorld;
  varying vec3 vTint;
  ${GEM_STUDIO}
  void main() {
    vec3 view = normalize(vWorld - cameraPosition);
    vec3 n = normalize(vNormal);
    float cosine = clamp(dot(-view, n), 0.0, 1.0);
    float fresnel = 0.03 + 0.5 * pow(1.0 - cosine, 4.0);
    vec3 c = studio(reflect(view, n)) * fresnel * vec3(0.72, 0.9, 1.0);
    // 비스듬한 면의 무지갯빛 테.
    c += (0.5 + 0.5 * cos(vec3(0.0, 2.1, 4.2) + cosine * 9.0)) * pow(1.0 - cosine, 2.0) * 0.08;
    // 가산 혼합은 화면 색공간에서 더해지므로 변환하지 않는다 — 변환하면 어두운 반사도 크게 부풀어 보석이 잿빛이 된다.
    gl_FragColor = vec4(c * 0.9, 1.0);
  }
`;

// 반짝임 — 십자로 뻗는 빛.
function sparkleTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext("2d");
  ctx.translate(64, 64);
  const core = ctx.createRadialGradient(0, 0, 0, 0, 0, 30);
  core.addColorStop(0, "rgba(255,255,255,1)");
  core.addColorStop(0.3, "rgba(190,240,255,0.55)");
  core.addColorStop(1, "rgba(120,210,255,0)");
  ctx.fillStyle = core;
  ctx.fillRect(-64, -64, 128, 128);
  for (const [rot, len] of [[0, 62], [Math.PI / 2, 62], [Math.PI / 4, 26], [-Math.PI / 4, 26]]) {
    ctx.save();
    ctx.rotate(rot);
    const beam = ctx.createLinearGradient(-len, 0, len, 0);
    beam.addColorStop(0, "rgba(255,255,255,0)");
    beam.addColorStop(0.5, "rgba(255,255,255,1)");
    beam.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(-len, 0);
    ctx.quadraticCurveTo(0, -2.4, len, 0);
    ctx.quadraticCurveTo(0, 2.4, -len, 0);
    ctx.fill();
    ctx.restore();
  }
  return new THREE.CanvasTexture(canvas);
}

// 패키지별 더미 — 알 수와 더미 크기. 실제 개수를 다 놓으면 300개는 알갱이가 되어 보석이 안 보인다.
const PILES = { 10: { count: 1, radius: 0 }, 50: { count: 6, radius: 0.95 }, 100: { count: 14, radius: 1.3 }, 300: { count: 34, radius: 1.75 } };

// 더미 안 보석들의 자리 — 해바라기 씨 배열로 아래를 깔고 가운데를 높게 쌓는다.
function pileLayout(gems) {
  const { count, radius } = PILES[gems] ?? PILES[10];
  if (count === 1) return [{ position: new THREE.Vector3(0, 0, 0), quaternion: new THREE.Quaternion().setFromEuler(new THREE.Euler(0.62, 0.3, 0.16)), scale: 1.32 }];
  const random = seeded(gems * 7 + 3);
  const out = [];
  for (let i = 0; i < count; i++) {
    const k = (i + 0.5) / count;
    const r = radius * Math.sqrt(k);
    const a = i * 2.39996;
    const y = radius * 0.62 * (1 - k) + (random() - 0.5) * 0.12;
    const scale = (0.62 + random() * 0.2) * (count > 20 ? 0.72 : 0.86);
    // 대부분 테이블이 위·바깥을 보게 눕힌다 — 뒤집힌 보석은 뾰족한 끝만 보여 덜 예쁘다.
    const tilt = new THREE.Euler(0.35 + random() * 0.95, a + random() * 1.2, (random() - 0.5) * 0.9);
    out.push({
      position: new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r),
      quaternion: new THREE.Quaternion().setFromEuler(tilt),
      scale,
    });
  }
  return out;
}

function createLook() {
  const geometry = brilliantGeometry();
  const inner = new THREE.ShaderMaterial({
    vertexShader: GEM_VERTEX, fragmentShader: GEM_INNER_FRAGMENT, vertexColors: true, side: THREE.BackSide,
    transparent: true, depthTest: false, depthWrite: false,
  });
  const outer = new THREE.ShaderMaterial({
    vertexShader: GEM_VERTEX, fragmentShader: GEM_OUTER_FRAGMENT, vertexColors: true, side: THREE.FrontSide,
    transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  return { geometry, inner, outer, sparkle: sparkleTexture() };
}

// 패키지 하나의 보석 더미(그룹). 반짝임 자리도 함께 만든다.
function buildPile(look, gems) {
  const group = new THREE.Group();
  const layout = pileLayout(gems);
  const parts = layout.map((gem) => {
    const part = { node: new THREE.Group(), inner: new THREE.Mesh(look.geometry, look.inner), outer: new THREE.Mesh(look.geometry, look.outer), depth: 0 };
    part.node.position.copy(gem.position);
    part.node.quaternion.copy(gem.quaternion);
    part.node.scale.setScalar(gem.scale);
    part.node.add(part.inner, part.outer);
    group.add(part.node);
    return part;
  });

  const random = seeded(gems + 11);
  const sparkles = [];
  const sparkleCount = Math.min(14, 4 + layout.length);
  const point = new THREE.Vector3();
  for (let i = 0; i < sparkleCount; i++) {
    const gem = layout[i % layout.length];
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: look.sparkle, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, opacity: 0,
    }));
    point.set((random() - 0.5) * 1.5, 0.1 + random() * 0.3, (random() - 0.5) * 1.5).multiplyScalar(gem.scale).applyQuaternion(gem.quaternion).add(gem.position);
    sprite.position.copy(point);
    sprite.renderOrder = 1000; // 보석들 위
    group.add(sprite);
    sparkles.push({ sprite, phase: random() * TAU, speed: 1.2 + random() * 1.6, size: 0.4 + random() * 0.5 });
  }

  // 화면에 맞게 — 더미가 클수록 전체를 줄여 카메라에 다 들어오게 한다.
  const box = new THREE.Box3();
  for (const gem of layout) {
    box.expandByPoint(point.copy(gem.position).addScalar(gem.scale));
    box.expandByPoint(point.copy(gem.position).addScalar(-gem.scale));
  }
  const center = box.getCenter(new THREE.Vector3());
  const size = box.getSize(new THREE.Vector3());
  const holder = new THREE.Group();
  group.position.copy(center).negate();
  holder.add(group);
  holder.scale.setScalar(Math.min(1, 1.36 / (Math.max(size.x, size.y, size.z) / 2)));
  return { holder, sparkles, parts };
}

// 먼 보석부터 그린다(파일 머리말 참고).
const _gemAt = new THREE.Vector3();
function sortGems(pile, camera) {
  pile.holder.updateWorldMatrix(true, true);
  for (const part of pile.parts) part.depth = _gemAt.setFromMatrixPosition(part.node.matrixWorld).distanceToSquared(camera.position);
  pile.parts.sort((a, b) => b.depth - a.depth);
  pile.parts.forEach((part, i) => {
    part.inner.renderOrder = i * 2;
    part.outer.renderOrder = i * 2 + 1;
  });
}

function twinkle(sparkles, time) {
  for (const s of sparkles) {
    const v = Math.pow(Math.max(0, Math.sin(time * s.speed + s.phase)), 10);
    s.sprite.material.opacity = v;
    s.sprite.scale.setScalar(s.size * (0.35 + v * 0.75));
    s.sprite.material.rotation = time * 0.3 + s.phase;
  }
}

function makeRenderer(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setClearColor(0x000000, 0);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  return renderer;
}

function makeScene() {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 30);
  camera.position.set(0, 1.5, 5.6);
  camera.lookAt(0, 0, 0);
  // 보석은 자체 셰이더라 조명을 받지 않는다 — 이 빛은 코인을 위한 것이다.
  scene.add(new THREE.AmbientLight(0xffffff, 0.5));
  const key = new THREE.DirectionalLight(0xfff2d8, 2.2);
  key.position.set(2, 4, 4);
  scene.add(key);
  return { scene, camera };
}

export function createGemPreview(canvas) {
  let renderer;
  try {
    renderer = makeRenderer(canvas);
  } catch {
    return { setPackage() {}, setCoins() {}, start() {}, stop() {} }; // WebGL이 없으면 카드와 글자만으로 동작한다
  }
  const look = createLook();
  const { scene, camera } = makeScene();
  const pivot = new THREE.Group();
  scene.add(pivot);
  const built = new Map();
  const builtCoins = new Map();
  let current = null;
  let raf = null;
  let last = 0;
  let time = 0;

  function setPackage(gems) {
    if (!built.has(gems)) {
      const pile = buildPile(look, gems);
      pivot.add(pile.holder);
      built.set(gems, pile);
    }
    for (const pile of built.values()) pile.holder.visible = false;
    for (const coins of builtCoins.values()) coins.visible = false;
    current = built.get(gems);
    current.holder.visible = true;
  }

  function setCoins(pile) {
    if (!builtCoins.has(pile)) {
      const coins = buildCoinPile(pile);
      pivot.add(coins);
      builtCoins.set(pile, coins);
    }
    for (const gemPile of built.values()) gemPile.holder.visible = false;
    for (const coins of builtCoins.values()) coins.visible = false;
    current = null;
    builtCoins.get(pile).visible = true;
  }

  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000 || 0);
    last = now;
    time += dt;
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (w && h) {
      const pr = renderer.getPixelRatio();
      if (canvas.width !== Math.floor(w * pr) || canvas.height !== Math.floor(h * pr)) {
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
      }
    }
    pivot.rotation.y = time * 0.55;
    pivot.rotation.x = Math.sin(time * 0.6) * 0.06; // 면이 번갈아 빛을 받도록 살짝 끄덕인다
    pivot.position.y = Math.sin(time * 1.1) * 0.03;
    if (current) {
      twinkle(current.sparkles, time);
      sortGems(current, camera);
    }
    renderer.render(scene, camera);
  }

  return {
    setPackage,
    setCoins,
    start() {
      if (raf != null) return;
      last = performance.now();
      raf = requestAnimationFrame(frame);
    },
    stop() {
      if (raf != null) cancelAnimationFrame(raf);
      raf = null;
    },
    // 검사용 — 렌더 루프 없이 시각 t의 한 장을 그린다.
    renderAt(t) {
      time = t;
      last = performance.now();
      frame(last);
      cancelAnimationFrame(raf);
      raf = null;
    },
  };
}

// 카드 그림 — 패키지마다 한 장씩 찍어 dataURL로 돌려준다. 충전 화면을 처음 열 때 한 번만 부른다.
export function renderGemThumbnails(packages, { width = 200, height = 130 } = {}) {
  const out = new Map();
  let renderer;
  const canvas = document.createElement("canvas");
  try {
    renderer = makeRenderer(canvas);
  } catch {
    return out;
  }
  renderer.setSize(width, height, false);
  const look = createLook();
  const { scene, camera } = makeScene();
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  for (const gems of packages) {
    const pile = buildPile(look, gems);
    pile.holder.rotation.set(0.04, gems === 10 ? 0.3 : 1.5, 0); // 면이 고르게 빛나는 각도(찍어 보고 골랐다)
    scene.add(pile.holder);
    twinkle(pile.sparkles, 2.1);
    sortGems(pile, camera);
    renderer.render(scene, camera);
    out.set(gems, canvas.toDataURL("image/png"));
    scene.remove(pile.holder);
  }
  renderer.dispose();
  renderer.forceContextLoss?.();
  return out;
}

// 지급량을 가장 가까운 더미 그림으로 고른다 — 상점 상품은 관리자가 정한 아무 수나 담을 수 있다.
export function gemPileFor(gems) {
  if (gems <= 25) return 10;
  if (gems <= 75) return 50;
  if (gems <= 200) return 100;
  return 300;
}

// 코인 카드 그림 — 보석과 같은 방식으로 더미마다 한 장씩 찍는다.
export function renderCoinThumbnails(piles, { width = 200, height = 130 } = {}) {
  const out = new Map();
  let renderer;
  const canvas = document.createElement("canvas");
  try {
    renderer = makeRenderer(canvas);
  } catch {
    return out;
  }
  renderer.setSize(width, height, false);
  const { scene, camera } = makeScene();
  camera.aspect = width / height;
  camera.position.set(0, 1.25, 4.3); // 카드가 작아 보석보다 가까이서 찍는다 — 코인은 납작해서 같은 거리면 작게 나온다
  camera.lookAt(0, 0, 0);
  camera.updateProjectionMatrix();
  for (const pile of piles) {
    const holder = buildCoinPile(pile);
    holder.rotation.y = pile === 1 ? 0.45 : -0.28;
    scene.add(holder);
    renderer.render(scene, camera);
    out.set(pile, canvas.toDataURL("image/png"));
    scene.remove(holder);
  }
  renderer.dispose();
  renderer.forceContextLoss?.();
  return out;
}
