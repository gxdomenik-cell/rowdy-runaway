// Münzen und Power-ups zum Einsammeln.
import * as THREE from '../vendor/three.module.js';
import { MONEY, POWERUPS } from './config.js';
import { Blocks, blockMaterial, makePart } from './models.js';

const MAX = 260;
const ICONS = {
  reparatur: (b) => b.add(0, 0.55, 0.62, 0.9, 0.3, 0.1, '#ffffff', { shade: 1 }).add(0, 0.25, 0.62, 0.3, 0.9, 0.1, '#ffffff', { shade: 1 }),
  schild: (b) => b.add(0, 0.45, 0.62, 0.8, 0.55, 0.1, '#ffffff', { shade: 1 }).add(0, 0.25, 0.62, 0.5, 0.2, 0.1, '#ffffff', { shade: 1 }).add(0, 0.12, 0.62, 0.24, 0.14, 0.1, '#ffffff', { shade: 1 }),
  turbo: (b) => b.add(0.12, 0.65, 0.62, 0.34, 0.5, 0.1, '#2b1836', { shade: 1 }).add(0, 0.52, 0.62, 0.7, 0.2, 0.1, '#2b1836', { shade: 1 }).add(-0.12, 0.16, 0.62, 0.3, 0.42, 0.1, '#2b1836', { shade: 1 }),
  stoerer: (b) => b.add(0, 0.2, 0.62, 0.16, 0.6, 0.1, '#ffffff', { shade: 1 }).pair(0.24, 0.5, 0.62, 0.12, 0.4, 0.1, '#ffffff', { shade: 1 }).pair(0.44, 0.66, 0.62, 0.12, 0.4, 0.1, '#ffffff', { shade: 1 }),
};

export class Pickups {
  constructor(scene) {
    this.scene = scene;
    this.coins = [];
    this.power = [];
    const b = new Blocks();
    b.box(0, -0.62, 0, 0.9, 1.24, 0.26, '#ffc933', { bottom: true, shade: 0.9 }).box(0, -0.45, 0, 1.24, 0.9, 0.24, '#ffc933', { bottom: true, shade: 0.9 }).box(0, -0.36, 0, 0.3, 0.72, 0.34, '#fff0b0', { bottom: true, shade: 1 });
    this.mesh = new THREE.InstancedMesh(b.geometry(), blockMaterial, MAX);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = true;
    this.mesh.count = 0;
    scene.add(this.mesh);
  }

  clear() {
    this.coins.length = 0;
    for (const p of this.power) this.scene.remove(p.mesh);
    this.power.length = 0;
  }

  addTile(tile) {
    for (const c of tile.coins) this.coins.push({ x: c.x, z: c.z, y: (c.y || 0) + 1, vx: 0, vz: 0, vy: 0, tile });
    if (!tile.power) return;
    const { id, x, z } = tile.power;
    const mesh = makePart(`power${id}`, (b) => {
      b.add(0, 0, 0, 1.3, 1.3, 1.3, POWERUPS[id].color, { shade: 0.8 });
      ICONS[id](b);
      for (let i = 1; i < 4; i++) { // Zeichen auf alle vier Seiten
        b.place(0, 0, (i * Math.PI) / 2);
        ICONS[id](b);
      }
      b.place(0, 0);
    });
    this.scene.add(mesh);
    this.power.push({ id, x, z, tile, mesh });
  }

  dropTile(tile) {
    this.coins = this.coins.filter((c) => c.tile !== tile);
    for (const p of this.power) if (p.tile === tile) this.scene.remove(p.mesh);
    this.power = this.power.filter((p) => p.tile !== tile);
  }

  /** Beute eines zerstörten Verfolgers */
  burst(x, z, n) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.3, s = 3 + Math.random() * 5;
      this.coins.push({ x, z, y: 1.5, vx: Math.sin(a) * s, vz: Math.cos(a) * s, vy: 7 + Math.random() * 4, age: 0, tile: null });
    }
  }

  step(g, dt) {
    const t = g.player.target, reach = t.foot ? 1.7 : g.player.car.v.r + 1.5, pull = reach + 3;
    for (let i = this.coins.length - 1; i >= 0; i--) {
      const c = this.coins[i];
      if (c.age !== undefined) {
        c.age += dt;
        c.vy -= 24 * dt;
        c.y += c.vy * dt;
        if (c.y < 1) (c.y = 1), (c.vy = c.vy < -4 ? -c.vy * 0.45 : 0), (c.vx *= 0.7), (c.vz *= 0.7);
        c.x += c.vx * dt;
        c.z += c.vz * dt;
        if (c.age > 14) {
          this.coins.splice(i, 1);
          continue;
        }
        if (c.age < 0.35) continue;
      }
      const dx = t.x - c.x, dz = t.z - c.z;
      if (Math.abs(dx) > pull || Math.abs(dz) > pull) continue;
      const d = Math.hypot(dx, dz);
      if (Math.abs(c.y - t.y - 1) > 2.4) continue;
      if (d < reach) {
        this.coins.splice(i, 1);
        g.earn(MONEY.coin);
      } else if (d < pull) { // kleine Sogwirkung
        c.x += (dx / d) * 13 * dt;
        c.z += (dz / d) * 13 * dt;
      }
    }
    for (let i = this.power.length - 1; i >= 0; i--) {
      const p = this.power[i];
      if (Math.hypot(p.x - t.x, p.z - t.z) > reach + 0.8 || !g.player.collect(p.id)) continue;
      this.scene.remove(p.mesh);
      this.power.splice(i, 1);
      p.tile.power = null;
      g.powered(p.id);
    }
  }

  render(time) {
    const m = this.mesh.instanceMatrix.array, s = Math.sin(time * 3.4), c = Math.cos(time * 3.4);
    const n = Math.min(MAX, this.coins.length);
    for (let i = 0; i < n; i++) {
      const k = this.coins[i], o = i * 16;
      m[o] = c; m[o + 1] = 0; m[o + 2] = -s; m[o + 3] = 0;
      m[o + 4] = 0; m[o + 5] = 1; m[o + 6] = 0; m[o + 7] = 0;
      m[o + 8] = s; m[o + 9] = 0; m[o + 10] = c; m[o + 11] = 0;
      m[o + 12] = k.x; m[o + 13] = k.y + Math.sin(time * 4 + k.x) * 0.12; m[o + 14] = k.z; m[o + 15] = 1;
    }
    this.mesh.count = n;
    this.mesh.instanceMatrix.needsUpdate = true;
    for (const p of this.power) {
      p.mesh.position.set(p.x, 0.7 + Math.sin(time * 3 + p.x) * 0.2, p.z);
      p.mesh.rotation.y = time * 1.6;
    }
  }
}
