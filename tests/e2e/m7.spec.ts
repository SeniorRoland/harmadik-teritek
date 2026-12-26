import { REFLECTION_TIMELINE as T } from '../../src/config';
import { expect, type Page, test } from './fixtures';
import { advance, advanceTo, begin, load, nextFrame, playPrologue, press, state, watchErrors, PLAIN } from './helpers';

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const slide = (page: Page, name: string, value: number) => page.getByRole('slider', { name }).fill(String(value));
const settings = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('harmadik-teritek:settings')!));

test.describe('M7: menü és beállítások', () => {
  test('főmenü: háttér, készítők, fényerő az első indításkor, másodszorra már nem', async ({ page }) => {
    const errors = watchErrors(page);
    await load(page, 'medium');
    await nextFrame(page);
    await expect(page.getByText('Fejhallgató ajánlott.')).toBeVisible();
    await expect(button(page, 'Vissza a főmenübe')).toBeHidden();
    await page.screenshot({ path: 'test-results/m7-1-fomenu.png' });

    await button(page, 'Készítők').click();
    await expect(page.getByRole('heading', { name: 'Modellek' })).toBeVisible();
    await expect(page.getByText('MaX3Dd')).toBeVisible();
    await page.screenshot({ path: 'test-results/m7-2-keszitok.png' });
    await button(page, 'Vissza').click();

    await button(page, 'Új játék').click();
    await expect(page.getByText('Állítsd be úgy, hogy a bal oldali jel épp ne látszódjon.')).toBeVisible();
    expect((await state(page)).paused).toBe(true);
    const mark = page.locator('.marks i').first();
    const before = await mark.evaluate((e) => getComputedStyle(e).backgroundColor);
    await slide(page, 'Fényerő', 1.4);
    expect(await mark.evaluate((e) => getComputedStyle(e).backgroundColor)).not.toBe(before);
    await page.screenshot({ path: 'test-results/m7-3-fenyero.png' });
    await button(page, 'Tovább').click();
    await expect.poll(async () => (await state(page)).paused).toBe(false);
    expect(await settings(page)).toMatchObject({ brightness: 1.4, calibrated: true });

    // Mentés mellett az új játék rákérdez.
    await page.evaluate(() => (window as any).__game.findClue('footprints'));
    await page.reload();
    await load(page, PLAIN);
    await button(page, 'Új játék').click();
    await expect(page.getByText('Az eddigi mentés elvész.')).toBeVisible();
    await button(page, 'Mégsem').click();
    await expect(button(page, 'Folytatás')).toBeVisible();
    await button(page, 'Új játék').click();
    await button(page, 'Igen').click();
    await expect.poll(async () => (await state(page)).paused).toBe(false);
    expect(errors).toEqual([]);
  });

  test('a beállítások azonnal hatnak, és megmaradnak', async ({ page }) => {
    const errors = await begin(page, PLAIN);
    // Az utca a legdrágább nézet; a beállításokhoz mindegy, hol áll a játékos.
    await page.evaluate(() => (window as any).__game.teleport(6, -4, 0));
    await page.evaluate(() => document.exitPointerLock());
    await button(page, 'Beállítások').click();
    await page.getByLabel('Minőség').selectOption('Közepes');
    await slide(page, 'Látószög', 75);
    await slide(page, 'Egérérzékenység', 2);
    for (const name of ['Környezet hangereje', 'Beszéd hangereje', 'Hatások hangereje']) await slide(page, name, 0);
    await page.getByLabel('Felirat mérete').selectOption('Nagy');
    await page.getByLabel('Fejmozgás').uncheck();
    await page.getByLabel('Villódzás csökkentése').check();
    await page.getByLabel('Függőleges tengely megfordítása').check();
    await page.screenshot({ path: 'test-results/m7-4-beallitasok.png' });
    await page.keyboard.press('Escape');
    await press(page, 'Folytatás');

    const moved = await page.evaluate(() => {
      const g = (window as any).__game;
      g.look(0, 0);
      dispatchEvent(new MouseEvent('mousemove', { movementX: 100, movementY: 100 }));
      return [g.state().yaw, g.state().pitch];
    });
    expect(moved[0]).toBeCloseTo(-0.44);
    expect(moved[1]).toBeCloseTo(0.44); // lefelé húzva felfelé néz
    await expect.poll(() => page.evaluate(() => (window as any).__game.audio().ready)).toBe(true);
    await expect.poll(() => page.evaluate(() => { const a = (window as any).__game.audio(); return a.running && a.left + a.right; })).toBe(0);
    await page.evaluate(() => (window as any).__game.findClue('table'));
    await advance(page, 0.1);
    expect(await page.locator('.subtitle').evaluate((e) => parseFloat(getComputedStyle(e).fontSize))).toBeGreaterThan(25);

    // Vissza a főmenübe: a játékállás és a beállítás is megmarad.
    await page.evaluate(() => (window as any).__game.teleport(6, 20, 0));
    await page.evaluate(() => document.exitPointerLock());
    await button(page, 'Vissza a főmenübe').click();
    await expect(page.getByText('Fejhallgató ajánlott.')).toBeVisible();
    await load(page, PLAIN);
    await button(page, 'Beállítások').click();
    await expect(page.getByRole('slider', { name: 'Látószög' })).toHaveValue('75');
    await expect(page.getByLabel('Fejmozgás')).not.toBeChecked();
    await button(page, 'Vissza').click();
    await press(page, 'Folytatás');
    expect((await state(page)).z).toBeCloseTo(20, 0);
    expect(errors).toEqual([]);
  });

  test('végigjátszás az introtól a főmenüig', async ({ page }) => {
    test.setTimeout(180_000);
    const errors = watchErrors(page);
    await load(page);
    await press(page, 'Új játék');
    const beat = async () => (await state(page)).beat;
    const until = async (wanted: string, limit: number) => {
      for (let t = 0; t < limit && (await beat()) !== wanted; t += 1) await advance(page, 1);
      expect(await beat()).toBe(wanted);
    };
    expect(await beat()).toBe('intro');
    await playPrologue(page);
    expect(await beat()).toBe('approach');
    await page.evaluate(() => { const g = (window as any).__game; g.findClue('footprints'); g.teleport(6, 7, 0); });
    await until('explore', 5);
    for (const id of ['table', 'thirdPlate', 'chair', 'photo']) await page.evaluate((c) => (window as any).__game.findClue(c), id);
    await until('rumble', 30);
    for (const id of ['backDoor', 'familyPhoto', 'coat']) await page.evaluate((c) => (window as any).__game.findClue(c), id);
    await until('knock', 90);
    await until('aftermath', 40);
    await page.evaluate(() => (window as any).__game.teleport(2.2, 7.9, 2.6));
    await until('reflection', 12);
    await advanceTo(page, T.end - 1);
    await expect(page.getByRole('heading', { name: '1. fejezet: A harmadik teríték' })).toBeVisible();
    await page.evaluate(() => (window as any).__game.advance(2));

    // A cím után a főmenü fogad, és nincs mit folytatni.
    await expect(page.getByText('Fejhallgató ajánlott.')).toBeVisible({ timeout: 40_000 });
    await expect(button(page, 'Új játék')).toBeEnabled({ timeout: 40_000 });
    await expect(button(page, 'Folytatás')).toBeHidden();
    expect(errors).toEqual([]);
  });
});
