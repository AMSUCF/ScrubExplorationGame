import Phaser from 'phaser';
import { audio } from '../audio';
import { services } from '../services';
import { LAND, Mission, WAKE } from '../systems/mission';
import type { GameState } from '../systems/state';
import { missionFilm } from '../three/mission';
import { stage } from '../three/stage';
import { missionCaption } from '../ui/mission';
import { illustratedMission } from './illustratedMission';

/** New games open in the scrub. A replay from the title never owns a save. */
export class IntroScene extends Phaser.Scene {
  private state?: GameState;
  private story!: Mission;
  private caption!: ReturnType<typeof missionCaption>;
  private illustration?: ReturnType<typeof illustratedMission>;
  private reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  private lastTime = 0;
  private done = false;

  constructor() {
    super('Intro');
  }

  init(data: { state: GameState } | { replay: true }): void {
    this.state = 'state' in data ? data.state : undefined;
    this.story = new Mission();
    this.done = false;
  }

  create(): void {
    services.hud?.setVisible(false);
    audio.music('intro');
    audio.ambient('day');
    if (stage) {
      this.cameras.main.setAlpha(0);
      stage.display(missionFilm(
        () => this.story.frame(this.reduced.matches),
        () => this.reduced.matches ? 0 : audio.dialogue?.level ?? 0,
      ));
    } else {
      this.illustration = illustratedMission(this);
    }
    this.caption = missionCaption(this.story, !this.state, () => {
      if (this.done) return;
      if (this.story.next()) return this.finish();
      this.cut();
    }, () => this.finish());
    const resetClock = () => { this.lastTime = performance.now(); };
    const redraw = () => stage?.render(0);
    document.addEventListener('visibilitychange', resetClock);
    this.reduced.addEventListener('change', redraw);
    this.events.once('shutdown', () => {
      audio.dialogue?.stop();
      document.removeEventListener('visibilitychange', resetClock);
      this.reduced.removeEventListener('change', redraw);
      this.caption.remove();
      this.illustration = undefined;
    });
    this.cut();
  }

  private cut(): void {
    this.caption.update();
    const { id, voiceAt } = this.story.beat;
    // Draw on a manual cut too, even while paused.
    if (this.story.index > 0) stage?.render(0);
    this.illustration?.(this.story.frame(this.reduced.matches));
    audio.dialogue?.cue(this.cache.binary.get('voice:' + id), voiceAt, this.story.paused);
    this.lastTime = performance.now();
    if (this.story.paused) return;
    switch (id) {
      case 'acorn': audio.animal('jay', { vol: 0.52 }); break;
      case 'arrival':
        if (this.reduced.matches) audio.robot('wake', { vol: 0.58 });
        else audio.sfx('whoosh', { vol: 0.64 });
        break;
      case 'restore': audio.robot('happy', { vol: 0.65 }); break;
    }
  }

  private finish(): void {
    if (this.done) return;
    this.done = true;
    audio.dialogue?.stop();
    this.caption.remove();
    if (this.state) {
      this.state.introSeen = true;
      this.scene.start('World', { state: this.state });
    } else {
      audio.music(null);
      audio.ambient('off');
      this.scene.stop();
      this.scene.wake('Boot');
    }
  }

  update(_t: number, delta: number): void {
    if (this.done) return;
    // Use real elapsed time for reading, independent of Phaser physics and software GL frame rate.
    const now = performance.now();
    const seconds = Math.min((now - this.lastTime) / 1000, 1);
    this.lastTime = now;
    const { index, seconds: before } = this.story;
    if (!document.hidden && this.story.tick(seconds)) return this.finish();
    if (index !== this.story.index) return this.cut();
    if (this.story.beat.id === 'arrival' && !this.reduced.matches) {
      if (before < LAND && this.story.seconds >= LAND) audio.sfx('land');
      const chime = WAKE - 0.25;
      if (before < chime && this.story.seconds >= chime) audio.robot('wake', { vol: 0.42 });
    }
    stage?.render(delta, this.story.paused || this.reduced.matches);
    this.illustration?.(this.story.frame(this.reduced.matches));
  }
}
