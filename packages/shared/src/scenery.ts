import { place } from "./layout.js";
import { guns } from "./weapons.js";
import type { Actor } from "./burger.js";

// Fixed geometry stays local. Only changed colliders travel over the wire, indexed
// by the same stable slot used for prediction, projectiles, visibility and art.
const kinds = {
  barricade: { hp: 39, label: "Absperrung", material: "wood" },
  bench: { hp: 52, label: "Parkbank", material: "wood" },
  planter: { hp: 65, label: "Blumenkübel", material: "wall" },
  soda: { hp: 78, label: "Brause", material: "metal" },
  ammo: { hp: 65, label: "Munitionskiste", material: "wood" },
  fruit: { hp: 52, label: "Obststand", material: "wood" },
  atm: { hp: 104, label: "Geldautomat", material: "metal" },
} as const;
export type Fixture = keyof typeof kinds;
export function fixture(kind: string) {
  return Object.prototype.hasOwnProperty.call(kinds, kind)
    ? kinds[kind as Fixture]
    : undefined;
}
function sites(kind: Fixture, w: number, d: number, at: number[][]) {
  return at.map(([x, z], i) => ({ kind, ...place(x, z), w, d, i }));
}
export const equipment = [
  ...sites("soda", 1, 0.85, [
    [0.6, -5],
    [-31, -23.36],
    [9.6, -19.7],
    [-32.96, -5.7],
    [33, -5.7],
    [-32.7, 20.25],
    [36.3, 21.5],
  ]),
  ...sites("ammo", 1.36, 0.93, [
    [-1.25, 4.76],
    [7.38, -4.75],
    [-23, -5.3],
    [-24.4, -23.2],
    [24, -21.89],
    [26, -21.89],
    [34, -25.1],
    [-28.8, 23.64],
    [25, 23.2],
    [26.75, 23.2],
    [31, 28.12],
    [5.3, 21],
  ]),
  ...sites("fruit", 1.94, 1.04, [
    [1.6, 4.71],
    [-23.8, -19.3],
    [-4.7, -19.88],
    [-5.65, 26.4],
    [5.65, 26.4],
    [-34.7, 23.2],
  ]),
  ...sites("atm", 1.07, 0.9, [
    [3.86, -4.78],
    [22.96, -5.5],
    [30.6, -8.13],
    [-22.3, 4.84],
    [-26.19, 25.25],
  ]),
];
export type Condition = Readonly<{ hp: number; at: number; used: number }>;
export type Damage = Record<number, Condition | undefined>;
export type SceneState = { damage: Damage; time: number };
export const restock = 360;
export const repairTicks = (kind: string) => (kind === "atm" ? 1200 : 540);
export const isBroken = (state: { damage?: Damage } | undefined, i: number) =>
  state?.damage?.[i]?.hp === 0;
export const empty = (state: SceneState, i: number) => {
  const used = state.damage[i]?.used;
  return !!used && state.time - used < restock;
};
export function supplyHint(
  kind: string,
  state: SceneState,
  i: number,
  p: Actor,
) {
  const damage = state.damage[i];
  if (kind === "atm")
    return damage?.hp === 0
      ? damage.used
        ? "Tresor leer"
        : "E · Scheine einsammeln"
      : "Tresor aufschießen";
  if (empty(state, i))
    return `Leer · Nachschub in ${Math.ceil((damage!.used + restock - state.time) / 30)} s`;
  if (kind === "soda") return "E · Brause trinken · Tempo + LP";
  if (kind === "fruit")
    return p.hp < 100 ? "E · Obst essen · +40 LP" : "Obststand · LP voll";
  return p.mag.some((n, i) => n < guns[i].size)
    ? "E · Magazine auffüllen"
    : "Munitionskiste · Magazine voll";
}
export function takeSupply(p: Actor, kind: string) {
  if (kind === "atm") {
    p.bonus += 100;
    return "+100 Prämie";
  }
  if (kind === "ammo") {
    if (p.mag.every((n, i) => n === guns[i].size)) return;
    p.mag = guns.map((g) => Number(g.size));
    p.loading = p.reload = 0;
    return "Alle Magazine voll";
  }
  if (kind !== "soda" && kind !== "fruit") return;
  const heal = Math.min(100 - p.hp, kind === "fruit" ? 40 : 25);
  if (kind === "fruit" && !heal) return;
  p.hp += heal;
  if (kind === "soda") p.boost = 180;
  return [
    kind === "soda" ? "Brause · Tempo!" : "Obst",
    heal ? `+${heal} LP` : "",
  ]
    .filter(Boolean)
    .join(" · ");
}
