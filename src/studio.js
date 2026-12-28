// Schaufenster für die Garage: eigene kleine Bühne mit nur einem Modell. Dadurch ist die Seite sofort da.
import * as THREE from '../vendor/three.module.js';
import { FIGURES, VEHICLES } from './config.js';
import { Blocks, blockMaterial, makeCar, makeFigure } from './models.js';

export class Studio {
  constructor(view) {
    this.view = view;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#3a2350');
    const b = new Blocks();
    for (let i = 0; i < 4; i++) b.box(0, -0.4, 0, 6.6, 0.38, 2.73, '#6a4a86', { ry: (i * Math.PI) / 4 }).box(0, -0.8, 0, 7.9, 0.4, 3.27, '#51346b', { ry: (i * Math.PI) / 4 });
    this.stage = new THREE.Mesh(b.geometry(), blockMaterial);
    this.stage.receiveShadow = true;
    const sun = new THREE.DirectionalLight('#fff3dc', 2.4);
    sun.position.set(-4, 9, 7);
    sun.castShadow = true;
    sun.shadow.mapSize.set(512, 512);
    Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 1, far: 30 });
    this.scene.add(this.stage, sun, new THREE.HemisphereLight('#fff4e2', '#8a6aa8', 1.7));
    this.camera = new THREE.PerspectiveCamera(24, 2, 1, 80);
    this.turn = 0.6;
  }

  /** choice: wie im Spielstand, locked: nur als Silhouette, figure: Figur statt Auto */
  show(choice, locked, figure) {
    if (this.model) this.scene.remove(this.model.root);
    this.figure = figure;
    if (figure) this.model = makeFigure(FIGURES[choice.figure].look, 1.32);
    else {
      this.model = makeCar(choice.car, { paint: choice.paint || VEHICLES[choice.car].paint });
      this.model.root.scale.setScalar(Math.min(1.25, 5.4 / VEHICLES[choice.car].length));
    }
    this.model.cover(locked);
    this.scene.add(this.model.root);
    this.time = 0;
  }

  render(dt) {
    if (!this.model) return;
    const { renderer, aspect } = this.view, { root } = this.model;
    this.time += dt;
    this.turn += dt * 0.55;
    root.rotation.y = this.figure ? 0.45 + Math.sin(this.time * 0.8) * 0.5 : this.turn;
    root.position.y = 0;
    if (this.figure) this.model.pose('lauf', this.time, 6);
    const pop = Math.min(1, this.time * 6); // kleiner Hüpfer beim Wechseln
    this.stage.scale.setScalar(1);
    root.position.y = Math.sin(pop * Math.PI) * 0.35;
    // Das Modell steht in der rechten Bildhälfte, oben ist Platz für die Kopfzeile
    this.camera.aspect = aspect;
    this.camera.position.set(0, 7.4, 17.5);
    this.camera.lookAt(0, 0.4, 0);
    this.camera.setViewOffset(1000 * aspect, 1000, -1000 * aspect * 0.265, 155, 1000 * aspect, 1000);
    renderer.render(this.scene, this.camera);
  }
}
