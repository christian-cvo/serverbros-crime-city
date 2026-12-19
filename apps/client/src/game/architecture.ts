import * as T from "three";
import { box, part, orb } from "./shapes";

const cream = 0xffefd1,
  ink = 0x242439,
  steel = 0x516277,
  brass = 0xffaf25,
  red = 0xe13930;
const signs: Record<string, [string, string]> = {
  "BURGER BROS": ["#b62b20", "#ffb627"],
  ARCADE: ["#372553", "#68efda"],
  PIZZA: ["#b72827", "#90cb7e"],
  GARAGE: ["#16416a", "#ffaf3d"],
  "SUNSET CLUB": ["#502648", "#ff7b78"],
  HOTEL: ["#8b391e", "#f5c45c"],
  POLIZEI: ["#123d78", "#94cfe5"],
  "CITY BANK": ["#123e3b", "#e2bd67"],
  FRISCHMARKT: ["#176748", "#b7df57"],
  "NOVA FUEL": ["#af2819", "#ffc631"],
};
// Marquees share lettering but use each business's palette and trim.
export function sign(
  g: T.Group,
  t: string,
  y: number,
  z: number,
  width: number,
) {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 128;
  const c = canvas.getContext("2d")!,
    [base, edge] = signs[t];
  c.fillStyle = base;
  c.fillRect(0, 0, 1024, 128);
  c.fillStyle = "#ffffff12";
  c.fillRect(0, 0, 1024, 60);
  c.fillStyle = edge;
  c.fillRect(5, 5, 1014, 5);
  c.fillRect(5, 118, 1014, 5);
  for (const q of [-1, 1]) {
    const x = 512 + q * 444;
    if (t === "PIZZA" || t === "POLIZEI") {
      for (let j = 0; j < 4; j++)
        for (let k = 0; k < 2; k++)
          if ((j + k) % 2) c.fillRect(x - 48 + 24 * j, 40 + 24 * k, 24, 24);
    } else {
      for (const i of [-1, 0, 1])
        c.fillRect(
          x - 32 + 6 * Math.abs(i),
          59 + i * 18,
          64 - 12 * Math.abs(i),
          10,
        );
    }
  }
  c.font = "900 88px sans-serif";
  c.textAlign = "center";
  c.textBaseline = "middle";
  // Fit to physical proportions instead of stretching short words across a facade.
  const stretch = Math.min(740 / c.measureText(t).width, 9.3 / width);
  c.translate(512, 68);
  c.scale(stretch, 1);
  c.fillStyle = "#241829";
  c.fillText(t, 2, 4);
  c.fillStyle = "#fff4d6";
  c.fillText(t, 0, 0);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  const m = new T.Mesh(
    new T.PlaneGeometry(width, 0.78),
    new T.MeshBasicMaterial({ map }),
  );
  m.position.set(0, y, z);
  g.add(m);
  return m;
}

function drum(
  g: T.Group,
  x: number,
  y: number,
  z: number,
  r: number,
  h: number,
  color: number,
  sides = 12,
) {
  return part(g, new T.CylinderGeometry(r, r, h, sides), x, y, z, color);
}
function gem(
  g: T.Group,
  x: number,
  y: number,
  z: number,
  r: number,
  h: number,
  d: number,
  color: number,
) {
  const m = part(g, new T.DodecahedronGeometry(1), x, y, z, color);
  m.scale.set(r, h, d);
  return m;
}
function windowBox(g: T.Group, x: number, y: number, z: number, i: number) {
  box(g, x, y, z, 1.35, 0.2, 0.3, 0x964626);
  box(g, x, y + 0.1, z, 1.38, 0.05, 0.33, 0xea9360);
  for (const j of [-1, 0, 1]) {
    gem(
      g,
      x + j * 0.42,
      y + 0.21,
      z,
      0.29,
      0.17,
      0.19,
      j ? 0x467343 : 0x84a83c,
    );
    box(
      g,
      x + j * 0.4,
      y + 0.36,
      z,
      0.114,
      0.1,
      0.11,
      [0xff5348, brass, cream][(i + j + 3) % 3],
    ).rotation.z = j * 0.41;
  }
}

export function townhouse(g: T.Group, i: number, h: number) {
  const roof = i % 2 ? 0xa5442d : 0x374159,
    cap = i % 2 ? 0xd66440 : 0x596686,
    shutter = [0x235851, 0x6a3431, 0x264055][i % 3];
  box(g, 0, h + 0.985, 0, 6.52, 0.17, 0.25, cap);
  // Close the pitched gable with an extruded triangular section.
  const triangle = new T.Shape();
  triangle.moveTo(-2, 0);
  triangle.lineTo(0, 0.9);
  triangle.lineTo(2, 0);
  triangle.closePath();
  part(
    g,
    new T.ExtrudeGeometry(triangle, { depth: 6, bevelEnabled: false }),
    -3,
    h,
    0,
    roof,
  ).rotation.y = Math.PI / 2;
  for (const q of [-1, 1]) {
    for (let n = 1; n < 7; n++)
      box(
        g,
        0,
        h + 1.052 - 0.135 * n,
        q * 0.31 * n,
        6.39,
        0.047,
        0.067,
        cap,
      ).rotation.x = 0.42 * q;
    for (const x of [-2, 2]) {
      for (let y = 1.5; y < h; y += 2) {
        box(g, x, y + 0.16, q * 2.15, 1.3, 0.07, 0.045, cream);
        box(g, x, y - 0.71, q * 2.11, 1.62, 0.12, 0.32, cream);
        for (const j of [-1, 1])
          box(g, x + 0.83 * j, y, q * 2.045, 0.24, 1.43, 0.14, shutter);
        box(
          g,
          x - 0.31,
          y + 0.41,
          q * 2.14,
          0.47,
          0.3,
          0.04,
          (i + x + 2) % 2 ? 0x7ebabe : 0xffce84,
        );
      }
      windowBox(g, x, 0.63, 2.24 * q, i);
    }
    box(g, 0, 1.12, q * 2.074, 0.78, 1.99, 0.052, shutter);
    box(g, 0, 1.65, q * 2.118, 0.56, 0.63, 0.03, 0x80afa7);
    box(g, 0.27, 1.07, q * 2.159, 0.09, 0.13, 0.06, brass);
    box(g, 0, 0.68, q * 2.121, 0.47, 0.38, 0.034, ink);
    box(g, 0, 2.39, q * 2.27, 1.63, 0.133, 0.74, roof).rotation.x = 0.25 * q;
    for (const j of [-1, 1]) {
      box(g, j * 0.67, 2.16, q * 2.22, 0.065, 0.51, 0.074, cream).rotation.x =
        0.78 * q;
      box(g, j * 0.63, 1.72, q * 2.107, 0.145, 0.29, 0.18, 0xffdb76);
      box(g, j * 0.63, 1.89, q * 2.107, 0.19, 0.075, 0.22, ink);
    }
    box(g, 0, 0.143, q * 2.21, 1.32, 0.1, 0.39, 0xb09075);
    box(g, 0, h + 0.04, q * 2.18, 6.4, 0.15, 0.13, steel);
    box(g, q * 3.018, 1.56, 0, 0.09, 1.47, 1.04, cream);
    box(g, q * 3.08, 1.56, 0, 0.062, 1.25, 0.84, 0x305068);
    box(g, q * 3.12, 1.72, 0, 0.062, 0.071, 0.86, cream);
  }
  const x = i % 2 ? -1.8 : 1.75;
  box(g, x, h + 1, -0.54, 0.66, 1.51, 0.64, 0xa44734);
  for (const y of [0.94, 1.18, 1.42])
    box(g, x, h + y, -0.54, 0.68, 0.045, 0.66, 0xe39c75);
  box(g, x, h + 1.76, -0.54, 0.82, 0.16, 0.79, cream);
  for (const q of [-1, 1])
    drum(g, x + 0.17 * q, h + 1.94, -0.54, 0.114, 0.26, steel, 8);
  if (i % 2 === 0) {
    box(g, -1.23, h + 0.619, 1.119, 1.62, 0.119, 1.23, cream).rotation.x = 0.42;
    box(g, -1.23, h + 0.679, 1.146, 1.48, 0.078, 1.14, 0x427488).rotation.x =
      0.42;
    box(g, -1.23, h + 0.727, 1.17, 0.064, 0.06, 1.13, cream).rotation.x = 0.42;
  }
}

export function roof(g: T.Group, i: number, w: number, h: number) {
  for (const q of [-1, 1]) {
    box(g, 0, h + 0.295, 2.43 * q, w, 0.25, 0.13, cream);
    box(g, (w / 2 - 0.06) * q, h + 0.295, 0, 0.12, 0.25, 4.78, cream);
    box(g, 0, h - 0.238, 2.52 * q, w, 0.14, 0.12, ink);
    box(g, -0.3, h + 0.33, -0.55 + q * 0.134, 2.56, 0.105, 0.1, steel);
  }
  // Exhaust turbine, coolant piping and roof access ladder.
  drum(g, -1, h + 0.8, 0.2, 0.54, 0.11, steel, 16);
  drum(g, -1, h + 0.87, 0.2, 0.434, 0.039, ink, 16);
  for (let n = 0; n < 4; n++)
    box(g, -1, h + 0.907, 0.2, 0.792, 0.027, 0.063, 0x9ca4a7).rotation.y =
      (n * Math.PI) / 4;
  drum(g, -1, h + 0.94, 0.2, 0.097, 0.063, cream);
  for (const q of [-1, 1])
    box(
      g,
      w / 2 - 0.72 + 0.29 * q,
      h / 2 + 0.24,
      -2.73,
      0.055,
      h + 0.34,
      0.06,
      ink,
    );
  for (let y = 0.45; y < h + 0.45; y += 0.37)
    box(g, w / 2 - 0.72, y, -2.73, 0.61, 0.056, 0.055, steel);
  const x = w / 2 - 1.28;
  if (i === 1) {
    box(g, x, h + 0.48, 1.06, 1.45, 0.53, 1.25, ink);
    box(g, x, h + 0.76, 1.06, 1.5, 0.092, 1.26, 0x56d6c4);
    drum(g, x - 0.15, h + 1.07, 1.05, 0.112, 0.84, steel).rotation.z = -0.25;
    orb(g, x - 0.05, h + 1.51, 1.05, 0.37, 0.37, 0.37, red);
    drum(g, x + 0.44, h + 0.84, 1.32, 0.142, 0.12, brass);
  } else if (i === 4 || i === 5) {
    for (const a of [-1, 1])
      for (const b of [-1, 1])
        box(g, x + 0.53 * a, h + 0.79, -0.56 + b * 0.53, 0.11, 1.14, 0.11, ink);
    drum(g, x, h + 1.73, -0.56, 0.91, 1.66, 0xb0643e, 16);
    for (const y of [1, 1.53, 2.4])
      drum(g, x, h + y, -0.56, 0.935, 0.1, steel, 16);
    part(g, new T.ConeGeometry(1.05, 0.56, 16), x, h + 2.84, -0.56, 0x457876);
  } else {
    for (const n of [0, 1]) {
      drum(g, x, h + 0.73, -1 + n * 0.81, 0.264, 0.99, steel);
      drum(g, x, h + 1.219, -1 + n * 0.81, 0.357, 0.132, 0xbac7c5);
      drum(g, x, h + 1.289, -1 + n * 0.81, 0.22, 0.043, ink);
    }
    if (i === 0) {
      for (let n = 0; n < 2; n++) {
        const u = 0.74 + 1.24 * n;
        box(g, u, h + 0.55, 1.05, 1.18, 0.167, 1.36, cream).rotation.x = 0.32;
        box(g, u, h + 0.633, 1.08, 1.038, 0.052, 1.237, 0x285574).rotation.x =
          0.32;
        box(g, u, h + 0.67, 1.095, 0.035, 0.03, 1.22, 0x86babc).rotation.x =
          0.32;
      }
    }
  }
}

export function shopWindow(g: T.Group, x: number, column: number, i: number) {
  if (column === 1) {
    box(g, x, 1.17, 2.67, 1.21, 2.15, 0.122, ink);
    box(g, x, 1.39, 2.746, 1.04, 1.47, 0.05, 0x286074);
    box(g, x, 1.23, 2.79, 0.65, 0.32, 0.045, cream);
    box(g, x, 1.23, 2.821, 0.54, 0.21, 0.03, i % 2 ? 0x1d8c76 : red);
    box(g, x + 0.43, 0.93, 2.815, 0.053, 0.49, 0.064, brass);
    box(g, x, 0.39, 2.746, 0.86, 0.27, 0.05, 0x496275);
    return;
  }
  // Tiny window displays: arcade cabinets, potted plants or hot counter.
  box(g, x, 0.77, 2.72, 1.06, 0.062, 0.19, 0xf5c682);
  for (let j = -1; j <= 1; j++) {
    const u = x + j * 0.302;
    if (i === 1) {
      box(g, u, 1.04, 2.713, 0.269, 0.53, 0.098, ink);
      box(
        g,
        u,
        1.114,
        2.778,
        0.186,
        0.134,
        0.044,
        [0xf06e97, 0x5ed3cc, brass][j + 1],
      );
    } else if ((i === 0 || i === 2) && column % 2 === 0) {
      box(g, u, 0.948, 2.728, 0.181, 0.278, 0.119, [red, brass, cream][j + 1]);
      box(g, u, 1.105, 2.731, 0.216, 0.047, 0.15, cream);
    } else if (i === 0 || i === 2) {
      if (j === 0) {
        box(g, x, 1.186, 2.748, 0.946, 0.717, 0.061, 0x974a2b);
        box(g, x, 1.183, 2.787, 0.854, 0.664, 0.033, 0x29413f);
        for (let row = 0; row < 4; row++) {
          box(
            g,
            x - 0.117,
            0.99 + row * 0.123,
            2.814,
            row % 2 ? 0.336 : 0.48,
            0.042,
            0.022,
            cream,
          );
          box(
            g,
            x + 0.284,
            0.99 + row * 0.123,
            2.814,
            0.133,
            0.05,
            0.024,
            brass,
          );
        }
      }
    } else {
      box(g, u, 0.905, 2.739, 0.215, 0.188, 0.116, 0xd97548);
      gem(
        g,
        u,
        1.065,
        2.739,
        0.157,
        0.21,
        0.146,
        j === 0 ? 0x9bb532 : 0x3e9652,
      );
    }
  }
  if (i !== 0 && i !== 2)
    for (const t of [-0.09, 0.12])
      box(g, x + t, 1.378, 2.816, 0.052, 0.44, 0.021, 0x81b3be).rotation.z =
        -0.47;
}

export function tree(g: T.Group, i: number, park: boolean, rand: () => number) {
  const colors =
    i % 5 === 3
      ? [0x934032, 0xc55826, 0xef9127, 0xfbb833]
      : i % 3 === 0
        ? [0x285f48, 0x397956, 0x659947, 0xa1b744]
        : [0x336038, 0x628936, 0x8db638, 0xb8c744];
  const top = (park ? 3.45 : 3.02) + 0.31 * rand();
  if (!park) {
    box(g, 0, 0.24, 0, 1, 0.32, 1, cream);
    box(g, 0, 0.413, 0, 0.88, 0.07, 0.88, 0x684d38);
  }
  part(
    g,
    new T.CylinderGeometry(0.104, 0.217, top - 0.52, 8),
    0,
    top / 2 - 0.16,
    0,
    0x73402b,
  );
  for (let j = 0; j < 8; j++) {
    const a = 2.4 * j,
      x = Math.cos(a),
      z = Math.sin(a);
    gem(
      g,
      x * 0.33,
      park ? 0.195 : 0.48,
      z * 0.33,
      0.164,
      0.125,
      0.17,
      colors[j % 3],
    );
    if (j < 4) {
      const arm = box(
        g,
        x * 0.31,
        top - 1.37,
        z * 0.31,
        0.129,
        1.19,
        0.137,
        0x75442d,
      );
      arm.rotation.set(0, -a, -0.54, "YXZ");
    }
  }
  for (let k = 0; k < 11; k++) {
    const a = k * 2.4,
      r = (k < 6 ? 0.72 : 0.51) * (park ? 1.18 : 1);
    gem(
      g,
      r * Math.cos(a),
      top - (k < 6 ? 0.87 : 0.33) + rand() * 0.28,
      r * Math.sin(a),
      0.59,
      0.66,
      0.63,
      colors[(k < 6 ? 0 : 1) + (k % 2)],
    );
  }
  gem(g, 0, top + 0.19, 0, 0.88, 0.75, 0.86, colors[2]);
  for (let j = 0; j < 7; j++)
    gem(
      g,
      0.71 * Math.cos(j * 2.4),
      top + 0.14 + rand() * 0.39,
      0.71 * Math.sin(j * 2.4),
      0.287,
      0.231,
      0.327,
      colors[(j % 2) + 2],
    );
}
