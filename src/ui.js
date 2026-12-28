// Anzeige und Menüs. Dreht das Spielfeld, wenn das Handy hochkant gehalten wird.
import { DAMAGE, LEVELS, POWERUPS, VERSION } from './config.js';
import { Minimap } from './minimap.js';

const $ = (id) => document.getElementById(id);
const REASON = {
  schrott: ['Schrott!', 'Dein Auto hat aufgegeben.'],
  geschnappt: ['Geschnappt!', 'Sie haben dich eingekesselt.'],
  ausgeknockt: ['Ausgeknockt!', 'Das war ein Herz zu viel.'],
};

export class Ui {
  constructor() {
    this.frame = $('rahmen');
    this.stage = $('feld');
    this.canvas = $('bild');
    this.map = new Minimap($('karte'));
    this.shown = {};
    this.floats = [];
    this.project = () => ({ x: 0, y: 0 });
    this.onPause = this.onResume = this.onRestart = this.onResize = this.onDoor = this.onBack = this.onGarage = this.onMissions = this.onSettings = this.onSwitch = this.onBoard = () => {};
    $('pause').addEventListener('click', () => this.onPause());
    $('weiter').addEventListener('click', () => this.onResume());
    $('neu').addEventListener('click', () => {
      this.pause(false);
      this.onRestart();
    });
    for (const b of document.querySelectorAll('[data-geh]')) b.addEventListener('click', () => this[b.dataset.geh]());
    for (const b of document.querySelectorAll('[data-schalter]')) b.addEventListener('click', () => this.onSwitch(b.dataset.schalter));
    // Sofort beim Aufsetzen des Fingers, nicht erst beim Loslassen
    $('tuer').addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.onDoor();
    });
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
    $('rekord').textContent = best ? `Dein Rekord: ${best}` : '';
    $('hilfe').hidden = rounds > 5; // wer schon ein paar Runden gefahren ist, kennt die Steuerung
  }

  ride(level) {
    this.show('fahrt');
    this.shown = {};
    this.clearFloats();
    this.setLevel(level);
    this.announce('');
    this.note('');
  }

  switches(settings) {
    for (const b of document.querySelectorAll('[data-schalter]')) b.setAttribute('aria-checked', settings[b.dataset.schalter]);
  }

  pause(on) {
    this.show(on ? 'pause' : 'fahrt');
  }

  over({ reason, points, best, record, level, destroyed, money, done }) {
    const [title, text] = REASON[reason];
    $('ende-titel').textContent = title;
    $('ende-text').textContent = text;
    $('ende-punkte').textContent = points;
    $('ende-rekord').textContent = record ? 'Neuer Rekord!' : `Rekord: ${best}`;
    $('ende-rekord').classList.toggle('neu', record);
    $('ende-stufe').textContent = level + 1;
    $('ende-zerlegt').textContent = destroyed;
    $('ende-geld').textContent = `+${money}`;
    $('ende-mission').textContent = done.length ? `Mission geschafft: ${done[0].text}${done.length > 1 ? ` und ${done.length - 1} weitere` : ''}` : '';
    this.show('ende');
  }

  setLevel(level) {
    $('stufe-zahl').textContent = level + 1;
    this.stage.style.setProperty('--hitze', level / (LEVELS.length - 1));
  }

  levelUp(level) {
    this.setLevel(level);
    this.announce(`Stufe ${level + 1}`, LEVELS[level].news);
    this.replay($('stufe'), 'hopp');
  }

  replay(el, name) {
    el.classList.remove(name);
    void el.offsetWidth;
    el.classList.add(name);
  }

  /** Große Ansage in der Mitte */
  announce(text, sub = '') {
    $('ansage-gross').textContent = text;
    $('ansage-klein').textContent = sub;
    $('ansage').classList.remove('an');
    if (text) this.replay($('ansage'), 'an');
  }

  /** Kleiner Hinweis unten */
  note(text, color = '') {
    const n = $('hinweis');
    n.textContent = text;
    n.style.setProperty('--farbe', color);
    n.classList.remove('an');
    if (text) this.replay(n, 'an');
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
    this.set('progress', next ? Math.floor(((g.points - now) / (next - now)) * 50) / 50 : 1, (v) => ($('stufe-balken').style.transform = `scaleX(${v})`));
    this.set('patrols', g.enemies.active > 0, (v) => $('stufe').classList.toggle('blink', v));

    this.set('foot', player.foot, (v) => this.stage.classList.toggle('zufuss', v));
    if (player.foot) this.set('hearts', `${player.hearts}/${player.look.hearts}`, () => {
      const box = $('herzen');
      box.replaceChildren(...Array.from({ length: player.look.hearts }, (_, i) => {
        const el = document.createElement('i');
        el.className = i < player.hearts ? 'voll' : '';
        return el;
      }));
    });
    else this.set('health', Math.ceil(player.health * 100), (v) => {
      $('zustand-balken').style.transform = `scaleX(${v / 100})`;
      $('zustand').classList.toggle('knapp', player.health < DAMAGE.smokeBelow);
    });
    this.set('door', !player.foot || !!player.near, (v) => $('tuer').classList.toggle('bereit', v));
    this.set('doorText', !player.foot ? 'Raus' : player.near ? 'Rein' : '', (v) => ($('tuer-text').textContent = v));

    for (let i = 0; i < 2; i++) {
      const p = player.power[i], el = $('power').children[i];
      this.set(`power${i}`, p ? p.id : '', (id) => {
        el.className = id;
        el.style.setProperty('--farbe', id ? POWERUPS[id].color : '');
      });
      if (p) el.style.setProperty('--rest', (p.left / POWERUPS[p.id].time).toFixed(2));
    }

    const bust = Math.round(player.bust * 100);
    this.set('bust', bust, (v) => {
      $('schnapp').classList.toggle('an', v > 0);
      $('schnapp-balken').style.transform = `scaleX(${v / 100})`;
    });
    this.set('bustText', player.foot ? 'Lauf weg!' : 'Fahr weiter!', (v) => ($('schnapp-text').textContent = v));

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
