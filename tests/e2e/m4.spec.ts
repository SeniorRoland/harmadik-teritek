import { expect, type Page, test } from './fixtures';
import { FAMILY_PHOTO_ALIGN as F } from '../../src/config';
import { CLUE_POSES, lookAt } from '../cluePoses';
import { advance, align, begin, nextFrame, state, PLAIN } from './helpers';

/** Leveszi a képet a falról. */
async function take(page: Page): Promise<void> {
  const { stand, aim } = CLUE_POSES.familyPhoto;
  const { yaw, pitch } = lookAt([stand[0], 1.7, stand[1]], aim);
  await page.evaluate(([x, z, a, b]) => {
    const g = (window as any).__game;
    g.teleport(x, z, a);
    g.look(a, b);
    g.advance(0.05);
  }, [stand[0], stand[1], yaw, pitch] as const);
  await expect(page.locator('.crosshair')).toContainText('Megnéz');
}

/** Megállítja a játékot, hogy csak az `advance` léptesse; a szünetképernyő nem takar. */
async function freeze(page: Page): Promise<void> {
  await page.evaluate(() => document.exitPointerLock());
  await expect.poll(async () => (await state(page)).paused).toBe(true);
  await page.addStyleTag({ content: '.overlay, .debug, .subtitle { visibility: hidden !important }' });
}

async function shot(page: Page, name: string): Promise<Buffer> {
  await nextFrame(page);
  return page.screenshot({ path: `test-results/m4-${name}.png` });
}

/** Két képernyőkép átlagos eltérése (0..255) a középső részen: egymáson, és a legkisebb érték 4 vagy 8 képponttal eltolva. */
const difference = (page: Page, a: Buffer, b: Buffer) => page.evaluate(async ([x, y]) => {
  const pixels = async (data: string) => {
    const bitmap = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob());
    const canvas = new OffscreenCanvas(bitmap.width, bitmap.height), g = canvas.getContext('2d')!;
    g.filter = 'blur(2px)'; // a szemcse ne számítson
    g.drawImage(bitmap, 0, 0);
    return g.getImageData(0, 0, bitmap.width, bitmap.height);
  };
  const p = await pixels(x), q = await pixels(y), { width: w, height: h } = p;
  const mean = (dx: number, dy: number) => {
    let sum = 0, n = 0;
    for (let j = Math.floor(h * 0.1); j < h * 0.9; j++) for (let i = Math.floor(w * 0.2); i < w * 0.8; i++) for (let c = 0; c < 3; c++) {
      sum += Math.abs(p.data[(j * w + i) * 4 + c]! - q.data[((j + dy) * w + i + dx) * 4 + c]!);
      n++;
    }
    return sum / n;
  };
  const shifts = [-8, -4, 4, 8].flatMap((s) => [mean(s, 0), mean(0, s)]);
  return { same: mean(0, 0), shifted: Math.min(...shifts) };
}, [a.toString('base64'), b.toString('base64')] as const);

test.describe('M4: fotóillesztés', () => {
  test('a kép pontosan ráugrik a térre, látszik a múlt, és meglesz a nyom', async ({ page }) => {
    const errors = await begin(page);
    await take(page);
    await freeze(page);
    await shot(page, '0-falon');
    // Az illesztés gombja csak egérzárral él, ezért szünet nélkül vesszük le.
    await page.evaluate(() => document.querySelector('canvas')!.requestPointerLock());
    await expect.poll(async () => (await state(page)).paused).toBe(false);
    await page.keyboard.press('KeyE');
    await freeze(page);
    expect(await state(page)).toMatchObject({ aligning: 'seeking', clues: [] });
    await expect(page.locator('.crosshair')).toBeHidden();
    await advance(page, 0.1);
    await shot(page, '1-kezben');

    await align(page);
    await page.evaluate(() => { const g = (window as any).__game; g.teleport(3.7, 8.6, g.state().yaw); g.advance(0.05); });
    await shot(page, '2-kozel');
    await align(page);
    await advance(page, 0.3);
    await shot(page, '3-illeszkedik');
    await advance(page, 0.6);
    expect((await state(page)).aligning).toBe('snapping');
    await shot(page, '4-raugrik');
    for (let i = 0; i < 40 && (await state(page)).aligning === 'snapping'; i++) await advance(page, 0.05);
    expect(await state(page)).toMatchObject({ aligning: 'past', clues: ['familyPhoto'] });
    const photo = await shot(page, '5-foto');
    await advance(page, F.pastDuration / 2);
    const past = await shot(page, '6-mult');

    // A fénykép és a tér egyezik: bármerre eltolva nagyobb az eltérés.
    const d = await difference(page, photo, past);
    console.log(`fotó–tér eltérés: ${d.same.toFixed(2)}, eltolva legalább: ${d.shifted.toFixed(2)}`);
    expect(d.same).toBeLessThan(d.shifted * 0.9);

    await advance(page, F.pastDuration / 2 + F.snapTime + 0.2);
    expect((await state(page)).aligning).toBe('off');
    await shot(page, '7-jelen');
    expect(errors).toEqual([]);
  });

  test('rossz helyen nem illeszkedik, a kép visszatehető és újra levehető', async ({ page }) => {
    const errors = await begin(page, PLAIN);
    await take(page);
    await page.keyboard.press('KeyE');
    await advance(page, 5);
    expect(await state(page)).toMatchObject({ aligning: 'seeking', clues: [] });
    await page.keyboard.press('KeyE');
    expect(await state(page)).toMatchObject({ aligning: 'off', clues: [] });
    await take(page);
    await page.keyboard.press('KeyE');
    await page.evaluate(() => (window as any).__game.skipTo('rumble'));
    expect((await state(page)).aligning).toBe('off');
    expect(errors).toEqual([]);
  });

  test('a renderFamilyPhoto PNG-be menti a képet', async ({ page }) => {
    const errors = await begin(page);
    const [download] = await Promise.all([
      page.waitForEvent('download'), page.evaluate(() => (window as any).__game.renderFamilyPhoto()),
    ]);
    expect(download.suggestedFilename()).toBe('family_photo.png');
    await download.saveAs('test-results/m4-family_photo.png');
    expect(errors).toEqual([]);
  });
});
