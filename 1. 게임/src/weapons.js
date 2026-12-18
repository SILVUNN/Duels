// 무기 동작 로직: 사격/재장전/특수공격 타이밍과 탄약을 관리한다.
// 실제 히트 판정(레이캐스트)은 main.js가 담당하고, 여기서는 데미지 수치와
// 쿨다운/탄약 상태만 계산해 돌려준다.
//
// fire()/useSpecial()의 반환값은 아래 중 하나다.
// - null                 : 지금은 쓸 수 없음 (딜레이/쿨다운/탄약 없음)
// - [{body, head}, ...]  : 그 자리에서 판정할 사격/근접 타격 목록 (main.js가 각각 판정한다)
// - { heal: n }          : 자기 자신을 n만큼 치유 (메디킷)
// - { throw: true, count? } : 투척물/발사체를 만든다 (수류탄은 count 없이 1개, RPG는
//   def.projectile이 true라 count까지 함께 넘어온다 — 실제 비행/폭발 판정은 main.js가 처리한다)
// - { speedBoost: { amount, duration } } : 자기 자신의 이동속도를 duration초 동안 amount만큼
//   올린다(워혼). main.js가 player.applySpeedBoost(amount, duration)으로 옮긴다.
// - { dash: n }          : 자기 자신을 조준 방향(쳐다보는 곳)으로 n 세기만큼 튀어 나가게
//   한다(낫의 "이동기" 특수공격, 사용자 확정). main.js가 카메라 방향을 구해
//   player.applyDash(n, direction)으로 옮긴다.
// - { place: true }      : 자기 발 밑에 지뢰를 놓는다(예전 C4). main.js가 placeC4()로 옮긴다. 바늘(def.surfacePlace)은
//                          조준한 면에 붙인다 — main.js가 placeNeedle()로 옮긴다.
//
// 활(def.chargeStages)만 **발사 방식 자체가 다르다**: 트리거를 누르는 동안 "당기고"
// (startCharge/update), 떼는 순간 발사된다(releaseCharge) — 다른 무기처럼 fire()로 쏘지
// 않는다. 당긴 시간이 길수록 높은 단계의 데미지가 나간다(0. 설계/5. 아이템/총기류/
// 1. 1번 슬롯 (메인무기).md "활"). 그래서 활은 fire()를 부르면 아무 일도 하지 않고 null을
// 돌려준다 — main.js가 입력 종류(누름/뗌)로 갈라 불러야 한다.
//
// 1번 슬롯(메인무기) 총들과 핸드건(2번 슬롯)의 특수공격("다음 N발 배수 데미지"/"즉시 연사"/
// "한발 대신 두발"/"일시 무적")은 전부 사용자 확정으로 제거했다(0. 설계/5. 아이템/총기류/
// 1. 1번 슬롯 (메인무기).md "특수공격 제거") — 그 특수공격들이 쓰던 instantShots/
// shotsBoosted/doubleShotCount/invincibleDuration 분기와 관련 상태도 함께 지웠다. 3번
// 슬롯 낫의 dashStrength(이동기)만 예외다 — 전투 버프가 아니라 이동 수단이라 그대로 둔다.

// reloadChunk = 탄창 용량(한 번에 들고 쏠 수 있는 최대 발 수), maxAmmo = 탄창+예비 탄약을
// 합친 총 소지량. 예비 탄약(maxAmmo - reloadChunk)이 바닥나면 탄창이 안 찼어도 더 이상
// 재장전할 수 없다 — 일반적인 FPS 탄창/예비탄약 모델 (사용자 확인 완료, 설계 결정).
export function createWeapon(def) {
  const state = {
    ammo: def.reloadChunk ?? def.maxAmmo ?? 0,
    reserveAmmo: def.reloadChunk != null ? Math.max(0, (def.maxAmmo ?? 0) - def.reloadChunk) : 0,
    reloading: false,
    reloadTimer: 0,
    fireTimer: 0,
    specialTimer: 0,
    burstIndex: 0, // burstCount 무기 전용 — 지금 점사 안에서 몇 발째인지(0이면 새 점사 시작)
    regenTimer: 0, // autoRegen 무기(화염방사기) 전용 — 안 쏘고 있을 때만 흐르는 회복 타이머
    charging: false, // 활(chargeStages) 전용 — 지금 시위를 당기고 있나
    chargeTime: 0, // 당긴 시간(초). 단계는 이 값으로 정해진다(chargeStageAt)
  };

  // 라운드 시작 시엔 탄창(reloadChunk)만 꽉 채우고 시작하고, 나머지(maxAmmo - reloadChunk)는
  // 예비 탄약으로 따로 들고 시작한다 (예: 돌격소총 탄창 20발 + 예비 탄약 40발 = 총 60발).
  // keepMatchAmmo — 매치 안에서 다음 라운드로 넘어갈 때(src/main.js의 respawnPlayer). 바늘(def.ammoPerMatch)처럼 개수가 매치 동안
  // 이어지는 무기는 그때 다시 채우지 않는다(사용자 확정 — "개수도 라운드가 새로 시작될때마다 초기화 되지 않는다"). 새 매치 · 로비 ·
  // 사격장에서는 채운다.
  function resetAmmo({ keepMatchAmmo = false } = {}) {
    if (!(def.ammoPerMatch && keepMatchAmmo)) {
      state.ammo = def.reloadChunk ?? def.maxAmmo ?? 0;
      state.reserveAmmo = def.reloadChunk != null ? Math.max(0, (def.maxAmmo ?? 0) - def.reloadChunk) : 0;
    }
    state.reloading = false;
    state.reloadTimer = 0;
    state.fireTimer = 0;
    state.specialTimer = 0;
    state.burstIndex = 0;
    state.regenTimer = 0;
    state.charging = false;
    state.chargeTime = 0;
  }

  // 탄만 다시 채운다(사격장 — 다 쓴 탄을 바로 채운다, src/main.js의 updateRangeExtras). resetAmmo와 달리 재사용 대기 시간 ·
  // 특수 동작 대기 · 당기는 중 · 점사 중은 건드리지 않는다 — 건드리면 대기 없이 연달아 써지고, 당기던 올가미가 매번 풀린다.
  function refillAmmo() {
    state.ammo = def.reloadChunk ?? def.maxAmmo ?? 0;
    state.reserveAmmo = def.reloadChunk != null ? Math.max(0, (def.maxAmmo ?? 0) - def.reloadChunk) : 0;
  }

  function canFire() {
    if (state.fireTimer > 0) return false;
    // 워혼 · 스토퍼처럼 탄약/재장전 없이 대기시간(fireDelay)만으로 가지는 무제한 사용 유틸리티.
    if (def.melee || def.speedBoost || def.rootSeconds) return true;
    // 지뢰는 라운드당 개수(maxAmmo)만큼만 깐다 — 재장전은 없다. 바늘은 매치 동안의 개수(ammoPerMatch)다.
    if (def.placeable) return state.ammo > 0;
    return !state.reloading && state.ammo > 0;
  }

  function damageFor() {
    return { body: def.bodyDamage, head: def.headDamage };
  }

  // ── 활: 충전 발사 (0. 설계/5. 아이템/총기류/1. 1번 슬롯 (메인무기).md "활") ──────────
  // 단계는 "그 시간 이상 당겼으면 그 단계"다. 표의 단계별 충전 시간(0단계 즉시 / 1단계
  // 0.5초 / 2단계 0.8초 / 3단계 1.3초)을 그대로 쓴다 — def.chargeStages가 [{time, body,
  // head}, ...] 꼴로 들고 있고, 뒤에서부터 찾아 "도달한 가장 높은 단계"를 고른다.
  function chargeStageAt(seconds) {
    const stages = def.chargeStages ?? [];
    for (let i = stages.length - 1; i >= 0; i--) {
      if (seconds >= stages[i].time) return i;
    }
    return 0;
  }

  // 트리거를 누른 순간. 쏠 수 없는 상태(재장전 중·탄약 없음·딜레이 중)면 당기지도 않는다 —
  // 당기는 동안 조준선이 좁아지는 등 화면 표시가 붙으므로, 못 쏠 때 당겨지면 거짓 정보가 된다.
  function startCharge() {
    if (!(def.chargeStages || def.windup) || state.charging) return false;
    if (!canFire()) return false;
    state.charging = true;
    state.chargeTime = 0;
    return true;
  }

  // 트리거를 뗀 순간 — 여기서 실제로 발사된다. 당긴 시간에 해당하는 단계의 데미지를
  // 돌려주고(main.js가 그 값으로 판정), 탄약 한 발과 발사 딜레이를 적용한다.
  function releaseCharge() {
    if (!(def.chargeStages || def.windup) || !state.charging) return null;
    const seconds = state.chargeTime;
    state.charging = false;
    state.chargeTime = 0;
    if (!canFire()) return null; // 겨누는 중에 탄약이 떨어졌거나 재장전이 시작된 경우

    // 수류탄(def.windup) — 세기가 변하지 않으므로 단계 계산 없이 그냥 던진다. 반환
    // 모양은 기존 투척물과 같은 { throw: true }라, main.js의 처리 경로를 그대로 탄다.
    // 스토퍼(def.rootSeconds)는 탄약 없이 대기 시간만으로 다시 던지므로 개수를 깎지 않는다.
    if (def.windup) {
      if (!def.rootSeconds) state.ammo--;
      state.fireTimer = def.fireDelay;
      return { throw: true };
    }

    const stage = def.chargeStages[chargeStageAt(seconds)];
    state.ammo--;
    state.fireTimer = def.fireDelay;
    // stage 번호를 함께 실어 보낸다 — 화면 표시(어느 단계로 쐈나)와 소리에 쓸 수 있다.
    return [{ body: stage.body, head: stage.head, chargeStage: chargeStageAt(seconds) }];
  }

  function cancelCharge() {
    state.charging = false;
    state.chargeTime = 0;
  }

  function fire() {
    // 활·수류탄은 누르는 동안 겨누고 떼는 순간 나간다 — fire()로는 아무 일도 하지 않는다
    // (main.js가 startCharge/releaseCharge를 부른다).
    //
    // 활은 당긴 시간이 데미지를 정하지만(chargeStages), 수류탄은 세기가 변하지 않는다
    // (def.windup) — 그래도 "떼는 순간 나간다"는 입력 구조는 같아서 같은 길을 쓴다.
    if (def.chargeStages || def.windup) return null;
    if (!canFire()) return null;

    if (def.heal) {
      state.fireTimer = def.fireDelay;
      state.ammo--;
      return { heal: def.quickHeal };
    }

    if (def.speedBoost) {
      state.fireTimer = def.fireDelay; // 다음 사용까지의 대기시간(30초)이 곧 fireDelay다
      return { speedBoost: def.speedBoost };
    }

    if (def.throwable) {
      state.fireTimer = def.fireDelay;
      state.ammo--;
      return { throw: true };
    }

    // 지뢰(예전 C4, 사용자 확정) — 던지는 게 아니라 자기 발 밑에 놓는다. 라운드당 개수만큼(maxAmmo)이고 재장전은 없다.
    if (def.placeable) {
      state.fireTimer = def.fireDelay;
      state.ammo--;
      return { place: true };
    }

    if (def.melee) {
      state.fireTimer = def.fireDelay;
      return [damageFor()];
    }

    // burstCount(점사): 트리거 한 번에 총알이 한꺼번에 나가는 게 아니라 "따따딱" 하고
    // 한 발씩 순서대로 나간다 — 매 프레임 fire()가 다시 불릴 때마다(누르고 있는 동안) 한
    // 발씩만 내보내되, 점사 도중엔 fireDelay보다 짧은 burstFireDelay로 다음 발을 빨리
    // 허용하고, 점사 마지막 발을 쏜 뒤에야 원래 fireDelay(점사 사이 대기)를 적용한다.
    if (def.burstCount > 1) {
      state.ammo--;
      state.burstIndex++;
      if (state.burstIndex >= def.burstCount) {
        state.burstIndex = 0;
        state.fireTimer = def.fireDelay;
      } else {
        state.fireTimer = def.burstFireDelay ?? def.fireDelay;
      }
      return [damageFor()];
    }

    state.fireTimer = def.fireDelay;
    // pelletsPerShot이 있으면 트리거 한 번에 여러 발이 한꺼번에 나간다 — 없는 일반 무기는 1발씩
    // 나간다. 스프레이가 쓰다가 위의 점사(따다다닥)로 바뀌어 지금은 쓰는 무기가 없다.
    let pellets = def.pelletsPerShot ?? 1;
    pellets = Math.min(pellets, state.ammo);
    state.ammo -= pellets;
    // 화염방사기(def.autoRegen)는 쏘는 동안은 회복이 멈춰야 한다 — 쏠 때마다 타이머를 리셋한다.
    if (def.autoRegen) state.regenTimer = 0;

    // RPG(def.projectile) 같은 발사체 무기는 그 자리에서 판정하지 않는다 — 실제로 날아가다
    // 상대나 바닥에 닿아야 터지므로, main.js가 몇 발(pellets)을 쏠지만 넘겨받아 투사체를
    // 만든다(수류탄의 { throw: true }와 같은 자리를 쓴다).
    if (def.projectile) {
      return { throw: true, count: pellets };
    }

    const shots = [];
    for (let i = 0; i < pellets; i++) {
      shots.push(damageFor());
    }
    return shots;
  }

  function startReload() {
    // 당기던 중에 R을 누르면 당기기는 취소된다(활) — 재장전과 동시에 당길 수는 없다.
    if (state.charging) cancelCharge();
    // autoRegen(화염방사기)은 안 쏘고 있으면 자동으로 채워져서 수동 재장전 개념이 없다.
    if (def.melee || def.heal || def.throwable || def.autoRegen || def.speedBoost || def.placeable) return;
    if (state.reloading) return;
    if (state.ammo >= def.reloadChunk) return; // 탄창이 이미 꽉 찼다
    if (state.reserveAmmo <= 0) return; // 채울 예비 탄약이 없다
    state.reloading = true;
    state.reloadTimer = def.reloadTime;
    state.burstIndex = 0; // 재장전하면 다음 사격은 항상 점사 처음부터 시작한다
  }

  // 메디킷의 "섬세한 치유"는 특수공격 자리를 빌려 쓴다 — 빠른/섬세한 치유는
  // 같은 1회 충전을 공유한다(1라운드당 일회용).
  // 그 외 무기는 def.special의 방식(지금은 낫의 이동기뿐)에 따라 분기한다 — 1번 슬롯 총들과
  // 핸드건의 특수공격은 전부 제거됐다(위 파일 상단 주석 참고).
  function useSpecial() {
    if (def.heal) {
      if (state.ammo <= 0) return null;
      // 섬세한 치유는 **붕대를 감는 시간(carefulHealTime, 5초)** 뒤에 들어온다(사용자 요청 —
      // "메디킷에서 붕대를 꺼내면서 감는 모션 (치유까지는 5초)"). 여기서는 시작만 알리고
      // 일회용 충전은 쓰지 않는다 — 다 감았을 때 main.js가 consumeHeal()로 쓴다. 중간에
      // 무기를 바꾸거나 죽으면 취소되고, 그때는 충전이 그대로 남는다.
      if (def.carefulHealTime) return { carefulHeal: { amount: def.carefulHeal, seconds: def.carefulHealTime } };
      state.ammo--;
      state.fireTimer = def.fireDelay;
      return { heal: def.carefulHeal };
    }

    if (!def.special) return null;
    if (state.specialTimer > 0) return null;

    const sp = def.special;

    // 낫: "쳐다보는 방향으로 대쉬"(사용자 확정) — 방향은 main.js가 카메라에서 구해 넘긴다.
    // 탄약과 무관한 순수 이동기라 여기서 바로 반환한다.
    if (sp.dashStrength) {
      state.specialTimer = sp.cooldown;
      return { dash: sp.dashStrength };
    }

    return null;
  }

  // 붕대를 다 감았을 때 — 충전을 쓰고 치유량을 돌려준다(남은 충전이 없으면 0).
  function consumeHeal() {
    if (!def.heal || state.ammo <= 0) return 0;
    state.ammo--;
    state.fireTimer = def.fireDelay;
    return def.carefulHeal;
  }

  // 들고 있지 않은 무기도 **대기 시간만은** 흐른다(player.js가 매 프레임 부른다). 예전엔
  // 손에 든 무기만 update()를 받아서, 워혼을 쓰고 총으로 바꾸면 워혼의 40초가 멈춰 있다가
  // 다시 들어야 흘렀다. 재장전은 여기서 진행하지 않는다 — 손에서 놓으면 멈추는 게 맞다.
  function tickCooldown(dt) {
    if (state.fireTimer > 0) state.fireTimer -= dt;
    if (state.specialTimer > 0) state.specialTimer -= dt;
  }

  function update(dt) {
    if (state.fireTimer > 0) state.fireTimer -= dt;
    if (state.specialTimer > 0) state.specialTimer -= dt;
    if (state.reloading) {
      state.reloadTimer -= dt;
      if (state.reloadTimer <= 0) {
        const needed = def.reloadChunk - state.ammo;
        const take = Math.min(needed, state.reserveAmmo);
        state.ammo += take;
        state.reserveAmmo -= take;
        state.reloading = false;
      }
    }
    // 화염방사기: 안 쏘고 있으면(fire()가 매번 리셋하는 regenTimer) 문서의 "3초마다 10씩
    // 오른다"를 그대로 반복한다 — regenAmount/regenInterval을 재사용해 R키 재장전 없이도
    // 자동으로 채워진다.
    if (def.autoRegen && state.ammo < def.maxAmmo) {
      state.regenTimer += dt;
      if (state.regenTimer >= def.regenInterval) {
        state.regenTimer -= def.regenInterval;
        state.ammo = Math.min(def.maxAmmo, state.ammo + def.regenAmount);
      }
    }

    // 활 — 당기고 있는 동안 시간을 센다. 최고 단계에 도달하면 더 세지지 않으므로 그 값에서
    // 멈춰 둔다(숫자가 끝없이 커지면 화면 표시 계산이 지저분해진다).
    if (state.charging) {
      const stages = def.chargeStages ?? [];
      // 수류탄은 단계가 없다 — 와인드업 시간까지만 세어 뷰모델 모션에 쓴다(세기는 그대로).
      const maxTime = stages.length ? stages[stages.length - 1].time : (def.throwWindup ?? 0.2);
      state.chargeTime = Math.min(maxTime, state.chargeTime + dt);
    }
  }

  return {
    def,
    get ammo() { return state.ammo; },
    get reserveAmmo() { return state.reserveAmmo; },
    get reloading() { return state.reloading; },
    // 이번 재장전으로 들어올 발 수 — 들어오는 만큼만 모션에 보여 주는 스킨이 쓴다(사용자 요청 — "장전하는 발의 수가
    // 3개라면 3개만 뜨게"). 탄과 예비탄은 재장전이 끝나는 순간에 바뀌므로 도중에는 이 값이 변하지 않는다.
    get reloadAmount() { return def.reloadChunk ? Math.min(def.reloadChunk - state.ammo, state.reserveAmmo) : 0; },
    // 재장전 진행률(0~1) — 뷰모델이 "내려갔다 잠깐 멈췄다 올라오는" 재장전 모션을
    // 실제 reloadTime 길이에 맞춰 그릴 때 쓴다. 재장전 중이 아니면 0.
    get reloadProgress() {
      if (!state.reloading) return 0;
      return 1 - Math.max(0, state.reloadTimer) / (def.reloadTime || 1);
    },
    get specialReady() { return state.specialTimer <= 0; },
    // 재사용 대기 시간(초) — HUD의 "남은 시간" 표시에 쓴다(사용자 요청 — "재사용 가능
    // 무기들은 얼마나 남았는지도 뜨게").
    get cooldownLeft() { return Math.max(0, state.fireTimer); },
    get specialCooldownLeft() { return Math.max(0, state.specialTimer); },
    // 점사(burstCount) 무기가 아직 점사 중간(따따딱 도중)인지 — true면 main.js가 마우스를
    // 떼도 남은 발이 자동으로 마저 나가게 계속 fire()를 불러 준다.
    get midBurst() { return state.burstIndex > 0; },
    // 활(충전 발사) — 화면 표시(조준선·게이지)와 입력 분기에 쓴다.
    get charging() { return state.charging; },
    get chargeTime() { return state.chargeTime; },
    get chargeStage() { return def.chargeStages ? chargeStageAt(state.chargeTime) : 0; },
    // 지금 당긴 정도(0~1) — 최고 단계 도달 시간 기준. 게이지 막대에 그대로 쓴다.
    get chargeRatio() {
      const stages = def.chargeStages ?? [];
      const maxTime = stages.length ? stages[stages.length - 1].time : (def.throwWindup ?? 0);
      return maxTime > 0 ? Math.min(1, state.chargeTime / maxTime) : 0;
    },
    fire,
    startCharge,
    releaseCharge,
    cancelCharge,
    startReload,
    useSpecial,
    consumeHeal,
    tickCooldown,
    update,
    resetAmmo,
    refillAmmo,
  };
}
