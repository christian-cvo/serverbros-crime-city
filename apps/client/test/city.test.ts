import { it, expect, vi } from "vitest";
import * as T from "three";
import { Arena, solids, stores, stand } from "@serverbros/shared";
import { street } from "../src/game/block";
import { cityBreeze, silhouette } from "../src/game/cityLife";
import { streetDamage } from "../src/game/streetDamage";
import { streetLight } from "../src/game/streetLight";
import { surfaceY } from "../src/game/pavement";

it("keeps shadows, actors and wheels at street height on every cross street", () => {
  for (const z of [-15, 0, 15])
    for (const x of [-35, -17, 0, 17, 35]) expect(surfaceY(x, z)).toBe(0);
  for (const x of [-17, 17])
    for (let z = -31; z <= 31; z++) expect(surfaceY(x, z)).toBe(0);
  for (const x of [-29, 0, 29])
    for (const z of [-25, -7.5, 7.5, 25]) expect(surfaceY(x, z)).toBe(0.1);
});

// No WebGL needed: run the real scene construction and geometry merges, but
// leave pixel rendering to the browser. The painter only needs these canvas APIs.
function drawingSurface() {
  const noop = () => {};
  const canvas = {
    width: 0,
    height: 0,
    getContext: (): object => ({
      canvas,
      fillRect: noop,
      fillText: noop,
      save: noop,
      restore: noop,
      translate: noop,
      rotate: noop,
      scale: noop,
      setTransform: noop,
      resetTransform: noop,
      beginPath: noop,
      moveTo: noop,
      lineTo: noop,
      stroke: noop,
      ellipse: noop,
      arc: noop,
      fill: noop,
      putImageData: noop,
      measureText: () => ({ width: 540 }),
      createRadialGradient: () => ({ addColorStop: noop }),
      createPattern: () => ({}),
      createImageData: (w: number, h: number) => ({
        data: new Uint8ClampedArray(w * h * 4),
      }),
    }),
  };
  return canvas;
}

it("bakes the city by collider, preserving shop shortcuts and camera fades", () => {
  vi.stubGlobal("document", { createElement: drawingSurface });
  try {
    const scene = new T.Scene(),
      blocks = street(scene),
      breeze = cityBreeze(scene),
      update = streetLight(scene);
    expect(blocks).toHaveLength(solids.length);
    const atlas = scene.getObjectByName("Crime City · Straßenatlas") as T.Mesh;
    const pos = atlas.geometry.getAttribute("position"),
      uv = atlas.geometry.getAttribute("uv");
    for (let i = 0; i < pos.count; i++) {
      expect(uv.getX(i)).toBeCloseTo(0.5 + pos.getX(i) / 78);
      expect(uv.getY(i)).toBeCloseTo(0.5 - pos.getZ(i) / 64);
      expect(atlas.geometry.getAttribute("normal").getY(i)).toBeCloseTo(1);
    }
    let meshes = 0,
      triangles = 0;
    scene.traverse((m) => {
      if (m instanceof T.Mesh) {
        meshes++;
        triangles +=
          ((m.geometry.index?.count ??
            m.geometry.getAttribute("position").count) /
            3) *
          (m instanceof T.InstancedMesh ? m.count : 1);
      }
    });
    expect(meshes).toBeLessThan(solids.length + 42);
    expect(triangles).toBeLessThan(235000);
    for (const [j, g] of blocks.entries()) {
      const a = solids[j],
        b = silhouette(g);
      expect([g.position.x, g.position.z]).toEqual([a.x, a.z]);
      expect(b.w * b.d * b.h).toBeGreaterThan(0);
      if (a.kind === "tree") expect(b.w).toBeGreaterThan(2);
      if (a.kind === "crane") expect(b.w).toBeGreaterThan(12);
      if (a.kind === "house" && a.i === 5) expect(b.h).toBeGreaterThan(8);
    }
    const game = new Arena(),
      player = game.join("visitor", "Visitor");
    for (const shop of stores) {
      const front = scene
        .getObjectsByProperty("name", "frontage")
        .find((o) => o.position.x === shop.x)!;
      expect(front).toBeDefined();
      for (const q of [-1, 1])
        expect(stand({ x: shop.x, z: shop.z + 3 * q }, game)).toBe(true);
      player.x = shop.x;
      player.z = shop.z;
      update(game.view(player.id), 0, 1, 0.68);
      expect(front.visible).toBe(false);
      update(game.view(player.id), 0, -1, 0.68);
      expect(front.visible).toBe(true);
    }
    const damage = streetDamage(scene, blocks, game.barrels.length);
    const debris = scene.getObjectByName(
      "Schutt und Fundstücke",
    ) as T.InstancedMesh;
    const smoke = scene.getObjectByName("Druckwelle") as T.InstancedMesh;
    const atm = solids.find((o) => o.kind === "atm")!;
    const current = game.view(player.id);
    current.time = 75;
    current.damage[atm.slot] = { hp: 26, used: 0, at: 73 };
    damage(current, atm, 0, false);
    expect(blocks[atm.slot].visible).toBe(true);
    expect(debris.count).toBeGreaterThan(0);
    current.damage[atm.slot] = { hp: 0, used: 0, at: 74 };
    current.barrels[0].reset = 388;
    damage(current, atm, 0.2, false);
    expect(blocks[atm.slot].visible).toBe(false);
    expect(smoke.count).toBeGreaterThan(0);
    damage(current, atm, 0.2, true);
    expect(smoke.count).toBe(0);
    const till = debris.count;
    const staticMatrix = debris.instanceMatrix.array.slice();
    damage(current, atm, 0.9, true);
    expect(debris.instanceMatrix.array).toEqual(staticMatrix);
    current.damage[atm.slot] = { hp: 0, used: 75, at: 74 };
    damage(current, atm, 0.9, true);
    expect(debris.count).toBeLessThan(till);
    damage(game.view(player.id), atm, 0, false);
    expect(blocks[atm.slot].visible).toBe(true);
    expect(debris.count).toBe(0);
    const leaves = scene.getObjectByName("Blätter im Wind") as T.InstancedMesh;
    breeze(0.1, false);
    const before = leaves.instanceMatrix.version;
    breeze(0.1, true);
    expect(leaves.visible).toBe(false);
    expect(leaves.instanceMatrix.version).toBe(before);
    breeze(0.1, false);
    expect(leaves.visible).toBe(true);
    expect(leaves.instanceMatrix.version).toBeGreaterThan(before);
  } finally {
    vi.unstubAllGlobals();
  }
}, 15000);
