// Alle Zahlen zum Einstellen. Längen in Metern, Zeiten in Sekunden, Tempo in Metern pro Sekunde.

export const VERSION = '0.9.1';

export const WORLD = {
  tile: 64,            // Kantenlänge einer Kachel
  loadRadius: 108,     // so weit um den Spieler herum wird die Welt gebaut
  dropRadius: 170,     // ab hier werden Kacheln wieder entfernt
  coinRoad: 0.42,      // Anteil der Straßenkacheln mit einer Münzreihe
  coinField: 0.2,
  powerChance: 0.13,
  shore: 340,          // so weit darf man aufs Meer hinaus, dann treibt die Strömung zurück
};

export const CAMERA = {
  width: 88,           // so viele Meter Welt sind quer zu sehen
  menuWidth: 34,       // im Startbild näher dran
  footWidth: 58,       // zu Fuß näher dran, damit man die Figur sieht
  maxHalfHeight: 32,   // Grenze für fast quadratische Bildschirme
  distance: 150,
  tilt: 51,            // Blickwinkel nach unten in Grad
  yaw: 45,             // Drehung der Welt im Bild in Grad
  lookAhead: 0.46,     // Vorausschau in Sekunden Fahrt
  lookEase: 2.6,       // wie schnell die Vorausschau nachzieht
};

// Fahrgefühl, gilt für alle Autos
export const DRIVE = {
  steerIn: 13,         // wie schnell das Lenkrad einschlägt (pro Sekunde)
  steerOut: 9,         // wie schnell es zurückgeht: etwas träger, dadurch schwänzelt das Heck nach
  steerLowSpeed: 0.38, // Lenkkraft fast im Stand
  steerAtWall: 1.15,   // Lenkkraft, solange man an einer Wand klebt
  steerFullAt: 6,      // ab diesem Tempo volle Lenkkraft
  steerFastLoss: 0.1,  // bei Höchsttempo etwas weniger Lenkung
  slideKeep: 0.72,     // Anteil des seitlichen Schwungs, der nach vorn erhalten bleibt
  slideGripLoss: 0.3,  // beim Einlenken rutscht das Heck leichter
  slideFrom: 7,        // ab diesem Rutschen bricht das Heck richtig aus …
  slideLoose: 0.3,     // … und die Haftung sinkt um so viel
  brake: 34,
  brakeGrip: 0.5,      // Haftung beim Bremsen: macht enge Schleuderwenden möglich
  reverseAccel: 20,
  overspeed: 1.6,      // wie schnell zu hohes Tempo abgebaut wird
};

// speed und grip sind Anteile vom Wert des Autos. dust: Staubfarbe, null heißt kein Staub
export const SURFACES = {
  road: { speed: 1, grip: 1, steer: 1, dust: null },
  pflaster: { speed: 0.98, grip: 0.94, steer: 1, dust: null },
  sand: { speed: 0.91, grip: 0.7, steer: 0.97, dust: 'sand' },
  gras: { speed: 0.93, grip: 0.76, steer: 0.98, dust: 'gras' },
  feld: { speed: 0.9, grip: 0.72, steer: 0.96, dust: 'feld' },
  schnee: { speed: 0.91, grip: 0.55, steer: 0.96, dust: 'schnee' },
  eis: { speed: 0.99, grip: 0.17, steer: 0.82, dust: null },
  wasser: { speed: 0.55, grip: 0.6, steer: 0.75, dust: 'wasser' },
};
export const SEA = { speed: 1, grip: 1, steer: 1 }; // so ist das Wasser für Boote

// speed: Höchsttempo, accel: Beschleunigung, turn: Lenkung (Bogenmaß pro Sekunde), grip: Seitenhalt,
// mass: Gewicht in Tonnen, hp: Zustand, price: Preis in Spielgeld, terrain: besondere Stärken auf einem Untergrund
const car = (name, group, speed, accel, turn, grip, mass, hp, length, width, paint, more = {}) => ({
  name, group, speed, accel, turn, grip, mass, hp, length, width, paint, response: 11 - Math.min(5, mass), reverse: 9, ...more,
});
export const VEHICLES = {
  knubbel: car('Knubbel', 'normal', 26, 21, 2.94, 4.16, 1.1, 100, 3.7, 1.95, '#12bfd1', { price: 0, text: 'Klein, rund und zu allem bereit.' }),
  familienkutsche: car('Familienkutsche', 'normal', 26.5, 18, 2.7, 4.02, 1.45, 125, 4.4, 2, '#e2683d', { price: 100, text: 'Hält mehr aus, als man ihr zutraut.' }),
  pritsche: car('Pritsche', 'normal', 26, 18, 2.64, 3.79, 1.8, 145, 4.7, 2.05, '#3f8f5b', { price: 140, terrain: { sand: { speed: 1.05, grip: 1.25 }, gras: { speed: 1.05, grip: 1.2 }, feld: { speed: 1.08, grip: 1.2 } }, text: 'Fühlt sich abseits der Straße wohl.' }),
  gelbeeile: car('Gelbe Eile', 'normal', 28, 22, 2.88, 4.02, 1.35, 105, 4.2, 2, '#ffc21f', { price: 180, text: 'Kennt jede Abkürzung.' }),
  paketblitz: car('Paketblitz', 'normal', 26.5, 19, 2.58, 3.72, 2, 165, 4.8, 2.15, '#e23f6d', { price: 220, text: 'Liefert auch bei Gegenverkehr.' }),
  donnerbolzen: car('Donnerbolzen', 'sport', 31, 25, 2.7, 3.49, 1.5, 110, 4.7, 2.05, '#d9343f', { price: 420, text: 'Viel Kraft, wenig Geduld.' }),
  duenenfloh: car('Dünenfloh', 'sport', 28.5, 26, 3.3, 3.72, 0.85, 88, 3.5, 2.2, '#ff8a1f', { price: 340, terrain: { sand: { speed: 1.12, grip: 1.45 }, gras: { speed: 1.08, grip: 1.35 }, feld: { speed: 1.1, grip: 1.3 } }, text: 'Je mehr Sand, desto besser.' }),
  flachmann: car('Flachmann', 'sport', 32, 27, 3.12, 4.46, 1.2, 92, 4.4, 2.1, '#7a4fe0', { price: 600, text: 'Passt unter fast jede Schranke.' }),
  zitronenpfeil: car('Zitronenpfeil', 'sport', 35, 30, 3.3, 4.91, 0.95, 76, 4.9, 2.1, '#f2e22e', { price: 900, terrain: { sand: { grip: 0.8 }, gras: { grip: 0.8 }, schnee: { grip: 0.8 } }, text: 'Sauer schnell. Mag keine Wände.' }),
  linie13: car('Linie 13', 'brummer', 23.5, 13, 2.1, 3.58, 4.5, 270, 8.6, 2.5, '#2f7fd6', { price: 380, text: 'Nächster Halt: nirgendwo.' }),
  muellmops: car('Müllmops', 'brummer', 23, 14, 2.22, 3.72, 4.2, 285, 6.4, 2.5, '#4fae4a', { price: 450, text: 'Räumt alles aus dem Weg.' }),
  loeschzug: car('Löschzug', 'brummer', 26, 16, 2.22, 3.65, 4, 255, 7.5, 2.5, '#e0322f', { price: 620, text: 'Eilig hat er es immer.' }),
  stampfer: car('Stampfer', 'brummer', 26.5, 19, 2.58, 3.72, 2.8, 235, 4.6, 2.9, '#2fb58a', { price: 800, crush: true, terrain: { sand: { speed: 1.08, grip: 1.3 }, gras: { speed: 1.06, grip: 1.25 }, feld: { speed: 1.1, grip: 1.3 }, schnee: { speed: 1.08, grip: 1.4 } }, text: 'Wird von Zäunen nicht langsamer.' }),
  eiswagen: car('Eiswagen', 'brummer', 25, 17, 2.58, 3.72, 2.1, 180, 4.6, 2.1, '#ff86ae', { price: 260, text: 'Drei Kugeln Flucht, bitte.' }),
  badewanne: car('Badewanne', 'verrueckt', 26, 21, 3.0, 3.28, 0.8, 100, 3.7, 2, '#f7f3ea', { mission: 'schwimmer', swims: true, terrain: { wasser: { speed: 1.75, grip: 1.2 } }, text: 'Fährt auch auf dem Wasser.' }),
  toaster: car('Toaster', 'verrueckt', 27.5, 24, 3.24, 3.95, 1, 135, 3.3, 2, '#b9c4cf', { mission: 'zerleger3', text: 'Knusprig, praktisch, schnell.' }),
  wurstmobil: car('Wurstmobil', 'verrueckt', 27.5, 20, 2.7, 3.42, 1.7, 155, 5.2, 2.1, '#d2553a', { secret: 'grillplatz', text: 'Mit extra Senf.' }),
  rennsofa: car('Rennsofa', 'verrueckt', 29.5, 24, 3.06, 3.2, 1, 105, 3, 2.4, '#8b3fb5', { secret: 'wohnzimmer', text: 'Bequemer flieht niemand.' }),
  goldesel: car('Goldesel', 'verrueckt', 28, 22, 3.0, 3.86, 1.6, 140, 4.2, 2.1, '#ffc933', { secret: 'tempel', money: 1.5, text: 'Bringt die Hälfte mehr Geld.' }),
  schneeflitzer: car('Schneeflitzer', 'verrueckt', 29.5, 26, 3.12, 4.02, 0.9, 92, 3.6, 1.8, '#38a7f0', { secret: 'eispalast', terrain: { schnee: { speed: 1.15, grip: 2 }, eis: { grip: 4 } }, text: 'Liebt Schnee und sogar Eis.' }),
  // Schiffe: fahren nur auf dem Wasser, am Strand laufen sie auf Grund
  flitzwelle: car('Flitzwelle', 'boot', 29, 19, 2.3, 2.1, 1.1, 100, 5.2, 2, '#fdf6e6', { text: 'Hüpft über jede Welle.' }),
  krabbe: car('Krabbenkutter', 'boot', 22, 11, 1.7, 2, 4.6, 260, 8.6, 3, '#2f7fd6', { text: 'Riecht nach Abenteuer. Und nach Fisch.' }),
  bertha: car('Dicke Bertha', 'boot', 19, 8, 1.15, 1.9, 13, 620, 15.5, 4.8, '#c9473c', { crush: true, text: 'Ein ganzer Frachter. Bremsweg: ja.' }),
  ente: car('Riesenente', 'boot', 27, 20, 2.6, 2.2, 1.5, 170, 5.4, 3, '#ffd34d', { secret: 'ententeich', text: 'Quietscht vor Freude.' }),
  // Verfolger
  streife: car('Streifenwagen', 'polizei', 28.5, 34, 2.8, 5.4, 1.3, 48, 4.3, 1.95, null, { response: 10, crew: 1, points: 30, coins: 3 }),
  mannschaft: car('Einsatzwagen', 'polizei', 28, 29, 2.35, 5.4, 3.1, 130, 5.7, 2.3, null, { response: 9, crew: 2, points: 60, coins: 5 }),
  gelaende: car('Geländewagen', 'polizei', 31, 35, 2.85, 5.6, 2.1, 105, 4.5, 2.2, null, { response: 10, crew: 1, points: 80, coins: 6, terrain: { sand: { speed: 1.08, grip: 1.3 }, gras: { speed: 1.06, grip: 1.25 }, feld: { speed: 1.1, grip: 1.3 }, schnee: { speed: 1.08, grip: 1.4 } } }),
  panzer: car('Panzer', 'polizei', 15, 9, 1.3, 9, 11, 420, 6.2, 3.4, null, { response: 5, crew: 0, crush: true, points: 200, coins: 15 }),
  wasserstreife: car('Wasserstreife', 'polizei', 28, 25, 2.3, 2.8, 1.6, 80, 6, 2.3, null, { response: 8, crew: 0, points: 60, coins: 5, boat: true, swims: true }),
};
for (const v of Object.values(VEHICLES)) if (v.group === 'boot') v.boat = v.swims = true;
export const GROUPS = { normal: 'Normal', sport: 'Sport', brummer: 'Brummer', verrueckt: 'Verrückt', boot: 'Schiffe' };

// Diese Autos fahren und parken in der Welt
export const TRAFFIC = {
  kinds: {
    stadt: ['familienkutsche', 'gelbeeile', 'gelbeeile', 'paketblitz', 'knubbel', 'eiswagen', 'linie13', 'muellmops', 'donnerbolzen', 'flachmann', 'familienkutsche', 'loeschzug'],
    land: ['pritsche', 'pritsche', 'familienkutsche', 'paketblitz', 'knubbel', 'linie13', 'eiswagen'],
    wueste: ['duenenfloh', 'pritsche', 'donnerbolzen', 'familienkutsche', 'stampfer'],
    schnee: ['pritsche', 'familienkutsche', 'knubbel', 'paketblitz', 'muellmops'],
    meer: ['flitzwelle', 'flitzwelle', 'krabbe', 'krabbe', 'bertha'],
  },
  paints: ['#e2683d', '#3f8f5b', '#5f6fd0', '#d9d2c5', '#c94f7c', '#38a7a0', '#e0b030', '#8a5bb8'],
  own: ['gelbeeile', 'eiswagen', 'linie13', 'muellmops', 'loeschzug', 'bertha'], // behalten ihre eigene Farbe
  speed: 11.5,
  lane: 2.5,
  count: { stadt: 13, wueste: 5, land: 7, schnee: 5, meer: 4 },
  spawnMin: 62,
  spawnMax: 100,
  dropAt: 122,
  stopFor: 15,         // so nah an jemandem zu Fuß halten die Leute an
};

// Sterne. from: ab so vielen Punkten. [von, bis]: so viele gleichzeitig, wächst bis zum nächsten Stern.
// gap: Sekunden bis zum nächsten Verfolger, sperre: Sekunden bis zur nächsten Straßensperre,
// tempo: wie schnell sie fahren, schlau: wie oft sie abfangen und einkesseln, beamte: so viele Polizisten zu Fuß,
// weh: wie stark Rammstöße dem Spieler schaden, rage: kürzere Pausen zwischen Angriffen
export const LEVELS = [
  { from: 0, streife: [1, 3], gap: 5, tempo: 1, schlau: 0.35, beamte: 2, weh: 0.4 },
  { from: 800, streife: [3, 5], heli: [1, 1], gap: 3.2, sperre: 17, tempo: 1.03, schlau: 0.55, beamte: 3, weh: 0.6 },
  { from: 1500, streife: [4, 5], mannschaft: [1, 2], heli: [1, 1], gap: 2.7, sperre: 14, tempo: 1.05, schlau: 0.7, beamte: 4, weh: 0.8 },
  { from: 2400, streife: [3, 4], mannschaft: [1, 2], gelaende: [2, 3], kampfheli: [1, 1], gap: 2.3, sperre: 12, tempo: 1.08, schlau: 0.8, beamte: 5, weh: 1 },
  { from: 3600, streife: [3, 3], mannschaft: [2, 2], gelaende: [3, 4], kampfheli: [1, 2], panzer: [1, 2], gap: 2, sperre: 10, tempo: 1.1, schlau: 0.8, beamte: 6, weh: 1.1, rage: 0.85 },
  { from: 5200, streife: [2, 3], mannschaft: [2, 3], gelaende: [4, 5], kampfheli: [2, 2], panzer: [2, 2], ufo: [1, 1], gap: 1.6, sperre: 9, tempo: 1.12, schlau: 0.8, beamte: 7, weh: 1.2, rage: 0.7 },
];

export const SCORE = {
  perSecond: 9,        // bei vollem Tempo, aber nur auf neuem Gelände
  movingFrom: 3,
  cell: 20,            // Größe eines Geländestücks in Metern
  fresh: 2.4,          // so lange zählt man nach einem neuen Stück als unterwegs
  forget: 100,         // nach so vielen Sekunden gilt ein Stück wieder als neu
  lazy: 8,             // so lange nach dem letzten neuen Stück zählen zerstörte Verfolger noch
  smash: 1,            // Kaktus, Zaun und Ähnliches
  jump: 20,
  jumpFrom: 0.45,      // so lange muss man in der Luft sein
  driftFrom: 0.7,      // ab dieser Dauer zählt ein Drift
  drift: 7,            // Punkte pro Sekunde Drift
  driftMax: 25,
  place: 100,          // besonderer Ort entdeckt
  comboTime: 5,        // so schnell muss der nächste Verfolger folgen, damit es mehrfach zählt
  comboMax: 5,
  patrolCredit: 4,     // so lange nach einer Berührung zählt ein Wrack als eigenes …
  patrolNear: 26,      // … oder wenn es so nah am Spieler passiert, also hingelockt wurde
};

export const DAMAGE = {
  wallFrom: 7,         // erst ab diesem Aufpralltempo tut eine Wand weh
  wall: 1.5,
  ramFrom: 3,
  ram: 1.05,
  ramBase: 2,
  ramPause: 0.55,      // kurze Schonzeit zwischen zwei Rammstößen
  patrolWall: 2.1,
  patrolRam: 1.7,
  blast: 3,            // Einschläge treffen Verfolger und Verkehr so viel härter als den Spieler
  smokeBelow: 0.35,
  fireBelow: 0.15,
};

// Verlieren kann man nur, wenn ein Polizist einen wirklich festhält. Steht das Auto, zieht er einen erst heraus.
export const BUST = {
  speed: 6.5,          // langsamer als das gilt als „steht“ …
  after: 0.2,          // … und so lange, dann steigen sie aus
  range: 20,           // so nah muss ihr Wagen sein
  reach: 1.05,         // so nah muss ein Polizist an der Tür sein
  pull: 1.4,           // Sekunden, bis er einen herausgezogen hat
  drain: 0.8,          // Sekunden, bis der Balken wieder leer ist
  grace: 2.5,          // Schonzeit nach dem Start
  escape: 1.6,         // so lange liegen sie nach dem Herausziehen selbst am Boden: Zeit zum Weglaufen
  grab: 1.35,          // zu Fuß: so nah muss er kommen, um einen festzuhalten
  hold: 2.2,           // festgehalten: Sekunden bis geschnappt
  tug: 0.07,           // so viel Balken nimmt jeder Tipp weg
  taps: 5,             // so oft tippen, dann ist man frei. Jedes Mal einmal mehr, höchstens …
  tapsMax: 14,
};

export const PATROL = {
  firstAt: 1.2,        // die erste kommt fast sofort
  spawnMin: 68,
  spawnMax: 84,
  dropAt: 125,         // abgehängt: verschwindet und kommt neu
  leadMax: 1.7,        // so weit wird der Weg des Spielers vorausberechnet
  far: 1.6,            // weit hinten fahren sie so viel schneller als der Spieler …
  middle: 1.36,        // … auf mittlerem Abstand so viel …
  close: 1.16,         // … und direkt am Spieler so viel
  road: 37,            // höchstens so schnell, wenn sie Straßen folgen müssen
  lagFrom: 62,         // weiter weg und außer Sicht: nach so vielen Sekunden kommt ein anderer näher dran
  lagTime: 2.5,
  tightTurn: 0.95,     // muss sie stärker als so weit drehen (Bogenmaß), nimmt sie nah am Spieler Tempo raus
  tightSpeed: 14,
  parkAt: 3.5,         // steht der Spieler, hält sie in diesem Abstand an und kesselt ihn ein
  stunned: 0.35,       // so lange rollt sie nach einem Treffer aus
  wreckTime: 5,
};

// Angriffe werden immer mindestens 1,2 Sekunden vorher am Boden rot markiert
export const ATTACKS = {
  warn: 1.25,
  panzer: { every: 3.6, radius: 5.2, damage: 24, range: 62 },
  kampfheli: { every: 5, shots: 3, radius: 3.8, damage: 13 },
  ufo: { every: 7, radius: 5, warn: 1.5, lift: 1.5, damage: 16 },
  wasser: { after: 8, every: 2.4, radius: 4.2, damage: 20 },
};

export const FOOT = {
  turn: 9,             // wie schnell die Figur die Richtung wechselt
  steer: 4.6,          // Drehen beim Lenken von Hand (Bogenmaß pro Sekunde)
  door: 2.6,           // so nah muss ein Fahrzeug sein
  doorSpeed: 7,        // so langsam muss es sein
  seek: 75,            // so weit sucht sie das nächste Fahrzeug
  manual: 0.7,         // so lange nach dem Lenken läuft sie weiter geradeaus
  sink: 1.1,           // Sekunden, bis ein Auto untergeht
  hurtPause: 1.2,
  copSpeed: 8.4,
  copSprint: 11,       // zur Tür und zurück zum Dienstwagen rennen sie schneller
};

// run: Lauftempo, swim: Schwimmtempo, hearts: Herzen
export const FIGURES = {
  kalle: { name: 'Kalle Krawall', run: 9, swim: 4.4, hearts: 5, price: 0, text: 'War es wieder nicht.', look: { skin: '#f2b98c', top: '#f0394d', legs: '#34507a', hat: ['kappe', '#12bfd1'], stripe: '#fff1cf' } },
  ottilie: { name: 'Oma Ottilie', run: 8.4, swim: 4.2, hearts: 7, price: 60, text: 'Strickt, rennt, entkommt.', look: { skin: '#f0c3a0', top: '#8b6fb0', legs: '#6b5a86', hat: ['dutt', '#e6e2ea'], stripe: '#ff9fc0' } },
  karacho: { name: 'Koch Karacho', run: 9.2, swim: 4, hearts: 6, price: 90, text: 'Sein Essen brennt noch.', look: { skin: '#c98a5f', top: '#fdf6e6', legs: '#4a4158', hat: ['koch', '#ffffff'], stripe: '#f0394d' } },
  rosa: { name: 'Rosa Rabatz', run: 10, swim: 4.6, hearts: 4, price: 130, text: 'Schneller als ihr Schatten.', look: { skin: '#8a5636', top: '#ff5d8f', legs: '#26324f', hat: ['haare', '#2a2433'], stripe: '#ffc933' } },
  tim: { name: 'Taucher Tim', run: 8.6, swim: 7.2, hearts: 5, price: 160, text: 'Im Wasser holt ihn keiner.', look: { skin: '#f2b98c', top: '#26324f', legs: '#26324f', hat: ['taucher', '#26324f'], stripe: '#ff9a2a' } },
  hilde: { name: 'Huhn Hilde', run: 10.4, swim: 3.6, hearts: 5, price: 240, text: 'Kein Kostüm. Vielleicht.', look: { skin: '#fdf6e6', top: '#fdf6e6', legs: '#ff9a2a', hat: ['huhn', '#fdf6e6'] } },
  anni: { name: 'Astro-Anni', run: 9.4, swim: 5, hearts: 6, price: 320, text: 'Fast pünktlich zum Start.', look: { skin: '#f0c3a0', top: '#e6e2ea', legs: '#e6e2ea', hat: ['helm', '#ffffff'], stripe: '#2f8bff' } },
  zack: { name: 'Zylinder-Zack', run: 9.8, swim: 4.4, hearts: 6, price: 400, text: 'Und weg ist er.', look: { skin: '#e8a87c', top: '#2b1836', legs: '#2b1836', hat: ['zylinder', '#2b1836'], stripe: '#fdf6e6' } },
  rudi: { name: 'Robo-Rudi', run: 9.6, swim: 3.4, hearts: 9, price: 500, text: 'Rostet nur ein bisschen.', look: { skin: '#aab4c4', top: '#8794a8', legs: '#5b6577', hat: ['robo', '#aab4c4'], stripe: '#7dffda' } },
};
// Aufteilung von icons/garage.webp (gezeichnet von tests/fotos.mjs): erst die Autos, darunter die Figuren
export const PHOTOS = {
  cars: Object.keys(VEHICLES).filter((k) => !['polizei', 'boot'].includes(VEHICLES[k].group)), people: Object.keys(FIGURES),
  w: 120, h: 84, pw: 84, ph: 112, cols: 5,
};
export const OFFICER = { skin: '#e8b48c', top: '#4b2f8f', legs: '#35206b', hat: ['kappe', '#35206b'], stripe: '#d8f24a' };

export const POWERUPS = {
  // Zwei gleichzeitig, mehr passen nicht in die Anzeige
  reparatur: { name: 'Reparatur', heal: 45, color: '#35d08a' },
  schild: { name: 'Schild', time: 6, color: '#38b6ff' },
  turbo: { name: 'Turbo', time: 4, speed: 1.32, color: '#ffc933' },
  stoerer: { name: 'Störsender', time: 4, color: '#c46bff' },
};

export const MONEY = {
  coin: 1,
  points: 15,          // für so viele Punkte gibt es am Ende eine Münze dazu
  secret: 25,          // Geheimort, wenn das Fahrzeug schon freigeschaltet ist
  upgrades: [40, 80, 140], // Preis der drei Ausbaustufen
};
export const UPGRADES = {
  motor: { name: 'Motor', speed: 0.035, accel: 0.09 },
  lenkung: { name: 'Lenkung', turn: 0.06, grip: 0.07 },
  panzerung: { name: 'Panzerung', hp: 0.18 },
};
export const PAINTS = ['#12bfd1', '#f0394d', '#ffc933', '#4fae4a', '#7a4fe0', '#ff86ae', '#fdf6e6', '#3a3145'];

// stat: was gezählt wird (siehe save.js), best: zählt der beste Wert einer Runde statt der Summe
export const MISSIONS = [
  { id: 'fahrer1', text: 'Fahre insgesamt 10 Kilometer', stat: 'km', goal: 10, money: 40 },
  { id: 'zerleger1', text: 'Zerstöre 10 Verfolger', stat: 'zerstoert', goal: 10, money: 40 },
  { id: 'umsteiger1', text: 'Steige 15 Mal um', stat: 'umgestiegen', goal: 15, money: 50 },
  { id: 'krach1', text: 'Fahre 200 Sachen um', stat: 'zerbrochen', goal: 200, money: 40 },
  { id: 'stern2', text: 'Hol dir 2 Sterne', stat: 'sterne', goal: 2, money: 40 },
  { id: 'springer1', text: 'Springe 10 Mal über eine Schanze', stat: 'spruenge', goal: 10, money: 50 },
  { id: 'schwimmer', text: 'Schwimme insgesamt 60 Sekunden', stat: 'schwimmzeit', goal: 60, car: 'badewanne' },
  { id: 'drifter1', text: 'Drifte insgesamt 90 Sekunden', stat: 'driftzeit', goal: 90, money: 60 },
  { id: 'sammler1', text: 'Sammle 300 Münzen', stat: 'muenzen', goal: 300, money: 60 },
  { id: 'einsatz', text: 'Klaue 5 Einsatzfahrzeuge', stat: 'geklaut', goal: 5, money: 70 },
  { id: 'zerleger2', text: 'Zerstöre 50 Verfolger', stat: 'zerstoert', goal: 50, money: 90 },
  { id: 'biome', text: 'Besuche drei Gegenden in einer Runde', stat: 'biome', goal: 3, money: 80 },
  { id: 'kapitaen', text: 'Fahre 5 Kilometer mit Schiffen', stat: 'seekm', goal: 5, money: 90 },
  { id: 'stern3', text: 'Hol dir 3 Sterne', stat: 'sterne', goal: 3, money: 100 },
  { id: 'zerleger3', text: 'Zerstöre 100 Verfolger', stat: 'zerstoert', goal: 100, car: 'toaster' },
  { id: 'fahrer2', text: 'Fahre insgesamt 60 Kilometer', stat: 'km', goal: 60, money: 120 },
  { id: 'geheim', text: 'Entdecke 4 besondere Orte', stat: 'orte', goal: 4, money: 120 },
  { id: 'panzer', text: 'Zerstöre 3 Panzer', stat: 'panzer', goal: 3, money: 150 },
  { id: 'stern5', text: 'Hol dir 5 Sterne', stat: 'sterne', goal: 5, money: 200 },
  { id: 'entdecker', text: 'Entdecke alle 14 besonderen Orte', stat: 'orte', goal: 14, money: 300 },
];

export const EFFECTS = {
  dustMax: 900,
  debrisMax: 460,
  trackMax: 1100,
  dustRate: 52,        // Staubwürfel pro Sekunde beim Spieler
  dustRatePatrol: 18,
  dustLife: 1.9,
};

// Von schön nach sparsam. Bei ruckelnder Darstellung geht es automatisch eine Stufe weiter.
export const QUALITY = {
  steps: [
    { pixelRatio: 2, shadow: 2048 },
    { pixelRatio: 1.5, shadow: 1024 },
    { pixelRatio: 1.2, shadow: 1024 },
    { pixelRatio: 1, shadow: 0 },
  ],
  start: 1,            // damit beginnt das Spiel, bei flüssigem Lauf geht es eine Stufe hoch
  slow: 0.0215,        // im Schnitt langsamer als etwa 46 Bilder pro Sekunde: eine Stufe sparsamer
  verySlow: 0.034,     // unter 30 Bilder: gleich zwei Stufen
  fast: 0.0172,        // dauerhaft flüssig: eine Stufe schöner
  window: 0.8,         // so viele Sekunden wird gemessen
};

// Online-Bestenliste: Adresse des Supabase-Projekts und sein öffentlicher Schlüssel (sb_publishable_…).
// Leer heißt ausgeschaltet, dann ist die Bestenliste nirgends zu sehen. Niemals den geheimen Schlüssel eintragen!
export const ONLINE = { url: '', key: '' };
