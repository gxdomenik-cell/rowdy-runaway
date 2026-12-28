// Alles, was in der Welt herumsteht. Auch hier nur Quader.
// Jede Funktion zeichnet in den Kachel-Sammler und liefert die festen Körper dazu.
import { GLASS } from './models.js';

// ---------------------------------------------------------------- Wüste

const ROCK = ['#b9502f', '#cc6238', '#d9764a', '#a34227'];

/** Felsen aus Schichten. size: 1 klein bis 3 groß */
export function rock(b, x, z, size, rand, colors = ROCK) {
  const solids = [];
  const ry = rand() * Math.PI;
  const lumps = size > 1.6 ? 3 : size > 1 ? 2 : 1;
  for (let i = 0; i < lumps; i++) {
    const a = rand() * Math.PI * 2, off = i ? size * 1.5 : 0;
    const lx = x + Math.cos(a) * off, lz = z + Math.sin(a) * off;
    const w = size * (i ? 1.7 : 2.5) * (0.85 + rand() * 0.3), d = size * (i ? 1.6 : 2.2) * (0.85 + rand() * 0.3);
    const turn = ry + (rand() - 0.5) * 0.7;
    const layers = i ? 1 + Math.round(rand() * size * 0.7) : 2 + Math.round(size * 0.9);
    b.place(lx, lz, turn);
    let y = 0, k = 1;
    for (let n = 0; n < layers; n++) {
      const h = size * (0.55 + rand() * 0.4);
      if (y + h > 10.5) break; // nichts darf die Straße verdecken
      b.box((rand() - 0.5) * 0.3 * size * (1 - k + 0.3), y, (rand() - 0.5) * 0.3 * size * (1 - k + 0.3), w * k, h, d * k, colors[(n + i) % colors.length]);
      y += h;
      k *= 0.74 + rand() * 0.16;
    }
    solids.push({ x: lx, z: lz, hw: w / 2, hd: d / 2, ry: turn, top: y, kind: 'rock' });
  }
  return solids;
}

const GREEN = ['#1f8f63', '#27a673', '#34bd84'];
export function cactus(b, x, z, rand) {
  const s = 0.85 + rand() * 0.6, ry = Math.floor(rand() * 4) * Math.PI / 2 + (rand() - 0.5) * 0.4;
  const c = GREEN[Math.floor(rand() * 3)], c2 = GREEN[Math.floor(rand() * 3)];
  b.place(x, z, ry);
  const h = 2.3 * s;
  b.box(0, 0, 0, 0.62 * s, h, 0.62 * s, c);
  if (rand() < 0.85) {
    const y = h * (0.35 + rand() * 0.15);
    b.box(0.6 * s, y, 0, 0.62 * s, 0.4 * s, 0.4 * s, c2, { bottom: true });
    b.box(0.8 * s, y + 0.4 * s, 0, 0.4 * s, 0.75 * s, 0.4 * s, c2);
  }
  if (rand() < 0.65) {
    const y = h * (0.5 + rand() * 0.15);
    b.box(-0.55 * s, y, 0, 0.5 * s, 0.36 * s, 0.38 * s, c2, { bottom: true });
    b.box(-0.7 * s, y + 0.36 * s, 0, 0.36 * s, 0.5 * s, 0.38 * s, c2);
  }
  if (rand() < 0.5) b.box(0, h, 0, 0.36 * s, 0.18 * s, 0.36 * s, rand() < 0.5 ? '#ff5d8f' : '#ffe05c', { shade: 1 });
  return { r: 0.5 * s, loss: 0.055 };
}

export function barrel(b, x, z, rand) {
  const c = ['#e2483d', '#12a5b5', '#f3b52f'][Math.floor(rand() * 3)];
  b.place(x, z, rand() * Math.PI);
  b.box(0, 0, 0, 0.86, 0.36, 0.86, c);
  b.box(0, 0.36, 0, 0.94, 0.14, 0.94, '#fdf0d5');
  b.box(0, 0.5, 0, 0.86, 0.5, 0.86, c);
  return { r: 0.55, loss: 0.05 };
}

export function crate(b, x, z, rand) {
  b.place(x, z, rand() * Math.PI);
  b.box(0, 0, 0, 1.15, 1.05, 1.15, '#c98a4b');
  b.box(0, 0.42, 0, 1.2, 0.2, 1.2, '#9a6231');
  return { r: 0.72, loss: 0.06 };
}

export function bush(b, x, z, rand) {
  b.place(x, z, rand() * Math.PI);
  const c = rand() < 0.5 ? '#a8a33f' : '#8fa34a';
  b.box(0, 0, 0, 0.95, 0.5, 0.8, c);
  b.box(0.3, 0.1, 0.34, 0.6, 0.6, 0.5, '#bdb651');
  b.box(-0.35, 0.05, -0.2, 0.5, 0.7, 0.5, c);
  return { r: 0.6, loss: 0.02 };
}

/** Zaunstück, 3 m lang in Richtung ry */
export function fence(b, x, z, ry, post = '#8a5a34', rail = '#b57a48') {
  b.place(x, z, ry);
  b.box(-1.35, 0, 0, 0.22, 1.25, 0.22, post);
  b.box(1.35, 0, 0, 0.22, 1.25, 0.22, post);
  b.box(0, 0.42, 0, 3, 0.18, 0.1, rail, { bottom: true });
  b.box(0, 0.86, 0, 3, 0.18, 0.1, rail, { bottom: true });
  return { r: 0.5, hw: 1.5, hd: 0.18, ry, loss: 0.045 };
}

/** Strommast am Straßenrand */
export function pole(b, x, z, ry) {
  b.place(x, z, ry);
  b.box(0, 0, 0, 0.3, 5.6, 0.3, '#7b4e30');
  b.box(0, 4.9, 0, 2.3, 0.2, 0.2, '#8f5e3b', { bottom: true });
  for (const s of [-0.95, 0.95]) b.box(s, 5.1, 0, 0.18, 0.28, 0.18, '#e8f3f1');
  return { r: 0.35, loss: 0.08 };
}

const SIGN = ['#19a7b3', '#f3b52f', '#e2483d'];
export function sign(b, x, z, ry, rand) {
  b.place(x, z, ry);
  const c = SIGN[Math.floor(rand() * 3)];
  b.box(0, 0, 0, 0.16, 2, 0.16, '#6d6478');
  b.box(0, 1.5, 0.1, 1.5, 0.9, 0.1, '#fff3d6', { bottom: true });
  b.box(0, 1.6, 0.14, 1.26, 0.7, 0.1, c, { bottom: true });
  b.box(0, 1.86, 0.2, 0.7, 0.18, 0.06, '#fff3d6', { bottom: true });
  return { r: 0.4, loss: 0.04 };
}

/** Altes Holzhaus. Liefert den festen Körper. */
export function cabin(b, x, z, ry, rand, { walls = ['#2aa39f', '#e8d3a6', '#c65f43', '#8b6fb0'], roofs = ['#c8412f', '#a93426'], snow = false } = {}) {
  const wall = walls[Math.floor(rand() * walls.length)];
  const [roof, roof2] = wall === '#c65f43' ? ['#5b4a6b', '#4a3b58'] : roofs;
  const w = 8 + rand() * 2.5, d = 6 + rand() * 1.4, h = 3;
  const wood = '#8d5b37';
  b.place(x, z, ry);
  b.box(0, 0, 0.7, w + 0.5, 0.3, d + 2, wood);                         // Veranda
  b.box(0, 0.3, 0, w, h, d, wall);
  for (let i = 1; i < 4; i++) b.box(0, 0.3 + i * 0.76, 0, w + 0.06, 0.08, d + 0.06, wood, { bottom: true, shade: 1 });
  const steps = 4;
  for (let i = 0; i < steps; i++) {                                    // Treppendach
    b.box(0, 0.3 + h + i * 0.46, 0, w + 0.9 - i * 0.12, 0.48, (d + 1.2) * (1 - i / (steps + 0.4)), i % 2 ? roof : roof2, { bottom: i === 0 });
    if (snow && i === steps - 1) b.box(0, 0.3 + h + steps * 0.46, 0, w + 0.7, 0.3, (d + 1.2) * 0.42, '#ffffff');
  }
  b.box(0, 2.6, d / 2 + 0.95, w + 0.5, 0.2, 1.9, roof, { bottom: true }); // Vordach
  for (const sx of [-w / 2 + 0.2, w / 2 - 0.2]) b.box(sx, 0.3, d / 2 + 1.6, 0.22, 2.3, 0.22, wood);
  b.box(-0.8, 0.3, d / 2 + 0.03, 1.2, 2, 0.12, '#5a3550');              // Tür
  b.box(-0.4, 1.2, d / 2 + 0.1, 0.12, 0.12, 0.1, '#ffd34d');
  for (const sx of [-w / 2 + 1.4, w / 2 - 1.6]) {
    b.box(sx, 1.2, d / 2 + 0.02, 1.4, 1.2, 0.1, '#fff3d6', { bottom: true });
    b.box(sx, 1.32, d / 2 + 0.06, 1.12, 0.96, 0.08, GLASS, { bottom: true });
  }
  for (const s of [-1, 1]) {                                            // Seitenfenster
    b.box(s * (w / 2 + 0.02), 1.2, 0, 0.1, 1.2, 1.7, '#fff3d6', { bottom: true });
    b.box(s * (w / 2 + 0.05), 1.32, 0, 0.1, 0.96, 1.4, GLASS, { bottom: true });
  }
  b.box(w / 2 - 1.6, 4.2, -d / 4, 0.8, 1.8, 0.8, '#8a4a3a');            // Schornstein
  const c = Math.cos(ry), s = Math.sin(ry), off = 0.7;
  return { x: x + off * s, z: z + off * c, hw: w / 2 + 0.25, hd: d / 2 + 1, ry, top: 0.3 + h + steps * 0.46, kind: 'house' };
}

/** Wasserturm auf Stelzen */
export function tower(b, x, z, ry) {
  const wood = '#8d5b37';
  b.place(x, z, ry);
  for (const sx of [-1.5, 1.5]) for (const sz of [-1.5, 1.5]) b.box(sx, 0, sz, 0.36, 4.6, 0.36, wood);
  b.box(0, 2.1, 1.5, 3, 0.2, 0.16, wood, { bottom: true });
  b.box(1.5, 2.1, 0, 0.16, 0.2, 3, wood, { bottom: true });
  b.box(0, 4.5, 0, 4.4, 0.3, 4.4, '#6f4528', { bottom: true });
  b.box(0, 4.8, 0, 3.6, 2.6, 3.6, '#c98a4b');
  b.box(0, 5.4, 0, 3.7, 0.22, 3.7, '#5b5470');
  b.box(0, 6.5, 0, 3.7, 0.22, 3.7, '#5b5470');
  b.box(0, 7.4, 0, 4.1, 0.4, 4.1, '#c8412f', { bottom: true });
  b.box(0, 7.8, 0, 2.8, 0.4, 2.8, '#a93426');
  b.box(0, 8.2, 0, 1.4, 0.4, 1.4, '#c8412f');
  return { x, z, hw: 1.75, hd: 1.75, ry, top: 8.6, kind: 'house' };
}

// ---------------------------------------------------------------- Überall
/** Schanze aus Stufen. Auffahrt von hinten nach vorn (Richtung ry). */
export function ramp(b, x, z, ry, colors = ['#ffc933', '#3a3145']) {
  const hd = 3.4, hw = 2.2, top = 1.7, n = 8, step = (hd * 2) / n;
  b.place(x, z, ry);
  for (let i = 0; i < n; i++) b.box(0, 0, -hd + (i + 0.5) * step, hw * 2, (top * (i + 1)) / n, step + 0.01, colors[i % 2]);
  return { x, z, ry, hw, hd, top, kind: 'ramp' };
}

const LEAF = [['#4f9a3a', '#63b047', '#79c257'], ['#3f8a4a', '#54a35a', '#6cb86c'], ['#c98a2e', '#dda33c', '#ecb950']];
export function tree(b, x, z, rand) {
  const s = 0.85 + rand() * 0.45, c = LEAF[rand() < 0.12 ? 2 : Math.floor(rand() * 2)];
  b.place(x, z, rand() * Math.PI);
  b.box(0, 0, 0, 0.5 * s, 1.5 * s, 0.5 * s, '#7a4e30');
  b.box(0, 1.3 * s, 0, 2.5 * s, 1.2 * s, 2.3 * s, c[0], { bottom: true });
  b.box(0.15, 2.5 * s, -0.1, 1.9 * s, 0.9 * s, 1.8 * s, c[1]);
  b.box(-0.1, 3.4 * s, 0.1, 1.1 * s, 0.6 * s, 1 * s, c[2]);
  return { r: 0.55 * s, loss: 0.13 };
}

export function fir(b, x, z, rand) {
  const s = 0.8 + rand() * 0.55, c = ['#1f6b5a', '#267a66', '#2f8a73'];
  b.place(x, z, rand() * Math.PI);
  b.box(0, 0, 0, 0.46 * s, 0.9 * s, 0.46 * s, '#6a4430');
  for (let i = 0; i < 4; i++) {
    const w = (2.5 - i * 0.58) * s, y = (0.8 + i * 0.95) * s;
    b.box(0, y, 0, w, 0.62 * s, w, c[i % 3], { bottom: true });
    b.box(0, y + 0.62 * s, 0, w * 0.86, 0.2 * s, w * 0.86, '#ffffff', { shade: 1 });
  }
  return { r: 0.55 * s, loss: 0.12 };
}

export function palm(b, x, z, rand) {
  b.place(x, z, rand() * Math.PI);
  const h = 3.6 + rand();
  b.box(0, 0, 0, 0.42, h * 0.55, 0.42, '#a8703f').box(0.16, h * 0.5, 0, 0.36, h * 0.5, 0.36, '#b98049');
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2, s = Math.sin(a), c = Math.cos(a);
    b.box(0.16 + s * 1.1, h, c * 1.1, 0.7, 0.18, 2.2, i % 2 ? '#2f9a5a' : '#3fb06a', { ry: a, bottom: true });
    b.box(0.16 + s * 2.2, h - 0.35, c * 2.2, 0.6, 0.18, 0.9, '#27854d', { ry: a, bottom: true });
  }
  b.box(0.16, h - 0.1, 0, 0.6, 0.4, 0.6, '#8a5a34');
  return { r: 0.5, loss: 0.1 };
}

// ---------------------------------------------------------------- Stadt
export function container(b, x, z, ry, rand) {
  const c = ['#2f7fd6', '#e2683d', '#3f8f5b', '#ffb02e'][Math.floor(rand() * 4)];
  b.place(x, z, ry);
  b.box(0, 0, 0, 2.5, 2.5, 6, c);
  for (let i = 0; i < 6; i++) b.box(0, 0.2, -2.5 + i, 2.6, 2.1, 0.3, c, { shade: 0.7 });
  return { x, z, hw: 1.3, hd: 3, ry, top: 2.5, kind: 'house' };
}

export function lantern(b, x, z, ry) {
  b.place(x, z, ry);
  b.box(0, 0, 0, 0.5, 0.3, 0.5, '#4a4158').box(0, 0.3, 0, 0.2, 4, 0.2, '#4a4158').box(0, 4.2, 0.6, 0.24, 0.16, 1.5, '#4a4158', { bottom: true }).box(0, 4, 1.1, 0.4, 0.22, 0.6, '#ffe9a0', { bottom: true, shade: 1 });
  return { r: 0.35, loss: 0.07 };
}
export function hydrant(b, x, z) {
  b.place(x, z, 0.4);
  b.box(0, 0, 0, 0.5, 0.8, 0.5, '#f0394d').box(0, 0.8, 0, 0.36, 0.22, 0.36, '#ffb02e').box(0, 0.42, 0, 0.8, 0.24, 0.24, '#ffb02e');
  return { r: 0.4, loss: 0.05, fountain: true };
}
export function bench(b, x, z, ry) {
  b.place(x, z, ry);
  b.box(0, 0.4, 0, 2, 0.14, 0.6, '#b57a48', { bottom: true }).box(0, 0.6, -0.28, 2, 0.5, 0.12, '#b57a48', { bottom: true }).box(-0.8, 0, 0, 0.14, 0.4, 0.5, '#4a4158').box(0.8, 0, 0, 0.14, 0.4, 0.5, '#4a4158');
  return { r: 0.6, loss: 0.05 };
}
export function bin(b, x, z, rand) {
  b.place(x, z, rand() * 3);
  b.box(0, 0, 0, 0.7, 1, 0.7, '#3f8f5b').box(0, 1, 0, 0.8, 0.16, 0.8, '#2f6f46');
  return { r: 0.45, loss: 0.03 };
}
export function cone(b, x, z) {
  b.place(x, z, 0);
  b.box(0, 0, 0, 0.7, 0.1, 0.7, '#ff7a2f').box(0, 0.1, 0, 0.42, 0.35, 0.42, '#ff7a2f').box(0, 0.45, 0, 0.28, 0.2, 0.28, '#ffffff').box(0, 0.65, 0, 0.16, 0.25, 0.16, '#ff7a2f');
  return { r: 0.35, loss: 0.01 };
}
/** Geländer an Kanälen und Brücken */
export function railing(b, x, z, ry) {
  b.place(x, z, ry);
  b.box(-1.8, 0, 0, 0.2, 1, 0.2, '#5b5470').box(0, 0, 0, 0.2, 1, 0.2, '#5b5470').box(0, 0.8, 0, 4, 0.16, 0.16, '#8f8896', { bottom: true }).box(0, 0.4, 0, 4, 0.12, 0.1, '#8f8896', { bottom: true });
  return { r: 0.5, hw: 2, hd: 0.16, ry, loss: 0.05 };
}

// ---------------------------------------------------------------- Land
export function barn(b, x, z, ry, rand) {
  const wall = rand() < 0.6 ? '#b5403a' : '#3a7f8f', w = 9, d = 11;
  b.place(x, z, ry);
  b.box(0, 0, 0, w, 3.6, d, wall);
  const roof = ['#5b4a6b', '#6c5a7d'];
  [[w + 0.8, 0.7], [w - 0.4, 0.7], [w - 2.2, 0.6], [w - 4.6, 0.5], [w - 7, 0.4]].reduce((y, [rw, rh], i) => (b.box(0, y, 0, rw, rh, d + 0.7, roof[i % 2], { bottom: i === 0 }), y + rh), 3.6);
  b.box(0, 0, d / 2 + 0.05, 3.8, 3, 0.14, '#fdf3df').box(0, 0, d / 2 + 0.1, 3.3, 2.7, 0.14, '#6f2a2a').box(0, 1.2, d / 2 + 0.18, 3.3, 0.24, 0.08, '#fdf3df', { bottom: true });
  for (const s of [-1, 1]) for (const q of [-3, 0, 3]) b.box(s * (w / 2 + 0.04), 1.4, q, 0.12, 1.1, 1.3, '#fdf3df', { bottom: true }).box(s * (w / 2 + 0.08), 1.55, q, 0.12, 0.8, 1, GLASS, { bottom: true });
  return { x, z, hw: w / 2 + 0.1, hd: d / 2 + 0.1, ry, top: 6.5, kind: 'house' };
}
export function silo(b, x, z) {
  b.place(x, z, 0);
  const disc = (y, r, h, c) => { for (let i = 0; i < 4; i++) b.box(0, y, 0, r * 2, h, r * 0.828, c, { ry: (i * Math.PI) / 4, bottom: y > 0 }); };
  disc(0, 2, 6.4, '#c9c3d2');
  disc(2, 2.08, 0.25, '#8f8896');
  disc(4.4, 2.08, 0.25, '#8f8896');
  disc(6.4, 1.7, 0.7, '#e2683d');
  disc(7.1, 1, 0.6, '#c9574e');
  return { x, z, hw: 1.75, hd: 1.75, ry: 0, top: 7.6, kind: 'house' };
}
export function hay(b, x, z, rand) {
  b.place(x, z, rand() * Math.PI);
  b.box(0, 0, 0, 1.5, 1.25, 1.3, '#e3b94a').box(0, 0.35, 0, 1.54, 0.14, 1.34, '#b98d2e').box(0, 0.85, 0, 1.54, 0.14, 1.34, '#b98d2e');
  return { r: 0.8, loss: 0.08 };
}
export function scarecrow(b, x, z, rand) {
  b.place(x, z, rand() * Math.PI);
  b.box(0, 0, 0, 0.18, 2.4, 0.18, '#7a4e30').box(0, 1.5, 0, 2, 0.16, 0.16, '#7a4e30', { bottom: true }).box(0, 1, 0, 0.8, 0.9, 0.4, '#5f6fd0', { bottom: true }).box(0, 2, 0, 0.5, 0.5, 0.5, '#e8d3a6').box(0, 2.5, 0, 0.9, 0.1, 0.9, '#8d5b37').box(0, 2.6, 0, 0.5, 0.35, 0.5, '#8d5b37');
  return { r: 0.4, loss: 0.04 };
}

// ---------------------------------------------------------------- Schnee
export const ICE_ROCK = ['#8fa9c4', '#a9c0d6', '#c6d8e8', '#7f98b5'];
export function snowman(b, x, z, rand) {
  b.place(x, z, rand() * 6);
  b.box(0, 0, 0, 1.3, 1, 1.3, '#ffffff').box(0, 1, 0, 0.95, 0.8, 0.95, '#f4f9fd').box(0, 1.8, 0, 0.7, 0.65, 0.7, '#ffffff').box(0, 2, 0.42, 0.14, 0.14, 0.4, '#ff8a2a', { bottom: true }).box(0, 2.45, 0, 0.8, 0.1, 0.8, '#2b1836').box(0, 2.55, 0, 0.5, 0.45, 0.5, '#2b1836').box(0, 1.72, 0, 0.9, 0.16, 0.9, '#f0394d', { bottom: true });
  return { r: 0.65, loss: 0.05 };
}
export function logs(b, x, z, ry) {
  b.place(x, z, ry);
  for (const [lx, y] of [[-0.7, 0], [0, 0], [0.7, 0], [-0.35, 0.6], [0.35, 0.6], [0, 1.2]]) b.box(lx, y, 0, 0.62, 0.6, 2.8, y ? '#9a6231' : '#8a5530').box(lx, y + 0.08, 1.42, 0.44, 0.44, 0.04, '#e0b57c', { bottom: true, shade: 1 });
  return { r: 1, loss: 0.13 };
}

// ---------------------------------------------------------------- Garten, Strand und Meer
export function hedge(b, x, z, ry) {
  b.place(x, z, ry);
  b.box(0, 0, 0, 3, 1.1, 0.8, '#4f9a3a').box(0, 1.1, 0, 2.8, 0.16, 0.6, '#63b047');
  return { r: 0.5, hw: 1.5, hd: 0.4, ry, loss: 0.07 };
}
export function slide(b, x, z, ry) {
  b.place(x, z, ry);
  b.box(0, 0, -1.2, 1.2, 2, 1.2, '#f0394d').box(0, 2, -1.2, 1.5, 0.2, 1.5, '#ffc933').box(0, 1, 0.7, 0.9, 0.14, 3, '#38b6ff', { rx: 0.62, bottom: true }).box(1, 0, -1.2, 0.2, 2.6, 0.2, '#ffc933').box(-1, 0, -1.2, 0.2, 2.6, 0.2, '#ffc933');
  return { r: 1.1, loss: 0.1 };
}
export function skull(b, x, z, rand) {
  b.place(x, z, rand() * 6);
  b.box(0, 0, 0, 0.8, 0.6, 0.9, '#fbf3e0').box(0, 0, 0.6, 0.5, 0.35, 0.6, '#efe2c4').box(-0.75, 0.4, -0.1, 0.8, 0.2, 0.2, '#e8dcc0').box(0.75, 0.4, -0.1, 0.8, 0.2, 0.2, '#e8dcc0').box(-1.1, 0.5, -0.1, 0.2, 0.4, 0.2, '#e8dcc0').box(1.1, 0.5, -0.1, 0.2, 0.4, 0.2, '#e8dcc0');
  return { r: 0.6, loss: 0.02 };
}
const TOWEL = [['#f0394d', '#fff1cf'], ['#12a5b5', '#fff1cf'], ['#ffb02e', '#ffffff'], ['#7a4fe0', '#ffd9ec']];
export function umbrella(b, x, z, rand) {
  const [c, d] = TOWEL[Math.floor(rand() * 4)];
  b.place(x, z, rand() * 6);
  b.box(0, 0, 0, 0.14, 2.5, 0.14, '#fdf6e6').box(0, 2.3, 0, 3, 0.24, 1.5, c, { bottom: true }).box(0, 2.31, 0, 1.5, 0.24, 3, d, { bottom: true }).box(0, 2.55, 0, 1.5, 0.24, 1.5, c);
  b.box(1.6, 0, 0.8, 1, 0.08, 2.2, d).box(1.6, 0.01, 0.8, 1.02, 0.08, 0.5, c);
  if (rand() < 0.5) b.box(-1.4, 0, 1, 0.6, 0.6, 0.6, '#ffffff').box(-1.4, 0.2, 1, 0.64, 0.2, 0.64, '#f0394d');
  return { r: 0.8, loss: 0.03 };
}
const FLOAT = -0.5; // so tief liegt das Wasser
export function buoy(b, x, z) {
  b.place(x, z, 0.4, FLOAT);
  b.box(0, 0, 0, 1.3, 0.7, 1.3, '#f0394d').box(0, 0.7, 0, 0.8, 0.8, 0.8, '#fdf6e6').box(0, 1.5, 0, 0.5, 0.5, 0.5, '#f0394d').box(0, 2, 0, 0.3, 0.3, 0.3, '#ffe05c', { shade: 1 });
  return { r: 0.7, loss: 0.05, wet: true };
}
export function floe(b, x, z, rand) {
  const w = 2 + rand() * 2;
  b.place(x, z, rand() * 3, FLOAT);
  b.box(0, 0, 0, w, 0.5, w * 0.8, '#e9f6fc').box(w * 0.2, 0.5, 0, w * 0.5, 0.2, w * 0.4, '#ffffff');
  return { r: 1.2, loss: 0.08, wet: true };
}
/** Steg aus Brettern, kommt aus der Karte (piers) */
export function pier(b, p) {
  b.place(p.x, p.z, p.ry);
  b.box(0, -0.12, 0, p.hw * 2, 0.18, p.hd * 2, p.big ? '#a29caa' : '#a8703f', { shade: 1 });
  for (let z = -p.hd + 0.7; z < p.hd; z += 1.5) b.box(0, 0.06, z, p.hw * 2 + 0.2, 0.05, 0.9, p.big ? '#b9b3bd' : '#bd8450', { shade: 1 });
  for (let z = -p.hd + 1; z < p.hd + 1; z += 4.5) for (const s of [-1, 1]) b.box(s * p.hw, -0.6, z, 0.5, 1.4, 0.5, p.big ? '#4a4158' : '#6f4528').box(s * p.hw, 0.8, z, 0.56, 0.14, 0.56, '#fdf6e6');
}
