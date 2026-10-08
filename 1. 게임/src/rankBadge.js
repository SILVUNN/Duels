// 랭크전 패널에 뜨는 티어 모델(3D 배지). 무기 뷰모델(viewmodel.js)과 같은 이유로 전용
// 씬·카메라·렌더러를 따로 둔다 — 메인 게임 렌더러와 무관하고, 패널이 열려 있을 때만 그린다
// (start/stop으로 렌더 루프 자체를 껐다 켠다 — 안 보일 때 매 프레임 그리는 낭비를 막는다).
//
// 랭크마다 모양을 다르게 만들었다(사용자 요청 — "각 랭크마다 구체적이고 더 세련되게") —
// 전에는 10개 랭크가 전부 같은 팔면체에 색만 달랐는데, 이제 보석/소재 이름에 맞는 실제
// 컷·형태를 쓴다(예: 에메랄드는 에메랄드 컷 육각기둥, 다이아는 브릴리언트 컷 느낌의
// 쌍원뿔). 색은 src/ranks.js의 RANK_COLORS 하나로 통일해 랭크전 패널의 점수 바·라벨
// 색(src/ui.js)과도 항상 같게 맞춘다. 단계(division, 랭크마다 3/4/5단계로 개수가
// 다르다 — 사용자 확정, ranks.js의 RANK_TIERS 참고)는 여전히 그 아래 작은 구슬 개수로
// 표시하고, 최상위 프로만 단계 대신 금색 고리 두 겹을 둘러 구분한다.
import * as THREE from "three";
import { RANK_COLORS } from "./ranks.js";

// 재질 느낌도 랭크마다 다르게 — 금속(브론즈/실버/골드)은 거칠기·금속성을 높게, 보석
// (루비/에메랄드/다이아)은 낮게 잡아 더 투명하고 반짝이는 느낌을 준다. 신화/마스터/듀얼/
// 프로는 기본 발광(emissiveIntensity)을 가장 세게 둬서 "상위 랭크일수록 빛난다"가
// 느껴지게 했다(문서 미기재 — 설계 결정).
const RANK_MATERIAL = {
  브론즈: { roughness: 0.55, metalness: 0.4, emissiveIntensity: 0.4 },
  실버: { roughness: 0.3, metalness: 0.6, emissiveIntensity: 0.5 },
  골드: { roughness: 0.22, metalness: 0.8, emissiveIntensity: 0.55 },
  루비: { roughness: 0.12, metalness: 0.2, emissiveIntensity: 0.7 },
  에메랄드: { roughness: 0.12, metalness: 0.2, emissiveIntensity: 0.7 },
  다이아: { roughness: 0.08, metalness: 0.15, emissiveIntensity: 0.8 },
  신화: { roughness: 0.2, metalness: 0.3, emissiveIntensity: 0.9 },
  마스터: { roughness: 0.25, metalness: 0.4, emissiveIntensity: 0.95 },
  듀얼: { roughness: 0.18, metalness: 0.5, emissiveIntensity: 0.85 },
  프로: { roughness: 0.1, metalness: 0.6, emissiveIntensity: 0.75 },
};

export function createRankBadge(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 20);
  camera.position.set(0, 0.25, 4.2);
  camera.lookAt(0, 0, 0);

  scene.add(new THREE.AmbientLight(0xffffff, 0.75));
  const key = new THREE.DirectionalLight(0xffffff, 1.1);
  key.position.set(2, 3, 4);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x88aaff, 0.5);
  rim.position.set(-2, -1, -3);
  scene.add(rim);

  const group = new THREE.Group();
  scene.add(group);

  let rafId = null;

  function clearGroup() {
    while (group.children.length) {
      const child = group.children.pop();
      child.geometry?.dispose?.();
      child.material?.dispose?.();
    }
  }

  // 랭크 이름에 맞는 보석/소재 형태 하나(또는 여러 메시 조합)를 group에 더한다. gemMat은
  // 전부 같은 재질 인스턴스를 공유해도 된다 — three.js가 여러 메시가 같은 material을
  // 참조하는 걸 그대로 지원한다.
  function addCore(rank, gemMat) {
    switch (rank) {
      case "브론즈":
        // 가장 낮은 단계라 가장 단순한 솔리드(사면체) — 덜 다듬어진 원석 느낌.
        group.add(new THREE.Mesh(new THREE.TetrahedronGeometry(0.95, 0), gemMat));
        break;
      case "실버":
        group.add(new THREE.Mesh(new THREE.OctahedronGeometry(0.85, 0), gemMat));
        break;
      case "골드":
        // 12면체 — 실버보다 면이 많아 한 단계 더 다듬어진 느낌.
        group.add(new THREE.Mesh(new THREE.DodecahedronGeometry(0.78, 0), gemMat));
        break;
      case "루비":
        // 20면체 — 작은 삼각 면이 많아 "브릴리언트 컷" 보석 느낌을 낸다.
        group.add(new THREE.Mesh(new THREE.IcosahedronGeometry(0.8, 0), gemMat));
        break;
      case "에메랄드":
        // 육각 기둥 = 실제 보석 세공의 "에메랄드 컷" 그대로.
        group.add(new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 1.1, 6), gemMat));
        break;
      case "다이아": {
        // 육각 원뿔 두 개를 밑면끼리 맞붙인 쌍원뿔 — 클래식 다이아몬드(브릴리언트 컷)
        // 실루엣을 가장 닮았다.
        const h = 0.85, r = 0.68;
        const top = new THREE.Mesh(new THREE.ConeGeometry(r, h, 6), gemMat);
        top.position.y = h / 2;
        const bottom = new THREE.Mesh(new THREE.ConeGeometry(r, h, 6), gemMat);
        bottom.rotation.x = Math.PI;
        bottom.position.y = -h / 2;
        group.add(top, bottom);
        break;
      }
      case "신화":
        // 토러스 노트 — 보석이 아니라 "신화/마법"에 어울리는 복잡하게 꼬인 매듭.
        group.add(new THREE.Mesh(new THREE.TorusKnotGeometry(0.48, 0.19, 100, 16), gemMat));
        break;
      case "마스터": {
        // 20면체 중심에 뾰족한 가시 8개를 사방으로 박아 "힘/기백"을 표현한다.
        group.add(new THREE.Mesh(new THREE.IcosahedronGeometry(0.55, 0), gemMat));
        const up = new THREE.Vector3(0, 1, 0);
        const corners = [
          [1, 1, 1], [1, 1, -1], [1, -1, 1], [1, -1, -1],
          [-1, 1, 1], [-1, 1, -1], [-1, -1, 1], [-1, -1, -1],
        ];
        for (const [x, y, z] of corners) {
          const dir = new THREE.Vector3(x, y, z).normalize();
          const spike = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.55, 8), gemMat);
          spike.position.copy(dir.clone().multiplyScalar(0.62));
          spike.quaternion.setFromUnitVectors(up, dir);
          group.add(spike);
        }
        break;
      }
      case "듀얼": {
        // 서로 꿰뚫은 사면체 두 개(스텔라 옥탕굴라) — "대결(듀얼)"의 맞선 두 축을 형상화.
        const a = new THREE.Mesh(new THREE.TetrahedronGeometry(0.82, 0), gemMat);
        const b = new THREE.Mesh(new THREE.TetrahedronGeometry(0.82, 0), gemMat);
        b.rotation.x = Math.PI;
        group.add(a, b);
        break;
      }
      case "프로":
      default:
        group.add(new THREE.Mesh(new THREE.OctahedronGeometry(1, 0), gemMat));
        break;
    }
  }

  function buildBadge(rank, division) {
    clearGroup();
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

    addCore(rank, gemMat);

    if (rank === "프로") {
      // 최상위 등급 — 단계 표시 대신 금색 고리 두 겹을 교차시켜 더 화려하게 구분한다.
      const ringMat = new THREE.MeshStandardMaterial({
        color: 0xffd700, emissive: 0x5a4200, emissiveIntensity: 0.7, roughness: 0.25, metalness: 0.7,
      });
      const ring1 = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.055, 8, 28), ringMat);
      ring1.rotation.x = Math.PI / 2;
      const ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.04, 8, 28), ringMat);
      ring2.rotation.x = Math.PI / 2.6;
      ring2.rotation.y = Math.PI / 4;
      group.add(ring1, ring2);
    } else {
      // division 개수(랭크마다 3/4/5로 다르다)만큼 아래에 작은 구슬을 늘어놓아 단계를 나타낸다.
      const count = division ?? 1;
      const pipMat = new THREE.MeshStandardMaterial({
        color: baseColor, emissive: emissiveColor, emissiveIntensity: Math.min(1, mat.emissiveIntensity + 0.25),
        roughness: 0.35, metalness: 0.3,
      });
      for (let i = 0; i < count; i++) {
        const pip = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 12), pipMat);
        pip.position.set((i - (count - 1) / 2) * 0.32, -1.25, 0);
        group.add(pip);
      }
    }
    group.rotation.y = 0;
  }

  // rankProgress: ranks.js의 getRankInfo/getRankProgress가 돌려주는 { rank, division, ... }.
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
    group.rotation.y += 0.012;
    group.position.y = Math.sin(t * 1.4) * 0.06;
    rim.intensity = 0.5 + Math.sin(t * 2.2) * 0.15;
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
