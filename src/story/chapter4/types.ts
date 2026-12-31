import type { EveryClueId } from '../chapter3/types';
import type { CommonEvent, StoryBase, StoryCommand } from '../types';
import type { ChamberId } from './puzzles/mineMap';
import type { ToldCode } from './puzzles/cassette';
import type { SignalId } from './puzzles/signals';
import type { SwitchId, Switches } from './puzzles/power';
import type { TapePartId } from './puzzles/tape';
import type { TheoryId } from './puzzles/theory';
import type { Trial } from './puzzles/trial';

export const CLUE4_IDS = ['burning', 'keyHook', 'board', 'lampBook', 'guardBook', 'mineMap', 'tape', 'gateKey', 'floodPlan', 'defector', 'ottoNote', 'signals'] as const;
export type Clue4Id = (typeof CLUE4_IDS)[number];
/** Mind a négy fejezet nyomai. */
export type KnownClueId = EveryClueId | Clue4Id;

export const BEAT4_IDS = ['road', 'yard', 'lamps', 'dispatch', 'pumps', 'office', 'gabor', 'chase', 'signal', 'end'] as const;
export type Beat4Id = (typeof BEAT4_IDS)[number];

/** A rejtvények, a sorrendjük szerint. A nevük a nyomé, amelyet a megoldásuk ad; a `power` a gépek kapcsolójával kész, a `cassette` a nyitott kazettával. */
export const PUZZLE_IDS = ['lampBook', 'board', 'power', 'tape', 'mineMap', 'cassette'] as const;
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
  /** A kapcsolótábla állása, a szalag meghallgatott részei és a magnó számlálója. Az M22 előtti mentésekben nincs. */
  switches: Switches;
  heard: TapePartId[];
  counter: number;
}

/** Amit Dani egyszer vesz észre: a hókotró nyoma, a sisakok a lámpakamrában, a feltört pecsét, a szalagok üres helye, az ablakból a fény az aknatoronynál. */
export type Sight4 = 'plow' | 'helmets' | 'seal' | 'shelf' | 'tower';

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
  /** Kinyitotta a kiadókönyvet, az őrkönyvet vagy az eseménynaplót, illetve megnézte a térképet; megjelölte a kiadókönyv egy sorát; az őrkönyv mellé tette a fényképet. */
  | { type: 'book:opened'; id: 'lampBook' | 'guardBook' | 'eventLog' | 'mineMap' }
  | { type: 'row:marked'; row: number }
  | { type: 'photo:compared' }
  /** Felmenne a diszpécserszobába, mielőtt idelent végzett. */
  | { type: 'dispatch:tried' }
  /** Átbillentett egy kapcsolót. */
  | { type: 'switch:turned'; id: SwitchId }
  /** A magnóhoz nyúlt; letette, a számláló itt állt; beszéd nélküli helyen játszotta le; végighallgatott egy részt; a telefonjával felvette. */
  | { type: 'recorder:used' }
  | { type: 'recorder:left'; at: number }
  | { type: 'tape:noise' }
  | { type: 'tape:heard'; id: TapePartId }
  | { type: 'tape:recorded' }
  /** Megjelölt egy mentőkamrát a térképen. */
  | { type: 'chamber:marked'; id: ChamberId }
  /** Mit gondol arról, tudta-e Papa. */
  | { type: 'theory'; id: TheoryId }
  /** Bemenne a konténerbe; megnézte a gépház ajtaját; belépett a konténerbe. */
  | { type: 'container:tried' }
  | { type: 'pumps:tried' }
  | { type: 'office:entered' }
  /** Gábor beült a hókotróba, és elhajtott. */
  | { type: 'gabor:gone' }
  /** Ottó kazettája: megnézte; ezt az időpontot állította be, illetve kinyitás nélkül hagyta ott; kinyílt. */
  | { type: 'cassette:looked' }
  | { type: 'cassette:tried'; code: ToldCode | undefined }
  | { type: 'cassette:opened' }
  /** Megjelölte az ütemterv egyik sorát. */
  | { type: 'plan:read'; id: ChamberId }
  /** Mindennel a kezében nyitná az ajtót: Gábor már ott áll. */
  | { type: 'gabor:met' }
  | { type: 'question:answered'; id: string }
  /** Az udvaron elcsattant a csille; Gábor kiment, Dani újra mozoghat; Dani is kilépett a konténerből. */
  | { type: 'crash' }
  | { type: 'gabor:out' }
  | { type: 'office:left' }
  /** Karbidfény villant az aknatoronynál; `lured`: Gábor arra indult. */
  | { type: 'lamp:seen'; lured: boolean }
  /** A kompresszorházban van-e. */
  | { type: 'compressor'; inside: boolean }
  /** Meglátta a falra festett jeleket; rámutatott az egyikre. */
  | { type: 'signals:seen' }
  | { type: 'signal:picked'; id: SignalId };

export type Story4Command = Extract<StoryCommand, { type: 'say' | 'setRadio' | 'save' }>;
export interface Story4Result { state: Story4State; commands: Story4Command[] }

export const isChapter4 = (s: object): s is Story4State => 'chapter' in s && s.chapter === 4;
