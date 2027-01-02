import { describe, expect, it } from 'vitest';
import { partsOf } from '../../src/ui/SubtitleQueue';
import { CHAPTER2 as C, MUMBLE, SPEAKERS, SUBTITLE } from '../../src/config';
import { mumble, isSpoken } from '../../src/audio/mumble';
import { parseSave } from '../../src/core/Save';
import { StoryRunner } from '../../src/core/StoryRunner';
import { TEXTS } from '../../src/story/chapter1/texts.hu';
import { DIALOGUES, offered, type Dialogue } from '../../src/story/chapter2/dialogues';
import { CALL, GREETING } from '../../src/story/chapter2/scenes';
import { clueLog2 } from '../../src/story/chapter2/clues';
import { initialChapter2, reduceChapter2, resumeChapter2 } from '../../src/story/chapter2/machine';
import { TEXTS2 } from '../../src/story/chapter2/texts.hu';
import { CLUE2_IDS, type Story2Command, type Story2Event, type Story2State } from '../../src/story/chapter2/types';
import { initialStory } from '../../src/story/StoryMachine';
import { CLUE_IDS } from '../../src/story/types';

function runner(from: Story2State = initialChapter2()) {
  const first = resumeChapter2(from);
  const log: Story2Command[] = [...first.commands];
  const r = {
    state: first.state, log,
    send(e: Story2Event) { const x = reduceChapter2(r.state, e); r.state = x.state; log.push(...x.commands); return r; },
    wait(s: number) { for (let i = 0; i < s * 10; i++) r.send({ type: 'tick', dt: 0.1 }); return r; },
    count: (type: Story2Command['type'], textId?: string) => log.filter((c) => c.type === type && (!textId || (c.type === 'say' && c.textId === textId))).length,
  };
  return r;
}
const home = () => runner().send({ type: 'zone:enter', zone: 'house' });
const alone = () => home().send({ type: 'phone:used' }).send({ type: 'sequence:done', id: 'call' });
const doorbell = () => alone().wait(C.approachAt + 0.2).send({ type: 'visitor:atDoor' }).wait(0.2);
const arrived = () => doorbell().send({ type: 'door:opened', id: 'front' }).send({ type: 'sequence:done', id: 'arrival' });

describe('2. fejezet: hívás', () => {
  it('a rádió néma, és Dani megszólal, hogy hívnia kell valakit', () => {
    const r = home();
    expect(r.log).toContainEqual({ type: 'setRadio', on: false });
    expect(r.log).toContainEqual({ type: 'save' });
    r.wait(C.callLine + 1);
    expect(r.count('say', 'call.start')).toBe(1);
  });
  it('telefon nélkül nem halad, és a súgó szól', () => {
    const r = home().wait(100);
    expect(r.state.beat).toBe('call');
    expect(r.count('say', 'hint.phoneCall')).toBe(1);
  });
  it('a hívás vége nyom, utána egyedül marad', () => {
    const r = home().send({ type: 'phone:used' });
    expect(r.log).toContainEqual({ type: 'playSequence', id: 'call' });
    r.send({ type: 'phone:used' });
    expect(r.count('playSequence')).toBe(1);
    r.send({ type: 'sequence:done', id: 'call' });
    expect(r.state.beat).toBe('alone');
    expect(r.state.clues.at(-1)).toBe('phoneCall');
  });
  it('a félbehagyott hívást betöltés után újra el lehet kezdeni', () => {
    const again = runner(home().send({ type: 'phone:used' }).state).send({ type: 'phone:used' });
    expect(again.count('playSequence')).toBe(1);
  });
});

describe('2. fejezet: csengő', () => {
  it('Marci bácsi elindul, és akkor csenget, amikor az ajtóhoz ér', () => {
    const r = alone().wait(C.approachAt - 1);
    expect(r.count('approach')).toBe(0);
    r.wait(60);
    expect(r.count('approach')).toBe(1);
    expect(r.state.beat).toBe('alone');
    r.send({ type: 'visitor:atDoor' }).wait(0.2);
    expect(r.state.beat).toBe('doorbell');
    expect(r.count('ring')).toBe(1);
  });
  it('nem indul, amíg a játékos az udvaron van', () => {
    const r = alone().send({ type: 'zone:leave', zone: 'house' }).wait(200);
    expect(r.count('approach')).toBe(0);
    r.send({ type: 'zone:enter', zone: 'house' }).wait(0.2);
    expect(r.count('approach')).toBe(1);
    r.send({ type: 'zone:leave', zone: 'house' }).send({ type: 'visitor:atDoor' }).wait(50);
    expect(r.state.beat).toBe('alone');
    expect(r.send({ type: 'zone:enter', zone: 'house' }).wait(0.2).state.beat).toBe('doorbell');
  });
  it('aki kint találkozik vele, annál csengetés nélkül kezdődik a jelenet', () => {
    const r = alone().wait(C.approachAt + 5).send({ type: 'visitor:met' });
    expect(r.state.beat).toBe('marci');
    expect(r.count('ring')).toBe(0);
    expect(r.log).toContainEqual({ type: 'playSequence', id: 'arrival' });
  });
  it('útközben mentve betöltés után újra elindul', () => expect(runner(alone().wait(C.approachAt + 5).state).send({ type: 'zone:enter', zone: 'house' }).wait(0.2).count('approach')).toBe(1));
  it('vizsgálódás közben nem indul, utána három másodpercet vár', () => {
    const r = alone().wait(C.approachAt + 1).send({ type: 'visitor:atDoor' }).send({ type: 'ui:blocking', on: true }).wait(100);
    expect(r.state.beat).toBe('alone');
    r.send({ type: 'ui:blocking', on: false }).wait(2.5);
    expect(r.state.beat).toBe('alone');
    expect(r.wait(1).state.beat).toBe('doorbell');
  });
  it('negyven másodpercenként ismétlődik, két perc után beszól a férfi, egyszer', () => {
    const r = doorbell().wait(41);
    expect(r.count('ring')).toBe(2);
    expect(r.count('callIn')).toBe(0);
    r.wait(80);
    expect(r.count('callIn')).toBe(1);
    expect(r.count('ring')).toBe(4);
    expect(r.wait(200).count('callIn')).toBe(1);
  });
  it('csak a bejárat nyitása számít', () => {
    const r = doorbell().send({ type: 'door:opened', id: 'bath' });
    expect(r.state.beat).toBe('doorbell');
    r.send({ type: 'door:opened', id: 'front' });
    expect(r.state.beat).toBe('marci');
    expect(r.log).toContainEqual({ type: 'playSequence', id: 'arrival' });
    const rings = r.count('ring');
    expect(r.wait(100).count('ring')).toBe(rings);
  });
  it('betöltés után újra csenget', () => expect(runner(doorbell().wait(20).state).count('ring')).toBe(1));
});

describe('2. fejezet: Marci bácsi', () => {
  it('a félbehagyott érkezés elölről indul, a befejezett nem', () => {
    const half = doorbell().send({ type: 'door:opened', id: 'front' });
    expect(runner(half.state).count('playSequence')).toBe(1);
    expect(runner(arrived().state).count('playSequence')).toBe(0);
  });
  it('a kérdés egyszer számít, ment, és jelzőt hagy', () => {
    const r = arrived(), saves = r.count('save');
    r.send({ type: 'question:answered', id: 'm.photo' }).send({ type: 'question:answered', id: 'm.photo' });
    expect(r.state.asked).toEqual(['m.photo']);
    expect(r.state.flags['showedMarciPhoto']).toBe(true);
    expect(r.count('save')).toBe(saves + 1);
  });
  it('a „Menjünk.” indítja a keresést', () => {
    const r = arrived().send({ type: 'question:answered', id: 'm.when' });
    expect(r.state.beat).toBe('marci');
    expect(r.send({ type: 'question:answered', id: 'm.go' }).state.beat).toBe('search');
  });
});

describe('2. fejezet: nyomok', () => {
  it('a menüből kezdve az 1. fejezet minden nyoma megvan, onnan folytatva csak a megtaláltak', () => {
    expect(initialChapter2().clues).toEqual([...CLUE_IDS]);
    const story = { ...initialChapter2(), clues: ['photo' as const, 'table' as const], playSeconds: 500, flags: { knocked: true } };
    expect(initialChapter2({ ...story, beat: 'end' }).clues).toEqual(['photo', 'table']);
    expect(initialChapter2({ ...story, beat: 'end' }).playSeconds).toBe(500);
  });
  it('a kimondott nyom megszólal, a hívás nyoma csak a naplóba kerül', () => {
    const r = arrived().send({ type: 'clue:found', id: 'cup' });
    expect(r.count('say', 'clue.cup.say')).toBe(1);
    expect(r.count('say', 'clue.phoneCall.say')).toBe(0);
  });
});

/** Minden sorrendet végigpróbálni sok volna: a véletlen sorrendek ezrei fedik le. */
function* orders(d: Dialogue, clues: readonly string[]): Generator<string[]> {
  let seed = 7;
  const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  for (let n = 0; n < 1500; n++) {
    const asked: string[] = [];
    for (;;) {
      const list = offered(d, clues, asked), q = list[Math.floor(random() * list.length)]!;
      asked.push(q.id);
      if (q.ends) break;
    }
    yield asked;
  }
}

describe('párbeszéd', () => {
  const marci = DIALOGUES.marci, all = [...CLUE_IDS, ...CLUE2_IDS];
  const ids = (clues: readonly string[], asked: readonly string[] = []) => offered(marci, clues, asked).map((q) => q.id);
  it('legfeljebb négy mondat látszik, a befejező az utolsó', () => {
    expect(ids([])).toEqual(['m.when', 'm.papa', 'm.job', 'm.go']);
    expect(ids(all)).toHaveLength(4);
    expect(ids(all).at(-1)).toBe('m.go');
  });
  it('a nyomból nyíló kérdés a nyom nélkül nem látszik, vele előre kerül', () => {
    expect(ids(['cup'])).toEqual(['m.coal', 'm.when', 'm.papa', 'm.go']);
    expect(ids(['cup'], ['m.coal'])).toEqual(['m.when', 'm.papa', 'm.job', 'm.go']);
  });
  it('a feltett kérdés nem jön vissza, a folytatása csak utána látszik', () => {
    expect(ids(['bootPrint'], ['m.when', 'm.papa', 'm.job'])).toEqual(['m.boots', 'm.photo', 'm.go']);
    expect(ids(['bootPrint'], ['m.when', 'm.papa', 'm.job', 'm.boots'])).toEqual(['m.photo', 'm.out', 'm.go']);
  });
  it('a befejező mondat után a többi még feltehető', () => expect(ids([], ['m.go', 'm.when', 'm.papa'])).toEqual(['m.job', 'm.photo']));
  it('minden kérdéssorrend a befejező mondathoz vezet, ismétlés nélkül', () => {
    for (const d of Object.values(DIALOGUES)) for (const clues of [[], all]) {
      let longest = 0;
      for (const asked of orders(d, clues)) {
        expect(new Set(asked).size).toBe(asked.length);
        longest = Math.max(longest, asked.length);
      }
      if (clues.length) expect(longest).toBe(d.length);
    }
  });
});

describe('napló a 2. fejezetben', () => {
  const at = (more: Partial<Story2State>) => clueLog2({ ...initialChapter2(), ...more });
  it('a két fejezet nyomai egymás után állnak', () =>
    expect(at({ clues: ['photo', 'phoneCall', 'cup'] }).notes).toEqual(['clue.photo.note', 'clue.phoneCall.note', 'clue.cup.note']));
  it('ami elhangzott, bekerül; Dani megjegyzése nem', () =>
    expect(at({ asked: ['m.photo'] }).said).toEqual([{ ask: 'm.photo', reply: ['m.photo.answer'] }]));
  it('a két ellentmondó válasz egymás mellé kerül', () =>
    expect(at({ asked: ['m.when', 'm.job', 'm.boots', 'm.out'] }).said!.map((s) => s.ask)).toEqual(['m.when', 'm.boots', 'm.job', 'm.out']));
  it('a kérdések a nyomaikkal jelennek meg', () => {
    expect(at({ clues: ['footprints'] }).questions).toContain('question.whoCame');
    expect(at({ clues: ['footprints'] }).questions).not.toContain('question.papers');
    expect(at({ clues: ['papers', 'bootPrint'], flags: { knocked: true } }).questions).toEqual(['question.whoKnocked', 'question.howLeft', 'question.papers']);
  });
});

describe('2. fejezet: szövegek', () => {
  const lines = [...CALL, ...GREETING, ...Object.values(DIALOGUES).flat().flatMap((q) => [{ who: 'dani' as const, textId: q.textId }, ...q.answer])];
  it('minden azonosítóhoz van szöveg', () => {
    for (const l of lines) expect(TEXTS2[l.textId], l.textId).toBeTruthy();
    for (const c of CLUE2_IDS) expect(TEXTS2[`clue.${c}.note`], c).toBeTruthy();
    for (const id of ['man', 'marci', 'gabor', 'operator']) expect(TEXTS2[`speaker.${id}`]).toBeTruthy();
    for (const q of ['whoCame', 'howLeft', 'papers']) expect(TEXTS2[`question.${q}`]).toBeTruthy();
  });
  it('egy azonosító sem ütközik az 1. fejezetével', () => expect(Object.keys(TEXTS2).filter((id) => id in TEXTS)).toEqual([]));
  it('minden mondat mormogása belefér a felirata idejébe, a beszélő hangján', () => {
    const voice = { dani: SPEAKERS.dani, man: SPEAKERS.marci, marci: SPEAKERS.marci, gabor: SPEAKERS.gabor, operator: SPEAKERS.operator, anna: SPEAKERS.anna };
    for (const { who, textId } of lines) {
      const text = TEXTS2[textId]!, name = who === 'dani' ? '' : `${TEXTS2[`speaker.${who}`]}: `;
      if (isSpoken(text)) expect(mumble(text, voice[who]).length / MUMBLE.rate, textId).toBeLessThan(SUBTITLE.baseTime + (name + text).length * SUBTITLE.perCharacter);
    }
  });
  it('a beszélgetések minden mondata elhangzik, és egyik sem hosszabb 125 karakternél', () => {
    const used = new Set(lines.map((l) => l.textId));
    expect(Object.keys(TEXTS2).filter((id) => /^(m|g)\.|^call\.\d|^marci\.hello/.test(id) && !used.has(id))).toEqual([]);
    for (const [id, text] of Object.entries(TEXTS2)) for (const part of partsOf(text)) expect(part.length, id).toBeLessThanOrEqual(125);
  });
  it('Dani senkinek nem említi a kopogást Marci bácsi előtt', () => {
    for (const l of [...CALL, ...GREETING, ...DIALOGUES.marci.flatMap((q) => [{ textId: q.textId }, ...q.answer])]) expect(TEXTS2[l.textId]).not.toMatch(/kopog|hallott/i);
  });
});

describe('2. fejezet: kabát', () => {
  it('egyszer veszi fel, ment, és betöltés után is rajta van', () => {
    const r = arrived(), saves = r.count('save');
    r.send({ type: 'coat:taken' }).send({ type: 'coat:taken' });
    expect(r.state.flags['coat']).toBe(true);
    expect(r.count('save')).toBe(saves + 1);
    expect(runner(r.state).state.flags['coat']).toBe(true);
  });
  it('a fejezet elején nincs rajta', () => expect(home().state.flags['coat']).toBeFalsy());
});

describe('történetfuttató a 2. fejezetben', () => {
  it('a hívástól a keresésig végigjátszható, és mindenhol ment', () => {
    const effects: string[] = [], saves: string[] = [], said: string[] = [];
    const story = new StoryRunner({ say: (id) => said.push(id), save: (s) => saves.push(s.beat), effect: (id) => effects.push(id), setRadio() {}, hintSound() {} });
    const wait = (s: number) => { for (let i = 0; i < s * 10; i++) story.update(0.1); };
    story.start(initialChapter2());
    story.send({ type: 'zone:enter', zone: 'house' });
    story.send({ type: 'phone:used' });
    expect(story.sequence).toBe('call');
    story.finish('call');
    wait(C.approachAt + 1);
    story.send({ type: 'visitor:atDoor' });
    wait(1);
    expect(effects).toEqual(['approach', 'doorbell']);
    story.send({ type: 'door:opened', id: 'front' });
    expect(story.sequence).toBe('arrival');
    story.finish('arrival');
    story.send({ type: 'question:answered', id: 'm.go' });
    expect(story.state.beat).toBe('search');
    expect([...new Set(saves)]).toEqual(['call', 'alone', 'doorbell', 'marci', 'search']);
  });
});

describe('mentés a 2. fejezetben', () => {
  const player = { x: 6, y: 0, z: 6, yaw: 0, pitch: 0 }, rest = { player, openDoors: ['front'], lamps: ['hall'], savedAt: '2026-12-26T10:00:00Z' };
  const story = { ...initialChapter2(), beat: 'marci' as const, asked: ['m.when'], clues: ['photo' as const, 'phoneCall' as const], flags: { arrived: true } };
  const good = { version: 2, chapter: 2, story, ...rest };
  it('a fejezet, a jelzők és a feltett kérdések visszajönnek', () => expect(parseSave(JSON.stringify(good))).toEqual(good));
  it('a régi mentés 1. fejezetként töltődik be', () => {
    const old = { version: 1, chapter: 1, story: initialStory(), player, openDoors: [], savedAt: rest.savedAt };
    expect(parseSave(JSON.stringify(old))).toEqual(old);
  });
  it.each([
    ['ismeretlen kérdés', { story: { ...story, asked: ['x'] } }], ['hiányzó kérdéslista', { story: { ...story, asked: undefined } }],
    ['ismeretlen nyom', { story: { ...story, clues: ['x'] } }], ['az 1. fejezet lépése', { story: { ...story, beat: 'explore' } }],
    ['eltérő fejezetszám', { chapter: 1 }], ['ismeretlen verzió', { version: 3 }], ['hiányzó fejezetszám a történetben', { story: { ...story, chapter: undefined } }],
  ])('%s: új játék', (_n, wrong) => expect(parseSave(JSON.stringify({ ...good, ...wrong }))).toBeNull());
});
