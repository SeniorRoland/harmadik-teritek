import type { TapePartId } from '../chapter4/puzzles/tape';
import type { KnownClueId } from '../chapter4/types';
import type { CommonEvent, StoryBase, StoryCommand } from '../types';

export const CLUE5_IDS = ['fuelCan', 'studyDoor', 'annaCall', 'rescued', 'marciMask'] as const;
export type Clue5Id = (typeof CLUE5_IDS)[number];
/** Mind az öt fejezet nyomai. */
export type AnyKnownClueId = KnownClueId | Clue5Id;

export const BEAT5_IDS = ['arrive', 'hall', 'attic', 'down', 'cellar', 'end'] as const;
export type Beat5Id = (typeof BEAT5_IDS)[number];

export const ANNA_ANSWERS = ['truth', 'lie'] as const;
export type AnnaAnswer = (typeof ANNA_ANSWERS)[number];
export const RESCUED = ['diary', 'envelope', 'album'] as const;
export type Rescued = (typeof RESCUED)[number];

/** A nyomok között az előző fejezeteké is benne van. */
export interface Story5State extends StoryBase<Beat5Id, AnyKnownClueId> {
  chapter: 5;
  /** A 2. és a 4. fejezetben megválaszolt kérdések, és a szalag meghallgatott részei: a naplóban ezután is olvashatók. */
  asked: string[];
  heard: TapePartId[];
  /** A két nagy döntés. Amíg nem születtek meg, hiányoznak. */
  anna?: AnnaAnswer;
  rescued?: Rescued;
}

export type Story5Event = CommonEvent
  | { type: 'clue:found'; id: AnyKnownClueId }
  /** Belépett az égő házba; felért a padlásra; lejött onnan. */
  | { type: 'house:entered' }
  | { type: 'attic:entered' }
  | { type: 'attic:left' }
  /** A padláson: ránézett az egyik menthető tárgyra; magához vette; a többi alatt beszakadt a födém; választás nélkül indult volna le. */
  | { type: 'thing:looked'; id: Rescued }
  | { type: 'thing:rescued'; id: Rescued }
  | { type: 'attic:lost' }
  | { type: 'down:tried' }
  /** Gábor megszólalt, beült a hókotróba, és elindult. */
  | { type: 'gabor:left' }
  /** Dani körülnéz az utcán: sehol nem ég a villany. */
  | { type: 'street:seen' }
  /** Másodszor csörög a telefon; a választható kérdés; a döntés; véget ért a hívás. */
  | { type: 'phone:rang' }
  | { type: 'question:answered'; id: string }
  | { type: 'anna:answered'; answer: AnnaAnswer }
  | { type: 'call:ended' }
  /** Belátott a nappaliba, ahol a három teríték ég. */
  | { type: 'table:seen' }
  /** A kapun kifelé indult; a hátsó, illetve a pinceajtót próbálta. */
  | { type: 'gate:left' }
  | { type: 'back:tried' }
  | { type: 'cellar:tried' }
  /** Elájult a füstben, és az előző helyiség ajtajánál tért magához. */
  | { type: 'fainted' }
  /** A pinceajtó becsukódott mögötte. */
  | { type: 'cellar:shut' };

export type Story5Command = Extract<StoryCommand, { type: 'say' | 'setRadio' | 'save' }>;
export interface Story5Result { state: Story5State; commands: Story5Command[] }

export const isChapter5 = (s: object): s is Story5State => 'chapter' in s && s.chapter === 5;
/** A padlás után: a bejárat felé már nincs út, a pince a cél. */
export const isGoingDown = (beat: string): boolean => beat === 'down' || beat === 'cellar';
