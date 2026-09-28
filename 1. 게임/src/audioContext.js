// 오프닝 효과음(openingSound.js)과 메뉴 배경음악(menuSound.js)이 함께 쓰는 AudioContext
// 하나. 탭 하나에 컨텍스트 하나면 충분하고, 여러 개를 따로 만들면 "자동재생이 아직
// 풀렸는지"도 기능마다 따로 추적해야 해서 번거롭다 — 한쪽(예: 오프닝 사운드 버튼)에서
// 한 번 풀리면 다른 쪽(메뉴 음악)도 그 상태를 그대로 물려받는다.

let ctx = null;

export function getSharedAudioContext() {
  if (!ctx) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    ctx = new Ctx();
  }
  return ctx;
}
