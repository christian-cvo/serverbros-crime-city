import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { solids, stores } from "@serverbros/shared";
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
  ctx.fillStyle =
    t === "POLIZEI"
      ? "#215591"
      : t === "CITY BANK"
        ? "#244235"
        : t === "FRISCHMARKT"
          ? "#18794e"
          : "#bd3120";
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
  return mesh;
}
function signAt(
  g: T.Group,
  text: string,
  x: number,
  y: number,
  z: number,
  w: number,
) {
  const m = sign(g, text, y, z, w);
  m.position.x = x;
  m.name = "frontage";
}
export function street(scene: T.Scene) {
  const floor = new T.Group();
  scene.add(floor);
  const blocks: T.Group[] = [];
  const asphalt = box(floor, 0, -0.12, 0, 110, 0.2, 110, 0x585562);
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
    if (Math.abs(x) > 13) continue;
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
    if (b.kind === "bench") {
      const x = 0,
        z = 0;
      for (const q of [-1, 1])
        box(g, x + q * 0.87, 0.35, z, 0.084, 0.53, 0.42, dark);
      for (let j = -1; j <= 1; j++)
        box(g, x, 0.62, z + 0.18 * j, 2.05, 0.082, 0.14, 0x99512e);
      for (const v of [0.85, 1.055])
        box(g, x, v, z - 0.27, 2.05, 0.17, 0.07, 0xbb6a3b);
    }

    if (b.kind === "barricade") {
      const x = 0,
        z = 0;
      box(g, x, 0.67, z, 2.18, 0.24, 0.14, white);
      for (let n = -2; n <= 2; n++)
        box(g, x + 0.39 * n, 0.67, z, 0.19, 0.244, 0.145, 0xe05c1d).rotation.z =
          -0.42;
      for (const q of [-1, 1])
        box(g, x + 0.82 * q, 0.38, z, 0.09, 0.59, 0.22, dark);
    }

    if (b.kind === "planter") {
      const x = 0,
        z = 0;
      box(g, x, 0.36, z, 1.88, 0.5, 0.75, 0x9a7261, 0.062);
      for (const q of [-1, 0, 1])
        orb(
          g,
          x + q * 0.55,
          0.76,
          z,
          0.4,
          0.35 + rand() * 0.16,
          0.37,
          [0x417747, 0x8eaa40, 0x568b44][q + 1],
        );
    }

    if (b.kind === "wall" || b.kind === "counter") {
      const h = b.kind === "wall" ? 2.65 : 1.04;
      box(g, 0, h / 2, 0, w, h, d, stores[i].paint);
      box(g, 0, h, 0, w + 0.07, 0.11, d + 0.07, white);
      if (h < 2)
        for (let k = -2; k <= 2; k++)
          box(
            g,
            k * 0.3,
            h + 0.17,
            0,
            0.23,
            0.27,
            0.25,
            [gold, red, glass][(k + 3) % 3],
          );
    }
    if (b.kind === "villa") {
      const h = i < 3 ? 2.8 : 4.7;
      box(g, 0, h / 2, 0, w, h, d, [0xca7556, 0xedd19a, 0x64837a][i % 3]);
      box(g, 0, h, 0, w + 0.22, 0.22, d + 0.22, white);
      for (const side of [-1, 1]) {
        for (const x of [-2, 2])
          for (let y = 1.5; y < h; y += 2) {
            box(g, x, y, side * 2, 1.44, 1.42, 0.11, white);
            box(g, x, y, side * 2.08, 1.3, 1.3, 0.09, glass);
            box(g, x, y, side * 2.14, 0.06, 1.26, 0.04, white);
          }
        box(g, 0, 1.12, side * 2, 0.99, 2.2, 0.11, dark);
        box(
          g,
          0,
          h + 0.5,
          side * 1.04,
          6.45,
          0.16,
          2.45,
          i % 2 ? 0x953c2d : 0x344057,
        ).rotation.x = 0.42 * side;
      }
    }
    if (b.kind === "container") {
      const color = [0xb54223, 0x26767a, 0x476487][i % 3];
      box(g, 0, 1.18, 0, w, 2.36, d, color);
      for (let x = -2.9; x < 3; x += 0.29)
        box(g, x, 1.17, 0, 0.09, 2.27, d + 0.1, color);
      for (const side of [-1, 1])
        box(g, side * 3, 1.18, 0, 0.08, 2.32, 0.08, white);
    }
    if (b.kind === "crane") {
      box(g, 0, 3.7, 0, 1, 7.4, 1, gold);
      for (let j = 0; j < 15; j++)
        box(g, 0, 0.5 * j, 0, 1.06, 0.08, 1.06, dark);
      box(g, 1, 7.4, 0, 12, 0.55, 0.72, gold);
      box(g, 6, 5.9, 0, 0.045, 3, 0.045, dark);
      box(g, -4, 7, 0, 2, 1.5, 1.6, glass);
    }
    if (b.kind === "stack") {
      for (let n = 0; n < 8; n++)
        part(
          g,
          new T.CylinderGeometry(0.85, 0.89, 1, 20),
          0,
          n + 0.5,
          0,
          n % 2 ? red : white,
        );
    }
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
  for (const side of [-1, 1]) {
    box(floor, 39 * side, 0.42, 0, 0.2, 0.9, 64, red);
    box(floor, 0, 0.42, 32 * side, 78, 0.9, 0.2, red);
    for (let n = -39; n <= 39; n += 2) {
      box(floor, n, 0.88, 32 * side, 1, 0.04, 0.22, white);
      if (Math.abs(n) < 32)
        box(floor, 39 * side, 0.88, n, 0.22, 0.04, 1, white);
    }
  }
  for (const x of [-29, 0, 29])
    for (const z of [-25, -7.5, 7.5, 25]) {
      if (!x && Math.abs(z) < 10) continue;
      const w = x ? 19 : 28,
        d = Math.abs(z) > 10 ? 13 : 8;
      box(
        floor,
        x,
        0.013,
        z,
        w,
        0.16,
        d,
        z === -25 && !x
          ? 0x72974a
          : x === 29 && z === -25
            ? 0xbd9161
            : 0xc2b7a4,
      );
      for (const q of [-1, 1])
        box(floor, x, 0.093, z + (q * d) / 2, w, 0.06, 0.17, white);
    }
  for (const q of [-1, 1])
    for (let n = -38; n < 39; n += 2) {
      box(floor, n, 0, 15 * q, 0.95, 0.02, 0.08, gold);
      if (Math.abs(n) < 32)
        box(floor, q * 17, 0.005, n, 0.08, 0.019, 0.95, white);
    }
  box(floor, 0, 0.11, -23, 27, 0.03, 1.35, 0xd1ae7b);
  box(floor, 0, 0.11, -25, 1.35, 0.03, 12, 0xd1ae7b);
  // Finish the eight outer districts with crossings, shop interiors and street furniture.
  for (const a of stores) {
    box(
      floor,
      a.x,
      0.12,
      a.z,
      7.96,
      0.07,
      6,
      a.x > 0 ? 0xc1ada0 : a.x < 0 ? 0x899aa5 : 0xb28964,
    );
    for (let i = -3; i <= 3; i++)
      box(floor, a.x + i, 0.16, a.z, 0.035, 0.01, 6, 0x64575b);
    for (const q of [-1, 1]) {
      const x = a.x + q * 2.35;
      if (a.x > 0) {
        // teller grilles and a brass vault door
        for (let j = 0; j < 7; j++)
          box(
            floor,
            x - 0.73 + j * 0.24,
            1.68,
            a.z - 0.8,
            0.03,
            1.32,
            0.035,
            gold,
          );
        part(
          floor,
          new T.CylinderGeometry(0.87, 0.87, 0.135, 24),
          x,
          1.35,
          a.z - 2.8,
          0x3e4955,
        ).rotation.x = Math.PI / 2;
        part(
          floor,
          new T.TorusGeometry(0.61, 0.052, 6, 20),
          x,
          1.35,
          a.z - 2.71,
          gold,
        );
        for (let j = 0; j < 3; j++)
          box(
            floor,
            x,
            1.35,
            a.z - 2.65,
            0.084,
            1.13,
            0.067,
            white,
          ).rotation.z = (j * Math.PI) / 3;
      } else if (a.x < 0) {
        for (let j = 0; j < 3; j++) {
          const u = x - 0.79 + 0.77 * j;
          box(floor, u, 1.22, a.z - 2.8, 0.72, 2.1, 0.12, 0x203951);
          box(floor, u, 1.66, a.z - 2.73, 0.46, 0.34, 0.033, glass);
          box(floor, u + 0.19, 1.04, a.z - 2.7, 0.1, 0.18, 0.04, gold);
        }
        box(floor, x, 2.75, a.z + 3, 0.92, 0.16, 0.28, q > 0 ? 0x148aff : red);
        box(floor, x, 1.37, a.z - 0.68, 0.51, 0.37, 0.11, dark);
        box(floor, x, 1.38, a.z - 0.62, 0.43, 0.27, 0.03, 0x72d8ef);
      } else {
        for (let j = 0; j < 3; j++) {
          box(floor, x, 0.58 + j * 0.55, a.z - 2.69, 2.67, 0.08, 0.29, white);
          for (let k = 0; k < 8; k++)
            box(
              floor,
              x - 1.11 + k * 0.31,
              0.81 + j * 0.55,
              a.z - 2.71,
              0.264,
              0.38,
              0.19,
              [red, 0x419459, gold, glass, white][(j + 2 * k) % 5],
            );
        }
      }
    }
    for (let j = -1; j <= 1; j++)
      box(floor, a.x + j * 0.54, 0.167, a.z + 2.56, 0.36, 0.015, 0.6, a.paint);
    signAt(floor, a.title, a.x, 2.88, a.z + 3.16, 7.96);
  }
  signAt(floor, "NOVA FUEL", -26.5, 3.8, 22.35, 8);
  for (const x of [-30, -23]) {
    box(floor, x, 1.9, 22, 0.15, 3.8, 0.15, dark);
    box(floor, x, 3.39, 22, 0.62, 0.12, 0.8, red);
  }
  box(floor, -26.5, 4.24, 22, 8.15, 0.095, 0.8, white);
  for (const q of [-1, 1])
    for (const x of [-17, 17])
      for (const z of [-15, 0, 15]) {
        if (!(z === 0 && Math.abs(x + q * 4) < 14))
          for (let j = -4; j <= 4; j++)
            box(
              floor,
              x + q * 4,
              0.008,
              z + j * 0.63,
              1.17,
              0.019,
              0.286,
              white,
            );
        if (q < 0) {
          const u = x - 3.32,
            v = z - 3.18;
          box(floor, u, 1.5, v, 0.081, 3, 0.081, dark);
          box(floor, u, 2.84, v, 0.41, 1.14, 0.36, 0x282736, 0.04);
          for (let i = 0; i < 3; i++)
            orb(
              floor,
              u,
              3.16 - i * 0.31,
              v + 0.18,
              0.127,
              0.127,
              0.085,
              [red, gold, 0x28b783][i],
            );
          box(floor, u, 3.47, v, 0.49, 0.09, 0.61, dark);
        }
      }
  for (const x of [-29, 29])
    for (let n = -8; n <= 8; n += 2)
      box(floor, x + n, 0, 0, 0.92, 0.017, 0.096, white);
  for (let j = 0; j < 220; j++) {
    const x = rand() * 25 - 12.5,
      z = -19 - rand() * 11;
    if (Math.abs(x) < 0.82 || Math.abs(z + 23) < 0.83) continue;
    box(floor, x, 0.154, z, 0.038, 0.127, 0.061, 0x42803b).rotation.z = 0.34;
    if (j % 3 === 0)
      box(
        floor,
        x - 0.024,
        0.223,
        z,
        0.109,
        0.081,
        0.099,
        [gold, white, 0xcb5a43][(j % 5) % 3],
      );
  }
  // Construction barricades, loading-zone paint, drains and plantings.
  for (let j = 0; j < 13; j++)
    box(
      floor,
      21 + j * 0.94,
      0.102,
      24.78,
      0.23,
      0.015,
      1.32,
      gold,
    ).rotation.y = 0.67;
  bake(floor);
  return blocks;
}
export function avatar(local: boolean, skin: string) {
  const g = new T.Group(),
    c =
      (
        {
          lpc_rocco: 0xd64725,
          lpc_milo: 0x15a875,
          lpc_vera: 0x9939ce,
          lpc_nova: 0x2d72bf,
        } as Record<string, number>
      )[skin] ?? (local ? 0x00bafb : 0xff293a),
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
  }
  if (skin === "lpc_nova" || skin === "lpc_vera") {
    orb(
      g,
      -0.24,
      1.76,
      0,
      0.29,
      0.39,
      0.45,
      skin === "lpc_vera" ? 0x852d22 : dark,
    );
    orb(g, -0.46, 1.51, 0, 0.18, 0.31, 0.2, dark);
  } else if (skin === "lpc_milo") {
    box(g, 0, 1.91, 0, 0.8, 0.29, 0.8, gold, 0.12);
  } else if (local || skin === "lpc_rocco") {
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
  if (skin === "lpc_milo") {
    box(g, 0.272, 0.95, 0, 0.027, 0.41, 0.42, 0x275958);
    for (const q of [-1, 1])
      box(g, 0.276, 0.93, q * 0.19, 0.028, 0.54, 0.055, gold);
    box(g, 0.29, 1.83, 0, 0.53, 0.071, 0.86, gold, 0.032);
  } else if (skin === "lpc_vera") {
    for (const q of [-1, 1])
      orb(g, 0, 1.56, q * 0.377, 0.157, 0.18, 0.085, gold);
    orb(g, 0, 1.195, 0, 0.38, 0.093, 0.37, 0xf375ad);
  } else if (skin === "lpc_rocco") {
    for (const q of [-1, 1])
      box(g, 0.242, 0.91, q * 0.18, 0.097, 0.475, 0.19, dark, 0.034);
    box(g, 0.263, 0.94, 0, 0.12, 0.038, 0.44, gold);
  } else if (skin === "lpc_nova") {
    box(g, 0.266, 0.91, 0, 0.052, 0.424, 0.31, 0xefecde, 0.022);
    orb(g, 0, 1.21, 0, 0.39, 0.127, 0.37, 0x30cee1);
  }
  bake(g);
  // Separate upper arm, sleeve and hands: no frozen arm left in the baked chest.
  const arms = [-1, 1].map((side) => {
    const upper = new T.Group(),
      fore = new T.Group(),
      hand = new T.Group();
    g.add(upper, fore, hand);
    box(upper, 0, 0.5, 0, 0.265, 1, 0.26, c, 0.11);
    orb(upper, 0, 0.12, 0, 0.132, 0.24, 0.13, c);
    bake(upper);
    box(fore, 0, 0.48, 0, 0.228, 1, 0.225, c, 0.08);
    box(fore, 0, 0.85, 0, 0.242, 0.19, 0.232, side > 0 ? dark : white, 0.035);
    if (side > 0) box(fore, 0, 0.85, 0.115, 0.14, 0.23, 0.06, gold, 0.015);
    bake(fore);
    orb(hand, 0, 0, 0, 0.14, 0.14, 0.124, s);
    orb(hand, 0.062, 0.07, 0.07 * side, 0.066, 0.089, 0.056, s);
    bake(hand);
    return { upper, fore, hand, side };
  });
  // Separate silhouettes, all articulated at the same grip. The end of each
  // barrel is also a world-space socket for the flash and tracers.
  const gun = new T.Group(),
    slide = new T.Group(),
    pump = new T.Group(),
    casing = new T.Group();
  const bodies = [new T.Group(), new T.Group(), new T.Group()];
  const [pistol, smg, shotgun] = bodies;
  const muzzle = new T.Object3D(),
    port = new T.Object3D();
  const steel = 0x6d8193,
    iron = 0x263244,
    black = 0x101427,
    mint = 0x22d3ca,
    cherry = 0xdc4429;
  g.add(gun);
  gun.add(...bodies, slide, pump, casing, muzzle, port);
  function rod(
    group: T.Group,
    from: number,
    to: number,
    y: number,
    r: number,
    color: number,
    z = 0,
  ) {
    part(
      group,
      new T.CylinderGeometry(r, r, to - from, 12),
      (from + to) / 2,
      y,
      z,
      color,
    ).rotation.z = Math.PI / 2;
  }
  function rim(group: T.Group, x: number, y: number, r: number) {
    rod(group, x - 0.064, x, y, r, steel);
    rod(group, x, x + 0.003, y, r * 0.72, black);
  }
  // The grip and guard remain fixed when the slide cycles.
  box(gun, -0.013, -0.089, 0, 0.175, 0.316, 0.171, iron, 0.033).rotation.z =
    -0.16;
  box(gun, 0.143, -0.064, 0, 0.18, 0.036, 0.091, dark, 0.01);
  box(gun, 0.217, -0.024, 0, 0.046, 0.09, 0.082, dark, 0.013);
  bake(gun);
  // Compact black frame and warm brass slide, white notch and front post.
  box(pistol, 0.184, 0.023, 0, 0.635, 0.138, 0.191, iron, 0.029);
  rod(pistol, 0.12, 0.566, 0.117, 0.077, black);
  rim(pistol, 0.599, 0.117, 0.085);
  box(slide, 0.172, 0.135, 0, 0.679, 0.152, 0.213, gold, 0.024);
  box(slide, -0.103, 0.23, 0, 0.081, 0.045, 0.147, black, 0.009);
  box(slide, 0.453, 0.227, 0, 0.042, 0.043, 0.058, red, 0.009);
  for (let i = 0; i < 4; i++)
    box(
      slide,
      -0.128 + i * 0.042,
      0.15,
      0,
      0.017,
      0.106,
      0.217,
      0x904119,
    ).rotation.z = -0.18;
  box(slide, 0.177, 0.212, 0, 0.161, 0.014, 0.112, iron);
  box(slide, 0.192, 0.22, 0, 0.094, 0.009, 0.071, steel);
  bake(slide);
  // Small carbine: open stock, illuminated sight, ribbed barrel shroud.
  for (const y of [0.014, 0.132])
    box(smg, -0.29, y, 0, 0.368, 0.044, 0.108, steel, 0.012);
  box(smg, -0.46, 0.027, 0, 0.088, 0.255, 0.159, black, 0.035);
  box(smg, 0.151, 0.078, 0, 0.722, 0.211, 0.253, iron, 0.031);
  box(smg, 0.25, -0.028, 0, 0.184, 0.166, 0.192, black, 0.024);
  box(smg, 0.39, 0.082, 0, 0.204, 0.221, 0.263, mint, 0.024);
  box(smg, 0.018, 0.205, 0, 0.4, 0.058, 0.176, black, 0.012);
  box(smg, 0.103, 0.293, 0, 0.091, 0.11, 0.15, 0x36c0d0, 0.018);
  for (const side of [-1, 1]) {
    box(smg, 0.091, 0.296, 0.086 * side, 0.152, 0.127, 0.032, iron, 0.01);
    box(smg, -0.046, 0.078, 0.13 * side, 0.23, 0.041, 0.018, mint, 0.006);
  }
  box(smg, 0.09, 0.355, 0, 0.139, 0.032, 0.192, black, 0.008);
  rod(smg, 0.465, 0.863, 0.096, 0.1, black);
  for (let i = 0; i < 5; i++)
    rod(smg, 0.506 + i * 0.049, 0.53 + i * 0.049, 0.096, 0.113, steel);
  rod(smg, 0.765, 0.802, 0.096, 0.105, mint);
  rim(smg, 0.894, 0.096, 0.11);
  const bolt = new T.Group();
  gun.add(bolt);
  box(bolt, 0.132, 0.124, 0, 0.092, 0.057, 0.342, gold, 0.012);
  bake(bolt);
  // Long pump gun: red receiver, upper barrel and a separate lower tube.
  box(
    shotgun,
    -0.268,
    0.038,
    0,
    0.407,
    0.132,
    0.149,
    0x86412a,
    0.042,
  ).rotation.z = 0.15;
  box(shotgun, -0.442, -0.002, 0, 0.087, 0.257, 0.16, black, 0.028);
  box(shotgun, 0.086, 0.07, 0, 0.548, 0.218, 0.221, cherry, 0.028);
  box(shotgun, 0.122, 0.179, 0, 0.496, 0.047, 0.155, iron, 0.012);
  rod(shotgun, 0.31, 1.161, 0.126, 0.075, iron);
  rod(shotgun, 0.225, 0.963, -0.014, 0.055, black);
  rod(shotgun, 0.948, 0.992, -0.014, 0.06, steel);
  box(shotgun, 0.933, 0.061, 0, 0.054, 0.264, 0.141, steel, 0.018);
  box(shotgun, 1.098, 0.214, 0, 0.056, 0.043, 0.052, gold);
  rim(shotgun, 1.19, 0.126, 0.086);
  for (let i = 0; i < 3; i++)
    rod(shotgun, -0.118, -0.005, 0.014 + i * 0.058, 0.023, gold, 0.119);
  box(pump, 0.556, -0.029, 0, 0.346, 0.156, 0.211, 0xb65429, 0.04);
  for (let i = 0; i < 6; i++)
    box(
      pump,
      0.421 + i * 0.052,
      -0.026,
      0,
      0.022,
      0.153,
      0.217,
      0xffac4d,
      0.01,
    );
  bake(pump);
  for (const body of bodies) bake(body);
  function mag() {
    const m = new T.Group();
    gun.add(m);
    box(m, 0, 0, 0, 0.155, 0.352, 0.129, 0x43475a, 0.018);
    box(m, 0, -0.172, 0, 0.18, 0.063, 0.149, 0xffa820, 0.014);
    box(m, 0, 0.145, 0, 0.16, 0.041, 0.134, 0xaab5c2);
    for (let i = 0; i < 3; i++)
      box(m, 0, -0.074 + i * 0.071, 0, 0.082, 0.026, 0.137, 0x1b2233);
    bake(m);
    return m;
  }
  const clip = mag(),
    spare = mag();
  box(casing, 0, 0, 0, 0.185, 0.104, 0.104, 0xe53a1a, 0.035);
  box(casing, -0.09, 0, 0, 0.047, 0.112, 0.112, gold, 0.02);
  bake(casing);
  const fish = new T.Group();
  g.add(fish);
  orb(fish, 0.96, 1.16, 0, 0.55, 0.23, 0.14, 0x43d2bd);
  orb(fish, 0.5, 1.16, 0, 0.13, 0.29, 0.07, gold);
  for (const q of [-1, 1])
    orb(fish, 1.27, 1.21, 0.113 * q, 0.055, 0.055, 0.03, dark);
  for (const q of [-1, 1]) {
    orb(fish, 1.286, 1.23, 0.132 * q, 0.029, 0.03, 0.021, white);
    orb(fish, 0.879, 1.12, 0.129 * q, 0.135, 0.064, 0.03, 0x17878f);
  }
  // Swing around the wrist instead of rotating the grip out of the hand.
  for (const o of fish.children) {
    o.position.x -= 0.5;
    o.position.y -= 1.16;
  }
  fish.position.set(0.5, 1.16, 0);
  bake(fish);
  return {
    arms,
    clip,
    spare,
    pump,
    bodies,
    muzzle,
    port,
    bolt,
    slide,
    casing,
    g,
    feet,
    gun,
    fish,
    hips,
    stride: 0,
  };
}
export function barrel(station = false) {
  const g = new T.Group();
  if (station) {
    box(g, 0, 0.25, 0, 0.91, 0.32, 0.72, dark, 0.08);
    box(g, 0, 0.81, 0, 0.75, 0.99, 0.61, red, 0.08);
    box(g, 0, 1.52, 0, 0.83, 0.68, 0.64, white, 0.085);
    for (const q of [-1, 1]) {
      box(g, 0, 1.59, q * 0.32, 0.63, 0.29, 0.04, dark);
      for (let n = -2; n <= 2; n++)
        box(g, n * 0.103, 1.57, q * 0.344, 0.057, 0.12, 0.023, 0x61dbc5);
    }
    box(g, 0.45, 1.12, 0, 0.11, 0.39, 0.14, dark);
    box(g, 0.54, 0.75, 0, 0.058, 0.88, 0.056, dark);
    box(g, 0.45, 0.36, 0, 0.195, 0.057, 0.061, dark);
    box(g, 0, 1.93, 0, 0.72, 0.093, 0.58, red, 0.025);
    bake(g);
    return g;
  }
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
export function coupe(i: number) {
  const g = new T.Group(),
    w = 3.85,
    d = 1.75;
  i %= 4;
  const c = [gold, red, 0x209785, 0x3371b8][i];
  box(g, 0, 0.57, 0, w, 0.74, d, c, 0.14);
  // Two-seat convertibles are playable. Closed-roof cars stay parked as cover.
  box(g, -0.085, 0.955, 0, 1.94, 0.035, 1.52, 0x263344, 0.014);
  box(g, 0.75, 1.16, 0, 0.085, 0.45, 1.59, glass, 0.032).rotation.z = 0.34;
  box(g, 0.687, 1.37, 0, 0.096, 0.051, 1.63, 0x95e3ed, 0.015);
  box(g, -1.47, 0.965, 0, 0.62, 0.052, 0.57, 0x50e6f4, 0.02);
  box(g, -1.47, 1.001, 0, 0.42, 0.019, 0.071, dark);
  box(g, -1.47, 1.001, 0, 0.071, 0.019, 0.42, dark);
  part(
    g,
    new T.TorusGeometry(0.23, 0.04, 8, 18),
    0.397,
    1.44,
    -0.456,
    dark,
  ).rotation.y = 1.05;
  for (const q of [-1, 1]) {
    box(g, -0.54, 1.23, q * 0.43, 0.21, 0.56, 0.63, 0x32304a, 0.094);
    box(g, -0.58, 1.57, q * 0.43, 0.21, 0.23, 0.39, 0xd18c52, 0.072);
    box(g, -0.065, 0.97, q * 0.8, 1.935, 0.105, 0.093, c, 0.026);
    box(g, 0.735, 1.165, q * 0.788, 0.083, 0.46, 0.068, c).rotation.z = 0.34;
    box(g, -1.982, 0.612, q * 0.52, 0.067, 0.137, 0.345, red, 0.02);
    box(g, 1.38, 0.95, 0.23 * q, 0.8, 0.015, 0.15, white);
    box(g, q * 1.93, 0.42, 0, 0.1, 0.18, 1.7, dark);
    for (const a of [-1, 1]) {
      box(g, q * 1.91, 0.73, a * 0.57, 0.09, 0.19, 0.39, q === 1 ? white : red);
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
  for (const q of [-1, 1]) {
    box(g, 0.65, 1.14, q * 0.925, 0.23, 0.14, 0.22, white, 0.04);
    box(g, -0.26, 0.76, q * 0.89, 0.21, 0.05, 0.04, white);
    box(g, 0, 0.38, q * 0.88, 3.63, 0.07, 0.07, dark);
  }
  bake(g);
  return g;
}

export function streetItem(kind: string) {
  const g = new T.Group();
  if (kind === "bin") {
    box(g, 0, 0.49, 0, 0.79, 0.78, 0.62, 0x1e6b58, 0.05);
    box(g, 0, 0.9, 0, 0.85, 0.1, 0.68, dark);
    box(g, 0, 0.59, 0.32, 0.3, 0.2, 0.04, white);
  } else if (kind === "glass") {
    box(g, 0, 1.27, 0, 1.9, 2.38, 0.06, 0x7dc5e5);
    for (let i = 0; i < 2; i++)
      box(g, 0.2 + i * 0.2, 1.5, 0.04, 0.055, 1, 0.05, white).rotation.z =
        -0.43;
  } else if (kind === "hydrant") {
    part(g, new T.CylinderGeometry(0.13, 0.15, 0.6, 12), 0, 0.42, 0, red);
    orb(g, 0, 0.75, 0, 0.17, 0.13, 0.17, red);
    box(g, 0, 0.57, 0, 0.47, 0.13, 0.14, red);
    box(g, 0, 0.2, 0, 0.33, 0.06, 0.33, dark);
  } else if (kind === "pad") {
    part(g, new T.CylinderGeometry(0.93, 0.88, 0.18, 24), 0, 0.2, 0, 0x16bfb8);
    part(g, new T.CylinderGeometry(0.77, 0.77, 0.03, 24), 0, 0.31, 0, dark);
    for (const q of [-1, 1])
      box(g, q * 0.18, 0.34, 0, 0.49, 0.02, 0.1, gold).rotation.y = -q * 0.55;
  } else if (kind === "burger") {
    for (const [i, c] of [gold, 0x55231a, 0x45b649, 0xff9312].entries())
      orb(g, 0, 0.58 + i * 0.083, 0, 0.29, i === 3 ? 0.15 : 0.073, 0.29, c);
  } else {
    box(g, 0, 0.83, 0, kind === "smg" ? 0.83 : 1.26, 0.15, 0.16, dark);
    box(g, -0.14, 0.65, 0, 0.15, 0.31, 0.14, dark);
    box(g, 0.07, 0.94, 0, 0.76, 0.063, 0.17, gold);
    part(g, new T.CylinderGeometry(0.52, 0.55, 0.09, 18), 0, 0.22, 0, 0x31f8ff);
  }
  const mesh = bake(g);
  if (kind === "glass") {
    mesh.material.opacity = 0.46;
    mesh.material.transparent = true;
    mesh.castShadow = false;
  }
  return g;
}
