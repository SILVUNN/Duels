// 사람 모델을 깎는 웹 워커 — humanShapes.js의 buildHumanParts를 메인 스레드 밖에서 돌린다.
// 몇 초 걸리는 일이라 메인 스레드에서 하면 그동안 화면이 멈춘다(humanModel.js 참고).
import { buildHumanParts } from "./humanShapes.js";

self.onmessage = (e) => {
  try {
    const t0 = performance.now();
    const times = {};
    let lap = t0;
    const parts = buildHumanParts(e.data.arms, (name) => {
      const now = performance.now();
      times[name] = Math.round(now - lap);
      lap = now;
    });
    const transfer = [];
    for (const lods of Object.values(parts)) for (const l of lods) for (const v of Object.values(l)) transfer.push(v.buffer);
    self.postMessage({ ok: true, parts, times, ms: Math.round(performance.now() - t0) }, transfer);
  } catch (err) {
    self.postMessage({ ok: false, error: String((err && err.stack) || err) });
  }
};
