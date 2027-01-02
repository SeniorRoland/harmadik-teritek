import { CHAPTER4 as C, GROUND, MINE as M } from '../../src/config';
import { ALIVE, SIGNAL_IDS, SIGNALS, tapTimes } from '../../src/story/chapter4/puzzles/signals';
import { TEXTS4 } from '../../src/story/chapter4/texts.hu';
import { signalRow } from '../../src/world/mine/pieces';
import { expect, type Page, test } from './fixtures';
import { advance, load, press, state, watchErrors } from './helpers';

const { signal: S } = C, TAPS = tapTimes(SIGNALS[ALIVE]).length;
const now = (page: Page) => state(page) as Promise<any>;
const mine = (page: Page) => page.evaluate(() => (window as any).__game.mine()) as Promise<any>;
const said = (page: Page) => page.locator('.subtitle').textContent();
const first = (id: string) => TEXTS4[id]!.split('\n')[0]!;
const opened = (page: Page) => expect.poll(async () => { await advance(page, 0.2); return (await now(page)).opening; }, { timeout: 60_000 }).toBe(false);

/** `gone`: Gábor már az udvarról elhajtott. */
async function start(page: Page, gone = false): Promise<string[]> {
  const errors = watchErrors(page);
  await load(page);
  await press(page, 'Új játék');
  await page.evaluate(() => (window as any).__game.skipTo('signal'));
  await opened(page);
  if (gone) await until(page, 60, "m.flags.includes('plowGone')");
  return errors;
}
/** Addig játszik, amíg a feltétel nem teljesül; közben gyűjti a feliratokat. */
const until = async (page: Page, seconds: number, done: string): Promise<{ ok: boolean; lines: string[] }> => page.evaluate(([s, code]) => {
  const g = (window as any).__game, test = new Function('g', 'm', `return ${code}`), lines: string[] = [];
  for (let t = 0; t < s; t += 0.1) {
    g.advance(0.1);
    const text = document.querySelector('.subtitle')?.textContent ?? '';
    if (text && lines.at(-1) !== text) lines.push(text);
    if (test(g, g.mine())) return { ok: true, lines };
  }
  return { ok: false, lines };
}, [seconds, done] as const);
/** A tábla elé áll, és a jelre néz. */
async function aim(page: Page, id: (typeof SIGNAL_IDS)[number]): Promise<void> {
  await page.evaluate(([x, y, z]) => {
    const g = (window as any).__game;
    g.teleport(x, z + 1.4, 0, 0);
    for (let i = 0; i < 2; i++) { const s = g.state(); g.look(Math.atan2(s.x - x, s.z - z), Math.atan2(y - s.eyeY, Math.hypot(x - s.x, z - s.z))); g.advance(0.1); }
  }, [M.signals.x, signalRow(SIGNAL_IDS.indexOf(id)), M.compressor.z0 + M.compressor.wall] as const);
}

test.describe('M24: a kopogás értelme', () => {
  test('Gábor elhajt, a csőből kopogás szól, és a jó jel mellett a pöttyök az ütésekkel együtt jelennek meg', async ({ page }) => {
    test.setTimeout(180_000);
    const errors = await start(page), reloaded = page.waitForEvent('load', { timeout: 150_000 });
    // Bentről: beül, kitolat, elmegy. Közben a jelenet még vár.
    expect((await until(page, 40, "m.plow.phase === 'going'")).ok).toBe(true);
    expect((await mine(page)).signal).toMatchObject({ clock: 0, taps: 0, dots: 0 });
    const left = await until(page, 40, 'm.signal.taps === 1');
    expect(left.ok).toBe(true);
    expect(left.lines.join(' ')).toContain(first('signal.plow'));
    await aim(page, 'hurt');
    // Amíg nem szólt róla, nem jelölhet.
    expect((await mine(page)).target).toBe('');
    const heard = await until(page, 20, `m.signal.clock > ${S.hear + 0.5}`);
    expect(heard.lines.join(' ')).toContain(first('caption.signal'));
    expect((await mine(page)).signal.taps).toBe(TAPS);
    expect((await until(page, 20, 'document.querySelector(".subtitle")?.textContent === ""')).lines.join(' ')).toContain(first('signal.board'));

    await aim(page, 'hurt');
    expect((await mine(page)).target).toBe('signal:hurt');
    await expect(page.locator('.crosshair')).toContainText(TEXTS4['action.mark']!);
    await expect(page.locator('.keys')).toContainText(TEXTS4['action.mark']!);
    await page.keyboard.press('KeyE');
    await advance(page, 0.3);
    expect(await said(page)).toContain(first('signal.wrong'));
    expect((await now(page)).clues).not.toContain('signals');

    await aim(page, ALIVE);
    await page.keyboard.press('KeyE');
    await advance(page, 0.1);
    expect((await now(page)).clues).toContain('signals');
    const { taps } = (await mine(page)).signal;
    // Hang és kép egyszerre: annyi pötty van, ahány koppanás.
    for (let i = 0; i < 12; i++) { await advance(page, 0.4); const { signal: s } = await mine(page); expect(s.dots).toBe(s.taps - taps); }
    expect((await mine(page)).signal.dots).toBe(TAPS);
    const end = await until(page, S.cut + 2, "g.state().beat === 'end'");
    expect(end.ok).toBe(true);
    expect(end.lines.join(' ')).toContain(first('signal.end'));

    // A sötétben még három koppanás, aztán a cím, végül a főmenü.
    await expect(page.getByText(TEXTS4['title.chapter4']!)).toBeHidden();
    await advance(page, C.end.title - 0.5);
    expect((await mine(page)).signal.taps).toBe(taps + TAPS + C.end.knocks);
    await advance(page, 1);
    await expect(page.getByText(TEXTS4['title.chapter4']!)).toBeVisible();
    await advance(page, C.end.leave).catch(() => {});
    await reloaded;
    await expect(page.getByRole('button', { name: '4. fejezet' })).toBeVisible({ timeout: 40_000 });
    expect(errors).toEqual([]);
  });

  test('Dani elreteszeli az ajtót; Gábor bevilágít, rángatja, beszél hozzá, és csak utána megy el', async ({ page }) => {
    test.setTimeout(150_000);
    const errors = await start(page), door = M.doors.find((d) => d.id === 'mine-compressor')!, { visit: V } = C;
    await page.evaluate(() => (window as any).__game.skipTo('chase'));
    await opened(page);
    await page.evaluate(([x, z, y]) => { const g = (window as any).__game; g.teleport(x - 1.2, z, -Math.PI / 2, y); g.look(-Math.PI / 2, -0.1); g.advance(0.2); }, [door.x, door.z, GROUND.level] as const);
    await page.keyboard.press('KeyE');
    await advance(page, 1.4);
    // A küszöbön még nincs biztonságban; beljebb lépve az ajtó becsukódik mögötte.
    await page.evaluate(([x, z]) => { const g = (window as any).__game; g.teleport(x + 0.2, z, Math.PI / 2, 0); g.advance(0.1); }, [door.x, door.z] as const);
    expect((await now(page)).beat).toBe('chase');
    await page.evaluate(([x, z]) => { const g = (window as any).__game; g.teleport(x + 1.3, z, 0, 0); g.look(Math.PI / 2, -0.3); g.advance(0.3); }, [door.x, door.z] as const);
    expect(await said(page)).toContain(first('bolt.warn'));
    await expect(page.locator('.subtitle')).toHaveClass(/thought/);
    await expect(page.locator('.crosshair')).toContainText(TEXTS4['action.bolt']!);
    await expect(page.locator('.keys')).toContainText(TEXTS4['action.bolt']!);
    await page.keyboard.press('KeyE');
    await advance(page, 0.2);
    // Bereteszelve, amíg Gábor kint van, nincs vele dolga.
    expect((await mine(page)).target).toBe('');
    const came = await page.evaluate(([sx, sz]) => {
      const g = (window as any).__game;
      let jump = 0, last = g.mine().gabor, t = 0;
      for (; t < 40; t += 0.1) { g.advance(0.1); const { gabor } = g.mine(); jump = Math.max(jump, Math.hypot(gabor.x - last.x, gabor.z - last.z)); last = gabor; if (Math.hypot(gabor.x - sx, gabor.z - sz) < 0.4) break; }
      return { beat: g.state().beat, jump, t, door: g.state().doors['mine-compressor'] };
    }, [V.stand.x, V.stand.z] as const);
    expect(came.beat).toBe('signal');
    expect(came.t).toBeLessThan(30);
    expect(came.jump).toBeLessThan(0.4);
    expect(Math.abs(came.door)).toBeLessThan(0.01);

    // Végigmondja, Dani csak magában válaszol; a fénye a réseken át bejut.
    expect((await mine(page)).signal.torch).toBeGreaterThan(0);
    const plea = await until(page, 90, '!m.gabor || m.gabor.x < 312');
    expect(plea.ok).toBe(true);
    const lines = ['bolt.1', 'bolt.1.after', 'bolt.2', 'bolt.2.after', 'bolt.4', 'bolt.4.after', 'bolt.5', 'bolt.3', 'bolt.3.after'].map((id) => plea.lines.findIndex((l) => l.includes(first(id))));
    expect(lines).toEqual([...lines].sort((p, q) => p - q));
    expect(lines).not.toContain(-1);

    // Minden ütés megszólalt, és az ajtó a helyén maradt.
    const { signal: after } = await mine(page);
    expect(after.blows).toBe(Object.values(V.acts).reduce((n, { blows }) => n + blows.length, 0));
    expect(after.shake).toBe(0);
    expect((await now(page)).doors['mine-compressor']).toBe(0);

    // Utána elmegy, és az ajtó megint nyitható.
    expect((await until(page, 12, 'm.gabor && m.gabor.x < 309')).ok).toBe(true);
    await page.keyboard.press('KeyE');
    await advance(page, 1.4);
    expect(Math.abs((await now(page)).doors['mine-compressor'])).toBeGreaterThan(0.5);
    expect((await until(page, 60, "m.plow.phase === 'going'")).ok).toBe(true);
    expect((await until(page, 60, 'm.signal.taps > 0')).ok).toBe(true);
    expect(errors).toEqual([]);
  });

  test('aki nem reteszeli el az ajtót, annál Dani az utolsó pillanatban megteszi', async ({ page }) => {
    const errors = await start(page);
    await page.evaluate(() => (window as any).__game.skipTo('chase'));
    await opened(page);
    await page.evaluate(() => (window as any).__game.teleport(319, 2.6, 0, 0));
    await advance(page, 0.3);
    const door = M.doors.find((d) => d.id === 'mine-compressor')!;
    expect((await until(page, 40, `m.signal.bolted`)).ok).toBe(true);
    const { gabor } = await mine(page);
    expect(Math.hypot(gabor.x - door.x, gabor.z - door.z)).toBeLessThan(C.visit.last);
    expect((await until(page, 40, `document.querySelector('.subtitle')?.textContent.includes(${JSON.stringify(first('bolt.1'))})`)).ok).toBe(true);
    expect(errors).toEqual([]);
  });

  test('aki kisétál, azt megvárja; aki nem jön rá, annak egy perc után Dani megtalálja', async ({ page }) => {
    test.setTimeout(150_000);
    const errors = await start(page, true);
    await until(page, 20, 'm.signal.clock > 2');
    await page.evaluate(([x, z, y]) => { const g = (window as any).__game; g.teleport(x, z, 0, y); g.advance(0.2); }, [312, 2, GROUND.level] as const);
    const { clock } = (await mine(page)).signal;
    await advance(page, 10);
    expect((await mine(page)).signal.clock).toBeCloseTo(clock, 1);
    await page.evaluate(([x, z]) => { const g = (window as any).__game; g.teleport(x, z, 0, 0); }, [317.2, 2] as const);
    expect((await until(page, S.hear + S.limit + 5, "g.state().clues.includes('signals')")).ok).toBe(true);
    expect((await until(page, S.cut + 2, "g.state().beat === 'end'")).ok).toBe(true);
    expect(errors).toEqual([]);
  });

  test('a zárójelenet közben mentett játék ott folytatódik, a hókotró nélkül; a jel bekerül a naplóba', async ({ page }) => {
    test.setTimeout(150_000);
    const errors = await start(page, true);
    await until(page, 30, `m.signal.clock > ${S.hear + 0.5}`);
    await aim(page, ALIVE);
    await page.keyboard.press('KeyE');
    await advance(page, 1);
    await load(page);
    await press(page, 'Folytatás');
    await opened(page);
    expect(await now(page)).toMatchObject({ beat: 'signal', clues: expect.arrayContaining(['signals']) });
    expect((await mine(page)).plow.phase).toBe('away');
    await page.keyboard.press('Tab');
    await expect(page.getByText(TEXTS4['clue.signals.note']!)).toBeVisible();
    await page.keyboard.press('Tab');
    expect((await until(page, S.cut + 2, "g.state().beat === 'end'")).ok).toBe(true);
    expect(errors).toEqual([]);
  });
});
