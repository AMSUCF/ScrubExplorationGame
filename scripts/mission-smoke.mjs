// Run after a production build. Use normal controls for every transition.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { preview } from 'vite';

const { chromium } = createRequire(import.meta.url)('playwright');
const port = 4186;
const url = 'http://localhost:' + port + '/?debug';
const server = await preview({ preview: { port, strictPort: true }, logLevel: 'warn' });
const browser = await chromium.launch();
const errors = [];
try {
  for (const flat of [false, true]) {
    const page = await browser.newPage({
      viewport: flat ? { width: 320, height: 568 } : { width: 390, height: 844 },
      isMobile: true, hasTouch: true, reducedMotion: flat ? 'reduce' : 'no-preference',
    });
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    const button = name => page.getByRole('button', { name, exact: true });
    const save = () => page.evaluate(() => localStorage.getItem('scrubbot.save'));
    const scene = id => page.locator('.mission[data-shot="' + id + '"]');
    const clock = () => page.evaluate(() => window.__game.scene.getScene('Intro').story.seconds);
    const coach = page.locator('.coach:not([hidden]) .coach-title');

    await page.goto(url + (flat ? '&flat' : ''));
    if (!flat) {
      await button('Start').tap();
      await button('Start with the tutorial').tap();
      await scene('acorn').waitFor();
      await button('Skip intro').tap();
      await coach.waitFor();
      await page.waitForFunction(() => JSON.parse(localStorage.getItem('scrubbot.save'))?.introSeen);
      await page.reload();
      await button('Continue').waitFor();
    }

    await button('Watch opening story').waitFor();
    const before = await save();
    assert.equal(before === null, flat);
    await button('Watch opening story').tap();
    await scene('acorn').waitFor();
    assert.equal(await page.evaluate(() => !!window.__stage()), !flat);
    await page.keyboard.press('Space');
    await button('Resume intro').waitFor();
    const at = await clock();
    await page.waitForTimeout(350);
    assert.equal(await clock(), at, 'Pause freezes the story');
    for (const [id, words] of [['acorn', /acorns/], ['grass', /cogongrass/], ['arrival', /restore the Florida scrub/], ['restore', /native plants/]]) {
      if (id === 'grass') await page.keyboard.press('ArrowRight');
      else if (id !== 'acorn') await button('Next scene').tap();
      if (flat && id === 'arrival') await page.setViewportSize({ width: 667, height: 375 });
      const root = scene(id);
      await root.waitFor();
      await button('Resume intro').waitFor();
      assert.match(await root.locator('p').innerText(), words);
      const visible = await root.locator('button, img, p, strong').evaluateAll(els => els.every(el => {
        const r = el.getBoundingClientRect();
        return r.width > 0 && r.height > 0 && r.x >= 0 && r.y >= 0 && r.bottom <= innerHeight && r.right <= innerWidth;
      }));
      assert.ok(visible, 'Readable controls and caption for ' + id);
    }
    await button('Resume intro').tap();
    await page.waitForFunction(() => window.__game.scene.getScene('Intro').story.seconds > 0.05);
    if (flat) await page.keyboard.press('Escape');
    else await button('Return to title').tap();
    await button('Watch opening story').waitFor();
    assert.equal(await save(), before, 'Replay never writes to the save');
    assert.equal(await page.locator('.mission').count(), 0);
    if (!flat) {
      await button('Continue').tap();
      await coach.waitFor();
      assert.equal(await page.locator('.mission').count(), 0);
    }
    await page.close();
  }
  assert.deepEqual(errors, []);
  console.log('Opening story passed in 3D and illustrated modes, including replay, controls and saves.');
} finally {
  await browser.close();
  await server.close();
}
