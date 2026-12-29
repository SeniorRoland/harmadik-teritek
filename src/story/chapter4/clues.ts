import { CHAPTER4 } from '../../config';
import { clueLog3 } from '../chapter3/clues';
import type { Clue3Id, EveryClueId, Story3State } from '../chapter3/types';
import type { ClueLog } from '../ClueLog';
import { CLUE4_IDS, type Story4State } from './types';

/** A 3. fejezet nyomai, amelyek nélkül nem érhetett véget. */
export const REQUIRED3: readonly Clue3Id[] = ['girlPhoto', 'diary', 'confession', 'pipe', 'twoPrints', 'sign', 'glasses'];

const own = (id: string): boolean => (CLUE4_IDS as readonly string[]).includes(id);

/** A lépés teendője, ha a játékos elakadt. */
export function hintOf4(s: Story4State): string | undefined {
  if (s.beat === 'road') return 'hint.road';
  return s.beat === 'yard' ? 'hint.keyHook' : undefined;
}

/** Az előző fejezetek nyomai, kérdései és beszélgetései is olvashatók maradnak. */
export function clueLog4(state: Story4State): ClueLog {
  const before: Story3State = { ...state, chapter: 3, beat: 'end', clues: state.clues.filter((c): c is EveryClueId => !own(c)) };
  const log = clueLog3(before);
  return {
    ...log,
    notes: [...log.notes, ...state.clues.filter(own).map((c) => `clue.${c}.note`)],
    hint: state.idleSeconds >= CHAPTER4.hintNotebook ? hintOf4(state) : undefined,
  };
}
