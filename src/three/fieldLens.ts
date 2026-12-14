import * as T from 'three';
import { plantFrame } from '../art/plantFrames';
import { artUrl } from '../art/url';
import { LINES, type Clip, type Line } from '../data/lines';
import { cycles, phases, plantForm, type Phase, type PlantForm } from '../data/plantCycles';
import { bindVoice } from '../ui/reading';
import { audio } from '../audio';
import type { GuideEntry } from '../data/species';
import type { AnimalEntity } from '../systems/state';
import { plant } from './flora';
import { disposeTree, group } from './shapes';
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

// A small, on-demand canvas keeps the paused landscape visible behind the guide.
// Reuse it across visits and draw only in response to a turn or stage change.
let viewer: T.WebGLRenderer | undefined;

export function fieldLens(container: HTMLElement, entry: GuideEntry, page: Clip[]): () => void {
  let form = plantFor(entry);
  let phase: Phase = form ? cycles[form].guide : 0;
  const mark = `jay-see-${entry.id}` as Line;
  const hasMark = Object.hasOwn(LINES, mark);
  if (!form && (!stage || !hasMark)) return () => {};
  const photo = container.querySelector<HTMLImageElement>('.hero')!;
  const lens = document.createElement('section');
  const action = stage ? 'Look in 3D' : 'Watch it change';
  lens.className = 'field-lens';
  lens.innerHTML = `<div class="specimen" hidden></div>
    <div class="lens-controls">
      <button data-turn="-1" aria-label="Turn specimen left" hidden>↶</button>
      <button data-mode>${action}</button>
      <button data-turn="1" aria-label="Turn specimen right" hidden>↷</button>
    </div>
    <div class="plant-stages" hidden>
      <div class="plant-name"><strong></strong>${entry.id === 'oak' ? '<button data-oak></button>' : ''}</div>
      <div role="group" aria-label="Growth stages">
        ${phases.map(i => `<button data-phase="${i}"><b aria-hidden="true">${i + 1}</b><span></span></button>`).join('')}
      </div>
    </div>
    <p hidden></p>`;
  photo.after(lens);
  const mode = lens.querySelector('button[data-mode]')!;
  const notes = lens.querySelector('p')!;
  const choices = lens.querySelector<HTMLElement>('.plant-stages')!;
  const oak = lens.querySelector<HTMLButtonElement>('[data-oak]');
  const buttons = choices.querySelectorAll<HTMLButtonElement>('[data-phase]');
  const box = lens.querySelector<HTMLElement>('.specimen')!;
  const scene = new T.Scene();
  const pivot = group(scene);
  pivot.rotation.y = form ? -0.53 : 1.18;
  if (entry.id === 'indigo') pivot.rotation.x = 0.43;
  const camera = new T.OrthographicCamera(-1.23, 1.23, 1, -1, 0.01, 32);
  camera.position.set(0, 2.45, 8);
  camera.lookAt(0, 0, 0);
  scene.add(new T.HemisphereLight(0xffffff, 0xffd5bc, 1.96));
  const sun = new T.DirectionalLight(0xfff3d5, 2.1);
  sun.position.set(-5, 9, 6);
  scene.add(sun);

  function draw() {
    if (stage) viewer?.render(scene, camera);
  }

  let currentClue: Line | undefined;
  function present(opening: boolean) {
    const name = form ? cycles[form].name + ' · ' + cycles[form].labels[phase] : entry.name;
    const useMark = opening && hasMark && (!form || (form === entry.id && phase === cycles[form].guide));
    const clue = form && !useMark ? `jay-grow-${form}` as const : mark;
    notes.textContent = LINES[clue];
    notes.hidden = false;
    // Read the comparison once. Let the player keep changing stages without
    // interrupting the explanation or replaying the first few words.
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
      if (!stage) {
        const { sheet, row } = plantFrame(form, phase);
        box.classList.add('plant-portrait');
        box.setAttribute('role', 'img');
        box.setAttribute('aria-label', name);
        box.style.backgroundImage = `url("${artUrl(sheet.key + '.webp')}")`;
        box.style.backgroundPosition = `${phase * 100 / 3}% ${row * 100 / 3}%`;
        return;
      }
    }
    if (!viewer) return;
    // Swap one mesh while keeping the angle the player chose.
    disposeTree(pivot);
    pivot.clear();
    const specimen = form ? plant(form, 21, { phase }) : animal(pivot, entry.id as Animal).root;
    // Measure locally before the previous specimen's turn and scale are applied.
    const bounds = new T.Box3().setFromObject(specimen.removeFromParent(), true);
    pivot.add(specimen);
    const size = bounds.getSize(new T.Vector3());
    specimen.position.sub(bounds.getCenter(new T.Vector3()));
    const elongated = size.z > size.y * 1.55;
    pivot.scale.setScalar((elongated ? 2.08 : 1.8) / Math.max(size.x, size.y, size.z));
    if (!form) audio.animal(entry.id as Animal);
    box.append(viewer.domElement);
    viewer.domElement.setAttribute('aria-label', name);
    draw();
  }

  mode.addEventListener('click', () => {
    const show = box.hidden;
    if (show && stage && !viewer) {
      const canvas = document.createElement('canvas');
      const context = canvas.getContext('webgl2', { alpha: true, antialias: true });
      if (!context) {
        lens.remove();
        return;
      }
      viewer = new T.WebGLRenderer({ canvas, context, alpha: true, antialias: true });
      viewer.setSize(738, 600, false);
      canvas.setAttribute('role', 'img');
    }
    mode.textContent = show ? 'See illustration' : action;
    photo.hidden = show;
    box.hidden = !show;
    for (const el of lens.querySelectorAll<HTMLButtonElement>('[data-turn]')) el.hidden = !show || !stage;
    if (show) present(true);
    else {
      notes.hidden = choices.hidden = true;
      bindVoice(container, page, false);
    }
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
  for (const el of lens.querySelectorAll<HTMLButtonElement>('[data-turn]')) {
    el.addEventListener('click', () => {
      pivot.rotation.y += (Number(el.dataset.turn) * Math.PI) / 5;
      draw();
    });
  }
  let previousX = 0, previousY = 0;
  box.addEventListener('pointerdown', (e) => {
    if (!stage || !e.isPrimary) return;
    box.setPointerCapture(e.pointerId);
    previousX = e.clientX;
    previousY = e.clientY;
  });
  box.addEventListener('pointermove', (e) => {
    if (!box.hasPointerCapture(e.pointerId)) return;
    pivot.rotation.y += (e.clientX - previousX) * 0.027;
    pivot.rotation.x = T.MathUtils.clamp(pivot.rotation.x + (e.clientY - previousY) * 0.02, -0.68, 0.68);
    previousX = e.clientX;
    previousY = e.clientY;
    draw();
  });
  return () => {
    disposeTree(scene);
    lens.remove();
    photo.hidden = false;
  };
}
