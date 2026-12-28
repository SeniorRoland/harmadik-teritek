import { describe, expect, it } from 'vitest';
import { hearing } from '../../src/audio/Occlusion';
import { AUDIO } from '../../src/config';
import { FLOOR_Y, tunnelAt, tunnelFloor } from '../../src/world/cellarPlan';
import { World } from '../../src/world/World';

describe('hangok a pincében', () => {
  const world = new World(), eye = 1.62, t = tunnelAt(12);
  const cellar = { x: 4, y: FLOOR_Y + eye, z: 2 }, tunnel = { x: t.x, y: tunnelFloor(12) + eye, z: t.z }, stove = { x: 7, y: 1, z: 6 }, drip = { x: tunnelAt(14).x, y: tunnelFloor(14), z: tunnelAt(14).z };
  const heard = (from: typeof cellar, at: typeof cellar) => ({ ...hearing(world, from, at) });
  it('a ház hangja a pincében még tompán hallatszik, a kibontott falon túl már nem', () => {
    expect(heard(cellar, stove).gain).toBeGreaterThan(0);
    expect(heard(cellar, stove).cutoff).toBeLessThan(AUDIO.openDoorCutoff);
    expect(heard(tunnel, stove).gain).toBe(0);
  });
  it('a csepegés és a koppanás a táróban tisztán szól', () => {
    expect(heard(tunnel, drip)).toEqual({ cutoff: AUDIO.clearCutoff, gain: 1 });
  });
});
