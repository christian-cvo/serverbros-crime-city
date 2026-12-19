// Layout in metres. Only the parcels move: a doorway, cover or car keeps its original size.
// First reserve the roof/apron setback, then a public walk on every side of each plot.
export const avenue = 7 * 1.5,
  crossStreet = 5.5 * 1.5,
  pavementWidth = 4.5;
const setback = 1.75,
  rim = pavementWidth + setback;
const centreWidth = 28 + 2 * rim,
  sideWidth = 19 + 2 * rim,
  innerDepth = 8 + 2 * rim,
  outerDepth = 13 + 2 * rim;
export const junctionX = (centreWidth + crossStreet) / 2,
  junctionZ = innerDepth + avenue,
  sideX = junctionX + (crossStreet + sideWidth) / 2,
  innerZ = junctionZ / 2,
  outerZ = junctionZ + (avenue + outerDepth) / 2,
  halfWidth = sideX + sideWidth / 2,
  halfDepth = outerZ + outerDepth / 2;
export const avenues = [-junctionZ, 0, junctionZ],
  crossStreets = [-junctionX, junctionX];
export const columns = [-sideX, 0, sideX].map((x) => ({
  x,
  w: x ? sideWidth : centreWidth,
}));
export const rows = [-outerZ, -innerZ, innerZ, outerZ].map((z) => ({
  z,
  d: Math.abs(z) === outerZ ? outerDepth : innerDepth,
}));
export const lots = columns.flatMap((col) =>
  rows.map((row) => ({ ...col, ...row })),
);

// Translate a point from a district's original artwork. Offsets within one district
// are identical for the server, shop windows, signs, street atlas and props.
export function place(x: number, z: number) {
  const far = Math.abs(z) > 15;
  return {
    x: x + (Math.abs(x) > 17 ? Math.sign(x) * (sideX - 29) : 0),
    z: z + Math.sign(z) * (far ? outerZ - 25 : innerZ - 7.5),
  };
}
export const fuel = place(-26.5, 22);

// Leave the back of each sidewalk uninterrupted. Ends are kept clear for ramps,
// crossing signals and turning, even when every marked bay is occupied.
export const bayLength = 5.5,
  bayWidth = 2.7;
const offset = 0.2 + bayWidth / 2;
export const kerbZ = avenue / 2 + offset;
export const innerStalls = [-12.5, -3.5, 3.5, 12.5];
export const parking = [
  ...avenues.flatMap((z) =>
    columns.flatMap(({ x }) =>
      [-1, 1].flatMap((q) =>
        (x ? [-7, 0, 7] : innerStalls).map((u) => ({
          x: x + u,
          z: z + q * kerbZ,
          vertical: false,
          inward: q,
        })),
      ),
    ),
  ),
  ...crossStreets.flatMap((x) =>
    rows.flatMap(({ z }) =>
      [-1, 1].flatMap((q) =>
        [-3.25, 3.25].map((v) => ({
          x: x + q * (crossStreet / 2 + offset),
          z: z + v,
          vertical: true,
          inward: q,
        })),
      ),
    ),
  ),
];
// Include mirrors, not just the collision capsule. No snapping or invisible barriers.
export function parkingBay(car: { x: number; z: number; yaw: number }) {
  const c = Math.abs(Math.cos(car.yaw)),
    s = Math.abs(Math.sin(car.yaw)),
    dx = 2 * c + 1.06 * s,
    dz = 2 * s + 1.06 * c;
  return parking.find(
    (b) =>
      Math.abs(b.x - car.x) + dx <= (b.vertical ? bayWidth : bayLength) / 2 &&
      Math.abs(b.z - car.z) + dz <= (b.vertical ? bayLength : bayWidth) / 2,
  );
}
