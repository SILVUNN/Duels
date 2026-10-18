// 무기 발사음. 오프닝 효과음(openingSound.js)·메뉴 배경음악(menuSound.js)과 같은 이유로
// 외부 음원을 전혀 쓰지 않고 Web Audio API로 직접 합성한다(사용자 요청: "저작권 없는거로,
// 너가 만들어도 좋고" — 그 방침을 발사음에도 그대로 따른다).
//
// 지금은 돌격소총·점사소총 두 정만 넣는다(사용자 확정). 처음엔 두 무기가 크랙+몸통+꼬리
// 세 겹을 같은 필터 타입·파형으로 만들고 숫자(주파수·길이)만 다르게 줬는데, "좀 더 소리가
// 다르게"라는 피드백을 받아 아예 각 겹의 필터 타입과 오실레이터 파형 자체를 다르게 짰다 —
// 그래야 그냥 피치만 다른 같은 총이 아니라 서로 다른 종류의 총처럼 들린다:
// - 돌격소총은 그대로 "묵직한 붐" 계열이다. 밴드패스로 공명시킨 크랙(2.6kHz대를 도드라지게
//   울리는 타격감) + 삼각파로 낮은 데까지 훑어 내리는 몸통(190→55Hz, 두꺼운 저역 쿵) +
//   로우패스로 거른 꼬리(저역이 남는 잔향)로, 전체적으로 둥글고 저역이 실린 소리다.
// - 점사소총은 "얇고 금속성 있는 탁" 계열로 완전히 바꿨다. 하이패스로 거른 크랙(저역을 다
//   들어내 5kHz대 위주로만 남긴, 가볍고 쨍한 타격감) + 사각파로 아주 짧게만 훑는 몸통
//   (260→140Hz, 저역 없이 딱딱한 기계음) + 몸통에는 없던 금속성 "핑" 층(3.3kHz 사인파 한
//   줄, 급격히 감쇠)을 더하고 + 꼬리도 로우패스 대신 하이패스로 바꿔(밝고 짧은 히스) 저역이
//   전혀 남지 않게 했다. 돌격소총과 나란히 들어도 저역/고역이 뒤바뀐 완전히 다른 총성이다.
// 각 무기의 실제 발사 간격(돌격소총 fireDelay 0.13초, 점사소총 burstFireDelay 0.18초)보다
// 한참 짧게 끊어야 연사 중에도 소리가 뭉개지지 않고 낱발이 또렷이 들린다. 발사마다 피치를
// 살짝 랜덤으로 흔들어 연사음이 매번 기계적으로 똑같이 반복되는 느낌을 없앤다.

import { getSharedAudioContext } from "./audioContext.js";

function fireNoiseBurst(ctx, when, duration, filterType, filterFreq, q, peak) {
  const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * duration), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = filterType;
  filter.frequency.value = filterFreq;
  filter.Q.value = q;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(peak, when);
  gain.gain.exponentialRampToValueAtTime(0.001, when + duration);
  src.connect(filter).connect(gain).connect(ctx.destination);
  src.start(when);
  src.stop(when + duration);
}

// preset의 겹(크랙/몸통/[핑]/꼬리)을 지금 시각 기준으로 한 번 스케줄링한다. ping은
// 점사소총처럼 금속성 배음을 더하고 싶을 때만 preset에 넣는 선택 층이다.
function fireGunshot(ctx, preset) {
  const when = ctx.currentTime;
  const jitter = 1 + (Math.random() - 0.5) * 0.06;

  fireNoiseBurst(ctx, when, preset.crackDur, preset.crackFilterType, preset.crackFreq * jitter, preset.crackQ, preset.crackPeak);

  const osc = ctx.createOscillator();
  osc.type = preset.bodyType;
  osc.frequency.setValueAtTime(preset.bodyFreqStart * jitter, when);
  osc.frequency.exponentialRampToValueAtTime(preset.bodyFreqEnd, when + preset.bodyDur * 0.7);
  const oscGain = ctx.createGain();
  oscGain.gain.setValueAtTime(preset.bodyPeak, when);
  oscGain.gain.exponentialRampToValueAtTime(0.001, when + preset.bodyDur);
  osc.connect(oscGain).connect(ctx.destination);
  osc.start(when);
  osc.stop(when + preset.bodyDur + 0.01);

  if (preset.ping) {
    const pingOsc = ctx.createOscillator();
    pingOsc.type = "sine";
    pingOsc.frequency.setValueAtTime(preset.ping.freq * jitter, when);
    const pingGain = ctx.createGain();
    pingGain.gain.setValueAtTime(preset.ping.peak, when);
    pingGain.gain.exponentialRampToValueAtTime(0.001, when + preset.ping.dur);
    pingOsc.connect(pingGain).connect(ctx.destination);
    pingOsc.start(when);
    pingOsc.stop(when + preset.ping.dur + 0.005);
  }

  fireNoiseBurst(ctx, when + 0.01, preset.tailDur, preset.tailFilterType, preset.tailFreq, preset.tailQ ?? 0.7, preset.tailPeak);
}

// 무기가 실제로 한 발 나갈 때(src/main.js의 resolveAction)마다 부른다. 자동재생이 아직 안
// 풀려 있으면(대부분 없을 일이지만) 조용히 포기하고 컨텍스트를 풀기만 시도한다 — 게임 진입
// 자체가 화면 클릭(포인터 락) 제스처를 거치므로 실전에서는 거의 항상 이미 풀려 있다.
function playGunshot(preset) {
  const ctx = getSharedAudioContext();
  if (!ctx) return;
  if (ctx.state !== "running") {
    ctx.resume();
    return;
  }
  fireGunshot(ctx, preset);
}

// 돌격소총 — 밴드패스 크랙 + 삼각파 저역 몸통 + 로우패스 꼬리. 둥글고 저역이 실린 "붐" 계열.
const ASSAULT_RIFLE_PRESET = {
  crackFilterType: "bandpass", crackFreq: 2600, crackQ: 1.1, crackPeak: 0.5, crackDur: 0.045,
  bodyType: "triangle", bodyFreqStart: 190, bodyFreqEnd: 55, bodyPeak: 0.4, bodyDur: 0.06,
  tailFilterType: "lowpass", tailFreq: 1200, tailPeak: 0.12, tailDur: 0.09,
};

// 점사소총 — 하이패스 크랙(저역 없음) + 사각파로 짧게만 훑는 몸통 + 금속성 사인파 핑 +
// 하이패스 꼬리. 저역이 전혀 남지 않는 얇고 쨍한 "탁" 계열이라 돌격소총과 나란히 들어도
// 완전히 다른 총으로 들린다.
const BURST_RIFLE_PRESET = {
  crackFilterType: "highpass", crackFreq: 5200, crackQ: 0.9, crackPeak: 0.46, crackDur: 0.025,
  bodyType: "square", bodyFreqStart: 260, bodyFreqEnd: 140, bodyPeak: 0.22, bodyDur: 0.03,
  ping: { freq: 3300, peak: 0.14, dur: 0.05 },
  tailFilterType: "highpass", tailFreq: 4000, tailPeak: 0.06, tailDur: 0.045,
};

export function playAssaultRifleShot() {
  playGunshot(ASSAULT_RIFLE_PRESET);
}

export function playBurstRifleShot() {
  playGunshot(BURST_RIFLE_PRESET);
}

// 상대(봇)의 사격음 — 맞든 빗나가든 쏠 때마다 난다(0. 설계/2. 게임 시스템.md "봇 AI").
// 내 총소리와 같은 크기로 나면 누가 쏘는지 헷갈리므로 거리에 따라 줄인다: 10m 안쪽은
// 그대로, 멀어질수록 작아져 40m 밖은 거의 안 들린다. 겹(크랙/몸통/꼬리)의 peak만 줄인
// 복사본을 쓴다 — 음색은 그대로 두고 크기만 바꾸는 게 목적이다.
export function playEnemyRifleShot(distance = 0) {
  const volume = Math.max(0.12, Math.min(1, 10 / Math.max(10, distance))) * 0.7;
  playGunshot({
    ...ASSAULT_RIFLE_PRESET,
    crackPeak: ASSAULT_RIFLE_PRESET.crackPeak * volume,
    bodyPeak: ASSAULT_RIFLE_PRESET.bodyPeak * volume,
    tailPeak: ASSAULT_RIFLE_PRESET.tailPeak * volume,
  });
}
