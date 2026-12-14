import * as T from 'three';
import type { FireCell } from '../systems/fire';
import { hash2 } from '../systems/rng';
import type { Weather } from '../systems/weather';
import { Point, Shapes, tau } from './shapes';

// A rounded base tapers to a narrow, curling tip without seams between segments.
const tongue = new T.LatheGeometry(
  [[0, 0], [.72, .018], [.98, .17], [1, .28], [.81, .46], [.43, .67], [.18, .83], [0, 1]]
    .map(([x, y]) => new T.Vector2(x, y)), 8,
);

/** The root stays planted on the scorched tile. Only the flames bend in the wind. */
export function fieldFire(root: T.Group, cell: FireCell) {
  const phase = hash2(cell.tx, cell.ty, 65) * tau;
  const flames = new Shapes();
  // Outer tongues wrap around a tall centre, with a low skirt of hot yellow flame.
  for (let i = 0; i < 15; i++) {
    const low = i > 7, a = phase + i * tau / 7;
    const r = i === 0 ? 0 : low ? .39 : .26;
    const x = Math.sin(a) * r, z = Math.cos(a) * r;
    const h = i === 0 ? 1.23 : (low ? .62 : 1) * (.63 + .5 * hash2(i, cell.tx, cell.ty));
    const w = !i ? .31 : low ? .143 : .213;
    flames.add(tongue, low ? 0xffe139 : 0xff7d0f, [x, .01, z], [w, h, w], [0, 0, .12 * Math.cos(a)]);
  }
  const lit = new T.Mesh(flames.geometry(), new T.MeshBasicMaterial({ vertexColors: true }));
  root.add(lit);

  // Two offset poses curl neighbouring tips independently in the same draw call.
  const g = lit.geometry;
  const pos = g.getAttribute('position');
  const color = g.getAttribute('color');
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    pos.setX(i, pos.getX(i) + Math.sin(y * 6) * y * .096);
    color.setY(i, color.getY(i) * Math.max(.13, 1.17 - 1.12 * y));
  }
  g.morphTargetsRelative = true;
  g.morphAttributes.position = [0, Math.PI / 2].map((offset) => {
    const delta = new T.BufferAttribute(new Float32Array(pos.count * 3), 3);
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i), wave = 7 * pos.getX(i) + 4 * pos.getZ(i) - 3 * y + offset;
      delta.setXYZ(i, .096 * y * Math.cos(wave), .16 * y * Math.sin(wave), .064 * y * Math.sin(wave));
    }
    return delta;
  });
  lit.updateMorphTargets();

  const plume = new Shapes();
  plume.ball(0x796d63, [0, 0, 0], [.47, .52, .44], undefined, 6);
  plume.ball(0x887b71, [.32, -.12, .09], [.35, .36, .36], undefined, 6);
  plume.ball(0x786e69, [-.24, .28, 0], [.38, .4, .36], undefined, 6);
  const smoke = plume.mesh(0, false);
  Object.assign(smoke.material, { transparent: true, depthWrite: false, side: T.FrontSide });
  root.add(smoke);
  const flecks = new Shapes();
  for (let i = 0; i < 6; i++) {
    const a = i * 2.4 + phase;
    flecks.ball(i % 2 ? 0xff890d : 0xffed65, [.38 * Math.sin(a), i * .14, .38 * Math.cos(a)], [.019, .043, .019], undefined, 3);
  }
  const embers = flecks.mesh(0, false);
  root.add(embers);

  function animate(t: number, { wind, windSpeed }: Weather) {
    const wave = t * 11 + phase;
    lit.morphTargetInfluences![0] = Math.sin(wave);
    lit.morphTargetInfluences![1] = Math.cos(wave);
    const height = .52 + .16 * Math.min(cell.heat, 3);
    lit.scale.y = height * (1 + .09 * Math.sin(7 * t + phase));
    lit.rotation.set(wind.y * windSpeed * .39, 0, -wind.x * windSpeed * .39);
    const age = (t * .67 + phase) % 1;
    const drift = windSpeed * (.35 + 2.4 * age);
    smoke.position.set(drift * wind.x, height * .86 + 2.6 * age, drift * wind.y);
    smoke.scale.setScalar(.38 + age * 1.03);
    smoke.material.opacity = .34 * (1 - age) * Math.min(1, 8 * age);
    const rise = (t * 1.37 + phase) % 1;
    embers.position.set(wind.x * windSpeed * rise, .22 + rise * 1.26, wind.y * windSpeed * rise);
    embers.scale.setScalar(Math.sin(rise * Math.PI));
  }
  return { root, animate };
}

/** One short, forked channel, anchored at the struck tile. */
export function lightning() {
  const path: Point[] = [[0, 0, 0], [.27, .84, -.1], [-.14, .73, -.1], [.42, 1.61, 0],
    [.14, 1.5, 0], [.5, 2.46, -.25], [.08, 2.34, -.25], [.8, 4.45, .12], [.18, 4.21, .12], [.41, 8, 0]];
  const lines = new Shapes();
  for (let i = 1; i < path.length; i++) lines.rod(0xfffdeb, path[i - 1], path[i], .036, .04, 6);
  lines.rod(0xbdefff, path[5], [-.54, 1.78, 0], .022, .018);
  lines.rod(0xbdefff, [-.54, 1.78, 0], [-.29, 1.82, 0], .018);
  lines.rod(0xbdefff, [-.29, 1.82, 0], [-.86, .98, -.08], .018, .002);
  const bolt = new T.Mesh(lines.geometry(), new T.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false }));
  bolt.visible = false;
  return bolt;
}
