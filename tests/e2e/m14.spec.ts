import { ATTIC, CHAPTER3, GARDEN, LADDER, LOCK } from '../../src/config';
import { BOX_CODE } from '../../src/story/chapter3/box';
import { DIARY, RIBBON } from '../../src/story/chapter3/diary';
import { TEXTS3 } from '../../src/story/chapter3/texts.hu';
import { faceKeep } from './blaze';
import { expect, type Page, test } from './fixtures';
import { advance, load, nextFrame, PLAIN, press, state, watchErrors } from './helpers';

const now = (page: Page) => state(page) as Promise<any>;
const loft = (page: Page) => page.evaluate(() => (window as any).__game.loft());
const opened = (page: Page) => expect.poll(async () => { await advance(page, 0.2); return (await now(page)).opening; }, { timeout: 60_000 }).toBe(false);
const stand = (page: Page, x: number, z: number, yaw: number, pitch: number, up = false) => page.evaluate(([a, b, c, d, e]) => { const g = (window as any).__game; g.teleport(a, b, c, e); g.look(c, d); g.advance(0.2); }, [x, z, yaw, pitch, up] as const);
const use = async (page: Page, word: string) => { await expect(page.locator('.crosshair')).toContainText(word); await page.keyboard.press('KeyE'); await advance(page, 0.1); };
/** Előretartott gombbal, falnak ütközve jár. */
const walk = async (page: Page, seconds: number) => { await page.keyboard.down('KeyW'); await advance(page, seconds); await page.keyboard.up('KeyW'); };
const south = Math.PI;
/** A napló saját mutatóját a szövegére viszi. */
async function point(page: Page, textId: string): Promise<void> {
  const text = TEXTS3[textId]!.split(' ').slice(0, 4).join('');
  for (let i = 0; i < 4; i++) {
    const [dx, dy] = await page.evaluate((words) => {
      const li = [...document.querySelectorAll('.diary li')].find((e) => e.textContent!.replaceAll(' ', '').includes(words))!.getBoundingClientRect(), at = document.querySelector('.diary')!.getBoundingClientRect(), m = new DOMMatrix(getComputedStyle(document.querySelector('.diary .pointer')!).transform);
      return [li.left + li.width / 2 - at.left - m.e, li.top + li.height / 2 - at.top - m.f];
    }, text);
    await page.evaluate(([x, y]) => dispatchEvent(new MouseEvent('mousemove', { movementX: x, movementY: y })), [dx!, dy!] as const);
  }
}
const talked = (page: Page) => expect.poll(async () => { await advance(page, 1); return page.locator('.diary .saying').count(); }, { timeout: 30_000 }).toBe(0);

async function climb(page: Page): Promise<void> {
  // A földszinti keresést az M18 tesztje játssza végig.
  await page.evaluate(() => { const g = (window as any).__game; g.findClue('letter'); g.findClue('hearing'); });
  await stand(page, 6, 6.8, 0, 0.55);
  await use(page, TEXTS3['action.ladder']!);
  await advance(page, LADDER.drop + LADDER.slide + 0.2);
  await use(page, TEXTS3['action.climb']!);
  expect(await loft(page)).toMatchObject({ frozen: true });
  await advance(page, LADDER.climb.time + 0.2);
}

async function openBox(page: Page): Promise<void> {
  await stand(page, 0.5, 5.4, south, -0.95, true);
  await use(page, 'Megnéz');
  await advance(page, 1);
  expect((await loft(page)).frozen).toBe(true);
  for (const [i, digit] of BOX_CODE.entries()) {
    for (let n = 0; n < digit; n++) await page.keyboard.press('KeyW');
    if (i < BOX_CODE.length - 1) await page.keyboard.press('KeyD');
  }
  expect((await loft(page)).digits).toEqual(BOX_CODE);
  await advance(page, LOCK.opened + LOCK.blendTime + 0.3);
  expect((await loft(page)).frozen).toBe(false);
}

test('M14: a 2. fejezet végétől a napló utolsó lapjáig, a látogató érkezéséig', async ({ page }) => {
  test.setTimeout(150_000);
  const errors = watchErrors(page);
  await load(page, PLAIN);
  await press(page, 'Új játék');
  await page.evaluate(() => { const g = (window as any).__game; g.skipTo('lamp'); g.teleport(2.6, 5.6, 0); });
  await opened(page);
  await advance(page, GARDEN.light + 1);
  const { x: fx, z: fz } = GARDEN.at;
  await stand(page, 2.5, 7.9, Math.atan2(2.5 - fx, 7.9 - fz), Math.atan2(1.1 - 1.7, Math.hypot(2.5 - fx, 7.9 - fz)));
  await expect.poll(async () => { await advance(page, 2); return (await now(page)).chapter; }, { timeout: 30_000 }).toBe(3);
  await opened(page);
  expect(await now(page)).toMatchObject({ beat: 'papers', x: CHAPTER3.start.x });

  // A bejárat zárva van, a padlásfeljáró nyílik.
  await climb(page);
  expect(await loft(page)).toMatchObject({ up: true, frozen: false, ladder: true });
  expect(await now(page)).toMatchObject({ beat: 'attic' });
  expect(await page.evaluate(() => (window as any).__game.hunt().phone)).toBe(true);

  // Valódi járással: nyugat felé a járható sávban halad, a kéménynél megáll.
  const from = (await now(page)).x;
  await walk(page, 1.5);
  expect((await now(page)).x).toBeLessThan(from - 1);
  await stand(page, 0.5, 4.6, south, 0, true);
  await walk(page, 3);
  const { z } = await now(page);
  expect(z).toBeGreaterThan(5.2);
  expect(z).toBeLessThan(6);

  await stand(page, ATTIC.helmet.x, 5.3, south, -0.83, true);
  await use(page, 'Megnéz');
  expect((await now(page)).clues).toContain('helmet');

  // Le a kislány képéért, aztán vissza.
  await stand(page, LADDER.top.x, LADDER.top.z, -Math.PI / 2, -1, true);
  await use(page, TEXTS3['action.climbDown']!);
  await advance(page, LADDER.climb.time + 0.2);
  expect((await loft(page)).up).toBe(false);
  await stand(page, 11, 6.85, -Math.PI / 2, 0);
  await use(page, 'Megnéz');
  expect((await now(page)).inspecting).toBe('girlPhoto');
  const { width, height } = page.viewportSize()!;
  await page.mouse.move(width / 2, height / 2);
  await page.mouse.down();
  for (let i = 0; i < 40 && !(await now(page)).clues.includes('girlPhoto'); i++) { await page.mouse.move(width / 2 + (i + 1) * 12, height / 2); await advance(page, 0.15); }
  await page.mouse.up();
  await advance(page, 2);
  expect((await now(page)).clues).toContain('girlPhoto');
  await page.keyboard.press('KeyE');
  await stand(page, 6, 6.6, 0, 0.2);
  await use(page, TEXTS3['action.climb']!);
  await advance(page, LADDER.climb.time + 0.2);

  await openBox(page);
  expect(await now(page)).toMatchObject({ beat: 'diary' });

  // A borítékot addig tartja a kezében, amíg beszél róla; közben nem lehet letenni.
  await stand(page, 0.5, 5.4, south + 0.2, -0.95, true);
  await use(page, 'Megnéz');
  expect((await loft(page)).holding).toBe('envelope');
  await page.keyboard.press('KeyE');
  await advance(page, 1);
  expect((await loft(page)).holding).toBe('envelope');
  await expect.poll(async () => { await advance(page, 1); return (await loft(page)).holding; }, { timeout: 30_000 }).toBeUndefined();
  expect((await now(page)).clues).toContain('envelope');

  // A naplót becsukva veszi a kezébe, és a szalagnál nyitja ki.
  await stand(page, 0.5, 5.4, south - 0.15, -0.95, true);
  await use(page, 'Megnéz');
  expect(await loft(page)).toMatchObject({ holding: 'diary', page: -1 });
  await page.keyboard.press('KeyE');
  expect((await loft(page)).page).toBe(RIBBON);
  await advance(page, 0.5);
  // Magától nem beszél: a kiválasztott szövegről igen, és amíg mondja, nem lapozhat tovább.
  expect((await now(page)).clues).not.toContain('diary');
  await expect(page.locator('.diary .hand')).toHaveCount(0);
  await point(page, 'diary.dec20');
  await expect(page.locator('.diary .hand')).toHaveCount(0);
  await point(page, 'diary.oct20');
  await expect(page.locator('.diary .hand')).toHaveCount(1);
  await page.keyboard.press('KeyE');
  await advance(page, 0.2);
  expect((await now(page)).clues).toContain('diary');
  await page.keyboard.press('KeyD');
  expect((await loft(page)).page).toBe(RIBBON);
  await talked(page);
  await page.keyboard.press('KeyD');
  expect((await loft(page)).page).toBe(DIARY.length - 1);
  await page.waitForTimeout(300);
  await point(page, 'diary.last');
  await page.evaluate(() => dispatchEvent(new MouseEvent('mousedown', { button: 0 })));
  await advance(page, 0.2);
  expect((await now(page)).clues).toContain('confession');
  await talked(page);
  expect((await now(page)).beat).toBe('diary');
  await page.keyboard.press('Tab');
  expect(await loft(page)).toMatchObject({ page: -1, frozen: false });
  // A végigolvasott napló a karosszékre kerül, a ládikában már nincs ott.
  await stand(page, 0.5, 5.4, south - 0.15, -0.95, true);
  await expect(page.locator('.crosshair')).not.toContainText('Megnéz');
  await faceKeep(page, 'diary');
  await expect(page.locator('.crosshair')).toContainText('Megnéz');

  // Az utolsó lap után jön a látogató; onnan az m15.spec.ts folytatja.
  await expect.poll(async () => { await advance(page, 1); return (await now(page)).beat; }, { timeout: 60_000 }).toBe('intruder');
  expect(await loft(page)).toMatchObject({ up: true, frozen: false });
  expect(errors).toEqual([]);
});

test('M14: a mentés a padláson folytatódik, nyitott dobozzal; a zárból és a naplóból ki lehet lépni', async ({ page }) => {
  test.setTimeout(120_000);
  const errors = watchErrors(page);
  await load(page, PLAIN);
  await press(page, 'Új játék');
  await page.evaluate(() => (window as any).__game.skipTo('attic'));
  await opened(page);
  await stand(page, 0.5, 5.4, south, -0.95, true);
  await use(page, 'Megnéz');
  await advance(page, 1);
  await page.keyboard.press('KeyS');
  expect((await loft(page)).digits).toEqual([9, 0, 0, 0, 0, 0]);
  await page.keyboard.press('KeyE');
  await advance(page, 1);
  expect(await loft(page)).toMatchObject({ frozen: false });
  expect((await now(page)).beat).toBe('attic');
  await page.evaluate(() => (window as any).__game.skipTo('attic'));
  await opened(page);
  await openBox(page);
  await advance(page, 1);
  expect(await page.evaluate(() => JSON.stringify(localStorage))).toContain('\\"chapter\\":3');
  // A régi mentésekben a padlás a háztól odébb állt, a padlója nulla magasságban.
  const x = await page.evaluate((shift) => {
    for (const [key, text] of Object.entries(localStorage)) {
      const save = text.startsWith('{') ? JSON.parse(text as string) : undefined;
      if (save?.chapter !== 3) continue;
      const { x } = save.player;
      Object.assign(save.player, { x: x + shift, y: 0 });
      localStorage.setItem(key, JSON.stringify(save));
      return x as number;
    }
    return NaN;
  }, ATTIC.oldShift);

  await load(page, PLAIN);
  await press(page, 'Folytatás');
  await opened(page);
  expect(await now(page)).toMatchObject({ beat: 'diary', chapter: 3 });
  expect(await loft(page)).toMatchObject({ up: true, digits: BOX_CODE, ladder: true });
  expect((await now(page)).x).toBeCloseTo(x, 1);
  await stand(page, 0.5, 5.4, south - 0.15, -0.95, true);
  await use(page, 'Megnéz');
  await page.keyboard.press('KeyE');
  expect((await loft(page)).page).toBe(RIBBON);
  await page.keyboard.press('Tab');
  await nextFrame(page);
  expect((await loft(page)).page).toBe(-1);
  expect(errors).toEqual([]);
});
