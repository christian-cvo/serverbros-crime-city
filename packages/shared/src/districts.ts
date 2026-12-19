import {
  junctionX,
  junctionZ,
  sideX,
  innerStalls,
  kerbZ,
  place,
} from "./layout.js";
export const districts = [
  "Westend",
  "Stadtpark",
  "Baustelle",
  "Polizei",
  "Burger Bros",
  "Bank",
  "Tankstelle",
  "Supermarkt",
  "Industrie",
];
export const district = (x: number, z: number) =>
  districts[
    (z < -junctionZ ? 0 : z > junctionZ ? 6 : 3) +
      (x < -junctionX ? 0 : x > junctionX ? 2 : 1)
  ];
const storeSites = [
  { x: -28, z: -6, title: "POLIZEI", paint: 0x36688b },
  { x: 28, z: -6, title: "CITY BANK", paint: 0xb6935d },
  { x: 0, z: 22, title: "FRISCHMARKT", paint: 0x328768 },
];
export const stores = storeSites.map((a) => ({ ...a, ...place(a.x, a.z) }));
// Back and front entrances form shortcuts; storefront panes sit between the jambs.
const rect = (
  x: number,
  z: number,
  w: number,
  d: number,
  kind: string,
  i = 0,
) => ({ ...place(x, z), w, d, kind, i });
export const extension = [
  ...storeSites.flatMap(({ x, z }, i) =>
    [-1, 1].flatMap((q) => [
      rect(x + q * 4, z, 0.32, 6, "wall", i),
      rect(x + q * 2.52, z - 3, 3, 0.32, "wall", i),
      rect(x + q * 3.48, z + 3, 1, 0.32, "wall", i),
      rect(x + q * 1.04, z + 3, 0.22, 0.32, "wall", i),
      rect(x + q * 2, z - 0.65, 1.8, 0.65, "counter", i),
    ]),
  ),
  ...[-7, 6].flatMap((x) =>
    [-24.48, -21.48].map((z) => rect(x, z, 2.05, 0.51, "bench")),
  ),
  ...[-35, -22, 23, 35].flatMap((x) =>
    [-11, 11].map((z) => rect(x, z, 1.88, 0.75, "planter")),
  ),
  ...[22, 30, 35].map((x) => rect(x, -18.55, 2.18, 0.22, "barricade")),
  ...[
    [-33, -26],
    [-25, -26],
    [-29, -20],
    [-33, 8],
    [-24, 8],
    [25, 8],
    [34, 8],
    [-10, 26],
    [10, 26],
    [-29, 28],
  ].map(([x, z], i) => rect(x, z, 6, 4, "villa", i)),
  ...[
    [-11, -26],
    [-7, -23],
    [-10, -19],
    [7, -20],
    [10, -26],
    [4, -27],
    [-3, -28],
    [-35, -21],
    [-22, -21],
    [34, -8],
    [-36, 7],
    [20, 10],
    [-13, 21],
    [14, 26],
  ].map(([x, z], i) => rect(x, z, 1, 1, "tree", i)),
  ...[
    [24, -24],
    [33, -20],
    [33, -28],
    [25, 21],
    [33, 26],
    [24, 28],
  ].map(([x, z], i) => rect(x, z, 6, 2.4, "container", i)),
  rect(29, -25, 1, 1, "crane"),
  rect(29, 23, 2, 2, "stack"),
];
export function streetObjects() {
  const group = (kind: string, points: number[][]) =>
    points.map(([x, z]) => ({ kind, ...place(x, z), timer: 0, vx: 0, vz: 0 }));
  return [
    ...group(
      "glass",
      storeSites.flatMap(({ x, z }) => [
        [x - 2.04, z + 3],
        [x + 2.04, z + 3],
      ]),
    ),
    ...group("hydrant", [
      [-1.6, -3.69],
      [4.8, 3.8],
      [-7.4, 3.8],
      [-21, 3.8],
      [22, -3.8],
    ]),
    ...group("bin", [
      [-10.4, -4.88],
      [5.2, -4.88],
      [10.6, -4.88],
      [-32, 4],
      [32, 4],
    ]),
    ...group("burger", [
      [-2, -3.8],
      [0, 21],
      [-28, -23.4],
      [5, -23],
      [29.2, 20.2],
    ]),
    ...group("pad", [
      [0, -23],
      [11, 12],
      [-12, -12],
      [-24, 24],
    ]),
    ...group("smg", [
      [-28, -6],
      [29, -21],
      [0, 28],
    ]),
    ...group("schrot", [
      [28, -6],
      [-34, -22],
      [-30, 20],
    ]),
  ];
}
// Replicated driving cues, never derived from client-provided speed or hits.
export const parked = {
  travel: 0,
  steer: 0,
  throttle: 0,
  brake: false,
  skid: 0,
  bumpAt: -100,
  bump: 0,
  hornAt: -100,
  startAt: -100,
};
export function fleet() {
  return [
    [innerStalls[1], kerbZ],
    [innerStalls[2], -kerbZ],
    [innerStalls[1], -junctionZ - kerbZ],
    [innerStalls[2], junctionZ + kerbZ],
    [-sideX, junctionZ - kerbZ],
    [sideX, -junctionZ + kerbZ],
  ].map(([x, z]) => ({
    x,
    z,
    startX: x,
    startZ: z,
    ...parked,
    yaw: 0,
    speed: 0,
    vx: 0,
    vz: 0,
    hp: 145,
    reset: 0,
    driver: "",
    rider: "",
  }));
}
// All values in ticks of the 30 Hz simulation. Shared by the server, rig and audio cues.
export const shells = { lead: 6, interval: 11, finish: 8 } as const;
export const reloadDuration = (
  slot: number,
  missing: number,
  chambered = false,
) =>
  slot === 2
    ? shells.lead + missing * shells.interval + shells.finish
    : slot === 0
      ? chambered
        ? 27
        : 36
      : slot === 1
        ? chambered
          ? 33
          : 42
        : 0;
