import * as THREE from "three";
import { CAMERA, CHARACTER, WEAPONS } from "./config.js";
import { buildMap, getSpawnPoint } from "./map.js";
import { Player } from "./player.js";
import { Bot } from "./bot.js";
import { RoundManager } from "./round.js";
import { createViewmodel } from "./viewmodel.js";
import { createProfile } from "./profile.js";
import { signup, login, logout, fetchProfile } from "./api.js";
import {
  updateHUD, showBanner, showMenu, hideMenu, onMenuClick, renderVersion,
  showEndScreen, hideEndScreen, onRestartClick, setMapLabel, setDifficultyLabel,
  onLoadoutSelect, syncLoadoutUI, showHitMarker, syncProfileUI, onQuestClaim,
  showAuthGate, hideAuthGate, setAuthError, setAuthBusy, onAuthSubmit, setAuthUser, onLogoutClick,
} from "./ui.js";

// WebGL을 못 쓰는 환경(하드웨어 가속 꺼짐, 오래된 브라우저, 일부 가상 환경 등)에서는
// THREE.WebGLRenderer 생성이 그대로 예외를 던져 화면이 아무 반응 없이 멈춘 것처럼 보인다.
// 미리 검사해서 이유를 알려주는 편이 콘솔 에러만 남기고 죽는 것보다 낫다.
function webglAvailable() {
  try {
    const canvas = document.createElement("canvas");
    return !!(window.WebGLRenderingContext && (canvas.getContext("webgl2") || canvas.getContext("webgl")));
  } catch {
    return false;
  }
}

if (!webglAvailable()) {
  document.getElementById("blocker").innerHTML = `
    <div id="menu">
      <h1>DUELS</h1>
      <p class="sub">이 브라우저에서는 WebGL(3D 그래픽)을 쓸 수 없어 게임을 시작할 수 없습니다.</p>
      <p class="cta">브라우저의 하드웨어 가속 설정을 켜거나, 최신 Chrome/Edge/Firefox로 다시 열어 보세요.</p>
    </div>`;
  throw new Error("WebGL을 사용할 수 없어 게임을 시작할 수 없습니다.");
}

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0a0d12);
scene.fog = new THREE.Fog(0x0a0d12, 120, 320);

scene.add(new THREE.AmbientLight(0xffffff, 0.55));
const sun = new THREE.DirectionalLight(0xffffff, 0.8);
sun.position.set(60, 120, 40);
scene.add(sun);

const camera = new THREE.PerspectiveCamera(CAMERA.fov, window.innerWidth / window.innerHeight, 0.1, 1000);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
document.body.appendChild(renderer.domElement);

// 맵 전용 그룹 — 맵을 바꿀 때 이 그룹만 통째로 지우고 다시 짓는다.
let mapGroup = new THREE.Group();
scene.add(mapGroup);
let colliders = [];
let obstacles = [];
let spawns = null;

function rebuildMap(mapId) {
  scene.remove(mapGroup);
  mapGroup = new THREE.Group();
  const result = buildMap(mapGroup, mapId);
  scene.add(mapGroup);

  colliders = result.colliders;
  obstacles = result.obstacles;
  spawns = result.spawns;

  if (player) player.colliders = colliders;
  if (bot) {
    bot.colliders = colliders;
    bot.setBounds(result.bounds);
  }
}

const player = new Player(camera, renderer.domElement, colliders);
const bot = new Bot(scene, colliders);
rebuildMap("basic");

const viewmodel = createViewmodel(window.innerWidth / window.innerHeight);
viewmodel.setWeapon(player.activeWeapon.def);
player.onSlotChange = (weapon) => viewmodel.setWeapon(weapon.def);

let profile = null; // 로그인 성공 후에 채워진다 — 그 전까지는 시작 메뉴 자체가 가려져 있다.

window.addEventListener("resize", () => {
  const aspect = window.innerWidth / window.innerHeight;
  camera.aspect = aspect;
  camera.updateProjectionMatrix();
  viewmodel.resize(aspect);
  renderer.setSize(window.innerWidth, window.innerHeight);
});

renderVersion();

// ── 로그인 ────────────────────────────────────────────────────────────
// 로그인하기 전에는 시작 메뉴 대신 계정 화면만 뜬다(#blocker는 기본 hidden). 세션 토큰만
// localStorage에 남기고, 레벨/보석 등 실제 진행 상황은 로그인한 계정으로 서버
// (3. 서버/server.py)에 저장한다 — 0. 설계/7. 경제 시스템.md "저장" 참고.
const SESSION_KEY = "duels.session.token";
let sessionToken = null;

function storeToken(token) {
  try { localStorage.setItem(SESSION_KEY, token); } catch { /* 프라이빗 모드 등 — 세션 유지만 안 될 뿐 */ }
}
function loadStoredToken() {
  try { return localStorage.getItem(SESSION_KEY); } catch { return null; }
}
function clearStoredToken() {
  try { localStorage.removeItem(SESSION_KEY); } catch { /* 무시 */ }
}

function enterGame(token, username, serverProfile) {
  sessionToken = token;
  storeToken(token);
  profile = createProfile(token, serverProfile);
  setAuthUser(username);
  hideAuthGate();
  syncProfileUI(profile);
  showMenu();
}

// 새로고침 후에도 로그인 상태가 이어지도록, 저장해 둔 세션 토큰으로 먼저 재로그인을 시도한다.
async function tryResumeSession() {
  const token = loadStoredToken();
  if (!token) {
    showAuthGate();
    return;
  }
  try {
    const { profile: serverProfile, username } = await fetchProfile(token);
    enterGame(token, username, serverProfile);
  } catch {
    clearStoredToken(); // 세션이 만료됐거나 서버가 안 떠 있는 상태 — 다시 로그인하게 한다
    showAuthGate();
  }
}

onAuthSubmit({
  onLogin: async (username, password) => {
    if (!username || !password) {
      setAuthError("아이디와 비밀번호를 입력해 주세요.");
      return;
    }
    setAuthError(null);
    setAuthBusy(true);
    try {
      const { token, profile: serverProfile, username: name } = await login(username, password);
      enterGame(token, name, serverProfile);
    } catch (err) {
      setAuthError(err.message);
    } finally {
      setAuthBusy(false);
    }
  },
  onSignup: async (username, password) => {
    if (!username || !password) {
      setAuthError("아이디와 비밀번호를 입력해 주세요.");
      return;
    }
    setAuthError(null);
    setAuthBusy(true);
    try {
      const { token, profile: serverProfile, username: name } = await signup(username, password);
      enterGame(token, name, serverProfile);
    } catch (err) {
      setAuthError(err.message);
    } finally {
      setAuthBusy(false);
    }
  },
});

onLogoutClick(async () => {
  if (sessionToken) {
    try { await logout(sessionToken); } catch { /* 어차피 로컬 세션은 지운다 */ }
  }
  clearStoredToken();
  sessionToken = null;
  profile = null;
  setAuthUser(null);
  hideMenu();
  showAuthGate();
});

tryResumeSession();

onMenuClick(() => player.controls.lock());
player.controls.addEventListener("lock", hideMenu);
player.controls.addEventListener("unlock", () => {
  // 매치가 끝나서 푼 잠금이면 시작 메뉴 대신 결과창이 떠 있어야 한다.
  if (roundManager.state !== "matchEnd") {
    showMenu();
    syncLoadoutUI(player.loadoutIndex); // 게임 중 1/3 키로 바꿨을 수 있으니 버튼 표시를 맞춘다
    syncProfileUI(profile); // 게임 중 헤드샷/매치로 퀘스트 진행도가 바뀌었을 수 있다
  }
});

// 무기 선택 버튼이 곧 상점이다 — 잠긴 무기면 구매부터 시도하고, 성공했을 때만 장착한다.
onLoadoutSelect((slot, index) => {
  const weapon = player.loadout[slot][index];
  const id = weapon.def.id;
  if (!profile.isUnlocked(id)) {
    if (!profile.purchaseWeapon(id)) {
      showBanner("보석이 부족합니다", 1200);
      return false;
    }
    showBanner(`${weapon.def.name} 구매 완료`, 1200);
    syncProfileUI(profile);
  }
  player.selectLoadout(slot, index);
  return true;
});

onQuestClaim((questId) => {
  if (profile.claimQuest(questId)) {
    showBanner("퀘스트 보상 획득!", 1200);
    syncProfileUI(profile);
  }
});

let c4Cooldown = 0;
const activeC4 = [];
const activeGrenades = [];

function placeC4() {
  if (c4Cooldown > 0 || !canPlayerAct()) return;
  c4Cooldown = WEAPONS.c4.cooldown;

  const geo = new THREE.SphereGeometry(0.8, 12, 12);
  const mat = new THREE.MeshStandardMaterial({ color: 0xff3333, emissive: 0x440000 });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.copy(camera.position);
  mesh.position.y = 0.8;
  scene.add(mesh);
  activeC4.push({ mesh, timer: WEAPONS.c4.fuseTime });
}

// 라운드가 끝나면 남은 폭탄/수류탄도 같이 치운다 — 안 그러면 다음 라운드 대기 중에 터진다.
function clearThrowables() {
  for (const bomb of activeC4) scene.remove(bomb.mesh);
  activeC4.length = 0;
  c4Cooldown = 0;

  for (const g of activeGrenades) scene.remove(g.mesh);
  activeGrenades.length = 0;
}

function updateC4(dt) {
  if (c4Cooldown > 0) c4Cooldown -= dt;

  for (let i = activeC4.length - 1; i >= 0; i--) {
    const bomb = activeC4[i];
    bomb.timer -= dt;
    if (bomb.timer <= 0) {
      detonateC4(bomb);
      activeC4.splice(i, 1);
    }
  }
}

function detonateC4(bomb) {
  scene.remove(bomb.mesh);
  const radius = WEAPONS.c4.explosionRadius;

  if (bot.alive && bomb.mesh.position.distanceTo(bot.group.position) <= radius) {
    bot.takeDamage(WEAPONS.c4.explosionDamage);
    showHitMarker(WEAPONS.c4.explosionDamage, false);
  }
  if (player.alive && bomb.mesh.position.distanceTo(camera.position) <= radius) {
    player.takeDamage(WEAPONS.c4.explosionDamage);
  }
}

// 수류탄: 문서상 "맞추면 데미지"만 있고 폭발 반경 규정이 없어, 직격 판정만 한다 (C4처럼 범위
// 폭발이 아니다). 포물선으로 날아가다 상대에 닿거나, 바닥에 떨어지거나, 일정 시간이 지나면 사라진다.
function throwGrenade() {
  const dir = new THREE.Vector3();
  camera.getWorldDirection(dir);
  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.5, 10, 10),
    new THREE.MeshStandardMaterial({ color: 0x4a5a2a }),
  );
  mesh.position.copy(camera.position);
  scene.add(mesh);
  activeGrenades.push({ mesh, velocity: dir.multiplyScalar(WEAPONS.grenade.throwSpeed), life: 3 });
}

function updateGrenades(dt) {
  for (let i = activeGrenades.length - 1; i >= 0; i--) {
    const g = activeGrenades[i];
    g.velocity.y -= CHARACTER.gravity * 0.5 * dt;
    g.mesh.position.addScaledVector(g.velocity, dt);
    g.life -= dt;

    let remove = g.life <= 0 || g.mesh.position.y <= 0.5;
    if (bot.alive && g.mesh.position.distanceTo(bot.group.position) < 3) {
      bot.takeDamage(WEAPONS.grenade.damage);
      showHitMarker(WEAPONS.grenade.damage, false);
      remove = true;
    }

    if (remove) {
      scene.remove(g.mesh);
      activeGrenades.splice(i, 1);
    }
  }
}

const roundManager = new RoundManager({
  player,
  bot,
  respawnPlayer: () => {
    clearThrowables();
    player.spawnAt(getSpawnPoint(spawns, "red", CHARACTER.eyeHeight));
  },
  respawnBot: () => bot.spawnAt(getSpawnPoint(spawns, "blue", 0)),
  onRoundEnd: (winner, playerScore, botScore) => {
    const text = winner === "player" ? "라운드 승리" : winner === "bot" ? "라운드 패배" : "무승부";
    showBanner(`${text}  (${playerScore} : ${botScore})`);
  },
  onMatchEnd: (winner, playerScore, botScore) => {
    firing = false;
    const progress = profile.addMatchResult(winner === "player");
    showEndScreen(winner, playerScore, botScore, progress);
    player.controls.unlock();
  },
});

roundManager.respawnPlayer();
roundManager.respawnBot();

function restartMatch() {
  firing = false; // 결과창의 "다시 하기" 클릭이 그대로 사격 입력으로 이어지지 않게
  hideEndScreen();
  roundManager.resetMatch();
  player.controls.lock();
}

onRestartClick(restartMatch);

// 맵/봇 난이도는 메뉴가 떠 있을 때(포인터 잠금 전)만 M/N 키로 바꾼다 — 대전 도중 바뀌면
// 위치·시야 판정이 애매해지므로, 바꾸는 즉시 매치를 새로 시작한다.
const MAP_CYCLE = [
  { id: "basic", label: "기본 맵" },
  { id: "sniper", label: "저격 맵" },
];
const DIFFICULTY_CYCLE = [
  { id: "easy", label: "쉬움" },
  { id: "normal", label: "보통" },
  { id: "hard", label: "어려움" },
];
let mapIndex = 0;
let difficultyIndex = 1;

setMapLabel(MAP_CYCLE[mapIndex].label);
setDifficultyLabel(DIFFICULTY_CYCLE[difficultyIndex].label);

document.addEventListener("keydown", (e) => {
  if (player.controls.isLocked) return;
  if (e.code === "KeyM") {
    mapIndex = (mapIndex + 1) % MAP_CYCLE.length;
    const m = MAP_CYCLE[mapIndex];
    rebuildMap(m.id);
    setMapLabel(m.label);
    roundManager.resetMatch();
  }
  if (e.code === "KeyN") {
    difficultyIndex = (difficultyIndex + 1) % DIFFICULTY_CYCLE.length;
    const d = DIFFICULTY_CYCLE[difficultyIndex];
    bot.setDifficulty(d.id);
    setDifficultyLabel(d.label);
  }
});

const raycaster = new THREE.Raycaster();
const _center = new THREE.Vector2(0, 0);
const _forward = new THREE.Vector3();
const _toBot = new THREE.Vector3();

function canPlayerAct() {
  return player.controls.isLocked && player.alive && roundManager.state === "active";
}

// 조준 시야각을 목표치로 부드럽게 옮기고, 마우스 감도를 같은 비율로 낮춘다 — 화면상
// 같은 거리를 움직이려면 실제로는 더 적게 돌리면 되므로 시야각이 좁을수록 정밀해진다.
function updateAim(dt) {
  const zoomFov = player.activeWeapon.def.zoomFov;
  const targetFov = aiming && canPlayerAct() && zoomFov ? zoomFov : CAMERA.fov;
  if (Math.abs(camera.fov - targetFov) > 0.01) {
    camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 10);
    camera.updateProjectionMatrix();
  }
  player.controls.pointerSpeed = camera.fov / CAMERA.fov;
}

// 총알 판정: 조준선에서 레이를 쏘되 맵 오브젝트도 함께 검사한다.
// 예전에는 봇 메시만 검사해서 벽 너머로도 총알이 맞았다 — 엄폐물이 생긴 뒤로는 치명적이다.
function hitscan() {
  if (!bot.alive) return null;
  raycaster.setFromCamera(_center, camera);
  const hits = raycaster.intersectObjects([...bot.hittables, ...obstacles], false);
  if (hits.length === 0) return null;
  return hits[0].object.userData.hitType ?? null; // 벽에 먼저 막혔으면 null
}

// 근접 판정: 조준선에 정확히 맞출 필요 없이, 사거리 안 + 정면 각도 안이면 맞는다.
// 3.5 units + 픽셀 단위 조준을 요구하던 예전 방식은 사실상 맞출 수 없었다.
function meleeScan(def) {
  if (!bot.alive) return null;

  _toBot.subVectors(bot.group.position, camera.position);
  _toBot.y = 0;
  const distance = _toBot.length() - CHARACTER.radius; // 상대 몸통 표면까지
  if (distance > def.range) return null;

  camera.getWorldDirection(_forward);
  _forward.y = 0;
  _forward.normalize();
  _toBot.normalize();

  const angle = THREE.MathUtils.radToDeg(_forward.angleTo(_toBot));
  return angle <= def.meleeAngle ? "body" : null;
}

function applyDamage(hitType, dmg) {
  if (!hitType) return;
  const isHead = hitType === "head";
  const amount = isHead ? dmg.head : dmg.body;
  bot.takeDamage(amount);
  showHitMarker(amount, isHead);
  if (isHead) profile.addHeadshot();
}

// weapon.fire()/useSpecial()의 반환값을 실제 효과로 옮긴다 — 사격/근접 타격 배열,
// 자가 치유(heal), 투척(throw) 세 가지 모양을 여기서 한 곳에 모아 처리한다.
function resolveAction(weapon, result) {
  if (!result) return;

  if (result.heal) {
    player.heal(result.heal);
    return;
  }

  if (result.throw) {
    if (weapon.def.id === "grenade") throwGrenade();
    return;
  }

  viewmodel.onFire();
  for (const dmg of result) {
    applyDamage(weapon.def.melee ? meleeScan(weapon.def) : hitscan(), dmg);
  }
}

function handlePrimaryFire() {
  if (!canPlayerAct()) return;
  const weapon = player.activeWeapon;
  resolveAction(weapon, weapon.fire());
}

function handleSpecial() {
  if (!canPlayerAct()) return;
  const weapon = player.activeWeapon;
  resolveAction(weapon, weapon.useSpecial?.());
}

// 좌클릭을 누르고 있는 동안 계속 발사한다. 실제 발사 간격은 무기의 fireDelay가 정한다
// (돌격소총 0.5초 / 핸드건 0.4초 — 설계 문서 수치).
let firing = false;

// X 키를 누르고 있으면 조준(스코프) 상태 — 시야각이 무기별로 좁아져 상대가 더 크게 보인다
// (0. 설계/5. 아이템/총기류/0. 무기 개요.md "조준(스코프) 확정" 참고). 총이 아닌 무기
// (주먹·메디킷·수류탄)는 zoomFov가 없어 X를 눌러도 아무 효과가 없다.
let aiming = false;

document.addEventListener("mousedown", (e) => {
  if (e.button === 0) firing = true;
});
document.addEventListener("mouseup", (e) => {
  if (e.button === 0) firing = false;
});
document.addEventListener("keydown", (e) => {
  if (e.code === "KeyX") aiming = true;
});
document.addEventListener("keyup", (e) => {
  if (e.code === "KeyX") aiming = false;
});
window.addEventListener("blur", () => { firing = false; aiming = false; });

document.addEventListener("keydown", (e) => {
  // 결과창에서는 포인터 잠금이 풀려 있으므로 잠금 검사보다 먼저 처리한다.
  if (e.code === "Enter" && roundManager.state === "matchEnd") {
    restartMatch();
    return;
  }
  if (!player.controls.isLocked) return;
  if (e.code === "KeyQ") handleSpecial();
  if (e.code === "KeyG") placeC4();
});

const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.1);

  if (player.controls.isLocked) {
    if (roundManager.state === "active") {
      if (firing) handlePrimaryFire();
      player.update(dt);
      bot.update(dt, camera.position, (dmg) => player.takeDamage(dmg));
      updateC4(dt);
      updateGrenades(dt);
    } else {
      player.activeWeapon.update(dt);
    }
    roundManager.update(dt);
  }

  updateAim(dt);

  viewmodel.update(dt, {
    moving: player.moving,
    reloading: player.activeWeapon.reloading,
    ready: roundManager.state === "active",
  });

  updateHUD({
    playerHP: player.hp,
    timeLeft: roundManager.timeLeft,
    playerScore: roundManager.playerScore,
    botScore: roundManager.botScore,
    weapon: player.activeWeapon,
    state: roundManager.state,
    countdownLeft: roundManager.countdownLeft,
  });

  renderer.render(scene, camera);

  // 뷰모델은 월드를 다 그린 뒤 깊이만 지우고 덧그린다 — 벽에 파고들지 않게.
  renderer.autoClear = false;
  renderer.clearDepth();
  renderer.render(viewmodel.scene, viewmodel.camera);
  renderer.autoClear = true;
}

animate();
