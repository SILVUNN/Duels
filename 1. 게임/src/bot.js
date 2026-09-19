// 연습용 상대 봇 — 실제 멀티플레이어(서버/매치메이킹)가 없는 프로토타입에서
// 라운드/체력/사격 루프를 혼자 테스트하기 위한 스탠드인이다.
// 명중률·이동 로직은 문서에 없는 난이도 조절값이며, 데미지는 돌격소총 스탯을 그대로 쓴다.

import * as THREE from "three";
import { CHARACTER, MAP, WEAPONS, BOT_DIFFICULTY } from "./config.js";
import { slideMove } from "./collision.js";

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
    this.group = new THREE.Group();

    // 몸통 반지름은 이동 충돌용 CHARACTER.radius보다 좁게 잡는다 — 그대로 쓰면 캡슐 위쪽
    // 둥근 부분이 머리 구를 완전히 감싸 버려서(둘 다 중심축이 같다) 머리가 시야에서 사라지고
    // 헤드샷을 조준할 부위 자체가 안 보이게 된다.
    const bodyRadius = CHARACTER.radius * 0.6;
    const bodyHeight = CHARACTER.eyeHeight - 2;
    const bodyGeo = new THREE.CapsuleGeometry(bodyRadius, bodyHeight, 4, 8);
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x2255aa });
    this.bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
    this.bodyMesh.position.y = bodyHeight / 2 + bodyRadius;
    this.bodyMesh.userData.hitType = "body";
    this.group.add(this.bodyMesh);

    const headGeo = new THREE.SphereGeometry(CHARACTER.radius * 0.7, 12, 12);
    const headMat = new THREE.MeshStandardMaterial({ color: 0xffcc99 });
    this.headMesh = new THREE.Mesh(headGeo, headMat);
    this.headMesh.position.y = CHARACTER.eyeHeight - 0.4;
    this.headMesh.userData.hitType = "head";
    this.group.add(this.headMesh);

    // 상대도 총을 들고 있어야 어느 쪽을 보고 있는지 읽힌다. 피격 판정에는 넣지 않는다.
    const gunMat = new THREE.MeshStandardMaterial({ color: 0x2a2e34 });
    const gun = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 3.2), gunMat);
    gun.position.set(CHARACTER.radius * 0.7, CHARACTER.eyeHeight - 1.6, -1.4);
    this.group.add(gun);

    scene.add(this.group);

    this.fireTimer = 0;
    this.setDifficulty("normal");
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
