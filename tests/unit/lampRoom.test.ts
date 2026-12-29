import { describe, expect, it } from 'vitest';
import { CHAPTER4 as C } from '../../src/config';
import { parseSave } from '../../src/core/Save';
import { clueLog4, hintOf4 } from '../../src/story/chapter4/clues';
import { initialChapter4, reduceChapter4, resumeChapter4 } from '../../src/story/chapter4/machine';
import { GUARD_ROUNDS } from '../../src/story/chapter4/puzzles/guardBook';
import { isForged, LAMP_ROWS } from '../../src/story/chapter4/puzzles/lampBook';
import { judgeTag, TAG_NAMES, TAGS } from '../../src/story/chapter4/puzzles/tagBoard';
import { TEXTS4 } from '../../src/story/chapter4/texts.hu';
import type { Story4Command, Story4Event, Story4State } from '../../src/story/chapter4/types';

function runner(from: Story4State = { ...initialChapter4(), beat: 'lamps' }) {
  const first = resumeChapter4(from), log: Story4Command[] = [...first.commands];
  const r = {
    state: first.state, log,
    send(...events: Story4Event[]) { for (const e of events) { const x = reduceChapter4(r.state, e); r.state = x.state; log.push(...x.commands); } return r; },
    wait(s: number, talking = false) { for (let i = 0; i < Math.round(s * 10); i++) r.send({ type: 'tick', dt: 0.1, talking }); return r; },
    said: () => log.flatMap((c) => (c.type === 'say' ? [c.textId] : [])),
  };
  return r;
}
const forged = LAMP_ROWS.findIndex((_, i) => isForged(i));
const mark = (row: number): Story4Event => ({ type: 'row:marked', row });
const pick = (number: number): Story4Event => ({ type: 'tag:picked', number });
const open: Story4Event = { type: 'book:opened', id: 'lampBook' };
const key: Story4Event = { type: 'clue:found', id: 'keyHook' };

describe('a hamis sor', () => {
  it('nyolc sor van, egy hamis: a 317-es, 22:10-kor visszavéve, és alatta nincs másik', () => {
    expect(LAMP_ROWS).toHaveLength(8);
    expect(LAMP_ROWS.filter((r) => r.forged)).toEqual([expect.objectContaining({ lamp: 317, back: '22:10' })]);
    // „Ezt ugyanaz írta, mint a fölötte lévőt”: a hamis alatt ez nem volna igaz.
    expect(forged).toBe(7);
  });
  it('a többi sorban is van hetes és egyes, hogy legyen mihez hasonlítani; a halottak lámpája nem jött vissza', () => {
    const honest = LAMP_ROWS.filter((r) => !r.forged), all = honest.map((r) => r.lamp + r.out + r.back).join('');
    for (const digit of ['7', '1']) expect(all.split(digit).length - 1).toBeGreaterThan(6);
    expect(honest.some((r) => TAGS.ribbons.includes(r.lamp))).toBe(false);
    expect(LAMP_ROWS.map((r) => r.back)).toEqual(LAMP_ROWS.map((r) => r.back).sort());
  });
  it('a rossz sor nem zár ki semmit, a jó nyomot ad, és utána a könyv már csak olvasható', () => {
    const r = runner().send(open, mark(0), mark(3));
    expect(r.said()).toEqual(['lampBook.look', 'lampBook.wrong', 'lampBook.wrong']);
    r.send(mark(forged));
    expect(r.state.clues).toContain('lampBook');
    expect(r.send(mark(0), open).said().at(-1)).toBe('clue.lampBook.say');
  });
});

describe('a lefestett név', () => {
  it('a 317-es a keresett, a szalagosak halottak, a többi feljött', () => {
    expect([317, 309, 322, 301, 330].map(judgeTag)).toEqual(['found', 'ribbon', 'ribbon', 'present', 'present']);
    expect(TAG_NAMES[TAGS.missing]).toBe('VASS IMRE');
  });
  it('rossz számnál Dani megmondja, miért nem ő az; a jónál kiderül a név, és új kérdés nyílik', () => {
    const r = runner().send({ type: 'board:looked' }, { type: 'photo:aligned' }, pick(305), pick(322), pick(317));
    expect(r.said()).toEqual(['board.look', 'board.photo', 'board.present', 'board.ribbon', 'clue.board.say']);
    expect(clueLog4(r.state).questions).toContain('question.whoImre');
    expect(clueLog4(runner().state).questions).not.toContain('question.whoImre');
    // Újra illesztve már nem vizsgáztat, és az első mondat sem ismétlődik.
    expect(r.send({ type: 'photo:aligned' }, pick(305)).said().at(-1)).toBe('clue.board.say');
  });
});

describe('a segítség két lépcsője', () => {
  const after = (s: number, r = runner().send(open)) => r.wait(s).said().filter((id) => id.startsWith('hint.'));
  it('kilencven másodperc után az első, újabb kilencven után a második, több nincs', () => {
    expect(after(C.help.first - 1)).toEqual([]);
    expect(after(C.help.first + 1)).toEqual(['hint.lampBook']);
    expect(after(C.help.first + C.help.second + 1)).toEqual(['hint.lampBook', 'hint.lampBook2']);
    expect(after(600)).toEqual(['hint.lampBook', 'hint.lampBook2']);
  });
  it('három rossz válasz is meghozza, de csak ha Dani befejezte a mondatát', () => {
    const r = runner().send(open, mark(0), mark(1)).wait(1);
    expect(r.said()).not.toContain('hint.lampBook');
    r.send(mark(2)).wait(3, true);
    expect(r.said()).not.toContain('hint.lampBook');
    expect(r.wait(0.2).said().at(-1)).toBe('hint.lampBook');
  });
  it('nyitott könyv mellett is telik az idő', () => {
    expect(after(C.help.first + 1, runner().send({ type: 'ui:blocking', on: true }, open))).toEqual(['hint.lampBook']);
  });
  it('mindig a legutóbb kézbe vett rejtvényről szól, a megoldottról soha', () => {
    const r = runner().send(open, { type: 'board:looked' }).wait(C.help.first + 1);
    expect(r.said()).toContain('hint.board');
    expect(r.said()).not.toContain('hint.lampBook');
    r.send(pick(317)).wait(C.help.first + C.help.second + 1);
    // A könyvet egyszer már kinyitotta, de a kulcsszekrény van soron.
    expect(r.said()).toContain('hint.keyHook');
    expect(r.said()).not.toContain('hint.board2');
  });
  it('a kulcsszekrény után a következő rejtvényre is felhívja a figyelmet, de a második segítség csak belekezdés után jön', () => {
    const r = runner().send(key).wait(600);
    expect(r.said()).toEqual(['clue.keyHook.say', 'hint.lampBook']);
    expect(r.send(open).wait(1).said().at(-1)).toBe('hint.lampBook2');
  });
  it('az elhangzott segítség a naplóban is ott van; a megoldás nincs kimondva', () => {
    const r = runner().send({ type: 'board:looked' }).wait(C.help.first + 1);
    expect(clueLog4(r.state).hint).toBe('hint.board');
    expect(clueLog4(r.wait(C.help.second + 1).state).hint).toBe('hint.board2');
    for (const id of ['hint.lampBook', 'hint.lampBook2', 'hint.board', 'hint.board2']) expect(TEXTS4[id], id).not.toMatch(/317|Vass|Imre|utolsó/);
  });
});

describe('őrkönyv, emelet, mentés', () => {
  it('az őrkönyv nem kötelező, és a fényképpel a kézírást is felismeri', () => {
    expect(GUARD_ROUNDS.filter((r) => !r.done).map((r) => r.hour)).toEqual(['16:00', '17:00', '18:00', '21:00']);
    const r = runner().send({ type: 'book:opened', id: 'guardBook' }, { type: 'book:opened', id: 'guardBook' });
    expect(clueLog4(r.state).notes).not.toContain('clue.guardBook.photo');
    r.send({ type: 'photo:compared' }, { type: 'photo:compared' });
    expect(r.said()).toEqual(['clue.guardBook.say', 'guardBook.photo']);
    expect(clueLog4(r.state).notes.slice(-2)).toEqual(['clue.guardBook.note', 'clue.guardBook.photo']);
  });
  it('az emelet akkor nyílik meg, ha mindhárom kötelező nyom megvan, bármilyen sorrendben', () => {
    const r = runner().send({ type: 'dispatch:tried' }, pick(317), open, mark(forged), { type: 'dispatch:tried' });
    expect(r.state.beat).toBe('lamps');
    expect(r.said().filter((id) => id === 'dispatch.notYet')).toHaveLength(2);
    r.send(key);
    expect(r.state.beat).toBe('dispatch');
    expect(r.wait(5, true).said()).not.toContain('dispatch.wait');
    expect(r.wait(5).said().filter((id) => id === 'dispatch.wait')).toHaveLength(1);
    expect(r.send({ type: 'dispatch:tried' }).said().at(-1)).toBe('dispatch.wait');
    expect(hintOf4(r.state)).toBeUndefined();
  });
  it('a kész rejtvény és az elhangzott segítség mentés után is megmarad; a régi mentés friss rejtvényekkel folytatódik', () => {
    const at = { player: { x: 288.5, y: 0, z: -12, yaw: 0, pitch: 0 }, openDoors: [], savedAt: '2026-12-29T10:00:00Z' };
    const load = (story: object) => { const save = parseSave(JSON.stringify({ version: 4, chapter: 4, story, ...at })); return runner(save!.story as Story4State); };
    const r = load(runner().send(open, mark(forged), { type: 'board:looked' }).wait(C.help.first + 1).state);
    expect(r.state.clues).toContain('lampBook');
    expect(r.state.puzzles.board).toMatchObject({ begun: true, helped: 1 });
    expect(r.wait(C.help.second + 1).said()).toEqual(['hint.board2']);
    const { puzzles: _, ...old } = initialChapter4();
    expect(load({ ...old, beat: 'lamps' }).state.puzzles).toEqual(initialChapter4().puzzles);
    expect(load({ ...old, puzzles: { board: { seconds: 'x', helped: 7 } } }).state.puzzles.board).toEqual(initialChapter4().puzzles.board);
  });
  it('minden elhangzó mondat megvan, és Marci bácsi másik neve sehol nem köti össze a kettőt', () => {
    for (const id of ['lampBook.look', 'lampBook.wrong', 'clue.lampBook.say', 'clue.lampBook.note', 'board.look', 'board.photo', 'board.ribbon', 'board.present', 'clue.board.say', 'clue.board.note', 'clue.keyHook.say', 'clue.keyHook.note', 'clue.guardBook.say', 'clue.guardBook.note', 'guardBook.photo', 'clue.guardBook.photo', 'dispatch.notYet', 'dispatch.wait', 'question.whoImre', 'action.mark']) expect(TEXTS4[id], id).toBeTruthy();
    for (const text of Object.values(TEXTS4)) expect(/Heged/.test(text) && /Marci/.test(text)).toBe(false);
  });
});
