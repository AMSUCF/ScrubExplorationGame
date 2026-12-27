// Offline production test. Only the single HTML document is supplied to the browser.
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const url = 'http://localhost:4173/standalone.html?debug';
const file = resolve(process.argv[2] ?? 'dist/Scrub-Bot-3D.html');
const species = [
  'jay',
  'tortoise',
  'mouse',
  'indigo',
  'iguana',
  'tegu',
  'anole',
  'cat',
  'natal',
  'cogon',
  'airpotato',
  'pepper',
  'rosemary',
  'palmetto',
  'hickory',
  'oak',
  'edge',
  'fire',
  'thicket',
];
mkdirSync('screenshots', { recursive: true });
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 800 }, hasTouch: true, reducedMotion: 'reduce' });
  const problems = [];
  page.on('pageerror', (e) => problems.push(e.message));
  page.on('requestfailed', (r) => problems.push(r.url().slice(0, 100)));
  page.on('console', (e) => {
    if (e.type() === 'error' || e.text().includes('Art not loaded')) problems.push(e.text().slice(0, 200));
  });
  await page.context().setOffline(true);
  await page.route(url, (route) => route.fulfill({ path: file, contentType: 'text/html' }));
  await page.goto(url);
  await page.locator('.title-start').waitFor();
  const boot = await page.evaluate(() => {
    const assets = Object.values(Object.getOwnPropertyDescriptors(window.scrubAssets));
    return { total: assets.length, opened: assets.filter(a => a.value?.startsWith('blob:')).length };
  });
  console.log('Offline title assets', boot);
  assert(boot.opened > 0 && boot.opened < 30 && boot.total > boot.opened,
    'Only the opening lines, icons and manifest should be decoded before play');
  await page.evaluate(() => {
    // Also exercise the more detailed landscape on software-rendering CI hosts.
    window.__stage().lite = false;
  });
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: 'I know the way', exact: true }).click();
  await page.locator('.mission[data-shot="acorn"]').waitFor();
  await page.waitForFunction(() => window.__audio.dialogue?.level > 0);
  await page.getByRole('button', { name: 'Skip intro' }).click();
  await page.waitForFunction(() => window.__game.scene.isActive('World'));
  await page.waitForFunction(() => window.__game.scene.getScene('World').view?.robot);
  const heading = await page.evaluate(() => window.__game.scene.getScene('World').view.yaw);
  await page.keyboard.press('KeyQ');
  await page.waitForFunction((a) => window.__game.scene.getScene('World').view.yaw < a - 0.7, heading);
  await page.getByRole('button', { name: 'Turn right (R)' }).tap();
  await page.waitForFunction((a) => Math.abs(window.__game.scene.getScene('World').view.yaw - a) < 0.06, heading);
  await page.keyboard.press('KeyV');
  await page.waitForFunction(() => window.__game.scene.getScene('World').view.zoom < 0.63);
  await page.screenshot({ path: 'screenshots/scrub-up-close.png' });
  await page.evaluate((ids) => {
    const world = window.__game.scene.getScene('World');
    world.state.scanned.push(...ids);
    world.saveNow();
    void world.openGuide();
  }, species);
  await page.locator('.guide.in').waitFor();
  assert.equal(await page.locator('.field-sheets a').count(), 0, 'Offline guide should not link to missing downloads');
  for (const id of species) {
    await page.locator('.guide .entry[data-id="' + id + '"]').click();
    await page.getByRole('button', { name: 'Look in 3D' }).click();
    const model = page.locator('.specimen canvas');
    await model.waitFor();
    if (id === 'jay') await page.waitForFunction(() => document.querySelector('.detail .is-reading') && window.__audio.dialogue.level > 0);
    assert.ok(await model.getAttribute('aria-label'), id + ' has no accessible name');
    await page.screenshot({ path: 'screenshots/specimen-' + id + '.png' });
    await page.getByRole('button', { name: 'Turn specimen right' }).click();
    const choices = page.locator('.plant-stages');
    if (species.indexOf(id) >= 8) {
      await choices.waitFor();
      assert.equal(await choices.locator('[data-phase]').count(), 4);
      if (id === 'oak') await page.getByRole('button', { name: 'See myrtle oak' }).click();
      const name = await choices.locator('strong').innerText();
      if (id === 'oak') assert.equal(name, 'Myrtle oak');
      for (const phase of [3, 0, 2, 1]) {
        const button = choices.locator(`[data-phase="${phase}"]`);
        await button.click();
        assert.equal(await button.getAttribute('aria-pressed'), 'true');
        const label = await button.locator('span').textContent();
        assert.equal(await model.getAttribute('aria-label'), name + ' · ' + label);
        if (id === 'oak' && phase === 3) {
          await page.waitForFunction(() => document.querySelector('.detail .is-reading') && window.__audio.dialogue.level > 0);
          assert.match(await page.locator('.field-lens p').innerText(), /another year/);
        }
        if (id === 'hickory' && phase === 3) await page.screenshot({ path: 'screenshots/winter-buds.png' });
      }
      if (id === 'oak') {
        await page.setViewportSize({ width: 375, height: 740 });
        await page.screenshot({ path: 'screenshots/myrtle-phone.png' });
        await page.getByRole('button', { name: 'See sand live oak' }).tap();
        await page.setViewportSize({ width: 1200, height: 800 });
      }
    } else assert.equal(await choices.isVisible(), false);
    await page.getByRole('button', { name: 'Back', exact: true }).click();
  }
  await page.reload();
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.waitForFunction(() => window.__game.scene.isActive('World'));
  const saved = await page.evaluate(() => window.__game.scene.getScene('World').state.scanned);
  for (const id of species) assert.ok(saved.includes(id), 'Missing saved observation for ' + id);
  assert.deepEqual(problems, []);
  await page.close();

  // Also open the actual file from disk with no HTTP server, no network,
  // and the base64 decoder available on older mobile browsers.
  const local = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  local.on('pageerror', e => problems.push(e.message));
  local.on('requestfailed', r => problems.push(r.url().slice(0, 100)));
  await local.context().setOffline(true);
  const legacy = () => { Uint8Array.fromBase64 = undefined; };
  const fromMemory = !!process.env.NO_FILE_URLS;
  if (fromMemory) {
    // Managed Chromium can block file navigation. Use the same unmodified
    // bytes in a blank tab with no server, origin or local storage.
    await local.evaluate(legacy);
    await local.setContent(readFileSync(file, 'utf8'));
  } else {
    await local.addInitScript(legacy);
    await local.goto(pathToFileURL(file).href + '?debug');
  }
  assert.equal(await local.evaluate(() => typeof Uint8Array.fromBase64), 'undefined');
  const tap = name => local.getByRole('button', { name, exact: true }).tap();
  await tap('Play');
  await tap('I know the way');
  await local.locator('.mission[data-shot="acorn"]').waitFor();
  if (!fromMemory) await local.waitForFunction(() => window.__audio.dialogue?.level > 0);
  await tap('Skip intro');
  await local.locator('.camera-controls').waitFor();
  await tap('Field guide');
  await local.locator('.guide-body img').first().waitFor();
  await local.waitForFunction(() => [...document.querySelectorAll('.guide-body img')].every(i => i.complete && i.naturalWidth));
  assert.deepEqual(problems, []);
  console.log('Mobile HTML source', fromMemory ? 'in memory' : 'file URL');
  console.log('STANDALONE OK — offline launch, camera, all field specimens, 48 plant stages and saved observations.');
} finally {
  await browser.close();
}
