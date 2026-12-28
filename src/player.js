// Der Spieler: im Auto, zu Fuß und im Wasser. Ein- und Aussteigen, Power-ups, Zustand.
import { ATTACKS, BUST, DAMAGE, EFFECTS, FIGURES, FOOT, LEVELS, POWERUPS, SCORE, VEHICLES, WORLD } from './config.js';
import { angleDiff, carDistance, clamp, drive, settle } from './physics.js';
import { makeCar, makeFigure, rgb } from './models.js';
import { fall, fling, pushOut } from './people.js';
import { makeEntity, showCar } from './traffic.js';
import { Trail, walkPath } from './weg.js';
import * as K from './karte.js';

export class Player {
  constructor(scene) {
    this.scene = scene;
    this.trail = new Trail(scene);
    this.target = { x: 0, z: 0, vx: 0, vz: 0, h: 0, speed: 0, foot: false, water: false };
    this.power = [];
  }

  /** choice: { car, paint, upgrades, figure } aus dem Spielstand */
  reset(start, choice) {
    if (this.car) this.scene.remove(this.car.model.root);
    if (this.figure) this.scene.remove(this.figure.root);
    this.look = FIGURES[choice.figure];
    this.figure = makeFigure(this.look.look, 1.5);
    this.figure.root.visible = false;
    this.car = makeEntity(choice.car, start.x, start.z, start.h, 0, choice);
    this.car.role = 'spieler';
    this.scene.add(this.car.model.root, this.figure.root);
    this.me = { x: start.x, z: start.z, h: start.h, vx: 0, vz: 0, y: 0, vy: 0, dazed: 0, px: 0, pz: 0, py: 0 };
    this.foot = false;
    this.hearts = this.look.hearts;
    this.bust = 0;      // 0 bis 1, bei 1 geschnappt
    this.slow = 0;      // so lange steht das Auto schon
    this.held = false;  // ein Polizist hält ihn fest
    this.taps = this.grabs = 0;
    this.freeUntil = BUST.grace;
    this.time = 0;
    this.ramPause = 0;
    this.hurtPause = 0;
    this.smokeDebt = 0;
    this.swim = 0;
    this.nextBomb = 0;
    this.lift = 0;
    this.drift = 0;
    this.driftRest = 0;
    this.power.length = 0;
    this.near = this.goal = this.path = this.left = null;
    this.trail.mesh.visible = false;
    this.seek = this.manual = 0;
    this.aim();
  }

  get v() {
    return this.foot ? null : this.car.v;
  }
  get health() {
    return this.foot ? 1 : Math.max(0, this.car.v.hp / this.car.v.type.hp);
  }
  get shielded() {
    return this.power.some((p) => p.id === 'schild');
  }
  get jammed() {
    return this.power.some((p) => p.id === 'stoerer');
  }
  /** Gerade darf ihn kein Polizist packen */
  get safe() {
    return this.time < this.freeUntil || this.lift > 0 || this.shielded || this.jammed;
  }
  get moving() {
    return this.target.speed > SCORE.movingFrom;
  }

  /** Wo der Spieler gerade ist, egal ob im Auto oder zu Fuß */
  aim() {
    const s = this.foot ? this.me : this.car.v, t = this.target;
    t.x = s.x; t.z = s.z; t.y = s.y; t.vx = s.vx; t.vz = s.vz; t.h = s.h;
    t.speed = Math.hypot(s.vx, s.vz);
    t.foot = this.foot;
    t.water = this.foot && this.swim > 0;
  }

  step(input, g, dt) {
    this.time += dt;
    this.ramPause -= dt;
    this.hurtPause -= dt;
    for (let i = this.power.length - 1; i >= 0; i--) if ((this.power[i].left -= dt) <= 0) this.power.splice(i, 1);
    if (this.lift > 0) this.float(g, dt);
    else if (this.foot) this.walk(input, g, dt);
    else this.ride(input, g, dt);
    this.aim();
    this.slow = !this.foot && this.target.speed < BUST.speed ? this.slow + dt : 0;
    // Tippen zählen: jeder neue Druck links oder rechts
    const l = input.left ?? input.steer > 0, r = input.right ?? input.steer < 0;
    if (this.held && ((l && !this.wasLeft) || (r && !this.wasRight))) this.tug(g);
    (this.wasLeft = l), (this.wasRight = r);
    this.near = this.foot && !this.me.dazed && !this.held ? this.findCar(g) : null;
    // Angekommen: von allein einsteigen
    if (this.foot && this.goal && this.near === this.goal && this.manual <= 0 && !input.brake && !this.lift) this.enter(this.goal, g);
    this.tide(g, dt);
  }

  /** Weit draußen auf dem Meer treibt die Strömung zurück zur Insel */
  tide(g, dt) {
    const s = this.foot ? this.me : this.car.v, out = -WORLD.shore - K.coast(s.x, s.z);
    if (out < 0) return void (this.drifting = false);
    if (!this.drifting && out > 6) {
      this.drifting = true;
      g.hint('Starke Strömung! Zurück zur Insel.');
    }
    const d = Math.hypot(s.x, s.z), pull = Math.min(46, 6 + out * 0.9) * dt;
    s.vx -= (s.x / d) * pull;
    s.vz -= (s.z / d) * pull;
    if (!this.foot && out > 14) s.h += clamp(angleDiff(Math.atan2(-s.x, -s.z), s.h), -1.6 * dt, 1.6 * dt);
  }

  // -------------------------------------------------------------- Im Auto
  ride(input, g, dt) {
    const v = this.car.v, { effects, world } = g;
    v.surface = world.surface(v.x, v.z);
    const turbo = this.power.some((p) => p.id === 'turbo'), sail = v.type.boat;
    v.boost = turbo ? POWERUPS.turbo.speed : 1;
    v.engine = 1;
    drive(v, input.steer, input.brake, dt);
    const air = settle(v, world, dt);
    if (air > SCORE.jumpFrom) g.jumped(air);
    if (air > 0.25) {
      effects.puff(v.x, v.z, 8);
      effects.kick(0.35);
      g.sound.play('landung');
    }
    effects.trail(v, dt, EFFECTS.dustRate);
    if (turbo) effects.flame(v);

    // Drift
    if (Math.abs(v.slide) > 7.5 && !sail && v.forward > 7 && !v.air && !input.brake) {
      this.drift += dt;
      this.driftRest = 0.25;
      g.count('driftzeit', dt);
    } else if (this.drift && (this.driftRest -= dt) < 0) {
      if (this.drift > SCORE.driftFrom) g.drifted(this.drift);
      this.drift = 0;
    }

    const h = this.health;
    if (h < DAMAGE.smokeBelow) {
      this.smokeDebt += dt * (h < DAMAGE.fireBelow ? 22 : 12);
      while (this.smokeDebt > 1) {
        this.smokeDebt--;
        const f = v.type.length * 0.33;
        effects.smoke(v.x + Math.sin(v.h) * f, 1.1, v.z + Math.cos(v.h) * f, v.vx, v.vz, h < DAMAGE.fireBelow && Math.random() < 0.6);
      }
    }
    // Im Wasser versinkt das Auto, der Spieler schwimmt weiter
    if (v.surface === 'wasser' && !v.type.swims && !v.air && v.y < 0.1) this.leave(g, true);
  }

  // -------------------------------------------------------------- Zu Fuß
  walk(input, g, dt) {
    const p = this.me, { world, effects } = g;
    p.px = p.x; p.pz = p.z; p.py = p.y;
    if (p.dazed > 0 || p.y > 0.01) {
      fall(p, dt);
      pushOut(p, world, g.cars);
      if (p.dazed <= 0) p.dazed = 0;
      return;
    }
    const wet = world.surface(p.x, p.z) === 'wasser';
    this.lookout(g, dt);
    if (input.steer) this.manual = FOOT.manual; // wer lenkt, bestimmt selbst
    else this.manual -= dt;
    if (input.steer) p.h += input.steer * FOOT.steer * dt;
    else if (this.path && this.manual <= 0) {
      while (this.path.length > 1 && Math.hypot(this.path[0][0] - p.x, this.path[0][1] - p.z) < 2) this.path.shift();
      const [tx, tz] = this.path[0], turn = angleDiff(Math.atan2(tx - p.x, tz - p.z), p.h);
      p.h += clamp(turn, -FOOT.turn * dt, FOOT.turn * dt);
    }
    const pace = input.brake || this.held ? 0 : wet ? this.look.swim : this.look.run, k = 1 - Math.exp(-(wet ? 4 : 11) * dt);
    p.vx += (Math.sin(p.h) * pace - p.vx) * k;
    p.vz += (Math.cos(p.h) * pace - p.vz) * k;
    p.x += p.vx * dt;
    p.z += p.vz * dt;
    pushOut(p, world, g.cars);

    if (wet) {
      if (!this.swim) effects.splash(p.x, p.z, 8);
      this.swim += dt;
      g.count('schwimmzeit', dt);
      if (Math.random() < dt * 9) effects.splash(p.x, p.z, 1);
      // Wer zu lange im Wasser bleibt, wird dort angegriffen
      if (this.swim > ATTACKS.wasser.after && this.time > this.nextBomb) {
        const a = ATTACKS.wasser;
        this.nextBomb = this.time + a.every;
        g.attacks.mark(p.x + p.vx * 0.8, p.z + p.vz * 0.8, a.radius, (x, z) => g.blast(x, z, a.radius, a.damage));
      }
    } else {
      this.swim = 0;
      if (pace && Math.random() < dt * 12) effects.puff(p.x, p.z, 1, 0.5);
    }

    // Von einem Auto erwischt
    if (this.hurtPause > 0) return;
    for (const v of g.cars) {
      const vx = v.vx - p.vx, vz = v.vz - p.vz, pace2 = Math.hypot(v.vx, v.vz);
      if (pace2 < 6.5 || v.y > 1.6 || Math.abs(v.x - p.x) > 8 || Math.abs(v.z - p.z) > 8 || carDistance(v, p.x, p.z).d > 0.7) continue;
      if ((p.x - v.x) * vx + (p.z - v.z) * vz <= 0) continue;
      this.hurt(20, g);
      fling(p, v.vx * 0.5, v.vz * 0.5, 7, 0.9);
      return;
    }
  }

  /** Sucht zweimal pro Sekunde das nächste Fahrzeug und den Weg dorthin */
  lookout(g, dt) {
    if (this.goal && (this.goal.v.wreck || this.goal.v.sink || this.goal.role === 'verfolger')) this.goal = this.path = null;
    if ((this.seek -= dt) > 0) return;
    this.seek = 0.4;
    const p = this.me, list = [];
    if (this.left && (this.time - this.leftAt > 9 || Math.hypot(this.left.v.x - p.x, this.left.v.z - p.z) > 30)) this.left = null;
    for (const e of g.traffic.list) {
      const v = e.v;
      if (v.wreck || v.sink || e === this.left || v.hp < v.type.hp * 0.2) continue;
      const d = Math.hypot(v.x - p.x, v.z - p.z);
      if (d < FOOT.seek) list.push([d + (e.role === 'verkehr' ? 9 : 0) - (e === this.goal ? 7 : 0), e]);
    }
    list.sort((a, b) => a[0] - b[0]);
    this.goal = this.path = null;
    for (const [, e] of list.slice(0, 4)) {
      const path = walkPath(g.world, g.cars, p.x, p.z, e.v);
      if (!path || path.length > 74) continue;
      this.goal = e;
      this.path = path;
      return;
    }
  }

  /** Vom Ufo angehoben: keine Kontrolle, dann fällt man herunter */
  float(g, dt) {
    const s = this.foot ? this.me : this.car.v, goal = 6;
    this.lift -= dt;
    if (this.foot) (s.px = s.x), (s.pz = s.z), (s.py = s.y);
    s.y += (goal - s.y) * dt * 3;
    s.vx *= 1 - dt * 3;
    s.vz *= 1 - dt * 3;
    s.x += s.vx * dt;
    s.z += s.vz * dt;
    s.h += dt * 2.6;
    if (this.lift > 0) return;
    if (this.foot) fling(s, 0, 0, 0, 0.9);
    else Object.assign(s, { air: true, airTime: 0, vy: 0 });
    this.hurt(ATTACKS.ufo.damage, g);
  }

  // -------------------------------------------------------------- Ein- und Aussteigen
  door(g) {
    if (this.lift > 0) return;
    if (!this.foot) this.leave(g, false);
    else if (this.near) this.enter(this.near, g);
  }

  leave(g, wet) {
    const e = this.car, v = e.v, p = this.me;
    // Links aussteigen, außer dort ist eine Wand
    let side = v.r + 0.9;
    let blocked = false;
    const lx = Math.cos(v.h), lz = -Math.sin(v.h);
    g.world.near('solids', v.x + lx * side, v.z + lz * side, 0.9, (s) => (blocked ||= Math.hypot(s.x - v.x, s.z - v.z) < s.reach + 3));
    if (blocked) side = -side;
    Object.assign(p, { x: v.x + (wet ? 0 : lx * side), z: v.z + (wet ? 0 : lz * side), y: v.y, vy: 0, h: v.h, vx: v.vx * 0.6, vz: v.vz * 0.6, dazed: 0 });
    p.px = p.x; p.pz = p.z; p.py = p.y;
    if (v.y > 1) fling(p, v.vx * 0.6, v.vz * 0.6, 4, 0.5);
    this.foot = true;
    this.swim = 0;
    this.drift = 0;
    this.bust = 0;
    this.hurtPause = 0.8;
    this.left = e;
    this.leftAt = this.time;
    this.goal = this.path = null;
    this.seek = this.manual = 0;
    this.figure.root.visible = true;
    g.traffic.adopt(e);
    this.aim();
    g.sound.play('tuer');
  }

  /** Nächstes Fahrzeug, das langsam genug ist, auch Einsatzfahrzeuge */
  findCar(g) {
    let best = null, bd = FOOT.door;
    for (const list of [g.traffic.list, g.enemies.list]) {
      for (const e of list) {
        const v = e.v;
        if (v.wreck || v.sink || Math.abs(v.x - this.me.x) > 9 || Math.abs(v.z - this.me.z) > 9 || Math.hypot(v.vx, v.vz) > FOOT.doorSpeed) continue;
        const d = carDistance(v, this.me.x, this.me.z).d;
        if (d < bd) (bd = d), (best = e);
      }
    }
    return best;
  }

  enter(e, g) {
    const police = VEHICLES[e.kind].group === 'polizei';
    if (g.enemies.list.includes(e)) g.enemies.evict(e, g); // die Besatzung purzelt heraus
    else {
      if (e.role === 'verkehr') g.people.flee(e.v); // wer drin saß, springt heraus und rennt davon
      g.traffic.take(e);
    }
    if (e.simple) {
      this.scene.remove(e.model.root);
      e.model = makeCar(e.kind, { paint: e.paint });
      e.simple = false;
      this.scene.add(e.model.root);
    }
    Object.assign(e, { role: 'spieler', empty: false, tile: null });
    Object.assign(e.v, { engine: 1, boost: 1 });
    this.car = e;
    this.foot = false;
    this.swim = 0;
    this.bust = this.slow = 0;
    this.held = false;
    this.near = this.goal = this.path = null;
    this.trail.mesh.visible = false;
    this.figure.root.visible = false;
    this.aim();
    g.count('umgestiegen', 1);
    if (police) g.count('geklaut', 1);
    if (e.secret) g.foundSecret(e);
    g.sound.play('tuer');
  }

  // -------------------------------------------------------------- Schaden
  /** amount in Zustandspunkten. Zu Fuß kosten 20 Punkte ein Herz. */
  hurt(amount, g) {
    if (amount <= 0 || this.shielded) return;
    if (!this.foot) return void (this.car.v.hp = Math.max(0, this.car.v.hp - amount));
    if (this.hurtPause > 0) return;
    this.hurtPause = FOOT.hurtPause;
    this.hearts = Math.max(0, this.hearts - Math.max(1, Math.round(amount / 20)));
    g.effects.kick(0.5);
    g.sound.play('aua');
  }

  get paint() {
    return rgb(this.car.paint || VEHICLES[this.car.kind].paint || '#4b2f8f');
  }

  wall(speed, x, z, g) {
    if (speed < 4) return;
    g.effects.crunch(x, z, speed, this.paint);
    g.effects.kick(Math.min(1.1, speed / 20));
    g.sound.play('crash', Math.min(1, speed / 18));
    if (speed > DAMAGE.wallFrom) this.hurt((speed - DAMAGE.wallFrom) * DAMAGE.wall * Math.min(1, 0.4 + LEVELS[g.level].weh * 0.6), g);
  }

  ram(speed, x, z, g, factor = 1) {
    if (speed < DAMAGE.ramFrom) return;
    g.effects.crunch(x, z, speed, this.paint);
    g.effects.kick(Math.min(0.8, speed / 22));
    if (this.ramPause > 0) return;
    this.ramPause = DAMAGE.ramPause;
    g.sound.play('crash', Math.min(1, speed / 16));
    this.hurt((DAMAGE.ramBase + (speed - DAMAGE.ramFrom) * DAMAGE.ram) * factor * LEVELS[g.level].weh, g);
  }

  /** Power-up aufnehmen. false, wenn schon zwei aktiv sind. */
  collect(id) {
    const p = POWERUPS[id], same = this.power.find((q) => q.id === id);
    if (p.heal) {
      if (this.foot) this.hearts = Math.min(this.look.hearts, this.hearts + 2);
      else this.car.v.hp = Math.min(this.car.v.type.hp, this.car.v.hp + (p.heal / 100) * this.car.v.type.hp);
      return true;
    }
    if (same) same.left = p.time;
    else if (this.power.length >= 2) return false;
    else this.power.push({ id, left: p.time });
    return true;
  }

  /**
   * Der Balken. Im Auto füllt er sich nur, solange Polizisten an der Tür ziehen. Ist er voll, steht man auf der Straße.
   * Zu Fuß füllt er sich, solange einen jemand festhält. Erst dann ist man geschnappt. Liefert dann true.
   */
  checkBust(g, dt) {
    const t = this.target, cops = g.people.list.filter((p) => p.role === 'polizist' && p.dazed <= 0);
    let hands = 0;
    if (!this.foot) hands = this.safe ? 0 : cops.filter((p) => p.pull).length;
    else {
      const free = this.safe || this.swim || this.me.dazed > 0, reach = BUST.grab + (this.held ? 0.8 : 0);
      if (!free) hands = cops.filter((p) => Math.hypot(p.x - t.x, p.z - t.z) < reach).length;
      if (hands && !this.held) this.taps = 0;
      this.held = hands > 0;
    }
    this.bust = clamp(this.bust + (hands ? (dt * (0.8 + 0.2 * hands)) / (this.foot ? BUST.hold : BUST.pull) : -dt / BUST.drain), 0, 1);
    if (this.bust < 1) return false;
    if (this.foot) return true;
    this.dragOut(g, cops.filter((p) => p.pull));
    return false;
  }

  /** Aus dem Auto gezogen: Alle purzeln durcheinander, der Spieler ist zuerst wieder auf den Beinen */
  dragOut(g, cops) {
    const v = this.car.v, c = cops[0], lx = Math.cos(v.h), lz = -Math.sin(v.h), side = (c.x - v.x) * lx + (c.z - v.z) * lz < 0 ? -1 : 1, p = this.me;
    this.leave(g, false);
    Object.assign(p, { x: v.x + lx * side * (v.r + 1), z: v.z + lz * side * (v.r + 1) });
    (p.px = p.x), (p.pz = p.z);
    fling(p, lx * side * 6 + Math.sin(v.h) * 3, lz * side * 6 + Math.cos(v.h) * 3, 6, 0.55);
    p.h = Math.atan2(p.vx, p.vz);
    for (const o of g.people.officers) if (Math.hypot(o.x - v.x, o.z - v.z) < 6) fling(o, lx * side * -1.5 - Math.sin(v.h) * 3, lz * side * -1.5 - Math.cos(v.h) * 3, 4, BUST.escape);
    this.freeUntil = this.time + BUST.escape;
    this.aim();
    g.effects.kick(0.5);
    g.sound.play('hui');
    g.hint('Rausgezogen! Lauf zum nächsten Auto.');
  }

  /** Festgehalten: Jeder Tipp hilft, nach genug Tipps reißt man sich los */
  tug(g) {
    this.bust = Math.max(0, this.bust - BUST.tug);
    g.effects.kick(0.12);
    if (++this.taps < Math.min(BUST.tapsMax, BUST.taps + this.grabs)) return;
    this.grabs++;
    this.held = false;
    this.bust = 0;
    this.freeUntil = this.time + BUST.escape;
    const p = this.me;
    for (const o of g.people.officers) {
      const dx = o.x - p.x, dz = o.z - p.z, d = Math.hypot(dx, dz) || 1;
      if (d < 4) fling(o, (dx / d) * 6, (dz / d) * 6, 6, BUST.escape);
    }
    g.sound.play('hui');
  }

  explode(g) {
    const v = this.car.v;
    g.effects.explode(v.x, v.z, v.vx, v.vz, this.paint);
    g.effects.explode(v.x, v.z, v.vx, v.vz, this.paint);
    g.effects.kick(1.5);
    g.sound.play('explosion', 1);
    this.car.model.root.visible = false;
    v.hidden = true;
  }

  render(alpha, dt, time) {
    if (!this.foot) return showCar(this.car, alpha, dt, time);
    const p = this.me, r = this.figure.root;
    r.position.set(p.px + (p.x - p.px) * alpha, p.py + (p.y - p.py) * alpha, p.pz + (p.z - p.pz) * alpha);
    r.rotation.y = p.h;
    const pace = Math.hypot(p.vx, p.vz);
    this.figure.pose(p.dazed > 0 || this.lift > 0 ? 'benommen' : this.held ? 'zieh' : this.swim ? 'schwimm' : pace > 1 ? 'lauf' : 'steh', time, pace);
    this.trail.draw(r.position.x, r.position.z, this.lift > 0 || p.dazed > 0 ? null : this.path, this.goal ? this.goal.v.r + 1.4 : 0, time);
    r.visible = this.hurtPause <= 0 || (time * 9) % 1 < 0.7;
    return r.position;
  }
}
