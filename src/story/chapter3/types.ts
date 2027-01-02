import type { AnyClueId } from '../chapter2/types';
import type { CommonEvent, StoryBase, StoryCommand } from '../types';

export const CLUE3_IDS = ['letter', 'hearing', 'calendar', 'girlPhoto', 'helmet', 'diary', 'confession', 'envelope', 'chairUp', 'coalGirl', 'coalFront', 'pipe', 'stool', 'twoPrints', 'carbideTin', 'crumbs', 'dents', 'sign', 'glasses'] as const;
export type Clue3Id = (typeof CLUE3_IDS)[number];
export type EveryClueId = AnyClueId | Clue3Id;

export const BEAT3_IDS = ['papers', 'attic', 'diary', 'intruder', 'hunt', 'open', 'cellar', 'tunnel', 'glasses', 'end'] as const;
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
  /** A zsinórhoz nyúlt, mielőtt idelent körülnézett volna. */
  | { type: 'ladder:tried' }
  /** Lehúzta a létrát; onnantól lent marad. */
  | { type: 'ladder:pulled' }
  /** Felért a padlásra. */
  | { type: 'attic:entered' }
  /** Megnézte, illetve kinyitotta a dobozt. */
  | { type: 'box:seen' }
  | { type: 'box:opened' }
  /** Rápillantott a családi albumra. */
  | { type: 'album:seen' }
  | { type: 'diary:remark'; id: DiaryRemark }
  /** Hol van Dani: a padláson, illetve a pinceajtó közelében, a kamrában vagy a konyhában. */
  | { type: 'place'; up: boolean; nearCellar: boolean }
  /** Az álarcos az előszobába ért; kitette Danit, és visszanyitotta a zárat; lement a pincébe. */
  | { type: 'intruder:hall' }
  | { type: 'intruder:evicted' }
  | { type: 'intruder:gone' }
  /** Dani kifordítja a kulcsot a bejáratban. */
  | { type: 'front:unlocked' }
  /** Meglátta a nyitott pinceajtót, leért a lépcsőn, meglátta a kibontott falat, átlépett rajta, és a rácsnál a szemüvegre nézett. */
  | { type: 'cellar:seen' }
  | { type: 'cellar:entered' }
  | { type: 'cellar:wall' }
  | { type: 'tunnel:entered' }
  /** Végighallgatta a csövet a pincében. */
  | { type: 'pipe:listened' }
  /** Meglátta a táró oldalfülkéjét. */
  | { type: 'niche:seen' }
  | { type: 'glasses:seen' };

/** Ezeket Dani hangosan mondja, a többi mondata a fejezetben gondolat: csak a kimondott visszhangzik a föld alatt. */
export const ALOUD3: ReadonlySet<string> = new Set(['glasses.call']);
export type Story3Command = Extract<StoryCommand, { type: 'say' | 'setRadio' | 'save' }>;
export interface Story3Result { state: Story3State; commands: Story3Command[] }

/** Az álarcos úton van, vagy a házban jár. */
export const isHunted = (s: { beat: string }): boolean => s.beat === 'intruder' || s.beat === 'hunt';
/** Az álarcos már lement: a pinceajtó nyitva áll, és onnantól a pince a cél. */
export const isAfterVisit = (s: { beat: string }): boolean => BEAT3_IDS.indexOf(s.beat as Beat3Id) >= BEAT3_IDS.indexOf('open');
export const isChapter3 = (s: object): s is Story3State => 'chapter' in s && s.chapter === 3;
