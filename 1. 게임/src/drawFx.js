// 연출의 빛 — 2D 캔버스 하나에 입자 · 빛줄기 · 충격파 · 색종이 · 불티 · 프리즘 조각 · 번개를 그린다. 스킨 뽑기(사용자 요청 — "스킨
// 뽑기 연출 최대한 화려하게, 특히 좋은 스킨 등급 떴을때")와 얼리액세스 강화(사용자 요청 — "얼리엑세스도 단계마다 더 연출 최대한
// 화려하게")가 각자 캔버스 하나씩 만들어 쓴다. 연출의 순서는 ui.js(playDrawReveal · playEarlyTicketUpgrade)가 정하고, 이 파일은
// "어디에 무엇을 터뜨려라"만 받는다. 살아 있는 것이 하나도 없으면 그리기를 멈춘다(평소엔 비용이 없다).
//
//   sparks(x, y, color, count, speed)        사방으로 튀는 빛 줄기(꼬리를 끈다)
//   stars(x, y, color, count, radius)        둘레에 반짝이는 네 갈래 별
//   ring(x, y, color, radius, seconds, width) 퍼지는 충격파 고리
//   rays(x, y, color, opts)                  돌며 번지는 빛줄기(신성 이상) — opts: count · length · seconds · spin · rainbow · light(무지개 밝기)
//   confetti(x, y, colors, count)            흩날리는 색종이(뒤집히며 떨어진다)
//   embers(x, y, color, count)               위로 피어오르는 불티(레전드)
//   shards(x, y, count, opts)                도는 조각 — 기본은 무지개빛 프리즘(얼티밋), opts.color면 그 색 파편(깨진 수정) · speed · gravity
//   converge(x, y, color, seconds, radius)   사방에서 가운데로 빨려 드는 빛 알갱이(소환) — setConvergeColor로 도중에 색을 바꾼다
//   bolts(x, y, color, opts)                 꺾인 번개 · 금 — opts.inward면 바깥에서 가운데로 내리꽂히고, 아니면 가운데에서 갈라져 나간다
//   swirl(x, y, colors, count, radius, sec)  가운데를 돌며 풀려 나가는 은하 소용돌이(얼리액세스 12단계)
const TAU = Math.PI * 2;
const rand = (a, b) => a + Math.random() * (b - a);

export function createDrawFx(canvas) {
  const g = canvas.getContext("2d");
  const parts = [];
  const rings = [];
  const rayList = [];
  const pulls = [];
  const boltList = [];
  let raf = 0;
  let last = 0;
  let w = 0;
  let h = 0;
  let dpr = 1;

  function resize() {
    const r = canvas.getBoundingClientRect();
    dpr = Math.min(2, window.devicePixelRatio || 1);
    const cw = Math.max(1, Math.round(r.width * dpr));
    const ch = Math.max(1, Math.round(r.height * dpr));
    if (canvas.width !== cw || canvas.height !== ch) {
      canvas.width = cw;
      canvas.height = ch;
    }
    w = r.width;
    h = r.height;
  }
  function wake() {
    if (raf) return;
    resize();
    last = performance.now();
    raf = requestAnimationFrame(frame);
  }
  const add = (p) => {
    if (parts.length < 900) parts.push(p);
  };

  function sparks(x, y, color, count = 30, speed = 260) {
    for (let i = 0; i < count; i++) {
      const a = rand(0, TAU);
      const v = speed * rand(0.35, 1.15);
      add({ kind: "spark", x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: rand(0.45, 0.95), size: rand(1.4, 3), color, drag: 2.2, g: 120 });
    }
    wake();
  }
  function stars(x, y, color, count = 12, radius = 120) {
    for (let i = 0; i < count; i++) {
      const a = rand(0, TAU);
      const r = radius * rand(0.3, 1);
      add({ kind: "star", x: x + Math.cos(a) * r, y: y + Math.sin(a) * r, vx: 0, vy: rand(-14, -4), life: rand(0.8, 1.6), delay: rand(0, 0.5), size: rand(6, 13), color, drag: 0, g: 0 });
    }
    wake();
  }
  function ring(x, y, color, radius = 160, seconds = 0.7, width = 6) {
    rings.push({ x, y, color, radius, life: seconds, max: seconds, width });
    wake();
  }
  function rays(x, y, color, { count = 10, length = 420, seconds = 2.2, spin = 0.4, rainbow = false, width = 0.16, light = 72 } = {}) {
    rayList.push({ x, y, color, count, length, life: seconds, max: seconds, spin, rainbow, width, light, rot: rand(0, TAU) });
    wake();
  }
  function confetti(x, y, colors, count = 100) {
    for (let i = 0; i < count; i++) {
      const a = rand(-Math.PI * 0.95, -Math.PI * 0.05); // 위쪽 반원으로 터진다
      const v = rand(220, 620);
      add({
        kind: "confetti", x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: rand(1.6, 2.6), size: rand(5, 9),
        color: colors[i % colors.length], drag: 1.6, g: 520, rot: rand(0, TAU), vr: rand(-9, 9), flip: rand(0, TAU), vf: rand(6, 14),
      });
    }
    wake();
  }
  function embers(x, y, color, count = 80) {
    for (let i = 0; i < count; i++) {
      add({
        kind: "ember", x: x + rand(-90, 90), y: y + rand(-30, 60), vx: rand(-40, 40), vy: rand(-260, -80), life: rand(1, 2),
        size: rand(1.5, 3.4), color, drag: 0.6, g: -60, seed: rand(0, 10),
      });
    }
    wake();
  }
  function shards(x, y, count = 60, { color = null, speed = 520, gravity = 140 } = {}) {
    for (let i = 0; i < count; i++) {
      const a = rand(0, TAU);
      const v = rand(speed * 0.23, speed);
      add({
        kind: "shard", x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: rand(1.2, 2.2), size: rand(5, 12), hue: rand(0, 360),
        color, drag: 1.4, g: gravity, rot: rand(0, TAU), vr: rand(-8, 8),
      });
    }
    wake();
  }
  // 번개 · 금 — 한 갈래는 반지름 방향의 꺾인 선 하나다(한 번 정한 모양이 그대로 깜빡이며 사라진다).
  function bolts(x, y, color, { count = 3, length = 140, seconds = 0.4, width = 2.4, inward = false } = {}) {
    for (let i = 0; i < count; i++) {
      const a = rand(0, TAU);
      const segs = 7;
      const pts = [];
      for (let j = 0; j <= segs; j++) {
        const k = j / segs;
        const r = length * (inward ? 1 - k : k);
        const off = j === 0 || j === segs ? 0 : rand(-1, 1) * length * 0.1;
        pts.push([x + Math.cos(a) * r - Math.sin(a) * off, y + Math.sin(a) * r + Math.cos(a) * off]);
      }
      boltList.push({ pts, color, life: seconds, max: seconds, width });
    }
    wake();
  }
  // 은하 소용돌이 — 세 팔로 나뉜 알갱이가 가운데를 돌며 바깥으로 풀려 나간다(비스듬히 누운 원반).
  function swirl(x, y, colors, count = 120, radius = 280, seconds = 2.4) {
    for (let i = 0; i < count; i++) {
      add({
        kind: "swirl", cx: x, cy: y, x, y, vx: 0, vy: 0, a0: ((i % 3) / 3) * TAU + rand(-0.35, 0.35), r1: radius * rand(0.3, 1),
        life: seconds * rand(0.7, 1), size: rand(1.2, 3), color: colors[i % colors.length], drag: 0, g: 0, t: 0, spin: rand(2.2, 3.4),
      });
    }
    wake();
  }
  function converge(x, y, color, seconds, radius = 260) {
    const p = { x, y, color, until: performance.now() + seconds * 1000, radius, acc: 0 };
    pulls.push(p);
    wake();
    return p;
  }
  function setConvergeColor(color) {
    for (const p of pulls) p.color = color;
  }
  function clear() {
    parts.length = 0;
    rings.length = 0;
    rayList.length = 0;
    pulls.length = 0;
    boltList.length = 0;
  }

  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    resize();
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);

    // 소환 — 가운데로 빨려 드는 알갱이를 계속 낸다.
    for (let i = pulls.length - 1; i >= 0; i--) {
      const p = pulls[i];
      if (now > p.until) {
        pulls.splice(i, 1);
        continue;
      }
      p.acc += dt * 90;
      while (p.acc >= 1) {
        p.acc -= 1;
        const a = rand(0, TAU);
        const r = p.radius * rand(0.75, 1.25);
        add({ kind: "pull", x: p.x + Math.cos(a) * r, y: p.y + Math.sin(a) * r, tx: p.x, ty: p.y, vx: 0, vy: 0, life: 0.9, size: rand(1.4, 2.8), color: p.color, drag: 0, g: 0, t: 0 });
      }
    }

    // 빛줄기 — 가운데에서 바깥으로 쐐기 모양 빛이 돌며 번진다(들어올 때 빠르게 켜지고 천천히 꺼진다).
    g.globalCompositeOperation = "lighter";
    for (let i = rayList.length - 1; i >= 0; i--) {
      const r = rayList[i];
      r.life -= dt;
      if (r.life <= 0) {
        rayList.splice(i, 1);
        continue;
      }
      r.rot += r.spin * dt;
      const k = r.life / r.max;
      const alpha = Math.min(1, (1 - k) * 6) * Math.min(1, k * 2.2);
      for (let j = 0; j < r.count; j++) {
        const a = r.rot + (j / r.count) * TAU;
        const len = r.length * (j % 2 ? 0.72 : 1);
        const grad = g.createRadialGradient(r.x, r.y, 0, r.x, r.y, len);
        const c = r.rainbow ? `hsl(${(j / r.count) * 360 + r.rot * 60}, 100%, ${r.light}%)` : r.color;
        grad.addColorStop(0, withAlpha(c, 0.55 * alpha));
        grad.addColorStop(1, withAlpha(c, 0));
        g.fillStyle = grad;
        g.beginPath();
        g.moveTo(r.x, r.y);
        g.arc(r.x, r.y, len, a - r.width / 2, a + r.width / 2);
        g.closePath();
        g.fill();
      }
    }
    // 번개 · 금 — 넓고 흐린 빛 위에 가늘고 밝은 선. 매 장면 밝기가 흔들려 지직거린다.
    g.lineJoin = "round";
    g.lineCap = "round";
    for (let i = boltList.length - 1; i >= 0; i--) {
      const b = boltList[i];
      b.life -= dt;
      if (b.life <= 0) {
        boltList.splice(i, 1);
        continue;
      }
      const k = (b.life / b.max) * (0.6 + 0.4 * Math.random());
      for (const [wide, a] of [[4, 0.2], [1, 0.95]]) {
        g.strokeStyle = withAlpha(b.color, a * k);
        g.lineWidth = b.width * wide;
        g.beginPath();
        b.pts.forEach(([px, py], j) => (j ? g.lineTo(px, py) : g.moveTo(px, py)));
        g.stroke();
      }
    }
    // 충격파 고리.
    for (let i = rings.length - 1; i >= 0; i--) {
      const r = rings[i];
      r.life -= dt;
      if (r.life <= 0) {
        rings.splice(i, 1);
        continue;
      }
      const k = 1 - r.life / r.max;
      const ease = 1 - (1 - k) ** 3;
      g.strokeStyle = withAlpha(r.color, (1 - k) * 0.9);
      g.lineWidth = r.width * (1 - k) + 0.5;
      g.beginPath();
      g.arc(r.x, r.y, r.radius * ease, 0, TAU);
      g.stroke();
    }
    // 입자.
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      if (p.delay > 0) {
        p.delay -= dt;
        continue;
      }
      p.life -= dt;
      if (p.life <= 0) {
        parts.splice(i, 1);
        continue;
      }
      if (p.kind === "pull") {
        // 가운데로 — 점점 빨라진다.
        p.t += dt;
        const k = Math.min(1, p.t / 0.9);
        const e = k * k;
        const sx = p.x;
        const sy = p.y;
        const x = sx + (p.tx - sx) * e;
        const y = sy + (p.ty - sy) * e;
        g.fillStyle = withAlpha(p.color, 0.9 * (0.3 + k));
        g.beginPath();
        g.arc(x, y, p.size * (1.2 - k * 0.6), 0, TAU);
        g.fill();
        if (k >= 1) parts.splice(i, 1);
        continue;
      }
      if (p.kind === "swirl") {
        // 반지름은 처음 1.2초에 다 풀리고, 바깥일수록 팔이 더 감긴다.
        p.t += dt;
        const e = 1 - (1 - Math.min(1, p.t / 1.2)) ** 2;
        const r = p.r1 * e;
        const a = p.a0 + p.t * p.spin + (r / p.r1) * 2.2;
        g.fillStyle = withAlpha(p.color, Math.min(1, p.life * 1.4));
        g.beginPath();
        g.arc(p.cx + Math.cos(a) * r, p.cy + Math.sin(a) * r * 0.62, p.size, 0, TAU);
        g.fill();
        continue;
      }
      p.vx -= p.vx * p.drag * dt;
      p.vy -= p.vy * p.drag * dt;
      p.vy += p.g * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.kind === "spark") {
        const a = Math.min(1, p.life * 2);
        g.strokeStyle = withAlpha(p.color, a);
        g.lineWidth = p.size;
        g.beginPath();
        g.moveTo(p.x, p.y);
        g.lineTo(p.x - p.vx * 0.035, p.y - p.vy * 0.035);
        g.stroke();
      } else if (p.kind === "star") {
        const tw = 0.5 + 0.5 * Math.sin(p.life * 14 + p.size);
        drawStar(g, p.x, p.y, p.size * (0.6 + 0.4 * tw), withAlpha(p.color, Math.min(1, p.life * 1.5) * tw));
      } else if (p.kind === "ember") {
        const flick = 0.6 + 0.4 * Math.sin(p.life * 22 + p.seed);
        g.fillStyle = withAlpha(p.color, Math.min(1, p.life) * flick);
        g.beginPath();
        g.arc(p.x + Math.sin(p.life * 6 + p.seed) * 6, p.y, p.size, 0, TAU);
        g.fill();
      } else if (p.kind === "confetti" || p.kind === "shard") {
        g.globalCompositeOperation = "source-over";
        p.rot += p.vr * dt;
        g.save();
        g.translate(p.x, p.y);
        g.rotate(p.rot);
        const alpha = Math.min(1, p.life * 1.5);
        if (p.kind === "confetti") {
          p.flip += p.vf * dt;
          g.scale(1, Math.cos(p.flip));
          g.fillStyle = withAlpha(p.color, alpha);
          g.fillRect(-p.size / 2, -p.size * 0.3, p.size, p.size * 0.6);
        } else {
          p.hue = (p.hue + dt * 240) % 360;
          g.fillStyle = p.color ? withAlpha(p.color, alpha * (0.75 + 0.25 * Math.sin(p.rot * 3))) : `hsla(${p.hue}, 100%, 75%, ${alpha})`;
          g.beginPath();
          g.moveTo(0, -p.size);
          g.lineTo(p.size * 0.55, p.size * 0.6);
          g.lineTo(-p.size * 0.55, p.size * 0.6);
          g.closePath();
          g.fill();
        }
        g.restore();
        g.globalCompositeOperation = "lighter";
      }
    }
    g.globalCompositeOperation = "source-over";
    if (parts.length || rings.length || rayList.length || pulls.length || boltList.length) raf = requestAnimationFrame(frame);
    else {
      raf = 0;
      g.clearRect(0, 0, w, h);
    }
  }

  return { sparks, stars, ring, rays, confetti, embers, shards, converge, setConvergeColor, bolts, swirl, clear };
}

// 네 갈래 별 — 가운데가 밝은 반짝임.
function drawStar(g, x, y, r, color) {
  g.fillStyle = color;
  g.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    const rr = i % 2 ? r * 0.22 : r;
    g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  g.closePath();
  g.fill();
}

// "#rrggbb" · "hsl(...)" 색에 투명도를 입힌다.
function withAlpha(color, a) {
  const alpha = Math.max(0, Math.min(1, a));
  if (color.startsWith("#")) {
    const n = parseInt(color.slice(1), 16);
    return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
  }
  if (color.startsWith("hsl(")) return color.replace("hsl(", "hsla(").replace(")", `, ${alpha})`);
  return color;
}
