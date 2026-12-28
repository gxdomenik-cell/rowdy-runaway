// Automatische Probefahrt. Aufruf: python3 -m http.server 8000 (im Projektordner), dann
//   node tests/probefahrt.mjs [Adresse] [Ordner für Bilder]
import { createRequire } from 'node:module';
import { mkdirSync, readdirSync, readFileSync } from 'node:fs';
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

async function phone(name, width, height, query, prepare) {
  const context = await browser.newContext({ viewport: { width, height }, hasTouch: true, isMobile: true, deviceScaleFactor: 1, locale: 'de-DE' });
  const page = await context.newPage();
  const errors = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('response', (r) => r.status() >= 400 && errors.push(`${r.status()} ${r.url()}`));
  await prepare?.(page);
  await page.goto(url + query);
  await page.waitForFunction(() => document.getElementById('los').textContent.startsWith('Tippen'));
  // Ohne Schatten läuft das Rechnen ohne Grafikchip viel schneller
  if (!shots && query) await page.evaluate('window.rowdy && (rowdy.view.shadows = false, rowdy.ui.measure())');
  await page.waitForTimeout(300);
  const cdp = await context.newCDPSession(page);
  const touch = (type, points) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([x, y], id) => ({ x, y, id })) });
  const shot = (n) => shots && page.screenshot({ path: `${shots}/${name}-${n}.png` });
  return { page, errors, touch, shot, get: (code) => page.evaluate(code) };
}

/** Bedienung mit echten Berührungen. at(seite) liefert einen Punkt auf dem Bildschirm. */
async function controls(name, width, height, at) {
  const { page, errors, touch, shot, get } = await phone(name, width, height, '?seed=11');
  await shot('start');
  const state = () => get('({ h: rowdy.player.car.v.h, f: rowdy.player.car.v.forward, s: rowdy.player.car.v.steer, state: rowdy.state })');
  check((await state()).state === 'menu', `${name}: Startbild`);
  await touch('touchStart', [at(0.5)]);
  await touch('touchEnd', []);
  check((await state()).state === 'ride', `${name}: ein Tipp startet sofort`);
  await get('rowdy.enemies.reset(); rowdy.enemies.wait = 1e9; rowdy.traffic.clear(); rowdy.traffic.wait = 1e9'); // allein, sonst schiebt jemand beim Messen
  await page.waitForTimeout(1200);

  for (const [side, x, sign] of [['links', 0.1, 1], ['rechts', 0.9, -1]]) {
    const a = await state();
    await touch('touchStart', [at(x)]);
    await page.waitForFunction((h) => Math.abs(rowdy.player.car.v.h - h) > 0.25, a.h, { timeout: 8000 }).catch(() => {});
    const b = await state();
    await touch('touchEnd', []);
    check((b.h - a.h) * sign > 0.2, `${name}: ${side} tippen lenkt nach ${side}`, (b.h - a.h).toFixed(2));
    await page.waitForTimeout(250);
  }
  // Beide Finger: bremsen, dann rückwärts. Danach geht es wieder vorwärts.
  await touch('touchStart', [at(0.1), at(0.9)]);
  const back = await page.waitForFunction(() => rowdy.player.car.v.forward < -2, null, { timeout: 12000 }).then(() => true, () => false);
  check(back, `${name}: beide Seiten bremsen und fahren rückwärts`, back ? '' : JSON.stringify(await state()));
  await touch('touchEnd', []);
  await page.waitForFunction(() => rowdy.player.car.v.forward > 5, null, { timeout: 12000 }).catch(() => {});
  check((await state()).f > 4, `${name}: loslassen fährt wieder vorwärts`);
  await shot('fahrt');

  await page.locator('#pause').tap();
  const p = await state();
  check(p.state === 'pause' && Math.abs(p.s) < 0.2, `${name}: Pause-Knopf hält an und lenkt nicht`);
  await shot('pause');
  await page.locator('#weiter').tap();
  check((await state()).state === 'ride', `${name}: Weiter`);

  // Kleine Karte antippen: große Karte öffnet sich und hält das Spiel an
  await page.locator('#karte').tap();
  check((await state()).state === 'pause' && await get("rowdy.ui.page === 'karte' && document.querySelectorAll('#k-blatt .offen').length === 14 && !!document.querySelector('#k-blatt .ich')"), `${name}: kleine Karte öffnet die große`);
  await shot('karte');
  await page.locator('#kartenbild .rund').tap();
  check((await state()).state === 'ride', `${name}: zurück zur Fahrt`);

  // Tür-Knopf: aussteigen, laufen, wieder einsteigen
  const h0 = (await state()).h;
  await page.locator('#tuer').tap();
  await page.waitForFunction(() => rowdy.player.foot, null, { timeout: 5000 });
  await get('rowdy.input.read = () => ({ steer: 0, brake: true })'); // stehen bleiben, sonst läuft die Figur von allein zum Auto
  check(Math.abs((await state()).h - h0) < 0.25, `${name}: Tür-Knopf steigt aus und lenkt nicht`);
  await page.waitForTimeout(700);
  await shot('zu-fuss');
  const size = await get("(() => { const t = document.getElementById('tuer'), r = t.getBoundingClientRect(); return Math.min(r.width, r.height) - 2 * parseFloat(getComputedStyle(t, '::before').top); })()");
  check(size >= 64, `${name}: Tür-Knopf ist groß genug`, `${Math.round(size)} px`);
  await get('(() => { const m = rowdy.player.me, v = rowdy.player.car.v; m.x = v.x + Math.cos(v.h) * 2.3; m.z = v.z - Math.sin(v.h) * 2.3; v.vx = v.vz = 0; })()');
  await page.waitForFunction(() => rowdy.player.near && document.getElementById('tuer').classList.contains('bereit'), null, { timeout: 5000 });
  await page.locator('#tuer').tap({ force: true });
  check(await page.waitForFunction(() => !rowdy.player.foot, null, { timeout: 5000 }).then(() => true, () => false), `${name}: Tür-Knopf steigt ein`);
  await get('delete rowdy.input.read');

  await get('rowdy.player.hurt(999, rowdy)');
  await page.waitForFunction(() => rowdy.state === 'over');
  await touch('touchStart', [at(0.2)]);
  await touch('touchEnd', []);
  check((await state()).state === 'over', `${name}: versehentliches Tippen beim Unfall startet nicht neu`);
  await page.waitForFunction(() => rowdy.overFor > 1.2, null, { timeout: 15000 });
  await shot('ende');
  await touch('touchStart', [at(0.2)]);
  await touch('touchEnd', []);
  const again = await get('({ state: rowdy.state, hp: rowdy.player.car.v.hp, points: Math.floor(rowdy.points) })');
  check(again.state === 'ride' && again.hp === 100 && again.points < 3, `${name}: ein Tipp startet neu`);
  check(await get("localStorage.getItem('rowdy-runaway-save') === null"), `${name}: Testrunden zählen nicht als Rekord`);
  check(errors.length === 0, `${name}: keine Fehlermeldungen`, errors.join(' | '));
}

/** Rechnet Code auf einer Seite durch, ohne Bild. Hilfen: g, w, v() Auto des Spielers, list() feste Körper, hold(s) stehen bleiben */
const HELP = `const g = rowdy, w = g.world, K = g.K, v = () => g.player.car.v, out = {};
  const list = (k = 'solids') => [...w.tiles.values()].flatMap((t) => t[k]);
  const quiet = () => { g.enemies.wait = g.enemies.block = g.enemies.airWait = 1e9; };
  const brake = (g) => ({ steer: 0, brake: g.player.foot || g.player.car.v.forward > 0.5 });
  const put = (x, z, h = 0, pace = 0) => { Object.assign(v(), { x, z, px: x, pz: z, h, w: 0, steer: 0, y: 0, vy: 0, air: false, vx: Math.sin(h) * pace, vz: Math.cos(h) * pace }); w.update(x, z, 99); };
  const water = (deep = -70) => { const p = K.piers.find((p) => p.big); for (let d = p.hd; ; d += 4) if (K.coast(p.x + p.dx * d, p.z + p.dz * d) < deep) return { x: p.x + p.dx * d, z: p.z + p.dz * d }; };
  const wall = (n = 0) => K.lots.filter((o) => o.kind === 'haus' && o.biome === 'land' && K.roadEdge(o.x, o.z) > 8)[n * 9]; // freistehendes Haus`;
const calc = async (name, query, code) => {
  const { page, errors, get } = await phone(name, 844, 390, query);
  const r = await get(`(() => { ${HELP} ${code} return out; })()`);
  return { page, errors, get, r };
};

async function terrain() {
  const { errors, r } = await calc('welt', '?seed=4', `
    // Alle Straßen hängen zusammen, von jeder Kreuzung kommt man überall hin
    const seen = new Set([K.nodes.find((n) => n.edges.length)]); for (const n of seen) for (const e of n.edges) if (e.kind !== 'weg') seen.add(e.a).add(e.b);
    out.lost = K.nodes.filter((n) => !seen.has(n) && n.edges.some((e) => e.kind !== 'weg')).length; out.km = K.edges.reduce((n, e) => n + e.len, 0) / 1000;
    // Nichts Festes auf der Straße, keine Häuser im Wasser. Geprüft an allen Städten, Dörfern und besonderen Orten
    out.wrong = out.count = 0; out.bad = [];
    for (const p of [...K.TOWNS, ...K.ORTE]) { w.update(p.x, p.z, 99); for (const c of [...list(), ...list('ramps')]) { if (c.sea) continue; out.count++; const drown = w.surface(c.x, c.z) === 'wasser' && c.kind !== 'rock'; if (K.roadEdge(c.x, c.z) < Math.min(c.hw, c.hd) - 0.4 || drown) out.wrong++, out.bad.push([p.name, c.kind, Math.round(c.x), Math.round(c.z), drown]); } }
    // Hohe Häuser verdecken die Straße dahinter nicht
    out.tall = Math.max(...K.lots.map((o) => o.floors || 0)); out.hides = K.lots.filter((o) => ['block', 'turm'].includes(o.kind) && o.floors > 1 && o.floors * 2.9 > o.high).length;
    // Startplätze: immer auf der Straße, jede Runde woanders, alle Gegenden
    const starts = [], where = {}; for (let s = 1; s <= 300; s++) { w.reset(s); const p = w.start(); starts.push(p); const b = K.biomeAt(p.x, p.z); where[b] = (where[b] || 0) + 1; }
    out.offRoad = starts.filter((p) => K.roadEdge(p.x, p.z) > -1).length; out.where = where; out.spread = new Set(starts.map((p) => Math.round(p.x / 100) + ',' + Math.round(p.z / 100))).size;
    const print = () => { w.reset(77); w.update(0, 0, 99); return JSON.stringify(list().map((c) => [c.x, c.z, c.top])); };
    out.same = print() === print();
    // Besondere Orte: Das versteckte Fahrzeug steht frei
    out.secret = []; for (const o of K.ORTE.filter((o) => o.car)) { g.traffic.clear(); w.reset(1); w.update(o.x, o.z, 99); const e = g.traffic.list.find((e) => e.secret === o.id); out.secret.push(e && e.kind === o.car && list().every((c) => c.sea || Math.hypot(c.x - e.v.x, c.z - e.v.z) > 3.2) ? 'ok' : o.id); }
    // Speicher: Kacheln und Autos werden wieder freigegeben
    g.restart(); g.simulate(60, () => { v().hp = 100; g.player.hearts = 5; g.player.bust = 0; return { steer: 0, brake: false, door: g.player.foot }; });
    out.tiles = w.tiles.size; out.cars = g.cars.length; out.things = g.view.scene.children.length;`);
  check(r.lost === 0 && r.km > 40, 'alle Straßen hängen zusammen', `${r.km.toFixed(0)} km`);
  check(r.wrong === 0, 'keine Häuser, Felsen oder Schanzen auf Straße oder Wasser', `${r.count} geprüft${r.wrong ? `, falsch: ${JSON.stringify(r.bad.slice(0, 6))}` : ''}`);
  check(r.hides === 0 && r.tall > 14, 'Hochhäuser verdecken keine Straße', `bis ${r.tall} Stockwerke`);
  check(r.same, 'die Karte ist immer gleich');
  check(r.offRoad === 0 && r.spread > 150 && ['stadt', 'land', 'wueste', 'schnee'].every((b) => r.where[b] > 20), 'jede Runde beginnt woanders auf einer Straße', JSON.stringify(r.where));
  check(r.secret.length === 5 && r.secret.every((q) => q === 'ok'), 'die versteckten Fahrzeuge stehen frei', r.secret.join());
  check(r.tiles < 45 && r.cars < 70 && r.things < 260, 'Altes wird entfernt', `${r.tiles} Kacheln, ${r.cars} Autos, ${r.things} Teile`);
  check(errors.length === 0, 'Welt: keine Fehlermeldungen', errors.join(' | '));
}

async function hunt() {
  const { errors, r } = await calc('jagd', '?test', `
    // Verfolger erscheinen nie im Bild
    out.seen = out.count = 0;
    const E = Object.getPrototypeOf(g.enemies), add = E.add;
    E.add = function (kind, x, z, ...more) { out.count++; const t = g.player.target; if (g.onScreen(x, z) || Math.hypot(x - t.x, z - t.z) < 60) out.seen++; return add.call(this, kind, x, z, ...more); };
    // Jeder Angriff ist vorher lange genug markiert
    const A = Object.getPrototypeOf(g.attacks), mark = A.mark; out.warn = 99; out.marks = 0;
    A.mark = function (x, z, r, hit, o = {}) { const t = g.time + (o.delay || 0); out.marks++; return mark.call(this, x, z, r, (...a) => { out.warn = Math.min(out.warn, g.time - t); hit(...a); }, o); };
    g.restart(); let first = 9; g.simulate(3, () => { if (g.enemies.list.length) first = Math.min(first, g.time); return { steer: 0, brake: false }; }); out.first = first;
    const kinds = new Set(), end = {}; let s = 0, blocks = 0;
    for (const level of [0, 1, 1, 2, 2, 3, 4, 4, 5, 5]) { g.restart(); g.enemies.reset(); g.level = level; g.points = [0, 800, 1500, 2400, 3600, 5200][level];
      const x = g.simulate(30, () => { for (const e of g.enemies.list) { kinds.add(e.kind); if (e.block) blocks++; } for (const a of g.enemies.air) kinds.add(a.kind); if (level > 1) { v().hp = Math.max(v().hp, 40); } if (Math.random() < 0.05) s = [0, 1, -1][Math.floor(Math.random() * 3)]; return { steer: s, brake: false, door: (g.player.foot && !!g.player.near) || Math.random() < 0.01 }; }); end[x.reason] = 1; }
    out.kinds = [...kinds].sort().join(' '); out.blocks = blocks > 0;
    // Freie Strecke: Die Polizei holt jedes Auto ein, auch das schnellste mit Turbo
    E.add = add;
    const near = w.near, surface = w.surface, wet = w.hasWater; w.near = () => 0; w.surface = () => 'road'; w.hasWater = () => false; out.catch = {};
    for (const [car, turbo] of [['knubbel', 0], ['zitronenpfeil', 0], ['zitronenpfeil', 1]]) { g.restart(); g.enemies.wait = g.enemies.block = g.enemies.airWait = 1e9; g.traffic.clear(); g.traffic.wait = 1e9;
      const o = K.ORTE.find((o) => o.id === 'knochen'); g.player.reset({ x: o.x, z: o.z, h: -1.6 }, { car, figure: 'kalle', upgrades: { motor: 3 } }); if (turbo) g.player.collect('turbo'); g.player.car.v.vx = -30; let e = null, at = 0, t = 0;
      g.simulate(12, () => { t += 1 / 60; const v = g.player.car.v; if (turbo && g.player.power[0]) g.player.power[0].left = 9; if (t > 1 && !e) e = g.enemies.add('streife', v.x + 45, v.z, -1.57, 28); if (e && !at && Math.hypot(e.v.x - v.x, e.v.z - v.z) < 7) at = t - 1; return { steer: 0, brake: false }; }); out.catch[car + (turbo ? ' mit Turbo' : '')] = +at.toFixed(1); }
    Object.assign(w, { near, surface, hasWater: wet });`);
  check(Object.values(r.catch).every((t) => t > 0 && t < 7), 'die Polizei holt jedes Auto ein, 45 m Vorsprung', Object.entries(r.catch).map(([k, t]) => `${k} ${t} s`).join(', '));
  check(r.first < 2, 'der erste Streifenwagen kommt sofort', `${r.first.toFixed(1)} s`);
  check(r.seen === 0 && r.count > 20, 'Verfolger erscheinen nie im Bild', `${r.count} geprüft`);
  check(['gelaende', 'heli', 'kampfheli', 'mannschaft', 'panzer', 'streife', 'ufo'].every((q) => r.kinds.includes(q)) && r.blocks, 'alle Arten von Verfolgern und Sperren kommen vor', r.kinds);
  check(r.warn >= 1.18 && r.marks > 10, 'Angriffe sind mindestens 1,2 s vorher markiert', `${r.warn.toFixed(2)} s bei ${r.marks} Angriffen`);
  check(errors.length === 0, 'Jagd: keine Fehlermeldungen', errors.join(' | '));
}

async function onFoot() {
  const { errors, r } = await calc('fuss', '?seed=5', `
    const p = g.player;
    // Stehen bleiben im Auto: Polizisten ziehen einen heraus, erst wer dann festgehalten wird, hat verloren
    g.restart(); let warned = 0, outAt = 0, still = 0; const a = g.simulate(60, (g) => { if (p.bust > 0) warned += 1 / 60; if (p.foot && !outAt) outAt = g.time; if (!p.foot) p.car.v.hp = 100; return brake(g); }); out.stand = a.reason; out.warned = warned; out.outAt = outAt; out.after = p.time - outAt;
    // Streifenwagen direkt daneben, aber niemand steigt aus: nichts passiert
    g.restart(); quiet(); g.simulate(0.5, brake); const near = g.enemies.add('streife', p.car.v.x + 4, p.car.v.z, 0, 0); near.v.type.crew = 0; let most = 0; g.simulate(8, () => { p.car.v.vx = p.car.v.vz = 0; p.car.v.hp = 100; most = Math.max(most, p.bust); return { steer: 0, brake: false }; }); out.beside = !p.foot && g.state === 'ride' && most === 0;
    // Wegfahren schüttelt sie ab
    g.restart(); quiet(); g.simulate(3, brake); const cop = () => g.people.add('polizist', p.car.v.x + Math.cos(p.car.v.h) * 2, p.car.v.z - Math.sin(p.car.v.h) * 2, 0); cop(); g.simulate(0.8, () => { p.car.v.vx = p.car.v.vz = 0; return { steer: 0, brake: false }; }); out.pulled = p.bust; Object.assign(p.car.v, { vx: Math.sin(p.car.v.h) * 12, vz: Math.cos(p.car.v.h) * 12 }); g.simulate(1.2); out.away = !p.foot && p.bust === 0;
    // Festgehalten: schnelles Tippen befreit, danach ist kurz Ruhe
    g.restart(); quiet(); g.simulate(3, brake); g.simulate(0.05, () => ({ steer: 0, brake: true, door: !p.foot })); g.simulate(1, brake); g.people.add('polizist', p.me.x + 1, p.me.z, 0); let held = 0, k = 0; g.simulate(3, () => { if (p.held) held++; return { steer: p.held && k++ % 10 < 5 ? 1 : 0, brake: !p.held }; }); out.free = held > 5 && held < 120 && g.state === 'ride' && p.grabs > 0;
    // Aussteigen: Polizisten kommen heraus und schnappen zu
    g.restart(); let cops = 0; const b = g.simulate(40, (g, t) => { cops = Math.max(cops, g.people.officers.length); return { ...brake(g), door: t > 1 && !p.foot }; }); out.cops = cops; out.foot = b.reason;
    // Ein besetztes Einsatzfahrzeug klauen: Es gehört danach dem Spieler
    g.restart(); quiet(); g.simulate(1, brake); const e = g.enemies.add('streife', p.car.v.x + 6, p.car.v.z, 0, 0); e.v.engine = 0; g.simulate(0.05, () => ({ steer: 0, brake: true, door: true }));
    Object.assign(p.me, { x: e.v.x + 2, z: e.v.z, dazed: 0, y: 0 }); g.simulate(0.05, brake); g.simulate(0.02, () => ({ steer: 0, brake: true, door: true }));
    out.stolen = p.car === e && !p.foot && !g.enemies.list.includes(e) && g.round.stats.geklaut === 1; const x0 = v().x, z0 = v().z; g.simulate(1.5); out.drives = Math.hypot(v().x - x0, v().z - z0) > 5;
    // Ins Wasser: Auto geht unter, der Spieler schwimmt, nach etwa 8 Sekunden kommen Angriffe
    g.restart(); quiet(); const q = water(); put(q.x, q.z); const car = p.car; g.simulate(0.3, brake); out.swims = p.foot && p.swim > 0; g.simulate(1.5, brake); out.sunk = !g.traffic.list.includes(car);
    let at = 0; g.simulate(11, () => { if (!at && g.attacks.list.length) at = p.swim; return { steer: 1, brake: false }; }); out.bombs = at; out.noBust = p.bust === 0;
    // Verfolger gehen ebenfalls unter und zählen
    g.restart(); quiet(); put(q.x + 30, q.z); g.simulate(0.1, brake); const s = g.enemies.add('streife', q.x, q.z, 0, 0); s.touched = 9; g.simulate(2, brake); out.drowned = !g.enemies.list.includes(s) && g.round.destroyed === 1;
    // Badewanne schwimmt
    g.restart(); quiet(); p.reset({ x: q.x, z: q.z, h: 0 }, { car: 'badewanne', figure: 'kalle' }); g.simulate(1, brake); out.tub = !p.foot && v().sink === 0;
    // Power-ups: höchstens zwei gleichzeitig, Reparatur geht immer
    g.restart(); quiet(); out.power = [p.collect('schild'), p.collect('turbo'), p.collect('stoerer'), p.collect('reparatur'), p.power.length].join(); v().hp = 50; p.hurt(20, g); out.shield = v().hp === 50; g.simulate(6.2, brake); out.powerOff = p.power.length;
    // Mehrere Polizisten steigen im selben Moment wieder ein
    g.restart(); quiet(); g.simulate(0.1, brake); const van = g.enemies.add('mannschaft', p.car.v.x + 9, p.car.v.z, 0, 0); g.simulate(0.05, () => ({ steer: 0, brake: true, door: true })); g.simulate(0.3, brake); out.crew = g.people.officers.length;
    p.enter(p.car, g); g.people.officers.forEach((o) => Object.assign(o, { x: van.v.x + 1.7, z: van.v.z, dazed: 0 })); p.car.v.vx = 0; p.car.v.vz = 20; g.simulate(1); out.back = g.people.officers.length === 0 && g.enemies.list.includes(van);
    // Herzen
    g.restart(); quiet(); g.simulate(0.1, () => ({ steer: 0, brake: true, door: !p.foot })); for (let i = 0; i < 5; i++) { p.hurtPause = 0; p.hurt(20, g); } g.simulate(0.1, brake); out.ko = g.reason;`);
  check(r.stand === 'geschnappt' && r.outAt > 0 && r.after > 2.5 && r.warned > 2.5, 'stehen bleiben: erst aus dem Auto gezogen, dann festgehalten', `${r.after.toFixed(1)} s dazwischen, ${r.warned.toFixed(1)} s Balken`);
  check(r.beside, 'eine Streife, die nur daneben steht, beendet die Runde nicht');
  check(r.pulled > 0.2 && r.away, 'wegfahren schüttelt Polizisten an der Tür ab');
  check(r.free, 'festgehalten: schnelles Tippen befreit');
  check(r.cops > 0 && r.foot === 'geschnappt', 'zu Fuß: Polizisten steigen aus und schnappen zu', `${r.cops} Polizisten`);
  check(r.stolen && r.drives, 'Einsatzfahrzeug klauen und damit losfahren');
  check(r.swims && r.sunk, 'Auto versinkt, der Spieler schwimmt');
  check(r.bombs > 7 && r.bombs < 10 && r.noBust, 'im Wasser kommen nach etwa 8 s Angriffe', `${r.bombs.toFixed(1)} s`);
  check(r.drowned, 'Verfolger versinken auch und zählen');
  check(r.tub, 'die Badewanne schwimmt');
  check(r.power === 'true,true,false,true,2' && r.shield && r.powerOff === 0, 'Power-ups: höchstens zwei, Schild schützt', r.power);
  check(r.crew === 2 && r.back, 'Polizisten steigen wieder ein und jagen weiter');
  check(r.ko === 'ausgeknockt', 'keine Herzen mehr: ausgeknockt');
  check(errors.length === 0, 'Zu Fuß: keine Fehlermeldungen', errors.join(' | '));
}

async function driving() {
  const { page, errors, get, r } = await calc('fahren', '?seed=4', `
    // Frontal gegen ein Haus: Mit einem Finger muss man wieder wegkommen, bevor man geschnappt wird
    const escape = (bot) => { const times = [];
      for (let i = 0; i < 8; i++) { g.restart(); quiet(); const c = wall(i);
        const a = c.ry; put(c.x + Math.sin(a) * (c.hd + 2), c.z + Math.cos(a) * (c.hd + 2), a + Math.PI);
        let t = 0; const from = { x: v().x, z: v().z }; while (t < 8 && !(Math.hypot(v().vx, v().vz) > 6 && Math.hypot(v().x - from.x, v().z - from.z) > 4)) { g.simulate(1 / 60, () => bot(t)); t += 1 / 60; } times.push(t); }
      return Math.max(...times); };
    out.turnOut = escape(() => ({ steer: 1, brake: false }));
    out.backOut = escape((t) => ({ steer: 1, brake: t < 0.7 }));
    // Schanze: springen und heil landen
    g.restart(); quiet(); const free = (s) => list().every((c) => Math.hypot(c.x - s.x, c.z - s.z) > 26); let s; for (const e of K.edges) { if (e.kind !== 'land') continue; const p = K.along(e, e.len / 2); w.update(p.x, p.z, 99); if ((s = list('ramps').find(free))) break; } put(s.x - s.sin * 14, s.z - s.cos * 14, s.ry, 22); const hp = v().hp; g.simulate(1.7); out.jump = g.round.stats.spruenge || 0; out.landed = v().hp > hp - 25;
    // Im Kreis fahren bringt keine Punkte, geradeaus schon
    const calm = () => { g.enemies.reset(); g.traffic.clear(); quiet(); g.traffic.wait = 1e9; };
    g.restart(); calm(); const e = K.edges.filter((e) => e.kind === 'land').sort((a, b) => b.len - a.len)[0], q = K.along(e, 40); put(q.x, q.z, Math.atan2(q.dx, q.dz)); g.points = 0;
    const follow = () => { calm(); const t = K.projectOn(e, v().x, v().z), a = K.along(e, t + 14), d = Math.atan2(a.x - v().x, a.z - v().z) - v().h, k = Math.atan2(Math.sin(d), Math.cos(d)); return { steer: Math.abs(k) < 0.06 ? 0 : Math.sign(k), brake: false }; };
    g.simulate(12, follow); out.ahead = g.points;
    // Kreise auf freier Fläche: Nach der ersten Runde ist Schluss
    const yard = K.ORTE.find((o) => o.id === 'knochen'); g.restart(); calm(); put(yard.x + 60, yard.z + 60); g.simulate(6, () => (calm(), { steer: 1, brake: false })); const c0 = g.points; g.simulate(20, () => (calm(), v().hp = 100, { steer: 1, brake: false })); out.circle = g.points - c0;
    // Alle Fahrzeuge fahren, jedes anders
    out.cars = {}; for (const kind of ['knubbel', 'familienkutsche', 'pritsche', 'gelbeeile', 'paketblitz', 'donnerbolzen', 'duenenfloh', 'flachmann', 'zitronenpfeil', 'linie13', 'muellmops', 'loeschzug', 'stampfer', 'eiswagen', 'badewanne', 'toaster', 'wurstmobil', 'rennsofa', 'goldesel', 'schneeflitzer']) {
      g.restart(); quiet(); g.traffic.clear(); g.traffic.wait = 1e9; w.update(yard.x + 60, yard.z, 99); g.player.reset({ x: yard.x + 60, z: yard.z, h: 0 }, { car: kind, figure: 'kalle' }); let top = 0; g.simulate(4, (g, t) => { top = Math.max(top, v().forward); return { steer: t > 2.6 ? 1 : 0, brake: false }; }); out.cars[kind] = +top.toFixed(1); }`);
  check(r.turnOut < 2.4, 'von der Wand weglenken geht schnell genug', `${r.turnOut.toFixed(1)} s`);
  check(r.backOut < 2.4, 'zurücksetzen geht schnell genug', `${r.backOut.toFixed(1)} s`);
  check(r.jump === 1 && r.landed, 'Sprung über eine Schanze zählt');
  check(r.ahead > 70 && r.circle < 12, 'im Kreis fahren bringt keine Punkte', `12 s Landstraße: ${r.ahead.toFixed(0)}, 20 s im Kreis: ${r.circle.toFixed(0)}`);
  const tops = Object.values(r.cars);
  check(tops.length === 20 && tops.every((t) => t > 15), 'alle 20 Fahrzeuge fahren', `${Math.min(...tops)} bis ${Math.max(...tops)} m/s`);

  await get('rowdy.restart()');
  await page.keyboard.down('KeyA');
  await page.waitForTimeout(500);
  check(await get('rowdy.player.car.v.steer') > 0.3, 'Tastatur: A lenkt links');
  await page.keyboard.up('KeyA');
  check(await get("rowdy.sound.ctx.state") === 'running', 'der Ton läuft nach der ersten Eingabe');
  await page.keyboard.press('KeyP');
  check(await get('rowdy.state') === 'pause', 'Tastatur: P macht Pause');
  check(await page.waitForFunction(() => rowdy.sound.ctx.state === 'suspended', null, { timeout: 4000 }).then(() => true, () => false), 'in der Pause ist es still');
  await get("document.querySelector('#pausenbild [data-schalter=music]').click()");
  check(await get('rowdy.saved.settings.music') === false && await get("document.querySelector('#einstellungen [data-schalter=music]').getAttribute('aria-checked')") === 'false', 'Musik lässt sich einzeln ausschalten');
  await page.keyboard.press('KeyP');
  await get(`Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange'))`);
  check(await get('rowdy.state') === 'pause', 'App wechseln macht Pause');
  check(errors.length === 0, 'Fahren: keine Fehlermeldungen', errors.join(' | '));
}

/** Garage, Missionen und Spielstand */
async function collecting() {
  const { page, errors, get } = await phone('sammeln', 667, 325, '?seed=3&geld=500');
  const tap = (sel) => get(`document.querySelector('${sel}').click()`), fits = (sel) => get(`(() => { const r = document.querySelector('${sel}').getBoundingClientRect(), p = document.querySelector('#g-tafel').getBoundingClientRect(); return r.bottom <= p.bottom + 1 && r.right <= p.right + 1; })()`);
  await tap('[data-geh=onGarage]');
  check(await get("rowdy.ui.page === 'garage' && document.querySelectorAll('#g-wahl .karte').length === 20"), 'Garage zeigt alle Fahrzeuge auf einen Blick');
  check(await fits('#g-los'), 'Garage passt auch auf kleine Handys');
  await tap('#g-bau');
  await tap('.ausbau');
  await tap('.farbe:nth-child(3)');
  await get('for (let i = 0; i < 6; i++) rowdy.garage.browse(1)'); // Dünenfloh, 340
  await page.waitForTimeout(300);
  await tap('#g-los');
  const s = await get('rowdy.saved');
  check(s.money === 120 && s.cars.join() === 'knubbel,duenenfloh' && s.upgrades.knubbel.motor === 1 && s.paint.knubbel, 'kaufen, verbessern, lackieren', `${s.money} Münzen übrig`);
  await get('rowdy.garage.browse(1)');
  await tap('#g-los');
  check(await get('rowdy.saved.money') === 120, 'ohne Geld kein Kauf');
  await get('rowdy.garage.browse(-1)');
  await tap('#g-los');
  check(await get('rowdy.player.car.kind') === 'duenenfloh', 'das gewählte Auto fährt mit');
  // Zählen, belohnen, freischalten
  const m = await get(`import('./src/save.js').then((q) => { const s = q.fresh(); const a = q.addRound(s, { km: 6, sterne: 3, schwimmzeit: 61 }).map((m) => m.id), b = q.addRound(s, { km: 5, sterne: 1 }).map((m) => m.id);
    const c = q.claimable(s); const ok = c.map((m) => q.claim(s, m)).every(Boolean), twice = c.some((m) => q.claim(s, m)); return { a, b, ok, twice, s }; })`);
  check(m.a.includes('schwimmer') && m.b.join() === 'fahrer1' && m.s.stats.sterne === 3, 'Missionen zählen über Runden', JSON.stringify(m.s.stats));
  check(m.ok && !m.twice && m.s.money > 0 && m.s.cars.includes('badewanne'), 'Belohnung gibt es genau einmal, Badewanne wird freigeschaltet');
  check(await get("localStorage.getItem('rowdy-runaway-save') === null"), 'Testrunden werden nicht gespeichert');
  // Spielstand aus Version 2: aus 10 Stufen werden 6 Sterne, nichts geht verloren
  const two = await get(`(async () => { const q = await import('./src/save.js'), kept = localStorage.getItem('rowdy-runaway-save'); localStorage.setItem('rowdy-runaway-save', JSON.stringify({ version: 2, best: 900, rounds: 12, money: 77, cars: ['knubbel', 'rennsofa', 'pritsche'], car: 'pritsche', figures: ['kalle'], figure: 'kalle', upgrades: { pritsche: { motor: 2 } }, paint: {}, stats: { km: 31, stufe: 7 }, claimed: ['stufe4', 'fahrer1'], settings: { music: false, sound: true, shadows: true } })); const s = q.load(); kept === null ? localStorage.removeItem('rowdy-runaway-save') : localStorage.setItem('rowdy-runaway-save', kept); return s; })()`);
  check(two.version === 3 && two.money === 77 && two.car === 'pritsche' && two.cars.length === 3 && two.upgrades.pritsche.motor === 2 && two.stats.km === 31 && two.stats.sterne === 5 && two.found.join() === 'wohnzimmer' && two.claimed.join() === 'stern2,fahrer1' && two.settings.music === false, 'Spielstand von gestern wird vollständig übernommen', JSON.stringify(two.stats));
  // Alter Spielstand aus Version 1 bleibt erhalten
  await get(`localStorage.setItem('rowdy-runaway-save', '{"version":1,"best":321,"rounds":4}')`);
  await page.goto(url);
  await page.waitForFunction(() => document.getElementById('los').textContent.startsWith('Tippen'));
  check(await get("document.getElementById('rekord').textContent") === 'Rekord 321', 'alter Rekord bleibt erhalten');
  check(await get('window.rowdy === undefined'), 'ohne Testparameter gibt es keinen Testzugang');
  await tap('[data-geh=onGarage]');
  await tap('#g-wahl .karte');
  const now = await get("JSON.parse(localStorage.getItem('rowdy-runaway-save'))");
  check(now.version === 3 && now.best === 321 && now.rounds === 4 && now.cars.join() === 'knubbel', 'alter Spielstand wird umgewandelt');
  check(errors.length === 0, 'Sammeln: keine Fehlermeldungen', errors.join(' | '));
}

/** App-Paket: Dateiliste vollständig, offline spielbar, neue Version nur im Startbild */
async function packaged() {
  const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
  const sw = read('sw.js'), version = /VERSION = '([^']+)'/, manifest = JSON.parse(read('manifest.webmanifest'));
  check(sw.match(version)[1] === read('src/config.js').match(version)[1], 'Cache-Version passt zur Spielversion', sw.match(version)[1]);
  const names = sw.match(/\[('attacks'[^\]]*)\]/)[1].match(/[a-z]+/g), real = readdirSync(new URL('../src', import.meta.url)).map((f) => f.replace('.js', ''));
  check(names.sort().join() === real.sort().join(), 'alle Spieldateien sind offline dabei', `${real.length} Dateien`);
  check(manifest.orientation === 'landscape' && manifest.display === 'fullscreen' && manifest.icons.length === 3, 'Manifest: Querformat und Vollbild');
  const { page, errors, get } = await phone('paket', 667, 325, '?sw');
  await get('navigator.serviceWorker.ready.then(() => 1)');
  await page.waitForFunction(() => navigator.serviceWorker.controller);
  const context = page.context();
  await context.setOffline(true);
  await page.goto(url);
  check(await page.waitForFunction(() => document.getElementById('los').textContent.startsWith('Tippen'), null, { timeout: 15000 }).then(() => true, () => false), 'das Spiel startet ohne Internet');
  await page.goto(`${url}datenschutz.html`);
  check(await get('document.querySelector("h1").textContent') === 'Datenschutz', 'Datenschutzseite geht auch ohne Internet');
  await page.goto(`${url}impressum.html`);
  check(await get('document.querySelector("h1").textContent') === 'Impressum', 'Impressum ist erreichbar');
  await context.setOffline(false);
  check(errors.length === 0, 'Paket: keine Fehlermeldungen', errors.join(' | '));
}

/** Bestenliste: Prüfungen der Edge Function und die Anzeige im Spiel, mit nachgestelltem Server */
async function board() {
  const { CARS, LEVELS, pruefe, Bremse } = await import('../supabase/functions/eintragen/pruefen.js');
  const config = await import('../src/config.js');
  check(CARS.slice().sort().join() === Object.keys(config.VEHICLES).filter((k) => config.VEHICLES[k].group !== 'polizei' && config.VEHICLES[k].group !== 'boot').sort().join() && LEVELS.join() === config.LEVELS.map((l) => l.from).join(), 'Server kennt dieselben Fahrzeuge und Stufen');
  check(!config.ONLINE.key || config.ONLINE.key.startsWith('sb_publishable_'), 'im Code steht kein geheimer Schlüssel');
  const good = { name: 'Turbo Oma', punkte: 812, stufe: 2, fahrzeug: 'knubbel', sekunden: 95 };
  const bad = [{ name: 'ab' }, { name: 'viel zu langer Name' }, { name: '<b>x</b>' }, { name: 'mail@web.de' }, { name: '12345' }, { name: 'H1tler' }, { name: 'Hurensohn' }, { name: 'A r s c h' }, { name: 7 }, { punkte: 50000 }, { punkte: 812.5 }, { punkte: -3 }, { stufe: 5 }, { sekunden: 0 }, { sekunden: 1e9 }, { sekunden: NaN }, { fahrzeug: 'panzer' }];
  const passed = bad.filter((b) => pruefe({ ...good, ...b }).eintrag);
  check(!passed.length && !pruefe(null).eintrag, 'falsche Einträge werden abgelehnt', JSON.stringify(passed));
  const names = ['Marschall', 'Barsch Bernd', 'Knubbel-Kid', 'Dino 2010', 'Größter Fan', 'Rasse Hase', 'Sachsen'].filter((name) => !pruefe({ ...good, name }).eintrag);
  check(!names.length && Object.keys(pruefe({ ...good, name: '  Turbo   Oma ', geheim: 1 }).eintrag).join() === 'name,punkte,stufe,fahrzeug', 'harmlose Namen gehen durch, gespeichert wird nur das Nötige', names.join());
  const brake = new Bremse(2, 1000);
  check(brake.darf('a', 0) && brake.darf('a', 1) && !brake.darf('a', 2) && brake.darf('b', 2) && brake.darf('a', 1500), 'Bremse gegen Massen-Einträge');

  // Die echte Funktion laufen lassen, nur Datenbank und Laufzeit sind nachgestellt
  const rows = [{ name: '<img src=x onerror=alert(1)>', punkte: 2400, stufe: 4, fahrzeug: 'stampfer' }];
  let serve, calls = [];
  const env = { SUPABASE_URL: 'https://datenbank.test', SUPABASE_SECRET_KEYS: '{"default":"sb_secret_test"}' };
  globalThis.Deno = { serve: (f) => (serve = f), env: { get: (k) => env[k] } };
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (to, o) => {
    if (!String(to).startsWith(env.SUPABASE_URL)) return realFetch(to, o);
    const b = JSON.parse(o.body);
    calls.push(o.headers);
    rows.push({ name: b.p_name, punkte: b.p_punkte, stufe: b.p_stufe, fahrzeug: b.p_fahrzeug });
    return Response.json('ok');
  };
  await import('../supabase/functions/eintragen/index.ts');
  let online = true;
  const prepare = async (page) => {
    await page.route('**/src/config.js', async (r) => r.fulfill({ contentType: 'text/javascript', body: (await (await r.fetch()).text()).replace(/ONLINE = \{[^}]*\}/, "ONLINE = { url: 'https://liste.test', key: 'sb_publishable_test' }") }));
    await page.route('**/src/main.js', async (r) => r.fulfill({ contentType: 'text/javascript', body: (await (await r.fetch()).text()).replace('if (testRun) {', 'if (true) {') }));
    await page.route('https://liste.test/**', async (r) => {
      if (!online) return r.abort();
      const q = r.request(), cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };
      if (q.url().includes('/rest/')) return r.fulfill({ json: rows.slice().sort((a, b) => b.punkte - a.punkte), headers: cors });
      const a = await serve(new Request(q.url(), { method: q.method(), headers: { origin: 'http://localhost:8000' }, body: q.postData() ?? undefined }));
      return r.fulfill({ status: a.status, headers: Object.fromEntries(a.headers), body: await a.text() });
    });
  };
  const { page, errors, get, shot } = await phone('liste', 667, 325, '', prepare);
  const says = (text) => page.waitForFunction((t) => document.getElementById('b-meldung').textContent.includes(t), text, { timeout: 5000 }).then(() => true, () => false);
  await get('rowdy.startRide()');
  await get('rowdy.simulate(9, () => ({ steer: 0 })); rowdy.player.car.v.hp = rowdy.player.hearts = 0; rowdy.simulate(1)');
  check(await get('rowdy.state') === 'over' && await get("!document.querySelector('#ende [data-geh=onBoard]').hidden"), 'nach der Runde gibt es den Knopf zum Eintragen');
  if (shots) await page.waitForTimeout(1500);
  await shot('ende');
  await get("document.querySelector('#ende [data-geh=onBoard]').click()");
  await page.waitForSelector('.platz');
  check(await get("document.querySelector('.platz b').textContent") === rows[0].name && await get("document.querySelectorAll('#b-liste img').length") === 0, 'fremde Namen erscheinen nur als Text');
  await page.fill('#b-name', 'Hurensohn');
  await page.press('#b-name', 'Enter');
  check(await says('anderen Spitznamen') && await get("(() => { const t = document.getElementById('b-tafel'); return t.scrollHeight <= t.clientHeight; })()"), 'Schimpfwort wird mit einem Hinweis abgelehnt, der ganz zu lesen ist');
  await shot('formular');
  await page.fill('#b-name', 'Turbo Oma');
  await page.press('#b-name', 'Enter');
  check(await says('Eingetragen') && rows.length === 2 && await page.waitForSelector('.platz.ich', { timeout: 5000 }).then(() => true, () => false), 'eintragen klappt und der eigene Platz ist hervorgehoben');
  check(calls[0].apikey === 'sb_secret_test' && !calls[0].Authorization, 'der geheime Schlüssel bleibt auf dem Server');
  await shot('liste');
  check(await get("document.getElementById('b-form').hidden") && await get("JSON.parse(localStorage.getItem('rowdy-runaway-save')).name") === 'Turbo Oma', 'jede Runde zählt nur einmal, der Spitzname wird gemerkt');
  check(errors.filter((e) => !e.includes('422')).length === 0, 'Bestenliste: keine Fehlermeldungen', errors.join(' | '));
  online = false;
  await get("document.querySelector('[data-zeit=alle]').click()");
  check(await page.waitForFunction(() => document.getElementById('b-liste').textContent.includes('nicht erreichbar'), null, { timeout: 5000 }).then(() => true, () => false), 'ohne Verbindung läuft das Spiel weiter');
  await get("document.querySelector('#bestenliste [data-geh=onBack]').click()");
  await get('rowdy.restart()');
  check(await get("rowdy.state === 'ride' && rowdy.ui.page === 'fahrt'"), 'danach kann man sofort weiterfahren');

  const trial = await phone('liste-test', 667, 325, '?seed=4', prepare);
  await trial.get('rowdy.startRide(); rowdy.simulate(8, () => ({ steer: 0 })); rowdy.player.car.v.hp = rowdy.player.hearts = 0; rowdy.simulate(1)');
  check(await trial.get('rowdy.state') === 'over' && await trial.get("document.querySelector('#ende [data-geh=onBoard]').hidden"), 'Testrunden kommen nie in die Bestenliste');
  if (!config.ONLINE.url) {
    const plain = await phone('ohne-liste', 667, 325, '');
    check(await plain.get("[...document.querySelectorAll('[data-geh=onBoard]')].every((b) => b.hidden)"), 'ohne Adresse ist die Bestenliste nirgends zu sehen');
  }
}

// Zum Eingrenzen: node tests/probefahrt.mjs [Adresse] [Bilder] quer,welt
const only = process.argv[4]?.split(',');
const run = (name, job) => (only && !only.includes(name) ? null : job().catch((e) => check(false, name, e.message.split('\n')[0])));
await Promise.all([
  run('quer', () => controls('quer', 844, 390, (x) => [844 * x, 230])),
  run('hoch', () => controls('hoch', 390, 844, (x) => [160, 844 * x])), // links ist beim gedrehten Handy oben
  run('welt', terrain),
  run('jagd', hunt),
  run('fuss', onFoot),
  run('fahren', driving),
  run('sammeln', collecting),
  run('paket', packaged),
  run('liste', board),
]);
await browser.close();
console.log(failed ? `\n${failed} Prüfungen fehlgeschlagen` : '\nAlles in Ordnung');
process.exit(failed ? 1 : 0);
