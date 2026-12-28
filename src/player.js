// Der Spieler: im Auto, zu Fuß und im Wasser. Ein- und Aussteigen, Power-ups, Zustand.
import { ATTACKS, BUST, DAMAGE, EFFECTS, FIGURES, FOOT, POWERUPS, SCORE, VEHICLES } from './config.js';
import { carDistance, clamp, drive, settle } from './physics.js';
import { makeArrow, makeCar, makeFigure, rgb } from './models.js';
import { fall, fling, pushOut } from './people.js';
import { makeEntity, showCar } from './traffic.js';

export class Player {
  constructor(scene) {
    this.scene = scene;
    this.arrow = makeArrow();
    scene.add(this.arrow);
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
    this.foot = this.showcase = false;
    this.hearts = this.look.hearts;
    this.bust = 0;      // 0 bis 1, bei 1 geschnappt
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
    this.near = null;
    this.aim();
  }

  /** In der Garage: Fahrzeug oder Figur zeigen, Gesperrtes als schwarze Silhouette */
  present(locked, figure) {
    const { v, model } = this.car;
    v.h = v.ph = 0.35;
    this.showcase = figure;
    this.figure.root.visible = figure;
    model.root.visible = !figure;
    model.root.scale.setScalar(Math.min(1, 5.6 / v.type.length)); // auch der Bus passt ins Schaufenster
    (figure ? this.figure : model).cover(locked);
  }

  turn(dt) {
    this.car.v.h += dt * 0.5;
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
    this.near = this.foot && !this.me.dazed ? this.findCar(g) : null;
  }

  // -------------------------------------------------------------- Im Auto
  ride(input, g, dt) {
    const v = this.car.v, { effects, world } = g;
    v.surface = world.surface(v.x, v.z);
    const turbo = this.power.some((p) => p.id === 'turbo');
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
    if (Math.abs(v.slide) > 6.5 && v.forward > 7 && !v.air && !input.brake) {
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
    p.h += input.steer * FOOT.turn * (wet ? 0.8 : 1) * dt;
    const pace = input.brake ? 0 : wet ? this.look.swim : this.look.run, k = 1 - Math.exp(-(wet ? 4 : 11) * dt);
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
    else g.traffic.take(e);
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
    this.bust = 0;
    this.near = null;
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
    if (speed > DAMAGE.wallFrom) this.hurt((speed - DAMAGE.wallFrom) * DAMAGE.wall, g);
  }

  ram(speed, x, z, g, factor = 1) {
    if (speed < DAMAGE.ramFrom) return;
    g.effects.crunch(x, z, speed, this.paint);
    g.effects.kick(Math.min(0.8, speed / 22));
    if (this.ramPause > 0) return;
    this.ramPause = DAMAGE.ramPause;
    g.sound.play('crash', Math.min(1, speed / 16));
    this.hurt((DAMAGE.ramBase + (speed - DAMAGE.ramFrom) * DAMAGE.ram) * factor, g);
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

  /** Geschnappt-Balken: im Auto nur, wenn es steht. Zu Fuß, wenn ein Polizist zu nah ist. Losfahren leert ihn. */
  checkBust(g, dt) {
    const t = this.target;
    let close = false, fill = BUST.fill;
    if (this.time > BUST.grace && !this.lift && !this.shielded && !this.jammed) {
      if (this.foot) {
        fill = BUST.footFill;
        close = !this.swim && g.people.list.some((p) => p.role === 'polizist' && p.dazed <= 0 && Math.hypot(p.x - t.x, p.z - t.z) < BUST.footNear);
      } else if (t.speed < BUST.speed) {
        close = g.enemies.list.some((e) => !e.v.wreck && !e.block && Math.hypot(e.v.x - t.x, e.v.z - t.z) < BUST.near + e.v.arm - 1)
          || g.people.list.some((p) => p.role === 'polizist' && p.dazed <= 0 && Math.hypot(p.x - t.x, p.z - t.z) < 4.5);
      }
    }
    this.bust = clamp(this.bust + (close ? dt / fill : -dt / BUST.drain), 0, 1);
    return this.bust >= 1;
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
    if (this.showcase) {
      const v = this.car.v;
      this.figure.root.position.set(v.x, 0, v.z);
      this.figure.root.scale.setScalar(2.9);
      this.figure.root.rotation.order = 'YXZ';
      this.figure.root.rotation.set(-0.42, 0.7 + Math.sin(time * 0.8) * 0.45, 0); // zurückgelehnt, damit man das Gesicht sieht
      this.figure.pose('lauf', time * 0.7, 0.7);
      return this.figure.root.position;
    }
    if (!this.foot) return showCar(this.car, alpha, dt, time);
    const p = this.me, r = this.figure.root;
    r.position.set(p.px + (p.x - p.px) * alpha, p.py + (p.y - p.py) * alpha, p.pz + (p.z - p.pz) * alpha);
    r.rotation.y = p.h;
    const pace = Math.hypot(p.vx, p.vz);
    this.figure.pose(p.dazed > 0 || this.lift > 0 ? 'benommen' : this.swim ? 'schwimm' : pace > 1 ? 'lauf' : 'steh', time, clamp(pace / 9, 0.3, 1));
    r.visible = this.hurtPause <= 0 || (time * 9) % 1 < 0.7;
    return r.position;
  }
}
