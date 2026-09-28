// 랭크전 패널에 뜨는 티어 모델(3D 배지). 무기 뷰모델(viewmodel.js)과 같은 이유로 전용
// 씬·카메라·렌더러를 따로 둔다 — 메인 게임 렌더러와 무관하고, 패널이 열려 있을 때만 그린다
// (start/stop으로 렌더 루프 자체를 껐다 켠다 — 안 보일 때 매 프레임 그리는 낭비를 막는다).
//
// 10개 랭크(0. 설계/4. 랭크 시스템.md)마다 색이 다른 팔면체(보석 느낌) 하나를 기본 모델로
// 삼고, 1~3단계(division)는 그 아래 작은 구슬 개수로 표시한다(문서 미기재 — 설계 결정,
// 사용자 요청 "모든 랭크의 티어의 모델을 추가해줘"). 최상위 프로는 단계가 없는 대신
// 금색 고리를 둘러 더 화려하게 구분했다 — 원래 이 자리는 듀얼이었는데, 프로가 새로
// 추가되며 듀얼도 다른 랭크처럼 단계가 생겨 고리 자리를 프로에 넘겼다.

import * as THREE from "three";

const RANK_PALETTE = {
  브론즈: { color: 0x8a5a34, emissive: 0x2a1608 },
  실버: { color: 0xb9c0c6, emissive: 0x24272b },
  골드: { color: 0xe8c040, emissive: 0x4a3200 },
  루비: { color: 0xd0203a, emissive: 0x3a0810 },
  에메랄드: { color: 0x2fae66, emissive: 0x0a2a18 },
  다이아: { color: 0x5fd0e0, emissive: 0x0a2a30 },
  신화: { color: 0x9b5fe0, emissive: 0x22103a },
  마스터: { color: 0xff7a33, emissive: 0x3a1a08 },
  듀얼: { color: 0xffe28a, emissive: 0x5a4200 },
  // 프로 — 새 최상위 랭크(사용자 확정). 이미 쓴 갈색/은/금/빨강/초록/청록/보라/주황/
  // 금색과 안 겹치도록 백금빛 흰색 + 푸른 광채로 "듀얼보다 한 단계 더 위"를 표현했다.
  프로: { color: 0xf2f4ff, emissive: 0x4048ff },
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

  function buildBadge(rank, division) {
    clearGroup();
    const palette = RANK_PALETTE[rank] ?? RANK_PALETTE.브론즈;
    const gemMat = new THREE.MeshStandardMaterial({
      color: palette.color, emissive: palette.emissive, emissiveIntensity: 0.6,
      roughness: 0.28, metalness: 0.45,
    });

    if (rank === "프로") {
      // 최상위 등급 — 단계 표시 대신 금색 고리를 둘러 한눈에 구분되게 한다.
      group.add(new THREE.Mesh(new THREE.OctahedronGeometry(1, 0), gemMat));
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.9, 0.06, 8, 28),
        new THREE.MeshStandardMaterial({
          color: 0xffd700, emissive: 0x5a4200, emissiveIntensity: 0.7, roughness: 0.25, metalness: 0.7,
        }),
      );
      ring.rotation.x = Math.PI / 2;
      group.add(ring);
    } else {
      group.add(new THREE.Mesh(new THREE.OctahedronGeometry(0.85, 0), gemMat));
      // division(1~3)만큼 아래에 작은 구슬을 늘어놓아 단계를 나타낸다.
      const count = division ?? 1;
      const pipMat = new THREE.MeshStandardMaterial({
        color: palette.color, emissive: palette.emissive, emissiveIntensity: 0.85, roughness: 0.35, metalness: 0.3,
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
    group.rotation.y += 0.012;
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
