import { expect, test } from './fixtures';

test('M0: a jelenet elindul, lehet nézelődni, és nincs hiba', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => {
    // A szoftveres megjelenítő teljesítményjelzése nem a játék hibája.
    if (['error', 'warning'].includes(m.type()) && !m.text().includes('GL Driver Message')) errors.push(m.text());
  });
  await page.goto('/?debug=1');
  await page.waitForFunction(() => (window as any).__game?.state().frames > 3, undefined, { timeout: 40_000 });
  await page.screenshot({ path: 'test-results/m0-start.png' });

  await page.getByRole('button', { name: 'Új játék' }).click();
  await expect.poll(() => page.evaluate(() => (window as any).__game.state().paused)).toBe(false);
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
