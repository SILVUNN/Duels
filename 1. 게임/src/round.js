// 2. 게임 시스템.md / 6. 맵/0. 기본 맵.md 규칙:
// - 라운드 제한시간 1분, 사망 즉시 라운드 종료(생존측 +1점)
// - 시간초과 시 체력 높은 쪽 승리, 동률이면 무승부 라운드로 즉시 재시작
// - 먼저 3점 선취하면 매치 승리
//
// 상태: countdown(시작 대기·무기 선택) → active(교전) → transition(라운드 정산) → 다시
// countdown, 3점을 먼저 채우면 matchEnd. 라운드마다 카운트다운을 두는 이유는 스폰하자마자
// 총알이 날아오는 상황을 없애고, 어느 방향을 보고 시작할지 정할 틈을 주기 위해서다 —
// 이제 이 시간(10초) 동안 무기도 고를 수 있다(main.js의 cycleLoadoutSlot 참고).

import { MATCH } from "./config.js";

export class RoundManager {
  constructor({ player, bot, onRoundEnd, onMatchEnd, onRoundStart, onCountdownStart, respawnPlayer, respawnBot }) {
    this.player = player;
    this.bot = bot;
    this.onRoundEnd = onRoundEnd;
    this.onMatchEnd = onMatchEnd;
    this.onRoundStart = onRoundStart;
    this.onCountdownStart = onCountdownStart;
    this.respawnPlayer = respawnPlayer;
    this.respawnBot = respawnBot;

    this.playerScore = 0;
    this.botScore = 0;
    this.timeLeft = MATCH.roundTimeLimit;
    this.countdownLeft = MATCH.countdownTime;
    this.state = "countdown"; // countdown | active | transition | matchEnd
    this.transitionTimer = 0;
  }

  // 이 두 상태에서만 이동·사격이 허용된다 (main.js가 참조한다).
  get canAct() {
    return this.state === "active";
  }

  // 연습 모드(Bot) ↔ 1v1 대전(RemotePlayer) 전환 시 상대만 교체한다 — 둘 다 hp/alive를
  // 갖는 같은 최소 인터페이스라 이 매니저의 나머지 로직은 그대로 쓸 수 있다.
  setOpponent(next) {
    this.bot = next;
  }

  // 교전 중(active) Esc 이탈 등으로 매치를 강제 종료할 때 쓴다 — 라운드 채점(_endRound)을
  // 거치지 않고 상태만 matchEnd로 바꾼다. 경험치/랭크 처리는 main.js의 forfeitMatch가
  // onMatchEnd 콜백과 별개로 직접 한다(정상 승패보다 더 가혹한 페널티라 다른 경로가 필요하다).
  forceMatchEnd() {
    this.state = "matchEnd";
  }

  update(dt) {
    if (this.state === "countdown") {
      this.countdownLeft -= dt;
      if (this.countdownLeft <= 0) {
        this.countdownLeft = 0;
        this.state = "active";
        this.onRoundStart?.();
      }
      return;
    }

    if (this.state === "active") {
      this.timeLeft -= dt;

      if (!this.player.alive) return this._endRound("bot");
      if (!this.bot.alive) return this._endRound("player");
      if (this.timeLeft <= 0) {
        this.timeLeft = 0;
        if (this.player.hp > this.bot.hp) return this._endRound("player");
        if (this.bot.hp > this.player.hp) return this._endRound("bot");
        return this._endRound("draw");
      }
      return;
    }

    if (this.state === "transition") {
      this.transitionTimer -= dt;
      if (this.transitionTimer <= 0) this._startRound();
    }
  }

  _endRound(winner) {
    this.state = "transition";
    this.transitionTimer = winner === "draw" ? MATCH.drawTransitionTime : MATCH.roundTransitionTime;

    if (winner === "player") this.playerScore++;
    if (winner === "bot") this.botScore++;

    this.onRoundEnd(winner, this.playerScore, this.botScore);

    if (this.playerScore >= MATCH.roundsToWinMatch || this.botScore >= MATCH.roundsToWinMatch) {
      this.state = "matchEnd";
      this.onMatchEnd(
        this.playerScore > this.botScore ? "player" : "bot",
        this.playerScore,
        this.botScore,
      );
    }
  }

  _startRound() {
    this.timeLeft = MATCH.roundTimeLimit;
    this.countdownLeft = MATCH.countdownTime;
    this.state = "countdown";
    this.respawnPlayer();
    this.respawnBot();
    this.onCountdownStart?.();
  }

  resetMatch() {
    this.playerScore = 0;
    this.botScore = 0;
    this._startRound();
  }
}
