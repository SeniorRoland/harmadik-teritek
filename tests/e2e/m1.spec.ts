import { expect, type Page, test } from './fixtures';

interface State { frames: number; paused: boolean; x: number; z: number; eyeY: number; doors: Record<string, number> }
const state = (page: Page) => page.evaluate(() => (window as any).__game.state() as State);

async function begin(page: Page): Promise<string[]> {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => {
    if (['error', 'warning'].includes(m.type()) && !m.text().includes('GL Driver Message')) errors.push(m.text());
  });
  await page.goto('/?debug=1');
  await page.waitForFunction(() => (window as any).__game?.state().frames > 3, undefined, { timeout: 40_000 });
  await page.getByRole('button', { name: 'Új játék' }).click();
  await expect.poll(async () => (await state(page)).paused).toBe(false);
  return errors;
}

const NORTH = 0, WEST = Math.PI / 2, EAST = -Math.PI / 2;

test.describe('M1: bejárható ház', () => {
  const controls = (page: Page) => {
    /** Lenyomott W-vel a pontig megy, menet közben a cél felé fordulva. */
    const walk = async (x: number, z: number) => {
      await page.keyboard.down('KeyW');
      await page.evaluate(([tx, tz]) => new Promise<void>((done, fail) => {
        const g = (window as any).__game;
        const until = performance.now() + 25_000;
        const tick = () => {
          const s = g.state();
          const dx = tx! - s.x, dz = tz! - s.z;
          if (Math.hypot(dx, dz) < 0.25) return done();
          if (performance.now() > until) return fail(new Error(`Nem ért ide: ${tx}, ${tz}; itt áll: ${s.x}, ${s.z}`));
          g.look(Math.atan2(-dx, -dz), 0);
          requestAnimationFrame(tick);
        };
        tick();
      }), [x, z]);
      await page.keyboard.up('KeyW');
    };
    const open = async (id: string, yaw: number) => {
      await page.evaluate((a) => (window as any).__game.look(a, 0), yaw);
      await expect(page.locator('.crosshair')).toHaveClass(/target/);
      await expect(page.locator('.crosshair')).toContainText('Kinyit');
      await page.keyboard.press('KeyE');
      await expect.poll(async () => (await state(page)).doors[id], { timeout: 15_000 }).toBeCloseTo(Math.PI / 2);
    };
    return { walk, open };
  };

  test('valódi billentyűkkel: kapu, bejárat, nappali', async ({ page }) => {
    const errors = await begin(page);
    const { walk, open } = controls(page);
    const start = await state(page);
    expect([start.x, start.z]).toEqual([6, 28.5]);
    await page.keyboard.down('ShiftLeft');
    await walk(6, 24); // át a kapun
    await page.keyboard.up('ShiftLeft');
    await page.evaluate(() => (window as any).__game.teleport(6, 10.3, 0));
    await open('front', NORTH); await walk(6, 6.5);
    await expect.poll(async () => (await state(page)).doors['front'], { timeout: 15_000 }).toBe(0);
    await open('hall-living', WEST); await walk(3.5, 6.5);
    expect(errors).toEqual([]);
  });

  test('valódi billentyűkkel: háló, konyha, kamra', async ({ page }) => {
    const errors = await begin(page);
    const { walk, open } = controls(page);
    await page.evaluate(() => (window as any).__game.teleport(6, 6.5, 0));
    await open('hall-bedroom', EAST); await walk(8.5, 6.5); await walk(6, 6.5); await walk(6, 5.4);
    await open('hall-kitchen', NORTH); await walk(6.4, 1.5);
    await open('kitchen-pantry', WEST); await walk(4, 1.5);
    expect(errors).toEqual([]);
  });

  test('szünetben nem mozog, zárt ajtó nem nyílik, guggolni lehet', async ({ page }) => {
    const errors = await begin(page);
    await page.evaluate(() => (window as any).__game.teleport(7, 1.2, 0));
    await page.waitForTimeout(300);
    await page.keyboard.press('KeyE');
    await page.keyboard.down('KeyC');
    await expect.poll(async () => (await state(page)).eyeY, { timeout: 10_000 }).toBeLessThan(1.1);
    expect((await state(page)).doors['back']).toBe(0);
    await page.keyboard.down('KeyW');
    await page.evaluate(() => document.exitPointerLock());
    await expect.poll(async () => (await state(page)).paused).toBe(true);
    const a = await state(page);
    await page.waitForTimeout(700);
    const b = await state(page);
    expect([b.x, b.z]).toEqual([a.x, a.z]);
    expect(errors).toEqual([]);
  });

  test('a nyitott ajtóra célozva „Becsuk” látszik, és az ajtó becsukható', async ({ page }) => {
    const errors = await begin(page);
    const { open } = controls(page);
    await page.evaluate(() => (window as any).__game.teleport(6, 5.4, 0));
    await open('hall-kitchen', NORTH);
    // A kitárt lap az x = 5,57 síkban áll, a konyha felől nézve.
    await page.evaluate((yaw) => (window as any).__game.teleport(6.6, 3.5, yaw), WEST);
    await expect(page.locator('.crosshair')).toContainText('Becsuk');
    await page.screenshot({ path: 'test-results/m1-becsuk.png' });
    await page.keyboard.press('KeyE');
    await expect.poll(async () => (await state(page)).doors['hall-kitchen'], { timeout: 15_000 }).toBe(0);
    expect(errors).toEqual([]);
  });

  test('képernyőkép a fő nézetekből', async ({ page }) => {
    const errors = await begin(page);
    const views = [
      ['kapu', 6, 28.5, 0], ['bejarat', 6, 12, 0], ['etkezo', 4.3, 8.3, 0.5], ['konyha', 8.4, 3.4, 0.7],
      ['kamra', 4.4, 2.4, 0.2], ['ablak', 2.5, 7, Math.PI], ['eloszoba', 6, 8.3, 0], ['halo', 7.6, 4.6, Math.PI + 0.9],
      ['celzas', 6, 5.4, 0],
    ] as const;
    for (const [name, x, z, yaw] of views) {
      const { frames } = await state(page);
      await page.evaluate(([a, b, c]) => (window as any).__game.teleport(a, b, c), [x, z, yaw]);
      await expect.poll(async () => (await state(page)).frames).toBeGreaterThan(frames + 2);
      await page.screenshot({ path: `test-results/m1-${name}.png` });
    }
    expect(errors).toEqual([]);
  });
});
