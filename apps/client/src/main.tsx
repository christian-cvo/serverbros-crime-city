// Client Entry Point

import React from "react";
import { createRoot } from "react-dom/client";
import { useGameStore } from "./stores/gameStore";
import { App } from "./App";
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
(window as any).__store = useGameStore;

const query = new URLSearchParams(location.search);
if (query.has("gast") || query.has("training")) {
  import("./game/play")
    .then(({ start }) => start(container, query.has("training")))
    .catch(() => {
      container.textContent =
        "Verbindung oder WebGL 2 nicht verfügbar. Bitte Seite neu laden.";
    });
} else {
  const root = createRoot(container);
  root.render(
    <React.StrictMode>
      <App />
    </React.StrictMode>,
  );
}
