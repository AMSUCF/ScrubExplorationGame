import * as T from 'three';
import { LINES, type Clip } from '../data/lines';
import { bindVoice } from '../ui/reading';
import { audio } from '../audio';
import { GuideEntry, InvasivePlantId, NativePlantId } from '../data/species';
import { AnimalEntity } from '../systems/state';
import { plant } from './flora';
import { disposeTree, group } from './shapes';
import { stage } from './stage';
import { animal } from './wildlife';

type Animal = AnimalEntity['species'];
type Subject = NativePlantId | InvasivePlantId | Animal;

const fieldMarks = (id: Subject) => `jay-see-${id}` as const;

// A small, on-demand canvas keeps the paused landscape visible behind the guide.
// Reuse it across visits and draw only in response to a turn.
let viewer: T.WebGLRenderer | undefined;

export function fieldLens(container: HTMLElement, entry: GuideEntry, page: Clip[]): () => void {
  if (!stage || !(fieldMarks(entry.id as Subject) in LINES)) return () => {};
  const id = entry.id as Subject;
  const photo = container.querySelector<HTMLImageElement>('.hero')!;
  const lens = document.createElement('section');
  lens.className = 'field-lens';
  lens.innerHTML = `<div class="specimen" hidden></div>
    <div class="lens-controls">
      <button data-turn="-1" aria-label="Turn specimen left" hidden>↶</button>
      <button data-mode>Look in 3D</button>
      <button data-turn="1" aria-label="Turn specimen right" hidden>↷</button>
    </div>
    <p hidden>${LINES[fieldMarks(id)]}</p>`;
  photo.after(lens);
  const mode = lens.querySelector('button[data-mode]')!;
  const notes = lens.querySelector('p')!;
  const box = lens.querySelector<HTMLElement>('.specimen')!;
  const scene = new T.Scene();
  const pivot = group(scene);
  const camera = new T.OrthographicCamera(-1.23, 1.23, 1, -1, 0.01, 32);
  camera.position.set(0, 2.45, 8);
  camera.lookAt(0, 0, 0);
  scene.add(new T.HemisphereLight(0xffffff, 0xffd5bc, 1.96));
  const sun = new T.DirectionalLight(0xfff3d5, 2.1);
  sun.position.set(-5, 9, 6);
  scene.add(sun);
  const living = entry.category === 'nativeAnimal' || entry.category === 'invasiveAnimal';
  function draw() {
    viewer?.render(scene, camera);
  }
  function open() {
    if (!viewer) {
      const canvas = document.createElement('canvas');
      const context = canvas.getContext('webgl2', { alpha: true, antialias: true });
      if (!context) {
        lens.remove();
        return false;
      }
      viewer = new T.WebGLRenderer({ canvas, context, alpha: true, antialias: true });
      viewer.setSize(738, 600, false);
      canvas.setAttribute('role', 'img');
    }
    if (!pivot.children.length) {
      const specimen = living ? animal(pivot, id as Animal).root : plant(id, 21);
      if (!living) pivot.add(specimen);
      const bounds = new T.Box3().setFromObject(specimen, true);
      const size = bounds.getSize(new T.Vector3());
      specimen.position.sub(bounds.getCenter(new T.Vector3()));
      const elongated = size.z > size.y * 1.55;
      pivot.scale.setScalar((elongated ? 2.08 : 1.8) / Math.max(size.x, size.y, size.z));
      pivot.rotation.y = living ? 1.18 : -0.53;
      if (id === 'indigo') pivot.rotation.x = 0.43;
    }
    if (living) audio.animal(id as Animal);
    box.append(viewer.domElement);
    viewer.domElement.setAttribute('aria-label', entry.name);
    draw();
    return true;
  }
  mode.addEventListener('click', () => {
    const show = box.hidden;
    if (show && !open()) return;
    mode.textContent = show ? 'See illustration' : 'Look in 3D';
    photo.hidden = show;
    bindVoice(container, show ? fieldMarks(id) : page, show);
    notes.hidden = box.hidden = !show;
    for (const el of lens.querySelectorAll<HTMLButtonElement>('[data-turn]')) el.hidden = !show;
  });
  for (const el of lens.querySelectorAll<HTMLButtonElement>('[data-turn]')) {
    el.addEventListener('click', () => {
      pivot.rotation.y += (Number(el.dataset.turn) * Math.PI) / 5;
      draw();
    });
  }
  let previousX = 0,
    previousY = 0;
  box.addEventListener('pointerdown', (e) => {
    if (!e.isPrimary) return;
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
