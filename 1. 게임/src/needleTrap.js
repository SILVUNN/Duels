// 바늘(사용자 요청 — "바늘은 바닥, 벽, 오브젝트 위에 설치할수 있고, 설치한 시점으로 부터 2초뒤에 튀어나옴. 2초뒤에 사라졌다가 다시
// 나타남", 0. 설계/5. 아이템/총기류/3. 3번 슬롯 (유틸리티).md "바늘")의 모양과 오르내림 — 판정은 main.js의 updateNeedles가 한다.
//
// 모양: 네모난 강철 바늘판. 윗면에 바늘 구멍 4 × 4, 가장자리를 두른 노랑 · 검정 경고 띠, 모서리 볼트 넷. 구멍마다 바늘이 하나씩 있어
// 튀어나올 때 판 윗면에서 한꺼번에 솟고, 들어갈 때는 판 안으로 사라진다(사라진 동안에는 바늘이 안 보이고 판만 남는다 — 설계 결정,
// 어디에 깔렸는지는 보여야 피할 수 있다). 바닥 · 벽 · 물체 어디에 붙든 판의 윗면이 그 면의 바깥쪽을 본다.
//
// 바늘이 100개까지 깔리고(사람마다) 여럿이 함께 깔 수 있어서, 하나에 메시 둘(판 · 바늘 묶음)만 쓰고 지오메트리 · 재질은 모두 함께 쓴다.

import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

export const NEEDLE_PLATE = 2.2; // 판 한 변(월드 단위) — 캐릭터 반지름 1.6, 지뢰 지름 약 1.5
export const NEEDLE_PLATE_H = 0.16; // 판 두께
export const NEEDLE_LENGTH = 1.5; // 바늘이 판 윗면에서 솟는 길이 — 무릎 아래쯤(키 6.8)
const GRID = 4;

// ── 재질 · 지오메트리(한 번만 만든다) ──
let shared = null;

function plateTexture() {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const c = canvas.getContext("2d");
  // 바탕 — 어두운 강철에 결이 살짝.
  c.fillStyle = "#3a4048";
  c.fillRect(0, 0, size, size);
  for (let i = 0; i < 140; i++) {
    c.fillStyle = `rgba(255,255,255,${0.015 + Math.random() * 0.03})`;
    c.fillRect(Math.random() * size, Math.random() * size, 1 + Math.random() * 30, 1);
  }
  // 가장자리 경고 띠 — 노랑 · 검정 빗금.
  const band = 22;
  c.save();
  c.beginPath();
  c.rect(0, 0, size, size);
  c.rect(band, band, size - band * 2, size - band * 2);
  c.clip("evenodd");
  c.fillStyle = "#f2c230";
  c.fillRect(0, 0, size, size);
  c.fillStyle = "#16181b";
  for (let x = -size; x < size * 2; x += 28) {
    c.beginPath();
    c.moveTo(x, 0);
    c.lineTo(x + 14, 0);
    c.lineTo(x + 14 - size, size);
    c.lineTo(x - size, size);
    c.closePath();
    c.fill();
  }
  c.restore();
  // 띠 안쪽 테두리.
  c.strokeStyle = "#1b1e22";
  c.lineWidth = 4;
  c.strokeRect(band + 2, band + 2, size - band * 2 - 4, size - band * 2 - 4);
  // 바늘 구멍 4 × 4 — 어두운 구멍과 위쪽 가장자리의 밝은 테(빛을 받는 모서리).
  const inner = size - band * 2;
  for (let i = 0; i < GRID; i++) {
    for (let j = 0; j < GRID; j++) {
      const x = band + inner * ((i + 0.5) / GRID);
      const y = band + inner * ((j + 0.5) / GRID);
      c.fillStyle = "#0a0b0d";
      c.beginPath();
      c.arc(x, y, 9, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = "rgba(210,220,230,0.55)";
      c.lineWidth = 2;
      c.beginPath();
      c.arc(x, y, 10.5, Math.PI * 0.95, Math.PI * 1.85);
      c.stroke();
    }
  }
  // 모서리 볼트.
  for (const [x, y] of [[11, 11], [size - 11, 11], [11, size - 11], [size - 11, size - 11]]) {
    c.fillStyle = "#8d959e";
    c.beginPath();
    c.arc(x, y, 6, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = "#2a2e33";
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(x - 4, y);
    c.lineTo(x + 4, y);
    c.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

// 바늘 묶음 — 구멍마다 가느다란 원뿔 하나(밑이 판 윗면, 끝이 +Y). 길이 · 기울기를 조금씩 흩뜨려 손으로 박은 듯하게.
// 밑동은 어둡고 끝으로 갈수록 밝은 강철(정점 색).
function spikesGeometry() {
  const parts = [];
  const inner = NEEDLE_PLATE * (1 - (22 * 2) / 256); // 띠 안쪽 너비(텍스처와 같은 비율)
  const dark = new THREE.Color(0x6a737d);
  const bright = new THREE.Color(0xffffff);
  let seed = 7;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (let i = 0; i < GRID; i++) {
    for (let j = 0; j < GRID; j++) {
      const len = NEEDLE_LENGTH * (0.86 + rand() * 0.14);
      const geo = new THREE.ConeGeometry(0.075, len, 7, 1, false);
      geo.translate(0, len / 2, 0);
      // 정점 색 — 밑(0)에서 끝(len)으로.
      const pos = geo.getAttribute("position");
      const colors = new Float32Array(pos.count * 3);
      const col = new THREE.Color();
      for (let k = 0; k < pos.count; k++) {
        col.copy(dark).lerp(bright, Math.min(1, Math.max(0, pos.getY(k) / len)) ** 0.7);
        col.toArray(colors, k * 3);
      }
      geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
      geo.rotateX((rand() - 0.5) * 0.12);
      geo.rotateZ((rand() - 0.5) * 0.12);
      geo.translate(-inner / 2 + inner * ((i + 0.5) / GRID), 0, -inner / 2 + inner * ((j + 0.5) / GRID));
      // 밑동의 고리 — 구멍에서 나오는 굵은 슬리브.
      const collar = new THREE.CylinderGeometry(0.1, 0.12, 0.12, 8, 1, false);
      collar.translate(0, 0.06, 0);
      const ccol = new Float32Array(collar.getAttribute("position").count * 3);
      for (let k = 0; k < ccol.length; k += 3) dark.toArray(ccol, k);
      collar.setAttribute("color", new THREE.BufferAttribute(ccol, 3));
      collar.translate(-inner / 2 + inner * ((i + 0.5) / GRID), 0, -inner / 2 + inner * ((j + 0.5) / GRID));
      parts.push(geo.toNonIndexed(), collar.toNonIndexed());
    }
  }
  const merged = mergeGeometries(parts, false);
  merged.computeVertexNormals();
  return merged;
}

function sharedParts() {
  if (shared) return shared;
  const top = new THREE.MeshStandardMaterial({ map: plateTexture(), roughness: 0.5, metalness: 0.55 });
  const side = new THREE.MeshStandardMaterial({ color: 0x2a2f35, roughness: 0.55, metalness: 0.6 });
  const plateGeo = new THREE.BoxGeometry(NEEDLE_PLATE, NEEDLE_PLATE_H, NEEDLE_PLATE);
  plateGeo.translate(0, NEEDLE_PLATE_H / 2, 0);
  shared = {
    plateGeo,
    plateMats: [side, side, top, side, side, side], // BoxGeometry 면 차례: +x −x +y −y +z −z
    spikesGeo: spikesGeometry(),
    // 금속성을 너무 높이면 비출 주변이 없는 맵에서 바늘이 까맣게 보인다(헤드리스 렌더로 확인) — 밝은 강철로 읽히게 반만 준다.
    spikeMat: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.45, emissive: 0x1a1d21 }),
    ghostMat: new THREE.MeshBasicMaterial({ color: 0x7fe7ff, transparent: true, opacity: 0.28, depthWrite: false }),
    ghostLineMat: new THREE.LineBasicMaterial({ color: 0x7fe7ff, transparent: true, opacity: 0.9 }),
  };
  return shared;
}

// 바늘판 하나 — 원점이 판 밑면 가운데, 윗면이 +Y. scale은 1인칭 손에 들 때(작게) 쓴다.
//   setRise(r) — 바늘이 솟은 정도(0 = 들어가 안 보임, 1 = 다 솟음, 1을 조금 넘으면 튀어나오는 순간의 반동)
export function buildNeedleTrap(scale = 1) {
  const p = sharedParts();
  const group = new THREE.Group();
  const plate = new THREE.Mesh(p.plateGeo, p.plateMats);
  plate.castShadow = true;
  plate.receiveShadow = true;
  group.add(plate);
  const spikes = new THREE.Mesh(p.spikesGeo, p.spikeMat);
  spikes.position.y = NEEDLE_PLATE_H;
  spikes.castShadow = true;
  spikes.visible = false;
  group.add(spikes);
  group.scale.setScalar(scale);
  function setRise(r) {
    const v = Math.max(0, r);
    spikes.visible = v > 0.02;
    spikes.scale.set(1, Math.max(0.02, v), 1);
  }
  return { group, spikes, setRise };
}

// 설치할 자리 미리보기 — 같은 크기의 반투명 판과 밝은 테두리. 붙일 면을 바라보고 있을 때만 보인다(main.js).
export function buildNeedleGhost() {
  const p = sharedParts();
  const group = new THREE.Group();
  const fill = new THREE.Mesh(p.plateGeo, p.ghostMat);
  group.add(fill);
  const edges = new THREE.LineSegments(new THREE.EdgesGeometry(p.plateGeo), p.ghostLineMat);
  group.add(edges);
  group.renderOrder = 5;
  return group;
}

// 깔고 나서 지난 시간(age) → 지금 단계. 사용자 확정 — 깐 뒤 armTime(2초) 뒤에 처음 튀어나오고, upTime(2초) 동안 나와 있다가
// downTime(2초) 동안 사라지고, 다시 나온다(되풀이).
//   up: 지금 솟아 있나(판정은 이때만), cycle: 몇 번째로 솟았나(0부터, 솟기 전은 -1), t: 이번 주기 안에서 지난 시간
export function needlePhase(age, def) {
  if (age < def.armTime) return { up: false, cycle: -1, t: age };
  const period = Math.max(0.1, def.upTime + def.downTime);
  const a = age - def.armTime;
  const cycle = Math.floor(a / period);
  const t = a - cycle * period;
  return { up: t < def.upTime, cycle, t };
}

// 보이는 솟음 정도 — 튀어나올 때는 0.06초에 확 솟아 조금 넘쳤다가 자리를 잡고, 들어갈 때는 0.1초에 쑥 빠진다.
export function needleRise(age, def) {
  const { up, cycle, t } = needlePhase(age, def);
  if (cycle < 0) return 0;
  if (up) {
    if (t < 0.06) return (t / 0.06) * 1.12;
    if (t < 0.16) return 1.12 - ((t - 0.06) / 0.1) * 0.12;
    return 1;
  }
  const d = t - def.upTime;
  return d < 0.1 ? 1 - d / 0.1 : 0;
}
