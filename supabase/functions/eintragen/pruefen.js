// Prüft einen Eintrag für die Bestenliste. Reines JavaScript, damit die Probefahrt es ohne Server testen kann.

// Muss zu VEHICLES und LEVELS in src/config.js passen, das prüft tests/probefahrt.mjs
export const CARS = ['knubbel', 'familienkutsche', 'pritsche', 'gelbeeile', 'paketblitz', 'donnerbolzen', 'duenenfloh', 'flachmann', 'zitronenpfeil', 'linie13', 'muellmops', 'loeschzug', 'stampfer', 'eiswagen', 'badewanne', 'toaster', 'wurstmobil', 'rennsofa', 'goldesel', 'schneeflitzer'];
export const LEVELS = [0, 100, 200, 320, 480, 680, 920, 1200, 1550, 2000];

// So viele Punkte sind in einer Runde höchstens glaubhaft. Gemessen: Ein voll ausgebauter Stampfer schafft etwa 52 pro Sekunde.
export const plausible = (seconds) => 500 + seconds * 120;
const LONGEST = 3 * 3600;

// Überall im Namen verboten
const ANYWHERE = ['arsch', 'fick', 'fotze', 'wichs', 'wixer', 'wixxer', 'schlampe', 'nutte', 'hurensohn', 'missgeburt', 'schwuchtel', 'kanake', 'neger', 'nigger', 'nigga', 'zigeuner', 'scheiss', 'scheis', 'pisser', 'schwanz', 'muschi', 'titten', 'penis', 'vagina', 'porno', 'vergewalt', 'behindert', 'krueppel', 'spasti', 'hitler', 'nazi', 'siegheil', 'heilh', 'holocaust', 'ausschwitz', 'auschwitz', 'goebbels', 'himmler', 'fuck', 'shit', 'bitch', 'cunt', 'whore', 'slut', 'faggot', 'retard', 'asshole', 'pussy', 'pedo', 'paedo'];
// Nur als ganzes Wort verboten, sonst träfe es auch harmlose Namen
const WORDS = ['hure', 'huren', 'spast', 'mongo', 'sex', 'sexy', 'judensau', 'jude', 'isis', 'kkk', 'rape', 'fag', 'porn', 'cock', 'tit', 'anal', 'nsdap', 'ss', 'sa'];
const HARMLESS = /[mbh]arsch|sparschwein/g;
const DIGITS = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', 8: 'b' };

export function rude(name) {
  if (/1488|(^|\D)88($|\D)/.test(name.replace(/[ _-]/g, ''))) return true;
  const plain = name.toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/\d/g, (d) => DIGITS[d] || '');
  const joined = plain.replace(/[^a-z]/g, '').replace(HARMLESS, ''), single = joined.replace(/(.)\1+/g, '$1');
  return ANYWHERE.some((w) => joined.includes(w) || (w !== 'nigger' && w !== 'nigga' && single.includes(w.replace(/(.)\1+/g, '$1'))))
    || [joined, ...plain.split(/[^a-z]+/)].some((w) => WORDS.includes(w));
}

/** Liefert { eintrag } oder { fehler, status } */
export function pruefe(data) {
  const no = (fehler, status = 400) => ({ fehler, status });
  if (!data || typeof data !== 'object') return no('Der Eintrag ist unvollständig.');
  const { name: raw, punkte, stufe, fahrzeug, sekunden } = data;
  if (typeof raw !== 'string') return no('Der Spitzname fehlt.');
  const name = raw.normalize('NFC').replace(/\s+/g, ' ').trim();
  if (name.length < 3 || name.length > 14) return no('Der Spitzname braucht 3 bis 14 Zeichen.', 422);
  if (!/^[A-Za-zÄÖÜäöüß0-9 _-]+$/.test(name) || !/[A-Za-zÄÖÜäöüß]/.test(name)) return no('Bitte nur Buchstaben, Zahlen, Leerzeichen und Striche.', 422);
  if (rude(name)) return no('Bitte such dir einen anderen Spitznamen aus.', 422);
  if (!Number.isInteger(punkte) || punkte < 1 || punkte > 200000) return no('Diese Punktzahl kann nicht stimmen.');
  if (typeof sekunden !== 'number' || !(sekunden > 0) || sekunden > LONGEST || punkte > plausible(sekunden)) return no('Diese Punktzahl kann nicht stimmen.');
  if (stufe !== LEVELS.filter((from) => punkte >= from).length) return no('Diese Punktzahl kann nicht stimmen.');
  if (!CARS.includes(fahrzeug)) return no('Dieses Fahrzeug gibt es nicht.');
  return { eintrag: { name, punkte, stufe, fahrzeug } };
}

/** Bremse pro Absender: höchstens 5 Einträge in 60 Sekunden. Steht nur kurz im Arbeitsspeicher und wird nirgends gespeichert. */
export class Bremse {
  constructor(most = 5, span = 60000) {
    Object.assign(this, { most, span, seen: new Map() });
  }
  darf(sender, now = Date.now()) {
    for (const [k, times] of this.seen) if (now - times.at(-1) > this.span) this.seen.delete(k);
    const times = (this.seen.get(sender) || []).filter((t) => now - t < this.span);
    if (times.length >= this.most) return false;
    this.seen.set(sender, [...times, now]);
    return true;
  }
}
