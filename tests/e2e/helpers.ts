import { FAMILY_PHOTO_ALIGN } from '../../src/config';
import { familyPhotoPose } from '../../src/interact/PhotoAlign';
import { expect, type Page } from './fixtures';

export interface State {
  frames: number; paused: boolean; x: number; z: number; eyeY: number; yaw: number; doors: Record<string, number>;
  beat: string; clues: string[]; sequence?: string; inspecting?: string; aligning: string;
}
export const state = (page: Page) => page.evaluate(() => (window as any).__game.state() as State);

export function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => {
    // A szoftveres megjelenítő jelzése és a hiányzó modellek szándékos figyelmeztetése nem hiba.
    const expected = ['GL Driver Message', 'Helyettesítő dobozok'].some((t) => m.text().includes(t));
    if (['error', 'warning'].includes(m.type()) && !expected) errors.push(m.text());
  });
  return errors;
}

export async function load(page: Page): Promise<void> {
  await page.goto('/?debug=1');
  await page.waitForFunction(() => (window as any).__game?.state().frames > 1, undefined, { timeout: 40_000 });
}

export async function press(page: Page, name: 'Új játék' | 'Folytatás'): Promise<void> {
  await page.getByRole('button', { name }).click();
  await expect.poll(async () => (await state(page)).paused).toBe(false);
}

/** Új játék, az introt átugorva. */
export async function begin(page: Page): Promise<string[]> {
  const errors = watchErrors(page);
  await load(page);
  await press(page, 'Új játék');
  await page.evaluate(() => (window as any).__game.skipTo('approach'));
  return errors;
}

export const advance = (page: Page, seconds: number) => page.evaluate((s) => (window as any).__game.advance(s), seconds);

/** A családi kép nézőpontjába állítja a játékost. */
export const align = (page: Page) => page.evaluate(([x, z, yaw, pitch]) => {
  const g = (window as any).__game;
  g.teleport(x, z, yaw);
  g.look(yaw, pitch);
}, [FAMILY_PHOTO_ALIGN.camera.x, FAMILY_PHOTO_ALIGN.camera.z, familyPhotoPose().yaw, familyPhotoPose().pitch] as const);

/** Megvárja, hogy a legutóbbi változás ki is rajzolódjon. */
export async function nextFrame(page: Page): Promise<void> {
  const { frames } = await state(page);
  await expect.poll(async () => (await state(page)).frames).toBeGreaterThan(frames + 1);
}
