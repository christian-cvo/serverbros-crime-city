import * as T from "three";
import type { Frame } from "@serverbros/shared";
import { box as shape, part, bake } from "./shapes";
// One bevel segment is enough for trim at this camera distance.
function box(
  g: T.Group,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  c: number,
  r = 0,
) {
  return shape(g, x, y, z, w, h, d, c, r, 1);
}

// +X is the nose. Keep an open roof on all playable cars: both occupants,
// their guns and the direction of their shots have to remain legible.
const charcoal = 0x232947,
  tyre = 0x171d31,
  black = 0x0d152b,
  chrome = 0xc3e1ef,
  pearl = 0xfff0cc,
  amber = 0xff9726,
  lens = 0xfffae6,
  red = 0xff3237;
// Body, enamel trim and upholstery. The same six liveries fit both rigs.
const schemes = [
  [0xffb62a, charcoal, 0xbc5026],
  [0xff3932, pearl, 0xc13534],
  [0x00b8a6, pearl, 0xda7133],
  [0x317dff, pearl, 0x4562a1],
  [0x9850ef, charcoal, 0xeb7d3d],
  [0xff6929, pearl, 0xb2492b],
];
const sides = [-1, 1];
export const carName = (i: number) => ["Komet GT", "Puls R", "Lido 6"][i % 3];
const axle = 1.21,
  rubber = 0.365;
function disc(
  g: T.Group,
  x: number,
  y: number,
  z: number,
  r: number,
  depth: number,
  color: number,
  axis: "x" | "z" = "z",
) {
  const m = part(g, new T.CylinderGeometry(r, r, depth, 16), x, y, z, color);
  m.rotation[axis === "z" ? "x" : "z"] = Math.PI / 2;
  return m;
}
function band(
  g: T.Group,
  x: number,
  y: number,
  z: number,
  r: number,
  width: number,
  color: number,
  start = 0,
  arc = 2 * Math.PI,
) {
  return part(
    g,
    new T.TorusGeometry(r, width, 4, 16, arc),
    x,
    y,
    z,
    color,
  ).rotateZ(start);
}
// Cross sections run along the wheelbase. The lower edge follows two real
// wheel openings, with a folded lip above each and a tapered bumper at either end.
function shell(g: T.Group, style: number, paint: number) {
  const positions: number[] = [],
    uv: number[] = [],
    indices: number[] = [];
  const width = style === 2 ? 0.815 : 0.845;
  const slope = [0.082, 0.222, 0.125][style];
  const deck = (x: number) =>
    0.96 - Math.max(x - 0.87, 0) * slope - Math.max(-x - 1, 0) * 0.05;
  const sections = [
    -1.91, -1.89, -1.84, -1.77, -1.68, -1, -0.87, -0.57, 0.57, 0.87, 1, 1.68,
    1.77, 1.84, 1.89, 1.91,
  ];
  for (const a of sides)
    for (let k = 0; k <= 10; k++)
      sections.push(a * axle + 0.434 * Math.cos((k * Math.PI) / 10));
  sections.sort((a, b) => a - b);
  let span = 0;
  function vertex(x: number, y: number, z: number) {
    positions.push(x, y, z);
    uv.push(0, 0);
  }
  for (const x of sections) {
    const delta = Math.abs(Math.abs(x) - axle),
      edge = Math.max(Math.abs(x) - 1.54, 0);
    const cut =
      delta <= 0.434001
        ? rubber + Math.sqrt(Math.max(0, 0.434 ** 2 - delta ** 2))
        : 0.21;
    const w =
      width +
      Math.max(0, 1 - delta / 0.6) * 0.035 -
      0.39 +
      Math.sqrt(0.39 ** 2 - edge ** 2);
    const y = deck(x),
      chamfer = Math.min(style === 2 ? 0.15 : 0.115, (y - cut) * 0.55);
    const rim = [
      [cut, w - 0.048],
      [Math.max(y - chamfer - 0.135, cut + 0.016), w],
      [y - chamfer, w],
      [y - chamfer * 0.32, w - 0.07],
      [y, w - (style === 2 ? 0.19 : 0.145)],
    ];
    const ring = [...rim.map(([y, z]) => [y, -z]), ...rim.reverse()];
    span = ring.length;
    const i = positions.length / 3;
    for (const [a, b] of ring) vertex(x, a, b);
    if (i)
      for (let j = 0; j < span; j++) {
        const m = i + j,
          n = i + ((j + 1) % span);
        indices.push(m - span, n - span, n, m - span, n, m);
      }
  }
  for (const q of sides) {
    const j = q < 0 ? 0 : positions.length / 3 - span,
      k = positions.length / 3;
    vertex(1.91 * q, 0.49, 0);
    for (let i = 0; i < span; i++)
      indices.push(
        k,
        j + ((i + (q < 0 ? 1 : 0)) % span),
        j + ((i + (q > 0 ? 1 : 0)) % span),
      );
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  geo.setIndex(indices);
  // Keep the folded shoulder separate from the door and the horizontal deck:
  // smoothing their normals together turns the highlights into a single dome.
  const folded = geo.toNonIndexed();
  folded.computeVertexNormals();
  part(g, folded, 0, 0, 0, paint);
  // The main shell has a recessed dark transmission tunnel behind the arches.
  box(g, 0, 0.445, 0, 3.54, 0.48, 1.186, tyre);
  return { deck, slope };
}
function wheel(g: T.Group, q: number, style: number) {
  const rim = style === 1 ? pearl : chrome;
  for (const [r, d, z, tint] of [
    [rubber, 0.234, 0, tyre],
    [style === 2 ? 0.303 : 0.337, 0.024, 0.116, style === 2 ? pearl : 0x222944],
    [0.255, 0.033, 0.122, rim],
    [0.218, 0.038, 0.129, black],
    [0.16, 0.024, 0.14, 0x596275],
  ])
    disc(g, 0, 0, q * z, r, d, tint);
  const count = [8, 5, 4][style];
  for (let k = 0; k < count; k++) {
    const a = (k * 2 * Math.PI) / count;
    box(
      g,
      0.13 * Math.cos(a),
      0.13 * Math.sin(a),
      q * 0.156,
      0.181,
      style === 1 ? 0.078 : 0.051,
      0.026,
      rim,
    ).rotation.z = a + (style === 1 ? 0.29 : 0) * q;
  }
  disc(g, 0, 0, q * 0.158, style === 2 ? 0.152 : 0.091, 0.049, charcoal);
  disc(
    g,
    0,
    0,
    q * 0.186,
    style === 2 ? 0.133 : 0.071,
    0.017,
    style === 2 ? chrome : amber,
  );
}
// Cut a pair of glints into the pane itself. Contiguous strips work on
// transparent glass from either side without a separate decal or depth bias.
function glazing(
  g: T.Group,
  x: number,
  y: number,
  z: number,
  yaw: number,
  rake: number,
  height: number,
  base: number,
  top = base,
  open = false,
) {
  const glass = open ? 0x145383 : 0x123660;
  const sideWindow = top !== base;
  const start = sideWindow ? 0.086 : 0.135;
  const cuts = [-base, start, start + 0.155, start + 0.215, start + 0.29, base];
  const colors = [
    glass,
    open ? 0xabf8ff : 0x55badb,
    glass,
    open ? 0x7be6ff : 0x3e97c6,
    glass,
  ];
  // A positive local X on the side windows runs towards the front on one
  // flank, towards the rear on the other. The pair stays clear of the B post.
  const shift = sideWindow ? 0.203 : -0.385;
  const upper = [-top, ...cuts.slice(1, -1).map((u) => u + shift), top];
  for (const [j, color] of colors.entries()) {
    const panel = new T.PlaneGeometry(1, height);
    const p = panel.getAttribute("position");
    p.setX(0, upper[j]);
    p.setX(1, upper[j + 1]);
    p.setX(2, cuts[j]);
    p.setX(3, cuts[j + 1]);
    part(g, panel, x, y, z, color).rotation.set(-rake, yaw, 0, "YXZ");
  }
}
function body(g: T.Group, i: number, roof: boolean) {
  const [paint, accent, leather] = schemes[i],
    style = i % 3,
    racer = style === 1,
    retro = style === 2;
  const { deck, slope } = shell(g, style, paint);
  const edge = retro ? chrome : charcoal;
  const hood = (
    x: number,
    z: number,
    w: number,
    d: number,
    col: number,
    lift = 0.006,
    h = 0.015,
  ) => {
    box(g, x, deck(x) + lift, z, w, h, d, col).rotation.z = -Math.atan(slope);
  };
  // Split grille, slats, front splitter, plate pocket, rear valance.
  box(g, 1.913, 0.57, 0, 0.041, racer ? 0.19 : 0.284, 1.153, tyre, 0.02);
  for (let k = -1; k <= 1; k++)
    box(
      g,
      1.937,
      0.56 + k * 0.064,
      0,
      0.014,
      0.017,
      0.716,
      retro ? chrome : 0x505664,
    );
  box(g, 1.949, 0.585, 0, 0.022, 0.092, 0.093, accent).rotation.x = 0.785;
  box(g, 1.88, 0.275, 0, 0.131, 0.09, 1.235, edge, 0.037);
  box(g, 1.914, 0.368, 0, 0.034, 0.079, 0.67, black);
  box(g, 1.938, 0.338, 0, 0.035, 0.121, 0.366, pearl);
  box(g, -1.913, 0.672, 0, 0.04, 0.235, 1.193, charcoal, 0.016);
  box(g, -1.88, 0.315, 0, 0.1, 0.132, 1.217, edge, 0.047);
  box(g, -1.932, 0.49, 0, 0.029, 0.153, 0.431, pearl, 0.009);
  for (let j = 0; j < 6; j++)
    box(
      g,
      -1.95,
      0.49,
      j * 0.052 - 0.13,
      0.014,
      0.071,
      j % 2 ? 0.021 : 0.033,
      black,
    );
  for (const q of sides) {
    for (const a of sides) {
      band(g, a * axle, rubber, 0.821 * q, 0.433, 0.026, edge, 0, Math.PI);
      disc(g, a * axle, 0.365, 0.603 * q, 0.42, 0.048, black);
    }
    box(g, 0, 0.243, q * 0.822, 1.55, 0.106, 0.091, edge, 0.03);
    box(g, 0.008, 0.403, q * 0.846, 1.48, 0.074, 0.04, accent);
    box(
      g,
      -0.062,
      0.845,
      0.833 * q,
      1.286,
      0.033,
      0.046,
      retro ? chrome : paint,
    );
    for (const x of [-0.608, 0.598])
      box(g, x, 0.59, 0.848 * q, 0.013, 0.417, 0.013, charcoal);
    box(
      g,
      -0.427,
      0.742,
      q * 0.861,
      0.218,
      0.055,
      0.054,
      retro ? chrome : charcoal,
    );
    box(g, 0.625, 1.025, 0.79 * q, 0.071, 0.074, 0.248, charcoal).rotation.x =
      q * 0.25;
    box(
      g,
      0.62,
      1.084,
      0.939 * q,
      0.143,
      0.137,
      0.214,
      racer ? accent : paint,
      0.052,
    );
    box(g, 0.548, 1.085, 0.942 * q, 0.017, 0.091, 0.149, 0x72d4ed);
    // Recessed amber markers, tail clusters and twin stainless exhausts.
    box(g, 1.693, 0.504, q * 0.814, 0.138, 0.073, 0.059, amber).rotation.y =
      q * 0.346;
    for (let n = 0; n < 3; n++)
      box(g, -1.943, 0.688, q * (0.33 + n * 0.096), 0.042, 0.144, 0.069, red);
    for (const [r, col, off] of [
      [0.092, chrome, 0],
      [0.063, black, 0.012],
    ])
      disc(g, -1.87 - off, 0.247, 0.46 * q, r, 0.17, col, "x");
    if (racer) {
      hood(1.529, q * 0.487, 0.474, 0.224, black, 0.021, 0.038);
      hood(1.547, q * 0.485, 0.398, 0.15, lens, 0.042, 0.018);
      box(g, 1.947, 0.56, 0.47 * q, 0.023, 0.043, 0.194, amber, 0.01);
      for (let j = 0; j < 3; j++)
        hood(1.062 + j * 0.114, q * 0.372, 0.062, 0.184, charcoal);
      for (let j = 0; j < 3; j++)
        box(
          g,
          -0.39 + j * 0.102,
          0.563,
          q * 0.844,
          0.075,
          0.231,
          0.035,
          black,
        ).rotation.z = -0.29;
      box(g, -1.58, 1.074, 0.527 * q, 0.115, 0.318, 0.053, black).rotation.z =
        0.22;
      box(g, -1.636, 1.222, 0.842 * q, 0.329, 0.152, 0.04, accent, 0.018);
    } else {
      for (const z of retro ? [0.485] : [0.375, 0.587]) {
        const x = z > 0.53 ? 1.885 : 1.923,
          r = retro ? 0.165 : 0.096;
        disc(g, x, 0.651, z * q, r, 0.086, retro ? chrome : black, "x");
        disc(g, x + 0.046, 0.651, z * q, r * 0.789, 0.027, lens, "x");
      }
      if (!retro) {
        hood(1.397, q * 0.186, 1.025, 0.222, accent);
        box(
          g,
          -1.413,
          0.949,
          q * 0.186,
          0.865,
          0.017,
          0.222,
          accent,
        ).rotation.z = 0.05;
      } else {
        // Taper the cream two-tone side flash into a V on the bonnet.
        const flash = box(
          g,
          1.35,
          deck(1.35) + 0.009,
          0.304 * q,
          0.961,
          0.016,
          0.095,
          pearl,
        );
        flash.rotation.set(0, q * 0.38, -Math.atan(slope), "ZYX");
        box(g, -1.43, 0.97, 0.45 * q, 0.76, 0.048, 0.045, chrome).rotation.z =
          0.046;
        box(g, 0.02, 0.61, q * 0.825, 1.457, 0.256, 0.024, accent, 0.01);
      }
    }
  }
  if (racer) {
    // An offset sash and a narrow pinstripe identify the wedge even from above.
    for (const [z, d] of [
      [-0.077, 0.208],
      [0.115, 0.066],
    ]) {
      hood(1.392, z, 1.026, d, accent);
      if (roof) box(g, -0.13, 1.532, z, 1.26, 0.011, d, accent);
    }
    box(g, -1.635, 1.21, 0, 0.265, 0.069, 1.714, charcoal, 0.031).rotation.z =
      -0.128;
    for (let j = 0; j < 5; j++)
      box(
        g,
        -1.07 - j * 0.116,
        1 - j * 0.006,
        0,
        0.09,
        0.054,
        0.808,
        tyre,
      ).rotation.z = 0.26;
  } else if (!retro) {
    // A low ram scoop leaves the twin bands uninterrupted on the GT.
    hood(1.307, 0, 0.395, 0.14, paint, 0.034, 0.059);
    hood(1.506, 0, 0.025, 0.116, charcoal, 0.032, 0.042);
    for (const q of sides)
      box(g, -1.707, 0.979, q * 0.52, 0.092, 0.146, 0.069, charcoal);
    box(g, -1.734, 1.064, 0, 0.173, 0.088, 1.42, charcoal, 0.023);
  } else {
    hood(1.367, 0, 1, 0.054, chrome);
    for (let j = 0; j < 4; j++)
      box(
        g,
        -1.236 - j * 0.131,
        0.992 - j * 0.005,
        0,
        0.036,
        0.048,
        0.931,
        chrome,
      );
  }
  if (roof) {
    // Hardtops are stationary cover, never confused with the six open cars.
    // Keep the ends of the sloped glass on the exact edges of the side glass.
    const base = 1.095,
      top = racer ? 0.63 : retro ? 0.755 : 0.715;
    const rise = 0.48,
      run = base - top,
      mid = (base + top) / 2;
    const rake = Math.atan2(run, rise),
      length = Math.hypot(run, rise);
    const roofPaint = retro ? pearl : paint;
    for (const q of sides) {
      glazing(
        g,
        -0.13 + mid * q,
        1.2,
        0,
        (q * Math.PI) / 2,
        rake,
        length,
        0.704,
      );
      box(g, -0.13 + base * q, 0.948, 0, 0.075, 0.061, 1.412, charcoal);
      glazing(
        g,
        -0.13,
        1.2,
        q * 0.704,
        q > 0 ? 0 : Math.PI,
        0,
        rise,
        base,
        top,
      );
      box(g, -0.13, 1.2, 0.709 * q, 0.076, rise, 0.051, charcoal);
      box(
        g,
        -0.13,
        0.979,
        0.711 * q,
        2.15,
        0.053,
        0.051,
        retro ? pearl : paint,
      );
      for (const a of sides)
        box(
          g,
          -0.13 + mid * a,
          1.2,
          0.697 * q,
          0.097,
          length + 0.046,
          0.089,
          roofPaint,
          0.018,
        ).rotation.z = a * rake;
    }
    box(
      g,
      -0.13,
      racer ? 1.468 : 1.476,
      0,
      2 * top + 0.133,
      0.123,
      1.455,
      roofPaint,
      0.04,
    );
    if (style === 0)
      for (const q of sides)
        box(g, -0.13, 1.54, q * 0.186, top * 2, 0.013, 0.222, accent);
    return;
  }
  // Deep bucket seats with coloured inserts, piping, headrests and roll hoops.
  box(g, -0.085, 0.971, 0, 1.971, 0.042, 1.495, black, 0.015);
  for (const q of sides) {
    const z = 0.453 * q;
    box(g, -0.074, 1.01, 0.807 * q, 1.544, 0.105, 0.094, paint, 0.033);
    box(g, -0.476, 1.21, z, 0.228, 0.504, 0.525, leather, 0.082).rotation.z =
      0.155;
    box(g, -0.35, 1.234, z, 0.057, 0.363, 0.321, charcoal, 0.026).rotation.z =
      0.155;
    for (const side of sides)
      box(
        g,
        -0.348,
        1.242,
        z + 0.143 * side,
        0.063,
        0.348,
        0.034,
        retro ? pearl : paint,
      ).rotation.z = 0.155;
    box(g, -0.034, 1.008, z, 0.655, 0.102, 0.492, leather, 0.049);
    box(g, -0.048, 1.057, z, 0.516, 0.015, 0.294, charcoal);
    box(
      g,
      -0.547,
      1.547,
      z,
      0.219,
      0.209,
      0.352,
      retro ? pearl : leather,
      0.055,
    );
    band(
      g,
      -0.757,
      1.185,
      z,
      0.251,
      0.04,
      retro ? chrome : charcoal,
      0,
      Math.PI,
    ).rotation.y = Math.PI / 2;
    for (const side of sides)
      box(g, -0.757, 1.083, z + side * 0.25, 0.072, 0.227, 0.072, edge);
    box(
      g,
      0.677,
      1.254,
      0.739 * q,
      0.084,
      0.679,
      0.076,
      retro ? pearl : paint,
    ).rotation.z = 0.489;
    box(g, 0.615, 1.104, 0.44 * q, 0.074, 0.142, 0.394, chrome, 0.022);
    for (let k = 0; k < 2; k++)
      disc(g, 0.565, 1.126, z + (0.08 - k * 0.16), 0.064, 0.038, black, "x");
  }
  box(g, 0.625, 1.027, 0, 0.328, 0.169, 1.489, charcoal, 0.044);
  box(g, 0.525, 1.053, 0, 0.186, 0.115, 0.216, 0x56dfee, 0.026);
  box(g, 0.023, 1.026, 0, 0.872, 0.097, 0.171, charcoal, 0.03);
  box(g, 0.203, 1.151, 0, 0.051, 0.172, 0.051, chrome);
  box(g, 0.203, 1.223, 0, 0.083, 0.072, 0.083, leather, 0.031);
  box(g, 0.52, 1.557, 0, 0.078, 0.071, 1.521, retro ? pearl : paint, 0.023);
  box(g, 0.512, 1.586, 0, 0.039, 0.014, 1.443, retro ? chrome : accent);
  box(g, 0.565, 1.472, 0, 0.063, 0.071, 0.244, black, 0.026);
}
function finish(g: T.Group) {
  const paint = bake(g).material;
  paint.roughness = 0.57;
  paint.metalness = 0.035;
}
export function parkedCar(g: T.Group, i: number) {
  body(g, i, true);
  for (const q of sides)
    for (const side of sides) {
      const wheels = new T.Group();
      wheel(wheels, q, i % 3);
      for (const p of [...wheels.children]) {
        p.position.x += side * axle;
        p.position.y += rubber;
        p.position.z += q * 0.76;
        g.add(p);
      }
    }
  finish(g);
}
export function roadster(i: number) {
  const model = new T.Group(),
    shell = new T.Group(),
    steering = new T.Group(),
    stop = new T.Group(),
    reverse = new T.Group();
  body(shell, i, false);
  finish(shell);
  model.add(shell);
  const glass = new T.Group();
  glazing(
    glass,
    0.68,
    1.25,
    0,
    Math.PI / 2,
    0.489,
    0.629,
    0.7255,
    0.7255,
    true,
  );
  const windscreen = bake(glass);
  shell.add(windscreen);
  windscreen.material.side = T.DoubleSide;
  windscreen.material.forceSinglePass = true;
  windscreen.material.transparent = true;
  windscreen.material.opacity = 0.42;
  windscreen.material.depthWrite = false;
  windscreen.castShadow = false;
  windscreen.material.roughness = 0.21;
  band(steering, 0, 0, 0, 0.212, 0.031, black);
  for (const a of [0, Math.PI, Math.PI * 1.5])
    box(
      steering,
      0.105 * Math.cos(a),
      0.105 * Math.sin(a),
      0,
      0.19,
      0.037,
      0.025,
      chrome,
    ).rotation.z = a;
  disc(steering, 0, 0, 0, 0.066, 0.059, charcoal);
  bake(steering);
  steering.position.set(0.366, 1.392, -0.48);
  steering.rotation.order = "YXZ";
  steering.rotation.y = Math.PI / 2;
  steering.rotation.x = -0.29;
  shell.add(steering, stop, reverse);
  for (const q of sides) {
    box(stop, -1.97, 0.691, q * 0.431, 0.018, 0.128, 0.274, 0xff3315);
    box(reverse, -1.949, 0.672, q * 0.213, 0.03, 0.067, 0.112, pearl);
  }
  box(stop, -1.885, 0.897, 0, 0.082, 0.041, 0.572, red);
  bake(stop).material.emissive.setHex(0xff3627);
  bake(reverse).material.emissive.setHex(0xfff6dc);
  const wheels = sides.flatMap((q) => {
    const parts = new T.Group();
    wheel(parts, q, i % 3);
    const back = bake(parts);
    back.material.roughness = 0.66;
    return sides.map((ax) => {
      const pivot = new T.Group(),
        rim = ax < 0 ? back : back.clone();
      pivot.position.set(ax * axle, rubber, q * 0.76);
      pivot.add(rim);
      model.add(pivot);
      return { pivot, rim, front: ax > 0 };
    });
  });
  let steer = 0;
  function update(car: Frame["cars"][number], dt: number, still: boolean) {
    if (!car.hp) return;
    const mix = 1 - Math.exp(-dt * 17);
    steer += (car.steer - steer) * mix;
    stop.visible = car.brake;
    reverse.visible = car.travel < -0.012;
    steering.rotation.z = -steer * 0.64;
    for (const w of wheels) {
      if (w.front) w.pivot.rotation.y = -steer * 0.44;
      if (!still) w.rim.rotation.z -= (car.travel * dt * 30) / rubber;
    }
    const bank = still ? 0 : car.travel * steer * 0.087;
    const lift = still
      ? 0
      : car.brake
        ? -0.043 * car.travel
        : 0.013 * car.throttle * (1 - Math.min(1, Math.abs(car.travel) * 2));
    shell.rotation.x += (bank - shell.rotation.x) * mix;
    shell.rotation.z += (lift - shell.rotation.z) * mix;
  }
  return {
    model,
    update,
    get turn() {
      return steer;
    },
  };
}
