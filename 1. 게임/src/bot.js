// 상대 봇 AI — 규칙의 원본은 0. 설계/2. 게임 시스템.md "봇 AI"다.
//
// 예전에는 **똑바로 걸어와 멈춰 서서 주사위를 굴리는** 수준이었다: 시야가 트이면 제자리에
// 서서 hitChance 확률로 명중 판정만 하고, 탄창도 재장전도 엄폐도 없었으며 총소리조차 안 나서
// 플레이어는 맞기 전까지 봇이 쏘는지도 몰랐다. 사용자 요청("봇을 더 똑똑하게")으로 아래를
// 넣어 사람처럼 싸우게 바꿨다:
//
//   - 상태 네 가지 — 접근 / 교전(선호 거리 유지 + 좌우 이동) / 엄폐(재장전·저체력) / 수색
//   - 반응 시간과 조준 정착 — 시야가 트이자마자 완벽하게 쏘지 않는다
//   - 상황에 따른 명중률 — 상대가 빠를수록, 멀수록, 자기가 움직일수록 덜 맞힌다
//   - 탄창과 재장전 — 비우면 엄폐물 뒤로 빠져 재장전한다(플레이어가 반격할 틈)
//   - 쏠 때마다 총소리(빗나가도) — 어디서 쏘는지 듣고 반응할 수 있어야 공정하다
//
// 공정성: 벽 너머로는 쏘지 않고(시야 검사), 안 보이는 동안의 플레이어 위치를 알지 못하며
// (마지막으로 본 위치까지만 쫓는다), 쏠 때는 반드시 소리를 낸다. 난이도는 이 셋을 깨지 않는
// 선에서 반응 시간·명중률·움직임으로만 만든다. 데미지는 돌격소총 스탯을 그대로 쓴다.

import * as THREE from "three";
import { CHARACTER, MAP, WEAPONS, BOT_DIFFICULTY } from "./config.js";
import { slideMove } from "./collision.js";
import { createHumanoidBody } from "./humanoid.js";

// 이 거리 안에서만 쏜다(맵 전체가 들어오는 넉넉한 값 — 시야 검사가 실제 판단을 한다).
const ENGAGE_RANGE = 90;

const _eye = new THREE.Vector3();
const _boxCenter = new THREE.Vector3();
const _away = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _hit = new THREE.Vector3();
const _ray = new THREE.Ray();

export class Bot {
  constructor(scene, colliders) {
    this.colliders = colliders;
    this.bounds = { halfWidth: MAP.halfWidth, halfLength: MAP.halfLength, wallGapHalfWidth: MAP.wallGapHalfWidth };
    this.hp = CHARACTER.maxHP;
    this.alive = true;

    // 사람형 3인칭 모델(팔다리 포함)은 bot.js/remotePlayer.js가 공유한다 — humanoid.js
    // 참고. 히트박스(hittables)는 그대로 몸통 캡슐 + 머리 구 2개뿐이다.
    const humanoid = createHumanoidBody({ bodyColor: 0x2255aa });
    this._humanoid = humanoid;
    this.group = humanoid.group;
    this.bodyMesh = humanoid.bodyMesh;
    this.headMesh = humanoid.headMesh;
    scene.add(this.group);

    this.fireTimer = 0;
    this.knockback = new THREE.Vector3(); // RPG 피격 시 밀려나는 수평 속도 — update(dt)에서 감쇠
    this.velocityY = 0; // RPG 폭발로 공중에 뜰 때 쓰는 수직 속도 — 중력으로 감쇠, 원래 바닥은 y=0

    // ── AI 상태(0. 설계/2. 게임 시스템.md "봇 AI") ──────────────────────────────
    this.visibleFor = 0; // 상대가 계속 보인 시간 — 반응 시간과 조준 정착에 쓴다
    this.lostSightFor = 0; // 시야를 놓친 뒤 지난 시간 — 수색을 언제 그만둘지에 쓴다
    this.lastSeenAt = null; // 마지막으로 본 위치(Vector3) — 벽 너머로 쫓지 않기 위한 기억
    this.ammo = 0; // 남은 탄 — 0이 되면 재장전
    this.reloadTimer = 0; // 재장전이 끝나기까지 남은 시간
    this.strafeDir = Math.random() < 0.5 ? -1 : 1; // 좌우 중 지금 도는 방향
    this.strafeTimer = 0; // 방향을 바꿀 때까지 남은 시간
    this.coverTimer = 0; // 엄폐를 유지할 남은 시간(0이면 엄폐 중 아님)
    this._prevTargetPos = new THREE.Vector3(); // 상대 속도 추정용 — 직전 프레임 위치
    this._hasPrevTarget = false;
    this.targetSpeed = 0; // 추정한 상대 이동 속도(m/s) — 빠를수록 덜 맞는다

    this.setDifficulty("normal");
  }

  // RPG에 맞았을 때 뒤로 밀려나는 효과(0. 설계/5. 아이템/총기류/1. 1번 슬롯 (메인무기).md
  // "RPG" — 정도는 문서 미기재라 설계 결정). x/z는 밀려날 방향(정규화 불필요, 세기 포함).
  applyKnockback(x, z) {
    this.knockback.x += x;
    this.knockback.z += z;
  }

  // RPG가 근처에서 터지면 공중으로 띄워졌다가 중력으로 다시 떨어진다(설계 결정, 문서 미기재).
  applyLaunch(strength) {
    this.velocityY = Math.max(this.velocityY, strength);
  }

  setDifficulty(key) {
    this.difficulty = BOT_DIFFICULTY[key] ? key : "normal";
    this.settings = BOT_DIFFICULTY[this.difficulty];
    this.ammo = this._magazine();
  }

  // 난이도 값이 없는(관리자 config.json이 옛 모양으로 덮어쓴) 경우에도 돌아가게 기본값을
  // 둔다 — 새로 더한 행동 조절값이 빠져 있으면 "예전처럼" 굴지 않고 보통 수준으로 움직인다.
  _magazine() { return this.settings.magazine ?? 12; }
  _reloadTime() { return this.settings.reload ?? 2; }
  _reaction() { return this.settings.reaction ?? 0.3; }
  _aimSettle() { return this.settings.aimSettle ?? 0.8; }
  _strafe() { return this.settings.strafe ?? 0.55; }
  _preferredRange() { return this.settings.preferredRange ?? 18; }
  _coverHp() { return this.settings.coverHp ?? 35; }

  // 맵을 바꾸면 이동 가능 범위도 그 맵 크기에 맞춰야 한다 (기본값은 기본 맵 크기).
  setBounds(bounds) {
    this.bounds = bounds;
  }

  get hittables() {
    return [this.bodyMesh, this.headMesh];
  }

  get eyePosition() {
    return _eye.set(
      this.group.position.x,
      this.group.position.y + CHARACTER.eyeHeight - 0.4,
      this.group.position.z,
    );
  }

  spawnAt(position) {
    this.group.position.set(position.x, 0, position.z);
    this.group.visible = true;
    this.hp = CHARACTER.maxHP;
    this.alive = true;
    this.fireTimer = 1;
    // 라운드가 새로 시작하면 지난 라운드의 기억·탄창·엄폐를 들고 가지 않는다.
    this.visibleFor = 0;
    this.lostSightFor = 0;
    this.lastSeenAt = null;
    this.ammo = this._magazine();
    this.reloadTimer = 0;
    this.coverTimer = 0;
    this._hasPrevTarget = false;
  }

  takeDamage(amount) {
    if (!this.alive) return;
    this.hp = Math.max(0, this.hp - amount);
    if (this.hp <= 0) {
      this.alive = false;
      this.group.visible = false; // 쓰러진 상대가 계속 서 있으면 라운드가 끝난 게 안 읽힌다
    }
  }

  // 봇 눈에서 대상까지 사이에 맵 오브젝트가 있으면 쏘지 않는다.
  // 엄폐물이 생긴 뒤로는 이 검사가 없으면 상자 너머로 그냥 쏴 버린다.
  _hasLineOfSight(target) {
    const from = this.eyePosition.clone();
    _dir.subVectors(target, from);
    const distance = _dir.length();
    if (distance < 0.001) return true;
    _ray.set(from, _dir.divideScalar(distance));

    for (const box of this.colliders) {
      if (_ray.intersectBox(box, _hit) && from.distanceTo(_hit) < distance) return false;
    }
    return true;
  }

  // 엄폐물 뒤로 피할 자리를 찾는다 — 지금 시야를 막아 주는 박스의 **상대 반대편** 모서리
  // 쪽으로 간다. 맵에 쓸 만한 엄폐물이 없으면 null(그냥 뒤로 물러난다).
  _findCoverSpot(targetPos) {
    const pos = this.group.position;
    let best = null;
    let bestDist = Infinity;
    for (const box of this.colliders) {
      _boxCenter.copy(box.min).add(box.max).multiplyScalar(0.5);
      const height = box.max.y - box.min.y;
      if (height < CHARACTER.eyeHeight * 0.6) continue; // 넘겨다보이는 낮은 턱은 엄폐가 안 된다
      const dist = _boxCenter.distanceTo(pos);
      if (dist > 40 || dist >= bestDist) continue;
      // 상대 → 박스 방향으로 한 발짝 더 간 자리가 "박스 뒤"다.
      _away.set(_boxCenter.x - targetPos.x, 0, _boxCenter.z - targetPos.z);
      if (_away.lengthSq() < 0.01) continue;
      _away.normalize();
      const depth = Math.max(box.max.x - box.min.x, box.max.z - box.min.z) * 0.5 + CHARACTER.radius + 0.6;
      best = (best ?? new THREE.Vector3()).set(
        _boxCenter.x + _away.x * depth, 0, _boxCenter.z + _away.z * depth,
      );
      bestDist = dist;
    }
    return best;
  }

  // 수평 이동 한 번 — 맵 밖으로 나가지 않게 경계까지 함께 눌러 담는다.
  _step(dirX, dirZ, speed, dt) {
    const len = Math.hypot(dirX, dirZ);
    if (len < 0.0001) return;
    const move = speed * dt;
    const pos = this.group.position;
    slideMove(this.colliders, pos, 0, (dirX / len) * move, (dirZ / len) * move, CHARACTER);
    pos.x = THREE.MathUtils.clamp(pos.x, -this.bounds.halfWidth + CHARACTER.radius, this.bounds.halfWidth - CHARACTER.radius);
    pos.z = THREE.MathUtils.clamp(pos.z, -this.bounds.halfLength + CHARACTER.radius, this.bounds.halfLength - CHARACTER.radius);
  }

  // 이번 발이 맞을 확률. 설정된 hitChance에서 출발해 상황으로 깎는다 — 0. 설계/2. 게임
  // 시스템.md "사람처럼 만드는 값".
  _hitChanceNow(dist, moving) {
    const settle = THREE.MathUtils.clamp(this.visibleFor / Math.max(0.05, this._aimSettle()), 0, 1);
    let chance = this.settings.hitChance * (0.4 + 0.6 * settle); // 조준 정착
    // 상대가 빠르게 움직이면 최대 35%까지 깎인다(멈춰 있으면 안 깎인다).
    const dodge = THREE.MathUtils.clamp(this.targetSpeed / (CHARACTER.moveSpeed * CHARACTER.moveSpeedScale), 0, 1);
    chance *= 1 - 0.35 * dodge;
    // 선호 거리의 두 배를 넘으면 거리만큼 더 깎인다.
    const far = this._preferredRange() * 2;
    if (dist > far) chance *= Math.max(0.3, 1 - (dist - far) / far);
    if (moving) chance *= 0.85; // 자기도 움직이며 쏘면 덜 맞는다
    return THREE.MathUtils.clamp(chance, 0, 0.95);
  }

  // onShootPlayer(damage): 명중했을 때만. onFire(distance): 맞든 빗나가든 방아쇠를 당길
  // 때마다 — 총소리를 내는 쪽(main.js)이 거리로 음량을 정한다.
  update(dt, playerHeadPosition, onShootPlayer, onFire) {
    if (!this.alive) return;
    this._humanoid.update(dt);

    const pos = this.group.position;

    // ── 상대 속도 추정 — 명중률 보정에 쓴다(빠르게 움직이는 표적은 덜 맞는다) ──
    if (this._hasPrevTarget && dt > 0) {
      const moved = Math.hypot(
        playerHeadPosition.x - this._prevTargetPos.x,
        playerHeadPosition.z - this._prevTargetPos.z,
      );
      // 프레임마다 튀지 않게 완만히 따라가게 한다.
      this.targetSpeed += (moved / dt - this.targetSpeed) * Math.min(1, dt * 8);
    }
    this._prevTargetPos.copy(playerHeadPosition);
    this._hasPrevTarget = true;

    const losClear = this._hasLineOfSight(playerHeadPosition);
    if (losClear) {
      this.visibleFor += dt;
      this.lostSightFor = 0;
      this.lastSeenAt = (this.lastSeenAt ?? new THREE.Vector3()).set(
        playerHeadPosition.x, 0, playerHeadPosition.z,
      );
    } else {
      // 시야를 놓치면 조준은 처음부터 다시 잡아야 한다 — 코너를 들락거리며 쏘는
      // "피크 봇"이 되지 않게 하는 장치이기도 하다.
      this.visibleFor = 0;
      this.lostSightFor += dt;
    }

    const dist = Math.hypot(playerHeadPosition.x - pos.x, playerHeadPosition.z - pos.z);
    const speed = CHARACTER.moveSpeed * CHARACTER.moveSpeedScale * this.settings.moveSpeedMult;

    // ── 재장전 / 엄폐 판단 ───────────────────────────────────────────────────
    if (this.reloadTimer > 0) {
      this.reloadTimer -= dt;
      if (this.reloadTimer <= 0) this.ammo = this._magazine();
    }
    if (this.coverTimer > 0) this.coverTimer -= dt;
    // 체력이 낮으면 잠깐 숨을 돌린다 — 라운드가 늘어지지 않게 한 번에 2초까지만.
    if (this.alive && this.hp <= this._coverHp() && this.coverTimer <= 0 && losClear && Math.random() < dt * 0.8) {
      this.coverTimer = 2;
    }
    const hiding = this.reloadTimer > 0 || this.coverTimer > 0;

    // ── 이동 ────────────────────────────────────────────────────────────────
    // 반대편 절반에 있고 통로 밖이면 먼저 중앙 통로(x=0)로 붙는다 — 벽을 뚫고 갈 수 없다.
    const differentHalves = Math.sign(pos.z || 1) !== Math.sign(playerHeadPosition.z || 1);
    const inGapBand = Math.abs(pos.x) < this.bounds.wallGapHalfWidth - CHARACTER.radius;
    let moving = false;

    if (hiding) {
      // 엄폐: 시야를 끊어 줄 자리로. 없으면 뒤로 물러난다.
      const spot = this._findCoverSpot(playerHeadPosition);
      if (spot) {
        const d = Math.hypot(spot.x - pos.x, spot.z - pos.z);
        if (d > 0.8) {
          this._step(spot.x - pos.x, spot.z - pos.z, speed, dt);
          moving = true;
        }
      } else if (dist < this._preferredRange()) {
        this._step(pos.x - playerHeadPosition.x, pos.z - playerHeadPosition.z, speed * 0.8, dt);
        moving = true;
      }
    } else if (differentHalves && !inGapBand) {
      this._step(-pos.x, playerHeadPosition.z - pos.z, speed, dt);
      moving = true;
    } else if (!losClear) {
      // 수색: 마지막으로 본 자리까지만 간다(안 보이는 동안의 위치는 모른다).
      const goal = this.lastSeenAt;
      if (goal && this.lostSightFor < 6) {
        const d = Math.hypot(goal.x - pos.x, goal.z - pos.z);
        if (d > 1.2) {
          this._step(goal.x - pos.x, goal.z - pos.z, speed, dt);
          moving = true;
        }
      } else {
        // 한참 못 찾았으면 그냥 상대 쪽으로 — 라운드가 멈춰 있지 않게.
        this._step(playerHeadPosition.x - pos.x, playerHeadPosition.z - pos.z, speed * 0.9, dt);
        moving = true;
      }
    } else {
      // 교전: 선호 거리를 유지하면서 좌우로 움직인다.
      const want = this._preferredRange();
      const toX = (playerHeadPosition.x - pos.x) / (dist || 1);
      const toZ = (playerHeadPosition.z - pos.z) / (dist || 1);
      let moveX = 0;
      let moveZ = 0;
      if (dist > want * 1.15) { moveX += toX; moveZ += toZ; }
      else if (dist < want * 0.6) { moveX -= toX; moveZ -= toZ; }
      // 좌우(수직 방향) 성분 — 일정 시간마다 방향을 바꿔 예측하기 어렵게 한다.
      this.strafeTimer -= dt;
      if (this.strafeTimer <= 0) {
        this.strafeDir = -this.strafeDir;
        this.strafeTimer = 0.7 + Math.random() * 1.1;
      }
      const s = this._strafe() * this.strafeDir;
      moveX += -toZ * s;
      moveZ += toX * s;
      if (Math.hypot(moveX, moveZ) > 0.01) {
        this._step(moveX, moveZ, speed, dt);
        moving = true;
      }
    }

    // 시선은 언제나 상대 쪽(엄폐 중에도 등을 보이지 않게) — 보이지 않으면 마지막 위치.
    const faceAt = losClear ? playerHeadPosition : (this.lastSeenAt ?? playerHeadPosition);
    this.group.lookAt(faceAt.x, pos.y, faceAt.z);

    // RPG 넉백 — AI 이동과 별개로 매 프레임 적용하고 짧게 감쇠시킨다("약간 밀려나는" 정도).
    if (this.knockback.lengthSq() > 0.01) {
      slideMove(this.colliders, pos, 0, this.knockback.x * dt, this.knockback.z * dt, CHARACTER);
      pos.x = THREE.MathUtils.clamp(pos.x, -this.bounds.halfWidth + CHARACTER.radius, this.bounds.halfWidth - CHARACTER.radius);
      pos.z = THREE.MathUtils.clamp(pos.z, -this.bounds.halfLength + CHARACTER.radius, this.bounds.halfLength - CHARACTER.radius);
    }
    this.knockback.multiplyScalar(Math.max(0, 1 - dt * 6));

    // RPG 폭발로 뜬 뒤 중력으로 떨어진다 — 평소엔 velocityY가 0이라 그냥 y=0에 머문다.
    if (this.velocityY !== 0 || pos.y > 0) {
      pos.y += this.velocityY * dt;
      this.velocityY -= CHARACTER.gravity * dt;
      if (pos.y <= 0) {
        pos.y = 0;
        this.velocityY = 0;
      }
    }

    // ── 사격 ────────────────────────────────────────────────────────────────
    this.fireTimer -= dt;
    const canShoot =
      losClear &&
      dist < ENGAGE_RANGE &&
      !hiding &&
      this.ammo > 0 &&
      this.visibleFor >= this._reaction() && // 반응 시간 — 보자마자 쏘지 않는다
      this.fireTimer <= 0;
    if (!canShoot) return;

    this.fireTimer = this.settings.fireInterval;
    this.ammo -= 1;
    if (this.ammo <= 0) this.reloadTimer = this._reloadTime();
    onFire?.(dist); // 맞든 빗나가든 총소리는 난다 — 플레이어가 듣고 반응할 수 있어야 한다
    if (Math.random() < this._hitChanceNow(dist, moving)) {
      const isHead = Math.random() < this.settings.headshotChance;
      const rifle = WEAPONS.assaultRifle;
      onShootPlayer(isHead ? rifle.headDamage : rifle.bodyDamage);
    }
  }
}
