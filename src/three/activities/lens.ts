import type { NativeAnimalId } from '../../data/species';
import { animalPose, lensFocus, type Pose } from '../../systems/minigames/portrait';
import { mulberry32 } from '../../systems/rng';
import { palmetto, plant, tuft } from '../flora';
import { Shapes } from '../shapes';
import { stage } from '../stage';
import { wildflower } from '../wildflowers';
import { animal } from '../wildlife';
import { Closeup } from './view';

const SPAN = 640;
const SIZE = { tortoise: 236, jay: 178, indigo: 179, mouse: 142 };
const perchY = 134;

function perch() {
  const wood = new Shapes().paint('bark');
  wood.rod(0x7c5437, [24, -perchY - 10, 12], [-6, -20, 0], 16, 10);
  wood.rod(0x8f6343, [-45, -15, 0], [55, -4, 0], 10, 6);
  wood.rod(0x754938, [4, -54, 0], [-51, -38, 2], 8, 2);
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4;
    wood.paint('blade').ball(i % 2 ? 0x728434 : 0x527536, [Math.cos(a) * 32 - 25, -50 + Math.sin(a) * 19, 9], [19, 6, 10], [0, .4, a], 7);
  }
  return wood.mesh();
}

/** Use the scoring pose as the source for both the reticle and the 3D subject.
 * One unit of pan is one viewfinder width. */
export function wildlifeLens(view: Closeup, frame: HTMLElement, species: NativeAnimalId, seed: number,
  read: () => { pose: Pose; t: number; pan: { x: number; y: number } }) {
  const rng = mulberry32(seed), jay = species === 'jay';
  view.floor(530, .39);
  view.sun.target.position.set(640, -450, 0);
  view.sun.position.set(110, 510, 372);
  const brush = new Shapes();
  for (let i = 0; i < 36; i++) {
    const x = (i % 18 - 2) * 106;
    const p = view.at(x, i < 18 ? 95 + rng() * 149 : 919 + rng() * 170);
    palmetto(brush, rng, p, 68 + rng() * 92, true);
    if (i % 3 === 0) {
      const bush = plant(jay ? 'oak' : 'rosemary', i + seed, { lite: true });
      bush.position.set(...p);
      bush.scale.setScalar(150);
      view.ground.add(bush);
    }
  }
  for (let i = 0; i < 318; i++) {
    const p = view.at(rng() * 1510 - 126, rng() * 860);
    tuft(brush, rng, p, 9 + rng() * 34, i % 5 === 0, 8);
    if (i % 6 === 0) wildflower(brush, i % 12 ? 'bidens' : 'greeneyes', p, 34 + rng() * 31, rng() * 6);
  }
  view.ground.add(brush.mesh(0, false));
  const perches = jay ? [perch(), perch(), perch()] : [];
  for (const branch of perches) view.ground.add(branch);
  const flower = new Shapes();
  wildflower(flower, 'bidens', [0, 0, 0], 52, -.23, true);
  const snack = flower.mesh();
  view.ground.add(snack);

  const subject = animal(view.ground, species);
  const scale = SIZE[species];
  subject.root.scale.setScalar(scale);
  const shade = view.shadow(0, 0, scale * 1.48, scale * .77);
  let amount = 0, last = 0;
  view.mount(frame, SPAN, () => {
    const { pose, t, pan } = read();
    const x = pose.x * SPAN * 2, y = pose.y * SPAN * 1.4;
    view.panX = pan.x * SPAN;
    view.panY = pan.y * SPAN;
    const focus = lensFocus(t);
    if (stage) stage.renderer.domElement.style.filter = focus > .86 ? 'none' : 'blur(' + ((1 - focus) * 3.3).toFixed(1) + 'px)';
    amount += (Number(pose.pose) - amount) * Math.min(1, (t - last) * 10);
    last = t;
    const moving = jay ? t % 2.1 > 1.68 : species === 'mouse' ? t % 1.7 < .425 : !pose.pose;
    const { root, neck } = subject;
    subject.animate(t, moving, amount);
    root.visible = !pose.hidden;
    root.rotation.y = pose.facing * (species === 'indigo' ? 1.27 : 1.04);
    root.position.set(...view.at(x, y, jay ? perchY : 0));
    shade.visible = !pose.hidden && !jay;
    shade.position.copy(root.position);
    shade.position.y = .8;
    snack.visible = species === 'tortoise' && amount > .015;
    if (species === 'tortoise') {
      neck.rotation.x += (.56 + .16 * Math.sin(10 * t)) * amount;
      snack.position.set(...view.at(x + pose.facing * 123, y + 33));
      snack.scale.setScalar(amount);
    } else if (species === 'mouse') {
      root.rotation.x = -.39 * amount;
      root.position.y = 17 * amount;
      neck.rotation.x += .09 * amount;
    } else if (jay) {
      neck.rotation.y += amount * Math.sin(t * 4.5) * .51;
      neck.rotation.x -= amount * .23;
      for (let i = 0; i < perches.length; i++) {
        const k = Math.floor(t / 2.1) + i - 1;
        const target = animalPose('jay', k * 2.1 + .1, seed);
        const branch = perches[i];
        branch.position.set(...view.at(target.x * 1280, target.y * 896, perchY));
        // Don't let another foreground branch obscure the bird's face.
        branch.visible = k >= 0 && (i === 1 || Math.abs(target.x * 1280 - x) > 105);
      }
    }
  });
}
