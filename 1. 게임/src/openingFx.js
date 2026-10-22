// 오프닝 화면(index.html의 #openingScreen) 뒤에서 도는 캔버스 효과 — 사용자 요청
// ("처음에 DUELS라 뜨는걸 겁나 고퀄하게, 최선을 다해서").
//
// ## 왜 캔버스인가
//
// 지금까지 오프닝은 CSS만으로 만들었다(빛무리·고리·비네트·글자 등장). CSS로는 "요소 몇
// 개가 각자 움직이는" 것까지가 한계다. 영화 타이틀처럼 보이게 하는 것들 — 공중을 떠다니는
// **먼지와 불티 수백 개**, 뒤에서 천천히 도는 **광선**, 임팩트 순간 퍼지는 **충격파와
// 불꽃**, 화면 전체에 깔리는 **필름 그레인** — 은 요소 하나하나를 DOM으로 만들 수 없다.
// 캔버스 하나에 전부 그리면 60fps로 돌고도 거의 공짜다.
//
// ## 구성(뒤에서 앞으로)
//
//   1. 광선(god ray)   — 가운데에서 뻗어 나와 아주 천천히 도는 부채꼴 빛. 깊이를 만든다.
//   2. 먼지·불티        — 깊이(z)별로 크기·속도·밝기가 다르다. 가까운 것은 빠르고 흐릿하게
//                         지나가고 먼 것은 느리게 떠 있어 **시차(parallax)**가 생긴다.
//   3. 충격파           — 임팩트 순간 한 번. 고리가 퍼지며 얇아지고, 불꽃이 함께 튄다.
//   4. 필름 그레인      — 전체에 아주 옅게. 이것 하나로 "디지털" 느낌이 "필름"이 된다.
//
// 움직임을 줄이도록 설정한 사용자(prefers-reduced-motion)에게는 **애니메이션 없이 한 장만**
// 그린다 — 화면이 비지 않으면서도 움직이지 않는다.

const DUST_COUNT = 190; // 먼지·불티 수 — 이 정도면 화면이 비지 않으면서 60fps가 흔들리지 않는다
const RAY_COUNT = 9;

// 금색(--accent)과 보라(--purple) 사이에서 고르는 불티 색 — 로고 셔머와 같은 색 계열이라
// 화면 전체가 한 톤으로 묶인다.
const EMBER_COLORS = [
  [255, 209, 102],
  [255, 236, 190],
  [184, 146, 255],
  [126, 224, 255],
];

function rand(min, max) {
  return min + Math.random() * (max - min);
}

// 작은 잡음 타일을 미리 한 장 구워 둔다 — 매 프레임 화면 전체에 난수를 칠하면 비싸지만,
// 128px 타일 하나를 어긋나게 깔면 거의 공짜로 같은 효과가 난다.
function buildGrainTile(size = 128) {
  // 그레인은 **있으면 좋은** 층이다 — 캔버스를 못 쓰는 환경에서 여기서 터지면 오프닝
  // 화면 전체가 죽고, 그러면 게임이 시작조차 안 된다(main.js가 가장 먼저 부른다).
  // 그래서 실패하면 조용히 null을 돌려주고 나머지 층만 그린다.
  try {
    const tile = document.createElement("canvas");
    tile.width = size;
    tile.height = size;
    const tctx = tile.getContext("2d");
    const image = tctx?.createImageData(size, size);
    if (!image?.data) return null;
    for (let i = 0; i < image.data.length; i += 4) {
      const v = 110 + Math.random() * 90;
      image.data[i] = v;
      image.data[i + 1] = v;
      image.data[i + 2] = v;
      image.data[i + 3] = 255;
    }
    tctx.putImageData(image, 0, 0);
    return tile;
  } catch {
    return null;
  }
}

export function createOpeningFx(canvas) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return { start() {}, impact() {}, stop() {} };

  const reduceMotion = typeof matchMedia === "function"
    && matchMedia("(prefers-reduced-motion: reduce)").matches;

  let width = 0;
  let height = 0;
  let dpr = 1;
  let raf = null;
  let startedAt = 0;
  let running = false;
  const dust = [];
  const sparks = [];
  const waves = [];
  const grain = buildGrainTile();

  function resize() {
    dpr = Math.min(2, globalThis.devicePixelRatio || 1); // 2배까지만 — 4K에서 4배는 낭비다
    width = canvas.clientWidth || globalThis.innerWidth || 1280;
    height = canvas.clientHeight || globalThis.innerHeight || 720;
    canvas.width = Math.max(1, Math.round(width * dpr));
    canvas.height = Math.max(1, Math.round(height * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function seedDust() {
    dust.length = 0;
    for (let i = 0; i < DUST_COUNT; i++) {
      // z는 깊이(0 먼 곳 ~ 1 가까운 곳) — 크기·속도·밝기·흐림이 전부 여기서 나온다.
      const z = Math.random();
      dust.push({
        x: Math.random() * width,
        y: Math.random() * height,
        z,
        radius: 0.4 + z * 2.1,
        speed: 4 + z * 20, // 가까운 것이 빨리 올라간다 — 이 차이가 시차를 만든다
        sway: rand(0.25, 0.9),
        phase: Math.random() * Math.PI * 2,
        alpha: 0.12 + z * 0.4,
        color: EMBER_COLORS[(Math.random() * EMBER_COLORS.length) | 0],
      });
    }
  }

  // 가운데에서 뻗는 부채꼴 빛 — 아주 천천히 돈다. 그 자체로는 거의 안 보이지만, 없으면
  // 배경이 납작해진다.
  function drawRays(time) {
    const cx = width / 2;
    const cy = height / 2;
    const reach = Math.hypot(width, height) * 0.62;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.translate(cx, cy);
    ctx.rotate(time * 0.045);
    for (let i = 0; i < RAY_COUNT; i++) {
      const angle = (i / RAY_COUNT) * Math.PI * 2;
      // 길이와 밝기가 각자 다른 주기로 흔들려 "살아 있는" 빛이 된다.
      const breathe = 0.6 + 0.4 * Math.sin(time * 0.8 + i * 1.7);
      const spread = 0.055 + 0.03 * Math.sin(time * 0.5 + i);
      const gradient = ctx.createLinearGradient(0, 0, Math.cos(angle) * reach, Math.sin(angle) * reach);
      gradient.addColorStop(0, `rgba(255, 221, 140, ${0.10 * breathe})`);
      gradient.addColorStop(1, "rgba(255, 221, 140, 0)");
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, reach, angle - spread, angle + spread);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  function drawDust(time, dt) {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (const p of dust) {
      p.y -= p.speed * dt;
      p.x += Math.sin(time * p.sway + p.phase) * 8 * dt;
      if (p.y < -10) {
        p.y = height + 10;
        p.x = Math.random() * width;
      }
      // 깜빡임 — 불티는 일정하게 빛나지 않는다.
      const flicker = 0.7 + 0.3 * Math.sin(time * 3.1 + p.phase * 2);
      const [r, g, b] = p.color;
      const alpha = p.alpha * flicker;
      const glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.radius * 4);
      glow.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${alpha})`);
      glow.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius * 4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawWaves(dt) {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (let i = waves.length - 1; i >= 0; i--) {
      const w = waves[i];
      w.t += dt;
      const progress = w.t / w.duration;
      if (progress >= 1) {
        waves.splice(i, 1);
        continue;
      }
      // 빠르게 퍼졌다가 느려진다(ease-out) — 폭발이 그렇게 보인다.
      const eased = 1 - Math.pow(1 - progress, 3);
      const radius = w.from + (w.to - w.from) * eased;
      const alpha = (1 - progress) * (1 - progress) * w.peak;
      ctx.strokeStyle = `rgba(255, 240, 205, ${alpha})`;
      ctx.lineWidth = Math.max(0.4, 7 * (1 - progress)); // 퍼질수록 얇아진다
      ctx.beginPath();
      ctx.arc(width / 2, height / 2, radius, 0, Math.PI * 2);
      ctx.stroke();
      // 고리 안쪽에 옅게 번지는 빛 — 선만 있으면 종이처럼 얇다.
      const halo = ctx.createRadialGradient(width / 2, height / 2, radius * 0.72, width / 2, height / 2, radius);
      halo.addColorStop(0, "rgba(255, 209, 102, 0)");
      halo.addColorStop(1, `rgba(255, 209, 102, ${alpha * 0.5})`);
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(width / 2, height / 2, radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawSparks(dt) {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i];
      s.t += dt;
      if (s.t >= s.life) {
        sparks.splice(i, 1);
        continue;
      }
      s.vx *= 1 - 1.6 * dt; // 공기 저항으로 금방 느려진다
      s.vy = s.vy * (1 - 1.6 * dt) + 42 * dt; // 그리고 아래로 떨어진다
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      const fade = 1 - s.t / s.life;
      const [r, g, b] = s.color;
      // 속도 방향으로 늘린 선 — 점으로 그리면 불꽃이 아니라 별이 된다.
      ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${fade})`;
      ctx.lineWidth = s.width * fade;
      ctx.beginPath();
      ctx.moveTo(s.x, s.y);
      ctx.lineTo(s.x - s.vx * 0.03, s.y - s.vy * 0.03);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 필름 그레인 — 타일을 매번 다른 자리에 깔아 "흐르는" 노이즈처럼 보이게 한다.
  function drawGrain() {
    if (!grain) return;
    ctx.save();
    ctx.globalAlpha = 0.045;
    ctx.globalCompositeOperation = "overlay";
    const ox = -Math.random() * grain.width;
    const oy = -Math.random() * grain.height;
    for (let x = ox; x < width; x += grain.width) {
      for (let y = oy; y < height; y += grain.height) ctx.drawImage(grain, x, y);
    }
    ctx.restore();
  }

  function frame(now) {
    if (!running) return;
    const time = (now - startedAt) / 1000;
    const dt = Math.min(0.05, time - frame.last || 0.016); // 탭 전환 뒤 큰 점프를 막는다
    frame.last = time;
    ctx.clearRect(0, 0, width, height);
    drawRays(time);
    drawDust(time, dt);
    drawWaves(dt);
    drawSparks(dt);
    drawGrain();
    raf = requestAnimationFrame(frame);
  }

  function start() {
    resize();
    seedDust();
    if (reduceMotion) {
      // 움직임을 줄이는 설정 — 한 장만 그리고 멈춘다.
      ctx.clearRect(0, 0, width, height);
      drawRays(0);
      drawDust(0, 0);
      drawGrain();
      return;
    }
    running = true;
    startedAt = performance.now();
    frame.last = 0;
    raf = requestAnimationFrame(frame);
  }

  // 임팩트 순간(제목이 꽂히는 그 프레임) — 충격파 두 겹과 불꽃을 터뜨린다.
  function impact() {
    if (reduceMotion) return;
    const reach = Math.hypot(width, height) * 0.55;
    waves.push({ t: 0, duration: 1.15, from: width * 0.04, to: reach, peak: 0.85 });
    waves.push({ t: 0, duration: 0.75, from: width * 0.02, to: reach * 0.6, peak: 0.5 });
    for (let i = 0; i < 70; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = rand(180, 900);
      sparks.push({
        x: width / 2, y: height / 2,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed * 0.6, // 가로로 퍼지는 쪽이 보기 좋다
        life: rand(0.35, 0.95), t: 0,
        width: rand(1, 2.6),
        color: EMBER_COLORS[(Math.random() * EMBER_COLORS.length) | 0],
      });
    }
  }

  function stop() {
    running = false;
    if (raf !== null) cancelAnimationFrame(raf);
    raf = null;
    ctx.clearRect(0, 0, width, height);
  }

  return { start, impact, stop, resize };
}
