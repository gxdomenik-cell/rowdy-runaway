// Kleine Karte während der Fahrt und die große Karte der ganzen Insel. Beide zeigen dasselbe fertige Bild
// (icons/karte.webp, gezeichnet von tests/kartenbild.mjs), darüber kommen Verfolger, Orte und der Spieler.
import { EXTENT, ORTE, Q, TOWNS, toUV } from './karte.js';

const REACH = 150; // Meter von der Mitte bis zum Rand
const INK = '#2b1836';
const picture = new Image();
picture.src = './icons/karte.webp';

/** Pfeil in Fahrtrichtung */
function arrow(c, x, y, h, size) {
  const dx = Math.sin(h), dz = Math.cos(h), a = Math.atan2((dx + dz) * Q, (dx - dz) * Q);
  c.setTransform(Math.cos(a) * size, Math.sin(a) * size, -Math.sin(a) * size, Math.cos(a) * size, x, y);
  c.beginPath();
  c.moveTo(1.2, 0);
  c.lineTo(-0.8, 0.8);
  c.lineTo(-0.4, 0);
  c.lineTo(-0.8, -0.8);
  c.closePath();
  c.lineWidth = 0.5;
  c.lineJoin = 'round';
  c.strokeStyle = INK;
  c.stroke();
  c.fillStyle = '#ffffff';
  c.fill();
  c.setTransform(1, 0, 0, 1, 0, 0);
}
const star = (c, x, y, r) => {
  c.beginPath();
  for (let i = 0; i < 10; i++) c.lineTo(x + Math.sin((i * Math.PI) / 5) * (i % 2 ? r * 0.45 : r), y - Math.cos((i * Math.PI) / 5) * (i % 2 ? r * 0.45 : r));
  c.closePath();
};

export class Minimap {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.wait = 0;
  }

  draw(g, dt) {
    if ((this.wait -= dt) > 0) return;
    this.wait = 0.08;
    const c = this.ctx, size = this.canvas.width, k = size / 2 / REACH, t = g.player.target, [u, v] = toUV(t.x, t.z);
    c.fillStyle = '#2c8fc0';
    c.fillRect(0, 0, size, size);
    if (picture.naturalWidth) {
      const s = (k * EXTENT.u * 2) / picture.naturalWidth;
      c.drawImage(picture, size / 2 - (u + EXTENT.u) * k, size / 2 - (v + EXTENT.v) * k, picture.naturalWidth * s, picture.naturalHeight * s);
    }
    const dot = (x, z, rad, color, edge) => {
      const [a, b] = toUV(x, z);
      let px = (a - u) * k, py = (b - v) * k;
      const far = Math.hypot(px, py) / (size / 2 - rad - 5);
      if (far > 1) {
        if (!edge) return null;
        px /= far;
        py /= far;
      }
      if (color) {
        c.beginPath();
        c.arc(size / 2 + px, size / 2 + py, rad, 0, 7);
        c.fillStyle = color;
        c.fill();
        c.lineWidth = 2.5;
        c.strokeStyle = INK;
        c.stroke();
      }
      return [size / 2 + px, size / 2 + py];
    };
    // Der nächste noch unentdeckte Ort, am Rand als Richtung
    let best = null, bd = 420;
    for (const o of ORTE) {
      const d = Math.hypot(o.x - t.x, o.z - t.z);
      if (d < bd && !g.saved.found.includes(o.id)) (best = o), (bd = d);
    }
    if (best) {
      const [x, y] = dot(best.x, best.z, 10, null, true);
      star(c, x, y, 13);
      c.lineWidth = 5;
      c.strokeStyle = INK;
      c.stroke();
      c.fillStyle = '#ffc933';
      c.fill();
    }
    for (const e of g.enemies.list) if (!e.v.wreck) dot(e.v.x, e.v.z, 5, '#f0394d');
    for (const a of g.enemies.air) dot(a.x, a.z, 5, '#ff9a2a');
    arrow(c, size / 2, size / 2, t.h, 14);
  }
}

/** Große Karte. Liefert die Liste der Beschriftungen als [Text, x, y, Art] in Anteilen von 0 bis 1. */
export function bigMap(g) {
  const { x, z, h } = g.player.target, at = (px, pz) => {
    const [u, v] = toUV(px, pz);
    return [(u + EXTENT.u) / (EXTENT.u * 2), (v + EXTENT.v) / (EXTENT.v * 2)];
  };
  const list = TOWNS.map((t) => [t.name, ...at(t.x, t.z), t.city ? 'stadt' : 'dorf']);
  for (const o of ORTE) {
    const found = g.saved.found.includes(o.id);
    list.push([found ? o.name : '?', ...at(o.x, o.z), found ? 'ort' : 'offen']);
  }
  const [dx, dz] = [Math.sin(h), Math.cos(h)];
  list.push(['', ...at(x, z), 'ich', Math.atan2((dx + dz) * Q, (dx - dz) * Q)]);
  return list;
}
