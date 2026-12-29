import { LADDER } from '../../src/config';
import { expect, test } from '../e2e/fixtures';
import { advance, load, press, watchErrors } from '../e2e/helpers';
import { BUDGET } from '../e2e/views';

/** Hová áll és hová néz a játékos a padláson, bekapcsolt telefonnal. */
const SCENES = { nyugat: [10.8, 4.5, Math.PI / 2, -0.05], kelet: [2.6, 4.5, -Math.PI / 2, -0.05], doboz: [0.5, 5.4, Math.PI, -0.9], 'nyílás': [5.2, 4.6, -1.35, -0.95] } as const;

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
  await page.evaluate(() => { const g = (window as any).__game; g.findClue('letter'); g.findClue('hearing'); });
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
      g.teleport(at, z, turn, true);
      g.look(turn, tilt);
      const gl = document.querySelector<HTMLCanvasElement>('#view')!.getContext('webgl2')!, pixel = new Uint8Array(4), times: number[] = [];
      let last = 0;
      await new Promise<void>((done) => {
        const tick = () => { gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel); const now = performance.now(); times.push(now - last); last = now; if (times.length < 330) requestAnimationFrame(tick); else done(); };
        requestAnimationFrame(tick);
      });
      const { calls, triangles } = g.state();
      return { p95: times.slice(30).sort((a, b) => a - b)[Math.floor((times.length - 30) * 0.95)]!, calls, triangles };
    }, [x, z, yaw, pitch] as const);
    console.log(`${name}: 95% ${r.p95.toFixed(1)} ms, ${r.calls} hívás, ${r.triangles} háromszög`);
    expect(r.p95, name).toBeLessThan(BUDGET.frameMs);
    expect(r.calls, name).toBeLessThanOrEqual(BUDGET.calls);
  }
  expect(links).toBe(0);
  expect(longest).toBeLessThan(250);
  expect(errors).toEqual([]);
});

test('az álarcos a padlásról nézve: a fény a deszkák közt, és ahogy benéz, közepes minőségen', async ({ page }) => {
  test.setTimeout(120_000);
  const errors = watchErrors(page), hunt = () => page.evaluate(() => (window as any).__game.hunt());
  await page.addInitScript(() => {
    const w = window as any, P = WebGL2RenderingContext.prototype as any, link = P.linkProgram;
    w.__links = 0;
    // Csak az új forrást számolja: a már lefordítottat a meghajtó készen adja, az nem akaszt.
    const known = new Set<string>();
    P.linkProgram = function (p: any) { const source = this.getAttachedShaders(p).map((x: any) => this.getShaderSource(x)).join(''); if (!known.has(source)) w.__links++; known.add(source); return link.call(this, p); };
  });
  await load(page, 'medium');
  await press(page, 'Új játék');
  await page.evaluate(() => (window as any).__game.skipTo('intruder'));
  await expect.poll(() => page.evaluate(() => (window as any).__game.state().opening), { timeout: 60_000 }).toBe(false);
  await page.evaluate(() => { const g = (window as any).__game; g.teleport(3.2, 4.6, -1.4, true); g.look(-1.4, -0.3); });
  const before = await page.evaluate(() => (window as any).__links);
  const measure = (frames: number) => page.evaluate(async (frames) => {
    const gl = document.querySelector<HTMLCanvasElement>('#view')!.getContext('webgl2')!, pixel = new Uint8Array(4), times: number[] = [], calls: number[] = [];
    let last = performance.now();
    await new Promise<void>((done) => {
      const tick = () => { gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel); const now = performance.now(); times.push(now - last); calls.push((window as any).__game.state().calls); last = now; if (times.length < frames && (times.length % 30 || (window as any).__game.hunt().climb < 1)) requestAnimationFrame(tick); else done(); };
      requestAnimationFrame(tick);
    });
    const sorted = [...times].sort((a, b) => a - b);
    return { p95: sorted[Math.floor(sorted.length * 0.95)]!, longest: sorted.at(-1)!, calls: Math.max(...calls) };
  }, frames);
  // Előbb kiolvasás nélkül: a nyitó képek után sem akad. Az első `readPixels` a videókártya sorban álló munkáját is megvárja, az nem a játék ideje.
  const settle = () => page.evaluate(async () => {
    let last = performance.now(), worst = 0, n = 0;
    await new Promise<void>((done) => { const tick = () => { const now = performance.now(); worst = Math.max(worst, now - last); last = now; if (++n < 60) requestAnimationFrame(tick); else done(); }; requestAnimationFrame(tick); });
    const gl = document.querySelector<HTMLCanvasElement>('#view')!.getContext('webgl2')!;
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    return worst;
  });
  const first = await settle();
  console.log(`kezdés: leghosszabb ${first.toFixed(0)} ms`);
  expect(first).toBeLessThan(250);
  // Valós időben, a kulcs hangjától, amíg a fény a nyílás alá ér: a megjelenése sem akadhat.
  const streak = await measure(840);
  // A létra aljától, valós időben, amíg fent körbe nem néz.
  await expect.poll(async () => { await advance(page, 0.1); return (await hunt()).state; }, { timeout: 60_000, intervals: [10] }).toBe('peek');
  await settle();
  const peek = await measure(3000);
  expect((await hunt()).climb).toBeGreaterThan(0);
  const links = (await page.evaluate(() => (window as any).__links)) - before;
  for (const [name, r] of Object.entries({ streak, peek })) {
    console.log(`${name}: 95% ${r.p95.toFixed(1)} ms, leghosszabb ${r.longest.toFixed(0)} ms, ${r.calls} hívás`);
    expect(r.p95, name).toBeLessThan(BUDGET.frameMs);
        expect(r.longest, name).toBeLessThan(250);
    expect(r.calls, name).toBeLessThanOrEqual(BUDGET.calls);
  }
  console.log(`új árnyaló: ${links}`);
  expect(links).toBe(0);
  expect(errors).toEqual([]);
});
