import { CHAPTER2 as C, DOORS, GARDEN, GROUND, MEASURE, PLACEMENTS, PLAYER } from '../../src/config';
import { TEXTS2 } from '../../src/story/chapter2/texts.hu';
import { arrivalPrints, WalkPrints } from '../../src/world/Footprints';
import { thingTargets } from '../../src/world/propLayout';
import { expect, type Page, test } from './fixtures';
import { advance, begin, nextFrame, PLAIN, state } from './helpers';
import { BUDGET } from './views';

type Spot = readonly [number, number];
type At = readonly [number, number, number];

/** Emberi tempó: ennyi idő kell egy kérdés kiválasztásához, és ennyi, amíg az ember körülnéz és célba veszi a tárgyat. */
const CHOOSE = 3, NOTICE = 2.5;

const now = (page: Page) => state(page) as Promise<any>;
const place = (id: string): At => { const { box: b } = thingTargets().find((t) => t.thing === id)!; return [(b.x0 + b.x1) / 2, Math.min(1.2, (b.y0 + b.y1) / 2), (b.z0 + b.z1) / 2]; };

/** Végigmegy a 2. fejezeten: sétál, végigolvassa a feliratokat, és valódi gombokat nyom. Lépésenként visszaadja az időt. */
class Walker {
  readonly times: Record<string, number> = {};
  private beat = 'call';
  private since = 0;
  constructor(readonly page: Page) {}

  /** Játszik, amíg a feltétel teljesül. */
  async until(what: string, seconds = 240): Promise<void> {
    const stuck = await this.page.evaluate(([condition, limit]) => {
      const g = (window as any).__game, test = new Function('g', `return ${condition}`) as (g: unknown) => boolean;
      for (let t = 0; t < limit && !test(g); t += 0.25) g.advance(0.25);
      const { beat, sequence, x, z, frozen, clues } = g.state();
      return test(g) ? undefined : JSON.stringify({ beat, sequence, x, z, frozen, clues, marci: g.figure(), gabor: g.gabor(), said: document.querySelector('.subtitle')?.textContent });
    }, [what, seconds] as const);
    expect(stuck, `elakadt itt: ${what}`).toBeUndefined();
    await this.clock();
  }

  async clock(): Promise<void> {
    const { beat, playSeconds } = await now(this.page);
    if (beat === this.beat) return;
    this.times[this.beat] = playSeconds - this.since;
    this.beat = beat;
    this.since = playSeconds;
  }

  async finish(): Promise<void> { this.times[this.beat] = (await now(this.page)).playSeconds - this.since; }

  /** Séta a pontokon át, a valódi sebességgel. */
  async go(...path: Spot[]): Promise<void> {
    await this.page.evaluate(([points, speed]) => {
      const g = (window as any).__game;
      for (const [x, z] of points) for (let i = 0; i < 2000; i++) {
        const s = g.state(), dx = x - s.x, dz = z - s.z, d = Math.hypot(dx, dz), step = speed * 0.1;
        if (d < 0.05) break;
        const k = Math.min(1, step / d);
        g.teleport(s.x + dx * k, s.z + dz * k, Math.atan2(-dx, -dz));
        g.advance(0.1);
      }
    }, [path, PLAYER.walkSpeed] as const);
    const { x, z } = await now(this.page), [toX, toZ] = path.at(-1)!;
    expect(Math.hypot(x - toX, z - toZ), `nem ért oda: ${toX}, ${toZ}; itt áll: ${x}, ${z}`).toBeLessThan(0.4);
    await this.clock();
  }

  async look(at: At): Promise<void> {
    await this.page.evaluate(([tx, ty, tz]) => {
      const g = (window as any).__game, s = g.state();
      g.look(Math.atan2(s.x - tx, s.z - tz), Math.atan2(ty - s.eyeY, Math.hypot(tx - s.x, tz - s.z)));
      g.advance(0.1);
    }, at);
  }

  async use(at: At, word: string): Promise<void> {
    await advance(this.page, NOTICE);
    await this.look(at);
    await expect(this.page.locator('.crosshair')).toContainText(word);
    await this.page.keyboard.press('KeyE');
    await advance(this.page, 0.1);
  }

  /** Kinyitja az ajtót, ha csukva van. Előtte kell állni. */
  async open(id: string): Promise<void> {
    if (Math.abs((await now(this.page)).doors[id]) > 0.5) return;
    const { x, z } = DOORS.find((d) => d.id === id)!;
    await this.use([x, 1.1, z], 'Kinyit');
    await advance(this.page, 1.5);
  }

  /** Amíg a kiírt mondatok tartanak. */
  async listen(): Promise<void> {
    await this.page.evaluate(() => {
      const g = (window as any).__game, quiet = () => !document.querySelector('.subtitle')?.textContent;
      for (let t = 0, still = 0; t < 90 && still < 1.5; t += 0.25) { g.advance(0.25); still = quiet() ? still + 0.25 : 0; }
    });
  }

  /** Beszélget: `all` esetén minden kérdést feltesz, különben rögtön a befejező mondatot. */
  async talk(at: At, all: boolean): Promise<void> {
    const { page } = this, choices = page.locator('.choices'), items = choices.locator('li');
    await this.use(at, TEXTS2['action.talk']!);
    for (let i = 0; i < 16; i++) {
      await advance(page, 0.3);
      if (!(await now(page)).frozen) return;
      await expect(choices).toBeVisible();
      await advance(page, CHOOSE);
      const count = await items.count();
      await page.keyboard.press(`Digit${all && count > 1 ? 1 : count}`);
      await page.evaluate(() => {
        const g = (window as any).__game, open = () => { const e = document.querySelector<HTMLElement>('.choices'); return !!e && e.getClientRects().length > 0; };
        g.advance(0.25);
        for (let t = 0; t < 90 && g.state().frozen && !open(); t += 0.25) g.advance(0.25);
      });
      if (!(await now(page)).frozen) return;
    }
    throw new Error('A beszélgetés nem ér véget.');
  }

  async measure(at: At): Promise<void> {
    const { page } = this;
    await this.use(at, TEXTS2['action.measure']!);
    await advance(page, MEASURE.lowerTime + 1);
    const key = (await now(page)).ruler > 0 ? 'KeyA' : 'KeyD';
    await page.keyboard.down(key);
    for (let i = 0; i < 120 && (await now(page)).measuring === 'sliding'; i++) await advance(page, 0.05);
    await page.keyboard.up(key);
    await this.until(`g.state().measuring === 'off'`, 60);
  }
}

/** A keret a legterheltebb pillanatokban is tartja magát. */
const worst = { calls: 0, triangles: 0 };
const shot = async (page: Page, name: string, on: boolean) => {
  if (!on) return;
  await nextFrame(page);
  await page.waitForTimeout(1100); // a számláló félmásodperces átlag
  const { calls, triangles } = await now(page);
  worst.calls = Math.max(worst.calls, calls);
  worst.triangles = Math.max(worst.triangles, triangles);
  expect(calls, name).toBeLessThanOrEqual(BUDGET.calls);
  expect(triangles, name).toBeLessThanOrEqual(BUDGET.triangles);
  await page.screenshot({ path: `test-results/m12-${name}.png` });
};

/** A fejezet hossza percben. `all`: minden kérdés, a két mérés és a mellékes nyomok is. */
async function play(page: Page, all: boolean, quality: string): Promise<number> {
  worst.calls = worst.triangles = 0;
  const errors = await begin(page, quality), w = new Walker(page), see = (name: string) => shot(page, name, all);
  // Ahol az 1. fejezet véget ér: a nappali ablakánál.
  await page.evaluate(({ x, z, yawDeg }) => { const g = (window as any).__game; g.skipTo('call'); g.teleport(x, z, (yawDeg * Math.PI) / 180); }, C.start);
  await expect.poll(async () => { await advance(page, 0.5); return (await now(page)).opening; }, { timeout: 40_000 }).toBe(false);
  await see('01-nappali');
  await advance(page, C.callLine);
  await w.listen();
  await w.go([3.6, 7.7], [3.6, 6.55]);
  await w.open('hall-living');
  await w.go([5.9, 6.55], [6, 7.6]);
  const { x, y, z } = PLACEMENTS.telephone;
  await w.use([x, y + 0.06, z], TEXTS2['action.call']!);
  await w.until(`g.state().beat === 'alone'`);
  await w.go([5.9, 6.55], [3.8, 6.55], [3.6, 7.7], [2.6, 7.9]);
  await w.look([6.3, 0.8, 25]);
  await w.until(`g.figure() && g.figure().z < 27`);
  await see('02-erkezik');
  await w.until(`g.state().beat === 'doorbell'`);
  await w.go([3.6, 7.7], [3.8, 6.55], [5.9, 6.55], [6, 7.7]);
  await w.open('front');
  await advance(page, 2);
  await w.look([6, 1.5, 9.6]);
  await see('03-ajto');
  await w.until(`g.figure().phase === 'toTable'`);
  await w.go([5.9, 6.55], [4.2, 6.55]);
  await w.until(`g.figure().phase === 'post'`);
  await w.go([5.9, 6.55], [6.05, 5.4]);
  await w.open('hall-kitchen');
  await w.go([6.05, 4.2], [6.3, 3], [7.3, 2.6]);
  if (all) { await w.use([7.62, 0.8, 3.545], 'Megnéz'); await w.listen(); }
  const post = C.toPost.at(-1)!, him: At = [post.x, 1.5, post.z];
  await w.go([7, 2.5]);
  await w.look(him);
  await see('04-konyha');
  await w.talk(him, all);
  await w.until(`g.state().beat === 'search'`);
  await w.go([6.05, 4.2], [5.7, 5.2]);
  await w.use([6.8, 1.3, 5.2], TEXTS2['action.coat']!);
  await w.go([6, 7.6]);
  await w.open('front');
  await w.go([6, 10.5]);
  if (all) {
    const old = arrivalPrints().filter((p) => p.side === -1)[4]!, boots = new WalkPrints('marci');
    boots.trail(C.fromGate, 0.6);
    const fresh = boots.prints.filter((p) => p.side === -1 && p.z > 17 && p.z < 21)[1]!;
    await w.go([old.x - 0.8, old.z + 0.3]);
    await w.measure([old.x, GROUND.level, old.z]);
    await w.listen();
    await w.go([fresh.x + 0.8, fresh.z + 0.3]);
    await w.measure([fresh.x, GROUND.level, fresh.z]);
    await w.listen();
    await w.go([6, 13]);
  }
  await w.go([-2.4, 11.5]);
  await w.until(`g.figure().phase === 'shed'`);
  const shed = place('woodshed'), well = place('well');
  await w.go([-5.2, 9.6], [shed[0], 8]);
  await w.look(shed);
  await see('05-fasszin');
  await w.use(shed, 'Megnéz');
  await w.listen();
  if (all) { const f = await page.evaluate(() => (window as any).__game.figure()); await w.go([f.x + 1.3, f.z + 1.3]); await w.look([f.x, 1.2, f.z]); }
  await w.until(`g.figure().phase === 'toWell' || g.figure().phase === 'well'`);
  await w.go([-1.5, 12.4], [5, 13.4], [9, 16.5], [11, 17]);
  await w.until(`g.figure().phase === 'well'`);
  await w.look(well);
  await see('06-kut');
  await w.use(well, 'Megnéz');
  await w.listen();
  await w.until(`g.state().beat === 'gabor'`);
  await w.go([8.4, 15.2]);
  await w.look([7, 1, 28]);
  await w.until(`g.gabor().plow === 'parked'`);
  await see('07-hokotro');
  await w.until(`g.state().clues.includes('heard')`);
  await w.until(`g.gabor().phase === 'toDoor' && g.gabor().z < 28.6`);
  await see('08-kapu');
  await w.until(`g.gabor().phase === 'toFire'`);
  await w.go([6, 10.5]);
  await w.open('front');
  await w.go([6, 8.3], [5.9, 6.55]);
  await w.open('hall-living');
  await w.go([3.4, 6.7]);
  await w.until(`g.gabor().phase === 'wait'`);
  const g = await page.evaluate(() => (window as any).__game.gabor());
  await w.go([g.x + 1.1, g.z + 0.6]);
  await w.look([g.x, 1.4, g.z]);
  await see('09-tuz');
  await w.talk([g.x, 1.2, g.z], all);
  await w.until(`g.state().beat === 'aloneAgain'`);
  await w.go([3.4, 7.7], [2.5, 7.9]);
  await w.until(`g.state().beat === 'lamp'`);
  await w.until('g.flame()');
  await w.look([GARDEN.at.x, 1.1, GARDEN.at.z]);
  await see('10-lang');
  // A legvégén az oldal visszatölti a menüt, ezért az utolsó idő a fekete képig számít.
  await w.until('!g.flame()');
  await advance(page, GARDEN.title + 1);
  await expect(page.locator('.blackout')).toContainText(TEXTS2['title.chapter2']!);
  await w.finish();
  await advance(page, GARDEN.end);
  await expect(page.getByRole('button', { name: 'Új játék' })).toBeVisible({ timeout: 40_000 });
  expect(errors).toEqual([]);
  const minutes = Object.values(w.times).reduce((a, b) => a + b, 0) / 60;
  console.log(`${all ? 'alapos' : 'célratörő'}: ${minutes.toFixed(1)} perc`, JSON.stringify(Object.fromEntries(Object.entries(w.times).map(([k, v]) => [k, Math.round(v)]))), all ? JSON.stringify(worst) : '');
  return minutes;
}

test.describe('M12: a 2. fejezet egyben', () => {
  test('aki mindent megnéz és megkérdez, 12–18 perc alatt ér a végére', async ({ page }) => {
    test.setTimeout(200_000);
    const minutes = await play(page, true, 'medium');
    expect(minutes).toBeGreaterThan(12);
    expect(minutes).toBeLessThan(18);
  });
  test('aki csak a kötelezőt teszi, az sem akad el', async ({ page }) => {
    test.setTimeout(200_000);
    await play(page, false, PLAIN);
  });
  test('aki a kapunál várja a hókotrót, annak is leparkol, és Gábor kiszáll', async ({ page }) => {
    const errors = await begin(page), w = new Walker(page);
    await page.evaluate(() => { const g = (window as any).__game; g.skipTo('gabor'); g.teleport(5.8, 28.4, Math.PI); });
    await expect.poll(async () => { await advance(page, 0.5); return (await now(page)).opening; }, { timeout: 40_000 }).toBe(false);
    await w.until(`g.gabor().plow === 'parked'`);
    await w.until(`g.gabor().phase === 'toDoor'`);
    expect(errors).toEqual([]);
  });
});
