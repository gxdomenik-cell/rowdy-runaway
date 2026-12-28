// Alle Zahlen zum Einstellen. Längen in Metern, Zeiten in Sekunden, Tempo in Metern pro Sekunde.

export const VERSION = '0.8.0';

export const WORLD = {
  tile: 64,            // Kantenlänge einer Kachel
  loadRadius: 112,     // so weit um den Spieler herum wird die Welt gebaut
  dropRadius: 170,     // ab hier werden Kacheln wieder entfernt
  roadHalf: 5,         // halbe Straßenbreite
  roadBend: 14,        // so weit darf eine Straße seitlich ausschwingen
  region: 5,           // so viele Kacheln ist ein Biom breit
  secretChance: 34,    // Prozent der Gegenden mit Geheimort
  coinRoad: 0.3,       // Anteil der Straßenstücke mit einer Münzreihe
  coinField: 0.22,
  powerChance: 0.16,
};

export const CAMERA = {
  width: 95,           // so viele Meter Welt sind quer zu sehen
  menuWidth: 34,       // im Startbild näher dran
  garageWidth: 21,     // in der Garage noch näher
  footWidth: 66,       // zu Fuß näher dran, damit man die Figur sieht
  maxHalfHeight: 32,   // Grenze für fast quadratische Bildschirme
  distance: 150,
  tilt: 51,            // Blickwinkel nach unten in Grad
  yaw: 45,             // Drehung der Welt im Bild in Grad
  lookAhead: 0.46,     // Vorausschau in Sekunden Fahrt
  lookEase: 2.6,       // wie schnell die Vorausschau nachzieht
};

// Fahrgefühl, gilt für alle Autos
export const DRIVE = {
  steerIn: 9,          // wie schnell das Lenkrad einschlägt (pro Sekunde)
  steerOut: 12,        // wie schnell es zurückgeht
  steerLowSpeed: 0.32, // Lenkkraft fast im Stand
  steerAtWall: 1.15,   // Lenkkraft, solange man an einer Wand klebt
  steerFullAt: 7,      // ab diesem Tempo volle Lenkkraft
  steerFastLoss: 0.16, // bei Höchsttempo etwas weniger Lenkung
  slideKeep: 0.55,      // Anteil des seitlichen Schwungs, der nach vorn erhalten bleibt
  slideGripLoss: 0.3,  // beim Einlenken rutscht das Heck leichter
  brake: 34,
  brakeGrip: 0.5,      // Haftung beim Bremsen: macht enge Schleuderwenden möglich
  reverseAccel: 20,
  overspeed: 1.6,      // wie schnell zu hohes Tempo abgebaut wird
};

// speed und grip sind Anteile vom Wert des Autos. dust: Staubfarbe, null heißt kein Staub
export const SURFACES = {
  road: { speed: 1, grip: 1, steer: 1, dust: null },
  pflaster: { speed: 0.98, grip: 0.92, steer: 1, dust: null },
  sand: { speed: 0.9, grip: 0.6, steer: 0.95, dust: 'sand' },
  gras: { speed: 0.92, grip: 0.68, steer: 0.96, dust: 'gras' },
  feld: { speed: 0.87, grip: 0.62, steer: 0.94, dust: 'feld' },
  schnee: { speed: 0.89, grip: 0.46, steer: 0.94, dust: 'schnee' },
  eis: { speed: 0.99, grip: 0.13, steer: 0.8, dust: null },
  wasser: { speed: 0.55, grip: 0.5, steer: 0.7, dust: 'wasser' },
};

// speed: Höchsttempo, accel: Beschleunigung, turn: Lenkung (Bogenmaß pro Sekunde), grip: Seitenhalt,
// mass: Gewicht in Tonnen, hp: Zustand, price: Preis in Spielgeld, terrain: besondere Stärken auf einem Untergrund
const car = (name, group, speed, accel, turn, grip, mass, hp, length, width, paint, more = {}) => ({
  name, group, speed, accel, turn, grip, mass, hp, length, width, paint, response: 11 - Math.min(5, mass), reverse: 9, ...more,
});
export const VEHICLES = {
  knubbel: car('Knubbel', 'normal', 26, 21, 2.45, 5.6, 1.1, 100, 3.7, 1.95, '#12bfd1', { price: 0, text: 'Klein, rund und zu allem bereit.' }),
  familienkutsche: car('Familienkutsche', 'normal', 26.5, 18, 2.25, 5.4, 1.45, 125, 4.4, 2, '#e2683d', { price: 100, text: 'Hält mehr aus, als man ihr zutraut.' }),
  pritsche: car('Pritsche', 'normal', 26, 18, 2.2, 5.1, 1.8, 145, 4.7, 2.05, '#3f8f5b', { price: 140, terrain: { sand: { speed: 1.05, grip: 1.25 }, gras: { speed: 1.05, grip: 1.2 }, feld: { speed: 1.08, grip: 1.2 } }, text: 'Fühlt sich abseits der Straße wohl.' }),
  gelbeeile: car('Gelbe Eile', 'normal', 28, 22, 2.4, 5.4, 1.35, 105, 4.2, 2, '#ffc21f', { price: 180, text: 'Kennt jede Abkürzung.' }),
  paketblitz: car('Paketblitz', 'normal', 26.5, 19, 2.15, 5, 2, 165, 4.8, 2.15, '#e23f6d', { price: 220, text: 'Liefert auch bei Gegenverkehr.' }),
  donnerbolzen: car('Donnerbolzen', 'sport', 31, 25, 2.25, 4.7, 1.5, 110, 4.7, 2.05, '#d9343f', { price: 420, text: 'Viel Kraft, wenig Geduld.' }),
  duenenfloh: car('Dünenfloh', 'sport', 28.5, 26, 2.75, 5, 0.85, 88, 3.5, 2.2, '#ff8a1f', { price: 340, terrain: { sand: { speed: 1.12, grip: 1.45 }, gras: { speed: 1.08, grip: 1.35 }, feld: { speed: 1.1, grip: 1.3 } }, text: 'Je mehr Sand, desto besser.' }),
  flachmann: car('Flachmann', 'sport', 32, 27, 2.6, 6, 1.2, 92, 4.4, 2.1, '#7a4fe0', { price: 600, text: 'Passt unter fast jede Schranke.' }),
  zitronenpfeil: car('Zitronenpfeil', 'sport', 35, 30, 2.75, 6.6, 0.95, 76, 4.9, 2.1, '#f2e22e', { price: 900, terrain: { sand: { grip: 0.8 }, gras: { grip: 0.8 }, schnee: { grip: 0.8 } }, text: 'Sauer schnell. Mag keine Wände.' }),
  linie13: car('Linie 13', 'brummer', 23.5, 13, 1.75, 4.8, 4.5, 270, 8.6, 2.5, '#2f7fd6', { price: 380, text: 'Nächster Halt: nirgendwo.' }),
  muellmops: car('Müllmops', 'brummer', 23, 14, 1.85, 5, 4.2, 285, 6.4, 2.5, '#4fae4a', { price: 450, text: 'Räumt alles aus dem Weg.' }),
  loeschzug: car('Löschzug', 'brummer', 26, 16, 1.85, 4.9, 4, 255, 7.5, 2.5, '#e0322f', { price: 620, text: 'Eilig hat er es immer.' }),
  stampfer: car('Stampfer', 'brummer', 26.5, 19, 2.15, 5, 2.8, 235, 4.6, 2.9, '#2fb58a', { price: 800, crush: true, terrain: { sand: { speed: 1.08, grip: 1.3 }, gras: { speed: 1.06, grip: 1.25 }, feld: { speed: 1.1, grip: 1.3 }, schnee: { speed: 1.08, grip: 1.4 } }, text: 'Wird von Zäunen nicht langsamer.' }),
  eiswagen: car('Eiswagen', 'brummer', 25, 17, 2.15, 5, 2.1, 180, 4.6, 2.1, '#ff86ae', { price: 260, text: 'Drei Kugeln Flucht, bitte.' }),
  badewanne: car('Badewanne', 'verrueckt', 26, 21, 2.5, 4.4, 0.8, 100, 3.7, 2, '#f7f3ea', { mission: 'schwimmer', swims: true, terrain: { wasser: { speed: 1.75, grip: 1 } }, text: 'Fährt auch auf dem Wasser.' }),
  toaster: car('Toaster', 'verrueckt', 27.5, 24, 2.7, 5.3, 1, 135, 3.3, 2, '#b9c4cf', { mission: 'zerleger3', text: 'Knusprig, praktisch, schnell.' }),
  wurstmobil: car('Wurstmobil', 'verrueckt', 27.5, 20, 2.25, 4.6, 1.7, 155, 5.2, 2.1, '#d2553a', { secret: 'land', text: 'Mit extra Senf.' }),
  rennsofa: car('Rennsofa', 'verrueckt', 29.5, 24, 2.55, 4.3, 1, 105, 3, 2.4, '#8b3fb5', { secret: 'stadt', text: 'Bequemer flieht niemand.' }),
  goldesel: car('Goldesel', 'verrueckt', 28, 22, 2.5, 5.2, 1.6, 140, 4.2, 2.1, '#ffc933', { secret: 'wueste', money: 1.5, text: 'Bringt die Hälfte mehr Geld.' }),
  schneeflitzer: car('Schneeflitzer', 'verrueckt', 29.5, 26, 2.6, 5.4, 0.9, 92, 3.6, 1.8, '#38a7f0', { secret: 'schnee', terrain: { schnee: { speed: 1.15, grip: 2 }, eis: { grip: 4 } }, text: 'Liebt Schnee und sogar Eis.' }),
  // Verfolger
  streife: car('Streifenwagen', 'polizei', 27, 17, 1.95, 4.6, 1.25, 42, 4.3, 1.95, null, { response: 8, crew: 1, points: 30, coins: 3 }),
  mannschaft: car('Einsatzwagen', 'polizei', 27, 15, 1.7, 4.6, 2.9, 115, 5.7, 2.3, null, { response: 7, crew: 2, points: 50, coins: 5 }),
  gelaende: car('Geländewagen', 'polizei', 29.5, 20, 2.05, 5, 2, 90, 4.5, 2.2, null, { response: 8, crew: 1, points: 60, coins: 6, terrain: { sand: { speed: 1.08, grip: 1.3 }, gras: { speed: 1.06, grip: 1.25 }, feld: { speed: 1.1, grip: 1.3 }, schnee: { speed: 1.08, grip: 1.4 } } }),
  panzer: car('Panzer', 'polizei', 13, 8, 1.15, 9, 11, 420, 6.2, 3.4, null, { response: 5, crew: 0, crush: true, points: 150, coins: 15 }),
};
export const GROUPS = { normal: 'Normal', sport: 'Sport', brummer: 'Brummer', verrueckt: 'Verrückt' };

// Diese Autos fahren und parken in der Welt
export const TRAFFIC = {
  kinds: ['familienkutsche', 'familienkutsche', 'pritsche', 'gelbeeile', 'gelbeeile', 'paketblitz', 'knubbel', 'eiswagen', 'linie13', 'muellmops', 'donnerbolzen'],
  paints: ['#e2683d', '#3f8f5b', '#5f6fd0', '#d9d2c5', '#c94f7c', '#38a7a0', '#e0b030', '#8a5bb8'],
  speed: 11,
  lane: 2.4,
  count: { stadt: 9, wueste: 3, land: 4, schnee: 3 },
  spawnMin: 66,
  spawnMax: 100,
  dropAt: 118,
};

// Fahndungsstufen. Zahlen: so viele gleichzeitig. gap: Sekunden bis zum nächsten Verfolger,
// sperre: Sekunden bis zur nächsten Straßensperre, rage: kürzere Pausen zwischen Angriffen
export const LEVELS = [
  { from: 0, streife: 2, gap: 7 },
  { from: 100, news: 'Hubschrauber beobachtet dich', streife: 3, heli: 1, gap: 5 },
  { from: 200, news: 'Einsatzwagen kesseln ein', streife: 3, mannschaft: 1, heli: 1, gap: 4.5 },
  { from: 320, news: 'Achtung, Straßensperren', streife: 4, mannschaft: 1, heli: 1, gap: 4, sperre: 15 },
  { from: 480, news: 'Geländewagen rücken an', streife: 3, mannschaft: 1, gelaende: 2, heli: 1, gap: 3.6, sperre: 14 },
  { from: 680, news: 'Kampfhubschrauber', streife: 3, mannschaft: 1, gelaende: 2, kampfheli: 1, gap: 3.2, sperre: 13 },
  { from: 920, news: 'Panzer', streife: 3, mannschaft: 2, gelaende: 2, kampfheli: 1, panzer: 1, gap: 3, sperre: 12 },
  { from: 1200, news: 'Jetzt von allem mehr', streife: 3, mannschaft: 2, gelaende: 3, kampfheli: 1, panzer: 1, gap: 2.6, sperre: 11 },
  { from: 1550, news: 'Alles wird schneller', streife: 3, mannschaft: 3, gelaende: 3, kampfheli: 2, panzer: 2, gap: 2.2, sperre: 10, rage: 0.75 },
  { from: 2000, news: 'Ufos!', streife: 3, mannschaft: 3, gelaende: 3, kampfheli: 2, panzer: 2, ufo: 1, gap: 2, sperre: 9, rage: 0.7 },
];

export const SCORE = {
  perSecond: 4,        // nur in Bewegung
  movingFrom: 3,
  smash: 1,            // Kaktus, Zaun und Ähnliches
  jump: 20,
  jumpFrom: 0.45,      // so lange muss man in der Luft sein
  driftFrom: 0.6,      // ab dieser Dauer zählt ein Drift
  drift: 7,            // Punkte pro Sekunde Drift
  driftMax: 25,
  comboTime: 5,        // so schnell muss der nächste Verfolger folgen, damit es mehrfach zählt
  comboMax: 5,
  patrolCredit: 4,     // so lange nach einer Berührung zählt ein Wrack als eigenes …
  patrolNear: 30,      // … oder wenn es so nah am Spieler passiert, also hingelockt wurde
};

export const DAMAGE = {
  wallFrom: 7,         // erst ab diesem Aufpralltempo tut eine Wand weh
  wall: 1.5,
  ramFrom: 3,
  ram: 1.15,
  ramBase: 2,
  ramPause: 0.55,      // kurze Schonzeit zwischen zwei Rammstößen
  patrolWall: 2.1,
  patrolRam: 1.7,
  blast: 3,            // Einschläge treffen Verfolger und Verkehr so viel härter als den Spieler
  smokeBelow: 0.35,
  fireBelow: 0.15,
};

export const BUST = {
  speed: 3.2,          // langsamer als das gilt als „steht“
  near: 8.5,           // so nah muss eine Streife sein
  fill: 2.4,           // Sekunden bis geschnappt
  drain: 1,            // Sekunden, bis der Balken wieder leer ist
  grace: 2.5,          // Schonzeit nach dem Start
  footNear: 2.3,       // zu Fuß: so nah muss ein Polizist kommen
  footFill: 1.5,
};

export const PATROL = {
  firstAt: 0.6,        // die erste kommt sofort
  spawnMin: 72,
  spawnMax: 92,
  dropAt: 125,         // abgehängt: verschwindet und kommt neu
  leadMax: 1.1,        // so weit wird der Weg des Spielers vorausberechnet
  boostFrom: 38,       // weit hinten fährt sie schneller …
  boost: 1.22,
  careless: 0.24,      // Anteil der Zeit, in dem sie nicht auf Hindernisse achtet
  tightTurn: 0.85,     // muss sie stärker als so weit drehen (Bogenmaß), nimmt sie nah am Spieler Tempo raus
  tightSpeed: 14,
  parkAt: 6.5,         // steht der Spieler, hält sie in diesem Abstand an und kesselt ihn ein
  stunned: 0.7,        // so lange rollt sie nach einem Treffer aus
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
  turn: 5,
  door: 3.1,           // so nah muss ein Fahrzeug sein
  doorSpeed: 6.5,      // so langsam muss es sein
  sink: 1.1,           // Sekunden, bis ein Auto untergeht
  hurtPause: 1.3,
  copSpeed: 7.7,
  copMax: 7,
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
  { id: 'stufe4', text: 'Erreiche Stufe 4', stat: 'stufe', goal: 4, money: 40 },
  { id: 'springer1', text: 'Springe 10 Mal über eine Schanze', stat: 'spruenge', goal: 10, money: 50 },
  { id: 'schwimmer', text: 'Schwimme insgesamt 60 Sekunden', stat: 'schwimmzeit', goal: 60, car: 'badewanne' },
  { id: 'drifter1', text: 'Drifte insgesamt 90 Sekunden', stat: 'driftzeit', goal: 90, money: 60 },
  { id: 'sammler1', text: 'Sammle 300 Münzen', stat: 'muenzen', goal: 300, money: 60 },
  { id: 'einsatz', text: 'Klaue 5 Einsatzfahrzeuge', stat: 'geklaut', goal: 5, money: 70 },
  { id: 'zerleger2', text: 'Zerstöre 50 Verfolger', stat: 'zerstoert', goal: 50, money: 90 },
  { id: 'biome', text: 'Besuche alle vier Gegenden in einer Runde', stat: 'biome', goal: 4, money: 80 },
  { id: 'stufe7', text: 'Erreiche Stufe 7', stat: 'stufe', goal: 7, money: 100 },
  { id: 'zerleger3', text: 'Zerstöre 100 Verfolger', stat: 'zerstoert', goal: 100, car: 'toaster' },
  { id: 'fahrer2', text: 'Fahre insgesamt 60 Kilometer', stat: 'km', goal: 60, money: 120 },
  { id: 'geheim', text: 'Finde 3 Geheimorte', stat: 'geheimorte', goal: 3, money: 120 },
  { id: 'panzer', text: 'Zerstöre 3 Panzer', stat: 'panzer', goal: 3, money: 150 },
  { id: 'stufe10', text: 'Erreiche Stufe 10', stat: 'stufe', goal: 10, money: 200 },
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
  slowFrame: 0.0215,   // im Schnitt langsamer als etwa 46 Bilder pro Sekunde
  frames: 100,
};

// Online-Bestenliste: Adresse des Supabase-Projekts und sein öffentlicher Schlüssel (sb_publishable_…).
// Leer heißt ausgeschaltet, dann ist die Bestenliste nirgends zu sehen. Niemals den geheimen Schlüssel eintragen!
export const ONLINE = { url: '', key: '' };
