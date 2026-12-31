import { describe, expect, it } from 'vitest';
import SPEC from '../../docs/SPEC-4.md?raw';
import { CHAPTER4 as C, GROUND } from '../../src/config';
import { parseSave } from '../../src/core/Save';
import { clueLog4, hintOf4 } from '../../src/story/chapter4/clues';
import { initialChapter4, reduceChapter4, resumeChapter4 } from '../../src/story/chapter4/machine';
import { ALIVE, rounds, SIGNAL_IDS, SIGNALS, tapTimes } from '../../src/story/chapter4/puzzles/signals';
import { TEXTS4 } from '../../src/story/chapter4/texts.hu';
import type { Story4Command, Story4Event, Story4State } from '../../src/story/chapter4/types';

const { signal: S } = C;
function runner(from: Story4State) {
  const log: Story4Command[] = [], r = {
    state: resumeChapter4(from).state,
    send(...events: Story4Event[]) { for (const e of events) { const x = reduceChapter4(r.state, e); r.state = x.state; log.push(...x.commands); } return r; },
    wait(s: number, talking = false) { for (let i = 0; i < Math.round(s * 10); i++) r.send({ type: 'tick', dt: 0.1, talking }); return r; },
    said: () => log.flatMap((c) => (c.type === 'say' ? [c.textId] : [])),
  };
  return r;
}
const chased = (flags: Record<string, boolean> = {}): Story4State => ({ ...initialChapter4(), beat: 'chase', flags });
/** Bent van, és a hókotró már elment. */
const alone = () => runner(chased({ plowGone: true })).send({ type: 'compressor', inside: true });

describe('a kopogás értelme (SPEC-4 8.7)', () => {
  it('a falon öt jel van, a specifikáció szövegével, és csak egy a három ütés, szünet, három ütés', () => {
    expect(SIGNAL_IDS).toHaveLength(5);
    for (const id of SIGNAL_IDS) expect(SPEC).toContain(TEXTS4[`signals.${id}`]);
    expect(SPEC).toContain(`„${[TEXTS4['signals.title'], ...SIGNAL_IDS.map((id) => TEXTS4[`signals.${id}`])].join(' · ')}”`);
    expect(SIGNAL_IDS.filter((id) => SIGNALS[id].join() === '3,3')).toEqual([ALIVE]);
    // A felirat és a minta ugyanazt mondja.
    for (const id of SIGNAL_IDS) expect(TEXTS4[`signals.${id}`]!.match(/\d/g)!.map(Number)).toEqual([...SIGNALS[id]]);
  });
  it('a hat koppanás üteme: három, szünet, három, és belefér két ismétlés közé', () => {
    const t = tapTimes(SIGNALS[ALIVE]), gaps = t.slice(1).map((x, i) => x - t[i]!);
    expect(t).toHaveLength(6);
    expect(gaps[2]).toBeGreaterThan(gaps[0]! * 2);
    expect(t.at(-1)).toBeLessThan(S.every - 1);
    expect(rounds(S.knock - 0.1)).toBe(0);
    expect(rounds(S.knock)).toBe(1);
    expect(rounds(S.knock + S.every)).toBe(2);
  });
  it('amíg a hókotró el nem ment, nem indul; utána előbb kimondja, merre ment', () => {
    const r = runner(chased()).send({ type: 'compressor', inside: true });
    expect(r.state.beat).toBe('signal');
    expect(r.wait(60).state.armedSeconds).toBe(0);
    r.send({ type: 'gabor:gone' });
    expect(r.said()).toEqual(['signal.plow']);
    // Csendben várja meg a kopogást.
    expect(r.wait(10, true).state.armedSeconds).toBe(0);
    expect(r.wait(S.hear + 0.2).said()).toEqual(['signal.plow', 'caption.signal', 'signal.hear']);
  });
  it('aki az udvaron nézte végig az elhajtást, ott hallja mindkét mondatot, és bent nem újra', () => {
    const r = runner(chased()).send({ type: 'gabor:gone' });
    expect(r.said()).toEqual(['signal.plow', 'hint.gone']);
    r.send({ type: 'compressor', inside: true }, { type: 'gabor:gone' }).wait(S.hear + 0.2);
    expect(r.said()).toEqual(['signal.plow', 'hint.gone', 'caption.signal', 'signal.hear']);
  });
  it('ha kimegy, a jelenet megáll, és onnan folytatódik', () => {
    const r = alone().wait(6).send({ type: 'compressor', inside: false }).wait(40), at = r.state.armedSeconds;
    expect(at).toBeCloseTo(6, 1);
    expect(hintOf4(r.state)).toBe('hint.gone');
    expect(r.send({ type: 'compressor', inside: true }).wait(1).state.armedSeconds).toBeCloseTo(at + 1, 1);
  });
  it('a táblát egyszer nevezi meg; a rossz jel nem zár ki semmit, a jó után jön a felismerés és a vége', () => {
    const r = alone().send({ type: 'signal:picked', id: ALIVE });
    // Előbb hallania kell.
    expect(r.state.clues).not.toContain('signals');
    r.wait(S.hear + 0.2).send({ type: 'signals:seen' }, { type: 'signals:seen' }, { type: 'signal:picked', id: 'hurt' });
    expect(r.said().slice(-2)).toEqual(['signal.board', 'signal.wrong']);
    r.send({ type: 'signal:picked', id: ALIVE });
    expect(r.state).toMatchObject({ beat: 'signal', armedSeconds: 0 });
    expect(r.state.clues).toContain('signals');
    expect(r.said().at(-1)).toBe('signal.wrong');
    expect(r.wait(S.say + 0.2).said().at(-1)).toBe('clue.signals.say');
    // A mondatok közben is telik.
    expect(r.wait(S.end - S.say, true).said().at(-1)).toBe('signal.end');
    expect(r.wait(S.cut - S.end - 0.6, true).state.beat).toBe('signal');
    expect(r.wait(1, true).state.beat).toBe('end');
    expect(clueLog4(r.state).notes).toContain('clue.signals.note');
  });
  it('aki nem jön rá, annak egy perc múlva Dani megtalálja', () => {
    const r = alone().wait(S.hear + S.limit - 1);
    expect(r.state.clues).not.toContain('signals');
    expect(r.said().filter((id) => id === 'caption.signal').length).toBeGreaterThan(1);
    expect(r.wait(2).state.clues).toContain('signals');
    expect(r.wait(S.cut + 1).state.beat).toBe('end');
  });
  it('a záró jelenet közben mentett állás onnan folytatódik', () => {
    const r = alone().wait(S.hear + 1).send({ type: 'signal:picked', id: ALIVE }).wait(5), again = runner(r.state);
    expect(again.wait(S.cut).state.beat).toBe('end');
    expect(again.said()).toEqual(['signal.end']);
  });
  it('minden mondat megvan, a rejtvény előtti befejezés mentése pedig a jelenettel folytatódik', () => {
    for (const id of ['signal.plow', 'signal.hear', 'signal.board', 'signal.wrong', 'signal.end', 'clue.signals.say', 'clue.signals.note']) expect(TEXTS4[id], id).toBeTruthy();
    const at = { player: { x: 317.4, y: GROUND.level, z: 2, yaw: 0, pitch: 0 }, openDoors: [], savedAt: '2026-12-31T10:00:00Z' }, end: Story4State = { ...initialChapter4(), beat: 'end', beatSeconds: 7, armedSeconds: 5 };
    const read = (story: Story4State) => parseSave(JSON.stringify({ version: 4, chapter: 4, story, ...at }))?.story;
    expect(read(end)).toMatchObject({ beat: 'signal', beatSeconds: 0, armedSeconds: 0 });
    expect(read({ ...end, clues: [...end.clues, 'signals'] })).toMatchObject({ beat: 'end', beatSeconds: 7 });
  });
});
