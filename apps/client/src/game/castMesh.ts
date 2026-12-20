import * as T from "three";
import type { ArenaSkin } from "@serverbros/shared";
import { shapes, indices, models } from "./data/cast.json";

// The same sculptures as the menu, in bind pose. Positions and the three
// rows of each affine matrix use 1/10000 studio units. The table shares
// vertices and topology between repeated details (locks, studs, goggles…).
type Piece = keyof (typeof models)[ArenaSkin];
const units = 0.8;
export const pivots = {
  head: 0,
  eyes: -0.076 * units,
  mouth: -0.282 * units,
  torso: 0.61 * units,
  pelvis: 0,
};
const cache = new Map<string, T.BufferGeometry>();

function sculpt(details: number[][], pivot: number) {
  const points: number[] = [],
    colors: number[] = [],
    triangles: number[] = [];
  const facets: number[] = [];
  const color = new T.Color();
  for (const [shape, topology, hex, smooth, ...matrix] of details) {
    const offset = points.length / 3,
      vertices = shapes[shape];
    const [a, b, c, d, e, f, g, h, i, j, k, l] = matrix.map((n) => n / 10000);
    color.setHex(hex);
    for (let n = 0; n < vertices.length; n += 3) {
      const x = vertices[n] / 10000,
        y = vertices[n + 1] / 10000,
        z = vertices[n + 2] / 10000;
      // Blender faces -Y, local gameplay forward is +X. Keep winding.
      points.push(
        -(e * x + f * y + g * z + h) * units,
        (i * x + j * y + k * z + l) * units - pivot,
        -(a * x + b * y + c * z + d) * units,
      );
      colors.push(color.r, color.g, color.b);
    }
    if (!smooth) facets.push(triangles.length, indices[topology].length);
    for (const n of indices[topology]) triangles.push(n + offset);
  }
  const mesh = new T.BufferGeometry();
  mesh.setAttribute("position", new T.Float32BufferAttribute(points, 3));
  mesh.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  mesh.setIndex(triangles);
  mesh.computeVertexNormals();
  const baked = mesh.toNonIndexed();
  flatShading(baked, facets);
  return baked;
}

// Preserve rounded cheeks and eyes alongside the angular fabric, hair and metal.
function flatShading(geometry: T.BufferGeometry, facets: number[]) {
  const points = geometry.getAttribute("position"),
    normals = geometry.getAttribute("normal");
  const a = new T.Vector3(),
    b = new T.Vector3(),
    c = new T.Vector3();
  for (let n = 0; n < facets.length; n += 2) {
    const start = facets[n],
      end = start + facets[n + 1];
    for (let i = start; i < end; i += 3) {
      a.fromBufferAttribute(points, i);
      b.fromBufferAttribute(points, i + 1);
      c.fromBufferAttribute(points, i + 2);
      b.sub(a).cross(c.sub(a)).normalize();
      for (let j = i; j < i + 3; j++) normals.setXYZ(j, b.x, b.y, b.z);
    }
  }
}

// Morph only the free hair, keeping the face and headset fixed. The target
// lives on the cached head geometry; the weight belongs to each actor.
function hair(geometry: T.BufferGeometry, id: "lpc_arne" | "lpc_nova") {
  const points = geometry.getAttribute("position");
  const delta = new T.BufferAttribute(new Float32Array(points.count * 3), 3);
  for (let i = 0; i < points.count; i++) {
    const x = points.getX(i),
      z = points.getZ(i);
    if (id === "lpc_arne") {
      // Tuck the beard below the jaw between the sleeves, keeping its length.
      const bend = T.MathUtils.smoothstep(-points.getY(i), 0.32, 0.635);
      delta.setXYZ(
        i,
        -Math.max(0, x - 0.18) * 0.43 * bend,
        0,
        (0.036 - 0.44 * z) * bend,
      );
    } else {
      // Only Nova's ponytail extends beyond the nape in local -X.
      const bend = T.MathUtils.smoothstep(-x, 0.54, 0.81);
      delta.setXYZ(i, 0, -0.116 * bend, -(0.13 + z) * 0.73 * bend);
    }
  }
  geometry.morphTargetsRelative = true;
  geometry.morphAttributes.position = [delta];
}

export function portrait(id: ArenaSkin, part: Piece): T.Group;
export function portrait(
  id: "night0" | "night1" | "night2",
  part: "head",
): T.Group;
export function portrait(id: keyof typeof models, part: Piece) {
  const key = id + ":" + part,
    group = new T.Group();
  let geometry = cache.get(key);
  if (!geometry) {
    const source =
      part === "head" ? models[id].head : models[id as ArenaSkin][part];
    geometry = sculpt(source, pivots[part]);
    if (part === "head" && (id === "lpc_nova" || id === "lpc_arne"))
      hair(geometry, id);
    cache.set(key, geometry);
  }
  // Actor materials and buffers can be disposed independently on leave.
  const mesh = new T.Mesh(
    geometry.clone(),
    new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.72 }),
  );
  mesh.castShadow = mesh.receiveShadow = true;
  group.add(mesh);
  group.name = key;
  return group;
}
