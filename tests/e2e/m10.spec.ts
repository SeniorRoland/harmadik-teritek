import { expect, type Page, test } from './fixtures';
import { CHAPTER2 as C, GROUND, MEASURE } from '../../src/config';
import { TEXTS2 } from '../../src/story/chapter2/texts.hu';
import { partsOf } from '../../src/ui/SubtitleQueue';
import { arrivalPrints, WalkPrints } from '../../src/world/Footprints';
import { thingTargets } from '../../src/world/propLayout';
import { advance, begin, load, nextFrame, press, state } from './helpers';

const now = (page: Page) => state(page) as Promise<any>;
const figure = (page: Page) => page.evaluate(() => (window as any).__game.figure());
const look = (page: Page, x: number, z: number, at: readonly [number, number, number]) => page.evaluate(([px, pz, tx, ty, tz]) => {
  const g = (window as any).__game, yaw = Math.atan2(px - tx, pz - tz);
  g.teleport(px, pz, yaw);
  g.advance(0.05);
  g.look(yaw, Math.atan2(ty - g.state().eyeY, Math.hypot(tx - px, tz - pz)));
  g.advance(0.05);
}, [x, z, ...at] as const);
const opened = (page: Page) => expect.poll(async () => { await advance(page, 0.5); return (await now(page)).opening; }, { timeout: 40_000 }).toBe(false);
const search = async (page: Page) => { const errors = await begin(page); await page.evaluate(() => (window as any).__game.skipTo('search')); await opened(page); return errors; };
const until = async (page: Page, phase: string, steps = 160) => { for (let i = 0; i < steps && (await figure(page)).phase !== phase; i++) await advance(page, 0.5); expect((await figure(page)).phase).toBe(phase); };
const hears = (page: Page, id: string) => expect.poll(async () => { await advance(page, 0.25); return page.locator('.subtitle').textContent(); }, { timeout: 30_000, intervals: [20] }).toContain(partsOf(TEXTS2[id]!)[0]!);
const shot = async (page: Page, name: string) => { await nextFrame(page); await page.screenshot({ path: `test-results/m10-${name}.png` }); };
const place = (id: string): [number, number, number] => { const { box: b } = thingTargets().find((t) => t.thing === id)!; return [(b.x0 + b.x1) / 2, Math.min(1.2, (b.y0 + b.y1) / 2), (b.z0 + b.z1) / 2]; };
const word = (page: Page) => page.locator('.crosshair');
const SHED = place('woodshed'), WELL = place('well');

/** A sarokhoz tolja a lécet; az első mérésnél egérrel, a másodiknál billentyűvel. */
const measure = async (page: Page, mouse: boolean) => {
  await expect(word(page)).toContainText(TEXTS2['action.measure']!);
  await page.keyboard.press('KeyE');
  await advance(page, MEASURE.lowerTime + 0.2);
  const { ruler, measuring, yaw } = await now(page);
  expect(measuring).toBe('sliding');
  if (mouse) {
    await page.mouse.move(600, 300);
    for (let i = 1; i <= 80 && (await now(page)).measuring === 'sliding'; i++) await page.mouse.move(600 - Math.sign(ruler) * i * 7, 300);
  } else {
    const key = ruler > 0 ? 'KeyA' : 'KeyD';
    await page.keyboard.down(key);
    for (let i = 0; i < 80 && (await now(page)).measuring === 'sliding'; i++) await advance(page, 0.05);
    await page.keyboard.up(key);
  }
  expect(await now(page)).toMatchObject({ measuring: 'reading', yaw });
};

test.describe('M10: keresés és mérés', () => {
  test('fáskamra és kút: Marci bácsi elöl megy, megvárja a játékost, és szól', async ({ page }) => {
    test.setTimeout(150_000);
    const errors = await search(page);
    await page.evaluate(() => (window as any).__game.teleport(1, 11, 1.57));
    await until(page, 'shed');
    // Amíg Dani nem nézte meg a helyet, nem indul tovább.
    await advance(page, 30);
    expect((await figure(page)).phase).toBe('shed');
    await look(page, SHED[0], 8, SHED);
    await expect(word(page)).toContainText('Megnéz');
    await shot(page, '1-faskamra');
    await page.keyboard.press('KeyE');
    await hears(page, 'clue.woodshed.say');
    expect((await now(page)).clues).toContain('woodshed');
    await hears(page, 'search.marci1');
    await hears(page, 'search.marci2');
    for (let i = 0; i < 30 && (await figure(page)).phase !== 'toWell'; i++) await advance(page, 0.5);

    // Aki elé áll, azt megvárja, utána továbbmegy.
    await advance(page, 4);
    await page.evaluate(() => { const g = (window as any).__game, f = g.figure(); g.teleport(f.x + Math.sin(f.yaw) * 0.9, f.z + Math.cos(f.yaw) * 0.9, 0); });
    await advance(page, 1.5);
    const stopped = await figure(page);
    await advance(page, 1.5);
    expect((await figure(page)).x).toBeCloseTo(stopped.x, 1);
    // Nem áll ott örökké: egy idő után kikerüli.
    await advance(page, 8);
    const beyond = await figure(page);
    expect(Math.hypot(beyond.x - stopped.x, beyond.z - stopped.z)).toBeGreaterThan(1);
    await page.evaluate(() => (window as any).__game.teleport(10.4, 16.2, 3.9));
    await until(page, 'well');
    await look(page, 11, 17, WELL);
    await expect(word(page)).toContainText('Megnéz');
    await shot(page, '2-kut');
    await page.keyboard.press('KeyE');
    await hears(page, 'clue.well.say');
    await hears(page, 'search.marci3');
    await hears(page, 'search.dani');
    expect(await now(page)).toMatchObject({ beat: 'search', frozen: false });

    // Itt is lehet kérdezni, amíg meg nem jön a hókotró. A megkezdett beszélgetést az sem szakítja félbe.
    const him = await figure(page);
    await look(page, him.x - 1.2, him.z - 1.2, [him.x, 1.2, him.z]);
    for (let i = 0; i < 20 && !(await word(page).textContent())?.includes(TEXTS2['action.talk']!); i++) { await advance(page, 0.25); await nextFrame(page); }
    await expect(word(page)).toContainText(TEXTS2['action.talk']!);
    await page.keyboard.press('KeyE');
    await advance(page, 25);
    await expect(page.locator('.choices')).toBeVisible();
    expect(await now(page)).toMatchObject({ beat: 'search' });
    expect(errors).toEqual([]);
  });

  test('a két csizmanyom megmérhető és összevethető, utána rá lehet kérdezni', async ({ page }) => {
    test.setTimeout(150_000);
    const errors = await search(page);
    await page.evaluate(() => (window as any).__game.teleport(9.5, 19, 0));
    const old = arrivalPrints().filter((p) => p.side === -1)[4]!, boots = new WalkPrints('marci');
    boots.trail(C.fromGate, 0.6);
    const fresh = boots.prints.filter((p) => p.side === -1 && p.z > 17 && p.z < 21)[1]!;
    await look(page, old.x - 0.8, old.z + 0.3, [old.x, GROUND.level, old.z]);
    // E-vel félbehagyható.
    await page.keyboard.press('KeyE');
    await advance(page, 1.2);
    await page.keyboard.press('KeyE');
    await advance(page, 1.2);
    expect(await now(page)).toMatchObject({ measuring: 'off' });
    await measure(page, true);
    await hears(page, 'measure.old');
    await shot(page, '3-meres');
    await advance(page, 12);
    expect(await now(page)).toMatchObject({ measuring: 'off' });
    expect((await now(page)).clues).not.toContain('bootPrint');

    await look(page, fresh.x + 0.8, fresh.z + 0.3, [fresh.x, GROUND.level, fresh.z]);
    await measure(page, false);
    await hears(page, 'measure.marci');
    await hears(page, 'clue.bootPrint.say');
    await advance(page, 1);
    expect(await now(page)).toMatchObject({ measuring: 'comparing' });
    await shot(page, '4-osszevetes');
    await advance(page, 20);
    expect(await now(page)).toMatchObject({ measuring: 'off' });
    expect((await now(page)).clues).toContain('bootPrint');
    // A megmért csizmanyom már nem ajánlja fel magát.
    await look(page, old.x - 0.8, old.z + 0.3, [old.x, GROUND.level, old.z]);
    await expect(word(page)).not.toContainText(TEXTS2['action.measure']!);

    await until(page, 'shed');
    const him = await figure(page);
    await look(page, him.x + 1.3, him.z + 1.3, [him.x, 1.2, him.z]);
    await page.keyboard.press('KeyE');
    await advance(page, 0.3);
    await expect(page.locator('.choices')).toContainText(TEXTS2['m.boots']!);
    expect(errors).toEqual([]);
  });

  test('betöltés után a kút felé folytatják', async ({ page }) => {
    test.setTimeout(120_000);
    const errors = await search(page);
    await page.evaluate(() => { const g = (window as any).__game; g.teleport(1, 11, 1.57); g.findClue('woodshed'); g.advance(0.2); });
    await load(page);
    await press(page, 'Folytatás');
    await opened(page);
    expect(await now(page)).toMatchObject({ beat: 'search', coat: true, tea: true });
    expect((await figure(page)).phase).toBe('toWell');
    expect((await now(page)).bootPrints).toBeGreaterThan(50);
    await until(page, 'well');
    expect(errors).toEqual([]);
  });
});
