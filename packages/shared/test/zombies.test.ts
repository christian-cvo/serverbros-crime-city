import { it, expect } from "vitest";
import {
  Arena,
  rest,
  dist,
  stand,
  clearPath,
  zombieHp,
  zombieWindup,
  zombieFall,
  zombieRise,
  fixtures,
  repairTicks,
  type Keys,
} from "../src/burger";

function session(seed = 3, duo = false) {
  const a = new Arena({
    random: () =>
      (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296,
  });
  const p = a.join("p", "Nova");
  if (duo) a.join("q", "Milo");
  function go(n = 1, k: Partial<Keys> = {}) {
    for (let i = 0; i < n; i++)
      a.tick(new Map([[p.id, { ...rest, ...k, seq: a.time + 1 }]]));
  }
  go(134);
  expect(a.zombies).toHaveLength(0);
  for (let i = 0; i < 200 && !a.zombies.length; i++) go();
  expect(a.zombies).toHaveLength(1);
  const z = a.zombies[0];
  return { a, p, z, go };
}
function alley(duo = false) {
  const ctx = session(8, duo);
  Object.assign(ctx.z, { x: -2.1, z: 0, rise: 0 });
  return ctx;
}
it("schedules scattered, safe street encounters, shared by both observers without AI state", () => {
  const times = new Set(),
    variants = new Set(),
    positions = new Set();
  for (let i = 1; i <= 16; i++) {
    const { a, z, go } = session(3817 * i, true);
    expect(stand(z, a)).toBe(true);
    expect(z.rise).toBe(zombieRise);
    expect(a.objects.every((o) => dist(o, z) >= 1)).toBe(true);
    for (const p of a.people.values())
      expect(dist(z, p)).toBeGreaterThanOrEqual(9);
    times.add(a.time);
    variants.add(z.variant);
    positions.add(z.x);
    const f = a.view("p"),
      g = a.view("q");
    if (f.zombies.length && g.zombies.length)
      expect(f.zombies).toEqual(g.zombies);
    const observed = f.zombies[0] ?? g.zombies[0];
    expect(Object.keys(observed).sort()).toEqual(
      "x z angle stride hp dead hit cooldown wind rise id variant"
        .split(" ")
        .sort(),
    );
    expect(f.board).toHaveLength(2);
    go(zombieRise);
    expect(z.rise).toBe(0);
    expect(observed.rise).toBe(zombieRise);
  }
  expect(times.size).toBeGreaterThan(3);
  expect(variants.size).toBe(3);
  expect(positions.size).toBe(16);
});
it("walks towards a visible player, gives warning and pauses after a bite", () => {
  const { p, z, go } = session();
  const start = dist(p, z);
  go(zombieRise + 32);
  expect(dist(p, z)).toBeLessThan(start);
  for (let i = 0; i < 300 && !z.wind; i++) go();
  expect(z.wind).toBe(zombieWindup);
  go(zombieWindup - 1);
  expect(p.hp).toBe(100);
  go();
  expect(p.hp).toBe(88);
  go(45);
  expect(p.hp).toBe(88);
});
it("lets players dodge or interrupt the bite and never bites into vehicles or spawn shields", () => {
  for (const escape of [
    "roll",
    "run",
    "air",
    "car",
    "shield",
    "hit",
    "disconnect",
  ]) {
    const { p, z, go, a } = alley();
    go();
    expect(z.wind).toBe(zombieWindup);
    if (escape === "disconnect") a.people.delete(p.id);
    if (escape === "air") p.air = 18;
    if (escape === "shield") p.shield = 40;
    if (escape === "car") {
      p.car = 0;
      a.cars[0].rider = p.id;
    }
    go(zombieWindup, {
      roll: escape === "roll",
      x: escape === "run" || escape === "roll" ? -1 : 0,
      fire: escape === "hit",
    });
    expect(p.hp, escape).toBe(100);
  }
});
it("attributes a lethal bite to the street, then respawns without PvP credit", () => {
  const { p, go, a } = alley(true);
  p.hp = 10;
  p.streak = 3;
  go(zombieWindup + 1);
  expect(p.dead).toBe(90);
  expect(a.feed).toContain("Zombie  ›  Biss");
  expect(
    a.view("p").board.every((b) => !b.kills && !b.streak && !b.bonus),
  ).toBe(true);
  go(90);
  expect(p.hp).toBe(100);
  expect(p.shield).toBeGreaterThan(0);
});
it("hits the nearest walker once per pellet, never charges kills, never shoots through", () => {
  for (const slot of [0, 1, 2, 3]) {
    const { a, z, p, go } = alley(true);
    const q = a.people.get("q")!;
    for (let i = 0; i < 16 && z.hp; i++) go(1, { slot, fire: true });
    expect(q.hp).toBe(100);
    expect(z.hp).toBe(0);
    expect(p.bonus).toBe(25);
    expect(p.kills + p.streak).toBe(0);
    expect(
      a.traces.filter((t) => t.kill && t.impact === "zombie"),
    ).toHaveLength(1);
    expect(a.view("p").receipt?.text).toBe("+25 · Zombie");
    expect(a.view("q").receipt).toBeUndefined();
    go(zombieFall);
    expect(a.zombies).toHaveLength(0);
  }
});
it("respects intact panes for bites and fire, holds repairs while occupied", () => {
  const { a, z, p, go } = alley();
  const pane = a.objects.find((o) => o.kind === "glass")!;
  Object.assign(pane, { x: -2.53, z: 0 });
  Object.assign(p, { x: pane.x, z: -0.49 });
  Object.assign(z, { x: pane.x, z: 0.49 });
  expect(stand(z, a)).toBe(true);
  go();
  expect(z.wind).toBe(0);
  go(1, { fire: true, angle: Math.PI / 2 });
  expect(pane.timer).toBeGreaterThan(0);
  expect(z.hp).toBe(zombieHp);
  Object.assign(z, { x: pane.x, z: 0 });
  pane.timer = 1;
  a.updateObjects();
  expect(pane.timer).toBeGreaterThan(0);
  const bench = fixtures.find((o) => o.kind === "bench")!;
  a.damage[bench.slot] = { hp: 0, at: 1, used: 0 };
  a.time = repairTicks(bench.kind) + 1;
  Object.assign(z, { x: bench.x, z: bench.z });
  a.updateObjects();
  expect(a.damage[bench.slot]?.hp).toBe(0);
  z.x = 0;
  z.z = 0;
  a.updateObjects();
  expect(a.damage[bench.slot]).toBeUndefined();
});
it("hides walkers behind solid cover and blocks blast damage through it", () => {
  const { a, z, p } = alley();
  const box = fixtures.find((o) => o.kind === "bench")!;
  Object.assign(z, { x: box.x, z: box.z + box.d / 2 + 0.5 });
  Object.assign(p, { x: box.x, z: box.z - box.d / 2 - 0.5 });
  expect(clearPath(p, z, a)).toBe(false);
  expect(a.view("p").zombies).toHaveLength(0);
  a.blast(p, p, 4);
  expect(z.hp).toBe(zombieHp);
  a.blast(p, z, 3);
  expect(z.hp).toBe(0);
  expect(p.bonus).toBe(25);
});
it("resolves bumper contact at speed, without a PvP kill", () => {
  const { a, z, p, go } = alley();
  const c = a.cars[0];
  Object.assign(c, { x: -4, z: 0, yaw: 0, driver: p.id });
  Object.assign(p, { car: 0, driver: true });
  Object.assign(z, { x: 2, z: 0 });
  go(24, { gas: 1 });
  expect(z.hp).toBe(0);
  expect(p.bonus).toBe(25);
  expect(p.kills).toBe(0);
});
it("caps a solo encounter, cleans the body, and replenishes it with a new id", () => {
  const { a, p, z, go } = session();
  let peak = 0;
  for (let t = 0; t < 950; t++) {
    p.hp = 100;
    go();
    peak = Math.max(peak, a.zombies.length);
  }
  expect(peak).toBe(3);
  expect(a.zombies).toContain(z);
  a.blast(p, z, 2);
  go(zombieFall);
  expect(a.zombies.some((o) => o.id === z.id)).toBe(false);
  for (let t = 0; t < 550; t++) {
    p.hp = 100;
    go();
    peak = Math.max(peak, a.zombies.length);
  }
  expect(peak).toBe(3);
  expect(a.zombies.some((o) => o.id > 3)).toBe(true);
});
