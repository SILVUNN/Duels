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
    this.invincibleTimer = 0; // 화염방사기 특수공격 — 이 값이 0보다 크면 HP가 1 밑으로 안 깎인다

    this.velocityY = 0;
    this.onGround = true;
    this.moving = false; // 무기 흔들림(bob) 계산에 쓴다

    this.moveState = { forward: false, back: false, left: false, right: false };
    this.sliding = false;
    this.slideTimer = 0; // 0이 되거나 점프하면 풀린다
    this.slideDir = new THREE.Vector3(); // 슬라이딩 시작 순간의 방향으로 고정된다

    // 슬롯마다 여러 무기를 담을 수 있다 — 같은 슬롯 키를 다시 누르면 그 슬롯 안에서 돌아간다.
    this.loadout = {
      1: [
        createWeapon(WEAPONS.assaultRifle), createWeapon(WEAPONS.burstRifle), createWeapon(WEAPONS.sniper),
        createWeapon(WEAPONS.rpg), createWeapon(WEAPONS.paintballGun), createWeapon(WEAPONS.flamethrower),
      ],
      2: [
        createWeapon(WEAPONS.handgun), createWeapon(WEAPONS.spray),
        createWeapon(WEAPONS.strongGun), createWeapon(WEAPONS.doubleHandgun),
      ],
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
      case "ShiftLeft":
      case "ShiftRight":
        if (isDown) this._trySlide();
        break;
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
    // "점프를 누르면 슬라이딩이 풀린다"(사용자 확정) — 슬라이딩 중이어도 onGround는
    // 계속 true라 아래 점프 자체는 평소처럼 나간다.
    if (this.sliding) {
      this.sliding = false;
      this.slideTimer = 0;
    }
    if (this.onGround && this.alive) {
      this.velocityY = CHARACTER.jumpSpeed;
      this.onGround = false;
    }
  }

  // 카메라 방향 기준으로 지금 눌려 있는 WASD를 정규화 전 방향 벡터로 합친다 — 길이가
  // 0이면 "입력이 없다"는 뜻이라 update()와 _trySlide() 양쪽에서 그대로 판정에 쓴다.
  _computeInputDir() {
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
    return dir;
  }

  // 슬라이딩 — 달리는 중(지면에 있고 이동 입력이 있을 때) 시작해서, 그 순간의 방향으로
  // 고정된 채 일정 시간(CHARACTER.slideDuration) 미끄러진다(문서 미기재, 사용자 확정 —
  // "적당한 속도에 적당한 길이"). 시작할 때 다시 슬라이딩을 누르거나 멈춰 있으면 무시한다.
  _trySlide() {
    if (!this.alive || !this.onGround || this.sliding) return;
    const dir = this._computeInputDir();
    if (dir.lengthSq() === 0) return;
    this.sliding = true;
    this.slideTimer = CHARACTER.slideDuration;
    this.slideDir.copy(dir).normalize();
  }

  // RPG가 근처에서 터지면 공중으로 띄워졌다가 중력으로 다시 떨어진다(설계 결정, 문서 미기재)
  // — 점프와 같은 수직 물리(velocityY/_updateVertical)를 그대로 탄다. 자기 발 앞에 쏴도
  // 데미지는 없이(전역 프렌들리 파이어 없음 규칙) 이 효과만 받는다 — 로켓 점프.
  applyLaunch(strength) {
    if (!this.alive) return;
    this.velocityY = Math.max(this.velocityY, strength);
    this.onGround = false;
  }

  // 라운드 사이에 입력이 눌린 채로 남아 다음 라운드가 시작되자마자 움직이는 걸 막는다.
  clearInput() {
    this.moveState.forward = false;
    this.moveState.back = false;
    this.moveState.left = false;
    this.moveState.right = false;
    this.moving = false;
    this.sliding = false;
    this.slideTimer = 0;
  }

  spawnAt(position) {
    this.camera.position.copy(position);
    this.hp = CHARACTER.maxHP;
    this.alive = true;
    this.invincibleTimer = 0;
    this.velocityY = 0;
    this.onGround = true;
    this.clearInput();
    for (const list of Object.values(this.loadout)) {
      for (const w of list) w.resetAmmo();
    }
  }

  // 화염방사기 특수공격("3초동안 죽지 않는다") — HP는 계속 깎이되 1 밑으로는 안 내려간다.
  applyInvincibility(duration) {
    this.invincibleTimer = Math.max(this.invincibleTimer, duration);
  }

  takeDamage(amount) {
    if (!this.alive) return;
    const floor = this.invincibleTimer > 0 ? 1 : 0;
    this.hp = Math.max(floor, this.hp - amount);
    if (this.hp <= 0) this.alive = false; // floor가 1이면 여기 걸릴 일이 없다(무적 보장)
  }

  heal(amount) {
    if (!this.alive) return;
    this.hp = Math.min(CHARACTER.maxHP, this.hp + amount);
  }

  update(dt) {
    this.activeWeapon.update(dt);
    if (this.invincibleTimer > 0) this.invincibleTimer = Math.max(0, this.invincibleTimer - dt);
    if (!this.alive) return;

    const baseSpeed = CHARACTER.moveSpeed * CHARACTER.moveSpeedScale * dt;
    let dir;

    if (this.sliding) {
      // 방향키는 무시하고 시작할 때 붙잡아둔 slideDir로만 미끄러진다. 속도는 시작
      // 배속(slideSpeedMult)에서 지속시간이 끝날수록 평속(1배)으로 선형으로 잦아든다.
      // 슬라이딩 중 발판이 끊겨 공중에 뜨면(onGround가 꺼지면) 그 자리에서 풀린다.
      this.slideTimer -= dt;
      if (this.slideTimer <= 0 || !this.onGround) {
        this.sliding = false;
        this.slideTimer = 0;
      }
      const mult = 1 + (CHARACTER.slideSpeedMult - 1) * Math.max(0, this.slideTimer / CHARACTER.slideDuration);
      dir = this.slideDir.clone().multiplyScalar(baseSpeed * mult);
    } else {
      dir = this._computeInputDir();
      if (dir.lengthSq() > 0) dir.normalize().multiplyScalar(baseSpeed);
    }

    this.moving = dir.lengthSq() > 0 && this.onGround;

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
