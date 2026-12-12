import * as T from 'three';
import { audio } from '../audio';
import { GuideEntry, InvasivePlantId, NativePlantId } from '../data/species';
import { AnimalEntity } from '../systems/state';
import { plant } from './flora';
import { disposeTree, group } from './shapes';
import { stage } from './stage';
import { animal } from './wildlife';

type Animal = AnimalEntity['species'];
type Subject = NativePlantId | InvasivePlantId | Animal;

const fieldMarks: Record<Subject, string> = {
  oak: 'Follow the low, twisting branches to the small, unlobed leaves.',
  hickory: 'Look for leaflets paired along a stem. Several leaflets make up one hickory leaf.',
  rosemary: 'Can you find the tiny, needle-like leaves arranged in rings along each stem?',
  palmetto: 'Look along a long leaf stalk. See how many pleated segments open out into one fan?',
  cogon: 'Find the fluffy white plumes above the blades. Natal grass has pink plumes.',
  natal: 'Look for rosy seed heads. They fade to a silvery color as the seeds ripen.',
  airpotato: 'Follow a climbing stem. Can you spot a brown bulbil hiding under a heart-shaped leaf?',
  pepper: 'Look for clusters of bright red fruit among the glossy green leaves.',
  tortoise: 'Compare the broad digging feet with the high, rounded shell. The plates on the shell are called scutes.',
  jay: 'Notice the pale throat and the smooth blue head. A Florida scrub-jay has no pointed crest.',
  mouse: 'Find the line where the cinnamon fur gives way to the pale belly.',
  indigo: 'Turn toward the head. Look for a warm patch of color under the chin.',
  iguana: 'Look behind the jaw for a large round scale, then follow the row of spines along the back.',
  tegu: 'Follow the black and pale bands down the tail. The strong legs help this lizard dig.',
  anole: 'Look below the chin. That colorful throat fan is called a dewlap.',
  cat: 'Look at the forward-facing eyes. They help a cat judge the distance to a small animal.',
};

// A small, on-demand canvas keeps the paused landscape visible behind the guide.
// Reuse it across visits and draw only in response to a turn.
let viewer: T.WebGLRenderer | undefined;

export function fieldLens(container: HTMLElement, entry: GuideEntry): () => void {
  if (!stage || !(entry.id in fieldMarks)) return () => {};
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
    <p hidden>${fieldMarks[id]}</p>`;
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
