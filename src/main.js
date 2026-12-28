// Start, Spielschleife, Zustände (Startbild, Fahrt, Pause, Ende) und Regeln für Punkte und Schaden
import { ATTACKS, DAMAGE, LEVELS, MONEY, POWERUPS, SCORE, VEHICLES, FOOT, PATROL } from './config.js';
import { Input } from './input.js';
import { View } from './view.js';
import { World } from './world.js';
import { Effects } from './effects.js';
import { Player } from './player.js';
import { Enemies } from './enemies.js';
import { Traffic } from './traffic.js';
import { People, fling } from './people.js';
import { Attacks } from './attacks.js';
import { Pickups } from './pickups.js';
import { Sound } from './audio.js';
import { blastPush, clamp, drive, hitItems, hitSolids, hitVehicles, settle } from './physics.js';
import { rgb } from './models.js';
import { Ui } from './ui.js';
import { Garage } from './garage.js';
import { Update } from './update.js';
import { Board, enabled } from './leaderboard.js';
import * as save from './save.js';

const STEP = 1 / 60;
const params = new URLSearchParams(location.search);
const testRun = ['seed', 'stufe', 'test'].some((k) => params.has(k)); // zählt nie als Rekord

const ui = new Ui();
// Testrunden beginnen mit einem leeren Spielstand und werden nie gespeichert
const saved = testRun ? { ...save.fresh(), money: Number(params.get('geld')) || 0 } : save.load();
const keep = () => testRun || save.store(saved);
const view = new View(ui.canvas), { scene } = view;
const world = new World(scene), effects = new Effects(scene), player = new Player(scene), enemies = new Enemies(scene);
const traffic = new Traffic(scene), people = new People(scene), attacks = new Attacks(scene), pickups = new Pickups(scene);
const sound = new Sound(saved.settings);
const input = new Input(ui.stage, (x, y) => ui.toStage(x, y));
const freshRound = () => ({ money: 0, smashed: 0, destroyed: 0, combo: 0, comboLeft: 0, stats: {}, biomes: new Set(), secrets: new Set(), warned: false });

/** Alles, was die einzelnen Teile des Spiels voneinander wissen müssen */
const g = {
  state: 'menu', reason: '', points: 0, level: 0, time: 0, slow: 1, stop: 0, overFor: 0, round: freshRound(), cars: [],
  world, effects, player, enemies, traffic, people, attacks, pickups, sound, view,
  onScreen: (x, z) => view.onScreen(x, z),

  addPoints(n) {
    if (g.state !== 'ride') return;
    g.points += n;
    while (g.level < LEVELS.length - 1 && g.points >= LEVELS[g.level + 1].from) {
      g.level++;
      g.best('stufe', g.level + 1);
      ui.levelUp(g.level);
      sound.play('stufe');
    }
  },
  /** Zählt für Missionen */
  count(stat, n = 1) {
    if (g.state === 'ride') g.round.stats[stat] = (g.round.stats[stat] || 0) + n;
  },
  best(stat, n) {
    g.round.stats[stat] = Math.max(g.round.stats[stat] || 0, n);
  },
  earn(n) {
    if (g.state !== 'ride') return;
    g.round.money += n * (player.foot ? 1 : player.car.v.type.money || 1);
    g.count('muenzen', n);
    sound.play('muenze');
  },
  powered(id) {
    ui.note(POWERUPS[id].name, POWERUPS[id].color);
    effects.puff(player.target.x, player.target.z, 5);
    sound.play('power');
  },
  jumped(air) {
    g.addPoints(SCORE.jump);
    g.count('spruenge');
    ui.float(`Sprung +${SCORE.jump}`, player.target.x, 3, player.target.z);
  },
  drifted(time) {
    const n = Math.min(SCORE.driftMax, Math.round(time * SCORE.drift));
    g.addPoints(n);
    ui.float(`Drift +${n}`, player.target.x, 3, player.target.z);
  },
  scorePatrol(e) {
    if (g.state !== 'ride') return;
    const r = g.round, type = VEHICLES[e.kind];
    r.combo = r.comboLeft > 0 ? Math.min(SCORE.comboMax, r.combo + 1) : 1;
    r.comboLeft = SCORE.comboTime;
    r.destroyed++;
    g.count('zerstoert');
    if (e.kind === 'panzer') g.count('panzer');
    g.addPoints(type.points * r.combo);
    pickups.burst(e.v.x, e.v.z, type.coins);
    ui.float(`+${type.points}${r.combo > 1 ? ` x${r.combo}` : ''}`, e.v.x, 3, e.v.z, r.combo > 1);
  },
  foundSecret(e) {
    const s = e.v, n = 5 * 64; // Kantenlänge einer Gegend
    g.round.secrets.add(`${Math.floor(s.x / n)},${Math.floor(s.z / n)}`);
    e.secret = null;
    g.count('geheimorte');
    g.unlock(e.kind);
  },
  unlock(kind) {
    const isNew = save.unlock(saved, kind);
    ui.announce(isNew ? `${VEHICLES[kind].name}!` : 'Geheimort!', isNew ? 'Gehört jetzt dir, für immer' : `+${MONEY.secret} Münzen`);
    if (isNew) keep();
    else g.round.money += MONEY.secret;
    sound.play('jubel');
  },
  /** Wasser: Autos gehen langsam unter. true, sobald nichts mehr zu sehen ist. */
  sinking(e, dt) {
    const v = e.v;
    if (v.surface !== 'wasser' || v.type.swims || v.air || v.wreck) return void (v.sink = Math.max(0, v.sink - dt));
    if (!v.sink) {
      effects.splash(v.x, v.z, 22);
      sound.play('platsch', near(v.x, v.z));
    }
    v.sink += dt;
    const k = Math.exp(-2.6 * dt);
    v.vx *= k;
    v.vz *= k;
    if (Math.random() < dt * 14) effects.splash(v.x, v.z, 2);
    return v.sink > FOOT.sink;
  },
  /** Einschlag: trifft den Spieler, Verfolger, Verkehr und Zerbrechliches */
  blast(x, z, radius, damage) {
    const t = player.target, d = Math.hypot(t.x - x, t.z - z);
    effects.blast(x, z, radius);
    effects.kick(clamp(1.1 - d / 45, 0, 1));
    sound.play('explosion', near(x, z));
    if (player.foot) {
      if (d < radius + 0.4 && g.state === 'ride') {
        const k = clamp(1.2 - d / radius, 0.4, 1);
        player.hurt(damage * k + 8, g);
        fling(player.me, ((t.x - x) / (d || 1)) * 9, ((t.z - z) / (d || 1)) * 9, 8, 0.9);
      }
    }
    for (const v of g.cars) {
      const k = blastPush(v, x, z, radius);
      if (!k) continue;
      if (v === player.v) player.hurt(damage * k, g);
      else if (!v.wreck && enemies.hurt(v.owner, damage * k * DAMAGE.blast)) destroy(v.owner);
    }
    for (const p of people.list) {
      const dx = p.x - x, dz = p.z - z, l = Math.hypot(dx, dz) || 1;
      if (l < radius + 1) fling(p, (dx / l) * 10, (dz / l) * 10, 8);
    }
    const broken = [];
    world.near('items', x, z, radius, (it) => broken.push(it));
    for (const it of broken) {
      world.smash(it);
      effects.smash({ vx: (it.x - x) * 3, vz: (it.z - z) * 3 }, it);
    }
  },
};
/** Lautstärke nach Abstand zum Spieler */
const near = (x, z) => clamp(1.15 - Math.hypot(x - player.target.x, z - player.target.z) / 75, 0, 1);

effects.groundAt = (x, z) => world.surface(x, z);
world.onBuild = (tile) => {
  for (const spot of tile.parked) traffic.park(spot);
  pickups.addTile(tile);
};
world.onDrop = (tile) => {
  traffic.dropTile(tile);
  pickups.dropTile(tile);
};

// ---------------------------------------------------------------- Zustände
function newWorld() {
  const seed = params.has('seed') ? Number(params.get('seed')) || 1 : (Math.random() * 2 ** 31) | 0;
  world.force = params.get('biom');
  world.reset(seed);
  for (const part of [effects, traffic, people, attacks, pickups]) part.clear();
  enemies.reset();
  g.round = freshRound();
  const start = world.start();
  player.reset(start, save.choice(saved));
  world.update(start.x, start.z, 99);
  g.cars = [player.car.v, ...traffic.list.map((e) => e.v)];
  view.x = start.x;
  view.z = start.z;
  traffic.fill(g);
  people.populate(g, true);
  input.release();
}

function toMenu() {
  newWorld();
  g.state = 'menu';
  view.reset(true);
  openMenu();
}

function openMenu() {
  g.state = 'menu';
  garage.money();
  ui.menu(saved);
  update?.check();
}

let update; // erst nach dem Aufbau, siehe unten
const garage = new Garage(saved, {
  keep,
  sound: (name) => sound.play(name),
  close: () => {
    if (g.state === 'garage') player.reset(world.start(), save.choice(saved));
    openMenu();
  },
  present(choice, locked, figure) {
    player.reset(world.start(), choice);
    player.present(locked, figure);
  },
});

function openGarage() {
  if (g.state === 'over') toMenu(); // aus der letzten Runde zurück ins Startbild
  g.state = 'garage';
  for (const e of [...traffic.list]) if (e.role === 'verkehr') traffic.remove(e); // niemand fährt durchs Schaufenster
  ui.show('garage');
  garage.open('autos');
}

function startRide() {
  const level = clamp(Number(params.get('stufe')) || 1, 1, LEVELS.length) - 1;
  Object.assign(g, { state: 'ride', points: LEVELS[level].from, level, from: level, time: 0, slow: 1, stop: 0, overFor: 0, reason: '' });
  g.best('stufe', level + 1);
  ui.ride(level);
}

function restart() {
  newWorld();
  view.reset(false);
  startRide();
}

function endRide(reason) {
  const points = Math.floor(g.points), record = !testRun && points > saved.best;
  Object.assign(g, { state: 'over', reason, overFor: 0 });
  player.lift = 0;
  const money = Math.floor(g.round.money) + Math.floor((points - LEVELS[g.from].from) / MONEY.points), done = save.addRound(saved, g.round.stats);
  saved.rounds++;
  saved.money += money;
  if (record) saved.best = points;
  keep();
  board.round(testRun ? null : { punkte: points, stufe: g.level + 1, fahrzeug: saved.car, sekunden: Math.round(player.time * 10) / 10 });
  if (reason === 'schrott') {
    player.explode(g);
    g.slow = 0.35;
    navigator.vibrate?.(180);
  } else {
    if (reason === 'ausgeknockt') player.me.dazed = 1e9;
    sound.play('ende');
  }
  ui.over({ reason, points, best: saved.best, record, level: g.level, destroyed: g.round.destroyed, money, done });
  garage.money();
}

function pause() {
  if (g.state !== 'ride') return;
  g.state = 'pause';
  input.release();
  sound.sleep();
  ui.pause(true);
}
function resume() {
  if (g.state !== 'pause') return;
  g.state = 'ride';
  input.release();
  sound.wake();
  ui.pause(false);
}

let doorAsked = false;
input.onTap = () => {
  if (g.state === 'menu' && ui.page === 'menu') startRide();
  else if (g.state === 'over' && g.overFor > 1.1) restart();
};
input.onKey = (code, e) => {
  if (e.target.closest?.('button, input') && ['Enter', 'Space', 'Tab'].includes(code)) return; // der Knopf reagiert selbst
  if (e.target.closest?.('input') || code === 'Tab') return;
  if (code === 'Escape' && ui.page !== 'fahrt' && g.state !== 'ride' && g.state !== 'pause') return ui.onBack();
  if (g.state === 'garage') {
    if (code === 'ArrowLeft' || code === 'KeyA') garage.browse(-1);
    if (code === 'ArrowRight' || code === 'KeyD') garage.browse(1);
    if (code === 'Enter') garage.act();
    return;
  }
  if (code === 'KeyP' || code === 'Escape') return g.state === 'pause' ? resume() : pause();
  if (g.state === 'pause') return void ((code === 'Enter' || code === 'Space') && resume());
  if (code === 'KeyE') return void (doorAsked = g.state === 'ride');
  input.onTap();
};
ui.onDoor = () => (doorAsked = g.state === 'ride');
ui.onBack = () => (g.state === 'over' ? toMenu() : garage.hooks.close());
ui.onGarage = openGarage;
ui.onMissions = () => {
  if (g.state === 'over') toMenu();
  ui.show('missionen');
  garage.missions();
};
// Die Bestenliste ist nur zu sehen, wenn in config.js eine Adresse steht
const board = new Board(saved, keep);
for (const b of document.querySelectorAll('[data-geh=onBoard]')) b.hidden = !enabled();
ui.onBoard = () => {
  if (g.state === 'over') toMenu();
  ui.show('bestenliste');
  board.open();
};
board.onClosed = () => ui.measure();
ui.onPause = pause;
ui.onResume = resume;
ui.onRestart = () => {
  sound.wake();
  restart();
};
ui.onSettings = () => ui.show('einstellungen');
/** Schalter für Musik, Geräusche und Schatten */
ui.onSwitch = (name) => {
  saved.settings[name] = !saved.settings[name];
  keep();
  applySettings();
  sound.play('klick');
};
function applySettings() {
  ui.switches(saved.settings);
  sound.apply();
  if (view.shadows !== saved.settings.shadows) {
    view.shadows = saved.settings.shadows;
    view.resize(...view.size);
  }
}
// Handys erlauben Ton erst nach einer Berührung, je nach Gerät beim Aufsetzen oder beim Loslassen
for (const type of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) {
  document.addEventListener(type, () => g.state !== 'pause' && !document.hidden && sound.wake(), { passive: true });
}
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) return void (g.state !== 'pause' && sound.ctx && sound.wake());
  pause();
  sound.sleep();
});

// ---------------------------------------------------------------- Zusammenstöße
function destroy(e) {
  const { x, z } = e.v, mine = enemies.destroy(e, g);
  effects.kick(Math.max(0, 0.8 - Math.hypot(x - player.target.x, z - player.target.z) / 60));
  sound.play('explosion', near(x, z));
  if (mine && e.role === 'verfolger') g.scorePatrol(e);
}

const events = {
  wall(v, speed, x, z) {
    if (v === player.v) {
      player.wall(speed, x, z, g);
      if (speed > 9) {
        g.stop = Math.max(g.stop, 0.05);
        navigator.vibrate?.(Math.min(90, speed * 4));
      }
      return;
    }
    if (!v.wreck && enemies.wall(v.owner, speed, x, z, g)) destroy(v.owner);
  },
  smash(v, item) {
    world.smash(item);
    effects.smash(v, item);
    if (v !== player.v || g.state !== 'ride') return;
    g.round.smashed++;
    g.count('zerbrochen');
    g.addPoints(SCORE.smash);
    effects.kick(0.16);
    sound.play('knack');
  },
  bump(a, b, speed, x, z) {
    const mine = a === player.v ? b : b === player.v ? a : null;
    if (mine) {
      mine.owner.touched = SCORE.patrolCredit;
      if (!mine.wreck) {
        player.ram(speed, x, z, g, clamp(Math.sqrt(mine.type.mass / player.v.type.mass), 0.55, 1.6));
        if (speed > 5) navigator.vibrate?.(30);
      }
    } else if (speed > 5) {
      effects.crunch(x, z, speed * 0.6, rgb('#ffe3b0'));
      sound.play('crash', near(x, z) * 0.5);
    }
    for (const [v, other] of [[a, b], [b, a]]) {
      const e = v.owner;
      if (v === player.v || v.wreck || e.ramPause > 0) continue;
      e.ramPause = 0.4;
      if (speed > 4) e.stunned = PATROL.stunned;
      traffic.bumped(e, speed);
      // Wer schwerer ist, teilt mehr aus
      if (enemies.hurt(e, Math.max(0, speed - 5) * DAMAGE.patrolRam * clamp(Math.sqrt(other.type.mass / v.type.mass), 0.5, 2.2))) destroy(e);
    }
  },
};

const idle = (v) => Math.abs(v.vx) + Math.abs(v.vz) + Math.abs(v.w) < 0.05;
function collide() {
  const cars = g.cars, px = player.target.x, pz = player.target.z;
  for (const v of cars) {
    if (idle(v)) continue;
    hitSolids(v, world, events.wall);
    hitItems(v, world, events.smash);
  }
  for (let i = 0; i < cars.length; i++) {
    const a = cars[i], still = idle(a);
    if (Math.abs(a.x - px) > 100 || Math.abs(a.z - pz) > 100) continue;
    for (let k = i + 1; k < cars.length; k++) if (!still || !idle(cars[k])) hitVehicles(a, cars[k], events.bump);
  }
}

// ---------------------------------------------------------------- Ein Rechenschritt
function listCars() {
  const cars = g.cars;
  cars.length = 0;
  if (!player.foot && !player.car.v.hidden) cars.push(player.car.v);
  for (const e of enemies.list) cars.push(e.v);
  for (const e of traffic.list) cars.push(e.v);
}

function step(dt, steering) {
  listCars();
  for (const c of g.cars) (c.px = c.x), (c.pz = c.z), (c.ph = c.h), (c.py = c.y);
  g.time += dt;
  const r = g.round;

  if (g.state === 'menu' || g.state === 'garage') {
    // Der Motor läuft schon warm
    const v = player.car.v, back = v.type.length / 2 + 0.2;
    if (g.state === 'garage') player.turn(dt);
    if (g.state === 'menu' && Math.random() < dt * 5) effects.smoke(v.x - Math.sin(v.h) * back + 0.4, 0.45, v.z - Math.cos(v.h) * back, -Math.sin(v.h) * 6, -Math.cos(v.h) * 6);
  } else if (g.state === 'over') {
    g.overFor += dt / g.slow;
    if (player.foot) player.walk({ steer: 0, brake: true }, g, dt);
    else if (!player.car.v.hidden) {
      const v = player.car.v;
      v.engine = 0;
      drive(v, 0, Math.abs(v.forward) > 0.5, dt);
      settle(v, world, dt);
    }
    player.aim();
    for (const e of enemies.list) e.stunned = 1;
  } else {
    if (doorAsked) player.door(g);
    player.step(steering || input.read(dt), g, dt);
    const t = player.target;
    if (player.moving) g.addPoints(SCORE.perSecond * dt);
    if (!t.foot) g.count('km', (t.speed * dt) / 1000);
    r.comboLeft -= dt;
    r.biomes.add(world.biomeAt(t.x, t.z));
    g.best('biome', r.biomes.size);
    if (!r.warned && !t.foot && player.health < DAMAGE.smokeBelow) {
      r.warned = true;
      ui.note('Auto qualmt! Steig um.', '#ff7a2f');
    }
    if (player.foot || player.health > 0.6) r.warned = false;
  }
  doorAsked = false;

  if (g.state !== 'menu' && g.state !== 'garage') {
    enemies.step(g, dt);
    attacks.step(dt);
  }
  if (g.state !== 'garage') traffic.step(g, dt);
  people.step(g, dt);
  pickups.step(g, dt);
  listCars();
  collide();

  if (g.state === 'ride') {
    if (player.foot ? player.hearts <= 0 : player.car.v.hp <= 0) endRide(player.foot ? 'ausgeknockt' : 'schrott');
    else if (player.checkBust(g, dt)) endRide('geschnappt');
  }
}

// ---------------------------------------------------------------- Darstellen
function draw(alpha, dt) {
  const at = player.render(alpha, dt, g.time);
  enemies.render(g, alpha, dt, g.time);
  traffic.render(alpha, dt, g.time);
  people.render(alpha, g.time);
  attacks.render(g.time);
  pickups.render(g.time);
  view.render(g, at, dt);
}

ui.project = (x, y, z) => view.project(x, y, z);
ui.onResize = (w, h) => {
  view.resize(w, h);
  if (player.car) draw(1, 0);
};

let last = 0, rest = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const real = clamp((now - last) / 1000, 0, 0.1);
  last = now;
  if (g.state === 'pause') return;
  if (g.state === 'ride' && !testRun) view.watch(real);

  let run = real;
  if (g.stop > 0) {       // winziger Stillstand bei harten Treffern
    g.stop -= real;
    run = real * 0.08;
  }
  if (g.state === 'over') g.slow = Math.min(1, g.slow + real * 0.5);
  run *= g.state === 'over' ? g.slow : 1;
  rest += run;
  let n = 0;
  while (rest >= STEP && n++ < 7) {
    step(STEP);
    rest -= STEP;
  }
  if (n >= 7) rest = 0;
  effects.update(run);
  world.update(player.target.x + view.look.x, player.target.z + view.look.z, 1);
  draw(rest / STEP, real);
  ui.update(g, real);
  sound.update(g);
}

toMenu();
ui.measure();
applySettings();
ui.ready();
// Zu Hause am Rechner stört der Offline-Speicher beim Entwickeln, mit ?sw lässt er sich trotzdem prüfen
if (!testRun && (location.protocol === 'https:' || params.has('sw'))) update = new Update(() => g.state === 'menu' && ui.page === 'menu');
requestAnimationFrame((now) => {
  last = now;
  frame(now);
});

if (testRun) {
  // Nur für Tests: Runden ohne Bild durchrechnen. bot(g, Zeit) liefert { steer, brake, door }
  window.rowdy = Object.assign(g, {
    input, ui, garage, saved, startRide, restart, step,
    simulate(seconds, bot) {
      const n = Math.round(seconds / STEP);
      for (let i = 0; i < n && g.state === 'ride'; i++) {
        const s = bot ? bot(g, i * STEP) : { steer: 0, brake: false };
        doorAsked = !!s.door;
        step(STEP, s);
        effects.update(STEP);
        world.update(player.target.x, player.target.z, 1);
        view.x = player.target.x;
        view.z = player.target.z;
      }
      return { state: g.state, reason: g.reason, points: Math.floor(g.points), hp: player.car.v.hp, time: player.time, level: g.level + 1, money: g.round.money };
    },
  });
}
