import * as THREE from 'three';

export class Player {
  constructor(scene, colliders) {
    this.scene = scene;
    this.colliders = colliders;
    this.pos = new THREE.Vector3(0, 1.7, 20);
    this.yaw = 0;
    this.pitch = 0;
    this.speed = 6;
    this.moveX = 0;
    this.moveY = 0;
    this.attached = null;
    this.attachOffset = new THREE.Vector3();
    this.climbing = false;
    this.maskOn = false;
    this.flash = false;
    this.onGround = true;
    this.vy = 0;
  }

  look(dx, dy) {
    this.yaw -= dx * 0.004;
    this.pitch -= dy * 0.004;
    this.pitch = Math.max(-Math.PI / 2 + 0.05, Math.min(Math.PI / 2 - 0.05, this.pitch));
  }

  update(dt) {
    // Зацеп — едем с транспортом
    if (this.attached) {
      const wp = new THREE.Vector3();
      this.attached.mesh.getWorldPosition(wp);
      this.pos.copy(wp).add(this.attachOffset);
      this.pos.y += 2.4;
      return;
    }

    const forward = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    const right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));

    // Лазание
    if (this.climbing) {
      const wall = this.colliders.wallInFront(this.pos, forward);
      if (wall) {
        const up = this.moveY;
        this.pos.y += up * 3 * dt;
        this.pos.y = Math.max(0.5, this.pos.y);
        // Не даём пройти сквозь стену
        const tryPos = this.pos.clone().addScaledVector(forward, -0.2);
        if (this.colliders.isFree(tryPos)) this.pos.copy(tryPos);
        return;
      } else {
        this.climbing = false;
      }
    }

    // Обычная ходьба
    const next = this.pos.clone();
    next.addScaledVector(forward, this.moveY * this.speed * dt);
    next.addScaledVector(right, this.moveX * this.speed * dt);
    next.y = this.pos.y;

    // Горизонтальные коллизии
    if (this.colliders.isFree(next)) {
      this.pos.x = next.x;
      this.pos.z = next.z;
    } else {
      // Пробуем по отдельным осям
      const nx = this.pos.clone(); nx.addScaledVector(forward, this.moveY * this.speed * dt);
      if (this.colliders.isFree(nx)) { this.pos.x = nx.x; this.pos.z = nx.z; }
      const nz = this.pos.clone(); nz.addScaledVector(right, this.moveX * this.speed * dt);
      if (this.colliders.isFree(nz)) { this.pos.x = nz.x; this.pos.z = nz.z; }
    }

    // Гравитация и крыши
    const groundY = this.colliders.groundAt(this.pos.x, this.pos.z, this.pos.y);
    const targetY = groundY + 1.7;
    if (this.pos.y > targetY + 0.1) {
      this.vy -= 20 * dt;
      this.pos.y += this.vy * dt;
      if (this.pos.y <= targetY) { this.pos.y = targetY; this.vy = 0; }
    } else {
      this.pos.y = targetY;
      this.vy = 0;
    }
  }

  applyToCamera(camera) {
    camera.position.copy(this.pos);
    camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
  }
}
