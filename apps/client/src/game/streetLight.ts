import { patioTables } from "./storefronts";
import { surfaceY } from "./pavement";
import * as T from "three";
import { solids, fixtures, isBroken, type Frame } from "@serverbros/shared";

// Soft ambient contact layer, instanced once per scene, no full-screen postprocess.
export function streetLight(world: T.Scene) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 96;
  const c = canvas.getContext("2d")!,
    shade = c.createRadialGradient(48, 48, 1, 48, 48, 48);
  shade.addColorStop(0, "rgba(13,20,58,.68)");
  shade.addColorStop(0.49, "rgba(22,32,64,.38)");
  shade.addColorStop(1, "rgba(36,44,74,0)");
  c.fillStyle = shade;
  c.fillRect(0, 0, 96, 96);
  const layer = new T.InstancedMesh(
    new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({
      map: new T.CanvasTexture(canvas),
      transparent: true,
      depthWrite: false,
    }),
    solids.length + 104 + patioTables.length * 3,
  );
  layer.instanceMatrix.setUsage(T.DynamicDrawUsage);
  layer.frustumCulled = false;
  world.add(layer);
  const mark = new T.Object3D();
  let index = 0;
  function spot(x: number, z: number, w: number, d: number, yaw = 0) {
    const y = surfaceY(x, z) + 0.024;
    mark.position.set(x, y, z);
    mark.rotation.y = -yaw;
    mark.scale.set(w, 1, d);
    mark.updateMatrix();
    layer.setMatrixAt(index++, mark.matrix);
  }
  for (const a of solids) {
    if (a.fixture) continue;
    const apron = a.kind === "house" || a.kind === "villa" ? 1.82 : 1.55;
    spot(a.x, a.z, a.w * apron + 0.47, a.d * apron + 0.47);
  }
  for (const { x, z } of patioTables) {
    spot(x, z, 1.688, 1.284);
    for (const q of [-1, 1]) spot(x + q * 0.789, z, 0.813, 0.827);
  }
  const permanent = index;
  const signs = world.getObjectsByProperty("name", "frontage").map((sign) => ({
    sign,
    size: new T.Box3()
      .setFromObject(sign)
      .getSize(new T.Vector3())
      .multiplyScalar(0.5),
  }));
  return (
    f: Frame,
    s: number,
    co: number,
    pitch: number,
    actors?: ReadonlyMap<string, { g: T.Group }>,
  ) => {
    index = permanent;
    for (const a of fixtures)
      if (!isBroken(f, a.slot))
        spot(a.x, a.z, a.w * 1.55 + 0.47, a.d * 1.55 + 0.47);
    for (const z of f.zombies)
      spot(z.x, z.z, z.dead ? 2.16 : 1.28, 1.02, z.angle);
    for (const a of f.players) {
      if (a.car >= 0 || a.dead) continue;
      const { x, z } = actors?.get(a.id)?.g.position ?? a;
      spot(x, z, 1.35, 1.07);
    }
    for (const a of f.cars) if (a.hp) spot(a.x, a.z, 5.25, 2.77, a.yaw);
    for (const a of f.barrels) if (a.hp) spot(a.x, a.z, 1.39, 1.26);
    for (const a of f.objects)
      if (a.kind !== "glass" && !a.timer) spot(a.x, a.z, 1.09, 1.02);
    layer.count = index;
    layer.instanceMatrix.needsUpdate = true;
    const figures = [...f.players, ...f.zombies];
    for (const { sign, size } of signs) {
      const at = sign.position;
      sign.visible = !figures.some((a) => {
        const x = at.x - a.x,
          z = at.z - a.z,
          u = x * s + z * co;
        return (
          u > 0 &&
          (u - size.x * Math.abs(s) - size.z * Math.abs(co)) * Math.tan(pitch) <
            at.y + size.y &&
          Math.abs(x * co - z * s) <
            size.x * Math.abs(co) +
              size.z * Math.abs(s) +
              ("car" in a && a.car >= 0 ? 2.1 : 0.51)
        );
      });
    }
  };
}
