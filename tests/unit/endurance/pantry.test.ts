import { expect, it } from 'vitest';
import { rush } from './rush';

// Helyiségenként külön fájl, hogy a vitest párhuzamosan futtassa.
it('5 perc falnak rohanás, kamra: nem jut át és nem akad el', () => {
  expect(rush(4, 1.5, 4)).toBeGreaterThanOrEqual(300 * 60);
}, 120_000);
