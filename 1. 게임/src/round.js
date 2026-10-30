// 2. 게임 시스템.md / 6. 맵/0. 기본 맵.md 규칙:
// - 라운드 제한시간 1분, 사망 즉시 라운드 종료(생존측 +1점)
// - 시간초과 시 체력 높은 쪽 승리, 동률이면 무승부 라운드로 즉시 재시작
// - 먼저 3점 선취하면 매치 승리
// - **매치 전체 제한시간 10분** — 무승부 라운드가 반복되면 3점이 영원히 안 나올 수 있어서
//   둔 상한이다(사용자 확정 — "10분동안 승패가 안 갈라지면 자동으로 게임이 끝나게 되고").
//   이 시간이 지나면 라운드 점수가 앞선 쪽을 우세로 보고 그 자리에서 매치를 끝낸다.
//
// 상태: countdown(시작 대기·무기 선택) → active(교전) → transition(라운드 정산) → 다시
// countdown, 3점을 먼저 채우면 matchEnd. 라운드마다 카운트다운을 두는 이유는 스폰하자마자
// 총알이 날아오는 상황을 없애고, 어느 방향을 보고 시작할지 정할 틈을 주기 위해서다 —
// 이제 이 시간(10초) 동안 무기도 고를 수 있다(main.js의 cycleLoadoutSlot 참고).
//
// player/bot는 2v2/3v3(사용자 요청 — "2대2 및 3대3도 추가해줘")를 들어오면서 둘 다 "팀
// 배열"이 됐다 — 연습 모드·1v1 랭크전은 그냥 원소 1개짜리 배열([player]/[bot])을 넘긴다.
// 아래 판정은 전부 "팀 전멸"/"팀 체력 합"으로 하므로 배열 길이가 1이어도 결과는 예전과
// 정확히 같다. playerScore/botScore·승자 문자열("player"/"bot")은 이름을 그대로 뒀다 —
// 랭크 2v2/3v3도 "내 편"이 player 자리, "상대 편"이 bot 자리라는 뜻으로 읽으면 된다.

import { MATCH } from "./config.js";

export class RoundManager {
  constructor({ player, bot, onRoundEnd, onMatchEnd, onRoundStart, onCountdownStart, onCountdownTick, onMatchReset, respawnPlayer, respawnBot }) {
    this.player = player; // 배열 — [나] 또는 [나, 팀원...]
    this.bot = bot; // 배열 — [봇] 또는 [상대1, 상대2, ...]
    this.onRoundEnd = onRoundEnd;
    this.onMatchEnd = onMatchEnd;
    this.onRoundStart = onRoundStart;
    this.onCountdownStart = onCountdownStart;
    this.onMatchReset = onMatchReset; // 새 판이 시작될 때 — 상세 정보(V) 표를 비운다
    // 카운트다운 숫자가 바뀔 때마다(10 → 9 → … → 1) 한 번씩 부른다 — 효과음용
    // (사용자 요청 — "게임 시작할때 10초 카운트다운에 효과음 넣어줘").
    this.onCountdownTick = onCountdownTick;
    this._lastCountdownSecond = null; // 직전 프레임에 보여 주던 초 — 바뀌는 순간만 잡는다
    this.respawnPlayer = respawnPlayer;
    this.respawnBot = respawnBot;

    this.playerScore = 0;
    this.botScore = 0;
    this.timeLeft = MATCH.roundTimeLimit;
    this.countdownLeft = MATCH.countdownTime;
    this.state = "countdown"; // countdown | active | transition | matchEnd
    this.transitionTimer = 0;
    // 매치 전체에 걸쳐 흐르는 시계 — 라운드 시계(timeLeft)와 달리 라운드가 바뀌어도
    // 이어진다. 카운트다운·정산 시간까지 포함해 "매치에 들어간 실제 시간"을 센다.
    this.matchTimeLeft = MATCH.matchTimeLimit;
  }

  // 이 두 상태에서만 이동·사격이 허용된다 (main.js가 참조한다).
  get canAct() {
    return this.state === "active";
  }

  // 연습 모드(Bot) ↔ 1v1/2v2/3v3 대전(RemotePlayer 팀) 전환 시 상대 팀만 교체한다 — 둘 다
  // hp/alive를 갖는 같은 최소 인터페이스라 이 매니저의 나머지 로직은 그대로 쓸 수 있다.
  setOpponent(next) {
    this.bot = next;
  }

  // 1v1에서는 안 바뀌지만(항상 [player] 그대로), 2v2/3v3 랭크전에 들어가거나 나올 때
  // "내 편" 배열에 팀원이 추가/제거된다.
  setMyTeam(next) {
    this.player = next;
  }

  // 교전 중(active) Esc 이탈 등으로 매치를 강제 종료할 때 쓴다 — 라운드 채점(_endRound)을
  // 거치지 않고 상태만 matchEnd로 바꾼다. 경험치/랭크 처리는 main.js의 forfeitMatch가
  // onMatchEnd 콜백과 별개로 직접 한다(정상 승패보다 더 가혹한 페널티라 다른 경로가 필요하다).
  forceMatchEnd() {
    this.state = "matchEnd";
  }

  update(dt) {
    if (this.state === "matchEnd") return;

    // 매치 제한시간은 어느 상태에서든 흐른다 — 다 쓰면 라운드 중이라도 그 자리에서
    // 매치가 끝난다(점수가 앞선 쪽이 우세, 같으면 무승부). 경험치는 이때 "우세/열세"
    // 기준으로 지급된다(0. 설계/3. 레벨 시스템.md).
    this.matchTimeLeft -= dt;
    if (this.matchTimeLeft <= 0) {
      this.matchTimeLeft = 0;
      this.state = "matchEnd";
      const winner = this.playerScore === this.botScore
        ? "draw"
        : this.playerScore > this.botScore ? "player" : "bot";
      this.onMatchEnd(winner, this.playerScore, this.botScore, { timedOut: true });
      return;
    }

    if (this.state === "countdown") {
      this.countdownLeft -= dt;
      // 화면에 뜨는 숫자(올림)가 바뀌는 바로 그 프레임에만 효과음을 울린다 — dt로 재면
      // 프레임마다 조금씩 어긋나 소리와 숫자가 따로 논다.
      const second = Math.ceil(this.countdownLeft);
      if (second > 0 && second !== this._lastCountdownSecond) {
        this._lastCountdownSecond = second;
        this.onCountdownTick?.(second);
      }
      if (this.countdownLeft <= 0) {
        this.countdownLeft = 0;
        this._lastCountdownSecond = null;
        this.state = "active";
        this.onRoundStart?.();
      }
      return;
    }

    if (this.state === "active") {
      this.timeLeft -= dt;

      // 라운드 종료는 "팀 전멸"로 판정한다 — 1v1은 배열 길이가 1이라 "그 한 명이 죽으면"과
      // 똑같이 동작한다.
      const playerTeamAlive = this.player.some((p) => p.alive);
      const botTeamAlive = this.bot.some((p) => p.alive);
      if (!playerTeamAlive) return this._endRound("bot");
      if (!botTeamAlive) return this._endRound("player");
      if (this.timeLeft <= 0) {
        this.timeLeft = 0;
        // 시간초과 판정도 "팀 체력 합"으로 한다 — 1v1에선 그 한 명의 체력 그대로다.
        const playerHp = this.player.reduce((sum, p) => sum + Math.max(0, p.hp), 0);
        const botHp = this.bot.reduce((sum, p) => sum + Math.max(0, p.hp), 0);
        if (playerHp > botHp) return this._endRound("player");
        if (botHp > playerHp) return this._endRound("bot");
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
        { timedOut: false },
      );
    }
  }

  _startRound() {
    this.timeLeft = MATCH.roundTimeLimit;
    this.countdownLeft = MATCH.countdownTime;
    this.state = "countdown";
    this._lastCountdownSecond = null;
    this.respawnPlayer();
    this.respawnBot();
    this.onCountdownStart?.();
  }

  resetMatch() {
    this.playerScore = 0;
    this.botScore = 0;
    this.matchTimeLeft = MATCH.matchTimeLimit;
    this.onMatchReset?.();
    this._startRound();
  }
}
