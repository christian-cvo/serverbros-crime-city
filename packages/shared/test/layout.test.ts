import { expect, it } from "vitest";
import {
  Arena,
  avenue,
  crossStreet,
  columns,
  rows,
  avenues,
  crossStreets,
  halfDepth,
  halfWidth,
  parking,
  bayLength,
  bayWidth,
  parkingBay,
  lots,
  pavementWidth,
  solids,
  stand,
  rest,
} from "../src/burger";
import { contact, carContact } from "../src/handling";

it("measures the widened asphalt between actual kerbs, exclusive of walks and setbacks", () => {
  expect(2 * halfWidth).toBeGreaterThan(78);
  expect(2 * halfDepth).toBeGreaterThan(64);
  expect(avenue).toBeCloseTo(7 * 1.5);
  expect(crossStreet).toBeCloseTo(5.5 * 1.5);
  for (const [i, z] of avenues.entries()) {
    const a = rows[i],
      b = rows[i + 1];
    expect(a.z + a.d / 2).toBeCloseTo(z - avenue / 2);
    expect(b.z - b.d / 2).toBeCloseTo(z + avenue / 2);
  }
  for (const [i, x] of crossStreets.entries()) {
    const a = columns[i],
      b = columns[i + 1];
    expect(a.x + a.w / 2).toBeCloseTo(x - crossStreet / 2);
    expect(b.x - b.w / 2).toBeCloseTo(x + crossStreet / 2);
  }
  for (const o of solids.filter((o) => o.kind !== "car"))
    expect(
      lots.some(
        (b) =>
          Math.abs(o.x - b.x) + o.w / 2 <= b.w / 2 - pavementWidth &&
          Math.abs(o.z - b.z) + o.d / 2 <= b.d / 2 - pavementWidth,
      ),
      JSON.stringify(o),
    ).toBe(true);
});

it("fits a full vehicle in every bay at once, with a continuous pedestrian path behind", () => {
  const city = new Arena();
  const full = parking.map((b) => ({
    ...b,
    hp: 145,
    yaw: b.vertical ? Math.PI / 2 : 0,
  }));
  expect(full).toHaveLength(92);
  for (const c of [
    ...city.cars,
    ...solids.filter((o) => o.kind === "car").map((o) => ({ ...o, yaw: 0 })),
  ]) {
    expect(parkingBay(c)).toBeDefined();
    expect(parkingBay({ ...c, yaw: Math.PI / 2 })).toBeUndefined();
  }
  for (const c of full) {
    const w = c.vertical ? bayWidth : bayLength,
      d = c.vertical ? bayLength : bayWidth;
    expect(parkingBay(c)).toBeDefined();
    expect(
      lots.some(
        (b) =>
          Math.abs(c.x - b.x) + w / 2 <= b.w / 2 &&
          Math.abs(c.z - b.z) + d / 2 <= b.d / 2,
      ),
    ).toBe(true);
    expect(full.some((o) => o !== c && carContact(c, o))).toBe(false);
    expect(
      solids.some((o) => o.kind !== "car" && contact(c, o, o.w / 2, o.d / 2)),
    ).toBe(false);
    expect(
      city.objects.some((o) => o.kind === "glass" && contact(c, o, 0.96, 0.1)),
    ).toBe(false);
  }
  const occupied = { cars: full, objects: city.objects };
  for (const b of lots)
    for (const q of [-1, 1]) {
      const dx = b.w / 2 - pavementWidth + 0.8,
        dz = b.d / 2 - pavementWidth + 0.8;
      for (let i = -dx; i <= dx; i += 0.25)
        if (!stand({ x: b.x + i, z: b.z + q * dz }, occupied))
          throw Error(`Walk blocked: ${b.x + i},${b.z + q * dz}`);
      for (let i = -dz; i <= dz; i += 0.25)
        if (!stand({ x: b.x + q * dx, z: b.z + i }, occupied))
          throw Error(`Walk blocked: ${b.x + q * dx},${b.z + i}`);
    }
});

it("drives both lanes of every street end to end, across the old map edges", () => {
  for (const vertical of [false, true])
    for (const axis of vertical ? crossStreets : avenues)
      for (const q of [-1, 1]) {
        const a = new Arena(),
          p = a.join("drive", "Pilot"),
          car = a.cars[0];
        const limit = vertical ? halfDepth : halfWidth;
        const line = axis + (q * (vertical ? -crossStreet : avenue)) / 4;
        car.x = vertical ? line : -q * (limit - 3);
        car.z = vertical ? -q * (limit - 3) : line;
        car.yaw = vertical ? (q * Math.PI) / 2 : q > 0 ? 0 : Math.PI;
        Object.assign(p, { car: 0, driver: true, x: car.x, z: car.z });
        car.driver = p.id;
        for (let i = 0; i < 320; i++)
          a.tick(new Map([[p.id, { ...rest, seq: i + 1, gas: 1 }]]));
        expect(q * (vertical ? car.z : car.x)).toBeCloseTo(limit - 1.925, 3);
        expect(vertical ? car.x : car.z).toBeCloseTo(line, 3);
        expect(p.hp).toBe(100);
      }
});
it("holds the parked car and releases both seats onto the walk in either direction", () => {
  for (const bay of parking) {
    if (solids.some((o) => o.kind === "car" && o.x === bay.x && o.z === bay.z))
      continue;
    const a = new Arena(),
      driver = a.join("D", "Driver"),
      passenger = a.join("P", "Passenger"),
      car = a.cars[0];
    a.cars.length = 1;
    Object.assign(car, {
      x: bay.x,
      z: bay.z,
      yaw: (bay.vertical ? Math.PI / 2 : 0) + (bay.inward > 0 ? 0 : Math.PI),
      vx: 0.007,
      speed: 0.007,
      driver: driver.id,
      rider: passenger.id,
    });
    driver.car = passenger.car = 0;
    driver.driver = true;
    a.leave(driver);
    a.leave(passenger);
    a.tick(new Map());
    expect([car.x, car.z]).toEqual([bay.x, bay.z]);
    for (const p of [driver, passenger]) {
      expect(p.car).toBe(-1);
      expect(stand(p, a)).toBe(true);
      expect(
        (bay.vertical ? p.x - bay.x : p.z - bay.z) * bay.inward,
      ).toBeGreaterThan(bayWidth / 2 + 0.34);
    }
    expect(
      Math.hypot(driver.x - passenger.x, driver.z - passenger.z),
    ).toBeGreaterThan(0.68);
  }
});
