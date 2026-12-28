// Kamera, Licht, Schatten und Bildqualität
import * as THREE from '../vendor/three.module.js';
import { CAMERA, QUALITY } from './config.js';

const yaw = THREE.MathUtils.degToRad(CAMERA.yaw), tilt = THREE.MathUtils.degToRad(CAMERA.tilt);
const toCamera = new THREE.Vector3(Math.sin(yaw) * Math.cos(tilt), Math.sin(tilt), Math.cos(yaw) * Math.cos(tilt));
export const screenRight = { x: Math.cos(yaw), z: -Math.sin(yaw) }, screenDown = { x: Math.sin(yaw), z: Math.cos(yaw) };
const sunDir = new THREE.Vector3(-0.62, 1.05, 0.34).normalize(); // Sonne von links oben, Schatten fallen klar nach rechts
const WIDTH = { menu: CAMERA.menuWidth, garage: CAMERA.garageWidth };
const BOUNCE = { wueste: '#d58a55', land: '#93a35c', stadt: '#a79aa8', schnee: '#b4c6da' }; // Licht vom Boden
const SKY = { wueste: '#efad59', land: '#77b54a', stadt: '#bcb6c1', schnee: '#e6eff7' };
const SUN = { wueste: '#fff0d2', land: '#fff3d8', stadt: '#fff1dc', schnee: '#eef5ff' };
for (const list of [BOUNCE, SKY, SUN]) for (const k in list) list[k] = new THREE.Color(list[k]);

export class View {
  constructor(canvas) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.scene = new THREE.Scene();
    this.scene.background = SKY.wueste.clone();
    this.camera = new THREE.PerspectiveCamera(20, 2, 50, 290);
    this.light = new THREE.HemisphereLight('#fff4e2', '#d58a55', 1.6);
    const sun = (this.sun = new THREE.DirectionalLight('#fff0d2', 2.2)), reach = 64;
    sun.castShadow = true;
    Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 10, far: 190 });
    sun.shadow.bias = -0.0006;
    sun.shadow.normalBias = 0.09;
    this.scene.add(this.light, sun, sun.target);
    Object.assign(this, { x: 0, z: 0, width: CAMERA.menuWidth, side: 1, aspect: 2, quality: 0, shadows: true, size: [2, 1] });
    this.look = { x: 0, z: 0 }; // geglättete Vorausschau
    this.pace = { sum: 0, n: 0 };
    this.spot = new THREE.Vector3();
  }

  /** Neue Runde. close: aus der Nähe herauszoomen */
  reset(menu) {
    this.look.x = this.look.z = 0;
    this.width = menu ? CAMERA.menuWidth : CAMERA.width * 0.8;
    this.side = menu ? 1 : 0;
    this.biome = null;
  }

  /** Liegt die Stelle im Bild? Rechnet immer mit dem großen Ausschnitt im Auto. */
  onScreen(x, z) {
    const dx = x - this.x, dz = z - this.z;
    const sx = Math.abs(dx * screenRight.x + dz * screenRight.z), sy = Math.abs(dx * screenDown.x + dz * screenDown.z) * Math.sin(tilt);
    return sx < CAMERA.width / 2 + 7 && sy < Math.min(CAMERA.maxHalfHeight, CAMERA.width / 2 / this.aspect) * 1.2 + 7;
  }

  /** Liegt zwischen dieser Stelle und der Kamera ein Haus oder großer Felsen? */
  hidden(world, x, z) {
    let hit = false;
    world.near('solids', x + screenDown.x * 5, z + screenDown.z * 5, 6, (s) => {
      if (hit || s.top < 2.4) return;
      for (let d = 1.5; d < 9 && !hit; d += 0.9) {
        if (1 + d * Math.tan(tilt) > s.top) break;
        const dx = x + screenDown.x * d - s.x, dz = z + screenDown.z * d - s.z;
        hit = Math.abs(dx * s.cos - dz * s.sin) < s.hw && Math.abs(dx * s.sin + dz * s.cos) < s.hd;
      }
    });
    return hit;
  }

  /** Bildschirmanteil 0 bis 1 einer Stelle in der Welt */
  project(x, y, z) {
    const s = this.spot.set(x, y, z).project(this.camera);
    return { x: (s.x + 1) / 2, y: (1 - s.y) / 2 };
  }

  render(g, at, dt) {
    const riding = g.state !== 'menu' && g.state !== 'garage', t = g.player.target, now = performance.now() / 1000;
    // Kamera: folgt dem Spieler genau und schaut weich voraus
    const ease = 1 - Math.exp(-CAMERA.lookEase * dt), zoom = 1 - Math.exp(-3.2 * dt);
    this.look.x += ((riding ? t.vx * CAMERA.lookAhead : 0) - this.look.x) * ease;
    this.look.z += ((riding ? t.vz * CAMERA.lookAhead : 0) - this.look.z) * ease;
    this.width += ((riding ? (t.foot ? CAMERA.footWidth : CAMERA.width) : WIDTH[g.state]) - this.width) * zoom;
    this.side += ((riding ? 0 : 1) - this.side) * zoom;
    const shift = this.side * this.width * 0.2; // im Startbild steht das Auto rechts vom Titel
    this.x = at.x + this.look.x - screenRight.x * shift;
    this.z = at.z + this.look.z - screenRight.z * shift;
    const half = Math.min(CAMERA.maxHalfHeight * (this.width / CAMERA.width), this.width / 2 / this.aspect);
    this.camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(half / CAMERA.distance));
    this.camera.aspect = this.aspect;
    this.camera.updateProjectionMatrix();
    const s = g.effects.shake ** 2 * 1.3 * (this.width / CAMERA.width), jx = Math.sin(now * 71) * s, jz = Math.sin(now * 83 + 2) * s;
    this.camera.position.set(this.x + jx, 0, this.z + jz).addScaledVector(toCamera, CAMERA.distance);
    this.camera.lookAt(this.x + jx, 0, this.z + jz);

    // Schatten nur rund um das Bild, in festen Rasterschritten, damit nichts flimmert
    this.sun.target.position.set(Math.round(this.x / 2) * 2, 0, Math.round(this.z / 2) * 2);
    this.sun.position.copy(this.sun.target.position).addScaledVector(sunDir, 100);

    const biome = g.world.biomeAt(at.x, at.z), blend = this.biome ? 1 - Math.exp(-1.5 * dt) : 1;
    this.biome = biome;
    this.light.groundColor.lerp(BOUNCE[biome], blend);
    this.scene.background.lerp(SKY[biome], blend);
    this.sun.color.lerp(SUN[biome], blend);
    this.light.color.lerp(SUN[biome], blend);

    const arrow = g.player.arrow;
    arrow.visible = riding && !g.player.gone && this.hidden(g.world, at.x, at.z);
    if (arrow.visible) {
      arrow.position.set(at.x, 3.4 + Math.sin(now * 7) * 0.35, at.z);
      arrow.rotation.y = yaw;
    }
    this.renderer.render(this.scene, this.camera);
    g.effects.tracks.flushed();
  }

  resize(w, h) {
    this.aspect = w / h;
    this.size = [w, h];
    const q = QUALITY.steps[this.quality], shadow = this.shadows ? q.shadow : 0;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, q.pixelRatio));
    this.renderer.setSize(w, h, false);
    this.sun.castShadow = shadow > 0;
    if (shadow && this.sun.shadow.mapSize.x !== shadow) {
      this.sun.shadow.mapSize.set(shadow, shadow);
      this.sun.shadow.map?.dispose();
      this.sun.shadow.map = null;
    }
  }

  /** Bei ruckelnder Darstellung eine Stufe sparsamer werden */
  watch(real) {
    if (real > 0.09) return;
    this.pace.sum += real;
    if (++this.pace.n < QUALITY.frames) return;
    if (this.pace.sum / this.pace.n > QUALITY.slowFrame && this.quality < QUALITY.steps.length - 1) {
      this.quality++;
      this.resize(...this.size);
    }
    this.pace.sum = this.pace.n = 0;
  }
}
