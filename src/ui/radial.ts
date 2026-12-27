// A stable, labelled action tray. World targets stay visible instead of hiding behind a ring.
import { bindVoice, listen, stopReading } from './reading';
import { blocked, type TargetInfo } from './targetInfo';
import { audio } from '../audio';
import { ICON } from '../data/icons';
import { Action } from '../systems/actions';
import { services } from '../services';
import { renderIcons } from './icons';

const safe = (s: string) => s.replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch]!);

export class RadialMenu {
  private root: HTMLElement;
  private actions: Action[] = [];
  private onPick: ((a: Action) => void) | null = null;
  private onClose: (() => void) | null = null;
  private context: TargetInfo = { name: '', detail: '', voice: 'inspect' };
  private key = '';
  open = false;
  readonly inset = { bottom: 0, right: 0 };
  private readonly measure: ResizeObserver;

  constructor(parent: HTMLElement) {
    this.root = document.createElement('div');
    this.root.className = 'radial action-dock';
    this.root.hidden = true;
    parent.appendChild(this.root);
    // The action tray can wrap, change as a job finishes, or move to the side
    // on rotation. Measure only layout changes, never during the render loop.
    this.measure = new ResizeObserver(() => {
      if (!this.open) return;
      const box = this.root.getBoundingClientRect();
      const side = innerHeight <= 540 && innerWidth > innerHeight;
      this.inset.bottom = side ? 0 : Math.max(0, innerHeight - box.top);
      this.inset.right = side ? Math.max(0, innerWidth - box.left) : 0;
    });
    this.measure.observe(this.root);
    const activate = (e: Event) => {
      const button = (e.target as Element).closest<HTMLElement>('button');
      if (!button || button.hasAttribute('data-listen')) return;
      e.stopPropagation(); e.preventDefault();
      if (button.hasAttribute('data-close-action')) { this.onClose?.(); return; }
      if (button.dataset.i !== undefined) this.pick(Number(button.dataset.i));
    };
    // A swipe through a long list should scroll without spending energy.
    // A cancelled touch never produces a click. Keep immediate mouse input.
    let mouseDown = false;
    this.root.addEventListener('pointerdown', e => {
      mouseDown = !e.pointerType || e.pointerType === 'mouse';
      if (mouseDown && e.button === 0) activate(e);
    });
    this.root.addEventListener('click', e => {
      if (!e.detail || !mouseDown) activate(e);
    });
  }

  show(actions: Action[], onPick: (a: Action) => void, context = this.context, onClose?: () => void): void {
    this.onPick = onPick; this.onClose = onClose ?? this.onClose; this.context = context;
    this.open = true; this.root.hidden = false;
    this.setActions(actions);
  }

  setActions(actions: Action[]): void {
    this.actions = actions;
    const key = `${this.context.name}|${this.context.detail}|${this.context.voice}|` + actions.map(a => `${a.verb}${a.param}${a.enabled}${a.block}${a.needLevel}${a.blockTex}${a.cost}${a.parts}`).join('|');
    if (key === this.key) return;
    stopReading(this.root);
    this.key = key;
    this.root.innerHTML = renderIcons(`<section class="action-panel" aria-label="Actions for ${safe(this.context.name)}">
      <header><div><h2>${safe(this.context.name)}</h2><p>${safe(this.context.detail)}</p></div>${listen}<button class="action-close" data-close-action aria-label="Dismiss actions"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5 5 19" stroke="currentColor" stroke-width="3.5" stroke-linecap="round"/></svg></button></header>
      <div class="action-options">${actions.map((a, i) => {
        const icon = a.tex ? `<img class="tex" src="${services.icon(a.tex)}" alt=""/><span class="verb">${a.icon}</span>` : `<span class="emoji">${a.icon}</span>`;
        const cost = a.parts !== undefined ? `${ICON.parts} ${a.parts} ${a.parts === 1 ? 'part' : 'parts'}` : a.cost ? `${ICON.battery} ${a.cost} energy` : '';
        return `<button class="rbtn${a.enabled ? '' : ' off'}" data-i="${i}" data-verb="${a.verb}" aria-label="${safe(a.label)}" aria-disabled="${!a.enabled}" aria-describedby="action-cost-${i}" title="${safe(a.enabled ? a.label : blocked(a))}"><span class="action-art">${icon}</span><span class="action-label">${safe(a.label)}</span><span class="action-cost" id="action-cost-${i}">${a.enabled ? cost : safe(blocked(a))}</span><span class="kbd">${i + 1}</span></button>`;
      }).join('')}</div><p class="action-hint" role="status"></p></section>`);
    bindVoice(this.root, this.context.voice, false);
    requestAnimationFrame(() => this.root.classList.add('in'));
  }

  pick(i: number): void {
    const action = this.actions[i];
    if (!action) return;
    if (!action.enabled) {
      audio.sfx('nope');
      this.root.querySelector<HTMLElement>('.action-hint')!.textContent = blocked(action);
      return;
    }
    this.onPick?.(action);
  }

  hide(): void { stopReading(this.root); this.open = false; this.root.hidden = true; this.root.classList.remove('in'); this.key = ''; }
  destroy(): void { this.measure.disconnect(); stopReading(this.root); this.root.remove(); }
}
