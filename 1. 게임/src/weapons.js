// 무기 동작 로직: 사격/재장전/특수공격 타이밍과 탄약을 관리한다.
// 실제 히트 판정(레이캐스트)은 main.js가 담당하고, 여기서는 데미지 수치와
// 쿨다운/탄약 상태만 계산해 돌려준다.

export function createWeapon(def) {
  const state = {
    ammo: def.maxAmmo ?? 0,
    reloading: false,
    reloadTimer: 0,
    fireTimer: 0,
    specialTimer: 0,
    specialShotsLeft: 0,
  };

  function resetAmmo() {
    state.ammo = def.maxAmmo ?? 0;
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
    let mult = 1;
    if (state.specialShotsLeft > 0) {
      mult = def.special?.multiplier ?? 1;
      state.specialShotsLeft--;
    }
    return { body: def.bodyDamage * mult, head: def.headDamage * mult };
  }

  function fire() {
    if (!canFire()) return null;
    state.fireTimer = def.fireDelay;
    if (!def.melee) state.ammo--;
    return damageFor();
  }

  function startReload() {
    if (def.melee) return;
    if (state.reloading) return;
    if (state.ammo >= def.maxAmmo) return;
    state.reloading = true;
    state.reloadTimer = def.reloadTime;
  }

  // 라이플: 다음 N발 데미지 2배 버프를 걸어두기만 하고, 실제 발사는
  // 이후 일반 fire() 호출(좌클릭)에서 소비된다 — null 반환.
  // 핸드건: "한번에 5발이 나간다"는 즉시 연사이므로 이 자리에서 바로
  // 5발치 데미지를 계산해 배열로 반환한다 — main.js가 각각 레이캐스트한다.
  function useSpecial() {
    if (state.specialTimer > 0) return null;

    if (def.id === "assaultRifle" && def.special) {
      state.specialTimer = def.special.cooldown;
      state.specialShotsLeft = def.special.shotsBoosted;
      return null;
    }

    if (def.id === "handgun" && def.special) {
      if (state.reloading || state.ammo <= 0) return null;
      state.specialTimer = def.special.cooldown;
      const shotsToFire = Math.min(def.special.burstShots, state.ammo);
      state.ammo -= shotsToFire;
      state.fireTimer = def.fireDelay;
      const shots = [];
      for (let i = 0; i < shotsToFire; i++) {
        shots.push({ body: def.bodyDamage, head: def.headDamage });
      }
      return shots;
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
