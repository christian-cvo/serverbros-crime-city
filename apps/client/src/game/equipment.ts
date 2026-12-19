import * as T from "three";
import { box, part } from "./shapes";

// Model in metres, with the feet of each fixture on the raised shop lot.
// These parts are baked into the same coloured draw as their collider.
const ink = 0x20243a,
  steel = 0x667386,
  ivory = 0xfff0ca,
  brass = 0xffbc38,
  mint = 0x5df7ad,
  oak = 0xad6032,
  pine = 0xe3a25c;
const produce = [0xe93827, 0xffac12, 0x89ca35];
function coin(
  g: T.Group,
  x: number,
  y: number,
  z: number,
  r: number,
  c: number,
) {
  part(g, new T.CylinderGeometry(r, r, 0.038, 10), x, y, z, c).rotation.x =
    Math.PI / 2;
}
export function fruitBarrow(g: T.Group, i: number) {
  const trim = [0xdf3927, 0x188467, 0xe47519][i % 3];
  box(g, 0, 0.62, 0, 1.8, 0.47, 0.86, 0x613b32);
  for (const q of [-1, 1]) {
    const x = q * 0.86;
    box(g, x, 1.06, -0.34, 0.067, 1.88, 0.069, oak);
    box(g, x, 0.59, 0.37, 0.09, 0.92, 0.09, pine);
    for (const z of [-0.42, 0.42]) {
      coin(g, x * 0.82, 0.352, z, 0.245, ink);
      coin(g, x * 0.82, 0.352, z * 1.065, 0.16, steel);
      coin(g, x * 0.82, 0.352, z * 1.13, 0.061, brass);
      for (let j = 0; j < 3; j++)
        box(
          g,
          0,
          0.595 + j * 0.153,
          z,
          1.88,
          0.127,
          0.057,
          j === 1 ? oak : pine,
        );
    }
    box(g, 0, 0.98, q * 0.46, 1.91, 0.158, 0.067, pine);
  }
  for (let j = -1; j <= 1; j++) {
    const x = j * 0.594;
    box(g, x, 0.9, 0, 0.56, 0.11, 0.86, 0x543a2d);
    box(g, x, 0.797, 0.47, 0.32, 0.196, 0.03, ink);
    box(g, x, 0.81, 0.493, 0.215, 0.035, 0.02, ivory).rotation.z = 0.081;
    for (let k = 0; k < 8; k++) {
      const u = x + (k % 2 ? 1 : -1) * 0.134,
        z = (Math.floor(k / 2) - 1.5) * 0.212;
      part(g, new T.IcosahedronGeometry(0.144), u, 1.055, z, produce[j + 1]);
      if (!(k % 3))
        box(g, u + 0.028, 1.19, z, 0.119, 0.039, 0.08, 0x34793c).rotation.z =
          0.42;
    }
  }
  for (const x of [-0.9, -0.3, 0.3, 0.9])
    box(g, x, 0.976, 0, 0.047, 0.152, 0.92, oak);
  // An open front keeps the baskets visible from the street camera.
  for (let j = -4; j <= 4; j++) {
    const c = j % 2 ? ivory : trim,
      x = j * 0.229;
    box(g, x, 1.942, -0.302, 0.23, 0.06, 0.606, c).rotation.x = 0.26;
    box(g, x, 1.79, -0.009, 0.23, 0.203, 0.049, c);
  }
  box(g, 0, 1.904, -0.355, 1.95, 0.077, 0.095, oak);
}
export function supplyCrate(g: T.Group, i: number) {
  const face = i % 3 === 1 ? 0x536957 : 0x9d6131;
  box(g, 0, 0.572, 0, 1.3, 0.793, 0.891, 0x453031);
  for (let j = -2; j <= 2; j++)
    box(g, 0, 0.972, j * 0.174, 1.32, 0.049, 0.166, j % 2 ? oak : pine);
  for (const q of [-1, 1]) {
    for (let k = 0; k < 4; k++)
      box(g, 0, 0.317 + 0.179 * k, q * 0.44, 1.31, 0.164, 0.037, face);
    for (const y of [0.196, 0.88])
      box(g, 0, y, q * 0.448, 1.36, 0.091, 0.05, pine);
    for (const x of [-0.49, 0.49]) {
      box(g, x, 0.583, q * 0.464, 0.118, 0.886, 0.042, ink);
      box(g, x, 0.818, q * 0.491, 0.144, 0.158, 0.036, steel);
      box(g, x, 0.805, q * 0.512, 0.074, 0.068, 0.025, brass);
    }
    box(g, q * 0.49, 1.006, 0, 0.118, 0.035, 0.966, ink);
    box(g, q * 0.657, 0.56, 0, 0.039, 0.729, 0.88, face);
    box(g, q * 0.684, 0.568, 0, 0.034, 0.114, 1.016, pine).rotation.x =
      q * 0.62;
    // Three brass cartridges on both faces and the lid.
    box(g, 0, 0.603, q * 0.463, 0.632, 0.412, 0.035, 0x303437);
    for (let j = -1; j <= 1; j++) {
      const x = j * 0.154;
      box(g, x, 0.603, q * 0.489, 0.084, 0.225, 0.024, brass);
      box(g, x, 0.73, q * 0.49, 0.052, 0.054, 0.025, ivory);
      box(g, x, 0.508, q * 0.501, 0.112, 0.032, 0.029, ivory);
    }
  }
  box(g, 0, 1.008, 0, 0.691, 0.024, 0.591, 0x2d383d);
  for (let j = -1; j <= 1; j++) {
    box(g, j * 0.173, 1.029, 0, 0.101, 0.02, 0.319, brass);
    box(g, j * 0.173, 1.03, -0.174, 0.065, 0.023, 0.072, ivory);
  }
}
export function bankomat(g: T.Group) {
  box(g, 0, 0.193, 0, 1.066, 0.188, 0.89, ink);
  box(g, 0, 1.126, -0.034, 1.043, 1.79, 0.78, 0x176c72);
  box(g, 0, 1.036, 0.351, 0.948, 1.578, 0.111, ink);
  for (const q of [-1, 1]) {
    box(g, q * 0.487, 1.056, 0.393, 0.072, 1.618, 0.17, 0x30929a);
    box(g, q * 0.517, 0.932, -0.04, 0.04, 0.16, 0.814, brass);
    for (let j = 0; j < 3; j++)
      box(g, q * 0.389, 1.33 + j * 0.119, 0.439, 0.052, 0.056, 0.052, ivory);
  }
  box(g, 0, 1.45, 0.435, 0.651, 0.451, 0.052, 0x308883);
  box(g, 0, 1.45, 0.465, 0.558, 0.38, 0.032, 0x063c4e);
  // Pixel dollar on a glass display.
  for (const j of [-1, 0, 1])
    box(g, 0, 1.45 + j * 0.111, 0.491, 0.21, 0.036, 0.02, mint);
  for (const q of [-1, 1])
    box(g, q * 0.092, 1.45 - q * 0.058, 0.492, 0.035, 0.107, 0.023, mint);
  box(g, 0, 1.45, 0.492, 0.023, 0.324, 0.024, mint);
  box(g, 0, 1.914, 0.383, 1.103, 0.249, 0.243, 0x103246);
  box(g, 0, 1.919, 0.509, 0.9, 0.071, 0.02, mint);
  box(g, 0, 2.067, 0, 1.115, 0.096, 0.988, brass);
  box(g, 0, 1.035, 0.436, 0.805, 0.17, 0.223, steel).rotation.x = 0.21;
  for (let x = 0; x < 4; x++)
    for (let y = 0; y < 2; y++)
      box(
        g,
        -0.229 + x * 0.092,
        1.048 + y * 0.064,
        0.554,
        0.061,
        0.041,
        0.018,
        x === 3 ? mint : ink,
      );
  box(g, 0.25, 1.06, 0.554, 0.193, 0.026, 0.018, brass);
  box(g, 0, 0.617, 0.402, 0.674, 0.229, 0.082, steel);
  box(g, 0, 0.633, 0.449, 0.548, 0.086, 0.055, ink);
  box(g, 0, 0.646, 0.477, 0.452, 0.024, 0.043, mint);
}
export function vending(g: T.Group, i: number) {
  const red = [0xe63c2b, 0x277ccc, 0xca335d][i % 3];
  box(g, 0, 0.19, 0, 1, 0.155, 0.843, ink);
  box(g, 0, 1.12, -0.019, 1, 1.827, 0.787, red);
  box(g, 0, 1.008, 0.38, 0.879, 1.455, 0.08, ink);
  box(g, 0, 1.321, 0.427, 0.796, 0.713, 0.04, 0x293950);
  for (let j = 0; j < 8; j++) {
    const x = -0.286 + (j % 4) * 0.19,
      y = 1.135 + Math.floor(j / 4) * 0.349;
    box(
      g,
      x,
      y,
      0.464,
      0.134,
      0.235,
      0.093,
      [brass, red, 0x12b9da, 0x57b958][j % 4],
    );
    box(g, x, y, 0.515, 0.136, 0.049, 0.012, ivory).rotation.z = 0.28;
    box(g, x, y + 0.122, 0.468, 0.12, 0.021, 0.081, 0xd1dadf);
  }
  for (const y of [0.973, 1.32, 1.671])
    box(g, 0, y, 0.471, 0.803, 0.031, 0.072, steel);
  box(g, 0, 0.54, 0.426, 0.676, 0.273, 0.098, red);
  box(g, 0, 0.555, 0.486, 0.534, 0.142, 0.03, ink);
  for (let j = 0; j < 3; j++)
    coin(g, -0.313 + j * 0.138, 0.82, 0.439, 0.041, [mint, ivory, brass][j]);
  box(g, 0.225, 0.83, 0.44, 0.248, 0.082, 0.038, mint);
  box(g, 0, 1.878, 0.376, 0.86, 0.206, 0.067, ivory);
  for (let j = -2; j <= 2; j++)
    box(g, j * 0.112, 1.878, 0.416, 0.065, 0.145, 0.018, red).rotation.z =
      -0.29;
  for (const q of [-1, 1]) {
    box(g, q * 0.502, 1.264, 0, 0.02, 0.181, 0.725, ivory).rotation.x = 0.42;
    for (let j = 0; j < 4; j++)
      box(g, q * 0.501, 0.386 + j * 0.062, 0, 0.023, 0.035, 0.444, ink);
  }
}
