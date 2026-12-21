import * as THREE from 'three';

const FLOOR_H = 3.2;

export function buildCity(scene, colliders) {
  const group = new THREE.Group();
  scene.add(group);

  const citySize = 200;
  const blockSize = 40;
  const streetW = 12;

  const wallMats = [
    new THREE.MeshStandardMaterial({ color: 0x8a9bb0 }),
    new THREE.MeshStandardMaterial({ color: 0x9aa8b8 }),
    new THREE.MeshStandardMaterial({ color: 0x7a8a9a }),
    new THREE.MeshStandardMaterial({ color: 0xb0b8c4 })
  ];
  const roofMat = new THREE.MeshStandardMaterial({ color: 0xe8eef4 });
  const winMat = new THREE.MeshStandardMaterial({ color: 0x2a3a4a, emissive: 0x1a2a3a });

  const buildings = [];

  for (let bx = -citySize; bx < citySize; bx += blockSize) {
    for (let bz = -citySize; bz < citySize; bz += blockSize) {
      // 2-4 дома в квартале
      const count = 2 + Math.floor(Math.random() * 3);
      for (let i = 0; i < count; i++) {
        const floors = 5 + Math.floor(Math.random() * 21); // 5..25
        const w = 8 + Math.random() * 6;
        const d = 8 + Math.random() * 6;
        const h = floors * FLOOR_H;

        const x = bx + streetW + Math.random() * (blockSize - streetW * 2 - w);
        const z = bz + streetW + Math.random() * (blockSize - streetW * 2 - d);

        const mat = wallMats[Math.floor(Math.random() * wallMats.length)];
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
        mesh.position.set(x + w / 2, h / 2, z + d / 2);
        group.add(mesh);

        // Крыша
        const roof = new THREE.Mesh(new THREE.BoxGeometry(w + 0.6, 0.4, d + 0.6), roofMat);
        roof.position.set(x + w / 2, h + 0.2, z + d / 2);
        group.add(roof);

        // Окна (простые полосы)
        const winRows = Math.floor(floors / 2);
        for (let r = 0; r < winRows; r++) {
          const wy = 2 + r * FLOOR_H * 2;
          const winF = new THREE.Mesh(new THREE.BoxGeometry(w * 0.8, 0.8, 0.1), winMat);
          winF.position.set(x + w / 2, wy, z - 0.05);
          group.add(winF);
          const winB = winF.clone();
          winB.position.z = z + d + 0.05;
          group.add(winB);
        }

        // Коллайдер
        colliders.addBox(
          new THREE.Vector3(x, 0, z),
          new THREE.Vector3(x + w, h, z + d)
        );

        buildings.push({ x, z, w, d, h, floors });
      }
    }
  }

  // Дороги (тёмные полосы)
  const roadMat = new THREE.MeshStandardMaterial({ color: 0x4a5560 });
  for (let i = -citySize; i <= citySize; i += blockSize) {
    const roadH = new THREE.Mesh(new THREE.PlaneGeometry(citySize * 2, streetW), roadMat);
    roadH.rotation.x = -Math.PI / 2;
    roadH.position.set(0, 0.01, i);
    group.add(roadH);

    const roadV = new THREE.Mesh(new THREE.PlaneGeometry(streetW, citySize * 2), roadMat);
    roadV.rotation.x = -Math.PI / 2;
    roadV.position.set(i, 0.01, 0);
    group.add(roadV);
  }

  // Фонари
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x333333 });
  const lampMat = new THREE.MeshStandardMaterial({ color: 0xfff2c0, emissive: 0xffe08a });
  for (let i = -citySize; i <= citySize; i += blockSize) {
    for (let j = -citySize; j <= citySize; j += blockSize) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 6, 6), poleMat);
      pole.position.set(i + streetW / 2, 3, j + streetW / 2);
      group.add(pole);
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.4, 8, 8), lampMat);
      lamp.position.set(i + streetW / 2, 6, j + streetW / 2);
      group.add(lamp);
    }
  }

  return { group, buildings };
}
