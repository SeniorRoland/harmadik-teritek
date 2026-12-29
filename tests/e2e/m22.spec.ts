import { CHAPTER4 as C, GROUND, MINE as M } from '../../src/config';
import { counterAt } from '../../src/story/chapter4/puzzles/tape';
import { TEXTS4 } from '../../src/story/chapter4/texts.hu';
import { LEDGER } from '../../src/world/mine/ledger';
import { spotBoxes } from '../../src/world/mine/pieces';
import { expect, type Page, test } from './fixtures';
import { advance, load, press, state, watchErrors } from './helpers';

const now = (page: Page) => state(page) as Promise<any>;
const mine = (page: Page) => page.evaluate(() => (window as any).__game.mine()) as Promise<any>;
const said = (page: Page) => page.locator('.subtitle').textContent();
const first = (id: string) => TEXTS4[id]!.split('\n')[0]!;
const hears = (page: Page, id: string) => expect.poll(async () => { await advance(page, 0.5); return said(page); }, { timeout: 30_000 }).toContain(first(id));
const quiet = (page: Page) => expect.poll(async () => { await advance(page, 1); return said(page); }, { timeout: 40_000 }).toBe('');
const UP = 3.3;

async function start(page: Page, beat = 'dispatch'): Promise<string[]> {
  const errors = watchErrors(page);
  await load(page);
  await press(page, 'Új játék');
  await page.evaluate((b) => (window as any).__game.skipTo(b), beat);
  await opened(page);
  return errors;
}
const opened = (page: Page) => expect.poll(async () => { await advance(page, 0.2); return (await now(page)).opening; }, { timeout: 60_000 }).toBe(false);
/** Megáll a tárgy előtt, és a közepére néz. */
async function face(page: Page, spot: string, x: number, z: number, y = UP, word = 'Megnéz'): Promise<void> {
  const { box: b } = spotBoxes().find((s) => s.spot === spot)!;
  await page.evaluate(([x, z, y, a, h, c]) => {
    const g = (window as any).__game;
    g.teleport(x, z, 0, y);
    // A fej előrébb van a testnél, ezért kétszer céloz.
    for (let i = 0; i < 2; i++) { const s = g.state(); g.look(Math.atan2(s.x - a, s.z - c), Math.atan2(h - s.eyeY, Math.hypot(a - s.x, c - s.z))); g.advance(0.2); }
  }, [x, z, y, (b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, (b.z0 + b.z1) / 2] as const);
  expect((await mine(page)).target).toBe(spot);
  await expect(page.locator('.crosshair')).toContainText(word);
}
const flip = async (page: Page, id: string) => { await face(page, `switch:${id}`, M.power.x - 1.15, M.power.z, 0, TEXTS4['action.switch']!); await page.keyboard.press('KeyE'); };
const recorder = (page: Page, word: string) => face(page, 'recorder', M.recorder.x - 1.3, M.recorder.z, UP, word);
/** Lenyomva tartott billentyűvel odateker. */
async function wind(page: Page, to: number): Promise<void> {
  for (let i = 0; i < 40; i++) {
    const gap = to - (await mine(page)).recorder.counter;
    if (Math.abs(gap) <= 1) return;
    const key = gap < 0 ? 'KeyA' : 'KeyD';
    await page.keyboard.down(key);
    // Rövid nyomásokkal lassan megy, így a cél közelében is meg lehet állni.
    await advance(page, Math.abs(gap) > 70 ? 2 : Math.abs(gap) > 12 ? 0.8 : Math.min(0.4, Math.abs(gap) / 10));
    await page.keyboard.up(key);
    await advance(page, 0.05);
  }
  throw new Error(`Nem ért oda: ${to}`);
}
async function mark(page: Page, chamber: number): Promise<void> {
  const box = (await page.locator('.ledger').boundingBox())!, dot = (await page.locator('.ledger .pointer').boundingBox())!, a = LEDGER.mineMap.areas[chamber]!;
  await page.evaluate(([dx, dy]) => document.dispatchEvent(new MouseEvent('mousemove', { movementX: dx, movementY: dy, bubbles: true })), [box.x + box.width * (a.x + a.w / 2) - dot.x, box.y + box.height * (a.y + a.h / 2) - dot.y] as const);
  await page.keyboard.press('KeyE');
}

test.describe('M22: a diszpécserszoba', () => {
  test('áram, magnó, térkép és következtetés: mindegyik megoldható, és utána elindulnak a szivattyúk', async ({ page }) => {
    test.setTimeout(240_000);
    const errors = await start(page);
    // Áram nélkül a magnó csak egy gép.
    await recorder(page, 'Megnéz');
    await page.keyboard.press('KeyE');
    await hears(page, 'dispatch.reel');
    await hears(page, 'power.look');
    expect((await mine(page)).recorder.at).toBe(false);
    await quiet(page);

    // A kapcsolótábla: túl sok, látszik az udvarról, végül jó.
    await flip(page, 'machines');
    await hears(page, 'power.trip');
    expect((await mine(page)).switches).toMatchObject({ yard: true, machines: false });
    await advance(page, M.power.trip + 0.5);
    await flip(page, 'upper');
    await hears(page, 'power.window');
    await advance(page, M.power.bulb.time + 0.5);
    await flip(page, 'yard');
    await flip(page, 'machines');
    await hears(page, 'power.done');
    expect((await mine(page)).switches).toMatchObject({ yard: false, machines: true, upper: false });
    await quiet(page);

    // Az eseménynapló adja a számláló ütemét.
    await face(page, 'eventLog', M.books.eventLog.x - 0.7, M.books.eventLog.z);
    await page.keyboard.press('KeyE');
    expect((await mine(page)).ledger).toBe('eventLog');
    await hears(page, 'dispatch.log');
    await quiet(page);
    await page.keyboard.press('Tab');

    // A magnó: zúgás, majd a három rész.
    await recorder(page, TEXTS4['action.rewind']!);
    await page.keyboard.press('KeyE');
    await quiet(page);
    expect((await mine(page)).recorder).toMatchObject({ at: true, counter: C.tape.start });
    await expect(page.locator('.keys')).toContainText('Tekerés');
    await wind(page, 540);
    await page.keyboard.press('KeyE');
    await hears(page, 'tape.noise');
    await quiet(page);
    for (const [time, id] of [['18:52', '1852'], ['19:10', '1910'], ['21:32', '2132']] as const) {
      await wind(page, counterAt(time));
      await page.keyboard.press('KeyE');
      await hears(page, `tape.${id}.1`);
      // Amit még nem hallott, azt nem ugorja át.
      await expect(page.locator('.keys')).not.toContainText('Tovább');
      await hears(page, `tape.after${id}`);
      expect((await mine(page)).heard).toContain(id);
      await quiet(page);
    }
    await expect(page.locator('.keys')).toContainText(TEXTS4['action.record']!);
    await page.keyboard.press('KeyE');
    expect((await now(page)).clues).toContain('tape');

    // A következtetés: magától kérdez, és mindhárom válasz ott van.
    await hears(page, 'theory.ask');
    await expect.poll(async () => { await advance(page, 0.5); return page.locator('ol.choices li').count(); }, { timeout: 30_000 }).toBe(3);
    for (const id of ['knew', 'tricked', 'open']) await expect(page.getByText(TEXTS4[`theory.${id}`]!)).toBeVisible();
    await page.keyboard.press('Digit2');
    await hears(page, 'theory.tricked.after');
    expect((await mine(page)).flags).toContain('theory.tricked');
    await quiet(page);
    expect((await now(page)).beat).toBe('dispatch');

    // A térkép: rossz kamra, aztán a III.
    await face(page, 'mineMap', M.map.x + 1.7, M.map.z);
    await page.keyboard.press('KeyE');
    await hears(page, 'mineMap.look');
    await quiet(page);
    await mark(page, 1);
    await hears(page, 'mineMap.second');
    expect((await now(page)).clues).not.toContain('mineMap');
    await quiet(page);
    await mark(page, 2);
    await hears(page, 'clue.mineMap.say');
    await expect(page.locator('.ledger .solved')).toHaveCount(1);
    await page.keyboard.press('Tab');

    // Gábor átmegy a gépházba, aztán nyitva marad a konténere.
    await expect.poll(async () => { await advance(page, 1); return (await now(page)).beat; }, { timeout: 40_000 }).toBe('pumps');
    await advance(page, C.pumps.cross + 1);
    const from = (await mine(page)).gabor;
    expect(from).toBeDefined();
    await advance(page, 5);
    expect((await mine(page)).gabor.x).toBeGreaterThan(from.x + 3);
    await expect.poll(async () => { await advance(page, 1); return (await mine(page)).gabor; }, { timeout: 30_000 }).toBeUndefined();
    for (const id of ['caption.pumps', 'pumps.start', 'caption.signal', 'pumps.go']) await hears(page, id);
    expect(Math.abs((await now(page)).doors['mine-container'])).toBeGreaterThan(0.5);
    // A táblán hiába keresné a szivattyúkat.
    await quiet(page);
    await flip(page, 'yard');
    await hears(page, 'power.pumps');
    expect((await mine(page)).switches).toMatchObject({ yard: false });
    expect(errors).toEqual([]);
  });

  test('a konténer a szivattyúkig zárva marad, utána bemehet', async ({ page }) => {
    const errors = await start(page);
    // Beszéd közben nem szól közbe.
    await quiet(page);
    const door = M.doors.find((d) => d.id === 'mine-container')!;
    await page.evaluate(([x, z, y]) => { const g = (window as any).__game; g.teleport(x, z - 1, Math.PI, y); g.look(Math.PI, -0.2); g.advance(0.2); }, [door.x, door.z, GROUND.level] as const);
    expect((await mine(page)).target).toBe('mine-container');
    await page.keyboard.press('KeyE');
    await hears(page, 'office.notYet');
    expect(Math.abs((await now(page)).doors['mine-container'])).toBeLessThan(0.05);
    // Útközben betöltve is ott folytatja, ahol tartott.
    const key = 'harmadik-teritek:save:v1', half = C.pumps.cross + 5;
    await page.evaluate(([k, t]) => { const s = JSON.parse(localStorage.getItem(k)!), { story } = s; Object.assign(story, { beat: 'pumps', beatSeconds: t, clues: [...story.clues, 'tape', 'mineMap'], flags: { ...story.flags, 'theory.open': true }, switches: { ...story.switches, yard: false, machines: true } }); localStorage.setItem(k, JSON.stringify(s)); }, [key, half] as const);
    await load(page);
    await press(page, 'Folytatás');
    await opened(page);
    expect((await mine(page)).gabor?.x).toBeGreaterThan(C.pumps.gabor.path[1]!.x + 0.5);
    expect(Math.abs((await now(page)).doors['mine-container'])).toBeGreaterThan(0.5);
    await expect.poll(async () => { await advance(page, 2); return (await mine(page)).flags; }, { timeout: 60_000 }).toContain('pumps.go');
    await page.evaluate(({ x, z }) => (window as any).__game.teleport(x, z, 0, 0), C.places.office);
    await advance(page, 0.5);
    expect((await now(page)).beat).toBe('office');
    expect(errors).toEqual([]);
  });

  test('mentés után a kapcsolók, a számláló és a meghallgatott részek megmaradnak', async ({ page }) => {
    const errors = await start(page);
    await flip(page, 'yard');
    await flip(page, 'machines');
    await hears(page, 'power.done');
    await quiet(page);
    await recorder(page, TEXTS4['action.rewind']!);
    await page.keyboard.press('KeyE');
    await quiet(page);
    await wind(page, counterAt('18:52'));
    await page.keyboard.press('KeyE');
    await hears(page, 'tape.after1852');
    await quiet(page);
    // Másodszorra már léptethető.
    await wind(page, counterAt('18:52'));
    await page.keyboard.press('KeyE');
    await hears(page, 'tape.1852.1');
    await expect(page.locator('.keys')).toContainText('Tovább');
    for (let i = 0; i < 3; i++) { await page.keyboard.press('KeyE'); await advance(page, 0.2); }
    await advance(page, 1);
    expect((await mine(page)).recorder.running).toBe(false);
    await page.keyboard.press('Tab');
    await advance(page, 1);
    const before = await mine(page);
    expect(before.recorder.at).toBe(false);
    // A letett magnó állása a következő mentéssel kerül el: ilyen a kapcsoló.
    await flip(page, 'heating');
    await advance(page, 1);
    await load(page);
    await press(page, 'Folytatás');
    await opened(page);
    expect(await mine(page)).toMatchObject({ switches: { yard: false, machines: true, heating: false }, heard: ['1852'], recorder: { counter: before.recorder.counter } });
    expect(errors).toEqual([]);
  });
});
