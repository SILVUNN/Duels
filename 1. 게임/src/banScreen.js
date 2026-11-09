// 밴 화면 — 랭크전에서 판마다 시작 전에 무기를 밴한다(사용자 확정 — 이제 모든 랭크, 봇 랭크전도)(0. 설계/4. 랭크 시스템.md "구역별 규칙",
// 사용자 확정 — "1명이면 3개 밴, 2명이면 1명당 1개 밴은 필수, 나머지 1개는 아무나 밴 가능, 3명이면 각각 1개씩 밴.
// 단, 슬롯마다 1개씩만 밴 가능").
//
// 양 팀이 동시에, 서로의 밴을 모른 채 고른다. 같은 팀의 밴은 서버가 바로바로 알려 주고(update), 상대 팀의 밴은
// 끝난 뒤에 공개된다(reveal). 규칙 검사·마감·못 고른 몫 채우기는 서버가 한다(3. 서버/match.py "밴픽") — 이 화면은
// 서버가 받아 줄 수 있는 것만 누를 수 있게 막아 줄 뿐이다.

import { t, translateWeaponName } from "./language.js";

const SLOTS = [1, 2, 3];

export function createBanScreen({ onBan }) {
  const root = document.getElementById("banScreen");
  const gameEl = document.getElementById("banGameLabel");
  const timerEl = document.getElementById("banTimer");
  const hintEl = document.getElementById("banHint");
  const columnsEl = document.getElementById("banColumns");
  const statusEl = document.getElementById("banStatus");
  const confirmEl = document.getElementById("banConfirm");

  let state = null; // { me, team: [이름...], slotWeapons, teamBans, selected: {slot, weapon}|null, pending, deadline, revealed }
  let timer = null;

  // 서버가 보내는 teamBans의 키는 문자열("1")이다(JSON) — 숫자 슬롯으로 읽는다.
  const banOf = (bans, slot) => bans?.[slot] ?? bans?.[String(slot)] ?? null;

  function counts() {
    const out = Object.fromEntries(state.team.map((name) => [name, 0]));
    for (const slot of SLOTS) {
      const ban = banOf(state.teamBans, slot);
      if (ban?.by && ban.by in out) out[ban.by] += 1;
    }
    return out;
  }

  // 지금 내가 하나 더 밴할 수 있나 — 남은 칸이 "아직 하나도 못 한 다른 팀원 수" 이상이어야 한다(서버와 같은 규칙).
  function canBanMore() {
    const taken = SLOTS.filter((slot) => banOf(state.teamBans, slot)).length;
    if (taken >= 3) return false;
    const c = counts();
    const waiting = state.team.filter((name) => name !== state.me && c[name] === 0).length;
    return 3 - (taken + 1) >= waiting;
  }

  function render() {
    const more = !state.revealed && canBanMore() && !state.pending;
    columnsEl.innerHTML = "";
    for (const slot of SLOTS) {
      const col = document.createElement("div");
      col.className = "banColumn";
      const mine = banOf(state.teamBans, slot);
      const theirs = state.revealed ? banOf(state.enemyBans, slot) : null;
      const head = document.createElement("div");
      head.className = "banColumnHead";
      head.textContent = t("banSlotLabel", slot);
      col.append(head);
      const summary = document.createElement("div");
      summary.className = "banColumnSummary";
      summary.textContent = mine
        ? t("banTeamPick", translateWeaponName(mine.weapon), mine.by ?? t("banAuto"))
        : t("banSlotOpen");
      col.append(summary);
      if (theirs) {
        const enemy = document.createElement("div");
        enemy.className = "banColumnSummary enemy";
        enemy.textContent = t("banEnemyPick", translateWeaponName(theirs.weapon));
        col.append(enemy);
      }
      for (const weapon of state.slotWeapons[slot]) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "banWeapon";
        btn.textContent = translateWeaponName(weapon);
        const bannedHere = mine?.weapon === weapon || theirs?.weapon === weapon;
        btn.classList.toggle("banned", bannedHere);
        btn.classList.toggle("selected", state.selected?.slot === slot && state.selected?.weapon === weapon);
        btn.disabled = !more || Boolean(mine);
        btn.addEventListener("click", (e) => {
          e.stopPropagation();
          state.selected = { slot, weapon };
          render();
        });
        col.append(btn);
      }
      columnsEl.append(col);
    }
    const c = counts();
    const teamTaken = SLOTS.filter((slot) => banOf(state.teamBans, slot)).length;
    statusEl.textContent = state.revealed
      ? t("banRevealed")
      : t("banStatusLine", teamTaken, c[state.me] ?? 0);
    const sel = state.selected;
    confirmEl.disabled = !more || !sel || Boolean(banOf(state.teamBans, sel.slot));
    confirmEl.hidden = state.revealed;
  }

  function tick() {
    const left = Math.max(0, Math.ceil((state.deadline - performance.now()) / 1000));
    timerEl.textContent = state.revealed ? "" : left > 0 ? String(left) : t("banClosing");
  }

  confirmEl.addEventListener("click", (e) => {
    e.stopPropagation();
    const sel = state?.selected;
    if (!sel || confirmEl.disabled) return;
    state.pending = true;
    state.selected = null;
    onBan(sel.slot, sel.weapon);
    render();
  });

  return {
    // game: 몇 번째 판, bestOf: 3이면 3판2선, team: 나를 포함한 우리 팀 이름들, mapName: 이번 매치의 맵(이미 정해져 있다)
    open({ game, bestOf, seconds, slotWeapons, me, team, mapName = "" }) {
      state = {
        me, team, slotWeapons, teamBans: {}, enemyBans: {}, selected: null, pending: false, revealed: false,
        deadline: performance.now() + seconds * 1000,
      };
      gameEl.textContent = [mapName ? t("banMapLabel", mapName) : "", bestOf > 1 ? t("banGameOf", game, bestOf) : ""].filter(Boolean).join(" · ");
      hintEl.textContent = team.length === 1 ? t("banHintSolo") : team.length === 2 ? t("banHintDuo") : t("banHintTrio");
      root.hidden = false;
      clearInterval(timer);
      timer = setInterval(tick, 200);
      tick();
      render();
    },
    // 우리 팀의 밴이 바뀌었다(서버 값) — 보낸 밴이 받아들여졌는지도 여기서 안다.
    update(teamBans) {
      if (!state) return;
      state.teamBans = teamBans ?? {};
      state.pending = false;
      render();
    },
    // 끝났다 — 양 팀의 밴을 공개한다. myBans/enemyBans는 서버의 ban_done에서 내 팀·상대 팀 몫.
    reveal(myBans, enemyBans) {
      if (!state) return;
      state.teamBans = myBans ?? {};
      state.enemyBans = enemyBans ?? {};
      state.revealed = true;
      state.pending = false;
      tick();
      render();
    },
    close() {
      clearInterval(timer);
      timer = null;
      state = null;
      root.hidden = true;
    },
    get isOpen() {
      return state !== null;
    },
  };
}
