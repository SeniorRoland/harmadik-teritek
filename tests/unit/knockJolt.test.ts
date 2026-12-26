import { expect, it } from 'vitest';
import { KNOCK_TIMELINE as T } from '../../src/config';
import { knockJolt } from '../../src/sequences/KnockJolt';

it('a ház minden ütésre megrezzen, közöttük megnyugszik', () => {
  for (const start of [T.firstKnocks, T.secondKnocks]) for (let i = 0; i < T.knockCount; i++) {
    const hit = start + i * T.knockInterval;
    expect(knockJolt(hit - 0.01)).toBeLessThan(0.05);
    expect(knockJolt(hit + 0.03)).toBeGreaterThan(0.5);
  }
  expect(knockJolt(5)).toBe(0);
  expect(knockJolt(T.end)).toBe(0);
});
it('a második sorozat erősebb', () => {
  expect(knockJolt(T.secondKnocks + 0.03)).toBeGreaterThan(knockJolt(T.firstKnocks + 0.03));
});
