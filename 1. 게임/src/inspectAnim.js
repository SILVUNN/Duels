// 무기 살펴보기(사용자 요청 — "무기 살펴보기 넣어줘", 0. 설계/2. 게임 시스템.md "무기 살펴보기") — 1인칭 무기를 들어 올려 이리저리
// 돌려 보는 동작의 시간표. 상태 없는 시간표와 그것을 재는 작은 재생기만 둔다 — 실제로 손(holder)에 얹는 것은 viewmodel.js다.
//
// 동작은 무기 종류마다 다르다(모두 손 전체를 움직이므로 스킨 모델을 고치지 않고 같은 동작을 탄다):
//   gun    총 · 유틸리티(3초) — 화면 가운데로 들어 올려 총구를 왼쪽으로 돌려 한쪽 옆면 → 천천히 감상 → 윗면을 보이며 굴려 넘기고 →
//          가운데로 옮겨 총구를 오른쪽으로 돌려 반대쪽 옆면 → 내려놓기(긴 총도 화면에 다 들어오게 조금 작게 든다)
//   twirl  칼 · 낫(2.8초) — 들어 올려 날 옆면을 보다가 위로 살짝 던져 한 바퀴 돌리고 받아, 반대쪽을 보고 내려놓기
//   hands  주먹(2.2초) — 두 주먹을 들어 너클을 이쪽저쪽 살펴본다
//   grand  얼티밋 스킨(4.4초, 칼처럼 짧은 무기는 grandShort 4.2초 — 가까이 조금 크게) — 앞으로 띄워 들어 한 바퀴 천천히 돌리고(떠 있는
//          듯 오르내린다) 내려놓기. 시작할 때 그 스킨의
//          꺼내기 연출을 다시 튼다(viewmodel.js) — 전용 살펴보기다
// 키마다 [시간(0~1), 위치 차(x, y, z), 회전 차(x, y, z), 크기] — 사이는 부드럽게(smootherstep) 잇는다. 회전 순서는 손(holder)과 같은
// XYZ라 z가 총열 축을 도는 굴림, y가 좌우로 돌림, x가 숙임이다. events는 [시간, 이름] — 손을 드는 · 굴리는 · 내려놓는 소리를 낸다.
const TAU = Math.PI * 2;

const PLANS = {
  gun: {
    seconds: 3.0,
    keys: [
      [0.0, [0, 0, 0], [0, 0, 0], 1],
      [0.15, [-0.24, 0.13, -0.05], [0.08, 1.0, 0.18], 0.92],
      [0.4, [-0.25, 0.14, -0.06], [0.03, 1.1, 0.08], 0.92],
      [0.55, [-0.3, 0.15, -0.08], [0.3, 0.1, 0.6], 0.9],
      [0.72, [-0.36, 0.13, -0.06], [0.06, -0.85, -0.15], 0.92],
      [0.87, [-0.35, 0.12, -0.05], [0.02, -0.95, -0.08], 0.92],
      [1.0, [0, 0, 0], [0, 0, 0], 1],
    ],
    events: [[0.03, "inspectRaise"], [0.46, "inspectFlip"], [0.66, "inspectFlip"], [0.9, "inspectLower"]],
  },
  twirl: {
    seconds: 2.8,
    keys: [
      [0.0, [0, 0, 0], [0, 0, 0], 1],
      [0.16, [-0.12, 0.08, 0.02], [0.25, 0.7, 0.35], 1],
      [0.36, [-0.13, 0.09, 0.02], [0.2, 0.82, 0.25], 1],
      [0.42, [-0.14, 0.11, 0.0], [0.12, 0.6, 0.25], 1],
      [0.6, [-0.15, 0.16, 0.0], [0.1, 0.6, 0.25 + TAU], 1],
      [0.7, [-0.22, 0.1, 0.0], [0.1, -0.55, TAU - 0.35], 1],
      [0.86, [-0.21, 0.1, 0.01], [0.08, -0.65, TAU - 0.25], 1],
      [1.0, [0, 0, 0], [0, 0, TAU], 1],
    ],
    events: [[0.03, "inspectRaise"], [0.43, "inspectToss"], [0.62, "inspectCatch"], [0.9, "inspectLower"]],
  },
  hands: {
    seconds: 2.2,
    keys: [
      [0.0, [0, 0, 0], [0, 0, 0], 1],
      [0.2, [-0.06, 0.08, 0.05], [0.35, 0.3, 0.2], 1],
      [0.48, [-0.08, 0.09, 0.05], [0.3, -0.3, -0.25], 1],
      [0.74, [-0.06, 0.07, 0.05], [0.4, 0.1, 0.1], 1],
      [1.0, [0, 0, 0], [0, 0, 0], 1],
    ],
    events: [[0.04, "inspectRaise"], [0.5, "inspectKnuckle"], [0.88, "inspectLower"]],
  },
  // 한 바퀴 도는 동안 긴 총(얼티밋 스나이퍼)의 끝이 눈앞으로 오므로 더 앞으로 밀고(z) 조금 작게(크기 0.72) 든다.
  grand: {
    seconds: 4.4,
    keys: [
      [0.0, [0, 0, 0], [0, 0, 0], 1],
      [0.14, [-0.16, 0.08, -0.42], [0.06, 0.9, 0.12], 0.72],
      [0.8, [-0.16, 0.09, -0.42], [0.06, 0.9 + TAU, 0.12], 0.72],
      [1.0, [0, 0, 0], [0, TAU, 0], 1],
    ],
    events: [[0.02, "inspectRaise"], [0.14, "inspectGrand"], [0.88, "inspectLower"]],
    float: 0.012, // 떠 있는 듯 오르내림(돌고 있는 동안만)
  },
  // 짧은 얼티밋(달빛 칼) — 긴 총처럼 밀어 작게 들면 너무 작아 보인다. 가까이 조금 크게 들어 한 바퀴.
  grandShort: {
    seconds: 4.2,
    keys: [
      [0.0, [0, 0, 0], [0, 0, 0], 1],
      [0.14, [-0.15, 0.1, -0.06], [0.1, 0.9, 0.2], 1.08],
      [0.8, [-0.15, 0.11, -0.06], [0.1, 0.9 + TAU, 0.2], 1.08],
      [1.0, [0, 0, 0], [0, TAU, 0], 1],
    ],
    events: [[0.02, "inspectRaise"], [0.14, "inspectGrand"], [0.88, "inspectLower"]],
    float: 0.012,
  },
};

const smoother = (x) => x * x * x * (x * (x * 6 - 15) + 10);
const CANCEL_SEC = 0.18; // 쏘거나 조준 · 재장전하면 이만큼에 걸쳐 제자리로 돌아온다

// 재생기 — start(kind)로 시작, cancel()로 부드럽게 멈춤, update(dt)가 지금 얹을 차이를 돌려준다.
export function createInspect() {
  let plan = null;
  let t = 0; // 0~1
  let fired = 0; // 이미 낸 사건 수
  let cancelFrom = null; // 멈추기 시작한 자세 — 여기서 0으로 줄어든다
  let cancelT = 0;
  const out = { active: false, pos: [0, 0, 0], rot: [0, 0, 0], scale: 1, events: [] };

  function sample(u) {
    const keys = plan.keys;
    let i = 0;
    while (i < keys.length - 2 && u > keys[i + 1][0]) i++;
    const a = keys[i];
    const b = keys[i + 1];
    const k = smoother(Math.min(1, Math.max(0, (u - a[0]) / Math.max(1e-6, b[0] - a[0]))));
    for (let j = 0; j < 3; j++) {
      out.pos[j] = a[1][j] + (b[1][j] - a[1][j]) * k;
      out.rot[j] = a[2][j] + (b[2][j] - a[2][j]) * k;
    }
    out.scale = a[3] + (b[3] - a[3]) * k;
    if (plan.float && u > 0.14 && u < 0.8) out.pos[1] += Math.sin((u - 0.14) * plan.seconds * 3.2) * plan.float;
  }

  return {
    get active() { return Boolean(plan) || Boolean(cancelFrom); },
    start(kind) {
      plan = PLANS[kind] ?? PLANS.gun;
      t = 0;
      fired = 0;
      cancelFrom = null;
    },
    // immediate — 무기를 바꿀 때처럼 바로 지운다.
    cancel(immediate = false) {
      if (immediate) {
        plan = null;
        cancelFrom = null;
        return;
      }
      if (!plan) return;
      // 한 바퀴(2π) 돈 자리에서 멈추면 0으로 줄이는 동안 거꾸로 한 바퀴 돌지 않게 각도를 -π ~ π로 접는다.
      const wrap = (v) => Math.atan2(Math.sin(v), Math.cos(v));
      cancelFrom = { pos: [...out.pos], rot: out.rot.map(wrap), scale: out.scale };
      cancelT = 0;
      plan = null;
    },
    update(dt) {
      out.events = [];
      if (plan) {
        t += dt / plan.seconds;
        while (fired < plan.events.length && t >= plan.events[fired][0]) out.events.push(plan.events[fired++][1]);
        if (t >= 1) {
          plan = null;
          out.pos.fill(0);
          out.rot.fill(0);
          out.scale = 1;
        } else {
          sample(t);
        }
      } else if (cancelFrom) {
        cancelT += dt / CANCEL_SEC;
        const k = 1 - smoother(Math.min(1, cancelT));
        for (let j = 0; j < 3; j++) {
          out.pos[j] = cancelFrom.pos[j] * k;
          out.rot[j] = cancelFrom.rot[j] * k;
        }
        out.scale = 1 + (cancelFrom.scale - 1) * k;
        if (cancelT >= 1) cancelFrom = null;
      } else {
        out.pos.fill(0);
        out.rot.fill(0);
        out.scale = 1;
      }
      out.active = Boolean(plan) || Boolean(cancelFrom);
      return out;
    },
  };
}

// 무기 id(와 얼티밋인지)로 동작을 고른다.
export function inspectKindFor(weaponId, ultimate = false) {
  const short = weaponId === "knife" || weaponId === "scythe" || weaponId === "fist";
  if (ultimate) return short ? "grandShort" : "grand";
  if (weaponId === "knife" || weaponId === "scythe") return "twirl";
  if (weaponId === "fist") return "hands";
  return "gun";
}
