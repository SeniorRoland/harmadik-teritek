import { expect, it } from 'vitest';
import { PHYSICS } from '../../src/config';
import { PlayerController } from '../../src/player/PlayerController';
import { World } from '../../src/world/World';

it('akit egy bútor vagy fal kitol magából, az ott megáll, és nem csúszik tovább', () => {
  const world = new World(), player = new PlayerController(world.colliders), still = { forward: 0, right: 0, fast: false, crouch: false }, far: string[] = [];
  const settle = (x: number, z: number) => {
    player.teleport(x, z);
    for (let i = 0; i < 120; i++) player.step(PHYSICS.maxStep, still, 0);
    const { x: px, z: pz } = player.position;
    if (player.speed > 0.01 || Math.hypot(px - x, pz - z) > 4) far.push(`${x.toFixed(2)}; ${z.toFixed(2)} → ${px.toFixed(1)}; ${pz.toFixed(1)}`);
  };
  // Az ebédlőszék közepe, ahonnan a 2. fejezet tesztje indul.
  settle(2.6, 5.6);
  for (let x = 0.3; x < 11.5; x += 0.25) for (let z = 0.3; z < 8.5; z += 0.25) settle(x, z);
  expect(far).toEqual([]);
}, 60_000);
