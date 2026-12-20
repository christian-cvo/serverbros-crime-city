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
import { box, part } from "./shapes";

// One shared world-space atlas. Keep it below 4096 on both axes with mipmaps.
const scale = 28;
const kerb = 0.2,
  bevel = 0.05;
export function surfaceY(x: number, z: number) {
  return lots.some(
    (b) => Math.abs(x - b.x) <= b.w / 2 && Math.abs(z - b.z) <= b.d / 2,
  )
    ? 0.1
    : 0;
}
const chalk = "#fff9ed",
  amber = "#ffc867",
  asphalt = "#5f6c88";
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
    // Whole slabs out to the border. Recesses have a cool joint, a lit lip and a
    // shaded return, all wide enough to survive the first mip level.
    const cols = Math.round(w / size),
      rows = Math.round(d / size),
      dx = w / cols,
      dz = d / rows,
      lip = Math.min(0.055, size * 0.06);
    rect(x, z, w, d, tint);
    for (let i = 0; i < cols; i++)
      for (let j = 0; j < rows; j++) {
        const a = x - w / 2 + i * dx,
          b = z - d / 2 + j * dz;
        c.fillStyle = random() > 0.5 ? "#ffffff15" : "#36558109";
        c.fillRect(a, b, dx, dz);
        c.fillStyle = "#425a7a46";
        c.fillRect(a, b, dx, lip);
        c.fillRect(a, b + lip, lip, dz - lip);
        c.fillStyle = "#ffffff76";
        c.fillRect(a + lip, b + lip, lip, dz - lip);
        c.fillRect(a + lip, b + dz - lip, dx - lip, lip);
      }
  }
  return { c, random, rect, at, line, disc, stamp, tiles };
}
type Paint = ReturnType<typeof brush>;

function roads({ rect, at, disc, line }: Paint) {
  rect(0, 0, 2 * halfWidth, 2 * halfDepth, asphalt);
  const edgeInset = 0.36,
    edgeWidth = 0.116;
  // Offset rims give the white enamel and the cast-iron covers a little relief
  // without lifting wheels, contact shadows or skids off the road.
  function stripe(x: number, z: number, w: number, d: number, ink = chalk) {
    rect(x + 0.024, z + 0.036, w + 0.024, d + 0.025, "#23324f80");
    rect(x, z, w, d, ink);
  }
  function cover(x: number, z: number) {
    disc(x + 0.032, z + 0.055, 0.514, "#28344e80");
    disc(x, z, 0.49, "#283750");
    disc(x, z - 0.024, 0.452, "#a3b8c9");
    disc(x, z, 0.398, "#455672");
    disc(x, z + 0.02, 0.357, "#7d95ae");
    for (let j = -2; j <= 2; j++) {
      const w = 0.54 - Math.abs(j) * 0.08;
      rect(x, z + j * 0.103 + 0.028, w, 0.061, "#acbfd2");
      rect(x, z + j * 0.103, w, 0.058, "#2c3b55");
    }
    for (const q of [-1, 1]) disc(x + q * 0.324, z, 0.035, "#34425a");
  }
  function crossing(u: number, width: number) {
    const n = Math.floor((width / 2 - 0.65) / 0.68),
      pitch = (width / 2 - 0.8) / n;
    for (let i = -n; i <= n; i++) stripe(u, i * pitch, 1.58, pitch * 0.58);
  }
  // Local x runs along the street. Leave the junctions and pedestrian routes
  // clear: only the incoming lane gets a stop bar.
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
        for (const depth of [0.46, 0.21, 0.09])
          rect(0, q * (half - depth / 2), length, depth, "#1c2a472e");
        stripe(0, q * (half - edgeInset), length, edgeWidth, amber);
        const edge = (vertical ? z : x) + q * ends;
        if (Math.abs(edge) < (vertical ? halfDepth : halfWidth) - 0.1) {
          crossing(q * (ends - 1.6), width);
          stripe(q * (ends - 2.85), (q * half) / 2, 0.17, half - 0.96);
          const u = q * (ends - 3.65),
            v = q * (half - edgeInset);
          rect(u, v, 0.92, 0.46, "#303f59");
          rect(u, v, 0.84, 0.384, "#839bb4");
          for (let j = -3; j <= 3; j++)
            rect(u + j * 0.11, v, 0.064, 0.276, "#2f405a");
        }
      }
      const count = Math.floor((ends - 3.4) / 2);
      for (let j = -count; j <= count; j++) {
        if (!vertical && !x && !z && Math.abs(j) === 4) continue;
        stripe(j * 2, 0, 1.12, 0.132);
      }
      cover(0.6, width * 0.25);
    });
  }
  for (const z of avenues)
    for (const { x, w } of columns) stretch(x, z, w, avenue, false);
  for (const x of crossStreets)
    for (const { z, d } of rows) stretch(x, z, d, crossStreet, true);
  // Turn the gold edging around the corners, not through the intersections.
  for (const x of crossStreets)
    for (const z of avenues)
      for (const q of [-1, 1])
        for (const t of [-1, 1]) {
          const a = x + q * (crossStreet / 2 - edgeInset),
            b = z + t * (avenue / 2 - edgeInset);
          line(
            amber,
            edgeWidth,
            a + q * edgeInset,
            b,
            a,
            b,
            a,
            b + t * edgeInset,
          );
        }
  for (const x of [-8, 8]) crossing(x, avenue);
}

function sidewalks({ rect, at, stamp, line, disc, tiles }: Paint) {
  for (const { x, z, w, d } of lots) {
    const yardW = w - 2 * pavementWidth,
      yardD = d - 2 * pavementWidth;
    tiles(x, z, w, d, 1.32, "#d2dbe2");
    rect(x, z, yardW + 0.38, yardD + 0.38, "#91a7bc");
    rect(x, z, yardW + 0.27, yardD + 0.27, "#faf2df");
    tiles(
      x,
      z,
      yardW,
      yardD,
      1.08,
      z === outerZ && x ? "#9baabb" : x ? "#b6c6d1" : "#dfdcd5",
    );
  }
  for (const bay of parking)
    at(bay.x, bay.z, bay.vertical ? Math.PI / 2 : 0, () => {
      const w = bayLength,
        d = bayWidth;
      // Recessed bays: corner brackets, blue parking enamel and a clean apron.
      rect(0, 0, w, d, "#788da5");
      tiles(0, 0, w - 0.1, d - 0.1, 0.9, "#a2b3c5");
      for (const q of [-1, 1]) {
        rect(q * (w / 2 - 0.124), 0, 0.095, d - 0.22, chalk);
        for (const t of [-1, 1])
          rect(q * (w / 2 - 0.54), t * (d / 2 - 0.143), 0.86, 0.1, chalk);
      }
      disc(0, 0.04, 0.574, "#70859d");
      disc(0, 0, 0.56, chalk);
      disc(0, 0, 0.49, "#387aa8");
      stamp(0, 0.025, "P", 0.75, chalk);
    });
  function ramp(u: number, v: number, rot: number) {
    at(u, v, rot, () => {
      rect(0, 0.43, 1.48, 0.86, "#edece5");
      for (const q of [-1, 1])
        line("#98a9ba", 0.049, 0.74 * q, 0, 0.7 * q, 0.86);
      rect(0, 0.55, 1.3, 0.52, "#eba13f");
      for (let j = -3; j <= 3; j++)
        for (let n = -1; n <= 1; n++)
          disc(j * 0.18, 0.55 + n * 0.165, 0.051, "#ffe195");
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
  rect(0, -25, 28.24, 13.24, "#408e65");
  rect(0, -25, 28, 13, "#6dc960");
  for (let j = -3; j <= 3; j++) rect(j * 4, -25, 2, 13, "#c2f47234");
  // Small two-leaf clusters sit below the park furniture and paths.
  for (let n = 0; n < 72; n++) {
    const x = random() * 27.6 - 13.8,
      z = -18.7 - random() * 12.6;
    line(
      n % 3 ? "#469f5b" : "#b0e967",
      0.064,
      x - 0.087,
      z - 0.07,
      x,
      z,
      x + 0.07,
      z - 0.124,
    );
  }
  // Gravel loop with a pale border and a compass dial at the pad.
  for (const [color, width] of [
    ["#3d895e", 1.87],
    ["#ffedc4", 1.67],
    ["#e8b474", 1.37],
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
    [2.28, "#be8158"],
    [2.15, chalk],
    [2, "#37bcaa"],
    [1.74, "#38516e"],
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
  const { rect, tiles, disc, at, line, stamp } = p;
  sidewalks(p);
  at(0, 25 - outerZ, 0, () => garden(p));
  for (const b of solids) {
    if (b.kind === "villa") {
      rect(b.x, b.z, 7.32, 5.08, "#85ca70");
      for (const q of [-1, 1]) {
        if (b.i !== 2 || q < 0)
          tiles(b.x, b.z + q * 2.64, 1.5, 1.25, 0.5, "#e8bc99");
        for (let j = -3; j <= 3; j++) {
          const x = b.x + q * 3.34,
            z = b.z + j * 0.665;
          disc(x, z, 0.27, "#439c67");
          disc(x - 0.03, z - 0.03, 0.21, j % 2 ? "#66b755" : "#85d956");
        }
      }
    }
    if (b.kind === "tree") {
      disc(b.x, b.z, 0.84, "#2637512e");
      disc(b.x, b.z, 0.65, "#357455");
      disc(b.x, b.z, 0.55, "#71bb5a");
    }
  }
  for (const a of stores) {
    tiles(
      a.x,
      a.z,
      8,
      6,
      0.5,
      a.x > 0 ? "#ebddc5" : a.x < 0 ? "#aecbdc" : "#fff1d2",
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
      rect(a.x, a.z, 1.65, 4.65, "#b84b48");
      for (const q of [-1, 1]) rect(a.x + q * 0.705, a.z, 0.055, 4.65, amber);
    }
    if (!a.x)
      for (let i = -6; i <= 6; i++)
        for (let j = -4; j <= 4; j++)
          if ((i + j) % 2)
            rect(i * 0.5, a.z + j * 0.5, 0.485, 0.485, "#29988986");
  }
  at(sideX - 29, 25 - outerZ, 0, () => {
    rect(29, -25, 18.64, 12.65, "#bd8b64");
    rect(29, -25, 18.32, 12.33, "#e6b780");
    // Crane turntable and four registration ticks on the sand pad.
    disc(29, -25, 2.46, "#cf965f");
    disc(29, -25, 2.3, "#ffe2a3");
    disc(29, -25, 2.16, "#d8a46d");
    for (let i = 0; i < 4; i++)
      at(29, -25, (i * Math.PI) / 2, () => rect(2.28, 0, 0.75, 0.18, chalk));
  });
  // Lane numbers, protected pump bays and striped cargo apron.
  at(29 - sideX, outerZ - 25, 0, () => {
    for (const [i, x] of [-29, -26.5, -24].entries()) {
      rect(x, 22, 2.44, 6, "#687f9b");
      rect(x, 22, 1.5, 1.3, i === 1 ? amber : "#58d8bf");
      rect(x, 22, 1.35, 1.15, "#334763");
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
    rect(x, z, w + 0.45, 1.21, "#364966");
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

// Each colour run shares a folded front (two quads). The slab tops and fine
// joints live in the atlas. Both passes use the same cuts, including the mitres.
function kerbs({ rect, at }: Paint, floor: T.Group) {
  const ivory = { ink: "#fff4dd", vertices: [] as number[] },
    red = { ink: "#f43e36", vertices: [] as number[] };
  for (const { x, z, w, d } of lots) {
    // Recessed bed showing only through the expansion joints.
    box(floor, x, 0.024, z, w - 0.036, 0.076, d - 0.036, 0x586783);
    for (const [nx, nz] of [
      [0, 1],
      [1, 0],
      [0, -1],
      [-1, 0],
    ]) {
      const cx = x + (nx * w) / 2,
        cz = z + (nz * d) / 2,
        length = nx ? d : w,
        // Two red stones between three ivory ones. Keep both corners ivory.
        count = Math.round((length / 0.86 - 3) / 5) * 5 + 3,
        step = length / count;
      const point = (u: number, y: number, inset: number) => [
        cx + nz * u - nx * inset,
        y,
        cz - nx * u - nz * inset,
      ];
      at(cx, cz, Math.atan2(-nx, nz), () => {
        rect(0, -kerb / 2, length, kerb, "#64718a");
        for (let i = 0; i < count;) {
          const paint = i % 5 === 0 ? ivory : red,
            stones = paint === ivory ? 3 : 2,
            first = i === 0,
            last = i + stones === count,
            start = i * step - length / 2,
            a = start + (first ? 0 : 0.01),
            b = start + stones * step - (last ? 0 : 0.01);
          for (let j = 0; j < stones; j++) {
            const u = start + (j + 0.5) * step;
            rect(u, -kerb / 2, step - 0.034, kerb - 0.025, paint.ink);
            rect(u, -bevel - 0.021, step - 0.06, 0.042, "#ffffff46");
            rect(
              u - step / 2 + 0.041,
              -kerb / 2,
              0.04,
              kerb - 0.06,
              "#ffffff63",
            );
          }
          const left = point(a, 0, 0),
            right = point(b, 0, 0),
            l = point(a, 0.064, 0),
            r = point(b, 0.064, 0),
            topLeft = point(a + (first ? bevel : 0.012), 0.1, bevel),
            topRight = point(b - (last ? bevel : 0.012), 0.1, bevel);
          paint.vertices.push(
            ...left,
            ...right,
            ...r,
            ...left,
            ...r,
            ...l,
            ...l,
            ...r,
            ...topRight,
            ...l,
            ...topRight,
            ...topLeft,
          );
          i += stones;
        }
      });
    }
  }
  for (const { ink, vertices } of [ivory, red]) {
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
    // Match the static floor batch's box attributes; only the atlas uses UVs.
    geo.setAttribute(
      "uv",
      new T.BufferAttribute(new Float32Array((vertices.length / 3) * 2), 2),
    );
    geo.computeVertexNormals();
    part(floor, geo, 0, 0, 0, new T.Color(ink).getHex());
  }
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
  kerbs(paint, floor);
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
    sheet(x, 0.1, z, w - 2 * bevel, d - 2 * bevel);
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  geo.computeVertexNormals();
  const mesh = new T.Mesh(
    geo,
    new T.MeshStandardMaterial({ map, roughness: 1 }),
  );
  mesh.receiveShadow = true;
  mesh.name = "Crime City · Straßenatlas";
  scene.add(mesh);
}
