import { expect, it } from "vitest";
import { existsSync } from "node:fs";
import { arenaSkin, guestSkin } from "../src/characters";
import { ShoutDeck, shouts, shoutCooldown, shoutUrl } from "../src/shouts";
it("limits each speaker, avoids repeats, and releases their slot on leave", () => {
  const deck = new ShoutDeck();
  let event = deck.pick("a", 0)!;
  expect(deck.pick("a", shoutCooldown - 1)).toBeUndefined();
  expect(deck.pick("b", 1)?.speaker).toBe("b");
  for (let i = 1; i <= 100; i++) {
    const next = deck.pick("a", i * shoutCooldown)!;
    expect(next.clip).not.toBe(event.clip);
    expect(shouts[next.clip]).toBeTruthy();
    event = next;
  }
  deck.leave("a");
  expect(deck.pick("a", 1)?.speaker).toBe("a");
});

it("exhausts each speaker's independent character and radio bag before repeating", () => {
  const deck = new ShoutDeck();
  for (const [radio, count] of [
    [false, 105],
    [true, 5],
  ] as const) {
    const id = String(radio);
    let last = -1,
      now = 0;
    for (let turn = 0; turn < 3; turn++) {
      const played = new Set<number>();
      for (let i = 0; i < count; i++) {
        const cue = deck.pick(id, now, radio)!;
        expect(!!cue.radio).toBe(radio);
        expect(cue.clip).not.toBe(last);
        expect(deck.pick(id, now + 1, !radio)).toBeUndefined();
        last = cue.clip;
        played.add(cue.clip);
        now += shoutCooldown;
      }
      expect(played.size).toBe(count);
    }
  }
});
it("ships separate voices for every caption plus the five guest radio recordings", () => {
  expect(shouts.length).toBe(105);
  expect(new Set(shouts).size).toBe(shouts.length);
  const shipped = new Set<string>();
  for (const [clip] of shouts.entries()) {
    for (const name of ["rocco", "milo", "vera", "nova", "radio"]) {
      const url = shoutUrl(`lpc_${name}`, {
        speaker: "p",
        clip,
        radio: name === "radio" ? true : undefined,
      });
      if (name === "radio" && clip >= 5) {
        expect(url).toBeUndefined();
        continue;
      }
      expect(url).toBe(
        `/assets/shouts/${name === "radio" ? "" : name + "/"}${clip + 1}.mp3`,
      );
      expect(
        existsSync(
          new URL("../../../apps/client/public" + url, import.meta.url),
        ),
        url,
      ).toBe(true);
      shipped.add(url!);
    }
  }
  expect(shipped.size).toBe(425);
  for (const clip of [-1, 0.5, NaN, 105])
    expect(shoutUrl("lpc_milo", { clip, speaker: "p" })).toBeUndefined();
  expect(shoutUrl("../../unknown", { clip: 0, speaker: "p" })).toBe(
    "/assets/shouts/milo/1.mp3",
  );
});

it("gives guests distinct available characters and matches legacy portraits", () => {
  const actors: string[] = [];
  for (let i = 0; i < 4; i++) actors.push(guestSkin(actors));
  expect(new Set(actors).size).toBe(4);
  const [vacancy] = actors.splice(1, 1);
  expect(guestSkin(actors)).toBe(vacancy);
  expect(arenaSkin("default")).toBe("lpc_vera");
  expect(arenaSkin("shirt_3")).toBe("lpc_milo");
  for (const skin of actors) expect(arenaSkin(skin)).toBe(skin);
});
