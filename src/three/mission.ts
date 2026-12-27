import * as T from 'three';
import { LAND, WAKE, type Frame } from '../systems/mission';
import { mulberry32, pick } from '../systems/rng';
import { butterfly } from './cover';
import { wildflower } from './wildflowers';
import { palmetto, plant, tuft } from './flora';
import { storyHorizon, landscapeLighting, pebbles, terrain } from './landscape';
import { debris, pod } from './props';
import { makeBot } from './robot';
import { contact, group, Point, polar, shadeMap, Shapes, tau } from './shapes';
import { stage } from './stage';
import { animal } from './wildlife';

const ease = (t: number, a: number, b: number) => T.MathUtils.smoothstep(t, a, b);

/** A sandy gap between oaks. The close-ups share one set and the field guide's species models. */
function clearing(scene: T.Scene) {
  const rng = mulberry32(342);
  const light = landscapeLighting(scene, true);
  terrain(scene, true);
  storyHorizon(scene, true);
  const brush = new Shapes();
  for (const side of [-1, 1]) {
    const oak = plant(side < 0 ? 'oak' : 'myrtle', side + 48, { lite: stage?.lite });
    oak.position.set(side * 4.25, 0, -4.6);
    oak.scale.setScalar(0.91);
    scene.add(oak);
    for (let i = 0; i < 8; i++) {
      const x = side * (1.7 + rng() * 4.1);
      palmetto(brush, rng, [x, 0, -1.7 - rng() * 4], 0.65 + rng() * 0.75);
    }
  }
  brush.paint('canopy');
  for (let j = 0; j < 60; j++) {
    const at: Point = [rng() * 26 - 13, 0, -6 - rng() * 5];
    const tint = pick(rng, [0x658e3c, 0xb4bd47, 0x54813c, 0x849d32]);
    const r = rng() * 0.81 + 0.39;
    for (let i = 0; i < 4; i++)
      brush.ball(tint, polar(at, i * 2.4, r * 0.63), [r, r * 1.14, r], undefined, 7, 0.48);
  }
  brush.paint();
  for (let i = 0; i < 180; i++) {
    const x = rng() * 14 - 7, z = rng() * 6 - 5.4;
    if (Math.abs(x) < 1.9 && z > -3.4) continue;
    tuft(brush, rng, [x, 0, z], 0.17 + rng() * 0.53, i % 4 === 0);
    if (i % 4 === 0) {
      const tall = z < -2 && i % 8 === 0;
      wildflower(brush, tall ? 'goldenrod' : 'bidens', [x, 0, z], (tall ? 0.58 : 0.28) + rng() * 0.26, rng() * tau);
    }
  }
  for (let i = 0; i < 105; i++) pebbles(brush, rng, [rng() * 5 - 2.5, 0, rng() * 3 - 1.3], 0.34, () => 0);
  scene.add(brush.mesh());
  // Different edges of the same clearing frame the jay and the lander.
  const banks = [-1, 1].map((side) => {
    const blooms = new Shapes();
    palmetto(blooms, rng, [side * 0.42, 0, -0.52], 0.63);
    for (let i = 0; i < 36; i++) {
      const pos: Point = [side * rng() * 0.92, 0, rng() * 1.84 - 0.82];
      tuft(blooms, rng, pos, 0.12 + rng() * 0.41, i % 5 === 3);
      if (i % 3 === 0) {
        const stage = i === 6 ? 'seed' : i === 15 ? 'fading' : i % 12 === 0 ? 'bud' : 'bloom';
        wildflower(blooms, i % 9 === 0 ? 'greeneyes' : 'bidens', pos, 0.29 + rng() * 0.19, rng() * tau, true, stage);
      }
    }
    if (side < 0) wildflower(blooms, 'goldenrod', [-0.148, 0, -0.28], 0.69, 1.6, true);
    else wildflower(blooms, 'orchid', [0.118, 0, -0.305], 0.82, 0.3, true);
    const bank = blooms.mesh();
    scene.add(bank);
    return bank;
  });
  return { light, banks };
}

/** A capped acorn and a young oak with a few pairs of leathery leaves. */
function oakSeed(scene: T.Scene) {
  const nut = new Shapes().paint('wood');
  nut.ball(0xad5422, [0, -0.012, 0], [0.058, 0.078, 0.058], undefined, 18);
  nut.paint('scales').ball(0x7a4326, [0, 0.034, 0], [0.068, 0.046, 0.068], undefined, 16);
  nut.paint().rod(0x77402a, [0, 0.066, 0], [0.015, 0.104, 0], 0.011, 0.009);
  for (let i = 0; i < 14; i++) {
    nut.ball(0xa26939, polar([0, 0.032, 0], i * tau / 14, 0.061), [0.012, 0.015, 0.012]);
  }
  const acorn = nut.mesh(0.16);
  const sprout = new Shapes();
  sprout.rod(0x83572f, [0, 0, 0], [0.027, 0.27, 0], 0.014, 0.007);
  for (let i = 0; i < 6; i++) {
    const a = i * 2.4, y = 0.074 + i * 0.036;
    const pos = polar([0.02, y, 0], a, 0.102, 0.049);
    sprout.paint('blade').ball(i < 3 ? 0x679535 : 0x94bd42, pos, [0.048, 0.015, 0.115], [0, a, 0], 12);
    sprout.paint().rod(0x81982d, [0.02, y, 0], pos, 0.006, 0.003);
  }
  const young = sprout.mesh();
  scene.add(young, acorn);
  return { acorn, young };
}

/** Sand grains leave the rim on impact, following short arcs back to the ground. */
function touchdown(scene: T.Scene) {
  const rng = mulberry32(670);
  const dust = group(scene, 0, 0, -1.75);
  const grains = Array.from({ length: 28 }, (_, i) => {
    const puff = new Shapes();
    for (let j = 0; j < 4; j++) {
      puff.ball(j % 2 ? 0xffe8b7 : 0xf1c989, [rng() * 0.27, rng() * 0.25, 0], [0.095, 0.074, 0.091], undefined, 4);
    }
    const mesh = puff.mesh();
    dust.add(mesh);
    return { mesh, angle: tau * i / 28, speed: 0.86 + rng() * 1.84, lift: 1.56 + rng() * 2.17 };
  });
  return (t: number) => {
    dust.visible = t >= 0 && t < 1;
    if (!dust.visible) return;
    for (const { mesh, angle, speed, lift } of grains) {
      const r = 1.1 + speed * t;
      const y = lift * t - 4.9 * t * t;
      mesh.visible = y >= 0;
      mesh.position.set(r * Math.sin(angle), y, r * Math.cos(angle) * 0.81);
      mesh.scale.setScalar(1.14 * (1 - ease(t, 0.16, lift / 4.9)));
    }
  };
}

export function missionFilm(frame: () => Frame, voiceLevel: () => number) {
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(36, 1, 0.035, 160);
  const { light, banks } = clearing(scene);
  const shade = shadeMap();
  const jay = animal(scene, 'jay');
  const bot = makeBot(scene, true);
  const { acorn, young } = oakSeed(scene);
  const flutter = butterfly(scene);
  const birdShadow = contact(scene, shade, 0.77, 0.55, 0.91);
  const nutShadow = contact(scene, shade, 0.29, 0.24);
  const botShadow = contact(scene, shade, 1.67, 1.1, 0.82);
  const podShadow = contact(scene, shade, 4.72, 3.78, 0.81);
  const lander = pod();
  const dust = touchdown(scene);
  scene.add(lander);
  const weeds = group(scene);
  const grass = [[0.58, -0.2, 0.92], [-0.35, -1.19, 0.79], [1.18, -0.72, 1.1], [-1.42, -0.64, 0.93]].map(([x, z, size], i) => {
    const clump = plant('cogon', i + 3);
    clump.position.set(x, 0, z);
    clump.scale.setScalar(size);
    weeds.add(clump);
    contact(weeds, shade, 1.15, 1.08).position.set(x, 0.015, z);
    return clump;
  });
  const bottle = debris('bottle', 1);
  bottle.position.set(0.46, 0, 0.61);
  bottle.rotation.y = -0.43;
  bottle.scale.setScalar(0.75);
  weeds.add(bottle);
  contact(weeds, shade, 0.91, 0.41, 0.76).position.set(0.49, 0.015, 0.61);
  const rosemary = plant('rosemary', 3);
  rosemary.scale.setScalar(0.51);
  rosemary.position.set(0.05, 0, -0.62);
  weeds.add(rosemary);

  function draw(_clock: number, w: number, h: number) {
    const { shot, actor, time: t } = frame();
    const first = shot === 'acorn', trouble = shot === 'grass', landing = shot === 'arrival';
    const outside = first || trouble, listening = shot === 'nest';
    const syllable = voiceLevel();
    // The jay can open its bill once the acorn has fallen. Only the speaker moves its mouth.
    if (jay.lowerBill) jay.lowerBill.rotation.x = actor === 'jay' && (!first || t > 1.18) ? syllable * 0.46 : 0;
    const speech = actor === 'robot' ? syllable : 0;
    bot.mouth.scale.set(1 - 0.28 * speech, 1 + 0.66 * speech, 1);
    bot.mouth.position.y = -0.045 + 0.024 * speech;
    light.fog.density = landing ? 0.041 : 0.05;
    const f = ease(t, 0, 5);
    // Height and width are both minimum spans at the actors, leaving space for the caption.
    function lens(at: Point, height: number, width: number, yaw: number, lift: number, reach: number) {
      const span = Math.max(height, width * h / w);
      const range = Math.hypot(lift, reach);
      camera.fov = T.MathUtils.radToDeg(2 * Math.atan(span / (2 * range)));
      camera.position.set(at[0] + reach * Math.sin(yaw), at[1] + lift, at[2] + reach * Math.cos(yaw));
      camera.lookAt(...at);
      camera.setViewOffset(w, h, 0, Math.min(h * 0.119, 0.55 * Math.min(207, Math.max(106, h * 0.211))), w, h);
    }

    weeds.visible = trouble;
    lander.visible = podShadow.visible = bot.root.visible = botShadow.visible = !outside;
    jay.root.visible = birdShadow.visible = !landing;
    young.visible = first || listening || shot === 'restore';
    acorn.visible = nutShadow.visible = !landing;
    flutter.root.visible = young.visible;
    young.position.set(first ? 0.51 : 0.99, 0, first ? -0.03 : 0.8);
    dust(landing ? t - LAND : -1);

    if (outside) {
      jay.root.position.set(trouble ? -0.73 : -0.2, 0, trouble ? 0.43 : 0.12);
      jay.root.rotation.y = trouble ? 1.13 - 0.48 * f : 0.87;
      jay.animate(t, false);
      if (first) {
        // The acorn follows the beak until release. Sample its launch pose even on a dropped frame.
        const release = 1.18, a = Math.min(t, release);
        jay.animate(a, false);
        jay.neck.rotation.x = 0.51 * ease(a, 0.53, release);
        acorn.position.set(0, 0.002, 0.363);
        jay.neck.localToWorld(acorn.position);
        const dt = Math.max(0, t - release);
        const fall = Math.sqrt(2 * (acorn.position.y - 0.067) / 9.8);
        const bounce = Math.max(0, dt - fall);
        acorn.position.y = dt < fall ? acorn.position.y - 4.9 * dt * dt : 0.067 + Math.max(0, 0.8 * bounce - 4.9 * bounce * bounce);
        acorn.position.x += 0.09 * ease(dt, 0, 0.61);
        acorn.rotation.z = 0.32 - 1.89 * ease(dt, 0, 0.61);
        jay.animate(t, false);
        jay.neck.rotation.x = 0.51 * (ease(t, 0.53, release) - ease(t, 1.82, 2.6));
        jay.neck.rotation.z = -0.19 * Math.sin(ease(t, 2.45, 4.83) * Math.PI);
        lens([0, 0.307, 0.11], 1.56 - 0.26 * f, 1.76 - 0.18 * f, 0.22 - 0.28 * f, 0.41, 2.57);
      } else {
        acorn.position.set(-0.34, 0.067, 0.72);
        acorn.rotation.z = -1.57;
        jay.neck.rotation.z = 0.17;
        jay.neck.rotation.x = -0.53 * ease(t, 2.55, 4.04);
        grass.forEach((m, i) => { m.rotation.z = 0.042 * Math.sin(t * 2.21 + i); });
        lens([0, 0.79, 0], 3.39 + 0.35 * f, 2.91 + 0.55 * f, -0.16 + 0.31 * f, 0.97, 4.72);
      }
    } else {
      const roll = ease(t, WAKE, WAKE + 1.55);
      const flight = landing ? 1 - ease(t, 0, LAND) : 0;
      const impact = landing && t > LAND ? Math.sin(Math.min(Math.PI, (t - LAND) * 9.1)) : 0;
      lander.position.set(0, flight * 5.9 + impact * 0.09, -1.75);
      lander.rotation.z = flight * 0.096 * Math.sin(2 * t);
      podShadow.position.set(0, 0.014, -1.75);
      podShadow.material.opacity = 0.79 - 0.58 * flight;
      bot.root.visible = botShadow.visible = !landing || t > WAKE;
      bot.root.position.set(landing ? 0 : 0.29, landing ? 0.24 * (1 - ease(roll, 0, 0.43)) : 0, landing ? -0.61 + roll * 1.21 : 0.63);
      const turn = shot === 'restore' ? ease(t, 0.62, 2.07) : 0;
      bot.root.rotation.y = landing ? -0.17 : -0.64 + 0.61 * turn;
      bot.animate(t, landing && roll > 0 && roll < 1 ? 1 : 0);
      bot.head.rotation.x += landing ? -0.16 : 0.31 - 0.37 * turn;
      if (landing) {
        // Offer both hands on the question, after the tracks settle.
        const offer = ease(t, 5.02, 5.69);
        bot.head.rotation.z -= 0.13 * offer;
        bot.arms[0].rotation.z = -0.38 - 1.04 * offer;
        bot.arms[1].rotation.z = 0.38 + 1.04 * offer;
        lens([0, 1.17 + 5.79 * flight - 0.39 * f, -0.84 + f], 6.1 - 2.17 * f, 4.18 - f, -0.33 + 0.38 * f, 1.38 - 0.69 * f, 8.2 - 2.5 * f);
      } else {
        // Let the jay hop in just once. Hold both eyelines across the reply.
        const hop = listening ? ease(t, 0, 0.45) : 1;
        jay.root.position.set(-0.91 + hop * 0.32, 0.165 * Math.sin(hop * Math.PI), 0.82);
        jay.root.rotation.y = 1.17;
        jay.animate(t, false);
        jay.neck.rotation.x = -0.34 + 0.12 * Math.cos(2.5 * t);
        jay.neck.rotation.z = listening ? 0.19 * Math.sin(Math.PI * ease(t, 0.75, 3.75)) : 0;
        acorn.position.set(-0.33, 0.067, 1.04);
        acorn.rotation.z = -1.57;
        bot.arms[0].rotation.z = -0.38;
        bot.arms[1].rotation.z = 0.43 + turn * (1.24 + 0.22 * Math.sin(6 * t));
        if (listening) {
          bot.head.rotation.x += 0.11 * Math.sin(Math.PI * ease(t, 1.4, 2.3));
          lens([-0.18, 0.63, 0.75], 2.51 - 0.14 * f, 2.59 - 0.12 * f, 0.16 + 0.13 * f, 0.17, 4.15);
        } else {
          lens([0, 0.703, 0.65], 2.89 - 0.21 * f, 2.92 - 0.2 * f, -0.24 + 0.19 * f, 0.34, 4.62);
        }
      }
    }
    const radius = first ? 0.88 : trouble ? 1.72 : landing ? 2.36 : 1.45;
    banks.forEach((bank, i) => {
      bank.position.set((i ? 1 : -1) * radius, 0, outside ? 0.07 : 0.92);
      bank.scale.setScalar(first ? 0.7 : 1.16);
    });
    flutter.root.position.set(first ? 0.53 + 0.13 * Math.sin(1.7 * t) : 0.99 + 0.21 * Math.cos(t),
      (first ? 0.55 : 1.31) + 0.071 * Math.sin(2.7 * t), first ? -0.08 : 0.54);
    flutter.root.rotation.x = 0.63;
    flutter.flap(t);
    for (const [shadow, object] of [[birdShadow, jay.root], [nutShadow, acorn], [botShadow, bot.root]]) {
      shadow.position.set(object.position.x, 0.007, object.position.z);
    }
    light.sky.position.copy(camera.position);
    light.sky.rotation.y = t * 0.008;
    camera.updateProjectionMatrix();
  }
  return { scene, camera, draw };
}
