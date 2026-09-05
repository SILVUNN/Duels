// 연습용 상대 봇 — 실제 멀티플레이어(서버/매치메이킹)가 없는 프로토타입에서
// 라운드/체력/사격 루프를 혼자 테스트하기 위한 스탠드인이다.
// 명중률·이동 로직은 문서에 없는 난이도 조절값이며, 데미지는 돌격소총 스탯을 그대로 쓴다.

import * as THREE from "three";
import { CHARACTER, MAP, WEAPONS } from "./config.js";

export class Bot {
  constructor(scene) {
    this.hp = CHARACTER.maxHP;
    this.alive = true;
    this.group = new THREE.Group();

    const bodyHeight = CHARACTER.eyeHeight - 2;
    const bodyGeo = new THREE.CapsuleGeometry(CHARACTER.radius, bodyHeight, 4, 8);
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x2255aa });
    this.bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
    this.bodyMesh.position.y = bodyHeight / 2 + CHARACTER.radius;
    this.bodyMesh.userData.hitType = "body";
    this.group.add(this.bodyMesh);

    const headGeo = new THREE.SphereGeometry(CHARACTER.radius * 0.7, 12, 12);
    const headMat = new THREE.MeshStandardMaterial({ color: 0xffcc99 });
    this.headMesh = new THREE.Mesh(headGeo, headMat);
    this.headMesh.position.y = CHARACTER.eyeHeight - 0.4;
    this.headMesh.userData.hitType = "head";
    this.group.add(this.headMesh);

    scene.add(this.group);

    this.fireTimer = 0;
    this.fireInterval = 0.6;
  }

  get hittables() {
    return [this.bodyMesh, this.headMesh];
  }

  spawnAt(position) {
    this.group.position.set(position.x, 0, position.z);
    this.hp = CHARACTER.maxHP;
    this.alive = true;
    this.fireTimer = 1;
  }

  takeDamage(amount) {
    if (!this.alive) return;
    this.hp = Math.max(0, this.hp - amount);
    if (this.hp <= 0) this.alive = false;
  }

  update(dt, playerHeadPosition, onShootPlayer) {
    if (!this.alive) return;

    const pos = this.group.position;
    const differentHalves = Math.sign(pos.z || 1) !== Math.sign(playerHeadPosition.z || 1);
    const inGapBand = Math.abs(pos.x) < MAP.wallGapHalfWidth - CHARACTER.radius;
    const targetX = differentHalves && !inGapBand ? 0 : playerHeadPosition.x;

    const toTarget = new THREE.Vector3(targetX - pos.x, 0, playerHeadPosition.z - pos.z);
    const dist = toTarget.length();

    this.group.lookAt(playerHeadPosition.x, pos.y, playerHeadPosition.z);

    const engageRange = 90;
    if (dist > 1 && (dist > engageRange * 0.6 || differentHalves)) {
      toTarget.normalize();
      const moveSpeed = CHARACTER.moveSpeed * 0.55 * dt;
      pos.addScaledVector(toTarget, Math.min(moveSpeed, dist));
      pos.x = THREE.MathUtils.clamp(pos.x, -MAP.halfWidth + CHARACTER.radius, MAP.halfWidth - CHARACTER.radius);
      pos.z = THREE.MathUtils.clamp(pos.z, -MAP.halfLength + CHARACTER.radius, MAP.halfLength - CHARACTER.radius);
    }

    this.fireTimer -= dt;
    const losClear = !differentHalves || inGapBand;
    if (losClear && dist < engageRange && this.fireTimer <= 0) {
      this.fireTimer = this.fireInterval;
      if (Math.random() < 0.5) {
        const isHead = Math.random() < 0.15;
        const rifle = WEAPONS.assaultRifle;
        onShootPlayer(isHead ? rifle.headDamage : rifle.bodyDamage);
      }
    }
  }
}
