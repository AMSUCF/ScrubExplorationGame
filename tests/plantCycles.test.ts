import { describe, expect, it } from 'vitest';
import { MAP_H, MAP_W, SEASON_DAYS } from '../src/config';
import { plantFrame } from '../src/art/plantFrames';
import { LINES } from '../src/data/lines';
import { cycles, phases, phaseAt, plantState, wiregrassPatch, type PlantForm } from '../src/data/plantCycles';
import type { InvasivePlantEntity, NativePlantEntity } from '../src/systems/state';
import { plant } from '../src/three/flora';
import { disposeTree } from '../src/three/shapes';

const forms = Object.keys(cycles) as PlantForm[];
const year = 4 * SEASON_DAYS;
const shrub: NativePlantEntity = {
  kind: 'nativePlant', id: 12, species: 'palmetto', tx: 9, ty: 4, rescued: true,
  planted: false, plantedDay: 0, lastSeedDay: 0,
};
const grass: InvasivePlantEntity = { kind: 'invasivePlant', id: 3, species: 'cogon', tx: 5, ty: 9, hp: 1 };

describe('plants through a scrub year', () => {
  it('covers every stage once in order, including plants peaking across the year boundary', () => {
    for (const kind of forms) for (const id of [1, 10, 16, 35]) {
      const calendar = Array.from({ length: year + 1 }, (_, i) => phaseAt(kind, i + 1, id));
      const changes = calendar.slice(1).filter((p, i) => p !== calendar[i]);
      expect(changes).toHaveLength(4);
      for (const [i, stage] of changes.entries()) expect(changes[(i + 1) % 4]).toBe((stage + 1) % 4);
      expect(calendar[year]).toBe(calendar[0]);
    }
  });

  it('keeps the two oaks distinct across years and carries small acorns over to opposite sides of the fork', () => {
    const oak = { ...shrub, species: 'oak' } as const;
    const myrtle = { ...oak, id: 13 };
    expect(plantState(oak, 18)).toMatchObject({ form: 'oak', phase: 2 });
    expect(plantState(myrtle, year)).toMatchObject({ form: 'myrtle', phase: 3, olderOnLeft: false });
    expect(plantState(myrtle, year + 1)).toMatchObject({ form: 'myrtle', phase: 0, olderOnLeft: true });
    expect(plantState(myrtle, year * 2 + 1).olderOnLeft).toBe(false);
    expect(plantState({ ...shrub, species: 'hickory' }, 25).phase).toBe(3);
  });

  it('respects rain-boosted seedlings, burns and the palmetto flower bonus', () => {
    const seedling = { ...shrub, planted: true, plantedDay: 13 };
    expect(plantState(seedling, 16).juvenile).toBe(true);
    expect(plantState({ ...seedling, boost: 1 }, 16).juvenile).toBe(false);
    const burned = { ...shrub, burnedDay: 12, bloomUntil: 20 };
    expect(plantState(burned, 12)).toMatchObject({ charred: true, juvenile: true, postFire: false });
    expect(plantState(burned, 13)).toMatchObject({ charred: false, juvenile: true });
    expect(plantState(burned, 16)).toMatchObject({ phase: 1, postFire: true, juvenile: false });
    expect(plantState(burned, 21)).toMatchObject({ phase: 3, postFire: false });
  });

  it('keeps the introductory field marks visible and dries back tender growth in frost', () => {
    for (let id = 1; id < 20; id++) for (const species of ['cogon', 'natal'] as const)
      expect(plantState({ ...grass, id, species }, 1).phase).toBe(1);
    expect(plantState({ ...grass, species: 'airpotato' }, 28, true).phase).toBe(3);
    expect(plantState(grass, 28, true).phase).toBe(3);
    expect(plantState({ ...grass, species: 'pepper' }, 26).phase).toBe(3);
    expect(plantState({ ...grass, kind: 'hazard', species: 'thicket' }, 18).phase).toBe(2);
  });

  it('only puts seed heads on wiregrass in patches recovering from a growing-season fire', () => {
    const burned = Array(MAP_W * MAP_H).fill(-12);
    const id = burned.findIndex((_, i) => wiregrassPatch(i % MAP_W, Math.floor(i / MAP_W), 18, burned));
    expect(id).toBeGreaterThanOrEqual(0);
    const patch = () => wiregrassPatch(id % MAP_W, Math.floor(id / MAP_W), 18, burned);
    expect(patch()?.phase).toBe(1);
    burned[id] = 11;
    expect(patch()?.phase).toBe(2);
    burned[id] = 16;
    expect(patch()?.phase).toBe(0);
    burned[id] = 17;
    expect(patch()).toBeUndefined();
  });
});

describe('field specimen artwork', () => {
  it('maps each subject to its own row of pictures and a spoken clue', () => {
    const occupied = new Set<string>();
    for (const form of forms) {
      expect(LINES[`jay-grow-${form}`]).toBeTruthy();
      for (const phase of phases) {
        const { sheet, frame } = plantFrame(form, phase);
        expect(sheet.rows[Math.floor(frame / 4)]).toBe(form);
        expect(frame % 4).toBe(phase);
        occupied.add(sheet.key + frame);
      }
    }
    expect(occupied.size).toBe(forms.length * 4);
  });

  it.each(forms)('renders four different, finite, single-mesh %s stages at both detail levels', form => {
    for (const lite of [true, false]) {
      const samples = new Set<string>();
      for (const phase of phases) {
        const mesh = plant(form, 21, { phase, lite });
        expect(mesh.geometry.groups).toHaveLength(0);
        expect(mesh.children).toHaveLength(0);
        const { position, color } = mesh.geometry.attributes;
        expect(position.count).toBeGreaterThan(30);
        const signature = [position, color].map(({ array }) => {
          let sum = 0;
          for (let i = 0; i < array.length; i++) sum += array[i] * (1 + i % 7);
          expect(Number.isFinite(sum)).toBe(true);
          return sum.toFixed(3);
        });
        samples.add(signature.join('/'));
        disposeTree(mesh);
      }
      expect(samples.size).toBe(4);
    }
  });
});
