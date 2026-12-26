import { FAMILY_PHOTO_ALIGN } from '../../src/config';
import { familyPhotoPose } from '../../src/interact/PhotoAlign';
import { expect, type Page } from './fixtures';

export interface State {
  frames: number; paused: boolean; x: number; z: number; eyeY: number; yaw: number; doors: Record<string, number>;
  calls: number; triangles: number; lamps: string[];
  beat: string; clues: string[]; sequence?: string; sequenceTime: number; inspecting?: string; aligning: string;
}
export const state = (page: Page) => page.evaluate(() => (window as any).__game.state() as State);

export function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => {
    // A megjelenítő jelzése nem hiba. Az X3595 az n8ao árnyékszűrőjéé a Windows fordítójától; mellette más figyelmeztetés már hiba.
    const onlyAo = /warning X3595/.test(m.text()) && [...m.text().matchAll(/(?:warning|error) X\d+/g)].every(([w]) => w === 'warning X3595');
    const expected = onlyAo || ['GL Driver Message', 'KHR_parallel_shader_compile'].some((t) => m.text().includes(t));
    if (['error', 'warning'].includes(m.type()) && !expected) errors.push(m.text());
  });
  return errors;
}

/** Falu, berendezés és tükröződés nélkül: azoknak a teszteknek, amelyek nem a látványt nézik. */
export const PLAIN = 'low&plain';

/** Alapból alacsony minőségen: a szoftveres megjelenítőnek ez is lassú. */
export async function load(page: Page, quality = 'low'): Promise<void> {
  await page.goto(`/?debug=1&quality=${quality}`);
  await page.waitForFunction(() => (window as any).__game?.state().loaded, undefined, { timeout: 40_000 });
}

export async function press(page: Page, name: 'Új játék' | 'Folytatás'): Promise<void> {
  await page.getByRole('button', { name }).click();
  // Az első új játék előtt a fényerőt kell beállítani.
  const next = page.getByRole('button', { name: 'Tovább' });
  if (await next.isVisible()) await next.click();
  await expect.poll(async () => (await state(page)).paused).toBe(false);
}

/** Új játék, az introt átugorva. */
export async function begin(page: Page, quality?: string): Promise<string[]> {
  const errors = watchErrors(page);
  await load(page, quality);
  await press(page, 'Új játék');
  await page.evaluate(() => (window as any).__game.skipTo('approach'));
  return errors;
}

export const advance = (page: Page, seconds: number) => page.evaluate((s) => (window as any).__game.advance(s), seconds);

/** A futó jelenet megadott pillanatáig játszik: a közben kirajzolt képkockák idejét is beszámítja. */
export const advanceTo = (page: Page, second: number) => page.evaluate((s) => {
  const g = (window as any).__game;
  g.advance(Math.max(0, s - g.state().sequenceTime));
  return document.querySelector('.subtitle')?.textContent;
}, second);

/** A családi kép nézőpontjába állítja a játékost. */
export const align = (page: Page) => page.evaluate(([x, z, yaw, pitch]) => {
  const g = (window as any).__game;
  g.teleport(x, z, yaw);
  g.look(yaw, pitch);
}, [FAMILY_PHOTO_ALIGN.camera.x, FAMILY_PHOTO_ALIGN.camera.z, familyPhotoPose().yaw, familyPhotoPose().pitch] as const);

/** Megvárja, hogy a legutóbbi változás ki is rajzolódjon. */
export async function nextFrame(page: Page): Promise<void> {
  const { frames } = await state(page);
  await expect.poll(async () => (await state(page)).frames, { timeout: 20_000 }).toBeGreaterThan(frames + 1);
}
