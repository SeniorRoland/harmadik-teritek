import { ask, type Dialogue } from '../chapter2/dialogues';
import type { Line } from '../chapter2/types';
import type { AnnaAnswer, Story5State } from './types';

/** SPEC-5 8.2: Anna hívása. Az utolsó kérdése előtt Dani köhögése hallatszik. */
export const ANNA_HELLO: readonly Line[] = [
  { who: 'anna', textId: 'anna.1', pause: 0.5 }, { who: 'dani', textId: 'anna.2', pause: 0.4 }, { who: 'anna', textId: 'anna.3', pause: 0.5 },
];
export const ANNA_COUGH: readonly Line[] = [{ who: 'anna', textId: 'anna.4', pause: 1.5 }];

/** Az első döntés. Semmi nem jelzi, melyik a jó. */
export const ANNA_TALK: Dialogue = [
  ask('a.home', 'anna', ['reply'], { needs: ['girlPhoto'] }),
  ask('a.truth', 'anna', ['reply', 'dani'], { ends: true }),
  ask('a.lie', 'anna', ['reply', 'dani'], { ends: true }),
];
export const ANSWER_OF: Readonly<Record<string, AnnaAnswer>> = { 'a.truth': 'truth', 'a.lie': 'lie' };

/** A vonal megszakadt; Dani gondolata visszatükrözi, mit tett. */
export const annaCut = (answer: AnnaAnswer): readonly Line[] => [
  { who: 'dani', textId: 'anna.cut', pause: 1.2, thought: true }, { who: 'dani', textId: `a.${answer}.after`, pause: 0.6, thought: true },
];

/** A már feltett választható kérdés jelzője: a döntés előtt mentés nincs, így csak a hívás alatt számít. */
export const annaKnown = ({ clues, flags }: Story5State): { clues: readonly string[]; asked: readonly string[] } => ({ clues, asked: flags['askedHome'] ? ['a.home'] : [] });
