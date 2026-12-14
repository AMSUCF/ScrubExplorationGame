import { artUrl, portraitUrl } from '../art/url';
import { fieldLens } from '../three/fieldLens';
import { LINES, morningLines, type Line, type Clip } from '../data/lines';
import { taskLine } from '../systems/tasks';
import { bindVoice, listen, stopReading } from './reading';
import { ICON } from '../data/icons';
import { CATEGORY_LABEL, Category, GUIDE, GUIDE_BY_ID, GuideEntry, NativeAnimalId, SpeciesId, speciesName } from '../data/species';
import { NightSummary } from '../systems/dayCycle';
import { zoneHealth } from '../systems/habitat';
import { NATIVE_ANIMALS, canArrive, speciesNeeds, trend } from '../systems/population';
import { GameState, Postcard } from '../systems/state';
import type { LevelUp } from '../systems/progress';
import { audio } from '../audio';
import { services } from '../services';
import { setInputEnabled } from './input';
import { renderIcons } from './icons';
import { MAP_H, MAP_W } from '../config';
import { ZONE_NAME } from '../data/map';
import { SEASON_NAME, SEASON_NOTE, calendar } from '../systems/calendar';
import { FIRE_STATE_INFO, FireState, fireState, tileIndex, zoneFire, zoneOf } from '../systems/fire';
import { incursionPressure } from '../systems/incursion';
import { levelProgress } from '../systems/progress';
import { WEATHER } from '../systems/weather';
import { setTutorialTips, tutorialActive, tutorialUnfinished } from '../systems/tutorial';

export type IconSource = (key: string) => string;

let openCount = 0;
const icon: IconSource = (key) => services.icon(key);

export function overlay(className: string, html: string): { root: HTMLElement; close: () => void } {
  stopReading();
  const root = document.createElement('div');
  root.className = `overlay ${className}`;
  root.innerHTML = `<div class="card" role="dialog" aria-modal="true" aria-label="${className === 'title' ? 'Scrub Bot' : className}">${renderIcons(html)}</div>`;
  root.addEventListener('keydown', (e) => {
    if (e.key !== 'Tab') return;
    const buttons = [...root.querySelectorAll<HTMLElement>('button:not([disabled]), [tabindex="0"]')].filter((b) => !b.closest('[hidden]'));
    const first = buttons[0], last = buttons[buttons.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last?.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first?.focus(); }
  });
  document.body.appendChild(root);
  root.addEventListener('click', (e) => {
    if ((e.target as HTMLElement).closest('button')) audio.sfx('click');
  });
  openCount++;
  setInputEnabled(false);
  let closed = false;
  const close = () => {
    if (closed) return;
    closed = true;
    stopReading(root);
    root.classList.add('out');
    setTimeout(() => root.remove(), 180);
    openCount--;
    if (openCount === 0) setInputEnabled(true);
  };
  requestAnimationFrame(() => root.classList.add('in'));
  return { root, close };
}

export function isOverlayOpen(): boolean {
  return openCount > 0;
}

function escape(s: string): string {
  return s.replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch]!);
}

function focusFirst(root: HTMLElement) {
  root.querySelector<HTMLButtonElement>('button:not([hidden]):not([disabled])')?.focus({ preventScroll: true });
}

function onEscape(root: HTMLElement, close: () => void) {
  root.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') close();
  });
}

const img = (key: string, cls = '') => `<img class="${cls}" src="${icon(key)}" alt="" />`;

/** Wordless confirm: the first tap arms the button (it wiggles and shows ❗), the second commits. */
function armable(btn: HTMLElement): boolean {
  if (btn.classList.contains('armed')) return true;
  btn.classList.add('armed');
  setTimeout(() => btn.classList.remove('armed'), 2500);
  return false;
}

// --- title ------------------------------------------------------------------------------

export type TitleChoice = { start: 'continue' } | { start: 'story' } | { start: 'new'; tutorial: boolean };

/** How to begin a new game: with the guided first days, or straight in. Resolves null for Back. */
export function chooseBeginning(): Promise<boolean | null> {
  return new Promise((resolve) => {
    const { root, close } = overlay(
      'begin',
      `<div class="read-heading"><div class="eyebrow">${ICON.sparkle} A fresh beginning</div>${listen}</div>
       <h2>How would you like to begin?</h2>
       <p class="begin-lede">${LINES.begin}</p>
       <div class="begin-options">
         <button class="begin-option guided" data-begin="tutorial" aria-label="Start with the tutorial">
           <img src="${icon('robot')}" alt="" />
           <span class="begin-copy"><b>Show me around</b><small>Let Scrub Bot guide your first three days.</small><em>${ICON.heart} Best for first-time helpers</em></span>
         </button>
         <button class="begin-option" data-begin="free" aria-label="Start without the tutorial">
           <img src="${icon('pod0')}" alt="" />
           <span class="begin-copy"><b>I know the way</b><small>Explore at your own pace with hints and a field guide.</small></span>
         </button>
       </div>
       <button class="begin-back" data-begin="back" aria-label="Back">${ICON.back}<span>Back</span></button>`,
    );
    bindVoice(root, 'begin');
    root.querySelector('.card')?.setAttribute('aria-label', 'How would you like to begin?');
    const done = (pick: boolean | null) => {
      close();
      resolve(pick);
    };
    root.addEventListener('click', (e) => {
      const act = (e.target as HTMLElement).closest<HTMLElement>('[data-begin]')?.dataset.begin;
      if (act === 'tutorial' || act === 'free') done(act === 'tutorial');
      else if (act === 'back') done(null);
    });
    onEscape(root, () => done(null));
    root.querySelector<HTMLButtonElement>('[data-begin]')?.focus({ preventScroll: true });
  });
}

export function showTitle(hasSave: boolean): Promise<TitleChoice> {
  return new Promise((resolve) => {
    const in3D = document.documentElement.classList.contains('in-3d');
    const { root, close } = overlay(
      'title',
      `${in3D ? '' : `<picture>
         <source media="(max-aspect-ratio: 65/100)" srcset="${artUrl('splash-tall.webp')}" />
         <source media="(max-aspect-ratio: 94/100)" srcset="${artUrl('splash-tablet.webp')}" />
         <img class="title-landscape" src="${artUrl('splash.webp')}" alt="" />
       </picture>`}
       <div class="title-wash"></div>
       <div class="title-controls">
         <button class="title-story" data-act="story" aria-label="Watch opening story"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><rect x="2" y="4" width="20" height="16" rx="4"/><path fill="currentColor" stroke="none" d="M10 7.5 17 12 10 16.5Z"/></svg>Story</button>
         <button class="icon-btn title-sound" data-act="sound" aria-label="Sound" aria-pressed="${audio.soundOn}">${audio.soundOn ? ICON.sound : ICON.mute}</button>
         <button class="icon-btn" data-act="help" aria-label="How to play">?</button>
       </div>
       <main class="title-copy">
         <h1 aria-label="Scrub Bot"><span data-word="Scrub">Scrub</span><span data-word="Bot">Bot</span>
           <svg aria-hidden="true" class="sprout" viewBox="0 0 110 90" fill="#8cce47" stroke="#143f37" stroke-width="7" stroke-linejoin="round" stroke-linecap="round">
            <path d="M49 80Q58 48 68 39M54 63Q45 46 35 43" fill="none"/>
            <path d="M56 53Q50 7 104 7Q103 53 56 53Z"/><path d="M48 53Q44 22 6 23Q11 56 48 53Z" fill="#bee94e"/>
            <path d="M56 53L79 31M48 53L30 40" stroke-width="4"/>
           </svg>
         </h1>
         <p class="title-description">A Florida scrub adventure</p>
         <div class="title-actions">
           <button class="primary title-start" data-act="${hasSave ? 'continue' : 'new'}" aria-label="${hasSave ? 'Continue' : 'Start'}"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M5 4Q5 1 8 2L21 10Q24 12 21 14L8 22Q5 23 5 20Z"/></svg>${hasSave ? 'Continue' : 'Play'}</button>
           ${hasSave ? '<button class="title-new" data-act="new" aria-live="polite">New game</button>' : ''}
         </div>
       </main>`,
    );
    let choosing = false;
    root.addEventListener('click', async (e) => {
      const btn = (e.target as HTMLElement).closest<HTMLElement>('[data-act]');
      const act = btn?.dataset.act;
      if (choosing) return;
      if (act === 'help') {
        const help = overlay('instructions', `<div class="read-heading"><h2>How to play</h2>${listen}</div>
          <p>${LINES.help}</p>
          <p>Pick up litter and pull weeds to help wildlife come home.</p>
          <p>Sleep in the pod to recharge. Your game saves here as you play.</p>
          ${in3D ? '<p><b>Look around.</b> Use the camera arrows to turn and the magnifier to change your view. On a keyboard, use Q, R and V.</p>' : ''}
          <button class="primary" data-close>Got it</button>`);
        bindVoice(help.root, 'help');
        const done = () => { help.close(); btn?.focus(); };
        help.root.querySelector('[data-close]')!.addEventListener('click',done);
        onEscape(help.root, done);
        focusFirst(help.root);
        return;
      }
      if (act === 'sound') {
        audio.unlock();
        audio.toggleAll();
        const on = audio.soundOn;
        btn!.innerHTML = renderIcons(on ? ICON.sound : ICON.mute);
        btn!.setAttribute('aria-pressed', String(on));
        return;
      }
      if (act === 'new' && hasSave && !armable(btn!)) {
        btn!.textContent = 'Tap again to reset';
        setTimeout(() => {
          if (!root.isConnected) return;
          btn!.textContent = 'New game';
        }, 2500);
        return;
      }
      if (act === 'story' || act === 'continue') {
        close();
        resolve({ start: act });
      } else if (act === 'new') {
        choosing = true;
        const tutorial = await chooseBeginning();
        choosing = false;
        if (tutorial === null) {
          btn?.classList.remove('armed');
          if (btn && hasSave) btn.textContent = 'New game';
          btn?.focus({ preventScroll: true });
          return;
        }
        close();
        resolve({ start: 'new', tutorial });
      }
    });
    root.tabIndex = -1;
    root.focus({ preventScroll: true });
    root.addEventListener('keydown', (e) => {
      if (e.target !== root || e.repeat || (e.code !== 'Enter' && e.code !== 'Space')) return;
      e.preventDefault();
      root.querySelector<HTMLButtonElement>('.title-start')!.click();
    });
  });
}

// --- field guide (text) ------------------------------------------------------------------

export function showDiscovery(id: SpeciesId): Promise<void> {
  const g = GUIDE_BY_ID[id];
  audio.sfx('discovery', { delay: 0.2 });
  return new Promise((resolve) => {
    const { root, close } = overlay(
      'discovery',
      `<div class="read-heading"><div class="eyebrow">${ICON.sparkle} ${CATEGORY_LABEL[g.category]}</div>${listen}</div>
       <img class="hero" src="${icon(id)}" alt="" />
       ${discoveryText(g)}
       <button class="primary" data-close aria-label="Close">Got it</button>`,
    );
    const page: Clip[] = [`find-${id}`];
    const release = fieldLens(root, g, page);
    bindVoice(root, page);
    const done = () => {
      release();
      close();
      resolve();
    };
    root.querySelector('[data-close]')!.addEventListener('click', done);
    onEscape(root, done);
    root.querySelector<HTMLButtonElement>('[data-close]')!.focus({ preventScroll: true });
  });
}

function discoveryText(g: GuideEntry): string {
  return `<h2>${escape(g.name)}</h2>
    <p class="field-fact">${escape(g.facts[0])}</p>
    <p class="helped"><b>How to help</b>${escape(g.helped)}</p>`;
}

const CATEGORY_ORDER: Category[] = ['nativeAnimal', 'nativePlant', 'burrowGuest', 'invasivePlant', 'invasiveAnimal', 'hazard', 'scrubForce'];

export function showFieldGuide(state: GameState, openId?: SpeciesId): Promise<void> {
  audio.sfx('page');
  return new Promise((resolve) => {
    const found = GUIDE.filter((g) => state.scanned.includes(g.id)).length;
    const sections = CATEGORY_ORDER.map((cat) => {
      const items = GUIDE.filter((g) => g.category === cat)
        .map((g, i) => {
          const known = state.scanned.includes(g.id);
          return `<button class="entry${known ? '' : ' unknown'}" data-id="${g.id}" aria-label="${known ? escape(g.name) : `Unknown · ${CATEGORY_LABEL[cat]} ${i + 1}`}">
            <img src="${icon(g.id)}" alt="" /><span>${known ? escape(g.name) : '?'}</span></button>`;
        })
        .join('');
      return `<h3>${CATEGORY_LABEL[cat]}</h3><div class="grid">${items}</div>`;
    }).join('');
    const { root, close } = overlay(
      'guide',
      `<div class="guide-head"><h2>${ICON.info} Field guide</h2><span class="count">${found}/${GUIDE.length}</span>
         <button class="icon-btn" data-close aria-label="Close">✕</button></div>
       <div class="guide-body">${sections}</div>
       <div class="detail" hidden></div>`,
    );
    const detail = root.querySelector<HTMLElement>('.detail')!;
    const body = root.querySelector<HTMLElement>('.guide-body')!;
    const card = root.querySelector<HTMLElement>('.card')!;
    let scroll = 0;
    let release: (() => void) | undefined;
    let returnTo: HTMLButtonElement | null = null;
    const openDetail = (id: SpeciesId) => {
      release?.();
      stopReading(detail);
      const g = GUIDE_BY_ID[id];
      const known = state.scanned.includes(id);
      const hint = guideHint(g, state);
      const page: Clip[] = known ? [`find-${id}`, `more-${id}`] : [hint];
      returnTo = body.querySelector(`[data-id="${id}"]`);
      detail.innerHTML = renderIcons(`<div class="read-heading">
          <button class="back" data-back aria-label="Back">← Back</button>${listen}</div>
        <img class="hero${known ? '' : ' unknown'}" src="${icon(id)}" alt="" />
        ${known ? `${discoveryText(g)}
          <div class="field-extra"><h3>Did you know?</h3>
            <p>${escape(g.facts.slice(1).join(' '))}</p>
            ${g.sci ? `<p class="sci">Scientific name · <i>${escape(g.sci)}</i></p>` : ''}</div>`
        : `<h2>Field clue</h2><p class="field-fact">${LINES[hint]}</p>
          ${g.category === 'nativeAnimal' && hint !== 'ready' ? needsRow(state, id as NativeAnimalId, true) : ''}`}`);
      if (known) release = fieldLens(detail, g, page);
      detail.hidden = false;
      body.hidden = true;
      card.scrollTop = 0;
      bindVoice(detail, page);
      focusFirst(detail);
    };
    const back = () => {
      stopReading(detail);
      release?.(); release = undefined;
      detail.hidden = true;
      body.hidden = false;
      card.scrollTop = scroll;
      returnTo?.focus({ preventScroll: true });
    };
    const done = () => {
      release?.();
      close();
      resolve();
    };
    root.addEventListener('click', (e) => {
      const target = e.target as HTMLElement;
      if (target.closest('[data-close]')) return done();
      if (target.closest('[data-back]')) return back();
      const id = target.closest<HTMLElement>('.entry')?.dataset.id as SpeciesId | undefined;
      if (id) {
        scroll = card.scrollTop;
        openDetail(id);
      }
    });
    if (openId) openDetail(openId);
    else focusFirst(root);
    onEscape(root, () => detail.hidden ? done() : back());
  });
}

function guideHint(g: GuideEntry, state: GameState): Line {
  if (g.category === 'nativeAnimal') {
    const animal = g.id as NativeAnimalId;
    return canArrive(state, animal) ? 'ready' : `${animal}Hint`;
  }
  if (g.category === 'burrowGuest') return 'lookInBurrow';
  if (g.id === 'edge') return 'lookAtEdge';
  if (g.id === 'storm') return 'lookForStorm';
  if (g.id === 'fire') return 'lookForFire';
  return 'unknown';
}

// --- wildlife pictograms --------------------------------------------------------------------

/** Picture row of what a species still needs (or a heart if it's content). */
function needsRow(state: GameState, species: NativeAnimalId, arrivalOnly = false): string {
  const needs = speciesNeeds(state, species).filter((n) => !n.met && (!arrivalOnly || n.forArrival));
  if (needs.length === 0) return `<span class="needs ok">${ICON.heart} ${arrivalOnly ? 'This habitat is ready for a new neighbor.' : 'Everything this neighbor needs is here.'}</span>`;
  const seen = new Set<string>();
  return `<span class="needs">${needs
    .filter((n) => !seen.has(n.label) && seen.add(n.label))
    .map((n) => `<span class="need">${img(n.icon)}<span>${escape(n.label)}</span></span>`)
    .join('')}</span>`;
}

function sparkline(state: GameState, species: NativeAnimalId): string {
  const pts = state.history.map((h) => h.pop[species] ?? 0);
  if (pts.length < 2) return '<svg class="spark" viewBox="0 0 80 24"></svg>';
  const max = Math.max(1, ...pts);
  const step = 80 / (pts.length - 1);
  const coords = pts.map((p, i) => `${(i * step).toFixed(1)},${(22 - (p / max) * 20).toFixed(1)}`).join(' ');
  return `<svg class="spark" viewBox="0 0 80 24" aria-hidden="true">
    <polyline points="0,22 ${coords} 80,22" class="area" />
    <polyline points="${coords}" class="line" /></svg>`;
}

function postcardHtml(p: Postcard): string {
  const mark =
    p.kind === 'adopted' ? `${ICON.enter}${ICON.heart}` : p.kind === 'anoles' ? `×${p.count} ${ICON.lab}` : ICON.truck;
  return `<div class="postcard-pic" title="${p.name ?? speciesName(p.species)}">
    ${img(p.species, 'pc-animal')}<span class="pc-mark">${mark}</span><span class="pc-day">${ICON.day}${p.day}</span></div>`;
}

export function showMorning(summary: NightSummary, state: GameState): Promise<void> {
  return new Promise((resolve) => {
    const greeting = morningLines(summary);
    const captions = greeting.map(line => {
      const jay = line.startsWith('jay-');
      return `<div class="morning-line"><img src="${portraitUrl(jay ? 'jay' : 'robot')}" alt="${jay ? 'Florida Scrub-Jay' : 'Scrub Bot'}"/>${LINES[line]}</div>`;
    }).join('');
    const tiles: string[] = [];
    for (const sp of summary.arrived) tiles.push(`<div class="tile star">${img(sp)}<span>${ICON.star}</span><small>Welcome home,<br>${escape(speciesName(sp))}!</small></div>`);
    for (const p of summary.pops) {
      if (p.arrived) continue;
      tiles.push(`<div class="tile">${img(p.species)}<span>${p.to > p.from ? ICON.up : ICON.down}${p.to}</span><small>${p.to > p.from ? 'A growing family' : 'Needs a little care'}</small></div>`);
    }
    const f = summary.fire;
    if (f) {
      tiles.push(`<div class="tile fire">${img('ui_fire')}<span>${f.renewed}</span><small>Patches of scrub renewed by fire</small></div>`);
      if (f.thickets) tiles.push(`<div class="tile">${img('thicket')}<span>−${f.thickets}</span><small>Thickets opened by fire</small></div>`);
      if (f.lost) tiles.push(`<div class="tile warn">${img('resprout')}<span>−${f.lost}</span><small>Young plants needed more time</small></div>`);
    }
    if (summary.sprouts.natives) tiles.push(`<div class="tile star">${img('rosemary')}<span>+${summary.sprouts.natives}</span><small>Rosemary sprouted in the fresh ash</small></div>`);
    if (summary.sprouts.invasives) tiles.push(`<div class="tile warn">${img('cogon')}<span>+${summary.sprouts.invasives}</span><small>Old roots sprouted again</small></div>`);
    if (summary.ready > 0) tiles.push(`<div class="tile">${img('hydro_ready_wet')}<span>×${summary.ready}</span><small>Ready to pot up</small></div>`);
    else if (summary.grew > 0) tiles.push(`<div class="tile">${img('hydro_sprout_wet')}<span>${ICON.up}</span><small>Your seeds are growing</small></div>`);
    if (summary.unwatered > 0) tiles.push(`<div class="tile warn">${img('hydro_sown_dry')}<span>${ICON.water}${ICON.bang}</span><small>Water these each day</small></div>`);
    if (summary.soaked > 0) tiles.push(`<div class="tile">${img('ui_rain')}<span>${ICON.up}${summary.soaked}</span><small>Rain helped your plantings grow</small></div>`);
    if (summary.spread > 0) tiles.push(`<div class="tile warn">${img('cogon')}<span>+${summary.spread}</span><small>Cogon crept outward</small></div>`);
    // Newcomers from beyond the edge, grouped by kind.
    const arrivals = new Map<string, number>();
    for (const a of summary.arrivals) arrivals.set(a.species, (arrivals.get(a.species) ?? 0) + 1);
    for (const [sp, n] of arrivals) tiles.push(`<div class="tile edge">${img(sp)}<span>+${n}</span><small>Blew in from the edge</small></div>`);
    if (summary.thickets) tiles.push(`<div class="tile warn">${img('thicket')}<span>+${summary.thickets}</span><small>Thick bushes are filling in gaps</small></div>`);

    const w = WEATHER[summary.weather.kind], tomorrow = WEATHER[summary.forecast];
    const cal = calendar(summary.day);
    const season = summary.season
      ? `<div class="season-banner"><b>${ICON[summary.season]} ${SEASON_NAME[summary.season]}${cal.dayOfSeason === 1 && cal.season === 'spring' ? `, year ${cal.year}` : ''}</b>${escape(SEASON_NOTE[summary.season])}</div>`
      : '';
    const win = summary.wonTonight
      ? `<div class="win"><div class="win-neighbors">${NATIVE_ANIMALS.map(a => `<img src="${icon(a)}" alt="${speciesName(a)}"/>`).join('')}</div>
          ${ICON.heart} Keep exploring together!</div>`
      : '';
    const goals = summary.tasks.length
      ? `<div class="goals"><h3>${ICON.task} Today’s little list</h3><ul>${summary.tasks.map((t) => `<li>${t.icon} ${escape(t.label)} <small>(+${t.reward} parts)</small></li>`).join('')}</ul></div>`
      : '';
    const lv = levelProgress(state);
    const quiet = tiles.length === 0 && summary.postcards.length === 0 ? `<p class="pict">🌙 ${ICON.sparkle}</p>` : '';
    const { root, close } = overlay(
      'morning',
      `<div class="read-heading"><div class="morning-heading">${captions}</div>${listen}</div><div class="sunrise">${ICON[cal.season]}<b>Day ${summary.day}</b></div>
       <div class="forecast"><span>${w.icon} ${escape(w.name)} · ${escape(w.note)}</span><span>Tomorrow ${tomorrow.icon} ${escape(tomorrow.name)}</span></div>
       ${season}
       ${win}
       <div class="tiles">${tiles.join('')}</div>
       ${quiet}
       <div class="postcards">${summary.postcards.map(postcardHtml).join('')}</div>
       ${goals}
       <div class="level-line">${ICON.level} Level ${lv.level} · ${escape(lv.title)} · ${lv.into}/${lv.need} care points</div>
       <div class="mini-health">${(['sand', 'oak', 'rosemary'] as const)
         .map((z) => `<span>${img(z === 'sand' ? 'palmetto' : z)}<i style="width:${zoneHealth(state, z)}%"></i></span>`)
         .join('')}</div>
       <button class="primary" data-close aria-label="Start the day">▶ Start the day</button>`,
    );
    bindVoice(root, [...greeting, ...summary.tasks.map(taskLine)]);
    const done = () => {
      close();
      resolve();
    };
    root.querySelector<HTMLButtonElement>('[data-close]')!.focus({ preventScroll: true });
    root.querySelector('[data-close]')!.addEventListener('click', done);
  });
}

const FIRE_COLORS: Record<FireState | 'base' | 'burning', string> = { recovering: '#3f5f4a', young: '#6f9a6a', ready: '#d9b45a', overdue: '#d9734f', base: '#9a8f74', burning: '#ff5a2a' };

/** A small map of the scrub coloured by time since fire. */
function fireMap(state: GameState): string {
  const step = 2, cols = Math.floor((MAP_W - 2) / step), rows = Math.floor((MAP_H - 2) / step);
  const cells: string[] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const tx = 1 + c * step, ty = 1 + r * step;
      if (zoneOf(tx, ty) === 'base') { cells.push('<i class="base"></i>'); continue; }
      const burning = state.fires.some((f) => Math.abs(f.tx - tx - 0.5) <= 1 && Math.abs(f.ty - ty - 0.5) <= 1);
      const age = state.day - state.burned[tileIndex(tx, ty)];
      cells.push(`<i class="${burning ? 'burning' : fireState(age)}"></i>`);
    }
  }
  const legend = (['recovering', 'young', 'ready', 'overdue'] as FireState[]).map((k) => `<span style="--c:${FIRE_COLORS[k]}">${FIRE_STATE_INFO[k].name}</span>`).join('');
  return `<div class="fire-map" style="--cols:${cols};--ratio:${cols}/${rows}" role="img" aria-label="Map of the scrub coloured by time since fire">${cells.join('')}</div><div class="fire-legend">${legend}</div>`;
}

export function showMonitor(state: GameState): Promise<void> {
  return new Promise((resolve) => {
    const rows = NATIVE_ANIMALS.map((sp) => {
      const pop = state.populations[sp] ?? 0;
      const back = pop > 0;
      const t = trend(state, sp);
      const arrow = t > 0 ? ICON.up : t < 0 ? ICON.down : '';
      return `<div class="mon-row${back ? '' : ' away'}" data-animal="${sp}"><div class="mon-listen">${img(sp, back ? 'mon-animal' : 'mon-animal unknown')}${listen}</div>
        <div class="mon-details"><div class="mon-identity"><h3>${escape(speciesName(sp))}</h3><b class="mon-pop">${back ? `${pop} ${pop === 1 ? 'neighbor' : 'neighbors'} ${arrow}` : 'Not home yet'}</b><span>${back ? `${state.sightings[sp] ?? 0} sightings` : 'How to welcome them'}</span></div>
        ${needsRow(state, sp, !back)}${back ? sparkline(state, sp) : ''}</div></div>`;
    }).join('');
    const zones = (['sand', 'oak', 'rosemary'] as const)
      .map((z) => {
        const h = zoneHealth(state, z);
        const fire = zoneFire(state, z);
        return `<div class="mon-zone">${img(z === 'sand' ? 'palmetto' : z)}<span>${ZONE_NAME[z]}</span><span class="bar"><i style="width:${h}%"></i></span><b>${h}% restored</b><span class="fire-state">${ICON.fire} Last fire about ${fire.age} days ago · ${FIRE_STATE_INFO[fire.state].name}${fire.overdue > 0.15 ? ` · ${Math.round(fire.overdue * 100)}% overdue` : ''}</span></div>`;
      })
      .join('');
    const pressure = incursionPressure(state);
    const lv = levelProgress(state);
    const s = state.stats;
    const { root, close } = overlay(
      'monitor',
      `<div class="screen">
         <div class="monitor-heading"><div><div class="eyebrow">Day ${state.day} · Wildlife</div><h2>Our little neighbors</h2><p>${LINES.wildlife}</p></div>
           ${listen}<button class="icon-btn" data-close aria-label="Close">✕</button></div>
         ${rows}
         <div class="mon-zones">${zones}</div>
         <div class="mon-stats">
           <span>${img('cogon')}${s.invasivesRemoved}<small class="stat-label">cleared</small></span><span>${ICON.bag}${s.trashCollected}<small class="stat-label">trash gathered</small></span>
           <span>${ICON.plant}${s.planted}<small class="stat-label">planted</small></span><span>${ICON.truck}${s.relocated}<small class="stat-label">relocated</small></span>
         </div>
         <div class="mon-fire"><div class="read-heading"><h3>${ICON.fire} Fire history</h3>${listen}</div><p>${LINES.risk} About 20 game days stand for years in real life.</p>${fireMap(state)}</div>
         <div class="mon-edge"><div class="read-heading"><h3>${ICON.edge} Edge watch</h3>${listen}</div><p>${LINES.edgeHelp} So far, ${s.arrivals ?? 0} new arrivals have come in. The chance of more tonight is ${pressure > 3.5 ? 'very high (storm!)' : pressure > 2.2 ? 'high' : pressure > 1.4 ? 'moderate' : 'low'}.</p></div>
         <div class="mon-progress"><span>${ICON.level} Level ${lv.level} · ${escape(lv.title)}</span><span>${ICON.camera} ${Object.keys(state.portraits ?? {}).length}/4 portraits</span><span>${ICON.scope} ${state.guests.length}/3 burrow neighbors</span><span>${ICON.info} ${state.scanned.length}/${GUIDE.length} in the guide</span><span>${ICON.fire} ${s.burned ?? 0} patches renewed · ${s.contained ?? 0} fires contained</span></div>
       </div>`,
    );
    bindVoice(root, 'wildlife');
    for (const sp of NATIVE_ANIMALS) {
      const row = root.querySelector<HTMLElement>(`[data-animal="${sp}"]`)!;
      const clip: Clip = !canArrive(state, sp) ? `${sp}Hint` : state.populations[sp] ? `find-${sp}` : 'ready';
      bindVoice(row, clip, false, speciesName(sp));
    }
    bindVoice(root.querySelector('.mon-fire')!, 'risk', false, 'fire history');
    bindVoice(root.querySelector('.mon-edge')!, 'edgeHelp', false, 'edge watch');
    const done = () => {
      close();
      resolve();
    };
    root.querySelector('[data-close]')!.addEventListener('click', done);
    onEscape(root, done);
    focusFirst(root);
  });
}

export function showBoard(state: GameState): Promise<void> {
  return new Promise((resolve) => {
    const photos = state.photos
      .map((p) => `<div class="polaroid">${img(p.species)}<span>${ICON.day}${p.day}</span></div>`)
      .join('');
    const cards = [...state.postcards].reverse().map(postcardHtml).join('');
    const portraits = NATIVE_ANIMALS.filter((sp) => state.portraits?.[sp])
      .map((sp, i) => {
        const print = state.portraitPrints?.[sp];
        const photo = typeof print === 'string' && print.length < 150000 && /^data:image\/jpeg;base64,[\w+/]+=*$/.test(print)
          ? `<img class="snapshot" src="${print}" alt="${speciesName(sp)}"/>` : img(sp);
        return `<div class="portrait" style="--tilt:${(i % 2 ? 1 : -1) * 3}deg">${photo}<span class="mg-stars">${'★'.repeat(state.portraits[sp] ?? 0)}</span></div>`;
      })
      .join('');
    const guests = (['frog', 'beetle', 'cricket'] as const)
      .map((g) => `<div class="guest${state.guests.includes(g) ? '' : ' unknown'}">${img(g)}<span>${state.guests.includes(g) ? escape(speciesName(g)) : '?'}</span></div>`)
      .join('');
    const extras = `${portraits ? `<div class="board-section"><h3>${ICON.camera} Portraits</h3><div class="portraits">${portraits}</div></div>` : ''}
      ${state.guests.length ? `<div class="board-section"><h3>${ICON.scope} Burrow neighbors</h3><div class="guests">${guests}</div></div>` : ''}`;
    const { root, close } = overlay(
      'board',
      `<div class="cork">
         <button class="icon-btn close-corner" data-close aria-label="Close">✕</button>
         <div class="board-note"><p>${LINES.board}</p>${listen}</div>
         <div class="photos">${photos}</div>
         <div class="postcards">${cards}</div>
         ${extras}
       </div>`,
    );
    bindVoice(root, 'board');
    const done = () => {
      close();
      resolve();
    };
    root.querySelector('[data-close]')!.addEventListener('click', done);
    onEscape(root, done);
    focusFirst(root);
  });
}

export function showMenu(state: GameState): Promise<'resume' | 'new'> {
  return new Promise((resolve) => {
    const s = state.stats;
    const { root, close } = overlay(
      'menu',
      `<h2>A little breather</h2>
       <div class="mon-stats">
         <span>${img('cogon')}${s.invasivesRemoved}</span><span>${ICON.bag}${s.trashCollected}</span>
         <span>${ICON.plant}${s.planted}</span><span>${ICON.truck}${s.relocated}</span>
         <span>${ICON.postcard}${state.postcards.length}</span>
       </div>
       <div class="row">
         <button class="primary big-icon" data-act="resume" aria-label="Resume">▶<span class="menu-label">Keep exploring</span></button>
         <button class="big-icon toggle${audio.musicOn ? '' : ' muted'}" data-act="music" aria-label="Music" aria-pressed="${audio.musicOn}">🎵<span class="menu-label">Music</span></button>
         <button class="big-icon toggle${audio.voiceOn ? '' : ' muted'}" data-act="voice" aria-label="Voices" aria-pressed="${audio.voiceOn}">${ICON.sound}<span class="menu-label">Voices</span></button>
         <button class="big-icon toggle${audio.sfxOn ? '' : ' muted'}" data-act="sfx" aria-label="Sound effects" aria-pressed="${audio.sfxOn}">🔔<span class="menu-label">Sounds</span></button>
         ${tutorialUnfinished(state) ? `<button class="big-icon toggle${tutorialActive(state) ? '' : ' muted'}" data-act="tips" aria-label="Tutorial tips" aria-pressed="${tutorialActive(state)}"><img class="menu-bot" src="${icon('robot')}" alt="" /><span class="menu-label">Tutorial</span></button>` : ''}
         ${document.fullscreenEnabled ? '<button class="big-icon" data-act="full" aria-label="Fullscreen">⛶</button>' : ''}
         <button class="big-icon" data-act="new" aria-label="New game">✦<span class="menu-label">Start fresh</span></button>
       </div>`,
    );
    root.addEventListener('click', (e) => {
      const btn = (e.target as HTMLElement).closest<HTMLElement>('[data-act]');
      const act = btn?.dataset.act;
      if (act === 'music' || act === 'sfx' || act === 'voice') {
        audio.toggle(act);
        const on = audio[`${act}On`];
        btn!.classList.toggle('muted', !on);
        btn!.setAttribute('aria-pressed', String(on));
        return;
      }
      if (act === 'tips') {
        const on = !tutorialActive(state);
        setTutorialTips(state, on);
        btn!.classList.toggle('muted', !on);
        btn!.setAttribute('aria-pressed', String(on));
        return;
      }
      if (act === 'full') {
        if (document.fullscreenElement) void document.exitFullscreen();
        else void document.documentElement.requestFullscreen?.().catch(() => undefined);
        return;
      }
      if (act === 'new' && !armable(btn!)) return;
      if (act === 'resume' || act === 'new') {
        close();
        resolve(act);
      }
    });
    onEscape(root, () => {
      close();
      resolve('resume');
    });
    focusFirst(root);
  });
}

/** A new stewardship level: its title and whatever new tool or perk came with it. */
export function showLevelUp(ups: LevelUp[]): Promise<void> {
  const top = ups[ups.length - 1];
  const voice: Line = ([, , 'camera', 'probe', 'torch', 'scopeTool'] as const)[top.level] ?? 'level';
  const unlocks = ups.flatMap((u) => u.unlocks);
  audio.sfx('levelUp');
  return new Promise((resolve) => {
    const { root, close } = overlay(
      'levelup',
      `<div class="read-heading"><div class="eyebrow">${ICON.level} Scrub care level</div>${listen}</div>
       <div class="lv-badge">${top.level}</div>
       <h2>${escape(top.title)}</h2>
       <p>${LINES[voice]}</p>
       ${unlocks.length ? `<div class="lv-unlocks">${unlocks.map((u) => `<div class="lv-unlock">${u.icon}<div><b>${escape(u.name)}</b><small>${escape(u.note)}</small></div></div>`).join('')}</div>` : ''}
       <button class="primary" data-close aria-label="Wonderful">${ICON.done} Wonderful</button>`,
    );
    bindVoice(root, voice);
    const done = () => {
      close();
      resolve();
    };
    root.querySelector('[data-close]')!.addEventListener('click', done);
    onEscape(root, done);
    focusFirst(root);
  });
}
