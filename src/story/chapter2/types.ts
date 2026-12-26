import type { ClueId, CommonEvent, StoryBase, StoryCommand } from '../types';

export const CLUE2_IDS = ['phoneCall', 'cup', 'carbide', 'bootPrint', 'bejgli', 'woodshed', 'well', 'heard', 'papers'] as const;
export type Clue2Id = (typeof CLUE2_IDS)[number];
export type AnyClueId = ClueId | Clue2Id;

export const BEAT2_IDS = ['call', 'alone', 'doorbell', 'marci', 'search', 'gabor', 'aloneAgain', 'lamp', 'end'] as const;
export type Beat2Id = (typeof BEAT2_IDS)[number];

/** A nyomok között az 1. fejezetéi is benne vannak. */
export interface Story2State extends StoryBase<Beat2Id, AnyClueId> {
  chapter: 2;
  /** A megválaszolt kérdések, sorrendben. */
  asked: string[];
}

export type Story2Event = CommonEvent
  | { type: 'clue:found'; id: AnyClueId }
  | { type: 'phone:used' }
  /** A játékos nyitotta ki. */
  | { type: 'door:opened'; id: string }
  /** A válasz végén. */
  | { type: 'question:answered'; id: string };

export type Story2Command = Exclude<StoryCommand, { type: 'hintSound' | 'hintNotebook' | 'windowCall' }>
  /** Csengetnek. */
  | { type: 'ring' }
  /** A férfi az ajtón túlról beszól. */
  | { type: 'callIn' };

export interface Story2Result { state: Story2State; commands: Story2Command[] }

/** Ki beszél. A `man`: Marci bácsi, amíg be nem mutatkozik. */
export type SpeakerId = 'dani' | 'man' | 'marci' | 'gabor' | 'operator';
/** Egy mondat. A `pause` a mondat előtti csend, másodpercben. */
export interface Line { who: SpeakerId; textId: string; pause?: number }

export const isChapter2 = (s: object): s is Story2State => 'chapter' in s && s.chapter === 2;
