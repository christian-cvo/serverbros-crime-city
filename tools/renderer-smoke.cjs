// Local production build only. Exercise real graphics APIs, never matchmaking.
// This is a compatibility check on SwiftShader, NOT a hardware FPS estimate.
const { chromium } = require("@playwright/test");
const assert = require("node:assert/strict");
const base = process.argv[2] || "http://127.0.0.1:4173";
assert(/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(base));

function observe() {
  const events = (window.__THREE_DEVTOOLS__ = new EventTarget());
  window.views = new Set();
  window.faults = [];
  window.poses = {};
  events.addEventListener("observe", ({ detail: scene }) => {
    if (!scene.isScene) return;
    scene.onAfterRender = (renderer, world, camera) => {
      const sun = world.children.find(
        (o) => o.isDirectionalLight && o.castShadow,
      );
      if (!sun || camera === sun.shadow.camera) return;
      const canvas = renderer.domElement;
      const gpu = renderer.backend?.isWebGPUBackend;
      const gl =
        renderer.isWebGLRenderer &&
        renderer.getContext() instanceof WebGL2RenderingContext;
      if (gpu && !window.device) {
        window.device = renderer.backend.device;
        window.device.addEventListener("uncapturederror", (e) =>
          window.faults.push(e.error.message),
        );
      }
      if (gpu || gl) {
        const actor = world.getObjectByName("lpc_chris:head");
        if (actor)
          window.poses[gpu ? "gpu" : "gl"] = [
            camera.position.toArray(),
            actor.matrixWorld.elements.slice(),
            camera.left,
            camera.top,
          ];
        window.views.add(
          [
            gpu ? "GPU" : "GL",
            canvas.width,
            canvas.height,
            sun.shadow.map?.width,
          ].join("/"),
        );
      }
    };
  });
}

async function run(page) {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("websocket", () => errors.push("Unexpected socket"));
  await page.addInitScript(observe);
  await page.goto(`${base}/?benchmark`);
  const results = page.locator(".bench:not(.running)");
  await results.waitFor({ timeout: 75000 });
  const text = await results.innerText();
  const poses = await page.evaluate(() => window.poses);
  assert(poses.gl && poses.gpu);
  // The number of idle frames differs. Compare the camera and hero transform
  // at the precision of the matrices submitted to the GPU, not JS doubles.
  const matrix = (pose) => Float32Array.from(pose.flat());
  assert.deepEqual(matrix(poses.gl), matrix(poses.gpu));
  assert.equal((text.match(/ms\/Bild/g) || []).length, 2, text);
  assert.deepEqual(await page.evaluate(() => Array.from(window.views)), [
    "GL/880/520/2048",
    "GPU/880/520/2048",
  ]);
  assert.deepEqual(await page.evaluate(() => window.faults), []);
  console.log(
    "PASS same resolution and shadow targets on both renderers",
    text.split("\n").filter((t) => t.includes("ms/Bild")),
  );

  await page.goto(`${base}/?training&renderer=webgpu`);
  await page.waitForFunction(() => window.device && window.views.size);
  await page.setViewportSize({ width: 840, height: 500 });
  await page.waitForFunction(() =>
    [...window.views].some((v) => v.startsWith("GPU/840/500/")),
  );
  const before = await page.locator("canvas").last().elementHandle();
  await page.evaluate(() => window.device.destroy());
  await page.waitForFunction(() =>
    [...window.views].some((v) => v.startsWith("GL/")),
  );
  assert(await before.evaluate((hud) => hud.isConnected));
  assert.equal(await page.locator("canvas").count(), 2);
  assert.deepEqual(await page.evaluate(() => window.faults), []);
  console.log("PASS resize and device loss → WebGL 2, same HUD");

  await page.addInitScript(() =>
    Object.defineProperty(navigator, "gpu", { value: undefined }),
  );
  await page.goto(`${base}/?training`);
  await page.waitForFunction(() =>
    [...window.views].some((v) => v.startsWith("GL/")),
  );
  assert.deepEqual(errors, []);
  console.log(
    "PASS automatic fallback without WebGPU, no socket or page error",
  );
}

(async () => {
  const browser = await chromium.launch({
    args: [
      "--enable-unsafe-webgpu",
      "--enable-unsafe-swiftshader",
      "--use-angle=swiftshader",
      "--use-vulkan=swiftshader",
      "--enable-features=Vulkan",
    ],
  });
  try {
    await run(await browser.newPage({ viewport: { width: 880, height: 520 } }));
  } finally {
    await browser.close();
  }
})().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
