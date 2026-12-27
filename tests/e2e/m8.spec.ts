import { readFileSync } from 'node:fs';
import { expect, type Page, test } from './fixtures';
import { advance, load, press, watchErrors } from './helpers';

interface Figure { x: number; y: number; z: number; yaw: number; speed: number; phase: string; speaking: boolean }
const figure = (page: Page) => page.evaluate(() => (window as any).__game.figure() as Figure | undefined);
const until = async (page: Page, phase: string) => {
  for (let i = 0; i < 80 && (await figure(page))!.phase !== phase; i++) await advance(page, 0.5);
  expect((await figure(page))!.phase).toBe(phase);
};

test('szereplőpróba: Marci bácsi az ajtóban áll, beszél, besétál, majd hazamegy', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/?debug=1&quality=low&plain&proba=marci');
  await page.waitForFunction(() => (window as any).__game?.state().loaded && (window as any).__game.figure(), undefined, { timeout: 40_000 });
  const saved = await page.evaluate(() => JSON.stringify(localStorage));
  await press(page, 'Új játék');
  await until(page, 'stare');
  const start = (await figure(page))!;
  expect(start.z).toBeGreaterThan(9);
  // Állva nem remeg, és a mozgás ismétlődésekor sem ugrik.
  expect(await page.evaluate(() => (window as any).__game.shake(40))).toBeLessThan(3);
  // Egy lépésben olvassuk ki: a rövid mondat a két lekérdezés között véget érhetne.
  const spoken = await page.evaluate(() => {
    const g = (window as any).__game;
    for (let i = 0; i < 400 && !g.figure().speaking; i++) g.advance(0.1);
    return { phase: g.figure().phase, speaking: g.figure().speaking, text: document.querySelector('.subtitle')?.textContent };
  });
  expect(spoken).toEqual({ phase: 'greet', speaking: true, text: 'Férfi: …Jóságos ég.' });
  await until(page, 'enter');
  // A játékos az útban áll: megvárja, nem megy át rajta.
  await page.evaluate(() => (window as any).__game.teleport(6, 7.2, Math.PI));
  await advance(page, 6);
  const held = (await figure(page))!;
  expect(held.speed).toBe(0);
  expect(held.phase).toBe('enter');
  expect(held.z).toBeGreaterThan(7.7);
  await page.evaluate(() => (window as any).__game.teleport(2, 7.6, -Math.PI / 2));
  await until(page, 'talk');
  const inside = (await figure(page))!;
  expect(Math.abs(inside.z - start.z) + Math.abs(inside.x - start.x)).toBeGreaterThan(5);
  expect(inside.y).toBeCloseTo(0, 2);
  await advance(page, 5);
  await expect(page.getByText(/^Marci bácsi: /)).toBeVisible();
  await until(page, 'leave');
  await until(page, 'away');
  expect(errors).toEqual([]);
  // A próba nem írja felül a játékos mentését.
  const keys = (text: string) => Object.keys(JSON.parse(text)).filter((k) => /save|story/.test(k));
  expect(keys(await page.evaluate(() => JSON.stringify(localStorage)))).toEqual(keys(saved));
});

test('az 1. fejezetben nincs szereplő, és a fájlja sem töltődik le', async ({ page }) => {
  const asked: string[] = [];
  page.on('request', (r) => asked.push(r.url()));
  await load(page, 'low&plain');
  await press(page, 'Új játék');
  expect(await figure(page)).toBeUndefined();
  expect(asked.filter((u) => u.includes('marci'))).toEqual([]);
});

test.describe('Marci bácsi modellje', () => {
  const glb = readFileSync('public/models/marci.glb'), json = JSON.parse(glb.subarray(20, 20 + glb.readUInt32LE(12)).toString('utf8'));
  test('mind az öt mozgás és a futás benne van, más nem', () => expect(json.animations.map((a: { name: string }) => a.name).sort()).toEqual(['idle', 'look', 'run', 'talk', 'talkCalm', 'walk']));
  // A görbe kulcsok érintőit a tömörítés elrontja, attól az alak állás közben is remeg.
  test('a mozgások kulcsai lineárisak', () => {
    const kinds = json.animations.flatMap((x: { samplers: { interpolation?: string }[] }) => x.samplers.map((s) => s.interpolation ?? 'LINEAR'));
    expect([...new Set(kinds)].filter((k) => k !== 'LINEAR' && k !== 'STEP')).toEqual([]);
  });
  test('belefér a háromszög- és a méretkeretbe', () => {
    const count = json.meshes.flatMap((m: { primitives: { indices: number }[] }) => m.primitives).reduce((sum: number, p: { indices: number }) => sum + json.accessors[p.indices].count / 3, 0);
    expect(count).toBeLessThanOrEqual(25_000);
    expect(glb.length).toBeLessThan(6e6);
  });
});
