import { createRoot } from "react-dom/client";
import { openDisplay } from "./graphics";
import { mount } from "./scene";
import "../styles/benchmark.css";

const backends = ["WebGL 2", "WebGPU"] as const;
type Backend = (typeof backends)[number];
interface Score {
  ms: number;
  software: boolean;
}

// Wall-clock intervals between presented game frames, not GPU-only timings.
// Never count a GL fallback as a WebGPU result.
async function measure(
  stage: HTMLElement,
  backend: Backend,
  signal: AbortSignal,
  checkSize: (size: string) => boolean,
  measuring: () => void,
) {
  const display = await openDisplay(
    backend === "WebGPU" ? "webgpu" : "webgl",
    signal,
  );
  let unmount: (() => void) | undefined;
  try {
    signal.throwIfAborted();
    if (display.backend !== backend) return;
    return await new Promise<Score | undefined>((resolve) => {
      let warm: number | undefined,
        warmFrames = 0,
        start: number | undefined,
        frames = 0;
      signal.addEventListener("abort", () => resolve(undefined), {
        once: true,
      });
      unmount = mount(stage, display, {
        sample(now) {
          if (display.backend !== backend) return resolve(undefined);
          const { width, height } = display.canvas;
          if (!checkSize(`${width} × ${height}`)) return resolve(undefined);
          warm ??= now;
          if (++warmFrames < 8 || now - warm < 2000) return;
          if (start === undefined) {
            start = now;
            measuring();
            return;
          }
          frames++;
          if (now - start >= 5000)
            resolve({ ms: (now - start) / frames, software: display.software });
        },
      });
    });
  } finally {
    unmount?.();
    display.dispose();
  }
}

export async function compare(host: HTMLElement) {
  const stage = document.createElement("div"),
    ui = document.createElement("div");
  stage.inert = true;
  host.replaceChildren(stage, ui);
  const root = createRoot(ui),
    controller = new AbortController(),
    { signal } = controller;
  const cancel = () => controller.abort();
  const scores = new Map<Backend, Score | undefined>();
  let resolution = "";
  const checkSize = (size: string) => {
    resolution ||= size;
    if (resolution !== size) cancel();
    return !signal.aborted;
  };
  function show(status?: string) {
    root.render(results(scores, resolution, signal.aborted, status));
  }
  window.addEventListener("resize", cancel, { signal });
  document.addEventListener("visibilitychange", cancel, { signal });
  if (document.hidden) cancel();
  for (const name of backends) {
    if (signal.aborted) break;
    show(`${name} startet`);
    const timeout = window.setTimeout(cancel, 30000);
    try {
      scores.set(
        name,
        await measure(stage, name, signal, checkSize, () =>
          show(`${name} läuft`),
        ),
      );
    } catch (error) {
      if (!signal.aborted) console.warn(name, error);
    } finally {
      clearTimeout(timeout);
    }
  }
  show();
  controller.abort();
}

function results(
  scores: ReadonlyMap<Backend, Score | undefined>,
  resolution: string,
  aborted: boolean,
  status?: string,
) {
  const fmt = (n: number) => n.toFixed(1).replace(".", ",");
  return (
    <main className={status ? "bench running" : "bench"}>
      <section>
        <h1>
          Crime City <span>/ Grafikcheck</span>
        </h1>
        {status ? (
          <p role="status">{status} · Tab offen lassen</p>
        ) : aborted ? (
          <p>
            Vergleich abgebrochen. Lass den Tab sichtbar und die Fenstergröße
            unverändert.
          </p>
        ) : (
          <>
            <p>Trainingsszene · {resolution || "keine Messung"}</p>
            {backends.map((name) => {
              const score = scores.get(name);
              return (
                <div key={name}>
                  <strong>
                    {name}
                    {score?.software && " (Software)"}
                  </strong>
                  <span>
                    {score
                      ? `${fmt(1000 / score.ms)} FPS · ${fmt(score.ms)} ms/Bild`
                      : "Nicht verfügbar"}
                  </span>
                </div>
              );
            })}
            <p>
              {scores.get("WebGPU")?.software
                ? "WebGPU läuft hier auf der CPU. Das Spiel wählt deshalb automatisch WebGL 2."
                : "Gleiche Kamera und Grafikstufe. Mehr FPS und weniger Millisekunden pro Bild sind besser."}
            </p>
          </>
        )}
        <nav>
          <a href="/">Zum Spiel</a>
          {!status && <a href="/?benchmark">Erneut testen</a>}
          {!status && scores.get("WebGL 2") && scores.get("WebGPU") && (
            <a href="/?renderer=webgl">Mit WebGL 2 spielen</a>
          )}
        </nav>
      </section>
    </main>
  );
}
