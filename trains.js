import * as THREE from 'three';

export const TRAINS = [
  { name: 'Сапсан', color: 0xdadde0, speed: 35, cars: 5, len: 26 },
  { name: 'Ласточка', color: 0xd8e2ea, speed: 30, cars: 5, len: 24 },
  { name: 'ЭД4М', color: 0x4a6f8a, speed: 22, cars: 6, len: 22 },
  { name: 'ЭП2Д', color: 0x7a8fa8, speed: 24, cars: 5, len: 22 },
  { name: 'ЭР9Т', color: 0x6a7a6a, speed: 20, cars: 6, len: 22 }
];

export class Train {
  constructor(scene, train, trackZ) {
    this.scene = scene;
    this.train = train;
    this.trackZ = trackZ;
    this.mesh = this.build(train);
    scene.add(this.mesh);

    // Рельсы
    const railMat = new THREE.MeshStandardMaterial({ color: 0x555555 });
    for (const off of [-1.2, 1.2]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(600, 0.15, 0.15), railMat);
      rail.position.set(0, 0.3, trackZ + off);
      scene.add(rail);
    }
    const sleepMat = new THREE.MeshStandardMaterial({ color: 0x3a2a1a });
    for (let x = -300; x < 300; x += 4) {
      const s = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.2, 3), sleepMat);
      s.position.set(x, 0.1, trackZ);
      scene.add(s);
    }

    this.x = -300;
    this.dir = 1;
    this.mesh.position.set(this.x, 0, trackZ);
  }

  build(train) {
    const g = new THREE.Group();
    const totalLen = train.cars * train.len;
    for (let i = 0; i < train.cars; i++) {
      const car = new THREE.Mesh(
        new THREE.BoxGeometry(train.len - 1, 3, 2.8),
        new THREE.MeshStandardMaterial({ color: train.color })
      );
      car.position.set(i * train.len, 2, 0);
      g.add(car);

      const win = new THREE.Mesh(
        new THREE.BoxGeometry(train.len - 2, 0.9, 2.82),
        new THREE.MeshStandardMaterial({ color: 0x1a2a3a, emissive: 0x0a1a2a })
      );
      win.position.set(i * train.len, 2.3, 0);
      g.add(win);
    }
    // Локомотив/нос
    const nose = new THREE.Mesh(
      new THREE.BoxGeometry(2, 2.6, 2.6),
      new THREE.MeshStandardMaterial({ color: train.color })
    );
    nose.position.set(totalLen - train.len + 1, 1.8, 0);
    g.add(nose);

    return g;
  }

  update(dt) {
    this.x += this.train.speed * this.dir * dt;
    if (this.x > 300) { this.dir = -1; }
    if (this.x < -300) { this.dir = 1; }
    this.mesh.position.x = this.x;
    this.mesh.rotation.y = this.dir === 1 ? 0 : Math.PI;
  }
}
