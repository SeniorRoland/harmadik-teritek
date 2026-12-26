import type { AnyClueId, Line, SpeakerId } from './types';

export interface Question {
  id: string;
  /** Amit Dani kérdez. */
  textId: string;
  /** Nyomok, amelyek nélkül nem látszik. */
  needs?: readonly AnyClueId[];
  /** Korábban megválaszolt kérdések. */
  after?: readonly string[];
  answer: readonly Line[];
  /** Jelző a későbbi fejezeteknek. */
  sets?: string;
  /** Lezárja a beszélgetést. */
  ends?: boolean;
}
export type Dialogue = readonly Question[];

/** Ennyi mondat közül lehet egyszerre választani. */
export const MAX_OFFERED = 4;

const ask = (id: string, who: SpeakerId, more: Partial<Question> = {}, ...after: Line[]): Question =>
  ({ id, textId: id, answer: [{ who, textId: `${id}.answer` }, ...after], ...more });

/** SPEC-2 7. fejezet. A sorrend egyben a felkínálás sorrendje. */
export const DIALOGUES = {
  marci: [
    ask('m.when', 'marci'),
    ask('m.job', 'marci'),
    ask('m.photo', 'marci', { sets: 'showedMarciPhoto' }, { who: 'dani', textId: 'm.photo.after', pause: 0.6 }),
    ask('m.cellar', 'marci', { needs: ['cellarHook'] }),
    ask('m.coal', 'marci', { needs: ['cup'] }),
    ask('m.carbide', 'marci', { needs: ['carbide'] }),
    ask('m.boots', 'marci', { needs: ['bootPrint'], sets: 'confrontedMarci' }),
    ask('m.out', 'marci', { after: ['m.boots'] }, { who: 'dani', textId: 'm.out.after', pause: 0.6 }),
    ask('m.go', 'marci', { ends: true }),
  ],
  /** A `gabor.help` és a `gabor.ask1` között (M11). */
  gabor: [
    ask('g.now', 'gabor'),
    ask('g.marci', 'gabor'),
    ask('g.mine', 'gabor'),
    ask('g.knock', 'gabor', { sets: 'toldGaborKnock' }),
    { id: 'g.end', textId: 'g.end', answer: [], ends: true },
  ],
} as const satisfies Record<string, Dialogue>;
export type DialogueId = keyof typeof DIALOGUES;

export const questionOf = (id: string): Question | undefined => Object.values(DIALOGUES).flat().find((q: Question) => q.id === id);

/** A most feltehető kérdések: elöl a nyomokból nyílók, utánuk a többi, a végén a befejező mondat. */
export function offered(dialogue: Dialogue, clues: readonly string[], asked: readonly string[]): Question[] {
  const open = dialogue.filter((q) => !asked.includes(q.id) && (q.needs ?? []).every((c) => clues.includes(c)) && (q.after ?? []).every((a) => asked.includes(a)));
  const last = open.filter((q) => q.ends), rest = open.filter((q) => !q.ends);
  return [...rest.filter((q) => q.needs), ...rest.filter((q) => !q.needs)].slice(0, MAX_OFFERED - last.length).concat(last);
}
