// Kamera, Licht, Schatten und Bildqualität
import * as THREE from '../vendor/three.module.js';
import { CAMERA, QUALITY } from './config.js';
import * as K from './karte.js';

const yaw = THREE.MathUtils.degToRad(CAMERA.yaw), tilt = THREE.MathUtils.degToRad(CAMERA.tilt);
const toCamera = new THREE.Vector3(Math.sin(yaw) * Math.cos(tilt), Math.sin(tilt), Math.cos(yaw) * Math.cos(tilt));
export const screenRight = { x: Math.cos(yaw), z: -Math.sin(yaw) }, screenDown = { x: Math.sin(yaw), z: Math.cos(yaw) };
const sunDir = new THREE.Vector3(-0.62, 1.05, 0.34).normalize(); // Sonne von links oben, Schatten fallen klar nach rechts
// Achsen der Schattenkarte. Sie wandert nur in ganzen Bildpunkten, sonst flimmern die Schattenkanten beim Fahren.
const sunRight = new THREE.Vector3(0, 1, 0).cross(sunDir).normalize(), sunUp = sunDir.clone().cross(sunRight);
const REACH = 56;
// Licht vom Boden, Farbe hinter der Welt und Sonnenlicht je Gegend
const BOUNCE = { wueste: '#d58a55', land: '#93a35c', stadt: '#a79aa8', schnee: '#b4c6da', meer: '#7fb4c9' };
const SKY = { wueste: '#efad59', land: '#77b54a', stadt: '#bcb6c1', schnee: '#e6eff7', meer: '#2b99ca' };
const SUN = { wueste: '#fff0d2', land: '#fff3d8', stadt: '#fff1dc', schnee: '#eef5ff', meer: '#fff6e2' };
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
    const sun = (this.sun = new THREE.DirectionalLight('#fff0d2', 2.2));
    sun.castShadow = true;
    Object.assign(sun.shadow.camera, { left: -REACH, right: REACH, top: REACH, bottom: -REACH, near: 10, far: 210 });
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.07;
    sun.shadow.radius = 1.6;
    this.scene.add(this.light, sun, sun.target);
    Object.assign(this, { x: 0, z: 0, width: CAMERA.menuWidth, side: 1, aspect: 2, quality: QUALITY.start, shadows: true, size: [2, 1] });
    this.look = { x: 0, z: 0 }; // geglättete Vorausschau
    this.pace = { sum: 0, n: 0, good: 0, bad: 0 };
    this.blobs = new Blobs(this.scene);
    this.waves = new Waves(this.scene);
    this.outlines = new Outlines(this.scene);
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

  /** Bildschirmanteil 0 bis 1 einer Stelle in der Welt */
  project(x, y, z) {
    const s = this.spot.set(x, y, z).project(this.camera);
    return { x: (s.x + 1) / 2, y: (1 - s.y) / 2 };
  }

  render(g, at, dt) {
    const riding = g.state !== 'menu', t = g.player.target, now = performance.now() / 1000;
    // Kamera: folgt dem Spieler genau und schaut weich voraus
    const ease = 1 - Math.exp(-CAMERA.lookEase * dt), zoom = 1 - Math.exp(-3.2 * dt);
    this.look.x += ((riding ? t.vx * CAMERA.lookAhead : 0) - this.look.x) * ease;
    this.look.z += ((riding ? t.vz * CAMERA.lookAhead : 0) - this.look.z) * ease;
    this.width += ((riding ? (t.foot ? CAMERA.footWidth : CAMERA.width) : CAMERA.menuWidth) - this.width) * zoom;
    this.side += ((riding ? 0 : 1) - this.side) * zoom;
    const shift = this.side * this.width * 0.17; // im Startbild steht das Auto rechts vom Titel
    this.x = at.x + this.look.x - screenRight.x * shift;
    this.z = at.z + this.look.z - screenRight.z * shift;
    const half = Math.min(CAMERA.maxHalfHeight * (this.width / CAMERA.width), this.width / 2 / this.aspect);
    this.camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(half / CAMERA.distance));
    this.camera.aspect = this.aspect;
    this.camera.updateProjectionMatrix();
    const s = g.effects.shake ** 2 * 1.3 * (this.width / CAMERA.width), jx = Math.sin(now * 71) * s, jz = Math.sin(now * 83 + 2) * s;
    this.camera.position.set(this.x + jx, 0, this.z + jz).addScaledVector(toCamera, CAMERA.distance);
    this.camera.lookAt(this.x + jx, 0, this.z + jz);

    // Schatten nur rund um das Bild
    const step = (REACH * 2) / (this.sun.shadow.mapSize.x || 1024), c = this.spot.set(this.x, 0, this.z), a = c.dot(sunRight), b = c.dot(sunUp);
    c.addScaledVector(sunRight, Math.round(a / step) * step - a).addScaledVector(sunUp, Math.round(b / step) * step - b);
    this.sun.target.position.copy(c);
    this.sun.position.copy(c).addScaledVector(sunDir, 110);
    this.blobs.draw(g);
    this.waves.draw(this.x, this.z, now);

    const biome = g.world.biomeAt(at.x, at.z), blend = this.biome ? 1 - Math.exp(-1.5 * dt) : 1;
    this.biome = biome;
    this.light.groundColor.lerp(BOUNCE[biome], blend);
    this.scene.background.lerp(SKY[biome], blend);
    this.sun.color.lerp(SUN[biome], blend);
    this.light.color.lerp(SUN[biome], blend);

    this.outlines.draw(g);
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

  /** Passt die Bildqualität an: schnell nach unten, vorsichtig nach oben */
  watch(real) {
    const p = this.pace, Q = QUALITY;
    if (real > 0.25) return;
    p.sum += real;
    p.n++;
    if (p.sum < Q.window) return;
    const mean = p.sum / p.n, last = Q.steps.length - 1, now = this.quality;
    p.sum = p.n = 0;
    p.good = mean < Q.fast ? p.good + 1 : 0;
    if (mean > Q.verySlow) this.quality = Math.min(last, now + 2);
    else if (mean > Q.slow) this.quality = Math.min(last, now + 1);
    else if (p.good >= 5 && now > 0 && !p.bad) this.quality--; // nur, solange es noch nie geruckelt hat
    if (this.quality > now) p.bad++;
    if (this.quality !== now) {
      p.good = 0;
      this.resize(...this.size);
    }
  }
}

const flat = new THREE.Object3D();
/** Umrisse von Spieler und Verfolgern hinter Häusern: weiß und rot, sonst verliert man sich aus den Augen */
class Outlines {
  constructor(scene) {
    this.scene = scene;
    this.list = [];
    this.paint = { me: this.material('#ffffff'), enemy: this.material('#ff4a5c') };
  }

  /** Malt nur dort, wo schon etwas Näheres steht, und lässt jeden zweiten Punkt frei */
  material(color) {
    const m = new THREE.MeshBasicMaterial({ color, depthFunc: THREE.GreaterDepth, depthWrite: false });
    m.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader.replace('#include <project_vertex>', 'vec4 mvPosition = modelViewMatrix * vec4(transformed, 1.0); mvPosition.z += 1.6; gl_Position = projectionMatrix * mvPosition;');
      s.fragmentShader = s.fragmentShader.replace('void main() {', 'void main() {\n  if (mod(floor(gl_FragCoord.x / 2.0) + floor(gl_FragCoord.y / 2.0), 2.0) < 1.0) discard;');
    };
    return m;
  }

  draw(g) {
    let n = 0;
    const add = (body, material) => {
      let m = this.list[n];
      if (!m) {
        m = this.list[n] = new THREE.Mesh(body.geometry, material);
        m.matrixAutoUpdate = m.frustumCulled = false;
        m.renderOrder = 1;
        this.scene.add(m);
      }
      body.renderOrder = 2; // nach dem Umriss, sonst scheint er durch das eigene Blech
      body.updateWorldMatrix(true, false);
      Object.assign(m, { geometry: body.geometry, material, visible: true });
      m.matrix.copy(body.matrixWorld);
      m.matrixWorldNeedsUpdate = true;
      n++;
    };
    const p = g.player;
    if (g.state !== 'menu' && !p.gone && !p.target.water && !p.bust) add(p.foot ? p.figure.body : p.car.model.body, this.paint.me);
    if (g.state === 'ride') for (const e of g.enemies.list) if (n < 10 && !e.v.wreck && !e.v.sink && g.onScreen(e.v.x, e.v.z)) add(e.model.body, this.paint.enemy);
    for (let i = n; i < this.list.length; i++) this.list[i].visible = false;
  }
}

/** Weicher dunkler Fleck unter jedem Fahrzeug und jeder Figur. Damit stehen sie fest auf dem Boden. */
class Blobs {
  constructor(scene) {
    const c = document.createElement('canvas'), n = (c.width = c.height = 64), x = c.getContext('2d'), img = x.createImageData(n, n);
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { // abgerundetes Rechteck mit weichem Rand
      const u = Math.max(0, Math.abs(i / (n - 1) - 0.5) * 2 - 0.55) / 0.45, v = Math.max(0, Math.abs(j / (n - 1) - 0.5) * 2 - 0.55) / 0.45;
      img.data[(j * n + i) * 4 + 3] = 255 * Math.max(0, 1 - Math.hypot(u, v)) ** 1.5;
    }
    x.putImageData(img, 0, 0);
    const map = new THREE.CanvasTexture(c);
    this.mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map, color: '#1d1229', transparent: true, opacity: 0.5, depthWrite: false }), 120);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 2;
    scene.add(this.mesh);
  }

  draw(g) {
    let n = 0;
    const put = (root, w, l, up) => {
      if (n >= 120 || !root.visible) return;
      const k = Math.max(0.3, 1 - up * 0.1);
      flat.position.set(root.position.x, 0.125, root.position.z);
      flat.rotation.y = root.rotation.y;
      flat.scale.set(w * k, 1, l * k);
      flat.updateMatrix();
      this.mesh.setMatrixAt(n++, flat.matrix);
    };
    const car = (e) => !e.v.type.boat && !e.v.sink && put(e.model.root, e.v.type.width * 1.5, e.v.type.length * 1.26, Math.max(0, e.v.y));
    if (!g.player.foot) car(g.player.car);
    for (const e of g.traffic.list) car(e);
    for (const e of g.enemies.list) car(e);
    if (g.player.foot && !g.player.swim) put(g.player.figure.root, 1.9, 1.9, g.player.me.y);
    for (const p of g.people.list) if (n < 116) put(p.model.root, 1.8, 1.8, p.y);
    this.mesh.count = n;
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

const GAP = 11, WAVES = 260;
/** Helle Wellenstreifen, die langsam über das Meer ziehen */
class Waves {
  constructor(scene) {
    this.mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.02, 0.32), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.5, depthWrite: false }), WAVES);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1;
    scene.add(this.mesh);
    this.wet = new Map();
  }

  draw(x, z, time) {
    let n = 0;
    if (K.coast(x, z) < 90) {
      if (this.wet.size > 4000) this.wet.clear();
      const r = 6, i0 = Math.round(x / GAP), j0 = Math.round(z / GAP);
      for (let i = i0 - r; i <= i0 + r; i++) for (let j = j0 - r; j <= j0 + r; j++) {
        const id = i * 10007 + j, a = K.unit(3, i, j, 60), b = K.unit(3, i, j, 61), px = (i + a * 0.9) * GAP, pz = (j + b * 0.9) * GAP;
        if (!this.wet.has(id)) this.wet.set(id, K.coast(px, pz) < -9);
        if (!this.wet.get(id) || n >= WAVES) continue;
        const t = (time * (0.16 + a * 0.08) + b) % 1, s = Math.sin(t * Math.PI);
        flat.position.set(px - t * 3 + 1.5, -0.44, pz + t * 3 - 1.5);
        flat.rotation.y = 0.785;
        flat.scale.set((1.6 + a * 3) * s, 1, 0.5 + s * 0.6);
        flat.updateMatrix();
        this.mesh.setMatrixAt(n++, flat.matrix);
      }
    }
    this.mesh.count = n;
    this.mesh.instanceMatrix.needsUpdate = n > 0;
  }
}
