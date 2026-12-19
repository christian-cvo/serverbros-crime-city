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
const charcoal = 0x1f2332,
  tyre = 0x191a24,
  black = 0x101421,
  chrome = 0xb9cbd4,
  pearl = 0xfff1cc,
  amber = 0xff7415,
  lens = 0xfaffed,
  red = 0xff2524;
const schemes = [
  [0xffab0c, 0x26263b, 0x924020],
  [0xf03527, 0xffe6bc, 0x982e2b],
  [0x12a799, 0xffebc6, 0xb95b32],
  [0x3779dd, 0xfff8d7, 0x3f506b],
  [0x864bd2, 0x32234b, 0xa76541],
  [0xff6428, 0xffe5ab, 0x84392a],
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
  const m = part(g, new T.CylinderGeometry(r, r, depth, 20), x, y, z, color);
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
    new T.TorusGeometry(r, width, 5, 24, arc),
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
    for (let k = 0; k <= 14; k++)
      sections.push(a * axle + 0.434 * Math.cos((k * Math.PI) / 14));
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
      chamfer = Math.min(0.112, (y - cut) * 0.55);
    const rim = [
      [cut, w - 0.048],
      [Math.max(y - chamfer - 0.135, cut + 0.016), w],
      [y - chamfer, w],
      [y - 0.032, w - 0.048],
      [y, w - 0.147],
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
  geo.computeVertexNormals();
  part(g, geo, 0, 0, 0, paint);
  // The main shell has a recessed dark transmission tunnel behind the arches.
  box(g, 0, 0.445, 0, 3.54, 0.48, 1.186, tyre, 0.036);
  return { deck, slope };
}
function wheel(g: T.Group, q: number, style: number) {
  const rim = style === 2 ? pearl : chrome;
  for (const [r, d, z, tint] of [
    [rubber, 0.234, 0, tyre],
    [0.337, 0.024, 0.116, 0x262634],
    [0.255, 0.033, 0.122, rim],
    [0.218, 0.038, 0.129, black],
    [0.16, 0.024, 0.14, 0x596275],
  ])
    disc(g, 0, 0, q * z, r, d, tint);
  const count = [5, 7, 4][style];
  for (let k = 0; k < count; k++) {
    const a = (k * 2 * Math.PI) / count;
    box(
      g,
      0.13 * Math.cos(a),
      0.13 * Math.sin(a),
      q * 0.156,
      0.181,
      style === 1 ? 0.036 : 0.058,
      0.026,
      rim,
    ).rotation.z = a + 0.13 * q;
  }
  disc(g, 0, 0, q * 0.158, style === 2 ? 0.131 : 0.092, 0.049, charcoal);
  disc(
    g,
    0,
    0,
    q * 0.186,
    style === 2 ? 0.095 : 0.043,
    0.017,
    style === 2 ? chrome : amber,
  );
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
    box(g, 0.008, 0.338, q * 0.846, 1.48, 0.065, 0.04, accent);
    box(
      g,
      -0.062,
      0.845,
      0.833 * q,
      1.286,
      0.021,
      0.046,
      retro ? chrome : accent,
    );
    for (const x of [-0.608, 0.598])
      box(g, x, 0.59, 0.848 * q, 0.016, 0.456, 0.013, 0x512d35);
    box(g, -0.427, 0.742, q * 0.861, 0.203, 0.044, 0.054, chrome, 0.016);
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
    box(g, 0.548, 1.085, 0.942 * q, 0.017, 0.091, 0.149, 0x91c3dc, 0.008);
    // Recessed amber markers, tail clusters and twin stainless exhausts.
    box(g, 1.693, 0.504, q * 0.814, 0.138, 0.059, 0.046, amber).rotation.y =
      q * 0.346;
    for (let n = 0; n < 3; n++)
      box(
        g,
        -1.943,
        0.688,
        q * (0.33 + n * 0.096),
        0.042,
        0.144,
        0.069,
        red,
        0.013,
      );
    for (const [r, col, off] of [
      [0.092, chrome, 0],
      [0.063, black, 0.012],
    ])
      disc(g, -1.87 - off, 0.247, 0.46 * q, r, 0.17, col, "x");
    if (racer) {
      hood(1.529, q * 0.487, 0.474, 0.224, black, 0.021, 0.038);
      hood(1.547, q * 0.485, 0.409, 0.116, lens, 0.042, 0.018);
      box(g, 1.947, 0.56, 0.47 * q, 0.023, 0.043, 0.194, amber, 0.01);
      for (let j = 0; j < 3; j++)
        hood(1.23 + j * 0.122, q * 0.28, 0.062, 0.197, charcoal);
      for (let j = 0; j < 3; j++)
        box(
          g,
          -0.39 + j * 0.102,
          0.519,
          q * 0.844,
          0.06,
          0.215,
          0.035,
          black,
        ).rotation.z = -0.29;
      box(g, -1.58, 1.074, 0.527 * q, 0.115, 0.318, 0.053, black).rotation.z =
        0.22;
      box(g, -1.636, 1.222, 0.842 * q, 0.329, 0.152, 0.04, paint, 0.018);
    } else {
      for (const z of retro ? [0.485] : [0.375, 0.587]) {
        const x = z > 0.53 ? 1.885 : 1.923,
          r = retro ? 0.165 : 0.096;
        disc(g, x, 0.651, z * q, r, 0.086, retro ? chrome : black, "x");
        disc(g, x + 0.046, 0.651, z * q, r * 0.789, 0.027, lens, "x");
      }
      if (!retro) {
        hood(1.397, q * 0.23, 1.025, 0.193, accent);
        hood(1.396, q * 0.369, 1.028, 0.025, accent);
        box(
          g,
          -1.413,
          0.949,
          q * 0.23,
          0.865,
          0.017,
          0.193,
          accent,
        ).rotation.z = 0.05;
      } else {
        hood(1.35, 0.49 * q, 0.96, 0.034, chrome);
        box(g, -1.43, 0.97, 0.45 * q, 0.76, 0.048, 0.045, chrome).rotation.z =
          0.046;
        box(g, 0.02, 0.61, q * 0.825, 1.457, 0.256, 0.024, accent, 0.01);
      }
    }
  }
  if (racer) {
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
    hood(1.287, 0, 0.5, 0.5, paint, 0.061, 0.118);
    hood(1.528, 0, 0.044, 0.414, black, 0.064, 0.076);
    box(g, -1.751, 0.976, 0, 0.128, 0.116, 1.341, accent, 0.047);
  } else {
    hood(1.367, 0, 1, 0.045, chrome);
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
    const glass = 0x284963;
    box(g, -0.131, 1.153, 0, 1.754, 0.58, 1.436, glass, 0.11);
    for (const q of sides) {
      box(
        g,
        -0.13 + 0.927 * q,
        1.206,
        0,
        0.133,
        0.716,
        1.372,
        glass,
        0.044,
      ).rotation.z = q * 0.639;
      box(g, -0.131, 1.178, 0.716 * q, 0.069, 0.468, 0.055, paint);
      box(g, -0.131, 1.005, 0.727 * q, 1.781, 0.035, 0.041, chrome);
      for (const a of sides)
        box(
          g,
          -0.13 + 0.928 * a,
          1.196,
          0.689 * q,
          0.104,
          0.72,
          0.093,
          paint,
          0.027,
        ).rotation.z = a * 0.639;
    }
    box(g, -0.125, 1.476, 0, 1.662, 0.123, 1.455, retro ? pearl : paint, 0.054);
    if (style === 0)
      for (const q of sides)
        box(g, -0.125, 1.54, q * 0.23, 1.54, 0.013, 0.193, accent);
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
    for (let k = 0; k < 4; k++)
      box(g, -0.33, 1.123 + k * 0.071, z, 0.033, 0.017, 0.29, leather);
    box(g, -0.034, 1.008, z, 0.655, 0.102, 0.492, leather, 0.049);
    box(g, -0.547, 1.547, z, 0.219, 0.209, 0.352, leather, 0.075);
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
    box(g, 0.677, 1.254, 0.739 * q, 0.073, 0.679, 0.069, edge).rotation.z =
      0.489;
    box(g, 0.615, 1.104, 0.44 * q, 0.074, 0.142, 0.394, chrome, 0.022);
    for (let k = 0; k < 2; k++)
      disc(g, 0.565, 1.126, z + (0.08 - k * 0.16), 0.064, 0.038, black, "x");
  }
  box(g, 0.625, 1.027, 0, 0.328, 0.169, 1.489, charcoal, 0.044);
  box(g, 0.525, 1.053, 0, 0.186, 0.115, 0.216, 0x56dfee, 0.026);
  box(g, 0.023, 1.026, 0, 0.872, 0.097, 0.171, charcoal, 0.03);
  box(g, 0.203, 1.151, 0, 0.051, 0.172, 0.051, chrome);
  box(g, 0.203, 1.223, 0, 0.083, 0.072, 0.083, leather, 0.031);
  box(g, 0.52, 1.557, 0, 0.071, 0.062, 1.521, edge, 0.026);
  box(g, 0.512, 1.586, 0, 0.029, 0.014, 1.443, chrome);
  box(g, 0.565, 1.472, 0, 0.063, 0.071, 0.244, black, 0.026);
}
function finish(g: T.Group) {
  const paint = bake(g).material;
  paint.roughness = 0.46;
  paint.metalness = 0.095;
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
  const windscreen = box(shell, 0.68, 1.25, 0, 0.032, 0.629, 1.451, 0x75c7e6);
  windscreen.rotation.z = 0.489;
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
