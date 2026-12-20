import * as T from "three";
import { box, part } from "./shapes";

// A narrow palette keeps all the little objects legible at gameplay zoom.
export const milk = 0xfff3d9,
  blue = 0x203253,
  chrome = 0x8197b7,
  pool = 0x00b8bc,
  tomato = 0xf63835,
  lemon = 0xffbd30;

export function drum(
  g: T.Group,
  x: number,
  y: number,
  z: number,
  r: number,
  h: number,
  paint: number,
  sides = 12,
) {
  return part(g, new T.CylinderGeometry(r, r, h, sides), x, y, z, paint);
}

// Build a facade in +Z coordinates, then rotate it into the parent batch.
// Direct children only: no extra draw call or separate fade per side.
export function face(
  g: T.Group,
  angle: number,
  build: (side: T.Group) => void,
) {
  const side = new T.Group();
  build(side);
  const turn = new T.Matrix4().makeRotationY(angle);
  for (const piece of [...side.children]) {
    piece.applyMatrix4(turn);
    g.add(piece);
  }
}

// Clear glazing is painted rather than transparent so a whole block can
// still fade in one pass. The highlights are actual strips over the glass.
export function pane(
  g: T.Group,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  glass = 0x234d76,
  frame = milk,
) {
  box(g, x, y, z + 0.035, w + 0.15, h + 0.16, 0.12, frame);
  box(g, x, y, z + 0.105, w, h, 0.053, glass);
  const stripe = Math.min(w * 0.16, h * 0.16);
  for (const q of [-1, 1])
    box(
      g,
      x + q * stripe * 0.64,
      y,
      z + 0.138,
      q === 1 ? stripe * 0.44 : stripe,
      h * 0.84,
      0.01,
      0x63accc,
    ).rotation.z = -0.42;
}

export function flowerBox(g: T.Group, x: number, y: number, z: number) {
  box(g, x, y, z + 0.22, 1.22, 0.19, 0.38, 0xc45c33);
  box(g, x, y + 0.095, z + 0.22, 1.29, 0.07, 0.415, 0xff9b54);
  for (let n = -2; n <= 2; n++) {
    const dx = x + n * 0.235;
    part(
      g,
      new T.IcosahedronGeometry(0.2),
      dx,
      y + 0.17,
      z + 0.24,
      n % 2 ? 0x13ba59 : 0x7ad33c,
    );
    if (n % 2 === 0)
      part(
        g,
        new T.IcosahedronGeometry(0.095),
        dx + 0.03,
        y + 0.29,
        z + 0.355,
        [tomato, milk, lemon][n / 2 + 1],
      );
  }
}

export function sash(
  g: T.Group,
  x: number,
  y: number,
  z: number,
  flowers = false,
) {
  pane(g, x, y, z, 1.23, 1.25, 0x21658c);
  box(g, x, y, z + 0.161, 0.057, 1.28, 0.045, milk);
  box(g, x, y + 0.32, z + 0.163, 1.24, 0.06, 0.052, milk);
  box(g, x, y - 0.725, z + 0.11, 1.56, 0.117, 0.26, milk);
  if (flowers) flowerBox(g, x, y - 0.61, z);
}

export function door(
  g: T.Group,
  x: number,
  z: number,
  paint: number,
  open = false,
) {
  box(g, x, 0.153, z + 0.29, 1.84, 0.119, 0.62, 0xbd9290);
  box(g, x, 1.38, z + 0.065, 1.72, 2.52, 0.17, milk);
  box(g, x, 1.37, z + 0.162, 1.53, 2.41, 0.105, paint);
  pane(g, x, 1.73, z + 0.193, 1.11, 1.165, 0x206693);
  box(g, x, 0.614, z + 0.25, 1.14, 0.47, 0.105, 0x15516a);
  box(g, x, 0.614, z + 0.296, 0.989, 0.341, 0.069, paint);
  box(g, x - 0.623, 1.14, z + 0.353, 0.087, 0.455, 0.12, lemon);
  if (open) {
    box(g, x, 1.86, z + 0.36, 0.749, 0.275, 0.055, tomato).rotation.z = -0.13;
    // Miniature raised OPEN placard, drawn into the same opaque batch.
    const letters = [
      "111101101101111",
      "111101111100100",
      "111100110100111",
      "101111111111101",
    ];
    letters.forEach((s, i) => {
      for (let n = 0; n < s.length; n++)
        if (s[n] === "1") {
          const a = (i * 4 + (n % 3) - 7) * 0.034,
            b = (2 - Math.floor(n / 3)) * 0.031;
          box(
            g,
            x + a + b * 0.13,
            1.86 + b - a * 0.13,
            z + 0.394,
            0.035,
            0.032,
            0.016,
            milk,
          ).rotation.z = -0.13;
        }
    });
  }
}

export function waterTower(g: T.Group, x: number, h: number, z: number) {
  for (const q of [-1, 1]) {
    for (const s of [-1, 1])
      box(g, x + 0.5 * q, h + 0.42, z + 0.5 * s, 0.113, 0.98, 0.113, blue);
    box(g, x, h + 0.415, z + q * 0.5, 0.076, 1.25, 0.092, blue).rotation.z =
      0.94 * q;
  }
  drum(g, x, h + 1.54, z, 0.916, 1.4, 0xec7b36, 16);
  for (let j = 0; j < 16; j++) {
    const a = (2 * Math.PI * j) / 16;
    box(
      g,
      x + 0.915 * Math.sin(a),
      h + 1.54,
      z + 0.915 * Math.cos(a),
      0.044,
      1.36,
      0.031,
      0xbd502b,
    ).rotation.y = a;
  }
  for (const y of [0.91, 1.115, 2.08])
    drum(g, x, h + y, z, 0.952, 0.089, 0x485c7b, 16);
  part(
    g,
    new T.CylinderGeometry(0.163, 1.033, 0.313, 16),
    x,
    h + 2.344,
    z,
    chrome,
  );
  drum(g, x, h + 2.209, z, 1.03, 0.095, blue, 16);
  drum(g, x, h + 2.542, z, 0.159, 0.112, 0x475e79);
}

export function condenser(g: T.Group, x: number, h: number, z: number) {
  box(g, x, h + 0.242, z, 2.03, 0.5, 1.06, 0xb5c4d6, 0.061, 1);
  box(g, x, h + 0.497, z, 2.11, 0.079, 1.134, 0xe5edf5);
  for (const q of [-1, 1]) {
    const a = x + q * 0.49;
    drum(g, a, h + 0.551, z, 0.434, 0.084, chrome);
    drum(g, a, h + 0.58, z, 0.364, 0.051, 0x445470);
    for (let i = 0; i < 4; i++)
      box(g, a, h + 0.614, z, 0.694, 0.023, 0.059, 0xd4e5ef).rotation.y =
        (i * Math.PI) / 4;
    drum(g, a, h + 0.638, z, 0.097, 0.06, chrome, 8);
  }
  for (let i = 0; i < 6; i++)
    box(
      g,
      x + 0.066 + 0.129 * i,
      h + 0.23,
      z + 0.532,
      0.068,
      0.254,
      0.024,
      0x435573,
    );
}
