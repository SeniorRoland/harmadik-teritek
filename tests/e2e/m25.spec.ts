import { CHAPTER5 as C, LADDER } from '../../src/config';
import { TEXTS3 } from '../../src/story/chapter3/texts.hu';
import { TEXTS5 } from '../../src/story/chapter5/texts.hu';
import { expect, type Page, test } from './fixtures';
import { answerPhone, faceKeep, hears } from './blaze';
import { advance, load, press, state, watchErrors } from './helpers';

const now = (page: Page) => state(page) as Promise<any>;
const fire = (page: Page) => page.evaluate(() => (window as any).__game.fire()) as Promise<{ held: number; choking: boolean; fainted: boolean; dark: number; burning: boolean }>;
const opened = (page: Page) => expect.poll(async () => { await advance(page, 0.1); return (await now(page)).opening; }, { timeout: 60_000 }).toBe(false);

async function start(page: Page, beat: string, quality?: string): Promise<string[]> {
  const errors = watchErrors(page);
  await load(page, quality);
  await press(page, 'Új játék');
  await skip(page, beat);
  return errors;
}
async function skip(page: Page, beat: string): Promise<void> {
  await page.evaluate((b) => (window as any).__game.skipTo(b), beat);
  await opened(page);
}
/** Odaáll, és a megadott pont felé néz. */
const face = (page: Page, x: number, z: number, to: { x: number; z: number }, pitch = 0, y = 0) => page.evaluate(([x, z, tx, tz, pitch, y]) => {
  const g = (window as any).__game, yaw = Math.atan2(x - tx, z - tz);
  g.teleport(x, z, yaw, y); g.look(yaw, pitch); g.advance(0.1);
}, [x, z, to.x, to.z, pitch, y] as const);

test.describe('M25: az égő ház', () => {
  test('a menü 5. fejezet gombja a falu utcáján kezd, és a ház ég', async ({ page }) => {
    const errors = watchErrors(page);
    await page.addInitScript(() => localStorage.setItem('harmadik-teritek:reached', '5'));
    await load(page);
    await page.getByRole('button', { name: TEXTS5['menu.chapter5']! }).click();
    const next = page.getByRole('button', { name: 'Tovább' });
    if (await next.isVisible()) await next.click();
    await opened(page);
    const s = await now(page);
    expect(s).toMatchObject({ beat: 'arrive', chapter: 5, lamps: [] });
    expect(s.z).toBeGreaterThan(27);
    expect(await fire(page)).toMatchObject({ burning: true, held: 0, choking: false });
    expect(await hears(page, 'arrive.glow')).toBe(true);
    await face(page, 1, 29.4, { x: 5, z: 29.7 });
    expect(await hears(page, 'arrive.why', 60)).toBe(true);
    expect(errors).toEqual([]);
  });

  test('végigjárható: utca, előszoba, padlás, lefelé, kamra, pince, cím, főmenü', async ({ page }) => {
    const errors = await start(page, 'arrive');
    await page.keyboard.down('KeyC');
    await face(page, 6, 8.3, { x: 6, z: 4 });
    await advance(page, 0.2);
    expect((await now(page)).beat).toBe('hall');
    await answerPhone(page, 'a.truth');
    expect(await hears(page, 'attic.go')).toBe(true);
    await advance(page, 8);
    // Az égő ajtó és a hátsó ajtó nem enged; a pincéhez még korán van.
    await face(page, 7, 0.9, { x: 7, z: 0 });
    await page.keyboard.press('KeyE');
    expect(await hears(page, 'backDoor.fire')).toBe(true);
    await advance(page, 6);
    await face(page, 4, 1.1, { x: 4, z: 0 });
    await page.keyboard.press('KeyE');
    expect(await hears(page, 'cellar.notYet')).toBe(true);
    await advance(page, 6);
    expect((await now(page)).doors.cellar).toBe(0);

    await face(page, LADDER.foot.x, LADDER.foot.z + 0.5, { x: LADDER.foot.x, z: LADDER.foot.z - 1 }, 0.1);
    await expect(page.locator('.crosshair')).toContainText(TEXTS3['action.climb']!);
    await page.keyboard.press('KeyE');
    await advance(page, LADDER.climb.time + 0.3);
    expect((await now(page)).beat).toBe('attic');
    // A padlásig mentett; a lefelé vezető jelenet közben már nem ment.
    const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('harmadik-teritek:save:v1')!)) as Promise<any>;
    expect(await saved()).toMatchObject({ version: 5, chapter: 5, story: { beat: 'attic' } });
    await faceKeep(page, 'album');
    await page.keyboard.press('KeyE');
    expect(await hears(page, 'attic.lost')).toBe(true);
    await face(page, LADDER.top.x, LADDER.top.z, { x: LADDER.foot.x, z: LADDER.foot.z }, -0.9, 2.95);
    await expect(page.locator('.crosshair')).toContainText(TEXTS3['action.climbDown']!);
    await page.keyboard.press('KeyE');
    await advance(page, LADDER.climb.time + 0.3);
    expect((await now(page)).beat).toBe('down');
    expect((await saved()).story.beat).toBe('attic');
    // A bejárat előtt már tűz van.
    await page.evaluate(() => { const g = (window as any).__game; g.look(Math.PI, 0); });
    await page.keyboard.down('KeyW');
    await advance(page, 4);
    await page.keyboard.up('KeyW');
    expect((await now(page)).z).toBeLessThan(7.6);
    await advance(page, C.down.cellar);
    expect((await now(page)).beat).toBe('cellar');

    await face(page, 4, 1.1, { x: 4, z: 0 });
    await page.keyboard.press('KeyE');
    await advance(page, 2);
    expect((await now(page)).doors.cellar).toBeGreaterThan(1);
    const reloaded = page.waitForEvent('load', { timeout: 60_000 });
    await page.keyboard.down('KeyW');
    await expect.poll(async () => { await advance(page, 0.2); return (await now(page)).beat; }).toBe('end');
    await page.keyboard.up('KeyW');
    await page.keyboard.up('KeyC');
    await advance(page, C.end.dark[1]);
    expect((await fire(page)).dark).toBe(1);
    await advance(page, C.end.title - C.end.dark[1] + 0.5);
    await expect(page.getByText(TEXTS5['title.chapter5']!)).toBeVisible();
    expect(errors).toEqual([]);
    await advance(page, C.end.leave).catch(() => {});
    await reloaded;
    await expect(page.getByRole('button', { name: TEXTS5['menu.chapter5']! })).toBeVisible({ timeout: 40_000 });
    await expect(page.getByRole('button', { name: 'Folytatás' })).toBeHidden();
    expect(errors).toEqual([]);
  });

  test('állva fullad, guggolva lélegzik; aki állva marad, az előző helyiség ajtajában tér magához', async ({ page }) => {
    const errors = await start(page, 'arrive'), { hold, recover } = C.air, { out, hold: dark, back } = C.choke.faint;
    await face(page, 6, 9.6, { x: 6, z: 4 });
    await face(page, 6, 7.9, { x: 6, z: 4 });
    await advance(page, hold * 0.5);
    let f = await fire(page);
    expect(f.choking).toBe(true);
    expect(f.held).toBeGreaterThan(0.4);
    await expect(page.locator('.keys .due')).toContainText('C');
    await page.keyboard.down('KeyC');
    await advance(page, recover + 0.6);
    f = await fire(page);
    expect(f).toMatchObject({ choking: false, held: 0 });
    await page.keyboard.up('KeyC');
    await advance(page, hold + 0.8);
    expect((await fire(page)).fainted).toBe(true);
    await advance(page, out + dark);
    expect((await now(page)).z).toBeGreaterThan(9);
    await advance(page, back + 0.2);
    expect(await fire(page)).toMatchObject({ fainted: false, held: 0, dark: 0 });
    expect(await hears(page, 'smoke.faint', 20)).toBe(true);
    expect((await now(page)).beat).toBe('hall');
    expect(errors).toEqual([]);
  });

  test('az előszobából látszanak az égő terítékek és a felfeszített dolgozó, de a nappaliba nem lehet bemenni', async ({ page }) => {
    const errors = await start(page, 'hall');
    await page.keyboard.down('KeyC');
    await face(page, 6, 6.6, { x: 2.6, z: 6 }, -0.05);
    expect(await hears(page, 'hall.table', 20)).toBe(true);
    await page.keyboard.down('KeyW');
    await advance(page, 4);
    await page.keyboard.up('KeyW');
    expect((await now(page)).x).toBeGreaterThan(4.7);
    await advance(page, 6);
    await face(page, 5.5, 6.9, { x: 1.5, z: 3 });
    expect(await hears(page, 'clue.studyDoor.say', 20)).toBe(true);
    expect((await now(page)).clues).toContain('studyDoor');
    expect(errors).toEqual([]);
  });

  test('a mentés a padláson folytatódik; a befejezett 4. fejezet mentése az 5. fejezettel', async ({ page }) => {
    const errors = await start(page, 'arrive');
    await page.evaluate(() => { const k = 'harmadik-teritek:save:v1', s = JSON.parse(localStorage.getItem(k)!); s.story.beat = 'attic'; s.player.y = 2.95; localStorage.setItem(k, JSON.stringify(s)); });
    await load(page);
    await press(page, 'Folytatás');
    await opened(page);
    expect(await now(page)).toMatchObject({ beat: 'attic', chapter: 5 });
    expect((await fire(page)).burning).toBe(true);

    // Fejezetváltás közben bezárt lap: a kész 4. fejezet mentése.
    await skip(page, 'signal');
    expect((await fire(page)).burning).toBe(false);
    await page.evaluate(() => (window as any).__game.findClue('signals'));
    await expect.poll(async () => { await advance(page, 1); return (await now(page)).beat; }, { timeout: 30_000 }).toBe('end');
    await load(page);
    await press(page, 'Folytatás');
    await opened(page);
    expect(await now(page)).toMatchObject({ beat: 'arrive', chapter: 5 });
    expect(errors).toEqual([]);
  });

  test('közepes minőségen a lángok, a füst és a korom hiba nélkül kirajzolódnak minden helyen', async ({ page }) => {
    const errors = await start(page, 'arrive', 'medium');
    for (const [beat, x, z, tx, tz, y] of [['hall', 6, 7.5, 2, 6, 0], ['attic', 4.5, 4.2, 1, 2, 2.95], ['down', 6, 5.5, 6, 9, 0], ['cellar', 4, 1.4, 4, 0, 0]] as const) {
      await skip(page, beat);
      await face(page, x, z, { x: tx, z: tz }, 0, y);
      const { frames } = await now(page);
      await expect.poll(async () => (await now(page)).frames).toBeGreaterThan(frames + 5);
    }
    expect(errors).toEqual([]);
  });
});
