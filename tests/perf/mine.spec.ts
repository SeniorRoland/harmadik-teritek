import { GROUND } from '../../src/config';
import { mineRoad } from '../../src/world/mine/plan';
import { expect, type Page, test } from '../e2e/fixtures';
import { load, press, watchErrors } from '../e2e/helpers';
import { BUDGET } from '../e2e/views';

const L = GROUND.level, deg = Math.PI / 180;
/** Hová áll és hová néz a játékos: x, z, fordulás, dőlés, magasság. A legnehezebb a diszpécserszoba ablaka. */
const SCENES: Record<string, readonly number[]> = {
  'út': [187, mineRoad(187), -58 * deg, -0.05, L], kapu: [266, 3.6, -Math.PI / 2, 0, L], udvar: [275, 3, -110 * deg, 0, L], 'konténer felé': [294, 5, 140 * deg, 0, L],
  'folyosó': [288.55, -10.9, 0, -0.1, 0], 'folyosó fala': [288.25, -14.95, 0, -0.08, 0], 'lámpakamra': [285.6, -12.2, -100 * deg, -0.1, 0], 'ablak': [293.3, -12.2, Math.PI, -0.2, 3.3], 'ablak a szobával': [294.6, -15.9, 150 * deg, -0.14, 3.3], 'konténer': [287.6, 14, -65 * deg, -0.14, 0],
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

test('az üzem képkockaideje közepes minőségen', async ({ page }) => {
  test.setTimeout(120_000);
  const errors = watchErrors(page);
  await load(page, 'medium');
  await press(page, 'Új játék');
  await page.evaluate(() => (window as any).__game.skipTo('yard'));
  await expect.poll(() => page.evaluate(() => (window as any).__game.state().opening), { timeout: 60_000 }).toBe(false);
  const rows: [string, { p95: number; calls: number; triangles: number }][] = [];
  for (const [name, at] of Object.entries(SCENES)) {
    const r = await measure(page, at);
    console.log(`${name}: 95% ${r.p95.toFixed(1)} ms, ${r.calls} hívás, ${r.triangles} háromszög`);
    rows.push([name, r]);
  }
  for (const [name, r] of rows) {
    expect(r.p95, name).toBeLessThan(BUDGET.frameMs);
    expect(r.calls, name).toBeLessThanOrEqual(BUDGET.calls);
    expect(r.triangles, name).toBeLessThanOrEqual(BUDGET.triangles);
  }
  expect(errors).toEqual([]);
});

test('a kompresszorház, amíg a hókotró forgófénye végigsöpör rajta, közepes minőségen', async ({ page }) => {
  test.setTimeout(120_000);
  const errors = watchErrors(page);
  await load(page, 'medium');
  await press(page, 'Új játék');
  await page.evaluate(() => (window as any).__game.skipTo('signal'));
  await expect.poll(() => page.evaluate(() => (window as any).__game.state().opening), { timeout: 60_000 }).toBe(false);
  await page.evaluate(() => { const g = (window as any).__game; for (let i = 0; i < 200 && g.mine().plow.phase !== 'reversing'; i++) g.advance(0.2); });
  const r = await measure(page, [317.1, 2, -70 * deg, 0, 0]);
  console.log(`kompresszorház: 95% ${r.p95.toFixed(1)} ms, ${r.calls} hívás, ${r.triangles} háromszög`);
  expect(r.p95).toBeLessThan(BUDGET.frameMs);
  expect(r.calls).toBeLessThanOrEqual(BUDGET.calls);
  expect(r.triangles).toBeLessThanOrEqual(BUDGET.triangles);
  expect(errors).toEqual([]);
});

test('Gábor keresése az udvaron, közepes minőségen', async ({ page }) => {
  test.setTimeout(120_000);
  const errors = watchErrors(page);
  await load(page, 'medium');
  await press(page, 'Új játék');
  await page.evaluate(() => (window as any).__game.skipTo('chase'));
  await expect.poll(() => page.evaluate(() => (window as any).__game.state().opening), { timeout: 60_000 }).toBe(false);
  // A toronnyal szemben: a legtöbb tárgy, közel hozzá Gábor és a fénye.
  const { x, z } = await page.evaluate(() => (window as any).__game.mine().gabor), r = await measure(page, [x - 3, z + 5.5, -25 * deg, 0, L]);
  console.log(`keresés: 95% ${r.p95.toFixed(1)} ms, ${r.calls} hívás, ${r.triangles} háromszög`);
  expect(r.p95).toBeLessThan(BUDGET.frameMs);
  expect(r.calls).toBeLessThanOrEqual(BUDGET.calls);
  expect(r.triangles).toBeLessThanOrEqual(BUDGET.triangles);
  expect(errors).toEqual([]);
});
