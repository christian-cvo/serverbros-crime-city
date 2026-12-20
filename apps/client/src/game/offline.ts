import { mount } from "./play";
import { openDisplay } from "./graphics";
void openDisplay()
  .then((display) => mount(document.body, display))
  .catch(() => {
    document.body.textContent = "3D-Grafik nicht verfügbar.";
  });
