// Exercise touch recognition at the browser boundary, including touches that
// never become taps. Run after npm run build with Playwright available.
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { preview } from 'vite';

const { chromium } = createRequire(import.meta.url)('playwright');
const port = 4192;
const server = await preview({ preview: { port, strictPort: true }, logLevel: 'warn' });
const browser = await chromium.launch();
const phone = { width: 390, height: 844 };
const page = await browser.newPage({ viewport: phone, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
mkdirSync('screenshots', { recursive: true });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
const button = name => page.getByRole('button', { name, exact: true });
const tap = name => button(name).tap();
const resize = async (width, height) => {
  await page.setViewportSize({ width, height });
  await page.waitForFunction(() => innerWidth === document.documentElement.clientWidth);
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve(true)))));
};
// Simulate a camera cutout and the system gesture area using the same
// insets the game's viewport receives from a phone with viewport-fit=cover.
const safeArea = async (top = 0, right = 0, bottom = 0, left = 0) => {
  await page.evaluate(values => {
    ['t','r','b','l'].forEach((edge, i) => {
      const prop = '--safe-' + edge;
      if (values[i]) document.documentElement.style.setProperty(prop, values[i] + 'px');
      else document.documentElement.style.removeProperty(prop);
    });
  }, [top, right, bottom, left]);
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve(true)))));
};
const targets = async (selector, count, limits = {}) => {
  const sizes = await page.locator(selector).evaluateAll((nodes, safe) => nodes.map(node => {
    const { x, y, width, height, right, bottom } = node.getBoundingClientRect();
    return {
      key: node.getAttribute('aria-label') ?? node.textContent,
      width, height,
      onScreen: x >= (safe.left ?? 0) - 1 && y >= (safe.top ?? 0) - 1 &&
        bottom <= innerHeight + 1 - (safe.bottom ?? 0) && right <= innerWidth + 1 - (safe.right ?? 0),
      hittable: node.contains(document.elementFromPoint(x + width / 2, y + height / 2)),
    };
  }), limits);
  assert.equal(sizes.length, count, selector);
  for (const key of sizes) {
    assert.ok(key.onScreen && key.hittable && key.width >= 43.9 && key.height >= 43.9,
      `${JSON.stringify(page.viewportSize())} ${selector}: ${JSON.stringify(key)}`);
  }
};
const session = await page.context().newCDPSession(page);
const touch = (type, points = []) => session.send('Input.dispatchTouchEvent', {
  type, touchPoints: points.map(([x, y], id) => ({ x, y, id, force: 1 })),
});
const pinch = async (x, y, shift = 0) => {
  await touch('touchStart', [[x - 34, y], [x + 34, y]]);
  await touch('touchMove', [[x - 51 + shift, y], [x + 51 + shift, y]]);
  await touch('touchEnd');
};
// Browser magnification takes a few move events to clear the touch slop.
const pageZoom = async inward => {
  const steps = [35, 49, 76, 105, 129, 152];
  if (inward) steps.reverse();
  for (const [i, dx] of steps.entries()) {
    await touch(i === 0 ? 'touchStart' : 'touchMove', [[195 - dx, 400], [195 + dx, 400]]);
  }
  await touch('touchEnd');
};
const pose = () => page.evaluate(() => {
  const w = window.__game.scene.getScene('World');
  return { yaw: w.view.targetYaw, zoom: w.view.targetZoom, moving: w.robot.busy, fingers: w.fingers.size,
    steering: !!w.down, pinching: w.pinching, tray: w.menu.open, x: w.robot.x, y: w.robot.y };
});
const aim = async kind => {
  const pt = await page.evaluate(id => {
    const view = window.__game.scene.getScene('Home').view;
    const { x, y } = view.screen(id);
    return { x, y, hit: view.pick(x, y) };
  }, kind);
  assert.equal(pt.hit, kind, JSON.stringify(pt));
  await page.touchscreen.tap(pt.x, pt.y);
};

try {
  await page.goto(`http://localhost:${port}/?debug&fps`);
  await button('Play').waitFor();
  await page.evaluate(() => document.fonts.ready.then(() => true));
  const startup = await page.evaluate(() => {
    const files = performance.getEntriesByType('resource');
    return { resources: files.length, transfer: files.reduce((sum, f) => sum + f.encodedBodySize, 0),
      three: !!window.__stage(), phaser: [window.__game.canvas.width, window.__game.canvas.height] };
  });
  console.log('3D title', startup);
  assert.ok(startup.three);
  assert.deepEqual(startup.phaser, [phone.width, phone.height]);
  assert.ok(startup.resources < 45, 'Loading the 2D pack during 3D startup');
  for (const [w, h] of [[320, 568], [568, 320], [844, 390], [390, 844]]) {
    await resize(w, h);
    await targets('.title [data-act]', 4);
    await targets('.title .friend', 4);
  }
  await safeArea(59, 0, 34);
  await targets('.title [data-act]', 4, { top: 59, bottom: 34 });
  await targets('.title .friend', 4);
  await safeArea();
  await page.keyboard.press('Shift+Tab');
  assert.equal(await page.locator('.title .friend:last-child:focus').count(), 1, 'Focus should stay on the cover');
  await page.keyboard.press('Tab');
  assert.equal(await page.locator('.title-start:focus').count(), 1);
  await tap('Help');
  await page.locator('.instructions [data-close]').tap();
  await tap('Play');
  await tap('I know the way');
  await tap('Skip intro');
  await page.waitForFunction(() => window.__game.scene.isActive('World'));
  await page.locator('.camera-controls button').first().waitFor();
  await targets('.topbar button', 5);
  await targets('.camera-controls button', 3);
  await safeArea(59, 0, 34);
  await targets('.topbar button', 5, { top: 59 });
  await targets('.camera-controls button', 3, { bottom: 34 });
  await resize(844, 390);
  await safeArea(0, 59, 21, 59);
  const sides = { left: 59, right: 59, bottom: 21 };
  await targets('.topbar button', 5, sides);
  await targets('.camera-controls button', 3, sides);
  await safeArea();
  // In portrait an exclamation mark can be inside the screen even when
  // the plant it labels is outside the camera or hidden behind the pod.
  for (const [w,h] of [[320,568], [360,900], [390,844]]) {
    await resize(w,h);
    const shot = await page.evaluate(() => {
      const v = window.__game.scene.getScene('World').view;
      const seed = v.screen(v.tutorial);
      const robot = v.screen('robot');
      const door = v.screen('pod');
      return { grass: seed.x, door: door.x, bot: robot.x,
        hit: v.pick(seed.x, seed.y, true) === v.tutorial,
        uncovered: document.elementFromPoint(seed.x, seed.y) === window.__game.canvas };
    });
    assert.ok(shot.hit && shot.uncovered && shot.grass > 30 && shot.door - shot.grass > w * .32 &&
      shot.bot < w * .81, JSON.stringify({ w, h, ...shot }));
  }
  console.log('First grass visible and selectable after rotation');
  await tap('Backpack');
  await page.waitForFunction(() => {
    const { width, height } = window.__stage().renderer.domElement;
    const stats = document.querySelector('.pack-panel:not([hidden]) .frame-stats')?.textContent;
    return /\d+ fps/.test(stats) && stats.endsWith(`${width} × ${height}`);
  });
  await page.screenshot({ path: 'screenshots/field-framerate.png' });
  await tap('Backpack');
  await tap('Field guide');
  await page.locator('.guide.in').waitFor();
  await pageZoom(false);
  await page.waitForFunction(() => visualViewport.scale > 1.1 && document.documentElement.classList.contains('page-zoom'));
  await page.keyboard.press('Escape');
  await page.locator('.guide').waitFor({ state: 'detached' });
  const prior = await pose();
  await pageZoom(true);
  await page.waitForFunction(() => visualViewport.scale <= 1.01 && !document.documentElement.classList.contains('page-zoom'));
  const start = await pose();
  assert.deepEqual(start, prior, 'Returning to normal browser zoom must leave the field camera alone');
  console.log('Browser magnification in the guide, then back out over the field OK');
  await pinch(188, 408, 24);
  const next = await pose();
  assert.equal(await page.evaluate(() => visualViewport.scale), 1, 'Field pinches control the camera');
  assert.ok(next.zoom < start.zoom - .2 && next.yaw < start.yaw - .1, JSON.stringify(next));
  assert.deepEqual([next.x, next.y], [start.x, start.y]);
  assert.ok(!next.moving && !next.tray && !next.pinching && !next.steering && !next.fingers, JSON.stringify(next));
  await touch('touchStart', [[200, 398]]);
  await touch('touchCancel');
  assert.deepEqual(await pose(), next, 'An interrupted gesture must not send Scrub Bot off to a target');
  await touch('touchStart', [[115, 330]]);
  await touch('touchMove', [[160, 345]]);
  assert.ok((await pose()).moving, 'Single finger drag steers');
  await touch('touchEnd');
  assert.ok(!(await pose()).moving, 'Releasing the finger ends steering');
  // Join a drive with a second finger. A parallel two-finger turn
  // should not zoom the camera from the first finger's old position.
  await touch('touchStart', [[83, 406]]);
  await touch('touchMove', [[157, 381]]);
  const drive = await pose();
  await touch('touchStart', [[157, 381], [257, 381]]);
  await touch('touchMove', [[177, 381], [277, 381]]);
  const turn = await pose();
  assert.ok(!turn.moving && turn.pinching && turn.yaw < drive.yaw - .1, JSON.stringify(turn));
  assert.ok(Math.abs(drive.zoom - turn.zoom) < .02, JSON.stringify({ drive, turn }));
  await touch('touchEnd');
  await page.keyboard.press('r');
  assert.ok((await pose()).yaw > turn.yaw + .7);
  await page.mouse.move(184, 355);
  await page.mouse.wheel(0, 178);
  await page.waitForFunction(zoom => window.__game.scene.getScene('World').view.targetZoom > zoom, next.zoom);
  const chosen = await pose();
  await resize(844, 390);
  await resize(390, 844);
  assert.deepEqual(await pose(), chosen, 'Rotation keeps the player’s own heading and zoom');
  console.log('Pinch, turn, cancel, drive, mouse and rotation controls OK');

  // Use the real guide with one known tree and no other finds.
  await page.evaluate(() => { window.__game.scene.getScene('World').state.scanned = ['oak']; });
  await tap('Field guide');
  // Host-only field sheets should be available, but never preloaded with the guide.
  const sheets = await page.locator('.field-sheets a').evaluateAll(links => links.map(a => a.href));
  assert.equal(sheets.length, 5);
  assert.ok(await page.evaluate(urls => urls.every(url => !performance.getEntriesByName(url).length), sheets));
  for (const url of sheets) {
    assert.equal(new URL(url).origin, new URL(page.url()).origin);
    const res = await page.request.head(url);
    assert.equal(res.status(), 200);
    assert.ok(res.headers()['content-type'].startsWith(url.endsWith('.html') ? 'text/html' : 'application/pdf'));
  }
  await page.locator('.guide [data-close]').focus();
  await page.keyboard.press('Shift+Tab');
  assert.equal(await page.locator('.field-sheets a:last-child:focus').count(), 1);
  await targets('.field-sheets a', 5);
  await page.screenshot({ path: 'screenshots/field-activities.png' });
  await page.locator('.guide [data-filter]').tap();
  assert.equal(await page.locator('.field-sheets a:visible').count(), 0);
  assert.equal(await page.locator('.guide .entry:visible').count(), 1);
  await page.locator('.entry[data-id="oak"]').tap();
  // A browser can run the world while refusing a second WebGL context.
  // Only refuse the synchronous request for this page, then try a fresh one.
  await page.locator('.guide [data-mode]').evaluate(button => {
    const getContext = HTMLCanvasElement.prototype.getContext;
    try {
      HTMLCanvasElement.prototype.getContext = function (key, options) {
        return key === 'webgl2' ? null : getContext.call(this, key, options);
      };
      button.click();
    } finally { HTMLCanvasElement.prototype.getContext = getContext; }
  });
  const print = page.locator('.viewing-specimen .plant-portrait');
  await print.waitFor();
  assert.equal(await page.locator('.lens-controls').count(), 0);
  const phase = await print.getAttribute('aria-label');
  await page.locator('.guide [data-phase][aria-pressed=false]').first().tap();
  assert.notEqual(await print.getAttribute('aria-label'), phase);
  await tap('See illustration');
  await button('Watch it change').waitFor();
  await tap('Back');
  await page.locator('.entry[data-id="oak"]').tap();
  await tap('Look in 3D');
  const specimen = page.locator('.viewing-specimen .specimen');
  await specimen.waitFor();
  await targets('.lens-controls button', 5);
  const rect = await specimen.boundingBox();
  assert.ok(rect.height > 245 && rect.width > 300, JSON.stringify(rect));
  await pinch(rect.x + rect.width / 2, rect.y + rect.height / 2);
  assert.ok(await button('Zoom out').isEnabled(), 'Pinch to magnify a specimen');
  assert.equal(await page.evaluate(() => visualViewport.scale), 1, 'Model pinches control the specimen');
  await specimen.press('Home');
  assert.ok(await button('Zoom out').isDisabled());
  await specimen.press('+');
  assert.ok(await button('Zoom out').isEnabled());
  await tap('Reset specimen view');
  await tap('See myrtle oak');
  await page.locator('[data-phase="1"]').tap();
  assert.equal(await page.locator('[data-phase="1"]').getAttribute('aria-pressed'), 'true');
  for (const [w, h] of [[320, 568], [568, 320], [844, 390], [390, 844]]) {
    await resize(w, h);
    await targets('.lens-controls button', 5);
    await targets('.viewing-specimen [data-close]', 1);
    const background = await page.evaluate(() => {
      const { width, height } = window.__stage().renderer.domElement;
      return width / height;
    });
    assert.ok(Math.abs(background - w / h) < .01, 'Rotating a paused scene should preserve its aspect');
    const box = await specimen.boundingBox();
    assert.ok(box.height >= 140 && box.width >= 184, JSON.stringify(box));
  }
  await page.screenshot({ path: 'screenshots/field-inspector.png' });
  await page.locator('.guide [data-close]').tap();
  await page.locator('.guide').waitFor({ state: 'detached' });
  assert.equal(await page.locator('.specimen').count(), 0);
  assert.equal((await pose()).fingers, 0);
  await resize(320, 568);
  await targets('.topbar button', 5);
  await targets('.camera-controls button', 3);
  console.log('Guide filtering, model gestures, keyboard, small screens and rotation OK');

  // Opening the monitor from the actual wall should release the close-up on
  // exit. Otherwise the next furnishing can be projected under the action tray.
  await resize(390, 844);
  await page.evaluate(() => {
    const w = window.__game.scene.getScene('World');
    w.scene.start('Home', { state: w.state });
  });
  await page.locator('.home-nav').waitFor();
  await targets('.home-nav button', 4);
  await aim('monitor');
  await page.locator('.rbtn[aria-label="Wildlife monitor"]').tap();
  for (const key of ['habitat', 'fire', 'animals']) {
    await page.locator(`[data-jump="${key}"]`).tap();
    await page.locator(`[data-jump="${key}"][aria-current="location"]`).waitFor();
  }
  await tap('Close');
  await page.locator('.home-nav').waitFor();
  await page.waitForTimeout(300);
  await aim('cradle');
  await page.locator('.rbtn[aria-label="Sleep"]').waitFor();
  await tap('Dismiss actions');
  await page.evaluate(() => { window.__game.scene.getScene('Home').state.parts = 20; });
  await tap('Workshop');
  await page.locator('.rbtn[data-verb="upgrade"]').first().waitFor();
  await resize(320, 568);
  const bench = page.locator('.action-panel');
  assert.ok(await bench.locator('[aria-disabled="false"]').count() >= 2, 'Workshop should have available upgrades');
  const before = await page.evaluate(() => window.__game.scene.getScene('Home').state.parts);
  const bb = await bench.boundingBox();
  const x = bb.x + bb.width * .3, y = bb.y + bb.height - 25;
  await touch('touchStart', [[x, y]]);
  for (let d = 1; d <= 7; d++) await touch('touchMove', [[x, y - d * 22]]);
  await touch('touchEnd');
  assert.ok(await bench.evaluate(el => el.scrollTop > 0), 'A long workshop list should scroll');
  assert.equal(await page.evaluate(() => window.__game.scene.getScene('Home').state.parts), before);
  assert.deepEqual(errors, []);
  console.log('FIELD OK — the monitor, section keys and cradle are reachable by touch.');
} catch (error) {
  await page.screenshot({ path: 'screenshots/field-FAIL.png' }).catch(() => {});
  throw error;
} finally {
  await browser.close();
  await server.close();
}
