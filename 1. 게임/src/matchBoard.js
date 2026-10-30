// 상세 정보(V) 표의 데이터 — 사용자 요청 "v를 누르면 상세 정보를 볼수 있다. 거기엔 현재 그 판에 몇킬, 몇 도움,
// 몇 데스를 했는지와, 상대한테 입힌 총 데미지를 볼수 있다. 매 라운드 업데이트 된다"(0. 설계/2. 게임 시스템.md).
//
// 두 겹으로 든다:
//   live — 이 화면이 직접 세는 줄(나, 연습 봇)의 지금 값. 라운드 중에도 오른다.
//   rows — 표에 보이는 값. **라운드가 끝날 때만** 바뀐다(commit). 라운드 도중에 표가 움직이면 "방금 상대가
//          누구를 맞혔는지"가 새어 나가고, 사용자 요청도 "매 라운드 업데이트"다.
//
// 다른 사람의 줄은 그 사람이 라운드가 끝날 때 보낸 자기 기록으로 채운다(applyRemote) — 데미지는 쏜 사람만
// 정확히 알기 때문이다(hit는 맞은 사람에게만 간다). 표시 전용이라 점수·보상에는 쓰이지 않는다.

const emptyStats = () => ({ kills: 0, assists: 0, deaths: 0, damage: 0 });

export function createMatchBoard() {
  let rows = [];
  const live = new Map();
  let meId = null;
  let rounds = 0;

  function rowOf(id) {
    return rows.find((r) => r.id === id) ?? null;
  }

  return {
    // list: [{ id, name, side, me?, local? }] — local이면 이 화면이 직접 세는 줄이다(연습 봇).
    reset(list) {
      rows = list.map((r) => ({ ...r, ...emptyStats() }));
      live.clear();
      meId = rows.find((r) => r.me)?.id ?? null;
      for (const r of rows) if (r.me || r.local) live.set(r.id, emptyStats());
      rounds = 0;
    },
    add(id, field, amount = 1) {
      const s = live.get(id);
      if (s) s[field] += amount;
    },
    addMine(field, amount = 1) {
      this.add(meId, field, amount);
    },
    // 라운드 끝 — 직접 세던 줄을 표로 옮기고, 방 사람들에게 보낼 내 기록을 돌려준다.
    commit() {
      rounds += 1;
      for (const [id, s] of live) Object.assign(rowOf(id) ?? {}, s);
      const mine = live.get(meId) ?? emptyStats();
      return { k: mine.kills, a: mine.assists, d: mine.deaths, dmg: Math.round(mine.damage) };
    },
    applyRemote(id, { k, a, d, dmg }) {
      const r = rowOf(id);
      if (!r || r.me) return;
      r.kills = k;
      r.assists = a;
      r.deaths = d;
      r.damage = dmg;
    },
    // 팀별 줄 — 잘한 사람이 위로(킬 → 데미지 → 적은 데스).
    view() {
      const sorted = (side) => rows
        .filter((r) => r.side === side)
        .sort((x, y) => y.kills - x.kills || y.damage - x.damage || x.deaths - y.deaths);
      return { blue: sorted("blue"), red: sorted("red"), rounds };
    },
  };
}
