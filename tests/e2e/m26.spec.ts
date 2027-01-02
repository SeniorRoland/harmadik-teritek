import { LADDER } from '../../src/config';
import { TEXTS3 } from '../../src/story/chapter3/texts.hu';
import { TEXTS5 } from '../../src/story/chapter5/texts.hu';
import { answerPhone, choices, hears, reachPhone } from './blaze';
import { expect, type Page, test } from './fixtures';
import { advance, load, press, state, watchErrors } from './helpers';

const now = (page: Page) => state(page) as Promise<any>;
const saved = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('harmadik-teritek:save:v1')!)) as Promise<any>;
const opened = (page: Page) => expect.poll(async () => { await advance(page, 0.1); return (await now(page)).opening; }, { timeout: 60_000 }).toBe(false);
const phase = (page: Page) => page.evaluate(() => (window as any).__game.fire().street) as Promise<string>;

async function start(page: Page, beat: string): Promise<string[]> {
  const errors = watchErrors(page);
  await load(page);
  await press(page, 'Új játék');
  await page.evaluate((b) => (window as any).__game.skipTo(b), beat);
  await opened(page);
  return errors;
}
const stand = (page: Page, x: number, z: number, yaw: number, pitch = 0) => page.evaluate(([x, z, yaw, pitch]) => { const g = (window as any).__game; g.teleport(x, z, yaw, 0); g.look(yaw, pitch); g.advance(0.1); }, [x, z, yaw, pitch] as const);
const resume = async (page: Page) => { await load(page); await press(page, 'Folytatás'); await opened(page); };

test.describe('M26: érkezés és telefon', () => {
  test('Gábor kirohan a házból, a kapuból odakiált, beül, elhajt; utána a kanna a lépcső mellett', async ({ page }) => {
    const errors = await start(page, 'arrive');
    expect(await phase(page)).toBe('inside');
    await stand(page, 1, 29.4, -Math.PI / 2);
    expect(await hears(page, 'arrive.gabor')).toBe(true);
    expect(await hears(page, 'arrive.after', 60)).toBe(true);
    expect((await saved(page)).story.flags.gaborLeft).toBe(true);
    expect(await hears(page, 'arrive.why')).toBe(true);
    expect(await hears(page, 'arrive.street')).toBe(true);
    await expect.poll(async () => { await advance(page, 2); return phase(page); }, { timeout: 30_000 }).toBe('away');

    await stand(page, 7.6, 11.1, -25 * Math.PI / 180, -50 * Math.PI / 180);
    await expect(page.locator('.crosshair')).toContainText('Megnéz');
    await page.keyboard.press('KeyE');
    expect(await hears(page, 'clue.fuelCan.say')).toBe(true);
    expect((await now(page)).clues).toContain('fuelCan');
    // Betöltés után Gábor már nincs ott.
    await resume(page);
    expect(await now(page)).toMatchObject({ beat: 'arrive', chapter: 5 });
    expect(await phase(page)).toBe('away');
    expect(errors).toEqual([]);
  });

  test('aki a kapuban áll, azt Gábor nem kerülgeti sokáig: odakiált, és továbbfut', async ({ page }) => {
    const errors = await start(page, 'arrive');
    await stand(page, 6, 27.2, 0);
    expect(await hears(page, 'arrive.gabor')).toBe(true);
    await expect.poll(async () => { await advance(page, 1); return phase(page); }, { timeout: 30_000 }).toBe('toPlow');
    await advance(page, 9);
    expect(['board', 'drive']).toContain(await phase(page));
    expect(errors).toEqual([]);
  });

  test('aki messze marad, annak Gábor nem szól, csak elhajt', async ({ page }) => {
    const errors = await start(page, 'arrive');
    await stand(page, -25, 28.6, -Math.PI / 2);
    expect(await hears(page, 'arrive.gabor', 55)).toBe(false);
    await expect.poll(async () => { await advance(page, 2); return phase(page); }, { timeout: 30_000 }).toBe('away');
    expect(errors).toEqual([]);
  });

  test('a telefon felvételéig a létra nem nyílik meg; az igazság: a döntés rögtön mentődik, és betöltés után is megmarad', async ({ page }) => {
    const errors = await start(page, 'hall');
    await page.keyboard.down('KeyC');
    await stand(page, LADDER.foot.x, LADDER.foot.z + 0.5, 0, 0.1);
    await expect(page.locator('.crosshair')).not.toContainText(TEXTS3['action.climb']!);
    expect(await hears(page, 'hall.ring')).toBe(true);
    await answerPhone(page, 'a.home');
    expect(await hears(page, 'a.home.2')).toBe(true);
    expect((await saved(page)).story.anna).toBeUndefined();
    // A feltett kérdés nem jön vissza; két válasz maradt.
    await expect.poll(async () => { await advance(page, 0.5); return (await choices(page)).length; }).toBe(2);
    // Nem mehet el a telefontól, és hiába áll fel: a füst alatt marad.
    const { x, z } = await now(page);
    await page.keyboard.up('KeyC');
    await page.keyboard.down('KeyS');
    await advance(page, 1);
    await page.keyboard.up('KeyS');
    expect(await now(page)).toMatchObject({ x, z });
    await page.keyboard.press('Digit1');
    expect(await hears(page, 'a.truth.3', 40)).toBe(true);
    expect(await hears(page, 'anna.cut')).toBe(true);
    expect((await saved(page)).story).toMatchObject({ beat: 'hall', anna: 'truth' });
    await page.keyboard.down('KeyC');
    expect(await hears(page, 'a.truth.after')).toBe(true);
    expect(await hears(page, 'attic.go')).toBe(true);
    await resume(page);
    expect((await now(page)).clues).toContain('annaCall');
    await stand(page, LADDER.foot.x, LADDER.foot.z + 0.5, 0, 0.1);
    await expect(page.locator('.crosshair')).toContainText(TEXTS3['action.climb']!);
    await page.keyboard.press('Tab');
    await expect(page.locator('.notebook')).toContainText(TEXTS5['clue.annaCall.truth']!);
    expect(errors).toEqual([]);
  });

  test('a hazugság is végigjátszható; a félbehagyott hívás betöltés után elölről csörög', async ({ page }) => {
    const errors = await start(page, 'hall');
    await page.keyboard.down('KeyC');
    // A második csörgéskor ment.
    expect(await hears(page, 'hall.ring')).toBe(true);
    await reachPhone(page);
    await page.keyboard.press('KeyE');
    expect(await hears(page, 'anna.2')).toBe(true);
    await page.keyboard.up('KeyC');
    await resume(page);
    await page.keyboard.down('KeyC');
    await answerPhone(page, 'a.lie');
    for (const id of ['a.lie.2', 'a.lie.3', 'anna.cut', 'a.lie.after', 'attic.go']) expect(await hears(page, id, 40), id).toBe(true);
    expect((await saved(page)).story.anna).toBe('lie');
    await stand(page, LADDER.foot.x, LADDER.foot.z + 0.5, 0, 0.1);
    await page.keyboard.press('KeyE');
    await advance(page, LADDER.climb.time + 0.3);
    expect((await now(page)).beat).toBe('attic');
    expect((await saved(page)).story).toMatchObject({ beat: 'attic', anna: 'lie' });
    await page.keyboard.up('KeyC');
    expect(errors).toEqual([]);
  });
});
