import type { AnyClueId } from '../chapter2/types';
import type { CommonEvent, StoryBase, StoryCommand } from '../types';

/** A pince és a visszatolt szék nyomai a saját mérföldkövükkel jönnek. */
export const CLUE3_IDS = ['girlPhoto', 'helmet', 'diary', 'confession', 'envelope'] as const;
export type Clue3Id = (typeof CLUE3_IDS)[number];
export type EveryClueId = AnyClueId | Clue3Id;

export const BEAT3_IDS = ['papers', 'attic', 'diary', 'intruder'] as const;
export type Beat3Id = (typeof BEAT3_IDS)[number];

/** A nyomok között az előző két fejezeté is benne van. */
export interface Story3State extends StoryBase<Beat3Id, EveryClueId> {
  chapter: 3;
  /** A 2. fejezetben megválaszolt kérdések: a naplóban ezután is olvashatók. */
  asked: string[];
}

/** A naplónak azok a helyei, amelyekhez Dani hozzáfűz valamit, de nem nyomok. */
export type DiaryRemark = 'silence' | 'dani';

export type Story3Event = CommonEvent
  | { type: 'clue:found'; id: EveryClueId }
  /** Lehúzta a létrát; onnantól lent marad. */
  | { type: 'ladder:pulled' }
  /** Felért a padlásra. */
  | { type: 'attic:entered' }
  /** Megnézte, illetve kinyitotta a dobozt. */
  | { type: 'box:seen' }
  | { type: 'box:opened' }
  | { type: 'diary:remark'; id: DiaryRemark };

export type Story3Command = Extract<StoryCommand, { type: 'say' | 'setRadio' | 'save' }>;
export interface Story3Result { state: Story3State; commands: Story3Command[] }

export const isChapter3 = (s: object): s is Story3State => 'chapter' in s && s.chapter === 3;
