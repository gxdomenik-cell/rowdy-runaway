// Klötzchen-Modelle. Alles entsteht hier im Code aus Quadern.
import * as THREE from '../vendor/three.module.js';
import { VEHICLES } from './config.js';

const cache = new Map();
/** Farbe als [r, g, b] im Rechenformat von three.js */
export function rgb(hex) {
  let c = cache.get(hex);
  if (!c) {
    const t = new THREE.Color(hex);
    cache.set(hex, (c = [t.r, t.g, t.b]));
  }
  return c;
}

// Die sechs Seiten eines Würfels: Richtung und vier Ecken gegen den Uhrzeigersinn
const FACES = [
  { n: [0, 1, 0], v: [[-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]] },
  { n: [1, 0, 0], v: [[1, -1, 1], [1, -1, -1], [1, 1, -1], [1, 1, 1]] },
  { n: [-1, 0, 0], v: [[-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1]] },
  { n: [0, 0, 1], v: [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]] },
  { n: [0, 0, -1], v: [[1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]] },
  { n: [0, -1, 0], v: [[-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1]] },
];

/** Sammelt viele Quader und Flächen in einer einzigen Geometrie. */
export class Blocks {
  constructor() {
    this.pos = [];
    this.nor = [];
    this.col = [];
    this.idx = [];
    this.count = 0;
    this.record = null;
    this.place(0, 0, 0);
  }

  /** Alle folgenden Quader stehen relativ zu diesem Punkt und sind um ry gedreht. */
  place(x, z, ry = 0, y = 0) {
    this.ox = x;
    this.oy = y;
    this.oz = z;
    this.ory = ry;
    return this;
  }

  /** Quader: Mitte x/z, Unterkante y, Breite w, Höhe h, Tiefe d */
  box(x, y, z, w, h, d, color, o = {}) {
    const [r, g, b] = rgb(color);
    const c0 = Math.cos(this.ory), s0 = Math.sin(this.ory);
    const wx = this.ox + x * c0 + z * s0;
    const wz = this.oz - x * s0 + z * c0;
    const wy = this.oy + y;
    const ry = this.ory + (o.ry || 0), rx = o.rx || 0;
    const c = Math.cos(ry), s = Math.sin(ry), cx = Math.cos(rx), sx = Math.sin(rx);
    if (this.record) this.record.push({ x: wx, y: wy + h / 2, z: wz, w, h, d, ry, r, g, b });
    const low = o.shade ?? 0.84; // unten etwas dunkler, das gibt Tiefe
    for (const f of FACES) {
      if (f.n[1] === -1 && !o.bottom) continue;
      const base = this.count;
      const ny0 = f.n[1] * cx - f.n[2] * sx, nz0 = f.n[1] * sx + f.n[2] * cx, nx0 = f.n[0];
      const nx = nx0 * c + nz0 * s, nz = -nx0 * s + nz0 * c;
      for (const [vx, vy, vz] of f.v) {
        const lx = (vx * w) / 2, ly0 = (vy * h) / 2, lz0 = (vz * d) / 2;
        const ly = ly0 * cx - lz0 * sx, lz = ly0 * sx + lz0 * cx;
        this.pos.push(wx + lx * c + lz * s, wy + h / 2 + ly, wz - lx * s + lz * c);
        this.nor.push(nx, ny0, nz);
        const k = f.n[1] === 1 ? 1 : vy < 0 ? low : 1;
        this.col.push(r * k, g * k, b * k);
      }
      this.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
      this.count += 4;
    }
    return this;
  }

  /** Flache Fläche aus vier Punkten [x, z], im Bild gegen den Uhrzeigersinn */
  quad(a, b, c, d, y, color, k = 1) {
    const [r, g, bl] = rgb(color);
    const base = this.count;
    for (const p of [a, b, c, d]) {
      this.pos.push(p[0], y, p[1]);
      this.nor.push(0, 1, 0);
      this.col.push(r * k, g * k, bl * k);
    }
    this.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    this.count += 4;
    return this;
  }

  /** Rechteck am Boden: Mitte x/z, Breite w (x), Tiefe d (z) */
  rect(x, z, w, d, y, color, k = 1) {
    const a = w / 2, b = d / 2;
    return this.quad([x - a, z + b], [x + a, z + b], [x + a, z - b], [x - a, z - b], y, color, k);
  }

  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.pos), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(this.nor), 3));
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(this.col), 3));
    g.setIndex(this.count > 65535
      ? new THREE.BufferAttribute(new Uint32Array(this.idx), 1)
      : new THREE.BufferAttribute(new Uint16Array(this.idx), 1));
    g.computeBoundingSphere();
    return g;
  }
}

/** Ein Material für alles. Vorderseiten werfen den Schatten, weil den Quadern der Boden fehlt. */
export const blockMaterial = new THREE.MeshLambertMaterial({ vertexColors: true });
blockMaterial.shadowSide = THREE.FrontSide;

export const GLASS = '#26324f';
const GLASS_LIGHT = '#5b86a8', TYRE = '#2a2433', RIM = '#e9e2d2', DARK = '#3a3145', CREAM = '#fff1cf', LAMP = '#fff7c9', TAIL = '#ff3b4e';

const mixed = new Map();
/** Farbe aufhellen (k > 0) oder abdunkeln (k < 0) */
export function tint(hex, k) {
  const id = hex + k;
  if (!mixed.has(id)) mixed.set(id, `#${new THREE.Color(hex).lerp(new THREE.Color(k > 0 ? '#ffffff' : '#1b0f2e'), Math.abs(k)).getHexString()}`);
  return mixed.get(id);
}

// ---------------------------------------------------------------- Bausteine für Fahrzeuge
// Nase zeigt nach +z. Die Räder gehören nicht zur Karosserie, damit sie am Boden bleiben.
class Kit extends Blocks {
  add(x, y, z, w, h, d, color, o) {
    return this.box(x, y, z, w, h, d, color, { bottom: true, ...o });
  }
  /** Dasselbe links und rechts */
  pair(x, y, z, w, h, d, color, o) {
    return this.add(-x, y, z, w, h, d, color, o).add(x, y, z, w, h, d, color, o);
  }
  /** Achteckige Scheibe aus vier gedrehten Quadern */
  disc(x, y, z, r, h, color, o) {
    for (let i = 0; i < 4; i++) this.add(x, y, z, r * 2, h, r * 0.828, color, { ry: (i * Math.PI) / 4, ...o });
    return this;
  }
  cabin(z, y, w, h, d, pillar, roof) {
    this.add(0, y, z, w - 0.12, h, d - 0.1, GLASS);
    this.add(0, y + 0.05, z + d / 2 - 0.05, w - 0.4, h - 0.16, 0.07, GLASS_LIGHT);
    for (const q of [-1, 1]) this.pair(w / 2 - 0.06, y, z + q * (d / 2 - 0.07), 0.13, h, 0.14, pillar);
    return this.add(0, y + h, z, w, 0.13, d + 0.06, roof);
  }
  lamps(x, y, front, rear, s = 1) {
    this.pair(x, y, front, 0.36 * s, 0.24 * s, 0.08, LAMP, { shade: 1 });
    return this.pair(x, y, -rear, 0.32 * s, 0.19 * s, 0.08, TAIL, { shade: 1 });
  }
  wheel(x, y, z, r) {
    const k = r / 0.33, o = { shade: 1 };
    this.add(x, y - r, z, 0.3 * k ** 0.6, 0.66 * k, 0.54 * k, TYRE, o);
    this.add(x, y - r * 0.82, z, 0.298 * k ** 0.6, 0.54 * k, 0.66 * k, TYRE, o);
    return this.add(x, y - r * 0.45, z, 0.33 * k ** 0.6, 0.3 * k, 0.3 * k, RIM, o);
  }
}

/** c.m Hauptfarbe, c.l heller, c.d dunkler */
const SHAPES = {
  knubbel: { wheels: [0.82, [1.14, -1.14]], build(b, c) {
    b.add(0, 0.34, 0, 1.78, 0.52, 3.5, c.m).add(0, 0.28, 0, 1.62, 0.2, 3.62, DARK);
    b.add(0, 0.86, 1.2, 1.6, 0.16, 1, c.l).add(0, 0.86, -1.42, 1.6, 0.12, 0.6, c.m);
    b.cabin(-0.28, 0.86, 1.66, 0.62, 1.9, c.m, CREAM);
    b.pair(0.89, 0.42, 1.1, 0.12, 0.42, 0.98, c.d).pair(0.89, 0.42, -1.1, 0.12, 0.42, 0.98, c.d).pair(0.95, 0.98, 0.62, 0.22, 0.16, 0.12, c.d);
    b.lamps(0.56, 0.57, 1.76, 1.77).add(0, 0.4, 1.78, 0.7, 0.2, 0.06, CREAM);
    // Fluchtgepäck auf dem Dach
    b.add(-0.2, 1.62, -0.42, 0.98, 0.36, 0.66, '#b4552f').add(-0.2, 1.62, -0.42, 0.14, 0.38, 0.69, '#ffd34d').add(0.52, 1.62, -0.42, 0.36, 0.24, 0.9, '#ff5d8f');
  } },
  familienkutsche: { wheels: [0.84, [1.45, -1.4]], build(b, c) {
    b.add(0, 0.34, 0, 1.86, 0.5, 4.3, c.m).add(0, 0.28, 0, 1.7, 0.2, 4.42, DARK).add(0, 0.84, 1.6, 1.7, 0.12, 0.95, c.l);
    b.cabin(-0.5, 0.84, 1.74, 0.62, 3, c.m, c.l).pair(0.86, 0.84, -0.6, 0.1, 0.62, 0.14, c.m);
    b.lamps(0.62, 0.54, 2.16, 2.16).pair(0.94, 0.5, 0, 0.05, 0.12, 4, '#c98a4b');
    b.pair(0.62, 1.6, -0.6, 0.08, 0.1, 2.2, DARK).add(0, 1.7, -0.7, 1.1, 0.34, 1.5, '#5f6fd0').add(0, 1.7, 0.2, 1.1, 0.24, 0.3, tint('#5f6fd0', 0.2));
  } },
  pritsche: { wheels: [0.88, [1.5, -1.45], 0.38], build(b, c) {
    b.add(0, 0.42, 0, 1.9, 0.44, 4.6, c.m).add(0, 0.34, 0, 1.74, 0.2, 4.72, DARK).add(0, 0.86, 1.75, 1.78, 0.2, 1, c.l);
    b.cabin(0.6, 0.86, 1.8, 0.66, 1.3, c.m, c.l);
    b.add(0, 0.86, -1.2, 1.6, 0.06, 2.1, '#8d5b37').pair(0.88, 0.86, -1.2, 0.12, 0.42, 2.2, c.m).add(0, 0.86, -2.24, 1.9, 0.42, 0.12, c.m);
    b.add(-0.35, 0.9, -1.5, 0.8, 0.6, 0.8, '#e0b84a').add(0.42, 0.9, -0.9, 0.6, 0.5, 0.7, '#c98a4b').lamps(0.64, 0.62, 2.3, 2.32);
  } },
  gelbeeile: { wheels: [0.84, [1.4, -1.35]], build(b, c) {
    b.add(0, 0.34, 0, 1.84, 0.48, 4.1, c.m).add(0, 0.28, 0, 1.7, 0.2, 4.24, DARK).add(0, 0.82, 1.4, 1.7, 0.1, 1.1, c.l).add(0, 0.82, -1.62, 1.7, 0.12, 0.8, c.m);
    b.cabin(-0.2, 0.82, 1.68, 0.58, 1.95, c.m, c.m);
    for (let i = 0; i < 9; i++) b.pair(0.93, i % 2 ? 0.56 : 0.66, -1.7 + i * 0.42, 0.05, 0.1, 0.42, DARK);
    b.add(0, 1.53, -0.2, 0.9, 0.3, 0.36, CREAM, { shade: 1 }).add(0, 1.6, -0.01, 0.62, 0.14, 0.05, DARK).lamps(0.6, 0.52, 2.06, 2.06);
  } },
  paketblitz: { wheels: [0.92, [1.6, -1.5], 0.36], build(b, c) {
    b.add(0, 0.38, 0, 2.02, 0.5, 4.7, c.m).add(0, 0.3, 0, 1.86, 0.2, 4.82, DARK);
    b.add(0, 0.88, -0.75, 2.02, 1.55, 3.15, c.l).add(0, 0.88, 1.35, 1.9, 0.9, 1.1, GLASS).add(0, 0.94, 1.92, 1.66, 0.7, 0.06, GLASS_LIGHT).add(0, 1.78, 1.35, 1.98, 0.16, 1.2, c.m);
    b.pair(1.02, 1.3, -0.75, 0.04, 0.36, 2.9, c.m).pair(1.03, 1.62, -0.5, 0.05, 0.5, 0.5, CREAM).pair(1.03, 1.4, -0.9, 0.05, 0.24, 0.9, CREAM); // Blitz
    b.add(0, 1, -2.35, 1.7, 1.3, 0.06, c.m).lamps(0.68, 0.6, 2.36, 2.38);
  } },
  donnerbolzen: { wheels: [0.9, [1.45, -1.35], 0.36], build(b, c) {
    b.add(0, 0.34, 0, 1.98, 0.42, 4.6, c.m).add(0, 0.26, 0, 1.82, 0.2, 4.72, DARK).add(0, 0.76, 1.35, 1.84, 0.12, 1.7, c.m);
    b.cabin(-0.55, 0.76, 1.72, 0.46, 1.8, c.d, c.d).add(0, 0.76, -1.8, 1.84, 0.12, 0.9, c.m);
    b.pair(0.3, 0.885, 1.35, 0.26, 0.02, 1.7, CREAM).pair(0.3, 1.355, -0.55, 0.26, 0.02, 1.86, CREAM).pair(0.3, 0.885, -1.8, 0.26, 0.02, 0.9, CREAM);
    b.add(0, 0.88, 1.2, 0.7, 0.24, 0.8, DARK).add(0, 1.12, 1.2, 0.5, 0.08, 0.5, '#c9c3d2').add(0, 0.9, -2.2, 1.9, 0.16, 0.24, c.d).pair(0.6, 0.24, -2.4, 0.2, 0.16, 0.2, '#c9c3d2');
    b.lamps(0.68, 0.52, 2.31, 2.31);
  } },
  duenenfloh: { wheels: [0.94, [1.25, -1.15], 0.46], build(b, c) {
    b.add(0, 0.46, 0.1, 1.2, 0.36, 3, c.m).add(0, 0.82, 1.1, 1.05, 0.16, 0.9, c.l).add(0, 0.82, 0.25, 1, 0.12, 0.5, DARK).pair(0.3, 0.82, -0.35, 0.42, 0.55, 0.3, '#5a3550');
    for (const z of [0.6, -0.75]) b.pair(0.58, 0.8, z, 0.1, 1, 0.1, CREAM);
    b.pair(0.58, 1.74, -0.08, 0.1, 0.1, 1.45, CREAM).add(0, 1.74, 0.6, 1.2, 0.1, 0.1, CREAM).add(0, 1.74, -0.75, 1.2, 0.1, 0.1, CREAM);
    b.add(0, 0.8, -1.15, 0.9, 0.5, 0.6, DARK).pair(0.3, 1.1, -1.35, 0.14, 0.4, 0.14, '#c9c3d2').pair(0.35, 1.84, 0.62, 0.24, 0.2, 0.12, LAMP, { shade: 1 });
    b.add(0, 0.5, 1.72, 1.3, 0.14, 0.14, CREAM).add(-0.62, 1.8, -0.75, 0.05, 1.1, 0.05, DARK).add(-0.62, 2.7, -0.95, 0.05, 0.3, 0.4, '#ff5d8f').lamps(0.4, 0.6, 1.62, 1.42, 0.7);
  } },
  flachmann: { wheels: [0.92, [1.4, -1.35], 0.35], build(b, c) {
    b.add(0, 0.28, 0, 2, 0.36, 4.3, c.m).add(0, 0.22, 0, 1.86, 0.16, 4.44, DARK).add(0, 0.64, 1.3, 1.7, 0.1, 1.3, c.l);
    b.cabin(-0.15, 0.64, 1.56, 0.36, 1.7, c.d, c.m).add(0, 0.64, -1.5, 1.86, 0.26, 1.1, c.m).add(0, 0.9, -1.45, 1.2, 0.06, 0.8, DARK);
    b.pair(0.99, 0.36, -0.7, 0.06, 0.2, 0.8, DARK).pair(0.8, 0.9, -2, 0.1, 0.26, 0.16, DARK).add(0, 1.14, -2.02, 1.96, 0.08, 0.42, c.d).lamps(0.7, 0.42, 2.16, 2.16);
  } },
  zitronenpfeil: { wheels: [0.95, [1.65, -1.45], 0.4], build(b, c) {
    b.add(0, 0.26, 0.2, 0.86, 0.36, 4.3, c.m).add(0, 0.3, 2.25, 0.5, 0.22, 0.7, c.l).add(0, 0.18, 2.5, 2, 0.1, 0.44, c.d).pair(1, 0.18, 2.5, 0.08, 0.34, 0.5, CREAM);
    b.pair(0.62, 0.26, -0.45, 0.5, 0.34, 1.9, c.m).pair(0.62, 0.32, 0.52, 0.42, 0.22, 0.06, DARK).add(0, 0.62, -0.95, 0.5, 0.46, 1.5, c.l).add(0, 0.62, 0.1, 0.6, 0.1, 0.9, DARK);
    b.add(0, 0.66, 0, 0.36, 0.36, 0.36, '#ff5d8f').add(0, 0.76, 0.17, 0.3, 0.12, 0.06, GLASS).pair(0.5, 0.6, -2.05, 0.08, 0.6, 0.3, DARK).add(0, 1.18, -2.1, 1.9, 0.1, 0.5, c.d).pair(0.95, 1, -2.1, 0.06, 0.34, 0.54, CREAM);
    b.add(0, 0.4, -2.1, 0.3, 0.16, 0.08, TAIL, { shade: 1 });
  } },
  linie13: { wheels: [1.1, [2.9, -2.5], 0.44], build(b, c) {
    b.add(0, 0.42, 0, 2.46, 1, 8.4, c.m).add(0, 0.34, 0, 2.3, 0.2, 8.54, DARK).add(0, 1.42, 0, 2.36, 0.82, 8.2, GLASS);
    for (let i = 0; i < 8; i++) b.pair(1.18, 1.42, -3.95 + i * 1.12, 0.12, 0.82, 0.16, c.m);
    b.add(0, 2.24, 0, 2.46, 0.26, 8.4, c.l).add(0, 1.5, 4.12, 2, 0.6, 0.08, GLASS_LIGHT).add(0, 2.2, 4.22, 1.5, 0.3, 0.08, DARK).add(0, 2.27, 4.27, 0.5, 0.17, 0.06, '#ffc933', { shade: 1 });
    b.pair(1.24, 0.8, 0, 0.05, 0.2, 8.2, CREAM).add(1.24, 0.6, 2.95, 0.06, 1.5, 0.95, GLASS_LIGHT).add(0, 2.5, -1.2, 1.4, 0.26, 1.6, CREAM).add(0, 2.5, 1.7, 1, 0.2, 1, CREAM).lamps(0.85, 0.62, 4.22, 4.22);
  } },
  muellmops: { wheels: [1.1, [2.1, -0.9, -2], 0.44], build(b, c) {
    b.add(0, 0.44, 0, 2.3, 0.4, 6.2, DARK).add(0, 0.84, 2.3, 2.4, 0.7, 1.6, c.m).cabin(2.25, 1.54, 2.36, 0.72, 1.5, c.m, c.l);
    b.add(0, 0.84, -0.6, 2.44, 1.7, 3.6, c.l).add(0, 2.54, -0.7, 2.1, 0.24, 3.1, c.m).add(0, 0.74, -2.7, 2.3, 1.6, 0.9, c.m).add(0, 0.9, -3.12, 1.8, 0.9, 0.16, DARK);
    b.pair(1.23, 1.3, -0.6, 0.05, 0.26, 3.4, CREAM).pair(0.72, 1, 3.1, 0.4, 0.4, 0.08, CREAM).pair(0.72, 1.08, 3.14, 0.2, 0.22, 0.06, DARK).add(0, 0.64, 3.12, 1, 0.16, 0.06, DARK); // Mops-Gesicht
    b.add(0, 2.4, 2.4, 0.6, 0.18, 0.3, '#ffb02e', { shade: 1 }).lamps(0.9, 0.58, 3.12, 3.18);
  } },
  loeschzug: { wheels: [1.08, [2.5, -1.4, -2.5], 0.44], build(b, c) {
    b.add(0, 0.44, 0, 2.36, 0.5, 7.4, c.d).add(0, 0.94, 2.6, 2.44, 0.5, 2, c.m).cabin(2.55, 1.44, 2.4, 0.76, 1.95, c.m, c.m);
    b.add(0, 0.94, -1.1, 2.4, 1.1, 5, c.m).pair(1.21, 1.1, -1.1, 0.05, 0.66, 4.4, '#c9c3d2').pair(1.23, 0.72, 0, 0.05, 0.16, 7.2, CREAM);
    b.pair(0.42, 2.24, -0.7, 0.12, 0.14, 5.8, CREAM).add(0, 2.04, -2.9, 1.4, 0.3, 0.9, DARK);
    for (let i = 0; i < 9; i++) b.add(0, 2.26, -3.3 + i * 0.64, 0.8, 0.09, 0.12, CREAM);
    b.add(-0.6, 2.33, 2.7, 0.5, 0.22, 0.34, '#38b6ff', { shade: 1 }).add(0.6, 2.33, 2.7, 0.5, 0.22, 0.34, '#38b6ff', { shade: 1 }).lamps(0.9, 0.66, 3.64, 3.72);
  } },
  stampfer: { wheels: [1.12, [1.45, -1.45], 0.86], build(b, c) {
    b.add(0, 0.9, 0, 0.8, 0.4, 3.6, DARK).add(0, 1.3, 0, 2, 0.5, 4.3, c.m).add(0, 1.8, 1.45, 1.86, 0.18, 1.2, c.l);
    b.cabin(0.1, 1.8, 1.86, 0.64, 1.5, c.m, c.l).pair(0.92, 1.8, -1.4, 0.14, 0.4, 1.6, c.m).add(0, 1.8, -2.1, 1.96, 0.4, 0.14, c.m).add(0, 1.8, -1.4, 1.6, 0.08, 1.4, DARK);
    b.pair(0.5, 2.6, 0.2, 0.3, 0.24, 0.2, LAMP, { shade: 1 }).pair(1.02, 1.38, 1.2, 0.05, 0.3, 0.5, '#ffc933').pair(1.02, 1.38, 0.6, 0.05, 0.2, 0.5, '#ff7a2f').lamps(0.7, 1.46, 2.16, 2.16);
  } },
  eiswagen: { wheels: [0.92, [1.5, -1.45], 0.36], build(b, c) {
    b.add(0, 0.38, 0, 2, 0.55, 4.5, c.m).add(0, 0.3, 0, 1.84, 0.2, 4.62, DARK).add(0, 0.93, -0.65, 2, 1.2, 2.9, CREAM).cabin(1.35, 0.93, 1.86, 0.7, 1.2, c.m, c.m);
    b.add(1, 1.3, -0.6, 0.06, 0.6, 1.7, GLASS).add(1.2, 1.9, -0.6, 0.5, 0.1, 1.9, c.m).add(-1, 1.2, -0.6, 0.05, 0.5, 1.6, c.l).add(0, 2.13, -0.65, 2.1, 0.12, 3, c.l);
    // Riesen-Eistüte auf dem Dach
    b.add(0, 2.25, -0.65, 0.42, 0.3, 0.42, '#d9954d').add(0, 2.55, -0.65, 0.7, 0.3, 0.7, '#e0a55c').add(0, 2.85, -0.65, 0.95, 0.5, 0.95, '#ff9fc0').add(0.1, 3.35, -0.6, 0.68, 0.36, 0.68, CREAM).add(0.1, 3.71, -0.6, 0.26, 0.24, 0.26, '#f0394d').lamps(0.66, 0.56, 2.26, 2.28);
  } },
  badewanne: { wheels: [0.8, [1.05, -1.05], 0.3], build(b, c) {
    b.add(0, 0.34, 0, 1.5, 0.3, 3, CREAM).add(0, 0.6, 0, 1.8, 0.5, 3.4, c.m).pair(0.86, 1.1, 0, 0.2, 0.16, 3.6, CREAM).add(0, 1.1, 1.72, 1.9, 0.16, 0.2, CREAM).add(0, 1.1, -1.72, 1.9, 0.3, 0.2, CREAM);
    b.add(0, 1.08, 0, 1.52, 0.08, 3.2, '#7fd8f0');
    for (const [x, z, s] of [[-0.4, 0.9, 0.5], [0.35, 1.1, 0.6], [0.1, 0.5, 0.42], [-0.5, -1.1, 0.55], [0.45, -1, 0.5], [0, -1.3, 0.6]]) b.add(x, 1.12, z, s, s * 0.7, s, '#ffffff');
    b.add(0, 1.1, 1.5, 0.16, 0.6, 0.16, '#c9c3d2').add(0, 1.62, 1.3, 0.14, 0.14, 0.5, '#c9c3d2').pair(0.24, 1.3, 1.52, 0.18, 0.12, 0.12, '#f0394d');
    b.add(0, 1.14, -0.3, 0.6, 0.42, 0.7, '#ffd34d').add(0, 1.5, -0.1, 0.42, 0.36, 0.42, '#ffd34d').add(0, 1.58, 0.16, 0.24, 0.12, 0.2, '#ff8a2a'); // Badeente
  } },
  toaster: { wheels: [0.86, [1.05, -1.05], 0.32], build(b, c) {
    b.add(0, 0.32, 0, 1.8, 0.24, 3.2, DARK).add(0, 0.56, 0, 1.9, 1.2, 3.1, c.m).add(0, 1.76, 0, 1.7, 0.14, 2.9, c.l).pair(0.96, 0.8, 0, 0.05, 0.7, 2.2, c.l);
    b.pair(0.4, 1.86, 0, 0.42, 0.06, 2.2, DARK).add(-0.4, 1.7, 0, 0.3, 0.8, 1.7, '#e0a35a').add(-0.4, 1.74, 0, 0.32, 0.7, 1.45, '#f6d79a').add(0.4, 1.7, -0.1, 0.3, 0.55, 1.7, '#e0a35a').add(0.4, 1.74, -0.1, 0.32, 0.46, 1.45, '#f6d79a');
    b.add(0, 1, 1.56, 1.3, 0.5, 0.06, GLASS).pair(0.3, 1.14, 1.6, 0.24, 0.24, 0.04, CREAM).add(1.02, 1.1, -1, 0.2, 0.16, 0.5, DARK).lamps(0.62, 0.66, 1.58, 1.58, 0.8);
  } },
  wurstmobil: { wheels: [0.88, [1.5, -1.5], 0.36], build(b, c) {
    b.add(0, 0.36, 0, 1.8, 0.3, 4, DARK).pair(0.7, 0.6, 0, 0.7, 0.62, 4.3, '#e8b063').pair(0.86, 0.8, 0, 0.4, 0.4, 4.5, '#f3c57f').add(0, 0.62, 0, 1, 0.3, 4.2, '#d99a4c');
    b.add(0, 0.92, 0, 0.92, 0.74, 5, c.m).add(0, 1.02, 0, 0.7, 0.54, 5.5, tint(c.m, -0.12)).add(0, 1.66, 0, 0.66, 0.1, 4.6, c.l);
    for (let i = 0; i < 9; i++) b.add(i % 2 ? 0.18 : -0.18, 1.74, -2 + i * 0.5, 0.42, 0.12, 0.42, '#ffc933'); // Senf
    b.add(0, 1.3, 1.5, 0.98, 0.42, 0.9, GLASS).lamps(0.72, 0.66, 2.24, 2.24, 0.9);
  } },
  rennsofa: { wheels: [0.92, [0.9, -0.9], 0.36], build(b, c) {
    b.add(0, 0.4, 0, 2.2, 0.36, 2.5, '#6f4528').add(0, 0.76, 0.15, 1.9, 0.42, 2.1, c.m).pair(0.48, 1.16, 0.3, 0.9, 0.2, 1.6, c.l).add(0, 0.76, -1.05, 2.3, 1.3, 0.5, c.m).pair(0.48, 1.2, -0.72, 0.86, 0.72, 0.24, c.l);
    b.pair(1.08, 0.76, 0.1, 0.36, 0.72, 2.3, c.d).add(-0.5, 1.36, -0.3, 0.6, 0.5, 0.2, '#ffc933').add(0.55, 1.36, 0.4, 0.4, 0.06, 0.5, CREAM);
    b.pair(0.7, 0.6, -1.5, 0.26, 0.26, 0.6, '#c9c3d2').pair(0.7, 0.64, -1.82, 0.18, 0.18, 0.06, '#ff8a2a', { shade: 1 }).lamps(0.8, 0.5, 1.28, 1.3, 0.8);
  } },
  goldesel: { wheels: [0.84, [1.15, -1.15], 0.34], build(b, c) {
    b.add(0, 0.34, 0, 1.5, 0.3, 3, DARK).add(0, 0.6, -0.2, 1.7, 0.95, 3, c.m).add(0, 1.55, -0.3, 1.2, 0.12, 1.4, '#f0394d').add(0, 1.6, -0.3, 0.8, 0.2, 0.9, '#a81f3c');
    b.add(0, 1.2, 1.35, 0.8, 1, 0.7, c.m).add(0, 1.9, 1.75, 0.86, 0.66, 1.2, c.l).add(0, 1.86, 2.36, 0.8, 0.46, 0.2, CREAM).pair(0.2, 2, 2.47, 0.12, 0.12, 0.04, DARK).pair(0.44, 2.24, 1.9, 0.06, 0.2, 0.2, DARK);
    b.pair(0.26, 2.5, 1.35, 0.2, 0.8, 0.26, c.m).pair(0.26, 2.6, 1.47, 0.1, 0.5, 0.06, '#ff9fc0').add(0, 1.6, 0.95, 0.24, 0.9, 0.3, DARK);
    b.pair(0.9, 0.8, -0.4, 0.4, 0.6, 0.9, '#8d5b37').pair(0.9, 1.4, -0.4, 0.3, 0.16, 0.7, '#ffe05c', { shade: 1 }).add(0, 1.1, -1.8, 0.16, 0.16, 0.4, c.m).add(0, 0.8, -1.95, 0.26, 0.4, 0.2, DARK).lamps(0.5, 0.7, 1.32, 1.72, 0.8);
  } },
  schneeflitzer: { wheels: [0.72, [1.2, -0.9], 0.24], skids: true, build(b, c) {
    b.pair(0.72, 0.06, 1.2, 0.34, 0.12, 1.7, CREAM).pair(0.72, 0.14, 2.1, 0.34, 0.22, 0.2, CREAM).pair(0.62, 0.18, 1.2, 0.12, 0.5, 0.16, DARK).add(0, 0.06, -0.9, 0.9, 0.46, 2.1, TYRE).add(0, 0.14, -0.9, 0.96, 0.24, 1.7, RIM);
    b.add(0, 0.5, 0, 1.2, 0.4, 3.3, c.m).add(0, 0.9, 0.95, 1.1, 0.34, 1.2, c.l).add(0, 1.24, 0.7, 0.96, 0.42, 0.1, GLASS_LIGHT, { rx: -0.35 }).add(0, 0.9, -0.7, 0.7, 0.3, 1.6, '#5a3550').add(0, 0.9, -1.55, 0.8, 0.5, 0.2, c.d);
    b.pair(0.42, 1.2, 0.5, 0.4, 0.08, 0.08, DARK).lamps(0.3, 0.74, 1.66, 1.67, 0.9);
  } },

  // Verfolger: eigene Farben, keine Schriftzüge
  streife: { wheels: [0.84, [1.34, -1.34]], lamps: [1.56, 0.1, 0.38], build(b) {
    const m = '#4b2f8f', w = '#fdf6e6';
    b.add(0, 0.36, 0, 1.84, 0.46, 4.1, m).add(0, 0.28, 0, 1.7, 0.2, 4.24, DARK).add(0, 0.82, 1.42, 1.72, 0.1, 1.1, m).add(0, 0.82, -1.62, 1.72, 0.12, 0.8, m);
    b.cabin(-0.2, 0.82, 1.66, 0.56, 1.9, w, w).pair(0.93, 0.5, -0.12, 0.06, 0.34, 1.7, w).pair(0.94, 0.46, 0, 0.06, 0.1, 3.9, '#d8f24a');
    b.lamps(0.64, 0.55, 2.05, 2.05).add(0, 0.3, 2.2, 1.3, 0.42, 0.14, '#35206b').add(0, 1.5, 0.1, 1.36, 0.08, 0.34, DARK);
  } },
  mannschaft: { wheels: [1.02, [1.8, -1.7], 0.42], lamps: [2.52, 1.2, 0.55], build(b) {
    const m = '#35206b', l = '#4b2f8f', w = '#fdf6e6';
    b.add(0, 0.46, 0, 2.24, 0.6, 5.5, m).add(0, 0.36, 0, 2.08, 0.2, 5.6, DARK).add(0, 1.06, -0.85, 2.24, 1.36, 3.7, l).add(0, 1.06, 1.75, 2.1, 0.86, 1.4, GLASS).add(0, 1.12, 2.46, 1.8, 0.62, 0.06, GLASS_LIGHT).add(0, 1.92, 1.75, 2.24, 0.5, 1.5, l);
    for (const z of [-2.1, -1.2, -0.3]) b.pair(1.13, 1.6, z, 0.05, 0.4, 0.6, GLASS);
    b.pair(1.14, 0.96, 0, 0.05, 0.16, 5.4, '#d8f24a').pair(1.14, 1.2, -0.85, 0.04, 0.24, 3.5, w).add(0, 0.4, 2.92, 2.3, 0.7, 0.2, DARK).pair(0.7, 1, 2.92, 0.16, 0.5, 0.16, DARK).add(0, 2.44, 1.2, 1.9, 0.1, 0.4, DARK).lamps(0.8, 0.66, 2.78, 2.78);
  } },
  gelaende: { wheels: [0.98, [1.4, -1.4], 0.48], lamps: [2.02, -0.2, 0.42], build(b) {
    const m = '#6f7d3c', l = '#8b9a4e', d = '#4c5729';
    b.add(0, 0.54, 0, 2.06, 0.52, 4.2, m).add(0, 0.42, 0, 1.8, 0.2, 4.3, DARK).add(0, 1.06, 1.35, 1.9, 0.2, 1.3, l).cabin(-0.35, 1.06, 1.94, 0.68, 2.1, m, l).add(0, 1.06, -1.75, 1.9, 0.3, 0.7, m);
    b.add(0, 0.9, -2.2, 0.86, 0.86, 0.3, TYRE).add(0, 1.18, -2.36, 0.34, 0.34, 0.06, RIM).add(0, 0.5, 2.24, 2.1, 0.5, 0.2, d).pair(0.5, 0.96, 2.26, 0.14, 0.4, 0.14, d).pair(1.04, 0.7, 0, 0.05, 0.2, 1, '#fdf6e6').add(0, 1.9, -0.2, 1.4, 0.1, 0.4, DARK).lamps(0.72, 0.74, 2.14, 2.14);
  } },
  panzer: { wheels: [0, []], turret: true, build(b) {
    const m = '#6f7d3c', l = '#8b9a4e', d = '#4c5729';
    b.pair(1.3, 0.1, 0, 0.84, 0.95, 5.9, TYRE).pair(1.3, 0.28, 0, 0.86, 0.6, 6.2, '#4a4158');
    for (let i = 0; i < 5; i++) b.pair(1.75, 0.32, -2.1 + i * 1.05, 0.06, 0.6, 0.6, d);
    b.add(0, 0.55, 0, 2.2, 0.8, 5.6, m).add(0, 1.05, 0, 3.4, 0.3, 5.2, l).add(0, 0.75, 2.85, 2, 0.5, 0.3, d).lamps(1.1, 0.9, 2.76, 2.7);
  } },
};
const TURRET = (b) => {
  const m = '#6f7d3c', l = '#8b9a4e', d = '#4c5729';
  b.disc(0, 0, 0, 1.25, 0.7, m).disc(0, 0.7, 0, 0.9, 0.18, l).add(0, 0.2, 2.2, 0.34, 0.34, 2.8, d).add(0, 0.12, 3.6, 0.5, 0.5, 0.5, DARK).add(0.4, 0.88, -0.2, 0.6, 0.2, 0.6, d).add(-0.7, 0.8, -0.7, 0.06, 1.2, 0.06, DARK);
};

const shared = new Map();
const once = (key, make) => {
  if (!shared.has(key)) shared.set(key, make());
  return shared.get(key);
};
const solid = (key, draw) => once(key, () => {
  const b = new Kit();
  draw(b);
  return b.geometry();
});

const palette = (paint) => ({ m: paint, l: tint(paint, 0.16), d: tint(paint, -0.25) });
const plain = (color) => new THREE.MeshBasicMaterial({ color });
const lamp = { a: plain('#ff2f4f'), b: plain('#2f8bff'), aOff: plain('#7a2036'), bOff: plain('#1f3f86') };
const burnt = new THREE.MeshLambertMaterial({ vertexColors: true, color: '#4a4048' });
const shadowy = new THREE.MeshLambertMaterial({ color: '#1d1229' }); // gesperrte Fahrzeuge und Figuren
burnt.shadowSide = shadowy.shadowSide = THREE.FrontSide;

const mesh = (geometry, material = blockMaterial, shadow = false) => {
  const m = new THREE.Mesh(geometry, material);
  m.castShadow = shadow;
  return m;
};

/**
 * Baut ein Fahrzeug. simple: Räder fest an der Karosserie, für geparkte Autos und Verkehr.
 * Liefert { root, body, wheels, turret, flash(t, jammed), paint(material) }
 */
export function makeCar(kind, { paint = VEHICLES[kind].paint || '#ffffff', simple = false } = {}) {
  const shape = SHAPES[kind], [track, axles, r = 0.33] = shape.wheels;
  const root = new THREE.Group();
  const body = mesh(solid(`${kind}${paint}${simple}`, (b) => {
    shape.build(b, palette(paint));
    if (simple && !shape.skids) for (const z of axles) for (const s of [-1, 1]) b.wheel(s * track, r, z, r);
  }), blockMaterial, true);
  root.add(body);
  const wheels = [];
  if (!simple && !shape.skids) {
    for (const z of axles) {
      for (const s of [-1, 1]) {
        const w = mesh(solid(`wheel${r}`, (b) => b.wheel(0, 0, 0, r)), blockMaterial, r > 0.6);
        w.position.set(s * track, r, z);
        w.rotation.order = 'YXZ';
        w.userData.front = z > 0;
        root.add(w);
        wheels.push(w);
      }
    }
  }
  let a, b, turret;
  if (shape.lamps) {
    const [y, z, x] = shape.lamps;
    a = mesh(solid(`${kind}a`, (k) => k.add(-x, y, z, x * 1.45, 0.24, 0.32, '#fff', { shade: 1 })), lamp.a);
    b = mesh(solid(`${kind}b`, (k) => k.add(x, y, z, x * 1.45, 0.24, 0.32, '#fff', { shade: 1 })), lamp.bOff);
    body.add(a, b);
  }
  if (shape.turret) {
    turret = mesh(solid('turret', TURRET), blockMaterial, true);
    turret.position.set(0, 1.35, -0.3);
    body.add(turret);
  }
  return {
    kind, root, body, wheels, turret, radius: r, roll: 0, pitch: 0, spin: 0,
    flash(t, off) {
      if (!a) return;
      const on = (t * 3.2) % 1 < 0.5;
      a.material = on && !off ? lamp.a : lamp.aOff;
      b.material = on || off ? lamp.bOff : lamp.b;
    },
    cover(dark) {
      const m = dark === 'burnt' ? burnt : dark ? shadowy : blockMaterial;
      for (const w of [body, turret, ...wheels]) if (w) w.material = m;
      if (dark && a) (a.material = lamp.aOff), (b.material = lamp.bOff);
    },
  };
}

// ---------------------------------------------------------------- In der Luft
export function makeHeli(armed) {
  const root = new THREE.Group();
  const body = mesh(solid(`heli${armed}`, (b) => {
    const m = armed ? '#5a6632' : '#4b2f8f', l = armed ? '#8b9a4e' : '#fdf6e6', d = armed ? '#3d4622' : '#35206b';
    b.add(0, 0, 0.3, 2, 1.7, 3.4, m).add(0, 0.25, 2, 1.7, 1.15, 0.9, GLASS).add(0, 0.6, 2.1, 1.3, 0.6, 0.8, GLASS_LIGHT).add(0, 1.7, 0.2, 1.3, 0.4, 2, d);
    b.add(0, 0.9, -3, 0.6, 0.6, 3.6, m).add(0, 0.9, -4.6, 0.3, 1.6, 0.8, l).add(0, 1.2, -4.4, 1.8, 0.14, 0.6, d).pair(1.02, 0.7, 0.2, 0.06, 0.24, 3, armed ? '#ffb02e' : '#d8f24a');
    b.pair(0.95, -0.55, 0.3, 0.16, 0.14, 3.4, DARK).pair(0.95, -0.45, 1.1, 0.1, 0.5, 0.1, DARK).pair(0.95, -0.45, -0.6, 0.1, 0.5, 0.1, DARK).add(0, 2.1, 0.2, 0.3, 0.4, 0.3, DARK);
    if (armed) b.pair(1.5, 0.2, 0.2, 1.1, 0.16, 0.8, d).pair(1.8, -0.2, 0.3, 0.5, 0.5, 1.5, DARK).pair(1.8, -0.1, 1.1, 0.3, 0.3, 0.12, '#ff4f3a', { shade: 1 });
    else b.add(0, -0.2, 1.4, 0.5, 0.3, 0.5, LAMP, { shade: 1 });
  }), blockMaterial, true);
  const rotor = mesh(solid('rotor', (b) => b.add(0, 0, 0, 8.4, 0.08, 0.4, DARK).add(0, 0, 0, 0.4, 0.08, 8.4, DARK).pair(3.9, 0.01, 0, 0.5, 0.08, 0.42, '#ffc933')), blockMaterial, true);
  rotor.position.set(0, 2.5, 0.2);
  root.add(body, rotor);
  root.scale.setScalar(1.15);
  return { root, body, rotor };
}

export function makeUfo() {
  const root = new THREE.Group();
  const body = mesh(solid('ufo', (b) => {
    b.disc(0, 0, 0, 1.6, 0.3, '#6a5a86').disc(0, 0.3, 0, 3.4, 0.3, '#b9b0cf').disc(0, 0.6, 0, 2.7, 0.35, '#d9d2ea').disc(0, 0.95, 0, 1.5, 0.5, '#7ff0c4').disc(0, 1.45, 0, 1, 0.4, '#b6ffe2');
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      b.add(Math.sin(a) * 3, 0.5, Math.cos(a) * 3, 0.42, 0.24, 0.42, i % 2 ? '#7dff6b' : '#ff6bd0', { shade: 1 });
    }
  }), blockMaterial, true);
  root.add(body);
  return { root, body };
}

// ---------------------------------------------------------------- Figuren
const HATS = {
  kappe: (b, c) => b.add(0, 1.86, 0, 0.56, 0.16, 0.56, c).add(0, 1.84, 0.38, 0.5, 0.07, 0.3, c),
  dutt: (b, c) => b.add(0, 1.74, -0.06, 0.58, 0.2, 0.52, c).add(0, 1.94, -0.12, 0.28, 0.22, 0.28, c).pair(0.29, 1.4, -0.06, 0.06, 0.4, 0.44, c),
  helm: (b, c) => b.add(0, 1.32, -0.02, 0.72, 0.72, 0.68, c).add(0, 1.44, 0.33, 0.52, 0.36, 0.06, '#26324f').add(0.1, 1.6, 0.37, 0.2, 0.1, 0.03, '#8fd0ff'),
  koch: (b, c) => b.add(0, 1.84, 0, 0.5, 0.22, 0.5, c).add(0, 2.06, 0, 0.7, 0.3, 0.7, c),
  huhn: (b, c) => b.add(0, 1.34, 0, 0.66, 0.66, 0.62, c).add(0, 1.98, 0.02, 0.14, 0.22, 0.4, '#f0394d').add(0, 1.48, 0.38, 0.22, 0.14, 0.24, '#ff9a2a').pair(0.18, 1.66, 0.32, 0.1, 0.12, 0.04, '#2a2433'),
  robo: (b, c) => b.add(0, 1.34, 0, 0.62, 0.58, 0.56, c).add(0, 1.5, 0.29, 0.48, 0.2, 0.04, '#26324f').pair(0.13, 1.55, 0.32, 0.1, 0.1, 0.03, '#7dffda', { shade: 1 }).add(0, 1.92, 0, 0.08, 0.3, 0.08, '#c9c3d2').add(0, 2.2, 0, 0.18, 0.18, 0.18, '#f0394d', { shade: 1 }),
  taucher: (b, c) => b.add(0, 1.78, 0, 0.6, 0.14, 0.56, c).add(0, 1.5, 0.3, 0.52, 0.24, 0.08, '#8fd0ff').add(0.36, 1.4, 0.1, 0.08, 0.7, 0.08, '#ff9a2a').add(0, 0.8, -0.32, 0.44, 0.56, 0.24, '#ffc933'),
  haare: (b, c) => b.add(0, 1.76, -0.04, 0.6, 0.18, 0.56, c).add(0, 1.44, -0.27, 0.6, 0.42, 0.1, c),
  zylinder: (b, c) => b.add(0, 1.84, 0, 0.8, 0.08, 0.8, c).add(0, 1.92, 0, 0.52, 0.5, 0.52, c).add(0, 1.94, 0, 0.54, 0.12, 0.54, '#f0394d'),
};

/** look: { skin, top, legs, hat: [Art, Farbe], extra } */
export function makeFigure(look, scale = 1.4) {
  const id = JSON.stringify(look);
  const root = new THREE.Group(), tilt = new THREE.Group();
  const body = mesh(solid(`${id}body`, (b) => {
    b.add(0, 0.68, 0, 0.62, 0.62, 0.38, look.top).add(0, 0.66, 0, 0.64, 0.1, 0.4, look.belt || tint(look.top, -0.3)).add(0, 1.32, 0, 0.52, 0.5, 0.48, look.skin).pair(0.13, 1.56, 0.24, 0.08, 0.1, 0.03, '#2a2433').add(0, 1.42, 0.24, 0.18, 0.05, 0.03, '#a8443f');
    if (look.stripe) b.add(0, 0.96, 0, 0.64, 0.1, 0.4, look.stripe);
    HATS[look.hat[0]](b, look.hat[1]);
  }), blockMaterial, true);
  tilt.add(body);
  const limb = (x, y, w, h, color, tip) => {
    const m = mesh(solid(`limb${w}${h}${color}${tip}`, (b) => b.add(0, -h, 0, w, h, w, color).add(0, -h, 0.04, w + 0.02, 0.15, w + 0.1, tip)));
    m.position.set(x, y, 0);
    tilt.add(m);
    return m;
  };
  const legs = [limb(-0.16, 0.7, 0.24, 0.7, look.legs, '#2a2433'), limb(0.16, 0.7, 0.24, 0.7, look.legs, '#2a2433')];
  const arms = [limb(-0.41, 1.26, 0.18, 0.56, look.top, look.skin), limb(0.41, 1.26, 0.18, 0.56, look.top, look.skin)];
  root.add(tilt);
  root.scale.setScalar(scale);
  return {
    root, tilt, body,
    /** mode: 'lauf', 'steh', 'schwimm', 'benommen' */
    pose(mode, t, speed = 1) {
      const swing = mode === 'lauf' ? Math.sin(t * 15) * 0.95 * speed : mode === 'schwimm' ? Math.sin(t * 9) * 0.5 : 0;
      legs[0].rotation.x = swing;
      legs[1].rotation.x = -swing;
      const up = mode === 'schwimm' ? -2.6 : 0;
      arms[0].rotation.x = up - swing;
      arms[1].rotation.x = up + swing;
      arms[0].rotation.z = mode === 'benommen' ? -1 : 0;
      arms[1].rotation.z = mode === 'benommen' ? 1 : 0;
      tilt.rotation.x = mode === 'schwimm' ? 1.1 : mode === 'lauf' ? 0.16 : mode === 'benommen' ? -Math.PI / 2 : 0;
      tilt.position.y = mode === 'schwimm' ? -0.75 : mode === 'benommen' ? 0.2 : Math.abs(swing) * 0.12;
    },
    cover(dark) {
      for (const m of [body, ...legs, ...arms]) m.material = dark ? shadowy : blockMaterial;
    },
  };
}

/** Pfeil, der den Spieler hinter Gebäuden zeigt */
export function makeArrow() {
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, depthTest: false, transparent: true, emissive: '#c0392b', emissiveIntensity: 0.25 });
  const m = mesh(solid('arrow', (b) => {
    const o = { shade: 1 }, c = '#fff6dc';
    b.add(0, 1.6, 0, 0.7, 1.3, 0.7, c, o).add(0, 1, 0, 1.9, 0.62, 1.9, c, o).add(0, 0.4, 0, 1.2, 0.62, 1.2, c, o).add(0, 0, 0, 0.5, 0.42, 0.5, c, o);
  }), mat);
  m.renderOrder = 10;
  m.visible = false;
  return m;
}

/** Einzelnes Teil aus Quadern, zum Beispiel für Sperren, Power-ups und Geschosse */
export const makePart = (key, draw, shadow = true) => mesh(solid(key, draw), blockMaterial, shadow);
