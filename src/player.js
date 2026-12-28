// Der Spieler. In dieser Etappe nur im Auto.
import { BUST, DAMAGE, EFFECTS, SCORE } from './config.js';
import { drive, makeVehicle } from './physics.js';
import { makeCar, makeArrow, rgb } from './models.js';

const PAINT = rgb('#12bfd1');

export class Player {
  constructor(scene) {
    this.scene = scene;
    this.car = makeCar('knubbel');
    this.arrow = makeArrow();
    scene.add(this.car.root, this.arrow);
  }

  reset(start) {
    this.v = makeVehicle('knubbel', start.x, start.z, start.h);
    this.bust = 0;      // 0 bis 1, bei 1 geschnappt
    this.time = 0;
    this.ramPause = 0;
    this.smokeDebt = 0;
    this.car.root.visible = true;
  }

  get health() {
    return Math.max(0, this.v.hp / this.v.type.hp);
  }

  step(input, world, effects, dt) {
    const v = this.v;
    this.time += dt;
    this.ramPause -= dt;
    v.surface = world.surface(v.x, v.z);
    drive(v, input.steer, input.brake, dt);
    effects.trail(v, dt, EFFECTS.dustRate);

    const h = this.health;
    if (h < DAMAGE.smokeBelow) {
      this.smokeDebt += dt * (h < DAMAGE.fireBelow ? 22 : 12);
      while (this.smokeDebt > 1) {
        this.smokeDebt--;
        effects.smoke(v.x + Math.sin(v.h) * 1.2, 1.1, v.z + Math.cos(v.h) * 1.2, v.vx, v.vz, h < DAMAGE.fireBelow && Math.random() < 0.6);
      }
    }
  }

  /** Geschnappt-Balken: füllt sich nur, wenn das Auto steht und eine Streife nah ist. */
  checkBust(patrols, dt) {
    const v = this.v;
    const slow = Math.hypot(v.vx, v.vz) < BUST.speed && this.time > BUST.grace;
    const close = slow && patrols.some((p) => !p.v.wreck && Math.hypot(p.v.x - v.x, p.v.z - v.z) < BUST.near);
    this.bust = Math.min(1, Math.max(0, this.bust + (close ? dt / BUST.fill : -dt / BUST.drain)));
    return this.bust >= 1;
  }

  /** Aufprall auf feste Körper oder Streifen */
  hurt(amount) {
    this.v.hp = Math.max(0, this.v.hp - amount);
  }

  wall(speed, x, z, effects) {
    if (speed < 4) return;
    effects.crunch(x, z, speed, PAINT);
    effects.kick(Math.min(1.1, speed / 20));
    if (speed > DAMAGE.wallFrom) this.hurt((speed - DAMAGE.wallFrom) * DAMAGE.wall);
  }

  ram(speed, x, z, effects) {
    if (speed < DAMAGE.ramFrom) return;
    effects.crunch(x, z, speed, PAINT);
    effects.kick(Math.min(0.8, speed / 22));
    if (this.ramPause > 0) return;
    this.ramPause = DAMAGE.ramPause;
    this.hurt(DAMAGE.ramBase + (speed - DAMAGE.ramFrom) * DAMAGE.ram);
  }

  explode(effects) {
    const v = this.v;
    effects.explode(v.x, v.z, v.vx, v.vz, PAINT);
    effects.explode(v.x, v.z, v.vx, v.vz, PAINT);
    effects.kick(1.5);
    this.car.root.visible = false;
  }

  /** Punkte gibt es nur, solange das Auto rollt. */
  get moving() {
    return Math.hypot(this.v.vx, this.v.vz) > SCORE.movingFrom;
  }
}

/** Stellt ein Automodell zwischen zwei Rechenschritten dar, mit Wanken, Nicken und Lenkeinschlag. */
export function showCar(car, v, alpha, dt, time) {
  const x = v.px + (v.x - v.px) * alpha, z = v.pz + (v.z - v.pz) * alpha, h = v.ph + (v.h - v.ph) * alpha;
  car.root.position.set(x, v.py + (v.y - v.py) * alpha, z);
  car.root.rotation.y = h;
  const pace = Math.hypot(v.vx, v.vz), ease = 1 - Math.exp(-11 * dt);
  car.roll = (car.roll || 0) + (Math.max(-0.17, Math.min(0.17, v.w * v.forward * 0.0031)) - (car.roll || 0)) * ease;
  car.pitch = (car.pitch || 0) + (Math.max(-0.07, Math.min(0.09, -v.accel * 0.003)) - (car.pitch || 0)) * ease;
  // Auf Sand holpert die Karosserie
  const rough = v.surface === 'sand' ? Math.min(1, pace / 20) : 0.12 * Math.min(1, pace / 20);
  const phase = time * 23 + (v.type.mass * 7);
  car.body.rotation.z = car.roll + Math.sin(phase * 1.31) * 0.022 * rough;
  car.body.rotation.x = car.pitch + Math.sin(phase) * 0.02 * rough;
  car.body.position.y = 0.04 + Math.sin(phase * 0.83) * 0.05 * rough + (pace < 1 ? Math.sin(time * 38) * 0.012 : 0);
  car.spin = ((car.spin || 0) + (v.forward / 0.33) * dt) % (Math.PI * 2);
  for (let i = 0; i < 4; i++) {
    car.wheels[i].rotation.y = i < 2 ? v.steer * 0.5 : 0;
    car.wheels[i].rotation.x = car.spin;
  }
  return car.root.position;
}
