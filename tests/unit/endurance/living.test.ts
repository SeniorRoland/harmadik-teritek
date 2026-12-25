import { expect, it } from 'vitest';
import { rush } from './rush';

// Helyiségenként külön fájl, hogy a vitest párhuzamosan futtassa.
it('5 perc falnak rohanás, nappali: nem jut át és nem akad el', () => {
  expect(rush(3.3, 7, 1)).toBeGreaterThanOrEqual(300 * 60);
}, 120_000);
