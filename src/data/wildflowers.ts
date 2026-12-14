import { hash2 } from '../systems/rng';
import { BASE_CENTER, zoneAt, type ZoneId } from './map';

/** Ground cover in both renderers. These plants leave the walking and scanning targets clear. */
export const wildflowers = {
  bidens: { sprite: 'decor_flower', height: 0.47 },
  greeneyes: { sprite: 'decor_greeneyes', height: 0.4 },
  goldenrod: { sprite: 'decor_goldenrod', height: 0.78 },
  orchid: { sprite: 'decor_orchid', height: 1.08 },
} as const;
export type Wildflower = keyof typeof wildflowers;

/** One species per patch. Bidens favors trails, greeneyes favors open sand,
 * and a few giant orchids grow in sunny gaps in the scrub. */
export function wildflowerAt(zone: ZoneId, roll: number): Wildflower | undefined {
  if (zone === 'rosemary') return;
  if (zone === 'base') return roll < 0.71 ? 'bidens' : roll < 0.92 ? 'greeneyes' : 'goldenrod';
  if (roll < (zone === 'oak' ? 0.085 : 0.04)) return 'orchid';
  if (roll < (zone === 'oak' ? 0.53 : 0.27)) return 'goldenrod';
  return roll < 0.79 ? 'greeneyes' : 'bidens';
}

/** Use map coordinates so reducing grass density on a phone never moves a flower. */
export function flowerPatch(tx: number, ty: number) {
  if (hash2(tx, ty, 79) >= 0.118 || Math.hypot(tx - BASE_CENTER.tx, ty - BASE_CENTER.ty) < 4) return;
  const kind = wildflowerAt(zoneAt(tx, ty), hash2(tx, ty, 91));
  if (!kind) return;
  return { kind, x: tx + 0.2 + hash2(tx, ty, 32) * 0.6, z: ty + 0.2 + hash2(tx, ty, 33) * 0.6 };
}
