// Spielstand im Browser. Alte Stände werden umgewandelt, nie gelöscht.
import { ORTE } from './karte.js';
import { FIGURES, MISSIONS, MONEY, UPGRADES, VEHICLES } from './config.js';

const KEY = 'rowdy-runaway-save';
const VERSION = 3;
export const fresh = () => ({
  version: VERSION, best: 0, rounds: 0, money: 0,
  cars: ['knubbel'], car: 'knubbel', paint: {}, upgrades: {},
  figures: ['kalle'], figure: 'kalle',
  stats: {}, claimed: [],       // Missionen: Zählerstände und bereits abgeholte Belohnungen
  found: [],                    // entdeckte besondere Orte
  settings: { music: true, sound: true, shadows: true }, name: '', // name: Spitzname für die Bestenliste
});

// Bei einer neuen Version hier einen Schritt ergänzen
const STEPS = {
  1: (s) => ({ ...s, version: 2 }), // neu: Geld, Fahrzeuge, Figuren, Missionen, Einstellungen
  // Aus 10 Stufen wurden 6 Sterne. Abgeholte Missionen bleiben abgeholt, gefundene Fahrzeuge zählen als entdeckte Orte.
  2: (s) => {
    const { stufe, geheimorte, ...stats } = s.stats || {}, found = ORTE.filter((o) => s.cars?.includes(o.car)).map((o) => o.id);
    if (stufe) stats.sterne = Math.min(6, Math.ceil(stufe * 0.6));
    if (found.length) stats.orte = Math.max(found.length, geheimorte || 0);
    const names = { stufe4: 'stern2', stufe7: 'stern3', stufe10: 'stern5' };
    return { ...s, stats, found, claimed: (s.claimed || []).map((id) => names[id] || id), version: 3 };
  },
};

export function load() {
  const base = fresh();
  try {
    let s = JSON.parse(localStorage.getItem(KEY));
    if (!s || typeof s !== 'object') return base;
    while (STEPS[s.version]) s = STEPS[s.version](s);
    s = { ...base, ...s, settings: { ...base.settings, ...s.settings } };
    if (!VEHICLES[s.car]) s.car = 'knubbel';
    if (!FIGURES[s.figure]) s.figure = 'kalle';
    return s;
  } catch {
    return base;
  }
}

export function store(state) {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // Privater Modus oder voller Speicher: Das Spiel läuft trotzdem weiter.
  }
}

/** Was der Spieler gerade fährt */
export const choice = (s, car = s.car, figure = s.figure) => ({ car, figure, paint: s.paint[car], upgrades: s.upgrades[car] });

// ---------------------------------------------------------------- Geld ausgeben
function pay(s, price) {
  if (s.money < price) return false;
  s.money -= price;
  return true;
}
export function buyCar(s, kind) {
  const { price } = VEHICLES[kind];
  if (s.cars.includes(kind) || price === undefined || !pay(s, price)) return false;
  s.cars.push(kind);
  return true;
}
export function buyFigure(s, id) {
  if (s.figures.includes(id) || !pay(s, FIGURES[id].price)) return false;
  s.figures.push(id);
  return true;
}
/** Preis der nächsten Ausbaustufe, null wenn alles ausgebaut ist */
export const upgradePrice = (s, kind, part) => MONEY.upgrades[s.upgrades[kind]?.[part] || 0] ?? null;
export function buyUpgrade(s, kind, part) {
  const price = upgradePrice(s, kind, part);
  if (!UPGRADES[part] || !s.cars.includes(kind) || price === null || !pay(s, price)) return false;
  const have = (s.upgrades[kind] ||= {});
  have[part] = (have[part] || 0) + 1;
  return true;
}
/** Schaltet ein Fahrzeug frei. false, wenn es schon da war. */
export function unlock(s, kind) {
  if (s.cars.includes(kind)) return false;
  s.cars.push(kind);
  return true;
}

// ---------------------------------------------------------------- Missionen
const BEST = ['sterne', 'biome']; // hier zählt der beste Wert, sonst die Summe
export const progress = (s, m) => Math.min(m.goal, s.stats[m.stat] || 0);
export const isDone = (s, m) => (s.stats[m.stat] || 0) >= m.goal;
export const claimable = (s) => MISSIONS.filter((m) => isDone(s, m) && !s.claimed.includes(m.id));
/** Zählt eine Runde dazu und liefert die Missionen, die damit fertig geworden sind */
export function addRound(s, stats) {
  const before = new Set(MISSIONS.filter((m) => isDone(s, m)));
  for (const [k, n] of Object.entries(stats)) s.stats[k] = BEST.includes(k) ? Math.max(s.stats[k] || 0, n) : (s.stats[k] || 0) + n;
  return MISSIONS.filter((m) => isDone(s, m) && !before.has(m));
}
export function claim(s, m) {
  if (!isDone(s, m) || s.claimed.includes(m.id)) return false;
  s.claimed.push(m.id);
  s.money += m.money || 0;
  if (m.car) unlock(s, m.car);
  return true;
}
/** Die nächsten Missionen, fertige zuerst */
export const openMissions = (s, n) => MISSIONS.filter((m) => !s.claimed.includes(m.id)).sort((a, b) => isDone(s, b) - isDone(s, a)).slice(0, n);
