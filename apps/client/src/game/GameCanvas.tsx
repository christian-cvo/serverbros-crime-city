import { useEffect, useRef } from "react";
import { getGameRoom } from "../network/colyseusClient";
import { openDisplay } from "./graphics";
import { mount } from "./play";
export function GameCanvas() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const room = getGameRoom();
    const host = ref.current;
    if (!host || !room) return;
    const controller = new AbortController();
    let unmount: (() => void) | undefined;
    void openDisplay(undefined, controller.signal)
      .then((display) => {
        if (controller.signal.aborted) return display.dispose();
        try {
          if (!room.connection.isOpen) throw new Error("Room closed");
          unmount = mount(host, display, room);
        } catch (error) {
          display.dispose();
          throw error;
        }
      })
      .catch(() => {
        if (!controller.signal.aborted)
          host.textContent =
            "Verbindung oder 3D-Grafik nicht verfügbar. Bitte Seite neu laden.";
      });
    return () => {
      controller.abort();
      unmount?.();
    };
  }, []);
  return <div ref={ref} />;
}
