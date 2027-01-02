import { CHAPTER5 } from '../../config';
import { clueLog4 } from '../chapter4/clues';
import { initialChapter4 } from '../chapter4/machine';
import type { Clue4Id, KnownClueId } from '../chapter4/types';
import type { ClueLog } from '../ClueLog';
import { type AnyKnownClueId, CLUE5_IDS, type Story5State } from './types';

/** A 4. fejezet nyomai, amelyek nélkül nem érhetett véget. */
export const REQUIRED4: readonly Clue4Id[] = ['keyHook', 'lampBook', 'board', 'mineMap', 'tape', 'gateKey', 'floodPlan', 'ottoNote', 'signals'];

const own = (id: string): boolean => (CLUE5_IDS as readonly string[]).includes(id);

/** A lépés teendője, ha a játékos elakadt. */
export function hintOf5({ beat, anna, rescued }: Story5State): string | undefined {
  switch (beat) {
    case 'arrive': return 'hint.home';
    case 'hall': return anna ? 'hint.atticFire' : 'hint.annaPhone';
    case 'attic': return rescued ? 'hint.cellarFire' : 'hint.rescue';
    case 'cellar': return 'hint.cellarFire';
    default: return undefined;
  }
}

const note = (id: AnyKnownClueId, { anna, rescued }: Story5State): string => (id === 'annaCall' ? `clue.annaCall.${anna}` : id === 'rescued' ? `clue.rescued.${rescued}` : `clue.${id}.note`);

/** Az előző fejezetek nyomai, kérdései és beszélgetései is olvashatók maradnak. */
export function clueLog5(state: Story5State): ClueLog {
  const { playSeconds, beatSeconds, idleSeconds, armedSeconds, cooldown, flags, asked, heard } = state;
  const log = clueLog4({ ...initialChapter4(), beat: 'end', clues: state.clues.filter((c): c is KnownClueId => !own(c)), flags, asked, heard, playSeconds, beatSeconds, idleSeconds, armedSeconds, cooldown });
  return {
    ...log,
    notes: [...log.notes, ...state.clues.filter(own).map((c) => note(c, state))],
    hint: state.idleSeconds >= CHAPTER5.hintNotebook ? hintOf5(state) : undefined,
  };
}
