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

/** Kinek a nyoma: a délutáni látogatóé, Marci bácsi friss nyoma, vagy Danié. */
export type PrintKind = 'old' | 'marci' | 'own';
export const MEASURED: Readonly<Record<PrintKind, string>> = { old: 'measuredOld', marci: 'measuredMarci', own: 'measuredOwn' };

export type Story2Event = CommonEvent
  | { type: 'clue:found'; id: AnyClueId }
  | { type: 'phone:used' }
  /** A játékos nyitotta ki. */
  | { type: 'door:opened'; id: string }
  /** Marci bácsi az ajtóhoz ért. */
  | { type: 'visitor:atDoor' }
  /** Kint összetalálkoztak, vagy nyitott ajtónál érkezett: nem csenget. */
  | { type: 'visitor:met' }
  /** Megmért egy lábnyomot. */
  | { type: 'print:measured'; print: PrintKind }
  /** Dani felvette a kabátját. */
  | { type: 'coat:taken' }
  /** A válasz végén. */
  | { type: 'question:answered'; id: string };

export type Story2Command = Exclude<StoryCommand, { type: 'hintSound' | 'hintNotebook' | 'windowCall' }>
  /** Marci bácsi elindul a ház felé. */
  | { type: 'approach' }
  /** Csengetnek. */
  | { type: 'ring' }
  /** A férfi az ajtón túlról beszól. */
  | { type: 'callIn' };

export interface Story2Result { state: Story2State; commands: Story2Command[] }

/** Ki beszél. A `man`: Marci bácsi, amíg be nem mutatkozik. */
export type SpeakerId = 'dani' | 'man' | 'marci' | 'gabor' | 'operator';
/** Egy mondat. A `pause` a mondat előtti csend, másodpercben; `thought`: Dani magában mondja. */
export interface Line { who: SpeakerId; textId: string; pause?: number; thought?: true }

export const isChapter2 = (s: object): s is Story2State => 'chapter' in s && s.chapter === 2;
