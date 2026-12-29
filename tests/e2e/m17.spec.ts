import { CELLAR as L, CHAPTER3 as C, DOORS, HIDING, LADDER, LOCK, TUNNEL as T } from '../../src/config';
import { BOX_CODE } from '../../src/story/chapter3/box';
import { DIARY, RIBBON } from '../../src/story/chapter3/diary';
import { TEXTS3 } from '../../src/story/chapter3/texts.hu';
import { thingTargets } from '../../src/world/propLayout';
import { FLOOR_Y, NICHE, tunnelAt, tunnelFloor } from '../../src/world/cellarPlan';
import { expect, type Page, test } from './fixtures';
import { advance, load, PLAIN, press, state, watchErrors } from './helpers';

type Spot = readonly [number, number];
type At = readonly [number, number, number];

/** Emberi tempó, másodperc: célba veszi a tárgyat; végigolvas egy oldalt; kitalálja a dátumot; beállít egy számjegyet; körülnéz egy új helyen. */
const NOTICE = 2.5, READ = 9, THINK = 12, DIAL = 0.35, LOOK = 8;

const now = (page: Page) => state(page) as Promise<any>;
const game = <R>(page: Page, name: string) => page.evaluate((n) => (window as any).__game[n](), name) as Promise<R>;
const middle = (thing: string): At => { const { box: b } = thingTargets().find((t) => t.thing === thing)!; return [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, (b.z0 + b.z1) / 2]; };

/** Végigmegy a 3. fejezeten valódi járással, ütközéssel és gombokkal. Lépésenként méri az időt. */
class Walker {
  constructor(readonly page: Page) {}

  /** Minden lépésnél feljegyzi, mikor kezdődött; betöltés után egyszer hívd. */
  async record(): Promise<void> {
    await this.page.evaluate(() => {
      const g = (window as any).__game, advance = g.advance, beats: Record<string, number> = (window as any).__beats = {};
      const note = () => { const { beat, playSeconds } = g.state(); beats[beat] ??= playSeconds; beats['now'] = playSeconds; };
      note();
      g.advance = (seconds: number) => { for (let t = 0; t < seconds - 1e-6; t += 0.25) advance.call(g, Math.min(0.25, seconds - t)); note(); };
    });
  }
  /** Lépésenként az eltelt idő, másodperc. */
  async times(): Promise<Record<string, number>> {
    const beats = await this.page.evaluate(() => (window as any).__beats as Record<string, number>), { now: last, ...rest } = beats;
    return Object.fromEntries(Object.entries(rest).map(([beat, from], i, all) => [beat, Math.round((all[i + 1]?.[1] ?? last!) - from)]));
  }

  async until(what: string, seconds = 300): Promise<void> {
    const stuck = await this.page.evaluate(([condition, limit]) => {
      const g = (window as any).__game, test = new Function('g', `return ${condition}`) as (g: unknown) => boolean;
      for (let t = 0; t < limit && !test(g); t += 0.25) g.advance(0.25);
      return test(g) ? undefined : JSON.stringify({ ...g.state(), ...g.below(), hunt: g.hunt(), said: document.querySelector('.subtitle')?.textContent });
    }, [what, seconds] as const);
    expect(stuck, `elakadt itt: ${what}`).toBeUndefined();
  }

  async wait(seconds: number): Promise<void> { await advance(this.page, seconds); }

  /** Lenyomott W-vel a pontokon át; a tekintete mindig a következő pontra néz. */
  async go(...path: Spot[]): Promise<void> {
    await this.page.keyboard.down('KeyW');
    const stuck = await this.page.evaluate((points) => {
      const g = (window as any).__game;
      for (const [x, z] of points) for (let i = 0; ; i++) {
        const s = g.state();
        if (Math.hypot(x - s.x, z - s.z) < 0.15) break;
        if (i > 1200) return `${x}; ${z}, itt áll: ${s.x}; ${s.z}`;
        g.look(Math.atan2(s.x - x, s.z - z), -0.15);
        g.advance(0.05);
      }
      // Itt helyben engedi el, és megvárja, amíg megáll: különben csúszás közben célozna, és mellénézne.
      dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyW' }));
      g.advance(0.5);
      return '';
    }, path);
    await this.page.keyboard.up('KeyW');
    expect(stuck, 'nem ért oda').toBe('');
  }

  async look([tx, ty, tz]: At): Promise<void> {
    await this.page.evaluate(([x, y, z]) => {
      const g = (window as any).__game, s = g.state();
      g.look(Math.atan2(s.x - x, s.z - z), Math.atan2(y - s.eyeY, Math.hypot(x - s.x, z - s.z)));
      g.advance(0.1);
    }, [tx, ty, tz] as const);
  }
  async face(yaw: number, pitch: number): Promise<void> { await this.page.evaluate(([a, b]) => { const g = (window as any).__game; g.look(a, b); g.advance(0.1); }, [yaw, pitch] as const); }

  async key(word: string): Promise<void> {
    await this.wait(NOTICE);
    await expect(this.page.locator('.crosshair'), JSON.stringify(await now(this.page))).toContainText(word);
    await this.page.keyboard.press('KeyE');
    await this.wait(0.1);
  }
  async use(at: At, word: string): Promise<void> { await this.look(at); await this.key(word); }

  async open(id: string): Promise<void> {
    if (Math.abs((await now(this.page)).doors[id]) > 0.5) return;
    const { x, z } = DOORS.find((d) => d.id === id)!;
    await this.use([x, 1.1, z], 'Kinyit');
    await this.wait(1.5);
  }

  /** Amíg a kiírt mondatok tartanak. */
  async listen(): Promise<void> {
    await this.page.evaluate(() => {
      const g = (window as any).__game, quiet = () => !document.querySelector('.subtitle')?.textContent;
      for (let t = 0, still = 0; t < 90 && still < 1.5; t += 0.25) { g.advance(0.25); still = quiet() ? still + 0.25 : 0; }
    });
  }

  async climb(word: 'action.climb' | 'action.climbDown'): Promise<void> {
    if (word === 'action.climb') { await this.go([6, 6.75]); await this.face(0, 0.4); } else { await this.go([LADDER.top.x, LADDER.top.z]); await this.face(-Math.PI / 2, -1); }
    await this.key(TEXTS3[word]!);
    await this.wait(LADDER.climb.time + 0.2);
  }
  /** Kézbe veszi a lapot, végigolvassa, meghallgatja, és leteszi. */
  async readSheet(id: 'letter' | 'hearing'): Promise<void> {
    await this.use(middle(id), 'Megnéz');
    await this.wait(READ);
    await this.listen();
    await this.page.keyboard.press('KeyE');
    await this.wait(0.5);
    expect((await now(this.page)).clues).toContain(id);
  }
  /** A földszinti keresés: a levél a nappaliban, a lelet a hálóban, és ha mindent megnéz, a naptár a konyhában. */
  async search(all: boolean): Promise<void> {
    await this.go([5.9, 6.5]);
    await this.open('hall-living');
    await this.go([4.2, 6.55], [3.95, 4.3]);
    if (all) await this.wait(LOOK);
    await this.readSheet('letter');
    await this.go([4.2, 6.55], [6.2, 6.6]);
    await this.open('hall-bedroom');
    await this.go([7.4, 6.55], [8.9, 5.4], [10.4, 5.1]);
    if (all) await this.wait(LOOK);
    await this.readSheet('hearing');
    await this.go([8.9, 5.4], [7.4, 6.55], [6.2, 6.6]);
    if (!all) return;
    await this.go([5.3, 5.3], [5.9, 4.6]);
    await this.open('hall-kitchen');
    await this.go([6, 3.4], [5.9, 2.86]);
    await this.wait(LOOK);
    await this.use(middle('calendar'), 'Megnéz');
    await this.listen();
    await this.go([6, 3.4], [5.9, 4.6], [5.3, 5.3]);
  }
  /** Fent a feljárótól a ládikához. */
  async toBox(): Promise<void> { await this.go([4.4, 4.5], [0.5, 4.5], [0.5, 5.4]); }
  async fromBox(): Promise<void> { await this.go([0.5, 4.5], [4.4, 4.5]); }

  /** A nyitott naplóban kiválaszt egy szöveget, és végighallgatja. */
  async say(textId: string): Promise<void> {
    const { page } = this, words = TEXTS3[textId]!.split(' ').slice(0, 4).join('');
    await page.waitForTimeout(250); // a lap képernyőidőben úszik be
    for (let i = 0; i < 4; i++) {
      const move = await page.evaluate((text) => {
        const li = [...document.querySelectorAll('.diary li')].find((e) => e.textContent!.replaceAll(' ', '').includes(text))!.getBoundingClientRect(), at = document.querySelector('.diary')!.getBoundingClientRect(), m = new DOMMatrix(getComputedStyle(document.querySelector('.diary .pointer')!).transform);
        return [li.left + li.width / 2 - at.left - m.e, li.top + li.height / 2 - at.top - m.f] as const;
      }, words);
      await page.evaluate(([x, y]) => dispatchEvent(new MouseEvent('mousemove', { movementX: x, movementY: y })), move);
    }
    await expect(page.locator('.diary .hand')).toHaveCount(1);
    await page.keyboard.press('KeyE');
    await this.wait(0.3);
    await expect.poll(async () => { await advance(page, 0.5); return page.locator('.diary .saying').count(); }, { timeout: 30_000, intervals: [10] }).toBe(0);
  }
}

/** A fejezet hossza percben. `all`: minden mellékes nyom, és a szekrényben bújik el; különben csak a kötelező, a kéménynél. */
async function play(page: Page, all: boolean): Promise<number> {
  const errors = watchErrors(page), w = new Walker(page);
  await load(page, PLAIN);
  await press(page, 'Új játék');
  // Aki mindent megnéz, a 2. fejezet mellékes nyomait is ismeri; a célratörő a főmenüből indul, ezek nélkül.
  if (all) await page.evaluate(() => { const g = (window as any).__game; g.skipTo('aloneAgain'); g.findClue('carbide'); g.findClue('bejgli'); });
  await page.evaluate(() => (window as any).__game.skipTo('papers'));
  await expect.poll(async () => { await advance(page, 0.2); return (await now(page)).opening; }, { timeout: 60_000 }).toBe(false);
  await w.record();
  await w.wait(C.startLine + 0.5);
  await w.listen();

  await w.search(all);
  await w.go([6, 6.75]);
  await w.face(0, 0.55);
  await w.key(TEXTS3['action.ladder']!);
  await w.wait(LADDER.drop + LADDER.slide + 0.2);
  await w.climb('action.climb');
  await w.wait(all ? LOOK * 2 : LOOK);
  await w.listen();
  if (all) {
    const helmet = middle('helmet'), [x] = helmet;
    await w.go([4.4, 4.5], [x, 4.5], [x, 5.3]);
    await w.use(helmet, 'Megnéz');
    await w.listen();
    await w.go([x, 4.5], [0.5, 4.5], [0.5, 5.4]);
  } else await w.toBox();
  await w.use(middle('box'), 'Megnéz');
  await w.wait(1);
  await w.listen();
  await w.wait(THINK);
  await page.keyboard.press('KeyE');
  await w.wait(1);
  await w.fromBox();

  // Le a kislány képéért.
  await w.climb('action.climbDown');
  await w.go([6.2, 6.6]);
  await w.open('hall-bedroom');
  await w.go([7.4, 6.55], [11, 6.85]);
  await w.wait(all ? LOOK : 2);
  await w.face(-Math.PI / 2, 0);
  await w.key('Megnéz');
  expect((await now(page)).inspecting).toBe('girlPhoto');
  const { width, height } = page.viewportSize()!;
  await page.mouse.move(width / 2, height / 2);
  await page.mouse.down();
  for (let i = 0; i < 40 && !(await now(page)).clues.includes('girlPhoto'); i++) { await page.mouse.move(width / 2 + (i + 1) * 12, height / 2); await w.wait(0.15); }
  await page.mouse.up();
  await w.wait(1);
  await w.listen();
  await page.keyboard.press('KeyE');
  await w.wait(1);
  await w.go([7.4, 6.55], [6.2, 6.6]);
  await w.climb('action.climb');
  await w.toBox();
  await w.use(middle('box'), 'Megnéz');
  await w.wait(1);
  for (const [i, digit] of BOX_CODE.entries()) {
    // A rövidebb irányba tekeri.
    for (let n = 0; n < Math.min(digit, 10 - digit); n++) { await page.keyboard.press(digit <= 5 ? 'KeyW' : 'KeyS'); await w.wait(DIAL); }
    if (i < BOX_CODE.length - 1) { await page.keyboard.press('KeyD'); await w.wait(DIAL); }
  }
  await w.wait(LOCK.opened + LOCK.blendTime + 0.3);
  expect((await now(page)).beat).toBe('diary');
  await w.listen();
  if (all) {
    await w.use(middle('envelope'), 'Megnéz');
    await w.until(`g.loft().holding === undefined`, 60);
  }
  await w.use(middle('diary'), 'Megnéz');
  await w.wait(2);
  await page.keyboard.press('KeyE');
  await w.wait(READ);
  await w.say('diary.oct20');
  if (all) {
    // Visszalapoz az elejére, onnan végigolvassa.
    for (let i = RIBBON; i > 0; i--) { await page.keyboard.press('KeyA'); await w.wait(0.8); }
    for (let i = 0; i < RIBBON; i++) {
      await w.wait(READ);
      const said = [...DIARY[i]!.left, ...DIARY[i]!.right].filter((e) => e.textId === 'diary.1988' || e.textId === 'diary.2023');
      for (const e of said) await w.say(e.textId!);
      await page.keyboard.press('KeyD');
      await w.wait(0.8);
    }
  }
  await page.keyboard.press('KeyD');
  await w.wait(READ * 1.5);
  await w.say('diary.last');
  await page.keyboard.press('Tab');
  await w.wait(1);

  if (all) {
    // A kulcs hangjára lemászik, és a háló szekrényébe bújik.
    await w.fromBox();
    await w.until(`g.state().beat === 'intruder'`);
    await w.climb('action.climbDown');
    await w.go([6.2, 6.6]);
    await w.open('hall-bedroom');
    await w.go([7.4, 6.55], [HIDING.outside.x, HIDING.outside.z]);
    await w.face(0, -0.1);
    await w.key(TEXTS3['action.hide']!);
    await w.wait(1);
    expect((await game<any>(page, 'hunt')).hiding).toBe(true);
    await w.until(`g.state().beat === 'open'`);
    await w.wait(LOOK);
    await page.keyboard.press('KeyE');
    await w.wait(1);
    // Az álarcos útja: a kép előtt, a bejáratnál, végül Papa széke.
    await w.listen();
    await w.go([8.6, 6.1]);
    await w.use(middle('coalGirl'), 'Megnéz');
    await w.listen();
    await w.go([8.4, 6.45]);
    await w.open('hall-bedroom');
    await w.go([6.2, 6.6], [5.8, 7.3]);
    await w.use(middle('coalFront'), 'Megnéz');
    await w.listen();
    await w.go([5.7, 6.55]);
    await w.open('hall-living');
    await w.go([4.2, 6.55], [3.2, 6.9], [1.6, 6.4]);
    await w.use(middle('chairUp'), 'Megnéz');
    await w.listen();
    await w.go([3.2, 6.9], [4.3, 6.55]);
    await w.open('hall-living');
    await w.go([5.9, 6.5]);
  } else {
    await page.keyboard.press('KeyQ');
    await page.keyboard.down('KeyC');
    await w.until(`g.state().beat === 'open'`);
    await page.keyboard.up('KeyC');
    await page.keyboard.press('KeyQ');
    await w.listen();
    await w.fromBox();
    await w.climb('action.climbDown');
    await w.go([5.2, 6.6]);
  }
  await w.go([5.3, 5.3], [5.9, 4.6]);
  await w.open('hall-kitchen');
  await w.go([6, 3.4], [5.8, 1.55]);
  await w.open('kitchen-pantry');
  await w.go([4.6, 1.5], [4, 1.3]);
  await w.listen();
  await w.go([4, -0.4], [4, -3.72], [5.2, -3.72], [5.2, 0.9], [5.05, 2.4]);
  await w.wait(all ? LOOK : 2);
  if (all) {
    await w.listen();
    await w.use([L.stool.x, FLOOR_Y + 0.4, L.stool.z], 'Megnéz');
    await w.listen();
    await w.use([5.62, -2.25, 3.6], 'Megnéz');
    await w.listen();
    await w.use([5.62, -2.25, 3.6], TEXTS3['action.listen']!);
    await w.until(`g.state().beat !== 'cellar' || !g.below().listening`, 30);
  }
  await w.listen();
  await w.go([3.4, 2], [3.3, 2.6], [3.3, 4.4]);
  const along = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => { const p = tunnelAt(from + i); return [p.x, p.z] as const; });
  if (all) {
    const p = tunnelAt(2.1);
    await w.go(...along(1, 1));
    await w.use([p.x, tunnelFloor(2.1), p.z], 'Megnéz');
    await w.listen();
  }
  if (all) {
    // A fülke: körülnéz, megnézi a padot, aztán szemben a csövet.
    const { x, z } = tunnelAt(T.niche.s), top = NICHE.floor + T.niche.bench.height;
    await w.go(...along(2, 7), [x, z], [NICHE.mouth - 0.5, z]);
    await w.wait(LOOK);
    await w.listen();
    await w.use([NICHE.back + 0.2, top + 0.08, z + T.niche.tin.at], 'Megnéz');
    await w.listen();
    await w.use([NICHE.back + 0.2, top + 0.02, z + T.niche.cloth.at], 'Megnéz');
    await w.listen();
    await w.go([x - 0.2, z]);
    await w.use([tunnelAt(T.niche.s, L.pipe.off).x, NICHE.floor + L.pipe.height, z], 'Megnéz');
    await w.listen();
    await w.go(...along(9, 28));
  } else await w.go(...along(2, 28));
  const sign = tunnelAt(T.sign.s, T.sign.off), glasses = tunnelAt(T.length + T.glasses.beyond, T.glasses.off);
  await w.listen();
  if (all) { await w.use([sign.x, tunnelFloor(T.sign.s) + T.sign.y, sign.z], 'Megnéz'); await w.listen(); }
  await w.wait(all ? LOOK : 2);
  await w.look([glasses.x, tunnelFloor(T.length + T.glasses.beyond), glasses.z]);
  await w.until(`g.state().beat === 'glasses'`, 60);
  await w.until(`g.state().beat === 'end'`, 60);
  await w.wait(C.end.title);
  await expect(page.getByText(TEXTS3['title.chapter3']!)).toBeVisible();
  const { clues } = await now(page);
  expect(clues).toEqual(expect.arrayContaining(['letter', 'hearing', 'girlPhoto', 'diary', 'confession', 'pipe', 'twoPrints', 'sign', 'glasses', ...(all ? ['carbide', 'bejgli', 'helmet', 'envelope', 'chairUp', 'coalGirl', 'coalFront', 'calendar', 'stool', 'carbideTin', 'crumbs', 'dents'] : [])]));
  const times = await w.times(), minutes = Object.values(times).reduce((a, b) => a + b, 0) / 60;
  console.log(`${all ? 'alapos' : 'célratörő'}: ${minutes.toFixed(1)} perc`, JSON.stringify(times));
  expect(errors).toEqual([]);
  return minutes;
}

test.describe('M17: a 3. fejezet egyben', () => {
  // Az automata tudja, hová kell mennie; aki maga jön rá a dátumra és az útra, annak ennél hosszabb.
  test('aki mindent megnéz, kb. 15 perc alatt ér a végére', async ({ page }) => {
    test.setTimeout(240_000);
    const minutes = await play(page, true);
    // Mérve 15,0 perc; az üldözés hossza futásonként egy-két másodpercet ingadozik.
    expect(minutes).toBeGreaterThan(14.8);
    expect(minutes).toBeLessThan(22);
  });
  test('aki csak a kötelezőt teszi, az sem akad el, és megtalálja a megoldást', async ({ page }) => {
    test.setTimeout(240_000);
    await play(page, false);
  });
  test('aki lekapcsolt telefonnal ér a rácshoz, annak a képernyő széle megmutatja a gombot', async ({ page }) => {
    const errors = watchErrors(page), w = new Walker(page), at = tunnelAt(T.length - 1), keys = page.locator('.keys');
    await load(page, PLAIN);
    await press(page, 'Új játék');
    await page.evaluate(() => (window as any).__game.skipTo('tunnel'));
    await expect.poll(async () => { await advance(page, 0.2); return (await now(page)).opening; }, { timeout: 60_000 }).toBe(false);
    await page.evaluate(([x, z, y]) => (window as any).__game.teleport(x, z, 0, y), [at.x, at.z, tunnelFloor(T.length - 1)] as const);
    if (!(await game<any>(page, 'below')).phone) await page.keyboard.press('KeyQ');
    await w.wait(C.darkHint + 1);
    await expect(keys).toBeHidden();
    await page.keyboard.press('KeyQ');
    await w.wait(C.darkHint + 1);
    await expect(keys).toContainText('Felkapcsol');
    await page.keyboard.press('KeyQ');
    await w.wait(0.2);
    await expect(keys).toBeHidden();
    expect(errors).toEqual([]);
  });
});
