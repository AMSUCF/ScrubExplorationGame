import { describe, expect, it } from 'vitest';
import catalog from '../src/art/catalog.json';
import { MAP_H, MAP_W } from '../src/config';
import { BASE_CENTER, zoneAt } from '../src/data/map';
import { flowerPatch, wildflowerAt, wildflowers, type Wildflower } from '../src/data/wildflowers';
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

  it.each(kinds)('roots %s at the requested spot and keeps field geometry small', kind => {
    for (const detail of [false, true]) {
      const patch = new Shapes();
      wildflower(patch, kind, [1, 2, 3], 1, 1.55, detail);
      const geo = patch.geometry();
      geo.computeBoundingBox();
      const { min, max } = geo.boundingBox!;
      expect(min.y).toBeCloseTo(2, 2);
      expect(max.y).toBeGreaterThanOrEqual(3);
      expect(max.y).toBeLessThan(3.4);
      expect(geo.attributes.position.array.every(Number.isFinite)).toBe(true);
      expect(geo.attributes.uv.count).toBe(geo.attributes.position.count);
      expect(geo.groups).toHaveLength(0);
      if (!detail) expect(geo.index!.count / 3).toBeLessThan(400);
      geo.dispose();
    }
  });
});
