import { expect, it } from 'vitest';
import { ATTIC, LADDER } from '../../../src/config';
import { LOFT } from '../../../src/world/rooms';
import { rushBelow } from './rush';

it('5 perc falnak rohanás, padlás: nem esik le és nem akad el', () => {
  expect([...rushBelow({ x: LADDER.top.x, y: ATTIC.rise, z: LADDER.top.z }, 7, (room) => room === LOFT)]).toEqual([LOFT]);
}, 120_000);
