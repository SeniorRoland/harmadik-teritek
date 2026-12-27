import { CHAPTER2 as C, GABOR, GARDEN, STORY } from '../../config';
import { passed, withFlag, withoutPresence, zoneChanged } from '../common';
import { CLUE_IDS, type StoryState } from '../types';
import { hintOf } from './clues';
import { questionOf } from './dialogues';
import { type Beat2Id, MEASURED, type PrintKind, type Story2Command, type Story2Event, type Story2Result, type Story2State } from './types';

const keep = (state: Story2State): Story2Result => ({ state, commands: [] });

/** Az 1. fejezet végéről a megtalált nyomokkal, a menüből kezdve mindegyikkel. */
export function initialChapter2(from?: StoryState): Story2State {
  return {
    chapter: 2, beat: 'call', clues: [...(from?.clues ?? CLUE_IDS)], flags: { knocked: true }, asked: [],
    playSeconds: from?.playSeconds ?? 0, beatSeconds: 0, idleSeconds: 0, armedSeconds: 0, cooldown: 0,
  };
}

/** Kezdéskor és betöltés után egyszer kell végrehajtani. A félbehagyott jelenet elölről indul. */
export function resumeChapter2(saved: Story2State): Story2Result {
  const state: Story2State = { ...withoutPresence(saved), asked: [...saved.asked] };
  // Aki útközben mentett, annál Marci bácsi újra elindul.
  state.flags = { ...state.flags, calling: false, approaching: false, atDoor: false };
  // Aki a két mérés után, az összevetés előtt lépett ki, az egyiket újra elvégzi, különben a nyom elveszne.
  if (measuredBoth(state) && !state.clues.includes('bootPrint')) state.flags[MEASURED.marci] = false;
  const commands: Story2Command[] = [{ type: 'setRadio', on: false }];
  if (state.beat === 'call' && state.beatSeconds === 0) commands.push({ type: 'save' });
  if (state.beat === 'doorbell') { state.beatSeconds = 0; commands.push({ type: 'ring' }); }
  if (state.beat === 'marci' && !state.flags['arrived']) commands.push({ type: 'playSequence', id: 'arrival' });
  if (state.beat === 'gabor' && !state.flags['gaborIn']) commands.push({ type: 'playSequence', id: 'visit' });
  if (state.beat === 'gabor' && state.asked.includes('g.end')) commands.push({ type: 'playSequence', id: 'leave' });
  if (state.beat === 'lamp') commands.push({ type: 'playSequence', id: 'lamp' });
  return { state, commands };
}

export function reduceChapter2(state: Story2State, event: Story2Event): Story2Result {
  switch (event.type) {
    case 'clue:found': return foundClue(state, event.id);
    case 'zone:enter': return keep(zoneChanged(state, event.zone, true));
    case 'zone:leave': return keep(zoneChanged(state, event.zone, false));
    case 'ui:blocking': return keep({ ...withFlag(state, 'uiBlocking', event.on), cooldown: event.on ? state.cooldown : STORY.cooldownAfterUi });
    case 'phone:used':
      if (state.beat !== 'call' || state.flags['calling']) return keep(state);
      return { state: withFlag(state, 'calling', true), commands: [{ type: 'playSequence', id: 'call' }] };
    case 'door:opened':
      if (state.beat !== 'doorbell' || event.id !== 'front') return keep(state);
      return go(state, 'marci', { type: 'playSequence', id: 'arrival' });
    case 'visitor:atDoor': return state.beat === 'alone' ? keep(withFlag(state, 'atDoor', true)) : keep(state);
    case 'visitor:met':
      if (state.beat !== 'alone') return keep(state);
      return go(state, 'marci', { type: 'playSequence', id: 'arrival' });
    case 'coat:taken': return state.flags['coat'] ? keep(state) : { state: { ...withFlag(state, 'coat', true), idleSeconds: 0 }, commands: [{ type: 'save' }] };
    case 'print:measured': return measured(state, event.print);
    case 'sequence:done': return finished(state, event.id);
    case 'question:answered': return answered(state, event.id);
    case 'tick': return tick(state, event.dt, event.talking);
  }
}

function foundClue(state: Story2State, id: Story2State['clues'][number]): Story2Result {
  if (state.beat === 'end' || state.clues.includes(id)) return keep(state);
  return { state: { ...state, clues: [...state.clues, id], idleSeconds: 0 }, commands: [{ type: 'say', textId: `clue.${id}.say` }, { type: 'save' }] };
}

const measuredBoth = (s: Story2State): boolean => s.flags[MEASURED.old] === true && s.flags[MEASURED.marci] === true;

/** A csizmák mérése közül az első a csorbát mondja ki, a második hasonlít, bármelyik nyommal kezdi. */
function measured(state: Story2State, print: PrintKind): Story2Result {
  if (state.flags[MEASURED[print]]) return keep(state);
  const next = { ...withFlag(state, MEASURED[print], true), idleSeconds: 0 };
  return { state: next, commands: [{ type: 'say', textId: print === 'own' ? 'measure.own' : measuredBoth(next) ? 'measure.marci' : 'measure.old' }, { type: 'save' }] };
}

function finished(state: Story2State, id: string): Story2Result {
  if (id === 'call' && state.beat === 'call') {
    // A nyomot a hívás utolsó mondata mondja ki, külön nem szól.
    return go({ ...withFlag(state, 'calling', false), clues: [...state.clues.filter((c) => c !== 'phoneCall'), 'phoneCall'] }, 'alone');
  }
  if (id === 'arrival' && state.beat === 'marci') return { state: { ...withFlag(state, 'arrived', true), idleSeconds: 0 }, commands: [{ type: 'save' }] };
  if (id === 'visit' && state.beat === 'gabor') return { state: { ...withFlag(state, 'gaborIn', true), idleSeconds: 0 }, commands: [{ type: 'save' }] };
  if (id === 'leave' && state.beat === 'gabor') return go(state, 'aloneAgain');
  if (id === 'lamp' && state.beat === 'lamp') return go(state, 'end');
  return keep(state);
}

function answered(state: Story2State, id: string): Story2Result {
  const q = questionOf(id);
  if (!q || state.asked.includes(id)) return keep(state);
  const next = { ...(q.sets ? withFlag(state, q.sets, true) : state), asked: [...state.asked, id], idleSeconds: 0 };
  if (id === 'g.end' && next.beat === 'gabor') return { state: next, commands: [{ type: 'playSequence', id: 'leave' }, { type: 'save' }] };
  return id === 'm.go' && next.beat === 'marci' ? go(next, 'search') : { state: next, commands: [{ type: 'save' }] };
}

function tick(prev: Story2State, dt: number, talking?: boolean): Story2Result {
  if (prev.beat === 'end') return keep(prev);
  const state = passed(prev, dt, talking), commands: Story2Command[] = [];
  const crossed = (limit: number) => prev.beatSeconds < limit && state.beatSeconds >= limit;
  if (state.beat === 'call' && !state.flags['calling'] && crossed(C.callLine)) commands.push({ type: 'say', textId: 'call.start' });
  if (state.beat === 'doorbell') {
    if (Math.floor(state.beatSeconds / C.ringEvery) > Math.floor(prev.beatSeconds / C.ringEvery)) commands.push({ type: 'ring' });
    if (crossed(C.callInAfter)) commands.push({ type: 'callIn' });
  }
  if (state.flags['uiBlocking'] || state.flags['calling']) return { state, commands };

  const before = state.idleSeconds, hint = hintOf(state);
  state.idleSeconds += dt;
  if (hint && before < C.hintSay && state.idleSeconds >= C.hintSay) commands.push({ type: 'say', textId: hint });
  if (state.beat === 'alone' && state.cooldown === 0 && !state.flags['outdoors']) {
    // Csak akkor indul el, amikor a játékos a házban van: így nem a szeme előtt bukkan fel.
    if (!state.flags['approaching'] && state.beatSeconds >= C.approachAt) return { state: withFlag(state, 'approaching', true), commands: [...commands, { type: 'approach' }] };
    if (state.flags['atDoor']) return go(state, 'doorbell', { type: 'ring' });
  }
  if (state.beat === 'search' && state.clues.includes('woodshed') && state.clues.includes('well')) {
    state.armedSeconds += dt;
    if (state.armedSeconds >= GABOR.after && state.cooldown === 0) return go(state, 'gabor', { type: 'playSequence', id: 'visit' });
  }
  if (state.beat === 'aloneAgain') {
    if (crossed(GARDEN.aloneLine)) commands.push({ type: 'say', textId: 'alone.again' });
    // A lámpa csak annak gyullad meg, aki láthatja: a nappaliból vagy az udvarról.
    const sees = state.flags['inLiving'] === true || state.flags['seesGarden'] === true;
    if (sees && state.beatSeconds >= GARDEN.after && state.cooldown === 0) return go(state, 'lamp', { type: 'playSequence', id: 'lamp' });
    // Aki máshol jár, azt az ablak reccsenése hívja.
    const calls = (s: Story2State) => Math.floor((s.beatSeconds - GARDEN.callAfter) / GARDEN.callEvery);
    if (!sees && state.beatSeconds >= GARDEN.callAfter && calls(state) > calls(prev)) commands.push({ type: 'windowCall' });
  }
  return { state, commands };
}

function go(state: Story2State, beat: Beat2Id, ...commands: Story2Command[]): Story2Result {
  return { state: { ...state, beat, beatSeconds: 0, idleSeconds: 0, armedSeconds: 0 }, commands: [...commands, { type: 'save' }] };
}
