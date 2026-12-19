import { expect, it } from "vitest";
import {
  Arena,
  rest,
  strideAt,
  weaponSway,
  type Actor,
} from "@serverbros/shared";
import { Vector3 } from "three";
import { avatar } from "../src/game/block";
import { pose } from "../src/game/reload";

function setup() {
  const sim = new Arena(),
    p = sim.join("walk", "A");
  const rig = avatar(true, p.skin);
  function render(a: Actor = p, still = false, age = 1, phase = 0) {
    pose(rig, a, {
      phase,
      still,
      age,
      turn: 0,
      dt: 1 / 30,
      gait: strideAt(a, phase),
      aimSway: still ? 0 : weaponSway(a, phase),
    });
    return rig.muzzle.position.clone().applyMatrix4(rig.gun.matrix);
  }
  return { p, rig, sim, render };
}

it.each([0, 1, 2])(
  "moves the actual muzzle and both hands in step without touching aim or ammo (slot %i)",
  (slot) => {
    const { p, rig, sim, render } = setup();
    const magazine = p.mag[slot],
      lateral: number[] = [],
      vertical: number[] = [];
    for (let i = 0; i < 24; i++) {
      sim.tick(
        new Map([[p.id, { ...rest, seq: i + 1, x: 1, slot, angle: 0.3 }]]),
      );
      const muzzle = render();
      lateral.push(muzzle.z);
      vertical.push(muzzle.y);
      expect(p.sway).toBe(0);
      expect(weaponSway(p)).toBe(0);
      expect(p.angle).toBe(0.3);
      const sockets = [
        [0, -0.077, -0.09],
        [slot === 2 ? 0.47 : slot === 1 ? 0.39 : 0.114, -0.085, 0.106],
      ] as const;
      for (const [j, arm] of rig.arms.entries()) {
        const target = new Vector3(...sockets[j]).applyMatrix4(rig.gun.matrix);
        expect(target.distanceTo(arm.hand.position)).toBeLessThan(1e-6);
      }
    }
    expect(sim.traces).toHaveLength(0);
    expect(p.mag[slot]).toBe(magazine);
    expect(Math.min(...lateral)).toBeLessThan(-0.1);
    expect(Math.max(...lateral)).toBeGreaterThan(0.04);
    expect(Math.max(...vertical) - Math.min(...vertical)).toBeGreaterThan(0.07);
  },
);

it("scales with speed, steadies in focus and eases back to centre on a blocked step", () => {
  const { p, render, rig } = setup();
  p.stride = Math.PI / 2;
  const sample = (pace: number, focus = false) => {
    Object.assign(p, { pace, focus });
    for (let i = 0; i < 12; i++) render();
    return Math.abs(rig.gun.rotation.y);
  };
  const walk = sample(1);
  expect(sample(1.4)).toBeGreaterThan(walk);
  expect(sample(1, true)).toBeLessThan(walk * 0.5);
  p.pace = 0;
  render();
  expect(rig.carry).toBeGreaterThan(0);
  expect(sample(0)).toBe(0);
});

it("does not double a moving shot or leak carry into stationary fire or reduced motion", () => {
  const { p, sim, rig, render } = setup();
  sim.tick(new Map([[p.id, { ...rest, seq: 1, x: 1 }]]));
  render();
  expect(rig.carry).toBeGreaterThan(0);
  sim.tick(new Map([[p.id, { ...rest, seq: 2, x: 1, tap: true }]]));
  render(p, false, 0.06);
  expect(weaponSway(p)).not.toBe(0);
  expect(rig.gun.rotation.y).toBeCloseTo(-weaponSway(p), 10);
  render(p, true);
  expect(rig.gun.rotation.y).toBeCloseTo(0);
  expect(rig.carry).toBe(0);
  p.sway = 0;
  render();
  p.pace = 0;
  render(p, false, 0);
  expect(rig.gun.rotation.y).toBeCloseTo(0);
});

it("uses the replicated foot phase for observers, without animating the grip during special poses", () => {
  const { p, sim, rig, render } = setup(),
    friend = sim.join("look", "B");
  sim.tick(new Map([[p.id, { ...rest, seq: 1, x: 1 }]]));
  const remote = sim.view(friend.id).players.find((v) => v.id === p.id)!;
  const point = render(p, false, 1, 0.4);
  rig.carry = 0;
  expect(render(remote, false, 1, 0.4).distanceTo(point)).toBeLessThan(1e-6);
  expect(rig.carry).toBeGreaterThan(0);
  for (const state of [
    { car: 0 },
    { air: 6 },
    { roll: 52 },
    { slot: 3 },
    { reload: 6, loading: 36 },
  ]) {
    render(p);
    render({ ...p, ...state });
    expect(rig.carry).toBe(0);
  }
});
