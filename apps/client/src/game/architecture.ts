import * as T from "three";
import { box, part } from "./shapes";
import {
  blue,
  milk,
  lemon,
  pane,
  sash,
  door,
  face,
  waterTower,
  condenser,
} from "./facade";

const signs: Record<string, [string, string]> = {
  "BURGER BROS": ["#f43c35", "#ffb627"],
  ARCADE: ["#433194", "#68efda"],
  PIZZA: ["#d73339", "#90cb7e"],
  GARAGE: ["#1163a2", "#ffaf3d"],
  "SUNSET CLUB": ["#a81f68", "#ff7b78"],
  HOTEL: ["#bd493f", "#f5c45c"],
  POLIZEI: ["#1550a8", "#94cfe5"],
  "CITY BANK": ["#087972", "#e2bd67"],
  FRISCHMARKT: ["#018d59", "#b7df57"],
  "NOVA FUEL": ["#df3726", "#ffc631"],
};
// Marquees share lettering but use each business's palette and trim.
export function sign(
  g: T.Group,
  t: string,
  y: number,
  z: number,
  width: number,
) {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 128;
  const c = canvas.getContext("2d")!,
    [base, edge] = signs[t];
  c.fillStyle = base;
  c.fillRect(0, 0, 1024, 128);
  c.fillStyle = "#ffffff12";
  c.fillRect(0, 0, 1024, 60);
  c.fillStyle = edge;
  c.fillRect(5, 5, 1014, 5);
  c.fillRect(5, 118, 1014, 5);
  for (const q of [-1, 1]) {
    const x = 512 + q * (t === "BURGER BROS" ? 407 : 444);
    if (t === "PIZZA" || t === "POLIZEI") {
      for (let j = 0; j < 4; j++)
        for (let k = 0; k < 2; k++)
          if ((j + k) % 2) c.fillRect(x - 48 + 24 * j, 40 + 24 * k, 24, 24);
    } else {
      for (const i of [-1, 0, 1])
        c.fillRect(
          x - 32 + 6 * Math.abs(i),
          59 + i * 18,
          64 - 12 * Math.abs(i),
          10,
        );
    }
  }
  c.font = '900 103px "Arial Black", Arial, sans-serif';
  c.textAlign = "center";
  c.textBaseline = "middle";
  // Fit to physical proportions instead of stretching short words across a facade.
  const stretch = Math.min(756 / c.measureText(t).width, 9.8 / width);
  c.translate(512, 68);
  c.scale(stretch, 1);
  c.fillStyle = "#30152b92";
  c.fillText(t, 6, 8);
  c.fillStyle = "#aa7366";
  c.fillText(t, 2, 4);
  c.fillStyle = "#fff9de";
  for (const x of [-2, 0, 2]) c.fillText(t, x, 0);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  const m = new T.Mesh(
    new T.PlaneGeometry(width, 0.78),
    new T.MeshBasicMaterial({ map }),
  );
  m.position.set(0, y, z);
  g.add(m);
  return m;
}

// Rows of narrow painted townhouses. The front garden stays within the lot;
// rear windows and the roof furniture read even with the camera reversed.
export function townhouse(g: T.Group, i: number) {
  const flat = i % 3 !== 1,
    tall = flat || i > 2,
    h = tall ? 4.89 : 3.08,
    paint = [
      0x07afa4, 0xff9666, 0x45c0ce, 0x3899d2, 0xf5bd4b, 0xff867b, 0x16b497,
      0xff9860, 0x61bdd9, 0x45c2b9,
    ][i];
  const accent = i % 2 ? 0xe74541 : 0x08717c;
  g.name = flat ? "Stadthaus" : "Giebelhaus";
  box(g, 0, h / 2, 0, 6, h, 4, paint, 0.075, 1);
  box(g, 0, 0.285, 0, 6.113, 0.356, 4.12, accent);
  box(g, 0, h, 0, 6.342, 0.191, 4.356, milk);
  if (tall) box(g, 0, 2.82, 0, 6.232, 0.119, 4.212, milk);
  for (const s of [-1, 1]) {
    for (const q of [-1, 1])
      box(g, 2.948 * s, h / 2, 1.942 * q, 0.196, h, 0.198, milk);
    for (const x of [-1.926, 1.926]) {
      if (s > 0) {
        sash(g, x, 1.612, 2, x < 0);
        if (tall) sash(g, x, 3.876, 2, x > 0);
      } else
        for (let j = 0; j < (tall ? 2 : 1); j++) {
          const y = 1.6 + j * 2.28;
          box(g, x, y, -2.047, 1.43, 1.44, 0.101, milk);
          box(g, x, y, -2.107, 1.24, 1.28, 0.04, 0x235b83);
          box(g, x, y, -2.134, 0.069, 1.28, 0.027, milk);
        }
    }
    face(g, (s * Math.PI) / 2, (side) => {
      for (const x of [-0.827, 0.827]) {
        pane(side, x, 1.64, 3, 0.99, 1.27);
        if (tall) pane(side, x, 3.861, 3, 0.99, 1.27);
      }
    });
  }
  door(g, 0, 2, accent);
  box(g, 0, 2.643, 2.273, 1.926, 0.169, 0.615, accent).rotation.x = 0.184;
  if (tall) sash(g, 0, 3.876, 2);
  if (flat) {
    box(g, 0, h + 0.106, 0, 6.155, 0.112, 4.17, 0xcad3e1);
    if (i === 0 || i === 6 || i === 8) waterTower(g, -1.34, h + 0.16, -0.482);
    else {
      box(g, -1.83, h + 0.41, -0.412, 0.674, 0.546, 0.74, blue);
      box(g, -1.83, h + 0.691, -0.412, 0.8, 0.123, 0.85, lemon);
    }
    condenser(g, 1.296, h + 0.16, 0.694);
  } else {
    const tile = i % 2 ? 0xe04c42 : 0x3f628e;
    for (const s of [-1, 1]) {
      box(g, 0, h + 0.5, s * 1.04, 6.462, 0.197, 2.413, tile).rotation.x =
        s * 0.42;
      for (let j = -4; j <= 4; j++)
        box(
          g,
          j * 0.73,
          h + 0.583,
          s * 1.08,
          0.089,
          0.092,
          2.35,
          i % 2 ? 0xff7350 : 0x5c82b6,
        ).rotation.x = s * 0.42;
      const gable = part(
        g,
        new T.CylinderGeometry(1, 1, 0.084, 3)
          .rotateZ(Math.PI / 2)
          .rotateX(-Math.PI / 2),
        s * 2.966,
        h + 0.348,
        0,
        paint,
      );
      gable.scale.set(1, 0.644, 2.442);
    }
    box(g, 0, h + 1.062, 0, 6.56, 0.182, 0.286, tile);
    box(g, -1.58, h + 0.96, -0.793, 0.648, 1.076, 0.657, accent);
    box(g, -1.58, h + 1.505, -0.793, 0.76, 0.14, 0.759, milk);
  }
}

// Soften the edges of individual facets, not the silhouette. The normals
// stay on the static vertex buffer; no extra lights or fragment shaders.
function crown(radius: number) {
  const geo = new T.IcosahedronGeometry(radius, 1),
    normal = geo.getAttribute("normal"),
    smooth = normal.clone();
  geo.computeVertexNormals();
  const v = new T.Vector3(),
    u = new T.Vector3();
  for (let n = 0; n < normal.count; n++) {
    v.fromBufferAttribute(normal, n)
      .lerp(u.fromBufferAttribute(smooth, n), 0.36)
      .normalize();
    normal.setXYZ(n, v.x, v.y, v.z);
  }
  return geo;
}

// Broad layered crowns with bright sun-facing clusters. Each tree and its
// little underplanting get one fade and one opaque draw, just like a building.
export function tree(g: T.Group, i: number, park: boolean, rand: () => number) {
  g.name = park ? "Parkbaum" : "Alleebaum";
  const top = (park ? 3.12 : 2.81) + rand() * 0.41,
    scale = park ? 1.18 : 1;
  const palette =
    i % 3 === 0
      ? [0x0a8f52, 0x1aba55, 0x63d657, 0x87e35b]
      : [0x088b60, 0x21b95a, 0x74d850, 0x96ea5d];
  if (!park) {
    box(g, 0, 0.202, 0, 1.44, 0.21, 1.44, milk);
    box(g, 0, 0.324, 0, 1.303, 0.061, 1.303, 0x88ce3c);
  }
  part(
    g,
    new T.CylinderGeometry(0.135, 0.242, top - 0.46, 8),
    0,
    top / 2 - 0.14,
    0,
    0x9f4d24,
  );
  for (const q of [-1, 1]) {
    box(
      g,
      q * 0.311,
      top - 1.159,
      0.062 * q,
      0.186,
      1.111,
      0.199,
      0xae5a2c,
    ).rotation.z = -0.631 * q;
    const bush = part(
      g,
      new T.DodecahedronGeometry(0.39),
      0.406 * q,
      park ? 0.274 : 0.482,
      0.39 * q,
      palette[q + 1],
    );
    bush.scale.y = 0.817;
  }
  for (let k = 0; k < 6; k++) {
    const a = (k * Math.PI) / 3 + i,
      r = scale * 0.68;
    const lobe = part(
      g,
      crown((0.73 + rand() * 0.179) * scale),
      r * Math.sin(a),
      top - 0.59 + (k % 2) * 0.301,
      r * Math.cos(a),
      palette[k % 2],
    );
    lobe.rotation.set(0.24 * k, i * 0.3, a);
    lobe.scale.y = 1.16;
  }
  part(g, crown(scale * 1.068), -0.097, top + 0.176, 0, palette[2]).scale.y =
    0.895;
  for (const s of [-1, 1])
    part(
      g,
      crown(0.578 * scale),
      s * 0.858,
      top + 0.184,
      0.428 * s,
      palette[s > 0 ? 2 : 3],
    );
}
