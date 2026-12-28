// Start, Spielschleife und Zustände: Startbild, Fahrt, Pause, Ende
import * as THREE from '../vendor/three.module.js';
import { CAMERA, LEVELS, QUALITY, SCORE } from './config.js';
import { Input } from './input.js';
import { World, sandDust } from './world.js';
import { Effects } from './effects.js';
import { Player, showCar } from './player.js';
import { Enemies } from './enemies.js';
import { drive, hitItems, hitSolids, hitVehicles } from './physics.js';
import { Ui } from './ui.js';
import * as save from './save.js';

const STEP = 1 / 60;
const params = new URLSearchParams(location.search);
const testRun = ['seed', 'stufe', 'test'].some((k) => params.has(k)); // zählt nie als Rekord

const ui = new Ui();
const saved = save.load();

// ---------------------------------------------------------------- Bild
const renderer = new THREE.WebGLRenderer({ canvas: ui.canvas, antialias: true, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
const scene = new THREE.Scene();
scene.background = new THREE.Color('#efad59');

const camera = new THREE.PerspectiveCamera(20, 2, 50, 290);
const yaw = THREE.MathUtils.degToRad(CAMERA.yaw), tilt = THREE.MathUtils.degToRad(CAMERA.tilt);
const toCamera = new THREE.Vector3(Math.sin(yaw) * Math.cos(tilt), Math.sin(tilt), Math.cos(yaw) * Math.cos(tilt));
const screenRight = { x: Math.cos(yaw), z: -Math.sin(yaw) }, screenDown = { x: Math.sin(yaw), z: Math.cos(yaw) };

// Sonne von links oben, Schatten fallen klar nach rechts
scene.add(new THREE.HemisphereLight('#fff4e2', '#d58a55', 1.6));
const sun = new THREE.DirectionalLight('#fff0d2', 2.2);
const sunDir = new THREE.Vector3(-0.62, 1.05, 0.34).normalize();
sun.castShadow = true;
const reach = 64;
Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 10, far: 190 });
sun.shadow.bias = -0.0006;
sun.shadow.normalBias = 0.09;
scene.add(sun, sun.target);

const world = new World(scene);
const effects = new Effects(scene);
const player = new Player(scene);
const enemies = new Enemies(scene);
const input = new Input(ui.stage, (x, y) => ui.toStage(x, y));

// ---------------------------------------------------------------- Zustand
const game = {
  state: 'menu', points: 0, level: 0, time: 0, slow: 1, stop: 0, overFor: 0, reason: '', smashed: 0, destroyed: 0,
};
const look = { x: 0, z: 0 };       // geglättete Vorausschau
const view = { x: 0, z: 0, width: CAMERA.menuWidth, side: 1 };
let aspect = 2, seed = 0;

function newWorld() {
  seed = params.has('seed') ? Number(params.get('seed')) || 1 : (Math.random() * 2 ** 31) | 0;
  world.reset(seed);
  effects.clear();
  enemies.reset();
  const start = world.start();
  world.update(start.x, start.z, 99);
  player.reset(start);
  look.x = look.z = 0;
  input.release();
}

function toMenu() {
  newWorld();
  game.state = 'menu';
  view.width = CAMERA.menuWidth;
  view.side = 1;
  ui.menu(saved.best);
}

function startRide() {
  const level = Math.min(LEVELS.length, Math.max(1, Number(params.get('stufe')) || 1)) - 1;
  Object.assign(game, { state: 'ride', points: LEVELS[level].from, level, time: 0, slow: 1, stop: 0, overFor: 0, reason: '', smashed: 0, destroyed: 0 });
  ui.ride(level);
}

function restart() {
  newWorld();
  view.width = CAMERA.width * 0.8;
  view.side = 0;
  startRide();
}

function endRide(reason) {
  game.state = 'over';
  game.reason = reason;
  game.overFor = 0;
  const points = Math.floor(game.points);
  const record = !testRun && points > saved.best;
  if (!testRun) {
    saved.rounds++;
    if (record) saved.best = points;
    save.store(saved);
  }
  if (reason === 'schrott') {
    player.explode(effects);
    game.slow = 0.35;
    navigator.vibrate?.(180);
  }
  ui.over({ reason, points, best: saved.best, record, level: game.level, destroyed: game.destroyed });
}

function pause() {
  if (game.state !== 'ride') return;
  game.state = 'pause';
  input.release();
  ui.pause(true);
}
function resume() {
  if (game.state !== 'pause') return;
  game.state = 'ride';
  input.release();
  ui.pause(false);
}

input.onTap = () => {
  if (game.state === 'menu') startRide();
  else if (game.state === 'over' && game.overFor > 1.1) restart();
};
input.onKey = (code) => {
  if (code === 'KeyP' || code === 'Escape') return game.state === 'pause' ? resume() : pause();
  if (game.state === 'pause') return void ((code === 'Enter' || code === 'Space') && resume());
  input.onTap();
};
ui.onPause = pause;
ui.onResume = resume;
ui.onRestart = restart;
document.addEventListener('visibilitychange', () => document.hidden && pause());

// ---------------------------------------------------------------- Rechnen
function addPoints(n) {
  game.points += n;
  while (game.level < LEVELS.length - 1 && game.points >= LEVELS[game.level + 1].from) {
    game.level++;
    ui.levelUp(game.level);
  }
}

function onScreen(x, z) {
  const dx = x - view.x, dz = z - view.z;
  const sx = Math.abs(dx * screenRight.x + dz * screenRight.z), sy = Math.abs(dx * screenDown.x + dz * screenDown.z) * Math.sin(tilt);
  return sx < CAMERA.width / 2 + 7 && sy < Math.min(CAMERA.maxHalfHeight, CAMERA.width / 2 / aspect) * 1.2 + 7;
}

const patrolOf = (v) => enemies.list.find((p) => p.v === v);

function destroyPatrol(p) {
  const { x, z } = p.v;
  const mine = enemies.destroy(p, player, effects);
  effects.kick(Math.max(0, 0.8 - Math.hypot(x - player.v.x, z - player.v.z) / 60));
  if (mine && game.state === 'ride') {
    game.destroyed++;
    addPoints(SCORE.patrol);
    ui.float(`+${SCORE.patrol}`, x, 3, z);
  }
}

const events = {
  wall(v, speed, x, z) {
    if (v === player.v) {
      player.wall(speed, x, z, effects);
      if (speed > 9) {
        game.stop = Math.max(game.stop, 0.05);
        navigator.vibrate?.(Math.min(90, speed * 4));
      }
      return;
    }
    const p = patrolOf(v);
    if (p && !v.wreck && enemies.wall(p, speed, x, z, effects)) destroyPatrol(p);
  },
  smash(v, item) {
    world.smash(item);
    effects.smash(v, item);
    if (v !== player.v || game.state !== 'ride') return;
    game.smashed++;
    addPoints(SCORE.smash);
    effects.kick(0.16);
  },
  bump(a, b, speed, x, z) {
    const mine = a === player.v;
    const pa = mine ? null : patrolOf(a), pb = patrolOf(b);
    if (mine) {
      enemies.bumped(pb);
      if (!b.wreck) {
        player.ram(speed, x, z, effects);
        if (speed > 5) navigator.vibrate?.(30);
      }
    } else if (speed > 5) effects.crunch(x, z, speed * 0.6, sandDust[0]);
    for (const p of [pa, pb]) {
      if (!p || p.v.wreck || p.ramPause > 0) continue;
      p.ramPause = 0.4;
      if (speed > 4) p.stunned = 0.7;
      if (enemies.hurt(p, Math.max(0, speed - 5) * 1.7)) destroyPatrol(p);
    }
  },
};

function step(dt, steering) {
  const v = player.v, all = [v, ...enemies.list.map((p) => p.v)];
  for (const c of all) (c.px = c.x), (c.pz = c.z), (c.ph = c.h), (c.py = c.y);
  game.time += dt;

  if (game.state === 'menu') {
    // Der Motor läuft schon warm
    if (Math.random() < dt * 5) effects.smoke(v.x - Math.sin(v.h) * 2.1 + 0.4, 0.45, v.z - Math.cos(v.h) * 2.1, -Math.sin(v.h) * 6, -Math.cos(v.h) * 6);
    return;
  }
  if (game.state === 'over') {
    game.overFor += dt / game.slow;
    if (game.reason === 'geschnappt') drive(v, 0, Math.abs(v.forward) > 0.5, dt);
    v.engine = 0;
    for (const p of enemies.list) p.stunned = 1;
  } else {
    player.step(steering || input.read(dt), world, effects, dt);
    if (player.moving) addPoints(SCORE.perSecond * dt);
  }
  enemies.step(player, world, effects, game.level, onScreen, dt);

  const cars = [v, ...enemies.list.map((p) => p.v)];
  for (const c of cars) {
    if (c === v && !player.car.root.visible) continue;
    hitSolids(c, world, events.wall);
    hitItems(c, world, events.smash);
  }
  for (let i = 0; i < cars.length; i++) {
    if (i === 0 && !player.car.root.visible) continue;
    for (let k = i + 1; k < cars.length; k++) hitVehicles(cars[i], cars[k], events.bump);
  }

  if (game.state === 'ride') {
    if (v.hp <= 0) endRide('schrott');
    else if (player.checkBust(enemies.list, dt)) endRide('geschnappt');
  }
}

// ---------------------------------------------------------------- Darstellen
function hiddenBehind(x, z) {
  // Liegt zwischen Auto und Kamera ein Haus oder großer Felsen?
  let hidden = false;
  world.near('solids', x + screenDown.x * 5, z + screenDown.z * 5, 6, (s) => {
    if (hidden || s.top < 2.4) return;
    for (let d = 1.5; d < 9 && !hidden; d += 0.9) {
      if (1 + d * Math.tan(tilt) > s.top) break;
      const dx = x + screenDown.x * d - s.x, dz = z + screenDown.z * d - s.z;
      hidden = Math.abs(dx * s.cos - dz * s.sin) < s.hw && Math.abs(dx * s.sin + dz * s.cos) < s.hd;
    }
  });
  return hidden;
}

function fitCamera(width) {
  const half = Math.min(CAMERA.maxHalfHeight * (width / CAMERA.width), width / 2 / aspect);
  camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(half / CAMERA.distance));
  camera.aspect = aspect;
  camera.updateProjectionMatrix();
}

const spot = new THREE.Vector3();
function draw(alpha, dt) {
  const v = player.v;
  const at = showCar(player.car, v, alpha, dt, game.time);
  enemies.render(alpha, dt, game.time);

  // Kamera: folgt dem Auto genau und schaut weich voraus
  const riding = game.state !== 'menu';
  const ease = 1 - Math.exp(-CAMERA.lookEase * dt);
  look.x += ((riding ? v.vx * CAMERA.lookAhead : 0) - look.x) * ease;
  look.z += ((riding ? v.vz * CAMERA.lookAhead : 0) - look.z) * ease;
  const zoom = 1 - Math.exp(-3.2 * dt);
  view.width += ((riding ? CAMERA.width : CAMERA.menuWidth) - view.width) * zoom;
  view.side += ((riding ? 0 : 1) - view.side) * zoom;
  const shift = view.side * CAMERA.menuWidth * 0.2; // im Startbild steht das Auto rechts vom Titel
  view.x = at.x + look.x - screenRight.x * shift;
  view.z = at.z + look.z - screenRight.z * shift;
  fitCamera(view.width);

  const s = effects.shake * effects.shake * 1.3, t = performance.now() / 1000;
  const jx = Math.sin(t * 71) * s, jz = Math.sin(t * 83 + 2) * s;
  camera.position.set(view.x + jx, 0, view.z + jz).addScaledVector(toCamera, CAMERA.distance);
  camera.lookAt(view.x + jx, 0, view.z + jz);

  // Schatten nur rund um das Bild, in festen Rasterschritten, damit nichts flimmert
  const grid = 2;
  sun.target.position.set(Math.round(view.x / grid) * grid, 0, Math.round(view.z / grid) * grid);
  sun.position.copy(sun.target.position).addScaledVector(sunDir, 100);

  const hidden = player.car.root.visible && riding && hiddenBehind(at.x, at.z);
  player.arrow.visible = hidden;
  if (hidden) {
    player.arrow.position.set(at.x, 3.4 + Math.sin(t * 7) * 0.35, at.z);
    player.arrow.rotation.y = yaw;
  }

  renderer.render(scene, camera);
  effects.tracks.flushed();
}

ui.project = (x, y, z) => {
  spot.set(x, y, z).project(camera);
  return { x: (spot.x + 1) / 2, y: (1 - spot.y) / 2 };
};

// ---------------------------------------------------------------- Leistung
let quality = 0;
const pace = { sum: 0, n: 0 };
function applyQuality() {
  const q = QUALITY.steps[quality];
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, q.pixelRatio));
  renderer.setSize(ui.width, ui.height, false);
  sun.castShadow = q.shadow > 0;
  if (q.shadow && sun.shadow.mapSize.x !== q.shadow) {
    sun.shadow.mapSize.set(q.shadow, q.shadow);
    sun.shadow.map?.dispose();
    sun.shadow.map = null;
  }
}
function watchPace(real) {
  if (game.state !== 'ride' || real > 0.09) return;
  pace.sum += real;
  if (++pace.n < QUALITY.frames) return;
  if (pace.sum / pace.n > QUALITY.slowFrame && quality < QUALITY.steps.length - 1 && !testRun) {
    quality++;
    applyQuality();
  }
  pace.sum = pace.n = 0;
}

ui.onResize = (w, h) => {
  aspect = w / h;
  applyQuality();
  if (player.v) draw(1, 0);
};

// ---------------------------------------------------------------- Schleife
let last = 0, rest = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const real = Math.min(0.1, Math.max(0, (now - last) / 1000));
  last = now;
  if (game.state === 'pause') return;
  watchPace(real);

  let run = real;
  if (game.stop > 0) {       // winziger Stillstand bei harten Treffern
    game.stop -= real;
    run = real * 0.08;
  }
  if (game.state === 'over') game.slow = Math.min(1, game.slow + real * 0.5);
  run *= game.state === 'over' ? game.slow : 1;
  rest += run;
  let n = 0;
  while (rest >= STEP && n++ < 7) {
    step(STEP);
    rest -= STEP;
  }
  if (n >= 7) rest = 0;
  effects.update(run);
  world.update(player.v.x + look.x, player.v.z + look.z, 1);
  draw(rest / STEP, real);
  ui.update(game, player, enemies.active, real);
}

toMenu();
ui.measure();
ui.ready();
requestAnimationFrame((now) => {
  last = now;
  frame(now);
});

if (testRun) {
  // Nur für Tests: Runden ohne Bild durchrechnen
  window.rowdy = {
    game, player, enemies, world, effects, view, renderer, startRide, restart, input,
    simulate(seconds, bot) {
      const n = Math.round(seconds / STEP);
      for (let i = 0; i < n && game.state === 'ride'; i++) {
        step(STEP, bot ? bot(player.v, enemies.list, world, game, i * STEP) : { steer: 0, brake: false });
        effects.update(STEP);
        world.update(player.v.x, player.v.z, 1);
        view.x = player.v.x;
        view.z = player.v.z;
      }
      return { state: game.state, reason: game.reason, points: Math.floor(game.points), hp: player.v.hp, time: player.time, level: game.level + 1 };
    },
  };
}
