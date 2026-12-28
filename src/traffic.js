// Normaler Verkehr auf Straßen und Wasser, geparkte und verlassene Fahrzeuge.
import { TRAFFIC, VEHICLES } from './config.js';
import { angleDiff, clamp, drive, makeVehicle, settle, tumble } from './physics.js';
import { makeCar } from './models.js';
import * as K from './karte.js';

const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (list) => list[Math.floor(Math.random() * list.length)];

/** Ein Auto in der Welt: Zahlen (v), Modell und Rolle */
export function makeEntity(kind, x, z, h, speed, { paint, simple = false, upgrades } = {}) {
  const v = makeVehicle(kind, x, z, h, speed, upgrades);
  const e = { kind, v, paint, simple, role: 'verkehr', model: makeCar(kind, { paint, simple }), clock: rnd(0, 9), dead: 0, touched: 0, ramPause: 0 };
  v.owner = e;
  return e;
}

/** Stellt ein Fahrzeug zwischen zwei Rechenschritten dar, mit Wanken, Nicken und Lenkeinschlag. */
export function showCar(e, alpha, dt, time) {
  const v = e.v, m = e.model;
  const x = v.px + (v.x - v.px) * alpha, z = v.pz + (v.z - v.pz) * alpha, h = v.ph + (v.h - v.ph) * alpha;
  m.root.position.set(x, v.py + (v.y - v.py) * alpha - v.sink * 1.7, z);
  m.root.rotation.y = h;
  const pace = Math.hypot(v.vx, v.vz), ease = 1 - Math.exp(-11 * dt), soft = 1 / Math.sqrt(v.type.mass);
  m.roll += (clamp((v.w * v.forward * 0.0042 + v.slide * 0.012) * soft, -0.24, 0.24) - m.roll) * ease;
  m.pitch += (clamp(-v.accel * 0.0034 * soft, -0.08, 0.11) - m.pitch) * ease;
  // Abseits der Straße holpert die Karosserie
  const rough = (v.air ? 0 : v.surface === 'road' || v.surface === 'pflaster' || v.surface === 'eis' ? 0.12 : 1) * Math.min(1, pace / 20);
  const phase = time * 23 + v.type.mass * 7;
  m.body.rotation.z = m.roll + Math.sin(phase * 1.31) * 0.022 * rough;
  m.body.rotation.x = m.pitch + Math.sin(phase) * 0.02 * rough;
  m.root.rotation.x = v.sink ? v.sink * 0.35 : v.air ? clamp(-v.vy * 0.03, -0.25, 0.3) : -v.slope;
  m.root.rotation.order = 'YXZ';
  m.body.position.y = 0.04 + Math.sin(phase * 0.83) * 0.05 * rough + (pace < 1 && v.engine ? Math.sin(time * 38) * 0.012 : 0);
  if (v.type.boat) { // schaukelt auf den Wellen, bei Tempo hebt sich der Bug
    const wave = Math.min(1, 1.6 / Math.sqrt(v.type.mass));
    m.root.position.y -= v.surface === 'wasser' ? 0.5 - Math.sin(time * 2.1) * 0.1 : 0.1;
    m.body.rotation.x = m.pitch - clamp(v.forward / v.type.speed, 0, 1) * 0.1 * wave + Math.sin(time * 1.7) * 0.03 * wave;
    m.body.rotation.z = m.roll * 1.5 + Math.sin(time * 1.3) * 0.045 * wave;
  } else if (v.surface === 'wasser' && v.type.swims) m.root.position.y -= 0.35 - Math.sin(time * 4) * 0.08;
  if (m.wheels.length) {
    m.spin = (m.spin + (v.forward / m.radius) * dt) % (Math.PI * 2);
    for (const w of m.wheels) {
      w.rotation.y = w.userData.front ? v.steer * 0.5 : 0;
      w.rotation.x = m.spin;
    }
  }
  return m.root.position;
}

/** Ein halber bis ganzer Überschlag, zum Schluss versinkt das Wrack im Boden */
export function wreckPose(e, time) {
  const r = e.model.root;
  if (!e.v.wreck) return void (r.rotation.z = 0);
  const f = Math.min(1, e.dead / 0.85);
  r.rotation.z = e.v.type.mass > 5 ? 0 : (e.flip || 1) * f * Math.PI * 2;
  r.position.y += Math.sin(f * Math.PI) * 0.8 - Math.max(0, e.dead - time + 1) * 2.4;
}

export class Traffic {
  constructor(scene) {
    this.scene = scene;
    this.list = [];
  }

  clear() {
    for (const e of this.list) this.scene.remove(e.model.root);
    this.list.length = 0;
    this.wait = 0;
  }

  /** Zum Rundenbeginn darf der Verkehr schon im Bild sein */
  fill(g) {
    for (let i = 0; i < 90; i++) this.spawn(g, true);
  }

  remove(e) {
    this.scene.remove(e.model.root);
    this.take(e);
  }

  /** Aus der Liste nehmen, zum Beispiel beim Einsteigen. Das Modell bleibt in der Welt. */
  take(e) {
    const i = this.list.indexOf(e);
    if (i >= 0) this.list.splice(i, 1);
  }

  /** Verlassenes Auto übernehmen: Es rollt aus und bleibt stehen. */
  adopt(e) {
    e.role = 'leer';
    e.empty = true;
    e.idle = 0;
    this.list.push(e);
  }

  /** Geparktes Fahrzeug, von der Welt beim Bauen einer Kachel bestellt */
  park(spot) {
    const kinds = TRAFFIC.kinds[spot.boat ? 'meer' : K.biomeAt(spot.x, spot.z)] || TRAFFIC.kinds.land;
    const kind = spot.kind || pick(kinds.filter((k) => spot.boat || VEHICLES[k].length < 5.3));
    const e = makeEntity(kind, spot.x, spot.z, spot.h, 0, { paint: spot.kind && !spot.plain ? undefined : this.paint(kind), simple: true });
    Object.assign(e, { role: 'geparkt', empty: true, tile: spot.tile, secret: spot.secret });
    e.v.engine = 0;
    this.scene.add(e.model.root);
    this.list.push(e);
  }

  paint(kind) {
    return TRAFFIC.own.includes(kind) || Math.random() < 0.25 ? undefined : pick(TRAFFIC.paints);
  }

  /** Kachel wurde entfernt */
  dropTile(tile) {
    for (const e of [...this.list]) if (e.tile === tile) this.remove(e);
  }

  /** Neues Fahrzeug mit Fahrer: auf der Straße, an der Küste auch auf dem Wasser */
  spawn(g, first = false) {
    const t = g.player.target, w = g.world, sea = K.coast(t.x, t.z) < 130 && Math.random() < 0.4;
    let boats = 0, cars = 0;
    for (const e of this.list) if (e.role === 'verkehr') e.edge.see ? boats++ : cars++;
    if (sea ? boats >= TRAFFIC.count.meer : cars >= (TRAFFIC.count[w.biomeAt(t.x, t.z)] ?? 0)) return;
    const a = rnd(0, Math.PI * 2), far = rnd(first ? 20 : TRAFFIC.spawnMin, TRAFFIC.spawnMax), x = t.x + Math.sin(a) * far, z = t.z + Math.cos(a) * far;
    let edge, s;
    if (sea) (edge = K.seaLane), (s = K.projectOn(edge, x, z));
    else {
      const road = K.nearestRoad(x, z, (q) => q.edge.kind === 'weg');
      if (!road) return;
      edge = road.seg.edge;
      s = road.s;
    }
    const dir = Math.random() < 0.5 ? 1 : -1, p = this.lane(edge, s, dir), d = Math.hypot(p.x - t.x, p.z - t.z);
    if (d < (first ? 22 : TRAFFIC.spawnMin) || d > TRAFFIC.spawnMax || !w.has(p.x, p.z) || (!first && g.onScreen(p.x, p.z))) return;
    if (first ? this.list.some((e) => Math.hypot(e.v.x - p.x, e.v.z - p.z) < 12) : g.cars.some((v) => Math.hypot(v.x - p.x, v.z - p.z) < 12)) return;
    const kind = pick(TRAFFIC.kinds[sea ? 'meer' : w.biomeAt(p.x, p.z)] || TRAFFIC.kinds.land);
    const e = makeEntity(kind, p.x, p.z, p.h, TRAFFIC.speed, { paint: this.paint(kind), simple: true });
    Object.assign(e, { edge, s, dir, calm: 0, tempo: TRAFFIC.speed * rnd(0.85, 1.2) * (sea ? 0.8 : 1) });
    this.scene.add(e.model.root);
    this.list.push(e);
  }

  /** Punkt auf der rechten Fahrspur */
  lane(edge, s, dir) {
    if (edge.see) s = ((s % edge.len) + edge.len) % edge.len; // der Seeweg ist ein Rundkurs
    const p = K.along(edge, s), dx = p.dx * dir, dz = p.dz * dir, off = edge.see ? 9 : Math.min(TRAFFIC.lane, edge.half * 0.5);
    return { x: p.x - dz * off, z: p.z + dx * off, h: Math.atan2(dx, dz) };
  }

  step(g, dt) {
    const t = g.player.target;
    if ((this.wait -= dt) <= 0) {
      this.wait = 0.1;
      this.spawn(g);
    }
    for (let i = this.list.length - 1; i >= 0; i--) {
      const e = this.list[i], v = e.v, d = Math.hypot(v.x - t.x, v.z - t.z);
      e.touched -= dt;
      e.ramPause -= dt;
      if (e.role !== 'geparkt' && d > TRAFFIC.dropAt && !g.onScreen(v.x, v.z)) {
        this.remove(e);
        continue;
      }
      if (v.wreck) {
        tumble(v, dt);
        e.dead += dt;
        if (e.dead < 2.4 && Math.random() < dt * 12) g.effects.smoke(v.x, v.y + 1, v.z, 0, 0, e.dead < 1);
        if (e.dead > 6) this.remove(e);
        continue;
      }
      if (e.role === 'verkehr') this.cruise(e, g, d, dt);
      else {
        // Stehende Autos brauchen keine Rechnung, bis sie jemand anstößt
        if (Math.abs(v.vx) + Math.abs(v.vz) + Math.abs(v.w) < 0.05 && !v.air && !v.sink) {
          v.forward = 0;
          if (v.type.boat) v.surface = 'wasser';
          continue;
        }
        v.engine = 0;
        v.surface = g.world.surface(v.x, v.z);
        drive(v, 0, Math.abs(v.forward) > 0.4 && e.role === 'geparkt', dt);
        const k = Math.exp(-0.9 * dt);
        v.vx *= k;
        v.vz *= k;
      }
      settle(v, g.world, dt);
      if (v.type.boat && Math.abs(v.forward) > 5) g.effects.trail(v, dt, 9);
      if (g.sinking(e, dt)) this.remove(e);
    }
  }

  cruise(e, g, d, dt) {
    const v = e.v, t = g.player.target, fx = Math.sin(v.h), fz = Math.cos(v.h);
    v.surface = g.world.surface(v.x, v.z);
    e.calm -= dt;
    if (e.calm > 0) { // nach einem Unfall kurz stehen bleiben
      v.engine = 0.2;
      return drive(v, 0, v.forward > 1, dt);
    }
    v.engine = 1;
    e.s = K.projectOn(e.edge, v.x, v.z, e.s);
    const look = e.edge.see ? 26 : 9, left = e.dir > 0 ? e.edge.len - e.s : e.s;
    let goal;
    if (e.edge.see) {
      if (left < 14) e.s = e.dir > 0 ? 0 : e.edge.len;
      goal = this.lane(e.edge, e.s + e.dir * look, e.dir);
    } else if (left < look) { // an der Kreuzung weiter in irgendeine Straße
      e.next ||= this.choose(e);
      const n = e.next, from = n.dir > 0 ? 0 : n.e.len;
      goal = this.lane(n.e, from + n.dir * (look - left + 1), n.dir);
      if (left < 2.5) Object.assign(e, { edge: n.e, dir: n.dir, s: from, next: null });
    } else goal = this.lane(e.edge, e.s + e.dir * look, e.dir);
    const turn = angleDiff(Math.atan2(goal.x - v.x, goal.z - v.z), v.h);
    let limit = Math.abs(turn) > 0.5 ? 6 : e.tempo;
    // Bremsen, wenn jemand direkt voraus ist
    for (const o of g.cars) {
      if (o === v) continue;
      const dx = o.x - v.x, dz = o.z - v.z, ahead = dx * fx + dz * fz;
      if (ahead > 0 && ahead < 9 + v.arm && Math.abs(dx * fz - dz * fx) < 2.2 && o.vx * fx + o.vz * fz < v.forward) limit = Math.min(limit, 2);
    }
    // Für Leute zu Fuß wird angehalten. Dann kann man einsteigen.
    if (t.foot && d < TRAFFIC.stopFor + v.arm) limit = 0;
    e.stuck = v.forward < 1 && limit > 0 ? (e.stuck || 0) + dt : 0;
    if (e.stuck > 3 && d > 50) return void (v.x += 1e6); // hoffnungslos verkeilt und nicht im Bild: weg damit
    if (!limit) v.engine = 0;
    v.boost = Math.min(1, (limit + 1) / v.type.speed);
    drive(v, clamp(turn * 2.4, -1, 1), v.forward > limit + (limit ? 2 : 0.3), dt);
  }

  choose(e) {
    for (let i = 0; i < 4; i++) {
      const n = K.turnAt(e.edge, e.dir);
      if (n.e.kind !== 'weg') return n;
    }
    return { e: e.edge, dir: -e.dir };
  }

  /** Angefahren: kurz erschrecken */
  bumped(e, speed) {
    if (e.role === 'verkehr' && speed > 3) e.calm = rnd(1, 2.2);
  }

  render(alpha, dt, time) {
    for (const e of this.list) {
      const v = e.v;
      if (e.role === 'geparkt' && !v.type.boat && !v.wreck && !v.sink && e.shown && !v.forward && !v.touching && v.px === v.x && v.pz === v.z && v.ph === v.h) continue;
      e.shown = true;
      showCar(e, alpha, dt, time + e.clock);
      wreckPose(e, 6);
      e.model.flash(time, true);
    }
  }
}
