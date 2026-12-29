import { expect, test } from './fixtures';
import { advance, press, watchErrors } from './helpers';

test('M13: az álarcos próbája: jön, a szekrényből látszik, közelről kitesz', async ({ page }) => {
  test.setTimeout(120_000);
  const errors = watchErrors(page), hunt = () => page.evaluate(() => (window as any).__game.hunt());
  await page.goto('/?debug=1&quality=low&proba=alarcos');
  await page.waitForFunction(() => (window as any).__game?.state().loaded, undefined, { timeout: 60_000 });
  await press(page, 'Új játék');
  await expect.poll(async () => { await advance(page, 0.2); return page.evaluate(() => (window as any).__game.state().opening); }, { timeout: 40_000 }).toBe(false);
  await expect.poll(async () => { await advance(page, 1); return (await hunt()).present; }, { timeout: 40_000 }).toBe(true);

  await page.keyboard.press('KeyQ');
  expect((await hunt()).phone).toBe(true);
  await page.keyboard.press('KeyQ');
  expect((await hunt()).phone).toBe(false);

  // Meglátja, elbújik előle: az alak a szekrény elé áll, és nem húzza ki.
  await page.evaluate(() => { const g = (window as any).__game; g.putIntruder(8.3, 6.2, 2.4); g.teleport(8.9, 5.3, 0); g.look(0, -0.1); });
  await advance(page, 0.8);
  expect((await hunt()).state).toBe('herd');
  await expect(page.locator('.crosshair').getByText('Elbújik')).toBeVisible();
  await page.keyboard.press('KeyE');
  await advance(page, 5);
  const near = await hunt();
  expect(near).toMatchObject({ hiding: true, state: 'guard', raise: true, evicting: false });
  expect(Math.hypot(near.x - 8.9, near.z - 5.2)).toBeLessThan(0.5);
  await expect(page.locator('.crosshair').getByText('Kijön')).toBeVisible();
  await advance(page, 12);
  expect(await hunt()).toMatchObject({ hiding: true, state: 'walk', evicting: false });
  await page.keyboard.press('KeyE');
  await advance(page, 1);
  expect((await hunt()).hiding).toBe(false);

  // Aki az útjában marad, a ház előtt találja magát, és tíz másodpercig nem jut vissza.
  await page.evaluate(() => { const g = (window as any).__game; g.teleport(6, 7.4, 0); g.putIntruder(6, 6.2, 0); });
  await expect.poll(async () => { await advance(page, 0.2); return (await hunt()).evicting; }, { timeout: 20_000 }).toBe(true);
  await advance(page, 4);
  expect(await page.evaluate(() => (window as any).__game.state().z)).toBeGreaterThan(9);
  await advance(page, 11);
  expect((await hunt()).evicting).toBe(false);
  expect(errors).toEqual([]);
});
