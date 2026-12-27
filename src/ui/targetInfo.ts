import { LINES, type Clip } from '../data/lines';
import { ICON } from '../data/icons';
import { INVASIVE_PLANTS, speciesName } from '../data/species';
import { ZONE_NAME } from '../data/map';
import { type Action, type Target, isRegrowing } from '../systems/actions';
import { FIRE_STATE_INFO, areaAge, fireState, fuelAge, zoneOf } from '../systems/fire';
import { GameState, isChoked } from '../systems/state';
import { chokingVines } from '../data/visuals';

/** The same icon can mean different things at different stations. Tell
 * players what they can do next, even on touch screens without tooltips. */
export function blocked(a: Action): string {
  if (a.needLevel) return `Unlocks at level ${a.needLevel}.`;
  if (a.blockTex) {
    const animal = speciesName(a.blockTex);
    return `Help the ${a.blockTex === 'jay' ? animal : animal.toLowerCase()} return first.`;
  }
  if (a.block === ICON.battery) return 'Recharge at your pod.';
  switch (a.verb) {
    case 'ignite':
      if (a.block === ICON.wait) return 'This patch just burned. Let it grow back.';
      if (a.block === ICON.bang) return 'There’s no dry fuel here.';
      return 'Wait for a clear, foggy or frosty day.';
    case 'contain': return 'The water tank refills overnight.';
    case 'recycle': return 'Your bag is empty. Pick up some litter first.';
    case 'sort': return 'Bring at least two pieces of litter to sort.';
    case 'dropoff': return 'Bring an invasive animal here for pickup.';
    case 'scope': return 'You peeked in today. Let them rest.';
    case 'upgrade':
      if (a.block === ICON.parts) return `You need ${a.parts} recycled parts.`;
      if (a.param === 'slots' || a.param === 'vase') return 'No more room in this pod.';
      return 'Already at the biggest size.';
    case 'sow': return 'Collect seeds from a native plant.';
    case 'arrange': return 'Snip a sprig from a native plant.';
    case 'water': return 'Already watered. Check back tomorrow.';
    case 'collect':
      if (a.block === ICON.sad) return 'Clear the weeds around this plant.';
      if (a.block === ICON.wait) return 'Give this plant time to grow.';
      return 'You collected seeds here today.';
    case 'snip': return 'One sprig per plant each day.';
    case 'capture': return a.block === ICON.jar ? 'Take your full jar to the pickup pad.' : 'Take your crate to the pickup pad.';
    case 'plant': return 'Choose open sand outside the clearing.';
    default: return a.block === ICON.bag ? 'Make room in your bag at the recycler.' : 'Try again later.';
  }
}

/** "Last burned 34 days ago · Ready for fire" for the ground under a tile. */
export function burnHistory(s: GameState, tx: number, ty: number, age = areaAge(s, tx, ty)): string {
  return `Last burned ${age === 0 ? 'today' : age === 1 ? 'yesterday' : `${age} days ago`} · ${FIRE_STATE_INFO[fireState(age)].name}`;
}

export interface TargetInfo { name: string; detail: string; voice: Clip }

export function targetInfo(s: GameState, target: Target): TargetInfo {
  if (target.type === 'self') {
    const voice = Object.values(s.seedlings).some(n => n > 0) ? 'self' : 'goHome';
    return { name: 'Your little robot', voice, detail: LINES[voice] };
  }
  if (target.type === 'fire') {
    // Describe the ground the flames are moving into, not the tiles already burning.
    const age = fuelAge(s, target.tx, target.ty);
    return { voice: 'fireAlert', name: `Fire in the ${ZONE_NAME[zoneOf(target.tx, target.ty)]}`, detail: `${burnHistory(s, target.tx, target.ty, age)}. ${FIRE_STATE_INFO[fireState(age)].note}` };
  }
  if (target.type === 'station') {
    const { kind } = target.station;
    const name = { pod: 'Home sweet pod', recycler: 'Recycling station', pad: 'Wildlife pickup' }[kind];
    const voice = ({ pod: 'home', recycler: 'recycler', pad: 'pickup' } as const)[kind];
    return { name, voice, detail: LINES[voice] };
  }
  if (target.type === 'home') {
    const names = { cradle: 'Charging cradle', monitor: 'Wildlife monitor', board: 'Little memories', bench: 'Workshop', slot: 'Nursery jar', vase: 'Your flower vase', window: 'A view of the scrub', door: 'Back outside' };
    const voice = ({ cradle: 'rest', monitor: 'wildlife', board: 'board', bench: 'workshop', slot: 'nursery',
      vase: 'vase', window: 'window', door: 'door' } as const)[target.item.kind];
    return { name: names[target.item.kind], detail: LINES[voice], voice };
  }
  const e = target.entity;
  if (e.kind === 'burrow') return { name: 'Gopher tortoise burrow', voice: 'burrow', detail: LINES.burrow };
  const voice: Clip = s.scanned.includes(e.species) ? `find-${e.species}` : 'inspect';
  const name = speciesName(e.species);
  if (voice === 'inspect') return { name, voice, detail: LINES.inspect };
  const history = 'tx' in e ? burnHistory(s, e.tx, e.ty) : '';
  if (e.kind === 'nativePlant') {
    const detail = isChoked(s, e)
      ? chokingVines(s, e).length ? 'Vines are blocking the sun. Free the leaves before you collect seeds.' : 'This plant needs sunlight. Pull the weeds around it first.'
      : e.burnedDay !== undefined && s.day - e.burnedDay < 3 ? 'New leaves are growing from roots that survived the fire!'
      : isRegrowing(s, e) ? 'Give this seedling two mornings to grow before you collect seeds.'
      : (e.bloomUntil ?? 0) >= s.day ? 'Blooming after the fire! Its berries come in double right now.'
      : 'Collect seeds for the nursery or a sprig for your vase.';
    return { name, voice: e.species === 'oak' && chokingVines(s, e).length ? 'busyOak' : voice,
      detail: `${detail} ${history}.` };
  }
  if (e.kind === 'invasivePlant') {
    const detail = e.species === 'airpotato' ? 'Snip the vine, bag the air potatoes and gently pull it free. You can stop and come back.'
      : e.species === 'pepper' ? `${e.hp} of ${INVASIVE_PLANTS.pepper.hp} stems left. Cut one at a time to let light through.`
      : e.species === 'cogon' ? 'Pull to make room fast. Dig to get the hidden stems that can grow back.'
      : 'Loosen the roots and lift this patch to give native plants space.';
    return { name, voice, detail };
  }
  if (e.kind === 'hazard') {
    if (e.species === 'thicket') return { name, voice, detail: `${e.hp > 1 ? `${e.hp} careful trims remaining. ` : ''}Trim branches to let the sun in. ${history}.` };
    return { name, voice, detail: `${e.hp > 1 ? `${e.hp} careful steps remaining. ` : ''}Clear the way so animals can move safely.` };
  }
  if (e.kind === 'nativeAnimal') return { name, voice, detail: 'Say hello or try taking a photo. Watch for a little surprise!' };
  if (e.species === 'iguana' && s.weather.kind === 'cold') return { name, voice, detail: 'The cold has slowed this lizard down. Let Scrub Bot help.' };
  return { name, voice, detail: 'Let Scrub Bot carry this animal to the wildlife team.' };
}
