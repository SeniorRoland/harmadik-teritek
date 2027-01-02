import { CHAPTER5 as C, STORY } from '../../config';
import { REQUIRED_CLUES } from '../chapter1/clues';
import { REQUIRED2 } from '../chapter2/clues';
import { REQUIRED3 } from '../chapter4/clues';
import { parseHeard } from '../chapter4/puzzles/tape';
import type { Story4State } from '../chapter4/types';
import { passed, withFlag, withoutPresence, zoneChanged } from '../common';
import { hintOf5, REQUIRED4 } from './clues';
import type { AnnaAnswer, AnyKnownClueId, Beat5Id, Rescued, Story5Command, Story5Event, Story5Result, Story5State } from './types';

const say = (textId: string): Story5Command => ({ type: 'say', textId });
const keep = (state: Story5State): Story5Result => ({ state, commands: [] });
/** Amit Dani a 4. fejezetben gondolt vagy észrevett, és később is számít. */
const lasting = (flag: string): boolean => flag.startsWith('theory.') || flag === 'helped' || flag === 'compared';

/** A 4. fejezet végéről minden megtalált nyommal, a menüből kezdve a kötelezőkkel. */
export function initialChapter5(from?: Story4State): Story5State {
  return {
    chapter: 5, beat: 'arrive', clues: [...(from?.clues ?? [...REQUIRED_CLUES, ...REQUIRED2, ...REQUIRED3, ...REQUIRED4])],
    flags: Object.fromEntries(Object.entries(from?.flags ?? {}).filter(([flag]) => lasting(flag))), asked: [...(from?.asked ?? [])], heard: [...(from?.heard ?? [])],
    playSeconds: from?.playSeconds ?? 0, beatSeconds: 0, idleSeconds: 0, armedSeconds: 0, cooldown: 0,
  };
}

/** Kezdéskor és betöltés után egyszer kell végrehajtani. */
export function resumeChapter5(saved: Story5State): Story5Result {
  const state: Story5State = { ...withoutPresence(saved), asked: [...saved.asked], heard: parseHeard(saved.heard) };
  // A hívást a döntésig elölről kezdi.
  if (!state.anna) state.flags = { ...state.flags, askedHome: false };
  const commands: Story5Command[] = [{ type: 'setRadio', on: false }];
  if (state.beat === 'arrive' && state.beatSeconds === 0) commands.push({ type: 'save' });
  return { state, commands };
}

export function reduceChapter5(state: Story5State, event: Story5Event): Story5Result {
  const result = reduce(state, event);
  // A lefelé vezető jelenet közben nincs mentés: a legutóbbi a padlásé marad.
  return result.state.beat === 'down' ? { ...result, commands: result.commands.filter((c) => c.type !== 'save') } : result;
}

function reduce(state: Story5State, event: Story5Event): Story5Result {
  const { beat } = state;
  if (beat === 'end' && event.type !== 'tick') return keep(state);
  switch (event.type) {
    case 'clue:found': return foundClue(state, event.id);
    case 'zone:enter': return keep(zoneChanged(state, event.zone, true));
    case 'zone:leave': return keep(zoneChanged(state, event.zone, false));
    case 'ui:blocking': return keep({ ...withFlag(state, 'uiBlocking', event.on), cooldown: event.on ? state.cooldown : STORY.cooldownAfterUi });
    case 'house:entered': return beat === 'arrive' ? go(state, 'hall', say('hall.smoke')) : keep(state);
    case 'gabor:left': return gaborLeft(state);
    case 'street:seen': return beat === 'arrive' ? once(state, 'streetSeen', 'arrive.street') : keep(state);
    case 'phone:rang': return beat === 'hall' && !state.anna ? once(state, 'rang', 'hall.ring') : keep(state);
    case 'question:answered': return event.id === 'a.home' ? keep(withFlag(state, 'askedHome', true)) : keep(state);
    case 'anna:answered': return answered(state, event.answer);
    case 'call:ended': return state.anna && beat === 'hall' ? once(state, 'called', 'attic.go') : keep(state);
    case 'attic:entered': return beat === 'hall' && state.anna ? go(state, 'attic', say('attic.see')) : keep(state);
    case 'attic:left': return beat === 'attic' && state.rescued ? go(state, 'down') : keep(state);
    case 'thing:looked': return beat === 'attic' && !state.rescued ? once(state, `looked.${event.id}`, `look.${event.id}`) : keep(state);
    case 'thing:rescued': return rescue(state, event.id);
    case 'attic:lost': return state.rescued ? once(state, 'lost', 'attic.lost') : keep(state);
    case 'down:tried': return beat === 'attic' && !state.rescued ? { state, commands: [say('hint.rescue')] } : keep(state);
    case 'table:seen': return beat === 'arrive' ? keep(state) : once(state, 'tableSeen', 'hall.table');
    case 'gate:left': return once(state, 'gateLeft', 'gate.back');
    case 'back:tried': return { state, commands: [say('backDoor.fire')] };
    case 'cellar:tried': return beat === 'cellar' || beat === 'down' ? keep(state) : { state, commands: [say('cellar.notYet')] };
    case 'fainted': return { state, commands: [say('smoke.faint')] };
    case 'cellar:shut': return beat === 'cellar' ? go(state, 'end', say('cellar.end')) : keep(state);
    case 'sequence:done': return keep(state);
    case 'tick': return tick(state, event.dt, event.talking);
  }
}

/** Ami egyszer történik meg: jelzőt kap, és ment. */
function once(state: Story5State, flag: string, textId: string): Story5Result {
  if (state.flags[flag]) return keep(state);
  return { state: { ...withFlag(state, flag, true), idleSeconds: 0 }, commands: [say(textId), { type: 'save' }] };
}

/** Aki közben már bement a házba, annak a tűz fontosabb: ott nem szólal meg. */
function gaborLeft(state: Story5State): Story5Result {
  if (state.flags['gaborLeft']) return keep(state);
  const next = { ...withFlag(state, 'gaborLeft', true), idleSeconds: 0 };
  return { state: next, commands: state.beat === 'arrive' ? [say('arrive.after'), say('arrive.why'), { type: 'save' }] : [{ type: 'save' }] };
}

/** Az első döntés: nem változtatható meg, és rögtön ment. */
function answered(state: Story5State, anna: AnnaAnswer): Story5Result {
  if (state.beat !== 'hall' || state.anna) return keep(state);
  return { state: { ...state, anna, clues: [...state.clues, 'annaCall'], idleSeconds: 0 }, commands: [{ type: 'save' }] };
}

/** A második döntés: egyetlen tárgyat vihet magával, és rögtön ment. */
function rescue(state: Story5State, rescued: Rescued): Story5Result {
  if (state.beat !== 'attic' || state.rescued) return keep(state);
  return { state: { ...state, rescued, clues: [...state.clues, 'rescued'], idleSeconds: 0 }, commands: [say(`take.${rescued}`), { type: 'save' }] };
}

function foundClue(state: Story5State, id: AnyKnownClueId): Story5Result {
  if (state.clues.includes(id)) return keep(state);
  return { state: { ...state, clues: [...state.clues, id], idleSeconds: 0 }, commands: [say(`clue.${id}.say`), { type: 'save' }] };
}

function tick(prev: Story5State, dt: number, talking?: boolean): Story5Result {
  const state = passed(prev, dt, talking), commands: Story5Command[] = [];
  const reached = (at: number, beat: Beat5Id) => state.beat === beat && prev.beatSeconds < at && state.beatSeconds >= at;
  if (state.beat === 'end') return { state, commands };
  if (reached(C.lines.glow, 'arrive')) commands.push(say('arrive.glow'));
  if (reached(C.down.door, 'down')) commands.push(say('down.door'));
  if (reached(C.down.cellar, 'down')) return go(state, 'cellar', ...commands);
  if (state.flags['uiBlocking']) return { state, commands };
  const before = state.idleSeconds, hint = hintOf5(state);
  state.idleSeconds += dt;
  if (hint && before < C.hintSay && state.idleSeconds >= C.hintSay) commands.push(say(hint));
  return { state, commands };
}

function go(state: Story5State, beat: Beat5Id, ...commands: Story5Command[]): Story5Result {
  return { state: { ...state, beat, beatSeconds: 0, idleSeconds: 0, armedSeconds: 0 }, commands: [...commands, { type: 'save' }] };
}
