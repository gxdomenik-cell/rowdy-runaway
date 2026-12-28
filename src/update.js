// Offline-Betrieb und neue Versionen. Neu geladen wird nur im Startbild, nie mitten in einer Fahrt.
export class Update {
  /** calm() sagt, ob ein Neuladen gerade nicht stört */
  constructor(calm) {
    this.calm = calm;
    const sw = navigator.serviceWorker;
    if (!sw) return;
    const known = !!sw.controller; // beim allerersten Besuch gibt es nichts zu wechseln
    sw.addEventListener('controllerchange', () => {
      if (!known || this.done) return;
      this.done = this.wanted = true;
      this.check();
    });
    sw.register('./sw.js', { updateViaCache: 'none' }).then((reg) => {
      this.reg = reg;
      this.check();
      reg.addEventListener('updatefound', () => {
        const next = reg.installing;
        next?.addEventListener('statechange', () => next.state === 'installed' && this.check());
      });
      // Eine installierte App bleibt oft tagelang offen
      document.addEventListener('visibilitychange', () => !document.hidden && reg.update().catch(() => {}));
    }).catch(() => {}); // ohne Service Worker läuft das Spiel genauso, nur nicht offline
  }

  /** Immer wenn das Startbild erscheint */
  check() {
    if (!this.calm()) return;
    if (this.wanted) {
      this.wanted = false;
      return location.reload();
    }
    if (this.reg?.waiting && navigator.serviceWorker.controller) this.reg.waiting.postMessage('wechseln');
  }
}
