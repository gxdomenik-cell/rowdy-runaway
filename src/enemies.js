// Alle Verfolger: Streifen, Einsatzwagen, Geländewagen, Panzer, Boote, Straßensperren, Hubschrauber und Ufos.
// Jede Streife hat eine Rolle: hetzer hängt sich dran, abfaenger fährt dorthin, wo der Spieler gleich ist,
// flanke kommt von der Seite. Versperren Häuser den Weg, nehmen sie die Straßen.
import { BoxGeometry, Mesh, MeshBasicMaterial } from '../vendor/three.module.js';
import { ATTACKS, DAMAGE, EFFECTS, FOOT, LEVELS, PATROL, SCORE, VEHICLES } from './config.js';
import { DISC } from './attacks.js';
import { angleDiff, boxDistance, clamp, drive, settle, tumble } from './physics.js';
import { makeHeli, makePart, makeUfo, rgb } from './models.js';
import { fling } from './people.js';
import { makeEntity, showCar, wreckPose } from './traffic.js';
import * as K from './karte.js';

const PAINT = { streife: rgb('#4b2f8f'), mannschaft: rgb('#35206b'), gelaende: rgb('#6f7d3c'), panzer: rgb('#6f7d3c'), wasserstreife: rgb('#4b2f8f') };
const colorOf = (e) => PAINT[e.kind] || rgb(e.paint || VEHICLES[e.kind].paint);
const GROUND = ['streife', 'mannschaft', 'gelaende', 'panzer'];
const rnd = (a, b) => a + Math.random() * (b - a);
const KINDS = [...GROUND, 'heli', 'kampfheli', 'ufo'];
const ANGLES = [0, 0.26, -0.26, 0.55, -0.55, 0.9, -0.9, 1.3, -1.3];
// Plätze rund um den Spieler, an denen Einsatzwagen ihn einkesseln: seitlich, voraus
const SLOTS = [[3.6, 6], [-3.6, 6], [0, 11]];

const barrier = () => makePart('barriere', (b) => {
  b.pair(1.1, 0, 0, 0.2, 1, 0.5, '#4a4158').add(0, 0.55, 0, 2.8, 0.44, 0.2, '#fdf6e6');
  for (let i = 0; i < 4; i++) b.add(-1.05 + i * 0.7, 0.55, 0, 0.36, 0.46, 0.22, i % 2 ? '#f0394d' : '#ffb02e');
  b.pair(1.1, 1, 0, 0.24, 0.2, 0.24, '#ffb02e', { shade: 1 });
});

export class Enemies {
  constructor(scene) {
    this.scene = scene;
    this.list = []; // am Boden
    this.air = [];
  }

  reset() {
    for (const e of this.list) this.scene.remove(e.model.root);
    for (const a of this.air) this.scene.remove(a.model.root, a.spot);
    this.list.length = this.air.length = 0;
    this.wait = PATROL.firstAt;
    this.block = 5;
    this.airWait = 1.5;
    this.seen = 0; // im Suchscheinwerfer
  }

  count(kind) {
    return this.list.reduce((n, e) => n + (e.kind === kind && !e.v.wreck && !e.block), 0);
  }
  get active() {
    return this.list.reduce((n, e) => n + !e.v.wreck, 0) + this.air.length;
  }

  // -------------------------------------------------------------- Erscheinen
  add(kind, x, z, h, speed, more = {}) {
    const e = makeEntity(kind, x, z, h, speed), clever = Math.random() < this.brains;
    Object.assign(e, {
      role: 'verfolger', think: 0, aim: h, reverse: 0, stuck: 0, stunned: 0, dash: 0, fire: rnd(1.5, 3),
      job: clever ? (Math.random() < 0.55 ? 'abfaenger' : 'flanke') : 'hetzer', plan: rnd(0, 0.5), path: null,
      flank: rnd(-1, 1), slot: Math.floor(rnd(0, SLOTS.length)), ...more,
    });
    this.scene.add(e.model.root);
    this.list.push(e);
    return e;
  }

  spawn(kind, g) {
    const t = g.player.target, ahead = t.speed > 3 ? Math.atan2(t.vx, t.vz) : t.h, boat = VEHICLES[kind].boat;
    for (let tries = 0; tries < 26; tries++) {
      // Von hinten oder von der Seite, nie genau von vorn. Panzer sind langsam und kommen eher seitlich.
      const a = kind === 'panzer' ? ahead + (Math.random() < 0.5 ? 1 : -1) * rnd(0.75, 1.5) : ahead + Math.PI + rnd(-1.9, 1.9);
      const d = rnd(PATROL.spawnMin, PATROL.spawnMax);
      let x = t.x + Math.sin(a) * d, z = t.z + Math.cos(a) * d, h = null;
      const road = !boat && tries < 18 && K.nearestRoad(x, z); // am liebsten auf einer Straße
      if (road) {
        const dir = (t.x - road.x) * (road.seg.bx - road.seg.ax) + (t.z - road.z) * (road.seg.bz - road.seg.az) > 0 ? 1 : -1;
        const q = g.traffic.lane(road.seg.edge, road.s, dir);
        (x = q.x), (z = q.z), (h = q.h);
      } else if (!boat && tries < 10) continue;
      if (!g.world.has(x, z) || g.onScreen(x, z) || Math.hypot(x - t.x, z - t.z) < 60 || (g.world.surface(x, z) === 'wasser') !== !!boat) continue;
      let blocked = false;
      g.world.near('solids', x, z, 5, () => (blocked = true));
      if (blocked || g.cars.some((v) => Math.hypot(v.x - x, v.z - z) < 9)) continue;
      return this.add(kind, x, z, h ?? Math.atan2(t.x - x, t.z - z), kind === 'panzer' ? 8 : 22);
    }
    return null;
  }

  /** Straßensperre weit voraus auf der Straße des Spielers, außerhalb des Bildes */
  roadblock(g) {
    const t = g.player.target, w = g.world, road = K.nearestRoad(t.x, t.z, (q) => q.edge.kind === 'weg');
    if (t.speed < 9 || !road || road.d > 14) return false;
    // Der Straße folgen, an Kreuzungen möglichst geradeaus
    let e = road.seg.edge, s = road.s, p = K.along(e, s), dir = p.dx * t.vx + p.dz * t.vz > 0 ? 1 : -1, left = rnd(86, 98);
    for (let i = 0; i < 9; i++) {
      const rest = dir > 0 ? e.len - s : s;
      if (left < rest) {
        s += dir * left;
        break;
      }
      left -= rest;
      const node = dir > 0 ? e.b : e.a, q = K.along(e, dir > 0 ? e.len : 0), hx = q.dx * dir, hz = q.dz * dir;
      let best = null, bd = -0.2;
      for (const o of node.edges) if (o !== e && o.kind !== 'weg') {
        const od = o.a === node ? 1 : -1, c = K.along(o, od > 0 ? 0 : o.len), dot = (c.dx * hx + c.dz * hz) * od;
        if (dot > bd) (bd = dot), (best = { e: o, dir: od });
      }
      if (!best) return false;
      ({ e, dir } = best);
      s = dir > 0 ? 0 : e.len;
    }
    p = K.along(e, s);
    const { x, z } = p, dx = p.dx * dir, dz = p.dz * dir, h = Math.atan2(dx, dz);
    const far = Math.hypot(x - t.x, z - t.z);
    if (!w.has(x, z) || g.onScreen(x - dx * 9, z - dz * 9) || g.onScreen(x - dz * 5, z + dx * 5) || g.onScreen(x + dz * 5, z - dx * 5) || far < 70 || far > 104 || g.cars.some((v) => Math.hypot(v.x - x, v.z - z) < 9)) return false;
    if (w.near('solids', x, z, 4, () => {}) > 3) return false;
    const at = (side, back) => [x - dz * side - dx * back, z + dx * side - dz * back];
    const kind = g.level >= 3 ? 'gelaende' : 'streife', gap = Math.random() < 0.5 ? -1 : 1; // eine Seite bleibt etwas offener
    for (const side of [-2.7, 2.7]) this.add(kind, ...at(side * 1.15 + gap * 0.5, 0), h + Math.PI / 2 + side * 0.08, 0, { block: true });
    if (g.level >= 2) this.add('mannschaft', ...at(-gap * 1.5, -7), h + Math.PI / 2, 0, { block: true });
    for (const side of [-4.6, 0, 4.6]) {
      const [bx, bz] = at(side, 6.5), mesh = barrier();
      mesh.position.set(bx, 0, bz);
      mesh.rotation.y = h;
      w.addLoose({ x: bx, z: bz, ry: h, hw: 1.4, hd: 0.25, r: 0.5, loss: 0.16, mesh, parts: BARRIER_PARTS });
    }
    return true;
  }

  // -------------------------------------------------------------- Ablauf
  step(g, dt) {
    const L = LEVELS[g.level], t = g.player.target, sea = t.water || (!t.foot && g.player.car.v.type.boat && K.coast(t.x, t.z) < 0);
    // Je näher der nächste Stern, desto mehr sind gleichzeitig unterwegs
    const next = LEVELS[g.level + 1], grow = clamp((g.points - L.from) / ((next ? next.from : L.from + 2500) - L.from), 0, 1), want = (this.want = {});
    for (const k of KINDS) if (L[k]) want[k] = Math.round(L[k][0] + (L[k][1] - L[k][0]) * grow);
    this.brains = L.schlau;
    if (sea) { // auf dem Wasser kommen Boote, an Land wartet nur ein Rest
      want.wasserstreife = Math.min(5, 1 + g.level + (grow > 0.5 ? 1 : 0));
      for (const k of GROUND) if (want[k]) want[k] = Math.min(1, want[k]);
    }
    if (g.state === 'ride') {
      this.wait -= dt * (this.seen > 0 ? 1.4 : 1); // im Scheinwerfer kommt Verstärkung schneller
      this.block -= dt;
      this.airWait -= dt;
      if (this.wait <= 0) {
        const crews = g.people.officers.length / 1.5;
        const kind = [...GROUND, 'wasserstreife'].filter((k) => (want[k] || 0) > this.count(k) + (k === 'streife' ? crews : 0)).sort(() => Math.random() - 0.5)[0];
        if (kind) this.wait = this.spawn(kind, g) ? L.gap * rnd(0.8, 1.2) : 0.15;
      }
      if (L.sperre && this.block <= 0) this.block = this.roadblock(g) ? L.sperre * rnd(0.8, 1.2) : 0.5;
      if (this.airWait <= 0) {
        this.airWait = 1.5;
        for (const k of ['heli', 'kampfheli', 'ufo']) if ((want[k] || 0) > this.air.filter((a) => a.kind === k && !a.leaving).length) this.launch(k, g);
      }
    }
    for (let i = this.list.length - 1; i >= 0; i--) this.stepCar(this.list[i], i, g, dt);
    this.seen -= dt;
    for (let i = this.air.length - 1; i >= 0; i--) this.fly(this.air[i], i, g, want, dt);
  }

  drop(e, i) {
    this.scene.remove(e.model.root);
    this.list.splice(i, 1);
  }

  stepCar(e, i, g, dt) {
    const v = e.v, t = g.player.target;
    if (v.wreck) {
      tumble(v, dt);
      e.dead += dt;
      if (e.dead < 2.4 && Math.random() < dt * 14) g.effects.smoke(v.x, v.y + 1, v.z, v.vx, v.vz, e.dead < 1.1);
      if (e.dead > PATROL.wreckTime) this.drop(e, i);
      return;
    }
    const d = Math.hypot(t.x - v.x, t.z - v.z);
    if (d > PATROL.dropAt || (d > 80 && v.type.boat && !this.want?.wasserstreife)) {
      if (!e.block) this.wait = Math.min(this.wait, 0.8);
      return this.drop(e, i);
    }
    e.touched -= dt;
    e.stunned -= dt;
    e.ramPause -= dt;
    e.clock += dt;
    if (e.block) {
      // Die Sperre wartet, bis der Spieler vorbei ist, dann fährt sie hinterher
      const past = (v.x - t.x) * t.vx + (v.z - t.z) * t.vz < 0;
      e.past = past && d < 60 ? (e.past || 0) + dt : 0;
      if (e.past > 0.5 || Math.hypot(v.vx, v.vz) > 3) e.block = false;
      v.engine = 0;
      drive(v, 0, Math.abs(v.forward) > 0.4, dt);
    } else this.steer(e, g, d, dt);
    settle(v, g.world, dt);
    if (g.world.has(v.x, v.z)) g.effects.trail(v, dt, EFFECTS.dustRatePatrol);
    if (v.type.boat && g.world.surface(v.x, v.z) !== 'wasser') v.hp -= dt * 30; // auf Grund gelaufen
    if (g.sinking(e, dt)) {
      // Ins Wasser gelockt zählt wie zerstört
      if (d < 45 || e.touched > 0) g.scorePatrol(e);
      this.drop(e, i);
    }
  }

  steer(e, g, d, dt) {
    const v = e.v, t = g.player.target, tank = e.kind === 'panzer', heavy = e.kind === 'mannschaft';
    v.surface = g.world.surface(v.x, v.z);
    if (g.player.jammed && d < 90) {
      // Störsender: Motor aus, sie rollen verwirrt weiter
      v.engine = 0;
      e.stuck = 0;
      return drive(v, Math.sin(e.clock * 5) * 0.8, false, dt);
    }
    const top = g.player.car.v.type.speed, swim = v.type.boat, pace = Math.hypot(v.vx, v.vz);
    this.plan(e, g, d, dt);
    e.think -= dt;
    if (e.think <= 0) {
      e.think = 0.06;
      let tx, tz;
      if (e.path) { // über die Straßen
        while (e.path.length > 1 && Math.hypot(e.path[0][0] - v.x, e.path[0][1] - v.z) < 7 + pace * 0.22) e.path.shift();
        [tx, tz] = e.path[0];
      } else {
        // Zielpunkt: dahin, wo der Spieler gleich ist, je nach Rolle etwas voraus oder daneben
        const closing = Math.max(12, pace - (0.6 * (t.vx * (t.x - v.x) + t.vz * (t.z - v.z))) / (d || 1));
        const lead = Math.min(PATROL.leadMax, (d / closing) * (e.job === 'hetzer' ? 0.75 : 1));
        const far = clamp((d - 12) / 26, 0, 1);
        let side = far * (e.job === 'flanke' ? 11 : 5) * (e.flank < 0 ? -1 : 1) * Math.abs(e.flank) ** 0.4, front = e.job === 'abfaenger' ? 7 * clamp(d / 30, 0.25, 1) : 0;
        if (heavy && d < 42 && t.speed > 6) [side, front] = SLOTS[e.slot];
        if (t.speed < 5) side = front = 0;
        const fx = Math.sin(t.h), fz = Math.cos(t.h);
        tx = t.x + t.vx * lead + fz * side + fx * front;
        tz = t.z + t.vz * lead - fx * side + fz * front;
      }
      e.aim = Math.atan2(tx - v.x, tz - v.z);
      if (tank || e.clock % 4.2 > 4.2 * PATROL.careless * (1.3 - this.brains)) e.aim = this.wayRound(e, g.world, e.aim, Math.hypot(tx - v.x, tz - v.z), swim);
    }
    // Weit hinten holen sie auf, direkt am Spieler sind sie nur etwas schneller als er
    const tempo = LEVELS[g.level].tempo * (d > 48 ? PATROL.far : d > 20 ? PATROL.middle : PATROL.close);
    v.boost = tank ? 1 : Math.max(1, (Math.min(top, 34) * tempo) / v.type.speed);
    v.engine = e.stunned > 0 ? 0.25 : 1;
    if (tank) this.shoot(e, g, d, dt);

    // Geländewagen nehmen Anlauf, wenn sie gut stehen
    e.dash -= dt;
    const turn = angleDiff(e.aim, v.h);
    if (e.kind === 'gelaende') {
      if (e.dash < -3.5 && d < 20 && d > 7 && Math.abs(turn) < 0.25) e.dash = 0.8;
      if (e.dash > 0) v.boost *= 1.22;
    }

    // Festgefahren: zurücksetzen und neu ansetzen
    e.stuck = pace < 2.2 && e.reverse <= 0 && d > PATROL.parkAt + 3 ? e.stuck + dt : 0;
    if (e.stuck > 0.6) {
      e.stuck = 0;
      e.reverse = rnd(0.6, 0.95);
      e.plan = 0;
    }
    if (e.reverse > 0) {
      e.reverse -= dt;
      return drive(v, clamp(turn * 2, -1, 1), true, dt);
    }
    let limit = 99;
    // Enge Wende nah am Spieler: langsamer, sonst kreist sie nur um ihn herum
    if (Math.abs(turn) > PATROL.tightTurn && (d < 24 || e.path)) limit = PATROL.tightSpeed;
    // Der Spieler ist auf dem Meer: am Ufer anhalten
    if (!swim && K.coast(t.x, t.z) < -12 && K.land(v.x + Math.sin(v.h) * 15, v.z + Math.cos(v.h) * 15) < 1 && g.world.surface(v.x + Math.sin(v.h) * 9, v.z + Math.cos(v.h) * 9) === 'wasser') limit = 0;
    if (heavy && d < 15 && t.speed > 6 && SLOTS[e.slot][1] > 8) limit = Math.min(limit, t.speed * 0.86); // bremst den Spieler aus
    if (t.foot) {
      // Spieler zu Fuß: heranfahren, anhalten, aussteigen
      if (d < 34) limit = Math.min(limit, Math.max(0, d - 10) * 1.3 + 1);
      if (d < 15 && pace < 6 && e.v.type.crew && !t.water && g.people.officers.length < FOOT.copMax) return this.unload(e, g);
      if (t.water && d < 20) limit = 0;
    } else if (t.speed < 5 && d < 30) limit = Math.min(limit, Math.max(0, d - PATROL.parkAt - v.arm + 1) * 1.5);
    if (limit < 1) v.engine = 0;
    drive(v, clamp(turn * 2.6, -1, 1), v.forward > limit + 1.5 && v.forward > 1, dt);
  }

  /** Freie Sicht zum Spieler? Sonst über die Straßen fahren. */
  plan(e, g, d, dt) {
    if ((e.plan -= dt) > 0) return;
    e.plan = rnd(0.45, 0.7);
    const v = e.v, t = g.player.target;
    if (v.type.boat || d < 11) return void (e.path = null);
    if (this.clear(g.world, v.x, v.z, t.x + t.vx * 0.4, t.z + t.vz * 0.4)) return void (e.path = null);
    const aim = 0.5 + d / 60, from = K.nearestRoad(v.x, v.z), to = K.nearestRoad(t.x + t.vx * aim, t.z + t.vz * aim) || K.nearestRoad(t.x, t.z);
    if (!from || !to) return void (e.path = null);
    const path = K.route(from, to);
    // Riesige Umwege lohnen nicht, dann lieber querfeldein
    if (!path || path.length * 9 > d * 2.6 + 60) return void (e.path = null);
    while (path.length > 1 && Math.hypot(path[0][0] - v.x, path[0][1] - v.z) < 9) path.shift();
    e.path = path;
  }

  /** Liegt zwischen zwei Stellen kein Haus und kein Wasser? */
  clear(world, x, z, tx, tz) {
    const d = Math.hypot(tx - x, tz - z), n = Math.ceil(d / 4), solids = [];
    world.near('solids', (x + tx) / 2, (z + tz) / 2, d / 2 + 2, (s) => !s.sea && s.reach > 1.6 && solids.push(s));
    const wet = world.hasWater((x + tx) / 2, (z + tz) / 2, d / 2);
    if (!solids.length && !wet) return true;
    for (let i = 1; i < n; i++) {
      const px = x + ((tx - x) * i) / n, pz = z + ((tz - z) * i) / n;
      if (wet && world.surface(px, pz) === 'wasser') return false;
      for (const s of solids) if (boxDistance(s, px, pz).d < 1.6) return false;
    }
    return true;
  }

  /** Sucht die Richtung, die frei von Hindernissen ist und am nächsten am Ziel liegt. swim: Boote bleiben im Wasser */
  wayRound(e, world, aim, d, swim) {
    const v = e.v, look = clamp(Math.hypot(v.vx, v.vz) * 0.8, 7, 21), solids = [];
    world.near('solids', v.x, v.z, look + 2, (s) => (!s.sea || swim) && solids.push(s));
    const wet = !swim && world.hasWater(v.x, v.z, look);
    if (!solids.length && !wet && !swim) return aim;
    // Zuerst dorthin schauen, wohin das Auto in nächster Zeit überhaupt fahren kann
    const base = v.h + clamp(angleDiff(aim, v.h), -0.9, 0.9);
    const reach = Math.min(look, Math.max(6, d)), wide = v.r + 0.55;
    let best = null, free = 0;
    for (const a of ANGLES) {
      const h = base + a * (e.flank < 0 ? -1 : 1), sx = Math.sin(h), sz = Math.cos(h);
      let s = 3.5, clear = true;
      for (; s <= reach && clear; s += 2.4) {
        const x = v.x + sx * s, z = v.z + sz * s;
        clear = !solids.some((b) => boxDistance(b, x, z).d < wide) && (swim ? K.land(x, z) < -1 : !(wet && world.surface(x, z) === 'wasser'));
      }
      if (clear) return a === 0 && Math.abs(angleDiff(aim, v.h)) > 0.9 ? aim : h;
      if (s > free) (free = s), (best = h); // sonst dorthin, wo am längsten Platz ist
    }
    return best ?? aim;
  }

  // -------------------------------------------------------------- Panzer
  shoot(e, g, d, dt) {
    const v = e.v, t = g.player.target, a = ATTACKS.panzer;
    e.turret = (e.turret ?? v.h) + clamp(angleDiff(Math.atan2(t.x - v.x, t.z - v.z), e.turret ?? v.h), -2.2 * dt, 2.2 * dt);
    e.fire -= dt;
    if (e.fire > 0 || d > a.range || g.state !== 'ride') return;
    e.fire = a.every * (LEVELS[g.level].rage || 1) * rnd(0.85, 1.2);
    e.recoil = 1;
    g.effects.muzzle(v.x + Math.sin(e.turret) * 4.4, 1.9, v.z + Math.cos(e.turret) * 4.4);
    g.sound.play('kanone', clamp(1 - d / 80, 0.2, 1));
    const lead = ATTACKS.warn * rnd(0.5, 1);
    g.attacks.mark(t.x + t.vx * lead, t.z + t.vz * lead, a.radius, (x, z) => g.blast(x, z, a.radius, a.damage));
  }

  // -------------------------------------------------------------- Luft
  launch(kind, g) {
    const t = g.player.target, a = Math.atan2(t.vx, t.vz) + Math.PI + rnd(-1, 1);
    const model = kind === 'ufo' ? makeUfo() : makeHeli(kind === 'kampfheli');
    const air = { kind, model, x: t.x + Math.sin(a) * 85, z: t.z + Math.cos(a) * 85, y: kind === 'ufo' ? 15 : 12, vx: 0, vz: 0, h: a + Math.PI, fire: rnd(3, 5), clock: rnd(0, 9), leaving: false, orbit: rnd(0, 6) };
    air.px = air.x; air.pz = air.z;
    if (kind === 'heli') {
      air.spot = new Mesh(DISC, SPOT);
      air.spot.scale.setScalar(4.8);
      air.spot.renderOrder = 2;
      this.scene.add(air.spot);
      Object.assign(air, { sx: air.x, sz: air.z });
    }
    this.scene.add(model.root);
    this.air.push(air);
  }

  fly(a, i, g, want, dt) {
    const t = g.player.target;
    a.px = a.x; a.pz = a.z; a.ph = a.h;
    a.clock += dt;
    if (!(want[a.kind] > 0)) a.leaving = true;
    // Kreist um den Spieler, beim Störsender treibt er ab
    const jam = g.player.jammed, r = a.kind === 'ufo' ? 11 : 15;
    a.orbit += dt * 0.5;
    // Schräg von oben gesehen wirkt er nach hinten versetzt. Ausgleichen, damit er das Auto nicht verdeckt.
    const back = a.y * 0.57;
    const gx = a.leaving ? a.x + 90 : t.x + t.vx * 0.55 + Math.sin(a.orbit) * r + back, gz = a.leaving ? a.z + 90 : t.z + t.vz * 0.55 + Math.cos(a.orbit) * r + back;
    const dx = gx - a.x, dz = gz - a.z, d = Math.hypot(dx, dz) || 1, top = jam ? 6 : a.kind === 'ufo' ? 38 : 33;
    const pace = Math.min(top, d * 1.5), k = 1 - Math.exp(-2.4 * dt);
    a.vx += ((dx / d) * pace - a.vx) * k;
    a.vz += ((dz / d) * pace - a.vz) * k;
    a.x += a.vx * dt;
    a.z += a.vz * dt;
    if (Math.hypot(a.vx, a.vz) > 2) a.h += clamp(angleDiff(Math.atan2(t.x + t.vx - a.x, t.z + t.vz - a.z), a.h), -2.5 * dt, 2.5 * dt);
    if (a.leaving && Math.hypot(a.x - t.x, a.z - t.z) > 100) {
      this.scene.remove(a.model.root);
      if (a.spot) this.scene.remove(a.spot);
      this.air.splice(i, 1);
      return;
    }
    if (a.kind === 'heli') {
      const s = 1 - Math.exp(-1.9 * dt);
      a.sx += (t.x + t.vx * 0.25 - a.sx) * s;
      a.sz += (t.z + t.vz * 0.25 - a.sz) * s;
      if (!jam && Math.hypot(a.sx - t.x, a.sz - t.z) < 5) this.seen = 0.5;
      return;
    }
    if (jam || a.leaving || g.state !== 'ride') return;
    a.fire -= dt;
    if (a.fire > 0 || d > 45) return;
    const rage = LEVELS[g.level].rage || 1;
    if (a.kind === 'kampfheli') {
      const c = ATTACKS.kampfheli;
      a.fire = c.every * rage * rnd(0.85, 1.2);
      const side = rnd(-1, 1);
      for (let n = 0; n < c.shots; n++) {
        const lead = 0.55 + n * 0.42;
        g.attacks.mark(t.x + t.vx * lead + side * n * 2.4, t.z + t.vz * lead - side * n * 2.4, c.radius, (x, z) => g.blast(x, z, c.radius, c.damage), { delay: n * 0.22 });
      }
      g.sound.play('rakete');
    } else {
      const c = ATTACKS.ufo;
      a.fire = c.every * rage * rnd(0.85, 1.2);
      g.sound.play('ufo');
      g.attacks.mark(t.x + t.vx * 0.9, t.z + t.vz * 0.9, c.radius, (x, z) => {
        a.beam = { x, z, left: c.lift };
        const p = g.player.target;
        if (g.state === 'ride' && Math.hypot(p.x - x, p.z - z) < c.radius + 0.8 && !g.player.shielded) g.player.lift = c.lift;
        for (const e of this.list) if (!e.v.wreck && Math.hypot(e.v.x - x, e.v.z - z) < c.radius) Object.assign(e.v, { air: true, airTime: 0, vy: 12 });
      }, { warn: c.warn, shell: false, color: '#c22bff' });
    }
  }

  // -------------------------------------------------------------- Besatzung
  /** Streife hält an, Polizisten steigen aus. Das leere Auto kann man klauen. */
  unload(e, g) {
    this.list.splice(this.list.indexOf(e), 1);
    g.traffic.adopt(e);
    for (let i = 0; i < e.v.type.crew; i++) {
      const s = i % 2 ? -1 : 1, o = s * (e.v.r + 0.8), f = i > 1 ? -1.6 : 0.5;
      g.people.add('polizist', e.v.x + Math.cos(e.v.h) * o + Math.sin(e.v.h) * f, e.v.z - Math.sin(e.v.h) * o + Math.cos(e.v.h) * f, e.v.h, { car: e, pace: FOOT.copSpeed });
    }
    g.sound.play('tuer', 0.5);
  }

  /** Polizisten sind wieder im Auto */
  reclaim(e, g) {
    g.traffic.take(e);
    for (const p of g.people.officers) if (p.car === e) g.people.remove(p);
    Object.assign(e, { role: 'verfolger', empty: false, block: false, stuck: 0, reverse: 0, stunned: 0.4 });
    this.list.push(e);
  }

  /** Der Spieler klaut ein besetztes Auto: Die Besatzung purzelt heraus. */
  evict(e, g) {
    this.list.splice(this.list.indexOf(e), 1);
    if (!e.v.type.crew) return;
    const p = g.people.add('polizist', e.v.x - Math.cos(e.v.h) * (e.v.r + 1), e.v.z + Math.sin(e.v.h) * (e.v.r + 1), e.v.h, { pace: FOOT.copSpeed });
    fling(p, -Math.cos(e.v.h) * 7, Math.sin(e.v.h) * 7, 6, 2.6);
  }

  // -------------------------------------------------------------- Schaden
  wall(e, speed, x, z, g) {
    if (speed < 4) return false;
    g.effects.crunch(x, z, speed * 0.7, colorOf(e));
    return this.hurt(e, Math.max(0, speed - DAMAGE.wallFrom) * DAMAGE.patrolWall);
  }

  /** Gibt true zurück, wenn das Auto dabei zu Bruch geht */
  hurt(e, amount) {
    e.v.hp -= amount;
    return e.v.hp <= 0 && !e.v.wreck;
  }

  /** Explosion eines beliebigen Autos. Rückgabe: zählt sie für den Spieler? */
  destroy(e, g) {
    const v = e.v, t = g.player.target;
    Object.assign(v, { wreck: true, engine: 0, vy: e.kind === 'panzer' ? 4 : 9, y: Math.max(v.y, 0.05), w: rnd(-6, 6), air: false });
    e.flip = Math.random() < 0.5 ? 1 : -1;
    e.block = false;
    e.model.cover('burnt');
    g.effects.explode(v.x, v.z, v.vx, v.vz, colorOf(e));
    return e.touched > 0 || Math.hypot(v.x - t.x, v.z - t.z) < SCORE.patrolNear;
  }

  render(g, alpha, dt, time) {
    for (const e of this.list) {
      showCar(e, alpha, dt, time + e.clock);
      wreckPose(e, PATROL.wreckTime);
      if (e.v.wreck) continue;
      e.model.flash(time + e.flank, g.player.jammed);
      if (e.model.turret) {
        e.recoil = Math.max(0, (e.recoil || 0) - dt * 3);
        e.model.turret.rotation.y = (e.turret ?? e.v.h) - e.v.h;
        e.model.turret.position.z = -0.3 - e.recoil * 0.4;
      }
    }
    for (const a of this.air) {
      const { root, body, rotor } = a.model, x = a.px + (a.x - a.px) * alpha, z = a.pz + (a.z - a.pz) * alpha;
      const wobble = g.player.jammed ? 0.35 : 0.05;
      root.position.set(x, a.y + Math.sin(a.clock * 1.7) * 0.5, z);
      root.rotation.y = a.kind === 'ufo' ? a.clock * 1.5 : a.h;
      const f = (a.vx * Math.sin(a.h) + a.vz * Math.cos(a.h)) * 0.009;
      body.rotation.set(a.kind === 'ufo' ? 0 : f, 0, Math.sin(a.clock * 6) * wobble);
      if (rotor) rotor.rotation.y = a.clock * 26;
      if (a.spot) {
        a.spot.position.set(a.sx, 0.13, a.sz);
        a.spot.visible = !g.player.jammed;
      }
      if (a.beam) {
        a.beam.left -= dt;
        a.model.ray ||= this.ray(a.model);
        a.model.ray.visible = a.beam.left > 0;
        a.model.ray.position.set(a.beam.x - x, -a.y / 2, a.beam.z - z);
        root.rotation.y = 0;
        if (a.beam.left <= 0) a.beam = null;
      }
    }
  }

  ray(model) {
    const m = new Mesh(BEAM, RAY);
    model.root.add(m);
    return m;
  }
}

const BEAM = new BoxGeometry(6.4, 15, 6.4);
const SPOT = new MeshBasicMaterial({ color: '#fff3b8', transparent: true, opacity: 0.42, depthWrite: false, side: 2 });
const RAY = new MeshBasicMaterial({ color: '#d9a2ff', transparent: true, opacity: 0.42, depthWrite: false });
const wood = rgb('#fdf6e6'), red = rgb('#f0394d'), grey = rgb('#4a4158');
const BARRIER_PARTS = [[-1, wood], [-0.35, red], [0.35, wood], [1, red], [-1.1, grey], [1.1, grey]].map(([x, c]) => ({ x, y: 0.7, z: 0, w: 0.68, h: 0.45, d: 0.22, ry: 0, r: c[0], g: c[1], b: c[2] }));
