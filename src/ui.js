// Anzeige und Menüs. Dreht das Spielfeld, wenn das Handy hochkant gehalten wird.
import { DAMAGE, LEVELS, VERSION } from './config.js';

const $ = (id) => document.getElementById(id);
const REASON = {
  schrott: ['Schrott!', 'Dein Auto hat aufgegeben.'],
  geschnappt: ['Geschnappt!', 'Die Streife hat dich eingekesselt.'],
};

export class Ui {
  constructor() {
    this.frame = $('rahmen');
    this.stage = $('feld');
    this.canvas = $('bild');
    this.shown = {};
    this.banner = 0;
    this.floats = [];
    this.project = () => ({ x: 0, y: 0 });
    this.onPause = this.onResume = this.onRestart = this.onResize = () => {};
    $('pause').addEventListener('click', () => this.onPause());
    $('weiter').addEventListener('click', () => this.onResume());
    $('neu').addEventListener('click', () => {
      this.pause(false);
      this.onRestart();
    });
    new ResizeObserver(() => this.measure()).observe(this.frame);
    $('version').textContent = `Version ${VERSION}`;
  }

  measure() {
    const w = this.frame.clientWidth, h = this.frame.clientHeight;
    if (!w || !h) return;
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
    this.stage.dataset.zustand = state;
  }

  ready() {
    $('los').textContent = 'Tippen zum Losfahren';
  }

  menu(best) {
    this.show('menu');
    $('rekord').textContent = best ? `Dein Rekord: ${best}` : '';
  }

  ride(level) {
    this.show('fahrt');
    this.shown = {};
    this.clearFloats();
    this.setLevel(level);
    this.bannerText('');
  }

  pause(on) {
    this.show(on ? 'pause' : 'fahrt');
  }

  over({ reason, points, best, record, level, destroyed }) {
    const [title, text] = REASON[reason];
    $('ende-titel').textContent = title;
    $('ende-text').textContent = text;
    $('ende-punkte').textContent = points;
    $('ende-rekord').textContent = record ? 'Neuer Rekord!' : `Rekord: ${best}`;
    $('ende-rekord').classList.toggle('neu', record);
    $('ende-stufe').textContent = level + 1;
    $('ende-zerlegt').textContent = destroyed;
    this.show('ende');
  }

  setLevel(level) {
    $('stufe-zahl').textContent = level + 1;
    this.stage.style.setProperty('--hitze', level / (LEVELS.length - 1));
  }

  levelUp(level) {
    this.setLevel(level);
    this.bannerText(`Stufe ${level + 1}`);
    const plate = $('stufe');
    plate.classList.remove('hopp');
    void plate.offsetWidth;
    plate.classList.add('hopp');
  }

  bannerText(text) {
    const b = $('ansage');
    b.textContent = text;
    b.classList.remove('an');
    if (!text) return;
    void b.offsetWidth;
    b.classList.add('an');
  }

  /** Aufsteigende Zahl an einer Stelle der Welt */
  float(text, x, y, z) {
    const el = document.createElement('div');
    el.className = 'plus';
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

  update(game, player, patrols, dt) {
    this.set('points', Math.floor(game.points), (v) => ($('punkte').textContent = v));
    const now = LEVELS[game.level].from, next = LEVELS[game.level + 1]?.from;
    this.set('progress', next ? Math.floor(((game.points - now) / (next - now)) * 50) / 50 : 1, (v) => ($('stufe-balken').style.transform = `scaleX(${v})`));
    this.set('patrols', patrols > 0, (v) => $('stufe').classList.toggle('blink', v));
    const h = player.health;
    this.set('health', Math.ceil(h * 100), (v) => {
      $('zustand-balken').style.transform = `scaleX(${v / 100})`;
      $('zustand').classList.toggle('knapp', h < DAMAGE.smokeBelow);
    });
    const bust = Math.round(player.bust * 100);
    this.set('bust', bust, (v) => {
      $('schnapp').classList.toggle('an', v > 0);
      $('schnapp-balken').style.transform = `scaleX(${v / 100})`;
    });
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
