/** The story's clock drives the two renderers, captions and sound cues together. */
export const STORY = [
  {
    id: 'acorn', actor: 'jay', duration: 4.5, still: 0.45, voiceAt: 0.51,
    line: 'I hide acorns in the sand. Some grow into scrub oaks!',
  },
  {
    id: 'grass', actor: 'jay', duration: 5, still: 2.1, voiceAt: 0.22,
    line: 'But invasive cogongrass is taking over our open sand. Can anyone help?',
  },
  {
    id: 'arrival', actor: 'robot', duration: 6.15, still: 4.6, voiceAt: 2.43,
    line: 'I’m Scrub Bot! My mission is to restore the Florida scrub.',
  },
  {
    id: 'restore', actor: 'robot', duration: 5.35, still: 3.59, voiceAt: 0.4,
    line: 'Let’s pull cogongrass and grow native plants so wildlife can come home!',
  },
] as const;

export type Shot = (typeof STORY)[number]['id'];
export interface Frame {
  shot: Shot;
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
    return { shot: this.beat.id, time: reduced ? this.beat.still : this.seconds };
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
