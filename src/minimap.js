// Minikarte. Sie ist so gedreht wie das Bild und zeigt Gegenden, Straßen, Verfolger und Geheimorte.
import { CAMERA, WORLD } from './config.js';
import { GROUND } from './biomes.js';

const T = WORLD.tile, yaw = (CAMERA.yaw * Math.PI) / 180, C = Math.cos(yaw), S = Math.sin(yaw);
const LAND = { wueste: '#e2a457', land: '#74ad49', stadt: '#a9a2b2', schnee: '#dfe9f2' };
const REACH = 175; // Meter von der Mitte bis zum Rand

export class Minimap {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.wait = 0;
  }

  draw(g, dt) {
    if ((this.wait -= dt) > 0) return;
    this.wait = 0.1;
    const c = this.ctx, size = this.canvas.width, k = size / 2 / REACH, t = g.player.target, w = g.world;
    c.setTransform(k * C, k * S, -k * S, k * C, size / 2 - (t.x * C - t.z * S) * k, size / 2 - (t.x * S + t.z * C) * k);
    const r = REACH * 1.45, x0 = Math.floor((t.x - r) / T), x1 = Math.floor((t.x + r) / T), z0 = Math.floor((t.z - r) / T), z1 = Math.floor((t.z + r) / T);
    for (let tx = x0; tx <= x1; tx++) for (let tz = z0; tz <= z1; tz++) {
      c.fillStyle = LAND[w.biomeOf(tx, tz)];
      c.fillRect(tx * T - 1, tz * T - 1, T + 2, T + 2);
      const tile = w.tileAt(tx, tz);
      if (tile?.wet || w.canal(tx, tz)) {
        c.fillStyle = GROUND.wasser[1];
        if (!tile) c.fillRect(tx * T + 24, tz * T, 16, T);
        else tile.cells.forEach((s, i) => s === 'wasser' && c.fillRect(tx * T + Math.floor(i / 16) * 4, tz * T + (i % 16) * 4, 4.5, 4.5));
      }
    }
    c.lineWidth = 13;
    c.strokeStyle = '#4b4560';
    c.beginPath();
    for (let line = x0; line <= x1; line++) if (w.isRoad(0, line)) for (let i = z0 * 2; i <= z1 * 2 + 2; i++) c[i === z0 * 2 ? 'moveTo' : 'lineTo'](w.roadAt(0, line, (i * T) / 2), (i * T) / 2);
    for (let line = z0; line <= z1; line++) if (w.isRoad(1, line)) for (let i = x0 * 2; i <= x1 * 2 + 2; i++) c[i === x0 * 2 ? 'moveTo' : 'lineTo']((i * T) / 2, w.roadAt(1, line, (i * T) / 2));
    c.stroke();

    c.setTransform(1, 0, 0, 1, 0, 0);
    const dot = (x, z, rad, color, edge) => {
      const dx = x - t.x, dz = z - t.z;
      let px = (dx * C - dz * S) * k, py = (dx * S + dz * C) * k;
      const far = Math.max(Math.abs(px), Math.abs(py)) / (size / 2 - rad - 3);
      if (far > 1) {
        if (!edge) return;
        px /= far;
        py /= far;
      }
      c.fillStyle = '#2b1836';
      c.fillRect(size / 2 + px - rad - 2, size / 2 + py - rad - 2, rad * 2 + 4, rad * 2 + 4);
      c.fillStyle = color;
      c.fillRect(size / 2 + px - rad, size / 2 + py - rad, rad * 2, rad * 2);
    };
    const n = WORLD.region * T, rx = Math.floor(t.x / n), rz = Math.floor(t.z / n);
    let best = null, bd = 380; // nur der nächste Geheimort, sonst wird es unübersichtlich
    for (let i = rx - 1; i <= rx + 1; i++) for (let j = rz - 1; j <= rz + 1; j++) {
      const s = w.secretOf(i, j), d = s ? Math.hypot(s.x - t.x, s.z - t.z) : 1e9;
      if (d < bd && !g.round.secrets.has(`${i},${j}`)) (best = s), (bd = d);
    }
    if (best) dot(best.x, best.z, 6, '#c22bff', true);
    for (const e of g.enemies.list) if (!e.v.wreck) dot(e.v.x, e.v.z, 3.5, '#f0394d');
    for (const a of g.enemies.air) dot(a.x, a.z, 3.5, '#ffc933');

    // Der Spieler als Pfeil
    const dx = Math.sin(t.h), dz = Math.cos(t.h), a = Math.atan2(dx * S + dz * C, dx * C - dz * S);
    c.setTransform(Math.cos(a), Math.sin(a), -Math.sin(a), Math.cos(a), size / 2, size / 2);
    c.beginPath();
    c.moveTo(12, 0);
    c.lineTo(-8, 8);
    c.lineTo(-4, 0);
    c.lineTo(-8, -8);
    c.closePath();
    c.lineWidth = 5;
    c.strokeStyle = '#2b1836';
    c.stroke();
    c.fillStyle = '#ffffff';
    c.fill();
  }
}
