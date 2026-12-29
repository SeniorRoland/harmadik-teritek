import type { EveryClueId } from '../chapter3/types';
import type { CommonEvent, StoryBase, StoryCommand } from '../types';
import type { Trial } from './puzzles/trial';

export const CLUE4_IDS = ['burning', 'keyHook', 'board', 'lampBook', 'guardBook', 'mineMap', 'tape', 'gateKey', 'floodPlan', 'defector', 'ottoNote', 'signals'] as const;
export type Clue4Id = (typeof CLUE4_IDS)[number];
/** Mind a négy fejezet nyomai. */
export type KnownClueId = EveryClueId | Clue4Id;

export const BEAT4_IDS = ['road', 'yard', 'lamps', 'dispatch', 'pumps', 'office', 'gabor', 'chase', 'signal', 'end'] as const;
export type Beat4Id = (typeof BEAT4_IDS)[number];

/** A rejtvények; a nevük a nyomé, amelyet a megoldásuk ad. */
export const PUZZLE_IDS = ['lampBook', 'board'] as const;
export type PuzzleId = (typeof PUZZLE_IDS)[number];

/** A nyomok között az előző fejezeteké is benne van. */
export interface Story4State extends StoryBase<Beat4Id, KnownClueId> {
  chapter: 4;
  /** A 2. fejezetben megválaszolt kérdések: a naplóban ezután is olvashatók. */
  asked: string[];
  /** A rejtvények próbálkozásai. Az M21 előtti mentésekben nincs. */
  puzzles: Record<PuzzleId, Trial>;
  /** Amelyikkel a játékos utoljára foglalkozott. */
  focus?: PuzzleId;
}

/** Amit Dani egyszer vesz észre: a hókotró nyoma, a sisakok a lámpakamrában, a feltört pecsét. */
export type Sight4 = 'plow' | 'helmets' | 'seal';

export type Story4Event = CommonEvent
  | { type: 'clue:found'; id: KnownClueId }
  /** Átment a kapun; belépett az üzemépületbe. */
  | { type: 'yard:entered' }
  | { type: 'plant:entered' }
  /** Visszafordulna a kapunál. */
  | { type: 'gate:tried' }
  | { type: 'sight'; id: Sight4 }
  /** Megnézte az akna lehegesztett lejáratát. */
  | { type: 'shaft:tried' }
  /** Megnézte a bilétatáblát. */
  | { type: 'board:looked' }
  /** A bányászkép ráillett a folyosóra; a múltban kiválasztotta egy szám kampóját. */
  | { type: 'photo:aligned' }
  | { type: 'tag:picked'; number: number }
  /** Kinyitotta a kiadókönyvet, illetve az őrkönyvet; megjelölte a kiadókönyv egy sorát; az őrkönyv mellé tette a fényképet. */
  | { type: 'book:opened'; id: 'lampBook' | 'guardBook' }
  | { type: 'row:marked'; row: number }
  | { type: 'photo:compared' }
  /** Felmenne a diszpécserszobába, mielőtt idelent végzett. */
  | { type: 'dispatch:tried' }
  /** A kompresszorházban van-e. */
  | { type: 'compressor'; inside: boolean };

export type Story4Command = Extract<StoryCommand, { type: 'say' | 'setRadio' | 'save' }>;
export interface Story4Result { state: Story4State; commands: Story4Command[] }

export const isChapter4 = (s: object): s is Story4State => 'chapter' in s && s.chapter === 4;
