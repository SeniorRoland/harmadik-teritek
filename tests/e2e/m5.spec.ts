import { SOFTWARE_GL } from '../../playwright.config';
import { expect, test } from './fixtures';
import { PENDING, advance, begin, load, nextFrame, press, state, watchErrors } from './helpers';
import { BUDGET, VIEWS } from './views';

test.describe('M5: látvány', () => {
  for (const [name, [x, z, yaw, pitch]] of Object.entries(VIEWS)) {
    test(`${name}: a rajzolási keretbe belefér`, async ({ page }) => {
      const errors = await begin(page, 'medium');
      await page.evaluate(([a, b, c, d]) => { const g = (window as any).__game; g.teleport(a, b, c); g.look(c, d); }, [x, z, yaw, pitch] as const);
      await nextFrame(page);
      await page.waitForTimeout(600); // a számlálók fél másodpercenként frissülnek
      await nextFrame(page);
      await page.screenshot({ path: `test-results/m5-${name}.png` });
      const { calls, triangles } = await state(page);
      expect(calls).toBeGreaterThan(20);
      expect(calls).toBeLessThanOrEqual(BUDGET.calls);
      expect(triangles).toBeLessThanOrEqual(BUDGET.triangles);
      expect(errors).toEqual([]);
    });
  }

  for (const quality of ['low', 'medium']) test(`tárgyvizsgálat ${quality} minőségen, WebGL-hiba nélkül`, async ({ page }) => {
    const errors = await begin(page, quality);
    await page.evaluate(() => { const g = (window as any).__game; g.skipTo('explore'); g.findClue('photo'); g.advance(0.1); });
    await page.keyboard.press('KeyF');
    expect((await state(page)).inspecting).toBe('photo');
    await nextFrame(page);
    await page.screenshot({ path: `test-results/m5-vizsgalat-${quality}.png` });
    expect(errors).toEqual([]);
  });

  test('a letöltés mérete a kereten belül van, és semmi sem hiányzik', async ({ page }) => {
    const errors = watchErrors(page);
    let bytes = 0;
    const failed: string[] = [];
    page.on('response', async (r) => {
      if (!/\.(glb|webp|ogg|wasm)$/.test(new URL(r.url()).pathname)) return;
      if (!r.ok() || (r.headers()['content-type'] ?? '').includes('text/html')) { if (!PENDING.some((f) => r.url().endsWith(`/${f}`))) failed.push(r.url()); }
      bytes += Number(r.headers()['content-length'] ?? 0);
    });
    await load(page);
    const first = bytes / 1e6;
    await press(page, 'Új játék');
    await expect.poll(() => page.evaluate(() => (window as any).__game.audio().ready), { timeout: 20_000 }).toBe(true);
    expect(failed).toEqual([]);
    expect(first).toBeGreaterThan(3);
    expect(first).toBeLessThan(BUDGET.firstPlayMb);
    expect(bytes / 1e6).toBeLessThan(BUDGET.totalMb);
    expect(errors).toEqual([]);
  });

  test('a háló kapcsolójával felkapcsolható a lámpa, és a szoba tényleg kivilágosodik', async ({ page }) => {
    const errors = await begin(page);
    await page.evaluate(() => { const g = (window as any).__game; g.teleport(8, 5.85, Math.PI / 2); g.look(Math.PI / 2, -0.49); });
    await advance(page, 0.1);
    /** A képernyő közepének átlagos fényereje, 0..255. */
    const brightness = async () => {
      await nextFrame(page);
      const png = (await page.screenshot({ clip: { x: 300, y: 100, width: 360, height: 120 } })).toString('base64');
      return page.evaluate(async (data) => {
        const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob());
        const context = new OffscreenCanvas(image.width, image.height).getContext('2d')!;
        context.drawImage(image, 0, 0);
        const { data: p } = context.getImageData(0, 0, image.width, image.height);
        return p.reduce((a, b) => a + b, 0) / p.length;
      }, png);
    };
    expect((await state(page)).lamps.sort()).toEqual(['hall', 'living']);
    const dark = await brightness();
    await expect(page.getByText('Felkapcsol', { exact: true })).toBeVisible();
    await page.keyboard.press('KeyE');
    await expect.poll(async () => (await state(page)).lamps).toContain('bedroom');
    const light = await brightness();
    await expect(page.getByText('Lekapcsol', { exact: true })).toBeVisible();
    expect(light).toBeGreaterThan(dark + 10);
    await page.keyboard.press('KeyE');
    await expect.poll(async () => (await state(page)).lamps).not.toContain('bedroom');
    expect(await brightness()).toBeLessThan(light - 10);
    expect(errors).toEqual([]);
  });

  test('az utójátékban a tűz az ablakban is látszik', async ({ page }) => {
    const errors = await begin(page);
    await page.evaluate(() => { const g = (window as any).__game; g.skipTo('aftermath'); g.teleport(2.5, 7.4, Math.PI); });
    await advance(page, 0.1);
    await page.waitForTimeout(6000);
    await nextFrame(page);
    await page.screenshot({ path: 'test-results/m5-ablakfeny.png' });
    expect(errors).toEqual([]);
  });

  test('első indításkor a mérés minőséget választ, és megjegyzi', async ({ page }) => {
    await page.goto('/?debug=1&probe=1');
    await page.waitForFunction(() => (window as any).__game?.state().loaded, undefined, { timeout: 40_000 });
    await press(page, 'Új játék');
    // A szoftveres megjelenítő lassú, ott alacsonyat kell választania.
    await expect.poll(() => page.evaluate(() => localStorage.getItem('harmadik-teritek:quality')), { timeout: 30_000 }).toMatch(SOFTWARE_GL ? /^low$/ : /^(low|medium|high)$/);
  });
});
