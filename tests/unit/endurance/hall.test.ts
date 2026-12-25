import { expect, it } from 'vitest';
import { rush } from './rush';

// Helyiségenként külön fájl, hogy a vitest párhuzamosan futtassa.
it('5 perc falnak rohanás, előszoba: nem jut át és nem akad el', () => {
  expect(rush(6, 6, 2)).toBeGreaterThanOrEqual(300 * 60);
}, 120_000);
