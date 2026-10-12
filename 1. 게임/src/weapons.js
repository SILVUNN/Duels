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
// - { place: true }      : 자기 발 밑에 설치물을 놓는다(C4). main.js가 placeC4()로 옮긴다.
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
  };

  // 라운드 시작 시엔 탄창(reloadChunk)만 꽉 채우고 시작하고, 나머지(maxAmmo - reloadChunk)는
  // 예비 탄약으로 따로 들고 시작한다 (예: 돌격소총 탄창 20발 + 예비 탄약 40발 = 총 60발).
  function resetAmmo() {
    state.ammo = def.reloadChunk ?? def.maxAmmo ?? 0;
    state.reserveAmmo = def.reloadChunk != null ? Math.max(0, (def.maxAmmo ?? 0) - def.reloadChunk) : 0;
    state.reloading = false;
    state.reloadTimer = 0;
    state.fireTimer = 0;
    state.specialTimer = 0;
    state.burstIndex = 0;
    state.regenTimer = 0;
  }

  function canFire() {
    if (state.fireTimer > 0) return false;
    // 워혼·C4처럼 탄약/재장전 없이 대기시간(fireDelay)만으로 가지는 무제한 사용 유틸리티.
    if (def.melee || def.speedBoost || def.placeable) return true;
    return !state.reloading && state.ammo > 0;
  }

  function damageFor() {
    return { body: def.bodyDamage, head: def.headDamage };
  }

  function fire() {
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

    // C4(사용자 확정 — "C4는 3번 슬롯 무기야") — 던지는 게 아니라 자기 발 밑에 놓는다.
    // 탄약이 없고 재사용 대기시간(fireDelay 15초)만으로 제한되는 점은 워혼과 같다.
    if (def.placeable) {
      state.fireTimer = def.fireDelay;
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
    // pelletsPerShot이 있으면(스프레이) 트리거 한 번에 여러 발이 한꺼번에 나간다 —
    // 없는 일반 무기는 1발씩 나간다.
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
    // autoRegen(화염방사기)은 안 쏘고 있으면 자동으로 채워져서 수동 재장전 개념이 없다.
    if (def.melee || def.heal || def.throwable || def.autoRegen || def.speedBoost) return;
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
  }

  return {
    def,
    get ammo() { return state.ammo; },
    get reserveAmmo() { return state.reserveAmmo; },
    get reloading() { return state.reloading; },
    // 재장전 진행률(0~1) — 뷰모델이 "내려갔다 잠깐 멈췄다 올라오는" 재장전 모션을
    // 실제 reloadTime 길이에 맞춰 그릴 때 쓴다. 재장전 중이 아니면 0.
    get reloadProgress() {
      if (!state.reloading) return 0;
      return 1 - Math.max(0, state.reloadTimer) / (def.reloadTime || 1);
    },
    get specialReady() { return state.specialTimer <= 0; },
    // 점사(burstCount) 무기가 아직 점사 중간(따따딱 도중)인지 — true면 main.js가 마우스를
    // 떼도 남은 발이 자동으로 마저 나가게 계속 fire()를 불러 준다.
    get midBurst() { return state.burstIndex > 0; },
    fire,
    startReload,
    useSpecial,
    update,
    resetAmmo,
  };
}
