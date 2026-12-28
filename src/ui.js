// Anzeige und Menüs. Dreht das Spielfeld, wenn das Handy hochkant gehalten wird.
import { LEVELS, POWERUPS, VERSION } from './config.js';
import { Minimap, bigMap } from './minimap.js';

const $ = (id) => document.getElementById(id);
const REASON = {
  schrott: ['Schrott!', 'Dein Fahrzeug hat aufgegeben.'],
  geschnappt: ['Geschnappt!', 'Die Polizei hat dich festgehalten.'],
  ausgeknockt: ['Ausgeknockt!', 'Das war ein Herz zu viel.'],
};
const STAR = 'M12 1.500l3.250 6.900 7.500.950-5.500 5.200 1.400 7.450L12 18.350 5.350 22l1.400-7.450-5.500-5.200 7.500-.950z';

/** Reagiert schon beim Aufsetzen des Fingers, nicht erst beim Loslassen. Tastatur geht genauso. */
export function tap(button, run) {
  button.addEventListener('pointerdown', (e) => {
    if (e.button) return;
    e.preventDefault();
    run(e);
  });
  button.addEventListener('click', (e) => e.detail === 0 && run(e)); // Enter, Leertaste oder Vorlesehilfe
}

export class Ui {
  constructor() {
    this.frame = $('rahmen');
    this.stage = $('feld');
    this.canvas = $('bild');
    this.map = new Minimap($('karte'));
    this.shown = {};
    this.floats = [];
    this.project = () => ({ x: 0, y: 0 });
    this.onPause = this.onResume = this.onRestart = this.onResize = this.onDoor = this.onBack = this.onGarage = this.onMissions = this.onSettings = this.onSwitch = this.onBoard = this.onMap = this.onMapClose = () => {};
    tap($('pause'), () => this.onPause());
    tap($('weiter'), () => this.onResume());
    tap($('neu'), () => this.onRestart());
    tap($('tuer'), () => this.onDoor());
    tap($('karte'), () => this.onMap());
    for (const b of document.querySelectorAll('[data-geh]')) tap(b, () => this[b.dataset.geh]());
    for (const b of document.querySelectorAll('[data-schalter]')) tap(b, () => this.onSwitch(b.dataset.schalter));
    $('sterne').innerHTML = LEVELS.map(() => `<svg viewBox="0 0 24 24"><path class="leer" d="${STAR}"/><path class="voll" d="${STAR}"/></svg>`).join('');
    this.stars = [...$('sterne').children];
    new ResizeObserver(() => this.measure()).observe(this.frame);
    $('version').textContent = `Version ${VERSION}`;
  }

  measure() {
    const w = this.frame.clientWidth, h = this.frame.clientHeight;
    if (!w || !h || document.activeElement?.matches('input')) return; // die Bildschirmtastatur soll nichts umwerfen
    this.turned = h > w;
    this.screenWidth = w;
    this.width = this.turned ? h : w;
    this.height = this.turned ? w : h;
    this.stage.classList.toggle('gedreht', this.turned);
    this.stage.style.width = `${this.width}px`;
    this.stage.style.height = `${this.height}px`;
    this.stage.style.transform = this.turned ? `translateX(${w}px) rotate(90deg)` : '';
    this.onResize(this.width, this.height);
  }

  /** Bildschirmpunkt in Spielfeldpunkt umrechnen */
  toStage(x, y) {
    return this.turned
      ? { x: y, y: this.screenWidth - x, width: this.width, height: this.height }
      : { x, y, width: this.width, height: this.height };
  }

  show(state) {
    this.page = this.stage.dataset.zustand = state;
  }

  ready() {
    $('los').textContent = 'Tippen zum Losfahren';
  }

  menu({ best, rounds }) {
    this.show('menu');
    this.stage.classList.remove('zufuss');
    $('rekord').textContent = best ? `Rekord ${best}` : '';
    $('hilfe').hidden = rounds > 5; // wer schon ein paar Runden gefahren ist, kennt die Steuerung
  }

  ride(level) {
    this.show('fahrt');
    this.shown = {};
    this.clearFloats();
    this.setStars(level, 0);
    this.announce('');
    this.note('');
    this.place('');
  }

  switches(settings) {
    for (const b of document.querySelectorAll('[data-schalter]')) b.setAttribute('aria-checked', settings[b.dataset.schalter]);
  }

  over({ reason, points, best, record, stars, destroyed, money, done }) {
    const [title, text] = REASON[reason];
    $('ende-titel').textContent = title;
    $('ende-text').textContent = text;
    $('ende-punkte').textContent = points;
    $('ende-rekord').textContent = record ? 'Neuer Rekord!' : `Rekord ${best}`;
    $('ende-rekord').classList.toggle('neu', record);
    $('ende-sterne').innerHTML = `<svg viewBox="0 0 24 24"><path d="${STAR}"/></svg>`.repeat(stars);
    $('ende-sterne').setAttribute('aria-label', `${stars} Sterne`);
    $('ende-zerlegt').textContent = destroyed;
    $('ende-geld').textContent = `+${money}`;
    $('ende-mission').textContent = done.length ? `Mission geschafft: ${done[0].text}${done.length > 1 ? ` und ${done.length - 1} weitere` : ''}` : '';
    this.show('ende');
  }

  /** Volle Sterne, der nächste füllt sich langsam. part: 0 bis 1 */
  setStars(level, part) {
    this.stars.forEach((s, i) => {
      s.classList.toggle('an', i <= level);
      s.classList.toggle('teil', i === level + 1);
      s.style.setProperty('--k', i <= level ? 1 : i === level + 1 ? part : 0);
    });
  }
  /** Ein neuer Stern springt auf */
  star(level) {
    this.setStars(level, 0);
    this.shown.stars = null;
    this.replay(this.stars[level], 'neu');
  }

  replay(el, name) {
    el.classList.remove(name);
    void el.getBoundingClientRect();
    el.classList.add(name);
  }

  /** Große Ansage in der Mitte */
  announce(text, sub = '') {
    $('ansage-gross').textContent = text;
    $('ansage-klein').textContent = sub;
    $('ansage').classList.remove('an');
    if (text) {
      this.place('');
      this.replay($('ansage'), 'an');
    }
  }

  /** Kleiner Hinweis unten */
  note(text, color = '') {
    const n = $('hinweis');
    n.textContent = text;
    n.style.setProperty('--farbe', color);
    n.classList.remove('an');
    if (text) this.replay(n, 'an');
  }

  /** Name der Stadt oder des Dorfes beim Hineinfahren */
  place(name) {
    $('ort').textContent = name;
    $('ort').classList.remove('an');
    if (name) this.replay($('ort'), 'an');
  }

  openMap(g) {
    const sheet = $('k-blatt');
    sheet.replaceChildren(...bigMap(g).flatMap(([text, x, y, kind, turn]) => {
      const make = (name) => {
        const el = document.createElement('span');
        el.className = name;
        el.textContent = text;
        el.style.left = `${x * 100}%`;
        el.style.top = `${y * 100}%`;
        return el;
      };
      if (kind !== 'ich') return [make(kind)];
      const me = make('ich');
      me.style.rotate = `${turn}rad`;
      return [make('ring'), me];
    }));
    $('karte-stand').innerText = `${g.saved.found.length} von 14 Orten\nentdeckt`;
    this.show('karte');
  }

  /** Aufsteigende Zahl an einer Stelle der Welt */
  float(text, x, y, z, big = false) {
    const el = document.createElement('div');
    el.className = big ? 'plus gross' : 'plus';
    el.textContent = text;
    $('zahlen').append(el);
    this.floats.push({ el, x, y, z, age: 0 });
  }

  clearFloats() {
    for (const f of this.floats) f.el.remove();
    this.floats.length = 0;
  }

  set(key, value, apply) {
    if (this.shown[key] === value) return;
    this.shown[key] = value;
    apply(value);
  }

  update(g, dt) {
    if (g.state !== 'ride' && g.state !== 'over') return;
    const { player } = g;
    this.map.draw(g, dt);
    this.set('points', Math.floor(g.points), (v) => ($('punkte').textContent = v));
    this.set('money', Math.floor(g.round.money), (v) => {
      $('geld-zahl').textContent = v;
      if (v) this.replay($('geld'), 'hopp');
    });
    const now = LEVELS[g.level].from, next = LEVELS[g.level + 1]?.from;
    this.set('stars', next ? Math.floor(((g.points - now) / (next - now)) * 25) / 25 : 1, (v) => this.setStars(g.level, v));
    this.set('hunt', g.enemies.active > 0, (v) => $('sterne').classList.toggle('jagd', v));

    this.set('foot', player.foot, (v) => this.stage.classList.toggle('zufuss', v));
    if (player.foot) this.set('hearts', `${player.hearts}/${player.look.hearts}`, () => {
      $('herzen').replaceChildren(...Array.from({ length: player.look.hearts }, (_, i) => {
        const el = document.createElement('i');
        el.className = i < player.hearts ? 'voll' : '';
        return el;
      }));
    });
    this.set('door', !player.foot || !!player.near, (v) => $('tuer').classList.toggle('bereit', v));

    for (let i = 0; i < 2; i++) {
      const p = player.power[i], el = $('power').children[i];
      this.set(`power${i}`, p ? p.id : '', (id) => {
        el.className = id;
        el.style.setProperty('--farbe', id ? POWERUPS[id].color : '');
      });
      if (p) el.style.setProperty('--rest', (p.left / POWERUPS[p.id].time).toFixed(2));
    }

    this.set('bust', Math.round(player.bust * 100), (v) => {
      $('schnapp').classList.toggle('an', v > 0);
      $('schnapp-balken').style.transform = `scaleX(${v / 100})`;
    });
    this.set('bustText', player.foot ? 'Schnell tippen!' : 'Fahr weg!', (v) => ($('schnapp-text').textContent = v));

    for (let i = this.floats.length - 1; i >= 0; i--) {
      const f = this.floats[i];
      f.age += dt;
      if (f.age > 1.1) {
        f.el.remove();
        this.floats.splice(i, 1);
        continue;
      }
      const p = this.project(f.x, f.y + f.age * 5, f.z);
      f.el.style.transform = `translate(${p.x * this.width}px, ${p.y * this.height}px) translate(-50%, -50%) scale(${Math.min(1, 0.5 + f.age * 4)})`;
      f.el.style.opacity = f.age > 0.8 ? (1.1 - f.age) / 0.3 : 1;
    }
  }
}
