import { STORY } from '../config';
import { OPEN_QUESTIONS, REQUIRED_CLUES } from './chapter1/clues';
import type { StoryState } from './types';

/** Egy elhangzott kérdés és a rá kapott válasz. */
export interface Said { ask: string; reply: string[]; /** Az előzővel együtt olvasandó, nem kerülhet külön oldalra. */ withPrevious?: true }

/** A nyomozónapló tartalma, szövegazonosítókkal. */
export interface ClueLog {
  /** A megtalálás sorrendjében. */
  notes: string[];
  questions: string[];
  /** Hosszú elakadásnál aláhúzva jelenik meg. */
  hint: string | undefined;
  /** Beszélgetések, a 2. fejezettől. */
  said?: Said[];
}

export function clueLog(state: StoryState): ClueLog {
  const missing = REQUIRED_CLUES.find((c) => !state.clues.includes(c));
  return {
    notes: state.clues.map((c) => `clue.${c}.note`),
    questions: OPEN_QUESTIONS.filter((q) => q.when(state.clues, state.flags['knocked'] === true)).map((q) => q.id),
    hint: missing && state.idleSeconds >= STORY.hintNotebook ? `hint.${missing}` : undefined,
  };
}
