import { expect, it } from 'vitest';
import { CAR_LIGHT } from '../../src/world/streetLight';

// Mentés folytatásakor a prológus kimarad: ilyenkor semmi nem kapcsolná le az autó lámpáit a ház sarkánál.
it('Dani autójának lámpái a prológusig nem világítanak', () => {
  expect(CAR_LIGHT.carHead.value.w).toBe(0);
  expect(CAR_LIGHT.carBlink.value.w).toBe(0);
});
