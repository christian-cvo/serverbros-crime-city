import * as T from "three";
import { box, part } from "./shapes";
import {
  blue,
  milk,
  lemon,
  chrome,
  pool,
  drum,
  condenser,
  waterTower,
} from "./facade";

// Turn the pastry profile instead of approximating the crown with a stack
// of cylinders. The flat base, rolled lip and seeds read from street and sky.
function diner(g: T.Group, h: number) {
  const z = 1.236,
    y = h + 0.412;
  box(g, 0, h + 0.222, z, 2.52, 0.146, 1.3, blue, 0.061, 1);
  for (const s of [-1, 1])
    box(g, s * 0.749, h + 0.348, z, 0.176, 0.35, 0.23, blue);
  const bun = 0xff972d;
  part(g, new T.CylinderGeometry(1.069, 0.9, 0.297, 18), 0, y + 0.151, z, bun);
  drum(g, 0, y + 0.317, z, 1.07, 0.091, 0xf57818, 18);
  drum(g, 0, y + 0.476, z, 1.131, 0.274, 0x652638, 18);
  drum(g, 0, y + 0.608, z, 1.107, 0.105, 0x9b3630, 18);
  box(g, 0, y + 0.669, z, 1.965, 0.11, 1.965, 0xffd341, 0.047, 1).rotation.y =
    0.608;
  drum(g, 0, y + 0.801, z, 1.077, 0.186, 0xff4133, 18);
  drum(g, 0, y + 0.917, z, 1.078, 0.124, 0x168e34, 18);
  for (let n = 0; n < 13; n++) {
    const a = (2 * Math.PI * n) / 13;
    const lettuce = part(
      g,
      new T.IcosahedronGeometry(1),
      Math.sin(a),
      y + 0.954,
      z + Math.cos(a),
      n % 3 === 0 ? 0x9ce33c : 0x62cc37,
    );
    lettuce.scale.set(0.441, 0.134, 0.265);
    lettuce.rotation.set(0, a, 0.258 * Math.cos(4 * a), "YXZ");
  }
  const profile = [
    [0, 1.028],
    [1.037, 1.028],
    [1.177, 1.123],
    [1.181, 1.283],
    [1.014, 1.563],
    [0.728, 1.729],
    [0.342, 1.823],
    [0, 1.839],
  ].map(([r, v]) => new T.Vector2(r, v));
  const crown = new T.LatheGeometry(profile, 20).toNonIndexed();
  crown.computeVertexNormals();
  part(g, crown, 0, y, z, bun);
  for (let n = 0; n < 20; n++) {
    const a = n * 2.4,
      r = Math.sqrt((n + 0.35) / 20) * 1.023;
    let j = profile.length - 2;
    while (j > 0 && profile[j].x < r) j--;
    const p = profile[j],
      q = profile[j + 1];
    const mark = part(
      g,
      new T.IcosahedronGeometry(1),
      r * Math.sin(a),
      y + p.y + ((q.y - p.y) * (r - p.x)) / (q.x - p.x),
      z + r * Math.cos(a),
      0xffedb5,
    );
    mark.scale.set(0.062, 0.044, 0.099);
    mark.rotation.set(0.57 * r, a, 0.26, "YXZ");
  }
  for (const s of [-1, 1])
    for (const k of [-1, 0, 1]) {
      box(
        g,
        s * (1.689 - 0.094 * k * k),
        y + 1.179 + 0.427 * k,
        z + 0.28,
        k === 0 ? 0.493 : 0.414,
        0.105,
        0.114,
        0xffdb4d,
        0.038,
        1,
      ).rotation.z = s * k * 0.372;
    }
}

function joystick(g: T.Group, h: number) {
  box(g, 0, h + 0.351, 0.825, 3.23, 0.457, 1.575, blue, 0.17, 1);
  box(g, 0, h + 0.584, 0.825, 3.104, 0.154, 1.444, 0x8c73eb, 0.064, 1);
  for (const q of [-1, 1]) {
    drum(g, 0.805 + 0.335 * q, h + 0.708, 0.936, 0.282, 0.112, blue);
    drum(
      g,
      0.805 + 0.335 * q,
      h + 0.798,
      0.936,
      0.223,
      0.126,
      q > 0 ? lemon : pool,
    );
  }
  drum(g, -0.71, h + 0.677, 0.825, 0.443, 0.226, blue);
  drum(g, -0.83, h + 1.066, 0.825, 0.125, 0.92, chrome).rotation.z = 0.32;
  part(
    g,
    new T.IcosahedronGeometry(0.536, 1),
    -0.988,
    h + 1.537,
    0.825,
    0xff3051,
  );
  part(g, new T.IcosahedronGeometry(0.093), -1.159, h + 1.834, 1.213, milk);
}

function pie(g: T.Group, h: number) {
  // Bake a tilted pizza into the same group, so even the pepperoni follows
  // the roof when an occluder fades. One slice has just been taken out.
  const pizza = new T.Group();
  for (const [r, y, t, c] of [
    [1.168, 0, 0.209, 0xf98929],
    [1.04, 0.111, 0.093, 0xd73039],
    [0.986, 0.174, 0.059, 0xffcc30],
  ])
    part(
      pizza,
      new T.CylinderGeometry(r, r, t, 22, 1, false, 0.711, Math.PI * 1.76),
      0,
      y,
      0,
      c,
    );
  for (let n = 0; n < 8; n++) {
    const a = n * 2.4 + 0.84,
      r = n === 0 ? 0.091 : n === 1 ? 0.421 : 0.736;
    drum(
      pizza,
      Math.sin(a) * r,
      0.223,
      Math.cos(a) * r,
      0.145,
      0.069,
      0xed3c2b,
      9,
    );
  }
  const rotate = new T.Matrix4()
    .makeRotationX(0.973)
    .setPosition(0, h + 1.153, 0.988);
  for (const piece of [...pizza.children]) {
    piece.applyMatrix4(rotate);
    g.add(piece);
  }
  box(g, 0, h + 0.212, 1.125, 1.763, 0.209, 1.183, blue);
}

export function roof(g: T.Group, i: number, w: number, h: number) {
  // Set-back service area, cooling fans and vents behind the street icons.
  box(g, 0, h + 0.047, 0, w - 0.21, 0.139, 4.809, 0x8496b3);
  for (const q of [-1, 1]) {
    box(
      g,
      0,
      h + 0.135,
      2.411 * q,
      w + 0.075,
      0.167,
      0.224,
      i === 0 ? pool : milk,
    );
    box(
      g,
      (w / 2 - 0.078) * q,
      h + 0.131,
      0,
      0.23,
      0.162,
      4.665,
      i === 0 ? pool : milk,
    );
  }
  if (i !== 5) condenser(g, -w / 2 + 1.603, h + 0.115, -1.34);
  if (!i) condenser(g, -0.01, h + 0.115, -1.34);
  for (const q of [-1, 1]) {
    const x = w / 2 - 1.12 + 0.293 * q,
      y = h + 0.393 + 0.107 * q;
    drum(g, x, y, -1.585, 0.182, (y - h - 0.08) * 2, chrome);
    drum(g, x, y * 2 - h - 0.089, -1.585, 0.219, 0.124, blue);
  }
  if (i === 0) diner(g, h);
  else if (i === 1) joystick(g, h);
  else if (i === 2) pie(g, h);
  else if (i === 3) {
    box(g, 0, h + 0.253, 1.077, 2.13, 0.31, 1.03, blue);
    for (const [r, d, c] of [
      [1.103, 0.683, blue],
      [0.741, 0.722, chrome],
      [0.545, 0.767, 0x354466],
      [0.264, 0.809, lemon],
    ])
      drum(g, 0, h + 1.298, 1.073, r, d, c, 20).rotation.x = Math.PI / 2;
    for (let n = 0; n < 8; n++) {
      const a = (n * Math.PI) / 4;
      box(
        g,
        0.414 * Math.sin(a),
        h + 1.298 + 0.414 * Math.cos(a),
        1.073,
        0.108,
        0.381,
        0.781,
        milk,
      ).rotation.z = -a;
    }
  } else if (i === 4) {
    // Segmented sunset rising out of a stepped rooftop marquee.
    for (let n = 0; n < 7; n++)
      box(
        g,
        0,
        h + 0.396 + n * 0.239,
        1.02,
        2 * Math.sqrt(1.6 ** 2 - (n * 0.233) ** 2),
        0.189,
        0.379,
        [0xf23376, 0xff4356, 0xff5d35, 0xff7c19, 0xff9f22, 0xffc633, 0xffdd44][
          n
        ],
        0.073,
        1,
      );
    for (const q of [-1, 1])
      for (let n = 0; n < 3; n++)
        box(
          g,
          q * (1.966 + 0.32 * n),
          h + 0.602 - n * 0.119,
          1,
          0.24,
          1.054 - n * 0.239,
          0.301,
          n === 1 ? 0x8b77ff : pool,
        );
  } else {
    waterTower(g, -1.295, h + 0.118, -0.692);
    condenser(g, 1.15, h + 0.115, 1);
  }
}
