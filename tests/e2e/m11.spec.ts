import { expect, type Page, test } from './fixtures';
import { GARDEN, PLOW, YARD } from '../../src/config';
import { TEXTS2 } from '../../src/story/chapter2/texts.hu';
import { partsOf } from '../../src/ui/SubtitleQueue';
import { advance, begin, load, nextFrame, press, state } from './helpers';

const now = (page: Page) => state(page) as Promise<any>;
const figure = (page: Page) => page.evaluate(() => (window as any).__game.figure());
const gabor = (page: Page) => page.evaluate(() => (window as any).__game.gabor());
const flame = (page: Page) => page.evaluate(() => (window as any).__game.flame());
const look = (page: Page, x: number, z: number, at: readonly [number, number, number]) => page.evaluate(([px, pz, tx, ty, tz]) => {
  const g = (window as any).__game, yaw = Math.atan2(px - tx, pz - tz);
  g.teleport(px, pz, yaw);
  g.advance(0.05);
  g.look(yaw, Math.atan2(ty - g.state().eyeY, Math.hypot(tx - px, tz - pz)));
  g.advance(0.05);
}, [x, z, ...at] as const);
const opened = (page: Page) => expect.poll(async () => { await advance(page, 0.5); return (await now(page)).opening; }, { timeout: 40_000 }).toBe(false);
const from = async (page: Page, beat: string) => { const errors = await begin(page); await page.evaluate((b) => (window as any).__game.skipTo(b), beat); await opened(page); return errors; };
/** Addig játszik, amíg a feltétel teljesül; a játékidő gyorsan telik. */
const until = async (page: Page, what: string, seconds = 150) => {
  const met = await page.evaluate(([condition, limit]) => {
    const g = (window as any).__game, test = new Function('g', `return ${condition}`) as (g: unknown) => boolean;
    for (let t = 0; t < limit && !test(g); t += 0.25) g.advance(0.25);
    return test(g);
  }, [what, seconds] as const);
  expect(met, what).toBe(true);
};
/** A felsorolt mondatok sorban elhangzanak. */
const hears = async (page: Page, ...ids: string[]) => {
  for (const id of ids) {
    const part = partsOf(TEXTS2[id]!)[0]!;
    const met = await page.evaluate((text) => {
      const g = (window as any).__game, said = () => document.querySelector('.subtitle')?.textContent?.includes(text) === true;
      for (let t = 0; t < 45 && !said(); t += 0.1) g.advance(0.1);
      return said();
    }, part);
    expect(met, id).toBe(true);
  }
};
const shot = async (page: Page, name: string) => { await nextFrame(page); await page.screenshot({ path: `test-results/m11-${name}.png` }); };
const FLAME = [GARDEN.at.x, 1.1, GARDEN.at.z] as const;
const FIRE_WAIT = `g.gabor().phase === 'wait'`;

test.describe('M11: Gábor és a lámpa', () => {
  test('a kereséstől Gábor távozásáig, valódi gombokkal, mérés nélkül', async ({ page }) => {
    test.setTimeout(150_000);
    const errors = await from(page, 'search');
    await page.evaluate(() => { const g = (window as any).__game; g.teleport(1, 13, 3.6); g.findClue('woodshed'); g.advance(1); g.findClue('well'); });
    await until(page, `g.state().beat === 'gabor'`);
    await hears(page, 'caption.plow');
    // Marci bácsi odajön, elköszön, és a kapuban elmegy Gábor mellett.
    await hears(page, 'bye.1', 'bye.2', 'bye.3', 'bye.4', 'clue.heard.say');
    expect((await now(page)).clues).toContain('heard');
    // Gábor a volánnál ül, az ajtón át kiszáll, és csak utána indul el.
    await until(page, `g.gabor().phase === 'seated' && g.gabor().plow === 'parked'`);
    const seat = await gabor(page);
    expect(Math.hypot(seat.x - seat.plowX, seat.z - seat.plowZ)).toBeLessThan(0.01);
    await until(page, `g.gabor().phase === 'alight'`);
    await advance(page, 2);
    // Az ajtó kifelé nyílik.
    expect(await gabor(page)).toMatchObject({ phase: 'alight', door: expect.closeTo(Math.sin((PLOW.door.open * Math.PI) / 180), 1) });
    await until(page, `g.gabor().phase === 'toDoor'`, 5);
    const beside = await gabor(page), step = Math.hypot(beside.x - seat.plowX, beside.z - seat.plowZ);
    expect(step).toBeGreaterThan(1.3);
    expect(step).toBeLessThan(1.9);
    await until(page, `g.gabor().phase === 'toDoor' && g.gabor().z < 28.6`);
    const him = await figure(page), other = await gabor(page);
    expect(Math.hypot(him.x - other.x, him.z - other.z)).toBeLessThan(3.5);
    expect(other).toMatchObject({ plow: 'parked', speaking: false });
    await look(page, 5.2, 18, [6, 0.8, 28]);
    await shot(page, '1-kapu');

    // Kint, az udvaron köszönti Danit, aztán bemegy a tűzhöz.
    await hears(page, 'gabor.hello.1', 'gabor.hello.2', 'gabor.hello.3', 'gabor.hello.4');
    expect((await gabor(page)).z).toBeGreaterThan(9.7);
    await page.evaluate(() => (window as any).__game.teleport(3.4, 7.7, 1.2));
    await hears(page, 'gabor.hello.5', 'gabor.hello.6', 'gabor.hello.7');
    await until(page, FIRE_WAIT);
    const at = await gabor(page);
    await look(page, at.x + 1.1, at.z + 0.6, [at.x, 1.2, at.z]);
    await expect(page.locator('.crosshair')).toContainText(TEXTS2['action.talk']!);
    await page.keyboard.press('KeyE');
    await advance(page, 0.3);
    await expect(page.locator('.choices')).toContainText(TEXTS2['g.now']!);
    await shot(page, '2-tuz');
    await page.keyboard.press('Digit1');
    await hears(page, 'g.now', 'g.now.answer', 'g.now.2');
    await advance(page, 8);
    expect((await now(page)).asked).toEqual(['g.now']);
    await page.keyboard.press('Digit4');
    await hears(page, 'g.end', 'gabor.ask.1', 'gabor.ask.3', 'gabor.ask.5', 'gabor.ask.6', 'gabor.ask.9', 'clue.papers.say');
    // Beszáll, és csak azután indul az autó.
    await until(page, `g.gabor().phase === 'board'`);
    expect((await gabor(page)).plow).toBe('parked');
    await hears(page, 'caption.engineOff');
    await until(page, `g.state().beat === 'aloneAgain'`);
    expect(await now(page)).toMatchObject({ frozen: false });
    expect((await now(page)).clues).toEqual(expect.arrayContaining(['heard', 'papers']));
    expect((await now(page)).clues).not.toContain('bootPrint');
    expect(await gabor(page)).toMatchObject({ phase: 'away', plow: 'away' });
    await hears(page, 'alone.again');
    expect(errors).toEqual([]);
  });

  test('ha Dani a házban marad, Marci bácsi bemegy hozzá, Gábor pedig csenget', async ({ page }) => {
    test.setTimeout(150_000);
    const errors = await from(page, 'gabor');
    await page.evaluate(() => (window as any).__game.teleport(6, 5.4, Math.PI));
    await hears(page, 'bye.1');
    expect((await figure(page)).z).toBeLessThan(9);
    // Aki kintről belép, az mögött becsukódik az ajtó: így Gábor zárva találja.
    await until(page, `g.state().clues.includes('heard') && g.figure().z > 13`);
    await page.evaluate(() => { const g = (window as any).__game; g.teleport(6, 11.5, 0); g.advance(0.1); g.teleport(6, 6.2, Math.PI); g.advance(1.5); });
    expect((await now(page)).doors.front).toBe(0);
    await hears(page, 'caption.doorbell');
    expect(await gabor(page)).toMatchObject({ phase: 'door' });
    await advance(page, 5);
    expect((await gabor(page)).phase).toBe('door');
    await look(page, 6, 7.6, [6, 1.2, 9]);
    await expect(page.locator('.crosshair')).toContainText('Kinyit');
    await page.keyboard.press('KeyE');
    await hears(page, 'gabor.hello.1');
    await page.evaluate(() => (window as any).__game.teleport(3.4, 7.7, 1.2));
    await until(page, FIRE_WAIT);
    expect((await gabor(page)).x).toBeLessThan(2.2);

    // Betöltés után is a tűznél várja.
    await load(page);
    await press(page, 'Folytatás');
    await opened(page);
    expect(await gabor(page)).toMatchObject({ phase: 'wait', plow: 'parked' });
    expect(errors).toEqual([]);
  });

  test('a láng: Dani meglátja, tizenhárom másodperc múlva eloltják, és vége a fejezetnek', async ({ page }) => {
    test.setTimeout(150_000);
    const errors = await from(page, 'aloneAgain');
    await page.evaluate(() => (window as any).__game.teleport(2.6, 5.6, 0));
    await until(page, `g.state().beat === 'lamp'`);
    expect(await flame(page)).toBe(false);
    await advance(page, GARDEN.light + 1);
    expect(await flame(page)).toBe(true);
    await look(page, 2.5, 7.9, FLAME);
    await hears(page, 'lamp.see');
    await shot(page, '3-ablak');
    // A kerítés túloldalán áll, és amíg ég a láng, nem mozdul.
    const still = await figure(page);
    expect(still.z).toBeGreaterThan(YARD.gate.z);
    await until(page, `!g.flame()`, GARDEN.seenFor + 1);
    expect(Math.hypot((await figure(page)).x - still.x, (await figure(page)).z - still.z)).toBeLessThan(0.3);
    await hears(page, 'lamp.out');
    await advance(page, GARDEN.title - GARDEN.line);
    await expect(page.locator('body')).toContainText(TEXTS2['title.chapter2']!);
    await Promise.all([page.waitForEvent('load'), advance(page, GARDEN.end).catch(() => {})]);
    await expect(page.getByRole('button', { name: 'Új játék' })).toBeVisible({ timeout: 40_000 });
    expect(errors).toEqual([]);
  });

  test('a láng: aki nem néz oda, annak a fénye átsuhan az ablakon; aki közel megy, elől elfut', async ({ page }) => {
    test.setTimeout(150_000);
    const errors = await begin(page);
    // Még a kép felnyílása előtt a nappaliba kerül, háttal az ablaknak: az utcáról rögtön meglátná a lángot.
    await page.evaluate(() => { const g = (window as any).__game; g.skipTo('lamp'); g.teleport(3.6, 7.6, 0.31); });
    await opened(page);
    await look(page, 3.6, 7.6, [2.2, 1.4, 3.2]);
    await shot(page, '4-sotet');
    await until(page, `g.state().sequenceTime > ${GARDEN.light + GARDEN.unseen + GARDEN.sweep.time / 2 - 0.2}`);
    await shot(page, '5-atsuhan');
    expect(await flame(page)).toBe(true);
    await page.evaluate(([x, z]) => { const g = (window as any).__game; g.teleport(x + 3, z - 10, 0); g.advance(0.1); }, [GARDEN.at.x, GARDEN.at.z] as const);
    expect(await flame(page)).toBe(false);
    await advance(page, 1.2);
    const runner = await figure(page);
    expect(runner.speed).toBeGreaterThan(4);
    expect(runner.x).toBeGreaterThan(GARDEN.at.x + 2);
    await hears(page, 'lamp.out');
    expect(errors).toEqual([]);
  });

  for (const beat of ['aloneAgain', 'lamp']) test(`mentésből folytatva is eljut a lángig: ${beat}`, async ({ page }) => {
    test.setTimeout(150_000);
    const errors = await from(page, beat);
    // Új nyomnál ment a játék.
    await page.evaluate(() => { const g = (window as any).__game; g.advance(1); g.findClue('bootPrint'); g.advance(0.1); });
    await load(page);
    await press(page, 'Folytatás');
    await opened(page);
    expect((await now(page)).beat).toBe(beat);
    expect(await gabor(page)).toMatchObject({ phase: 'away', plow: 'away' });
    await page.evaluate(() => (window as any).__game.teleport(2.6, 5.6, 0));
    await until(page, 'g.flame()');
    await look(page, 2.5, 7.9, FLAME);
    await hears(page, 'lamp.see');
    expect(errors).toEqual([]);
  });
});
