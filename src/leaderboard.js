// Online-Bestenliste. Ohne Adresse in config.js ist sie ausgeschaltet. Fehler stören das Spiel nie.
import { ONLINE, VEHICLES } from './config.js';
import { tap } from './ui.js';

const $ = (id) => document.getElementById(id);
export const enabled = () => !!(ONLINE.url && ONLINE.key);

async function ask(path, body) {
  const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 9000);
  try {
    const answer = await fetch(ONLINE.url + path, {
      method: body ? 'POST' : 'GET', signal: stop.signal, credentials: 'omit', referrerPolicy: 'no-referrer',
      headers: body ? { apikey: ONLINE.key, 'Content-Type': 'application/json' } : { apikey: ONLINE.key },
      body: body && JSON.stringify(body),
    });
    return { ok: answer.ok, data: await answer.json().catch(() => null) };
  } finally {
    clearTimeout(timer);
  }
}
/** Die besten 50, heute oder insgesamt */
async function top(today) {
  const from = today ? `?seit=${new Date(new Date().setHours(0, 0, 0, 0)).toISOString()}` : '';
  const { ok, data } = await ask(`/rest/v1/rpc/top50${from}`);
  if (!ok || !Array.isArray(data)) throw new Error('Keine Liste');
  return data;
}

const el = (tag, text, className = '') => {
  const e = document.createElement(tag);
  e.textContent = text; // Spitznamen sind fremder Text, deshalb nie innerHTML
  e.className = className;
  return e;
};

export class Board {
  constructor(saved, keep) {
    Object.assign(this, { saved, keep, last: null, today: true, onClosed: () => {} });
    for (const b of document.querySelectorAll('[data-zeit]')) tap(b, () => this.list(b.dataset.zeit === 'heute'));
    $('b-form').addEventListener('submit', (e) => {
      e.preventDefault();
      this.send();
    });
    $('b-name').addEventListener('blur', () => {
      scrollTo(0, 0); // iPhone schiebt die Seite für die Tastatur nach oben
      this.onClosed();
    });
  }

  /** Letzte Runde merken. null, wenn sie nicht zählt. */
  round(last) {
    this.last = last?.punkte > 0 ? last : null;
    for (const b of document.querySelectorAll('#ende [data-geh=onBoard]')) b.hidden = !enabled() || !this.last;
  }

  open() {
    const { last, saved } = this;
    $('b-titel').textContent = last ? 'Deine Runde' : 'Dein Rekord';
    $('b-punkte').textContent = last ? last.punkte : saved.best;
    $('b-form').hidden = !last;
    $('b-name').value = saved.name;
    this.say(last ? '' : 'Fahr eine Runde, dann kannst du dich hier eintragen.');
    this.list(this.today);
  }

  say(text) {
    $('b-meldung').textContent = text;
  }

  async send() {
    const name = $('b-name').value.replace(/\s+/g, ' ').trim();
    if (!this.last || this.busy) return;
    if (name.length < 3) return this.say('Der Spitzname braucht 3 bis 14 Zeichen.');
    $('b-name').blur();
    this.busy = true;
    this.say('Wird eingetragen …');
    try {
      const { ok, data } = await ask('/functions/v1/eintragen', { name, ...this.last });
      if (!ok) this.say(typeof data?.fehler === 'string' ? data.fehler : 'Das hat nicht geklappt. Versuch es später noch einmal.');
      else {
        this.saved.name = name;
        this.keep();
        this.last = null; // jede Runde nur einmal
        $('b-form').hidden = true;
        this.say('Eingetragen!');
        this.list(true);
      }
    } catch {
      this.say('Keine Verbindung. Dein Rekord bleibt auf deinem Gerät gespeichert.');
    }
    this.busy = false;
  }

  async list(today) {
    this.today = today;
    const box = $('b-liste'), turn = (this.turn = (this.turn || 0) + 1);
    for (const b of document.querySelectorAll('[data-zeit]')) b.setAttribute('aria-pressed', (b.dataset.zeit === 'heute') === today);
    box.replaceChildren(el('p', 'Wird geladen …'));
    let rows = null;
    try {
      rows = await top(today);
    } catch { /* unten steht, was dann zu sehen ist */ }
    if (turn !== this.turn) return; // inzwischen wurde der Reiter gewechselt
    if (!rows?.length) return box.replaceChildren(el('p', rows ? 'Heute ist hier noch niemand. Hol dir Platz 1!' : 'Die Bestenliste ist gerade nicht erreichbar. Fahren kannst du trotzdem.'));
    const me = this.saved.name.toLowerCase();
    box.replaceChildren(...rows.map((r, i) => {
      const row = el('div', '', 'platz'), who = el('span', '', 'wer');
      row.classList.toggle('ich', !!me && String(r.name).toLowerCase() === me);
      who.append(el('b', r.name), el('small', `${VEHICLES[r.fahrzeug]?.name || 'Fahrzeug'}, ${Number(r.stufe)} ${Number(r.stufe) === 1 ? 'Stern' : 'Sterne'}`));
      row.append(el('span', i + 1, 'rang schrift'), who, el('span', Number(r.punkte), 'schrift'));
      return row;
    }));
    box.scrollTop = 0;
  }
}
