import { expect, test } from '../e2e/fixtures';
import { advance, press, watchErrors } from '../e2e/helpers';
import { BUDGET } from '../e2e/views';

/** A két mozgó, árnyékos lámpával a ház túllépi a 400 hívásos keretet; ennél több viszont ne legyen. */
const CEILING = { calls: 600, triangles: 1_600_000 } as const;

/** Az álarcos alak a házban, bekapcsolt telefonnal: hová áll a játékos, hová néz, és hol van az alak. */
const SCENES = {
  eloszoba: { me: [6, 8.3], yaw: 0, him: [6, 4.7, 0] },
  nappali: { me: [1.2, 7.6], yaw: -1.2, him: [4.3, 6.5, -1.6] },
  konyha: { me: [7.5, 3], yaw: 1.2, him: [5.6, 2.4, 1.3] },
} as const;

test('képkockaidő és rajzolási hívások, amíg az alak a házban jár, közepes minőségen', async ({ page }) => {
  test.setTimeout(120_000);
  const errors = watchErrors(page);
  await page.goto('/?debug=1&quality=medium&proba=alarcos');
  await page.waitForFunction(() => (window as any).__game?.state().loaded, undefined, { timeout: 60_000 });
  await press(page, 'Új játék');
  await expect.poll(async () => { await advance(page, 0.2); return page.evaluate(() => (window as any).__game.state().opening); }, { timeout: 40_000 }).toBe(false);
  await page.keyboard.press('KeyQ');
  await expect.poll(async () => { await advance(page, 1); return page.evaluate(() => (window as any).__game.hunt().present); }, { timeout: 40_000 }).toBe(true);
  for (const [name, { me, yaw, him }] of Object.entries(SCENES)) {
    const r = await page.evaluate(async ([[x, z], turn, at]) => {
      const g = (window as any).__game;
      g.teleport(x, z, turn);
      g.look(turn, -0.05);
      g.putIntruder(...at);
      const gl = document.querySelector<HTMLCanvasElement>('#view')!.getContext('webgl2')!, pixel = new Uint8Array(4), times: number[] = [], calls: number[] = [], triangles: number[] = [];
      let last = 0;
      await new Promise<void>((done) => {
        const tick = () => {
          gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
          const now = performance.now(), s = g.state();
          times.push(now - last); calls.push(s.calls); triangles.push(s.triangles);
          last = now;
          if (times.length < 330) requestAnimationFrame(tick); else done();
        };
        requestAnimationFrame(tick);
      });
      const at95 = (v: number[]) => v.slice(30).sort((a, b) => a - b)[Math.floor((v.length - 30) * 0.95)]!;
      return { p95: at95(times), calls: at95(calls), triangles: at95(triangles), state: g.hunt().state };
    }, [me, yaw, him] as const);
    console.log(`${name} (${r.state}): 95% ${r.p95.toFixed(1)} ms, ${r.calls} hívás, ${r.triangles} háromszög`);
    expect.soft(r.p95, name).toBeLessThan(BUDGET.frameMs);
    expect.soft(r.calls, name).toBeLessThanOrEqual(CEILING.calls);
    expect.soft(r.triangles, name).toBeLessThanOrEqual(CEILING.triangles);
  }
  expect(errors).toEqual([]);
});
