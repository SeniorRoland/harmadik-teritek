import { CHAPTER4 as C, STORY } from '../../config';
import { REQUIRED_CLUES } from '../chapter1/clues';
import { REQUIRED2 } from '../chapter2/clues';
import type { Story3State } from '../chapter3/types';
import { passed, withFlag, withoutPresence, zoneChanged } from '../common';
import { hintOf4, REQUIRED3 } from './clues';
import type { Beat4Id, Sight4, Story4Command, Story4Event, Story4Result, Story4State } from './types';

const SIGHTS: Readonly<Record<Sight4, string>> = { plow: 'road.plow', helmets: 'lamps.first', seal: 'dispatch.seal' };
const keep = (state: Story4State): Story4Result => ({ state, commands: [] });

/** A 3. fejezet végéről minden megtalált nyommal, a menüből kezdve a kötelezőkkel, jelzők nélkül. */
export function initialChapter4(from?: Story3State): Story4State {
  return {
    chapter: 4, beat: 'road', clues: [...(from?.clues ?? [...REQUIRED_CLUES, ...REQUIRED2, ...REQUIRED3])], flags: {}, asked: [...(from?.asked ?? [])],
    playSeconds: from?.playSeconds ?? 0, beatSeconds: 0, idleSeconds: 0, armedSeconds: 0, cooldown: 0,
  };
}

/** Kezdéskor és betöltés után egyszer kell végrehajtani. */
export function resumeChapter4(saved: Story4State): Story4Result {
  const state: Story4State = { ...withFlag(withoutPresence(saved), 'atPipe', false), asked: [...saved.asked] };
  const commands: Story4Command[] = [{ type: 'setRadio', on: false }];
  if (state.beat === 'road' && state.beatSeconds === 0) commands.push({ type: 'save' });
  return { state, commands };
}

export function reduceChapter4(state: Story4State, event: Story4Event): Story4Result {
  if (state.beat === 'end' && event.type !== 'tick') return keep(state);
  switch (event.type) {
    case 'clue:found': return foundClue(state, event);
    case 'zone:enter': return keep(zoneChanged(state, event.zone, true));
    case 'zone:leave': return keep(zoneChanged(state, event.zone, false));
    case 'ui:blocking': return keep({ ...withFlag(state, 'uiBlocking', event.on), cooldown: event.on ? state.cooldown : STORY.cooldownAfterUi });
    case 'yard:entered': return state.beat === 'road' ? go(state, 'yard', { type: 'say', textId: 'yard.first' }) : keep(state);
    // Aki a kapu észlelése nélkül kerülne be, annál a két lépés egyszerre telik el.
    case 'plant:entered': return state.beat === 'road' || state.beat === 'yard' ? go(state, 'lamps') : keep(state);
    case 'gate:tried': return state.beat === 'road' ? keep(state) : { state, commands: [{ type: 'say', textId: 'yard.back' }] };
    case 'shaft:tried': return { state, commands: [{ type: 'say', textId: 'shaft.closed' }] };
    case 'sight': return once(state, `seen.${event.id}`, SIGHTS[event.id]);
    case 'compressor': return keep({ ...withFlag(state, 'atPipe', event.inside), armedSeconds: 0 });
    case 'sequence:done': return keep(state);
    case 'tick': return tick(state, event.dt, event.talking);
  }
}

/** Ami egyszer történik meg: jelzőt kap, és ment. */
function once(state: Story4State, flag: string, textId: string): Story4Result {
  if (state.flags[flag]) return keep(state);
  return { state: { ...withFlag(state, flag, true), idleSeconds: 0 }, commands: [{ type: 'say', textId }, { type: 'save' }] };
}

function foundClue(state: Story4State, { id }: Extract<Story4Event, { type: 'clue:found' }>): Story4Result {
  if (state.clues.includes(id)) return keep(state);
  return { state: { ...state, clues: [...state.clues, id], idleSeconds: 0 }, commands: [{ type: 'say', textId: `clue.${id}.say` }, { type: 'save' }] };
}

function tick(prev: Story4State, dt: number, talking?: boolean): Story4Result {
  const state = passed(prev, dt, talking), commands: Story4Command[] = [];
  if (state.beat === 'end') return { state, commands };
  const reached = (at: number) => state.beat === 'road' && prev.beatSeconds < at && state.beatSeconds >= at;
  if (reached(C.startLine)) commands.push({ type: 'say', textId: 'road.start' });
  if (reached(C.thinkLine)) commands.push({ type: 'say', textId: 'road.think' });
  if (state.flags['uiBlocking']) return { state, commands };
  const before = state.idleSeconds, hint = hintOf4(state);
  state.idleSeconds += dt;
  if (hint && before < C.hintSay && state.idleSeconds >= C.hintSay) commands.push({ type: 'say', textId: hint });
  // Átmeneti vég az M24-ig: aki az üzemépületet bejárta, annál a kompresszorházban ér véget a fejezet.
  if (state.beat === 'lamps' && state.flags['atPipe'] && !talking) {
    state.armedSeconds += dt;
    if (state.armedSeconds >= C.compressorStay) return go(state, 'end', ...commands);
  }
  return { state, commands };
}

function go(state: Story4State, beat: Beat4Id, ...commands: Story4Command[]): Story4Result {
  return { state: { ...state, beat, beatSeconds: 0, idleSeconds: 0, armedSeconds: 0 }, commands: [...commands, { type: 'save' }] };
}
