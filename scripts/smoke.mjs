// End-to-end smoke test in a phone-sized viewport. Usage: npm run build && npm run smoke
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { preview } from 'vite';

// Playwright may be installed globally (CI images, cloud sandboxes) rather than in node_modules.
const { chromium } = createRequire(import.meta.url)('playwright');

const PORT = 4174;
const URL = `http://localhost:${PORT}/?debug`;
mkdirSync('screenshots', { recursive: true });

const server = await preview({ preview: { port: PORT, strictPort: true }, logLevel: 'warn' });

const fail = (msg) => {
  console.error('SMOKE FAIL:', msg);
  process.exitCode = 1;
};

const browser = await chromium.launch();
try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));

  const scene = (key, src, arg) =>
    page.evaluate(([k, s, a]) => new Function('w', 'a', s)(window.__game.scene.getScene(k), a), [key, src, arg]);
  const active = (key, timeout = 15000) => page.waitForFunction((k) => window.__game?.scene.isActive(k), key, { timeout });
  /** Project tap points through the active 3D camera, or use the fallback Phaser camera. */
  const screenOf = (key, x, y) =>
    scene(key, `if(w.view) {
        const it=w.interactables().find(i=>Math.hypot(i.x-a.x,i.y-a.y)<2);
        if(it) {
          const t=it.target;
          const id=t.type==='entity'?String(t.entity.id):t.type==='station'?t.station.kind:t.item.kind;
          return w.view.screen(id);
        }
        return w.view.project(a.x/32,w.view.height(a.x/32,a.y/32),a.y/32);
      }
      const c = w.cameras.main, d = w.registry.get('dpr');
      return { x: (a.x - c.worldView.x) * c.zoom / d, y: (a.y - c.worldView.y) * c.zoom / d };`, { x, y });
  const tapWorld = async (key, x, y) => {
    const p = await screenOf(key, x, y);
    await page.touchscreen.tap(p.x, p.y);
  };
  const menuButton = (label) => page.locator(`.rbtn[aria-label="${label}"]`);

  await page.goto(URL);
  await page.getByRole('button', { name: 'Start' }).click();
  // The begin card: this run checks the free-play basics, so it skips the tutorial.
  await page.getByRole('button', { name: 'Start without the tutorial', exact: true }).click();
  await active('Intro');
  await page.waitForTimeout(3600);
  await page.screenshot({ path: 'screenshots/1-intro.png' });
  // Let the opening play through to the first day without touching the controls.
  await page.waitForFunction(() => window.__game?.scene.isActive('World'), null, { timeout: 40000 });
  await page.waitForTimeout(900);
  if(!await page.evaluate(()=>window.__stage()?.renderer.info.render.triangles>0)) fail('Expected a rendered WebGL scene');
  // Software WebGL can take many real seconds for a short walk in game time.
  const software = await page.evaluate(() => window.__stage()?.software);
  await page.screenshot({ path: 'screenshots/2-world.png' });
  if (!(await page.evaluate(() => window.__audio?.ready))) fail('audio engine is not running after the first tap');

  // Tap the tutorial cogon: a radial menu opens; choosing Scan walks over and scans it.
  const cogon = await scene('World', `
    // Random growth can be closer to the player but outside the initial camera view.
    const c = w.state.entities.find(e => e.species === 'cogon' && e.tx === 26 && e.ty === 29);
    if (!c) throw Error('Missing marked cogon grass');
    return { id: c.id, x: c.tx * 32 + 16, y: c.ty * 32 + 16 };`);
  await tapWorld('World', cogon.x, cogon.y);
  await menuButton('Scan').waitFor();
  await page.screenshot({ path: 'screenshots/3-radial.png' });
  await menuButton('Scan').dispatchEvent('pointerdown');
  await page.getByRole('button', { name: 'Close' }).waitFor({ timeout: software ? 60000 : 8000 });
  await page.screenshot({ path: 'screenshots/4-discovery.png' });
  await page.getByRole('button', { name: 'Look in 3D' }).click();
  await page.locator('.specimen canvas').waitFor();
  await page.getByRole('button', { name: 'Turn specimen right' }).click();
  await page.screenshot({ path: 'screenshots/4-specimen.png' });
  await page.getByRole('button', { name: 'See illustration' }).click();
  await page.getByRole('button', { name: 'Close' }).click();
  await menuButton('Pull').waitFor();
  await menuButton('Pull').dispatchEvent('pointerdown');
  await page.waitForFunction(id => !window.__game.scene.getScene('World').state.entities.some(e => e.id === id), cogon.id);
  const gone = await scene('World', 'return !w.state.entities.some(e => e.id === a)', cogon.id);
  if (!gone) fail('cogon not removed via radial menu');
  await page.screenshot({ path: 'screenshots/5-after-pull.png' });

  // Tap-to-go: tap open ground and the robot drives there.
  const before = await scene('World', 'return { x: w.robot.x, y: w.robot.y }');
  await tapWorld('World', before.x + 42, before.y + 62);
  await page.waitForFunction(({ x, y }) => {
    const robot = window.__game.scene.getScene('World').robot;
    return !robot.busy && Math.hypot(robot.x - x, robot.y - y) >= 30;
  }, before, { timeout: software ? 60000 : 1800 });

  // Go home: tap the pod, choose Go inside.
  await scene('World', 'w.robot.setPosition(28 * 32 + 16, 35 * 32 + 4)');
  await page.waitForTimeout(900);
  await tapWorld('World', 28 * 32 + 16, 33 * 32 + 18);
  await menuButton('Go inside').waitFor();
  await menuButton('Go inside').dispatchEvent('pointerdown');
  // Entering the pod includes the last walk up to the doorstep.
  await active('Home', software ? 60000 : 15000);
  await page.waitForTimeout(700);
  await page.screenshot({ path: 'screenshots/6-home.png' });

  // Wildlife monitor.
  const item = (kind) => scene('Home', `const it = w.interactables().find(i => i.target.item.kind === a); return { x: it.x, y: it.y };`, kind);
  const mon = await item('monitor');
  await tapWorld('Home', mon.x, mon.y);
  await menuButton('Wildlife monitor').waitFor();
  await menuButton('Wildlife monitor').dispatchEvent('pointerdown');
  await page.locator('.monitor .screen').waitFor({ timeout: 6000 });
  await page.screenshot({ path: 'screenshots/7-monitor.png' });
  await page.getByRole('button', { name: 'Close' }).click();
  await page.waitForTimeout(300);

  // Sleep in the cradle.
  const cradle = await item('cradle');
  await tapWorld('Home', cradle.x, cradle.y);
  await menuButton('Sleep').waitFor();
  await menuButton('Sleep').dispatchEvent('pointerdown');
  await page.getByRole('button', { name: 'Start the day' }).waitFor({ timeout: software ? 60000 : 8000 });
  await page.screenshot({ path: 'screenshots/8-morning.png' });
  await page.getByRole('button', { name: 'Start the day' }).click();
  await page.waitForTimeout(900);

  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('scrubbot.save') ?? 'null'));
  if (saved?.day !== 2 || saved?.location !== 'home') fail(`expected saved day 2 at home, got ${saved?.day}/${saved?.location}`);

  await page.setViewportSize({ width: 844, height: 390 });
  await page.waitForTimeout(600);
  await page.screenshot({ path: 'screenshots/9-home-landscape.png' });

  await page.reload();
  await page.getByRole('button', { name: 'Continue' }).click();
  await active('Home');
  const day = await scene('Home', 'return w.state.day');
  if (day !== 2) fail(`continue did not restore day (got ${day})`);

  if (errors.length) fail(`page errors:\n  ${errors.join('\n  ')}`);
  if (!process.exitCode) console.log('SMOKE OK — screenshots in ./screenshots');
} finally {
  await browser.close();
  await server.close();
}
