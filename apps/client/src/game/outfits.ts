import * as T from "three";
import type { ArenaSkin } from "@serverbros/shared";
import { portrait, pivots } from "./castMesh";
import { box, part, bake } from "./shapes";

// Same silhouettes and colours as the character select portraits. The owner's
// indicator belongs on the HUD; no viewer-specific materials on an actor.
const ink = 0x191927,
  ivory = 0xfff2d5;
export const outfits = {
  lpc_rocco: {
    shirt: 0x1b2138,
    trim: 0x205cec,
    skin: 0xda8357,
    pants: 0x2f3c6b,
    boot: 0x161528,
  },
  lpc_vera: {
    shirt: 0xffe4b4,
    trim: 0xc74b28,
    skin: 0xffc292,
    pants: 0x4a2834,
    boot: 0x93452e,
  },
  lpc_milo: {
    shirt: 0x158761,
    trim: 0xcef231,
    skin: 0x8e4936,
    pants: 0x394456,
    boot: 0xeee3b9,
  },
  lpc_nova: {
    shirt: 0x211f35,
    trim: 0x12ebff,
    skin: 0xf4aaad,
    pants: 0x30263f,
    boot: 0x211e36,
  },
  lpc_chris: {
    shirt: 0xf5f8ff,
    trim: 0xd4e3ed,
    skin: 0xf3b08a,
    pants: 0x182844,
    boot: 0x813f26,
  },
  lpc_arne: {
    shirt: 0xd3c5a6,
    trim: 0x03c1d5,
    skin: 0xf9bc99,
    pants: 0x3b3841,
    boot: 0x9d592f,
  },
  lpc_jules: {
    shirt: 0xde236a,
    trim: 0x5cf0d6,
    skin: 0xc67a56,
    pants: 0x30243f,
    boot: 0xfcf7e8,
  },
} satisfies Record<ArenaSkin, Record<string, number>>;

// Elliptical sections in local Y, with an optional offset for cheekbones,
// collars and swept locks. Keep smooth normals at the seam before baking.
type Section = [y: number, rx: number, rz: number, x?: number, z?: number];
function cut(g: T.Group, color: number, rows: Section[], sides = 12) {
  const points: number[] = [],
    indices: number[] = [];
  for (const [row, [y, rx, rz, x = 0, z = 0]] of rows.entries()) {
    const offset = row * sides;
    for (let i = 0; i < sides; i++) {
      const a = (2 * Math.PI * i) / sides;
      points.push(x + rx * Math.cos(a), y, z + rz * Math.sin(a));
      if (!row) continue;
      const u = offset + i,
        w = offset + ((i + 1) % sides);
      indices.push(u - sides, u, w - sides, w - sides, u, w);
    }
  }
  const last = (rows.length - 1) * sides;
  for (let j = 1; j < sides - 1; j++)
    indices.push(0, j, j + 1, last, last + j + 1, last + j);
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(points, 3));
  geo.setAttribute(
    "uv",
    new T.BufferAttribute(new Float32Array(2 * rows.length * sides), 2),
  );
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return part(g, geo, 0, 0, 0, color);
}
function oval(
  g: T.Group,
  x: number,
  y: number,
  z: number,
  rx: number,
  ry: number,
  rz: number,
  c: number,
) {
  const m = part(g, new T.SphereGeometry(1, 10, 7), x, y, z, c);
  m.scale.set(rx, ry, rz);
  return m;
}
function shade(c: number, amount: number) {
  return new T.Color(c).multiplyScalar(amount).getHex();
}
const sides = [-1, 1];

function face(id: ArenaSkin) {
  const head = portrait(id, "head"),
    eyes = portrait(id, "eyes"),
    mouth = portrait(id, "mouth");
  eyes.position.y = pivots.eyes;
  mouth.position.y = pivots.mouth;
  head.add(eyes, mouth);
  const hair = head.children.find(
    (child): child is T.Mesh => child instanceof T.Mesh,
  )?.morphTargetInfluences;
  return { head, eyes, mouth, hair };
}
function sleeve(g: T.Group, id: ArenaSkin, side: number) {
  const { skin, shirt, trim } = outfits[id],
    bare = id === "lpc_milo",
    rolled = id === "lpc_vera" || id === "lpc_chris" || id === "lpc_arne";
  const upper = new T.Group(),
    fore = new T.Group(),
    hand = new T.Group();
  g.add(upper, fore, hand);
  const sleeve = bare ? skin : shirt;
  cut(
    upper,
    sleeve,
    [
      [-0.19, 0.054, 0.056],
      [0.045, 0.112, 0.114],
      [0.25, 0.116, 0.111],
      [0.64, 0.103, 0.101],
      [0.89, 0.088, 0.09],
      [1.073, 0.067, 0.066],
    ],
    10,
  );
  cut(
    upper,
    shirt,
    [
      [-0.251, 0.037, 0.039],
      [-0.095, 0.099, 0.098],
      [0.05, 0.121, 0.119],
      [0.26, 0.121, 0.121],
      [0.42, 0.114, 0.111],
    ],
    10,
  );
  if (id !== "lpc_chris")
    cut(
      upper,
      trim,
      [
        [0.338, 0.12, 0.119],
        [0.41, 0.117, 0.116],
      ],
      10,
    );
  if (rolled)
    cut(
      upper,
      id === "lpc_chris" ? shirt : ivory,
      [
        [0.707, 0.1, 0.104],
        [0.74, 0.117, 0.119],
        [0.914, 0.114, 0.115],
        [0.932, 0.096, 0.096],
      ],
      10,
    );
  const cloth = bare || rolled ? skin : shade(shirt, 0.85);
  oval(fore, 0, 0.02, 0, 0.093, 0.233, 0.092, cloth);
  cut(
    fore,
    cloth,
    [
      [-0.135, 0.069, 0.069],
      [0.074, 0.095, 0.093],
      [0.31, 0.102, 0.099],
      [0.832, 0.07, 0.07],
      [1, 0.064, 0.071],
    ],
    10,
  );
  cut(
    fore,
    side === 1 ? ink : shade(cloth, 0.52),
    [
      [0.687, 0.084, 0.085],
      [0.84, 0.083, 0.086],
    ],
    10,
  );
  if (side > 0) {
    box(fore, 0, 0.757, 0.078, 0.099, 0.217, 0.045, ink, 0.011, 1);
    box(fore, 0, 0.757, 0.104, 0.071, 0.149, 0.01, trim);
  }
  // Fingerless gloves, thumb and the exposed ridges of three curled fingers.
  box(hand, 0, 0, 0, 0.133, 0.155, 0.091, 0x282736, 0.032, 1);
  for (let j = 0; j < 3; j++)
    box(
      hand,
      0.05,
      0.044 - j * 0.043,
      -side * 0.021,
      0.066,
      0.037,
      0.089,
      skin,
      0.012,
      1,
    );
  oval(
    hand,
    -0.006,
    0.068,
    -side * 0.034,
    0.062,
    0.032,
    0.031,
    skin,
  ).rotation.z = -0.49;
  if (id === "lpc_nova") {
    // Pink skull patches on both upper arms.
    const z = side * 0.123;
    oval(upper, 0, 0.17, z, 0.064, 0.136, 0.013, 0xff308c);
    box(upper, 0, 0.3, z, 0.068, 0.083, 0.018, 0xff308c);
    for (const x of [-0.025, 0.025])
      oval(upper, x, 0.158, z * 1.1, 0.014, 0.042, 0.006, ink);
  }
  bake(upper).geometry.scale(1.13, 1, 1.14);
  bake(fore).geometry.scale(1.19, 1, 1.22);
  bake(hand).geometry.scale(1.45, 1.29, 1.45);
  return { upper, fore, hand, side };
}
function trousers(hips: T.Group, id: ArenaSkin, side: number) {
  const { pants, boot, trim } = outfits[id],
    thigh = new T.Group(),
    shin = new T.Group(),
    foot = new T.Group();
  hips.add(thigh, shin, foot);
  // Normalised hip-to-knee and knee-to-ankle, with separate rigid shoes.
  cut(
    thigh,
    pants,
    [
      [-1.113, 0.086, 0.091],
      [-0.89, 0.116, 0.109],
      [-0.34, 0.138, 0.126],
      [-0.061, 0.132, 0.122],
      [0.135, 0.084, 0.085],
    ],
    10,
  );
  box(
    thigh,
    0,
    -0.485,
    side * 0.114,
    0.161,
    0.367,
    0.043,
    shade(pants, 0.68),
    0.018,
    1,
  );
  box(thigh, 0, -0.376, side * 0.134, 0.157, 0.081, 0.017, shade(pants, 1.54));
  cut(
    shin,
    shade(pants, 0.81),
    [
      [-1, 0.081, 0.086],
      [-0.709, 0.092, 0.095],
      [-0.347, 0.113, 0.11, -0.014],
      [0.027, 0.109, 0.108],
      [0.168, 0.069, 0.07],
    ],
    10,
  );
  box(
    shin,
    0.081,
    -0.033,
    0,
    0.066,
    0.337,
    0.162,
    shade(pants, 0.54),
    0.028,
    1,
  );
  cut(
    shin,
    boot,
    [
      [-1, 0.097, 0.097],
      [-0.691, 0.106, 0.102],
      [-0.603, 0.108, 0.107],
    ],
    10,
  );
  cut(
    shin,
    trim,
    [
      [-0.689, 0.11, 0.105],
      [-0.63, 0.11, 0.11],
    ],
    10,
  );
  box(foot, 0.051, -0.041, 0, 0.359, 0.147, 0.211, boot, 0.049, 1);
  box(
    foot,
    0.052,
    -0.099,
    0,
    0.372,
    0.045,
    0.223,
    id === "lpc_nova" || id === "lpc_jules" ? ivory : 0x171b26,
    0.017,
    1,
  );
  box(
    foot,
    0.056,
    -0.074,
    0,
    0.362,
    0.018,
    0.219,
    id === "lpc_nova" ? trim : 0x827264,
  );
  for (let j = 0; j < 3; j++)
    box(
      foot,
      0.064 + 0.035 * j,
      0.039 - j * 0.007,
      0,
      0.021,
      0.022,
      0.121,
      shade(boot, 2.4),
    );
  bake(thigh).geometry.scale(1.11, 1, 1.15);
  bake(shin).geometry.scale(1.17, 1, 1.16);
  bake(foot).geometry.scale(1.04, 1, 1.2);
  return { thigh, shin, foot, side };
}
export function dress(g: T.Group, id: ArenaSkin) {
  const hips = new T.Group(),
    torso = portrait(id, "torso"),
    pelvis = portrait(id, "pelvis"),
    features = face(id);
  g.add(hips, pelvis, torso, features.head);
  return {
    hips,
    torso,
    pelvis,
    ...features,
    arms: sides.map((s) => sleeve(g, id, s)),
    legs: sides.map((s) => trousers(hips, id, s)),
  };
}
