// 스토퍼(올가미 밧줄, config.js의 stopper)의 눈에 보이는 것 — 0. 설계/5. 아이템/총기류/3. 3번 슬롯 (유틸리티).md "스토퍼".
// 사용자 요청 — "밧줄 던지는건데?" · "밧줄이 보여야지" · "아니 밧줄을 잡아서 던지는 거야": 한쪽 끝을 손에 쥔 채 올가미를 던진다.
// 손에서도, 뻗어 나갈 때도, 걸린 상대의 다리에서도 **밧줄로 보여야** 한다.
//
//   beginRopes() / line(from, to, opts) / endRopes()
//                         이번 프레임의 밧줄 — main.js가 뻗어 나가는 · 거둬들이는 · 당겨진 올가미마다 line을 부른다. from(쥔 손)에서
//                         to(올가미)까지 처진(sag) 밧줄 한 줄 + loop > 0이면 to에 그 반지름의 올가미 고리. 토막은 미리 만들어 두고
//                         다시 쓴다(매 프레임 지오메트리를 새로 만들지 않는다). endRopes가 이번에 안 쓴 토막을 숨긴다.
//   bind(target, seconds) 걸린 상대(봇 · 사람 모델)의 다리에 밧줄이 네 바퀴 감긴다 — 처음 0.18초에 넓게 휘감겼다가 확 조여 들고, 묶인
//                         동안 버둥거리듯 조금씩 떨린다. 풀린 두 끝은 발목 옆에 늘어져 흔들린다. 끝나면 고리가 풀려 바닥으로
//                         흘러내리며 사라진다. target.group(발밑)을 따라다닌다.
//
// 밧줄 결(꼬인 가닥)은 사선 줄무늬를 캔버스에 한 번 그려 무늬(texture)로 감는다 — 원기둥을 가닥마다 따로 꼬아 만들면 토막이 너무
// 많아진다. 모양(지오메트리)은 처음 한 번 만들어 두고 같이 쓴다. 사라지는 효과가 있는 것(감긴 밧줄)만 재질을 따로 둔다.
import * as THREE from "three";

let ropeTexture = null;
// 삼베 밧줄 결 — 밝은 황토색 바탕에 짙은 사선 홈이 세 가닥 꼬인 것처럼 지나간다.
function ropeMap() {
  if (ropeTexture) return ropeTexture;
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 64;
  const x = c.getContext("2d");
  x.fillStyle = "#e6c27c";
  x.fillRect(0, 0, 64, 64);
  for (let i = -2; i < 4; i++) {
    const o = i * 21.3;
    // 가닥 하나 — 가운데는 밝고(볼록) 가장자리로 갈수록 어둡다.
    const grad = x.createLinearGradient(o, 0, o + 21.3, 0);
    grad.addColorStop(0, "#9a7034");
    grad.addColorStop(0.35, "#f7dda2");
    grad.addColorStop(0.62, "#dcb06a");
    grad.addColorStop(1, "#9a7034");
    x.fillStyle = grad;
    x.beginPath();
    x.moveTo(o, 64);
    x.lineTo(o + 21.3, 64);
    x.lineTo(o + 21.3 + 32, 0);
    x.lineTo(o + 32, 0);
    x.closePath();
    x.fill();
  }
  // 잔털 — 작은 밝은 점을 흩뿌려 매끈한 플라스틱처럼 보이지 않게.
  x.fillStyle = "rgba(255, 236, 190, 0.35)";
  for (let i = 0; i < 70; i++) x.fillRect(Math.random() * 64, Math.random() * 64, 1, 1);
  ropeTexture = new THREE.CanvasTexture(c);
  ropeTexture.colorSpace = THREE.SRGBColorSpace;
  ropeTexture.wrapS = THREE.RepeatWrapping;
  ropeTexture.wrapT = THREE.RepeatWrapping;
  return ropeTexture;
}

// 밧줄 재질 — 굵기 1단위당 결이 몇 번 도는지(repeat)는 지오메트리 길이에 맞춰 부르는 쪽이 정한다. 손에 든 밧줄(viewmodel.js)도 쓴다.
export function ropeMaterial(repeatX, { fade = false } = {}) {
  const map = ropeMap().clone();
  map.needsUpdate = true;
  map.repeat.set(repeatX, 1);
  // fade — 사라지는 효과가 있는 것(감긴 · 떨어진 밧줄)만 처음부터 반투명 재질로 둔다(도중에 바꾸면 그리는 순서가 흔들린다).
  return new THREE.MeshStandardMaterial({ map, roughness: 0.92, metalness: 0, transparent: fade });
}

// 점 목록을 지나는 밧줄 한 줄(관). 끝은 열려 있지만 매듭 추나 다른 고리가 덮는다.
function ropeTube(points, radius, closed = false, segs = 40) {
  const curve = new THREE.CatmullRomCurve3(points, closed, "catmullrom", 0.5);
  return { geo: new THREE.TubeGeometry(curve, segs, radius, 7, closed), length: curve.getLength() };
}

export function createStopperFx(scene) {
  const binds = []; // { target, left, total, root, coils[], weights[], mat, t }

  // 다리 둘(가운데에서 ±0.34, humanShapes.js의 LEG_X)을 함께 감는 고리 넷 — 발목 · 정강이 · 무릎 · 허벅지 높이(무릎 1.86, 엉덩이 3.22).
  // 고리마다 앞뒤로 조금씩 기울여 한 줄로 친친 감은 것처럼 보이게 한다.
  const COILS = [
    { y: 0.5, r: 0.7, tilt: 0.16 },
    { y: 1.05, r: 0.66, tilt: -0.14 },
    { y: 1.6, r: 0.64, tilt: 0.12 },
    { y: 2.2, r: 0.7, tilt: -0.1 },
  ];
  // 반지름 1 — 고리마다 통째로 줄인다. 관 굵기 0.17은 반지름 0.67로 줄었을 때 날아가는 밧줄과 비슷한 0.11이 된다.
  const coilGeo = new THREE.TorusGeometry(1, 0.17, 8, 32);
  // 고리와 고리 사이를 비스듬히 잇는 줄 — 세 바퀴가 한 줄로 감긴 것처럼 보이게.
  const linkGeo = ropeTube([
    new THREE.Vector3(0.66, 0.58, 0.2), new THREE.Vector3(0.72, 0.82, 0.32), new THREE.Vector3(0.64, 1.05, 0.2),
  ], 0.11, false, 10).geo;
  const link2Geo = ropeTube([
    new THREE.Vector3(-0.62, 1.1, 0.22), new THREE.Vector3(-0.7, 1.35, 0.34), new THREE.Vector3(-0.62, 1.6, 0.2),
  ], 0.11, false, 10).geo;
  const link3Geo = ropeTube([
    new THREE.Vector3(0.62, 1.66, 0.22), new THREE.Vector3(0.72, 1.92, 0.34), new THREE.Vector3(0.68, 2.2, 0.2),
  ], 0.11, false, 10).geo;
  const tailGeo = ropeTube([
    new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.12, -0.25, 0.05), new THREE.Vector3(0.08, -0.5, 0.1),
  ], 0.1, false, 10).geo;
  const knotGeo = new THREE.SphereGeometry(0.15, 10, 8); // 풀린 끝을 묶은 작은 매듭

  // ── 이번 프레임의 밧줄(쥔 손 → 올가미) ──────────────────────────────────────────────────────────────────
  const segGeo = new THREE.CylinderGeometry(1, 1, 1, 7, 1, true); // 높이 1 · 반지름 1 — 토막마다 크기를 맞춘다
  const segMat = ropeMaterial(1);
  segMat.map.repeat.set(1, 1.6); // 원기둥은 u가 둘레, v가 길이다 — 길이 방향으로 결이 사선으로 돈다
  const loopGeo = new THREE.TorusGeometry(1, 0.13, 7, 28); // 반지름 1 — 올가미 크기에 맞춰 통째로 줄인다
  const loopMat = ropeMaterial(10);
  const hondaGeo = new THREE.SphereGeometry(1, 10, 8); // 올가미와 밧줄이 만나는 매듭(혼다)
  const segPool = [];
  const loopPool = [];
  let segUsed = 0;
  let loopUsed = 0;
  const UP = new THREE.Vector3(0, 1, 0);
  const Z = new THREE.Vector3(0, 0, 1);
  const _d = new THREE.Vector3();
  const _p = new THREE.Vector3();
  const _q = new THREE.Vector3();
  const _side = new THREE.Vector3();
  const _down = new THREE.Vector3();
  const _end = new THREE.Vector3();
  const _prev = new THREE.Vector3();

  function segment(a, b, r) {
    let mesh = segPool[segUsed];
    if (!mesh) {
      mesh = new THREE.Mesh(segGeo, segMat);
      mesh.frustumCulled = false;
      scene.add(mesh);
      segPool.push(mesh);
    }
    segUsed++;
    _d.subVectors(b, a);
    const len = _d.length();
    if (len < 1e-4) {
      mesh.visible = false;
      return;
    }
    mesh.visible = true;
    mesh.position.copy(a).addScaledVector(_d, 0.5);
    mesh.quaternion.setFromUnitVectors(UP, _d.multiplyScalar(1 / len));
    mesh.scale.set(r, len + r * 1.2, r); // 이음매가 벌어지지 않게 조금 겹친다
  }

  function beginRopes() {
    segUsed = 0;
    loopUsed = 0;
  }

  // from → to 밧줄. sag: 가운데가 아래로 처지는 정도, wave: 옆으로 출렁이는 정도(뻗어 나가는 중), loop: 끝의 올가미 반지름(0이면
  // 없음), spin: 올가미가 제 축으로 도는 각도, radius: 밧줄 굵기. taper: 던진 사람 자기 화면 — 쥔 손이 카메라 바로 앞이라 그쪽
  // 끝을 가늘게 시작한다(안 그러면 눈앞의 토막이 원근 때문에 화면을 가르는 큰 쐐기로 보인다).
  function line(from, to, { sag = 0, wave = 0, loop = 0, spin = 0, radius = 0.07, taper = false } = {}) {
    _d.subVectors(to, from);
    const len = _d.length();
    if (len < 1e-3) return;
    const dir = _q.copy(_d).multiplyScalar(1 / len);
    _side.crossVectors(dir, Math.abs(dir.y) > 0.95 ? Z : UP).normalize();
    // 올가미가 있으면 밧줄은 고리의 아래쪽 가장자리(혼다 매듭)에 닿는다.
    _down.crossVectors(_side, dir).normalize(); // dir에 수직인 "아래" 쪽(대략)
    if (_down.y > 0) _down.negate();
    _end.copy(to).addScaledVector(_down, loop);
    const n = Math.max(6, Math.min(30, Math.round(len / 0.6))); // 30까지 뻗어도 꺾임이 도드라지지 않게
    let prevX = from.x, prevY = from.y, prevZ = from.z;
    const now = performance.now() / 1000;
    for (let i = 1; i <= n; i++) {
      const t = i / n;
      const bell = 4 * t * (1 - t); // 가운데서 1, 양 끝 0
      _p.copy(from).lerp(_end, t);
      _p.y -= sag * bell;
      if (wave) _p.addScaledVector(_side, Math.sin(t * Math.PI * 3 - now * 30) * wave * bell);
      segment(_prev.set(prevX, prevY, prevZ), _p, taper ? radius * (0.25 + 0.75 * Math.min(1, t / 0.35)) : radius);
      prevX = _p.x; prevY = _p.y; prevZ = _p.z;
    }
    if (!(loop > 0)) return;
    let ring = loopPool[loopUsed];
    if (!ring) {
      ring = new THREE.Group();
      const torus = new THREE.Mesh(loopGeo, loopMat);
      const honda = new THREE.Mesh(hondaGeo, loopMat);
      ring.add(torus, honda);
      ring.userData = { torus, honda };
      ring.traverse((o) => { o.frustumCulled = false; });
      scene.add(ring);
      loopPool.push(ring);
    }
    loopUsed++;
    ring.visible = true;
    ring.position.copy(to);
    // 고리 면이 날아가는 방향을 보게(앞이 뚫린 채로 상대를 덮친다) — 살짝 위로 젖혀 둥글게 보이게 한다.
    ring.quaternion.setFromUnitVectors(Z, _p.copy(dir).addScaledVector(UP, 0.35).normalize());
    ring.userData.torus.rotation.z = spin;
    ring.userData.torus.scale.setScalar(loop);
    ring.userData.honda.scale.setScalar(radius * 1.9);
    ring.userData.honda.position.set(0, -loop, 0);
  }

  function endRopes() {
    for (let i = segUsed; i < segPool.length; i++) segPool[i].visible = false;
    for (let i = loopUsed; i < loopPool.length; i++) loopPool[i].visible = false;
  }

  function bind(target, seconds) {
    if (!target?.group || !(seconds > 0)) return;
    const found = binds.find((b) => b.target === target);
    if (found) {
      found.left = Math.max(found.left, seconds);
      found.total = Math.max(found.total, seconds);
      return;
    }
    const mat = ropeMaterial(18, { fade: true });
    const knotMat = ropeMaterial(3, { fade: true });
    const root = new THREE.Group();
    const coils = COILS.map((c) => {
      const m = new THREE.Mesh(coilGeo, mat);
      m.rotation.x = Math.PI / 2 + c.tilt; // 눕힌 고리를 앞뒤로만 살짝 기울인다(다른 축으로 돌리면 고리가 세로로 선다)
      m.position.y = c.y;
      root.add(m);
      return { mesh: m, ...c };
    });
    const links = [linkGeo, link2Geo, link3Geo].map((g) => {
      const m = new THREE.Mesh(g, mat);
      root.add(m);
      return m;
    });
    // 풀린 두 끝 — 발목 옆에 늘어져 흔들린다(꼬리 줄 + 끝 매듭).
    const weights = [-1, 1].map((side) => {
      const w = new THREE.Group();
      w.position.set(side * 0.7, 0.62, side * 0.25);
      const tail = new THREE.Mesh(tailGeo, mat);
      w.add(tail);
      const knot = new THREE.Mesh(knotGeo, knotMat);
      knot.position.set(0.08, -0.55, 0.1);
      w.add(knot);
      root.add(w);
      return w;
    });
    scene.add(root);
    binds.push({ target, left: seconds, total: seconds, root, coils, links, weights, mats: [mat, knotMat], t: 0 });
  }

  function dropBind(b) {
    scene.remove(b.root);
    for (const m of b.mats) {
      m.map.dispose();
      m.dispose();
    }
  }

  function update(dt) {
    for (let i = binds.length - 1; i >= 0; i--) {
      const b = binds[i];
      b.left -= dt;
      b.t += dt;
      const alive = b.target.alive !== false && b.target.group.visible !== false;
      if (b.left <= 0 || !alive) {
        dropBind(b);
        binds.splice(i, 1);
        continue;
      }
      b.root.position.copy(b.target.group.position);
      b.root.rotation.y = b.target.group.rotation.y;
      // 휘감기 — 처음 0.18초에 넓은 고리가 위에서 내려오며 조여 든다(1.9배 → 1배).
      const wrapIn = Math.min(1, b.t / 0.18);
      const ease = 1 - (1 - wrapIn) ** 3;
      // 풀리기 — 마지막 0.3초에 고리가 헐거워지며 바닥으로 흘러내린다.
      const out = Math.max(0, 1 - b.left / 0.3);
      const squirm = Math.sin(b.t * 17) * 0.025; // 버둥거림
      for (const c of b.coils) {
        const r = c.r * (1.9 - 0.9 * ease) * (1 + out * 0.6) * (1 + squirm);
        c.mesh.scale.setScalar(r);
        c.mesh.position.y = c.y * (1 - out * 0.85) + (1 - ease) * 0.9;
      }
      for (const l of b.links) l.visible = wrapIn >= 1 && out < 0.5;
      b.weights.forEach((w, j) => {
        w.rotation.z = Math.sin(b.t * 6 + j * 2) * 0.25;
        w.rotation.x = Math.cos(b.t * 5 + j) * 0.2;
        w.position.y = 0.62 * (1 - out * 0.8);
      });
      for (const m of b.mats) m.opacity = 1 - out;
    }
  }

  function clear() {
    beginRopes();
    endRopes();
    for (const b of binds) dropBind(b);
    binds.length = 0;
  }

  return { bind, update, clear, beginRopes, line, endRopes };
}
