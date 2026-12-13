import { bindVoice, listen } from './reading';
import { LINES, type Line } from '../data/lines';
import { speciesName } from '../data/species';
import { ICON } from '../data/icons';
import { services } from '../services';
import { Action, getActions } from '../systems/actions';
import { GameState } from '../systems/state';
import { homeLayout } from '../data/home';
import { trayStage } from '../systems/nursery';
import { overlay } from './overlays';
import { renderIcons } from './icons';

export function showNursery(state: GameState, apply: (action: Action) => Promise<void>): Promise<void> {
  return new Promise(resolve => {
    const { root, close } = overlay('nursery', `<header class="nursery-head"><div><div class="eyebrow">Grow a plant</div><h2>Your little nursery</h2><p class="nursery-intro" role="status"></p></div>${listen}<button class="icon-btn" data-close aria-label="Close">${ICON.close}</button></header><div class="jar-grid"></div>`);
    let actions: Action[] = [], working = false;
    const thirsty = () => state.trays.some(t => t.seed && !t.watered && trayStage(t) !== 'ready');
    const ready = () => state.trays.some(t => trayStage(t) === 'ready');
    const say = (voice: Line) => {
      root.querySelector('.nursery-intro')!.textContent = LINES[voice];
      bindVoice(root, voice);
    };
    const layout = homeLayout(state.homeLevel, state.trays.length, state.vases.length);
    const paint = () => {
      actions = [];
      root.querySelector('.jar-grid')!.innerHTML = renderIcons(state.trays.map((tray, index) => {
        const stage = trayStage(tray), planted = !!tray.seed;
        const item = layout.find(it => it.kind === 'slot' && it.index === index)!;
        const options = getActions(state, { type: 'home', item });
        const buttons = options.map(a => { const n = actions.push(a) - 1; return `<button data-action="${n}" data-verb="${a.verb}" ${a.enabled ? '' : 'disabled'} aria-label="${a.label} in jar ${index + 1}">${a.icon} ${a.label}${a.cost ? ` · ${a.cost} energy` : ''}</button>`; }).join('');
        return `<article class="jar-card"><span class="jar-state ${planted && !tray.watered && stage !== 'ready' ? 'thirsty' : ''}">Jar ${index + 1} · ${stage === 'empty' ? 'Ready for a seed' : stage === 'ready' ? 'Ready to plant' : tray.watered ? 'Watered today' : 'Needs water'}</span><img src="${services.icon(`hydro_${stage}_${tray.watered ? 'wet' : 'dry'}`)}" alt="${stage} nursery jar"/><h3>${tray.seed ? speciesName(tray.seed) : 'Empty jar'}</h3><p>${planted ? `${Math.min(2, tray.growth)} / 2 watered nights` : 'Use seeds from a healthy native plant.'}</p>${buttons}</article>`;
      }).join(''));
    };
    const done = () => { close(); resolve(); };
    root.querySelector('[data-close]')!.addEventListener('click', done);
    root.addEventListener('keydown', e => { if (e.key === 'Escape') done(); });
    root.addEventListener('click', async e => {
      const button = (e.target as Element).closest<HTMLButtonElement>('[data-action]');
      if (!button || button.disabled || working) return;
      const action = actions[Number(button.dataset.action)];
      if (!action) return;
      working = true;
      try {
        await apply(action);
        if (root.classList.contains('out')) return;
        say(action.verb === 'water' ? (thirsty() ? 'thirsty' : 'nurseDone') : action.verb === 'pot' ? 'potted' : 'sproutSown');
        paint();
      } finally { working = false; }
    });
    paint();
    say(ready() ? 'nursePot' : thirsty() ? 'nurseWater' : Object.values(state.seeds).some(n => n > 0) ? 'nursery'
      : state.trays.some(t => t.seed) ? 'nurseDone' : 'noSeeds');
    root.querySelector<HTMLButtonElement>('[data-close]')!.focus({ preventScroll: true });
  });
}
