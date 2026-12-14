/** The story's clock drives the two renderers, captions and sound cues together. */
export const STORY = [
  {
    id: 'acorn', actor: 'jay', duration: 6.65, still: 2.45, voiceAt: 1.19,
    line: 'That little oak? That was my lunch! I forgot where I buried the acorn.',
  },
  {
    id: 'grass', actor: 'jay', duration: 5.55, still: 2.1, voiceAt: 0.18,
    line: 'Now cogon grass is taking over our sand. Anybody got a spare beak?',
  },
  {
    id: 'arrival', actor: 'robot', duration: 6.95, still: 5.95, voiceAt: 2.36,
    line: 'I’m Scrub Bot! I came to restore Florida’s scrub. Will two hands do?',
  },
  {
    id: 'nest', actor: 'jay', duration: 5.1, still: 2.6, voiceAt: 0.25,
    line: 'Can they pull that grass? My family used to nest right here.',
  },
  {
    id: 'restore', actor: 'robot', duration: 4.6, still: 3.59, voiceAt: 0.18,
    line: 'They can. We’ll plant native oaks, too. I’d like to meet your family.',
  },
] as const;

export type Shot = (typeof STORY)[number]['id'];
export interface Frame {
  shot: Shot;
  actor: (typeof STORY)[number]['actor'];
  time: number;
}

export const LAND = 1.6;
export const WAKE = 2.15;

export class Mission {
  index = 0;
  seconds = 0;
  paused = false;

  get beat() { return STORY[this.index]; }
  get last() { return this.index === STORY.length - 1; }

  /** A still from each shot tells the same story without pans, falls or zooms. */
  frame(reduced: boolean): Frame {
    const { id, actor, still } = this.beat;
    return { shot: id, actor, time: reduced ? still : this.seconds };
  }

  /** Return true once the final line has been read. A slow frame never skips a line. */
  next(): boolean {
    if (this.last) return true;
    this.index++;
    this.seconds = 0;
    return false;
  }

  tick(seconds: number): boolean {
    if (this.paused) return false;
    this.seconds += seconds;
    return this.seconds >= this.beat.duration && this.next();
  }
}
