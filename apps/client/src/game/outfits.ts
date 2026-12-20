import * as T from "three";
import type { ArenaSkin } from "@serverbros/shared";
import { box, part, bake } from "./shapes";

// Same silhouettes and colours as the character select portraits. The owner's
// indicator belongs on the HUD; no viewer-specific materials on an actor.
const ink = 0x191927,
  ivory = 0xfff2d5,
  brass = 0xffb735;
export const outfits = {
  lpc_rocco: {
    shirt: 0x303346,
    trim: 0x427bff,
    skin: 0xffb485,
    iris: 0x4077b4,
    hair: 0x151625,
    glint: 0x393e51,
    pants: 0x243b80,
    boot: ink,
  },
  lpc_vera: {
    shirt: 0xffeed4,
    trim: 0xb75032,
    skin: 0xffb986,
    iris: 0x15867a,
    hair: 0xeb8527,
    glint: 0xffcf56,
    pants: 0x4c2835,
    boot: 0x84402b,
  },
  lpc_milo: {
    shirt: 0x259341,
    trim: 0xa9d643,
    skin: 0x985732,
    iris: 0xc88031,
    hair: 0x201e2b,
    glint: 0x424054,
    pants: 0x744027,
    boot: 0x492631,
  },
  lpc_nova: {
    shirt: 0x862dac,
    trim: 0x27dbfb,
    skin: 0xffb997,
    iris: 0x13b5e1,
    hair: 0x1234c9,
    glint: 0x087dff,
    pants: 0x28213c,
    boot: ink,
  },
  lpc_chris: {
    shirt: 0xffffff,
    trim: 0xc7d8e6,
    skin: 0xffc7a2,
    iris: 0x90b5ca,
    hair: 0x78432b,
    glint: 0x9d5b35,
    pants: 0x202e49,
    boot: 0x543429,
  },
  lpc_arne: {
    shirt: 0xd3c5a6,
    trim: 0x00becb,
    skin: 0xfbb991,
    iris: 0x779faf,
    hair: 0x4a372e,
    glint: 0x998e84,
    pants: 0x3b3841,
    boot: 0x97552e,
  },
  lpc_jules: {
    shirt: 0xed286e,
    trim: 0x63ffe1,
    skin: 0xca805a,
    iris: 0x623444,
    hair: 0x291734,
    glint: 0x552448,
    pants: 0x34223e,
    boot: 0xfff6e8,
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

function snapback(head: T.Group) {
  const { trim: turquoise, hair } = outfits.lpc_arne;
  cut(
    head,
    turquoise,
    [
      [0.101, 0.276, 0.267, -0.012],
      [0.221, 0.281, 0.277, -0.015],
      [0.302, 0.243, 0.224, -0.026],
      [0.359, 0.142, 0.127, -0.027],
      [0.37, 0.045, 0.046, -0.026],
    ],
    16,
  );
  oval(head, -0.026, 0.372, 0, 0.039, 0.024, 0.039, 0x008899);
  // Bill at -X; the opening and the perforated strap face forward.
  cut(
    head,
    0x008798,
    [
      [0.092, 0.283, 0.274, -0.012],
      [0.126, 0.283, 0.274, -0.012],
    ],
    16,
  );
  cut(
    head,
    turquoise,
    [
      [0.101, 0.186, 0.213, -0.315],
      [0.115, 0.196, 0.218, -0.315],
      [0.137, 0.191, 0.211, -0.315],
    ],
    16,
  ).rotation.z = -0.058;
  oval(head, 0.249, 0.142, 0, 0.031, 0.076, 0.106, hair);
  box(head, 0.275, 0.112, 0, 0.021, 0.041, 0.207, 0x41d8e5);
  for (let j = -2; j <= 2; j++)
    box(head, 0.286, 0.111, j * 0.033, 0.005, 0.014, 0.014, 0x005965);
}

function sweptBack(head: T.Group) {
  const { hair, glint } = outfits.lpc_chris;
  for (const s of sides)
    oval(head, 0.034, 0.089, s * 0.214, 0.105, 0.117, 0.035, hair);
  // Low temples, then overlapping rounded ridges combed back from a side part.
  for (let i = -2; i <= 2; i++) {
    const z = i * 0.081,
      inset = Math.abs(z) * 0.51;
    cut(
      head,
      i === 1 ? glint : hair,
      [
        [0.14, 0.044, 0.045, 0.174 - inset, z],
        [0.225, 0.096, 0.073, 0.168 - inset, z],
        [0.303 - inset * 0.36, 0.143, 0.079, 0.111 - inset, z - 0.009],
        [0.363 - inset * 0.58, 0.137, 0.068, 0.029 - inset, z - 0.023],
        [0.383 - inset * 0.75, 0.068, 0.039, -0.01 - inset, z - 0.036],
      ],
      10,
    );
  }
}

function twinKnots(head: T.Group) {
  const { hair, glint, shirt, trim } = outfits.lpc_jules;
  for (const s of sides) {
    // Two coiled buns with narrow contrasting bands below the knots.
    oval(head, -0.085, 0.24, s * 0.187, 0.116, 0.082, 0.107, shirt);
    oval(head, -0.085, 0.265, s * 0.201, 0.112, 0.07, 0.111, trim);
    oval(head, -0.086, 0.338, s * 0.232, 0.139, 0.129, 0.135, hair);
    oval(head, -0.132, 0.372, s * 0.227, 0.108, 0.087, 0.112, glint);
    cut(
      head,
      hair,
      [
        [-0.128, 0.01, 0.01, 0.12, s * 0.199],
        [-0.008, 0.064, 0.043, 0.118, s * 0.206],
        [0.148, 0.091, 0.058, 0.098, s * 0.208],
        [0.232, 0.101, 0.06, 0.053, s * 0.185],
      ],
      9,
    );
    part(
      head,
      new T.TorusGeometry(0.046, 0.009, 5, 14),
      0.018,
      -0.154,
      s * 0.24,
      brass,
    ).rotation.y = Math.PI / 2;
  }
  // Swept bangs and a diagonal neon streak, in the same pivot as the face.
  oval(head, 0.19, 0.207, 0.022, 0.092, 0.075, 0.209, hair).rotation.x = 0.31;
  oval(head, 0.268, 0.205, 0.026, 0.014, 0.017, 0.127, shirt).rotation.x = 0.32;
  for (let j = 0; j < 2; j++)
    box(
      head,
      0.19 - j * 0.013,
      0.181 - j * 0.033,
      -0.16 - j * 0.021,
      0.03,
      0.021,
      0.073,
      j ? shirt : trim,
    ).rotation.set(0.76, -0.55, 0);
}

function coiffure(head: T.Group, id: ArenaSkin) {
  const { hair, glint, trim } = outfits[id];
  // The crown and nape are separate: no helmet line across the face.
  const nape = cut(
    head,
    hair,
    [
      [-0.156, 0.098, 0.155, -0.145],
      [0.01, 0.167, 0.248, -0.111],
      [0.182, 0.199, 0.255, -0.071],
      [0.277, 0.121, 0.155, -0.037],
    ],
    16,
  );
  if (id === "lpc_arne") {
    nape.scale.set(0.94, 1, 0.94);
    return snapback(head);
  }
  cut(
    head,
    hair,
    [
      [0.131, 0.25, 0.25, -0.011],
      [0.204, 0.267, 0.266, -0.02],
      [0.292, 0.211, 0.206, -0.035],
      [0.344, 0.1, 0.091, -0.041],
    ],
    16,
  );
  if (id === "lpc_chris") return sweptBack(head);
  if (id === "lpc_jules") return twinKnots(head);
  if (id === "lpc_milo") {
    cut(
      head,
      hair,
      [
        [0.112, 0.243, 0.243],
        [0.169, 0.28, 0.282, -0.016],
        [0.294, 0.282, 0.289, -0.015],
        [0.34, 0.26, 0.267, -0.012],
        [0.356, 0.221, 0.224, -0.013],
      ],
      16,
    );
    // Interlocking curls with a precise fade and a shaved double line.
    for (let r = -2; r <= 2; r++)
      for (let i = -2; i <= 2; i++) {
        if (i * i + r * r > 6) continue;
        oval(
          head,
          i * 0.096 - 0.012,
          0.328 + Math.sin(i + 5 * r) * 0.009,
          r * 0.096,
          0.067,
          0.05,
          0.069,
          (i + 2 * r) % 3 ? hair : 0x302a39,
        );
      }
    for (const s of sides) {
      oval(head, 0.022, 0.097, s * 0.212, 0.127, 0.097, 0.038, 0x382629);
      for (const a of [0, 0.038])
        box(
          head,
          0.032 + a,
          0.089,
          s * 0.251,
          0.012,
          0.082,
          0.01,
          0xda9a6d,
        ).rotation.z = -0.49;
    }
  } else if (id === "lpc_vera") {
    oval(head, -0.222, 0.209, 0, 0.131, 0.147, 0.152, 0x773329);
    oval(head, -0.305, 0.257, 0, 0.162, 0.179, 0.182, hair);
    for (const s of sides) {
      oval(
        head,
        -0.305,
        0.265,
        s * 0.088,
        0.131,
        0.152,
        0.091,
        glint,
      ).rotation.z = 0.42;
      // Parting, swept hints of gold and two loose curls in front of the ears.
      oval(
        head,
        0.124,
        0.199,
        s * 0.134,
        0.164,
        0.088,
        0.148,
        glint,
      ).rotation.x = 0.67 * s;
      cut(
        head,
        hair,
        [
          [-0.141, 0.012, 0.01, 0.124, s * 0.212],
          [-0.045, 0.044, 0.032, 0.066, s * 0.236],
          [0.093, 0.079, 0.065, 0.09, s * 0.217],
          [0.17, 0.102, 0.056, 0.104, s * 0.19],
          [0.24, 0.071, 0.036, 0.105, s * 0.136],
        ],
        9,
      );
      oval(
        head,
        0.181,
        0.178,
        s * 0.156,
        0.071,
        0.161,
        0.049,
        0xffdb7a,
      ).rotation.x = -s * 0.86;
      oval(
        head,
        -0.059,
        0.275,
        s * 0.127,
        0.222,
        0.056,
        0.087,
        glint,
      ).rotation.x = s * 0.38;
    }
  } else if (id === "lpc_nova") {
    // An angled bob, layered fringe and luminous earcups.
    cut(head, hair, [
      [-0.235, 0.117, 0.261, -0.146],
      [-0.144, 0.173, 0.291, -0.128],
      [0.094, 0.171, 0.29, -0.108],
      [0.238, 0.143, 0.225, -0.084],
    ]);
    for (const s of sides) {
      cut(head, hair, [
        [-0.261, 0.028, 0.012, 0.103, s * 0.261],
        [-0.147, 0.091, 0.054, 0.084, s * 0.26],
        [0.076, 0.125, 0.076, 0.049, s * 0.227],
        [0.202, 0.078, 0.062, 0.047, s * 0.217],
      ]);
      oval(head, -0.059, -0.003, s * 0.285, 0.119, 0.122, 0.041, ink);
      oval(head, -0.059, -0.003, s * 0.319, 0.08, 0.082, 0.017, trim);
      oval(head, -0.059, -0.003, s * 0.332, 0.049, 0.05, 0.012, ink);
    }
    for (let i = 0; i < 3; i++) {
      const x = 0.187 - i * 0.059;
      cut(head, i === 1 ? glint : hair, [
        [0.011 - i * 0.044, 0.008, 0.012, x, 0.232 + i * 0.017],
        [0.099, 0.054, 0.059, x, 0.202 + i * 0.018],
        [0.204, 0.096, 0.141, x - 0.012, 0.102],
        [0.288, 0.081, 0.144, x - 0.056, 0.008],
        [0.341, 0.048, 0.067, x - 0.102, -0.048],
      ]);
    }
    oval(head, 0.067, 0.267, -0.143, 0.161, 0.051, 0.114, glint).rotation.x =
      0.54;
  } else {
    for (const s of sides)
      oval(head, 0.071, 0.097, s * 0.206, 0.118, 0.112, 0.048, hair);
    for (let j = -2; j <= 2; j++) {
      const k = j * 0.084;
      cut(
        head,
        j === 1 ? glint : hair,
        [
          [
            0.088 + 0.013 * j,
            0.014,
            0.017,
            0.24 - Math.abs(k) * 0.47,
            k + 0.027,
          ],
          [0.188, 0.084, 0.069, 0.17 - Math.abs(k) * 0.39, k],
          [0.303, 0.14, 0.075, 0.069, k],
          [0.373 - 0.019 * Math.abs(j), 0.102, 0.058, -0.014, k - 0.029],
          [
            0.424 - 0.023 * Math.abs(j),
            0.016,
            0.009,
            -0.094 - 0.031 * j,
            k - 0.065,
          ],
        ],
        9,
      );
      oval(
        head,
        -0.134,
        0.281,
        k,
        0.13,
        0.057,
        0.058,
        j % 2 ? hair : 0x282837,
      ).rotation.z = -0.38;
    }
  }
}
// Let the jaw wrap up the cheeks without covering the moving lower lip.
function beard(head: T.Group, id: ArenaSkin) {
  const { hair, glint } = outfits[id];
  const full = id === "lpc_arne";
  const color = full ? hair : 0xb47d63;
  const length = full ? 0.154 : 0;
  cut(
    head,
    color,
    [
      [-0.245 - length, 0.097, 0.116, 0.109],
      [-0.216 - length * 0.73, 0.141, 0.159, 0.083],
      [-0.181, 0.189, 0.19, 0.054],
      [-0.146, 0.164, 0.202, 0.05],
      [-0.092, 0.108, 0.227, 0.023],
    ],
    16,
  );
  for (const s of sides) {
    cut(
      head,
      color,
      [
        [-0.192 - length * 0.6, 0.053, 0.041, 0.088, s * 0.112],
        [-0.163, 0.09, 0.044, 0.085, s * 0.152],
        [-0.118, 0.091, 0.044, 0.08, s * 0.171],
        [-0.046, 0.043, 0.026, 0.066, s * 0.215],
        [0.039, 0.035, 0.021, 0.056, s * 0.22],
      ],
      10,
    );
    if (full) {
      oval(head, 0.038, 0.067, s * 0.217, 0.081, 0.099, 0.034, hair);
      // Broad, salt-and-pepper tufts run from either cheek to the chest.
      for (let i = 0; i < 4; i++) {
        const z = s * (0.024 + i * 0.049),
          x = 0.224 - 0.007 * i * i,
          tip = -0.43 + 0.021 * i;
        cut(
          head,
          i % 2 ? 0x564744 : 0x403338,
          [
            [tip, 0.013, 0.012, x + 0.004, z * 0.89],
            [tip + 0.074, 0.076, 0.048, x - 0.027, z],
            [-0.237, 0.082, 0.052, x - 0.037, z * 1.04],
            [-0.175 + 0.009 * i, 0.052, 0.045, x - 0.025, z * 0.95],
            [-0.157 + 0.01 * i, 0.007, 0.012, x - 0.019, z * 0.93],
          ],
          8,
        );
        if (i > 0)
          cut(
            head,
            i === 2 ? 0x716463 : glint,
            [
              [tip + 0.022, 0.003, 0.002, x + 0.021, z * 0.9],
              [tip + 0.078, 0.007, 0.011, x + 0.047, z],
              [-0.244, 0.006, 0.008, x + 0.044, z * 1.04],
              [-0.186 + 0.006 * i, 0.002, 0.003, x + 0.022, z * 0.95],
            ],
            6,
          );
      }
    }
    oval(
      head,
      0.244,
      -0.108,
      s * 0.046,
      full ? 0.033 : 0.019,
      full ? 0.029 : 0.016,
      full ? 0.077 : 0.059,
      hair,
    ).rotation.set(s * 0.21, -s * 0.34, 0, "YXZ");
  }
}

function face(id: ArenaSkin) {
  const { skin, hair, iris } = outfits[id],
    head = new T.Group(),
    eyes = new T.Group(),
    mouth = new T.Group();
  const milo = id === "lpc_milo",
    vera = id === "lpc_vera",
    nova = id === "lpc_nova",
    soft = vera || nova || id === "lpc_jules";
  const shadeSkin = shade(skin, 0.62),
    lip = milo ? 0x442026 : soft ? 0xb43e4b : 0x863e38;
  // A tapered jaw, forward chin, temples, bridge and cheek plane, not a sphere.
  cut(
    head,
    skin,
    [
      [-0.239, 0.091, soft ? 0.079 : 0.112, 0.109],
      [-0.194, 0.164, soft ? 0.141 : 0.173, 0.068],
      [-0.132, 0.203, 0.195, 0.026],
      [-0.058, 0.241, 0.234, 0.011],
      [0.011, 0.245, 0.238],
      [0.076, 0.251, 0.235],
      [0.166, 0.239, 0.23, -0.005],
      [0.241, 0.204, 0.191, -0.013],
      [0.286, 0.104, 0.12],
    ],
    20,
  );
  if (milo) {
    cut(head, 0x35232a, [
      [-0.269, 0.082, 0.121, 0.113],
      [-0.224, 0.146, 0.165, 0.084],
      [-0.168, 0.171, 0.189, 0.06],
      [-0.124, 0.105, 0.208, 0.007],
    ]);
    for (const s of sides)
      oval(
        head,
        0.055,
        -0.095,
        s * 0.187,
        0.061,
        0.118,
        0.027,
        0x3c2729,
      ).rotation.z = 0.19;
  } else if (id === "lpc_rocco") {
    cut(head, 0x684039, [
      [-0.25, 0.075, 0.106, 0.107],
      [-0.232, 0.101, 0.117, 0.101],
      [-0.207, 0.128, 0.116, 0.085],
    ]);
  } else if (id === "lpc_chris" || id === "lpc_arne") {
    beard(head, id);
  }
  eyes.position.y = 0.006;
  mouth.position.set(0.235, -0.138, 0);
  head.add(eyes, mouth);
  const brow = vera ? 0x894327 : nova ? 0x252044 : hair;
  for (const s of sides) {
    oval(head, -0.007, -0.048, 0.221 * s, 0.051, 0.085, 0.043, skin);
    oval(head, 0.004, -0.05, 0.25 * s, 0.032, 0.052, 0.016, shadeSkin);
    if (soft || (s > 0 && (milo || id === "lpc_rocco")))
      oval(
        head,
        0.003,
        -0.114,
        s * 0.242,
        0.018,
        0.024,
        0.016,
        nova ? 0x78edff : brass,
      );
    const z = s * 0.102;
    // A dark socket and upper lash keep eyes legible at gameplay scale.
    oval(eyes, 0.222, 0, z, 0.029, 0.044, 0.07, 0x331f26).rotation.y =
      -0.42 * s;
    oval(eyes, 0.227, -0.004, z, 0.029, 0.038, 0.064, ivory).rotation.y =
      -0.42 * s;
    oval(eyes, 0.248, -0.004, s * 0.097, 0.016, 0.036, 0.032, iris).rotation.y =
      -0.34 * s;
    oval(eyes, 0.256, -0.006, s * 0.096, 0.013, 0.028, 0.019, 0x151526);
    oval(eyes, 0.267, 0.01, s * 0.096 + 0.009, 0.005, 0.009, 0.009, 0xffffff);
    const b = box(
      head,
      0.23,
      soft ? 0.071 : 0.063,
      z,
      0.025,
      soft ? 0.022 : 0.033,
      0.136,
      brow,
      0.009,
      1,
    );
    b.rotation.set(
      -s * (nova ? 0.34 : vera ? 0.14 : 0.24),
      -s * 0.43,
      0,
      "YXZ",
    );
    if (id === "lpc_jules") {
      box(eyes, 0.245, 0.023, s * 0.136, 0.014, 0.012, 0.046, ink).rotation.x =
        -s * 0.43;
    }
    if (vera)
      for (let i = 0; i < 3; i++)
        oval(
          head,
          0.219 - 0.011 * i,
          -0.063 + 0.008 * (i % 2),
          s * (0.113 + i * 0.02),
          0.006,
          0.006,
          0.007,
          0xb96840,
        );
    if (milo)
      oval(
        head,
        0.244,
        -0.108,
        s * 0.044,
        0.019,
        0.018,
        0.054,
        hair,
      ).rotation.x = s * 0.23;
  }
  cut(
    head,
    skin,
    [
      [-0.091, 0.027, 0.02, 0.253],
      [-0.074, 0.039, milo ? 0.057 : 0.04, 0.266],
      [-0.048, 0.038, 0.036, 0.265],
      [0.055, 0.019, 0.027, 0.235],
    ],
    10,
  );
  oval(head, 0.273, -0.083, 0, 0.019, 0.009, 0.031, shadeSkin);
  oval(mouth, 0, 0, 0, 0.014, 0.014, 0.077, lip);
  oval(mouth, 0.007, 0.002, 0, 0.012, 0.005, 0.064, 0x39182a);
  for (const s of sides)
    oval(
      mouth,
      -0.007,
      vera ? 0.004 : 0,
      s * 0.061,
      0.012,
      0.007,
      0.022,
      lip,
    ).rotation.x = vera ? -s * 0.26 : s * 0.22;
  if (id === "lpc_rocco") {
    // Hairline cheek scar following the cheek rather than floating off its edge.
    cut(
      head,
      0xc57859,
      [
        [-0.094, 0.004, 0.003, 0.218, -0.096],
        [-0.066, 0.006, 0.006, 0.216, -0.116],
        [-0.037, 0.003, 0.003, 0.202, -0.135],
      ],
      7,
    );
  }
  coiffure(head, id);
  bake(eyes);
  bake(mouth);
  bake(head);
  return { head, eyes, mouth };
}

function buttonDown(torso: T.Group) {
  const { shirt, trim, skin } = outfits.lpc_chris;
  cut(torso, trim, [
    [0.508, 0.159, 0.177],
    [0.574, 0.147, 0.15, 0.012],
    [0.607, 0.122, 0.137, 0.016],
  ]);
  // Open neck framed by two folded collar points.
  cut(
    torso,
    skin,
    [
      [0.424, 0.009, 0.011, 0.202],
      [0.532, 0.024, 0.068, 0.157],
      [0.596, 0.015, 0.071, 0.136],
    ],
    8,
  );
  for (const s of sides)
    cut(
      torso,
      shirt,
      [
        [0.423, 0.011, 0.008, 0.19, s * 0.117],
        [0.51, 0.033, 0.07, 0.156, s * 0.091],
        [0.58, 0.044, 0.046, 0.115, s * 0.097],
      ],
      8,
    );
  cut(
    torso,
    trim,
    [
      [0.106, 0.009, 0.018, 0.172],
      [0.219, 0.009, 0.018, 0.16],
      [0.395, 0.009, 0.018, 0.206],
      [0.43, 0.009, 0.018, 0.199],
    ],
    6,
  );
  for (const [x, y] of [
    [0.172, 0.17],
    [0.178, 0.257],
    [0.202, 0.348],
  ])
    box(torso, x, y, 0, 0.015, 0.021, 0.021, 0x8297ad).rotation.x = 0.785;
}

function sprayJacket(torso: T.Group) {
  const { trim } = outfits.lpc_jules;
  cut(
    torso,
    ink,
    [
      [0.105, 0.018, 0.062, 0.157],
      [0.378, 0.021, 0.105, 0.195],
      [0.516, 0.02, 0.114, 0.155],
    ],
    10,
  );
  for (const s of sides) {
    cut(
      torso,
      trim,
      [
        [0.132, 0.011, 0.01, 0.175, s * 0.042],
        [0.386, 0.014, 0.015, 0.201, s * 0.112],
        [0.518, 0.012, 0.012, 0.154, s * 0.14],
      ],
      8,
    );
    box(torso, -0.172, 0.335, s * 0.105, 0.036, 0.035, 0.178, trim).rotation.x =
      s * 0.65;
  }
  // Extruded patch: the same yellow star on the front and back.
  const star = new T.Shape();
  for (let n = 0; n < 10; n++) {
    const angle = (n * Math.PI) / 5,
      r = n % 2 ? 0.033 : 0.076;
    const x = Math.sin(angle) * r,
      y = Math.cos(angle) * r;
    if (n === 0) star.moveTo(x, y);
    else star.lineTo(x, y);
  }
  star.closePath();
  for (const s of sides)
    part(
      torso,
      new T.ExtrudeGeometry(star, { depth: 0.014, bevelEnabled: false }),
      s === 1 ? 0.213 : -0.18,
      0.364,
      0,
      0xffd351,
    ).rotation.y = (s * Math.PI) / 2;
}

function jacket(g: T.Group, id: ArenaSkin) {
  const { skin, shirt, trim, pants } = outfits[id],
    milo = id === "lpc_milo",
    vera = id === "lpc_vera",
    nova = id === "lpc_nova",
    chris = id === "lpc_chris",
    arne = id === "lpc_arne",
    tucked = chris || arne;
  const dark = shade(shirt, 0.47),
    leather = vera ? 0x8e452a : chris ? 0x814828 : 0x242332;
  const torso = new T.Group();
  g.add(torso);
  // The waist stays on the pelvis, independent of the shoulder recoil.
  cut(g, pants, [
    [0.715, 0.121, 0.189],
    [0.789, 0.176, 0.25],
    [0.884, 0.147, 0.207],
  ]);
  cut(g, leather, [
    [0.821, 0.166, 0.233],
    [0.909, tucked ? 0.183 : 0.167, tucked ? 0.247 : 0.23],
  ]);
  box(g, 0.169, 0.862, 0, 0.026, 0.067, 0.112, vera ? brass : 0x9ca6ad);
  box(g, 0.184, 0.862, 0, 0.012, 0.03, 0.063, ink);
  for (const s of sides) {
    if (chris) {
      box(g, -0.012, 0.862, s * 0.239, 0.042, 0.097, 0.019, pants);
      continue;
    }
    box(g, -0.012, 0.846, s * 0.234, 0.169, 0.138, 0.074, leather, 0.016, 1);
    box(g, -0.012, 0.871, s * 0.271, 0.157, 0.052, 0.016, shade(leather, 1.83));
    box(g, -0.012, 0.862, s * 0.282, 0.026, 0.023, 0.009, trim);
  }
  cut(
    torso,
    shirt,
    [
      tucked ? [0.08, 0.14, 0.193] : [0.066, 0.168, 0.218],
      [0.125, 0.17, 0.225],
      [0.217, 0.16, 0.214],
      [0.393, milo ? 0.209 : 0.197, milo ? 0.286 : 0.265, 0.009],
      [0.494, 0.178, 0.268],
      [0.532, 0.142, 0.206],
      [0.552, 0.117, 0.146],
    ],
    16,
  );
  if (!tucked)
    cut(torso, dark, [
      [0.072, 0.172, 0.229],
      [0.115, 0.174, 0.232],
    ]);
  cut(torso, shade(skin, 0.87), [
    [0.49, 0.12, 0.121],
    [0.592, 0.104, 0.111, 0.022],
    [0.703, 0.121, 0.117, 0.05],
  ]);
  // Contrasting lines on back and sleeves stay readable from the chase view.
  if (chris) {
    buttonDown(torso);
  } else if (arne) {
    cut(torso, 0xb6a48b, [
      [0.509, 0.158, 0.18],
      [0.539, 0.147, 0.162],
      [0.548, 0.128, 0.145],
    ]);
    box(torso, 0.18, 0.351, -0.127, 0.023, 0.118, 0.099, 0xc0ad8e).rotation.y =
      0.39;
    box(torso, 0.194, 0.393, -0.125, 0.018, 0.018, 0.103, 0xeee1c6).rotation.y =
      0.39;
  } else if (id === "lpc_jules") {
    sprayJacket(torso);
  } else if (nova) {
    oval(torso, -0.144, 0.421, 0, 0.127, 0.164, 0.251, dark);
    oval(torso, -0.133, 0.49, 0, 0.126, 0.089, 0.242, trim);
    oval(torso, -0.116, 0.507, 0, 0.118, 0.074, 0.218, shirt);
    for (const s of sides) {
      box(
        torso,
        0.194,
        0.395,
        s * 0.079,
        0.028,
        0.204,
        0.014,
        ivory,
      ).rotation.z = 0.166;
      box(torso, 0.208, 0.306, s * 0.079, 0.026, 0.047, 0.022, trim);
    }
    for (const s of sides) {
      oval(torso, 0.168, 0.494, s * 0.074, 0.027, 0.022, 0.021, ink);
      oval(torso, 0.188, 0.494, s * 0.074, 0.015, 0.013, 0.013, trim);
    }
    for (const [x, w, c] of [
      [-0.267, 0.109, trim],
      [-0.273, 0.055, ink],
    ])
      box(torso, x, 0.409, 0, 0.014, w, w, c).rotation.x = 0.785;
  } else if (milo) {
    cut(torso, dark, [
      [0.495, 0.167, 0.193],
      [0.529, 0.161, 0.177],
      [0.561, 0.118, 0.135],
    ]);
    for (const s of sides) {
      const strap = box(
        torso,
        0.204,
        0.434,
        0.062 * s,
        0.019,
        0.231,
        0.016,
        0xe8c988,
      );
      strap.rotation.set(s * 0.509, 0, 0.28);
      box(
        torso,
        0.215,
        0.324 + 0.026 * s,
        0.024 * s,
        0.02,
        0.092,
        0.057,
        0xc0c7ca,
        0.007,
        1,
      ).rotation.x = s * 0.29;
      box(
        torso,
        -0.187,
        0.392,
        0.094 * s,
        0.023,
        0.044,
        0.154,
        trim,
      ).rotation.x = s * 0.41;
    }
  } else {
    const vest = vera ? 0x85352c : 0xa5bed3;
    cut(
      torso,
      vest,
      [
        [0.27, 0.013, 0.012, 0.189],
        [0.412, 0.029, 0.095, 0.181],
        [0.515, 0.042, 0.125, 0.133],
      ],
      8,
    );
    for (const s of sides) {
      const lapel = box(
        torso,
        0.181,
        0.421,
        s * 0.119,
        0.043,
        0.257,
        0.079,
        vera ? ivory : 0x4d5668,
        0.014,
        1,
      );
      lapel.rotation.set(-s * 0.41, -s * 0.34, 0.309);
      box(
        torso,
        0.167,
        0.42,
        s * 0.185,
        0.035,
        0.027,
        0.028,
        vera ? 0xba8153 : 0xc9d7e5,
      );
    }
    if (vera) {
      for (const s of sides) {
        box(
          torso,
          0.142,
          0.372,
          s * 0.191,
          0.051,
          0.305,
          0.045,
          leather,
        ).rotation.z = 0.2;
        box(
          torso,
          -0.141,
          0.326,
          s * 0.012,
          0.059,
          0.496,
          0.056,
          leather,
        ).rotation.x = s * 0.758;
        oval(torso, 0.01, 0.51, s * 0.178, 0.144, 0.028, 0.034, leather);
        oval(
          torso,
          -0.12,
          0.477,
          s * 0.17,
          0.049,
          0.063,
          0.029,
          leather,
        ).rotation.z = -0.56;
        box(torso, 0.17, 0.387, s * 0.191, 0.017, 0.041, 0.067, brass);
      }
      box(torso, -0.191, 0.209, 0, 0.088, 0.157, 0.285, leather, 0.024, 1);
      box(torso, -0.238, 0.217, 0, 0.025, 0.089, 0.28, 0xc16738);
      box(torso, -0.252, 0.199, 0, 0.016, 0.044, 0.052, brass);
    } else {
      box(torso, 0.177, 0.205, 0, 0.018, 0.171, 0.016, 0xbec5ce).rotation.z =
        0.107;
      for (const s of sides) {
        box(
          torso,
          -0.184,
          0.39,
          s * 0.098,
          0.029,
          0.045,
          0.217,
          trim,
        ).rotation.x = -s * 0.387;
        box(
          torso,
          -0.184,
          0.342,
          s * 0.073,
          0.026,
          0.02,
          0.155,
          ivory,
        ).rotation.x = -s * 0.387;
        box(
          torso,
          0.144,
          0.208,
          s * 0.13,
          0.039,
          0.025,
          0.131,
          ink,
        ).rotation.set(s * 0.55, -s * 0.59, 0);
      }
    }
  }
  bake(torso);
  const pelvis = bake(g);
  return { torso, pelvis };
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
  bake(upper);
  bake(fore);
  bake(hand);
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
  box(foot, 0.052, -0.099, 0, 0.372, 0.045, 0.223, 0x171b26, 0.017, 1);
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
  bake(thigh);
  bake(shin);
  bake(foot);
  return { thigh, shin, foot, side };
}
export function dress(g: T.Group, id: ArenaSkin) {
  const hips = new T.Group(),
    { torso, pelvis } = jacket(g, id),
    features = face(id);
  g.add(hips, features.head);
  return {
    hips,
    torso,
    pelvis,
    ...features,
    arms: sides.map((s) => sleeve(g, id, s)),
    legs: sides.map((s) => trousers(hips, id, s)),
  };
}
