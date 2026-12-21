import * as THREE from 'three';
import { Colliders } from './physics.js';
import { buildCity } from './city.js';
import { Vehicle, TROLLEYBUSES, BUSES } from './transport.js';
import { Train, TRAINS } from './trains.js';
import { buildShelters } from './metro.js';
import { Player } from './player.js';
import { setupJoystick, setupLook } from './ui.js';

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9fb3c8);
scene.fog = new THREE.Fog(0x9fb3c8, 50, 220);

const camera = new THREE.PerspectiveCamera(75, innerWidth / innerHeight, 0.1, 800);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
document.getElementById('game').appendChild(renderer.domElement);

scene.add(new THREE.HemisphereLight(0xffffff, 0x8899aa, 1.2));
const sun = new THREE.DirectionalLight(0xffffff, 0.7);
sun.position.set(60, 100, 40);
scene.add(sun);

// Земля
const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(800, 800),
  new THREE.MeshStandardMaterial({ color: 0xf0f4f8 })
);
ground.rotation.x = -Math.PI / 2;
scene.add(ground);

// Снег
const snowCount = 3000;
const snowGeo = new THREE.BufferGeometry();
const snowPos = new Float32Array(snowCount * 3);
for (let i = 0; i < snowCount * 3; i += 3) {
  snowPos[i] = (Math.random() - 0.5) * 160;
  snowPos[i + 1] = Math.random() * 50;
  snowPos[i + 2] = (Math.random() - 0.5) * 160;
}
snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
const snow = new THREE.Points(snowGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 0.18 }));
scene.add(snow);

// Коллайдеры и город
const colliders = new Colliders();
const city = buildCity(scene, colliders);

// Транспорт
const vehicles = [
  ...TROLLEYBUSES.map(r => new Vehicle(scene, r, 'trolleybus')),
  ...BUSES.map(r => new Vehicle(scene, r, 'bus'))
];

// Электрички
const trains = TRAINS.map((t, i) => new Train(scene, t, -180 - i * 12));

// Убежища
const shelters = buildShelters(scene);

// Игрок
const player = new Player(scene, colliders);

// UI
setupJoystick((x, y) => { player.moveX = x; player.moveY = -y; });
setupLook((dx, dy) => player.look(dx, dy));

const grabBtn = document.getElementById('grab-btn');
const releaseBtn = document.getElementById('release-btn');
const climbBtn = document.getElementById('climb-btn');
const maskBtn = document.getElementById('mask-btn');
const flashBtn = document.getElementById('flash-btn');
const altitudeEl = document.getElementById('altitude');
const gasEl = document.getElementById('gas-mask');

grabBtn.addEventListener('click', () => {
  let best = null, bestDist = 8;
  for (const v of vehicles) {
    const d = player.pos.distanceTo(v.mesh.position);
    if (d < bestDist) { best = v; bestDist = d; }
  }
  for (const t of trains) {
    const d = player.pos.distanceTo(t.mesh.position);
    if (d < 30 && d < bestDist) { best = t; bestDist = d; }
  }
  if (best) {
    player.attached = best;
    const wp = new THREE.Vector3();
    best.mesh.getWorldPosition(wp);
    player.attachOffset.copy(player.pos).sub(wp);
    player.attachOffset.y = 0;
    grabBtn.classList.add('hidden');
    releaseBtn.classList.remove('hidden');
  }
});

releaseBtn.addEventListener('click', () => {
  player.attached = null;
  releaseBtn.classList.add('hidden');
});

climbBtn.addEventListener('click', () => {
  player.climbing = !player.climbing;
});

maskBtn.addEventListener('click', () => {
  // Ищем убежище рядом
  let near = null;
  for (const s of shelters) {
    if (s.contains(player.pos) || player.pos.distanceTo(s.pos) < 30) { near = s; break; }
  }
  if (near && !player.maskOn) {
    player.maskOn = true;
    player.maskType = near.maskType;
    gasEl.textContent = `Противогаз: ${near.maskType}`;
    gasEl.classList.remove('hidden');
    maskBtn.classList.add('hidden');
  }
});

flashBtn.addEventListener('click', () => {
  player.flash = !player.flash;
  flashBtn.style.background = player.flash ? 'rgba(255,220,80,0.9)' : 'rgba(80,80,80,0.9)';
});

// Фонарик
const flashlight = new THREE.PointLight(0xfff2c0, 0, 25);
scene.add(flashlight);

// Цикл
const clock = new THREE.Clock();
function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);

  player.update(dt);
  vehicles.forEach(v => v.update(dt));
  trains.forEach(t => t.update(dt));

  // Кнопки
  if (!player.attached) {
    let nearV = false;
    for (const v of vehicles) {
      if (player.pos.distanceTo(v.mesh.position) < 8) { nearV = true; break; }
    }
    for (const t of trains) {
      if (player.pos.distanceTo(t.mesh.position) < 30) { nearV = true; break; }
    }
    grabBtn.classList.toggle('hidden', !nearV);
  }

  let nearS = false;
  for (const s of shelters) {
    if (player.pos.distanceTo(s.pos) < 30) { nearS = true; break; }
  }
  maskBtn.classList.toggle('hidden', !(nearS && !player.maskOn));

  // Фонарик следует за игроком
  flashlight.position.copy(player.pos);
  flashlight.intensity = player.flash ? 3 : 0;

  // Высота
  altitudeEl.textContent = `Высота: ${Math.max(0, player.pos.y - 1.7).toFixed(1)} м`;

  // Снег
  const pos = snow.geometry.attributes.position.array;
  for (let i = 0; i < pos.length; i += 3) {
    pos[i + 1] -= dt * 2.5;
    if (pos[i + 1] < 0) pos[i + 1] = 50;
  }
  snow.geometry.attributes.position.needsUpdate = true;

  player.applyToCamera(camera);
  renderer.render(scene, camera);
}
animate();

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});
