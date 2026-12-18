// 1인칭 이동/시점/충돌/체력. 무기 발사(레이캐스트)는 main.js가 담당한다 —
// 씬/상대 오브젝트 접근이 필요해서 여기서 분리했다.

import * as THREE from "three";
import { PointerLockControls } from "three/addons/controls/PointerLockControls.js";
import { CHARACTER, WEAPONS } from "./config.js";
import { createWeapon } from "./weapons.js";
import { slideMove, groundHeightAt, ceilingHeightAt } from "./collision.js";
import { getActionForCode } from "./keybinds.js";

// 개발자 치트 — 플라이의 수평 배속 · 오르내리는 속도(units/s) · 발 높이 상한(벽뚫과 함께면 사실상 없다).
const CHEAT_FLY_SPEED_MULT = 1.8;
const CHEAT_FLY_VERTICAL = 24;
const CHEAT_FLY_MAX_FEET = 80;
const CHEAT_NOCLIP_MAX_FEET = 2000;

export class Player {
  constructor(camera, domElement, colliders) {
    this.camera = camera;
    this.colliders = colliders;
    this.controls = new PointerLockControls(camera, domElement);

    this.hp = CHARACTER.maxHP;
    this.alive = true;
    this.deathAt = null; // 사람과 하는 매치에서 죽은 서버 시각(ms) — 동시 사망 판정(round.js)
    this.speedBoostTimer = 0; // 워혼 — 이 값이 0보다 크면 speedBoostAmount만큼 이동속도가 오른다
    this.speedBoostAmount = 0;
    // 낫 특수공격("쳐다보는 방향으로 대쉬") — 이 값이 0보다 큰 동안 입력을 무시하고
    // dashDir(수평, x/z)로 강제 이동한다. 수직 성분은 velocityY로 바로 들어간다.
    this.dashTimer = 0;
    this.rootTimer = 0; // 스토퍼(밧줄)에 다리가 묶인 남은 시간(applyRoot)
    this.dashDir = new THREE.Vector2();
    this.dashStrength = 0;
    // 로켓 점프의 수평 속도(x, y = 월드 x, z) — 걷기 입력에 더해진다. 공중에선 서서히, 착지하면
    // 금방 잦아든다(applyBlast, _moveBlast).
    this.blastVel = new THREE.Vector2();

    this.velocityY = 0;
    this.onGround = true;
    // 스프링("점프력을 더 올려준다" + 허버링, 사용자 확정) — hoverPending이 true인 동안
    // 다음에 velocityY가 0 이하로 떨어지는(=정점을 지나 막 낙하를 시작하려는) 프레임을
    // 기다렸다가, 그 순간 낙하 대신 hoverTimer초만큼 중력 없이 제자리에 멈춘다.
    this.hoverPending = false;
    this.hoverDuration = 0;
    this.hoverTimer = 0;
    this.moving = false; // 무기 흔들림(bob) 계산에 쓴다

    this.moveState = { forward: false, back: false, left: false, right: false };
    // 개발자 치트(관리자 계정만 — main.js가 프로필의 adminCheats를 매 프레임 넣어 준다). 플라이는 ↑ 화살표로 오르고 ↓ 화살표로
    // 내려가며(사용자 요청 — "플라이 화살표 방향키로 위아래. wasd 이동키는 원래대로"), 벽뚫은 벽 · 엄폐물을 그냥 지나간다. 에임은
    // main.js가 맡는다.
    this.cheats = { fly: false, aim: false, noclip: false, speed: false, speedMult: 1 };
    this.flyUpHeld = false;
    this.flyDownHeld = false;
    this.sliding = false;
    this.slideTimer = 0; // 0이 되거나 점프하면 풀린다
    this.slideDir = new THREE.Vector3(); // 슬라이딩 시작 순간의 방향으로 고정된다

    // 슬롯마다 여러 무기를 담을 수 있다 — 같은 슬롯 키를 다시 누르면 그 슬롯 안에서 돌아간다.
    //
    // **이 배열은 index.html의 무기 선택 창(data-slot/data-index)과 순서까지 같아야 한다.**
    // 화면의 data-index가 곧 이 배열의 첨자이기 때문이다. 활을 추가할 때 화면에만 넣고
    // 여기 빼먹어서, 가진 무기 수에 따라 순환이 엉뚱한 칸을 가리키는 버그가 났다
    // (사용자 지적 — "중간에 총을 얻지 못했다면 총 고르는 화면에서 넘어가는 버그").
    // 2. 개발/scripts/check-loadout.mjs가 두 목록이 어긋나면 알려 준다.
    this.loadout = {
      1: [
        createWeapon(WEAPONS.assaultRifle), createWeapon(WEAPONS.burstRifle), createWeapon(WEAPONS.sniper),
        createWeapon(WEAPONS.rpg), createWeapon(WEAPONS.paintballGun), createWeapon(WEAPONS.flamethrower),
        createWeapon(WEAPONS.minigun), createWeapon(WEAPONS.shotgun),
        createWeapon(WEAPONS.bow), createWeapon(WEAPONS.bombLauncher),
      ],
      2: [
        createWeapon(WEAPONS.handgun), createWeapon(WEAPONS.spray),
        createWeapon(WEAPONS.strongGun), createWeapon(WEAPONS.doubleHandgun),
        createWeapon(WEAPONS.warhorn), // 사용자 확정 — 3번 슬롯에서 옮겼다
      ],
      3: [
        createWeapon(WEAPONS.fist), createWeapon(WEAPONS.medkit), createWeapon(WEAPONS.grenade),
        createWeapon(WEAPONS.knife), createWeapon(WEAPONS.scythe),
        createWeapon(WEAPONS.spring), createWeapon(WEAPONS.c4),
        createWeapon(WEAPONS.stopper), // 스토퍼 — 정식 출시 전이라 관리자만 고를 수 있다(config.js의 adminOnly). 끝에 붙여 다른 칸 번호를 지킨다
        createWeapon(WEAPONS.needle), // 바늘 — 출시 미정, 관리자만(config.js의 adminOnly). 끝에 붙여 다른 칸 번호를 지킨다
      ],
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

  // 이동/점프/슬라이딩/재장전은 설정 화면(keybinds.js)에서 바꾼 키를 그대로 따른다 — 물리
  // 키 코드가 아니라 "지금 이 코드가 무슨 기능인지"를 매번 물어본다. 슬롯 전환(1/2/3)은
  // 무기 선택 UI 표시와 얽혀 있어 이번 설정 범위 밖의 고정 키로 남겨 둔다.
  _onKey(e, isDown) {
    if (!this.controls.isLocked) return;
    // 플라이(개발자 치트)의 오르내리기 — ↑ · ↓ 화살표. 플라이 중에는 화살표가 오르내리기만 하고(설정에서 화살표를 다른 기능에
    // 묶어 뒀어도 그 기능은 플라이를 끈 동안만 된다), 이동 · 점프 · 슬라이딩 키는 원래대로다.
    if (e.code === "ArrowUp" || e.code === "ArrowDown") {
      if (e.code === "ArrowUp") this.flyUpHeld = isDown;
      else this.flyDownHeld = isDown;
      if (this.cheats.fly) return;
    }
    switch (e.code) {
      case "Digit1": if (isDown) this._selectSlot(1); return;
      case "Digit2": if (isDown) this._selectSlot(2); return;
      case "Digit3": if (isDown) this._selectSlot(3); return;
    }
    switch (getActionForCode(e.code)) {
      case "moveForward": this.moveState.forward = isDown; break;
      case "moveBack": this.moveState.back = isDown; break;
      case "moveLeft": this.moveState.left = isDown; break;
      case "moveRight": this.moveState.right = isDown; break;
      case "jump": if (isDown) this._tryJump(); break;
      case "slide": if (isDown) this._trySlide(); break;
      case "reload": if (isDown) this.activeWeapon.startReload(); break;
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

  // 스토퍼(던지는 밧줄)에 맞아 다리가 묶였다(사용자 요청 — "맞추면 상대를 1.75초 동안 제자리에 묶어놓을", config.js의 stopper). 그동안 걷기 · 점프 ·
  // 슬라이딩 · 대쉬 · 로켓 점프 · 스프링이 막히고, 하던 슬라이딩 · 대쉬 · 밀려나던 속도도 멈춘다. 위로 뜨던 중이면 바로 떨어지기
  // 시작한다(공중에 떠 있는 채 묶이지 않게). 시점 돌리기 · 사격 · 무기 바꾸기는 된다(설계 결정). 겹쳐 맞으면 더 긴 쪽이 남는다.
  applyRoot(seconds) {
    if (!this.alive || !(seconds > 0)) return;
    this.rootTimer = Math.max(this.rootTimer ?? 0, seconds);
    this.sliding = false;
    this.slideTimer = 0;
    this.dashTimer = 0;
    this.blastVel.set(0, 0);
    this.hoverPending = false;
    this.hoverTimer = 0;
    if (this.velocityY > 0) this.velocityY = 0;
  }

  // 묶여 있나 / 얼마나 남았나 — 화면(main.js)이 묶임 표시와 남은 시간을 그린다.
  get rooted() { return (this.rootTimer ?? 0) > 0; }
  get rootLeft() { return Math.max(0, this.rootTimer ?? 0); }

  _tryJump() {
    if (this.rooted) return; // 스토퍼(밧줄)에 묶여 있다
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
    if (!this.alive || !this.onGround || this.sliding || this.rooted) return;
    const dir = this._computeInputDir();
    if (dir.lengthSq() === 0) return;
    this.sliding = true;
    this.slideTimer = CHARACTER.slideDuration;
    this.slideDir.copy(dir).normalize();
  }

  // RPG가 근처에서 터지면 공중으로 띄워졌다가 중력으로 다시 떨어진다(설계 결정, 문서 미기재)
  // — 점프와 같은 수직 물리(velocityY/_updateVertical)를 그대로 탄다. 자기 발 앞에 쏴도
  // 데미지는 없이(전역 프렌들리 파이어 없음 규칙) 이 효과만 받는다 — 로켓 점프.
  // hoverDuration(스프링 전용, 사용자 확정)을 주면 정점에서 바로 떨어지는 대신 그 시간만큼
  // 허버링한다 — RPG는 이 인자를 안 넘기므로(기본값 0) 평소처럼 그대로 떨어진다.
  applyLaunch(strength, hoverDuration = 0) {
    if (!this.alive || this.rooted) return;
    this.velocityY = Math.max(this.velocityY, strength);
    this.onGround = false;
    if (hoverDuration > 0) {
      this.hoverPending = true;
      this.hoverDuration = hoverDuration;
    }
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
    this.flyUpHeld = false; // 플라이(개발자 치트) 중 창을 벗어나도 계속 오르내리지 않게
    this.flyDownHeld = false;
  }

  // keepMatchAmmo — 매치 안의 다음 라운드(src/main.js의 respawnPlayer). 바늘처럼 개수가 매치 동안 이어지는 무기는 다시 채우지 않는다.
  spawnAt(position, { keepMatchAmmo = false } = {}) {
    this.camera.position.copy(position);
    this.hp = CHARACTER.maxHP;
    this.alive = true;
    this.deathAt = null;
    this.speedBoostTimer = 0;
    this.dashTimer = 0;
    this.rootTimer = 0;
    this.blastVel.set(0, 0);
    this.velocityY = 0;
    this.onGround = true;
    this.hoverPending = false;
    this.hoverTimer = 0;
    this.clearInput();
    for (const list of Object.values(this.loadout)) {
      for (const w of list) w.resetAmmo({ keepMatchAmmo });
    }
  }

  // 워혼(config.js의 speedBoost) — 무기를 바꿔 들어도 유지된다는
  // 점에서 칼의 moveSpeedBonus(들고 있는 동안만)와 다르다.
  applySpeedBoost(amount, duration) {
    this.speedBoostAmount = amount;
    this.speedBoostTimer = Math.max(this.speedBoostTimer, duration);
  }

  // 로켓 점프 — 위로 up만큼 띄우고 수평으로 (pushX, pushZ)만큼 민다. 연달아 터뜨리면 수평 속도가
  // 쌓이지만 selfPushMax를 넘지 않는다. 수직은 applyLaunch처럼 더 센 쪽만 남는다.
  applyBlast(up, pushX, pushZ) {
    if (!this.alive) return;
    this.applyLaunch(up);
    this.blastVel.x += pushX;
    this.blastVel.y += pushZ;
    const speed = this.blastVel.length();
    const max = WEAPONS.rpg.selfPushMax;
    if (speed > max) this.blastVel.multiplyScalar(max / speed);
  }

  // 지금 누르고 있는 이동 방향(수평 단위벡터) — 아무것도 안 누르면 null.
  inputHeading() {
    const dir = this._computeInputDir();
    return dir.lengthSq() > 0 ? dir.normalize() : null;
  }

  // 낫 특수공격("쳐다보는 방향으로 대쉬", 사용자 확정) — direction은 카메라가 보는 쪽
  // 단위벡터(main.js가 camera.getWorldDirection()으로 구해 넘긴다). 수직 성분은 RPG
  // 로켓 점프와 같은 velocityY 물리에 얹고, 수평 성분(x/z)은 슬라이딩과 같은 "일정 시간
  // 입력을 무시하고 강제로 그 방향으로 미끄러진다" 패턴을 재사용한다(update()의 dashTimer
  // 분기) — 슬라이딩과 달리 공중에서도 발동하고, 진행 중이던 슬라이딩은 취소한다.
  applyDash(strength, direction) {
    if (!this.alive || this.rooted) return;
    this.velocityY = Math.max(this.velocityY, direction.y * strength);
    this.onGround = false;
    const horizLen = Math.hypot(direction.x, direction.z);
    if (horizLen > 0.0001) {
      this.dashDir.set(direction.x / horizLen, direction.z / horizLen);
      this.dashStrength = strength;
      this.dashTimer = CHARACTER.dashDuration;
      this.sliding = false;
      this.slideTimer = 0;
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
    // 들고 있지 않은 무기도 재사용 대기 시간은 흐른다(weapons.js의 tickCooldown 주석).
    const active = this.activeWeapon;
    for (const list of Object.values(this.loadout)) {
      for (const w of list) if (w !== active) w.tickCooldown(dt);
    }
    if (this.speedBoostTimer > 0) this.speedBoostTimer = Math.max(0, this.speedBoostTimer - dt);
    if (this.rootTimer > 0) this.rootTimer = Math.max(0, this.rootTimer - dt);
    if (!this.alive) return;

    // 칼처럼 들고 있는 동안 이동속도를 올려주는 무기가 있다(def.moveSpeedBonus, 0. 설계/
    // 5. 아이템/총기류/3. 3번 슬롯 (유틸리티).md "칼: 원래 이동속도에서 +10"). 워혼의
    // 버프(speedBoostTimer)는 그와 별개로 무기 종류와 무관하게 더해진다.
    const moveSpeed = CHARACTER.moveSpeed + (this.activeWeapon.def.moveSpeedBonus ?? 0)
      + (this.speedBoostTimer > 0 ? this.speedBoostAmount : 0);
    // 개발자 치트 — 스피드는 관리자가 정한 배수(speedMult)만큼, 플라이는 그 위에 1.8배 더 빠르다.
    const cheatMult = (this.cheats.speed ? this.cheats.speedMult : 1) * (this.cheats.fly ? CHEAT_FLY_SPEED_MULT : 1);
    const baseSpeed = moveSpeed * CHARACTER.moveSpeedScale * dt * cheatMult;
    let dir;

    if (this.rooted) {
      // 스토퍼(밧줄)에 묶였다 — 수평으로는 한 발짝도 못 움직인다(중력은 그대로라 떠 있었으면 내려온다).
      dir = new THREE.Vector3();
    } else if (this.dashTimer > 0) {
      // 낫 특수공격 — 입력을 무시하고 dashDir(조준 방향의 수평 성분)로만 강제 이동한다.
      // 슬라이딩과 달리 공중에서도 계속되고(onGround 검사 없음), 세기가 0으로
      // 선형으로 잦아든다(슬라이딩처럼 평속으로 수렴하는 게 아니라 완전히 끝난다).
      this.dashTimer = Math.max(0, this.dashTimer - dt);
      const mult = this.dashTimer / CHARACTER.dashDuration;
      dir = new THREE.Vector3(this.dashDir.x, 0, this.dashDir.y).multiplyScalar(this.dashStrength * dt * mult);
    } else if (this.sliding) {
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

    if (this.cheats.noclip) {
      // 벽뚫 — 모든 벽을 지나간다: 벽 · 엄폐물 · 맵 바깥 담 · 투명 벽까지(사용자 요청 — "벽뚫 핵은 투명 벽, 모든 벽을 다 뚫고").
      this.camera.position.x += dir.x;
      this.camera.position.z += dir.z;
    } else {
      slideMove(this.colliders, this.camera.position, this.feetY, dir.x, dir.z, CHARACTER);
    }
    this._moveBlast(dt);
    if (!this.cheats.noclip) this._keepInsideMap(); // 벽뚫이면 맵 밖으로도 나간다

    this._updateVertical(dt);
  }

  // 마지막 안전장치 — 평소에는 담(map.js의 buildBoundaryWalls, 두께 2)이 먼저 막아서 여기 닿지 않는다. 어떤
  // 이동기가 담을 넘거나 건너뛰어도 맵 밖으로는 나가지 못한다(사용자 지적 — RPG로 맵 탈출).
  _keepInsideMap() {
    if (!this.bounds) return;
    const pos = this.camera.position;
    const maxX = this.bounds.halfWidth - 1 - CHARACTER.radius;
    const maxZ = this.bounds.halfLength - 1 - CHARACTER.radius;
    pos.x = Math.max(-maxX, Math.min(maxX, pos.x));
    pos.z = Math.max(-maxZ, Math.min(maxZ, pos.z));
  }

  // 로켓 점프의 수평 이동. 걷기보다 훨씬 빨라서 프레임이 떨어지면 한 번에 벽을 건너뛸 수 있으므로
  // 캐릭터 반경보다 잘게 나눠 움직인다. 벽에 막힌 축의 속도는 버린다 — 안 그러면 벽에서 비켜나는
  // 순간 남아 있던 속도로 다시 튀어 나간다.
  _moveBlast(dt) {
    const vel = this.blastVel;
    if (vel.lengthSq() === 0) return;
    const def = WEAPONS.rpg;
    vel.multiplyScalar(Math.exp(-(this.onGround ? def.selfGroundFriction : def.selfAirDrag) * dt));
    if (vel.lengthSq() < 1) {
      vel.set(0, 0);
      return;
    }
    const pos = this.camera.position;
    if (this.cheats.noclip) {
      // 벽뚫 — 로켓 점프로 밀려날 때도 벽에 막히지 않는다.
      pos.x += vel.x * dt;
      pos.z += vel.y * dt;
      return;
    }
    const steps = Math.ceil((vel.length() * dt) / CHARACTER.radius);
    for (let i = 0; i < steps; i++) {
      const fromX = pos.x;
      const fromZ = pos.z;
      slideMove(this.colliders, pos, this.feetY, (vel.x * dt) / steps, (vel.y * dt) / steps, CHARACTER);
      if (pos.x === fromX) vel.x = 0;
      if (pos.z === fromZ) vel.y = 0;
    }
  }

  _updateVertical(dt) {
    const pos = this.camera.position;
    const feet = this.feetY;

    if (this.cheats.fly) {
      // 플라이 — 중력 없이 떠 있고, ↑ 화살표를 누르는 동안 오르고 ↓ 화살표를 누르는 동안 내려간다. 벽뚫이 꺼져 있으면 바닥 ·
      // 엄폐물 윗면 · 천장에 막히고, 켜져 있으면 땅(0)과 높이 상한 사이를 자유롭게 다닌다.
      const climb = (this.flyUpHeld ? 1 : 0) - (this.flyDownHeld ? 1 : 0);
      this.velocityY = 0;
      this.hoverPending = false;
      this.hoverTimer = 0;
      let newFeet = feet + climb * CHEAT_FLY_VERTICAL * (this.cheats.speed ? this.cheats.speedMult : 1) * dt;
      if (!this.cheats.noclip && climb > 0) {
        const ceiling = ceilingHeightAt(this.colliders, pos.x, pos.z, feet + CHARACTER.height - 0.01, CHARACTER);
        newFeet = Math.min(newFeet, ceiling - CHARACTER.height);
      }
      const floor = this.cheats.noclip ? 0 : groundHeightAt(this.colliders, pos.x, pos.z, feet, CHARACTER);
      newFeet = Math.max(floor, Math.min(this.cheats.noclip ? CHEAT_NOCLIP_MAX_FEET : CHEAT_FLY_MAX_FEET, newFeet));
      this.onGround = newFeet <= floor + 1e-4;
      pos.y = newFeet + CHARACTER.eyeHeight;
      return;
    }

    if (this.hoverTimer > 0) {
      // 스프링 허버링(사용자 확정) 진행 중 — 중력을 아예 안 먹여 제자리에 떠 있는다.
      this.hoverTimer -= dt;
      if (this.hoverTimer <= 0) this.hoverTimer = 0; // 다 되면 다음 프레임부터 다시 떨어진다
    } else if (this.hoverPending && this.velocityY <= 0) {
      // 스프링으로 뜬 뒤 정점을 지나 막 낙하가 시작되려는 바로 그 프레임 — 떨어지는 대신
      // 여기서 멈춰 허버링을 시작한다(velocityY는 0으로 고정해 둔다).
      this.hoverPending = false;
      this.velocityY = 0;
      this.hoverTimer = this.hoverDuration;
    } else {
      this.velocityY -= CHARACTER.gravity * dt;
    }
    let newFeet = feet + this.velocityY * dt;

    // 올라가는 중엔 천장에 막히는지도 본다 — 스프링처럼 강하게 솟구치는 이동기가 맵
    // 담(wallHeight) 위 트인 하늘로 빠져나가지 못하게, 맵마다 그 높이에 깔아 둔 투명
    // 콜라이더(map.js의 buildCeiling, 사용자 확정 "스프링으로 맵 탈출 못하게 위에 투명
    // 벽 설치")에 부딪히면 그 자리에서 멈춘다 — 다음 프레임부터는 velocityY<=0이라 위
    // hoverPending 분기가 그대로 이어받아, 천장에 닿은 그 높이에서 허버링이 시작된다.
    // 찾을 때는 움직이기 **전** 머리 높이를 쓴다 — 움직인 뒤 높이로 찾으면 한 프레임에 천장 밑면을 지나친 순간
    // 천장이 "머리 아래"로 빠져 그대로 뚫고 나간다. 로켓 점프를 공중에서 잇거나 프레임이 떨어지면 실제로
    // 일어났다(사용자 지적 — "RPg를 벽쪽에다 쏘면 맵을 탈출"). 0.01은 천장에 닿아 멈춘 자리의 부동소수 오차 몫이다.
    if (this.velocityY > 0 && !this.cheats.noclip) { // 벽뚫이면 맵 위의 투명 천장도 지나간다
      const ceiling = ceilingHeightAt(this.colliders, pos.x, pos.z, feet + CHARACTER.height - 0.01, CHARACTER);
      if (newFeet + CHARACTER.height >= ceiling) {
        newFeet = ceiling - CHARACTER.height;
        this.velocityY = 0;
      }
    }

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
