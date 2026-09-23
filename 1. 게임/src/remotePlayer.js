// 실시간 1v1 대전 상대의 시각적 대역(proxy) — bot.js와 같은 최소 인터페이스(hp, alive,
// group.position, hittables, eyePosition, spawnAt, update)를 구현하되, AI 대신 네트워크로
// 받은 위치/회전을 매 프레임 보간(lerp)한다.
//
// hp/alive는 오직 상대가 스스로 보고한 네트워크 메시지(applyNetworkState/reportDeath)로만
// 바뀐다 — 내 히트스캔이 직접 깎지 않는다. 판정 권위는 항상 "자기 자신"에게 있다는 설계
// 결정이다(2. 개발/3. 서버 기술 선택.md "판정 권위 모델" 참고). 그래서 main.js는 상대를
// 맞혔을 때 이 클래스의 메서드를 부르는 대신 multiplayer.sendHit()으로 상대에게 알리기만 한다.

import * as THREE from "three";
import { CHARACTER } from "./config.js";
import { createHumanoidBody } from "./humanoid.js";

const _eye = new THREE.Vector3();

export class RemotePlayer {
  constructor(scene) {
    // bot.js와 같은 사람형 모델(humanoid.js)을 쓰되, 색만 달리해 봇과 구분한다.
    const humanoid = createHumanoidBody({ bodyColor: 0xaa3355 });
    this._humanoid = humanoid;
    this.group = humanoid.group;
    this.bodyMesh = humanoid.bodyMesh;
    this.headMesh = humanoid.headMesh;
    this.group.visible = false; // spawnAt으로 첫 위치가 잡히기 전까진 숨긴다

    scene.add(this.group);

    this.hp = CHARACTER.maxHP;
    this.alive = true;

    this._targetPos = new THREE.Vector3();
    this._targetRotY = 0;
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
  }

  // 서버에서 릴레이된 상대의 자기보고(15Hz)를 보간 목표로 반영한다.
  applyNetworkState({ pos, rotY, hp, alive }) {
    if (Array.isArray(pos)) this._targetPos.set(pos[0], pos[1], pos[2]);
    if (typeof rotY === "number") this._targetRotY = rotY;
    if (typeof hp === "number") this.hp = hp;
    if (typeof alive === "boolean" && alive !== this.alive) {
      this.alive = alive;
      this.group.visible = alive;
    }
  }

  // death 메시지(즉시 이벤트) 수신 시 — 다음 state 틱을 기다리지 않고 바로 반영한다.
  reportDeath() {
    this.hp = 0;
    this.alive = false;
    this.group.visible = false;
  }

  update(dt) {
    if (!this.alive) return;
    this._humanoid.update(dt);
    const t = Math.min(1, dt * 12);
    this.group.position.lerp(this._targetPos, t);
    this.group.rotation.y += (this._targetRotY - this.group.rotation.y) * t;
  }
}
