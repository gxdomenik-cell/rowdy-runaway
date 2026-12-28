// Endlose Zufallswelt aus Kacheln. Jede Kachel ist ein einziges Mesh.
import * as THREE from '../vendor/three.module.js';
import { WORLD } from './config.js';
import {
  Blocks, blockMaterial, rgb, DESERT, rock, cactus, barrel, crate, bush, fence, pole, sign, cabin, tower,
} from './models.js';

const T = WORLD.tile, HALF = WORLD.roadHalf;

// ---------------------------------------------------------------- Zufall mit Startwert
function hash(a, b, c, d = 0) {
  let h = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 0x3c6ef372, 0xc2b2ae35) ^ Math.imul(c + 0x1b873593, 0x27d4eb2f) ^ Math.imul(d + 0x165667b1, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  return (h ^ (h >>> 15)) >>> 0;
}
const unit = (a, b, c, d) => hash(a, b, c, d) / 4294967296;

function randomFrom(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const key = (tx, tz) => (tx + 50000) * 100000 + tz + 50000;

export class World {
  constructor(scene) {
    this.scene = scene;
    this.tiles = new Map();
    this.seed = 1;
  }

  reset(seed) {
    for (const t of this.tiles.values()) this.drop(t);
    this.tiles.clear();
    this.seed = seed | 0;
  }

  // -------------------------------------------------------------- Straßen
  // Straßen sind endlose Linien in Nord-Süd- (axis 0) und West-Ost-Richtung (axis 1).
  // Je drei Kachelreihen gibt es eine. Am Kachelrand liegt ihr Versatz fest, deshalb gehen sie immer weiter.
  isRoad(axis, line) {
    const g = Math.floor(line / 3);
    const pick = g === 0 ? 0 : hash(this.seed, g, axis, 7) % 2;
    return line === g * 3 + pick;
  }

  bend(axis, line, edge) {
    return (unit(this.seed, line, edge, 20 + axis) * 2 - 1) * WORLD.roadBend;
  }

  /** Seitliche Lage der Straßenmitte an der Stelle along */
  roadAt(axis, line, along) {
    const k = Math.floor(along / T), f = along / T - k;
    const s = f * f * (3 - 2 * f);
    const a = this.bend(axis, line, k), b = this.bend(axis, line, k + 1);
    return line * T + T / 2 + a + (b - a) * s;
  }

  roadSlope(axis, line, along) {
    return (this.roadAt(axis, line, along + 0.5) - this.roadAt(axis, line, along - 0.5));
  }

  /** Abstand zur nächsten Straßenmitte (nur innerhalb der eigenen Kachel, sonst groß) */
  roadDistance(x, z) {
    const tx = Math.floor(x / T), tz = Math.floor(z / T);
    let best = 999;
    if (this.isRoad(0, tx)) {
      const s = this.roadSlope(0, tx, z);
      best = Math.abs(x - this.roadAt(0, tx, z)) / Math.sqrt(1 + s * s);
    }
    if (this.isRoad(1, tz)) {
      const s = this.roadSlope(1, tz, x);
      best = Math.min(best, Math.abs(z - this.roadAt(1, tz, x)) / Math.sqrt(1 + s * s));
    }
    return best;
  }

  surface(x, z) {
    return this.roadDistance(x, z) < HALF + 0.4 ? 'road' : 'sand';
  }

  /** Startplatz auf der Straße. In Kachel 1 gibt es nie eine Kreuzung. */
  start() {
    const x = T * 1.4, z = this.roadAt(1, 0, x);
    return { x, z, h: Math.atan2(1, this.roadSlope(1, 0, x)) };
  }

  // -------------------------------------------------------------- Laden und Entfernen
  /** Baut fehlende Kacheln, die nächsten zuerst. budget: höchstens so viele auf einmal. */
  update(x, z, budget = 1) {
    const r = WORLD.loadRadius;
    const x0 = Math.floor((x - r) / T), x1 = Math.floor((x + r) / T);
    const z0 = Math.floor((z - r) / T), z1 = Math.floor((z + r) / T);
    while (budget-- > 0) {
      let best = null, bd = r;
      for (let tx = x0; tx <= x1; tx++) {
        for (let tz = z0; tz <= z1; tz++) {
          if (this.tiles.has(key(tx, tz))) continue;
          const dx = Math.max(tx * T - x, 0, x - (tx + 1) * T), dz = Math.max(tz * T - z, 0, z - (tz + 1) * T);
          const d = Math.hypot(dx, dz);
          if (d < bd) (bd = d), (best = [tx, tz]);
        }
      }
      if (!best) break;
      this.build(best[0], best[1]);
    }
    for (const [k, t] of this.tiles) {
      if (Math.hypot(t.cx - x, t.cz - z) > WORLD.dropRadius) {
        this.drop(t);
        this.tiles.delete(k);
      }
    }
  }

  drop(t) {
    this.scene.remove(t.mesh);
    t.mesh.geometry.dispose();
  }

  has(x, z) {
    return this.tiles.has(key(Math.floor(x / T), Math.floor(z / T)));
  }

  /** Ruft fn für alle Körper im Umkreis auf. list: 'solids' oder 'items' */
  near(list, x, z, r, fn) {
    const x0 = Math.floor((x - r) / T), x1 = Math.floor((x + r) / T);
    const z0 = Math.floor((z - r) / T), z1 = Math.floor((z + r) / T);
    for (let tx = x0; tx <= x1; tx++) {
      for (let tz = z0; tz <= z1; tz++) {
        const t = this.tiles.get(key(tx, tz));
        if (!t) continue;
        for (const s of t[list]) {
          const dx = s.x - x, dz = s.z - z, m = r + s.reach;
          if (dx * dx + dz * dz < m * m) fn(s);
        }
      }
    }
  }

  /** Zerbrechliches verschwinden lassen: Seine Ecken fallen auf einen Punkt zusammen. */
  smash(item) {
    if (item.gone) return;
    item.gone = true;
    const items = item.tile.items;
    items.splice(items.indexOf(item), 1);
    const p = item.tile.mesh.geometry.attributes.position;
    p.array.fill(0, item.first * 3, (item.first + item.count) * 3);
    p.addUpdateRange(item.first * 3, item.count * 3);
    p.needsUpdate = true;
  }

  // -------------------------------------------------------------- Bauen
  build(tx, tz) {
    const rand = randomFrom(hash(this.seed, tx, tz, 1));
    const b = new Blocks();
    const ox = tx * T, oz = tz * T;
    const tile = { cx: ox + T / 2, cz: oz + T / 2, solids: [], items: [], mesh: null };

    this.ground(b, tx, tz, rand);
    this.roads(b, tx, tz, rand);
    this.fill(b, tx, tz, rand, tile);

    // Die Geometrie liegt relativ zur Kachel, sonst wird die Welt weit draußen ungenau.
    for (let i = 0; i < b.pos.length; i += 3) {
      b.pos[i] -= ox;
      b.pos[i + 2] -= oz;
    }
    const mesh = new THREE.Mesh(b.geometry(), blockMaterial);
    mesh.position.set(ox, 0, oz);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.matrixAutoUpdate = false;
    mesh.updateMatrix();
    tile.mesh = mesh;
    this.scene.add(mesh);
    this.tiles.set(key(tx, tz), tile);
  }

  /** Weiches Rauschen für die Farbflecken im Sand */
  noise(x, z) {
    const at = (s, n) => {
      const fx = x / s, fz = z / s, ix = Math.floor(fx), iz = Math.floor(fz);
      const u = fx - ix, v = fz - iz, su = u * u * (3 - 2 * u), sv = v * v * (3 - 2 * v);
      const a = unit(this.seed, ix, iz, n), c = unit(this.seed, ix + 1, iz, n);
      const d = unit(this.seed, ix, iz + 1, n), e = unit(this.seed, ix + 1, iz + 1, n);
      return a + (c - a) * su + (d - a) * sv + (a - c - d + e) * su * sv;
    };
    return at(27, 40) * 0.68 + at(9, 41) * 0.32;
  }

  ground(b, tx, tz, rand) {
    const step = 4, n = T / step, ox = tx * T, oz = tz * T;
    const tone = (v) => (v < 0.4 ? 0 : v < 0.6 ? 1 : 2);
    for (let j = 0; j < n; j++) {
      // Gleiche Felder nebeneinander werden eine Fläche, das spart Ecken.
      let from = 0, last = -1;
      for (let i = 0; i <= n; i++) {
        const c = i < n ? tone(this.noise(ox + (i + 0.5) * step, oz + (j + 0.5) * step)) : -2;
        if (c === last) continue;
        if (last >= 0) b.rect(ox + ((from + i) / 2) * step, oz + (j + 0.5) * step, (i - from) * step, step, 0, DESERT.sand[last]);
        from = i;
        last = c;
      }
    }
    // Kleine Sandwellen und Kiesel
    b.place(0, 0);
    for (let i = 0; i < 16; i++) {
      const x = ox + 2 + rand() * (T - 4), z = oz + 2 + rand() * (T - 4);
      if (this.roadDistance(x, z) < HALF + 2.5) continue;
      if (rand() < 0.5) {
        const w = 1.6 + rand() * 2.6;
        b.rect(x, z, w, 0.5, 0.02, DESERT.sandDark);
        b.rect(x + w * 0.3, z + 0.8, w * 0.7, 0.4, 0.02, DESERT.sandDark);
      } else {
        const s = 0.25 + rand() * 0.35;
        b.box(x, 0, z, s, s * 0.7, s, '#c9713f');
        b.box(x + s, 0, z + s * 0.6, s * 0.6, s * 0.5, s * 0.6, '#d9854e');
      }
    }
  }

  roads(b, tx, tz, rand) {
    const ns = this.isRoad(0, tx), we = this.isRoad(1, tz);
    const parts = 16, seg = T / parts;
    const ribbon = (axis, line, start, half, y, color, side = 0) => {
      for (let i = 0; i < parts; i++) {
        const a0 = start + i * seg, a1 = a0 + seg;
        const m0 = this.roadAt(axis, line, a0), m1 = this.roadAt(axis, line, a1);
        const k0 = Math.hypot(1, this.roadSlope(axis, line, a0)), k1 = Math.hypot(1, this.roadSlope(axis, line, a1));
        const l0 = m0 + (side - half) * k0, r0 = m0 + (side + half) * k0;
        const l1 = m1 + (side - half) * k1, r1 = m1 + (side + half) * k1;
        if (axis === 0) b.quad([l0, a1 - seg], [l1, a1], [r1, a1], [r0, a1 - seg], y, color);
        else b.quad([a0, r0], [a1, r1], [a1, l1], [a0, l0], y, color);
      }
    };
    const both = (half, y, color) => {
      if (ns) ribbon(0, tx, tz * T, half, y, color);
      if (we) ribbon(1, tz, tx * T, half, y + 0.002, color);
    };
    both(HALF + 1.1, 0.03, DESERT.shoulder);
    both(HALF, 0.05, DESERT.roadEdge);
    both(HALF - 0.55, 0.07, DESERT.road);

    // Mittelstreifen, an Kreuzungen unterbrochen, und angewehter Sand am Rand
    const marks = (axis, line, start, cross) => {
      for (let i = 0; i < 8; i++) {
        const a = start + (i + 0.5) * 8, m = this.roadAt(axis, line, a), s = this.roadSlope(axis, line, a);
        const x = axis ? a : m, z = axis ? m : a;
        const other = cross ? Math.abs(axis ? x - this.roadAt(0, tx, z) : z - this.roadAt(1, tz, x)) : 99;
        if (other > HALF + 3) {
          const u = 1 / Math.hypot(1, s), v = s * u; // Richtung der Straße
          const dx = axis ? u : v, dz = axis ? v : u, px = -dz * 0.16, pz = dx * 0.16;
          b.quad([x - dx * 1.7 + px, z - dz * 1.7 + pz], [x + dx * 1.7 + px, z + dz * 1.7 + pz], [x + dx * 1.7 - px, z + dz * 1.7 - pz], [x - dx * 1.7 - px, z - dz * 1.7 - pz], 0.09, DESERT.line);
        }
        if (rand() < 0.6 && other > HALF + 3) {
          const side = (rand() < 0.5 ? -1 : 1) * (HALF - rand() * 0.8);
          const w = 0.8 + rand() * 1.6;
          b.place(0, 0).rect(axis ? x + rand() * 3 : x + side, axis ? z + side : z + rand() * 3, w, 0.7 + rand(), 0.085, DESERT.sand[1]);
        }
      }
    };
    if (ns) marks(0, tx, tz * T, we);
    if (we) marks(1, tz, tx * T, ns);
  }

  fill(b, tx, tz, rand, tile) {
    const ox = tx * T, oz = tz * T, taken = [];
    const s = this.start();
    // Platz frei? r: eigener Radius, road: Abstand zum Straßenrand, gap: Durchfahrt zum Nachbarn
    const free = (x, z, r, road, gap) => {
      if (x < ox + r + 0.3 || x > ox + T - r - 0.3 || z < oz + r + 0.3 || z > oz + T - r - 0.3) return false;
      if (Math.hypot(x - s.x, z - s.z) < r + 6.5) return false;
      // In Startrichtung bleibt die Bahn frei
      if (r > 1 && x > s.x - 12 && x < s.x + 45 && Math.abs(z - s.z) < 15) return false;
      if (this.roadDistance(x, z) < HALF + r + road) return false;
      return taken.every((t) => Math.hypot(t.x - x, t.z - z) > t.r + r + Math.max(gap, t.gap));
    };
    const spot = (r, road, gap, tries = 14) => {
      while (tries--) {
        const x = ox + rand() * T, z = oz + rand() * T;
        if (free(x, z, r, road, gap)) return { x, z };
      }
      return null;
    };
    const claim = (x, z, r, gap) => taken.push({ x, z, r, gap });
    const solid = (c) => {
      c.reach = Math.hypot(c.hw, c.hd);
      c.cos = Math.cos(c.ry);
      c.sin = Math.sin(c.ry);
      tile.solids.push(c);
    };
    const item = (x, z, make) => {
      const first = b.count;
      b.record = [];
      const it = make();
      Object.assign(it, { x, z, first, count: b.count - first, parts: b.record, tile, reach: it.hw ? it.hw : it.r });
      it.cos = Math.cos(it.ry || 0);
      it.sin = Math.sin(it.ry || 0);
      b.record = null;
      tile.items.push(it);
    };

    const ns = this.isRoad(0, tx), we = this.isRoad(1, tz);
    const roll = rand();
    const theme = (ns || we) && roll < 0.42 ? 'hof' : roll < 0.62 ? 'kakteen' : roll < 0.9 ? 'felsen' : 'leer';

    // Alte Häuser stehen mit der Veranda zur Straße
    if (theme === 'hof') {
      const axis = ns ? 0 : 1, line = ns ? tx : tz;
      const count = 1 + Math.floor(rand() * 2.4);
      for (let i = 0, tries = 0; i < count && tries < 24; tries++) {
        const along = (axis ? ox : oz) + 9 + rand() * (T - 18);
        const side = rand() < 0.5 ? -1 : 1;
        const m = this.roadAt(axis, line, along) + side * (HALF + 9.5 + rand() * 4);
        const x = axis ? along : m, z = axis ? m : along;
        const small = i > 0 && rand() < 0.4;
        const r = small ? 2.8 : 6.4;
        if (!free(x, z, r, 1.8, 6)) continue;
        const ry = axis ? (side > 0 ? Math.PI : 0) : (side > 0 ? -Math.PI / 2 : Math.PI / 2);
        solid(small ? tower(b, x, z, ry) : cabin(b, x, z, ry, rand));
        claim(x, z, r, 6);
        i++;
        // Zaun neben dem Haus
        if (!small) {
          const n = 2 + Math.floor(rand() * 3), dir = rand() < 0.5 ? -1 : 1;
          for (let k = 0; k < n; k++) {
            const off = dir * (7.6 + k * 3), fx = axis ? x + off : x - side * 4, fz = axis ? z - side * 4 : z + off;
            if (free(fx, fz, 1.6, 0.6, 0) || (k && free(fx, fz, 1.4, 0.4, -1.4))) {
              item(fx, fz, () => fence(b, fx, fz, axis ? 0 : Math.PI / 2));
              claim(fx, fz, 1.2, 0);
            }
          }
          for (let k = 0; k < 4; k++) {
            const a = rand() * Math.PI * 2, d = 7.4 + rand() * 3, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d;
            if (!free(px, pz, 0.8, 0.6, 0.1)) continue;
            item(px, pz, () => (rand() < 0.5 ? barrel : crate)(b, px, pz, rand));
            claim(px, pz, 0.8, 0.1);
          }
        }
      }
    }

    // Ein paar Sachen neben dem Startplatz, damit das Startbild lebt
    if (tx === 1 && tz === 0) {
      const props = [[-6, -9.5, cactus], [-9.5, -8.6, bush], [4, -9, barrel], [5.6, -9.6, barrel], [9.5, 9.2, cactus], [-2, 9.6, crate], [12.4, -9.4, cactus]];
      for (const [dx, dz, make] of props) {
        const x = s.x + dx, z = this.roadAt(1, 0, x) + dz;
        if (!free(x, z, 0.7, 0.5, 0.1)) continue;
        item(x, z, () => make(b, x, z, rand));
        claim(x, z, 0.7, 0.4);
      }
    }

    const rocks = { hof: 2, kakteen: 2, felsen: 6, leer: 1 }[theme] + Math.floor(rand() * 2);
    for (let i = 0; i < rocks; i++) {
      const size = rand() < 0.3 ? 2 + rand() * 0.8 : 0.8 + rand() * 1.1;
      const p = spot(size * 2.6, 2.5, 7.5);
      if (!p) continue;
      for (const c of rock(b, p.x, p.z, size, rand)) solid(c);
      claim(p.x, p.z, size * 2.6, 7.5);
    }

    // Strommasten und Schilder an der Straße
    const roadside = (axis, line, start) => {
      const side = hash(this.seed, line, axis, 3) % 2 ? 1 : -1;
      for (let i = 0; i < 3; i++) {
        const a = start + 10.6 + i * 21.3, m = this.roadAt(axis, line, a) + side * (HALF + 2.6);
        const x = axis ? a : m, z = axis ? m : a;
        if (!free(x, z, 0.4, 1, 0.6)) continue;
        item(x, z, () => pole(b, x, z, axis ? Math.PI / 2 : 0));
        claim(x, z, 0.4, 0.6);
      }
      if (rand() < 0.5) {
        const a = start + 6 + rand() * (T - 12), m = this.roadAt(axis, line, a) - side * (HALF + 2.4);
        const x = axis ? a : m, z = axis ? m : a;
        if (free(x, z, 0.7, 0.8, 0.6)) {
          item(x, z, () => sign(b, x, z, axis ? Math.PI / 2 : 0, rand));
          claim(x, z, 0.7, 0.6);
        }
      }
    };
    if (ns) roadside(0, tx, oz);
    if (we) roadside(1, tz, ox);

    // Kakteen stehen gern in Gruppen
    const groups = { hof: 3, kakteen: 8, felsen: 4, leer: 3 }[theme];
    for (let i = 0; i < groups; i++) {
      const c = spot(1, 1, 1.5);
      if (!c) continue;
      const n = 1 + Math.floor(rand() * 4);
      for (let k = 0; k < n; k++) {
        const a = rand() * Math.PI * 2, d = k ? 2 + rand() * 4 : 0;
        const x = c.x + Math.cos(a) * d, z = c.z + Math.sin(a) * d;
        if (!free(x, z, 0.8, 1, 0.6)) continue;
        item(x, z, () => cactus(b, x, z, rand));
        claim(x, z, 0.8, 0.6);
      }
    }
    for (let i = 0; i < 7; i++) {
      const p = spot(0.8, 0.6, 0.5, 4);
      if (!p) continue;
      item(p.x, p.z, () => bush(b, p.x, p.z, rand));
      claim(p.x, p.z, 0.8, 0.5);
    }
  }
}

export const sandDust = DESERT.dust.map(rgb);
export const trackColors = { sand: rgb(DESERT.track), road: rgb('#2f2a3c') };
