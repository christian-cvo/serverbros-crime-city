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
        x: z.number().min(-80).max(80),
        z: z.number().min(-80).max(80),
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
  ].map(([x, z, w, d], i) => ({ x, z, w, d, kind: "house", i })),
  ...[
    [-6, -2],
    [7, 2],
    [-11, 2],
    [11, -2],
  ].map(([x, z], i) => ({ x, z, w: 3.85, d: 1.75, kind: "car", i })),
  ...[
    [-8.8, -4.3],
    [2.5, -4.3],
    [8.6, -4.3],
    [6, 4.4],
    [-3, 4.4],
    [-11, 4.4],
  ].map(([x, z], i) => ({ x, z, w: 1, d: 1, kind: "tree", i })),
  { x: 0.6, z: -5, w: 1, d: 0.85, kind: "soda", i: 0 },
];
export const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
export function free(p: Point, r = 0.34) {
  return (
    Math.abs(p.x) < 39 - r &&
    Math.abs(p.z) < 32 - r &&
    !solids.some(
      (b) =>
        Math.abs(p.x - b.x) < b.w / 2 + r && Math.abs(p.z - b.z) < b.d / 2 + r,
    )
  );
}
type CarBody = Point & { hp: number; yaw: number };
type Street = {
  cars: CarBody[];
  objects: (Point & { kind: string; timer: number })[];
};
function insideCar(p: Point, c: CarBody, r = 0) {
  const dx = p.x - c.x,
    dz = p.z - c.z;
  if (!c.hp || Math.abs(dx) > 3 || Math.abs(dz) > 3) return false;
  const ca = Math.cos(c.yaw),
    sa = Math.sin(c.yaw);
  return (
    Math.abs(dx * ca + dz * sa) < 1.925 + r &&
    Math.abs(dz * ca - dx * sa) < 0.875 + r
  );
}
function onPane(p: Point, o: Point, r = 0.34) {
  return Math.abs(p.x - o.x) < 0.96 + r && Math.abs(p.z - o.z) < 0.1 + r;
}
export function stand(p: Point, street?: Street) {
  return (
    free(p) &&
    (!street ||
      (!street.cars.some((c) => insideCar(p, c, 0.34)) &&
        !street.objects.some(
          (o) => o.kind === "glass" && !o.timer && onPane(p, o),
        )))
  );
}
// Check the chassis in both local coordinate frames, including the corners on turns.
function overlapsCar(c: CarBody, b: Point, w: number, d: number, yaw = 0) {
  const x = b.x - c.x,
    z = b.z - c.z;
  if (Math.abs(x) > w + d + 2.2 || Math.abs(z) > w + d + 2.2) return false;
  const cs = Math.abs(Math.cos(c.yaw - yaw)),
    sn = Math.abs(Math.sin(c.yaw - yaw));
  return (
    Math.abs(x * Math.cos(c.yaw) + z * Math.sin(c.yaw)) <
      1.925 + w * cs + d * sn &&
    Math.abs(z * Math.cos(c.yaw) - x * Math.sin(c.yaw)) <
      0.875 + d * cs + w * sn &&
    Math.abs(x * Math.cos(yaw) + z * Math.sin(yaw)) <
      w + 1.925 * cs + 0.875 * sn &&
    Math.abs(z * Math.cos(yaw) - x * Math.sin(yaw)) <
      d + 0.875 * cs + 1.925 * sn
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
export function clearPath(a: Point, b: Point) {
  return !solids.some((o) => {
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
  });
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
    launchX: 0,
    launchZ: 0,
    pick: 0,
    pickAt: 0,
    bonus: 0,
    skin: "default",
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
    dash ? 0.32 : p.focus ? 0.094 : k.run ? 0.205 : walkSpeed,
    street,
  );
  // Count actual ground covered: pressing into a wall is not a step.
  if (!dash && (k.x || k.z)) {
    p.pace = dist(p, next) / walkSpeed;
    p.stride = strideAt(p, 1) % (2 * Math.PI);
  }
  Object.assign(p, next);
}
export class Arena {
  people = new Map<string, Actor>();
  traces: Trace[] = [];
  feed = "";

  cars = fleet();
  objects = streetObjects();
  leave(p: Actor) {
    const c = this.cars[p.car];
    if (!c) return;
    let exit: Point | undefined;
    for (const a of [1, -1, 2, 0, 0.75, -0.75, 1.25, -1.25]) {
      const angle = c.yaw + (a * Math.PI) / 2;
      const r = a === 1 || a === -1 ? 1.55 : 2.55;
      const v = { x: c.x + Math.cos(angle) * r, z: c.z + Math.sin(angle) * r };
      if (stand(v, this) && clearPath(c, v)) {
        exit = v;
        break;
      }
    }
    if (!exit && c.hp && !p.dead) return;
    if (c.driver === p.id) c.driver = "";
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
        c.hp && (!c.driver || !c.rider) && dist(p, c) < 2.7 && clearPath(c, p),
    );
    if (index === -1) return;
    const c = this.cars[index];
    p.driver = !c.driver;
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
            speed: 0,
            vx: 0,
            vz: 0,
            yaw: 0,
          };
          if (
            [...this.people.values()].some(
              (p) => !p.dead && insideCar(p, spawn, 0.4),
            ) ||
            this.cars.some(
              (other) =>
                other.hp && overlapsCar(spawn, other, 1.925, 0.875, other.yaw),
            )
          )
            c.reset = 15;
          else Object.assign(c, spawn);
        }
        continue;
      }
      const driver = this.people.get(c.driver),
        k = driver ? inputs.get(driver.id) : undefined;
      const drift = k?.roll ?? false,
        gas = k?.gas ?? 0;
      c.speed = gas
        ? Math.max(-0.25, Math.min(0.46, c.speed + gas * 0.022))
        : c.speed * 0.89;
      const oldYaw = c.yaw;
      c.yaw +=
        (k?.steer ?? 0) *
        (drift ? 0.105 : 0.066) *
        Math.max(-1, Math.min(1, c.speed * 9));
      const grip = drift ? 0.09 : 0.52;
      c.vx += (Math.cos(c.yaw) * c.speed - c.vx) * grip;
      c.vz += (Math.sin(c.yaw) * c.speed - c.vz) * grip;
      if (Math.abs(c.vx) + Math.abs(c.vz) < 0.0001) {
        c.speed = c.vx = c.vz = 0;
        continue;
      }
      const next = { x: c.x + c.vx, z: c.z + c.vz, hp: c.hp, yaw: c.yaw };
      const cs = Math.abs(Math.cos(c.yaw)),
        sn = Math.abs(Math.sin(c.yaw));
      const impacts = [...this.people.values()].filter(
        (p) => !p.dead && p.car < 0 && insideCar(p, next, 0.29),
      );
      if (
        Math.abs(next.x) + cs * 1.925 + sn * 0.875 > 39 ||
        Math.abs(next.z) + sn * 1.925 + cs * 0.875 > 32 ||
        solids.some((b) => overlapsCar(next, b, b.w / 2, b.d / 2)) ||
        this.objects.some(
          (o) =>
            o.kind === "glass" && !o.timer && overlapsCar(next, o, 0.96, 0.1),
        ) ||
        this.cars.some(
          (o) => o !== c && o.hp && overlapsCar(next, o, 1.925, 0.875, o.yaw),
        ) ||
        impacts.some(
          (a) => !driver || a.shield || a.air || Math.abs(c.speed) <= 0.22,
        )
      ) {
        c.speed *= -0.28;
        c.vx = c.vz = 0;
        c.yaw = oldYaw;
        continue;
      }
      c.x = next.x;
      c.z = next.z;
      for (const a of this.people.values())
        if (a.id === c.driver || a.id === c.rider) {
          a.x = c.x;
          a.z = c.z;
        }
      if (driver)
        for (const a of impacts) {
          this.hurt(driver, a, 110, "Stoßstange");
          c.speed *= 0.65;
        }
    }
  }
  blast(p: Actor, origin: Point, r: number) {
    for (const victim of this.people.values()) {
      const d = dist(origin, victim);
      if (d < r && clearPath(origin, victim))
        this.hurt(
          p,
          victim,
          Math.ceil(105 - (82 * d) / r),
          r > 2 ? "Explosion" : "Fass",
        );
    }
    for (const o of this.barrels)
      if (o.hp && dist(o, origin) < 3.15 && clearPath(origin, o)) {
        o.hp = 0;
        o.reset = 390;
        this.blast(p, o, 3);
      }
  }
  updateObjects() {
    for (const o of this.objects) {
      if (
        o.timer &&
        !--o.timer &&
        o.kind === "glass" &&
        ([...this.people.values()].some((p) => !p.dead && onPane(p, o)) ||
          this.cars.some((c) => c.hp && overlapsCar(c, o, 0.96, 0.1)))
      )
        o.timer = 10;
      if (o.kind === "bin" && Math.hypot(o.vx, o.vz) > 0.003) {
        Object.assign(o, walk(o, o.vx, o.vz, 1));
        o.vx *= 0.91;
        o.vz *= 0.91;
      }
    }
  }
  interact(p: Actor) {
    for (const o of this.objects) {
      if (dist(p, o) > 0.88 || !clearPath(p, o)) continue;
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
    if (body.kind === "car") {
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
        this.blast(p, o, o.z === 22 ? 3 : 1.95);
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
    [2, -2],
    [-5, 2],
    [-9, -1.7],
    [10, 2.4],
    [-29, 22],
    [-26.5, 22],
    [-24, 22],
  ].map(([x, z]) => ({ x, z, hp: 50, reset: 0 }));
  hurt(p: Actor, t: Actor, damage: number, name: string) {
    if (t.dead || t.shield) return;
    t.hit = 5;
    t.hp = Math.max(0, t.hp - damage);
    if (t.hp) return;
    t.dead = 90;
    t.sway = t.pace = 0;
    t.reload = t.loading = 0;
    t.fallAngle = p === t ? t.angle : Math.atan2(t.z - p.z, t.x - p.x);
    this.leave(t);
    if (p !== t && t.streak >= 3) p.bonus += t.streak * 100;
    t.streak = 0;
    if (p !== t) {
      p.kills++;
      p.streak++;
    }
    this.feed = `${p.name}  ›  ${name}  ›  ${t.name}`;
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
        ...others.map((o) => dist(a, o) + (clearPath(a, o) ? 0 : 3)),
      );
    const available = starts.filter((a) => stand(a, this));
    const pos =
      others.length === 1 &&
      !this.people.has(p.id) &&
      others[0].x === -3 &&
      stand(starts[1], this)
        ? starts[1]
        : (available.sort((a, b) => score(b) - score(a))[0] ?? {
            x: 0,
            z: -23,
          });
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
      cars: this.cars.map((c) => {
        // A hidden occupied vehicle must not carry a player's exact location or momentum in the frame.
        if ((c.driver || c.rider) && (dist(me, c) >= 24 || !clearPath(me, c)))
          return {
            x: 0,
            z: 0,
            hp: 0,
            reset: 0,
            yaw: 0,
            driver: false,
            rider: false,
          };
        return {
          x: c.x,
          z: c.z,
          hp: c.hp,
          reset: c.reset,
          yaw: c.yaw,
          driver: !!c.driver,
          rider: !!c.rider,
        };
      }),
      barrels: this.barrels.map((o) => ({ ...o })),
      feed: this.feed,
      players: [...this.people.values()].filter(
        (p) =>
          p === me ||
          ((!p.dead || p.dead >= 62) && dist(me, p) < 24 && clearPath(me, p)),
      ),
      shots: this.traces.filter(
        (t) =>
          dist(me, t) < 24 &&
          clearPath(me, t) &&
          (t.owner === id || clearPath(me, t.end)),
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
        p.sway = p.reload = 0;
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
      if (
        !p.driver &&
        p.slot !== 3 &&
        !p.reload &&
        (k.reload || !p.mag[p.slot]) &&
        p.mag[p.slot] < size
      )
        p.reload = p.loading = reloadDuration(p.slot, size - p.mag[p.slot]);
      const firing =
        (pressed || k.fire) && !p.driver && !p.cd && !p.reload && p.roll <= 46;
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
      const contacts = volley(this, solids, p, origin, clearPath);
      if (p.slot !== 3) p.mag[p.slot]--;
      if (p.slot === 1) p.bloom = Math.min(8, p.bloom + 2);
      for (const contact of contacts) this.impact(p, contact);
    }
  }
}
export type Frame = ReturnType<Arena["view"]>;
