import assert from 'node:assert/strict';

export const flat = process.env.FLAT === '1';
export const folder = flat ? 'screenshots/flat' : 'screenshots';
export const debug = flat ? '?debug&flat' : '?debug';

export async function checkActivity(page, selector) {
  const root = page.locator(selector + '.in');
  await root.waitFor();
  assert.equal(await root.evaluate(el => el.classList.contains('fieldwork')), !flat, selector);
  if (flat) return;
  assert(await page.evaluate(() => {
    const stage = window.__stage();
    const surface = document.querySelectorAll('#game canvas.three-view');
    const task = stage?.activity;
    return surface.length === 1 && surface[0] === stage.renderer.domElement &&
      !surface[0].hidden && task?.scene !== stage.view.scene &&
      task?.camera.isOrthographicCamera && task.scene.children.length > 3;
  }), selector + ' should use the main renderer while preserving the game scene');
}

export async function checkReturn(page) {
  if (flat) return;
  assert(await page.evaluate(() => {
    const stage = window.__stage();
    return !stage.activity && stage.view && !stage.renderer.domElement.style.filter &&
      !document.querySelector('.fieldwork');
  }), 'Return to the preserve without an active camera or blur');
}
