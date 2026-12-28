import { CHAPTER3 as C, STORY } from '../../config';
import { REQUIRED_CLUES } from '../chapter1/clues';
import { REQUIRED2 } from '../chapter2/clues';
import type { Story2State } from '../chapter2/types';
import { passed, withFlag, withoutPresence, zoneChanged } from '../common';
import { hintOf3 } from './clues';
import type { Beat3Id, EveryClueId, Story3Command, Story3Event, Story3Result, Story3State } from './types';

const keep = (state: Story3State): Story3Result => ({ state, commands: [] });

/** A 2. fejezet végéről minden megtalált nyommal, a menüből kezdve a kötelezőkkel, jelzők nélkül. */
export function initialChapter3(from?: Story2State): Story3State {
  return {
    chapter: 3, beat: 'papers', clues: [...(from?.clues ?? [...REQUIRED_CLUES, ...REQUIRED2])], flags: {}, asked: [...(from?.asked ?? [])],
    playSeconds: from?.playSeconds ?? 0, beatSeconds: 0, idleSeconds: 0, armedSeconds: 0, cooldown: 0,
  };
}

/** Kezdéskor és betöltés után egyszer kell végrehajtani. */
export function resumeChapter3(saved: Story3State): Story3Result {
  const state: Story3State = { ...withoutPresence(saved), asked: [...saved.asked] };
  const commands: Story3Command[] = [{ type: 'setRadio', on: false }];
  if (state.beat === 'papers' && state.beatSeconds === 0) commands.push({ type: 'save' });
  return { state, commands };
}

export function reduceChapter3(state: Story3State, event: Story3Event): Story3Result {
  switch (event.type) {
    case 'clue:found': return foundClue(state, event.id);
    case 'zone:enter': return keep(zoneChanged(state, event.zone, true));
    case 'zone:leave': return keep(zoneChanged(state, event.zone, false));
    case 'ui:blocking': return keep({ ...withFlag(state, 'uiBlocking', event.on), cooldown: event.on ? state.cooldown : STORY.cooldownAfterUi });
    case 'ladder:pulled': return once(state, 'ladder');
    case 'attic:entered':
      // A telefon lámpája fent kapcsol be először, onnantól mindenhol használható.
      return state.beat === 'papers' ? go(withFlag(state, 'phone', true), 'attic', { type: 'say', textId: 'attic.first' }) : keep(state);
    case 'box:seen': return state.beat === 'attic' ? once(state, 'boxSeen', 'box.locked') : keep(state);
    case 'box:opened': return state.beat === 'attic' ? go(state, 'diary', { type: 'say', textId: 'box.open' }) : keep(state);
    case 'diary:remark': return state.beat === 'diary' ? once(state, event.id, `diary.${event.id}`) : keep(state);
    case 'sequence:done': return keep(state);
    case 'tick': return tick(state, event.dt, event.talking);
  }
}

/** Ami egyszer történik meg: jelzőt kap, és ment. */
function once(state: Story3State, flag: string, textId?: string): Story3Result {
  if (state.flags[flag]) return keep(state);
  return { state: { ...withFlag(state, flag, true), idleSeconds: 0 }, commands: [...(textId ? [{ type: 'say', textId } as const] : []), { type: 'save' }] };
}

function foundClue(state: Story3State, id: EveryClueId): Story3Result {
  if (state.beat === 'intruder' || state.clues.includes(id)) return keep(state);
  return { state: { ...state, clues: [...state.clues, id], idleSeconds: 0, armedSeconds: 0 }, commands: [{ type: 'say', textId: `clue.${id}.say` }, { type: 'save' }] };
}

function tick(prev: Story3State, dt: number, talking?: boolean): Story3Result {
  const state = passed(prev, dt, talking), commands: Story3Command[] = [];
  if (state.beat === 'intruder') return { state, commands };
  if (state.beat === 'papers' && prev.beatSeconds < C.startLine && state.beatSeconds >= C.startLine) commands.push({ type: 'say', textId: 'papers.start' }, { type: 'say', textId: 'papers.think' });
  if (state.flags['uiBlocking']) return { state, commands };

  const before = state.idleSeconds, hint = hintOf3(state);
  state.idleSeconds += dt;
  if (hint && before < C.hintSay && state.idleSeconds >= C.hintSay) commands.push({ type: 'say', textId: hint });
  if (state.beat === 'diary' && state.clues.includes('confession')) {
    state.armedSeconds += dt;
    if (state.armedSeconds >= C.intruderAfter && state.cooldown === 0) return go(state, 'intruder', ...commands);
  }
  return { state, commands };
}

function go(state: Story3State, beat: Beat3Id, ...commands: Story3Command[]): Story3Result {
  return { state: { ...state, beat, beatSeconds: 0, idleSeconds: 0, armedSeconds: 0 }, commands: [...commands, { type: 'save' }] };
}
