// Turn Vite's single-entry production build into a self-contained, double-clickable game.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

const path = (name) => resolve('dist', name);
const read = (name) => readFileSync(path(name), 'utf8');
const encode = (name) => readFileSync(path(name)).toString('base64');
let html = read('index.html');
const mime = { json: 'application/json', webp: 'image/webp', png: 'image/png', mp3: 'audio/mpeg' };
const files = {};
for (const folder of ['art', 'voices']) {
  for (const file of readdirSync(path(folder))) {
    const type = mime[file.split('.').pop()];
    const key = folder + '/' + file;
    if (type && file !== 'scrub-bot-loading.webp') files[key] = [type, encode(key)];
  }
}
const embed = `globalThis.scrubAssets = {};
for (const [file,[type,text]] of Object.entries(${JSON.stringify(files)})) {
  const bytes = Uint8Array.from(atob(text), c=>c.charCodeAt(0));
  globalThis.scrubAssets[file] = URL.createObjectURL(new Blob([bytes],{type}));
}`;
const licenses = [
  'node_modules/three/LICENSE',
  'node_modules/phaser/LICENSE.md',
  path('voices/CREDITS.txt'),
  ...readdirSync(path('fonts'))
    .filter((f) => f.endsWith('.txt'))
    .map((f) => path('fonts/' + f)),
];
html = html.replace(
  '</body>',
  () => '<!--\n' + licenses.map((f) => readFileSync(f, 'utf8').replaceAll('--', '- -')).join('\n') + '\n--></body>',
);
html = html
  .replace(/<link rel="preload"[^>]+>/g, '')
  .replace(/(href|src)="\.\/([^"]+\.(png|webp))"/g, (_, attr, file, type) =>
    `${attr}="data:${mime[type]};base64,${encode(file)}"`)
  .replace(/<script type="module" crossorigin src="([^"]+)"><\/script>/, (_, file) => {
    const js = read(file).replace(/<\/script/gi, '<\\/script');
    return `<script>${embed}</script><script type="module">${js}</script>`;
  })
  .replace(/<link rel="stylesheet" crossorigin href="([^"]+)">/, (_, file) => {
    const css = read(file).replace(/url\(([^)]+\.woff2?)\)/g, (_, font) => {
      const name = resolve(dirname(path(file)), font);
      return 'url(data:font/' + name.split('.').pop() + ';base64,' + encode(name) + ')';
    });
    return '<style>' + css + '</style>';
  });
if (html.includes('<script type="module" crossorigin src=') || html.includes('<link rel="stylesheet"')) {
  throw new Error('The Vite output has changed. Check the script and stylesheet inlining steps.');
}
const out = resolve(process.argv[2] ?? 'dist/Scrub-Bot-3D.html');
writeFileSync(out, html);
console.log('Saved ' + out);
