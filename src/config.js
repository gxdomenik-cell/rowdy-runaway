// Alle Zahlen zum Einstellen. Längen in Metern, Zeiten in Sekunden, Tempo in Metern pro Sekunde.

export const VERSION = '0.1.0';

export const WORLD = {
  tile: 64,            // Kantenlänge einer Kachel
  loadRadius: 112,     // so weit um den Spieler herum wird die Welt gebaut
  dropRadius: 170,     // ab hier werden Kacheln wieder entfernt
  roadHalf: 5,         // halbe Straßenbreite
  roadBend: 14,        // so weit darf eine Straße seitlich ausschwingen
};

export const CAMERA = {
  width: 95,           // so viele Meter Welt sind quer zu sehen
  menuWidth: 34,       // im Startbild näher dran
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

export const SURFACES = {
  road: { speed: 1, grip: 1, steer: 1, dust: 0 },
  sand: { speed: 0.9, grip: 0.6, steer: 0.95, dust: 1 },
};

// speed: Höchsttempo, accel: Beschleunigung, turn: Lenkung (Bogenmaß pro Sekunde),
// grip: Seitenhalt, mass: Gewicht in Tonnen, hp: Zustand
export const VEHICLES = {
  knubbel: {
    name: 'Knubbel', speed: 26, accel: 21, turn: 2.45, response: 11, grip: 5.6,
    reverse: 9, mass: 1.1, hp: 100, length: 3.7, width: 1.95,
  },
  streife: {
    name: 'Streifenwagen', speed: 27, accel: 17, turn: 1.95, response: 8, grip: 4.6,
    reverse: 9, mass: 1.25, hp: 42, length: 4.3, width: 1.95,
  },
};

// Fahndungsstufen. patrols: so viele Streifenwagen gleichzeitig, gap: Abstand zwischen zwei neuen.
// Die weiteren Gegner folgen in Etappe 2.
export const LEVELS = [
  { from: 0, patrols: 2, gap: 7 },
  { from: 100, patrols: 3, gap: 5 },
  { from: 200, patrols: 4, gap: 4 },
  { from: 320, patrols: 5, gap: 3.5 },
  { from: 480, patrols: 6, gap: 3 },
  { from: 680, patrols: 7, gap: 2.5 },
  { from: 920, patrols: 7, gap: 2 },
  { from: 1200, patrols: 8, gap: 1.8 },
  { from: 1550, patrols: 8, gap: 1.5 },
  { from: 2000, patrols: 9, gap: 1.2 },
];

export const SCORE = {
  perSecond: 4,        // nur solange das Auto rollt
  movingFrom: 3,
  smash: 1,            // Kaktus, Zaun und Ähnliches
  patrol: 30,          // zerstörter Streifenwagen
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
  smokeBelow: 0.35,
  fireBelow: 0.15,
};

export const BUST = {
  speed: 3.2,          // langsamer als das gilt als „steht“
  near: 8.5,           // so nah muss eine Streife sein
  fill: 2.4,           // Sekunden bis geschnappt
  drain: 1.0,          // Sekunden, bis der Balken wieder leer ist
  grace: 2.5,          // Schonzeit nach dem Start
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

export const EFFECTS = {
  dustMax: 800,
  debrisMax: 420,
  trackMax: 1100,
  dustRate: 52,        // Staubwürfel pro Sekunde beim Spieler
  dustRatePatrol: 20,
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
