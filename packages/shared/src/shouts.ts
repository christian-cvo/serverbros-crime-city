// Only fixed game cues cross the wire; no player text or audio uploads.
export const shouts = [
  "Du Gurke!",
  "Was für ein Saftladen!",
  "Du Kackbratze!",
  "Du hast doch keine Chance!",
  "Versuch es doch noch mal!",
] as const;
export type Shout = { speaker: string; clip: number };
export const shoutCooldown = 5000;
export class ShoutDeck {
  private recent = new Map<string, { time: number; clip: number }>();
  pick(speaker: string, now: number): Shout | undefined {
    const prev = this.recent.get(speaker);
    if (prev && now - prev.time < shoutCooldown) return;
    let clip = Math.floor(Math.random() * (shouts.length - (prev ? 1 : 0)));
    if (prev && clip >= prev.clip) clip++;
    this.recent.set(speaker, { time: now, clip });
    return { speaker, clip };
  }
  leave(id: string) {
    this.recent.delete(id);
  }
}
