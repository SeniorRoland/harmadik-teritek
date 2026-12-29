import { CHAPTER4 } from '../../config';
import { clueLog3 } from '../chapter3/clues';
import type { Clue3Id, EveryClueId, Story3State } from '../chapter3/types';
import type { ClueLog } from '../ClueLog';
import { CLUE4_IDS, type Clue4Id, PUZZLE_IDS, type PuzzleId, type Story4State } from './types';

/** A 3. fejezet nyomai, amelyek nélkül nem érhetett véget. */
export const REQUIRED3: readonly Clue3Id[] = ['girlPhoto', 'diary', 'confession', 'pipe', 'twoPrints', 'sign', 'glasses'];

/** Ezek kellenek a lámpakamra szintjén, hogy Dani felmenjen a diszpécserszobába. */
export const REQUIRED_LAMPS: readonly Clue4Id[] = ['keyHook', 'lampBook', 'board'];

const own = (id: string): boolean => (CLUE4_IDS as readonly string[]).includes(id);

/** Melyik rejtvényen gondolkodik a játékos: amelyikkel utoljára foglalkozott, különben a kulcsszekrény után a következő megoldatlanon. */
export function puzzleOf(s: Story4State): PuzzleId | undefined {
  if (s.beat !== 'lamps') return undefined;
  const open = PUZZLE_IDS.filter((id) => !s.clues.includes(id));
  return s.focus && open.includes(s.focus) ? s.focus : s.clues.includes('keyHook') ? open[0] : undefined;
}
/** A rejtvény segítségei: előbb az, mit nézzen meg, aztán az, hogyan gondolkodjon. */
export const helpOf = (id: PuzzleId, step: 1 | 2): string => `hint.${id}${step === 2 ? '2' : ''}`;

/** A lépés teendője, ha a játékos elakadt. A rejtvényeké a `helpOf`. */
export function hintOf4(s: Story4State): string | undefined {
  if (s.beat === 'road') return 'hint.road';
  return s.beat === 'yard' || (s.beat === 'lamps' && !puzzleOf(s) && !s.clues.includes('keyHook')) ? 'hint.keyHook' : undefined;
}

/** A napló aláhúzott sora: a rejtvénynél a legutóbb elhangzott segítség. */
function noted(s: Story4State): string | undefined {
  const puzzle = puzzleOf(s), step = puzzle && s.puzzles[puzzle].helped;
  if (puzzle && step) return helpOf(puzzle, step);
  return s.idleSeconds >= CHAPTER4.hintNotebook ? hintOf4(s) : undefined;
}

/** Az előző fejezetek nyomai, kérdései és beszélgetései is olvashatók maradnak. */
export function clueLog4(state: Story4State): ClueLog {
  const before: Story3State = { ...state, chapter: 3, beat: 'end', clues: state.clues.filter((c): c is EveryClueId => !own(c)) };
  const log = clueLog3(before);
  return {
    ...log,
    // Aki az őrkönyv mellé tette a fényképet, a kézírást is felismerte.
    notes: [...log.notes, ...state.clues.filter(own).flatMap((c) => [`clue.${c}.note`, ...(c === 'guardBook' && state.flags['compared'] ? ['clue.guardBook.photo'] : [])])],
    questions: [...log.questions, ...(state.clues.includes('board') ? ['question.whoImre'] : [])],
    hint: noted(state),
  };
}
