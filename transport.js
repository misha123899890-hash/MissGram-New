import * as THREE from 'three';

export const TROLLEYBUSES = [
  { name: '1', color: 0x2a7de1, points: [[0,-40],[0,-120],[60,-120],[60,-40]], stopAt: [1,2], stopTime: 3.5, speed: 8 },
  { name: '2', color: 0x2a7de1, points: [[-60,0],[-60,-100],[-120,-100],[-120,0]], stopAt: [1], stopTime: 3.5, speed: 7 },
  { name: '3', color: 0x2a7de1, points: [[40,40],[40,-40],[100,-40],[100,40]], stopAt: [1,2], stopTime: 3.5, speed: 8 },
  { name: '6', color: 0x2a7de1, points: [[-40,40],[-40,-40],[-100,-40],[-100,40]], stopAt: [1,2], stopTime: 3.5, speed: 9 },
  { name: '10', color: 0x2a7de1, points: [[0,60],[80,60],[80,0],[0,0]], stopAt: [1], stopTime: 3.5, speed: 7 }
];

export const BUSES = [
  { name: '112д', color: 0xd94b2a, points: [[20,20],[20,-40],[80,-40],[80,20]], stopAt: [1,2], stopTime: 3.5, speed: 9 },
  { name: '4', color: 0xd94b2a, points: [[-20,20],[-20,-40],[-80,-40],[-80,20]], stopAt: [1], stopTime: 3.5, speed: 8 },
  { name: '5', color: 0xd94b2a, points: [[60,60],[60,0],[120,0],[120,60]], stopAt: [1,2], stopTime: 3.5, speed: 9 },
  { name: '12', color: 0xd94b2a, points: [[-60,60],[-60,0],[-120,0],[-120,60]], stopAt: [1], stopTime: 3.5, speed: 8 },
  { name: '53', color: 0xd94b2a, points: [[0,-80],[80,-80],[80,-140],[0,-140]], stopAt: [1,2], stopTime: 3.5, speed: 10 }
];

export class Vehicle {
  constructor(scene, route, type) {
    this.scene = scene;
    this.route = route;
    this.type = type; // 'trolleybus' | 'bus'
    this.mesh = this.build(route, type);
    scene.add(this.mesh);

    this.segment = 0;
    this.t = 0;
    this.waiting = false;
    this.stopped = 0;
    this.direction = 1;
    this.speed = route.speed;

    const p0 = route.points[0];
    this.mesh.position.set(p0[0], 0, p0[1]);
  }

  build(route, type) {
    const g = new THREE.Group();
    const isBus = type === 'bus';
    const len = isBus ? 9 : 10;

    const body = new THREE.Mesh(
      new THREE.BoxGeometry(2.4, 2.8, len),
      new THREE.MeshStandardMaterial({ color: route.color })
    );
    body.position.y = 1.8;
    g.add(body);

    const win = new THREE.Mesh(
      new THREE.BoxGeometry(2.42, 1.0, len * 0.85),
      new THREE.MeshStandardMaterial({ color: 0x1a2a3a, emissive: 0x0a1a2a })
    );
    win.position.y = 2.1;
    g.add(win);

    // Колёса
    const wheelGeo = new THREE.CylinderGeometry(0.5, 0.5, 0.3, 12);
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x111111 });
    [[-1.2, 0.5, 2.5], [1.2, 0.5, 2.5], [-1.2, 0.5, -2.5], [1.2, 0.5, -2.5]]
      .forEach(([x, y, z]) => {
        const w = new THREE.Mesh(wheelGeo, wheelMat);
        w.rotation.z = Math.PI / 2;
        w.position.set(x, y, z);
        g.add(w);
      });

    return g;
  }

  update(dt) {
    const pts = this.route.points;
    if (this.waiting) {
      this.stopped += dt;
      if (this.stopped >= this.route.stopTime) {
        this.waiting = false;
        this.stopped = 0;
      }
      return;
    }
    const from = pts[this.segment];
    const toIdx = this.segment + this.direction;
    if (toIdx < 0 || toIdx >= pts.length) {
      this.direction *= -1;
      return;
    }
    const to = pts[toIdx];
    const dx = to[0] - from[0], dz = to[1] - from[1];
    const len = Math.hypot(dx, dz) || 1;

    this.t += (this.speed * dt) / len;
    if (this.t >= 1) {
      this.t = 0;
      this.segment = toIdx;
      if (this.route.stopAt.includes(this.segment)) this.waiting = true;
      return;
    }
    const x = from[0] + dx * this.t;
    const z = from[1] + dz * this.t;
    this.mesh.position.set(x, 0, z);
    this.mesh.rotation.y = Math.atan2(dx * this.direction, dz * this.direction);
  }
}
