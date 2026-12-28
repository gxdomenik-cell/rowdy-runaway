// Große Klötzchen-Modelle: Stadthäuser, Hochhäuser, Dorfhäuser, Höfe und die besonderen Orte der Karte.
// Die Kamera schaut immer aus derselben Richtung. Fenster gibt es deshalb nur auf den Seiten, die man sehen kann.
// Jede Funktion bekommt den Platz o aus karte.js und liefert die festen Körper dazu.
import { GLASS } from './models.js';

const pick = (rand, list) => list[Math.floor(rand() * list.length)];
const TRIM = '#fdf3df', GREY = '#8f8896', STEEL = '#5b5470', DARK = '#3a3145', LIT = '#ffd873', WOOD = '#8d5b37', CREAM = '#fff1cf';
const body = (o, hw, hd, top, kind = 'house') => ({ x: o.x, z: o.z, hw, hd, ry: o.ry, top, kind });

/** Die sichtbaren Seiten eines gedrehten Hauses. put(u, y, w, h, Farbe, vor): Fläche an der Wand, vor: Abstand */
function sides(b, o, w, d) {
  const list = [];
  for (const [turn, len, out] of [[0, w, d / 2], [Math.PI / 2, d, w / 2], [Math.PI, w, d / 2], [-Math.PI / 2, d, w / 2]]) {
    const a = o.ry + turn;
    if (Math.sin(a) + Math.cos(a) < 0.02) continue;
    const s = Math.sin(turn), c = Math.cos(turn);
    const at = (u, e) => [u * c + (out + e) * s, -u * s + (out + e) * c];
    list.push({
      len, front: turn === 0,
      put: (u, y, pw, h, color, e = 0.05) => b.panel(at(u, e)[0], y, at(u, e)[1], pw, h, turn, color),
      bar: (u, y, pw, h, deep, color, e = 0, more) => b.box(at(u, e + deep / 2)[0], y, at(u, e + deep / 2)[1], pw, h, deep, color, { ry: turn, bottom: true, ...more }),
    });
  }
  return list;
}

// ---------------------------------------------------------------- Stadt
const WALLS = ['#e8785a', '#f0b557', '#5fa8b8', '#e2d6c3', '#8a78c2', '#e39aa9', '#6fae8f', '#c9574e', '#d9a679', '#7f94c8'];
const SHOPS = ['#f0394d', '#12a5b5', '#ffb02e', '#4fae4a', '#7a4fe0', '#ff86ae'];
function roofStuff(b, w, d, h, rand) {
  if (rand() < 0.7) b.box(-w * 0.2, h, -d * 0.18, 1.8, 1, 1.5, '#b9b3bd').box(-w * 0.2, h + 1, -d * 0.18, 1.2, 0.16, 1, STEEL);
  const r = rand();
  if (r < 0.25) b.box(w * 0.2, h, d * 0.12, 2.6, 0.3, 3, WOOD).box(w * 0.2, h + 0.3, d * 0.12, 2.3, 0.4, 2.7, '#5aa845');
  else if (r < 0.4) { // Wassertank
    for (const x of [-0.7, 0.7]) for (const z of [-0.7, 0.7]) b.box(w * 0.2 + x, h, d * 0.1 + z, 0.2, 1, 0.2, DARK);
    b.box(w * 0.2, h + 1, d * 0.1, 2, 1.9, 2, '#a8703f').box(w * 0.2, h + 2.9, d * 0.1, 2.2, 0.3, 2.2, '#6f4528');
  } else if (r < 0.55) b.box(w * 0.18, h, 0, 0.14, 2.6, 0.14, DARK).box(w * 0.18, h + 2, 0, 1.4, 0.1, 0.1, DARK).box(w * 0.18, h + 1.5, 0, 1, 0.1, 0.1, DARK);
}
/** Wohn- und Geschäftshaus */
export function block(b, o, rand) {
  const w = o.hw * 2, d = o.hd * 2, fh = 2.9, n = o.floors, h = n * fh + 0.4, style = Math.floor(rand() * 4), wall = pick(rand, WALLS), shop = n > 1 && rand() < 0.75, awning = pick(rand, SHOPS);
  b.place(o.x, o.z, o.ry);
  b.box(0, 0, 0, w + 0.24, 0.35, d + 0.24, GREY).box(0, 0, 0, w, h, d, wall);
  for (const s of sides(b, o, w, d)) {
    const m = Math.max(2, Math.floor(s.len / 2.5)), gap = s.len / m;
    for (let f = 0; f < n; f++) {
      const y = f * fh, ground = f === 0 && shop;
      if (style === 1 && !ground) { // durchgehende Fensterbänder
        s.put(0, y + 0.95, s.len - 1, 1.5, TRIM);
        s.put(0, y + 1.05, s.len - 1.2, 1.3, '#2f3d63', 0.08);
        for (let i = 1; i < m; i++) s.put(-s.len / 2 + i * gap, y + 1.05, 0.16, 1.3, TRIM, 0.1);
        if (rand() < 0.5) s.put(-s.len / 2 + (Math.floor(rand() * m) + 0.5) * gap, y + 1.05, gap - 0.3, 1.3, LIT, 0.11);
      } else for (let i = 0; i < m; i++) {
        const u = -s.len / 2 + (i + 0.5) * gap, ww = ground ? gap * 0.8 : gap * 0.54, hh = ground ? 1.9 : style === 2 ? 1.75 : 1.4, yy = y + (ground ? 0.45 : 0.95);
        s.put(u, yy - 0.12, ww + 0.28, hh + 0.24, TRIM);
        s.put(u, yy, ww, hh, rand() < 0.16 ? LIT : '#2f3d63', 0.08);
        if (style === 2 && f && s.front && i % 2 === 0) s.bar(u, y + 0.55, gap * 0.86, 0.5, 0.8, TRIM, 0);
        if (style === 0 && f) s.bar(u, yy - 0.22, ww + 0.4, 0.12, 0.2, TRIM, 0);
      }
    }
    if (shop) s.bar(0, 2.55, s.len - 0.8, 0.22, 1.2, awning, 0);
    if (shop && s.front) s.bar(0, 2.85, Math.min(6, s.len * 0.5), 0.7, 0.2, tintOf(awning), 0.1, { shade: 1 });
  }
  for (let f = 1; f < n; f++) if (style !== 1) b.box(0, f * fh - 0.05, 0, w + 0.14, 0.14, d + 0.14, TRIM, { bottom: true, shade: 1 });
  if (style === 3 && n < 4) { // Satteldach
    for (let i = 0; i < 4; i++) b.box(0, h + i * 0.6, 0, w + 0.7 - i * 0.1, 0.62, (d + 0.8) * (1 - i / 4.4), i % 2 ? '#a93426' : '#c8412f', { bottom: i === 0 });
  } else {
    b.box(0, h, 0, w + 0.4, 0.4, d + 0.4, TRIM, { bottom: true }).box(0, h + 0.4, 0, w - 0.3, 0.02, d - 0.3, '#a29caa');
    roofStuff(b, w, d, h + 0.42, rand);
  }
  return [body(o, w / 2 + 0.1, d / 2 + 0.1, h + 0.8)];
}
const LIGHT = { '#f0394d': '#ffd34d', '#12a5b5': '#fff1cf', '#ffb02e': '#f0394d', '#4fae4a': '#fff1cf', '#7a4fe0': '#7dffda', '#ff86ae': '#ffffff' };
const tintOf = (c) => LIGHT[c] || TRIM;

/** Hochhaus. Steht nur dort, wo es keine Straße verdeckt. */
export function turm(b, o, rand) {
  const w = o.hw * 2, d = o.hd * 2, fh = 2.9, n = o.floors, style = Math.floor(rand() * 3);
  const [wall, glass, rib] = pick(rand, [['#4f86b8', '#2b4f7d', '#a9d3ea'], ['#e2d6c3', '#3b4668', '#fdf6e6'], ['#5f5a8f', '#2f2d56', '#b9b0e0'], ['#4f9d95', '#235752', '#bdeee2'], ['#c9684f', '#4a2c3d', '#ffd9b0'], ['#3f4660', '#1f2740', '#ffc933']]);
  b.place(o.x, o.z, o.ry);
  b.box(0, 0, 0, w + 0.6, 0.4, d + 0.6, GREY);
  let y = 0;
  const parts = style === 1 ? [[1, 0.5], [0.8, 0.3], [0.58, 0.2]] : style === 2 ? [[1, 0.24], [0.84, 0.76]] : [[1, 1]];
  for (const [k, share] of parts) {
    const pw = w * k, pd = d * k, floors = Math.max(1, Math.round(n * share)), h = floors * fh;
    b.box(0, y, 0, pw, h, pd, wall, { shade: y ? 0.96 : 0.84 });
    for (const s of sides(b, o, pw, pd)) {
      const m = Math.max(3, Math.round(s.len / 2.2)), gap = s.len / m;
      for (let f = 0; f < floors; f++) {
        s.put(0, y + f * fh + 0.75, s.len - 0.5, 1.75, glass);
        for (let q = 0; q < 2; q++) if (rand() < 0.42) s.put(-s.len / 2 + (Math.floor(rand() * m) + 0.5) * gap, y + f * fh + 0.75, gap - 0.2, 1.75, rand() < 0.7 ? LIT : rib, 0.07);
      }
      if (style !== 1) for (let i = 0; i <= m; i++) s.put(-s.len / 2 + i * gap, y + 0.4, 0.22, h - 0.4, rib, 0.1);
      else s.put(0, y + 0.4, 1.6, h - 0.4, rib, 0.1);
      if (!y && s.front) s.bar(0, 2.7, 6, 0.3, 2, rib, 0), s.put(0, 0.3, 4, 2.3, '#8fd0ff', 0.12);
    }
    y += h;
    b.box(0, y, 0, pw + 0.4, 0.5, pd + 0.4, rib, { bottom: true });
    y += 0.5;
  }
  const top = style === 1 ? 0.58 : style === 2 ? 0.84 : 1;
  if (style === 0 && rand() < 0.5) { // Hubschrauberplatz
    b.box(0, y, 0, 7, 0.4, 7, STEEL).box(0, y + 0.4, 0, 5.6, 0.04, 5.6, '#ffc933', { shade: 1 }).box(0, y + 0.44, 0, 4.8, 0.04, 4.8, STEEL, { shade: 1 });
    for (const x of [-1, 1]) b.box(x, y + 0.48, 0, 0.5, 0.04, 3, '#ffffff', { shade: 1 });
    b.box(0, y + 0.48, 0, 1.6, 0.04, 0.5, '#ffffff', { shade: 1 });
  } else {
    b.box(0, y, 0, w * top * 0.4, 1.6, d * top * 0.4, '#b9b3bd').box(0, y + 1.6, 0, 0.3, 5, 0.3, DARK).box(0, y + 6.6, 0, 0.5, 0.5, 0.5, '#ff4f3a', { shade: 1 });
    roofStuff(b, w * top, d * top, y, rand);
  }
  return [body(o, w / 2 + 0.1, d / 2 + 0.1, y)];
}
/** Lagerhalle am Hafen */
export function halle(b, o, rand) {
  const w = o.hw * 2, d = o.hd * 2, c = pick(rand, ['#3f7fae', '#c65f43', '#4f9a6a', '#d9a03a']);
  b.place(o.x, o.z, o.ry).box(0, 0, 0, w, 5, d, c);
  for (const s of sides(b, o, w, d)) {
    for (let u = -s.len / 2 + 1; u < s.len / 2; u += 1.6) s.put(u, 0.2, 0.3, 4.6, tintDark(c), 0.04);
    if (s.front) for (const u of [-s.len / 4, s.len / 4]) s.put(u, 0, 4.4, 3.6, TRIM, 0.06), s.put(u, 0, 3.8, 3.3, '#6a6478', 0.09), s.put(u, 1.6, 3.8, 0.14, TRIM, 0.11);
  }
  for (let i = 0; i < 3; i++) b.box(0, 5 + i * 0.5, 0, w + 0.6, 0.52, (d + 0.6) * (1 - i * 0.26), i % 2 ? '#7d7788' : '#8f8896', { bottom: i === 0 });
  return [body(o, w / 2, d / 2, 6.4)];
}
const tintDark = (c) => ({ '#3f7fae': '#366f99', '#c65f43': '#ad523a', '#4f9a6a': '#44875c', '#d9a03a': '#bf8c31' })[c] || '#7d7788';

// ---------------------------------------------------------------- Dorf und Land
const HOME = {
  stadt: { walls: ['#fdf3df', '#f2c9a0', '#b9d0c4', '#e8b4a0', '#c8cfe6'], roofs: [['#c8412f', '#a93426'], ['#5b6f96', '#4a5c80'], ['#7a5a48', '#65483a']] },
  land: { walls: ['#fdf3df', '#f6e2b8', '#d9e4d0', '#e9c4a4'], roofs: [['#c8412f', '#a93426'], ['#b5563a', '#97452e'], ['#6f5a80', '#5b4a6b']] },
  wueste: { walls: ['#f3dcae', '#e8c08a', '#f7ead0', '#dfa877'], roofs: null },
  schnee: { walls: ['#8a5530', '#9a6231', '#b0713c', '#7a4e5a'], roofs: [['#f4f9fd', '#dce8f2']] },
};
export function haus(b, o, rand) {
  const style = HOME[o.biome] || HOME.land, w = Math.min(o.hw * 2, 10.6), d = Math.min(o.hd * 2, 8), wall = pick(rand, style.walls), two = o.high > 8 && rand() < 0.45, h = two ? 5.4 : 3, glass = GLASS;
  b.place(o.x, o.z, o.ry).box(0, 0, 0, w + 0.3, 0.3, d + 0.3, GREY).box(0, 0, 0, w, h, d, wall);
  const list = sides(b, o, w, d);
  for (const s of list) {
    const m = s.front ? 3 : 2, gap = s.len / m;
    for (let f = 0; f < (two ? 2 : 1); f++) for (let i = 0; i < m; i++) {
      const u = -s.len / 2 + (i + 0.5) * gap;
      if (s.front && f === 0 && i === 1) {
        s.put(u, 0.2, 1.6, 2.4, TRIM);
        s.put(u, 0.2, 1.25, 2.15, pick(rand, ['#a8443f', '#3f7fae', '#5a3550', '#4f8a4a']), 0.08);
        s.bar(u, 2.6, 2.3, 0.18, 1.2, '#7a5a48');
        continue;
      }
      s.put(u, f * 2.6 + 0.85, 1.66, 1.46, TRIM);
      s.put(u, f * 2.6 + 0.97, 1.36, 1.22, rand() < 0.2 ? LIT : glass, 0.08);
      s.put(u, f * 2.6 + 0.97, 0.12, 1.22, TRIM, 0.1);
      if (rand() < 0.5) s.bar(u, f * 2.6 + 0.55, 1.6, 0.3, 0.4, pick(rand, ['#f0394d', '#ff86ae', '#5aa845', '#ffc933']), 0.02, { shade: 1 });
    }
    if (o.biome === 'schnee') for (let q = 1; q < 4; q++) s.put(0, q * 0.75, s.len, 0.08, '#6a4028', 0.03);
  }
  let top = h;
  if (style.roofs) {
    const [r1, r2] = pick(rand, style.roofs), n = 5;
    for (let i = 0; i < n; i++) b.box(0, h + i * 0.5, 0, w + 0.9 - i * 0.08, 0.52, (d + 1.1) * (1 - i / (n + 0.35)), i % 2 ? r1 : r2, { bottom: i === 0 });
    top = h + n * 0.5;
    b.box(w * 0.28, h + 0.8, -d * 0.22, 0.9, 2.1, 0.9, '#8a4a3a').box(w * 0.28, h + 2.9, -d * 0.22, 1.1, 0.2, 1.1, o.biome === 'schnee' ? '#ffffff' : '#6f3a2e');
    if (rand() < 0.4) b.box(-w * 0.22, h + 0.5, d * 0.24, 1.8, 1.4, 1.6, wall).box(-w * 0.22, h + 1.9, d * 0.24, 2.1, 0.24, 1.9, r2, { bottom: true });
  } else { // Lehmhaus mit Flachdach und Balken
    b.box(0, h, 0, w + 0.2, 0.7, d + 0.2, wall).box(0, h + 0.5, 0, w - 0.7, 0.22, d - 0.7, '#c98a4b');
    for (const s of list) for (let u = -s.len / 2 + 0.8; u < s.len / 2; u += 1.5) s.bar(u, h - 0.15, 0.26, 0.26, 0.5, WOOD, 0);
    if (rand() < 0.5) b.box(w * 0.2, h + 0.7, -d * 0.1, w * 0.4, 1.9, d * 0.5, wall).box(w * 0.2, h + 2.6, -d * 0.1, w * 0.43, 0.3, d * 0.55, '#c98a4b');
    top = h + 0.7;
  }
  return [body(o, w / 2 + 0.15, d / 2 + 0.15, top)];
}
export function kirche(b, o, rand) {
  const snow = o.town && ['Eiszapfing', 'Bibberdorf'].includes(o.town.name), roof = snow ? ['#f4f9fd', '#dce8f2'] : ['#6f5a80', '#5b4a6b'], wall = '#fdf6e6';
  b.place(o.x, o.z, o.ry).box(0, 0, -1.5, 7, 4.6, 12, wall).box(0, 0, 5.8, 4.4, 9.5, 4.4, wall);
  for (let i = 0; i < 5; i++) b.box(0, 4.6 + i * 0.6, -1.5, 8 * (1 - i / 5.3), 0.62, 12.6, roof[i % 2], { bottom: i === 0 });
  for (let i = 0; i < 6; i++) b.box(0, 9.5 + i * 0.8, 5.8, 5 * (1 - i / 6.4), 0.82, 5 * (1 - i / 6.4), roof[i % 2], { bottom: i === 0 });
  b.box(0, 14.3, 5.8, 0.24, 1.6, 0.24, '#ffc933').box(0, 15, 5.8, 1, 0.24, 0.24, '#ffc933');
  for (const [turn, x, z] of [[0, 0, 8.05], [Math.PI / 2, 2.25, 5.8], [-Math.PI / 2, -2.25, 5.8], [Math.PI, 0, 3.55]]) if (Math.sin(o.ry + turn) + Math.cos(o.ry + turn) > 0) b.panel(x, 6.4, z, 2, 2, turn, '#3a3145').panel(x + Math.sin(turn) * 0.03, 6.6, z + Math.cos(turn) * 0.03, 1.6, 1.6, turn, '#fff6dc').panel(x + Math.sin(turn) * 0.06, 7.3, z + Math.cos(turn) * 0.06, 0.16, 0.8, turn, '#3a3145').panel(x + Math.sin(turn) * 0.06, 7.3, z + Math.cos(turn) * 0.06, 0.7, 0.16, turn, '#3a3145');
  b.panel(0, 0, 8.06, 2.2, 3.2, 0, WOOD);
  for (const s of [-1, 1]) for (const z of [-5.5, -2.5, 0.5]) if (Math.cos(o.ry) * s - Math.sin(o.ry) * s > 0) b.panel(s * 3.55, 1.3, z, 1.1, 2.4, (s * Math.PI) / 2, pick(rand, ['#7a9fe0', '#e07a9f', '#ffc933']));
  return [body(o, 3.7, 8, 13)];
}
export function windrad(b, o) {
  b.place(o.x, o.z, o.ry);
  for (let i = 0; i < 5; i++) b.box(0, i * 1.7, 0, 5 - i * 0.55, 1.75, 5 - i * 0.55, i % 2 ? '#fdf3df' : '#f1e2c4');
  b.box(0, 8.5, 0, 3.2, 1.2, 3.2, '#c8412f', { bottom: true }).box(0, 9.7, 0, 2, 0.7, 2, '#a93426').panel(0, 0, 2.52, 1.4, 2.4, 0, WOOD).box(0, 8, 2.1, 0.5, 0.5, 1.4, DARK);
  for (let i = 0; i < 4; i++) { // Flügel
    const a = 0.5 + (i * Math.PI) / 2, s = Math.sin(a), c = Math.cos(a);
    for (let q = 1; q < 6; q++) b.box(s * q * 1.05, 8.1 + c * q * 1.05, 2.9, 0.3 + Math.abs(c) * 0.7 + Math.abs(s) * 0.6, 0.3 + Math.abs(s) * 0.7 + Math.abs(c) * 0.6, 0.14, q % 2 ? '#fdf3df' : '#e3cfa6', { bottom: true });
  }
  return [body(o, 2.5, 2.5, 9)];
}
export function pumpe(b, o) {
  b.place(o.x, o.z, o.ry).box(0, 0, 0, 3, 0.4, 7, GREY).box(0, 0.4, -0.4, 0.7, 4, 0.7, '#c65f43').box(-0.8, 0.4, -0.4, 0.4, 3, 0.4, '#c65f43').box(0.8, 0.4, -0.4, 0.4, 3, 0.4, '#c65f43');
  b.box(0, 4.2, 0, 0.7, 0.7, 6.4, '#ffc933', { rx: 0.2, bottom: true }).box(0, 3.4, 3.2, 0.9, 1.8, 1, '#3a3145', { bottom: true }).box(0, 0.4, 3.2, 0.24, 3, 0.24, DARK).box(0, 0.4, -2.8, 1.6, 1.6, 1.5, '#4a6f8f').box(0, 2, -2.9, 1.8, 1.8, 0.5, '#3a3145', { bottom: true });
  return [body(o, 1.4, 3.4, 4)];
}
export function tankstelle(b, o, rand) {
  const c = pick(rand, ['#f0394d', '#12a5b5', '#ff8a2a']), solids = [], at = (lx, lz, hw, hd, top) => solids.push({ x: o.x + lx * o.cos + lz * o.sin, z: o.z - lx * o.sin + lz * o.cos, hw, hd, ry: o.ry, top, kind: 'house' });
  b.place(o.x, o.z, o.ry).box(0, 0, 0, 20, 0.05, 15, '#8a8496', { shade: 1 });
  b.box(-5, 0, -5, 9, 3.4, 4.6, '#fdf6e6').box(-5, 3.4, -5, 9.6, 0.6, 5.2, c, { bottom: true });
  for (const s of sides(b, { ry: o.ry }, 9, 4.6)) if (s.front) b.panel(-5, 0.5, -2.66, 6.6, 2.2, 0, '#2f3d63').panel(-5, 0.5, -2.62, 1.6, 2.4, 0, '#8fd0ff');
  at(-5, -5, 4.6, 2.4, 4);
  for (const x of [-1, 6]) b.box(x, 0, 2.5, 0.5, 4.2, 0.5, '#fdf6e6'), at(x, 2.5, 0.35, 0.35, 5);
  b.box(2.5, 4.2, 2.5, 11, 0.7, 6.4, c, { bottom: true }).box(2.5, 4.9, 2.5, 10.4, 0.1, 5.8, '#fdf6e6');
  for (const x of [1.4, 3.8]) b.box(x, 0, 2.5, 1, 1.7, 0.7, '#fdf6e6').box(x, 1, 2.5, 1.04, 0.5, 0.74, DARK).box(x, 1.7, 2.5, 1.1, 0.2, 0.8, c), at(x, 2.5, 0.5, 0.35, 1.9);
  b.box(8.8, 0, 6, 0.4, 5.6, 0.4, STEEL).box(8.8, 5.2, 6, 2.6, 2.2, 0.5, c, { bottom: true }).box(8.8, 5.7, 6, 1.3, 1.2, 0.6, '#fdf6e6', { bottom: true });
  at(8.8, 6, 0.3, 0.3, 7);
  return solids;
}
/** Marktplatz mit Brunnen mitten in der Stadt */
export function platz(b, o) {
  b.place(o.x, o.z, o.ry).box(0, 0, 0, o.hw * 2, 0.06, o.hd * 2, '#d8cfc0', { shade: 1 });
  for (let i = -3; i <= 3; i++) for (let k = -3; k <= 3; k++) if ((i + k) % 2) b.box(i * 3.4, 0.06, k * 3.4, 3.4, 0.02, 3.4, '#c7b9a4', { shade: 1 });
  const disc = (y, r, h, c) => { for (let i = 0; i < 4; i++) b.box(0, y, 0, r * 2, h, r * 0.828, c, { ry: (i * Math.PI) / 4 }); };
  disc(0.06, 4.6, 0.8, '#a29caa');
  disc(0.86, 4.1, 0.06, '#5cc4ea');
  disc(0.86, 1.4, 1.2, '#b9b3bd');
  disc(2.06, 2.1, 0.3, '#a29caa');
  disc(2.36, 1.8, 0.05, '#8fdcf5');
  // Ein fliehender Klötzchenmann aus Gold
  b.box(0, 2.3, 0, 0.9, 1.2, 0.9, '#a29caa').box(-0.25, 3.5, 0.3, 0.34, 0.9, 0.34, '#ffc933').box(0.25, 3.7, -0.3, 0.34, 0.8, 0.34, '#ffc933').box(0, 4.3, 0, 0.9, 1, 0.6, '#ffd95c').box(0, 5.35, 0.05, 0.8, 0.8, 0.75, '#ffc933').box(-0.6, 4.6, 0.5, 0.3, 0.3, 0.9, '#ffc933').box(0.6, 4.7, -0.4, 0.3, 0.3, 0.9, '#ffc933');
  return [{ x: o.x, z: o.z, hw: 4, hd: 4, ry: o.ry + 0.39, top: 5, kind: 'house' }];
}

// ---------------------------------------------------------------- Besondere Orte
const disc = (b, x, y, z, r, h, c) => { for (let i = 0; i < 4; i++) b.box(x, y, z, r * 2, h, r * 0.828, c, { ry: (i * Math.PI) / 4, bottom: y > 0.1 }); };
const PLACES = {
  tempel(b, post) {
    b.box(0, 0, 0, 16, 0.06, 16, '#ffe0a0', { shade: 1 }).box(0, 0.06, 0, 10, 0.05, 10, '#ffc933', { shade: 1 });
    for (const [x, z] of [[-6.4, -6.4], [6.4, -6.4], [-6.4, 6.4], [6.4, 6.4], [-6.4, 0], [0, -6.4]]) {
      post(x, z, 1.4, 5.4, 1.4, '#e8c07a');
      b.box(x, 0, z, 2, 0.6, 2, '#c98a4b').box(x, 5.4, z, 2.1, 0.6, 2.1, '#c98a4b', { bottom: true }).box(x, 6, z, 1, 1, 1, '#ffc933');
    }
    b.box(0, 5.6, -6.4, 13, 0.8, 1.4, '#c98a4b', { bottom: true }).box(-6.4, 5.6, 0, 1.4, 0.8, 13, '#c98a4b', { bottom: true }).box(0, 6.4, -6.4, 3, 1.5, 1.5, '#ffc933');
  },
  wohnzimmer(b, post) {
    b.box(0, 0, 0, 17, 0.06, 14, '#c94f7c', { shade: 1 }).box(0, 0.06, 0, 15.4, 0.04, 12.4, '#e39aa9', { shade: 1 }).box(0, 0.1, 0, 10, 0.03, 8, '#c94f7c', { shade: 1 });
    post(-6.4, -5, 1.8, 4, 1, '#8d5b37');
    for (const y of [0.5, 1.5, 2.5]) b.box(-6.4, y, -4.6, 1.5, 0.7, 0.5, ['#f0394d', '#12a5b5', '#ffb02e'][Math.floor(y)], { bottom: true });
    post(6.4, -5, 1.1, 1.1, 1.1, '#8d5b37');
    b.box(6.4, 1.1, -5, 0.2, 2, 0.2, '#4a4158').box(6.4, 2.8, -5, 1.6, 1.2, 1.6, '#ffe9a0', { bottom: true, shade: 1 });
    post(0, -6, 6, 0.6, 1, '#6f4528');
    b.box(0, 0.6, -6, 5, 3, 0.5, '#2a2433').box(0, 0.9, -5.72, 4.5, 2.4, 0.04, '#7fd8f0', { shade: 1 });
    post(4.6, 4, 2.6, 0.7, 1.6, '#8d5b37');
    b.box(4.6, 0.7, 4, 0.5, 0.6, 0.5, '#f0394d');
  },
  grillplatz(b, post) {
    b.box(0, 0, 0, 13, 0.05, 13, '#d9b27a', { shade: 1 });
    post(-6.4, -6.2, 3.4, 1.3, 1.6, '#4a4158');
    b.box(-6.4, 1.3, -6.2, 3.2, 0.1, 1.4, '#ff7a2f', { shade: 1 }).box(-7, 1.4, -6.2, 0.4, 0.3, 1.2, '#b5482f').box(-6.2, 1.4, -6.2, 0.4, 0.3, 1.2, '#b5482f').box(-5.4, 1.4, -6.2, 0.4, 0.3, 1.2, '#b5482f');
    for (const [x, z] of [[6.5, -5], [6.5, 4], [-6, 6]]) {
      post(x, z, 3, 1, 1.6, '#b57a48');
      b.box(x, 0.5, z - 1.5, 3, 0.2, 0.7, '#8d5b37', { bottom: true }).box(x, 0.5, z + 1.5, 3, 0.2, 0.7, '#8d5b37', { bottom: true });
    }
    for (const s of [-1, 1]) b.box(s * 8, 0, 8, 0.24, 5, 0.24, '#8d5b37');
    for (let i = -7; i < 8; i++) b.box(i, 4.6 - Math.cos(i / 5) * 0.9, 8, 0.5, 0.7, 0.1, ['#f0394d', '#ffc933', '#12a5b5'][(i + 21) % 3], { bottom: true });
  },
  eispalast(b, post) {
    b.box(0, 0, 0, 16, 0.06, 16, '#cdeefa', { shade: 1 }).box(0, 0.06, 0, 9, 0.04, 9, '#e9fbff', { shade: 1 });
    for (const [x, z, h] of [[-7, -7, 7], [7, -7, 5.6], [-7, 7, 5.6]]) {
      post(x, z, 3, h, 3, '#a9def2');
      for (let i = 0; i < 3; i++) b.box(x, h + i * 0.8, z, 3.4 - i * 1.1, 0.85, 3.4 - i * 1.1, i % 2 ? '#8fd0ec' : '#e6f8ff', { bottom: i === 0 });
    }
    post(0, -7, 11, 3, 1.4, '#c6ebf8');
    post(-7, 0, 1.4, 3, 11, '#c6ebf8');
    for (let i = -2; i <= 2; i++) b.box(i * 2.2, 3, -7, 1.1, 0.8, 1.5, '#e6f8ff').box(-7, 3, i * 2.2, 1.5, 0.8, 1.1, '#e6f8ff');
  },
  schatzinsel(b, post) {
    b.box(1, 0.02, 1, 2.8, 0.05, 0.7, '#c22b3d', { ry: 0.78, shade: 1 }).box(1, 0.03, 1, 2.8, 0.05, 0.7, '#c22b3d', { ry: -0.78, shade: 1 });
    post(-3, -3, 2.8, 1.2, 1.8, '#8d5b37');
    b.box(-3, 1.2, -3.8, 2.8, 1.4, 0.4, '#a8703f').box(-3, 1.1, -3, 2.4, 0.5, 1.4, '#ffc933', { shade: 1 }).box(-3.4, 1.5, -3.1, 0.5, 0.4, 0.5, '#ffe27a').box(-2.5, 1.5, -2.8, 0.4, 0.4, 0.4, '#f0394d').box(-3, 0.5, -2.05, 0.6, 0.6, 0.1, '#ffc933');
    b.box(5, 0, -4, 0.3, 5, 0.3, '#6f4528').box(5, 3.4, -2.9, 0.12, 1.6, 2.2, '#2a2433', { bottom: true }).box(5.08, 4, -2.9, 0.06, 0.6, 0.6, '#ffffff', { bottom: true });
    post(4, 5, 5.4, 1, 2, '#7a4e30');
    b.box(4, 1, 5, 4.6, 0.4, 1.4, '#5a3a24').box(6, 1, 5, 0.3, 3.4, 0.3, '#8d5b37', { rx: 0.3 });
  },
  bruchlandung(b, post) {
    b.box(0, 0, 0, 20, 0.04, 7, '#a8703f', { ry: 0.6, shade: 1 });
    disc(b, 0, 0.3, 0, 5, 0.8, '#b9b0cf');
    disc(b, 0, 1.1, 0, 3.6, 0.6, '#d9d2ea');
    disc(b, 0, 1.7, 0, 2, 1.2, '#7ff0c4');
    for (let i = 0; i < 8; i++) b.box(Math.sin(i * 0.785) * 4.4, 1.1, Math.cos(i * 0.785) * 4.4, 0.6, 0.35, 0.6, i % 2 ? '#7dff6b' : '#ff6bd0', { shade: 1 });
    post(0, 0, 7.6, 2.6, 7.6);
    for (const [x, z] of [[7, 3], [8, 5]]) b.box(x, 0, z, 0.5, 1, 0.4, '#6fd66a').box(x, 1, z, 0.8, 0.8, 0.7, '#8bee82').box(x - 0.2, 1.4, z + 0.36, 0.2, 0.26, 0.04, '#1b0f2e').box(x + 0.2, 1.4, z + 0.36, 0.2, 0.26, 0.04, '#1b0f2e');
    b.box(-8, 0, -5, 1.4, 0.4, 2, '#8f8896', { ry: 0.4 }).box(-6, 0, 7, 1.2, 0.3, 1, '#b9b0cf', { ry: 1 });
  },
  steinkreis(b, post) {
    disc(b, 0, 0, 0, 5, 0.05, '#9fc95f');
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * 6.283, x = Math.sin(a) * 9, z = Math.cos(a) * 9, h = 3.4 + ((i * 7) % 3) * 0.6;
      post(x, z, 1.5, h, 1.5, i % 2 ? '#8f8896' : '#a29caa');
      if (i % 3 === 0) b.box(Math.sin(a + 0.35) * 9, 4, Math.cos(a + 0.35) * 9, 7.4, 0.9, 1.4, '#7d7788', { ry: a + 0.35, bottom: true });
    }
    post(0, 0, 2.2, 1, 1.4, '#7d7788');
    b.box(0, 1, 0, 0.5, 0.5, 0.5, '#7dffda', { shade: 1 });
  },
  schachbrett(b, post) {
    b.box(0, 0, 0, 21, 0.08, 21, '#6f4528', { shade: 1 });
    for (let i = 0; i < 8; i++) for (let k = 0; k < 8; k++) b.box(-8.75 + i * 2.5, 0.08, -8.75 + k * 2.5, 2.5, 0.03, 2.5, (i + k) % 2 ? '#3a3145' : '#fdf3df', { shade: 1 });
    const cell = (i) => -8.75 + i * 2.5, dark = '#4a4158', white = '#ffffff';
    for (const [i, k, c, h] of [[0, 0, dark, 3], [4, 0, dark, 4.4], [7, 0, dark, 3], [2, 2, dark, 1.8], [5, 1, dark, 1.8], [6, 3, white, 1.8], [3, 5, white, 1.8], [4, 7, white, 4.4], [0, 7, white, 3], [7, 6, white, 1.8]]) {
      post(cell(i), cell(k), 1.5, h * 0.7, 1.5, c);
      b.box(cell(i), 0.08, cell(k), 1.9, 0.4, 1.9, c).box(cell(i), h * 0.7, cell(k), 1.1, h * 0.3, 1.1, c);
      if (h > 4) b.box(cell(i), h, cell(k), 0.3, 1, 0.3, '#ffc933').box(cell(i), h + 0.4, cell(k), 0.9, 0.3, 0.3, '#ffc933');
    }
  },
  knochen(b, post) { // Riesiges Skelett im Sand
    const c = '#fbf3e0', d = '#e8dcc0';
    for (let i = 0; i < 6; i++) {
      const z = -7 + i * 2.4, r = 2.6 - Math.abs(i - 2.5) * 0.35;
      b.box(0, r + 1.4, z, 0.9, 0.8, 1.5, c, { bottom: true });
      for (const s of [-1, 1]) b.box(s * r, r * 0.6, z, 0.45, r * 0.95, 0.5, i % 2 ? c : d, { bottom: true }).box(s * r * 0.65, r * 1.4, z, r * 0.75, 0.45, 0.5, c, { bottom: true }).box(s * r * 0.85, 0, z, 0.45, r * 0.7, 0.5, c);
      for (const s of [-1, 1]) post(s * r * 0.95, z, 0.6, r, 0.6);
    }
    post(0, 9.4, 3.2, 2.6, 3.8, c);
    b.box(0, 0, 11.6, 2.4, 1, 1.6, d).box(-0.8, 1.5, 11.33, 0.8, 0.8, 0.06, '#3a3145').box(0.8, 1.5, 11.33, 0.8, 0.8, 0.06, '#3a3145');
    for (let i = 0; i < 4; i++) b.box(-0.9 + i * 0.6, 1, 12.2, 0.3, 0.4, 0.3, '#ffffff', { bottom: true });
    for (let i = 0; i < 4; i++) b.box(0, 1.6 - i * 0.4, -9 - i * 1.2, 0.7 - i * 0.12, 0.6, 1, i % 2 ? c : d, { bottom: true });
  },
  schneefamilie(b, post) {
    for (const [x, z, s, hat] of [[0, -2, 2.6, '#2b1836'], [4.6, 0, 2.1, '#f0394d'], [-4.4, 1, 1.4, '#12a5b5'], [1.6, 4.4, 1, '#ffc933'], [-1.8, 5, 0.8, '#ff86ae']]) {
      b.box(x, 0, z, 1.5 * s, 1.1 * s, 1.5 * s, '#ffffff').box(x, 1.1 * s, z, 1.1 * s, 0.85 * s, 1.1 * s, '#f4f9fd').box(x, 1.95 * s, z, 0.8 * s, 0.7 * s, 0.8 * s, '#ffffff');
      b.box(x, 2.2 * s, z + 0.5 * s, 0.16 * s, 0.16 * s, 0.4 * s, '#ff8a2a', { bottom: true }).box(x - 0.18 * s, 2.4 * s, z + 0.41 * s, 0.1 * s, 0.12 * s, 0.04, '#2b1836').box(x + 0.18 * s, 2.4 * s, z + 0.41 * s, 0.1 * s, 0.12 * s, 0.04, '#2b1836');
      b.box(x, 2.65 * s, z, 0.95 * s, 0.12 * s, 0.95 * s, hat).box(x, 2.77 * s, z, 0.6 * s, 0.5 * s, 0.6 * s, hat).box(x, 1.85 * s, z, s, 0.2 * s, s, hat, { bottom: true });
      post(x, z, 1.4 * s, 2 * s, 1.4 * s);
    }
  },
  leuchtturm(b, post) {
    disc(b, 0, 0, 0, 5, 0.7, '#a29caa');
    for (let i = 0; i < 6; i++) disc(b, 0, 0.7 + i * 2.6, 0, 2.7 - i * 0.2, 2.62, i % 2 ? '#fdf6e6' : '#e2483d');
    disc(b, 0, 16.3, 0, 2.6, 0.4, '#4a4158');
    disc(b, 0, 16.7, 0, 1.3, 1.7, '#fff3a8');
    disc(b, 0, 18.4, 0, 1.8, 0.5, '#e2483d');
    b.box(0, 18.9, 0, 0.8, 0.8, 0.8, '#e2483d').panel(0, 0.7, 2.75, 1.4, 2.4, 0, WOOD);
    post(0, 0, 5, 16, 5);
    post(6, -3, 4, 2.6, 3.4, '#fdf6e6');
    for (let i = 0; i < 4; i++) b.box(6, 2.6 + i * 0.4, -3, 4.6, 0.42, 4 * (1 - i / 4.4), i % 2 ? '#c8412f' : '#a93426', { bottom: i === 0 });
  },
  ententeich(b, post) {
    for (const [x, z, s] of [[5, 4, 1], [-5, 5, 0.8], [6, -4, 0.7]]) {
      b.box(x, 0, z, 1.6 * s, 1 * s, 2 * s, '#ffd34d').box(x, 1 * s, z + 0.6 * s, 1 * s, s, s, '#ffdf70').box(x, 1.3 * s, z + 1.3 * s, 0.6 * s, 0.3 * s, 0.6 * s, '#ff8a2a', { bottom: true });
      post(x, z, 1.4 * s, 1.6 * s, 1.8 * s);
    }
  },
  pyramide(b, post) {
    for (let i = 0; i < 10; i++) {
      const off = i > 5 ? 1.6 : 0; // die Spitze ist verrutscht
      b.box(off, i * 1.3, -off * 0.6, 27 - i * 2.7, 1.32, 27 - i * 2.7, i % 2 ? '#e0b060' : '#ecc278', { bottom: i === 6 });
    }
    b.box(1.6, 13, -1, 1.4, 1.3, 1.4, '#ffc933').panel(0, 0, 13.55, 3, 3.2, 0, '#3a3145').box(-1.8, 0, 13.7, 0.6, 3.6, 0.7, '#c98a4b').box(1.8, 0, 13.7, 0.6, 3.6, 0.7, '#c98a4b').box(0, 3.4, 13.7, 4.2, 0.6, 0.7, '#c98a4b', { bottom: true });
    post(0, 0, 27, 12, 27);
  },
  iglus(b, post) {
    for (const [x, z, s] of [[-5, -4, 1.3], [5, -3, 1], [0, 6, 0.9]]) {
      disc(b, x, 0, z, 3 * s, 1.2 * s, '#e6f3fb');
      disc(b, x, 1.2 * s, z, 2.5 * s, 0.9 * s, '#f4fbff');
      disc(b, x, 2.1 * s, z, 1.6 * s, 0.6 * s, '#ffffff');
      b.box(x, 0, z + 3 * s, 1.8 * s, 1.5 * s, 1.6 * s, '#dcecf7').box(x, 0, z + 3.82 * s, 1.1 * s, 1.1 * s, 0.04, '#26324f');
      post(x, z, 5 * s, 2.4 * s, 5 * s);
    }
    b.box(1, 0, 0, 1.6, 0.3, 1.6, '#8a5530', { ry: 0.6 }).box(1, 0.3, 0, 0.7, 0.9, 0.7, '#ff8a2a', { shade: 1 });
    for (const [x, z] of [[-1, -7], [8, 4], [-8, 4]]) b.box(x, 0, z, 0.8, 1, 0.7, '#2b1836').box(x, 0.15, z + 0.33, 0.5, 0.8, 0.1, '#ffffff').box(x, 1, z, 0.6, 0.5, 0.6, '#2b1836').box(x, 1.1, z + 0.4, 0.2, 0.14, 0.3, '#ff8a2a', { bottom: true });
  },
};
export function ort(b, o) {
  const solids = [], { x, z, id } = o.ort;
  const post = (dx, dz, w, h, d, color) => {
    if (color) b.box(dx, 0, dz, w, h, d, color);
    solids.push({ x: x + dx, z: z + dz, hw: w / 2, hd: d / 2, ry: 0, top: h, kind: 'house' });
  };
  b.place(x, z, 0);
  PLACES[id](b, post);
  return solids;
}
