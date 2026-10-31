// 벚꽃 신사 맵 — 사용자 요청 "맵도 1개 만들어줘", "둘다 엄청 고퀄하게"(0. 설계/6. 맵/4. 벚꽃 신사 맵.md).
//
// 해 질 녘, 벚꽃이 흩날리는 신사 경내. 판정(충돌 상자·사격 차폐·스폰)은 config.js의 SAKURA_MAP 표가
// 정하고 이 파일은 그 자리에 **보이지 않는 판정 상자**를 놓은 뒤, 그 위에 보이는 것을 짓는다 —
// 도리이 기둥은 원기둥이고 석등은 여러 층으로 쌓은 돌이라 판정 상자와 모양이 다르기 때문이다.
// 장식은 판정에 들어가지 않는다(나뭇가지·처마·꽃잎은 총알이 지나간다).
//
// 보이는 것:
//   - 경내: 참배길 돌판 · 갈퀴로 결을 낸 자갈 · 이끼 · 떨어진 꽃잎 수천 장 · 얕은 잉어 연못
//   - 한가운데 5층 목탑(처마가 휘어 오른 지붕 다섯 겹 + 상륜) · 양옆 본전 넷(툇마루·장지문·
//     금줄·붉은 제등·치기와 가쓰오기) · 스폰 앞 붉은 도리이 · 석등 · 대나무 울타리 · 정원 바위 ·
//     돌담 · 청동 향로(연기가 피어오른다) · 새전함
//   - 담: 다섯 줄 흰 선이 그어진 황토색 기와 담장(스지베이) + 담을 따라 늘어선 제등
//   - 바깥: 벚나무·소나무 숲, 겹겹이 옅어지는 산, 눈 덮인 후지산, 노을 구름
//   - 움직임: 흩날리는 꽃잎(셰이더) · 흔들리는 벚꽃 · 물결 · 헤엄치는 잉어 · 향 연기 · 등불의 일렁임
//
// 그리기 호출을 줄이려고 같은 재질은 한 메시로 합치고(SBatch), 꽃잎·등불 번짐은 점(Points) 하나로,
// 떨어진 꽃잎은 인스턴스 하나로 그린다. 실제 광원(PointLight)은 쓰지 않는다 — 광원이 늘면 모든 재질의
// 픽셀 비용이 같이 는다. 등불은 발광 재질 + 번짐으로 낸다.

import * as THREE from "three";
import { mergeGeometries, mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { MAP, SAKURA_MAP } from "./config.js";
import {
  skyDome, standard, glow, decal, worldUV, rng, tone, css, canvasTexture, speckle, blotches,
  radialGlowTexture, textTexture, floorPlane, blockGeometry,
} from "./mapArt.js";
import { teamSpawns, buildSpawnZone, buildBoundaryWalls, buildCeiling } from "./map.js";

// ── 합치기 ────────────────────────────────────────────────────────────────────────
// mapArt.js의 Batch와 같은 일을 하되, 인덱스가 있는 도형과 없는 도형(이십면체·직접 만든 도형)을
// 섞어 넣을 수 있게 모두 인덱스 없이 펴서 합친다. 꼭짓점 색을 쓰는 재질이면 색 속성을 채운다.
export class SBatch {
  constructor() {
    this.byMaterial = new Map();
  }
  add(material, geometry) {
    let g = geometry.index ? geometry.toNonIndexed() : geometry;
    if (g !== geometry) geometry.dispose();
    const n = g.attributes.position.count;
    if (!g.attributes.normal) g.computeVertexNormals();
    if (!g.attributes.uv) g.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(n * 2), 2));
    for (const k of Object.keys(g.attributes)) if (!["position", "normal", "uv", "color"].includes(k)) g.deleteAttribute(k);
    if (material.vertexColors) {
      if (!g.attributes.color) g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(n * 3).fill(1), 3));
    } else if (g.attributes.color) g.deleteAttribute("color");
    let list = this.byMaterial.get(material);
    if (!list) this.byMaterial.set(material, (list = []));
    list.push(g);
    return this;
  }
  box(material, w, h, d, x, y, z, uvScale = null) {
    return this.add(material, blockGeometry(w, h, d, x, y, z, uvScale));
  }
  flush(group, { castShadow = true, receiveShadow = true } = {}) {
    for (const [material, geos] of this.byMaterial) {
      const merged = mergeGeometries(geos, false);
      for (const g of geos) g.dispose();
      if (!merged) continue;
      const mesh = new THREE.Mesh(merged, material);
      mesh.castShadow = castShadow;
      mesh.receiveShadow = receiveShadow;
      mesh.matrixAutoUpdate = false;
      mesh.updateMatrix();
      group.add(mesh);
    }
    this.byMaterial.clear();
  }
}

// 지오메트리를 옮기고 돌린다(회전은 XYZ 순서, 그다음 위치).
const _m4 = new THREE.Matrix4();
const _q4 = new THREE.Quaternion();
const _e4 = new THREE.Euler();
const _v4 = new THREE.Vector3();
export function place(geo, { x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1, sx = s, sy = s, sz = s } = {}) {
  _e4.set(rx, ry, rz);
  geo.applyMatrix4(_m4.compose(_v4.set(x, y, z), _q4.setFromEuler(_e4), new THREE.Vector3(sx, sy, sz)));
  return geo;
}
// 로컬 좌표(앞이 −Z)로 지은 묶음을 월드 자리(x, z, ry)로 옮기는 변환 함수.
function frame(x, z, ry = 0, y = 0) {
  return (geo, o = {}) => {
    place(geo, o);
    return place(geo, { x, y, z, ry });
  };
}
export function cyl(rTop, rBot, h, seg = 12) {
  return new THREE.CylinderGeometry(rTop, rBot, h, seg);
}
export function boxG(w, h, d) {
  return new THREE.BoxGeometry(w, h, d);
}

// ── 텍스처(캔버스로 그린다) ────────────────────────────────────────────────────────
// 참배길 돌판 — 크기가 조금씩 다른 화강암 판을 엇갈려 깔고, 줄눈에 이끼가 낀다.
function slabTexture() {
  return canvasTexture("sakura:slab", 512, 512, (g, w, h, r) => {
    g.fillStyle = css(0x3a3833);
    g.fillRect(0, 0, w, h);
    const rows = 4;
    const rh = h / rows;
    for (let j = 0; j < rows; j++) {
      const offset = (j % 2) * 0.5;
      const cols = 2;
      for (let i = -1; i <= cols; i++) {
        const x0 = ((i + offset) / cols) * w + 3;
        const x1 = ((i + 1 + offset) / cols) * w - 3;
        const base = tone(0x9a958c, (r() - 0.5) * 0.16);
        g.fillStyle = css(base);
        g.fillRect(x0, j * rh + 3, x1 - x0, rh - 6);
        // 판 가장자리 살짝 어둡게(닳은 모서리).
        g.strokeStyle = css(tone(base, -0.25), 0.6);
        g.lineWidth = 3;
        g.strokeRect(x0 + 1.5, j * rh + 4.5, x1 - x0 - 3, rh - 9);
      }
    }
    blotches(g, w, h, r, 18, 0x5a5348, 0.12, 20, 80);
    speckle(g, w, h, r, 5200, 0x55514a, 0xd8d2c6, 0.35);
    // 줄눈 이끼.
    for (let i = 0; i < 160; i++) {
      g.fillStyle = css(r() < 0.5 ? 0x4c6a34 : 0x5f7d3c, 0.35 + r() * 0.3);
      const onRow = r() < 0.5;
      const x = onRow ? r() * w : Math.round(r() * 4) * (w / 4);
      const y = onRow ? Math.round(r() * rows) * rh : r() * h;
      g.beginPath();
      g.arc(x, y, 1.5 + r() * 3.5, 0, Math.PI * 2);
      g.fill();
    }
  });
}

// 갈퀴 자국이 난 흰 자갈(가레산스이) — 가로 고랑이 이어지게 그려 이음매 없이 반복된다.
function gravelTexture() {
  return canvasTexture("sakura:gravel", 512, 512, (g, w, h, r) => {
    g.fillStyle = css(0xb7aea0);
    g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 16) {
      const grd = g.createLinearGradient(0, y, 0, y + 16);
      grd.addColorStop(0, "rgba(255,250,240,0.18)");
      grd.addColorStop(0.45, "rgba(0,0,0,0)");
      grd.addColorStop(0.8, "rgba(60,50,40,0.22)");
      grd.addColorStop(1, "rgba(255,250,240,0.12)");
      g.fillStyle = grd;
      g.fillRect(0, y, w, 16);
    }
    speckle(g, w, h, r, 12000, 0x6e675d, 0xf4efe6, 0.5);
    blotches(g, w, h, r, 12, 0x8a7f70, 0.1, 30, 90);
  });
}

// 나무판 — 세로 판 + 나뭇결.
function woodTexture(key, base) {
  return canvasTexture(`sakura:wood:${key}`, 256, 256, (g, w, h, r) => {
    g.fillStyle = css(base);
    g.fillRect(0, 0, w, h);
    const planks = 4;
    for (let i = 0; i < planks; i++) {
      const x0 = (i / planks) * w;
      g.fillStyle = css(tone(base, (r() - 0.5) * 0.18));
      g.fillRect(x0, 0, w / planks, h);
      g.strokeStyle = css(tone(base, -0.3), 0.35);
      g.lineWidth = 1;
      for (let k = 0; k < 9; k++) {
        const gx = x0 + r() * (w / planks);
        g.beginPath();
        g.moveTo(gx, 0);
        for (let y = 0; y <= h; y += 16) g.lineTo(gx + Math.sin(y * 0.05 + k) * 2.5, y);
        g.stroke();
      }
      g.fillStyle = css(tone(base, -0.45), 0.9);
      g.fillRect(x0, 0, 2, h);
    }
    speckle(g, w, h, r, 900, tone(base, -0.4), tone(base, 0.3), 0.25);
  });
}

// 기와 — 둥근 기와 골이 세로로, 기와 줄이 가로로. 지붕 uv는 v가 처마에서 용마루로, u가 처마를 따라 간다.
function roofTileTexture() {
  return canvasTexture("sakura:kawara", 256, 256, (g, w, h, r) => {
    g.fillStyle = css(0x2e333a);
    g.fillRect(0, 0, w, h);
    const ch = 32;
    for (let x = 0; x < w; x += ch) {
      const grd = g.createLinearGradient(x, 0, x + ch, 0);
      grd.addColorStop(0, "rgba(0,0,0,0.45)");
      grd.addColorStop(0.35, "rgba(150,160,175,0.35)");
      grd.addColorStop(0.6, "rgba(90,98,110,0.2)");
      grd.addColorStop(1, "rgba(0,0,0,0.5)");
      g.fillStyle = grd;
      g.fillRect(x, 0, ch, h);
    }
    for (let y = 0; y < h; y += 42) {
      g.fillStyle = "rgba(0,0,0,0.5)";
      g.fillRect(0, y, w, 5);
      g.fillStyle = "rgba(170,180,190,0.18)";
      g.fillRect(0, y + 5, w, 2);
    }
    speckle(g, w, h, r, 1400, 0x15181c, 0x6b737e, 0.3);
    blotches(g, w, h, r, 6, 0x5d6b52, 0.08, 10, 40); // 이끼 낀 자리
  });
}

// 회벽(옅은 상아색) — 얼룩만.
function plasterTexture(key, base) {
  return canvasTexture(`sakura:plaster:${key}`, 256, 256, (g, w, h, r) => {
    g.fillStyle = css(base);
    g.fillRect(0, 0, w, h);
    blotches(g, w, h, r, 14, tone(base, -0.2), 0.12, 15, 60);
    speckle(g, w, h, r, 1500, tone(base, -0.3), tone(base, 0.2), 0.2);
    for (let i = 0; i < 10; i++) {
      g.fillStyle = css(tone(base, -0.25), 0.08 * r());
      g.fillRect(r() * w, 0, 1 + r() * 3, h * (0.3 + r() * 0.7)); // 빗물 자국
    }
  });
}

// 붉은 옻칠(주칠) — 거의 단색에 닳은 자국.
function lacquerTexture() {
  return canvasTexture("sakura:lacquer", 256, 256, (g, w, h, r) => {
    g.fillStyle = css(0xc23a20);
    g.fillRect(0, 0, w, h);
    blotches(g, w, h, r, 16, 0x8e2414, 0.18, 10, 50);
    blotches(g, w, h, r, 8, 0xe2603a, 0.12, 10, 40);
    speckle(g, w, h, r, 900, 0x5a170c, 0xf08a5a, 0.18);
  });
}

// 장지문(쇼지) — 창호지 + 나무 살. 발광 맵으로도 쓴다(살은 어둡게, 종이는 따뜻하게 빛난다).
function shojiTexture(emissive = false) {
  return canvasTexture(`sakura:shoji:${emissive}`, 256, 256, (g, w, h, r) => {
    g.fillStyle = emissive ? "#ffd9a0" : css(0xf1e4c8);
    g.fillRect(0, 0, w, h);
    if (!emissive) blotches(g, w, h, r, 8, 0xd8c49c, 0.15, 10, 40);
    g.fillStyle = emissive ? "#1a0e06" : css(0x5a3a22);
    for (let x = 0; x <= w; x += w / 4) g.fillRect(x - 3, 0, 6, h);
    for (let y = 0; y <= h; y += h / 6) g.fillRect(0, y - 3, w, 6);
  });
}

// 나무껍질 — 세로로 갈라진 결 + 벚나무 특유의 가로 껍질눈.
function barkTexture() {
  return canvasTexture("sakura:bark", 256, 256, (g, w, h, r) => {
    g.fillStyle = css(0x3d2c25);
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 60; i++) {
      g.strokeStyle = css(r() < 0.5 ? 0x22160f : 0x5a4436, 0.5);
      g.lineWidth = 1 + r() * 2;
      const x = r() * w;
      g.beginPath();
      g.moveTo(x, 0);
      for (let y = 0; y <= h; y += 12) g.lineTo(x + (r() - 0.5) * 6, y);
      g.stroke();
    }
    for (let i = 0; i < 40; i++) {
      g.fillStyle = css(0x7a665a, 0.5);
      g.fillRect(r() * w, r() * h, 6 + r() * 14, 2);
    }
  });
}

// 돌을 쌓은 축대(이시가키) — 크기 다른 돌 덩어리를 그린다.
function stoneWallTexture() {
  return canvasTexture("sakura:ishigaki", 512, 512, (g, w, h, r) => {
    g.fillStyle = css(0x2a2925);
    g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 64) {
      let x = (y / 64) % 2 ? -40 : 0;
      while (x < w) {
        const sw = 70 + r() * 70;
        const base = tone(0x7b766c, (r() - 0.5) * 0.3);
        const grd = g.createLinearGradient(0, y, 0, y + 60);
        grd.addColorStop(0, css(tone(base, 0.18)));
        grd.addColorStop(1, css(tone(base, -0.22)));
        g.fillStyle = grd;
        g.beginPath();
        g.moveTo(x + 4 + r() * 6, y + 3);
        g.lineTo(x + sw - 4 - r() * 6, y + 2 + r() * 4);
        g.lineTo(x + sw - 2, y + 58 - r() * 6);
        g.lineTo(x + 3, y + 60);
        g.closePath();
        g.fill();
        x += sw;
      }
    }
    speckle(g, w, h, r, 4000, 0x2c2a26, 0xc2bdb0, 0.3);
    blotches(g, w, h, r, 10, 0x4f6b3a, 0.14, 20, 60);
  });
}

// 황토색 담장 회벽(스지베이) — 다섯 줄 흰 선은 지오메트리로 따로 낸다.
function ochreTexture() {
  return plasterTexture("ochre", 0xd3a24c);
}

// 이끼 얼룩 — 바닥 데칼.
function mossTexture() {
  return canvasTexture("sakura:moss", 256, 256, (g, w, h, r) => {
    g.clearRect(0, 0, w, h);
    for (let i = 0; i < 60; i++) {
      const x = w / 2 + (r() - 0.5) * w * 0.7;
      const y = h / 2 + (r() - 0.5) * h * 0.7;
      const rad = 10 + r() * 40;
      const grd = g.createRadialGradient(x, y, 0, x, y, rad);
      const c = r() < 0.5 ? 0x4e6b31 : 0x6b8a3c;
      grd.addColorStop(0, css(c, 0.5));
      grd.addColorStop(1, css(c, 0));
      g.fillStyle = grd;
      g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
  });
}

// 갈퀴로 바위 둘레에 그린 동심원 고랑 — 바닥 데칼.
function rippleTexture() {
  return canvasTexture("sakura:ripple", 512, 512, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    for (let k = 0; k < 9; k++) {
      const rad = 120 + k * 15;
      g.strokeStyle = `rgba(80,70,60,${0.35 * (1 - k / 10)})`;
      g.lineWidth = 3;
      g.beginPath();
      g.arc(w / 2, h / 2, rad, 0, Math.PI * 2);
      g.stroke();
      g.strokeStyle = `rgba(255,250,240,${0.25 * (1 - k / 10)})`;
      g.lineWidth = 2;
      g.beginPath();
      g.arc(w / 2, h / 2, rad + 3, 0, Math.PI * 2);
      g.stroke();
    }
  });
}

// 부드러운 구름 — 둥근 덩어리 여럿.
function cloudTexture() {
  return canvasTexture("sakura:cloud", 512, 256, (g, w, h, r) => {
    g.clearRect(0, 0, w, h);
    for (let i = 0; i < 26; i++) {
      const x = w * (0.15 + r() * 0.7);
      const y = h * (0.45 + (r() - 0.5) * 0.35);
      const rad = 30 + r() * 70;
      const grd = g.createRadialGradient(x, y, 0, x, y, rad);
      grd.addColorStop(0, "rgba(255,255,255,0.55)");
      grd.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = grd;
      g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
  });
}

// ── 도형 ─────────────────────────────────────────────────────────────────────────
// 휘어 오른 처마 지붕(일본 사찰 지붕) — 직사각형 위의 우진각 지붕을 "처마에서 용마루로 갈수록 가팔라지는"
// 오목한 곡면으로 만들고, 네 귀퉁이를 들어 올린다. 처마 높이가 y = 0이다.
// 돌려주는 것: { top: 기와 면, under: 처마 밑 + 처마 두께(나무) }.
//   높이 = rise × t^1.6 (t = 가장 가까운 처마까지 거리 / 짧은 쪽 반폭) — t^1.6이라 처마 쪽이 거의
//   평평하고 용마루 쪽이 가파르다(일본 지붕의 휜 선). 귀퉁이는 lift × (|u|·|v|)^4만큼 들린다.
function curvedRoof({ w, d, rise, overhang, lift, seg = 26, segX = seg, segZ = seg, thick = 0.45 }) {
  const hw = w / 2 + overhang;
  const hd = d / 2 + overhang;
  const short = Math.min(hw, hd);
  const NX = segX, NZ = segZ;
  const n1 = NX + 1;
  const top = [];
  const uvs = [];
  const heightAt = (x, z) => {
    const t = Math.min(hw - Math.abs(x), hd - Math.abs(z)) / short;
    const au = Math.abs(x) / hw, av = Math.abs(z) / hd;
    return rise * Math.pow(Math.max(0, t), 1.6) + lift * Math.pow(au * av, 4);
  };
  for (let j = 0; j <= NZ; j++) {
    for (let i = 0; i <= NX; i++) {
      const x = (i / NX - 0.5) * 2 * hw;
      const z = (j / NZ - 0.5) * 2 * hd;
      top.push(x, heightAt(x, z), z);
      // uv — v는 처마에서 잰 거리(기와 줄이 처마와 나란해진다), u는 처마를 따라가는 좌표.
      const toX = hw - Math.abs(x), toZ = hd - Math.abs(z);
      uvs.push(toX < toZ ? z / 2.2 : x / 2.2, Math.min(toX, toZ) / 2.2);
    }
  }
  const idx = [];
  const uIdx = [];
  for (let j = 0; j < NZ; j++) {
    for (let i = 0; i < NX; i++) {
      const a = j * n1 + i, b = a + 1, c = a + n1, e = c + 1;
      idx.push(a, c, b, b, c, e);
      uIdx.push(a, b, c, b, e, c);
    }
  }
  const topGeo = new THREE.BufferGeometry();
  topGeo.setAttribute("position", new THREE.Float32BufferAttribute(top, 3));
  topGeo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  topGeo.setIndex(idx);
  topGeo.computeVertexNormals();

  // 처마 밑(지붕을 따라 thick만큼 아래) + 둘레의 두께 띠.
  const under = [];
  for (let k = 0; k < top.length; k += 3) under.push(top[k], top[k + 1] - thick, top[k + 2]);
  const ring = [];
  for (let i = 0; i <= NX; i++) ring.push(i);
  for (let j = 1; j <= NZ; j++) ring.push(j * n1 + NX);
  for (let i = NX - 1; i >= 0; i--) ring.push(NZ * n1 + i);
  for (let j = NZ - 1; j >= 0; j--) ring.push(j * n1);
  const base = under.length / 3;
  for (const v of ring) under.push(top[v * 3], top[v * 3 + 1], top[v * 3 + 2]);
  const base2 = under.length / 3;
  for (const v of ring) under.push(top[v * 3], top[v * 3 + 1] - thick, top[v * 3 + 2]);
  for (let k = 0; k < ring.length - 1; k++) {
    uIdx.push(base + k, base2 + k, base + k + 1, base + k + 1, base2 + k, base2 + k + 1);
  }
  const underGeo = new THREE.BufferGeometry();
  underGeo.setAttribute("position", new THREE.Float32BufferAttribute(under, 3));
  underGeo.setIndex(uIdx);
  underGeo.computeVertexNormals();
  return { top: topGeo, under: underGeo, heightAt, hw, hd };
}

// 굵기가 줄어드는 관(나무줄기·가지) — 곡선을 따라 고리를 쌓는다. TubeGeometry는 굵기가 일정해서
// 직접 만든다.
function taperedTube(points, r0, r1, radial = 8, tubular = 10) {
  const curve = new THREE.CatmullRomCurve3(points);
  const frames = curve.computeFrenetFrames(tubular, false);
  const pos = [];
  const uv = [];
  const idx = [];
  for (let i = 0; i <= tubular; i++) {
    const t = i / tubular;
    const p = curve.getPointAt(t);
    const N = frames.normals[i], Bn = frames.binormals[i];
    const r = r0 + (r1 - r0) * t;
    for (let k = 0; k <= radial; k++) {
      const a = (k / radial) * Math.PI * 2;
      const cx = Math.cos(a), sx = Math.sin(a);
      pos.push(p.x + r * (cx * N.x + sx * Bn.x), p.y + r * (cx * N.y + sx * Bn.y), p.z + r * (cx * N.z + sx * Bn.z));
      uv.push(k / radial, t * curve.getLength() / 2);
    }
  }
  for (let i = 0; i < tubular; i++) {
    for (let k = 0; k < radial; k++) {
      const a = i * (radial + 1) + k, b = a + radial + 1;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

// 울퉁불퉁한 덩어리 — 이십면체를 잡음으로 부풀린다(벚꽃 송이·바위). color(nx,ny,nz,h)로 꼭짓점 색.
export function lumpyBlob(radius, detail, seed, amp, color) {
  // 이십면체는 꼭짓점을 면마다 따로 들고 있어서, 그대로 법선을 내면 면이 각져 보인다(첫 렌더에서 꽃송이가
  // 다면체 보석처럼 보였다). 같은 자리 꼭짓점을 하나로 합친 뒤 부풀려야 매끈하게 비친다.
  const ico = new THREE.IcosahedronGeometry(radius, detail);
  ico.deleteAttribute("uv");
  ico.deleteAttribute("normal");
  const geo = mergeVertices(ico, 1e-4);
  ico.dispose();
  const p = geo.attributes.position;
  const r = rng(seed);
  const o = [r() * 100, r() * 100, r() * 100];
  const col = color ? new Float32Array(p.count * 3) : null;
  // 같은 자리 꼭짓점이 같은 값을 얻도록(이음매가 벌어지지 않게) 좌표로만 잡음을 낸다.
  const noise = (x, y, z) =>
    Math.sin(x * 1.7 + o[0]) * Math.sin(y * 1.9 + o[1]) * Math.sin(z * 1.5 + o[2]) * 0.6 +
    Math.sin(x * 4.1 + o[1]) * Math.sin(y * 3.7 + o[2]) * Math.sin(z * 4.3 + o[0]) * 0.4;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const l = Math.hypot(x, y, z) || 1;
    const nx = x / l, ny = y / l, nz = z / l;
    const k = 1 + amp * noise(nx * 2, ny * 2, nz * 2);
    p.setXYZ(i, x * k, y * k, z * k);
    if (col) {
      const c = color(nx, ny, nz, k);
      col[i * 3] = c[0]; col[i * 3 + 1] = c[1]; col[i * 3 + 2] = c[2];
    }
  }
  if (col) geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
  geo.computeVertexNormals();
  return geo;
}

// 선형 색 배열(꼭짓점 색용).
function linC(hex) {
  const c = new THREE.Color(hex);
  return [c.r, c.g, c.b];
}

// ── 구조물 ─────────────────────────────────────────────────────────────────────────
// 도리이 — 두 기둥, 위 갓돌(가사기, 양끝이 휘어 오른다), 아래 꿰미(누키), 가운데 현판.
function buildTorii(b, M, { x, z, span, height }) {
  const T = frame(x, z);
  for (const s of [-1, 1]) {
    b.add(M.lacquer, T(cyl(0.82, 0.95, height - 1.2, 18), { x: s * span / 2, y: height / 2 - 0.4 }));
    b.add(M.black, T(cyl(1.15, 1.2, 1.3, 18), { x: s * span / 2, y: 0.65 })); // 밑동(가메바라)
    b.add(M.black, T(cyl(1.0, 1.0, 0.25, 18), { x: s * span / 2, y: 1.42 }));
  }
  const L = span + 9;
  const bent = (w, h, dd, lift) => {
    const g = new THREE.BoxGeometry(w, h, dd, 30, 1, 1);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i) / (w / 2);
      p.setY(i, p.getY(i) + lift * Math.pow(Math.abs(u), 2.4) + 0.25 * u * u);
    }
    g.computeVertexNormals();
    return g;
  };
  b.add(M.lacquer, T(bent(L, 1.0, 1.9, 1.1), { y: height - 0.6 })); // 가사기 아래 층(주칠)
  b.add(M.black, T(bent(L + 0.4, 0.55, 2.2, 1.2), { y: height + 0.18 })); // 가사기 위 층(검정)
  b.add(M.lacquer, T(boxG(span + 3.2, 0.95, 0.95), { y: height - 4.4 })); // 누키
  b.add(M.lacquer, T(boxG(0.9, 3.0, 0.9), { y: height - 2.4 })); // 가운데 받침(가쿠즈카)
  b.add(M.black, T(boxG(3.2, 4.0, 0.35), { y: height - 2.4, z: -0.6 })); // 현판 틀
  const plaque = new THREE.PlaneGeometry(2.6, 3.4);
  b.add(M.plaqueText, T(plaque, { y: height - 2.4, z: -0.79, ry: Math.PI }));
  b.add(M.plaqueText, T(new THREE.PlaneGeometry(2.6, 3.4), { y: height - 2.4, z: -0.41 }));
}

// 석등(도로) — 밑돌·기둥·받침·불집(창이 빛난다)·삿갓 지붕·보주.
function buildLantern(b, M, glowPts, { x, z }) {
  const T = frame(x, z);
  b.add(M.stone, T(cyl(1.25, 1.35, 0.55, 6), { y: 0.28 }));
  b.add(M.stone, T(cyl(0.95, 1.1, 0.35, 6), { y: 0.72 }));
  b.add(M.stone, T(cyl(0.45, 0.55, 2.0, 10), { y: 1.9 }));
  b.add(M.stone, T(cyl(1.05, 0.75, 0.45, 6), { y: 3.1 }));
  b.add(M.stone, T(cyl(0.78, 0.78, 1.1, 6), { y: 3.85 })); // 불집
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2 + Math.PI / 6;
    b.add(M.paperGlow, T(new THREE.PlaneGeometry(0.62, 0.62), { x: Math.sin(a) * 0.72, y: 3.85, z: Math.cos(a) * 0.72, ry: a }));
  }
  b.add(M.stone, T(cyl(0.25, 1.55, 0.85, 6), { y: 4.82 })); // 삿갓
  b.add(M.stone, T(cyl(1.58, 1.58, 0.12, 6), { y: 4.42 }));
  b.add(M.stone, T(new THREE.SphereGeometry(0.32, 10, 8), { y: 5.45 }));
  glowPts.push([x, 3.85, z, 4.2, 1]);
}

// 대나무 울타리(다케가키) — 세로 대나무를 촘촘히 세우고 검은 끈으로 세 번 묶은 뒤 위를 쪼갠 대로 덮는다.
function buildFence(b, M, { x, z, w, h, d }) {
  const along = w >= d ? "x" : "z";
  const len = Math.max(w, d);
  const T = frame(x, z, along === "x" ? 0 : Math.PI / 2);
  const r = rng(Math.round(x * 31 + z * 17));
  for (let u = -len / 2 + 0.2; u <= len / 2 - 0.2; u += 0.34) {
    const ph = h - 0.25 + (r() - 0.5) * 0.12;
    b.add(r() < 0.5 ? M.bamboo : M.bambooDark, T(cyl(0.15, 0.16, ph, 6), { x: u, y: ph / 2 }));
    for (let k = 1; k < 4; k++) b.add(M.bambooDark, T(cyl(0.175, 0.175, 0.06, 6), { x: u, y: (ph * k) / 4 + (r() - 0.5) * 0.2 }));
  }
  for (const y of [0.6, h * 0.48, h - 0.55]) {
    for (const s of [-1, 1]) b.add(M.bambooDark, T(cyl(0.09, 0.09, len, 6), { y, z: s * 0.2, rz: Math.PI / 2 }));
    for (let u = -len / 2 + 0.7; u < len / 2; u += 1.4) b.add(M.rope, T(boxG(0.12, 0.16, 0.5), { x: u, y }));
  }
  b.add(M.bamboo, T(cyl(0.24, 0.24, len + 0.3, 8), { y: h - 0.05, rz: Math.PI / 2, sz: 0.6 }));
  for (const s of [-1, 1]) b.add(M.darkWood, T(cyl(0.3, 0.32, h + 0.2, 10), { x: s * (len / 2), y: (h + 0.2) / 2 }));
}

// 본전 — 툇마루(올라선다) 위에 기둥·회벽·장지문·처마 지붕. 앞(긴 면)이 참배길을 본다.
// 로컬 좌표: 앞 = −Z, 너비 = x(앞면 길이), 깊이 = z.
function buildHall(b, M, glowPts, { x, z, front, deck, body }) {
  const ry = front === "-x" ? Math.PI / 2 : -Math.PI / 2;
  const T = frame(x, z, ry);
  const W = body.long, D = body.short; // 앞면 길이 · 깊이
  const deckH = deck.h;
  // 돌 기단 + 나무 툇마루 + 앞 계단(보이는 것만 — 툇마루가 걸어 오를 높이라 판정은 필요 없다).
  b.add(M.stone, T(boxG(deck.long + 0.6, 0.5, deck.short + 0.6), { y: 0.25 }));
  b.add(M.deck, T(boxG(deck.long, deckH - 0.5, deck.short), { y: 0.5 + (deckH - 0.5) / 2 }));
  for (let k = 0; k < 2; k++) b.add(M.deck, T(boxG(7, 0.36, 0.9), { y: 0.18 + k * 0.36, z: -deck.short / 2 - 1.3 + k * 0.85 }));
  // 툇마루 난간.
  const rail = (x0, z0, x1, z1) => {
    const len = Math.hypot(x1 - x0, z1 - z0);
    const a = Math.atan2(x1 - x0, z1 - z0);
    b.add(M.lacquer, T(boxG(0.25, 0.25, len), { x: (x0 + x1) / 2, y: deckH + 1.1, z: (z0 + z1) / 2, ry: a }));
    for (let t = 0; t <= len; t += 2.4) {
      b.add(M.lacquer, T(boxG(0.28, 1.1, 0.28), { x: x0 + ((x1 - x0) * t) / len, y: deckH + 0.55, z: z0 + ((z1 - z0) * t) / len }));
    }
  };
  const ex = deck.long / 2 - 0.4, ez = deck.short / 2 - 0.4;
  rail(-ex, ez, ex, ez);
  rail(-ex, -ez, -ex, ez);
  rail(ex, -ez, ex, ez);
  rail(-ex, -ez, -4.5, -ez);
  rail(4.5, -ez, ex, -ez);
  // 기둥 — 앞뒤 다섯 칸, 옆 네 칸.
  const top = 9.2;
  const postH = top - deckH;
  for (let i = 0; i <= 5; i++) {
    const px = -W / 2 + (W * i) / 5;
    for (const s of [-1, 1]) b.add(M.lacquer, T(cyl(0.42, 0.46, postH, 12), { x: px, y: deckH + postH / 2, z: s * D / 2 }));
  }
  for (let j = 1; j < 4; j++) {
    const pz = -D / 2 + (D * j) / 4;
    for (const s of [-1, 1]) b.add(M.lacquer, T(cyl(0.42, 0.46, postH, 12), { x: s * W / 2, y: deckH + postH / 2, z: pz }));
  }
  // 벽 — 아래 회벽 띠, 가운데 장지문(빛난다), 위 나무 상인방 + 회벽.
  const wallIn = 0.18;
  const lowH = 1.4;
  const shojiH = 4.6;
  const faces = [
    { len: W, at: (u, y) => ({ x: u, y, z: -D / 2 + wallIn, ry: Math.PI }), n: 5 },
    { len: W, at: (u, y) => ({ x: u, y, z: D / 2 - wallIn }), n: 5 },
    { len: D, at: (u, y) => ({ x: -W / 2 + wallIn, y, z: u, ry: -Math.PI / 2 }), n: 4 },
    { len: D, at: (u, y) => ({ x: W / 2 - wallIn, y, z: u, ry: Math.PI / 2 }), n: 4 },
  ];
  for (const f of faces) {
    const bay = f.len / f.n;
    for (let i = 0; i < f.n; i++) {
      const u = -f.len / 2 + bay * (i + 0.5);
      b.add(M.plaster, T(new THREE.PlaneGeometry(bay - 0.9, lowH), f.at(u, deckH + lowH / 2)));
      b.add(M.shoji, T(new THREE.PlaneGeometry(bay - 0.9, shojiH), f.at(u, deckH + lowH + shojiH / 2)));
      b.add(M.plaster, T(new THREE.PlaneGeometry(bay - 0.9, top - deckH - lowH - shojiH - 0.9), f.at(u, (deckH + lowH + shojiH + top - 0.9) / 2)));
    }
  }
  // 몸채 속을 채우는 어두운 상자(문틈 사이로 하늘이 비치지 않게).
  b.add(M.darkWood, T(boxG(W - 0.6, top - deckH, D - 0.6), { y: (top + deckH) / 2 }));
  for (const y of [deckH + lowH, deckH + lowH + shojiH, top - 0.45]) {
    b.add(M.darkWood, T(boxG(W + 0.3, 0.32, 0.3), { y, z: -D / 2 }));
    b.add(M.darkWood, T(boxG(W + 0.3, 0.32, 0.3), { y, z: D / 2 }));
    b.add(M.darkWood, T(boxG(0.3, 0.32, D + 0.3), { x: -W / 2, y }));
    b.add(M.darkWood, T(boxG(0.3, 0.32, D + 0.3), { x: W / 2, y }));
  }
  // 공포(처마 받침 나무) — 기둥 머리에 두 겹 상자.
  for (let i = 0; i <= 5; i++) {
    const px = -W / 2 + (W * i) / 5;
    for (const s of [-1, 1]) {
      b.add(M.lacquer, T(boxG(1.0, 0.4, 1.4), { x: px, y: top + 0.1, z: s * (D / 2 + 0.3) }));
      b.add(M.darkWood, T(boxG(1.4, 0.35, 0.8), { x: px, y: top + 0.45, z: s * (D / 2 + 0.6) }));
    }
  }
  // 지붕 — 휜 처마 + 용마루 + 치기(엇갈린 판) + 가쓰오기(용마루 위 통나무).
  const roof = curvedRoof({ w: W, d: D, rise: 6.4, overhang: 3.4, lift: 1.4 });
  const roofY = top + 0.65;
  b.add(M.roof, T(roof.top, { y: roofY }));
  b.add(M.darkWood, T(roof.under, { y: roofY }));
  const ridgeY = roofY + roof.heightAt(0, 0);
  const ridgeLen = Math.max(0.5, W - D) + 1.2;
  b.add(M.roofDark, T(boxG(ridgeLen + 0.6, 0.7, 1.1), { y: ridgeY + 0.1 }));
  for (const s of [-1, 1]) {
    for (const tilt of [-1, 1]) {
      b.add(M.darkWood, T(boxG(0.25, 3.0, 0.8), { x: s * (ridgeLen / 2 + 0.2), y: ridgeY + 1.1, rz: tilt * 0.55 }));
    }
    b.add(M.gold, T(cyl(0.22, 0.22, 0.2, 10), { x: s * (ridgeLen / 2 + 0.25), y: ridgeY + 0.35, rz: Math.PI / 2 }));
  }
  for (let k = 0; k < 5; k++) {
    const kx = -ridgeLen / 2 + 0.8 + ((ridgeLen - 1.6) * k) / 4;
    b.add(M.darkWood, T(cyl(0.3, 0.3, 1.6, 10), { x: kx, y: ridgeY + 0.65, rx: Math.PI / 2 }));
    for (const s of [-1, 1]) b.add(M.gold, T(cyl(0.32, 0.32, 0.12, 10), { x: kx, y: ridgeY + 0.65, z: s * 0.8, rx: Math.PI / 2 }));
  }
  // 금줄(시메나와) — 앞 처마 밑을 늘어진 줄로 가로지르고, 흰 종이(시데)를 지그재그로 단다.
  const ropeY = top - 0.9;
  const pts = [];
  for (let k = 0; k <= 8; k++) {
    const u = -W * 0.32 + ((W * 0.64) * k) / 8;
    pts.push(new THREE.Vector3(u, ropeY - Math.sin((k / 8) * Math.PI) * 0.9, -D / 2 - 0.5));
  }
  b.add(M.straw, T(taperedTube(pts, 0.38, 0.38, 10, 24)));
  for (let k = 1; k < 8; k += 2) {
    const p = pts[k];
    for (let q = 0; q < 3; q++) {
      b.add(M.paper, T(new THREE.PlaneGeometry(0.34, 0.42), { x: p.x + (q % 2 ? 0.12 : -0.12), y: p.y - 0.55 - q * 0.38, z: p.z - 0.05 }));
    }
  }
  // 방울(스즈) + 줄.
  b.add(M.gold, T(new THREE.SphereGeometry(0.55, 14, 10), { y: ropeY - 1.4, z: -D / 2 - 0.6 }));
  b.add(M.redRope, T(cyl(0.09, 0.09, 4.2, 6), { y: ropeY - 3.6, z: -D / 2 - 0.6 }));
  // 붉은 제등 둘 — 앞 처마 양 끝.
  for (const s of [-1, 1]) {
    const lp = { x: s * (W / 2 - 2), y: top - 1.7, z: -D / 2 - 1.2 };
    b.add(M.lanternRed, T(new THREE.SphereGeometry(0.9, 16, 12), { ...lp, sy: 1.25 }));
    b.add(M.black, T(cyl(0.55, 0.55, 0.25, 12), { ...lp, y: lp.y + 1.15 }));
    b.add(M.black, T(cyl(0.55, 0.55, 0.25, 12), { ...lp, y: lp.y - 1.15 }));
    const wp = new THREE.Vector3(lp.x, lp.y, lp.z).applyAxisAngle(new THREE.Vector3(0, 1, 0), ry).add(new THREE.Vector3(x, 0, z));
    glowPts.push([wp.x, wp.y, wp.z, 5.5, 0]);
  }
}

// 5층 목탑 — 기단 위에 다섯 층의 몸채(주칠 기둥·흰 벽·빛나는 창)와 휜 지붕, 맨 위에 상륜(구륜·보주).
function buildPagoda(b, M, glowPts, chimes) {
  // 기단 — 판정 상자(26 × 1.2 × 26) 그대로 + 네 방향 계단.
  b.add(M.stone, place(boxG(26, 1.2, 26), { y: 0.6 }));
  b.add(M.stoneDark, place(boxG(26.4, 0.25, 26.4), { y: 1.1 }));
  for (const [sx, sz, ry] of [[0, -1, 0], [0, 1, 0], [-1, 0, Math.PI / 2], [1, 0, Math.PI / 2]]) {
    for (let k = 0; k < 2; k++) {
      b.add(M.stone, place(boxG(8, 0.4, 1.0), { x: sx * (13.5 - k * 0.0 + 0.5), y: 0.2 + k * 0.4, z: sz * (13.5 + 0.5), ry }));
    }
  }
  let y = 1.2;
  const tiers = 5;
  for (let i = 0; i < tiers; i++) {
    const bw = 12.6 - i * 1.45;
    const bh = i === 0 ? 6.0 : 4.2;
    // 몸채 — 어두운 속 + 네 면의 흰 벽 칸·창 + 주칠 기둥·인방.
    b.add(M.darkWood, place(boxG(bw - 0.4, bh, bw - 0.4), { y: y + bh / 2 }));
    for (let f = 0; f < 4; f++) {
      const ry = (f * Math.PI) / 2;
      const nx = Math.sin(ry), nz = Math.cos(ry);
      for (let c = 0; c < 3; c++) {
        const u = (c - 1) * (bw / 3);
        const ox = nx * (bw / 2 - 0.15) + Math.cos(ry) * u;
        const oz = nz * (bw / 2 - 0.15) - Math.sin(ry) * u;
        const isDoor = c === 1;
        b.add(isDoor ? M.doorWood : M.plaster, place(new THREE.PlaneGeometry(bw / 3 - 0.7, bh - 1.1), { x: ox, y: y + bh / 2 - 0.1, z: oz, ry }));
        if (!isDoor) b.add(M.lattice, place(new THREE.PlaneGeometry(bw / 3 - 1.6, (bh - 1.1) * 0.45), { x: ox + nx * 0.02, y: y + bh * 0.58, z: oz + nz * 0.02, ry }));
        if (isDoor) {
          for (let k = 0; k < 6; k++) {
            const sy = y + 1 + (k % 3) * ((bh - 2.2) / 2);
            const sxo = (k < 3 ? -1 : 1) * (bw / 3 - 0.7) * 0.25;
            b.add(M.gold, place(new THREE.SphereGeometry(0.09, 6, 4), {
              x: ox + nx * 0.06 + Math.cos(ry) * sxo, y: sy, z: oz + nz * 0.06 - Math.sin(ry) * sxo,
            }));
          }
        }
      }
    }
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) b.add(M.lacquer, place(cyl(0.34, 0.36, bh, 10), { x: sx * (bw / 2 - 0.1), y: y + bh / 2, z: sz * (bw / 2 - 0.1) }));
      for (const c of [-1 / 6, 1 / 6]) {
        b.add(M.lacquer, place(cyl(0.3, 0.32, bh, 10), { x: sx * (bw / 2 - 0.1), y: y + bh / 2, z: c * bw }));
        b.add(M.lacquer, place(cyl(0.3, 0.32, bh, 10), { x: c * bw, y: y + bh / 2, z: sx * (bw / 2 - 0.1) }));
      }
    }
    for (const yy of [y + 0.25, y + bh - 0.35]) {
      b.add(M.lacquer, place(boxG(bw + 0.2, 0.3, 0.3), { y: yy, z: bw / 2 }));
      b.add(M.lacquer, place(boxG(bw + 0.2, 0.3, 0.3), { y: yy, z: -bw / 2 }));
      b.add(M.lacquer, place(boxG(0.3, 0.3, bw + 0.2), { x: bw / 2, y: yy }));
      b.add(M.lacquer, place(boxG(0.3, 0.3, bw + 0.2), { x: -bw / 2, y: yy }));
    }
    // 처마 받침(공포) 줄 — 처마 밑을 촘촘한 나무 덩어리로 채운다.
    for (let f = 0; f < 4; f++) {
      const ry = (f * Math.PI) / 2;
      for (let k = 0; k <= 6; k++) {
        const u = -bw / 2 + (bw * k) / 6;
        const o = { x: Math.sin(ry) * (bw / 2 + 0.35) + Math.cos(ry) * u, z: Math.cos(ry) * (bw / 2 + 0.35) - Math.sin(ry) * u };
        b.add(M.lacquer, place(boxG(0.55, 0.45, 0.9), { ...o, y: y + bh + 0.05, ry }));
        b.add(M.darkWood, place(boxG(0.75, 0.3, 1.3), { x: o.x * 1.04, y: y + bh + 0.42, z: o.z * 1.04, ry }));
      }
    }
    // 첫 층 둘레의 난간.
    if (i === 0) {
      const r0 = bw / 2 + 1.4;
      for (let f = 0; f < 4; f++) {
        const ry = (f * Math.PI) / 2;
        const nx = Math.sin(ry), nz = Math.cos(ry);
        b.add(M.lacquer, place(boxG(bw + 2.8, 0.22, 0.22), { x: nx * r0, y: y + 1.0, z: nz * r0, ry }));
        for (let k = -3; k <= 3; k++) b.add(M.lacquer, place(boxG(0.22, 1.0, 0.22), { x: nx * r0 + Math.cos(ry) * k * 2.2, y: y + 0.5, z: nz * r0 - Math.sin(ry) * k * 2.2 }));
      }
      b.add(M.deck, place(boxG(bw + 3, 0.2, bw + 3), { y: y + 0.1 }));
    }
    // 지붕.
    const over = 3.3 - i * 0.22;
    const rise = i === tiers - 1 ? 3.6 : 2.3;
    const roof = curvedRoof({ w: bw, d: bw, rise, overhang: over, lift: 1.25, seg: 22 });
    const roofY = y + bh + 0.7;
    b.add(M.roof, place(roof.top, { y: roofY }));
    b.add(M.darkWood, place(roof.under, { y: roofY }));
    // 귀퉁이 풍경(작은 종) — 들린 처마 끝에 매단다.
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const cx = sx * (roof.hw - 0.3), cz = sz * (roof.hd - 0.3);
        const cy = roofY + roof.heightAt(cx, cz) - 0.9;
        b.add(M.bronze, place(cyl(0.18, 0.3, 0.55, 8), { x: cx, y: cy, z: cz }));
        chimes.push([cx, cy, cz]);
      }
    }
    // 창 불빛 — 몸채 네 면 가운데 높이에.
    for (let f = 0; f < 4; f++) {
      const ry = (f * Math.PI) / 2;
      glowPts.push([Math.sin(ry) * (bw / 2 + 0.6), y + bh * 0.55, Math.cos(ry) * (bw / 2 + 0.6), 3.2, 1]);
    }
    y = roofY + rise * 0.62;
  }
  // 상륜 — 받침 + 아홉 고리(구륜) + 불꽃 장식 + 보주.
  b.add(M.bronze, place(boxG(1.6, 1.0, 1.6), { y: y + 0.5 }));
  b.add(M.bronze, place(cyl(0.18, 0.22, 9.5, 8), { y: y + 5.5 }));
  for (let k = 0; k < 9; k++) {
    const t = new THREE.TorusGeometry(0.75 - k * 0.035, 0.12, 6, 16);
    t.rotateX(Math.PI / 2);
    b.add(M.bronze, place(t, { y: y + 2.0 + k * 0.62 }));
  }
  b.add(M.gold, place(new THREE.SphereGeometry(0.55, 14, 10), { y: y + 9.0 }));
  b.add(M.gold, place(new THREE.ConeGeometry(0.4, 1.2, 10), { y: y + 10.0 }));
  return y + 10.6;
}

// 벚나무 — 굽은 줄기, 위로 퍼지는 가지 여럿, 가지 끝마다 부푼 꽃송이 덩어리. 꽃송이 가장자리에 꽃잎
// 점을 흩뿌려 덩어리 테두리가 매끈한 공처럼 보이지 않게 한다.
function buildCherryTree(b, M, fringe, { x, z, scale = 1, seed, detail = 2, trunkOnly = false }) {
  const r = rng(seed);
  const S = scale;
  const lean = (r() - 0.5) * 0.6;
  const trunkTop = new THREE.Vector3(x + lean * 1.2 * S, 6.2 * S, z + (r() - 0.5) * 1.2 * S);
  const trunkPts = [
    new THREE.Vector3(x, -0.3, z),
    new THREE.Vector3(x + lean * 0.3 * S, 2.4 * S, z + (r() - 0.5) * 0.4 * S),
    new THREE.Vector3((x + trunkTop.x) / 2 + (r() - 0.5) * 0.8 * S, 4.4 * S, (z + trunkTop.z) / 2),
    trunkTop,
  ];
  b.add(M.bark, taperedTube(trunkPts, 0.95 * S, 0.5 * S, 10, 10));
  // 뿌리 퍼짐.
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2 + r();
    b.add(M.bark, taperedTube([
      new THREE.Vector3(x, 0.9 * S, z),
      new THREE.Vector3(x + Math.cos(a) * 1.0 * S, 0.25 * S, z + Math.sin(a) * 1.0 * S),
      new THREE.Vector3(x + Math.cos(a) * 1.7 * S, -0.2, z + Math.sin(a) * 1.7 * S),
    ], 0.45 * S, 0.12 * S, 6, 4));
  }
  if (trunkOnly) return;
  const tips = [];
  const nb = 5 + Math.floor(r() * 2);
  for (let k = 0; k < nb; k++) {
    const a = (k / nb) * Math.PI * 2 + r() * 0.6;
    const reach = (4.0 + r() * 2.6) * S;
    const up = (2.6 + r() * 2.6) * S;
    const mid = new THREE.Vector3(trunkTop.x + Math.cos(a) * reach * 0.45, trunkTop.y + up * 0.55, trunkTop.z + Math.sin(a) * reach * 0.45);
    const tip = new THREE.Vector3(trunkTop.x + Math.cos(a) * reach, trunkTop.y + up, trunkTop.z + Math.sin(a) * reach);
    b.add(M.bark, taperedTube([trunkTop.clone().add(new THREE.Vector3(0, -0.6 * S, 0)), mid, tip], 0.42 * S, 0.1 * S, 6, 6));
    tips.push(tip, mid);
  }
  tips.push(trunkTop.clone().add(new THREE.Vector3(0, 2.6 * S, 0)));
  // 꽃송이 — 가지 끝·가지 중간·정수리에 크고 작은 덩어리.
  const pinks = [0xf6b7c9, 0xf9cad6, 0xf2a6bd, 0xfbd8e1, 0xef9fb6];
  for (const t of tips) {
    const n = detail >= 2 ? 2 + Math.floor(r() * 2) : 1 + Math.floor(r() * 2);
    for (let k = 0; k < n; k++) {
      const rad = (1.6 + r() * 1.5) * S;
      const base = linC(pinks[Math.floor(r() * pinks.length)]);
      const blob = lumpyBlob(rad, detail, seed * 13 + k * 7 + Math.floor(t.x * 3), 0.22, (nx, ny, nz, kk) => {
        // 위는 밝고(햇빛) 아래는 어둡게 — 덩어리 안쪽 그늘.
        const f = 0.72 + 0.32 * (ny * 0.5 + 0.5) + (kk - 1) * 0.6;
        return [base[0] * f, base[1] * f, base[2] * f];
      });
      const off = new THREE.Vector3((r() - 0.5) * 2.2 * S, (r() - 0.3) * 1.2 * S, (r() - 0.5) * 2.2 * S);
      const c = t.clone().add(off);
      b.add(M.blossom, place(blob, { x: c.x, y: c.y, z: c.z, sy: 0.78 }));
      // 테두리 꽃잎 점.
      for (let q = 0; q < (detail >= 2 ? 30 : 12); q++) {
        const u = r() * 2 - 1, th = r() * Math.PI * 2;
        const sq = Math.sqrt(1 - u * u);
        const rr = rad * (0.95 + r() * 0.35);
        fringe.push(c.x + Math.cos(th) * sq * rr, c.y + u * rr * 0.78, c.z + Math.sin(th) * sq * rr);
      }
    }
  }
}

// 소나무(바깥 숲) — 굽은 줄기 + 납작한 잎 덩어리 몇 층.
function buildPine(b, M, { x, z, scale = 1, seed }) {
  const r = rng(seed);
  const S = scale;
  b.add(M.bark, taperedTube([
    new THREE.Vector3(x, -0.3, z),
    new THREE.Vector3(x + (r() - 0.5) * 2 * S, 5 * S, z + (r() - 0.5) * 2 * S),
    new THREE.Vector3(x + (r() - 0.5) * 3 * S, 11 * S, z + (r() - 0.5) * 3 * S),
  ], 0.8 * S, 0.3 * S, 7, 6));
  for (let k = 0; k < 4; k++) {
    const blob = lumpyBlob((3.2 - k * 0.5) * S, 1, seed + k * 5, 0.25);
    b.add(M.pine, place(blob, { x: x + (r() - 0.5) * 3 * S, y: (6 + k * 2.4) * S, z: z + (r() - 0.5) * 3 * S, sy: 0.42 }));
  }
}

// 정원 바위 — 울퉁불퉁한 덩어리, 윗면에 이끼(꼭짓점 색). 판정 상자 크기에 맞춰 늘린다.
function buildRock(b, M, { x, z, w, h, d, seed }) {
  const moss = linC(0x5d7a3a), stone = linC(0x8b867b), dark = linC(0x5d5952);
  const geo = lumpyBlob(1, 3, seed, 0.18, (nx, ny, nz, k) => {
    const m = Math.max(0, (ny - 0.35) / 0.65);
    const s = k < 1 ? dark : stone;
    return [s[0] + (moss[0] - s[0]) * m, s[1] + (moss[1] - s[1]) * m, s[2] + (moss[2] - s[2]) * m];
  });
  b.add(M.rock, place(geo, { x, y: h * 0.42, z, sx: w * 0.55, sy: h * 0.62, sz: d * 0.55 }));
  const r = rng(seed + 3);
  for (let k = 0; k < 3; k++) {
    const small = lumpyBlob(1, 2, seed + 10 + k, 0.2, () => stone);
    const a = r() * Math.PI * 2;
    b.add(M.rock, place(small, { x: x + Math.cos(a) * (w * 0.62), y: 0.3, z: z + Math.sin(a) * (d * 0.62), s: 0.6 + r() * 0.5 }));
  }
}

// 돌담(축대) — 돌 무늬 상자 + 위에 작은 기와 지붕.
function buildStoneWall(b, M, { x, z, w, h, d }) {
  b.add(M.ishigaki, blockGeometry(w, h - 1.2, d, x, (h - 1.2) / 2, z, 6));
  b.add(M.darkWood, blockGeometry(w + 0.2, 0.3, d + 0.2, x, h - 1.05, z));
  const roof = curvedRoof({ w: w - 0.4, d: d - 0.4, rise: 0.9, overhang: 0.8, lift: 0.25, segX: 6, segZ: 14 });
  b.add(M.roof, place(roof.top, { x, y: h - 0.9, z }));
  b.add(M.darkWood, place(roof.under, { x, y: h - 0.9, z }));
}

// 청동 향로 — 세 다리 + 둥근 몸통 + 지붕 모양 뚜껑. smoke에 연기 나는 자리를 넣는다.
function buildBurner(b, M, smoke, { x, z }) {
  const T = frame(x, z);
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2;
    b.add(M.bronze, T(cyl(0.16, 0.22, 1.2, 8), { x: Math.cos(a) * 1.0, y: 0.6, z: Math.sin(a) * 1.0 }));
  }
  b.add(M.bronze, T(new THREE.SphereGeometry(1.45, 18, 12), { y: 1.9, sy: 0.62 }));
  b.add(M.bronze, T(cyl(1.5, 1.5, 0.22, 18), { y: 2.45 }));
  const lid = curvedRoof({ w: 1.6, d: 1.6, rise: 0.9, overhang: 0.5, lift: 0.3, seg: 10, thick: 0.15 });
  b.add(M.bronze, T(lid.top, { y: 2.9 }));
  b.add(M.bronze, T(lid.under, { y: 2.9 }));
  b.add(M.bronze, T(cyl(0.55, 0.65, 0.6, 10), { y: 2.65 }));
  b.add(M.gold, T(new THREE.SphereGeometry(0.3, 10, 8), { y: 4.0 }));
  smoke.push([x, 3.6, z]);
}

// 새전함 — 나무 궤짝, 윗면은 비스듬한 살.
function buildOffering(b, M, { x, z, w, h, d }) {
  const T = frame(x, z);
  b.add(M.darkWood, T(boxG(w, h - 0.3, d), { y: (h - 0.3) / 2 }));
  b.add(M.deck, T(boxG(w + 0.2, 0.2, d + 0.2), { y: h - 0.2 }));
  for (let u = -w / 2 + 0.3; u < w / 2; u += 0.45) b.add(M.darkWood, T(boxG(0.18, 0.25, d - 0.2), { x: u, y: h - 0.02, rz: 0.4 }));
  b.add(M.gold, T(boxG(w * 0.5, 0.5, 0.05), { y: h * 0.5, z: -d / 2 - 0.02 }));
}

// ── 셰이더 — 꽃잎 · 등불 번짐 · 물 ─────────────────────────────────────────────────
const FOG_UNIFORMS = () => THREE.UniformsUtils.clone(THREE.UniformsLib.fog);

// 꽃잎 점 — 끝이 살짝 팬 타원(벚꽃잎). falling이면 위에서 내려오며 바람에 흔들리고 빙글 돈다(시간만
// 넘기면 GPU가 자리를 계산한다 — CPU가 매 프레임 꽃잎 수천 장을 옮기지 않는다). 아니면 꽃송이 테두리에
// 붙어 바람에 조금 흔들린다.
function petalMaterial(falling, area) {
  return new THREE.ShaderMaterial({
    transparent: false,
    fog: true,
    uniforms: { ...FOG_UNIFORMS(), uTime: { value: 0 }, uArea: { value: new THREE.Vector3(...area) } },
    vertexShader: /* glsl */ `
      attribute vec4 seed;
      attribute vec3 tint;
      uniform float uTime;
      uniform vec3 uArea;
      varying float vRot;
      varying vec3 vTint;
      #include <fog_pars_vertex>
      void main() {
        vec3 p = position;
        float t = uTime;
        ${falling ? `
        float fall = 1.6 + seed.z * 1.6;
        p.y = mod(position.y - t * fall, uArea.y);
        p.x += sin(t * 0.8 + seed.x * 6.28) * 1.6 + t * 1.1;
        p.z += cos(t * 0.6 + seed.y * 6.28) * 1.2 + t * 0.4;
        p.x = mod(p.x + uArea.x, 2.0 * uArea.x) - uArea.x;
        p.z = mod(p.z + uArea.z, 2.0 * uArea.z) - uArea.z;
        ` : `
        p.x += sin(t * 1.3 + position.x * 0.25 + position.z * 0.18) * 0.12;
        p.z += cos(t * 1.1 + position.z * 0.22) * 0.1;
        `}
        vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = seed.w * 620.0 / max(1.0, -mvPosition.z);
        gl_Position = projectionMatrix * mvPosition;
        vRot = seed.x * 6.28 + t * (0.6 + seed.y * 1.4) * ${falling ? "1.0" : "0.0"};
        vTint = tint;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */ `
      varying float vRot;
      varying vec3 vTint;
      #include <fog_pars_fragment>
      void main() {
        vec2 p = gl_PointCoord - 0.5;
        float c = cos(vRot), s = sin(vRot);
        p = vec2(c * p.x - s * p.y, s * p.x + c * p.y);
        vec2 q = p * vec2(2.4, 1.55);
        float d = length(q);
        float notch = smoothstep(0.07, 0.0, abs(p.x)) * step(0.22, p.y);
        if (d > 0.5 || notch > 0.5) discard;
        gl_FragColor = vec4(vTint * (0.82 + 0.3 * (0.5 - d)), 1.0);
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
}

// 등불 번짐 — 더해 그리는 둥근 빛. kind 1은 일렁인다(촛불), 0은 거의 고르다(제등).
function glowMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 } },
    vertexShader: /* glsl */ `
      attribute vec2 info; // 크기, 종류
      uniform float uTime;
      varying float vAmp;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        float flick = info.y > 0.5 ? 0.82 + 0.18 * sin(uTime * 9.0 + position.x * 3.1) * sin(uTime * 5.3 + position.z * 1.7) : 0.95;
        vAmp = flick;
        gl_PointSize = info.x * 620.0 / max(1.0, -mv.z);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      varying float vAmp;
      void main() {
        float d = length(gl_PointCoord - 0.5) * 2.0;
        float a = pow(max(0.0, 1.0 - d), 2.2) * vAmp;
        gl_FragColor = vec4(vec3(1.0, 0.62, 0.3) * a * 0.9, a);
      }`,
  });
}

// 얕은 연못 물 — 잔물결 법선 + 프레넬(비스듬히 볼수록 하늘이 비친다) + 해 반짝임. 가장자리는 옅어진다.
function waterMaterial(sunDir) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    fog: true,
    uniforms: {
      ...FOG_UNIFORMS(),
      uTime: { value: 0 },
      uDeep: { value: new THREE.Color(0x3a5e5c) },
      uSky: { value: new THREE.Color(0xf3b89c) },
      uSun: { value: new THREE.Vector3(...sunDir).normalize() },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorld;
      varying vec2 vUv;
      #include <fog_pars_vertex>
      void main() {
        vUv = uv;
        vec4 w = modelMatrix * vec4(position, 1.0);
        vWorld = w.xyz;
        vec4 mvPosition = viewMatrix * w;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uDeep;
      uniform vec3 uSky;
      uniform vec3 uSun;
      varying vec3 vWorld;
      varying vec2 vUv;
      #include <fog_pars_fragment>
      void main() {
        float t = uTime;
        vec2 p = vWorld.xz;
        vec3 n = normalize(vec3(
          sin(p.x * 1.3 + t * 1.1) * 0.05 + sin(p.y * 2.3 - t * 1.6) * 0.035 + sin((p.x + p.y) * 4.1 + t * 2.4) * 0.02,
          1.0,
          cos(p.y * 1.2 + t * 0.9) * 0.05 + cos(p.x * 2.9 + t * 1.4) * 0.035 + cos((p.x - p.y) * 3.7 - t * 2.0) * 0.02));
        vec3 V = normalize(cameraPosition - vWorld);
        float fres = pow(1.0 - max(dot(n, V), 0.0), 3.0);
        vec3 R = reflect(-V, n);
        float spec = pow(max(dot(R, uSun), 0.0), 160.0);
        vec3 col = mix(uDeep, uSky, 0.32 + 0.6 * fres) + vec3(1.0, 0.86, 0.66) * spec * 2.5;
        float e = min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y));
        float edge = smoothstep(0.0, 0.08, e);
        gl_FragColor = vec4(col, (0.55 + 0.35 * fres) * edge);
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
}

// 벚꽃 송이를 바람에 흔든다 — 높을수록 많이. 시간은 animate가 넘긴다.
function swayBlossoms(mat, timeRef) {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = timeRef;
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nuniform float uTime;")
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        float sw = smoothstep(4.0, 12.0, position.y);
        transformed.x += sin(uTime * 1.3 + position.x * 0.25 + position.z * 0.18) * 0.14 * sw;
        transformed.z += cos(uTime * 1.1 + position.z * 0.22 + position.x * 0.1) * 0.11 * sw;`,
      );
  };
  mat.customProgramCacheKey = () => "sakura-blossom";
}

// 현판 — 검은 판에 금빛 테두리와 세로 글자("桜社").
function plaqueTexture() {
  return canvasTexture("sakura:plaque", 256, 336, (g, w, h) => {
    g.fillStyle = "#12100e";
    g.fillRect(0, 0, w, h);
    g.strokeStyle = "#c99a3d";
    g.lineWidth = 10;
    g.strokeRect(12, 12, w - 24, h - 24);
    g.fillStyle = "#e0b45a";
    g.font = "bold 120px serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText("桜", w / 2, h * 0.33);
    g.fillText("社", w / 2, h * 0.69);
  });
}

// ── 재질 ─────────────────────────────────────────────────────────────────────────
function sakuraMaterials(timeRef) {
  const graniteTex = canvasTexture("sakura:granite", 256, 256, (g, w, h, r) => {
    g.fillStyle = css(0x9a958b);
    g.fillRect(0, 0, w, h);
    blotches(g, w, h, r, 14, 0x6e6a62, 0.18, 10, 50);
    speckle(g, w, h, r, 4200, 0x4a4740, 0xe2ddd2, 0.45);
    blotches(g, w, h, r, 6, 0x5b7a3c, 0.12, 8, 30); // 이끼 점
  });
  const M = {
    stone: standard(0xffffff, { map: graniteTex, roughness: 0.92 }),
    stoneDark: standard(0x5a5650, { roughness: 0.9 }),
    lacquer: standard(0xffffff, { map: lacquerTexture(), roughness: 0.42, metalness: 0.04 }),
    black: standard(0x151515, { roughness: 0.4, metalness: 0.1 }),
    darkWood: standard(0xffffff, { map: woodTexture("dark", 0x3a2619), roughness: 0.78, side: THREE.DoubleSide }),
    deck: standard(0xffffff, { map: woodTexture("deck", 0x8d6c4a), roughness: 0.7 }),
    doorWood: standard(0xffffff, { map: woodTexture("door", 0x5c3b25), roughness: 0.6 }),
    plaster: standard(0xffffff, { map: plasterTexture("white", 0xece4d3), roughness: 0.95 }),
    shoji: standard(0xffffff, {
      map: shojiTexture(false), emissiveMap: shojiTexture(true), emissive: 0xffb469, emissiveIntensity: 0.75, roughness: 0.9,
    }),
    roof: standard(0xffffff, { map: roofTileTexture(), roughness: 0.55, metalness: 0.25 }),
    roofDark: standard(0x23272d, { roughness: 0.5, metalness: 0.3 }),
    gold: standard(0xd8a849, { metalness: 0.85, roughness: 0.32 }),
    bronze: standard(0xffffff, {
      map: canvasTexture("sakura:bronze", 128, 128, (g, w, h, r) => {
        g.fillStyle = css(0x8a6a3c);
        g.fillRect(0, 0, w, h);
        blotches(g, w, h, r, 14, 0x4f8a72, 0.45, 6, 26); // 녹청
        speckle(g, w, h, r, 600, 0x3a2a18, 0xd8b070, 0.3);
      }),
      metalness: 0.55, roughness: 0.5,
    }),
    straw: standard(0xd2bb84, { roughness: 0.95 }),
    paper: standard(0xf7f4ec, { roughness: 0.9, side: THREE.DoubleSide, emissive: 0x2a2620 }),
    redRope: standard(0xb3242a, { roughness: 0.8 }),
    lanternRed: glow(0xff5a28, 1.5, { roughness: 0.7 }),
    lanternWarm: glow(0xffc27a, 1.2, { roughness: 0.7 }),
    paperGlow: standard(0xffe2b0, { emissive: 0xffa850, emissiveIntensity: 1.7, side: THREE.DoubleSide }),
    bamboo: standard(0xa79b5c, { roughness: 0.55 }),
    bambooDark: standard(0x6d6338, { roughness: 0.6 }),
    rope: standard(0x1a1816, { roughness: 0.9 }),
    bark: standard(0xffffff, { map: barkTexture(), roughness: 0.95 }),
    blossom: standard(0xffffff, { vertexColors: true, roughness: 0.8, emissive: 0x6a2a3a, emissiveIntensity: 0.6 }),
    pine: standard(0x2d4632, { roughness: 0.92 }),
    rock: standard(0xffffff, { vertexColors: true, roughness: 0.95 }),
    ishigaki: standard(0xffffff, { map: stoneWallTexture(), roughness: 0.95 }),
    ochre: standard(0xffffff, { map: ochreTexture(), roughness: 0.95 }),
    whiteLine: standard(0xf3efe5, { roughness: 0.9 }),
    plaqueText: standard(0xffffff, { map: plaqueTexture(), roughness: 0.5, emissive: 0x332410, emissiveIntensity: 0.4 }),
  };
  // 발광 재질도 플레이어가 보는 이름으로 묶어 둔다(현판은 판에 붙인 그림이다).
  M.lattice = M.shoji;
  swayBlossoms(M.blossom, timeRef);
  return M;
}

// ── 맵 ──────────────────────────────────────────────────────────────────────────
export function buildSakuraMap(group) {
  const colliders = [];
  const obstacles = [];
  const decorations = [];
  const { halfWidth: W, halfLength: L, spawnZoneDepth } = SAKURA_MAP;
  const H = MAP.wallHeight;
  const timeRef = { value: 0 };
  const M = sakuraMaterials(timeRef);
  const b = new SBatch(); // 그림자를 드리우는 것
  const flat = new SBatch(); // 바닥 데칼·빛 — 그림자를 드리우지 않는다
  const far = new SBatch(); // 담 바깥 풍경
  const glowPts = []; // [x, y, z, 크기, 일렁임]
  const fringe = []; // 꽃송이 테두리 꽃잎 점
  const chimes = [];
  const smoke = [];
  const SUN_DIR = [-0.3, 0.42, -0.86];

  // 보이지 않는 판정 상자 — 충돌과 사격 차폐. 모양은 그 위에 따로 짓는다.
  const invisible = new THREE.MeshBasicMaterial({ visible: false });
  const solidBox = (w, h, d, x, y, z, { collide = true, shoot = true } = {}) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), invisible);
    mesh.position.set(x, y, z);
    mesh.visible = false;
    group.add(mesh);
    mesh.updateMatrixWorld(true);
    if (collide) colliders.push(new THREE.Box3().setFromObject(mesh));
    if (shoot) obstacles.push(mesh);
    return mesh;
  };

  // ── 바닥 — 경내는 갈퀴 자국 자갈, 담 밖은 이끼 낀 흙.
  const groundGeo = new THREE.PlaneGeometry(W * 2, L * 2);
  groundGeo.rotateX(-Math.PI / 2);
  worldUV(groundGeo, 9);
  const ground = new THREE.Mesh(groundGeo, standard(0xffffff, { map: gravelTexture(), roughness: 1 }));
  ground.receiveShadow = true;
  group.add(ground);
  obstacles.push(ground);
  // 담 밖 바닥은 경내 바닥과 **겹치지 않게** 네 장으로 둘러 깐다 — 경내 바닥 바로 밑에 큰 판 하나를 깔았더니
  // 깊이 정밀도가 낮은 환경(16비트 깊이)에서 비스듬히 볼 때 바깥 흙이 경내 자갈 위로 비쳐 보였다.
  const BIG = 900;
  const outParts = [
    [BIG * 2, BIG - L, 0, -(L + (BIG - L) / 2)],
    [BIG * 2, BIG - L, 0, L + (BIG - L) / 2],
    [BIG - W, L * 2, -(W + (BIG - W) / 2), 0],
    [BIG - W, L * 2, W + (BIG - W) / 2, 0],
  ].map(([w, d, x, z]) => {
    const g = new THREE.PlaneGeometry(w, d);
    g.rotateX(-Math.PI / 2);
    g.translate(x, -0.02, z);
    worldUV(g, 12);
    return g;
  });
  const outGeo = mergeGeometries(outParts, false);
  const outMat = standard(0xffffff, {
    map: canvasTexture("sakura:soil", 256, 256, (g, w, h, r) => {
      g.fillStyle = css(0x4c5a35);
      g.fillRect(0, 0, w, h);
      blotches(g, w, h, r, 30, 0x6b5a3e, 0.35, 10, 50);
      blotches(g, w, h, r, 20, 0x2f4024, 0.3, 10, 40);
      speckle(g, w, h, r, 3000, 0x2a3320, 0x8fa06a, 0.3);
    }),
    roughness: 1,
  });
  const outside = new THREE.Mesh(outGeo, outMat);
  outside.receiveShadow = true;
  group.add(outside);

  // ── 스폰.
  const spawns = {
    red: teamSpawns(-L + spawnZoneDepth / 2, 10),
    blue: teamSpawns(L - spawnZoneDepth / 2, 10),
  };
  buildSpawnZone(group, flat, { team: "red", halfWidth: W, depth: spawnZoneDepth, zCenter: -L + spawnZoneDepth / 2, forward: 1, points: spawns.red });
  buildSpawnZone(group, flat, { team: "blue", halfWidth: W, depth: spawnZoneDepth, zCenter: L - spawnZoneDepth / 2, forward: -1, points: spawns.blue });

  // ── 참배길 — 가운데 돌판 길 + 본전으로 가는 곁길 + 가장자리 연석.
  const slabMat = standard(0xffffff, { map: slabTexture(), roughness: 0.85, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  const pathLen = L * 2 - spawnZoneDepth * 2 + 4;
  const main = floorPlane(10, pathLen, 0, 0, 0.02);
  worldUV(main, 10);
  flat.add(slabMat, main);
  const curb = M.stoneDark;
  for (const s of [-1, 1]) b.box(curb, 0.35, 0.14, pathLen, s * 5.15, 0.07, 0);
  const halls = SAKURA_MAP.quad.filter((q) => q.kind === "hall");
  for (const h of halls) {
    for (const sz of [-1, 1]) {
      for (const sx of [-1, 1]) {
        const x0 = 5.3, x1 = h.x - 12;
        const side = floorPlane(x1 - x0, 7, sx * (x0 + x1) / 2, sz * h.z, 0.021);
        worldUV(side, 10);
        flat.add(slabMat, side);
      }
    }
  }

  // ── 판정 상자 + 그 위의 구조물.
  const pieces = [];
  for (const c of SAKURA_MAP.center) pieces.push({ ...c, x: 0, z: 0, sx: 1, sz: 1 });
  for (const q of SAKURA_MAP.quad) for (const sx of [-1, 1]) for (const sz of [-1, 1]) pieces.push({ ...q, x: sx * q.x, z: sz * q.z, sx, sz });
  for (const a of SAKURA_MAP.axis) for (const sz of [-1, 1]) pieces.push({ ...a, x: 0, z: sz * a.z, sx: 1, sz });
  const mossMat = decal({ map: mossTexture(), opacity: 0.85 });
  const rippleMat = decal({ map: rippleTexture(), opacity: 0.85 });
  const addMoss = (x, z, size) => flat.add(mossMat, floorPlane(size, size, x, z, 0.03, (x * 7 + z) % 3));
  let pagodaTopY = 0;
  for (const p of pieces) {
    solidBox(p.w, p.h, p.d, p.x, (p.y ?? 0) + p.h / 2, p.z);
    switch (p.kind) {
      case "pagoda":
        pagodaTopY = buildPagoda(b, M, glowPts, chimes);
        break;
      case "toriiPillar":
        if (p.sx > 0) buildTorii(b, M, { x: 0, z: p.z, span: p.x * 2, height: p.h });
        addMoss(p.x, p.z, 4);
        break;
      case "lantern":
        buildLantern(b, M, glowPts, p);
        addMoss(p.x, p.z, 4.5);
        break;
      case "hall": {
        const deck = SAKURA_MAP.quad.find((q) => q.kind === "hallDeck" && q.x === Math.abs(p.x) && q.z === Math.abs(p.z));
        buildHall(b, M, glowPts, {
          x: p.x, z: p.z, front: p.x > 0 ? "-x" : "+x",
          body: { long: p.d, short: p.w },
          deck: { long: deck.d, short: deck.w, h: deck.h },
        });
        // 지붕은 판정 상자(높이 9) 위로 솟는다 — 총알만 막는 상자를 하나 더 둔다.
        solidBox(p.w + 5, 6, p.d + 5, p.x, p.h + 3, p.z, { collide: false });
        break;
      }
      case "fence":
        buildFence(b, M, p);
        break;
      case "tree":
        buildCherryTree(b, M, fringe, { x: p.x, z: p.z, scale: 1.12, seed: Math.round(p.x * 13 + p.z * 7 + 1000) });
        addMoss(p.x, p.z, 9);
        break;
      case "rock":
        buildRock(b, M, { ...p, seed: Math.round(Math.abs(p.x * 3 + p.z * 5)) + (p.sx > 0 ? 1 : 2) });
        flat.add(rippleMat, floorPlane(p.w * 2.6, p.w * 2.6, p.x, p.z, 0.025));
        addMoss(p.x + 2, p.z - 1, 5);
        break;
      case "wall":
        buildStoneWall(b, M, p);
        break;
      case "burner":
        buildBurner(b, M, smoke, p);
        break;
      case "offering":
        buildOffering(b, M, p);
        break;
      default:
        break;
    }
  }

  // ── 연못 — 얕아서 걸어 들어갈 수 있다(판정 없음). 물빛 셰이더 + 어두운 바닥 + 둘레 돌 + 연잎 + 잉어.
  const water = waterMaterial(SUN_DIR);
  const pondBed = standard(0x3e4a3a, { roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const koiSpots = [];
  for (const pd of SAKURA_MAP.ponds) {
    for (const sx of [-1, 1]) {
      const px = sx * pd.x, pz = pd.z;
      flat.add(pondBed, floorPlane(pd.w + 0.6, pd.d + 0.6, px, pz, 0.026));
      const wGeo = new THREE.PlaneGeometry(pd.w + 1.5, pd.d + 1.5);
      wGeo.rotateX(-Math.PI / 2);
      const wm = new THREE.Mesh(wGeo, water);
      wm.position.set(px, 0.09, pz);
      wm.renderOrder = 2;
      group.add(wm);
      // 둘레 돌 — 낮아서(0.5 이하) 걸어서 넘는다.
      const r = rng(Math.round(px * 10 + 5));
      const per = 2 * (pd.w + pd.d);
      for (let t = 0; t < per; t += 1.6 + r() * 1.2) {
        let x, z;
        if (t < pd.w) { x = px - pd.w / 2 + t; z = pz - pd.d / 2; }
        else if (t < pd.w + pd.d) { x = px + pd.w / 2; z = pz - pd.d / 2 + (t - pd.w); }
        else if (t < 2 * pd.w + pd.d) { x = px + pd.w / 2 - (t - pd.w - pd.d); z = pz + pd.d / 2; }
        else { x = px - pd.w / 2; z = pz + pd.d / 2 - (t - 2 * pd.w - pd.d); }
        const stone = lumpyBlob(0.55 + r() * 0.5, 1, Math.round(t * 100 + px), 0.25, () => linC(r() < 0.5 ? 0x7d786e : 0x8f897d));
        b.add(M.rock, place(stone, { x, y: 0.12, z, sy: 0.55 }));
      }
      // 징검돌.
      for (let k = -2; k <= 2; k++) {
        const stone = lumpyBlob(0.9, 1, 77 + k, 0.15, () => linC(0x8a857a));
        b.add(M.rock, place(stone, { x: px + Math.sin(k * 1.3) * 1.4, y: 0.05, z: pz + k * 5.2, sy: 0.28 }));
      }
      // 연잎.
      const lily = standard(0x4f7d3a, { roughness: 0.7, side: THREE.DoubleSide });
      for (let k = 0; k < 14; k++) {
        const lg = new THREE.CircleGeometry(0.55 + r() * 0.5, 14, 0.25, Math.PI * 2 - 0.5);
        lg.rotateX(-Math.PI / 2);
        flat.add(lily, place(lg, { x: px + (r() - 0.5) * (pd.w - 3), y: 0.12, z: pz + (r() - 0.5) * (pd.d - 3), ry: r() * 6.28 }));
      }
      for (let k = 0; k < 7; k++) koiSpots.push({ cx: px, cz: pz, rx: pd.w * 0.32, rz: pd.d * 0.4, phase: r() * 6.28, speed: 0.15 + r() * 0.2, dir: r() < 0.5 ? 1 : -1 });
    }
  }
  // 잉어 — 몸통(눌린 타원체) + 꼬리지느러미. 인스턴스 하나로 그린다.
  const koiGeo = (() => {
    const body = new THREE.SphereGeometry(0.5, 12, 8);
    body.scale(0.42, 0.22, 1.25);
    const tail = new THREE.ConeGeometry(0.28, 0.6, 3);
    tail.rotateX(Math.PI / 2);
    tail.scale(1, 0.25, 1);
    tail.translate(0, 0, 0.82);
    return mergeGeometries([body.toNonIndexed(), tail.toNonIndexed()], false);
  })();
  const koi = new THREE.InstancedMesh(koiGeo, standard(0xffffff, { roughness: 0.4, emissive: 0x331100, emissiveIntensity: 0.3 }), koiSpots.length);
  const koiColors = [0xff6a1f, 0xf4f1ea, 0xff8a2a, 0xe8452a, 0xffd2a0];
  koiSpots.forEach((_, i) => koi.setColorAt(i, new THREE.Color(koiColors[i % koiColors.length])));
  koi.renderOrder = 1;
  group.add(koi);

  // ── 담 — 다섯 줄 흰 선의 황토 담장 + 기와 갓. 판정은 다른 맵과 같은 자리·높이(30)의 보이지 않는 벽이
  // 맡고, 보이는 담(높이 8)은 총알만 막는다 — 담 너머 숲과 하늘이 트여 보이게(유니버스 맵과 같은 방식).
  const walls = buildBoundaryWalls(group, invisible, W, L);
  for (const mesh of walls.meshes) mesh.visible = false;
  colliders.push(...walls.colliders);
  colliders.push(...buildCeiling(W, L).colliders);
  const wallH = 6.4;
  const sides = [
    { x: 0, z: -L, len: W * 2 + 4, along: "x", n: 1 },
    { x: 0, z: L, len: W * 2 + 4, along: "x", n: -1 },
    { x: -W, z: 0, len: L * 2, along: "z", n: 1 },
    { x: W, z: 0, len: L * 2, along: "z", n: -1 },
  ];
  for (const s of sides) {
    const ax = s.along === "x";
    const bw = ax ? s.len : 2;
    const bd = ax ? 2 : s.len;
    b.add(M.stoneDark, blockGeometry(bw + 0.2, 0.9, bd + 0.2, s.x, 0.45, s.z, 4));
    b.add(M.ochre, blockGeometry(bw, wallH - 0.9, bd, s.x, 0.9 + (wallH - 0.9) / 2, s.z, 6));
    for (let k = 0; k < 5; k++) {
      const y = 3.0 + k * 0.62;
      b.add(M.whiteLine, blockGeometry(ax ? bw : 2.08, 0.13, ax ? 2.08 : bd, s.x, y, s.z));
    }
    b.add(M.darkWood, blockGeometry(ax ? bw + 0.4 : 2.5, 0.45, ax ? 2.5 : bd + 0.4, s.x, wallH + 0.2, s.z));
    const roof = curvedRoof({ w: ax ? bw : 2.2, d: ax ? 2.2 : bd, rise: 1.4, overhang: 0.9, lift: 0, segX: ax ? 60 : 6, segZ: ax ? 6 : 60 });
    b.add(M.roof, place(roof.top, { x: s.x, y: wallH + 0.45, z: s.z }));
    b.add(M.darkWood, place(roof.under, { x: s.x, y: wallH + 0.45, z: s.z }));
    solidBox(bw, wallH + 1.5, bd, s.x, (wallH + 1.5) / 2, s.z, { collide: false });
  }
  // 담을 따라 늘어선 제등 — 긴 두 담 안쪽, 담 기와 밑에 줄을 매고 7마다 하나(붉은 등 · 흰 등 번갈아).
  for (const sx of [-1, 1]) {
    const lx = sx * (W - 1.6);
    b.add(M.rope, blockGeometry(0.06, 0.06, L * 2 - 40, lx, wallH + 0.05, 0));
    let k = 0;
    for (let z = -L + 22; z <= L - 22; z += 7, k++) {
      const red = k % 2 === 0;
      b.add(red ? M.lanternRed : M.lanternWarm, place(new THREE.SphereGeometry(0.5, 12, 10), { x: lx, y: wallH - 0.9, z, sy: 1.3 }));
      b.add(M.black, place(cyl(0.3, 0.3, 0.16, 10), { x: lx, y: wallH - 0.2, z }));
      b.add(M.black, place(cyl(0.3, 0.3, 0.16, 10), { x: lx, y: wallH - 1.6, z }));
      b.add(M.rope, place(cyl(0.025, 0.025, 0.5, 4), { x: lx, y: wallH + 0.0, z }));
      glowPts.push([lx, wallH - 0.9, z, red ? 3.4 : 3.0, 0]);
    }
  }

  // ── 담 밖 — 벚나무·소나무 숲(담 위로 꽃 구름이 걸린다), 겹겹 산, 후지산, 노을 구름.
  {
    const r = rng(2024);
    const ring = [];
    for (let k = 0; k < 52; k++) {
      const side = k % 4;
      const t = r() * 2 - 1;
      const off = 6 + r() * 26;
      if (side === 0) ring.push([t * (W + 30), -L - off]);
      else if (side === 1) ring.push([t * (W + 30), L + off]);
      else if (side === 2) ring.push([-W - off, t * (L + 20)]);
      else ring.push([W + off, t * (L + 20)]);
    }
    ring.forEach(([x, z], i) => {
      if (i % 3 === 2) buildPine(far, M, { x, z, scale: 1.1 + r() * 0.6, seed: 300 + i });
      else buildCherryTree(far, M, fringe, { x, z, scale: 1.0 + r() * 0.5, seed: 500 + i, detail: 1 });
    });
    // 산 — 멀리 세 겹, 안개가 덮어 옅어진다.
    const hillMats = [standard(0x51624a, { roughness: 1 }), standard(0x5d6a5e, { roughness: 1 }), standard(0x6e7272, { roughness: 1 })];
    for (let layer = 0; layer < 3; layer++) {
      const dist = 330 + layer * 120;
      for (let k = 0; k < 14; k++) {
        const a = (k / 14) * Math.PI * 2 + layer * 0.3 + r() * 0.2;
        const hill = lumpyBlob(80 + r() * 60, 2, 900 + layer * 50 + k, 0.2);
        far.add(hillMats[layer], place(hill, { x: Math.cos(a) * dist * 1.0, y: -20, z: Math.sin(a) * dist * 1.25, sy: 0.35 + r() * 0.3 }));
      }
    }
  }
  // 후지산 — 붉은 스폰 쪽(−z) 멀리. 안개를 받지 않고 꼭짓점 색으로 직접 아련하게 칠한다. 눈 덮인 봉우리의
  // 가장자리는 각도마다 다른 높이로 들쭉날쭉하게, 아래로 갈수록 노을 안개 색에 묻힌다. 처음엔 성긴 원뿔에
  // 꼭짓점 색을 칠해 삼각형 무늬가 드러났다 — 높이 방향을 촘촘히(60칸) 나누고 경사를 오목하게 휜다.
  {
    const R0 = 470, HT = 300, RS = 160, HS = 60;
    const pos = [];
    const col = [];
    const idx = [];
    const snow = linC(0xf6f0f2), rockC = linC(0x7e7f9c), haze = linC(0xe2ae9e), shadowSide = linC(0x6b6f8f);
    for (let j = 0; j <= HS; j++) {
      const hgt = j / HS; // 0 아래 ~ 1 꼭대기
      for (let i = 0; i <= RS; i++) {
        const ang = (i / RS) * Math.PI * 2;
        // 오목한 경사(아래가 넓게 퍼진다) + 꼭대기 분화구 평평하게.
        const rr = R0 * Math.pow(1 - Math.min(hgt, 0.965), 1.45) + 14 * Math.sin(ang * 7) * (1 - hgt);
        const y = HT * Math.min(hgt, 0.965);
        pos.push(Math.cos(ang) * rr, y, Math.sin(ang) * rr);
        const snowLine = 0.6 + 0.07 * Math.sin(ang * 9) + 0.045 * Math.sin(ang * 23 + 1) + 0.02 * Math.sin(ang * 61);
        const sm = THREE.MathUtils.smoothstep(hgt, snowLine - 0.015, snowLine + 0.02);
        const lit = 0.5 + 0.5 * Math.cos(ang - 0.6); // 해 받는 쪽은 밝게
        const hz = 1 - THREE.MathUtils.smoothstep(hgt, 0.0, 0.6);
        for (let c = 0; c < 3; c++) {
          const rockLit = shadowSide[c] + (rockC[c] - shadowSide[c]) * lit;
          const snowLit = snow[c] * (0.86 + 0.14 * lit);
          const base = rockLit + (snowLit - rockLit) * sm;
          col.push(base + (haze[c] - base) * hz * 0.9);
        }
      }
    }
    for (let j = 0; j < HS; j++) {
      for (let i = 0; i < RS; i++) {
        const a = j * (RS + 1) + i, b2 = a + 1, c = a + RS + 1, e = c + 1;
        idx.push(a, b2, c, b2, e, c);
      }
    }
    const fuji = new THREE.BufferGeometry();
    fuji.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    fuji.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
    fuji.setIndex(idx);
    const fm = new THREE.Mesh(fuji, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide }));
    fm.position.set(-150, -40, -820);
    fm.renderOrder = -80;
    group.add(fm);
  }
  // 노을 구름 — 부드러운 판 여럿.
  {
    const cloudTex = cloudTexture();
    const r = rng(77);
    for (let k = 0; k < 14; k++) {
      const a = r() * Math.PI * 2;
      const dist = 520 + r() * 120;
      const warm = Math.cos(a - Math.atan2(SUN_DIR[2], SUN_DIR[0])) * 0.5 + 0.5; // 해 쪽일수록 붉다
      const color = new THREE.Color(0xffd7c4).lerp(new THREE.Color(0xff8a5c), warm * 0.8);
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(260 + r() * 160, 90 + r() * 50),
        new THREE.MeshBasicMaterial({ map: cloudTex, color, transparent: true, opacity: 0.55 + r() * 0.3, depthWrite: false, fog: false }),
      );
      m.position.set(Math.cos(a) * dist, 120 + r() * 120, Math.sin(a) * dist);
      m.lookAt(0, m.position.y * 0.7, 0);
      m.renderOrder = -85;
      group.add(m);
    }
  }
  skyDome(group, { top: 0x3b4d86, horizon: 0xf5a77c, bottom: 0x6a4646, sunDir: SUN_DIR, sunColor: 0xffc28a, sunSize: 0.0012, stars: 0 });

  // ── 떨어진 꽃잎 — 땅에 수천 장(나무 둘레에 더 많이). 인스턴스 하나.
  {
    const trees = pieces.filter((p) => p.kind === "tree");
    const petalGeo = new THREE.CircleGeometry(0.16, 6);
    petalGeo.scale(1.35, 1, 1);
    petalGeo.rotateX(-Math.PI / 2);
    const N = 4200;
    const inst = new THREE.InstancedMesh(petalGeo, standard(0xffffff, { roughness: 0.8, side: THREE.DoubleSide, emissive: 0x2a0c14, emissiveIntensity: 0.4 }), N);
    const r = rng(31);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const tints = [0xf8c3d0, 0xfbd9e2, 0xf2a9bd, 0xffe9ee];
    for (let i = 0; i < N; i++) {
      let x, z;
      if (i < N * 0.6 && trees.length) {
        const t = trees[i % trees.length];
        const a = r() * Math.PI * 2, d = Math.sqrt(r()) * 10;
        x = t.x + Math.cos(a) * d;
        z = t.z + Math.sin(a) * d;
      } else {
        x = (r() * 2 - 1) * (W - 2);
        z = (r() * 2 - 1) * (L - 2);
      }
      q.setFromEuler(new THREE.Euler((r() - 0.5) * 0.3, r() * 6.28, (r() - 0.5) * 0.3));
      const sc = 0.7 + r() * 0.6;
      m.compose(new THREE.Vector3(x, 0.05 + r() * 0.02, z), q, new THREE.Vector3(sc, sc, sc));
      inst.setMatrixAt(i, m);
      inst.setColorAt(i, new THREE.Color(tints[Math.floor(r() * tints.length)]));
    }
    inst.receiveShadow = true;
    group.add(inst);
  }

  // ── 흩날리는 꽃잎 — 맵 위 공간 전체에 1800장.
  const fallMat = petalMaterial(true, [W + 25, 30, L + 25]);
  {
    const N = 1800;
    const r = rng(9);
    const pos = new Float32Array(N * 3);
    const seed = new Float32Array(N * 4);
    const tint = new Float32Array(N * 3);
    const tints = [0xf8c3d0, 0xfbd9e2, 0xf2a9bd, 0xffe9ee].map((h) => new THREE.Color(h));
    for (let i = 0; i < N; i++) {
      pos[i * 3] = (r() * 2 - 1) * (W + 25);
      pos[i * 3 + 1] = r() * 30;
      pos[i * 3 + 2] = (r() * 2 - 1) * (L + 25);
      seed.set([r(), r(), r(), 0.22 + r() * 0.16], i * 4);
      const c = tints[Math.floor(r() * tints.length)];
      tint.set([c.r, c.g, c.b], i * 3);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geo.setAttribute("seed", new THREE.BufferAttribute(seed, 4));
    geo.setAttribute("tint", new THREE.BufferAttribute(tint, 3));
    const pts = new THREE.Points(geo, fallMat);
    pts.frustumCulled = false;
    group.add(pts);
  }
  // ── 꽃송이 테두리 꽃잎.
  const fringeMat = petalMaterial(false, [1, 1, 1]);
  {
    const n = fringe.length / 3;
    const r = rng(5);
    const seed = new Float32Array(n * 4);
    const tint = new Float32Array(n * 3);
    const tints = [0xf6b7c9, 0xf9cad6, 0xf2a6bd, 0xfbd8e1].map((h) => new THREE.Color(h));
    for (let i = 0; i < n; i++) {
      seed.set([r(), r(), r(), 0.5 + r() * 0.35], i * 4);
      const c = tints[Math.floor(r() * tints.length)];
      tint.set([c.r, c.g, c.b], i * 3);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(fringe), 3));
    geo.setAttribute("seed", new THREE.BufferAttribute(seed, 4));
    geo.setAttribute("tint", new THREE.BufferAttribute(tint, 3));
    const pts = new THREE.Points(geo, fringeMat);
    group.add(pts);
  }
  // ── 등불 번짐.
  const glowMat = glowMaterial();
  {
    const n = glowPts.length;
    const pos = new Float32Array(n * 3);
    const info = new Float32Array(n * 2);
    glowPts.forEach(([x, y, z, s, k], i) => {
      pos.set([x, y, z], i * 3);
      info.set([s, k], i * 2);
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geo.setAttribute("info", new THREE.BufferAttribute(info, 2));
    const pts = new THREE.Points(geo, glowMat);
    pts.renderOrder = 5;
    group.add(pts);
  }
  // ── 향 연기 — 향로마다 부드러운 덩어리가 피어올라 흩어진다(CPU로 옮기는 점 48개).
  const smokeN = smoke.length * 12;
  const smokePos = new Float32Array(smokeN * 3);
  const smokeLife = new Float32Array(smokeN);
  const smokeGeo = new THREE.BufferGeometry();
  smokeGeo.setAttribute("position", new THREE.BufferAttribute(smokePos, 3));
  const smokeMat = new THREE.PointsMaterial({
    map: radialGlowTexture({ key: "smoke", stops: [[0, 0.5], [0.5, 0.2], [1, 0]] }),
    color: 0xd8d0cc, size: 2.4, transparent: true, opacity: 0.35, depthWrite: false, sizeAttenuation: true,
  });
  for (let i = 0; i < smokeN; i++) smokeLife[i] = (i % 12) / 12;
  const smokePts = new THREE.Points(smokeGeo, smokeMat);
  smokePts.frustumCulled = false;
  group.add(smokePts);

  b.flush(group);
  flat.flush(group, { castShadow: false, receiveShadow: true });
  far.flush(group, { castShadow: false, receiveShadow: false });

  // ── 움직이는 것 한데 — 시간 하나로 꽃잎·물·등불·꽃송이 흔들림, 잉어와 연기는 자리를 옮긴다.
  const anim = new THREE.Object3D();
  const koiM = new THREE.Matrix4();
  const koiQ = new THREE.Quaternion();
  const koiS = new THREE.Vector3(1, 1, 1);
  const koiP = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  let t = 0;
  anim.userData.animate = (dt) => {
    t += dt;
    timeRef.value = t;
    fallMat.uniforms.uTime.value = t;
    fringeMat.uniforms.uTime.value = t;
    water.uniforms.uTime.value = t;
    glowMat.uniforms.uTime.value = t;
    M.shoji.emissiveIntensity = 0.72 + Math.sin(t * 2.1) * 0.03 + Math.sin(t * 7.3) * 0.02;
    M.paperGlow.emissiveIntensity = 1.6 + Math.sin(t * 9.1) * 0.15 * Math.sin(t * 4.7);
    koiSpots.forEach((k, i) => {
      const a = k.phase + t * k.speed * k.dir;
      const x = k.cx + Math.cos(a) * k.rx * (0.7 + 0.3 * Math.sin(a * 2.3 + i));
      const z = k.cz + Math.sin(a) * k.rz;
      const dx = -Math.sin(a) * k.rx * k.dir, dz = Math.cos(a) * k.rz * k.dir;
      koiQ.setFromAxisAngle(up, Math.atan2(-dx, -dz) + Math.PI + Math.sin(t * 6 + i) * 0.15);
      koiM.compose(koiP.set(x, 0.045, z), koiQ, koiS);
      koi.setMatrixAt(i, koiM);
    });
    koi.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < smokeN; i++) {
      smokeLife[i] += dt * 0.22;
      if (smokeLife[i] > 1) smokeLife[i] -= 1;
      const s = smoke[Math.floor(i / 12)];
      const life = smokeLife[i];
      const sway = Math.sin(t * 0.7 + i) * life * 1.4;
      smokePos[i * 3] = s[0] + sway + life * 1.2;
      smokePos[i * 3 + 1] = s[1] + life * 7;
      smokePos[i * 3 + 2] = s[2] + Math.cos(t * 0.5 + i * 1.7) * life;
    }
    smokeGeo.attributes.position.needsUpdate = true;
    smokeMat.opacity = 0.32;
  };
  decorations.push(anim);

  const bounds = { halfWidth: W, halfLength: L, wallGapHalfWidth: W };
  const env = {
    background: 0xe9a88c, fog: [0xe4ae98, 150, 640], ambient: 0.32,
    hemi: [0xffc9d6, 0x3a2c26, 0.62], sun: { color: 0xffc089, intensity: 1.25, dir: SUN_DIR },
    shadowRadius: 168,
  };
  return { colliders, obstacles, spawns, bounds, decorations, env, info: { pagodaTopY } };
}
