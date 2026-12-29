import { CHAPTER4 as C, STORY } from '../../config';
import { REQUIRED_CLUES } from '../chapter1/clues';
import { REQUIRED2 } from '../chapter2/clues';
import type { Story3State } from '../chapter3/types';
import { passed, withFlag, withoutPresence, zoneChanged } from '../common';
import { helpOf, hintOf4, puzzleOf, REQUIRED3, REQUIRED_LAMPS } from './clues';
import { isForged } from './puzzles/lampBook';
import { judgeTag } from './puzzles/tagBoard';
import { begun, freshTrial, missed, parseTrial, type Trial, waited } from './puzzles/trial';
import type { Beat4Id, PuzzleId, Sight4, Story4Command, Story4Event, Story4Result, Story4State } from './types';

const SIGHTS: Readonly<Record<Sight4, string>> = { plow: 'road.plow', helmets: 'lamps.first', seal: 'dispatch.seal' };
const say = (textId: string): Story4Command => ({ type: 'say', textId });
const keep = (state: Story4State): Story4Result => ({ state, commands: [] });

/** A 3. fejezet végéről minden megtalált nyommal, a menüből kezdve a kötelezőkkel, jelzők nélkül. */
export function initialChapter4(from?: Story3State): Story4State {
  return {
    chapter: 4, beat: 'road', clues: [...(from?.clues ?? [...REQUIRED_CLUES, ...REQUIRED2, ...REQUIRED3])], flags: {}, asked: [...(from?.asked ?? [])],
    puzzles: { lampBook: freshTrial(), board: freshTrial() },
    playSeconds: from?.playSeconds ?? 0, beatSeconds: 0, idleSeconds: 0, armedSeconds: 0, cooldown: 0,
  };
}

/** Kezdéskor és betöltés után egyszer kell végrehajtani. */
export function resumeChapter4(saved: Story4State): Story4Result {
  const state: Story4State = { ...withFlag(withoutPresence(saved), 'atPipe', false), asked: [...saved.asked], puzzles: { lampBook: parseTrial(saved.puzzles?.lampBook), board: parseTrial(saved.puzzles?.board) } };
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
    case 'dispatch:tried': return state.beat === 'lamps' ? { state, commands: [say('dispatch.notYet')] } : keep(state);
    case 'board:looked': return { state: attend(state, 'board'), commands: [say('board.look')] };
    case 'photo:aligned': return once(attend(state, 'board'), 'aligned', 'board.photo');
    case 'tag:picked': return picked(state, event.number);
    case 'book:opened': return event.id === 'guardBook' ? foundClue(state, { type: 'clue:found', id: 'guardBook' }) : state.clues.includes('lampBook') ? keep(state) : once(attend(state, 'lampBook'), 'read', 'lampBook.look');
    case 'row:marked':
      if (state.clues.includes('lampBook')) return keep(state);
      return isForged(event.row) ? foundClue(state, { type: 'clue:found', id: 'lampBook' }) : miss(state, 'lampBook', 'lampBook.wrong');
    case 'photo:compared': return once(state, 'compared', 'guardBook.photo');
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

const attend = (state: Story4State, id: PuzzleId, change: (t: Trial) => Trial = begun): Story4State => (state.clues.includes(id) ? state : { ...state, focus: id, puzzles: { ...state.puzzles, [id]: change(state.puzzles[id]) } });
/** Rossz válasz: Dani megmondja, miért nem lehet az. */
const miss = (state: Story4State, id: PuzzleId, textId: string): Story4Result => ({ state: attend(state, id, missed), commands: [say(textId)] });

/** A múlt táblájára mutatott. Aki már tudja a nevet, annál a többi szám sem kérdés. */
function picked(state: Story4State, number: number): Story4Result {
  if (state.clues.includes('board')) return keep(state);
  const verdict = judgeTag(number);
  return verdict === 'found' ? foundClue(state, { type: 'clue:found', id: 'board' }) : miss(state, 'board', `board.${verdict}`);
}

function foundClue(state: Story4State, { id }: Extract<Story4Event, { type: 'clue:found' }>): Story4Result {
  if (state.clues.includes(id)) return keep(state);
  const next: Story4State = { ...state, clues: [...state.clues, id], idleSeconds: 0 }, line = say(`clue.${id}.say`);
  // Idelent minden kiderült: jöhet az emelet.
  if (state.beat === 'lamps' && REQUIRED_LAMPS.every((c) => next.clues.includes(c))) return go(next, 'dispatch', line);
  return { state: next, commands: [line, { type: 'save' }] };
}

function tick(prev: Story4State, dt: number, talking?: boolean): Story4Result {
  const state = passed(prev, dt, talking), commands: Story4Command[] = [];
  if (state.beat === 'end') return { state, commands };
  const reached = (at: number) => state.beat === 'road' && prev.beatSeconds < at && state.beatSeconds >= at;
  if (reached(C.startLine)) commands.push({ type: 'say', textId: 'road.start' });
  if (reached(C.thinkLine)) commands.push({ type: 'say', textId: 'road.think' });
  // A rejtvény ideje nyitott könyv és elővett fénykép mellett is telik: épp olyankor próbálkozik.
  const puzzle = puzzleOf(state);
  if (puzzle) {
    const { trial, help } = waited(state.puzzles[puzzle], dt, talking === true);
    state.puzzles = { ...state.puzzles, [puzzle]: trial };
    if (help) commands.push(say(helpOf(puzzle, help)));
  }
  if (state.flags['uiBlocking']) return { state, commands };
  if (state.beat === 'dispatch' && !talking && !state.flags['waiting']) { const told = once(state, 'waiting', 'dispatch.wait'); return { state: told.state, commands: [...commands, ...told.commands] }; }
  const before = state.idleSeconds, hint = hintOf4(state);
  state.idleSeconds += dt;
  if (hint && before < C.hintSay && state.idleSeconds >= C.hintSay) commands.push({ type: 'say', textId: hint });
  // Átmeneti vég az M24-ig: aki az üzemépületet bejárta, annál a kompresszorházban ér véget a fejezet.
  if ((state.beat === 'lamps' || state.beat === 'dispatch') && state.flags['atPipe'] && !talking) {
    state.armedSeconds += dt;
    if (state.armedSeconds >= C.compressorStay) return go(state, 'end', ...commands);
  }
  return { state, commands };
}

function go(state: Story4State, beat: Beat4Id, ...commands: Story4Command[]): Story4Result {
  return { state: { ...state, beat, beatSeconds: 0, idleSeconds: 0, armedSeconds: 0 }, commands: [...commands, { type: 'save' }] };
}
