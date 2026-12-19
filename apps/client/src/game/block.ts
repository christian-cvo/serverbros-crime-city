import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { solids } from "@serverbros/shared";
const dark = 0x202136,
  white = 0xfff2d5,
  red = 0xe63825,
  glass = 0x26556a,
  gold = 0xffab0a;
function part(
  g: T.Group,
  geo: T.BufferGeometry,
  x: number,
  y: number,
  z: number,
  c: number,
) {
  const m = new T.Mesh(geo, new T.MeshStandardMaterial({ color: c }));
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  g.add(m);
  return m;
}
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
  return part(
    g,
    r ? new RoundedBoxGeometry(w, h, d, 2, r) : new T.BoxGeometry(w, h, d),
    x,
    y,
    z,
    c,
  );
}
function orb(
  g: T.Group,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  c: number,
) {
  const o = part(g, new T.SphereGeometry(1, 16, 12), x, y, z, c);
  o.scale.set(w, h, d);
  return o;
}
// One vertex-coloured draw per independently fading object.
function bake(g: T.Group) {
  const pieces: T.BufferGeometry[] = [];
  for (const m of [...g.children]) {
    if (!(m instanceof T.Mesh) || !m.material.color || m.material.map) continue;
    m.updateMatrix();
    const a = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
    a.applyMatrix4(m.matrix);
    const colors = new Float32Array(a.attributes.position.count * 3);
    for (let i = 0; i < colors.length; i += 3)
      m.material.color.toArray(colors, i);
    a.setAttribute("color", new T.BufferAttribute(colors, 3));
    pieces.push(a);
    g.remove(m);
    m.geometry.dispose();
    m.material.dispose();
  }
  const mesh = new T.Mesh(
    mergeGeometries(pieces),
    new T.MeshStandardMaterial({ vertexColors: true }),
  );
  mesh.castShadow = mesh.receiveShadow = true;
  g.add(mesh);
  return mesh;
}
function sign(g: T.Group, t: string, y: number, z: number, width: number) {
  const canvas = document.createElement("canvas");
  canvas.width = 768;
  canvas.height = 128;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#bd3120";
  ctx.fillRect(0, 0, 768, 128);
  ctx.font = "900 84px sans-serif";
  ctx.textAlign = "center";
  ctx.fillStyle = "#fff3c6";
  ctx.fillText(t, 384, 94, 716);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  const mesh = new T.Mesh(
    new T.PlaneGeometry(width, 0.78),
    new T.MeshBasicMaterial({ map }),
  );
  mesh.position.set(0, y, z);
  g.add(mesh);
}
export function street(scene: T.Scene) {
  const floor = new T.Group();
  scene.add(floor);
  const blocks: T.Group[] = [];
  const asphalt = box(floor, 0, -0.12, 0, 80, 0.2, 80, 0x585562);
  const samples = new Uint8Array(256 * 256 * 4);
  for (let n = 0; n < samples.length; n += 4) {
    const v = 193 + Math.random() * 62;
    samples.set([v, v, v, 255], n);
  }
  const grain = new T.DataTexture(samples, 256, 256);
  grain.wrapS = grain.wrapT = T.RepeatWrapping;
  grain.repeat.set(28, 28);
  grain.generateMipmaps = true;
  grain.minFilter = T.LinearMipMapLinearFilter;
  grain.needsUpdate = true;
  asphalt.material.map = grain;
  let seed = 84;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let x = -28; x <= 28; x++) {
    if (x % 2 === 0 && x !== 4) box(floor, x, 0, 0, 0.98, 0.014, 0.078, white);
    for (const q of [-1, 1]) {
      box(floor, x, 0, q * 3.13, 1, 0.015, 0.055, gold);
      box(
        floor,
        x,
        0.035,
        q * 3.45,
        0.99,
        0.14,
        0.23,
        x % 3 === 0 ? red : white,
      );
      for (let j = 0; j < 8; j++)
        box(
          floor,
          x,
          0.017,
          q * (4 + j),
          0.99,
          0.16,
          0.99,
          [0xcfbfae, 0xd4c4ae, 0xcabbaa][Math.floor(rand() * 3)],
        );
    }
  }
  for (let j = 0; j < 10; j++)
    box(floor, 4.55, 0, j * 0.63 - 2.85, 1.42, 0.02, 0.34, white);
  for (let j = 0; j < 340; j++) {
    const x = rand() * 29 - 14,
      z = (j % 2 ? 1 : -1) * (2.68 + rand() * 2);
    box(
      floor,
      x,
      Math.abs(z) > 3.35 ? 0.108 : 0.001,
      z,
      0.07,
      0.012,
      0.038,
      j % 3 ? 0xab6630 : gold,
    ).rotation.y = rand() * 6;
  }
  for (const x of [-4, 1.6, 6.6]) {
    orb(floor, x, 0, 1.9, 0.39, 0.02, 0.39, dark);
    for (let i = -3; i <= 3; i++)
      box(
        floor,
        x,
        0.022,
        1.9 + i * 0.082,
        0.62 - Math.abs(i) * 0.047,
        0.015,
        0.032,
        0x908679,
      );
  }
  for (const x of [-5.2, -4.55, 1.6, 3.3, 4]) {
    const z = x > 3 ? 3 : -3;
    box(floor, x, 0.05, z, 0.4, 0.1, 0.4, dark);
    part(
      floor,
      new T.CylinderGeometry(0.035, 0.18, 0.53, 12),
      x,
      0.35,
      z,
      0xff5609,
    );
    part(
      floor,
      new T.CylinderGeometry(0.092, 0.12, 0.1, 12),
      x,
      0.38,
      z,
      white,
    );
  }
  for (const b of solids) {
    const g = new T.Group();
    scene.add(g);
    blocks.push(g);
    g.position.set(b.x, 0, b.z);
    const { i, w, d } = b;
    if (b.kind === "house") {
      const h = [4, 5.6, 4.8, 5, 4, 5.5][i];
      if (b.z > 0) g.rotation.y = Math.PI;
      box(
        g,
        0,
        h / 2,
        0,
        w,
        h,
        d,
        [0xbf6747, 0x35837e, 0xb45639, 0xa86652, 0xe29d55, 0x58798a][i],
      );
      for (let y = 0.22; y < h - 0.2; y += 0.245) {
        for (let j = 0; j < w / 0.62 - 1; j++) {
          const x =
            -w / 2 + 0.32 + j * 0.62 + (Math.floor(y / 0.245) % 2) * 0.31;
          box(
            g,
            x,
            y,
            2.503,
            0.6,
            0.219,
            0.016,
            [0xb65939, 0x96492e, 0xc96b45, 0xa85134][Math.floor(rand() * 4)],
          );
        }
      }
      for (const side of [-1, 1]) {
        box(g, side * (w * 0.5 - 0.09), h * 0.5, 2.57, 0.105, h, 0.09, dark);
        for (let y = 0.36; y < h; y += 1.3)
          box(g, side * (w * 0.5 - 0.09), y, 2.58, 0.15, 0.06, 0.12, white);
      }
      box(g, 0, h, 0, w + 0.18, 0.22, d + 0.2, white);
      box(g, 0, h + 0.16, 0, w - 0.12, 0.13, d - 0.12, 0x747887);
      box(g, -1, h + 0.49, 0.2, 1.6, 0.59, 1.23, 0xa2aba8);
      for (let k = 0; k < 8; k++)
        box(g, -1.62 + k * 0.176, h + 0.8, 0.2, 0.08, 0.04, 0.96, dark);
      for (const side of [-1, 1]) {
        for (let x = -w / 2 + 0.75; x < w / 2 - 0.2; x += 1.36) {
          for (let y = 1.28; y < h - 1; y += 2.6) {
            box(g, x, y, side * 2.52, 1.23, 1.83, 0.12, white);
            box(g, x, y, side * 2.6, 1.1, 1.67, 0.07, glass);
            box(g, x, y - 0.25, side * 2.65, 0.045, 1.15, 0.04, 0x193446);
            box(g, x - 0.32, y + 0.55, side * 2.65, 0.38, 0.16, 0.03, 0x6a9698);
            box(g, x + 0.3, y + 0.55, side * 2.65, 0.32, 0.16, 0.03, 0xffcf80);
            box(g, x, y + 0.31, side * 2.65, 1.11, 0.07, 0.04, white);
            box(g, x, y - 0.85, side * 2.62, 1.31, 0.1, 0.25, white);
          }
        }
        for (let z = -1.52; z < 2; z += 1.52) {
          box(g, (side * w) / 2, 1.42, z, 0.14, 1.92, 1.22, white);
          box(g, side * (w / 2 + 0.09), 1.42, z, 0.09, 1.78, 1.08, glass);
        }
      }
      for (let k = 0; k < 20; k++) {
        const x = ((k - 9.5) * w) / 20,
          c =
            k % 2
              ? white
              : i === 0
                ? red
                : [red, 0x216d64, 0xd3532c, 0x29627b, 0x187769, 0xe58a14][i];
        box(g, x, 2.52, 3, w / 20, 0.115, 1.18, c).rotation.x = 0.32;
        box(g, x, 2.25, 3.54, w / 20, 0.24, 0.14, c, 0.03);
      }
      sign(
        g,
        ["BURGER BROS", "ARCADE", "PIZZA", "GARAGE", "SUNSET CLUB", "HOTEL"][i],
        3.21,
        2.64,
        w - 0.18,
      );
      if (!i) {
        for (const [y, r, hue] of [
          [2.93, 0.68, 0xe58b30],
          [3.1, 0.72, 0x448f33],
          [3.22, 0.7, 0x6a2f21],
          [3.34, 0.73, gold],
          [3.49, 0.68, 0xf7952e],
        ])
          orb(g, 3.42, y, 3, r, y === 3.49 ? 0.32 : 0.126, r, hue);
        for (let k = 0; k < 12; k++)
          orb(
            g,
            3.42 + 0.42 * Math.cos(k * 2),
            3.74,
            3 + 0.42 * Math.sin(k * 2),
            0.048,
            0.02,
            0.029,
            white,
          );
        for (const x of [-5.9, -2.8]) {
          box(floor, x, 0.5, -4.37, 0.095, 0.85, 0.095, dark);
          orb(floor, x, 0.94, -4.37, 0.49, 0.055, 0.49, 0x94492e);
          for (const q of [-1, 1]) {
            box(floor, x + q * 0.67, 0.35, -4.37, 0.08, 0.57, 0.08, dark);
            orb(floor, x + q * 0.67, 0.63, -4.37, 0.223, 0.06, 0.223, red);
          }
        }
      }
    }
    if (b.kind === "tree") {
      box(g, 0, 0.24, 0, 1, 0.32, 1, white);
      box(g, 0, 0.41, 0, 0.88, 0.07, 0.88, 0x467340);
      box(g, 0, 1.33, 0, 0.23, 2, 0.24, 0x804832);
      for (let k = 0; k < 11; k++)
        orb(
          g,
          0.54 * Math.cos(k * 2.38),
          2 + rand() * 0.78,
          0.53 * Math.sin(k * 2.38),
          0.64,
          0.77,
          0.63,
          [0x658e39, 0x31704a, 0x91ac39][k % 3],
        );
      orb(g, 0, 3, 0, 0.78, 0.8, 0.76, 0x82a435);
    }
    if (b.kind === "car") {
      const c = [gold, red, 0x209785, 0x3371b8][i];
      box(g, 0, 0.57, 0, w, 0.74, d, c, 0.14);
      box(g, -0.14, 1, 0, 2.23, 0.87, 1.62, glass, 0.18);
      box(g, -0.14, 1.42, 0, 2.13, 0.14, 1.64, c, 0.06);
      for (const q of [-1, 1]) {
        box(g, 0, 1.16, 0.81 * q, 0.1, 0.47, 0.06, c);
        box(g, 1.38, 0.95, 0.23 * q, 0.8, 0.015, 0.15, white);
        box(g, q * 1.93, 0.42, 0, 0.1, 0.18, 1.7, dark);
        for (const a of [-1, 1]) {
          box(
            g,
            q * 1.91,
            0.73,
            a * 0.57,
            0.09,
            0.19,
            0.39,
            q === 1 ? white : red,
          );
          for (const [radius, depth, col] of [
            [0.408, 0.22, dark],
            [0.235, 0.24, white],
            [0.131, 0.27, dark],
          ])
            part(
              g,
              new T.CylinderGeometry(radius, radius, depth, 20),
              q * 1.23,
              0.41,
              a * 0.85,
              col,
            ).rotation.x = Math.PI / 2;
        }
      }
    }
    if (b.kind === "soda") {
      box(g, 0, 1, 0, 1, 1.85, d, red, 0.08);
      box(g, 0, 1, 0.44, 0.84, 1.32, 0.08, dark);
      for (let j = 0; j < 12; j++)
        box(
          g,
          -0.29 + (j % 4) * 0.19,
          0.68 + Math.floor(j / 4) * 0.33,
          0.5,
          0.13,
          0.23,
          0.09,
          [gold, red, 0x00bcec, 0x459043][j % 4],
        );
    }
    bake(g);
  }
  for (const x of [-9.6, 1.45, 7.36]) {
    box(floor, x, 1.9, -3.82, 0.06, 3.66, 0.06, dark);
    box(floor, x, 3.72, -3.42, 0.08, 0.08, 0.86, dark);
    box(floor, x, 3.72, -2.95, 0.32, 0.13, 0.67, dark);
  }
  for (const q of [-1, 1]) {
    box(floor, q * 14.14, 0.42, 0, 0.24, 0.89, 21, 0xc3422b);
    box(floor, 0, 0.42, q * 10.1, 28, 0.89, 0.23, 0xc3422b);
    for (let k = -10; k <= 10; k++)
      box(floor, q * 14.14, 0.9, k, 0.25, 0.07, 0.5, white);
  }
  for (const [x, z] of [
    [-1.6, -3.69],
    [5.3, 3.8],
    [-7.4, 3.8],
  ]) {
    part(floor, new T.CylinderGeometry(0.13, 0.15, 0.6, 12), x, 0.42, z, red);
    orb(floor, x, 0.75, z, 0.17, 0.13, 0.17, red);
    box(floor, x, 0.57, z, 0.47, 0.13, 0.14, red);
    box(floor, x, 0.2, z, 0.33, 0.06, 0.33, dark);
  }
  for (const x of [-10.4, 5.2, 10.6]) {
    box(floor, x, 0.47, -4.88, 0.8, 0.78, 0.62, 0x26554e, 0.065);
    box(floor, x, 0.87, -4.88, 0.85, 0.1, 0.68, dark);
    box(floor, x, 0.54, -4.56, 0.36, 0.19, 0.04, white);
  }
  bake(floor);
  return blocks;
}
export function avatar(local: boolean) {
  const g = new T.Group(),
    c = local ? 0x00bafb : 0xff293a,
    s = 0xffad6b;
  const hips = new T.Group();
  g.add(hips);
  const feet = [-1, 1].map((q) => {
    const leg = new T.Group();
    leg.position.set(0, 0.61, q * 0.17);
    hips.add(leg);
    box(leg, 0, -0.25, 0, 0.24, 0.51, 0.245, dark, 0.08);
    box(leg, 0.07, -0.46, 0, 0.45, 0.24, 0.29, c, 0.08);
    box(leg, 0.07, -0.55, 0, 0.46, 0.085, 0.3, white, 0.04);
    bake(leg);
    return leg;
  });
  box(g, 0, 0.87, 0, 0.54, 0.67, 0.59, c, 0.13);
  box(g, -0.3, 0.91, 0, 0.24, 0.52, 0.45, dark, 0.1);
  orb(g, 0, 1.2, 0, 0.357, 0.143, 0.359, c);
  orb(g, 0, 1.56, 0, 0.372, 0.39, 0.38, s);
  orb(g, -0.087, 1.65, 0, 0.354, 0.39, 0.39, dark);
  for (const q of [-1, 1]) {
    orb(g, 0.323, 1.59, q * 0.142, 0.048, 0.083, 0.05, dark);
    box(g, 0.2, 1, q * 0.32, 0.56, 0.24, 0.24, c, 0.1);
    orb(g, 0.5, 1.05, q * 0.17, 0.14, 0.14, 0.14, s);
  }
  if (local) {
    orb(g, 0, 1.85, 0, 0.425, 0.24, 0.43, c);
    orb(g, 0.33, 1.81, 0, 0.34, 0.05, 0.38, c);
    orb(g, 0, 2.079, 0, 0.05, 0.045, 0.05, white);
  } else {
    for (let k = -1; k <= 1; k++)
      orb(g, k * 0.21, 2 - 0.066 * Math.abs(k), 0, 0.136, 0.185, 0.126, red);
    orb(g, 0.4, 1.47, 0, 0.21, 0.091, 0.14, gold);
  }
  box(g, -0.422, 0.88, 0, 0.06, 0.24, 0.34, 0x514450, 0.03);
  box(g, 0, 0.66, 0, 0.56, 0.11, 0.61, 0x342935, 0.03);
  box(g, 0.274, 0.69, 0, 0.04, 0.09, 0.13, gold);
  for (const q of [-1, 1]) {
    box(g, 0.285, 1.09, q * 0.11, 0.04, 0.22, 0.025, white);
    box(g, 0.12, 1.59, q * 0.358, 0.39, 0.048, 0.045, dark);
    box(g, 0.352, 1.59, q * 0.143, 0.088, 0.148, 0.22, dark, 0.04);
    box(g, 0.4, 1.63, q * 0.143, 0.012, 0.024, 0.115, 0x84b0cf);
  }
  bake(g);
  const gun = new T.Group();
  g.add(gun);
  box(gun, 0.71, 1.16, 0, 0.83, 0.21, 0.21, dark, 0.034);
  box(gun, 0.72, 1.275, 0, 0.68, 0.045, 0.16, gold);
  box(gun, 0.73, 1, 0, 0.15, 0.37, 0.14, dark);
  box(gun, 1.16, 1.16, 0, 0.23, 0.14, 0.14, dark);
  bake(gun);
  const fish = new T.Group();
  g.add(fish);
  orb(fish, 0.96, 1.16, 0, 0.55, 0.23, 0.14, 0x43d2bd);
  orb(fish, 0.5, 1.16, 0, 0.13, 0.29, 0.07, gold);
  for (const q of [-1, 1])
    orb(fish, 1.27, 1.21, 0.113 * q, 0.055, 0.055, 0.03, dark);
  bake(fish);
  return { g, feet, gun, fish, hips, stride: 0 };
}
export function barrel() {
  const g = new T.Group();
  for (const [y, r, h, c] of [
    [0.5, 0.36, 0.97, red],
    [0.5, 0.37, 0.28, gold],
    [0.12, 0.38, 0.07, dark],
    [0.9, 0.38, 0.07, dark],
    [0.99, 0.35, 0.03, 0x793329],
    [1.025, 0.075, 0.05, dark],
  ])
    part(g, new T.CylinderGeometry(r, r, h, 18), 0, y, 0, c);
  for (let j = 0; j < 8; j++) {
    const a = (j * Math.PI) / 4;
    box(
      g,
      Math.sin(a) * 0.37,
      0.5,
      Math.cos(a) * 0.37,
      0.14,
      0.14,
      0.04,
      dark,
    ).rotation.set(0, a, 0.785, "YXZ");
  }
  bake(g);
  return g;
}
