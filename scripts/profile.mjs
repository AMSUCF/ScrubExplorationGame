// A repeatable sample of the shipped game. No frame reads, test hooks in the
// renderer or forced GPU waits. Time main-camera submissions, excluding idle RAF ticks.
import { createRequire } from 'node:module';
import { preview } from 'vite';

const { chromium } = createRequire(import.meta.url)('playwright');
const port = 4187;
const phone = process.argv.includes('--phone');
const server = await preview({ preview: { port, strictPort: true }, logLevel: 'warn' });
const browser = await chromium.launch();
try {
  const page = await browser.newPage({
    viewport: phone ? { width: 390, height: 844 } : { width: 1384, height: 840 },
    deviceScaleFactor: phone ? 2 : 1, hasTouch: phone, isMobile: phone,
  });
  page.on('pageerror', e => { console.error(e); process.exitCode = 1; });
  await page.addInitScript(() => {
    // Keep day, weather and planting identical across runs.
    const now = Date.now;
    Date.now = () => Date.UTC(2026,1,20) + 1851;
    window.restoreClock = () => { Date.now = now; };
    performance.setResourceTimingBufferSize(2000);
  });
  await page.goto(`http://localhost:${port}/?debug`);
  await page.locator('.title-start').waitFor();
  console.log('Cold title', await page.evaluate(() => {
    const files = performance.getEntriesByType('resource');
    const stage = window.__stage();
    if (!stage) throw new Error('This profile requires WebGL 2');
    const gl = stage.renderer.getContext();
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    return {
      requests: files.length,
      encodedBytes: files.reduce((sum, f) => sum + f.encodedBodySize, 0),
      driver: info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : 'unavailable',
      software: stage.software, lite: stage.lite, viewport: [innerWidth, innerHeight], dpr: devicePixelRatio,
    };
  }));
  await page.locator('.title-start').click();
  await page.locator('[data-begin=free]').click();
  await page.getByRole('button', { name: 'Skip intro' }).dispatchEvent('click');
  await page.waitForFunction(() => window.__game?.scene.isActive('World'));
  await page.evaluate(() => window.restoreClock());

  const rows = [];
  for (const [scene, x, z, yaw, zoom] of [
    ['Pod clearing', 28.5, 35.75, phone ? -.096 : -.51, 1],
    ['Low view', 28.5, 35.75, phone ? -.096 : -.51, .58],
    ['Overhead', 28.5, 35.75, phone ? -.096 : -.51, 1.42],
    ['Cypress Pond', 36.6, 35.5, -1.31, .68],
    ['Thicket', 10.5, 12.5, .6, 1],
  ]) {
    const row = await page.evaluate(async pose => {
      const world = window.__game.scene.getScene('World');
      const { renderer } = window.__stage();
      const view = world.view;
      world.robot.setPosition(pose.x * 32, pose.z * 32 - 8);
      // Finish the opening composition and match the previous version's poses.
      view.face(pose.yaw, pose.zoom);
      view.sideShift = 0;
      view.yaw = view.targetYaw = pose.yaw;
      view.zoom = view.targetZoom = pose.zoom;
      // Auto-reset otherwise discards the cost of the shadow and mirror passes.
      const previous = renderer.info.autoReset;
      const render = renderer.render;
      const frames = [];
      renderer.info.autoReset = false;
      const started = performance.now();
      renderer.render = function (scene, camera) {
        if (camera !== view.camera) return render.call(this, scene, camera);
        this.info.reset();
        const time = performance.now();
        render.call(this, scene, camera);
        frames.push({ time, triangles: this.info.render.triangles, calls: this.info.render.calls });
      };
      try {
        // Skip the first two submissions after the camera change.
        while (performance.now() - started < 12000 &&
          (frames.length < 10 || frames.at(-1).time - frames[2].time < 3000)) {
          await new Promise(resolve => requestAnimationFrame(resolve));
        }
      } finally {
        renderer.render = render;
        renderer.info.autoReset = previous;
      }
      const sample = frames.slice(2);
      if (sample.length < 2) throw new Error('Too few frames to time this renderer');
      const gaps = sample.slice(1).map((f, i) => f.time - sample[i].time).sort((a, b) => a - b);
      const elapsed = sample.at(-1).time - sample[0].time;
      const mean = key => Math.round(sample.reduce((sum, f) => sum + f[key], 0) / sample.length);
      return {
        samples: sample.length,
        submittedFPS: +(1000 * gaps.length / elapsed).toFixed(1),
        medianMs: +gaps[Math.floor(gaps.length * .5)].toFixed(1),
        p95Ms: +gaps[Math.floor(gaps.length * .95)].toFixed(1),
        triangles: mean('triangles'), draws: mean('calls'),
        buffer: renderer.domElement.width + '×' + renderer.domElement.height,
      };
    }, { x, z, yaw, zoom });
    rows.push({ scene, ...row });
  }
  console.table(rows);
} finally {
  await browser.close();
  await server.close();
}
