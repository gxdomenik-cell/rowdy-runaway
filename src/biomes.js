// Farben der Gegenden und was dort wächst und herumsteht. k ist der Baukasten einer Kachel (siehe world.js).
import * as K from './karte.js';
import * as P from './props.js';
import * as H from './haeuser.js';
import { VEHICLES } from './config.js';

const pick = (rand, list) => list[Math.floor(rand() * list.length)];

/** Bodenfarben, je drei Töne von dunkel nach hell. Kleingeschriebene Namen sind auch Untergründe (SURFACES in config.js). */
export const GROUND = {
  sand: ['#e59a46', '#eda957', '#f3b766'],
  strand: ['#f0d391', '#f5dca2', '#f9e5b4'],
  gras: ['#68aa3f', '#76b64a', '#85c257'],
  feld: ['#96653a', '#a06d40', '#a97546'],
  schnee: ['#d8e5f1', '#e5eef7', '#f1f7fc'],
  eis: ['#93d2e8', '#a4dcee', '#b8e6f4'],
  pflaster: ['#b5aebb', '#beb7c4', '#c7c1cd'],
};
/** Wasser von flach nach tief */
export const WATER = ['#6fd3ea', '#48bbe0', '#2fa4d3', '#268fc4', '#1f7fb6'];
export const DUST = {
  sand: ['#ffe3b0', '#f9d194', '#fff0cd'],
  gras: ['#d8e6a0', '#c4b27c', '#eaf2c4'],
  feld: ['#c99a68', '#dbb083', '#b58350'],
  schnee: ['#ffffff', '#dcebf7', '#ffffff'],
  wasser: ['#e6fbff', '#a9e4fa', '#ffffff'],
};
export const TRACK = { sand: '#b06f34', gras: '#4d8030', feld: '#6d4526', schnee: '#a9bfd3', eis: '#7fbbd3', road: '#2f2a3c', pflaster: '#6d6776' };
/** Straßenbelag: edge ist der Rand, shoulder der Streifen daneben */
export const ROAD = {
  stadt: { road: '#575368', edge: '#efeaf0', shoulder: '#a49eae', line: '#fdf6e6' },
  wueste: { road: '#5f5872', edge: '#fff0cf', shoulder: '#d08d49', line: '#ffe6ae' },
  land: { road: '#625c6c', edge: '#f7f1e2', shoulder: '#8f9a4c', line: '#fff3d6' },
  schnee: { road: '#6d7186', edge: '#ffffff', shoulder: '#c3d3e2', line: '#ffffff' },
  weg: { road: '#b98a55', edge: '#a97a47', shoulder: '#9c8a4c', line: '#a5743f' },
};
export const BANK = { wueste: '#c98a4b', land: '#8a6a3f', schnee: '#a9c0d6', stadt: '#8f8896', strand: '#e0c07c' };
const SNOW_ROCK = P.ICE_ROCK, LAND_ROCK = ['#8f8896', '#a29caa', '#b3adb9', '#7d7788'];

// ---------------------------------------------------------------- Häuser und Plätze aus der Karte
const LOTS = {
  haus(k, o) {
    k.solids(H.haus(k.b, o, k.rand));
    // Garten: Zaun oder Hecke, ein Baum, manchmal ein Auto in der Einfahrt
    const { rand, b } = k, town = o.biome === 'stadt', hedge = rand() < 0.4, w = o.hw + 2.2, d = o.hd + 2;
    const at = (x, z) => [o.x + x * o.cos + z * o.sin, o.z - x * o.sin + z * o.cos];
    if (rand() < 0.75) for (const s of [-1, 1]) for (let q = -1; q <= 1; q++) {
      const [x, z] = at(s * w, q * 3), ry = o.ry + Math.PI / 2;
      if (rand() < 0.85 && k.clear(x, z, 0.4, 1)) k.item(x, z, 0.4, () => (hedge ? P.hedge(b, x, z, ry) : P.fence(b, x, z, ry, ...(o.biome === 'wueste' ? [] : ['#fdf6e6', '#ffffff']))));
    }
    for (let q = 0; q < 2; q++) {
      const [x, z] = at((rand() < 0.5 ? -1 : 1) * (o.hw + 1.4), (rand() - 0.7) * d * 2);
      if (k.clear(x, z, 1.1, 2)) k.item(x, z, 0.8, () => plant(k, o.biome, x, z));
    }
    if (rand() < (town ? 0.2 : 0.3)) {
      const [x, z] = at(o.hw + 2.6, o.hd - 1);
      if (k.clear(x, z, 1.6, -3.4)) k.park(x, z, o.ry + (rand() < 0.5 ? 0 : Math.PI));
    }
  },
  block: (k, o) => k.solids(H.block(k.b, o, k.rand)),
  turm: (k, o) => k.solids(H.turm(k.b, o, k.rand)),
  halle(k, o) {
    k.solids(H.halle(k.b, o, k.rand));
    for (let i = 0; i < 3; i++) {
      const s = i - 1, x = o.x + s * 6 * o.cos + (o.hd + 2.2) * o.sin, z = o.z - s * 6 * o.sin + (o.hd + 2.2) * o.cos;
      if (k.rand() < 0.5 && k.clear(x, z, 0.8, 0.6)) k.item(x, z, 0.8, () => P.crate(k.b, x, z, k.rand));
    }
  },
  kirche: (k, o) => k.solids(H.kirche(k.b, o, k.rand)),
  platz(k, o) {
    k.solids(H.platz(k.b, o));
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * 6.283 + 0.39, x = o.x + Math.sin(a) * 10, z = o.z + Math.cos(a) * 10;
      k.item(x, z, 0.8, () => (i % 2 ? P.bench(k.b, x, z, a) : P.tree(k.b, x, z, k.rand)));
    }
  },
  scheune(k, o) {
    k.solids(k.rand() < 0.75 ? [P.barn(k.b, o.x, o.z, o.ry, k.rand)] : [P.silo(k.b, o.x, o.z)]);
    for (let i = 0; i < 6; i++) {
      const a = k.rand() * 6.283, x = o.x + Math.sin(a) * 9.5, z = o.z + Math.cos(a) * 9.5;
      if (k.clear(x, z, 0.9, 1)) k.item(x, z, 0.8, () => P.hay(k.b, x, z, k.rand));
    }
  },
  windrad: (k, o) => k.solids(H.windrad(k.b, o)),
  pumpe: (k, o) => k.solids(H.pumpe(k.b, o)),
  wasserturm: (k, o) => k.solids([P.tower(k.b, o.x, o.z, o.ry)]),
  huette(k, o) {
    k.solids([P.cabin(k.b, o.x, o.z, o.ry, k.rand)]);
    for (let i = 0; i < 4; i++) {
      const a = k.rand() * 6.283, x = o.x + Math.sin(a) * 8.6, z = o.z + Math.cos(a) * 8.6;
      if (k.clear(x, z, 0.8, 1)) k.item(x, z, 0.6, () => (k.rand() < 0.5 ? P.barrel : P.crate)(k.b, x, z, k.rand));
    }
  },
  tankstelle: (k, o) => k.solids(H.tankstelle(k.b, o, k.rand)),
  parkplatz(k, o) {
    const { b, rand } = k, at = (x, z) => [o.x + x * o.cos + z * o.sin, o.z - x * o.sin + z * o.cos], n = Math.floor((o.hw * 2 - 2) / 3.2);
    b.place(o.x, o.z, o.ry).box(0, 0, 0, o.hw * 2, 0.03, o.hd * 2, '#7d7788', { shade: 1 });
    for (let i = 0; i <= n; i++) for (const s of [-1, 1]) b.box((i - n / 2) * 3.2, 0.03, s * (o.hd - 2.9), 0.18, 0.02, 5.2, '#fdf6e6', { shade: 1 });
    for (let i = 0; i < n; i++) for (const s of [-1, 1]) if (rand() < 0.4) k.park(...at((i - n / 2 + 0.5) * 3.2, s * (o.hd - 2.9)), o.ry + (s > 0 ? Math.PI : 0));
  },
  gruen(k, o) { // kleiner Park
    const { b, rand } = k, at = (x, z) => [o.x + x * o.cos + z * o.sin, o.z - x * o.sin + z * o.cos], snow = o.biome === 'schnee';
    b.place(o.x, o.z, o.ry).box(0, 0, 0, o.hw * 2, 0.06, o.hd * 2, snow ? '#f4f9fd' : '#76b64a', { shade: 1 }).box(0, 0.06, 0, o.hw * 2, 0.02, 2, '#e6cf9f', { shade: 1 });
    const mode = rand();
    if (mode < 0.35 && !snow) b.box(0, 0.07, -o.hd * 0.52, o.hw, 0.03, o.hd * 0.7, '#5cc4ea', { shade: 1 });
    else if (mode < 0.55) { // Spielplatz
      b.box(0, 0.07, -o.hd * 0.5, 8, 0.03, 6, '#f5dca2', { shade: 1 });
      const [x, z] = at(0, -o.hd * 0.5);
      k.item(x, z, 1, () => P.slide(b, x, z, o.ry));
    }
    for (let i = 0; i < 9; i++) {
      const [x, z] = at((rand() * 2 - 1) * (o.hw - 1), (rand() < 0.5 ? -1 : 1) * (2 + rand() * (o.hd - 3)));
      if (k.clear(x, z, 0.6, 0.5, o)) k.item(x, z, 0.8, () => (i > 6 ? P.bench(b, x, z, o.ry) : plant(k, snow ? 'schnee' : 'land', x, z)));
    }
  },
  baustelle(k, o) {
    const { b, rand } = k, at = (x, z) => [o.x + x * o.cos + z * o.sin, o.z - x * o.sin + z * o.cos];
    b.place(o.x, o.z, o.ry).box(0, 0, 0, o.hw * 2, 0.04, o.hd * 2, '#a9774a', { shade: 1 });
    k.ramp(...at(-4, 0), o.ry + (rand() < 0.5 ? 0 : Math.PI), ['#ff7a2f', '#fdf6e6']);
    const [x, z] = at(o.hw - 5, -o.hd + 4);
    k.solids([P.container(b, x, z, o.ry + Math.PI / 2, rand)]);
    for (let i = 0; i < 8; i++) {
      const [px, pz] = at((rand() * 2 - 1) * o.hw, (rand() < 0.5 ? -1 : 1) * o.hd * (0.75 + rand() * 0.25));
      if (k.clear(px, pz, 0.4, 0.4, o)) k.item(px, pz, 0.4, () => (i > 5 ? P.crate : P.cone)(b, px, pz, rand));
    }
  },
  ort(k, o) {
    k.solids(H.ort(k.b, o));
    if (o.ort.car) {
      let { x, z } = o;
      // Ein Boot liegt nicht mitten auf der Insel, sondern im nächsten tiefen Wasser
      if (VEHICLES[o.ort.car].boat) for (let i = 0; i < 400 && K.coast(x, z) > -7; i++) (x = o.x + Math.sin(i * 2.4) * Math.sqrt(i) * 4), (z = o.z + Math.cos(i * 2.4) * Math.sqrt(i) * 4);
      k.park(x, z, Math.PI / 4, { kind: o.ort.car, secret: o.ort.id, boat: VEHICLES[o.ort.car].boat });
    }
    k.tile.secret = o.ort;
  },
};
function plant(k, biome, x, z) {
  const { b, rand } = k;
  return biome === 'schnee' ? P.fir(b, x, z, rand) : biome === 'wueste' ? (rand() < 0.5 ? P.cactus : P.palm)(b, x, z, rand) : rand() < 0.3 ? P.bush(b, x, z, rand) : P.tree(b, x, z, rand);
}

// ---------------------------------------------------------------- Lose Sachen je Untergrund. f: Wald- oder Felsdichte, r: Zufall
function rock(k, x, z, size, colors) {
  if (!k.clear(x, z, size * 2.4, 2.4) || !k.inside(x, z, size * 2.4)) return;
  k.solids(P.rock(k.b, x, z, size, k.rand, colors));
  k.claim(x, z, size * 2.4, 3.5);
}
const GROW = {
  land(k, x, z, f, r) {
    if (f > 0.56 ? r < 0.8 : f > 0.5 ? r < 0.3 : r < 0.05) return k.item(x, z, 1.1, () => P.tree(k.b, x, z, k.rand));
    if (r > 0.93) return k.item(x, z, 0.8, () => P.bush(k.b, x, z, k.rand));
    if (r > 0.918) rock(k, x, z, 0.7 + k.rand() * 0.9, LAND_ROCK);
  },
  feld(k, x, z, f, r) {
    if (r < 0.06) k.item(x, z, 0.9, () => P.hay(k.b, x, z, k.rand));
    else if (r > 0.992) k.item(x, z, 0.5, () => P.scarecrow(k.b, x, z, k.rand));
  },
  wueste(k, x, z, f, r) {
    if (f > 0.55 && r < 0.11) return rock(k, x, z, 1 + k.rand() * (r < 0.03 ? 2.2 : 1.1));
    if (r > (f > 0.45 ? 0.83 : 0.93)) return k.item(x, z, 0.8, () => P.cactus(k.b, x, z, k.rand));
    if (r < 0.2) return k.item(x, z, 0.8, () => (r < 0.03 ? P.skull : P.bush)(k.b, x, z, k.rand));
  },
  schnee(k, x, z, f, r) {
    if (f > 0.55 ? r < 0.75 : f > 0.49 ? r < 0.3 : r < 0.05) return k.item(x, z, 1.1, () => P.fir(k.b, x, z, k.rand));
    if (r > 0.985) return k.item(x, z, 0.8, () => P.snowman(k.b, x, z, k.rand));
    if (r > 0.965) rock(k, x, z, 0.7 + k.rand() * 1.1, SNOW_ROCK);
  },
  strand(k, x, z, f, r) {
    if (r < 0.14) return k.item(x, z, 0.8, () => P.palm(k.b, x, z, k.rand));
    if (r < 0.27) return k.item(x, z, 0.6, () => P.umbrella(k.b, x, z, k.rand));
    if (r > 0.97) rock(k, x, z, 0.8, LAND_ROCK);
  },
  stadt(k, x, z, f, r) {
    if (r < 0.2) k.item(x, z, 1, () => P.tree(k.b, x, z, k.rand));
    else if (r < 0.25) k.item(x, z, 0.5, () => P.bin(k.b, x, z, k.rand));
    else if (r < 0.31) k.item(x, z, 0.8, () => P.bench(k.b, x, z, k.rand() * 6));
    else if (r < 0.36) k.item(x, z, 0.8, () => P.hedge(k.b, x, z, Math.floor(k.rand() * 4) * 0.785));
  },
};

/** Stellt alles auf eine Kachel */
export function dress(k) {
  const { b, rand, ox, oz, T } = k;
  for (const o of K.lotsIn(k.tx, k.tz)) LOTS[o.kind](k, o);
  b.place(0, 0);

  // Am Straßenrand
  const p = {};
  for (const [e, i] of K.segmentsIn(k.tx, k.tz)) {
    const s = (e.s[i] + e.s[i + 1]) / 2, len = e.s[i + 1] - e.s[i], n = i + e.i * 7, biome = k.areaAt((e.pts[i][0] + e.pts[i + 1][0]) / 2, (e.pts[i][1] + e.pts[i + 1][1]) / 2), end = Math.min(s, e.len - s);
    K.along(e, s, p);
    if (K.land(p.x, p.z) < 6) continue;
    const spot = (off, more = 0) => [p.x - p.dz * off + p.dx * more, p.z + p.dx * off + p.dz * more], face = (side) => Math.atan2(p.dz * side, -p.dx * side), side = n % 2 ? 1 : -1;
    const set = (off, r, make, more) => {
      const [x, z] = spot(off, more);
      if (k.clear(x, z, r, 0.7)) k.item(x, z, r, () => make(x, z));
    };
    if (e.kind === 'stadt') {
      if (n % 4 === 0) set(side * (e.half + 1.3), 0.4, (x, z) => P.lantern(b, x, z, face(side)));
      else if (rand() < 0.1) set(side * (e.half + 1.5), 0.4, (x, z) => P.hydrant(b, x, z));
      else if (rand() < 0.16) set(side * (e.half + 1.6), 0.5, (x, z) => P.bin(b, x, z, rand));
      if (e.i % 3 === 0 && n % 3 === 1 && biome !== 'schnee') for (const q of [-1, 1]) set(q * (e.half + 1.5), 0.5, (x, z) => P.tree(b, x, z, rand));
      if (end > 16 && rand() < 0.3) { // Autos am Straßenrand
        const q = rand() < 0.5 ? 1 : -1, [x, z] = spot(q * (e.half + 0.1));
        if (len > 5) k.park(x, z, Math.atan2(p.dx, p.dz) + (q > 0 ? Math.PI : 0) * (rand() < 0.9 ? 1 : 0));
      }
    } else if (e.kind !== 'weg') {
      if (n % 3 === 0) set((e.i % 2 ? 1 : -1) * (e.half + 2.6), 0.4, (x, z) => P.pole(b, x, z, face(1) + Math.PI / 2));
      if (end < 14 && end > 6 && rand() < 0.5) set(side * (e.half + 2.2), 0.4, (x, z) => P.sign(b, x, z, face(side), rand));
      if (K.noise(p.x, p.z, 90, 31) > 0.55 && biome !== 'schnee') for (const q of [-1.5, 1.5]) set((e.i % 2 ? -1 : 1) * (e.half + 3.2), 0.5, (x, z) => P.fence(b, x, z, Math.atan2(-p.dz, p.dx), ...(biome === 'land' && e.i % 3 ? ['#fdf6e6', '#ffffff'] : [])), q * 1.02);
    }
    if (rand() < 0.028 && end > 20 && e.kind !== 'stadt') { // Schanze neben der Straße, in Fahrtrichtung
      const [x, z] = spot(side * (e.half + 4));
      if (k.clear(x, z, 3.4, -1.6) && k.inside(x, z, 3.6) && K.land(x, z) > 6) k.ramp(x, z, Math.atan2(p.dx, p.dz) + (side > 0 ? Math.PI : 0), biome === 'schnee' ? ['#38a7f0', '#ffffff'] : biome === 'land' ? ['#b57a48', '#8a5a34'] : undefined);
    }
  }

  // In der Fläche: alle acht Meter eine Gelegenheit, damit nirgends ein Raster zu sehen ist
  for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) for (let q = 0; q < 2; q++) {
    const x = ox + (i + rand()) * (T / 8), z = oz + (j + rand()) * (T / 8), surf = k.cell(x, z), r = rand();
    if (surf === 'wasser') {
      if (q) continue;
      const sea = K.coast(x, z);
      if (sea < -14 && r < 0.012 && !K.piersNear(k.tx, k.tz)?.some((p) => Math.abs(p.x - x) < p.hd + 12 && Math.abs(p.z - z) < p.hd + 12)) rock(k, x, z, 0.9 + rand(), LAND_ROCK);
      else if (sea < -30 && r > 0.994) k.item(x, z, 0.8, () => P.buoy(b, x, z));
      else if (sea < -4 && r > 0.93 && k.areaAt(x, z) === 'schnee') k.item(x, z, 1.4, () => P.floe(b, x, z, rand));
      continue;
    }
    if (surf === 'eis') continue;
    const area = surf === 'feld' ? 'feld' : k.areaAt(x, z), f = K.forest(x, z);
    if (q && !(f > 0.56 && (area === 'land' || area === 'schnee'))) continue;
    if (!k.clear(x, z, 1.1, 1.3)) continue;
    GROW[area]?.(k, x, z, f, r);
  }
  // Ab und zu eine Schanze im Gelände
  if (rand() < 0.1) {
    const x = ox + 8 + rand() * (T - 16), z = oz + 8 + rand() * (T - 16);
    if (K.land(x, z) > 9 && k.clear(x, z, 4, 4) && k.areaAt(x, z) !== 'stadt') k.ramp(x, z, Math.floor(rand() * 8) * 0.785, k.areaAt(x, z) === 'schnee' ? ['#38a7f0', '#ffffff'] : undefined);
  }
}
