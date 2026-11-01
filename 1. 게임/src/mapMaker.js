// 맵 메이커 화면 — 시작 메뉴의 버튼으로 들어온다(0. 설계/6. 맵/6. 맵 메이커.md). 첫 화면(내 맵·둘러보기·코드로 찾기)과 3D 편집 화면을 함께 맡는다.
//
// 편집 화면은 게임 장면과 따로 자기 렌더러를 쓴다. 게임의 장면에는 플레이어·로비·날아다니는 효과가 묶여 있고, 편집기는 마우스를 잠그지 않는다.
// 대신 맵을 짓는 것은 게임과 같은 코드(customMap.js의 buildCustomMap)다 — 만드는 중의 모습과 실제 모습이 달라지면 안 된다.

import * as THREE from "three";
import { MAP_MAKER } from "./config.js";
import { t } from "./language.js";
import {
  buildCustomMap, newMapData, normalizeMapData, expandBlocks, blockFootprint, spawnSeats, checkMap, drawMapThumb,
} from "./customMap.js";
import {
  fetchMyMaps, fetchBrowseMaps, fetchCustomMap, saveCustomMap, deleteCustomMap, publishCustomMap, likeCustomMap,
} from "./api.js";

const el = (id) => document.getElementById(id);
const BLOCK_IDS = Object.keys(MAP_MAKER.blocks);
const GRID = MAP_MAKER.grid;
const snap = (v) => Math.round(v / GRID) * GRID;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const TOOL_COLOR = { erase: 0xff4a4a, spawnRed: 0xff5a5a, spawnBlue: 0x5aa0ff };

const ICONS = {
  select: '<path d="M6 3.5 18.5 13l-6 .9 3.3 6.6-2.5 1.2-3.2-6.6L6 19.5z"/>',
  erase: '<path d="m4 15 9.5-9.5a2 2 0 0 1 2.8 0l3.2 3.2a2 2 0 0 1 0 2.8L12 19H7.5z"/><path d="M4 19.8h16M9 10l5.5 5.5"/>',
  spawnRed: '<path d="M6 21V4M6 4.5h12l-3 4 3 4H6"/>',
  spawnBlue: '<path d="M6 21V4M6 4.5h12l-3 4 3 4H6"/>',
  wall: '<path d="M3 6h18v12H3zM3 12h18M9 6v6M15 12v6"/>',
  cover: '<path d="M3 15l4-4h14v6H3zM3 15v2M21 11l-4 4H3"/>',
  tall: '<path d="M4 8l4-4h12v12l-4 4H4zM4 8h12v12M16 8l4-4"/>',
  crate: '<path d="M4 7l8-4 8 4v10l-8 4-8-4zM4 7l8 4 8-4M12 11v10"/>',
  pillar: '<path d="M8 3h8v18H8zM6 3h12M6 21h12"/>',
  platform: '<path d="M2 10l6-4h14l-6 4zM2 10v4h14v-4M22 6v4l-6 4"/>',
  stairs: '<path d="M3 20h5v-5h5v-5h5V5h3"/>',
  sandbag: '<path d="M3 13c3-3 6-3 9 0 3-3 6-3 9 0v5H3zM7 11c2-3 8-3 10 0"/>',
  undo: '<path d="M8 6 3 11l5 5"/><path d="M3 11h11a6 6 0 0 1 0 12h-3"/>',
  redo: '<path d="m16 6 5 5-5 5"/><path d="M21 11H10a6 6 0 0 0 0 12h3"/>',
};
const svg = (name) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name]}</svg>`;
const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

export function createMapMaker({ getToken, canOpen, onTest, onCreateRoom, onJoinRoom, onEditingChange }) {
  const screen = el("mapMakerScreen");
  const hub = el("mmHub");
  const editor = el("mmEditor");
  const canvas = el("mmCanvas");

  // ── 편집 중인 맵 ───────────────────────────────────────────────────────────
  let doc = null; // { code, published, name, theme, size, mirror, spawns, blocks }
  let dirty = false;
  let undoStack = [];
  let redoStack = [];
  let tool = "select";
  let toolSize = null; // 지금 도구로 놓을 블록의 크기 { w, h, d, r }
  let selected = null; // doc.blocks의 번호
  let hover = null;

  const snapshot = () => JSON.stringify({ blocks: doc.blocks, spawns: doc.spawns, theme: doc.theme, size: doc.size, mirror: doc.mirror });
  function remember() {
    undoStack.push(snapshot());
    if (undoStack.length > MAP_MAKER.history) undoStack.shift();
    redoStack = [];
    dirty = true;
  }
  function restore(text) {
    Object.assign(doc, JSON.parse(text));
    selected = null;
    dirty = true;
    rebuild();
    renderSide();
    renderTop();
  }
  function undo() {
    if (!undoStack.length) return;
    redoStack.push(snapshot());
    restore(undoStack.pop());
  }
  function redo() {
    if (!redoStack.length) return;
    undoStack.push(snapshot());
    restore(redoStack.pop());
  }

  // ── 3D 장면 ────────────────────────────────────────────────────────────────
  let renderer = null;
  let scene = null;
  let camera = null;
  let mapGroup = null;
  let ambient = null;
  let hemi = null;
  let sun = null;
  let ghost = null;
  let ghostMirror = null;
  let outline = null;
  let spawnMarks = null;
  let gridLines = null;
  let running = false;
  const orbit = { target: new THREE.Vector3(), yaw: 0.7, pitch: 0.92, dist: 210 };
  const keys = new Set();
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const clock = new THREE.Clock();
  const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const _hit = new THREE.Vector3();
  const _box = new THREE.Box3();

  function ensureScene() {
    if (renderer) return;
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(46, 1, 1, 3000);
    ambient = new THREE.AmbientLight(0xffffff, 0.3);
    hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 0.5);
    sun = new THREE.DirectionalLight(0xffffff, 1);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    scene.add(ambient, hemi, sun, sun.target);
    mapGroup = new THREE.Group();
    scene.add(mapGroup);
    const ghostMat = () => new THREE.MeshBasicMaterial({ color: 0x4dffb0, transparent: true, opacity: 0.42, depthWrite: false });
    ghost = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), ghostMat());
    ghostMirror = new THREE.Mesh(ghost.geometry, ghostMat());
    ghostMirror.material.opacity = 0.2;
    ghost.visible = ghostMirror.visible = false;
    ghost.renderOrder = ghostMirror.renderOrder = 5;
    outline = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1)),
      new THREE.LineBasicMaterial({ color: 0xffd34d, depthTest: false, transparent: true }),
    );
    outline.visible = false;
    outline.renderOrder = 6;
    spawnMarks = new THREE.Group();
    gridLines = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ transparent: true, opacity: 0.16, depthWrite: false }));
    scene.add(ghost, ghostMirror, outline, spawnMarks, gridLines);
    new ResizeObserver(resize).observe(canvas);
  }

  function resize() {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }

  function clearMapGroup() {
    mapGroup.traverse((o) => {
      o.geometry?.dispose();
      const list = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
      for (const m of list) if (!m.userData.keep) m.dispose(); // 테마 재질은 customMap.js가 다시 쓴다
    });
    mapGroup.clear();
  }

  function applyEnv(env) {
    scene.background = new THREE.Color(env.background);
    // 위에서 내려다보며 만드는 화면 — 밤 테마도 블록이 읽혀야 한다(찍어 보니 네온은 거의 까맣게 묻혔다). 진짜 분위기는 테스트로 본다.
    ambient.intensity = Math.max(env.ambient + 0.12, 0.72);
    hemi.color.set(env.hemi[0]);
    hemi.groundColor.set(env.hemi[1]);
    hemi.intensity = Math.max(env.hemi[2], 1.1);
    sun.color.set(env.sun.color);
    sun.intensity = env.sun.intensity;
    const r = env.shadowRadius;
    sun.position.copy(new THREE.Vector3(...env.sun.dir).normalize().multiplyScalar(r + 120));
    const cam = sun.shadow.camera;
    cam.left = -r;
    cam.right = r;
    cam.top = r;
    cam.bottom = -r;
    cam.near = 1;
    cam.far = (r + 120) * 2 + 60;
    cam.updateProjectionMatrix();
  }

  function rebuild() {
    clearMapGroup();
    const result = buildCustomMap(mapGroup, doc);
    applyEnv(result.env);
    drawGrid();
    drawSpawnMarks();
    updateOutline();
  }

  // 바닥 격자 — 10칸마다. 맵에는 없고 편집 화면에만 있다.
  function drawGrid() {
    gridLines.geometry.dispose();
    const { halfWidth: W, halfLength: L } = halfSize();
    const points = [];
    for (let x = -W + (W % 10); x <= W; x += 10) points.push(x, 0.07, -L, x, 0.07, L);
    for (let z = -L + (L % 10); z <= L; z += 10) points.push(-W, 0.07, z, W, 0.07, z);
    gridLines.geometry = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
    gridLines.material.color.set(doc.theme === "neon" || doc.theme === "space" ? 0xffffff : 0x10141a);
  }

  function drawSpawnMarks() {
    spawnMarks.clear();
    for (const [team, color] of [["red", 0xff5a5a], ["blue", 0x5aa0ff]]) {
      const s = doc.spawns[team];
      const mat = new THREE.MeshBasicMaterial({ color });
      for (const seat of spawnSeats(s)) {
        const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 8, 10), mat);
        pin.position.set(seat.x, 4, seat.z);
        const head = new THREE.Mesh(new THREE.ConeGeometry(1.8, 3.4, 12), mat);
        head.position.set(seat.x, 9.6, seat.z);
        head.rotation.x = Math.PI;
        spawnMarks.add(pin, head);
      }
    }
  }

  const halfSize = () => MAP_MAKER.sizes[doc.size];

  // 편집기에서 맞힐 상자들 — 대칭 짝도 원본 번호(source)로 잡힌다.
  function pick(event) {
    const rect = canvas.getBoundingClientRect();
    pointer.set(((event.clientX - rect.left) / rect.width) * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1);
    raycaster.setFromCamera(pointer, camera);
    const ray = raycaster.ray;
    let best = null;
    for (const b of expandBlocks(doc)) {
      const f = blockFootprint(b);
      _box.min.set(b.x - f.w / 2, b.y, b.z - f.d / 2);
      _box.max.set(b.x + f.w / 2, b.y + b.h, b.z + f.d / 2);
      if (!ray.intersectBox(_box, _hit)) continue;
      const dist = _hit.distanceTo(ray.origin);
      if (best && dist >= best.dist) continue;
      best = { dist, block: b, point: _hit.clone(), top: Math.abs(_hit.y - _box.max.y) < 0.01 };
    }
    if (best) return best;
    if (!ray.intersectPlane(ground, _hit)) return null;
    return { dist: _hit.distanceTo(ray.origin), block: null, point: _hit.clone(), top: false };
  }

  // 커서 자리에 놓을 블록 — 윗면을 가리키면 그 위에 쌓는다.
  function placement(hit) {
    if (!hit || !toolSize) return null;
    const b = { t: tool, ...toolSize, x: snap(hit.point.x), z: snap(hit.point.z), y: 0 };
    if (hit.block && hit.top) b.y = hit.block.y + hit.block.h;
    const f = blockFootprint(b);
    const { halfWidth: W, halfLength: L } = halfSize();
    b.x = clamp(b.x, -W + f.w / 2 + 1, W - f.w / 2 - 1);
    b.z = clamp(b.z, -L + f.d / 2 + 1, L - f.d / 2 - 1);
    b.ok = b.y + b.h <= MAP_MAKER.maxTop && doc.blocks.length < MAP_MAKER.maxBlocks;
    return b;
  }

  function setBoxMesh(mesh, b) {
    const f = blockFootprint(b);
    mesh.scale.set(f.w + 0.12, b.h + 0.12, f.d + 0.12);
    mesh.position.set(b.x, b.y + b.h / 2, b.z);
  }

  function updateGhost() {
    ghost.visible = ghostMirror.visible = false;
    if (!hover || !doc) return;
    if (BLOCK_IDS.includes(tool)) {
      const b = placement(hover);
      if (!b) return;
      ghost.visible = true;
      ghost.material.color.set(b.ok ? 0x4dffb0 : 0xff4a4a);
      setBoxMesh(ghost, b);
      if (doc.mirror) {
        ghostMirror.visible = true;
        ghostMirror.material.color.set(b.ok ? 0x4dffb0 : 0xff4a4a);
        setBoxMesh(ghostMirror, { ...b, z: -b.z });
      }
    } else if (tool === "spawnRed" || tool === "spawnBlue") {
      const s = spawnAt(hover, tool);
      ghost.visible = true;
      ghost.material.color.set(TOOL_COLOR[tool]);
      setBoxMesh(ghost, { t: "crate", x: s.x, y: 0, z: s.z, w: MAP_MAKER.spawnSpacing * 2 + 5, h: 1, d: 5 });
    } else if (tool === "erase" && hover.block) {
      ghost.visible = true;
      ghost.material.color.set(TOOL_COLOR.erase);
      setBoxMesh(ghost, hover.block);
    }
  }

  function updateOutline() {
    const b = selected != null ? doc.blocks[selected] : null;
    outline.visible = Boolean(b);
    if (!b) return;
    const f = blockFootprint(b);
    outline.scale.set(f.w + 0.3, b.h + 0.3, f.d + 0.3);
    outline.position.set(b.x, b.y + b.h / 2, b.z);
  }

  // 자기 팀의 절반에만 놓는다 — 시작할 때 자기 진영에서 가운데를 보게 서는 규칙을 지키기 위해서다.
  function spawnAt(hit, which) {
    const { halfWidth: W, halfLength: L } = halfSize();
    const margin = 10;
    const x = clamp(snap(hit.point.x), -(W - margin), W - margin);
    const z = snap(hit.point.z);
    return which === "spawnRed" ? { x, z: clamp(z, -(L - margin), -4) } : { x, z: clamp(z, 4, L - margin) };
  }

  function loop() {
    if (!running) return;
    requestAnimationFrame(loop);
    const dt = Math.min(clock.getDelta(), 0.1);
    moveCamera(dt);
    renderer.render(scene, camera);
  }

  function moveCamera(dt) {
    const speed = orbit.dist * 0.9 * dt;
    const fx = Math.sin(orbit.yaw);
    const fz = Math.cos(orbit.yaw);
    if (keys.has("KeyW")) orbit.target.x -= fx * speed, orbit.target.z -= fz * speed;
    if (keys.has("KeyS")) orbit.target.x += fx * speed, orbit.target.z += fz * speed;
    if (keys.has("KeyA")) orbit.target.x -= fz * speed, orbit.target.z += fx * speed;
    if (keys.has("KeyD")) orbit.target.x += fz * speed, orbit.target.z -= fx * speed;
    const { halfWidth: W, halfLength: L } = halfSize();
    orbit.target.x = clamp(orbit.target.x, -W, W);
    orbit.target.z = clamp(orbit.target.z, -L, L);
    const cp = Math.cos(orbit.pitch);
    camera.position.set(
      orbit.target.x + Math.sin(orbit.yaw) * cp * orbit.dist,
      orbit.target.y + Math.sin(orbit.pitch) * orbit.dist,
      orbit.target.z + Math.cos(orbit.yaw) * cp * orbit.dist,
    );
    camera.lookAt(orbit.target);
  }

  // ── 마우스 ─────────────────────────────────────────────────────────────────
  let drag = null; // { kind: "orbit"|"pan"|"move", x, y, moved, ... }
  canvas.addEventListener("contextmenu", (e) => e.preventDefault());
  canvas.addEventListener("pointerdown", (e) => {
    canvas.setPointerCapture(e.pointerId);
    if (e.button === 2) {
      drag = { kind: "orbit", x: e.clientX, y: e.clientY, moved: 0 };
      return;
    }
    if (e.button === 1) {
      drag = { kind: "pan", x: e.clientX, y: e.clientY, moved: 0 };
      return;
    }
    const hit = pick(e);
    if (tool === "select" && hit?.block && hit.block.source === selected) {
      const b = doc.blocks[selected];
      drag = { kind: "move", x: e.clientX, y: e.clientY, moved: 0, offX: b.x - hit.point.x, offZ: b.z - hit.point.z, before: snapshot() };
      return;
    }
    drag = { kind: "click", x: e.clientX, y: e.clientY, moved: 0 };
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!doc) return;
    if (drag) {
      const dx = e.clientX - drag.x;
      const dy = e.clientY - drag.y;
      drag.moved += Math.abs(dx) + Math.abs(dy);
      drag.x = e.clientX;
      drag.y = e.clientY;
      if (drag.kind === "orbit") {
        orbit.yaw -= dx * 0.006;
        orbit.pitch = clamp(orbit.pitch + dy * 0.005, 0.2, 1.5);
      } else if (drag.kind === "pan") {
        const k = orbit.dist * 0.0016;
        const fx = Math.sin(orbit.yaw);
        const fz = Math.cos(orbit.yaw);
        orbit.target.x += (-dx * fz - dy * fx) * k;
        orbit.target.z += (dx * fx - dy * fz) * k;
      } else if (drag.kind === "move") {
        const hit = pick(e);
        if (hit) moveSelected(snap(hit.point.x + drag.offX), snap(hit.point.z + drag.offZ));
      }
      return;
    }
    hover = pick(e);
    updateGhost();
  });
  canvas.addEventListener("pointerup", (e) => {
    const was = drag;
    drag = null;
    if (!was) return;
    if (was.kind === "move") {
      if (was.moved > 4) {
        undoStack.push(was.before);
        redoStack = [];
        dirty = true;
        rebuild();
        renderSide();
      }
      return;
    }
    if (was.kind === "click" && was.moved < 6) click(pick(e));
  });
  canvas.addEventListener("pointerleave", () => {
    hover = null;
    updateGhost();
  });
  canvas.addEventListener("wheel", (e) => {
    e.preventDefault();
    orbit.dist = clamp(orbit.dist * Math.exp(e.deltaY * 0.001), 40, 420);
  }, { passive: false });

  function moveSelected(x, z) {
    const b = doc.blocks[selected];
    if (!b) return;
    const f = blockFootprint(b);
    const { halfWidth: W, halfLength: L } = halfSize();
    b.x = clamp(x, -W + f.w / 2 + 1, W - f.w / 2 - 1);
    b.z = clamp(z, -L + f.d / 2 + 1, L - f.d / 2 - 1);
    updateOutline();
  }

  function click(hit) {
    if (!hit) return;
    if (BLOCK_IDS.includes(tool)) {
      const b = placement(hit);
      if (!b) return;
      if (!b.ok) {
        toast(doc.blocks.length >= MAP_MAKER.maxBlocks ? t("mmBlockLimit", MAP_MAKER.maxBlocks) : t("mmTooHigh", MAP_MAKER.maxTop));
        return;
      }
      remember();
      delete b.ok;
      doc.blocks.push(b);
      rebuild();
      renderTop();
      return;
    }
    if (tool === "erase") {
      if (!hit.block) return;
      remember();
      doc.blocks.splice(hit.block.source, 1);
      selected = null;
      rebuild();
      renderTop();
      return;
    }
    if (tool === "spawnRed" || tool === "spawnBlue") {
      remember();
      const s = spawnAt(hit, tool);
      const team = tool === "spawnRed" ? "red" : "blue";
      doc.spawns[team] = s;
      if (doc.mirror) doc.spawns[team === "red" ? "blue" : "red"] = { x: s.x, z: -s.z };
      rebuild();
      return;
    }
    selected = hit.block ? hit.block.source : null;
    updateOutline();
    renderSide();
  }

  // ── 도구 ───────────────────────────────────────────────────────────────────
  function setTool(id) {
    tool = id;
    selected = null;
    toolSize = BLOCK_IDS.includes(id) ? { ...MAP_MAKER.blocks[id], r: 0 } : null;
    updateOutline();
    renderTools();
    renderSide();
    updateGhost();
  }

  function renderTools() {
    const button = (id, label, shortcut) => `<button type="button" class="mmTool${tool === id ? " active" : ""}${id === "spawnRed" ? " red" : id === "spawnBlue" ? " blue" : ""}" data-tool="${id}" title="${escapeHtml(label)}">${svg(id)}<span>${escapeHtml(label)}</span><kbd>${shortcut}</kbd></button>`;
    el("mmTools").innerHTML = `
      <p class="mmLabel">${t("mmToolsTitle")}</p>
      ${button("select", t("mmToolSelect"), "Q")}
      ${button("erase", t("mmToolErase"), "E")}
      <p class="mmLabel">${t("mmBlocksTitle")}</p>
      ${BLOCK_IDS.map((id, i) => button(id, t(`mmBlock_${id}`), i + 1)).join("")}
      <p class="mmLabel">${t("mmSpawnTitle")}</p>
      ${button("spawnRed", t("mmSpawnRed"), "Z")}
      ${button("spawnBlue", t("mmSpawnBlue"), "X")}`;
  }

  const sizeOf = () => (selected != null ? doc.blocks[selected] : toolSize);
  function stepper(key, label, value, lo, hi) {
    return `<div class="mmStep"><span>${escapeHtml(label)}</span><button type="button" data-step="${key}" data-by="-${GRID}" ${value <= lo ? "disabled" : ""}>−</button><b>${value}</b><button type="button" data-step="${key}" data-by="${GRID}" ${value >= hi ? "disabled" : ""}>+</button></div>`;
  }

  function renderSide() {
    const chip = (attr, id, label, on) => `<button type="button" class="mmChip${on ? " active" : ""}" ${attr}="${id}">${escapeHtml(label)}</button>`;
    const size = sizeOf();
    const stairs = (selected != null ? doc.blocks[selected].t : tool) === "stairs";
    const props = size ? `
      <p class="mmLabel">${selected != null ? t("mmSelected", t(`mmBlock_${doc.blocks[selected].t}`)) : t("mmNextBlock", t(`mmBlock_${tool}`))}</p>
      ${stepper("w", t("mmWidth"), size.w, 2, MAP_MAKER.maxSize)}
      ${stepper("h", t("mmHeight"), size.h, 2, MAP_MAKER.maxTop)}
      ${stairs ? "" : stepper("d", t("mmDepth"), size.d, 2, MAP_MAKER.maxSize)}
      ${selected != null ? stepper("y", t("mmRaise"), doc.blocks[selected].y, 0, MAP_MAKER.maxTop - doc.blocks[selected].h) : ""}
      <div class="mmRow">
        <button type="button" class="mmMini" data-act="rotate">${t("mmRotate")} <kbd>R</kbd></button>
        ${selected != null ? `<button type="button" class="mmMini" data-act="duplicate">${t("mmDuplicate")}</button><button type="button" class="mmMini danger" data-act="delete">${t("mmDelete")}</button>` : ""}
      </div>` : `<p class="mmEmpty">${t("mmPickHint")}</p>`;
    el("mmSide").innerHTML = `
      <p class="mmLabel">${t("mmTheme")}</p>
      <div class="mmChips">${MAP_MAKER.themes.map((id) => chip("data-theme-id", id, t(`mmTheme_${id}`), doc.theme === id)).join("")}</div>
      <p class="mmLabel">${t("mmSize")}</p>
      <div class="mmChips">${Object.keys(MAP_MAKER.sizes).map((id) => chip("data-size-id", id, t(`mmSize_${id}`), doc.size === id)).join("")}</div>
      <label class="mmToggle"><input type="checkbox" id="mmMirror" ${doc.mirror ? "checked" : ""}><span><b>${t("mmMirror")}</b><small>${t("mmMirrorHint")}</small></span></label>
      <div class="mmProps">${props}</div>`;
  }

  function renderTop() {
    el("mmCount").textContent = `${doc.blocks.length} / ${MAP_MAKER.maxBlocks}`;
    el("mmUndo").disabled = !undoStack.length;
    el("mmRedo").disabled = !redoStack.length;
    el("mmPublish").textContent = t(doc.published ? "mmUnpublish" : "mmPublish");
    el("mmPublish").classList.toggle("active", Boolean(doc.published));
    el("mmCode").textContent = doc.code ? t("mmCodeLabel", doc.code) : t("mmNotSaved");
  }

  el("mmTools").addEventListener("click", (e) => {
    const b = e.target.closest("[data-tool]");
    if (b) setTool(b.dataset.tool);
  });

  function changeSize(key, by) {
    if (selected == null) {
      if (key === "y") return;
      toolSize[key] = clamp(toolSize[key] + by, 2, key === "h" ? MAP_MAKER.maxTop : MAP_MAKER.maxSize);
      renderSide();
      updateGhost();
      return;
    }
    remember();
    const b = doc.blocks[selected];
    if (key === "y") b.y = clamp(b.y + by, 0, MAP_MAKER.maxTop - b.h);
    else {
      b[key] = clamp(b[key] + by, 2, key === "h" ? MAP_MAKER.maxTop - b.y : MAP_MAKER.maxSize);
    }
    rebuild();
    renderSide();
    renderTop();
  }

  function rotate() {
    const b = sizeOf();
    if (!b) return;
    if (selected != null) remember();
    const stairs = (selected != null ? doc.blocks[selected].t : tool) === "stairs";
    if (stairs) b.r = (b.r + 1) % 4;
    else [b.w, b.d] = [b.d, b.w];
    if (selected != null) rebuild();
    renderSide();
    updateGhost();
  }
  function duplicate() {
    if (selected == null) return;
    if (doc.blocks.length >= MAP_MAKER.maxBlocks) return toast(t("mmBlockLimit", MAP_MAKER.maxBlocks));
    remember();
    const b = doc.blocks[selected];
    doc.blocks.push({ ...b, x: b.x + GRID * 2, z: b.z + GRID * 2 });
    selected = doc.blocks.length - 1;
    rebuild();
    renderSide();
    renderTop();
  }
  function removeSelected() {
    if (selected == null) return;
    remember();
    doc.blocks.splice(selected, 1);
    selected = null;
    rebuild();
    renderSide();
    renderTop();
  }

  el("mmSide").addEventListener("click", (e) => {
    const step = e.target.closest("[data-step]");
    if (step) return changeSize(step.dataset.step, Number(step.dataset.by));
    const act = e.target.closest("[data-act]")?.dataset.act;
    if (act === "rotate") return rotate();
    if (act === "duplicate") return duplicate();
    if (act === "delete") return removeSelected();
    const theme = e.target.closest("[data-theme-id]")?.dataset.themeId;
    if (theme && theme !== doc.theme) {
      remember();
      doc.theme = theme;
      rebuild();
      renderSide();
      return;
    }
    const size = e.target.closest("[data-size-id]")?.dataset.sizeId;
    if (size && size !== doc.size) {
      remember();
      doc.size = size;
      // 맵이 작아지면 범위를 벗어난 블록과 스폰을 안으로 들인다.
      Object.assign(doc, normalizeMapData({ ...doc, blocks: doc.blocks }), { code: doc.code, published: doc.published });
      orbit.target.set(0, 0, 0);
      rebuild();
      renderSide();
    }
  });
  el("mmSide").addEventListener("change", (e) => {
    if (e.target.id !== "mmMirror") return;
    remember();
    doc.mirror = e.target.checked;
    if (doc.mirror) doc.spawns.blue = { x: doc.spawns.red.x, z: -doc.spawns.red.z };
    rebuild();
  });
  el("mmName").addEventListener("input", (e) => {
    doc.name = e.target.value;
    dirty = true;
  });
  el("mmUndo").addEventListener("click", undo);
  el("mmRedo").addEventListener("click", redo);

  window.addEventListener("keydown", (e) => {
    if (!doc || editor.hidden || screen.hidden) return;
    if (e.target instanceof HTMLInputElement && e.target.type === "text") return;
    if (e.code === "KeyZ" && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      if (e.shiftKey) redo();
      else undo();
      return;
    }
    if (e.code === "KeyY" && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      redo();
      return;
    }
    if (e.code === "KeyD" && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      duplicate();
      return;
    }
    if (e.code === "KeyS" && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      save();
      return;
    }
    keys.add(e.code);
    if (e.code === "Delete" || e.code === "Backspace") removeSelected();
    else if (e.code === "KeyR") rotate();
    else if (e.code === "KeyQ") setTool("select");
    else if (e.code === "KeyE") setTool("erase");
    else if (e.code === "KeyZ") setTool("spawnRed");
    else if (e.code === "KeyX") setTool("spawnBlue");
    else if (e.code === "Escape") setTool("select");
    else if (/^Digit[1-9]$/.test(e.code) && BLOCK_IDS[Number(e.code.slice(5)) - 1]) setTool(BLOCK_IDS[Number(e.code.slice(5)) - 1]);
  });
  window.addEventListener("keyup", (e) => keys.delete(e.code));
  window.addEventListener("blur", () => keys.clear());

  let toastTimer = 0;
  function toast(text, kind = "") {
    const box = el("mmToast");
    box.textContent = text;
    box.className = kind;
    box.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { box.hidden = true; }, 2600);
  }

  // ── 저장·공개·시험 ─────────────────────────────────────────────────────────
  const payload = () => normalizeMapData({ ...doc, name: doc.name.trim() || t("mmUntitled") });
  async function save() {
    try {
      const res = await saveCustomMap(getToken(), doc.code ?? null, payload());
      doc.code = res.code;
      dirty = false;
      renderTop();
      toast(t("mmSaved"), "good");
      return true;
    } catch (err) {
      toast(err.message, "bad");
      return false;
    }
  }
  el("mmSave").addEventListener("click", save);
  el("mmPublish").addEventListener("click", async () => {
    if (!doc.published) {
      const issues = checkMap(doc);
      if (issues.length) return toast(issues.map((k) => t(k)).join(" "), "bad");
    }
    if (!(await save())) return;
    try {
      await publishCustomMap(getToken(), doc.code, !doc.published);
      doc.published = !doc.published;
      renderTop();
      toast(t(doc.published ? "mmPublished" : "mmUnpublished", doc.code), "good");
    } catch (err) {
      toast(err.message, "bad");
    }
  });
  el("mmTest").addEventListener("click", () => {
    stopLoop();
    editor.hidden = true;
    screen.hidden = true;
    onTest(payload());
  });

  // 저장하지 않고 나가려 하면 한 번 묻는다 — 만든 것이 말없이 사라지면 안 된다.
  el("mmBack").addEventListener("click", () => {
    if (!dirty) return leaveEditor();
    el("mmLeaveConfirm").hidden = false;
  });
  el("mmLeaveStay").addEventListener("click", () => { el("mmLeaveConfirm").hidden = true; });
  el("mmLeaveGo").addEventListener("click", () => {
    el("mmLeaveConfirm").hidden = true;
    leaveEditor();
  });
  el("mmLeaveSave").addEventListener("click", async () => {
    el("mmLeaveConfirm").hidden = true;
    if (await save()) leaveEditor();
  });

  function startLoop() {
    if (running) return;
    running = true;
    clock.getDelta();
    onEditingChange(true);
    loop();
  }
  function stopLoop() {
    running = false;
    onEditingChange(false);
  }

  function openEditor(data, meta = {}) {
    ensureScene();
    doc = { ...normalizeMapData(data), code: meta.code ?? null, published: Boolean(meta.published) };
    dirty = !meta.code;
    undoStack = [];
    redoStack = [];
    orbit.target.set(0, 0, 0);
    hub.hidden = true;
    editor.hidden = false;
    el("mmName").value = doc.name;
    el("mmName").maxLength = MAP_MAKER.maxNameLength;
    setTool("select");
    renderTop();
    resize();
    rebuild();
    startLoop();
  }
  function leaveEditor() {
    stopLoop();
    editor.hidden = true;
    hub.hidden = false;
    doc = null;
    showTab("mine");
  }

  // ── 첫 화면 ────────────────────────────────────────────────────────────────
  let tab = "mine";
  let browseSort = "popular";
  let mine = [];
  const statusLine = (text, kind = "") => {
    const line = el("mmStatus");
    line.textContent = text;
    line.className = kind;
  };

  function card(map, mineView) {
    const badge = map.published ? `<em class="on">${t("mmPublicBadge")}</em>` : `<em>${t("mmPrivateBadge")}</em>`;
    const actions = mineView
      ? `<button type="button" class="mmMini accent" data-card="edit">${t("mmEdit")}</button>
         <button type="button" class="mmMini" data-card="room">${t("mmMakeRoom")}</button>
         <button type="button" class="mmMini danger" data-card="delete">${t("mmDelete")}</button>`
      : `<button type="button" class="mmMini accent" data-card="room">${t("mmMakeRoom")}</button>
         <button type="button" class="mmMini" data-card="copy">${t("mmCopy")}</button>
         <button type="button" class="mmMini heart${map.liked ? " on" : ""}" data-card="like">♥ ${map.likes}</button>`;
    return `<article class="mmCard" data-code="${map.code}">
      <canvas width="440" height="220"></canvas>
      <div class="mmCardBody">
        <h3>${escapeHtml(map.name)}</h3>
        <p>${mineView ? badge : escapeHtml(map.owner)} · ${t(`mmTheme_${map.theme}`)} · ${t(`mmSize_${map.size}`)}</p>
        <p class="mmCardStats"><span>${t("mmCodeLabel", map.code)}</span><span>${t("mmPlays", map.plays)}</span>${mineView ? `<span>♥ ${map.likes}</span>` : ""}</p>
        <div class="mmRow">${actions}</div>
      </div>
    </article>`;
  }

  function paintGrid(grid, list, mineView) {
    grid.innerHTML = list.length ? list.map((m) => card(m, mineView)).join("") : `<p class="mmEmpty">${t(mineView ? "mmNoMaps" : "mmNoPublic")}</p>`;
    grid.querySelectorAll(".mmCard").forEach((node, i) => drawMapThumb(node.querySelector("canvas"), list[i].data));
  }

  async function refreshMine() {
    try {
      mine = (await fetchMyMaps(getToken())).maps;
      paintGrid(el("mmMineGrid"), mine, true);
      el("mmMineCount").textContent = `${mine.length} / ${MAP_MAKER.maxMaps}`;
    } catch (err) {
      statusLine(err.message, "bad");
    }
  }
  let browsing = [];
  async function refreshBrowse() {
    try {
      browsing = (await fetchBrowseMaps(getToken(), browseSort)).maps;
      paintGrid(el("mmBrowseGrid"), browsing, false);
    } catch (err) {
      statusLine(err.message, "bad");
    }
  }

  function showTab(next) {
    tab = next;
    document.querySelectorAll("[data-mm-tab]").forEach((b) => b.classList.toggle("active", b.dataset.mmTab === tab));
    el("mmTabMine").hidden = tab !== "mine";
    el("mmTabBrowse").hidden = tab !== "browse";
    el("mmTabCode").hidden = tab !== "code";
    statusLine("");
    if (tab === "mine") refreshMine();
    if (tab === "browse") refreshBrowse();
  }
  document.querySelectorAll("[data-mm-tab]").forEach((b) => b.addEventListener("click", () => showTab(b.dataset.mmTab)));
  document.querySelectorAll("[data-mm-sort]").forEach((b) => b.addEventListener("click", () => {
    browseSort = b.dataset.mmSort;
    document.querySelectorAll("[data-mm-sort]").forEach((x) => x.classList.toggle("active", x === b));
    refreshBrowse();
  }));
  el("mmNewButton").addEventListener("click", () => {
    if (mine.length >= MAP_MAKER.maxMaps) return statusLine(t("mmMapLimit", MAP_MAKER.maxMaps), "bad");
    openEditor(newMapData(t("mmUntitled")));
  });

  let roomMapCode = null;
  function openRoomDialog(code) {
    roomMapCode = code;
    el("mmRoomDialog").hidden = false;
  }
  el("mmRoomCancel").addEventListener("click", () => { el("mmRoomDialog").hidden = true; });
  document.querySelectorAll("[data-room-size]").forEach((b) => b.addEventListener("click", () => {
    el("mmRoomDialog").hidden = true;
    hide();
    onCreateRoom(roomMapCode, Number(b.dataset.roomSize));
  }));

  async function onCardClick(e, list) {
    const act = e.target.closest("[data-card]")?.dataset.card;
    if (!act) return;
    const node = e.target.closest(".mmCard");
    const map = list.find((m) => m.code === node.dataset.code);
    if (!map) return;
    if (act === "edit") return openEditor(map.data, map);
    if (act === "room") return openRoomDialog(map.code);
    if (act === "copy") {
      if (mine.length >= MAP_MAKER.maxMaps) return statusLine(t("mmMapLimit", MAP_MAKER.maxMaps), "bad");
      return openEditor({ ...map.data, name: t("mmCopyName", map.name).slice(0, MAP_MAKER.maxNameLength) });
    }
    if (act === "delete") {
      const b = e.target.closest("[data-card]");
      if (!b.dataset.armed) { // 두 번 눌러야 지운다 — 만든 맵은 되살릴 수 없다
        b.dataset.armed = "1";
        b.textContent = t("mmDeleteConfirm");
        setTimeout(() => {
          delete b.dataset.armed;
          b.textContent = t("mmDelete");
        }, 2600);
        return;
      }
      try {
        await deleteCustomMap(getToken(), map.code);
        refreshMine();
      } catch (err) {
        statusLine(err.message, "bad");
      }
      return;
    }
    if (act === "like") {
      try {
        const res = await likeCustomMap(getToken(), map.code, !map.liked);
        map.liked = !map.liked;
        map.likes = res.likes;
        paintGrid(el("mmBrowseGrid"), browsing, false);
      } catch (err) {
        statusLine(err.message, "bad");
      }
    }
  }
  el("mmMineGrid").addEventListener("click", (e) => onCardClick(e, mine));
  el("mmBrowseGrid").addEventListener("click", (e) => onCardClick(e, browsing));

  el("mmFindMap").addEventListener("submit", async (e) => {
    e.preventDefault();
    const code = el("mmMapCode").value.trim().toUpperCase();
    if (!code) return;
    try {
      const map = await fetchCustomMap(getToken(), code);
      browsing = [map];
      showTab("browse");
      paintGrid(el("mmBrowseGrid"), browsing, false);
    } catch (err) {
      statusLine(err.message, "bad");
    }
  });
  el("mmJoinRoom").addEventListener("submit", (e) => {
    e.preventDefault();
    const code = el("mmRoomCode").value.trim().toUpperCase();
    if (!code) return;
    hide();
    onJoinRoom(code);
  });
  el("mmCloseButton").addEventListener("click", hide);

  el("mapMakerButton").addEventListener("click", () => {
    if (canOpen()) open();
  });

  function open(message = "") {
    screen.hidden = false;
    hub.hidden = false;
    editor.hidden = true;
    showTab("mine");
    if (message) statusLine(message, "good");
  }
  function hide() {
    stopLoop();
    screen.hidden = true;
    doc = null;
  }

  window.addEventListener("duels:languagechange", () => {
    if (screen.hidden) return;
    if (doc) {
      renderTools();
      renderSide();
      renderTop();
    } else showTab(tab);
  });

  return {
    open,
    // 테스트를 마치고 돌아온다 — 만들던 맵이 그대로 있어야 한다.
    resumeEditor() {
      screen.hidden = false;
      editor.hidden = false;
      hub.hidden = true;
      resize();
      startLoop();
    },
    get isOpen() { return !screen.hidden; },
  };
}
