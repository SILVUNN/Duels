// 꾸미기 미리보기(0. 설계/15. 꾸미기.md) — 옷장의 돌아가는 사람(createOutfitPreview)과 뽑기 · 옷장 카드 그림(renderOutfitThumbnails).
// 사람은 매치에서 상대 화면에 보이는 바로 그 모델(humanoid.js)이다 — 옷장에서 본 모습 = 상대가 보는 내 모습.

import * as THREE from "three";
import { createHumanoidBody } from "./humanoid.js";
import { studioEnv } from "./studioEnv.js";
import { COSMETICS } from "./config.js";

// 미리보기 사람의 생김새 — 파란 팀 옷, 중간 피부색, 짙은 갈색 머리로 고정한다(뽑을 때마다 얼굴이 바뀌면 옷을 비교하기 어렵다).
const MODEL = { bodyColor: 0x3a72d8, headColor: 0xd8a585, hairColor: 0x2b1f17 };

// 부위마다 카메라 — 사람은 −z(얼굴 쪽)를 본다. yaw만큼 캐릭터의 왼쪽(−x) 앞에서 비스듬히 본다(총은 오른 어깨라 반대편에 숨는다).
const FRAMES = {
  all: { target: [0, 3.35, 0], dist: 13.2, lift: 1.2, yaw: -0.42, fov: 30 },
  face: { target: [0, 6.02, -0.1], dist: 2.6, lift: 0.18, yaw: -0.5, fov: 30 },
  top: { target: [0, 4.6, 0], dist: 5.6, lift: 0.45, yaw: -0.5, fov: 30 },
  pants: { target: [0, 2.15, 0], dist: 7.0, lift: 0.7, yaw: -0.45, fov: 30 },
};

function placeCamera(camera, frame, aspect) {
  // 세로로 긴 칸에서는 가로가 좁아 잘린다 — 그만큼 뒤로 뺀다.
  const pull = aspect < 0.8 ? 0.8 / aspect : 1;
  const [tx, ty, tz] = frame.target;
  const d = frame.dist * pull;
  camera.fov = frame.fov;
  camera.aspect = aspect;
  camera.position.set(tx + Math.sin(frame.yaw) * d, ty + frame.lift * pull, tz - Math.cos(frame.yaw) * d);
  camera.lookAt(tx, ty, tz);
  camera.updateProjectionMatrix();
}

function addLights(scene) {
  scene.environment = studioEnv();
  scene.add(new THREE.HemisphereLight(0xdfe8ff, 0x2a2420, 1.1));
  scene.add(new THREE.AmbientLight(0xffffff, 0.35));
  const key = new THREE.DirectionalLight(0xffffff, 2.0);
  key.position.set(-3, 6, -6);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xa9ccff, 1.5);
  rim.position.set(4, 4, 6);
  scene.add(rim);
  const fill = new THREE.DirectionalLight(0xffe6cc, 0.5);
  fill.position.set(3, 1, -4);
  scene.add(fill);
  return { key, rim };
}

// 카드 그림 — 아이템마다 그 부위를 가까이 찍는다(얼굴은 얼굴, 위옷은 상반신, 바지는 하반신). 몸 모양이 처음 깎이는 중이면
// 다 깎일 때까지 기다리므로 Promise다. 찍는 사이사이 틈을 줘 화면이 멈추지 않게 한다.
export async function renderOutfitThumbnails(ids, { width = 200, height = 240 } = {}) {
  const out = new Map();
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas: document.createElement("canvas"), antialias: true, alpha: true, preserveDrawingBuffer: true });
  } catch {
    return out;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(width, height, false);
  renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  addLights(scene);
  const camera = new THREE.PerspectiveCamera(30, width / height, 0.05, 100);
  const body = createHumanoidBody(MODEL);
  scene.add(body.group);
  try {
    await body.whenReady;
    body.setGunVisible(false);
    for (let i = 0; i < 4; i++) body.update(1 / 30);
    for (const id of ids) {
      const def = COSMETICS.find((c) => c.id === id);
      if (!def) continue;
      body.setOutfit({ [def.slot]: id });
      body.update(1 / 60);
      placeCamera(camera, FRAMES[def.slot], width / height);
      renderer.render(scene, camera);
      out.set(id, renderer.domElement.toDataURL("image/png"));
      await new Promise((r) => setTimeout(r, 0));
    }
  } finally {
    renderer.dispose();
    renderer.forceContextLoss?.();
  }
  return out;
}

// 옷장의 미리보기 — 받침대 위에 선 사람이 천천히 돈다. 끌면 돌리고, 부위 탭을 고르면 그 부위로 카메라가 다가간다.
export function createOutfitPreview(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  const { rim } = addLights(scene);
  const camera = new THREE.PerspectiveCamera(30, 1, 0.05, 100);

  // 받침대 — 어두운 유리판과 빛나는 테, 발밑의 빛 웅덩이.
  const plinth = new THREE.Group();
  plinth.add(new THREE.Mesh(
    new THREE.CylinderGeometry(1.7, 1.78, 0.12, 72),
    new THREE.MeshStandardMaterial({ color: 0x10131a, metalness: 0.9, roughness: 0.22 }),
  ));
  const ringMat = new THREE.MeshBasicMaterial({ color: 0x9fb6ff });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.72, 0.012, 8, 120), ringMat);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.062;
  plinth.add(ring);
  plinth.position.y = -0.06;
  scene.add(plinth);

  const holder = new THREE.Group();
  scene.add(holder);
  const body = createHumanoidBody(MODEL);
  holder.add(body.group);
  body.whenReady.then(() => body.update(1 / 30));

  let rafId = null;
  let last = 0;
  let spin = 0;
  let dragging = false;
  let lastX = 0;
  let resumeAt = 0;
  let focus = "all";
  // 지금 카메라(부위가 바뀌면 부드럽게 옮겨 간다)
  const cur = { ...FRAMES.all, target: [...FRAMES.all.target] };

  canvas.addEventListener("pointerdown", (e) => {
    dragging = true;
    lastX = e.clientX;
    canvas.setPointerCapture?.(e.pointerId);
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!dragging) return;
    spin += (e.clientX - lastX) * 0.012;
    lastX = e.clientX;
  });
  const endDrag = () => {
    dragging = false;
    resumeAt = performance.now() + 2500;
  };
  canvas.addEventListener("pointerup", endDrag);
  canvas.addEventListener("pointercancel", endDrag);

  function tick(now) {
    const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
    last = now;
    if (!dragging && now >= resumeAt) spin += dt * 0.35;
    holder.rotation.y = spin;
    body.update(dt);
    // 카메라 — 목표 부위로 따라간다.
    const goal = FRAMES[focus];
    const k = Math.min(1, dt * 5);
    for (const key of ["dist", "lift", "yaw", "fov"]) cur[key] += (goal[key] - cur[key]) * k;
    for (let i = 0; i < 3; i++) cur.target[i] += (goal.target[i] - cur.target[i]) * k;
    rim.intensity = 1.5 + Math.sin(now / 1000 * 1.8) * 0.25;
    const w = canvas.clientWidth || 1;
    const h = canvas.clientHeight || 1;
    renderer.setSize(w, h, false);
    placeCamera(camera, cur, w / h);
    renderer.render(scene, camera);
    rafId = requestAnimationFrame(tick);
  }

  return {
    start() {
      if (rafId !== null) return;
      last = 0;
      rafId = requestAnimationFrame(tick);
    },
    stop() {
      if (rafId !== null) cancelAnimationFrame(rafId);
      rafId = null;
    },
    setOutfit(outfit) {
      body.setOutfit(outfit);
    },
    // 부위 카메라 — "face" · "top" · "pants", 그 밖의 값은 온몸.
    setFocus(slot) {
      focus = FRAMES[slot] ? slot : "all";
    },
    // 든 총 — 1번 슬롯 무기와 그 스킨을 들려 실제 매치의 모습처럼 보이게 한다.
    setGun(weaponId, skinId) {
      if (weaponId) body.setGunModel(weaponId, skinId);
    },
    // 받침대 테의 색(희귀도 색)
    setAccent(color) {
      ringMat.color.set(color);
    },
  };
}
