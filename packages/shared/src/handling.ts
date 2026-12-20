import { halfWidth, halfDepth } from "./layout.js";
import type { Actor, Keys, Point } from "./burger.js";
import type { fleet } from "./districts.js";

type Car = ReturnType<typeof fleet>[number];
type Body = Point & { yaw: number; hp: number };
type Rect = Point & { w: number; d: number; slot: number; fixture?: unknown };
type Hit = Point & { depth: number; slot?: number };
// Full extents are unchanged. Only the four tips of the bumpers are rounded.
export const chassis = { half: 1.925, side: 0.875, radius: 0.38 } as const;
const { half, side, radius } = chassis;
const clamp = (x: number, limit: number) =>
  Math.max(-limit, Math.min(limit, x));
const coreX = half - radius,
  coreZ = side - radius;
export function insideCar(p: Point, c: Body, r = 0) {
  if (!c.hp) return false;
  const dx = p.x - c.x,
    dz = p.z - c.z,
    u = Math.cos(c.yaw),
    v = Math.sin(c.yaw);
  const x = Math.max(0, Math.abs(dx * u + dz * v) - coreX);
  const z = Math.max(0, Math.abs(dz * u - dx * v) - coreZ);
  return x * x + z * z < (radius + r) ** 2;
}

// SAT for two oriented cores. If the cores are disjoint, a vertex-to-edge
// closest pair supplies the missing round-corner axis. Normals point out of b.
export function contact(
  c: Point & { yaw: number },
  b: Point,
  w: number,
  d: number,
  yaw = 0,
  rim = 0,
): Hit | undefined {
  const dx = c.x - b.x,
    dz = c.z - b.z;
  if (Math.abs(dx) > 2.1 + w + d + rim || Math.abs(dz) > 2.1 + w + d + rim)
    return;
  const u = Math.cos(c.yaw),
    v = Math.sin(c.yaw),
    s = Math.cos(yaw),
    t = Math.sin(yaw);
  const cs = Math.abs(u * s + v * t),
    sn = Math.abs(v * s - u * t),
    r = radius + rim;
  let gap = -Infinity,
    nx = 0,
    nz = 0;
  function axis(x: number, z: number, extent: number) {
    const dist = dx * x + dz * z,
      sep = Math.abs(dist) - extent;
    if (sep > gap) {
      gap = sep;
      const sign = dist < 0 ? -1 : 1;
      nx = x * sign;
      nz = z * sign;
    }
    return sep >= r;
  }
  if (
    axis(u, v, coreX + w * cs + d * sn) ||
    axis(-v, u, coreZ + w * sn + d * cs) ||
    axis(s, t, w + coreX * cs + coreZ * sn) ||
    axis(-t, s, d + coreX * sn + coreZ * cs)
  )
    return;
  if (gap <= 0) return { x: nx, z: nz, depth: r - gap };
  let best = r * r;
  function nearest(
    x: number,
    z: number,
    co: number,
    si: number,
    hx: number,
    hz: number,
    sign: number,
  ) {
    const a = x * co + z * si,
      b = z * co - x * si;
    const l = a - clamp(a, hx),
      m = b - clamp(b, hz),
      q = l * l + m * m;
    if (q < best) {
      best = q;
      nx = sign * (l * co - m * si);
      nz = sign * (l * si + m * co);
    }
  }
  for (const a of [-1, 1])
    for (const k of [-1, 1]) {
      nearest(
        dx + a * u * coreX - k * v * coreZ,
        dz + a * v * coreX + k * u * coreZ,
        s,
        t,
        w,
        d,
        1,
      );
      nearest(
        -dx + a * s * w - k * t * d,
        -dz + a * t * w + k * s * d,
        u,
        v,
        coreX,
        coreZ,
        -1,
      );
    }
  if (best >= r * r || best === 0) return;
  const length = Math.sqrt(best);
  return { x: nx / length, z: nz / length, depth: r - length };
}
export function carContact(c: Point & { yaw: number }, other: Body) {
  return contact(c, other, coreX, coreZ, other.yaw, radius);
}

type Traffic = {
  zombies: import("./zombies.js").Zombie[];
  cars: Car[];
  objects: (Point & { timer: number; kind: string })[];
  people: Map<string, Actor>;
  time: number;
  damage: import("./scenery.js").Damage;
};
export function driveCar(
  c: Car,
  k: Keys | undefined,
  street: Traffic,
  solids: Rect[],
  hit: (p: Actor) => void,
  ram: (slot: number, power: number) => void,
  runOver: (z: import("./zombies.js").Zombie) => void,
) {
  const gas = k?.gas ?? 0,
    steer = k?.steer ?? 0,
    drift = !!k?.roll;
  if (
    k?.tap &&
    k.seq > (street.people.get(c.driver)?.ack ?? -1) &&
    street.time - c.hornAt >= 15
  )
    c.hornAt = street.time;
  c.steer = steer;
  c.throttle = gas;
  c.brake = drift || gas * c.speed < -0.02;
  c.skid = c.travel = 0;
  c.speed = gas
    ? Math.max(-0.25, Math.min(0.46, c.speed + gas * 0.022))
    : c.speed * 0.89;
  if (!gas && Math.abs(c.speed) + Math.abs(c.vx) + Math.abs(c.vz) < 0.00015) {
    c.speed = c.vx = c.vz = 0;
    return;
  }
  // Steering still works under power against a wall. Rotate about the point
  // of contact by allowing only as much correction as the bumper sweeps.
  const turn =
    steer *
    (drift ? 0.105 : 0.066) *
    Math.sign(c.speed) *
    Math.max(Math.abs(gas) * 0.63, Math.min(1, Math.abs(c.speed) * 9));
  const grip = drift ? 0.09 : 0.52;
  c.vx += (Math.cos(c.yaw + turn) * c.speed - c.vx) * grip;
  c.vz += (Math.sin(c.yaw + turn) * c.speed - c.vz) * grip;
  const startX = c.x,
    startZ = c.z;
  const near = solids.filter(
    (o) =>
      Math.abs(o.x - c.x) < 3 + o.w / 2 &&
      Math.abs(o.z - c.z) < 3 + o.d / 2 &&
      street.damage[o.slot]?.hp !== 0,
  );
  const people = [...street.people.values()].filter(
    (p) =>
      !p.dead &&
      p.car < 0 &&
      Math.abs(p.x - c.x) < 3.5 &&
      Math.abs(p.z - c.z) < 3.5,
  );
  const rolling = () => !!c.driver && Math.hypot(c.vx, c.vz) > 0.22;
  const canHit = (p: Actor) => rolling() && !p.shield && !p.air;
  function deepest(at: Point & { yaw: number }) {
    let wall: Hit | undefined;
    function add(contact?: Hit) {
      if (contact && (!wall || contact.depth > wall.depth)) wall = contact;
    }
    const u = Math.abs(Math.cos(at.yaw)),
      v = Math.abs(Math.sin(at.yaw));
    const ex = Math.abs(at.x) + coreX * u + coreZ * v + radius - halfWidth,
      ez = Math.abs(at.z) + coreX * v + coreZ * u + radius - halfDepth;
    if (ex > 0) add({ x: -Math.sign(at.x), z: 0, depth: ex });
    if (ez > 0) add({ x: 0, z: -Math.sign(at.z), depth: ez });
    for (const o of near) {
      const n = contact(at, o, o.w / 2, o.d / 2);
      if (n && o.fixture) n.slot = o.slot;
      add(n);
    }
    for (const o of street.objects)
      if (o.kind === "glass" && !o.timer) add(contact(at, o, 0.96, 0.1));
    for (const o of street.cars) if (o !== c && o.hp) add(carContact(at, o));
    for (const p of people)
      if (!p.dead && !canHit(p)) add(contact(at, p, 0, 0, 0, 0.34));
    if (!rolling())
      for (const z of street.zombies)
        if (z.hp) add(contact(at, z, 0, 0, 0, 0.34));
    return wall;
  }
  let impulse = 0,
    struck: number | undefined;
  // A rejected pivot must never cancel an otherwise valid straight move.
  function resolve(dx: number, dz: number, dyaw: number) {
    const at = { x: c.x + dx, z: c.z + dz, yaw: c.yaw + dyaw };
    const budget = Math.hypot(dx, dz) + Math.abs(dyaw) * 2.12 + 0.0001;
    for (let j = 0; j < 5; j++) {
      const n = deepest(at);
      if (!n) {
        c.x = at.x;
        c.z = at.z;
        c.yaw = at.yaw;
        return true;
      }
      if (!dyaw) {
        const inward = Math.min(0, c.vx * n.x + c.vz * n.z);
        if (-inward > impulse) {
          impulse = -inward;
          struck = n.slot;
        }
        c.vx -= n.x * inward;
        c.vz -= n.z * inward;
      }
      at.x += n.x * (n.depth + 0.000001);
      at.z += n.z * (n.depth + 0.000001);
      if (Math.hypot(at.x - c.x - dx, at.z - c.z - dz) > budget) return false;
    }
    return false;
  }
  const count =
    Math.ceil((Math.hypot(c.vx, c.vz) + 2.12 * Math.abs(turn)) / 0.115) || 1;
  for (let j = 0; j < count; j++) {
    if (turn) resolve(0, 0, turn / count);
    if (!resolve(c.vx / count, c.vz / count, 0)) c.vx = c.vz = 0;
    for (const p of people)
      if (!p.dead && canHit(p) && insideCar(p, c, 0.34)) {
        hit(p);
        c.speed *= 0.65;
        c.vx *= 0.65;
        c.vz *= 0.65;
      }
    for (const z of street.zombies)
      if (z.hp && rolling() && insideCar(z, c, 0.34)) {
        runOver(z);
        c.speed *= 0.8;
        c.vx *= 0.8;
        c.vz *= 0.8;
      }
  }
  const speed = Math.hypot(c.vx, c.vz);
  if (impulse > 0)
    c.speed = Math.sign(c.speed) * Math.min(Math.abs(c.speed), speed);
  // Only the strongest actual translation impact counts. Probing a turn or
  // holding the throttle against a wall may never farm repeated impulses.
  if (struck !== undefined && c.driver && impulse > 0.22)
    ram(struck, Math.round(impulse * 225));
  if (impulse > 0.078 && street.time - c.bumpAt >= 10) {
    c.bumpAt = street.time;
    c.bump = Math.min(1, impulse / 0.46);
  }
  const u = Math.cos(c.yaw),
    v = Math.sin(c.yaw);
  c.travel = (c.x - startX) * u + (c.z - startZ) * v;
  const slip = Math.abs(c.vz * u - c.vx * v);
  c.skid = Math.min(
    1,
    Math.max(0, slip * 4 - 0.18, c.brake ? (speed - 0.11) * 2.9 : 0),
  );
}
