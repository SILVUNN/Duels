// 기본적으로 새 버전은 커밋 즉시 모두에게 바로 보인다 — 다만 관리자가 `/admin` 페이지의
// "버전 공개 예약" 카드에서 원하는 시각을 직접 고르면, 그 시각 전까지는 일반 사용자에게
// 예전 버전이 그대로 보인다(사용자 요청 — "관리자 페이지에서 원하는 시간대에 버전업
// 할 수 있게", 예전엔 PATCH 15분/MINOR 1시간 자동 지연이었다). 새로고침해도 예약 시각
// 전까지는 예전 버전 그대로다(3. 서버/server.py의 serve_holdback_file_if_needed +
// release_state.json의 {baseline, stages} 참고). 관리자 계정(wkjwjn)은 로그인 쿠키로
// 이 예약을 건너뛰고 항상 최신을 받는다 — 서버가 판단하므로 이 파일은 신경 쓸 게
// 없다(main.js의 로그인 직후 강제 새로고침만 예외 — 처음 로그인하는 순간엔 이미 로드된
// 페이지가 예약 중이던 예전 파일일 수 있어서다).
//
// 이 파일이 하는 일은 두 가지뿐이다.
// 1) /api/release-state를 폴링해 "다음 업데이트까지" 카운트다운을 보여준다.
// 2) src/version.js를 폴링해 실제로 내용이 바뀌면(=서버가 새 버전 공개를 시작하면) 이
//    탭을 새로고침한다 — 관리자는 애초에 최신을 받고 있으니 이 비교가 걸릴 일이 없다.

import { GAME_VERSION } from "./version.js";

const POLL_INTERVAL_MS = 30_000;

const countdownEls = ["updateCountdown", "menuUpdateCountdown"]
  .map((id) => document.getElementById(id))
  .filter(Boolean);

// h:mm:ss 형식(사용자 확정) — 대기시간이 1시간까지 있어 분:초만으로는 부족하다.
function formatRemaining(ms) {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

let nextVisibleAt = null; // 서버가 알려준, 아직 안 지난 다음 단계의 공개 시각(ms) — 없으면 null

function renderCountdown() {
  if (nextVisibleAt == null) {
    for (const el of countdownEls) el.hidden = true;
    return;
  }
  const remaining = nextVisibleAt - Date.now();
  const text = `· 다음 업데이트까지: ${formatRemaining(remaining)}`;
  for (const el of countdownEls) {
    el.hidden = false;
    el.textContent = text;
  }
}

async function pollReleaseState() {
  try {
    const res = await fetch("/api/release-state", { cache: "no-store" });
    if (!res.ok) return;
    const data = await res.json();
    nextVisibleAt = data.nextVisibleAt;
  } catch {
    // 네트워크 문제 등 — 다음 주기에 다시 시도한다
  }
  renderCountdown();
}

// 서버가 지연 적용을 끝내고 새 파일을 내주기 시작하면 이 fetch도 새 내용을 받게 된다 —
// 그 전까지는 서버가 예전 버전을 그대로 돌려주므로 항상 GAME_VERSION과 같게 나온다.
async function pollForActualChange() {
  try {
    const res = await fetch(new URL("./version.js", import.meta.url), { cache: "no-store" });
    if (!res.ok) return;
    const text = await res.text();
    const match = text.match(/GAME_VERSION\s*=\s*"(\d+\.\d+\.\d+)"/);
    if (match && match[1] !== GAME_VERSION) location.reload();
  } catch {
    // 네트워크 문제 등 — 다음 주기에 다시 시도한다
  }
}

export function startVersionCheck() {
  if (countdownEls.length === 0) return;
  const poll = () => {
    pollReleaseState();
    pollForActualChange();
  };
  poll();
  setInterval(poll, POLL_INTERVAL_MS);
  setInterval(renderCountdown, 1000); // 폴링 사이에도 초 단위로 숫자만 갱신
}
