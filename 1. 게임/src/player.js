// 1인칭 이동/시점/충돌/체력. 무기 발사(레이캐스트)는 main.js가 담당한다 —
// 씬/상대 오브젝트 접근이 필요해서 여기서 분리했다.

import * as THREE from "three";
import { PointerLockControls } from "three/addons/controls/PointerLockControls.js";
import { CHARACTER, WEAPONS } from "./config.js";
import { createWeapon } from "./weapons.js";
import { slideMove, groundHeightAt } from "./collision.js";

export class Player {
  constructor(camera, domElement, colliders) {
    this.camera = camera;
    this.colliders = colliders;
    this.controls = new PointerLockControls(camera, domElement);

    this.hp = CHARACTER.maxHP;
    this.alive = true;

    this.velocityY = 0;
    this.onGround = true;
    this.moving = false; // 무기 흔들림(bob) 계산에 쓴다

    this.moveState = { forward: false, back: false, left: false, right: false };

    // 슬롯마다 여러 무기를 담을 수 있다 — 같은 슬롯 키를 다시 누르면 그 슬롯 안에서 돌아간다.
    this.loadout = {
      1: [createWeapon(WEAPONS.assaultRifle), createWeapon(WEAPONS.burstRifle), createWeapon(WEAPONS.sniper)],
      2: [createWeapon(WEAPONS.handgun), createWeapon(WEAPONS.spray)],
      3: [createWeapon(WEAPONS.fist), createWeapon(WEAPONS.medkit), createWeapon(WEAPONS.grenade)],
    };
    this.loadoutIndex = { 1: 0, 2: 0, 3: 0 };
    this.activeSlot = 1;
    this.onSlotChange = null;

    document.addEventListener("keydown", (e) => this._onKey(e, true));
    document.addEventListener("keyup", (e) => this._onKey(e, false));
  }

  get activeWeapon() {
    return this.loadout[this.activeSlot][this.loadoutIndex[this.activeSlot]];
  }

  get feetY() {
    return this.camera.position.y - CHARACTER.eyeHeight;
  }

  _onKey(e, isDown) {
    if (!this.controls.isLocked) return;
    switch (e.code) {
      case "KeyW": this.moveState.forward = isDown; break;
      case "KeyS": this.moveState.back = isDown; break;
      case "KeyA": this.moveState.left = isDown; break;
      case "KeyD": this.moveState.right = isDown; break;
      case "Space": if (isDown) this._tryJump(); break;
      case "Digit1": if (isDown) this._selectSlot(1); break;
      case "Digit2": if (isDown) this._selectSlot(2); break;
      case "Digit3": if (isDown) this._selectSlot(3); break;
      case "KeyR": if (isDown) this.activeWeapon.startReload(); break;
    }
  }

  // 게임 중에는 슬롯 "전환"만 된다 — 슬롯 안에 어떤 무기가 들었는지는 시작 메뉴에서
  // 고른 대로 고정이다. 안 그러면 무기를 고르는 의미가 없어진다.
  _selectSlot(slot) {
    if (this.activeSlot === slot) return;
    this.activeSlot = slot;
    this.onSlotChange?.(this.activeWeapon);
  }

  // 시작 메뉴의 무기 선택 창에서, 그 슬롯에 어떤 무기를 담을지 고를 때 쓴다.
  selectLoadout(slot, index) {
    const list = this.loadout[slot];
    if (!list || index < 0 || index >= list.length) return;
    this.loadoutIndex[slot] = index;
    if (slot === this.activeSlot) this.onSlotChange?.(this.activeWeapon);
  }

  _tryJump() {
    if (this.onGround && this.alive) {
      this.velocityY = CHARACTER.jumpSpeed;
      this.onGround = false;
    }
  }

  // 라운드 사이에 입력이 눌린 채로 남아 다음 라운드가 시작되자마자 움직이는 걸 막는다.
  clearInput() {
    this.moveState.forward = false;
    this.moveState.back = false;
    this.moveState.left = false;
    this.moveState.right = false;
    this.moving = false;
  }

  spawnAt(position) {
    this.camera.position.copy(position);
    this.hp = CHARACTER.maxHP;
    this.alive = true;
    this.velocityY = 0;
    this.onGround = true;
    this.clearInput();
    for (const list of Object.values(this.loadout)) {
      for (const w of list) w.resetAmmo();
    }
  }

  takeDamage(amount) {
    if (!this.alive) return;
    this.hp = Math.max(0, this.hp - amount);
    if (this.hp <= 0) this.alive = false;
  }

  heal(amount) {
    if (!this.alive) return;
    this.hp = Math.min(CHARACTER.maxHP, this.hp + amount);
  }

  update(dt) {
    this.activeWeapon.update(dt);
    if (!this.alive) return;

    const speed = CHARACTER.moveSpeed * CHARACTER.moveSpeedScale * dt;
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

    this.moving = dir.lengthSq() > 0 && this.onGround;
    if (dir.lengthSq() > 0) dir.normalize().multiplyScalar(speed);

    slideMove(this.colliders, this.camera.position, this.feetY, dir.x, dir.z, CHARACTER);

    this._updateVertical(dt);
  }

  _updateVertical(dt) {
    const pos = this.camera.position;
    const feet = this.feetY;

    this.velocityY -= CHARACTER.gravity * dt;
    let newFeet = feet + this.velocityY * dt;

    // 올라갈 때는 바닥에 붙지 않게 한다 — 상자 옆면을 뚫고 올라서는 것을 막는다.
    const support = this.velocityY <= 0
      ? groundHeightAt(this.colliders, pos.x, pos.z, feet, CHARACTER)
      : 0;

    if (newFeet <= support) {
      newFeet = support;
      this.velocityY = 0;
      this.onGround = true;
    } else {
      this.onGround = false;
    }

    pos.y = newFeet + CHARACTER.eyeHeight;
  }
}
