/** One speaker at a time. Use preloaded story audio or a line fetched on demand. */
export class Dialogue {
  private clips = new WeakMap<ArrayBuffer, Promise<AudioBuffer | null>>();
  private clip?: Promise<AudioBuffer | null>;
  private source?: AudioBufferSourceNode;
  private ended?: () => void;
  private start = 0;
  // A negative offset is the remaining lead-in, e.g. while the pod is descending.
  private offset = 0;

  constructor(private ctx: AudioContext, private output: AudioNode) {}

  cue(bytes: ArrayBuffer | undefined, delay: number, paused: boolean, ended?: () => void): void {
    this.stop();
    if (!bytes) return;
    let clip = this.clips.get(bytes);
    if (!clip) {
      // Decoding detaches the input. Keep the original intact for replays.
      clip = this.ctx.decodeAudioData(bytes.slice(0)).catch(() => null);
      this.clips.set(bytes, clip);
    }
    this.ended = ended;
    this.clip = clip;
    this.offset = -delay;
    if (!paused) this.resume();
  }

  resume(): void {
    if (this.source || !this.clip) return;
    const node = this.ctx.createBufferSource();
    this.source = node;
    this.start = this.ctx.currentTime - this.offset;
    void this.clip.then((buffer) => {
      // The reader may already have skipped, paused or moved to another scene.
      if (this.source !== node) return;
      const finish = () => {
        if (this.source !== node) return;
        node.disconnect();
        this.source = undefined;
        const ended = this.ended;
        this.ended = undefined;
        ended?.();
      };
      if (!buffer || this.offset >= buffer.duration) return finish();
      node.onended = finish;
      node.buffer = buffer;
      node.connect(this.output);
      const seek = Math.max(0, this.offset);
      this.start = Math.max(this.start, this.ctx.currentTime - seek);
      node.start(this.start + seek, seek);
    });
  }

  pause(): void {
    const node = this.source;
    if (!node) return;
    this.offset = this.ctx.currentTime - this.start;
    node.onended = null;
    if (node.buffer) node.stop();
    node.disconnect();
    this.source = undefined;
  }

  stop(): void {
    this.pause();
    this.clip = undefined;
    this.ended = undefined;
  }

  /** The beak and digital smile follow the actual syllables, including quiet pauses. */
  get level(): number {
    const b = this.source?.buffer;
    const t = this.ctx.currentTime - this.start;
    if (!b || t < 0 || t >= b.duration) return 0;
    const data = b.getChannelData(0);
    const from = Math.max(0, Math.floor((t - 0.032) * b.sampleRate));
    const to = Math.min(b.length, Math.ceil((t + 0.032) * b.sampleRate));
    let energy = 0;
    for (let i = from; i < to; i += 8) energy += data[i] ** 2;
    return Math.min(1, Math.sqrt(8 * energy / (to - from)) * 4.7);
  }
}
