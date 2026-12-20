import { useEffect, useRef } from "react";
import { getGameRoom } from "../network/colyseusClient";
import { startSession } from "./play";
export function GameCanvas() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const room = getGameRoom();
    const host = ref.current;
    if (!host || !room) return;
    const controller = new AbortController();
    void startSession(host, { kind: "account", room }, controller.signal).catch(
      () => {
        if (!controller.signal.aborted)
          host.textContent =
            "Verbindung oder 3D-Grafik nicht verfügbar. Bitte Seite neu laden.";
      },
    );
    return () => controller.abort();
  }, []);
  return <div ref={ref} />;
}
