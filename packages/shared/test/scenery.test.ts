import { it, expect } from "vitest";
import {
  Arena,
  place,
  solids,
  fixtures,
  district,
  districts,
  rest,
  clearPath,
  stand,
  step,
  supplyNear,
  isBroken,
  guns,
  repairTicks,
  restock,
  controls,
  type Keys,
  type Actor,
} from "../src/burger";

function setup() {
  // Isolate long repair and restock timers from random combat.
  const a = new Arena({ zombies: false }),
    p = a.join("p", "Alice"),
    q = a.join("q", "Bob");
  function tick(who: Actor, k: Partial<Keys> = {}, n = 1) {
    for (let j = 0; j < n; j++)
      a.tick(new Map([[who.id, { ...rest, seq: a.time + 1, ...k }]]));
  }
  return { a, p, q, tick };
}
const first = (kind: string) => fixtures.find((o) => o.kind === kind)!;
it("covers each district without overlapping existing colliders, with usable approaches on foot", () => {
  const { a, p } = setup();
  expect(new Set(fixtures.map((o) => district(o.x, o.z)))).toEqual(
    new Set(districts),
  );
  for (const o of fixtures) {
    expect(
      solids.filter(
        (b) =>
          Math.abs(o.x - b.x) < (o.w + b.w) / 2 &&
          Math.abs(o.z - b.z) < (o.d + b.d) / 2,
      ),
    ).toEqual([o]);
    if (!["soda", "fruit", "ammo", "atm"].includes(o.kind)) continue;
    expect(
      Array.from({ length: 36 }, (_, j) => ({
        ...p,
        x: o.x + 1.23 * Math.cos((j * Math.PI) / 18),
        z: o.z + 1.23 * Math.sin((j * Math.PI) / 18),
      })).some((t) => stand(t, a) && supplyNear(t, a) === o),
      `${o.kind} ${o.slot}`,
    ).toBe(true);
  }
});
it("opens one shared hole through a bench for movement, vision and fire; holds repair for people and rotated cars", () => {
  const { a, p, q, tick } = setup(),
    o = first("bench");
  Object.assign(p, { x: o.x, z: o.z - 1.6 });
  Object.assign(q, { x: o.x, z: o.z + 0.74, shield: 0 });
  const shoot = { fire: true, angle: Math.PI / 2 };
  expect(a.view(p.id).players).toHaveLength(1);
  tick(p, shoot);
  const old = a.view(p.id);
  expect(old.damage[o.slot]?.hp).toBe(26);
  expect(stand(o, old)).toBe(false);
  tick(p, shoot, 7);
  expect(isBroken(a, o.slot)).toBe(true);
  expect(stand(o, old)).toBe(false);
  expect(q.hp).toBe(100);
  expect(a.view(p.id).players).toHaveLength(2);
  const later = a.join("late", "New"),
    f = a.view(later.id);
  expect(f.damage).toEqual(a.view(p.id).damage);
  expect(clearPath(p, q, f)).toBe(true);
  tick(p, shoot, 7);
  expect(q.hp).toBe(74);
  const predicted = { ...p };
  for (let j = 0; j < 12; j++) step(predicted, { ...rest, z: 1 }, f);
  tick(p, { z: 1 }, 12);
  expect(p.z).toBeCloseTo(predicted.z);
  expect(Math.abs(p.z - o.z)).toBeLessThan(0.3);
  tick(p, {}, repairTicks(o.kind));
  expect(isBroken(a, o.slot)).toBe(true);
  Object.assign(p, { x: 0, z: 0 });
  Object.assign(a.cars[0], { x: o.x + 1, z: o.z + 0.98, yaw: Math.PI / 4 });
  tick(p);
  expect(isBroken(a, o.slot)).toBe(true);
  a.cars[0].x = -13;
  tick(p);
  expect(a.damage[o.slot]).toBeUndefined();
  expect(stand(o, a)).toBe(false);
});
it("a volley cannot break cover and hit a previously hidden player with the same shell", () => {
  const { a, p, q, tick } = setup(),
    o = first("barricade");
  Object.assign(p, { x: o.x, z: o.z + 1.7 });
  Object.assign(q, { x: o.x, z: o.z - 1.1, shield: 0 });
  tick(p, { slot: 2, angle: -Math.PI / 2, fire: true });
  expect(a.traces).toHaveLength(7);
  expect(a.traces.every((t) => t.impact === "wood")).toBe(true);
  expect(isBroken(a, o.slot)).toBe(true);
  expect(q.hp).toBe(100);
});
it("E uses one shared charge, expires, and cannot be held or spoofed", () => {
  const { a, p, q, tick } = setup(),
    o = first("soda");
  Object.assign(p, { x: o.x, z: o.z + 1, hp: 40 });
  Object.assign(q, { x: o.x + 0.2, z: o.z + 1, hp: 42 });
  expect(
    controls.safeParse({ ...rest, use: true, slotId: o.slot, bonus: 1 })
      .success,
  ).toBe(false);
  a.tick(new Map([p, q].map((t) => [t.id, { ...rest, use: true }])));
  expect([p.hp, q.hp]).toEqual([65, 42]);
  expect(p.boost).toBeGreaterThan(0);
  expect(a.view(q.id).receipt).toBeUndefined();
  expect(a.view(p.id).receipt?.text).toContain("Brause");
  tick(p, { use: true }, restock + 2);
  expect(p.boost).toBe(0);
  expect(p.hp).toBe(65);
  expect(a.damage[o.slot]).toBeUndefined();
  tick(q, { use: true });
  expect(q.hp).toBe(67);
});
it("respects glass and distance, leaves full supplies unused, handles healing and reloads", () => {
  const { a, p, tick } = setup(),
    o = first("ammo"),
    fruit = first("fruit");
  p.mag[1] = 7;
  tick(p, { use: true });
  expect(p.mag[1]).toBe(7);
  tick(p);
  Object.assign(p, { x: o.x, z: o.z - 1.2 });
  const pane = a.objects.find((t) => t.kind === "glass")!;
  Object.assign(pane, { x: p.x, z: p.z + 0.62 });
  tick(p, { use: true });
  expect(p.mag[1]).toBe(7);
  pane.timer = 200;
  tick(p);
  p.loading = p.reload = 22;
  tick(p, { use: true });
  expect(p.mag[1]).toBe(guns[1].size);
  expect(p.reload).toBe(0);
  Object.assign(p, { x: fruit.x, z: fruit.z - 1.1 });
  tick(p);
  tick(p, { use: true });
  expect(a.damage[fruit.slot]).toBeUndefined();
  p.hp = 45;
  tick(p);
  tick(p, { use: true });
  expect(p.hp).toBe(85);
});
it("a safe must be cracked before a single nearby player can collect the prize", () => {
  const { a, p, q, tick } = setup(),
    o = first("atm");
  Object.assign(p, { x: o.x, z: o.z + 1.43 });
  tick(p, { use: true });
  expect(p.bonus).toBe(0);
  tick(p, { fire: true, angle: -Math.PI / 2 }, 22);
  expect(isBroken(a, o.slot)).toBe(true);
  tick(q, { use: true });
  expect(q.bonus).toBe(0);
  tick(p);
  Object.assign(q, { x: o.x, z: o.z + 1 });
  a.tick(new Map([p, q].map((t) => [t.id, { ...rest, use: true }])));
  expect(p.bonus + q.bonus).toBe(100);
  tick(p);
  tick(q, { use: true });
  expect(p.bonus + q.bonus).toBe(100);
  tick(p, {}, repairTicks(o.kind));
  expect(a.damage[o.slot]).toBeUndefined();
});
it("blast chains smash nearby stock, and a fast bumper can break through a roadblock", () => {
  const { a, p, tick } = setup();
  Object.assign(p, place(-33, 22));
  tick(p, { fire: true }, 9);
  const pumpStock = fixtures.find(
    (o) => o.kind === "ammo" && o.x === place(-28.8, 23.64).x,
  )!;
  expect(isBroken(a, pumpStock.slot)).toBe(true);
  const o = first("barricade"),
    c = a.cars[0];
  Object.assign(c, { x: o.x, z: o.z + 4.6, yaw: -Math.PI / 2, driver: p.id });
  Object.assign(p, { driver: true, car: 0 });
  tick(p, { gas: 1 }, 30);
  expect(isBroken(a, o.slot)).toBe(true);
  expect(c.z).toBeLessThan(o.z);
});
