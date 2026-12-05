// 2. 게임 시스템.md / 6. 맵/0. 기본 맵.md 규칙:
// - 라운드 제한시간 1분, 사망 즉시 라운드 종료(생존측 +1점)
// - 시간초과 시 체력 높은 쪽 승리, 동률이면 무승부 라운드로 즉시 재시작
// - 먼저 3점 선취하면 매치 승리
// - **매치 전체 제한시간 10분, 랭크전은 20분** — 무승부 라운드가 반복되면 3점이 영원히 안 나올 수 있어서
//   둔 상한이다(사용자 확정 — "10분동안 승패가 안 갈라지면 자동으로 게임이 끝나게 되고", "랭크전은 더 긴
//   20분"). 이 시간이 지나면 라운드 점수가 앞선 쪽을 우세로 보고 그 자리에서 매치를 끝낸다. 어느 쪽인지는
//   main.js가 matchTimeLimit()으로 알려 준다.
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

//
// 동시 사망(사용자 확정 — "둘다 동시에 죽으면 무승부로 뜨게, 단 오차범위는 0.001초"): 두 팀이 함께 전멸하면
// 각 팀이 전멸한 시각(그 팀에서 마지막으로 죽은 사람의 사망 시각)을 비교해, 차이가
// MATCH.simultaneousDeathWindow 이내면 무승부, 아니면 먼저 전멸한 팀이 진다. 사람과 하는 매치는 화면마다
// 판정을 따로 내리므로 반드시 **같은 시계**로 재야 한다 — 그래서 사망 시각은 서버가 정하고(deathTimeOf로
// 받는다), 한 팀이 전멸해도 MATCH.deathSettleTime만큼 상대의 사망 소식을 기다린 뒤 닫는다. 예전엔 자기
// 죽음은 즉시, 상대 죽음은 네트워크를 건너 늦게 알아서 맞교환하면 두 화면 모두 "내가 졌다"가 됐다(검수 06).
// 봇 매치는 모두 이 화면 안의 일이라 기다리지 않고, 사망 시각은 이 매니저가 처음 본 순간으로 잰다.
//
// 시간 초과 판정(사람과 하는 매치 — 0. 설계/2. 게임 시스템.md "시간 초과 판정"): 제한시간이 끝나면 바로 정하지 않고 timeUp에
// 들어가 **그 순간의 내 체력을 보고**한다(onTimeUp). 다른 사람들의 보고(timeUpHpOf)가 다 오면 모두 같은 숫자로 팀 체력 합을
// 비교한다. 예전엔 상대 체력을 마지막 위치 보고로 읽어, 끝나기 직전에 맞힌 피해가 한쪽 화면에만 들어가 승패가 갈렸다. 보고가
// MATCH.timeUpSettleTime 안에 끝내 안 오면 무승부로 닫는다(사망 소식과 같은 규칙). timeUp 동안에는 쏠 수 없고, 보고한 뒤 들어온
// 피해는 세지 않는다(main.js의 damageLocalPlayer).

import { MATCH } from "./config.js";

export class RoundManager {
  constructor({ player, bot, onRoundEnd, onMatchEnd, onRoundStart, onCountdownStart, onCountdownTick, onMatchReset, respawnPlayer, respawnBot, isNetworked = () => false, deathTimeOf = () => null, timeUpHpOf = () => null, onTimeUp = null, matchTimeLimit = () => MATCH.matchTimeLimit }) {
    this.matchTimeLimit = matchTimeLimit; // 이번 매치의 전체 제한시간(초) — 새 판을 시작할 때마다 묻는다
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
    // 사람과 하는 매치인가 — 그때는 사망 시각을 서버 시각(ms)으로 deathTimeOf(사람)에서 받는다. 아직 모르면 null.
    this.isNetworked = isNetworked;
    this.deathTimeOf = deathTimeOf;
    this.timeUpHpOf = timeUpHpOf; // 사람이 보고한 "제한시간이 끝난 순간의 체력" — 이번 라운드 것이 아직 없으면 null
    this.onTimeUp = onTimeUp; // 내 제한시간이 끝났다 — 내 체력을 보고한다
    this._timeUpTimer = 0; // timeUp에 들어간 뒤 흐른 시간
    this.roundNo = 0; // 이번 판의 몇 번째 라운드인가 — 보고가 어느 라운드 것인지 가린다(모두 같은 순서로 센다)
    this._clockMs = 0; // 이 매니저가 흘려 온 시간 — 봇 매치의 사망 시각을 재는 시계
    this._seenDeath = new Map(); // 봇 매치에서 사람·봇이 쓰러진 걸 처음 본 시각
    this._settleTimer = 0; // 한 팀이 전멸한 뒤 흐른 시간

    this.playerScore = 0;
    this.botScore = 0;
    this.timeLeft = MATCH.roundTimeLimit;
    this.countdownLeft = MATCH.countdownTime;
    this.state = "countdown"; // countdown | active | timeUp(사람과 하는 매치의 시간 초과 판정 대기) | transition | matchEnd
    this.transitionTimer = 0;
    // 매치 전체에 걸쳐 흐르는 시계 — 라운드 시계(timeLeft)와 달리 라운드가 바뀌어도
    // 이어진다. 카운트다운·정산 시간까지 포함해 "매치에 들어간 실제 시간"을 센다.
    this.matchTimeLeft = this.matchTimeLimit();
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
      this._clockMs += dt * 1000;
      if (!this.isNetworked()) {
        for (const p of [...this.player, ...this.bot]) {
          if (!p.alive && !this._seenDeath.has(p)) this._seenDeath.set(p, this._clockMs);
        }
      }

      // 라운드 종료는 "팀 전멸"로 판정한다 — 1v1은 배열 길이가 1이라 "그 한 명이 죽으면"과
      // 똑같이 동작한다. 전멸을 본 뒤에는 시간 초과 판정을 하지 않는다(사망 소식을 기다리는 중일 수 있다).
      const playerTeamAlive = this.player.some((p) => p.alive);
      const botTeamAlive = this.bot.some((p) => p.alive);
      if (!playerTeamAlive || !botTeamAlive) {
        this._settleTimer += dt;
        const winner = this._wipeWinner(playerTeamAlive, botTeamAlive);
        if (winner) this._endRound(winner);
        return;
      }
      if (this.timeLeft <= 0) {
        this.timeLeft = 0;
        if (this.isNetworked()) {
          this.state = "timeUp";
          this._timeUpTimer = 0;
          this.onTimeUp?.();
          return;
        }
        // 시간초과 판정도 "팀 체력 합"으로 한다 — 1v1에선 그 한 명의 체력 그대로다.
        const playerHp = this.player.reduce((sum, p) => sum + Math.max(0, p.hp), 0);
        const botHp = this.bot.reduce((sum, p) => sum + Math.max(0, p.hp), 0);
        if (playerHp > botHp) return this._endRound("player");
        if (botHp > playerHp) return this._endRound("bot");
        return this._endRound("draw");
      }
      return;
    }

    if (this.state === "timeUp") {
      this._timeUpTimer += dt;
      // 내 시계가 끝나기 전에 쓰러진 사람의 사망 소식이 늦게 왔으면 그 라운드는 시간 초과가 아니라 전멸로 끝난 것이다.
      const playerTeamAlive = this.player.some((p) => p.alive);
      const botTeamAlive = this.bot.some((p) => p.alive);
      if (!playerTeamAlive || !botTeamAlive) {
        this._settleTimer += dt;
        const winner = this._wipeWinner(playerTeamAlive, botTeamAlive);
        if (winner) this._endRound(winner);
        return;
      }
      const mine = this._teamTimeUpHp(this.player);
      const theirs = this._teamTimeUpHp(this.bot);
      if (mine != null && theirs != null) {
        this._endRound(mine > theirs ? "player" : theirs > mine ? "bot" : "draw");
        return;
      }
      if (this._timeUpTimer >= MATCH.timeUpSettleTime) this._endRound("draw");
      return;
    }

    if (this.state === "transition") {
      this.transitionTimer -= dt;
      if (this.transitionTimer <= 0) this._startRound();
    }
  }

  // 팀 전멸로 끝난 라운드의 승자 — 아직 정할 수 없으면(사망 소식을 기다리는 중) null.
  _wipeWinner(playerTeamAlive, botTeamAlive) {
    const settleTime = this.isNetworked() ? MATCH.deathSettleTime : 0;
    if (!playerTeamAlive && !botTeamAlive) {
      const mine = this._teamWipeTime(this.player);
      const theirs = this._teamWipeTime(this.bot);
      if (mine != null && theirs != null) {
        if (Math.abs(mine - theirs) <= MATCH.simultaneousDeathWindow * 1000) return "draw";
        return mine < theirs ? "bot" : "player";
      }
      // 한쪽 사망 시각이 끝내 안 오면 무승부로 닫는다 — 한쪽만 아는 정보로 승패를 가르면 두 화면이 어긋난다.
      return this._settleTimer >= settleTime * 2 ? "draw" : null;
    }
    if (this._settleTimer < settleTime) return null;
    return playerTeamAlive ? "player" : "bot";
  }

  // 그 팀이 전멸한 시각 = 마지막으로 쓰러진 사람의 사망 시각(ms). 한 명이라도 아직 모르면 null.
  _teamWipeTime(team) {
    let latest = -Infinity;
    for (const p of team) {
      const at = this.isNetworked() ? this.deathTimeOf(p) : this._seenDeath.get(p);
      if (typeof at !== "number") return null;
      latest = Math.max(latest, at);
    }
    return latest;
  }

  // 그 팀이 보고한 체력의 합 — 한 명이라도 이번 라운드 보고가 없으면 null(아직 기다린다).
  _teamTimeUpHp(team) {
    let sum = 0;
    for (const p of team) {
      const hp = this.timeUpHpOf(p);
      if (typeof hp !== "number") return null;
      sum += Math.max(0, hp);
    }
    return sum;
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
    this.roundNo += 1;
    this._timeUpTimer = 0;
    this.timeLeft = MATCH.roundTimeLimit;
    this.countdownLeft = MATCH.countdownTime;
    this.state = "countdown";
    this._lastCountdownSecond = null;
    this._seenDeath.clear();
    this._settleTimer = 0;
    this.respawnPlayer();
    this.respawnBot();
    this.onCountdownStart?.();
  }

  resetMatch() {
    this.roundNo = 0;
    this.playerScore = 0;
    this.botScore = 0;
    this.matchTimeLeft = this.matchTimeLimit();
    this.onMatchReset?.();
    this._startRound();
  }
}
