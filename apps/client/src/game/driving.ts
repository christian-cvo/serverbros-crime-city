import { surfaceY } from "./pavement";
import * as T from "three";
import type { Frame, Point } from "@serverbros/shared";
import { gearbox } from "./motors";
import { carName } from "./cars";

// The driver has no weapon: use its existing HUD slot, not the road ahead.
export function dashboard(
  ctx: CanvasRenderingContext2D,
  car: Frame["cars"][number],
  i: number,
) {
  const { gear, revs } = gearbox(car),
    kmh = Math.round(30 * 3.6 * Math.abs(car.travel));
  ctx.save();
  ctx.translate(ctx.canvas.width - 233, ctx.canvas.height - 96);
  ctx.fillStyle = "#10172bf3";
  ctx.beginPath();
  ctx.roundRect(0, 0, 217, 80, 11);
  ctx.fill();
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#ffcb55";
  ctx.font = "italic 900 14px system-ui";
  ctx.fillText(carName(i).toUpperCase(), 15, 19);
  ctx.fillStyle = car.hp < 45 ? "#ff785f" : "#a7c3d6";
  ctx.font = "800 12px system-ui";
  ctx.textAlign = "right";
  ctx.fillText(`${car.hp} / 145 HP`, 202, 19);
  ctx.fillStyle = "#fff8e1";
  ctx.font = "italic 900 29px system-ui";
  ctx.fillText(String(kmh), 58, 45);
  ctx.fillStyle = "#bfd1e3";
  ctx.font = "700 12px system-ui";
  ctx.fillText("km/h", 96, 49);
  ctx.fillStyle = car.skid > 0.24 ? "#ff7048" : "#5be7f6";
  ctx.font = "italic 900 12px system-ui";
  ctx.fillText(
    car.skid > 0.24 ? "DRIFT" : car.brake ? "BREMSE" : "GANG",
    168,
    46,
  );
  ctx.beginPath();
  ctx.roundRect(176, 33, 26, 24, 5);
  ctx.fill();
  ctx.fillStyle = "#10172b";
  ctx.textAlign = "center";
  ctx.font = "900 16px system-ui";
  ctx.fillText(gear < 0 ? "R" : String(gear || "N"), 189, 46);
  for (let k = 0; k < 21; k++) {
    ctx.fillStyle =
      k > 1 + revs * 19
        ? "#394660"
        : k < 14
          ? "#62e3f6"
          : k < 18
            ? "#ffbd42"
            : "#ff603c";
    ctx.fillRect(15 + k * 9, 64, 7, 5);
  }
  ctx.restore();
}
// Only draw between neighbouring visible snapshots. Never connect a trail
// through cover, across an unseen section of road or after a respawn.
export function rubberMarks(world: T.Scene) {
  const max = 160,
    marks = new T.InstancedMesh(
      new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
      new T.MeshBasicMaterial({
        color: 0x151220,
        transparent: true,
        opacity: 0.5,
        depthWrite: false,
      }),
      max,
    );
  marks.count = 0;
  marks.frustumCulled = false;
  marks.instanceMatrix.setUsage(T.DynamicDrawUsage);
  world.add(marks);
  const wheel = new T.Object3D();
  const tail = new Map<number, Point>(),
    strips: { x: number; z: number; yaw: number; len: number; tick: number }[] =
      [];
  let last = -1;
  return (f: Frame) => {
    if (f.time === last) return;
    if (f.time - last > 4) tail.clear();
    last = f.time;
    f.cars.forEach((car, i) => {
      const co = Math.cos(car.yaw),
        si = Math.sin(car.yaw);
      for (const side of [-1, 1]) {
        const slot = i * 2 + (side > 0 ? 1 : 0);
        if (!car.hp || car.skid < 0.18) {
          tail.delete(slot);
          continue;
        }
        const next = {
            x: car.x - co * 1.21 - si * side * 0.76,
            z: car.z - si * 1.21 + co * side * 0.76,
          },
          prev = tail.get(slot);
        if (prev) {
          const dx = next.x - prev.x,
            dz = next.z - prev.z,
            len = Math.hypot(dx, dz);
          if (len < 0.08) continue;
          if (len < 1.6)
            strips.push({
              x: prev.x + dx * 0.5,
              z: prev.z + dz * 0.5,
              yaw: -Math.atan2(dz, dx),
              len,
              tick: f.time,
            });
        }
        tail.set(slot, next);
      }
    });
    while (strips.length > max || (strips.length && last - strips[0].tick > 86))
      strips.shift();
    marks.count = strips.length;
    strips.forEach(({ x, z, yaw, len, tick }, k) => {
      wheel.position.set(x, surfaceY(x, z) + 0.016, z);
      wheel.rotation.y = yaw;
      wheel.scale.set(
        len + 0.046,
        1,
        0.147 * Math.min(1, (87 - last + tick) / 28),
      );
      wheel.updateMatrix();
      marks.setMatrixAt(k, wheel.matrix);
    });
    if (marks.count) marks.instanceMatrix.needsUpdate = true;
  };
}
