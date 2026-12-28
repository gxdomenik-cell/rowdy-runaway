// Staub, Rauch, Trümmer, Explosionen und Reifenspuren. Alles sind Würfel in festen Vorräten.
import * as THREE from '../vendor/three.module.js';
import { EFFECTS } from './config.js';
import { rgb } from './models.js';
import { DUST, TRACK } from './biomes.js';

const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (list) => list[Math.floor(Math.random() * list.length)];

const dust = Object.fromEntries(Object.entries(DUST).map(([k, c]) => [k, c.map(rgb)]));
const track = Object.fromEntries(Object.entries(TRACK).map(([k, c]) => [k, rgb(c)]));

/** Fester Vorrat fliegender Würfel */
class Cubes {
  constructor(scene, max, shadow) {
    this.max = max;
    this.list = [];
    this.spare = [];
    const mat = new THREE.MeshLambertMaterial();
    mat.shadowSide = THREE.FrontSide;
    this.mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mat, max);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3);
    this.mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = shadow;
    this.mesh.count = 0;
    scene.add(this.mesh);
  }

  add(p) {
    const c = this.list.length < this.max ? this.spare.pop() || {} : null;
    if (!c) return;
    c.age = 0;
    c.life = p.life;
    c.x = p.x; c.y = p.y; c.z = p.z;
    c.vx = p.vx || 0; c.vy = p.vy || 0; c.vz = p.vz || 0;
    c.w = p.w; c.h = p.h ?? p.w; c.d = p.d ?? p.w;
    c.grow = p.grow || 0;        // so lange wächst der Würfel, danach schrumpft er
    c.gravity = p.gravity || 0;
    c.drag = p.drag || 0;
    c.ry = p.ry || 0; c.rx = 0;
    c.sy = p.sy || 0; c.sx = p.sx || 0;
    c.color = p.color;
    c.to = p.to || p.color;
    this.list.push(c);
  }

  clear() {
    this.spare.push(...this.list);
    this.list.length = 0;
    this.mesh.count = 0;
  }

  update(dt) {
    const m = this.mesh.instanceMatrix.array, col = this.mesh.instanceColor.array, list = this.list;
    let n = 0;
    for (let i = 0; i < list.length; i++) {
      const c = list[i];
      c.age += dt;
      if (c.age >= c.life) {
        this.spare.push(c);
        continue;
      }
      const drag = Math.exp(-c.drag * dt);
      c.vx *= drag;
      c.vz *= drag;
      c.vy = c.vy * drag - c.gravity * dt;
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.z += c.vz * dt;
      c.ry += c.sy * dt;
      c.rx += c.sx * dt;
      const t = c.age / c.life;
      const s = c.grow ? (t < c.grow ? 0.35 + 0.65 * (t / c.grow) : 1 - ((t - c.grow) / (1 - c.grow)) ** 1.6) : t < 0.75 ? 1 : (1 - t) * 4;
      if (c.gravity && c.y < (c.h * s) / 2) {
        c.y = (c.h * s) / 2;
        if (c.vy < -2) {
          c.vy *= -0.42;
          c.vx *= 0.7;
          c.vz *= 0.7;
          c.sx *= 0.6;
          c.sy *= 0.6;
        } else {
          c.vy = 0;
          c.sx = c.sy = 0;
          c.vx *= 0.86;
          c.vz *= 0.86;
        }
      }
      const cy = Math.cos(c.ry), sy = Math.sin(c.ry), cx = Math.cos(c.rx), sx = Math.sin(c.rx);
      const w = c.w * s, h = c.h * s, d = c.d * s, o = n * 16;
      m[o] = cy * w; m[o + 1] = 0; m[o + 2] = -sy * w; m[o + 3] = 0;
      m[o + 4] = sy * sx * h; m[o + 5] = cx * h; m[o + 6] = cy * sx * h; m[o + 7] = 0;
      m[o + 8] = sy * cx * d; m[o + 9] = -sx * d; m[o + 10] = cy * cx * d; m[o + 11] = 0;
      m[o + 12] = c.x; m[o + 13] = c.y; m[o + 14] = c.z; m[o + 15] = 1;
      const a = c.color, b = c.to;
      col[n * 3] = a[0] + (b[0] - a[0]) * t;
      col[n * 3 + 1] = a[1] + (b[1] - a[1]) * t;
      col[n * 3 + 2] = a[2] + (b[2] - a[2]) * t;
      list[n++] = c;
    }
    list.length = n;
    this.mesh.count = n;
    for (const a of [this.mesh.instanceMatrix, this.mesh.instanceColor]) {
      a.clearUpdateRanges();
      a.addUpdateRange(0, n * a.itemSize);
      a.needsUpdate = n > 0;
    }
  }
}

/** Reifenspuren: ein Ring aus flachen Rechtecken, die ältesten werden überschrieben. */
class Tracks {
  constructor(scene) {
    const g = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.5, depthWrite: false });
    this.mesh = new THREE.InstancedMesh(g, mat, EFFECTS.trackMax);
    this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(EFFECTS.trackMax * 3), 3);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1;
    scene.add(this.mesh);
    this.clear();
  }

  clear() {
    this.next = 0;
    this.mesh.count = 0;
  }

  add(x0, z0, x1, z1, width, color) {
    const i = this.next, o = i * 16, m = this.mesh.instanceMatrix, a = m.array;
    const dx = x1 - x0, dz = z1 - z0, l = Math.hypot(dx, dz) || 1, len = l + 0.12;
    const s = dx / l, c = dz / l;
    a.fill(0, o, o + 16);
    a[o] = c * width; a[o + 2] = -s * width;
    a[o + 5] = 1;
    a[o + 8] = s * len; a[o + 10] = c * len;
    a[o + 12] = (x0 + x1) / 2; a[o + 13] = 0.11; a[o + 14] = (z0 + z1) / 2; a[o + 15] = 1;
    m.addUpdateRange(o, 16);
    m.needsUpdate = true;
    const col = this.mesh.instanceColor;
    col.array.set(color, i * 3);
    col.addUpdateRange(i * 3, 3);
    col.needsUpdate = true;
    this.next = (i + 1) % EFFECTS.trackMax;
    this.mesh.count = Math.max(this.mesh.count, i + 1);
  }

  /** Nach dem Zeichnen aufrufen */
  flushed() {
    this.mesh.instanceMatrix.clearUpdateRanges();
    this.mesh.instanceColor.clearUpdateRanges();
  }
}

const SMOKE = ['#6f6673', '#575060', '#857b86'].map(rgb), SMOKE_END = rgb('#a79ba0');
const FIRE = ['#fff2b0', '#ffc933', '#ff8a2a', '#ff4f3a'].map((c) => rgb(c).map((v) => v * 1.6));
const FIRE_END = rgb('#5a3b44');
const SPARK = rgb('#ffe9a0').map((v) => v * 1.8);
const WATER = ['#e6f8ff', '#9fdcf5', '#5cbce6'].map(rgb);

export class Effects {
  constructor(scene) {
    this.dust = new Cubes(scene, EFFECTS.dustMax, false);
    this.debris = new Cubes(scene, EFFECTS.debrisMax, true);
    this.tracks = new Tracks(scene);
    this.shake = 0;
    this.jets = [];                  // Wasser aus umgefahrenen Hydranten
    this.groundAt = () => 'sand';    // wird mit der Welt verbunden
  }

  clear() {
    this.dust.clear();
    this.debris.clear();
    this.tracks.clear();
    this.jets.length = 0;
    this.shake = 0;
  }

  update(dt) {
    this.dust.update(dt);
    this.debris.update(dt);
    for (let i = this.jets.length - 1; i >= 0; i--) {
      const j = this.jets[i];
      if ((j.left -= dt) < 0) this.jets.splice(i, 1);
      for (j.debt += dt * 26; j.debt > 1; j.debt--) this.dust.add({ x: j.x, y: 0.4, z: j.z, vx: rnd(-1.6, 1.6), vy: rnd(9, 13), vz: rnd(-1.6, 1.6), w: rnd(0.3, 0.6), gravity: 20, life: rnd(0.8, 1.2), color: pick(WATER) });
    }
    this.shake = Math.max(0, this.shake - dt * (1.6 + this.shake * 2.5));
  }

  kick(amount) {
    this.shake = Math.min(1.5, Math.max(this.shake, amount));
  }

  /** Staubfahne und Reifenspuren eines Autos. Einmal pro Rechenschritt. */
  trail(v, dt, rate) {
    const fx = Math.sin(v.h), fz = Math.cos(v.h), pace = Math.hypot(v.vx, v.vz);
    const kick = dust[v.surface], off = !!kick && !v.air, slide = v.air ? 0 : Math.abs(v.slide);
    const skid = slide > 5.5 || (v.braking && v.forward > 6 && !v.air);
    v.dustDebt = (v.dustDebt || 0) + dt * rate * (off ? Math.min(1.25, pace / 18) : skid ? 0.3 : 0);
    while (v.dustDebt > 1) {
      v.dustDebt--;
      const s = Math.random() < 0.5 ? 1 : -1, back = -v.type.length * 0.42, size = off ? rnd(0.8, 1.75) : rnd(0.5, 0.95);
      this.dust.add({
        x: v.x + fx * back - fz * s * 0.8 + rnd(-0.3, 0.3), y: rnd(0.15, 0.5), z: v.z + fz * back + fx * s * 0.8 + rnd(-0.3, 0.3),
        vx: v.vx * 0.16 + rnd(-1.3, 1.3) + fz * s, vy: rnd(1.1, 2.7), vz: v.vz * 0.16 + rnd(-1.3, 1.3) - fx * s,
        w: size, grow: 0.28, drag: 1.5, life: off ? EFFECTS.dustLife * rnd(0.7, 1.15) : rnd(0.4, 0.75),
        ry: Math.random() * 3, sy: rnd(-1.5, 1.5), color: off ? pick(kick) : pick(SMOKE), to: off ? kick[2] : SMOKE_END,
      });
    }

    // Spuren der Hinterräder
    const draw = !!track[v.surface] && !v.air && ((off && pace > 3) || skid);
    for (const s of [-1, 1]) {
      const x = v.x - fx * v.type.length * 0.31 - fz * s * 0.8, z = v.z - fz * v.type.length * 0.31 + fx * s * 0.8;
      const k = s < 0 ? 'trackL' : 'trackR', last = v[k];
      if (!draw) v[k] = null;
      else if (!last) v[k] = { x, z };
      else if (Math.hypot(x - last.x, z - last.z) > 0.75) {
        this.tracks.add(last.x, last.z, x, z, 0.36, track[v.surface]);
        last.x = x;
        last.z = z;
      }
    }
  }

  /** Flammen aus dem Auspuff beim Turbo */
  flame(v) {
    const b = -v.type.length * 0.5, x = v.x + Math.sin(v.h) * b, z = v.z + Math.cos(v.h) * b;
    for (const s of [-0.5, 0.5]) this.dust.add({ x: x + Math.cos(v.h) * s, y: v.y + 0.5, z: z - Math.sin(v.h) * s, vx: v.vx * 0.45, vy: rnd(0, 1.5), vz: v.vz * 0.45, w: rnd(0.4, 0.8), grow: 0.1, life: rnd(0.16, 0.3), ry: Math.random() * 3, color: pick(FIRE), to: FIRE[3] });
  }

  splash(x, z, n) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.3, s = rnd(1, 2 + n * 0.12);
      this.dust.add({ x: x + Math.cos(a) * 0.5, y: 0.1, z: z + Math.sin(a) * 0.5, vx: Math.cos(a) * s, vy: rnd(3, 4 + n * 0.16), vz: Math.sin(a) * s, w: rnd(0.25, 0.3 + n * 0.016), gravity: 18, life: rnd(0.5, 0.9), color: pick(WATER) });
    }
  }

  muzzle(x, y, z) {
    for (let i = 0; i < 9; i++) this.dust.add({ x, y, z, vx: rnd(-5, 5), vy: rnd(-1, 4), vz: rnd(-5, 5), w: rnd(0.5, 1.2), grow: 0.2, drag: 4, life: rnd(0.2, 0.5), color: pick(FIRE), to: SMOKE_END });
  }

  /** Einschlag: Feuerball und eine Staubwelle am Boden */
  blast(x, z, radius) {
    this.explode(x, z, 0, 0, SMOKE[1]);
    const c = dust[this.groundAt(x, z)] || SMOKE;
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * 6.28;
      this.dust.add({ x, y: 0.4, z, vx: Math.cos(a) * radius * 4.4, vy: 1.4, vz: Math.sin(a) * radius * 4.4, w: rnd(0.8, 1.4), grow: 0.2, drag: 4, life: rnd(0.4, 0.7), color: pick(c) });
    }
  }

  /** Der Gegenstand fliegt in genau den Würfeln davon, aus denen er gebaut war. */
  smash(v, item) {
    const pace = Math.hypot(v.vx, v.vz);
    for (const p of item.parts.slice(0, 9)) {
      const thin = Math.max(p.w, p.h, p.d) > 2.2;
      const parts = thin ? 3 : 1;
      for (let i = 0; i < parts; i++) {
        const o = thin ? (i - 1) / 3 : 0;
        const along = p.w > p.h ? 'w' : 'h';
        this.debris.add({
          x: p.x + (along === 'w' ? Math.cos(p.ry) * p.w * o : 0), y: p.y + (along === 'h' ? p.h * o : 0), z: p.z - (along === 'w' ? Math.sin(p.ry) * p.w * o : 0),
          w: thin && along === 'w' ? p.w / 3 : p.w, h: thin && along === 'h' ? p.h / 3 : p.h, d: p.d,
          vx: v.vx * rnd(0.55, 1.05) + rnd(-3, 3), vy: rnd(3, 6) + pace * 0.18, vz: v.vz * rnd(0.55, 1.05) + rnd(-3, 3),
          ry: p.ry, sy: rnd(-8, 8), sx: rnd(-9, 9), gravity: 24, life: rnd(1.1, 1.9), color: [p.r, p.g, p.b],
        });
      }
    }
    this.puff(item.x, item.z, 3);
    if (item.fountain) this.jets.push({ x: item.x, z: item.z, left: 7, debt: 0 });
  }

  puff(x, z, n, size = 1) {
    const colors = dust[this.groundAt(x, z)] || SMOKE;
    for (let i = 0; i < n; i++) {
      this.dust.add({ x: x + rnd(-0.5, 0.5), y: 0.4, z: z + rnd(-0.5, 0.5), vx: rnd(-3, 3), vy: rnd(1, 3), vz: rnd(-3, 3), w: rnd(0.5, 0.95) * size, grow: 0.25, drag: 2.5, life: rnd(0.5, 0.9), color: pick(colors) });
    }
  }

  /** Blechschaden: Funken und Splitter in Autofarbe */
  crunch(x, z, power, color) {
    const n = Math.min(12, 2 + power * 0.6);
    for (let i = 0; i < n; i++) {
      const spark = Math.random() < 0.55, s = spark ? rnd(0.12, 0.2) : rnd(0.2, 0.42);
      this.debris.add({
        x, y: rnd(0.5, 1), z, vx: rnd(-1, 1) * (4 + power * 0.35), vy: rnd(3, 5 + power * 0.3), vz: rnd(-1, 1) * (4 + power * 0.35),
        w: s, sy: rnd(-9, 9), sx: rnd(-9, 9), gravity: 22, life: spark ? rnd(0.25, 0.5) : rnd(0.7, 1.3), color: spark ? SPARK : color,
      });
    }
  }

  smoke(x, y, z, vx, vz, burning) {
    this.dust.add({
      x: x + rnd(-0.3, 0.3), y, z: z + rnd(-0.3, 0.3), vx: vx * 0.3 + rnd(-0.5, 0.5), vy: rnd(2.2, 3.8), vz: vz * 0.3 + rnd(-0.5, 0.5),
      w: rnd(0.5, 0.95), grow: 0.4, drag: 0.8, life: rnd(0.7, 1.2), ry: Math.random() * 3, sy: rnd(-2, 2),
      color: burning ? pick(FIRE) : pick(SMOKE), to: SMOKE_END,
    });
  }

  explode(x, z, vx, vz, color) {
    for (let i = 0; i < 26; i++) {
      const a = Math.random() * Math.PI * 2, s = rnd(2, 11);
      this.dust.add({
        x: x + Math.cos(a) * 0.6, y: rnd(0.5, 1.6), z: z + Math.sin(a) * 0.6, vx: vx * 0.35 + Math.cos(a) * s, vy: rnd(2, 10), vz: vz * 0.35 + Math.sin(a) * s,
        w: rnd(0.9, 2.1), grow: 0.22, drag: 3, life: rnd(0.45, 1.05), ry: Math.random() * 3, sy: rnd(-3, 3), color: pick(FIRE), to: FIRE_END,
      });
    }
    for (let i = 0; i < 14; i++) {
      this.debris.add({
        x, y: 1, z, vx: vx * 0.5 + rnd(-9, 9), vy: rnd(6, 14), vz: vz * 0.5 + rnd(-9, 9), w: rnd(0.25, 0.8), h: rnd(0.15, 0.4), d: rnd(0.3, 0.8),
        sy: rnd(-10, 10), sx: rnd(-10, 10), gravity: 22, life: rnd(1.2, 2.4), color: Math.random() < 0.55 ? color : pick(SMOKE),
      });
    }
  }
}
