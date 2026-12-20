// Client Entry Point

import React from "react";
import { createRoot } from "react-dom/client";
import { useGameStore } from "./stores/gameStore";
import { CrewStart } from "./ui/CrewStart";
import "@fontsource/anton/400.css";
import "@fontsource/barlow-condensed/400.css";
import "@fontsource/barlow-condensed/600.css";
import "@fontsource/barlow-semi-condensed/400.css";
import "@fontsource/barlow-semi-condensed/600.css";
import "./styles/main.css";
import "./styles/auth.css";

const container = document.getElementById("root");
if (!container) {
  throw new Error("Root element not found");
}

// expose the store for tooling and in-browser diagnosis
Object.assign(window, { __store: useGameStore });

const query = new URLSearchParams(location.search);
if (query.has("benchmark")) {
  import("./game/benchmark")
    .then(({ compare }) => compare(container))
    .catch(() => {
      container.textContent =
        "Grafikvergleich nicht verfügbar. Bitte Seite neu laden.";
    });
} else if (query.has("gast") || query.has("training")) {
  import("./game/play")
    .then(({ startSession }) =>
      startSession(container, {
        kind: query.has("training") ? "training" : "guest",
      }),
    )
    .catch(() => {
      container.textContent =
        "Verbindung oder 3D-Grafik nicht verfügbar. Bitte Seite neu laden.";
    });
} else {
  const root = createRoot(container);
  // Account restoration is opt-in. The normal entry never opens a lobby.
  if (query.has("konto")) {
    void import("./App").then(({ App }) => {
      root.render(
        <React.StrictMode>
          <App />
        </React.StrictMode>,
      );
    });
  } else {
    root.render(
      <React.StrictMode>
        <CrewStart />
      </React.StrictMode>,
    );
  }
}
