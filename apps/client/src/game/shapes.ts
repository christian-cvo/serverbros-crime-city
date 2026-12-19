import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
export function part(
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
export function box(
  g: T.Group,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  c: number,
  r = 0,
  steps = 2,
) {
  return part(
    g,
    r ? new RoundedBoxGeometry(w, h, d, steps, r) : new T.BoxGeometry(w, h, d),
    x,
    y,
    z,
    c,
  );
}
export function orb(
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
export function bake(g: T.Group) {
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
