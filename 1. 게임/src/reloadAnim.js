// 재장전 모션(사용자 요청 — "활이랑 투척 무기들(C4, 주먹 등)을 제외한 모든 무기에 탄창을 뺐다
// 넣는 모션 추가해줘. 디테일하고 세련되게"). 규칙은 0. 설계/5. 아이템/총기류/0. 무기 개요.md
// "탄창을 뺐다 넣는 재장전 모션".
//
// 예전 재장전은 탄창이 제자리에서 아래로 미끄러져 사라졌다가 다시 올라오는 것뿐이었다 — 손이
// 움직이지 않고, 총도 그대로라 탄창이 거의 화면 밖에서 일어났다. 이제는 무기마다 실제 손동작을
// 순서대로 그린다(돌격소총: 왼손이 탄창을 잡아 → 멈치 → 뽑아 화면 밖으로 → 새 탄창을 비스듬히
// 걸어 → 밀어 넣고 → 장전손잡이를 당겼다 놓는다 …).
//
// 지킨 것:
//   - **총을 크게 들어 올리지 않는다**(사용자 지적 — "왜 총을 들어올리는 거야?"). 예전엔 탄창을
//     화면에 다 보여 주려고 총을 화면 가운데까지 끌어올렸다. 이제 총은 화면 오른쪽 아래 제자리에서
//     **비틀고(캔트·옆으로 돌림)** 화면 높이의 8%쯤만 올라온다 — 그만큼만 올라와야 탄창 우물이 화면
//     아래 가장자리에 걸려 새 탄창이 꽂히는 게 보인다(찍어 보니 비틀기만으로는 탄창 교체가 통째로
//     화면 밖에서 일어났다).
//   - 재장전 **진행률(0~1)** 에 맞춰 그린다 — 무기마다 재장전 시간(0.55~4.15초)이 달라도 같은
//     동작이 그 길이에 맞게 늘고 준다(시간을 따로 세지 않으니 실제 재장전과 어긋날 수 없다).
//   - 동작마다 **소리 사건**이 있다(멈치 딸깍·빠지는 소리·꽂히는 소리·노리쇠…) — 지나가는 순간
//     viewmodel이 main.js에 알리고, main.js가 weaponSound.js의 playReloadSound로 낸다.
//
// 모델(viewmodel.js의 make*)은 `reload: { style, ...부품 }`을 돌려주고, 여기 PLANS[style]이 그
// 부품들의 원래 자세를 기준으로 키 자세를 짠다. 키는 { t, pos, rot, vis, ease } — 위치·회전은
// 모델 좌표의 **절대값**이다(총의 비틀기 rig만 viewmodel이 손에 든 자리에 더하는 값이다).

const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
const EASE = {
  linear: (x) => x,
  smooth: (x) => x * x * (3 - 2 * x),
  out: (x) => 1 - (1 - x) ** 3,
  in: (x) => x * x * x,
  inOut: (x) => (x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2),
  // 살짝 넘쳤다 돌아온다 — 탄창이 "착" 꽂히며 튕기는 느낌.
  back: (x) => { const c1 = 1.9; const c3 = c1 + 1; return 1 + c3 * (x - 1) ** 3 + c1 * (x - 1) ** 2; },
};

const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const lerp3 = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const Z = [0, 0, 0];

function rest(obj) {
  return { pos: obj.position.toArray(), rot: [obj.rotation.x, obj.rotation.y, obj.rotation.z], vis: obj.visible };
}

// 키 하나. pos/rot/vis를 비우면 앞 키 값을 이어받는다(track이 채운다).
function K(t, pos, rot, { vis, ease = "smooth" } = {}) {
  return { t, pos, rot, vis, ease };
}

function track(obj, keys) {
  let prev = null;
  const filled = keys.map((k) => {
    const f = {
      t: k.t,
      pos: k.pos ?? prev?.pos ?? obj.position.toArray(),
      rot: k.rot ?? prev?.rot ?? [obj.rotation.x, obj.rotation.y, obj.rotation.z],
      vis: k.vis ?? prev?.vis ?? true,
      ease: EASE[k.ease] ?? EASE.smooth,
    };
    prev = f;
    return f;
  });
  return { obj, keys: filled };
}

// 진행률 p에서의 자세 — 앞뒤 키 사이를 뒤 키의 완급(ease)으로 잇는다. 보임 여부는 계단식이다
// (뒤 키에 닿는 순간 바뀐다 — 화면 밖에서 탄창을 바꿔 쥐는 데 쓴다).
function sample(keys, p) {
  if (p <= keys[0].t) return keys[0];
  for (let i = 1; i < keys.length; i++) {
    const b = keys[i];
    if (p <= b.t) {
      const a = keys[i - 1];
      const k = b.ease(clamp01((p - a.t) / Math.max(1e-6, b.t - a.t)));
      return { pos: lerp3(a.pos, b.pos, k), rot: lerp3(a.rot, b.rot, k), vis: p >= b.t ? b.vis : a.vis };
    }
  }
  return keys[keys.length - 1];
}

// x축으로 rx만큼 돌린 물체의 "자기 위쪽" 방향(모델 좌표) — 그립·탄창처럼 비스듬히 박힌 부품이
// 빠지고 들어가는 방향이다.
function upAxis(rx) {
  return [0, Math.cos(rx), Math.sin(rx)];
}

// z축 회전(모델 좌표, 원점 기준)
function rotZ(v, a) {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return [v[0] * c - v[1] * s, v[0] * s + v[1] * c, v[2]];
}
// x축 회전
function rotX(v, a) {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return [v[0], v[1] * c - v[2] * s, v[1] * s + v[2] * c];
}

// 손이 화면 밖(아래)으로 빠지는 자리 — 화면 아래 가장자리가 총 자리 기준 y −0.1 근처라 그보다 훨씬 아래.
const OFF_Y = -0.5;

// ── 무기별 동작 ──────────────────────────────────────────────────────────────────
// 각 계획은 { tracks, rig, events, custom? }를 돌려준다. rig는 손에 든 총 전체의 자세에 더하는
// 값(pos, rot), events는 [진행률, 소리 이름].
// 다 쓴 셀이 튕겨 떨어지고 왼손이 새 셀을 가져와 꽂는다(진행률 0.135~0.58) — 에너지 스나이퍼와 드래곤 스나이퍼가 함께 쓴다.
function swapCell(spec) {
  const H = rest(spec.support);
  const M = rest(spec.mag);
  const axis = upAxis(M.rot[0]);
  const grip = [0, -0.04, -0.08];
  const gripRot = [1.15, 0, 0.1];
  const hold = (magPos, dRot = Z) => [add(magPos, grip), add(gripRot, dRot)];
  const pNew = add(M.pos, [-0.05, OFF_Y + 0.02, -0.05]);
  const newD = [-0.6, 0, -0.3];
  const pPre = sub(M.pos, mul(axis, 0.075));
  const pSeat = add(M.pos, mul(axis, 0.007));
  const fall = add(M.pos, [-0.07, OFF_Y + 0.06, 0.09]);
  const mag = track(spec.mag, [
    K(0, M.pos, M.rot, { vis: true }),
    K(0.135, M.pos, M.rot),
    K(0.16, sub(M.pos, mul(axis, 0.055)), M.rot, { ease: "out" }), // 튕겨 나온다
    K(0.29, fall, add(M.rot, [1.3, 0.4, 0.9]), { ease: "in" }),
    K(0.295, fall, null, { vis: false }),
    K(0.31, pNew, add(M.rot, newD), { vis: false }),
    K(0.315, pNew, add(M.rot, newD), { vis: true }),
    K(0.4, pPre, add(M.rot, [-0.2, 0, 0.05]), { ease: "inOut" }),
    K(0.44, pSeat, M.rot, { ease: "in" }),
    K(0.47, M.pos, M.rot, { ease: "out" }),
    K(1, M.pos, M.rot),
  ]);
  const hand = track(spec.support, [
    K(0, H.pos, H.rot),
    K(0.13, H.pos, H.rot),
    K(0.25, ...hold(pNew, newD), { ease: "inOut" }),
    K(0.315, ...hold(pNew, newD)),
    K(0.4, ...hold(pPre, [-0.2, 0, 0.05]), { ease: "inOut" }),
    K(0.44, ...hold(pSeat), { ease: "in" }),
    K(0.47, ...hold(M.pos), { ease: "out" }),
    K(0.58, H.pos, H.rot, { ease: "inOut" }),
    K(1, H.pos, H.rot),
  ]);
  return { mag, hand };
}

const PLANS = {
  // 탈부착 상자 탄창(돌격소총·AK47·점사소총) + 장전손잡이 당기기, 또는(저격총) 노리쇠 조작.
  magazine(spec) {
    const H = rest(spec.support);
    const M = rest(spec.mag);
    const bolt = spec.boltStyle === "bolt";
    const T = bolt
      ? { reach: 0.1, release: 0.125, out: 0.28, swap: 0.38, pre: 0.5, seat: 0.56, settle: 0.6 }
      : { reach: 0.13, release: 0.16, out: 0.34, swap: 0.45, pre: 0.6, seat: 0.67, settle: 0.71 };
    const grip = spec.grip;
    const gripRot = spec.gripRot;
    const hold = (magPos, dRot = Z) => [add(magPos, grip), add(gripRot, dRot)];

    const pRel = add(M.pos, [0, -0.024, 0]);
    const outD = [-0.5, 0, 0.45];
    const pOut = add(M.pos, [-0.06, OFF_Y + 0.02, 0.07]);
    const newD = [-0.6, 0, -0.3];
    const pNew = add(M.pos, [-0.05, OFF_Y + 0.02, -0.05]);
    const preD = spec.preRot ?? [-0.26, 0, 0.04];
    const pPre = add(M.pos, spec.pre ?? [0, -0.085, -0.014]);
    const pSeat = add(M.pos, [0, 0.007, 0]);

    const mag = track(spec.mag, [
      K(0, M.pos, M.rot, { vis: true }),
      K(T.reach, M.pos, M.rot),
      K(T.release, pRel, M.rot, { ease: "out" }),
      K(T.out, pOut, add(M.rot, outD), { ease: "inOut" }),
      K(T.out + 0.01, pOut, add(M.rot, outD), { vis: false }),
      K(T.swap, pNew, add(M.rot, newD)),
      K(T.swap + 0.01, pNew, add(M.rot, newD), { vis: true }),
      K(T.pre, pPre, add(M.rot, preD), { ease: "inOut" }),
      K(T.seat, pSeat, M.rot, { ease: "in" }),
      K(T.settle, M.pos, M.rot, { ease: "out" }),
      K(1, M.pos, M.rot),
    ]);
    const handKeys = [
      K(0, H.pos, H.rot),
      K(T.reach, ...hold(M.pos), { ease: "inOut" }),
      K(T.release, ...hold(pRel), { ease: "out" }),
      K(T.out, ...hold(pOut, outD), { ease: "inOut" }),
      K(T.swap + 0.01, ...hold(pNew, newD)),
      K(T.pre, ...hold(pPre, preD), { ease: "inOut" }),
      K(T.seat, ...hold(pSeat), { ease: "in" }),
      K(T.settle, add(hold(M.pos)[0], [0, -0.016, 0.004]), gripRot, { ease: "out" }),
    ];
    const C = spec.cant ?? { pos: [-0.05, 0.055, 0.01], rot: [0.06, 0.26, -0.32] };
    const rig = [
      K(0, Z, Z),
      K(T.reach + 0.02, C.pos, C.rot, { ease: "inOut" }),
      K(T.seat - 0.005, C.pos, C.rot),
      K(T.seat + 0.02, add(C.pos, [0, 0.014, 0]), add(C.rot, [0.06, 0, 0.03]), { ease: "out" }), // 꽂는 순간 총이 튄다
      K(T.settle + 0.03, C.pos, C.rot),
    ];
    const events = [[T.release - 0.012, "magRelease"], [T.release + 0.01, "magOut"], [T.seat, "magIn"]];
    const tracks = [mag];

    if (!bolt) {
      // 장전손잡이 — 손이 넘어가 잡고, 끝까지 당겼다가 놓으면 손잡이만 "착" 튕겨 돌아간다.
      const B = rest(spec.bolt);
      const travel = spec.boltTravel;
      const t0 = T.settle + 0.08;
      const t1 = t0 + 0.06;
      const t2 = t1 + 0.018;
      handKeys.push(
        K(t0, spec.boltHand, spec.boltHandRot, { ease: "inOut" }),
        K(t1, add(spec.boltHand, travel), spec.boltHandRot, { ease: "inOut" }),
        K(t2, add(spec.boltHand, mul(travel, 1.25)), spec.boltHandRot, { ease: "out" }),
        K(1, H.pos, H.rot, { ease: "inOut" }),
      );
      tracks.push(track(spec.bolt, [K(0, B.pos, B.rot), K(t0, B.pos), K(t1, add(B.pos, travel), null, { ease: "inOut" }), K(t2, B.pos, null, { ease: "in" }), K(1, B.pos)]));
      rig.push(
        K(t1, add(C.pos, [0, 0, 0.012]), add(C.rot, [0, 0.03, -0.05])),
        K(t2 + 0.02, add(C.pos, [0, 0.01, -0.006]), add(C.rot, [0.05, 0, 0.02]), { ease: "out" }),
        K(t2 + 0.06, C.pos, C.rot),
        K(1, Z, Z, { ease: "inOut" }),
      );
      events.push([t0 + 0.01, "boltBack"], [t2, "boltForward"]);
    } else {
      // 노리쇠 — 손잡이를 들어 올리고(회전) → 뒤로 당기고 → 앞으로 밀고 → 내린다. 손은 손잡이
      // 구슬(knob)을 따라간다.
      const B = rest(spec.bolt);
      const knob = spec.knob; // 노리쇠 그룹 안에서의 손잡이 구슬 자리
      const lift = 1.15;
      const back = spec.boltTravel;
      const knobAt = (dPos, angle) => add(add(B.pos, dPos), rotZ(knob, B.rot[2] + angle));
      const hOff = spec.boltHandOffset;
      const t0 = 0.64;
      const t1 = 0.69;
      const t2 = 0.76;
      const t3 = 0.8;
      const t4 = 0.85;
      const t5 = 0.88;
      handKeys.push(
        K(t0, add(knobAt(Z, 0), hOff), spec.boltHandRot, { ease: "inOut" }),
        K(t1, add(knobAt(Z, lift), hOff), spec.boltHandRot, { ease: "inOut" }),
        K(t2, add(knobAt(back, lift), hOff), spec.boltHandRot, { ease: "inOut" }),
        K(t3, add(knobAt(back, lift), hOff), spec.boltHandRot),
        K(t4, add(knobAt(Z, lift), hOff), spec.boltHandRot, { ease: "in" }),
        K(t5, add(knobAt(Z, 0), hOff), spec.boltHandRot, { ease: "in" }),
        K(1, H.pos, H.rot, { ease: "inOut" }),
      );
      const up = add(B.rot, [0, 0, lift]);
      tracks.push(track(spec.bolt, [
        K(0, B.pos, B.rot), K(t0, B.pos, B.rot), K(t1, B.pos, up, { ease: "inOut" }),
        K(t2, add(B.pos, back), up, { ease: "inOut" }), K(t3, add(B.pos, back), up),
        K(t4, B.pos, up, { ease: "in" }), K(t5, B.pos, B.rot, { ease: "in" }), K(1, B.pos, B.rot),
      ]));
      rig.push(
        K(t1, add(C.pos, [0.004, 0, 0]), add(C.rot, [0, 0, -0.04])),
        K(t2, add(C.pos, [0, 0, 0.01]), add(C.rot, [0, 0.03, -0.05])),
        K(t4 + 0.015, add(C.pos, [0, 0.008, -0.004]), add(C.rot, [0.04, 0, 0.02]), { ease: "out" }),
        K(t5 + 0.02, C.pos, C.rot),
        K(1, Z, Z, { ease: "inOut" }),
      );
      events.push([t1 - 0.03, "boltUp"], [t1 + 0.012, "boltBack"], [t4, "boltForward"], [t5, "boltDown"]);
    }
    tracks.push(track(spec.support, handKeys));
    return { tracks, rig, events };
  },

  // 크리스탈 점사소총 — 빈 탄창을 손목으로 튕겨 내면 돌며 날아가다 깨지고(viewmodel.js의 charge가 조각을 뿌린다), 손바닥 위에서 새 탄창이 자라난다.
  // 총을 기울여 맞아 주며 꽂은 뒤 장전손잡이를 당겼다 놓는다. 시간표는 점사소총의 탄창 갈기와 달리 "손에서 떠나는 동작"이 중심이다.
  crystalMag(spec) {
    const H = rest(spec.support);
    const M = rest(spec.mag);
    const B = rest(spec.bolt);
    const { grip, gripRot, boltHand, boltHandRot, boltTravel: travel } = spec;
    const hold = (magPos, dRot = Z) => [add(magPos, grip), add(gripRot, dRot)];
    const C = { pos: [-0.05, 0.058, 0.012], rot: [0.05, 0.3, -0.36] };
    const pRel = add(M.pos, [0, -0.03, 0]);
    const pFly = add(M.pos, spec.flyTo);
    const flyRot = add(M.rot, [1.2, 0.6, 3.4]);
    const palm = add(M.pos, [-0.11, -0.03, 0]); // 화면 안에서 일어나야 한다 — 아래로 내리면 깨지고 자라는 장면이 잘린다(찍어 보고 올렸다)
    const pForm = add(palm, [0, 0.05, 0]);
    const formRot = [-0.6, 0, -0.4];
    const pLift = add(pForm, [0.012, 0.016, 0]);
    const liftRot = [-0.72, 0, 0.5];
    const preD = [-0.26, 0, 0.04];
    const pPre = add(M.pos, [0, -0.085, -0.014]);
    const pSeat = add(M.pos, [0, 0.007, 0]);
    const t0 = 0.78;
    const t1 = 0.84;
    const t2 = 0.858;
    return {
      tracks: [
        track(spec.mag, [
          K(0, M.pos, M.rot, { vis: true }), K(0.12, M.pos, M.rot),
          K(0.15, pRel, M.rot, { ease: "out" }),
          K(0.3, pFly, flyRot, { ease: "out" }), K(0.301, pFly, flyRot, { vis: false }),
          K(0.36, pForm, add(M.rot, formRot)), K(0.361, null, null, { vis: true }),
          K(0.5, pLift, add(M.rot, liftRot), { ease: "inOut" }), // 손바닥 위에서 천천히 돌며 자란다
          K(0.6, pPre, add(M.rot, preD), { ease: "inOut" }),
          K(0.66, pSeat, M.rot, { ease: "in" }), K(0.7, M.pos, M.rot, { ease: "out" }), K(1, M.pos, M.rot),
        ]),
        track(spec.support, [
          K(0, H.pos, H.rot),
          K(0.12, ...hold(M.pos), { ease: "inOut" }),
          K(0.15, ...hold(pRel), { ease: "out" }),
          K(0.22, add(palm, [-0.01, -0.03, 0.03]), add(gripRot, [0.3, 0, 0.5]), { ease: "out" }), // 손목을 털어 내보낸다
          K(0.34, ...hold(pForm, formRot), { ease: "inOut" }), // 손을 펼쳐 받는다
          K(0.5, ...hold(pLift, liftRot), { ease: "inOut" }),
          K(0.6, ...hold(pPre, preD), { ease: "inOut" }),
          K(0.66, ...hold(pSeat), { ease: "in" }),
          K(0.7, add(hold(M.pos)[0], [0, -0.016, 0.004]), gripRot, { ease: "out" }),
          K(t0, boltHand, boltHandRot, { ease: "inOut" }),
          K(t1, add(boltHand, travel), boltHandRot, { ease: "inOut" }),
          K(t2, add(boltHand, mul(travel, 1.25)), boltHandRot, { ease: "out" }),
          K(1, H.pos, H.rot, { ease: "inOut" }),
        ]),
        track(spec.bolt, [K(0, B.pos, B.rot), K(t0, B.pos), K(t1, add(B.pos, travel), null, { ease: "inOut" }), K(t2, B.pos, null, { ease: "in" }), K(1, B.pos)]),
      ],
      rig: [
        K(0, Z, Z), K(0.14, C.pos, C.rot, { ease: "inOut" }),
        K(0.3, add(C.pos, [0.012, 0, 0]), add(C.rot, [0, 0, 0.07])),
        K(0.5, add(C.pos, [-0.018, 0.012, 0]), add(C.rot, [0.03, 0.06, -0.1]), { ease: "inOut" }), // 총을 손 쪽으로 기울여 맞아 준다
        K(0.655, add(C.pos, [-0.006, 0.004, 0]), C.rot),
        K(0.68, add(C.pos, [0, 0.016, 0]), add(C.rot, [0.07, 0, 0.03]), { ease: "out" }), // 꽂는 순간 총이 튄다
        K(0.75, C.pos, C.rot),
        K(t1, add(C.pos, [0, 0, 0.012]), add(C.rot, [0, 0.03, -0.05])),
        K(t2 + 0.02, add(C.pos, [0, 0.01, -0.006]), add(C.rot, [0.05, 0, 0.02]), { ease: "out" }),
        K(t2 + 0.06, C.pos, C.rot), K(1, Z, Z, { ease: "inOut" }),
      ],
      custom: spec.charge,
      restore: spec.endCharge,
      events: [
        [0.135, "magRelease"], [0.16, "magOut"], [0.24, "crystalCrack"], [0.3, "crystalShatter"], [0.34, "crystalGather"], [0.655, "magIn"],
        [0.66, "crystalSeat"], [0.72, "crystalGrow"], [t0 + 0.01, "boltBack"], [t2, "boltForward"], [t2 + 0.006, "crystalHum"],
      ],
    };
  },

  // 자동권총 — 멈치를 누르면 빈 탄창이 **제 무게로** 그립에서 빠져 떨어지고, 화면 아래에서 왼손이
  // 새 탄창을 들고 올라와 그립 아래로 밀어 넣은 뒤(손바닥으로 "탁") 슬라이드를 잡아 당겼다 놓는다.
  pistol(spec) {
    const M = rest(spec.mag);
    const S = rest(spec.slide);
    const axis = upAxis(M.rot[0]);
    const hand = spec.reloadHand;
    const grip = spec.grip; // 탄창 중심에서 쥔 손까지
    const gripRot = spec.gripRot;
    const hold = (magPos, dRot = Z) => [add(magPos, grip), add(gripRot, dRot)];

    const pSlid = sub(M.pos, mul(axis, 0.06));
    const pFall = add(sub(M.pos, mul(axis, 0.06)), [0.02, OFF_Y, 0.06]);
    const fallD = [0.8, 0, 0.6];
    const pNew = add(M.pos, [-0.12, OFF_Y, 0.02]);
    const newD = [-0.5, 0, -0.4];
    const pPre = add(sub(M.pos, mul(axis, 0.11)), [0, 0, -0.006]);
    const preD = [-0.14, 0, 0.05];
    const pSeat = add(M.pos, mul(axis, 0.005));

    const rackPos = spec.rackHand;
    const rackRot = spec.rackHandRot;
    const slideBack = [0, 0, spec.slideTravel ?? 0.04];

    const mag = track(spec.mag, [
      K(0, M.pos, M.rot, { vis: true }),
      K(0.08, M.pos, M.rot),
      K(0.14, pSlid, M.rot, { ease: "in" }),
      K(0.32, pFall, add(M.rot, fallD), { ease: "in" }), // 떨어진다 — 점점 빨라진다
      K(0.321, pFall, add(M.rot, fallD), { vis: false }),
      K(0.33, pNew, add(M.rot, newD)),
      K(0.331, pNew, add(M.rot, newD), { vis: true }),
      K(0.44, pPre, add(M.rot, preD), { ease: "inOut" }),
      K(0.5, pSeat, M.rot, { ease: "in" }),
      K(0.54, M.pos, M.rot, { ease: "out" }),
      K(1, M.pos, M.rot),
    ]);
    const handKeys = [
      K(0, add(pNew, grip), add(gripRot, newD), { vis: false }),
      K(0.2, add(pNew, grip), add(gripRot, newD)),
      K(0.201, add(pNew, grip), add(gripRot, newD), { vis: true }),
      K(0.331, ...hold(pNew, newD)),
      K(0.44, ...hold(pPre, preD), { ease: "inOut" }),
      K(0.5, ...hold(pSeat), { ease: "in" }),
      K(0.55, add(hold(M.pos)[0], [0, -0.03, 0.01]), gripRot, { ease: "out" }), // 손바닥으로 친 뒤 튕겨 내려간다
      K(0.65, rackPos, rackRot, { ease: "inOut" }),
      K(0.73, add(rackPos, slideBack), rackRot, { ease: "inOut" }),
      K(0.75, add(rackPos, mul(slideBack, 1.3)), rackRot, { ease: "out" }),
      K(0.93, add(rackPos, [-0.16, OFF_Y + 0.05, 0.06]), add(rackRot, [0.4, 0, 0.3]), { ease: "in" }),
      K(0.931, add(rackPos, [-0.16, OFF_Y + 0.05, 0.06]), null, { vis: false }),
      K(1, null, null, { vis: false }),
    ];
    // 권총은 그립 바닥이 화면 아래 가장자리보다 한참 밑이다. 들어 올리는 대신 총을 **옆으로 크게
    // 눕혀**(50°쯤 — 실제 권총 재장전 자세다) 그립이 화면 가운데 아래(왼손 쪽)를 향하게 한다 — 그래야
    // 탄창이 빠지고 꽂히는 게 보인다(찍어 보니 살짝 비틀어서는 그립 바닥이 화면 밖이었다). 슬라이드를
    // 당길 때는 총을 다시 거의 바로 세운다.
    const C = spec.cant ?? { pos: [-0.04, 0.06, 0], rot: [0.25, 0.25, -0.85] };
    const Rk = { pos: [-0.03, 0.04, 0], rot: [0.12, 0.15, -0.3] };
    const rig = [
      K(0, Z, Z),
      K(0.12, C.pos, C.rot, { ease: "inOut" }),
      K(0.498, C.pos, C.rot),
      K(0.52, add(C.pos, [0, 0.018, 0]), add(C.rot, [0.08, 0, 0.03]), { ease: "out" }),
      K(0.62, Rk.pos, Rk.rot, { ease: "inOut" }),
      K(0.73, add(Rk.pos, [0.01, 0, 0.008]), add(Rk.rot, [-0.03, 0.05, -0.04])),
      K(0.77, add(Rk.pos, [0, 0.01, -0.006]), add(Rk.rot, [0.06, 0, 0.02]), { ease: "out" }),
      K(0.82, Rk.pos, Rk.rot),
      K(1, Z, Z, { ease: "inOut" }),
    ];
    const slide = track(spec.slide, [
      K(0, S.pos, S.rot), K(0.65, S.pos), K(0.73, add(S.pos, slideBack), null, { ease: "inOut" }), K(0.75, S.pos, null, { ease: "in" }), K(1, S.pos),
    ]);
    return {
      tracks: [mag, slide, track(hand, handKeys)],
      rig,
      events: [[0.075, "magRelease"], [0.12, "magOut"], [0.42, "magDrop"], [0.5, "magIn"], [0.66, "slideBack"], [0.75, "slideForward"]],
    };
  },

  // 쌍권총 — 손이 둘 다 총을 쥐고 있어 한 손으로 다른 손을 도울 수 없다. 두 총을 안쪽으로 비틀어
  // 빈 탄창을 함께 떨어뜨리고, 총을 화면 아래로 내려(허리춤의 새 탄창에 그립을 꽂는 동작)
  // 탄창을 채워 다시 들어 올린 뒤, 엄지로 슬라이드 멈치를 눌러 슬라이드가 "착" 닫힌다.
  dual(spec) {
    const tracks = [];
    spec.pistols.forEach((pst, i) => {
      const G = rest(pst.group);
      const M = rest(pst.mag);
      const S = rest(pst.slide);
      const axis = upAxis(M.rot[0]);
      const side = i === 0 ? 1 : -1; // 왼쪽 총은 시계 반대, 오른쪽 총은 시계 방향으로 — 둘 다 안쪽으로
      const tilt = add(G.rot, [0.16, 0, side * 0.42]);
      const down = add(G.rot, [-0.55, 0, side * 0.2]);
      const lag = i * 0.02; // 두 손이 똑같이 움직이면 기계 같다 — 오른손이 살짝 늦다
      tracks.push(track(pst.group, [
        K(0, G.pos, G.rot),
        K(0.12 + lag, add(G.pos, [-side * 0.012, 0.02, 0]), tilt, { ease: "inOut" }),
        K(0.32 + lag, add(G.pos, [-side * 0.012, 0.02, 0]), tilt),
        K(0.47 + lag, add(G.pos, [side * 0.03, OFF_Y + 0.1, 0.06]), down, { ease: "in" }),
        K(0.56 + lag, add(G.pos, [side * 0.03, OFF_Y + 0.1, 0.06]), down),
        K(0.74 + lag, add(G.pos, [-side * 0.012, 0.02, 0]), tilt, { ease: "out" }),
        K(0.79 + lag, add(G.pos, [-side * 0.012, 0.03, 0.01]), add(tilt, [0.08, 0, 0]), { ease: "out" }),
        K(0.83 + lag, add(G.pos, [-side * 0.012, 0.02, 0]), tilt),
        K(1, G.pos, G.rot, { ease: "inOut" }),
      ]));
      const pSlid = sub(M.pos, mul(axis, 0.05));
      const pFall = add(pSlid, [side * 0.02, OFF_Y + 0.05, 0.05]);
      tracks.push(track(pst.mag, [
        K(0, M.pos, M.rot, { vis: true }),
        K(0.1 + lag, M.pos, M.rot),
        K(0.15 + lag, pSlid, M.rot, { ease: "in" }),
        K(0.34 + lag, pFall, add(M.rot, [0.9, 0, side * 0.7]), { ease: "in" }),
        K(0.341 + lag, pFall, null, { vis: false }),
        K(0.5 + lag, M.pos, M.rot), // 화면 밖에서 새 탄창이 꽂힌다
        K(0.501 + lag, M.pos, M.rot, { vis: true }),
        K(1, M.pos, M.rot),
      ]));
      const back = add(S.pos, [0, 0, 0.034]);
      tracks.push(track(pst.slide, [
        K(0, S.pos, S.rot), K(0.1 + lag, S.pos), K(0.13 + lag, back, null, { ease: "out" }), // 빈 총 — 슬라이드가 뒤로 물린다
        K(0.77 + lag, back), K(0.79 + lag, S.pos, null, { ease: "in" }), K(1, S.pos),
      ]));
    });
    return {
      tracks,
      rig: [K(0, Z, Z), K(0.15, [0, 0.01, 0], [0.04, 0, 0]), K(0.9, [0, 0.01, 0], [0.04, 0, 0]), K(1, Z, Z)],
      events: [[0.09, "magRelease"], [0.13, "magOut"], [0.44, "magDrop"], [0.52, "magIn"], [0.55, "magIn"], [0.77, "slideForward"], [0.8, "slideForward"]],
    };
  },

  // 천사 RPG(레전드) — 왼손을 내밀면 빛기둥이 서고, 새 창이 그 빛을 타고 내려와 발사관에 꽂힌다(spec.charge가 빛을 그린다).
  angelLance(spec) {
    const Rk = rest(spec.rocket);
    const H = rest(spec.support);
    const above = add(Rk.pos, [0, 0.52, -0.26]);
    const front = add(Rk.pos, [0, 0, -0.26]);
    const C = { pos: [-0.07, 0.03, 0.0], rot: [0.16, 0.5, -0.14] };
    return {
      tracks: [
        track(spec.rocket, [
          K(0, above, Rk.rot, { vis: false }), K(0.2, above, Rk.rot), K(0.201, null, null, { vis: true }),
          K(0.46, front, Rk.rot, { ease: "out" }), K(0.5, front, Rk.rot),
          K(0.62, add(Rk.pos, [0, 0, -0.004]), Rk.rot, { ease: "inOut" }),
          K(0.65, Rk.pos, Rk.rot, { ease: "out" }), K(1, Rk.pos, Rk.rot),
        ]),
        track(spec.support, [
          K(0, H.pos, H.rot),
          K(0.16, add(spec.palm, [0.02, -0.14, 0.06]), spec.palmRot, { ease: "inOut" }),
          K(0.3, spec.palm, spec.palmRot, { ease: "out" }),
          K(0.64, add(spec.palm, [0, 0.012, 0]), spec.palmRot),
          K(0.7, add(spec.palm, [0.01, -0.05, 0.05]), add(spec.palmRot, [0.5, 0, 0]), { ease: "out" }),
          K(0.9, H.pos, H.rot, { ease: "inOut" }),
        ]),
      ],
      custom: spec.charge,
      restore: spec.endCharge,
      rig: [
        K(0, Z, Z), K(0.16, C.pos, C.rot, { ease: "inOut" }), K(0.62, C.pos, C.rot),
        K(0.66, add(C.pos, [0, 0.008, 0.016]), add(C.rot, [0.07, 0, 0.02]), { ease: "out" }),
        K(0.74, C.pos, C.rot), K(1, Z, Z, { ease: "inOut" }),
      ],
      events: [[0.1, "angelDescend"], [0.3, "angelWing"], [0.46, "angelWing"], [0.645, "angelSeal"]],
    };
  },

  // 공허 런처(레전드) — 로켓을 들고 와 꽂는 대신 그 자리에서 새 핵을 응축한다. 왼손이 발톱 아래로 뻗어 가고 발톱이 벌어지면
  // 사방의 공허가 빨려 들고(spec.charge가 그린다), 다 뭉치면 발톱이 닫히는 충격에 발사관이 튕긴다.
  voidForge(spec) {
    const H = rest(spec.support);
    const C = { pos: [-0.07, 0.03, 0.0], rot: [0.16, 0.46, -0.14] };
    return {
      tracks: [
        track(spec.support, [
          K(0, H.pos, H.rot),
          K(0.16, add(spec.palm, [0.02, -0.14, 0.06]), spec.palmRot, { ease: "inOut" }),
          K(0.3, spec.palm, spec.palmRot, { ease: "out" }),
          K(0.7, add(spec.palm, [0, 0.012, 0]), spec.palmRot),
          K(0.76, add(spec.palm, [0.01, -0.05, 0.05]), add(spec.palmRot, [0.5, 0, 0]), { ease: "out" }),
          K(0.9, H.pos, H.rot, { ease: "inOut" }),
        ]),
      ],
      custom: spec.charge,
      restore: spec.endCharge,
      rig: [
        K(0, Z, Z), K(0.16, C.pos, C.rot, { ease: "inOut" }), K(0.7, C.pos, C.rot),
        K(0.74, add(C.pos, [0, 0.012, 0.035]), add(C.rot, [0.1, 0, 0.02]), { ease: "out" }),
        K(0.82, C.pos, C.rot), K(1, Z, Z, { ease: "inOut" }),
      ],
      events: [[0.03, "forgeOpen"], [0.14, "forgeDraw"], [0.7, "forgeSnap"], [0.8, "forgeLock"]],
    };
  },

  // 에너지 피스톨 — 탄창을 갈지 않고 충전한다. 셀이 살짝 풀려 나오고 슬라이드가 물러난 채로 두 총구를 서로 마주
  // 보게 모으면, 사이에 전기가 튀며 빛 구슬이 커지고(spec.charge가 진행률에 맞춰 그린다) 뒷면 눈금이 한 칸씩 찬다.
  // 다 차면 번쩍이며 총이 튕겨 벌어지고, 셀과 슬라이드가 "착" 닫힌다. 총은 크게 들어 올리지 않는다.
  energy(spec) {
    const tracks = [];
    spec.pistols.forEach((pst, i) => {
      const G = rest(pst.group);
      const M = rest(pst.mag);
      const S = rest(pst.slide);
      const side = i === 0 ? 1 : -1; // 왼쪽 총은 총구를 오른쪽으로, 오른쪽 총은 왼쪽으로
      const lag = i * 0.015;
      // 총구 끝 사이를 벌려 둔다 — 더 돌리면 총구가 겹쳐 전기가 튈 자리가 없다(찍어 보고 줄였다).
      const aim = add(G.rot, [0.26, -side * 0.165, side * 0.2]);
      const strain = add(aim, [0.035, 0, -side * 0.03]); // 버티느라 살짝 떨린다
      const near = add(G.pos, [side * 0.024, 0.012, -0.012]);
      tracks.push(track(pst.group, [
        K(0, G.pos, G.rot),
        K(0.16 + lag, near, aim, { ease: "inOut" }),
        K(0.34, near, strain),
        K(0.48, near, aim),
        K(0.62, near, strain),
        K(0.77, near, aim),
        K(0.81, add(near, [-side * 0.02, 0.014, 0.03]), add(aim, [0.16, side * 0.12, 0]), { ease: "out" }), // 튕겨 벌어진다
        K(0.87, add(near, [-side * 0.012, 0.006, 0.012]), aim),
        K(1, G.pos, G.rot, { ease: "inOut" }),
      ]));
      const out = sub(M.pos, mul(upAxis(M.rot[0]), 0.042));
      tracks.push(track(pst.mag, [
        K(0, M.pos, M.rot), K(0.05 + lag, M.pos), K(0.1 + lag, out, null, { ease: "out" }),
        K(0.8, out), K(0.835, M.pos, null, { ease: "back" }), K(1, M.pos),
      ]));
      const back = add(S.pos, [0, 0, 0.026]);
      tracks.push(track(pst.slide, [
        K(0, S.pos, S.rot), K(0.08 + lag, S.pos), K(0.12 + lag, back, null, { ease: "out" }),
        K(0.8, back), K(0.825, S.pos, null, { ease: "in" }), K(1, S.pos),
      ]));
    });
    const C = { pos: [-0.05, 0.04, 0], rot: [0.1, 0, 0] };
    return {
      tracks,
      custom: spec.charge,
      restore: spec.endCharge,
      rig: [
        K(0, Z, Z), K(0.16, C.pos, C.rot, { ease: "inOut" }), K(0.78, C.pos, C.rot),
        K(0.81, add(C.pos, [0, 0.008, 0.02]), add(C.rot, [0.06, 0, 0]), { ease: "out" }),
        K(0.87, C.pos, C.rot), K(1, Z, Z, { ease: "inOut" }),
      ],
      events: [
        [0.05, "cellEject"], [0.17, "chargeStart"], [0.36, "chargeTick1"], [0.5, "chargeTick2"], [0.64, "chargeTick3"],
        [0.79, "chargeFull"], [0.825, "cellLock"],
      ],
    };
  },

  // 공허 핸드건 — 총구의 구슬이 꺼지고 빈 셀이 떨어지면, 앞 허공에 검은 틈이 찢어져 열린다. 두 총이 틈 쪽으로 끌려가
  // 떨리는 동안 틈에서 흘러나온 입자로 구슬이 다시 차오르고(spec.charge), 새 셀이 끼워진다. 틈이 닫히며 터지는 힘에
  // 총이 뒤로 밀렸다가 돌아온다.
  // 에너지 스나이퍼 — 레일이 위아래로 벌어져 갇힌 열을 뿜고, 다 쓴 셀이 튕겨 떨어진다. 새 셀을 꽂으면 코일이 뒤에서 앞으로
  // 한 칸씩 깨어나고 레일 사이로 번개가 튀다가, 다 차는 순간 레일이 "쾅" 닫히며 충격이 총구로 터진다(재장전 3.1초 기준).
  energyRail(spec) {
    const { mag, hand } = swapCell(spec);
    const [U, D] = spec.rails.map(rest);
    const B = rest(spec.bolt);
    const rail = (obj, R, dir) => track(obj, [
      K(0, R.pos, R.rot),
      K(0.07, R.pos),
      K(0.13, add(R.pos, [0, dir * 0.026, 0]), null, { ease: "back" }),
      K(0.795, add(R.pos, [0, dir * 0.026, 0])),
      K(0.822, add(R.pos, [0, -dir * 0.003, 0]), null, { ease: "in" }), // 쾅 — 살짝 파고들었다
      K(0.85, add(R.pos, [0, dir * 0.002, 0]), null, { ease: "out" }),
      K(0.88, R.pos),
      K(1, R.pos),
    ]);
    const bolt = track(spec.bolt, [ // 닫히는 힘으로 노리쇠가 혼자 앞뒤로 튄다
      K(0, B.pos, B.rot), K(0.825, B.pos), K(0.85, add(B.pos, [0, 0, 0.06]), null, { ease: "out" }),
      K(0.9, B.pos, null, { ease: "in" }), K(1, B.pos),
    ]);
    // 긴 총이라 제자리에서는 레일이 앞으로 뻗어 작게 보인다 — 옆으로 크게 돌려 레일이 화면 가운데를 가로지르게 한다.
    const C = { pos: [0.03, 0.2, 0.24], rot: [0.06, 0.92, -0.34] }; // 셀을 가는 동안
    const E = { pos: [0.24, 0.2, 0.28], rot: [0.12, 1.14, -0.08] }; // 충전하는 동안
    const shake = (t, y, roll) => K(t, add(E.pos, [0, y, 0]), add(E.rot, [0, 0, roll]));
    return {
      tracks: [mag, hand, rail(spec.rails[0], U, 1), rail(spec.rails[1], D, -1), bolt],
      custom: spec.charge,
      restore: spec.endCharge,
      rig: [
        K(0, Z, Z),
        K(0.1, C.pos, C.rot, { ease: "inOut" }),
        K(0.125, add(C.pos, [0, 0.012, 0.016]), add(C.rot, [0.05, 0, 0]), { ease: "out" }), // 레일이 열리는 충격
        K(0.17, C.pos, C.rot),
        K(0.435, C.pos, C.rot),
        K(0.455, add(C.pos, [0, 0.016, 0]), add(C.rot, [0.07, 0, 0.03]), { ease: "out" }), // 셀을 꽂는 충격
        K(0.54, E.pos, E.rot, { ease: "inOut" }),
        shake(0.6, 0.002, 0.012), shake(0.64, -0.002, -0.012), shake(0.68, 0.003, 0.018), shake(0.72, -0.003, -0.018),
        shake(0.755, 0.004, 0.024), shake(0.785, -0.004, -0.024),
        K(0.8, E.pos, E.rot),
        K(0.83, add(E.pos, [0, 0.016, 0.07]), add(E.rot, [0.2, 0, 0]), { ease: "out" }), // 레일이 닫히는 충격에 튕긴다
        K(0.89, add(E.pos, [0, 0.004, 0.012]), add(E.rot, [0.03, 0, 0])),
        K(1, Z, Z, { ease: "inOut" }),
      ],
      events: [
        [0.07, "railOpen"], [0.14, "cellEject"], [0.445, "cellLock"], [0.47, "railChargeStart"],
        ...Array.from({ length: 7 }, (_, i) => [0.5 + i * 0.044, `coilTick${i}`]),
        [0.8, "chargeFull"], [0.824, "railLock"],
      ],
    };
  },
  // 드래곤 스나이퍼(레전드) — 옆으로 돌려 든 용이 깨어나 날개를 펴고 턱을 벌린다. 불타는 탄창이 떨어지고 달궈진 새 탄창을
  // 꽂으면, 머리를 들어 사방의 불티를 들이쉬며 고리가 꼬리에서 머리로 켜진다. 노리쇠가 혼자 당겨졌다 닫히는 순간 포효하며
  // 불을 뿜고, 날개를 접으며 턱을 다문다(재장전 3.1초 기준). 턱·날개·불은 viewmodel.js의 forge가 진행률로 그린다.
  dragonForge(spec) {
    const { mag, hand } = swapCell(spec);
    const B = rest(spec.bolt);
    const bolt = track(spec.bolt, [
      K(0, B.pos, B.rot), K(0.72, B.pos), K(0.765, add(B.pos, [0, 0, 0.075]), null, { ease: "out" }),
      K(0.795, add(B.pos, [0, 0, 0.075])), K(0.822, B.pos, null, { ease: "in" }), K(1, B.pos),
    ]);
    const C = { pos: [-0.04, 0.26, 0.02], rot: [0.1, 0.92, -0.18] }; // 탄창을 가는 동안 — 멀찍이 들어 머리부터 탄창까지 화면에 들어온다
    const E = { pos: [0.24, 0.18, 0.3], rot: [0.14, 1.14, -0.1] }; // 숨을 들이쉬는 동안 — 머리와 날개가 화면을 가로지른다
    const shake = (t, y, roll) => K(t, add(E.pos, [0, y, 0]), add(E.rot, [0, 0, roll]));
    return {
      tracks: [mag, hand, bolt],
      custom: spec.charge,
      restore: spec.endCharge,
      rig: [
        K(0, Z, Z),
        K(0.1, C.pos, C.rot, { ease: "inOut" }),
        K(0.435, C.pos, C.rot),
        K(0.455, add(C.pos, [0, 0.016, 0]), add(C.rot, [0.07, 0, 0.03]), { ease: "out" }), // 탄창을 꽂는 충격
        K(0.54, E.pos, E.rot, { ease: "inOut" }),
        shake(0.62, 0.002, 0.01), shake(0.68, -0.002, -0.012), shake(0.74, 0.003, 0.016), shake(0.79, -0.003, -0.016),
        K(0.81, E.pos, E.rot),
        K(0.835, add(E.pos, [0, 0.02, 0.09]), add(E.rot, [0.22, 0, 0]), { ease: "out" }), // 포효의 반동
        K(0.9, add(E.pos, [0, 0.006, 0.02]), add(E.rot, [0.04, 0, 0])),
        K(1, Z, Z, { ease: "inOut" }),
      ],
      events: [
        [0.06, "dragonWake"], [0.14, "dragonMagOut"], [0.445, "dragonMagIn"], [0.5, "dragonInhale"],
        [0.74, "dragonBolt"], [0.82, "dragonRoar"], [0.93, "dragonFold"],
      ],
    };
  },
  // 얼티밋 스나이퍼(얼티밋, 사용자 요청 — "재장전 모션 훨씬 더 고퀄이고, 화려하게") — 재장전 4초 기준. 빛은 viewmodel.js의
  // makeUltimateSniper가 진행률로 그리고(chargeAt 위의 시각표), 여기서는 손 · 셀 · 노리쇠와 총 전체의 자세(rig)를 짠다:
  //   0~0.1   총을 들어 올려 비튼다(셀 우물이 화면에 들어온다). 받침대가 벌어지며 빛이 셀로 빠진다.
  //   0.135   왼손이 셀을 잡아 → 0.14 셀이 튕겨 나오는 충격 → 0.17 손안에서 셀이 부서지는 충격(총이 한 번 떨린다).
  //   0.27~0.37 빈손을 화면 가운데 쪽으로 들어 올리면 그 위로 빛이 소용돌이쳐 새 셀이 빚어지고, 총도 손 쪽으로 기울여 들여다본다.
  //   0.4~0.42 셀을 비스듬히 걸어 밀어 넣는다(꽂히는 충격).
  //   0.47~0.53 총을 옆으로 눕혀 들어 총열이 화면을 가로지르게 한다 → 0.53~0.74 빛 구슬이 총열을 채우는 동안 천천히 돌려 보여 준다.
  //   0.745~0.79 흰 서지가 달리는 동안 총이 잘게 떤다 → 0.79 받침대가 닫히는 충격과 노리쇠(당겨졌다 0.84에 닫힌다).
  //   0.86    준비 완료의 반동 → 0.9~1 총이 제 축(총열)으로 한 바퀴 구르며 제자리로 돌아온다.
  prismReload(spec) {
    const H = rest(spec.support);
    const M = rest(spec.mag);
    const B = rest(spec.bolt);
    const axis = upAxis(M.rot[0]);
    const grip = [0, -0.04, -0.08];
    const gripRot = [1.15, 0, 0.1];
    const hold = (magPos, dRot = Z) => [add(magPos, grip), add(gripRot, dRot)];
    const pOut = sub(M.pos, mul(axis, 0.06)); // 튕겨 나온 자리
    const crumbleRot = [0.45, 0.25, 0.35];
    const pAway = add(M.pos, [-0.05, -0.13, 0.03]); // 손안에서 부서지는 자리
    const formRot = [-0.3, 0.35, -0.2];
    const pForm = add(M.pos, [-0.075, -0.07, -0.06]); // 빛이 새 셀을 빚는 자리 — 화면 안, 셀 우물의 앞 아래
    const pPre = sub(M.pos, mul(axis, 0.072));
    const pSeat = add(M.pos, mul(axis, 0.006));
    const mag = track(spec.mag, [
      K(0, M.pos, M.rot, { vis: true }),
      K(0.135, M.pos, M.rot),
      K(0.16, pOut, M.rot, { ease: "out" }),
      K(0.24, pAway, add(M.rot, crumbleRot), { ease: "inOut" }),
      K(0.25, pAway, null, { vis: false }),
      K(0.27, pForm, add(M.rot, formRot), { vis: false }),
      K(0.28, pForm, add(M.rot, formRot), { vis: true }),
      K(0.37, add(pForm, [0, 0.012, 0]), add(M.rot, add(formRot, [0, 0.6, 0]))), // 빚어지는 동안 손 위에서 천천히 돈다
      K(0.4, pPre, add(M.rot, [-0.18, 0, 0.04]), { ease: "inOut" }),
      K(0.42, pSeat, M.rot, { ease: "in" }),
      K(0.45, M.pos, M.rot, { ease: "out" }),
      K(1, M.pos, M.rot),
    ]);
    const hand = track(spec.support, [
      K(0, H.pos, H.rot),
      K(0.1, H.pos, H.rot),
      K(0.135, ...hold(M.pos), { ease: "inOut" }),
      K(0.16, ...hold(pOut), { ease: "out" }),
      K(0.24, ...hold(pAway, crumbleRot), { ease: "inOut" }),
      K(0.275, ...hold(add(pForm, [0, -0.014, 0]), formRot), { ease: "inOut" }),
      K(0.37, ...hold(add(pForm, [0, -0.002, 0]), add(formRot, [0, 0.6, 0]))),
      K(0.4, ...hold(pPre, [-0.18, 0, 0.04]), { ease: "inOut" }),
      K(0.42, ...hold(pSeat), { ease: "in" }),
      K(0.45, ...hold(M.pos), { ease: "out" }),
      K(0.55, H.pos, H.rot, { ease: "inOut" }),
      K(1, H.pos, H.rot),
    ]);
    const bolt = track(spec.bolt, [
      K(0, B.pos, B.rot), K(0.785, B.pos), K(0.8, add(B.pos, [0, 0, 0.08]), null, { ease: "out" }),
      K(0.825, add(B.pos, [0, 0, 0.08])), K(0.84, B.pos, null, { ease: "in" }), K(1, B.pos),
    ]);
    const C = { pos: [-0.03, 0.2, 0.03], rot: [0.12, 0.8, -0.2] }; // 셀을 가는 동안 — 들어 올려 비튼다
    const F = { pos: [-0.05, 0.215, 0.05], rot: [0.2, 0.86, -0.3] }; // 새 셀이 빚어지는 동안 — 손 쪽으로 기울여 들여다본다
    const E = { pos: [0.2, 0.13, 0.16], rot: [0.08, 0.86, -0.08] }; // 빛을 채우는 동안 — 옆으로 눕혀 총열이 화면을 가로지른다(총구까지 화면 안)
    const E2 = { pos: [0.19, 0.135, 0.16], rot: [0.06, 0.96, -0.12] }; // 채우는 동안 천천히 돌려 보인 끝
    const jolt = (base, t, dy, dRot) => K(t, add(base.pos, [0, dy, 0]), add(base.rot, dRot), { ease: "out" });
    const shake = (t, y, roll) => K(t, add(E2.pos, [0, y, 0]), add(E2.rot, [0, 0, roll]));
    return {
      tracks: [mag, hand, bolt],
      custom: spec.charge,
      restore: spec.endCharge,
      rig: [
        K(0, Z, Z),
        K(0.1, C.pos, C.rot, { ease: "inOut" }),
        K(0.135, C.pos, C.rot),
        jolt(C, 0.148, 0.01, [0.045, 0, 0.02]), // 셀이 튕겨 나오는 충격
        K(0.165, C.pos, C.rot),
        jolt(C, 0.178, -0.008, [-0.04, 0, -0.03]), // 셀이 부서지는 충격
        K(0.2, C.pos, C.rot),
        K(0.29, F.pos, F.rot, { ease: "inOut" }),
        K(0.37, F.pos, F.rot),
        K(0.415, C.pos, C.rot, { ease: "inOut" }),
        jolt(C, 0.432, 0.015, [0.065, 0, 0.028]), // 셀을 꽂는 충격
        K(0.47, C.pos, C.rot),
        K(0.53, E.pos, E.rot, { ease: "inOut" }),
        K(0.745, E2.pos, E2.rot), // 빛 구슬이 총열을 채우는 동안 천천히 돌려 보인다
        shake(0.752, 0.002, 0.012), shake(0.759, -0.002, -0.012), shake(0.766, 0.003, 0.014), shake(0.773, -0.003, -0.014),
        shake(0.78, 0.002, 0.01), K(0.787, E2.pos, E2.rot),
        jolt(E2, 0.8, 0.008, [0.06, 0, 0]), // 받침대가 닫히고 노리쇠가 당겨지는 충격
        K(0.825, E2.pos, E2.rot),
        jolt(E2, 0.845, 0.005, [0.03, 0, 0]), // 노리쇠가 닫히는 충격
        K(0.855, E2.pos, E2.rot),
        K(0.875, add(E2.pos, [0, 0.022, 0.08]), add(E2.rot, [0.2, 0, 0]), { ease: "out" }), // 준비 완료의 반동
        K(0.9, add(E2.pos, [0, 0.008, 0.025]), add(E2.rot, [0.05, 0, 0])),
        K(1, Z, [0, 0, -Math.PI * 2], { ease: "inOut" }), // 제 축으로 한 바퀴 구르며 돌아온다(-2π는 0과 같은 자세다)
      ],
      events: [
        [0.03, "prismWake"], [0.14, "prismEject"], [0.17, "prismShatter"], [0.27, "prismForm"], [0.42, "prismSeat"], [0.48, "prismInfuse"],
        [0.745, "prismSurge"], [0.79, "prismBolt"], [0.86, "prismReady"], [0.9, "prismTwirl"],
      ],
    };
  },
  // 코인 런처(레전드) — 손이 옆면의 구멍에 동전을 밀어 넣으면 기계가 깨어나 드럼 뚜껑이 열린다. 들어오는 발 수만큼 폭탄이 테트리스
  // 블록처럼 칸칸이 떨어져 들어가고 화면의 칸이 하나씩 켜진다. 뚜껑이 닫히면 LED가 빠르게 돌고 READY!가 뜨며, 포구에 새
  // 폭탄이 아래부터 쌓인다(재장전 2.5초 기준). 뚜껑·폭탄·화면은 viewmodel.js의 load가 진행률로 그린다.
  arcadeLoad(spec) {
    const H = rest(spec.reloadHand);
    const coinAt = (d) => add(spec.slot, mul(spec.slotOut, d)); // 구멍에서 면 바깥쪽으로 d만큼 떨어진 자리
    const handAt = (d) => add(coinAt(d + 0.075), [0.012, -0.066, 0.006]); // 동전을 손가락 끝에 쥔 손
    const holdRot = [0.36, -0.55, 0];
    const coinFlat = spec.coinRot; // 구멍에 들어가는 자세 — 카메라 쪽에서는 옆면만 보인다
    const coinFace = add(coinFlat, [0, 0, Math.PI / 2]); // 가져오는 동안은 앞면을 보여 준다
    const C = { pos: [-0.14, 0.13, 0.1], rot: [0.16, -0.3, 0.14] }; // 동전 — 게임기를 화면 가운데로 끌어온다
    const E = { pos: [-0.1, 0.03, 0.08], rot: [0.62, 0.1, -0.1] }; // 뚜껑이 열린 동안 — 드럼 위가 보이게 앞을 숙인다
    return {
      moreEvents: spec.moreEvents, // 폭탄 소리 — 떨어지는 수가 재장전마다 달라 viewmodel.js가 그때그때 정한다
      tracks: [
        track(spec.reloadHand, [
          K(0, handAt(0.4), holdRot, { vis: false }), K(0.015, null, null, { vis: true }),
          K(0.1, handAt(0.04), holdRot, { ease: "inOut" }), K(0.15, handAt(0), holdRot, { ease: "in" }),
          K(0.19, handAt(0.01), holdRot), K(0.3, handAt(0.4), holdRot, { ease: "inOut" }), K(0.301, null, null, { vis: false }),
          K(1, H.pos, H.rot, { vis: false }),
        ]),
        track(spec.coin, [
          K(0, coinAt(0.4), coinFace, { vis: false }), K(0.015, null, null, { vis: true }),
          K(0.1, coinAt(0.05), coinFace, { ease: "inOut" }), K(0.125, coinAt(0.04), coinFlat),
          K(0.15, coinAt(-0.012), coinFlat, { ease: "in" }),
          K(0.151, null, null, { vis: false }), K(1, coinAt(0), coinFlat, { vis: false }),
        ]),
      ],
      custom: spec.charge,
      restore: spec.endCharge,
      rig: [
        K(0, Z, Z),
        K(0.09, C.pos, C.rot, { ease: "inOut" }),
        K(0.16, C.pos, C.rot),
        K(0.26, E.pos, E.rot, { ease: "inOut" }),
        K(0.72, E.pos, E.rot),
        K(0.74, add(E.pos, [0, -0.014, 0]), add(E.rot, [-0.06, 0, 0]), { ease: "out" }), // 뚜껑이 닫히는 충격
        K(0.84, add(E.pos, [0, 0, 0]), E.rot),
        K(1, Z, Z, { ease: "inOut" }),
      ],
      events: [
        [0.15, "arcadeCoin"], [0.19, "arcadeHatch"], [0.73, "arcadeShut"], [0.78, "arcadeReady"],
      ],
    };
  },
  // 천사 피스톨(레전드) — 두 총을 하늘로 들어 올리면 탄창이 빛으로 흩어지고, 후광과 빛기둥이 내려앉는다. 날개가 펴져 한 번
  // 치는 동안 빛에서 새 탄창이 빚어지고, 날개가 접히는 순간 빛이 터지며 슬라이드가 닫힌다(재장전 1.85초 기준).
  angelRite(spec) {
    const tracks = [];
    spec.pistols.forEach((pst, i) => {
      const G = rest(pst.group);
      const M = rest(pst.mag);
      const S = rest(pst.slide);
      const axis = upAxis(M.rot[0]);
      const side = i === 0 ? 1 : -1;
      const lag = i * 0.016;
      const up = add(G.rot, [0.78, -side * 0.14, side * 0.12]); // 총구를 하늘로
      const raised = add(G.pos, [side * 0.03, 0.03, 0.05]);
      tracks.push(track(pst.group, [
        K(0, G.pos, G.rot),
        K(0.16 + lag, raised, up, { ease: "inOut" }),
        K(0.44, add(raised, [0, 0.008, 0]), add(up, [0.03, 0, 0])), // 빛을 받아 살짝 떠오른다
        K(0.72, add(raised, [0, 0.012, 0]), up),
        K(0.76, add(raised, [0, -0.012, 0.02]), add(up, [-0.2, 0, 0]), { ease: "in" }), // 봉인 — 아래로 내리찍는다
        K(0.84, add(raised, [0, 0, 0.01]), add(up, [-0.08, 0, 0])),
        K(1, G.pos, G.rot, { ease: "inOut" }),
      ]));
      const out = sub(M.pos, mul(axis, 0.05));
      tracks.push(track(pst.mag, [
        K(0, M.pos, M.rot, { vis: true }), K(0.05 + lag, M.pos, M.rot),
        K(0.12 + lag, out, M.rot, { ease: "out" }), K(0.2, out, null, { vis: false }), // 빛으로 흩어진다
        K(0.56, out, null, { vis: false }), K(0.565, out, null, { vis: true }),
        K(0.7 + lag, sub(M.pos, mul(axis, 0.012)), M.rot, { ease: "inOut" }),
        K(0.745, M.pos, M.rot, { ease: "back" }), K(1, M.pos, M.rot),
      ]));
      const back = add(S.pos, [0, 0, 0.03]);
      tracks.push(track(pst.slide, [
        K(0, S.pos, S.rot), K(0.08 + lag, S.pos), K(0.12 + lag, back, null, { ease: "out" }),
        K(0.74, back), K(0.77, S.pos, null, { ease: "in" }), K(1, S.pos),
      ]));
    });
    const C = { pos: [0, 0.06, 0.05], rot: [0.08, 0, 0] };
    return {
      tracks,
      custom: spec.charge,
      restore: spec.endCharge,
      rig: [
        K(0, Z, Z), K(0.16, C.pos, C.rot, { ease: "inOut" }), K(0.72, add(C.pos, [0, 0.016, 0]), C.rot),
        K(0.76, add(C.pos, [0, -0.02, 0.02]), add(C.rot, [-0.08, 0, 0]), { ease: "in" }),
        K(0.86, C.pos, C.rot), K(1, Z, Z, { ease: "inOut" }),
      ],
      events: [
        [0.06, "angelRelease"], [0.16, "angelDescend"], [0.43, "angelWing"], [0.52, "angelWing"],
        [0.565, "angelForge"], [0.745, "angelSeal"],
      ],
    };
  },
  voidRift(spec) {
    const tracks = [];
    spec.pistols.forEach((pst, i) => {
      const G = rest(pst.group);
      const M = rest(pst.mag);
      const S = rest(pst.slide);
      const axis = upAxis(M.rot[0]);
      const side = i === 0 ? 1 : -1;
      const lag = i * 0.018;
      const aim = add(G.rot, [0.1, -side * 0.24, side * 0.14]); // 총구가 틈을 향한다
      const drawn = add(G.pos, [side * 0.024, 0.008, -0.04]); // 틈 쪽으로 끌려간 자리
      const pull = (x, y) => add(drawn, [side * x, y, 0]);
      tracks.push(track(pst.group, [
        K(0, G.pos, G.rot),
        K(0.16 + lag, add(G.pos, [side * 0.01, 0.006, 0]), aim, { ease: "inOut" }),
        K(0.3, drawn, aim, { ease: "in" }),
        K(0.38, pull(0.004, 0.004), add(aim, [0.03, 0, side * 0.03])), // 끌려가며 떨린다
        K(0.46, pull(-0.002, -0.003), add(aim, [-0.02, 0, -side * 0.02])),
        K(0.54, pull(0.004, 0.003), add(aim, [0.03, 0, side * 0.03])),
        K(0.62, pull(-0.002, -0.003), add(aim, [-0.02, 0, -side * 0.02])),
        K(0.71, pull(0.006, 0), aim),
        K(0.77, add(G.pos, [-side * 0.02, 0.012, 0.05]), add(aim, [0.2, side * 0.14, 0]), { ease: "out" }), // 터지는 힘에 밀린다
        K(0.86, add(G.pos, [-side * 0.006, 0.004, 0.012]), add(G.rot, [0.04, side * 0.03, 0]), { ease: "smooth" }),
        K(1, G.pos, G.rot, { ease: "inOut" }),
      ]));
      const out = sub(M.pos, mul(axis, 0.05));
      const fall = add(out, [side * 0.02, OFF_Y + 0.05, 0.05]);
      const seat = sub(M.pos, mul(axis, 0.06));
      tracks.push(track(pst.mag, [
        K(0, M.pos, M.rot, { vis: true }), K(0.08 + lag, M.pos, M.rot), K(0.13 + lag, out, M.rot, { ease: "in" }),
        K(0.3 + lag, fall, add(M.rot, [0.9, 0, side * 0.7]), { ease: "in" }),
        K(0.301 + lag, fall, null, { vis: false }),
        K(0.58, seat, M.rot, { vis: false }),
        K(0.581, seat, M.rot, { vis: true }),
        K(0.67 + lag, M.pos, M.rot, { ease: "back" }),
        K(1, M.pos, M.rot),
      ]));
      const back = add(S.pos, [0, 0, 0.028]);
      tracks.push(track(pst.slide, [
        K(0, S.pos, S.rot), K(0.09 + lag, S.pos), K(0.13 + lag, back, null, { ease: "out" }),
        K(0.74, back), K(0.77, S.pos, null, { ease: "in" }), K(1, S.pos),
      ]));
    });
    const C = { pos: [-0.05, 0.035, 0], rot: [0.08, 0, 0] };
    return {
      tracks,
      custom: spec.charge,
      restore: spec.endCharge,
      rig: [
        K(0, Z, Z), K(0.18, C.pos, C.rot, { ease: "inOut" }), K(0.72, C.pos, C.rot),
        K(0.77, add(C.pos, [0, 0.01, 0.028]), add(C.rot, [0.08, 0, 0]), { ease: "out" }),
        K(0.86, C.pos, C.rot), K(1, Z, Z, { ease: "inOut" }),
      ],
      events: [
        [0.03, "voidCollapse"], [0.15, "riftOpen"], [0.62, "voidCellIn"], [0.72, "riftClose"], [0.77, "slideForward"],
      ],
    };
  },

  // 월식 런처(레전드, 사용자 요청 — "재장전 모션") — 달이 비켜나 해가 드러나고(spec.charge가 그린다) 왼손바닥 위에 빛이 모여 새 검은 달
  // (월식탄)이 응축된다. 손이 그 달을 들어 발사관 입구로 밀어 넣으면 달이 다시 해를 가리고 다이아몬드 반지가 번쩍인다.
  eclipseRite(spec) {
    const Sh = rest(spec.shell);
    const H = rest(spec.support);
    const palm = spec.palm;
    const lift = add(palm, spec.shellOnPalm); // 손바닥 위 달 자리
    const front = add(Sh.pos, [0, 0, -0.08]);
    const hand = (at) => add(palm, sub(at, lift)); // 달을 받친 채 따라가는 손 자리
    const C = { pos: [-0.07, 0.03, 0.0], rot: [0.16, 0.5, -0.14] };
    return {
      tracks: [
        track(spec.shell, [
          K(0, lift, Sh.rot, { vis: false }), K(0.2, lift, Sh.rot), K(0.201, null, null, { vis: true }),
          K(0.46, lift, Sh.rot), K(0.56, front, Sh.rot, { ease: "inOut" }), K(0.62, Sh.pos, Sh.rot, { ease: "out" }), K(1, Sh.pos, Sh.rot),
        ]),
        track(spec.support, [
          K(0, H.pos, H.rot),
          K(0.16, add(palm, [0.02, -0.12, 0.06]), spec.palmRot, { ease: "inOut" }),
          K(0.26, palm, spec.palmRot, { ease: "out" }),
          K(0.46, add(palm, [0, 0.008, 0]), spec.palmRot),
          K(0.56, hand(front), spec.palmRot, { ease: "inOut" }),
          K(0.62, hand(Sh.pos), spec.palmRot, { ease: "out" }),
          K(0.7, add(hand(Sh.pos), [0.01, -0.06, 0.05]), add(spec.palmRot, [0.4, 0, 0]), { ease: "out" }),
          K(0.9, H.pos, H.rot, { ease: "inOut" }),
        ]),
      ],
      custom: spec.charge,
      restore: spec.endCharge,
      rig: [
        K(0, Z, Z), K(0.15, C.pos, C.rot, { ease: "inOut" }), K(0.6, C.pos, C.rot),
        K(0.64, add(C.pos, [0, 0.008, 0.02]), add(C.rot, [0.06, 0, 0.02]), { ease: "out" }),
        K(0.74, C.pos, C.rot), K(1, Z, Z, { ease: "inOut" }),
      ],
      events: [[0.04, "eclipseOpen"], [0.18, "eclipseGather"], [0.62, "eclipseSeat"], [0.68, "eclipseRing"]],
    };
  },

  // 리볼버 — 실린더가 왼쪽으로 젖혀져 나오고(크레인), 추출봉이 빈 탄피를 밀어내고, 받친 손이 새
  // 탄 한 발을 약실에 꽂은 뒤, 손목을 꺾어 실린더를 닫고 한 칸 돌려 맞춘다(재장전이 0.55초라 아주
  // 빠르다 — 강력 총은 한 번에 한 발씩 넣는다).
  revolver(spec) {
    const Cy = rest(spec.cylinder);
    const H = rest(spec.support);
    const pivot = add(Cy.pos, spec.cranePivot); // 실린더 중심에서 크레인 축까지
    const open = 1.35;
    const swing = (a) => add(pivot, rotZ(sub(Cy.pos, pivot), a));
    const cylAt = (a, spin = 0) => ({ pos: swing(a), rot: [Cy.rot[0], Cy.rot[1], Cy.rot[2] + a + spin] });
    const o = cylAt(open);
    const spun = cylAt(0, Math.PI / 3);
    // 탄을 넣을 약실 — 열린 실린더에서 화면 쪽(위·왼쪽)에 오는 약실 하나.
    const chamberLocal = spec.chamber; // 실린더 중심 기준 약실 뒤쪽 입구
    const chamberOpen = add(o.pos, rotZ(chamberLocal, o.rot[2]));
    const round = spec.round;
    const R = rest(round);
    const roundIn = add(chamberOpen, [0, 0, -0.012]);
    const roundPre = add(chamberOpen, [0, 0, 0.07]);
    const hOff = spec.roundHandOffset;
    const tracks = [
      track(spec.cylinder, [
        K(0, Cy.pos, Cy.rot), K(0.05, Cy.pos, Cy.rot), K(0.2, o.pos, o.rot, { ease: "out" }),
        K(0.56, o.pos, o.rot), K(0.67, Cy.pos, [Cy.rot[0], Cy.rot[1], Cy.rot[2]], { ease: "in" }),
        K(0.7, Cy.pos, Cy.rot), K(0.82, spun.pos, spun.rot, { ease: "out" }),
        K(0.9999, spun.pos, spun.rot), K(1, Cy.pos, Cy.rot),
      ]),
      track(round, [
        K(0, R.pos, R.rot, { vis: false }), K(0.3, add(roundPre, [-0.02, -0.1, 0.04]), [0.5, 0, 0]),
        K(0.301, null, null, { vis: true }),
        K(0.42, roundPre, [0, 0, 0], { ease: "inOut" }),
        K(0.5, roundIn, [0, 0, 0], { ease: "in" }),
        K(0.501, roundIn, null, { vis: false }),
        K(1, R.pos, R.rot, { vis: false }),
      ]),
    ];
    // 추출봉 — 탄피들이 뒤로 밀려 나왔다 돌아간다(실린더 안의 탄 메시들).
    for (const b of spec.cases) {
      const Bc = rest(b);
      tracks.push(track(b, [K(0, Bc.pos, Bc.rot), K(0.22, Bc.pos), K(0.27, add(Bc.pos, [0, 0, 0.03]), null, { ease: "out" }), K(0.33, Bc.pos, null, { ease: "in" }), K(1, Bc.pos)]));
    }
    tracks.push(track(spec.support, [
      K(0, H.pos, H.rot),
      K(0.14, add(H.pos, [-0.06, -0.22, 0.06]), add(H.rot, [0.6, 0, 0.3]), { ease: "in" }),
      K(0.3, add(add(roundPre, [-0.02, -0.1, 0.04]), hOff), spec.roundHandRot),
      K(0.42, add(roundPre, hOff), spec.roundHandRot, { ease: "inOut" }),
      K(0.5, add(roundIn, hOff), spec.roundHandRot, { ease: "in" }),
      K(0.58, add(o.pos, spec.closeHandOffset), spec.closeHandRot, { ease: "inOut" }),
      K(0.67, add(Cy.pos, spec.closeHandOffset), spec.closeHandRot, { ease: "in" }),
      K(0.86, H.pos, H.rot, { ease: "inOut" }),
    ]));
    const C = { pos: [-0.02, 0.03, 0], rot: [0.28, 0.14, -0.2] };
    return {
      tracks,
      custom: spec.charge,
      restore: spec.endCharge,
      rig: [
        K(0, Z, Z), K(0.15, C.pos, C.rot, { ease: "out" }), K(0.66, C.pos, C.rot),
        K(0.7, add(C.pos, [0, 0.012, 0]), add(C.rot, [0.05, 0, 0.08]), { ease: "out" }),
        K(0.78, C.pos, C.rot), K(1, Z, Z, { ease: "inOut" }),
      ],
      events: spec.events ?? [[0.05, "cylOpen"], [0.24, "caseEject"], [0.5, "roundIn"], [0.67, "cylClose"], [0.72, "cylSpin"]],
    };
  },

  // RPG — 발사관 앞에서 새 로켓을 들고 와 꼬리(추진부)부터 발사관 입구에 꽂아 밀어 넣는다.
  rocket(spec) {
    const Rk = rest(spec.rocket);
    const H = rest(spec.support);
    const hOff = spec.holdOffset;
    const front = add(Rk.pos, [0, 0, -0.24]);
    const below = add(Rk.pos, [0.06, OFF_Y + 0.05, -0.3]);
    const belowRot = add(Rk.rot, [-0.7, 0.2, 0]);
    // 발사관을 옆으로 더 돌린다 — 정면 그대로면 카메라가 관 뒤에서 앞을 보는 셈이라 앞쪽에서 꽂는 로켓이
    // 관에 가려 안 보였다(찍어 보고 바꿨다).
    const C = { pos: [-0.07, 0.03, 0.0], rot: [0.16, 0.5, -0.14] };
    return {
      tracks: [
        track(spec.rocket, [
          K(0, below, belowRot, { vis: false }), K(0.2, below, belowRot), K(0.201, null, null, { vis: true }),
          K(0.42, front, Rk.rot, { ease: "inOut" }),
          K(0.62, add(Rk.pos, [0, 0, -0.004]), Rk.rot, { ease: "inOut" }),
          K(0.66, Rk.pos, Rk.rot, { ease: "out" }), K(1, Rk.pos, Rk.rot),
        ]),
        track(spec.support, [
          K(0, H.pos, H.rot),
          K(0.17, add(below, hOff), spec.holdRot, { ease: "in" }),
          K(0.201, add(below, hOff), spec.holdRot),
          K(0.42, add(front, hOff), spec.holdRot, { ease: "inOut" }),
          K(0.62, add(add(Rk.pos, [0, 0, -0.004]), hOff), spec.holdRot, { ease: "inOut" }),
          K(0.68, add(add(Rk.pos, hOff), [0, -0.02, -0.02]), spec.holdRot, { ease: "out" }),
          K(0.88, H.pos, H.rot, { ease: "inOut" }),
        ]),
      ],
      rig: [
        K(0, Z, Z), K(0.16, C.pos, C.rot, { ease: "inOut" }), K(0.6, C.pos, C.rot),
        K(0.65, add(C.pos, [0, 0.006, 0.012]), add(C.rot, [0.05, 0, 0.02]), { ease: "out" }),
        K(0.72, C.pos, C.rot), K(1, Z, Z, { ease: "inOut" }),
      ],
      events: [[0.22, "rocketGrab"], [0.44, "rocketSlide"], [0.64, "rocketLock"]],
    };
  },

  // 미니건 — 걸쇠를 풀고 탄띠를 걷어 낸 뒤 탄약통을 통째로 떼어 내고, 새 탄약통을 걸어 잠근 다음
  // 탄띠를 한 칸씩 물려 넣는다. 다 물리면 모터가 한 번 웅 돈다.
  box(spec) {
    const Bx = rest(spec.box);
    const H = rest(spec.support);
    const links = spec.links;
    const hOff = spec.holdOffset;
    const hRot = spec.holdRot;
    const off = add(Bx.pos, [-0.08, OFF_Y + 0.05, 0.04]);
    const offRot = add(Bx.rot, [0.2, 0, 0.5]);
    const pre = add(Bx.pos, [-0.006, -0.06, 0]);
    const seat = add(Bx.pos, [0, 0.006, 0]);
    const C = { pos: [-0.05, 0.06, 0.01], rot: [0.07, 0.24, -0.32] };
    const linkVis = (p) => {
      // 0.18~0.26 걷어 냄(끝에서부터), 0.76~0.86 물려 넣음(처음부터)
      const n = links.length;
      let shown = n;
      if (p >= 0.18 && p < 0.76) shown = Math.round(n * (1 - clamp01((p - 0.18) / 0.08)));
      else if (p >= 0.76 && p < 0.86) shown = Math.round(n * clamp01((p - 0.76) / 0.1));
      links.forEach((l, i) => { l.visible = i < shown; });
    };
    return {
      tracks: [
        track(spec.box, [
          K(0, Bx.pos, Bx.rot, { vis: true }), K(0.26, Bx.pos, Bx.rot),
          K(0.27, add(Bx.pos, [-0.004, -0.012, 0]), Bx.rot, { ease: "out" }),
          K(0.41, off, offRot, { ease: "inOut" }), K(0.411, off, offRot, { vis: false }),
          K(0.55, off, add(offRot, [0, 0, -0.9])), K(0.551, null, null, { vis: true }),
          K(0.7, pre, add(Bx.rot, [0, 0, -0.08]), { ease: "inOut" }),
          K(0.73, seat, Bx.rot, { ease: "in" }), K(0.76, Bx.pos, Bx.rot, { ease: "out" }), K(1, Bx.pos, Bx.rot),
        ]),
        track(spec.support, [
          K(0, H.pos, H.rot),
          K(0.09, add(H.pos, [-0.08, -0.14, 0.04]), add(H.rot, [0.4, 0, -0.6]), { ease: "inOut" }),
          K(0.17, add(Bx.pos, hOff), hRot, { ease: "inOut" }),
          K(0.27, add(add(Bx.pos, [-0.004, -0.012, 0]), hOff), hRot, { ease: "out" }),
          K(0.41, add(off, hOff), add(hRot, [0.2, 0, 0.5]), { ease: "inOut" }),
          K(0.55, add(off, hOff), add(hRot, [0.2, 0, -0.4])),
          K(0.7, add(pre, hOff), hRot, { ease: "inOut" }),
          K(0.73, add(seat, hOff), hRot, { ease: "in" }),
          K(0.78, add(spec.feed, [0.0, 0.03, 0.03]), spec.feedRot, { ease: "inOut" }),
          K(0.86, add(spec.feed, [0.05, 0.05, 0.03]), spec.feedRot, { ease: "inOut" }),
          K(1, H.pos, H.rot, { ease: "inOut" }),
        ]),
      ],
      rig: [
        K(0, Z, Z), K(0.12, C.pos, C.rot, { ease: "inOut" }), K(0.725, C.pos, C.rot),
        K(0.75, add(C.pos, [0, 0.012, 0]), add(C.rot, [0.04, 0, 0.04]), { ease: "out" }),
        K(0.8, C.pos, C.rot),
        K(0.9, add(C.pos, [0, 0.004, 0.006]), add(C.rot, [0, 0, 0.02])), // 모터가 돌며 살짝 떤다
        K(1, Z, Z, { ease: "inOut" }),
      ],
      events: spec.events ?? [[0.18, "boxUnlatch"], [0.19, "beltOut"], [0.28, "boxOff"], [0.72, "boxOn"], [0.735, "boxLatch"], [0.77, "beltFeed"], [0.88, "motorWhir"]],
      custom: (p) => {
        linkVis(p);
        spec.charge?.(p); // 레전드 스킨의 재장전 연출
      },
      restore: () => {
        links.forEach((l) => { l.visible = true; });
        spec.endCharge?.();
      },
    };
  },

  // 펌프 산탄총 — 총을 비틀어 아래 장전구를 보이고, 손이 화면 아래에서 산탄을 한 발씩 집어 와
  // 장전구에 밀어 넣는다(네 발). 마지막에 펌프를 당겼다 민다("척-척").
  shells(spec) {
    const H = rest(spec.support);
    const P = rest(spec.pump);
    const shell = spec.shell;
    const Sh = rest(shell);
    const port = spec.port; // 장전구(리시버 밑면) 자리
    const sOff = spec.shellInHand; // 손 기준 산탄 자리
    const hRot = spec.holdRot;
    const fetch = add(port, [-0.05, OFF_Y + 0.06, 0.04]);
    const shellAt = (handPos) => sub(handPos, sOff);
    const handKeys = [K(0, H.pos, H.rot)];
    const shellKeys = [K(0, Sh.pos, Sh.rot, { vis: false })];
    const events = [];
    const N = 4;
    for (let i = 0; i < N; i++) {
      const c = 0.1 + i * 0.15;
      const under = add(add(port, [0, -0.035, 0.03]), sOff);
      const pushed = add(add(port, [0, 0.006, -0.03]), sOff);
      handKeys.push(
        K(c + 0.05, fetch, add(hRot, [0.5, 0, 0.3]), { ease: "in" }),
        K(c + 0.1, under, hRot, { ease: "out" }),
        K(c + 0.13, pushed, add(hRot, [-0.15, 0, 0]), { ease: "in" }),
      );
      shellKeys.push(
        K(c + 0.05, shellAt(fetch), [0.4, 0, 0.2], { vis: false }),
        K(c + 0.051, null, null, { vis: true }),
        K(c + 0.1, shellAt(under), [0.08, 0, 0], { ease: "out" }),
        K(c + 0.13, shellAt(pushed), [0, 0, 0], { ease: "in" }),
        K(c + 0.131, null, null, { vis: false }),
      );
      events.push([c + 0.125, "shellIn"]);
    }
    const pumpBack = add(P.pos, [0, 0, 0.075]);
    const handOnPump = (pumpPos) => add(H.pos, sub(pumpPos, P.pos));
    handKeys.push(
      K(0.76, H.pos, H.rot, { ease: "inOut" }),
      K(0.8, H.pos, H.rot),
      K(0.84, handOnPump(pumpBack), H.rot, { ease: "inOut" }),
      K(0.89, H.pos, H.rot, { ease: "in" }),
      K(1, H.pos, H.rot),
    );
    shellKeys.push(K(1, Sh.pos, Sh.rot, { vis: false }));
    const C = { pos: [-0.05, 0.06, 0.01], rot: [0.12, 0.24, -0.46] };
    return {
      tracks: [
        track(spec.support, handKeys),
        track(shell, shellKeys),
        track(spec.pump, [K(0, P.pos, P.rot), K(0.8, P.pos), K(0.84, pumpBack, null, { ease: "inOut" }), K(0.89, P.pos, null, { ease: "in" }), K(1, P.pos)]),
      ],
      rig: [
        K(0, Z, Z), K(0.1, C.pos, C.rot, { ease: "inOut" }), K(0.74, C.pos, C.rot),
        K(0.8, [0, 0.01, 0], [0.04, 0.04, -0.1], { ease: "inOut" }), // 펌프를 당기려고 총을 바로 세운다
        K(0.84, [0, 0.01, 0.015], [0.02, 0.06, -0.12]),
        K(0.9, [0, 0.016, -0.008], [0.08, 0.04, -0.08], { ease: "out" }),
        K(1, Z, Z, { ease: "inOut" }),
      ],
      events: [...events, [0.805, "pumpBack"], [0.875, "pumpForward"]],
    };
  },

  // 톱아웃 샷건(스프레이) — 총열을 아래로 꺾어 열고(경첩), 빈 탄피가 튀어나오고, 화면 아래에서
  // 왼손이 새 탄을 집어 와 약실에 꽂은 뒤 손목을 튕겨 "철컥" 닫는다.
  break(spec) {
    const Br = rest(spec.barrel);
    const hand = spec.reloadHand;
    const shell = spec.shell;
    const Sh = rest(shell);
    const open = -0.62;
    const chamber = (a) => add(Br.pos, rotX(spec.chamber, Br.rot[0] + a)); // 총열 그룹 기준 약실 입구
    const axisAt = (a) => rotX([0, 0, -1], Br.rot[0] + a); // 총구 방향
    const ch = chamber(open);
    const ax = axisAt(open);
    const shellRot = [Br.rot[0] + open, 0, 0]; // 산탄이 열린 총열과 같은 방향으로 눕는다
    const into = add(ch, mul(ax, 0.03));
    const before = sub(ch, mul(ax, 0.07));
    const ejectTo = add(ch, [0.06, 0.16, 0.2]);
    const sOff = spec.shellInHand;
    const hRot = spec.holdRot;
    const fetch = add(before, [-0.12, OFF_Y + 0.1, 0.06]);
    const C = { pos: [-0.012, 0.022, 0], rot: [-0.04, 0.12, -0.28] };
    return {
      tracks: [
        track(spec.barrel, [
          K(0, Br.pos, Br.rot), K(0.03, Br.pos, Br.rot), K(0.16, Br.pos, add(Br.rot, [open, 0, 0]), { ease: "out" }),
          K(0.7, Br.pos, add(Br.rot, [open, 0, 0])), K(0.79, Br.pos, Br.rot, { ease: "in" }), K(1, Br.pos, Br.rot),
        ]),
        track(shell, [
          K(0, Sh.pos, Sh.rot, { vis: false }), K(0.16, ch, shellRot), K(0.161, null, null, { vis: true }),
          K(0.3, ejectTo, [open - 2.6, 0.6, 1.2], { ease: "out" }), K(0.301, null, null, { vis: false }),
          K(0.33, sub(fetch, sOff), [open + 0.6, 0, 0.4]), K(0.331, null, null, { vis: true }),
          K(0.47, before, shellRot, { ease: "inOut" }), K(0.56, into, shellRot, { ease: "in" }),
          K(0.561, null, null, { vis: false }), K(1, Sh.pos, Sh.rot, { vis: false }),
        ]),
        track(hand, [
          K(0, fetch, hRot, { vis: false }), K(0.24, fetch, hRot), K(0.241, null, null, { vis: true }),
          K(0.33, fetch, add(hRot, [0.6, 0, 0.4])),
          K(0.47, add(before, sOff), hRot, { ease: "inOut" }),
          K(0.56, add(into, sOff), hRot, { ease: "in" }),
          K(0.72, add(fetch, [0.02, 0, 0]), add(hRot, [0.5, 0, 0.3]), { ease: "in" }),
          K(0.721, null, null, { vis: false }), K(1, null, null, { vis: false }),
        ]),
      ],
      rig: [
        K(0, Z, Z), K(0.14, C.pos, C.rot, { ease: "out" }), K(0.7, C.pos, C.rot),
        K(0.76, add(C.pos, [0, -0.006, 0.006]), add(C.rot, [-0.06, 0, 0])), // 손목을 튕기려 살짝 내렸다가
        K(0.8, add(C.pos, [0, 0.016, 0]), add(C.rot, [0.1, 0, 0.03]), { ease: "out" }), // 휙 올리며 닫는다
        K(0.86, C.pos, C.rot), K(1, Z, Z, { ease: "inOut" }),
      ],
      custom: spec.charge,
      restore: spec.endCharge,
      events: spec.events ?? [[0.04, "breakOpen"], [0.17, "caseEject"], [0.55, "shellIn"], [0.79, "breakClose"]],
    };
  },

  // 페인트볼 건 — 호퍼 뚜껑을 젖히고, 화면 아래에서 페인트볼 통(팟)을 들고 와 기울여 붓고(알이
  // 하나씩 채워진다), 통을 치우며 뚜껑을 닫는다.
  hopper(spec) {
    const H = rest(spec.support);
    const L = rest(spec.lid);
    const pod = spec.pod;
    const Pd = rest(pod);
    const balls = spec.balls;
    const above = spec.above; // 호퍼 입구 위(모델 좌표)
    const lidHand = spec.lidHand;
    const pOff = spec.podInHand;
    const fetch = add(above, [0.02, OFF_Y - 0.05, 0.06]);
    const upright = [0, 0, 0];
    const pourRot = spec.pourRot ?? [0, 0, -2.2];
    const pourHandRot = spec.pourHandRot ?? add(spec.podHandRot, [0, 0, -1.6]);
    const C = { pos: [-0.01, 0.016, 0], rot: [-0.06, 0.1, -0.16] };
    const ballVis = (p) => {
      // 0.24에 비고(뚜껑을 여는 순간 — 남은 알이 없는 채로 재장전한다고 본다), 0.6~0.8에 하나씩 찬다.
      const n = balls.length;
      let shown = n;
      if (p >= 0.24 && p < 0.6) shown = 0;
      else if (p >= 0.6 && p < 0.8) shown = Math.floor(n * clamp01((p - 0.6) / 0.2) + 0.0001);
      balls.forEach((b, i) => { b.visible = i < shown; });
    };
    return {
      tracks: [
        track(spec.lid, [
          K(0, L.pos, L.rot), K(0.2, L.pos, L.rot), K(0.27, L.pos, add(L.rot, [0, 0, spec.lidOpen]), { ease: "out" }),
          K(0.84, L.pos, add(L.rot, [0, 0, spec.lidOpen])), K(0.9, L.pos, L.rot, { ease: "in" }), K(1, L.pos, L.rot),
        ]),
        track(pod, [
          K(0, Pd.pos, Pd.rot, { vis: false }), K(0.4, sub(fetch, pOff), upright), K(0.401, null, null, { vis: true }),
          K(0.55, add(above, [0.02, 0.09, 0]), upright, { ease: "inOut" }),
          K(0.62, add(above, [0.03, 0.06, 0]), pourRot, { ease: "inOut" }),
          K(0.8, add(above, [0.03, 0.06, 0]), pourRot),
          K(0.86, add(above, [0.06, 0.12, 0.02]), [0, 0, -0.6], { ease: "inOut" }),
          K(0.93, sub(add(fetch, [0.04, 0, 0]), pOff), upright, { ease: "in" }),
          K(0.931, null, null, { vis: false }), K(1, Pd.pos, Pd.rot, { vis: false }),
        ]),
        track(spec.support, [
          K(0, H.pos, H.rot),
          K(0.18, lidHand, spec.lidHandRot, { ease: "inOut" }),
          K(0.27, add(lidHand, [0.02, 0.03, 0]), spec.lidHandRot, { ease: "out" }),
          K(0.4, fetch, spec.podHandRot, { ease: "in" }),
          K(0.55, add(add(above, [0.02, 0.09, 0]), pOff), spec.podHandRot, { ease: "inOut" }),
          K(0.62, add(add(above, [0.03, 0.06, 0]), spec.pourHandOffset), pourHandRot, { ease: "inOut" }),
          K(0.8, add(add(above, [0.03, 0.06, 0]), spec.pourHandOffset), pourHandRot),
          K(0.86, add(add(above, [0.06, 0.12, 0.02]), pOff), add(spec.podHandRot, [0, 0, -0.4]), { ease: "inOut" }),
          K(0.93, add(fetch, [0.04, 0, 0]), spec.podHandRot, { ease: "in" }),
          K(1, H.pos, H.rot, { ease: "out" }),
        ]),
      ],
      rig: [K(0, Z, Z), K(0.15, C.pos, C.rot, { ease: "inOut" }), K(0.88, C.pos, C.rot), K(0.91, add(C.pos, [0, 0.008, 0]), add(C.rot, [0.03, 0, 0])), K(1, Z, Z, { ease: "inOut" })],
      events: spec.events ?? [[0.21, "lidOpen"], [0.42, "podGrab"], [0.61, "pour"], [0.89, "lidClose"]],
      moreEvents: spec.moreEvents, // 픽셀 페인트볼 건 — 칸이 찰 때마다 나는 소리
      custom: (p) => {
        ballVis(p);
        spec.charge?.(p);
      },
      restore: () => {
        balls.forEach((b) => { b.visible = true; });
        spec.endCharge?.();
      },
    };
  },
};

// 모델 하나의 재장전 모션. update(reloading, p)는 { rig, events }를 돌려준다 — rig는 손에 든 총
// 전체 자세에 더할 값(없으면 null), events는 이번 프레임에 지나간 소리 사건 이름들.
export function createReloadAnimator(model) {
  const spec = model.reload;
  const plan = spec && PLANS[spec.style]?.(spec);
  if (!plan) return null;
  const rig = track({ position: { toArray: () => Z }, rotation: { x: 0, y: 0, z: 0 } }, plan.rig);
  const rests = plan.tracks.map((tr) => ({ obj: tr.obj, ...rest(tr.obj) }));
  const events = [...plan.events].sort((a, b) => a[0] - b[0]);
  let active = false;
  let lastP = -1;

  function restore() {
    for (const r of rests) {
      r.obj.position.fromArray(r.pos);
      r.obj.rotation.set(r.rot[0], r.rot[1], r.rot[2]);
      r.obj.visible = r.vis;
    }
    plan.restore?.();
    active = false;
    lastP = -1;
  }

  function update(reloading, progress) {
    if (!reloading) {
      if (active) restore();
      return null;
    }
    const p = clamp01(progress);
    if (!active || p < lastP - 0.2) {
      // 새 재장전(또는 다시 시작한 재장전) — 지나간 사건 기록을 비운다.
      active = true;
      lastP = -1;
    }
    const fired = [];
    for (const [t, name] of events) if (t > lastP && t <= p) fired.push(name);
    plan.moreEvents?.(lastP, p, fired);
    lastP = p;
    for (const tr of plan.tracks) {
      const s = sample(tr.keys, p);
      tr.obj.position.set(s.pos[0], s.pos[1], s.pos[2]);
      tr.obj.rotation.set(s.rot[0], s.rot[1], s.rot[2]);
      tr.obj.visible = s.vis;
    }
    plan.custom?.(p);
    const r = sample(rig.keys, p);
    return { rig: r, events: fired };
  }

  return { update, restore };
}
