// Bake the game's own models for the first paint, small UI and non-WebGL devices.
import { createRequire } from 'node:module';
import { createServer } from 'vite';
import sharp from 'sharp';

const { chromium } = createRequire(import.meta.url)('playwright');
const server = await createServer({ server: { host: '127.0.0.1', hmr: false }, logLevel: 'warn' });
let browser;
try {
  await server.listen();
  browser = await chromium.launch();
  const page = await browser.newPage();
  await page.route('**/render.html', route => route.fulfill({ contentType: 'text/html', body: '<!doctype html>' }));
  await page.goto(server.resolvedUrls.local[0] + 'render.html');
  const images = await page.evaluate(async () => {
    const { render } = await import('/scripts/art/stills.js');
    return render();
  });
  for (const [name, width, data] of images) {
    const source = sharp(Buffer.from(data.split(',')[1], 'base64')).resize(width);
    const frame = name.endsWith('.png') ? source.png({ compressionLevel: 9 }) : source.webp({ quality: 90 });
    const { size } = await frame.toFile('public/' + name);
    console.log(name, Math.round(size / 1024) + ' KB');
  }
} finally {
  await browser?.close();
  await server.close();
}
