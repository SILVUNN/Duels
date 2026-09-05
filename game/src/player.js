// 1인칭 이동/시점/충돌/체력. 무기 발사(레이캐스트)는 main.js가 담당한다 —
// 씬/상대 오브젝트 접근이 필요해서 여기서 분리했다.

import * as THREE from "three";
import { PointerLockControls } from "three/addons/controls/PointerLockControls.js";
import { CHARACTER, WEAPONS } from "./config.js";
import { createWeapon } from "./weapons.js";

export class Player {
  constructor(camera, domElement, colliders) {
    this.camera = camera;
    this.colliders = colliders;
    this.controls = new PointerLockControls(camera, domElement);

    this.hp = CHARACTER.maxHP;
    this.alive = true;

    this.velocityY = 0;
    this.onGround = true;

    this.moveState = { forward: false, back: false, left: false, right: false };

    this.weapons = {
      1: createWeapon(WEAPONS.assaultRifle),
      2: createWeapon(WEAPONS.handgun),
      3: createWeapon(WEAPONS.fist),
    };
    this.activeSlot = 1;

    document.addEventListener("keydown", (e) => this._onKey(e, true));
    document.addEventListener("keyup", (e) => this._onKey(e, false));
  }

  get activeWeapon() {
    return this.weapons[this.activeSlot];
  }

  _onKey(e, isDown) {
    if (!this.controls.isLocked) return;
    switch (e.code) {
      case "KeyW": this.moveState.forward = isDown; break;
      case "KeyS": this.moveState.back = isDown; break;
      case "KeyA": this.moveState.left = isDown; break;
      case "KeyD": this.moveState.right = isDown; break;
      case "Space": if (isDown) this._tryJump(); break;
      case "Digit1": if (isDown) this.activeSlot = 1; break;
      case "Digit2": if (isDown) this.activeSlot = 2; break;
      case "Digit3": if (isDown) this.activeSlot = 3; break;
      case "KeyR": if (isDown) this.activeWeapon.startReload(); break;
    }
  }

  _tryJump() {
    if (this.onGround && this.alive) {
      this.velocityY = CHARACTER.jumpSpeed;
      this.onGround = false;
    }
  }

  spawnAt(position) {
    this.camera.position.copy(position);
    this.hp = CHARACTER.maxHP;
    this.alive = true;
    this.velocityY = 0;
    this.onGround = true;
    for (const w of Object.values(this.weapons)) w.resetAmmo();
  }

  takeDamage(amount) {
    if (!this.alive) return;
    this.hp = Math.max(0, this.hp - amount);
    if (this.hp <= 0) this.alive = false;
  }

  update(dt) {
    this.activeWeapon.update(dt);
    if (!this.alive) return;

    const speed = CHARACTER.moveSpeed * dt;
    const forward = new THREE.Vector3();
    this.camera.getWorldDirection(forward);
    forward.y = 0;
    forward.normalize();
    const right = new THREE.Vector3().crossVectors(forward, this.camera.up).normalize();

    const dir = new THREE.Vector3();
    if (this.moveState.forward) dir.add(forward);
    if (this.moveState.back) dir.sub(forward);
    if (this.moveState.right) dir.add(right);
    if (this.moveState.left) dir.sub(right);
    if (dir.lengthSq() > 0) dir.normalize().multiplyScalar(speed);

    this._moveWithCollision(dir);

    this.velocityY -= CHARACTER.gravity * dt;
    let newY = this.camera.position.y + this.velocityY * dt;
    if (newY <= CHARACTER.eyeHeight) {
      newY = CHARACTER.eyeHeight;
      this.velocityY = 0;
      this.onGround = true;
    }
    this.camera.position.y = newY;
  }

  _moveWithCollision(delta) {
    const pos = this.camera.position;
    const r = CHARACTER.radius;

    const tryAxis = (axis, value) => {
      if (value === 0) return;
      const candidate = pos.clone();
      candidate[axis] += value;
      const sphere = new THREE.Sphere(candidate, r);
      for (const box of this.colliders) {
        if (box.intersectsSphere(sphere)) return;
      }
      pos[axis] = candidate[axis];
    };

    tryAxis("x", delta.x);
    tryAxis("z", delta.z);
  }
}
