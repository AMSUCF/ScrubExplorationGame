import * as T from 'three';
import { plantState } from '../../data/plantCycles';
import { type FireCellView, FIRE_LINE_SIZE } from '../../systems/minigames/fireLine';
import { mulberry32 } from '../../systems/rng';
import type { GameState } from '../../systems/state';
import { frostThisWinter } from '../../systems/weather';
import { plant, tuft } from '../flora';
import { debris } from '../props';
import { disposeTree, group, Shapes } from '../shapes';
import { Closeup } from './view';

const PITCH = 60, TILT = .99;

// The grid is a scale model of the fire window. Position everything from the
// same row-major cell list that supplies the keyboard and pointer controls.
export function firePatch(view: Closeup, surface: HTMLElement, state: GameState) {
  view.clearing(state.seed, 270, TILT, 25);
  const browned = state.weather.kind === 'cold' || frostThisWinter(state.seed, state.day);
  const plots = new Map<number, { key: string; patch: T.Group; flame?: T.Mesh }>();
  const spray = new Map<T.Mesh, number>();
  const cores = new Shapes();
  cores.ball(0xef3e17, [0, 11, 0], [19, 13, 17]);
  for (const side of [-1, 1, 0]) {
    cores.rod(0xff5d15, [side * 12, 13, 0], [side * 16 + 4, side ? 33 : 51, -4], side ? 9 : 14, 1);
    cores.ball(0xffac1c, [side * 9, 14, 9], [7, 13, 10]);
  }
  cores.ball(0xffef66, [0, 16, 16], [9, 14, 6]);
  cores.ball(0xffcf4c, [-10, 42, -4], [2, 4, 3]);
  const flame = cores.mesh(0, false);
  flame.material.emissive.setHex(0xd84407);
  const drops = new Shapes();
  for (let j = 0; j < 10; j++) {
    const a = j * 2.4;
    drops.ball(j % 3 ? 0x14aff6 : 0xa1efff, [19 * Math.cos(a), 5 + j * 1.8, 19 * Math.sin(a)], [3.7, 5.2, 3.7]);
  }
  const splash = drops.mesh(0, false);
  splash.material.emissive.setHex(0x073559);
  // Shared templates live with the scene, even after every flame is out.
  flame.visible = splash.visible = false;
  view.scene.add(flame, splash);
  view.mount(surface, FIRE_LINE_SIZE * PITCH, (time) => {
    for (const [i, plot] of plots) {
      if (!plot.flame) continue;
      const wave = view.reduced ? 0 : Math.sin(9 * time + i * 2);
      plot.flame.scale.y = 1 + .145 * wave;
      plot.flame.rotation.z = -.25 * state.weather.wind.x * state.weather.windSpeed + .075 * wave;
      plot.flame.rotation.x = .22 * state.weather.wind.y * state.weather.windSpeed;
    }
    for (const [mist, began] of spray) {
      const t = (performance.now() - began) / 470;
      if (t >= 1) { mist.removeFromParent(); spray.delete(mist); continue; }
      mist.position.y = 56 * t * (1 - t);
      mist.scale.set(.48 + t, (1 - t) * 1.3, .48 + t);
    }
  });
  return (cells: FireCellView[], doused?: FireCellView) => cells.forEach((c, i) => {
    const key = [c.thing, c.burning, c.firebreak, c.age < 2, c.fuel, c.fragile, c.surface].join('/');
    const last = plots.get(i);
    const width = Math.min(1.14, .83 + .075 * c.heat);
    if (last?.key === key) {
      if (last.flame) last.flame.scale.x = width;
      return;
    }
    if (last) {
      last.flame?.removeFromParent();
      last.patch.removeFromParent();
      disposeTree(last.patch);
    }
    const x = (i % FIRE_LINE_SIZE + .5) * PITCH;
    const y = (Math.floor(i / FIRE_LINE_SIZE) + .5) * PITCH;
    const patch = group(view.ground, ...view.at(x, y, 3));
    const rng = mulberry32(c.tx * 953 + c.ty);
    if (c.surface) {
      const water = new Shapes();
      water.box(0x347678, [0, -6, 0], [59, 12, 59 / Math.sin(TILT)], 4);
      if (c.surface === 'boardwalk') {
        water.paint('wood');
        for (let j = -2; j <= 2; j++) water.box(0xd5a577, [j * 12, 1, 0], [11, 3, 47]);
      } else {
        const off = rng() * 12 - 6;
        water.ball(0xa3dbda, [off, 1, -12], [13, .6, 1.7], undefined, 7);
        water.ball(0x76b8c4, [8 - off, 1, -6], [8, .6, 1.3], undefined, 7);
        if (rng() < .48) water.ball(0x95b74b, [off, 1, 10], [10, 1, 9], undefined, 8);
      }
      patch.add(water.mesh(.12, false));
      plots.set(i, { key, patch });
      return;
    }
    const land = new Shapes().paint('cork');
    const bare = c.firebreak || c.fuel < .06;
    const color = c.firebreak ? 0xffdfa3 : c.burning ? 0x58352b : c.age < 2 ? 0x87745f :
      bare ? 0xf2d896 : c.fuel > .68 ? 0x9ba957 : c.fuel > .37 ? 0xb6bb66 : 0xd1c578;
    land.box(color, [0, -6, 0], [59, 12, 59 / Math.sin(TILT)], 4);
    if (c.firebreak) {
      for (let j = -2; j <= 2; j++) land.rod(0xb28d55, [j * 10 - 5, 0, 26], [j * 10 + 5, 0, -26], 2);
    } else if (!c.burning) {
      for (let j = 0; j < c.fuel * 7; j++)
        tuft(land, rng, [rng() * 42 - 21, 0, rng() * 51 - 25], 5 + rng() * 8, j % 3 === 0, 6);
    }
    patch.add(land.mesh(0, false));
    const e = c.thing && !c.burning && state.entities.find(e => 'tx' in e && e.tx === c.tx && e.ty === c.ty &&
      (e.kind === 'burrow' ? c.thing === 'burrow' : 'species' in e && e.species === c.thing));
    if (e) {
      let model: T.Mesh | undefined;
      if (e.kind === 'nativePlant' || e.kind === 'invasivePlant') {
        const info = plantState(e, state.day, browned);
        model = plant(info.form, e.id, { ...info, lite: true, frost: browned });
      } else if (e.kind === 'hazard' || e.kind === 'burrow') {
        model = e.kind === 'burrow' ? debris('burrow', 1) : debris(e.species, e.hp);
      }
      if (model) {
        const size = new T.Box3().setFromObject(model).getSize(new T.Vector3());
        model.scale.setScalar((c.fragile ? 32 : 45) / Math.max(size.x, size.y, size.z, .01));
        model.position.z = size.y * model.scale.y * .27;
        patch.add(model);
      }
    }
    let fire;
    if (c.burning) {
      fire = flame.clone();
      fire.visible = true;
      fire.position.z = 10;
      fire.scale.x = width;
      patch.add(fire);
    } else if (!view.reduced && doused?.tx === c.tx && doused.ty === c.ty) {
      const mist = splash.clone();
      mist.visible = true;
      patch.add(mist);
      spray.set(mist, performance.now());
    }
    plots.set(i, { key, patch, flame: fire });
  });
}
