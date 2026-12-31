import { CHAPTER4 as C, STORY } from '../../config';
import { REQUIRED_CLUES } from '../chapter1/clues';
import { REQUIRED2 } from '../chapter2/clues';
import type { Story3State } from '../chapter3/types';
import { passed, withFlag, withoutPresence, zoneChanged } from '../common';
import { helpOf, hintOf4, officeDone, puzzleOf, REQUIRED3, REQUIRED_LAMPS, solved } from './clues';
import { isForged } from './puzzles/lampBook';
import { judgeChamber } from './puzzles/mineMap';
import { freshSwitches, parseSwitches, type SwitchId, turn } from './puzzles/power';
import { ALIVE, rounds, type SignalId } from './puzzles/signals';
import { judgeTag } from './puzzles/tagBoard';
import { parseCounter, parseHeard, REQUIRED_PARTS, type TapePartId } from './puzzles/tape';
import { type TheoryId, theoryOf } from './puzzles/theory';
import { begun, freshTrial, missed, parseTrial, type Trial, waited } from './puzzles/trial';
import { type Beat4Id, BEAT4_IDS, PUZZLE_IDS, type PuzzleId, type Sight4, type Story4Command, type Story4Event, type Story4Result, type Story4State } from './types';

const SIGHTS: Readonly<Record<Sight4, string>> = { plow: 'road.plow', helmets: 'lamps.first', seal: 'dispatch.seal', shelf: 'dispatch.shelf', tower: 'lamp.window' };
const say = (textId: string): Story4Command => ({ type: 'say', textId });
/** Már járnak a szivattyúk. */
export const pumping = (beat: Beat4Id): boolean => BEAT4_IDS.indexOf(beat) >= BEAT4_IDS.indexOf('pumps');
const keep = (state: Story4State): Story4Result => ({ state, commands: [] });
const trials = (of: (id: PuzzleId) => Trial) => Object.fromEntries(PUZZLE_IDS.map((id) => [id, of(id)])) as Record<PuzzleId, Trial>;

/** A 3. fejezet végéről minden megtalált nyommal, a menüből kezdve a kötelezőkkel, jelzők nélkül. */
export function initialChapter4(from?: Story3State): Story4State {
  return {
    chapter: 4, beat: 'road', clues: [...(from?.clues ?? [...REQUIRED_CLUES, ...REQUIRED2, ...REQUIRED3])], flags: {}, asked: [...(from?.asked ?? [])],
    puzzles: trials(freshTrial), switches: freshSwitches(), heard: [], counter: C.tape.start,
    playSeconds: from?.playSeconds ?? 0, beatSeconds: 0, idleSeconds: 0, armedSeconds: 0, cooldown: 0,
  };
}

/** Kezdéskor és betöltés után egyszer kell végrehajtani. */
export function resumeChapter4(saved: Story4State): Story4Result {
  const state: Story4State = { ...withFlag(withoutPresence(saved), 'atPipe', false), asked: [...saved.asked], puzzles: trials((id) => parseTrial(saved.puzzles?.[id])), switches: parseSwitches(saved.switches), heard: parseHeard(saved.heard), counter: parseCounter(saved.counter) };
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
    case 'gate:tried': return state.beat === 'road' ? keep(state) : { state, commands: [say(whyStay(state))] };
    case 'shaft:tried': return { state, commands: [{ type: 'say', textId: 'shaft.closed' }] };
    case 'sight': return once(state, `seen.${event.id}`, SIGHTS[event.id]);
    case 'dispatch:tried': return state.beat === 'lamps' ? { state, commands: [say('dispatch.notYet')] } : keep(state);
    case 'board:looked': return { state: attend(state, 'board'), commands: [say('board.look')] };
    case 'photo:aligned': return once(attend(state, 'board'), 'aligned', 'board.photo');
    case 'tag:picked': return picked(state, event.number);
    case 'book:opened': return opened(state, event.id);
    case 'row:marked':
      if (state.clues.includes('lampBook')) return keep(state);
      return isForged(event.row) ? foundClue(state, { type: 'clue:found', id: 'lampBook' }) : miss(state, 'lampBook', 'lampBook.wrong');
    case 'photo:compared': return once(state, 'compared', 'guardBook.photo');
    case 'switch:turned': return switched(state, event.id);
    case 'recorder:used': return usedRecorder(state);
    case 'recorder:left': return keep({ ...state, counter: parseCounter(event.at) });
    case 'tape:noise': return state.clues.includes('tape') ? keep(state) : miss(state, 'tape', 'tape.noise');
    case 'tape:heard': return heardPart(state, event.id);
    case 'tape:recorded': return !state.clues.includes('tape') && REQUIRED_PARTS.every((id) => state.heard.includes(id)) ? foundClue(state, { type: 'clue:found', id: 'tape' }) : keep(state);
    case 'chamber:marked':
      if (state.clues.includes('mineMap')) return keep(state);
      return judgeChamber(event.id) ? foundClue(state, { type: 'clue:found', id: 'mineMap' }) : miss(state, 'mineMap', `mineMap.${event.id}`);
    case 'theory': return concluded(state, event.id);
    case 'container:tried': return pumping(state.beat) ? keep(state) : { state, commands: [say('office.notYet')] };
    case 'pumps:tried': return pumping(state.beat) ? { state, commands: [say('pumps.door')] } : keep(state);
    case 'office:entered': return state.beat === 'pumps' && state.flags['pumps.go'] ? go(state, 'office') : keep(state);
    case 'cassette:looked': return state.flags['cassette'] ? keep(state) : once(attend(state, 'cassette'), 'cassetteSeen', 'cassette.look');
    case 'cassette:tried':
      if (state.flags['cassette']) return keep(state);
      return event.code ? miss(state, 'cassette', `cassette.${event.code}`) : keep(attend(state, 'cassette', missed));
    case 'cassette:opened': return once(attend(state, 'cassette'), 'cassette', 'cassette.open');
    case 'plan:read':
      if (state.clues.includes('floodPlan')) return keep(state);
      return judgeChamber(event.id) ? foundClue(state, { type: 'clue:found', id: 'floodPlan' }) : { state, commands: [say('floodPlan.wrong')] };
    case 'gabor:met': return state.beat === 'office' && officeDone(state) ? go(state, 'gabor') : keep(state);
    case 'gabor:gone': {
      if (state.beat !== 'chase' && state.beat !== 'signal') return keep(withFlag(state, 'plowGone', true));
      const told = once(state, 'plowGone', 'signal.plow'), [line, ...rest] = told.commands;
      // Aki kint várta ki, annak azt is megmondja, hová menjen.
      return state.beat === 'chase' && line ? { state: told.state, commands: [line, say('hint.gone'), ...rest] } : told;
    }
    case 'question:answered': return state.asked.includes(event.id) ? keep(state) : keep({ ...state, asked: [...state.asked, event.id], idleSeconds: 0 });
    case 'crash': return state.beat === 'gabor' ? once(state, 'crashed', 'caption.crash') : keep(state);
    case 'gabor:out': return state.beat === 'gabor' && state.flags['crashed'] ? keep({ ...withFlag(state, 'free', true), idleSeconds: 0 }) : keep(state);
    case 'office:left': return state.beat === 'gabor' && state.flags['free'] ? go(state, 'chase') : keep(state);
    case 'lamp:seen': return event.lured ? once(withFlag(state, 'helped', true), 'lured', 'chase.lamp') : keep(withFlag(state, 'helped', true));
    case 'compressor':
      if (event.inside && state.beat === 'chase') return go(withFlag(state, 'atPipe', true), 'signal');
      // A `signal` lépésben az `armedSeconds` a jelenet órája: ott folytatódik, ahol abbamaradt.
      return keep({ ...withFlag(state, 'atPipe', event.inside), armedSeconds: state.beat === 'signal' ? state.armedSeconds : 0 });
    case 'signals:seen': return listening(state) ? once(state, 'signalsSeen', 'signal.board') : keep(state);
    case 'signal:picked': return pointed(state, event.id);
    case 'sequence:done': return keep(state);
    case 'tick': return tick(state, event.dt, event.talking);
  }
}

/** A kapunál: miért nem mehet még haza, és mi a teendője. */
function whyStay({ beat, clues, flags }: Story4State): string {
  if (beat === 'chase' || beat === 'gabor' || beat === 'signal') return flags['plowGone'] ? 'hint.gone' : 'yard.chase';
  return !clues.includes('gateKey') ? 'yard.back' : clues.includes('floodPlan') ? 'yard.cassette' : 'yard.plan';
}

/** Már hallotta a kopogást, de a jelét még keresi. */
export const listening = (s: Story4State): boolean => s.beat === 'signal' && !s.clues.includes('signals') && s.armedSeconds >= C.signal.hear;
const pointed = (state: Story4State, id: SignalId): Story4Result => (!listening(state) ? keep(state) : id === ALIVE ? foundClue(state, { type: 'clue:found', id: 'signals' }) : { state, commands: [say('signal.wrong')] });

/** SPEC-4 8.7: a kompresszorházban. Az óra csendben indul, amikor a hókotró már elment; a felismerés után elölről számol. */
function signal(prev: Story4State, dt: number, talking: boolean): Story4Result {
  const S = C.signal, found = prev.clues.includes('signals'), was = prev.armedSeconds;
  if (!prev.flags['plowGone'] || (!found && !prev.flags['atPipe']) || (!found && was === 0 && talking)) return keep(prev);
  const now = was + dt, state: Story4State = { ...prev, armedSeconds: now }, commands: Story4Command[] = [], reached = (at: number) => was < at && now >= at;
  if (found) {
    if (reached(S.say)) commands.push(say('clue.signals.say'));
    if (reached(S.end)) commands.push(say('signal.end'));
    return now >= S.cut ? go(state, 'end', ...commands) : { state, commands };
  }
  const round = rounds(now);
  if (round > rounds(was) && (round - 1) % S.caption === 0 && (round === 1 || !talking)) commands.push(say('caption.signal'));
  if (reached(S.hear)) commands.push(say('signal.hear'));
  return now >= S.hear + S.limit ? foundClue(state, { type: 'clue:found', id: 'signals' }) : { state, commands };
}

/** Ami egyszer történik meg: jelzőt kap, és ment. */
function once(state: Story4State, flag: string, textId: string): Story4Result {
  if (state.flags[flag]) return keep(state);
  return { state: { ...withFlag(state, flag, true), idleSeconds: 0 }, commands: [{ type: 'say', textId }, { type: 'save' }] };
}

const attend = (state: Story4State, id: PuzzleId, change: (t: Trial) => Trial = begun): Story4State => (solved(state, id) ? { ...state, focus: id } : { ...state, focus: id, puzzles: { ...state.puzzles, [id]: change(state.puzzles[id]) } });
/** Rossz válasz: Dani megmondja, miért nem lehet az. */
const miss = (state: Story4State, id: PuzzleId, textId: string): Story4Result => ({ state: attend(state, id, missed), commands: [say(textId)] });

/** A múlt táblájára mutatott. Aki már tudja a nevet, annál a többi szám sem kérdés. */
function picked(state: Story4State, number: number): Story4Result {
  if (state.clues.includes('board')) return keep(state);
  const verdict = judgeTag(number);
  return verdict === 'found' ? foundClue(state, { type: 'clue:found', id: 'board' }) : miss(state, 'board', `board.${verdict}`);
}

function opened(state: Story4State, id: Extract<Story4Event, { type: 'book:opened' }>['id']): Story4Result {
  if (id === 'guardBook') return foundClue(state, { type: 'clue:found', id });
  if (id === 'eventLog') return once(attend(state, 'tape'), 'logRead', 'dispatch.log');
  return state.clues.includes(id) ? keep(state) : id === 'mineMap' ? once(attend(state, id), 'mapSeen', 'mineMap.look') : once(attend(state, id), 'read', 'lampBook.look');
}

/** A szalag felvétele után a tábla marad, ahogy van; amikor már mennek a szivattyúk, Dani megmondja, miért hiába próbálná. */
function switched(state: Story4State, id: SwitchId): Story4Result {
  if (pumping(state.beat)) return { state, commands: [say('power.pumps')] };
  if (state.clues.includes('tape')) return keep(state);
  const { switches, verdict } = turn(state.switches, id);
  if (verdict !== 'ok') return miss(state, 'power', `power.${verdict}`);
  const next: Story4State = { ...attend(state, 'power'), switches };
  if (!switches.machines) return { state: next, commands: [{ type: 'save' }] };
  const told = once(next, 'powered', 'power.done');
  return told.commands.length ? told : { state: next, commands: [{ type: 'save' }] };
}

/** Egyszerre több mondat is járhat hozzá: megtalálta, de nincs áram; vagy a naplóból már ki tudja számolni a többit. */
function usedRecorder(from: Story4State): Story4Result {
  const found = once(from, 'reelSeen', 'dispatch.reel'), { state } = found;
  if (!state.switches.machines) return { state: attend(state, 'power'), commands: [...found.commands, say('power.look')] };
  const counted = state.flags['logRead'] ? once(attend(state, 'tape'), 'counted', 'dispatch.counter') : keep(attend(state, 'tape'));
  return { state: counted.state, commands: [...found.commands, ...counted.commands] };
}

function heardPart(state: Story4State, id: TapePartId): Story4Result {
  if (state.heard.includes(id)) return keep(state);
  const next: Story4State = { ...attend(state, 'tape', (t) => ({ ...begun(t), seconds: 0 })), heard: parseHeard([...state.heard, id]), idleSeconds: 0 };
  return { state: next, commands: [...(REQUIRED_PARTS.includes(id) ? [say(`tape.after${id}`)] : []), { type: 'save' }] };
}

/** A választás megmarad: a fejezet végén Dani ehhez mérten gondolkodik. */
const concluded = (state: Story4State, id: TheoryId): Story4Result => (state.clues.includes('tape') && !theoryOf(state.flags) ? once(state, `theory.${id}`, `theory.${id}.after`) : keep(state));
/** Minden megvan, ami után Gábor elindulhat. */
const upstairsDone = (s: Story4State): boolean => s.clues.includes('tape') && s.clues.includes('mineMap') && theoryOf(s.flags) !== undefined;

function foundClue(state: Story4State, { id }: Extract<Story4Event, { type: 'clue:found' }>): Story4Result {
  if (state.clues.includes(id)) return keep(state);
  // A kopogás előbb megismétlődik, Dani csak utána mondja ki (`signal`).
  if (id === 'signals') return { state: { ...state, clues: [...state.clues, id], idleSeconds: 0, armedSeconds: 0 }, commands: [{ type: 'save' }] };
  // A szalagról a részek után már mindent elmondott. Ottó feljegyzését ahhoz méri, amit addig Papáról gondolt.
  const next: Story4State = { ...state, clues: [...state.clues, id], idleSeconds: 0 }, theory = theoryOf(state.flags), line = id === 'tape' ? [] : [say(`clue.${id}.say`), ...(id === 'ottoNote' && theory ? [say(`ottoNote.${theory}`)] : [])];
  // Idelent minden kiderült: jöhet az emelet.
  if (state.beat === 'lamps' && REQUIRED_LAMPS.every((c) => next.clues.includes(c))) return go(next, 'dispatch', ...line);
  return { state: next, commands: [...line, { type: 'save' }] };
}

function tick(prev: Story4State, dt: number, talking?: boolean): Story4Result {
  const state = passed(prev, dt, talking), commands: Story4Command[] = [];
  if (state.beat === 'end') return { state, commands };
  const reached = (at: number, beat: Beat4Id = 'road') => state.beat === beat && prev.beatSeconds < at && state.beatSeconds >= at;
  if (reached(C.startLine)) commands.push({ type: 'say', textId: 'road.start' });
  if (reached(C.thinkLine)) commands.push({ type: 'say', textId: 'road.think' });
  // SPEC-4 8.4: a képet és a hangokat a `MineStage` ugyanerről az óráról játssza.
  if (reached(C.pumps.rumble, 'pumps')) commands.push(say('caption.pumps'));
  if (reached(C.pumps.line, 'pumps')) commands.push(say('pumps.start'));
  if (reached(C.pumps.knock, 'pumps')) commands.push(say('caption.signal'));
  if (reached(C.pumps.go, 'pumps')) { const told = once(state, 'pumps.go', 'pumps.go'); return { state: told.state, commands: [...commands, ...told.commands] }; }
  if (reached(C.chase.hint, 'chase')) commands.push(say('hint.chase'));
  // A rejtvény ideje nyitott könyv és elővett fénykép mellett is telik: épp olyankor próbálkozik.
  const puzzle = puzzleOf(state);
  if (puzzle) {
    const { trial, help } = waited(state.puzzles[puzzle], dt, talking === true);
    state.puzzles = { ...state.puzzles, [puzzle]: trial };
    if (help) commands.push(say(helpOf(puzzle, help)));
  }
  // Beszéd, olvasás és magnózás közben nem indul a következő jelenet, és utána elölről telik a türelmi idő.
  if (state.beat === 'dispatch') {
    state.armedSeconds = upstairsDone(state) && !talking && !state.flags['uiBlocking'] ? state.armedSeconds + dt : 0;
    if (state.armedSeconds >= C.pumps.grace) return go(state, 'pumps', ...commands);
  }
  // SPEC-4 8.5: az utolsó tárgy után Gábor elindul a konténerhez.
  if (state.beat === 'office') {
    state.armedSeconds = officeDone(state) && !state.flags['uiBlocking'] ? state.armedSeconds + dt * (talking ? C.gabor.meanwhile : 1) : 0;
    if (state.armedSeconds >= C.gabor.after) return go(state, 'gabor', ...commands);
  }
  if (state.flags['uiBlocking']) return { state, commands };
  if (state.beat === 'dispatch' && !talking && !state.flags['waiting']) { const told = once(state, 'waiting', 'dispatch.wait'); return { state: told.state, commands: [...commands, ...told.commands] }; }
  const before = state.idleSeconds, hint = hintOf4(state);
  state.idleSeconds += dt;
  if (hint && before < C.hintSay && state.idleSeconds >= C.hintSay) commands.push({ type: 'say', textId: hint });
  if (state.beat === 'signal') { const scene = signal(state, dt, talking === true); return { state: scene.state, commands: [...commands, ...scene.commands] }; }
  return { state, commands };
}

function go(state: Story4State, beat: Beat4Id, ...commands: Story4Command[]): Story4Result {
  return { state: { ...state, beat, beatSeconds: 0, idleSeconds: 0, armedSeconds: 0 }, commands: [...commands, { type: 'save' }] };
}
