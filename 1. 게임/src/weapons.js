// 무기 동작 로직: 사격/재장전/특수공격 타이밍과 탄약을 관리한다.
// 실제 히트 판정(레이캐스트)은 main.js가 담당하고, 여기서는 데미지 수치와
// 쿨다운/탄약 상태만 계산해 돌려준다.
//
// fire()/useSpecial()의 반환값은 아래 중 하나다.
// - null                 : 지금은 쓸 수 없음 (딜레이/쿨다운/탄약 없음)
// - [{body, head}, ...]  : 그 자리에서 판정할 사격/근접 타격 목록 (main.js가 각각 판정한다)
// - { heal: n }          : 자기 자신을 n만큼 치유 (메디킷)
// - { throw: true }      : 투척물 하나를 던진다 (수류탄 — 실제 비행/폭발은 main.js가 처리)

export function createWeapon(def) {
  const state = {
    ammo: def.reloadChunk ?? def.maxAmmo ?? 0,
    reloading: false,
    reloadTimer: 0,
    fireTimer: 0,
    specialTimer: 0,
    specialShotsLeft: 0,
  };

  // 라운드 시작 시엔 총 탄창(maxAmmo)을 다 채우지 않고 "한 번에 장전되는 발의 수"
  // (reloadChunk)만큼만 들고 시작한다 — 나머지는 재장전으로 채워야 한다
  // (예: 돌격소총 총 탄창 60발 중 처음엔 20발, 재장전마다 20발씩 추가).
  function resetAmmo() {
    state.ammo = def.reloadChunk ?? def.maxAmmo ?? 0;
    state.reloading = false;
    state.reloadTimer = 0;
    state.fireTimer = 0;
    state.specialTimer = 0;
    state.specialShotsLeft = 0;
  }

  function canFire() {
    if (state.fireTimer > 0) return false;
    if (def.melee) return true;
    return !state.reloading && state.ammo > 0;
  }

  function damageFor() {
    let bodyMult = 1;
    let headMult = 1;
    if (state.specialShotsLeft > 0) {
      const sp = def.special;
      bodyMult = sp?.multiplier ?? 1;
      headMult = sp?.excludeHeadshot ? 1 : bodyMult;
      state.specialShotsLeft--;
    }
    return { body: def.bodyDamage * bodyMult, head: def.headDamage * headMult };
  }

  function fire() {
    if (!canFire()) return null;
    state.fireTimer = def.fireDelay;

    if (def.heal) {
      state.ammo--;
      return { heal: def.quickHeal };
    }

    if (def.throwable) {
      state.ammo--;
      return { throw: true };
    }

    if (def.melee) return [damageFor()];

    // pelletsPerShot이 없는 무기는 기존과 동일하게 1발씩 나간다.
    const pellets = Math.min(def.pelletsPerShot ?? 1, state.ammo);
    state.ammo -= pellets;
    const shots = [];
    for (let i = 0; i < pellets; i++) shots.push(damageFor());
    return shots;
  }

  function startReload() {
    if (def.melee || def.heal || def.throwable) return; // 재장전 개념이 없다
    if (state.reloading) return;
    if (state.ammo >= def.maxAmmo) return;
    state.reloading = true;
    state.reloadTimer = def.reloadTime;
  }

  // 메디킷의 "섬세한 치유"는 특수공격 자리를 빌려 쓴다 — 빠른/섬세한 치유는
  // 같은 1회 충전을 공유한다(1라운드당 일회용).
  // 그 외 무기는 def.special의 방식(즉시 연사 / 다음 N발 버프)에 따라 분기한다.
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

    if (sp.instantShots) {
      if (state.reloading || state.ammo <= 0) return null;
      state.specialTimer = sp.cooldown;
      const shotsToFire = Math.min(sp.instantShots, state.ammo);
      state.ammo -= shotsToFire;
      state.fireTimer = def.fireDelay;
      const shots = [];
      for (let i = 0; i < shotsToFire; i++) {
        shots.push({ body: def.bodyDamage, head: def.headDamage });
      }
      return shots;
    }

    if (sp.shotsBoosted) {
      state.specialTimer = sp.cooldown;
      state.specialShotsLeft = sp.shotsBoosted;
      return null;
    }

    return null;
  }

  function update(dt) {
    if (state.fireTimer > 0) state.fireTimer -= dt;
    if (state.specialTimer > 0) state.specialTimer -= dt;
    if (state.reloading) {
      state.reloadTimer -= dt;
      if (state.reloadTimer <= 0) {
        state.ammo = Math.min(def.maxAmmo, state.ammo + def.reloadChunk);
        state.reloading = false;
      }
    }
  }

  return {
    def,
    get ammo() { return state.ammo; },
    get reloading() { return state.reloading; },
    get specialReady() { return state.specialTimer <= 0; },
    fire,
    startReload,
    useSpecial,
    update,
    resetAmmo,
  };
}
