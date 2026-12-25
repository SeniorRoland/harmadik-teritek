import { expect, it } from 'vitest';
import { rush } from './rush';

// Helyiségenként külön fájl, hogy a vitest párhuzamosan futtassa.
it('5 perc falnak rohanás, háló: nem jut át és nem akad el', () => {
  expect(rush(9.5, 6.5, 5)).toBeGreaterThanOrEqual(300 * 60);
}, 120_000);
