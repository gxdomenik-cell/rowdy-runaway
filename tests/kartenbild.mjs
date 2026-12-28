// Zeichnet die feste Karte als Bild nach icons/karte.webp. Nach jeder Änderung an src/karte.js neu laufen lassen:
//   node tests/kartenbild.mjs [Zieldatei]
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import * as K from '../src/karte.js';

const M = 2.5, W = (K.EXTENT.u * 2) / M, H = (K.EXTENT.v * 2) / M; // Meter pro Bildpunkt
const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
const LAND = { wueste: hex('#e9a855'), land: hex('#7fb84f'), schnee: hex('#e9f0f8'), stadt: hex('#c3bcc9') };
const SEA = [hex('#4db7e0'), hex('#2f9fd4'), hex('#2389c4'), hex('#1d78b4')], SAND = hex('#f3d79a'), WOOD = hex('#5b9a3c'), FIR = hex('#c4d8e2'), ROCK = hex('#d78a48');
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const px = Buffer.alloc(W * H * 4), reg = {};
for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
  const [x, z] = K.toXZ((i + 0.5) * M - K.EXTENT.u, (j + 0.5) * M - K.EXTENT.v), sea = K.coast(x, z);
  let c;
  if (sea < 0) c = sea > -14 ? SEA[0] : sea > -45 ? SEA[1] : sea > -120 ? SEA[2] : SEA[3];
  else {
    K.region(x, z, reg);
    const city = K.cityAt(x, z), snow = reg.a === 'schnee';
    c = mix(LAND[reg.a], LAND[reg.b], reg.t);
    const f = K.forest(x, z);
    if (f > 0.5 && city.k > 1) {
      const tone = (n) => (n === 'land' ? WOOD : n === 'schnee' ? FIR : ROCK);
      c = mix(c, mix(tone(reg.a), tone(reg.b), reg.t), 0.6);
    }
    if (city.k < 1 && city.town.city && !snow) c = LAND.stadt;
    if (K.land(x, z) < 0) c = snow && K.lake(x, z) < 0 ? hex('#a4dcee') : SEA[0];
    else if (sea < 20 && !snow) c = SAND;
  }
  px.set([...c.map(Math.round), 255], (j * W + i) * 4);
}
const pw = createRequire('/usr/lib/node_modules/')('playwright'), browser = await pw.chromium.launch(), page = await browser.newPage();
const line = (pts) => pts.map(([x, z]) => K.toUV(x, z).map((v, i) => (v + (i ? K.EXTENT.v : K.EXTENT.u)) / M));
const roads = K.edges.map((e) => ({ kind: e.kind, half: e.half / M, pts: line(e.pts) }));
const houses = K.lots.filter((l) => !['ort', 'gruen', 'parkplatz', 'baustelle', 'platz'].includes(l.kind)).map((l) => ({
  high: l.kind === 'turm', roof: { haus: '#c65f43', scheune: '#b5403a', kirche: '#6c5a7d', huette: '#8b5a3a' }[l.kind] || (l.floors > 4 ? '#8a7f9c' : '#9b93a6'),
  pts: line([[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([a, b]) => [l.x + l.hw * a * l.cos + l.hd * b * l.sin, l.z - l.hw * a * l.sin + l.hd * b * l.cos])),
}));
const greens = K.lots.filter((l) => l.kind === 'gruen').map((l) => line([[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([a, b]) => [l.x + l.hw * a * l.cos + l.hd * b * l.sin, l.z - l.hw * a * l.sin + l.hd * b * l.cos])));
const piers = K.piers.map((p) => line([[p.x - p.dx * p.hd, p.z - p.dz * p.hd], [p.x + p.dx * p.hd, p.z + p.dz * p.hd]]));
const url = await page.evaluate(async ({ raw, W, H, roads, houses, greens, piers }) => {
  const c = Object.assign(document.createElement('canvas'), { width: W, height: H }), g = c.getContext('2d');
  g.putImageData(new ImageData(new Uint8ClampedArray(Uint8Array.from(atob(raw), (q) => q.charCodeAt(0)).buffer), W, H), 0, 0);
  const path = (pts, close) => { g.beginPath(); pts.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](...p)); if (close) g.closePath(); };
  g.lineCap = g.lineJoin = 'round';
  g.fillStyle = '#7fb84f';
  for (const q of greens) path(q, true), g.fill();
  for (const [kinds, grow, color] of [[['weg'], 0, '#b98a55'], [['land', 'dorf', 'stadt'], 1.6, '#fff3d6'], [['land', 'dorf', 'stadt'], 0, '#5a5368']]) {
    g.strokeStyle = color;
    for (const r of roads) if (kinds.includes(r.kind)) (g.lineWidth = r.half * 2 + grow), path(r.pts), g.stroke();
  }
  g.strokeStyle = '#8d5b37';
  g.lineWidth = 2.4;
  for (const p of piers) path(p), g.stroke();
  for (const h of houses) (g.fillStyle = h.roof), path(h.pts, true), g.fill();
  return c.toDataURL('image/webp', 0.82);
}, { raw: px.toString('base64'), W, H, roads, houses, greens, piers });
const file = process.argv[2] || new URL('../icons/karte.webp', import.meta.url).pathname, data = Buffer.from(url.split(',')[1], 'base64');
writeFileSync(file, data);
console.log(`${file}: ${W} x ${H}, ${Math.round(data.length / 1024)} KB`);
await browser.close();
