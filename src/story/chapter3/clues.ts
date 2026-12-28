import { CHAPTER3 } from '../../config';
import { questionsOf, said } from '../chapter2/clues';
import type { ClueLog } from '../ClueLog';
import type { Story3State } from './types';

const OPEN: readonly { id: string; clue: string }[] = [
  { id: 'question.annuska', clue: 'girlPhoto' },
  { id: 'question.whoKnocks', clue: 'diary' },
];

/** A lépés teendője, ha a játékos elakadt. */
export function hintOf3(s: Story3State): string | undefined {
  if (s.beat === 'papers') return 'hint.attic';
  if (s.beat === 'attic') return 'hint.box';
  if (s.beat === 'open') return 'hint.cellar';
  if (s.beat === 'cellar') return 'hint.tunnel';
  return s.beat === 'diary' && !(s.clues.includes('diary') && s.clues.includes('confession')) ? 'hint.diary' : undefined;
}

/** Az előző fejezetek nyomai, kérdései és beszélgetései is olvashatók maradnak. */
export function clueLog3(state: Story3State): ClueLog {
  const has = (clue: string) => (state.clues as readonly string[]).includes(clue);
  return {
    notes: state.clues.map((c) => `clue.${c}.note`),
    // A friss kérdések az utolsók; a koppanásé a naplóval pontosabb kérdéssé válik.
    questions: [...questionsOf(state.clues, true).filter((q) => q !== 'question.whoKnocked' || !has('diary')), ...OPEN.filter((q) => has(q.clue)).map((q) => q.id), ...(state.flags['visited'] ? ['question.whoMask'] : [])],
    hint: state.idleSeconds >= CHAPTER3.hintNotebook ? hintOf3(state) : undefined,
    said: said(state.asked),
  };
}
