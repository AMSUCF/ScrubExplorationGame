import type Phaser from 'phaser';
import { MAP_H, MAP_W, TILE } from '../config';
import { flowerPatch, flowerStage, flowerStages, wildflowers, type FlowerStage, type Wildflower } from '../data/wildflowers';
import { hash2 } from '../systems/rng';
import catalog from './catalog.json';

const sheet = 'art:flower_stages';
const kinds = Object.keys(wildflowers);

/** Frames share the original portrait dimensions. Keep roots fixed as a head grows. */
export function flowerImage(scene: Phaser.Scene, x: number, y: number, kind: Wildflower, stage: FlowerStage) {
  const key = wildflowers[kind].sprite;
  if (!scene.textures.exists(sheet)) return scene.add.image(x, y, 'art:' + key);
  const texture = scene.textures.get(sheet);
  const frame = kind + '-' + stage;
  if (!texture.has(frame)) {
    const [w, h] = catalog[key];
    const rowHeight = catalog.flower_stages[1] / kinds.length;
    texture.add(frame, 0, flowerStages.indexOf(stage) * w * 4, kinds.indexOf(kind) * rowHeight * 4, w * 4, h * 4);
  }
  return scene.add.image(x, y, sheet, frame);
}

/** The shared ground canvas survives sleep. Add its flowering layer once per visit. */
export function fieldFlowers(scene: Phaser.Scene, day: number) {
  for (let ty = 1; ty < MAP_H - 1; ty++) for (let tx = 1; tx < MAP_W - 1; tx++) {
    const patch = flowerPatch(tx, ty);
    if (!patch) continue;
    const { kind, x, z } = patch;
    const stage = flowerStage(kind, day, tx, ty);
    const [w, h] = catalog[wildflowers[kind].sprite];
    const size = .6 + hash2(tx, ty, 34) * .5;
    flowerImage(scene, x * TILE, z * TILE, kind, stage)
      .setOrigin(.5, .88).setDisplaySize(w * size, h * size).setDepth(-6)
      .setRotation((hash2(tx, ty, 35) - .5) * .28).setFlipX(hash2(tx, ty, 36) > .5);
  }
}
