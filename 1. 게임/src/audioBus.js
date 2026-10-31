// 효과음이 함께 지나는 공용 출력 경로 — "소리를 더 고퀄하게"(사용자 요청)의 핵심이다.
//
// 지금까지 효과음은 전부 오실레이터를 ctx.destination에 **직접** 꽂았다. 그러면 세 가지가
// 빠진다:
//
//   1. **공간** — 아무 울림이 없어서 소리가 귀 바로 앞에서 뚝 끊긴다. 게임 소리가 싸구려로
//      들리는 가장 큰 이유다. 짧은 잔향(리버브)을 섞으면 "어떤 공간 안에서 난 소리"가 된다.
//   2. **스테레오** — 전부 한가운데서 난다. 적이 왼쪽에서 죽었는지 오른쪽에서 죽었는지
//      귀로 알 수 없다.
//   3. **정리(리미팅)** — 여러 소리가 겹치면 합이 1을 넘어 깨진다(디지털 클리핑). 압축기
//      하나를 물려 두면 겹쳐도 깨지지 않고, 전체가 "믹스된" 소리로 들린다.
//
// 이 파일은 그 셋을 한 번만 만들어 두고 모든 효과음이 같은 길로 나가게 한다:
//
//     소리 ─┬─────────────────────▶ dry  ─┐
//           └─ send(gain) ─▶ convolver ─▶ wet ─┴─▶ master ─▶ compressor ─▶ 스피커
//
// 리버브용 임펄스 응답(IR)은 외부 음원 없이 **직접 만든다**(저작권 방침 그대로) — 지수로
// 감쇠하는 잡음에 저역 통과를 걸어 좌우를 살짝 다르게 만든 것으로, 작은 실내 울림이 된다.

import { getSharedAudioContext } from "./audioContext.js";
import { volumeGain } from "./preferences.js";

const MASTER_LEVEL = 0.9; // 설정의 효과음 음량이 100%일 때의 크기
let bus = null;

// 작은 실내 울림 한 덩어리를 만든다. 길이 1.1초, 좌우를 다른 난수로 채워 넓게 들리게 하고,
// 앞쪽 2ms는 비워 둔다(프리딜레이 — 원음과 잔향이 붙어 뭉치지 않게).
function buildImpulseResponse(ctx) {
  const duration = 1.1;
  const length = Math.ceil(ctx.sampleRate * duration);
  const preDelay = Math.ceil(ctx.sampleRate * 0.002);
  const impulse = ctx.createBuffer(2, length, ctx.sampleRate);
  for (let channel = 0; channel < 2; channel++) {
    const data = impulse.getChannelData(channel);
    let lowpassState = 0;
    for (let i = 0; i < length; i++) {
      if (i < preDelay) {
        data[i] = 0;
        continue;
      }
      const t = (i - preDelay) / (length - preDelay);
      // 지수 감쇠 — 꼬리가 길게 남지 않고 자연스럽게 사라진다.
      const decay = Math.pow(1 - t, 2.6);
      const noise = Math.random() * 2 - 1;
      // 한 극 저역 통과 — 잔향의 고역을 깎아 "쨍"하지 않게 한다(실제 방도 고역이 먼저 죽는다).
      lowpassState += (noise - lowpassState) * 0.35;
      data[i] = lowpassState * decay;
    }
  }
  return impulse;
}

// 공용 버스를 한 번만 만들고 재사용한다. AudioContext가 아직 없거나(자동재생 미해제)
// 만들다 실패하면 null — 부르는 쪽은 그때 ctx.destination에 직접 꽂는다(소리는 나야 한다).
export function getAudioBus() {
  const ctx = getSharedAudioContext();
  if (!ctx) return null;
  if (bus && bus.ctx === ctx) return bus;
  try {
    const compressor = ctx.createDynamicsCompressor();
    // 겹쳐도 깨지지 않을 만큼만 — 소리를 뭉개는 강한 압축이 아니라 천장을 막는 용도다.
    compressor.threshold.value = -12;
    compressor.knee.value = 18;
    compressor.ratio.value = 6;
    compressor.attack.value = 0.003;
    compressor.release.value = 0.18;
    compressor.connect(ctx.destination);

    const master = ctx.createGain();
    master.gain.value = MASTER_LEVEL * volumeGain("sfxVolume");
    master.connect(compressor);

    const convolver = ctx.createConvolver();
    convolver.buffer = buildImpulseResponse(ctx);
    const wet = ctx.createGain();
    wet.gain.value = 0.9;
    convolver.connect(wet).connect(master);

    bus = { ctx, master, reverb: convolver };
    return bus;
  } catch {
    return null; // ConvolverNode가 없는 환경 등 — 아래 destinationFor가 알아서 직결한다
  }
}

// 설정 화면에서 효과음 음량을 바꾸면 바로 들린다. 버스가 아직 없으면 만들 때 읽는다.
export function applySfxVolume() {
  if (bus) bus.master.gain.setTargetAtTime(MASTER_LEVEL * volumeGain("sfxVolume"), bus.ctx.currentTime, 0.02);
}

// 소리를 꽂을 곳. 버스를 못 만들었으면 스피커에 직결한다.
export function destinationFor(ctx) {
  const b = getAudioBus();
  return b && b.ctx === ctx ? b.master : ctx.destination;
}

// 잔향으로 보내는 곳(보내는 양은 부르는 쪽이 gain으로 정한다). 버스가 없으면 null —
// 그때는 잔향 없이 원음만 난다.
export function reverbFor(ctx) {
  const b = getAudioBus();
  return b && b.ctx === ctx ? b.reverb : null;
}

// 소리 하나가 지나갈 입구를 만들어 준다. pan(-1 왼쪽 ~ 1 오른쪽)과 send(잔향으로 보낼
// 비율 0~1)를 받아, 연결까지 끝난 GainNode를 돌려준다 — 부르는 쪽은 여기에 꽂기만 하면
// 된다. StereoPanner가 없는 브라우저에서는 패닝만 조용히 생략한다.
export function createVoice(ctx, { pan = 0, send = 0 } = {}) {
  const input = ctx.createGain();
  let node = input;
  if (pan !== 0 && ctx.createStereoPanner) {
    const panner = ctx.createStereoPanner();
    panner.pan.value = Math.max(-1, Math.min(1, pan));
    node.connect(panner);
    node = panner;
  }
  node.connect(destinationFor(ctx));
  if (send > 0) {
    const reverb = reverbFor(ctx);
    if (reverb) {
      const sendGain = ctx.createGain();
      sendGain.gain.value = send;
      node.connect(sendGain).connect(reverb);
    }
  }
  return input;
}
