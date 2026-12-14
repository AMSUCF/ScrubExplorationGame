import { RHIZOME_SIZE, type DigProgress, type Rhizome } from '../../systems/minigames/rhizome';
import { mulberry32 } from '../../systems/rng';
import { plant, tuft } from '../flora';
import { polar, Shapes, tau, type Point } from '../shapes';
import { Closeup, ease } from './view';

/** The graph used to check the player's trace also builds the buried rhizomes. */
export function digSite(view: Closeup, surface: Element, graph: Rhizome, work: DigProgress, seed: number) {
  view.clearing(seed, 270, 1.11, 26);
  const rng = mulberry32(seed), sand = new Shapes();
  const origin = RHIZOME_SIZE / 2;
  const center = view.at(origin, origin);
  sand.ball(0xf4cf93, center, [284, 2, 312], undefined, 48, .06);
  sand.paint('cork');
  // A scooped-out edge, scattered quartz and the longer roots in the bank.
  for (let i = 0; i < 124; i++) {
    const a = tau * i / 124, d = 282 + rng() * 18;
    const p = view.at(origin + Math.cos(a) * d, origin + Math.sin(a) * d * .95);
    sand.ball(i % 2 ? 0xeebc7e : 0xf6d29d, p, [9 + rng() * 17, 4 + rng() * 15, 14 + rng() * 11], undefined, 5);
    if (i % 7 === 0) tuft(sand, rng, p, 34, i % 4 === 0);
  }
  for (let i = 0; i < 380; i++) {
    const p = polar(center, rng() * tau, Math.sqrt(rng()) * 271, 1.8);
    const size = 1 + rng() * 2;
    sand.ball(i % 3 ? 0xd5a36b : 0xffecbd, p, [size, .75, size * .82], undefined, 3);
  }
  const shoots = new Shapes();
  const segments = graph.nodes.map((p, i) => {
    if (!i) return;
    const parent = graph.nodes[graph.parent[i]];
    const a = view.at(parent.x, parent.y, 3), b = view.at(p.x, p.y, 3);
    sand.rod(0xb57f49, a, b, 6, 6);
    sand.ball(0xb57f49, b, [6, 6, 6], undefined, 6);
    const runner = new Shapes();
    const joint = (f: number, h = 5): Point => view.at(parent.x + f * (p.x - parent.x), parent.y + f * (p.y - parent.y), h);
    runner.rod(0xffec9c, joint(0), joint(1), 4.2, 4.2);
    runner.rod(0xfbb83d, joint(.62), joint(.71), 5.2, 5.2);
    runner.ball(0xfff4c7, joint(1), [4.4, 4.4, 4.4], undefined, 7);
    for (let k = 0; k < 3; k++) runner.rod(0xffe8b5, joint(.67), polar(joint(.67), k * 2.4 + i, 12), 1.1, .2, 4);
    const mesh = runner.mesh();
    view.ground.add(mesh);
    if (graph.tips.includes(i)) {
      const shoot = new Shapes();
      shoot.ball(0x774324, b, [14, 6, 14]);
      for (let k = 0; k < 7; k++) {
        const tip = polar(b, k * 2.4, 15 + rng() * 9, 12 + rng() * 14);
        const mid = polar(b, k * 2.4, 9, 15);
        const left = polar(mid, k * 2.4 - 1.57, 6), right = polar(mid, k * 2.4 + 1.57, 6);
        shoot.face(b, left, right, 0x346e28);
        shoot.face(left, tip, right, k % 2 ? 0x74a922 : 0x548935, [.7, 1.53, 1]);
      }
      const sprout = shoot.mesh();
      sprout.geometry.translate(-b[0], -b[1], -b[2]);
      sprout.position.set(...b);
      view.ground.add(sprout);
      return { i, mesh, sprout, lifted: Infinity };
    }
    return { i, mesh };
  });
  shoots.ring(0xffdc65, view.at(origin, origin, 8), 41, 3.3, [Math.PI / 2, 0, 0]);
  const clump = plant('cogon', seed, { phase: 0, lite: true });
  clump.scale.setScalar(51);
  clump.position.set(...center);
  view.ground.add(sand.mesh(0, false), shoots.mesh(), clump);
  view.mount(surface, RHIZOME_SIZE, time => {
    for (const s of segments) {
      if (!s) continue;
      s.mesh.visible = work.covered[s.i];
      if (!s.sprout || !s.mesh.visible) continue;
      if (s.lifted === Infinity) s.lifted = time;
      const lift = view.reduced ? 1 : ease((time - s.lifted!) / .39);
      s.sprout.scale.setScalar(1 - lift * .88);
      s.sprout.position.y = 3 + Math.sin(lift * Math.PI) * 33;
    }
  });
}
