import { createHash } from "node:crypto";
import { Box3, Color, Group, Mesh } from "three";
import { expect, it } from "vitest";
import { dress, outfits } from "../src/game/outfits";

const guests = ["lpc_chris", "lpc_arne", "lpc_jules"] as const;

function baked(part: Group) {
  const meshes = part.children.filter((m) => m instanceof Mesh);
  expect(meshes).toHaveLength(1);
  return meshes[0].geometry;
}

it("distinguishes heads and tops by shape even without vertex colours", () => {
  const ids = [
    "lpc_rocco",
    "lpc_vera",
    "lpc_milo",
    "lpc_nova",
    ...guests,
  ] as const;
  const rigs = ids.map((id) => dress(new Group(), id));
  for (const part of ["head", "torso"] as const) {
    const shapes = rigs.map((rig) =>
      createHash("sha256")
        .update(baked(rig[part]).getAttribute("position").array)
        .digest("hex"),
    );
    expect(new Set(shapes).size).toBe(ids.length);
  }
});

it.each(guests)(
  "%s keeps accessories baked and sleeves on the arm bones",
  (id) => {
    const g = new Group();
    const { arms, head, eyes, mouth } = dress(g, id);
    expect(eyes.parent).toBe(head);
    expect(mouth.parent).toBe(head);
    let draws = 0;
    g.traverse((m) => {
      if (m instanceof Mesh) draws++;
    });
    expect(draws).toBe(17); // Same draw count as the original articulated wardrobe.
    for (const { fore } of arms) {
      const colors = baked(fore).getAttribute("color");
      const color = new Color();
      let exposed = false;
      for (let i = 0; i < colors.count; i++) {
        if (
          color.fromBufferAttribute(colors, i).getHex() === outfits[id].skin
        ) {
          exposed = true;
          break;
        }
      }
      expect(exposed).toBe(id !== "lpc_jules");
    }
  },
);

it("keeps Arne’s turquoise visor behind him and his streaked beard below the jaw", () => {
  const { head } = dress(new Group(), "lpc_arne");
  const g = baked(head),
    pos = g.getAttribute("position"),
    colors = g.getAttribute("color");
  let visor = 0,
    streaks = 0;
  const color = new Color();
  for (let i = 0; i < pos.count; i++) {
    const c = color.fromBufferAttribute(colors, i).getHex();
    if (c === 0x00aabd && pos.getX(i) < -0.81 && pos.getY(i) > 0.08) visor++;
    if (c === 0xa5998b && pos.getY(i) < -0.54) streaks++;
  }
  expect(visor).toBeGreaterThan(0);
  expect(streaks).toBeGreaterThan(0);
  expect(new Box3().setFromObject(head, true).max.x).toBeLessThan(0.59);
});
it("places Jules’ two hair knots above the crown, on opposite sides", () => {
  const { head } = dress(new Group(), "lpc_jules");
  const pos = baked(head).getAttribute("position");
  const high = new Set<number>();
  for (let i = 0; i < pos.count; i++)
    if (pos.getY(i) > 0.58 && Math.abs(pos.getZ(i)) > 0.32)
      high.add(Math.sign(pos.getZ(i)));
  expect(high).toEqual(new Set([-1, 1]));
});
