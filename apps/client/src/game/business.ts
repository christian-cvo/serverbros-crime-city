import * as T from "three";
import { stores, fuel } from "@serverbros/shared";
import { box, part, bake } from "./shapes";
import { sign } from "./architecture";

const dark = 0x192a4b,
  white = 0xfff5df,
  red = 0xff392a,
  glass = 0x135081,
  gold = 0xffbf17,
  blue = 0x135adf,
  green = 0x00ac75;
const plinth = [0x193e94, 0x006166, 0x007951];

// Mounted stock, vault doors and screens stay in the host's fade batch. No
// new prop is a separate obstacle in either of the two pass-through doors.
export function storeWall(g: T.Group, i: number, w: number, d: number) {
  box(g, 0, 0.32, 0, w + 0.047, 0.31, d + 0.045, plinth[i]);
  box(g, 0, 0.51, 0, w + 0.057, 0.075, d + 0.055, i === 1 ? gold : white);
  box(g, 0, 2.38, 0, w + 0.05, 0.092, d + 0.047, i === 1 ? gold : white);
  if (d > 1) {
    for (const z of [-1.76, 0, 1.76]) {
      box(g, 0, 1.48, z, 0.374, 1.52, 1.36, white);
      box(g, 0, 1.48, z, 0.395, 1.39, 1.21, glass);
      // One inset pair of glints reads on both sides of the pane.
      box(g, 0, 1.99, z, 0.398, 0.37, 1.2, 0x2079ae);
      for (const gap of [0, 0.145])
        box(
          g,
          0,
          1.32,
          z + gap - 0.28,
          0.402,
          0.96,
          gap ? 0.055 : 0.12,
          0x53bde2,
        ).rotation.x = 0.37;
      box(g, 0, 1.8, z, 0.41, 0.068, 1.24, white);
      box(g, 0, 1.48, z, 0.41, 1.39, 0.058, white);
      box(g, 0, 0.71, z, 0.41, 0.105, 1.48, white);
    }
  } else if (w >= 3) {
    if (i === 1) {
      part(
        g,
        new T.CylinderGeometry(0.955, 0.955, 0.16, 24),
        0,
        1.35,
        0.206,
        0x30486b,
      ).rotation.x = Math.PI / 2;
      for (const r of [0.44, 0.807])
        part(g, new T.TorusGeometry(r, 0.064, 5, 16), 0, 1.35, 0.308, gold);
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
        box(g, u, 1.22, 0.215, 0.78, 2.1, 0.12, j ? blue : plinth[i]);
        for (let k = 0; k < 3; k++)
          box(g, u, 1.82 + k * 0.095, 0.29, 0.43, 0.042, 0.03, 0x77deff);
        box(g, u, 1.4, 0.294, 0.31, 0.138, 0.04, white);
        box(g, u + 0.21, 1.04, 0.29, 0.084, 0.2, 0.04, gold);
        box(g, u, 0.61, 0.29, 0.46, 0.039, 0.037, 0x77deff);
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
            [red, green, gold, blue, 0xff7926][(j + 2 * k) % 5],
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
      box(g, 0, 1.59, 0.256, 0.328, 0.328, 0.07, blue).rotation.z = 0.785;
    } else if (i === 1) {
      for (const x of [-0.24, 0, 0.24])
        box(g, x, 1.38, 0.191, 0.14, 1.81, 0.131, white);
      for (const y of [0.48, 2.31]) box(g, 0, y, 0.19, 0.82, 0.16, 0.22, gold);
    } else {
      box(g, 0, 1.41, 0.2, 0.79, 1.16, 0.065, 0xffad48);
      box(g, 0, 1.41, 0.246, 0.68, 1.042, 0.042, 0x07554b);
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
  box(g, 0, 0.2, 0, 1.83, 0.2, 0.68, plinth[i]);
  box(g, 0, 0.89, 0, 1.83, 0.13, 0.68, i === 1 ? gold : plinth[i]);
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
        j === 1 ? white : 0x2eca81,
      );
    box(g, 0.526, 1.174, 0.06, 0.085, 0.157, 0.31, white);
  } else if (i === 0) {
    for (let n = -4; n <= 4; n++)
      box(
        g,
        n * 0.195,
        0.66 + (n % 2 ? 0.115 : 0),
        0,
        0.194,
        0.115,
        0.668,
        white,
      );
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
    box(g, 0, 1.17, 0, 1.73, 0.177, 0.557, 0xe68132);
    box(g, 0, 1.218, 0, 1.78, 0.069, 0.602, 0xffba57);
    for (let k = -2; k <= 2; k++)
      for (const j of [-1, 1]) {
        const x = k * 0.31;
        part(
          g,
          new T.IcosahedronGeometry(0.15),
          x,
          1.326,
          j * 0.13,
          k < 0 ? red : k ? 0x8cdf28 : gold,
        );
        box(g, x + 0.04, 1.466, j * 0.13, 0.09, 0.062, 0.04, green).rotation.z =
          0.38;
      }
    box(g, 0.54, 1.54, 0.23, 0.365, 0.21, 0.04, white);
    box(g, 0.54, 1.54, 0.26, 0.243, 0.055, 0.022, 0xd03117);
  }
}

// Die-cut enamel emblems. Keep even the relief and highlights inside the
// original cornice / light-bar extents used by the sightline check.
function relief(points: number[][], depth: number) {
  const shape = new T.Shape(points.map(([x, y]) => new T.Vector2(x, y)));
  return new T.ExtrudeGeometry(shape, { depth, bevelEnabled: false });
}

function badge(g: T.Group, x: number) {
  const shield = [
    [0, 0.55],
    [0.59, 0.36],
    [0.54, -0.07],
    [0.35, -0.33],
    [0, -0.5],
    [-0.35, -0.33],
    [-0.54, -0.07],
    [-0.59, 0.36],
  ];
  part(g, relief(shield, 0.32), x, 0.233, -0.16, gold);
  part(g, relief(shield, 0.06), x, 0.233, 0.15, blue).scale.set(0.83, 0.83, 1);
  const star = Array.from({ length: 10 }, (_, j) => {
    const r = j % 2 ? 0.147 : 0.335,
      angle = (j * Math.PI) / 5;
    return [r * Math.sin(angle), r * Math.cos(angle)];
  });
  part(g, relief(star, 0.078), x, 0.265, 0.205, white);
}

function coin(g: T.Group, x: number) {
  for (const [radius, thickness, z, color] of [
    [0.63, 0.3, 0, gold],
    [0.54, 0.06, 0.163, 0xe8750c],
    [0.49, 0.045, 0.187, 0xffaa0f],
  ])
    part(
      g,
      new T.CylinderGeometry(radius, radius, thickness, 16),
      x,
      0.37,
      z,
      color,
    ).rotation.x = Math.PI / 2;
  const euro = part(
    g,
    new T.TorusGeometry(0.275, 0.067, 6, 12, 1.52 * Math.PI),
    x + 0.06,
    0.37,
    0.235,
    white,
  );
  euro.rotation.z = Math.PI * 0.24;
  euro.scale.z = 0.65;
  for (const y of [0.294, 0.446])
    box(g, x - 0.105, y, 0.24, 0.485, 0.087, 0.081, white);
}

function apple(g: T.Group, x: number) {
  for (const side of [-1, 1]) {
    const lobe = part(
      g,
      new T.IcosahedronGeometry(1, 1),
      x + side * 0.163,
      -0.045,
      0.525,
      red,
    );
    lobe.scale.set(0.376, 0.373, 0.36);
    lobe.rotation.z = -side * 0.35;
  }
  box(g, x - 0.04, 0.32, 0.53, 0.084, 0.31, 0.082, 0x7d3623).rotation.z = 0.32;
  const leaf = part(
    g,
    new T.IcosahedronGeometry(1),
    x + 0.18,
    0.357,
    0.56,
    0x98ed2b,
  );
  leaf.scale.set(0.246, 0.112, 0.135);
  leaf.rotation.z = 0.31;
  const glint = part(
    g,
    new T.IcosahedronGeometry(1),
    x - 0.268,
    0.156,
    0.79,
    white,
  );
  glint.scale.set(0.062, 0.104, 0.042);
  glint.rotation.z = -0.58;
}

// The canopy and all its trim disappear together when between player and camera.
export function marquees(scene: T.Scene, floor: T.Group) {
  for (const [i, a] of stores.entries()) {
    const g = new T.Group();
    g.name = "frontage";
    g.position.set(a.x, 2.9, a.z + 3);
    const market = i === 2;
    box(g, 0, 0, -0.111, 8.35, 0.79, 0.185, plinth[i]);
    box(g, 0, 0, 0.09, 5.68, 0.79, 0.23, plinth[i]);
    box(g, 0, 0.432, 0, market ? 8.52 : 5.71, 0.118, 0.584, white);
    box(g, 0, -0.336, 0, 8.52, 0.105, 0.413, market ? green : white);
    sign(g, a.title, 0, 0.22, 5.61);
    for (const q of [-1, 1]) {
      const x = 3.51 * q;
      if (market) apple(g, x);
      else if (i === 0) badge(g, x);
      else coin(g, x);
    }
    if (market) {
      for (let j = 0; j < 18; j++) {
        const x = (j - 8.5) * 0.46,
          paint = j % 2 ? green : white;
        box(g, x, -0.405, 0.524, 0.459, 0.086, 0.851, paint).rotation.x = 0.246;
        box(g, x, -0.58, 0.913, 0.459, 0.157, 0.102, paint);
      }
    } else if (i === 0) {
      for (const q of [-1, 1]) {
        box(g, q * 1.65, 0.56, 0, 1.98, 0.17, 0.357, dark);
        box(g, q * 1.65, 0.7, 0, 1.88, 0.175, 0.34, q < 0 ? red : 0x148aff);
        box(g, q * 1.65, 0.7, 0, 0.32, 0.187, 0.351, white);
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
  // The roof is visible from both streets: a two-tone, rotationally symmetric flash.
  box(canopy, 0, 0.541, 0, 8.16, 0.046, 1.83, dark);
  const flash = [
    [-2.45, -0.72],
    [0.54, 0.71],
    [0.38, 0.12],
    [2.45, 0.72],
    [-0.54, -0.71],
    [-0.38, -0.12],
  ];
  for (const [scale, y, c] of [
    [1, 0.56, 0xff6913],
    [0.81, 0.573, gold],
  ]) {
    const bolt = part(canopy, relief(flash, 0.02), 0, y, 0, c);
    bolt.rotation.x = -Math.PI / 2;
    bolt.scale.set(scale, scale, 1);
  }
  for (const q of [-1, 1]) {
    for (let j = 0; j < 3; j++)
      box(
        canopy,
        (2.79 + j * 0.47) * q,
        0.574,
        0,
        0.257,
        0.046,
        1.58,
        j === 0 ? gold : red,
      ).rotation.y = -0.29;
    box(canopy, 0, 0, q * 0.97, 8.4, 0.78, 0.173, red);
    sign(canopy, "NOVA FUEL", 0, q * 1.066, 8.32).rotation.y =
      q < 0 ? Math.PI : 0;
    box(canopy, 4.11 * q, 0, 0, 0.184, 0.782, 2.11, red);
    box(canopy, 4.222 * q, 0, 0, 0.057, 0.716, 2.15, dark);
    const bolt = part(canopy, relief(flash, 0.045), 4.224 * q, 0, 0, gold);
    bolt.rotation.y = (q * Math.PI) / 2;
    bolt.scale.set(0.375, 0.433, 1);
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
