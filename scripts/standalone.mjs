// Turn Vite's single-entry production build into a self-contained, double-clickable game.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

const path = (name) => resolve('dist', name);
const read = (name) => readFileSync(path(name), 'utf8');
const encode = (name) => readFileSync(path(name)).toString('base64');
let html = read('index.html');
const mime = { json: 'application/json', webp: 'image/webp', png: 'image/png' };
const files = {};
for (const file of readdirSync(path('art'))) {
  const type = mime[file.split('.').pop()];
  if (type) files[file] = [type, encode('art/' + file)];
}
const embed = `globalThis.scrubArt = {};
for (const [file,[type,text]] of Object.entries(${JSON.stringify(files)})) {
  const bytes = Uint8Array.from(atob(text), c=>c.charCodeAt(0));
  globalThis.scrubArt[file] = URL.createObjectURL(new Blob([bytes],{type}));
}`;
const licenses = [
  'node_modules/three/LICENSE',
  'node_modules/phaser/LICENSE.md',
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
  .replace('./art/robot.png', () => 'data:image/png;base64,' + files['robot.png'][1])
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
