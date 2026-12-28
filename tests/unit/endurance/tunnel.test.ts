import { expect, it } from 'vitest';
import { TUNNEL } from '../../../src/config';
import { alongTunnel, tunnelAt, tunnelFloor } from '../../../src/world/cellarPlan';
import { CELLAR_ROOM, TUNNEL_ROOM } from '../../../src/world/rooms';
import { rushBelow } from './rush';

it('5 perc falnak rohanás, táró: a rácson nem jut át és nem akad el', () => {
  const s = TUNNEL.length - 4, { x, z } = tunnelAt(s);
  expect(alongTunnel(x, z).s).toBeCloseTo(s, 1);
  expect(rushBelow({ x, y: tunnelFloor(s), z }, 9, (room) => room === TUNNEL_ROOM || room === CELLAR_ROOM)).toContain(TUNNEL_ROOM);
}, 120_000);
