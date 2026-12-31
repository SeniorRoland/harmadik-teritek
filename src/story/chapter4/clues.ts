import { CHAPTER4 } from '../../config';
import { clueLog3 } from '../chapter3/clues';
import type { Clue3Id, EveryClueId, Story3State } from '../chapter3/types';
import type { ClueLog, Said } from '../ClueLog';
import { OFFICE_TALK } from './dialogue';
import { TAPE_PARTS } from './puzzles/tape';
import { type Beat4Id, CLUE4_IDS, type Clue4Id, type PuzzleId, type Story4State } from './types';

/** A 3. fejezet nyomai, amelyek nélkül nem érhetett véget. */
export const REQUIRED3: readonly Clue3Id[] = ['girlPhoto', 'diary', 'confession', 'pipe', 'twoPrints', 'sign', 'glasses'];

/** Ezek kellenek a lámpakamra szintjén, hogy Dani felmenjen a diszpécserszobába. */
export const REQUIRED_LAMPS: readonly Clue4Id[] = ['keyHook', 'lampBook', 'board'];

/** A konténer három kötelező tárgya: utánuk szólal meg Gábor. */
export const REQUIRED_OFFICE: readonly Clue4Id[] = ['gateKey', 'floodPlan', 'ottoNote'];
export const officeDone = (s: Story4State): boolean => REQUIRED_OFFICE.every((c) => s.clues.includes(c));

const own = (id: string): boolean => (CLUE4_IDS as readonly string[]).includes(id);

/** Melyik lépésben melyik rejtvény van soron. */
const PUZZLES: Readonly<Partial<Record<Beat4Id, readonly PuzzleId[]>>> = { lamps: ['lampBook', 'board'], dispatch: ['power', 'tape', 'mineMap'], office: ['cassette'] };
export const solved = (s: Story4State, id: PuzzleId): boolean => (id === 'power' ? s.switches.machines : id === 'cassette' ? s.flags['cassette'] === true : s.clues.includes(id));

/** Melyik rejtvényen gondolkodik a játékos: amelyikkel utoljára foglalkozott, különben a kulcsszekrény után a következő megoldatlanon. */
export function puzzleOf(s: Story4State): PuzzleId | undefined {
  // A magnóhoz előbb áram kell; a kazetta csak annak kérdés, aki már látta.
  const open = PUZZLES[s.beat]?.filter((id) => !solved(s, id) && !(id === 'tape' && !solved(s, 'power')) && !(id === 'cassette' && !s.puzzles.cassette.begun)) ?? [];
  return s.focus && open.includes(s.focus) ? s.focus : s.clues.includes('keyHook') ? open[0] : undefined;
}
/** A rejtvény segítségei: előbb az, mit nézzen meg, aztán az, hogyan gondolkodjon. */
export const helpOf = (id: PuzzleId, step: 1 | 2): string => `hint.${id}${step === 2 ? '2' : ''}`;

/** A lépés teendője, ha a játékos elakadt. A rejtvényeké a `helpOf`. */
export function hintOf4(s: Story4State): string | undefined {
  if (s.beat === 'road') return 'hint.road';
  if (s.beat === 'pumps') return s.flags['pumps.go'] ? 'hint.office' : undefined;
  // Akinek már csak a kulcs hiányzik, annak a kulcsról szól.
  if (s.beat === 'office') return officeDone(s) || puzzleOf(s) ? undefined : s.clues.includes('floodPlan') && s.clues.includes('ottoNote') ? 'hint.office' : 'hint.papers4';
  if (s.beat === 'chase' || (s.beat === 'gabor' && s.flags['free'])) return s.flags['plowGone'] ? 'hint.gone' : 'hint.chase';
  // Aki a kopogás közben kisétált, azt visszahívja.
  if (s.beat === 'signal') return s.flags['plowGone'] && !s.flags['atPipe'] ? 'hint.gone' : undefined;
  return s.beat === 'yard' || (s.beat === 'lamps' && !puzzleOf(s) && !s.clues.includes('keyHook')) ? 'hint.keyHook' : undefined;
}

/** A napló aláhúzott sora: a rejtvénynél a legutóbb elhangzott segítség. */
function noted(s: Story4State): string | undefined {
  const puzzle = puzzleOf(s), step = puzzle && s.puzzles[puzzle].helped;
  if (puzzle && step) return helpOf(puzzle, step);
  // Az udvaron nincs idő várni: a naplóban rögtön ott áll, merre.
  return s.beat === 'chase' || s.idleSeconds >= CHAPTER4.hintNotebook ? hintOf4(s) : undefined;
}

/** Az előző fejezetek nyomai, kérdései és beszélgetései is olvashatók maradnak. */
export function clueLog4(state: Story4State): ClueLog {
  const before: Story3State = { ...state, chapter: 3, beat: 'end', clues: state.clues.filter((c): c is EveryClueId => !own(c)) };
  const log = clueLog3(before);
  // A szalag időrendben olvasható, akármilyen sorrendben hallgatta meg.
  const tape = TAPE_PARTS.filter((p) => state.heard.includes(p.id)).map(({ lines: [first, ...rest] }): Said => ({ ask: first!.textId, reply: rest.map((l) => l.textId) }));
  const talk = OFFICE_TALK.filter((q) => state.asked.includes(q.id)).map((q): Said => ({ ask: q.textId, reply: [q.answer[0]!.textId] }));
  return {
    ...log,
    // Aki az őrkönyv mellé tette a fényképet, a kézírást is felismerte.
    notes: [...log.notes, ...state.clues.filter(own).flatMap((c) => [`clue.${c}.note`, ...(c === 'guardBook' && state.flags['compared'] ? ['clue.guardBook.photo'] : [])]), ...(state.flags['counted'] && !state.clues.includes('tape') ? ['dispatch.counter'] : [])],
    questions: [...log.questions, ...(state.clues.includes('board') ? ['question.whoImre'] : []), ...(state.clues.includes('ottoNote') ? ['question.whoHP'] : []), ...(state.flags['helped'] ? ['question.whyHelp'] : [])],
    hint: noted(state),
    said: [...(log.said ?? []), ...tape, ...talk],
  };
}
