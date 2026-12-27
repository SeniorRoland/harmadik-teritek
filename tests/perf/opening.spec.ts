import { CHAPTER2 } from '../../src/config';
import { expect, test } from '../e2e/fixtures';
import { load, press } from '../e2e/helpers';

/** Valós időben: a fekete kép alatt minden elkészül, így a nyitás után nem fordul új árnyaló, és nem áll meg a kép. */
test('a 2. fejezet eleje nem akad', async ({ page }) => {
  test.setTimeout(120_000);
  await page.addInitScript(() => {
    const w = window as any, P = WebGL2RenderingContext.prototype as any, link = P.linkProgram;
    w.__links = 0;
    P.linkProgram = function (p: unknown) { w.__links++; return link.call(this, p); };
  });
  await load(page, 'medium');
  await press(page, 'Új játék');
  const { opened, longest, links } = await page.evaluate(async ({ x, z, yawDeg }) => {
    const w = window as any, g = w.__game, start = performance.now(), base = (yawDeg * Math.PI) / 180;
    g.skipTo('call');
    g.teleport(x, z, base);
    while (g.state().opening) await new Promise((r) => setTimeout(r, 50));
    const from = performance.now(), before = w.__links;
    let last = from, longest = 0;
    await new Promise<void>((done) => {
      const tick = () => {
        const now = performance.now();
        longest = Math.max(longest, now - last);
        last = now;
        g.look(base + ((now - from) / 8000) * Math.PI * 2, 0);
        if (now - from > 12_000) done(); else requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
    return { opened: from - start, longest, links: w.__links - before };
  }, CHAPTER2.start);
  console.log(`nyitás: ${(opened / 1000).toFixed(1)} s, a leghosszabb kép utána: ${longest.toFixed(0)} ms, új árnyaló: ${links}`);
  expect(links).toBe(0);
  expect(longest).toBeLessThan(250);
});
