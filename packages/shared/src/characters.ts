import { z } from "zod";

// Both the order and the size of this list are part of the save format.
const legacyCast = [
  { id: "lpc_rocco", label: "Rocco", charId: "rocco" },
  { id: "lpc_vera", label: "Vera", charId: "vera" },
  { id: "lpc_milo", label: "Milo", charId: "milo" },
  { id: "lpc_nova", label: "Nova", charId: "nova" },
] as const;
// IDs are models; charId selects a voice bank, not a second model ID.
const chris = { id: "lpc_chris", label: "Chris", charId: "rocco" } as const;
const arne = { id: "lpc_arne", label: "Arne", charId: "milo" } as const;
const jules = { id: "lpc_jules", label: "Jules", charId: "vera" } as const;
export const cast = [...legacyCast, chris, arne, jules] as const;
// One allowlist and one stage order for the start screen, lobby and rooms.
// Rocco and Milo can still appear in saved games, but not as new picks.
const [, vera, , nova] = legacyCast;
export const selectable = [vera, chris, nova, arne, jules] as const;
export type SelectableSkin = (typeof selectable)[number]["id"];
export type ArenaSkin = (typeof cast)[number]["id"];
export function characterFor(id?: string) {
  if (!id) return legacyCast[0];
  const match = cast.find((c) => c.id === id);
  if (match) return match;
  let hash = 0;
  for (let i = 0; i < id.length; i++)
    hash = (hash * 31 + id.charCodeAt(i)) >>> 0;
  return legacyCast[hash % legacyCast.length];
}
export function arenaSkin(id?: string): ArenaSkin {
  return characterFor(id).id;
}
// Auto-join also stays within the new crew. Fill vacancies first.
export function guestSkin(used: string[]): SelectableSkin {
  const counts = selectable.map(
    ({ id }) => used.filter((s) => s === id).length,
  );
  return selectable[counts.indexOf(Math.min(...counts))].id;
}

const guestOptions = z.object({ guestSkin: z.string() });

// Explicit guest choices must match exactly; never apply the save-game fallback.
export function selectGuest(options: unknown, usedNames: readonly string[]) {
  const parsed = guestOptions.safeParse(options);
  if (!parsed.success) return;
  const pick = selectable.find((c) => c.id === parsed.data.guestSkin);
  if (!pick) return;
  let name: string = pick.label;
  for (let n = 2; usedNames.includes(name); n++) name = `${pick.label} ${n}`;
  return { skin: pick.id, name };
}
