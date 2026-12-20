import { expect, it } from "vitest";
import * as T from "three";
import { parkedCar, roadster } from "../src/game/cars";

// Count the actual merged geometry, including the normally hidden light rigs.
function inspect(model: T.Group) {
  const meshes: T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>[] = [];
  let triangles = 0;
  model.traverse((part) => {
    if (!(part instanceof T.Mesh)) return;
    meshes.push(part);
    triangles +=
      (part.geometry.index?.count ??
        part.geometry.getAttribute("position").count) / 3;
  });
  const bounds = new T.Box3().setFromObject(model, true);
  return { meshes, triangles, bounds };
}

it.each([0, 1, 2, 3, 4, 5])(
  "fits livery %i with mirrors and glazing in the original car envelope",
  (i) => {
    const parked = new T.Group();
    parkedCar(parked, i);
    const hardtop = inspect(parked);
    const open = inspect(roadster(i).model);
    for (const { bounds } of [hardtop, open]) {
      expect(bounds.min.z).toBeCloseTo(-1.046, 5);
      expect(bounds.max.z).toBeCloseTo(1.046, 5);
      expect(bounds.max.x).toBeCloseTo(i % 3 === 1 ? 1.96 : 1.9825, 5);
    }
    expect(hardtop.bounds.min.x).toBeCloseTo(-1.967, 5);
    expect(open.bounds.min.x).toBeCloseTo(-1.979, 5);
    expect(hardtop.meshes).toHaveLength(1);
    expect(hardtop.triangles).toBeLessThan(7000);
    expect(open.meshes.length).toBeLessThanOrEqual(9);
    expect(open.triangles).toBeLessThan(9500);

    const glass = open.meshes.filter((m) => m.material.transparent);
    expect(glass).toHaveLength(1);
    const [pane] = glass;
    expect(pane.material.depthWrite).toBe(false);
    expect(pane.material.opacity).toBeLessThan(0.5);
    expect(pane.castShadow).toBe(false);
    // Reflections should survive batching, without placing an opaque decal over the driver.
    const colors = pane.geometry.getAttribute("color");
    const blues = Array.from({ length: colors.count }, (_, j) =>
      colors.getZ(j),
    );
    expect(Math.max(...blues) - Math.min(...blues)).toBeGreaterThan(0.5);
  },
);
