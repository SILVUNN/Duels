// 2. 게임 시스템.md / 6. 맵/0. 기본 맵.md 규칙:
// - 라운드 제한시간 1분, 사망 즉시 라운드 종료(생존측 +1점)
// - 시간초과 시 체력 높은 쪽 승리, 동률이면 무승부 라운드로 즉시 재시작
// - 먼저 3점 선취하면 매치 승리

import { MATCH } from "./config.js";

export class RoundManager {
  constructor({ player, bot, onRoundEnd, onMatchEnd, respawnPlayer, respawnBot }) {
    this.player = player;
    this.bot = bot;
    this.onRoundEnd = onRoundEnd;
    this.onMatchEnd = onMatchEnd;
    this.respawnPlayer = respawnPlayer;
    this.respawnBot = respawnBot;

    this.playerScore = 0;
    this.botScore = 0;
    this.timeLeft = MATCH.roundTimeLimit;
    this.state = "active"; // active | transition | matchEnd
    this.transitionTimer = 0;
  }

  update(dt) {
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
    } else if (this.state === "transition") {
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
      this.onMatchEnd(this.playerScore > this.botScore ? "player" : "bot");
    }
  }

  _startRound() {
    this.timeLeft = MATCH.roundTimeLimit;
    this.state = "active";
    this.respawnPlayer();
    this.respawnBot();
  }

  resetMatch() {
    this.playerScore = 0;
    this.botScore = 0;
    this._startRound();
  }
}
