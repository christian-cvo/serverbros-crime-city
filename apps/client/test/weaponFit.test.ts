import { expect, it } from "vitest";
import { Arena, cast, reloadDuration } from "@serverbros/shared";
import { Box3, Matrix4, Mesh, Object3D, Triangle, Vector3 } from "three";
import { avatar } from "../src/game/block";
import { pose } from "../src/game/reload";

// Bound the actual butt pad or back of the slide, not the whole prop (which
// deliberately overlaps fingers and moves through empty space near the arms).
function rearOf(group: Object3D) {
  const mesh = group.children.find((o): o is Mesh => o instanceof Mesh)!;
  const positions = mesh.geometry.getAttribute("position");
  mesh.geometry.computeBoundingBox();
  const end = mesh.geometry.boundingBox!.min.x;
  const pad = new Box3(),
    point = new Vector3();
  for (let i = 0; i < positions.count; i++) {
    mesh.getVertexPosition(i, point);
    if (point.x < end + 0.091) pad.expandByPoint(point);
  }
  expect(pad.isEmpty()).toBe(false);
  return { mesh, pad };
}

// Project the posed skin into the weapon's frame. getVertexPosition includes
// Arne's beard morph; the unposed head bounds are not a useful proxy here.
function intersects(part: Object3D, { mesh, pad }: ReturnType<typeof rearOf>) {
  const inverse = mesh.matrixWorld.clone().invert();
  const matrix = new Matrix4(),
    tri = new Triangle();
  let hit = false;
  part.traverseVisible((o) => {
    if (hit || !(o instanceof Mesh)) return;
    matrix.multiplyMatrices(inverse, o.matrixWorld);
    const { index, attributes } = o.geometry;
    const vertex = (i: number, v: Vector3) =>
      o.getVertexPosition(index ? index.getX(i) : i, v).applyMatrix4(matrix);
    const count = index?.count ?? attributes.position.count;
    for (let i = 0; i < count; i += 3) {
      vertex(i, tri.a);
      vertex(i + 1, tri.b);
      vertex(i + 2, tri.c);
      if (pad.intersectsTriangle(tri)) {
        hit = true;
        break;
      }
    }
  });
  return hit;
}

it.each(cast.map((c) => c.id))(
  "%s clears the slide and both stocks without letting go",
  (skin) => {
    const rig = avatar(skin),
      p = new Arena().join("fit", "Model");
    const parts = [
      rig.head,
      rig.torso,
      ...rig.arms.flatMap((a) => [a.upper, a.fore]),
    ];
    for (const slot of [0, 1, 2]) {
      const rear = rearOf(slot === 0 ? rig.slide : rig.bodies[slot]);
      p.slot = rig.held = slot;
      const loading = reloadDuration(slot, slot === 2 ? 5 : 1);
      for (const mode of [
        "idle",
        "aim",
        "draw",
        "drawSprint",
        "sprint",
        "shot",
        "return",
        "movingReturn",
        "reload",
        "seat",
      ]) {
        p.car = mode === "seat" ? 0 : -1;
        p.loading = loading;
        p.reload = mode === "reload" ? loading - 9 : 0;
        const recovery = mode === "return" || mode === "movingReturn";
        p.mag[slot] = p.reload || recovery ? 0 : 2;
        rig.carry = p.pace =
          mode === "sprint" || mode === "movingReturn" || mode === "drawSprint"
            ? 1.67
            : 0;
        rig.draw = mode === "draw" || mode === "drawSprint" ? 1 : 0;
        p.focus = mode === "aim" || mode === "seat";
        rig.shoulder = Number(p.focus);
        pose(rig, p, {
          age: mode === "shot" ? 0 : recovery ? 0.18 : 1,
          phase: 0,
          turn: 0,
          dt: 0,
          still: false,
          aimSway: 0,
          gait: mode === "drawSprint" ? 2.7 : 1.35,
        });
        rig.g.updateMatrixWorld(true);
        // Clear the ground by at least the radius of the muzzle rim.
        expect(rig.muzzle.getWorldPosition(new Vector3()).y).toBeGreaterThan(
          0.09,
        );
        expect(
          parts.findIndex((part) => intersects(part, rear)),
          `${mode} / slot ${slot} / body part`,
        ).toBe(-1);
        for (const { hand, fore } of rig.arms) {
          const cuff = new Vector3(0, 1, 0).applyMatrix4(fore.matrixWorld);
          expect(
            cuff.distanceTo(hand.getWorldPosition(new Vector3())),
          ).toBeLessThan(0.125);
        }
      }
    }
  },
);
