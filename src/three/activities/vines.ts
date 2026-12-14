import * as T from 'three';
import { plantState } from '../../data/plantCycles';
import type { InvasivePlantEntity, NativePlantEntity } from '../../systems/state';
import { BAG, BRANCHES, BULBILS, careStage, PULL, SNIPS, type Point as Touch } from '../../systems/vineCare';
import { butterfly } from '../cover';
import { heart, plant, tuft } from '../flora';
import { makeBot } from '../robot';
import { clamp, polar, Shapes, V, type Point } from '../shapes';
import { mulberry32 } from '../../systems/rng';
import { stage } from '../stage';
import { Closeup, ease, point } from './view';

/** A rough, lopsided aerial tuber, with eyes and a scar where its stalk broke. */
export function bulbil() {
  const s = new Shapes().paint('cork');
  s.ball(0xa5602d, [0, 0, 0], [.94, 1.08, .88], [.13, 0, -.23], 15);
  s.ball(0xb36c34, [.21, .25, .07], [.76, .83, .67], undefined, 10);
  s.rod(0x735431, [0, .9, 0], [-.13, 1.26, 0], .17, .075);
  for (let i = 0; i < 13; i++) {
    const a = i * 2.4, h = -.72 + i * .123;
    const p = polar([0, h, 0], a, Math.sqrt(1 - h * h) * .87);
    s.ball(i % 3 === 0 ? 0x804824 : 0xd99451, p, [.114, .154, .103], [0, a, .3], 6);
  }
  return s.mesh();
}

function satchel() {
  const s = new Shapes().paint('cloth');
  s.box(0xb86834, [0, 0, 0], [79, 57, 51], 14);
  s.box(0x743d28, [0, 29, 0], [83, 12, 55], 5);
  s.box(0x472b20, [0, 35, 0], [72, 3, 45], 1);
  for (const d of [-1, 1]) {
    s.box(0xf0ad56, [d * 24, 0, 0], [8, 57, 54], 3);
    s.paint('enamel').box(0xffde78, [d * 24, 9, 29], [12, 10, 4], 2);
    s.paint('cloth');
  }
  s.box(0x327666, [0, 0, 28], [30, 24, 5], 2);
  s.ball(0xffebad, [0, 1, 31], [10, 5, 1.6], [0, 0, .63]);
  s.rod(0x357d56, [-8, -6, 33], [4, 4, 33], 1);
  return s.mesh();
}

// The three stems go through the same snip and bulbil coordinates as the
// gesture rules. Their leaf stalks and loops wind in front of the host.
function climber(i: number, dry: boolean) {
  const a = SNIPS[i], b = BULBILS[i];
  const sign = i === 0 ? -1 : 1;
  const foot = [159, 283, 362][i];
  const turns = [
    point(a.x, a.y, 175), point(a.x - sign * 14, a.y - 32, 183),
    point(b.x + sign * 10, b.y + 43, 149), point(b.x, b.y + 22, 190),
    point(b.x - sign * 7, b.y - 22, 196), point(b.x + sign * 24, b.y - 55, 158),
    point([183, 291, 377][i], [118, 95, 147][i], 116), point([232, 210, 308][i], 90 + 25 * i, 36),
  ];
  // Especially on the short right stem, keep the bend above its cut mark.
  if (i === 2) turns.splice(2, 1);
  const end = [
    point(foot, 449, 0), point(foot + sign * 15, 417, 66),
    point(a.x + sign * 8, a.y + 29, 143), turns[0],
  ];
  function stem(nodes: Point[], leaves: number) {
    const s = new Shapes();
    const path = new T.CatmullRomCurve3(nodes.map(V));
    const pos = (t: number) => path.getPointAt(t).toArray() as Point;
    const n = leaves * 4;
    let last = nodes[0];
    for (let j = 1; j <= n; j++) {
      const q = pos(j / n);
      s.paint('blade').rod(dry ? 0x946039 : 0x719722, last, q, 4.5, 4.1, 9);
      s.ball(dry ? 0x925f37 : 0x62932f, q, [4.4, 4.4, 4.4], undefined, 6);
      last = q;
    }
    for (let j = 0; j < leaves; j++) {
      if (dry && j % 3 === 2) continue;
      const edge = j % 2 ? -1 : 1, q = pos(.12 + .77 * j / leaves);
      const joint = polar(q, edge * 1.1, 16 + j % 3 * 4, 5);
      s.rod(dry ? 0x936234 : 0x688f30, q, joint, 2.1, 1.3);
      heart(s, joint, edge * .43, (30 + (j + i) % 4 * 6) * (dry ? .71 : 1),
        dry ? 0xbf7738 : [0x93bf29, 0xb5d93c, 0x78b831][(i + j) % 3], false);
    }
    return s.mesh();
  }
  const upper = stem(turns, 10), lower = stem(end, 3);
  upper.geometry.translate(-a.x, a.y, -175);
  lower.geometry.translate(-foot, 449, 0);
  lower.position.set(foot, -449, 0);
  return { upper, lower };
}

export function vineRescue(view: Closeup, surface: Element, vine: InvasivePlantEntity, host: NativePlantEntity | undefined, day: number, frost: boolean) {
  const work = vine.care!;
  const scene = view.scene;
  view.clearing(vine.id);
  const state = host ? plantState(host, day) : undefined;
  const bush = state?.form === 'palmetto' || state?.form === 'rosemary';
  if (host && state) {
    const tree = plant(state.form, host.id, { ...state, lite: stage?.lite });
    tree.geometry.computeBoundingBox();
    const size = tree.geometry.boundingBox!.getSize(new T.Vector3());
    tree.scale.setScalar(Math.min(670 / size.x, 406 / size.y));
    tree.rotation.y = host.id * 2.392;
    tree.position.set(...view.at(264, 423));
    view.ground.add(tree);
    view.shadow(264, 423, 510, 340);
  }
  // Match the protected limbs to the hit test. A hostless vine covers an old snag.
  const branch = new Shapes().paint(bush ? 'blade' : 'bark');
  const color = bush ? 0x929931 : 0x8e5934;
  branch.rod(color, point(268, 457, 38), point(264, 418, 137), 21, 13);
  BRANCHES.forEach(([a, b], i) => {
    const base = point(a.x, a.y, 137), tip = point(b.x, b.y, 137);
    branch.rod(color, base, tip, i ? 10 : 14, i ? 5 : 10, 10);
    branch.ball(color, base, [11, 12, 10]);
    branch.rod(0xe8bb79, [base[0] - 3, base[1], 147], [tip[0] - 2, tip[1], 142], 1.5, 1, 4);
    if (i) {
      const fork = point(b.x + Math.sign(b.x - a.x) * 26, b.y - 34, 26);
      branch.rod(color, tip, fork, 5, 2);
    }
  });
  scene.add(branch.mesh());
  const dry = plantState(vine, day, frost).phase === 3;
  const stems = SNIPS.map((_, i) => {
    const parts = climber(i, dry);
    const fruit = bulbil();
    scene.add(parts.upper, parts.lower, fruit);
    return { ...parts, fruit, start: new T.Vector3(BULBILS[i].x, -BULBILS[i].y, 282), cut: work.cuts.includes(i) ? -1 : Infinity, caught: work.bagged.includes(i) ? -1 : Infinity };
  });
  const rope = new Shapes();
  for (const f of [159, 283, 362]) {
    const q = point(f, 447, 77);
    rope.rod(0x61912a, point(PULL.x, PULL.y, 92), q, 3.7, 3.2);
    rope.rod(0x507326, q, point(f, 449), 3.1);
  }
  const loose = rope.mesh();
  scene.add(loose);
  const pack = satchel();
  pack.rotation.x = .38;
  pack.position.set(...point(BAG.x, BAG.y, 228));
  scene.add(pack);
  const shade = view.shadow(BAG.x, BAG.y + 29, 147, 127);
  const bot = makeBot(view.ground);
  bot.root.position.set(...view.at(52, 488));
  bot.root.scale.setScalar(85);
  bot.root.rotation.y = .95;
  view.shadow(52, 488, 143);
  const grass = new Shapes();
  for (const x of [111, 166, 286, 348, 464]) tuft(grass, mulberry32(x), view.at(x, 453), 22, false, 14);
  view.ground.add(grass.mesh());
  const wing = butterfly(scene);
  wing.root.scale.setScalar(178);
  let released = work.pulled ? -1 : Infinity;
  let pointer: { index: number; dx: number; dy: number } | undefined;
  view.mount(surface, 540, seconds => {
    const t = view.reduced ? 0 : seconds;
    if (work.pulled && released === Infinity) released = seconds;
    const freed = work.pulled ? (view.reduced ? 1 : ease((seconds - released) / .64)) : 0;
    const step = careStage(work);
    const tug = pointer?.index === -1 && step === 'pull' ? clamp(pointer.dy, 0, 76) : 0;
    bot.animate(t, 0, work.pulled, !!pointer && !view.reduced);
    bot.head.rotation.x = -.23 - tug * .001;
    bot.head.rotation.y = .24 + Math.sin(t * 1.2) * .12;
    pack.visible = shade.visible = step !== 'snip';
    loose.visible = step === 'pull' || (work.pulled && freed < .46);
    loose.position.y = -tug * .62 - 62 * freed;
    for (const [i, item] of stems.entries()) {
      if (work.cuts.includes(i) && item.cut === Infinity) item.cut = seconds;
      if (work.bagged.includes(i) && item.caught === Infinity) {
        item.caught = seconds;
        item.start.copy(item.fruit.position);
      }
      const cut = item.cut === Infinity ? 0 : view.reduced ? 1 : ease((seconds - item.cut) / .35);
      const caught = item.caught === Infinity ? 0 : view.reduced ? 1 : ease((seconds - item.caught) / .3);
      const a = SNIPS[i], b = BULBILS[i];
      item.lower.scale.y = 1 - .80 * cut;
      item.lower.rotation.z = cut * (i % 2 ? -.57 : .53);
      item.lower.visible = item.upper.visible = freed < 1;
      item.upper.position.set(a.x + (i - 1) * freed * 15, -a.y + 12 * cut - tug * .58 - freed * 100, 175);
      item.upper.scale.setScalar(1 - .97 * freed);
      item.upper.rotation.z = .014 * Math.sin(t + i) + (i - 1) * .56 * freed;
      const drag = pointer?.index === i ? pointer : undefined;
      item.fruit.scale.setScalar((drag ? 25 : 21) * (1 - caught * .56));
      if (item.caught === Infinity) {
        item.fruit.position.set(b.x + (drag?.dx ?? 0), -b.y - (drag?.dy ?? 0), drag ? 420 : 282);
      } else {
        // The same bulbil settles in the bag for touch and keyboard play.
        const x = BAG.x + (i - 1) * 20, y = -BAG.y + (i === 1 ? 41 : 35);
        item.fruit.position.set(x, y, 244).lerp(item.start, 1 - caught);
        item.fruit.position.y += Math.sin(caught * Math.PI) * 32;
      }
      item.fruit.rotation.z = (i - 1) * .38 + (drag ? .5 : 0);
    }
    wing.root.visible = work.pulled;
    if (work.pulled) {
      wing.root.position.set(320 + Math.sin(t * 1.4) * 54 - 217 * (1 - freed), -221 + Math.cos(t * 2) * 25, 345);
      wing.root.rotation.set(.8, .36, -.26);
      wing.flap(t);
    }
  });
  return (index: number, start?: Touch, at?: Touch) => {
    pointer = start && at ? { index, dx: at.x - start.x, dy: at.y - start.y } : undefined;
  };
}
