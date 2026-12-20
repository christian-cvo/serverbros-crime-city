import { createHash } from "node:crypto";
import { it, expect } from "vitest";
import * as T from "three";
import {
  Arena,
  arenaSkin,
  cast,
  guestSkin,
  selectGuest,
  selectable,
  shoutUrl,
} from "@serverbros/shared";
import { modelFor, CHARACTER_MODELS } from "../src/ui/AuthShell";
import { avatar } from "../src/game/block";

// Compare actual rendered models, not just identifiers in frame metadata.
function fingerprint(skin: string) {
  const { g } = avatar(skin);
  const h = createHash("sha256");
  let meshes = 0;
  g.traverse((m) => {
    if (!(m instanceof T.Mesh)) return;
    meshes++;
    for (const k of ["position", "color"]) {
      const a = m.geometry.getAttribute(k).array;
      h.update(new Uint8Array(a.buffer, a.byteOffset, a.byteLength));
    }
  });
  expect(meshes).toBeGreaterThan(1);
  return h.digest("hex");
}

it("uses the same model for self and observers, including after respawn", () => {
  const arena = new Arena();
  const player = arena.join("A", "One"),
    observer = arena.join("B", "Two");
  const bodies = new Set<string>();
  for (const c of cast) {
    player.skin = c.id;
    const expected = fingerprint(c.id);
    bodies.add(expected);
    for (const respawn of [false, true]) {
      if (respawn) arena.spawn(player);
      Object.assign(player, { x: -3, z: 0 });
      Object.assign(observer, { x: 3, z: 0 });
      for (const viewer of [player, observer]) {
        const remote = arena
          .view(viewer.id)
          .players.find((p) => p.id === player.id)!;
        expect(remote.skin).toBe(c.id);
        expect(fingerprint(remote.skin)).toBe(expected);
      }
    }
  }
  expect(bodies.size).toBe(cast.length);
});

it("keeps existing saves matched to the chosen portrait, outfit and voice", () => {
  const legacy = {
    default: "lpc_vera",
    char_female_b: "lpc_rocco",
    skin_1: "lpc_nova",
    skin_2: "lpc_rocco",
    skin_dark: "lpc_rocco",
    skin_tan: "lpc_nova",
    urban_gold: "lpc_vera",
    urban_violet: "lpc_rocco",
  };
  for (const [input, id] of [
    ...Object.entries(legacy),
    ...cast.map((c) => [c.id, c.id]),
  ]) {
    expect(modelFor(input).id).toBe(id);
    expect(arenaSkin(input)).toBe(id);
    expect(avatar(input).skin).toBe(id);
    expect(shoutUrl(input, { speaker: "A", clip: 0 })).toBe(
      `/assets/shouts/${modelFor(input).charId}/1.mp3`,
    );
  }
});

it("offers only the same five outfits at both entry points", () => {
  expect(CHARACTER_MODELS.map((m) => m.id)).toEqual(
    selectable.map((c) => c.id),
  );
  for (const { id, label } of selectable) {
    const choice = selectGuest({ guestSkin: id }, [label]);
    expect(choice).toEqual({ skin: id, name: `${label} 2` });
    expect(avatar(choice!.skin).skin).toBe(id);
    expect(modelFor(choice!.skin).label).toBe(label);
  }
});

it("fills the gap when an automatic guest leaves instead of reassigning the other outfits", () => {
  const occupied = selectable.map((c) => c.id);
  for (const id of occupied)
    expect(guestSkin(occupied.filter((x) => x !== id))).toBe(id);
});
