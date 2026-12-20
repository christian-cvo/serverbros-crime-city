import { expect, it } from "vitest";
import {
  arenaSkin,
  cast,
  guestSkin,
  selectable,
  selectGuest,
} from "../src/characters";
import { shoutUrl } from "../src/shouts";

const choices = [
  ["lpc_rocco", "Rocco", "rocco"],
  ["lpc_vera", "Vera", "vera"],
  ["lpc_milo", "Milo", "milo"],
  ["lpc_nova", "Nova", "nova"],
  ["lpc_chris", "Chris", "rocco"],
  ["lpc_arne", "Arne", "milo"],
  ["lpc_jules", "Jules", "vera"],
] as const;

it("keeps the original cast first and resolves legacy and new skins and voice banks", () => {
  expect(cast.map((c) => [c.id, c.label, c.charId])).toEqual(choices);
  const cue = { speaker: "guest", clip: 0 };
  for (const [skin, , bank] of choices) {
    expect(arenaSkin(skin)).toBe(skin);
    expect(shoutUrl(skin, cue)).toBe(`/assets/shouts/${bank}/1.mp3`);
    expect(shoutUrl(skin, { ...cue, radio: true })).toBe(
      "/assets/shouts/1.mp3",
    );
  }
});

it("keeps legacy save hashes on the original four even when the cast grows", () => {
  expect(arenaSkin()).toBe("lpc_rocco");
  expect(arenaSkin("")).toBe("lpc_rocco");
  expect(arenaSkin("urban_violet")).toBe("lpc_rocco");
  expect(arenaSkin("urban_gold")).toBe("lpc_vera");
  expect(arenaSkin("shirt_7")).toBe("lpc_milo");
  expect(arenaSkin("skin_1")).toBe("lpc_nova");
});

const lineup = ["lpc_vera", "lpc_chris", "lpc_nova", "lpc_arne", "lpc_jules"];
it("only offers the five pictured characters, in formation order", () => {
  expect(selectable.map((c) => c.id)).toEqual(lineup);
  expect(selectable.map((c) => c.label)).toEqual([
    "Vera",
    "Chris",
    "Nova",
    "Arne",
    "Jules",
  ]);
});

it("uses the same five for automatic guests and fills vacancies", () => {
  const used: string[] = [];
  for (const expected of [...lineup, ...lineup]) {
    const next = guestSkin(used);
    expect(next).toBe(expected);
    used.push(next);
  }
  used.splice(2, 1);
  expect(guestSkin(used)).toBe("lpc_nova");
});

it("derives only skin and name from the selected ID, ignoring client claims", () => {
  for (const { id: guestSkin, label: name } of selectable) {
    const options = { guestSkin, name: "Custom", role: "admin", userId: "X" };
    expect(selectGuest(options, [])).toEqual({ skin: guestSkin, name });
  }
});

it("assigns the first free name in this room without changing the skin", () => {
  const options = { guestSkin: "lpc_chris" };
  const taken = ["Chris", "Arne"];
  expect(selectGuest(options, taken)).toEqual({
    skin: "lpc_chris",
    name: "Chris 2",
  });
  taken.push("Chris 2", "Chris 3");
  expect(selectGuest(options, taken)?.name).toBe("Chris 4");
  taken.splice(2, 1);
  expect(selectGuest(options, taken)?.name).toBe("Chris 2");
  expect(selectGuest(options, [])?.name).toBe("Chris");
});

it("never hashes or coerces invalid explicit guest choices into a valid skin", () => {
  for (const guestSkin of [
    undefined,
    null,
    false,
    1,
    ["lpc_milo"],
    { id: "lpc_milo" },
    "",
    "default",
    "skin_1",
    "Milo",
    "lpc_Milo",
    "lpc_milo ",
    "lpc_milo",
    "lpc_rocco",
    "lpc_dennis",
    "lpc_marcel",
    "lpc_zombie",
  ]) {
    expect(selectGuest({ guestSkin }, [])).toBeUndefined();
  }
});
