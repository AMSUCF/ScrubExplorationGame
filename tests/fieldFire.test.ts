import * as T from 'three';
import { describe, expect, it } from 'vitest';
import type { Weather } from '../src/systems/weather';
import { fieldFire, lightning } from '../src/three/fire';

const weather: Weather = { kind: 'breezy', wind: { x: -.6, y: .8 }, windSpeed: .7, strikes: 0 };
const tile = { tx: 15, ty: 27, heat: 4 };

describe('3D fire and lightning', () => {
  it('keeps the base fixed while smoke rises and travels downwind in both axes', () => {
    const fire = fieldFire(new T.Group(), tile);
    fire.root.position.set(15.5, .3, 27.5);
    const base = fire.root.position.clone();
    const smoke = fire.root.children.find(o => o instanceof T.Mesh && o.material.transparent)!;
    let last = smoke.position.clone(), rising = 0;
    for (let i = 0; i < 60; i++) {
      fire.animate(i / 30, weather);
      const p = smoke.getWorldPosition(new T.Vector3()).sub(base);
      expect(fire.root.position.equals(base)).toBe(true);
      if (i && p.y > last.y) {
        expect(p.x).toBeLessThan(last.x);
        expect(p.z).toBeGreaterThan(last.z);
        rising++;
      }
      last = p;
    }
    expect(rising).toBeGreaterThan(55);
  });

  it('keeps each tile on its own animation phase as the fire spreads and cools', () => {
    const cooling = { ...tile };
    const first = fieldFire(new T.Group(), cooling);
    const next = fieldFire(new T.Group(), { ...tile, tx: tile.tx + 1 });
    const flame = (root: T.Group) => root.children.find(o => o instanceof T.Mesh && o.morphTargetInfluences) as T.Mesh;
    first.animate(3, weather);
    next.animate(3, weather);
    const hot = flame(first.root).scale.y;
    expect(flame(first.root).morphTargetInfluences).not.toEqual(flame(next.root).morphTargetInfluences);
    cooling.heat = 1;
    first.animate(3, weather);
    expect(flame(first.root).scale.y).toBeLessThan(hot);
  });

  it('starts with the bolt hidden and ends the channel on the selected tile', () => {
    const bolt = lightning();
    expect(bolt.visible).toBe(false);
    bolt.position.set(15.5, .3, 27.5);
    const bounds = new T.Box3().setFromObject(bolt);
    expect(bounds.min.y).toBeCloseTo(.3, 1);
    expect(bounds.containsPoint(bolt.position)).toBe(true);
  });
});
