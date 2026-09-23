// 연습용 상대 봇 — 실제 멀티플레이어(서버/매치메이킹)가 없는 프로토타입에서
// 라운드/체력/사격 루프를 혼자 테스트하기 위한 스탠드인이다.
// 명중률·이동 로직은 문서에 없는 난이도 조절값이며, 데미지는 돌격소총 스탯을 그대로 쓴다.

import * as THREE from "three";
import { CHARACTER, MAP, WEAPONS, BOT_DIFFICULTY } from "./config.js";
import { slideMove } from "./collision.js";
import { createHumanoidBody } from "./humanoid.js";

const _eye = new THREE.Vector3();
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
  }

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

  update(dt, playerHeadPosition, onShootPlayer) {
    if (!this.alive) return;
    this._humanoid.update(dt);

    const pos = this.group.position;
    const differentHalves = Math.sign(pos.z || 1) !== Math.sign(playerHeadPosition.z || 1);
    const inGapBand = Math.abs(pos.x) < this.bounds.wallGapHalfWidth - CHARACTER.radius;
    // 반대편에 있고 통로 밖이면, 일단 중앙 통로(x=0)로 붙는다.
    const targetX = differentHalves && !inGapBand ? 0 : playerHeadPosition.x;

    const toTarget = new THREE.Vector3(targetX - pos.x, 0, playerHeadPosition.z - pos.z);
    const dist = toTarget.length();

    this.group.lookAt(playerHeadPosition.x, pos.y, playerHeadPosition.z);

    const engageRange = 90;
    const losClear = this._hasLineOfSight(playerHeadPosition);

    // 사거리 밖이거나 시야가 막혔으면 접근한다.
    if (dist > 4 && (dist > engageRange * 0.6 || differentHalves || !losClear)) {
      toTarget.normalize();
      const step = CHARACTER.moveSpeed * CHARACTER.moveSpeedScale * this.settings.moveSpeedMult * dt;
      const move = Math.min(step, dist);
      slideMove(this.colliders, pos, 0, toTarget.x * move, toTarget.z * move, CHARACTER);
      pos.x = THREE.MathUtils.clamp(pos.x, -this.bounds.halfWidth + CHARACTER.radius, this.bounds.halfWidth - CHARACTER.radius);
      pos.z = THREE.MathUtils.clamp(pos.z, -this.bounds.halfLength + CHARACTER.radius, this.bounds.halfLength - CHARACTER.radius);
    }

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

    this.fireTimer -= dt;
    if (losClear && dist < engageRange && this.fireTimer <= 0) {
      this.fireTimer = this.settings.fireInterval;
      if (Math.random() < this.settings.hitChance) {
        const isHead = Math.random() < this.settings.headshotChance;
        const rifle = WEAPONS.assaultRifle;
        onShootPlayer(isHead ? rifle.headDamage : rifle.bodyDamage);
      }
    }
  }
}
