import { Infestation, zombieFall, type Zombie } from "./zombies.js";
import {
  halfWidth,
  halfDepth,
  place,
  innerStalls,
  kerbZ,
  fuel,
  parkingBay,
} from "./layout.js";
export * from "./layout.js";
import {
  equipment,
  fixture,
  empty,
  isBroken,
  repairTicks,
  restock,
  takeSupply,
  type Damage,
  type SceneState,
} from "./scenery.js";
export * from "./scenery.js";
import { driveCar, carContact, contact, insideCar } from "./handling.js";
import {
  guns,
  volley,
  aimAngle,
  strideAt,
  firingOrigin,
  type Trace,
  type Contact,
} from "./weapons.js";
export * from "./weapons.js";
import { z } from "zod";
import {
  extension,
  streetObjects,
  fleet,
  parked,
  reloadDuration,
  shells,
} from "./districts.js";
export * from "./districts.js";
export const controls = z
  .object({
    x: z.number().min(-1).max(1),
    z: z.number().min(-1).max(1),
    angle: z.number().min(-4).max(4),
    fire: z.boolean(),
    tap: z.boolean().optional(),
    focus: z.boolean().optional(),
    aimPoint: z
      .object({
        x: z.number().min(-128).max(128),
        z: z.number().min(-128).max(128),
      })
      .strict()
      .optional(),
    use: z.boolean().optional(),
    gas: z.number().min(-1).max(1).optional(),
    steer: z.number().min(-1).max(1).optional(),
    run: z.boolean(),
    roll: z.boolean(),
    reload: z.boolean(),
    slot: z.number().int().min(0).max(3),
    seq: z.number().int().nonnegative(),
  })
  .strict();
export type Keys = z.infer<typeof controls>;
export const rest: Keys = {
  x: 0,
  z: 0,
  angle: 0,
  fire: false,
  run: false,
  roll: false,
  reload: false,
  slot: 0,
  seq: 0,
};
export type Point = { x: number; z: number };
export const solids = [
  ...extension,
  ...[
    [-4, -8, 8, 5],
    [6, -8, 6, 5],
    [-11, -8, 5, 5],
    [11, 8, 5, 5],
    [-1, 8, 7, 5],
    [-10, 8, 6, 5],
  ].map(([x, z, w, d], i) => ({ ...place(x, z), w, d, kind: "house", i })),
  ...[
    [innerStalls[1], -kerbZ],
    [innerStalls[3], kerbZ],
    [innerStalls[0], kerbZ],
    [innerStalls[3], -kerbZ],
  ].map(([x, z], i) => ({ x, z, w: 3.85, d: 1.75, kind: "car", i })),
  ...[
    [-8.8, -4.3],
    [2.5, -4.3],
    [8.6, -4.3],
    [6, 4.4],
    [-3, 4.4],
    [-11, 4.4],
  ].map(([x, z], i) => ({ ...place(x, z), w: 1, d: 1, kind: "tree", i })),
  ...equipment,
  // Trees in the new private apron. Keep repair/fixture indices stable.
  ...[
    [-14.75, -4.7],
    [14.75, -4.7],
    [-14.75, 4.7],
    [14.75, 4.7],
    [-38.55, -4.15],
    [-19.45, -4.35],
    [19.45, -4.35],
    [38.55, -4.15],
    [-38.55, -19.2],
    [-19.45, -19.2],
    [-38.55, 19.65],
    [-19.45, 19.65],
    [-14.72, 19.55],
    [14.72, 19.55],
  ].map(([x, z], i) => ({
    ...place(x, z),
    w: 1,
    d: 1,
    kind: "tree",
    i: i + 2,
  })),
].map((o, slot) => ({ ...o, slot, fixture: fixture(o.kind) }));
export const fixtures = solids.filter((o) => o.fixture);
const supplies = fixtures.filter((o) =>
  ["soda", "fruit", "ammo", "atm"].includes(o.kind),
);
function overlaps(p: Point, b: (typeof solids)[number], r = 0.34) {
  return Math.abs(p.x - b.x) < b.w / 2 + r && Math.abs(p.z - b.z) < b.d / 2 + r;
}
export const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
export function free(p: Point, r = 0.34, street?: Street) {
  return (
    Math.abs(p.x) < halfWidth - r &&
    Math.abs(p.z) < halfDepth - r &&
    !solids.some((b) => overlaps(p, b, r) && !isBroken(street, b.slot))
  );
}
type CarBody = Point & { hp: number; yaw: number };
type Street = {
  damage?: Damage;
  cars: CarBody[];
  objects: (Point & { kind: string; timer: number })[];
};
function onPane(p: Point, o: Point, r = 0.34) {
  return Math.abs(p.x - o.x) < 0.96 + r && Math.abs(p.z - o.z) < 0.1 + r;
}
export function stand(p: Point, street?: Street) {
  return (
    free(p, 0.34, street) &&
    (!street ||
      (!street.cars.some((c) => insideCar(p, c, 0.34)) &&
        !street.objects.some(
          (o) => o.kind === "glass" && !o.timer && onPane(p, o),
        )))
  );
}
export function walk(
  p: Point,
  x: number,
  z: number,
  len: number,
  street?: Street,
) {
  const a = { ...{ x: p.x, z: p.z } },
    f = len / Math.max(1, Math.hypot(x, z));
  if (stand({ x: a.x + x * f, z: a.z }, street)) a.x += x * f;
  if (stand({ x: a.x, z: a.z + z * f }, street)) a.z += z * f;
  return a;
}
function crosses(a: Point, b: Point, o: Point & { w: number; d: number }) {
  let lo = 0,
    hi = 1;
  for (const k of ["x", "z"] as const) {
    const d = b[k] - a[k],
      v = o[k] - a[k],
      w = (k === "x" ? o.w : o.d) / 2;
    if (Math.abs(d) < 1e-8) {
      if (Math.abs(v) > w) return false;
      continue;
    }
    lo = Math.max(lo, v / d - w / Math.abs(d));
    hi = Math.min(hi, v / d + w / Math.abs(d));
  }
  return hi >= lo;
}
export function clearPath(a: Point, b: Point, street?: Street, except = -1) {
  return !solids.some(
    (o) => o.slot !== except && !isBroken(street, o.slot) && crosses(a, b, o),
  );
}
// Same target for the E hint and the server. No supplied object ID, distance or reward.
export function supplyNear(p: Actor, scene: Street & SceneState) {
  if (p.dead || p.air || p.car >= 0) return;
  let nearest: (typeof solids)[number] | undefined,
    best = 1.7;
  for (const o of supplies) {
    const d = dist(o, p);
    if (d >= best || (o.kind !== "atm" && isBroken(scene, o.slot))) continue;
    if (
      !clearPath(p, o, scene, o.slot) ||
      scene.objects.some(
        (g) =>
          g.kind === "glass" &&
          !g.timer &&
          crosses(p, o, { ...g, w: 1.92, d: 0.2 }),
      )
    )
      continue;
    best = d;
    nearest = o;
  }
  return nearest;
}
function make(id: string, name: string) {
  return {
    id,
    name,
    x: 0,
    z: 0,
    angle: 0,
    fallAngle: 0,
    hp: 100,
    car: -1,
    driver: false,
    using: false,
    air: 0,
    boost: 0,
    launchX: 0,
    launchZ: 0,
    pick: 0,
    pickAt: 0,
    bonus: 0,
    skin: "lpc_rocco",
    loading: 0,
    kills: 0,
    streak: 0,
    dead: 0,
    shield: 45,
    roll: 0,
    vx: 0,
    vz: 0,
    dx: 0,
    dz: 0,
    mag: guns.map((g) => Number(g.size)),
    bloom: 0,
    stride: 0,
    pace: 0,
    sway: 0,
    focus: false,
    firedAt: -100,
    firedSlot: -1,
    slot: 0,
    reload: 0,
    cd: 0,
    ack: 0,
    hit: 0,
  };
}
export type Actor = ReturnType<typeof make>;
const starts = [
  [-3, 0],
  [3, 0],
  [0, 3.8],
  [5, -3.6],
  [-8, 2],
  [-12, -3],
  [12, 4],
  [0, -3],
].map(([x, z]) => ({ x, z }));
export function step(p: Actor, k: Keys, street?: Street) {
  p.pace = 0;
  if (p.boost) p.boost--;
  p.focus = !!k.focus && !p.driver && k.slot !== 3;
  p.angle = aimAngle(firingOrigin(p, street?.cars ?? []), k.aimPoint, k.angle);
  if (p.car >= 0) return;
  if (p.air) {
    p.air--;
    Object.assign(p, walk(p, p.launchX, p.launchZ, 0.24, street));
    return;
  }
  if (p.roll > 0) p.roll--;
  if (k.roll && !p.roll && (k.x || k.z)) {
    p.roll = 54;
    p.dx = k.x;
    p.dz = k.z;
  }
  const dash = p.roll > 46;
  const factor = k.x || k.z ? 0.59 : 0.77;
  p.vx += (k.x - p.vx) * factor;
  p.vz += (k.z - p.vz) * factor;
  const walkSpeed = 0.145;
  const next = walk(
    p,
    dash ? p.dx : p.vx,
    dash ? p.dz : p.vz,
    dash
      ? 0.32
      : p.focus
        ? 0.094
        : (k.run ? 0.205 : walkSpeed) * (p.boost ? 1.18 : 1),
    street,
  );
  // Count actual ground covered: pressing into a wall is not a step.
  if (!dash && (k.x || k.z)) {
    p.pace = dist(p, next) / walkSpeed;
    p.stride = strideAt(p, 1) % (2 * Math.PI);
  }
  Object.assign(p, next);
}
export {
  zombieHp,
  zombieRise,
  zombieWindup,
  zombieFall,
  type Zombie,
} from "./zombies.js";
export class Arena {
  private readonly horde: Infestation;
  constructor({
    random = Math.random,
    zombies = true,
  }: { random?: () => number; zombies?: boolean } = {}) {
    this.horde = new Infestation(random, zombies);
  }
  get zombies() {
    return this.horde.members;
  }
  private hitZombie(p: Actor, z: Zombie, power: number) {
    if (!z.hp) return;
    z.wind = z.rise = 0;
    z.hit = 6;
    z.hp = Math.max(0, z.hp - power);
    if (z.hp) return;
    z.dead = zombieFall;
    p.bonus += 25;
    this.receipts.set(p, { at: this.time, text: "+25 · Zombie" });
  }
  people = new Map<string, Actor>();
  traces: Trace[] = [];
  feed = "";

  cars = fleet();
  objects = streetObjects();
  damage: Damage = {};
  private receipts = new WeakMap<Actor, { at: number; text: string }>();
  private supply(p: Actor) {
    const site = supplyNear(p, this);
    if (!site) return;
    const { slot, kind } = site,
      entry = this.damage[slot];
    if (kind === "atm" ? entry?.hp !== 0 || entry.used : empty(this, slot))
      return;
    const text = takeSupply(p, kind);
    if (!text) return;
    this.damage[slot] = {
      hp: entry?.hp ?? site.fixture!.hp,
      at: entry?.at ?? 0,
      used: this.time,
    };
    this.receipts.set(p, { at: this.time, text });
  }
  private breakCover(slot: number, power: number) {
    const spec = solids[slot].fixture,
      previous = this.damage[slot];
    if (!spec || previous?.hp === 0) return;
    this.damage[slot] = {
      hp: Math.max(0, (previous?.hp ?? spec.hp) - power),
      at: this.time,
      used: previous?.used ?? 0,
    };
  }
  private restoreCover() {
    for (const key in this.damage) {
      const slot = +key,
        entry = this.damage[slot]!,
        o = solids[slot];
      const repair = entry.at && this.time - entry.at >= repairTicks(o.kind);
      if (
        repair &&
        !entry.hp &&
        ([...this.people.values()].some((p) => !p.dead && overlaps(p, o)) ||
          this.zombies.some((z) => z.hp && overlaps(z, o)) ||
          this.cars.some((c) => c.hp && contact(c, o, o.w / 2, o.d / 2)))
      )
        continue;
      const spent =
        entry.used &&
        (o.kind === "atm" ? !repair : this.time - entry.used < restock);
      if (repair || (entry.used && !spent)) {
        if ((!entry.at || repair) && !spent) delete this.damage[slot];
        else
          this.damage[slot] = {
            hp: repair ? o.fixture!.hp : entry.hp,
            at: repair ? 0 : entry.at,
            used: spent ? entry.used : 0,
          };
      }
    }
  }
  leave(p: Actor) {
    const c = this.cars[p.car];
    if (!c) return;
    let exit: Point | undefined;
    // When parked, let both seats out onto the protected path rather than
    // into the next lane. Keep normal escape routes if the walk is blocked.
    const bay = Math.hypot(c.vx, c.vz) < 0.04 ? parkingBay(c) : undefined;
    if (bay) {
      const across = bay.inward * 2.15,
        along = c.driver === p.id ? 0.54 : -0.54;
      const v = {
        x: bay.x + (bay.vertical ? across : along),
        z: bay.z + (bay.vertical ? along : across),
      };
      if (stand(v, this) && clearPath(c, v, this)) exit = v;
    }
    for (const a of [1, -1, 2, 0, 0.75, -0.75, 1.25, -1.25]) {
      if (exit) break;
      const angle = c.yaw + (a * Math.PI) / 2;
      const r = a === 1 || a === -1 ? 1.55 : 2.55;
      const v = { x: c.x + Math.cos(angle) * r, z: c.z + Math.sin(angle) * r };
      if (stand(v, this) && clearPath(c, v, this)) {
        exit = v;
        break;
      }
    }
    if (!exit && c.hp && !p.dead) return;
    if (c.driver === p.id) {
      c.driver = "";
      if (bay) c.speed = c.vx = c.vz = 0;
    }
    if (c.rider === p.id) c.rider = "";
    p.car = -1;
    p.driver = false;
    if (exit) Object.assign(p, exit);
  }
  boardCar(p: Actor) {
    if (p.car !== -1) {
      this.leave(p);
      return;
    }
    const index = this.cars.findIndex(
      (c) =>
        c.hp &&
        (!c.driver || !c.rider) &&
        dist(p, c) < 2.7 &&
        clearPath(c, p, this),
    );
    if (index === -1) return this.supply(p);
    const c = this.cars[index];
    p.driver = !c.driver;
    if (p.driver) c.startAt = this.time;
    c[p.driver ? "driver" : "rider"] = p.id;
    p.car = index;
    p.sway = p.pace = 0;
    p.roll = p.reload = p.loading = p.air = p.vx = p.vz = 0;
    p.x = c.x;
    p.z = c.z;
  }
  drive(inputs: Map<string, Keys>) {
    for (const c of this.cars) {
      if (c.reset) {
        if (!--c.reset) {
          const spawn = {
            x: c.startX,
            z: c.startZ,
            hp: 145,
            ...parked,
            speed: 0,
            vx: 0,
            vz: 0,
            yaw: 0,
          };
          if (
            [...this.people.values()].some(
              (p) => !p.dead && insideCar(p, spawn, 0.4),
            ) ||
            this.zombies.some((z) => z.hp && insideCar(z, spawn, 0.4)) ||
            this.cars.some((other) => other.hp && carContact(spawn, other))
          )
            c.reset = 15;
          else Object.assign(c, spawn);
        }
        continue;
      }
      const driver = this.people.get(c.driver),
        k = driver ? inputs.get(driver.id) : undefined;
      driveCar(
        c,
        k,
        this,
        solids,
        (p) => {
          if (driver) this.hurt(driver, p, 110, "Stoßstange");
        },
        (slot, power) => this.breakCover(slot, power),
        (z) => {
          if (driver) this.hitZombie(driver, z, z.hp);
        },
      );
      for (const who of [c.driver, c.rider]) {
        const p = this.people.get(who);
        if (p) {
          p.x = c.x;
          p.z = c.z;
        }
      }
    }
  }
  blast(p: Actor, origin: Point, r: number) {
    for (const victim of this.people.values()) {
      const d = dist(origin, victim);
      if (d < r && clearPath(origin, victim, this))
        this.hurt(
          p,
          victim,
          Math.ceil(105 - (82 * d) / r),
          r > 2 ? "Explosion" : "Fass",
        );
    }
    for (const z of this.zombies) {
      const d = dist(origin, z);
      if (z.hp && d < r && clearPath(origin, z, this))
        this.hitZombie(p, z, Math.ceil(105 - (82 * d) / r));
    }
    // Resolve against the same cover for every target in this blast.
    const struck = fixtures.filter(
      (o) =>
        !isBroken(this, o.slot) &&
        dist(o, origin) < r + 0.32 &&
        clearPath(origin, o, this, o.slot),
    );
    for (const o of struck)
      this.breakCover(o.slot, Math.round(115 - (48 * dist(o, origin)) / r));
    for (const o of this.barrels)
      if (o.hp && dist(o, origin) < 3.15 && clearPath(origin, o, this)) {
        o.hp = 0;
        o.reset = 390;
        this.blast(p, o, 3);
      }
  }
  updateObjects() {
    this.restoreCover();
    for (const o of this.objects) {
      if (
        o.timer &&
        !--o.timer &&
        o.kind === "glass" &&
        ([...this.people.values()].some((p) => !p.dead && onPane(p, o)) ||
          this.zombies.some((z) => z.hp && onPane(z, o)) ||
          this.cars.some((c) => c.hp && contact(c, o, 0.96, 0.1)))
      )
        o.timer = 10;
      if (o.kind === "bin" && Math.hypot(o.vx, o.vz) > 0.003) {
        Object.assign(o, walk(o, o.vx, o.vz, 1, this));
        o.vx *= 0.91;
        o.vz *= 0.91;
      }
    }
  }
  interact(p: Actor) {
    for (const o of this.objects) {
      if (dist(p, o) > 0.88 || !clearPath(p, o, this)) continue;
      if (o.kind === "hydrant" && o.timer && !p.air) {
        p.air = 26;
        p.launchZ = p.z >= o.z ? 1 : -1;
        p.launchX = 0;
        continue;
      }
      if (o.timer) continue;
      if (o.kind === "pad") {
        p.air = 30;
        p.launchX = Math.cos(p.angle);
        p.launchZ = Math.sin(p.angle);
        o.timer = 38;
      }
      if (o.kind === "burger" && p.hp < 100) {
        p.hp = Math.min(100, p.hp + 45);
        o.timer = 225;
      }
      if (o.kind === "smg" || o.kind === "schrot") {
        const index = o.kind === "smg" ? 1 : 2;
        p.mag[index] = guns[index].size;
        p.pick = index;
        p.pickAt = this.time;
        o.timer = 300;
      }
    }
  }
  private impact(p: Actor, { trace, body, power, dx, dz }: Contact) {
    this.traces.push(trace);
    if (!body) return;
    if (body.kind === "fixture") this.breakCover(body.slot, power);
    else if (body.kind === "zombie") {
      const z = body.zombie;
      if (!z.hp) return;
      trace.hit = true;
      trace.damage = Math.min(z.hp, power);
      this.hitZombie(p, z, power);
      trace.kill = !z.hp;
    } else if (body.kind === "car") {
      const c = body.car;
      if (!c.hp) return;
      c.hp = Math.max(0, c.hp - power);
      if (!c.hp) {
        c.reset = 420;
        this.blast(p, c, 3.8);
        for (const who of [c.driver, c.rider]) {
          const a = this.people.get(who);
          if (a) this.leave(a);
        }
      }
    } else if (body.kind === "barrel") {
      const o = body.barrel;
      if (!o.hp) return;
      o.hp = Math.max(0, o.hp - power);
      if (!o.hp) {
        o.reset = 390;
        this.blast(p, o, o.z === fuel.z ? 3 : 1.95);
      }
    } else if (body.kind === "prop") {
      const o = body.prop;
      if (o.kind === "glass") o.timer = 450;
      if (o.kind === "hydrant") o.timer = 150;
      if (o.kind === "bin") {
        o.vx = dx * 0.47;
        o.vz = dz * 0.47;
      }
    } else {
      const t = body.actor;
      if (t.shield || t.dead) return;
      trace.hit = true;
      trace.damage = Math.min(t.hp, power);
      this.hurt(p, t, power, guns[trace.slot].name);
      trace.kill = t.dead > 0;
      if (trace.slot === 3)
        for (let l = 0; l < 9; l++)
          Object.assign(t, walk(t, dx, dz, 0.24, this));
    }
  }

  time = 0;
  barrels = [
    [1.46, -3.1],
    [-5, 3.75],
    [-9.68, -3.48],
    [10, 3.66],
    [-29, 22],
    [-26.5, 22],
    [-24, 22],
  ].map(([x, z]) => ({ ...place(x, z), hp: 50, reset: 0 }));
  hurt(p: Actor | undefined, t: Actor, damage: number, name: string) {
    if (t.dead || t.shield) return;
    t.hit = 5;
    t.hp = Math.max(0, t.hp - damage);
    if (t.hp) return;
    t.dead = 90;
    t.sway = t.pace = 0;
    t.reload = t.loading = 0;
    t.fallAngle = !p || p === t ? t.angle : Math.atan2(t.z - p.z, t.x - p.x);
    this.leave(t);
    if (p && p !== t && t.streak >= 3) p.bonus += t.streak * 100;
    t.streak = 0;
    if (p && p !== t) {
      p.kills++;
      p.streak++;
    }
    this.feed = `${p?.name ?? "Zombie"}  ›  ${name}  ›  ${t.name}`;
  }

  join(id: string, name: string) {
    const p = make(id, name);
    this.spawn(p);
    this.people.set(id, p);
    return p;
  }
  spawn(p: Actor) {
    const others = [...this.people.values()].filter((o) => o !== p && o.hp);
    const score = (a: Point) =>
      Math.min(
        50,
        ...others.map((o) => dist(a, o) + (clearPath(a, o, this) ? 0 : 3)),
      );
    const clear = starts.filter((a) => stand(a, this));
    const safe = clear.filter(
      (a) => !this.zombies.some((z) => z.hp && dist(z, a) < 4),
    );
    const available = safe.length ? safe : clear;
    const pos =
      others.length === 1 &&
      !this.people.has(p.id) &&
      others[0].x === -3 &&
      available.includes(starts[1])
        ? starts[1]
        : (available.sort((a, b) => score(b) - score(a))[0] ?? place(0, -23));
    Object.assign(p, make(p.id, p.name), pos, {
      kills: p.kills,
      bonus: p.bonus,
      skin: p.skin,
      using: p.using,
      angle: pos.x > 0 ? Math.PI : 0,
      ack: p.ack,
    });
  }
  view(id: string) {
    const me = this.people.get(id)!;
    return {
      time: this.time,
      objects: this.objects,
      damage: { ...this.damage },
      receipt: this.receipts.get(me),
      cars: this.cars.map((c) => {
        // A hidden occupied vehicle must not carry a player's exact location or momentum in the frame.
        if (
          (c.driver || c.rider) &&
          (dist(me, c) >= 24 || !clearPath(me, c, this))
        )
          return {
            x: 0,
            z: 0,
            hp: 0,
            reset: 0,
            yaw: 0,
            ...parked,
            driver: false,
            rider: false,
          };
        return {
          x: c.x,
          z: c.z,
          hp: c.hp,
          reset: c.reset,
          yaw: c.yaw,
          travel: c.travel,
          steer: c.steer,
          throttle: c.throttle,
          brake: c.brake,
          skid: c.skid,
          hornAt: c.hornAt,
          startAt: c.startAt,
          bumpAt: c.bumpAt,
          bump: c.bump,
          driver: !!c.driver,
          rider: !!c.rider,
        };
      }),
      barrels: this.barrels.map((o) => ({ ...o })),
      feed: this.feed,
      zombies: this.zombies
        .filter((z) => dist(z, me) < 24 && clearPath(me, z, this))
        .map((z) => ({ ...z })),
      players: [...this.people.values()].filter(
        (p) =>
          p === me ||
          ((!p.dead || p.dead >= 62) &&
            dist(me, p) < 24 &&
            clearPath(me, p, this)),
      ),
      shots: this.traces.filter(
        (t) =>
          dist(me, t) < 24 &&
          clearPath(me, t, this) &&
          (t.owner === id || clearPath(me, t.end, this)),
      ),
      board: [...this.people.values()]
        .map(({ name, kills, streak, bonus }) => ({
          name,
          kills,
          streak,
          bonus,
        }))
        .sort((a, b) => b.kills - a.kills),
    };
  }
  tick(inputs: Map<string, Keys>) {
    this.time++;
    this.drive(inputs);
    this.updateObjects();
    if (this.time % 180 === 0) this.feed = "";
    for (const o of this.barrels) if (o.reset && !--o.reset) o.hp = 50;
    this.traces = this.traces.filter((t) => --t.life > 0);
    for (const p of this.people.values()) {
      if (p.dead) {
        if (!--p.dead) this.spawn(p);
        continue;
      }
      const k = inputs.get(p.id) ?? {
        ...rest,
        angle: p.angle,
        slot: p.slot,
        seq: p.ack,
      };
      const pressed = k.tap && k.seq > p.ack;
      p.ack = k.seq;
      if (k.use && !p.using) this.boardCar(p);
      p.using = !!k.use;
      step(p, k, this);
      if (p.car < 0) this.interact(p);
      if (p.shield) p.shield--;
      if (p.cd) p.cd--;
      if (p.hit) p.hit--;
      if (k.slot !== p.slot) {
        p.slot = k.slot;
        p.sway = p.reload = p.loading = 0;
      }
      const { size, delay } = guns[p.slot];
      // Cool while the trigger rests, not during the minimum firing interval.
      if (this.time - p.firedAt > guns[1].delay)
        p.bloom = Math.max(0, p.bloom - 1);
      const origin = firingOrigin(p, this.cars);
      p.angle = aimAngle(origin, k.aimPoint, k.angle);
      if (p.reload) {
        --p.reload;
        const elapsed = p.loading - p.reload - shells.lead;
        if (p.slot === 2) {
          if (
            elapsed > 0 &&
            p.reload >= shells.finish &&
            elapsed % shells.interval === 0
          )
            p.mag[2] = Math.min(size, p.mag[2] + 1);
        } else if (!p.reload) p.mag[p.slot] = size;
      }
      // A fresh click can interrupt the pump's tube feed. Never auto-cancel
      // on held fire, spend an unfinished shell or bypass the shot interval.
      if (
        p.slot === 2 &&
        pressed &&
        !k.reload &&
        !p.cd &&
        !p.driver &&
        p.roll <= 46 &&
        p.reload &&
        p.mag[2] > 0
      )
        p.reload = p.loading = 0;
      if (
        !p.driver &&
        p.slot !== 3 &&
        !p.reload &&
        (k.reload || (!p.mag[p.slot] && (p.firedSlot !== p.slot || !p.cd))) &&
        p.mag[p.slot] < size
      )
        p.reload = p.loading = reloadDuration(
          p.slot,
          size - p.mag[p.slot],
          p.mag[p.slot] > 0,
        );
      const firing =
        (pressed || k.fire) &&
        p.mag[p.slot] > 0 &&
        !p.driver &&
        !p.cd &&
        !p.reload &&
        p.roll <= 46;
      // Only a valid moving shot starts sway. Sustain across fire intervals,
      // then settle over four ticks for a tap. Never modify the input angle.
      if (
        !p.pace ||
        p.car >= 0 ||
        p.air ||
        p.reload ||
        p.slot === 3 ||
        p.roll > 46
      )
        p.sway = 0;
      else if (firing || (k.fire && p.sway > 0)) p.sway = 1;
      else p.sway = Math.max(0, p.sway - 0.25);
      if (!firing) continue;
      p.shield = 0;
      p.cd = delay;
      p.firedAt = this.time;
      p.firedSlot = p.slot;
      const contacts = volley(this, solids, p, origin, (a, b) =>
        clearPath(a, b, this),
      );
      if (p.slot !== 3) p.mag[p.slot]--;
      if (p.slot === 1) p.bloom = Math.min(8, p.bloom + 2);
      for (const contact of contacts) this.impact(p, contact);
    }
    this.horde.tick(this);
  }
}
export type Frame = ReturnType<Arena["view"]>;
