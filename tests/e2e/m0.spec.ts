import { SOFTWARE_GL } from '../../playwright.config';
import { expect, test } from './fixtures';
import { press, watchErrors } from './helpers';

test('M0: a jelenet elindul, lehet nézelődni, és nincs hiba', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/?debug=1');
  await page.waitForFunction(() => (window as any).__game?.state().loaded, undefined, { timeout: 40_000 });
  await page.screenshot({ path: 'test-results/m0-start.png' });
  // A processzor csak kérésre rajzolhat: lassú, és leterheli a gépet.
  const renderer = await page.evaluate(() => {
    const gl = document.querySelector<HTMLCanvasElement>('#view')!.getContext('webgl2')!;
    return gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info')!.UNMASKED_RENDERER_WEBGL) as string;
  });
  console.log(renderer);
  expect(/SwiftShader|Basic Render/.test(renderer)).toBe(SOFTWARE_GL);

  await press(page, 'Új játék');
  await page.evaluate(() => (window as any).__game.skipTo('approach'));
  // Szimulált egérzár mellett nincs relatív elmozdulás, ezért saját eseményt küldünk.
  const turned = await page.evaluate(() => {
    const g = (window as any).__game;
    const before = g.state().yaw;
    dispatchEvent(new MouseEvent('mousemove', { movementX: 100 }));
    return g.state().yaw - before;
  });
  expect(turned).toBeLessThan(-0.1);
  await page.evaluate(() => (window as any).__game.look(0, -0.35));
  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'test-results/m0-view.png' });

  await page.evaluate(() => document.exitPointerLock());
  await expect.poll(() => page.evaluate(() => (window as any).__game.state().paused)).toBe(true);
  expect(errors).toEqual([]);
});
