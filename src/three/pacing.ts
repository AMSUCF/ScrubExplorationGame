/** Advance a slow frame in collision-safe pieces. Limit the amount we
 * catch up after a driver stall so the bot can't travel across the screen
 * before a player sees it move. Tab changes reset this separately. */
export function simulationFrame(ms: number) {
  const elapsed = Math.min(ms, 250);
  const steps = Math.max(1, Math.ceil(elapsed / 50));
  return { steps, dt: elapsed / steps };
}

/** Advance the next deadline by the nominal period, not by time since
 * the last render. Otherwise a 90 Hz display drops to 45 when capped at
 * 60, and 144 Hz to 48. Never queue missed frames after a stall. */
export class FramePacer {
  private next = 0;

  due(now: number, rate: number, force = false) {
    if (!force && now + 1.6 < this.next) return false;
    const period = 1000 / rate;
    if (force || now - this.next >= period) this.next = now;
    this.next += period;
    return true;
  }
}

/** Frame intervals are measured between actual submissions. Phaser's smoothed
 * delta hides stalls, and its loop can run even when the GPU missed a frame. */
export class FrameBudget {
  private count = 0;
  private duration = 0;
  private fast = 0;
  private slow = 0;
  private step = 0;
  fps = 0;

  get scale() { return [1, .87, .75, .65][this.step]; }

  // Retain a device's working resolution across scene changes.
  reset() {
    this.count = this.duration = this.fast = this.slow = this.fps = 0;
  }

  sample(ms: number) {
    // Ignore starts, returning from a modal, tab switches and debugger stops.
    if (ms <= 0 || ms > 500) {
      this.reset();
      return;
    }
    this.count++;
    this.duration += ms;
    if (this.duration < 750 || this.count < 6) return;
    this.fps = Math.round(this.count * 1000 / this.duration);
    this.duration = this.count = 0;
    // Separate thresholds and a slower recovery avoid oscillation. Hold full
    // resolution on devices running at a steady battery-saving 30 Hz.
    this.slow = this.fps < 28 ? this.slow + 1 : 0;
    this.fast = this.fps > 43 ? this.fast + 1 : 0;
    if (this.slow >= 2 && this.step < 3) {
      this.step++;
      this.slow = 0;
    } else if (this.fast >= 5 && this.step > 0) {
      this.step--;
      this.fast = 0;
    }
  }
}

export function drawSize(w: number, h: number, dpr: number, pixels: number, quality: number) {
  // The pixel budget also bounds memory on very large monitors. Never scale
  // the DOM, the pointer coordinates or the camera's aspect with this buffer.
  const native = Math.min(dpr, 2, Math.sqrt(pixels / (w * h)));
  const scale = native * quality;
  return { width: Math.max(1, Math.round(w * scale)), height: Math.max(1, Math.round(h * scale)) };
}
