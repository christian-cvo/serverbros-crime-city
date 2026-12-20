import {
  clearPath,
  dist,
  stand,
  walk,
  type Actor,
  type Arena,
  type Point,
} from "./burger.js";

// Only these public pose fields travel over the wire. Targets and search
// directions stay server-side, including when a player disappears behind cover.
export const zombieHp = 52;
export const zombieRise = 24,
  zombieWindup = 15,
  zombieFall = 33;
export type Zombie = Point & {
  id: number;
  variant: number;
  angle: number;
  stride: number;
  hp: number;
  rise: number;
  wind: number;
  cooldown: number;
  hit: number;
  dead: number;
};
type Mind = {
  locked?: Actor;
  wander: number;
  turnAt: number;
  lost: number;
  side: number;
};
const edible = (p: Actor) =>
  !p.dead && !p.shield && p.car < 0 && !p.air && p.roll <= 46;
function vacant(a: Arena, pos: Point) {
  return (
    stand(pos, a) &&
    !a.barrels.some((b) => b.hp && dist(b, pos) < 0.71) &&
    !a.objects.some(
      (o) =>
        !o.timer &&
        (o.kind === "bin" || o.kind === "hydrant") &&
        dist(o, pos) < 0.68,
    )
  );
}
// Check the walkable corridor as well as solid walls: clearPath alone treats
// intact glass as transparent. Short probes also protect the bite animation.
function reachable(a: Arena, from: Point, to: Point) {
  if (!clearPath(from, to, a)) return false;
  const n = Math.max(2, Math.ceil(dist(from, to) / 0.52));
  for (let i = 1; i < n; i++)
    if (
      !vacant(a, {
        x: from.x + ((to.x - from.x) * i) / n,
        z: from.z + ((to.z - from.z) * i) / n,
      })
    )
      return false;
  return true;
}
export class Infestation {
  readonly members: Zombie[] = [];
  private minds = new WeakMap<Zombie, Mind>();
  private serial = 0;
  private next: number;
  constructor(
    private readonly random: () => number,
    enabled: boolean,
  ) {
    this.next = enabled ? 135 + Math.floor(random() * 60) : Infinity;
  }

  private spawn(a: Arena, players: Actor[]) {
    const hosts = players.filter((p) => !p.dead && p.car < 0 && !p.air);
    if (!hosts.length) return false;
    for (let i = 0; i < 24; i++) {
      const p = hosts[Math.floor(this.random() * hosts.length)];
      const angle = this.random() * Math.PI * 2,
        radius = 9 + this.random() * 4;
      const pos = {
        x: p.x - radius * Math.cos(angle),
        z: p.z - radius * Math.sin(angle),
      };
      if (
        players.some((o) => !o.dead && dist(o, pos) < 9) ||
        this.members.some((o) => dist(o, pos) < 3.5) ||
        !vacant(a, pos) ||
        a.objects.some((o) => !o.timer && dist(o, pos) < 1) ||
        !reachable(a, pos, p)
      )
        continue;
      const z = {
        ...pos,
        id: ++this.serial,
        variant: Math.floor(this.random() * 3),
        angle,
        stride: 0,
        hp: zombieHp,
        wind: 0,
        hit: 0,
        cooldown: 0,
        dead: 0,
        rise: zombieRise,
      };
      this.members.push(z);
      this.minds.set(z, {
        wander: angle,
        turnAt: 0,
        lost: 0,
        side: this.random() < 0.5 ? -1 : 1,
      });
      return true;
    }
    return false;
  }
  tick(a: Arena) {
    if (!a.people.size) return;
    const players = [...a.people.values()];
    for (let i = this.members.length - 1; i >= 0; i--) {
      const z = this.members[i],
        mind = this.minds.get(z)!;
      if (z.dead) {
        if (!--z.dead) this.members.splice(i, 1);
        continue;
      }
      if (z.rise) {
        --z.rise;
        continue;
      }
      if (z.cooldown) --z.cooldown;
      if (z.hit) {
        --z.hit;
        mind.locked = undefined;
        continue;
      }
      if (z.wind) {
        const victim = mind.locked;
        if (
          !victim ||
          a.people.get(victim.id) !== victim ||
          !edible(victim) ||
          dist(z, victim) > 1.24 ||
          !reachable(a, z, victim)
        ) {
          z.wind = 0;
          z.cooldown = 25;
          mind.locked = undefined;
        } else if (!--z.wind) {
          a.hurt(undefined, victim, 12, "Biss");
          z.cooldown = 48;
          mind.locked = undefined;
        }
        continue;
      }
      let target: Actor | undefined,
        best = Infinity;
      for (const p of players) {
        if (!edible(p)) continue;
        const d = dist(z, p);
        const loud =
          p.firedSlot >= 0 && p.firedSlot < 3 && a.time - p.firedAt < 60;
        if (d < best && d < (loud ? 21 : 15) && clearPath(z, p, a)) {
          best = d;
          target = p;
        }
      }
      if (target) {
        mind.lost = 0;
        z.angle = Math.atan2(target.z - z.z, target.x - z.x);
        if (best < 1.04 && reachable(a, z, target)) {
          if (!z.cooldown) {
            mind.locked = target;
            z.wind = zombieWindup;
          }
          continue;
        }
      } else {
        if (
          ++mind.lost > 600 &&
          players.every((p) => p.dead || dist(z, p) > 23 || !clearPath(z, p, a))
        ) {
          this.members.splice(i, 1);
          continue;
        }
        if (a.time >= mind.turnAt) {
          mind.wander = z.angle + (this.random() - 0.5) * Math.PI;
          mind.turnAt = a.time + 60 + Math.floor(this.random() * 65);
        }
        z.angle = mind.wander;
      }
      const pace =
        ((target ? 1.83 + z.variant * 0.14 : 0.72) *
          (1 + 0.13 * Math.cos(z.stride))) /
        30;
      // Slide or skirt parked cars, bins and other walkers instead of stacking.
      for (const arc of [0, 1.04, -1.04, 1.61, -1.61]) {
        const heading = z.angle + arc * mind.side;
        const step = walk(z, Math.cos(heading), Math.sin(heading), pace, a);
        const d = dist(z, step);
        if (
          d < pace * 0.45 ||
          !vacant(a, step) ||
          this.members.some(
            (o) =>
              o !== z &&
              !o.dead &&
              dist(step, o) < 0.72 &&
              dist(step, o) <= dist(z, o),
          )
        )
          continue;
        z.stride += d * 4.25;
        z.x = step.x;
        z.z = step.z;
        if (!target && arc) mind.wander = heading;
        break;
      }
    }
    if (
      a.time >= this.next &&
      this.members.length < Math.min(5, 2 + players.length)
    ) {
      this.next =
        a.time +
        (this.spawn(a, players) ? 240 + Math.floor(this.random() * 181) : 45);
    }
  }
}
