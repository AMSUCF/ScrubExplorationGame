// Production sound and navigation checks. Use the overhead renderer so network races
// are reproducible even on machines that render WebGL in software.
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { preview } from 'vite';

const { chromium } = createRequire(import.meta.url)('playwright');
const port = 4194;
const server = await preview({ preview: { port, strictPort: true }, logLevel: 'warn' });
const browser = await chromium.launch();
mkdirSync('screenshots', { recursive: true });
try {
  const page = await browser.newPage({
    viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce',
  });
  const errors = [], requests = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('request', r => { if (r.url().includes('/voices/')) requests.push(r.url().split('/').pop()); });
  const button = name => page.getByRole('button', { name, exact: true });
  const speaker = selector => page.locator(selector + ' [data-listen]');
  // Web Audio keeps playing while the driver is preparing a scene.
  // Sample sound independently of RAF or a whole line can pass between frames.
  const speaking = selector => page.waitForFunction(s => {
    const active = document.querySelectorAll('[data-listen].is-reading');
    return active.length === 1 && active[0].closest(s) && window.__audio.dialogue.level > 0.01;
  }, selector, { polling: 50, timeout: 12000 });
  const quiet = () => page.waitForFunction(() => !window.__audio.dialogue.source && !document.querySelector('.is-reading'));
  const shot = name => page.screenshot({ path: 'screenshots/reading-' + name + '.png' });
  await page.goto('http://localhost:' + port + '/?debug&flat');
  await button('Play').waitFor();
  assert.deepEqual(requests.slice().sort(), ['acorn.mp3', 'arrival.mp3', 'grass.mp3', 'nest.mp3', 'restore.mp3']);
  await button('Play').tap();
  await speaking('.begin');
  await button('Show me around').tap();
  await button('Skip intro').tap();
  await speaking('.coach');
  await speaker('.coach').tap();
  await quiet();
  await speaker('.coach').tap();
  await speaking('.coach');
  assert.equal(requests.filter(x => x === 'move.mp3').length, 1, 'Replay should reuse the clip');
  await button('Sound').tap();
  await quiet();
  await button('Sound').tap();
  await button('Menu').tap();
  await button('Voices').tap();
  assert.deepEqual(await page.evaluate(() => [window.__audio.voiceOn, window.__audio.sfxOn, window.__audio.musicOn]), [false, true, true]);
  await shot('settings');
  await button('Keep exploring').tap();
  await button('Sound').tap();
  await button('Sound').tap();
  await page.reload();
  await button('Continue').tap();
  await speaker('.coach').waitFor();
  assert.equal(await page.evaluate(() => window.__audio.voiceOn), false, 'Voice preference survives reload and quick mute');
  await quiet();
  await speaker('.coach').tap();
  await speaking('.coach');
  const pack = page.locator('.pack-panel');
  assert.equal(await pack.isVisible(), false);
  await button('Backpack').tap();
  await pack.getByText('Litter bag').waitFor();
  assert.match(await pack.innerText(), /Parts[\s\S]*Water/);
  await page.keyboard.press('Escape');
  assert.equal(await pack.isVisible(), false);
  assert.equal(await page.locator('.overlay.in:not(.out)').count(), 0);
  await button('Backpack').tap();
  await button('Today’s goals').tap();
  await speaking('.today-list');
  assert.equal(await pack.isVisible(), false);
  await button('Today’s goals').tap();
  await quiet();

  await page.evaluate(() => {
    const world = window.__game.scene.getScene('World');
    world.state.scanned.push('cogon', 'tortoise');
  });
  await button('Field guide').tap();
  const entry = id => page.locator('.entry[data-id="' + id + '"]');
  await entry('tortoise').tap();
  await speaking('.detail');
  await shot('tortoise');
  await page.keyboard.press('Escape');
  await quiet();
  assert.equal(await page.evaluate(() => document.activeElement.dataset.id), 'tortoise');
  await entry('jay').tap();
  await speaking('.detail');
  await shot('clue');
  await button('Back').tap();
  await quiet();

  // A delayed response must not start talking after the player leaves that page.
  let resume;
  const gate = new Promise(resolve => { resume = resolve; });
  await page.route('**/voices/find-cogon.mp3', async route => { await gate; await route.continue(); });
  const started = page.waitForRequest('**/voices/find-cogon.mp3');
  await entry('cogon').tap();
  await started;
  await button('Back').tap();
  const returned = page.waitForResponse('**/voices/find-cogon.mp3');
  resume();
  await returned;
  await quiet();
  await entry('cogon').tap();
  await speaking('.detail');
  await shot('cogon');
  await page.waitForResponse('**/voices/more-cogon.mp3');
  await speaking('.detail');
  await button('Close').tap();
  await quiet();
  await page.waitForTimeout(250);
  // The bottom corner of the tile just below the first rosemary is out of range,
  // though the center of that same tile is a valid destination.
  await page.evaluate(() => {
    const world = window.__game.scene.getScene('World');
    const plant = world.interactables().find(i => i.target.entity?.species === 'rosemary');
    world.robot.setPosition(plant.x - 15, plant.y + 47 - 8);
    world.openMenu(plant);
  });
  await page.locator('.rbtn[data-verb="scan"]').tap();
  await speaking('.discovery');
  await shot('rosemary');
  await page.locator('.discovery [data-close]').tap();
  await quiet();
  // Taking time to hear the actions should not force children to chase their target.
  const animal = await page.evaluate(() => {
    const world = window.__game.scene.getScene('World');
    const it = world.interactables().find(i => i.target.entity?.kind === 'invasiveAnimal');
    const e = it.target.entity;
    world.openMenu(it);
    const critter = world.views.get(e.id).critter;
    critter.wait = 0;
    critter.target = { x: e.x + 25, y: e.y };
    return { id: e.id, x: e.x };
  });
  await speaker('.action-panel').tap();
  await speaking('.action-panel');
  const x = () => page.evaluate(id => window.__game.scene.getScene('World').views.get(id).critter.entity.x, animal.id);
  await page.waitForTimeout(400);
  assert.equal(await x(), animal.x, 'Selected animal waits during narration');
  await button('Dismiss actions').tap();
  await quiet();
  await page.waitForFunction(({ id, x }) => window.__game.scene.getScene('World').views.get(id).critter.entity.x !== x, animal);

  // Make the jay the fourth neighbor to arrive, then play through the night.
  await page.evaluate(() => window.__game.scene.getScene('World').goHome());
  await page.waitForFunction(() => window.__game.scene.isActive('Home'));
  await page.evaluate(() => {
    const home = window.__game.scene.getScene('Home');
    const state = home.state;
    state.returned = ['tortoise', 'mouse', 'indigo'];
    state.populations = { tortoise: 1, mouse: 1, indigo: 1, jay: 0 };
    state.entities = state.entities.filter(e => e.kind === 'nativePlant');
    for (const plant of state.entities) plant.species = 'oak';
    home.openMenu(home.interactables().find(i => i.target.item.kind === 'cradle'));
  });
  await page.locator('.rbtn[data-verb="sleep"]').tap();
  const reply = page.waitForResponse('**/voices/win.mp3');
  await speaking('.morning');
  const speakers = page.locator('.morning-line img');
  assert.deepEqual(await speakers.evaluateAll(images => images.map(img => img.alt)), ['Florida Scrub-Jay', 'Scrub Bot']);
  assert.match(await page.locator('.morning-heading').innerText(), /family’s back[\s\S]*home, too/);
  assert.equal(await page.locator('.win-neighbors img').count(), 4);
  assert.ok(await page.locator('.morning .card').evaluate(el => el.scrollWidth <= el.clientWidth));
  await shot('reunion');
  await reply;
  await speaking('.morning');
  assert.deepEqual(requests.filter(x => ['jay-jay.mp3', 'win.mp3'].includes(x)), ['jay-jay.mp3', 'win.mp3']);
  await speaker('.morning').tap();
  await quiet();
  await button('Start the day').tap();
  await page.locator('.morning').waitFor({ state: 'detached' });
  assert.deepEqual(errors, []);
  console.log('READING OK — lazy loading, replay, sound settings, goals, field clues, page changes and the jay reunion.');
} finally {
  await browser.close();
  server.httpServer.close();
}
