import { CELLAR as L, CHAPTER3 as C, TUNNEL as T } from '../../src/config';
import { TEXTS3 } from '../../src/story/chapter3/texts.hu';
import { FLOOR_Y, NICHE, tunnelAt, tunnelFloor } from '../../src/world/cellarPlan';
import { expect, type Page, test } from './fixtures';
import { advance, load, PLAIN, press, state, watchErrors } from './helpers';

const now = (page: Page) => state(page) as Promise<any>;
const below = (page: Page) => page.evaluate(() => (window as any).__game.below());
const line = (page: Page) => page.locator('.subtitle').textContent();
const quiet = (page: Page) => expect.poll(async () => { await advance(page, 1); return line(page); }, { timeout: 30_000, intervals: [10] }).toBe('');
async function start(page: Page, beat: string): Promise<void> {
  await load(page, PLAIN);
  await press(page, 'Új játék');
  await page.evaluate((b) => (window as any).__game.skipTo(b), beat);
  await expect.poll(async () => { await advance(page, 0.2); return (await now(page)).opening; }, { timeout: 60_000 }).toBe(false);
  await quiet(page);
}
const stand = (page: Page, x: number, z: number, y: number) => page.evaluate(([a, b, c]) => { const g = (window as any).__game; g.teleport(a, b, 0, c); g.advance(0.2); }, [x, z, y] as const);
const face = (page: Page, x: number, y: number, z: number) => page.evaluate(([a, b, c]) => { const g = (window as any).__game, s = g.state(); g.look(Math.atan2(s.x - a, s.z - c), Math.atan2(b - s.eyeY, Math.hypot(a - s.x, c - s.z))); g.advance(0.1); }, [x, y, z] as const);
/** Előrelép az időben, és összegyűjti, ami közben a képernyőre kerül. */
const heard = (page: Page, seconds: number) => page.evaluate((n) => {
  const g = (window as any).__game, all = new Set<string>();
  for (let t = 0; t < n; t += 0.25) { g.advance(0.25); all.add(document.body.innerText); }
  return [...all].join('\n');
}, seconds);

test('M19: a csövön hallgatózni lehet, félbehagyni is, és semmi sem kopog', async ({ page }) => {
  test.setTimeout(90_000);
  const errors = watchErrors(page), pipe = [L.pipe.x, L.pipe.y, 3.6] as const, cross = page.locator('.crosshair');
  await start(page, 'cellar');
  await stand(page, 5.05, 2.4, FLOOR_Y);
  await quiet(page);
  await face(page, ...pipe);
  await expect(cross).toContainText('Megnéz');
  await page.keyboard.press('KeyE');
  await quiet(page);
  await face(page, ...pipe);
  await expect(cross).toContainText(TEXTS3['action.listen']!);

  // Félbehagyva nem mond semmit, és a játékos újra járhat.
  await page.keyboard.press('KeyE');
  await advance(page, L.listen.blendTime + 1);
  expect((await below(page)).listening).toBe(true);
  await expect(page.locator('.keys')).toContainText('Vissza');
  await page.keyboard.press('KeyE');
  await advance(page, L.listen.blendTime + 0.3);
  expect((await below(page)).listening).toBe(false);
  expect(await line(page)).toBe('');

  // Végighallgatva csak a hegy zúgását említi; a krétavonások után a karácsonyokat is.
  const knock = [TEXTS3['caption.knockNear']!, 'Három koppanás'];
  const through = async () => { await face(page, ...pipe); await page.keyboard.press('KeyE'); return heard(page, L.listen.time + 2 * L.listen.blendTime + 14); };
  const first = await through();
  expect(first).toContain(TEXTS3['pipe.listen']!);
  expect(first).not.toContain(TEXTS3['pipe.listen.years']!);
  await face(page, L.stool.x, FLOOR_Y + 0.4, L.stool.z);
  await expect(cross).toContainText('Megnéz');
  await page.keyboard.press('KeyE');
  await quiet(page);
  const second = await through();
  expect(second).toContain(TEXTS3['pipe.listen.years']!);
  for (const k of knock) expect(first + second + await heard(page, 20)).not.toContain(k);
  expect(await now(page)).toMatchObject({ beat: 'cellar', clues: expect.arrayContaining(['pipe', 'stool']) });
  expect(errors).toEqual([]);
});

test('M19: a táró fülkéjében három nyom van, a súgó pedig továbbküld', async ({ page }) => {
  test.setTimeout(90_000);
  const errors = watchErrors(page), at = tunnelAt(T.niche.s), top = NICHE.floor + T.niche.bench.height;
  await start(page, 'tunnel');
  await stand(page, at.x, at.z, tunnelFloor(T.niche.s));
  await quiet(page);
  await face(page, NICHE.back, top, at.z);
  expect(await heard(page, 12)).not.toContain(TEXTS3['carbideTin.marci']!);
  await stand(page, NICHE.mouth - 0.5, at.z, NICHE.floor);
  for (const [id, z, y] of [['carbideTin', at.z + T.niche.tin.at, top + 0.08], ['crumbs', at.z + T.niche.cloth.at, top + 0.02]] as const) {
    await quiet(page);
    await face(page, NICHE.back + 0.2, y, z);
    await expect(page.locator('.crosshair')).toContainText('Megnéz');
    await page.keyboard.press('KeyE');
    const said = await heard(page, 14);
    expect(said).toContain(TEXTS3[`clue.${id}.say`]!);
    expect(said).not.toContain(TEXTS3[`${id}.marci`]!);
  }
  await stand(page, at.x - 0.2, at.z, tunnelFloor(T.niche.s));
  await face(page, tunnelAt(T.niche.s, L.pipe.off).x, NICHE.floor + L.pipe.height, at.z);
  await page.keyboard.press('KeyE');
  await advance(page, 0.2);
  expect((await now(page)).clues).toEqual(expect.arrayContaining(['carbideTin', 'crumbs', 'dents']));
  await quiet(page);
  await advance(page, C.hintNotebook);
  await page.keyboard.press('Tab');
  await expect(page.getByText(TEXTS3['hint.forward']!)).toBeVisible();
  expect(errors).toEqual([]);
});
