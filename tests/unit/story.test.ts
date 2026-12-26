import { describe, expect, it } from 'vitest';
import { initialStory, reduceStory, resumeStory } from '../../src/story/StoryMachine';
import { STORY, WINDOW_CALL as C } from '../../src/config';
import type { ClueId, StoryCommand, StoryEvent, StoryState } from '../../src/story/types';

function runner(start: StoryState = initialStory()) {
  const log: StoryCommand[] = [];
  const r = {
    state: start, log,
    send(e: StoryEvent) { const x = reduceStory(r.state, e); r.state = x.state; log.push(...x.commands); return r; },
    wait(s: number) { for (let i = 0; i < s * 10; i++) r.send({ type: 'tick', dt: 0.1 }); return r; },
    find(...ids: ClueId[]) { ids.forEach((id) => r.send({ type: 'clue:found', id })); return r; },
    done(id: string) { return r.send({ type: 'sequence:done', id }); },
    played(id: string) { return log.filter((c) => c.type === 'playSequence' && c.id === id).length; },
  };
  return r;
}
const inHouse = () => runner().done('intro').send({ type: 'zone:enter', zone: 'house' });
const seven: ClueId[] = ['table', 'photo', 'backDoor', 'familyPhoto', 'coat', 'chair', 'thirdPlate'];

describe('döndülés', () => {
  it('3 nyomnál nem indul', () => expect(inHouse().find('table', 'chair', 'coat').wait(60).state.beat).toBe('explore'));
  it('asztal nélkül nem indul', () =>
    expect(inHouse().find('photo', 'chair', 'coat', 'backDoor').wait(60).state.beat).toBe('explore'));
  it('4 nyomnál, 8 mp után indul', () => {
    const r = inHouse().find('table', 'chair', 'coat', 'thirdPlate').wait(7);
    expect(r.state.beat).toBe('explore');
    expect(r.wait(2).state.beat).toBe('rumble');
  });
  it('vizsgálódás közben nem indul, utána 3 mp-et vár', () => {
    const r = inHouse().find('table', 'chair', 'coat', 'thirdPlate').wait(7.5);
    r.send({ type: 'ui:blocking', on: true }).wait(60);
    expect(r.state.beat).toBe('explore');
    r.send({ type: 'ui:blocking', on: false }).wait(2.5);
    expect(r.state.beat).toBe('explore');
    expect(r.wait(1).state.beat).toBe('rumble');
  });
  it('amíg felirat látszik, nem indul, és utána is vár egy lélegzetnyit', () => {
    const r = inHouse().find('table', 'chair', 'coat', 'thirdPlate');
    for (let i = 0; i < 200; i++) r.send({ type: 'tick', dt: 0.1, talking: true });
    expect(r.state.beat).toBe('explore');
    expect(r.wait(STORY.cooldownAfterTalk - 0.3).state.beat).toBe('explore');
    expect(r.wait(0.6).state.beat).toBe('rumble');
  });
});

describe('koppanás', () => {
  it.each(['photo', 'backDoor', 'familyPhoto'] as ClueId[])('%s nélkül nem indul', (missing) => {
    const others = [...seven, 'footprints', 'yardSnow'].filter((c) => c !== missing) as ClueId[];
    expect(inHouse().find(...others).wait(10).done('rumble').wait(900).state.beat).toBe('rumble');
  });
  it('40 mp-en belül nem indul', () => {
    const r = inHouse().find(...seven).wait(8.5).done('rumble').wait(35);
    expect(r.state.beat).toBe('rumble');
    expect(r.wait(6).state.beat).toBe('knock');
  });
  it('4 kötelező nyommal, 5 perc eseménytelenség után mégis elindul', () => {
    const r = inHouse().find('table', 'photo', 'backDoor', 'familyPhoto').wait(9).done('rumble').wait(200);
    expect(r.state.beat).toBe('rumble');
    expect(r.wait(100).state.beat).toBe('knock');
  });
  it('befejezve betöltés után nem ismétlődik, félbehagyva igen', () => {
    const r = inHouse().find(...seven).wait(9).done('rumble').wait(41);
    expect(resumeStory(r.state).commands).toContainEqual({ type: 'playSequence', id: 'knock' });
    r.done('knock');
    const again = resumeStory(JSON.parse(JSON.stringify(r.state)));
    expect(again.commands).toEqual([{ type: 'setRadio', on: false }]);
    expect(runner(again.state).wait(600).played('knock')).toBe(0);
  });
});

describe('az udvaron', () => {
  const out = { type: 'zone:leave', zone: 'house' } as const, back = { type: 'zone:enter', zone: 'house' } as const;
  it('a döndülés megvárja, amíg a játékos bemegy', () => {
    const r = inHouse().find('table', 'chair', 'coat', 'thirdPlate').send(out).wait(60);
    expect(r.state.beat).toBe('explore');
    expect(r.send(back).wait(0.2).state.beat).toBe('rumble');
  });
  it('a koppanás is megvárja', () => {
    const r = inHouse().find(...seven).wait(9).done('rumble').send(out).wait(400);
    expect(r.state.beat).toBe('rumble');
    expect(r.send(back).wait(0.2).state.beat).toBe('knock');
  });
});

const toWindow = (r: ReturnType<typeof runner>) => r.send({ type: 'zone:enter', zone: 'living' }).send({ type: 'zone:enter', zone: 'livingWindow' });
const figure = (r: ReturnType<typeof runner>) => r.log.filter((c) => c.type === 'say' && c.textId === 'window.figure').length;
const cracks = (r: ReturnType<typeof runner>) => r.log.filter((c) => c.type === 'windowCall').length;

describe('az ablak hívása', () => {
  const after = () => inHouse().find(...seven).wait(9).done('rumble').wait(41).done('knock');
  it('a koppanás után megreccsen a jég, és időnként megismétlődik', () => {
    const r = after().wait(1);
    expect(cracks(r)).toBe(0);
    expect(cracks(r.wait(3))).toBe(1);
    expect(cracks(r.wait(C.repeat))).toBe(2);
  });
  it('Dani csak a nappaliból látja az alakot, és egyszer szól', () => {
    const r = after().wait(10);
    expect(figure(r)).toBe(0);
    r.send({ type: 'zone:enter', zone: 'living' }).wait(2);
    expect(figure(r)).toBe(1);
    expect(figure(r.wait(5))).toBe(1);
  });
  it('ha nem megy oda, a mondat is megismétlődik', () => {
    const r = after().wait(10).send({ type: 'zone:enter', zone: 'living' }).wait(C.repeat + 1);
    expect(figure(r)).toBe(2);
  });
  it('az ablaknál a mondat után indul a jelenet, nem előbb', () => {
    const r = toWindow(after().wait(10)).wait(C.look - 0.5);
    expect(r.state.beat).toBe('aftermath');
    expect(r.wait(1).state.beat).toBe('reflection');
  });
  it('vizsgálódás közben nem indul', () => {
    const r = toWindow(after()).send({ type: 'ui:blocking', on: true }).wait(20);
    expect(r.state.beat).toBe('aftermath');
    expect(r.send({ type: 'ui:blocking', on: false }).wait(8).state.beat).toBe('reflection');
  });
});

describe('fejezet', () => {
  it('végigjátszható', () => {
    const r = inHouse().find(...seven).wait(9).done('rumble').wait(41).done('knock');
    expect(r.state.beat).toBe('aftermath');
    toWindow(r).wait(8);
    expect(r.state.beat).toBe('reflection');
    expect(r.done('reflection').state.beat).toBe('end');
    for (const id of ['rumble', 'knock', 'reflection']) expect(r.played(id)).toBe(1);
  });
  it('a záró jelenet akkor is indul, ha a játékos már az ablaknál áll', () => {
    const r = toWindow(inHouse().find(...seven)).wait(9).done('rumble').wait(41).done('knock');
    expect(r.state.beat).toBe('aftermath');
    expect(r.wait(8).state.beat).toBe('reflection');
    expect(figure(r)).toBe(1);
  });
  it('ugyanaz a nyom csak egyszer számít', () => expect(inHouse().find('coat', 'coat').state.clues).toEqual(['coat']));
  it('a súgó 90, 180 és 300 mp-nél egyszer-egyszer szól', () => {
    const r = inHouse().wait(320);
    expect(r.log.filter((c) => c.type === 'say')).toEqual([{ type: 'say', textId: 'hint.table' }]);
    expect(r.log.filter((c) => c.type === 'hintSound')).toHaveLength(1);
    expect(r.log.filter((c) => c.type === 'hintNotebook')).toHaveLength(1);
  });
});
