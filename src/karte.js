// Die feste Karte: Küste, Meer, Flüsse, Gegenden, Städte, Dörfer, Straßennetz, Häuserplätze und besondere Orte.
// Kennt keine Darstellung, nur Zahlen. Wird einmal beim Laden ausgerechnet und ist immer gleich.
//
// Geplant wird in u/v, so wie die Karte im Spiel zu sehen ist: u nach rechts, v nach unten.
// Gerechnet wird in x/z, das ist um 45 Grad gedreht (siehe CAMERA.yaw).

export const Q = Math.SQRT1_2;
export const toXZ = (u, v) => [(u + v) * Q, (v - u) * Q];
export const toUV = (x, z) => [(x - z) * Q, (x + z) * Q];
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

// ---------------------------------------------------------------- Zufall mit Startwert
export function hash(a, b, c, d = 0) {
  let h = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 0x3c6ef372, 0xc2b2ae35) ^ Math.imul(c + 0x1b873593, 0x27d4eb2f) ^ Math.imul(d + 0x165667b1, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  return (h ^ (h >>> 15)) >>> 0;
}
export const unit = (a, b, c, d) => hash(a, b, c, d) / 4294967296;
export function randomFrom(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const SEED = 4711;
/** Weiches Rauschen von 0 bis 1. s: Größe der Flecken in Metern, n: Nummer des Musters */
export function noise(x, z, s, n) {
  const fx = x / s, fz = z / s, ix = Math.floor(fx), iz = Math.floor(fz);
  const u = fx - ix, v = fz - iz, su = u * u * (3 - 2 * u), sv = v * v * (3 - 2 * v);
  const a = unit(SEED, ix, iz, n), c = unit(SEED, ix + 1, iz, n), d = unit(SEED, ix, iz + 1, n), e = unit(SEED, ix + 1, iz + 1, n);
  return a + (c - a) * su + (d - a) * sv + (a - c - d + e) * su * sv;
}

// ---------------------------------------------------------------- Der Plan (alles in u/v)
export const EXTENT = { u: 2500, v: 1550 };           // so weit reicht das Kartenbild
const A = 2020, B = 1190;                              // halbe Breite und Höhe der Insel
const BAYS = [[-900, 1180, 150], [820, 1130, 190], [2020, 250, 170], [-1990, -60, 150], [250, -1330, 170], [-1500, 1020, 120]];
// Inseln: Mitte, halbe Breite, halbe Höhe
const ISLANDS = [[-2110, 830, 170, 95], [1890, -950, 150, 100], [2290, 580, 80, 130], [-1960, -930, 165, 100], [-260, 1430, 130, 62], [760, -1420, 175, 66], [-1180, 1360, 90, 70]];
// Gegenden: Der nächste Punkt gewinnt, die Ränder sind verwackelt und gehen weich ineinander über
const REGIONS = {
  schnee: [[-1500, -620], [-900, -950], [-250, -1080], [-1150, -560], [-500, -760], [-1850, -500]],
  land: [[-1300, 420], [-600, 80], [-420, 640], [300, 760], [-1750, 300], [150, -100], [620, -900], [420, -420], [-60, -380], [-1000, 950]],
  wueste: [[1250, 520], [1500, -60], [850, 760], [1150, -480], [1800, 350], [1500, -620], [900, 150]],
};
export const TOWNS = [
  { id: 'klotzburg', name: 'Klotzburg', u: 160, v: -30, r: 470, rings: [88, 200, 325, 455], spokes: 8, city: true },
  { id: 'moewenhafen', name: 'Möwenhafen', u: -890, v: 780, r: 280, rings: [80, 178, 268], spokes: 6, city: true },
  { id: 'staubstadt', name: 'Staubstadt', u: 1420, v: 110, r: 250, rings: [76, 162, 238], spokes: 6, city: true },
  { id: 'flockenheim', name: 'Flockenheim', u: -880, v: -640, r: 200, rings: [80, 182], spokes: 5, city: true },
  { name: 'Gackersdorf', u: -470, v: 330, r: 125 },
  { name: 'Rübenau', u: -1010, v: 190, r: 120 },
  { name: 'Muhlingen', u: -1570, v: 420, r: 115 },
  { name: 'Moosbach', u: 420, v: -760, r: 120 },
  { name: 'Krabbenstrand', u: 330, v: 860, r: 130 },
  { name: 'Sandkuhlen', u: 960, v: 640, r: 115 },
  { name: 'Dürrbach', u: 1060, v: -470, r: 115 },
  { name: 'Eiszapfing', u: -1450, v: -330, r: 115 },
  { name: 'Bibberdorf', u: -260, v: -880, r: 110 },
  { name: 'Knallfeld', u: 1690, v: 480, r: 95 },
];
const LINKS = [[0, 4], [0, 7], [0, 8], [0, 10], [0, 2], [4, 5], [5, 6], [4, 1], [5, 1], [5, 11], [11, 3], [3, 12], [12, 7], [3, 4], [7, 10], [10, 2], [2, 13], [13, 9], [9, 8], [8, 1], [0, 9], [3, 0], [6, 11], [6, 1]];
const RIVERS = [
  { half: 12, pts: [[-560, -600], [-330, -420], [-130, -230], [20, -90], [30, 90], [110, 330], [40, 560], [160, 780], [120, 1010], [190, 1300]] },
  { half: 9.5, pts: [[-1270, -120], [-1230, 60], [-1340, 260], [-1250, 480], [-1330, 700], [-1290, 1010]] },
  { half: 8.5, pts: [[700, -640], [780, -480], [700, -300], [830, -90], [760, 150], [640, 420], [700, 700], [820, 960]] },
];
const LAKES = [[-690, -30, 120, 85], [-1290, -120, 95, 70], [700, -650, 100, 75], [-560, -610, 90, 70], [-1190, -760, 105, 80], [-1700, -330, 80, 95], [1730, 60, 48, 36], [-1650, 700, 85, 60]];

// Besondere Orte. car: dort steht ein Fahrzeug zum Freischalten. see: liegt auf einer Insel oder im Wasser.
export const ORTE = [
  { id: 'tempel', name: 'Goldener Tempel', u: 1180, v: 330, r: 13, car: 'goldesel', biome: 'wueste' },
  { id: 'wohnzimmer', name: 'Wohnzimmer im Freien', u: 330, v: 330, r: 10, car: 'rennsofa', biome: 'stadt' },
  { id: 'grillplatz', name: 'Großer Grillplatz', u: -1330, v: 620, r: 12, car: 'wurstmobil', biome: 'land' },
  { id: 'eispalast', name: 'Eispalast', u: -1560, v: -640, r: 12, car: 'schneeflitzer', biome: 'schnee' },
  { id: 'schatzinsel', name: 'Schatzinsel', u: -2080, v: 830, r: 13, biome: 'land' },
  { id: 'bruchlandung', name: 'Bruchlandung', u: 1640, v: -480, r: 13, biome: 'wueste' },
  { id: 'steinkreis', name: 'Steinkreis', u: -760, v: 480, r: 13, biome: 'land' },
  { id: 'schachbrett', name: 'Riesenschach', u: 120, v: 640, r: 13, biome: 'land' },
  { id: 'knochen', name: 'Knochental', u: 980, v: 900, r: 13, biome: 'wueste' },
  { id: 'schneefamilie', name: 'Familie Schneemann', u: -560, v: -1010, r: 11, biome: 'schnee' },
  { id: 'leuchtturm', name: 'Alter Leuchtturm', u: 1870, v: -930, r: 9, biome: 'land' },
  { id: 'ententeich', name: 'Entenbucht', u: -250, v: 1420, r: 9, car: 'ente', biome: 'land' },
  { id: 'pyramide', name: 'Verschobene Pyramide', u: 1500, v: 760, r: 17, biome: 'wueste' },
  { id: 'iglus', name: 'Iglu-Siedlung', u: -1950, v: -900, r: 13, biome: 'schnee' },
];

// ---------------------------------------------------------------- Küste und Gegenden
/** Meter bis zur Küste: positiv an Land, negativ im Meer */
export function coast(x, z) {
  const [u, v] = toUV(x, z), r = Math.hypot(u / A, v / B) || 1e-6, slope = Math.hypot(u / (A * A), v / (B * B)) / r;
  let d = Math.min(900, (1 - r) / (slope || 1e-9));
  if (d > 420) return d - 220;
  const rough = (noise(x, z, 70, 2) - 0.5) * 44 + (noise(x, z, 24, 3) - 0.5) * 12;
  d += (noise(x, z, 330, 1) - 0.5) * 380 + rough;
  for (const [bu, bv, br] of BAYS) d = Math.min(d, Math.hypot(u - bu, v - bv) - br + rough);
  for (const [iu, iv, a, b] of ISLANDS) {
    const du = u - iu, dv = v - iv;
    if (Math.abs(du) > a + 260 || Math.abs(dv) > b + 260) continue;
    const q = Math.hypot(du / a, dv / b) || 1e-6;
    d = Math.max(d, ((1 - q) * q) / Math.hypot(du / (a * a), dv / (b * b)) + rough * 1.5 + (noise(x, z, 110, 9) - 0.5) * 60);
  }
  return d;
}
/** Abstand zum nächsten See, negativ mittendrin */
export function lake(x, z) {
  const [u, v] = toUV(x, z);
  let best = 999;
  for (const [lu, lv, a, b] of LAKES) {
    const du = u - lu, dv = v - lv;
    if (Math.abs(du) > a + 90 || Math.abs(dv) > b + 90) continue;
    const r = Math.hypot(du / a, dv / b);
    best = Math.min(best, (r - 1) * Math.min(a, b) + (noise(x, z, 34, 4) - 0.5) * 26);
  }
  return best;
}

const warped = [0, 0];
function warp(x, z) {
  const [u, v] = toUV(x, z);
  warped[0] = u + (noise(x, z, 260, 5) - 0.5) * 330 + (noise(x, z, 60, 6) - 0.5) * 60;
  warped[1] = v + (noise(x, z, 260, 7) - 0.5) * 330 + (noise(x, z, 60, 8) - 0.5) * 60;
  return warped;
}
const NAMES = Object.keys(REGIONS), BLEND = 190;
/** Gegend und Nachbargegend. t: Anteil des Nachbarn, 0 bis 0,5 */
export function region(x, z, out = {}) {
  const [u, v] = warp(x, z);
  let d1 = 1e9, d2 = 1e9;
  for (const n of NAMES) {
    let d = 1e9;
    for (const [pu, pv] of REGIONS[n]) d = Math.min(d, Math.hypot(u - pu, v - pv));
    if (d < d1) (d2 = d1), (out.b = out.a), (d1 = d), (out.a = n);
    else if (d < d2) (d2 = d), (out.b = n);
  }
  out.t = 0.5 * (1 - clamp((d2 - d1) / BLEND, 0, 1));
  return out;
}
/** Dichte von 0 bis 1: Wald auf dem Land und im Schnee, Felsen in der Wüste */
export const forest = (x, z) => noise(x, z, 150, 21) * 0.72 + noise(x, z, 42, 22) * 0.28;

const BIG = TOWNS.map((t, i) => {
  const [x, z] = toXZ(t.u, t.v);
  return Object.assign(t, { i, x, z });
});
/** Lage in der Stadt: 0 ist die Mitte, 1 der Stadtrand. town: welche */
export function cityAt(x, z, list = BIG) {
  let best = 9, town = null;
  for (const t of list) {
    const dx = x - t.x, dz = z - t.z;
    if (Math.abs(dx) > t.r * 1.5 || Math.abs(dz) > t.r * 1.5) continue;
    const a = Math.atan2(dx, dz), k = Math.hypot(dx, dz) / (t.r * shape(t, a));
    if (k < best) (best = k), (town = t);
  }
  return { k: best, town };
}
const CITIES = BIG.filter((t) => t.city);
/** Umriss eines Ortes in Richtung a: länglich und verbeult */
function shape(t, a) {
  const long = t.city ? 1.06 + unit(SEED, t.i, 1, 71) * 0.13 : 1.1, b = a - unit(SEED, t.i, 2, 71) * 6.283;
  return wobble(t.i, a, 0.085) / Math.sqrt((Math.cos(b) / long) ** 2 + (Math.sin(b) * long) ** 2);
}
/** Unrunder Kreis, damit Ringstraßen und Stadtränder nicht wie mit dem Zirkel gezogen wirken */
function wobble(i, a, k) {
  const p = (n) => unit(SEED, i, n, 70) * 6.283;
  return 1 + k * (Math.sin(2 * a + p(1)) + 0.7 * Math.sin(3 * a + p(2)) + 0.45 * Math.sin(5 * a + p(3)));
}

// ---------------------------------------------------------------- Linien mit schnellem Nachschlagen
const CELL = 32, REACH = 27; // weiter als REACH wird nicht gesucht
const cellKey = (i, j) => (i + 4096) * 8192 + j + 4096;
class Lines {
  constructor() {
    this.map = new Map();
  }
  add(seg) {
    const x0 = Math.floor((Math.min(seg.ax, seg.bx) - REACH) / CELL), x1 = Math.floor((Math.max(seg.ax, seg.bx) + REACH) / CELL);
    const z0 = Math.floor((Math.min(seg.az, seg.bz) - REACH) / CELL), z1 = Math.floor((Math.max(seg.az, seg.bz) + REACH) / CELL);
    for (let i = x0; i <= x1; i++) for (let j = z0; j <= z1; j++) {
      const k = cellKey(i, j), l = this.map.get(k);
      l ? l.push(seg) : this.map.set(k, [seg]);
    }
  }
  addPath(pts, more) {
    let s = 0;
    for (let i = 1; i < pts.length; i++) {
      const [ax, az] = pts[i - 1], [bx, bz] = pts[i], len = Math.hypot(bx - ax, bz - az);
      if (len < 1e-4) continue;
      this.add({ ax, az, bx, bz, len, s, i: i - 1, ...more });
      s += len;
    }
    return s;
  }
  /** Nächste Linie. width: Abstand zum Rand statt zur Mitte. skip(seg) lässt welche aus. */
  near(x, z, skip, width) {
    const list = this.map.get(cellKey(Math.floor(x / CELL), Math.floor(z / CELL)));
    let best = null, bd = 1e9, bt = 0;
    if (list) for (const g of list) {
      if (skip && skip(g)) continue;
      const dx = g.bx - g.ax, dz = g.bz - g.az, t = clamp(((x - g.ax) * dx + (z - g.az) * dz) / (g.len * g.len), 0, 1);
      const d = Math.hypot(g.ax + dx * t - x, g.az + dz * t - z) - (width ? g.half : 0);
      if (d < bd) (bd = d), (best = g), (bt = t);
    }
    return best && { seg: best, d: bd, s: best.s + best.len * bt, x: best.ax + (best.bx - best.ax) * bt, z: best.az + (best.bz - best.az) * bt };
  }
  edge(x, z) {
    const list = this.map.get(cellKey(Math.floor(x / CELL), Math.floor(z / CELL)));
    let bd = 999;
    if (list) for (const g of list) {
      const dx = g.bx - g.ax, dz = g.bz - g.az, t = clamp(((x - g.ax) * dx + (z - g.az) * dz) / (g.len * g.len), 0, 1);
      const d = Math.hypot(g.ax + dx * t - x, g.az + dz * t - z) - g.half;
      if (d < bd) bd = d;
    }
    return bd;
  }
}

/** Ecken abrunden und in gleich lange Stücke teilen */
function smooth(pts, rounds = 2, closed = false) {
  for (; rounds > 0; rounds--) {
    const out = closed ? [] : [pts[0]];
    for (let i = 0; i < pts.length - (closed ? 0 : 1); i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length];
      out.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]);
    }
    if (!closed) out.push(pts[pts.length - 1]);
    pts = out;
  }
  return closed ? [...pts, pts[0]] : pts;
}
function resample(pts, step) {
  let total = 0;
  for (let i = 1; i < pts.length; i++) total += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  const n = Math.max(1, Math.round(total / step)), d = total / n, out = [pts[0]];
  let need = d;
  for (let i = 1; i < pts.length; i++) {
    let [ax, az] = pts[i - 1];
    const [bx, bz] = pts[i];
    let len = Math.hypot(bx - ax, bz - az);
    while (len > need && out.length < n) {
      const t = need / len;
      ax += (bx - ax) * t;
      az += (bz - az) * t;
      out.push([ax, az]);
      len = Math.hypot(bx - ax, bz - az);
      need = d;
    }
    need -= len;
  }
  out.push(pts[pts.length - 1]);
  return out;
}

const rivers = new Lines();
for (const r of RIVERS) {
  const pts = resample(smooth(r.pts.map(([u, v]) => toXZ(u, v)), 3), 10).map(([x, z]) => [x + (noise(x, z, 80, 11) - 0.5) * 34, z + (noise(x, z, 80, 12) - 0.5) * 34]);
  r.path = smooth(pts, 1);
  rivers.addPath(r.path, { half: r.half });
}
/** Meter bis zum nächsten Wasser: positiv an Land, negativ im Wasser */
export const river = (x, z) => rivers.edge(x, z);
export function land(x, z) {
  return Math.min(coast(x, z), lake(x, z), rivers.edge(x, z));
}

// ---------------------------------------------------------------- Straßennetz
const roads = [], index = new Lines();
/** Schiebt Straßenpunkte vom Meer und von Seen weg */
function dry(pts, margin) {
  const f = (x, z) => Math.min(coast(x, z), lake(x, z) + 12);
  for (let round = 0; round < 14; round++) {
    let moved = false;
    for (let i = 1; i < pts.length - 1; i++) {
      const p = pts[i], d = f(p[0], p[1]);
      if (d > margin) continue;
      const gx = f(p[0] + 12, p[1]) - f(p[0] - 12, p[1]), gz = f(p[0], p[1] + 12) - f(p[0], p[1] - 12), l = Math.hypot(gx, gz) || 1;
      const k = Math.min(22, margin - d);
      p[0] += (gx / l) * k;
      p[1] += (gz / l) * k;
      moved = true;
    }
    for (let i = 1; i < pts.length - 1; i++) for (const c of [0, 1]) pts[i][c] = pts[i][c] * 0.5 + (pts[i - 1][c] + pts[i + 1][c]) * 0.25;
    if (!moved) break;
  }
  return pts;
}

/** Einmündung auf einer vorhandenen Straße. Liegt schon eine in der Nähe, wird sie mitbenutzt. */
function cut(hit) {
  const r = roads[hit.seg.road], near = 20;
  if (hit.s < near) return r.a;
  if (hit.s > r.len - near) return r.b;
  let c = r.cuts.find((q) => Math.abs(q.s - hit.s) < near);
  if (!c) r.cuts.push((c = { s: hit.s, node: { x: hit.x, z: hit.z, edges: [] } }));
  return c.node;
}
const GAP = 19;
/** Fügt eine Straße ein. Wo sie einer anderen nahe kommt, entsteht eine Kreuzung oder Einmündung. */
function addRoad(raw, kind, half, { closed = false, min = 46, keep = null } = {}) {
  const pts = resample(raw, 8), pieces = [];
  let piece = null, last = null;
  for (let i = 0; i < pts.length; i++) {
    const [x, z] = pts[i];
    if (keep && !keep(x, z)) {
      if (piece) pieces.push(piece);
      piece = last = null;
      continue;
    }
    const hit = index.near(x, z), close = hit && hit.d < GAP;
    if (close) {
      if (piece) {
        piece.b = cut(hit);
        piece.pts.push([piece.b.x, piece.b.z]);
        pieces.push(piece);
        piece = null;
      }
      last = hit;
    } else {
      if (!piece) {
        piece = { pts: [], a: null, b: null };
        if (last) {
          piece.a = cut(last);
          piece.pts.push([piece.a.x, piece.a.z]);
        }
      }
      piece.pts.push([x, z]);
      last = null;
    }
  }
  if (piece) pieces.push(piece);
  if (closed && pieces.length) {
    const first = pieces[0], end = pieces[pieces.length - 1];
    if (!first.a && !end.b) {
      if (first === end) {
        const [x, z] = first.pts[0];
        first.a = first.b = { x, z, edges: [] };
      } else { // der Ring beginnt mitten auf einem freien Stück: Anfang und Ende gehören zusammen
        end.pts.push(...first.pts.slice(1));
        end.b = first.b;
        pieces.shift();
      }
    }
  }
  for (const p of pieces) {
    if (p.a === p.b && p.a && !closed) continue;
    let len = 0;
    for (let i = 1; i < p.pts.length; i++) len += Math.hypot(p.pts[i][0] - p.pts[i - 1][0], p.pts[i][1] - p.pts[i - 1][1]);
    if (len < min || p.pts.length < 3) continue;
    const ends = [p.pts[0], p.pts[p.pts.length - 1]];
    const inner = resample(smooth(p.pts, 1), 8);
    inner[0] = ends[0];
    inner[inner.length - 1] = ends[1];
    const road = { kind, half, cuts: [], a: p.a || { x: ends[0][0], z: ends[0][1], edges: [] }, b: p.b || { x: ends[1][0], z: ends[1][1], edges: [] } };
    road.pts = inner;
    road.len = index.addPath(inner, { road: roads.length, half });
    roads.push(road);
  }
}

/** Geschwungene Linie zwischen zwei Punkten */
function curve(ax, az, bx, bz, bend, rand) {
  const dx = bx - ax, dz = bz - az, len = Math.hypot(dx, dz), n = Math.max(4, Math.round(len / 24)), c = [];
  for (let m = 1; m < 6; m++) c.push(((rand() * 2 - 1) * bend * len) / m ** 0.75);
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n;
    let off = 0;
    for (let m = 1; m < 6; m++) off += c[m - 1] * Math.sin(m * Math.PI * t);
    return [ax + dx * t - (dz / len) * off, az + dz * t + (dx / len) * off];
  });
}

(function plan() {
  // Städte: verbeulte Ringe, dazwischen krumme Querstraßen
  for (const t of CITIES) {
    const rand = randomFrom(hash(SEED, t.i, 1, 1));
    const at = (r, a) => {
      // Weiter innen verrutscht die Mitte, damit die Ringe nicht ineinander liegen wie eine Zielscheibe
      const k = r * shape(t, a) * (1 + 0.05 * Math.sin(a * 3 + r)), off = (1 - r / t.r) * t.r * 0.16;
      return [t.x + Math.sin(a) * k + Math.sin(t.i * 2 + r * 0.004) * off + (noise(a * 40 + t.i * 99, r, 11, 13) - 0.5) * 34, t.z + Math.cos(a) * k + Math.cos(t.i * 2 + r * 0.004) * off + (noise(a * 40 + t.i * 99, r, 11, 14) - 0.5) * 34];
    };
    // Breite Straßen quer durch die ganze Stadt
    for (let i = 0; i < (t.r > 400 ? 3 : t.r > 240 ? 1 : 0); i++) {
      const a = rand() * 6.283, b = a + 2.2 + rand() * 1.5, p = at(t.r * 0.97, a), q = at(t.r * 0.97, b);
      addRoad(smooth(curve(p[0], p[1], q[0], q[1], 0.13, rand), 2), 'stadt', 6, { keep: (x, z) => coast(x, z) > 24 });
    }
    const ok = (x, z) => coast(x, z) > 24 && lake(x, z) > 8;
    for (const r of t.rings) {
      const n = Math.round((r * 6.283) / 22);
      // Der äußere Ring ist ganz, innen fehlen hier und da Stücke
      const holes = r === t.rings[t.rings.length - 1] || r < 100 ? [] : [rand() * 6.283, rand() * 6.283];
      const whole = (x, z) => ok(x, z) && !holes.some((h) => Math.cos(Math.atan2(x - t.x, z - t.z) - h) > Math.cos(42 / r));
      addRoad(smooth(Array.from({ length: n }, (_, i) => at(r, (i / n) * 6.283)), 2, true), 'stadt', 6, { closed: true, keep: whole });
    }
    const spokes = Array.from({ length: t.spokes }, (_, i) => ((i + (rand() - 0.5) * 0.55) / t.spokes) * 6.283);
    for (let g = 0; g < t.rings.length - 1; g++) {
      const r0 = t.rings[g], r1 = t.rings[g + 1], list = [...spokes].sort((a, b) => a - b), all = [...list];
      for (let i = 0; i < list.length; i++) { // große Lücken bekommen eine Straße dazwischen
        const a = list[i], b = i + 1 < list.length ? list[i + 1] : list[0] + 6.283, n = Math.floor(((b - a) * (r0 + r1)) / 2 / 118);
        for (let q = 1; q < n; q++) all.push(a + ((b - a) * (q + (rand() - 0.5) * 0.4)) / n);
      }
      for (const a of all) {
        const p = at(r0, a), q = at(r1, a + ((rand() - 0.5) * 26) / r1);
        addRoad(curve(p[0], p[1], q[0], q[1], 0.12, rand), 'stadt', 6, { min: 34, keep: ok });
      }
    }
  }
  // Landstraßen von Ort zu Ort
  const country = (x, z) => cityAt(x, z, CITIES).k > 0.93;
  LINKS.forEach(([i, k], n) => {
    const a = TOWNS[i], b = TOWNS[k], rand = randomFrom(hash(SEED, n, 2, 2));
    addRoad(smooth(dry(curve(a.x, a.z, b.x, b.z, 0.125, rand), 60), 2), 'land', 5, { keep: country });
  });
  // Küstenstraße rund um die Insel
  const ring = [];
  for (let i = 0; i < 150; i++) {
    const a = (i / 150) * 6.283;
    let k = 1.25;
    for (; k > 0.3; k -= 0.012) {
      const [x, z] = toXZ(Math.cos(a) * A * k, Math.sin(a) * B * k);
      if (coast(x, z) > 85 && coast(...toXZ(Math.cos(a) * A * (k - 0.1), Math.sin(a) * B * (k - 0.1))) > 85) break;
    }
    ring.push(toXZ(Math.cos(a) * A * k, Math.sin(a) * B * k));
  }
  for (const p of ring) (p[0] += (noise(p[0], p[1], 170, 15) - 0.5) * 170), (p[1] += (noise(p[0], p[1], 170, 16) - 0.5) * 170);
  const loop = dry([...ring, ring[0]], 44);
  for (const p of loop) (p[0] += (noise(p[0], p[1], 120, 17) - 0.5) * 90), (p[1] += (noise(p[0], p[1], 120, 18) - 0.5) * 90);
  loop.pop();
  addRoad(smooth(loop, 2, true), 'land', 5, { closed: true, keep: country });
  // Dörfer: eine krumme Hauptstraße, Gassen zu beiden Seiten und eine Straße hintenherum
  for (const t of TOWNS) {
    if (t.city) continue;
    const rand = randomFrom(hash(SEED, t.i, 3, 3)), a = rand() * 6.283, dx = Math.sin(a), dz = Math.cos(a), put = (pts, min = 34) => addRoad(smooth(dry(pts, 30), 1), 'dorf', 4.4, { min, keep: (x, z) => land(x, z) > 16 });
    const main = curve(t.x - dx * t.r, t.z - dz * t.r, t.x + dx * t.r, t.z + dz * t.r, 0.12, rand);
    put(main);
    const on = (k) => main[Math.round(k * (main.length - 1))], side = rand() < 0.5 ? 1 : -1, far = t.r * (0.5 + rand() * 0.25);
    const p = on(0.12), q = on(0.88), out = (o, k) => [o[0] + dz * side * far * k, o[1] - dx * side * far * k];
    put([p, out(p, 0.8), out(on(0.35), 1.1), out(on(0.6), 1), out(q, 0.7), q]);
    for (let i = 0; i < 4; i++) {
      const k = on(0.15 + i * 0.23 + rand() * 0.06), l = t.r * (0.55 + rand() * 0.4), b = a + (i % 3 ? -side : side) * (1.57 + (rand() - 0.5) * 0.7);
      put(curve(k[0], k[1], k[0] + Math.sin(b) * l, k[1] + Math.cos(b) * l, 0.14, rand));
    }
  }
  // Feldwege: schmal, kurvig und meist ohne Ziel
  for (let i = 0; i < 90; i++) {
    const rand = randomFrom(hash(SEED, i, 4, 4)), [x, z] = toXZ((rand() * 2 - 1) * A * 0.92, (rand() * 2 - 1) * B * 0.9);
    if (coast(x, z) < 90 || lake(x, z) < 30 || cityAt(x, z).k < 1.15) continue;
    const a = rand() * 6.283, l = 130 + rand() * 260;
    const pts = dry(curve(x, z, x + Math.sin(a) * l, z + Math.cos(a) * l, 0.13, rand), 45);
    const start = roads.length;
    addRoad(smooth(pts, 2), 'weg', 3.2, { min: 70, keep: (px, pz) => cityAt(px, pz).k > 1.02 && land(px, pz) > 12 });
    // Nur Wege behalten, die irgendwo anschließen
    for (let r = roads.length - 1; r >= start; r--) if (!roads[r].a.linked && !roads[r].b.linked && roads[r].a.edges && !touches(roads[r])) roads[r].lost = true;
  }
})();
/** Hängt mindestens ein Ende an einer anderen Straße? */
function touches(r) {
  const used = (n) => roads.some((o) => o !== r && (o.a === n || o.b === n || o.cuts.some((c) => c.node === n)));
  return used(r.a) || used(r.b);
}

// Straßen an den Einmündungen teilen: Übrig bleiben Stücke (edges) zwischen Knoten (nodes)
export const nodes = [], edges = [];
const lines = new Lines(), tileSegs = new Map(), TILE = 64;
export const tileKey = (tx, tz) => (tx + 50000) * 100000 + tz + 50000;
const join = (n) => {
  if (n.i === undefined) (n.i = nodes.length), nodes.push(n), (n.edges = []);
  return n;
};
function addEdge(pts, a, b, kind, half) {
  const e = { i: edges.length, pts, kind, half, a: join(a), b: join(b), s: [0], n: [] };
  for (let i = 1; i < pts.length; i++) e.s.push(e.s[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  e.len = e.s[e.s.length - 1];
  // Quer zur Fahrtrichtung an jedem Punkt, an Ecken gemittelt
  for (let i = 0; i < pts.length; i++) {
    const p = pts[Math.max(0, i - 1)], q = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
    e.n.push([-(q[1] - p[1]) / l, (q[0] - p[0]) / l]);
  }
  e.a.edges.push(e);
  if (e.b !== e.a) e.b.edges.push(e);
  edges.push(e);
  lines.addPath(pts, { edge: e, half });
  for (let i = 0; i < pts.length - 1; i++) {
    const k = tileKey(Math.floor((pts[i][0] + pts[i + 1][0]) / 2 / TILE), Math.floor((pts[i][1] + pts[i + 1][1]) / 2 / TILE)), l = tileSegs.get(k);
    l ? l.push([e, i]) : tileSegs.set(k, [[e, i]]);
  }
}
for (const r of roads) {
  if (r.lost) continue;
  const cuts = [...r.cuts].sort((p, q) => p.s - q.s);
  let pts = [r.pts[0]], from = r.a, s = 0, c = 0;
  for (let i = 1; i < r.pts.length; i++) {
    const p = r.pts[i], l = Math.hypot(p[0] - r.pts[i - 1][0], p[1] - r.pts[i - 1][1]);
    while (c < cuts.length && cuts[c].s <= s + l) {
      const node = cuts[c++].node;
      pts.push([node.x, node.z]);
      addEdge(pts, from, node, r.kind, r.half);
      pts = [[node.x, node.z]];
      from = node;
    }
    const q = pts[pts.length - 1];
    if (Math.hypot(q[0] - p[0], q[1] - p[1]) > 2.5 || i === r.pts.length - 1) pts.push(p);
    s += l;
  }
  if (pts.length > 1) addEdge(pts, from, r.b, r.kind, r.half);
}

const nodeTiles = new Map();
for (const n of nodes) {
  const k = tileKey(Math.floor(n.x / TILE), Math.floor(n.z / TILE)), l = nodeTiles.get(k);
  l ? l.push(n) : nodeTiles.set(k, [n]);
}
export const nodesIn = (tx, tz) => nodeTiles.get(tileKey(tx, tz)) || [];

// ---------------------------------------------------------------- Fragen an das Straßennetz
/** Abstand zum nächsten Straßenrand, negativ auf der Straße. Weiter als etwa 25 m entfernt: große Zahl */
export const roadEdge = (x, z) => lines.edge(x, z);
/** 'road', 'weg' oder null. Asphalt geht vor. */
export function onRoad(x, z) {
  const list = lines.map.get(cellKey(Math.floor(x / CELL), Math.floor(z / CELL)));
  let found = null;
  if (list) for (const g of list) {
    const dx = g.bx - g.ax, dz = g.bz - g.az, t = clamp(((x - g.ax) * dx + (z - g.az) * dz) / (g.len * g.len), 0, 1);
    if (Math.hypot(g.ax + dx * t - x, g.az + dz * t - z) > g.half + 0.4) continue;
    if (g.edge.kind !== 'weg') return 'road';
    found = 'weg';
  }
  return found;
}
/** Nächstes Straßenstück mit Stelle s, höchstens etwa 25 m entfernt, sonst null */
export const nearestRoad = (x, z, skip) => lines.near(x, z, skip);
export const segmentsIn = (tx, tz) => tileSegs.get(tileKey(tx, tz)) || [];
/** Punkt auf einem Straßenstück mit Richtung dx/dz */
export function along(e, s, out = {}) {
  s = clamp(s, 0, e.len);
  let lo = 0, hi = e.s.length - 1;
  while (hi - lo > 1) {
    const m = (lo + hi) >> 1;
    e.s[m] <= s ? (lo = m) : (hi = m);
  }
  const p = e.pts[lo], q = e.pts[hi], l = e.s[hi] - e.s[lo] || 1, t = (s - e.s[lo]) / l;
  out.x = p[0] + (q[0] - p[0]) * t;
  out.z = p[1] + (q[1] - p[1]) * t;
  out.dx = (q[0] - p[0]) / l;
  out.dz = (q[1] - p[1]) / l;
  return out;
}
/** Stelle s auf dem Stück e, die x/z am nächsten liegt. Sucht rund um hint. */
export function projectOn(e, x, z, hint) {
  let best = 0, bd = 1e9;
  for (let i = 0; i < e.pts.length - 1; i++) {
    if (hint !== undefined && (e.s[i + 1] < hint - 30 || e.s[i] > hint + 30)) continue;
    const [ax, az] = e.pts[i], dx = e.pts[i + 1][0] - ax, dz = e.pts[i + 1][1] - az, l2 = dx * dx + dz * dz || 1;
    const t = clamp(((x - ax) * dx + (z - az) * dz) / l2, 0, 1), d = (ax + dx * t - x) ** 2 + (az + dz * t - z) ** 2;
    if (d < bd) (bd = d), (best = e.s[i] + (e.s[i + 1] - e.s[i]) * t);
  }
  return best;
}
/** Wohin an der Kreuzung? Liefert { e, dir } oder umgedreht, wenn es eine Sackgasse ist. */
export function turnAt(e, dir, choose = Math.random) {
  const node = dir > 0 ? e.b : e.a, list = node.edges.filter((o) => o !== e);
  if (!list.length) return { e, dir: -dir };
  const o = list[Math.floor(choose() * list.length)];
  return { e: o, dir: o.a === node ? 1 : -1 };
}

/** Kürzester Weg über Straßen. from/to: Ergebnisse von nearestRoad. Liefert Punkte alle paar Meter oder null. */
export function route(from, to, limit = 90) {
  const e0 = from.seg.edge, e1 = to.seg.edge, out = [];
  const walk = (e, a, b) => {
    const dir = b > a ? 1 : -1;
    for (let s = a; dir > 0 ? s < b : s > b; s += dir * 9) {
      const p = along(e, s);
      out.push([p.x, p.z]);
    }
  };
  if (e0 === e1) {
    walk(e0, from.s, to.s);
    out.push([to.x, to.z]);
    return out;
  }
  const best = new Map(), open = [];
  const h = (n) => Math.hypot(n.x - to.x, n.z - to.z);
  const push = (n, g, via, e) => {
    const old = best.get(n);
    if (old && old.g <= g) return;
    best.set(n, { g, via, e });
    open.push([g + h(n), n, g]);
  };
  push(e0.a, from.s, null, e0);
  push(e0.b, e0.len - from.s, null, e0);
  let goal = null, gd = 1e9;
  while (open.length && limit-- > 0) {
    let k = 0;
    for (let i = 1; i < open.length; i++) if (open[i][0] < open[k][0]) k = i;
    const [f, n, g] = open.splice(k, 1)[0];
    if (f >= gd) break;
    if (best.get(n).g < g) continue;
    for (const [end, rest] of [[e1.a, to.s], [e1.b, e1.len - to.s]]) if (n === end && g + rest < gd) (gd = g + rest), (goal = n);
    for (const e of n.edges) push(e.a === n ? e.b : e.a, g + e.len, n, e);
  }
  if (!goal) return null;
  const chain = [];
  for (let n = goal; n; n = best.get(n).via) chain.unshift([n, best.get(n)]);
  chain.forEach(([n, b], i) => {
    if (i === 0) walk(b.e, from.s, n === b.e.a && (b.e.a !== b.e.b || from.s < b.e.len / 2) ? 0 : b.e.len);
    else walk(b.e, b.e.a === b.via ? 0 : b.e.len, b.e.a === b.via ? b.e.len : 0);
  });
  walk(e1, goal === e1.a ? 0 : e1.len, to.s);
  out.push([to.x, to.z]);
  return out;
}

// ---------------------------------------------------------------- Seeweg und Stege
/** Rundkurs für Boote vor der Küste, als Straßenstück ohne Kreuzung */
export const seaLane = (() => {
  const pts = [];
  for (let i = 0; i < 160; i++) {
    const a = (i / 160) * 6.283;
    let k = 1.9;
    while (k > 0.6 && coast(...toXZ(Math.cos(a) * A * k, Math.sin(a) * B * k)) < -75) k -= 0.01;
    pts.push(toXZ(Math.cos(a) * A * k, Math.sin(a) * B * k));
  }
  for (let r = 0; r < 3; r++) for (let i = 0; i < pts.length; i++) {
    const p = pts[(i + pts.length - 1) % pts.length], q = pts[(i + 1) % pts.length];
    pts[i] = [pts[i][0] * 0.4 + (p[0] + q[0]) * 0.3, pts[i][1] * 0.4 + (p[1] + q[1]) * 0.3];
  }
  const path = resample(smooth(pts, 2, true), 12), e = { i: -1, pts: path, kind: 'see', half: 10, s: [0], see: true };
  for (let i = 1; i < path.length; i++) e.s.push(e.s[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]));
  e.len = e.s[e.s.length - 1];
  e.a = e.b = { edges: [e] };
  return e;
})();

export const piers = [];
(function harbours() {
  // Von diesen Orten geht es Richtung Meer, dort entstehen Stege
  const spots = [[1, 5], [8, 3], [0, 0]];
  const make = (x, z, dx, dz, len, big) => {
    for (let i = 0; i < 90 && coast(x, z) > 1; i++) (x += dx * 6), (z += dz * 6);
    if (coast(x, z) > 4 || coast(x + dx * len, z + dz * len) > -7 || piers.some((p) => Math.hypot(p.x - x, p.z - z) < 34)) return;
    const back = 9, half = (len + back) / 2, cx = x + dx * (half - back), cz = z + dz * (half - back);
    piers.push({ x: cx, z: cz, ry: Math.atan2(dx, dz), hw: big ? 3.4 : 2.2, hd: half, dx, dz, big });
  };
  for (const [i, n] of spots) {
    const t = TOWNS[i];
    for (let q = 0; q < n * 7 && piers.length < 9; q++) {
      const a = unit(SEED, i, q, 91) * 6.283, x = t.x + Math.sin(a) * t.r * 0.7, z = t.z + Math.cos(a) * t.r * 0.7;
      if (coast(x + Math.sin(a) * 260, z + Math.cos(a) * 260) < -20) make(x, z, Math.sin(a), Math.cos(a), i === 1 ? 34 : 24, i === 1);
    }
  }
  for (let i = 0; i < 22; i++) { // kleine Stege rund um die Insel
    const a = ((i + unit(SEED, i, 5, 92) * 0.6) / 22) * 6.283, c = Math.cos(a), s = Math.sin(a);
    let k = 1.4;
    while (k > 0.5 && coast(...toXZ(c * A * k, s * B * k)) < 0) k -= 0.006;
    const [x, z] = toXZ(c * A * (k - 0.012), s * B * (k - 0.012)), gx = coast(x + 14, z) - coast(x - 14, z), gz = coast(x, z + 14) - coast(x, z - 14), l = Math.hypot(gx, gz) || 1;
    make(x, z, -gx / l, -gz / l, 18, false);
  }
  for (const [u, v, a, b] of ISLANDS) {
    const r = Math.min(a, b);
    const [x, z] = toXZ(u, v), [u2, v2] = [-u, -v], l = Math.hypot(u2, v2), [dx, dz] = toXZ(u2 / l, v2 / l);
    make(x + dx * r * 0.4, z + dz * r * 0.4, dx, dz, 16, false);
  }
})();
const pierMap = new Map();
for (const p of piers) {
  p.cos = Math.cos(p.ry);
  p.sin = Math.sin(p.ry);
  for (let tx = Math.floor((p.x - p.hd - 6) / TILE); tx <= Math.floor((p.x + p.hd + 6) / TILE); tx++) for (let tz = Math.floor((p.z - p.hd - 6) / TILE); tz <= Math.floor((p.z + p.hd + 6) / TILE); tz++) {
    const k = tileKey(tx, tz);
    pierMap.has(k) ? pierMap.get(k).push(p) : pierMap.set(k, [p]);
  }
}
export const piersNear = (tx, tz) => pierMap.get(tileKey(tx, tz));
/** Steht man hier auf einem Steg? */
export function onPier(x, z) {
  const list = piersNear(Math.floor(x / TILE), Math.floor(z / TILE));
  if (list) for (const p of list) {
    const dx = x - p.x, dz = z - p.z;
    if (Math.abs(dx * p.cos - dz * p.sin) < p.hw && Math.abs(dx * p.sin + dz * p.cos) < p.hd) return true;
  }
  return false;
}

// ---------------------------------------------------------------- Häuserplätze und besondere Orte
export const lots = [];
const lotMap = new Map(), LOT = 32;
function lotsAround(x, z, r, fn) {
  for (let i = Math.floor((x - r) / LOT); i <= Math.floor((x + r) / LOT); i++) for (let j = Math.floor((z - r) / LOT); j <= Math.floor((z + r) / LOT); j++) {
    const l = lotMap.get(cellKey(i, j));
    if (l) for (const o of l) if (fn(o)) return true;
  }
  return false;
}
/** Überlappen sich zwei gedrehte Rechtecke, mit Abstand gap? */
function overlap(a, b, gap) {
  const dx = b.x - a.x, dz = b.z - a.z, reach = a.reach + b.reach + gap;
  if (dx * dx + dz * dz > reach * reach) return false;
  const test = (p, q) => {
    for (const [ax, az, h] of [[p.cos, -p.sin, p.hw], [p.sin, p.cos, p.hd]]) {
      const other = q.hw * Math.abs(q.cos * ax - q.sin * az) + q.hd * Math.abs(q.sin * ax + q.cos * az);
      if (Math.abs(dx * ax + dz * az) > h + other + gap) return false;
    }
    return true;
  };
  return test(a, b) && test(b, a);
}
function claim(o) {
  o.cos = Math.cos(o.ry);
  o.sin = Math.sin(o.ry);
  o.reach = Math.hypot(o.hw, o.hd);
  return o;
}
function put(o) {
  lots.push(o);
  const k = cellKey(Math.floor(o.x / LOT), Math.floor(o.z / LOT)), l = lotMap.get(k);
  l ? l.push(o) : lotMap.set(k, [o]);
}
/** Steht hier ein Haus oder ein besonderer Ort im Weg? r: Platzbedarf */
export function lotAt(x, z, r) {
  return lotsAround(x, z, r + 24, (o) => {
    const dx = x - o.x, dz = z - o.z, qx = Math.max(0, Math.abs(dx * o.cos - dz * o.sin) - o.hw), qz = Math.max(0, Math.abs(dx * o.sin + dz * o.cos) - o.hd);
    return qx * qx + qz * qz < r * r;
  });
}
const lotTiles = new Map();
export const lotsIn = (tx, tz) => lotTiles.get(tileKey(tx, tz)) || [];

/** Passt ein Haus hierher? road: Mindestabstand zum Straßenrand */
function fits(o, road, gap, wet = 3) {
  for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) {
    const x = o.x + o.hw * a * o.cos + o.hd * b * o.sin, z = o.z - o.hw * a * o.sin + o.hd * b * o.cos;
    if (lines.edge(x, z) < road || land(x, z) < wet) return false;
  }
  return !lotsAround(o.x, o.z, o.reach + 20, (q) => overlap(o, q, Math.max(gap, q.gap || 0)));
}
/** So hoch darf ein Haus sein, ohne die Straße dahinter zu verdecken (Kamera schaut schräg von oben) */
function sight(o) {
  const deep = Math.abs(o.sin + o.cos) * Q * o.hd + Math.abs(o.cos - o.sin) * Q * o.hw, side = o.hw * 0.6;
  for (let t = deep; t < deep + 52; t += 3) for (const q of [-side, 0, side]) if (lines.edge(o.x - (t - q) * Q, o.z - (t + q) * Q) < 1) return (t - deep) * 1.22 + 3.4;
  return 66;
}

(function settle() {
  for (const o of ORTE) {
    // Nächste freie Stelle ohne Straße und Wasser
    let [x, z] = toXZ(o.u, o.v);
    for (let i = 0; i < 240; i++) {
      const a = i * 2.4, r = Math.sqrt(i) * 5, qx = x + Math.sin(a) * r, qz = z + Math.cos(a) * r;
      if (Math.min(roadEdge(qx, qz) - 4, land(qx, qz) - (o.r > 9 ? 2 : 0)) > o.r && !lotAt(qx, qz, o.r + 4)) {
        x = qx;
        z = qz;
        break;
      }
    }
    Object.assign(o, { x, z });
    [o.u, o.v] = toUV(x, z);
    put(claim({ x, z, ry: 0, hw: o.r, hd: o.r, kind: 'ort', ort: o, gap: 3 }));
  }
  // Mitten in den Städten ein Platz, in den Dörfern eine Kirche
  for (const t of TOWNS) {
    const big = t.city, r = big ? 13 : 7;
    for (let i = 0; i < 160; i++) {
      const a = i * 2.4, d = Math.sqrt(i) * 4, o = claim({ x: t.x + Math.sin(a) * d, z: t.z + Math.cos(a) * d, ry: big ? 0 : a, hw: r, hd: big ? r : 9, kind: big ? 'platz' : 'kirche', town: t, gap: 3, seed: hash(SEED, t.i, 8, 8) });
      if (!fits(o, 3, 3)) continue;
      put(o);
      break;
    }
  }
  // Häuser entlang der Straßen, immer mit der Vorderseite zur Straße
  const reg = {};
  for (const e of edges) {
    const rand = randomFrom(hash(SEED, e.i, 5, 5));
    for (const side of [1, -1]) {
      let s = 7 + rand() * 6;
      while (s < e.len - 5) {
        const p = along(e, s), { k, town } = cityAt(p.x, p.z), inTown = k < 1.06, biome = region(p.x, p.z, reg).a;
        if (!inTown && e.kind !== 'land') {
          s += 40;
          continue;
        }
        let w, d, kind, set = 2.9, gap = 1.2, step, floors = 2;
        if (inTown && town.city && biome !== 'schnee') {
          const mid = k < 0.36 && town.r > 260 ? 1 : k < 0.8 ? 0.5 : 0;
          kind = mid === 1 && rand() < 0.62 ? 'turm' : mid ? 'block' : rand() < 0.5 ? 'block' : 'haus';
          w = kind === 'haus' ? 9 + rand() * 2 : 11 + rand() * 8;
          d = kind === 'haus' ? 7.4 : 10 + rand() * 5;
          floors = kind === 'turm' ? 7 + rand() * 13 : kind === 'block' ? 2 + rand() * (mid ? 4.5 : 2) : 2;
          if (rand() < 0.1) { // Lücke: Parkplatz, kleiner Park oder Baustelle
            kind = ['parkplatz', 'gruen', 'baustelle', 'gruen'][Math.floor(rand() * 4)];
            w = 24;
            d = 19;
          }
          if (town.id === 'moewenhafen' && coast(p.x, p.z) < 95 && rand() < 0.7) (kind = 'halle'), (w = 18 + rand() * 8), (d = 12);
          set = kind === 'haus' ? 6 : 3.1;
          gap = kind === 'haus' ? 3.4 : rand() < 0.3 ? 5.5 : 1.3;
        } else if (inTown) {
          kind = 'haus';
          w = 8.4 + rand() * 2.4;
          d = 7 + rand() * 1.2;
          set = 5 + rand() * 4;
          gap = 4.5 + rand() * 5;
          if (!town.city && rand() < 0.14) (kind = 'scheune'), (w = 9), (d = 11);
          if (town.city && k < 0.5 && rand() < 0.5) (kind = 'block'), (w = 11 + rand() * 4), (d = 10), (floors = 2 + rand() * 2), (set = 3.2);
        } else { // einsame Höfe, Hütten und Tankstellen an der Landstraße
          s += 60 + rand() * 150;
          if (s > e.len - 20) break;
          const r = rand();
          if (r < 0.13) (kind = 'tankstelle'), (w = 20), (d = 15), (set = 2.5);
          else if (biome === 'land') (kind = r < 0.55 ? 'scheune' : r < 0.7 ? 'windrad' : 'haus'), (w = 9), (d = kind === 'haus' ? 7.4 : 11), (set = 9);
          else if (biome === 'wueste') (kind = r < 0.4 ? 'huette' : r < 0.6 ? 'wasserturm' : r < 0.8 ? 'pumpe' : 'huette'), (w = 9), (d = kind === 'huette' ? 8.5 : 7), (set = 8);
          else (kind = 'haus'), (w = 9), (d = 7.6), (set = 8);
          gap = 5;
        }
        const q = along(e, s + w / 2), nx = -q.dz * side, nz = q.dx * side, off = e.half + set + d / 2;
        const o = claim({ x: q.x + nx * off, z: q.z + nz * off, ry: Math.atan2(-nx, -nz), hw: w / 2, hd: d / 2, kind, gap, biome: inTown && town.city && biome !== 'schnee' ? 'stadt' : biome, town, seed: hash(SEED, e.i, Math.round(s * 10), side) });
        const flat = ['parkplatz', 'gruen', 'baustelle', 'tankstelle'].includes(kind);
        if (fits(o, flat ? 2.2 : 2.6, gap)) {
          o.high = sight(o);
          o.floors = Math.max(1, Math.floor(Math.min(floors, (o.high - 0.8) / 2.9)));
          if (kind === 'turm' && o.floors < 5) o.kind = 'block';
          put(o);
          step = w + gap;
        } else step = 5;
        s += step;
      }
    }
  }
  // Zweite Reihe in den Blöcken der Städte: Hinterhäuser, Grün und Parkplätze füllen die Innenhöfe, erst große, dann kleine
  for (const t of CITIES) for (let i = 0, n = Math.round((t.r / 5) ** 2); i < n; i++) {
    const rand = randomFrom(hash(SEED, t.i, i, 6)), a = rand() * 6.283, d = Math.sqrt(rand()) * t.r * shape(t, a), x = t.x + Math.sin(a) * d, z = t.z + Math.cos(a) * d, edge = lines.edge(x, z);
    if (edge < 8) continue;
    const near = lines.near(x, z), r = rand(), small = i / n, snow = region(x, z, reg).a === 'schnee';
    const kind = r < 0.24 ? 'gruen' : r < 0.4 - small * 0.1 ? 'parkplatz' : snow ? 'haus' : 'block';
    const w = kind === 'parkplatz' ? 24 : kind === 'haus' ? 9 : (kind === 'block' ? 11 + rand() * 7 : 19 + rand() * 8) * (1 - small * 0.35), deep = kind === 'parkplatz' ? 19 : kind === 'haus' ? 7.4 : kind === 'block' ? 9 + rand() * 4 : 19 - small * 8;
    const o = claim({ x, z, ry: near ? Math.atan2(near.seg.bx - near.seg.ax, near.seg.bz - near.seg.az) : a, hw: w / 2, hd: deep / 2, kind, gap: kind === 'block' ? 2.2 : 3, biome: snow ? 'schnee' : 'stadt', town: t, seed: hash(SEED, i, t.i, 9) });
    if (!fits(o, 3, kind === 'block' ? 2.2 : 3)) continue;
    o.high = sight(o);
    o.floors = Math.max(1, Math.floor(Math.min(2 + rand() * (d < t.r * 0.4 && t.r > 260 ? 12 : 3.5), (o.high - 0.8) / 2.9)));
    if (o.floors > 7) o.kind = 'turm';
    put(o);
  }
  for (const o of lots) {
    const k = tileKey(Math.floor(o.x / TILE), Math.floor(o.z / TILE)), l = lotTiles.get(k);
    l ? l.push(o) : lotTiles.set(k, [o]);
  }
})();

// ---------------------------------------------------------------- Startplätze
const starts = edges.filter((e) => e.kind !== 'weg' && e.len > 60);
const total = starts.reduce((n, e) => n + e.len, 0);
/** Zufälliger Platz auf einer Straße. pick und turn: Zahlen von 0 bis 1. biome: nur in dieser Gegend */
export function startAt(rand, biome) {
  for (let tries = 0; tries < 400; tries++) {
    let n = rand() * total, e = starts[0];
    for (e of starts) if ((n -= e.len) < 0) break;
    const s = 26 + rand() * (e.len - 52), dir = rand() < 0.5 ? 1 : -1, p = along(e, s);
    if (biome && biomeAt(p.x, p.z) !== biome && tries < 390) continue;
    if (land(p.x, p.z) < 8) continue;
    // rechte Fahrspur
    const dx = p.dx * dir, dz = p.dz * dir;
    return { x: p.x - dz * 2, z: p.z + dx * 2, h: Math.atan2(dx, dz) };
  }
  return { x: TOWNS[0].x, z: TOWNS[0].z, h: 0 };
}
const tmp = {};
/** 'stadt', 'land', 'wueste', 'schnee' oder 'meer' */
export function biomeAt(x, z) {
  if (coast(x, z) < -6) return 'meer';
  const c = cityAt(x, z, CITIES), a = region(x, z, tmp).a;
  return c.k < 1 && a !== 'schnee' ? 'stadt' : a;
}
