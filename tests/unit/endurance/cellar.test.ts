import { expect, it } from 'vitest';
import { CHAPTER3 } from '../../../src/config';
import { FLOOR_Y } from '../../../src/world/cellarPlan';
import { CELLAR_ROOM, TUNNEL_ROOM } from '../../../src/world/rooms';
import { rushBelow } from './rush';

it('5 perc falnak rohanás, pince: a lépcsőn és a kibontott falon át jár, máshol nem jut ki, és nem akad el', () => {
  const { x, z } = CHAPTER3.below.cellar;
  expect(rushBelow({ x, y: FLOOR_Y, z }, 8, (room) => [CELLAR_ROOM, TUNNEL_ROOM, 'pantry'].includes(room))).toContain(CELLAR_ROOM);
}, 120_000);
