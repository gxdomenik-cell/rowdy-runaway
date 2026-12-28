// Endlose Zufallswelt aus Kacheln. Jede Kachel ist ein einziges Mesh.
import * as THREE from '../vendor/three.module.js';
import { POWERUPS, WORLD } from './config.js';
import { Blocks, blockMaterial } from './models.js';
import { BIOMES, GROUND } from './biomes.js';
import { ramp, railing } from './props.js';
import { rampLevel } from './physics.js';

const T = WORLD.tile, HALF = WORLD.roadHalf, CELL = 4, N = T / CELL;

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
const NAMES = ['wueste', 'land', 'stadt', 'schnee'];
const mod = (a, n) => ((a % n) + n) % n;

export class World {
  constructor(scene) {
    this.scene = scene;
    this.tiles = new Map();
    this.seed = 1;
    this.force = null;          // Testhilfe: nur ein Biom
    this.onBuild = () => {};
    this.onDrop = () => {};
  }

  reset(seed) {
    for (const t of this.tiles.values()) this.drop(t);
    this.tiles.clear();
    this.seed = seed | 0;
    // Reihenfolge der Gegenden mischen
    this.order = [...NAMES];
    for (let i = 3; i > 0; i--) {
      const k = hash(this.seed, i, 3, 60) % (i + 1);
      [this.order[i], this.order[k]] = [this.order[k], this.order[i]];
    }
  }

  // -------------------------------------------------------------- Gegenden
  /** Nachbarn haben immer verschiedene Gegenden */
  region(tx, tz) {
    return [Math.floor(tx / WORLD.region), Math.floor(tz / WORLD.region)];
  }
  biomeOf(tx, tz) {
    if (this.force) return this.force;
    const [rx, rz] = this.region(tx, tz);
    return this.order[mod(rx + 2 * rz, 4)];
  }
  /** Gegend an einer Stelle, mit ausgefransten Rändern */
  biomeAt(x, z) {
    const wx = x + (this.noise(x + 900, z) - 0.5) * 34, wz = z + (this.noise(x, z + 900) - 0.5) * 34;
    return this.biomeOf(Math.floor(wx / T), Math.floor(wz / T));
  }

  /** Freie Kachel einer Region ohne Straße, für Geheimorte. null, wenn die Region keinen hat. */
  secretOf(rx, rz) {
    const id = `${rx},${rz}`;
    if (this.secrets?.seed !== this.seed) this.secrets = { seed: this.seed, map: new Map() };
    if (!this.secrets.map.has(id)) {
      let found = null;
      if (hash(this.seed, rx, rz, 80) % 100 < WORLD.secretChance) {
        const n = WORLD.region, first = hash(this.seed, rx, rz, 81) % (n * n);
        for (let i = 0; i < n * n && !found; i++) {
          const q = (first + i * 7) % (n * n), tx = rx * n + (q % n), tz = rz * n + Math.floor(q / n);
          if (!this.isRoad(0, tx) && !this.isRoad(1, tz) && !this.canal(tx, tz) && Math.abs(tx - 1) + Math.abs(tz) > 2) found = { tx, tz, x: (tx + 0.5) * T, z: (tz + 0.5) * T };
        }
      }
      this.secrets.map.set(id, found);
    }
    return this.secrets.map.get(id);
  }

  /** In Städten fließt ein Kanal durch die ganze Gegend */
  canal(tx, tz) {
    if (this.biomeOf(tx, tz) !== 'stadt') return null;
    const n = WORLD.region, [rx, rz] = this.region(tx, tz), first = hash(this.seed, rx, rz, 90) % n;
    for (let i = 0; i < n; i++) {
      const c = rx * n + ((first + i) % n);
      if (this.isRoad(0, c) || c === 1) continue;
      return c === tx ? { first: tz === rz * n, last: tz === rz * n + n - 1 } : null;
    }
    return null;
  }

  // -------------------------------------------------------------- Straßen
  // Straßen sind endlose Linien in Nord-Süd- (axis 0) und West-Ost-Richtung (axis 1).
  // Je zwei Kachelreihen gibt es eine. Am Kachelrand liegt ihr Versatz fest, deshalb gehen sie immer weiter.
  isRoad(axis, line) {
    const g = Math.floor(line / 2);
    const pick = g === 0 ? 0 : hash(this.seed, g, axis, 7) % 2;
    return line === g * 2 + pick;
  }

  bend(axis, line, edge) {
    const near = (e) => BIOMES[axis ? this.biomeOf(e, line) : this.biomeOf(line, e)].bend;
    return (unit(this.seed, line, edge, 20 + axis) * 2 - 1) * WORLD.roadBend * Math.min(near(edge), near(edge - 1));
  }

  /** Seitliche Lage der Straßenmitte an der Stelle along */
  roadAt(axis, line, along) {
    const k = Math.floor(along / T), f = along / T - k;
    const s = f * f * (3 - 2 * f);
    const a = this.bend(axis, line, k), b = this.bend(axis, line, k + 1);
    return line * T + T / 2 + a + (b - a) * s;
  }

  roadSlope(axis, line, along) {
    return this.roadAt(axis, line, along + 0.5) - this.roadAt(axis, line, along - 0.5);
  }

  sideOf(axis, line) {
    return hash(this.seed, line, axis, 3) % 2 ? 1 : -1;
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

  /** Untergrund: 'road' oder eine Bodenart aus biomes.js */
  surface(x, z) {
    if (this.roadDistance(x, z) < HALF + 0.5) return 'road';
    const tx = Math.floor(x / T), tz = Math.floor(z / T), t = this.tiles.get(key(tx, tz));
    if (!t) return BIOMES[this.biomeOf(tx, tz)].base;
    return t.cells[Math.min(N - 1, Math.floor((x - tx * T) / CELL)) * N + Math.min(N - 1, Math.floor((z - tz * T) / CELL))];
  }

  hasWater(x, z, r) {
    for (let tx = Math.floor((x - r) / T); tx <= Math.floor((x + r) / T); tx++) {
      for (let tz = Math.floor((z - r) / T); tz <= Math.floor((z + r) / T); tz++) if (this.tiles.get(key(tx, tz))?.wet) return true;
    }
    return false;
  }

  /** Höhe einer Schanze an dieser Stelle, sonst 0 */
  rampHeight(x, z) {
    const t = this.tiles.get(key(Math.floor(x / T), Math.floor(z / T)));
    if (!t || !t.ramps.length) return 0;
    for (const s of t.ramps) {
      const dx = x - s.x, dz = z - s.z, lx = dx * s.cos - dz * s.sin, lz = dx * s.sin + dz * s.cos;
      if (Math.abs(lx) < s.hw + 0.3 && Math.abs(lz) < s.hd) return rampLevel(s, lz);
    }
    return 0;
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
    for (const it of t.items) if (it.mesh) this.scene.remove(it.mesh);
    this.onDrop(t);
  }

  tileAt(tx, tz) {
    return this.tiles.get(key(tx, tz));
  }

  has(x, z) {
    return this.tiles.has(key(Math.floor(x / T), Math.floor(z / T)));
  }

  /** Ruft fn für alle Körper im Umkreis auf und zählt sie. list: 'solids', 'items' oder 'ramps' */
  near(list, x, z, r, fn) {
    const x0 = Math.floor((x - r) / T), x1 = Math.floor((x + r) / T);
    const z0 = Math.floor((z - r) / T), z1 = Math.floor((z + r) / T);
    let n = 0;
    for (let tx = x0; tx <= x1; tx++) {
      for (let tz = z0; tz <= z1; tz++) {
        const t = this.tiles.get(key(tx, tz));
        if (!t) continue;
        for (const s of t[list]) {
          const dx = s.x - x, dz = s.z - z, m = r + s.reach;
          if (dx * dx + dz * dz < m * m) n++, fn(s);
        }
      }
    }
    return n;
  }

  /** Loses Teil mit eigenem Modell aufstellen, zum Beispiel eine Straßensperre */
  addLoose(item) {
    const tile = this.tiles.get(key(Math.floor(item.x / T), Math.floor(item.z / T)));
    if (!tile) return;
    const c = Math.cos(item.ry), s = Math.sin(item.ry);
    item.parts = item.parts.map((p) => ({ ...p, x: item.x + p.x * c, z: item.z - p.x * s, ry: item.ry }));
    Object.assign(item, { tile, cos: c, sin: s, reach: Math.hypot(item.hw || item.r, item.hd || 0) });
    this.scene.add(item.mesh);
    tile.items.push(item);
  }

  /** Zerbrechliches verschwinden lassen: Seine Ecken fallen auf einen Punkt zusammen. */
  smash(item) {
    if (item.gone) return;
    item.gone = true;
    const items = item.tile.items;
    items.splice(items.indexOf(item), 1);
    if (item.mesh) return void this.scene.remove(item.mesh);
    const p = item.tile.mesh.geometry.attributes.position;
    p.array.fill(0, item.first * 3, (item.first + item.count) * 3);
    p.addUpdateRange(item.first * 3, item.count * 3);
    p.needsUpdate = true;
  }

  // -------------------------------------------------------------- Bauen
  build(tx, tz) {
    const biome = this.biomeOf(tx, tz), look = BIOMES[biome], rand = randomFrom(hash(this.seed, tx, tz, 1));
    const b = new Blocks(), ox = tx * T, oz = tz * T;
    const tile = { tx, tz, biome, cx: ox + T / 2, cz: oz + T / 2, solids: [], items: [], ramps: [], parked: [], coins: [], power: null, secret: null, wet: false, mesh: null, cells: new Array(N * N) };
    // Grundboden, an den Rändern greifen die Gegenden ineinander
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) tile.cells[i * N + j] = BIOMES[this.biomeAt(ox + (i + 0.5) * CELL, oz + (j + 0.5) * CELL)].base;

    const [rx, rz] = this.region(tx, tz), sec = this.secretOf(rx, rz);
    const k = this.kit(b, tile, biome, rand);
    k.secret = !!sec && sec.tx === tx && sec.tz === tz;
    look.cells(k);
    this.ground(b, tile, rand);
    this.roads(b, tile, look, rand, k);
    look.build(k);
    this.treasure(k);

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
    this.onBuild(tile);
  }

  /** Baukasten für biomes.js: Platz suchen, belegen und Sachen aufstellen */
  kit(b, tile, biome, rand) {
    const world = this, { tx, tz } = tile, ox = tx * T, oz = tz * T, taken = [], s = this.start();
    const firstTiles = Math.abs(tx - 1) + Math.abs(tz) <= 2;
    const k = {
      b, tile, biome, rand, world, tx, tz, ox, oz, T, HALF, theme: '', site: null, secret: false,
      ns: this.isRoad(0, tx), we: this.isRoad(1, tz),
      set(i, j, surf) {
        tile.cells[i * N + j] = surf;
        if (surf === 'wasser') tile.wet = true;
      },
      /** Platz frei? hw/hd: halbe Größe, road: Abstand zum Straßenrand, gap: Durchfahrt zum Nachbarn */
      free(x, z, hw, hd, road, gap) {
        if (x < ox + hw + 0.3 || x > ox + T - hw - 0.3 || z < oz + hd + 0.3 || z > oz + T - hd - 0.3) return false;
        if (firstTiles) {
          if (Math.hypot(x - s.x, z - s.z) < Math.max(hw, hd) + 6.5) return false;
          if (hw > 1.3 && x > s.x - 12 && x < s.x + 45 && Math.abs(z - s.z) < 15) return false; // in Startrichtung bleibt die Bahn frei
        }
        for (const t of taken) {
          const g = Math.max(gap, t.gap);
          if (Math.abs(x - t.x) < t.hw + hw + g && Math.abs(z - t.z) < t.hd + hd + g) return false;
        }
        for (const dx of [-hw, 0, hw]) for (const dz of [-hd, 0, hd]) {
          if (world.roadDistance(x + dx, z + dz) < HALF + road) return false;
          const c = tile.cells[Math.min(N - 1, Math.max(0, Math.floor((x + dx - ox) / CELL))) * N + Math.min(N - 1, Math.max(0, Math.floor((z + dz - oz) / CELL)))];
          if (c === 'wasser' || c === 'eis') return false;
        }
        return true;
      },
      spot(r, road, gap, tries = 14) {
        while (tries--) {
          const x = ox + rand() * T, z = oz + rand() * T;
          if (k.free(x, z, r, r, road, gap)) return { x, z };
        }
        return null;
      },
      claim: (x, z, hw, hd, gap) => taken.push({ x, z, hw, hd, gap }),
      solid(c) {
        c.reach = Math.hypot(c.hw, c.hd);
        c.cos = Math.cos(c.ry);
        c.sin = Math.sin(c.ry);
        tile.solids.push(c);
      },
      item(x, z, r, gap, make) {
        const first = b.count;
        b.record = [];
        const it = make();
        Object.assign(it, { x, z, first, count: b.count - first, parts: b.record, tile, reach: it.hw ? Math.hypot(it.hw, it.hd) : it.r });
        it.cos = Math.cos(it.ry || 0);
        it.sin = Math.sin(it.ry || 0);
        b.record = null;
        tile.items.push(it);
        taken.push({ x, z, hw: r, hd: r, gap });
      },
      ramp(x, z, ry, colors) {
        const c = ramp(b, x, z, ry, colors);
        Object.assign(c, { reach: Math.hypot(c.hw, c.hd), cos: Math.cos(ry), sin: Math.sin(ry) });
        tile.ramps.push(c);
        k.claim(x, z, 3.8, 3.8, 4);
      },
      park(x, z, h, more = {}) {
        tile.parked.push({ x, z, h, tile, ...more });
        if (!more.secret) k.claim(x, z, 1.5, 2.3, 0.4);
      },
    };
    return k;
  }

  /** Weiches Rauschen für Farbflecken und ausgefranste Ränder */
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

  ground(b, tile, rand) {
    const { cells } = tile, ox = tile.tx * T, oz = tile.tz * T, WATER = -0.5;
    for (let j = 0; j < N; j++) {
      // Gleiche Felder nebeneinander werden eine Fläche, das spart Ecken.
      let from = 0, last = null;
      for (let i = 0; i <= N; i++) {
        let id = null;
        if (i < N) {
          const v = this.noise(ox + (i + 0.5) * CELL, oz + (j + 0.5) * CELL);
          id = cells[i * N + j] + (v < 0.4 ? 0 : v < 0.6 ? 1 : 2);
        }
        if (id === last) continue;
        if (last) {
          const surf = last.slice(0, -1);
          b.rect(ox + ((from + i) / 2) * CELL, oz + (j + 0.5) * CELL, (i - from) * CELL, CELL, surf === 'wasser' ? WATER : 0, GROUND[surf][+last.slice(-1)]);
        }
        from = i;
        last = id;
      }
    }
    b.place(0, 0);
    // Uferkanten, Wellen, Eisrisse und Gehwegplatten
    const bank = BIOMES[tile.biome].bank, canal = tile.biome === 'stadt' && this.canal(tile.tx, tile.tz);
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
      const surf = cells[i * N + j], x = ox + (i + 0.5) * CELL, z = oz + (j + 0.5) * CELL;
      if (surf === 'wasser') {
        const wet = (a, c) => (c < 0 || c >= N ? !!canal : a < 0 || a >= N ? false : cells[a * N + c] === 'wasser');
        if (!wet(i - 1, j)) b.box(x - 2.2, WATER, z, 0.5, 0.56, 4.4, bank);
        if (!wet(i + 1, j)) b.box(x + 2.2, WATER, z, 0.5, 0.56, 4.4, bank);
        if (!wet(i, j - 1)) b.box(x, WATER, z - 2.2, 4.4, 0.56, 0.5, bank);
        if (!wet(i, j + 1)) b.box(x, WATER, z + 2.2, 4.4, 0.56, 0.5, bank);
        if (rand() < 0.4) b.rect(x + rand() - 0.5, z + rand() * 2 - 1, 1.2 + rand(), 0.22, WATER + 0.03, '#8fd4f5');
      } else if (surf === 'eis') {
        if (rand() < 0.3) b.rect(x, z, 0.14, 2 + rand() * 1.6, 0.02, '#e6f8ff').rect(x + 0.6, z + 0.5, 1.2, 0.14, 0.02, '#e6f8ff');
      } else if (surf === 'pflaster') {
        if (rand() < 0.3) b.rect(x + (rand() < 0.5 ? 1 : -1), z + (rand() < 0.5 ? 1 : -1), 1.9, 1.9, 0.02, rand() < 0.5 ? '#a8a2ae' : '#cdc7d2');
      } else if (rand() < 0.07 && this.roadDistance(x, z) > HALF + 3) {
        const s = 0.25 + rand() * 0.35, w = 1.6 + rand() * 1.6;
        if (surf === 'sand') rand() < 0.5 ? b.rect(x, z, w, 0.5, 0.02, '#d98d40').rect(x + 0.6, z + 0.8, w * 0.7, 0.4, 0.02, '#d98d40') : b.box(x, 0, z, s, s * 0.7, s, '#c9713f').box(x + s, 0, z, s * 0.6, s * 0.5, s * 0.6, '#d9854e');
        else if (surf === 'gras') {
          b.box(x, 0, z, 0.16, 0.4, 0.16, '#a8d670').box(x + 0.3, 0, z + 0.1, 0.16, 0.3, 0.16, '#5d9c39');
          if (rand() < 0.6) b.box(x - 0.4, 0, z + 0.3, 0.24, 0.3, 0.24, ['#ffffff', '#ffd34d', '#ff86ae'][Math.floor(rand() * 3)], { shade: 1 });
        } else if (surf === 'schnee') b.box(x, 0, z, w, 0.22, w * 0.7, '#ffffff', { shade: 0.92 });
      }
    }
  }

  roads(b, tile, look, rand, k) {
    const { tx, tz } = tile, { ns, we } = k, col = look.road, parts = 16, seg = T / parts, city = tile.biome === 'stadt';
    const ribbon = (axis, line, start, half, y, color) => {
      for (let i = 0; i < parts; i++) {
        const a0 = start + i * seg, a1 = a0 + seg;
        const m0 = this.roadAt(axis, line, a0), m1 = this.roadAt(axis, line, a1);
        const k0 = Math.hypot(1, this.roadSlope(axis, line, a0)), k1 = Math.hypot(1, this.roadSlope(axis, line, a1));
        const l0 = m0 - half * k0, r0 = m0 + half * k0, l1 = m1 - half * k1, r1 = m1 + half * k1;
        if (axis === 0) b.quad([l0, a0], [l1, a1], [r1, a1], [r0, a0], y, color);
        else b.quad([a0, r0], [a1, r1], [a1, l1], [a0, l0], y, color);
      }
    };
    const both = (half, y, color) => {
      if (ns) ribbon(0, tx, tz * T, half, y, color);
      if (we) ribbon(1, tz, tx * T, half, y + 0.002, color);
    };
    both(HALF + (city ? 2.2 : 1.1), 0.03, col.shoulder);
    both(HALF, 0.05, col.edge);
    both(HALF - (city ? 0.3 : 0.55), 0.07, col.road);

    const line = (axis, l, start, cross) => {
      const at = (a) => {
        const m = this.roadAt(axis, l, a), s = this.roadSlope(axis, l, a), u = 1 / Math.hypot(1, s), v = s * u;
        const x = axis ? a : m, z = axis ? m : a;
        const other = cross ? Math.abs(axis ? x - this.roadAt(0, tx, z) : z - this.roadAt(1, tz, x)) : 99;
        return { x, z, dx: axis ? u : v, dz: axis ? v : u, other };
      };
      // Rechteck entlang der Straße, off seitlich versetzt
      const bar = (p, off, len, wide, y, color) => {
        const cx = p.x - p.dz * off, cz = p.z + p.dx * off, ax = p.dx * len, az = p.dz * len, px = -p.dz * wide, pz = p.dx * wide;
        b.quad([cx - ax + px, cz - az + pz], [cx + ax + px, cz + az + pz], [cx + ax - px, cz + az - pz], [cx - ax - px, cz - az - pz], y, color);
      };
      for (let i = 0; i < 8; i++) {
        const p = at(start + (i + 0.5) * 8);
        if (p.other < HALF + 3.5) continue;
        bar(p, 0, 1.7, 0.16, 0.09, col.line);
        if (!city && rand() < 0.6) {
          const side = (rand() < 0.5 ? -1 : 1) * (HALF - rand() * 0.8);
          b.rect(p.x + p.dz * side, p.z + p.dx * side, 0.8 + rand() * 1.6, 0.7 + rand(), 0.085, GROUND[look.base][1]);
        }
      }
      // Zebrastreifen vor Kreuzungen in der Stadt
      if (city && cross) for (let a = start + 1; a < start + T; a += 0.5) {
        const p = at(a), q = at(a + 0.5), edge = HALF + 2.2;
        if ((p.other - edge) * (q.other - edge) < 0) for (let n = -3; n <= 3; n++) bar(p, n * 1.2, 1.2, 0.33, 0.095, col.line);
      }
      // Brücken: Geländer und Brückenrand über dem Wasser
      for (let i = 0; i < N && tile.wet; i++) {
        const p = at(start + (i + 0.5) * CELL), c = tile.cells[Math.floor((p.x - tx * T) / CELL) * N + Math.floor((p.z - tz * T) / CELL)];
        if (c !== 'wasser') continue;
        const ry = Math.atan2(p.dx, p.dz);
        for (const s of [-1, 1]) {
          const x = p.x - p.dz * s * (HALF + 1.9), z = p.z + p.dx * s * (HALF + 1.9);
          b.place(x, z, ry).box(0, -0.6, 0, 0.7, 0.72, 4.3, '#8f8896').place(0, 0);
          k.item(x, z, 0.4, 0, () => railing(b, x, z, ry + Math.PI / 2));
          b.place(0, 0);
        }
      }
    };
    if (ns) line(0, tx, tz * T, we);
    if (we) line(1, tz, tx * T, ns);
  }

  /** Münzen und Power-ups verteilen */
  treasure(k) {
    const { rand, tile } = k;
    for (const [on, axis, line, start] of [[k.ns, 0, k.tx, k.oz], [k.we, 1, k.tz, k.ox]]) {
      if (!on || rand() > WORLD.coinRoad) continue;
      const a = start + 6 + rand() * (T - 26), off = (rand() < 0.5 ? -1 : 1) * 2.4;
      for (let i = 0; i < 5; i++) {
        const q = a + i * 2.8, m = this.roadAt(axis, line, q) + off;
        tile.coins.push(axis ? { x: q, z: m } : { x: m, z: q });
      }
    }
    // Abseits: über Schanzen oder im Bogen
    const r = tile.ramps[0];
    if (r) for (let i = 0; i < 4; i++) tile.coins.push({ x: r.x + r.sin * (8 + i * 2.8), z: r.z + r.cos * (8 + i * 2.8), y: 2.9 - i * 0.55 });
    if (rand() < WORLD.coinField) {
      const p = k.spot(5, 1, 0.5);
      if (p) for (let i = 0, a = rand() * 6; i < 5; i++) tile.coins.push({ x: p.x + Math.cos(a + i * 0.75) * 4, z: p.z + Math.sin(a + i * 0.75) * 4 });
    }
    if (tile.secret) for (let i = 0; i < 8; i++) tile.coins.push({ x: tile.secret.x + Math.cos((i * Math.PI) / 4) * 4.4, z: tile.secret.z + Math.sin((i * Math.PI) / 4) * 4.4 });
    if (rand() < WORLD.powerChance) {
      const p = k.spot(1.4, 0.8, 1.2);
      if (p) tile.power = { ...p, id: Object.keys(POWERUPS)[Math.floor(rand() * 4)] };
    }
  }
}
