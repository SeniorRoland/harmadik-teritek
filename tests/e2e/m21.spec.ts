import { CHAPTER4 as C, FAMILY_PHOTO_ALIGN as F, MINE as M } from '../../src/config';
import { LEDGER } from '../../src/world/mine/ledger';
import { TEXTS4 } from '../../src/story/chapter4/texts.hu';
import { aimedTag, hookAt, spotBoxes, TAG_BOARD as B } from '../../src/world/mine/pieces';
import { MINERS_SETUP } from '../../src/interact/PhotoAlign';
import { expect, type Page, test } from './fixtures';
import { advance, load, press, state, watchErrors } from './helpers';

const now = (page: Page) => state(page) as Promise<any>;
const mine = (page: Page) => page.evaluate(() => (window as any).__game.mine()) as Promise<any>;
const said = (page: Page) => page.locator('.subtitle').textContent();
const first = (id: string) => TEXTS4[id]!.split('\n')[0]!;
const hears = (page: Page, id: string) => expect.poll(async () => { await advance(page, 0.5); return said(page); }, { timeout: 30_000 }).toContain(first(id));
const quiet = (page: Page) => expect.poll(async () => { await advance(page, 1); return said(page); }, { timeout: 30_000 }).toBe('');

async function start(page: Page, beat = 'lamps'): Promise<string[]> {
  const errors = watchErrors(page);
  await load(page);
  await press(page, 'Új játék');
  await page.evaluate((b) => (window as any).__game.skipTo(b), beat);
  await expect.poll(async () => { await advance(page, 0.2); return (await now(page)).opening; }, { timeout: 60_000 }).toBe(false);
  return errors;
}
/** Megáll a tárgy előtt, és a közepére néz. */
async function face(page: Page, spot: string, x: number, z: number): Promise<void> {
  const { box: b } = spotBoxes().find((s) => s.spot === spot)!;
  await page.evaluate(([x, z, a, h, c]) => {
    const g = (window as any).__game;
    g.teleport(x, z, 0, 0);
    // A fej előrébb van a testnél, ezért kétszer céloz.
    for (let i = 0; i < 2; i++) { const s = g.state(); g.look(Math.atan2(s.x - a, s.z - c), Math.atan2(h - s.eyeY, Math.hypot(a - s.x, c - s.z))); g.advance(0.2); }
  }, [x, z, (b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, (b.z0 + b.z1) / 2] as const);
  expect((await mine(page)).target).toBe(spot);
  await expect(page.locator('.crosshair')).toContainText('Megnéz');
}
/** A mutató a könyv adott sorára megy. */
async function point(page: Page, row: number): Promise<void> {
  const box = (await page.locator('.ledger').boundingBox())!, dot = (await page.locator('.ledger .pointer').boundingBox())!, area = LEDGER.lampBook.areas[row]!;
  await page.evaluate(([dx, dy]) => document.dispatchEvent(new MouseEvent('mousemove', { movementX: dx, movementY: dy, bubbles: true })), [box.x + box.width * (area.x + area.w / 2) - dot.x, box.y + box.height * (area.y + area.h / 2) - dot.y] as const);
}
async function align(page: Page): Promise<void> {
  const { camera: c, seekPitch } = MINERS_SETUP;
  await page.evaluate(([x, z]) => { const g = (window as any).__game; g.teleport(x, z, 0, 0); g.advance(0.2); }, [c.x, c.z] as const);
  await page.keyboard.press('KeyF');
  expect((await now(page)).aligning).toBe('seeking');
  await page.evaluate((p) => (window as any).__game.look(0, p), seekPitch);
  await advance(page, F.holdTime + F.snapTime + F.fadeTime + 0.3);
  expect((await now(page)).aligning).toBe('past');
}
async function pick(page: Page, number: number): Promise<void> {
  const { camera: c } = MINERS_SETUP, [hx, hy] = hookAt(number - B.from), dx = B.x + hx - c.x, dy = B.y + hy - 0.03 - c.y, dz = c.z - B.z - 0.04, yaw = -Math.atan2(dx, dz), pitch = Math.atan2(dy, Math.hypot(dx, dz));
  expect(aimedTag(c, yaw, pitch)).toBe(number);
  await page.evaluate(([y, p]) => { const g = (window as any).__game; g.look(y, p); g.advance(0.05); }, [yaw, pitch] as const);
  await expect(page.locator('.crosshair')).toContainText(TEXTS4['action.mark']!);
  await page.keyboard.press('KeyE');
}

test.describe('M21: a lámpakamra', () => {
  test('a kulcsszekrény, a hamis sor és a lefestett név megfejthető, és utána nyílik az emelet', async ({ page }) => {
    test.setTimeout(180_000);
    const errors = await start(page);
    // A kulcsszekrény csak addig célozható, amíg van mit megtudni.
    await face(page, 'keyHook', 285.75, M.keys.z);
    await page.keyboard.press('KeyE');
    await hears(page, 'clue.keyHook.say');
    await advance(page, 0.2);
    expect((await mine(page)).target).toBe('');

    // Fel még nem lehet menni.
    const seal = M.doors.find((d) => d.id === 'mine-dispatch')!;
    const upstairs = () => page.evaluate(([x, y, z]) => { const g = (window as any).__game; g.teleport(x, z - 0.75, Math.PI, y); g.look(Math.PI, -0.3); g.advance(0.2); }, [seal.x, seal.y ?? 0, seal.z] as const);
    await upstairs();
    // A pecsétről előbb mond valamit.
    await hears(page, 'dispatch.seal');
    await quiet(page);
    expect((await mine(page)).target).toBe('mine-dispatch');
    await page.keyboard.press('KeyE');
    await hears(page, 'dispatch.notYet');
    expect(Math.abs((await now(page)).doors['mine-dispatch'])).toBeLessThan(0.05);

    // A kiadókönyv: rossz sor, aztán a hamis.
    await quiet(page);
    await face(page, 'lampBook', M.books.lampBook.x - 0.1, -12.2);
    await page.keyboard.press('KeyE');
    expect((await mine(page)).ledger).toBe('lampBook');
    await expect(page.locator('.ledger')).toBeVisible();
    // A kinyitott lapot a jobb gomb nem nagyítja.
    const sheet = page.locator('.ledger .page'), size = await sheet.boundingBox();
    await page.mouse.down({ button: 'right' });
    await advance(page, 0.5);
    await page.waitForTimeout(300);
    expect(await sheet.boundingBox()).toEqual(size);
    await expect(page.locator('.keys')).not.toContainText('Nagyítás');
    await page.mouse.up({ button: 'right' });
    await hears(page, 'lampBook.look');
    await quiet(page);
    await point(page, 2);
    await expect(page.locator('.ledger .hot')).toHaveCount(1);
    await page.keyboard.press('KeyE');
    await hears(page, 'lampBook.wrong');
    expect((await now(page)).clues).not.toContain('lampBook');
    await quiet(page);
    await point(page, 7);
    await expect(page.locator('.ledger .bands i').nth(7)).toHaveClass(/hot/);
    await page.keyboard.press('KeyE');
    await hears(page, 'clue.lampBook.say');
    expect((await now(page)).clues).toContain('lampBook');
    await expect(page.locator('.ledger .solved')).toHaveCount(1);
    await page.keyboard.press('Tab');
    await expect(page.locator('.ledger')).toBeHidden();

    // A tábla: ma lefestve, a múltban olvasható. Az illesztés megismételhető.
    await quiet(page);
    await align(page);
    expect(await mine(page)).toMatchObject({ past: true, phone: false });
    await pick(page, 309);
    await advance(page, MINERS_SETUP.pastDuration + F.snapTime);
    expect((await now(page)).aligning).toBe('off');
    expect(await mine(page)).toMatchObject({ past: false, phone: true });
    expect((await now(page)).clues).not.toContain('board');
    await align(page);
    await pick(page, B.from + B.painted);
    await hears(page, 'clue.board.say');
    expect(await now(page)).toMatchObject({ beat: 'dispatch', clues: expect.arrayContaining(['keyHook', 'lampBook', 'board']) });

    await advance(page, MINERS_SETUP.pastDuration + F.snapTime);
    await upstairs();
    await page.keyboard.press('KeyE');
    await advance(page, 1.6);
    expect(Math.abs((await now(page)).doors['mine-dispatch'])).toBeGreaterThan(0.5);
    expect(errors).toEqual([]);
  });

  test('az őrkönyv mellé odatehető a fénykép', async ({ page }) => {
    const errors = await start(page);
    await face(page, 'guardBook', M.books.guardBook.x - 0.1, -11.9);
    await page.keyboard.press('KeyE');
    expect((await now(page)).clues).toContain('guardBook');
    await expect(page.locator('.keys')).toContainText('Fénykép');
    await page.keyboard.press('KeyF');
    await expect(page.locator('.ledger .beside canvas')).toBeVisible();
    await hears(page, 'guardBook.photo');
    await expect(page.locator('.keys')).not.toContainText('Fénykép');
    await page.keyboard.press('KeyE');
    expect((await mine(page)).ledger).toBeUndefined();
    expect(errors).toEqual([]);
  });

  test('a segítség két lépcsőben jön, és bekerül a naplóba', async ({ page }) => {
    const errors = await start(page);
    await face(page, 'board', B.x - 0.3, -16.2);
    await page.keyboard.press('KeyE');
    await hears(page, 'board.look');
    for (const id of ['hint.board', 'hint.board2']) {
      await expect.poll(async () => { await advance(page, 2); return said(page); }, { timeout: 60_000 }).toContain(first(id));
      await quiet(page);
    }
    await advance(page, C.help.second + 5);
    expect(await said(page)).toBe('');
    await page.keyboard.press('Tab');
    await expect(page.getByText(first('hint.board2'))).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('az M20-ban mentett állás betöltődik, és a rejtvények megoldhatók benne', async ({ page }) => {
    const errors = await start(page);
    await page.evaluate(() => (window as any).__game.findClue('keyHook'));
    await expect.poll(async () => { await advance(page, 0.5); return page.evaluate(() => localStorage.getItem('harmadik-teritek:save:v1') !== null); }).toBe(true);
    await page.evaluate(() => { const key = 'harmadik-teritek:save:v1', s = JSON.parse(localStorage.getItem(key)!); const strip = (o: any) => { if (o && typeof o === 'object') { delete o.puzzles; delete o.focus; Object.values(o).forEach(strip); } }; strip(s); localStorage.setItem(key, JSON.stringify(s)); });
    await load(page);
    await press(page, 'Folytatás');
    await expect.poll(async () => { await advance(page, 0.2); return (await now(page)).opening; }, { timeout: 60_000 }).toBe(false);
    expect(await now(page)).toMatchObject({ beat: 'lamps' });
    await align(page);
    await pick(page, B.from + B.painted);
    expect((await now(page)).clues).toContain('board');
    expect(errors).toEqual([]);
  });
});
