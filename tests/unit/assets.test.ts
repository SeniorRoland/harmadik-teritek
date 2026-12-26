import { expect, it } from 'vitest';
import { SOUNDS } from '../../src/audio/soundbank';

it('minden hangfájl megvan a public mappában', () => {
  const found = Object.keys(import.meta.glob('../../public/audio/*.ogg', { query: '?url' }))
    .map((p) => p.replace('../../public/', ''));
  const wanted = [...new Set(Object.values(SOUNDS).flatMap((s) => [...s.files]))];
  expect(found.sort()).toEqual(wanted.sort());
});
