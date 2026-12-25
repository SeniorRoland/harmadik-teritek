import { expect, it } from 'vitest';
import { DUST, HOUSE } from '../../src/config';
import { Dust } from '../../src/world/Dust';

it('a por a kamra mennyezetéről hullik, a kamrában marad, majd eltűnik', () => {
  const dust = new Dust();
  expect(dust.object.visible).toBe(false);
  dust.start();
  const position = dust.object.geometry.getAttribute('position');
  const average = () => Array.from({ length: position.count }, (_, i) => position.getY(i)).reduce((a, b) => a + b) / position.count;
  const top = average();
  expect(top).toBeGreaterThan(HOUSE.ceiling - 0.5);
  for (let i = 0; i < 60; i++) dust.update(1 / 60);
  expect(average()).toBeLessThan(top - 0.4);
  for (let i = 0; i < position.count; i++) {
    expect(position.getX(i) > 3 && position.getX(i) < 5 && position.getZ(i) > 0 && position.getZ(i) < 3).toBe(true);
  }
  for (let i = 0; i < 60 * DUST.duration; i++) dust.update(1 / 60);
  expect(dust.object.visible).toBe(false);
});
