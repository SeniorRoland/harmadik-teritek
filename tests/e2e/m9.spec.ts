import { expect, type Page, test } from './fixtures';
import { CHAPTER2 as C, PLACEMENTS, REFLECTION_TIMELINE as T, WINDOW_CALL as W } from '../../src/config';
import { CALL, CALL_END, GREETING } from '../../src/story/chapter2/scenes';
import { TEXTS2 } from '../../src/story/chapter2/texts.hu';
import { BUDGET } from './views';
import { advance, advanceTo, begin, load, nextFrame, press, state } from './helpers';

const C_PHONE = PLACEMENTS.telephone;
const look = (page: Page, x: number, z: number, at: readonly [number, number, number]) => page.evaluate(([px, pz, tx, ty, tz]) => {
  const g = (window as any).__game, yaw = Math.atan2(px - tx, pz - tz);
  g.teleport(px, pz, yaw);
  g.advance(0.05);
  g.look(yaw, Math.atan2(ty - g.state().eyeY, Math.hypot(tx - px, tz - pz)));
  g.advance(0.05);
}, [x, z, ...at] as const);
const figure = (page: Page) => page.evaluate(() => (window as any).__game.figure());
const opened = async (page: Page) => {
  await expect.poll(async () => (await state(page) as any).chapter, { timeout: 30_000 }).toBe(2);
  await expect.poll(async () => { await advance(page, 0.5); return (await state(page) as any).opening; }, { timeout: 40_000 }).toBe(false);
};
/** Az E-vel végigléptethető mondatok; mindet látni kell, sorrendben. */
const listen = async (page: Page, lines: readonly { textId: string }[]) => {
  for (const { textId } of lines) {
    await expect.poll(async () => { await advance(page, 0.25); return page.locator('.subtitle').textContent(); }, { timeout: 15_000, intervals: [30] }).toContain(TEXTS2[textId]!);
    await page.keyboard.press('KeyE');
  }
};
const shot = async (page: Page, name: string) => { await nextFrame(page); await page.screenshot({ path: `test-results/m9-${name}.png` }); };

test.describe('M9: a 2. fejezet váza', () => {
  test('az 1. fejezet végétől a keresésig, valódi gombokkal', async ({ page }) => {
    test.setTimeout(200_000);
    const errors = await begin(page);
    await page.evaluate(() => { const g = (window as any).__game; g.findClue('photo'); g.skipTo('aftermath'); g.teleport(3.4, 5.9, 2.8); g.advance(1); });
    await advance(page, W.delay + W.figureFade);
    await page.evaluate((s) => { const g = (window as any).__game; g.teleport(2.2, 7.9, 2.6); g.advance(s); }, W.look);
    expect((await state(page)).sequence).toBe('reflection');
    await advanceTo(page, T.end + 0.1);

    // Nincs főmenü: a kép a nappaliban nyílik fel.
    await opened(page);
    expect(await state(page)).toMatchObject({ beat: 'call', chapter: 2, clues: ['photo'] });
    await expect(page.locator('.blackout')).toHaveCSS('opacity', '0');
    await shot(page, '0-nappali');

    // Telefon.
    await look(page, 6, 7.6, [C_PHONE.x, C_PHONE.y + 0.06, C_PHONE.z]);
    await expect(page.locator('.crosshair')).toContainText(TEXTS2['action.call']!);
    await shot(page, '1-telefon');
    await page.keyboard.press('KeyE');
    await advance(page, 1);
    expect(await state(page)).toMatchObject({ sequence: 'call', frozen: true });
    const before = await state(page);
    await page.keyboard.down('KeyS'); await page.keyboard.press('Tab'); await advance(page, 1); await page.keyboard.up('KeyS');
    expect((await state(page)).x).toBe(before.x);
    await expect(page.locator('.notebook')).toBeHidden();
    await listen(page, [...CALL, ...CALL_END]);
    await advance(page, 1);
    expect(await state(page)).toMatchObject({ beat: 'alone', frozen: false });

    // Marci bácsi gyalog érkezik, aztán csenget.
    // Az utcán indul el, a kapun át, gyalog.
    await advance(page, C.approachAt + 8);
    expect(await figure(page)).toMatchObject({ phase: 'toDoor' });
    expect((await figure(page)).z).toBeGreaterThan(27);
    await advance(page, 50);
    expect((await state(page)).beat).toBe('doorbell');
    expect((await figure(page)).z).toBeCloseTo(C.door.z, 1);
    await look(page, 6, 7.7, [6, 1.1, 9]);
    await page.keyboard.press('KeyE');
    await advance(page, 1.5);
    expect((await state(page)).beat).toBe('marci');
    await look(page, 6, 7.5, [6, 1.5, 9.6]);
    await shot(page, '2-ajto');
    await listen(page, GREETING);
    // Félreállunk, ő a konyhába megy és leteszi a teát.
    await page.evaluate(() => (window as any).__game.teleport(7, 2, 3.1));
    for (let i = 0; i < 40 && !(await state(page) as any).tea; i++) await advance(page, 0.5);
    expect((await state(page) as any).tea).toBe(true);
    for (let i = 0; i < 30 && (await figure(page)).phase !== 'post'; i++) await advance(page, 0.5);
    const at = C.toPost.at(-1)!, him = await figure(page);
    expect([him.x, him.z]).toEqual([expect.closeTo(at.x, 0), expect.closeTo(at.z, 0)]);
    expect((await state(page)).doors['front']).toBeLessThan(0.1);
    expect((await state(page)).lamps).toContain('kitchen');
    await advance(page, 2);

    // A bögre nyom.
    await look(page, 7.5, 2.75, [7.62, 0.8, 3.545]);
    await shot(page, '3-tea');
    await page.keyboard.press('KeyE');
    await advance(page, 6);
    expect((await state(page)).clues).toContain('cup');

    // Beszélgetés: számmal, görgővel és E-vel.
    await look(page, 7.2, 2.4, [him.x, 1.55, him.z]);
    await expect(page.locator('.crosshair')).toContainText(TEXTS2['action.talk']!);
    await page.keyboard.press('KeyE');
    await advance(page, 0.2);
    const choices = page.locator('.choices'), items = choices.locator('li');
    await expect(choices).toBeVisible();
    await shot(page, '4-kerdesek');
    await page.mouse.wheel(0, 120);
    await expect(items.nth(1)).toHaveClass(/selected/);
    // Aki elindul, otthagyja.
    await page.keyboard.press('KeyS');
    await advance(page, 0.2);
    await expect(choices).toBeHidden();
    expect((await state(page) as any).frozen).toBe(false);
    await look(page, 7.2, 2.4, [him.x, 1.55, him.z]);
    await page.keyboard.press('KeyE');
    await advance(page, 0.2);
    const go = TEXTS2['m.go']!;
    for (let i = 0; i < 20 && await choices.isVisible(); i++) {
      if ((await items.count()) === 1 || i >= 4) {
        await items.filter({ hasText: go }).waitFor();
        await page.keyboard.press(`Digit${await items.count()}`);
      } else await page.keyboard.press('Digit1');
      for (let k = 0; k < 80; k++) {
        await page.keyboard.press('KeyE');
        await advance(page, 0.3);
        if (await choices.isVisible() || !(await state(page) as any).frozen) break;
      }
    }
    expect(await state(page)).toMatchObject({ beat: 'search', frozen: false });
    expect((await state(page) as any).asked).toContain('m.go');

    // A naplóban ott a beszélgetés.
    await page.keyboard.press('Tab');
    await advance(page, 0.1);
    await expect(page.locator('.notebook .said').first()).toContainText('–');
    await shot(page, '5-naplo');
    await page.keyboard.press('Tab');

    // Kabátban indulhatnak.
    await look(page, 5.7, 5.2, [6.8, 1.3, 5.2]);
    await page.keyboard.press('KeyE');
    await advance(page, 0.2);
    expect(await state(page)).toMatchObject({ coat: true });

    // Kimegy az udvarra, és ott vár. A hóban nyomot hagy.
    const arrived = (await state(page) as any).bootPrints;
    expect(arrived).toBeGreaterThan(20);
    await page.evaluate(() => (window as any).__game.teleport(8.2, 2.6, 0));
    for (let i = 0; i < 60 && (await figure(page)).phase !== 'yard'; i++) await advance(page, 0.5);
    expect((await figure(page)).phase).toBe('yard');
    expect((await state(page) as any).bootPrints).toBeGreaterThan(arrived);
    expect(errors).toEqual([]);
  });

  test('a mentés a fejezet közben is folytatódik, a régi mentés pedig betöltődik', async ({ page }) => {
    test.setTimeout(150_000);
    const errors = await begin(page);
    await page.evaluate(() => (window as any).__game.skipTo('marci'));
    await opened(page);
    for (let i = 0; i < 200 && (await figure(page))?.phase !== 'post'; i++) { await page.keyboard.press('KeyE'); await advance(page, 0.5); }
    expect((await figure(page)).phase).toBe('post');
    await advance(page, 1);
    await load(page);
    await press(page, 'Folytatás');
    await opened(page);
    expect(await state(page)).toMatchObject({ beat: 'marci', tea: true });
    expect((await figure(page)).phase).toBe('post');

    // A befejezett 1. fejezet régi mentése: a Folytatás a 2. fejezetet nyitja.
    const key = await page.evaluate(() => Object.keys(localStorage).find((k) => localStorage.getItem(k)?.includes('"chapter":2'))!);
    await page.evaluate((k) => {
      const now = JSON.parse(localStorage.getItem(k)!);
      const story = { beat: 'end', clues: ['photo', 'table'], flags: { knocked: true }, playSeconds: 900, beatSeconds: 5, idleSeconds: 0, armedSeconds: 0, cooldown: 0 };
      localStorage.clear();
      localStorage.setItem(k, JSON.stringify({ ...now, version: 1, chapter: 1, story }));
    }, key);
    await load(page);
    await expect(page.getByRole('button', { name: TEXTS2['menu.chapter2']! })).toBeVisible({ timeout: 40_000 });
    await shot(page, '6-menu');
    await press(page, 'Folytatás');
    await opened(page);
    expect(await state(page)).toMatchObject({ beat: 'call', clues: ['photo', 'table'] });
    expect(errors).toEqual([]);
  });

  /** A hívás után, amikor Marci bácsi már úton van. */
  const coming = async (page: Page) => {
    await page.evaluate(() => (window as any).__game.skipTo('alone'));
    await opened(page);
    // Csak akkor indul el, ha a játékos a házban van.
    await page.evaluate(() => (window as any).__game.teleport(2.6, 7, 3.1));
    for (let i = 0; i < 100 && (await figure(page))?.phase !== 'toDoor'; i++) await advance(page, 0.5);
    expect((await figure(page)).phase).toBe('toDoor');
  };

  test('aki kint elé megy, azt csengetés nélkül, ott szólítja meg, és bejön', async ({ page }) => {
    test.setTimeout(120_000);
    const errors = await begin(page);
    await coming(page);
    await page.evaluate(() => { const g = (window as any).__game; g.teleport(6.2, 17, Math.PI); g.advance(0.2); });
    for (let i = 0; i < 80 && (await state(page)).beat === 'alone'; i++) await advance(page, 0.5);
    expect(await state(page)).toMatchObject({ beat: 'marci', sequence: 'arrival' });
    expect((await figure(page)).z).toBeGreaterThan(17);
    await shot(page, '8-talalkozas');
    await listen(page, GREETING);
    await page.evaluate(() => (window as any).__game.teleport(7, 2, 3.1));
    for (let i = 0; i < 90 && !(await state(page) as any).tea; i++) await advance(page, 0.5);
    expect((await state(page) as any).tea).toBe(true);
    expect(errors).toEqual([]);
  });

  test('Marci bácsi kabát nélkül nem engedi ki, kabátban kimennek', async ({ page }) => {
    test.setTimeout(150_000);
    const errors = await begin(page);
    const front = async () => (await state(page)).doors['front'];
    const tryDoor = async () => { await look(page, 6, 7.7, [6, 1.1, 9]); await page.keyboard.press('KeyE'); await advance(page, 1.5); };
    await page.evaluate(() => (window as any).__game.skipTo('marci'));
    await opened(page);
    await page.evaluate(() => (window as any).__game.teleport(5.6, 6, 0));
    expect(await state(page)).toMatchObject({ coat: false });
    await listen(page, GREETING);
    await page.evaluate(() => (window as any).__game.teleport(7, 2, 3.1));
    for (let i = 0; i < 90 && (await figure(page)).phase !== 'post'; i++) await advance(page, 0.5);
    await advance(page, 8);

    // Csukva marad, és rászól.
    expect(await front()).toBeLessThan(0.1);
    await tryDoor();
    expect(await front()).toBeLessThan(0.1);
    await expect(page.locator('.subtitle')).toContainText(TEXTS2['marci.coat']!);
    await advance(page, 8);

    // A „Menjünk.” után is megvárja.
    const him = await figure(page), choices = page.locator('.choices li');
    await look(page, 7.2, 2.4, [him.x, 1.55, him.z]);
    await page.keyboard.press('KeyE');
    await advance(page, 0.2);
    await choices.filter({ hasText: TEXTS2['m.go']! }).waitFor();
    await page.keyboard.press(`Digit${await choices.count()}`);
    for (let k = 0; k < 80 && (await state(page) as any).beat !== 'search'; k++) { await page.keyboard.press('KeyE'); await advance(page, 0.3); }
    await expect.poll(async () => { await advance(page, 0.25); return page.locator('.subtitle').textContent(); }, { timeout: 15_000, intervals: [30] }).toContain(TEXTS2['marci.coat']!);
    await advance(page, 6);
    expect(await state(page)).toMatchObject({ beat: 'search', coat: false });
    expect((await figure(page)).phase).toBe('post');

    // A kabát a fogason.
    await look(page, 5.7, 5.2, [6.8, 1.3, 5.2]);
    await expect(page.locator('.crosshair')).toContainText(TEXTS2['action.coat']!);
    await shot(page, '9-kabat');
    await page.keyboard.press('KeyE');
    await advance(page, 0.2);
    expect(await state(page)).toMatchObject({ coat: true });
    await shot(page, '10-ures-fogas');
    await page.evaluate(() => (window as any).__game.teleport(6.6, 7.4, 0));
    for (let i = 0; i < 80 && (await figure(page)).phase !== 'yard'; i++) await advance(page, 0.5);
    expect((await figure(page)).phase).toBe('yard');
    expect(errors).toEqual([]);
  });

  test('nyitva maradt ajtón sem lehet kabát nélkül kimenni', async ({ page }) => {
    const errors = await begin(page);
    await page.evaluate(() => (window as any).__game.skipTo('marci'));
    await opened(page);
    // Az ajtó mellett állva Marci bácsi nyitva hagyja.
    await page.evaluate(() => (window as any).__game.teleport(5.4, 8.2, 0));
    await listen(page, GREETING);
    for (let i = 0; i < 90 && (await figure(page)).phase !== 'post'; i++) await advance(page, 0.5);
    expect((await state(page)).doors['front']).toBeGreaterThan(0.5);
    await page.evaluate((z) => (window as any).__game.teleport(6, z - 0.4, Math.PI), C.coat.line);
    await page.keyboard.down('KeyW');
    await advance(page, 2);
    await page.keyboard.up('KeyW');
    expect((await state(page)).z).toBeLessThanOrEqual(C.coat.line);
    await expect(page.locator('.subtitle')).toContainText(TEXTS2['marci.coat']!);
    expect(errors).toEqual([]);
  });

  test('nyitott ajtónál nem csenget', async ({ page }) => {
    const errors = await begin(page);
    await coming(page);
    await look(page, 6, 7.7, [6, 1.1, 9]);
    await page.keyboard.press('KeyE');
    await advance(page, 1.5);
    expect((await state(page)).doors['front']).toBeGreaterThan(0.5);
    for (let i = 0; i < 120 && (await state(page)).beat === 'alone'; i++) await advance(page, 0.5);
    expect(await state(page)).toMatchObject({ beat: 'marci', sequence: 'arrival' });
    expect((await figure(page)).z).toBeCloseTo(C.door.z, 1);
    expect((await state(page)).doors['front']).toBeGreaterThan(0.5);
    expect(errors).toEqual([]);
  });

  test('az udvaron, Marci bácsi mellett is belefér a rajzolási keretbe', async ({ page }) => {
    const errors = await begin(page, 'medium');
    await page.evaluate(() => (window as any).__game.skipTo('search'));
    await opened(page);
    for (const [x, z, yaw, pitch] of [[7.6, 17, 0.25, -0.35], [6.8, 13.6, 0.4, -0.9], [6.5, 20, 0, 0]] as const) {
      await page.evaluate(([a, b, c, d]) => { const g = (window as any).__game; g.teleport(a, b, c); g.look(c, d); g.advance(0.3); }, [x, z, yaw, pitch] as const);
      await nextFrame(page);
      await page.waitForTimeout(600);
      await nextFrame(page);
      const { calls, triangles } = await state(page);
      expect(calls).toBeLessThanOrEqual(BUDGET.calls);
      expect(triangles).toBeLessThanOrEqual(BUDGET.triangles);
    }
    await shot(page, '7-udvar');
    expect(errors).toEqual([]);
  });

  test('a menüből is indítható, rákérdezés után', async ({ page }) => {
    const errors = await begin(page);
    await expect(page.getByRole('button', { name: TEXTS2['menu.chapter2']! })).toBeHidden();
    await page.evaluate(() => (window as any).__game.skipTo('alone'));
    await opened(page);
    await page.evaluate(() => (window as any).__game.findClue('bejgli')); // a nyom ment
    await advance(page, 0.2);
    await load(page);
    await page.getByRole('button', { name: TEXTS2['menu.chapter2']! }).click({ timeout: 40_000 });
    await expect(page.getByText('Az eddigi mentés elvész.')).toBeVisible();
    await page.getByRole('button', { name: 'Igen' }).click();
    await opened(page);
    expect(await state(page)).toMatchObject({ beat: 'call' });
    expect((await state(page)).clues.length).toBeGreaterThanOrEqual(10);
    expect(errors).toEqual([]);
  });
});
