// Menschen zu Fuß: Polizisten und Passanten. Comichaft: Wer getroffen wird, ist nur kurz benommen.
import { BUST, FOOT, OFFICER } from './config.js';
import { angleDiff, boxDistance, carDistance, clamp } from './physics.js';
import { makeFigure } from './models.js';
import * as K from './karte.js';
import { walkPath } from './weg.js';

const rnd = (a, b) => a + Math.random() * (b - a);
const WALKERS = { stadt: 15, land: 5, wueste: 2, schnee: 3, meer: 5 };
const pick = (list) => list[Math.floor(Math.random() * list.length)];

/** Aus festen Körpern, Schanzen und Autos hinausschieben. Liefert true, wenn etwas im Weg war. */
export function pushOut(p, world, cars, radius = 0.55) {
  let hit = false;
  const free = (c) => {
    if (c.d >= radius) return;
    p.x += c.nx * (radius - c.d);
    p.z += c.nz * (radius - c.d);
    hit = true;
  };
  world.near('solids', p.x, p.z, radius, (s) => !s.sea && free(boxDistance(s, p.x, p.z)));
  world.near('ramps', p.x, p.z, radius, (s) => free(boxDistance(s, p.x, p.z)));
  for (const v of cars) if (v.y < 1.5 && Math.hypot(v.x - p.x, v.z - p.z) < v.arm + v.r + 1.5) free(carDistance(v, p.x, p.z));
  return hit;
}

/** Schleudert jemanden comichaft zur Seite */
export function fling(p, vx, vz, up = 7, dazed = 2.4) {
  p.vx = vx;
  p.vz = vz;
  p.vy = up;
  p.y = Math.max(p.y, 0.05);
  p.dazed = dazed;
}

/** Flug, Landung und Ausrollen */
export function fall(p, dt) {
  p.vy -= 24 * dt;
  p.y = Math.max(0, p.y + p.vy * dt);
  if (p.y === 0) {
    p.vy = 0;
    p.vx *= Math.exp(-5 * dt);
    p.vz *= Math.exp(-5 * dt);
  }
  p.x += p.vx * dt;
  p.z += p.vz * dt;
  p.dazed -= dt;
}

// Ein paar feste Passanten. So wird jede Figur nur einmal gebaut.
const SKIN = ['#f2b98c', '#c98a5f', '#8a5636', '#f0c3a0'], TOP = ['#e2683d', '#3f8f5b', '#5f6fd0', '#ffc933', '#c94f7c', '#38a7a0', '#fdf6e6'], LEGS = ['#34507a', '#4a4158', '#6f4528', '#7a5a8a'];
const HATS = [['haare', '#2a2433'], ['haare', '#8d5b37'], ['kappe', '#f0394d'], ['dutt', '#c98a4b'], ['haare', '#e8b04a'], ['kappe', '#3f7fae']];
const CROWD = Array.from({ length: 12 }, (_, i) => ({ skin: SKIN[i % 4], top: TOP[(i * 3) % 7], legs: LEGS[(i * 5 + 1) % 4], hat: HATS[(i * 5) % 6], stripe: TOP[(i * 3 + 2) % 7] }));

export class People {
  constructor(scene) {
    this.scene = scene;
    this.list = [];
  }

  clear() {
    for (const p of this.list) this.scene.remove(p.model.root);
    this.list.length = 0;
  }

  get officers() {
    return this.list.filter((p) => p.role === 'polizist');
  }

  /** Polizisten, die dem Spieler gerade wirklich nachkommen. Wer irgendwo festhängt, zählt nicht. */
  get busy() {
    return this.list.reduce((n, p) => n + (p.role === 'polizist' && !p.gone && !p.lost), 0);
  }

  add(role, x, z, h, more = {}) {
    const look = role === 'polizist' ? OFFICER : pick(CROWD);
    const p = { role, x, z, h, vx: 0, vz: 0, y: 0, vy: 0, dazed: 0, px: x, pz: z, py: 0, clock: rnd(0, 9), think: 0, pace: 0, model: makeFigure(look), ...more };
    this.scene.add(p.model.root);
    this.list.push(p);
    return p;
  }

  remove(p) {
    this.scene.remove(p.model.root);
    const i = this.list.indexOf(p);
    if (i >= 0) this.list.splice(i, 1);
  }

  /** Fahrer springt aus dem Auto und rennt weg */
  flee(v) {
    const side = -(v.r + 1), p = this.add('passant', v.x + Math.cos(v.h) * side, v.z - Math.sin(v.h) * side, v.h);
    fling(p, -Math.cos(v.h) * 4, Math.sin(v.h) * 4, 5, 0.5);
    p.scared = 6;
    p.think = 5;
    p.goal = v.h - Math.PI / 2 + rnd(-0.5, 0.5);
  }

  /** Passanten auf Gehwegen und Wiesen. first: Zum Rundenbeginn dürfen sie schon im Bild stehen. */
  populate(g, first = false) {
    const t = g.player.target, want = WALKERS[g.world.biomeAt(t.x, t.z)];
    for (let i = 0; i < (first ? 60 : 3); i++) {
      if (this.list.length - this.officers.length >= want) return;
      const a = rnd(0, Math.PI * 2), d = rnd(first ? 14 : 60, 86), x = t.x + Math.sin(a) * d, z = t.z + Math.cos(a) * d, w = g.world;
      const road = w.has(x, z) ? K.roadEdge(x, z) : -1;
      if (road < 0.7 || (road > 8 && K.cityAt(x, z).k > 1 && Math.random() < 0.92 && K.coast(x, z) > 20) || (!first && g.onScreen(x, z)) || ['wasser', 'eis', 'road'].includes(w.surface(x, z))) continue;
      if (w.near('solids', x, z, 1, () => {}) || g.cars.some((v) => Math.hypot(v.x - x, v.z - z) < 4)) continue;
      this.add('passant', x, z, rnd(0, 6));
    }
  }

  step(g, dt) {
    const t = g.player.target, cars = g.cars;
    if ((this.wait = (this.wait || 0) - dt) < 0) {
      this.wait = 0.4;
      this.populate(g);
    }
    for (let i = this.list.length - 1; i >= 0; i--) {
      const p = this.list[i];
      if (!p) continue; // steigen mehrere zugleich ein, wird die Liste mitten im Durchlauf kürzer
      p.px = p.x; p.pz = p.z; p.py = p.y;
      p.clock += dt;
      const d = Math.hypot(t.x - p.x, t.z - p.z);
      if (d > 95 || ((p.gone || p.lost) && !g.onScreen(p.x, p.z))) {
        this.remove(p);
        continue;
      }
      if (p.dazed > 0) {
        fall(p, dt);
        pushOut(p, g.world, cars);
        continue;
      }
      if (p.role === 'polizist') this.chase(p, g, d, dt);
      else this.wander(p, g, dt);
      const water = g.world.surface(p.x + Math.sin(p.h) * 0.8, p.z + Math.cos(p.h) * 0.8) === 'wasser';
      const pace = water && !(p.role === 'polizist' && !t.foot && d < 8) ? 0 : p.pace; // ins Wasser geht hier niemand, nur ein gestrandetes Boot erreichen sie
      p.vx = Math.sin(p.h) * pace;
      p.vz = Math.cos(p.h) * pace;
      p.x += p.vx * dt;
      p.z += p.vz * dt;
      p.moving = pace > 0.5;
      if (pushOut(p, g.world, cars)) p.h += (p.side ||= Math.random() < 0.5 ? 1 : -1) * dt * 5;
      else p.side = 0;
      this.dodge(p, g, cars);
    }
  }

  chase(p, g, d, dt) {
    const t = g.player.target, held = g.player.v;
    let tx = t.x + t.vx * 0.2, tz = t.z + t.vz * 0.2;
    p.pace = FOOT.copSpeed;
    p.pull = false;
    if (g.state === 'over' || (t.water && d < 7)) p.pace = 0;
    else if (t.foot) {
      if (g.player.held && d < BUST.grab + 0.8) p.pull = true;
    } else if (t.speed <= BUST.speed + 1 && d < 30) {
      // Das Auto steht: zur nächsten Tür rennen und den Spieler herausziehen
      const lx = Math.cos(held.h), lz = -Math.sin(held.h), side = (p.x - held.x) * lx + (p.z - held.z) * lz < 0 ? -1 : 1;
      tx = held.x + lx * side * (held.r + 0.4) + held.vx * 0.2;
      tz = held.z + lz * side * (held.r + 0.4) + held.vz * 0.2;
      p.pace = FOOT.copSprint;
      p.pull = !g.player.safe && carDistance(held, p.x, p.z).d < BUST.reach;
    } else {
      // Der Spieler fährt wieder: zurück zum Dienstwagen, sonst aufgeben
      const c = p.car;
      p.pace = FOOT.copSprint;
      if (c && !c.v.wreck && c.empty && Math.hypot(c.v.x - p.x, c.v.z - p.z) < 45) {
        tx = c.v.x;
        tz = c.v.z;
        if (carDistance(c.v, p.x, p.z).d < 1.1) {
          this.remove(p);
          if (g.traffic.list.includes(c)) g.enemies.reclaim(c, g);
          return;
        }
      } else p.gone = true;
    }
    // Kommt er seit zwei Sekunden nicht näher, hängt er fest
    if ((p.check = (p.check || 0) - dt) < 0) {
      p.lost = p.last !== undefined && d > 4 && d > p.last - 1 && (t.foot || t.speed < BUST.speed);
      p.last = d;
      p.check = 2;
    }
    if (p.pull) p.pace = 0;
    if (g.player.jammed) p.pace *= 0.3;
    // Hinter Häusern auf demselben Weg folgen, den die Figur nehmen würde
    const seek = d > 6 && (t.foot || t.speed <= BUST.speed);
    if (seek && (p.look = (p.look || 0) - dt) < 0) {
      p.look = 0.6;
      const path = walkPath(g.world, g.cars, p.x, p.z, t.foot ? { x: tx, z: tz, arm: 0, r: 1 } : held);
      p.via = path && path[Math.min(path.length - 1, 2)];
    }
    if (p.via && seek) [tx, tz] = p.via;
    p.h += clamp(angleDiff(Math.atan2(tx - p.x, tz - p.z), p.h), -7 * dt, 7 * dt);
  }

  wander(p, g, dt) {
    p.think -= dt;
    if (p.think <= 0) {
      p.think = rnd(1.5, 4);
      p.goal = p.h + rnd(-1.3, 1.3);
      p.calm = Math.random() < 0.25 ? 0 : rnd(1.6, 2.6);
      if (K.roadEdge(p.x + Math.sin(p.goal) * 6, p.z + Math.cos(p.goal) * 6) < 1) p.goal += Math.PI;
    }
    p.pace = p.scared > 0 ? 6.5 : p.calm;
    p.scared = (p.scared || 0) - dt;
    p.h += clamp(angleDiff(p.goal, p.h), -4 * dt, 4 * dt);
  }

  /** Vor schnellen Autos zur Seite springen. Wer es nicht schafft, fliegt ein Stück. */
  dodge(p, g, cars) {
    for (const v of cars) {
      const dx = p.x - v.x, dz = p.z - v.z, pace = Math.hypot(v.vx, v.vz);
      if (pace < 6 || Math.abs(dx) > 14 || Math.abs(dz) > 14 || v.y > 1.6) continue;
      const near = carDistance(v, p.x, p.z).d;
      if (near < 0.75) {
        fling(p, v.vx * 0.55 + dx * 2, v.vz * 0.55 + dz * 2, 5 + pace * 0.2);
        g.sound?.play('hui');
        return;
      }
      if (p.role === 'polizist' && v !== g.player.v) continue;
      const along = (dx * v.vx + dz * v.vz) / pace, off = (dx * v.vz - dz * v.vx) / pace;
      if (along > 0 && along < pace * 0.42 && Math.abs(off) < v.r + 0.9 && Math.random() < 0.3) {
        const s = off >= 0 ? 1 : -1;
        fling(p, (v.vz / pace) * s * 8.5, (-v.vx / pace) * s * 8.5, 5, 0.75);
        p.scared = 3;
        p.goal = Math.atan2((v.vz / pace) * s, (-v.vx / pace) * s);
        return;
      }
    }
  }

  render(alpha, time) {
    for (const p of this.list) {
      const r = p.model.root;
      r.position.set(p.px + (p.x - p.px) * alpha, p.py + (p.y - p.py) * alpha, p.pz + (p.z - p.pz) * alpha);
      r.rotation.y = p.h;
      p.model.pose(p.dazed > 0 ? (p.y > 0.1 || p.dazed > 0.7 ? 'benommen' : 'steh') : p.pull ? 'zieh' : p.moving ? 'lauf' : 'steh', time + p.clock, p.pace);
    }
  }
}
