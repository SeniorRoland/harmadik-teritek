import { ask, type Dialogue } from '../chapter2/dialogues';
import type { Line } from '../chapter2/types';

/** SPEC-4 8.5: Gábor megszólal Dani mögött, az ajtóban. */
export const CAUGHT: readonly Line[] = [
  { who: 'gabor', textId: 'caught.1' }, { who: 'dani', textId: 'caught.2', pause: 0.5 },
  { who: 'gabor', textId: 'caught.3', pause: 0.4 }, { who: 'gabor', textId: 'caught.4', pause: 0.6 },
];
/** Választható kérdések; a `b.papa` zárja a beszélgetést. */
export const OFFICE_TALK: Dialogue = [
  ask('b.tape', 'gabor', ['dani'], { needs: ['tape'] }),
  ask('b.fire', 'gabor'),
  ask('b.note', 'gabor', ['reply']),
  ask('b.papa', 'gabor', ['dani', 'reply', 'reply', 'dani', 'reply', 'dani', 'reply', 'thought'], { ends: true }),
];
/** Elcsattant a csille: Gábor kinéz, és Dani dönt. */
export const CRASH: readonly Line[] = [{ who: 'gabor', textId: 'crash.gabor' }, { who: 'dani', textId: 'crash.dani', pause: 1.1, thought: true }];
