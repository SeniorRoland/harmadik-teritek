import { STORY, WINDOW_CALL } from '../config';
import { REQUIRED_CLUES } from './chapter1/clues';
import type { BeatId, ClueId, StoryCommand, StoryReducer, StoryResult, StoryState } from './types';

/** Zónák, amelyekről tudni kell, hogy a játékos bennük van-e. */
const ZONE_FLAGS: Readonly<Record<string, string>> = { living: 'inLiving', livingWindow: 'atWindow' };

export function initialStory(): StoryState {
  return {
    beat: 'intro', clues: [], flags: {}, playSeconds: 0,
    beatSeconds: 0, idleSeconds: 0, armedSeconds: 0, cooldown: 0,
  };
}

/**
 * Új játéknál és betöltés után egyszer kell végrehajtani.
 * A félbehagyott jelenetet elölről indítja, a befejezettet nem ismétli.
 */
export function resumeStory(saved: StoryState): StoryResult {
  const state: StoryState = {
    ...saved, clues: [...saved.clues],
    flags: { ...saved.flags, uiBlocking: false, outdoors: false, atWindow: false, inLiving: false, figureSeen: false },
  };
  const commands: StoryCommand[] = [
    { type: 'setRadio', on: !['aftermath', 'reflection', 'end'].includes(state.beat) },
  ];
  const sequence = sequenceOf(state.beat);
  if (sequence && !(state.beat === 'rumble' && state.flags['rumbleDone'])) {
    commands.push({ type: 'playSequence', id: sequence });
  }
  return { state, commands };
}

export const reduceStory: StoryReducer = (state, event) => {
  switch (event.type) {
    case 'clue:found': return foundClue(state, event.id);
    case 'zone:enter': return enteredZone(state, event.zone);
    case 'zone:leave':
      if (event.zone === 'house') return keep(withFlag(state, 'outdoors', true));
      return event.zone in ZONE_FLAGS ? keep(withFlag(state, ZONE_FLAGS[event.zone]!, false)) : keep(state);
    case 'sequence:done': return finishedSequence(state, event.id);
    case 'ui:blocking':
      return keep({
        ...withFlag(state, 'uiBlocking', event.on),
        cooldown: event.on ? state.cooldown : STORY.cooldownAfterUi,
      });
    case 'tick': return tick(state, event.dt);
  }
};

function foundClue(state: StoryState, id: ClueId): StoryResult {
  if (state.beat === 'end' || state.clues.includes(id)) return keep(state);
  return {
    state: { ...state, clues: [...state.clues, id], idleSeconds: 0 },
    commands: [{ type: 'say', textId: `clue.${id}.say` }, { type: 'save' }],
  };
}

function enteredZone(state: StoryState, zone: string): StoryResult {
  if (zone === 'house' && state.beat === 'approach') return go(withFlag(state, 'outdoors', false), 'explore');
  if (zone === 'house') return keep(withFlag(state, 'outdoors', false));
  if (zone in ZONE_FLAGS) return keep(withFlag(state, ZONE_FLAGS[zone]!, true));
  return keep(state);
}

function finishedSequence(state: StoryState, id: string): StoryResult {
  if (id !== sequenceOf(state.beat)) return keep(state);
  switch (state.beat) {
    case 'intro': return go(state, 'approach');
    case 'rumble':
      return { state: withFlag(state, 'rumbleDone', true), commands: [{ type: 'save' }] };
    case 'knock': {
      const next = go(withFlag(state, 'knocked', true), 'aftermath');
      return { state: next.state, commands: [{ type: 'setRadio', on: false }, ...next.commands] };
    }
    case 'reflection': return go(state, 'end');
    default: return keep(state);
  }
}

function tick(prev: StoryState, dt: number): StoryResult {
  if (prev.beat === 'end') return keep(prev);
  const state: StoryState = {
    ...prev,
    playSeconds: prev.playSeconds + dt,
    beatSeconds: prev.beatSeconds + dt,
    cooldown: Math.max(0, prev.cooldown - dt),
  };
  if (state.flags['uiBlocking']) return keep(state);

  if (state.beat === 'aftermath') return callToWindow(prev.beatSeconds, state, dt);
  const searching = state.beat === 'explore' || state.beat === 'rumble';
  if (!searching) return keep(state);
  state.idleSeconds = prev.idleSeconds + dt;

  if (state.beat === 'explore' && canRumble(state)) {
    state.armedSeconds = prev.armedSeconds + dt;
    if (state.armedSeconds >= STORY.rumbleDelay && state.cooldown === 0 && !state.flags['outdoors']) return go(state, 'rumble');
  }
  if (state.beat === 'rumble' && canKnock(state)) return go(state, 'knock');

  return { state, commands: hints(prev.idleSeconds, state) };
}

function canRumble(s: StoryState): boolean {
  return s.clues.length >= STORY.rumbleMinClues && s.clues.includes('table');
}

function canKnock(s: StoryState): boolean {
  // Az udvarról nem hallatszana: megvárja, amíg a játékos bemegy.
  if (s.flags['outdoors']) return false;
  if (!s.flags['rumbleDone'] || s.cooldown > 0 || s.beatSeconds < STORY.knockMinAfterRumble) return false;
  if (missingRequired(s) !== undefined) return false;
  return s.clues.length >= STORY.knockMinClues || s.idleSeconds >= STORY.knockFallbackIdle;
}

function hints(before: number, s: StoryState): StoryCommand[] {
  const clue = missingRequired(s);
  if (!clue) return [];
  const crossed = (limit: number) => before < limit && s.idleSeconds >= limit;
  const out: StoryCommand[] = [];
  if (crossed(STORY.hintSay)) out.push({ type: 'say', textId: `hint.${clue}` });
  if (crossed(STORY.hintSound)) out.push({ type: 'hintSound', clue });
  if (crossed(STORY.hintNotebook)) out.push({ type: 'hintNotebook', clue });
  return out;
}

/**
 * A koppanás után megreccsen a jég a nappali ablakán. Aki a nappaliból nézi, egy alakot lát az üvegben,
 * és csak utána, az ablakhoz lépve derül ki, ki az.
 */
function callToWindow(before: number, state: StoryState, dt: number): StoryResult {
  const { delay, line, repeat, look } = WINDOW_CALL;
  const commands: StoryCommand[] = [];
  /** Hányszor telt le eddig az időköz az első alkalom óta. */
  const times = (seconds: number, first: number) => Math.floor((seconds - first) / repeat);
  const passed = (first: number) => state.beatSeconds >= first && times(state.beatSeconds, first) > times(before, first);
  if (passed(delay)) commands.push({ type: 'windowCall' });

  const { inLiving, atWindow, figureSeen } = state.flags;
  if (inLiving && state.beatSeconds >= delay + line && (!figureSeen || passed(delay + line))) {
    commands.push({ type: 'say', textId: 'window.figure' });
    if (!figureSeen) return { state: { ...withFlag(state, 'figureSeen', true), armedSeconds: 0 }, commands };
  }
  if (figureSeen) state.armedSeconds += dt;
  if (!figureSeen || !atWindow || state.armedSeconds < look || !state.clues.includes('photo')) return { state, commands };
  const next = go(state, 'reflection');
  return { state: next.state, commands: [...commands, ...next.commands] };
}

function missingRequired(s: StoryState): ClueId | undefined {
  return REQUIRED_CLUES.find((c) => !s.clues.includes(c));
}

function sequenceOf(beat: BeatId): string | undefined {
  return beat === 'intro' || beat === 'rumble' || beat === 'knock' || beat === 'reflection' ? beat : undefined;
}

function go(state: StoryState, beat: BeatId): StoryResult {
  const commands: StoryCommand[] = [];
  const sequence = sequenceOf(beat);
  if (sequence) commands.push({ type: 'playSequence', id: sequence });
  commands.push({ type: 'save' });
  return { state: { ...state, beat, beatSeconds: 0, armedSeconds: 0 }, commands };
}

function withFlag(state: StoryState, flag: string, on: boolean): StoryState {
  return { ...state, flags: { ...state.flags, [flag]: on } };
}

function keep(state: StoryState): StoryResult {
  return { state, commands: [] };
}
