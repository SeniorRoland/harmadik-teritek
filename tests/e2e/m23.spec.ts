import { CHAPTER4 as C, GROUND, MINE as M } from '../../src/config';
import { CASSETTE_CODE } from '../../src/story/chapter4/puzzles/cassette';
import { TEXTS4 } from '../../src/story/chapter4/texts.hu';
import { type LedgerId, LEDGER } from '../../src/world/mine/ledger';
import { spotBoxes } from '../../src/world/mine/pieces';
import { expect, type Page, test } from './fixtures';
import { advance, load, press, state, watchErrors } from './helpers';

const now = (page: Page) => state(page) as Promise<any>;
const mine = (page: Page) => page.evaluate(() => (window as any).__game.mine()) as Promise<any>;
const said = (page: Page) => page.locator('.subtitle').textContent();
const first = (id: string) => TEXTS4[id]!.split('\n')[0]!;
const hears = (page: Page, id: string) => expect.poll(async () => { await advance(page, 0.5); return said(page); }, { timeout: 30_000 }).toContain(first(id));
const quiet = (page: Page) => expect.poll(async () => { await advance(page, 1); return said(page); }, { timeout: 40_000 }).toBe('');

async function start(page: Page, beat = 'dispatch'): Promise<string[]> {
  const errors = watchErrors(page);
  await load(page);
  await press(page, 'Új játék');
  await page.evaluate((b) => (window as any).__game.skipTo(b), beat);
  await opened(page);
  return errors;
}
const opened = (page: Page) => expect.poll(async () => { await advance(page, 0.2); return (await now(page)).opening; }, { timeout: 60_000 }).toBe(false);
/** Megáll a tárgy előtt, és a közepére néz. */
async function face(page: Page, spot: string, x: number, z: number, y = 0, word = 'Megnéz'): Promise<void> {
  const { box: b } = spotBoxes().find((s) => s.spot === spot)!;
  await page.evaluate(([x, z, y, a, h, c]) => {
    const g = (window as any).__game;
    g.teleport(x, z, 0, y);
    // A fej előrébb van a testnél, ezért kétszer céloz.
    for (let i = 0; i < 2; i++) { const s = g.state(); g.look(Math.atan2(s.x - a, s.z - c), Math.atan2(h - s.eyeY, Math.hypot(a - s.x, c - s.z))); g.advance(0.2); }
  }, [x, z, y, (b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, (b.z0 + b.z1) / 2] as const);
  expect((await mine(page)).target).toBe(spot);
  await expect(page.locator('.crosshair')).toContainText(word);
}
const lands = (page: Page, x: number, z: number, yaw = 0, y: number = GROUND.level) => page.evaluate(([x, z, yaw, y]) => { const g = (window as any).__game; g.teleport(x, z, yaw, y); g.advance(0.05); }, [x, z, yaw, y] as const);
/** A lap egyik sorára viszi a mutatót, és megjelöli. */
async function mark(page: Page, id: LedgerId, row: number): Promise<void> {
  const box = (await page.locator('.ledger').boundingBox())!, dot = (await page.locator('.ledger .pointer').boundingBox())!, a = LEDGER[id].areas[row]!;
  await page.evaluate(([dx, dy]) => document.dispatchEvent(new MouseEvent('mousemove', { movementX: dx, movementY: dy, bubbles: true })), [box.x + box.width * (a.x + a.w / 2) - dot.x, box.y + box.height * (a.y + a.h / 2) - dot.y] as const);
  await page.keyboard.press('KeyE');
}
/** Beállítja a kazetta számait a billentyűkkel. */
async function dial(page: Page, code: readonly number[]): Promise<void> {
  for (const [i, digit] of code.entries()) {
    for (let k = 0; k < 10 && (await mine(page)).cassette.digits[i] !== digit; k++) { await page.keyboard.press('KeyW'); await advance(page, 0.15); }
    if (i < code.length - 1) await page.keyboard.press('KeyD');
  }
}
/** Addig játszik, amíg a feltétel nem teljesül; közben gyűjti a feliratokat. */
const until = async (page: Page, seconds: number, done: string): Promise<{ ok: boolean; lines: string[] }> => page.evaluate(([s, code]) => {
  const g = (window as any).__game, test = new Function('g', 'm', `return ${code}`), lines: string[] = [];
  for (let t = 0; t < s; t += 0.25) {
    g.advance(0.25);
    const text = document.querySelector('.subtitle')?.textContent ?? '';
    if (text && lines.at(-1) !== text) lines.push(text);
    if (test(g, g.mine())) return { ok: true, lines };
  }
  return { ok: false, lines };
}, [seconds, done] as const);
const beatIs = (beat: string) => `g.state().beat === '${beat}'`;

test.describe('M23: Gábor', () => {
  test('a konténer rejtvényei végigvihetők, és mire kész, Gábor ott áll az ajtóban', async ({ page }) => {
    test.setTimeout(240_000);
    const errors = await start(page, 'office');
    // Az ajtó becsukódik mögötte.
    await advance(page, 2);
    expect(Math.abs((await now(page)).doors['mine-container'])).toBeLessThan(0.05);
    await quiet(page);

    // Az ütemterv: a másik kamra sora nem jó.
    await face(page, 'floodPlan', 289.1, 13.5);
    await page.keyboard.press('KeyE');
    await advance(page, 0.5);
    await mark(page, 'floodPlan', 0);
    await hears(page, 'floodPlan.wrong');
    expect((await now(page)).clues).not.toContain('floodPlan');
    await quiet(page);
    await mark(page, 'floodPlan', 2);
    await hears(page, 'clue.floodPlan.say');
    await page.keyboard.press('Tab');
    await quiet(page);

    await face(page, 'defector', M.office.defector.x, 13.4);
    await page.keyboard.press('KeyE');
    await hears(page, 'clue.defector.say');
    await page.keyboard.press('KeyE');
    await quiet(page);

    // A kazetta: a parancs ideje még nem jó, az utolsó üres állapoté igen.
    await face(page, 'cassette', 287.95, 13.5);
    await page.keyboard.press('KeyE');
    await advance(page, 1);
    expect((await mine(page)).cassette.at).toBe(true);
    await expect(page.locator('.keys')).toContainText('Forgatás');
    await quiet(page);
    await dial(page, [1, 9, 1, 0]);
    await hears(page, 'cassette.1910');
    await quiet(page);
    await page.keyboard.press('KeyA'); await page.keyboard.press('KeyA'); await page.keyboard.press('KeyA');
    await dial(page, CASSETTE_CODE);
    await hears(page, 'cassette.open');
    await quiet(page);
    expect((await mine(page)).cassette.at).toBe(false);
    await face(page, 'ottoNote', 287.95, 13.5);
    await page.keyboard.press('KeyE');
    await hears(page, 'clue.ottoNote.say');
    await page.keyboard.press('KeyE');
    await quiet(page);

    // A kulcs az utolsó: utána csend, majd Gábor hangja.
    expect((await now(page)).beat).toBe('office');
    await face(page, 'gateKey', 290.75, 13.55);
    await page.keyboard.press('KeyE');
    await hears(page, 'clue.gateKey.say');
    const { ok } = await until(page, 40, beatIs('gabor'));
    expect(ok).toBe(true);
    await hears(page, 'caught.1');
    expect((await mine(page)).gabor.z).toBeLessThan(13);
    expect(Math.abs((await now(page)).doors['mine-container'])).toBeGreaterThan(0.2);
    expect(errors).toEqual([]);
  });

  test('a beszélgetést nem lehet otthagyni, a csattanás után kimehet, és az udvaron Gábor keresi', async ({ page }) => {
    test.setTimeout(240_000);
    const errors = await start(page, 'office');
    await page.evaluate(() => (window as any).__game.skipTo('gabor'));
    await opened(page);
    expect((await until(page, 60, 'm.options > 0')).ok).toBe(true);
    expect((await mine(page)).options).toBe(4);
    await expect(page.locator('ol.choices li')).toHaveCount(4);
    // Körülnézhet, de nem mehet el, és a séta gombjai sem zárják be a beszélgetést.
    const at = await now(page);
    await page.keyboard.down('KeyW');
    await advance(page, 1);
    await page.keyboard.up('KeyW');
    expect(await now(page)).toMatchObject({ x: at.x, z: at.z });
    expect((await mine(page)).options).toBe(4);
    await page.keyboard.press('Digit2');
    expect((await until(page, 60, 'm.options > 0')).ok).toBe(true);
    expect((await mine(page)).options).toBe(3);
    // Az utolsó mondat lezárja.
    await page.keyboard.press('Digit3');
    const talk = await until(page, 150, "m.flags.includes('crashed')");
    expect(talk.ok).toBe(true);
    expect((await mine(page)).cart).toBeLessThan(M.rails.carts[0][0] - 1.5);
    const crash = await until(page, 40, "m.flags.includes('free')");
    expect(crash.ok).toBe(true);
    expect(crash.lines.join(' ')).toContain('Maradjon itt, Dániel');
    expect((await mine(page)).gabor.z).toBeLessThan(M.container.z0);
    expect((await now(page)).asked).toEqual(expect.arrayContaining(['b.fire', 'b.papa']));
    await lands(page, 291.75, 11.2);
    await advance(page, 0.5);
    expect((await now(page)).beat).toBe('chase');
    expect(errors).toEqual([]);
  });

  test('aki mindennel a kezében az ajtóhoz megy, Gáborba botlik; betöltés után a jelenet elölről indul', async ({ page }) => {
    test.setTimeout(240_000);
    const errors = await start(page, 'office');
    await advance(page, 2);
    for (const id of ['floodPlan', 'ottoNote', 'gateKey']) await page.evaluate((c) => (window as any).__game.findClue(c), id);
    const door = M.doors.find((d) => d.id === 'mine-container')!;
    await page.evaluate(([x, z]) => { const g = (window as any).__game; g.teleport(x, z + 1.2, 0, 0); g.look(0, -0.2); g.advance(0.2); }, [door.x, door.z] as const);
    expect((await mine(page)).target).toBe('mine-container');
    await page.keyboard.press('KeyE');
    await advance(page, 0.3);
    expect((await now(page)).beat).toBe('gabor');
    // Az ajtó előbb kinyílik, csak azután lép be rajta: csukott lapon át sosem jön.
    const steps = await page.evaluate(([z]) => {
      const g = (window as any).__game, seen: { z: number; open: number }[] = [];
      for (let i = 0; i < 120; i++) { g.advance(0.05); const { gabor } = g.mine(); if (gabor) seen.push({ z: gabor.z, open: Math.abs(g.state().doors['mine-container']) }); }
      return { early: seen.filter((s) => s.z > z! - 0.95 && s.open < 1.3).length, came: seen.some((s) => s.z > z! - 0.7) };
    }, [door.z] as const);
    expect(steps).toEqual({ early: 0, came: true });
    await hears(page, 'caught.1');
    await advance(page, 8);
    await load(page);
    await press(page, 'Folytatás');
    await opened(page);
    expect((await now(page)).beat).toBe('gabor');
    await hears(page, 'caught.1');
    expect((await mine(page)).gabor).toBeDefined();
    expect(errors).toEqual([]);
  });

  test('az ablakon át látszik, ahogy Gábor papírokat éget', async ({ page }) => {
    const errors = await start(page, 'yard');
    await quiet(page);
    // Szemből csak a polcok látszanak.
    await lands(page, 288.6, 10.6, Math.PI);
    await advance(page, 1);
    expect((await now(page)).clues).not.toContain('burning');
    const { at } = C.burning;
    await lands(page, 287.7, 11.35, Math.atan2(287.7 - at.x, 11.35 - at.z));
    await hears(page, 'clue.burning.say');
    expect((await now(page)).clues).toContain('burning');
    expect((await mine(page)).gabor).toMatchObject({ x: at.x, z: at.z });
    expect(errors).toEqual([]);
  });

  test('észrevéve: elsötétül, a sarokról újraindul, harmadszorra a karbidlámpa elcsalja Gábort', async ({ page }) => {
    test.setTimeout(240_000);
    const errors = await start(page, 'office');
    await page.evaluate(() => (window as any).__game.skipTo('chase'));
    await opened(page);
    for (let n = 1; n < C.chase.tries; n++) {
      // Nyílt terepen, égő telefonnal ott áll az útjában.
      await lands(page, 296, 7);
      expect((await until(page, 60, `m.chase.caught >= ${n}`)).ok).toBe(true);
      await advance(page, C.chase.fade * 2 + C.chase.hold + 0.1);
      const { x, z } = await now(page);
      expect(Math.hypot(x - C.chase.corner.x, z - C.chase.corner.z)).toBeLessThan(0.3);
      expect((await mine(page)).chase.dark).toBe(0);
    }
    expect((await until(page, 30, 'm.chase.lamp')).ok).toBe(true);
    expect((await mine(page)).chase.state).toBe('lured');
    expect((await until(page, 30, "m.flags.includes('helped')")).ok).toBe(true);
    // A lámpához nem lehet odamenni: kialszik.
    await lands(page, C.chase.lamp.at.x - 5, C.chase.lamp.at.z + 3);
    await advance(page, 0.3);
    expect((await mine(page)).chase.lamp).toBe(false);
    await lands(page, 317.4, 2, -Math.PI / 2, 0);
    expect((await until(page, 3, beatIs('signal'))).ok).toBe(true);
    expect(errors).toEqual([]);
  });

  test('bújva: guggolva, sötétben, takarásban észrevétlenül eljut a kompresszorházig', async ({ page }) => {
    test.setTimeout(240_000);
    const errors = await start(page, 'office');
    await page.evaluate(() => (window as any).__game.skipTo('chase'));
    await opened(page);
    if ((await mine(page)).phone) await page.keyboard.press('KeyQ');
    // A konténer mögött, a kerítés mentén megy; ha Gábor közeledik, áll.
    const path = [[293.6, 13.8], [297, 15], [304, 15.2], [311, 13.5], [315.8, 8], [315.8, 2.2]] as const;
    await page.keyboard.down('KeyC');
    await page.keyboard.down('KeyW');
    const walked = await page.evaluate(([points]) => {
      const g = (window as any).__game;
      g.teleport(points[0]![0], points[0]![1], 0, -0.3);
      for (const [x, z] of points) for (let i = 0; i < 600; i++) {
        const s = g.state();
        if (Math.hypot(x - s.x, z - s.z) < 0.35) break;
        if (g.mine().chase.caught) return 'elkapta';
        g.look(Math.atan2(s.x - x, s.z - z), 0);
        g.advance(0.1);
      }
      const s = g.state();
      return `${s.x.toFixed(1)} ${s.z.toFixed(1)} ${s.beat} ${g.mine().beatSeconds.toFixed(0)}`;
    }, [path] as const);
    await page.keyboard.up('KeyW');
    await page.keyboard.up('KeyC');
    expect(walked).toMatch(/^31[56]\.\d [12]\.\d chase/);
    expect((await mine(page)).chase.caught).toBe(0);
    const door = M.doors.find((d) => d.id === 'mine-compressor')!;
    await page.evaluate(([x, z]) => { const g = (window as any).__game, s = g.state(); g.look(Math.atan2(s.x - x, s.z - z), 0); g.advance(0.1); }, [door.x, door.z] as const);
    expect(await mine(page)).toMatchObject({ target: 'mine-compressor' });
    await page.keyboard.press('KeyE');
    await advance(page, 1);
    await lands(page, 317.4, 2, -Math.PI / 2, 0);
    expect((await until(page, 3, beatIs('signal'))).ok).toBe(true);
    expect((await mine(page)).gabor).toBeUndefined();
    expect(errors).toEqual([]);
  });

  test('tétlenül: három perc múlva Gábor feladja, beül a hókotróba, és kihajt a kapun; és a fejezet bejárható a végéig', async ({ page }) => {
    test.setTimeout(240_000);
    const errors = await start(page, 'office');
    await page.evaluate(() => (window as any).__game.skipTo('chase'));
    await opened(page);
    // A konténer mögött, a sötétben vár.
    if ((await mine(page)).phone) await page.keyboard.press('KeyQ');
    await lands(page, 290, 15.2);
    const calls = await until(page, C.chase.limit / 2, "m.chase.state === 'leaving'");
    expect(calls.lines.join(' ')).toContain(TEXTS4['chase.2']!);
    expect((await until(page, C.chase.limit, "m.chase.state === 'gone'")).ok).toBe(true);
    // Beül, kitolat, és a kapun át hajt el; a látóhatárig nem tűnik el.
    expect((await mine(page)).plow).toMatchObject({ phase: 'resting' });
    expect((await until(page, 20, "m.plow.phase === 'going'")).ok).toBe(true);
    expect((await mine(page)).plow.x).toBeGreaterThan(M.gate.x);
    expect((await until(page, 20, `m.plow.x < ${M.gate.x - 20}`)).ok).toBe(true);
    const gone = await until(page, 30, "m.flags.includes('plowGone')");
    expect(gone.ok).toBe(true);
    expect(await mine(page)).toMatchObject({ plow: { phase: 'away' } });
    expect((await mine(page)).gabor).toBeUndefined();
    await hears(page, 'hint.gone');
    expect((await now(page)).beat).toBe('chase');
    // Betöltés után sincs ott sem ő, sem az autó.
    await load(page);
    await press(page, 'Folytatás');
    await opened(page);
    await advance(page, 5);
    expect(await mine(page)).toMatchObject({ plow: { phase: 'away' } });
    expect((await mine(page)).gabor).toBeUndefined();
    await lands(page, 317.4, 2, -Math.PI / 2, 0);
    expect((await until(page, C.signalStay + 10, beatIs('end'))).ok).toBe(true);
    await advance(page, C.end.title);
    await expect(page.getByText(TEXTS4['title.chapter4']!)).toBeVisible();
    expect(errors).toEqual([]);
  });
});
