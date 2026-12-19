import * as T from "three";
import {
  fixtures,
  empty,
  type Frame,
  type Point,
  dist,
} from "@serverbros/shared";
import { surfaceY } from "./pavement";

const wood = [0x884022, 0xd58443, 0xeca75a, 0x493333];
const palette: Record<string, number[]> = {
  bench: wood,
  barricade: [0xf37926, 0xffedde, 0x363344, 0xe25b20],
  fruit: [...wood, 0xfc3621, 0x8bc72b, 0xffac20],
  planter: [0x94492f, 0xeb9271, 0x71412d, 0x598831, 0xf2bd43],
  ammo: [...wood, 0x32353a, 0xffbb33],
  atm: [0x226568, 0x3e454f, 0x8ab4b8, 0x17444c, 0x232339],
  soda: [0x841f2e, 0x383440, 0x95afb7, 0xdd3020, 0x73bd52, 0xffb923, 0x00baba],
};
// One additional draw, even if the whole block goes up. Damage and landing
// positions are deterministic so a late joiner sees the same wreckage. No
// rigid bodies/pickups are spawned per splinter and fragments never block play.
export function streetDamage(
  world: T.Scene,
  blocks: T.Group[],
  barrels: number,
) {
  const layer = new T.InstancedMesh(
    new T.BoxGeometry(1, 1, 1),
    new T.MeshStandardMaterial({ roughness: 0.9 }),
    fixtures.length * 32 + barrels * 7,
  );
  layer.name = "Schutt und Fundstücke";
  layer.frustumCulled = false;
  layer.receiveShadow = true;
  layer.count = 0;
  layer.instanceMatrix.setUsage(T.DynamicDrawUsage);
  const color = new T.Color(),
    bit = new T.Object3D();
  layer.setColorAt(0, color);
  layer.instanceColor!.setUsage(T.DynamicDrawUsage);
  world.add(layer);
  // The orange core cools into low-poly smoke. The plume is depth-tested,
  // unlike a full-screen flash that would silhouette players behind a wall.
  const plume = new T.InstancedMesh(
    new T.IcosahedronGeometry(1),
    new T.MeshBasicMaterial(),
    16 * barrels,
  );
  plume.name = "Druckwelle";
  plume.frustumCulled = false;
  plume.instanceMatrix.setUsage(T.DynamicDrawUsage);
  plume.setColorAt(0, color);
  plume.instanceColor!.setUsage(T.DynamicDrawUsage);
  plume.count = 0;
  world.add(plume);
  let n = 0;
  function put(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    paint: number,
    yaw = 0,
    roll = 0,
    pitch = 0,
  ) {
    bit.position.set(x, y, z);
    bit.rotation.set(pitch, yaw, roll);
    bit.scale.set(w, h, d);
    bit.updateMatrix();
    layer.setMatrixAt(n, bit.matrix);
    layer.setColorAt(n++, color.setHex(paint));
  }
  const parts = fixtures.map((o) => {
    const g = blocks[o.slot],
      mesh = g.children[0] as T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>;
    return { o, g, paint: mesh.material.color };
  });
  return (f: Frame, me: Point, phase: number, still: boolean) => {
    n = 0;
    for (const { o, g, paint } of parts) {
      const { slot, kind, x, z, w, d } = o,
        change = f.damage[slot];
      g.visible = change?.hp !== 0;
      if (!change) {
        paint.setHex(0xffffff);
        g.rotation.set(0, 0, 0);
        continue;
      }
      const age = (f.time + phase - change.at) / 30,
        spent = empty(f, slot);
      if (change.hp) {
        const damage = 1 - change.hp / o.fixture!.hp;
        paint.setHex(
          spent
            ? 0x898994
            : damage > 0.5
              ? 0xc1a593
              : damage
                ? 0xeed6c8
                : 0xffffff,
        );
        g.rotation.z =
          !still && damage && age < 0.3
            ? Math.sin(age * 40) * (0.3 - age) * 0.18
            : 0;
        if (dist(me, o) > 22) continue;
        if (spent) {
          const top =
            kind === "fruit" ? 2.061 : kind === "ammo" ? 1.071 : 2.067;
          // Red stock light and an empty indicator on the lid.
          put(x, top, z, 0.49, 0.038, 0.15, 0x442f36);
          put(x, top + 0.018, z, 0.37, 0.036, 0.058, 0xff4526);
        }
        if (!damage) continue;
        // Scorched holes and split edges, readable even with motion disabled.
        const height =
          kind === "bench"
            ? 0.57
            : kind === "barricade"
              ? 0.68
              : kind === "planter"
                ? 0.425
                : kind === "ammo"
                  ? 0.51
                  : kind === "fruit"
                    ? 0.675
                    : 1.168;
        for (let j = 0; j < Math.ceil(damage * 5); j++) {
          const u = x + Math.sin(j * 4 + slot) * w * 0.326,
            y = height + Math.cos(j * 2.7) * 0.09;
          for (const side of [-1, 1]) {
            const v =
              z +
              side *
                (d / 2 + (kind === "soda" || kind === "atm" ? 0.088 : 0.008));
            put(u, y, v, 0.156, 0.085, 0.043, 0x452a29, 0, j * 0.9);
            put(
              u,
              y,
              v + side * 0.021,
              0.097,
              0.083,
              0.024,
              0x1e1b25,
              0,
              j * 0.9,
            );
          }
        }
        continue;
      }
      if (dist(me, o) > 22) continue;
      const colors = palette[kind],
        cash = kind === "atm" && !change.used,
        metal = o.fixture!.material === "metal";
      const floor = surfaceY(x, z);
      // A bent plinth and the remains of the cabinet; loose paper flutters down later.
      put(
        x,
        floor + 0.031,
        z,
        w * 0.82,
        0.061,
        d * 0.75,
        metal ? 0x252237 : 0x684433,
        0.067,
      );
      for (let j = 0; j < 22; j++) {
        const angle = j * 2.4 + slot * 1.7,
          r = 0.38 + 0.82 * (0.5 + 0.5 * Math.sin(j * 7.9 + slot));
        const note = cash && j >= 16,
          round = kind === "fruit" && j % colors.length >= 4;
        const t = still
          ? 1
          : Math.min(1, Math.max(0, age / (note ? 1.36 : 0.48 + r * 0.39)));
        const travel = r * t * (2 - t),
          u = x + Math.cos(angle) * travel * Math.max(0.95, w * 0.73),
          v = z + Math.sin(angle) * travel;
        const loft =
          (1 - t) * (metal ? 1.18 : 0.82) +
          Math.sin(Math.PI * t) * (0.44 + 0.58 * r);
        const y = surfaceY(u, v) + 0.05 + (j % 4) * 0.014 + loft;
        const size = round
          ? 0.139
          : j % 5 === 0
            ? 0.493
            : 0.138 + 0.044 * (j % 4);
        put(
          u,
          y,
          v,
          note ? 0.237 : size,
          note ? 0.02 : round ? 0.138 : 0.077,
          note ? 0.126 : round ? 0.14 : 0.109,
          note ? 0x78df94 : colors[j % colors.length],
          angle + t * 2,
          (1 - t) * angle,
          (1 - t) * 6,
        );
      }
      if (cash) {
        const y = floor + 0.406 + (still ? 0 : Math.sin(age * 5) * 0.064);
        for (let j = 0; j < 3; j++) {
          put(
            x,
            y + j * 0.078,
            z,
            0.563,
            0.073,
            0.293,
            [0x389868, 0x52cf76, 0x99ec8d][j],
            0.21 * j,
          );
          put(x, y + j * 0.078, z, 0.108, 0.083, 0.31, 0xffe6a1, 0.21 * j);
        }
      }
    }
    let clouds = 0;
    for (const o of f.barrels) {
      if (!o.reset || dist(o, me) > 20) continue;
      const ground = surfaceY(o.x, o.z);
      for (let j = 0; j < 7; j++) {
        const a = j * 2.35 + o.x,
          r = j === 0 ? 0 : 0.26 + 0.05 * j;
        put(
          o.x + r * Math.sin(a),
          ground + 0.018 + j * 0.002,
          o.z + r * Math.cos(a),
          j ? 0.38 : 0.86,
          0.024,
          j ? 0.22 : 0.68,
          j % 2 ? 0x483a35 : 0x312c31,
          a,
        );
      }
      if (still) continue;
      const seconds = (390 - o.reset + phase) / 30;
      if (seconds > 1.49) continue;
      for (let j = 0; j < 16; j++) {
        const a = j * 2.4 + o.x,
          t = seconds - (j % 5) * 0.032;
        if (t < 0 || t >= 1.32) continue;
        const radius =
          Math.min(0.97, 0.22 + t * 3.4) *
          (j % 3 === 0 ? 0.73 : 0.51) *
          Math.min(1, (1.32 - t) * 2.1);
        const reach = Math.min(1, t * 3.5) * (0.35 + (j % 4) * 0.233);
        bit.position.set(
          o.x + reach * Math.sin(a) + t * t * 0.36,
          ground + 0.59 + t * (1.46 + (j % 4) * 0.49),
          o.z + reach * Math.cos(a),
        );
        bit.scale.set(radius, radius * 1.14, radius);
        bit.rotation.set(a + t * 1.6, a, -a + t * 2);
        bit.updateMatrix();
        const heat = t + (j % 3) * 0.065;
        const tint =
          heat < 0.13
            ? 0xfff9ad
            : heat < 0.28
              ? 0xffbb29
              : heat < 0.415
                ? 0xfa5722
                : heat < 0.54
                  ? 0xb94223
                  : j % 2
                    ? 0x57494b
                    : 0x423e46;
        plume.setMatrixAt(clouds, bit.matrix);
        plume.setColorAt(clouds++, color.setHex(tint));
      }
    }
    plume.count = clouds;
    if (clouds) {
      plume.instanceMatrix.needsUpdate = true;
      plume.instanceColor!.needsUpdate = true;
    }
    layer.count = n;
    if (n) {
      layer.instanceMatrix.needsUpdate = true;
      layer.instanceColor!.needsUpdate = true;
    }
  };
}
