import { describe, expect, it } from 'vitest';
import catalog from '../src/art/catalog.json';
import { MAP_H, MAP_W, SEASON_DAYS } from '../src/config';
import { BASE_CENTER, zoneAt } from '../src/data/map';
import { flowerPatch, flowerStage, flowerStages, wildflowerAt, wildflowers, type Wildflower } from '../src/data/wildflowers';
import { Shapes } from '../src/three/shapes';
import { wildflower } from '../src/three/wildflowers';

const kinds = Object.keys(wildflowers) as Wildflower[];

describe('Florida wildflowers', () => {
  it('keeps the balds open and limits orchids to occasional plants in sandy and oak scrub', () => {
    const rolls = Array.from({ length: 100 }, (_, i) => i / 100);
    expect(rolls.every(n => !wildflowerAt('rosemary', n))).toBe(true);
    const trails = rolls.map(n => wildflowerAt('base', n));
    expect(trails).not.toContain('orchid');
    expect(trails.filter(k => k === 'bidens').length).toBeGreaterThan(50);
    for (const zone of ['sand', 'oak'] as const) {
      const patch = rolls.map(n => wildflowerAt(zone, n));
      expect(patch).toEqual(expect.arrayContaining(kinds));
      expect(patch.filter(k => k === 'orchid').length).toBeLessThan(10);
    }
  });

  it('places all four flowers on the map and leaves the station area clear', () => {
    const seen = new Set<Wildflower>();
    for (let tx = 0; tx < MAP_W; tx++) for (let ty = 0; ty < MAP_H; ty++) {
      const patch = flowerPatch(tx, ty);
      if (!patch) continue;
      expect(Math.floor(patch.x)).toBe(tx);
      expect(Math.floor(patch.z)).toBe(ty);
      expect(zoneAt(tx, ty)).not.toBe('rosemary');
      expect(Math.hypot(tx - BASE_CENTER.tx, ty - BASE_CENTER.ty)).toBeGreaterThanOrEqual(4);
      seen.add(patch.kind);
    }
    expect(seen).toEqual(new Set(kinds));
  });

  it('gives each species a separate illustrated sprite', () => {
    const keys = kinds.map(k => wildflowers[k].sprite);
    expect(new Set(keys).size).toBe(kinds.length);
    for (const key of keys) expect(catalog[key]).toBeDefined();
  });

  it.each(kinds)('cycles %s in order across seasons and the year boundary', kind => {
    for (let stem = 0; stem < SEASON_DAYS; stem++) {
      const at = (day: number) => flowerStage(kind, day, 28, 33, stem);
      const sequence = Array.from({ length: SEASON_DAYS * 4 + 1 }, (_, i) => at(i + 1));
      expect(new Set(sequence)).toEqual(new Set(flowerStages));
      expect(sequence[0]).toBe(sequence[sequence.length - 1]);
      for (let i = 1; i < sequence.length; i++) {
        const prev = flowerStages.indexOf(sequence[i - 1]);
        if (sequence[i] !== sequence[i - 1]) expect(sequence[i]).toBe(flowerStages[(prev + 1) % flowerStages.length]);
      }
    }
  });

  it('staggers the stems and keeps blooms longer during each species’ peak', () => {
    const count = (kind: Wildflower, season: number) => {
      let blooms = 0;
      for (let i = 0; i < SEASON_DAYS; i++) {
        for (let stem = 0; stem < SEASON_DAYS; stem++) {
          if (flowerStage(kind, season * SEASON_DAYS + i + 1, 28, 33, stem) === 'bloom') blooms++;
        }
      }
      return blooms;
    };
    const pod = Array.from({ length: SEASON_DAYS }, (_, i) => flowerStage('bidens', 1, 27, 33, i));
    expect(new Set(pod)).toEqual(new Set(flowerStages));
    expect(count('bidens', 0)).toBe(count('bidens', 3));
    for (const [index, kind] of (['greeneyes', 'orchid', 'goldenrod'] as const).entries()) {
      expect(count(kind, index)).toBeGreaterThan(count(kind, 3));
    }
  });

  it.each(kinds)('roots every %s stage at the same spot and keeps field geometry small', kind => {
    for (const detail of [false, true]) {
      const silhouettes = new Set<string>();
      for (const stage of flowerStages) {
        const patch = new Shapes();
        wildflower(patch, kind, [1, 2, 3], 1, 1.55, detail, stage);
        const geo = patch.geometry();
        geo.computeBoundingBox();
        const { min, max } = geo.boundingBox!;
        expect(min.y).toBeCloseTo(2, 2);
        expect(max.y).toBeGreaterThan(2.7);
        silhouettes.add(geo.attributes.position.array.join(','));
        expect(max.y).toBeLessThan(3.4);
        expect(geo.attributes.position.array.every(Number.isFinite)).toBe(true);
        expect(geo.attributes.uv.count).toBe(geo.attributes.position.count);
        expect(geo.groups).toHaveLength(0);
        if (!detail) expect(geo.index!.count / 3).toBeLessThan(400);
        geo.dispose();
      }
      expect(silhouettes.size).toBe(flowerStages.length);
    }
  });
});
