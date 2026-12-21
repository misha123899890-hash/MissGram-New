import * as THREE from 'three';

// Простая AABB-коллизия: массив боксов {min, max}
export class Colliders {
  constructor() { this.boxes = []; }

  addBox(min, max) {
    this.boxes.push({ min: min.clone(), max: max.clone() });
  }

  // Проверка, свободна ли точка (радиус r)
  isFree(pos, r = 0.4) {
    for (const b of this.boxes) {
      if (pos.x + r > b.min.x && pos.x - r < b.max.x &&
          pos.z + r > b.min.z && pos.z - r < b.max.z &&
          pos.y + 1.7 > b.min.y && pos.y < b.max.y) {
        return false;
      }
    }
    return true;
  }

  // Есть ли стена перед игроком (для лазания)
  wallInFront(pos, dir, r = 0.6) {
    const p = pos.clone().addScaledVector(dir, r);
    for (const b of this.boxes) {
      if (p.x > b.min.x && p.x < b.max.x &&
          p.z > b.min.z && p.z < b.max.z &&
          pos.y + 1.7 > b.min.y && pos.y < b.max.y) {
        return b;
      }
    }
    return null;
  }

  // Высота поверхности под точкой (для крыш)
  groundAt(x, z, y) {
    let top = 0;
    for (const b of this.boxes) {
      if (x > b.min.x && x < b.max.x && z > b.min.z && z < b.max.z) {
        if (b.max.y <= y + 0.6 && b.max.y > top) top = b.max.y;
      }
    }
    return top;
  }
}
