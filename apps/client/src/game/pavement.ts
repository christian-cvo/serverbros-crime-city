import * as T from "three";
import {
  solids,
  stores,
  lots,
  columns,
  rows,
  place,
  halfWidth,
  halfDepth,
  avenue,
  avenues,
  crossStreet,
  crossStreets,
  outerZ,
  sideX,
  pavementWidth,
  parking,
  bayLength,
  bayWidth,
} from "@serverbros/shared";
import { box } from "./shapes";

// One shared world-space atlas. Keep it below 4096 on both axes with mipmaps.
const scale = 28;
export function surfaceY(x: number, z: number) {
  return lots.some(
    (b) => Math.abs(x - b.x) <= b.w / 2 && Math.abs(z - b.z) <= b.d / 2,
  )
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
  rect(0, 0, 2 * halfWidth, 2 * halfDepth, asphalt);
  // Old resurfacing and tar seams go down before the newer paint.
  for (let n = 0; n < 310; n++) {
    const vertical = n % 3 === 0;
    at(
      vertical
        ? crossStreets[n % 2] + (random() - 0.5) * (crossStreet - 2)
        : (2 * random() - 1) * halfWidth,
      vertical
        ? (2 * random() - 1) * halfDepth
        : avenues[(n % 5) % 3] + (random() - 0.5) * (avenue - 2),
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
  // Paint in street-local coordinates: x runs along the street, z across it.
  // Crossings sit just outside the intersection; stop lines face incoming traffic.
  function stretch(
    x: number,
    z: number,
    length: number,
    width: number,
    vertical: boolean,
  ) {
    at(x, z, vertical ? Math.PI / 2 : 0, () => {
      const half = width / 2,
        ends = length / 2;
      for (const q of [-1, 1]) {
        const lane = (q * half) / 2;
        for (const t of [-1, 1]) {
          rect(0, lane + t * 0.77, length, 0.51, "#251e3118");
          rect(0, lane + t * 0.77, length, 0.28, "#100d1610");
        }
        // Layered contact darkening at the kerb, sandstone edge and storm drain.
        for (let i = 1; i <= 5; i++)
          rect(0, q * (half - 0.054 * i), length, 0.108 * i, "#1b152327");
        rect(0, q * (half - 0.38), length, 0.082, amber);
        const u = q * (ends - 3.54);
        rect(u, q * (half - 0.49), 1, 0.55, "#a79680");
        rect(u, q * (half - 0.49), 0.94, 0.48, "#272633");
        for (let j = -4; j <= 4; j++)
          rect(u + j * 0.098, q * (half - 0.49), 0.043, 0.405, "#827973");
        at(q * (ends - 5.8), lane, q < 0 ? Math.PI : 0, () => {
          rect(-0.3, 0, 1.66, 0.18, "#f6ead1cd");
          line("#f6ead1cd", 0.196, 0.12, -0.46, 0.84, 0, 0.12, 0.46);
        });
        const edge = (vertical ? z : x) + q * ends;
        if (Math.abs(edge) < (vertical ? halfDepth : halfWidth) - 0.1) {
          crossing(q * (ends - 1.6), width);
          rect(q * (ends - 2.85), lane, 0.17, half - 0.86, chalk);
        }
      }
      for (
        let j = -Math.floor((ends - 3.4) / 2);
        j <= Math.floor((ends - 3.4) / 2);
        j++
      ) {
        if (!vertical && !x && !z && Math.abs(j) === 4) continue;
        rect(j * 2, 0, 1.12, 0.116, vertical ? chalk : amber);
        rect(j * 2 - 0.81, 0, 0.092, 0.105, "#ffde72");
      }
      const v = width * 0.25;
      disc(0.6, v, 0.49, "#332f3b");
      disc(0.6, v, 0.44, "#9b8d7e");
      disc(0.6, v, 0.36, "#443e48");
      for (let j = -2; j <= 2; j++)
        rect(0.6, v + j * 0.107, 0.57 - Math.abs(j) * 0.065, 0.046, "#948679");
    });
  }
  function crossing(u: number, width: number) {
    const n = Math.floor((width / 2 - 0.6) / 0.67);
    for (let i = -n; i <= n; i++) rect(u, i * 0.67, 1.58, 0.345, chalk);
    for (const q of [-1, 1]) {
      rect(u, q * (width / 2 - 0.08), 1.87, 0.16, "#b8a892");
    }
  }
  for (const z of avenues)
    for (const { x, w } of columns) stretch(x, z, w, avenue, false);
  for (const x of crossStreets)
    for (const { z, d } of rows) stretch(x, z, d, crossStreet, true);
  for (const x of [-8, 8]) crossing(x, avenue);
  // Paired skid arcs left by past drivers turning into the junctions.
  for (const u of crossStreets)
    for (const v of avenues) {
      const q = v > 0 ? -1 : 1;
      at(u, v, q < 0 ? Math.PI : 0, () => {
        for (const off of [-0.74, 0.74]) {
          c.beginPath();
          c.arc(-6.3, 6.3, 6.3 + off, -1.47, -0.06);
          c.strokeStyle = "#211c2a43";
          c.lineWidth = 0.175;
          c.stroke();
        }
      });
    }
}

function sidewalks({ rect, at, stamp, line, disc, tiles, random }: Paint) {
  for (const { x, z, w, d } of lots) {
    const yardW = w - 2 * pavementWidth,
      yardD = d - 2 * pavementWidth;
    tiles(x, z, w, d, 1.125, "#cfbda8");
    rect(x, z, yardW + 0.38, yardD + 0.38, "#836859");
    rect(x, z, yardW + 0.27, yardD + 0.27, "#f4d197");
    tiles(
      x,
      z,
      yardW,
      yardD,
      0.75,
      z === outerZ && x > 0 ? "#9c8b7f" : x ? "#b5a590" : "#c39d82",
    );
    for (const q of [-1, 1]) {
      for (const vertical of [false, true]) {
        const length = vertical ? d : w;
        at(
          vertical ? x + (q * w) / 2 : x,
          vertical ? z : z + (q * d) / 2,
          vertical ? -Math.PI / 2 : 0,
          () => {
            rect(0, -q * 0.117, length, 0.235, "#f7e1bf");
            rect(0, -q * 0.238, length, 0.055, "#6f554f");
            for (let i = 0; i < length - 0.46; i += 0.82) {
              const u = i - length / 2 + 0.41;
              rect(u, -q * 0.117, 0.045, 0.216, "#655550");
              if (i < 2.5 || i > length - 3)
                rect(u + 0.192, -q * 0.117, 0.34, 0.21, "#cc4e32");
            }
          },
        );
      }
    }
  }
  for (const bay of parking)
    at(bay.x, bay.z, bay.vertical ? Math.PI / 2 : 0, () => {
      const w = bayLength,
        d = bayWidth;
      // Recessed dark pavers, pale L-shaped end marks and a painted P medallion.
      rect(0, 0, w, d, "#554b51");
      tiles(0, 0, w - 0.1, d - 0.1, 0.52, "#8d8986");
      for (const q of [-1, 1]) {
        rect(q * (w / 2 - 0.124), 0, 0.095, d - 0.22, chalk);
        for (const t of [-1, 1]) {
          rect(q * (w / 2 - 0.54), t * (d / 2 - 0.143), 0.86, 0.1, chalk);
          rect(q * 1.24, t * 0.77, 1.1, 0.22, "#34293922");
        }
      }
      for (let k = 0; k < 8; k++)
        disc(
          1.34 + random() * 0.32,
          random() * 0.42 - 0.21,
          0.05 + random() * 0.103,
          "#38243627",
        );
      disc(0, 0, 0.628, "#eeddc7");
      disc(0, 0, 0.565, "#246388");
      stamp(0, 0.025, "P", 0.86, chalk);
    });
  function ramp(u: number, v: number, rot: number) {
    at(u, v, rot, () => {
      rect(0, 0.57, 1.84, 1.14, "#e5cda8");
      for (const q of [-1, 1])
        line("#aa8b75", 0.049, 0.9 * q, 0, 0.75 * q, 1.11);
      rect(0, 0.55, 1.38, 0.58, "#e39837");
      for (let j = -3; j <= 3; j++)
        for (let n = -1; n <= 1; n++)
          disc(j * 0.18, 0.55 + n * 0.165, 0.051, "#ffda75");
    });
  }
  for (const x of crossStreets)
    for (const z of avenues)
      for (const q of [-1, 1])
        for (const t of [-1, 1]) {
          ramp(
            x + q * (crossStreet / 2 + 1.6),
            z + (t * avenue) / 2,
            t < 0 ? Math.PI : 0,
          );
          ramp(
            x + (q * crossStreet) / 2,
            z + t * (avenue / 2 + 1.6),
            (-q * Math.PI) / 2,
          );
        }
  for (const x of [-8, 8])
    for (const t of [-1, 1]) ramp(x, (t * avenue) / 2, t < 0 ? Math.PI : 0);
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
  sidewalks(p);
  at(0, 25 - outerZ, 0, () => garden(p));
  for (const b of solids) {
    if (b.kind === "villa") {
      rect(b.x, b.z, 7.32, 5.08, "#9aa05d");
      for (const q of [-1, 1]) {
        if (b.i !== 2 || q < 0)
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
      // Private forecourts are not municipal bays: keep approach to supplies clear.
      for (const t of [-1, 1])
        rect(a.x + q * 5.7, a.z + t * 2.35, 2.4, 0.085, "#fff3d973");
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
  at(sideX - 29, 25 - outerZ, 0, () => {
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
  });
  // Lane numbers, protected pump bays and striped cargo apron.
  at(29 - sideX, outerZ - 25, 0, () => {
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
  });
  for (const [u, v, w] of [
    [28, 24.78, 14],
    [28.5, -30.46, 12],
  ]) {
    const { x, z } = place(u, v);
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
  at(sideX - 29, outerZ - 25, 0, () => {
    stamp(32, 21, "DOCK 07", 0.76, chalk);
    for (const [x, z] of [
      [24, 28],
      [33, 26],
      [25, 21],
    ]) {
      for (const q of [-1, 1]) rect(x, z + q * 1.55, 6.4, 0.09, amber);
    }
  });
}

function weather({ c, rect, random, at }: Paint) {
  // Windblown leaves collect along the gutter, not in the driving lane.
  for (const z of avenues)
    for (const q of [-1, 1])
      for (let i = 0; i < 320; i++) {
        const x = (2 * random() - 1) * halfWidth;
        if (crossStreets.some((u) => Math.abs(x - u) < crossStreet / 2))
          continue;
        at(
          x,
          z + q * (avenue / 2 - 0.55 + random() * 1.1),
          random() * Math.PI,
          () =>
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
  sheet(0, 0, 0, 2 * halfWidth, 2 * halfDepth);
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
