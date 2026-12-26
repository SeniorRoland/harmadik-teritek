import { readFileSync } from 'node:fs';
import { FAMILY_PHOTO_ALIGN, PROLOGUE } from '../../src/config';
import { TEXTS } from '../../src/story/chapter1/texts.hu';
import { readingTime } from '../../src/ui/SubtitleQueue';
import { familyPhotoPose } from '../../src/interact/PhotoAlign';
import { expect, type Page } from './fixtures';

export interface State {
  frames: number; paused: boolean; x: number; z: number; eyeY: number; yaw: number; doors: Record<string, number>;
  calls: number; triangles: number; lamps: string[];
  beat: string; clues: string[]; sequence?: string; sequenceTime: number; prologue: string; inspecting?: string; aligning: string;
}
export const state = (page: Page) => page.evaluate(() => (window as any).__game.state() as State);

/** Az ASSETS.md „Még hiányzó modellek” táblázata: ezek helyén szürke doboz áll, a figyelmeztetésük várt. */
export const PENDING = readFileSync('ASSETS.md', 'utf8').split('\n').filter((l) => l.split('|').length === 6).flatMap((l) => /^\| `([\w-]+\.glb)`/.exec(l)?.[1] ?? []);
const onlyPending = (text: string) => /^Hiányzó fájlok/.test(text) && text.split(': ')[1]!.split(', ').every((f) => PENDING.includes(f.replace('models/', '')));

export function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => {
    // A megjelenítő jelzése nem hiba. Az X3595 az n8ao árnyékszűrőjéé a Windows fordítójától; mellette más figyelmeztetés már hiba.
    const onlyAo = /warning X3595/.test(m.text()) && [...m.text().matchAll(/(?:warning|error) X\d+/g)].every(([w]) => w === 'warning X3595');
    const expected = onlyAo || onlyPending(m.text()) || ['GL Driver Message', 'KHR_parallel_shader_compile'].some((t) => m.text().includes(t));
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

/** Végigjátssza a prológust valódi gombokkal: út, elakadás, elakadásjelző, SMS, gyalog a faluba. */
export async function playPrologue(page: Page, look: (phase: string) => Promise<void> = async () => {}): Promise<void> {
  const { stop, drive, tries, trunk, leaveAt, title } = PROLOGUE, east = -Math.PI / 2;
  const phase = async (wanted: string) => { expect((await state(page)).prologue).toBe(wanted); await look(wanted); };
  const go = (x: number, z: number, yaw: number) => page.evaluate(([a, b, c]) => { const g = (window as any).__game; g.teleport(a, b, c); g.advance(0.1); }, [x, z, yaw] as const);
  const word = page.locator('.crosshair');
  await advance(page, 5);
  await phase('drive');
  await advance(page, drive.cruise + drive.brake);
  await phase('stuck');
  for (let i = 0; i < tries.count; i++) {
    const key = i % 2 ? 'KeyS' : 'KeyW';
    await page.keyboard.down(key); await advance(page, 1.5); await page.keyboard.up(key); await advance(page, 1);
  }
  await advance(page, 3);
  await phase('exit');
  await expect(word).toContainText('Kiszáll');
  await page.keyboard.press('KeyE'); await advance(page, 2);
  await phase('trunk');
  await go(stop.x - trunk.back - 1, stop.z, east);
  await expect(word).toContainText('Elővesz');
  await page.keyboard.press('KeyE');
  await go(stop.x - 7, stop.z, -east);
  await phase('carry');
  await expect(word).toContainText('Letesz');
  await page.keyboard.press('KeyE');
  await advance(page, 6.5);
  await phase('sms');
  await page.keyboard.press('KeyE'); await advance(page, 0.5);
  await phase('walk');
  await go(stop.x + leaveAt - 0.5, -1.8, east);
  // A cím megvárja, hogy Dani végigmondja a gondolatait.
  await advance(page, readingTime(TEXTS['prologue.invited']!) + readingTime(TEXTS['prologue.onFoot']!));
  await page.keyboard.down('KeyW'); await advance(page, 1.5); await page.keyboard.up('KeyW');
  await phase('title');
  await advance(page, title + 2);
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
