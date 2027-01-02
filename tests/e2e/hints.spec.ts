import { thingTargets } from '../../src/world/propLayout';
import { expect, type Page, test } from './fixtures';
import { advance, load, nextFrame, PLAIN, press, state, watchErrors } from './helpers';

const shows = async (page: Page, name: string, words: readonly string[], not: readonly string[] = []) => {
  await advance(page, 0.1);
  const bar = page.locator('.keys');
  await expect(bar, name).toBeVisible();
  for (const w of words) await expect(bar, name).toContainText(w);
  for (const w of not) await expect(bar, name).not.toContainText(w);
  const box = (await bar.boundingBox())!, { width } = page.viewportSize()!;
  expect(box.x, `${name}: kilóg`).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width, `${name}: kilóg`).toBeLessThanOrEqual(width);
  // Egy sorban elfér, így nem takarja a feliratot.
  expect(box.height, `${name}: két soros`).toBeLessThan(34);
  await nextFrame(page);
  await page.screenshot({ path: `test-results/hints-${name}.png` });
};
const opened = (page: Page) => expect.poll(async () => { await advance(page, 0.5); return ((await state(page)) as any).opening; }, { timeout: 60_000 }).toBe(false);
const skip = async (page: Page, beat: string) => { await page.evaluate((b) => (window as any).__game.skipTo(b), beat); await opened(page); };
const at = (page: Page, x: number, z: number, y: number, [tx, ty, tz]: readonly [number, number, number]) => page.evaluate(([a, b, f, X, Y, Z]) => {
  const g = (window as any).__game;
  g.teleport(a, b, 0, f); g.advance(0.2);
  const s = g.state(); g.look(Math.atan2(s.x - X!, s.z - Z!), Math.atan2(Y! - s.eyeY, Math.hypot(X! - s.x, Z! - s.z))); g.advance(0.1);
}, [x, z, y, tx, ty, tz]);
const middle = (thing: string) => { const { box: b } = thingTargets().find((t) => t.thing === thing)!; return [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, (b.z0 + b.z1) / 2] as const; };

test('a gombsúgó mindig látszik, és követi a helyzetet: autó, séta, napló, fénykép', async ({ page }) => {
  test.setTimeout(120_000);
  const errors = watchErrors(page);
  await load(page, PLAIN);
  await expect(page.locator('.keys')).toBeHidden();
  await press(page, 'Új játék');
  await shows(page, '1-auto', ['Szünet', 'Nagyítás'], ['Napló', 'Mozgás']);
  await page.evaluate(() => { const g = (window as any).__game; g.skipTo('approach'); });
  await shows(page, '2-seta', ['Mozgás', 'Gyors séta', 'Guggolás', 'Nagyítás', 'Napló', 'Szünet'], ['Fénykép', 'Lekapcsol']);
  await page.evaluate(() => (window as any).__game.findClue('photo'));
  await shows(page, '3-fenykeppel', ['Fénykép']);
  await page.keyboard.press('KeyF');
  await shows(page, '4-vizsgalat', ['Vissza', 'Bal gomb', 'Forgatás', 'Görgő', 'Közelítés'], ['Mozgás', 'Napló', 'Nagyítás']);
  // A kézben tartott iraton a jobb gomb nem nagyít: közelebb a görgő hozza.
  const fov = () => page.evaluate(() => (window as any).__game.fov()), held = await fov();
  await page.mouse.down({ button: 'right' });
  await advance(page, 1);
  expect(await fov()).toBe(held);
  await page.mouse.up({ button: 'right' });
  await page.keyboard.press('KeyE');
  await advance(page, 0.5);
  await page.keyboard.press('Tab');
  await shows(page, '5-naplo', ['Tab', 'Vissza', 'Szünet'], ['Mozgás']);
  await page.keyboard.press('Tab');
  await shows(page, '6-ujra', ['Mozgás']);
  expect(errors).toEqual([]);
});

test('a gombsúgó a 2. fejezetben: köszöntés, megszólítás, beszélgetés', async ({ page }) => {
  test.setTimeout(120_000);
  const errors = watchErrors(page), bar = page.locator('.keys');
  await load(page, PLAIN);
  await press(page, 'Új játék');
  await skip(page, 'marci');
  await page.evaluate(() => (window as any).__game.teleport(5.6, 6, 0));
  // A köszöntés közben szabadon járhat, a mondatok maguktól követik egymást.
  await shows(page, '7-koszontes', ['Mozgás'], ['Tovább']);
  await advance(page, 25);
  await page.evaluate(() => (window as any).__game.teleport(7, 2, 3.1));
  await expect.poll(() => page.evaluate(() => { const g = (window as any).__game; for (let i = 0; i < 40 && g.figure().phase !== 'post'; i++) g.advance(0.25); return g.figure().phase; }), { timeout: 30_000 }).toBe('post');
  await advance(page, 8);
  const him = await page.evaluate(() => (window as any).__game.figure());
  await at(page, 7.2, 2.4, 0, [him.x, 1.55, him.z]);
  await shows(page, '7-megszolit', ['Beszél', 'Mozgás']);
  await page.keyboard.press('KeyE');
  await advance(page, 0.2);
  await expect.poll(async () => { await advance(page, 0.5); return bar.textContent(); }, { timeout: 60_000, intervals: [10] }).toContain('Választás');
  await shows(page, '8-valaszt', ['Léptetés', 'Kiválaszt', 'Otthagyja'], ['Mozgás']);
  await page.keyboard.press('Digit1');
  await advance(page, 0.5);
  await shows(page, '9-valasz', ['Tovább'], ['Választás']);
  expect(errors).toEqual([]);
});

test('a gombsúgó a padláson: telefon, számzár, napló', async ({ page }) => {
  test.setTimeout(120_000);
  const errors = watchErrors(page);
  await load(page, PLAIN);
  await press(page, 'Új játék');
  await page.evaluate(() => (window as any).__game.findClue('photo'));
  await skip(page, 'attic');
  await shows(page, 'a-padlas', ['Mozgás', 'Lekapcsol', 'Napló']);
  const box = middle('box'), up = await page.evaluate(() => { const s = (window as any).__game.state(); return s.eyeY - 1.7; });
  await at(page, 0.5, 5.4, up, box);
  await shows(page, 'b-ladika', ['E', 'Megnéz']);
  await page.keyboard.press('KeyE');
  await advance(page, 1.5);
  await shows(page, 'c-szamzar', ['Tárcsa', 'Forgatás', 'Lekapcsol', 'Vissza', 'Szünet'], ['Mozgás']);
  await page.keyboard.press('KeyE');
  await advance(page, 1.5);
  await skip(page, 'diary');
  await at(page, 0.5, 5.4, up, middle('diary'));
  await page.keyboard.press('KeyE');
  await advance(page, 1.5);
  await shows(page, 'd-csukott', ['Kinyit', 'Vissza']);
  await page.keyboard.press('KeyE');
  await advance(page, 1);
  await shows(page, 'e-papa-naploja', ['Mutató', 'Kiválaszt', 'Lapozás', 'Tab', 'Szünet'], ['Mozgás']);
  expect(errors).toEqual([]);
});
