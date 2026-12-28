import { PerspectiveCamera } from 'three';
import { expect, it } from 'vitest';
import { FLOOR_Y } from '../../src/world/cellarPlan';
import { floorHeight } from '../../src/world/layout';
import { World } from '../../src/world/World';

it('a pince csak onnan rajzolódik ki, ahonnan látszhat', () => {
  const world = new World(), camera = new PerspectiveCamera();
  const seen = (x: number, y: number, z: number) => { camera.position.set(x, y, z); camera.updateMatrixWorld(); world.viewLevels(camera); return world.cellar.object.visible; };
  expect(seen(4, 1.6, 1.5)).toBe(false);
  world.doors.find((d) => d.id === 'cellar')!.angle = 1.5;
  expect(seen(4, 1.6, 1.5)).toBe(true);
  expect(seen(5.6, 1.6, 2.6)).toBe(true);
  for (const [x, z] of [[6, 6.5], [3, 6.5], [9, 6.5], [6, 11], [4, -6]] as const) expect(seen(x, 1.6, z), `${x}; ${z}`).toBe(false);
  expect(seen(4, FLOOR_Y + 1.6, 2)).toBe(true);
});

it('a kamrából a küszöbön át lefelé lépkedve a pince egy pillanatra sem tűnik el', () => {
  const world = new World(), camera = new PerspectiveCamera(), gone: string[] = [];
  world.doors.find((d) => d.id === 'cellar')!.angle = 1.5;
  for (const x of [3.6, 4, 4.4]) for (let z = 1.5; z > -3.6; z -= 0.02) {
    camera.position.set(x, floorHeight(x, z) + 1.6, z);
    camera.updateMatrixWorld();
    world.viewLevels(camera);
    if (!world.cellar.object.visible) gone.push(`${x}; ${z.toFixed(2)}`);
  }
  expect(gone).toEqual([]);
});
