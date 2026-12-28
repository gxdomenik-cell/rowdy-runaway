// Angriffe aus der Luft und von Panzern. Jeder Einschlag wird vorher am Boden rot markiert.
import * as THREE from '../vendor/three.module.js';
import { ATTACKS } from './config.js';
import { Blocks, makePart } from './models.js';

const flat = (draw) => {
  const b = new Blocks();
  draw(b);
  return b.geometry();
};
const N = 20;
const at = (i, r) => [Math.sin((i / N) * Math.PI * 2) * r, Math.cos((i / N) * Math.PI * 2) * r];
const RING = flat((b) => {
  for (let i = 0; i < N; i++) b.quad(at(i, 0.86), at(i, 1), at(i + 1, 1), at(i + 1, 0.86), 0, '#ffffff');
  for (let i = 0; i < 4; i++) {
    const s = Math.sin((i * Math.PI) / 2), c = Math.cos((i * Math.PI) / 2), p = (x, z) => [x * c + z * s, -x * s + z * c];
    b.quad(p(-0.06, 0.86), p(0.06, 0.86), p(0.06, 0.55), p(-0.06, 0.55), 0, '#ffffff');
  }
});
export const DISC = flat((b) => {
  for (let i = 0; i < N; i++) b.quad([0, 0], at(i, 1), at(i + 1, 1), [0, 0], 0, '#ffffff');
});

export class Attacks {
  constructor(scene) {
    this.scene = scene;
    this.list = [];
    this.pool = [];
  }

  clear() {
    for (const m of this.list) this.release(m);
    this.list.length = 0;
  }

  release(m) {
    m.view.group.visible = false;
    m.view.shell.visible = false;
    this.pool.push(m.view);
  }

  view() {
    const old = this.pool.pop();
    if (old) return old;
    const mat = (opacity) => new THREE.MeshBasicMaterial({ color: '#ff1f3d', transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide });
    const group = new THREE.Group(), ring = new THREE.Mesh(RING, mat(0.95)), disc = new THREE.Mesh(DISC, mat(0.34));
    ring.renderOrder = disc.renderOrder = 2;
    group.add(ring, disc);
    const shell = makePart('geschoss', (b) => b.add(0, -0.9, 0, 0.5, 1.6, 0.5, '#fdf6e6').add(0, -1.3, 0, 0.34, 0.4, 0.34, '#f0394d').add(0, 0.6, 0, 1, 0.4, 0.14, '#f0394d').add(0, 0.6, 0, 0.14, 0.4, 1, '#f0394d'));
    this.scene.add(group, shell);
    return { group, ring, disc, shell };
  }

  /** onHit(x, z) wird beim Einschlag gerufen. shell: false für Fangstrahlen, color: Farbe der Markierung */
  mark(x, z, radius, onHit, { warn = ATTACKS.warn, shell = true, color = '#ff1f3d', delay = 0 } = {}) {
    const view = this.view();
    view.ring.material.color.set(color);
    view.disc.material.color.set(color);
    this.list.push({ x, z, radius, onHit, warn: Math.max(warn, 1.2), age: -delay, shell, view });
  }

  step(dt) {
    for (let i = this.list.length - 1; i >= 0; i--) {
      const m = this.list[i];
      m.age += dt;
      if (m.age < m.warn) continue;
      this.list.splice(i, 1);
      this.release(m);
      m.onHit(m.x, m.z);
    }
  }

  render(time) {
    for (const m of this.list) {
      const { group, ring, disc, shell } = m.view, t = Math.max(0, m.age / m.warn), left = m.warn - m.age;
      group.visible = m.age >= 0;
      group.position.set(m.x, 0.16, m.z);
      group.scale.setScalar(m.radius);
      ring.rotation.y = time * 1.4;
      ring.material.opacity = 0.55 + 0.45 * Math.abs(Math.sin(m.age * (5 + t * 14)));
      disc.scale.setScalar(Math.max(0.02, t));
      shell.visible = m.shell && left < 0.5;
      if (shell.visible) shell.position.set(m.x - left * 14, 1 + left * 62, m.z + left * 14);
    }
  }
}
