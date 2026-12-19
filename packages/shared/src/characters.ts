// Order is part of the save format: the portrait picker has always resolved
// legacy appearance IDs with this hash. Never select a model by viewer/seat.
export const cast = [
  { id: "lpc_rocco", label: "Rocco", charId: "rocco" },
  { id: "lpc_vera", label: "Vera", charId: "vera" },
  { id: "lpc_milo", label: "Milo", charId: "milo" },
  { id: "lpc_nova", label: "Nova", charId: "nova" },
] as const;
export type ArenaSkin = (typeof cast)[number]["id"];
export function characterFor(id?: string) {
  if (!id) return cast[0];
  const match = cast.find((c) => c.id === id);
  if (match) return match;
  let hash = 0;
  for (let i = 0; i < id.length; i++)
    hash = (hash * 31 + id.charCodeAt(i)) >>> 0;
  return cast[hash % cast.length];
}
export function arenaSkin(id?: string): ArenaSkin {
  return characterFor(id).id;
}
// Prefer a free model even if a guest leaves the middle of a room.
export function guestSkin(used: string[]): ArenaSkin {
  const counts = cast.map(({ id }) => used.filter((s) => s === id).length);
  return cast[counts.indexOf(Math.min(...counts))].id;
}
