// Spielstand im Browser. Alte Stände werden umgewandelt, nie gelöscht.

const KEY = 'rowdy-runaway-save';
const VERSION = 1;
const FRESH = { version: VERSION, best: 0, rounds: 0 };

// Bei einer neuen Version hier einen Schritt ergänzen, z. B. 1: (s) => ({ ...s, version: 2, money: 0 })
const UPGRADES = {};

export function load() {
  try {
    let s = JSON.parse(localStorage.getItem(KEY));
    if (!s || typeof s !== 'object') return { ...FRESH };
    while (UPGRADES[s.version]) s = UPGRADES[s.version](s);
    return { ...FRESH, ...s };
  } catch {
    return { ...FRESH };
  }
}

export function store(state) {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // Privater Modus oder voller Speicher: Das Spiel läuft trotzdem weiter.
  }
}
