import Phaser from 'phaser';
import { tex } from '../art/effects';
import { groundImage } from '../art/placeholders';
import { flowerImage } from '../art/wildflowers';
import { ROBOT_SPAWN } from '../data/map';
import { LAND, WAKE, type Frame } from '../systems/mission';

/** Use the delivered field illustrations on devices without WebGL 2. */
export function illustratedMission(scene: Phaser.Scene) {
  groundImage(scene);
  const { x, y } = ROBOT_SPAWN;
  const sprite = (key: string, dx: number, dy: number, width: number) => {
    const image = scene.add.image(x + dx, y + dy, tex(scene, key)).setOrigin(0.5, 1);
    return image.setScale(width / image.width);
  };
  for (const side of [-1, 1]) {
    sprite('oak', side * 164, -37, 166);
    sprite('palmetto', side * 145, 36, 108);
    for (let i = 0; i < 5; i++) {
      sprite('decor_grass', side * (106 + i * 11), 57 - i * 19, 45);
      const kind = i === 3 ? side < 0 ? 'goldenrod' : 'orchid' : i === 1 ? 'greeneyes' : 'bidens';
      const stage = i === 2 ? 'bud' : i === 4 ? (side < 0 ? 'fading' : 'seed') : 'bloom';
      const stem = flowerImage(scene, x + side * (110 + i * 7), y + 53 - i * 19, kind, stage);
      stem.setOrigin(.5, 1).setScale((i === 3 ? 24 : 21) / stem.width);
    }
  }
  const grove = [sprite('rosemary', 12, 9, 83), sprite('cogon', -11, 17, 90), sprite('cogon', 60, 30, 106),
    sprite('bottle', 31, 55, 40)];
  const pod = sprite('pod_shut', 0, 0, 162);
  const actor = (name: 'robot' | 'jay') => scene.textures.exists(name + '-portrait') ? name + '-portrait' : name;
  const jay = sprite(actor('jay'), -40, 34, 97);
  const oak = sprite('oak', 64, 22, 69);
  const bot = sprite(actor('robot'), 20, 25, 92);
  const nuts = sprite('decor_acorns', 5, 38, 29);
  const butterfly = sprite('decor_butterfly', 69, -23, 25);
  const cam = scene.cameras.main;
  return ({ shot, time }: Frame) => {
    const first = shot === 'acorn', grass = shot === 'grass', arrival = shot === 'arrival';
    const together = shot === 'nest' || shot === 'restore';
    const z = Math.min(cam.width / 285, cam.height / (first ? 255 : 309));
    cam.setZoom(z);
    cam.centerOn(x, y + (arrival ? 9 : 24));
    for (const plant of grove) plant.visible = grass;
    oak.visible = butterfly.visible = first || together;
    jay.visible = nuts.visible = !arrival;
    jay.x = x + (grass ? -75 : first ? -42 : -56);
    jay.y = y + 39 - (shot === 'restore' ? 0 : 8) * Math.max(0, Math.sin(Math.min(time, 0.66) * Math.PI / 0.66));
    nuts.x = jay.x + 47;
    butterfly.setPosition(x + 72 + 12 * Math.sin(time * 2), y - 48 + 7 * Math.cos(time * 2));
    pod.visible = arrival;
    pod.y = y + 8 - 174 * (1 - Phaser.Math.Easing.Sine.InOut(Math.min(time / LAND, 1)));
    if (arrival && time >= WAKE && pod.texture.key !== tex(scene, 'pod0')) {
      pod.setTexture(tex(scene, 'pod0')).setScale(162 / pod.width);
    }
    bot.visible = together || (arrival && time >= WAKE);
    const roll = Phaser.Math.Clamp((time - WAKE) / 1.45, 0, 1);
    bot.setPosition(x + (arrival ? 0 : 28), y + (arrival ? 12 + roll * 47 : 44));
  };
}
