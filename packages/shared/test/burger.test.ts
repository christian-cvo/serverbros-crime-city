import { it, expect } from "vitest";
import {
  Arena,
  place,
  kerbZ,
  innerStalls,
  clearPath,
  walk,
  rest,
  solids,
  free,
  stand,
  stores,
  districts,
  district,
  controls,
} from "../src/burger";
it("cars block shots and movement, not an open lane", () => {
  expect(
    clearPath(
      { x: innerStalls[1], z: -kerbZ - 2 },
      { x: innerStalls[1], z: 0 },
    ),
  ).toBe(false);
  expect(clearPath({ x: -3, z: 0 }, { x: 3, z: 0 })).toBe(true);
  let p = { x: innerStalls[1], z: 0 };
  for (let i = 0; i < 80; i++) p = walk(p, 0, -1, 0.3);
  expect(p.z).toBeGreaterThan(-kerbZ + 0.875);
  expect(p.z).toBeLessThan(-kerbZ + 1.52);
  expect(free(p)).toBe(true);
  expect(solids.length).toBeGreaterThan(5);
});
it("kills, protects respawn and filters hidden players", () => {
  const a = new Arena(),
    p = a.join("x", "A"),
    q = a.join("y", "B");
  Object.assign(p, { x: -3, z: 0, shield: 0 });
  Object.assign(q, { x: 3, z: 0, shield: 0 });
  for (let i = 0; i < 35; i++)
    a.tick(new Map([["x", { ...rest, fire: true }]]));
  expect(p.kills).toBe(1);
  expect(q.hp).toBe(0);
  for (let i = 0; i < 90; i++) a.tick(new Map());
  expect(q.hp).toBe(100);
  expect(q.shield).toBeGreaterThan(0);
  Object.assign(p, { x: innerStalls[1], z: -kerbZ - 2 });
  Object.assign(q, { x: innerStalls[1], z: 0 });
  expect(a.view("x").players.length).toBe(1);
});
it("a barrel ruptures once, hurts nearby actors and resets", () => {
  const a = new Arena({ zombies: false }),
    p = a.join("A", "A"),
    q = a.join("B", "B");
  const b = a.barrels[0];
  Object.assign(p, { x: b.x - 2, z: b.z, shield: 0 });
  Object.assign(q, { x: b.x, z: b.z + 1, shield: 0 });
  for (let i = 0; i < 9; i++) a.tick(new Map([["A", { ...rest, fire: true }]]));
  expect(a.view("A").barrels[0].hp).toBe(0);
  expect(q.hp).toBeLessThan(100);
  expect(p.hp).toBe(100);
  const hp = q.hp;
  for (let i = 0; i < 410; i++) a.tick(new Map());
  expect(q.hp).toBe(hp);
  expect(a.view("A").barrels[0].hp).toBe(50);
});
it("seats, driver throttle, passenger shots, exit and destruction", () => {
  const a = new Arena(),
    p = a.join("a", "driver"),
    q = a.join("b", "passenger"),
    c = a.cars[0];
  Object.assign(p, { x: c.x, z: c.z + 1 });
  Object.assign(q, { x: c.x, z: c.z - 1 });
  const x = c.x;
  a.tick(
    new Map([
      ["a", { ...rest, use: true }],
      ["b", { ...rest, use: true }],
    ]),
  );
  expect(c.driver).toBe("a");
  expect(c.rider).toBe("b");
  for (let i = 0; i < 10; i++)
    a.tick(
      new Map([
        ["a", { ...rest, gas: 1, fire: true }],
        ["b", { ...rest, fire: true }],
      ]),
    );
  expect(c.x).toBeGreaterThan(x);
  expect(q.mag[0]).toBeLessThan(12);
  expect(p.mag[0]).toBe(12);
  a.tick(new Map([["b", { ...rest, use: true }]]));
  expect(q.car).toBe(-1);
  expect(free(q)).toBe(true);
  Object.assign(q, { x: c.x + 5, z: c.z });
  c.speed = 0;
  c.hp = 10;
  for (let i = 0; i < 7; i++) a.tick(new Map());
  a.tick(new Map([["b", { ...rest, fire: true, angle: Math.PI }]]));
  expect(c.hp).toBe(0);
  expect(p.car).toBe(-1);
});
it("fires only after reload, cancels cleanly on switch", () => {
  const a = new Arena(),
    p = a.join("a", "A");
  p.mag[0] = 4;
  const tick = (keys: Partial<typeof rest>) =>
    a.tick(new Map([["a", { ...rest, ...keys }]]));
  tick({ reload: true });
  expect(p.reload).toBeGreaterThan(0);
  tick({ fire: true });
  expect(p.mag[0]).toBe(4);
  tick({ slot: 2 });
  expect(p.reload).toBe(0);
  tick({ reload: true });
  for (let j = 0; j < 45; j++) tick({});
  expect(p.mag[0]).toBe(12);
});
it("station chain, glass, burger, bounce and bounty", () => {
  const a = new Arena(),
    p = a.join("a", "A"),
    q = a.join("b", "B");
  Object.assign(p, { ...place(-33, 22), shield: 0 });
  for (let i = 0; i < 9; i++) a.tick(new Map([["a", { ...rest, fire: true }]]));
  expect(a.barrels.slice(4, 7).every((o) => !o.hp)).toBe(true);
  Object.assign(p, place(2, 24));
  a.tick(new Map([["a", { ...rest, fire: true, angle: Math.PI / 2 }]]));
  for (let i = 0; i < 8; i++)
    a.tick(new Map([["a", { ...rest, fire: true, angle: Math.PI / 2 }]]));
  expect(a.objects.some((o) => o.kind === "glass" && o.timer)).toBe(true);
  Object.assign(p, { ...place(-2, -3.8), hp: 30 });
  a.tick(new Map());
  expect(p.hp).toBeGreaterThan(30);
  Object.assign(p, place(0, -23));
  a.tick(new Map());
  expect(p.air).toBeGreaterThan(0);
  q.shield = 0;
  q.streak = 5;
  a.hurt(p, q, 100, "test");
  expect(p.bonus).toBeGreaterThan(0);
});
it("loads only missing shells, keeps inserted rounds on switch and auto-loads empty magazines", () => {
  const a = new Arena(),
    p = a.join("A", "A");
  p.mag[2] = 2;
  const tick = (v: Partial<typeof rest> = {}) =>
    a.tick(new Map([["A", { ...rest, slot: 2, ...v }]]));
  tick({ reload: true });
  const three = p.reload;
  for (let t = 0; t < 17; t++) tick({ fire: true });
  expect(p.mag[2]).toBe(3);
  expect(a.traces).toHaveLength(0);
  tick({ slot: 1 });
  expect(p.reload).toBe(0);
  expect(p.mag[2]).toBe(3);
  tick({ reload: true });
  expect(p.reload).toBeLessThan(three);
  const two = p.reload;
  for (let t = 0; t < two; t++) tick();
  expect(p.mag[2]).toBe(5);
  expect(p.reload).toBe(0);
  p.mag[1] = 0;
  tick({ slot: 1 });
  expect(p.loading).toBe(42);
  for (let t = 0; t < 42; t++) tick({ slot: 1 });
  expect(p.mag[1]).toBe(30);
  tick({ slot: 3, reload: true });
  expect(p.reload).toBe(0);
});
it("glass and the full car body block prediction and authoritative movement", () => {
  const a = new Arena(),
    p = a.join("A", "A");
  Object.assign(p, place(2, 23.6));
  const go = () => a.tick(new Map([["A", { ...rest, z: 1 }]]));
  for (let i = 0; i < 20; i++) go();
  expect(p.z).toBeLessThan(stores[2].z + 3);
  a.tick(new Map([["A", { ...rest, angle: Math.PI / 2, fire: true }]]));
  for (let i = 0; i < 15; i++) go();
  expect(p.z).toBeGreaterThan(stores[2].z + 3);
  const car = a.cars[0];
  Object.assign(p, { x: car.x + 4, z: car.z });
  for (let i = 0; i < 32; i++) a.tick(new Map([["A", { ...rest, x: -1 }]]));
  expect(p.x).toBeGreaterThan(car.x + 1.925);
  expect(p.x).toBeLessThan(car.x + 2.42);
});
it("only reachable objects, hydrant launches, bin moves, pickups equip", () => {
  const a = new Arena(),
    p = a.join("A", "A");
  for (const o of [...a.objects, ...a.barrels, ...a.cars])
    expect(free(o), JSON.stringify(o)).toBe(true);
  const at = (kind: string) => a.objects.find((x) => x.kind === kind)!;
  const h = at("hydrant");
  Object.assign(p, { x: h.x, z: h.z + 0.65 });
  a.tick(new Map([["A", { ...rest, fire: true, angle: -Math.PI / 2 }]]));
  a.tick(new Map());
  expect(h.timer).toBeGreaterThan(0);
  expect(p.air).toBeGreaterThan(0);
  const bin = at("bin"),
    x = bin.x;
  Object.assign(p, { x: bin.x - 1, z: bin.z, air: 0, cd: 0 });
  a.tick(new Map([[p.id, { ...rest, fire: true }]]));
  a.tick(new Map());
  expect(bin.x).toBeGreaterThan(x);
  const o = at("smg");
  Object.assign(p, { x: o.x, z: o.z, air: 0 });
  p.mag[1] = 1;
  a.tick(new Map());
  expect(p.pick).toBe(1);
  expect(p.mag[1]).toBe(30);
  expect(o.timer).toBeGreaterThan(0);
});
it("drifting, run-over, car destruction and occupied vehicle visibility", () => {
  const a = new Arena(),
    p = a.join("A", "A"),
    q = a.join("B", "B"),
    c = a.cars[2];
  Object.assign(p, { x: c.x, z: c.z + 1.6 });
  p.mag[0] = 4;
  Object.assign(q, { x: c.x + 6, z: c.z, shield: 0 });
  a.tick(new Map([["A", { ...rest, use: true, reload: true }]]));
  expect(p.driver).toBe(true);
  expect(p.reload).toBe(0);
  for (let i = 0; i < 22; i++) a.tick(new Map([["A", { ...rest, gas: 1 }]]));
  expect(q.dead).toBeGreaterThan(0);
  expect(p.kills).toBe(1);
  for (let i = 0; i < 3; i++)
    a.tick(new Map([["A", { ...rest, roll: true, gas: 1, steer: 1 }]]));
  expect(c.yaw).toBeGreaterThan(0);
  expect(c.vz).toBeLessThan(c.speed * Math.sin(c.yaw));
  Object.assign(q, { x: 6, z: 0 });
  expect(clearPath(q, c)).toBe(false);
  expect(a.view("B").cars[2].hp).toBe(0);
  expect(a.view("A").cars[2].driver).toBe(true);
});
it("connects all nine districts and shortcuts to the spawn without crossing a wall", () => {
  const a = new Arena();
  const pending = [[0, 0]],
    seen = new Set<string>(),
    reached = new Set<string>();
  const pickup = new Set(a.objects.filter((o) => o.kind !== "glass"));
  for (const [x, z] of pending) {
    const key = `${x},${z}`;
    const pos = { x, z };
    if (seen.has(key) || !stand(pos, a)) continue;
    seen.add(key);
    reached.add(district(x, z));
    for (const p of pickup)
      if (Math.hypot(p.x - x, p.z - z) < 0.7) pickup.delete(p);
    for (const n of [-0.5, 0.5]) pending.push([x + n, z], [x, z + n]);
  }
  expect([...reached].sort()).toEqual([...districts].sort());
  expect(pickup.size).toBe(0);
  for (const { x, z } of stores) {
    for (let i = -8; i <= 8; i++) {
      expect(stand({ x, z: z + i / 2 }, a)).toBe(true);
      expect(seen.has(`${Math.round(x * 2) / 2},${z + i / 2}`)).toBe(true);
    }
  }
});
it("blocks impossible inputs; interrupted reload ends on death and respawn restores the chosen skin", () => {
  const a = new Arena(),
    p = a.join("a", "A"),
    q = a.join("b", "B");
  expect(controls.safeParse({ ...rest, gas: 1.1 }).success).toBe(false);
  expect(controls.safeParse({ ...rest, hp: 500 }).success).toBe(false);
  p.skin = "lpc_nova";
  p.mag[1] = 0;
  p.shield = 0;
  a.tick(new Map([["a", { ...rest, slot: 1 }]]));
  expect(p.reload).toBe(42);
  a.hurt(q, p, 125, "test");
  expect(p.reload).toBe(0);
  expect(p.dead).toBe(90);
  for (let n = 0; n < 90; n++) a.tick(new Map());
  expect(p.skin).toBe("lpc_nova");
  expect(p.mag[1]).toBe(30);
  expect(p.hp).toBe(100);
});
it("does not close a broken window on an actor or respawn a car on them", () => {
  const a = new Arena(),
    p = a.join("a", "A"),
    o = a.objects.find((o) => o.kind === "glass")!,
    c = a.cars[0];
  o.timer = 1;
  Object.assign(p, { x: o.x, z: o.z });
  a.tick(new Map());
  expect(o.timer).toBeGreaterThan(0);
  c.reset = 1;
  c.hp = 0;
  Object.assign(p, { x: c.x, z: c.z });
  a.tick(new Map());
  expect(c.hp).toBe(0);
  Object.assign(p, { x: 0, z: 0 });
  for (let i = 0; i < 16; i++) a.tick(new Map());
  expect(o.timer).toBe(0);
  expect(c.hp).toBe(145);
});
