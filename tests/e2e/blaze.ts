import { PLACEMENTS } from '../../src/config';
import { TEXTS5 } from '../../src/story/chapter5/texts.hu';
import { expect, type Page } from './fixtures';
import { advance } from './helpers';

/** Addig játszik, amíg a feliratban meg nem jelenik a szöveg. */
export const hears = (page: Page, id: string, seconds = 30) => page.evaluate(([text, s]) => {
  const g = (window as any).__game;
  for (let t = 0; t < (s as number); t += 0.1) { g.advance(0.1); if (document.querySelector('.subtitle')?.textContent?.includes(text as string)) return true; }
  return false;
}, [TEXTS5[id]!.split('\n')[0]!, seconds] as const);

/** Odaguggol a telefonhoz, és megvárja, hogy csörögjön. */
export async function reachPhone(page: Page): Promise<void> {
  await page.evaluate(({ x, y, z }) => {
    const g = (window as any).__game, yaw = Math.atan2(5.9 - x, 7.6 - z);
    g.teleport(5.9, 7.6, yaw, 0); g.look(yaw, Math.atan2(y + 0.05 - 1.05, 5.9 - x));
  }, PLACEMENTS.telephone);
  await expect.poll(async () => { await advance(page, 0.5); return page.locator('.crosshair').textContent(); }, { timeout: 20_000 }).toContain('Telefonál');
}
export const choices = (page: Page) => page.evaluate(() => [...document.querySelectorAll('.choices li')].map((e) => e.textContent ?? ''));
/** Felveszi, végighallgatja Annát, és a megadott mondatot választja. */
export async function answerPhone(page: Page, id: string): Promise<void> {
  await reachPhone(page);
  await page.keyboard.press('KeyE');
  expect(await hears(page, 'anna.4', 60)).toBe(true);
  await expect.poll(async () => { await advance(page, 0.5); return (await choices(page)).length; }).toBeGreaterThan(1);
  const at = (await choices(page)).findIndex((t) => t.includes(TEXTS5[id]!));
  expect(at).toBeGreaterThanOrEqual(0);
  await page.keyboard.press(`Digit${at + 1}`);
}
