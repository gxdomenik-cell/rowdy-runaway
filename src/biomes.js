// Die vier Gegenden: Farben, Bodenarten und was dort steht. k ist der Baukasten einer Kachel (siehe world.js).
import * as P from './props.js';

const pick = (rand, list) => list[Math.floor(rand() * list.length)];
const N = 16; // Felder pro Kachelkante, je 4 m

export const GROUND = {
  sand: ['#e79f4c', '#efad59', '#f4ba69'],
  gras: ['#69a840', '#77b54a', '#86c156'],
  feld: ['#96653a', '#a06d40', '#a97546'],
  schnee: ['#d9e6f1', '#e6eff7', '#f1f7fb'],
  eis: ['#93d2e8', '#a4dcee', '#b8e6f4'],
  pflaster: ['#b3adb9', '#bcb6c1', '#c5bfca'],
  wasser: ['#2795cb', '#2f9fd4', '#3dabdd'],
};
export const DUST = {
  sand: ['#ffe3b0', '#f9d194', '#fff0cd'],
  gras: ['#d8e6a0', '#c4b27c', '#eaf2c4'],
  feld: ['#c99a68', '#dbb083', '#b58350'],
  schnee: ['#ffffff', '#dcebf7', '#ffffff'],
  wasser: ['#c9efff', '#8fd4f5', '#ffffff'],
};
export const TRACK = { sand: '#b06f34', gras: '#4d8030', feld: '#6d4526', schnee: '#a9bfd3', eis: '#7fbbd3', road: '#2f2a3c', pflaster: '#6d6776' };

/** Unregelmäßiger Fleck aus Feldern, zum Beispiel ein See. Hält Abstand zu Straßen und zum Rand. */
function blob(k, surf, size, road = 5) {
  const c = 4 + size / 3, i0 = c + k.rand() * (N - 2 * c), j0 = c + k.rand() * (N - 2 * c);
  let n = 0;
  for (let i = 1; i < N - 1; i++) {
    for (let j = 1; j < N - 1; j++) {
      const wobble = k.world.noise((k.ox + i * 4) * 2.2, (k.oz + j * 4) * 2.2) - 0.5;
      if (Math.hypot(i - i0, j - j0) + wobble * 3 > size) continue;
      if (k.world.roadDistance(k.ox + i * 4 + 2, k.oz + j * 4 + 2) < k.HALF + road + 2.8) continue;
      k.set(i, j, surf);
      n++;
    }
  }
  return n;
}

/** Rechteckiges Feld aus Kacheln, liefert die Grenzen in Metern */
function patch(k, surf, wi, wj) {
  const i0 = 1 + Math.floor(k.rand() * (N - 1 - wi)), j0 = 1 + Math.floor(k.rand() * (N - 1 - wj));
  const cells = [];
  for (let i = i0; i < i0 + wi; i++) for (let j = j0; j < j0 + wj; j++) {
    if (k.world.roadDistance(k.ox + i * 4 + 2, k.oz + j * 4 + 2) < k.HALF + 6) continue;
    k.set(i, j, surf);
    cells.push([i, j]);
  }
  return { cells, x0: k.ox + i0 * 4, x1: k.ox + (i0 + wi) * 4, z0: k.oz + j0 * 4, z1: k.oz + (j0 + wj) * 4 };
}

/** Lose verstreute Sachen */
function scatter(k, n, r, road, gap, make) {
  for (let i = 0; i < n; i++) {
    const p = k.spot(r, road, gap, 5);
    if (p) k.item(p.x, p.z, r, gap, () => make(k.b, p.x, p.z, k.rand));
  }
}
/** Gruppen, zum Beispiel Kakteen oder Bäume */
function groups(k, n, size, spread, r, make) {
  for (let i = 0; i < n; i++) {
    const c = k.spot(1, 1, 1.5);
    if (!c) continue;
    const m = 1 + Math.floor(k.rand() * size);
    for (let q = 0; q < m; q++) {
      const a = k.rand() * Math.PI * 2, d = q ? 2 + k.rand() * spread : 0, x = c.x + Math.cos(a) * d, z = c.z + Math.sin(a) * d;
      if (k.free(x, z, r, r, 1, 0.6)) k.item(x, z, r, 0.6, () => make(k.b, x, z, k.rand));
    }
  }
}
function rocks(k, n, colors) {
  for (let i = 0; i < n; i++) {
    const size = k.rand() < 0.3 ? 2 + k.rand() * 0.8 : 0.8 + k.rand() * 1.1, p = k.spot(size * 2.6, 2.5, 7.5);
    if (!p) continue;
    for (const c of P.rock(k.b, p.x, p.z, size, k.rand, colors)) k.solid(c);
    k.claim(p.x, p.z, size * 2.6, size * 2.6, 7.5);
  }
}
/** Häuser mit der Vorderseite zur Straße. make(b, x, z, ry, rand) liefert den festen Körper. */
function houses(k, count, list) {
  if (!k.ns && !k.we) return [];
  const axis = k.ns ? 0 : 1, line = k.ns ? k.tx : k.tz, done = [];
  for (let tries = 0; done.length < count && tries < 26; tries++) {
    const [make, r] = done.length ? pick(k.rand, list) : list[0];
    const along = (axis ? k.ox : k.oz) + 9 + k.rand() * (k.T - 18), side = k.rand() < 0.5 ? -1 : 1;
    const m = k.world.roadAt(axis, line, along) + side * (k.HALF + r + 3 + k.rand() * 4);
    const x = axis ? along : m, z = axis ? m : along;
    if (!k.free(x, z, r, r, 1.8, 6)) continue;
    const ry = axis ? (side > 0 ? Math.PI : 0) : side > 0 ? -Math.PI / 2 : Math.PI / 2;
    k.solid(make(k.b, x, z, ry, k.rand));
    k.claim(x, z, r, r, 6);
    done.push({ x, z, r, axis, side });
  }
  return done;
}
/** Sachen im Abstand am Straßenrand */
function roadside(k, step, off, make, chance = 1) {
  for (const [on, axis, line, start] of [[k.ns, 0, k.tx, k.oz], [k.we, 1, k.tz, k.ox]]) {
    if (!on) continue;
    const side = k.world.sideOf(axis, line);
    for (let a = start + step / 2; a < start + k.T; a += step) {
      if (k.rand() > chance) continue;
      const m = k.world.roadAt(axis, line, a) + side * (k.HALF + off), x = axis ? a : m, z = axis ? m : a;
      if (k.free(x, z, 0.4, 0.4, 0.9, 0.6)) k.item(x, z, 0.4, 0.6, () => make(k.b, x, z, axis ? (side > 0 ? Math.PI : 0) : side > 0 ? -Math.PI / 2 : Math.PI / 2, k.rand));
    }
  }
}
/** Schanze am Straßenrand oder im Gelände */
function ramps(k, chance, colors) {
  if (k.rand() > chance) return;
  if ((k.ns || k.we) && k.rand() < 0.55) {
    const axis = k.ns ? 0 : 1, line = k.ns ? k.tx : k.tz;
    for (let tries = 0; tries < 6; tries++) {
      const a = (axis ? k.ox : k.oz) + 8 + k.rand() * (k.T - 16), side = k.rand() < 0.5 ? -1 : 1, m = k.world.roadAt(axis, line, a) + side * (k.HALF + 4.2);
      const x = axis ? a : m, z = axis ? m : a, s = k.world.roadSlope(axis, line, a), dir = -side * (axis ? -1 : 1);
      if (!k.free(x, z, 3.6, 3.6, -1.6, 3)) continue;
      return k.ramp(x, z, (axis ? Math.atan2(1, s) : Math.atan2(s, 1)) + (dir > 0 ? 0 : Math.PI), colors);
    }
  }
  const p = k.spot(3.8, 4, 6);
  if (p) k.ramp(p.x, p.z, (Math.floor(k.rand() * 8) * Math.PI) / 4, colors);
}
function secret(k) {
  const p = { x: k.ox + k.T / 2, z: k.oz + k.T / 2 };
  for (const c of P.shrine(k.b, k.biome, p.x, p.z)) k.solid(c);
  k.claim(p.x, p.z, 8.5, 8.5, 5);
  const kind = { wueste: 'goldesel', stadt: 'rennsofa', land: 'wurstmobil', schnee: 'schneeflitzer' }[k.biome];
  k.park(p.x, p.z, k.biome === 'stadt' ? Math.PI / 2 : Math.PI / 4, { kind, secret: k.biome });
  k.tile.secret = p;
}

export const BIOMES = {
  // -------------------------------------------------------------- Wüste
  wueste: {
    name: 'Wüste', base: 'sand', bend: 1,
    road: { road: '#5b5470', edge: '#4d4762', shoulder: '#d9954d', line: '#ffe6ae' },
    bank: '#c98a4b',
    cells(k) {
      const r = k.rand();
      k.theme = k.secret ? 'geheim' : (k.ns || k.we) && r < 0.4 ? 'hof' : r < 0.58 ? 'kakteen' : r < 0.84 ? 'felsen' : r < 0.93 ? 'oase' : 'leer';
      if (k.theme === 'oase' && !blob(k, 'wasser', 2.6)) k.theme = 'kakteen';
    },
    build(k) {
      const t = k.theme;
      if (t === 'geheim') secret(k);
      if (t === 'hof') {
        for (const h of houses(k, 1 + Math.floor(k.rand() * 2.4), [[P.cabin, 6.4], [P.tower, 2.8]])) {
          if (h.r < 4) continue;
          const dir = k.rand() < 0.5 ? -1 : 1;
          for (let q = 0; q < 4; q++) {
            const off = dir * (7.6 + q * 3), x = h.axis ? h.x + off : h.x - h.side * 4, z = h.axis ? h.z - h.side * 4 : h.z + off;
            if (k.free(x, z, 1.3, 1.3, 0.5, -1.2)) k.item(x, z, 1.2, -1.2, () => P.fence(k.b, x, z, h.axis ? 0 : Math.PI / 2));
          }
          for (let q = 0; q < 4; q++) {
            const a = k.rand() * Math.PI * 2, d = 7.6 + k.rand() * 3, x = h.x + Math.cos(a) * d, z = h.z + Math.sin(a) * d;
            if (k.free(x, z, 0.8, 0.8, 0.6, 0.1)) k.item(x, z, 0.8, 0.1, () => (k.rand() < 0.5 ? P.barrel : P.crate)(k.b, x, z, k.rand));
          }
          if (k.rand() < 0.5) {
            const x = h.x + (h.axis ? -dir * 8.6 : 0), z = h.z + (h.axis ? 0 : -dir * 8.6);
            if (k.free(x, z, 2.4, 2.4, 0.5, 0.5)) k.park(x, z, k.rand() * 6);
          }
        }
      }
      if (t === 'oase') groups(k, 5, 4, 5, 0.8, P.palm);
      rocks(k, { hof: 2, kakteen: 2, felsen: 6, leer: 1, oase: 1, geheim: 2 }[t] + Math.floor(k.rand() * 2));
      ramps(k, 0.4);
      roadside(k, 21.3, 2.6, (b, x, z, ry) => P.pole(b, x, z, ry + Math.PI / 2));
      roadside(k, 40, 2.4, P.sign, 0.3);
      groups(k, { hof: 3, kakteen: 8, felsen: 4, leer: 3, oase: 3, geheim: 3 }[t], 4, 4, 0.8, P.cactus);
      scatter(k, 7, 0.8, 0.6, 0.5, P.bush);
    },
  },

  // -------------------------------------------------------------- Stadt
  stadt: {
    name: 'Stadt', base: 'pflaster', bend: 0.12,
    road: { road: '#57536a', edge: '#ded8e2', shoulder: '#a29caa', line: '#fdf6e6' },
    bank: '#8f8896',
    cells(k) {
      const r = k.rand(), canal = k.world.canal(k.tx, k.tz);
      k.theme = canal ? 'kanal' : k.secret ? 'geheim' : r < 0.2 ? 'parkplatz' : r < 0.36 ? 'park' : r < 0.47 ? 'bau' : 'block';
      if (canal) for (let j = canal.first ? 1 : 0; j < (canal.last ? N - 1 : N); j++) for (let i = 6; i < 10; i++) k.set(i, j, 'wasser');
      if (k.theme === 'park') {
        for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) if (k.world.roadDistance(k.ox + i * 4 + 2, k.oz + j * 4 + 2) > k.HALF + 5) k.set(i, j, 'gras');
        if (k.rand() < 0.6) blob(k, 'wasser', 2.2);
      }
      if (k.theme === 'bau') k.site = patch(k, 'feld', 7, 7);
    },
    build(k) {
      const { b, rand, theme: t } = k;
      if (t === 'geheim') secret(k);
      if (t === 'kanal') {
        const w = k.world;
        for (const x of [k.ox + 23.4, k.ox + 40.6]) for (let j = 0; j < N; j++) {
          const z = k.oz + j * 4 + 2;
          if (w.roadDistance(x, z) > k.HALF + 2 && w.roadDistance(x, z - 2) > k.HALF + 1.4 && w.roadDistance(x, z + 2) > k.HALF + 1.4 && rand() < 0.85) k.item(x, z, 0.4, 0, () => P.railing(b, x, z, Math.PI / 2));
        }
        k.claim(k.ox + 32, k.oz + 32, 9.4, 32, 4);
      }
      if (t === 'parkplatz') {
        const p = k.spot(12.5, 2, 5, 24);
        if (p) {
          k.claim(p.x, p.z, 12.5, 10, 4);
          b.rect(p.x, p.z, 25, 20, 0.03, '#7d7788');
          for (let i = 0; i <= 7; i++) for (const s of [-1, 1]) b.rect(p.x - 11.2 + i * 3.2, p.z + s * 6.9, 0.18, 5.4, 0.05, '#fdf6e6');
          for (let i = 0; i < 7; i++) for (const s of [-1, 1]) if (rand() < 0.5) k.park(p.x - 9.6 + i * 3.2, p.z + s * 6.9, s > 0 ? Math.PI : 0);
        }
      }
      if (t === 'park') {
        groups(k, 9, 4, 5, 1.2, P.tree);
        scatter(k, 5, 1.1, 1, 0.8, (q, x, z) => P.bench(q, x, z, (Math.floor(rand() * 4) * Math.PI) / 2));
      }
      if (t === 'bau') {
        const p = k.spot(3.8, 3, 4);
        if (p) k.ramp(p.x, p.z, (Math.floor(rand() * 4) * Math.PI) / 2, ['#ff7a2f', '#fdf6e6']);
        for (let i = 0; i < 2; i++) {
          const q = k.spot(3.2, 2, 6);
          if (!q) continue;
          k.solid(P.container(b, q.x, q.z, rand() < 0.5 ? 0 : Math.PI / 2, rand));
          k.claim(q.x, q.z, 3.2, 3.2, 6);
        }
        scatter(k, 9, 0.5, 0.8, 0.6, P.cone);
        scatter(k, 5, 0.8, 0.8, 0.6, P.crate);
      }
      // Häuser mit breiten Durchfahrten
      const want = { block: 9, kanal: 4, parkplatz: 3, park: 1, bau: 3, geheim: 2 }[t];
      for (let i = 0, tries = 0; i < want && tries < 46; tries++) {
        const w = 8 + Math.floor(rand() * 4) * 1.5, d = 8 + Math.floor(rand() * 4) * 1.5;
        const x = k.ox + w / 2 + 1 + Math.floor(rand() * ((k.T - w - 2) / 2)) * 2, z = k.oz + d / 2 + 1 + Math.floor(rand() * ((k.T - d - 2) / 2)) * 2;
        if (!k.free(x, z, w / 2, d / 2, 3, 6.4)) continue;
        k.solid(P.building(b, x, z, w, d, rand));
        k.claim(x, z, w / 2, d / 2, 6.4);
        i++;
      }
      roadside(k, 16, 1.7, P.lantern);
      roadside(k, 27, 2.6, (q, x, z) => P.hydrant(q, x, z), 0.6);
      scatter(k, 5, 0.6, 1.6, 0.5, P.bin);
      groups(k, t === 'park' ? 0 : 3, 2, 3, 1, P.tree);
    },
  },

  // -------------------------------------------------------------- Land
  land: {
    name: 'Land', base: 'gras', bend: 1,
    road: { road: '#625c6c', edge: '#554f60', shoulder: '#8f9a4c', line: '#fff3d6' },
    bank: '#8a6a3f',
    cells(k) {
      const r = k.rand();
      k.theme = k.secret ? 'geheim' : r < 0.32 ? 'feld' : r < 0.52 ? 'wald' : (k.ns || k.we) && r < 0.78 ? 'hof' : r < 0.9 ? 'teich' : 'wiese';
      if (k.theme === 'teich') blob(k, 'wasser', 3.4);
      if (k.theme === 'feld') k.site = patch(k, 'feld', 8 + Math.floor(k.rand() * 5), 8 + Math.floor(k.rand() * 5));
    },
    build(k) {
      const { b, rand, theme: t } = k, white = rand() < 0.4 ? ['#fdf6e6', '#ffffff'] : [];
      if (t === 'geheim') secret(k);
      if (t === 'feld') {
        // Ackerfurchen mit Getreide oder Kohl, drumherum ein Zaun mit Lücken
        const crop = pick(rand, [['#e8c14e', 0.75], ['#5aa845', 0.5], ['#d8a23a', 0.9]]);
        for (const [i, j] of k.site.cells) {
          const x = k.ox + i * 4 + 2, z = k.oz + j * 4 + 2;
          b.rect(x - 1, z, 0.9, 4, 0.02, '#83562f').rect(x + 1, z, 0.9, 4, 0.02, '#83562f');
          if (rand() < 0.5) b.place(0, 0).box(x + (rand() < 0.5 ? -1 : 1), 0, z, 0.7, crop[1], 3.2, crop[0]);
        }
        const { x0, x1, z0, z1 } = k.site, post = (x, z, ry) => {
          if (rand() < 0.86 && k.free(x, z, 0.3, 0.3, 1.2, -3)) k.item(x, z, 0.3, -3, () => P.fence(b, x, z, ry, ...white));
        };
        for (let x = x0 + 1.5; x < x1; x += 3) post(x, z0 - 0.6, 0), post(x, z1 + 0.6, 0);
        for (let z = z0 + 1.5; z < z1; z += 3) post(x0 - 0.6, z, Math.PI / 2), post(x1 + 0.6, z, Math.PI / 2);
        scatter(k, 5, 0.9, 1.5, 0.8, P.hay);
        scatter(k, 1, 0.6, 3, 0.8, P.scarecrow);
      }
      if (t === 'hof') {
        houses(k, 1 + Math.floor(rand() * 2.5), [[P.barn, 6.6], [(q, x, z, ry, r) => P.cabin(q, x, z, ry, r, { walls: ['#fdf3df', '#e8d3a6', '#b9d0c4'], roofs: ['#c8412f', '#a93426'] }), 6.4], [P.silo, 2.6]]);
        scatter(k, 7, 0.9, 1.2, 0.6, P.hay);
        for (let q = 0; q < 2; q++) {
          const p = k.spot(2, 2, 5);
          if (!p) continue;
          const ry = rand() < 0.5 ? 0 : Math.PI / 2;
          for (let i = 0; i < 6; i++) {
            const x = p.x + (ry ? 0 : i * 3), z = p.z + (ry ? i * 3 : 0);
            if (k.free(x, z, 0.4, 0.4, 0.8, -2)) k.item(x, z, 0.3, -2, () => P.fence(b, x, z, ry, ...white));
          }
        }
        const p = k.spot(2.6, 1.5, 2);
        if (p && rand() < 0.6) k.park(p.x, p.z, rand() * 6, {});
      }
      groups(k, { wald: 15, teich: 6, wiese: 5, feld: 2, hof: 3, geheim: 5 }[t], t === 'wald' ? 5 : 3, 6, 1.2, P.tree);
      rocks(k, t === 'wiese' ? 2 : rand() < 0.4 ? 1 : 0, ['#8f8896', '#a29caa', '#b3adb9', '#7d7788']);
      ramps(k, t === 'feld' || t === 'wiese' ? 0.65 : 0.3, ['#b57a48', '#8a5a34']);
      roadside(k, 21.3, 2.6, (q, x, z, ry) => P.pole(q, x, z, ry + Math.PI / 2), 0.8);
      roadside(k, 40, 2.4, P.sign, 0.25);
      if (rand() < 0.45) roadside(k, 3.05, 3.4, (q, x, z, ry) => P.fence(q, x, z, ry, ...white), 0.9);
      scatter(k, 5, 0.8, 0.6, 0.5, P.bush);
    },
  },

  // -------------------------------------------------------------- Schnee
  schnee: {
    name: 'Schnee', base: 'schnee', bend: 0.9,
    road: { road: '#6d7186', edge: '#8c93a8', shoulder: '#c3d3e2', line: '#ffffff' },
    bank: '#a9c0d6',
    cells(k) {
      const r = k.rand();
      k.theme = k.secret ? 'geheim' : r < 0.38 ? 'wald' : r < 0.62 ? 'see' : (k.ns || k.we) && r < 0.86 ? 'huetten' : 'leer';
      if (k.theme === 'see') blob(k, 'eis', 4.6, 3);
    },
    build(k) {
      const { rand, theme: t } = k;
      if (t === 'geheim') secret(k);
      if (t === 'huetten') {
        houses(k, 1 + Math.floor(rand() * 2.4), [[(q, x, z, ry, r) => P.cabin(q, x, z, ry, r, { walls: ['#8a5530', '#9a6231', '#7a4e5a'], roofs: ['#e6eff7', '#cfdfec'], snow: true }), 6.4]]);
        scatter(k, 4, 1.4, 1, 0.8, (q, x, z) => P.logs(q, x, z, rand() * 3));
        const p = k.spot(2.6, 1.5, 2);
        if (p && rand() < 0.5) k.park(p.x, p.z, rand() * 6);
      }
      rocks(k, { wald: 1, see: 1, huetten: 1, leer: 4, geheim: 1 }[t], P.ICE_ROCK);
      ramps(k, 0.45, ['#38a7f0', '#ffffff']);
      groups(k, { wald: 15, see: 5, huetten: 5, leer: 4, geheim: 6 }[t], t === 'wald' ? 5 : 3, 6, 1.1, P.fir);
      scatter(k, t === 'huetten' ? 4 : 2, 0.8, 1, 0.8, P.snowman);
      roadside(k, 21.3, 2.6, (q, x, z, ry) => P.pole(q, x, z, ry + Math.PI / 2), 0.7);
    },
  },
};
