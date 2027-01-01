import { CHAPTER4 as C, FAMILY_PHOTO_ALIGN as F, MINE as M } from '../../src/config';
import { MINERS_SETUP } from '../../src/interact/PhotoAlign';
import { CASSETTE_CODE } from '../../src/story/chapter4/puzzles/cassette';
import { ALIVE, SIGNAL_IDS } from '../../src/story/chapter4/puzzles/signals';
import { counterAt } from '../../src/story/chapter4/puzzles/tape';
import { TEXTS4 } from '../../src/story/chapter4/texts.hu';
import { LEDGER, type LedgerId } from '../../src/world/mine/ledger';
import { hookAt, signalRow, spotBoxes, TAG_BOARD as B } from '../../src/world/mine/pieces';
import { mineRoad } from '../../src/world/mine/plan';
import { expect, type Page, test } from './fixtures';
import { advance, load, PLAIN, press, state, watchErrors } from './helpers';

type Spot = readonly [number, number];
/** Emberi tempó, másodperc: célba veszi a tárgyat; elolvas egy lapot; beállít egy számjegyet; körülnéz egy új helyen. */
const NOTICE = 2.5, READ = 9, DIAL = 0.35, LOOK = 8;
const now = (page: Page) => state(page) as Promise<any>;
const mine = (page: Page) => page.evaluate(() => (window as any).__game.mine()) as Promise<any>;

/** Végigmegy a 4. fejezeten valódi járással és gombokkal, a megoldások ismeretében. Lépésenként méri az időt. */
class Walker {
  constructor(readonly page: Page) {}
  async record(): Promise<void> {
    await this.page.evaluate(() => {
      const g = (window as any).__game, step = g.advance, beats: Record<string, number> = (window as any).__beats = {};
      const note = () => { const { beat, playSeconds } = g.state(); beats[beat] ??= playSeconds; beats['now'] = playSeconds; };
      note();
      g.advance = (seconds: number) => { for (let t = 0; t < seconds - 1e-6; t += 0.25) step.call(g, Math.min(0.25, seconds - t)); note(); };
    });
  }
  async times(): Promise<Record<string, number>> {
    const { now: last, ...rest } = await this.page.evaluate(() => (window as any).__beats as Record<string, number>);
    return Object.fromEntries(Object.entries(rest).map(([beat, from], i, all) => [beat, Math.round((all[i + 1]?.[1] ?? last!) - from)]));
  }
  async wait(seconds: number): Promise<void> { await advance(this.page, seconds); }
  async key(code: string): Promise<void> { await this.page.keyboard.press(code); await this.wait(0.1); }
  async until(what: string, seconds: number): Promise<void> {
    const stuck = await this.page.evaluate(([code, limit]) => {
      const g = (window as any).__game, test = new Function('g', 'm', `return ${code}`);
      for (let t = 0; t < limit; t += 0.25) { if (test(g, g.mine())) return ''; g.advance(0.25); }
      return JSON.stringify({ ...g.state(), mine: g.mine(), said: document.querySelector('.subtitle')?.textContent });
    }, [what, seconds] as const);
    expect(stuck, `elakadt itt: ${what}`).toBe('');
  }
  /** Amíg a kiírt mondatok tartanak. */
  async listen(): Promise<void> {
    await this.page.evaluate(() => { const g = (window as any).__game; for (let t = 0, still = 0; t < 120 && still < 1.2; t += 0.25) { g.advance(0.25); still = document.querySelector('.subtitle')?.textContent ? 0 : still + 0.25; } });
  }
  async go(...path: Spot[]): Promise<void> {
    await this.page.keyboard.down('KeyW');
    const stuck = await this.page.evaluate((points) => {
      const g = (window as any).__game;
      for (const [x, z] of points) for (let i = 0; ; i++) {
        const s = g.state();
        if (Math.hypot(x - s.x, z - s.z) < 0.15) break;
        if (i > 1500) return `${x}; ${z}, itt áll: ${s.x}; ${s.z}`;
        g.look(Math.atan2(s.x - x, s.z - z), -0.1);
        g.advance(0.05);
      }
      dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyW' }));
      g.advance(0.5);
      return '';
    }, path);
    await this.page.keyboard.up('KeyW');
    expect(stuck, 'nem ért oda').toBe('');
  }
  async look(x: number, y: number, z: number): Promise<void> {
    await this.page.evaluate(([x, y, z]) => { const g = (window as any).__game; for (let i = 0; i < 2; i++) { const s = g.state(); g.look(Math.atan2(s.x - x, s.z - z), Math.atan2(y - s.eyeY, Math.hypot(x - s.x, z - s.z))); g.advance(0.1); } }, [x, y, z] as const);
  }
  async use(spot: string): Promise<void> {
    const { box: b } = spotBoxes().find((s) => s.spot === spot)!;
    await this.look((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, (b.z0 + b.z1) / 2);
    await this.wait(NOTICE);
    expect((await mine(this.page)).target, JSON.stringify(await now(this.page))).toBe(spot);
    await this.key('KeyE');
  }
  async door(id: string): Promise<void> {
    const d = M.doors.find((x) => x.id === id)!;
    if (Math.abs((await now(this.page)).doors[id]) > 0.9) return;
    await this.look(d.x, (d.y ?? 0) + 1.1, d.z);
    await this.key('KeyE');
    await this.wait(1.6);
  }
  /** Olvas, a jó sorra viszi a mutatót, és megjelöli. */
  async mark(id: LedgerId, row: number): Promise<void> {
    await this.wait(READ);
    await this.listen();
    const { page } = this, box = (await page.locator('.ledger').boundingBox())!, dot = (await page.locator('.ledger .pointer').boundingBox())!, a = LEDGER[id].areas[row]!;
    await page.evaluate(([dx, dy]) => document.dispatchEvent(new MouseEvent('mousemove', { movementX: dx, movementY: dy, bubbles: true })), [box.x + box.width * (a.x + a.w / 2) - dot.x, box.y + box.height * (a.y + a.h / 2) - dot.y] as const);
    await this.key('KeyE');
    await this.listen();
    await this.key('Tab');
  }
  async read(spot: string): Promise<void> { await this.use(spot); await this.wait(READ); await this.listen(); await this.key('Tab'); }
  async wind(to: number): Promise<void> {
    for (let i = 0; i < 40; i++) {
      const gap = to - (await mine(this.page)).recorder.counter, code = gap < 0 ? 'KeyA' : 'KeyD';
      if (Math.abs(gap) <= 1) return;
      await this.page.keyboard.down(code);
      await this.wait(Math.abs(gap) > 70 ? 2 : Math.abs(gap) > 12 ? 0.8 : Math.min(0.4, Math.abs(gap) / 10));
      await this.page.keyboard.up(code);
      await this.wait(0.05);
    }
    throw new Error(`Nem ért oda: ${to}`);
  }
  /** Guggolva, lekapcsolt telefonnal az udvaron; ha elkapják, a konténer sarkától újra. */
  async sneak(...path: Spot[]): Promise<void> {
    if ((await mine(this.page)).phone) await this.key('KeyQ');
    await this.page.keyboard.down('KeyC');
    await this.page.keyboard.down('KeyW');
    const end = await this.page.evaluate((points) => {
      const g = (window as any).__game;
      let caught = 0;
      for (let n = 0, i = 0; n < points.length && i < 6000; i++) {
        const [x, z] = points[n]!, s = g.state(), { chase } = g.mine();
        if (chase.caught > caught) { caught = chase.caught; n = 2; }
        else if (Math.hypot(x - s.x, z - s.z) < 0.35) n++;
        g.look(Math.atan2(s.x - x, s.z - z), 0);
        g.advance(0.1);
      }
      const s = g.state();
      return [s.x, s.z, caught];
    }, path);
    await this.page.keyboard.up('KeyW');
    await this.page.keyboard.up('KeyC');
    expect(Math.hypot(end[0]! - path.at(-1)![0], end[1]! - path.at(-1)![1])).toBeLessThan(0.8);
  }
}

/** `all`: mindent megnéz, és mindent megkérdez. A játékidőt adja vissza, perc. */
async function play(page: Page, all: boolean): Promise<number> {
  const errors = watchErrors(page), w = new Walker(page);
  await load(page, PLAIN);
  await press(page, 'Új játék');
  await page.evaluate(() => (window as any).__game.skipTo('road'));
  await expect.poll(async () => { await advance(page, 0.2); return (await now(page)).opening; }, { timeout: 60_000 }).toBe(false);
  await w.record();

  const road: Spot[] = [];
  for (let x = C.start.x + 3; x < M.gate.x - 1; x += 3) road.push([x, mineRoad(x)]);
  await w.go(...road, [M.gate.x, M.gate.z], [M.gate.x + 3, M.gate.z]);
  if (all) {
    // Belesés a konténer ablakán.
    const { at } = C.burning;
    await w.wait(LOOK);
    await w.go([286, 6], [287.4, 11.2]);
    await w.look(at.x, 1.4, at.z);
    await w.until("g.state().clues.includes('burning')", 20);
    await w.listen();
    await w.go([286, 6]);
  }
  await w.go([286, 0], [288.55, -8.8]);
  await w.door('mine-front');

  // Lámpakamra: kulcsszekrény, a hamis sor, a lefestett név.
  await w.go([288.55, -11.4], [288.3, -15.5]);
  if (all) await w.wait(LOOK);
  await w.door('mine-lamps');
  await w.go([285.6, -15.5], [285.7, M.keys.z]);
  await w.listen();
  await w.use('keyHook');
  await w.listen();
  await w.go([285.65, -12.2]);
  await w.use('lampBook');
  await w.mark('lampBook', 7);
  await w.go([285.6, -15.5], [288.3, -15.5]);
  if (all) {
    await w.go([B.x - 0.3, -16.2]);
    await w.use('board');
    await w.listen();
    await w.go([288.6, -12.5]);
    await w.door('mine-guard');
    await w.go([291.2, -12.5], [293.1, -12.25]);
    await w.use('guardBook');
    await w.wait(READ);
    await w.listen();
    await w.key('KeyF');
    await w.listen();
    await w.key('Tab');
    await w.go([291.2, -12.5], [288.6, -12.5]);
  }
  const { camera: c, seekPitch } = MINERS_SETUP;
  await w.go([c.x, c.z]);
  await page.evaluate(([x, z]) => { const g = (window as any).__game; g.teleport(x, z, 0, 0); g.advance(0.2); }, [c.x, c.z] as const);
  await w.key('KeyF');
  await w.wait(NOTICE);
  await page.evaluate((p) => (window as any).__game.look(0, p), seekPitch);
  await w.wait(F.holdTime + F.snapTime + F.fadeTime + 0.3);
  await w.wait(NOTICE);
  const [hx, hy] = hookAt(B.painted), dx = B.x + hx - c.x, dy = B.y + hy - 0.03 - c.y, dz = c.z - B.z - 0.04;
  await page.evaluate(([y, p]) => { const g = (window as any).__game; g.look(y, p); g.advance(0.05); }, [-Math.atan2(dx, dz), Math.atan2(dy, Math.hypot(dx, dz))] as const);
  await w.key('KeyE');
  await w.until("g.state().beat === 'dispatch'", 5);
  await w.wait(MINERS_SETUP.pastDuration + F.snapTime);
  await w.listen();

  // A kapcsolótábla, majd az emelet.
  await w.go([288.6, M.power.z]);
  for (const id of ['yard', 'machines']) await w.use(`switch:${id}`);
  await w.listen();
  await w.go([288.55, -17], [290.2, -17.07], [296.05, -17.07]);
  await w.door('mine-dispatch');
  await w.listen();
  await w.go([296.05, -15.6]);
  if (all) await w.wait(LOOK);
  await w.go([294.3, -14.4], [294.3, M.books.eventLog.z]);
  if (all) await w.read('eventLog');
  await w.go([294.05, M.recorder.z]);
  await w.use('recorder');
  await w.listen();
  for (const time of [...(all ? ['17:41'] as const : []), '18:52', '19:10', '21:32'] as const) {
    await w.wait(all ? NOTICE : 0.5);
    await w.wind(counterAt(time));
    await w.key('KeyE');
    await w.wait(1);
    await w.listen();
  }
  await w.key('KeyE');
  await w.until("g.state().clues.includes('tape')", 5);
  await w.until('m.options === 3', 60);
  await w.wait(all ? READ : 2);
  await w.key('Digit2');
  await w.listen();
  await w.go([294.05, -14], [M.map.x + 1.7, M.map.z]);
  await w.use('mineMap');
  await w.mark('mineMap', 2);
  await w.until("g.state().beat === 'pumps'", 30);
  // Az ablakból végignézi, ahogy Gábor átmegy.
  await w.go([293.3, -12.2]);
  await w.look(299, 0, 8);
  await w.until("m.flags.includes('pumps.go')", 60);
  await w.listen();
  await w.go([294.4, -14.4], [296.05, -15.4], [296.05, -17.07], [290.2, -17.07], [288.55, -16.9], [288.55, -8.8], [291.75, -4], [291.75, 11], [291.75, 13.2]);
  await w.until("g.state().beat === 'office'", 5);

  // A konténer.
  if (all) await w.wait(LOOK);
  await w.go([289.1, 13.5]);
  await w.use('floodPlan');
  await w.mark('floodPlan', 2);
  if (all) { await w.go([290.2, 13.4]); await w.read('defector'); }
  await w.go([289.1, 13.75], [287.95, 13.8]);
  await w.use('cassette');
  await w.wait(1);
  await w.listen();
  for (const [i, digit] of CASSETTE_CODE.entries()) {
    for (let k = 0; k < 10 && (await mine(page)).cassette.digits[i] !== digit; k++) { await w.key('KeyW'); await w.wait(DIAL); }
    if (i < CASSETTE_CODE.length - 1) await w.key('KeyD');
  }
  await w.until("m.flags.includes('cassette') && !m.cassette.at", 20);
  await w.listen();
  await w.read('ottoNote');
  await w.go([289.1, 13.75], [290.75, 13.55]);
  await w.use('gateKey');
  await w.until("g.state().beat === 'gabor'", 60);
  for (let i = 0; i < (all ? 4 : 1); i++) {
    await w.until("m.options > 0 || m.flags.includes('crashed')", 120);
    if ((await mine(page)).flags.includes('crashed')) break;
    await w.wait(all ? 3 : 1);
    // Az utolsó sor zárja le a beszélgetést.
    await w.key(all ? 'Digit1' : `Digit${(await mine(page)).options}`);
  }
  await w.until("m.flags.includes('free')", 200);

  // Ki, és takarásban a kompresszorházig.
  await w.go([291.75, 13.2], [291.75, 11.3]);
  await w.until("g.state().beat === 'chase'", 3);
  await w.sneak([292.5, 11.2], [293.6, 11.7], [293.6, 13.8], [297, 15], [304, 15.2], [311, 13.5], [315.6, 8], [315.2, 2.1]);
  await w.door('mine-compressor');
  await w.go([317.4, 2]);
  await w.until("g.state().beat === 'signal'", 3);
  if (!(await mine(page)).phone) await w.key('KeyQ');
  await w.go([318.6, 1.6]);
  await w.until(`m.signal.clock > ${C.signal.hear + 1}`, 130);
  const row = M.signals.x, z = M.compressor.z0 + M.compressor.wall;
  await w.go([row, 1.6]);
  await w.look(row, signalRow(SIGNAL_IDS.indexOf(ALIVE)), z);
  await w.listen();
  await w.wait(all ? READ : NOTICE);
  await w.key('KeyE');
  await w.until("g.state().beat === 'end'", C.signal.cut + 3);
  await w.wait(C.end.title + 0.5);
  await expect(page.getByText(TEXTS4['title.chapter4']!)).toBeVisible();
  const { clues } = await now(page);
  expect(clues).toEqual(expect.arrayContaining(['keyHook', 'board', 'lampBook', 'mineMap', 'tape', 'gateKey', 'floodPlan', 'ottoNote', 'signals', ...(all ? ['burning', 'guardBook', 'defector'] : [])]));
  const times = await w.times(), minutes = Object.values(times).reduce((a, b) => a + b, 0) / 60;
  console.log(`${all ? 'alapos' : 'célratörő'}: ${minutes.toFixed(1)} perc`, JSON.stringify(times));
  expect(errors).toEqual([]);
  return minutes;
}

test.describe('M24: a 4. fejezet egyben', () => {
  // Az automata ismeri a megoldásokat; a gondolkodási idő ezen felül van (SPEC-4 11.).
  test('aki mindent megnéz, és tudja a megoldásokat', async ({ page }) => {
    test.setTimeout(240_000);
    const minutes = await play(page, true);
    // Mérve 17,1 perc.
    expect(minutes).toBeGreaterThan(15);
    expect(minutes).toBeLessThan(21);
  });
  test('aki csak a kötelezőt teszi, az sem akad el', async ({ page }) => {
    test.setTimeout(240_000);
    await play(page, false);
  });
});
