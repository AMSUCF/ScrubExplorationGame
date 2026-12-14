import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import sharp from 'sharp';

const root = fileURLToPath(new URL('../../', import.meta.url));
const dir = path.join(root, 'public/art');
const manifest = JSON.parse(await readFile(path.join(dir, 'manifest.json'), 'utf8'));
const catalog = JSON.parse(await readFile(path.join(root, 'src/art/catalog.json'), 'utf8'));
assert.equal(new Set(manifest).size, manifest.length, 'Duplicate manifest keys');
assert.deepEqual([...manifest].sort(), Object.keys(catalog).sort(), 'Catalog and manifest differ');
assert.deepEqual((await readdir(dir)).filter(f => f.endsWith('.png')).map(f => f.slice(0, -4)).sort(), [...manifest].sort(), 'PNG files and manifest differ');

const flowers = ['decor_flower', 'decor_greeneyes', 'decor_goldenrod', 'decor_orchid', 'flower_stages'];
const required = ['robot', 'robot_blink', 'robot_happy', 'antenna', 'antenna_leaf', 'crate', 'pod0', 'pod1', 'pod2', 'pod_shut', 'flame', 'dust',
  'palmetto', 'rosemary', 'oak', 'hickory', 'cogon', 'pepper', 'airpotato', 'natal', 'tire', 'bottle', 'fence', 'thicket', 'burrow',
  'tortoise', 'mouse', 'jay', 'indigo', 'cat', 'tegu', 'iguana', 'anole', 'room0', 'room1', 'room2', 'cradle', 'monitor', 'board', 'bench',
  'vase', 'window', 'doormat', 'polaroid', 'postcard', 'pin', 'recycler', 'pad', 'sparkle', 'ring', 'bubble',
  ...['sand', 'oak', 'rosemary', 'base'].map(z => `ground_${z}`),
  ...['palmetto', 'rosemary', 'oak', 'hickory'].map(s => `sprig_${s}`),
  ...['empty', 'sown', 'sprout', 'ready'].flatMap(s => ['dry', 'wet'].map(w => `hydro_${s}_${w}`))];
for (const key of [...required, ...flowers]) assert(manifest.includes(key), `Missing brief asset: ${key}`);
const requests = JSON.parse(await readFile(path.join(root, 'docs/art-requests.json'), 'utf8')).assets;
for (const asset of requests) {
  assert(manifest.includes(asset.key), `Missing second-brief asset: ${asset.key}`);
  assert.deepEqual(catalog[asset.key], asset.logical, `${asset.key}: request dimensions differ`);
  if (asset.group === 'Field guide cards' || asset.group === 'Mini-game backdrops') {
    const { data, info } = await sharp(path.join(dir, `${asset.key}.png`)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    assert.equal(data[3], 0, `${asset.key}: rounded corner must be transparent`);
    assert.equal(data[((Math.floor(info.height / 2) * info.width + Math.floor(info.width / 2)) * 4) + 3], 255, `${asset.key}: interior must be opaque`);
  }
}

for (const key of manifest) {
  const pic = sharp(path.join(dir, `${key}.png`));
  const meta = await pic.metadata();
  assert.equal(meta.space, 'srgb', `${key}: delivery must use sRGB`);
  const [w, h] = catalog[key];
  assert.equal(meta.width, w * 4, `${key}: wrong width`);
  assert.equal(meta.height, h * 4, `${key}: wrong height`);
  const { channels, isOpaque } = await pic.stats();
  assert(channels.some(c => c.max > c.min), `${key}: blank image`);
  if (key.startsWith('ground_') || key.startsWith('room')) assert(isOpaque, `${key}: background must be opaque`);
  else {
    assert(meta.hasAlpha, `${key}: missing transparency`);
    assert(!isOpaque, `${key}: background must be transparent`);
  }
  if (['robot', 'robot_blink', 'robot_happy', 'antenna', 'antenna_leaf', 'pod0', 'pod1', 'pod2', 'pod_shut', ...flowers].includes(key)) {
    const alpha = await pic.extractChannel('alpha').raw().toBuffer();
    const { width, height } = meta;
    assert(alpha.every((a, i) => a < 32 || (i >= width && i < width * (height - 1) && i % width > 0 && i % width < width - 1)),
      `${key}: the sprite touches the edge of its frame`);
  }
  if (key === 'flower_stages') {
    for (const [row, name] of flowers.slice(0, 4).entries()) {
      const [w, h] = catalog[name].map(n => n * 4);
      for (let col = 0; col < 4; col++) {
        const alpha = await sharp(path.join(dir, key + '.png'))
          .extract({ left: col * w, top: row * meta.height / 4, width: w, height: h })
          .extractChannel('alpha').raw().toBuffer();
        assert(alpha.some(a => a === 255), name + ' stage ' + col + ' is empty');
        assert(alpha.every((a, i) => a < 32 || (i >= w && i < w * (h - 1) && i % w > 0 && i % w < w - 1)),
          name + ' stage ' + col + ' is clipped');
      }
    }
  }
  if (key.startsWith('ground_')) {
    const { data, info } = await pic.ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    for (let y = 0; y < info.height; y++) for (let k = 0; k < 4; k++) {
      assert.equal(data[(y * info.width) * 4 + k], data[(y * info.width + info.width - 1) * 4 + k], `${key}: horizontal tile seam`);
    }
    for (let x = 0; x < info.width; x++) for (let k = 0; k < 4; k++) {
      assert.equal(data[x * 4 + k], data[((info.height - 1) * info.width + x) * 4 + k], `${key}: vertical tile seam`);
    }
  }
}

// Rotating a multi-material source sheet before cropping can put another habitat into a
// variant. Each set should keep its own overall material, in addition to matching tile edges.
for (const zone of ['sand', 'oak', 'rosemary', 'base']) {
  const means = [];
  for (const suffix of ['', '_1', '_2']) means.push((await sharp(path.join(dir, `ground_${zone}${suffix}.png`)).stats()).channels.slice(0, 3).map(c => c.mean));
  for (let channel = 0; channel < 3; channel++) {
    const values = means.map(v => v[channel]);
    assert(Math.max(...values) - Math.min(...values) < 8, `${zone}: variants contain different ground materials`);
  }
}
for (const key of ['vine_leaf', 'vine_bulbil', 'vine_root', 'litter_oak', 'litter_sand', 'litter_rosemary',
  ...['oak', 'hickory', 'palmetto', 'rosemary', 'pepper', 'thicket'].map(k => `shade_${k}`)]) {
  assert(manifest.includes(key), `Missing habitat layer: ${key}`);
}

for (const font of ['nunito', 'fraunces']) {
  const bytes = await readFile(path.join(root, `public/fonts/${font}-latin.woff2`));
  assert.equal(bytes.subarray(0, 4).toString(), 'wOF2', `${font}: invalid font`);
}
const plantSheets = JSON.parse(await readFile(path.join(root, 'src/art/plantSheets.json'), 'utf8'));
for (const { key, size, rows } of plantSheets) {
  const { data, info } = await sharp(path.join(dir, key + '.webp')).extractChannel('alpha').raw().toBuffer({ resolveWithObject: true });
  assert.equal(info.width, size * 4);
  assert.equal(info.height, size * rows.length);
  for (const [r, plant] of rows.entries()) for (let col = 0; col < 4; col++) {
    let visible = 0, clipped = 0;
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      if (data[(r * size + y) * info.width + col * size + x] < 16) continue;
      visible++;
      if (x < 2 || y < 2 || x >= size - 2 || y >= size - 2) clipped++;
    }
    assert(visible > size * size * .007, `Missing ${plant} stage ${col}`);
    assert.equal(clipped, 0, `Clipped ${plant} stage ${col}`);
  }
}
const splash = await sharp(path.join(dir, 'splash.webp')).metadata();
assert(splash.width >= 1440 && splash.width > splash.height, 'Splash must be a large landscape illustration');
for (const file of ['splash-tall.webp', 'splash-tablet.webp']) {
  const tall = await sharp(path.join(dir, file)).metadata();
  assert(tall.height >= 1200 && tall.width < tall.height, `${file}: missing portrait cover`);
}
for (const file of ['../scrub-bot.png', 'scrub-bot-loading.webp', 'robot-portrait.webp', 'jay-portrait.webp', 'pod-portrait.webp']) {
  const image = sharp(path.join(dir, file));
  const { width, height, hasAlpha } = await image.metadata();
  assert(hasAlpha && width >= 128 && height >= 128, `${file}: missing or undersized render`);
  const alpha = await image.extractChannel('alpha').raw().toBuffer();
  assert(alpha.includes(255), `${file}: empty render`);
  assert(alpha.every((a, i) => a < 32 || (i >= width && i < width * (height - 1) && i % width > 0 && i % width < width - 1)),
    `${file}: a character touches the edge of its frame`);
}
console.log(`ART OK — ${manifest.length} assets, ${required.length} original + ${requests.length} second-brief keys and ${flowers.length - 1} wildflower life cycles, 48 plant stages and 20 young plant frames, 4× sRGB delivery, transparent sprites, rounded cards, seamless ground edges, opaque surfaces, fonts and splash verified.`);
