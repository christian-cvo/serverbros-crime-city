import { halfWidth, halfDepth } from "@serverbros/shared";
import * as T from "three";
import { box, part, bake } from "./shapes";

const steel = 0x465167,
  iron = 0x22283b,
  gold = 0xf29a1b,
  white = 0xffefda,
  red = 0xe24531;
export function cargo(g: T.Group, i: number) {
  const hue = [0xb54223, 0x217472, 0x476487][i % 3],
    trim = [0xe57038, 0x45aaa0, 0x6789a7][i % 3];
  box(g, 0, 1.18, 0, 6, 2.36, 2.4, hue);
  for (let n = -9; n <= 9; n++) {
    box(g, n * 0.296, 1.25, 0, 0.104, 2.28, 2.488, trim);
    box(g, n * 0.296, 2.421, 0, 0.091, 0.042, 2.23, trim);
  }
  for (const q of [-1, 1]) {
    box(g, q * 3, 1.18, 0, 0.084, 2.31, 0.062, iron);
    for (const z of [-0.9, -0.35, 0.35, 0.9]) {
      box(g, q * 3.04, 1.181, z, 0.061, 2.19, 0.057, white);
      box(g, q * 3.085, 1.13, z, 0.081, 0.083, 0.32, steel);
    }
    for (const y of [0.22, 2.328]) {
      box(g, 0, y, 0, 6.11, 0.16, 2.55, hue);
      for (const j of [-1, 1])
        box(g, 2.938 * j, y, q * 1.217, 0.25, 0.175, 0.162, steel);
    }
    // Freight stencil, lot stripe and hazard diamond on both sides.
    box(g, -1.89 * q, 1.71, q * 1.262, 1.29, 0.587, 0.04, iron);
    for (let n = 0; n < 9; n++)
      box(
        g,
        (-2.39 + n * 0.125) * q,
        1.731,
        q * 1.294,
        n % 3 === 0 ? 0.077 : 0.039,
        0.33,
        0.041,
        white,
      );
    box(g, 1.88 * q, 1.4, q * 1.265, 0.622, 0.622, 0.043, white).rotation.z =
      Math.PI / 4;
    box(g, 1.88 * q, 1.4, q * 1.297, 0.483, 0.483, 0.043, gold).rotation.z =
      Math.PI / 4;
    box(g, 1.88 * q, 1.45, q * 1.335, 0.072, 0.237, 0.047, iron);
    box(g, 1.88 * q, 1.24, q * 1.335, 0.072, 0.072, 0.047, iron);
  }
}

export function crane(g: T.Group) {
  box(g, 0, 0.36, 0, 1.11, 0.57, 1.11, steel);
  for (const q of [-1, 1]) {
    for (const j of [-1, 1])
      box(g, 0.415 * q, 3.8, 0.415 * j, 0.123, 7.27, 0.123, gold);
    for (let k = 0; k < 8; k++) {
      const a = k % 2 ? 0.736 : -0.736;
      box(
        g,
        0,
        0.845 + k * 0.888,
        q * 0.414,
        0.087,
        1.227,
        0.084,
        gold,
      ).rotation.z = a;
      box(
        g,
        0.414 * q,
        0.845 + k * 0.888,
        0,
        0.084,
        1.227,
        0.087,
        gold,
      ).rotation.x = a;
    }
    box(g, 1, 7.33 + q * 0.378, 0, 12.25, 0.126, 0.87, gold);
    for (let k = -5; k < 7; k++)
      box(g, k + 0.5, 7.33, q * 0.354, 0.085, 1.225, 0.083, gold).rotation.z =
        k % 2 ? 0.92 : -0.92;
  }
  for (let i = 1; i <= 8; i++)
    box(g, 0, 0.421 + i * 0.888, 0, 0.966, 0.065, 0.966, 0xcf6a13);
  box(g, -4.21, 6.91, 0, 1.67, 1.03, 1.16, steel);
  for (let j = 0; j < 4; j++)
    box(g, -4.8 + 0.374 * j, 6.91, 0, 0.204, 1, 1.19, gold).rotation.z = -0.215;
  box(g, 1.02, 6.5, 0, 1.25, 1.11, 1.07, gold);
  box(g, 1.166, 6.62, 0, 1.09, 0.681, 1.11, 0x205975);
  for (const j of [-1, 1])
    box(g, 1.12, 6.65, j * 0.558, 0.064, 0.697, 0.06, iron);
  box(g, 5.51, 7.048, 0, 0.747, 0.438, 1, iron);
  for (const q of [-1, 1])
    box(g, 5.51 + 0.179 * q, 5.8, 0, 0.047, 2.41, 0.054, steel);
  box(g, 5.51, 4.59, 0, 0.614, 0.412, 0.336, gold);
  part(
    g,
    new T.TorusGeometry(0.261, 0.065, 5, 12, Math.PI * 1.66),
    5.51,
    4.161,
    0,
    iron,
  ).rotation.z = 1.38;
}
export function chimney(g: T.Group) {
  for (let n = 0; n < 8; n++) {
    part(
      g,
      new T.CylinderGeometry(0.862, 0.9, 1, 16),
      0,
      n + 0.5,
      0,
      n % 2 ? red : white,
    );
    part(g, new T.CylinderGeometry(0.917, 0.917, 0.056, 16), 0, n, 0, steel);
  }
  for (const q of [-1, 1])
    box(g, q * 0.243, 3.92, 0.922, 0.062, 7.8, 0.065, steel);
  for (let n = 1; n < 22; n++)
    box(g, 0, n * 0.359, 0.95, 0.539, 0.05, 0.058, gold);
  for (const y of [5.66, 6.24])
    part(
      g,
      new T.TorusGeometry(1.088, 0.046, 5, 16),
      0,
      y,
      0,
      steel,
    ).rotation.x = Math.PI / 2;
  for (let i = 0; i < 8; i++)
    box(
      g,
      1.086 * Math.cos(i * 0.785),
      5.96,
      1.086 * Math.sin(i * 0.785),
      0.05,
      0.63,
      0.05,
      steel,
    );
  part(g, new T.CylinderGeometry(0.984, 0.983, 0.16, 16), 0, 8.05, 0, steel);
  part(g, new T.CylinderGeometry(0.75, 0.75, 0.028, 16), 0, 8.137, 0, iron);
}

// A working quay beyond the collision boundary instead of an endless parking lot.
export function waterfront(scene: T.Scene) {
  const quay = new T.Group();
  scene.add(quay);
  box(
    quay,
    0,
    -0.415,
    0,
    2 * halfWidth + 0.2,
    0.764,
    2 * halfDepth + 0.2,
    0x62545a,
  );
  for (const side of [-1, 1]) {
    for (const vertical of [false, true]) {
      const length = 2 * (vertical ? halfDepth : halfWidth),
        at = (vertical ? halfWidth : halfDepth) * side;
      const beam = (
        p: number,
        y: number,
        t: number,
        w: number,
        h: number,
        d: number,
        color: number,
      ) =>
        vertical
          ? box(quay, at + t * side, y, p, d, h, w, color)
          : box(quay, p, y, at + t * side, w, h, d, color);
      beam(0, 0.176, 0, length, 0.39, 0.27, 0xae9082);
      beam(0, 0.689, 0, length, 0.082, 0.14, steel);
      for (let j = -length / 2; j <= length / 2; j += 2) {
        beam(j, 0.529, 0, 0.104, 0.53, 0.144, iron);
        beam(j, 0.789, 0, 0.144, 0.103, 0.155, gold);
        beam(j + 0.45, 0.384, 0, 0.76, 0.054, 0.277, white);
        if ((j + length / 2) % 4 === 0) {
          beam(j, -0.233, 0.217, 0.43, 0.973, 0.35, 0x593a30);
          beam(j, 0.257, 0.217, 0.456, 0.067, 0.362, 0xa96a3d);
          beam(j, 0.078, 0.217, 0.45, 0.083, 0.36, iron);
        }
      }
    }
  }
  // Small mooring fingers and dinghies. Low silhouettes avoid masking the edge.
  for (const [x, q] of [
    [-halfWidth + 6, -1],
    [6, -1],
    [halfWidth - 7, 1],
    [-9, 1],
  ]) {
    const z = q * (halfDepth + 3);
    for (let j = -7; j <= 7; j++)
      box(
        quay,
        x,
        -0.178,
        z + j * 0.351,
        1.85,
        0.22,
        0.33,
        j % 2 ? 0xa66949 : 0xc78750,
      );
    for (const j of [-1, 1])
      for (const k of [-1, 1]) {
        box(quay, x + 0.82 * j, -0.193, z + 2.03 * k, 0.21, 0.952, 0.21, iron);
        box(quay, x + 0.82 * j, 0.26, z + 2.03 * k, 0.243, 0.101, 0.243, white);
      }
    const u = x + 2.46;
    box(quay, u, -0.42, z, 1.45, 0.52, 3.33, q > 0 ? red : 0x317799, 0.197, 1);
    box(quay, u, -0.135, z, 1.33, 0.092, 3.17, white);
    box(quay, u, -0.074, z, 1.119, 0.053, 2.78, steel);
    for (const j of [-1, 1])
      box(quay, u, 0.046, z + j * 0.73, 1.24, 0.106, 0.412, 0xe29d5e);
    box(quay, u, -0.035, z - 1.687 * q, 0.455, 0.561, 0.443, iron);
    box(quay, u, 0.227, z - 1.687 * q, 0.49, 0.115, 0.482, red);
  }
  bake(quay);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 512;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#317a89";
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 340; i++) {
    ctx.fillStyle = ["#297387", "#368e93", "#67a8a6", "#9ecabe"][i % 4];
    const x = (i * 167) % 512,
      y = (i * 93 + i * i * 31) % 512;
    ctx.fillRect(x, y, 5 + (i % 13) * 1.9, 1 + (i % 3));
  }
  const map = new T.CanvasTexture(canvas);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.repeat.set(16, 16);
  map.colorSpace = T.SRGBColorSpace;
  const sea = new T.Mesh(
    new T.PlaneGeometry(2 * halfWidth + 120, 2 * halfDepth + 120).rotateX(
      -Math.PI / 2,
    ),
    new T.MeshStandardMaterial({ map }),
  );
  sea.position.y = -0.54;
  sea.receiveShadow = true;
  scene.add(sea);
  return map;
}
