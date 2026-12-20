import { startSession } from "./play";

void startSession(document.body, { kind: "training" }).catch(() => {
  document.body.textContent = "3D-Grafik nicht verfügbar.";
});
