// Garage, Figuren und Missionen
import { FIGURES, MISSIONS, PAINTS, UPGRADES, VEHICLES } from './config.js';
import * as save from './save.js';

const $ = (id) => document.getElementById(id);
const CARS = Object.keys(VEHICLES).filter((k) => VEHICLES[k].group !== 'polizei'), PEOPLE = Object.keys(FIGURES);
const LAND = { stadt: 'in der Stadt', wueste: 'in der Wüste', land: 'auf dem Land', schnee: 'im Schnee' };
// Wert, größter Wert für den Balken, passende Verbesserung
const CAR_BARS = [['Tempo', (v) => (v.speed - 18) / 19, 'motor'], ['Lenkung', (v) => (v.turn * 2 + v.grip * 0.5 - 4.6) / 5, 'lenkung'], ['Zustand', (v) => v.hp / 310, 'panzerung'], ['Gewicht', (v) => v.mass / 4.6]];
const FIGURE_BARS = [['Laufen', (f) => (f.run - 6) / 4.6], ['Schwimmen', (f) => f.swim / 7.4], ['Herzen', (f) => f.hearts / 9]];

const el = (tag, className = '', text = '') => {
  const e = document.createElement(tag);
  e.className = className;
  e.textContent = text;
  return e;
};
const button = (className, text, onClick) => {
  const b = el('button', className, text);
  b.type = 'button';
  b.addEventListener('click', onClick);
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
  /** hooks: present(Auswahl, gesperrt, Figur zeigen), keep() speichert, sound(name) */
  constructor(saved, hooks) {
    this.saved = saved;
    this.hooks = hooks;
    this.tab = 'autos';
    this.at = { autos: 0, figuren: 0 };
    $('g-links').addEventListener('click', () => this.browse(-1));
    $('g-rechts').addEventListener('click', () => this.browse(1));
    $('g-los').addEventListener('click', () => this.act());
    for (const t of document.querySelectorAll('[data-reiter]')) t.addEventListener('click', () => this.open(t.dataset.reiter));
  }

  get list() {
    return this.tab === 'autos' ? CARS : PEOPLE;
  }
  get id() {
    return this.list[this.at[this.tab]];
  }
  get owned() {
    return (this.tab === 'autos' ? this.saved.cars : this.saved.figures).includes(this.id);
  }

  open(tab = this.tab) {
    this.tab = tab;
    this.at.autos = Math.max(0, CARS.indexOf(this.saved.car));
    this.at.figuren = Math.max(0, PEOPLE.indexOf(this.saved.figure));
    this.show();
  }

  browse(step) {
    const n = this.list.length;
    this.at[this.tab] = (this.at[this.tab] + step + n) % n;
    this.hooks.sound('klick');
    this.show();
  }

  /** Großer Knopf: auswählen oder kaufen */
  act() {
    const { saved: s, id } = this, cars = this.tab === 'autos';
    if (this.owned) {
      s[cars ? 'car' : 'figure'] = id;
      this.hooks.keep();
      return this.hooks.close();
    }
    if (!(cars ? save.buyCar(s, id) : save.buyFigure(s, id))) return this.nope($('g-los'));
    s[cars ? 'car' : 'figure'] = id;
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
    const { saved: s, id, owned } = this, cars = this.tab === 'autos', item = cars ? VEHICLES[id] : FIGURES[id];
    this.hooks.present(cars ? save.choice(s, id) : save.choice(s, s.car, id), !owned, !cars);
    for (const t of document.querySelectorAll('[data-reiter]')) t.setAttribute('aria-pressed', t.dataset.reiter === this.tab);
    $('g-name').textContent = item.name;
    $('g-text').textContent = item.text;
    $('g-nummer').textContent = `${this.at[this.tab] + 1} / ${this.list.length}`;
    this.money();

    // Werte mit Balken, daneben gleich die passende Verbesserung
    const type = { ...item }, have = (cars && s.upgrades[id]) || {};
    for (const part in have) for (const k in UPGRADES[part]) if (k !== 'name') type[k] *= 1 + UPGRADES[part][k] * have[part];
    $('g-werte').replaceChildren(...(cars ? CAR_BARS : FIGURE_BARS).map(([name, value, part]) => {
      const row = el('div', 'wert');
      row.append(el('span', '', name), bar(value(type)));
      if (part && owned) {
        const price = save.upgradePrice(s, id, part), n = have[part] || 0;
        const b = button('ausbau', '', () => (save.buyUpgrade(s, id, part) ? this.bought() : price !== null && this.nope(b)));
        const pips = el('span', 'stufen');
        for (let i = 0; i < 3; i++) pips.append(el('i', i < n ? 'voll' : ''));
        b.append(el('span', '', UPGRADES[part].name), pips, price === null ? el('span', 'preis', 'max') : coin(price));
        b.classList.toggle('teuer', price === null || s.money < price);
        b.setAttribute('aria-label', price === null ? `${UPGRADES[part].name} voll ausgebaut` : `${UPGRADES[part].name} verbessern für ${price}`);
        row.append(b);
      }
      return row;
    }));

    const paints = $('g-farben');
    paints.hidden = !cars || !owned;
    if (!paints.hidden) {
      const now = s.paint[id] || item.paint, colors = PAINTS.includes(item.paint) ? PAINTS : [item.paint, ...PAINTS];
      paints.replaceChildren(...colors.slice(0, 9).map((c) => {
        const b = button('farbe', '', () => {
          s.paint[id] = c;
          this.hooks.keep();
          this.hooks.sound('klick');
          this.show();
        });
        b.style.background = c;
        b.setAttribute('aria-label', 'Lackieren');
        b.setAttribute('aria-pressed', c === now);
        return b;
      }));
    }

    const go = $('g-los');
    go.className = 'knopf';
    go.disabled = false;
    if (owned) go.textContent = cars ? 'Damit fahren' : 'Auswählen';
    else if (item.price !== undefined) {
      go.replaceChildren('Kaufen', coin(item.price));
      if (s.money < item.price) go.classList.add('teuer');
    } else {
      const m = MISSIONS.find((q) => q.id === item.mission);
      go.disabled = true;
      go.classList.add('hinweis');
      go.textContent = m ? `Mission: ${m.text} (${Math.floor(save.progress(s, m))}/${m.goal})` : `Steht irgendwo ${LAND[item.secret]}. Folge dem violetten Punkt.`;
    }
  }

  money() {
    for (const e of document.querySelectorAll('.konto')) e.textContent = this.saved.money;
    const n = save.claimable(this.saved).length;
    $('m-zahl').textContent = n || '';
  }

  // -------------------------------------------------------------- Missionen
  missions() {
    const s = this.saved, open = save.openMissions(s, 4);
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
