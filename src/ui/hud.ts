import { eye, guideBook, helpLeaf, horn, notebook, pack, pause } from '../art/trail';
import { speciesName } from '../data/species';
import { bindVoice, listen, readingIn, stopReading } from './reading';
import { LINES, type Line } from '../data/lines';
import { taskLine } from '../systems/tasks';
import { audio } from '../audio';
import { BAG_CAPACITY, JAR_CAPACITY } from '../config';
import { ICON } from '../data/icons';
import { FIRST_RESCUE, VINE_ROOT, ZONE_NAME, ZoneId } from '../data/map';
import { batteryFraction } from '../systems/battery';
import { SEASON_NAME, calendar } from '../systems/calendar';
import { zoneHealth } from '../systems/habitat';
import { levelProgress } from '../systems/progress';
import { WEATHER } from '../systems/weather';
import { GameState, NATIVE_PLANTS } from '../systems/state';
import { tutorialActive } from '../systems/tutorial';
import { services } from '../services';
import { renderIcons } from './icons';
import { stage } from '../three/stage';

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, parent?: HTMLElement): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  parent?.appendChild(node);
  return node;
}

/** Signature plant on each area's trail marker. */
const ZONE_ICON: Record<ZoneId, string> = { base: 'pod0', sand: 'palmetto', oak: 'oak', rosemary: 'rosemary' };

export interface HudCallbacks {
  onGuide(): void;
  onMenu(): void;
  /** The Today list was opened. */
  onTasks?(): void;
}

export class Hud {
  readonly root: HTMLElement;
  private batteryFill: HTMLElement;
  private batteryText: HTMLElement;
  private dayText: HTMLElement;
  private levelText: HTMLElement;
  private levelFill: HTMLElement;
  private tasks: HTMLElement;
  private tasksButton: HTMLButtonElement;
  private packButton: HTMLButtonElement;
  private state?: GameState;
  private zone: ZoneId = 'base';
  private packPanel: HTMLElement;
  private contents: HTMLElement;
  private weather: HTMLElement;
  private frameStats?: HTMLElement;
  private rank: HTMLElement;
  private alert: HTMLElement;
  private greeting: HTMLElement;
  private hintCopy: HTMLElement;
  private hintButton: HTMLButtonElement;
  private hintTimer?: number;
  private zoneIcon: HTMLImageElement;
  private zoneFill: HTMLElement;
  private zoneWrap: HTMLElement;
  private zoneName: HTMLElement;
  private zoneHealth: HTMLElement;
  private message: HTMLElement;
  private work: HTMLElement;
  private hint: HTMLElement;
  private toastTimer: number | null = null;
  private guideBadge: HTMLElement;
  private cache = new Map<string, string>();
  readonly layer: HTMLElement;

  constructor(parent: HTMLElement, cb: HudCallbacks) {
    this.root = el('div', 'hud', parent);

    const top = el('div', 'topbar', this.root);
    const status = el('div', 'status', top);
    const battery = el('div', 'battery', status);
    battery.setAttribute('role', 'meter');
    battery.setAttribute('aria-label', 'Battery');
    this.batteryFill = el('div', 'battery-fill', battery);
    battery.insertAdjacentHTML('beforeend', '<svg viewBox="0 0 16 20" aria-hidden="true"><path fill="currentColor" d="M8 1h6L9 8h6L4 20l2-8H1Z"/></svg>');
    this.batteryText = el('span', 'battery-text', battery);
    this.dayText = el('div', 'day', status);
    const level = el('div', 'level', status);
    this.levelText = el('span', 'level-text', level);
    const tool = (parent: HTMLElement, name: string, art: string) => {
      const button = el('button', 'field-tool', parent);
      button.setAttribute('aria-label', name);
      button.title = name;
      button.innerHTML = art;
      return button;
    };
    const restore = tool(this.root, 'Show controls', eye);
    restore.classList.add('show-controls');
    restore.title = 'Show controls (H)';
    restore.addEventListener('click', () => this.hideControls(false));

    const inventory = el('div', 'inventory', top);
    this.packButton = tool(inventory, 'Backpack', pack + '<small></small>');
    this.packButton.dataset.hud = 'pack';
    this.tasksButton = tool(inventory, 'Today’s goals', notebook + '<small>Today</small>');
    this.tasksButton.dataset.tasks = '';
    this.tasksButton.classList.add('chip', 'today');
    this.packPanel = el('section', 'pack-panel', this.root);
    this.packPanel.setAttribute('aria-label', 'Backpack');
    this.zoneWrap = el('div', 'zone', this.packPanel);
    this.zoneIcon = el('img', 'zone-icon', this.zoneWrap);
    this.zoneIcon.alt = '';
    const caption = el('div', 'zone-caption', this.zoneWrap);
    this.zoneName = el('span', 'zone-name', caption);
    this.zoneHealth = el('span', 'zone-health', caption);
    const zb = el('div', 'zone-bar', this.zoneWrap);
    this.zoneFill = el('div', 'zone-fill', zb);

    if (stage && new URLSearchParams(location.search).has('fps')) {
      this.frameStats = el('div', 'frame-stats', this.packPanel);
    }
    this.weather = el('div', 'weather', this.packPanel);
    this.rank = el('div', 'rank', this.packPanel);
    const bar = el('div', 'level-bar', this.packPanel);
    this.levelFill = el('i', '', bar);
    el('h3', '', this.packPanel).textContent = 'In my pack';
    this.contents = el('div', 'pack-items', this.packPanel);
    this.greeting = el('div', 'zone-greeting', this.root);
    this.alert = el('div', 'fire-alert', this.root);
    this.alert.setAttribute('role', 'status');

    const buttons = el('div', 'buttons', top);
    const guide = tool(buttons, 'Field guide', guideBook + '<small>Guide</small>');
    guide.title = 'Field guide (G)';
    guide.dataset.hud = 'guide';
    this.guideBadge = el('span', 'badge', guide);
    guide.addEventListener('click', cb.onGuide);
    const sound = tool(buttons, 'Sound', horn + '<small>Sound</small>');
    const paintSound = () => {
      sound.setAttribute('aria-pressed', String(audio.soundOn));
    };
    paintSound();
    audio.onChange(paintSound);
    sound.addEventListener('click', () => {
      audio.unlock();
      audio.toggleAll();
    });
    tool(buttons, 'Menu', pause + '<small>Menu</small>').addEventListener('click', cb.onMenu);
    this.tasks = el('div', 'today-list', this.root);
    this.togglePanel();
    this.packButton.addEventListener('click', () => {
      this.togglePanel(this.packPanel.hidden ? 'pack' : undefined);
      audio.sfx('page');
    });
    this.tasksButton.addEventListener('click', () => {
      const open = this.tasks.hidden;
      this.togglePanel(open ? 'tasks' : undefined);
      audio.sfx('page');
      if (open) cb.onTasks?.();
    });
    window.addEventListener('pointerdown', e => {
      if (this.packPanel.hidden && this.tasks.hidden) return;
      if (!(e.target as Element).closest('.inventory, .pack-panel, .today-list')) this.togglePanel();
    }, true);
    window.addEventListener('keydown', e => {
      if ((this.packPanel.hidden && this.tasks.hidden) || document.querySelector('.overlay:not(.out)')) return;
      if (e.code === 'Escape') {
        e.stopPropagation();
        (this.packPanel.hidden ? this.tasksButton : this.packButton).focus();
        this.togglePanel();
      } else if (e.code === 'KeyG' || e.code === 'KeyE') this.togglePanel();
    }, true);

    this.hint = el('div', 'journey-hint', this.root);
    this.hintButton = tool(this.hint, 'Field hint', helpLeaf);
    this.hintCopy = el('div', 'hint-copy', this.hint);
    this.hintButton.addEventListener('click', () => this.expandHint(this.hintCopy.hidden));
    this.message = el('div', 'world-message', this.root);
    this.message.setAttribute('role', 'status');
    this.message.hidden = true;
    this.work = el('div', 'work-progress', this.root);
    this.work.hidden = true;
    // Layer for things that float over the canvas (radial menu).
    this.layer = el('div', 'float-layer', this.root);
    new ResizeObserver(() => {
      const below = top.offsetTop + top.offsetHeight + 7;
      this.root.style.setProperty('--below-topbar', `${below}px`);
      this.root.style.setProperty('--below-inventory', `${below}px`);
    }).observe(top);
  }

  get controlsHidden() { return this.root.classList.contains('view-only'); }

  /** Temporary while looking around. Interacting or leaving a scene always brings the tools back. */
  hideControls(hide: boolean): void {
    if (hide === this.controlsHidden) return;
    if (hide) {
      this.togglePanel();
      stopReading(this.root);
    }
    this.root.classList.toggle('view-only', hide);
  }

  private togglePanel(open?: 'tasks' | 'pack'): void {
    this.packPanel.hidden = open !== 'pack';
    this.packButton.setAttribute('aria-expanded', String(!this.packPanel.hidden));
    this.tasks.hidden = open !== 'tasks';
    this.tasksButton.setAttribute('aria-expanded', String(!this.tasks.hidden));
    if (this.tasks.hidden) {
      stopReading(this.tasks);
      this.tasks.replaceChildren();
    } else this.cache.delete('tasks');
    if (open && this.state) this.renderPanel(this.state, this.zone);
  }

  private expandHint(open: boolean): void {
    window.clearTimeout(this.hintTimer);
    this.hintCopy.hidden = !open;
    this.hintButton.setAttribute('aria-expanded', String(open));
    this.hintButton.title = open ? 'Tuck away hint' : 'Show hint';
    if (!open) stopReading(this.hint);
  }

  private set(key: string, value: string, apply: () => void) {
    if (this.cache.get(key) === value) return;
    this.cache.set(key, value);
    apply();
  }

  update(state: GameState, zone: ZoneId, guideNew: number): void {
    this.state = state;
    this.zone = zone;
    this.root.classList.toggle('inside-home', state.location === 'home');
    const frac = batteryFraction(state);
    const pct = Math.round(state.battery);
    this.set('battery', `${pct}/${state.batteryMax}`, () => {
      if (frac < .2 && this.batteryFill.dataset.level !== 'low') this.hideControls(false);
      this.batteryFill.style.width = `${frac * 100}%`;
      this.batteryFill.dataset.level = frac < 0.2 ? 'low' : frac < 0.45 ? 'mid' : 'high';
      this.batteryText.textContent = String(pct);
      this.batteryFill.parentElement?.setAttribute('aria-valuenow', String(pct));
      this.batteryFill.parentElement?.setAttribute('aria-valuemax', String(state.batteryMax));
      this.batteryFill.parentElement?.setAttribute('aria-valuemin', '0');
    });
    const cal = calendar(state.day);
    const sky = WEATHER[state.weather.kind];
    this.set('day', `${state.day}:${state.weather.kind}`, () => {
      this.dayText.textContent = `Day ${state.day}`;
      this.weather.innerHTML = renderIcons(`${ICON[cal.season]} ${SEASON_NAME[cal.season]}, year ${cal.year} · ${sky.icon} ${sky.name}`);
      this.dayText.setAttribute('aria-label', `${SEASON_NAME[cal.season]}, year ${cal.year}, day ${state.day}. ${sky.name}.`);
    });
    const lv = levelProgress(state);
    this.set('level', `${state.level}:${state.xp}`, () => {
      this.levelText.textContent = `Lv ${lv.level}`;
      this.rank.textContent = `Level ${lv.level} · ${lv.title} (${lv.into}/${lv.need} XP)`;
      this.levelFill.style.width = `${Math.min(100, (lv.into / Math.max(1, lv.need)) * 100)}%`;
    });

    this.set('place', `${zone}:${state.location}`, () => {
      this.greeting.hidden = state.location === 'home' || tutorialActive(state);
      if (this.greeting.hidden) return;
      this.greeting.textContent = ZONE_NAME[zone];
      this.greeting.animate([{ opacity: 1 }, { opacity: 1, offset: .76 }, { opacity: 0 }], 3500);
    });

    this.set('guide', String(guideNew), () => {
      this.guideBadge.textContent = guideNew > 0 ? String(guideNew) : '';
      this.guideBadge.hidden = guideNew === 0;
    });

    this.set('bag', String(state.bag), () => {
      const count = `${state.bag}/${BAG_CAPACITY}`;
      this.packButton.querySelector('small')!.textContent = count;
      this.packButton.title = `Backpack · Litter bag ${count}`;
      this.packButton.setAttribute('aria-description', `Litter bag ${count}`);
      this.packButton.classList.toggle('full', state.bag >= BAG_CAPACITY);
    });
    const fires = state.location === 'outside' ? state.fires.length : 0;
    this.set('fire', `${fires}:${state.water}:${state.waterMax}`, () => {
      if (fires) this.hideControls(false);
      this.alert.hidden = !fires;
      this.alert.innerHTML = fires ? renderIcons(`${ICON.fire} Fire × ${fires} · ${ICON.tank} Water ${state.water}/${state.waterMax}`) : '';
    });

    const goals = state.tasks ?? [];
    const done = goals.filter(t => t.done).length;
    this.set('goals', `${done}/${goals.length}`, () => {
      this.tasksButton.hidden = !goals.length;
      this.tasksButton.title = `Today’s goals · ${done}/${goals.length}`;
      this.tasksButton.setAttribute('aria-description', `${done} of ${goals.length} complete`);
      this.tasksButton.classList.toggle('done', done === goals.length);
      if (!goals.length && !this.tasks.hidden) this.togglePanel();
    });
    this.renderPanel(state, zone);

    const hint: Line | '' = state.location === 'home' || tutorialActive(state) ? ''
      : state.fires.length ? 'fireAlert'
      : !state.scanned.includes('cogon') && state.entities.some(e => e.kind === 'invasivePlant' && e.species === 'cogon') ? 'freeScan'
      : state.day === 1 && state.entities.some(e => e.kind === 'invasivePlant' && e.species === 'cogon' && e.tx >= FIRST_RESCUE.tx && e.tx <= FIRST_RESCUE.tx + 1 && e.ty >= FIRST_RESCUE.ty && e.ty <= FIRST_RESCUE.ty + 1) ? 'freePull'
      : state.entities.some(e => e.kind === 'invasivePlant' && e.tx === VINE_ROOT.tx && e.ty === VINE_ROOT.ty && e.species === 'airpotato') ? 'freeVine'
      : state.stats.planted === 0 ? 'freeGrow' : 'freeWild';
    this.set('hint', hint, () => {
      stopReading(this.hint);
      this.hint.hidden = !hint;
      if (!hint) return;
      this.expandHint(true);
      this.hintCopy.innerHTML = `<span>${LINES[hint]}</span>${listen}`;
      bindVoice(this.hint, hint, !this.controlsHidden && this.tasks.hidden && !document.querySelector('.overlay:not(.out)'));
      const tuck = () => {
        if (readingIn(this.hint) || this.hintCopy.contains(document.activeElement)) {
          this.hintTimer = window.setTimeout(tuck, 2000);
        } else this.expandHint(false);
      };
      if (hint !== 'fireAlert') this.hintTimer = window.setTimeout(tuck, 12000);
    });
  }

  private renderPanel(state: GameState, zone: ZoneId): void {
    if (!this.tasks.hidden) {
      const goals = state.tasks ?? [];
      const list = goals.map((t) => `<li class="${t.done ? 'done' : ''}">${t.done ? ICON.done : t.icon}<span>${t.label}</span><small>${t.done ? 'Done!' : `${t.progress}/${t.goal} · +${t.reward} ${t.reward === 1 ? 'part' : 'parts'}`}</small></li>`).join('');
      this.set('tasks', list, () => {
        const opening = !this.tasks.hasChildNodes();
        stopReading(this.tasks);
        this.tasks.innerHTML = renderIcons(`<div class="read-heading"><h3>Today’s goals</h3>${listen}</div><ul>${list}</ul>`);
        const left = goals.filter(t => !t.done).map(taskLine);
        bindVoice(this.tasks, left.length ? left : 'allGoals', opening);
      });
    }
    if (this.packPanel.hidden) return;

    if (this.frameStats && stage) {
      const { width, height } = stage.renderer.domElement;
      const fps = stage.frames.fps;
      const stats = `3D · ${fps ? fps + ' fps' : 'Measuring…'} · ${width} × ${height}`;
      if (this.frameStats.textContent !== stats) this.frameStats.textContent = stats;
    }

    // Scoring a habitat visits every native plant. Do that work only while the pack is open.
    const health = zone === 'base' ? null : zoneHealth(state, zone);
    this.set('zone', `${zone}:${health}:${state.location}`, () => {
      this.zoneIcon.src = services.icon(ZONE_ICON[zone]);
      this.zoneWrap.title = ZONE_NAME[zone];
      this.zoneName.textContent = zone === 'base' && state.location === 'home' ? 'Inside the pod' : ZONE_NAME[zone];
      this.zoneHealth.textContent = health === null ? '' : `${health}% restored`;
      this.zoneWrap.classList.toggle('no-bar', health === null);
      this.zoneFill.style.width = `${health ?? 0}%`;
      this.zoneFill.dataset.level = (health ?? 0) >= 65 ? 'good' : (health ?? 0) >= 35 ? 'mid' : 'low';
    });

    const items: string[] = [];
    const item = (art: string, name: string, count = '', full = false) =>
      items.push(`<div${full ? ' class="full"' : ''}>${art} <span>${name}</span> <b>${count}</b></div>`);
    const img = (key: string) => `<img src="${services.icon(key)}" alt="" />`;
    item(ICON.bag, 'Litter bag', `${state.bag}/${BAG_CAPACITY}`, state.bag >= BAG_CAPACITY);
    item(ICON.parts, 'Parts', String(state.parts));
    item(ICON.tank, 'Water', `${state.water}/${state.waterMax}`, !state.water);
    if (state.jar) item(ICON.jar, 'Anoles', `${state.jar}/${JAR_CAPACITY}`, state.jar >= JAR_CAPACITY);
    if (state.crate) item(img(state.crate.species), `${speciesName(state.crate.species)} in crate`);
    for (const p of NATIVE_PLANTS) {
      if (state.seeds[p]) item(img(p), `${speciesName(p)} seeds`, String(state.seeds[p]));
      if (state.seedlings[p]) item(img(p), `${speciesName(p)} seedlings`, String(state.seedlings[p]));
      if (state.sprigs[p]) item(img(`sprig_${p}`), `${speciesName(p)} sprigs`, String(state.sprigs[p]));
    }
    const inv = items.join('');
    this.set('inv', inv, () => (this.contents.innerHTML = renderIcons(inv)));
  }

  /** CSS px from the top of the screen covered by the topbar, inventory and (when it sits there) the coach. */
  topStack(): number {
    const bottom = (sel: string) => this.root.querySelector<HTMLElement>(sel)?.getBoundingClientRect().bottom ?? 0;
    return Math.max(bottom('.topbar'), bottom('.inventory'), services.coach?.inTopStack() ? bottom('.coach') : 0);
  }

  toast(text: string): void {
    if (this.toastTimer !== null) window.clearTimeout(this.toastTimer);
    this.message.textContent = text; this.message.hidden = false;
    this.toastTimer = window.setTimeout(() => { this.message.hidden = true; this.toastTimer = null; }, 5500);
  }

  private clearMessage(): void {
    if (this.toastTimer !== null) window.clearTimeout(this.toastTimer);
    this.toastTimer = null;
    this.message.hidden = true;
    this.message.textContent = '';
  }

  resetForNewGame(): void {
    this.clearMessage();
    stopReading(this.root);
    this.state = undefined;
    this.togglePanel();
    this.expandHint(false);
    this.setWork(null);
    this.cache.clear();
    this.hint.hidden = true;
  }

  setWork(text: string | null, duration = 0): void {
    this.work.hidden = text === null;
    if (text === null) return;
    this.work.style.setProperty('--work-duration', `${duration}ms`);
    this.work.innerHTML = renderIcons(`<span>${text}</span><div><i></i></div>`);
  }

  setVisible(on: boolean): void {
    // The HUD outlives the scenes. An outdoor goal announcement would
    // otherwise cover the door when a player rolls straight into the pod.
    this.clearMessage();
    this.hideControls(false);
    this.togglePanel();
    this.root.classList.toggle('hidden', !on);
  }
}
