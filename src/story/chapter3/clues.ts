import { CHAPTER3 } from '../../config';
import { questionsOf, said } from '../chapter2/clues';
import type { ClueLog } from '../ClueLog';
import type { Story3State } from './types';

const OPEN: readonly { id: string; clue: string }[] = [
  { id: 'question.annuska', clue: 'girlPhoto' },
  { id: 'question.whoKnocks', clue: 'diary' },
];

/** Papa papírjai a földszinten: kettő elég, hogy Dani a padlásra gondoljon. */
const PAPERS = ['letter', 'hearing', 'calendar'] as const;
export const searched = (s: Story3State): boolean => PAPERS.filter((c) => s.clues.includes(c)).length >= CHAPTER3.papersNeeded;
/** Az álarcos útjának három állomása. */
export const routeKnown = (s: Story3State): boolean => (['chairUp', 'coalGirl', 'coalFront'] as const).every((c) => s.clues.includes(c));

/** A lépés teendője, ha a játékos elakadt. */
export function hintOf3(s: Story3State): string | undefined {
  if (s.beat === 'papers') return searched(s) || s.flags['ladder'] ? 'hint.attic' : 'hint.papers';
  if (s.beat === 'attic') return 'hint.box';
  if (s.beat === 'open') return 'hint.cellar';
  if (s.beat === 'cellar') return 'hint.tunnel';
  if (s.beat === 'tunnel') return 'hint.forward';
  return s.beat === 'diary' && !(s.clues.includes('diary') && s.clues.includes('confession')) ? 'hint.diary' : undefined;
}

/** Az előző fejezetek nyomai, kérdései és beszélgetései is olvashatók maradnak. */
export function clueLog3(state: Story3State): ClueLog {
  const has = (clue: string) => (state.clues as readonly string[]).includes(clue);
  return {
    // A naptár vonásait csak az érti, aki a naplót is olvasta.
    notes: state.clues.map((c) => c === 'calendar' && has('diary') ? 'clue.calendar.after' : `clue.${c}.note`),
    // A friss kérdések az utolsók; a koppanásé a naplóval pontosabb kérdéssé válik.
    questions: [...questionsOf(state.clues, true).filter((q) => q !== 'question.whoKnocked' || !has('diary')), ...OPEN.filter((q) => has(q.clue)).map((q) => q.id), ...(state.flags['visited'] ? ['question.whoMask'] : []), ...(routeKnown(state) ? ['question.whyOut'] : [])],
    hint: state.idleSeconds >= CHAPTER3.hintNotebook ? hintOf3(state) : undefined,
    said: said(state.asked),
  };
}
