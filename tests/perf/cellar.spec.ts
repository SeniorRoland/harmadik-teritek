import { CELLAR, TUNNEL } from '../../src/config';
import { FLOOR_Y, tunnelAt, tunnelFloor } from '../../src/world/cellarPlan';
import { expect, test } from '../e2e/fixtures';
import { load, press, watchErrors } from '../e2e/helpers';
import { BUDGET } from '../e2e/views';

const inTunnel = (s: number): readonly number[] => { const at = tunnelAt(s); return [at.x, at.z, at.yaw, -0.1, tunnelFloor(s)]; };
/** Hová áll és hová néz a játékos: x, z, fordulás, dőlés, padlómagasság. */
const SCENES: Record<string, readonly number[]> = {
  'ajtó': [4, 0.9, 0, -0.4, 0], 'lépcsőről vissza': [4, CELLAR.stairs.from - CELLAR.stairs.run - 0.2, Math.PI, 0.5, -2.4],
  pince: [5.2, 1, 2.6, -0.1, FLOOR_Y], 'táró': inTunnel(3), 'fülke': [tunnelAt(TUNNEL.niche.s).x + 0.2, tunnelAt(TUNNEL.niche.s).z, Math.PI / 2, -0.2, tunnelFloor(TUNNEL.niche.s)], kanyar: inTunnel(9.5), 'rács': inTunnel(TUNNEL.length - 1),
};

test('a pince és a táró képkockaideje, és hogy a lemenetel nem akad, közepes minőségen', async ({ page }) => {
  test.setTimeout(120_000);
  const errors = watchErrors(page);
  await page.addInitScript(() => {
    const w = window as any, P = WebGL2RenderingContext.prototype as any, link = P.linkProgram;
    w.__links = 0;
    P.linkProgram = function (p: unknown) { w.__links++; return link.call(this, p); };
  });
  await load(page, 'medium');
  await press(page, 'Új játék');
  await page.evaluate(() => (window as any).__game.skipTo('open'));
  await expect.poll(() => page.evaluate(() => (window as any).__game.state().opening), { timeout: 60_000 }).toBe(false);
  await page.evaluate(() => { const g = (window as any).__game; g.teleport(4, 1.2, 0); g.look(0, -0.2); });
  const before = await page.evaluate(() => (window as any).__links);
  // Valós időben, folyamatosan: az ajtón át, le a lépcsőn, a pincén át a táróba.
  await page.keyboard.down('KeyW');
  const longest = await page.evaluate(async (points) => {
    const g = (window as any).__game;
    let last = performance.now(), worst = 0, next = 0;
    const from = last;
    await new Promise<void>((done, fail) => {
      const tick = () => {
        const now = performance.now(), s = g.state(), [x, z] = points[next]!;
        worst = Math.max(worst, now - last); last = now;
        g.look(Math.atan2(s.x - x!, s.z - z!), -0.2);
        if (Math.hypot(x! - s.x, z! - s.z) < 0.3 && ++next === points.length) return done();
        if (now - from > 45_000) return fail(new Error(`elakadt: ${s.x}; ${s.z}`));
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
    return worst;
  }, [[4, -3.72], [5.2, -3.72], [5.2, 1.2], [3.3, 2.6], [3.3, 4.6], ...[3, 7, 11].map((s) => { const p = tunnelAt(s); return [p.x, p.z]; })]);
  await page.keyboard.up('KeyW');
  const rows: [string, { p95: number; calls: number; triangles: number }][] = [];
  for (const [name, [x, z, yaw, pitch, y]] of Object.entries(SCENES)) {
    const r = await page.evaluate(async ([at, z, turn, tilt, floor]) => {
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
    console.log(`${name}: 95% ${r.p95.toFixed(1)} ms, ${r.calls} hívás, ${r.triangles} háromszög`);
    rows.push([name, r]);
  }
  const links = (await page.evaluate(() => (window as any).__links)) - before;
  console.log(`lemenetel: a leghosszabb kép ${longest.toFixed(0)} ms, új árnyaló: ${links}`);
  for (const [name, r] of rows) {
    expect(r.p95, name).toBeLessThan(BUDGET.frameMs);
    expect(r.calls, name).toBeLessThanOrEqual(BUDGET.calls);
    expect(r.triangles, name).toBeLessThanOrEqual(BUDGET.triangles);
  }
  expect(links).toBe(0);
  expect(longest).toBeLessThan(250);
  expect(errors).toEqual([]);
});
