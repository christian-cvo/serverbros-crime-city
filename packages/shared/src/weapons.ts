import { halfWidth, halfDepth } from "./layout.js";
import { chassis } from "./handling.js";
import type { Actor, Arena, Point } from "./burger.js";

// Lengths in world units; weapon timing uses the 30 Hz simulation, never the display rate.
export const guns = [
  {
    name: "Pistole",
    sway: 0.036,
    size: 12,
    delay: 7,
    power: 26,
    pellets: 1,
    range: 18,
    cone: 0,
    full: 18,
    floor: 1,
  },
  {
    name: "SMG",
    sway: 0.048,
    size: 30,
    delay: 3,
    power: 13,
    pellets: 1,
    range: 14,
    cone: 0.083,
    full: 7,
    floor: 0.65,
  },
  {
    name: "Schrot",
    sway: 0.043,
    size: 5,
    delay: 21,
    power: 17,
    pellets: 7,
    range: 8,
    cone: 0.222,
    full: 3,
    floor: 0.42,
  },
  {
    name: "Fisch",
    sway: 0,
    size: 1,
    delay: 15,
    power: 52,
    pellets: 1,
    range: 1.8,
    cone: 0,
    full: 1.8,
    floor: 1,
  },
] as const;
export type Impact =
  | "miss"
  | "wall"
  | "metal"
  | "wood"
  | "glass"
  | "water"
  | "barrel"
  | "car"
  | "zombie"
  | "player"
  | "shield";
export type Trace = Point & {
  end: Point;
  life: number;
  hit: boolean;
  owner: string;
  slot: number;
  tick: number;
  damage: number;
  impact: Impact;
  kill: boolean;
  precise: boolean;
  group: number;
};
type Obstacle = Point & {
  w: number;
  d: number;
  kind: string;
  slot: number;
  fixture?: { material: Impact };
};
type Body =
  | { kind: "fixture"; slot: number }
  | { kind: "zombie"; zombie: Arena["zombies"][number] }
  | { kind: "actor"; actor: Actor }
  | { kind: "car"; car: Arena["cars"][number] }
  | { kind: "prop"; prop: Arena["objects"][number] }
  | { kind: "barrel"; barrel: Arena["barrels"][number] };
export type Contact = {
  trace: Trace;
  body?: Body;
  power: number;
  dx: number;
  dz: number;
};
export function firingOrigin(
  p: Actor,
  cars: (Point & { yaw: number })[],
): Point {
  const c = cars[p.car];
  if (!c) return { x: p.x, z: p.z };
  const offset = p.driver ? -0.48 : 0.48;
  return {
    x: c.x - Math.sin(c.yaw) * offset,
    z: c.z + Math.cos(c.yaw) * offset,
  };
}
export function aimAngle(p: Point, point: Point | undefined, fallback: number) {
  if (!point || Math.hypot(point.x - p.x, point.z - p.z) < 0.06)
    return fallback;
  return Math.atan2(point.z - p.z, point.x - p.x);
}
// Phase is measured in simulation ticks beyond the last movement sample.
export function strideAt(p: Actor, phase = 0) {
  return p.stride + 0.4 * p.pace * phase;
}
export function swayWidth(p: Actor) {
  return p.sway * p.pace * guns[p.slot].sway * (p.focus ? 0.5 : 1);
}
export function weaponSway(p: Actor, phase = 0) {
  const width = swayWidth(p);
  return width ? width * Math.sin(strideAt(p, phase)) : 0;
}
export function spread(slot: number, bloom: number, focus: boolean) {
  const max = guns[slot].cone;
  if (slot === 1) return max * (Math.min(8, bloom) / 8) * (focus ? 0.49 : 1);
  return max * (focus ? 0.69 : 1);
}
// Signed entry on each slab. A parallel ray outside one slab cannot intersect it.
function rect(
  x: number,
  z: number,
  dx: number,
  dz: number,
  halfW: number,
  halfD: number,
) {
  let lo = 0,
    hi = Infinity;
  if (Math.abs(dx) < 1e-9) {
    if (Math.abs(x) > halfW) return Infinity;
  } else {
    lo = Math.max(lo, x / dx - halfW / Math.abs(dx));
    hi = x / dx + halfW / Math.abs(dx);
  }
  if (Math.abs(dz) < 1e-9) {
    if (Math.abs(z) > halfD) return Infinity;
  } else {
    lo = Math.max(lo, z / dz - halfD / Math.abs(dz));
    hi = Math.min(hi, z / dz + halfD / Math.abs(dz));
  }
  return lo <= hi ? lo : Infinity;
}
function circle(x: number, z: number, dx: number, dz: number, r: number) {
  const along = x * dx + z * dz,
    side = x * dz - z * dx;
  if (Math.abs(side) > r || along < 0) return Infinity;
  return Math.max(0, along - Math.sqrt(Math.max(0, r * r - side * side)));
}
// Match the drivable rounded rectangle: two crossing strips and four end caps.
function carRay(x: number, z: number, dx: number, dz: number) {
  const { half, side, radius } = chassis,
    a = half - radius,
    b = side - radius;
  let entry = Math.min(
    rect(x, z, dx, dz, half, b),
    rect(x, z, dx, dz, a, side),
  );
  for (const X of [x - a, x + a])
    for (const Z of [z - b, z + b])
      entry = Math.min(entry, circle(X, Z, dx, dz, radius));
  return entry;
}
const spray = [
  0, -0.8, 0.72, 0.95, -0.66, -0.92, 0.84, -0.55, 1, -0.67, 0.66, -1,
];
// Freeze all the paths before applying any hits. A broken pane or a lethal
// first pellet must not redirect the rest of the same blast into the next player.
export function volley(
  arena: Arena,
  solids: Obstacle[],
  p: Actor,
  origin: Point,
  visible: (from: Point, to: Point) => boolean,
): Contact[] {
  const gun = guns[p.slot],
    axis = p.angle + weaponSway(p),
    cone = spread(p.slot, p.bloom, p.focus),
    contacts: Contact[] = [];
  const groups = new Map<Point, number>();
  for (let j = 0; j < gun.pellets; j++) {
    const offset =
      gun.pellets > 1
        ? (2 * j) / (gun.pellets - 1) - 1
        : p.bloom
          ? spray[1 + ((gun.size - p.mag[p.slot]) % (spray.length - 1))]
          : 0;
    const a = axis + cone * offset,
      dx = Math.cos(a),
      dz = Math.sin(a);
    let nearest: number = gun.range,
      impact: Impact = "miss",
      body: Body | undefined;
    const consider = (d: number, material: Impact, target?: Body) => {
      if (d < nearest || (d === nearest && impact === "miss")) {
        nearest = d;
        impact = material;
        body = target;
      }
    };
    if (dx)
      consider(((dx > 0 ? halfWidth : -halfWidth) - origin.x) / dx, "wall");
    if (dz)
      consider(((dz > 0 ? halfDepth : -halfDepth) - origin.z) / dz, "wall");
    for (const s of solids) {
      if (arena.damage[s.slot]?.hp === 0) continue;
      const x = s.x - origin.x,
        z = s.z - origin.z;
      if (Math.abs(x) > nearest + s.w / 2 || Math.abs(z) > nearest + s.d / 2)
        continue;
      const d = rect(x, z, dx, dz, s.w / 2, s.d / 2);
      if (d <= nearest)
        consider(
          d,
          s.fixture?.material ??
            (["car", "container", "crane", "stack"].includes(s.kind)
              ? "metal"
              : s.kind === "tree"
                ? "wood"
                : "wall"),
          s.fixture ? { kind: "fixture", slot: s.slot } : undefined,
        );
    }
    for (const car of arena.cars) {
      if (car === arena.cars[p.car] || !car.hp) continue;
      const x = car.x - origin.x,
        z = car.z - origin.z,
        c = Math.cos(car.yaw),
        s = Math.sin(car.yaw);
      consider(
        carRay(x * c + z * s, z * c - x * s, dx * c + dz * s, dz * c - dx * s),
        "car",
        { kind: "car", car },
      );
    }
    for (const prop of arena.objects) {
      if (prop.timer) continue;
      const x = prop.x - origin.x,
        z = prop.z - origin.z;
      if (prop.kind === "glass")
        consider(rect(x, z, dx, dz, 0.96, 0.1), "glass", {
          kind: "prop",
          prop,
        });
      else if (prop.kind === "bin" || prop.kind === "hydrant")
        consider(
          circle(x, z, dx, dz, prop.kind === "bin" ? 0.4 : 0.26),
          prop.kind === "bin" ? "metal" : "water",
          { kind: "prop", prop },
        );
    }
    for (const barrel of arena.barrels)
      if (barrel.hp)
        consider(
          circle(barrel.x - origin.x, barrel.z - origin.z, dx, dz, 0.39),
          "barrel",
          { kind: "barrel", barrel },
        );
    for (const zombie of arena.zombies) {
      if (!zombie.hp) continue;
      const d = circle(zombie.x - origin.x, zombie.z - origin.z, dx, dz, 0.43);
      if (d < nearest && visible(origin, zombie) && visible(p, zombie))
        consider(d, "zombie", { kind: "zombie", zombie });
    }
    for (const actor of arena.people.values()) {
      if (actor === p || actor.dead || actor.air || actor.car >= 0) continue;
      const d = circle(actor.x - origin.x, actor.z - origin.z, dx, dz, 0.43);
      if (d < nearest && visible(origin, actor) && visible(p, actor))
        consider(d, actor.shield ? "shield" : "player", {
          kind: "actor",
          actor,
        });
    }
    // Stay a hair outside the wall for visibility checks, including at a corner.
    const travel = Math.max(0, nearest - 0.00001),
      end = { x: origin.x + dx * travel, z: origin.z + dz * travel };
    const hitBody = body as Body | undefined;
    const actor = hitBody?.kind === "actor" ? hitBody.actor : undefined;
    const victim = hitBody?.kind === "zombie" ? hitBody.zombie : actor;
    if (victim && !groups.has(victim)) groups.set(victim, groups.size);
    const precise =
      !!victim &&
      !actor?.shield &&
      p.focus &&
      !p.slot &&
      Math.abs((victim.x - origin.x) * dz - (victim.z - origin.z) * dx) <=
        0.145;
    const blend =
      Math.max(0, nearest - gun.full) / Math.max(0.001, gun.range - gun.full);
    const power = precise
      ? 34
      : Math.round(gun.power * (1 - blend * (1 - gun.floor)));
    const trace: Trace = {
      ...origin,
      end,
      life: 5,
      slot: p.slot,
      owner: p.id,
      tick: arena.time,
      impact,
      precise,
      hit: false,
      damage: 0,
      kill: false,
      group: victim ? groups.get(victim)! : -1,
    };
    contacts.push({ trace, body: hitBody, power, dx, dz });
  }
  return contacts;
}
