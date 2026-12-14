// Run after a production build. Use normal controls for every transition.
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { preview } from 'vite';

const { chromium } = createRequire(import.meta.url)('playwright');
const port = 4186;
const url = 'http://localhost:' + port + '/?debug';
const server = await preview({ preview: { port, strictPort: true }, logLevel: 'warn' });
const browser = await chromium.launch();
const errors = [];
mkdirSync('screenshots', { recursive: true });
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

    const portrait = async (selector, subject = 'robot') => {
      const src = await page.locator(selector).evaluate(async img => {
        await img.decode();
        return new URL(img.currentSrc).pathname;
      });
      assert.equal(src, '/art/' + subject + '-portrait.webp', selector);
    };
    // Hold the manifest so the real first paint is testable even on a fast local connection.
    let release;
    const gate = new Promise(resolve => { release = resolve; });
    await page.route('**/art/manifest.json', async route => { await gate; await route.continue(); }, { times: 1 });
    await page.goto(url + (flat ? '&flat' : ''), { waitUntil: 'domcontentloaded' });
    const loader = page.locator('.app-loading img');
    await loader.evaluate(img => img.decode());
    assert.match(await loader.getAttribute('src'), /scrub-bot-loading\.webp$/);
    const bounds = await loader.boundingBox();
    assert.ok(bounds.y > 0 && bounds.x >= 0 && bounds.x + bounds.width <= page.viewportSize().width);
    await page.screenshot({ path: 'screenshots/loading-' + (flat ? 'small' : 'phone') + '.png' });
    release();
    await button('Start').waitFor();
    assert.equal(await page.locator('.app-loading').count(), 0);
    assert.equal(await page.locator('.title-landscape').count(), flat ? 1 : 0);
    // Hit the projected cast using screen coordinates. Their buttons follow the
    // animals, so they can move between Playwright's stability checks.
    for (const name of ['bot', 'jay', 'tortoise', 'butterfly']) {
      const friend = page.locator(`[data-friend="${name}"]`);
      const rect = await friend.boundingBox();
      await page.touchscreen.tap(rect.x + rect.width / 2, rect.y + rect.height / 2);
      await page.locator(`[data-friend="${name}"].greeting`).waitFor();
    }
    assert.equal(await save(), null, 'Meeting the cast must not start a game');
    if (!flat) {
      await button('Start').tap();
      await portrait('[data-begin="tutorial"] > img');
      await portrait('[data-begin="free"] > img', 'pod');
      await page.screenshot({ path: 'screenshots/mission-choice.png', animations: 'disabled' });
      await button('Start with the tutorial').tap();
      await scene('acorn').waitFor();
      await button('Skip intro').tap();
      await coach.waitFor();
      await portrait('.coach-bot');
      await button('Tuck the tutorial tip away').tap();
      await portrait('.coach-pill img');
      await page.locator('.coach-pill').tap();
      await button('Menu').tap();
      await portrait('.menu-bot');
      await button('Hide controls').tap();
      await button('Show controls').waitFor();
      assert.equal(await page.locator('.topbar').isVisible(), false);
      assert.equal(await page.locator('.camera-controls').isVisible(), false);
      await button('Show controls').tap();
      await coach.waitFor();
      await page.keyboard.press('h');
      await button('Show controls').waitFor();
      await page.keyboard.press('Escape');
      await button('Backpack').waitFor();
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
    await page.waitForFunction(() => window.__audio.dialogue?.level > 0.05);
    await page.keyboard.press('Space');
    await button('Resume intro').waitFor();
    const offset = await page.evaluate(() => window.__audio.dialogue.offset);
    assert.ok(offset > 0, 'Paused mid-line');
    const at = await clock();
    await page.waitForTimeout(350);
    assert.equal(await clock(), at, 'Pause freezes the story');
    assert.equal(await page.evaluate(() => window.__audio.dialogue.source), undefined);
    await page.keyboard.press('Space');
    await page.waitForFunction(() => !!window.__audio.dialogue.source?.buffer);
    const resumed = await page.evaluate(() => window.__audio.ctx.currentTime - window.__audio.dialogue.start);
    assert.ok(resumed >= offset, 'Resume continues from the paused word');
    await page.keyboard.press('Space');
    const sound = page.locator('.mission-sound');
    await sound.tap();
    await page.waitForFunction(() => window.__audio.sfxBus.gain.value < 0.01);
    await sound.tap();
    await page.waitForFunction(() => window.__audio.sfxBus.gain.value > 0.95);
    for (const [id, actor, words] of [
      ['acorn', 'jay', /my lunch/], ['grass', 'jay', /cogon grass/],
      ['arrival', 'robot', /restore Florida’s scrub/], ['nest', 'jay', /nest right here/],
      ['restore', 'robot', /native oaks/],
    ]) {
      if (id === 'grass') await page.keyboard.press('ArrowRight');
      else if (id !== 'acorn') await button('Next scene').tap();
      if (flat && id === 'arrival') await page.setViewportSize({ width: 667, height: 375 });
      const root = scene(id);
      await root.waitFor();
      await button('Resume intro').waitFor();
      assert.match(await root.locator('p').innerText(), words);
      assert.equal(await root.getAttribute('data-actor'), actor);
      await portrait('.mission-portrait', actor);
      if (id === 'nest' || id === 'restore') {
        await page.screenshot({ path: 'screenshots/mission-' + id + '-' + (flat ? 'flat' : '3d') + '.png' });
      }
      const spoken = await page.evaluate(async () => {
        const line = window.__audio.dialogue;
        const clip = await line.clip;
        const beat = window.__game.scene.getScene('Intro').story.beat;
        return !line.source && clip?.duration > 2 && beat.voiceAt + clip.duration <= beat.duration;
      });
      assert.ok(spoken, 'The full line fits the scene and stays paused for ' + id);
      const visible = await root.locator('button, img, p, strong').evaluateAll(els => els.every(el => {
        const r = el.getBoundingClientRect();
        return r.width > 0 && r.height > 0 && r.x >= 0 && r.y >= 0 && r.bottom <= innerHeight && r.right <= innerWidth;
      }));
      assert.ok(visible, 'Readable controls and caption for ' + id);
    }
    // Check the final control while the frame is still. Waiting for layout
    // stability during playback can outlast the last line under software GL.
    const end = button('Return to title');
    await end.tap({ trial: true });
    const exit = await end.boundingBox();
    assert.ok(exit);
    if (!flat) await end.evaluate(el => el.addEventListener('click', () => { window.exitTapped = true; }, { once: true }));
    await button('Resume intro').tap();
    await page.waitForFunction(() => window.__audio.dialogue.level > 0.05);
    if (flat) await page.keyboard.press('Escape');
    else await page.touchscreen.tap(exit.x + exit.width / 2, exit.y + exit.height / 2);
    await button('Watch opening story').waitFor();
    if (!flat) assert.ok(await page.evaluate(() => window.exitTapped), 'The tap ended the replay');
    assert.ok(await page.evaluate(() => !window.__audio.dialogue.source && !window.__audio.dialogue.clip));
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
