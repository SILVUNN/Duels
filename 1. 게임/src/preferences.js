// 마우스 감도와 소리 크기 — 언어·조작 키처럼 계정이 아니라 이 브라우저에 남는 취향이다(localStorage).
// 범위와 기본값의 원본은 config.js의 PREFERENCES다(0. 설계/2. 게임 시스템.md "설정 화면 구성").
import { PREFERENCES } from "./config.js";

const current = {};
const storageKey = (id) => `duels.pref.${id}`;
const clamp = (id, value) => Math.min(PREFERENCES[id].max, Math.max(PREFERENCES[id].min, value));

export function getPreference(id) {
  if (!(id in current)) {
    let saved = NaN;
    try {
      saved = Number.parseFloat(localStorage.getItem(storageKey(id)));
    } catch { /* 프라이빗 모드 — 기본값으로 */ }
    current[id] = Number.isFinite(saved) ? clamp(id, saved) : PREFERENCES[id].value;
  }
  return current[id];
}

export function setPreference(id, value) {
  current[id] = clamp(id, value);
  try {
    localStorage.setItem(storageKey(id), String(current[id]));
  } catch { /* 프라이빗 모드 — 이번 접속에만 */ }
}

// 음량(0~100)을 실제 배율로 바꾼다. 귀는 로그에 가까워 그대로 쓰면 슬라이더 위쪽이 다 비슷하게 들리므로 제곱으로 편다.
export function volumeGain(id) {
  const level = getPreference(id) / 100;
  return level * level;
}
