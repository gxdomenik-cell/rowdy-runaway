// Fahrverhalten und Zusammenstöße. Kennt keine Darstellung, nur Zahlen.
import { DRIVE, SEA, SURFACES, UPGRADES, VEHICLES } from './config.js';

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const angleDiff = (a, b) => {
  let d = (a - b) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
};

/** Neues Fahrzeug. h ist die Fahrtrichtung: 0 zeigt nach +z, größer heißt weiter nach links gedreht. */
export function makeVehicle(kind, x, z, h, speed = 0, upgrades = null) {
  const type = { ...VEHICLES[kind] };
  if (upgrades) {
    for (const [part, step] of Object.entries(upgrades)) {
      const { name, ...gains } = UPGRADES[part];
      for (const k in gains) type[k] *= 1 + gains[k] * step;
    }
  }
  const r = type.width / 2, arm = type.length / 2 - r;
  const n = Math.max(3, Math.ceil((arm * 2) / (r * 1.5)) + 1);
  return {
    kind, type, x, z, h,
    vx: Math.sin(h) * speed, vz: Math.cos(h) * speed, w: 0,
    steer: 0, hp: type.hp, boost: 1, engine: 1, wreck: false, hidden: false,
    surface: 'road', forward: speed, slide: 0, accel: 0, braking: false, touching: 0,
    y: 0, vy: 0, air: false, airTime: 0, lift: 0, slope: 0, sink: 0,
    px: x, pz: z, ph: h, py: 0,
    r, arm, spots: Array.from({ length: n }, (_, i) => arm * (1 - (2 * i) / (n - 1))),
    // Trägheit etwas größer als bei einem echten Quader, damit Treffer das Auto nicht kreiseln lassen
    inertia: (type.mass * (type.length ** 2 + type.width ** 2)) / 12 * 1.9,
  };
}

const NONE = {};
/** Ein Rechenschritt Fahren. steer: -1 rechts bis 1 links */
export function drive(v, steer, brake, dt) {
  if (v.air) {
    // In der Luft wirkt weder Gas noch Lenkrad
    v.x += v.vx * dt;
    v.z += v.vz * dt;
    v.h += v.w * dt * 0.35;
    v.accel = 0;
    return;
  }
  const wet = v.surface === 'wasser', t = v.type, s = t.boat && wet ? SEA : SURFACES[v.surface], extra = (t.terrain && t.terrain[v.surface]) || NONE;
  const rate = steer === 0 || steer * v.steer < 0 ? DRIVE.steerOut : DRIVE.steerIn;
  v.steer += clamp(steer - v.steer, -rate * dt, rate * dt);

  let fx = Math.sin(v.h), fz = Math.cos(v.h);
  let f = v.vx * fx + v.vz * fz;
  const top = t.speed * s.speed * (extra.speed || 1) * v.boost;
  const before = f;

  // Drehen
  const pace = Math.abs(f);
  let low = DRIVE.steerLowSpeed + (1 - DRIVE.steerLowSpeed) * clamp(pace / DRIVE.steerFullAt, 0, 1);
  if (v.touching > 0) { // an der Wand hilft das Lenkrad kräftig mit, sonst klebt man fest
    v.touching -= dt;
    low = Math.max(low, DRIVE.steerAtWall);
  }
  const fast = 1 - DRIVE.steerFastLoss * clamp(pace / t.speed, 0, 1);
  const want = v.steer * t.turn * s.steer * low * fast * v.engine;
  v.w += (want - v.w) * (1 - Math.exp(-t.response * dt));
  v.h += v.w * dt;

  // Tempo in Fahrtrichtung und zur Seite, nach dem Drehen neu zerlegt
  fx = Math.sin(v.h);
  fz = Math.cos(v.h);
  f = v.vx * fx + v.vz * fz;
  let side = -v.vx * fz + v.vz * fx;

  // Seitlicher Halt: Das Auto rutscht und fängt sich
  const loose = t.crew === undefined ? DRIVE.slideLoose * clamp((Math.abs(side) - DRIVE.slideFrom) / 7, 0, 1) : 0; // Einsatzwagen brechen nicht aus
  const loss = (t.crew === undefined ? 1 - DRIVE.slideGripLoss * Math.abs(v.steer) * clamp(pace / t.speed, 0, 1) : 1) * (1 - loose);
  const grip = t.grip * s.grip * (extra.grip || 1) * loss * (brake && f > 4 && t.crew === undefined ? DRIVE.brakeGrip : 1);
  const kept = side * Math.exp(-grip * dt);
  if (f > 0 && !brake) f = Math.sqrt(f * f + (side * side - kept * kept) * DRIVE.slideKeep);
  side = kept;

  // Gas und Bremse
  if (t.boat && !wet) { // auf Grund gelaufen, nur langsam rückwärts geht es wieder los
    f = brake ? Math.max(-4, f - DRIVE.reverseAccel * dt) : f * Math.exp(-4.5 * dt);
    side *= Math.exp(-6 * dt);
  } else if (brake) {
    if (f > 0.3) f = Math.max(0, f - DRIVE.brake * dt);
    else f = Math.max(-t.reverse, f - DRIVE.reverseAccel * dt);
  } else if (v.engine > 0) {
    if (f < 0) f += DRIVE.brake * dt;
    else if (f < top) f += t.accel * v.boost * v.engine * (1 - (f / top) ** 2) * dt;
    else f -= (f - top) * DRIVE.overspeed * dt;
  } else {
    f *= Math.exp(-0.7 * dt);
  }

  v.vx = fx * f - fz * side;
  v.vz = fz * f + fx * side;
  v.accel = (f - before) / dt;
  v.forward = f;
  v.slide = side;
  v.braking = brake;
  v.x += v.vx * dt;
  v.z += v.vz * dt;
}

const GRAVITY = 22;
/** Höhe: Schanzen, Absprung und Landung. Liefert bei der Landung die Flugzeit, sonst 0. */
export function settle(v, world, dt) {
  const ground = world.rampHeight(v.x, v.z);
  if (v.air) {
    v.vy -= GRAVITY * dt;
    v.y += v.vy * dt;
    v.airTime += dt;
    v.slope *= 1 - dt * 2;
    if (v.y > ground) return 0;
    v.y = ground;
    v.air = false;
    v.vy = v.lift = 0;
    return v.airTime;
  }
  if (ground < v.y - 0.12) {
    v.air = true;
    v.airTime = 0;
    v.vy = Math.max(0, Math.min(11, v.lift));
    return 0;
  }
  v.lift = (ground - v.y) / dt;
  v.slope = v.lift > 0.2 ? Math.min(0.4, v.lift / Math.max(4, Math.abs(v.forward))) : v.slope * (1 - dt * 12);
  v.y = ground;
  return 0;
}

/** Ausgebrannte Autos rutschen, drehen sich und bleiben liegen. */
export function tumble(v, dt) {
  const k = Math.exp(-(v.y > 0 ? 0.2 : 2.6) * dt);
  v.vx *= k;
  v.vz *= k;
  v.w *= Math.exp(-(v.y > 0 ? 0.1 : 3) * dt);
  v.x += v.vx * dt;
  v.z += v.vz * dt;
  v.h += v.w * dt;
  v.vy -= 24 * dt;
  v.y += v.vy * dt;
  if (v.y < 0) {
    v.y = 0;
    v.vy = v.vy < -4 ? -v.vy * 0.32 : 0;
  }
}

/** Nächster Punkt eines gedrehten Rechtecks. Ergebnis in out: Richtung nx/nz und Abstand d (negativ: drin) */
const out = { nx: 0, nz: 0, d: 0 };
export function boxDistance(b, x, z) {
  const dx = x - b.x, dz = z - b.z;
  const lx = dx * b.cos - dz * b.sin, lz = dx * b.sin + dz * b.cos;
  const qx = clamp(lx, -b.hw, b.hw), qz = clamp(lz, -b.hd, b.hd);
  let nx = lx - qx, nz = lz - qz, d = Math.hypot(nx, nz);
  if (d > 1e-6) {
    nx /= d;
    nz /= d;
  } else {
    // Mittelpunkt liegt im Körper: zur nächsten Kante hinaus
    const ex = b.hw - Math.abs(lx), ez = b.hd - Math.abs(lz);
    if (ex < ez) (nx = lx < 0 ? -1 : 1), (nz = 0), (d = -ex);
    else (nx = 0), (nz = lz < 0 ? -1 : 1), (d = -ez);
  }
  out.nx = nx * b.cos + nz * b.sin;
  out.nz = -nx * b.sin + nz * b.cos;
  out.d = d;
  return out;
}

/** Stoß auf ein Auto an der Stelle ax/az (vom Schwerpunkt aus) */
function push(v, ix, iz, ax, az) {
  v.vx += ix / v.type.mass;
  v.vz += iz / v.type.mass;
  v.w = clamp(v.w + (az * ix - ax * iz) / v.inertia, -7, 7);
}

function bounce(v, s, ax, az, onHit) {
  const c = boxDistance(s, v.x + ax, v.z + az), depth = v.r - c.d;
  if (depth <= 0) return;
  v.touching = 0.2;
  const { nx, nz } = c;
  v.x += nx * depth;
  v.z += nz * depth;
  const kx = ax - nx * v.r, kz = az - nz * v.r;
  const sx = v.vx + v.w * kz, sz = v.vz - v.w * kx;
  const vn = sx * nx + sz * nz;
  if (vn >= 0) return;
  const arm = kz * nx - kx * nz;
  const j = (-(1 + 0.22) * vn) / (1 / v.type.mass + (arm * arm) / v.inertia);
  push(v, nx * j, nz * j, kx, kz);
  // Reibung an der Wand
  const tx = -nz, tz = nx, vt = sx * tx + sz * tz;
  const jt = clamp(-vt * v.type.mass * 0.3, -j * 0.14, j * 0.14);
  push(v, tx * jt, tz * jt, kx, kz);
  onHit(v, -vn, v.x + kx, v.z + kz, s);
}

/** Auto gegen feste Körper. onHit(v, Aufpralltempo, x, z, Körper) */
export function hitSolids(v, world, onHit) {
  world.near('solids', v.x, v.z, v.arm + v.r, (s) => {
    if (v.y > s.top || (s.sea && !v.type.boat)) return;
    for (const o of v.spots) bounce(v, s, Math.sin(v.h) * o, Math.cos(v.h) * o, onHit);
  });
  // Eine Schanze ist nur von vorn befahrbar, von hinten und oben an der Seite ist sie eine Wand
  world.near('ramps', v.x, v.z, v.arm + v.r, (s) => {
    for (const o of v.spots) {
      const ax = Math.sin(v.h) * o, az = Math.cos(v.h) * o;
      const dx = v.x + ax - s.x, dz = v.z + az - s.z, lz = clamp(dx * s.sin + dz * s.cos, -s.hd, s.hd);
      if (rampLevel(s, lz) - v.y > 0.8) bounce(v, s, ax, az, onHit);
    }
  });
}
export const rampLevel = (s, lz) => (s.top * (lz + s.hd)) / (2 * s.hd);

/** Zerbrechliches überfahren. onSmash(v, Teil) */
const found = [];
export function hitItems(v, world, onSmash) {
  if (v.y > 1.5) return;
  found.length = 0;
  world.near('items', v.x, v.z, v.arm + v.r, (it) => {
    if (it.wet && !v.type.swims) return;
    for (const o of v.spots) {
      const x = v.x + Math.sin(v.h) * o, z = v.z + Math.cos(v.h) * o;
      const d = it.hw ? boxDistance(it, x, z).d : Math.hypot(it.x - x, it.z - z) - it.r;
      if (d < v.r) return void found.push(it);
    }
  });
  for (const it of found) {
    const k = v.type.crush ? 1 : 1 - Math.min(0.5, it.loss / v.type.mass);
    onSmash(v, it);
    v.vx *= k;
    v.vz *= k;
  }
}

/** Auto gegen Auto. onBump(a, b, Aufpralltempo, x, z) */
export function hitVehicles(a, b, onBump) {
  const dx = b.x - a.x, dz = b.z - a.z, reach = a.arm + a.r + b.arm + b.r;
  if (dx * dx + dz * dz > reach * reach || Math.abs(a.y - b.y) > 1.6) return;
  let best = 0, bx = 0, bz = 0, nx = 0, nz = 0;
  for (const i of a.spots) {
    const ax = a.x + Math.sin(a.h) * i, az = a.z + Math.cos(a.h) * i;
    for (const k of b.spots) {
      const cx = b.x + Math.sin(b.h) * k, cz = b.z + Math.cos(b.h) * k;
      const ex = cx - ax, ez = cz - az, d = Math.hypot(ex, ez) || 0.001;
      const depth = a.r + b.r - d;
      if (depth > best) {
        best = depth;
        nx = ex / d;
        nz = ez / d;
        bx = ax + nx * a.r;
        bz = az + nz * a.r;
      }
    }
  }
  if (!best) return;
  const ma = a.type.mass * (a.wreck ? 0.55 : 1), mb = b.type.mass * (b.wreck ? 0.55 : 1), sum = ma + mb;
  a.x -= (nx * best * mb) / sum;
  a.z -= (nz * best * mb) / sum;
  b.x += (nx * best * ma) / sum;
  b.z += (nz * best * ma) / sum;
  const rax = bx - a.x, raz = bz - a.z, rbx = bx - b.x, rbz = bz - b.z;
  const vx = b.vx + b.w * rbz - (a.vx + a.w * raz), vz = b.vz - b.w * rbx - (a.vz - a.w * rax);
  const vn = vx * nx + vz * nz;
  if (vn >= 0) return;
  const ca = raz * nx - rax * nz, cb = rbz * nx - rbx * nz;
  const j = (-(1 + 0.35) * vn) / (1 / ma + 1 / mb + (ca * ca) / a.inertia + (cb * cb) / b.inertia);
  push(a, -nx * j, -nz * j, rax, raz);
  push(b, nx * j, nz * j, rbx, rbz);
  onBump(a, b, -vn, bx, bz);
}

/** Abstand eines Punktes zur Außenkante eines Autos */
const hull = {};
export function carDistance(v, x, z) {
  Object.assign(hull, { x: v.x, z: v.z, hw: v.type.width / 2, hd: v.type.length / 2, cos: Math.cos(v.h), sin: Math.sin(v.h) });
  return boxDistance(hull, x, z);
}

/** Druckwelle: schiebt ein Auto von der Mitte weg. Liefert die Stärke 0 bis 1. */
export function blastPush(v, x, z, radius) {
  const dx = v.x - x, dz = v.z - z, d = Math.hypot(dx, dz) || 0.01, k = clamp(1.25 - (d - v.r) / radius, 0, 1);
  if (!k) return 0;
  const j = (12 * k) / Math.sqrt(v.type.mass);
  v.vx += (dx / d) * j;
  v.vz += (dz / d) * j;
  v.w += (Math.random() - 0.5) * 5 * k;
  return k;
}
