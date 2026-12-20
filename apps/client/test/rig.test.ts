import { it, expect } from "vitest";
import { Vector3 } from "three";
import { Arena, cast } from "@serverbros/shared";
import { avatar } from "../src/game/block";
import { pose, collapse, choreography } from "../src/game/reload";
import { speechLevel } from "../src/game/foley";

it("uses voice amplitude, including silence, pauses and the final short sample window", () => {
  const pcm = new Float32Array(48000);
  pcm.fill(0.0625, 12000, 24000);
  pcm.fill(-0.4, 36000);
  expect(
    [-1, 0, 0.25, 0.5, 0.99999, 1].map((t) => speechLevel(pcm, 48000, t)),
  ).toEqual([0, 0, 0.5, 0, 1, 0]);
});
function setup(skin: string = "lpc_rocco") {
  const p = new Arena().join("p", "Model"),
    rig = avatar(skin);
  const render = (time: number, age = 1, still = false, speech = 0) =>
    pose(rig, p, {
      phase: 0,
      still,
      age,
      aimSway: 0,
      turn: 0,
      dt: 1 / 30,
      gait: p.stride,
      time,
      speech,
    });
  return { p, rig, render };
}
it.each(cast.map((c) => c.id))(
  "%s keeps every animated part finite at rest, in motion and when firing",
  (id) => {
    const { p, rig, render } = setup(id);
    for (const pace of [0, 1]) {
      p.pace = pace;
      for (const slot of [0, 1, 2, 3]) {
        p.slot = slot;
        render(1 + slot, 0.1, false, 0.5);
        rig.g.updateMatrixWorld(true);
        rig.g.traverse((part) => {
          expect(
            part.matrixWorld.elements.every(Number.isFinite),
            part.name,
          ).toBe(true);
        });
      }
    }
  },
);
it.each(cast.map((c) => c.id))(
  "%s plants the support boot and bends both knees without turning its back on reverse steps",
  (id) => {
    for (const [vx, vz] of [
      [1, 0],
      [0, 1],
      [-1, 0],
      [0, -1],
    ]) {
      const { p, rig, render } = setup(id);
      Object.assign(p, { vx, vz, angle: 0, pace: 1 });
      let highest = 0;
      for (let i = 0; i < 24; i++) {
        // The walking rig follows actual movement, not an in-place clock.
        rig.g.position.set(vx * i * 0.145, 0, vz * i * 0.145);
        p.stride = i * 0.4;
        render(i / 30);
        expect(Math.abs(rig.hips.rotation.y)).toBeLessThan(1.05);
        const boots = rig.legs.map((l) => l.foot.position.y);
        highest = Math.max(highest, ...boots);
        expect(Math.min(...boots)).toBeCloseTo(0.122, 6);
        for (const { thigh, shin, foot, side } of rig.legs) {
          const end = (b: typeof thigh) =>
            new Vector3(0, -b.scale.y, 0)
              .applyQuaternion(b.quaternion)
              .add(b.position);
          expect(end(thigh).distanceTo(shin.position)).toBeLessThan(1e-6);
          expect(end(shin).distanceTo(foot.position)).toBeLessThan(1e-6);
          expect(foot.position.z * side).toBeGreaterThan(0);
        }
      }
      expect(highest).toBeGreaterThan(0.31);
    }
  },
);
it("blinks, reacts to damage and opens its mouth only during a call; restores a neutral rig after death", () => {
  const { p, rig, render } = setup();
  render(3.83 - 2.41);
  expect(rig.eyes.scale.y).toBeLessThan(0.1);
  render(0.6, 1, false, 0.8);
  expect(rig.mouth.scale.y).toBeGreaterThan(1);
  const normal = rig.head.rotation.x;
  p.hit = 5;
  render(0.6);
  expect(rig.head.rotation.x).toBeGreaterThan(normal);
  expect(rig.mouth.scale.y).toBe(1);
  p.dead = 84;
  collapse(rig, p, 0, false);
  expect(rig.gun.visible).toBe(false);
  expect(rig.eyes.scale.y).toBeLessThan(0.1);
  p.dead = 0;
  render(0.6, 1, true, 1);
  expect(rig.eyes.scale.y).toBe(1);
  expect(rig.mouth.scale.y).toBe(1);
  expect(rig.gun.visible).toBe(true);
});
it("the heavier stock takes longer to raise, focus damps kick and automatic fire builds pressure", () => {
  const lift: number[] = [],
    kick: number[] = [];
  for (const slot of [0, 1, 2]) {
    const { p, rig, render } = setup();
    p.slot = slot;
    p.focus = true;
    render(0, 0);
    lift.push(rig.shoulder);
    const aimed = rig.gun.rotation.z;
    p.focus = false;
    render(0.4, 0);
    kick.push(rig.gun.rotation.z);
    expect(aimed).toBeLessThan(rig.gun.rotation.z);
    expect(rig.draw).toBe(0);
    if (slot === 1) {
      p.bloom = 8;
      render(0.5, 0);
      expect(rig.gun.rotation.z).toBeGreaterThan(kick[1]);
    }
    if (slot === 2) {
      render(0.625, 0.225);
      expect(rig.pump.position.x).toBeLessThan(-0.2);
    }
  }
  expect(lift[0]).toBeGreaterThan(lift[1]);
  expect(lift[1]).toBeGreaterThan(lift[2]);
  expect(kick[2]).toBeGreaterThan(kick[0]);
  expect(kick[0]).toBeGreaterThan(kick[1]);
});
it("empty pistol holds the slide, drops the old mag on the street, then closes; a turn does not drag it along", () => {
  const { p, rig, render } = setup();
  p.mag[0] = 0;
  p.loading = 36;
  p.reload = 29;
  render(7 / 30);
  expect(rig.slide.position.x).toBeLessThan(-0.15);
  expect(rig.spent.visible).toBe(true);
  p.reload = 10;
  render(26 / 30);
  const before = rig.spent.getWorldPosition(new Vector3());
  rig.g.position.x += 2;
  rig.g.rotation.y += 1.46;
  p.reload = 5;
  render(31 / 30);
  expect(rig.slide.position.x).toBeCloseTo(0);
  expect(
    rig.spent.getWorldPosition(new Vector3()).distanceTo(before),
  ).toBeLessThan(1e-6);
  p.mag[0] = 12;
  p.reload = 0;
  render(2.2);
  expect(rig.spent.visible).toBe(false);
  p.loading = 27;
  p.mag[0] = 2;
  for (let i = 1; i <= 27; i++) {
    p.reload = i;
    render(4 - i / 30);
    expect(choreography(p, 0).rack).toBe(0);
    expect(rig.spent.visible).toBe(false);
  }
});
