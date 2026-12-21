import * as THREE from 'three';

export const GAS_MASKS = ['ШМ-5', 'ГП-7', 'ПМК-2', 'ПМГ-1 Нерехта', 'ПМГ-2'];

export class Shelter {
  constructor(scene, index, pos) {
    this.scene = scene;
    this.index = index;
    this.pos = pos.clone();
    this.mesh = this.build();
    scene.add(this.mesh);

    this.gasZone = new THREE.Box3(
      new THREE.Vector3(pos.x - 12, 0, pos.z - 12),
      new THREE.Vector3(pos.x + 12, 8, pos.z + 12)
    );
    this.hasMask = false;
    this.maskType = GAS_MASKS[index % GAS_MASKS.length];
  }

  build() {
    const g = new THREE.Group();
    const concrete = new THREE.MeshStandardMaterial({ color: 0x6a6a70 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x1a1a1e });

    // Коробка убежища
    const box = new THREE.Mesh(new THREE.BoxGeometry(24, 8, 24), concrete);
    box.position.y = 4;
    g.add(box);

    // Вход
    const door = new THREE.Mesh(new THREE.BoxGeometry(3, 3, 0.5), dark);
    door.position.set(0, 1.5, 12.3);
    g.add(door);

    // ФВУ (фильтровентиляционная установка)
    const fvu = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 2.5, 12),
      new THREE.MeshStandardMaterial({ color: 0x556677, metalness: 0.6 }));
    fvu.position.set(-8, 8, -8);
    g.add(fvu);

    // Знак
    const sign = new THREE.Mesh(new THREE.BoxGeometry(4, 1, 0.2),
      new THREE.MeshStandardMaterial({ color: 0x2255aa }));
    sign.position.set(0, 7, 12.2);
    g.add(sign);

    // Противогаз на входе
    const mask = new THREE.Mesh(new THREE.SphereGeometry(0.6, 12, 12),
      new THREE.MeshStandardMaterial({ color: 0x334455 }));
    mask.position.set(2.5, 1.2, 12.6);
    g.add(mask);

    g.position.copy(this.pos);
    return g;
  }

  contains(pos) {
    return this.gasZone.containsPoint(pos);
  }
}

export function buildShelters(scene) {
  const shelters = [];
  const coords = [
    [-140, -140], [140, -140], [-140, 140], [140, 140],
    [0, -160], [0, 160], [-160, 0], [160, 0],
    [-80, 80], [80, -80], [80, 80]
  ];
  coords.forEach(([x, z], i) => {
    shelters.push(new Shelter(scene, i, new THREE.Vector3(x, 0, z)));
  });
  return shelters;
}
