import * as T from "three";
import type { WebGPURenderer } from "three/webgpu";
import { AdaptiveQuality } from "./quality";

interface Driver {
  renderer: WebGPURenderer | T.WebGLRenderer;
  device?: GPUDevice;
  limit: number;
  failed?: boolean;
  software?: boolean;
}

function webgl(): Driver {
  const renderer = new T.WebGLRenderer({ antialias: true });
  return { renderer, limit: renderer.capabilities.maxTextureSize };
}

// Own the device so late requests and unmounts can actually release it. Keep
// the existing WebGL renderer independent of the optional WebGPU module.
async function webgpu(
  signal: AbortSignal,
  allowSoftware: boolean,
): Promise<Driver | undefined> {
  const adapter = await navigator.gpu?.requestAdapter();
  if (!adapter || signal.aborted) return;
  // In headless/remote sessions the only WebGPU adapter can be a CPU
  // rasterizer. Prefer the smaller GL path there, but allow a real A/B test.
  const software = adapter.info?.isFallbackAdapter === true;
  if (!allowSoftware && software) return;
  const { WebGPURenderer } = await import("three/webgpu");
  if (signal.aborted) return;
  const device = await adapter.requestDevice({
    requiredFeatures: adapter.features.has("float32-filterable")
      ? ["float32-filterable"]
      : [],
  });
  let ready: WebGPURenderer | undefined;
  try {
    signal.throwIfAborted();
    const renderer = new WebGPURenderer({ device, antialias: true });
    const driver: Driver = {
      renderer,
      device,
      limit: device.limits.maxTextureDimension2D,
      software,
    };
    renderer.onDeviceLost = () => {
      driver.failed = true;
    };
    device.addEventListener(
      "uncapturederror",
      () => {
        driver.failed = true;
      },
      { once: true },
    );
    ready = await renderer.init();
    signal.throwIfAborted();
    // Three can silently choose its own WebGL backend during init.
    if (
      !driver.failed &&
      renderer.coordinateSystem === T.WebGPUCoordinateSystem
    )
      return driver;
  } catch (error) {
    if (!signal.aborted) console.warn("WebGPU init:", error);
  }
  ready?.dispose();
  device.destroy();
}

/** Bound the optional adapter/device negotiation; never stall a guest join. */
export async function openDisplay(
  preference = new URLSearchParams(location.search).get("renderer"),
  signal?: AbortSignal,
) {
  signal?.throwIfAborted();
  let driver: Driver | undefined;
  if (preference !== "webgl" && window.isSecureContext && "gpu" in navigator) {
    const attempt = new AbortController();
    const cancel = () => attempt.abort();
    const timeout = window.setTimeout(cancel, 4000);
    signal?.addEventListener("abort", cancel, { once: true });
    try {
      driver = await Promise.race([
        webgpu(attempt.signal, preference === "webgpu"),
        new Promise<undefined>((resolve) => {
          attempt.signal.addEventListener("abort", () => resolve(undefined), {
            once: true,
          });
        }),
      ]);
    } catch (error) {
      console.warn("WebGPU unavailable:", error);
    } finally {
      window.clearTimeout(timeout);
      signal?.removeEventListener("abort", cancel);
    }
  }
  if (signal?.aborted) {
    if (driver) release(driver);
    signal.throwIfAborted();
  }
  return new Display(driver ?? webgl());
}

function release({ renderer, device }: Driver) {
  renderer.dispose();
  device?.destroy();
}

/** Owns graphics resources only. A driver switch leaves the match intact. */
export class Display {
  readonly quality = new AdaptiveQuality();
  private width = 0;
  private height = 0;
  private ratio = 0;

  constructor(private driver: Driver) {}

  get canvas() {
    return this.driver.renderer.domElement;
  }
  get software() {
    return this.driver.software === true;
  }
  get backend() {
    return this.driver.device ? "WebGPU" : "WebGL 2";
  }

  private size(sun: T.DirectionalLight, w: number, h: number) {
    const { renderer, limit } = this.driver;
    const ratio = this.quality.pixelRatio(devicePixelRatio, w, h, limit);
    // Three r180's WebGPU bind groups retain the initial shadow depth
    // texture. Keep it alive across quality/viewport changes; resizing it
    // invalidates queued draws. The scene buffer is adaptive on both paths.
    const size =
      this.driver.device && this.width
        ? sun.shadow.mapSize.x
        : Math.min(this.quality.shadows, devicePixelRatio < 1 ? 1024 : 2048);
    if (
      this.width === w &&
      this.height === h &&
      this.ratio === ratio &&
      sun.shadow.mapSize.x === size
    )
      return;
    if (!this.width) {
      renderer.domElement.dataset.renderer = this.backend;
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = T.PCFSoftShadowMap;
    }
    this.width = w;
    this.height = h;
    this.ratio = ratio;
    renderer.setDrawingBufferSize(w, h, ratio);
    sun.shadow.mapSize.set(size, size);
    // WebGL allocates once; changing mapSize alone doesn't resize the texture.
    if (!this.driver.device) sun.shadow.map?.setSize(size, size);
  }

  render(
    world: T.Scene,
    camera: T.OrthographicCamera,
    sun: T.DirectionalLight,
    w: number,
    h: number,
  ) {
    if (!this.driver.failed) {
      try {
        this.size(sun, w, h);
        this.driver.renderer.render(world, camera);
        return;
      } catch (error) {
        if (!this.driver.device) throw error;
        console.warn("WebGPU draw:", error);
      }
    }
    // A canvas cannot change context type. Swap it once, without rejoining or
    // resetting the simulation. The old depth range and target are GPU-specific.
    const previous = this.driver;
    this.driver = webgl();
    sun.shadow.dispose();
    sun.shadow.map = null;
    release(previous);
    for (const view of [camera, sun.shadow.camera]) {
      view.coordinateSystem = T.WebGLCoordinateSystem;
      view.updateProjectionMatrix();
    }
    this.width = 0;
    this.quality.reset();
    this.size(sun, w, h);
    this.driver.renderer.render(world, camera);
  }

  dispose() {
    release(this.driver);
  }
}
