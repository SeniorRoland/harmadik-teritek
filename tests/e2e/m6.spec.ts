import { expect, test } from './fixtures';
import { TEXTS } from '../../src/story/chapter1/texts.hu';
import { REFLECTION_TIMELINE as T, WINDOW_CALL as C } from '../../src/config';
import { advance, advanceTo, begin, nextFrame, state } from './helpers';

test.describe('M6: záró jelenet', () => {
  test('az ablaknál elindul, végigmegy a címig, utána a 2. fejezet következik', async ({ page }) => {
    test.setTimeout(150_000);
    const errors = await begin(page);
    await page.evaluate(() => { const g = (window as any).__game; g.findClue('photo'); g.skipTo('aftermath'); g.teleport(3.4, 5.9, 2.8); g.advance(1); });
    expect((await state(page)).beat).toBe('aftermath');
    // Reccsen a jég, és Dani a nappaliból meglátja az alakot.
    await page.evaluate((s) => (window as any).__game.advance(s), C.delay + C.line - 0.9);
    await expect(page.getByText(TEXTS['window.figure']!)).toBeVisible();
    await page.evaluate((s) => (window as any).__game.advance(s), C.figureFade);
    await nextFrame(page);
    await page.screenshot({ path: 'test-results/m6-0-alak.png' });
    expect((await state(page)).beat).toBe('aftermath');
    await page.evaluate((s) => { const g = (window as any).__game; g.teleport(2.2, 7.9, 2.6); g.advance(s); }, C.look);
    expect(await state(page)).toMatchObject({ beat: 'reflection', sequence: 'reflection' });

    // A játékos nem mozoghat, és nem nyithat naplót.
    const before = await state(page);
    await page.keyboard.down('KeyS');
    await page.keyboard.press('Tab');
    await advanceTo(page, T.room + T.roomTime);
    await page.keyboard.up('KeyS');
    const after = await state(page);
    expect([after.x, after.z, after.inspecting]).toEqual([before.x, before.z, undefined]);
    await expect(page.locator('.notebook')).toBeHidden();
    await expect(page.locator('.crosshair')).toBeHidden();
    await nextFrame(page);
    await page.screenshot({ path: 'test-results/m6-1-szoba.png' });

    expect(await advanceTo(page, T.him + 1.1)).toBe(TEXTS['window.him']);
    await advanceTo(page, T.flare + 2);
    await nextFrame(page);
    await page.screenshot({ path: 'test-results/m6-2-arc.png' });
    expect(await advanceTo(page, T.line + 0.2)).toBe('Ez… én vagyok.');
    await nextFrame(page);
    await page.screenshot({ path: 'test-results/m6-3-foto.png' });

    await advanceTo(page, T.black + 0.1);
    await expect(page.locator('.blackout')).toHaveCSS('opacity', '1');
    await advanceTo(page, T.end - 0.5);
    const title = page.getByRole('heading', { name: '1. fejezet: A harmadik teríték' });
    await expect(title).toBeVisible();
    await page.screenshot({ path: 'test-results/m6-4-cim.png' });

    await advance(page, 1);
    await expect.poll(async () => (await state(page)).beat).toBe('call');
    await expect(title).toBeHidden();
    expect(errors).toEqual([]);
  });
});
