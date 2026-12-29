import { CHAPTER3 as C, PLAYER, TUNNEL as T } from '../../src/config';
import { TEXTS3 } from '../../src/story/chapter3/texts.hu';
import { FLOOR_Y, tunnelAt, tunnelFloor } from '../../src/world/cellarPlan';
import { expect, type Page, test } from './fixtures';
import { advance, load, nextFrame, PLAIN, press, state, watchErrors } from './helpers';

const now = (page: Page) => state(page) as Promise<any>;
const below = (page: Page) => page.evaluate(() => (window as any).__game.below());
const opened = (page: Page) => expect.poll(async () => { await advance(page, 0.2); return (await now(page)).opening; }, { timeout: 60_000 }).toBe(false);
const shown = (page: Page, id: string, line = 0) => expect(page.getByText(TEXTS3[id]!.split('\n')[line]!)).toBeVisible();
const quiet = (page: Page) => expect.poll(async () => { await advance(page, 1); return page.locator('.subtitle').textContent(); }, { timeout: 30_000, intervals: [10] }).toBe('');

/** Valódi W billentyűvel végigmegy a pontokon, a tekintetét mindig a következőre fordítva. */
async function walk(page: Page, points: readonly { x: number; z: number }[]): Promise<void> {
  await page.keyboard.down('KeyW');
  for (const p of points) {
    const arrived = await page.evaluate(([x, z]) => {
      const g = (window as any).__game;
      for (let i = 0; i < 200; i++) {
        const s = g.state();
        if (Math.hypot(x - s.x, z - s.z) < 0.15) return true;
        g.look(Math.atan2(s.x - x, s.z - z), -0.2);
        g.advance(0.05);
      }
      return false;
    }, [p.x, p.z] as const);
    expect(arrived, `${p.x.toFixed(1)}; ${p.z.toFixed(1)}`).toBe(true);
  }
  await page.keyboard.up('KeyW');
}
/** Pontosan a célra néz. */
const face = async (page: Page, x: number, y: number, z: number) => {
  const s = await now(page), dx = x - s.x, dy = y - s.eyeY, dz = z - s.z;
  await page.evaluate(([yaw, pitch]) => { const g = (window as any).__game; g.look(yaw, pitch); g.advance(0.05); }, [Math.atan2(-dx, -dz), Math.atan2(dy, Math.hypot(dx, dz))] as const);
};

test('M16: a kamrából gyalog a rácsig: pince, táró, szemüveg, három koppanás, cím, főmenü', async ({ page }) => {
  test.setTimeout(120_000);
  const errors = watchErrors(page), echoed = () => page.evaluate(() => (window as any).__echoed as number);
  // Hány hang kapcsolódik a visszhangra: a gondolat nem, a kimondott szó igen.
  await page.addInitScript(() => {
    const P = AudioNode.prototype as any, connect = P.connect;
    (window as any).__echoed = 0;
    P.connect = function (to: unknown, ...rest: unknown[]) { if (to instanceof DelayNode) (window as any).__echoed++; return connect.call(this, to, ...rest); };
  });
  await load(page, PLAIN);
  await press(page, 'Új játék');
  await page.evaluate(() => (window as any).__game.skipTo('open'));
  await opened(page);
  expect(await now(page)).toMatchObject({ beat: 'open', lamps: ['pantry'] });
  await page.evaluate(() => (window as any).__game.teleport(4, 1.9, 0));
  if ((await below(page)).phone) await page.keyboard.press('KeyQ');
  await advance(page, 0.3);
  await shown(page, 'open.door');
  await walk(page, [{ x: 4, z: -0.4 }, { x: 4, z: -3.72 }, { x: 5.2, z: -3.72 }, { x: 5.2, z: 0.9 }]);
  expect(await below(page)).toMatchObject({ room: 'cellar', phone: true });
  expect((await below(page)).y).toBeCloseTo(FLOOR_Y, 1);
  expect((await now(page)).beat).toBe('cellar');
  await quiet(page);

  // A kibontott falat magától észreveszi, a csövet meg kell nézni.
  await walk(page, [{ x: 4.95, z: 2.3 }]);
  await shown(page, 'cellar.wall');
  await quiet(page);
  await face(page, 5.62, -2.25, 3.6);
  await expect(page.locator('.crosshair')).toContainText('Megnéz');
  await page.keyboard.press('KeyE');
  await shown(page, 'clue.pipe.say');
  await quiet(page);
  await walk(page, [{ x: 3.4, z: 2 }]);

  await walk(page, [{ x: 3.3, z: 2.6 }, { x: 3.3, z: 4.4 }, tunnelAt(1.2)]);
  expect((await now(page)).beat).toBe('tunnel');
  expect((await below(page)).room).toBe('tunnel');
  await face(page, T.x, tunnelFloor(2.1), tunnelAt(2.1).z);
  await page.keyboard.press('KeyE');
  await shown(page, 'clue.twoPrints.say');
  await quiet(page);

  // Mentés lent: a játékos ugyanott folytatja.
  await load(page, PLAIN);
  await press(page, 'Folytatás');
  await opened(page);
  expect(await now(page)).toMatchObject({ beat: 'tunnel', clues: expect.arrayContaining(['pipe', 'twoPrints']) });
  expect(await below(page)).toMatchObject({ room: 'tunnel', phone: true });
  await walk(page, Array.from({ length: 27 }, (_, i) => tunnelAt(i + 2)));

  const sign = tunnelAt(T.sign.s, T.sign.off), glasses = tunnelAt(T.length + T.glasses.beyond, T.glasses.off);
  await face(page, sign.x, tunnelFloor(T.sign.s) + T.sign.y, sign.z);
  await page.keyboard.press('KeyE');
  await shown(page, 'clue.sign.say');
  await quiet(page);
  // Betöltés óta csak a visszhang két saját ága kapcsolódott, Dani gondolatai nem.
  expect(await echoed()).toBe(2);
  await face(page, glasses.x, tunnelFloor(T.length + T.glasses.beyond), glasses.z);
  expect((await below(page)).glint).toBeGreaterThan(0);
  await advance(page, 0.1);
  expect(await now(page)).toMatchObject({ beat: 'glasses', clues: expect.arrayContaining(['sign', 'glasses']) });
  await shown(page, 'glasses.see');
  const before = await echoed();
  expect(before).toBeGreaterThan(0);
  await advance(page, C.glasses.call + 1.5);
  await shown(page, 'glasses.call');
  expect(await echoed()).toBe(before + 1);
  await advance(page, C.glasses.knock - C.glasses.call - 1.2);
  await shown(page, 'caption.knockNear');
  await advance(page, C.glasses.end - C.glasses.knock + C.end.title);
  expect((await now(page)).beat).toBe('end');
  await shown(page, 'title.chapter3');
  await Promise.all([page.waitForEvent('load'), page.evaluate((s) => (window as any).__game.advance(s), C.end.leave).catch(() => undefined)]);
  await page.waitForFunction(() => (window as any).__game?.state().loaded, undefined, { timeout: 60_000 });
  await expect(page.getByRole('button', { name: TEXTS3['menu.chapter3']! })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Folytatás' })).toBeHidden();
  expect(errors).toEqual([]);
});

test('M16: aki mindent átugrik, annak a kötelező nyomok maguktól tűnnek fel, és lekapcsolt lámpával nincs csillanás', async ({ page }) => {
  test.setTimeout(90_000);
  const errors = watchErrors(page);
  await load(page, PLAIN);
  await press(page, 'Új játék');
  await page.evaluate(() => (window as any).__game.skipTo('tunnel'));
  await opened(page);
  await page.keyboard.down('ShiftLeft');
  await walk(page, Array.from({ length: 27 }, (_, i) => tunnelAt(i + 2)));
  await page.keyboard.up('ShiftLeft');
  await quiet(page);
  expect((await now(page)).clues).toEqual(expect.arrayContaining(['pipe', 'twoPrints']));
  const at = tunnelAt(T.length + T.glasses.beyond, T.glasses.off), y = tunnelFloor(T.length + T.glasses.beyond);
  await page.keyboard.press('KeyQ');
  // A telefon fénye a következő kirajzolt képpel alszik el.
  await nextFrame(page);
  await face(page, at.x, y, at.z);
  await advance(page, 0.5);
  expect((await below(page)).glint).toBe(0);
  expect((await now(page)).beat).toBe('tunnel');
  await page.keyboard.press('KeyQ');
  await advance(page, 0.2);
  // Előbb a táblát veszi észre, utána a szemüveget.
  await shown(page, 'clue.sign.say');
  await quiet(page);
  await expect.poll(async () => { await advance(page, 0.2); return (await now(page)).beat; }).toBe('glasses');
  expect((await now(page)).eyeY).toBeLessThan(FLOOR_Y + PLAYER.eyeHeight);
  expect(errors).toEqual([]);
});
