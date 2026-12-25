import { expect, test } from '../e2e/fixtures';
import { begin } from '../e2e/helpers';
import { BUDGET, VIEWS } from '../e2e/views';

test('képkockaidő a fő nézetekből, közepes minőségen', async ({ page }) => {
  await begin(page, 'medium');
  console.log(await page.evaluate(() => {
    const gl = document.querySelector<HTMLCanvasElement>('#view')!.getContext('webgl2')!;
    return gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info')!.UNMASKED_RENDERER_WEBGL) as string;
  }));
  for (const [name, view] of Object.entries(VIEWS)) {
    const { mean, p95 } = await page.evaluate(async ([x, z, yaw, pitch]) => {
      const g = (window as any).__game;
      g.teleport(x, z, yaw);
      g.look(yaw, pitch);
      const gl = document.querySelector<HTMLCanvasElement>('#view')!.getContext('webgl2')!, pixel = new Uint8Array(4);
      const times: number[] = [];
      let last = 0;
      await new Promise<void>((done) => {
        const tick = () => {
          // A képpont visszaolvasása megvárja a videókártyát.
          gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
          const now = performance.now();
          times.push(now - last);
          last = now;
          if (times.length < 330) requestAnimationFrame(tick); else done();
        };
        requestAnimationFrame(tick);
      });
      const t = times.slice(30).sort((a, b) => a - b); // az eleje még az áthelyezés
      return { mean: t.reduce((a, b) => a + b) / t.length, p95: t[Math.floor(t.length * 0.95)]! };
    }, view);
    console.log(`${name}: átlag ${mean.toFixed(1)} ms, 95% ${p95.toFixed(1)} ms`);
    expect(p95, name).toBeLessThan(BUDGET.frameMs);
  }
});
