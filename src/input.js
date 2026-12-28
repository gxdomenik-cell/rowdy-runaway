// Touch und Tastatur. Links tippen lenkt links, rechts tippen lenkt rechts, beide Seiten bremsen.

const LEFT = 1, RIGHT = -1; // positiv heißt: Nase nach links

export class Input {
  /** @param stage das Spielfeld, toStage rechnet Bildschirmpunkte in (evtl. gedrehte) Spielfeldpunkte um */
  constructor(stage, toStage) {
    this.touches = new Map();
    this.keys = new Set();
    this.pressed = { left: -1, right: -1 };
    this.clock = 0;
    this.onTap = () => {};
    this.onKey = () => {};

    const side = (e) => {
      const p = toStage(e.clientX, e.clientY);
      return p.x < p.width / 2 ? LEFT : RIGHT;
    };
    stage.addEventListener('pointerdown', (e) => {
      if (e.target.closest('button, a, label, input, .rollt, [role=button]')) return; // Knöpfe lenken nicht mit
      e.preventDefault();
      this.touches.set(e.pointerId, side(e));
      this.onTap();
    });
    addEventListener('pointermove', (e) => {
      if (this.touches.has(e.pointerId)) this.touches.set(e.pointerId, side(e));
    });
    const up = (e) => this.touches.delete(e.pointerId);
    addEventListener('pointerup', up);
    addEventListener('pointercancel', up);

    // iPhone: kein Zoomen, kein Scrollen, kein Kontextmenü
    for (const type of ['gesturestart', 'dblclick', 'contextmenu', 'selectstart']) {
      document.addEventListener(type, (e) => e.target.closest?.('input') || e.preventDefault());
    }
    document.addEventListener('touchmove', (e) => e.target.closest?.('.rollt') || e.preventDefault(), { passive: false });

    addEventListener('keydown', (e) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      this.keys.add(e.code);
      this.onKey(e.code, e);
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => this.release());
  }

  release() {
    this.touches.clear();
    this.keys.clear();
    this.pressed.left = this.pressed.right = -1;
  }

  /** Einmal pro Rechenschritt. Liefert { steer: -1..1, brake } */
  read(dt) {
    this.clock += dt;
    let left = this.keys.has('KeyA') || this.keys.has('ArrowLeft');
    let right = this.keys.has('KeyD') || this.keys.has('ArrowRight');
    const key = this.keys.has('KeyS') || this.keys.has('ArrowDown') || this.keys.has('Space');
    for (const s of this.touches.values()) s === LEFT ? (left = true) : (right = true);

    const p = this.pressed;
    p.left = left ? (p.left < 0 ? this.clock : p.left) : -1;
    p.right = right ? (p.right < 0 ? this.clock : p.right) : -1;

    if (left && right) {
      // Beide Seiten bremsen. Wer vorher schon gelenkt hat, dreht dabei weiter in diese Richtung.
      const gap = p.left - p.right;
      return { steer: Math.abs(gap) < 0.12 ? 0 : gap < 0 ? LEFT : RIGHT, brake: true, left, right };
    }
    return { steer: left ? LEFT : right ? RIGHT : 0, brake: key, left, right };
  }
}
