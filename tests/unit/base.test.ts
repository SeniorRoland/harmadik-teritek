import { describe, expect, it } from 'vitest';
import { DOORS, GROUND, HOUSE, PLAYER, STEP } from '../../src/config';
import { PlayerController } from '../../src/player/PlayerController';
import { floorHeight, yardLayout } from '../../src/world/layout';
import { arrivalPrints } from '../../src/world/Footprints';
import { World } from '../../src/world/World';

const input = { forward: 1, right: 0, fast: false, crouch: false };

describe('lábazat és lépcső', () => {
  const world = new World(), player = new PlayerController(world.colliders);
  it('a ház a hó fölött áll, és egyetlen széles lépcső vezet a bejárathoz', () => {
    expect(GROUND.level).toBeLessThan(-0.25);
    expect(GROUND.level).toBeGreaterThan(-2 * PLAYER.stepHeight);
    expect(STEP.x).toBe(DOORS.find((d) => d.id === 'front')!.x);
    expect(STEP.width).toBeGreaterThan(2);
  });
  it('a járható felületek: hó, lépcső, padló, mindegyik fellépés megmászható', () => {
    const { x } = STEP, heights = [12, HOUSE.depth + HOUSE.outerWall / 2 + 0.3, 8].map((z) => floorHeight(x, z));
    expect(heights).toEqual([GROUND.level, GROUND.level / 2, 0]);
    for (const b of yardLayout().ground) expect(b.y1).toBe(GROUND.level);
    player.teleport(x, 12);
    expect(player.position.y).toBe(GROUND.level);
  });
  it('a lépcsőn fel lehet menni a házba, és le is lehet jönni', () => {
    world.doors.find((d) => d.id === 'front')!.toggle();
    player.teleport(6, 11);
    const seen = new Set<number>();
    const walk = (yaw: number, seconds: number) => { for (let t = 0; t < seconds; t += 1 / 60) { world.update(1 / 60, player, input, yaw); seen.add(Math.round(player.position.y * 100) / 100); } };
    walk(0, 1.6);
    expect(player.position.z).toBeLessThan(9);
    expect(player.position.y).toBeCloseTo(0);
    expect([...seen].sort((a, b) => a - b)).toEqual([GROUND.level, GROUND.level / 2, 0].map((v) => Math.round(v * 100) / 100));
    walk(Math.PI, 2);
    expect(player.position.y).toBeCloseTo(GROUND.level);
  });
  it('az érkező nyomok a lépcsőig tartanak', () => {
    const end = HOUSE.depth + HOUSE.outerWall / 2 + STEP.depth;
    for (const p of arrivalPrints()) expect(p.z).toBeGreaterThan(end);
  });
});
