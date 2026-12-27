import { eye, helpLeaf, notebook, pack, guideBook } from '../art/trail';
import { assetUrl, portraitUrl } from '../art/url';
import { frameChoices, meetFriends, welcome } from './title';
import { fieldLens } from '../three/fieldLens';
import { LINES, morningLines, type Line, type Clip } from '../data/lines';
import { taskLine } from '../systems/tasks';
import { bindVoice, listen, stopReading } from './reading';
import { ICON } from '../data/icons';
import { pondSurface } from '../data/pond';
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
  const previous = document.querySelector<HTMLElement>(':focus-visible');
  const root = document.createElement('div');
  root.className = `overlay ${className}`;
  root.innerHTML = `<div class="card" role="dialog" aria-modal="true">${renderIcons(html)}</div>`;
  const card = root.firstElementChild!;
  const heading = card.querySelector('h2')?.textContent?.trim();
  card.setAttribute('aria-label', className === 'title' ? 'Scrub Bot' : heading || 'Scrub Bot');
  root.addEventListener('keydown', (e) => {
    if (e.key !== 'Tab') return;
    const controls = [...root.querySelectorAll<HTMLElement>('button, input, a[href], [tabindex="0"]')]
      .filter(el => !el.matches(':disabled') && !el.closest('[hidden],[inert]') && el.getClientRects().length);
    const first = controls[0], last = controls[controls.length - 1];
    if (e.shiftKey && (document.activeElement === first || e.target === root)) { e.preventDefault(); last?.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first?.focus(); }
  });
  const ui = document.getElementById('ui');
  if (ui) ui.inert = true;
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
    root.inert = true;
    setTimeout(() => root.remove(), 180);
    openCount--;
    if (openCount === 0) {
      if (ui) ui.inert = false;
      setInputEnabled(true);
    }
    if (previous?.isConnected) previous.focus({ preventScroll: true });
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
    if (e.key === 'Escape') {
      e.stopPropagation();
      close();
    }
  });
}

const img = (key: string, cls = '') => `<img class="${cls}" src="${icon(key)}" alt="" />`;

/** Keep the button in place and require a second press before offering a fresh start. */
function armable(btn: HTMLElement): boolean {
  if (btn.classList.contains('armed')) return true;
  btn.classList.add('armed');
  btn.textContent = 'Tap again to reset';
  setTimeout(() => {
    btn.classList.remove('armed');
    btn.textContent = 'New game';
  }, 2500);
  return false;
}

// --- title ------------------------------------------------------------------------------

export type TitleChoice = { start: 'continue' } | { start: 'story' } | { start: 'new'; tutorial: boolean };

/** How to begin a new game: with the guided first days, or straight in. Resolves null for Back. */
export function chooseBeginning(): Promise<boolean | null> {
  return new Promise((resolve) => {
    const { root, close } = overlay(
      'begin',
      `<div class="read-heading">
         <button class="begin-back" data-begin="back" aria-label="Back"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 5 3 12l7 7M4 12h16"/></svg></button>
         <h2>Ready to roll?</h2>${listen}</div>
       <div class="begin-options">
         <button class="begin-option" data-begin="tutorial" aria-labelledby="guided-choice" aria-describedby="guided-tip">
           <img src="${icon('robot')}" alt="" />
           <span class="begin-copy"><b id="guided-choice">Show me around</b><small id="guided-tip">Get help for three days</small></span>
         </button>
         <button class="begin-option" data-begin="free" aria-labelledby="free-choice" aria-describedby="free-tip">
           <img src="${icon('pod0')}" alt="" />
           <span class="begin-copy"><b id="free-choice">I know the way</b><small id="free-tip">Explore on my own</small></span>
         </button>
       </div>`,
    );
    const title = document.querySelector<HTMLElement>('.title');
    if (title) {
      title.inert = true;
      frameChoices(true);
    }
    bindVoice(root, 'begin');
    root.querySelector('.card')?.setAttribute('aria-label', 'How would you like to begin?');
    const done = (pick: boolean | null) => {
      if (title) {
        title.inert = false;
        if (pick === null) frameChoices(false);
      }
      close();
      resolve(pick);
    };
    root.addEventListener('click', (e) => {
      const act = (e.target as HTMLElement).closest<HTMLElement>('[data-begin]')?.dataset.begin;
      if (act === 'tutorial' || act === 'free') done(act === 'tutorial');
      else if (act === 'back') done(null);
    });
    onEscape(root, () => done(null));
    root.querySelector<HTMLButtonElement>('[data-begin=tutorial]')?.focus({ preventScroll: true });
  });
}

/** The same controls are available from the trailhead and midway through a game. */
function instructions(button: HTMLElement) {
  const in3D = document.documentElement.classList.contains('in-3d');
  const parent = button.closest<HTMLElement>('.overlay')!;
  parent.inert = true;
  const { root, close } = overlay('instructions', `
    <div class="read-heading"><h2>How to play</h2>${listen}</div>
    <div class="manual">
      <div class="briefing">${img('robot')}<p>${LINES.help}</p></div>
      ${in3D ? `<div class="camera-note">
        <h3>Look around outside</h3>
        <p>Tap the curved arrows to turn. Tap the magnifier for a close look or a bird’s-eye view.</p>
        <p><b>Touch</b> Pinch to zoom. Slide two fingers sideways to turn.</p>
        <p class="desk-help"><b>Mouse</b> Scroll to zoom. Drag with the right button to turn.</p>
        <p class="desk-help"><b>Keys</b> Move with the arrows. Turn with Q and R. Change views with V.</p>
      </div>` : ''}
      <ul>
        <li>${notebook}<p>Check <b>Today</b> for jobs that help wildlife come home.</p></li>
        <li>${guideBook}<p>Open your <b>Guide</b> to see what you’ve scanned.</p></li>
        <li>${pack}<p>Check your <b>backpack</b> for supplies and the weather.</p></li>
        <li>${img('pod0')}<p>Sleep in the <b>pod</b> to recharge. Your game saves as you play.</p></li>
      </ul>
    </div>
    <button class="primary" data-close>Got it</button>`);
  bindVoice(root, 'help');
  const done = () => {
    parent.inert = false;
    close();
    button.focus({ preventScroll: true });
  };
  root.querySelector('[data-close]')!.addEventListener('click', done);
  onEscape(root, done);
  root.querySelector<HTMLButtonElement>('[data-close]')!.focus({ preventScroll: true });
}

export function showTitle(hasSave: boolean): Promise<TitleChoice> {
  return new Promise((resolve) => {
    const { root, close } = overlay('title', welcome(hasSave));
    const retire = meetFriends(root);
    let choosing = false;
    root.addEventListener('click', async (e) => {
      const btn = (e.target as HTMLElement).closest<HTMLElement>('[data-act]');
      const act = btn?.dataset.act;
      if (choosing) return;
      if (act === 'help') return instructions(btn!);
      if (act === 'sound') {
        audio.unlock();
        audio.toggleAll();
        const on = audio.soundOn;
        btn!.setAttribute('aria-pressed', String(on));
        return;
      }
      if (act === 'new' && hasSave && !armable(btn!)) return;
      if (act === 'story' || act === 'continue') {
        retire();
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
        retire();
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
       <div class="field-page">
         <div class="portrait-plate"><img class="hero" src="${icon(id)}" alt=""/></div>
         <div class="page-copy">${discoveryText(g)}</div>
       </div>
       <button class="primary" data-close>Close</button>`,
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

/** The four printed sheets and the accessible boardwalk activity are hosted
 * beside the game. Keep the single-file edition playable fully offline. */
function fieldActivities() {
  if (import.meta.env.MODE === 'standalone') return '';
  const print = [
    ['Cypress Pond', 'Cypress-Pond'],
    ['Wildflower hunt', 'Wildflower-Guide'],
    ['From bud to seed', 'From-Bud-to-Seed'],
    ['Plant calendar', 'Plant-Calendar'],
  ];
  return `<section class="field-activities"><h3>Field activities</h3>
    <div class="field-sheets">
      <a class="pond-notes" href="${assetUrl('Scrub-Bot-Cypress-Pond.html')}" target="_blank" rel="noopener">
        ${notebook}<span>Cypress Pond notebook<small>Take notes in a new tab</small></span><span aria-hidden="true">↗</span>
      </a>
      ${print.map(([title, file]) => `<a href="${assetUrl('Scrub-Bot-' + file + '.pdf')}" download target="_blank" rel="noopener"
        aria-label="Download ${title} PDF"><span>${title}</span><small>PDF</small></a>`).join('')}
    </div>
  </section>`;
}

export function showFieldGuide(state: GameState, openId?: SpeciesId): Promise<void> {
  audio.sfx('page');
  return new Promise((resolve) => {
    const found = GUIDE.filter((g) => state.scanned.includes(g.id)).length;
    const sections = CATEGORY_ORDER.map((cat) => {
      const group = GUIDE.filter((g) => g.category === cat);
      const seen = group.filter(g => state.scanned.includes(g.id)).length;
      const items = group.map((g, i) => {
          const known = state.scanned.includes(g.id);
          return `<button class="entry${known ? '' : ' unknown'}" data-id="${g.id}" aria-label="${known ? escape(g.name) : `Unknown · ${CATEGORY_LABEL[cat]} ${i + 1}`}">
            <img src="${icon(g.id)}" alt="" /><span>${known ? escape(g.name) : '?'}</span></button>`;
        })
        .join('');
      return `<section><h3>${CATEGORY_LABEL[cat]} <small>${seen}/${group.length}</small></h3><div class="grid">${items}</div></section>`;
    }).join('');
    const { root, close } = overlay(
      'guide',
      `<div class="guide-head">
         <h2>${guideBook} Field guide</h2>
         <span class="count" aria-label="${found} of ${GUIDE.length} found">${found}/${GUIDE.length}</span>
         <button class="icon-btn" data-close aria-label="Close">×</button>
       </div>
       <div class="guide-tools">
         <button data-filter aria-pressed="false" ${found && found < GUIDE.length ? '' : 'disabled'}>My finds</button>
         <p>${found < GUIDE.length ? 'Tap a shadow for a clue.' : 'You found them all!'}</p>
       </div>
       <div class="guide-body">${sections}${fieldActivities()}</div>
       <div class="detail" hidden></div>`,
    );
    const detail = root.querySelector<HTMLElement>('.detail')!;
    const body = root.querySelector<HTMLElement>('.guide-body')!;
    const filter = root.querySelector<HTMLButtonElement>('[data-filter]')!;
    filter.addEventListener('click', () => {
      const onlyFound = body.classList.toggle('found-only');
      filter.setAttribute('aria-pressed', String(onlyFound));
      filter.nextElementSibling!.textContent = onlyFound ? 'Showing your finds.' :
        found < GUIDE.length ? 'Tap a shadow for a clue.' : 'You found them all!';
      body.scrollTop = 0;
    });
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
        <div class="field-page">
        <div class="portrait-plate"><img class="hero${known ? '' : ' unknown'}" src="${icon(id)}" alt="" /></div>
        <div class="page-copy">
        ${known ? `${discoveryText(g)}
          <div class="field-extra"><h3>Did you know?</h3>
            <p>${escape(g.facts.slice(1).join(' '))}</p>
            ${g.sci ? `<p class="sci">Scientific name · <i>${escape(g.sci)}</i></p>` : ''}</div>`
        : `<h2>Field clue</h2><p class="field-fact">${LINES[hint]}</p>
          ${g.category === 'nativeAnimal' && hint !== 'ready' ? needsRow(state, id as NativeAnimalId, true) : ''}`}
        </div></div>`);
      if (known) release = fieldLens(detail, g, page);
      detail.hidden = false;
      body.hidden = true;
      bindVoice(detail, page);
      focusFirst(detail);
    };
    const back = () => {
      stopReading(detail);
      release?.(); release = undefined;
      detail.hidden = true;
      body.hidden = false;
      body.scrollTop = scroll;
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
        scroll = body.scrollTop;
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
    const arrivals = new Map<NightSummary['arrivals'][number]['species'], number>();
    for (const a of summary.arrivals) arrivals.set(a.species, (arrivals.get(a.species) ?? 0) + 1);
    for (const [sp, n] of arrivals) tiles.push(`<div class="tile edge">${img(sp)}<span>+${n}</span><small>${escape(speciesName(sp))} at the edge</small></div>`);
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
      ? `<div class="goals"><h3>${ICON.task} Today’s goals</h3><ul>${summary.tasks.map((t) => `<li>${t.icon}<span>${escape(t.label)}</span><small>+${t.reward} ${t.reward === 1 ? 'part' : 'parts'}</small></li>`).join('')}</ul></div>`
      : '';
    const lv = levelProgress(state);
    const quiet = tiles.length === 0 && summary.postcards.length === 0 ? `<p class="pict">${ICON.day} A quiet night in the scrub.</p>` : '';
    const { root, close } = overlay(
      'morning',
      `<header class="read-heading"><h2 class="sunrise">${ICON[cal.season]} Day ${summary.day}</h2>${listen}</header>
       <div class="briefing" tabindex="0" role="region" aria-label="Morning report">
         <div class="forecast"><span>${w.icon} ${escape(w.name)} · ${escape(w.note)}</span><span>Tomorrow ${tomorrow.icon} ${escape(tomorrow.name)}</span></div>
         <div class="morning-heading">${captions}</div>
         ${season}${win}
         ${tiles.length ? `<h3>Overnight in the scrub</h3><div class="tiles">${tiles.join('')}</div>` : quiet}
         ${summary.postcards.length ? `<div class="postcards">${summary.postcards.map(postcardHtml).join('')}</div>` : ''}
         ${goals}
         <div class="mini-health">${(['sand', 'oak', 'rosemary'] as const).map((z) => {
           const h = zoneHealth(state, z);
           return `<span>${img(z === 'sand' ? 'palmetto' : z)} ${ZONE_NAME[z]} <b>${h}%</b><i style="--health:${h}%"></i></span>`;
         }).join('')}</div>
       </div>
       <footer><div class="level-line">${ICON.level} Level ${lv.level} · ${escape(lv.title)} · ${lv.into}/${lv.need} care points</div>
       <button class="primary" data-close aria-label="Start the day">▶ Start the day</button></footer>`,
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
      // Each square represents four tiles. A fire at the bank takes priority.
      const ground = pondSurface(tx, ty);
      const age = state.day - state.burned[tileIndex(tx, ty)];
      cells.push(`<i class="${burning ? 'burning' : ground ?? fireState(age)}"></i>`);
    }
  }
  const legend = (['recovering', 'young', 'ready', 'overdue'] as FireState[]).map((k) => `<span style="--c:${FIRE_COLORS[k]}">${FIRE_STATE_INFO[k].name}</span>`).join('');
  return `<div class="fire-map" style="--cols:${cols};--ratio:${cols}/${rows}" role="img" aria-label="Scrub fire history with Cypress Pond and its boardwalk east of home">${cells.join('')}</div><div class="fire-legend">${legend}<span class="pond-key">Cypress Pond</span></div>`;
}

export function showMonitor(state: GameState): Promise<void> {
  return new Promise((resolve) => {
    const rows = NATIVE_ANIMALS.map((sp) => {
      const pop = state.populations[sp] ?? 0;
      const back = pop > 0;
      const t = trend(state, sp);
      const arrow = t > 0 ? ICON.up : t < 0 ? ICON.down : '';
      return `<div class="mon-row${back ? '' : ' away'}" data-animal="${sp}"><div class="mon-listen">${img(sp, 'mon-animal')}${listen}</div>
        <div class="mon-details"><div class="mon-identity"><h3>${escape(speciesName(sp))}</h3><b class="mon-pop">${back ? `${pop} ${pop === 1 ? 'neighbor' : 'neighbors'} ${arrow}` : 'Not home yet'}</b>${back ? `<span>${state.sightings[sp] ?? 0} sightings</span>` : ''}</div>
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
      `<header class="monitor-heading"><div><div class="eyebrow">Day ${state.day}</div><h2>Wildlife monitor</h2></div>
         ${listen}<button class="icon-btn" data-close aria-label="Close">×</button></header>
       <nav class="mon-jumps" aria-label="Monitor sections">
         <button data-jump="animals" aria-current="location">Animals</button>
         <button data-jump="habitat">Habitat</button>
         <button data-jump="fire">Fire &amp; edges</button>
       </nav>
       <div class="screen" tabindex="0" role="region" aria-label="Wildlife and habitat">
         <section data-section="animals"><p>${LINES.wildlife}</p><div class="neighbors">${rows}</div></section>
         <section data-section="habitat"><h3>Habitat health</h3>
         <div class="mon-zones">${zones}</div>
         <div class="mon-stats">
           <span>${img('cogon')}${s.invasivesRemoved}<small class="stat-label">cleared</small></span><span>${ICON.bag}${s.trashCollected}<small class="stat-label">trash gathered</small></span>
           <span>${ICON.plant}${s.planted}<small class="stat-label">planted</small></span><span>${ICON.truck}${s.relocated}<small class="stat-label">relocated</small></span>
         </div>
         <div class="mon-progress"><span>${ICON.level} Level ${lv.level} · ${escape(lv.title)}</span><span>${ICON.camera} ${Object.keys(state.portraits ?? {}).length}/4 portraits</span><span>${ICON.scope} ${state.guests.length}/3 burrow neighbors</span><span>${ICON.info} ${state.scanned.length}/${GUIDE.length} in the guide</span><span>${ICON.fire} ${s.burned ?? 0} patches renewed · ${s.contained ?? 0} fires contained</span></div>
         </section><section data-section="fire">
         <div class="mon-fire"><div class="read-heading"><h3>${ICON.fire} Fire history</h3>${listen}</div><p>${LINES.risk} About 20 game days stand for years in real life.</p>${fireMap(state)}</div>
         <div class="mon-edge"><div class="read-heading"><h3>${ICON.edge} Edge watch</h3>${listen}</div><p>${LINES.edgeHelp} So far, ${s.arrivals ?? 0} new arrivals have come in. The chance of more tonight is ${pressure > 3.5 ? 'very high (storm!)' : pressure > 2.2 ? 'high' : pressure > 1.4 ? 'moderate' : 'low'}.</p></div>
         </section>
       </div>`,
    );
    // Keep one continuous, readable screen. Section keys jump to landmarks
    // and follow along when the player simply swipes through the report.
    const screen = root.querySelector<HTMLElement>('.screen')!;
    const sections = [...screen.querySelectorAll<HTMLElement>('section')];
    const jumps = [...root.querySelectorAll<HTMLButtonElement>('[data-jump]')];
    const anchor = (i: number) => sections[i].offsetTop - sections[0].offsetTop;
    let section = 0;
    let width = 0;
    jumps.forEach((button, i) => button.addEventListener('click', () => {
      section = i;
      screen.scrollTop = anchor(i);
      screen.focus({ preventScroll: true });
    }));
    const markSection = () => {
      const bottom = screen.scrollTop + screen.clientHeight >= screen.scrollHeight - 1;
      section = bottom && screen.scrollTop > 0 ? sections.length - 1
        : sections.filter((_, i) => anchor(i) <= screen.scrollTop + 12).length - 1;
      jumps.forEach((button, i) => {
        if (section === i) button.setAttribute('aria-current', 'location');
        else button.removeAttribute('aria-current');
      });
    };
    // A narrow, long list becomes two columns on rotation. Keep the
    // selected section in view instead of retaining a stale pixel offset.
    const resize = new ResizeObserver(() => {
      if (width && screen.clientWidth !== width) screen.scrollTop = anchor(section);
      width = screen.clientWidth;
      markSection();
    });
    resize.observe(screen);
    screen.addEventListener('scroll', () => { if (screen.clientWidth === width) markSection(); });
    bindVoice(root, 'wildlife');
    for (const sp of NATIVE_ANIMALS) {
      const row = root.querySelector<HTMLElement>(`[data-animal="${sp}"]`)!;
      const clip: Clip = !canArrive(state, sp) ? `${sp}Hint` : state.populations[sp] ? `find-${sp}` : 'ready';
      bindVoice(row, clip, false, speciesName(sp));
    }
    bindVoice(root.querySelector('.mon-fire')!, 'risk', false, 'fire history');
    bindVoice(root.querySelector('.mon-edge')!, 'edgeHelp', false, 'edge watch');
    const done = () => {
      resize.disconnect();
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
      `<header class="board-heading"><h2>Memories</h2>${listen}<button class="icon-btn" data-close aria-label="Close">×</button></header>
       <div class="cork" tabindex="0" role="region" aria-label="Memory board">
         <div class="board-note"><p>${LINES.board}</p></div>
         ${photos || cards || extras.trim() ? '' : `<div class="first-photo">${ICON.camera}<b>Your first photo goes here</b></div>`}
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

export function showMenu(state: GameState): Promise<'resume' | 'new' | 'hide'> {
  return new Promise((resolve) => {
    const toggle = (act: string, label: string, on: boolean) =>
      `<button data-act="${act}" aria-label="${label}" aria-pressed="${on}">${label}</button>`;
    const { root, close } = overlay(
      'menu',
      `<div class="pause-head">${img('robot','menu-bot')}<h2>Paused</h2></div>
       <button data-act="resume">Keep exploring</button>
       <div class="settings">
         ${toggle('music', 'Music', audio.musicOn)}
         ${toggle('voice', 'Voices', audio.voiceOn)}
         ${toggle('sfx', 'Sound effects', audio.sfxOn)}
         ${tutorialUnfinished(state) ? toggle('tips', 'Tutorial tips', tutorialActive(state)) : ''}
       </div>
       <div class="pause-tools">
         <button data-act="help">${helpLeaf} How to play</button>
         <button data-act="hide" aria-label="Hide controls">${eye} Hide controls <kbd>H</kbd></button>
       </div>
       <div class="pause-actions">
         ${document.fullscreenEnabled ? '<button data-act="full">Fullscreen</button>' : ''}
         <button data-act="new" aria-live="polite">New game</button>
       </div>`,
    );
    root.addEventListener('click', (e) => {
      const btn = (e.target as HTMLElement).closest<HTMLElement>('[data-act]');
      const act = btn?.dataset.act;
      if (act === 'help') return instructions(btn!);
      if (act === 'music' || act === 'sfx' || act === 'voice') {
        audio.toggle(act);
        const on = audio[`${act}On`];
        btn!.setAttribute('aria-pressed', String(on));
        return;
      }
      if (act === 'tips') {
        const on = !tutorialActive(state);
        setTutorialTips(state, on);
        btn!.setAttribute('aria-pressed', String(on));
        return;
      }
      if (act === 'full') {
        if (document.fullscreenElement) void document.exitFullscreen();
        else void document.documentElement.requestFullscreen?.().catch(() => undefined);
        return;
      }
      if (act === 'new' && !armable(btn!)) return;
      if (act === 'resume' || act === 'new' || act === 'hide') {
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
       <div class="award"><div class="lv-badge">${top.level}</div>
       <h2>${escape(top.title)}</h2>
       <p>${LINES[voice]}</p>
       ${unlocks.length ? `<div class="lv-unlocks">${unlocks.map((u) => `<div class="lv-unlock">${u.icon}<div><b>${escape(u.name)}</b><small>${escape(u.note)}</small></div></div>`).join('')}</div>` : ''}
       </div><button class="primary" data-close aria-label="Wonderful">${ICON.done} Wonderful</button>`,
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
