import { expect, it, vi } from "vitest";
import * as T from "three";
import { lots } from "@serverbros/shared";
import { pavement } from "../src/game/pavement";
import { bake } from "../src/game/shapes";

it("frames every plot with red and ivory bevels in the existing floor batch", () => {
  const noop = () => {};
  const context = new Proxy({}, { get: () => noop });
  vi.stubGlobal("document", {
    createElement: () => ({ getContext: () => context }),
  });
  try {
    const scene = new T.Scene(),
      floor = new T.Group();
    scene.add(floor);
    pavement(scene, floor);
    const { position, color, normal } = bake(floor).geometry.attributes;
    expect(scene.getObjectsByProperty("isMesh", true)).toHaveLength(2);
    expect(position.count / 3).toBeLessThan(12 * lots.length + 4500);

    // Measure coverage of the sloped faces, not a few coloured corner caps.
    for (const { x, z, w, d } of lots)
      for (const [nx, nz] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        let red = 0,
          ivory = 0;
        const length = nx ? d : w;
        for (let i = 0; i < position.count; i += 3) {
          if (normal.getY(i) <= 0 || normal.getY(i) >= 1) continue;
          const dx = position.getX(i) - x,
            dz = position.getZ(i) - z;
          if (
            Math.abs(nx * dx + nz * dz - (nx ? w : d) / 2) > 0.1 ||
            Math.abs(nz * dx - nx * dz) > length / 2 + 0.001 ||
            nx * normal.getX(i) + nz * normal.getZ(i) <= 0
          )
            continue;
          const along = (k: number) =>
            nx ? position.getZ(k) : position.getX(k);
          const u = [along(i), along(i + 1), along(i + 2)];
          const span = (Math.max(...u) - Math.min(...u)) / 2;
          if (color.getX(i) > 0.6 && color.getY(i) < 0.15) red += span;
          if (color.getX(i) > 0.7 && color.getZ(i) > 0.55) ivory += span;
        }
        expect(red / length).toBeGreaterThan(0.25);
        expect(ivory / length).toBeGreaterThan(0.45);
        expect((red + ivory) / length).toBeCloseTo(1, 1);
      }
  } finally {
    vi.unstubAllGlobals();
  }
});
