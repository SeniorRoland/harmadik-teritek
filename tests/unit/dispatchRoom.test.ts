import { describe, expect, it } from 'vitest';
import { CHAPTER4 as C } from '../../src/config';
import { parseSave } from '../../src/core/Save';
import { clueLog4, hintOf4, REQUIRED_LAMPS } from '../../src/story/chapter4/clues';
import { initialChapter4, reduceChapter4, resumeChapter4 } from '../../src/story/chapter4/machine';
import { judgeChamber } from '../../src/story/chapter4/puzzles/mineMap';
import { loadOf, POWER_LIMIT, SWITCH_IDS, SWITCHES, type Switches, turn } from '../../src/story/chapter4/puzzles/power';
import { counterAt, listen, LOG_ROWS, REQUIRED_PARTS, TAPE_PARTS, type TapePartId } from '../../src/story/chapter4/puzzles/tape';
import { TEXTS4 } from '../../src/story/chapter4/texts.hu';
import type { Story4Command, Story4Event, Story4State } from '../../src/story/chapter4/types';

const upstairs = (): Story4State => { const s = initialChapter4(); return { ...s, beat: 'dispatch', clues: [...s.clues, ...REQUIRED_LAMPS] }; };
function runner(from: Story4State = upstairs()) {
  const first = resumeChapter4(from), log: Story4Command[] = [...first.commands];
  const r = {
    state: first.state, log,
    send(...events: Story4Event[]) { for (const e of events) { const x = reduceChapter4(r.state, e); r.state = x.state; log.push(...x.commands); } return r; },
    wait(s: number, talking = false) { for (let i = 0; i < Math.round(s * 10); i++) r.send({ type: 'tick', dt: 0.1, talking }); return r; },
    said: () => log.flatMap((c) => (c.type === 'say' ? [c.textId] : [])),
  };
  return r;
}
const flip = (id: (typeof SWITCH_IDS)[number]): Story4Event => ({ type: 'switch:turned', id });
const heard = (id: TapePartId): Story4Event => ({ type: 'tape:heard', id });
const powerOn = [flip('yard'), flip('machines')];
const allHeard = REQUIRED_PARTS.map(heard);
const mark = (id: 'first' | 'second' | 'third'): Story4Event => ({ type: 'chamber:marked', id });
const reload = (story: object) => {
  const save = parseSave(JSON.stringify({ version: 4, chapter: 4, story, player: { x: 293, y: 3.3, z: -13, yaw: 0, pitch: 0 }, openDoors: [], savedAt: '2026-12-29T10:00:00Z' }));
  return runner(save!.story as Story4State);
};

describe('az áram', () => {
  const all = Array.from({ length: 64 }, (_, n) => Object.fromEntries(SWITCH_IDS.map((id, i) => [id, (n >> i & 1) === 1])) as Switches);
  it('a tizenhat amper a specifikáció szerint oszlik el, és a folyosó lekapcsolva indul', () => {
    expect(SWITCH_IDS.map((id) => SWITCHES[id].amps)).toEqual([8, 5, 3, 6, 10, 2]);
    expect(SWITCH_IDS.filter((id) => SWITCHES[id].on)).toEqual(['yard', 'heating']);
    expect(POWER_LIMIT).toBe(16);
  });
  it('a 64 állásból pontosan azok érhetők el, amelyek beleférnek, és az emelet sötét marad', () => {
    const start = Object.fromEntries(SWITCH_IDS.map((id) => [id, SWITCHES[id].on])) as Switches, key = (s: Switches) => SWITCH_IDS.map((id) => Number(s[id])).join('');
    const seen = new Map([[key(start), start]]), queue = [start];
    while (queue.length) { const s = queue.pop()!; for (const id of SWITCH_IDS) { const { switches } = turn(s, id); if (!seen.has(key(switches))) { seen.set(key(switches), switches); queue.push(switches); } } }
    expect([...seen.keys()].sort()).toEqual(all.filter((s) => loadOf(s) <= 16 && !s.upper).map(key).sort());
    const good = [...seen.values()].filter((s) => s.machines);
    expect(good.map(key).sort()).toEqual(all.filter((s) => s.machines && !s.upper && loadOf(s) <= 16).map(key).sort());
    expect(good.length).toBeGreaterThan(2);
    expect(good.every((s) => !s.yard)).toBe(true);
  });
  it('túlterheléskor minden marad, ahogy volt; az emeleti lámpát Dani lekapcsolja', () => {
    const r = runner(), before = r.state.switches;
    r.send(flip('machines'));
    expect(r.state.switches).toEqual(before);
    expect(r.said().at(-1)).toBe('power.trip');
    r.send(flip('upper'));
    expect(r.state.switches).toEqual(before);
    expect(r.said().at(-1)).toBe('power.window');
    expect(r.state.puzzles.power.wrong).toBe(2);
    r.send(...powerOn);
    expect(r.state.switches).toMatchObject({ yard: false, machines: true });
    expect(r.said().filter((id) => id === 'power.done')).toHaveLength(1);
    expect(r.send(flip('machines'), flip('machines')).said().filter((id) => id === 'power.done')).toHaveLength(1);
  });
  it('a szalag után a táblához már nem nyúl; a szivattyúknál elmondja, hogy azok nincsenek rajta', () => {
    const r = runner().send(...powerOn, ...allHeard, { type: 'tape:recorded' }), before = r.state.switches;
    expect(r.send(flip('yard')).state.switches).toEqual(before);
    r.state = { ...r.state, beat: 'pumps' };
    expect(r.send(flip('machines')).state.switches).toEqual(before);
    expect(r.said().at(-1)).toBe('power.pumps');
  });
});

describe('a szalag', () => {
  it('a számláló percenként egyet lép; a naplóban csak kettőnél van ott', () => {
    expect(TAPE_PARTS.map((p) => [p.id, p.at])).toEqual([['1741', 341], ['1852', 412], ['1910', 430], ['2132', 572]]);
    for (const p of TAPE_PARTS) expect(p.at).toBe(counterAt(p.time));
    expect(LOG_ROWS.map((r) => r.time)).toEqual(['17:00', '17:41', '18:52', '19:10', '21:32']);
    expect(LOG_ROWS.map((r) => r.counter)).toEqual([300, 341, undefined, undefined, undefined]);
    expect(LOG_ROWS.filter((r) => r.stain).map((r) => r.time)).toEqual(['18:52']);
    expect(REQUIRED_PARTS).toEqual(['1852', '1910', '2132']);
  });
  it('csak a jó helyen szól beszéd, a közelében foszlány, máshol zúgás', () => {
    const { from, to, snap, near } = C.tape;
    for (let at = from; at <= to; at++) {
      const gap = Math.min(...TAPE_PARTS.map((p) => Math.abs(p.at - at))), got = listen(at);
      expect(got.part !== undefined, String(at)).toBe(gap <= snap);
      expect(got.near, String(at)).toBe(gap <= near);
    }
    // A két hívás közt is van olyan hely, ahol nem dől el véletlenül, melyik szól.
    expect(listen(421).part).toBeUndefined();
    expect(listen(414).part).toBe('1852');
    expect(listen(427).part).toBe('1910');
  });
  it('bármilyen sorrendben meghallgatható, és a felvételhez mindhárom kötelező rész kell', () => {
    const orders = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]];
    for (const order of orders) {
      const r = runner().send(...powerOn);
      for (const i of order) { r.send({ type: 'tape:recorded' }); expect(r.state.clues).not.toContain('tape'); r.send(heard(REQUIRED_PARTS[i]!)); }
      expect(r.said().filter((id) => id.startsWith('tape.after')).sort()).toEqual(['tape.after1852', 'tape.after1910', 'tape.after2132']);
      expect(r.send({ type: 'tape:recorded' }).state.clues).toContain('tape');
    }
  });
  it('a robbanás része nem kötelező, és nincs hozzá gondolat; az ismétlés nem szól újra', () => {
    const r = runner().send(...powerOn, heard('1741'), heard('1852'), heard('1852'));
    expect(r.said().filter((id) => id.startsWith('tape.'))).toEqual(['tape.after1852']);
    expect(r.state.heard).toEqual(['1741', '1852']);
  });
  it('áram nélkül csak megtalálja a gépet, és eszébe jut a tábla; a számlálót akkor számolja ki, ha a naplót is olvasta', () => {
    const r = runner().send({ type: 'recorder:used' });
    expect(r.said()).toEqual(['dispatch.reel', 'power.look']);
    r.send(...powerOn, { type: 'recorder:used' });
    expect(r.said()).not.toContain('dispatch.counter');
    r.send({ type: 'book:opened', id: 'eventLog' }, { type: 'recorder:used' }, { type: 'recorder:used' });
    expect(r.said().filter((id) => id.startsWith('dispatch.'))).toEqual(['dispatch.reel', 'dispatch.log', 'dispatch.counter']);
    expect(clueLog4(r.state).notes).toContain('dispatch.counter');
  });
  it('a zúgás rossz válasznak számít, és semmit nem zár ki', () => {
    const r = runner().send(...powerOn, { type: 'recorder:used' }, { type: 'tape:noise' }, { type: 'tape:noise' });
    expect(r.said().filter((id) => id === 'tape.noise')).toHaveLength(2);
    expect(r.state.puzzles.tape.wrong).toBe(2);
    expect(r.send(...allHeard, { type: 'tape:recorded' }).state.clues).toContain('tape');
  });
  it('ami elhangzott, a naplóban visszaolvasható', () => {
    const r = runner().send(...powerOn, heard('1910'), heard('1741'));
    expect(clueLog4(r.state).said!.slice(-2)).toEqual([
      { ask: 'tape.1741.1', reply: [] }, { ask: 'tape.1910.1', reply: ['tape.1910.2', 'tape.1910.3', 'tape.1910.4'] },
    ]);
  });
});

describe('a térkép és a következtetés', () => {
  it('csak a harmadik kamra jó, a másik kettőről Dani megmondja, miért nem', () => {
    expect((['first', 'second', 'third'] as const).map(judgeChamber)).toEqual([false, false, true]);
    const r = runner().send({ type: 'book:opened', id: 'mineMap' }, mark('first'), mark('second'), mark('third'), mark('first'));
    expect(r.said()).toEqual(['mineMap.look', 'mineMap.first', 'mineMap.second', 'clue.mineMap.say']);
    expect(r.state.clues).toContain('mineMap');
  });
  it('a következtetés a szalag után választható, egyszer, és megmarad', () => {
    const r = runner().send({ type: 'theory', id: 'knew' });
    expect(r.said()).toEqual([]);
    r.send(...powerOn, ...allHeard, { type: 'tape:recorded' }, { type: 'theory', id: 'tricked' }, { type: 'theory', id: 'open' });
    expect(r.said().at(-1)).toBe('theory.tricked.after');
    expect(reload(r.state).state.flags).toMatchObject({ 'theory.tricked': true });
    expect(r.state.flags['theory.open']).toBeUndefined();
  });
});

describe('a szivattyúk', () => {
  const steps: readonly Story4Event[][] = [[...powerOn, ...allHeard, { type: 'tape:recorded' }], [{ type: 'theory', id: 'open' }], [mark('third')]];
  it('csak a szalag, a térkép és a következtetés után indulnak', () => {
    for (let skip = 0; skip < 3; skip++) {
      const r = runner();
      steps.forEach((s, i) => { if (i !== skip) r.send(...s); });
      expect(r.wait(30).state.beat, String(skip)).toBe('dispatch');
    }
    const r = runner().send(...steps.flat());
    expect(r.wait(C.pumps.grace - 0.5).state.beat).toBe('dispatch');
    expect(r.wait(1).state.beat).toBe('pumps');
  });
  it('beszéd vagy magnózás közben nem indulnak, és a türelmi idő utána elölről telik', () => {
    const r = runner().send(...steps.flat()).wait(20, true);
    expect(r.state.beat).toBe('dispatch');
    r.wait(2).send({ type: 'ui:blocking', on: true }).wait(20);
    expect(r.state.beat).toBe('dispatch');
    r.send({ type: 'ui:blocking', on: false }).wait(C.pumps.grace - 0.5);
    expect(r.state.beat).toBe('dispatch');
    expect(r.wait(1).state.beat).toBe('pumps');
  });
  it('a jelenet mondatai sorban jönnek, és a konténerbe csak utána lehet belépni; ott egyelőre véget ér a fejezet', () => {
    const r = runner().send({ type: 'container:tried' }, { type: 'office:entered' }, ...steps.flat()).wait(C.pumps.grace + 0.5), from = r.said().length;
    expect(r.said()).toContain('office.notYet');
    r.wait(C.pumps.go - 1).send({ type: 'office:entered' });
    expect(r.state.beat).toBe('pumps');
    r.wait(2);
    expect(r.said().slice(from)).toEqual(['caption.pumps', 'pumps.start', 'caption.signal', 'pumps.go']);
    expect(hintOf4(r.state)).toBe('hint.office');
    expect(r.send({ type: 'pumps:tried' }).said().at(-1)).toBe('pumps.door');
    expect(r.send({ type: 'office:entered' }).state.beat).toBe('office');
    expect(r.wait(C.officeStay + 0.5).state.beat).toBe('end');
  });
});

describe('segítség, mentés, szövegek', () => {
  const helps = (r: ReturnType<typeof runner>) => r.said().filter((id) => id.startsWith('hint.'));
  it('mindhárom rejtvénynél sorban jön a két segítség', () => {
    const start = { power: [flip('upper')], tape: [...powerOn, { type: 'recorder:used' }], mineMap: [{ type: 'book:opened', id: 'mineMap' }] } as const satisfies Record<string, readonly Story4Event[]>;
    for (const [id, events] of Object.entries(start)) {
      const r = runner().send(...events).wait(C.help.first + 1);
      expect(helps(r), id).toEqual([`hint.${id}`]);
      expect(helps(r.wait(C.help.second + 1)), id).toEqual([`hint.${id}`, `hint.${id}2`]);
      expect(clueLog4(r.state).hint, id).toBe(`hint.${id}2`);
    }
    expect(helps(runner().wait(C.help.first + 1))).toEqual(['hint.power']);
  });
  it('a segítség nem mondja ki a megoldást', () => {
    for (const id of ['tape', 'tape2']) expect(TEXTS4[`hint.${id}`]).not.toMatch(/412|430|572/);
    for (const id of ['mineMap', 'mineMap2']) expect(TEXTS4[`hint.${id}`]).not.toMatch(/hármas|harmadik|III/);
  });
  it('a kapcsolók, a számláló és a meghallgatott részek mentés után is megmaradnak; a régi és a sérült mentés az elejéről indul', () => {
    const r = reload(runner().send(...powerOn, heard('1910'), { type: 'recorder:left', at: 433 }).state);
    expect(r.state).toMatchObject({ switches: { yard: false, machines: true }, heard: ['1910'], counter: 433 });
    const { switches: _, heard: __, counter: ___, ...old } = upstairs(), fresh = initialChapter4();
    expect(reload(old).state).toMatchObject({ switches: fresh.switches, heard: [], counter: fresh.counter });
    expect(reload({ ...old, switches: { yard: 3, upper: true, machines: true }, heard: ['x', '1852'], counter: 'a' }).state).toMatchObject({ switches: fresh.switches, heard: ['1852'], counter: fresh.counter });
  });
  it('minden elhangzó mondat megvan', () => {
    const ids = [...TAPE_PARTS.flatMap((p) => [...p.lines.map((l) => l.textId), ...(p.required ? [`tape.after${p.id}`] : [])]), 'theory.ask', ...['knew', 'tricked', 'open'].flatMap((t) => [`theory.${t}`, `theory.${t}.after`]),
      ...['look', 'trip', 'window', 'done', 'pumps'].map((x) => `power.${x}`), ...['shelf', 'log', 'reel', 'counter', 'wait'].map((x) => `dispatch.${x}`), 'tape.noise', 'clue.tape.note', 'clue.mineMap.note', 'pumps.start', 'pumps.go', 'pumps.door', 'office.notYet',
      ...['power', 'power2', 'tape', 'tape2', 'mineMap', 'mineMap2', 'office'].map((x) => `hint.${x}`), 'action.rewind', 'action.switch', 'action.record', 'keys.wind', 'keys.play', 'speaker.dispatcher', 'speaker.otto', 'speaker.antal'];
    for (const id of ids) expect(TEXTS4[id], id).toBeTruthy();
  });
});
