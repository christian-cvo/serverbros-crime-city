import { expect, it } from "vitest";
import { Vector3 } from "three";
import { Arena, step, strideAt, rest } from "@serverbros/shared";
import { avatar } from "../src/game/block";
import { surfaceY } from "../src/game/pavement";
import { collapse, pose } from "../src/game/reload";

function scene() {
  const p = new Arena().join("walk", "A"),
    rig = avatar("lpc_nova");
  p.x = p.z = 0;
  function render(
    x: number,
    z: number,
    angle: number,
    dt = 1 / 60,
    still = false,
    phase = 0,
  ) {
    rig.g.rotation.set(0, -angle, 0, "YXZ");
    rig.g.position.set(x, surfaceY(x, z), z);
    pose(rig, p, {
      dt,
      still,
      phase,
      age: 1,
      turn: 0,
      aimSway: 0,
      gait: strideAt(p, phase),
    });
    rig.g.updateMatrixWorld(true);
    return rig.legs.map(({ foot }) => {
      // A fixed ankle can still skid at the toe if the hips turn. Sample
      // two points on the sole in the street's coordinate system.
      const at = (u: number) =>
        new Vector3(u, -0.1215, 0).applyMatrix4(foot.matrixWorld);
      const heel = at(-0.08),
        toe = at(0.16);
      const down =
        Math.abs(heel.y - 0.0005) < 1e-6 && Math.abs(toe.y - 0.0005) < 1e-6;
      return { heel, toe, down };
    });
  }
  return { p, rig, render };
}

it.each([
  ["left", Math.PI / 2, 60, false],
  ["right", -Math.PI / 2, 60, false],
  ["remote left", Math.PI / 2, 60, true],
  ["remote right", -Math.PI / 2, 120, true],
  ["backward diagonal", 2.26, 30, false],
  ["forward", 0, 60, true],
  ["backward", Math.PI, 60, false],
  ["focus", Math.PI / 2, 60, false],
  ["sprint", -Math.PI / 2, 60, true],
] as const)(
  "keeps both ends of a planted sole still through %s movement",
  (mode, angle, fps, remote) => {
    const { p, render } = scene();
    const dt = 1 / fps,
      ticks = fps / 30,
      snapshot = ticks * (remote ? 2 : 1);
    let previous = render(0, 0, angle, dt),
      x = 0,
      target = 0,
      samples = 0,
      worst = 0;
    const plants = [0, 0];
    for (let i = 0; i < fps * 2; i++) {
      if (i % ticks === 0)
        step(p, {
          ...rest,
          angle,
          x: 1,
          focus: mode === "focus",
          run: mode === "sprint",
        });
      if (i % snapshot === 0) target = p.x;
      x += (target - x) * (1 - Math.exp(-dt * (remote ? 17 : 32)));
      // Aim is rendered between ticks, independently of the movement vector.
      const feet = render(
        x,
        0,
        angle + 0.05 * Math.sin(i * dt * 3),
        dt,
        false,
        (i % snapshot) / ticks,
      );
      feet.forEach(({ down, heel, toe }, j) => {
        if (!down) return;
        const last = previous[j];
        if (!last.down) {
          plants[j]++;
          return;
        }
        samples++;
        worst = Math.max(
          worst,
          last.heel.distanceTo(heel),
          last.toe.distanceTo(toe),
        );
      });
      previous = feet;
    }
    expect(x).toBeGreaterThan(5);
    expect(Math.min(...plants)).toBeGreaterThan(2);
    expect(samples).toBeGreaterThan(fps);
    expect(worst).toBeLessThan(1e-6);
  },
);

it("retraces a sidestep on reversal and settles against a wall despite movement intent", () => {
  const { p, render, rig } = scene();
  p.pace = 1;
  let x = 0,
    previous = render(0, 0, Math.PI / 2),
    maxJump = 0;
  for (let i = 0; i < 120; i++) {
    x += (Math.floor(i / 17) % 2 ? -1 : 1) * 0.07;
    // The attempted diagonal motion is blocked on z. Only x actually moves.
    p.vx = p.vz = Math.SQRT1_2;
    const feet = render(x, 0, Math.PI / 2);
    feet.forEach(({ heel }, j) => {
      maxJump = Math.max(maxJump, heel.distanceTo(previous[j].heel));
    });
    previous = feet;
  }
  expect(maxJump).toBeLessThan(0.32);
  p.pace = 0;
  for (let i = 0; i < 16; i++) previous = render(x, 0, Math.PI / 2);
  expect(previous.every((f) => f.down)).toBe(true);
  expect(rig.hips.rotation.y).toBe(0);
});

it("keeps the same footprints when a slow observer misses two landings", () => {
  const fast = scene(),
    slow = scene();
  fast.p.pace = slow.p.pace = 1;
  const angle = Math.PI / 2;
  for (let i = 0; i <= 12; i++) {
    fast.render(i * 0.06, 0, angle);
    slow.render(i * 0.06, 0, angle);
  }
  for (let i = 13; i <= 108; i++) {
    const expected = fast.render(i * 0.06, 0, angle);
    if ((i - 12) % 24) continue;
    const actual = slow.render(i * 0.06, 0, angle, 0.12);
    actual.forEach((f, j) => {
      expect(f.heel.distanceTo(expected[j].heel)).toBeLessThan(1e-6);
      expect(f.toe.distanceTo(expected[j].toe)).toBeLessThan(1e-6);
    });
  }
});

it("samples the pavement at each boot instead of lifting both at the kerb", () => {
  const { render } = scene();
  const feet = render(0, 5.25, 0);
  expect(feet[0].heel.y).toBeCloseTo(0.0005, 6);
  expect(feet[1].heel.y).toBeCloseTo(0.1005, 6);
});

it("discards footprints on a warp, jump, roll, death, vehicle or reduced motion", () => {
  const { p, rig, render } = scene();
  p.pace = 1;
  for (const state of ["warp", "air", "roll", "dead", "car", "still"]) {
    render(0, 0, 0);
    expect(render(0.18, 0, 0).some((f) => !f.down)).toBe(true);
    if (state === "dead") collapse(rig, { ...p, dead: 85 }, 0, false);
    else if (state !== "warp") {
      Object.assign(p, {
        air: state === "air" ? 7 : 0,
        roll: state === "roll" ? 53 : 0,
        car: state === "car" ? 0 : -1,
      });
      const special = render(0.23, 0, 0, 1 / 60, state === "still");
      if (state === "still") expect(special.every((f) => f.down)).toBe(true);
      Object.assign(p, { air: 0, roll: 0, car: -1 });
    }
    expect(
      render(state === "warp" ? 10 : 0, 0, 0).every((f) => f.down),
      state,
    ).toBe(true);
  }
});
