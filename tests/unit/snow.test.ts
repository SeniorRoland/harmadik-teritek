import { expect, it } from 'vitest';
import { SNOW_ON_CLOTHES as S } from '../../src/config';
import { snowAfter } from '../../src/world/characters/snow';

it('a ruhán kint gyűlik a hó, bent elolvad, és a határokon megáll', () => {
  expect(snowAfter(0, true, S.gatherTime / 2)).toBeCloseTo(0.5);
  expect(snowAfter(0.9, true, S.gatherTime)).toBe(1);
  expect(snowAfter(1, false, S.meltTime / 2)).toBeCloseTo(0.5);
  expect(snowAfter(0.1, false, S.meltTime)).toBe(0);
});
