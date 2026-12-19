import { expect, it } from "vitest";
import { ShoutDeck, shouts, shoutCooldown } from "../src/shouts";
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
