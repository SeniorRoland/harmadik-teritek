import { describe, expect, it } from 'vitest';
import { CHAPTER5 as C, PLAYER } from '../../src/config';
import { breathe, smokeBase } from '../../src/story/chapter5/smoke';
import { BEAT5_IDS } from '../../src/story/chapter5/types';

const STEP = 0.05, { air } = C;
/** Ennyi másodperc után ájul el, aki végig így tartja a fejét; végtelen, ha soha. */
function faints(eye: number, base: number | undefined, towel = false): number {
  for (let held = 0, t = 0; t < 120; t += STEP) if ((held = breathe(held, STEP, { eye, base, towel, paused: false })) >= 1) return t + STEP;
  return Infinity;
}

describe('a füst (SPEC-5 6.1)', () => {
  it('állva pontosan a megadott idő után ájul el, vizes törölközővel kétszer annyi idő után', () => {
    expect(Math.abs(faints(PLAYER.eyeHeight, 1.5) - air.hold)).toBeLessThan(STEP * 2);
    expect(Math.abs(faints(PLAYER.eyeHeight, 1.5, true) - air.hold * 2)).toBeLessThan(STEP * 2);
    expect(air.hold).toBe(14);
  });
  it('guggolva a fejezet egyetlen járható helyiségében sem ájul el', () => {
    for (const beat of BEAT5_IDS) for (const room of ['hall', 'kitchen', 'pantry', 'bedroom', 'bath', 'attic']) expect(faints(PLAYER.crouchEyeHeight, smokeBase(beat, room)), `${beat}, ${room}`).toBe(Infinity);
  });
  it('a füst alatt a megadott idő alatt tiszta lesz a tüdeje, és addig nem ugrik', () => {
    let held = 1;
    for (let t = 0; t < air.recover - STEP * 3; t += STEP) held = breathe(held, STEP, { eye: PLAYER.crouchEyeHeight, base: 1.5, towel: false, paused: false });
    expect(held).toBeGreaterThan(0);
    expect(breathe(held, STEP * 4, { eye: 1, base: 1.5, towel: false, paused: false })).toBe(0);
  });
  it('telefonálás, olvasás és választás közben megáll; ahol nincs füst, ott tisztul', () => {
    expect(breathe(0.4, 5, { eye: 1.7, base: 1.5, towel: false, paused: true })).toBe(0.4);
    expect(breathe(0.4, 1, { eye: 1.7, base: undefined, towel: false, paused: false })).toBeLessThan(0.4);
  });
  it('a füst alja a specifikáció táblája szerinti', () => {
    expect([smokeBase('arrive', 'hall'), smokeBase('hall', 'hall'), smokeBase('hall', 'living'), smokeBase('attic', 'attic')]).toEqual([undefined, 1.5, 0.9, 1.3]);
    expect([smokeBase('down', 'hall'), smokeBase('down', 'kitchen'), smokeBase('cellar', 'pantry'), smokeBase('cellar', 'outside')]).toEqual([1.1, 1.1, 0.9, undefined]);
  });
});
