// Alle Töne entstehen hier mit WebAudio. Keine Klangdateien.
// Motor und Sirene laufen durch, alles andere sind kurze Töne. Die Musik ist eine eigene Schleife aus Bass, Schlagzeug und Melodie.

const hz = (note) => 440 * 2 ** ((note - 69) / 12);
const rnd = (a, b) => a + Math.random() * (b - a);

// Musik: 8 Takte zu je 16 Schritten, a-Moll. Zahlen sind Töne (69 = Kammerton a).
const TEMPO = 146, STEPS = 128, STEP = 60 / TEMPO / 4;
const ROOTS = [33, 33, 29, 31, 33, 33, 26, 28]; // Grundton je Takt: A A F G A A D E
const BASS = [0, null, 0, 12, null, 0, 7, null, 0, null, 0, 12, null, 10, 7, 5];
const LEAD = [
  69, null, null, 72, null, null, 76, null, 74, null, 72, null, 69, null, 67, null,
  69, null, null, 72, null, null, 76, null, 79, null, 76, null, 74, null, 72, null,
  77, null, null, 76, null, null, 72, null, 69, null, 72, null, 77, null, 76, null,
  74, null, null, 71, null, null, 67, null, 71, null, 74, null, 79, null, 78, null,
  81, null, 81, null, 79, null, 76, null, null, null, 72, null, 74, null, 76, null,
  81, null, 81, null, 84, null, 81, null, null, null, 79, null, 76, null, 72, null,
  77, null, null, 74, null, null, 69, null, 74, null, 77, null, 81, null, 77, null,
  76, null, 80, null, 83, null, 80, null, 76, 77, 76, 74, 71, null, 68, null,
];
const KICK = [1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 0, 0], SNARE = [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1];

export class Sound {
  constructor(settings) {
    this.settings = settings;
    this.last = {};
    this.beat = 0;
  }

  /** Beim ersten Antippen aufrufen, vorher erlauben Handys keinen Ton */
  wake() {
    if (!this.ctx) this.build();
    if (this.ctx?.state !== 'running') this.ctx?.resume?.().catch(() => {});
  }
  /** App im Hintergrund oder Pause */
  sleep() {
    this.ctx?.suspend?.().catch(() => {});
  }

  build() {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return;
    const c = (this.ctx = new Audio());
    const press = c.createDynamicsCompressor(); // fängt laute Stellen ab
    press.threshold.value = -16;
    press.connect(c.destination);
    const bus = (volume) => {
      const n = c.createGain();
      n.gain.value = volume;
      n.connect(press);
      return n;
    };
    this.fx = bus(0);
    this.music = bus(0);
    this.apply();

    const noise = (this.noise = c.createBuffer(1, c.sampleRate, c.sampleRate)), data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

    // Motor: zwei leicht verstimmte Töne durch einen Filter
    const engine = (this.engine = { gain: c.createGain(), filter: c.createBiquadFilter(), a: c.createOscillator(), b: c.createOscillator() });
    engine.a.type = 'sawtooth';
    engine.b.type = 'square';
    engine.filter.type = 'lowpass';
    engine.gain.gain.value = 0;
    engine.a.connect(engine.filter);
    engine.b.connect(engine.filter);
    engine.filter.connect(engine.gain).connect(this.fx);
    engine.a.start();
    engine.b.start();

    // Reifen quietschen
    const skid = (this.skid = { gain: c.createGain(), src: c.createBufferSource(), filter: c.createBiquadFilter() });
    skid.src.buffer = noise;
    skid.src.loop = true;
    skid.filter.type = 'bandpass';
    skid.filter.frequency.value = 1500;
    skid.filter.Q.value = 5;
    skid.gain.gain.value = 0;
    skid.src.connect(skid.filter).connect(skid.gain).connect(this.fx);
    skid.src.start();

    // Sirene: eigener Klang, auf und ab
    const siren = (this.siren = { gain: c.createGain(), osc: c.createOscillator(), sweep: c.createOscillator(), depth: c.createGain() });
    siren.osc.type = 'triangle';
    siren.osc.frequency.value = 820;
    siren.sweep.type = 'triangle';
    siren.sweep.frequency.value = 1.7;
    siren.depth.gain.value = 260;
    siren.gain.gain.value = 0;
    siren.sweep.connect(siren.depth).connect(siren.osc.frequency);
    siren.osc.connect(siren.gain).connect(this.fx);
    siren.osc.start();
    siren.sweep.start();

    // Rotor
    const rotor = (this.rotor = { gain: c.createGain(), src: c.createBufferSource(), filter: c.createBiquadFilter(), chop: c.createOscillator(), depth: c.createGain(), cut: c.createGain() });
    rotor.src.buffer = noise;
    rotor.src.loop = true;
    rotor.filter.type = 'lowpass';
    rotor.filter.frequency.value = 340;
    rotor.chop.type = 'square';
    rotor.chop.frequency.value = 13;
    rotor.depth.gain.value = 0.5;
    rotor.cut.gain.value = 0.5;
    rotor.gain.gain.value = 0;
    rotor.chop.connect(rotor.depth).connect(rotor.cut.gain);
    rotor.src.connect(rotor.filter).connect(rotor.cut).connect(rotor.gain).connect(this.fx);
    rotor.src.start();
    rotor.chop.start();

    this.beat = 0;
    this.nextBeat = c.currentTime + 0.1;
  }

  /** Einstellungen übernehmen */
  apply() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.fx.gain.setTargetAtTime(this.settings.sound ? 0.8 : 0, t, 0.05);
    this.music.gain.setTargetAtTime(this.settings.music ? 0.5 : 0, t, 0.05);
  }

  // -------------------------------------------------------------- Bausteine
  tone(out, type, from, to, at, length, volume) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(from, at);
    if (to !== from) o.frequency.exponentialRampToValueAtTime(Math.max(20, to), at + length);
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(volume, at + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, at + length);
    o.connect(g).connect(out);
    o.start(at);
    o.stop(at + length + 0.02);
  }
  hiss(out, type, from, to, at, length, volume, q = 0.8) {
    const c = this.ctx, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noise;
    f.type = type;
    f.Q.value = q;
    f.frequency.setValueAtTime(from, at);
    f.frequency.exponentialRampToValueAtTime(Math.max(30, to), at + length);
    g.gain.setValueAtTime(volume, at);
    g.gain.exponentialRampToValueAtTime(0.0001, at + length);
    s.connect(f).connect(g).connect(out);
    s.start(at, Math.random() * 0.5, length + 0.02);
  }

  /** Kurzer Ton. volume 0 bis 1 */
  play(name, volume = 1) {
    if (!this.ctx || this.ctx.state !== 'running' || !this.settings.sound || volume < 0.04) return;
    const t = this.ctx.currentTime, o = this.fx, v = volume;
    if (t - (this.last[name] ?? -1) < (GAP[name] ?? 0.05)) return; // nicht mehrfach im selben Moment
    this.last[name] = t;
    const { tone, hiss } = this, T = tone.bind(this), H = hiss.bind(this), k = rnd(0.9, 1.1);
    const tune = (notes, type, step, length, vol) => notes.forEach((n, i) => T(o, type, hz(n), hz(n), t + i * step, length, vol));
    switch (name) {
      case 'crash': H(o, 'lowpass', 2600 * k, 300, t, 0.16 + v * 0.16, 0.7 * v); T(o, 'square', 150 * k, 50, t, 0.13, 0.3 * v); H(o, 'bandpass', 4200 * k, 2600, t, 0.1, 0.35 * v, 4); break;
      case 'knack': H(o, 'bandpass', 1500 * k, 500, t, 0.09, 0.5, 2); T(o, 'triangle', 320 * k, 120, t, 0.07, 0.3); break;
      case 'explosion': H(o, 'lowpass', 1800, 60, t, 0.9, 1 * v); T(o, 'sine', 120 * k, 30, t, 0.7, 0.9 * v); H(o, 'highpass', 3000, 5000, t, 0.12, 0.25 * v); break;
      case 'kanone': T(o, 'sine', 190, 40, t, 0.35, 0.9 * v); H(o, 'lowpass', 1300, 120, t, 0.35, 0.7 * v); break;
      case 'rakete': H(o, 'bandpass', 500, 2600, t, 0.7, 1.6 * v, 2); break;
      case 'ufo': T(o, 'sine', 300, 1300, t, 0.6, 0.25); T(o, 'sine', 304, 1330, t + 0.05, 0.6, 0.25); T(o, 'triangle', 1300, 260, t + 0.6, 0.5, 0.2); break;
      case 'platsch': H(o, 'bandpass', 900, 300, t, 0.5, 0.8 * v, 1); H(o, 'highpass', 2500, 1200, t + 0.05, 0.35, 0.3 * v); break;
      case 'landung': T(o, 'sine', 130, 45, t, 0.2, 0.7); H(o, 'lowpass', 700, 150, t, 0.2, 0.5); break;
      case 'tuer': H(o, 'bandpass', 1200, 500, t, 0.05, 0.5 * v, 3); T(o, 'square', 160, 80, t + 0.06, 0.08, 0.3 * v); H(o, 'lowpass', 900, 200, t + 0.07, 0.09, 0.5 * v); break;
      case 'aua': T(o, 'square', 420 * k, 170, t, 0.2, 0.22); break;
      case 'hui': T(o, 'triangle', 420 * k, 1100 * k, t, 0.2, 0.3); T(o, 'triangle', 1100 * k, 600 * k, t + 0.2, 0.16, 0.2); break;
      case 'muenze': { // schnell hintereinander klettert der Ton nach oben
        this.climb = t - (this.coinAt || 0) < 0.6 ? Math.min(9, (this.climb || 0) + 1) : 0;
        this.coinAt = t;
        const n = 83 + this.climb;
        T(o, 'square', hz(n), hz(n), t, 0.06, 0.18); T(o, 'square', hz(n + 5), hz(n + 5), t + 0.055, 0.15, 0.18); break;
      }
      case 'power': tune([69, 73, 76, 81], 'square', 0.055, 0.14, 0.15); break;
      case 'stufe': tune([64, 71, 76], 'sawtooth', 0.09, 0.24, 0.17); H(o, 'highpass', 3000, 7000, t, 0.35, 0.12); break;
      case 'jubel': tune([72, 76, 79, 84, 79, 84], 'square', 0.085, 0.2, 0.15); break;
      case 'ende': tune([69, 65, 62, 57], 'triangle', 0.15, 0.32, 0.36); break;
      case 'klick': T(o, 'square', 620, 480, t, 0.045, 0.14); break;
      case 'kasse': H(o, 'highpass', 5000, 6000, t, 0.06, 0.25); tune([79, 88], 'square', 0.07, 0.22, 0.15); break;
      case 'nein': T(o, 'square', 170, 120, t, 0.14, 0.2); break;
    }
  }

  // -------------------------------------------------------------- Laufende Geräusche, einmal pro Bild
  update(g) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    this.sequence(g.state === 'ride' ? g.level : -1);
    const now = this.ctx.currentTime, to = (param, value, time = 0.06) => param.setTargetAtTime(value, now, time);
    const v = g.player.v, on = g.state === 'ride' && v && !v.hidden, idle = g.state === 'menu';
    const type = v?.type, rev = v ? Math.min(1.3, Math.abs(v.forward) / type.speed) : 0;
    // Tonhöhe nach Tempo, mit gedachten Gängen. Schwere Fahrzeuge brummen tiefer.
    const gear = on ? Math.min(3, Math.floor(rev * 4)) : 0, base = 74 / Math.max(0.8, (type?.mass || 1) ** 0.32), pitch = base * (0.62 + (rev * 4 - gear) * 0.42 + gear * 0.34) * (v?.air ? 1.35 : 1);
    to(this.engine.a.frequency, pitch);
    to(this.engine.b.frequency, pitch * 0.503);
    to(this.engine.filter.frequency, 320 + rev * 900);
    to(this.engine.gain.gain, on ? 0.11 + rev * 0.05 : idle ? 0.045 : 0);
    const slide = on && !v.air ? Math.max(0, Math.abs(v.slide) - 5) / 9 : 0, hard = on && ['road', 'pflaster'].includes(v.surface);
    to(this.skid.gain.gain, hard ? Math.min(0.24, slide * 0.3) : on ? Math.min(0.05, slide * 0.08) : 0, 0.03);

    // Sirene und Rotor nach Abstand
    const t = g.player.target;
    let near = 999, sky = 999;
    if (g.state === 'ride' && !g.player.jammed) for (const e of g.enemies.list) if (!e.v.wreck && !e.block && e.kind !== 'panzer') near = Math.min(near, Math.hypot(e.v.x - t.x, e.v.z - t.z));
    if (g.state === 'ride') for (const a of g.enemies.air) sky = Math.min(sky, Math.hypot(a.x - t.x, a.z - t.z));
    to(this.siren.gain.gain, near > 95 ? 0 : 0.085 * (1 - near / 95) ** 1.4, 0.2);
    to(this.siren.sweep.frequency, near < 25 ? 3.1 : 1.7, 0.3);
    to(this.rotor.gain.gain, sky > 90 ? 0 : 0.42 * (1 - sky / 90), 0.3);
  }

  /** Musik ein Stück im Voraus planen. Ab drei Sternen kommt mehr dazu. */
  sequence(level) {
    const c = this.ctx, o = this.music;
    if (this.nextBeat < c.currentTime - 0.3) this.nextBeat = c.currentTime + 0.05; // war im Hintergrund
    while (this.nextBeat < c.currentTime + 0.16) {
      const t = this.nextBeat, i = this.beat % STEPS, bar = Math.floor(i / 16), s = i % 16, root = ROOTS[bar];
      const calm = level < 0;
      if (BASS[s] !== null && (!calm || s % 4 === 0)) this.tone(o, 'sawtooth', hz(root + BASS[s] + 12), hz(root + BASS[s] + 12), t, STEP * 1.5, 0.34);
      if (KICK[s] && (!calm || s === 0 || s === 8)) this.tone(o, 'sine', 150, 42, t, 0.16, 0.95);
      if (SNARE[s] && !calm) this.hiss(o, 'bandpass', 2200, 1500, t, 0.13, 0.55, 0.7);
      if (!calm && (s % 2 === 0 || level > 2)) this.hiss(o, 'highpass', 8000, 9000, t, s % 4 === 2 ? 0.07 : 0.03, 0.2);
      if (LEAD[i] !== null && (Math.floor(this.beat / STEPS) % 2 || calm || level > 1)) this.tone(o, 'square', hz(LEAD[i]), hz(LEAD[i]), t, STEP * (calm ? 3 : 1.8), calm ? 0.09 : 0.13);
      if (level > 3 && s % 2 === 0) this.tone(o, 'square', hz(root + 36 + [0, 7, 12, 15][(s / 2) % 4]), hz(root + 36 + [0, 7, 12, 15][(s / 2) % 4]), t, STEP, 0.055);
      this.beat++;
      this.nextBeat += STEP;
    }
  }
}
const GAP = { crash: 0.09, explosion: 0.08, tuer: 0.12, hui: 0.25, knack: 0.045, muenze: 0.04, platsch: 0.2 };
