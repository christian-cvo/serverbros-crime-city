import * as T from "three";

// Gun-local +X is down the bore. The base never crosses the plane of the
// opening. Even end-on this is a depth-tested flame, not a HUD billboard.
export function muzzleFlash() {
  const positions: number[] = [],
    colors: number[] = [],
    triangles: number[] = [];
  const sides = 12;
  function vertex(
    x: number,
    radius: number,
    i: number,
    tint: number,
    alpha: number,
  ) {
    const angle = (2 * Math.PI * i) / sides;
    positions.push(x, radius * Math.cos(angle), radius * Math.sin(angle));
    const { r, g, b } = new T.Color(tint);
    colors.push(r, g, b, alpha);
  }
  vertex(0, 0, 0, 0xffffff, 1);
  vertex(0.61, 0, 0, 0xff6a12, 0.1);
  for (let i = 0; i < sides; i++) {
    // White throat, hot core, tapered yellow jet. Shared vertices keep the
    // throat sealed when the camera looks right down the barrel.
    vertex(0, 0.04, i, 0xfffff2, 1);
    vertex(0.095, 0.071, i, 0xfffcd3, 1);
    vertex(0.24, i % 2 ? 0.041 : 0.058, i, 0xffbd3b, 0.82);
    const a = 2 + i * 3,
      b = 2 + ((i + 1) % sides) * 3;
    triangles.push(0, b, a, a + 2, b + 2, 1);
    for (let k = 0; k < 2; k++) {
      const p = a + k,
        q = b + k;
      triangles.push(p, q, p + 1, p + 1, q, q + 1);
    }
  }
  // Separate narrow tongues instead of stretching the whole cone into a fan.
  for (let i = 0; i < sides; i += 2) {
    const n = positions.length / 3;
    vertex(0.042, 0.046, i, 0xffffda, 1);
    vertex(0.14, 0.087, i - 0.58, 0xffcb43, 0.82);
    vertex(0.14, 0.087, i + 0.58, 0xffcb43, 0.82);
    vertex(
      0.29 + 0.105 * Math.sin(i),
      0.17 + 0.055 * Math.cos(i),
      i,
      0xff6812,
      0.12,
    );
    triangles.push(n, n + 2, n + 3, n, n + 3, n + 1, n + 1, n + 3, n + 2);
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new T.Float32BufferAttribute(colors, 4));
  geometry.setIndex(triangles);
  const mesh = new T.Mesh(
    geometry,
    new T.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  mesh.name = "muzzle-flash";
  mesh.visible = false;
  return mesh;
}
