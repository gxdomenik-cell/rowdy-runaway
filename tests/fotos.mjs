// Fotografiert alle Autos und Figuren für die Garage nach icons/garage.webp.
// Nach Änderungen an den Modellen oder neuen Fahrzeugen laufen lassen: node tests/fotos.mjs [Zieldatei]
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFileSync, writeFileSync } from 'node:fs';

const root = new URL('..', import.meta.url), types = { js: 'text/javascript', html: 'text/html' };
const server = createServer((q, a) => {
  try {
    const path = q.url.split('?')[0];
    a.setHeader('Content-Type', types[path.split('.').pop()] || 'application/octet-stream');
    a.end(path === '/leer.html' ? '<!DOCTYPE html><title>Fotos</title>' : readFileSync(new URL(`.${path}`, root)));
  } catch {
    a.statusCode = 404;
    a.end();
  }
}).listen(0);
await new Promise((ok) => server.once('listening', ok));
const pw = createRequire('/usr/lib/node_modules/')('playwright'), browser = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), page = await browser.newPage();
page.on('pageerror', (e) => console.error(e.message));
await page.goto(`http://localhost:${server.address().port}/leer.html`);
const data = await page.evaluate(async () => {
  const THREE = await import('/vendor/three.module.js'), { makeCar, makeFigure } = await import('/src/models.js'), { VEHICLES, FIGURES, PHOTOS: P } = await import('/src/config.js');
  const SCALE = 2, rows = Math.ceil(P.cars.length / P.cols), W = P.w * P.cols, H = rows * P.h + Math.ceil(P.people.length / P.cols) * P.ph;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(SCALE);
  renderer.setSize(W, H);
  renderer.setScissorTest(true);
  renderer.shadowMap.enabled = true;
  const scene = new THREE.Scene(), sun = new THREE.DirectionalLight('#fff3dc', 2.5), camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 60);
  sun.position.set(-4, 9, 7);
  sun.castShadow = true;
  scene.add(sun, new THREE.HemisphereLight('#fff4e2', '#a98cc4', 1.8));
  const shoot = (root, x, y, w, h, turn, fill) => {
    root.rotation.y = turn;
    scene.add(root);
    root.updateMatrixWorld(true);
    camera.position.set(0, 9, 16);
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld(true);
    // Genau einpassen
    const inv = camera.matrixWorldInverse, v = new THREE.Vector3(), lo = [1e9, 1e9], hi = [-1e9, -1e9];
    root.traverse((m) => {
      if (!m.isMesh) return;
      const p = m.geometry.attributes.position;
      for (let i = 0; i < p.count; i++) {
        v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld).applyMatrix4(inv);
        lo[0] = Math.min(lo[0], v.x); lo[1] = Math.min(lo[1], v.y); hi[0] = Math.max(hi[0], v.x); hi[1] = Math.max(hi[1], v.y);
      }
    });
    const cx = (lo[0] + hi[0]) / 2, cy = (lo[1] + hi[1]) / 2, k = Math.max((hi[0] - lo[0]) / (w * fill), (hi[1] - lo[1]) / (h * fill)) / 2;
    Object.assign(camera, { left: cx - k * w, right: cx + k * w, top: cy + k * h, bottom: cy - k * h });
    camera.updateProjectionMatrix();
    renderer.setViewport(x, H - y - h, w, h);
    renderer.setScissor(x, H - y - h, w, h);
    renderer.render(scene, camera);
    scene.remove(root);
  };
  P.cars.forEach((id, i) => shoot(makeCar(id, { paint: VEHICLES[id].paint }).root, (i % P.cols) * P.w, Math.floor(i / P.cols) * P.h, P.w, P.h, 0.75, 0.9));
  P.people.forEach((id, i) => shoot(makeFigure(FIGURES[id].look).root, (i % P.cols) * P.pw, rows * P.h + Math.floor(i / P.cols) * P.ph, P.pw, P.ph, 0.45, 0.88));
  return renderer.domElement.toDataURL('image/webp', 0.9);
});
await browser.close();
server.close();
const file = process.argv[2] || new URL('../icons/garage.webp', import.meta.url);
writeFileSync(file, Buffer.from(data.split(',')[1], 'base64'));
console.log('Fertig:', String(file), Math.round(data.length * 0.75 / 1024), 'KB');
