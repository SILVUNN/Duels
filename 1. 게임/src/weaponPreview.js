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
// 있을 때만 start()/stop()으로 렌더 루프를 켜고 끈다.
import * as THREE from "three";
import { WEAPON_MODEL_BUILDERS } from "./viewmodel.js";

// 무기마다 실제 크기가 제각각(미니건 vs 칼)이라 그대로 두면 칼은 점처럼 작고 미니건은
// 화면을 넘긴다. 회전해도 안 잘리는 크기로 맞추되(= 세로축 회전 반경 기준), 배율에 상한을
// 둬서 작은 무기가 소총만큼 커져 보이지는 않게 한다 — 상점에서도 "큰 총/작은 총"이 느껴진다.
const TARGET_RADIUS = 0.5;
const MIN_SCALE = 0.6;
const MAX_SCALE = 1.6;

const IDLE_SPIN = 0.6; // 제자리 회전 속도(rad/s)
const UNLOCK_SECONDS = 1.2; // 잠금 해제 모션 길이

const easeOut = (x) => 1 - (1 - x) ** 3;

export function createWeaponPreview(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.05, 20);

  scene.add(new THREE.AmbientLight(0xffffff, 0.8));
  const key = new THREE.DirectionalLight(0xffffff, 1.1);
  key.position.set(2, 3, 4);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x88aaff, 0.5);
  rim.position.set(-2, -1, -3);
  scene.add(rim);

  // 돌아가는 축. 무기 모델(pivot)은 이 안에 들어가고, 회전은 항상 이 그룹에만 준다.
  const holder = new THREE.Group();
  scene.add(holder);

  // 잠금 해제 때 퍼져 나가는 고리. 전용 재질이라 여기서 투명도를 바꿔도 무기 재질
  // (viewmodel.js의 METAL/DARK 등 — 1인칭 뷰모델과 공유한다)에는 영향이 없다.
  const ringMat = new THREE.MeshBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0 });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.022, 8, 48), ringMat);
  ring.rotation.x = -0.18; // 카메라(살짝 위)를 향하게 눕힌다
  ring.visible = false;
  scene.add(ring);

  const built = new Map(); // 무기 id → 이미 만들어 둔 pivot (처음 볼 때 한 번만 만든다)
  let currentId = null;
  let rafId = null;
  let lastTime = 0;
  let unlockT = -1; // 음수 = 모션 없음

  // 손·소매를 떼어낸다. 주먹(=수류탄 대체 모델)처럼 떼면 아무것도 안 남는 무기는 그대로 둔다.
  function stripHands(group) {
    const hands = [];
    group.traverse((obj) => {
      if (obj.userData.isHand) hands.push(obj);
    });
    const parents = hands.map((h) => h.parent);
    for (const h of hands) h.removeFromParent();
    if (new THREE.Box3().setFromObject(group).isEmpty()) {
      hands.forEach((h, i) => parents[i].add(h)); // 손이 곧 무기인 모델 — 되돌린다
    }
  }

  // 모델의 중심을 원점으로 옮기고, 회전해도 화면에 들어오는 크기로 맞춘다.
  function frame(pivot, group) {
    const box = new THREE.Box3().setFromObject(group);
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

  function setWeapon(weaponId) {
    if (weaponId === currentId) return;
    currentId = weaponId;
    for (const pivot of built.values()) pivot.visible = false;
    pivotFor(weaponId).visible = true;
    holder.rotation.y = -0.7; // 바꿀 때마다 같은 3/4 각도에서 시작한다
    unlockT = -1;
    ring.visible = false;
  }

  // 보석으로 잠금 해제한 직후 호출한다 — 작게 움츠렸다 크게 튀어오르며 빠르게 돌고, 금색
  // 고리가 퍼져 나간다. 끝나면 평소의 느린 제자리 회전으로 자연스럽게 이어진다.
  function playUnlockMotion() {
    unlockT = 0;
    ring.visible = true;
  }

  function resize() {
    const w = canvas.clientWidth || 1;
    const h = canvas.clientHeight || 1;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // 세로로 길쭉한 캔버스에서는 가로 화각이 좁아 긴 총이 잘린다 — 그만큼 카메라를 뒤로 뺀다.
    const pull = camera.aspect < 1 ? 1 / camera.aspect : 1;
    camera.position.set(0, 0.42 * pull, 2.4 * pull);
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
  }

  function tick(now) {
    const dt = Math.min(0.05, lastTime ? (now - lastTime) / 1000 : 0.016);
    lastTime = now;

    let spin = IDLE_SPIN;
    let pop = 1;
    if (unlockT >= 0) {
      unlockT += dt;
      const p = Math.min(1, unlockT / UNLOCK_SECONDS);
      spin += (1 - p) ** 2 * 9; // 처음엔 빠르게 돌다가 평소 속도로 잦아든다
      pop = p < 0.35
        ? 0.45 + easeOut(p / 0.35) * 0.8 // 0.45배로 움츠렸다 1.25배까지 튀어오른다
        : 1.25 - easeOut((p - 0.35) / 0.65) * 0.25; // 제 크기로 내려앉는다
      ring.scale.setScalar(0.2 + p * 2.6);
      ringMat.opacity = (1 - p) * 0.9;
      if (p >= 1) {
        unlockT = -1;
        ring.visible = false;
      }
    }

    holder.rotation.y += dt * spin;
    holder.scale.setScalar(pop);
    holder.position.y = Math.sin(now / 1000 * 1.4) * 0.03; // 은은하게 떠 있는 느낌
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

  return { setWeapon, playUnlockMotion, start, stop };
}
