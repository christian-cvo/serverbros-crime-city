// Sample only completed game draws, not server ticks or clamped simulation dt.
export class FrameRate {
  private start?: number;
  private frames = 0;
  fps = 0;
  label = "– FPS";
  duration = "";

  reset() {
    this.start = undefined;
    this.frames = this.fps = 0;
    this.label = "– FPS";
    this.duration = "";
  }

  rendered(now: number) {
    if (this.start === undefined) {
      this.start = now;
      return;
    }
    this.frames++;
    const elapsed = now - this.start;
    if (elapsed < 500) return;
    this.fps = Math.round((1000 * this.frames) / elapsed);
    this.label = this.fps ? `${this.fps} FPS` : "<1 FPS";
    this.duration = `${(elapsed / this.frames).toFixed(1).replace(".", ",")} ms/Bild`;
    this.frames = 0;
    this.start = now;
  }
}
