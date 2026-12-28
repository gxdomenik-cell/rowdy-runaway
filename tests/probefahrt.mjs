// Automatische Probefahrt. Aufruf: python3 -m http.server 8000 (im Projektordner), dann
//   node tests/probefahrt.mjs [Adresse] [Ordner für Bilder]
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
const { chromium } = createRequire('/usr/lib/node_modules/')('playwright');

const url = process.argv[2] || 'http://localhost:8000/';
const shots = process.argv[3];
if (shots) mkdirSync(shots, { recursive: true });
let failed = 0;
const check = (ok, text, extra = '') => {
  if (!ok) failed++;
  console.log(`${ok ? '✓' : '✗ FEHLER:'} ${text}${extra !== '' ? ` (${extra})` : ''}`);
};

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });

async function phone(name, width, height, query) {
  const context = await browser.newContext({ viewport: { width, height }, hasTouch: true, isMobile: true, deviceScaleFactor: 1, locale: 'de-DE' });
  const page = await context.newPage();
  const errors = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('response', (r) => r.status() >= 400 && errors.push(`${r.status()} ${r.url()}`));
  await page.goto(url + query);
  await page.waitForFunction(() => document.getElementById('los').textContent.startsWith('Tippen'));
  await page.waitForTimeout(500);
  const cdp = await context.newCDPSession(page);
  const touch = (type, points) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([x, y], id) => ({ x, y, id })) });
  const shot = (n) => shots && page.screenshot({ path: `${shots}/${name}-${n}.png` });
  return { page, errors, touch, shot, get: (code) => page.evaluate(code) };
}

/** Bedienung mit echten Berührungen. at(seite) liefert einen Punkt auf dem Bildschirm. */
async function controls(name, width, height, at) {
  const { page, errors, touch, shot, get } = await phone(name, width, height, '?seed=11');
  await shot('start');
  const state = () => get('({ h: rowdy.player.v.h, f: rowdy.player.v.forward, s: rowdy.player.v.steer, state: rowdy.game.state })');
  check((await state()).state === 'menu', `${name}: Startbild`);
  await touch('touchStart', [at(0.5)]);
  await touch('touchEnd', []);
  check((await state()).state === 'ride', `${name}: ein Tipp startet sofort`);
  await get('rowdy.enemies.reset(); rowdy.enemies.wait = 1e9'); // ohne Streifen, sonst schieben sie beim Messen
  await page.waitForTimeout(1200);

  for (const [side, x, sign] of [['links', 0.1, 1], ['rechts', 0.9, -1]]) {
    const a = await state();
    await touch('touchStart', [at(x)]);
    await page.waitForFunction((h) => Math.abs(rowdy.player.v.h - h) > 0.25, a.h, { timeout: 8000 }).catch(() => {});
    const b = await state();
    await touch('touchEnd', []);
    check((b.h - a.h) * sign > 0.2, `${name}: ${side} tippen lenkt nach ${side}`, (b.h - a.h).toFixed(2));
    await page.waitForTimeout(250);
  }
  // Beide Finger: bremsen, dann rückwärts. Danach geht es wieder vorwärts.
  await touch('touchStart', [at(0.1), at(0.9)]);
  const back = await page.waitForFunction(() => rowdy.player.v.forward < -2, null, { timeout: 12000 }).then(() => true, () => false);
  check(back, `${name}: beide Seiten bremsen und fahren rückwärts`, back ? '' : JSON.stringify(await state()));
  await touch('touchEnd', []);
  await page.waitForFunction(() => rowdy.player.v.forward > 5, null, { timeout: 12000 }).catch(() => {});
  check((await state()).f > 4, `${name}: loslassen fährt wieder vorwärts`);
  await shot('fahrt');

  await page.locator('#pause').tap();
  const p = await state();
  check(p.state === 'pause' && Math.abs(p.s) < 0.2, `${name}: Pause-Knopf hält an und lenkt nicht`);
  await shot('pause');
  await page.locator('#weiter').tap();
  check((await state()).state === 'ride', `${name}: Weiter`);

  await get('rowdy.player.hurt(999)');
  await page.waitForFunction(() => rowdy.game.state === 'over');
  await touch('touchStart', [at(0.2)]);
  await touch('touchEnd', []);
  check((await state()).state === 'over', `${name}: versehentliches Tippen beim Unfall startet nicht neu`);
  await page.waitForFunction(() => rowdy.game.overFor > 1.2, null, { timeout: 15000 });
  await shot('ende');
  await touch('touchStart', [at(0.2)]);
  await touch('touchEnd', []);
  const again = await get('({ state: rowdy.game.state, hp: rowdy.player.v.hp, points: Math.floor(rowdy.game.points) })');
  check(again.state === 'ride' && again.hp === 100 && again.points < 3, `${name}: ein Tipp startet neu`);
  check(await get("localStorage.getItem('rowdy-runaway-save') === null"), `${name}: Testrunden zählen nicht als Rekord`);
  check(errors.length === 0, `${name}: keine Fehlermeldungen`, errors.join(' | '));
}

/** Welt und Regeln durchrechnen, ohne Bild */
async function rules() {
  const { page, errors, get } = await phone('regeln', 844, 390, '?seed=4');
  const r = await get(`(() => {
    const out = {}, g = rowdy, w = g.world;
    // Straßen gehen an jeder Kachelgrenze weiter
    let gap = 0;
    for (let line = -20; line < 20; line++) for (const axis of [0, 1]) if (w.isRoad(axis, line)) for (let k = -10; k < 10; k++) gap = Math.max(gap, Math.abs(w.roadAt(axis, line, k * 64 - 1e-6) - w.roadAt(axis, line, k * 64 + 1e-6)));
    out.gap = gap;
    // Nichts Festes auf der Straße, Durchfahrten breit genug, gleicher Startwert ergibt gleiche Welt
    let onRoad = 0; const list = () => [...w.tiles.values()].flatMap((t) => t.solids);
    for (let s = 1; s <= 12; s++) { w.reset(s); w.update(0, 0, 99); for (const c of list()) if (w.roadDistance(c.x, c.z) < 5 + Math.min(c.hw, c.hd)) onRoad++; }
    out.onRoad = onRoad;
    const print = () => { w.reset(77); w.update(0, 0, 99); return JSON.stringify(list().map((c) => [c.x, c.z, c.top])); };
    out.same = print() === print();
    out.height = Math.max(...list().map((c) => c.top));

    // Streifen erscheinen nie im Bild
    let seen = 0, count = 0;
    const E = Object.getPrototypeOf(g.enemies), spawn = E.spawn;
    E.spawn = function (player, world, on) { const ok = spawn.call(this, player, world, on); if (ok) { count++; const v = this.list.at(-1).v; if (on(v.x, v.z) || Math.hypot(v.x - player.v.x, v.z - player.v.z) < 60) seen++; } return ok; };
    let first = 0, x = 0;
    g.restart();
    for (let t = 0; t < 3 && !g.enemies.list.length; t += 0.1) { g.simulate(0.1); first = t; }
    out.first = first;
    for (let i = 0; i < 12; i++) { g.restart(); let s = 0; g.simulate(60, (v, l, wo, ga, t) => { if (Math.random() < 0.05) s = [0, 1, -1][Math.floor(Math.random() * 3)]; return { steer: s, brake: false }; }); }
    out.seen = seen; out.count = count;

    // Frontal gegen ein Haus: Mit einem Finger muss man wieder wegkommen, bevor man geschnappt wird
    const escape = (bot) => { const times = [];
      for (let i = 0; i < 8; i++) { g.restart(); g.enemies.wait = 1e9; const v = g.player.v;
        const c = list().find((c, n) => n >= i && c.top > 2.5 && Math.hypot(c.x - v.x, c.z - v.z) < 100); if (!c) continue;
        const a = c.ry; v.x = c.x + Math.sin(a) * (c.hd + 2); v.z = c.z + Math.cos(a) * (c.hd + 2); v.h = a + Math.PI; v.vx = v.vz = 0; v.w = 0;
        let t = 0; const from = { x: v.x, z: v.z }; while (t < 8 && !(Math.hypot(v.vx, v.vz) > 6 && Math.hypot(v.x - from.x, v.z - from.z) > 4)) { g.simulate(1 / 60, () => bot(t, v)); t += 1 / 60; } times.push(t); }
      return Math.max(...times); };
    out.turnOut = escape(() => ({ steer: 1, brake: false }));
    out.backOut = escape((t) => ({ steer: 1, brake: t < 0.7 }));

    // Speicher: Kacheln und Autos werden wieder freigegeben
    g.restart(); g.simulate(90, () => { g.player.v.hp = 100; g.player.bust = 0; return { steer: 0, brake: false }; });
    out.tiles = w.tiles.size;
    return out;
  })()`);
  check(r.gap < 0.001, 'Straßen laufen durchgehend weiter');
  check(r.onRoad === 0, 'keine Häuser oder Felsen auf der Straße', r.onRoad);
  check(r.same, 'gleicher Startwert ergibt die gleiche Welt');
  check(r.height <= 11, 'nichts ist höher als 11 m', r.height.toFixed(1));
  check(r.first < 1, 'die erste Streife kommt sofort', `${r.first.toFixed(1)} s`);
  check(r.seen === 0 && r.count > 20, 'Streifen erscheinen nie im Bild', `${r.count} geprüft`);
  check(r.turnOut < 2.4, 'von der Wand weglenken geht schnell genug', `${r.turnOut.toFixed(1)} s`);
  check(r.backOut < 2.4, 'zurücksetzen geht schnell genug', `${r.backOut.toFixed(1)} s`);
  check(r.tiles < 45, 'alte Kacheln werden entfernt', r.tiles);

  await get('rowdy.restart()');
  await page.keyboard.down('KeyA');
  await page.waitForTimeout(500);
  check(await get('rowdy.player.v.steer') > 0.3, 'Tastatur: A lenkt links');
  await page.keyboard.up('KeyA');
  await page.keyboard.press('KeyP');
  check(await get('rowdy.game.state') === 'pause', 'Tastatur: P macht Pause');
  await page.keyboard.press('KeyP');
  await get(`Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange'))`);
  check(await get('rowdy.game.state') === 'pause', 'App wechseln macht Pause');
  check(errors.length === 0, 'Regeln: keine Fehlermeldungen', errors.join(' | '));
}

const run = (name, job) => job.catch((e) => check(false, name, e.message.split('\n')[0]));
await Promise.all([
  run('quer', controls('quer', 844, 390, (x) => [844 * x, 230])),
  run('hoch', controls('hoch', 390, 844, (x) => [160, 844 * x])), // links ist beim gedrehten Handy oben
  run('regeln', rules()),
]);
await browser.close();
console.log(failed ? `\n${failed} Prüfungen fehlgeschlagen` : '\nAlles in Ordnung');
process.exit(failed ? 1 : 0);
