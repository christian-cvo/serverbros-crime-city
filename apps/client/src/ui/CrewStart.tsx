import { useEffect, useRef, useState, type CSSProperties } from "react";
import {
  characterFor,
  selectable as lineup,
  type SelectableSkin,
} from "@serverbros/shared";
import "../styles/crew.css";

const colors = {
  lpc_vera: "#ff9654",
  lpc_chris: "#ffda54",
  lpc_nova: "#44efff",
  lpc_arne: "#53ffce",
  lpc_jules: "#ff73b2",
} satisfies Record<SelectableSkin, string>;

export function CrewStart() {
  const stage = useRef<HTMLDivElement>(null);
  const joining = useRef<AbortController>();
  const release = useRef<() => void>();
  const [picked, setPicked] = useState<SelectableSkin>();
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(
    () => () => {
      joining.current?.abort();
      release.current?.();
    },
    [],
  );

  async function enter(skin: SelectableSkin) {
    // The ref closes the gap before React can disable the buttons on a double tap.
    if (joining.current || release.current) return;
    const request = new AbortController();
    joining.current = request;
    setPicked(skin);
    setFailed(false);
    const retry = () => {
      if (joining.current !== request || !stage.current) return;
      joining.current = undefined;
      setPicked(undefined);
      setFailed(true);
    };
    const timeout = setTimeout(() => {
      request.abort();
      retry();
    }, 15000);
    try {
      const { startSession } = await import("../game/play");
      if (request.signal.aborted || !stage.current) return;
      release.current = await startSession(
        stage.current,
        { kind: "guest", skin },
        request.signal,
      );
      setPlaying(true);
    } catch {
      retry();
    } finally {
      clearTimeout(timeout);
    }
  }

  return (
    <>
      <div ref={stage} />
      {!playing && (
        <main className="crew-start" aria-labelledby="crew-brand">
          <div className="crew-afterglow" aria-hidden="true" />
          <h1 id="crew-brand">
            <img
              alt="Serverbro Crime City"
              src="/assets/crew/logo.webp"
              draggable={false}
            />
          </h1>
          <div
            className="crew-lineup"
            role="group"
            aria-label="Charakter wählen"
            aria-busy={!!picked}
          >
            {lineup.map(({ id, label }, i) => (
              <button
                key={id}
                type="button"
                disabled={!!picked}
                className={"crew-pick" + (picked === id ? " is-joining" : "")}
                style={
                  {
                    "--accent": colors[id],
                    "--stagger": `${-i * 0.53}s`,
                  } as CSSProperties
                }
                onClick={() => void enter(id)}
              >
                <span className="crew-figure" aria-hidden="true">
                  <img
                    src={`/assets/crew/${id.slice(4)}.webp`}
                    alt=""
                    draggable={false}
                  />
                </span>
                <span className="crew-tag">{label}</span>
              </button>
            ))}
          </div>
          <div className="crew-prompt">
            {failed ? (
              <span role="alert">
                Start fehlgeschlagen. Verbindung und 3D-Grafik prüfen, dann
                erneut wählen.
              </span>
            ) : (
              <span role="status">
                {picked
                  ? `${characterFor(picked).label} zieht los …`
                  : "Charakter wählen & losspielen"}
              </span>
            )}
          </div>
        </main>
      )}
    </>
  );
}
