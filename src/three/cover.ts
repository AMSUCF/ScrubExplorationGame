import * as T from 'three';
import { mulberry32, pick } from '../systems/rng';
import { wildflower } from './wildflowers';
import { palmetto, plant, tuft } from './flora';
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

export type Friend = 'bot' | 'jay' | 'tortoise' | 'butterfly';

/** Hit regions follow the actors through changes of pose and screen shape.
 * Keeping buttons in the document gives each character a keyboard equivalent. */
export class CoverCast {
  private targets?: Record<Friend, HTMLElement>;
  // The first frame is rendered before the title DOM exists. Keep those bounds
  // for binding so even a still cover needs only one render at startup.
  private boxes = new Map<Friend, Partial<CSSStyleDeclaration>>();
  private start = -Infinity;
  private actor?: Friend;

  bind(targets?: Record<Friend, HTMLElement>) {
    this.targets = targets;
    if (targets) this.boxes.forEach((box, name) => Object.assign(targets[name].style, box));
  }
  play(actor: Friend) { this.actor = actor; this.start = performance.now(); }
  get active() { return this.actor !== undefined; }
  beat(actor: Friend) {
    if (actor !== this.actor) return 0;
    const t = clamp((performance.now() - this.start) / 2100, 0, 1);
    if (t === 1) this.actor = undefined;
    return t;
  }

  place(name: Friend, camera: T.PerspectiveCamera, center: T.Vector3, w: number, h: number) {
    const size = camera.projectionMatrix.elements[5] / (camera.position.z - center.z) * .5;
    const p = center.project(camera);
    const percent = (n: number) => (100 * n).toFixed(2) + '%';
    const box = {
      left: percent(.5 + p.x * .5), top: percent(.5 - p.y * .5),
      width: percent(size * w / camera.aspect), height: percent(size * h),
    };
    if (this.targets) Object.assign(this.targets[name].style, box);
    else this.boxes.set(name, box);
  }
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
    if (i % 4 === 0) {
      const rod = z < -1.55 && x < 0;
      wildflower(brush, rod ? 'goldenrod' : 'bidens', [x, 0, z], (rod ? 0.62 : 0.32) + rng() * 0.21, rng() * tau);
    }
  }
  for (let i = 0; i < 106; i++) {
    pebbles(brush, rng, [rng() * 6 - 3, 0, rng() * 3 - 1.6], 0.45);
  }
  scene.add(brush.mesh());
  const oak = plant('oak', 246);
  oak.position.set(-5.0, 0.012, -2.73);
  oak.scale.setScalar(1.13);
  scene.add(oak);
  const headland = plant('myrtle', 43, { phase: 0 });
  headland.position.set(6.5, 0, -4.9);
  headland.scale.setScalar(1.08);
  scene.add(headland);
  for (let i = 0; i < 8; i++) {
    const m = plant('palmetto', i, { phase: i % 2 ? 1 : 3 });
    m.position.set(-5.2 + i * 1.37, 0, -2.55 - rng() * 1.9);
    m.scale.setScalar((i === 6 || i === 7 ? 0.21 : 0.36) + rng() * 0.19);
    scene.add(m);
  }
  const edge = [-1, 1].map((side) => {
    const patch = group(scene),
      s = new Shapes();
    palmetto(s, rng, [side * 0.09, 0, -2.09], 0.76);
    palmetto(s, rng, [side * 0.13, 0, -0.04], 0.45);
    // Tall spires at the back, then short, sunlit flowers along the sand.
    const place = (x: number, z: number): Point => [-side * x, 0, z];
    for (let i = 0; i < 37; i++) {
      const pos = place(rng() * 0.78, rng() * 1.68 - 1.07);
      tuft(s, rng, pos, rng() * 0.27 + 0.15, i % 4 === 2, 17);
      if (i % 4 === 0) {
        const stage = i % 12 === 0 ? 'bud' : i % 12 === 4 ? 'bloom' : 'seed';
        wildflower(s, 'bidens', pos, 0.37 + rng() * 0.22, rng() * tau, false, stage);
      }
    }
    if (side === -1) {
      wildflower(s, 'goldenrod', place(0.49, -0.41), 0.87, 1.53, true);
      wildflower(s, 'goldenrod', place(0.26, -0.56), 0.68, 2.34, true, 'seed');
    } else {
      wildflower(s, 'orchid', place(0.36, -0.31), 0.96, 0.3, true);
    }
    for (let i = 0; i < 6; i++) {
      const pos = place(0.37 + rng() * 0.54, rng() * 0.51 - 0.17);
      const stage = i === 1 ? 'bud' : i === 4 ? 'fading' : 'bloom';
      wildflower(s, 'bidens', pos, 0.33 + rng() * 0.185, rng() * tau, true, stage);
    }
    for (let i = 0; i < 5; i++) {
      const pos = place(0.51 + i * 0.137, 0.38 + rng() * 0.29);
      tuft(s, rng, pos, 0.18 + rng() * 0.13, i % 3 === 2, 15);
      wildflower(s, i < 3 ? 'greeneyes' : 'bidens', pos, 0.278 + rng() * 0.129, rng() * tau, true, i === 1 ? 'bud' : 'bloom');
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
    if (i % 6 === 0) wildflower(stump, 'bidens', q, 0.29 + 0.064 * rng(), rng() * tau, true);
  }
  perch.add(stump.mesh());
  contact(perch, shade, 1, 1);
  const flutter = butterfly(scene);
  const cast = new CoverCast();
  // Scrub-jays carry acorns away from the oak and cache them in sand.
  const nut = new Shapes().paint('wood');
  nut.ball(0xcb6624, [0, 0, 0], [.075,.10,.075]);
  nut.paint('cork').ball(0x654327, [0,.067,0], [.084,.048,.084]);
  nut.rod(0x48301c,[0,.09,0],[.024,.144,0],.015,.011);
  nut.ball(0xffcf76, [-.032,-.022,.062], [.013,.035,.01]);
  const acorn = nut.mesh();
  jay.root.add(acorn);
  const snack = new Shapes();
  wildflower(snack, 'bidens', [0, 0, 0], .31, .7, true);
  const flower = snack.mesh();
  tortoise.neck.add(flower);
  flower.position.set(0,.085,.406);
  flower.rotation.z = -1.28;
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
    const wave = cast.beat('bot'), nibble = cast.beat('tortoise');
    const toss = cast.beat('jay'), loop = cast.beat('butterfly');
    const bump = (t: number) => Math.sin(Math.PI * t) ** 2;
    bot.animate(time, 0, wave > .24 && wave < .51);
    bot.head.rotation.z += .38 * bump(wave) * Math.sin(wave * tau * 2);
    bot.head.rotation.x -= .24 * bump(loop);
    bot.arms[0].rotation.z -= bump(wave) * (.68 + .63 * Math.sin(wave * tau * 3));
    bot.ears.forEach(ear => ear.rotation.z += .38 * Math.sin(wave * tau * 5) * bump(wave));
    tortoise.animate(time, false);
    tortoise.neck.position.z = .388 - .32 * bump(Math.min(nibble * 3, 1));
    const chew = bump(clamp((nibble - .28) / .72, 0, 1));
    tortoise.neck.rotation.x += chew * (.31 + .23 * Math.sin(nibble * tau * 5));
    flower.visible = chew > .01;
    flower.scale.setScalar(Math.min(1, chew * 4));
    jay.animate(time, false);
    const hop = bump(clamp((toss - .13) / .54, 0, 1));
    jay.neck.rotation.x += .7 * bump(Math.min(1, toss * 6)) - .67 * hop;
    jay.lowerBill!.rotation.x = .49 * bump(toss);
    jay.root.position.y += .135 * hop;
    acorn.visible = toss > .09 && toss < .81;
    acorn.position.set(0, .51 + .92 * hop - .086 * bump(toss), .417 + .094 * hop);
    acorn.rotation.x = .44 + 2 * tau * toss;
    // With the wordmark overhead, hover at its left edge, clear of the lettering.
    const besideLogo = portrait && aspect > .54;
    const offset = besideLogo ? 1.34 : .731 * scale;
    flutter.root.position.set(
      bx - offset + (besideLogo ? .11 : .192) * Math.sin(time * .71),
      1.616 * scale + 0.115 * Math.sin(time * 1.661),
      -0.064,
    );
    flutter.root.position.x += (offset + .31 * scale) * bump(loop) + scale * .31 * Math.sin(loop * tau * 2);
    flutter.root.position.y += scale * (.42 * Math.sin(loop * tau) + .19 * bump(loop));
    flutter.root.position.z += .64 * bump(loop);
    flutter.root.rotation.z = -.43 * Math.sin(loop * tau * 2);
    flutter.root.rotation.x = 0.68;
    flutter.flap(time);
    light.sky.rotation.y = time * 0.006;
    camera.updateMatrixWorld();
    cast.place('bot', camera, new T.Vector3(bx, .82 * scale, 0), 1.2 * scale, 1.6 * scale);
    cast.place('jay', camera, jay.root.position.clone().add(new T.Vector3(0, .31 * scale, 0)), .82 * scale, .61 * scale);
    cast.place('tortoise', camera, tortoise.root.position.clone().add(new T.Vector3(0, .28 * scale, 0)), .96 * scale, .62 * scale);
    cast.place('butterfly', camera, flutter.root.position.clone(), .46, .38);
  }
  return { scene, camera, draw, cover: true, cast };
}
