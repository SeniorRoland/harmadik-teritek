import { expect, it } from 'vitest';
import { NICHE } from '../../../src/world/cellarPlan';
import { CELLAR_ROOM, TUNNEL_ROOM } from '../../../src/world/rooms';
import { rushBelow } from './rush';

it('5 perc falnak rohanás, a táró fülkéje: a falán nem jut át, nem akad el, és kitalál belőle', () => {
  const seen = rushBelow({ x: NICHE.mouth - 0.4, y: NICHE.floor, z: NICHE.z }, 10, (room) => [TUNNEL_ROOM, CELLAR_ROOM, 'pantry'].includes(room));
  expect([...seen]).toEqual(expect.arrayContaining(['fülke', 'járat']));
}, 120_000);
