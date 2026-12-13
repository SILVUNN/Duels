// 무기 상점의 3D 미리보기 (사용자 요청 — "무기 상점을 인게임에서 나오는 총들 ... 미리보기처럼
// 무슨 무기인지 겉모습을 보여주고, 보석으로 잠금해제하면 얻는 모션도 넣어줘").
//
// 상점 목록의 무기에 커서를 올리면(또는 키보드로 옮기면) 그 무기를 천천히 돌려 보여준다.
// 모델은 1인칭 뷰모델과 같은 빌더(src/viewmodel.js의 WEAPON_MODEL_BUILDERS)로 만든다 —
// 상점용 그림을 따로 그리지 않으므로 "상점에서 본 생김새 ≠ 실제로 드는 생김새"가 될 일이
// 없다. 다만 손·소매(makeHand가 userData.isHand를 붙여 둔 그룹)는 떼어낸다: 1인칭에서는
// 손이 있어야 자연스럽지만 상점에서는 무기 자체를 가린다.
//
// 랭크 배지(src/rankBadge.js)와 같은 이유로 전용 씬·카메라·렌더러를 따로 두고, 상점이 열려
// 있을 때만 start()/stop()으로 렌더 루프를 켜고 끈다. 캔버스 크기는 매 프레임 다시 재므로
// "확대" 버튼으로 캔버스가 커져도(src/ui.js) 여기서 따로 할 일이 없다.
import * as THREE from "three";
import { WEAPON_MODEL_BUILDERS } from "./viewmodel.js";
import { studioEnv } from "./studioEnv.js";

// 무기마다 실제 크기가 제각각(미니건 vs 칼)이라 그대로 두면 칼은 점처럼 작고 미니건은
// 화면을 넘긴다. 회전해도 안 잘리는 크기로 맞추되(= 세로축 회전 반경 기준), 배율에 상한을
// 둬서 작은 무기가 소총만큼 커져 보이지는 않게 한다 — 상점에서도 "큰 총/작은 총"이 느껴진다.
const TARGET_RADIUS = 0.5;
const MIN_SCALE = 0.6;
const MAX_SCALE = 1.6;

const IDLE_SPIN = 0.6; // 제자리 회전 속도(rad/s)
const UNLOCK_SECONDS = 1.9; // 잠금 해제 모션 길이 (사용자 요청 — "사는것을 더 화려하게")
const SPARK_COUNT = 30;

const easeOut = (x) => 1 - (1 - x) ** 3;
// 구간 [a, b]에서만 0 → 1로 흐르는 진행도. 연출 조각들(섬광·고리·불꽃)을 서로 조금씩
// 어긋나게 터뜨리는 데 쓴다 — 한꺼번에 터지면 한 덩어리로 보여서 되레 심심하다.
const span = (p, a, b) => Math.min(1, Math.max(0, (p - a) / (b - a)));

// 보이는 부품만으로 잰 상자 — Box3.setFromObject는 숨긴 부품(메디킷의 붕대 · 붕대 감는 팔처럼 쓸 때만 나오는 것)까지 넣어서, 모델이
// 작아지고 한쪽으로 밀려 보였다(사용자 지적 — 월광 메디킷 "초점이..."). 숨은 가지는 통째로 건너뛰고, 빛 알갱이(스프라이트)도 뺀다.
const _vbTmp = new THREE.Box3();
function visibleBox(root) {
  const box = new THREE.Box3();
  root.updateWorldMatrix(true, true);
  root.traverseVisible((obj) => {
    if (obj.isSprite || !obj.geometry) return;
    if (obj.isInstancedMesh) {
      if (obj.count === 0) return;
      obj.computeBoundingBox();
      _vbTmp.copy(obj.boundingBox);
    } else if (obj.isMesh || obj.isLine || obj.isPoints) {
      if (!obj.geometry.boundingBox) obj.geometry.computeBoundingBox();
      _vbTmp.copy(obj.geometry.boundingBox);
    } else return;
    box.union(_vbTmp.applyMatrix4(obj.matrixWorld));
  });
  return box.isEmpty() ? new THREE.Box3().setFromObject(root) : box;
}

export function createWeaponPreview(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.05, 20);

  // 금속이 빛을 비추게 한다 — 무기 재질은 1인칭과 공유하므로 재질이 아니라 장면에 건다(사용자 요청 — 상점을 더 세련되게).
  scene.environment = studioEnv();
  scene.add(new THREE.AmbientLight(0xffffff, 0.48));
  const key = new THREE.DirectionalLight(0xffffff, 1.1);
  key.position.set(2, 3, 4);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x88aaff, 0.5);
  rim.position.set(-2, -1, -3);
  scene.add(rim);
  // 아래에서 올려주는 보조광 — 무기가 돌아가며 밑면이 정면으로 올 때 통째로 검게 보이지
  // 않게 한다(1인칭 뷰모델에 넣은 것과 같은 이유).
  const fill = new THREE.DirectionalLight(0xffffff, 0.35);
  fill.position.set(0.5, -2, 1.5);
  scene.add(fill);

  // 돌아가는 축. 무기 모델(pivot)은 이 안에 들어가고, 회전은 항상 이 그룹에만 준다.
  const holder = new THREE.Group();
  scene.add(holder);

  // 진열대 — 어두운 유리판과 빛나는 테. 물건이 허공이 아니라 전시대 위에 놓여 보인다. 테의 색은 희귀도를 따른다(setAccent).
  const plinth = new THREE.Group();
  plinth.position.y = -0.44;
  plinth.add(new THREE.Mesh(
    new THREE.CylinderGeometry(0.5, 0.53, 0.026, 72),
    new THREE.MeshStandardMaterial({ color: 0x10131a, metalness: 0.9, roughness: 0.2 }),
  ));
  const accentMat = new THREE.MeshBasicMaterial({ color: 0xffd166 });
  const accentRing = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.0028, 8, 96), accentMat);
  accentRing.rotation.x = Math.PI / 2;
  accentRing.position.y = 0.014;
  plinth.add(accentRing);
  const poolCanvas = document.createElement("canvas");
  poolCanvas.width = poolCanvas.height = 128;
  const poolCtx = poolCanvas.getContext("2d");
  const poolGrad = poolCtx.createRadialGradient(64, 64, 0, 64, 64, 64);
  poolGrad.addColorStop(0, "rgba(255,255,255,0.26)");
  poolGrad.addColorStop(0.6, "rgba(255,255,255,0.05)");
  poolGrad.addColorStop(1, "rgba(255,255,255,0)");
  poolCtx.fillStyle = poolGrad;
  poolCtx.fillRect(0, 0, 128, 128);
  const poolMat = new THREE.MeshBasicMaterial({
    map: new THREE.CanvasTexture(poolCanvas), color: 0xffd166, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const pool = new THREE.Mesh(new THREE.CircleGeometry(0.49, 48), poolMat); // 판 위에 고인 빛
  pool.rotation.x = -Math.PI / 2;
  pool.position.y = 0.0135;
  plinth.add(pool);
  scene.add(plinth);

  // 끌어서 돌려 본다 — 손을 떼면 잠시 뒤 다시 천천히 돈다.
  let dragging = false;
  let dragX = 0;
  let dragY = 0;
  let spinResumeAt = 0;
  let pitch = 0;
  canvas.style.touchAction = "none";
  canvas.addEventListener("pointerdown", (e) => {
    dragging = true;
    dragX = e.clientX;
    dragY = e.clientY;
    canvas.setPointerCapture?.(e.pointerId);
    e.stopPropagation();
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!dragging) return;
    holder.rotation.y += (e.clientX - dragX) * 0.012;
    pitch = Math.max(-0.6, Math.min(0.8, pitch + (e.clientY - dragY) * 0.008));
    dragX = e.clientX;
    dragY = e.clientY;
  });
  const endDrag = () => {
    dragging = false;
    spinResumeAt = performance.now() + 1400;
  };
  canvas.addEventListener("pointerup", endDrag);
  canvas.addEventListener("pointercancel", endDrag);

  // ── 잠금 해제 연출 소품 ──────────────────────────────────────────────
  // 전부 전용 재질이라 여기서 색·투명도를 바꿔도 무기 재질(viewmodel.js의 METAL/DARK 등 —
  // 1인칭 뷰모델과 공유한다)에는 영향이 없다.

  // 가운데서 터지는 섬광 구체.
  const flashMat = new THREE.MeshBasicMaterial({ color: 0xfff3cf, transparent: true, opacity: 0 });
  const flash = new THREE.Mesh(new THREE.SphereGeometry(0.3, 16, 16), flashMat);
  flash.visible = false;
  scene.add(flash);

  // 퍼져 나가는 고리 세 겹 — 하나는 카메라를 향해, 하나는 바닥에 눕혀, 하나는 비스듬히
  // 교차시켜 "한 방향으로만 퍼지는 납작한 원"으로 보이지 않게 한다.
  function makeRing(tube, rotX, rotY, delay) {
    const mat = new THREE.MeshBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0 });
    const mesh = new THREE.Mesh(new THREE.TorusGeometry(0.4, tube, 8, 48), mat);
    mesh.rotation.set(rotX, rotY, 0);
    mesh.visible = false;
    scene.add(mesh);
    return { mesh, mat, delay };
  }
  const rings = [
    makeRing(0.022, -0.18, 0, 0),
    makeRing(0.016, Math.PI / 2, 0, 0.09),
    makeRing(0.014, -0.18, Math.PI / 3, 0.18),
  ];

  // 사방으로 튀는 금색 불꽃.
  const sparkMat = new THREE.MeshBasicMaterial({ color: 0xffe9a8, transparent: true, opacity: 0 });
  const sparkGeo = new THREE.BoxGeometry(0.028, 0.028, 0.028);
  const sparks = new THREE.Group();
  sparks.visible = false;
  for (let i = 0; i < SPARK_COUNT; i++) {
    const spark = new THREE.Mesh(sparkGeo, sparkMat);
    // 구면에 고르게 흩어진 방향 — z를 균등 추출해야 극 쪽으로 뭉치지 않는다.
    const z = Math.random() * 2 - 1;
    const a = Math.random() * Math.PI * 2;
    const r = Math.sqrt(1 - z * z);
    spark.userData.dir = new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, z);
    spark.userData.speed = 0.8 + Math.random() * 1.1;
    spark.userData.spin = (Math.random() - 0.5) * 14;
    sparks.add(spark);
  }
  scene.add(sparks);

  const built = new Map(); // 무기 id → 이미 만들어 둔 pivot (처음 볼 때 한 번만 만든다)
  let currentId = null;
  let rafId = null;
  let lastTime = 0;
  let unlockT = -1; // 음수 = 모션 없음

  // 손·소매를 떼어낸다. 주먹(=수류탄 대체 모델)처럼 떼면 아무것도 안 남는 무기는 그대로 둔다.
  function stripHands(group) {
    const hands = [];
    group.traverse((obj) => {
      if (obj.userData.isHand || obj.userData.reloadProp) hands.push(obj); // 재장전 소품도 뗀다(숨겨 둬도 크기 계산에 들어간다)
    });
    const parents = hands.map((h) => h.parent);
    for (const h of hands) h.removeFromParent();
    if (new THREE.Box3().setFromObject(group).isEmpty()) {
      hands.forEach((h, i) => parents[i].add(h)); // 손이 곧 무기인 모델 — 되돌린다
    }
  }

  // 모델의 중심을 원점으로 옮기고, 회전해도 화면에 들어오는 크기로 맞춘다.
  function frame(pivot, group) {
    const box = visibleBox(group);
    group.position.sub(box.getCenter(new THREE.Vector3()));
    const size = box.getSize(new THREE.Vector3());
    const spinRadius = Math.hypot(size.x, size.z) / 2; // 세로축으로 돌 때 쓸고 지나는 반경
    const needed = Math.max(spinRadius, size.y / 2, 0.01);
    pivot.scale.setScalar(
      Math.min(MAX_SCALE, Math.max(MIN_SCALE, TARGET_RADIUS / needed)),
    );
  }

  function pivotFor(weaponId) {
    if (built.has(weaponId)) return built.get(weaponId);
    const build = WEAPON_MODEL_BUILDERS[weaponId] ?? WEAPON_MODEL_BUILDERS.fist;
    const model = build();
    const pivot = new THREE.Group();
    pivot.add(model.group);
    stripHands(model.group);
    frame(pivot, model.group);
    pivot.visible = false;
    holder.add(pivot);
    built.set(weaponId, pivot);
    return pivot;
  }

  function endUnlockMotion() {
    unlockT = -1;
    flash.visible = false;
    sparks.visible = false;
    for (const ring of rings) ring.mesh.visible = false;
    key.intensity = 1.1;
    holder.scale.setScalar(1);
  }

  function setWeapon(weaponId) {
    if (weaponId === currentId) return;
    currentId = weaponId;
    for (const pivot of built.values()) pivot.visible = false;
    pivotFor(weaponId).visible = true;
    holder.rotation.y = -0.7; // 바꿀 때마다 같은 3/4 각도에서 시작한다
    pitch = 0;
    endUnlockMotion();
  }

  // 보석으로 잠금 해제한 직후 호출한다 — 섬광이 터지고 고리 세 겹이 퍼지며 금색 불꽃이
  // 사방으로 튀는 동안, 무기가 작게 움츠렸다 크게 튀어오르며 빠르게 돈다. 끝나면 평소의
  // 느린 제자리 회전으로 자연스럽게 이어진다.
  function playUnlockMotion() {
    unlockT = 0;
    flash.visible = true;
    sparks.visible = true;
    for (const ring of rings) ring.mesh.visible = true;
    for (const spark of sparks.children) {
      spark.position.set(0, 0, 0);
      spark.rotation.set(0, 0, 0);
      spark.scale.setScalar(1);
    }
  }

  function resize() {
    const w = canvas.clientWidth || 1;
    const h = canvas.clientHeight || 1;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // 세로로 길쭉한 캔버스에서는 가로 화각이 좁아 긴 총이 잘린다 — 그만큼 카메라를 뒤로 뺀다.
    const pull = camera.aspect < 1 ? 1 / camera.aspect : 1;
    camera.position.set(0, 0.26 * pull, 2.45 * pull);
    camera.lookAt(0, -0.07, 0);
    camera.updateProjectionMatrix();
  }

  // 잠금 해제 모션 한 프레임. 무기 자체의 움직임(회전 가속·크기·높이)만 돌려주고, 소품은
  // 여기서 직접 갱신한다.
  function stepUnlock(dt) {
    unlockT += dt;
    const p = Math.min(1, unlockT / UNLOCK_SECONDS);

    // 섬광 — 가장 먼저, 가장 짧게 터진다.
    const f = span(p, 0, 0.22);
    flash.scale.setScalar(0.2 + easeOut(f) * 2.2);
    flashMat.opacity = (1 - f) * 0.95;

    // 고리 — 조금씩 늦게 출발해 차례로 퍼진다.
    for (const ring of rings) {
      const r = span(p, ring.delay, ring.delay + 0.5);
      ring.mesh.scale.setScalar(0.25 + easeOut(r) * 2.6);
      ring.mat.opacity = (1 - r) * 0.9;
    }

    // 불꽃 — 튀어 나가며 중력에 끌려 내려가고, 점점 작아지며 사라진다.
    const s = span(p, 0.02, 0.75);
    for (const spark of sparks.children) {
      const d = spark.userData.dir;
      const reach = easeOut(s) * spark.userData.speed;
      spark.position.set(d.x * reach, d.y * reach - s * s * 0.5, d.z * reach);
      spark.rotation.x += spark.userData.spin * dt;
      spark.rotation.y += spark.userData.spin * dt;
      spark.scale.setScalar(Math.max(0.01, 1 - s));
    }
    sparkMat.opacity = 1 - s;

    // 조명도 같이 번쩍인다 — 무기 표면 자체가 밝아져야 "빛이 터졌다"로 읽힌다.
    key.intensity = 1.1 + (1 - span(p, 0, 0.4)) * 2.4;

    if (p >= 1) endUnlockMotion();

    return {
      spin: IDLE_SPIN + (1 - p) ** 2 * 13, // 빠르게 돌다가 평소 속도로 잦아든다
      // 0.4배로 움츠렸다 1.35배까지 튀어오른 뒤 제 크기로 내려앉는다.
      pop: p < 0.3
        ? 0.4 + easeOut(p / 0.3) * 0.95
        : 1.35 - easeOut(span(p, 0.3, 0.8)) * 0.35,
      // 떠올랐다 가라앉는다 — 제자리에서 커지기만 하는 것보다 "받았다"는 느낌이 산다.
      lift: Math.sin(span(p, 0, 0.85) * Math.PI) * 0.1,
    };
  }

  function tick(now) {
    const dt = Math.min(0.05, lastTime ? (now - lastTime) / 1000 : 0.016);
    lastTime = now;

    const motion = unlockT >= 0 ? stepUnlock(dt) : null;

    if (motion || (!dragging && now >= spinResumeAt)) holder.rotation.y += dt * (motion?.spin ?? IDLE_SPIN);
    if (!dragging && now >= spinResumeAt) pitch *= Math.max(0, 1 - dt * 3);
    holder.rotation.x = pitch;
    holder.scale.setScalar(motion?.pop ?? 1);
    // 은은하게 떠 있는 느낌 + 해제 모션의 상승.
    holder.position.y = Math.sin(now / 1000 * 1.4) * 0.03 + (motion?.lift ?? 0);
    rim.intensity = 0.5 + Math.sin(now / 1000 * 2.2) * 0.15;

    resize();
    renderer.render(scene, camera);
    rafId = requestAnimationFrame(tick);
  }

  function start() {
    if (rafId !== null) return;
    lastTime = 0;
    resize();
    rafId = requestAnimationFrame(tick);
  }

  function stop() {
    if (rafId !== null) cancelAnimationFrame(rafId);
    rafId = null;
  }

  // 진열대 빛의 색 — CSS 색 문자열을 그대로 받는다(희귀도 색은 style.css가 원본이다).
  function setAccent(color) {
    accentMat.color.set(color);
    poolMat.color.set(color);
  }

  return { setWeapon, setAccent, playUnlockMotion, start, stop };
}

// ── 상점 카드 썸네일 (사용자 요청 — "무기 상점이랑 상점도 더욱 더 세련되게") ────────────────
// 예전 상점 목록은 이름+가격 알약 버튼뿐이라, 무엇인지는 커서를 올려 오른쪽 미리보기를 봐야
// 알 수 있었다. 카드마다 그 무기의 **옆모습**을 넣는다 — 미리보기와 같은 모델 빌더라 카드
// 그림과 실제 생김새가 어긋날 일이 없다.
//
// 상점을 처음 열 때 한 번만 찍어 dataURL로 돌려준다(전부 합쳐도 한 순간이다). 전용 렌더러를
// 잠깐 만들었다 버린다 — 미리보기 캔버스 크기를 건드리면 화면의 미리보기가 깜빡인다.
// 정사영 카메라로 찍는다: 원근이 있으면 긴 총의 총구 쪽이 작아져 아이콘으로는 어색하다.
// 손·소매 재질 색(viewmodel.js의 SKIN·NAIL·SLEEVE·SLEEVE_DARK) — three.js는 색을 선형
// 공간에 저장하므로 getHex()가 아니라 같은 방식으로 만든 Color의 getHex()로 비교한다.
const HAND_COLORS = new Set([0xd8a077, 0xe8c3a4, 0x2f4d7a, 0x1e3353].map((hex) => new THREE.Color(hex).getHex()));

export function renderWeaponThumbnails(ids, { width = 240, height = 132 } = {}) {
  const out = new Map();
  let renderer;
  try {
    const canvas = document.createElement("canvas");
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
  } catch {
    return out; // WebGL이 없으면 썸네일 없이(카드는 글자만으로도 동작한다)
  }
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  renderer.setPixelRatio(dpr);
  renderer.setSize(width, height, false);
  renderer.setClearColor(0x000000, 0);

  // 조명은 미리보기보다 **밝게** 둔다 — 총 재질이 대부분 어두운 금속·폴리머라, 같은 조명이면
  // 어두운 카드 위에서 실루엣이 묻혔다(실제로 찍어 보고 올렸다). 위에서 오는 하늘빛 반구광 +
  // 앞쪽 주광 + 뒤쪽 푸른 윤곽광으로 모서리를 살린다.
  const scene = new THREE.Scene();
  scene.environment = studioEnv(); // 카드 그림의 금속도 미리보기처럼 빛을 비춘다
  scene.add(new THREE.HemisphereLight(0xdfe8ff, 0x2a2420, 1.2));
  scene.add(new THREE.AmbientLight(0xffffff, 0.5));
  const key = new THREE.DirectionalLight(0xffffff, 2.1);
  key.position.set(1.5, 3, 4);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xa9ccff, 1.6);
  rim.position.set(-2, 1.5, -3);
  scene.add(rim);
  const fill = new THREE.DirectionalLight(0xffffff, 0.6);
  fill.position.set(1, -2, 1);
  scene.add(fill);
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.01, 20);

  for (const id of ids) {
    const build = WEAPON_MODEL_BUILDERS[id];
    if (!build) continue;
    const model = build();
    const group = model.group;
    // 손·소매는 뗀다(미리보기와 같은 이유) — 떼면 아무것도 안 남는 모델은 그대로 둔다.
    // 수류탄처럼 손·소매를 표식(isHand) 없이 **피부·소매 재질**로만 만든 모델도 있어서, 그
    // 색의 부품도 함께 뗀다(수류탄 카드에 팔이 통째로 찍혔다).
    const hands = [];
    group.traverse((obj) => {
      if (obj.userData.isHand || obj.userData.reloadProp) hands.push(obj);
      else if (obj.isMesh && HAND_COLORS.has(obj.material?.color?.getHex?.())) hands.push(obj);
    });
    const parents = hands.map((h) => h.parent);
    for (const h of hands) h.removeFromParent();
    if (new THREE.Box3().setFromObject(group).isEmpty()) hands.forEach((h, i) => parents[i].add(h));

    // 옆에서 살짝 위·앞쪽으로 본 각도 — 총구가 오른쪽을 향한다. 완전한 옆모습은 납작해
    // 보여서 조금 돌린다.
    const pivot = new THREE.Group();
    pivot.add(group);
    pivot.rotation.set(0.12, -Math.PI / 2 + 0.42, 0);
    scene.add(pivot);
    pivot.updateMatrixWorld(true);
    const box = visibleBox(pivot);
    const center = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());
    // 카메라는 +Z 쪽에서 원점을 본다 — 화면 가로는 x, 세로는 y. 여백 14%.
    const aspect = width / height;
    const halfW = Math.max(size.x / 2, (size.y / 2) * aspect) * 1.14;
    const halfH = halfW / aspect;
    // 범위는 카메라 기준이다 — 카메라를 이미 모델 중심으로 옮겼으니 중심 좌표를 또 더하면 안 된다.
    camera.left = -halfW;
    camera.right = halfW;
    camera.top = halfH;
    camera.bottom = -halfH;
    camera.position.set(center.x, center.y, center.z + 5);
    camera.lookAt(center);
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
    out.set(id, renderer.domElement.toDataURL("image/png"));
    scene.remove(pivot);
  }
  renderer.dispose();
  renderer.forceContextLoss?.();
  return out;
}
