import * as THREE from "three";
import { CHARACTER, WEAPONS } from "./config.js";
import { buildMap, getSpawnPoint } from "./map.js";
import { Player } from "./player.js";
import { Bot } from "./bot.js";
import { RoundManager } from "./round.js";
import { createViewmodel } from "./viewmodel.js";
import {
  updateHUD, showBanner, showMenu, hideMenu, onMenuClick, renderVersion,
  showEndScreen, hideEndScreen, onRestartClick, setMapLabel, setDifficultyLabel,
  onLoadoutSelect, syncLoadoutUI,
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

const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);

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

window.addEventListener("resize", () => {
  const aspect = window.innerWidth / window.innerHeight;
  camera.aspect = aspect;
  camera.updateProjectionMatrix();
  viewmodel.resize(aspect);
  renderer.setSize(window.innerWidth, window.innerHeight);
});

renderVersion();

onMenuClick(() => player.controls.lock());
player.controls.addEventListener("lock", hideMenu);
player.controls.addEventListener("unlock", () => {
  // 매치가 끝나서 푼 잠금이면 시작 메뉴 대신 결과창이 떠 있어야 한다.
  if (roundManager.state !== "matchEnd") {
    showMenu();
    syncLoadoutUI(player.loadoutIndex); // 게임 중 1/3 키로 바꿨을 수 있으니 버튼 표시를 맞춘다
  }
});

onLoadoutSelect((slot, index) => player.selectLoadout(slot, index));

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
    showEndScreen(winner, playerScore, botScore);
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
  bot.takeDamage(hitType === "head" ? dmg.head : dmg.body);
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

document.addEventListener("mousedown", (e) => {
  if (e.button === 0) firing = true;
});
document.addEventListener("mouseup", (e) => {
  if (e.button === 0) firing = false;
});
window.addEventListener("blur", () => { firing = false; });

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
