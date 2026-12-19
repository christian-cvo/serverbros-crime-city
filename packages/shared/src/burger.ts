import { z } from "zod";
export const controls = z
  .object({
    x: z.number().min(-1).max(1),
    z: z.number().min(-1).max(1),
    angle: z.number().min(-4).max(4),
    fire: z.boolean(),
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
    Math.abs(p.x) < 14 - r &&
    Math.abs(p.z) < 10 - r &&
    !solids.some(
      (b) =>
        Math.abs(p.x - b.x) < b.w / 2 + r && Math.abs(p.z - b.z) < b.d / 2 + r,
    )
  );
}
export function walk(p: Point, x: number, z: number, len: number) {
  const a = { ...{ x: p.x, z: p.z } },
    f = len / Math.max(1, Math.hypot(x, z));
  if (free({ x: a.x + x * f, z: a.z })) a.x += x * f;
  if (free({ x: a.x, z: a.z + z * f })) a.z += z * f;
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
export const guns = [
  ["Pistole", 12, 7, 26, 1, 18],
  ["SMG", 30, 3, 13, 1, 13],
  ["Schrot", 5, 21, 17, 7, 7],
  ["Fisch", 1, 15, 52, 1, 1.8],
] as const;
function make(id: string, name: string) {
  return {
    id,
    name,
    x: 0,
    z: 0,
    angle: 0,
    hp: 100,
    kills: 0,
    streak: 0,
    dead: 0,
    shield: 45,
    roll: 0,
    vx: 0,
    vz: 0,
    dx: 0,
    dz: 0,
    mag: [12, 30, 5, 1],
    slot: 0,
    reload: 0,
    cd: 0,
    ack: 0,
    hit: 0,
  };
}
export type Actor = ReturnType<typeof make>;
type Trace = Point & {
  end: Point;
  life: number;
  hit: boolean;
  owner: string;
  slot: number;
  tick: number;
  damage: number;
};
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
export function step(p: Actor, k: Keys) {
  p.angle = k.angle;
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
  Object.assign(
    p,
    walk(
      p,
      dash ? p.dx : p.vx,
      dash ? p.dz : p.vz,
      dash ? 0.32 : k.run ? 0.205 : 0.145,
    ),
  );
}
export class Arena {
  people = new Map<string, Actor>();
  traces: Trace[] = [];
  feed = "";
  time = 0;
  barrels = [
    [2, -2],
    [-5, 2],
    [-9, -1.7],
    [10, 2.4],
  ].map(([x, z]) => ({ x, z, hp: 50, reset: 0 }));
  hurt(p: Actor, t: Actor, damage: number, name: string) {
    if (t.dead || t.shield) return;
    t.hit = 5;
    t.hp = Math.max(0, t.hp - damage);
    if (t.hp) return;
    t.dead = 90;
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
    const pos =
      others.length === 1 && !this.people.has(p.id) && others[0].x === -3
        ? starts[1]
        : [...starts].sort((a, b) => score(b) - score(a))[0];
    Object.assign(p, make(p.id, p.name), pos, {
      kills: p.kills,
      angle: pos.x > 0 ? Math.PI : 0,
      ack: p.ack,
    });
  }
  view(id: string) {
    const me = this.people.get(id)!;
    return {
      time: this.time,
      barrels: this.barrels.map((o) => ({ ...o })),
      feed: this.feed,
      players: [...this.people.values()].filter(
        (p) => p === me || (!p.dead && clearPath(me, p)),
      ),
      shots: this.traces.filter((t) => clearPath(me, t)),
      board: [...this.people.values()]
        .map(({ name, kills, streak }) => ({ name, kills, streak }))
        .sort((a, b) => b.kills - a.kills),
    };
  }
  tick(inputs: Map<string, Keys>) {
    this.time++;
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
      p.ack = k.seq;
      step(p, k);
      if (p.shield) p.shield--;
      if (p.cd) p.cd--;
      if (p.hit) p.hit--;
      if (k.slot !== p.slot) {
        p.slot = k.slot;
        p.reload = 0;
      }
      const [name, size, cd, damage, count, range] = guns[p.slot];
      if (p.reload && !--p.reload) p.mag[p.slot] = size;
      if (
        p.slot !== 3 &&
        !p.reload &&
        (k.reload || !p.mag[p.slot]) &&
        p.mag[p.slot] < size
      )
        p.reload = 31;
      if (!k.fire || p.cd || p.reload || p.roll > 46) continue;
      p.shield = 0;
      p.cd = cd;
      if (p.slot !== 3) p.mag[p.slot]--;
      for (let j = 0; j < count; j++) {
        const a =
            k.angle +
            (p.slot === 1 ? Math.sin(this.time * 2.7) * 0.043 : 0) +
            (j - (count - 1) / 2) * 0.072,
          dx = Math.cos(a),
          dz = Math.sin(a),
          end = { x: p.x, z: p.z };
        let hit = false,
          dealt = 0;
        for (let d = 0.09; d <= range; d += 0.09) {
          const next = { x: p.x + d * dx, z: p.z + d * dz };
          if (!free(next, 0) || !clearPath(end, next)) break;
          Object.assign(end, next);
          const prop = this.barrels.find((o) => o.hp && dist(o, end) < 0.39);
          if (prop) {
            prop.hp = Math.max(0, prop.hp - damage);
            if (!prop.hp) {
              prop.reset = 390;
              for (const victim of this.people.values()) {
                const radius = dist(prop, victim);
                if (radius < 1.95 && clearPath(prop, victim))
                  this.hurt(p, victim, Math.ceil(105 - 42 * radius), "Fass");
              }
            }
            break;
          }
          const t = [...this.people.values()].find(
            (o) =>
              o !== p && !o.dead && dist(o, end) < 0.43 && clearPath(end, o),
          );
          if (!t) continue;
          if (t.shield) break;
          hit = true;
          dealt = Math.min(t.hp, damage);
          this.hurt(p, t, damage, name);
          if (p.slot === 3)
            for (let l = 0; l < 9; l++) Object.assign(t, walk(t, dx, dz, 0.24));

          break;
        }
        this.traces.push({
          x: p.x,
          z: p.z,
          end,
          life: 5,
          hit,
          owner: p.id,
          slot: p.slot,
          tick: this.time,
          damage: dealt,
        });
      }
    }
  }
}
export type Frame = ReturnType<Arena["view"]>;
