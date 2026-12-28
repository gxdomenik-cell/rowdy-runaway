// Klötzchen-Modelle. Alles entsteht hier im Code aus Quadern.
import * as THREE from '../vendor/three.module.js';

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

const GLASS = '#26324f', GLASS_LIGHT = '#5b86a8', TYRE = '#2a2433', RIM = '#e9e2d2', DARK = '#3a3145';

// ---------------------------------------------------------------- Autos
// Nase zeigt nach +z. Die Räder gehören nicht zur Karosserie, damit sie am Boden bleiben.

function knubbelBody() {
  const b = new Blocks();
  const main = '#12bfd1', light = '#4fdce6', deep = '#0a93a8', cream = '#fff1cf';
  const o = { bottom: true };
  b.box(0, 0.34, 0, 1.78, 0.52, 3.5, main, o);            // Wanne
  b.box(0, 0.28, 0, 1.62, 0.2, 3.62, DARK, o);            // Unterboden und Stoßstangen
  b.box(0, 0.86, 1.2, 1.6, 0.16, 1.0, light, o);          // runde Haube, in Stufen
  b.box(0, 0.86, -1.42, 1.6, 0.12, 0.6, main, o);
  b.box(0, 0.86, -0.28, 1.62, 0.62, 1.86, GLASS, o);      // Fensterband
  b.box(0, 0.86, 0.66, 1.36, 0.5, 0.06, GLASS_LIGHT, o);  // heller Streifen in der Scheibe
  for (const x of [-0.76, 0.76]) {
    b.box(x, 0.86, 0.6, 0.12, 0.64, 0.12, main, o);
    b.box(x, 0.86, -0.3, 0.13, 0.64, 0.14, main, o);
    b.box(x, 0.86, -1.18, 0.12, 0.64, 0.16, main, o);
    b.box(x * 1.17, 0.42, 1.1, 0.12, 0.42, 0.98, deep, o);  // Kotflügel
    b.box(x * 1.17, 0.42, -1.1, 0.12, 0.42, 0.98, deep, o);
    b.box(x * 1.24, 0.98, 0.62, 0.22, 0.16, 0.12, deep, o); // Spiegel
    b.box(x * 0.72, 0.56, 1.76, 0.36, 0.26, 0.08, '#fff7c9', { bottom: true, shade: 1 }); // Scheinwerfer
    b.box(x * 0.8, 0.58, -1.77, 0.3, 0.2, 0.06, '#ff3b4e', { bottom: true, shade: 1 });   // Rücklichter
  }
  b.box(0, 1.48, -0.28, 1.66, 0.14, 1.9, cream, o);       // helles Dach
  b.box(0, 0.4, 1.78, 0.7, 0.2, 0.06, cream, o);          // Grinse-Grill
  // Fluchtgepäck auf dem Dach
  b.box(-0.2, 1.62, -0.42, 0.98, 0.36, 0.66, '#b4552f', o);
  b.box(-0.2, 1.62, -0.42, 0.14, 0.38, 0.69, '#ffd34d', o);
  b.box(0.52, 1.62, -0.42, 0.36, 0.24, 0.9, '#ff5d8f', o);
  return b.geometry();
}

function patrolBody() {
  const b = new Blocks();
  const main = '#4b2f8f', deep = '#35206b', white = '#fdf6e6', stripe = '#d8f24a';
  const o = { bottom: true };
  b.box(0, 0.36, 0, 1.84, 0.46, 4.1, main, o);
  b.box(0, 0.28, 0, 1.7, 0.2, 4.24, DARK, o);
  b.box(0, 0.82, 1.42, 1.72, 0.1, 1.1, main, o);
  b.box(0, 0.82, -1.62, 1.72, 0.12, 0.8, main, o);
  b.box(0, 0.82, -0.2, 1.62, 0.56, 1.9, GLASS, o);
  b.box(0, 0.86, 0.76, 1.34, 0.44, 0.06, GLASS_LIGHT, o);
  for (const x of [-1, 1]) {
    b.box(x * 0.93, 0.5, -0.12, 0.06, 0.34, 1.7, white, o);   // helle Türen
    b.box(x * 0.94, 0.46, 0, 0.06, 0.1, 3.9, stripe, o);      // Leuchtstreifen
    b.box(x * 0.78, 0.82, 0.72, 0.1, 0.58, 0.1, white, o);
    b.box(x * 0.78, 0.82, -1.1, 0.1, 0.58, 0.14, white, o);
    b.box(x * 0.62, 0.54, 2.05, 0.38, 0.18, 0.06, '#fffbe0', { bottom: true, shade: 1 });
    b.box(x * 0.66, 0.56, -2.05, 0.34, 0.16, 0.06, '#ff3b4e', { bottom: true, shade: 1 });
  }
  b.box(0, 1.38, -0.2, 1.66, 0.12, 1.94, white, o);
  b.box(0, 0.3, 2.2, 1.3, 0.42, 0.14, deep, o);               // Rammbügel
  b.box(0, 1.5, 0.1, 1.36, 0.08, 0.34, DARK, o);              // Sockel für das Blaulicht
  return b.geometry();
}

function lightGeometry(x, color) {
  const b = new Blocks();
  b.box(x, 1.56, 0.1, 0.56, 0.24, 0.32, color, { bottom: true, shade: 1 });
  return b.geometry();
}

// Zwei gekreuzte Quader wirken beim Drehen rund.
function wheelGeometry() {
  const b = new Blocks();
  b.box(0, -0.33, 0, 0.3, 0.66, 0.54, TYRE, { bottom: true, shade: 1 });
  b.box(0, -0.27, 0, 0.298, 0.54, 0.66, TYRE, { bottom: true, shade: 1 });
  b.box(0, -0.15, 0, 0.33, 0.3, 0.3, RIM, { bottom: true, shade: 1 });
  return b.geometry();
}

const SHAPES = {
  knubbel: { body: knubbelBody, track: 0.82, front: 1.14, rear: -1.14 },
  streife: { body: patrolBody, track: 0.84, front: 1.34, rear: -1.34, lights: true },
};
const shared = {};
const once = (key, make) => (shared[key] ??= make());

const lampOn = {
  a: new THREE.MeshBasicMaterial({ color: '#ff2f4f' }),
  b: new THREE.MeshBasicMaterial({ color: '#2f8bff' }),
  aOff: new THREE.MeshBasicMaterial({ color: '#7a2036' }),
  bOff: new THREE.MeshBasicMaterial({ color: '#1f3f86' }),
};
const burnt = new THREE.MeshLambertMaterial({ vertexColors: true, color: '#4a4048' });
burnt.shadowSide = THREE.FrontSide;

/** Baut ein Auto: { root, body, wheels, flash(t), burn() } */
export function makeCar(kind) {
  const shape = SHAPES[kind];
  const root = new THREE.Group();
  const body = new THREE.Mesh(once(kind, shape.body), blockMaterial);
  body.castShadow = true;
  root.add(body);
  const wheels = [];
  for (const z of [shape.front, shape.rear]) {
    for (const x of [-shape.track, shape.track]) {
      const w = new THREE.Mesh(once('wheel', wheelGeometry), blockMaterial);
      w.position.set(x, 0.33, z);
      w.rotation.order = 'YXZ';
      root.add(w);
      wheels.push(w);
    }
  }
  let lampA, lampB;
  if (shape.lights) {
    lampA = new THREE.Mesh(once('lampA', () => lightGeometry(-0.38, '#fff')), lampOn.a);
    lampB = new THREE.Mesh(once('lampB', () => lightGeometry(0.38, '#fff')), lampOn.bOff);
    body.add(lampA, lampB);
  }
  return {
    root, body, wheels,
    flash(t) {
      if (!lampA) return;
      const on = t * 3.2 % 1 < 0.5;
      lampA.material = on ? lampOn.a : lampOn.aOff;
      lampB.material = on ? lampOn.bOff : lampOn.b;
    },
    burn() {
      body.material = burnt;
      for (const w of wheels) w.material = burnt;
      if (lampA) lampA.material = lampOn.aOff;
      if (lampB) lampB.material = lampOn.bOff;
    },
  };
}

/** Pfeil, der den Spieler hinter Gebäuden zeigt */
export function makeArrow() {
  const b = new Blocks();
  const o = { bottom: true, shade: 1 };
  const c = '#fff6dc';
  b.box(0, 1.6, 0, 0.7, 1.3, 0.7, c, o);
  b.box(0, 1.0, 0, 1.9, 0.62, 1.9, c, o);
  b.box(0, 0.4, 0, 1.2, 0.62, 1.2, c, o);
  b.box(0, 0, 0, 0.5, 0.42, 0.5, c, o);
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, depthTest: false, transparent: true, emissive: '#c0392b', emissiveIntensity: 0.25 });
  const mesh = new THREE.Mesh(b.geometry(), mat);
  mesh.renderOrder = 10;
  mesh.visible = false;
  return mesh;
}

// ---------------------------------------------------------------- Wüste
// Jede Funktion zeichnet in den Kachel-Sammler und liefert die festen Körper dazu.

export const DESERT = {
  sand: ['#e79f4c', '#efad59', '#f4ba69'],
  sandDark: '#d98d40',
  dust: ['#ffe3b0', '#f9d194', '#fff0cd'],
  track: '#b06f34',
  road: '#5b5470', roadEdge: '#4d4762', shoulder: '#d9954d', line: '#ffe6ae',
};
const ROCK = ['#b9502f', '#cc6238', '#d9764a', '#a34227'];

/** Felsen aus Schichten. size: 1 klein bis 3 groß */
export function rock(b, x, z, size, rand) {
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
      b.box((rand() - 0.5) * 0.3 * size * (1 - k + 0.3), y, (rand() - 0.5) * 0.3 * size * (1 - k + 0.3), w * k, h, d * k, ROCK[(n + i) % ROCK.length]);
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
export function fence(b, x, z, ry) {
  b.place(x, z, ry);
  b.box(-1.35, 0, 0, 0.22, 1.25, 0.22, '#8a5a34');
  b.box(1.35, 0, 0, 0.22, 1.25, 0.22, '#8a5a34');
  b.box(0, 0.42, 0, 3, 0.18, 0.1, '#b57a48', { bottom: true });
  b.box(0, 0.86, 0, 3, 0.18, 0.1, '#b57a48', { bottom: true });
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
export function cabin(b, x, z, ry, rand) {
  const wall = ['#2aa39f', '#e8d3a6', '#c65f43', '#8b6fb0'][Math.floor(rand() * 4)];
  const roof = wall === '#c65f43' ? '#5b4a6b' : '#c8412f';
  const w = 8 + rand() * 2.5, d = 6 + rand() * 1.4, h = 3;
  const wood = '#8d5b37';
  b.place(x, z, ry);
  b.box(0, 0, 0.7, w + 0.5, 0.3, d + 2, wood);                         // Veranda
  b.box(0, 0.3, 0, w, h, d, wall);
  for (let i = 1; i < 4; i++) b.box(0, 0.3 + i * 0.76, 0, w + 0.06, 0.08, d + 0.06, wood, { bottom: true, shade: 1 });
  const steps = 4;
  for (let i = 0; i < steps; i++) {                                    // Treppendach
    b.box(0, 0.3 + h + i * 0.46, 0, w + 0.9 - i * 0.12, 0.48, (d + 1.2) * (1 - i / (steps + 0.4)), i % 2 ? roof : '#a93426', { bottom: i === 0 });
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
