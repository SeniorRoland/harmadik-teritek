import { describe, expect, it, vi } from 'vitest';
import { CHAPTER2, CONVERSATION } from '../../src/config';
import { Conversation } from '../../src/interact/Conversation';
import { rayToFigure } from '../../src/interact/Interactor';
import { Speech } from '../../src/sequences/Speech';
import { DIALOGUES } from '../../src/story/chapter2/dialogues';
import { TEXTS2 } from '../../src/story/chapter2/texts.hu';
import { partsOf, readingTime, SubtitleQueue } from '../../src/ui/SubtitleQueue';
import type { Choice } from '../../src/ui/Choices';
import { createWalk, doorInWay } from '../../src/world/characters/walk';

function stage() {
  const said: string[] = [], out = { busy: false, sayText(t: string) { said.push(t); out.busy = true; }, sayLine(l: { who: string; name: string; text: string }) { said.push(`${l.name}: ${l.text}`); out.busy = true; }, skip() { out.busy = false; } };
  return { said, out, speech: new Speech(out) };
}

describe('mondatok egymás után', () => {
  it('a következő csak az előző felirat és a szünet után szól', () => {
    const { said, out, speech } = stage();
    speech.play([{ who: 'dani', textId: 'm.go' }, { who: 'man', textId: 'marci.bell', pause: 1 }]);
    speech.update(0.1);
    expect(said).toEqual([TEXTS2['m.go']]);
    speech.update(5);
    expect(said).toHaveLength(1);
    out.busy = false;
    speech.update(0.5);
    expect(said).toHaveLength(1);
    speech.update(0.6);
    expect(said[1]).toBe(`${TEXTS2['speaker.man']}: ${TEXTS2['marci.bell']}`);
    out.busy = false;
    expect(speech.busy).toBe(false);
  });
});

describe('több részes szöveg', () => {
  it('részenként jelenik meg; az eldobás a mostanit végigvárja', () => {
    const q = new SubtitleQueue(), parts = partsOf('Első mondat.\nMásodik mondat.');
    parts.forEach((p) => q.push(p));
    expect(q.current).toBe('Első mondat.');
    q.update(readingTime('Első mondat.') + 0.01);
    expect(q.current).toBe('Második mondat.');
    q.push('Régi.'); q.drop(); q.push('Új.');
    expect(q.current).toBe('Második mondat.');
    q.skip();
    expect(q.current).toBe('Új.');
  });
});

describe('beszélgetés', () => {
  function talk() {
    const s = stage(), asked: string[] = [], shown: { list: readonly Choice[]; at: number } = { list: [], at: 0 }, closed = vi.fn();
    const c = new Conversation(s.speech, { known: () => ({ clues: [], asked }), answered: (id) => asked.push(id), show: (list, at) => { shown.list = list; shown.at = at; }, closed });
    const finish = () => { for (let i = 0; i < 30; i++) { s.speech.update(1); c.update(); s.speech.skip(); c.update(); } };
    c.open(DIALOGUES.marci);
    return { ...s, asked, shown, closed, c, finish };
  }

  it('számmal kérdez, és a kérdés csak a válasz végén számít megválaszoltnak', () => {
    const { c, shown, asked, said, speech, finish } = talk(), first = shown.list[0]!.text;
    c.press('Digit1');
    speech.update(0.1);
    c.update();
    expect(said).toEqual([first]);
    expect(shown.list).toEqual([]);
    expect(asked).toEqual([]);
    finish();
    expect(asked).toHaveLength(1);
    expect(shown.list.map((q) => q.text)).not.toContain(first);
  });

  it('a görgő és az E is választ, a lista végén megáll', () => {
    const { c, shown } = talk();
    c.wheel(CONVERSATION.wheelStep);
    expect(shown.at).toBe(1);
    for (let i = 0; i < 9; i++) c.wheel(CONVERSATION.wheelStep);
    expect(shown.at).toBe(shown.list.length - 1);
  });

  it('aki elindul, otthagyja; válasz közben nem', () => {
    const { c, closed, speech } = talk();
    c.press('Digit1');
    speech.update(0.1);
    c.press('KeyW');
    expect(closed).not.toHaveBeenCalled();
    const other = talk();
    other.c.press('KeyW');
    expect(other.closed).toHaveBeenCalledOnce();
    expect(other.c.active).toBe(false);
  });

  it('a záró mondat lezárja a beszélgetést', () => {
    const { c, shown, asked, closed, finish } = talk();
    c.press(`Digit${shown.list.length}`);
    finish();
    expect(asked).toEqual(['m.go']);
    expect(closed).toHaveBeenCalledOnce();
  });
});

describe('a szereplő megszólítása', () => {
  it('a sugár az alakot találja, mellette és fölötte elmegy', () => {
    const from = { x: 0, y: 1.6, z: 2 }, at = { x: 0, z: 0 };
    expect(rayToFigure(from, { x: 0, y: 0, z: -1 }, at, 0)).toBeCloseTo(2 - CHAPTER2.figure.radius);
    expect(rayToFigure(from, { x: 0, y: 0, z: 1 }, at, 0)).toBe(Infinity);
    expect(rayToFigure({ ...from, x: 1 }, { x: 0, y: 0, z: -1 }, at, 0)).toBe(Infinity);
    expect(rayToFigure(from, { x: 0, y: 0.6, z: -0.8 }, at, 0)).toBe(Infinity);
  });
});

describe('ajtó a szereplő útjában', () => {
  const walk = (z: number, ...path: { x: number; z: number }[]) => Object.assign(createWalk(6, z, Math.PI), { path });
  it('csak akkor, ha közel van és átmegy rajta', () => {
    const door = { x: 6, z: 4 }, inside = { x: 6, z: 2 };
    expect(doorInWay(walk(5, inside), door)).toBe(true);
    expect(doorInWay(walk(8, inside), door)).toBe(false);
    expect(doorInWay(walk(5, { x: 6, z: 4.5 }), door)).toBe(false);
    expect(doorInWay(walk(3, inside), door)).toBe(false);
    expect(doorInWay(walk(5), door)).toBe(false);
    // Aki a fala mentén elsétál előtte, az nem megy át rajta.
    expect(doorInWay(walk(5, inside), { ...door, wall: 'x' })).toBe(true);
    expect(doorInWay(walk(5, inside), { ...door, wall: 'z' })).toBe(false);
  });
});
