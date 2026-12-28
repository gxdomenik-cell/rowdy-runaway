// Normaler Verkehr, geparkte und verlassene Autos.
import { TRAFFIC, EFFECTS, VEHICLES, WORLD } from './config.js';
import { angleDiff, clamp, drive, makeVehicle, settle, tumble } from './physics.js';
import { makeCar } from './models.js';

const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const T = WORLD.tile;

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
  m.roll += (clamp(v.w * v.forward * 0.0033 * soft, -0.17, 0.17) - m.roll) * ease;
  m.pitch += (clamp(-v.accel * 0.003 * soft, -0.07, 0.09) - m.pitch) * ease;
  // Abseits der Straße holpert die Karosserie
  const rough = (v.air ? 0 : v.surface === 'road' || v.surface === 'pflaster' || v.surface === 'eis' ? 0.12 : 1) * Math.min(1, pace / 20);
  const phase = time * 23 + v.type.mass * 7;
  m.body.rotation.z = m.roll + Math.sin(phase * 1.31) * 0.022 * rough;
  m.body.rotation.x = m.pitch + Math.sin(phase) * 0.02 * rough;
  m.root.rotation.x = v.sink ? v.sink * 0.35 : v.air ? clamp(-v.vy * 0.03, -0.25, 0.3) : -v.slope;
  m.root.rotation.order = 'YXZ';
  m.body.position.y = 0.04 + Math.sin(phase * 0.83) * 0.05 * rough + (pace < 1 && v.engine ? Math.sin(time * 38) * 0.012 : 0);
  if (v.surface === 'wasser' && v.type.swims) m.root.position.y -= 0.35 - Math.sin(time * 4) * 0.08;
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
    for (let i = 0; i < 60 && this.list.filter((e) => e.role === 'verkehr').length < TRAFFIC.count[g.world.biomeAt(g.player.target.x, g.player.target.z)]; i++) this.spawn(g, true);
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

  /** Geparktes Auto, von der Welt beim Bauen einer Kachel bestellt */
  park(spot) {
    const kind = spot.kind || pick(TRAFFIC.kinds.filter((k) => VEHICLES[k].length < 5));
    const e = makeEntity(kind, spot.x, spot.z, spot.h, 0, { paint: spot.kind ? undefined : pick(TRAFFIC.paints), simple: true });
    e.role = 'geparkt';
    e.empty = true;
    e.tile = spot.tile;
    e.secret = spot.secret;
    e.v.engine = 0;
    this.scene.add(e.model.root);
    this.list.push(e);
  }

  /** Kachel wurde entfernt */
  dropTile(tile) {
    for (const e of [...this.list]) if (e.tile === tile) this.remove(e);
  }

  spawn(g, first = false) {
    const t = g.player.target, w = g.world;
    // Stelle auf einer Straße suchen, außerhalb des Bildes
    const axis = Math.random() < 0.5 ? 0 : 1;
    const across = axis ? t.z : t.x, along = (axis ? t.x : t.z) + rnd(-TRAFFIC.spawnMax, TRAFFIC.spawnMax);
    const line = Math.floor(across / T) + Math.floor(rnd(-1, 2));
    if (!w.isRoad(axis, line)) return;
    const dir = Math.random() < 0.5 ? 1 : -1, p = this.lane(w, axis, line, dir, along);
    const d = Math.hypot(p.x - t.x, p.z - t.z);
    if (d < (first ? 26 : TRAFFIC.spawnMin) || d > TRAFFIC.spawnMax || !w.has(p.x, p.z) || (!first && g.onScreen(p.x, p.z))) return;
    if (g.cars.some((v) => Math.hypot(v.x - p.x, v.z - p.z) < 12)) return;
    const kind = pick(TRAFFIC.kinds), own = ['gelbeeile', 'eiswagen', 'linie13', 'muellmops', 'knubbel'].includes(kind);
    const e = makeEntity(kind, p.x, p.z, p.h, TRAFFIC.speed, { paint: own ? undefined : pick(TRAFFIC.paints), simple: true });
    Object.assign(e, { axis, line, dir, calm: 0, turned: 0, tempo: TRAFFIC.speed * rnd(0.85, 1.15) });
    this.scene.add(e.model.root);
    this.list.push(e);
  }

  /** Punkt auf der rechten Fahrspur */
  lane(w, axis, line, dir, along) {
    const m = w.roadAt(axis, line, along), s = w.roadSlope(axis, line, along) * dir;
    const h = axis ? Math.atan2(dir, s) : Math.atan2(s, dir);
    const x = axis ? along : m, z = axis ? m : along;
    return { x: x - Math.cos(h) * TRAFFIC.lane, z: z + Math.sin(h) * TRAFFIC.lane, h };
  }

  step(g, dt) {
    const t = g.player.target;
    this.wait -= dt;
    if (this.wait <= 0) {
      this.wait = 0.12;
      const moving = this.list.reduce((n, e) => n + (e.role === 'verkehr'), 0);
      if (moving < TRAFFIC.count[g.world.biomeAt(t.x, t.z)]) this.spawn(g);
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
      if (g.sinking(e, dt)) this.remove(e);
    }
  }

  cruise(e, g, d, dt) {
    const v = e.v, w = g.world;
    v.surface = w.surface(v.x, v.z);
    e.calm -= dt;
    e.turned -= dt;
    if (e.calm > 0) { // nach einem Unfall kurz stehen bleiben
      v.engine = 0.2;
      return drive(v, 0, v.forward > 1, dt);
    }
    v.engine = 1;
    const along = e.axis ? v.x : v.z;
    // An Kreuzungen manchmal abbiegen
    const other = 1 - e.axis, cross = Math.floor(along / T);
    if (e.turned <= 0 && w.isRoad(other, cross)) {
      const m = w.roadAt(other, cross, w.roadAt(e.axis, e.line, along));
      if (Math.abs(m - along) < 9 && (m - along) * e.dir > 3) {
        e.turned = 5;
        if (Math.random() < 0.35) Object.assign(e, { axis: other, line: cross, dir: Math.random() < 0.5 ? 1 : -1 });
      }
    }
    const now = e.axis ? v.x : v.z, goal = this.lane(w, e.axis, e.line, e.dir, now + e.dir * 9);
    const turn = angleDiff(Math.atan2(goal.x - v.x, goal.z - v.z), v.h);
    // Bremsen, wenn jemand direkt voraus ist
    let limit = Math.abs(turn) > 0.5 ? 6 : e.tempo;
    const fx = Math.sin(v.h), fz = Math.cos(v.h);
    for (const o of g.cars) {
      if (o === v) continue;
      const dx = o.x - v.x, dz = o.z - v.z, ahead = dx * fx + dz * fz;
      if (ahead > 0 && ahead < 9 + v.arm && Math.abs(dx * fz - dz * fx) < 2.2 && o.vx * fx + o.vz * fz < v.forward) limit = Math.min(limit, 2);
    }
    e.stuck = v.forward < 1 ? (e.stuck || 0) + dt : 0;
    if (e.stuck > 3 && d > 50) return void (v.x += 1e6); // hoffnungslos verkeilt und nicht im Bild: weg damit
    v.boost = Math.min(1, (limit + 1) / v.type.speed);
    drive(v, clamp(turn * 2.4, -1, 1), v.forward > limit + 2, dt);
  }

  /** Angefahren: kurz erschrecken */
  bumped(e, speed) {
    if (e.role === 'verkehr' && speed > 3) e.calm = rnd(1, 2.2);
  }

  render(alpha, dt, time) {
    for (const e of this.list) {
      const v = e.v;
      if (e.role === 'geparkt' && !v.wreck && !v.sink && e.shown && !v.forward && !v.touching && v.px === v.x && v.pz === v.z && v.ph === v.h) continue;
      e.shown = true;
      showCar(e, alpha, dt, time + e.clock);
      wreckPose(e, 6);
      e.model.flash(time, true);
    }
  }
}
