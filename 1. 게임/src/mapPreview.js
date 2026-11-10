// 맵 미리보기 그림(사용자 요청 — "잡혔을때 맵 미리보기가 뜨면서 볼수 있게") — 지금 지어 둔 맵을 비스듬한 하늘에서 한 장 찍는다.
// 매치가 잡히면 맵이 먼저 지어지므로(main.js의 preparePvpMatch) 그 장면을 그대로 찍어 "매치 성사" 카드와 밴 화면 머리에 띄운다.
// 따로 그린 그림이 아니라 실제 맵을 찍으니, 맵을 고치거나 맵 메이커로 새 맵을 만들어도 미리보기가 저절로 맞는다.
//
// 게임 화면과 같은 렌더러로 찍는다 — 색 · 톤 · 그림자가 화면과 똑같다. 캔버스에 하늘 시점을 그린 바로 그 순간(같은 작업 안)에
// 작은 캔버스로 옮겨 담고, 곧바로 원래 시점(restore)으로 다시 그려 한 프레임도 하늘 시점이 화면에 비치지 않게 한다.

import * as THREE from "three";

// 맵 크기(bounds — halfWidth · halfLength)에 맞춘 비스듬한 하늘 카메라 — 한쪽 진영 뒤 위에서 맵 전체를 내려다본다.
export function aerialCamera(bounds, aspect) {
  const w = bounds?.halfWidth ?? 60;
  const l = bounds?.halfLength ?? 120;
  const cam = new THREE.PerspectiveCamera(38, aspect, 1, 4000);
  // 맵의 긴 쪽(z)을 따라 보되 살짝 옆에서 — 정면으로 보면 담과 엄폐물이 겹쳐 납작해 보인다.
  const reach = Math.max(l, w * 1.6);
  cam.position.set(w * 1.05, reach * 1.05 + 20, l + reach * 0.5);
  cam.lookAt(0, 0, -l * 0.08);
  return cam;
}

// 찍어서 dataURL(JPEG)로 돌려준다. 실패하면 null(그림 없이 이름만 보인다).
export function captureMapPreview(renderer, scene, bounds, { width = 960, height = 540, restore = null } = {}) {
  const fog = scene.fog;
  try {
    const canvas = renderer.domElement;
    const aspect = canvas.width / canvas.height;
    const cam = aerialCamera(bounds, aspect);
    scene.fog = null; // 하늘에서 멀리 보니 안개를 걷어야 맵 끝까지 보인다
    renderer.render(scene, cam);
    const out = document.createElement("canvas");
    out.width = width;
    out.height = height;
    // 화면 비율이 무엇이든 가운데를 16:9(width:height)로 잘라 옮긴다.
    const target = width / height;
    const srcW = Math.min(canvas.width, canvas.height * target);
    const srcH = srcW / target;
    out.getContext("2d").drawImage(canvas, (canvas.width - srcW) / 2, (canvas.height - srcH) / 2, srcW, srcH, 0, 0, width, height);
    scene.fog = fog;
    restore?.();
    return out.toDataURL("image/jpeg", 0.86);
  } catch {
    scene.fog = fog;
    restore?.();
    return null;
  }
}
