const preference = "scc.volume";
const initial = 30;
function savedLevel() {
  try {
    const text = localStorage.getItem(preference);
    if (text && /^\d{1,3}$/.test(text) && Number(text) <= 100)
      return Number(text);
  } catch {
    /* Private browsing/file origins may not expose storage. */
  }
  return initial;
}

// Native range input: one master fader for the local audio graph, not room state.
export function volumeControl(
  host: HTMLElement,
  signal: AbortSignal,
  apply: (gain: number) => void,
) {
  const bar = document.createElement("div"),
    speaker = document.createElement("button"),
    slider = document.createElement("input"),
    value = document.createElement("output");
  bar.style.cssText =
    "position:fixed;left:16px;top:66px;z-index:101;width:207px;height:36px;border-radius:10px;display:flex;align-items:center;gap:7px;box-sizing:border-box;padding:0 12px 0 6px;background:#0d162aee;color:#fff4db;box-shadow:0 2px 6px #16102621;font:800 13px system-ui;font-variant-numeric:tabular-nums;user-select:none";
  speaker.type = "button";
  speaker.style.cssText =
    "display:grid;place-items:center;cursor:pointer;height:30px;width:30px;padding:0;background:transparent;border:none;border-radius:7px;color:#62eff4";
  slider.type = "range";
  slider.min = "0";
  slider.max = "100";
  slider.step = "1";
  slider.setAttribute("aria-label", "Spiellautstärke");
  slider.title = "Spiellautstärke · M für Stumm · Alt+M zum Regeln";
  slider.style.cssText =
    "margin:0;padding:0;width:105px;height:26px;cursor:pointer;accent-color:#54deed;border:0;background:transparent;touch-action:none";
  value.style.cssText = "width:40px;text-align:right";
  bar.append(speaker, slider, value);
  host.append(bar);
  let level = savedLevel(),
    previous = level || initial;
  function show() {
    const label = level ? "Stummschalten (M)" : "Ton an (M)";
    slider.value = String(level);
    slider.setAttribute("aria-valuetext", level + " Prozent");
    value.value = level + " %";
    speaker.title = label;
    speaker.setAttribute("aria-label", label);
    speaker.innerHTML = `<svg width="19" height="19" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M2 9h4l6-5v16l-6-5H2z"/><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" d="${level ? "M15 9q3 3 0 6 M18 6q6 6 0 12" : "M16 9l6 6m0-6-6 6"}"/></svg>`;
    apply(level / 100);
  }
  function set(next: number) {
    level = next;
    if (level) previous = level;
    show();
    try {
      localStorage.setItem(preference, String(level));
    } catch {
      /* Still works for this session. */
    }
  }
  function toggle() {
    set(level ? 0 : previous);
  }
  // Return keyboard control to the game after pointer use (Space = drift).
  // Keyboard activation (detail === 0) keeps focus for fine adjustments.
  bar.addEventListener(
    "click",
    (e) => {
      if (e.detail && bar.contains(document.activeElement))
        (document.activeElement as HTMLElement).blur();
    },
    { signal },
  );
  speaker.addEventListener("click", toggle, { signal });
  slider.addEventListener("input", () => set(slider.valueAsNumber), { signal });
  bar.addEventListener(
    "keydown",
    (e) => {
      // Do not roll, open the scoreboard or reset the camera while editing.
      if (e.code === "Escape") {
        e.stopPropagation();
        (e.target as HTMLElement).blur();
      }
      if (
        ["Tab", "Space", "Home", "End", "Enter", "PageUp", "PageDown"].includes(
          e.code,
        ) ||
        e.code.startsWith("Arrow")
      )
        e.stopPropagation();
    },
    { signal },
  );
  signal.addEventListener("abort", () => bar.remove(), { once: true });
  show();
  return {
    toggle,
    focus: () => slider.focus(),
    visible: (on: boolean) => {
      bar.style.display = on ? "flex" : "none";
    },
    blur: () => {
      if (bar.contains(document.activeElement))
        (document.activeElement as HTMLElement).blur();
    },
  };
}
