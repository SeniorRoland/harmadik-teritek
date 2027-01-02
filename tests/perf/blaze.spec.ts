import { expect, type Page, test } from '../e2e/fixtures';
import { load, press, watchErrors } from '../e2e/helpers';
import { BUDGET } from '../e2e/views';

const deg = Math.PI / 180;
/** Lépés, hely, fordulás, dőlés, magasság. Az előszoba a legnehezebb: füst, nyitott ajtóban két térbeli láng. */
const SCENES: Record<string, readonly [string, ...number[]]> = {
  'kapu a hókotróval': ['arrive', 5.2, 33.5, 5 * deg, 0.03, 0], utca: ['arrive', -7.5, 28.6, -29 * deg, 0.05, 0], udvar: ['arrive', 6, 20, 15 * deg, 0.1, 0],
  belépve: ['hall', 6, 8.3, 10 * deg, 0, 0], 'nappali ajtaja': ['hall', 5.9, 7, 70 * deg, -0.08, 0], 'dolgozó felé': ['hall', 5.5, 6.9, 46 * deg, -0.03, 0],
  padlás: ['attic', 5.3, 4.55, 60 * deg, -0.08, 2.95], bejárat: ['down', 6, 5.6, 180 * deg, -0.08, 0], kamra: ['cellar', 4.3, 1.5, 80 * deg, 0, 0],
};

/** Háromszáz képkocka mérése egy helyről. */
async function measure(page: Page, [x, z, yaw, pitch, y]: readonly number[]) {
  return page.evaluate(async ([at, z, turn, tilt, floor]) => {
    const g = (window as any).__game;
    g.teleport(at, z, turn, floor);
    g.look(turn, tilt);
    const gl = document.querySelector<HTMLCanvasElement>('#view')!.getContext('webgl2')!, pixel = new Uint8Array(4), times: number[] = [];
    let last = 0;
    await new Promise<void>((done) => {
      const tick = () => { gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel); const now = performance.now(); times.push(now - last); last = now; if (times.length < 330) requestAnimationFrame(tick); else done(); };
      requestAnimationFrame(tick);
    });
    const { calls, triangles } = g.state();
    return { p95: times.slice(30).sort((a, b) => a - b)[Math.floor((times.length - 30) * 0.95)]!, calls, triangles };
  }, [x!, z!, yaw!, pitch!, y!] as const);
}

test('az égő ház képkockaideje közepes minőségen', async ({ page }) => {
  test.setTimeout(120_000);
  const errors = watchErrors(page);
  await load(page, 'medium');
  await press(page, 'Új játék');
  const rows: [string, { p95: number; calls: number; triangles: number }][] = [];
  let last = '';
  for (const [name, [beat, ...at]] of Object.entries(SCENES)) {
    if (beat !== last) {
      await page.evaluate((b) => (window as any).__game.skipTo(b), last = beat);
      await expect.poll(() => page.evaluate(() => (window as any).__game.state().opening), { timeout: 60_000 }).toBe(false);
    }
    const r = await measure(page, at);
    await page.evaluate(() => (window as any).__game.smoke(false));
    const clear = await measure(page, at);
    await page.evaluate(() => (window as any).__game.smoke(true));
    console.log(`${name}: 95% ${r.p95.toFixed(1)} ms (füst nélkül ${clear.p95.toFixed(1)}), ${r.calls} hívás, ${r.triangles} háromszög`);
    rows.push([name, r]);
  }
  // A beszakadt födém: két lyuk lángja a padlás tüze mellett. A `down` lépésre ugorva Dani már kimentette a naplót.
  await page.evaluate(() => (window as any).__game.skipTo('attic'));
  await expect.poll(() => page.evaluate(() => (window as any).__game.state().opening), { timeout: 60_000 }).toBe(false);
  expect(await page.evaluate(() => (window as any).__game.fire().fallen)).toEqual(['envelope', 'album']);
  const open = await measure(page, [5.3, 4.55, 90 * deg, -0.15, 2.95]);
  console.log(`beszakadt padlás: 95% ${open.p95.toFixed(1)} ms, ${open.calls} hívás, ${open.triangles} háromszög`);
  rows.push(['beszakadt padlás', open]);
  for (const [name, r] of rows) {
    expect.soft(r.p95, name).toBeLessThan(BUDGET.frameMs);
    expect.soft(r.calls, name).toBeLessThanOrEqual(BUDGET.calls);
    expect.soft(r.triangles, name).toBeLessThanOrEqual(BUDGET.triangles);
  }
  expect(errors).toEqual([]);
});
