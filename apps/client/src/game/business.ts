import * as T from "three";
import { stores, fuel } from "@serverbros/shared";
import { box, part, bake } from "./shapes";
import { sign } from "./architecture";

const dark = 0x202136,
  white = 0xfff2d5,
  red = 0xe63825,
  glass = 0x26556a,
  gold = 0xffab0a;
// Mounted stock, vault doors and screens stay in the host's fade batch. No
// new prop is a separate obstacle in either of the two pass-through doors.
export function storeWall(g: T.Group, i: number, w: number, d: number) {
  const trim = [0x21395e, 0x275048, 0x205442][i];
  box(g, 0, 0.32, 0, w + 0.047, 0.31, d + 0.045, trim);
  box(g, 0, 2.38, 0, w + 0.05, 0.092, d + 0.047, i === 1 ? gold : white);
  if (d > 1) {
    for (const z of [-1.76, 0, 1.76]) {
      box(g, 0, 1.48, z, 0.374, 1.52, 1.36, white);
      box(g, 0, 1.48, z, 0.395, 1.39, 1.21, glass);
      box(g, 0, 1.63, z, 0.41, 0.054, 1.24, white);
      box(g, 0, 1.48, z, 0.41, 1.39, 0.058, white);
    }
  } else if (w >= 3) {
    if (i === 1) {
      part(
        g,
        new T.CylinderGeometry(0.955, 0.955, 0.16, 24),
        0,
        1.35,
        0.206,
        0x3e4955,
      ).rotation.x = Math.PI / 2;
      for (const r of [0.44, 0.807])
        part(g, new T.TorusGeometry(r, 0.046, 6, 20), 0, 1.35, 0.308, gold);
      for (let j = 0; j < 12; j++) {
        const t = (j * Math.PI) / 6;
        box(
          g,
          0.68 * Math.sin(t),
          1.35 + 0.68 * Math.cos(t),
          0.32,
          0.08,
          0.08,
          0.063,
          white,
        ).rotation.z = t;
        if (j < 3)
          box(g, 0, 1.35, 0.37, 0.075, 1.035, 0.051, white).rotation.z = t * 2;
      }
      box(g, 0, 1.35, 0.4, 0.263, 0.263, 0.11, gold).rotation.z = Math.PI / 4;
    } else if (i === 0) {
      for (let j = -1; j <= 1; j++) {
        const u = 0.836 * j;
        box(g, u, 1.22, 0.215, 0.78, 2.1, 0.12, 0x203951);
        for (let k = 0; k < 3; k++)
          box(g, u, 1.82 + k * 0.095, 0.29, 0.43, 0.042, 0.03, 0x6891ae);
        box(g, u, 1.4, 0.294, 0.31, 0.138, 0.04, white);
        box(g, u + 0.21, 1.04, 0.29, 0.084, 0.2, 0.04, gold);
        box(g, u, 0.61, 0.29, 0.46, 0.039, 0.037, 0x6891ae);
      }
    } else {
      for (let j = 0; j < 3; j++) {
        box(g, 0, 0.58 + j * 0.55, 0.31, 2.67, 0.08, 0.31, white);
        for (let k = 0; k < 8; k++) {
          const x = -1.11 + k * 0.31;
          box(
            g,
            x,
            0.81 + j * 0.55,
            0.29,
            0.264,
            0.38,
            0.19,
            [red, 0x419459, gold, glass, white][(j + 2 * k) % 5],
          );
          box(g, x, 0.83 + j * 0.55, 0.397, 0.186, 0.078, 0.025, white);
        }
      }
    }
  } else if (w > 0.5) {
    if (i === 0) {
      part(
        g,
        new T.CylinderGeometry(0.375, 0.375, 0.073, 6),
        0,
        1.59,
        0.204,
        gold,
      ).rotation.x = Math.PI / 2;
      box(g, 0, 1.59, 0.256, 0.328, 0.328, 0.07, 0x24528c).rotation.z = 0.785;
    } else if (i === 1) {
      for (const x of [-0.24, 0, 0.24])
        box(g, x, 1.38, 0.191, 0.14, 1.81, 0.131, white);
      for (const y of [0.48, 2.31]) box(g, 0, y, 0.19, 0.82, 0.16, 0.22, gold);
    } else {
      box(g, 0, 1.41, 0.2, 0.79, 1.16, 0.065, 0xecc270);
      box(g, 0, 1.41, 0.246, 0.68, 1.042, 0.042, 0x2d523a);
      for (let j = 0; j < 5; j++)
        box(
          g,
          0,
          1.06 + j * 0.164,
          0.28,
          j % 2 ? 0.32 : 0.48,
          0.05,
          0.024,
          j === 4 ? gold : white,
        );
    }
  }
}
export function counter(g: T.Group, i: number) {
  if (i === 1) {
    for (let n = -3; n <= 3; n++)
      box(g, n * 0.251, 1.68, -0.18, 0.047, 1.32, 0.047, gold);
    box(g, 0, 2.315, -0.18, 1.82, 0.12, 0.111, dark);
    for (let j = 0; j < 3; j++)
      for (let n = 0; n < 3 - j; n++)
        box(
          g,
          -0.71 + n * 0.23 + j * 0.113,
          1.153 + j * 0.114,
          0.058,
          0.214,
          0.105,
          0.38,
          0xffc33d,
        );
    for (let j = 0; j < 3; j++)
      box(
        g,
        0.526,
        1.122 + j * 0.051,
        0.06,
        0.41,
        0.048,
        0.3,
        j === 1 ? white : 0x5ca86d,
      );
  } else if (i === 0) {
    box(g, -0.34, 1.195, 0, 0.11, 0.25, 0.102, dark);
    box(g, -0.34, 1.5, 0, 0.813, 0.55, 0.124, dark);
    box(g, -0.34, 1.5, 0.071, 0.717, 0.451, 0.026, 0x316598);
    for (let j = 0; j < 3; j++)
      box(
        g,
        -0.4,
        1.382 + j * 0.112,
        0.091,
        j === 2 ? 0.512 : 0.307,
        0.04,
        0.021,
        0x71dcff,
      );
    box(g, -0.34, 1.112, 0.21, 0.65, 0.045, 0.155, 0x495362);
    for (let j = 0; j < 5; j++)
      box(
        g,
        0.48,
        1.113 + j * 0.055,
        0.034,
        0.49,
        0.055,
        0.418,
        j % 2 ? white : 0xc98638,
      ).rotation.y = 0.063 * j;
    box(g, 0.55, 1.404, 0.034, 0.39, 0.05, 0.09, red);
  } else {
    box(g, 0, 1.17, 0, 1.73, 0.177, 0.557, 0xb96c39);
    for (let k = -2; k <= 2; k++)
      for (let j of [-1, 1]) {
        const x = k * 0.31;
        part(
          g,
          new T.IcosahedronGeometry(0.15),
          x,
          1.326,
          j * 0.13,
          k < 0 ? 0xc8271a : k ? 0x76ad34 : 0xff9a0a,
        );
        box(
          g,
          x + 0.04,
          1.466,
          j * 0.13,
          0.09,
          0.062,
          0.04,
          0x236034,
        ).rotation.z = 0.38;
      }
    box(g, 0.54, 1.54, 0.23, 0.365, 0.21, 0.04, white);
    box(g, 0.54, 1.54, 0.26, 0.243, 0.055, 0.022, 0xd03117);
  }
}

// The canopy and all its trim disappear together when between player and camera.
export function marquees(scene: T.Scene, floor: T.Group) {
  for (const a of stores) {
    const g = new T.Group();
    g.name = "frontage";
    g.position.set(a.x, 2.9, a.z + 3);
    box(g, 0, 0, 0, 8.35, 0.79, 0.407, a.paint);
    box(g, 0, 0.432, 0, 8.52, 0.118, 0.584, white);
    sign(g, a.title, 0, 0.22, 8.27);
    if (a.x === 0) {
      for (let j = 0; j < 24; j++) {
        const x = (j - 11.5) * 0.34,
          paint = j % 2 ? 0x288353 : 0xffecbc;
        box(g, x, -0.405, 0.524, 0.338, 0.086, 0.851, paint).rotation.x = 0.246;
        box(g, x, -0.58, 0.913, 0.339, 0.157, 0.102, paint);
      }
    } else if (a.x < 0) {
      for (const q of [-1, 1]) {
        box(g, q * 2.85, 0.56, 0, 1.5, 0.17, 0.357, dark);
        box(g, q * 2.85, 0.7, 0, 1.346, 0.175, 0.34, q < 0 ? red : 0x148aff);
        box(g, q * 2.85, 0.7, 0, 0.32, 0.187, 0.351, white);
      }
    } else {
      for (const q of [-1, 1])
        box(g, q * 1.04, 0.687, 0, 2.2, 0.117, 0.37, gold).rotation.z =
          -q * 0.225;
      box(g, 0, 0.723, 0, 0.447, 0.443, 0.431, gold).rotation.z = 0.785;
    }
    bake(g);
    scene.add(g);
  }
  const canopy = new T.Group();
  canopy.name = "frontage";
  canopy.position.set(fuel.x, 3.8, fuel.z);
  box(canopy, 0, 0.32, 0, 8.43, 0.284, 2.1, white);
  box(canopy, 0, 0.498, 0, 8.56, 0.116, 2.21, red);
  box(canopy, 0, 0.574, 0, 8.16, 0.046, 1.83, 0x847879);
  for (const q of [-1, 1]) {
    box(canopy, 0, 0, q * 0.97, 8.4, 0.78, 0.173, red);
    sign(canopy, "NOVA FUEL", 0, q * 1.066, 8.32).rotation.y =
      q < 0 ? Math.PI : 0;
    box(canopy, 4.11 * q, 0, 0, 0.184, 0.782, 2.11, red);
    box(canopy, 4.222 * q, 0, 0, 0.057, 0.127, 2.15, gold);
    const x = fuel.x + q * 3.5;
    box(floor, x, 1.92, fuel.z, 0.174, 3.72, 0.174, dark);
    box(floor, x, 0.57, fuel.z, 0.33, 0.978, 0.326, red);
    for (const y of [0.35, 0.756])
      box(floor, x, y, fuel.z, 0.343, 0.142, 0.345, white);
    for (const j of [-1, 1])
      box(
        canopy,
        3.5 * q,
        -0.48,
        j * 0.351,
        0.16,
        1.12,
        0.129,
        red,
      ).rotation.x = j * 0.772;
  }
  for (const x of [-2.5, 0, 2.5])
    box(canopy, x, 0.14, 0, 1.46, 0.11, 0.445, 0xffeca3);
  bake(canopy);
  scene.add(canopy);
}
