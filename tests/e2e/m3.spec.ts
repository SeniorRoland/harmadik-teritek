import { expect, type Page, test } from './fixtures';
import { MUMBLE } from '../../src/config';
import { TEXTS } from '../../src/story/chapter1/texts.hu';
import { advance, begin, load, press, state, watchErrors, PLAIN } from './helpers';

interface Meter { running: boolean; ready: boolean; left: number; right: number }
const meter = (page: Page) => page.evaluate(() => (window as any).__game.audio() as Meter);
const loudness = async (page: Page) => { const m = await meter(page); return m.left + m.right; };

/** A legnagyobb jelszint fülenként a megadott valós időben, és hány hangos pillanat szólt irány nélkül. */
const listen = (page: Page, ms: number) => page.evaluate((time) => new Promise<{ left: number; right: number; flat: number }>((done) => {
  const g = (window as any).__game, max = { left: 0, right: 0, flat: 0 }, until = performance.now() + time;
  const id = setInterval(() => {
    const m = g.audio();
    max.left = Math.max(max.left, m.left);
    max.right = Math.max(max.right, m.right);
    if (m.left > 0.06 && Math.abs(m.left / m.right - 1) < 0.0005) max.flat++;
    if (performance.now() > until) { clearInterval(id); done(max); }
  }, 40);
}), ms);

/** Megvárja, hogy tényleg szóljon a hang: a fej nélküli böngésző kimenete másodperceket késik. */
async function ready(page: Page): Promise<void> {
  await expect.poll(async () => (await meter(page)).ready, { timeout: 20_000 }).toBe(true);
  await expect.poll(() => loudness(page), { timeout: 20_000 }).toBeGreaterThan(0.002);
  await page.waitForTimeout(500);
}

/**
 * Megvárja, hogy legyen iránya a hangoknak. A böngésző a hang indulásakor kezdi betölteni a fejmodellt (HRTF),
 * és addig mindkét fülbe ugyanazt adja; terhelt gépen ez másodpercekig tart. A rádió itt jobbról szól.
 */
async function directional(page: Page): Promise<void> {
  await page.evaluate(() => { const g = (window as any).__game; g.teleport(2, 3.5, 0); g.advance(0.1); });
  const started = Date.now();
  await expect.poll(async () => { const m = await meter(page); return m.right / m.left; }, { timeout: 20_000 }).toBeGreaterThan(1.05);
  console.log(`irányhallás kész: ${Date.now() - started} ms`);
}

test.use({ viewport: { width: 320, height: 180 } });

test.describe('M3: hang és koppanás', () => {
  test('a hang kattintásra indul, szünetben és nyitott napló mellett áll', async ({ page }) => {
    const errors = watchErrors(page);
    await load(page, PLAIN);
    expect((await meter(page)).ready).toBe(false);
    await press(page, 'Új játék');
    await ready(page);
    await page.evaluate(() => (window as any).__game.skipTo('approach'));
    await expect.poll(async () => (await meter(page)).running).toBe(true);
    await expect.poll(() => loudness(page)).toBeGreaterThan(0.002);
    await page.keyboard.press('Tab');
    await expect.poll(async () => (await meter(page)).running).toBe(false);
    await page.keyboard.press('Tab');
    await expect.poll(async () => (await meter(page)).running).toBe(true);
    await page.evaluate(() => document.exitPointerLock());
    await expect.poll(async () => (await meter(page)).running).toBe(false);
    expect(errors).toEqual([]);
  });

  test('beszéd alatt a környezet visszahúzódik, utána visszatér', async ({ page }) => {
    await load(page, PLAIN);
    await press(page, 'Új játék');
    await ready(page);
    await page.evaluate(() => (window as any).__game.skipTo('approach'));
    const beds = () => page.evaluate(() => (window as any).__game.audio().beds as number);
    await expect.poll(beds, { timeout: 20_000 }).toBe(1);
    await page.evaluate(() => (window as any).__game.findClue('coat'));
    await expect.poll(beds).toBe(MUMBLE.duck.level);
    await expect.poll(beds, { timeout: 30_000 }).toBe(1);
  });

  test('a koppanás előtt csend van, utána a rádió néma marad', async ({ page }) => {
    const errors = await begin(page, PLAIN);
    await ready(page);
    await page.evaluate(() => { const g = (window as any).__game; g.teleport(4, 4, 0); g.advance(0.1); });
    const before = await listen(page, 3000);
    await page.evaluate(() => (window as any).__game.skipTo('knock'));
    // A csend kezdetéig ugrunk, és kivárjuk az elhalkulást meg Dani lélegzetét.
    await advance(page, 7.1);
    await page.waitForTimeout(700);
    const silent = await listen(page, 500);
    expect(silent.left + silent.right).toBeLessThan((before.left + before.right) * 0.5);
    await advance(page, 24);
    expect((await state(page)).beat).toBe('aftermath');
    expect(errors).toEqual([]);
  });

  // Minden helyen úgy áll a játékos, hogy a kamra oldalra essen. A nézésirány: 0 = észak, π/2 = nyugat.
  // Úgy állunk, hogy a hang lehetőleg oldalról jöjjön: háttal alig volna különbség a két fül között.
  const places = [
    ['kamra', 4.6, 1.5, 0, 'left'], ['konyha', 7, 2, 0, 'left'], ['előszoba', 6.5, 7.5, -Math.PI / 2, 'left'],
    ['nappali', 2, 7, Math.PI / 2, 'right'], ['háló', 9, 6, 2.4, 'right'],
  ] as const;
  for (const [name, x, z, yaw, side] of places) {
    test(`a koppanás a kamra felől hallatszik: ${name}`, async ({ page }) => {
      const errors = await begin(page, PLAIN);
      await ready(page);
      await directional(page);
      await page.evaluate(([a, b, c]) => {
        const g = (window as any).__game;
        g.teleport(a, b, c);
        g.skipTo('knock');
        g.advance(7.1);
      }, [x, z, yaw] as const);
      // A környezet hangja itt valós időben halkul el, utána jön a három ütés.
      await page.waitForTimeout(700);
      await advance(page, 1.95);
      const heard = await listen(page, 2600);
      const near = side === 'left' ? heard.left : heard.right, far = side === 'left' ? heard.right : heard.left;
      const db = 20 * Math.log10(near / far);
      console.log(`${name}: ${db.toFixed(1)} dB különbség, szint ${near.toFixed(4)}`);
      expect(near).toBeGreaterThan(0.01);
      expect(db).toBeGreaterThan(1.5);
      expect(heard.flat, 'mindhárom ütésnek van iránya').toBe(0);
      expect(errors).toEqual([]);
    });
  }

  test('a felirattal együtt mormogás szól, irány nélkül, és a felirat eltűnéséig elhallgat', async ({ page }) => {
    const errors = await begin(page, PLAIN);
    await ready(page);
    await page.evaluate(() => { const g = (window as any).__game; g.teleport(-3, 1.5, 0); g.advance(4); });
    await page.waitForTimeout(1200);
    const wind = await listen(page, 1200);
    await page.evaluate(() => (window as any).__game.findClue('coat'));
    await expect(page.locator('.subtitle')).toHaveText(TEXTS['clue.coat.say']!.split('\n')[0]!);
    const speech = await listen(page, 2500);
    console.log(`szél: ${wind.left.toFixed(4)}, mormogás: ${speech.left.toFixed(4)} / ${speech.right.toFixed(4)}`);
    expect(speech.left).toBeGreaterThan(wind.left * 2);
    expect(Math.abs(speech.left / speech.right - 1)).toBeLessThan(0.05);
    await expect(page.locator('.subtitle')).toHaveText('', { timeout: 15_000 });
    await page.waitForTimeout(800);
    expect((await listen(page, 800)).left).toBeLessThan(speech.left * 0.5);
    expect(errors).toEqual([]);
  });

  test('az udvarra nem hallatszik ki a ház', async ({ page }) => {
    const errors = await begin(page, PLAIN);
    await ready(page);
    await directional(page);
    // Két lépésre a rádiótól, de a falon kívül; a szélnek nincs iránya, a rádiónak és a koppanásnak volna.
    const level = async (x: number) => {
      await page.evaluate((a) => { const g = (window as any).__game; g.teleport(a, 1.5, 0); g.skipTo('knock'); g.advance(7.1); }, x);
      await page.waitForTimeout(1500);
      await advance(page, 1.95);
      return listen(page, 2600);
    };
    const yard = await level(-3), pantry = await level(4.6);
    console.log(`udvar: ${yard.left.toFixed(4)} / ${yard.right.toFixed(4)}, kamra: ${pantry.left.toFixed(4)} / ${pantry.right.toFixed(4)}`);
    expect(yard.left + yard.right).toBeLessThan((pantry.left + pantry.right) * 0.25);
    expect(errors).toEqual([]);
  });
});
