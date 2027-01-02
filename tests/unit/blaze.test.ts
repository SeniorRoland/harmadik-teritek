import { describe, expect, it } from 'vitest';
import { BLAZE, FIRE } from '../../src/config';
import { flicker } from '../../src/world/Fire';

describe('az égő ház fénye', () => {
  it('másodpercenként legfeljebb háromszor villan, és a lengése kicsi', () => {
    const step = 1 / 240, seconds = 60;
    let peaks = 0, low = Infinity, high = -Infinity;
    for (let t = step; t < seconds; t += step) {
      const [a, b, c] = [flicker(t - step), flicker(t), flicker(t + step)];
      if (b > a && b >= c) peaks++;
      low = Math.min(low, b); high = Math.max(high, b);
    }
    expect(peaks / seconds).toBeLessThan(3);
    expect(low).toBeGreaterThan(1 - FIRE.flicker);
    expect(high).toBeLessThan(1 + FIRE.flicker);
  });

  it('egy nézőpontból legfeljebb négy térbeli láng látszik', () => {
    const { living, study, attic, later } = BLAZE.volumes;
    expect(living.length + study.length + later.length).toBeLessThanOrEqual(4);
    expect(attic.length).toBeLessThanOrEqual(4);
  });
});
