// 부호 있는 거리 함수(SDF)로 모양을 "깎고", 그 겉면을 삼각형 메시로 떠내는 도구 — humanModel.js가
// 사람 몸·얼굴·손·군화·조끼를 만드는 데 쓴다(사용자 요청 — "사람을 더 리얼하게 (엄청 고퀄하게)").
//
// 왜 상자·캡슐을 붙이지 않고 SDF로 깎나: 사람 몸은 근육·뼈 덩어리가 **매끄럽게 녹아 붙은** 모양이다.
// 기본 도형을 그냥 겹치면 이음매마다 각이 지고, 그게 "장난감 같은" 느낌의 거의 전부다. SDF는 두
// 모양을 smin(부드러운 합집합)으로 합칠 수 있어서, 어깨가 팔로·목이 어깨로 흐르는 곡면이 공짜로 나온다.
//
// 메시 뜨기는 "서피스 넷(surface nets)"이다 — 격자의 각 칸에서 겉면이 지나가면 꼭짓점 하나를 두고,
// 부호가 바뀌는 모서리마다 사각형 하나를 잇는다. 마칭 큐브보다 표가 필요 없고 꼭짓점이 고르게
// 퍼진다. 만든 뒤 꼭짓점을 실제 겉면으로 한 번 끌어당기고(뉴턴 한 걸음), 법선은 SDF의 기울기에서
// 바로 뽑아 매끈하게 비춘다.
//
// 비용: 모양은 캐릭터마다가 아니라 **모듈에서 한 번만** 만들고 모두가 같은 지오메트리를 나눠 쓴다
// (팀 색은 재질에만 있다). 그래도 수십만 번 함수를 부르므로, 겉면에서 먼 덩어리는 블록째 건너뛰고
// (blockSkip) 먼 부품은 경계 상자 거리만 돌려준다(bounded).

// ── 합치기 ───────────────────────────────────────────────────────────────
// 다항식 smooth-min — k 안쪽에서만 두 모양을 녹여 붙인다. k = 0이면 그냥 min이다.
export function smin(a, b, k) {
  if (k <= 0) return a < b ? a : b;
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return (a < b ? a : b) - h * h * k * 0.25;
}
// 부드러운 빼기/교집합 — smin을 뒤집은 것.
export function smax(a, b, k) {
  return -smin(-a, -b, k);
}
export function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}
export function smoothstep(e0, e1, v) {
  const t = clamp01((v - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
}

// ── 회전 ─────────────────────────────────────────────────────────────────
// 오일러 각(XYZ 순서 — three.js 기본과 같다) → "월드 → 도형 로컬" 3x3 행렬(행 우선 9개). 도형을
// 돌리는 대신 점을 거꾸로 돌린다. 워커에서도 돌아야 해서 three.js 없이 직접 계산한다.
function invRot(rot) {
  if (!rot) return null;
  const [x, y, z] = rot;
  const a = Math.cos(x), b = Math.sin(x), c = Math.cos(y), d = Math.sin(y), e = Math.cos(z), f = Math.sin(z);
  const ae = a * e, af = a * f, be = b * e, bf = b * f;
  // three.js Matrix4.makeRotationFromEuler(XYZ)의 회전 부분(열 우선이 아니라 행 우선으로 적었다).
  const m00 = c * e, m01 = -c * f, m02 = d;
  const m10 = af + be * d, m11 = ae - bf * d, m12 = -b * c;
  const m20 = bf - ae * d, m21 = be + af * d, m22 = a * c;
  // 역행렬 = 전치.
  return [m00, m10, m20, m01, m11, m21, m02, m12, m22];
}

// ── 기본 도형 ─────────────────────────────────────────────────────────────
// 모두 (x, y, z) → 거리 함수를 돌려주고, 경계 상자(aabb)를 함께 붙여 둔다 — bounded가 쓴다.
function withBox(f, minx, miny, minz, maxx, maxy, maxz) {
  f.aabb = [minx, miny, minz, maxx, maxy, maxz];
  return f;
}

// 타원체 — iq의 근사 거리(겉면 근처에서 정확, 멀수록 과소평가하지 않는다).
export function ellipsoid(c, r, rot) {
  const [cx, cy, cz] = c;
  const [rx, ry, rz] = r;
  const m = invRot(rot);
  const f = (x, y, z) => {
    let px = x - cx, py = y - cy, pz = z - cz;
    if (m) {
      const lx = m[0] * px + m[1] * py + m[2] * pz;
      const ly = m[3] * px + m[4] * py + m[5] * pz;
      pz = m[6] * px + m[7] * py + m[8] * pz;
      px = lx; py = ly;
    }
    const ax = px / rx, ay = py / ry, az = pz / rz;
    const k0 = Math.sqrt(ax * ax + ay * ay + az * az);
    const bx = ax / rx, by = ay / ry, bz = az / rz;
    const k1 = Math.sqrt(bx * bx + by * by + bz * bz);
    return k1 > 1e-9 ? (k0 * (k0 - 1)) / k1 : -Math.min(rx, ry, rz);
  };
  const R = Math.max(rx, ry, rz);
  return withBox(f, cx - R, cy - R, cz - R, cx + R, cy + R, cz + R);
}

export function sphere(c, r) {
  const [cx, cy, cz] = c;
  const f = (x, y, z) => Math.sqrt((x - cx) ** 2 + (y - cy) ** 2 + (z - cz) ** 2) - r;
  return withBox(f, cx - r, cy - r, cz - r, cx + r, cy + r, cz + r);
}

// 두 점을 잇는, 양 끝 반지름이 다른 캡슐(iq의 sdRoundCone) — 팔다리·손가락의 기본 단위.
export function roundCone(a, b, r1, r2 = r1) {
  const [ax, ay, az] = a;
  const bax = b[0] - ax, bay = b[1] - ay, baz = b[2] - az;
  const l2 = bax * bax + bay * bay + baz * baz;
  const rr = r1 - r2;
  const a2 = l2 - rr * rr;
  const il2 = 1 / l2;
  const f = (x, y, z) => {
    const pax = x - ax, pay = y - ay, paz = z - az;
    const yy = pax * bax + pay * bay + paz * baz;
    const zz = yy - l2;
    const qx = pax * l2 - bax * yy, qy = pay * l2 - bay * yy, qz = paz * l2 - baz * yy;
    const x2 = qx * qx + qy * qy + qz * qz;
    const y2 = yy * yy * l2;
    const z2 = zz * zz * l2;
    const k = Math.sign(rr) * rr * rr * x2;
    if (Math.sign(zz) * a2 * z2 > k) return Math.sqrt(x2 + z2) * il2 - r2;
    if (Math.sign(yy) * a2 * y2 < k) return Math.sqrt(x2 + y2) * il2 - r1;
    return (Math.sqrt(x2 * a2 * il2) + yy * rr) * il2 - r1;
  };
  const R = Math.max(r1, r2);
  return withBox(
    f,
    Math.min(a[0], b[0]) - R, Math.min(a[1], b[1]) - R, Math.min(a[2], b[2]) - R,
    Math.max(a[0], b[0]) + R, Math.max(a[1], b[1]) + R, Math.max(a[2], b[2]) + R,
  );
}

export function capsule(a, b, r) {
  return roundCone(a, b, r, r);
}

// 모서리가 둥근 상자 — 장비(판·주머니·버클)와 손바닥에 쓴다. half는 반 치수, round는 모서리 반지름.
export function roundBox(c, half, round, rot) {
  const [cx, cy, cz] = c;
  const hx = half[0] - round, hy = half[1] - round, hz = half[2] - round;
  const m = invRot(rot);
  const f = (x, y, z) => {
    let px = x - cx, py = y - cy, pz = z - cz;
    if (m) {
      const lx = m[0] * px + m[1] * py + m[2] * pz;
      const ly = m[3] * px + m[4] * py + m[5] * pz;
      pz = m[6] * px + m[7] * py + m[8] * pz;
      px = lx; py = ly;
    }
    const qx = Math.abs(px) - hx, qy = Math.abs(py) - hy, qz = Math.abs(pz) - hz;
    const ox = qx > 0 ? qx : 0, oy = qy > 0 ? qy : 0, oz = qz > 0 ? qz : 0;
    const inside = Math.min(Math.max(qx, Math.max(qy, qz)), 0);
    return Math.sqrt(ox * ox + oy * oy + oz * oz) + inside - round;
  };
  const R = Math.hypot(half[0], half[1], half[2]);
  return withBox(f, cx - R, cy - R, cz - R, cx + R, cy + R, cz + R);
}

// 여러 도형을 smooth-min으로 묶는다. 묶음 전체의 경계 상자에서 멀리 떨어진 점은 상자까지의 거리만
// 돌려주고 안쪽 도형을 하나도 부르지 않는다 — 얼굴 부품(코·입술·눈꺼풀)처럼 좁은 곳에 몰린 도형이
// 몸 전체 격자에서 매번 계산되지 않게 하는 것이 이 함수의 거의 전부다.
export function blend(parts, k = 0, margin = 0.05) {
  let minx = Infinity, miny = Infinity, minz = Infinity, maxx = -Infinity, maxy = -Infinity, maxz = -Infinity;
  for (const p of parts) {
    const b = p.aabb;
    if (b[0] < minx) minx = b[0];
    if (b[1] < miny) miny = b[1];
    if (b[2] < minz) minz = b[2];
    if (b[3] > maxx) maxx = b[3];
    if (b[4] > maxy) maxy = b[4];
    if (b[5] > maxz) maxz = b[5];
  }
  const n = parts.length;
  const reach = k + margin;
  const f = (x, y, z) => {
    const dx = Math.max(minx - x, 0, x - maxx);
    const dy = Math.max(miny - y, 0, y - maxy);
    const dz = Math.max(minz - z, 0, z - maxz);
    const dBox = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (dBox > reach) return dBox;
    let d = parts[0](x, y, z);
    for (let i = 1; i < n; i++) d = smin(d, parts[i](x, y, z), k);
    return d;
  };
  return withBox(f, minx, miny, minz, maxx, maxy, maxz);
}

// 경계 상자가 이미 붙은 임의의 함수를 같은 방식으로 감싼다(멀면 상자 거리).
export function bounded(fn, aabb, reach = 0.08) {
  const [minx, miny, minz, maxx, maxy, maxz] = aabb;
  const f = (x, y, z) => {
    const dx = Math.max(minx - x, 0, x - maxx);
    const dy = Math.max(miny - y, 0, y - maxy);
    const dz = Math.max(minz - z, 0, z - maxz);
    const dBox = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (dBox > reach) return dBox;
    return fn(x, y, z);
  };
  return withBox(f, ...aabb);
}

// ── 잡음 ─────────────────────────────────────────────────────────────────
// 씨앗 고정 값 잡음(-1~1) — 천 주름·머리카락 결처럼 "규칙적이지 않은" 결을 낸다. 같은 입력이면
// 언제나 같은 값이라 모델이 매번 똑같이 만들어진다.
function hash3(i, j, k) {
  let h = (i * 374761393 + j * 668265263 + k * 1274126177) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h & 0xffff) / 32767.5 - 1; // -1 ~ 1
}
export function noise3(x, y, z) {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
  const fx = x - ix, fy = y - iy, fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy), uz = fz * fz * (3 - 2 * fz);
  const c000 = hash3(ix, iy, iz), c100 = hash3(ix + 1, iy, iz);
  const c010 = hash3(ix, iy + 1, iz), c110 = hash3(ix + 1, iy + 1, iz);
  const c001 = hash3(ix, iy, iz + 1), c101 = hash3(ix + 1, iy, iz + 1);
  const c011 = hash3(ix, iy + 1, iz + 1), c111 = hash3(ix + 1, iy + 1, iz + 1);
  const x00 = c000 + (c100 - c000) * ux, x10 = c010 + (c110 - c010) * ux;
  const x01 = c001 + (c101 - c001) * ux, x11 = c011 + (c111 - c011) * ux;
  const y0 = x00 + (x10 - x00) * uy, y1 = x01 + (x11 - x01) * uy;
  return y0 + (y1 - y0) * uz;
}

// ── 메시 뜨기 ─────────────────────────────────────────────────────────────
// sdf: (x,y,z) → 거리. bounds: [minx,miny,minz,maxx,maxy,maxz]. cell: 격자 간격.
// 돌려주는 것: { positions: Float32Array, normals: Float32Array, indices: Uint32Array }.
export function meshSDF(sdf, bounds, cell) {
  const [x0, y0, z0, x1, y1, z1] = bounds;
  const nx = Math.ceil((x1 - x0) / cell) + 1;
  const ny = Math.ceil((y1 - y0) / cell) + 1;
  const nz = Math.ceil((z1 - z0) / cell) + 1;
  const sxy = nx * ny;
  const field = new Float32Array(sxy * nz);

  // 거친 격자(4칸 간격)를 먼저 재고, 겉면이 지나갈 수 없는 거친 칸은 고운 점을 재지 않고 모서리 값으로
  // 메운다 — 어떤 점이든 가장 가까운 모서리까지는 거친 칸 대각선의 절반 안이므로, 여덟 모서리가 모두
  // 그보다 멀고 부호가 같으면 칸 안에 겉면이 없다. 고운 점은 겉면 둘레의 얇은 띠에서만 잰다.
  const S = 4;
  const cxn = Math.ceil((nx - 1) / S) + 1, cyn = Math.ceil((ny - 1) / S) + 1, czn = Math.ceil((nz - 1) / S) + 1;
  const coarse = new Float32Array(cxn * cyn * czn);
  const gi = (c, n) => Math.min(c * S, n - 1);
  for (let k = 0; k < czn; k++)
    for (let j = 0; j < cyn; j++)
      for (let i = 0; i < cxn; i++)
        coarse[(k * cyn + j) * cxn + i] = sdf(x0 + gi(i, nx) * cell, y0 + gi(j, ny) * cell, z0 + gi(k, nz) * cell);
  const thr = S * cell * 0.87 * 1.3 + cell * 0.5;
  for (let ck = 0; ck < czn - 1; ck++) {
    for (let cj = 0; cj < cyn - 1; cj++) {
      for (let ci = 0; ci < cxn - 1; ci++) {
        const c0 = (ck * cyn + cj) * cxn + ci;
        const v000 = coarse[c0], v100 = coarse[c0 + 1], v010 = coarse[c0 + cxn], v110 = coarse[c0 + cxn + 1];
        const c1 = c0 + cxn * cyn;
        const v001 = coarse[c1], v101 = coarse[c1 + 1], v011 = coarse[c1 + cxn], v111 = coarse[c1 + cxn + 1];
        const i0 = ci * S, j0 = cj * S, k0 = ck * S;
        const i1 = Math.min(i0 + S, nx - 1), j1 = Math.min(j0 + S, ny - 1), k1 = Math.min(k0 + S, nz - 1);
        const mn = Math.min(Math.abs(v000), Math.abs(v100), Math.abs(v010), Math.abs(v110), Math.abs(v001), Math.abs(v101), Math.abs(v011), Math.abs(v111));
        const allPos = v000 > 0 && v100 > 0 && v010 > 0 && v110 > 0 && v001 > 0 && v101 > 0 && v011 > 0 && v111 > 0;
        const allNeg = v000 < 0 && v100 < 0 && v010 < 0 && v110 < 0 && v001 < 0 && v101 < 0 && v011 < 0 && v111 < 0;
        if (mn > thr && (allPos || allNeg)) {
          const fill = allPos ? mn : -mn;
          for (let k = k0; k <= k1; k++)
            for (let j = j0; j <= j1; j++) {
              const row = k * sxy + j * nx;
              for (let i = i0; i <= i1; i++) field[row + i] = fill;
            }
          continue;
        }
        for (let k = k0; k <= k1; k++) {
          const z = z0 + k * cell;
          for (let j = j0; j <= j1; j++) {
            const y = y0 + j * cell;
            const row = k * sxy + j * nx;
            for (let i = i0; i <= i1; i++) field[row + i] = sdf(x0 + i * cell, y, z);
          }
        }
      }
    }
  }

  // 칸마다 꼭짓점 — 부호가 바뀌는 모서리들의 교차점 평균.
  const cnx = nx - 1, cny = ny - 1, cnz = nz - 1;
  const cellVert = new Int32Array(cnx * cny * cnz).fill(-1);
  const pos = [];
  const corner = new Float32Array(8);
  // 정육면체 모서리 12개(꼭짓점 번호 쌍). 꼭짓점 번호 = i + 2j + 4k.
  const EDGES = [0, 1, 2, 3, 4, 5, 6, 7, 0, 2, 1, 3, 4, 6, 5, 7, 0, 4, 1, 5, 2, 6, 3, 7];
  for (let k = 0; k < cnz; k++) {
    for (let j = 0; j < cny; j++) {
      for (let i = 0; i < cnx; i++) {
        const base = k * sxy + j * nx + i;
        corner[0] = field[base];
        corner[1] = field[base + 1];
        corner[2] = field[base + nx];
        corner[3] = field[base + nx + 1];
        corner[4] = field[base + sxy];
        corner[5] = field[base + sxy + 1];
        corner[6] = field[base + sxy + nx];
        corner[7] = field[base + sxy + nx + 1];
        let mask = 0;
        for (let c = 0; c < 8; c++) if (corner[c] < 0) mask |= 1 << c;
        if (mask === 0 || mask === 255) continue;
        let ax = 0, ay = 0, az = 0, cnt = 0;
        for (let e = 0; e < 24; e += 2) {
          const a = EDGES[e], b = EDGES[e + 1];
          const va = corner[a], vb = corner[b];
          if ((va < 0) === (vb < 0)) continue;
          const t = va / (va - vb);
          ax += (a & 1) + ((b & 1) - (a & 1)) * t;
          ay += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t;
          az += ((a >> 2) & 1) + (((b >> 2) & 1) - ((a >> 2) & 1)) * t;
          cnt++;
        }
        cellVert[k * cnx * cny + j * cnx + i] = pos.length / 3;
        pos.push(x0 + (i + ax / cnt) * cell, y0 + (j + ay / cnt) * cell, z0 + (k + az / cnt) * cell);
      }
    }
  }

  // 부호가 바뀌는 격자 모서리마다 그 모서리를 둘러싼 네 칸의 꼭짓점을 사각형으로 잇는다.
  const idx = [];
  const cellAt = (i, j, k) => cellVert[k * cnx * cny + j * cnx + i];
  const quad = (a, b, c, d, flip) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    if (flip) { const t = b; b = d; d = t; }
    // 짧은 대각선으로 나눠야 삼각형이 덜 찌그러진다.
    const dac = (pos[a * 3] - pos[c * 3]) ** 2 + (pos[a * 3 + 1] - pos[c * 3 + 1]) ** 2 + (pos[a * 3 + 2] - pos[c * 3 + 2]) ** 2;
    const dbd = (pos[b * 3] - pos[d * 3]) ** 2 + (pos[b * 3 + 1] - pos[d * 3 + 1]) ** 2 + (pos[b * 3 + 2] - pos[d * 3 + 2]) ** 2;
    if (dac <= dbd) idx.push(a, b, c, a, c, d);
    else idx.push(a, b, d, b, c, d);
  };
  for (let k = 1; k < cnz; k++) {
    for (let j = 1; j < cny; j++) {
      for (let i = 0; i < cnx; i++) {
        const v0 = field[k * sxy + j * nx + i], v1 = field[k * sxy + j * nx + i + 1];
        if ((v0 < 0) === (v1 < 0)) continue;
        quad(cellAt(i, j - 1, k - 1), cellAt(i, j, k - 1), cellAt(i, j, k), cellAt(i, j - 1, k), v0 >= 0);
      }
    }
  }
  for (let k = 1; k < cnz; k++) {
    for (let j = 0; j < cny; j++) {
      for (let i = 1; i < cnx; i++) {
        const v0 = field[k * sxy + j * nx + i], v1 = field[k * sxy + (j + 1) * nx + i];
        if ((v0 < 0) === (v1 < 0)) continue;
        quad(cellAt(i - 1, j, k - 1), cellAt(i - 1, j, k), cellAt(i, j, k), cellAt(i, j, k - 1), v0 >= 0);
      }
    }
  }
  for (let k = 0; k < cnz; k++) {
    for (let j = 1; j < cny; j++) {
      for (let i = 1; i < cnx; i++) {
        const v0 = field[k * sxy + j * nx + i], v1 = field[(k + 1) * sxy + j * nx + i];
        if ((v0 < 0) === (v1 < 0)) continue;
        quad(cellAt(i - 1, j - 1, k), cellAt(i, j - 1, k), cellAt(i, j, k), cellAt(i - 1, j, k), v0 >= 0);
      }
    }
  }

  return { positions: new Float32Array(pos), indices: new Uint32Array(idx) };
}

// 꼭짓점을 실제 겉면으로 끌어당기고(뉴턴 걸음, 한 번에 maxMove 이상은 못 움직인다), 법선을 SDF의
// 기울기에서 뽑는다 — 면 법선을 평균하는 것보다 훨씬 매끈하다(간소화한 성긴 메시도 매끈하게 비친다).
// 마지막으로 면의 감김이 법선과 반대인 삼각형을 뒤집는다(안전장치).
export function refineMesh(sdf, mesh, h, iterations = 1, maxMove = h * 2) {
  const { positions, indices } = mesh;
  const n = positions.length / 3;
  const normals = new Float32Array(n * 3);
  const e = h * 0.5;
  for (let v = 0; v < n; v++) {
    let x = positions[v * 3], y = positions[v * 3 + 1], z = positions[v * 3 + 2];
    for (let it = 0; it < iterations; it++) {
      const d = sdf(x, y, z);
      const gx = sdf(x + e, y, z) - d, gy = sdf(x, y + e, z) - d, gz = sdf(x, y, z + e) - d;
      const g2 = (gx * gx + gy * gy + gz * gz) / (e * e);
      if (g2 < 1e-8) break;
      const s = d / g2 / e;
      let mx = gx * s, my = gy * s, mz = gz * s;
      const m = Math.sqrt(mx * mx + my * my + mz * mz);
      if (m > maxMove) { const c = maxMove / m; mx *= c; my *= c; mz *= c; }
      x -= mx; y -= my; z -= mz;
    }
    positions[v * 3] = x; positions[v * 3 + 1] = y; positions[v * 3 + 2] = z;
    const gx = sdf(x + h, y, z) - sdf(x - h, y, z);
    const gy = sdf(x, y + h, z) - sdf(x, y - h, z);
    const gz = sdf(x, y, z + h) - sdf(x, y, z - h);
    const gl = Math.sqrt(gx * gx + gy * gy + gz * gz) || 1;
    normals[v * 3] = gx / gl; normals[v * 3 + 1] = gy / gl; normals[v * 3 + 2] = gz / gl;
  }
  for (let t = 0; t < indices.length; t += 3) {
    const a = indices[t] * 3, b = indices[t + 1] * 3, c = indices[t + 2] * 3;
    const ux = positions[b] - positions[a], uy = positions[b + 1] - positions[a + 1], uz = positions[b + 2] - positions[a + 2];
    const wx = positions[c] - positions[a], wy = positions[c + 1] - positions[a + 1], wz = positions[c + 2] - positions[a + 2];
    const fx = uy * wz - uz * wy, fy = uz * wx - ux * wz, fz = ux * wy - uy * wx;
    const nx2 = normals[a] + normals[b] + normals[c];
    const ny2 = normals[a + 1] + normals[b + 1] + normals[c + 1];
    const nz2 = normals[a + 2] + normals[b + 2] + normals[c + 2];
    if (fx * nx2 + fy * ny2 + fz * nz2 < 0) {
      const tmp = indices[t + 1];
      indices[t + 1] = indices[t + 2];
      indices[t + 2] = tmp;
    }
  }
  return { positions, normals, indices };
}

// ── 간소화 (2차 오차 거리, Garland–Heckbert / Forstmann 방식) ──────────────────
// 서피스 넷은 어디서나 같은 촘촘함이라, 눈꺼풀·손가락처럼 잘아야 하는 곳에 맞추면 평평한 등판까지
// 삼각형이 넘쳐난다(한 명에 28만 개). 모서리를 하나씩 접되 "모양이 덜 변하는" 모서리부터 접는다 —
// 평평한 곳은 크게 성겨지고, 굽은 곳·좁은 곳은 남는다. 면이 뒤집히는 접기는 건너뛴다.
export function decimate(mesh, target, aggressiveness = 7) {
  const nV = mesh.positions.length / 3;
  let nT = mesh.indices.length / 3;
  if (nT <= target) return { positions: mesh.positions.slice(), indices: mesh.indices.slice() };
  const P = Float64Array.from(mesh.positions);
  const Q = new Float64Array(nV * 10);
  const border = new Uint8Array(nV);
  const tstart = new Int32Array(nV);
  const tcount = new Int32Array(nV);
  let TV = Int32Array.from(mesh.indices);
  let TE = new Float64Array(nT * 4);
  let TD = new Uint8Array(nT);
  let TDi = new Uint8Array(nT);
  let TN = new Float64Array(nT * 3);
  let refT = new Int32Array(nT * 3 * 2);
  let refV = new Int8Array(nT * 3 * 2);
  let refLen = 0;
  const qs = new Float64Array(10);
  const pres = new Float64Array(3);
  const tmpP = new Float64Array(3);
  let del0 = new Uint8Array(64);
  let del1 = new Uint8Array(64);
  const nT0 = nT;
  let deleted = 0;

  const vErr = (q, x, y, z) =>
    q[0] * x * x + 2 * q[1] * x * y + 2 * q[2] * x * z + 2 * q[3] * x + q[4] * y * y + 2 * q[5] * y * z + 2 * q[6] * y + q[7] * z * z + 2 * q[8] * z + q[9];
  const det = (m, a11, a12, a13, a21, a22, a23, a31, a32, a33) =>
    m[a11] * m[a22] * m[a33] + m[a13] * m[a21] * m[a32] + m[a12] * m[a23] * m[a31] - m[a13] * m[a22] * m[a31] - m[a11] * m[a23] * m[a32] - m[a12] * m[a21] * m[a33];

  function calcError(i1, i2, out) {
    for (let k = 0; k < 10; k++) qs[k] = Q[i1 * 10 + k] + Q[i2 * 10 + k];
    const x1 = P[i1 * 3], y1 = P[i1 * 3 + 1], z1 = P[i1 * 3 + 2];
    const x2 = P[i2 * 3], y2 = P[i2 * 3 + 1], z2 = P[i2 * 3 + 2];
    const dd = det(qs, 0, 1, 2, 1, 4, 5, 2, 5, 7);
    if (dd !== 0 && !(border[i1] & border[i2])) {
      const x = (-1 / dd) * det(qs, 1, 2, 3, 4, 5, 6, 5, 7, 8);
      const y = (1 / dd) * det(qs, 0, 2, 3, 1, 5, 6, 2, 7, 8);
      const z = (-1 / dd) * det(qs, 0, 1, 3, 1, 4, 6, 2, 5, 8);
      // 거의 평평한 곳은 행렬이 나빠 최적점이 엉뚱하게 멀리 튄다 — 모서리 길이보다 멀면 버린다.
      const mx = (x1 + x2) / 2, my = (y1 + y2) / 2, mz = (z1 + z2) / 2;
      const el2 = (x1 - x2) ** 2 + (y1 - y2) ** 2 + (z1 - z2) ** 2;
      if ((x - mx) ** 2 + (y - my) ** 2 + (z - mz) ** 2 <= el2) {
        out[0] = x; out[1] = y; out[2] = z;
        return vErr(qs, x, y, z);
      }
    }
    const mx = (x1 + x2) / 2, my = (y1 + y2) / 2, mz = (z1 + z2) / 2;
    const e1 = vErr(qs, x1, y1, z1), e2 = vErr(qs, x2, y2, z2), e3 = vErr(qs, mx, my, mz);
    const e = Math.min(e1, e2, e3);
    if (e === e3) { out[0] = mx; out[1] = my; out[2] = mz; }
    else if (e === e1) { out[0] = x1; out[1] = y1; out[2] = z1; }
    else { out[0] = x2; out[1] = y2; out[2] = z2; }
    return e;
  }

  function flipped(px, py, pz, i0, i1, del) {
    const ts = tstart[i0], tc = tcount[i0];
    for (let k = 0; k < tc; k++) {
      const t = refT[ts + k];
      if (TD[t]) continue;
      const s = refV[ts + k];
      const id1 = TV[t * 3 + ((s + 1) % 3)], id2 = TV[t * 3 + ((s + 2) % 3)];
      if (id1 === i1 || id2 === i1) { del[k] = 1; continue; }
      let ax = P[id1 * 3] - px, ay = P[id1 * 3 + 1] - py, az = P[id1 * 3 + 2] - pz;
      let bx = P[id2 * 3] - px, by = P[id2 * 3 + 1] - py, bz = P[id2 * 3 + 2] - pz;
      const la = Math.sqrt(ax * ax + ay * ay + az * az) || 1, lb = Math.sqrt(bx * bx + by * by + bz * bz) || 1;
      ax /= la; ay /= la; az /= la; bx /= lb; by /= lb; bz /= lb;
      if (Math.abs(ax * bx + ay * by + az * bz) > 0.999) return true;
      let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx;
      const ln = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
      nx /= ln; ny /= ln; nz /= ln;
      del[k] = 0;
      if (nx * TN[t * 3] + ny * TN[t * 3 + 1] + nz * TN[t * 3 + 2] < 0.2) return true;
    }
    return false;
  }

  function pushRef(t, s) {
    if (refLen >= refT.length) {
      const nt = new Int32Array(refT.length * 2); nt.set(refT); refT = nt;
      const nv = new Int8Array(refV.length * 2); nv.set(refV); refV = nv;
    }
    refT[refLen] = t; refV[refLen] = s; refLen++;
  }

  function updateTriangles(i0, iv, del) {
    const ts = tstart[iv], tc = tcount[iv];
    for (let k = 0; k < tc; k++) {
      const t = refT[ts + k], s = refV[ts + k];
      if (TD[t]) continue;
      if (del[k]) { TD[t] = 1; deleted++; continue; }
      TV[t * 3 + s] = i0;
      TDi[t] = 1;
      TE[t * 4] = calcError(TV[t * 3], TV[t * 3 + 1], tmpP);
      TE[t * 4 + 1] = calcError(TV[t * 3 + 1], TV[t * 3 + 2], tmpP);
      TE[t * 4 + 2] = calcError(TV[t * 3 + 2], TV[t * 3], tmpP);
      TE[t * 4 + 3] = Math.min(TE[t * 4], TE[t * 4 + 1], TE[t * 4 + 2]);
      pushRef(t, s);
    }
  }

  function updateMesh(iteration) {
    if (iteration > 0) {
      let dst = 0;
      for (let t = 0; t < nT; t++) {
        if (TD[t]) continue;
        if (dst !== t) {
          TV[dst * 3] = TV[t * 3]; TV[dst * 3 + 1] = TV[t * 3 + 1]; TV[dst * 3 + 2] = TV[t * 3 + 2];
          for (let k = 0; k < 4; k++) TE[dst * 4 + k] = TE[t * 4 + k];
          TN[dst * 3] = TN[t * 3]; TN[dst * 3 + 1] = TN[t * 3 + 1]; TN[dst * 3 + 2] = TN[t * 3 + 2];
        }
        TD[dst] = 0;
        dst++;
      }
      nT = dst;
    }
    tcount.fill(0);
    for (let t = 0; t < nT; t++) for (let j = 0; j < 3; j++) tcount[TV[t * 3 + j]]++;
    let acc = 0;
    for (let v = 0; v < nV; v++) { tstart[v] = acc; acc += tcount[v]; tcount[v] = 0; }
    if (refT.length < nT * 3) { refT = new Int32Array(nT * 6); refV = new Int8Array(nT * 6); }
    for (let t = 0; t < nT; t++) {
      for (let j = 0; j < 3; j++) {
        const v = TV[t * 3 + j];
        refT[tstart[v] + tcount[v]] = t;
        refV[tstart[v] + tcount[v]] = j;
        tcount[v]++;
      }
    }
    refLen = nT * 3;
    if (iteration === 0) {
      // 경계 꼭짓점 — 닫힌 메시라 보통 없지만, 상자 끝에 닿아 열린 곳이 생기면 그 둘레를 지킨다.
      const seen = new Map();
      for (let v = 0; v < nV; v++) {
        seen.clear();
        for (let k = 0; k < tcount[v]; k++) {
          const t = refT[tstart[v] + k];
          for (let j = 0; j < 3; j++) {
            const id = TV[t * 3 + j];
            seen.set(id, (seen.get(id) ?? 0) + 1);
          }
        }
        for (const [id, c] of seen) if (c === 1) border[id] = 1;
      }
      Q.fill(0);
      for (let t = 0; t < nT; t++) {
        const a = TV[t * 3], b = TV[t * 3 + 1], c = TV[t * 3 + 2];
        const ux = P[b * 3] - P[a * 3], uy = P[b * 3 + 1] - P[a * 3 + 1], uz = P[b * 3 + 2] - P[a * 3 + 2];
        const wx = P[c * 3] - P[a * 3], wy = P[c * 3 + 1] - P[a * 3 + 1], wz = P[c * 3 + 2] - P[a * 3 + 2];
        let nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
        const ln = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
        nx /= ln; ny /= ln; nz /= ln;
        TN[t * 3] = nx; TN[t * 3 + 1] = ny; TN[t * 3 + 2] = nz;
        const d = -(nx * P[a * 3] + ny * P[a * 3 + 1] + nz * P[a * 3 + 2]);
        const m = [nx * nx, nx * ny, nx * nz, nx * d, ny * ny, ny * nz, ny * d, nz * nz, nz * d, d * d];
        for (const v of [a, b, c]) for (let k = 0; k < 10; k++) Q[v * 10 + k] += m[k];
      }
      for (let t = 0; t < nT; t++) {
        TE[t * 4] = calcError(TV[t * 3], TV[t * 3 + 1], tmpP);
        TE[t * 4 + 1] = calcError(TV[t * 3 + 1], TV[t * 3 + 2], tmpP);
        TE[t * 4 + 2] = calcError(TV[t * 3 + 2], TV[t * 3], tmpP);
        TE[t * 4 + 3] = Math.min(TE[t * 4], TE[t * 4 + 1], TE[t * 4 + 2]);
      }
    }
  }

  for (let iter = 0; iter < 100; iter++) {
    if (nT0 - deleted <= target) break;
    if (iter % 5 === 0) updateMesh(iter);
    TDi.fill(0, 0, nT);
    const threshold = 1e-9 * Math.pow(iter + 3, aggressiveness);
    for (let t = 0; t < nT; t++) {
      if (TE[t * 4 + 3] > threshold || TD[t] || TDi[t]) continue;
      for (let j = 0; j < 3; j++) {
        if (TE[t * 4 + j] >= threshold) continue;
        const i0 = TV[t * 3 + j], i1 = TV[t * 3 + ((j + 1) % 3)];
        if (border[i0] !== border[i1]) continue;
        calcError(i0, i1, pres);
        if (del0.length < tcount[i0]) del0 = new Uint8Array(tcount[i0] * 2);
        if (del1.length < tcount[i1]) del1 = new Uint8Array(tcount[i1] * 2);
        if (flipped(pres[0], pres[1], pres[2], i0, i1, del0)) continue;
        if (flipped(pres[0], pres[1], pres[2], i1, i0, del1)) continue;
        P[i0 * 3] = pres[0]; P[i0 * 3 + 1] = pres[1]; P[i0 * 3 + 2] = pres[2];
        for (let k = 0; k < 10; k++) Q[i0 * 10 + k] += Q[i1 * 10 + k];
        const ts = refLen;
        updateTriangles(i0, i0, del0);
        updateTriangles(i0, i1, del1);
        const tc = refLen - ts;
        if (tc <= tcount[i0]) {
          refT.copyWithin(tstart[i0], ts, ts + tc);
          refV.copyWithin(tstart[i0], ts, ts + tc);
        } else tstart[i0] = ts;
        tcount[i0] = tc;
        break;
      }
      if (nT0 - deleted <= target) break;
    }
  }

  // 남은 삼각형·꼭짓점만 모은다.
  const used = new Int32Array(nV).fill(-1);
  const outIdx = [];
  for (let t = 0; t < nT; t++) {
    if (TD[t]) continue;
    outIdx.push(TV[t * 3], TV[t * 3 + 1], TV[t * 3 + 2]);
  }
  const outPos = [];
  for (let i = 0; i < outIdx.length; i++) {
    const v = outIdx[i];
    if (used[v] < 0) {
      used[v] = outPos.length / 3;
      outPos.push(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]);
    }
    outIdx[i] = used[v];
  }
  return { positions: new Float32Array(outPos), indices: new Uint32Array(outIdx) };
}
