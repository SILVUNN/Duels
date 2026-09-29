// 실시간 1v1 대전 — 서버(3. 서버/match.py)는 두 소켓 사이 메시지를 그대로 중계만 한다
// (클라이언트 신뢰 모델, 2. 개발/3. 서버 기술 선택.md 참고). 판정 권위는 항상 "자기 자신"에게
// 있다: 내가 상대를 맞혔다고 판단하면 hit 메시지만 보내고, 실제로 체력을 깎는 건 그 메시지를
// 받은 상대 쪽 클라이언트 자신이다.
//
// 브라우저 WebSocket API는 커스텀 헤더(Authorization)를 못 붙이므로, 세션 토큰은 쿼리
// 스트링으로 전달한다.

import { t } from "./language.js";

const STATE_HZ = 15;

export function createMultiplayer() {
  let ws = null;
  let stateGateOpen = true;

  const handlers = {
    matched: null,
    opponentState: null,
    opponentHit: null,
    opponentDeath: null,
    opponentLeft: null,
    error: null,
  };

  function connect(token) {
    return new Promise((resolve, reject) => {
      const proto = location.protocol === "https:" ? "wss:" : "ws:";
      let socket;
      try {
        socket = new WebSocket(`${proto}//${location.host}/ws?token=${encodeURIComponent(token)}`);
      } catch (err) {
        reject(err);
        return;
      }
      ws = socket;

      socket.addEventListener("open", () => resolve(), { once: true });
      socket.addEventListener("error", () => {
        handlers.error?.(t("matchServerUnreachable"));
        reject(new Error("웹소켓 연결 실패")); // 화면엔 안 뜨는 내부 진단용 메시지라 번역 대상이 아니다
      }, { once: true });
      socket.addEventListener("close", () => {
        if (ws === socket) ws = null;
      });
      socket.addEventListener("message", (e) => {
        let msg;
        try {
          msg = JSON.parse(e.data);
        } catch {
          return;
        }
        switch (msg.type) {
          case "matched": handlers.matched?.(msg); break;
          case "opponent_state": handlers.opponentState?.(msg); break;
          case "opponent_hit": handlers.opponentHit?.(msg); break;
          case "opponent_death": handlers.opponentDeath?.(msg); break;
          case "opponent_left": handlers.opponentLeft?.(msg); break;
          default: break;
        }
      });
    });
  }

  function send(obj) {
    if (ws && ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(obj));
  }

  function joinQueue() { send({ type: "queue_join" }); }
  function leaveQueue() { send({ type: "queue_leave" }); }
  function sendHit({ amount, isHead }) { send({ type: "hit", amount, isHead }); }
  function sendDeath() { send({ type: "death" }); }
  function leaveMatch() { send({ type: "leave" }); }

  // 위치/회전/체력은 매 프레임이 아니라 초당 STATE_HZ회로 쓰로틀한다 — 매 프레임 보내면
  // 로컬 테스트에서도 불필요하게 소켓을 두들긴다.
  function sendState(state) {
    if (!stateGateOpen) return;
    send({ type: "state", ...state });
    stateGateOpen = false;
    setTimeout(() => { stateGateOpen = true; }, 1000 / STATE_HZ);
  }

  function disconnect() {
    if (ws) {
      try { ws.close(); } catch { /* 이미 닫혔으면 무시 */ }
      ws = null;
    }
  }

  return {
    connect,
    disconnect,
    joinQueue,
    leaveQueue,
    sendState,
    sendHit,
    sendDeath,
    leaveMatch,
    onMatched: (cb) => { handlers.matched = cb; },
    onOpponentState: (cb) => { handlers.opponentState = cb; },
    onOpponentHit: (cb) => { handlers.opponentHit = cb; },
    onOpponentDeath: (cb) => { handlers.opponentDeath = cb; },
    onOpponentLeft: (cb) => { handlers.opponentLeft = cb; },
    onError: (cb) => { handlers.error = cb; },
  };
}
