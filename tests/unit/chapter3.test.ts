import { describe, expect, it } from 'vitest';
import { CHAPTER3 as C } from '../../src/config';
import { parseSave } from '../../src/core/Save';
import { StoryRunner } from '../../src/core/StoryRunner';
import { TEXTS } from '../../src/story/chapter1/texts.hu';
import { initialChapter2 } from '../../src/story/chapter2/machine';
import { TEXTS2 } from '../../src/story/chapter2/texts.hu';
import { BOX_CODE, DialLock } from '../../src/story/chapter3/box';
import { clueLog3 } from '../../src/story/chapter3/clues';
import { DIARY, RIBBON } from '../../src/story/chapter3/diary';
import { initialChapter3, mayClimb, reduceChapter3, resumeChapter3 } from '../../src/story/chapter3/machine';
import { TEXTS3 } from '../../src/story/chapter3/texts.hu';
import { CLUE3_IDS, type Clue3Id, type Story3Command, type Story3Event, type Story3State } from '../../src/story/chapter3/types';
import { initialStory } from '../../src/story/StoryMachine';

function runner(from: Story3State = initialChapter3()) {
  const first = resumeChapter3(from), log: Story3Command[] = [...first.commands];
  const r = {
    state: first.state, log,
    send(...events: Story3Event[]) { for (const e of events) { const x = reduceChapter3(r.state, e); r.state = x.state; log.push(...x.commands); } return r; },
    find(...ids: Clue3Id[]) { return r.send(...ids.map((id) => ({ type: 'clue:found', id }) as const)); },
    wait(s: number) { for (let i = 0; i < s * 10; i++) r.send({ type: 'tick', dt: 0.1 }); return r; },
    said: () => log.flatMap((c) => (c.type === 'say' ? [c.textId] : [])),
    saves: () => log.filter((c) => c.type === 'save').length,
  };
  return r;
}
const attic = () => runner().send({ type: 'ladder:pulled' }, { type: 'attic:entered' });
const opened = () => attic().find('girlPhoto').send({ type: 'box:seen' }, { type: 'box:opened' });

describe('3. fejezet: lépések', () => {
  it('a 2. fejezet nyomaival és beszélgetéseivel indul, a menüből a kötelező nyomokkal, jelzők nélkül', () => {
    const before = { ...initialChapter2(), clues: ['table', 'cup'] as const, asked: ['m.when'], playSeconds: 900 };
    expect(initialChapter3({ ...before, clues: [...before.clues] })).toMatchObject({ clues: ['table', 'cup'], asked: ['m.when'], playSeconds: 900, flags: {} });
    const fresh = initialChapter3();
    expect(fresh.clues).toEqual(['table', 'photo', 'backDoor', 'familyPhoto', 'phoneCall', 'woodshed', 'well', 'heard', 'papers']);
    expect(fresh.flags).toEqual({});
  });
  it('Dani bezárja az ajtót, és a papírokat keresi; betöltés után nem mondja el újra', () => {
    const r = runner().wait(C.startLine + 1);
    expect(r.said()).toEqual(['papers.start', 'papers.think', 'papers.search']);
    expect(runner(r.state).wait(5).said()).toEqual([]);
  });
  it('a padláson a telefon lámpája jelzőt kap, és csak egyszer szól az első mondat', () => {
    const r = attic();
    expect(r.state).toMatchObject({ beat: 'attic', flags: { ladder: true, phone: true } });
    r.send({ type: 'attic:entered' });
    expect(r.said()).toEqual(['attic.first']);
  });
  it('a kislány képe a padlás előtt is megfordítható', () => {
    const r = runner().find('girlPhoto');
    expect(r.state.clues.at(-1)).toBe('girlPhoto');
    expect(r.state.beat).toBe('papers');
  });
  it('a családi albumról egyszer beszél, az álarcos alatt nem', () => {
    const r = attic().send({ type: 'album:seen' }, { type: 'album:seen' });
    expect(r.said().filter((id) => id === 'album.see')).toHaveLength(1);
    expect(TEXTS3['album.see']).toBe('A régi családi album. Ezt mindig mama vette elő karácsonykor.');
    const hunted = opened().find('diary', 'confession').wait(C.intruderAfter + 1).send({ type: 'album:seen' });
    expect(hunted.said()).not.toContain('album.see');
  });
  it('a doboz a kép nélkül is kinyílik, ha valaki kitalálja a számokat', () => expect(attic().send({ type: 'box:opened' }).state.beat).toBe('diary'));
  it('a zárról egyszer beszél', () => expect(attic().send({ type: 'box:seen' }, { type: 'box:seen' }).said()).toEqual(['attic.first', 'box.locked']));
  it('minden lépésváltás és minden nyom ment', () => {
    const r = attic(), before = r.saves();
    r.find('girlPhoto', 'girlPhoto', 'helmet').send({ type: 'box:opened' });
    expect(r.saves()).toBe(before + 3);
  });
  it('elakadásnál a lépés szerinti súgó szól', () => {
    expect(runner().wait(C.hintSay + 1).said()).toContain('hint.papers');
    expect(runner().find('letter', 'hearing').wait(C.hintSay + 1).said()).toContain('hint.attic');
    expect(attic().wait(C.hintSay + 1).said()).toContain('hint.box');
    expect(opened().wait(C.hintSay + 1).said()).toContain('hint.diary');
  });
});

it('a jó számokkal folytatott zár nyitva van, a nullákon álló nem', () => {
  expect(new DialLock(BOX_CODE).open).toBe(true);
  expect(new DialLock([0, 0, 0, 0, 0, 0]).open).toBe(false);
});

describe('3. fejezet: a papírok keresése', () => {
  const pairs = [['letter', 'hearing'], ['hearing', 'calendar'], ['calendar', 'letter']] as const;
  it('bármelyik két lelet után jut eszébe a padlás, egyszer, és addig a létra marad', () => {
    for (const [a, b] of pairs) {
      const r = runner().find(a);
      expect(mayClimb(r.state)).toBe(false);
      expect(r.send({ type: 'ladder:tried' }).said().at(-1)).toBe('papers.notYet');
      r.find(b);
      expect(mayClimb(r.state)).toBe(true);
      expect(r.said().slice(-2)).toEqual([`clue.${b}.say`, 'papers.attic']);
      r.find('letter', 'hearing', 'calendar');
      expect(r.said().filter((t) => t === 'papers.attic')).toHaveLength(1);
    }
  });
  it('a régi mentéseknél nem kötelező: aki lehúzta a létrát, vagy járt fent, mehet', () => {
    expect(mayClimb(runner().send({ type: 'ladder:pulled' }).state)).toBe(true);
    expect(mayClimb(attic().state)).toBe(true);
    expect(attic().find('letter', 'hearing').said()).not.toContain('papers.attic');
  });
  it('a naptár a napló után kap értelmet, akkor is, ha Dani már látta', () => {
    const early = runner().find('calendar'), note = (s: Story3State) => clueLog3(s).notes.filter((n) => n.startsWith('clue.calendar'));
    expect(note(early.state)).toEqual(['clue.calendar.note']);
    early.send({ type: 'attic:entered' }, { type: 'box:opened' }).find('diary', 'calendar', 'calendar');
    expect(note(early.state)).toEqual(['clue.calendar.after']);
    expect(early.said().filter((t) => t === 'calendar.after')).toHaveLength(1);
    const late = opened().find('diary', 'calendar', 'calendar').said();
    expect(late).toContain('calendar.after');
    expect(late).not.toContain('clue.calendar.say');
  });
});

describe('3. fejezet: az álarcos útja', () => {
  const after = () => opened().find('diary', 'confession').wait(C.intruderAfter + 1).send({ type: 'intruder:hall' }, { type: 'intruder:gone' });
  it('mindhárom nyom után összefoglalja, és új kérdés nyílik', () => {
    const r = after().find('coalFront', 'chairUp');
    expect(r.said()).not.toContain('route.conclude');
    expect(clueLog3(r.state).questions).not.toContain('question.whyOut');
    r.find('coalGirl');
    expect(r.said().slice(-2)).toEqual(['clue.coalGirl.say', 'route.conclude']);
    expect(clueLog3(r.state).questions).toContain('question.whyOut');
  });
  it('nem kötelező: a pincébe nélküle is le lehet menni', () => expect(after().send({ type: 'cellar:entered' }).state.beat).toBe('cellar'));
});

describe('3. fejezet: a látogató', () => {
  it('nem jön, amíg az utolsó lapot nem olvasták el', () => {
    expect(opened().wait(300).state.beat).toBe('diary');
    expect(opened().find('diary').wait(300).state.beat).toBe('diary');
  });
  it('az utolsó lap után 12 másodperccel jön', () => {
    const r = opened().find('diary', 'confession').wait(C.intruderAfter - 1);
    expect(r.state.beat).toBe('diary');
    expect(r.wait(2).state.beat).toBe('intruder');
  });
  it('akkor is jön, ha az idei lapokat átlapozta', () => {
    expect(opened().find('confession').wait(C.intruderAfter + 1).state.beat).toBe('intruder');
  });
  it('nyitott napló mellett nem jön, a bezárása után is hagy időt', () => {
    const r = opened().send({ type: 'ui:blocking', on: true }).find('diary', 'confession').wait(60);
    expect(r.state.beat).toBe('diary');
    r.send({ type: 'ui:blocking', on: false }).wait(C.intruderAfter - 1);
    expect(r.state.beat).toBe('diary');
  });
});

describe('3. fejezet: az éjszaka', () => {
  const armed = () => opened().find('diary', 'confession'), visit = () => armed().wait(C.intruderAfter + 1);
  it('amíg Dani a kamrában vagy a konyhában van, nem jön; amint elmegy onnan, igen', () => {
    const r = armed().send({ type: 'place', up: false, nearCellar: true }).wait(60);
    expect(r.state.beat).toBe('diary');
    expect(r.send({ type: 'place', up: false, nearCellar: false }).wait(1).state.beat).toBe('intruder');
  });
  it('a padláson a kulcs után a lentről hallott léptekről beszél, lent arról, hogy ő zárta be az ajtót', () => {
    const talk = (up: boolean) => { const r = armed().send({ type: 'place', up, nearCellar: false }).wait(C.intruderAfter + 1); r.log.length = 0; return r.wait(20).said(); };
    expect(talk(true)).toEqual(['intruder.key', 'intruder.below']);
    expect(talk(false)).toEqual(['intruder.key', 'intruder.locked']);
  });
  it('az előszobába érve kezdődik a körbejárás, és addig nincs mentés, amíg le nem ment', () => {
    const r = visit(), saves = r.saves();
    r.send({ type: 'intruder:hall' }, { type: 'front:unlocked' }, { type: 'intruder:evicted' }, { type: 'intruder:evicted' }).find('helmet').wait(200);
    expect(r.state.beat).toBe('hunt');
    expect(r.state.clues).not.toContain('helmet');
    expect(r.saves()).toBe(saves);
    expect(r.said().filter((t) => t === 'hunt.thrownOut')).toHaveLength(1);
    r.send({ type: 'intruder:gone' });
    expect(r.state.beat).toBe('open');
    expect(r.saves()).toBe(saves + 1);
    expect(r.said().at(-1)).toBe('hunt.gone');
  });
  it('aki közben lép ki, a kulcs hangjától folytatja', () => {
    const r = visit().wait(30).send({ type: 'intruder:hall' }, { type: 'intruder:evicted' });
    const again = runner(r.state);
    expect(again.state).toMatchObject({ beat: 'intruder', beatSeconds: 0 });
    again.wait(10).send({ type: 'intruder:hall' }, { type: 'intruder:evicted' });
    expect(again.said()).toEqual(['intruder.key', 'hunt.thrownOut']);
  });
  it('a látogatás előtt az alak eseményei nem visznek tovább', () => {
    expect(opened().send({ type: 'intruder:hall' }, { type: 'intruder:gone' }, { type: 'cellar:entered' }, { type: 'tunnel:entered' }, { type: 'glasses:seen' }).state.beat).toBe('diary');
  });
  it('utána a szék megtalálható, a súgó a pincébe küld, és a rácsnál ér véget', () => {
    const r = visit().send({ type: 'intruder:hall' }, { type: 'intruder:gone' }).find('chairUp');
    expect(r.state.clues).toContain('chairUp');
    expect(clueLog3({ ...r.state, idleSeconds: C.hintNotebook })).toMatchObject({ hint: 'hint.cellar' });
    expect(clueLog3(r.state).questions).toContain('question.whoMask');
    r.send({ type: 'cellar:seen' }, { type: 'cellar:seen' });
    expect(r.said().slice(-2)).toEqual(['open.door', 'open.warning']);
    expect(r.send({ type: 'cellar:entered' }).state.beat).toBe('cellar');
    expect(clueLog3({ ...r.state, idleSeconds: C.hintNotebook })).toMatchObject({ hint: 'hint.tunnel' });
    r.send({ type: 'cellar:wall' }, { type: 'cellar:wall' });
    expect(r.said().filter((t) => t === 'cellar.wall')).toHaveLength(1);
    r.find('pipe').send({ type: 'tunnel:entered' }).find('twoPrints');
    expect(r.said().slice(-3)).toEqual(['clue.pipe.say', 'clue.twoPrints.say', 'twoPrints.measure']);
    // A tábla előbb kerül sorra, mint a szemüveg.
    r.send({ type: 'glasses:seen' });
    expect(r.state).toMatchObject({ beat: 'tunnel' });
    expect(r.said().at(-1)).toBe('clue.sign.say');
    r.send({ type: 'glasses:seen' });
    expect(r.state.beat).toBe('glasses');
    expect(r.state.clues.slice(-4)).toEqual(['pipe', 'twoPrints', 'sign', 'glasses']);
    r.wait(C.glasses.call + 0.5);
    expect(r.said().slice(-2)).toEqual(['glasses.see', 'glasses.call']);
    expect(r.wait(C.glasses.end - C.glasses.call - 1).state.beat).toBe('glasses');
    expect(r.wait(1).state.beat).toBe('end');
  });
  it('a zárójelenet közben kilépve az elejéről indul újra; minden új nyomnak van naplóbejegyzése', () => {
    const r = visit().send({ type: 'intruder:hall' }, { type: 'intruder:gone' }, { type: 'tunnel:entered' }).find('sign').send({ type: 'glasses:seen' }).wait(10), again = runner(r.state);
    expect(again.state).toMatchObject({ beat: 'glasses', beatSeconds: 0 });
    expect(again.wait(C.glasses.call + 0.5).said()).toEqual(['glasses.see', 'glasses.call']);
    for (const id of ['pipe', 'twoPrints', 'sign', 'glasses']) expect(TEXTS3[`clue.${id}.note`]).toBeTruthy();
  });
});

describe('a föld alatt', () => {
  const below = (clues: Story3State['clues'] = []) => runner({ ...initialChapter3(), beat: 'cellar', clues: [...initialChapter3().clues, ...clues] });
  it('a karácsonyokat csak az említi, aki a krétavonásokat is látta; ismételve nem mond újat', () => {
    const r = below().find('pipe').send({ type: 'pipe:listened' }, { type: 'pipe:listened' });
    expect(r.said().filter((t) => t.startsWith('pipe.listen'))).toEqual(['pipe.listen']);
    r.find('stool').send({ type: 'pipe:listened' }, { type: 'pipe:listened' });
    expect(r.said().filter((t) => t.startsWith('pipe.listen'))).toEqual(['pipe.listen', 'pipe.listen.years']);
    expect(below(['stool', 'pipe']).send({ type: 'pipe:listened' }).said()).toEqual(['pipe.listen', 'pipe.listen.years']);
  });
  it('hallgatózás közben és utána semmi sem kopog', () => {
    const r = below().find('pipe', 'stool'), from = r.log.length;
    r.send({ type: 'pipe:listened' }).wait(120);
    expect(r.log.slice(from).filter((c) => c.type !== 'say' && c.type !== 'save')).toEqual([]);
  });
  it('Marci bácsi csak akkor jut Dani eszébe, ha a 2. fejezetben is észrevette nála', () => {
    const tunnel = (clues: Story3State['clues']) => below(clues).send({ type: 'tunnel:entered' }).find('carbideTin', 'crumbs').said().slice(-4);
    expect(tunnel([])).not.toContain('carbideTin.marci');
    expect(tunnel([])).not.toContain('crumbs.marci');
    expect(tunnel(['carbide', 'bejgli'])).toEqual(['clue.carbideTin.say', 'carbideTin.marci', 'clue.crumbs.say', 'crumbs.marci']);
    expect(tunnel(['bejgli'])).not.toContain('carbideTin.marci');
  });
  it('a fülkét egyszer említi, és csak ha még semmit sem talált benne; a táróban a súgó továbbküld', () => {
    const r = below().send({ type: 'niche:seen' }, { type: 'tunnel:entered' }, { type: 'niche:seen' }, { type: 'niche:seen' });
    expect(r.said().filter((t) => t === 'niche.see')).toHaveLength(1);
    expect(below().send({ type: 'tunnel:entered' }).find('dents').send({ type: 'niche:seen' }).said()).not.toContain('niche.see');
    expect(clueLog3({ ...r.state, idleSeconds: C.hintNotebook })).toMatchObject({ hint: 'hint.forward' });
  });
});

describe('számzár', () => {
  const orders = [[0, 1, 2, 3, 4, 5], [5, 4, 3, 2, 1, 0], [3, 0, 5, 1, 4, 2]];
  it.each(orders.map((o) => [o]))('bármilyen sorrendben csak a helyes számokra nyílik: %j', (order) => {
    const lock = new DialLock([5, 5, 5, 5, 5, 5]);
    for (const i of order) {
      while (lock.selected !== i) lock.move(Math.sign(i - lock.selected));
      while (lock.digits[i] !== BOX_CODE[i]) { expect(lock.open).toBe(false); lock.turn(1); }
    }
    expect(lock.digits).toEqual(BOX_CODE);
    expect(lock.open).toBe(true);
  });
  it('a két szélen megáll, körbefordul, és nyitva már nem mozdul', () => {
    const lock = new DialLock([8, 8, 0, 3, 1, 0]);
    expect(lock.move(-1)).toBe(false);
    for (let i = 0; i < 5; i++) expect(lock.move(1)).toBe(true);
    expect(lock.move(1)).toBe(false);
    expect(lock.turn(-1)).toBe(true);
    expect(lock).toMatchObject({ open: true, digits: [8, 8, 0, 3, 1, 9] });
    expect(lock.turn(1)).toBe(false);
  });
});

describe('a kopogásnapló', () => {
  const entries = DIARY.flatMap((s) => [...s.left, ...s.right]);
  it('39 karácsony, évente egy, az írás egyre bizonytalanabb', () => {
    const years = entries.filter((e) => /^\d{4}$/.test(e.date));
    expect(years.map((e) => Number(e.date))).toEqual(Array.from({ length: 39 }, (_, i) => 1987 + i));
    expect(years.every((e) => TEXTS3[e.textId!]!.endsWith('Csend.'))).toBe(true);
    for (let i = 1; i < years.length; i++) expect(years[i]!.shake).toBeGreaterThan(years[i - 1]!.shake);
  });
  it('a szalagnál, októbernél nyílik, és onnan egyet lapozva jön az utolsó lap', () => {
    expect(DIARY[RIBBON]!.left[0]!.date).toBe('2026. X. 19.');
    expect(DIARY[RIBBON]!.left.map((e) => e.says)).toEqual(['diary', 'diary', 'diary']);
    expect(RIBBON).toBe(DIARY.length - 2);
    expect(DIARY.at(-1)!.right[0]!.says).toBe('confession');
  });
  it('a mai bejegyzés csak a dátum', () => {
    const today = entries.filter((e) => e.date === '2026. XII. 24.');
    expect(today).toHaveLength(1);
    expect(today[0]!.textId).toBeUndefined();
  });
  it('Dani a róla szóló bejegyzésnél önmagáról beszél, a puszta „Csend.” soroknál nincs mondanivalója', () => {
    expect(entries.find((e) => e.date === '2023')!.says).toBe('dani');
    expect(entries.filter((e) => e.textId === 'diary.year').every((e) => e.says === undefined)).toBe(true);
    for (const e of entries) if (e.says) expect(TEXTS3[`diary.${e.says}`] ?? TEXTS3[`clue.${e.says}.say`], e.says).toBeTruthy();
  });
});

describe('3. fejezet: napló, szövegek, mentés', () => {
  it('minden nyomnak van mondata és feljegyzése, és minden hivatkozott szöveg létezik', () => {
    // A szemüvegről a zárójelenet beszél.
    for (const id of CLUE3_IDS) for (const key of [id === 'glasses' ? 'glasses.see' : `clue.${id}.say`, `clue.${id}.note`]) expect(TEXTS3[key], key).toBeTruthy();
    const log = clueLog3({ ...opened().find('diary', 'confession', 'helmet', 'envelope').state, idleSeconds: 999 });
    for (const id of [...log.notes, ...log.questions]) expect(TEXTS[id] ?? TEXTS2[id] ?? TEXTS3[id], id).toBeTruthy();
    for (const s of DIARY) for (const e of [...s.left, ...s.right]) if (e.textId) expect(TEXTS3[e.textId], e.textId).toBeTruthy();
  });
  it('az új kérdések a nyomukkal nyílnak, a súgó a naplóban is ott van', () => {
    expect(clueLog3(runner().state).questions).toContain('question.whoKnocked');
    const { questions } = clueLog3(opened().find('diary').state);
    expect(questions).toEqual(expect.arrayContaining(['question.annuska', 'question.whoKnocks']));
    expect(questions).not.toContain('question.whoKnocked');
    expect(clueLog3({ ...attic().state, idleSeconds: C.hintNotebook }).hint).toBe('hint.box');
  });
  const world = { player: { x: 6, y: 0, z: 7, yaw: 0, pitch: 0 }, openDoors: [], savedAt: 'x' };
  it('a 3. fejezet állása visszajön, és a két régi mentésforma is', () => {
    const third = { version: 3, chapter: 3, story: { ...opened().state }, ...world };
    for (const save of [third, { version: 2, chapter: 2, story: initialChapter2(), ...world }, { version: 1, chapter: 1, story: initialStory(), ...world }])
      expect(parseSave(JSON.stringify(save))).toEqual(JSON.parse(JSON.stringify(save)));
    for (const wrong of [{ version: 2 }, { chapter: 2 }, { story: { ...third.story, beat: 'lamp' } }, { story: { ...third.story, clues: ['nincs'] } }, { story: { ...third.story, asked: ['nincs'] } }])
      expect(parseSave(JSON.stringify({ ...third, ...wrong }))).toBeNull();
  });
  it('a történetfuttató a 3. fejezetet is viszi', () => {
    const said: string[] = [], story = new StoryRunner({ say: (id) => said.push(id), save() {}, effect() {}, setRadio() {}, hintSound() {} });
    story.start(initialChapter3());
    story.send({ type: 'attic:entered' });
    expect(story.state.beat).toBe('attic');
    expect(said).toEqual(['attic.first']);
  });
});
