import * as T from "three";
import {
  solids,
  crossStreets,
  avenues,
  crossStreet,
  avenue,
} from "@serverbros/shared";
import { waterfront } from "./docks";
import { surfaceY } from "./pavement";

// A fixed batch of windblown leaves. This is purely ambient, never network state.
export function cityBreeze(scene: T.Scene) {
  const water = waterfront(scene);
  const trees = solids.filter((o) => o.kind === "tree");
  const leaves = new T.InstancedMesh(
    new T.IcosahedronGeometry(1),
    new T.MeshStandardMaterial(),
    trees.length * 2,
  );
  leaves.name = "Blätter im Wind";
  leaves.instanceMatrix.setUsage(T.DynamicDrawUsage);
  leaves.frustumCulled = false;
  const leaf = new T.Object3D();
  for (let j = 0; j < leaves.count; j++)
    leaves.setColorAt(
      j,
      new T.Color([0x09b24c, 0xa2df32, 0x49ca51, 0x008656][j % 4]),
    );
  scene.add(leaves);
  const switchLights = trafficLights(scene);
  let time = 0;
  return (dt: number, still: boolean) => {
    leaves.visible = !still;
    switchLights(time);
    if (still) return;
    time += dt;
    water.offset.set(0.021 * time, 0.008 * time);
    for (let i = 0; i < leaves.count; i++) {
      const tree = trees[i % trees.length];
      const t = (time * (0.17 + 0.021 * (i % 4)) + i * 0.618) % 1;
      const a = i * 13 + t * 11,
        size = Math.min(1, t * 9, (1 - t) * 9);
      const x = tree.x + 3.1 * t + 0.47 * Math.sin(a) - 0.36,
        z = tree.z + 0.583 * Math.cos(a) + Math.sin(i * 9);
      leaf.position.set(
        x,
        surfaceY(x, z) + 0.074 + 2.35 * (1 - t) * (1 - t),
        z,
      );
      leaf.rotation.set(a, t * 9, i + 6 * t);
      leaf.scale.set(0.091 * size, 0.019 * size, 0.047 * size);
      leaf.updateMatrix();
      leaves.setMatrixAt(i, leaf.matrix);
    }
    leaves.instanceMatrix.needsUpdate = true;
  };
}

// Derive the occlusion footprint once from the actual artwork (including roof
// tanks, awnings and canopies). Only the authoritative solids stop players.
export function silhouette(block: T.Group) {
  const bounds = new T.Box3().setFromObject(block);
  return {
    x: (bounds.max.x + bounds.min.x) * 0.5,
    z: (bounds.max.z + bounds.min.z) * 0.5,
    w: bounds.max.x - bounds.min.x,
    d: bounds.max.z - bounds.min.z,
    h: bounds.max.y,
  };
}

export const junctions = crossStreets.flatMap((x) =>
  avenues.map((z) => ({
    x: x - crossStreet / 2 - 0.42,
    z: z - avenue / 2 - 0.42,
  })),
);
function trafficLights(scene: T.Scene) {
  // One lit lens per junction. Unlit lenses and visors live in the static batch.
  const lights = new T.InstancedMesh(
    new T.SphereGeometry(0.128, 10, 6),
    new T.MeshBasicMaterial(),
    junctions.length,
  );
  lights.name = "Ampelphase";
  lights.frustumCulled = false;
  scene.add(lights);
  const lens = new T.Object3D();
  lens.scale.z = 0.706;
  const paint = [0xff4141, 0xffc42c, 0x39f6a4].map((t) => new T.Color(t));
  let previous = -1;
  return (time: number) => {
    const tick = Math.floor(time);
    if (previous === tick) return;
    previous = tick;
    junctions.forEach(({ x, z }, j) => {
      const phase = (tick + j * 5) % 14,
        lit = phase < 6 ? 2 : phase < 8 ? 1 : 0;
      lens.position.set(x, 3.16 - lit * 0.31, z + 0.19);
      lens.updateMatrix();
      lights.setMatrixAt(j, lens.matrix);
      lights.setColorAt(j, paint[lit]);
    });
    lights.instanceMatrix.needsUpdate =
      lights.instanceColor!.needsUpdate = true;
  };
}
