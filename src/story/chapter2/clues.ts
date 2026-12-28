import { CHAPTER2 } from '../../config';
import { OPEN_QUESTIONS } from '../chapter1/clues';
import type { ClueLog, Said } from '../ClueLog';
import { CLUE_IDS, type ClueId } from '../types';
import { questionOf } from './dialogues';
import type { Clue2Id, Story2State } from './types';

/** Ezek nélkül a 2. fejezet nem érhet véget. */
export const REQUIRED2: readonly Clue2Id[] = ['phoneCall', 'woodshed', 'well', 'heard', 'papers'];

const OPEN: readonly { id: string; when: (has: (clue: string) => boolean) => boolean }[] = [
  { id: 'question.whoCame', when: (has) => has('footprints') && !has('bootPrint') },
  { id: 'question.howLeft', when: (has) => has('bootPrint') },
  { id: 'question.papers', when: (has) => has('papers') },
];
/** Amit elhallgat a napló: a két ellentmondó válasz egyszerűen egymás mellé kerül. */
const TOGETHER = ['m.when', 'm.boots'] as const;

/** Az elhangzott kérdések és a rájuk kapott válaszok. */
export function said(asked: readonly string[]): Said[] {
  const order = [...asked], [first, second] = TOGETHER, both = order.includes(first) && order.includes(second);
  if (both) {
    order.splice(order.indexOf(second), 1);
    order.splice(order.indexOf(first) + 1, 0, second);
  }
  return order.flatMap((id) => {
    // A füzetbe a kérdés és az első válasz kerül: abban van a lényeg, a teljes beszélgetés nem férne ki.
    const q = questionOf(id), reply = q?.answer.find((l) => l.who !== 'dani');
    return q && reply ? [{ ask: q.textId, reply: [reply.textId], ...(both && id === second && { withPrevious: true as const }) }] : [];
  });
}

/** A lépés teendője, ha a játékos elakadt. */
export function hintOf(s: Story2State): string | undefined {
  if (s.beat === 'call') return 'hint.phoneCall';
  if (s.beat === 'doorbell') return 'hint.doorbell';
  // Csak akkor küldi oda, amikor az illető már a helyén vár.
  if (s.beat === 'marci') return s.flags['arrived'] ? 'hint.marci' : undefined;
  if (s.beat === 'gabor') return s.flags['gaborIn'] && !s.asked.includes('g.end') ? 'hint.gabor' : undefined;
  if (s.beat !== 'search') return undefined;
  if (!s.flags['coat']) return 'hint.coat';
  const missing = (['woodshed', 'well', 'bootPrint'] as const).find((c) => !s.clues.includes(c));
  return missing && `hint.${missing}`;
}

/** A nyitott kérdések az első két fejezet nyomaiból. */
export function questionsOf(clues: readonly string[], knocked: boolean): string[] {
  const old = clues.filter((c): c is ClueId => (CLUE_IDS as readonly string[]).includes(c));
  return [...OPEN_QUESTIONS.filter((q) => q.when(old, knocked)), ...OPEN.filter((q) => q.when((clue) => clues.includes(clue)))].map((q) => q.id);
}

export function clueLog2(state: Story2State): ClueLog {
  return {
    notes: state.clues.map((c) => `clue.${c}.note`),
    questions: questionsOf(state.clues, state.flags['knocked'] === true),
    hint: state.idleSeconds >= CHAPTER2.hintNotebook ? hintOf(state) : undefined,
    said: said(state.asked),
  };
}
