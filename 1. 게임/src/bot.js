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
import { buildNavGrid, findPath } from "./navGrid.js";

// 이 거리 안에서만 쏜다(맵 전체가 들어오는 넉넉한 값 — 시야 검사가 실제 판단을 한다).
const ENGAGE_RANGE = 90;

// 가려고 했는데 못 움직인 시간이 이만큼 쌓이면 "끼었다"고 보고 탈출 행동으로 넘어간다
// (사용자 요청 — "AI가 벽에 안 낑기게"). 너무 짧으면 사람끼리 부딪힌 순간에도 탈출이
// 발동해 어색하고, 너무 길면 벽에 붙어 있는 게 눈에 보인다.
const STUCK_THRESHOLD = 0.35;
// 탈출 방향을 한 번 고르면 이만큼은 유지한다 — 매 프레임 다시 고르면 모서리에서 좌우로
// 떨기만 하고 빠져나오지 못한다.
const UNSTICK_DURATION = 0.8;
// 움직이고는 있는데 상대와의 거리가 이 시간 동안 변하지 않으면 "길을 못 찾는다"로 본다.
// 교전 중 좌우로 도는 건 정상이라 선호 거리 밖일 때만 센다(update 주석 참고).
const NO_PROGRESS_THRESHOLD = 1.2;
// 탈출 방향으로 이만큼 간 지점을 경유지로 잡는다 — 모서리를 "완전히" 벗어날 만큼 멀어야
// 하고, 너무 멀면 상대를 등지고 한참 걸어가 어색하다.
const WAYPOINT_DISTANCE = 14;
const WAYPOINT_DURATION = 2.5;
// 경로를 다시 계산하는 간격(초) — 상대가 움직이므로 경로도 낡는다. 너무 자주 하면 비싸고,
// 너무 드물면 상대가 이미 딴 데로 간 뒤에도 옛 자리로 간다.
const PATH_REFRESH = 0.7;
// 이 거리 안에 들어오면 그 꺾는 점은 지났다고 보고 다음 점으로 간다.
const PATH_REACH = 1.4;

const _eye = new THREE.Vector3();
const _boxCenter = new THREE.Vector3();
const _away = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _hit = new THREE.Vector3();
const _ray = new THREE.Ray();
const _aimPoint = new THREE.Vector3();
const _side = new THREE.Vector3();
const _up = new THREE.Vector3();
const _toCenter = new THREE.Vector3();
const _headCenter = new THREE.Vector3();
const _bodyCenter = new THREE.Vector3();
// 사격 광선의 출발점 — eyePosition은 공용 임시 벡터(_eye)를 돌려주므로, 한 발을 판정하는
// 동안 값이 유지돼야 하는 여기서는 따로 복사해 둔다.
const _shotFrom = new THREE.Vector3();

// 거리별 데미지(산탄총) — main.js의 falloffDamage와 **같은 식**이다. main.js에서
// 가져오지 않는 이유는 그쪽이 화면·입력까지 들고 있는 모듈이라 봇이 의존하면 순환
// 참조가 되기 때문이다(config.js만 공유하는 지금 구조를 지킨다). 한쪽을 고치면 반드시
// 다른 쪽도 고친다.
function falloffDamage(falloff, distance, isHead) {
  const { nearDist, farDist, bodyNear, bodyFar, headNear, headFar } = falloff;
  const t = THREE.MathUtils.clamp((distance - nearDist) / (farDist - nearDist), 0, 1);
  const nearVal = isHead ? headNear : bodyNear;
  const farVal = isHead ? headFar : bodyFar;
  return Math.round(nearVal + (farVal - nearVal) * t);
}

// 조준 흔들림의 상한 — 아무리 못 쏘는 봇도 이보다 더 벌어지지는 않는다(허공에 쏘는
// 수준이 되면 플레이어가 "봇이 날 못 본다"고 느낀다).
const MAX_AIM_ERROR_DEG = 18;

// 봇이 쏘는 광선이 쓰는 플레이어 히트박스 — **humanoid.js의 실제 히트박스와 같은 치수**로
// 맞춰야 플레이어가 쏠 때와 봇이 쏠 때의 판정이 같다(머리 구 radius*0.7 @ eyeHeight-0.4,
// 몸통 캡슐 radius*0.6). 여기 값을 고치려면 humanoid.js도 함께 고친다.
const HEAD_HITBOX_RADIUS = CHARACTER.radius * 0.7;
const HEAD_HITBOX_Y = CHARACTER.eyeHeight - 0.4;
const BODY_HITBOX_RADIUS = CHARACTER.radius * 0.6;
// 조준 오차 계산에 쓰는 "표적 크기" — 몸통 히트박스를 **같은 면적의 원**으로 본 반지름.
// 처음엔 몸통 반지름(폭)만 썼는데, 몸통은 폭보다 세 배나 길어서 위아래로 빗나간 발도 거의
// 다 맞았다. 그래서 명중률이 난이도와 무관하게 8할로 몰렸다(보통 0.82 / 어려움 0.81 —
// 테스트가 잡았다). 면적이 같은 원으로 보면 hitChance가 실제 명중률에 가깝게 맞는다.
const BODY_HITBOX_HEIGHT = CHARACTER.eyeHeight - 2 + BODY_HITBOX_RADIUS * 2;
const TARGET_EQUIV_RADIUS = Math.sqrt((BODY_HITBOX_RADIUS * 2 * BODY_HITBOX_HEIGHT) / Math.PI);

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
    this.rootTimer = 0; // 스토퍼(밧줄)에 다리가 묶인 남은 시간(applyRoot)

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

    // ── 벽에 끼지 않기 위한 상태(사용자 요청 — "AI가 벽에 안 낑기게") ──────────
    this._stuckFor = 0; // 가려고 했는데 못 움직인 시간이 쌓인다
    this._unstickDir = null; // 탈출 중에 고르고 유지하는 방향({x,z})
    this._unstickTimer = 0; // 그 방향으로 더 갈 시간
    // 장애물을 비껴갈 때 좌우 중 어느 쪽을 먼저 볼지 — 봇마다 고정해 둬야 두 봇이 같은
    // 자리에서 같은 쪽으로 돌다 엉키지 않는다.
    this._turnSign = Math.random() < 0.5 ? -1 : 1;
    // 목표에 **가까워지고 있는지**를 따로 본다. 좌우로 돌기만 하면 _step은 "움직였다"고
    // 하지만 실제로는 제자리다 — 엄폐물 안쪽 모서리에 갇힌 봇이 영원히 맴도는 원인이었다.
    this._noProgressFor = 0;
    this._lastGoalDist = Infinity;
    // 우회 중에 **지나갈 경유지**. 탈출로 벽을 벗어난 뒤 곧장 상대에게 직진하면 같은
    // 모서리로 되돌아가 무한히 왕복한다(테스트로 확인) — 그래서 탈출할 때 고른 방향으로
    // 조금 더 간 지점을 경유지로 잡아 두고, 거기 닿거나 시간이 지날 때까지 그쪽으로 간다.
    this._waypoint = null;
    this._waypointTimer = 0;
    this._detourFromDist = null; // 우회를 시작할 때의 거리 — 효과가 있었는지 비교용
    // 길찾기(navGrid.js) — 경로, 지금 향하는 꺾는 점, 경로를 계산한 뒤 지난 시간, 경로의 목표.
    this._path = null;
    this._pathIdx = 0;
    this._pathAge = Infinity;
    this._pathGoal = null;
    this._onPath = false; // 이번 프레임에 계산된 경로를 따라 걸었나
    this._nav = null; // { colliders, count, grid } — 맵이 바뀌면 다시 만든다

    // ── 사격(플레이어와 같은 방식으로 쏘기, 사용자 요청 — "총도 플레이어처럼 쏘게") ──
    this.weaponId = "assaultRifle"; // 지금 든 무기 — setWeapon으로 바꾼다
    this.burstIndex = 0; // 점사 무기(burstCount)에서 지금 몇 발째인지
    this.burstTimer = 0; // 점사 중 다음 발까지 남은 시간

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
    if (this.rootTimer > 0) return; // 스토퍼(밧줄)에 묶여 있다
    this.velocityY = Math.max(this.velocityY, strength);
  }

  // 스토퍼(던지는 밧줄)에 맞아 다리가 묶였다(config.js의 stopper — 관리자 연습 매치에서 시험할 수 있게 봇도 묶인다). 그동안 걷지도 밀려나지도
  // 않는다(_step · 넉백이 멈춘다). 조준 · 사격은 사람처럼 그대로 한다.
  applyRoot(seconds) {
    if (!this.alive || !(seconds > 0)) return;
    this.rootTimer = Math.max(this.rootTimer, seconds);
    this.knockback.set(0, 0, 0);
    if (this.velocityY > 0) this.velocityY = 0;
  }

  get rooted() { return this.rootTimer > 0; }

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
    this.rootTimer = 0;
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
      if (box.min.y > CHARACTER.eyeHeight) continue; // 천장은 엄폐물이 아니다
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

  // 가고 싶은 방향이 벽에 막혔는지 — 그 방향으로 한 발짝(probe)만큼 갔을 때 충돌 박스
  // 안에 들어가는지 본다. 봇의 몸을 반지름 CHARACTER.radius의 원으로 보고, 박스를 그
  // 반지름만큼 부풀려 점 하나로 검사한다(slideMove가 쓰는 것과 같은 모델).
  _blocked(fromX, fromZ, dirX, dirZ, probe) {
    const x = fromX + dirX * probe;
    const z = fromZ + dirZ * probe;
    const r = CHARACTER.radius;
    if (Math.abs(x) > this.bounds.halfWidth - r || Math.abs(z) > this.bounds.halfLength - r) return true;
    const footY = this.group.position.y;
    for (const box of this.colliders) {
      // 바닥처럼 낮은 박스는 넘어 다닐 수 있으니 막는 것으로 보지 않는다.
      if (box.max.y - box.min.y < CHARACTER.eyeHeight * 0.35) continue;
      // **머리 위에 떠 있는 상자(천장)는 벽이 아니다.** 이걸 빼먹어서 맵 전체를 덮는 천장
      // (높이 30~34)이 사방의 벽으로 잡혔고, 봇이 어느 쪽으로도 못 움직이고 제자리에 서
      // 있었다(사용자 지적 — "봇이 왜 안 움직이고"). 발밑 높이 기준으로 머리보다 위에서
      // 시작하는 상자, 발보다 아래에서 끝나는 상자는 몸과 겹치지 않는다.
      if (box.min.y > footY + CHARACTER.eyeHeight || box.max.y < footY + 0.2) continue;
      if (x > box.min.x - r && x < box.max.x + r && z > box.min.z - r && z < box.max.z + r) return true;
    }
    return false;
  }

  // 가고 싶은 방향이 막혔으면 **옆으로 돌아가는 방향**을 찾는다(사용자 요청 — "AI가 벽에
  // 안 낑기게"). 원래 방향에서 좌우로 조금씩 더 크게 틀어 보며 처음 뚫리는 쪽을 쓴다.
  //
  // 예전에는 이 판단이 아예 없어서, 목표가 벽 반대편에 있으면 **벽을 향해 계속 밀기만**
  // 했다 — slideMove가 벽을 따라 미끄러뜨려 주지만 목표 방향이 벽과 수직이면 미끄러질
  // 성분이 0이라 제자리에 끼었다. 그게 "벽에 낑기는" 증상의 원인이었다.
  _avoidDirection(dirX, dirZ, probe) {
    const pos = this.group.position;
    if (!this._blocked(pos.x, pos.z, dirX, dirZ, probe)) return { x: dirX, z: dirZ };
    // 한쪽으로만 돌면 두 봇이 같은 자리에서 같은 쪽으로 돌다 엉킨다 — 봇마다 고정된
    // 선호 방향(_turnSign)을 먼저 시도한다.
    for (const deg of [35, 60, 90, 120, 150, 180]) {
      for (const sign of [this._turnSign, -this._turnSign]) {
        const a = THREE.MathUtils.degToRad(deg) * sign;
        const cos = Math.cos(a);
        const sin = Math.sin(a);
        const nx = dirX * cos - dirZ * sin;
        const nz = dirX * sin + dirZ * cos;
        if (!this._blocked(pos.x, pos.z, nx, nz, probe)) return { x: nx, z: nz };
      }
    }
    return null; // 사방이 막혔다 — 부르는 쪽이 제자리에 선다
  }

  // 끼었을 때 걸어 나갈 방향 — 사방을 훑어 뚫린 방향을 모으고, 그중 **목표 쪽으로 가장
  // 많이 돌아가는** 방향을 고른다(사용자 요청 — "봇이 더 똑똑하게").
  //
  // 아무 방향이나 고르면 벽에서 떨어지기만 하고 상대에게 가지 못해 라운드가 늘어진다.
  // 목표 방향과의 내적이 큰 쪽을 선호하되, 멀리 돌아야 하는 길도 **한 발짝 더 멀리까지
  // 뚫려 있는지** 함께 봐서 벽에 바로 다시 박히는 방향을 걸러낸다.
  _pickEscapeDirection(goal = null) {
    const pos = this.group.position;
    const probe = CHARACTER.radius * 2.5;
    let goalX = 0;
    let goalZ = 0;
    if (goal) {
      const len = Math.hypot(goal.x - pos.x, goal.z - pos.z) || 1;
      goalX = (goal.x - pos.x) / len;
      goalZ = (goal.z - pos.z) / len;
    }

    let best = null;
    let bestScore = -Infinity;
    for (let deg = 0; deg < 360; deg += 20) {
      const a = THREE.MathUtils.degToRad(deg);
      const x = Math.cos(a);
      const z = Math.sin(a);
      if (this._blocked(pos.x, pos.z, x, z, probe)) continue;
      // 목표 쪽일수록 높은 점수(-1 ~ 1). 목표를 모르면 전부 0이라 아래 여유 점수로만 고른다.
      let score = goalX * x + goalZ * z;
      // 두 발짝 앞까지 뚫려 있으면 보너스 — 한 발짝만 뚫린 좁은 틈보다 실제로 빠져나가기 좋다.
      if (!this._blocked(pos.x, pos.z, x, z, probe * 2.5)) score += 0.6;
      // 같은 점수대면 무작위로 흔들어 두 봇이 같은 길로만 몰리지 않게 한다.
      score += Math.random() * 0.25;
      if (score > bestScore) {
        bestScore = score;
        best = { x, z };
      }
    }
    if (best) return best;
    // 정말 사방이 막혔다 — 맵 중앙 쪽으로 밀어 본다(맵 밖으로 밀려난 경우의 복구).
    const len = Math.hypot(pos.x, pos.z) || 1;
    return { x: -pos.x / len, z: -pos.z / len };
  }

  // 지금 맵의 길찾기 격자 — 충돌 상자 배열이 바뀌면(맵 교체) 다시 만든다.
  _navGrid() {
    const cols = this.colliders;
    if (!this._nav || this._nav.colliders !== cols || this._nav.count !== cols.length) {
      this._nav = {
        colliders: cols,
        count: cols.length,
        grid: buildNavGrid(cols, this.bounds, {
          cell: 2, radius: CHARACTER.radius, minHeight: CHARACTER.eyeHeight * 0.35, ceilingAbove: CHARACTER.eyeHeight,
        }),
      };
    }
    return this._nav.grid;
  }

  // 목표까지 **계산된 경로를 따라** 한 걸음(사용자 요청 — "봇이 더 똑똑하게"). 직선으로
  // 못 가는 목표(벽 너머)도 벽 끝을 돌아서 간다 — 국소 판단(비껴가기·탈출)으로는 ㄱ자 안쪽
  // 같은 함정을 원리적으로 못 푼다(navGrid.js 머리 주석). 경로는 PATH_REFRESH마다, 또는
  // 목표가 크게 움직였을 때 다시 계산한다. 길이 아예 없으면 예전처럼 곧장 간다.
  _walkPath(goalX, goalZ, speed, dt) {
    const pos = this.group.position;
    this._pathAge += dt;
    const goalMoved = !this._pathGoal || Math.hypot(goalX - this._pathGoal.x, goalZ - this._pathGoal.z) > 3;
    if (goalMoved || this._pathAge > PATH_REFRESH) {
      this._path = findPath(this._navGrid(), pos.x, pos.z, goalX, goalZ);
      this._pathIdx = 0;
      this._pathAge = 0;
      this._pathGoal = { x: goalX, z: goalZ };
    }
    if (!this._path) return this._step(goalX - pos.x, goalZ - pos.z, speed, dt);
    while (this._pathIdx < this._path.length - 1) {
      const wp = this._path[this._pathIdx];
      if (Math.hypot(wp.x - pos.x, wp.z - pos.z) > PATH_REACH) break;
      this._pathIdx++;
    }
    const wp = this._path[this._pathIdx];
    this._onPath = true;
    return this._step(wp.x - pos.x, wp.z - pos.z, speed, dt);
  }

  // 수평 이동 한 번 — 맵 밖으로 나가지 않게 경계까지 함께 눌러 담는다.
  // 막힌 방향이면 **돌아갈 방향으로 바꿔서** 가고, 그래도 실제로 움직이지 못했으면
  // 끼었다고 보고 _stuckFor를 쌓는다(update가 이 값을 보고 탈출 행동을 한다).
  // 돌아온 값은 "실제로 움직였나"다.
  _step(dirX, dirZ, speed, dt) {
    if (this.rootTimer > 0) return false; // 스토퍼(밧줄)에 묶여 한 발짝도 못 간다
    const len = Math.hypot(dirX, dirZ);
    if (len < 0.0001) return false;
    const move = speed * dt;
    const pos = this.group.position;
    let ux = dirX / len;
    let uz = dirZ / len;

    // 한 발짝 앞을 보고 막혔으면 비껴간다. probe는 이번 프레임 이동량보다 넉넉하게 봐야
    // 벽에 닿기 전에 미리 돌 수 있다.
    const probe = Math.max(move * 2, CHARACTER.radius * 1.5);
    const adjusted = this._avoidDirection(ux, uz, probe);
    if (!adjusted) {
      this._stuckFor += dt;
      return false;
    }
    ux = adjusted.x;
    uz = adjusted.z;

    const beforeX = pos.x;
    const beforeZ = pos.z;
    slideMove(this.colliders, pos, 0, ux * move, uz * move, CHARACTER);
    pos.x = THREE.MathUtils.clamp(pos.x, -this.bounds.halfWidth + CHARACTER.radius, this.bounds.halfWidth - CHARACTER.radius);
    pos.z = THREE.MathUtils.clamp(pos.z, -this.bounds.halfLength + CHARACTER.radius, this.bounds.halfLength - CHARACTER.radius);

    // 가려고 했는데 거의 못 움직였으면 끼어 있는 것이다 — 비껴갈 방향을 찾았더라도
    // 실제 이동으로 확인한다(모서리에 꽂히는 경우 등).
    const movedDist = Math.hypot(pos.x - beforeX, pos.z - beforeZ);
    if (movedDist < move * 0.3) this._stuckFor += dt;
    else this._stuckFor = Math.max(0, this._stuckFor - dt * 2); // 잘 움직이면 빠르게 잊는다
    return movedDist > 0.0001;
  }

  // 이번 발이 맞을 확률. 설정된 hitChance에서 출발해 상황으로 깎는다 — 0. 설계/2. 게임
  // 시스템.md "사람처럼 만드는 값".
  _hitChanceNow(dist, moving) {
    const settle = THREE.MathUtils.clamp(this.visibleFor / Math.max(0.05, this._aimSettle()), 0, 1);
    let chance = this.settings.hitChance * (0.4 + 0.6 * settle); // 조준 정착
    // 상대가 빠르게 움직이면 최대 35%까지 깎인다(멈춰 있으면 안 깎인다).
    const dodge = THREE.MathUtils.clamp(this.targetSpeed / (CHARACTER.moveSpeed * CHARACTER.moveSpeedScale), 0, 1);
    chance *= 1 - 0.35 * dodge;
    if (moving) chance *= 0.85; // 자기도 움직이며 쏘면 덜 맞는다
    // 거리 보정은 **여기서 하지 않는다** — _fireRay가 표적의 각크기로 조준 오차를 정하므로
    // 멀면 자동으로 어려워진다. 예전엔 여기서도 깎아 이중으로 적용됐다.
    return THREE.MathUtils.clamp(chance, 0.02, 0.98);
  }

  // onShootPlayer(damage): 명중했을 때만. onFire(distance): 맞든 빗나가든 방아쇠를 당길
  // 때마다 — 총소리를 내는 쪽(main.js)이 거리로 음량을 정한다.
  update(dt, playerHeadPosition, onShootPlayer, onFire) {
    if (this.rootTimer > 0) this.rootTimer = Math.max(0, this.rootTimer - dt);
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

    // ── 진척도 — "움직이고는 있는데 가까워지지 않는" 상태를 잡는다 ───────────────
    // 교전 중에는 좌우로 도는 게 정상이라 _step은 늘 "움직였다"고 한다. 그래서 이동
    // 성공만 보면 엄폐물 안쪽 모서리에 갇힌 봇이 평생 그 자리를 맴돈다(테스트로 확인).
    // 상대와의 거리가 **줄어들지도 늘어나지도 않는** 시간을 따로 세어, 길어지면 길을
    // 못 찾는 것으로 보고 탈출로 넘긴다(사용자 요청 — "봇이 더 똑똑하게").
    // 교전 거리 안에 잘 들어와 있으면(선호 거리 근처) 맴도는 게 맞으니 세지 않는다.
    const wantRange = this._preferredRange();
    // 지난 프레임에 경로를 따라 걸었으면 세지 않는다 — 벽을 돌아가느라 거리가 그대로이거나
    // 늘어나는 건 길을 **찾은** 것이지 못 찾은 게 아니다. 탈출이 끼어들면 오히려 경로에서
    // 끌어내 모서리로 되돌려 보낸다.
    const followedPath = this._onPath;
    this._onPath = false;
    if (!followedPath && dist > wantRange * 1.3 && Math.abs(dist - this._lastGoalDist) < dt * speed * 0.35) {
      this._noProgressFor += dt;
    } else {
      this._noProgressFor = 0;
    }
    this._lastGoalDist = dist;

    // ── 탈출 우선 ───────────────────────────────────────────────────────────
    // 끼어 있던 시간이 임계를 넘으면 평소 목표를 잠깐 포기하고 **뚫리는 방향으로** 걷는다
    // (사용자 요청 — "AI가 벽에 안 낑기게"). 한 번 고른 방향을 잠시 유지해야 모서리에서
    // 좌우로 떨리지 않고 실제로 빠져나온다.
    if (this._unstickTimer > 0) this._unstickTimer -= dt;
    if ((this._stuckFor > STUCK_THRESHOLD || this._noProgressFor > NO_PROGRESS_THRESHOLD) && this._unstickTimer <= 0) {
      // 목표 쪽으로 **가까워지는** 방향 중 뚫린 것을 고른다 — 아무 방향이나 고르면
      // 벽에서 떨어지기만 하고 상대에게 가지는 못한다.
      this._unstickDir = this._pickEscapeDirection(playerHeadPosition);
      this._unstickTimer = UNSTICK_DURATION;
      this._stuckFor = 0;
      this._noProgressFor = 0;
      // 탈출 방향으로 한참 간 지점을 경유지로 — 탈출이 끝난 뒤에도 잠시 이쪽으로 가서
      // 모서리를 완전히 벗어난다. 이게 없으면 벗어났다가 곧장 되돌아온다.
      this._waypoint = (this._waypoint ?? new THREE.Vector3()).set(
        pos.x + this._unstickDir.x * WAYPOINT_DISTANCE,
        0,
        pos.z + this._unstickDir.z * WAYPOINT_DISTANCE,
      );
      this._waypointTimer = WAYPOINT_DURATION;
      // 우회를 시작한 시점의 거리 — 우회가 실제로 도움이 됐는지 나중에 비교한다.
      this._detourFromDist = dist;
    }

    // 경유지로 가는 중 — 탈출이 끝난 뒤의 "조금 더 돌아가기" 단계다.
    //
    // 경유지를 버리는 조건은 **세 가지뿐**이다: 경유지에 닿았거나, 상대가 교전 거리 안에
    // 들어왔거나, 시간이 다 됐는데 **그 사이 실제로 상대와 가까워졌을 때**. 마지막 조건이
    // 중요하다 — 시간만으로 버리면 벽을 벗어난 직후 곧장 직진해 같은 모서리로 되돌아가고,
    // 그걸 무한히 왕복한다(테스트로 확인). 가까워지지 않았다면 우회가 아직 안 끝난 것이라
    // 시간을 연장한다.
    if (this._waypointTimer > 0) {
      this._waypointTimer -= dt;
      const wd = this._waypoint
        ? Math.hypot(this._waypoint.x - pos.x, this._waypoint.z - pos.z)
        : Infinity;
      const arrived = wd < 1.5;
      const closeEnough = dist < this._preferredRange() * 0.8;
      if (arrived || closeEnough) {
        this._waypointTimer = 0;
        this._waypoint = null;
        this._detourFromDist = null;
      } else if (this._waypointTimer <= 0) {
        // 시간이 다 됐다 — 우회를 시작할 때보다 가까워졌는지 본다.
        const gained = (this._detourFromDist ?? dist) - dist;
        if (gained > 2) {
          this._waypoint = null;
          this._detourFromDist = null;
        } else {
          // 아직 못 돌았다 — 새 경유지를 잡아 계속 우회한다.
          const dir = this._pickEscapeDirection(playerHeadPosition);
          this._waypoint = (this._waypoint ?? new THREE.Vector3()).set(
            pos.x + dir.x * WAYPOINT_DISTANCE, 0, pos.z + dir.z * WAYPOINT_DISTANCE,
          );
          this._waypointTimer = WAYPOINT_DURATION;
        }
      }
    }

    if (this._unstickTimer > 0 && this._unstickDir) {
      // 탈출 중에도 전진은 한다 — 제자리에서 도는 게 아니라 벽을 끼고 돌아 나간다.
      if (!this._step(this._unstickDir.x, this._unstickDir.z, speed, dt)) {
        // 그 방향도 막혔으면 바로 다른 방향을 고른다(벽 사이에 완전히 낀 경우).
        this._unstickDir = this._pickEscapeDirection(playerHeadPosition);
      }
      moving = true;
    } else if (this._waypointTimer > 0 && this._waypoint) {
      // 경유지까지 돌아간다 — 직진이 막힌 길을 우회하는 중이다.
      this._step(this._waypoint.x - pos.x, this._waypoint.z - pos.z, speed, dt);
      moving = true;
    } else if (hiding) {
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
    } else if (differentHalves && !inGapBand && !losClear) {
      // 맵 반대편 — 예전엔 "가운데 통로(x=0)로 붙는다"는 기본 맵 전용 규칙이었다. 이제
      // 경로를 계산하므로 어느 맵이든 통로를 스스로 찾는다.
      this._walkPath(playerHeadPosition.x, playerHeadPosition.z, speed, dt);
      moving = true;
    } else if (!losClear) {
      // 수색: 마지막으로 본 자리까지만 간다(안 보이는 동안의 위치는 모른다). 벽 너머라도
      // 돌아서 간다(경로).
      const goal = this.lastSeenAt;
      if (goal && this.lostSightFor < 6) {
        const d = Math.hypot(goal.x - pos.x, goal.z - pos.z);
        if (d > 1.2) {
          this._walkPath(goal.x, goal.z, speed, dt);
          moving = true;
        }
      } else {
        // 한참 못 찾았으면 그냥 상대 쪽으로 — 라운드가 멈춰 있지 않게.
        this._walkPath(playerHeadPosition.x, playerHeadPosition.z, speed * 0.9, dt);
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
    // lookAt을 쓰지 않는 이유: three.js의 Object3D.lookAt은 물체의 **+Z**를 목표로 돌리는데, 사람 모델은
    // −Z가 정면이다(humanoid.js) — 그래서 예전엔 봇이 늘 등을 돌린 채 서 있었다. 직접 방위각을 넣는다.
    const faceAt = losClear ? playerHeadPosition : (this.lastSeenAt ?? playerHeadPosition);
    const fdx = faceAt.x - pos.x, fdz = faceAt.z - pos.z;
    if (fdx * fdx + fdz * fdz > 1e-6) this.group.rotation.set(0, Math.atan2(-fdx, -fdz), 0);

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
    // 플레이어와 **같은 방식**으로 쏜다(사용자 요청 — "총도 플레이어처럼 쏘게"):
    // 눈에서 조준점으로 광선을 쏴서(_fireRay) 벽에 막히면 안 맞고, 머리에 닿으면
    // 헤드샷이다. 예전에는 주사위(hitChance)로 명중을 정하고 데미지도 늘 돌격소총
    // 고정이었다 — 벽 모서리에 가려 있어도 확률만 맞으면 맞았다.
    this.fireTimer -= dt;
    if (this.burstTimer > 0) this.burstTimer -= dt;

    const def = this._weaponDef();
    // 점사 무기(burstCount)는 한 번 당기면 남은 발이 끝날 때까지 이어 쏜다 — 플레이어의
    // burstIndex와 같은 구조다(src/weapons.js 참고).
    const inBurst = this.burstIndex > 0 && this.burstIndex < (def.burstCount ?? 1);
    if (inBurst) {
      if (this.burstTimer <= 0 && this.ammo > 0) this._shoot(def, playerHeadPosition, dist, moving, onShootPlayer, onFire);
      return;
    }

    const canShoot =
      losClear &&
      dist < ENGAGE_RANGE &&
      !hiding &&
      this.ammo > 0 &&
      this.visibleFor >= this._reaction() && // 반응 시간 — 보자마자 쏘지 않는다
      this.fireTimer <= 0;
    if (!canShoot) return;

    // burstIndex를 여기서 0으로 되돌리지 않는다 — _shoot이 그 값을 올려 점사를 이어가고,
    // 점사가 끝날 때 스스로 0으로 돌린다. (여기서 매번 0으로 밀어 점사가 1발로 끝나던
    // 버그가 있었다 — 테스트가 잡았다.)
    this._shoot(def, playerHeadPosition, dist, moving, onShootPlayer, onFire);
  }

  // 지금 든 무기의 수치 — config.js의 WEAPONS에서 가져온다(플레이어와 같은 표).
  // 없는 id가 설정되면 돌격소총으로 돌아간다.
  _weaponDef() {
    return WEAPONS[this.weaponId] ?? WEAPONS.assaultRifle;
  }

  // 봇이 들 무기를 바꾼다 — main.js가 라운드 시작 때 골라 준다.
  // 수치만 바꾸는 게 아니라 **손에 든 모습도 그 무기로 바꾼다**(사용자 요청 — "실제 총
  // 들고 플레이어 처럼 쏘게") — humanoid.js의 setGunModel이 실루엣을 교체한다.
  setWeapon(weaponId) {
    if (!WEAPONS[weaponId]) return;
    this.weaponId = weaponId;
    this.ammo = this._magazine();
    this.burstIndex = 0;
    this.burstTimer = 0;
    this._humanoid.setGunModel?.(weaponId);
  }

  // 총구의 월드 좌표 — 총구 화염을 띄우는 쪽(main.js)이 쓴다. 모델이 없으면 눈 위치로
  // 돌아간다(안전한 기본값).
  muzzlePosition(out) {
    return this._humanoid.muzzleWorldPosition?.(out) ?? out.copy(this.eyePosition);
  }

  // 한 발(또는 산탄 한 묶음) 쏜다 — 플레이어의 weapons.js fire() + main.js hitscan()이
  // 하는 일을 봇 기준으로 합친 것이다.
  _shoot(def, targetHead, dist, moving, onShootPlayer, onFire) {
    // 산탄(pelletsPerShot)은 한 번에 여러 발이 나간다 — 탄창에 남은 만큼만.
    const pellets = Math.min(def.pelletsPerShot ?? 1, this.ammo);
    this.ammo -= pellets;

    // 점사는 발 사이 간격(burstDelay)만, 아니면 난이도의 fireInterval만큼 쉰다.
    const burstCount = def.burstCount ?? 1;
    if (burstCount > 1) {
      this.burstIndex += 1;
      if (this.burstIndex >= burstCount) {
        this.burstIndex = 0;
        this.fireTimer = this.settings.fireInterval;
      } else {
        this.burstTimer = def.burstFireDelay ?? 0.08;
      }
    } else {
      this.fireTimer = this.settings.fireInterval;
    }
    if (this.ammo <= 0) {
      this.reloadTimer = this._reloadTime();
      this.burstIndex = 0;
    }

    onFire?.(dist); // 맞든 빗나가든 총소리는 난다 — 플레이어가 듣고 반응할 수 있어야 한다
    this._humanoid.kick?.(); // 3인칭 모델 — 총이 어깨로 밀려 들어왔다 돌아온다(반동)

    // 조준 오차 — 난이도의 hitChance를 "얼마나 정확히 겨누나"로 바꿔 쓴다. 실력이 낮으면
    // 겨냥이 흔들려 광선이 빗나가고, 그 결과로 안 맞는다(확률로 명중을 정하지 않는다).
    const accuracy = this._hitChanceNow(dist, moving);
    for (let i = 0; i < pellets; i++) {
      const hit = this._fireRay(targetHead, accuracy, def);
      if (!hit) continue;
      // 산탄총처럼 거리별 데미지가 있는 무기는 같은 공식을 쓴다 — main.js의
      // falloffDamage와 **같은 식**이어야 플레이어가 쏠 때와 봇이 쏠 때가 같다.
      const damage = def.damageFalloff
        ? falloffDamage(def.damageFalloff, hit.distance, hit.head)
        : (hit.head ? def.headDamage : def.bodyDamage);
      onShootPlayer(Math.max(1, Math.round(damage)));
    }
  }

  // 눈에서 상대를 향해 광선 하나 — 벽에 먼저 막히면 null(안 맞는다). 플레이어의
  // hitscan()이 하는 일과 같되, 카메라가 아니라 봇의 눈에서 나간다.
  //
  // accuracy(0~1)가 낮을수록 겨냥이 크게 흔들린다. 흔들림은 **거리에 비례**하지 않게
  // 각도로 준다 — 그래야 멀리 있는 표적이 더 어렵다(실제 조준과 같다).
  _fireRay(targetHead, accuracy, def) {
    const from = _shotFrom.copy(this.eyePosition);
    // 머리를 노릴지 몸통을 노릴지 — 난이도의 headshotChance가 "머리를 겨냥하는 빈도"다.
    const aimHead = Math.random() < this.settings.headshotChance;
    const aimFootY = targetHead.y - CHARACTER.eyeHeight;
    _aimPoint.set(targetHead.x, 0, targetHead.z);
    _aimPoint.y = aimHead
      ? aimFootY + HEAD_HITBOX_Y                               // 머리 구 중심
      : aimFootY + BODY_HITBOX_RADIUS + (CHARACTER.eyeHeight - 2) * 0.6; // 몸통 가운데

    _dir.subVectors(_aimPoint, from);
    const distance = _dir.length();
    if (distance < 0.001) return null;
    _dir.divideScalar(distance);

    // 조준 흔들림을 **원하는 명중률에서 거꾸로 구한다.**
    //
    // 광선을 반각 e의 원뿔 안에 균일하게 흩뿌리면, 반각 a만큼 보이는 표적에 맞을 확률은
    // (a/e)²이다. 그래서 명중률 p를 원하면 e = a / √p로 두면 된다. 이렇게 하면
    // settings.hitChance가 "그 거리에서 실제로 맞는 비율"이라는 뜻을 그대로 갖고,
    // 거리가 멀어지면 a가 작아져 자동으로 어려워진다 — 거리 보정을 따로 곱하지 않아도 된다.
    //
    // (예전 구현은 이 값을 그냥 (1 - accuracy)에 비례시켜서, 가까운 거리에서는 흔들림이
    // 표적보다 작아 **무엇을 해도 100% 맞았다** — 난이도도 거리도 무의미해졌다. 테스트가
    // 잡았다.)
    const bodyHalfAngle = THREE.MathUtils.radToDeg(Math.atan2(TARGET_EQUIV_RADIUS, distance));
    // 거리 벌점: 각크기로만 정하면 거리가 **정확히 상쇄되어** 멀어도 똑같이 맞는다.
    // 사람은 멀수록 조준이 어려우니, 선호 거리를 넘는 만큼 오차를 더 벌린다
    // (선호 거리의 3배에서 2배까지 벌어진다).
    const rangePenalty = 1 + Math.min(1, Math.max(0, distance / Math.max(1, this._preferredRange()) - 1) / 2);
    const errorDeg = Math.min(
      MAX_AIM_ERROR_DEG,
      (bodyHalfAngle / Math.sqrt(Math.max(0.01, accuracy))) * rangePenalty,
    );
    if (errorDeg > 0.01) {
      // 광선에 수직인 두 축으로 흔든다(원뿔 안에서 균일하게).
      _side.set(-_dir.z, 0, _dir.x);
      if (_side.lengthSq() < 0.0001) _side.set(1, 0, 0);
      _side.normalize();
      _up.crossVectors(_dir, _side).normalize();
      const angle = THREE.MathUtils.degToRad(errorDeg) * Math.sqrt(Math.random());
      const spin = Math.random() * Math.PI * 2;
      const t = Math.tan(angle);
      _dir.addScaledVector(_side, Math.cos(spin) * t)
          .addScaledVector(_up, Math.sin(spin) * t)
          .normalize();
    }

    const range = def.range ?? ENGAGE_RANGE;
    _ray.set(from, _dir);

    // 벽이 먼저 막으면 안 맞는다 — 플레이어가 엄폐물 뒤에 있으면 봇의 총알도 벽에 박힌다.
    let wallDist = Infinity;
    for (const box of this.colliders) {
      if (_ray.intersectBox(box, _hit)) {
        const d = from.distanceTo(_hit);
        if (d < wallDist) wallDist = d;
      }
    }

    // 플레이어 히트박스 — humanoid.js의 치수를 그대로 쓴다(위 상수 주석 참고).
    // targetHead로 들어오는 건 플레이어 **카메라 위치**(= 발밑 + eyeHeight)라, 거기서
    // 발밑을 역산해 머리 구와 몸통을 세운다.
    const footY = targetHead.y - CHARACTER.eyeHeight;
    _headCenter.set(targetHead.x, footY + HEAD_HITBOX_Y, targetHead.z);
    const headHit = this._raySphere(from, _dir, _headCenter, HEAD_HITBOX_RADIUS);
    // 몸통 캡슐은 구 두 개(위·아래 끝)로 근사한다 — 광선-캡슐을 정확히 풀지 않아도
    // 사람 크기에서는 차이가 눈에 띄지 않는다.
    const bodyHeight = CHARACTER.eyeHeight - 2;
    let bodyHit = null;
    for (const t of [0.25, 0.6, 0.95]) {
      _bodyCenter.set(targetHead.x, footY + BODY_HITBOX_RADIUS + bodyHeight * t, targetHead.z);
      const d = this._raySphere(from, _dir, _bodyCenter, BODY_HITBOX_RADIUS);
      if (d != null && (bodyHit == null || d < bodyHit)) bodyHit = d;
    }

    let best = null;
    if (headHit != null && headHit <= range && headHit < wallDist) best = { head: true, distance: headHit };
    if (bodyHit != null && bodyHit <= range && bodyHit < wallDist) {
      if (!best || bodyHit < best.distance) best = { head: false, distance: bodyHit };
    }
    return best;
  }

  // 광선 ↔ 구 교차 — 맞으면 눈에서의 거리, 안 맞으면 null. 뒤쪽(음수)은 안 맞은 것으로 본다.
  _raySphere(from, dir, center, radius) {
    _toCenter.subVectors(center, from);
    const along = _toCenter.dot(dir);
    if (along < 0) return null;
    const perpSq = _toCenter.lengthSq() - along * along;
    const rSq = radius * radius;
    if (perpSq > rSq) return null;
    const back = Math.sqrt(rSq - perpSq);
    const near = along - back;
    return near >= 0 ? near : along + back;
  }
}
