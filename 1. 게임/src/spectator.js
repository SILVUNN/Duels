// 관전 — 다른 사람의 실시간 대전을 **5초 늦게** 본다(사용자 요청 — "상대가 관전할수 있다. (단,
// 다른 사람이 관전할때는 5초 정도의 딜레이가 있다. 이는 미리 알려주는것을 방지하기 위해 만들어진
// 시스템이다)"). 설계는 0. 설계/12. 전적과 관전.md.
//
// 지연은 **서버가 건다**(3. 서버/match.py의 _pump) — 이 파일은 받은 대로 그린다. 클라이언트가 늦춰
// 보여 주는 방식이면 코드를 고쳐 실시간으로 볼 수 있어 "미리 알려주기"를 못 막는다.
//
// 받는 것(전부 5초 늦게):
//   spectate_start  명단(A/B 팀), 인원, 지연 시간 — 접속 즉시 온다(이건 늦출 이유가 없다)
//   spec_state      선수 한 명의 위치·시선·체력·생존·든 무기·쏜 횟수(초당 15번)
//   spec_death      누가 누구에게 죽었나
//   spec_status     A/B 스코어·라운드 단계·카운트다운·매치 남은 시간(초당 4번)
//   spectate_end    매치가 끝났다(결과)
//
// 그리는 것: 맵은 그 매치에 서버가 고른 맵(spectate_start의 map), 선수는 실시간 대전의 상대와 같은 사람형 모델
// (RemotePlayer)에 팀 색(A 빨강 · B 파랑 — 스폰 구역 색과 같다)을 입힌다. 카메라는 세 가지다.
//   추적  — 고른 선수의 어깨 뒤에서 따라간다(기본)
//   1인칭 — 그 선수의 눈 위치·시선 그대로
//   전체  — 맵 위를 천천히 도는 중계 시점(마우스로 끌어 돌린다)
import * as THREE from "three";
import { CHARACTER } from "./config.js";
import { RemotePlayer } from "./remotePlayer.js";
import { getSpawnPoint } from "./map.js";
import { playEnemyShot, SKIN_SOUNDS } from "./weaponSound.js";
import { playDeathSound } from "./matchSound.js";

export const SPECTATE_VIEWS = ["follow", "pov", "overview"];
const TEAM_COLOR = { A: 0xc8384a, B: 0x3a72d8 };
const TEAM_SIDE = { A: "red", B: "blue" }; // 스폰 구역 — 실시간 대전의 A는 빨간 스폰, B는 파란 스폰

const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _wantPos = new THREE.Vector3();
const _wantLook = new THREE.Vector3();
const _to = new THREE.Vector3();
const _head = new THREE.Vector3();
const _ndc = new THREE.Vector3();

// ui: main.js가 넘기는 화면 함수 묶음 —
//   show(meta) / hide() / update(model) / tags(list) / feed(entry) / end(result) / lost()
export function createSpectator({ scene, camera, getSpawns, setMap, ui, dom = null }) {
  let ws = null;
  let active = false;
  let meta = null;
  let players = [];
  let followIndex = 0;
  let view = "follow";
  let status = { a: 0, b: 0, phase: null, cd: null, mt: null };
  let statusClock = 0; // 마지막 스코어 이후 흐른 시간 — 카운트다운·남은 시간을 그 사이에도 줄인다
  let ended = false;
  let orbit = { angle: 0.6, radius: 70, height: 46, drag: null };
  const camPos = new THREE.Vector3();
  const camLook = new THREE.Vector3();
  let camReady = false;

  function playerByName(name) {
    return players.find((p) => p.username === name);
  }

  function followed() {
    return players[followIndex] ?? players[0] ?? null;
  }

  // ── 연결 ───────────────────────────────────────────────────────────────
  // 성공하면 spectate_start를 받은 뒤 resolve, 거절되면(대전이 끝났다·관전 인원이 꽉 찼다·내가
  // 그 매치 선수다) reason과 함께 reject.
  function start(token, target) {
    stop();
    return new Promise((resolve, reject) => {
      const proto = location.protocol === "https:" ? "wss:" : "ws:";
      let socket;
      try {
        socket = new WebSocket(`${proto}//${location.host}/ws?token=${encodeURIComponent(token)}&spectate=${encodeURIComponent(target)}`);
      } catch {
        reject(new Error("unreachable"));
        return;
      }
      ws = socket;
      let started = false;
      socket.addEventListener("error", () => {
        if (!started) reject(new Error("unreachable"));
      }, { once: true });
      socket.addEventListener("close", () => {
        if (ws === socket) ws = null;
        if (started && active && !ended) ui.lost();
      });
      socket.addEventListener("message", (e) => {
        let msg;
        try {
          msg = JSON.parse(e.data);
        } catch {
          return;
        }
        if (msg.type === "spectate_error") {
          reject(new Error(msg.reason || "not_live"));
          socket.close();
          return;
        }
        if (msg.type === "spectate_start") {
          started = true;
          setMap(msg.map, msg.mapData); // 스폰 자리도 맵을 따른다 — begin보다 먼저 짓는다
          begin(msg, target);
          resolve(meta);
          return;
        }
        if (!active) return;
        if (msg.type === "spec_state") applyState(msg);
        else if (msg.type === "spec_death") applyDeath(msg);
        else if (msg.type === "spec_status") applyStatus(msg);
        else if (msg.type === "spectate_end") finish(msg);
      });
    });
  }

  function begin(msg, target) {
    meta = msg;
    active = true;
    ended = false;
    camReady = false;
    view = "follow";
    status = { a: 0, b: 0, phase: null, cd: null, mt: null };
    statusClock = 0;
    players = [];
    for (const team of ["A", "B"]) {
      (msg.teams?.[team] ?? []).forEach((m, slot) => {
        const remote = new RemotePlayer(scene, { bodyColor: TEAM_COLOR[team] });
        remote.username = m.username;
        const spawn = spawnFor(team, slot);
        if (spawn) remote.spawnAt(spawn);
        players.push({ username: m.username, rankPoints: m.rankPoints, team, slot, remote, rotX: 0, weapon: null, shots: null });
      });
    }
    followIndex = Math.max(0, players.findIndex((p) => p.username === target));
    // 전체 시점의 원 크기 — 두 스폰 사이 거리로 맵 크기를 어림한다.
    const spawns = getSpawns();
    // 가파르게 내려다본다 — 낮게 돌면 관중석 지붕이 경기장 절반을 가린다.
    if (spawns?.red?.[0] && spawns?.blue?.[0]) {
      const span = Math.hypot(spawns.red[0].x - spawns.blue[0].x, spawns.red[0].z - spawns.blue[0].z);
      orbit.radius = Math.max(24, span * 0.42);
      orbit.height = Math.max(40, span * 0.95);
    }
    ui.show(meta);
    addInput();
  }

  function spawnFor(team, slot) {
    const spawns = getSpawns();
    if (!spawns?.[TEAM_SIDE[team]]) return null;
    return getSpawnPoint(spawns, TEAM_SIDE[team], 0, slot);
  }

  function stop() {
    removeInput();
    if (ws) {
      try { ws.send(JSON.stringify({ type: "leave" })); } catch { /* 이미 닫혔다 */ }
      try { ws.close(); } catch { /* 이미 닫혔다 */ }
    }
    ws = null;
    for (const p of players) scene.remove(p.remote.group);
    players = [];
    if (active) ui.hide();
    active = false;
    meta = null;
  }

  // ── 받은 것 반영 ───────────────────────────────────────────────────────
  function applyState(msg) {
    const p = playerByName(msg.from);
    if (!p) return;
    p.remote.applyNetworkState(msg);
    if (typeof msg.rotX === "number") p.rotX = msg.rotX;
    if (typeof msg.w === "string") p.weapon = msg.w;
    // 쏜 횟수가 늘었으면 그만큼 발사음 — 늦게 몰려 와도 세 발까지만(소리가 뭉개지지 않게).
    if (typeof msg.f === "number") {
      if (p.shots != null && msg.f > p.shots && p.remote.alive) {
        const n = Math.min(3, msg.f - p.shots);
        const { distance, pan } = spatial(p.remote.group.position);
        const sound = SKIN_SOUNDS.has(p.remote.skinId) ? p.remote.skinId : p.weapon ?? "assaultRifle";
        for (let i = 0; i < n; i++) setTimeout(() => playEnemyShot(sound, distance, pan), i * 45);
      }
      p.shots = msg.f;
    }
  }

  function applyDeath(msg) {
    const victim = playerByName(msg.from);
    if (!victim) return;
    const where = victim.remote.group.position.clone();
    victim.remote.reportDeath();
    playDeathSound(spatial(where));
    const killer = playerByName(msg.killer);
    ui.feed({
      killer: killer?.username ?? null,
      killerTeam: killer?.team ?? null,
      victim: victim.username,
      victimTeam: victim.team,
      weapon: killer?.weapon ?? null,
    });
  }

  function applyStatus(msg) {
    const prevPhase = status.phase;
    status = { a: msg.a ?? 0, b: msg.b ?? 0, phase: msg.phase ?? null, cd: msg.cd ?? null, mt: msg.mt ?? null };
    statusClock = 0;
    // 다음 라운드 준비가 시작되면 전원이 제 스폰으로 돌아간다 — 카운트다운 동안엔 선수들이 위치를
    // 보내지 않으므로(움직일 수 없다) 여기서 직접 세워 둔다.
    if (status.phase === "countdown" && prevPhase && prevPhase !== "countdown") {
      for (const p of players) {
        const spawn = spawnFor(p.team, p.slot);
        if (spawn) p.remote.spawnAt(spawn);
        p.shots = null;
      }
    }
  }

  function finish(msg) {
    ended = true;
    ui.end({ ...msg, teams: meta?.teams });
  }

  function spatial(position) {
    _to.subVectors(position, camera.position);
    const distance = _to.length();
    if (distance < 0.001) return { distance: 0, pan: 0 };
    _to.divideScalar(distance);
    _right.set(1, 0, 0).applyQuaternion(camera.quaternion);
    return { distance, pan: THREE.MathUtils.clamp(_right.dot(_to), -1, 1) };
  }

  // ── 조작 ───────────────────────────────────────────────────────────────
  function select(index) {
    if (!players.length) return;
    followIndex = (index + players.length) % players.length;
    if (view === "overview") view = "follow";
    camReady = false;
  }

  function cycleView() {
    view = SPECTATE_VIEWS[(SPECTATE_VIEWS.indexOf(view) + 1) % SPECTATE_VIEWS.length];
    camReady = false;
  }

  function onKey(e) {
    if (!active) return;
    if (e.target instanceof HTMLInputElement) return;
    if (e.code === "ArrowRight" || e.code === "KeyE" || e.code === "Tab") {
      e.preventDefault();
      select(followIndex + 1);
    } else if (e.code === "ArrowLeft" || e.code === "KeyQ") {
      select(followIndex - 1);
    } else if (e.code === "KeyV" || e.code === "Space") {
      e.preventDefault();
      cycleView();
    } else if (/^Digit[1-6]$/.test(e.code)) {
      select(Number(e.code.slice(5)) - 1);
    }
  }

  function onPointerDown(e) {
    // 게임 화면(캔버스)을 끌 때만 — 버튼·카드 위를 누른 건 그쪽 일이다.
    if (!active || e.button !== 0 || (dom && e.target !== dom)) return;
    orbit.drag = { x: e.clientX, angle: orbit.angle };
  }
  function onPointerMove(e) {
    if (!orbit.drag) return;
    orbit.angle = orbit.drag.angle - (e.clientX - orbit.drag.x) * 0.006;
    if (view !== "overview") {
      view = "overview";
      camReady = false;
    }
  }
  function onPointerUp() {
    orbit.drag = null;
  }
  function onWheel(e) {
    if (!active || view !== "overview") return;
    orbit.radius = THREE.MathUtils.clamp(orbit.radius * (e.deltaY > 0 ? 1.08 : 0.92), 20, 140);
  }

  function addInput() {
    window.addEventListener("keydown", onKey, true);
    window.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("wheel", onWheel, { passive: true });
  }
  function removeInput() {
    window.removeEventListener("keydown", onKey, true);
    window.removeEventListener("pointerdown", onPointerDown);
    window.removeEventListener("pointermove", onPointerMove);
    window.removeEventListener("pointerup", onPointerUp);
    window.removeEventListener("wheel", onWheel);
  }

  // ── 매 프레임 ──────────────────────────────────────────────────────────
  function update(dt) {
    if (!active) return;
    for (const p of players) p.remote.update(dt);
    statusClock += dt;
    updateCamera(dt);
    // 1인칭으로 보는 선수의 몸은 숨긴다 — 카메라가 그 머리 안에 들어가 눈·코가 화면을 막는다.
    const viewing = followed();
    for (const p of players) p.remote.group.visible = p.remote.alive && !(view === "pov" && p === viewing);

    const target = followed();
    ui.update({
      a: status.a,
      b: status.b,
      phase: status.phase,
      cd: status.cd != null ? Math.max(0, status.cd - statusClock) : null,
      mt: status.mt != null ? Math.max(0, status.mt - statusClock) : null,
      view,
      followed: target?.username ?? null,
      players: players.map((p) => ({
        username: p.username, team: p.team, hp: Math.max(0, p.remote.hp), alive: p.remote.alive, weapon: p.weapon,
        rankPoints: p.rankPoints,
      })),
    });

    // 머리 위 이름표 — 화면 좌표로 옮겨 ui가 그린다. 1인칭으로 보고 있는 그 선수는 뺀다.
    const tags = [];
    for (const p of players) {
      if (!p.remote.alive || !p.remote.group.visible) continue;
      if (view === "pov" && p === target) continue;
      _head.copy(p.remote.group.position);
      _head.y += CHARACTER.eyeHeight + 0.55;
      _ndc.copy(_head).project(camera);
      if (_ndc.z > 1 || _ndc.z < -1) continue;
      tags.push({
        username: p.username, team: p.team, hp: Math.max(0, p.remote.hp),
        x: (_ndc.x * 0.5 + 0.5) * window.innerWidth,
        y: (-_ndc.y * 0.5 + 0.5) * window.innerHeight,
        dist: camera.position.distanceTo(_head),
        followed: p === target,
      });
    }
    ui.tags(tags);
  }

  function updateCamera(dt) {
    const target = followed();
    const ease = camReady ? 1 - Math.exp(-dt * 7) : 1;
    if (view === "overview" || !target) {
      if (!orbit.drag) orbit.angle += dt * 0.05;
      _wantPos.set(Math.cos(orbit.angle) * orbit.radius, orbit.height, Math.sin(orbit.angle) * orbit.radius);
      _wantLook.set(0, 0, 0);
    } else {
      const g = target.remote.group;
      const yaw = g.rotation.y;
      _forward.set(-Math.sin(yaw), 0, -Math.cos(yaw));
      _right.set(Math.cos(yaw), 0, -Math.sin(yaw));
      const eyeY = g.position.y + CHARACTER.eyeHeight - 0.25;
      if (view === "pov") {
        camera.position.set(g.position.x, eyeY, g.position.z);
        camera.rotation.set(target.rotX ?? 0, yaw, 0, "YXZ");
        camPos.copy(camera.position);
        camReady = true;
        return;
      }
      // 추적 — 오른쪽 어깨 뒤 위쪽에서 그 선수가 보는 쪽을 함께 본다. 너무 붙으면 머리가 화면을
      // 가린다. 죽어 있으면(관전 대상이 쓰러짐) 더 물러나 위에서 본다.
      const back = target.remote.alive ? 6.4 : 9;
      const up = target.remote.alive ? 2.1 : 5;
      _wantPos.set(g.position.x, eyeY + up, g.position.z).addScaledVector(_forward, -back).addScaledVector(_right, 1.3);
      _wantLook.set(g.position.x, eyeY + 0.4 + Math.sin(target.rotX ?? 0) * 5, g.position.z).addScaledVector(_forward, 12);
    }
    if (!camReady) {
      camPos.copy(_wantPos);
      camLook.copy(_wantLook);
      camReady = true;
    } else {
      camPos.lerp(_wantPos, ease);
      camLook.lerp(_wantLook, ease);
    }
    camera.position.copy(camPos);
    camera.lookAt(camLook);
  }

  return {
    start,
    stop,
    update,
    select,
    cycleView,
    next: () => select(followIndex + 1),
    prev: () => select(followIndex - 1),
    get active() { return active; },
    get ended() { return ended; },
  };
}
