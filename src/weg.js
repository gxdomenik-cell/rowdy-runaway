// Fußwege: findet einen Weg um Häuser, Zäune und Autos herum und zeichnet ihn als gestrichelte Linie.
import { BoxGeometry, InstancedMesh, MeshBasicMaterial, Object3D } from '../vendor/three.module.js';
import { boxDistance, carDistance, clamp } from './physics.js';

const CELL = 1.5, MAX = 76;
const cost = new Float32Array(MAX * MAX), from = new Int16Array(MAX * MAX), wall = new Uint8Array(MAX * MAX);

/** Weg von x/z zum Fahrzeug goal. Liefert Punkte oder null, wenn es keinen gibt. */
export function walkPath(world, cars, x, z, goal) {
  const gx = goal.x, gz = goal.z, pad = 15, x0 = Math.min(x, gx) - pad, z0 = Math.min(z, gz) - pad;
  const w = Math.min(MAX, Math.ceil((Math.abs(x - gx) + pad * 2) / CELL)), h = Math.min(MAX, Math.ceil((Math.abs(z - gz) + pad * 2) / CELL));
  const cell = (a, b) => clamp(Math.floor((a - x0) / CELL), 0, w - 1) * MAX + clamp(Math.floor((b - z0) / CELL), 0, h - 1);
  for (let i = 0; i < w; i++) cost.fill(1e9, i * MAX, i * MAX + h), wall.fill(0, i * MAX, i * MAX + h);
  const block = (cx, cz, reach, far) => {
    const i0 = Math.max(0, Math.floor((cx - reach - x0) / CELL)), i1 = Math.min(w - 1, Math.floor((cx + reach - x0) / CELL));
    const j0 = Math.max(0, Math.floor((cz - reach - z0) / CELL)), j1 = Math.min(h - 1, Math.floor((cz + reach - z0) / CELL));
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) if (far(x0 + (i + 0.5) * CELL, z0 + (j + 0.5) * CELL) < 1.15) wall[i * MAX + j] = 1;
  };
  const mx = x0 + (w * CELL) / 2, mz = z0 + (h * CELL) / 2, r = (Math.max(w, h) * CELL) / 2 + 2;
  for (const list of ['solids', 'ramps']) world.near(list, mx, mz, r * 1.42, (s) => !s.sea && block(s.x, s.z, s.reach + 1.2, (a, b) => boxDistance(s, a, b).d));
  for (const v of cars) if (v !== goal && Math.abs(v.x - mx) < r && Math.abs(v.z - mz) < r && Math.hypot(v.vx, v.vz) < 2) block(v.x, v.z, v.arm + v.r + 1.2, (a, b) => carDistance(v, a, b).d);

  // Vom Ziel zurück zum Start suchen. Eimer statt Sortieren: Die Kosten sind kleine ganze Zahlen.
  const start = cell(x, z), end = cell(gx, gz), rings = Array.from({ length: 16 }, () => []);
  cost[end] = 0;
  from[end] = -1;
  rings[0].push(end);
  let left = 1;
  for (let c = 0; left && c < 900; c++) {
    const ring = rings[c % 16];
    for (let q = 0; q < ring.length; q++) {
      const n = ring[q];
      left--;
      if (cost[n] !== c) continue;
      if (n === start) left = -1e6;
      const i = (n / MAX) | 0, j = n % MAX;
      for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) {
        const a = i + di, b = j + dj, k = a * MAX + b;
        if ((!di && !dj) || a < 0 || b < 0 || a >= w || b >= h) continue;
        // Wände nur dort durchlassen, wo man gerade selbst steht oder das Ziel ist
        if (wall[k] && k !== start && Math.abs(x0 + (a + 0.5) * CELL - gx) + Math.abs(z0 + (b + 0.5) * CELL - gz) > goal.arm + goal.r + 1.5) continue;
        if (di && dj && (wall[i * MAX + b] || wall[a * MAX + j]) && c > 6) continue;
        const now = c + (di && dj ? 7 : 5);
        if (now < cost[k]) {
          cost[k] = now;
          from[k] = n;
          rings[now % 16].push(k);
          left++;
        }
      }
    }
    ring.length = 0;
    if (left < 0) break;
  }
  if (cost[start] >= 1e9) return null;
  const path = [];
  for (let n = from[start], last = start; n >= 0; last = n, n = from[n]) path.push([x0 + (((n / MAX) | 0) + 0.5) * CELL, z0 + ((n % MAX) + 0.5) * CELL]);
  path.push([gx, gz]);
  return path;
}

/** Gestrichelte, fast durchsichtige Linie am Boden */
export class Trail {
  constructor(scene) {
    this.mesh = new InstancedMesh(new BoxGeometry(0.26, 0.04, 0.95), new MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.42, depthWrite: false }), 70);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 3;
    this.mesh.visible = false;
    this.dummy = new Object3D();
    scene.add(this.mesh);
  }

  /** x/z: Figur, path: Punkte bis zum Ziel, stop: so viele Meter vor dem Ziel hört die Linie auf */
  draw(x, z, path, stop, time) {
    this.mesh.visible = !!path;
    if (!path) return;
    let n = 0, ax = x, az = z, rest = 2.4 - ((time * 2.2) % 1.7), total = 0;
    for (const [bx, bz] of path) {
      total += Math.hypot(bx - ax, bz - az);
      ax = bx;
      az = bz;
    }
    ax = x;
    az = z;
    for (const [bx, bz] of path) {
      const d = Math.hypot(bx - ax, bz - az) || 1e-6, dx = (bx - ax) / d, dz = (bz - az) / d;
      for (; rest < d; rest += 1.7) {
        if (total - rest < stop || n >= 70) break;
        const o = this.dummy;
        o.position.set(ax + dx * rest, 0.16, az + dz * rest);
        o.rotation.y = Math.atan2(dx, dz);
        o.updateMatrix();
        this.mesh.setMatrixAt(n++, o.matrix);
      }
      rest -= d;
      total -= d;
      ax = bx;
      az = bz;
    }
    this.mesh.count = n;
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
