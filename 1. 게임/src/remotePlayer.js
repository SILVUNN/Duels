// 실시간 1v1/2v2/3v3 대전(사용자 요청 — "2대2 및 3대3도 추가해줘") 상대·팀원의 시각적
// 대역(proxy) — bot.js와 같은 최소 인터페이스(hp, alive, group.position, hittables,
// eyePosition, spawnAt, update)를 구현하되, AI 대신 네트워크로 받은 위치/회전을 매 프레임
// 보간(lerp)한다. username은 main.js가 생성 직후 붙여 주는 식별자다 — 서버가 상태/히트/
// 사망 메시지에 실어 보내는 username으로 "여러 상대·팀원 중 이 메시지가 누구 얘기인지"를
// 찾는 데 쓴다(2v2/3v3부터는 상대가 한 명이 아니라 이게 꼭 필요하다).
//
// hp/alive는 오직 상대가 스스로 보고한 네트워크 메시지(applyNetworkState/reportDeath)로만
// 바뀐다 — 내 히트스캔이 직접 깎지 않는다. 판정 권위는 항상 "자기 자신"에게 있다는 설계
// 결정이다(2. 개발/3. 서버 기술 선택.md "판정 권위 모델" 참고). 그래서 main.js는 적을
// 맞혔을 때 이 클래스의 메서드를 부르는 대신 multiplayer.sendHit()으로 그 적에게만 알리기만 한다.

import * as THREE from "three";
import { CHARACTER, SKINS, COSMETICS } from "./config.js";
import { createHumanoidBody } from "./humanoid.js";

const _eye = new THREE.Vector3();

export class RemotePlayer {
  // 옷 색은 실제 팀 색이다 — main.js가 그 사람의 팀(파랑·빨강)에 맞춰 넘긴다(위쪽 점수판과 같은 색).
  // 기본값은 색을 안 넘기는 호출을 위한 것이다. ally면 머리 위에 팀 색 표식을 띄운다 — 꾸미기 위옷을 입으면 옷이 팀 색이
  // 아니게 되므로(0. 설계/15. 꾸미기.md "팀 구분"), 팀원은 이 표식으로 알아본다.
  constructor(scene, { bodyColor = 0xaa3355, ally = false } = {}) {
    // bot.js와 같은 사람형 모델(humanoid.js)을 쓰되, 색만 달리해 봇과 구분한다.
    const humanoid = createHumanoidBody({ bodyColor });
    this._humanoid = humanoid;
    this.group = humanoid.group;
    this.bodyMesh = humanoid.bodyMesh;
    this.headMesh = humanoid.headMesh;
    this.group.visible = false; // spawnAt으로 첫 위치가 잡히기 전까진 숨긴다
    if (ally) this.group.add(allyMarker(bodyColor));
    this._outfitKey = "";

    scene.add(this.group);

    this.username = null; // main.js가 생성 직후 채운다
    this.hp = CHARACTER.maxHP;
    this.alive = true;
    this.deathAt = null; // 죽은 서버 시각(ms) — death 메시지에 서버가 붙여 준다. 동시 사망 판정(round.js)

    this._targetPos = new THREE.Vector3();
    this._targetRotY = 0;
    this._rotX = 0;
    this.weaponId = null; // 지금 든 무기와 스킨 — 상대가 위치 보고로 알려 준다
    this.skinId = null;
    this._shots = null; // 지금까지 쏜 횟수(위치 보고의 f)
    this.flameUntil = 0; // 화염방사기를 쏘는 중이면 이 시각까지 불꽃이 나간다(main.js)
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
    this._targetPos.copy(this.group.position);
    this.group.visible = true;
    this.hp = CHARACTER.maxHP;
    this.alive = true;
    this.deathAt = null;
  }

  // 서버에서 릴레이된 상대의 자기보고(15Hz)를 보간 목표로 반영한다.
  applyNetworkState({ pos, rotY, rotX, hp, alive, w, sk, cs }) {
    if (Array.isArray(pos)) this._targetPos.set(pos[0], pos[1], pos[2]);
    if (typeof rotY === "number") this._targetRotY = rotY;
    if (typeof rotX === "number") this._rotX = rotX;
    if (typeof w === "string") this._setWeapon(w, sk);
    if (Array.isArray(cs)) this._setOutfit(cs);
    if (typeof hp === "number") this.hp = hp;
    if (typeof alive === "boolean" && alive !== this.alive) {
      this.alive = alive;
      this.group.visible = alive;
    }
  }

  // 상대가 보낸 스킨 id는 믿지 않는다 — 그 무기의 진짜 스킨일 때만 입힌다.
  _setWeapon(weaponId, skinId) {
    const skin = SKINS.find((s) => s.id === skinId && s.weaponId === weaponId)?.id ?? null;
    if (weaponId === this.weaponId && skin === this.skinId) return;
    this.weaponId = weaponId;
    this.skinId = skin;
    this._humanoid.setGunModel(weaponId, skin);
  }

  // 꾸미기 [얼굴, 위옷, 바지] — 스킨처럼 믿지 않고, 그 부위의 진짜 아이템일 때만 입힌다. 바뀌었을 때만 갈아입힌다.
  _setOutfit(cs) {
    const pick = (id, slot) => (COSMETICS.some((c) => c.id === id && c.slot === slot) ? id : null);
    const outfit = { face: pick(cs[0], "face"), top: pick(cs[1], "top"), pants: pick(cs[2], "pants") };
    const key = `${outfit.face}|${outfit.top}|${outfit.pants}`;
    if (key === this._outfitKey) return;
    this._outfitKey = key;
    this._humanoid.setOutfit(outfit);
  }

  // 위치 보고의 발사 번호로 "이번 보고까지 새로 쏜 횟수"를 센다. 라운드가 바뀌면 번호가 0으로 돌아간다.
  noteShots(total) {
    if (typeof total !== "number") return 0;
    const fresh = this._shots == null ? 0 : Math.max(0, total - this._shots);
    this._shots = total;
    return this.alive ? fresh : 0;
  }

  kick() {
    this._humanoid.kick();
  }

  muzzlePosition(out) {
    return this._humanoid.muzzleWorldPosition(out);
  }

  // 상대가 보는 방향(단위 벡터) — 불꽃·물줄기가 나가는 쪽이다.
  lookDirection(out) {
    const cos = Math.cos(this._rotX);
    return out.set(-Math.sin(this._targetRotY) * cos, Math.sin(this._rotX), -Math.cos(this._targetRotY) * cos);
  }

  // death 메시지(즉시 이벤트) 수신 시 — 다음 state 틱을 기다리지 않고 바로 반영한다.
  // at은 서버가 정한 사망 시각(ms)이다.
  reportDeath(at) {
    this.hp = 0;
    this.alive = false;
    this.group.visible = false;
    if (typeof at === "number") this.deathAt = at;
  }

  update(dt) {
    if (!this.alive) return;
    this._humanoid.update(dt);
    const t = Math.min(1, dt * 12);
    this.group.position.lerp(this._targetPos, t);
    this.group.rotation.y += (this._targetRotY - this.group.rotation.y) * t;
  }
}

// 팀원 표식 — 머리 위의 작은 팀 색 마름모. 벽 너머에서도 보인다(팀원 위치는 숨길 이유가 없다).
let _markerTex = null;
function allyMarker(color) {
  if (!_markerTex) {
    const c = document.createElement("canvas");
    c.width = c.height = 64;
    const g = c.getContext("2d");
    g.translate(32, 32);
    g.rotate(Math.PI / 4);
    g.fillStyle = "#ffffff";
    g.fillRect(-15, -15, 30, 30);
    g.strokeStyle = "rgba(0,0,0,0.55)";
    g.lineWidth = 4;
    g.strokeRect(-15, -15, 30, 30);
    _markerTex = new THREE.CanvasTexture(c);
    _markerTex.colorSpace = THREE.SRGBColorSpace;
  }
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: _markerTex, color, depthTest: false, transparent: true, opacity: 0.9 }));
  sprite.scale.set(0.55, 0.55, 1);
  sprite.position.y = CHARACTER.eyeHeight + 1.5;
  sprite.renderOrder = 10;
  return sprite;
}
