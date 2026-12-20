import type * as T from "three";
import type { Display } from "./graphics";
import { FrameRate } from "./frameRate";

/** The HUD stays at CSS resolution even when the 3D buffer or API changes. */
export function createViewport(
  host: HTMLElement,
  display: Display,
  signal: AbortSignal,
  bindCanvas: (canvas: HTMLCanvasElement) => void,
  stop: () => void,
  sample?: (now: number) => void,
) {
  let canvas = display.canvas;
  const overlay = document.createElement("canvas");
  host.replaceChildren(canvas, overlay);
  for (const el of [canvas, overlay])
    el.style.cssText =
      "position:fixed;inset:0;width:100%;height:100%;z-index:100;cursor:crosshair;touch-action:none";
  overlay.style.pointerEvents = "none";
  const ctx = overlay.getContext("2d")!;
  bindCanvas(canvas);
  const meter = new FrameRate();
  let showFps = true;
  try {
    showFps = localStorage.getItem("scc.fps") !== "off";
  } catch {
    /* Storage is optional. */
  }
  document.addEventListener(
    "visibilitychange",
    () => {
      meter.reset();
      display.quality.reset();
    },
    {
      signal,
    },
  );
  function handleFpsKey(e: KeyboardEvent) {
    if (
      e.code === "F3" &&
      !e.ctrlKey &&
      !e.altKey &&
      !e.metaKey &&
      !e.shiftKey
    ) {
      e.preventDefault();
      if (!e.repeat) {
        showFps = !showFps;
        try {
          localStorage.setItem("scc.fps", showFps ? "on" : "off");
        } catch {
          /* Keep the toggle usable without storage. */
        }
      }
      return true;
    }
    return false;
  }
  function tag(
    x: number,
    y: number,
    text: string,
    color = "white",
    size = 15,
    maxWidth?: number,
  ) {
    ctx.fillStyle = color;
    ctx.font = `900 ${size}px system-ui`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineWidth = 4;
    ctx.strokeStyle = "#131326";
    ctx.strokeText(text, x, y, maxWidth);
    ctx.fillText(text, x, y, maxWidth);
  }
  function panel(x: number, y: number, w: number, h: number) {
    ctx.fillStyle = "#10172bef";
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 10);
    ctx.fill();
  }
  function score(streak: number, kills: number) {
    const W = overlay.width,
      cyan = "#50e2fb",
      yellow = "#ffd159";
    const scoreWidth = Math.min(189, Math.max(72, W - 247)),
      scoreX = W - 16 - scoreWidth / 2,
      compact = scoreWidth < 175;
    panel(W - 16 - scoreWidth, 16, scoreWidth, showFps ? 66 : 43);
    tag(
      scoreX,
      showFps ? 30 : 38,
      compact
        ? `S${streak} · K${kills}`
        : `Serie ${streak}    ${kills} ${kills === 1 ? "KILL" : "KILLS"}`,
      yellow,
      compact ? 12 : 15,
    );
    if (showFps) {
      const tint = !meter.duration
        ? cyan
        : meter.fps >= 55
          ? "#9affaf"
          : meter.fps >= 30
            ? yellow
            : "#ff8979";
      const detail = !compact && meter.duration;
      tag(detail ? scoreX - 52 : scoreX, 50, meter.label, tint, 13);
      if (detail) tag(scoreX + 35, 50, meter.duration, "#c8d6ed", 12, 98);
      tag(
        scoreX,
        68,
        compact
          ? display.backend
          : `${display.backend} · ${canvas.width}×${canvas.height}`,
        cyan,
        11,
        scoreWidth - 8,
      );
    }
  }
  function begin() {
    const w = Math.max(1, innerWidth),
      h = Math.max(1, innerHeight);
    if (overlay.width !== w || overlay.height !== h) {
      overlay.width = w;
      overlay.height = h;
      display.quality.reset();
    }
    ctx.clearRect(0, 0, w, h);
  }
  function present(
    now: number,
    world: T.Scene,
    camera: T.OrthographicCamera,
    sun: T.DirectionalLight,
  ) {
    display.render(world, camera, sun, overlay.width, overlay.height);
    if (canvas !== display.canvas) {
      const next = display.canvas;
      next.style.cssText = canvas.style.cssText;
      canvas.replaceWith(next);
      canvas = next;
      stop();
      bindCanvas(canvas);
      meter.reset();
    }
    if (!document.hidden) {
      meter.rendered(now);
      if (sample) sample(now);
      else display.quality.rendered(now);
    }
  }
  return {
    ctx,
    begin,
    present,
    handleFpsKey,
    panel,
    tag,
    score,
    get canvas() {
      return canvas;
    },
  };
}
