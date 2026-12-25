import { describe, expect, it } from 'vitest';
import { INTRO, KNOCK_TIMELINE, RUMBLE } from '../../src/config';
import { StoryRunner } from '../../src/core/StoryRunner';
import { introDarkness } from '../../src/sequences/Sequencer';
import { clueLog } from '../../src/story/ClueLog';
import { initialStory } from '../../src/story/StoryMachine';
import type { ClueId, StoryState } from '../../src/story/types';
import { SubtitleQueue } from '../../src/ui/SubtitleQueue';

const REQUIRED: ClueId[] = ['table', 'photo', 'backDoor', 'familyPhoto'];
const SEVEN: ClueId[] = [...REQUIRED, 'coat', 'chair', 'thirdPlate'];

function start(from: StoryState = initialStory()) {
  const said: string[] = [];
  const saves: StoryState[] = [];
  // A mentés JSON-on megy át, mint a játékban.
  const story = new StoryRunner({
    say: (id) => said.push(id), save: (s) => saves.push(JSON.parse(JSON.stringify(s))),
    effect() {}, setRadio() {}, hintSound() {},
  });
  story.start(from);
  const wait = (s: number) => { for (let i = 0; i < Math.round(s * 10); i++) story.update(0.1); };
  const find = (...ids: ClueId[]) => ids.forEach((id) => story.send({ type: 'clue:found', id }));
  return { story, said, saves, wait, find };
}
/** A döndülés utánig viszi a történetet, mind a hét nyommal. */
function untilRumbleDone() {
  const r = start();
  r.wait(INTRO.duration + 0.2);
  r.story.send({ type: 'zone:enter', zone: 'house' });
  r.find(...SEVEN);
  r.wait(9 + RUMBLE.duration);
  return r;
}

describe('történetfuttató', () => {
  it('új játéknál az intro alatt elhangzik az üzenet, utána a kapunál folytatódik', () => {
    const r = start();
    r.wait(INTRO.voicemailAt + 0.2);
    expect(r.said).toEqual(['intro.voicemail']);
    expect(r.story.state.beat).toBe('intro');
    r.wait(INTRO.duration);
    expect(r.story.state.beat).toBe('approach');
  });
  it('végigjátszható a koppanásig és az utóhangig', () => {
    const r = untilRumbleDone();
    expect(r.story.state.beat).toBe('rumble');
    expect(r.story.state.flags['rumbleDone']).toBe(true);
    r.wait(41);
    expect(r.story.state.beat).toBe('knock');
    r.said.length = 0;
    r.wait(KNOCK_TIMELINE.end + 0.2);
    expect(r.said).toEqual(['knock.caption', 'knock.caption', 'knock.dani']);
    expect(r.story.state.beat).toBe('aftermath');
  });
  it('a jelenet közben mentett játék a jelenet elejéről folytatódik', () => {
    const r = untilRumbleDone();
    r.wait(41 + 12);
    const again = start(r.saves.at(-1)!);
    expect(again.story.state.beat).toBe('knock');
    again.wait(8);
    expect(again.said).toEqual([]);
    again.wait(2);
    expect(again.said).toEqual(['knock.caption']);
  });
  it('a befejezett döndülés betöltés után nem ismétlődik', () => {
    const again = start(untilRumbleDone().saves.at(-1)!);
    expect(again.story.sequence).toBeUndefined();
  });
  it('minden új nyomnál és lépésváltásnál ment', () => {
    const r = start({ ...initialStory(), beat: 'approach' });
    r.find('footprints');
    r.find('footprints');
    r.story.send({ type: 'zone:enter', zone: 'house' });
    expect(r.saves.map((s) => [s.beat, s.clues.length])).toEqual([['approach', 1], ['explore', 1]]);
  });
});

it('az intro fekete képről nyílik fel', () => {
  expect(introDarkness('intro', 0)).toBe(1);
  expect(introDarkness('intro', INTRO.fadeAt)).toBe(1);
  expect(introDarkness('intro', INTRO.duration)).toBe(0);
  expect(introDarkness('knock', 0)).toBe(0);
  expect(introDarkness(undefined, 0)).toBe(0);
});

describe('napló', () => {
  const state = (clues: ClueId[], more: Partial<StoryState> = {}) => ({ ...initialStory(), beat: 'explore' as const, clues, ...more });
  it('a nyomok a megtalálás sorrendjében állnak', () =>
    expect(clueLog(state(['coat', 'table'])).notes).toEqual(['clue.coat.note', 'clue.table.note']));
  it('a kérdések a hozzájuk tartozó nyom után jelennek meg', () => {
    expect(clueLog(state([])).questions).toEqual([]);
    expect(clueLog(state(['yardSnow', 'photo'])).questions).toEqual(['question.whereIsPapa', 'question.whoIsHe']);
    expect(clueLog(state([], { flags: { knocked: true } })).questions).toEqual(['question.whoKnocked']);
  });
  it('300 mp eredménytelen keresés után segítség jelenik meg a következő kötelező nyomról', () => {
    expect(clueLog(state(['table'], { idleSeconds: 299 })).hint).toBeUndefined();
    expect(clueLog(state(['table'], { idleSeconds: 300 })).hint).toBe('hint.photo');
    expect(clueLog(state(REQUIRED, { idleSeconds: 300 })).hint).toBeUndefined();
  });
});

describe('felirat', () => {
  it('egymás után, sorban jeleníti meg a mondatokat', () => {
    const q = new SubtitleQueue();
    q.push('Papa széke.');
    q.push('Hárman? Csak engem várt.');
    expect(q.current).toBe('Papa széke.');
    q.update(1);
    expect(q.current).toBe('Papa széke.');
    q.update(5);
    expect(q.current).toBe('Hárman? Csak engem várt.');
    q.update(10);
    expect(q.current).toBe('');
  });
  it('a hosszabb mondat tovább látszik', () => {
    const shown = (text: string) => {
      const q = new SubtitleQueue();
      q.push(text);
      let t = 0;
      while (q.current) { q.update(0.1); t += 0.1; }
      return t;
    };
    expect(shown('a'.repeat(100))).toBeGreaterThan(shown('a'.repeat(20)) + 3);
  });
});
