import { MAP_W, SEASON_DAYS } from '../config';
import { zoneAt } from './map';
import { seasonOf } from '../systems/calendar';
import type { NativePlantId, InvasivePlantId } from './species';
import { hash2 } from '../systems/rng';
import type { Entity } from '../systems/state';

export type PlantId = NativePlantId | InvasivePlantId;
export type PlantForm = PlantId | 'myrtle' | 'thicket' | 'pine' | 'wiregrass';
export const phases = [0, 1, 2, 3] as const;
export type Phase = typeof phases[number];

type Cycle = {
  name: string;
  labels: [string, string, string, string];
  /** First morning of each stage in the 28-day year, in growth order. */
  starts: [number, number, number, number];
  /** The best view for the jay's spoken field mark. */
  guide: Phase;
};

export const cycles: Record<PlantForm, Cycle> = {
  oak: { name: 'Sand live oak', labels: ['Catkins', 'Green acorns', 'Ripe acorns', 'Winter leaves'], starts: [1, 7, 15, 23], guide: 2 },
  myrtle: { name: 'Myrtle oak', labels: ['Catkins', 'Two ages', 'Ripe acorns', 'Tiny cups'], starts: [1, 7, 16, 23], guide: 1 },
  hickory: { name: 'Scrub hickory', labels: ['Catkins', 'Green husks', 'Split husks', 'Bare twigs'], starts: [1, 6, 16, 22], guide: 1 },
  palmetto: { name: 'Saw palmetto', labels: ['Buds', 'Flowers', 'Yellow fruit', 'Black fruit'], starts: [24, 3, 10, 14], guide: 1 },
  rosemary: { name: 'Florida rosemary', labels: ['New tips', 'Tiny flowers', 'Fruit', 'Winter tips'], starts: [26, 4, 12, 22], guide: 2 },
  pepper: { name: 'Brazilian pepper', labels: ['New leaves', 'Flowers', 'Green berries', 'Red berries'], starts: [5, 15, 19, 22], guide: 3 },
  airpotato: { name: 'Air potato', labels: ['New vines', 'Tiny bulbils', 'Full bulbils', 'Dieback'], starts: [28, 7, 14, 22], guide: 2 },
  cogon: { name: 'Cogon grass', labels: ['Rolled tips', 'White plumes', 'Loose seeds', 'Old stalks'], starts: [27, 1, 6, 12], guide: 1 },
  natal: { name: 'Natal grass', labels: ['New shoots', 'Pink flowers', 'Silver seeds', 'Dry stalks'], starts: [26, 1, 11, 21], guide: 1 },
  thicket: { name: 'Oak thicket', labels: ['Flush', 'Thick leaves', 'Acorns', 'Old leaves'], starts: [1, 7, 16, 23], guide: 1 },
  pine: { name: 'Sand pine', labels: ['Pollen cones', 'New needles', 'Green cones', 'Woody cones'], starts: [26, 4, 11, 19], guide: 3 },
  wiregrass: { name: 'Wiregrass', labels: ['New blades', 'Tall stems', 'Seeds', 'Straw'], starts: [1, 8, 15, 22], guide: 2 },
};

/** The two oaks share one game entry and seed inventory. Each tree keeps its identity. */
export function plantForm(id: string, instance: number): PlantForm {
  if (id === 'oak' && instance % 2 === 1) return 'myrtle';
  if (!Object.hasOwn(cycles, id)) throw new Error('Unknown plant ' + id);
  return id as PlantForm;
}

/** Keep the small local offset fixed so a plant never loses a stage when a year rolls over. */
export function phaseAt(kind: PlantForm, day: number, id: number): Phase {
  const shift = kind === 'myrtle' ? 0 : Math.floor(hash2(id, 9, 173) * 3) - 1;
  const year = SEASON_DAYS * 4;
  const date = ((day - 1 + shift + year) % year) * 28 / year + 1;
  const { starts } = cycles[kind];
  return phases.find(i => {
    const start = starts[i], next = starts[(i + 1) % 4];
    return start < next ? date >= start && date < next : date >= start || date < next;
  })!;
}

/** Match small, scattered tussocks in the illustrated and 3D worlds. */
export function wiregrassPatch(tx: number, ty: number, day: number, burned: number[]) {
  if (hash2(tx, ty, 246) >= 0.04 || zoneAt(tx, ty) === 'rosemary' || Math.hypot(tx - 28, ty - 35) <= 4) return;
  const id = ty * MAP_W + tx;
  const fire = burned[id];
  const age = fire > 0 ? day - fire : Infinity;
  if (age < 2) return;
  const seeded = age >= 4 && age < 18 && (seasonOf(fire) === 'summer' || seasonOf(fire) === 'spring');
  let phase = phaseAt('wiregrass', day, id);
  if (phase === 2 && !seeded) phase = 1;
  if (age < 4) phase = 0;
  return { id, phase, x: tx + 0.32, z: ty + 0.53 };
}

export interface PlantState {
  form: PlantForm;
  phase: Phase;
  juvenile?: boolean;
  charred?: boolean;
  postFire?: boolean;
  /** Which side of a myrtle oak twig carries last year's acorns. */
  olderOnLeft?: boolean;
}

/** The game already tracks planting, rain boosts, and recovery. Reuse that clock. */
export function plantState(e: Entity, day: number, frost = false): PlantState {
  if (e.kind !== 'nativePlant' && e.kind !== 'invasivePlant' && !(e.kind === 'hazard' && e.species === 'thicket'))
    throw new Error('Expected a plant or thicket');
  const form = plantForm(e.species, e.id);
  let phase = phaseAt(form, day, e.id);
  if (e.kind === 'nativePlant') {
    const sinceFire = e.burnedDay === undefined ? Infinity : day - e.burnedDay;
    const juvenile = sinceFire < 3 || (e.planted && day - e.plantedDay + (e.boost ?? 0) < 4);
    const postFire = !juvenile && form === 'palmetto' && (e.bloomUntil ?? 0) >= day;
    if (postFire) phase = 1;
    const olderOnLeft = form === 'myrtle' && Math.floor((day - 1) / (4 * SEASON_DAYS)) % 2 === 1;
    return { form, phase, juvenile, charred: sinceFire === 0, postFire, olderOnLeft };
  }
  // The introductory clue points to white cogon plumes beside the pod.
  if (day === 1 && (form === 'cogon' || form === 'natal')) phase = 1;
  if (frost && (form === 'cogon' || form === 'airpotato')) phase = 3;
  return { form, phase };
}
