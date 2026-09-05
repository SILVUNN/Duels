import * as THREE from "three";
import { CHARACTER, WEAPONS } from "./config.js";
import { buildMap, getSpawnPoint } from "./map.js";
import { Player } from "./player.js";
import { Bot } from "./bot.js";
import { RoundManager } from "./round.js";
import { updateHUD, showBanner, showMenu, hideMenu, onMenuClick, renderVersion } from "./ui.js";

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0a0d12);
scene.fog = new THREE.Fog(0x0a0d12, 120, 320);

const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
document.body.appendChild(renderer.domElement);

window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

const { colliders } = buildMap(scene);
const player = new Player(camera, renderer.domElement, colliders);
const bot = new Bot(scene);

renderVersion();

onMenuClick(() => player.controls.lock());
player.controls.addEventListener("lock", hideMenu);
player.controls.addEventListener("unlock", showMenu);

const roundManager = new RoundManager({
  player,
  bot,
  respawnPlayer: () => player.spawnAt(getSpawnPoint("red", CHARACTER.eyeHeight)),
  respawnBot: () => bot.spawnAt(getSpawnPoint("blue", 0)),
  onRoundEnd: (winner, playerScore, botScore) => {
    const text = winner === "player" ? "라운드 승리" : winner === "bot" ? "라운드 패배" : "무승부";
    showBanner(`${text}  (${playerScore} : ${botScore})`);
  },
  onMatchEnd: (winner) => {
    showBanner(winner === "player" ? "매치 승리!" : "매치 패배", 4000);
  },
});

roundManager.respawnPlayer();
roundManager.respawnBot();

let c4Cooldown = 0;
const activeC4 = [];

function placeC4() {
  if (c4Cooldown > 0 || !player.alive) return;
  c4Cooldown = WEAPONS.c4.cooldown;

  const geo = new THREE.SphereGeometry(0.8, 12, 12);
  const mat = new THREE.MeshStandardMaterial({ color: 0xff3333, emissive: 0x440000 });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.copy(camera.position);
  mesh.position.y = 0.8;
  scene.add(mesh);
  activeC4.push({ mesh, timer: WEAPONS.c4.fuseTime });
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

const raycaster = new THREE.Raycaster();

function fireAt(weapon, dmg) {
  if (!dmg || !bot.alive) return;
  raycaster.setFromCamera(new THREE.Vector2(0, 0), camera);
  const hits = raycaster.intersectObjects(bot.hittables, false);
  if (hits.length === 0) return;

  const hit = hits[0];
  if (weapon.def.melee && hit.distance > weapon.def.range) return;

  const isHead = hit.object.userData.hitType === "head";
  bot.takeDamage(isHead ? dmg.head : dmg.body);
}

function handlePrimaryFire() {
  if (!player.controls.isLocked || !player.alive || roundManager.state !== "active") return;
  const weapon = player.activeWeapon;
  fireAt(weapon, weapon.fire());
}

function handleSpecial() {
  if (!player.controls.isLocked || !player.alive || roundManager.state !== "active") return;
  const weapon = player.activeWeapon;
  const shots = weapon.useSpecial?.();
  if (!shots) return;
  for (const dmg of shots) fireAt(weapon, dmg);
}

document.addEventListener("mousedown", (e) => {
  if (e.button === 0) handlePrimaryFire();
});

document.addEventListener("keydown", (e) => {
  if (!player.controls.isLocked) return;
  if (e.code === "KeyQ") handleSpecial();
  if (e.code === "KeyG") placeC4();
  if (e.code === "Enter" && roundManager.state === "matchEnd") roundManager.resetMatch();
});

const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.1);

  if (player.controls.isLocked) {
    if (roundManager.state === "active") {
      player.update(dt);
      bot.update(dt, camera.position, (dmg) => player.takeDamage(dmg));
    } else {
      player.activeWeapon.update(dt);
    }
    updateC4(dt);
    roundManager.update(dt);
  }

  updateHUD({
    playerHP: player.hp,
    botHP: bot.hp,
    timeLeft: roundManager.timeLeft,
    playerScore: roundManager.playerScore,
    botScore: roundManager.botScore,
    weapon: player.activeWeapon,
  });

  renderer.render(scene, camera);
}

animate();
