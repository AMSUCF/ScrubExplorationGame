import { describe, expect, it } from 'vitest';
import { Mission, STORY, WAKE } from '../src/systems/mission';

describe('Scrub Bot’s opening story', () => {
  it('plays the jay’s call for help, the landing and the mission in order', () => {
    const story = new Mission();
    const shots = [];
    for (let i = 0; i < STORY.length; i++) {
      shots.push(story.beat.id);
      expect(story.tick(story.beat.duration - 0.5)).toBe(false);
      expect(story.tick(0.5)).toBe(i === STORY.length - 1);
    }
    expect(shots).toEqual(['acorn', 'grass', 'arrival', 'nest', 'restore']);
    expect(story.last).toBe(true);
  });

  it('lets a reader pause, turn the page and resume from the beginning of that scene', () => {
    const story = new Mission();
    story.tick(1);
    story.paused = true;
    expect(story.tick(60)).toBe(false);
    expect(story.frame(false)).toEqual({ shot: 'acorn', actor: 'jay', time: 1 });
    expect(story.next()).toBe(false);
    story.tick(25);
    expect(story.frame(false)).toEqual({ shot: 'grass', actor: 'jay', time: 0 });
    story.paused = false;
    story.tick(1);
    expect(story.seconds).toBe(1);
    expect(story.next()).toBe(false);
    expect(story.next()).toBe(false);
    expect(story.frame(false)).toMatchObject({ shot: 'nest', actor: 'jay' });
    expect(story.next()).toBe(false);
    expect(story.frame(false)).toMatchObject({ shot: 'restore', actor: 'robot' });
    expect(story.next()).toBe(true);
    expect(story.beat.id).toBe('restore');
  });

  it('holds one still per scene for reduced motion, with Scrub Bot visible on arrival', () => {
    const story = new Mission();
    for (const beat of STORY) {
      const still = story.frame(true);
      expect(still.shot).toBe(beat.id);
      expect(still.actor).toBe(beat.actor);
      expect(still.time).toBeLessThan(beat.duration);
      if (beat.id === 'arrival') expect(still.time).toBeGreaterThan(WAKE);
      story.tick(2);
      expect(story.frame(true)).toEqual(still);
      story.tick(beat.duration - 2);
    }
  });
});
