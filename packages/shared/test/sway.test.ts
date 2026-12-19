import { expect, it } from "vitest";
import {
  Arena,
  halfWidth,
  rest,
  controls,
  step,
  aimAngle,
  guns,
  weaponSway,
  swayWidth,
  strideAt,
  spread,
  type Keys,
  type Trace,
} from "../src/burger";

function lane() {
  const a = new Arena(),
    p = a.join("p", "A");
  const tick = (input: Partial<Keys> = {}) => {
    a.tick(new Map([[p.id, { ...rest, ...input, seq: a.time + 1 }]]));
    return a.traces.filter((t) => t.tick === a.time);
  };
  return { a, p, tick };
}
const angle = (t: Trace) => Math.atan2(t.end.z - t.z, t.end.x - t.x);

it("sways around the original aim only while walking and firing, not from either alone", () => {
  const { p, tick } = lane();
  for (let n = 0; n < 10; n++) {
    tick({ x: 1 });
    expect(weaponSway(p)).toBe(0);
  }
  const point = { x: 7, z: 1 };
  const [shot] = tick({ x: 1, tap: true, aimPoint: point });
  const baseline = aimAngle(p, point, 0);
  expect(p.angle).toBe(baseline);
  expect(Math.abs(weaponSway(p))).toBeGreaterThan(0.01);
  expect(angle(shot)).toBeCloseTo(baseline + weaponSway(p), 8);
  for (let n = 0; n < 6; n++) tick({ x: 1 });
  expect(weaponSway(p)).toBe(0);
  const [still] = tick({ fire: true, angle: 0.3 });
  expect(angle(still)).toBeCloseTo(0.3, 8);
  expect(swayWidth(p)).toBe(0);
  tick({ x: 1 });
  expect(weaponSway(p)).toBe(0);
});
it("agrees with prediction, swings to both sides and does not change cadence or accumulate aim drift", () => {
  const { p, tick, a } = lane(),
    predicted = { ...p },
    angles: number[] = [];
  const input = { ...rest, x: 1, fire: true, angle: 0.2 };
  for (let i = 0; i < 36; i++) {
    const next = strideAt(p, 1);
    const [shot] = tick(input);
    step(predicted, input, a);
    expect(p.stride).toBeCloseTo(predicted.stride, 8);
    if (i > 12) expect(Math.sin(p.stride)).toBeCloseTo(Math.sin(next), 4);
    if (shot) {
      const delta = angle(shot) - input.angle;
      expect(delta).toBeCloseTo(weaponSway(p), 8);
      expect(Math.abs(delta)).toBeLessThan(0.04);
      angles.push(delta);
    }
    expect(p.angle).toBe(input.angle);
  }
  expect(Math.min(...angles)).toBeLessThan(-0.01);
  expect(Math.max(...angles)).toBeGreaterThan(0.01);
  expect(angles.length).toBe(6);
  expect(p.mag[0]).toBe(6);
});
it("uses distance after collision, not keys: blocked at a wall, sliding and normalised diagonal", () => {
  const wall = lane();
  Object.assign(wall.p, { x: halfWidth - 0.35, z: 0 });
  const [locked] = wall.tick({ x: 1, fire: true, run: true, angle: 0.7 });
  expect(wall.p.pace).toBe(0);
  expect(angle(locked)).toBeCloseTo(0.7, 7);
  for (let i = 0; i < 7; i++) wall.tick({ x: 1, z: 1, fire: true });
  expect(wall.p.pace).toBeGreaterThan(0);
  expect(wall.p.pace).toBeLessThan(0.8);
  expect(swayWidth(wall.p)).toBeGreaterThan(0);
  const diagonal = lane();
  for (let i = 0; i < 5; i++) diagonal.tick({ x: 1, z: 1, fire: true });
  expect(diagonal.p.pace).toBeCloseTo(1);
});
it("sprint increases the arc, focus steadies it, and all pellets share the same centre", () => {
  for (const slot of [0, 1, 2]) {
    const measure = (opts: Partial<Keys>) => {
      const { p, tick } = lane();
      for (let i = 0; i < 8; i++) tick({ x: 1, slot, ...opts });
      const rays = tick({ x: 1, slot, fire: true, ...opts });
      expect(rays).toHaveLength(guns[slot].pellets);
      expect(angle(rays[Math.floor(rays.length / 2)])).toBeCloseTo(
        weaponSway(p),
        8,
      );
      if (slot === 2)
        expect(angle(rays[6]) - angle(rays[0])).toBeCloseTo(
          2 * spread(slot, 0, p.focus),
          8,
        );
      return swayWidth(p);
    };
    const focus = measure({ focus: true, run: true }),
      normal = measure({}),
      sprint = measure({ run: true });
    expect(focus).toBeGreaterThan(0);
    expect(focus).toBeLessThan(normal * 0.5);
    expect(normal).toBeLessThan(sprint);
    expect(sprint).toBeLessThan(0.07);
  }
});
it("stops on release, reload, roll, weapon swap, death or losing ground contact; no vehicle or fish sway", () => {
  for (const change of [
    { x: 0 },
    { reload: true },
    { roll: true },
    { slot: 2 },
  ]) {
    const { p, tick } = lane();
    tick({ x: 1, fire: true });
    expect(swayWidth(p)).toBeGreaterThan(0);
    tick({ x: 1, fire: true, ...change });
    expect(swayWidth(p)).toBe(0);
  }
  const { p, tick, a } = lane();
  tick({ x: 1, fire: true });
  a.hurt(p, p, 100, "Test");
  expect(swayWidth(p)).toBe(0);
  a.spawn(p);
  expect(p.stride).toBe(0);
  for (const state of [{ air: 2, launchX: 1 }, { car: 0 }, { slot: 3 }]) {
    const other = lane();
    Object.assign(other.p, state);
    other.tick({ x: 1, slot: other.p.slot, fire: true });
    expect(swayWidth(other.p)).toBe(0);
  }
});
it("replicates the same gait and aim offset to an in-sight observer; ignores forged sway inputs", () => {
  const { a, p, tick } = lane();
  const q = a.join("q", "B");
  for (let i = 0; i < 7; i++) {
    tick({ z: 1, fire: true, slot: 1 });
    const remote = a.view(q.id).players.find((v) => v.id === p.id)!;
    expect(weaponSway(remote, 0.5)).toEqual(weaponSway(p, 0.5));
  }
  expect(swayWidth(p)).toBeGreaterThan(0);
  for (const key of ["stride", "sway", "pace"])
    expect(controls.safeParse({ ...rest, [key]: 0 }).success).toBe(false);
});
