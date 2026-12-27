import { describe, expect, it } from 'vitest';
import { STATIONS } from '../src/data/map';
import { currentLayout, UPGRADE_COST } from '../src/systems/home';
import { newGame } from '../src/systems/state';
import { performAction } from '../src/systems/actions';
import { blocked } from '../src/ui/targetInfo';
import { emptyGame, find } from './helpers';

describe('field instructions', () => {
  it('offers a specific guide page after scanning, separate from the field guide index', () => {
    const state = newGame(42);
    const entity = state.entities.find(e => e.kind === 'invasivePlant' && e.species === 'cogon')!;
    const target = { type: 'entity' as const, entity };
    expect(find(state, target, 'info')).toBeUndefined();
    performAction(state, find(state, target, 'scan')!);
    const page = find(state, target, 'info')!;
    expect(page.label).toBe('Guide page');
    const battery = state.battery;
    expect(performAction(state, page)).toMatchObject({ open: 'guide', guideId: 'cogon' });
    expect(state.battery).toBe(battery);
  });

  it('distinguishes an empty bag, a small sorting load and an empty animal carrier', () => {
    const state = emptyGame();
    const station = (kind: 'pad' | 'recycler') =>
      ({ type: 'station' as const, station: STATIONS.find(s => s.kind === kind)! });
    const recycler = station('recycler');
    expect(blocked(find(state, recycler, 'recycle')!)).toContain('empty');
    expect(blocked(find(state, station('pad'), 'dropoff')!)).toContain('Bring an invasive animal');
    state.bag = 1;
    expect(blocked(find(state, recycler, 'sort')!)).toContain('two pieces');
    expect(find(state, recycler, 'recycle')!.enabled).toBe(true);
  });

  it('names the needed species and parts at the workbench', () => {
    const state = emptyGame();
    state.parts = 0;
    const bench = { type: 'home' as const, item: currentLayout(state).find(it => it.kind === 'bench')! };
    const roomHint = () => blocked(find(state, bench, 'upgrade', 'room')!);
    expect(roomHint()).toContain('gopher tortoise');
    state.returned.push('tortoise');
    expect(roomHint()).toContain(String(UPGRADE_COST.room));
    state.homeLevel++;
    expect(roomHint()).toContain('Florida scrub-jay');
    state.homeLevel++;
    expect(roomHint()).toContain('biggest');
  });

  it('gives separate planting and flower advice, and notices a flat battery', () => {
    const state = emptyGame();
    const item = (kind: 'vase' | 'slot') => ({ type: 'home' as const, item: currentLayout(state).find(it => it.kind === kind)! });
    expect(blocked(find(state, item('vase'), 'arrange')!)).toContain('sprig');
    expect(blocked(find(state, item('slot'), 'sow')!)).toContain('seeds');
    state.seeds.oak = 1;
    state.battery = 0;
    expect(blocked(find(state, item('slot'), 'sow')!)).toContain('Recharge');
  });
});
