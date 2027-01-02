import { describe, expect, it } from 'vitest';
import { type Blow, CHAPTER4, SPEAKERS } from '../../src/config';
import { DoorBlows } from '../../src/sequences/DoorBlows';

const { visit: V } = CHAPTER4;
const play = (list: readonly Blow[], seconds: number) => {
  const b = new DoorBlows(), landed: Blow[] = [];
  let peak = 0;
  b.start(list);
  for (let t = 0; t < seconds; t += 1 / 60) { b.update(1 / 60, (x) => landed.push(x)); peak = Math.max(peak, Math.abs(b.shake)); }
  return { b, landed, peak };
};

describe('ütések a kompresszorház ajtaján (SPEC-4 8.6)', () => {
  it('minden ütés egyszer szól, sorrendben, és utána az ajtó teljesen megnyugszik', () => {
    for (const [name, { blows }] of Object.entries(V.acts)) {
      const { b, landed } = play(blows, blows.at(-1)!.at + 2);
      expect(landed, name).toEqual([...blows].sort((p, q) => p.at - q.at));
      expect(b.busy, name).toBe(false);
      expect(b.shake, name).toBe(0);
    }
  });
  it('egyre erősebb: a kilincset rángatja, öklével veri, nekiront, és az utolsó a legnagyobb', () => {
    const [a, b, c, d] = [V.acts.try, V.acts.pound, V.acts.shove, V.acts.last].map(({ blows }) => play(blows, 2).peak);
    expect(a!).toBeLessThan(b!);
    expect(b!).toBeLessThan(c!);
    expect(c!).toBeLessThan(d!);
  });
  it('az utolsó ütés után a leghosszabb a csend', () => {
    for (const [name, { after }] of Object.entries(V.acts)) if (name !== 'last') expect(after, name).toBeLessThan(V.acts.last.after);
  });
  it('kiabálva magasabb és hangosabb a hangja, a végén mélyebb és halkabb', () => {
    const { gabor, gaborShout, gaborLow } = SPEAKERS;
    expect(gaborShout.pitch).toBeGreaterThan(gabor.pitch * 1.2);
    expect(gaborLow.pitch).toBeLessThan(gabor.pitch);
    expect(gaborLow.volume).toBeLessThan(1);
    expect(gaborShout.volume).toBeGreaterThan(1);
  });
});
