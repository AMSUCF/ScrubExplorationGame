import * as T from 'three';
import { plantFrame } from '../art/plantFrames';
import { artUrl, portraitUrl } from '../art/url';
import { LINES, type Clip, type Line } from '../data/lines';
import { cycles, phases, plantForm, type Phase, type PlantForm } from '../data/plantCycles';
import { bindVoice } from '../ui/reading';
import { audio } from '../audio';
import type { GuideEntry } from '../data/species';
import type { AnimalEntity } from '../systems/state';
import { plant } from './flora';
import { specimenView } from './specimen';
import { stage } from './stage';
import { animal } from './wildlife';

type Animal = AnimalEntity['species'];

// Sand pine and wiregrass illustrate two existing discoveries. They do not
// require a new scan, change the guide count or alter a saved collection.
function plantFor(entry: GuideEntry): PlantForm | undefined {
  if (entry.id === 'edge') return 'pine';
  if (entry.id === 'fire') return 'wiregrass';
  if (entry.category === 'nativePlant' || entry.category === 'invasivePlant' || entry.id === 'thicket')
    return plantForm(entry.id, 0);
}

function symbol(path: string) {
  return `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.2"><path d="${path}"/></svg>`;
}

const cube = symbol('M12 2 3 7v10l9 5 9-5V7ZM3 7l9 5 9-5M12 12v10');
const orbit = symbol('M7 6 2 11l5 5M2 11c.8-4 10-5 16-2s3 9-7 9');
const fit = symbol('M8 3H4v5M16 3h4v5M4 16v5h4M20 16v5h-4M9 12a3 3 0 1 0 6 0 3 3 0 1 0-6 0');

export function fieldLens(container: HTMLElement, entry: GuideEntry, page: Clip[]): () => void {
  let form = plantFor(entry);
  let phase: Phase = form ? cycles[form].guide : 0;
  const mark = `jay-see-${entry.id}` as Line;
  const hasMark = Object.hasOwn(LINES, mark);
  if (!form && (!stage || !hasMark)) return () => {};
  const photo = container.querySelector<HTMLImageElement>('.hero')!;
  const card = photo.closest<HTMLElement>('.card')!;
  const heading = container.querySelector<HTMLElement>('.read-heading')!;
  const lens = document.createElement('section');
  let use3D = !!stage;
  const action = () => use3D ? cube + 'Look in 3D' : 'Watch it change';
  lens.className = 'field-lens';
  lens.innerHTML = `<button data-mode aria-expanded="false">${action()}</button>
    <div class="instrument" hidden>
      <div class="display-glass">
        <div class="specimen" ${stage ? 'tabindex="0" role="group" aria-label="Drag or use arrow keys to turn. Plus and minus zoom. Home resets the view."' : ''}></div>
        <i aria-hidden="true"></i><i aria-hidden="true"></i>
      </div>
      ${stage ? `<div class="lens-controls" role="group" aria-label="Specimen controls">
        <button data-turn="-1" title="Turn left" aria-label="Turn specimen left">${orbit}</button>
        <button data-turn="1" title="Turn right" aria-label="Turn specimen right">${orbit}</button>
        <button data-fit title="Fit and center" aria-label="Reset specimen view">${fit}</button>
        <button data-zoom="-1" title="Zoom out" aria-label="Zoom out">${symbol('M5 12h14')}</button>
        <button data-zoom="1" title="Zoom in" aria-label="Zoom in">${symbol('M5 12h14M12 5v14')}</button>
      </div>` : ''}
    </div>
    <div class="lens-notes" hidden>
      <div class="taxon">${form ? '' : '<h2></h2>'}<i></i></div>
      <div class="plant-stages" hidden>
        <div class="plant-name"><div><strong></strong></div>${entry.id === 'oak' ? '<button data-oak></button>' : ''}</div>
        <div role="group" aria-label="Growth stages">
          ${phases.map(i => `<button data-phase="${i}"><b aria-hidden="true">${i + 1}</b><span></span></button>`).join('')}
        </div>
      </div>
      <div class="jay-note"><img src="${portraitUrl('jay')}" alt=""><p></p></div>
      <div class="field-advice"><b>How to help</b><span></span></div>
    </div>`;
  photo.after(lens);
  const mode = lens.querySelector<HTMLButtonElement>('[data-mode]')!;
  const instrument = lens.querySelector<HTMLElement>('.instrument')!;
  const notes = lens.querySelector<HTMLElement>('.lens-notes')!;
  const choices = lens.querySelector<HTMLElement>('.plant-stages')!;
  const taxon = lens.querySelector<HTMLElement>('.taxon')!;
  const scientific = taxon.querySelector('i')!;
  if (form) {
    choices.querySelector('strong')!.after(scientific);
    taxon.remove();
  }
  lens.querySelector('.field-advice span')!.textContent = entry.helped;
  const oak = lens.querySelector<HTMLButtonElement>('[data-oak]');
  const buttons = choices.querySelectorAll<HTMLButtonElement>('[data-phase]');
  const box = lens.querySelector<HTMLElement>('.specimen')!;
  let viewer: ReturnType<typeof specimenView>;
  let currentClue: Line | undefined;
  function present(opening: boolean) {
    const name = form ? cycles[form].name + ' · ' + cycles[form].labels[phase] : entry.name;
    scientific.textContent = form === 'oak' ? 'Quercus geminata' : form === 'myrtle' ? 'Quercus myrtifolia' : entry.sci ?? '';
    const useMark = opening && hasMark && (!form || (form === entry.id && phase === cycles[form].guide));
    const clue = form && !useMark ? `jay-grow-${form}` as const : mark;
    notes.querySelector('p')!.textContent = LINES[clue];
    // Changing stages shouldn't interrupt the jay in mid-sentence.
    if (opening || clue !== currentClue) bindVoice(container, clue);
    currentClue = clue;
    if (form) {
      choices.hidden = false;
      choices.querySelector('strong')!.textContent = cycles[form].name;
      if (oak) oak.textContent = form === 'oak' ? 'See myrtle oak' : 'See sand live oak';
      for (const i of phases) {
        buttons[i].setAttribute('aria-pressed', String(i === phase));
        buttons[i].querySelector('span')!.textContent = cycles[form].labels[i];
      }
      if (!viewer) {
        const { sheet, row } = plantFrame(form, phase);
        box.classList.add('plant-portrait');
        box.setAttribute('role', 'img');
        box.setAttribute('aria-label', name);
        box.style.backgroundImage = `url("${artUrl(sheet.key + '.webp')}")`;
        box.style.backgroundPosition = `${phase * 100 / 3}% ${row * 100 / 3}%`;
        return;
      }
      viewer?.set(plant(form, 21, { phase }), name);
    } else {
      notes.querySelector('h2')!.textContent = entry.name;
      viewer?.set(animal(new T.Group(), entry.id as Animal).root, name);
      audio.animal(entry.id as Animal);
    }
  }

  function close() {
    viewer?.dispose();
    viewer = undefined;
    lens.prepend(mode);
    card.classList.remove('viewing-specimen');
    photo.hidden = false;
    instrument.hidden = notes.hidden = true;
    mode.setAttribute('aria-expanded', 'false');
    mode.innerHTML = action();
  }
  mode.addEventListener('click', () => {
    if (instrument.hidden) {
      if (use3D) {
        viewer = specimenView(box, form ? -.53 : 1.18, entry.id === 'indigo' ? .7 : form ? .3 : .19);
        if (!viewer) {
          if (!form) {
            mode.textContent = '3D view unavailable';
            mode.disabled = true;
            return;
          }
          // A memory-constrained browser may allow the preserve's context
          // but refuse another. Keep growth stages and narration available.
          use3D = false;
          box.removeAttribute('tabindex');
          instrument.querySelector('.lens-controls')?.remove();
        }
      }
      card.classList.add('viewing-specimen');
      notes.scrollTop = 0;
      photo.hidden = true;
      instrument.hidden = notes.hidden = false;
      mode.textContent = 'See illustration';
      mode.setAttribute('aria-expanded', 'true');
      heading.insertBefore(mode, heading.querySelector('[data-listen]'));
      present(true);
    } else {
      close();
      bindVoice(container, page, false);
    }
    mode.focus({ preventScroll: true });
  });
  oak?.addEventListener('click', () => {
    form = form === 'oak' ? 'myrtle' : 'oak';
    present(false);
  });
  for (const i of phases) buttons[i].addEventListener('click', () => {
    if (i === phase) return;
    phase = i;
    present(false);
  });
  return () => {
    close();
    lens.remove();
  };
}
