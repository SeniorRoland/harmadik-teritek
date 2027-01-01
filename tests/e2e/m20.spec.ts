import { CHAPTER3, CHAPTER4 as C, GROUND, MINE as M } from '../../src/config';
import { TEXTS4 } from '../../src/story/chapter4/texts.hu';
import { mineRoad } from '../../src/world/mine/plan';
import { expect, type Page, test } from './fixtures';
import { advance, load, press, state, watchErrors } from './helpers';

type Spot = readonly [number, number];
const now = (page: Page) => state(page) as Promise<any>;
const mine = (page: Page) => page.evaluate(() => (window as any).__game.mine()) as Promise<any>;
const said = (page: Page) => page.locator('.subtitle').textContent();
const first = (id: string) => TEXTS4[id]!.split('\n')[0]!;
const opened = (page: Page) => expect.poll(async () => { await advance(page, 0.2); return (await now(page)).opening; }, { timeout: 60_000 }).toBe(false);

async function start(page: Page, beat: string): Promise<string[]> {
  const errors = watchErrors(page);
  await load(page);
  await press(page, 'Új játék');
  await page.evaluate((b) => (window as any).__game.skipTo(b), beat);
  await opened(page);
  return errors;
}
/** Valódi járás lenyomott W-vel, a pontokon át. Visszaadja a közben kiírt mondatokat. */
async function go(page: Page, ...path: Spot[]): Promise<string[]> {
  await page.keyboard.down('KeyW');
  const { stuck, lines } = await page.evaluate((points) => {
    const g = (window as any).__game, lines: string[] = [];
    for (const [x, z] of points) for (let i = 0; ; i++) {
      const s = g.state(), text = document.querySelector('.subtitle')?.textContent;
      if (text && lines.at(-1) !== text) lines.push(text);
      if (Math.hypot(x - s.x, z - s.z) < 0.15) break;
      if (i > 1500) return { stuck: `${x}; ${z}, itt áll: ${s.x}; ${s.z}`, lines };
      g.look(Math.atan2(s.x - x, s.z - z), -0.1);
      g.advance(0.05);
    }
    dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyW' }));
    g.advance(0.5);
    return { stuck: '', lines };
  }, path);
  await page.keyboard.up('KeyW');
  expect(stuck, 'nem ért oda').toBe('');
  return lines;
}
async function door(page: Page, id: string): Promise<void> {
  const d = M.doors.find((x) => x.id === id)!;
  await page.evaluate(([x, y, z]) => { const g = (window as any).__game, s = g.state(); g.look(Math.atan2(s.x - x, s.z - z), Math.atan2(y - s.eyeY, Math.hypot(x - s.x, z - s.z))); g.advance(0.1); }, [d.x, (d.y ?? 0) + 1.1, d.z] as const);
  await expect(page.locator('.crosshair')).toContainText('Kinyit');
  await page.keyboard.press('KeyE');
  await advance(page, 1.6);
  expect(Math.abs((await now(page)).doors[id])).toBeGreaterThan(0.5);
}

test.describe('M20: az üzem', () => {
  test('az erdei úttól a konténerig végigjárható, és a fejezet véget ér', async ({ page }) => {
    test.setTimeout(240_000);
    const errors = await start(page, 'road');
    expect(await mine(page)).toMatchObject({ away: true, phone: true });
    const road: Spot[] = [];
    for (let x = C.start.x + 3; x < M.gate.x - 1; x += 3) road.push([x, mineRoad(x)]);
    const lines = await go(page, ...road, [M.gate.x, M.gate.z], [M.gate.x + 3, M.gate.z]);
    for (const id of ['road.start', 'road.think', 'road.plow']) expect(lines.join(' '), id).toContain(first(id));
    expect((await now(page)).beat).toBe('yard');
    await expect.poll(async () => { await advance(page, 0.5); return said(page); }).toContain(first('yard.first'));

    // Az üzemépület: folyosó, lámpakamra, lépcső, diszpécserszoba.
    await go(page, [286, 0], [288.55, -8.8]);
    await door(page, 'mine-front');
    await go(page, [288.55, -11.4]);
    expect((await now(page)).beat).toBe('lamps');
    await go(page, [288.3, -15.5]);
    await door(page, 'mine-lamps');
    expect((await go(page, [285.6, -15.5], [285.2, -13.6])).join(' ') + await said(page)).toContain('A sisakok és a lámpák');
    // A lámpakamra nyomai nélkül Dani nem megy be: azokat az M21 tesztje keresi meg.
    await page.evaluate(() => { for (const id of ['keyHook', 'lampBook', 'board']) (window as any).__game.findClue(id); });
    expect((await now(page)).beat).toBe('dispatch');
    await expect.poll(async () => { await advance(page, 2); return said(page); }, { timeout: 40_000 }).toBe('');
    await go(page, [285.6, -15.5], [288.4, -15.5], [288.55, -16.9], [290.2, -17.07], [296.05, -17.07]);
    await door(page, 'mine-dispatch');
    await go(page, [296.05, -15.4]);
    expect((await mine(page)).room).toBe('mine:dispatch');
    expect((await mine(page)).flags).toContain('seen.seal');

    // A diszpécserszoba rejtvényeit az M22 tesztje oldja meg; itt csak a kérdésre felel.
    await page.evaluate(() => { for (const id of ['tape', 'mineMap']) (window as any).__game.findClue(id); });
    await expect.poll(async () => { await advance(page, 1); return page.locator('ol.choices li').count(); }, { timeout: 40_000 }).toBe(3);
    await page.keyboard.press('Digit3');
    await expect.poll(async () => { await advance(page, 2); return (await mine(page)).flags; }, { timeout: 60_000 }).toContain('pumps.go');

    // Le, ki az udvarra, át a konténerbe, amelyet Gábor nyitva hagyott.
    await go(page, [296.05, -17.07], [290.2, -17.07], [288.55, -16.9], [288.55, -8.8], [291.75, -4], [291.75, 11], [291.75, 13.2]);
    expect((await now(page)).beat).toBe('office');
    // Gábor és a keresés az M23 tesztjeié; itt az udvar túlsó végéig megy.
    await page.evaluate(() => (window as any).__game.skipTo('chase'));
    await opened(page);
    await page.evaluate(({ x, z }) => (window as any).__game.teleport(x, z, 0, 0), C.places.signal);
    // Itt nem jelöli meg a jelet: Dani magától megtalálja.
    // Kis lépésekkel: öt másodperces ugrással már a zárójelenet végén járna, és a felirat eltűnne, mire megnézi.
    await expect.poll(async () => { await advance(page, 1); return (await now(page)).beat; }, { timeout: 60_000 }).toBe('end');
    await advance(page, C.end.title + 0.5);
    await expect(page.getByText(TEXTS4['title.chapter4']!)).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('félúton fehér fény halad a fák közt, aztán eltűnik', async ({ page }) => {
    const errors = await start(page, 'road');
    const x = C.wanderer.from + 1;
    expect((await mine(page)).wanderer).toBe(false);
    await page.evaluate(([a, b, y]) => { const g = (window as any).__game; g.teleport(a, b, 0, y); g.advance(2); }, [x, mineRoad(x), GROUND.level] as const);
    expect((await mine(page)).wanderer).toBe(true);
    await advance(page, C.wanderer.time);
    expect((await mine(page)).wanderer).toBe(false);
    expect(errors).toEqual([]);
  });

  test('a kapun nem lehet visszamenni, és az aknát meg lehet nézni', async ({ page }) => {
    const errors = await start(page, 'yard');
    await go(page, [279, 3]);
    await page.keyboard.down('KeyW');
    await page.evaluate(() => { const g = (window as any).__game; g.look(Math.PI / 2, 0); g.advance(6); });
    await page.keyboard.up('KeyW');
    expect((await now(page)).x).toBeGreaterThan(M.gate.x - 0.1);
    await expect.poll(async () => { await advance(page, 0.5); return said(page); }).toContain(first('yard.back'));
    const { x, z, base, collar } = M.tower;
    await expect.poll(async () => { await advance(page, 1); return said(page); }, { timeout: 30_000 }).toBe('');
    await page.evaluate(([a, b, y, t]) => { const g = (window as any).__game; g.teleport(a, b, 0, y); g.look(0, t); g.advance(0.2); }, [x, z + base + 0.5, GROUND.level, -Math.atan2(1.7 - collar.height, base + 0.5)] as const);
    await expect(page.locator('.crosshair')).toContainText('Megnéz');
    await page.keyboard.press('KeyE');
    await expect.poll(async () => { await advance(page, 0.5); return said(page); }).toContain(first('shaft.closed'));
    expect(errors).toEqual([]);
  });

  test('mentés után az üzemben folytatódik, nyitott ajtóval, és a menüből is indítható', async ({ page }) => {
    const errors = await start(page, 'yard');
    await go(page, [286, 0], [288.55, -8.8]);
    await door(page, 'mine-front');
    await go(page, [288.55, -12]);
    await expect.poll(async () => { await advance(page, 0.5); return page.evaluate(() => JSON.parse(localStorage.getItem('harmadik-teritek:save:v1')!).version); }).toBe(4);
    await load(page);
    await expect(page.getByRole('button', { name: '4. fejezet' })).toBeVisible();
    await press(page, 'Folytatás');
    await opened(page);
    const s = await now(page);
    expect(s).toMatchObject({ beat: 'lamps' });
    expect(Math.abs(s.doors['mine-front'])).toBeGreaterThan(0.5);
    expect(s.z).toBeLessThan(-10);
    expect((await mine(page)).away).toBe(true);
    expect(errors).toEqual([]);
  });

  test('a 3. fejezet címe után az erdei út jön, a megtalált nyomokkal; a 4. fejezet vége a főmenü', async ({ page }) => {
    const errors = await start(page, 'glasses');
    await expect.poll(async () => { await advance(page, 1); return (await now(page)).beat; }, { timeout: 60_000 }).toBe('road');
    await opened(page);
    expect(await mine(page)).toMatchObject({ away: true, phone: true });
    expect((await now(page)).clues).toEqual(expect.arrayContaining(['diary', 'sign', 'glasses']));
    const reloaded = page.waitForEvent('load', { timeout: 60_000 });
    await page.evaluate(() => (window as any).__game.skipTo('signal'));
    await opened(page);
    await page.evaluate(() => (window as any).__game.findClue('signals'));
    await expect.poll(async () => { await advance(page, 1); return (await now(page)).beat; }, { timeout: 30_000 }).toBe('end');
    await advance(page, C.end.leave + 1).catch(() => {});
    await reloaded;
    await expect(page.getByRole('button', { name: '4. fejezet' })).toBeVisible({ timeout: 40_000 });
    await expect(page.getByRole('button', { name: 'Folytatás' })).toBeHidden();
    expect(errors).toEqual([]);
  });

  test('a menü 4. fejezet gombja az erdei úton kezd', async ({ page }) => {
    const errors = watchErrors(page);
    await page.addInitScript(() => localStorage.setItem('harmadik-teritek:reached', '4'));
    await load(page);
    await page.getByRole('button', { name: '4. fejezet' }).click();
    const next = page.getByRole('button', { name: 'Tovább' });
    if (await next.isVisible()) await next.click();
    await opened(page);
    expect(await now(page)).toMatchObject({ beat: 'road' });
    expect((await mine(page)).away).toBe(true);
    expect(errors).toEqual([]);
  });

  test('sötét épületben, lekapcsolt telefonnal a súgó kiemeli a gombot', async ({ page }) => {
    const errors = await start(page, 'lamps'), due = page.locator('.keys .due');
    expect((await mine(page)).phone).toBe(true);
    await page.keyboard.press('KeyQ');
    await advance(page, CHAPTER3.darkHint + 1);
    await expect(due).toContainText('Felkapcsol');
    await page.keyboard.press('KeyQ');
    await advance(page, 0.2);
    await expect(due).toHaveCount(0);
    expect(errors).toEqual([]);
  });
});
