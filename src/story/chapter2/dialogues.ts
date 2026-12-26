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

/**
 * Dani kérdése (`id`), az első válasz (`id.answer`), utána a beszélgetés folytatása: `dani` és `who` sorai (`id.2`, `id.3`…) sorrendben,
 * a végén Dani gondolata (`id.after`).
 */
const ask = (id: string, who: SpeakerId, rest: readonly ('dani' | 'reply' | 'thought')[] = [], more: Partial<Question> = {}): Question => {
  let last: SpeakerId = who;
  const lines = rest.map((kind, i): Line => {
    if (kind === 'thought') return { who: 'dani', textId: `${id}.after`, pause: 0.6, thought: true };
    const speaker = kind === 'dani' ? 'dani' : who, line = { who: speaker, textId: `${id}.${i + 2}` } as const;
    const changed = speaker !== last;
    last = speaker;
    return changed ? { ...line, pause: 0.4 } : line;
  });
  return { id, textId: id, answer: [{ who, textId: `${id}.answer` }, ...lines], ...more };
};

/** SPEC-2 7. fejezet. A sorrend egyben a felkínálás sorrendje. */
export const DIALOGUES = {
  marci: [
    ask('m.when', 'marci', ['reply', 'dani', 'reply']),
    ask('m.papa', 'marci', ['reply', 'dani', 'reply', 'thought']),
    ask('m.job', 'marci', ['dani', 'reply', 'reply']),
    ask('m.photo', 'marci', ['dani', 'reply', 'thought'], { sets: 'showedMarciPhoto' }),
    ask('m.cellar', 'marci', ['reply', 'thought'], { needs: ['cellarHook'] }),
    ask('m.coal', 'marci', ['dani', 'reply'], { needs: ['cup'] }),
    ask('m.carbide', 'marci', ['dani', 'reply'], { needs: ['carbide'] }),
    ask('m.boots', 'marci', ['dani', 'reply'], { needs: ['bootPrint'], sets: 'confrontedMarci' }),
    ask('m.out', 'marci', ['thought'], { after: ['m.boots'] }),
    ask('m.go', 'marci', [], { ends: true }),
  ],
  /** A `gabor.hello` és a `gabor.ask` sorai között (M11). */
  gabor: [
    ask('g.now', 'gabor', ['reply']),
    ask('g.papa', 'gabor', ['reply', 'dani', 'reply']),
    ask('g.marci', 'gabor', ['reply', 'thought']),
    ask('g.mine', 'gabor', ['dani', 'reply']),
    ask('g.knock', 'gabor', ['dani', 'reply'], { sets: 'toldGaborKnock' }),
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
