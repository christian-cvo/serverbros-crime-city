import * as T from "three";
import { solids, stores } from "@serverbros/shared";
import { box } from "./shapes";

// A single hand-painted street atlas, projected over the road and raised lots.
// Coordinates here are metres, like the arena; increasing z goes down the canvas.
const scale = 32,
  halfWidth = 39,
  halfDepth = 32;
const lots = [-29, 0, 29].flatMap((x) =>
  [-25, -7.5, 7.5, 25].map((z) => ({
    x,
    z,
    w: x ? 19 : 28,
    d: Math.abs(z) > 10 ? 13 : 8,
  })),
);
export function surfaceY(x: number, z: number) {
  const u = Math.abs(x),
    v = Math.abs(z);
  return (u <= 14 || (u >= 19.5 && u <= 38.5)) &&
    ((v >= 3.5 && v <= 11.5) || (v >= 18.5 && v <= 31.5))
    ? 0.1
    : 0;
}
const chalk = "#f6ead1",
  amber = "#edae4c",
  asphalt = "#514f5b";
function brush(c: CanvasRenderingContext2D) {
  let seed = 381;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  function rect(x: number, z: number, w: number, d: number, ink: string) {
    c.fillStyle = ink;
    c.fillRect(x - w / 2, z - d / 2, w, d);
  }
  function at(x: number, z: number, angle: number, draw: () => void) {
    c.save();
    c.translate(x, z);
    c.rotate(angle);
    draw();
    c.restore();
  }
  function line(color: string, width: number, ...points: number[]) {
    c.beginPath();
    c.moveTo(points[0], points[1]);
    for (let i = 2; i < points.length; i += 2)
      c.lineTo(points[i], points[i + 1]);
    c.strokeStyle = color;
    c.lineWidth = width;
    c.stroke();
  }
  function disc(x: number, z: number, r: number, ink: string) {
    c.fillStyle = ink;
    c.beginPath();
    c.arc(x, z, r, 0, Math.PI * 2);
    c.fill();
  }
  function stamp(
    x: number,
    z: number,
    text: string,
    height: number,
    color: string,
  ) {
    at(x, z, 0, () => {
      c.scale(height / 64, height / 64);
      c.fillStyle = color;
      c.font = "900 72px sans-serif";
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.fillText(text, 0, 0);
    });
  }
  function tiles(
    x: number,
    z: number,
    w: number,
    d: number,
    size: number,
    tint: string,
  ) {
    rect(x, z, w, d, tint);
    for (let i = 0; i < w; i += size)
      for (let j = 0; j < d; j += size) {
        const a = x - w / 2 + i,
          b = z - d / 2 + j,
          dx = Math.min(w - i, size),
          dz = Math.min(d - j, size);
        c.fillStyle = "rgba(73,42,45,.28)";
        c.fillRect(a, b, dx, 0.042);
        c.fillRect(a, b, 0.042, dz);
        c.fillStyle = random() > 0.45 ? "#fff5cc16" : "#71352613";
        c.fillRect(a + 0.04, b + 0.04, dx - 0.04, dz - 0.04);
        c.fillStyle = "#fffbda50";
        c.fillRect(a + 0.05, b + 0.045, dx - 0.06, 0.032);
      }
  }
  return { c, random, rect, at, line, disc, stamp, tiles };
}
type Paint = ReturnType<typeof brush>;

function roads({ c, rect, at, line, disc, random }: Paint) {
  rect(0, 0, 78, 64, asphalt);
  // Old resurfacing and tar seams go down before the newer paint.
  for (let n = 0; n < 145; n++) {
    const vertical = n % 3 === 0;
    at(
      vertical
        ? (n % 2 ? 17 : -17) + random() * 3.5 - 1.75
        : random() * 77 - 38.5,
      vertical
        ? random() * 63 - 31.5
        : 15 * (((n % 5) % 3) - 1) + random() * 5 - 2.5,
      vertical ? Math.PI / 2 : 0,
      () => {
        if (n % 4 === 0)
          rect(0, 0, 0.7 + random() * 2, 0.45 + random(), "#2e273742");
        const a = random() - 0.5;
        line(
          "#352f3f99",
          0.042,
          -0.61,
          a - 0.15,
          -0.21,
          a,
          0,
          0,
          0.21,
          0.08,
          0.56,
          -0.11,
          0.8,
          0.04,
        );
        line("#362d3d88", 0.028, 0, 0, 0.04, -0.22, 0.25, -0.39);
      },
    );
  }
  for (const z of [-15, 0, 15]) {
    for (const [x, w] of [
      [-29, 19],
      [0, 28],
      [29, 19],
    ]) {
      for (const q of [-1, 1]) {
        rect(x, z + q * 3.22, w, 0.088, amber);
        rect(x, z + q * 3.38, w, 0.17, "#302b3870");
        const u = x + q * (w / 2 - 2.55);
        rect(u, z + q * 3.04, 0.79, 0.38, "#272633");
        for (let i = -3; i <= 3; i++)
          rect(u + 0.1 * i, z + q * 3.04, 0.045, 0.31, "#827973");
        at(x + q * (w / 2 - 5.3), z + q * 1.52, q < 0 ? Math.PI : 0, () => {
          rect(-0.24, 0, 1.26, 0.14, "#ebe2d3bb");
          line("#ebe2d3bb", 0.16, 0.09, -0.34, 0.63, 0, 0.09, 0.34);
        });
      }
      for (let i = -w / 2 + 3.1; i < w / 2 - 2.8; i += 2)
        if (x || z || Math.abs(i - 4.55) > 1.3)
          rect(x + i, z, 1.06, 0.104, z ? amber : chalk);
      const u = x + (x ? 1.4 : -3.3),
        v = z + 1.62;
      disc(u, v, 0.44, "#292633");
      disc(u, v, 0.38, "#9b8d7e");
      disc(u, v, 0.32, "#443e48");
      for (let j = -2; j <= 2; j++)
        rect(u, v + j * 0.097, 0.55 - Math.abs(j) * 0.067, 0.041, "#948679");
    }
    for (const x of [-17, 17])
      for (const q of [-1, 1]) {
        for (let i = -4; i <= 4; i++)
          rect(x + q * 4, z + i * 0.659, 1.3, 0.32, chalk);
        for (let i = -3; i <= 3; i++)
          rect(x + 0.66 * i, z + q * 4.44, 0.32, 1.15, chalk);
        rect(x + q * 5.05, z - q * 1.57, 0.14, 2.77, chalk);
        rect(x + q * 1.24, z + q * 5.49, 2.25, 0.14, chalk);
      }
  }
  for (let j = -4; j <= 4; j++) rect(4.55, j * 0.66, 1.45, 0.34, chalk);
  for (const x of [-17, 17])
    for (const z of [-25, -7.5, 7.5, 25]) {
      const d = Math.abs(z) > 10 ? 13 : 8;
      for (const q of [-1, 1]) rect(x + q * 2.35, z, 0.084, d, amber);
      for (let v = -d / 2 + 2.6; v < d / 2 - 1; v += 2)
        rect(x, z + v, 0.1, 1.05, chalk);
    }
  for (const [x, z, r, start] of [
    [-12, -6, 6, 1],
    [11, 8, 7, 4.6],
    [23, 9, 6, 1.96],
    [-23, 20, 5, 4.8],
    [22, -10, 5, 3.55],
  ]) {
    for (const off of [-0.74, 0.74]) {
      c.beginPath();
      c.arc(x, z, r + off, start, start + 1.38);
      c.strokeStyle = "#211c2a43";
      c.lineWidth = 0.175;
      c.stroke();
    }
  }
}

function garden({ c, rect, disc, random, line }: Paint) {
  rect(0, -25, 28, 13, "#7f9f51");
  for (let j = 0; j < 14; j++)
    rect(j * 2 - 13, -25, 1.98, 13, j % 2 ? "#e7eb8c15" : "#32593416");
  for (let n = 0; n < 2100; n++) {
    const x = random() * 27.6 - 13.8,
      z = -18.7 - random() * 12.6;
    line(
      n % 3 ? "#46643880" : "#e2df85a1",
      0.05,
      x - 0.06,
      z - 0.07,
      x,
      z,
      x + 0.045,
      z - 0.096,
    );
  }
  // Tiled jogging loop with a warm gravel border and a compass rose at the pad.
  for (const [color, width] of [
    ["#68483866", 1.87],
    ["#efcf97", 1.67],
    ["#c99868", 1.37],
  ] as const) {
    c.strokeStyle = color;
    c.lineWidth = width;
    c.beginPath();
    c.ellipse(0, -25, 10.1, 4.55, 0, 0, Math.PI * 2);
    c.stroke();
    line(color, width, -14, -23, 14, -23);
    line(color, width, 0, -31.5, 0, -18.5);
  }
  for (const [r, ink] of [
    [2.28, "#9c6652"],
    [2.15, chalk],
    [2, "#439d93"],
    [1.74, "#315963"],
  ] as const)
    disc(0, -23, r, ink);
  for (let j = 0; j < 16; j++) {
    const a = (j * Math.PI) / 8;
    line(
      chalk,
      j % 2 ? 0.046 : 0.12,
      1.29 * Math.sin(a),
      -23 + 1.29 * Math.cos(a),
      2.1 * Math.sin(a),
      -23 + 2.1 * Math.cos(a),
    );
  }
}

function lotsAndYards(p: Paint) {
  const { rect, tiles, disc, at, line, stamp, random } = p;
  for (const { x, z, w, d } of lots) {
    tiles(
      x,
      z,
      w,
      d,
      1,
      z === 25 && x > 0 ? "#948880" : x ? "#c3b39f" : "#cdbba6",
    );
    for (const q of [-1, 1]) {
      rect(x + q * (w / 2 - 0.07), z, 0.14, d, chalk);
      rect(x, z + q * (d / 2 - 0.07), w, 0.14, chalk);
    }
  }
  garden(p);
  for (const x of [-17, 17])
    for (const z of [-15, 0, 15])
      for (const q of [-1, 1])
        for (const r of [-1, 1]) {
          const a = x + q * 4,
            b = z + r * 3.83;
          rect(a, b, 1.32, 0.414, "#da9135");
          for (let n = -3; n <= 3; n++)
            for (const s of [-1, 1])
              disc(a + n * 0.17, b + s * 0.09, 0.046, "#faca6e");
        }
  for (const b of solids) {
    if (b.kind === "villa") {
      // The frontage at Westend already projects half a metre past the kerb.
      // Continue the pavement around it, not a patch of lawn in the lane.
      if (b.z === -20) {
        tiles(b.x, b.z + 1.97, 7.5, 1.38, 0.75, "#c3b39f");
        rect(b.x, b.z + 2.695, 7.51, 0.114, chalk);
        rect(b.x, b.z + 2.87, 7.51, 0.087, amber);
      }
      rect(
        b.x,
        b.z - (b.z === -20 ? 0.35 : 0),
        7.32,
        b.z === -20 ? 4.37 : 5.08,
        "#9aa05d",
      );
      for (const q of [-1, 1]) {
        if (b.z !== -20 || q < 0)
          tiles(b.x, b.z + q * 2.64, 1.5, 1.25, 0.5, "#c98061");
        for (let j = 0; j < 33; j++)
          disc(
            b.x + q * (3.08 + random() * 0.43),
            b.z - 2.37 + random() * 4.74,
            0.115,
            j % 3 ? "#58814a" : "#b0b842",
          );
      }
    }
    if (b.kind === "tree") disc(b.x, b.z, 0.88, "#52442652");
  }
  for (const a of stores) {
    tiles(
      a.x,
      a.z,
      8,
      6,
      0.5,
      a.x > 0 ? "#d0bfa4" : a.x < 0 ? "#a1b1b8" : "#e6c690",
    );
    for (const q of [-1, 1]) {
      rect(a.x + q * 3.39, a.z, 0.17, 5.08, "#37354f");
      rect(a.x, a.z + q * 2.48, 6.8, 0.12, "#37354f");
      rect(
        a.x,
        a.z + q * 2.59,
        1.72,
        0.7,
        a.x < 0 ? "#30557b" : a.x > 0 ? "#8f3731" : "#287457",
      );
      const u = a.x + q * 6.38;
      at(u, a.z, 0, () => {
        rect(0, 0, 3.32, 5.8, "#61586065");
        for (const s of [-1, 1]) rect(1.48 * s, 0, 0.09, 5.5, chalk);
        rect(0, -2.62, 3, 0.09, chalk);
        stamp(0, 1.36, a.x < 0 ? "PD" : a.x > 0 ? "VIP" : "P", 0.68, chalk);
      });
    }
    if (a.x > 0) {
      rect(a.x, a.z, 1.65, 4.65, "#853b35");
      for (const q of [-1, 1]) rect(a.x + q * 0.705, a.z, 0.055, 4.65, amber);
    }
    if (!a.x)
      for (let i = -6; i <= 6; i++)
        for (let j = -4; j <= 4; j++)
          if ((i + j) % 2)
            rect(i * 0.5, a.z + j * 0.5, 0.485, 0.485, "#92574767");
  }
  rect(29, -25, 18.64, 12.65, "#c39564");
  for (let j = 0; j < 1600; j++)
    rect(
      20 + random() * 18,
      -19 - random() * 12,
      0.05 + random() * 0.11,
      0.07,
      j % 2 ? "#75493454" : "#f9d59780",
    );
  for (const [x, z, angle] of [
    [26.65, -25, -0.35],
    [34, -25, 0.89],
    [23, -25, 1.07],
  ])
    at(x, z, angle, () => {
      for (const q of [-1, 1]) {
        rect(0.81 * q, 0, 0.42, 10, "#82543833");
        for (let j = -17; j <= 17; j++)
          line(
            "#69442973",
            0.105,
            q * 0.65,
            0.28 * j,
            q * 1.01,
            0.28 * j + 0.15,
          );
      }
    });
  // Lane numbers, protected pump bays and striped cargo apron.
  for (const [i, x] of [-29, -26.5, -24].entries()) {
    rect(x, 22, 2.44, 6, "#827575");
    rect(x, 22, 1.5, 1.3, amber);
    rect(x, 22, 1.35, 1.15, "#403740");
    for (const q of [-1, 1]) {
      rect(x + q * 1.15, 22, 0.074, 5.8, chalk);
      at(x, 22 + q * 1.92, q < 0 ? Math.PI : 0, () =>
        stamp(0, 0, "0" + (i + 1), 0.68, chalk),
      );
    }
  }
  for (const [x, z, w] of [
    [28, 24.78, 14],
    [28.5, -30.46, 12],
  ]) {
    rect(x, z, w + 0.45, 1.21, "#544b49");
    for (let j = 0; j < w; j++)
      line(
        amber,
        0.39,
        x - w / 2 + j + 0.22,
        z + 0.51,
        x - w / 2 + j + 0.82,
        z - 0.51,
      );
  }
  stamp(32, 21, "DOCK 07", 0.76, chalk);
  for (const [x, z] of [
    [24, 28],
    [33, 26],
    [25, 21],
  ]) {
    for (const q of [-1, 1]) rect(x, z + q * 1.55, 6.4, 0.09, amber);
  }
}

function weather({ c, rect, random, at }: Paint) {
  // Windblown leaves collect along the gutter, not in the driving lane.
  for (const z of [-15, 0, 15])
    for (const q of [-1, 1])
      for (let i = 0; i < 320; i++) {
        const x = random() * 76 - 38;
        if (Math.abs(Math.abs(x) - 17) < 3) continue;
        at(x, z + q * (2.84 + random() * 1.23), random() * Math.PI, () =>
          rect(
            0,
            0,
            0.108,
            0.054,
            ["#c96d28", "#e99921", "#956237", "#b28d47"][i % 4],
          ),
        );
      }
  // Tile one grain sample rather than running per-pixel loops on the whole map.
  const noise = document.createElement("canvas");
  noise.width = noise.height = 192;
  const n = noise.getContext("2d")!,
    grain = n.createImageData(192, 192);
  for (let i = 0; i < grain.data.length; i += 4) {
    const k = random() > 0.48 ? 255 : 0;
    grain.data[i] = grain.data[i + 1] = grain.data[i + 2] = k;
    grain.data[i + 3] = random() * 22;
  }
  n.putImageData(grain, 0, 0);
  c.resetTransform();
  c.fillStyle = c.createPattern(noise, "repeat")!;
  c.fillRect(0, 0, c.canvas.width, c.canvas.height);
}

export function pavement(scene: T.Scene, floor: T.Group) {
  const atlas = document.createElement("canvas");
  atlas.width = 2 * halfWidth * scale;
  atlas.height = 2 * halfDepth * scale;
  const c = atlas.getContext("2d", { alpha: false })!;
  c.setTransform(scale, 0, 0, scale, halfWidth * scale, halfDepth * scale);
  const paint = brush(c);
  roads(paint);
  lotsAndYards(paint);
  weather(paint);
  const map = new T.CanvasTexture(atlas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  const positions: number[] = [],
    uv: number[] = [];
  function sheet(x: number, y: number, z: number, w: number, d: number) {
    for (const [u, v] of [
      [-1, -1],
      [-1, 1],
      [1, 1],
      [1, 1],
      [1, -1],
      [-1, -1],
    ]) {
      const a = x + (u * w) / 2,
        b = z + (v * d) / 2;
      positions.push(a, y, b);
      uv.push(0.5 + a / (2 * halfWidth), 0.5 - b / (2 * halfDepth));
    }
  }
  sheet(0, 0, 0, 78, 64);
  for (const { x, z, w, d } of lots) {
    box(floor, x, 0.035, z, w, 0.1, d, 0xb79884);
    sheet(x, 0.1, z, w, d);
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  geo.computeVertexNormals();
  const mesh = new T.Mesh(
    geo,
    new T.MeshStandardMaterial({ map, roughness: 0.96 }),
  );
  mesh.receiveShadow = true;
  mesh.name = "Crime City · Straßenatlas";
  scene.add(mesh);
}
