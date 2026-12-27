import { describe, expect, it } from 'vitest';
import { CHAPTER2, GABOR, GARDEN, HOUSE } from '../../src/config';
import { StoryRunner } from '../../src/core/StoryRunner';
import { ASK, BYE, HELLO } from '../../src/story/chapter2/scenes';
import { DIALOGUES, offered } from '../../src/story/chapter2/dialogues';
import { initialChapter2, reduceChapter2, resumeChapter2 } from '../../src/story/chapter2/machine';
import { TEXTS2 } from '../../src/story/chapter2/texts.hu';
import type { AnyClueId, Beat2Id, Story2Command, Story2Event, Story2State } from '../../src/story/chapter2/types';
import { readingTime } from '../../src/ui/SubtitleQueue';
import { ZoneTracker } from '../../src/world/zones';

function at(beat: Beat2Id, more: Partial<Story2State> = {}, clues: AnyClueId[] = []) {
  const base = initialChapter2(), first = resumeChapter2({ ...base, beat, ...more, clues: [...base.clues, ...clues], flags: { ...base.flags, arrived: true, coat: true, ...more.flags } });
  const log: Story2Command[] = [...first.commands];
  const r = {
    state: first.state, log,
    send(e: Story2Event) { const x = reduceChapter2(r.state, e); r.state = x.state; log.push(...x.commands); return r; },
    wait(s: number, talking = false) { for (let i = 0; i < s * 10; i++) r.send({ type: 'tick', dt: 0.1, talking }); return r; },
    plays: (id: string) => log.filter((c) => c.type === 'playSequence' && c.id === id).length,
    count: (type: Story2Command['type']) => log.filter((c) => c.type === type).length,
  };
  return r;
}
const found = (id: AnyClueId): Story2Event => ({ type: 'clue:found', id });
const enter = (zone: string): Story2Event => ({ type: 'zone:enter', zone });

describe('2. fejezet: a hókotró', () => {
  it('nem jön a fáskamra vagy a kút nélkül', () => {
    expect(at('search').wait(200).state.beat).toBe('search');
    for (const id of ['woodshed', 'well'] as const) expect(at('search').send(found(id)).wait(200).state.beat).toBe('search');
  });
  it('a két hely után húsz másodperccel jön, mérés nélkül is', () => {
    const r = at('search').send(found('woodshed')).wait(60).send(found('well')).wait(GABOR.after - 1);
    expect(r.state.beat).toBe('search');
    r.wait(1.5);
    expect(r.state.beat).toBe('gabor');
    expect(r.plays('visit')).toBe(1);
    expect(r.state.clues).not.toContain('bootPrint');
  });
  it('napló és beszéd közben nem jön', () => {
    const r = at('search', {}, ['woodshed', 'well']).send({ type: 'ui:blocking', on: true }).wait(60);
    expect(r.state.beat).toBe('search');
    r.send({ type: 'ui:blocking', on: false }).wait(GABOR.after + 5, true);
    expect(r.state.beat).toBe('search');
    expect(r.wait(3).state.beat).toBe('gabor');
  });
  it('a súgó csak akkor küldi Gáborhoz vagy Marci bácsihoz, amikor már várnak rá', () => {
    const said = (r: ReturnType<typeof at>, id: string) => r.log.filter((c) => c.type === 'say' && c.textId === id).length;
    for (const [beat, sequence, hint, last] of [['gabor', 'visit', 'hint.gabor', 'g.end'], ['marci', 'arrival', 'hint.marci', 'm.go']] as const) {
      const r = at(beat, { flags: { arrived: false } }).wait(CHAPTER2.hintSay + 30);
      expect(said(r, hint), hint).toBe(0);
      r.send({ type: 'sequence:done', id: sequence }).wait(CHAPTER2.hintSay - 5);
      expect(said(r, hint), hint).toBe(0);
      r.wait(10);
      expect(said(r, hint), hint).toBe(1);
      expect(TEXTS2[hint]).toBeTruthy();
      r.send({ type: 'question:answered', id: last }).wait(CHAPTER2.hintSay + 5);
      expect(said(r, hint), hint).toBe(1);
    }
  });
  it('a lángnál mindkét gondolatnak jut ideje', () => {
    expect(GARDEN.seenFor).toBeGreaterThan(readingTime(TEXTS2['lamp.see']!));
    expect(GARDEN.black - GARDEN.line).toBeGreaterThan(readingTime(TEXTS2['lamp.out']!));
  });
  it('a kabátra is emlékeztet', () => {
    const r = at('search', { flags: { coat: false } }).wait(CHAPTER2.hintSay + 1);
    expect(r.log).toContainEqual({ type: 'say', textId: 'hint.coat' });
    r.send({ type: 'coat:taken' }).wait(CHAPTER2.hintSay + 1);
    expect(r.log).toContainEqual({ type: 'say', textId: 'hint.woodshed' });
  });
  it('minden szakaszból folytatható', () => {
    expect(at('gabor').plays('visit')).toBe(1);
    const inside = at('gabor', { flags: { gaborIn: true } });
    expect(inside.plays('visit') + inside.plays('leave')).toBe(0);
    inside.send({ type: 'question:answered', id: 'g.end' });
    expect(inside.plays('leave')).toBe(1);
    expect(at('gabor', inside.state).plays('leave')).toBe(1);
    expect(inside.send({ type: 'sequence:done', id: 'leave' }).state.beat).toBe('aloneAgain');
  });
  it('bármilyen kérdéssorrend a távozásához vezet', () => {
    const { gabor } = DIALOGUES;
    for (const first of gabor) {
      const r = at('gabor', { flags: { gaborIn: true } }).send({ type: 'question:answered', id: first.id });
      while (!r.state.asked.includes('g.end')) r.send({ type: 'question:answered', id: offered(gabor, r.state.clues, r.state.asked)[0]!.id });
      expect(r.plays('leave')).toBe(1);
    }
  });
});

describe('2. fejezet: a lámpa', () => {
  it('45 másodperc után gyullad meg, ha a játékos láthatja', () => {
    for (const zone of ['living', 'gardenView']) {
      const r = at('aloneAgain').send(enter(zone)).wait(GARDEN.after - 1);
      expect(r.state.beat).toBe('aloneAgain');
      expect(r.log).toContainEqual({ type: 'say', textId: 'alone.again' });
      expect(r.wait(1.5).state.beat).toBe('lamp');
      expect(r.plays('lamp')).toBe(1);
    }
  });
  it('aki máshol jár, azt két perc után az ablak hívja, és utána is indul', () => {
    const r = at('aloneAgain').wait(GARDEN.callAfter - 1);
    expect(r.count('windowCall')).toBe(0);
    r.wait(2);
    expect(r.count('windowCall')).toBe(1);
    r.wait(GARDEN.callEvery);
    expect(r.count('windowCall')).toBe(2);
    expect(r.send(enter('living')).wait(0.2).state.beat).toBe('lamp');
  });
  it('félbehagyva elölről indul, a végén vége a fejezetnek', () => {
    const r = at('lamp');
    expect(r.plays('lamp')).toBe(1);
    expect(r.send({ type: 'sequence:done', id: 'lamp' }).state.beat).toBe('end');
    expect(r.wait(10).state.beat).toBe('end');
  });
  it('a kert vége az udvarról látszik, közelről és a ház mögül nem', () => {
    const seen = (x: number, z: number) => { let inside = false; new ZoneTracker((zone, on) => { if (zone === 'gardenView') inside = on; }).update(x, z); return inside; };
    expect(seen(8, 11)).toBe(true);
    expect(seen(-2, 18)).toBe(false);
    expect(seen(HOUSE.width / 2, -3)).toBe(false);
    expect(seen(6, 6)).toBe(false);
    expect(seen(20, 28.6)).toBe(false);
  });
});

describe('2. fejezet: a kereséstől a végéig', () => {
  it('végigjátszható mérés nélkül, és minden lépésnél ment', () => {
    const saves: string[] = [];
    const story = new StoryRunner({ say() {}, save: (s) => saves.push(s.beat), effect() {}, setRadio() {}, hintSound() {} });
    const wait = (s: number) => { for (let i = 0; i < s * 10; i++) story.update(0.1); };
    story.start({ ...initialChapter2(), beat: 'search', flags: { arrived: true, coat: true } });
    story.send(found('woodshed'));
    story.send(found('well'));
    wait(GABOR.after + 1);
    expect(story.sequence).toBe('visit');
    story.finish('visit');
    story.send({ type: 'question:answered', id: 'g.end' });
    story.finish('leave');
    story.send(enter('living'));
    wait(GARDEN.after + 1);
    story.finish('lamp');
    expect(story.state.beat).toBe('end');
    expect([...new Set(saves)]).toEqual(['search', 'gabor', 'aloneAgain', 'lamp', 'end']);
  });
});

describe('2. fejezet: Marci bácsi búcsúja és Gábor sorai', () => {
  const lines = [...BYE, ...HELLO.door, ...HELLO.fire, ...ASK];
  it('minden megírt mondat egyszer, sorrendben elhangzik', () => {
    expect(lines.map((l) => l.textId)).toEqual(Object.keys(TEXTS2).filter((id) => /^(bye|gabor\.(hello|ask))\./.test(id)));
  });
});
