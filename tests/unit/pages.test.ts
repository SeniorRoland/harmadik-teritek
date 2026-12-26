import { describe, expect, it } from 'vitest';
import { clueLog2 } from '../../src/story/chapter2/clues';
import { initialChapter2 } from '../../src/story/chapter2/machine';
import { paginate } from '../../src/ui/pages';

const rows = (...heights: number[]) => heights.map((height) => ({ height }));

describe('a napló oldalai', () => {
  it('ami kifér, egy oldalon marad', () => expect(paginate(rows(30, 30, 40), 100)).toEqual([0, 0, 0]));
  it('a ki nem férő sor egészben a következő oldalra kerül', () => expect(paginate(rows(60, 30, 20, 70, 20), 100)).toEqual([0, 0, 1, 1, 2]));
  it('a túl magas sor sem akad el', () => expect(paginate(rows(150, 20), 100)).toEqual([0, 1]));
  it('üres napló', () => expect(paginate([], 100)).toEqual([]));
  it('az összetartozó sorok együtt lapoznak', () =>
    expect(paginate([{ height: 60 }, { height: 30 }, { height: 30, withPrevious: true }], 100)).toEqual([0, 1, 1]));
  it('a két ellentmondó válasz összetartozik', () => {
    const said = (asked: string[]) => clueLog2({ ...initialChapter2(), asked }).said!.map((s) => s.withPrevious === true);
    expect(said(['m.when', 'm.job', 'm.boots'])).toEqual([false, true, false]);
    expect(said(['m.boots', 'm.job'])).toEqual([false, false]);
  });
});
