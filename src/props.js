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
const HOUSE = ['#e8785a', '#f0b557', '#5fa8b8', '#d9cdbb', '#8a78c2', '#e39aa9', '#6fae8f', '#c9574e'];
/** Stadthaus, immer entlang der Achsen. Fenster nur auf den zwei Seiten, die man sieht. */
export function building(b, x, z, w, d, rand) {
  const wall = HOUSE[Math.floor(rand() * HOUSE.length)], floors = 1 + Math.floor(rand() * 2.99), fh = 2.9, h = floors * fh + 0.4;
  const trim = '#fdf3df', glass = '#2f3d63';
  b.place(x, z, 0);
  b.box(0, 0, 0, w, h, d, wall);
  b.box(0, 0, 0, w + 0.3, 0.35, d + 0.3, '#8f8896');
  for (let f = 0; f < floors; f++) {
    const y = f * fh, shop = f === 0 && floors > 1;
    for (const side of [0, 1]) { // 0: Seite nach +z, 1: Seite nach +x
      const len = side ? d : w, out = (side ? w : d) / 2, n = Math.max(2, Math.floor(len / 2.6)), gap = len / n;
      for (let i = 0; i < n; i++) {
        const u = -len / 2 + (i + 0.5) * gap, lit = rand() < 0.16, ww = shop ? gap * 0.82 : gap * 0.56, hh = shop ? 1.9 : 1.4, yy = y + (shop ? 0.45 : 1);
        const put = (o, yb, a, c, e, color) => (side ? b.box(out + o, yb, u, e, c, a, color, { shade: 1 }) : b.box(u, yb, out + o, a, c, e, color, { shade: 1 }));
        put(0.02, yy - 0.1, ww + 0.26, hh + 0.2, 0.12, trim);
        put(0.06, yy, ww, hh, 0.12, lit ? '#ffd873' : glass);
      }
      if (shop) {
        const c = ['#f0394d', '#12a5b5', '#ffb02e', '#4fae4a'][Math.floor(rand() * 4)];
        if (side) b.box(out + 0.6, 2.55, 0, 1.3, 0.22, len - 0.8, c, { bottom: true });
        else b.box(0, 2.55, out + 0.6, len - 0.8, 0.22, 1.3, c, { bottom: true });
      }
    }
    if (f) b.box(0, y - 0.05, 0, w + 0.16, 0.16, d + 0.16, trim, { bottom: true, shade: 1 });
  }
  b.box(0, h, 0, w + 0.4, 0.4, d + 0.4, trim, { bottom: true }).box(0, h + 0.4, 0, w - 0.4, 0.02, d - 0.4, '#8f8896');
  // Dachaufbauten
  if (rand() < 0.7) b.box(-w * 0.2, h + 0.4, -d * 0.18, 1.8, 1, 1.5, '#b9b3bd').box(-w * 0.2, h + 1.4, -d * 0.18, 1.2, 0.16, 1, '#5b5470');
  if (rand() < 0.45) b.box(w * 0.22, h + 0.4, d * 0.1, 2.2, 0.5, 2.6, '#4f9a3a').box(w * 0.22, h + 0.4, d * 0.1, 2.5, 0.25, 2.9, '#8d5b37');
  return { x, z, hw: w / 2 + 0.1, hd: d / 2 + 0.1, ry: 0, top: h + 0.8, kind: 'house' };
}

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

// ---------------------------------------------------------------- Geheimorte
/** Zeichnet die Kulisse um das besondere Fahrzeug und liefert die festen Körper. */
export function shrine(b, biome, x, z) {
  const solids = [], post = (dx, dz, w, h, d, color) => {
    b.place(x, z, 0).box(dx, 0, dz, w, h, d, color);
    solids.push({ x: x + dx, z: z + dz, hw: w / 2, hd: d / 2, ry: 0, top: h, kind: 'house' });
  };
  b.place(x, z, 0);
  if (biome === 'wueste') {
    b.box(0, 0, 0, 13, 0.06, 13, '#ffe0a0', { shade: 1 }).box(0, 0.06, 0, 9, 0.04, 9, '#ffc933', { shade: 1 });
    for (const [dx, dz] of [[-6, -6], [6, -6], [-6, 6], [6, 6]]) {
      post(dx, dz, 1.3, 4.6, 1.3, '#e8c07a');
      b.box(dx, 0, dz, 1.8, 0.5, 1.8, '#c98a4b').box(dx, 4.6, dz, 1.9, 0.5, 1.9, '#c98a4b', { bottom: true }).box(dx, 5.1, dz, 0.9, 0.9, 0.9, '#ffc933');
    }
    b.box(0, 4.7, -6, 11, 0.7, 1.2, '#c98a4b', { bottom: true }).box(0, 5.4, -6, 2.4, 1, 1.3, '#ffc933');
  } else if (biome === 'stadt') {
    b.box(0, 0, 0, 13, 0.06, 11, '#c94f7c', { shade: 1 }).box(0, 0.06, 0, 11.6, 0.04, 9.6, '#e39aa9', { shade: 1 }).box(0, 0.1, 0, 8, 0.03, 6.4, '#c94f7c', { shade: 1 });
    post(-5.6, -4, 1.4, 2.8, 0.8, '#8d5b37');
    post(5.6, -4, 0.9, 0.9, 0.9, '#8d5b37');
    b.box(5.6, 0.9, -4, 0.16, 1.6, 0.16, '#4a4158').box(5.6, 2.3, -4, 1.2, 0.9, 1.2, '#ffe9a0', { bottom: true, shade: 1 });
    post(0, 5.4, 4.4, 0.5, 0.9, '#6f4528');
    b.box(0, 0.5, 5.4, 3.8, 2.2, 0.4, '#2a2433').box(0, 0.7, 5.62, 3.4, 1.8, 0.04, '#7fd8f0', { shade: 1 }).box(0, 0.7, 5.18, 3.4, 1.8, 0.04, '#7fd8f0', { shade: 1 });
  } else if (biome === 'land') {
    b.box(0, 0, 0, 13, 0.06, 13, '#d9c08a', { shade: 1 });
    for (const [dx, dz] of [[-5.5, -5], [5.5, -5], [-5.5, 5]]) {
      post(dx, dz, 1.6, 0.9, 3, '#b57a48');
      b.box(dx, 2.6, dz, 3.4, 0.3, 3.4, '#f0394d', { bottom: true }).box(dx, 2.9, dz, 2, 0.3, 2, '#fdf6e6').box(dx, 0.9, dz, 0.16, 1.8, 0.16, '#fdf6e6');
    }
    post(5.5, 5, 1.6, 1.2, 1.6, '#3a3145');
    b.box(5.5, 1.2, 5, 1.2, 0.14, 1.2, '#ff7a2f', { shade: 1 }).box(5.2, 1.34, 5, 0.24, 0.2, 0.9, '#8f4a2f').box(5.8, 1.34, 5, 0.24, 0.2, 0.9, '#8f4a2f');
  } else {
    b.box(0, 0, 0, 13, 0.06, 13, '#c4ebf5', { shade: 1 });
    for (let i = 0; i < 7; i++) {
      const a = Math.PI * 0.62 + (i / 6) * Math.PI * 1.26;
      post(Math.sin(a) * 6.6, Math.cos(a) * 6.6, 1.7, 1.6 + (i % 2) * 1.4, 1.7, i % 2 ? '#a9dcef' : '#d4f0fa');
    }
    b.box(-5.4, 0, 5.4, 0.2, 3.4, 0.2, '#4a4158').box(-5.4, 2.4, 5.9, 0.08, 0.9, 1.3, '#38a7f0', { bottom: true });
  }
  return solids;
}
