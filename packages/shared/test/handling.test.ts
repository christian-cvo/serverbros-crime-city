import { expect, it } from "vitest";
import {
  Arena,
  halfWidth,
  halfDepth,
  place,
  junctionZ,
  junctionX,
  controls,
  rest,
  solids,
  isBroken,
  parked,
  type Keys,
} from "../src/burger";
import { carContact, contact, insideCar, chassis } from "../src/handling";

function route(x: number, z: number, yaw = 0) {
  const a = new Arena(),
    p = a.join("driver", "D"),
    c = a.cars[0];
  Object.assign(c, { x, z, yaw, driver: p.id });
  Object.assign(p, { car: 0, driver: true, x, z });
  const tick = (k: Partial<Keys>) => {
    a.tick(new Map([[p.id, { ...rest, seq: a.time + 1, ...k }]]));
    if (
      solids.some(
        (o) => !isBroken(a, o.slot) && contact(c, o, o.w / 2, o.d / 2),
      ) ||
      a.cars.some((o) => o !== c && carContact(c, o)) ||
      a.objects.some(
        (o) => o.kind === "glass" && !o.timer && contact(c, o, 0.96, 0.1),
      )
    )
      throw Error(`Overlap at ${a.time}: ${c.x}, ${c.z}`);
    const u = Math.abs(Math.cos(c.yaw)),
      v = Math.abs(Math.sin(c.yaw));
    const { half, side, radius: r } = chassis;
    if (
      Math.abs(c.x) + (half - r) * u + (side - r) * v + r > halfWidth + 1e-6 ||
      Math.abs(c.z) + (side - r) * u + (half - r) * v + r > halfDepth + 1e-6
    )
      throw Error("Crossed city limits");
    if (p.x !== c.x || p.z !== c.z) throw Error("Driver left behind");
  };
  return { a, p, c, tick };
}

it.each([
  [-18, 1, -6],
  [13, -1, 3],
])(
  "glances off the house corner from x=%i even without steering",
  (x, gas, goal) => {
    const { tick, c } = route(x, place(0, -11.25).z);
    for (let t = 0; t < 51; t++) tick({ gas });
    expect((c.x - goal) * gas).toBeGreaterThan(0);
    expect(c.z).toBeLessThan(place(0, -11.37).z);
    expect(c.speed * gas).toBeGreaterThan(0.21);
  },
);
it("keeps tangential speed on a diagonal scrape, but never clips the facade", () => {
  const { c, tick } = route(-16, place(0, -12.7).z, 0.28);
  for (let t = 0; t < 37; t++) tick({ gas: 1 });
  expect(c.x).toBeGreaterThan(-7);
  expect(c.vx).toBeGreaterThan(0.3);
  expect(Math.abs(c.vz)).toBeLessThan(0.001);
});
it.each([-1, 1])(
  "stops at a head-on impact then turns away under power (%i)",
  (steer) => {
    const { c, tick } = route(-4, place(0, -14).z, Math.PI / 2);
    const hits = new Set<number>();
    for (let t = 0; t < 55; t++) {
      tick({ gas: 1 });
      if (c.bumpAt > 0) hits.add(c.bumpAt);
    }
    expect(c.z).toBeCloseTo(place(0, -12.425).z, 3);
    expect(c.speed).toBeCloseTo(0);
    expect(hits.size).toBe(1);
    for (let t = 0; t < 38; t++) tick({ gas: 1, steer });
    expect((-4 - c.x) * steer).toBeGreaterThan(3);
  },
);
it("slides along the edge of town and turns back into the map", () => {
  const { c, tick } = route(2, 2 - halfDepth, -0.3);
  for (let t = 0; t < 32; t++) tick({ gas: 1 });
  expect(c.x).toBeGreaterThan(9);
  expect(c.z).toBeLessThan(1.9 - halfDepth);
  for (let t = 0; t < 17; t++) tick({ gas: 1, steer: 1 });
  expect(c.z).toBeGreaterThan(2.2 - halfDepth);
});
it("cannot tunnel through a thin pane or a parked chassis; can back out", () => {
  const { c, tick, a } = route(2.04, place(0, 29).z, -Math.PI / 2);
  for (let i = 0; i < 42; i++) tick({ gas: 1 });
  expect(c.z).toBeGreaterThanOrEqual(place(0, 27.025).z);
  expect(c.z).toBeLessThan(place(0, 27.08).z);
  for (let i = 0; i < 13; i++) tick({ gas: -1 });
  expect(c.z).toBeGreaterThan(place(0, 28).z);
  Object.assign(c, {
    x: a.cars[2].x - 8,
    z: a.cars[2].z,
    yaw: 0,
    vx: 0,
    vz: 0,
    speed: 0,
  });
  for (let i = 0; i < 36; i++) tick({ gas: 1 });
  expect(c.x).toBeCloseTo(a.cars[2].x - 3.85, 3);
});
it("does not pin or kill a protected pedestrian and keeps both seats together", () => {
  const { c, tick, a } = route(-12, -junctionZ),
    q = a.join("q", "Q"),
    r = a.join("r", "R");
  Object.assign(q, { x: -5, z: -junctionZ, shield: 65 });
  Object.assign(r, { x: -12, z: -junctionZ + 1.4 });
  a.boardCar(r);
  for (let i = 0; i < 39; i++) tick({ gas: 1 });
  expect(q.hp).toBe(100);
  expect(insideCar(q, c, 0.34)).toBe(false);
  expect(c.x).toBeLessThan(-7);
  expect(r.car).toBe(0);
  expect(r.x).toBe(c.x);
  expect(r.z).toBe(c.z);
});
it("replicates horn, steer, braking and skid only for visible cars, never accepts forged telemetry", () => {
  const { a, p, c, tick } = route(5, -junctionZ),
    q = a.join("B", "B");
  Object.assign(q, { x: 6, z: 0 });
  for (let i = 0; i < 18; i++) tick({ gas: 1 });
  tick({ gas: 1, steer: 1, roll: true, tap: true });
  tick({ gas: 1, steer: 1, roll: true, tap: true });
  const own = a.view(p.id).cars[0],
    hidden = a.view(q.id).cars[0];
  expect(own.hornAt).toBe(19);
  expect(own.brake).toBe(true);
  expect(own.skid).toBeGreaterThan(0.3);
  expect(own.travel).toBeGreaterThan(0.2);
  expect(hidden.hp).toBe(0);
  expect(hidden).toMatchObject(parked);
  expect(controls.safeParse({ ...rest, skid: 1 }).success).toBe(false);
  c.reset = 1;
  c.hp = 0;
  a.leave(p);
  p.x = 0;
  p.z = 1;
  a.tick(new Map());
  expect(c).toMatchObject(parked);
});
it("keeps every chassis clear during seeded full-throttle turns, drifts and reversals", () => {
  let seed = 98767;
  const pick = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (const [x, z] of [
    [-13, 0],
    [10, junctionZ],
    [-junctionX, -junctionZ],
    [junctionX, 0],
  ]) {
    const { tick } = route(x, z);
    for (let n = 0; n < 115; n++) {
      const steer = Math.round(pick() * 2) - 1,
        gas = pick() > 0.23 ? 1 : -1,
        roll = pick() > 0.7;
      for (let i = 0; i < 17; i++) tick({ steer, gas, roll });
    }
  }
});
it("starts once on boarding, a held packet cannot spam the horn and a passenger cannot steer", () => {
  const a = new Arena(),
    p = a.join("one", "D"),
    q = a.join("two", "P"),
    c = a.cars[0];
  Object.assign(p, { x: c.x, z: c.z - 1.42 });
  Object.assign(q, { x: c.x, z: c.z + 1.42 });
  a.tick(
    new Map([
      [p.id, { ...rest, use: true, seq: 1 }],
      [q.id, { ...rest, use: true, seq: 1 }],
    ]),
  );
  expect(a.view(q.id).cars[0].startAt).toBe(1);
  for (let i = 0; i < 20; i++)
    a.tick(
      new Map([
        [p.id, { ...rest, tap: true, seq: 2 }],
        [q.id, { ...rest, steer: 1, gas: 1, seq: i + 2 }],
      ]),
    );
  expect(c.hornAt).toBe(2);
  expect(c.startAt).toBe(1);
  expect(c.steer).toBe(0);
  expect(c.speed).toBe(0);
  expect(p.mag[0]).toBe(12);
});
