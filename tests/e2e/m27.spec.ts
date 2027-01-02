import { ATTIC, CHAPTER5 as C, LADDER } from '../../src/config';
import { TEXTS3 } from '../../src/story/chapter3/texts.hu';
import { TEXTS5 } from '../../src/story/chapter5/texts.hu';
import { faceKeep, hears, KEEPS } from './blaze';
import { expect, type Page, test } from './fixtures';
import { advance, load, press, state, watchErrors } from './helpers';

type Keep = keyof typeof KEEPS;
const ALL: readonly Keep[] = ['diary', 'envelope', 'album'], deg = Math.PI / 180;
const now = (page: Page) => state(page) as Promise<any>;
const fire = (page: Page) => page.evaluate(() => (window as any).__game.fire()) as Promise<{ held: number; choking: boolean; collapse: number; fallen: string[] }>;
const saved = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('harmadik-teritek:save:v1')!)) as Promise<any>;
const opened = (page: Page) => expect.poll(async () => { await advance(page, 0.1); return (await now(page)).opening; }, { timeout: 60_000 }).toBe(false);
const resume = async (page: Page) => { await load(page); await press(page, 'Folytatás'); await opened(page); };

async function start(page: Page, beat: string): Promise<string[]> {
  const errors = watchErrors(page);
  await load(page);
  await press(page, 'Új játék');
  await page.evaluate((b) => (window as any).__game.skipTo(b), beat);
  await opened(page);
  return errors;
}
/** Az 5. fejezet padlására, a megadott válasszal Annának, mentésből. */
async function loft(page: Page, anna: 'truth' | 'lie'): Promise<string[]> {
  const errors = await start(page, 'arrive');
  await page.evaluate(([a, { x, z }, y]) => {
    const k = 'harmadik-teritek:save:v1', s = JSON.parse(localStorage.getItem(k)!);
    Object.assign(s.story, { beat: 'attic', anna: a, clues: [...s.story.clues, 'annaCall'] });
    Object.assign(s.player, { x, z, y });
    localStorage.setItem(k, JSON.stringify(s));
  }, [anna, LADDER.top, ATTIC.rise] as const);
  await resume(page);
  expect(await now(page)).toMatchObject({ beat: 'attic', chapter: 5 });
  return errors;
}
/** Valódi járással megy oda. */
async function walk(page: Page, x: number, z: number): Promise<void> {
  await page.keyboard.down('KeyW');
  const left = await page.evaluate(([tx, tz]) => {
    const g = (window as any).__game;
    let far = Infinity;
    for (let t = 0; t < 12; t += 0.05) {
      const s = g.state();
      far = Math.hypot(tx - s.x, tz - s.z);
      if (far < 0.25) break;
      g.look(Math.atan2(s.x - tx, s.z - tz), 0);
      g.advance(0.05);
    }
    return far;
  }, [x, z] as const);
  await page.keyboard.up('KeyW');
  expect(left, `${x}, ${z}`).toBeLessThan(0.25);
}
const faceHatch = (page: Page) => page.evaluate(([a, b]) => { const g = (window as any).__game; g.look(Math.atan2(a!.x - b!.x, a!.z - b!.z), -0.9); g.advance(0.1); }, [LADDER.top, LADDER.foot] as const);
const hint = (page: Page) => page.locator('.crosshair');

test.describe('M27: a padlás', () => {
  for (const [id, anna] of [['diary', 'truth'], ['envelope', 'lie'], ['album', 'truth']] as const) test(`${id}: kimenthető, a másik kettő alatt beszakad a födém, és le lehet jönni`, async ({ page }) => {
    test.setTimeout(120_000);
    const errors = await loft(page, anna), others = ALL.filter((o) => o !== id);
    // Amíg választ, állva sem fullad; választás nélkül nem megy le, és megmondja, miért.
    await advance(page, 6);
    expect(await fire(page)).toMatchObject({ held: 0, choking: false, collapse: -1 });
    await faceHatch(page);
    await page.keyboard.press('KeyE');
    expect(await hears(page, 'hint.rescue')).toBe(true);
    for (const o of [...others, id]) {
      await faceKeep(page, o);
      await expect(hint(page)).toContainText(TEXTS5['action.rescue']!);
      expect(await hears(page, `look.${o}`), o).toBe(true);
    }
    expect((await now(page)).beat).toBe('attic');

    await page.keyboard.press('KeyE');
    expect(await hears(page, `take.${id}`)).toBe(true);
    expect((await saved(page)).story).toMatchObject({ beat: 'attic', rescued: id, anna });
    expect(await fire(page)).toMatchObject({ fallen: others });
    await page.keyboard.down('KeyC');
    expect(await hears(page, 'attic.lost')).toBe(true);
    // Guggolva, gyalog vissza a feljáróhoz.
    if (id === 'envelope') await walk(page, 0.7, 4.7);
    await walk(page, id === 'envelope' ? 2.5 : 4.3, 4.6);
    await walk(page, LADDER.top.x, LADDER.top.z);
    for (const o of others) { await faceKeep(page, o); await expect(hint(page)).not.toContainText(TEXTS5['action.rescue']!); }
    expect((await now(page)).clues.filter((c: string) => c === 'rescued')).toHaveLength(1);

    // Betöltés után is beszakadva marad.
    await page.keyboard.up('KeyC');
    await resume(page);
    expect(await fire(page)).toMatchObject({ fallen: others });
    expect((await fire(page)).collapse).toBeGreaterThanOrEqual(C.collapse.lost);
    await faceKeep(page, id);
    await expect(hint(page)).not.toContainText(TEXTS5['action.rescue']!);
    await page.keyboard.press('Tab');
    await expect(page.locator('.notebook')).toContainText(TEXTS5[`clue.rescued.${id}`]!);
    await page.keyboard.press('Tab');
    await page.keyboard.down('KeyC');
    await page.evaluate(({ x, z }) => (window as any).__game.teleport(x, z, 0, 2.95), LADDER.top);
    await faceHatch(page);
    await expect(hint(page)).toContainText(TEXTS3['action.climbDown']!);
    await page.keyboard.press('KeyE');
    await advance(page, LADDER.climb.time + 0.3);
    expect((await now(page)).beat).toBe('down');
    await advance(page, C.down.cellar);
    expect((await now(page)).beat).toBe('cellar');
    await page.keyboard.up('KeyC');
    expect(errors).toEqual([]);
  });

  test('a beszakadt lyukba nem lehet belelépni, és állva ilyenkor már fullad', async ({ page }) => {
    const errors = await loft(page, 'truth');
    await faceKeep(page, 'diary');
    await page.keyboard.press('KeyE');
    await advance(page, 6);
    expect((await fire(page)).choking).toBe(true);
    await page.evaluate((d) => { const g = (window as any).__game; g.teleport(3.1, 5, 180 * d, 2.95); g.look(180 * d, 0); }, deg);
    await page.keyboard.down('KeyC');
    await page.keyboard.down('KeyW');
    await advance(page, 4);
    await page.keyboard.up('KeyW');
    await page.keyboard.up('KeyC');
    const { z } = await now(page);
    expect(z).toBeLessThan(C.collapse.zones.album.hole[2]);
    expect(errors).toEqual([]);
  });

  test('a 3. fejezetben az album a ládán fekszik, a végigolvasott napló pedig a karosszéken', async ({ page }) => {
    const errors = await start(page, 'attic'), says = (id: string) => page.evaluate((text) => {
      const g = (window as any).__game;
      for (let t = 0; t < 40; t += 0.1) { g.advance(0.1); if (document.querySelector('.subtitle')?.textContent?.includes(text)) return true; }
      return false;
    }, TEXTS3[id]!);
    expect((await now(page)).chapter).toBe(3);
    await faceKeep(page, 'album');
    await expect(hint(page)).not.toContainText(TEXTS5['action.rescue']!);
    expect(await says('album.see')).toBe(true);
    expect((await saved(page)).story.flags.albumSeen).toBe(true);
    // Olvasás előtt a széken még nincs semmi; olvasás után, betöltve is ott van.
    await faceKeep(page, 'diary');
    await expect(hint(page)).not.toContainText('Megnéz');
    await page.evaluate(() => { const g = (window as any).__game; g.skipTo('diary'); g.findClue('diary'); g.findClue('confession'); });
    await opened(page);
    await advance(page, 0.2);
    await resume(page);
    expect(await now(page)).toMatchObject({ beat: 'diary', chapter: 3 });
    await faceKeep(page, 'diary');
    await expect(hint(page)).toContainText('Megnéz');
    await page.keyboard.press('KeyE');
    expect(await page.evaluate(() => (window as any).__game.loft().holding)).toBe('diary');
    expect(errors).toEqual([]);
  });
});
