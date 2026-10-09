// 랭크전 패널에 뜨는 티어 모델(3D 배지). 무기 뷰모델(viewmodel.js)과 같은 이유로 전용
// 씬·카메라·렌더러를 따로 둔다 — 메인 게임 렌더러와 무관하고, 패널이 열려 있을 때만 그린다
// (start/stop으로 렌더 루프 자체를 껐다 켠다 — 안 보일 때 매 프레임 그리는 낭비를 막는다).
//
// 랭크마다 모양을 다르게 만들었다(사용자 요청 — "각 랭크마다 구체적이고 더 세련되게") —
// 전에는 10개 랭크가 전부 같은 팔면체에 색만 달랐는데, 이제 보석/소재 이름에 맞는 실제
// 컷·형태를 쓴다(예: 에메랄드는 에메랄드 컷 육각기둥, 다이아는 브릴리언트 컷 느낌의
// 쌍원뿔). 색은 src/ranks.js의 RANK_COLORS 하나로 통일해 랭크전 패널의 점수 바·라벨
// 색(src/ui.js)과도 항상 같게 맞춘다.
//
// 이후 전체적으로 한 번 더 고품질화했다(사용자 요청 — "랭크도 좀 더 고퀄로 디자인"):
//   - 본체가 허공에 떠 있던 걸 **받침(플린스) 위에 놓인** 모양으로 바꿨다.
//   - 단계(division) 구슬을 보석 모양 팔면체로 바꾸고, **본체와 따로** 둬서 본체가 돌 때
//     같이 돌지 않는다(예전엔 구슬이 뒤로 돌아가 안 보이는 순간이 있었다).
//   - 보석 계열(루비/에메랄드/다이아)은 컷 면을 따라 **날 선 와이어 셸**을 한 겹 덧씌워
//     깎인 면이 보이게 했다.
//   - 상위 랭크(신화 이상)는 **기울어진 궤도 고리**가 돌고, 그보다 위(마스터 이상)는
//     **반짝임 입자**가 함께 돈다. 프로는 그 위에 **왕관 가시**와 고리 세 겹을 둘렀다.
//   - 랭크색 **점광원**을 하나 띄워 배지 주변이 그 랭크 색으로 물든다.
import * as THREE from "three";
import { RANK_COLORS } from "./ranks.js";

// 재질 느낌도 랭크마다 다르게 — 금속(브론즈/실버/골드)은 거칠기·금속성을 높게, 보석
// (루비/에메랄드/다이아)은 낮게 잡아 더 투명하고 반짝이는 느낌을 준다. 신화/마스터/듀얼/
// 프로는 기본 발광(emissiveIntensity)을 가장 세게 둬서 "상위 랭크일수록 빛난다"가
// 느껴지게 했다(문서 미기재 — 설계 결정).
//
// metalness가 0.6을 넘지 않는 이유는 무기 재질(viewmodel.js)과 같다 — 이 씬에는 환경맵이
// 없어서 금속성을 1에 가깝게 주면 반사할 환경이 없어 오히려 검게 나온다. 밝기는 색과
// 발광으로 올린다.
const RANK_MATERIAL = {
  브론즈: { roughness: 0.55, metalness: 0.45, emissiveIntensity: 0.4 },
  실버: { roughness: 0.3, metalness: 0.55, emissiveIntensity: 0.5 },
  골드: { roughness: 0.22, metalness: 0.6, emissiveIntensity: 0.55 },
  루비: { roughness: 0.12, metalness: 0.2, emissiveIntensity: 0.7 },
  에메랄드: { roughness: 0.12, metalness: 0.2, emissiveIntensity: 0.7 },
  다이아: { roughness: 0.08, metalness: 0.15, emissiveIntensity: 0.8 },
  신화: { roughness: 0.2, metalness: 0.3, emissiveIntensity: 0.9 },
  마스터: { roughness: 0.25, metalness: 0.4, emissiveIntensity: 0.95 },
  듀얼: { roughness: 0.18, metalness: 0.5, emissiveIntensity: 0.85 },
  프로: { roughness: 0.1, metalness: 0.55, emissiveIntensity: 0.75 },
};

// 깎인 면을 또렷하게 보여줄 와이어 셸을 씌울 랭크(보석 계열).
const FACETED_RANKS = new Set(["루비", "에메랄드", "다이아"]);
// 궤도 고리가 도는 랭크(신화 이상) / 반짝임 입자까지 도는 랭크(마스터 이상).
const ORBIT_FROM = new Set(["신화", "마스터", "듀얼", "프로"]);
const SPARKLE_FROM = new Set(["마스터", "듀얼", "프로"]);

const CORE_Y = 0.3; // 본체가 떠 있는 높이 — 받침 위에 놓인 것처럼 보이는 기준
const SPARKLE_COUNT = 14;

export function createRankBadge(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 20);
  camera.position.set(0, 0.35, 4.7);
  camera.lookAt(0, 0.05, 0);

  scene.add(new THREE.AmbientLight(0xffffff, 0.7));
  const key = new THREE.DirectionalLight(0xffffff, 1.15);
  key.position.set(2, 3, 4);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x88aaff, 0.5);
  rim.position.set(-2, -1, -3);
  scene.add(rim);
  // 아래에서 올려주는 약한 보조광 — 받침과 단계 구슬이 통째로 검게 뭉쳐 보이지 않게 한다.
  const fill = new THREE.DirectionalLight(0xffffff, 0.3);
  fill.position.set(0, -2, 1.5);
  scene.add(fill);
  // 랭크색 점광원 — 배지 주변 공기가 그 랭크 색으로 물든다. 색은 buildBadge가 바꾼다.
  const tint = new THREE.PointLight(0xffffff, 1.6, 7);
  tint.position.set(0, 0.4, 1.6);
  scene.add(tint);

  // 본체(핵심 모양) — 천천히 제자리에서 돈다.
  const core = new THREE.Group();
  core.position.y = CORE_Y;
  scene.add(core);
  // 궤도 고리·반짝임 — 본체와 다른 속도로 돈다.
  const orbit = new THREE.Group();
  orbit.position.y = CORE_Y;
  scene.add(orbit);
  // 받침과 단계 구슬 — 돌지 않는다(단계 개수는 늘 정면에서 보여야 한다).
  const base = new THREE.Group();
  scene.add(base);

  let sparkles = [];
  let rafId = null;

  // 그룹 하나를 비우고 그 안의 모든 지오메트리/재질을 해제한다. 랭크 사다리에서 커서를
  // 옮길 때마다 setTier가 불려 다시 만들기 때문에, 중첩된 자식까지 빠뜨리지 않고 지운다.
  function clearGroup(g) {
    for (const child of [...g.children]) {
      child.traverse((obj) => {
        obj.geometry?.dispose?.();
        const mat = obj.material;
        if (Array.isArray(mat)) mat.forEach((m) => m.dispose?.());
        else mat?.dispose?.();
      });
      g.remove(child);
    }
  }

  // 랭크 이름에 맞는 보석/소재 형태 하나(또는 여러 메시 조합)를 core에 더한다. gemMat은
  // 전부 같은 재질 인스턴스를 공유해도 된다 — three.js가 여러 메시가 같은 material을
  // 참조하는 걸 그대로 지원한다.
  function addCore(rank, gemMat) {
    switch (rank) {
      case "브론즈": {
        // 가장 낮은 단계라 가장 단순한 솔리드(사면체) — 덜 다듬어진 원석 느낌. 주변에
        // 떨어져 나온 작은 조각을 몇 개 붙여 "아직 깎지 않은 돌"임을 더 분명히 한다.
        core.add(new THREE.Mesh(new THREE.TetrahedronGeometry(0.95, 0), gemMat));
        for (const [x, y, z, r] of [[0.75, -0.6, 0.4, 0.16], [-0.8, -0.5, -0.3, 0.13], [0.15, -0.85, -0.6, 0.11]]) {
          const chip = new THREE.Mesh(new THREE.TetrahedronGeometry(r, 0), gemMat);
          chip.position.set(x, y, z);
          chip.rotation.set(x, y, z);
          core.add(chip);
        }
        break;
      }
      case "실버":
        core.add(new THREE.Mesh(new THREE.OctahedronGeometry(0.85, 0), gemMat));
        // 잘 닦인 금속이라는 느낌으로 적도에 얇은 테를 한 겹 두른다.
        core.add(makeRing(0.95, 0.03, gemMat, Math.PI / 2));
        break;
      case "골드":
        // 12면체 — 실버보다 면이 많아 한 단계 더 다듬어진 느낌.
        core.add(new THREE.Mesh(new THREE.DodecahedronGeometry(0.78, 0), gemMat));
        core.add(makeRing(0.95, 0.035, gemMat, Math.PI / 2));
        core.add(makeRing(0.95, 0.025, gemMat, Math.PI / 2.4));
        break;
      case "루비":
        // 20면체 — 작은 삼각 면이 많아 "브릴리언트 컷" 보석 느낌을 낸다.
        core.add(new THREE.Mesh(new THREE.IcosahedronGeometry(0.8, 0), gemMat));
        break;
      case "에메랄드": {
        // 육각 기둥 = 실제 보석 세공의 "에메랄드 컷" 그대로. 위아래 면을 조금 깎아
        // (좁은 원뿔대) 실제 에메랄드 컷처럼 단을 준다.
        core.add(new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.95, 6), gemMat));
        const top = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.55, 0.14, 6), gemMat);
        top.position.y = 0.545;
        const bottom = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.42, 0.14, 6), gemMat);
        bottom.position.y = -0.545;
        core.add(top, bottom);
        break;
      }
      case "다이아": {
        // 육각 원뿔 두 개를 밑면끼리 맞붙인 쌍원뿔 — 클래식 다이아몬드(브릴리언트 컷)
        // 실루엣을 가장 닮았다. 맞붙는 허리(거들)에 얇은 테를 둬서 두 컷이 또렷해진다.
        const h = 0.85, r = 0.68;
        const top = new THREE.Mesh(new THREE.ConeGeometry(r, h, 6), gemMat);
        top.position.y = h / 2;
        const bottom = new THREE.Mesh(new THREE.ConeGeometry(r, h, 6), gemMat);
        bottom.rotation.x = Math.PI;
        bottom.position.y = -h / 2;
        core.add(top, bottom, makeRing(r + 0.01, 0.022, gemMat, Math.PI / 2));
        break;
      }
      case "신화":
        // 토러스 노트 — 보석이 아니라 "신화/마법"에 어울리는 복잡하게 꼬인 매듭.
        core.add(new THREE.Mesh(new THREE.TorusKnotGeometry(0.48, 0.19, 160, 24), gemMat));
        break;
      case "마스터": {
        // 20면체 중심에 뾰족한 가시 8개를 사방으로 박아 "힘/기백"을 표현한다.
        core.add(new THREE.Mesh(new THREE.IcosahedronGeometry(0.55, 0), gemMat));
        const up = new THREE.Vector3(0, 1, 0);
        const corners = [
          [1, 1, 1], [1, 1, -1], [1, -1, 1], [1, -1, -1],
          [-1, 1, 1], [-1, 1, -1], [-1, -1, 1], [-1, -1, -1],
        ];
        for (const [x, y, z] of corners) {
          const dir = new THREE.Vector3(x, y, z).normalize();
          const spike = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.55, 10), gemMat);
          spike.position.copy(dir.clone().multiplyScalar(0.62));
          spike.quaternion.setFromUnitVectors(up, dir);
          core.add(spike);
        }
        break;
      }
      case "듀얼": {
        // 서로 꿰뚫은 사면체 두 개(스텔라 옥탕굴라) — "대결(듀얼)"의 맞선 두 축을 형상화.
        const a = new THREE.Mesh(new THREE.TetrahedronGeometry(0.82, 0), gemMat);
        const b = new THREE.Mesh(new THREE.TetrahedronGeometry(0.82, 0), gemMat);
        b.rotation.x = Math.PI;
        core.add(a, b);
        break;
      }
      case "프로":
      default: {
        // 최상위 — 팔면체 본체에 왕관처럼 둘러선 가시 여섯 개를 세운다.
        core.add(new THREE.Mesh(new THREE.OctahedronGeometry(0.86, 0), gemMat));
        const up = new THREE.Vector3(0, 1, 0);
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2;
          const spike = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.46, 10), gemMat);
          spike.position.set(Math.cos(a) * 0.66, 0.42, Math.sin(a) * 0.66);
          spike.quaternion.setFromUnitVectors(up, new THREE.Vector3(Math.cos(a) * 0.4, 1, Math.sin(a) * 0.4).normalize());
          core.add(spike);
        }
        break;
      }
    }
  }

  function makeRing(radius, tube, mat, rotX, rotY = 0) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(radius, tube, 10, 40), mat);
    ring.rotation.set(rotX, rotY, 0);
    return ring;
  }

  // 받침(플린스) — 어두운 금속 원판 두 겹 + 랭크색으로 빛나는 테. 본체가 허공에 떠 있는
  // 대신 무대 위에 놓인 것처럼 보이게 하는 역할이다.
  function addPlinth(baseColor) {
    const metal = new THREE.MeshStandardMaterial({ color: 0x2a2f38, roughness: 0.45, metalness: 0.5 });
    const glow = new THREE.MeshStandardMaterial({
      color: baseColor, emissive: baseColor.clone().multiplyScalar(0.6), emissiveIntensity: 1.2,
      roughness: 0.3, metalness: 0.2,
    });
    const top = new THREE.Mesh(new THREE.CylinderGeometry(1.02, 1.12, 0.12, 48), metal);
    top.position.y = -1.22;
    const bottom = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.32, 0.1, 48), metal);
    bottom.position.y = -1.33;
    const edge = new THREE.Mesh(new THREE.TorusGeometry(1.06, 0.022, 10, 48), glow);
    edge.rotation.x = Math.PI / 2;
    edge.position.y = -1.15;
    base.add(top, bottom, edge);
  }

  function buildBadge(rank, division) {
    clearGroup(core);
    clearGroup(orbit);
    clearGroup(base);
    sparkles = [];

    const colorHex = RANK_COLORS[rank] ?? RANK_COLORS.브론즈;
    const mat = RANK_MATERIAL[rank] ?? RANK_MATERIAL.브론즈;
    const baseColor = new THREE.Color(colorHex);
    // 발광색은 손으로 따로 정하지 않고 본체 색을 어둡게 눌러서 자동으로 맞춘다 —
    // 색이 하나(RANK_COLORS)에서만 나오니 두 값이 어긋날 일이 없다.
    const emissiveColor = baseColor.clone().multiplyScalar(0.25);
    const gemMat = new THREE.MeshStandardMaterial({
      color: baseColor, emissive: emissiveColor, emissiveIntensity: mat.emissiveIntensity,
      roughness: mat.roughness, metalness: mat.metalness,
    });

    tint.color.copy(baseColor);
    addCore(rank, gemMat);
    addPlinth(baseColor);

    // 보석 계열 — 컷 면의 모서리를 따라 밝은 선이 보이게 와이어 셸을 한 겹 덧씌운다.
    if (FACETED_RANKS.has(rank)) {
      const wire = new THREE.MeshBasicMaterial({
        color: baseColor.clone().lerp(new THREE.Color(0xffffff), 0.65),
        wireframe: true, transparent: true, opacity: 0.45,
      });
      const shell = new THREE.Group();
      for (const child of core.children) {
        if (!child.geometry) continue;
        const edge = new THREE.Mesh(child.geometry, wire);
        edge.position.copy(child.position);
        edge.rotation.copy(child.rotation);
        edge.scale.setScalar(1.015);
        shell.add(edge);
      }
      // 같은 지오메트리를 공유하므로(dispose 중복 방지) 셸은 본체와 함께 core에 둔다.
      for (const edge of [...shell.children]) core.add(edge);
    }

    // 상위 랭크 — 기울어진 궤도 고리. 위로 갈수록 한 겹 더 두른다.
    if (ORBIT_FROM.has(rank)) {
      const orbitMat = new THREE.MeshBasicMaterial({
        color: baseColor.clone().lerp(new THREE.Color(0xffffff), 0.4),
        transparent: true, opacity: 0.55,
      });
      orbit.add(makeRing(1.35, 0.016, orbitMat, Math.PI / 2.3));
      if (rank !== "신화") orbit.add(makeRing(1.52, 0.012, orbitMat, Math.PI / 1.7, 0.6));
    }

    // 더 위 랭크 — 궤도를 따라 도는 반짝임 입자.
    if (SPARKLE_FROM.has(rank)) {
      const sparkMat = new THREE.MeshBasicMaterial({
        color: baseColor.clone().lerp(new THREE.Color(0xffffff), 0.75),
        transparent: true, opacity: 0.9,
      });
      const sparkGeo = new THREE.OctahedronGeometry(0.05, 0);
      for (let i = 0; i < SPARKLE_COUNT; i++) {
        const mesh = new THREE.Mesh(sparkGeo, sparkMat);
        const angle = (i / SPARKLE_COUNT) * Math.PI * 2;
        const radius = 1.15 + Math.random() * 0.4;
        mesh.position.set(Math.cos(angle) * radius, (Math.random() - 0.5) * 1.2, Math.sin(angle) * radius);
        mesh.userData.phase = Math.random() * Math.PI * 2;
        mesh.userData.baseY = mesh.position.y;
        orbit.add(mesh);
        sparkles.push(mesh);
      }
    }

    if (rank === "프로") {
      // 최상위 등급 — 단계 표시 대신 금색 고리를 겹쳐 둘러 더 화려하게 구분한다.
      const ringMat = new THREE.MeshStandardMaterial({
        color: 0xffd700, emissive: 0x5a4200, emissiveIntensity: 0.7, roughness: 0.25, metalness: 0.55,
      });
      core.add(makeRing(0.95, 0.055, ringMat, Math.PI / 2));
      core.add(makeRing(0.95, 0.04, ringMat, Math.PI / 2.6, Math.PI / 4));
      core.add(makeRing(1.08, 0.022, ringMat, Math.PI / 3.2, -Math.PI / 5));
    } else {
      // division 개수(랭크마다 3/4/5로 개수가 다르다 — 사용자 확정, ranks.js의 RANK_TIERS
      // 참고)만큼 받침 위에 작은 보석을 늘어놓아 단계를 나타낸다. 예전엔 본체에 붙어 함께
      // 돌아서 뒤로 돌아가면 안 보였는데, 이제 돌지 않는 받침 쪽에 둔다.
      const count = division ?? 1;
      const pipMat = new THREE.MeshStandardMaterial({
        color: baseColor, emissive: emissiveColor, emissiveIntensity: Math.min(1.2, mat.emissiveIntensity + 0.3),
        roughness: 0.3, metalness: 0.35,
      });
      const slotMat = new THREE.MeshStandardMaterial({ color: 0x1d2128, roughness: 0.6, metalness: 0.4 });
      for (let i = 0; i < count; i++) {
        const x = (i - (count - 1) / 2) * 0.33;
        const pip = new THREE.Mesh(new THREE.OctahedronGeometry(0.1, 0), pipMat);
        pip.position.set(x, -1.03, 0.52);
        pip.rotation.y = Math.PI / 4;
        const slot = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.03, 20), slotMat);
        slot.position.set(x, -1.12, 0.52);
        base.add(pip, slot);
      }
    }

    core.rotation.y = 0;
    orbit.rotation.y = 0;
  }

  // rankProgress: ranks.js의 getRankInfo/getRankProgress가 돌려주는 { rank, division, ... }.
  // 랭크 사다리의 미리보기(src/ui.js)도 같은 모양의 객체를 직접 만들어 넘긴다.
  function setTier(rankProgress) {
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
    // 회전만 하면 밋밋해서(사용자 요청 — "더 세련되보이게") 은은하게 떠다니는 느낌의
    // 상하 흔들림과, 테두리 조명이 약하게 숨쉬듯 밝아지고 어두워지는 효과를 더했다.
    const t = performance.now() / 1000;
    core.rotation.y += 0.012;
    core.position.y = CORE_Y + Math.sin(t * 1.4) * 0.06;
    // 궤도는 본체와 반대로, 더 느리게 — 두 축이 엇갈려 돌면 입체감이 살아난다.
    orbit.rotation.y -= 0.007;
    orbit.rotation.z = Math.sin(t * 0.5) * 0.12;
    orbit.position.y = core.position.y;
    for (const spark of sparkles) {
      spark.position.y = spark.userData.baseY + Math.sin(t * 2 + spark.userData.phase) * 0.12;
      spark.rotation.y += 0.05;
      spark.rotation.x += 0.03;
    }
    rim.intensity = 0.5 + Math.sin(t * 2.2) * 0.15;
    tint.intensity = 1.5 + Math.sin(t * 1.7) * 0.35;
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
