// Fahrverhalten und Zusammenstöße. Kennt keine Darstellung, nur Zahlen.
import { DRIVE, SURFACES, VEHICLES } from './config.js';

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const angleDiff = (a, b) => {
  let d = (a - b) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
};

/** Neues Fahrzeug. h ist die Fahrtrichtung: 0 zeigt nach +z, größer heißt weiter nach links gedreht. */
export function makeVehicle(kind, x, z, h, speed = 0) {
  const type = VEHICLES[kind];
  return {
    kind, type, x, z, h,
    vx: Math.sin(h) * speed, vz: Math.cos(h) * speed, w: 0,
    steer: 0, hp: type.hp, boost: 1, engine: 1, wreck: false,
    surface: 'road', forward: speed, slide: 0, accel: 0, braking: false,
    y: 0, vy: 0, touching: 0,
    px: x, pz: z, ph: h, py: 0,
    r: type.width / 2, arm: type.length / 2 - type.width / 2,
    // Trägheit etwas größer als bei einem echten Quader, damit Treffer das Auto nicht kreiseln lassen
    inertia: (type.mass * (type.length ** 2 + type.width ** 2)) / 12 * 1.9,
  };
}

/** Ein Rechenschritt Fahren. steer: -1 rechts bis 1 links */
export function drive(v, steer, brake, dt) {
  const t = v.type, s = SURFACES[v.surface];
  const rate = steer === 0 || steer * v.steer < 0 ? DRIVE.steerOut : DRIVE.steerIn;
  v.steer += clamp(steer - v.steer, -rate * dt, rate * dt);

  let fx = Math.sin(v.h), fz = Math.cos(v.h);
  let f = v.vx * fx + v.vz * fz;
  const top = t.speed * s.speed * v.boost;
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
  const loss = 1 - DRIVE.slideGripLoss * Math.abs(v.steer) * clamp(pace / t.speed, 0, 1);
  const grip = t.grip * s.grip * loss * (brake && f > 4 ? DRIVE.brakeGrip : 1);
  const kept = side * Math.exp(-grip * dt);
  if (f > 0 && !brake) f = Math.sqrt(f * f + (side * side - kept * kept) * DRIVE.slideKeep);
  side = kept;

  // Gas und Bremse
  if (brake) {
    if (f > 0.3) f = Math.max(0, f - DRIVE.brake * dt);
    else f = Math.max(-t.reverse, f - DRIVE.reverseAccel * dt);
  } else if (v.engine > 0) {
    if (f < 0) f += DRIVE.brake * dt;
    else if (f < top) f += t.accel * v.engine * (1 - (f / top) ** 2) * dt;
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

const OFFSETS = [1, 0, -1];

/** Auto gegen feste Körper. onHit(v, Aufpralltempo, x, z, Körper) */
export function hitSolids(v, world, onHit) {
  world.near('solids', v.x, v.z, v.arm + v.r, (s) => {
    if (v.y > s.top) return;
    for (const o of OFFSETS) {
      const ax = Math.sin(v.h) * v.arm * o, az = Math.cos(v.h) * v.arm * o;
      const c = boxDistance(s, v.x + ax, v.z + az);
      const depth = v.r - c.d;
      if (depth <= 0) continue;
      v.touching = 0.2;
      const { nx, nz } = c;
      v.x += nx * depth;
      v.z += nz * depth;
      const kx = ax - nx * v.r, kz = az - nz * v.r;
      const sx = v.vx + v.w * kz, sz = v.vz - v.w * kx;
      const vn = sx * nx + sz * nz;
      if (vn >= 0) continue;
      const arm = kz * nx - kx * nz;
      const j = (-(1 + 0.22) * vn) / (1 / v.type.mass + (arm * arm) / v.inertia);
      push(v, nx * j, nz * j, kx, kz);
      // Reibung an der Wand
      const tx = -nz, tz = nx, vt = sx * tx + sz * tz;
      const jt = clamp(-vt * v.type.mass * 0.3, -j * 0.14, j * 0.14);
      push(v, tx * jt, tz * jt, kx, kz);
      onHit(v, -vn, v.x + kx, v.z + kz, s);
    }
  });
}

/** Zerbrechliches überfahren. onSmash(v, Teil) */
const found = [];
export function hitItems(v, world, onSmash) {
  if (v.y > 1.5) return;
  found.length = 0;
  world.near('items', v.x, v.z, v.arm + v.r, (it) => {
    for (const o of OFFSETS) {
      const x = v.x + Math.sin(v.h) * v.arm * o, z = v.z + Math.cos(v.h) * v.arm * o;
      const d = it.hw ? boxDistance(it, x, z).d : Math.hypot(it.x - x, it.z - z) - it.r;
      if (d < v.r) return void found.push(it);
    }
  });
  for (const it of found) {
    const k = 1 - it.loss / v.type.mass;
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
  for (const i of OFFSETS) {
    const ax = a.x + Math.sin(a.h) * a.arm * i, az = a.z + Math.cos(a.h) * a.arm * i;
    for (const k of OFFSETS) {
      const cx = b.x + Math.sin(b.h) * b.arm * k, cz = b.z + Math.cos(b.h) * b.arm * k;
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
