import * as T from 'three';
import { mulberry32, pick } from '../systems/rng';
import { flower, palmetto, plant, tuft } from './flora';
import { storyHorizon, landscapeLighting, pebbles, terrain } from './landscape';
import { pod } from './props';
import { makeBot } from './robot';
import { clamp, contact, group, Point, polar, shadeMap, Shapes, tau } from './shapes';
import { animal } from './wildlife';

export function butterfly(parent: T.Object3D) {
  const root = group(parent);
  const body = new Shapes();
  body.ball(0x492824, [0, 0, 0], [0.014, 0.017, 0.09]);
  for (const side of [-1, 1]) {
    const tip: Point = [side * 0.034, 0.048, 0.13];
    body.rod(0x422f27, [0, 0, 0.059], tip, 0.004, 0.002, 4);
    body.ball(0x422f27, tip, [0.006, 0.006, 0.006], undefined, 6);
  }
  root.add(body.mesh());
  const wings = [-1, 1].map((side) => {
    const shape = new Shapes();
    for (const sign of [-1, 1]) {
      const x = side * (sign === 1 ? 0.073 : 0.052),
        z = sign * 0.048;
      const r = sign === 1 ? 0.088 : 0.06;
      const rot: Point = [0, side * sign * -0.53, 0];
      shape.ball(0x422f27, [x, 0, z], [r, 0.009, r * 0.72], rot);
      shape.ball(0xff9223, [x * 0.92, 0.004, z], [r * 0.82, 0.012, r * 0.59], rot);
      for (let i = -1; i <= 1; i++) {
        const outer: Point = [x + r * side * (0.79 - Math.abs(i) * 0.23), 0.008, z + sign * r * (0.27 + i * 0.41)];
        shape.rod(0x643320, [x * 0.28, 0.011, z * 0.68], outer, 0.002, 0.004, 4);
        shape.ball(0xfff0b3, outer, [0.007, 0.005, 0.007], undefined, 6);
      }
    }
    const mesh = shape.mesh();
    root.add(mesh);
    return mesh;
  });
  return {
    root,
    flap: (t: number) => wings.forEach((w, i) => (w.rotation.z = (i ? 1 : -1) * (0.53 + 0.68 * Math.sin(t * 14)))),
  };
}

/** Staged view of the restored scrub. The same rigs and vegetation appear in play. */
export function cover() {
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(35, 1, 0.04, 165);
  const shade = shadeMap(),
    rng = mulberry32(1989);
  const light = landscapeLighting(scene, true);
  terrain(scene, true);
  storyHorizon(scene);
  const bot = makeBot(scene, true),
    tortoise = animal(scene, 'tortoise'),
    jay = animal(scene, 'jay');
  contact(bot.root, shade, 1.68, 1.16, 0.82);
  contact(tortoise.root, shade, 1.41, 1.47, 0.86);
  bot.root.rotation.y = -0.27;
  tortoise.root.rotation.y = -1.05;
  jay.root.rotation.y = 1.19;
  const home = pod(1);
  home.rotation.y = -0.46;
  scene.add(home);
  const shadows = contact(scene, shade, 4, 3);
  const brush = new Shapes().paint('canopy');
  for (let i = 0; i < 45; i++) {
    const x = rng() * 22 - 11,
      z = -3.1 - rng() * 7;
    const o: Point = [x, 0, z];
    for (let j = 0; j < 4; j++) {
      const color = pick(rng, [0x558532, 0xb3b934, 0x88b535, 0x699c40]);
      const size = 0.28 + rng() * 0.48;
      brush.ball(color, polar(o, j * 1.59, 0.291), [size, size * 0.89, size], [0, rng() * tau, 0], 7, 0.56);
    }
  }
  brush.paint();
  for (let i = 0; i < 135; i++) {
    const x = rng() * 10 - 5,
      z = rng() * 4 - 4.4;
    if (Math.abs(x - 0.61) < 2 && z > -1.37) continue;
    tuft(brush, rng, [x, 0, z], 0.24 + rng() * 0.68, i % 4 === 0, 22);
    if (i % 3 === 0) flower(brush, rng, [x, 0, z], 0.34 + rng() * 0.44, pick(rng, [0xffc428, 0xff9550, 0xffffc2]));
  }
  for (let i = 0; i < 106; i++) {
    pebbles(brush, rng, [rng() * 6 - 3, 0, rng() * 3 - 1.6], 0.45);
  }
  scene.add(brush.mesh());
  const oak = plant('oak', 246);
  oak.position.set(-5.0, 0.012, -2.73);
  oak.scale.setScalar(1.13);
  scene.add(oak);
  const headland = plant('oak', 43);
  headland.position.set(6.5, 0, -4.9);
  headland.scale.setScalar(1.08);
  scene.add(headland);
  for (let i = 0; i < 8; i++) {
    const m = plant('palmetto', i);
    m.position.set(-5.2 + i * 1.37, 0, -2.55 - rng() * 1.9);
    m.scale.setScalar((i === 6 || i === 7 ? 0.21 : 0.36) + rng() * 0.19);
    scene.add(m);
  }
  const edge = [-1, 1].map((side) => {
    const patch = group(scene),
      s = new Shapes();
    palmetto(s, rng, [side * 0.09, 0, -2.09], 0.76);
    palmetto(s, rng, [side * 0.13, 0, -0.04], 0.45);
    for (let i = 0; i < 49; i++) {
      const pos: Point = [-side * rng() * 0.52, 0, -1.04 + rng() * 1.65];
      tuft(s, rng, pos, rng() * 0.42 + 0.17, i % 4 === 2, 19);
      if (i % 2 === 0) flower(s, rng, pos, 0.21 + rng() * 0.37, pick(rng, [0xffbd16, 0xff7b3d, 0xffeff6, 0xf995bb]), true);
    }
    for (let i = 0; i < 10; i++) {
      const pos: Point = [-side * rng() * 1.02, 0, 0.31 + rng() * 0.43];
      tuft(s, rng, pos, 0.27 + rng() * 0.19, i % 3 === 2, 19);
      flower(s, rng, pos, 0.24 + rng() * 0.19, pick(rng, [0xf6ae15, 0xffbf27, 0xfffddd]), true);
    }
    patch.add(s.mesh());
    return patch;
  });
  const perch = group(scene),
    stump = new Shapes().paint('bark');
  stump.rod(0x865030, [0, 0, 0], [0, 0.56, 0], 0.254, 0.204, 12);
  stump.paint('rings').rod(0xe5a05c, [0, 0.56, 0], [0, 0.571, 0], 0.203, 0.2, 12);
  stump.paint('bark');
  for (let i = 0; i < 11; i++)
    stump.rod(
      i % 2 ? 0x6b3c26 : 0x9f6238,
      polar([0, 0, 0], (i * tau) / 11, 0.231),
      polar([0, 0.55, 0], (i * tau) / 11, 0.191),
      0.042,
      0.013,
      6,
    );
  stump.paint();
  for (let i = 0; i < 22; i++) {
    const q = polar([0, 0, 0], i * 2.39, 0.224 + rng() * 0.171);
    tuft(stump, rng, q, 0.18 + rng() * 0.117, false);
    if (i % 5 === 0) flower(stump, rng, q, 0.317, 0xffc019, true);
  }
  perch.add(stump.mesh());
  contact(perch, shade, 1, 1);
  const flutter = butterfly(scene);
  function draw(time: number, w: number, h: number) {
    const aspect = w / h,
      portrait = aspect < 0.94;
    // Fit the entire group on phones, with open sky for the wordmark.
    const width = portrait ? 3.78 : clamp(aspect * 3.03, 4.66, 6.6);
    const height = width / aspect;
    camera.aspect = aspect;
    const distance = portrait ? 5.3 : 4.89;
    camera.fov = T.MathUtils.radToDeg(2 * Math.atan(height / (2 * distance)));
    camera.position.set(0, portrait ? 1.16 : 1.08, distance);
    // Leave room under the treads for both Continue and New game on phones.
    camera.lookAt(0, height * (portrait ? 0.254 : 0.309), 0);
    camera.updateProjectionMatrix();
    const bx = portrait ? 0 : width * 0.162;
    bot.root.position.set(bx, 0.007, 0);
    const scale = portrait ? Math.min(1.12, height * 0.196) : width * 0.182;
    bot.root.scale.setScalar(scale);
    tortoise.root.position.set(bx + 0.881 * scale, 0, 0.477);
    tortoise.root.scale.setScalar(0.839 * scale);
    perch.position.set(bx - 1.068 * scale, 0, 0.087);
    jay.root.position.copy(perch.position);
    jay.root.position.y = 0.572;
    jay.root.scale.setScalar(0.8 * scale);
    home.position.set(width * 0.628, 0, -4.24);
    home.scale.setScalar(0.914);
    shadows.position.set(home.position.x, 0.015, home.position.z);
    edge.forEach((e, i) => e.position.set((i === 0 ? -1 : 1) * width * 0.442, 0, portrait ? 1.21 : 1.25));
    bot.animate(time);
    tortoise.animate(time, false);
    jay.animate(time, false);
    flutter.root.position.set(
      bx - 0.731 * scale + 0.192 * Math.sin(time * 0.71),
      1.616 * scale + 0.115 * Math.sin(time * 1.661),
      -0.064,
    );
    flutter.root.rotation.x = 0.68;
    flutter.flap(time);
    light.sky.rotation.y = time * 0.006;
  }
  return { scene, camera, draw, cover: true };
}
