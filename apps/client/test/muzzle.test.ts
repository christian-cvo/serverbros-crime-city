import { afterEach, expect, it, vi } from "vitest";
import { Box3, Mesh, Vector3 } from "three";
import { Arena, rest } from "@serverbros/shared";
import { avatar } from "../src/game/block";
import { pose } from "../src/game/reload";
import { feedback } from "../src/game/feedback";

vi.mock("../src/game/foley", () => ({
  foley: () => ({ play() {} }),
  reports: [],
}));
afterEach(() => vi.unstubAllGlobals());

// Derive the opening independently from the vertices of the final baked model.
function bore(mesh: Mesh) {
  const vertices = mesh.geometry.getAttribute("position");
  const end = new Box3().setFromBufferAttribute(vertices).max.x;
  const face = new Box3();
  for (let i = 0; i < vertices.count; i++) {
    if (vertices.getX(i) > end - 1e-5)
      face.expandByPoint(new Vector3().fromBufferAttribute(vertices, i));
  }
  return mesh.localToWorld(face.getCenter(new Vector3()));
}
function scene(slot: number, predict = true, still = false) {
  vi.stubGlobal("document", { hidden: false });
  const arena = new Arena(),
    p = arena.join("p", "Firing"),
    rig = avatar("lpc_nova");
  const actors = new Map([[p.id, rig]]);
  const fx = feedback(new AbortController().signal, p.id, {} as HTMLElement);
  const xy = () => [0, 0];
  p.slot = slot;
  if (predict) fx.anticipate(slot, 1);
  function frame(dt: number) {
    fx.prepare(arena.view(p.id), p, xy, 800, dt, still);
    pose(rig, p, {
      phase: 0,
      still,
      age: fx.age(p),
      aimSway: 0,
      turn: 0,
      dt,
      gait: p.stride,
      time: 1,
      speech: 0,
    });
    fx.attach(actors, still);
    rig.g.updateMatrixWorld(true);
  }
  return { arena, p, rig, fx, frame, xy };
}

it.each([0, 1, 2])(
  "keeps the flame on the moving, recoiling barrel until fade-out (slot %i)",
  (slot) => {
    const { rig, frame } = scene(slot);
    const body = rig.bodies[slot].children.find(
      (o): o is Mesh => o instanceof Mesh,
    )!;
    const { muzzle } = rig;
    expect(muzzle.visible).toBe(false);
    expect(muzzle.material.depthTest).toBe(true);
    expect(new Box3().setFromObject(muzzle).min.x).toBe(0);
    for (let i = 0; i < 5; i++) {
      rig.g.position.set(1 + i * 0.1, i * 0.03, -2);
      rig.g.rotation.set(0.01 * i, -0.5 + i * 0.12, i * 0.05);
      frame(1 / 60);
      expect(muzzle.visible).toBe(true);
      expect(
        muzzle.getWorldPosition(new Vector3()).distanceTo(bore(body)),
      ).toBeLessThan(1e-6);
      const axis = new Vector3(1, 0, 0).transformDirection(body.matrixWorld);
      expect(
        new Vector3(1, 0, 0).transformDirection(muzzle.matrixWorld).dot(axis),
      ).toBeCloseTo(1, 7);
    }
    frame(1 / 60);
    expect(muzzle.visible).toBe(slot === 2);
    frame(1 / 60);
    expect(muzzle.visible).toBe(false);
  },
);

it("does not leak a flash across weapons, drivers, hidden actors or melee", () => {
  const { rig, p, frame } = scene(0, true, true);
  frame(1 / 120);
  expect(rig.muzzle.visible).toBe(true);
  expect(rig.muzzle.scale.x).toBeLessThan(0.2);
  rig.g.visible = false;
  frame(1 / 120);
  expect(rig.muzzle.visible).toBe(false);
  rig.g.visible = true;
  p.driver = true;
  frame(1 / 120);
  expect(rig.muzzle.visible).toBe(false);
  p.driver = false;
  p.slot = 1;
  frame(1 / 120);
  expect(rig.muzzle.visible).toBe(false);
  const melee = scene(3);
  melee.frame(1 / 60);
  expect(melee.rig.muzzle.visible).toBe(false);
});

it("suppresses a shot blocked before the muzzle", () => {
  const { arena, p, rig, fx, frame, xy } = scene(0, false);
  const target = arena.join("q", "Close");
  target.x = p.x + 0.85;
  target.z = p.z;
  rig.g.position.set(p.x, 0, p.z);
  arena.tick(new Map([[p.id, { ...rest, fire: true }]]));
  const view = arena.view(p.id);
  expect(view.shots.length).toBe(1);
  fx.observe(view, p, xy, 0);
  frame(1 / 60);
  expect(fx.age(p)).toBe(0);
  expect(rig.muzzle.visible).toBe(false);
});
