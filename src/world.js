// Die sichtbare Welt: baut die feste Karte aus karte.js stückweise rund um den Spieler auf.
// Jede Kachel ist ein einziges Mesh. Was weit weg ist, wird wieder entfernt.
import * as THREE from '../vendor/three.module.js';
import { POWERUPS, WORLD } from './config.js';
import { Blocks, blockMaterial } from './models.js';
import { BANK, GROUND, ROAD, WATER, dress } from './biomes.js';
import { pier, ramp, railing } from './props.js';
import { rampLevel } from './physics.js';
import * as K from './karte.js';

const T = WORLD.tile, CELL = 4, N = T / CELL, DEEP = -0.5; // DEEP: Höhe der Wasserfläche
const key = K.tileKey;
const BASE = { wueste: 'sand', land: 'gras', schnee: 'schnee', stadt: 'pflaster', strand: 'strand' };

/** Mischfarben für weiche Übergänge, als fertige Farbtexte */
const mixes = new Map();
function mix(a, b, t) {
  if (!t) return a;
  const id = `${a}${b}${t}`;
  if (!mixes.has(id)) mixes.set(id, `#${new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString()}`);
  return mixes.get(id);
}

export class World {
  constructor(scene) {
    this.scene = scene;
    this.tiles = new Map();
    this.force = null;          // Testhilfe: Start nur in dieser Gegend
    this.begin = { x: 0, z: 0, h: 0 };
    this.onBuild = () => {};
    this.onDrop = () => {};
  }

  /** Neue Runde: Die Karte bleibt gleich, nur Startplatz und Münzen wechseln. */
  reset(seed) {
    for (const t of this.tiles.values()) this.drop(t);
    this.tiles.clear();
    this.seed = seed | 0;
    this.begin = K.startAt(K.randomFrom(this.seed), this.force);
  }

  start() {
    return this.begin;
  }

  biomeAt(x, z) {
    return K.biomeAt(x, z);
  }

  /** Untergrund, siehe SURFACES in config.js */
  surface(x, z) {
    const road = K.onRoad(x, z);
    if (road) return road === 'road' ? 'road' : 'feld';
    const t = this.tiles.get(key(Math.floor(x / T), Math.floor(z / T)));
    if (!t) return K.land(x, z) < 0 ? 'wasser' : 'gras';
    const i = Math.min(N - 1, Math.floor((x - t.x0) / CELL)), j = Math.min(N - 1, Math.floor((z - t.z0) / CELL)), n = i * N + j;
    let s = t.cells[n];
    if (t.shore[n]) {
      const a = (x - t.x0) / CELL - i, b = (z - t.z0) / CELL - j, f = t.level; // Uferlinie genau wie im Bild
      s = (f[n * 4] * (1 - a) + f[n * 4 + 1] * a) * (1 - b) + (f[n * 4 + 3] * (1 - a) + f[n * 4 + 2] * a) * b < 0 ? 'wasser' : t.soil[n] || 'sand';
    }
    return s === 'wasser' && K.onPier(x, z) ? 'pflaster' : s;
  }

  hasWater(x, z, r) {
    for (let tx = Math.floor((x - r) / T); tx <= Math.floor((x + r) / T); tx++) {
      for (let tz = Math.floor((z - r) / T); tz <= Math.floor((z + r) / T); tz++) if (this.tiles.get(key(tx, tz))?.wet) return true;
    }
    return false;
  }

  /** Höhe einer Schanze an dieser Stelle, sonst 0 */
  rampHeight(x, z) {
    let h = 0;
    this.near('ramps', x, z, 0.3, (s) => {
      const dx = x - s.x, dz = z - s.z, lx = dx * s.cos - dz * s.sin, lz = dx * s.sin + dz * s.cos;
      if (Math.abs(lx) < s.hw + 0.3 && Math.abs(lz) < s.hd) h = rampLevel(s, lz);
    });
    return h;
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

  has(x, z) {
    return this.tiles.has(key(Math.floor(x / T), Math.floor(z / T)));
  }

  /** Ruft fn für alle Körper im Umkreis auf und zählt sie. list: 'solids', 'items' oder 'ramps' */
  near(list, x, z, r, fn) {
    const q = r + (list === 'solids' ? 16 : 4); // große Häuser ragen in die Nachbarkachel
    const x0 = Math.floor((x - q) / T), x1 = Math.floor((x + q) / T);
    const z0 = Math.floor((z - q) / T), z1 = Math.floor((z + q) / T);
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
    const rand = K.randomFrom(K.hash(4711, tx, tz, 1)), b = new Blocks(), ox = tx * T, oz = tz * T;
    const tile = { tx, tz, x0: ox, z0: oz, cx: ox + T / 2, cz: oz + T / 2, solids: [], items: [], ramps: [], parked: [], coins: [], power: null, secret: null, wet: false, mesh: null, cells: new Array(N * N), soil: new Array(N * N), area: new Array(N * N), shore: new Uint8Array(N * N), level: new Float32Array(N * N * 4) };
    this.ground(b, tile, rand);
    this.roads(b, tile, rand);
    const k = this.kit(b, tile, rand);
    for (const p of K.piersNear(tx, tz) || []) {
      if (Math.floor(p.x / T) !== tx || Math.floor(p.z / T) !== tz) continue;
      pier(b, p);
      // Am Steg liegen Boote zum Einsteigen
      for (const side of [-1, 1]) {
        const kind = p.big ? (side > 0 ? 'bertha' : 'krabbe') : rand() < 0.6 ? 'flitzwelle' : 'krabbe', far = p.hd * (p.big ? 0.42 : 0.5), off = side * (p.hw + (kind === 'bertha' ? 3.6 : kind === 'krabbe' ? 2.4 : 1.8));
        const x = p.x + p.dx * far - p.dz * off, z = p.z + p.dz * far + p.dx * off;
        if ((side > 0 || p.big || rand() < 0.5) && K.coast(x, z) < -3.5 && K.coast(x + p.dx * 5, z + p.dz * 5) < -4) tile.parked.push({ x, z, h: p.ry, tile, kind, boat: true, plain: true });
      }
      // Boote prallen vom Steg ab, Autos fahren darüber
      tile.solids.push({ x: p.x + p.dx * 4, z: p.z + p.dz * 4, hw: p.hw - 0.4, hd: p.hd - 4.4, ry: p.ry, cos: p.cos, sin: p.sin, top: 1, reach: p.hd, kind: 'steg', sea: true });
    }
    b.place(0, 0);
    dress(k);
    b.place(0, 0);
    this.treasure(k, K.randomFrom(K.hash(this.seed, tx, tz, 2)));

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

  /** Baukasten für biomes.js: Platz prüfen, belegen und Sachen aufstellen */
  kit(b, tile, rand) {
    const { tx, tz, x0: ox, z0: oz } = tile, taken = [];
    const at = (x, z) => Math.min(N - 1, Math.max(0, Math.floor((x - ox) / CELL))) * N + Math.min(N - 1, Math.max(0, Math.floor((z - oz) / CELL)));
    const k = {
      b, tile, rand, tx, tz, ox, oz, T,
      cell: (x, z) => tile.cells[at(x, z)],
      areaAt: (x, z) => tile.area[at(x, z)],
      /** Liegt der Kreis ganz in dieser Kachel? */
      inside: (x, z, r) => x > ox + r && x < ox + T - r && z > oz + r && z < oz + T - r,
      /** Platz frei? r: Größe, road: Abstand zum Straßenrand, own: der eigene Häuserplatz zählt nicht */
      clear(x, z, r, road, own = null) {
        if (K.roadEdge(x, z) < r + road) return false;
        for (const t of taken) if (Math.hypot(x - t.x, z - t.z) < t.r + r + t.gap) return false;
        for (const p of tile.parked) if (Math.hypot(x - p.x, z - p.z) < r + 2.6) return false;
        if (!own && K.lotAt(x, z, r)) return false;
        return !own || (Math.abs((x - own.x) * own.cos - (z - own.z) * own.sin) < own.hw && Math.abs((x - own.x) * own.sin + (z - own.z) * own.cos) < own.hd);
      },
      claim: (x, z, r, gap = 0.6) => taken.push({ x, z, r, gap }),
      solids(list) {
        for (const c of list) {
          c.reach = Math.hypot(c.hw, c.hd);
          c.cos = Math.cos(c.ry);
          c.sin = Math.sin(c.ry);
          tile.solids.push(c);
        }
      },
      item(x, z, r, make) {
        const first = b.count;
        b.record = [];
        const it = make();
        Object.assign(it, { x, z, first, count: b.count - first, parts: b.record, tile, reach: it.hw ? Math.hypot(it.hw, it.hd) : it.r });
        it.cos = Math.cos(it.ry || 0);
        it.sin = Math.sin(it.ry || 0);
        b.record = null;
        tile.items.push(it);
        taken.push({ x, z, r, gap: 0.5 });
      },
      ramp(x, z, ry, colors) {
        const c = ramp(b, x, z, ry, colors);
        Object.assign(c, { reach: Math.hypot(c.hw, c.hd), cos: Math.cos(ry), sin: Math.sin(ry) });
        tile.ramps.push(c);
        k.claim(x, z, 3.8, 1.5);
      },
      park(x, z, h, more = {}) {
        tile.parked.push({ x, z, h, tile, ...more });
      },
    };
    return k;
  }

  ground(b, tile, rand) {
    const { cells, soil, area, shore, level, x0: ox, z0: oz } = tile, reg = {}, M = N + 2; // ein Rand von einem Feld gehört zum Nachbarn, damit nichts an Kachelgrenzen bricht
    const seas = new Float32Array((M + 1) ** 2), lakes = new Float32Array((M + 1) ** 2), edge = new Float32Array((M + 1) ** 2);
    for (let i = 0; i <= M; i++) for (let j = 0; j <= M; j++) {
      const q = i * (M + 1) + j, x = ox + (i - 1) * CELL, z = oz + (j - 1) * CELL, sea = (seas[q] = K.coast(x, z)), lake = (lakes[q] = K.lake(x, z)), river = K.river(x, z);
      // Seen im Schnee sind zugefroren, dort zählt nur das übrige Wasser
      edge[q] = lake < 40 && K.region(x, z, reg).a === 'schnee' ? Math.min(sea, Math.max(river, -lake)) : Math.min(sea, lake, river);
    }
    const mean = (list, i, j) => (list[i * (M + 1) + j] + list[(i + 1) * (M + 1) + j] + list[i * (M + 1) + j + 1] + list[(i + 1) * (M + 1) + j + 1]) / 4;
    const kinds = new Array(M * M), tops = new Array(M * M), colors = new Array(M * M);
    for (let i = 0; i < M; i++) for (let j = 0; j < M; j++) {
      const n = i * M + j, x = ox + (i - 0.5) * CELL, z = oz + (j - 0.5) * CELL, inner = i && j && i <= N && j <= N ? (i - 1) * N + j - 1 : -1;
      const sea = mean(seas, i, j), wet = mean(edge, i, j), v = K.noise(x, z, 27, 41) * 0.68 + K.noise(x, z, 9, 42) * 0.32, shade = v < 0.4 ? 0 : v < 0.6 ? 1 : 2;
      let kind, place, color;
      if (wet > -6) {
        K.region(x, z, reg);
        const town = K.cityAt(x, z), snow = reg.a === 'schnee', inCity = town.town?.city && !snow && town.k < 1 + (K.noise(x, z, 20, 40) - 0.5) * 0.12;
        const beach = 15 + (K.noise(x, z, 60, 43) - 0.5) * 22;
        place = reg.a;
        if (snow && mean(lakes, i, j) < 0) (kind = 'eis'), (color = GROUND.eis[shade]);
        else if (sea < beach && !snow && !(inCity && sea > 6)) (place = 'strand'), (kind = 'sand'), (color = GROUND.strand[shade]);
        else if (inCity) {
          place = 'stadt';
          kind = town.k > 0.55 && K.noise(x, z, 46, 44) > 0.7 - (town.k - 0.55) * 0.55 ? 'gras' : 'pflaster';
          color = GROUND[kind][shade];
        } else if (reg.a === 'land' && reg.t < 0.2 && town.k > 1.25 && sea > 60 && K.forest(x, z) < 0.46 && this.acre(x, z) > 0.62) (kind = 'feld'), (color = GROUND.feld[shade]); // große, unregelmäßige Äcker
        else {
          kind = BASE[reg.a];
          const t = Math.round(Math.max(0, Math.min(1, reg.t * 2 + (v - 0.5) * 0.5)) * 5) / 10;
          color = reg.t > 0.02 ? mix(GROUND[kind][shade], GROUND[BASE[reg.b]][shade], t) : GROUND[kind][shade];
        }
        tops[n] = color;
      }
      if (inner >= 0) soil[inner] = kind;
      if (wet < 0) {
        const depth = sea < 0 ? -sea + (v - 0.5) * 14 : -wet * 1.4;
        kind = 'wasser';
        color = WATER[depth < 7 ? 0 : depth < 20 ? 1 : depth < 48 ? 2 : depth < 110 ? 3 : 4];
      }
      kinds[n] = kind;
      colors[n] = color;
      if (inner < 0) continue;
      cells[inner] = kind;
      area[inner] = place || 'meer';
      const a = edge[i * (M + 1) + j], c = edge[(i + 1) * (M + 1) + j], d = edge[(i + 1) * (M + 1) + j + 1], f = edge[i * (M + 1) + j + 1];
      level.set([a, c, d, f], inner * 4);
      if (kind === 'wasser' || Math.min(a, c, d, f) < 0) tile.wet = true;
      shore[inner] = Math.min(a, c, d, f) < 0 && Math.max(a, c, d, f) >= 0 ? 1 : 0;
    }

    // Gleiche Felder nebeneinander werden eine Fläche, das spart Ecken. Uferfelder kommen gleich einzeln.
    for (let j = 1; j <= N; j++) for (let i = 1, from = 1; i <= N; i++) {
      const n = i * M + j, own = shore[(i - 1) * N + j - 1];
      if (!own && i < N && !shore[i * N + j - 1] && colors[n] === colors[n + M] && (kinds[n] === 'wasser') === (kinds[n + M] === 'wasser')) continue;
      if (!own) b.rect(ox + ((from + i) / 2 - 0.5) * CELL, oz + (j - 0.5) * CELL, (i + 1 - from) * CELL, CELL, kinds[n] === 'wasser' ? DEEP : 0, colors[n]);
      from = i + 1;
    }
    // Schräge Ecken: aus Treppenstufen zwischen zwei Farben werden gerade Kanten
    const cut = new Uint8Array(N * N), H = CELL / 2;
    for (let i = 1; i <= N; i++) for (let j = 1; j <= N; j++) {
      const n = i * M + j, m = (i - 1) * N + j - 1, x = ox + (i - 0.5) * CELL, z = oz + (j - 0.5) * CELL, water = kinds[n] === 'wasser';
      if (shore[m]) continue;
      for (const [di, dj] of [[1, 1], [1, -1], [-1, -1], [-1, 1]]) {
        const s = n + di * M, u = n + dj, c = colors[s];
        if (c === colors[n] || c !== colors[u] || colors[s + dj] === colors[n] || (kinds[s] === 'wasser') !== water || (kinds[u] === 'wasser') !== water) continue;
        const o = H + 0.05, p = [x + di * o, z + dj * o], q = [x + di * o, z - dj * 0.05], r = [x - di * 0.05, z + dj * o]; // etwas größer, sonst blitzt die Naht
        b.poly(di === dj ? [p, q, r] : [p, r, q], (water ? DEEP : 0) + 0.012, c);
        cut[m] = 1;
      }
    }

    // Uferlinien: quer durch die Felder, mit Kante und hellem Saum
    for (let i = 1; i <= N; i++) for (let j = 1; j <= N; j++) {
      const m = (i - 1) * N + j - 1, n = i * M + j;
      if (!shore[m]) continue;
      const x0 = ox + (i - 1) * CELL, z0 = oz + (j - 1) * CELL, at = [[x0, z0 + CELL], [x0 + CELL, z0 + CELL], [x0 + CELL, z0], [x0, z0]], f = [level[m * 4 + 3], level[m * 4 + 2], level[m * 4 + 1], level[m * 4]];
      const dry = [], wet = [];
      let out = null, back = null; // wo die Uferlinie das Feld verlässt und betritt
      for (let k = 0; k < 4; k++) {
        const o = (k + 1) % 4, p = at[k], q = at[o];
        (f[k] < 0 ? wet : dry).push(p);
        if (f[k] < 0 === f[o] < 0) continue;
        const t = f[k] / (f[k] - f[o]), c = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
        dry.push(c);
        wet.push(c);
        if (f[k] < 0) back = c;
        else out = c;
      }
      const near = [n - M, n + M, n - 1, n + 1];
      const land = tops[n] || tops[near.find((q) => tops[q])] || GROUND.strand[1], sea = kinds[n] === 'wasser' ? colors[n] : colors[near.find((q) => kinds[q] === 'wasser')] || WATER[0];
      if (dry.length > 2) b.poly(dry, 0, land);
      if (wet.length > 2) b.poly(wet, DEEP, sea);
      if (!out || !back) continue;
      const l = Math.hypot(back[0] - out[0], back[1] - out[1]) || 1, wx = (out[1] - back[1]) / l, wz = (back[0] - out[0]) / l; // zeigt zum Wasser
      const place = area[m] === 'meer' ? 'strand' : area[m] === 'land' && mean(seas, i, j) < 20 ? 'strand' : area[m], w = 0.95, r = -0.42;
      b.wall(out, back, DEEP, 0, BANK[place]);
      b.poly([out, [out[0] + wx * w, out[1] + wz * w], [back[0] + wx * w, back[1] + wz * w], back], DEEP + 0.02, '#c9f3fb');
      b.poly([[out[0] + wx * r, out[1] + wz * r], out, back, [back[0] + wx * r, back[1] + wz * r]], 0.016, BANK[place]);
    }
    b.place(0, 0);

    // Furchen, Eisrisse, Blumen und Gehwegplatten
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
      const n = i * N + j, surf = cells[n], x = ox + (i + 0.5) * CELL, z = oz + (j + 0.5) * CELL;
      if (surf === 'wasser' || shore[n] || K.roadEdge(x, z) < 2.4) continue;
      if (surf === 'eis') {
        if (rand() < 0.3) b.rect(x, z, 0.14, 2 + rand() * 1.6, 0.02, '#e6f8ff').rect(x + 0.6, z + 0.5, 1.2, 0.14, 0.02, '#e6f8ff');
      } else if (surf === 'pflaster') {
        if (rand() < 0.22) b.rect(x + (rand() < 0.5 ? 1 : -1), z + (rand() < 0.5 ? 1 : -1), 1.9, 1.9, 0.02, rand() < 0.5 ? '#aca5b2' : '#d0cad5');
      } else if (surf === 'feld') {
        if (cut[n]) continue;
        const kind = this.acre(x, z, true), turn = this.crop % 2; // acre() merkt sich in crop, welcher Acker es ist
        for (const s of [-1, 1]) turn ? b.rect(x, z + s, 4, 0.9, 0.02, '#83562f') : b.rect(x + s, z, 0.9, 4, 0.02, '#83562f');
        const [color, high] = [['#e8c14e', 0.8], ['#5aa845', 0.5], ['#d8a23a', 1], null, ['#c94f7c', 0.45], ['#7fbf4a', 0.6]][Math.floor(kind * 5.99)] || [];
        if (color) for (const s of [-1, 1]) if (rand() < 0.8) turn ? b.box(x, 0, z + s, 3.4, high, 0.7, color) : b.box(x + s, 0, z, 0.7, high, 3.4, color);
      } else if (rand() < 0.09 && !K.lotAt(x, z, 1)) {
        const s = 0.25 + rand() * 0.35, w = 1.6 + rand() * 1.6;
        if (area[n] === 'strand') rand() < 0.5 ? b.rect(x, z, w, 0.4, 0.02, '#e6c783') : b.box(x, 0, z, 0.3, 0.12, 0.3, '#ff9f8a', { shade: 1 });
        else if (surf === 'sand') rand() < 0.5 ? b.rect(x, z, w, 0.5, 0.02, '#d98d40').rect(x + 0.6, z + 0.8, w * 0.7, 0.4, 0.02, '#d98d40') : b.box(x, 0, z, s, s * 0.7, s, '#c9713f').box(x + s, 0, z, s * 0.6, s * 0.5, s * 0.6, '#d9854e');
        else if (surf === 'gras') {
          b.box(x, 0, z, 0.16, 0.4, 0.16, '#a8d670').box(x + 0.3, 0, z + 0.1, 0.16, 0.3, 0.16, '#5d9c39');
          if (rand() < 0.7) for (let q = 0, c = ['#ffffff', '#ffd34d', '#ff86ae', '#b58cff'][Math.floor(rand() * 4)]; q < 3; q++) b.box(x - 0.6 + rand() * 1.6, 0, z + rand() * 1.4, 0.24, 0.28, 0.24, c, { shade: 1 });
        } else if (surf === 'schnee') b.box(x, 0, z, w, 0.22, w * 0.7, '#ffffff', { shade: 0.92 });
      }
    }
  }

  /** Äcker als unregelmäßige Flecken: liefert 0 bis 1 je Feld, mit look die Fruchtsorte */
  acre(x, z, look) {
    const s = 74, wx = x + (K.noise(x, z, 60, 50) - 0.5) * 34, wz = z + (K.noise(x, z, 60, 51) - 0.5) * 34, i0 = Math.floor(wx / s), j0 = Math.floor(wz / s);
    let bd = 1e9, bi = 0, bj = 0;
    for (let i = i0 - 1; i <= i0 + 1; i++) for (let j = j0 - 1; j <= j0 + 1; j++) {
      const d = Math.hypot((i + 0.2 + K.unit(1, i, j, 52) * 0.6) * s - wx, (j + 0.2 + K.unit(1, i, j, 53) * 0.6) * s - wz);
      if (d < bd) (bd = d), (bi = i), (bj = j);
    }
    this.crop = K.hash(1, bi, bj, 55);
    return K.unit(1, bi, bj, look ? 56 : 54);
  }

  /** Straßenfarben. Zwischen zwei Gegenden gehen sie langsam ineinander über. */
  asphalt(e, x, z) {
    if (e.kind === 'weg' || e.kind === 'stadt') return ROAD[e.kind];
    const r = K.region(x, z, this.reg ||= {}), t = Math.round(Math.min(1, r.t * 2) * 8) / 16, a = ROAD[r.a], c = ROAD[r.b];
    return t ? { road: mix(a.road, c.road, t), edge: mix(a.edge, c.edge, t), line: mix(a.line, c.line, t), shoulder: mix(a.shoulder, c.shoulder, t) } : a;
  }

  roads(b, tile, rand) {
    const { tx, tz } = tile, p = {};
    const wide = { stadt: 2.8, weg: 0.5, land: 1.2, dorf: 1.3 };
    const strip = (e, i, half, y, color) => {
      const [ax, az] = e.pts[i], [bx, bz] = e.pts[i + 1], [nx, nz] = e.n[i], [mx, mz] = e.n[i + 1];
      b.quad([bx + mx * half, bz + mz * half], [bx - mx * half, bz - mz * half], [ax - nx * half, az - nz * half], [ax + nx * half, az + nz * half], y, color);
    };
    /** Rechteck entlang der Straße an der Stelle s, off seitlich versetzt */
    const bar = (e, s, off, len, w, y, color) => {
      const q = K.along(e, s, p), cx = q.x - q.dz * off, cz = q.z + q.dx * off, ax = q.dx * len, az = q.dz * len, px = -q.dz * w, pz = q.dx * w;
      b.quad([cx + ax + px, cz + az + pz], [cx + ax - px, cz + az - pz], [cx - ax - px, cz - az - pz], [cx - ax + px, cz - az + pz], y, color);
    };
    for (const [e, i] of K.segmentsIn(tx, tz)) {
      const mx = (e.pts[i][0] + e.pts[i + 1][0]) / 2, mz = (e.pts[i][1] + e.pts[i + 1][1]) / 2, look = this.asphalt(e, mx, mz), low = e.kind === 'weg' ? -0.025 : 0;
      strip(e, i, e.half + wide[e.kind], 0.03 + low, look.shoulder);
      strip(e, i, e.half, 0.055 + low, look.edge);
      strip(e, i, e.half - (e.kind === 'weg' ? 0.5 : 0.3), 0.07 + low, look.road);
      const s0 = e.s[i], s1 = e.s[i + 1], s = (s0 + s1) / 2, gapA = e.a.edges.length > 2 ? 11 : 0, gapB = e.b.edges.length > 2 ? 11 : 0;
      if (e.kind === 'weg') for (const o of [-1.2, 1.2]) bar(e, s, o, (s1 - s0) / 2 + 0.1, 0.3, 0.06, look.line);
      else if (s > gapA && s < e.len - gapB && e.kind !== 'dorf') bar(e, s, 0, 1.7, 0.16, 0.09, look.line);
      // Zebrastreifen vor Kreuzungen in der Stadt
      if (e.kind === 'stadt' && e.len > 44) for (const [on, at] of [[gapA, 10.5], [gapB, e.len - 10.5]]) if (on && at >= s0 && at < s1) for (let n = -4; n <= 4; n++) bar(e, at, n * 1.25, 1.3, 0.34, 0.095, look.line);
      // Brücken: Seitenwände und Geländer über dem Wasser
      if (tile.wet || K.land(mx, mz) < 8) for (const at of [s - 2, s + 2]) {
        const q = K.along(e, at, p), ry = Math.atan2(q.dx, q.dz);
        for (const side of [-1, 1]) {
          const x = q.x - q.dz * side * (e.half + wide[e.kind] - 0.2), z = q.z + q.dx * side * (e.half + wide[e.kind] - 0.2);
          if (K.land(x, z) > 1.5 || K.roadEdge(x, z) < 0.6) continue;
          b.place(x, z, ry).box(0, -0.6, 0, 0.7, 0.72, 4.2, '#8f8896').place(0, 0);
          const first = b.count;
          b.record = [];
          const it = railing(b, x, z, ry + Math.PI / 2);
          tile.items.push(Object.assign(it, { x, z, first, count: b.count - first, parts: b.record, tile, reach: 2.1, cos: Math.cos(it.ry), sin: Math.sin(it.ry) }));
          b.record = null;
          b.place(0, 0);
        }
      }
    }
    // Kreuzungen und Wendeplätze: runde Flächen, damit es keine scharfen Ecken gibt
    for (const n of K.nodesIn(tx, tz)) {
      const e = n.edges.reduce((a, c) => (c.half > a.half ? c : a), n.edges[0]);
      if (!e || n.edges.length === 2) continue;
      const look = this.asphalt(e, n.x, n.z), k = n.edges.length === 1 ? 1.35 : 1, low = e.kind === 'weg' ? -0.025 : 0;
      b.round(n.x, n.z, e.half * k + wide[e.kind], 0.028 + low, look.shoulder).round(n.x, n.z, e.half * k + 0.3, 0.054 + low, look.edge).round(n.x, n.z, e.half * k, 0.069 + low, look.road);
    }
  }

  /** Münzen und Power-ups verteilen, jede Runde anders */
  treasure(k, rand) {
    const { tile } = k, p = {}, segs = K.segmentsIn(k.tx, k.tz);
    if (segs.length && rand() < WORLD.coinRoad) {
      const [e, i] = segs[Math.floor(rand() * segs.length)], off = (rand() < 0.5 ? -1 : 1) * e.half * 0.48;
      for (let n = 0; n < 5; n++) {
        K.along(e, e.s[i] + n * 2.8, p);
        tile.coins.push({ x: p.x - p.dz * off, z: p.z + p.dx * off });
      }
    }
    // Abseits: über Schanzen oder im Bogen
    const r = tile.ramps[0];
    if (r) for (let i = 0; i < 4; i++) tile.coins.push({ x: r.x + r.sin * (8 + i * 2.8), z: r.z + r.cos * (8 + i * 2.8), y: 2.9 - i * 0.55 });
    const spot = (road) => {
      for (let i = 0; i < 10; i++) {
        const x = k.ox + 5 + rand() * (T - 10), z = k.oz + 5 + rand() * (T - 10);
        if (k.clear(x, z, 2.5, road)) return { x, z };
      }
      return null;
    };
    if (rand() < WORLD.coinField) {
      const q = spot(1), wet = q && k.cell(q.x, q.z) === 'wasser';
      if (q && (!wet || K.coast(q.x, q.z) > -260)) for (let i = 0, a = rand() * 6; i < 5; i++) tile.coins.push({ x: q.x + Math.cos(a + i * 0.75) * 4, z: q.z + Math.sin(a + i * 0.75) * 4 });
    }
    if (tile.secret) for (let i = 0; i < 10; i++) tile.coins.push({ x: tile.secret.x + Math.cos((i * Math.PI) / 5) * (tile.secret.r * 0.5), z: tile.secret.z + Math.sin((i * Math.PI) / 5) * (tile.secret.r * 0.5) });
    if (rand() < WORLD.powerChance) {
      const q = spot(0.8);
      if (q) tile.power = { ...q, id: Object.keys(POWERUPS)[Math.floor(rand() * 4)] };
    }
  }
}
