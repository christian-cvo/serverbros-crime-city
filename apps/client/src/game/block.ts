import { junctions } from "./cityLife";
import { roof, sign, shopWindow, townhouse, tree } from "./architecture";
import { counter, marquees, storeWall } from "./business";
import { cargo, chimney, crane } from "./docks";
import { pavement } from "./pavement";
import * as T from "three";
import { box, orb, part, bake } from "./shapes";
import { parkedCar } from "./cars";
import { solids, stores } from "@serverbros/shared";
const dark = 0x202136,
  white = 0xfff2d5,
  red = 0xe63825,
  glass = 0x26556a,
  gold = 0xffab0a;
export function street(scene: T.Scene) {
  const floor = new T.Group();
  scene.add(floor);
  const blocks: T.Group[] = [];
  pavement(scene, floor);
  let seed = 84;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let x = -13; x <= 13; x++)
    for (const q of [-1, 1])
      box(
        floor,
        x,
        0.035,
        q * 3.45,
        0.99,
        0.14,
        0.23,
        x % 3 === 0 ? red : white,
      );
  for (const x of [-5.2, -4.55, 1.6, 3.3, 4]) {
    const z = x > 3 ? 3 : -3;
    box(floor, x, 0.05, z, 0.4, 0.1, 0.4, dark);
    part(
      floor,
      new T.CylinderGeometry(0.035, 0.18, 0.53, 12),
      x,
      0.35,
      z,
      0xff5609,
    );
    part(
      floor,
      new T.CylinderGeometry(0.092, 0.12, 0.1, 12),
      x,
      0.38,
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
        box(g, x, 0.62, z + 0.18 * j, 2.05, 0.082, 0.14, 0x99512e);
      for (const q of [-1, 1]) {
        box(g, q * 0.813, 0.835, 0, 0.074, 0.073, 0.53, dark);
        box(g, q * 0.813, 0.674, 0.197, 0.069, 0.365, 0.059, dark);
        box(g, q * 0.813, 0.84, -0.228, 0.065, 0.63, 0.064, dark);
      }
      for (const v of [0.85, 1.055])
        box(g, x, v, z - 0.27, 2.05, 0.17, 0.07, 0xbb6a3b);
    }

    if (b.kind === "barricade") {
      const x = 0,
        z = 0;
      box(g, x, 0.67, z, 2.18, 0.24, 0.14, white);
      for (let n = -2; n <= 2; n++)
        box(g, x + 0.39 * n, 0.67, z, 0.19, 0.244, 0.145, 0xe05c1d).rotation.z =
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
      box(g, x, 0.36, z, 1.88, 0.5, 0.75, 0x9a7261, 0.062, 1);
      box(g, x, 0.605, z, 1.93, 0.105, 0.788, 0xf2cc98);
      for (let j = 0; j < 7; j++) {
        const u = (j - 3) * 0.249,
          v = (j % 2 ? 1 : -1) * 0.125;
        part(
          g,
          new T.DodecahedronGeometry(0.273),
          u,
          0.767,
          v,
          [0x417747, 0x8eaa40, 0x568b44][j % 3],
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
      const h = i < 3 ? 2.8 : 4.7;
      townhouse(g, i, h);
      box(g, 0, h / 2, 0, w, h, d, [0xca7556, 0xedd19a, 0x64837a][i % 3]);
      box(g, 0, h, 0, w + 0.22, 0.22, d + 0.22, white);
      for (const side of [-1, 1]) {
        for (const x of [-2, 2])
          for (let y = 1.5; y < h; y += 2) {
            box(g, x, y, side * 2, 1.44, 1.42, 0.11, white);
            box(g, x, y, side * 2.08, 1.3, 1.3, 0.09, glass);
            box(g, x, y, side * 2.14, 0.06, 1.26, 0.04, white);
          }
        box(g, 0, 1.12, side * 2, 0.99, 2.2, 0.11, dark);
        box(
          g,
          0,
          h + 0.5,
          side * 1.04,
          6.45,
          0.16,
          2.45,
          i % 2 ? 0x953c2d : 0x344057,
        ).rotation.x = 0.42 * side;
      }
    }
    if (b.kind === "container") cargo(g, i);
    if (b.kind === "crane") crane(g);
    if (b.kind === "stack") chimney(g);
    if (b.kind === "house") {
      const h = [4, 5.6, 4.8, 5, 4, 5.5][i];
      if (b.z > 0) g.rotation.y = Math.PI;
      box(
        g,
        0,
        h / 2,
        0,
        w,
        h,
        d,
        [0xbf6747, 0x35837e, 0xb45639, 0xa86652, 0xe29d55, 0x58798a][i],
      );
      for (let y = 0.22; y < h - 0.2; y += 0.245) {
        for (let j = 0; j < w / 0.62 - 1; j++) {
          const x =
            -w / 2 + 0.32 + j * 0.62 + (Math.floor(y / 0.245) % 2) * 0.31;
          box(
            g,
            x,
            y,
            2.503,
            0.6,
            0.219,
            0.016,
            [0xb65939, 0x96492e, 0xc96b45, 0xa85134][Math.floor(rand() * 4)],
          );
        }
      }
      for (const side of [-1, 1]) {
        box(g, side * (w * 0.5 - 0.09), h * 0.5, 2.57, 0.105, h, 0.09, dark);
        for (let y = 0.36; y < h; y += 1.3)
          box(g, side * (w * 0.5 - 0.09), y, 2.58, 0.15, 0.06, 0.12, white);
      }
      box(g, 0, h, 0, w + 0.18, 0.22, d + 0.2, white);
      box(g, 0, h + 0.16, 0, w - 0.12, 0.13, d - 0.12, 0x747887);
      box(g, -1, h + 0.49, 0.2, 1.6, 0.59, 1.23, 0xa2aba8);
      roof(g, i, w, h);
      for (const side of [-1, 1]) {
        for (let x = -w / 2 + 0.75; x < w / 2 - 0.2; x += 1.36) {
          if (side === 1)
            shopWindow(g, x, Math.round((x + w / 2 - 0.75) / 1.36), i);
          for (let y = 1.28; y < h - 1; y += 2.6) {
            box(g, x, y, side * 2.52, 1.23, 1.83, 0.12, white);
            box(g, x, y, side * 2.6, 1.1, 1.67, 0.07, glass);
            box(g, x, y - 0.25, side * 2.65, 0.045, 1.15, 0.04, 0x193446);
            box(g, x - 0.32, y + 0.55, side * 2.65, 0.38, 0.16, 0.03, 0x6a9698);
            box(g, x + 0.3, y + 0.55, side * 2.65, 0.32, 0.16, 0.03, 0xffcf80);
            box(g, x, y + 0.31, side * 2.65, 1.11, 0.07, 0.04, white);
            box(g, x, y - 0.85, side * 2.62, 1.31, 0.1, 0.25, white);
          }
        }
        for (let z = -1.52; z < 2; z += 1.52) {
          box(g, (side * w) / 2, 1.42, z, 0.14, 1.92, 1.22, white);
          box(g, side * (w / 2 + 0.09), 1.42, z, 0.09, 1.78, 1.08, glass);
        }
      }
      for (let k = 0; k < 20; k++) {
        const x = ((k - 9.5) * w) / 20,
          c =
            k % 2
              ? white
              : i === 0
                ? red
                : [red, 0x216d64, 0xd3532c, 0x29627b, 0x187769, 0xe58a14][i];
        box(g, x, 2.52, 3, w / 20, 0.115, 1.18, c).rotation.x = 0.32;
        box(g, x, 2.25, 3.54, w / 20, 0.24, 0.14, c, 0.03, 1);
        if (k % 2 === 0) box(g, x, 2.117, 3.54, 0.103, 0.08, 0.096, 0xffd675);
      }
      sign(
        g,
        ["BURGER BROS", "ARCADE", "PIZZA", "GARAGE", "SUNSET CLUB", "HOTEL"][i],
        3.21,
        2.75,
        w - 0.18,
      );
      if (!i) {
        for (const [y, r, hue] of [
          [2.93, 0.68, 0xe58b30],
          [3.1, 0.72, 0x448f33],
          [3.22, 0.7, 0x6a2f21],
          [3.34, 0.73, gold],
          [3.49, 0.68, 0xf7952e],
        ])
          orb(g, 3.42, y, 3, r, y === 3.49 ? 0.32 : 0.126, r, hue);
        for (let k = 0; k < 12; k++)
          orb(
            g,
            3.42 + 0.42 * Math.cos(k * 2),
            3.74,
            3 + 0.42 * Math.sin(k * 2),
            0.048,
            0.02,
            0.029,
            white,
          );
        for (const x of [-5.9, -2.8]) {
          box(floor, x, 0.5, -4.37, 0.095, 0.85, 0.095, dark);
          part(
            floor,
            new T.CylinderGeometry(0.49, 0.488, 0.077, 18),
            x,
            0.94,
            -4.37,
            0x94492e,
          );
          box(floor, x - 0.093, 1, -4.347, 0.435, 0.032, 0.262, white);
          part(
            floor,
            new T.CylinderGeometry(0.095, 0.064, 0.263, 8),
            x + 0.194,
            1.108,
            -4.44,
            red,
          );
          part(
            floor,
            new T.CylinderGeometry(0.11, 0.11, 0.041, 8),
            x + 0.194,
            1.25,
            -4.44,
            white,
          );
          box(
            floor,
            x + 0.2,
            1.326,
            -4.44,
            0.032,
            0.161,
            0.032,
            red,
          ).rotation.z = -0.249;
          for (const q of [-1, 1]) {
            box(floor, x + q * 0.67, 0.35, -4.37, 0.08, 0.57, 0.08, dark);
            orb(floor, x + q * 0.67, 0.63, -4.37, 0.223, 0.06, 0.223, red);
          }
        }
      }
    }
    if (b.kind === "tree") tree(g, i, b.z < -18 && Math.abs(b.x) < 14, rand);
    if (b.kind === "car") {
      parkedCar(g, i);
      continue;
    }
    if (b.kind === "soda") {
      box(g, 0, 1, 0, 1, 1.85, d, red, 0.08);
      box(g, 0, 1, 0.44, 0.84, 1.32, 0.08, dark);
      for (let j = 0; j < 12; j++)
        box(
          g,
          -0.29 + (j % 4) * 0.19,
          0.68 + Math.floor(j / 4) * 0.33,
          0.5,
          0.13,
          0.23,
          0.09,
          [gold, red, 0x00bcec, 0x459043][j % 4],
        );
    }
    bake(g);
  }
  for (const x of [-9.6, 1.45, 7.36]) {
    box(floor, x, 1.9, -3.82, 0.06, 3.66, 0.06, dark);
    box(floor, x, 3.72, -3.42, 0.08, 0.08, 0.86, dark);
    box(floor, x, 3.72, -2.95, 0.32, 0.13, 0.67, dark);
    box(floor, x, 3.636, -2.95, 0.25, 0.06, 0.566, 0xffdc87);
    box(floor, x, 0.279, -3.82, 0.194, 0.389, 0.194, dark);
    box(floor, x + 0.224, 2.522, -3.82, 0.425, 0.737, 0.055, 0x245054);
    for (const y of [2.28, 2.78])
      box(floor, x + 0.224, y, -3.82, 0.427, 0.054, 0.06, 0xffac20);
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
    box(floor, x, 3.47, z, 0.49, 0.09, 0.61, dark);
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
    box(floor, x, 0.154, z, 0.038, 0.127, 0.061, 0x42803b).rotation.z = 0.34;
    if (j % 3 === 0)
      box(
        floor,
        x - 0.024,
        0.223,
        z,
        0.109,
        0.081,
        0.099,
        [gold, white, 0xcb5a43][(j % 5) % 3],
      );
  }
  bake(floor);
  return blocks;
}
export function avatar(local: boolean, skin: string) {
  const g = new T.Group(),
    c =
      (
        {
          lpc_rocco: 0xd64725,
          lpc_milo: 0x15a875,
          lpc_vera: 0x9939ce,
          lpc_nova: 0x2d72bf,
        } as Record<string, number>
      )[skin] ?? (local ? 0x00bafb : 0xff293a),
    s = 0xffad6b;
  const hips = new T.Group();
  g.add(hips);
  const feet = [-1, 1].map((q) => {
    const leg = new T.Group();
    leg.position.set(0, 0.61, q * 0.17);
    hips.add(leg);
    box(leg, 0, -0.25, 0, 0.24, 0.51, 0.245, dark, 0.08);
    box(leg, 0.07, -0.46, 0, 0.45, 0.24, 0.29, c, 0.08);
    box(leg, 0.07, -0.55, 0, 0.46, 0.085, 0.3, white, 0.04);
    bake(leg);
    return leg;
  });
  box(g, 0, 0.87, 0, 0.54, 0.67, 0.59, c, 0.13);
  box(g, -0.3, 0.91, 0, 0.24, 0.52, 0.45, dark, 0.1);
  orb(g, 0, 1.2, 0, 0.357, 0.143, 0.359, c);
  orb(g, 0, 1.56, 0, 0.372, 0.39, 0.38, s);
  orb(g, -0.087, 1.65, 0, 0.354, 0.39, 0.39, dark);
  for (const q of [-1, 1]) {
    orb(g, 0.323, 1.59, q * 0.142, 0.048, 0.083, 0.05, dark);
  }
  if (skin === "lpc_nova" || skin === "lpc_vera") {
    orb(
      g,
      -0.24,
      1.76,
      0,
      0.29,
      0.39,
      0.45,
      skin === "lpc_vera" ? 0x852d22 : dark,
    );
    orb(g, -0.46, 1.51, 0, 0.18, 0.31, 0.2, dark);
  } else if (skin === "lpc_milo") {
    box(g, 0, 1.91, 0, 0.8, 0.29, 0.8, gold, 0.12);
  } else if (local || skin === "lpc_rocco") {
    orb(g, 0, 1.85, 0, 0.425, 0.24, 0.43, c);
    orb(g, 0.33, 1.81, 0, 0.34, 0.05, 0.38, c);
    orb(g, 0, 2.079, 0, 0.05, 0.045, 0.05, white);
  } else {
    for (let k = -1; k <= 1; k++)
      orb(g, k * 0.21, 2 - 0.066 * Math.abs(k), 0, 0.136, 0.185, 0.126, red);
    orb(g, 0.4, 1.47, 0, 0.21, 0.091, 0.14, gold);
  }
  box(g, -0.422, 0.88, 0, 0.06, 0.24, 0.34, 0x514450, 0.03);
  box(g, 0, 0.66, 0, 0.56, 0.11, 0.61, 0x342935, 0.03);
  box(g, 0.274, 0.69, 0, 0.04, 0.09, 0.13, gold);
  for (const q of [-1, 1]) {
    box(g, 0.285, 1.09, q * 0.11, 0.04, 0.22, 0.025, white);
    box(g, 0.12, 1.59, q * 0.358, 0.39, 0.048, 0.045, dark);
    box(g, 0.352, 1.59, q * 0.143, 0.088, 0.148, 0.22, dark, 0.04);
    box(g, 0.4, 1.63, q * 0.143, 0.012, 0.024, 0.115, 0x84b0cf);
  }
  if (skin === "lpc_milo") {
    box(g, 0.272, 0.95, 0, 0.027, 0.41, 0.42, 0x275958);
    for (const q of [-1, 1])
      box(g, 0.276, 0.93, q * 0.19, 0.028, 0.54, 0.055, gold);
    box(g, 0.29, 1.83, 0, 0.53, 0.071, 0.86, gold, 0.032);
  } else if (skin === "lpc_vera") {
    for (const q of [-1, 1])
      orb(g, 0, 1.56, q * 0.377, 0.157, 0.18, 0.085, gold);
    orb(g, 0, 1.195, 0, 0.38, 0.093, 0.37, 0xf375ad);
  } else if (skin === "lpc_rocco") {
    for (const q of [-1, 1])
      box(g, 0.242, 0.91, q * 0.18, 0.097, 0.475, 0.19, dark, 0.034);
    box(g, 0.263, 0.94, 0, 0.12, 0.038, 0.44, gold);
  } else if (skin === "lpc_nova") {
    box(g, 0.266, 0.91, 0, 0.052, 0.424, 0.31, 0xefecde, 0.022);
    orb(g, 0, 1.21, 0, 0.39, 0.127, 0.37, 0x30cee1);
  }
  bake(g);
  // Separate upper arm, sleeve and hands: no frozen arm left in the baked chest.
  const arms = [-1, 1].map((side) => {
    const upper = new T.Group(),
      fore = new T.Group(),
      hand = new T.Group();
    g.add(upper, fore, hand);
    box(upper, 0, 0.5, 0, 0.265, 1, 0.26, c, 0.11);
    orb(upper, 0, 0.12, 0, 0.132, 0.24, 0.13, c);
    bake(upper);
    box(fore, 0, 0.48, 0, 0.228, 1, 0.225, c, 0.08);
    box(fore, 0, 0.85, 0, 0.242, 0.19, 0.232, side > 0 ? dark : white, 0.035);
    if (side > 0) box(fore, 0, 0.85, 0.115, 0.14, 0.23, 0.06, gold, 0.015);
    bake(fore);
    orb(hand, 0, 0, 0, 0.14, 0.14, 0.124, s);
    orb(hand, 0.062, 0.07, 0.07 * side, 0.066, 0.089, 0.056, s);
    bake(hand);
    return { upper, fore, hand, side };
  });
  // Separate silhouettes, all articulated at the same grip. The end of each
  // barrel is also a world-space socket for the flash and tracers.
  const gun = new T.Group(),
    slide = new T.Group(),
    pump = new T.Group(),
    casing = new T.Group();
  const bodies = [new T.Group(), new T.Group(), new T.Group()];
  const [pistol, smg, shotgun] = bodies;
  const muzzle = new T.Object3D(),
    port = new T.Object3D();
  const steel = 0x6d8193,
    iron = 0x263244,
    black = 0x101427,
    mint = 0x22d3ca,
    cherry = 0xdc4429;
  g.add(gun);
  gun.add(...bodies, slide, pump, casing, muzzle, port);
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
    rod(group, x - 0.064, x, y, r, steel);
    rod(group, x, x + 0.003, y, r * 0.72, black);
  }
  // The grip and guard remain fixed when the slide cycles.
  box(gun, -0.013, -0.089, 0, 0.175, 0.316, 0.171, iron, 0.033).rotation.z =
    -0.16;
  box(gun, 0.143, -0.064, 0, 0.18, 0.036, 0.091, dark, 0.01);
  box(gun, 0.217, -0.024, 0, 0.046, 0.09, 0.082, dark, 0.013);
  bake(gun);
  // Compact black frame and warm brass slide, white notch and front post.
  box(pistol, 0.184, 0.023, 0, 0.635, 0.138, 0.191, iron, 0.029);
  rod(pistol, 0.12, 0.566, 0.117, 0.077, black);
  rim(pistol, 0.599, 0.117, 0.085);
  box(slide, 0.172, 0.135, 0, 0.679, 0.152, 0.213, gold, 0.024);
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
      0x904119,
    ).rotation.z = -0.18;
  box(slide, 0.177, 0.212, 0, 0.161, 0.014, 0.112, iron);
  box(slide, 0.192, 0.22, 0, 0.094, 0.009, 0.071, steel);
  bake(slide);
  // Small carbine: open stock, illuminated sight, ribbed barrel shroud.
  for (const y of [0.014, 0.132])
    box(smg, -0.29, y, 0, 0.368, 0.044, 0.108, steel, 0.012);
  box(smg, -0.46, 0.027, 0, 0.088, 0.255, 0.159, black, 0.035);
  box(smg, 0.151, 0.078, 0, 0.722, 0.211, 0.253, iron, 0.031);
  box(smg, 0.25, -0.028, 0, 0.184, 0.166, 0.192, black, 0.024);
  box(smg, 0.39, 0.082, 0, 0.204, 0.221, 0.263, mint, 0.024);
  box(smg, 0.018, 0.205, 0, 0.4, 0.058, 0.176, black, 0.012);
  box(smg, 0.103, 0.293, 0, 0.091, 0.11, 0.15, 0x36c0d0, 0.018);
  for (const side of [-1, 1]) {
    box(smg, 0.091, 0.296, 0.086 * side, 0.152, 0.127, 0.032, iron, 0.01);
    box(smg, -0.046, 0.078, 0.13 * side, 0.23, 0.041, 0.018, mint, 0.006);
  }
  box(smg, 0.09, 0.355, 0, 0.139, 0.032, 0.192, black, 0.008);
  rod(smg, 0.465, 0.863, 0.096, 0.1, black);
  for (let i = 0; i < 5; i++)
    rod(smg, 0.506 + i * 0.049, 0.53 + i * 0.049, 0.096, 0.113, steel);
  rod(smg, 0.765, 0.802, 0.096, 0.105, mint);
  rim(smg, 0.894, 0.096, 0.11);
  const bolt = new T.Group();
  gun.add(bolt);
  box(bolt, 0.132, 0.124, 0, 0.092, 0.057, 0.342, gold, 0.012);
  bake(bolt);
  // Long pump gun: red receiver, upper barrel and a separate lower tube.
  box(
    shotgun,
    -0.268,
    0.038,
    0,
    0.407,
    0.132,
    0.149,
    0x86412a,
    0.042,
  ).rotation.z = 0.15;
  box(shotgun, -0.442, -0.002, 0, 0.087, 0.257, 0.16, black, 0.028);
  box(shotgun, 0.086, 0.07, 0, 0.548, 0.218, 0.221, cherry, 0.028);
  box(shotgun, 0.122, 0.179, 0, 0.496, 0.047, 0.155, iron, 0.012);
  rod(shotgun, 0.31, 1.161, 0.126, 0.075, iron);
  rod(shotgun, 0.225, 0.963, -0.014, 0.055, black);
  rod(shotgun, 0.948, 0.992, -0.014, 0.06, steel);
  box(shotgun, 0.933, 0.061, 0, 0.054, 0.264, 0.141, steel, 0.018);
  box(shotgun, 1.098, 0.214, 0, 0.056, 0.043, 0.052, gold);
  rim(shotgun, 1.19, 0.126, 0.086);
  for (let i = 0; i < 3; i++)
    rod(shotgun, -0.118, -0.005, 0.014 + i * 0.058, 0.023, gold, 0.119);
  box(pump, 0.556, -0.029, 0, 0.346, 0.156, 0.211, 0xb65429, 0.04);
  for (let i = 0; i < 6; i++)
    box(
      pump,
      0.421 + i * 0.052,
      -0.026,
      0,
      0.022,
      0.153,
      0.217,
      0xffac4d,
      0.01,
    );
  bake(pump);
  for (const body of bodies) bake(body);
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
  fish.position.set(0.5, 1.16, 0);
  bake(fish);
  return {
    carry: 0,
    arms,
    clip,
    spare,
    pump,
    bodies,
    muzzle,
    port,
    bolt,
    slide,
    casing,
    g,
    feet,
    gun,
    fish,
    hips,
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
    box(g, 0, 0.49, 0, 0.79, 0.78, 0.62, 0x1e6b58, 0.05);
    box(g, 0, 0.9, 0, 0.85, 0.1, 0.68, dark);
    box(g, 0, 0.59, 0.32, 0.3, 0.2, 0.04, white);
  } else if (kind === "glass") {
    box(g, 0, 1.27, 0, 1.9, 2.38, 0.06, 0x7dc5e5);
    for (let i = 0; i < 2; i++)
      box(g, 0.2 + i * 0.2, 1.5, 0.04, 0.055, 1, 0.05, white).rotation.z =
        -0.43;
  } else if (kind === "hydrant") {
    part(g, new T.CylinderGeometry(0.13, 0.15, 0.6, 12), 0, 0.42, 0, red);
    orb(g, 0, 0.75, 0, 0.17, 0.13, 0.17, red);
    box(g, 0, 0.57, 0, 0.47, 0.13, 0.14, red);
    box(g, 0, 0.2, 0, 0.33, 0.06, 0.33, dark);
  } else if (kind === "pad") {
    part(g, new T.CylinderGeometry(0.93, 0.88, 0.18, 24), 0, 0.2, 0, 0x16bfb8);
    part(g, new T.CylinderGeometry(0.77, 0.77, 0.03, 24), 0, 0.31, 0, dark);
    for (const q of [-1, 1])
      box(g, q * 0.18, 0.34, 0, 0.49, 0.02, 0.1, gold).rotation.y = -q * 0.55;
  } else if (kind === "burger") {
    for (const [i, c] of [gold, 0x55231a, 0x45b649, 0xff9312].entries())
      orb(g, 0, 0.58 + i * 0.083, 0, 0.29, i === 3 ? 0.15 : 0.073, 0.29, c);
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
