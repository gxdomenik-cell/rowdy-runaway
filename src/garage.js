// Garage mit Autos und Figuren, Werkstatt und Missionen
import { FIGURES, MISSIONS, PAINTS, PHOTOS, UPGRADES, VEHICLES } from './config.js';
import { ORTE } from './karte.js';
import { tap } from './ui.js';
import * as save from './save.js';

const CARS = PHOTOS.cars, PEOPLE = PHOTOS.people;
const $ = (id) => document.getElementById(id);
const CAR_BARS = [['Tempo', (v) => (v.speed - 18) / 19], ['Lenkung', (v) => (v.turn * 2 + v.grip * 0.6 - 5) / 4.6], ['Panzerung', (v) => v.hp / 310]];
const FIGURE_BARS = [['Laufen', (f) => (f.run - 6) / 4.6], ['Schwimmen', (f) => f.swim / 7.4], ['Herzen', (f) => f.hearts / 9]];

const el = (tag, className = '', text = '') => {
  const e = document.createElement(tag);
  e.className = className;
  e.textContent = text;
  return e;
};
const button = (className, text, run) => {
  const b = el('button', className, text);
  b.type = 'button';
  tap(b, () => run(b));
  return b;
};
const bar = (k) => {
  const b = el('div', 'balken'), i = el('i');
  i.style.transform = `scaleX(${Math.min(1, Math.max(0.06, k)).toFixed(3)})`;
  b.append(i);
  return b;
};
const coin = (n) => {
  const s = el('span', 'preis');
  s.append(el('i', 'muenze'), String(n));
  return s;
};

export class Garage {
  /** hooks: studio, keep() speichert, sound(name), changed() neue Auswahl, drive() losfahren, close() zurück */
  constructor(saved, hooks) {
    Object.assign(this, { saved, hooks, tab: 'autos', id: saved.car, bay: false });
    tap($('g-los'), () => this.act());
    tap($('g-bau'), () => {
      this.bay = !this.bay;
      this.hooks.sound('klick');
      this.show();
    });
    for (const t of document.querySelectorAll('[data-reiter]')) tap(t, () => this.open(t.dataset.reiter));
  }

  get cars() {
    return this.tab === 'autos';
  }
  get list() {
    return this.cars ? CARS : PEOPLE;
  }
  has(id) {
    return (this.cars ? this.saved.cars : this.saved.figures).includes(id);
  }

  open(tab = this.tab) {
    this.tab = tab;
    this.id = this.cars ? this.saved.car : this.saved.figure;
    this.bay = false;
    this.show();
  }

  browse(step) {
    this.choose(this.list[(this.list.indexOf(this.id) + step + this.list.length) % this.list.length]);
  }

  /** Antippen sucht aus, was einem gehört. Ein eigener Knopf dafür ist nicht nötig. */
  choose(id) {
    this.id = id;
    this.hooks.sound('klick');
    if (this.has(id)) this.take();
    this.show();
  }
  take() {
    this.saved[this.cars ? 'car' : 'figure'] = this.id;
    this.hooks.keep();
    this.hooks.changed();
  }

  /** Großer Knopf: losfahren oder kaufen */
  act() {
    const { saved: s, id } = this;
    if (this.has(id)) return this.hooks.drive();
    if (!(this.cars ? save.buyCar(s, id) : save.buyFigure(s, id))) return this.nope($('g-los'));
    this.take();
    this.bought();
  }

  bought() {
    this.hooks.keep();
    this.hooks.sound('kasse');
    this.show();
  }
  nope(b) {
    b.classList.remove('nein');
    void b.offsetWidth;
    b.classList.add('nein');
    this.hooks.sound('nein');
  }

  show() {
    const { saved: s, id, cars } = this, item = cars ? VEHICLES[id] : FIGURES[id], owned = this.has(id);
    this.hooks.studio.show(cars ? save.choice(s, id) : save.choice(s, s.car, id), !owned && item.price === undefined, !cars);
    for (const t of document.querySelectorAll('[data-reiter]')) t.setAttribute('aria-pressed', t.dataset.reiter === this.tab);
    $('g-name').textContent = item.name;
    $('g-text').textContent = item.text;
    this.money();

    const bay = this.bay && cars && owned;
    $('g-wahl').hidden = bay;
    $('werkstatt').hidden = !bay;
    $('g-bau').hidden = !cars || !owned;
    $('g-bau').textContent = bay ? 'Fertig' : 'Ausbauen';
    if (bay) this.workshop();
    else this.shelf();

    const type = { ...item }, have = (cars && s.upgrades[id]) || {};
    for (const part in have) for (const k in UPGRADES[part]) if (k !== 'name') type[k] *= 1 + UPGRADES[part][k] * have[part];
    $('g-werte').replaceChildren(...(cars ? CAR_BARS : FIGURE_BARS).map(([name, value]) => {
      const cell = el('div', '', name);
      cell.append(bar(value(type)));
      return cell;
    }));

    const go = $('g-los');
    go.className = 'knopf';
    go.disabled = false;
    if (owned) go.textContent = 'Losfahren';
    else if (item.price !== undefined) {
      go.replaceChildren('Kaufen', coin(item.price));
      if (s.money < item.price) go.classList.add('teuer');
    } else {
      const m = MISSIONS.find((q) => q.id === item.mission), place = ORTE.find((o) => o.id === item.secret);
      go.disabled = true;
      go.classList.add('hinweis');
      go.textContent = m ? `Mission: ${m.text} (${Math.floor(save.progress(s, m))}/${m.goal})` : s.found.includes(place.id) ? `Steht hier: ${place.name}` : 'Versteckt an einem besonderen Ort. Folge dem gelben Stern.';
    }
  }

  /** Alle auf einen Blick */
  shelf() {
    const { saved: s, cars } = this, box = $('g-wahl'), P = PHOTOS, rows = Math.ceil(CARS.length / P.cols);
    box.className = this.tab;
    box.replaceChildren(...this.list.map((id, i) => {
      const item = cars ? VEHICLES[id] : FIGURES[id], own = this.has(id), b = button('karte', '', () => this.choose(id)), photo = el('i', 'foto');
      photo.style.backgroundPosition = cars ? `${-(i % P.cols) * P.w}px ${-Math.floor(i / P.cols) * P.h}px` : `${-(i % P.cols) * P.pw}px ${-rows * P.h - Math.floor(i / P.cols) * P.ph}px`;
      b.append(photo);
      b.setAttribute('aria-label', item.name);
      b.setAttribute('aria-pressed', id === this.id);
      b.classList.toggle('dabei', id === (cars ? s.car : s.figure));
      if (!own) {
        b.classList.add('zu');
        if (item.price === undefined) b.classList.add('geheim');
        else {
          const price = el('small');
          price.append(el('i', 'muenze'), String(item.price));
          b.append(price);
        }
      }
      return b;
    }));
  }

  /** Verbesserungen und Lack für das gewählte Auto */
  workshop() {
    const { saved: s, id } = this, item = VEHICLES[id], have = s.upgrades[id] || {};
    $('g-ausbau').replaceChildren(...Object.keys(UPGRADES).map((part) => {
      const price = save.upgradePrice(s, id, part), n = have[part] || 0, pips = el('span', 'stufen');
      for (let i = 0; i < 3; i++) pips.append(el('i', i < n ? 'voll' : ''));
      const b = button('ausbau', UPGRADES[part].name, (me) => (save.buyUpgrade(s, id, part) ? this.bought() : price !== null && this.nope(me)));
      b.append(pips, price === null ? el('span', 'preis', 'voll') : coin(price));
      b.classList.toggle('teuer', price === null || s.money < price);
      return b;
    }));
    const now = s.paint[id] || item.paint, colors = PAINTS.includes(item.paint) ? PAINTS : [item.paint, ...PAINTS];
    $('g-farben').replaceChildren(...colors.slice(0, 9).map((c) => {
      const b = button('farbe', '', () => {
        s.paint[id] = c;
        this.take();
        this.hooks.sound('klick');
        this.show();
      });
      b.style.background = c;
      b.setAttribute('aria-label', 'Lackieren');
      b.setAttribute('aria-pressed', c === now);
      return b;
    }));
  }

  money() {
    for (const e of document.querySelectorAll('.konto')) e.textContent = this.saved.money;
    $('m-zahl').textContent = save.claimable(this.saved).length || '';
  }

  // -------------------------------------------------------------- Missionen
  missions() {
    const s = this.saved, open = save.openMissions(s, 6);
    this.money();
    $('missionen-stand').textContent = `${s.claimed.length} von ${MISSIONS.length} geschafft`;
    $('missionen-liste').replaceChildren(...open.map((m) => {
      const card = el('div', 'mission'), done = save.isDone(s, m), now = save.progress(s, m);
      const reward = m.car ? el('span', 'preis', VEHICLES[m.car].name) : coin(m.money);
      card.append(el('b', '', m.text), bar(now / m.goal));
      const foot = el('div', 'fuss');
      foot.append(el('span', '', `${m.goal > 40 || Number.isInteger(now) ? Math.floor(now) : now.toFixed(1).replace('.', ',')} / ${m.goal}`));
      if (done) {
        card.classList.add('fertig');
        const b = button('knopf klein', 'Abholen', () => {
          if (!save.claim(s, m)) return;
          this.hooks.keep();
          this.hooks.sound('jubel');
          this.missions();
        });
        b.append(reward);
        foot.append(b);
      } else foot.append(reward);
      card.append(foot);
      return card;
    }));
    if (!open.length) $('missionen-liste').append(el('p', '', 'Alles geschafft. Respekt!'));
  }
}
