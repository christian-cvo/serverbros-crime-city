import { characterFor } from "./characters.js";
// Only fixed game cues cross the wire; no player text or audio uploads.
const radioLines = [
  "Du Gurke!",
  "Was für ein Saftladen!",
  "Du Kackbratze!",
  "Du hast doch keine Chance!",
  "Versuch es doch noch mal!",
] as const;
export const shouts = [
  ...radioLines,
  "Armleuchter!",
  "Banause!",
  "Botokude!",
  "Ekelpaket!",
  "Erbsenzähler!",
  "Faselhans!",
  "Fatzke!",
  "Flegel!",
  "Furzklemmer!",
  "Galgenvogel!",
  "Gernegroß!",
  "Griesgram!",
  "Grobian!",
  "Halsabschneider!",
  "Halunke!",
  "Hanswurst!",
  "Hofschranze!",
  "Hundsfott!",
  "Kanaille!",
  "Knalltüte!",
  "Knasterbart!",
  "Korinthenkacker!",
  "Krakeeler!",
  "Kurpfuscher!",
  "Lackaffe!",
  "Lump!",
  "Maulheld!",
  "Mistvieh!",
  "Naseweis!",
  "Quacksalber!",
  "Raffzahn!",
  "Rosstäuscher!",
  "Rotzlöffel!",
  "Schandbube!",
  "Schandkerl!",
  "Scharlatan!",
  "Schelm!",
  "Scheusal!",
  "Schlaumeier!",
  "Schmalhans!",
  "Schnorrer!",
  "Schuft!",
  "Schurke!",
  "Schwadroneur!",
  "Schweinepriester!",
  "Speichellecker!",
  "Taugenichts!",
  "Tratschtante!",
  "Trunkenbold!",
  "Unhold!",
  "Vogelscheuche!",
  "Waschweib!",
  "Wüstling!",
  "Zimperliese!",
  "Bananenbieger!",
  "Blockflötengesicht!",
  "Blödmannsgehilfenanwärter!",
  "bucklige Brotspinne!",
  "Denkzwerg!",
  "Evolutionsbremse!",
  "Fratzengulasch!",
  "Gehwegpanzer!",
  "Gesäßvioline!",
  "Gesichtsbaustelle!",
  "Gevatter Sockenschuß!",
  "Hirnstromsparer!",
  "Hosentaschen-Godzilla!",
  "Innentaschenbügler!",
  "Karussellbremser!",
  "Kilonär!",
  "Knödelwascher!",
  "Landwal!",
  "Minirambo!",
  "Minuschecker!",
  "mobiles Hindernis!",
  "Netzhautpeitsche!",
  "Planetengeburt!",
  "Prallus Maximus!",
  "Softeisbieger!",
  "Specklawine!",
  "Spiegeltöter!",
  "Streuwagenhinterherfahrer!",
  "Teletubby-Zurückwinker!",
  "Zehenzwischenraumabtrockner!",
  "zuckender Kleiderständer!",
  "Denkmuskelathlet im Ruhestand!",
  "Flötenwilli im Ein-Mann-Orchester!",
  "Geistesblitzableiter!",
  "geistige Minimalkonfiguration!",
  "Goldgräber im Buddelkasten!",
  "Großhirnkastrat!",
  "Halbdenker im Vierteltakt!",
  "humanoide Minimalkonfiguration!",
  "Intelligenzallergiker!",
  "Intelligenzvakuum!",
  "Mentalpygmäe!",
  "Minimalcerebralist!",
  "parasitäre Nebenexistenz!",
  "Schnellspanner von der Firma Langsam!",
  "Vollastronaut auf dem Flug ins Nichts!",
] as const;
export type Shout = { speaker: string; clip: number; radio?: true };
export const shoutCooldown = 5000;

// Derive the voice from the authoritative actor, never use a skin as a path.
export function shoutUrl(skin: string, { clip, radio }: Shout) {
  if (!Number.isInteger(clip) || clip < 0 || clip >= shouts.length) return;
  const base = "/assets/shouts/";
  if (radio)
    return clip < radioLines.length ? `${base}${clip + 1}.mp3` : undefined;
  const bank = characterFor(skin).charId;
  return `${base}${bank}/${clip + 1}.mp3`;
}

class Bag {
  private remaining: number[] = [];
  private last = -1;
  constructor(private readonly count: number) {}
  draw() {
    // At refill put the previous cue last and exclude only it on the first draw.
    let choices = this.remaining.length;
    if (!choices) {
      for (let n = 0; n < this.count; n++)
        if (n !== this.last) this.remaining.push(n);
      choices = this.remaining.length;
      if (this.last !== -1) this.remaining.push(this.last);
    }
    const i = Math.floor(Math.random() * choices);
    this.last = this.remaining[i];
    this.remaining[i] = this.remaining[this.remaining.length - 1];
    this.remaining.pop();
    return this.last;
  }
}
export class ShoutDeck {
  private recent = new Map<
    string,
    { time: number; character: Bag; radio: Bag }
  >();
  pick(speaker: string, now: number, radio = false): Shout | undefined {
    let deck = this.recent.get(speaker);
    if (deck && now - deck.time < shoutCooldown) return;
    if (!deck) {
      deck = {
        time: now,
        character: new Bag(shouts.length),
        radio: new Bag(radioLines.length),
      };
      this.recent.set(speaker, deck);
    }
    deck.time = now;
    return radio
      ? { speaker, clip: deck.radio.draw(), radio: true }
      : { speaker, clip: deck.character.draw() };
  }
  leave(id: string) {
    this.recent.delete(id);
  }
}
