import { ATTIC, CHAPTER3, EVICTION, FALLEN_CHAIR, HIDING, LADDER } from '../../src/config';
import { TEXTS3 } from '../../src/story/chapter3/texts.hu';
import { expect, type Page, test } from './fixtures';
import { advance, load, PLAIN, press, state, watchErrors } from './helpers';

const now = (page: Page) => state(page) as Promise<any>;
const hunt = (page: Page) => page.evaluate(() => (window as any).__game.hunt());
const opened = (page: Page) => expect.poll(async () => { await advance(page, 0.2); return (await now(page)).opening; }, { timeout: 60_000 }).toBe(false);
const stand = (page: Page, x: number, z: number, yaw: number, pitch: number, up = false) => page.evaluate(([a, b, c, d, e]) => { const g = (window as any).__game; g.teleport(a, b, c, e); g.look(c, d); g.advance(0.2); }, [x, z, yaw, pitch, up] as const);
const use = async (page: Page, word: string) => { await expect(page.locator('.crosshair')).toContainText(word); await page.keyboard.press('KeyE'); await advance(page, 0.1); };
const until = (page: Page, done: () => Promise<boolean>, step = 1) => expect.poll(async () => { await advance(page, step); return done(); }, { timeout: 60_000, intervals: [10] }).toBe(true);
const beat = async (page: Page) => (await now(page)).beat as string;
const saved = (page: Page) => page.evaluate(() => JSON.stringify(localStorage)) as Promise<string>;
const south = Math.PI;

/** Elolvasott naplóval, a padláson; a látogatás a szokásos várakozás után, mentéssel kezdődik. */
async function begin(page: Page): Promise<string[]> {
  const errors = watchErrors(page);
  await load(page, PLAIN);
  await press(page, 'Új játék');
  await page.evaluate(() => { const g = (window as any).__game; g.skipTo('intruder'); g.skipTo('diary'); });
  await opened(page);
  return errors;
}

test('M15: aki a padláson meghúzza magát, azt nem találja meg; utána a szék, a nyitott pinceajtó és a cím', async ({ page }) => {
  test.setTimeout(150_000);
  const errors = await begin(page);
  await stand(page, 0.6, 5.5, south, 0, true);
  await page.keyboard.press('KeyQ');
  await page.keyboard.down('KeyC');
  await until(page, async () => (await beat(page)) === 'intruder', 0.5);
  await advance(page, CHAPTER3.visit.key + 0.3);
  await expect(page.getByText(TEXTS3['intruder.key']!)).toBeVisible();
  await until(page, async () => (await hunt(page)).climb === 1, 0.5);
  expect(await beat(page)).toBe('hunt');
  await until(page, async () => (await hunt(page)).climb === 0, 0.5);
  expect((await hunt(page)).alarmed).toBe(false);
  // A körbejárás közben nincs mentés: aki kilép, a kulcs hangjától folytatja.
  expect(await saved(page)).toContain('\\"beat\\":\\"intruder\\"');
  await until(page, async () => (await beat(page)) === 'open', 5);
  expect(await saved(page)).toContain('\\"beat\\":\\"open\\"');
  expect(await now(page)).toMatchObject({ lamps: ['pantry'] });
  expect((await now(page)).doors.cellar).toBeGreaterThan(1.5);
  await page.keyboard.up('KeyC');

  await stand(page, LADDER.top.x, LADDER.top.z, -Math.PI / 2, -1, true);
  await use(page, TEXTS3['action.climbDown']!);
  await advance(page, LADDER.climb.time + 0.2);
  const chair = FALLEN_CHAIR.slide[3];
  await stand(page, chair.x, chair.z + 1, 0, -0.75);
  await use(page, 'Megnéz');
  expect((await now(page)).clues).toContain('chairUp');

  // Folytatáskor is nyitva áll a pinceajtó, és ott ér véget a fejezet.
  await load(page, PLAIN);
  await press(page, 'Folytatás');
  await opened(page);
  expect(await now(page)).toMatchObject({ beat: 'open', chapter: 3 });
  expect(await hunt(page)).toMatchObject({ chair: true, present: false });
  await stand(page, 4.3, 2.4, 0, 0);
  await expect(page.getByText(TEXTS3['open.door']!)).toBeVisible();
  await page.evaluate(() => (window as any).__game.teleport(4, 0.9, 0));
  await until(page, async () => (await beat(page)) === 'end', 0.5);
  await advance(page, CHAPTER3.end.title + 0.3);
  await expect(page.getByText(TEXTS3['title.chapter3']!)).toBeVisible();
  await Promise.all([page.waitForEvent('load'), page.evaluate((s) => (window as any).__game.advance(s), CHAPTER3.end.leave).catch(() => undefined)]);
  await page.waitForFunction(() => (window as any).__game?.state().loaded, undefined, { timeout: 60_000 });
  await expect(page.getByRole('button', { name: TEXTS3['menu.chapter3']! })).toBeVisible();
  expect(errors).toEqual([]);
});

test('M15: a szekrényben bújva is lemegy; betöltés után a kulcs hangjától kezdődik újra', async ({ page }) => {
  test.setTimeout(150_000);
  const errors = await begin(page);
  await stand(page, HIDING.outside.x, HIDING.outside.z, 0, -0.1);
  await until(page, async () => (await beat(page)) === 'hunt');
  await load(page, PLAIN);
  await press(page, 'Folytatás');
  await opened(page);
  expect(await beat(page)).toBe('intruder');
  expect(await hunt(page)).toMatchObject({ present: false, chair: false });
  await stand(page, HIDING.outside.x, HIDING.outside.z, 0, -0.1);
  await use(page, TEXTS3['action.hide']!);
  await advance(page, 1);
  expect((await hunt(page)).hiding).toBe(true);
  await until(page, async () => (await beat(page)) === 'open', 5);
  expect(await hunt(page)).toMatchObject({ hiding: true, present: false, chair: true });
  await page.keyboard.press('KeyE');
  await advance(page, 1);
  expect((await hunt(page)).hiding).toBe(false);
  expect(errors).toEqual([]);
});

test('M15: akit utolér, azt kiteszi, aztán visszanyitja a zárat; és kintről is továbbmegy', async ({ page }) => {
  test.setTimeout(150_000);
  const errors = await begin(page);
  await stand(page, 6, 8.5, south, -0.1);
  await until(page, async () => (await beat(page)) === 'intruder', 0.5);
  // A bejáratot belülről Dani maga is kinyithatja.
  await use(page, 'Kinyit');
  await advance(page, 1);
  expect((await now(page)).doors.front).toBeGreaterThan(1);
  await expect(page.getByText(TEXTS3['intruder.locked']!)).toBeVisible();
  await stand(page, 6, 7.4, 0, 0);
  await until(page, async () => (await hunt(page)).evicting, 0.5);
  await advance(page, EVICTION.out + EVICTION.dark + 1.5);
  expect((await now(page)).z).toBeGreaterThan(9);
  await stand(page, 6, 10.4, 0, -0.1);
  await page.keyboard.press('KeyE');
  await advance(page, 0.5);
  expect((await now(page)).doors.front).toBeLessThan(0.1);
  await advance(page, EVICTION.locked);
  await until(page, async () => (await beat(page)) === 'open', 3);
  await stand(page, 6, 10.4, 0, -0.1);
  await use(page, 'Kinyit');
  await advance(page, 1.5);
  expect((await now(page)).doors.front).toBeGreaterThan(1);
  expect((await hunt(page)).chair).toBe(true);
  expect(errors).toEqual([]);
});
