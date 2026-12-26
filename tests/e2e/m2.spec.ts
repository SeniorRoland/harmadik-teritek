import { CLUE_IDS, type ClueId } from '../../src/story/types';
import { CLUE2_IDS } from '../../src/story/chapter2/types';
import { CLUE_POSES, lookAt } from '../cluePoses';
import { PROLOGUE, STORY } from '../../src/config';
import { readingTime } from '../../src/ui/SubtitleQueue';
import { TEXTS } from '../../src/story/chapter1/texts.hu';
import { floorHeight } from '../../src/world/layout';
import { expect, type Page, test } from './fixtures';
import { advance, align, begin, load, nextFrame, playPrologue, press, state, watchErrors, PLAIN } from './helpers';
import { BUDGET } from './views';

const subtitle = (page: Page) => page.locator('.subtitle');
const shot = (page: Page, name: string) => page.screenshot({ path: `test-results/m2-${name}.png` });

/** A nyomhoz áll, ráfordul, és megvárja, hogy a célzópont jelezze. */
async function aim(page: Page, id: Exclude<ClueId, 'yardSnow'>): Promise<void> {
  const { stand, aim: at } = CLUE_POSES[id];
  const { yaw, pitch } = lookAt([stand[0], floorHeight(stand[0], stand[1]) + 1.7, stand[1]], at);
  await page.evaluate(([x, z, a, b]) => {
    const g = (window as any).__game;
    g.teleport(x, z, a);
    g.look(a, b);
    g.advance(0.05);
  }, [stand[0], stand[1], yaw, pitch] as const);
  await expect(page.locator('.crosshair')).toHaveClass(/target/);
  await expect(page.locator('.crosshair')).toContainText('Megnéz');
}

async function drag(page: Page, dx: number): Promise<void> {
  await page.mouse.down();
  await page.evaluate((x) => dispatchEvent(new MouseEvent('mousemove', { movementX: x })), dx);
  await page.mouse.up();
}

/** Valódi E gombbal gyűjti be a nyomot; a kézbe vehetőket meg is vizsgálja. */
async function collect(page: Page, id: Exclude<ClueId, 'yardSnow'>): Promise<void> {
  await aim(page, id);
  await page.keyboard.press('KeyE');
  if (id === 'photo') { await drag(page, Math.PI / 0.008); await advance(page, 1); }
  if (id === 'photo') await page.keyboard.press('KeyE');
  if (id === 'familyPhoto') { await align(page); await advance(page, 9); }
  expect((await state(page)).clues).toContain(id);
}

/** A döndülés megvárja, hogy Dani végigmondja az asztalnál a mondatait. */
const AFTER_TABLE = STORY.rumbleDelay + readingTime(TEXTS['clue.table.say']!);

test.describe('M2: történet', () => {
  test('új játék: a prológus az elakadt autótól a falu utcájáig vezet', async ({ page }) => {
    const errors = watchErrors(page);
    await load(page);
    await expect(page.getByRole('button', { name: 'Folytatás' })).toBeHidden();
    await press(page, 'Új játék');
    // A feliratok pár másodpercig látszanak, ezért gyűjtjük őket.
    await page.evaluate(() => {
      const p = document.querySelector('.subtitle')!, said: string[] = (window as any).__said = [];
      new MutationObserver((records) => { for (const r of records) for (const n of r.addedNodes) said.push(n.textContent!); }).observe(p, { childList: true, characterData: true, subtree: true });
    });
    await playPrologue(page, async (phase) => {
      await nextFrame(page);
      const s = await state(page);
      expect(s.calls, phase).toBeLessThan(BUDGET.calls);
      expect(s.triangles, phase).toBeLessThan(BUDGET.triangles);
      if (phase === 'title') await expect(page.locator('.blackout h2')).toHaveText('A harmadik teríték');
      if (['drive', 'sms', 'title'].includes(phase)) await shot(page, phase);
    });
    expect(await page.evaluate(() => (window as any).__said)).toEqual(['when', 'who', 'where', 'why', 'surprise', 'tryAgain', 'giveUp', 'invited', 'onFoot'].flatMap((id) => TEXTS[`prologue.${id}`]!.split('\n')));
    await expect(page.locator('.blackout')).toHaveCSS('opacity', '0');
    const s = await state(page);
    expect([s.beat, s.prologue, s.x, s.z]).toEqual(['approach', 'off', -26, 28.6]);
    expect(errors).toEqual([]);
  });

  test('a prológust csak az ugorhatja át, aki már végigjátszotta', async ({ page }) => {
    await page.setViewportSize({ width: 480, height: 270 });
    const start = async () => { await load(page, PLAIN); await press(page, 'Új játék'); await advance(page, 5); await page.keyboard.press('KeyE'); await advance(page, 1); };
    await start();
    expect((await state(page)).prologue).toBe('drive');
    await expect(page.locator('.crosshair')).not.toContainText('Átugrás');
    await page.evaluate((key) => localStorage.setItem(key, '1'), PROLOGUE.seenKey);
    await start();
    expect((await state(page)).beat).toBe('approach');
  });

  test('végigjátszható a koppanásig, és frissítés után onnan folytatódik', async ({ page }) => {
    test.setTimeout(180_000);
    await page.setViewportSize({ width: 480, height: 270 });
    const errors = await begin(page, PLAIN);
    await collect(page, 'footprints');
    await expect(subtitle(page)).toHaveText(TEXTS['clue.footprints.say']!.split('\n')[0]!);
    await page.evaluate(() => { const g = (window as any).__game; g.teleport(6, -2, 0); g.advance(0.05); });
    expect((await state(page)).clues).toEqual(['footprints', 'yardSnow']);
    for (const id of ['coat', 'thirdPlate', 'chair', 'cellarHook', 'backDoor', 'table'] as const) await collect(page, id);
    expect((await state(page)).beat).toBe('explore');

    await advance(page, AFTER_TABLE);
    expect((await state(page)).beat).toBe('rumble');
    await advance(page, 7);
    await page.reload();
    await load(page, PLAIN);
    await press(page, 'Folytatás');
    expect(await state(page)).toMatchObject({ beat: 'rumble', clues: expect.arrayContaining(['footprints', 'table']) });

    await collect(page, 'photo');
    await collect(page, 'familyPhoto');
    expect((await state(page)).clues).toHaveLength(10);
    await advance(page, 45);
    expect(await state(page)).toMatchObject({ beat: 'knock', sequence: 'knock' });

    // A jelenet közben kilépő játékos a jelenet elejéről folytatja, ugyanott állva.
    const before = await state(page);
    await page.reload();
    await load(page, PLAIN);
    await press(page, 'Folytatás');
    const after = await state(page);
    expect(after).toMatchObject({ beat: 'knock', sequence: 'knock' });
    expect(after.clues).toHaveLength(10);
    expect(after.x).toBeCloseTo(before.x, 1);
    expect(after.z).toBeCloseTo(before.z, 1);
    await advance(page, 9.2);
    await expect(subtitle(page)).toHaveText('[Három koppanás a padló alól]');
    await advance(page, 22);
    expect((await state(page)).beat).toBe('aftermath');
    expect(errors).toEqual([]);
  });

  test('a fényképet meg kell fordítani, utána F-fel elővehető', async ({ page }) => {
    const errors = await begin(page);
    await aim(page, 'photo');
    await page.keyboard.press('KeyE');
    await advance(page, 3);
    await nextFrame(page);
    await shot(page, 'foto-elol');
    expect(await state(page)).toMatchObject({ inspecting: 'photo', clues: [] });
    // Bezárva visszakerül a földre, újra felvehető.
    await page.keyboard.press('KeyE');
    await aim(page, 'photo');
    await page.keyboard.press('KeyE');
    await drag(page, Math.PI / 0.008);
    await page.mouse.wheel(0, -900);
    await advance(page, 1);
    expect((await state(page)).clues).toEqual(['photo']);
    await nextFrame(page);
    await shot(page, 'foto-hatul');
    await page.keyboard.press('KeyF');
    expect((await state(page)).inspecting).toBeUndefined();
    await page.keyboard.press('KeyF');
    expect((await state(page)).inspecting).toBe('photo');
    expect(errors).toEqual([]);
  });

  test('a napló megállítja az időt, és mutatja a nyomokat meg a kérdéseket', async ({ page }) => {
    const errors = await begin(page, PLAIN);
    await page.evaluate(() => {
      const g = (window as any).__game;
      g.teleport(6, 6, 0);
      g.advance(0.1);
      for (const c of ['coat', 'photo', 'thirdPlate', 'yardSnow', 'chair', 'cellarHook', 'backDoor', 'familyPhoto', 'footprints']) g.findClue(c);
      g.advance(310);
    });
    await page.keyboard.press('Tab');
    const items = page.locator('.notebook li');
    await expect(items.first()).toHaveText(TEXTS['clue.coat.note']!);
    await expect(items).toHaveCount(9 + 3 + 1);
    await expect(page.locator('.notebook .hint')).toHaveText(TEXTS['hint.table']!);
    await shot(page, 'naplo');
    const fits = await page.locator('.notebook ul').evaluateAll((all) => all.every((u) => u.scrollHeight <= u.clientHeight));
    expect(fits).toBe(true);
    await page.evaluate(() => (window as any).__game.findClue('table'));
    await advance(page, 60);
    expect((await state(page)).beat).toBe('explore');
    await page.keyboard.press('Tab');
    await expect(page.locator('.notebook')).toBeHidden();
    await advance(page, AFTER_TABLE);
    expect((await state(page)).beat).toBe('rumble');
    expect(errors).toEqual([]);
  });

  test('ami nem fér ki a naplóban, az a következő oldalon van; A, D és a görgő lapoz', async ({ page }) => {
    const errors = await begin(page, PLAIN);
    await page.evaluate((all) => {
      const g = (window as any).__game;
      g.skipTo('marci');
      for (const c of all) g.findClue(c);
    }, [...CLUE_IDS, ...CLUE2_IDS]);
    await expect.poll(async () => { await advance(page, 0.5); return (await state(page) as any).opening; }, { timeout: 40_000 }).toBe(false);
    for (let i = 0; i < 120 && (await state(page) as any).frozen !== false; i++) { await page.keyboard.press('KeyE'); await advance(page, 0.5); }
    const open = async () => { await expect.poll(async () => { await advance(page, 0.5); await page.keyboard.press('Tab'); return page.locator('.notebook').isVisible(); }, { timeout: 20_000 }).toBe(true); };
    await open();
    const pager = page.locator('.notebook .pager'), left = page.locator('.notebook ul').first().locator('li');
    const seen = async () => (await left.evaluateAll((all) => all.map((li, i) => ((li as HTMLElement).offsetHeight ? i : -1)))).filter((i) => i >= 0);
    // A legfrissebb nyomnál nyílik ki.
    const count = await left.count(), final = await seen();
    expect(final.at(-1)).toBe(count - 1);
    await expect(pager).toContainText('2 / 2');
    await page.waitForTimeout(300);
    await shot(page, 'naplo-2');
    await page.keyboard.press('KeyA');
    const first = await seen();
    expect([...first, ...final]).toEqual([...Array(count).keys()]);
    await expect(pager).toContainText('1 / 2');
    await page.waitForTimeout(300);
    await shot(page, 'naplo-1');
    await page.mouse.wheel(0, 120);
    await expect(pager).toContainText('2 / 2');
    await page.keyboard.press('KeyD');
    await expect(pager).toContainText('2 / 2');
    const fits = await page.locator('.notebook ul').evaluateAll((all) => all.every((u) => u.scrollHeight <= u.clientHeight));
    expect(fits).toBe(true);
    expect(errors).toEqual([]);
  });

  test('sérült mentésnél csak új játék indítható', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('harmadik-teritek:save:v1', '{oops'));
    const errors = watchErrors(page);
    await load(page, PLAIN);
    await expect(page.getByRole('button', { name: 'Folytatás' })).toBeHidden();
    await expect(page.getByRole('button', { name: 'Új játék' })).toBeVisible();
    expect(errors).toEqual([]);
  });
});
