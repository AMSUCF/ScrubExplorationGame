// This entry runs only in the art tool, never in the player's browser.
import * as T from 'three';
import catalog from '../../src/art/catalog.json';
import { flowerStages, wildflowers } from '../../src/data/wildflowers';
import { mulberry32 } from '../../src/systems/rng';
import { butterfly, cover } from '../../src/three/cover';
import plantSheets from '../../src/art/plantSheets.json';
import { phases } from '../../src/data/plantCycles';
import { palmetto, plant, tuft } from '../../src/three/flora';
import { wildflower } from '../../src/three/wildflowers';
import { landscapeLighting, pebbles } from '../../src/three/landscape';
import { pod } from '../../src/three/props';
import { makeBot } from '../../src/three/robot';
import { contact, disposeTree, shadeMap, Shapes, tau } from '../../src/three/shapes';
import { animal } from '../../src/three/wildlife';

function portraitScene() {
  const scene = new T.Scene();
  const { sky, sun } = landscapeLighting(scene, true);
  sky.visible = false;
  scene.fog = null;
  Object.assign(sun.shadow.camera, { left: -2, right: 2, top: 2, bottom: -2 });
  sun.shadow.camera.updateProjectionMatrix();
  return scene;
}

// A sand patch with a clear path to the bot, framed by fans and wildflowers.
function clearing(scene) {
  const rng = mulberry32(85);
  const sand = new Shapes();
  sand.ball(0xffdd98, [0, -0.134, 0], [1.62, 0.133, 0.92], [0, 0, 0], 44);
  const shrubs = new Shapes();
  for (const side of [-1, 1]) {
    palmetto(shrubs, rng, [side * 0.99, -0.04, -0.32], side > 0 ? 0.48 : 0.34);
    for (let i = 0; i < 29; i++) {
      const p = [side * (0.67 + rng() * 0.71), -0.068, rng() * 0.9 - 0.4];
      tuft(shrubs, rng, p, 0.19 + rng() * 0.32, i % 6 === 1, 21);
      if (i % 4 === 0) {
        const stage = i === 4 ? 'seed' : i === 12 ? 'bud' : i === 20 ? 'fading' : 'bloom';
        wildflower(shrubs, i % 12 === 0 ? 'greeneyes' : 'bidens', p, 0.332 + rng() * 0.19, rng() * tau, true, stage);
      }
    }
    wildflower(shrubs, side > 0 ? 'orchid' : 'goldenrod', [side * 1.24, -0.03, -0.082], 0.79, side > 0 ? 0.26 : 1.63, true);
  }
  for (let i = 0; i < 22; i++) pebbles(shrubs, rng, [rng() * 1.6 - 0.8, -0.02, rng() * 0.4], 0.63);
  scene.add(sand.mesh(), shrubs.mesh());
  contact(scene, shadeMap(), 1.7, 1, 0.86);
  const bug = butterfly(scene);
  bug.root.position.set(-0.99, 1.22, 0);
  bug.root.scale.setScalar(1.48);
  bug.root.rotation.set(0.87, 0.15, 0.36);
  bug.flap(0.22);
}

export async function render() {
  const renderer = new T.WebGLRenderer({ alpha: true, antialias: true });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  const images = [];
  function capture(file, scene, camera, w, h, scale = 2) {
    renderer.setSize(w * scale, h * scale, false);
    renderer.render(scene, camera);
    if (file) images.push([file, w, renderer.domElement.toDataURL()]);
  }
  function still(file, scene, w, h, width, y, tilt = 0.12) {
    const height = width * h / w;
    const camera = new T.OrthographicCamera(-width / 2, width / 2, height / 2, -height / 2, 0.1, 32);
    camera.position.set(0, y + tilt * 6, 6);
    camera.lookAt(0, y, 0);
    capture(file, scene, camera, w, h);
  }

  const hero = portraitScene();
  const bot = makeBot(hero, true);
  bot.root.rotation.y = -0.16;
  bot.animate(0.35);
  still('art/robot-portrait.webp', hero, 320, 320, 1.84, 0.8);
  const badge = portraitScene();
  const head = bot.head.clone();
  head.position.set(0, -0.165, 0);
  badge.add(head);
  still('scrub-bot.png', badge, 128, 128, 1.44, 0);
  clearing(hero);
  still('art/scrub-bot-loading.webp', hero, 860, 516, 3.75, 0.665, 0.24);

  const home = portraitScene();
  const house = pod();
  house.rotation.y = -0.42;
  home.add(house);
  still('art/pod-portrait.webp', home, 224, 224, 3.84, 1.37, 0.22);
  // The illustrated field and landing share a fixed scale and doorstep baseline.
  for (const [key, level] of [['pod_shut', 0], ['pod0', 0], ['pod1', 1], ['pod2', 2]]) {
    const room = portraitScene();
    const shell = pod(level, key !== 'pod_shut');
    shell.rotation.y = -0.16;
    room.add(shell);
    contact(room, shadeMap(), 4.54, 3.34, 0.83);
    still('art/' + key + '.png', room, 416, 296, 5.34, 1.365, 0.25);
  }
  const bird = portraitScene();
  const jay = animal(bird, 'jay');
  jay.root.rotation.y = 0.8;
  jay.root.position.x = 0.065;
  still('art/jay-portrait.webp', bird, 224, 224, 0.96, 0.34);

  // All expressions must share the same baseline and pivots. Phaser animates the feelers.
  const field = portraitScene();
  const player = makeBot(field, true);
  contact(field, shadeMap(), 1.5, 1.22, 0.72).position.z = 0.095;
  for (const ear of player.ears) ear.visible = false;
  for (const key of ['robot', 'robot_blink', 'robot_happy']) {
    const happy = key === 'robot_happy';
    player.animate(key === 'robot_blink' ? 2 : 0, 0, happy);
    player.head.parent.position.y = 0.34;
    player.head.rotation.set(-0.18, 0, 0);
    if (!happy) player.arms[0].rotation.z = -0.44;
    still('art/' + key + '.png', field, 144, 144, 1.6, 0.64, 0.22);
  }
  // Extra width on the left keeps the sprout clear while preserving both pivots.
  for (const [key, ear, width] of [['antenna_leaf', player.ears[0], 48], ['antenna', player.ears[1], 32]]) {
    ear.visible = true;
    ear.position.set(0, 0, 0);
    ear.rotation.set(0, 0, 0);
    const antenna = portraitScene();
    antenna.add(ear);
    still('art/' + key + '.png', antenna, width, 64, width / 100, 0.285, 0);
  }

  const angles = { bidens: 2.05, greeneyes: 1.86, goldenrod: 1.47, orchid: 0.34 };
  // One sheet for the illustrated preserve. Rows are species, columns follow the life cycle.
  const sheet = document.createElement('canvas');
  const [sheetW, sheetH] = catalog.flower_stages;
  sheet.width = sheetW * 8;
  sheet.height = sheetH * 8;
  const ctx = sheet.getContext('2d');
  for (const [row, [kind, { sprite }]] of Object.entries(wildflowers).entries()) {
    const [w, h] = catalog[sprite];
    const tall = kind === 'orchid' || kind === 'goldenrod';
    for (const [column, stage] of flowerStages.entries()) {
      const garden = portraitScene(), stem = new Shapes();
      wildflower(stem, kind, [0, 0, 0], 1, angles[kind], true, stage);
      const bloom = stem.mesh();
      bloom.rotation.y = -0.18;
      const { min, max } = new T.Box3().setFromObject(bloom, true);
      bloom.position.x = -(min.x + max.x) / 2;
      garden.add(bloom);
      const file = stage === 'bloom' ? 'art/' + sprite + '.png' : null;
      still(file, garden, w * 4, h * 4, tall ? 0.704 : 1.14, tall ? 0.53 : 0.625, tall ? 0.14 : 0.36);
      ctx.drawImage(renderer.domElement, column * w * 8, row * sheet.height / 4);
    }
  }
  images.push(['art/flower_stages.png', sheetW * 4, sheet.toDataURL()]);

  // Fit the four stages together so that the roots, crown and small branch
  // tips stay registered when a player changes the day or turns a guide page.
  for (const { key, rows, size, juvenile } of plantSheets) {
    const atlas = document.createElement('canvas');
    atlas.width = size * 4;
    atlas.height = size * rows.length;
    const paint = atlas.getContext('2d');
    for (const [row, kind] of rows.entries()) {
      const tilt = kind === 'palmetto' ? 0.44 : 0.3;
      const models = phases.map(phase => plant(kind, 21, { phase, juvenile }));
      const bounds = new T.Box3(), v = new T.Vector3();
      const view = new T.Matrix4().makeRotationX(Math.atan(tilt));
      for (const model of models) {
        model.rotation.y = -0.53;
        model.updateMatrix();
        const transform = view.clone().multiply(model.matrix);
        const points = model.geometry.attributes.position;
        for (let i = 0; i < points.count; i++)
          bounds.expandByPoint(v.fromBufferAttribute(points, i).applyMatrix4(transform));
      }
      const center = bounds.getCenter(new T.Vector3()), extent = bounds.getSize(new T.Vector3());
      const span = Math.max(extent.x, extent.y) * 1.07;
      // Leave the same small gap below each root, even on wide shrubs.
      const y = bounds.min.y + span * 0.5 - span * 0.035;
      for (const [column, model] of models.entries()) {
        const garden = portraitScene();
        garden.add(model);
        model.position.x = -center.x;
        still(null, garden, size, size, span, y * Math.hypot(1, tilt), tilt);
        paint.drawImage(renderer.domElement, column * size, row * size, size, size);
        disposeTree(garden);
      }
    }
    images.push(['art/' + key + '.webp', atlas.width, atlas.toDataURL()]);
  }

  // Use the live cover's portrait and landscape camera compositions for the flat title.
  const sand = new Image();
  sand.src = './art/ground_sand.png';
  await sand.decode();
  const title = cover();
  for (const [file, w, h] of [
    ['splash.webp', 1536, 1440], ['splash-tablet.webp', 960, 1200], ['splash-tall.webp', 760, 1600],
  ]) {
    title.draw(0, w, h);
    capture('art/' + file, title.scene, title.camera, w, h, 1);
  }
  renderer.dispose();
  return images;
}
