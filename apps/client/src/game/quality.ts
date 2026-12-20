// The 2D HUD and input always use CSS pixels. Only the 3D buffer and the
// directional light change size. Keep native resolution on a fast machine.
const levels = [
  { scale: 1, shadows: 2048 },
  { scale: 0.9, shadows: 1536 },
  { scale: 0.8, shadows: 1024 },
  { scale: 0.7, shadows: 768 },
];

/** A short overload can cost one step. Recover more cautiously at ~60 Hz. */
export class AdaptiveQuality {
  private level = 0;
  private start?: number;
  private last?: number;
  private intervals = 0;
  private slow = 0;
  private fast = 0;
  private recovery = 5;
  private promoted = false;

  get shadows() {
    return levels[this.level].shadows;
  }

  pixelRatio(dpr: number, width: number, height: number, limit: number) {
    // Avoid oversampling past the device's texture limit on wide displays.
    const native = Math.min(dpr, 1.6, limit / Math.max(width, height));
    return Math.max(Math.min(native, 0.7), native * levels[this.level].scale);
  }

  /** Never count time spent behind another tab, loading, or resizing. */
  reset() {
    this.start = this.last = undefined;
    this.intervals = this.slow = this.fast = 0;
  }

  rendered(now: number) {
    if (this.last !== undefined && (now <= this.last || now - this.last > 1500))
      this.reset();
    this.last = now;
    if (this.start === undefined) {
      this.start = now;
      return;
    }
    const elapsed = now - this.start;
    this.intervals++;
    if (elapsed < 1000) return;
    const ms = elapsed / this.intervals;
    this.start = now;
    this.intervals = 0;
    this.slow = ms > 20 ? this.slow + 1 : 0;
    this.fast = ms < 17.8 ? this.fast + 1 : 0;
    if (this.slow >= 2 && this.level < levels.length - 1) {
      // Back off if the last attempt to raise quality proved too expensive.
      if (this.promoted) this.recovery = Math.min(40, this.recovery * 2);
      this.level++;
      this.promoted = false;
      this.reset();
    } else if (this.fast >= this.recovery && this.level > 0) {
      this.level--;
      this.promoted = true;
      this.reset();
    } else if (this.fast >= this.recovery) {
      this.recovery = 5;
      this.promoted = false;
    }
  }
}
