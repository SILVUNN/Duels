// 무대 조명을 그린 반사 지도 — 장면에 주변 풍경이 없으면 금속이 빛을 받아도 회색 판으로 보인다. 어두운 방에 흰 조명판과
// 금빛 반사판을 띄워 두면, 물건을 돌릴 때 빛줄기가 면을 따라 흐른다. 고급스러워 보이는 건 대부분 이 반사다.
// 발리송·천사 RPG(viewmodel.js), 상점 미리보기(weaponPreview.js), 코인(coinModel.js)이 함께 쓴다.
import * as THREE from "three";

let texture = null;
export function studioEnv() {
  if (texture) return texture;
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 256;
  const c = canvas.getContext("2d");
  const room = c.createLinearGradient(0, 0, 0, 256);
  room.addColorStop(0, "#39414f");
  room.addColorStop(0.44, "#10131a");
  room.addColorStop(0.56, "#090a0e");
  room.addColorStop(1, "#2a2118");
  c.fillStyle = room;
  c.fillRect(0, 0, 512, 256);
  const panel = (x, y, w, h, color, blur) => {
    c.shadowColor = color;
    c.shadowBlur = blur;
    c.fillStyle = color;
    c.fillRect(x, y, w, h);
  };
  panel(36, 30, 140, 40, "#ffffff", 26);
  panel(236, 16, 200, 30, "#fff3da", 30);
  panel(340, 92, 30, 86, "#ffffff", 16);
  panel(96, 100, 20, 76, "#ffd8a0", 18);
  panel(196, 110, 8, 60, "#ffffff", 8);
  panel(0, 196, 512, 12, "#d0a860", 20);
  texture = new THREE.CanvasTexture(canvas);
  texture.mapping = THREE.EquirectangularReflectionMapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}
