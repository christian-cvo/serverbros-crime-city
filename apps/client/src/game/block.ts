import { bankomat, vending, supplyCrate, fruitBarrow } from "./equipment";
import { junctions } from "./cityLife";
import { townhouse, tree } from "./architecture";
import { shop, lunch, patioTables } from "./storefronts";
import { drum } from "./facade";
import { counter, marquees, storeWall } from "./business";
import { cargo, chimney, crane } from "./docks";
import { pavement, surfaceY } from "./pavement";
import * as T from "three";
import { box, orb, part, bake } from "./shapes";
import { parkedCar } from "./cars";
import { muzzleFlash } from "./muzzle";
import { dress } from "./outfits";
import { Footwork } from "./footwork";
import {
  arenaSkin,
  solids,
  stores,
  columns,
  avenues,
  junctionZ,
  avenue,
  pavementWidth,
  place,
} from "@serverbros/shared";
const dark = 0x202b49,
  white = 0xfff3dc,
  red = 0xf43937,
  gold = 0xffab0a;
// Street furniture is in the static batch. Low planting stays on the private
// setbacks, and lamp posts sit in the gaps at the ends of parking rows.
function boulevard(floor: T.Group) {
  for (const z of avenues)
    for (const { x, w } of columns)
      for (const q of [-1, 1]) {
        const side = z + q * (avenue / 2 + 0.55),
          u = x + q * (w / 2 - 3.77);
        box(floor, u, 0.36, side, 0.224, 0.5, 0.224, dark);
        box(floor, u, 1.94, side, 0.084, 3.68, 0.084, 0x38456b);
        box(floor, u, 3.76, side - q * 0.52, 0.09, 0.092, 1.13, dark);
        box(floor, u, 3.75, side - q * 1.14, 0.37, 0.135, 0.79, dark);
        box(floor, u, 3.658, side - q * 1.14, 0.287, 0.065, 0.69, 0xffedab);
        box(floor, u, 2.4, side, 0.789, 0.876, 0.103, white);
        box(floor, u, 2.4, side, 0.706, 0.795, 0.118, 0x0d87cb);
        for (const t of [-1, 1]) {
          const a = side + t * 0.064;
          box(floor, u - 0.132 * t, 2.4, a, 0.091, 0.535, 0.018, white);
          box(floor, u + 0.126 * t, 2.502, a, 0.091, 0.254, 0.018, white);
          for (const y of [2.403, 2.623])
            box(floor, u, y, a, 0.273, 0.088, 0.018, white);
        }
        const v = z + q * (avenue / 2 + pavementWidth + 0.55);
        for (const t of [-1, 1]) {
          const a = x + t * (w / 2 - pavementWidth - 2.57);
          box(floor, a, 0.142, v, 3.86, 0.088, 0.756, 0xf3dbbb);
          box(floor, a, 0.198, v, 3.75, 0.052, 0.629, 0x579f47);
          for (let j = 0; j < 7; j++) {
            const b = a + (j - 3) * 0.493;
            const bush = part(
              floor,
              new T.IcosahedronGeometry(1),
              b,
              0.257,
              v,
              [0x08b865, 0x86df43, 0x00a87a][j % 3],
            );
            bush.scale.set(0.454, 0.221 + (j % 3) * 0.069, 0.369);
            bush.rotation.y = j;
            if (j % 2)
              box(
                floor,
                b + 0.06,
                0.517,
                v - q * 0.179,
                0.121,
                0.128,
                0.14,
                j === 3 ? 0xffefa4 : 0xff5145,
              ).rotation.z = 0.56;
          }
        }
      }
}
// Shade and scalloped canvas form a single occluder per table. Leave the low
// furniture in the floor batch so it still reads when the canopy fades away.
function parasol(scene: T.Scene, x: number, z: number) {
  const shade = new T.Group();
  shade.name = "frontage";
  shade.position.set(x, 2.1, z);
  box(shade, 0, -0.51, 0, 0.043, 1.3, 0.043, white);
  const arc = Math.PI / 5;
  for (let n = 0; n < 10; n++) {
    const angle = n * arc,
      hue = n % 2 ? white : x < -4 ? 0xf09213 : 0xd43a25;
    part(
      shade,
      new T.CylinderGeometry(0.068, 1.01, 0.36, 1, 1, true, angle, arc),
      0,
      0.13,
      0,
      hue,
    );
    part(
      shade,
      new T.CylinderGeometry(1.01, 1.02, 0.117, 1, 1, true, angle, arc),
      0,
      -0.106,
      0,
      hue,
    );
  }
  part(shade, new T.CylinderGeometry(0.059, 0.093, 0.11, 8), 0, 0.339, 0, gold);
  bake(shade).material.side = T.DoubleSide;
  scene.add(shade);
}
export function street(scene: T.Scene) {
  const floor = new T.Group();
  scene.add(floor);
  const blocks: T.Group[] = [];
  pavement(scene, floor);
  let seed = 84;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  boulevard(floor);
  // Traffic cones belong inside the works yard, not in the driving lane.
  for (const offset of [24, 24.7, 27, 32, 32.7]) {
    const { x, z } = place(offset, -18.34);
    box(floor, x, 0.136, z, 0.4, 0.078, 0.4, dark);
    part(
      floor,
      new T.CylinderGeometry(0.035, 0.18, 0.53, 12),
      x,
      0.435,
      z,
      0xff5609,
    );
    part(
      floor,
      new T.CylinderGeometry(0.092, 0.12, 0.1, 12),
      x,
      0.465,
      z,
      white,
    );
  }
  for (const b of solids) {
    const g = new T.Group();
    scene.add(g);
    blocks.push(g);
    g.position.set(b.x, 0, b.z);
    const { i, w, d } = b;
    if (b.kind === "bench") {
      const x = 0,
        z = 0;
      for (const q of [-1, 1])
        box(g, x + q * 0.87, 0.35, z, 0.084, 0.53, 0.42, dark);
      for (let j = -1; j <= 1; j++)
        box(g, x, 0.62, z + 0.18 * j, 2.05, 0.082, 0.14, 0xd17437);
      for (const q of [-1, 1]) {
        box(g, q * 0.813, 0.835, 0, 0.074, 0.073, 0.53, dark);
        box(g, q * 0.813, 0.674, 0.197, 0.069, 0.365, 0.059, dark);
        box(g, q * 0.813, 0.84, -0.228, 0.065, 0.63, 0.064, dark);
      }
      for (const v of [0.85, 1.055])
        box(g, x, v, z - 0.27, 2.05, 0.17, 0.07, 0xfa9444);
    }

    if (b.kind === "barricade") {
      const x = 0,
        z = 0;
      box(g, x, 0.67, z, 2.18, 0.24, 0.14, white);
      for (let n = -2; n <= 2; n++)
        box(g, x + 0.39 * n, 0.67, z, 0.19, 0.244, 0.145, 0xff4a21).rotation.z =
          -0.42;
      for (const q of [-1, 1]) {
        box(g, x + 0.82 * q, 0.38, z, 0.09, 0.59, 0.22, dark);
        box(g, x + 0.82 * q, 0.852, z, 0.137, 0.134, 0.139, dark);
        part(
          g,
          new T.CylinderGeometry(0.086, 0.098, 0.141, 8),
          x + 0.82 * q,
          0.983,
          z,
          gold,
        );
      }
    }

    if (b.kind === "planter") {
      const x = 0,
        z = 0;
      box(g, x, 0.36, z, 1.88, 0.5, 0.75, 0xe88149, 0.062, 1);
      box(g, x, 0.605, z, 1.93, 0.105, 0.788, 0xffedc4);
      for (let j = 0; j < 7; j++) {
        const u = (j - 3) * 0.249,
          v = (j % 2 ? 1 : -1) * 0.125;
        part(
          g,
          new T.DodecahedronGeometry(0.273),
          u,
          0.767,
          v,
          [0x10ac58, 0x93d833, 0x51c943][j % 3],
        );
        part(
          g,
          new T.IcosahedronGeometry(0.117),
          u,
          0.998,
          v,
          [red, white, gold][j % 3],
        );
      }
    }

    if (b.kind === "wall" || b.kind === "counter") {
      const h = b.kind === "wall" ? 2.65 : 1.04;
      box(g, 0, h / 2, 0, w, h, d, stores[i].paint);
      box(g, 0, h, 0, w + 0.07, 0.11, d + 0.07, white);
      if (b.kind === "counter") counter(g, i);
      else storeWall(g, i, w, d);
    }
    if (b.kind === "villa") {
      if (b.z > 0) g.rotation.y = Math.PI;
      townhouse(g, i);
    }
    if (b.kind === "container") cargo(g, i);
    if (b.kind === "crane") crane(g);
    if (b.kind === "stack") chimney(g);
    if (b.kind === "house") {
      if (b.z > 0) g.rotation.y = Math.PI;
      shop(g, i, w);
      if (i === 0)
        for (const { x, z: patio } of patioTables) {
          if (x < -4) parasol(scene, x, patio);
          drum(floor, x, 0.17, patio, 0.326, 0.128, 0xa5382c);
          drum(floor, x, 0.505, patio, 0.083, 0.792, white, 8);
          drum(floor, x, 0.902, patio, 0.536, 0.139, red);
          drum(floor, x, 0.981, patio, 0.544, 0.061, 0xff945d);
          lunch(floor, x, 1.016, patio);
          for (const q of [-1, 1]) {
            const u = x + q * 0.789;
            drum(floor, u, 0.156, patio, 0.223, 0.118, dark, 8);
            drum(floor, u, 0.371, patio, 0.062, 0.374, 0xacc5db, 8);
            drum(floor, u, 0.562, patio, 0.211, 0.116, white, 10);
            drum(floor, u, 0.642, patio, 0.229, 0.116, red, 10);
          }
        }
    }
    if (b.kind === "tree")
      tree(g, i, b.z < -junctionZ && Math.abs(b.x) < 14, rand);
    if (b.kind === "car") {
      g.position.y = surfaceY(b.x, b.z);
      parkedCar(g, i);
      continue;
    }
    if (b.kind === "soda") vending(g, i);
    if (b.kind === "atm") bankomat(g);
    if (b.kind === "ammo") supplyCrate(g, i);
    if (b.kind === "fruit") fruitBarrow(g, i);
    bake(g);
  }
  marquees(scene, floor);
  for (const { x, z } of junctions) {
    box(floor, x, 1.5, z, 0.081, 3, 0.081, dark);
    box(floor, x, 0.197, z, 0.208, 0.387, 0.219, dark);
    box(floor, x, 2.84, z, 0.41, 1.14, 0.36, 0x282736, 0.04, 1);
    for (let i = 0; i < 3; i++) {
      const y = 3.16 - i * 0.31;
      part(
        floor,
        new T.CylinderGeometry(0.131, 0.13, 0.042, 10),
        x,
        y,
        z + 0.189,
        [0x69232b, 0x7d5222, 0x1e5048][i],
      ).rotation.x = Math.PI / 2;
      box(floor, x, y + 0.135, z + 0.246, 0.31, 0.039, 0.159, dark);
    }
    box(floor, x, 3.47, z, 0.49, 0.09, 0.61, gold);
    for (const q of [-1, 1])
      box(floor, x + q * 0.223, 2.833, z - 0.011, 0.058, 1.156, 0.39, gold);
    box(floor, x, 2.254, z, 0.487, 0.065, 0.406, gold);
  }
  for (let j = 0; j < 220; j++) {
    const x = rand() * 25 - 12.5,
      z = -19 - rand() * 11;
    if (
      Math.abs(x) < 0.92 ||
      Math.abs(z + 23) < 0.93 ||
      Math.hypot(x, z + 23) < 2.33 ||
      Math.abs(Math.hypot(x / 10.1, (z + 25) / 4.55) - 1) < 0.18
    )
      continue;
    const lawn = place(x, z);
    box(floor, x, 0.154, lawn.z, 0.038, 0.127, 0.061, 0x10ae68).rotation.z =
      0.34;
    if (j % 3 === 0)
      box(
        floor,
        x - 0.024,
        0.223,
        lawn.z,
        0.109,
        0.081,
        0.099,
        [gold, white, 0xfe4c59][(j % 5) % 3],
      );
  }
  bake(floor);
  return blocks;
}
export function avatar(skinId: string) {
  const skin = arenaSkin(skinId);
  const g = new T.Group();
  g.name = skin;
  const wardrobe = dress(g, skin);
  // Separate silhouettes, all articulated at the same grip. The end of each
  // barrel is also a world-space socket for the flash and tracers.
  const gun = new T.Group(),
    slide = new T.Group(),
    pump = new T.Group(),
    casing = new T.Group();
  const bodies = [new T.Group(), new T.Group(), new T.Group()];
  const [pistol, smg, shotgun] = bodies;
  const muzzle = muzzleFlash(),
    port = new T.Object3D();
  const steel = 0xabc8e5,
    iron = 0x29304d,
    black = 0x151329,
    mint = 0x2ef5e0,
    cherry = 0xff4837;
  // Keep the entire mechanism in grip space: the hands, cycling pieces,
  // ejection port and muzzle all follow the same prop scale.
  gun.scale.setScalar(0.82);
  g.add(gun);
  gun.add(...bodies, slide, pump, casing, port);
  function rod(
    group: T.Group,
    from: number,
    to: number,
    y: number,
    r: number,
    color: number,
    z = 0,
  ) {
    part(
      group,
      new T.CylinderGeometry(r, r, to - from, 12),
      (from + to) / 2,
      y,
      z,
      color,
    ).rotation.z = Math.PI / 2;
  }
  function rim(group: T.Group, x: number, y: number, r: number) {
    // Thick outlined cuffs, colour coded by the silhouette; keep the exact tip.
    const band = group === pistol ? gold : group === smg ? mint : cherry;
    rod(group, x - 0.115, x - 0.068, y, r * 1.23, black);
    rod(group, x - 0.1, x - 0.072, y, r * 1.31, band);
    rod(group, x - 0.072, x, y, r * 1.25, steel);
    const face = x + 0.003;
    rod(group, x, face, y, r * 0.87, black);
    return new T.Vector3(face, y, 0);
  }
  // The grip and guard remain fixed when the slide cycles.
  box(gun, -0.013, -0.089, 0, 0.175, 0.316, 0.171, iron, 0.033).rotation.z =
    -0.16;
  box(gun, 0.143, -0.064, 0, 0.18, 0.036, 0.091, dark, 0.01);
  box(gun, 0.217, -0.024, 0, 0.046, 0.09, 0.082, dark, 0.013);
  box(gun, 0.119, -0.026, 0, 0.026, 0.072, 0.036, steel).rotation.z = 0.28;
  for (const s of [-1, 1]) {
    box(gun, -0.011, -0.128, s * 0.084, 0.115, 0.183, 0.017, black).rotation.z =
      -0.16;
    for (let j = 0; j < 4; j++)
      box(
        gun,
        -0.018 + j * 0.004,
        -0.196 + j * 0.039,
        s * 0.094,
        0.099,
        0.009,
        0.006,
        0x444555,
      ).rotation.z = 0.16;
  }
  bake(gun);
  gun.add(muzzle);
  // Gunmetal slide, recessed chamber, brass accents and glowing sight pair.
  box(pistol, 0.184, 0.023, 0, 0.635, 0.138, 0.191, iron, 0.029);
  rod(pistol, 0.12, 0.566, 0.117, 0.077, black);
  const pistolTip = rim(pistol, 0.599, 0.117, 0.085);
  box(slide, 0.172, 0.135, 0, 0.679, 0.152, 0.213, 0x5264a3, 0.024);
  box(slide, -0.103, 0.23, 0, 0.081, 0.045, 0.147, black, 0.009);
  box(slide, 0.453, 0.227, 0, 0.042, 0.043, 0.058, red, 0.009);
  for (let i = 0; i < 4; i++)
    box(
      slide,
      -0.128 + i * 0.042,
      0.15,
      0,
      0.017,
      0.106,
      0.217,
      black,
    ).rotation.z = -0.18;
  box(slide, 0.177, 0.212, 0, 0.161, 0.014, 0.112, iron);
  box(slide, 0.192, 0.22, 0, 0.094, 0.009, 0.071, steel);
  for (const s of [-1, 1]) {
    box(slide, 0.226, 0.103, 0.106 * s, 0.516, 0.026, 0.009, 0xffc122);
    box(slide, 0.267, 0.194, 0.099 * s, 0.411, 0.013, 0.012, 0x9fe5ff);
    box(slide, -0.145, 0.233, s * 0.05, 0.01, 0.025, 0.024, 0xfcf0a3);
    box(pistol, -0.039, 0.044, 0.098 * s, 0.083, 0.024, 0.021, black);
    for (let i = 0; i < 3; i++)
      box(
        slide,
        0.338 + i * 0.036,
        0.153,
        0.107 * s,
        0.017,
        0.041,
        0.009,
        black,
      ).rotation.z = -0.21;
  }
  box(pistol, 0.338, -0.044, 0, 0.172, 0.037, 0.166, black);
  box(slide, 0.161, 0.225, 0, 0.157, 0.013, 0.074, steel);
  pistol.scale.set(0.89, 1.04, 1.05);
  slide.scale.copy(pistol.scale);
  bake(slide);
  // Small carbine: open stock, illuminated sight, ribbed barrel shroud.
  for (const y of [0.014, 0.1])
    box(smg, -0.225, y, -0.034, 0.244, 0.044, 0.108, steel, 0.012).rotation.set(
      0,
      -0.205,
      0.14,
    );
  box(smg, -0.332, 0.042, -0.06, 0.088, 0.205, 0.141, black, 0.035);
  box(smg, 0.151, 0.078, 0, 0.722, 0.211, 0.253, iron, 0.031);
  box(smg, 0.25, -0.028, 0, 0.184, 0.166, 0.192, black, 0.024);
  box(smg, 0.39, 0.082, 0, 0.204, 0.221, 0.263, 0x0c9d9a, 0.024);
  box(smg, 0.018, 0.205, 0, 0.4, 0.058, 0.176, black, 0.012);
  box(smg, 0.103, 0.293, 0, 0.091, 0.11, 0.15, 0x55ffe0, 0.018);
  for (const side of [-1, 1]) {
    box(smg, 0.091, 0.296, 0.086 * side, 0.152, 0.127, 0.032, iron, 0.01);
    box(smg, -0.046, 0.078, 0.13 * side, 0.23, 0.041, 0.018, mint, 0.006);
  }
  box(smg, 0.09, 0.355, 0, 0.139, 0.032, 0.192, black, 0.008);
  rod(smg, 0.465, 0.863, 0.096, 0.1, black);
  for (let i = 0; i < 5; i++)
    rod(smg, 0.506 + i * 0.049, 0.53 + i * 0.049, 0.096, 0.113, steel);
  rod(smg, 0.765, 0.802, 0.096, 0.105, mint);
  const smgTip = rim(smg, 0.894, 0.096, 0.11);
  for (let i = 0; i < 5; i++) {
    box(smg, 0.288 + i * 0.043, 0.19, 0, 0.022, 0.033, 0.171, black);
    box(
      smg,
      0.303 + i * 0.037,
      0.113,
      0,
      0.017,
      0.094,
      0.267,
      black,
    ).rotation.z = -0.28;
  }
  box(smg, 0.191, 0.132, 0, 0.178, 0.068, 0.261, black);
  box(smg, 0.28, 0.158, 0, 0.051, 0.021, 0.267, steel);
  box(smg, -0.334, 0.044, -0.06, 0.047, 0.17, 0.151, iron);
  const bolt = new T.Group();
  gun.add(bolt);
  box(bolt, 0.132, 0.124, 0, 0.092, 0.057, 0.342, steel, 0.012);
  bake(bolt);
  // Walnut, a blued receiver and a separate handguard on the action.
  box(
    shotgun,
    -0.207,
    0.057,
    -0.034,
    0.286,
    0.132,
    0.149,
    0xcb4023,
    0.042,
  ).rotation.set(0, -0.194, 0.123);
  box(shotgun, -0.326, 0.044, -0.06, 0.087, 0.219, 0.142, black, 0.028);
  box(shotgun, 0.086, 0.07, 0, 0.548, 0.218, 0.221, 0x422340, 0.028);
  box(shotgun, 0.122, 0.179, 0, 0.496, 0.047, 0.155, iron, 0.012);
  rod(shotgun, 0.31, 1.161, 0.126, 0.075, iron);
  rod(shotgun, 0.225, 0.963, -0.014, 0.055, black);
  rod(shotgun, 0.948, 0.992, -0.014, 0.06, steel);
  box(shotgun, 0.933, 0.061, 0, 0.054, 0.264, 0.141, steel, 0.018);
  box(shotgun, 1.098, 0.214, 0, 0.056, 0.043, 0.052, gold);
  const shotgunTip = rim(shotgun, 1.19, 0.126, 0.086);
  for (let i = 0; i < 3; i++)
    rod(shotgun, -0.118, -0.005, 0.014 + i * 0.058, 0.023, gold, 0.119);
  box(pump, 0.556, -0.029, 0, 0.346, 0.156, 0.211, 0xfd6824, 0.04);
  for (let i = 0; i < 6; i++)
    box(
      pump,
      0.421 + i * 0.052,
      -0.026,
      0,
      0.022,
      0.153,
      0.217,
      0x853032,
      0.01,
    );
  box(shotgun, 0.14, 0.132, 0, 0.213, 0.077, 0.229, black);
  box(shotgun, 0.154, 0.132, 0, 0.142, 0.054, 0.233, steel);
  box(shotgun, 0.225, 0.056, 0, 0.213, 0.022, 0.229, cherry);
  box(
    shotgun,
    -0.273,
    0.069,
    -0.053,
    0.103,
    0.119,
    0.162,
    0xa44c2d,
    0.018,
    1,
  ).rotation.set(0, -0.194, 0.123);
  box(shotgun, 0.612, 0.202, 0, 0.735, 0.021, 0.059, 0xffbc2b);
  for (let i = 0; i < 4; i++)
    box(shotgun, 0.317 + 0.18 * i, 0.194, 0, 0.043, 0.018, 0.062, black);
  for (let i = 0; i < 3; i++)
    rod(shotgun, -0.164, -0.055, 0.014 + i * 0.058, 0.023, cherry, 0.119);
  bake(pump);
  for (const body of bodies) bake(body);
  // Convert the actual face centers to the common grip space, including the
  // pistol's non-uniform scale. Never maintain a second set of offsets in pose().
  const tips = [pistolTip, smgTip, shotgunTip].map((point, i) => {
    bodies[i].updateMatrix();
    return point.applyMatrix4(bodies[i].matrix);
  });
  function mag() {
    const m = new T.Group();
    gun.add(m);
    box(m, 0, 0, 0, 0.155, 0.352, 0.129, 0x43475a, 0.018);
    box(m, 0, -0.172, 0, 0.18, 0.063, 0.149, 0xffa820, 0.014);
    box(m, 0, 0.145, 0, 0.16, 0.041, 0.134, 0xaab5c2);
    for (let i = 0; i < 3; i++)
      box(m, 0, -0.074 + i * 0.071, 0, 0.082, 0.026, 0.137, 0x1b2233);
    bake(m);
    return m;
  }
  const clip = mag(),
    spare = mag();
  // One reusable mesh outside the gun pivot, so a dropped magazine does not
  // follow a turning muzzle, and still shares the owning rig's lifetime.
  const spent = mag();
  g.add(spent);
  spent.visible = false;
  box(casing, 0, 0, 0, 0.185, 0.104, 0.104, 0xe53a1a, 0.035);
  box(casing, -0.09, 0, 0, 0.047, 0.112, 0.112, gold, 0.02);
  bake(casing);
  const fish = new T.Group();
  g.add(fish);
  orb(fish, 0.96, 1.16, 0, 0.55, 0.23, 0.14, 0x43d2bd);
  orb(fish, 0.5, 1.16, 0, 0.13, 0.29, 0.07, gold);
  for (const q of [-1, 1])
    orb(fish, 1.27, 1.21, 0.113 * q, 0.055, 0.055, 0.03, dark);
  for (const q of [-1, 1]) {
    orb(fish, 1.286, 1.23, 0.132 * q, 0.029, 0.03, 0.021, white);
    orb(fish, 0.879, 1.12, 0.129 * q, 0.135, 0.064, 0.03, 0x17878f);
  }
  // Swing around the wrist instead of rotating the grip out of the hand.
  for (const o of fish.children) {
    o.position.x -= 0.5;
    o.position.y -= 1.16;
  }
  fish.position.set(0.59, 0.855, -0.041);
  fish.scale.set(1, 1.08, 1.18);
  bake(fish);
  return {
    skin,
    steps: new Footwork(),
    carry: 0,
    shoulder: 0,
    held: -1,
    draw: 0,
    spent,
    ejection: {
      at: -100,
      origin: new T.Vector3(),
      facing: new T.Quaternion(),
      tilt: new T.Quaternion(),
    },
    ...wardrobe,
    clip,
    spare,
    pump,
    bodies,
    tips,
    muzzle,
    port,
    bolt,
    slide,
    casing,
    g,
    gun,
    fish,
  };
}
export function barrel(station = false) {
  const g = new T.Group();
  if (station) {
    box(g, 0, 0.25, 0, 0.91, 0.32, 0.72, dark, 0.08);
    box(g, 0, 0.81, 0, 0.75, 0.99, 0.61, red, 0.08);
    box(g, 0, 1.52, 0, 0.83, 0.68, 0.64, white, 0.085);
    for (const q of [-1, 1]) {
      box(g, 0, 1.59, q * 0.32, 0.63, 0.29, 0.04, dark);
      for (let n = -2; n <= 2; n++)
        box(g, n * 0.103, 1.57, q * 0.344, 0.057, 0.12, 0.023, 0x61dbc5);
    }
    box(g, 0.45, 1.12, 0, 0.11, 0.39, 0.14, dark);
    box(g, 0.54, 0.75, 0, 0.058, 0.88, 0.056, dark);
    box(g, 0.45, 0.36, 0, 0.195, 0.057, 0.061, dark);
    box(g, 0, 1.93, 0, 0.72, 0.093, 0.58, red, 0.025);
    bake(g);
    return g;
  }
  for (const [y, r, h, c] of [
    [0.5, 0.36, 0.97, red],
    [0.5, 0.37, 0.28, gold],
    [0.12, 0.38, 0.07, dark],
    [0.9, 0.38, 0.07, dark],
    [0.99, 0.35, 0.03, 0x793329],
    [1.025, 0.075, 0.05, dark],
  ])
    part(g, new T.CylinderGeometry(r, r, h, 18), 0, y, 0, c);
  for (let j = 0; j < 8; j++) {
    const a = (j * Math.PI) / 4;
    box(
      g,
      Math.sin(a) * 0.37,
      0.5,
      Math.cos(a) * 0.37,
      0.14,
      0.14,
      0.04,
      dark,
    ).rotation.set(0, a, 0.785, "YXZ");
  }
  bake(g);
  return g;
}
export function streetItem(kind: string) {
  const g = new T.Group();
  if (kind === "bin") {
    box(g, 0, 0.49, 0, 0.784, 0.765, 0.605, 0x029b78, 0.052, 1);
    box(g, 0, 0.901, 0, 0.889, 0.137, 0.705, dark, 0.05, 1);
    box(g, 0, 0.988, 0, 0.287, 0.066, 0.132, 0x52667c);
    for (const q of [-1, 1]) {
      box(g, 0, 0.581, 0.306 * q, 0.332, 0.243, 0.047, white);
      box(g, 0, 0.585, 0.338 * q, 0.093, 0.092, 0.032, 0x14b368).rotation.z =
        Math.PI / 4;
      for (const s of [-1, 1])
        box(g, q * 0.29, 0.469, s * 0.307, 0.047, 0.55, 0.033, 0x05785d);
    }
  } else if (kind === "glass") {
    box(g, 0, 1.27, 0, 1.9, 2.38, 0.06, 0x7dc5e5);
    for (let i = 0; i < 2; i++)
      box(g, 0.2 + i * 0.2, 1.5, 0.04, 0.055, 1, 0.05, white).rotation.z =
        -0.43;
  } else if (kind === "hydrant") {
    drum(g, 0, 0.43, 0, 0.146, 0.575, red);
    drum(g, 0, 0.174, 0, 0.201, 0.102, 0xb32c2e);
    drum(g, 0, 0.707, 0, 0.206, 0.076, red);
    part(g, new T.CylinderGeometry(0.091, 0.184, 0.128, 12), 0, 0.8, 0, red);
    drum(g, 0, 0.893, 0, 0.06, 0.07, 0xcd2f31, 6);
    for (const q of [-1, 1]) {
      drum(g, q * 0.172, 0.552, 0, 0.106, 0.166, 0xb5312c, 10).rotation.z =
        Math.PI / 2;
      drum(g, q * 0.25, 0.552, 0, 0.084, 0.085, red, 8).rotation.z =
        Math.PI / 2;
    }
    drum(g, 0, 0.56, 0.14, 0.123, 0.082, red, 10).rotation.x = Math.PI / 2;
    drum(g, 0, 0.56, 0.196, 0.064, 0.043, 0xba2a25, 6).rotation.x = Math.PI / 2;
  } else if (kind === "pad") {
    part(g, new T.CylinderGeometry(0.93, 0.88, 0.18, 24), 0, 0.2, 0, 0x16bfb8);
    part(g, new T.CylinderGeometry(0.77, 0.77, 0.03, 24), 0, 0.31, 0, dark);
    for (const q of [-1, 1])
      box(g, q * 0.18, 0.34, 0, 0.49, 0.02, 0.1, gold).rotation.y = -q * 0.55;
  } else if (kind === "burger") {
    drum(g, 0, 0.595, 0, 0.274, 0.114, 0xff9632);
    drum(g, 0, 0.702, 0, 0.302, 0.116, 0x652638);
    box(g, 0, 0.767, 0, 0.527, 0.049, 0.527, 0xffd341).rotation.y = 0.65;
    drum(g, 0, 0.793, 0, 0.28, 0.061, 0xff4133);
    drum(g, 0, 0.839, 0, 0.304, 0.056, 0x62cc37);
    part(
      g,
      new T.IcosahedronGeometry(0.325, 1),
      0,
      0.911,
      0,
      0xff972d,
    ).scale.y = 0.503;
    for (let i = 0; i < 7; i++) {
      const a = i * 2.4,
        r = i === 0 ? 0 : 0.179;
      part(
        g,
        new T.IcosahedronGeometry(0.026),
        r * Math.sin(a),
        r ? 1.044 : 1.074,
        r * Math.cos(a),
        white,
      ).scale.y = 0.61;
    }
  } else {
    box(g, 0, 0.83, 0, kind === "smg" ? 0.83 : 1.26, 0.15, 0.16, dark);
    box(g, -0.14, 0.65, 0, 0.15, 0.31, 0.14, dark);
    box(g, 0.07, 0.94, 0, 0.76, 0.063, 0.17, gold);
    part(g, new T.CylinderGeometry(0.52, 0.55, 0.09, 18), 0, 0.22, 0, 0x31f8ff);
  }
  const mesh = bake(g);
  if (kind === "glass") {
    mesh.material.opacity = 0.46;
    mesh.material.transparent = true;
    mesh.castShadow = false;
  }
  return g;
}
