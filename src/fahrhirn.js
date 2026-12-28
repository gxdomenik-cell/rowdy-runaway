// Fahrhirn der Verfolger: spielt mehrere Lenkwege rund eine Sekunde voraus und nimmt den besten.
// So bremsen sie vor Häusern, fahren um Autos herum und nehmen Kurven, statt dagegen zu krachen.
import { DRIVE, SEA, SURFACES } from './config.js';
import { angleDiff, boxDistance, clamp } from './physics.js';
import * as K from './karte.js';

const STEPS = 9, DT = 0.12;
// Lenkeinschlag und ob dabei gebremst wird. Der erste lenkt einfach genau aufs Ziel zu.
const TRIES = [[null, 0], [0, 0], [0.4, 0], [-0.4, 0], [1, 0], [-1, 0], [null, 1], [0.7, 1], [-0.7, 1], [1, 1], [-1, 1]];
const solids = [], others = [];

/** Wo das Ziel in after Sekunden ist. go: { x, z, vx, vz, lead } */
export const aimAt = (go, after, out) => {
  const t = Math.max(go.lead, after);
  out.x = go.x + go.vx * t;
  out.z = go.z + go.vz * t;
  return out;
};

/**
 * v will zu go: ein Ziel, das sich bewegt, oder go.path, Punkte auf der Straße. go.hit: Er will es treffen.
 * prey: Auto des Spielers, dem weicht er nicht aus. boat: bleibt auf dem Wasser.
 * Ergebnis in out: Lenkung (null: genau aufs Ziel) und ob er bremsen soll.
 */
const aim = { x: 0, z: 0 };
export function think(v, world, cars, go, prey, boat, out) {
  const t = v.type, pace = Math.hypot(v.vx, v.vz), top = t.speed * v.boost, reach = 8 + Math.max(pace, 12) * STEPS * DT, path = go.path, end = path ? Math.min(path.length - 1, 9) : 0;
  const soil = boat ? SEA : SURFACES[v.surface], more = t.terrain?.[v.surface], turn = t.turn * soil.steer * (1 - DRIVE.steerFastLoss), slip = Math.exp(-t.grip * soil.grip * (more?.grip || 1) * DT), kw = 1 - Math.exp(-t.response * DT * 0.8);
  solids.length = others.length = 0;
  world.near('solids', v.x, v.z, reach, (s) => (!s.sea || boat) && solids.push(s));
  world.near('ramps', v.x, v.z, reach, (s) => solids.push(s));
  for (const c of cars) if (c !== v && c !== prey && Math.abs(c.x - v.x) < reach && Math.abs(c.z - v.z) < reach && c.y < 1.5) others.push(c);
  const wet = !boat && world.hasWater(v.x, v.z, reach), wide = v.r + 0.45, free = !solids.length && !others.length && !wet && !boat;
  let best = 1e9;
  for (const [steer, brake] of TRIES) {
    let { x: px, z: pz, h, vx, vz, w } = v, p = Math.max(pace, 3), cost = brake ? 4 : 0, near = 1e9, i = 0, s = steer, n = 0, hit = false, lx = px + Math.sin(h) * v.arm, lz = pz + Math.cos(h) * v.arm;
    for (; i < STEPS; i++) {
      if (path) {
        const look = 6 + p * 0.3;
        while (n < end && Math.hypot(path[n][0] - px, path[n][1] - pz) < look) n++;
        (aim.x = path[n][0]), (aim.z = path[n][1]);
      } else aimAt(go, (i + 1) * DT, aim);
      if (steer === null) s = clamp(angleDiff(Math.atan2(aim.x - px, aim.z - pz), h) * 2.6, -1, 1);
      const w0 = w;
      w += (s * turn - w) * kw;
      h += (w0 + w) * 0.5 * DT;
      const sx = Math.sin(h), sz = Math.cos(h);
      // Dieselbe Rechnung wie in drive(), nur gröber: vorwärts rollt er, seitlich rutscht er aus
      const skid = vz * sx - vx * sz, side = skid * slip, ox = vx, oz = vz;
      p = vx * sx + vz * sz;
      if (p > 0 && !brake) p = Math.sqrt(p * p + (skid * skid - side * side) * DRIVE.slideKeep);
      p = brake ? Math.max(6, p - 31 * DT) : Math.min(top, p + t.accel * 0.4 * DT);
      vx = sx * p - sz * side;
      vz = sz * p + sx * side;
      px += (ox + vx) * 0.5 * DT;
      pz += (oz + vz) * 0.5 * DT;
      // Den Weg der Schnauze lückenlos prüfen, sonst rutschen bei hohem Tempo Hausecken durch
      const fx = px + sx * v.arm, fz = pz + sz * v.arm, mx = (fx + lx) / 2, mz = (fz + lz) / 2;
      (lx = fx), (lz = fz);
      if (solids.some((b) => boxDistance(b, fx, fz).d < wide || boxDistance(b, mx, mz).d < wide) || (boat ? K.land(fx, fz) > -1 : wet && world.surface(fx, fz) === 'wasser')) {
        cost += 70 * (1 - i / STEPS) + 12 + p * 0.7;
        break;
      }
      for (const c of others) {
        const dx = c.x + c.vx * DT * (i + 1) - fx, dz = c.z + c.vz * DT * (i + 1) - fz, r = c.r + v.r + 0.5;
        if (dx * dx + dz * dz < r * r) cost += (c.wreck ? 5 : 8) * (1 - i / STEPS);
      }
      near = Math.hypot(aim.x - px, aim.z - pz) + (end - n) * 9;
      if (go.hit && near < 3) { // erwischt
        hit = true;
        break;
      }
    }
    cost += near;
    if (!hit && near > 3) cost += Math.abs(angleDiff(Math.atan2(aim.x - px, aim.z - pz), h)) * (3 + pace * 0.22);
    if (steer !== null) cost += Math.abs(steer - v.steer) * 0.8;
    if (cost < best) (best = cost), (out.steer = steer), (out.brake = !!brake);
    if (free && steer === null && !brake && (hit || near < 6)) break; // nichts im Weg, der direkte Weg passt
  }
  return out;
}
