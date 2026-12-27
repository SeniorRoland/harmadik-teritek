import { GARDEN } from '../../src/config';
import { expect, test } from '../e2e/fixtures';
import { advance, begin, state } from '../e2e/helpers';
import { BUDGET } from '../e2e/views';

/** Lépés, a játékos helye, hová néz, és mire várunk előtte. A bejáratnál a játékosnak kell fogadnia, aki jön: addig ott áll. */
const SCENES = {
  konyha: ['marci', [7.2, 2.4], [5.55, 1.4, 2.6], `g.figure().phase === 'post'`],
  udvar: ['search', [3, 13], [-3, 1, 10.5], `g.figure().z > 10`],
  hokotro: ['gabor', [7, 19], [7.6, 1, 31], `g.gabor().plow === 'parked'`],
  kocsinal: ['gabor', [5.8, 28.4], [7.8, 1, 33], `g.gabor().plow === 'parked' && g.gabor().phase !== 'seated'`],
  tuz: ['gabor', [3.2, 7.6], [1.85, 1.4, 6.8], `g.gabor().phase === 'wait'`],
  lang: ['lamp', [2.5, 7.9], [GARDEN.at.x, 1.1, GARDEN.at.z], 'g.flame()'],
} as const;

test('képkockaidő a 2. fejezet jeleneteiben, közepes minőségen', async ({ page }) => {
  test.setTimeout(170_000);
  await begin(page, 'medium');
  for (const [name, [beat, at, to, until]] of Object.entries(SCENES)) {
    await page.evaluate(([b, x, z]) => { const g = (window as any).__game; g.skipTo(b); g.teleport(x, z, 0); }, [beat, ...at] as const);
    await expect.poll(async () => { await advance(page, 0.5); return ((await state(page)) as any).opening; }, { timeout: 40_000 }).toBe(false);
    const { mean, p95, p99 } = await page.evaluate(async ([[x, z], [tx, ty, tz], condition]) => {
      const g = (window as any).__game, met = new Function('g', `return ${condition}`) as (g: unknown) => boolean, yaw = Math.atan2(x - tx, z - tz);
      let waited = 0;
      for (; waited < 240 && !met(g); waited += 0.25) {
        const greets = /^(door|hello|toDoor)$/.test(g.gabor()?.phase ?? '') && z < 9;
        if (greets) g.teleport(7.4, 12, 0); else g.teleport(x, z, yaw);
        g.advance(0.25);
      }
      if (!met(g)) throw new Error(`nem jött el: ${condition}`);
      g.teleport(x, z, yaw);
      g.look(yaw, Math.atan2(ty - g.state().eyeY, Math.hypot(tx - x, tz - z)));
      const gl = document.querySelector<HTMLCanvasElement>('#view')!.getContext('webgl2')!, pixel = new Uint8Array(4), times: number[] = [];
      let last = 0;
      await new Promise<void>((done) => {
        const tick = () => {
          gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
          const now = performance.now();
          times.push(now - last);
          last = now;
          if (times.length < 330) requestAnimationFrame(tick); else done();
        };
        requestAnimationFrame(tick);
      });
      const t = times.slice(30).sort((a, b) => a - b);
      return { mean: t.reduce((a, b) => a + b) / t.length, p95: t[Math.floor(t.length * 0.95)]!, p99: t[Math.floor(t.length * 0.99)]! };
    }, [at, to, until] as const);
    await page.screenshot({ path: `test-results/perf/s-${name}.png` });
    console.log(`${name}: átlag ${mean.toFixed(1)} ms, 95% ${p95.toFixed(1)} ms, 99% ${p99.toFixed(1)} ms`);
    expect(p95, name).toBeLessThan(BUDGET.frameMs);
  }
});
