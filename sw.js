// Macht das Spiel offline spielbar.
// VERSION muss bei jeder Veröffentlichung mit src/config.js mitwachsen, sonst sehen Spieler alte Stände.
const VERSION = '0.9.1';
const PREFIX = 'rowdy-runaway-'; // andere Seiten derselben Adresse haben eigene Speicher, die bleiben unberührt
const CACHE = PREFIX + VERSION;
const FILES = [
  './', './datenschutz.html', './impressum.html', './seiten.css', './manifest.webmanifest',
  './fonts/bungee.woff2', './fonts/rubik.woff2', './vendor/three.module.js',
  './icons/icon-180.png', './icons/icon-192.png', './icons/icon-512.png', './icons/maskable-512.png', './icons/karte.webp', './icons/garage.webp',
  ...['attacks', 'audio', 'biomes', 'config', 'effects', 'enemies', 'fahrhirn', 'garage', 'haeuser', 'input', 'karte', 'leaderboard', 'main', 'minimap',
    'models', 'people', 'physics', 'pickups', 'player', 'props', 'save', 'studio', 'traffic', 'ui', 'update', 'view', 'weg', 'world'].map((name) => `./src/${name}.js`),
];

self.addEventListener('install', (e) => e.waitUntil((async () => {
  const cache = await caches.open(CACHE);
  await cache.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })));
  // Kam noch eine alte Datei aus einem Zwischenspeicher? Dann später noch einmal versuchen.
  const config = await (await cache.match('./src/config.js')).text();
  if (config.includes(`VERSION = '${VERSION}'`)) return;
  await caches.delete(CACHE);
  throw new Error('Die neue Version ist noch nicht vollständig');
})()));

self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const name of await caches.keys()) if (name.startsWith(PREFIX) && name !== CACHE) await caches.delete(name);
  await self.clients.claim();
})()));

// Die Seite sagt Bescheid, wenn ein Wechsel gerade nicht stört
self.addEventListener('message', (e) => e.data === 'wechseln' && self.skipWaiting());

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE), path = new URL(e.request.url).pathname;
    return (await cache.match(path.replace(/index\.html$/, ''), { ignoreSearch: true })) || fetch(e.request);
  })());
});
