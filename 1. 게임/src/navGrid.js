// 봇 길찾기용 격자 + A* — 사용자 요청 "봇이 더 똑똑하게"의 핵심이다.
//
// 지난 버전의 봇은 **국소 판단만** 했다: 막히면 옆으로 비껴가고, 끼면 "목표 쪽으로 가장 많이
// 돌아가는 방향"으로 탈출했다. 그런데 ㄱ자 엄폐물 안쪽처럼 **목표에서 일단 멀어져야 돌아갈
// 수 있는** 지형에서는, 벽 끝까지 나가는 데 성공하고도 "목표 쪽이 가장 좋은 방향"이라며 다시
// 대각선으로 걷다가 같은 벽을 타고 모서리로 되돌아갔다(테스트에서 40번 중 15번). 국소 판단으로는
// 이 함정을 원리적으로 풀 수 없다 — 지형 전체를 보고 **경로**를 계산해야 한다.
//
// 그래서 맵을 2유닛 격자로 나눠 "몸이 들어갈 수 없는 칸"을 표시해 두고(충돌 상자를 몸 반지름만큼
// 부풀린다), A*로 최단 경로를 찾은 뒤, 직선으로 이어 갈 수 있는 중간점은 지워(문자열 당기기)
// 매끄러운 몇 개의 꺾는 점만 남긴다. 3D·렌더링과 무관한 순수 계산이라 따로 떼어 둔다.

const SQRT2 = Math.SQRT2;

// colliders: Box3 배열(min/max만 쓴다), bounds: { halfWidth, halfLength }
// radius: 몸 반지름(이만큼 부풀린다), minHeight: 이보다 낮은 상자는 넘어 다닐 수 있어 무시한다.
export function buildNavGrid(colliders, bounds, { cell = 2, radius = 1.6, minHeight = 2, ceilingAbove = 6 } = {}) {
  const cols = Math.ceil((bounds.halfWidth * 2) / cell);
  const rows = Math.ceil((bounds.halfLength * 2) / cell);
  const ox = -bounds.halfWidth;
  const oz = -bounds.halfLength;
  const blocked = new Uint8Array(cols * rows);
  const inflate = radius + 0.3;
  for (const box of colliders) {
    if (box.max.y - box.min.y < minHeight) continue;
    // 머리 위 상자(천장)는 길을 막지 않는다 — 땅에서 키 높이 안쪽에 걸쳐 있는 상자만 벽이다.
    if (box.min.y > ceilingAbove || box.max.y < 0.2) continue;
    // 부풀린 상자가 덮는 칸 범위만 돈다(전체 격자 × 상자 수를 다 돌지 않는다).
    const c0 = Math.max(0, Math.floor((box.min.x - inflate - ox) / cell));
    const c1 = Math.min(cols - 1, Math.floor((box.max.x + inflate - ox) / cell));
    const r0 = Math.max(0, Math.floor((box.min.z - inflate - oz) / cell));
    const r1 = Math.min(rows - 1, Math.floor((box.max.z + inflate - oz) / cell));
    for (let r = r0; r <= r1; r++) {
      const z = oz + (r + 0.5) * cell;
      for (let c = c0; c <= c1; c++) {
        const x = ox + (c + 0.5) * cell;
        if (x > box.min.x - inflate && x < box.max.x + inflate && z > box.min.z - inflate && z < box.max.z + inflate) {
          blocked[r * cols + c] = 1;
        }
      }
    }
  }
  // 맵 가장자리 한 칸은 막는다 — 경계에 붙어 걸으면 몸이 맵 밖으로 밀린다.
  for (let c = 0; c < cols; c++) { blocked[c] = 1; blocked[(rows - 1) * cols + c] = 1; }
  for (let r = 0; r < rows; r++) { blocked[r * cols] = 1; blocked[r * cols + cols - 1] = 1; }
  return { cols, rows, cell, ox, oz, blocked };
}

function cellOf(grid, x, z) {
  const c = Math.min(grid.cols - 1, Math.max(0, Math.floor((x - grid.ox) / grid.cell)));
  const r = Math.min(grid.rows - 1, Math.max(0, Math.floor((z - grid.oz) / grid.cell)));
  return r * grid.cols + c;
}

function centerOf(grid, idx) {
  const c = idx % grid.cols;
  const r = (idx - c) / grid.cols;
  return { x: grid.ox + (c + 0.5) * grid.cell, z: grid.oz + (r + 0.5) * grid.cell };
}

// 막힌 칸에 서 있으면(벽에 바짝 붙어 부풀린 범위 안) 가장 가까운 빈칸에서 출발한다.
function nearestFree(grid, idx) {
  if (!grid.blocked[idx]) return idx;
  const c0 = idx % grid.cols;
  const r0 = (idx - c0) / grid.cols;
  for (let ring = 1; ring < 8; ring++) {
    let best = -1;
    let bestD = Infinity;
    for (let dr = -ring; dr <= ring; dr++) {
      for (let dc = -ring; dc <= ring; dc++) {
        if (Math.max(Math.abs(dr), Math.abs(dc)) !== ring) continue;
        const r = r0 + dr;
        const c = c0 + dc;
        if (r < 0 || c < 0 || r >= grid.rows || c >= grid.cols) continue;
        const i = r * grid.cols + c;
        if (grid.blocked[i]) continue;
        const d = dr * dr + dc * dc;
        if (d < bestD) { bestD = d; best = i; }
      }
    }
    if (best >= 0) return best;
  }
  return -1;
}

// 두 점 사이를 직선으로 걸어갈 수 있나 — 반 칸 간격으로 찍어 막힌 칸이 있는지 본다.
export function lineClear(grid, ax, az, bx, bz) {
  const dist = Math.hypot(bx - ax, bz - az);
  const steps = Math.max(1, Math.ceil(dist / (grid.cell * 0.4)));
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    if (grid.blocked[cellOf(grid, ax + (bx - ax) * t, az + (bz - az) * t)]) return false;
  }
  return true;
}

// 작은 이진 힙 — A*의 열린 목록.
class MinHeap {
  constructor() { this.items = []; this.keys = []; }
  get size() { return this.items.length; }
  push(item, key) {
    const a = this.items, k = this.keys;
    a.push(item); k.push(key);
    let i = a.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (k[p] <= k[i]) break;
      [a[p], a[i]] = [a[i], a[p]]; [k[p], k[i]] = [k[i], k[p]];
      i = p;
    }
  }
  pop() {
    const a = this.items, k = this.keys;
    const top = a[0];
    const lastA = a.pop(), lastK = k.pop();
    if (a.length) {
      a[0] = lastA; k[0] = lastK;
      let i = 0;
      for (;;) {
        const l = i * 2 + 1, r = l + 1;
        let m = i;
        if (l < a.length && k[l] < k[m]) m = l;
        if (r < a.length && k[r] < k[m]) m = r;
        if (m === i) break;
        [a[m], a[i]] = [a[i], a[m]]; [k[m], k[i]] = [k[i], k[m]];
        i = m;
      }
    }
    return top;
  }
}

// A* 최단 경로 → 꺾는 점 목록 [{x,z}, ...](출발점은 빼고 목표는 넣는다). 길이 없으면 null.
// maxNodes: 아주 큰 맵에서 한 번에 너무 오래 돌지 않게 하는 상한.
export function findPath(grid, fx, fz, tx, tz, { maxNodes = 20000 } = {}) {
  const start = nearestFree(grid, cellOf(grid, fx, fz));
  const goal = nearestFree(grid, cellOf(grid, tx, tz));
  if (start < 0 || goal < 0) return null;
  if (start === goal) return [{ x: tx, z: tz }];

  const n = grid.cols * grid.rows;
  const g = new Float32Array(n).fill(Infinity);
  const came = new Int32Array(n).fill(-1);
  const closed = new Uint8Array(n);
  const gc = goal % grid.cols;
  const gr = (goal - gc) / grid.cols;
  // 휴리스틱 — 8방향 격자의 정확한 하한(옥타일 거리).
  const h = (idx) => {
    const c = idx % grid.cols;
    const r = (idx - c) / grid.cols;
    const dx = Math.abs(c - gc), dz = Math.abs(r - gr);
    return (dx + dz) + (SQRT2 - 2) * Math.min(dx, dz);
  };
  const open = new MinHeap();
  g[start] = 0;
  open.push(start, h(start));
  let expanded = 0;
  while (open.size) {
    const cur = open.pop();
    if (closed[cur]) continue;
    if (cur === goal) break;
    closed[cur] = 1;
    if (++expanded > maxNodes) return null;
    const c = cur % grid.cols;
    const r = (cur - c) / grid.cols;
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (!dr && !dc) continue;
        const nr = r + dr, nc = c + dc;
        if (nr < 0 || nc < 0 || nr >= grid.rows || nc >= grid.cols) continue;
        const ni = nr * grid.cols + nc;
        if (grid.blocked[ni] || closed[ni]) continue;
        // 대각선은 양옆 두 칸이 다 비어야 간다 — 모서리를 비스듬히 가로지르면 몸이 낀다.
        if (dr && dc && (grid.blocked[r * grid.cols + nc] || grid.blocked[nr * grid.cols + c])) continue;
        const ng = g[cur] + (dr && dc ? SQRT2 : 1);
        if (ng < g[ni]) {
          g[ni] = ng;
          came[ni] = cur;
          open.push(ni, ng + h(ni));
        }
      }
    }
  }
  if (came[goal] < 0) return null;

  // 칸 경로 → 칸 중심 점들.
  const cells = [];
  for (let i = goal; i !== start; i = came[i]) cells.push(i);
  cells.reverse();
  const pts = cells.map((i) => centerOf(grid, i));
  pts[pts.length - 1] = { x: tx, z: tz };

  // 문자열 당기기 — 지금 점에서 직선으로 닿는 가장 먼 점까지 건너뛴다. 격자의 계단 모양이
  // 사라지고 "벽 끝에서 한 번 꺾는" 사람 같은 경로가 남는다.
  const out = [];
  let ax = fx, az = fz;
  let i = 0;
  while (i < pts.length) {
    let j = pts.length - 1;
    while (j > i && !lineClear(grid, ax, az, pts[j].x, pts[j].z)) j--;
    out.push(pts[j]);
    ax = pts[j].x; az = pts[j].z;
    i = j + 1;
  }
  return out;
}
