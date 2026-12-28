import { ATTIC, LADDER } from '../../src/config';
import { expect, test } from '../e2e/fixtures';
import { advance, load, press, watchErrors } from '../e2e/helpers';
import { BUDGET } from '../e2e/views';

/** Hová áll és hová néz a játékos a padláson, bekapcsolt telefonnal. */
const SCENES = { nyugat: [10.8, 4.5, Math.PI / 2, -0.05], kelet: [2.6, 4.5, -Math.PI / 2, -0.05], doboz: [0.5, 5.4, Math.PI, -0.9] } as const;

test('a padlás képkockaideje, és hogy a felmászás nem akad, közepes minőségen', async ({ page }) => {
  test.setTimeout(120_000);
  const errors = watchErrors(page);
  await page.addInitScript(() => {
    const w = window as any, P = WebGL2RenderingContext.prototype as any, link = P.linkProgram;
    w.__links = 0;
    P.linkProgram = function (p: unknown) { w.__links++; return link.call(this, p); };
  });
  await load(page, 'medium');
  await press(page, 'Új játék');
  await page.evaluate(() => (window as any).__game.skipTo('papers'));
  await expect.poll(() => page.evaluate(() => (window as any).__game.state().opening), { timeout: 60_000 }).toBe(false);
  await page.evaluate(() => { const g = (window as any).__game; g.teleport(6, 6.8, 0); g.look(0, 0.55); g.advance(0.2); });
  await page.keyboard.press('KeyE');
  await advance(page, LADDER.drop + LADDER.slide + 0.3);
  await expect(page.locator('.crosshair')).toContainText('Felmászik');
  const before = await page.evaluate(() => (window as any).__links);
  await page.keyboard.press('KeyE');
  const longest = await page.evaluate(async (seconds) => {
    let last = performance.now(), worst = 0;
    const from = last;
    await new Promise<void>((done) => { const tick = () => { const now = performance.now(); worst = Math.max(worst, now - last); last = now; if (now - from > seconds * 1000) done(); else requestAnimationFrame(tick); }; requestAnimationFrame(tick); });
    return worst;
  }, LADDER.climb.time + 1);
  const links = (await page.evaluate(() => (window as any).__links)) - before;
  console.log(`felmászás: a leghosszabb kép ${longest.toFixed(0)} ms, új árnyaló: ${links}`);
  expect(await page.evaluate(() => (window as any).__game.loft().up)).toBe(true);
  for (const [name, [x, z, yaw, pitch]] of Object.entries(SCENES)) {
    const r = await page.evaluate(async ([at, z, turn, tilt]) => {
      const g = (window as any).__game;
      g.teleport(at, z, turn);
      g.look(turn, tilt);
      const gl = document.querySelector<HTMLCanvasElement>('#view')!.getContext('webgl2')!, pixel = new Uint8Array(4), times: number[] = [];
      let last = 0;
      await new Promise<void>((done) => {
        const tick = () => { gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel); const now = performance.now(); times.push(now - last); last = now; if (times.length < 330) requestAnimationFrame(tick); else done(); };
        requestAnimationFrame(tick);
      });
      const { calls, triangles } = g.state();
      return { p95: times.slice(30).sort((a, b) => a - b)[Math.floor((times.length - 30) * 0.95)]!, calls, triangles };
    }, [ATTIC.x + x, z, yaw, pitch] as const);
    console.log(`${name}: 95% ${r.p95.toFixed(1)} ms, ${r.calls} hívás, ${r.triangles} háromszög`);
    expect(r.p95, name).toBeLessThan(BUDGET.frameMs);
    expect(r.calls, name).toBeLessThanOrEqual(BUDGET.calls);
  }
  expect(links).toBe(0);
  expect(longest).toBeLessThan(250);
  expect(errors).toEqual([]);
});
