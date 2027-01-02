import { describe, expect, it } from 'vitest';
import SPEC from '../../docs/SPEC-5.md?raw';
import { isSpoken, mumble } from '../../src/audio/mumble';
import { CHAPTER5 as C, MUMBLE, SPEAKERS, SUBTITLE } from '../../src/config';
import { parseSave } from '../../src/core/Save';
import { initialChapter4 } from '../../src/story/chapter4/machine';
import { offered } from '../../src/story/chapter2/dialogues';
import { ANNA_COUGH, ANNA_HELLO, ANNA_TALK, annaCut, annaKnown } from '../../src/story/chapter5/dialogue';
import { clueLog5, hintOf5 } from '../../src/story/chapter5/clues';
import { initialChapter5, reduceChapter5, resumeChapter5 } from '../../src/story/chapter5/machine';
import { TEXTS5 } from '../../src/story/chapter5/texts.hu';
import type { Story5Command, Story5Event, Story5State } from '../../src/story/chapter5/types';

function runner(from: Story5State = initialChapter5()) {
  const first = resumeChapter5(from), log: Story5Command[] = [...first.commands];
  const r = {
    state: first.state, log,
    send(...events: Story5Event[]) { for (const e of events) { const x = reduceChapter5(r.state, e); r.state = x.state; log.push(...x.commands); } return r; },
    wait(s: number, talking = false) { for (let i = 0; i < s * 10; i++) r.send({ type: 'tick', dt: 0.1, talking }); return r; },
    said: () => log.flatMap((c) => (c.type === 'say' ? [c.textId] : [])),
    saves: () => log.filter((c) => c.type === 'save').length,
  };
  return r;
}
const E = { house: { type: 'house:entered' }, up: { type: 'attic:entered' }, left: { type: 'attic:left' }, shut: { type: 'cellar:shut' }, gone: { type: 'gabor:left' }, truth: { type: 'anna:answered', answer: 'truth' }, lie: { type: 'anna:answered', answer: 'lie' }, done: { type: 'call:ended' }, diary: { type: 'thing:rescued', id: 'diary' }, envelope: { type: 'thing:rescued', id: 'envelope' }, album: { type: 'thing:rescued', id: 'album' }, lost: { type: 'attic:lost' } } as const satisfies Record<string, Story5Event>;

describe('5. fejezet: a váz', () => {
  it('a 4. fejezet nyomaival indul, a menüből a kötelezőkkel; a szalag és a felfogása megmarad', () => {
    const before = { ...initialChapter4(), clues: ['table', 'signals'] as ('table' | 'signals')[], asked: ['m.when'], heard: ['1741'] as '1741'[], flags: { 'theory.open': true, helped: true, free: true }, playSeconds: 3600 };
    expect(initialChapter5(before)).toMatchObject({ chapter: 5, beat: 'arrive', clues: ['table', 'signals'], asked: ['m.when'], heard: ['1741'], playSeconds: 3600 });
    expect(initialChapter5(before).flags).toEqual({ 'theory.open': true, helped: true });
    expect(initialChapter5().clues).toEqual(expect.arrayContaining(['papers', 'diary', 'glasses', 'keyHook', 'signals']));
    expect(new Set(initialChapter5().clues).size).toBe(initialChapter5().clues.length);
  });
  it('az utcán Gábor indulása után szólal meg; betöltés után nem újra', () => {
    const r = runner().wait(C.lines.glow + 1).send(E.gone, E.gone, { type: 'street:seen' }, { type: 'street:seen' });
    expect(r.said()).toEqual(['arrive.glow', 'arrive.after', 'arrive.why', 'arrive.street']);
    expect(runner(r.state).wait(20).send(E.gone, { type: 'street:seen' }).said()).toEqual([]);
  });
  it('aki Gábor indulása előtt bement, annak odabent már nem jut eszébe a napló', () => {
    expect(runner().send(E.house, E.gone, { type: 'street:seen' }).said()).toEqual(['hall.smoke']);
  });
  it('a lépések sorban jönnek, és a lefelé vezető úton nincs mentés', () => {
    const r = runner().send(E.house);
    expect(r.state.beat).toBe('hall');
    expect(r.send(E.up).state.beat).toBe('hall');
    expect(r.send(E.truth, E.done, E.up).state.beat).toBe('attic');
    expect(r.send(E.left).state.beat).toBe('attic');
    r.send(E.diary, E.lost);
    const before = r.saves();
    expect(r.send(E.left).state.beat).toBe('down');
    expect(r.wait(C.down.cellar - 0.5).saves()).toBe(before);
    expect(r.wait(1).state.beat).toBe('cellar');
    expect(r.saves()).toBe(before + 1);
    expect(r.send(E.shut).state.beat).toBe('end');
    expect(r.said()).toEqual(['hall.smoke', 'attic.go', 'attic.see', 'take.diary', 'attic.lost', 'down.door', 'cellar.end']);
  });
  it('a sorrend nem kerülhető meg, és Dani megmondja, miért', () => {
    expect(runner().send(E.up, E.left, E.shut).state.beat).toBe('arrive');
    const r = runner().send(E.house, { type: 'cellar:tried' }, E.shut, E.left, { type: 'back:tried' });
    expect(r.state.beat).toBe('hall');
    expect(r.said()).toEqual(['hall.smoke', 'cellar.notYet', 'backDoor.fire']);
  });
  it('a döntés végleges, rögtön ment, a naplóban olvasható, és csak utána nyílik meg a padlás', () => {
    for (const [event, other, id] of [[E.truth, E.lie, 'truth'], [E.lie, E.truth, 'lie']] as const) {
      const r = runner().send(E.house, { type: 'phone:rang' }, { type: 'phone:rang' }), before = r.saves();
      expect(r.said()).toEqual(['hall.smoke', 'hall.ring']);
      expect(hintOf5(r.state)).toBe('hint.annaPhone');
      expect(r.send(event).saves()).toBe(before + 1);
      expect(r.send(other).state.anna).toBe(id);
      expect(hintOf5(r.state)).toBe('hint.atticFire');
      expect(clueLog5(r.state).notes).toContain(`clue.annaCall.${id}`);
      const again = runner(r.state).send(other, { type: 'phone:rang' }, E.done, E.done);
      expect(again.state.anna).toBe(id);
      expect(again.said()).toEqual(['attic.go']);
    }
    expect(runner().send(E.truth).state.anna).toBeUndefined();
  });
  it('mindkét válasz és mindhárom tárgy minden párosításban végigvihető, és a döntés a naplóban olvasható', () => {
    for (const anna of [E.truth, E.lie]) for (const thing of [E.diary, E.envelope, E.album]) {
      const r = runner().send(E.house, anna, E.done, E.up);
      expect(r.said().at(-1)).toBe('attic.see');
      const before = r.saves(), { rescued } = r.send(thing).state;
      expect(rescued).toBe(thing.id);
      expect(r.saves()).toBe(before + 1);
      expect(r.said().at(-1)).toBe(`take.${thing.id}`);
      expect(clueLog5(r.state).notes).toContain(`clue.rescued.${thing.id}`);
      expect(r.send(E.lost, E.lost).said().filter((id) => id === 'attic.lost')).toHaveLength(1);
      r.send(E.left).wait(C.down.cellar + 1).send(E.shut);
      expect(r.state).toMatchObject({ beat: 'end', anna: anna.answer, rescued: thing.id });
    }
  });
  it('egyetlen tárgy menthető ki, és amíg nem választott, nem megy le', () => {
    const r = runner().send(E.house, E.diary);
    expect(r.state.rescued).toBeUndefined();
    r.send(E.truth, E.up, { type: 'down:tried' }, E.left);
    expect(r.state.beat).toBe('attic');
    expect(r.said().at(-1)).toBe('hint.rescue');
    expect(hintOf5(r.state)).toBe('hint.rescue');
    r.send(E.envelope, E.diary, E.album);
    expect(r.state.rescued).toBe('envelope');
    expect(r.state.clues.filter((c) => c === 'rescued')).toHaveLength(1);
    expect(hintOf5(r.state)).toBe('hint.cellarFire');
    expect(runner(r.state).send(E.album).state.rescued).toBe('envelope');
  });
  it('mindhárom tárgyról egyszer beszél, a választás után már nem', () => {
    const look = (id: 'diary' | 'envelope' | 'album') => ({ type: 'thing:looked', id }) as const;
    const r = runner().send(E.house, look('diary'), E.truth, E.up, look('album'), look('album'), look('diary'), E.diary, look('envelope'));
    expect(r.said()).toEqual(['hall.smoke', 'attic.see', 'look.album', 'look.diary', 'take.diary']);
  });
  it('a választható kérdés csak a kislány képével kínálható, és a félbehagyott hívásban újra feltehető', () => {
    const r = runner().send(E.house), ids = (s: Story5State) => { const k = annaKnown(s); return offered(ANNA_TALK, k.clues, k.asked).map((q) => q.id); };
    expect(ids({ ...r.state, clues: r.state.clues.filter((c) => c !== 'girlPhoto') })).toEqual(['a.truth', 'a.lie']);
    const found = { ...r.state, clues: [...new Set([...r.state.clues, 'girlPhoto' as const])] };
    expect(ids(found)).toEqual(['a.home', 'a.truth', 'a.lie']);
    const asked = runner(found).send({ type: 'question:answered', id: 'a.home' }).state;
    expect(ids(asked)).toEqual(['a.truth', 'a.lie']);
    expect(ids(runner(asked).state)).toEqual(['a.home', 'a.truth', 'a.lie']);
  });
  it('Anna minden mondata a felirata ideje alatt elhangzik', () => {
    const lines = [...ANNA_HELLO, ...ANNA_COUGH, ...ANNA_TALK.flatMap((q) => [{ who: 'dani' as const, textId: q.textId }, ...q.answer]), ...annaCut('truth'), ...annaCut('lie')];
    for (const id of Object.keys(TEXTS5).filter((k) => /^(anna|a)\./.test(k))) expect(lines.map((l) => l.textId), id).toContain(id);
    for (const { who, textId } of lines) {
      const text = TEXTS5[textId]!, name = who === 'anna' ? 'Anna: ' : '';
      if (isSpoken(text)) expect(mumble(text, who === 'anna' ? SPEAKERS.anna : SPEAKERS.dani).length / MUMBLE.rate, textId).toBeLessThan(SUBTITLE.baseTime + (name + text).length * SUBTITLE.perCharacter);
    }
  });
  it('a terítéket és a kapu mondatát egyszer, az ájulást minden alkalommal kimondja', () => {
    const r = runner().send(E.house, { type: 'table:seen' }, { type: 'table:seen' }, { type: 'gate:left' }, { type: 'gate:left' }, { type: 'fainted' }, { type: 'fainted' });
    expect(r.said()).toEqual(['hall.smoke', 'hall.table', 'gate.back', 'smoke.faint', 'smoke.faint']);
  });
  it('a vége után már semmi nem változtatja meg', () => {
    const r = runner().send(E.house, E.truth, E.up, E.album, E.left).wait(C.down.cellar + 1).send(E.shut), { length } = r.said();
    expect(r.send(E.house, { type: 'fainted' }, { type: 'clue:found', id: 'studyDoor' }).said()).toHaveLength(length);
  });
  it('elakadásnál a lépés súgója szól, és később a naplóban is ott van', () => {
    const r = runner().wait(C.hintSay + 1);
    expect(r.said()).toContain('hint.home');
    expect(clueLog5(r.state).hint).toBeUndefined();
    expect(clueLog5(r.wait(C.hintNotebook - C.hintSay).state).hint).toBe('hint.home');
    expect(hintOf5(runner().send(E.house, E.lie, E.up, E.album, E.left).wait(C.down.cellar + 1).state)).toBe('hint.cellarFire');
  });
  it('a nyom bekerül a naplóba, az előző fejezetek jegyzetei mellé', () => {
    const r = runner().send(E.house, { type: 'clue:found', id: 'studyDoor' }, { type: 'clue:found', id: 'studyDoor' });
    expect(r.said().filter((id) => id === 'clue.studyDoor.say')).toHaveLength(1);
    expect(clueLog5(r.state).notes).toEqual(expect.arrayContaining(['clue.signals.note', 'clue.studyDoor.note']));
  });
});

describe('5. fejezet: szövegek és mentés', () => {
  it('minden szöveg szó szerint a specifikációé', () => {
    const rows = new Map(SPEC.split(/\r?\n/).flatMap((l) => { const m = /^\| `([\w.]+)`[^|]* \| (?:(?:Anna|Gábor|Dani|–)(?: \*\([^|]*\)\*)? \| )?(.*?) \|$/.exec(l); return m ? [[m[1]!, m[2]!.replaceAll('<br>', '\n')] as const] : []; }));
    for (const [id, text] of Object.entries(TEXTS5)) if (id !== 'menu.chapter5' && id !== 'speaker.anna') expect(rows.get(id), id).toBe(text);
  });
  it('minden elhangzó mondat megvan', () => {
    const r = runner().wait(C.hintSay + 1).send(E.gone, { type: 'street:seen' }, { type: 'clue:found', id: 'fuelCan' }, E.house, { type: 'phone:rang' }, { type: 'table:seen' }, { type: 'gate:left' }, { type: 'back:tried' }, { type: 'cellar:tried' }, { type: 'fainted' }, { type: 'clue:found', id: 'studyDoor' }).wait(C.hintSay + 1).send(E.truth, E.done, E.up, { type: 'thing:looked', id: 'diary' }, { type: 'thing:looked', id: 'envelope' }, { type: 'thing:looked', id: 'album' }, { type: 'down:tried' }).wait(C.hintSay + 1).send(E.envelope, E.lost, E.left).wait(C.hintSay + 20).send(E.shut);
    for (const id of r.said()) expect(TEXTS5[id], id).toBeTruthy();
  });
  it('a mentése betöltődik, a döntésekkel együtt; a hibás nem', () => {
    const at = { player: { x: 6, y: 0, z: 7, yaw: 0, pitch: 0 }, openDoors: ['front'], savedAt: '2027-01-02T22:30:00Z' }, story = { ...runner().send(E.house).state, anna: 'lie', rescued: 'album' };
    const load = (s: object) => parseSave(JSON.stringify({ version: 5, chapter: 5, story: s, ...at }));
    expect(load(story)).toMatchObject({ chapter: 5, story: { beat: 'hall', anna: 'lie', rescued: 'album' } });
    expect(load({ ...story, anna: undefined, rescued: undefined })).toMatchObject({ chapter: 5 });
    for (const bad of [{ anna: 'maybe' }, { rescued: 'photo' }, { beat: 'road' }, { heard: 'A' }]) expect(load({ ...story, ...bad }), JSON.stringify(bad)).toBeNull();
    expect(parseSave(JSON.stringify({ version: 5, chapter: 5, story: initialChapter4(), ...at }))).toBeNull();
  });
  it('a befejezett 4. fejezet mentése megmarad, hogy onnan az 5. induljon', () => {
    const at = { player: { x: 318, y: 0, z: 2, yaw: 0, pitch: 0 }, openDoors: [], savedAt: '2027-01-02T22:30:00Z' }, from = initialChapter4();
    expect(parseSave(JSON.stringify({ version: 4, chapter: 4, story: { ...from, beat: 'end', clues: [...from.clues, 'signals'] }, ...at }))).toMatchObject({ chapter: 4, story: { beat: 'end' } });
  });
});
