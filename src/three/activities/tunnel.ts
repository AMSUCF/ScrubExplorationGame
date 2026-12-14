import * as T from 'three';
import type { GuestId } from '../../data/species';
import type { ScopeGuest } from '../../systems/minigames/burrowScope';
import { mulberry32 } from '../../systems/rng';
import { palmetto, tuft } from '../flora';
import { Shapes, type Point } from '../shapes';
import { animal } from '../wildlife';
import { Closeup, point } from './view';

function neighbor(id: GuestId) {
  const s = new Shapes();
  if (id === 'frog') {
    // Stout gopher frog, broken dark spots, pale upper lip and folded hind legs.
    s.paint('scales').ball(0xb99d62, [0, -2, 0], [9, 7, 7]);
    s.ball(0xffe4a6, [0, -3, 3], [7, 5, 5]);
    s.ball(0xd8b272, [0, 2.5, 3], [10, 5, 6]);
    s.ball(0xffedbf, [0, .2, 6.7], [8.2, 1, 2.1]);
    for (const k of [-1, 1]) {
      s.ball(0x938353, [k * 8, -5, 0], [4.8, 4.5, 5]);
      s.rod(0xb19b5d, [k * 6, -.5, 5], [k * 5, -9, 6], 1.8, 1);
      for (let i = -1; i <= 1; i++) s.rod(0xdab072, [k * 5, -9, 6], [k * 5 + i * 2.1, -10, 7], .6, .25);
      s.ball(0x98733e, [k * 5.9, 6, 5], [3.2, 3.4, 3]);
      s.ball(0x281916, [k * 5.9, 6.2, 7], [2.5, 2.4, 2]);
      s.ball(0xfffbda, [k * 5.6 - .5, 7, 9], [.66, .66, .5]);
      s.ball(0x643c26, [k * 2, 3.6, 8.6], [.57, .47, .45]);
      for (let i = 0; i < 4; i++) s.ball(0x57452c, [k * (8 + Math.sin(i * 3.8) * 1.8), -5 + i * 3.1, 4], [1.45, 1.1, 1.3]);
    }
  } else {
    const beetle = id === 'beetle';
    const shell = beetle ? 0x243c47 : 0x994822;
    const limb = beetle ? 0x402f27 : 0xd68c48;
    s.ball(shell, [0, 0, 0], [7, beetle ? 6 : 5, 4]);
    s.ball(shell, [7, -.3, .8], [4, 4, 3.8]);
    for (const side of [-1, 1]) {
      s.ball(0x17141a, [8, side * 1.9, 3.7], [1.2, 1.2, 1]);
      s.ball(0xffefdb, [8.3, side * 1.9 + .3, 4.6], [.43, .43, .3]);
      const antenna: Point = [13, side * 4.5, 2];
      s.rod(limb, [8, side * 1.7, 1], antenna, .55, .4);
      if (!beetle) s.rod(limb, antenna, [19, side * 12, 1], .4, .15);
      s.ball(beetle ? 0x466075 : 0xc47940, [-1, side * 2.2, 2], [6.5, 2.1, 2.5]);
      for (let j = -1; j <= 1; j++) {
        const long = !beetle && j < 0;
        const knee: Point = [long ? -9 : j * 6, side * (long ? 12 : 7), 0];
        s.rod(limb, [j * 4, side * 2, 0], knee, long ? 2.3 : .96, .7);
        s.rod(limb, knee, [long ? -16 : j * 9 - 1, side * (long ? 1 : 9), 0], .74, .4);
      }
    }
  }
  return s.mesh(.13);
}

type TunnelPoint = { x: number; y: number };
type LiveGuest = ScopeGuest & { seen: boolean };

export function scopeTunnel(view: Closeup, surface: Element, at: (depth: number) => TunnelPoint,
  guests: LiveGuest[], readDepth: () => number, radius: number) {
  const rng = mulberry32(2525);
  view.scene.background = new T.Color(0xccebe6);
  view.sun.intensity = .84;
  view.light.intensity = .91;
  view.sun.castShadow = false;
  const soil = new Shapes().paint('cork');
  soil.box(0x955734, [90, -621, -54], [2340, 1172, 68]);
  for (let i = 0; i < 6; i++) {
    for (let j = -12; j < 16; j++) {
      const x = j * 62, y = 70 + i * 55;
      soil.ball([0xcf9459, 0xbb7946, 0xb87449, 0x9f5437, 0x9c5231, 0x723924][i],
        point(x, y + Math.sin(j + i) * 10, -19), [74, 41, 10], undefined, 10);
    }
  }
  for (let i = 0; i < 800; i++) {
    const r = .55 + 3.5 * rng();
    soil.ball(i % 4 === 0 ? 0xeeb978 : 0x703e28, point(rng() * 730 - 275, 47 + rng() * 354, -9), [r, r * .68, 1], [0, 0, rng() * 4], 3);
  }
  for (let i = -20; i < 24; i++) {
    const x = i * 21 + rng() * 7;
    const p = point(x, 36, -3);
    if (i % 6 === 0) palmetto(soil, rng, p, 31 + rng() * 21, true);
    if (Math.abs(x - 30) > 22) tuft(soil, rng, p, 12 + rng() * 16);
    soil.paint('cork').ball(0xf8da95, p, [21, 6 + rng() * 5, 6], undefined, 7);
    let start = p;
    const length = 2 + Math.floor(rng() * 7), lean = rng() * 5 - 2.5;
    for (let k = 1; k <= length; k++) {
      const tip = point(start[0] + lean + rng() * 9 - 4.5, 38 + k * 10, -4);
      soil.rod(0x73422a, start, tip, 2.3 / k, 1.4 / k);
      if (k % 2 === 1) soil.rod(0x73422a, tip, [tip[0] + (rng() < .5 ? -10 : 10), tip[1] - 7, -4], .87, .14);
      start = tip;
    }
  }
  // Raised lips around a shadowed tunnel. The chamber widens at the bottom.
  const path = Array.from({ length: 51 }, (_, i) => at(i / 50));
  // Bridge successive cross sections instead of stacking overlapping spheres.
  soil.paint();
  let previous: Point[] | undefined;
  path.forEach(({ x, y }, i) => {
    const a = path[Math.max(0, i - 1)], b = path[Math.min(path.length - 1, i + 1)];
    const angle = Math.atan2(b.y - a.y, b.x - a.x);
    const section = (offset: number, z: number) => point(x - offset * Math.sin(angle), y + offset * Math.cos(angle), z);
    const ridge = 24 + rng() * 3;
    const row = [section(-ridge, 0), section(-22, 6), section(-17, 2), section(0, 0), section(17, 2), section(22, 6), section(ridge, 0)];
    const shades = [0xad6738, 0x683622, 0x391e14, 0x321a14, 0x512619, 0x93512f];
    if (previous) {
      for (let j = 0; j < row.length - 1; j++) {
        soil.face(previous[j], previous[j + 1], row[j], shades[j]);
        soil.face(row[j], previous[j + 1], row[j + 1], shades[j]);
      }
    }
    previous = row;
  });
  for (const [p, r] of [[path[0], 21], [path[49], 33]] as const) {
    soil.ball(0x693a23, point(p.x, p.y, 2), [r + 4, r + 3, 4], undefined, 20);
    soil.ball(0x391e14, point(p.x, p.y, 6), [r, r, 3], undefined, 20);
  }
  view.scene.add(soil.mesh(0, false));
  const cable = new Shapes();
  let last = point(30, 17, 10);
  // Equal-sized links can be paid out by changing a single draw range.
  const section = new Shapes();
  path.forEach(({ x, y }, i) => {
    const tip = point(x - 15, y, 13);
    section.rod(i % 5 ? 0x28434a : 0x999772, last, tip, 1.46);
    section.ball(0x385156, tip, [1.5, 1.5, 1.5], undefined, 6);
    last = tip;
  });
  const wire = section.mesh(0, false);
  const linkSize = wire.geometry.index!.count / path.length;
  view.scene.add(wire);
  cable.paint('enamel').box(0x227d78, [-16, 3, 14], [11, 17, 7], 2);
  cable.box(0xffc449, [-16, 6, 14], [12, 3, 8], 1);
  cable.ball(0xfff5ba, [-14, -4, 17], [5, 4, 3]);
  const scope = cable.mesh(.1, false);
  const light = new T.PointLight(0xffedc0, 2500, 117, 2);
  view.scene.add(scope, light);
  const visitors = guests.map(g => {
    const id = g.id;
    if (id === 'beetle' || id === 'cricket' || id === 'frog') {
      const root = neighbor(id);
      root.rotation.z = id === 'frog' ? .12 : -.48;
      view.scene.add(root);
      return { root };
    }
    const actor = animal(view.scene, id);
    actor.root.scale.setScalar(id === 'tortoise' ? 37 : id === 'indigo' ? 27 : 20);
    actor.root.rotation.set(.18, id === 'indigo' ? 1.29 : -.84, 0);
    return actor;
  });
  view.mount(surface, 180, time => {
    const depth = readDepth(), p = at(depth);
    scope.position.set(...point(p.x, p.y));
    light.position.set(...point(p.x, p.y, 85));
    wire.geometry.setDrawRange(0, linkSize * (1 + Math.floor(depth * (path.length - 1))));
    visitors.forEach((actor, i) => {
      const g = guests[i], q = at(g.depth), dist = Math.hypot(p.x - q.x, p.y - q.y);
      actor.root.visible = dist <= radius;
      if (!actor.root.visible) return;
      const offset = 'animate' in actor ? (g.id === 'indigo' ? 4 : 9) : 0;
      actor.root.position.set(...point(q.x, q.y + offset, 38));
      if ('animate' in actor) actor.animate(view.reduced ? 0 : time, false);
      else if (!view.reduced) actor.root.scale.y = 1 + .054 * Math.sin(time * 3 + i);
    });
  });
}
