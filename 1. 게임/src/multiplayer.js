// 실시간 1v1 대전 — 서버(3. 서버/match.py)는 두 소켓 사이 메시지를 그대로 중계만 한다
// (클라이언트 신뢰 모델, 2. 개발/3. 서버 기술 선택.md 참고). 판정 권위는 항상 "자기 자신"에게
// 있다: 내가 상대를 맞혔다고 판단하면 hit 메시지만 보내고, 실제로 체력을 깎는 건 그 메시지를
// 받은 상대 쪽 클라이언트 자신이다.
//
// 브라우저 WebSocket API는 커스텀 헤더(Authorization)를 못 붙이므로, 세션 토큰은 쿼리
// 스트링으로 전달한다.

import { t } from "./language.js";

const STATE_HZ = 15;
// 핑(사용자 요청 — "핑이랑 fps가 우측 상단에 뜨도록") — 2초마다 한 번씩 서버에 ping을
// 보내고 pong이 돌아오면 왕복 시간(RTT)을 그대로 "핑"으로 쓴다. 매 프레임 보낼 필요가
// 없으니 sendState(초당 15회)보다 훨씬 느슨한 주기로 충분하다.
const PING_INTERVAL_MS = 2000;

export function createMultiplayer() {
  let ws = null;
  let stateGateOpen = true;
  let pingTimer = null;
  let lastPing = null;

  const handlers = {
    matched: null,
    opponentState: null,
    opponentHit: null,
    opponentDeath: null,
    deathAt: null,
    opponentLeft: null,
    serverPaused: null,
    error: null,
    closed: null,
    partyWaiting: null,
    partyQueued: null,
    partyCancel: null,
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
      let opened = false;

      socket.addEventListener("open", () => {
        opened = true;
        startPinging();
        resolve();
      }, { once: true });
      // 붙지도 못했다 — 붙은 뒤에 끊긴 것은 아래 close가 알린다(여기서도 알리면 같은 일을 두 번 처리한다).
      socket.addEventListener("error", () => {
        if (opened) return;
        handlers.error?.(t("matchServerUnreachable"));
        reject(new Error("웹소켓 연결 실패")); // 화면엔 안 뜨는 내부 진단용 메시지라 번역 대상이 아니다
      }, { once: true });
      socket.addEventListener("close", () => {
        // disconnect()로 우리가 닫았거나 이미 새 연결로 바꿨으면 지난 소켓의 일이다 — 새 연결의 핑을 멈추면 안 된다.
        if (ws !== socket) return;
        ws = null;
        stopPinging();
        // 붙어 있다가 저쪽에서 끊겼다(서버 재시작 · 업데이트 배포 · 인터넷 끊김). 예전엔 아무에게도 알리지 않아, 대기 중이면
        // 영영 "찾는 중"이었고 매치 중이면 멈춘 상대를 앞에 두고 혼자 남았다(main.js의 onClosed).
        if (opened) handlers.closed?.();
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
          // 내 death에 서버가 정해 준 사망 시각 — 동시 사망 판정은 모두가 같은 시각을 써야 한다(round.js).
          case "death_at": handlers.deathAt?.(msg); break;
          case "opponent_time_up": handlers.opponentTimeUp?.(msg); break;
          // 밴픽·3판2선(랭크전 — 모든 랭크가 밴픽, 다이아 이상은 3판2선, 3. 서버/match.py "밴픽 · 3판2선") — 판마다 밴 시작·우리 팀 밴·마감과
          // 양 팀 공개, 그리고 3판2선에서 한 판이 끝날 때마다 서버가 정한 시리즈 점수.
          case "ban_start": handlers.banStart?.(msg); break;
          case "ban_update": handlers.banUpdate?.(msg); break;
          case "ban_done": handlers.banDone?.(msg); break;
          case "series": handlers.series?.(msg); break;
          case "opponent_round_stats": handlers.opponentRoundStats?.(msg); break;
          case "opponent_grenade": handlers.opponentGrenade?.(msg); break;
          case "opponent_rocket": handlers.opponentRocket?.(msg); break;
          case "opponent_bomb": handlers.opponentBomb?.(msg); break;
          case "opponent_c4": handlers.opponentC4?.(msg); break;
          // 다른 사람이 깐 지뢰가 밟혀 터졌다 — 깐 쪽이 판정해 { id }로 알린다.
          case "opponent_c4_boom": handlers.opponentC4Boom?.(msg); break;
          // 다른 사람이 깐 바늘(0. 설계/5. 아이템/총기류/3. 3번 슬롯 (유틸리티).md "바늘") — 보여 주기만 한다. 찔렸는지는 깐 쪽이 판정한다.
          case "opponent_needle": handlers.opponentNeedle?.(msg); break;
          case "opponent_left": handlers.opponentLeft?.(msg); break;
          // 관리자가 서버를 일시정지하면(3. 서버/match.py의 broadcast_pause) 지금 대기열/
          // 방에 있는 모든 연결이 받는다 — main.js가 매치를 정리하고 점검 화면을 띄운다.
          case "server_paused": handlers.serverPaused?.(msg); break;
          // 방(파티)으로 같이 찾을 때(3. 서버/match.py) — 팀원이 몇 명 들어왔는지 / 다 모여
          // 대기열에 들어갔는지 / 누가 거절하거나 나가서 취소됐는지.
          case "custom_room": handlers.customRoom?.(msg); break; // 맵 메이커의 대전 방 — 방 코드와 모인 인원
          case "party_waiting": handlers.partyWaiting?.(msg); break;
          case "party_queued": handlers.partyQueued?.(msg); break;
          case "party_cancel": handlers.partyCancel?.(msg); break;
          case "error": handlers.error?.(msg.message ?? t("matchmakingUnavailable")); break;
          case "pong": handlePong(msg); break;
          default: break;
        }
      });
    });
  }

  // 2초마다 ping 하나를 보내고, 그 전 ping의 pong이 아직 안 왔어도 그냥 새로 보낸다 —
  // 패킷 하나가 늦거나 사라졌다고 핑 표시가 영영 멈추면 안 된다(다음 pong이 오면 그때
  // 보낸 시각으로 다시 계산되므로 저절로 복구된다).
  function startPinging() {
    stopPinging();
    const tick = () => send({ type: "ping", t: performance.now() });
    tick();
    pingTimer = setInterval(tick, PING_INTERVAL_MS);
  }

  function stopPinging() {
    if (pingTimer) clearInterval(pingTimer);
    pingTimer = null;
    lastPing = null;
  }

  function handlePong(msg) {
    if (typeof msg.t !== "number") return;
    lastPing = Math.round(performance.now() - msg.t);
  }

  function send(obj) {
    if (ws && ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(obj));
  }

  // teamSize(1/2/3, 사용자 요청 — "2대2 및 3대3도 추가해줘")가 몇 명을 모을지 서버에
  // 알린다 — 생략하면 서버가 1(1v1)로 본다(3. 서버/match.py).
  // party: 친구와 방으로 같이 찾을 때 { partyId, searchId } — 서버가 팀원이 다 들어올 때까지
  // 모았다가 한 묶음(같은 팀)으로 대기열에 넣는다(0. 설계/11. 친구.md "초대와 방").
  // mode: "ranked"(랭크전) | "normal"(일반 매치 — 랭크 포인트가 움직이지 않는다). 서버가 종류마다
  // 대기열을 따로 둔다(3. 서버/match.py).
  function joinQueue(teamSize, party = null, mode = "ranked") {
    send({ type: "queue_join", teamSize, mode, ...(party ? { partyId: party.partyId, searchId: party.searchId } : {}) });
  }
  function leaveQueue() { send({ type: "queue_leave" }); }
  function createCustomRoom(mapCode, teamSize) { send({ type: "custom_create", mapCode, teamSize }); }
  function joinCustomRoom(code) { send({ type: "custom_join", code }); }
  // target은 이 데미지를 받아야 할 상대의 username이다 — 2v2/3v3부터는 적이 한 명이 아니라
  // 서버가 "누구한테 보낼지" 알아야 한다(1v1도 같은 모양으로 보내지만 서버는 그 한 명에게
  // 그대로 전달한다).
  // root — 스토퍼(밧줄)처럼 맞은 사람을 묶는 무기면 묶는 시간(초). 서버가 무기 표의 값(1.75초)보다 길게는 넘기지 않는다.
  function sendHit({ amount, isHead, target, root }) { send({ type: "hit", amount, isHead, target, ...(root > 0 ? { root } : {}) }); }
  // 매치가 끝날 때 보내는 안티치트 통계(0. 설계/10. 안티치트.md) — 서버가 "사람이 낼 수
  // 없는 숫자"를 찾는 데만 쓰고 상대에게 중계하지 않는다.
  function sendMatchStats(stats) { send({ type: "match_stats", stats }); }
  // 죽은 사람이 "누가 날 죽였는지"(killer)를 함께 보고한다 — 2v2/3v3에서 처치를 막타를
  // 넣은 사람에게만 정확히 붙이려면 이 정보가 필요하다(경험치가 처치 수에 걸려 있다,
  // 0. 설계/3. 레벨 시스템.md). 피격 통보(opponent_hit)에 서버가 실어 주는 from이 그
  // 값이고, 서버는 death의 추가 필드를 그대로 복사해 전원에게 뿌린다(3. 서버/match.py).
  // hitSt는 막타 피격 통보(opponent_hit)에 서버가 찍어 준 시각(st)이다 — 서버가 이걸로 사망 시각(at)을 정한다.
  function sendDeath(payload = {}) { send({ type: "death", ...payload }); }
  // 라운드가 끝날 때 내 판 전체 기록 { k, a, d, dmg } — 상세 정보(V) 표를 채운다. 데미지는 쏜 사람만 정확히
  // 알아서(hit는 맞은 사람에게만 간다) 각자 자기 기록을 보낸다.
  function sendRoundStats(stats) { send({ type: "round_stats", ...stats }); }
  // 라운드 제한시간이 끝난 순간의 내 체력 { round, hp } — 모두가 같은 숫자로 시간 초과 승패를 정한다(src/round.js의 timeUp).
  function sendTimeUp({ round, hp }) { send({ type: "time_up", round, hp }); }
  // 던진 폭탄 { pos, vel, skin } — 다른 사람 화면에 보여 주는 용도다. 피해는 던진 사람이 계산해 hit로 보낸다.
  function sendGrenade(grenade) { send({ type: "grenade", ...grenade }); }
  function sendRocket(rocket) { send({ type: "rocket", ...rocket }); }
  function sendBomb(bomb) { send({ type: "bomb", ...bomb }); }
  function sendC4(bomb) { send({ type: "c4", ...bomb }); }
  // 내가 깐 지뢰가 밟혀 터졌다 — 다른 화면에서도 같은 지뢰(id)를 터뜨린다. 피해는 따로 hit로 보낸다.
  function sendC4Boom(boom) { send({ type: "c4_boom", ...boom }); }
  // 바늘 — 깐 자리(pos · 면의 바깥 방향 dir · 번호 id)를 알리고, 내 바늘이 누군가(적 · 아군 모두)를 찔렀으면 그 한 명(target)에게
  // 피해를 보낸다. 피해량은 서버가 무기 표(밸런스 패치 포함)로 정하고, 한 바늘이 한 사람을 한 번 솟을 때 한 번만 찌르게 자른다(3. 서버/match.py).
  function sendNeedle(needle) { send({ type: "needle", ...needle }); }
  function sendNeedleHit({ target, id }) { send({ type: "needle_hit", target, id }); }
  // 스코어·라운드 단계(초당 4번) — 서버가 관전자에게만 5초 늦게 보낸다(다른 선수에게는 안 간다).
  // { sc: [내 팀, 상대], ph, cd, mt } — 0. 설계/12. 전적과 관전.md.
  function sendStatus(status) { send({ type: "status", ...status }); }
  // 끝난 매치의 내 쪽 결과 — 서버가 전적에 남긴다(3. 서버/matches.py).
  function sendMatchResult(result) { send({ type: "match_result", result }); }
  function leaveMatch() { send({ type: "leave" }); }
  // 밴 하나 — 서버가 규칙을 검사하고 우리 팀에 ban_update로 알린다.
  function sendBan(slot, weapon) { send({ type: "ban", slot, weapon }); }
  // 3판2선 — 한 판이 끝났을 때 내가 본 승자(팀 A/B, 무승부면 null). 서버가 모두의 보고를 모아 정한다.
  function sendGameEnd(game, winner) { send({ type: "game_end", game, winner }); }

  // 위치/회전/체력은 매 프레임이 아니라 초당 STATE_HZ회로 쓰로틀한다 — 매 프레임 보내면
  // 로컬 테스트에서도 불필요하게 소켓을 두들긴다.
  function sendState(state) {
    if (!stateGateOpen) return;
    send({ type: "state", ...state });
    stateGateOpen = false;
    setTimeout(() => { stateGateOpen = true; }, 1000 / STATE_HZ);
  }

  function disconnect() {
    stopPinging();
    if (ws) {
      try { ws.close(); } catch { /* 이미 닫혔으면 무시 */ }
      ws = null;
    }
  }

  // 지금 연결의 핑(ms) — 아직 pong을 한 번도 못 받았거나 연결이 없으면 null. main.js의
  // animate()가 주기적으로 읽어다 HUD(src/ui.js의 updateNetStats)에 그대로 보여준다.
  function getPing() {
    return lastPing;
  }

  return {
    connect,
    disconnect,
    joinQueue,
    leaveQueue,
    createCustomRoom,
    joinCustomRoom,
    sendState,
    sendHit,
    sendMatchStats,
    sendDeath,
    sendRoundStats,
    sendTimeUp,
    sendGrenade,
    sendRocket,
    sendBomb,
    sendC4,
    sendC4Boom,
    sendNeedle,
    sendNeedleHit,
    sendStatus,
    sendMatchResult,
    leaveMatch,
    sendBan,
    sendGameEnd,
    getPing,
    onMatched: (cb) => { handlers.matched = cb; },
    onOpponentState: (cb) => { handlers.opponentState = cb; },
    onOpponentGrenade: (cb) => { handlers.opponentGrenade = cb; },
    onOpponentRocket: (cb) => { handlers.opponentRocket = cb; },
    onOpponentBomb: (cb) => { handlers.opponentBomb = cb; },
    onOpponentC4: (cb) => { handlers.opponentC4 = cb; },
    onOpponentC4Boom: (cb) => { handlers.opponentC4Boom = cb; },
    onOpponentNeedle: (cb) => { handlers.opponentNeedle = cb; },
    onOpponentHit: (cb) => { handlers.opponentHit = cb; },
    onOpponentDeath: (cb) => { handlers.opponentDeath = cb; },
    onDeathAt: (cb) => { handlers.deathAt = cb; },
    onOpponentTimeUp: (cb) => { handlers.opponentTimeUp = cb; },
    onBanStart: (cb) => { handlers.banStart = cb; },
    onBanUpdate: (cb) => { handlers.banUpdate = cb; },
    onBanDone: (cb) => { handlers.banDone = cb; },
    onSeries: (cb) => { handlers.series = cb; },
    onOpponentRoundStats: (cb) => { handlers.opponentRoundStats = cb; },
    onOpponentLeft: (cb) => { handlers.opponentLeft = cb; },
    onServerPaused: (cb) => { handlers.serverPaused = cb; },
    onError: (cb) => { handlers.error = cb; },
    onClosed: (cb) => { handlers.closed = cb; },
    onPartyWaiting: (cb) => { handlers.partyWaiting = cb; },
    onCustomRoom: (cb) => { handlers.customRoom = cb; },
    onPartyQueued: (cb) => { handlers.partyQueued = cb; },
    onPartyCancel: (cb) => { handlers.partyCancel = cb; },
  };
}
