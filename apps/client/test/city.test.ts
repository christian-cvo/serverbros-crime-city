import { it, expect, vi } from "vitest";
import * as T from "three";
import {
  Arena,
  solids,
  stores,
  stand,
  lots,
  halfWidth,
  halfDepth,
  avenues,
  crossStreets,
  avenue,
  crossStreet,
  pavementWidth,
  parking,
  bayLength,
  bayWidth,
} from "@serverbros/shared";
import { roadster } from "../src/game/cars";
import { street } from "../src/game/block";
import { cityBreeze, silhouette } from "../src/game/cityLife";
import { streetDamage } from "../src/game/streetDamage";
import { streetLight } from "../src/game/streetLight";
import { surfaceY } from "../src/game/pavement";

it("keeps shadows, actors and wheels at street height on every cross street", () => {
  for (const z of avenues)
    for (let x = -halfWidth; x <= halfWidth; x += 0.5)
      for (const edge of [0, 1, -1])
        if (surfaceY(x, z + edge * (avenue / 2 - 0.01)))
          throw Error(`Raised asphalt at ${x},${z}`);
  for (const x of crossStreets)
    for (let z = -halfDepth; z <= halfDepth; z += 0.5)
      for (const edge of [0, 1, -1])
        if (surfaceY(x + edge * (crossStreet / 2 - 0.01), z))
          throw Error(`Raised asphalt at ${x},${z}`);
  for (const { x, z, w, d } of lots) {
    expect(surfaceY(x, z)).toBe(0.1);
    for (const q of [-1, 1]) {
      expect(surfaceY(x + q * (w / 2 - 0.01), z)).toBe(0.1);
      expect(surfaceY(x, z + q * (d / 2 - 0.01))).toBe(0.1);
    }
  }
});

// Check the actual baked artwork including overhangs, not just footprints in the physics model.
function privatePlot(g: T.Object3D) {
  const { min, max } = new T.Box3().setFromObject(g, true);
  const clearance = Math.max(
    ...lots.map((b) =>
      Math.min(
        min.x - (b.x - b.w / 2),
        b.x + b.w / 2 - max.x,
        min.z - (b.z - b.d / 2),
        b.z + b.d / 2 - max.z,
      ),
    ),
  );
  expect(
    clearance,
    `Overhang at ${g.position.x},${g.position.z}`,
  ).toBeGreaterThan(pavementWidth);
}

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
    const shops = blocks.filter((_, n) => solids[n].kind === "house");
    const diner =
      blocks[solids.findIndex((s) => s.kind === "house" && s.i === 0)];
    expect(shops.map((g) => g.name).sort()).toEqual([
      "ARCADE",
      "BURGER BROS",
      "GARAGE",
      "HOTEL",
      "PIZZA",
      "SUNSET CLUB",
    ]);
    // The diner mascot is real geometry on the front half of its roof, not a
    // billboard or HUD. Check the baked surface, including all sandwich layers.
    const mascot = new T.Box3(),
      layers = new Set<number>();
    diner.traverse((m) => {
      if (!(m instanceof T.Mesh)) return;
      const p = m.geometry.getAttribute("position"),
        colors = m.geometry.getAttribute("color");
      if (!colors) return;
      for (let j = 0; j < p.count; j++) {
        if (p.getY(j) < 4.35 || Math.abs(p.getX(j)) > 1.5 || p.getZ(j) < 0.1)
          continue;
        mascot.expandByPoint(new T.Vector3().fromBufferAttribute(p, j));
        layers.add(new T.Color().fromBufferAttribute(colors, j).getHex());
      }
    });
    expect(mascot.max.y).toBeGreaterThan(5.6);
    expect(mascot.getSize(new T.Vector3()).x).toBeGreaterThan(2);
    for (const colour of [0xff972d, 0x652638, 0xffd341, 0x62cc37, 0xff4133])
      expect(layers.has(colour)).toBe(true);

    const atlas = scene.getObjectByName("Crime City · Straßenatlas") as T.Mesh;
    const pos = atlas.geometry.getAttribute("position"),
      uv = atlas.geometry.getAttribute("uv");
    for (let i = 0; i < pos.count; i++) {
      expect(uv.getX(i)).toBeCloseTo(0.5 + pos.getX(i) / (2 * halfWidth));
      expect(uv.getY(i)).toBeCloseTo(0.5 - pos.getZ(i) / (2 * halfDepth));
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
    for (const sign of scene.getObjectsByProperty("name", "frontage"))
      privatePlot(sign);
    expect(meshes).toBeLessThan(solids.length + 42);
    expect(triangles).toBeLessThan(235000);
    for (const [j, g] of blocks.entries()) {
      const a = solids[j],
        b = silhouette(g);
      expect([g.position.x, g.position.z]).toEqual([a.x, a.z]);
      expect(b.w * b.d * b.h).toBeGreaterThan(0);
      if (
        [
          "house",
          "villa",
          "wall",
          "counter",
          "stack",
          "crane",
          "container",
        ].includes(a.kind)
      )
        privatePlot(g);
      if (a.kind === "car") {
        expect(g.position.y).toBe(surfaceY(a.x, a.z));
        expect(
          parking.some(
            (p) =>
              !p.vertical &&
              Math.abs(b.x - p.x) + b.w / 2 < bayLength / 2 &&
              Math.abs(b.z - p.z) + b.d / 2 < bayWidth / 2,
          ),
        ).toBe(true);
      }
      if (a.kind === "tree") expect(b.w).toBeGreaterThan(2);
      if (a.kind === "crane") expect(b.w).toBeGreaterThan(12);
      if (a.kind === "house" && a.i === 5) expect(b.h).toBeGreaterThan(8);
    }
    const game = new Arena(),
      player = game.join("visitor", "Visitor");
    for (const [i, car] of game.cars.entries()) {
      const { model } = roadster(i);
      const bounds = new T.Box3().setFromObject(model, true);
      expect(
        parking.some((p) => !p.vertical && p.x === car.x && p.z === car.z),
      ).toBe(true);
      expect(surfaceY(car.x, car.z)).toBe(0.1);
      expect(Math.max(-bounds.min.x, bounds.max.x)).toBeLessThanOrEqual(2);
      expect(Math.max(-bounds.min.z, bounds.max.z)).toBeLessThanOrEqual(1.06);
    }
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
