import { halfWidth, halfDepth } from "@serverbros/shared";
import * as T from "three";
import { box, part, bake } from "./shapes";

const steel = 0x42618d,
  iron = 0x172b4c,
  gold = 0xffbf11,
  orange = 0xff6715,
  white = 0xfff5df,
  red = 0xfa3826,
  cobalt = 0x1350d8;

export function cargo(g: T.Group, i: number) {
  const hue = [red, cobalt, 0x009b94][i % 3],
    trim = [0xff6742, 0x357dff, 0x25d1b3][i % 3];
  box(g, 0, 1.18, 0, 6, 2.36, 2.4, hue);
  for (let n = -6; n <= 6; n++) {
    box(g, n * 0.423, 1.25, 0, 0.164, 2.28, 2.488, trim);
    box(g, n * 0.423, 2.39, 0, 0.14, 0.104, 2.23, trim);
  }
  for (const y of [0.22, 2.328]) box(g, 0, y, 0, 6.11, 0.16, 2.55, hue);
  for (const q of [-1, 1]) {
    box(g, q * 3, 1.18, 0, 0.084, 2.31, 0.062, iron);
    for (const z of [-0.9, -0.35, 0.35, 0.9]) {
      box(g, q * 3.04, 1.181, z, 0.061, 2.19, 0.057, white);
      box(g, q * 3.085, 1.13, z, 0.081, 0.125, 0.33, iron);
    }
    for (const y of [0.22, 2.328]) {
      for (const j of [-1, 1])
        box(g, 2.938 * j, y, q * 1.217, 0.31, 0.211, 0.19, gold);
    }
    // Broad freight arrows read at street zoom from either approach.
    box(g, -1.4 * q, 1.4, q * 1.258, 2.31, 1.06, 0.052, iron);
    for (let n = 0; n < 3; n++)
      for (const side of [-1, 1])
        box(
          g,
          (n * 0.59 - 1.99) * q,
          1.4 + side * 0.164,
          q * 1.3,
          0.227,
          0.491,
          0.05,
          n === 2 ? gold : white,
        ).rotation.z = q * side * 0.65;
    box(g, 1.88 * q, 1.4, q * 1.265, 0.766, 0.766, 0.043, white).rotation.z =
      Math.PI / 4;
    box(g, 1.88 * q, 1.4, q * 1.297, 0.607, 0.607, 0.043, gold).rotation.z =
      Math.PI / 4;
    box(g, 1.88 * q, 1.477, q * 1.335, 0.115, 0.297, 0.047, iron);
    box(g, 1.88 * q, 1.2, q * 1.335, 0.115, 0.108, 0.047, iron);
  }
}

export function crane(g: T.Group) {
  box(g, 0, 0.36, 0, 1.11, 0.57, 1.11, iron);
  box(g, 0, 0.522, 0, 1.16, 0.119, 1.16, orange);
  for (const q of [-1, 1]) {
    for (const j of [-1, 1])
      box(g, 0.415 * q, 3.8, 0.415 * j, 0.155, 7.27, 0.155, gold);
    for (let k = 0; k < 8; k++) {
      const a = k % 2 ? 0.736 : -0.736;
      box(
        g,
        0,
        0.845 + k * 0.888,
        q * 0.414,
        0.12,
        1.227,
        0.105,
        gold,
      ).rotation.z = a;
      box(
        g,
        0.414 * q,
        0.845 + k * 0.888,
        0,
        0.105,
        1.227,
        0.12,
        gold,
      ).rotation.x = a;
    }
    box(g, 1, 7.33 + q * 0.378, 0, 12.25, 0.126, 0.87, q > 0 ? gold : orange);
    for (let k = -5; k < 7; k++)
      box(g, k + 0.5, 7.33, q * 0.354, 0.117, 1.225, 0.105, gold).rotation.z =
        k % 2 ? 0.92 : -0.92;
    box(g, 1 + q * 5.94, 7.33, 0, 0.34, 0.86, 0.914, red);
    box(g, 1 + q * 5.94, 7.33, 0, 0.35, 0.301, 0.928, white);
  }
  for (let i = 1; i <= 8; i++)
    box(g, 0, 0.421 + i * 0.888, 0, 1.025, 0.097, 1.025, orange);
  box(g, -4.21, 6.91, 0, 1.67, 1.03, 1.16, iron);
  for (let j = 0; j < 4; j++)
    box(g, -4.8 + 0.374 * j, 6.91, 0, 0.204, 1, 1.19, gold).rotation.z = -0.215;
  box(g, 1.02, 6.5, 0, 1.25, 1.11, 1.07, orange);
  box(g, 1.08, 6.996, 0, 1.43, 0.145, 1.175, gold);
  box(g, 1.08, 6.187, 0, 1.34, 0.117, 1.148, white);
  box(g, 1.166, 6.59, 0, 1.09, 0.681, 1.11, 0x0b5382);
  box(g, 1.12, 6.59, 0, 0.074, 0.697, 1.153, iron);
  for (const x of [1.32, 1.46])
    box(
      g,
      x,
      6.59,
      0,
      x < 1.4 ? 0.097 : 0.041,
      0.612,
      1.124,
      0x63d7ff,
    ).rotation.z = -0.35;
  for (const x of [0.715, 1.466])
    box(g, x, 6.094, 0, 0.201, 0.114, 1.117, 0xffec93);
  box(g, 5.51, 7.048, 0, 0.747, 0.438, 1, iron);
  for (const q of [-1, 1])
    box(g, 5.51 + 0.179 * q, 5.8, 0, 0.047, 2.41, 0.054, steel);
  box(g, 5.51, 4.59, 0, 0.614, 0.412, 0.336, orange);
  for (const offset of [-0.137, 0.137])
    box(g, 5.51 + offset, 4.59, 0, 0.109, 0.4, 0.35, iron).rotation.z = -0.39;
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
      new T.CylinderGeometry(0.862, 0.9, 1, 16, 1, true),
      0,
      n + 0.5,
      0,
      n % 2 ? red : white,
    );
    part(g, new T.CylinderGeometry(0.917, 0.917, 0.056, 16), 0, n, 0, iron);
  }
  part(g, new T.CylinderGeometry(1.055, 1.055, 0.14, 16), 0, 5.67, 0, steel);
  part(g, new T.CylinderGeometry(0.967, 0.967, 0.18, 16), 0, 7.9, 0, orange);
  for (const q of [-1, 1])
    box(g, q * 0.243, 3.92, 0.922, 0.077, 7.8, 0.083, iron);
  for (let n = 1; n < 22; n++)
    box(g, 0, n * 0.359, 0.95, 0.539, 0.072, 0.08, gold);
  for (const y of [5.66, 6.24])
    part(
      g,
      new T.TorusGeometry(1.088, 0.046, 5, 16),
      0,
      y,
      0,
      gold,
    ).rotation.x = Math.PI / 2;
  for (let i = 0; i < 8; i++)
    box(
      g,
      1.086 * Math.cos(i * 0.785),
      5.96,
      1.086 * Math.sin(i * 0.785),
      0.072,
      0.63,
      0.072,
      orange,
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
    0x455b80,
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
      beam(0, 0.176, 0, length, 0.39, 0.27, 0x91a9c5);
      beam(0, 0.689, 0, length, 0.082, 0.14, steel);
      for (let j = -length / 2; j <= length / 2; j += 2) {
        beam(j, 0.529, 0, 0.104, 0.53, 0.144, iron);
        beam(j, 0.789, 0, 0.144, 0.103, 0.155, gold);
        beam(j + 0.45, 0.384, 0, 0.76, 0.054, 0.277, white);
        if ((j + length / 2) % 4 === 0) {
          beam(j, -0.233, 0.217, 0.43, 0.973, 0.35, steel);
          beam(j, 0.257, 0.217, 0.456, 0.067, 0.362, orange);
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
        j % 2 ? 0xd38140 : 0xe8994a,
      );
    for (const j of [-1, 1])
      for (const k of [-1, 1]) {
        box(quay, x + 0.82 * j, -0.193, z + 2.03 * k, 0.21, 0.952, 0.21, iron);
        box(quay, x + 0.82 * j, 0.26, z + 2.03 * k, 0.243, 0.101, 0.243, white);
      }
    const u = x + 2.46;
    box(quay, u, -0.42, z, 1.45, 0.52, 3.33, q > 0 ? red : cobalt, 0.197, 1);
    box(quay, u, -0.135, z, 1.33, 0.092, 3.17, white);
    box(quay, u, -0.074, z, 1.119, 0.053, 2.78, steel);
    for (const j of [-1, 1])
      box(quay, u, 0.046, z + j * 0.73, 1.24, 0.106, 0.412, 0xffb74d);
    part(
      quay,
      new T.TorusGeometry(0.269, 0.076, 5, 12),
      u,
      0.029,
      z,
      orange,
    ).rotation.x = Math.PI / 2;
    for (const j of [-1, 1])
      box(quay, u + j * 0.269, 0.029, z, 0.161, 0.157, 0.131, white);
    box(quay, u, -0.035, z - 1.687 * q, 0.455, 0.561, 0.443, iron);
    box(quay, u, 0.227, z - 1.687 * q, 0.49, 0.115, 0.482, red);
  }
  bake(quay);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 512;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#168fc3";
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 340; i++) {
    ctx.fillStyle = ["#147cb6", "#1ca2ce", "#58cfe3", "#c2fff6"][i % 4];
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
