import { describe, expect, it } from 'vitest';
import { LINES, morningLines } from '../src/data/lines';
import { MAX_SLOTS_BY_LEVEL } from '../src/data/home';
import { GUIDE } from '../src/data/species';
import { STORY } from '../src/systems/mission';
import { taskLine, type TaskKind } from '../src/systems/tasks';

describe('recorded field guide and directions', () => {
  it('finishes the reunion before the victory line, even when several animals return', () => {
    const dawn = {
      wonTonight: false, ready: 1, grew: 0, unwatered: 0,
      weather: { kind: 'clear' as const, wind: { x: 1, y: 0 }, windSpeed: 0.1, strikes: 0 },
    };
    expect(morningLines({ ...dawn, arrived: [] })).toEqual(['potReady']);
    expect(morningLines({ ...dawn, arrived: ['tortoise'] })).toEqual(['jay-tortoise']);
    expect(morningLines({ ...dawn, arrived: ['mouse', 'jay'] })).toEqual(['jay-jay']);
    expect(morningLines({ ...dawn, arrived: ['indigo', 'jay'], wonTonight: true })).toEqual(['jay-jay', 'win']);
    expect(morningLines({ ...dawn, arrived: ['indigo'], wonTonight: true })).toEqual(['win']);
  });

  it('ships a clip for each caption, discovery and extended guide entry', () => {
    const recordings = Object.keys(import.meta.glob('/public/voices/*.mp3')).map(path => path.split('/').pop());
    const clips = [
      ...STORY.map(beat => beat.id),
      ...Object.keys(LINES),
      ...GUIDE.flatMap(g => [`find-${g.id}`, `more-${g.id}`]),
    ];
    expect(recordings.sort()).toEqual(clips.map(id => id + '.mp3').sort());
    for (const g of GUIDE) {
      expect(g.facts.length, g.id).toBeGreaterThan(1);
      expect(g.helped, g.id).toBeTruthy();
      if (['nativeAnimal', 'nativePlant', 'invasiveAnimal', 'invasivePlant'].includes(g.category)) {
        expect(LINES).toHaveProperty('jay-see-' + g.id);
      }
    }
  });

  it('can read each possible task count, including every nursery size', () => {
    const counts: Record<TaskKind, [number, number]> = {
      clear: [2, 5], trash: [1, 3], capture: [1, 1], seeds: [1, 2], water: [1, Math.max(...MAX_SLOTS_BY_LEVEL)],
      sow: [1, 1], plant: [1, 1], greet: [1, 2], photo: [1, 1], dig: [1, 1], scope: [1, 1],
      sort: [1, 1], thicket: [1, 1], prescribe: [1, 1],
    };
    for (const kind of Object.keys(counts) as TaskKind[]) {
      const [first, last] = counts[kind];
      for (let goal = first; goal <= last; goal++) {
        const key = taskLine({ kind, goal });
        expect(key, kind).toBe('task-' + kind + (last > 1 ? goal : ''));
        expect(LINES[key], key).toBeTruthy();
      }
    }
  });
});
