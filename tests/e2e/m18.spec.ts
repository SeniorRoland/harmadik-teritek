import { COAL_PRINTS, INSPECT, LADDER, ZOOM } from '../../src/config';
import { TEXTS3 } from '../../src/story/chapter3/texts.hu';
import { expect, type Page, test } from './fixtures';
import { advance, load, PLAIN, press, state, watchErrors } from './helpers';

const now = (page: Page) => state(page) as Promise<any>;
const loft = (page: Page) => page.evaluate(() => (window as any).__game.loft());
const stand = async (page: Page, x: number, z: number, yaw: number, pitch: number) => {
  await page.evaluate(([a, b, c, d]) => { const g = (window as any).__game; g.teleport(a, b, c); g.look(c, d); }, [x, z, yaw, pitch] as const);
  await advance(page, 0.2);
};
const aim = (page: Page) => page.locator('.crosshair');
const use = async (page: Page, word: string) => { await expect(aim(page)).toContainText(word); await page.keyboard.press('KeyE'); await advance(page, 0.1); };
const quiet = (page: Page) => expect.poll(async () => { await advance(page, 1); return page.locator('.subtitle').textContent(); }, { timeout: 30_000, intervals: [10] }).toBe('');
const skip = async (page: Page, beat: string) => {
  await page.evaluate((b) => (window as any).__game.skipTo(b), beat);
  await expect.poll(async () => { await advance(page, 0.2); return (await now(page)).opening; }, { timeout: 60_000 }).toBe(false);
};
const first = (id: string) => TEXTS3[id]!.split('\n')[0]!.slice(0, 18);

test('M18: két lelet után húzható le a létra; a levél és a lelet kézbe vehető, a naptár a falon nézhető', async ({ page }) => {
  test.setTimeout(150_000);
  const errors = watchErrors(page);
  await load(page, PLAIN);
  await press(page, 'Új játék');
  await skip(page, 'papers');
  await advance(page, 4);
  await quiet(page);

  // A zsinór megnézhető, de a létra még fent marad.
  await stand(page, 6, 6.8, 0, 0.55);
  await use(page, TEXTS3['action.ladder']!);
  await expect(page.locator('.subtitle')).toContainText(first('papers.notYet'));
  await quiet(page);
  await advance(page, LADDER.drop + LADDER.slide);
  expect((await loft(page)).ladder).toBe(false);

  // A levelet végigolvassa; a lelet korai letétele is számít.
  await stand(page, 3.9, 3.85, -1.45, -0.75);
  await use(page, 'Megnéz');
  expect((await loft(page)).holding).toBe('letter');
  await advance(page, INSPECT.paperTime + 1);
  expect((await now(page)).clues).toContain('letter');
  await page.keyboard.press('KeyE');
  await quiet(page);
  expect((await loft(page)).holding).toBeUndefined();
  await stand(page, 10.4, 5.1, 0, -0.95);
  await use(page, 'Megnéz');
  expect((await loft(page)).holding).toBe('hearing');
  await advance(page, 1);
  expect((await now(page)).clues).not.toContain('hearing');
  await page.keyboard.press('KeyE');
  await advance(page, 0.2);
  expect((await now(page)).clues).toContain('hearing');
  await quiet(page);

  // A kimaradt lelet később is megvan.
  await stand(page, 6, 6.8, 0, 0.55);
  await use(page, TEXTS3['action.ladder']!);
  await advance(page, LADDER.drop + LADDER.slide + 0.2);
  expect((await loft(page)).ladder).toBe(true);
  await stand(page, 6, 2.86, Math.PI / 2, -0.12);
  await use(page, 'Megnéz');
  await expect(page.locator('.subtitle')).toContainText(first('clue.calendar.say'));
  expect((await now(page)).clues).toContain('calendar');
  await quiet(page);
  await expect(aim(page)).not.toContainText('Megnéz');
  expect(errors).toEqual([]);
});

test('jobb egérgombbal nagyítható a kép, és közben a nézelődés lassabb', async ({ page }) => {
  const errors = watchErrors(page), fov = () => page.evaluate(() => (window as any).__game.fov()), turn = async () => {
    const before = (await now(page)).yaw;
    await page.evaluate(() => dispatchEvent(new MouseEvent('mousemove', { movementX: 100, movementY: 0 })));
    return Math.abs((await now(page)).yaw - before);
  };
  await load(page, PLAIN);
  await press(page, 'Új játék');
  await skip(page, 'papers');
  const wide = await fov(), fast = await turn();
  await page.mouse.down({ button: 'right' });
  await advance(page, 1);
  const tan = (deg: number) => Math.tan((deg * Math.PI) / 360);
  expect(tan(wide) / tan(await fov())).toBeCloseTo(ZOOM.times);
  expect(fast / await turn()).toBeCloseTo(ZOOM.times);
  await page.mouse.up({ button: 'right' });
  await advance(page, 1);
  expect(await fov()).toBeCloseTo(wide);
  expect(errors).toEqual([]);
});

test('M18: a látogatás után az álarcos útja végigkövethető, a naptár újra megszólal', async ({ page }) => {
  test.setTimeout(150_000);
  const errors = watchErrors(page);
  await load(page, PLAIN);
  await press(page, 'Új játék');
  await skip(page, 'papers');
  await page.evaluate(() => { const g = (window as any).__game; g.findClue('calendar'); g.skipTo('open'); });
  await advance(page, 5);
  await quiet(page);
  const { coalGirl, coalFront } = COAL_PRINTS.stands;
  for (const [id, x, z, yaw] of [['coalGirl', coalGirl.at.x, coalGirl.at.z + 0.9, 0], ['coalFront', coalFront.at.x, coalFront.at.z - 1, Math.PI]] as const) {
    await stand(page, x, z, yaw, -1.05);
    await use(page, 'Megnéz');
    await expect(page.locator('.subtitle')).toContainText(first(`clue.${id}.say`));
    expect((await now(page)).clues).toContain(id);
    await quiet(page);
    await expect(aim(page)).not.toContainText('Megnéz');
  }
  await page.evaluate(() => (window as any).__game.findClue('chairUp'));
  await expect.poll(async () => { await advance(page, 0.5); return page.locator('.subtitle').textContent(); }, { timeout: 30_000, intervals: [10] }).toContain(first('route.conclude'));
  await quiet(page);
  await stand(page, 6, 2.86, Math.PI / 2, -0.12);
  await use(page, 'Megnéz');
  await expect(page.locator('.subtitle')).toContainText(first('calendar.after'));
  await quiet(page);
  await page.keyboard.press('Tab');
  await expect(page.locator('.notebook')).toContainText(TEXTS3['question.whyOut']!);
  await page.keyboard.press('Tab');
  expect(errors).toEqual([]);
});
