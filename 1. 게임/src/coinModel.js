// 코인 3D 모형(사용자 요청 — "상품에 있는 무기 미리보기, 코인 미리보기, 보석 미리보기"). 충전 화면과 상점 상품의 코인 그림이
// 이 모형을 쓴다. 톱니를 새긴 테두리, 오목한 면, 돋을새김 별까지 메뉴의 코인 아이콘(#coinIconSym)과 같은 생김새다.
// 패키지가 클수록 더미가 커진다 — 보석 더미(gemPreview.js)와 같은 규칙이고, 알 수는 그림일 뿐 지급량과 같지 않다.
import * as THREE from "three";
import { studioEnv } from "./studioEnv.js";

const TAU = Math.PI * 2;
const HALF = 0.075; // 두께의 절반

function coinLook() {
  const envMap = studioEnv();
  const gold = (color, roughness) => new THREE.MeshStandardMaterial({
    color, metalness: 1, roughness, envMap, envMapIntensity: 1.7, emissive: 0x4a2c04, emissiveIntensity: 0.32,
  });
  const face = new THREE.LatheGeometry([
    [0, 0.058], [0.46, 0.054], [0.74, 0.05], [0.8, 0.05], [0.83, 0.07], [0.88, 0.079], [0.94, 0.076], [0.985, 0.062], [1, HALF * 0.55],
  ].map(([r, y]) => new THREE.Vector2(r, y)), 72);
  // 둘레의 톱니(밀링) — 윤곽을 번갈아 들쭉날쭉하게 민다.
  const TEETH = 88;
  const rim = new THREE.Shape();
  for (let i = 0; i < TEETH * 2; i++) {
    const a = (i / (TEETH * 2)) * TAU;
    const r = i % 2 ? 0.982 : 1;
    if (i === 0) rim.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else rim.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  rim.closePath();
  const edge = new THREE.ExtrudeGeometry(rim, { depth: HALF * 1.1, bevelEnabled: false, curveSegments: 1 });
  edge.translate(0, 0, -HALF * 0.55);
  edge.rotateX(Math.PI / 2);
  // 돋을새김 별.
  const star = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = Math.PI / 2 + (i / 10) * TAU;
    const r = i % 2 ? 0.26 : 0.6;
    if (i === 0) star.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else star.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  star.closePath();
  const emblem = new THREE.ExtrudeGeometry(star, { depth: 0.012, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.034, bevelSegments: 2 });
  emblem.rotateX(-Math.PI / 2);
  emblem.translate(0, 0.052, 0);
  const groove = new THREE.TorusGeometry(0.72, 0.009, 6, 72);
  groove.rotateX(Math.PI / 2);
  groove.translate(0, 0.054, 0);
  return { face, edge, emblem, groove, body: gold(0xffc84e, 0.22), side: gold(0xe0a436, 0.3), raised: gold(0xffdc84, 0.16) };
}

let look = null;
// 동전 한 닢 — 지름 2, 납작한 면이 y축을 본다.
export function buildCoin() {
  look ??= coinLook();
  const coin = new THREE.Group();
  coin.add(new THREE.Mesh(look.edge, look.side));
  for (const side of [1, -1]) {
    const faceSide = new THREE.Group();
    faceSide.rotation.x = side > 0 ? 0 : Math.PI;
    faceSide.add(new THREE.Mesh(look.face, look.body), new THREE.Mesh(look.emblem, look.raised), new THREE.Mesh(look.groove, look.side));
    coin.add(faceSide);
  }
  return coin;
}

// 패키지별 더미 — [더미 자리 x, z, 높이] 탑들과 곁에 기대거나 눕힌 동전.
const STACKS = {
  1: { towers: [], leaning: [[0, 0, 1.25, 0, 0]] },
  5: { towers: [[-0.55, 0.1, 4]], leaning: [[0.82, 0.25, 1.05, 0.95, 0.3]] },
  10: { towers: [[-0.72, 0.15, 6], [0.5, -0.32, 3]], leaning: [[0.88, 0.62, 0.9, 0.95, -0.4]] },
  20: { towers: [[-0.95, 0.05, 8], [0.28, -0.55, 6], [0.98, 0.34, 3]], leaning: [[0.02, 0.9, 0.8, 0.9, 0.5], [-1.5, 0.92, 0.72, 0.3, 1.1], [1.7, -0.4, 0.72, 0.2, 2.2]] },
};

function seeded(seed) {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

// 지급량을 가장 가까운 그림으로 고른다 — 상점 상품은 관리자가 정한 아무 수나 담을 수 있다.
export function coinPileFor(coins) {
  if (coins <= 2) return 1;
  if (coins <= 7) return 5;
  if (coins <= 15) return 10;
  return 20;
}

// 코인 더미 하나. 카메라에 다 들어오도록 스스로 크기를 맞춘다.
export function buildCoinPile(pile) {
  const plan = STACKS[pile] ?? STACKS[1];
  const random = seeded(pile * 13 + 5);
  const group = new THREE.Group();
  const scale = 0.62;
  for (const [x, z, count] of plan.towers) {
    for (let i = 0; i < count; i++) {
      const coin = buildCoin();
      coin.scale.setScalar(scale);
      coin.position.set(x + (random() - 0.5) * 0.05, (i + 0.5) * HALF * 2 * scale, z + (random() - 0.5) * 0.05);
      coin.rotation.set((random() - 0.5) * 0.03, random() * TAU, (random() - 0.5) * 0.03);
      group.add(coin);
    }
  }
  for (const [x, z, y, tilt, turn] of plan.leaning) {
    const coin = buildCoin();
    coin.scale.setScalar(scale * (plan.towers.length ? 1 : 1.42));
    coin.position.set(x, y * scale, z);
    coin.rotation.set(plan.towers.length ? tilt : Math.PI / 2 - 0.16, turn, 0, "YXZ");
    group.add(coin);
  }
  const holder = new THREE.Group();
  holder.add(group);
  const box = new THREE.Box3().setFromObject(group);
  group.position.sub(box.getCenter(new THREE.Vector3()));
  const size = box.getSize(new THREE.Vector3());
  holder.scale.setScalar(Math.min(1, 1.36 / (Math.max(size.x, size.y, size.z) / 2)));
  return holder;
}
