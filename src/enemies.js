// Verfolger. In dieser Etappe nur Streifenwagen.
import { DAMAGE, EFFECTS, LEVELS, PATROL, SCORE } from './config.js';
import { angleDiff, boxDistance, clamp, drive, makeVehicle, tumble } from './physics.js';
import { makeCar, rgb } from './models.js';
import { showCar } from './player.js';

const PAINT = rgb('#4b2f8f');
const rnd = (a, b) => a + Math.random() * (b - a);
const ANGLES = [0, 0.3, -0.3, 0.62, -0.62, 1, -1];

export class Enemies {
  constructor(scene) {
    this.scene = scene;
    this.list = [];
    this.garage = []; // fertige Modelle zum Wiederverwenden
  }

  reset() {
    for (const p of this.list) this.park(p);
    this.list.length = 0;
    this.wait = PATROL.firstAt;
    this.first = true;
  }

  park(p) {
    p.car.root.visible = false;
    if (p.v.wreck) this.scene.remove(p.car.root); // verbrannte Modelle nicht wiederverwenden
    else this.garage.push(p.car);
  }

  get active() {
    return this.list.filter((p) => !p.v.wreck).length;
  }

  /** onScreen(x, z) sagt, ob ein Punkt gerade im Bild ist */
  spawn(player, world, onScreen) {
    const v = player.v, pace = Math.hypot(v.vx, v.vz);
    const ahead = pace > 3 ? Math.atan2(v.vx, v.vz) : v.h;
    for (let tries = 0; tries < 24; tries++) {
      // Von hinten oder von der Seite, nie von vorn
      const a = ahead + Math.PI + rnd(-1.75, 1.75), d = rnd(PATROL.spawnMin, PATROL.spawnMax);
      const x = v.x + Math.sin(a) * d, z = v.z + Math.cos(a) * d;
      if (!world.has(x, z) || onScreen(x, z)) continue;
      let blocked = false;
      world.near('solids', x, z, 4, () => (blocked = true));
      if (blocked || this.list.some((p) => Math.hypot(p.v.x - x, p.v.z - z) < 8)) continue;
      const car = this.garage.pop() || makeCar('streife');
      if (!car.root.parent) this.scene.add(car.root);
      car.root.visible = true;
      this.list.push({
        v: makeVehicle('streife', x, z, Math.atan2(v.x - x, v.z - z), 20),
        car, think: 0, aim: 0, reverse: 0, stuck: 0, stunned: 0, touched: 0, dead: 0,
        flank: rnd(-1, 1), clock: rnd(0, 9), ramPause: 0,
      });
      return true;
    }
    return false;
  }

  step(player, world, effects, level, onScreen, dt) {
    const want = LEVELS[level];
    this.wait -= dt;
    if (this.wait <= 0 && this.active < want.patrols) {
      if (this.spawn(player, world, onScreen)) {
        this.wait = want.gap * rnd(0.8, 1.2);
      } else this.wait = 0.2;
    }

    for (let i = this.list.length - 1; i >= 0; i--) {
      const p = this.list[i], v = p.v;
      if (v.wreck) {
        tumble(v, dt);
        p.dead += dt;
        if (p.dead < 2.4 && Math.random() < dt * 14) effects.smoke(v.x, v.y + 1, v.z, v.vx, v.vz, p.dead < 1.1);
        if (p.dead > PATROL.wreckTime) {
          this.park(p);
          this.list.splice(i, 1);
        }
        continue;
      }
      const d = Math.hypot(player.v.x - v.x, player.v.z - v.z);
      if (d > PATROL.dropAt) {
        this.park(p);
        this.list.splice(i, 1);
        this.wait = Math.min(this.wait, 0.8);
        continue;
      }
      p.touched -= dt;
      p.stunned -= dt;
      p.ramPause -= dt;
      p.clock += dt;
      this.steer(p, player, world, d, dt);
      if (world.has(v.x, v.z)) effects.trail(v, dt, EFFECTS.dustRatePatrol);
    }
  }

  steer(p, player, world, d, dt) {
    const v = p.v, t = player.v;
    p.think -= dt;
    if (p.think <= 0) {
      p.think = 0.07;
      // Zielpunkt: dahin, wo der Spieler gleich ist. Aus der Ferne etwas versetzt, damit sie einkreisen.
      const lead = Math.min(PATROL.leadMax, d / 34);
      const wide = clamp((d - 14) / 30, 0, 1) * 9 * p.flank;
      const tx = t.x + t.vx * lead + Math.cos(t.h) * wide, tz = t.z + t.vz * lead - Math.sin(t.h) * wide;
      p.aim = Math.atan2(tx - v.x, tz - v.z);
      const careful = p.clock % 4.2 > 4.2 * PATROL.careless;
      if (careful) p.aim = this.wayRound(p, world, p.aim, d);
    }
    v.surface = world.surface(v.x, v.z);
    v.boost = d > PATROL.boostFrom ? PATROL.boost : 1;
    v.engine = p.stunned > 0 ? 0.25 : 1;

    // Festgefahren: zurücksetzen und neu ansetzen
    const pace = Math.hypot(v.vx, v.vz);
    p.stuck = pace < 2.2 && p.reverse <= 0 && d > PATROL.parkAt + 3 ? p.stuck + dt : 0;
    if (p.stuck > 0.6) {
      p.stuck = 0;
      p.reverse = rnd(0.7, 1.1);
    }
    const turn = angleDiff(p.aim, v.h);
    if (p.reverse > 0) {
      p.reverse -= dt;
      drive(v, clamp(turn * 2, -1, 1), true, dt);
    } else {
      let limit = 99;
      // Enge Wende nah am Spieler: langsamer, sonst kreist sie nur um ihn herum
      if (Math.abs(turn) > PATROL.tightTurn && d < 24) limit = PATROL.tightSpeed;
      // Der Spieler steht: heranfahren und anhalten
      if (Math.hypot(t.vx, t.vz) < 5 && d < 30) limit = Math.min(limit, Math.max(0, d - PATROL.parkAt) * 1.5);
      if (limit < 1) v.engine = 0;
      const brake = v.forward > limit + 1.5 && v.forward > 1;
      drive(v, clamp(turn * 2.6, -1, 1), brake, dt);
    }
  }

  /** Sucht die Richtung, die frei von Felsen und Häusern ist und am nächsten am Ziel liegt. */
  wayRound(p, world, aim, d) {
    const v = p.v, look = clamp(Math.hypot(v.vx, v.vz) * 0.75, 7, 19), solids = [];
    world.near('solids', v.x, v.z, look + 2, (s) => solids.push(s));
    if (!solids.length) return aim;
    // Zuerst dorthin schauen, wohin das Auto in nächster Zeit überhaupt fahren kann
    const base = v.h + clamp(angleDiff(aim, v.h), -0.9, 0.9);
    const reach = Math.min(look, Math.max(6, d));
    for (const a of ANGLES) {
      const h = base + a * (p.flank < 0 ? -1 : 1), sx = Math.sin(h), sz = Math.cos(h);
      let clear = true;
      for (let s = 3.5; s <= reach && clear; s += 2.6) {
        const x = v.x + sx * s, z = v.z + sz * s;
        clear = !solids.some((b) => boxDistance(b, x, z).d < 1.5);
      }
      if (clear) return a === 0 && Math.abs(angleDiff(aim, v.h)) > 0.9 ? aim : h;
    }
    return aim;
  }

  /** Streife prallt gegen etwas Festes */
  wall(p, speed, x, z, effects) {
    if (speed < 4) return false;
    effects.crunch(x, z, speed * 0.7, PAINT);
    return this.hurt(p, Math.max(0, speed - DAMAGE.wallFrom) * DAMAGE.patrolWall);
  }

  /** Gibt true zurück, wenn die Streife dabei zu Bruch geht */
  hurt(p, amount) {
    p.v.hp -= amount;
    return p.v.hp <= 0 && !p.v.wreck;
  }

  /** Explosion. Rückgabe: zählt sie für den Spieler? */
  destroy(p, player, effects) {
    const v = p.v;
    v.wreck = true;
    v.engine = 0;
    v.vy = 9;
    v.y = 0.05;
    v.w = rnd(-6, 6);
    p.flip = rnd(-1, 1) > 0 ? 1 : -1;
    p.car.burn();
    effects.explode(v.x, v.z, v.vx, v.vz, PAINT);
    return p.touched > 0 || Math.hypot(v.x - player.v.x, v.z - player.v.z) < SCORE.patrolNear;
  }

  bumped(p) {
    p.touched = SCORE.patrolCredit;
  }

  render(alpha, dt, time) {
    for (const p of this.list) {
      showCar(p.car, p.v, alpha, dt, time + p.clock);
      if (p.v.wreck) {
        // Ein halber bis ganzer Überschlag, zum Schluss versinkt das Wrack im Sand
        const f = Math.min(1, p.dead / 0.85);
        p.car.root.rotation.z = p.flip * f * Math.PI * 2;
        p.car.root.position.y += Math.sin(f * Math.PI) * 0.8 - Math.max(0, p.dead - PATROL.wreckTime + 1) * 1.9;
      } else {
        p.car.root.rotation.z = 0;
        p.car.flash(time + p.flank);
      }
    }
  }
}
